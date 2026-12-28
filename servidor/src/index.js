// © 2026 Carlos Moreno Otto. Todos los derechos reservados.
// Servidor de sincronización de Reinicio (Cloudflare Worker), hecho como el de Mosaicos y Biblioteca.
//
// Guarda un único documento que NO puede leer: la app lo cifra (AES-GCM) con una clave que nunca llega aquí. Lleva un número
// de versión para que dos aparatos no se pisen: si no es la de aquí, responde 409 y el aparato vuelve a juntar los datos.
//   · tabla «estado»: el documento de ahora (v, datos, fecha);
//   · tabla «historial»: las 30 últimas versiones, igual de cifradas.
//
// La app deriva de la clave (PBKDF2) dos valores distintos: uno cifra y el otro abre este servidor; aquí se guarda SHA-256 del segundo.
// El primer aparato (con «X-Nueva: 1») deja puesta la clave. DELETE /estado lo borra todo, también la clave.
// La dirección es pública: tras MAX_FALLOS claves equivocadas seguidas desde una IP, esa IP espera BLOQUEO (429).

const ORIGENES = ["https://indalo-apps.github.io"];
const MAX_ESTADO = 1_900_000;          // D1 admite filas de hasta 2 MB
const HIST = 30;
const MAX_FALLOS = 10, VENTANA = 15 * 60_000, BLOQUEO = 15 * 60_000;
const TABLAS = [
  "CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS estado (id INTEGER PRIMARY KEY CHECK (id = 1), v INTEGER NOT NULL, datos TEXT NOT NULL, fecha INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS historial (v INTEGER PRIMARY KEY, datos TEXT NOT NULL, fecha INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS intentos (ip TEXT PRIMARY KEY, n INTEGER NOT NULL, desde INTEGER NOT NULL)",
];
let preparado = false;
async function prepara(env) { if (preparado) return; await env.DB.batch(TABLAS.map(s => env.DB.prepare(s))); preparado = true; }

function cabecerasCors(req) {
  const o = req.headers.get("Origin") || "";
  const vale = ORIGENES.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  if (!vale) return { "Vary": "Origin" };
  return {
    "Access-Control-Allow-Origin": o,
    "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Nueva",
    "Access-Control-Expose-Headers": "X-Version",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}
const json = (obj, estado = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status: estado, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra } });
const error = (estado, codigo, texto) => json({ error: codigo, texto }, estado);

async function sha256(texto) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function iguales(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

// null si la clave vale; si no, la respuesta de error
async function compruebaClave(req, env) {
  const t = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!/^[0-9a-f]{64}$/.test(t)) return error(401, "clave", "Falta la clave.");
  const ip = req.headers.get("CF-Connecting-IP") || "local", ahora = Date.now();
  const cuenta = await env.DB.prepare("SELECT n, desde FROM intentos WHERE ip = ?").bind(ip).first();
  if (cuenta && cuenta.n >= MAX_FALLOS && ahora - cuenta.desde < BLOQUEO) {
    const min = Math.max(1, Math.ceil((BLOQUEO - (ahora - cuenta.desde)) / 60_000));
    return json({ error: "demasiados", texto: `Demasiados intentos con una clave equivocada. Espera ${min} minuto${min === 1 ? "" : "s"} y vuelve a probar.` }, 429, { "Retry-After": String(min * 60) });
  }
  const h = await sha256("reinicio-servidor:" + t);
  let fila = await env.DB.prepare("SELECT v FROM config WHERE k = 'clave'").first();
  if (!fila) {
    if (req.headers.get("X-Nueva") !== "1") return error(401, "sin-clave", "Este servidor aún no tiene clave.");
    await env.DB.prepare("INSERT OR IGNORE INTO config (k, v) VALUES ('clave', ?)").bind(h).run();
    fila = await env.DB.prepare("SELECT v FROM config WHERE k = 'clave'").first();
  }
  if (iguales(fila.v, h)) { if (cuenta) await env.DB.prepare("DELETE FROM intentos WHERE ip = ?").bind(ip).run(); return null; }
  if (cuenta && ahora - cuenta.desde < VENTANA) await env.DB.prepare("UPDATE intentos SET n = n + 1 WHERE ip = ?").bind(ip).run();
  else await env.DB.prepare("INSERT OR REPLACE INTO intentos (ip, n, desde) VALUES (?, 1, ?)").bind(ip, ahora).run();
  return error(401, "clave", "La clave no es correcta.");
}

async function atender(req, env) {
  const url = new URL(req.url), ruta = url.pathname;
  if (ruta === "/" && req.method === "GET") return json({ servidor: "reinicio-nube", ok: true });
  await prepara(env);
  const mal = await compruebaClave(req, env); if (mal) return mal;
  if (ruta === "/info" && req.method === "GET") {
    const e = await env.DB.prepare("SELECT v, fecha FROM estado WHERE id = 1").first();
    return json({ v: e ? e.v : 0, fecha: e ? e.fecha : null });
  }
  if (ruta === "/estado" && req.method === "GET") {
    const e = await env.DB.prepare("SELECT v, datos FROM estado WHERE id = 1").first();
    if (!e) return new Response(null, { status: 204, headers: { "X-Version": "0", "Cache-Control": "no-store" } });
    return new Response(e.datos, { headers: { "Content-Type": "application/json; charset=utf-8", "X-Version": String(e.v), "Cache-Control": "no-store" } });
  }
  if (ruta === "/estado" && req.method === "PUT") {
    const v = Number(url.searchParams.get("v"));
    if (!Number.isInteger(v) || v < 0) return error(400, "version", "Falta la versión.");
    const datos = await req.text();
    if (datos.length > MAX_ESTADO) return error(413, "grande", "Los datos son demasiado grandes para sincronizar.");
    try { const d = JSON.parse(datos); if (!d || typeof d !== "object" || typeof d.c !== "string") throw 0; } catch (e) { return error(400, "datos", "Los datos no son válidos."); }
    const ahora = Date.now(), nueva = v + 1;
    // Solo se escribe si la versión de aquí es la que dice el dispositivo (si no, otro se adelantó: 409)
    const r = v === 0
      ? await env.DB.prepare("INSERT OR IGNORE INTO estado (id, v, datos, fecha) VALUES (1, 1, ?, ?)").bind(datos, ahora).run()
      : await env.DB.prepare("UPDATE estado SET v = ?, datos = ?, fecha = ? WHERE id = 1 AND v = ?").bind(nueva, datos, ahora, v).run();
    if (!r.meta || !r.meta.changes) { const e = await env.DB.prepare("SELECT v FROM estado WHERE id = 1").first(); return json({ error: "version", v: e ? e.v : 0 }, 409); }
    await env.DB.batch([
      env.DB.prepare("INSERT OR REPLACE INTO historial (v, datos, fecha) VALUES (?, ?, ?)").bind(nueva, datos, ahora),
      env.DB.prepare("DELETE FROM historial WHERE v <= ?").bind(nueva - HIST),
    ]);
    return json({ v: nueva });
  }
  if (ruta === "/estado" && req.method === "DELETE") {
    await env.DB.batch(["estado", "historial", "config"].map(t => env.DB.prepare("DELETE FROM " + t)));
    return json({ borrado: true });
  }
  if (ruta === "/historial" && req.method === "GET") {
    const { results } = await env.DB.prepare("SELECT v, fecha, length(datos) AS tam FROM historial ORDER BY v DESC").all();
    return json({ versiones: results });
  }
  const m = ruta.match(/^\/historial\/(\d+)$/);
  if (m && req.method === "GET") {
    const e = await env.DB.prepare("SELECT v, datos FROM historial WHERE v = ?").bind(Number(m[1])).first();
    if (!e) return error(404, "no-esta", "Esa versión no está.");
    return new Response(e.datos, { headers: { "Content-Type": "application/json; charset=utf-8", "X-Version": String(e.v), "Cache-Control": "no-store" } });
  }
  return error(404, "ruta", "No existe.");
}

export default {
  async fetch(req, env) {
    const cors = cabecerasCors(req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    let r;
    try { r = await atender(req, env); } catch (e) { r = error(500, "servidor", "Error del servidor."); }
    const h = new Headers(r.headers); for (const [k, v] of Object.entries(cors)) h.set(k, v);
    return new Response(r.body, { status: r.status, headers: h });
  },
};

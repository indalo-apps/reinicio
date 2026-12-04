// Pruebas automáticas de Reinicio (Playwright). Uso:
//   npm i playwright axe-core   (una vez)   ·   node tests/prueba.js
// Sirve la carpeta raíz del repositorio en un puerto local y prueba la app en un móvil virtual.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
let axeSrc = ""; try { axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"); } catch (e) {}

const ROOT = path.join(__dirname, "..");
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const srv = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith(path.sep)) f += "index.html";
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { "content-type": TIPOS[path.extname(f)] || "application/octet-stream" }); r.end(d); } });
});

let ok = 0, fallos = [];
const eq = (nombre, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else fallos.push(`${nombre}: esperado ${JSON.stringify(b)}, salió ${JSON.stringify(a)}`); };
const cierto = (nombre, v) => eq(nombre, !!v, true);

(async () => {
  await new Promise(r => srv.listen(0, r));
  const URL = `http://localhost:${srv.address().port}/`;
  const br = await chromium.launch();
  const nuevo = async (opts = {}) => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true, locale: "es-ES", timezoneId: "Europe/Madrid", ...opts });
    const pg = await ctx.newPage(); const errs = []; pg.on("pageerror", e => errs.push(e.message)); pg.on("console", m => { if (m.type() === "error" && !/favicon|404/.test(m.text())) errs.push(m.text()); });
    return { ctx, pg, errs };
  };
  const estado = pg => pg.evaluate(() => JSON.parse(localStorage.getItem("reinicio.v1")));

  // 1 · carga limpia, guiado, guardado y recarga
  { const { ctx, pg, errs } = await nuevo(); await pg.goto(URL); await pg.waitForSelector("h1");
    cierto("1 sin errores al cargar", errs.length === 0);
    await pg.click('[data-tab="protocolo"]');
    cierto("1 modo guiado por defecto", await pg.locator(".gtop").first().innerText().then(t => /Pregunta 1 de 14/.test(t)));
    await pg.fill("textarea", "Me quejo del trabajo"); await pg.waitForTimeout(500);
    await pg.click('[data-gnav="1"]'); cierto("1 pasa a la 2", await pg.locator(".gtop").first().innerText().then(t => /Pregunta 2 de 14/.test(t)));
    await pg.reload(); await pg.waitForSelector("h1");
    eq("1 guardado tras recargar", (await estado(pg)).answers.m1, "Me quejo del trabajo");
    eq("1 esquema 2", (await estado(pg)).schema, 2);
    await pg.click('[data-tab="protocolo"]'); await pg.click('[data-guided="0"]');
    eq("1 lista completa: 14 cuadros", await pg.locator("textarea[data-a]").count(), 14);
    await pg.click('[data-guided="1"]');
    // temporizador
    await pg.click('[data-timer="15"]'); cierto("1 temporizador", await pg.locator("#tchip").innerText().then(t => /^⏱ 1[45]:/.test(t)));
    await pg.click('[data-timer="0"]'); eq("1 temporizador parado", await pg.locator("#tchip").count(), 0);
    await ctx.close(); }

  // 2 · «Hoy» según la hora
  for (const [hh, texto] of [["09:00", /Empieza por la mañana/], ["22:00", /síntesis/]]) {
    const { ctx, pg } = await nuevo(); await pg.clock.install({ time: new Date(`2026-12-04T${hh}:00`) }); await pg.goto(URL); await pg.waitForSelector("h1");
    cierto(`2 Hoy a las ${hh}`, texto.test(await pg.locator("main").innerText())); await ctx.close(); }

  // 3 · si el móvil no puede guardar, lo dice
  { const { ctx, pg } = await nuevo(); await pg.addInitScript(() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === "reinicio.v1" && window.__romper) throw new Error("lleno"); return s.call(this, k, v); }; });
    await pg.goto(URL); await pg.click('[data-tab="protocolo"]'); await pg.evaluate(() => { window.__romper = true; });
    await pg.fill("textarea", "algo"); await pg.waitForTimeout(600);
    cierto("3 aviso visible", await pg.locator("#aviso-guardado").isVisible());
    cierto("3 el cuadro dice que no se guardó", await pg.locator(".saved.bad").count() > 0); await ctx.close(); }

  // 4 · migración desde la 1.0 y restauración validada
  { const { ctx, pg } = await nuevo();
    await pg.addInitScript(() => { if (!localStorage.getItem("reinicio.v1")) { const h = new Date(), k = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      localStorage.setItem("reinicio.v1", JSON.stringify({ answers: { m1: "a" }, ints: {}, game: { antivision: "x", vision: "y", year: "", month: "", levers: ["Leer", "", "Correr"], constraints: "" }, log: { [k(h)]: { done: [1], note: "ok" } }, day: "", archive: [] })); } });
    await pg.goto(URL); await pg.waitForSelector("h1"); const s = await estado(pg);
    eq("4 palancas con id", s.game.levers.map(x => typeof x.id === "string" && x.id.length > 2), [true, true, true]);
    eq("4 misión hecha pasa a la palanca «Correr»", s.log[Object.keys(s.log)[0]].done, [s.game.levers[2].id]);
    eq("4 la misión sale marcada", await pg.locator('.quest[aria-checked="true"] .qt').allInnerTexts(), ["Correr"]);
    await pg.click('[data-tab="ajustes"]');
    await pg.setInputFiles("#impFile", { name: "mala.json", mimeType: "application/json", buffer: Buffer.from("{no es json") });
    await pg.waitForTimeout(300); cierto("4 copia mala rechazada", await pg.locator("#toast").innerText().then(t => /no es una copia válida/.test(t)));
    pg.once("dialog", d => d.accept());
    await pg.setInputFiles("#impFile", { name: "rara.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ answers: { m1: 5, m2: "b" }, game: { levers: "texto", vision: 3 }, log: 7 })) });
    await pg.waitForTimeout(300); const r = await estado(pg);
    eq("4 copia rara: solo lo válido", [r.answers, r.game.levers, r.game.vision], [{ m2: "b" }, [], ""]);
    cierto("4 sigue funcionando", await pg.locator("h1").first().isVisible()); await ctx.close(); }

  // 5 · palancas: añadir, reordenar, quitar y deshacer
  { const { ctx, pg } = await nuevo(); await pg.goto(URL); await pg.click('[data-tab="juego"]');
    await pg.fill('[data-lev="0"]', "Leer"); await pg.click("#addLev"); await pg.fill('[data-lev="1"]', "Correr"); await pg.click("#addLev"); await pg.fill('[data-lev="2"]', "Escribir"); await pg.waitForTimeout(500);
    const ids = (await estado(pg)).game.levers.map(x => x.id);
    await pg.click('[data-movelev="0"][data-dir="1"]');
    eq("5 reordenar", (await estado(pg)).game.levers.map(x => x.t), ["Correr", "Leer", "Escribir"]);
    eq("5 los id viajan con su palanca", (await estado(pg)).game.levers[1].id, ids[0]);
    await pg.click('[data-dellev="1"]'); eq("5 quitada", (await estado(pg)).game.levers.map(x => x.t), ["Correr", "Escribir"]);
    await pg.click(".toast-act"); eq("5 deshacer", (await estado(pg)).game.levers.map(x => x.t), ["Correr", "Leer", "Escribir"]);
    // misión por id: reordenar no mueve el historial
    await pg.click('[data-tab="hoy"]'); await pg.click(".quest >> nth=1");
    const hecha = (await estado(pg)).log[Object.keys((await estado(pg)).log)[0]].done[0];
    await pg.click('[data-tab="juego"]'); await pg.click('[data-movelev="1"][data-dir="-1"]'); await pg.click('[data-tab="hoy"]');
    eq("5 misión sigue en su palanca", (await pg.locator('.quest[aria-checked="true"] .qt').allInnerTexts()), ["Leer"]);
    eq("5 misma id", (await estado(pg)).log[Object.keys((await estado(pg)).log)[0]].done[0], hecha);
    cierto("5 anillo", await pg.locator(".ring").isVisible());
    await pg.click('[data-tab="juego"]'); cierto("5 mapa de círculos", await pg.locator(".rings").isVisible());
    await pg.click('[data-jump="month"]'); cierto("5 toca un círculo y salta", await pg.evaluate(() => document.activeElement && document.activeElement.dataset.g === "month"));
    await ctx.close(); }

  // 6 · avisos del día, calendario, releer y paseo con la identidad
  { const { ctx, pg } = await nuevo(); await pg.goto(URL); await pg.click('[data-tab="protocolo"]'); await pg.click('[data-guided="0"]');
    await pg.fill('[data-a="m9"]', "El que lo aguanta todo"); await pg.fill('[data-a="m5"]', "Un martes gris"); await pg.waitForTimeout(500);
    await pg.click('[data-step="dia"]');
    cierto("6 releer respuestas", await pg.locator(".recap").count() === 1);
    cierto("6 paseo con tu identidad", await pg.locator("main").innerText().then(t => t.includes("«El que lo aguanta todo»")));
    const [dl] = await Promise.all([pg.waitForEvent("download"), pg.click("#icsBtn")]);
    const ics = fs.readFileSync(await dl.path(), "utf8");
    eq("6 seis eventos", (ics.match(/BEGIN:VEVENT/g) || []).length, 6); eq("6 seis alarmas", (ics.match(/BEGIN:VALARM/g) || []).length, 6);
    cierto("6 hora local sin zona fija", /DTSTART:\d{8}T110000/.test(ics) && !/TZID/.test(ics));
    cierto("6 el día se fija al empezar la mañana", /^\d{4}-/.test((await estado(pg)).day)); await ctx.close(); }

  // 7 · juego desde la noche, revisión semanal y copia de seguridad
  { const { ctx, pg } = await nuevo(); await pg.goto(URL); await pg.click('[data-tab="protocolo"]'); await pg.click('[data-step="noche"]'); await pg.click('[data-guided="0"]');
    await pg.fill('[data-a="n3"]', "Nunca más así"); await pg.fill('[data-a="n4"]', "Construir esto"); await pg.fill('[data-a="l3"]', "1 hora de código\n- Salir a correr"); await pg.waitForTimeout(500);
    await pg.click("#toGame"); const s = await estado(pg);
    eq("7 palancas desde la noche", s.game.levers.map(x => x.t), ["1 hora de código", "Salir a correr"]);
    await pg.click('[data-tab="hoy"]'); cierto("7 recordatorio de copia no sale el primer día", await pg.locator("#bk-later").count() === 0);
    await pg.click("#rv-open"); await pg.fill("#rv1", "Avancé"); await pg.click("#rv-save"); await pg.waitForTimeout(200);
    eq("7 revisión guardada", (await estado(pg)).reviews.map(r => r.a1), ["Avancé"]);
    // copia
    await pg.evaluate(() => { const p = JSON.parse(localStorage.getItem("reinicio.v1.pref")); p.since = Date.now() - 3 * 864e5; localStorage.setItem("reinicio.v1.pref", JSON.stringify(p)); }); await pg.reload();
    cierto("7 recordatorio de copia a los 2 días", await pg.locator("#exp").count() === 1);
    const [dl] = await Promise.all([pg.waitForEvent("download"), pg.click("#exp")]); const cp = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
    eq("7 la copia lleva esquema 2", cp.schema, 2); cierto("7 y se apaga el recordatorio", await pg.locator("#exp").count() === 0); await ctx.close(); }

  // 8 · sin conexión
  { const { ctx, pg } = await nuevo(); await pg.goto(URL); await pg.waitForSelector("h1"); await pg.evaluate(() => navigator.serviceWorker.ready); await pg.waitForTimeout(1500);
    await ctx.setOffline(true); await pg.reload(); await pg.waitForSelector("h1", { timeout: 8000 }); cierto("8 abre sin conexión", await pg.locator("#tabs").isVisible()); await ctx.close(); }

  // 9 · accesibilidad (axe) en claro y oscuro
  if (axeSrc) for (const esquema of ["light", "dark"]) {
    const { ctx, pg } = await nuevo({ colorScheme: esquema, reducedMotion: "reduce" }); await pg.goto(URL); await pg.waitForSelector("h1");
    await pg.addInitScript(() => { if (sessionStorage.getItem("sembrado")) return; sessionStorage.setItem("sembrado", "1"); localStorage.setItem("reinicio.v1", JSON.stringify({ schema: 2, answers: { m5: "texto" }, ints: {}, game: { antivision: "a", vision: "v", year: "y", month: "m", levers: [{ id: "l1", t: "Leer" }, { id: "l2", t: "Correr" }], constraints: "" }, log: {}, day: new Date().toISOString().slice(0, 10), archive: [], reviews: [] })); });
    await pg.reload(); await pg.waitForSelector("h1");
    await pg.addScriptTag({ content: axeSrc });
    const revisa = async (nombre) => { const r = await pg.evaluate(() => axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })); eq(`9 axe ${esquema} · ${nombre}`, r.violations.map(v => v.id + ":" + v.nodes.map(n => n.target.join(" ")).slice(0, 2).join("|")), []); };
    await revisa("Hoy");
    for (const t of ["protocolo", "juego", "ajustes"]) { await pg.click(`[data-tab="${t}"]`); await revisa(t); }
    await pg.click('[data-tab="protocolo"]'); await pg.click('[data-guided="0"]'); await revisa("protocolo en lista");
    await pg.click('[data-step="dia"]'); await revisa("durante el día");
    await pg.click('[data-tab="hoy"]'); await pg.click("#rv-open"); await revisa("revisión (ventana)"); await pg.keyboard.press("Escape");
    await pg.click('[data-tab="juego"]'); await pg.click('[data-dellev="1"]'); await revisa("aviso de deshacer");
    await ctx.close(); } else fallos.push("9 axe-core no instalado: npm i axe-core");

  await br.close(); srv.close();
  console.log(`\n${ok} comprobaciones correctas`);
  if (fallos.length) { console.log(`\n${fallos.length} FALLOS:`); fallos.forEach(f => console.log(" ✗ " + f)); process.exit(1); } else console.log("Todo bien ✓");
})().catch(e => { console.error(e); process.exit(1); });

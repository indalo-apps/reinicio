// © 2026 Carlos Moreno Otto. Todos los derechos reservados.
// Genera las capturas de capturas/ con datos de ejemplo (no son datos reales de nadie).
//   NODE_PATH=<carpeta con playwright> node herramientas/capturas.js
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const RAIZ = path.join(__dirname, "..");
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json" };
const srv = http.createServer((q, r) => { let f = path.join(RAIZ, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith(path.sep)) f += "index.html";
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { "content-type": TIPOS[path.extname(f)] || "application/octet-stream" }); r.end(d); } }); });
const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const log = {}; [[-1, ["l1", "l2", "l3"]], [-2, ["l1", "l3"]], [-3, ["l1", "l2", "l3"]], [-4, ["l2"]], [-5, ["l1", "l2", "l3"]], [-6, ["l1", "l3"]], [-8, ["l1", "l2"]], [-9, ["l1", "l2", "l3"]], [-10, ["l3"]], [-15, ["l1", "l2", "l3"]], [-16, ["l1", "l2"]], [-17, ["l2"]], [-22, ["l1", "l2", "l3"]], [-23, ["l1", "l3"]], [-24, ["l1"]], [-25, ["l1", "l2", "l3"]], [-30, ["l1", "l2"]], [-31, ["l3"]], [-36, ["l1", "l2", "l3"]], [-37, ["l2", "l3"]]].forEach(([n, d]) => { log[dia(n)] = { done: d, n: 3 }; });
log[dia(0)] = { done: ["l1"], n: 3 }; log[dia(-1)].note = "Salí a correr antes del desayuno y el resto del día fue más fácil.";
const estado = { schema: 2, answers: { m1: "La prisa constante.", m2: "Me quejo de no tener tiempo.", m3: "Que no quiero cambiar nada.", m4: "Que tengo miedo de empezar." },
  ints: {}, game: { antivision: "Una vida con prisa y sin proyectos propios.", vision: "Vivir de proyectos propios con tiempo para dibujar y escribir.", year: "Dos proyectos propios publicados.", month: "Terminar y publicar la primera versión.", constraints: "No sacrificar el sueño ni la familia.",
    levers: [{ id: "l1", t: "1 hora de proyecto propio", dias: [] }, { id: "l2", t: "Salir a caminar", dias: [] }, { id: "l3", t: "Escribir 10 minutos", dias: [] }] },
  log, day: dia(0), archive: [], reviews: [{ date: dia(-7), a1: "Avancé en la pantalla principal.", a2: "Evité escribir a la gente.", a3: "Empezar antes por la mañana." }],
  wake: "08:00", boss: { start: dia(-12), hitos: [{ id: "h1", t: "Primer borrador", done: true }, { id: "h2", t: "Probar con tres personas", done: false }, { id: "h3", t: "Publicar", done: false }] }, bosses: [], gameSince: dia(-40) };
(async () => {
  await new Promise(r => srv.listen(0, r)); const URL = `http://localhost:${srv.address().port}/`; const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid", colorScheme: "dark", reducedMotion: "reduce" });
  await ctx.addInitScript(e => { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.setItem("reinicio.v1", e); localStorage.setItem("reinicio-install-hide", "1"); } }, JSON.stringify(estado));
  const pg = await ctx.newPage(); await pg.clock.install({ time: new Date(new Date().toDateString() + " 10:30:00") }); await pg.goto(URL); await pg.waitForSelector("h1"); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
  const foto = async (n, tab, fn) => { await pg.click(`[data-tab="${tab}"]`); if (fn) await fn(); await pg.evaluate(() => scrollTo(0, 0)); await pg.waitForTimeout(250); await pg.screenshot({ path: path.join(RAIZ, "capturas", n + ".png") }); };
  await foto("hoy", "hoy"); await foto("juego", "juego"); await foto("diario", "diario");
  await br.close(); srv.close(); console.log("capturas hechas");
})().catch(e => { console.error(e); process.exit(1); });

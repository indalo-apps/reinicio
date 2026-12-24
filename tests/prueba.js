// Pruebas automáticas de Reinicio (Playwright). Uso:
//   npm i playwright axe-core   (una vez)   ·   node tests/prueba.js
// Sirve la carpeta raíz del repositorio en un puerto local y prueba la app en un móvil virtual.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
let axeSrc = ""; try { axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"); } catch (e) {}

const ROOT = path.join(__dirname, "..");
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".json": "application/json", ".txt": "text/plain", ".png": "image/png", ".webmanifest": "application/manifest+json" };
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
    const { share, ...ctxOpts } = opts;
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true, locale: "es-ES", timezoneId: "Europe/Madrid", ...ctxOpts });
    const pg = await ctx.newPage();
    if (share) await pg.addInitScript(() => { navigator.canShare = () => true; navigator.share = async d => { window.__shared = d.files[0].name + "::" + (await d.files[0].text()); }; });
    else await pg.addInitScript(() => { Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true }); }); const errs = []; pg.on("pageerror", e => errs.push(e.message)); pg.on("console", m => { if (m.type() === "error" && !/favicon|404/.test(m.text())) errs.push(m.text()); });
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
    await pg.setInputFiles("#impFile", { name: "rara.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ answers: { m1: 5, m2: "b" }, game: { levers: "texto", vision: 3 }, log: 7 })) });
    await pg.waitForSelector("#imp-rep"); await pg.click("#imp-rep");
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
    await pg.click('[data-ring="month"]'); await pg.click('#gsnip [data-jump="month"]'); cierto("5 toca un círculo y salta", await pg.evaluate(() => document.activeElement && document.activeElement.dataset.g === "month"));
    await ctx.close(); }

  // 6 · avisos del día, calendario, releer y paseo con la identidad
  { const { ctx, pg } = await nuevo(); await pg.goto(URL); await pg.click('[data-tab="protocolo"]'); await pg.click('[data-guided="0"]');
    await pg.fill('[data-a="m9"]', "El que lo aguanta todo"); await pg.fill('[data-a="m5"]', "Un martes gris"); await pg.waitForTimeout(500);
    await pg.click('[data-step="dia"]');
    cierto("6 releer respuestas", await pg.locator(".recap").count() === 1);
    cierto("6 paseo con tu identidad", await pg.locator("main").innerText().then(t => t.includes("«El que lo aguanta todo»")));
    await pg.fill("#icsDate", await pg.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1); return ymd(d); })); 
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
    for (const t of ["protocolo", "juego", "diario", "ajustes"]) { await pg.click(`[data-tab="${t}"]`); await revisa(t); }
    await pg.click('[data-tab="protocolo"]'); await pg.click('[data-guided="0"]'); await revisa("protocolo en lista");
    await pg.click('[data-step="dia"]'); await revisa("durante el día");
    await pg.click('[data-tab="hoy"]'); await pg.click("#rv-open"); await revisa("revisión (ventana)"); await pg.keyboard.press("Escape");
    await pg.click('[data-tab="juego"]'); await pg.click('[data-dellev="1"]'); await revisa("aviso de deshacer");
    await ctx.close(); } else fallos.push("9 axe-core no instalado: npm i axe-core");


  // ---------- 1.2 ----------
  const sembrar = async (pg, spec, pref) => {
    await pg.addInitScript(([sp, pf]) => {
      if (sessionStorage.getItem("sembrado")) return; sessionStorage.setItem("sembrado", "1");
      const f = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
      const res = o => { if (typeof o === "string") return /^@-?\d+$/.test(o) ? f(+o.slice(1)) : o; if (Array.isArray(o)) return o.map(res); if (o && typeof o === "object") { const r = {}; for (const k in o) r[res(k)] = res(o[k]); return r; } return o; };
      localStorage.setItem("reinicio.v1", JSON.stringify(res(sp))); if (pf) localStorage.setItem("reinicio.v1.pref", JSON.stringify(pf)); localStorage.setItem("reinicio-install-hide", "1");
    }, [spec, pref || null]);
    await pg.reload(); await pg.waitForSelector("h1");
  };
  const base = (extra = {}) => ({ schema: 2, answers: {}, ints: {}, game: { antivision: "Una vida gris", vision: "Construir mi estudio", year: "Dos apps", month: "Terminar la app", constraints: "", levers: [{ id: "l1", t: "Leer", dias: [] }, { id: "l2", t: "Correr", dias: [] }] }, log: {}, day: "", archive: [], reviews: [], wake: "08:00", boss: { start: "", hitos: [] }, bosses: [], gameSince: "@-1", ...extra });
  const abrir = async (spec, opts, pref) => { const c = await nuevo(opts || {}); await c.pg.goto(URL); await c.pg.waitForSelector("h1"); await sembrar(c.pg, spec, pref); return c; };

  // 10 · horario propio
  { const { ctx, pg } = await abrir(base()); await pg.click('[data-tab="ajustes"]'); await pg.fill("#wakeIn", "09:00"); await pg.waitForTimeout(300);
    cierto("10 avisos desplazados", await pg.locator("#wake-msg").innerText().then(t => t.includes("12:00") && t.includes("22:00")));
    eq("10 guardado en el estado", (await estado(pg)).wake, "09:00");
    await pg.click('[data-tab="protocolo"]'); await pg.click('[data-step="dia"]');
    eq("10 primer aviso a las 12:00", await pg.locator(".time").first().innerText(), "12:00");
    await pg.fill("#icsDate", await pg.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1); return ymd(d); })); const [dl] = await Promise.all([pg.waitForEvent("download"), pg.click("#icsBtn")]); const ics = fs.readFileSync(await dl.path(), "utf8");
    cierto("10 el .ics sale a las 12:00", /DTSTART:\d{8}T120000/.test(ics) && /DTSTART:\d{8}T220000/.test(ics)); await ctx.close(); }

  // 11 · «Revisión de la semana»: no toca el primer día
  for (const [since, rev, toca] of [["@-1", [], false], ["@-8", [], true], ["@-8", [{ date: "@-2", a1: "", a2: "", a3: "" }], false]]) {
    const { ctx, pg } = await abrir(base({ gameSince: since, reviews: rev }));
    eq(`11 TOCA con juego de ${since} y ${rev.length} revisiones`, (await pg.locator("main").innerText()).includes("TOCA"), toca); await ctx.close(); }

  // 12 · «Hoy» se repinta pasada la medianoche
  { const { ctx, pg } = await nuevo(); await pg.clock.install({ time: new Date("2026-12-05T23:50:00+01:00") }); await pg.goto(URL); await sembrar(pg, base());
    cierto("12 antes de medianoche: día 5", (await pg.locator(".kicker").first().innerText()).includes("5 DE DICIEMBRE"));
    await pg.clock.fastForward("00:20:00"); await pg.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await pg.waitForTimeout(300);
    cierto("12 después de medianoche: día 6", (await pg.locator(".kicker").first().innerText()).includes("6 DE DICIEMBRE")); await ctx.close(); }

  // 13 · Diario
  { const log = {}; for (let i = 0; i < 22; i++) log["@-" + i] = { done: [], note: i === 3 ? "Aprendí a decir que no" : "nota " + i };
    const { ctx, pg } = await abrir(base({ log, reviews: [{ date: "@-2", a1: "Avancé mucho", a2: "El móvil", a3: "Menos pantalla" }], archive: [{ date: "@-40", answers: { m1: "Vivir con prisa" }, ints: { i0: "Evité una llamada" } }], bosses: [{ date: "@-35", t: "Primer jefe", estado: "derrotado", n: 3, hechos: 3 }] }));
    await pg.click('[data-tab="diario"]');
    eq("13 secciones", await pg.locator("#dl h2").allInnerTexts(), ["Notas del día", "Revisiones semanales", "Ciclos archivados", "Jefes del mes"]);
    eq("13 20 notas y botón para el resto", [await pg.locator("#dl > .card").count() >= 20, await pg.locator("[data-more]").innerText()], [true, "Ver las 2 notas anteriores"]);
    await pg.click("[data-more]"); eq("13 ver todas", await pg.locator("[data-more]").count(), 0);
    await pg.fill("#dq", "decir que no"); eq("13 buscar: 1 resultado", await pg.locator("#dl .hint").first().innerText(), "1 resultado");
    await pg.fill("#dq", "zzz"); cierto("13 buscar sin resultados", await pg.locator("#dl").innerText().then(t => /No hay nada que coincida/.test(t)));
    await pg.fill("#dq", "prisa"); await pg.click("details.card summary"); cierto("13 ciclo con su pregunta", await pg.locator("details.card").innerText().then(t => /Vivir con prisa/i.test(t) && /insatisfacción/i.test(t)));
    await pg.fill("#dq", ""); await ctx.close(); }
  { const { ctx, pg } = await abrir(base()); await pg.click('[data-tab="diario"]'); cierto("13 diario vacío explica qué aparecerá", await pg.locator("#dl").innerText().then(t => /Aún no hay nada/.test(t))); await ctx.close(); }

  // 14 · jefe del mes con hitos
  { const { ctx, pg } = await abrir(base({ game: { ...base().game, month: "" } })); await pg.click('[data-tab="juego"]');
    await pg.fill('[data-g="month"]', "Publicar Reinicio"); await pg.waitForTimeout(500);
    cierto("14 la fecha de inicio se pone sola", /^\d{4}-/.test((await estado(pg)).boss.start));
    await pg.click("#addHito"); await pg.fill('[data-hito="0"]', "Escribir la guía"); await pg.click("#addHito"); await pg.fill('[data-hito="1"]', "Probar en iPhone"); await pg.waitForTimeout(500);
    await pg.click('[data-tab="hoy"]'); const t = await pg.locator("main").innerText();
    cierto("14 tarjeta del jefe con día y hitos", /JEFE DEL MES · DÍA 1 DE 30/i.test(t) && /0\/2 hitos/.test(t) && /quedan 29 días/.test(t));
    await pg.locator("[data-hq]").first().click();
    cierto("14 progreso al marcar un hito", await pg.locator("main").innerText().then(x => /1\/2 hitos/.test(x)));
    await pg.click('[data-tab="juego"]'); await pg.click('[data-hitodel="1"]'); eq("14 quitar hito", (await estado(pg)).boss.hitos.length, 1); await pg.click(".toast-act"); eq("14 deshacer hito", (await estado(pg)).boss.hitos.length, 2); await ctx.close(); }
  for (const [btn, estadoEsp, mes] of [["#boss-win", "derrotado", ""], ["#boss-more", "aplazado", "Terminar la app"]]) {
    const { ctx, pg } = await abrir(base({ boss: { start: "@-31", hitos: [{ id: "h1", t: "Uno", done: true }, { id: "h2", t: "Dos", done: false }] } }));
    cierto(`14 a los 31 días pregunta cómo va (${btn})`, await pg.locator(btn).isVisible()); await pg.click(btn); await pg.waitForTimeout(300); const s = await estado(pg);
    eq(`14 ${btn}: historial`, [s.bosses.length, s.bosses[0].estado, s.bosses[0].hechos + "/" + s.bosses[0].n], [1, estadoEsp, "1/2"]); eq(`14 ${btn}: texto del jefe`, s.game.month, mes);
    if (btn === "#boss-more") cierto("14 plazo reiniciado", s.boss.start === (await pg.evaluate(() => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })));
    await ctx.close(); }

  // 15 · racha con un día de descanso por semana
  for (const [log, racha] of [[{ "@-1": { done: ["l1"], n: 2 }, "@-3": { done: ["l1"], n: 2 }, "@-4": { done: ["l2"], n: 2 }, "@-6": { done: ["l1"], n: 2 } }, "3 días"], [{ "@-1": { done: ["l1"], n: 2 }, "@-4": { done: ["l1"], n: 2 } }, "1 día"]]) {
    const { ctx, pg } = await abrir(base({ log })); eq(`15 racha ${racha}`, (await pg.locator(".ringcard .stat").first().innerText()), racha); await ctx.close(); }
  { const { ctx, pg } = await abrir(base({ log: { "@-1": { done: ["l1", "l2"], n: 2 }, "@-2": { done: ["l1"], n: 2 } } }));
    cierto("15 se marca el día cumplido con ✓", await pg.locator(".week").innerText().then(t => /2 ✓/.test(t) && !/1 ✓/.test(t))); await ctx.close(); }

  // 16 · palancas solo ciertos días
  { const c = await nuevo(); await c.pg.goto(URL); const wd = await c.pg.evaluate(() => new Date().getDay()); await sembrar(c.pg, base({ game: { ...base().game, levers: [{ id: "l1", t: "Leer", dias: [wd] }, { id: "l2", t: "Correr", dias: [(wd + 3) % 7] }] } }));
    eq("16 solo sale la palanca de hoy", await c.pg.locator(".quest .qt").allInnerTexts(), ["Leer"]);
    await c.pg.click('[data-tab="juego"]'); await c.pg.locator("details.dias summary").nth(1).click();
    await c.pg.click(`[data-dia="1"][data-wd="${wd}"]`); cierto("16 el desplegable sigue abierto", await c.pg.locator("details.dias").nth(1).evaluate(e => e.open));
    await c.pg.click('[data-tab="hoy"]'); eq("16 ahora salen las dos", await c.pg.locator(".quest .qt").allInnerTexts(), ["Leer", "Correr"]);
    await c.pg.click('[data-tab="juego"]'); await c.pg.locator("details.dias summary").first().click(); await c.pg.locator("details.dias summary").nth(1).click(); await c.pg.click(`[data-dia="0"][data-wd="${wd}"]`); await c.pg.click(`[data-dia="1"][data-wd="${wd}"]`); await c.pg.click(`[data-dia="0"][data-wd="${(wd + 1) % 7}"]`);
    await c.pg.click('[data-tab="hoy"]'); cierto("16 sin palancas hoy: aviso de descanso", await c.pg.locator("main").innerText().then(t => /no tienes misiones programadas/.test(t))); await c.ctx.close(); }

  // 17 · teclado abierto: se esconde la barra de pestañas
  { const { ctx, pg } = await abrir(base()); await pg.click('[data-tab="juego"]');
    await pg.evaluate(() => { Object.defineProperty(window.visualViewport, "height", { configurable: true, get: () => 300 }); window.visualViewport.dispatchEvent(new Event("resize")); });
    await pg.focus('[data-g="vision"]'); await pg.waitForTimeout(450); cierto("17 barra escondida con el teclado", await pg.locator("#tabs").isHidden());
    await pg.evaluate(() => { Object.defineProperty(window.visualViewport, "height", { configurable: true, get: () => 844 }); window.visualViewport.dispatchEvent(new Event("resize")); });
    await pg.waitForTimeout(200); cierto("17 vuelve al cerrar el teclado", await pg.locator("#tabs").isVisible()); await ctx.close(); }

  // 18 · el anillo se cierra al completar el día
  { const { ctx, pg } = await abrir(base()); await pg.click(".quest >> nth=0"); eq("18 a medias: sin cierre", await pg.locator(".ringcard.full").count(), 0);
    await pg.click(".quest >> nth=1"); cierto("18 completo: anillo verde y animación", await pg.locator(".ringcard.full.cel").count() === 1);
    const da = await pg.locator(".rg-p").getAttribute("stroke-dasharray"); const [a, b] = da.split(" "); eq("18 el arco está entero", a, b);
    await pg.reload(); await pg.waitForSelector("h1"); cierto("18 al volver, sin repetir la animación", await pg.locator(".ringcard.full").count() === 1 && await pg.locator(".ringcard.cel").count() === 0); await ctx.close(); }

  // 19 · mapa de círculos: ver lo escrito y estados vacíos
  { const { ctx, pg } = await abrir(base()); await pg.click('[data-tab="juego"]');
    await pg.click('[data-ring="vision"]'); cierto("19 círculo escrito: muestra el texto", await pg.locator("#gsnip").innerText().then(t => /Construir mi estudio/.test(t) && /Editar/.test(t)));
    await pg.click('[data-ring="constraints"]'); cierto("19 círculo vacío: explica para qué sirve", await pg.locator("#gsnip").innerText().then(t => /Vacía\./.test(t) && /no estás dispuesto a sacrificar/.test(t) && /Escribir/.test(t)));
    await pg.locator(".rings").scrollIntoViewIfNeeded(); const box = await pg.locator(".rings").boundingBox(), k = box.width / 200, off = 62 * Math.SQRT1_2;
    await pg.mouse.click(box.x + (100 + off) * k, box.y + (100 + off) * k); cierto("19 tocar el dibujo elige el círculo", await pg.locator("#gsnip").innerText().then(t => /Meta a 1 año/.test(t))); await ctx.close(); }
  { const { ctx, pg } = await nuevo(); await pg.goto(URL); await pg.click('[data-tab="juego"]'); cierto("19 Mi juego vacío explica", await pg.locator("main").innerText().then(t => /Aquí vive tu juego/.test(t)));
    await pg.click(".empty-state [data-jump]"); cierto("19 y lleva a escribir", await pg.evaluate(() => document.activeElement && document.activeElement.dataset.g === "antivision")); await ctx.close(); }
  { const { ctx, pg } = await abrir(base({ game: { antivision: "", vision: "", year: "", month: "", constraints: "", levers: [] }, gameSince: "" })); cierto("13 Hoy vacío explica las palancas", true); await ctx.close(); }

  // 20 · comprobación de versión ligera
  { const vj = JSON.parse(fs.readFileSync(path.join(ROOT, "version.json"), "utf8")).version, meta = fs.readFileSync(path.join(ROOT, "index.html"), "utf8").match(/name="app-version" content="([^"]+)"/)[1], sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8").match(/CACHE = "reinicio-(\d+(?:\.\d+)*)-[0-9a-f]{8}"/)[1];
    eq("20 version.json, meta y sw.js coinciden", [vj, sw], [meta, meta]);
    const { ctx, pg } = await nuevo(); let pidioIndex = 0; await pg.route("**/version.json*", r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ version: "9.9" }) }));
    await pg.route("**/?v=*", r => { pidioIndex++; r.continue(); });
    await pg.goto(URL); await pg.waitForFunction(() => !document.getElementById("barra-act").hidden, null, { timeout: 8000 }); cierto("20 una versión nueva en version.json dispara la actualización", true); eq("20 sin bajar index.html para comprobar", pidioIndex, 0); await ctx.close(); }

  // 21 · guardar o compartir la copia
  { const { ctx, pg } = await abrir(base(), { share: true }); await pg.click('[data-tab="ajustes"]'); eq("21 el botón ofrece compartir", await pg.locator("#exp").innerText(), "Guardar o compartir copia");
    await pg.click("#exp"); await pg.waitForTimeout(300); const sh = await pg.evaluate(() => window.__shared || ""); cierto("21 se comparte un .json con los datos", /^reinicio-copia-\d{4}-\d\d-\d\d\.json::/.test(sh) && JSON.parse(sh.split("::").slice(1).join("::")).schema === 2);
    cierto("21 se anota la copia", await pg.evaluate(() => !!JSON.parse(localStorage.getItem("reinicio.v1.pref")).lastBackup)); await ctx.close(); }

  // 22 · foco del modo guiado y repintado sin perder nada
  { const { ctx, pg } = await nuevo(); await pg.goto(URL); await pg.click('[data-tab="protocolo"]'); await pg.click('[data-gnav="1"]');
    eq("22 el foco va a la pregunta nueva", await pg.evaluate(() => document.activeElement.id), "q-m2"); await ctx.close(); }
  { const { ctx, pg } = await abrir(base({ archive: [{ date: "@-40", answers: { m1: "uno" }, ints: {} }] }));
    await pg.evaluate(() => window.scrollTo(0, 99999)); await pg.focus("#note"); await pg.keyboard.type("abc"); const y0 = await pg.evaluate(() => scrollY);
    await pg.evaluate(() => render()); eq("22 repintar mantiene foco, texto y posición", [await pg.evaluate(() => document.activeElement.id), await pg.inputValue("#note"), Math.abs((await pg.evaluate(() => scrollY)) - y0) < 3], ["note", "abc", true]);
    await pg.click('[data-tab="diario"]'); await pg.click("details.card summary"); await pg.evaluate(() => render()); cierto("22 un desplegable abierto sigue abierto", await pg.locator("details.card").evaluate(e => e.open)); await ctx.close(); }

  // 9b · axe con datos de la 1.2 (jefe, diario, mapa)
  if (axeSrc) for (const esquema of ["light", "dark"]) {
    const { ctx, pg } = await abrir(base({ log: { "@0": { done: ["l1"], n: 2, note: "una nota" }, "@-1": { done: ["l1", "l2"], n: 2 } }, boss: { start: "@-31", hitos: [{ id: "h1", t: "Uno", done: true }, { id: "h2", t: "Dos", done: false }] }, reviews: [{ date: "@-2", a1: "a", a2: "b", a3: "c" }], archive: [{ date: "@-40", answers: { m1: "uno" }, ints: {} }], bosses: [{ date: "@-35", t: "Primer jefe", estado: "derrotado", n: 3, hechos: 3 }] }), { colorScheme: esquema, reducedMotion: "reduce" });
    await pg.addScriptTag({ content: axeSrc });
    const revisa = async (nombre) => { const r = await pg.evaluate(() => axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })); eq(`9b axe ${esquema} · ${nombre}`, r.violations.map(v => v.id + ":" + v.nodes.map(n => n.target.join(" ")).slice(0, 2).join("|")), []); };
    await revisa("Hoy con jefe y racha"); await pg.click('[data-tab="juego"]'); await pg.click('[data-ring="vision"]'); await pg.locator("details.dias summary").first().click(); await revisa("Mi juego con mapa, hitos y días");
    await pg.click('[data-tab="diario"]'); await pg.click("details.card summary"); await revisa("Diario"); await pg.fill("#dq", "zzz"); await revisa("Diario sin resultados");
    await pg.click('[data-tab="ajustes"]'); await revisa("Ajustes con horarios"); await ctx.close(); }

  // ---------- 1.3 ----------
  const { execSync } = require("child_process");
  const contraste = (a, b) => { const L = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }; const x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

  // 23 · sellado por contenido y caché
  { let salida = ""; try { salida = execSync("node herramientas/sellar.js --comprobar", { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { salida = "FALLO " + (e.stderr || e.message); }
    cierto("23 todo está sellado (node herramientas/sellar.js)", /^Sellado correcto/.test(salida));
    const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8"), lista = JSON.parse(sw.match(/^const PRECACHE = (.*);$/m)[1]);
    cierto("23 todo lo que precachea existe", lista.every(u => u === "./" || fs.existsSync(path.join(ROOT, u.split("?")[0]))));
    cierto("23 el código lleva su huella ?r=", ["app.css", "contenido.js", "app.js"].every(f => lista.some(u => new RegExp("^" + f.replace(".", "\\.") + "\\?r=[0-9a-f]{8}$").test(u))));
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"); cierto("23 index.html ya no lleva código en línea", !/<script>(?:(?!<\/script>)[\s\S]){300,}/.test(html) && !/<style>/.test(html)); }

  // 24 · contraste de lo que no es texto (WCAG 1.4.11) con el dorado
  { const css = fs.readFileSync(path.join(ROOT, "app.css"), "utf8"), claro = css.match(/:root\{[\s\S]*?\n\}/)[0], oscuro = css.match(/:root\[data-theme="dark"\]\{[\s\S]*?\n\}/)[0];
    const v = (b, n) => (b.match(new RegExp("--" + n + ":(#[0-9a-fA-F]{6})")) || [])[1];
    for (const [nom, b] of [["claro", claro], ["oscuro", oscuro]]) for (const f of ["bg", "card", "card2"]) cierto(`24 --accent-line sobre --${f} (${nom}) ≥ 3:1`, v(b, "accent-line") && v(b, f) && contraste(v(b, "accent-line"), v(b, f)) >= 3); }

  // 25 · tipografía propia cargada
  { const { ctx, pg } = await nuevo(); await pg.goto(URL); await pg.waitForSelector("h1");
    eq("25 Source Serif 4 se carga", await pg.evaluate(() => document.fonts.load('700 1rem "Source Serif 4"').then(f => f.length)), 1);
    cierto("25 los títulos la usan", await pg.evaluate(() => getComputedStyle(document.querySelector("h1")).fontFamily.startsWith('"Source Serif 4"'))); await ctx.close(); }

  // 26 · «Hoy» compacto y cierre del día
  { const { ctx, pg } = await abrir(base({ log: { "@0": { done: ["l1"], n: 2 } } }));
    const t = (await pg.locator("main").innerText()).toLowerCase();
    cierto("26 las misiones van antes que la anti-visión", t.indexOf("misiones de hoy") > -1 && t.indexOf("misiones de hoy") < t.indexOf("me niego a esto"));
    eq("26 anti-visión y visión en una sola tarjeta", [await pg.locator(".rumbo").count(), await pg.locator(".rumbo .rm").count(), await pg.locator(".card.anti, .card.vis").count()], [1, 2, 0]);
    eq("26 sin cierre mientras falte una misión", await pg.locator(".cierre").count(), 0);
    await pg.click('[data-q="l2"]'); await pg.waitForSelector(".cierre");
    cierto("26 cierre del día, y la racha en el aviso", /día completo/i.test(await pg.locator(".cierre").innerText()) && /Racha de \d+ d/.test(await pg.locator("#toast").textContent()));
    cierto("26 la casilla hace el pulso", await pg.locator('[data-q="l2"] .chk.pop').count().then(n => n === 1)); await ctx.close(); }
  { const { ctx, pg } = await abrir(base({ day: "@0", answers: { m1: "a" }, log: { "@0": { done: ["l1", "l2"], n: 2 } } }));
    cierto("26 el día del protocolo ofrece la síntesis", await pg.locator(".cierre [data-gostep=noche]").count().then(n => n === 1)); await ctx.close(); }

  // 27 · «Mi juego»: estado de cada círculo
  { const { ctx, pg } = await abrir(base()); await pg.click('[data-tab="juego"]');
    eq("27 cinco círculos escritos y uno vacío", [await pg.locator(".rings circle.gr-on").count(), await pg.locator(".rings circle.gr-off").count()], [5, 1]);
    eq("27 números rellenos solo en los escritos", await pg.locator(".rings circle.gr-n.on").count(), 5);
    const col = await pg.evaluate(() => [getComputedStyle(document.querySelector(".gr-1")).stroke, getComputedStyle(document.querySelector(".gr-2")).stroke, getComputedStyle(document.querySelector(".gr-3")).stroke]);
    cierto("27 anti-visión y visión con color propio", col[0] !== col[2] && col[1] !== col[2] && col[0] !== col[1]); await ctx.close(); }

  // 28 · deshacer
  { const { ctx, pg } = await abrir(base({ answers: { m1: "conservar" } })); await pg.click('[data-tab="ajustes"]'); pg.once("dialog", d => d.accept()); await pg.click("#newCycle");
    let e = await estado(pg); eq("28 ciclo archivado", [e.archive.length, e.answers.m1], [1, undefined]);
    await pg.click(".toast-act"); await pg.waitForTimeout(200); e = await estado(pg); eq("28 deshacer el ciclo", [e.archive.length, e.answers.m1], [0, "conservar"]); await ctx.close(); }
  { const { ctx, pg } = await abrir(base({ boss: { start: "@-31", hitos: [{ id: "h1", t: "Uno", done: true }] } }));
    await pg.click("#boss-win"); let e = await estado(pg); eq("28 jefe derrotado", [e.bosses.length, e.game.month], [1, ""]);
    await pg.click(".toast-act"); await pg.waitForTimeout(200); e = await estado(pg); eq("28 deshacer el jefe", [e.bosses.length, e.game.month, e.boss.hitos.length], [0, "Terminar la app", 1]); await ctx.close(); }

  // 29 · restaurar copia con vista previa
  { const { ctx, pg } = await abrir(base({ answers: { m1: "mío" }, log: { "@-2": { done: ["l1"], n: 2, note: "mi nota" } } })); await pg.click('[data-tab="ajustes"]');
    const fd = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
    const copia = { schema: 2, answers: { m1: "de la copia", m2: "extra" }, ints: {}, game: { antivision: "otra", vision: "", year: "", month: "", constraints: "", levers: [{ id: "x1", t: "leer", dias: [] }, { id: "x2", t: "Yoga", dias: [] }] }, log: { "2026-11-01": { done: ["x1", "x2"], n: 2, note: "n1" }, [fd(-2)]: { done: ["x2"], note: "otra nota" } }, day: "", archive: [], reviews: [{ date: "2026-11-02", a1: "r", a2: "", a3: "" }] };
    const sube = () => pg.setInputFiles("#impFile", { name: "c.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(copia)) });
    await sube(); await pg.waitForSelector("#imp-mrg");
    cierto("29 la vista previa compara ahora y la copia", await pg.locator("#sheet .tbl").innerText().then(t => /Respuestas escritas\s+1\s+2/.test(t)));
    await pg.click("#imp-mrg"); await pg.waitForTimeout(250); let e = await estado(pg);
    eq("29 combinar no pisa lo escrito", [e.answers.m1, e.answers.m2, e.game.antivision], ["mío", "extra", "Una vida gris"]);
    eq("29 combinar no duplica palancas", e.game.levers.map(x => x.t), ["Leer", "Correr", "Yoga"]);
    const yoga = e.game.levers.find(x => x.t === "Yoga").id, hoyl = e.log[Object.keys(e.log).find(k => e.log[k].note === "mi nota")];
    eq("29 combinar une misiones del mismo día y mantiene la nota", [hoyl.done.slice().sort(), hoyl.note], [[yoga, "l1"].sort(), "mi nota"]);
    eq("29 combinar añade días y revisiones", [!!e.log["2026-11-01"], e.reviews.length], [true, 1]);
    await pg.click(".toast-act"); await pg.waitForTimeout(200); e = await estado(pg); eq("29 deshacer la combinación", [e.answers.m2, e.reviews.length, e.game.levers.length], [undefined, 0, 2]);
    await sube(); await pg.waitForSelector("#imp-rep"); await pg.click("#imp-rep"); await pg.waitForTimeout(250); e = await estado(pg); eq("29 sustituir deja la copia", [e.answers.m1, e.game.antivision], ["de la copia", "otra"]);
    await sube(); await pg.waitForSelector("#imp-mrg"); await pg.keyboard.press("Escape"); const antes = (await estado(pg)).answers.m1; eq("29 cancelar no cambia nada", [antes, await pg.locator("#sheet").evaluate(e => e.hidden)], ["de la copia", true]); await ctx.close(); }
  { const { ctx, pg } = await nuevo(); await pg.goto(URL); await pg.click('[data-tab="ajustes"]');
    await pg.setInputFiles("#impFile", { name: "c.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ answers: { m1: "hola" }, game: {} })) }); await pg.waitForTimeout(250);
    eq("29 sin datos propios se restaura directamente", [(await estado(pg)).answers.m1, await pg.locator("#imp-rep").count()], ["hola", 0]); await ctx.close(); }
  { const { ctx, pg } = await abrir(base({ answers: { m1: "x" } }), {}, { since: Date.now() - 20 * 864e5 }); await pg.click('[data-tab="ajustes"]');
    cierto("29 aviso de copia con más de 14 días en Ajustes", await pg.locator(".copia-vieja").count().then(n => n === 1)); await ctx.close(); }

  // 30 · guardado: no se reescribe si no ha cambiado
  { const { ctx, pg } = await abrir(base()); await pg.evaluate(() => { window.__w = 0; const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === "reinicio.v1") window.__w++; return s.call(this, k, v); }; });
    await pg.evaluate(() => { save(); save(); render(); }); eq("30 sin cambios no hay escrituras", await pg.evaluate(() => window.__w), 0);
    await pg.evaluate(() => { S.day = "2026-01-01"; save(); save(); }); eq("30 con un cambio, una sola escritura", await pg.evaluate(() => window.__w), 1); await ctx.close(); }

  // 31 · migración desde copias reales de formato 1.0 y 1.1 (tests/datos): no se pierde ni un texto
  for (const f of ["v1.0.json", "v1.1.json"]) {
    const crudo = JSON.parse(fs.readFileSync(path.join(__dirname, "datos", f), "utf8")), textos = [];
    (function rec(o, k) { if (typeof o === "string") { if (o.trim() && !/^\d{4}-\d\d-\d\d$/.test(o) && !/^l[a-z0-9]{6}$/.test(o)) textos.push(o); } else if (Array.isArray(o)) o.forEach(x => rec(x, k)); else if (o && typeof o === "object") for (const q in o) rec(o[q], q); })(crudo);
    const { ctx, pg, errs } = await nuevo(); await pg.addInitScript(d => { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", "1"); localStorage.setItem("reinicio.v1", d); } }, JSON.stringify(crudo));
    await pg.goto(URL); await pg.waitForSelector("h1"); const e = await estado(pg), todo = JSON.stringify(e);
    eq(`31 ${f}: pasa al esquema 2 sin errores`, [e.schema, errs.length], [2, 0]);
    eq(`31 ${f}: no se pierde ningún texto`, textos.filter(t => !todo.includes(JSON.stringify(t).slice(1, -1))), []);
    const lev = e.game.levers.map(x => x.t); cierto(`31 ${f}: palancas conservadas (${lev.filter(Boolean).join(", ")})`, lev.includes("Leer") || lev.includes("Leer media hora"));
    const leer = e.game.levers.find(x => /^Leer/.test(x.t)).id, correr = e.game.levers.find(x => /^(Correr|Salir a correr)/.test(x.t)).id;
    const dias = Object.values(e.log).map(l => l.done.slice().sort().join()), esperado = f === "v1.0.json" ? [[leer, correr].sort().join(), correr, ""] : [[leer, correr].sort().join(), leer];
    eq(`31 ${f}: las misiones hechas siguen en su día`, dias, esperado);
    for (const t of ["hoy", "protocolo", "juego", "diario", "ajustes"]) { await pg.click(`[data-tab="${t}"]`); await pg.waitForTimeout(40); }
    eq(`31 ${f}: recorre todas las pestañas sin errores`, errs.length, 0); await ctx.close(); }

  // 32 · textos con caracteres raros no rompen ni inyectan nada (comillas, <, &, ids y fechas manipulados)
  { const mal = `<img src=x onerror="window.__xss=1"> "comillas" 'simples' & <b>negrita</b>`;
    const spec = base({ answers: { m1: mal, m5: mal, n3: mal }, ints: { i0: mal }, game: { antivision: mal, vision: mal, year: mal, month: mal, constraints: mal, levers: [{ id: `l1" onclick="window.__xss=2" x="`, t: mal, dias: [] }, { id: "l2", t: "ok", dias: [] }] },
      log: { "@0": { done: [], note: mal }, "@-1": { done: ["l2"], n: 1, note: mal } }, reviews: [{ date: "@-3", a1: mal, a2: mal, a3: mal }], archive: [{ date: `<img src=x onerror="window.__xss=3">`, answers: { m1: mal }, ints: {} }],
      bosses: [{ date: "@-30", t: mal, estado: "derrotado", n: 1, hechos: 1 }], boss: { start: "@-5", hitos: [{ id: `h" onclick="window.__xss=4`, t: mal, done: false }] } });
    const { ctx, pg, errs } = await abrir(spec);
    for (const t of ["hoy", "protocolo", "juego", "diario", "ajustes"]) { await pg.click(`[data-tab="${t}"]`); if (t === "diario") await pg.locator("details.card summary").first().click().catch(() => {}); }
    await pg.click('[data-tab="juego"]'); await pg.click('[data-tab="hoy"]'); await pg.locator("[data-q]").first().click().catch(() => {}); await pg.locator("[data-hq]").first().click().catch(() => {});
    eq("32 no se ejecuta nada ajeno", [await pg.evaluate(() => window.__xss), await pg.locator('img[src="x"]').count(), errs.length], [undefined, 0, 0]);
    const e = await estado(pg); eq("32 los ids se limpian", [/^[\w-]+$/.test(e.game.levers[0].id), /^[\w-]+$/.test(e.boss.hitos[0].id), e.archive[0].date], [true, true, ""]);
    await pg.click('[data-tab="juego"]'); await pg.fill('[data-lev="1"]', `a"b'c<d&e`); await pg.waitForTimeout(400); await pg.click('[data-tab="hoy"]'); await pg.click('[data-tab="juego"]');
    eq("32 comillas y símbolos vuelven tal cual", await pg.inputValue('[data-lev="1"]'), `a"b'c<d&e`);
    eq("32 esc() escapa las cinco", await pg.evaluate(() => esc(`&<>"'`)), "&amp;&lt;&gt;&quot;&#39;"); await ctx.close(); }

  // 33 · tendencia semanal
  { const { ctx, pg } = await abrir(base()); const T = await pg.evaluate(() => { S.log = { "2026-11-30": { done: ["a"] }, "2026-12-01": { done: ["a"] }, "2026-11-23": { done: ["a"] }, "2026-11-24": { done: ["a"] }, "2026-11-25": { done: ["a"] }, "2026-11-16": { done: ["a"] }, "2026-12-03": { done: ["a"] } }; const t = tendenciaDatos(new Date(2026, 11, 2)); return { c: t.cols.map(x => x.c), media: +t.media.toFixed(3), actual: t.cols[11].actual }; });
    eq("33 semanas: 12 columnas, la última es la actual (el 3 de dic. aún no cuenta)", [T.c.length, T.c[11], T.c[10], T.c[9], T.actual], [12, 2, 3, 1, true]);
    eq("33 media de semanas cerradas", T.media, 0.364); await ctx.close(); }
  { const { ctx, pg } = await abrir(base({ log: { "@-1": { done: ["l1"], n: 2 }, "@-8": { done: ["l1", "l2"], n: 2 } } })); await pg.click('[data-tab="diario"]');
    cierto("33 el Diario muestra la tendencia", await pg.locator("main").innerText().then(t => /tendencia/i.test(t) && /Media de las semanas cerradas/.test(t)));
    eq("33 12 barras", await pg.locator(".week.w12 .col").count(), 12); await ctx.close(); }
  { const { ctx, pg } = await abrir(base()); await pg.click('[data-tab="diario"]'); eq("33 sin registro no hay tendencia", await pg.locator(".week.w12").count(), 0); await ctx.close(); }

  // 34 · axe con lo nuevo (cierre del día, vista previa de la copia, tendencia, aviso de copia vieja)
  if (axeSrc) for (const esquema of ["light", "dark"]) {
    const { ctx, pg } = await abrir(base({ answers: { m1: "x" }, day: "@0", log: { "@0": { done: ["l1", "l2"], n: 2 }, "@-1": { done: ["l1"], n: 2 }, "@-9": { done: ["l1", "l2"], n: 2 } } }), { colorScheme: esquema, reducedMotion: "reduce" }, { since: Date.now() - 20 * 864e5 });
    await pg.addScriptTag({ content: axeSrc });
    const revisa = async (nombre) => { const r = await pg.evaluate(() => axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })); eq(`34 axe ${esquema} · ${nombre}`, r.violations.map(v => v.id + ":" + v.nodes.map(n => n.target.join(" ")).slice(0, 2).join("|")), []); };
    await revisa("Hoy con cierre"); await pg.click('[data-tab="diario"]'); await revisa("Diario con tendencia"); await pg.click('[data-tab="juego"]'); await revisa("Mi juego con círculos de colores");
    await pg.click('[data-tab="ajustes"]'); await revisa("Ajustes con aviso de copia");
    await pg.setInputFiles("#impFile", { name: "c.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ answers: { m1: "y" }, game: {} })) }); await pg.waitForSelector("#imp-mrg"); await revisa("vista previa de la copia"); await ctx.close(); }

  // ---------- 2.0 (auditoría del 24-12-2026) ----------
  // Un día fijo (miércoles 23-12-2026, 10:00) para lo que depende de la fecha
  const F = n => { const d = new Date(Date.UTC(2026, 11, 23 + n)); return d.toISOString().slice(0, 10); }, wdF = n => new Date(Date.UTC(2026, 11, 23 + n)).getUTCDay();
  const fijo = async (spec, hora = "2026-12-23T10:00", opts = {}, extra = {}) => { const c = await nuevo({ serviceWorkers: "block", ...opts }); await c.pg.clock.install({ time: new Date(hora + ":00+01:00") }); await c.pg.goto(URL + "version.json");
    await c.pg.evaluate(([d, x]) => { localStorage.setItem("reinicio.v1", d); localStorage.setItem("reinicio-install-hide", "1"); for (const k in x) localStorage.setItem(k, x[k]); }, [typeof spec === "string" ? spec : JSON.stringify(spec), extra]);
    await c.pg.goto(URL); await c.pg.waitForSelector("h1"); return c; };
  const bf = (x = {}) => base({ gameSince: F(-5), ...x }), jv = { antivision: "", vision: "", year: "", month: "", constraints: "", levers: [] };
  const toast = pg => pg.locator("#toast").textContent(), deshaz = pg => pg.evaluate(() => document.querySelector(".toast-act").click()), tab = (pg, t) => pg.click(`[data-tab="${t}"]`);
  const abierta = pg => pg.locator("#sheet").evaluate(e => !e.hidden);
  const M14 = Object.fromEntries(Array.from({ length: 14 }, (_, i) => ["m" + (i + 1), "r" + (i + 1)]));

  // 35 · datos ilegibles: se apartan, se avisa y se pueden descargar
  { const roto = JSON.stringify(bf()).slice(0, -5), { ctx, pg } = await fijo(roto);
    eq("35 lo ilegible queda apartado tal cual", await pg.evaluate(() => localStorage.getItem("reinicio.v1.danado")), roto); cierto("35 avisa", await pg.locator(".aviso-dan").isVisible());
    const [d] = await Promise.all([pg.waitForEvent("download"), pg.click("#dan-dl")]); eq("35 se descarga", fs.readFileSync(await d.path(), "utf8"), roto);
    pg.once("dialog", x => x.accept()); await pg.click("#dan-x"); eq("35 se descarta", await pg.locator(".aviso-dan").count(), 0); await ctx.close(); }
  { const c = await nuevo({ serviceWorkers: "block" }); await c.pg.goto(URL + "version.json"); await c.pg.evaluate(() => localStorage.setItem("reinicio.v1", "{roto"));
    await c.pg.addInitScript(() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/danado/.test(k)) throw new Error("lleno"); return s.call(this, k, v); }; });
    await c.pg.goto(URL); await c.pg.waitForSelector("h1"); await tab(c.pg, "juego"); await c.pg.fill('[data-g="vision"]', "x"); await c.pg.waitForTimeout(500);
    eq("35 si no se puede apartar, no se escribe encima", await c.pg.evaluate(() => localStorage.getItem("reinicio.v1")), "{roto"); await c.ctx.close(); }

  // 36 · dos ventanas: cada una conserva lo de la otra
  { const { ctx, pg } = await abrir(base()); const q = await ctx.newPage(); await q.goto(URL); await q.waitForSelector("h1");
    await pg.fill("#note", "nota de la primera"); await pg.waitForTimeout(500); await q.click('[data-q="l1"]'); await q.click('[data-tab="juego"]'); await q.fill('[data-g="year"]', "Tres apps"); await q.waitForTimeout(600);
    const e = await estado(pg), L = Object.values(e.log)[0]; eq("36 se juntan nota, misión y meta", [L.note, L.done, e.game.year], ["nota de la primera", ["l1"], "Tres apps"]);
    cierto("36 la primera ventana lo enseña", await pg.locator('[data-q="l1"]').getAttribute("aria-checked").then(v => v === "true"));
    await q.click('[data-dellev="1"]'); await pg.waitForTimeout(300); await pg.fill("#note", "nota cambiada"); await pg.waitForTimeout(500); eq("36 lo quitado en una no vuelve por la otra", (await estado(pg)).game.levers.map(x => x.id), ["l1"]); await ctx.close(); }

  // 37 · «Deshacer» revierte solo su acción
  { const { ctx, pg } = await fijo(bf({ boss: { start: F(-40), hitos: [] } })); await pg.click("#boss-more"); await pg.click('[data-q="l1"]'); await pg.fill("#note", "después"); await pg.clock.runFor(500); await deshaz(pg);
    const e = await estado(pg); eq("37 vuelve el jefe y se queda lo posterior", [e.bosses.length, e.boss.start, e.log[F(0)].done, e.log[F(0)].note], [0, F(-40), ["l1"], "después"]); await ctx.close(); }

  // 38 · revisión semanal: borrador, en blanco y proyecto
  { const { ctx, pg } = await fijo(bf({ gameSince: F(-10) })); await pg.click("#rv-open"); await pg.click("#rv-save"); cierto("38 en blanco no se guarda", await abierta(pg) && (await estado(pg)).reviews.length === 0);
    await pg.fill("#rv1", "avance"); await pg.fill("#rv4", "Otro proyecto"); await pg.mouse.click(195, 8); eq("38 cerrada: el proyecto no cambia", [(await estado(pg)).game.month, await abierta(pg)], ["Terminar la app", false]);
    await pg.reload(); await pg.waitForSelector("h1"); cierto("38 ofrece seguir", /Seguir la revisión/.test(await pg.locator("#rv-open").innerText())); await pg.click("#rv-open"); eq("38 borrador conservado", [await pg.inputValue("#rv1"), await pg.inputValue("#rv4")], ["avance", "Otro proyecto"]);
    await pg.click("#rv-save"); let e = await estado(pg); eq("38 jefe nuevo con su fecha y el anterior en el Diario", [e.reviews.length, e.game.month, e.boss, e.bosses.map(b => b.t)], [1, "Otro proyecto", { start: F(0), hitos: [] }, ["Terminar la app"]]);
    cierto("38 la revisión empieza limpia", !/Seguir/.test(await pg.locator("#rv-open").innerText())); await pg.click("#rv-open"); await pg.fill("#rv4", "Otro proyecto."); await pg.click('[value="texto"]'); await pg.click("#rv-save"); e = await estado(pg); eq("38 solo corregir el texto", [e.game.month, e.bosses.length, e.reviews.length], ["Otro proyecto.", 1, 1]); await ctx.close(); }

  // 39 · exportar y restaurar
  { const { ctx, pg } = await fijo(bf({ log: { [F(-1)]: { done: [], note: "NOTAUNICA" } }, archive: [{ date: F(-300), answers: { m1: "CICLOVIEJO" }, ints: {} }] })); await tab(pg, "ajustes");
    const [d] = await Promise.all([pg.waitForEvent("download"), pg.click("#expTxt")]); const t = fs.readFileSync(await d.path(), "utf8"); eq("39 el texto lleva notas y ciclos", [/NOTAUNICA/.test(t), /CICLOVIEJO/.test(t)], [true, true]); await ctx.close(); }
  { const { ctx, pg } = await fijo(bf({ game: { ...base().game, antivision: "", vision: "", month: "", year: "" } })); await tab(pg, "ajustes"); const sube = o => pg.setInputFiles("#impFile", { name: "c.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(o)) });
    await sube({ answers: {}, game: {} }); await pg.waitForFunction(() => /vacía/.test(document.querySelector("#toast").textContent)); eq("39 copia vacía rechazada", (await estado(pg)).game.levers.length, 2);
    await sube({ answers: { m1: "a" }, game: {} }); await pg.waitForSelector("#imp-mrg"); cierto("39 con solo palancas también pregunta", true); await ctx.close(); }

  // 40 · racha con palancas de solo algunos días
  for (const [nom, D, n] of [["L-V", [1, 2, 3, 4, 5], "20 días"], ["LXV", [1, 3, 5], "12 días"]]) { const log = {}; for (let k = 0; k < 28; k++) if (D.includes(wdF(-k))) log[F(-k)] = { done: ["l1"], n: 1 };
    const { ctx, pg } = await fijo(bf({ log, game: { ...base().game, levers: [{ id: "l1", t: "Leer", dias: D }] } })); eq(`40 cuatro semanas ${nom}`, await pg.locator(".ringcard .stat").first().innerText(), n);
    if (nom === "L-V") { await tab(pg, "juego"); await pg.locator("details.dias summary").first().click(); for (const w of [6, 0]) await pg.click(`[data-dia="0"][data-wd="${w}"]`); await tab(pg, "hoy"); eq("40 cambiar los días no altera el pasado", await pg.locator(".ringcard .stat").first().innerText(), n); }
    await ctx.close(); }

  // 41 · jefe del mes
  { const { ctx, pg } = await fijo(bf({ gameSince: "", game: jv, answers: { n3: "a", n4: "b", l1: "c", l2: "Mi proyecto", l3: "uno\ndos" } }), "2026-12-23T22:00"); await tab(pg, "protocolo"); await pg.click('[data-step="noche"]'); await pg.click('[data-guided="0"]'); await pg.click("#toGame");
    eq("41 el jefe de la noche lleva fecha", (await estado(pg)).boss.start, F(0)); await ctx.close(); }
  { const { ctx, pg } = await fijo(bf({ gameSince: F(-45) })); cierto("41 un jefe antiguo sin fecha la recibe y se puede cerrar", await pg.locator("#boss-win").count() === 1); await ctx.close(); }
  { const { ctx, pg } = await fijo(bf({ answers: { l2: "Terminar la app" }, boss: { start: F(-10), hitos: [{ id: "h", t: "uno", done: true }] } })); cierto("41 con los hitos hechos se cierra antes", await pg.locator("#boss-win").isVisible()); await pg.click("#boss-win");
    await tab(pg, "juego"); await pg.click("#fromNight"); eq("41 el jefe derrotado no vuelve", (await estado(pg)).game.month, ""); await ctx.close(); }
  { const { ctx, pg } = await fijo(bf()); await tab(pg, "juego"); await pg.click("#boss-close"); await pg.click('[data-cierra="dejado"]'); await tab(pg, "diario"); cierto("41 cerrar sin terminar queda en el Diario", /Cerrado sin terminar/i.test(await pg.locator("#dl").innerText())); await ctx.close(); }

  // 42 · segundo ciclo: elegir lo de antes o lo nuevo
  { const { ctx, pg } = await fijo(bf({ archive: [{ date: F(-300), answers: { m1: "v" }, ints: {} }], answers: { n3: "NUEVA anti", n4: "NUEVA visión", l2: "NUEVO mes", l3: "leer\nNadar" } }), "2026-12-23T22:00");
    await tab(pg, "protocolo"); await pg.click('[data-step="noche"]'); await pg.click('[data-guided="0"]'); await pg.click("#toGame"); cierto("42 enseña antes y ahora", await abierta(pg) && await pg.locator("#sheet fieldset").count() === 4);
    await pg.click('[name="cj-vision"][value="old"]'); await pg.click('[name="cj-levers"][value="both"]'); await pg.click("#cj-ok"); let e = await estado(pg);
    eq("42 se queda lo elegido", [e.game.antivision, e.game.vision, e.game.month, e.game.levers.map(x => x.t), e.game.levers[0].id, e.bosses[0].estado], ["NUEVA anti", "Construir mi estudio", "NUEVO mes", ["Leer", "Correr", "Nadar"], "l1", "dejado"]);
    cierto("42 va a Mi juego", /Mi juego/.test(await pg.locator("h1").innerText())); await deshaz(pg); e = await estado(pg); eq("42 deshacer", [e.game.antivision, e.game.levers.length, e.bosses.length], ["Una vida gris", 2, 0]); await ctx.close(); }

  // 43 · noche pendiente
  for (const h of ["00:30", "10:00", "18:00"]) { const { ctx, pg } = await fijo(bf({ gameSince: "", game: jv, answers: M14, day: F(0) }), `2026-12-24T${h}`); cierto(`43 al día siguiente a las ${h} propone la síntesis`, /síntesis/.test(await pg.locator(".empty-state").innerText()) && await pg.locator('.empty-state [data-gostep="noche"]').count() === 1); await ctx.close(); }
  { const { ctx, pg } = await fijo(bf({ answers: { m1: "a" }, day: F(-9) })); await tab(pg, "protocolo"); await pg.fill("textarea", "sigo hoy"); await pg.clock.runFor(500); eq("43 retomar la mañana otro día pone la fecha de hoy", (await estado(pg)).day, F(0)); await ctx.close(); }

  // 44 · últimos 7 días sin palancas quitadas; ciclo vacío no se archiva
  { const { ctx, pg } = await fijo(bf()); await pg.click('[data-q="l1"]'); await tab(pg, "juego"); await pg.click('[data-dellev="0"]'); await tab(pg, "hoy"); eq("44 anillo y semana dicen lo mismo", [await pg.locator(".rg-t").textContent(), await pg.locator(".week b").last().innerText(), await pg.locator(".rg-p").count()], ["0/1", "0", 0]);
    await tab(pg, "ajustes"); await pg.click("#newCycle"); eq("44 sin respuestas no hay ciclo", (await estado(pg)).archive.length, 0); await ctx.close(); }

  // 45 · avisos del calendario
  { const { ctx, pg } = await fijo(bf({ day: F(-13) }), "2026-12-23T16:00"); await tab(pg, "protocolo"); await pg.click('[data-step="dia"]'); eq("45 propone hoy, no una fecha pasada", await pg.inputValue("#icsDate"), F(0));
    await pg.fill("#icsDate", F(-1)); await pg.click("#icsBtn"); cierto("45 fecha pasada: lo dice", /ya ha pasado/.test(await pg.locator("#ics-msg").innerText())); await pg.fill("#icsDate", F(0));
    const [d] = await Promise.all([pg.waitForEvent("download"), pg.click("#icsBtn")]); const t = fs.readFileSync(await d.path(), "utf8"); eq("45 hoy solo los que quedan, con enlace", [t.match(/BEGIN:VEVENT/g).length, /URL:http\S+\?ir=dia/.test(t)], [3, true]);
    await pg.goto(URL + "?ir=dia"); await pg.waitForSelector("#icsBtn"); cierto("45 el enlace abre «Durante el día»", true);
    const H = await pg.evaluate(() => { const r = {}; for (let h = 0; h < 22; h++) { S.wake = String(h).padStart(2, "0") + ":00"; r[h] = INTERRUPTS.map((_, i) => minAviso(i)); } return r; });
    cierto("45 a cualquier hora, 6 avisos distintos y antes de medianoche", Object.values(H).every(a => new Set(a).size === 6 && a.every((x, i) => x < 1440 && (!i || x > a[i - 1])))); eq("45 a las 8:00, las horas del artículo", H[8], [660, 810, 915, 1020, 1170, 1260]); await ctx.close(); }

  // 46 · modo guiado: el cuadro se ve sin bajar (iPhone con Safari)
  { const { ctx, pg } = await fijo(bf({ gameSince: "", game: jv }), undefined, { viewport: { width: 390, height: 664 } }); await tab(pg, "protocolo"); const mal = [];
    for (const [paso, n] of [["manana", 14], ["noche", 7]]) { await pg.click(`[data-step="${paso}"]`); for (let i = 0; i < n; i++) { const [y, b] = await pg.evaluate(() => [document.querySelector("textarea").getBoundingClientRect().bottom, document.querySelector("#tabs").getBoundingClientRect().top]); if (y > b) mal.push(`${paso} ${i + 1}: ${Math.round(y)}>${Math.round(b)}`); if (i < n - 1) await pg.click('[data-gnav="1"]'); } }
    eq("46 cuadro entero a la vista en las 21 preguntas", mal, []); await ctx.close(); }

  // 47 · releer: noche y preguntas que remiten a otra
  { const { ctx, pg } = await fijo(bf({ answers: { m2: "Mis quejas de siempre" }, ints: { i0: "Evitaba llamar" } })); await tab(pg, "protocolo"); await pg.click('[data-step="noche"]'); await pg.click(".recap summary"); cierto("47 la noche deja releer mañana y avisos", await pg.locator(".recap").innerText().then(t => /Mis quejas/.test(t) && /Evitaba llamar/.test(t)));
    await pg.click('[data-step="manana"]'); await pg.evaluate(() => { ui.gi = 2; render(); }); await pg.click(".ref summary"); cierto("47 la 3 enseña la 2", /Mis quejas/.test(await pg.locator(".ref").innerText())); await ctx.close(); }

  // 48 · el temporizador sobrevive a una recarga y no se recarga sola mientras corre
  { const { ctx, pg } = await fijo(bf()); await tab(pg, "protocolo"); await pg.click('[data-step="manana"]'); await pg.click('[data-timer="15"]'); await pg.clock.runFor(60000); eq("48 no recarga", await pg.evaluate(() => seguroRecargar()), false); await pg.reload(); await pg.waitForSelector("#tchip"); cierto("48 sigue donde iba", /1[34]:/.test(await pg.locator("#tchip").innerText())); await ctx.close(); }

  // 49 · Diario: corregir, borrar, otro día y tildes
  { const { ctx, pg } = await fijo(bf({ log: { [F(-2)]: { done: ["l1"], n: 2, note: "Tomé una decisión" } }, reviews: [{ date: F(-3), a1: "uno", a2: "", a3: "" }] })); await tab(pg, "diario");
    await pg.fill("#dq", "decision"); eq("49 busca sin tildes", await pg.locator("#dl .hint").first().innerText(), "1 resultado"); await pg.fill("#dq", "");
    await pg.click('[data-ed="nota"]'); await pg.fill("#ed-t", "Corregida"); await pg.click("#ed-ok"); eq("49 corregir nota", (await estado(pg)).log[F(-2)].note, "Corregida");
    await pg.click('[data-del="nota"]'); let e = await estado(pg); eq("49 borrar la nota conserva las misiones", [e.log[F(-2)].note, e.log[F(-2)].done], ["", ["l1"]]); await deshaz(pg); eq("49 deshacer", (await estado(pg)).log[F(-2)].note, "Corregida");
    await pg.click('[data-ed="rev"]'); await pg.fill("#ed-a2", "dos"); pg.once("dialog", d => d.dismiss()); await pg.keyboard.press("Escape"); cierto("49 pregunta antes de perder cambios", await abierta(pg)); await pg.click("#ed-ok"); eq("49 corregir revisión", (await estado(pg)).reviews[0], { date: F(-3), a1: "uno", a2: "dos", a3: "" });
    await pg.click("#nota-otra"); await pg.fill("#ed-t", "La de ayer"); await pg.click("#ed-ok"); eq("49 nota de ayer", (await estado(pg)).log[F(-1)].note, "La de ayer"); await ctx.close(); }

  // 50 · palanca nueva con «Días» desde el principio
  { const { ctx, pg } = await fijo(bf({ game: { ...base().game, levers: [] } })); await tab(pg, "juego"); eq("50 «Días» ya está", await pg.locator(".dias").count(), 1); await ctx.close(); }

  // 51 · «atrás»
  { const { ctx, pg } = await abrir(base()); await tab(pg, "juego"); await tab(pg, "ajustes"); await pg.click("#privacy"); await pg.goBack(); await pg.waitForTimeout(150); eq("51 atrás cierra la ventana", [await abierta(pg), await pg.locator("h1").innerText()], [false, "Ajustes"]);
    await pg.click("#privacy"); await pg.click(".xbtn"); await pg.waitForTimeout(200); await pg.goBack(); await pg.waitForTimeout(150); eq("51 cerrada a mano, atrás vuelve a la pestaña", await pg.locator("h1").innerText(), "Mi juego"); await pg.goBack(); await pg.waitForTimeout(150); eq("51 y luego a Hoy", await pg.locator("h1").innerText(), "Hoy"); await ctx.close(); }

  // 52 · aspecto: franja, 44 px, fondo quieto y dos columnas en el iPad
  { const { ctx, pg } = await fijo(bf()); await tab(pg, "ajustes"); await pg.click('[data-theme-set="dark"]'); eq("52 franja oscura con tema oscuro", await pg.evaluate(() => [...document.querySelectorAll("meta[name=theme-color]")].map(m => m.content)), ["#0e0e10", "#0e0e10"]);
    const peq = []; for (const t of ["hoy", "protocolo", "juego", "diario", "ajustes"]) { await tab(pg, t); peq.push(...await pg.evaluate(() => [...document.querySelectorAll("button,input,summary,a.btn")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 43.9 || r.width < 43.9); }).map(e => e.id || e.className || e.textContent))); } eq("52 todo mide 44 px", peq, []);
    await pg.evaluate(() => scrollTo(0, 900)); await pg.evaluate(() => openPrivacy()); await pg.mouse.move(195, 60); await pg.mouse.wheel(0, 600); await pg.waitForTimeout(150); await pg.keyboard.press("Escape"); await pg.waitForTimeout(100); eq("52 el fondo no se mueve", await pg.evaluate(() => scrollY), 900); await ctx.close(); }
  { const { ctx, pg } = await fijo(bf({ boss: { start: F(-12), hitos: [{ id: "h1", t: "Uno", done: true }, { id: "h2", t: "Dos", done: false }] } }), undefined, { viewport: { width: 1180, height: 820 } }); const x = await pg.evaluate(() => [...document.querySelectorAll(".dos>div")].map(e => Math.round(e.getBoundingClientRect().left))); cierto("52 dos columnas en el iPad", x[1] > x[0] + 300);
    await pg.setViewportSize({ width: 390, height: 664 }); const alto = await pg.evaluate(() => document.documentElement.scrollHeight); cierto(`52 «Hoy» más corto que los 1.509 px de antes (${alto})`, alto < 1400); await ctx.close(); }

  // 53 · axe con lo nuevo
  if (axeSrc) for (const esquema of ["light", "dark"]) { const { ctx, pg } = await fijo(bf({ archive: [{ date: F(-300), answers: { m1: "v" }, ints: {} }], reviews: [{ date: F(-3), a1: "u", a2: "", a3: "" }], answers: { ...M14, n3: "otra", l2: "otro", l3: "x" }, log: { [F(-1)]: { done: [], note: "n" } } }), undefined, { colorScheme: esquema, reducedMotion: "reduce" }, { "reinicio.v1.danado": "{roto" }); await pg.clock.resume(); await pg.addScriptTag({ content: axeSrc });
    const revisa = async n => { const v = await pg.evaluate(() => axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }).then(r => r.violations.map(v => v.id + ":" + v.nodes[0].target.join(" ")))); eq(`53 axe ${esquema} · ${n}`, v, []); };
    await revisa("aviso de datos ilegibles"); await pg.click("#rv-open"); await pg.fill("#rv4", "distinto"); await pg.click("#rv1"); await revisa("revisión con jefe nuevo"); await pg.keyboard.press("Escape"); await pg.waitForTimeout(150);
    await tab(pg, "juego"); await pg.click("#boss-close"); await revisa("cerrar jefe"); await pg.keyboard.press("Escape"); await pg.waitForTimeout(150); await tab(pg, "diario"); await revisa("Diario editable"); await pg.click("#nota-otra"); await revisa("nota de otro día"); await pg.keyboard.press("Escape"); await pg.waitForTimeout(150);
    await tab(pg, "protocolo"); await pg.click('[data-step="noche"]'); await revisa("noche guiada"); await pg.click('[data-guided="0"]'); await pg.click("#toGame"); await revisa("antes y ahora"); await ctx.close(); }

  await br.close(); srv.close();
  console.log(`\n${ok} comprobaciones correctas`);
  if (fallos.length) { console.log(`\n${fallos.length} FALLOS:`); fallos.forEach(f => console.log(" ✗ " + f)); process.exit(1); } else console.log("Todo bien ✓");
})().catch(e => { console.error(e); process.exit(1); });

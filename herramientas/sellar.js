// © 2026 Carlos Moreno Otto. Todos los derechos reservados.
// Sella la versión por contenido: pone el «?r=<huella>» de app.css, contenido.js, nube.js y app.js en index.html,
// y el nombre de la caché y la lista de archivos en sw.js. Así, cambiar un archivo cambia su dirección y su caché,
// y ya no hay que acordarse de subir números a mano (solo el de versión).
//   node herramientas/sellar.js              escribe los cambios
//   node herramientas/sellar.js --comprobar  no escribe; falla si algo no está sellado (lo usan las pruebas)
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const RAIZ = path.join(__dirname, "..");
const ACTIVOS = ["app.css", "contenido.js", "nube.js", "app.js"];
const OTROS = ["manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-152.png", "icon-167.png", "icon-maskable-512.png", "favicon-32.png", "fuentes/SourceSerif4-600.woff2", "fuentes/SourceSerif4-700.woff2"];
const leer = f => fs.readFileSync(path.join(RAIZ, f));
const huella = bufs => { const h = crypto.createHash("sha1"); bufs.forEach(b => h.update(b)); return h.digest("hex").slice(0, 8); };

function calcula() {
  const r = huella(ACTIVOS.map(leer));
  let html = leer("index.html").toString("utf8");
  html = html.replace(/(app\.css|contenido\.js|nube\.js|app\.js)\?r=[^"']*/g, `$1?r=${r}`);
  // La política de contenido solo deja correr el código de la app y este pequeño script de la cabecera, por su huella
  const linea = (html.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || "";
  html = html.replace(/'sha256-[^']*'/, `'sha256-${crypto.createHash("sha256").update(linea).digest("base64")}'`);
  const version = (html.match(/name="app-version" content="([^"]+)"/) || [])[1];
  if (!version) throw new Error("index.html no tiene app-version");
  const cache = `reinicio-${version}-${huella([Buffer.from(html), ...ACTIVOS.map(leer), ...OTROS.map(leer)])}`;
  const precache = ["./", "index.html", ...ACTIVOS.map(f => `${f}?r=${r}`), ...OTROS];
  let sw = leer("sw.js").toString("utf8");
  sw = sw.replace(/^const CACHE = .*$/m, `const CACHE = ${JSON.stringify(cache)};`).replace(/^const PRECACHE = .*$/m, `const PRECACHE = ${JSON.stringify(precache)};`);
  const vj = JSON.stringify({ version }) + "\n";
  return { html, sw, vj, version, cache, r };
}

const c = calcula(), actual = { html: leer("index.html").toString("utf8"), sw: leer("sw.js").toString("utf8"), vj: leer("version.json").toString("utf8") };
if (process.argv.includes("--comprobar")) {
  const mal = ["html", "sw", "vj"].filter(k => c[k] !== actual[k]);
  if (mal.length) { console.error("Sin sellar o desfasado: " + mal.join(", ") + ". Ejecuta: node herramientas/sellar.js"); process.exit(1); }
  console.log("Sellado correcto · versión " + c.version + " · " + c.cache); process.exit(0);
}
fs.writeFileSync(path.join(RAIZ, "index.html"), c.html); fs.writeFileSync(path.join(RAIZ, "sw.js"), c.sw); fs.writeFileSync(path.join(RAIZ, "version.json"), c.vj);
console.log("Sellado · versión " + c.version + " · " + c.cache + " · r=" + c.r);

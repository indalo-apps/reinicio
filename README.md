# Reinicio · Arregla tu vida en un día

© 2026 **Carlos Moreno Otto**. Todos los derechos reservados (ver [LICENSE](LICENSE)).

App para hacer en el móvil el protocolo de un día de Dan Koe: las preguntas de la mañana, los avisos durante el día (que se añaden al Calendario) y la síntesis de la noche. Después, «Mi juego» (anti-visión, visión, meta a 1 año, proyecto a 1 mes, palancas diarias y restricciones) y una pantalla «Hoy» con las misiones del día, racha y nota diaria. Todo se guarda en el móvil; si se quiere, se sincroniza cifrado entre aparatos.

**Versión 3.1**: sincronización en marcha (`https://reinicio-nube.carlos-bd9.workers.dev`, se despliega con Workers Builds al cambiar `main`).

**Versión 3.0**: los 26 puntos del análisis del 28-12-2026. «Prepara tu día» (día, hora de inicio, avisos movibles), agenda de lo que toca arriba en «Hoy» (`agenda()`), calendario del mes para corregir días (`estadoDia()`, `abreDia()`), revisión con la semana delante, «Mi protocolo» al terminar, Ajustes en tarjetas. En `nube.js`: copia con contraseña, bloqueo con PIN y sincronización cifrada de extremo a extremo con el Worker de `servidor/`. Política de contenido (CSP) y `noindex`.

**Versión 2.0**: los 35 puntos de la auditoría del 24-12-2026. Datos: lo ilegible se aparta (`reinicio.v1.danado`), dos ventanas se juntan dato a dato (`mezcla()`), «Deshacer» revierte solo su acción, revisión semanal en borrador. Racha según lo que tocaba cada día (`plan`), jefe del mes con fecha y cierre propio, segundo ciclo con elección entre lo de antes y lo nuevo, noche pendiente. Avisos sin fechas pasadas ni horas amontonadas. Modo guiado compacto, relectura en la noche, Diario editable, buscador sin tildes, «atrás» del móvil y dos columnas en el iPad en horizontal.

**Versión 1.3.1**: letra de los botones y títulos.

**Versión 1.3**: «Hoy» más corto (misiones justo bajo «Ahora toca», anti-visión y visión en una tarjeta) y cierre del día con la racha; círculos de «Mi juego» con estado y color propio; «Deshacer» al archivar un ciclo, cerrar un jefe, rellenar el juego o restaurar una copia; restaurar copia con vista previa (combinar o sustituir); tendencia de 12 semanas en el Diario; tipografía propia (Source Serif 4), más contraste del dorado en el modo claro y tarjetas más ligeras; la app se reparte en `app.css`, `contenido.js` y `app.js`, con la caché sellada por contenido; textos y datos importados saneados; pruebas con datos reales de las versiones 1.0 y 1.1.

**Versión 1.2**: pestaña Diario con buscador, hora de inicio propia, jefe del mes con hitos y cuenta atrás, racha con día de descanso, palancas por días de la semana, mapa de círculos tocable, anillo animado, teclado sin barra, copia con «compartir», `version.json` ligero y repintado sin perder foco.

**Versión 1.1**: guardado más seguro (avisa si falla, pide protección contra borrados, recuerda la copia), modo guiado con temporizador, «Hoy» según la hora, releer la anti-visión en los avisos, mapa de círculos y anillo de misiones, palancas con identidad (reordenar, deshacer), revisión semanal y avisos del calendario a la hora local.

Se publica con GitHub Pages: https://indalo-apps.github.io/reinicio/

Para sacar una versión nueva: subir el número en `<meta name="app-version">` (index.html), añadir sus novedades en `NOVEDADES` (contenido.js) y ejecutar `node herramientas/sellar.js`, que pone la huella `?r=` de los archivos en index.html, el nombre de la caché y la lista de archivos en sw.js, y el número en `version.json`. Las pruebas fallan si algo está sin sellar. Los móviles que la tengan abierta se actualizan solos, sin cortar nada que se esté escribiendo.

## Archivos
`index.html` (la página), `app.css` (estilos), `contenido.js` (preguntas, novedades y avisos), `nube.js` (cifrado, copia con contraseña, PIN y sincronización), `app.js` (lógica), `servidor/` (Cloudflare Worker de sincronización; no se publica en la web), `sw.js` (sin conexión), `fuentes/` (tipografía), `herramientas/` (sellado y capturas) y `tests/` (pruebas y datos de ejemplo de las versiones 1.0, 1.1 y 2.0).

## Pruebas
```
npm i playwright axe-core
node tests/prueba.js            # todas
node tests/prueba.js 14 41 58   # solo esos bloques
```
Sirve la carpeta en local y comprueba guardado, migración desde copias de las versiones 1.0 y 1.1 (`tests/datos`), palancas, avisos `.ics`, sin conexión y accesibilidad (axe, claro y oscuro). GitHub las pasa en cada propuesta de cambio y, al llegar a `main`, solo publica la web si pasan (`.github/workflows/publicar.yml`).

## Autores
Carlos Moreno Otto.

## Fuentes
Tipografía de los títulos: Source Serif 4 (Adobe), con licencia SIL Open Font License 1.1 (`fuentes/OFL-SourceSerif4.txt`).

Dan Koe, «How to fix your entire life in 1 day», artículo publicado en su boletín (https://letters.thedankoe.com/p/how-to-fix-your-entire-life-in-1) el 23 de diciembre de 2025 y en X (@thedankoe) el 12 de enero de 2026. Las preguntas de la app son una traducción y adaptación propia, resumida; la app no reproduce el artículo.

## Licencia
Todos los derechos reservados. Se permite usar la app publicada con fines personales; no se permite copiar, modificar ni distribuir el código o los contenidos sin autorización del autor. Texto completo en [LICENSE](LICENSE).

## Aviso
Esta app es una ayuda para un ejercicio de reflexión y puede contener errores u omisiones. En caso de duda, la fuente fiable es el artículo original de Dan Koe. No es un tratamiento ni sustituye la ayuda de un profesional de la salud mental.

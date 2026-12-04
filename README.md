# Reinicio · Arregla tu vida en un día

© 2026 **Carlos Moreno Otto**. Todos los derechos reservados (ver [LICENSE](LICENSE)).

App para hacer en el móvil el protocolo de un día de Dan Koe: las preguntas de la mañana, los avisos durante el día (que se añaden al Calendario) y la síntesis de la noche. Después, «Mi juego» (anti-visión, visión, meta a 1 año, proyecto a 1 mes, palancas diarias y restricciones) y una pantalla «Hoy» con las misiones del día, racha y nota diaria. Todo se guarda solo en el móvil.

**Versión 1.2**: pestaña Diario con buscador, hora de inicio propia, jefe del mes con hitos y cuenta atrás, racha con día de descanso, palancas por días de la semana, mapa de círculos tocable, anillo animado, teclado sin barra, copia con «compartir», `version.json` ligero y repintado sin perder foco.

**Versión 1.1**: guardado más seguro (avisa si falla, pide protección contra borrados, recuerda la copia), modo guiado con temporizador, «Hoy» según la hora, releer la anti-visión en los avisos, mapa de círculos y anillo de misiones, palancas con identidad (reordenar, deshacer), revisión semanal y avisos del calendario a la hora local.

Se publica con GitHub Pages: https://indalo-apps.github.io/reinicio/

Para sacar una versión nueva: subir el número en `<meta name="app-version">` (index.html) en `CACHE` (sw.js) y en `version.json`, y añadir sus novedades en `NOVEDADES`. Los móviles que la tengan abierta se actualizan solos, sin cortar nada que se esté escribiendo.

## Pruebas
```
npm i playwright axe-core
node tests/prueba.js
```
Sirve la carpeta en local y comprueba guardado, migración desde la 1.0, palancas, avisos `.ics`, sin conexión y accesibilidad (axe, claro y oscuro).

## Autores
Carlos Moreno Otto.

## Fuentes
Dan Koe, «How to fix your entire life in 1 day», artículo publicado en X (@thedankoe) el 12 de enero de 2026. Las preguntas de la app son una traducción y adaptación propia, resumida; la app no reproduce el artículo.

## Licencia
Todos los derechos reservados. Se permite usar la app publicada con fines personales; no se permite copiar, modificar ni distribuir el código o los contenidos sin autorización del autor. Texto completo en [LICENSE](LICENSE).

## Aviso
Esta app es una ayuda para un ejercicio de reflexión y puede contener errores u omisiones. En caso de duda, la fuente fiable es el artículo original de Dan Koe. No es un tratamiento ni sustituye la ayuda de un profesional de la salud mental.

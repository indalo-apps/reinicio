/* Reinicio · textos y contenido (preguntas, novedades, aviso). © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
/* ===================== VERSIÓN Y NOVEDADES ===================== */
const VERSION=(document.querySelector('meta[name="app-version"]')||{}).content||"dev";
const NOVEDADES=[
  ["3.1",["🔄 Sincronizar entre iPhone, iPad y Mac: en Ajustes, con una clave tuya. Lo que escribes sale del aparato ya cifrado y nadie más puede leerlo"]],
  ["3.0",["🧭 «Prepara tu día»: el día, la hora de inicio y los avisos en un solo sitio, con la hora de cada aviso a tu gusto o al azar","📌 «Hoy» pone arriba todo lo que toca: revisión, jefe del mes, copia. Y de noche ya no te manda a la síntesis si no has hecho la mañana","🗓️ Calendario del mes en el Diario: toca un día para corregir sus misiones y su nota","📊 La revisión semanal enseña tu semana: días de cada palanca, hitos y notas","📖 Al acabar, la pestaña Protocolo pasa a «Mi protocolo», para releerlo y repetirlo cada año","🔒 PIN al abrir y copia con contraseña","⏱ El temporizador está junto a la pregunta, no deja que se apague la pantalla y suena al acabar","⚙️ Ajustes más corto, en tarjetas"]],
  ["2.0",["🛟 Lo que escribes está más a salvo: la revisión semanal se guarda en borrador, «Deshacer» ya no borra lo que hagas después, dos ventanas abiertas no se pisan y, si algo no se puede leer, se aparta en vez de perderse","🔥 La racha cuenta bien las palancas de solo algunos días: los días sin misiones ya no la rompen","🏆 El jefe del mes siempre tiene fecha y puedes cerrarlo cuando quieras","🔁 Al repetir el protocolo, eliges círculo a círculo si se queda lo de antes o lo nuevo","✍️ Preguntas una a una sin tener que bajar, y por la noche puedes releer lo que escribiste durante el día","📅 Los avisos no se crean para horas pasadas ni se amontonan si empiezas tarde","📖 En el Diario puedes corregir, borrar y escribir la nota de otro día; el buscador ya no distingue tildes","📱 «Hoy» más corto, «atrás» cierra ventanas y dos columnas en el iPad en horizontal"]],
  ["1.3.1",["🩹 Arreglada la letra de los botones y de algunos títulos: ya sale con su tamaño y en negrita, y crece con «Tamaño de la letra»"]],
  ["1.3",["📱 «Hoy» más corto: las misiones van justo debajo de «Ahora toca» y la anti-visión y la visión comparten tarjeta","✅ Al completar el día, un cierre con tu racha","🎯 «Mi juego»: cada círculo muestra si está escrito (relleno y color propio en los dos primeros)","↩️ «Deshacer» al archivar un ciclo, cerrar un jefe, rellenar el juego o restaurar una copia","📥 Restaurar copia con vista previa: combinar con lo que ya tienes o sustituir","📈 Diario: tendencia de las últimas 12 semanas","🔤 Tipografía propia (Source Serif 4), más contraste en el modo claro y tarjetas más ligeras","🔧 La app se reparte en archivos y la caché se sella por contenido"]],
  ["1.2",["📖 Nueva pestaña «Diario»: relee tus notas, revisiones, ciclos archivados y jefes del mes, con buscador","⏰ Elige a qué hora empiezas la mañana y los avisos se ajustan","🏆 El jefe del mes tiene fecha, hitos, progreso y cuenta atrás; al terminar, decides si lo derrotaste","🔥 Racha más justa: un día de descanso por semana no la rompe, y se ve qué días cumpliste todo","📅 Palancas solo para ciertos días de la semana","🎯 Toca un círculo de «Mi juego» y ves lo que escribiste; el anillo se cierra con animación al completar el día","⌨️ La barra de pestañas se esconde mientras escribes con el teclado abierto","💾 «Guardar o compartir copia» llega directo a Archivos en el iPhone","🛠️ «Hoy» se actualiza a medianoche, la revisión semanal ya no sale el primer día y todo va más fluido"]],
  ["1.1",["💾 Guardado más seguro: avisa si el móvil no puede guardar, pide protección contra borrados y te recuerda hacer una copia","🧭 Preguntas una por una (modo guiado), con temporizador opcional; «Hoy» te dice qué toca según la hora","📖 En los avisos del día puedes releer tu anti-visión y tu visión","🎯 «Mi juego» es ahora un mapa de círculos concéntricos y «Hoy» tiene un anillo de misiones","↕️ Palancas con identidad propia: reordénalas, quítalas con «Deshacer» y no se pierde el historial","🗓️ Revisión semanal y avisos del calendario a la hora local, estés donde estés","⚡ Abre más rápido sin conexión"]],
  ["1.0",["🌅 El protocolo de un día: 14 preguntas de la mañana, 6 avisos durante el día y la síntesis de la noche","📅 Los avisos se añaden al Calendario del móvil con la pregunta dentro","🎯 «Mi juego»: anti-visión, visión, misión del año, jefe del mes, palancas diarias y reglas","☀️ «Hoy»: tus misiones del día, racha, últimos 7 días y nota diaria","💾 Todo se guarda solo en tu móvil; copia de seguridad y exportación en texto"]],
];
const DISCLAIMER="Esta app es una ayuda para hacer el ejercicio de reflexión y puede contener errores u omisiones. En caso de duda, la fuente fiable es el artículo original de Dan Koe citado arriba. No es un tratamiento ni sustituye la ayuda de un profesional de la salud mental.";
const REPO="https://github.com/indalo-apps/reinicio";

/* ===================== CONTENIDO DEL PROTOCOLO ===================== */
const MORNING=[
  {title:"1 · Lo que toleras",intro:"Hazte consciente del dolor de tu vida actual. Escribe tú, sin filtro y sin IA. Si una no sale, vuelve luego.",qs:[
    ["m1","¿Cuál es la insatisfacción sorda y persistente con la que has aprendido a vivir?","No el gran sufrimiento: lo que has aprendido a tolerar. Si no lo odias, lo tolerarás."],
    ["m2","¿De qué te quejas una y otra vez sin cambiarlo nunca?","Escribe las tres quejas que más has repetido este último año."],
    ["m3","Para cada queja: ¿qué concluiría alguien que observara tu conducta (no tus palabras) sobre lo que de verdad quieres?",""],
    ["m4","¿Qué verdad sobre tu vida actual te resultaría insoportable admitir ante alguien a quien respetas profundamente?",""]]},
  {title:"2 · Anti-visión",intro:"Una conciencia brutal de la vida que no quieres vivir. Esa energía negativa es la que vas a apuntar en la buena dirección.",qs:[
    ["m5","Si no cambia absolutamente nada en cinco años, describe un martes cualquiera.","¿Dónde te despiertas? ¿Cómo sientes el cuerpo? ¿Qué es lo primero que piensas? ¿Quién está a tu alrededor? ¿Qué haces de 9 a 18? ¿Cómo te sientes a las 22:00?"],
    ["m6","Ahora lo mismo, pero a diez años.","¿Qué te has perdido? ¿Qué oportunidades se cerraron? ¿Quién dejó de creer en ti? ¿Qué dicen de ti cuando no estás?"],
    ["m7","Estás al final de tu vida. Viviste la versión segura. Nunca rompiste el patrón. ¿Cuál fue el coste?","¿Qué nunca te permitiste sentir, probar o llegar a ser?"],
    ["m8","¿Quién en tu vida ya está viviendo ese futuro que acabas de describir?","Alguien 5, 10 o 20 años por delante en la misma trayectoria. ¿Qué sientes al pensar en convertirte en él?"],
    ["m9","¿A qué identidad tendrías que renunciar para cambiar de verdad?","«Soy el tipo de persona que…». ¿Qué te costaría socialmente dejar de ser esa persona?"],
    ["m10","¿Cuál es la razón más vergonzosa por la que no has cambiado?","La que te hace parecer débil, asustado o vago, no razonable."],
    ["m11","Si tu conducta actual es una forma de autoprotección, ¿qué estás protegiendo exactamente?","¿Y qué te está costando esa protección?"]]},
  {title:"3 · Visión mínima viable",intro:"Tu visión es como un producto: empieza borrosa y gana fuerza con la experiencia. Ahora orienta esa energía hacia algo.",qs:[
    ["m12","Olvida lo práctico: si chasquearas los dedos y vivieras otra vida dentro de tres años —no la realista, la que de verdad quieres—, ¿cómo sería un martes cualquiera?","Con el mismo detalle que en la pregunta 5."],
    ["m13","¿Qué tendrías que creer sobre ti para que esa vida te saliera natural y no forzada?","Escribe la frase de identidad: «Soy el tipo de persona que…»"],
    ["m14","¿Qué harías esta misma semana si ya fueras esa persona?",""]]},
];
const INTERRUPTS=[
  ["11:00","¿Qué estoy evitando ahora mismo con lo que estoy haciendo?"],
  ["13:30","Si alguien hubiera grabado las dos últimas horas, ¿qué concluiría que quiero de mi vida?"],
  ["15:15","¿Me estoy moviendo hacia la vida que odio o hacia la que quiero?"],
  ["17:00","¿Qué es lo más importante que estoy fingiendo que no lo es?"],
  ["19:30","¿Qué he hecho hoy por proteger mi identidad y no por deseo genuino? (Pista: casi todo)"],
  ["21:00","¿Cuándo me he sentido más vivo hoy? ¿Y más muerto?"],
];
const WALKS=[
  ["w1","¿Qué cambiaría si dejara de necesitar que la gente me vea como [la identidad de la pregunta 9]?"],
  ["w2","¿En qué parte de mi vida estoy cambiando vida por seguridad?"],
  ["w3","¿Cuál es la versión más pequeña de la persona en la que quiero convertirme que podría ser mañana?"],
];
const NIGHT=[
  {title:"1 · Síntesis",intro:"Haz visibles los descubrimientos del día, intégralos y actúa sobre ellos.",qs:[
    ["n1","Después de hoy, ¿qué te parece más cierto sobre por qué has estado estancado?",""],
    ["n2","¿Cuál es el enemigo real? Nómbralo con claridad.","Ni las circunstancias ni los demás: el patrón o la creencia interna que ha estado al mando."],
    ["n3","Escribe una sola frase con lo que te niegas a que tu vida llegue a ser.","Tu anti-visión comprimida. Tiene que removerte algo al leerla."],
    ["n4","Escribe una sola frase con lo que estás construyendo, sabiendo que evolucionará.","Tu visión mínima viable."]]},
  {title:"2 · Metas como lentes",intro:"No son metas para lograr por lograr: son puntos de vista que te ponen en el estado mental adecuado. No hay meta final; el disfrute está en el progreso.",qs:[
    ["l1","Lente de un año: ¿qué tendría que ser verdad dentro de un año para saber que has roto el viejo patrón?","Una sola cosa concreta."],
    ["l2","Lente de un mes: ¿qué tendría que ser verdad dentro de un mes para que la lente de un año siga siendo posible?",""],
    ["l3","Lente diaria: ¿qué 2–3 acciones puedes bloquear en la agenda de mañana que la persona en la que te estás convirtiendo simplemente haría?","Una por línea. Pasarán a tus palancas diarias."]]},
];
const GAME=[
  ["antivision","Anti-visión","Lo que está en juego","¿Cuál es la pesadilla de mi existencia, la vida que no quiero volver a vivir?"],
  ["vision","Visión","Cómo se gana","¿Cuál es la vida ideal que creo querer y que puedo ir mejorando mientras avanzo?"],
  ["year","Meta a 1 año","La misión","¿Cómo será mi vida dentro de un año, y está más cerca de la que quiero?"],
  ["month","Proyecto a 1 mes","El jefe final","¿Qué tengo que aprender? ¿Qué habilidades adquirir? ¿Qué puedo construir que me acerque a la meta del año?"],
  ["levers","Palancas diarias","Las misiones","Las tareas prioritarias que mueven la aguja y acercan el proyecto a su fin."],
  ["constraints","Restricciones","Las reglas","¿Qué no estoy dispuesto a sacrificar para lograr mi visión?"],
];
const MQ=MORNING.flatMap(b=>b.qs.map(q=>q[0])), NQ=NIGHT.flatMap(b=>b.qs.map(q=>q[0]));


/* SepaR³a · un día en el edificio de Maat (casa → oficina → cafetería), por equipos, con Maat de guía.
   En cada piso aparecen residuos sobre los muebles. El equipo de turno toca uno y lo lleva a la caneca del punto ecológico
   (tocando la caneca en 3D, con los botones de abajo o con las teclas 1 a 4). Maat dice si quedó bien y por qué.
   A mitad de cada piso hay un «momento» (una decisión), al final la Pregunta Maat y el cierre para conversar.
   Motor, interfaz y Maat son los de Sim RCD; el contenido sale de ../contenido.json. */
import * as THREE from 'three';
import * as M from './3d/motor.js';
import * as geo from './3d/geo.js';
import * as tex from './3d/tex.js';
import { armarEdificio } from './3d/edificio-armar.js';
import * as RES from './residuos3d.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const azar = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const espera = ms => new Promise(r => setTimeout(r, ms));
const CARGA = window.CARGA || { paso() {}, medio() {}, fin() {}, aviso() {}, error() {} };
const FOTO = new URLSearchParams(location.search).get('foto');
const K = { THREE, geo, tex, motor: M, MOVIL: M.MOVIL };
const ESCENA = M.ESC.edificio.s;
const CAN = { blanco: 'bolsa blanca', negro: 'bolsa negra', verde: 'bolsa verde', especial: 'punto posconsumo' };
const ORDEN = ['blanco', 'negro', 'verde', 'especial'];
const EQUIPOS = [{ n: 'Equipo Azul', c: '#4bb6ea' }, { n: 'Equipo Verde', c: '#7cc24a' }, { n: 'Equipo Rojo', c: '#ff7059' }, { n: 'Equipo Índigo', c: '#9d8cf5' }];
const ESCALA = 1.6;          // los residuos se ven a 1,6 veces su tamaño real (claros en el video beam)
const PTS = 10, PTS_MAAT = 20;

let D = null, ED = null, S = null, MAAT = null, PERFIL = null;
let SON = { iniciarSonido() {}, sfx() {}, ambiente() {}, silencio() {}, estaSilenciado: () => false };

/* ============ animaciones pequeñas (sobre el bucle del motor) ============ */
const TW = [];
M.CADA_CUADRO.push(() => { const now = performance.now(); for (let i = TW.length - 1; i >= 0; i--) { const t = TW[i], k = Math.min(1, (now - t.t0) / t.ms); t.fn(t.e(k)); if (k >= 1) { TW.splice(i, 1); t.res(); } } });
const EASE = { io: k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, out: k => 1 - Math.pow(1 - k, 3), back: k => { const c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }, lin: k => k };
const tween = (ms, fn, e = EASE.io) => new Promise(res => TW.push({ t0: performance.now(), ms, fn, e, res }));

/* ============ Maat: globo y lienzo ============ */
let tGlobo = null;
/* decir: globo de Maat. voz: lo que dice en voz alta (por omisión, el mismo texto del globo; false = nada).
   Si esa frase tiene audio grabado (../audio/separa/), suena y la boca sigue sus tiempos; si no, solo globo. */
function decir(html, { expr = 'feliz', ms = null, acciones = null, texto = null, voz } = {}) {
  return new Promise(res => {
    $('gTxt').innerHTML = html; $('globo').classList.add('ver'); clearTimeout(tGlobo);
    const plano = texto || $('gTxt').textContent;
    // para buscar el audio, los saltos de línea cuentan como espacio (textContent los pega: «ayuda.Hay»)
    const dicho = voz || texto || (() => { const d = document.createElement('div'); d.innerHTML = html.replace(/<br\s*\/?>/gi, ' '); return d.textContent; })();
    const dur = voz === false ? 0 : sonar(dicho, expr);
    if (MAAT && !dur) try { MAAT.hablar(plano, expr); } catch (e) {}
    SON.sfx('globo');
    const acc = $('gAcc'); acc.innerHTML = (acciones || []).map((a, i) => `<button class="${a.sec ? 'sec' : ''}" data-i="${i}">${esc(a.t)}</button>`).join('');
    $('globo').classList.toggle('lleno', !!(acciones && acciones.length) || /class="mas"/.test(html));
    if (acciones && acciones.length && window.SEPARA_AUTO) { setTimeout(() => { callar(); res(0); }, 300); return; }
    if (acciones && acciones.length) acc.querySelectorAll('button').forEach(b => b.onclick = () => { SON.sfx('boton'); callar(); res(+b.dataset.i); });
    else { tGlobo = setTimeout(() => { $('globo').classList.remove('ver'); res(); }, Math.max(ms ?? Math.max(4200, plano.length * 65), dur)); }
  });
}
function callar() { clearTimeout(tGlobo); pararVoz(); $('globo').classList.remove('ver'); $('gAcc').innerHTML = ''; if (MAAT) try { MAAT.callar(); } catch (e) {} }

/* ============ voz de Maat (la misma de Sim RCD: Kate 2 en ElevenLabs) ============
   Audios grabados con voz/generar_sim.py --juego separa a partir de voz/frases-separa.json, que sale de frasesVoz().
   Cada frase se busca por su texto «hablado» (sin emojis ni símbolos). Durante los turnos solo dice reacciones cortas. */
const VOZ = { indice: {}, tiempos: {}, audio: null, on: true, turno: 0, sonadas: 0, error: '', ultima: '', el: null, elListo: false };
const VEL = 1.2;   // la voz suena 1,2 veces más rápida (pedido de Erik), con el mismo tono
try { const el = new Audio(); el.preload = 'auto'; el.preservesPitch = el.webkitPreservesPitch = el.mozPreservesPitch = true; VOZ.el = el; } catch (e) {}
/* habilita el reproductor dentro del primer clic (Safari solo deja sonar un audio que arrancó con un gesto) */
function habilitarReproductor() {
  const el = VOZ.el, c = Object.values(VOZ.indice)[0]; if (!el || VOZ.elListo || VOZ.habilitando || !c) return;
  VOZ.habilitando = true; el.muted = true; el.src = `../audio/separa/${c.archivo}.mp3`;
  el.play().then(() => { el.pause(); el.currentTime = 0; el.muted = false; VOZ.elListo = true; }).catch(() => { el.muted = false; }).finally(() => { VOZ.habilitando = false; });
}
try { VOZ.on = localStorage.getItem('formaate-separa-voz') !== '0'; } catch (e) {}   // propio de SepaR³a: apagar la voz en Sim RCD no la apaga aquí
const hablado = s => String(s).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/SepaR³a/g, 'Separá')   /* aguda, como se pronuncia: con «Separa» la voz lo leía como verbo y hacía pausa */.replace(/\bMaat\b/g, 'Mat')   /* en voz, «Mat» para que lo pronuncie bien */.replace(/R³/g, 'R al cubo').replace(/\b3R\b/g, 'tres erres')
  .replace(/[\p{Extended_Pictographic}\u2600-\u27BF\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').replace(/\s([.,:;!?])/g, '$1').trim();
function cargarVoz() {
  VOZ.cargada = (async () => {
    try { VOZ.indice = await fetch('../audio/separa/indice.json?v=ddf7733-202611300949').then(r => r.ok ? r.json() : {}); } catch (e) { VOZ.indice = {}; }
    await Promise.all(Object.entries(VOZ.indice).map(([t, c]) => fetch(`../audio/separa/${c.archivo}.json?v=ddf7733-202611300949`).then(r => r.json()).then(j => VOZ.tiempos[t] = j).catch(() => {})));
    VOZ.lista = true;
    // número de cada frase (el mismo de voces.html y de generar_sim.py --solo), para el diagnóstico ?voz
    try { const orden = await fetch('../voz/frases-separa.json?v=ddf7733-202611300949').then(r => r.ok ? r.json() : []); VOZ.numero = Object.fromEntries(orden.map((f, i) => [f.t, i + 1])); } catch (e) {}
  })();
  return VOZ.cargada;
}
/* con el primer clic, deja todas las frases listas para que no haya espera la primera vez que suenan */
let vozPrecargada = false;
function precargarVoz() { if (vozPrecargada || !SON.vozLista?.() || !Object.keys(VOZ.indice).length) return; vozPrecargada = true; for (const c of Object.values(VOZ.indice)) SON.vozDecodificar(`../audio/separa/${c.archivo}.mp3`).catch(() => {}); }
function pararVoz() { VOZ.pendiente = null; VOZ.turno++; if (VOZ.audio) { try { VOZ.audio.parar(); } catch (e) {} VOZ.audio = null; } }
/* el navegador no deja sonar nada antes del primer clic: si el saludo quedó mudo y el globo sigue abierto, suena con ese clic */
// (espera un momento: el contexto de audio se despierta con ese mismo clic y tarda unos milisegundos en quedar listo)
const despertarVoz = () => { habilitarReproductor(); const p = VOZ.pendiente; setTimeout(() => { precargarVoz(); if (!p || VOZ.pendiente !== p) return;
    if ($('globo').classList.contains('ver') && $('gTxt').textContent === p.globo) sonar(p.frase, p.expr);
    else if (p.frase === TXT.hola && document.body.classList.contains('inicio') && !document.body.classList.contains('armando')) saludar();   // el saludo se repite con voz si el primer clic llega tarde
  }, 200); };
addEventListener('pointerdown', despertarVoz, true); addEventListener('keydown', despertarVoz, true);
/* hace sonar la frase si tiene audio; devuelve cuántos ms dura (0 si no suena) */
function sonar(frase, expr) {
  pararVoz(); const t = hablado(frase), c = VOZ.indice[t], tm = VOZ.tiempos[t]; VOZ.ultima = (c ? '' : '(sin audio) ') + t; if (c) { VOZ.historial = [{ t, n: VOZ.numero?.[t], h: Date.now() }, ...(VOZ.historial || [])].slice(0, 5); }
  if (!VOZ.on || SON.estaSilenciado?.() || window.SEPARA_AUTO) return 0;
  const globo = $('gTxt').textContent;
  if (!c || !tm) {   // las voces todavía se están bajando: suena apenas lleguen, si Maat sigue diciendo lo mismo
    if (!VOZ.lista && VOZ.cargada) { const mio0 = VOZ.turno; VOZ.cargada.then(() => { if (VOZ.turno === mio0 && $('gTxt').textContent === globo) sonar(frase, expr); }); }
    return 0;
  }
  const url = `../audio/separa/${c.archivo}.mp3`, mio = VOZ.turno;
  const dur = (tm.fin.at(-1) || 0) / VEL;
  // 1) el reproductor (1,2 veces más rápido sin cambiar el tono). Antes del primer clic se intenta igual: Chrome lo deja
  //    si ya hubo un clic en el sitio. 2) Si no deja, por el motor de efectos (a velocidad normal). 3) Si tampoco, queda
  //    pendiente y suena con el primer clic (si el globo sigue abierto).
  const porMotor = () => {
    if (!SON.vozLista?.() || !SON.vozDecodificar) { VOZ.pendiente = { frase, expr, globo }; return; }
    SON.vozDecodificar(url).then(buf => {
      if (VOZ.turno !== mio) return;   // ya dijo otra cosa
      const v = SON.vozTocar(buf); if (!v) { VOZ.error = 'el audio no arrancó'; return; } VOZ.audio = v; VOZ.sonadas++;
      if (MAAT) try { MAAT.hablar(t, expr, tm); } catch (e) {}
    }).catch(e => { VOZ.error = String(e && e.message || e); console.warn('voz de Maat:', e); });
  };
  const el = VOZ.el;
  if (!el) { porMotor(); return dur * 1000 + 700; }
  el.src = url; el.muted = false; el.defaultPlaybackRate = el.playbackRate = VEL;
  el.play().then(() => {
    VOZ.elListo = true;
    if (VOZ.turno !== mio) { el.pause(); return; }
    VOZ.audio = { parar() { el.pause(); SON.vozAgachar?.(0); } }; VOZ.sonadas++; SON.vozAgachar?.(dur + .2);
    if (MAAT) try { MAAT.hablar(t, expr, aVelocidad(tm)); } catch (e) {}
  }).catch(() => { if (VOZ.turno === mio) porMotor(); });
  return dur * 1000 + 700;
}
const aVelocidad = tm => ({ ...tm, inicio: tm.inicio.map(x => x / VEL), fin: tm.fin.map(x => x / VEL) });
/* diagnóstico de la voz: abrir con ?voz y se ve en una esquina qué está pasando */
if (/[?&]voz\b/.test(location.search)) {
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:999;background:#000c;color:#cfe;font:12px/1.5 monospace;padding:8px 10px;border-radius:8px;white-space:pre;pointer-events:none';
  document.body.appendChild(d);
  setInterval(() => { d.textContent = `voz ${VOZ.on ? 'encendida' : 'APAGADA (botón 🗣️)'} · sonido ${SON.estaSilenciado?.() ? 'SILENCIADO' : 'activo'}\n`
    + `frases ${Object.keys(VOZ.indice).length} · con tiempos ${Object.keys(VOZ.tiempos).length} · motor ${SON.vozLista ? (SON.vozLista() ? 'listo' : 'esperando un clic') : 'sin cargar'}\n`
    + `${(VOZ.historial || []).map(x => `  #${x.n ?? '?'} hace ${Math.round((Date.now() - x.h) / 1000)} s: ${x.t.slice(0, 46)}`).join('\n')}\n` + `reproductor ${VOZ.elListo ? 'listo (×' + VEL + ')' : 'sin habilitar'} · sonaron ${VOZ.sonadas} · pendiente ${VOZ.pendiente ? 'sí' : 'no'} · última: ${VOZ.ultima.slice(0, 50)}\n${VOZ.error ? 'error: ' + VOZ.error : 'sin errores'}`; }, 500);
}
function pintarVozBtn() { const b = $('bVoz'); if (b) { b.classList.toggle('off', !VOZ.on); b.title = VOZ.on ? 'Voz de Maat: encendida' : 'Voz de Maat: apagada'; } }
/* reacciones cortas para los turnos (los números y nombres quedan en el globo) */
const REAC = {
  bien: ['¡Muy bien hecho!', '¡Perfecto!', '¡Eso es!', '¡Excelente!'], prep: ['¡Bien preparado!', '¡Así se hace!'], racha: ['¡Tres seguidos!', '¡Van en racha!'],
  flojo: ['Se acepta, pero se perdió el material.'], sucioV: ['Faltó vaciarlo.'], sucioL: ['Faltó lavarlo.'],
  mal: ['Esa no es la caneca.', 'Uy, no va ahí.'], peligro: ['¡Ojo! Con los peligrosos hay que tener cuidado.'],
  ya: ['¡A separar!'], tiempo: ['¡Tiempo!'], piso: ['¡Listo este piso!'], pregunta: ['¡Pregunta Maat!'],
};
const reac = k => azar(REAC[k])[0];
const segHablado = s => s === 30 ? '30 segundos' : s === 60 ? 'un minuto' : s === 90 ? 'un minuto y medio' : s === 120 ? 'dos minutos' : `${s} segundos`;
const vozPaso1 = (ro, seg) => `¡Así se juega! Cuando sea su turno, opriman Iniciar: suena el pitazo y arranca su tiempo. En cada piso, cada equipo tiene ${ro === 1 ? 'un turno' : 'dos turnos'} de ${segHablado(seg)}.`;
const TXT = {
  hola: '¡Hola! Soy Maat y el planeta necesita tu ayuda. 🌎<br>Hay residuos por todas partes… pero muchos esconden una nueva oportunidad. Tu misión será descubrir cómo <strong>reducirlos, reutilizarlos y separarlos</strong> correctamente.<br>Prepárate para superar desafíos en casa, la oficina y la cafetería. ¡Pon a prueba tus habilidades y demuestra de qué estás hecho!<br><strong>¡La misión SepaR³a comienza ahora, arma tus equipos!</strong>',
  paso2: 'Busquen la luz verde y toquen el residuo. Pueden tocarlo a él o a su marquita <strong>?</strong>.',
  paso2voz: 'Busquen la luz verde y toquen el residuo, o su marquita con el signo de pregunta.',
  paso3: 'Después elijan su caneca, con estos botones o tocándola en el punto ecológico.',
  paso4: 'Si tiene <strong>líquido</strong>, <strong>💧 Vaciar</strong>. Si tiene <strong>comida pegada</strong>, <strong>🧼 Lavar</strong>: al lavarlo también se vacía. Usen los botones o toquen el <strong>🚰 lavaplatos</strong> o el balde de cunchos. Y ahí sí, a su caneca.',
  paso5: 'Más rápido, más puntos. <strong>Cada error resta.</strong> ¿Listos?',
  noLiquido: 'No es líquido: tiene comida pegada. Eso se <strong>🧼 lava</strong>.', noVaciar: 'No tiene líquido: no hace falta vaciarlo.',
  yaListo: 'Ya está listo.', noLavaNegra: 'Ese no se lava: va a la negra por lo que es.', noLavar: 'No hace falta lavarlo.',
  bastaVaciar: 'Listo. Con <strong>💧 vaciarla</strong> bastaba: así se ahorra agua. ¿A qué caneca va?',
  vaciado: '¡Bien! El cuncho no va a la caneca. Ahora sí, ¿a cuál va?', lavado: '¡Limpio! Así sí se aprovecha. ¿A qué caneca va?',
  momento: 'Momento de decidir. Piénsenlo en equipo.',
  gracias: '¡Gracias por ayudarme a hacerle mantenimiento a la creación! Separar en la casa y en la oficina es cuidar el planeta. 💚',
  salir: '¿Volvemos al inicio? Se pierde el puntaje de esta clase.',
  logramos: '¡Lo logramos! Pero esto apenas comienza…',
  fluir: 'Cuando cada uno hace su parte, todo vuelve a fluir. <strong>¡El equilibrio está en nuestras manos!</strong>',
  aprender: '¡Hey! No todo salió perfecto… y eso está bien. Ahora sabemos qué debemos mejorar. Porque separar mejor comienza por aprender.',
};
const vozConsejo = c => `Consejo para reducir: ${c}`;
/* todas las frases que Maat dice en voz alta (para grabarlas): SEPARA.frasesVoz() → voz/frases-separa.json */
function frasesVoz() {
  const L = [], add = (t, o) => { const h = hablado(t); if (h && !L.some(x => x.t === h)) L.push({ t: h, o }); };
  add(TXT.hola, 'bienvenida');
  for (const ro of [1, 2]) for (const sg of [30, 60, 90]) add(vozPaso1(ro, sg), 'instrucciones 1');
  ['paso2voz', 'paso3', 'paso4', 'paso5'].forEach(k => add(TXT[k], 'instrucciones'));
  for (const p of D.pisos) add(p.intro, 'piso ' + p.id);
  for (const k of ['noLiquido', 'noVaciar', 'yaListo', 'noLavaNegra', 'noLavar', 'bastaVaciar', 'vaciado', 'lavado']) add(TXT[k], 'vaciar y lavar');
  for (const [k, v] of Object.entries(REAC)) v.forEach(t => add(t, 'reacción ' + k));
  for (const p of D.pisos) (p.consejo || []).forEach(c => add(vozConsejo(c), 'consejo ' + p.id));
  ['momento', 'gracias', 'salir', 'logramos', 'fluir', 'aprender'].forEach(k => add(TXT[k], k));
  return L;
}
const cara = e => { if (MAAT) try { MAAT.ponerExpr(e); } catch (x) {} };
function ajustarMaat() { if (!MAAT) return; const r = $('maaLienzo').getBoundingClientRect(); if (r.width) { MAAT.tam(r.width, r.height); MAAT.encuadre('hada'); } }
addEventListener('resize', ajustarMaat);

/* ============ cámara ============ */
function mirar(c, { lento = false } = {}) {
  const V = M.VISTA.edificio; V.target.fromArray(c.target); V.zoom = c.zoom || 1; if (c.tam) V.tam = c.tam; if (c.az != null) V.az = c.az;
  if (!lento) return;
}
/* luz: por fuera, el sol de media mañana de la obra de Sim RCD (las sombras caen hacia un lado de la vista);
   por dentro, la luz de ventana de la oficina de Sim RCD */
const SOL_FUERA = new THREE.Vector3(-0.62, 0.84, 0.47).normalize(), SOL_DENTRO = new THREE.Vector3(-0.3, 1, 0.75).normalize();   // de lado: las sombras de muebles caen hacia la derecha, como en Sim RCD
function luz(fuera) { const E = M.ESC.edificio; E.dirSol.copy(fuera ? SOL_FUERA : SOL_DENTRO); E.sol.intensity = fuera ? 3.1 : 2.75; E.sol.color.setHex(fuera ? 0xffe5c6 : 0xfff1de);
  // por dentro: menos relleno y un poco menos de exposición, para que los pisos claros no se laven y se marquen las sombras
  E.hemi.intensity = fuera ? .6 : .38; M.IMAGEN.exposicion = fuera ? 1 : .9; }
/* vista de afuera para el inicio y el cierre: el edificio completo, un poco más lejos que la postal, con aire para los paneles */
const vistaFuera = () => { const c = ED.camara(-1); return { ...c, tam: (c.tam || 19.5) * 1.22, zoom: 1 }; };
/* vista de un piso: la del módulo, un poco más cerca si el piso dejó mucho aire (que la fachada de abajo no se coma el cuadro) */
const vistaPiso = n => { const c = ED.camara(n); return { ...c, zoom: Math.max(c.zoom || 1, 1.12) }; };
let giroLobby = false;
// en el inicio y el cierre la cámara se mece despacio alrededor de la esquina (sin mostrar la parte de atrás)
let tLobby = 0; M.CADA_CUADRO.push(dt => { if (giroLobby) { tLobby += dt; M.VISTA.edificio.az = Math.PI / 4 + Math.sin(tLobby * .16) * .22; } else if (Math.abs(M.VISTA.edificio.az - Math.PI / 4) > 1e-4 && !giroLobby) M.VISTA.edificio.az = Math.PI / 4; });

/* ============ perfil y avance ============ */
const avance = d => { try { PERFIL && PERFIL.guardarProgreso('separa', d); } catch (e) {} };

/* ============ inicio ============ */
function pintarNombres() {
  const n = +document.querySelector('input[name="equipos"]:checked').value, box = $('nombres'), antes = [...box.querySelectorAll('input')].map(i => i.value);
  box.innerHTML = ''; if (n === 1) return;
  for (let k = 0; k < n; k++) { const l = document.createElement('label'); l.innerHTML = `<i style="background:${EQUIPOS[k].c}"></i><input id="tn${k}" maxlength="18" aria-label="Nombre del equipo ${k + 1}">`; l.querySelector('input').value = antes[k] || EQUIPOS[k].n; box.appendChild(l); }
}
/* estimado de duración según equipos y largo del turno. Viene en Solo · 1 turno · 30 s (pedido de Erik) y no cambia lo que elijan */
function pintarEstimado() {
  const n = +document.querySelector('input[name="equipos"]:checked').value;
  const ro = +document.querySelector('input[name="rondas"]:checked').value;
  const s = +document.querySelector('input[name="turno"]:checked').value;
  $('estado3d').textContent = `Casa, oficina y cafetería · unos ${estimadoMin(n, s, ro)} minutos`;
}
document.querySelectorAll('input[name="equipos"]').forEach(r => r.addEventListener('change', () => { pintarNombres(); pintarEstimado(); }));
document.querySelectorAll('input[name="turno"],input[name="rondas"]').forEach(r => r.addEventListener('change', () => pintarEstimado()));
pintarNombres(); setTimeout(() => pintarEstimado(), 0);
$('fInicio').addEventListener('submit', e => {
  e.preventDefault(); SON.iniciarSonido(); SON.sfx('boton');
  const f = new FormData(e.target), n = +f.get('equipos');
  const nombres = n === 1 ? ['Tú'] : Array.from({ length: n }, (_, k) => $('tn' + k).value.trim() || EQUIPOS[k].n);
  jugar({ nombres, turno: +f.get('turno'), rondas: +f.get('rondas') });
});
function irAlInicio() {
  quitarCine(); INI.cancelar?.(); S = null; callar(); document.body.classList.add('inicio'); cerrarModal(); quitarResiduos(); $('bolsas').classList.remove('ver');
  $('guia').classList.remove('ver'); document.body.classList.remove('explica', 'jugando'); setTimeout(ajustarMaat, 650);   // si salen en plenas instrucciones o en pleno turno, se cierran (si «jugando» queda puesto, el globo se estira de arriba abajo)
  ED.mostrar(-1); luz(true); mirar(vistaFuera()); giroLobby = true; SON.ambiente('menu');
  saludar();
}
/* bienvenida: Maat crece a la derecha mientras saluda y luego vuelve a su rincón */
async function saludar() {
  // espera (máximo 10 s) a que estén listas las voces, para que el saludo no salga mudo
  if (VOZ.cargada) await Promise.race([VOZ.cargada, espera(10000)]);
  if (!document.body.classList.contains('inicio') || document.body.classList.contains('armando')) return;
  if (VOZ.saludoOido) return;   // la bienvenida es solo la primera vez que entran (al volver del juego ya no se repite)
  document.body.classList.add('saluda'); setTimeout(ajustarMaat, 650); try { MAAT?.lado(-1); } catch (e) {}   // a la derecha: el cuerpo hacia el centro, mirando a la pantalla
  decir(TXT.hola, { ms: 11000 }).then(finSaludo);
  // cuenta como oída si sonó con voz (si quedó muda, se repite con el primer clic)
  setTimeout(() => { if (!VOZ.pendiente) VOZ.saludoOido = true; }, 400);
}
function finSaludo() { if (!document.body.classList.contains('saluda')) return; document.body.classList.remove('saluda'); setTimeout(ajustarMaat, 650); try { MAAT?.lado(1); } catch (e) {} }
$('bArmar').onclick = () => { SON.iniciarSonido(); SON.sfx('boton'); finSaludo(); document.body.classList.add('armando'); };
$('bCerrarPanel').onclick = () => { SON.sfx('boton'); document.body.classList.remove('armando'); };

/* ============ partida ============ */
/* duración: en cada piso, cada equipo tiene cfg.rondas turnos (1 o 2) de cfg.turno segundos (30 s a 1½ min) para separar lo que alcance */
const nTurnos = n => n === 1 ? '1 turno' : `${n} turnos`;
const fmtSeg = s => `${Math.floor(s / 60)}:${String(Math.max(0, Math.ceil(s)) % 60).padStart(2, '0')}`;
const estimadoMin = (T, seg, ro = 2) => Math.round((3 * ro * T * seg + 300) / 60);
async function jugar(cfg) {
  quitarCine();
  const T = cfg.nombres.length;
  S = { cfg, T, turnoSeg: cfg.turno || 60, rondas: cfg.rondas || 2, cat: { sep: [0, 0], prep: [0, 0], pel: [0, 0], r3: [0, 0] }, activo: 0, explicado: false, usados: new Set(), fallos: [], total: 0, bien: 0, preg: azar(D.preguntas),
    equipos: cfg.nombres.map((n, k) => ({ n, c: EQUIPOS[k].c, pts: (cfg.pts && cfg.pts[k]) || 0, racha: 0, l50: true })) };
  if (cfg.seguir) S.explicado = true;   // la clase sigue donde quedó: Maat ya explicó
  VOZ.saludoOido = true;   // al volver al inicio ya no se repite la bienvenida
  document.body.classList.remove('inicio', 'armando', 'jugando'); finSaludo(); giroLobby = false; callar(); pintarTablero(); pintarTurno();
  const orden = ['casa', 'oficina', 'cafeteria'], desde = cfg.desde === 'pregunta' ? orden.length : Math.max(0, orden.indexOf(cfg.desde));
  if (!cfg.seguir) avance({ texto: 'Clase en curso · Mañana en la casa', pct: 0, terminado: false, sigue: null });
  for (let i = desde; i < orden.length; i++) {
    if (!S) return;
    await jugarPiso(D.pisos.find(p => p.id === orden[i]), i);
    // se guarda dónde va la clase (equipos, turno y puntos) para que «Seguir» del portal la retome en el piso siguiente
    avance({ texto: `Clase en curso · ${i + 1} de 3 pisos`, pct: Math.round((i + 1) / 4 * 100), terminado: false,
      sigue: { desde: orden[i + 1] || 'pregunta', nombres: cfg.nombres, turno: S.turnoSeg, rondas: S.rondas, pts: S.equipos.map(e => e.pts) } });
  }
  if (!S) return;
  await preguntaMaat();
  if (!S) return;
  let rondas = 0; while (S && empatados().length && rondas < 3) { rondas++; await desempate(empatados()); }
  if (S) cierre();
}
const equipoTurno = () => S.equipos[S.activo];
const sumar = (e, p) => { e.pts = Math.max(0, e.pts + p); };
function pintarTablero() {
  if (!S) return; const act = S.activo;
  $('tablero').innerHTML = S.equipos.map((e, k) => `<div class="eq${k === act ? ' activo' : ''}${e.racha >= 3 ? ' racha' : ''}" id="eq${k}" style="--c:${e.c}"><span class="ring"></span><div><b>${e.pts} <span class="fuego">🔥</span></b><small>${esc(e.n)}</small></div></div>`).join('');
}
function pintarTurno() { if (!S) return; const e = equipoTurno(); $('turno').style.setProperty('--c', e.c); $('tNom').textContent = e.n; $('turno').classList.toggle('racha', e.racha >= 3); $('turno').classList.toggle('solo', S.T === 1);   /* jugando solo, el reloj del turno sigue a la vista */ }
function pintarEstado(p, turnoN = 0) {
  $('ePiso').textContent = p.n; $('eHora').textContent = p.hora; $('eTit').textContent = p.titulo;
  const total = S.rondas * S.T; $('eAv').textContent = turnoN ? `Turno ${turnoN} de ${total}` : `${nTurnos(total)} de ${fmtSeg(S.turnoSeg)}`; $('eBar').style.width = (turnoN / total * 100) + '%';
}
function pintarReloj() {
  if (!PISO) return; const r = Math.max(0, PISO.restante);
  $('tSeg').textContent = fmtSeg(r); $('tBono').textContent = S.rondas > 1 ? `turno ${PISO.ronda + 1} de ${S.rondas}` : 'turno único'; $('tBar').style.width = (r / S.turnoSeg * 100) + '%';
  $('turno').classList.toggle('poco', r > 0 && r <= 10);
}

/* ============ pantalla de transición: barra real mientras se prepara cada piso ============ */
const FRASES_PISO = {
  casa: ['Regando la monstera…', 'Acomodando la cuna del bebé…', 'Sacando la lata del gato…', 'Desayunando arepa con huevo…', 'Doblando la ropa que ya no le sirve al bebé…'],
  oficina: ['Prendiendo los computadores…', 'Llenando la bandeja de la impresora…', 'Haciendo el primer tinto…', 'Buscando el tóner que se acabó…'],
  cafeteria: ['Calentando el almuerzo en el microondas…', 'Moliendo el café…', 'Limpiando las mesas…', 'Poniendo la azucarera…']
};
const TR = { tm: null,
  abrir(p) { $('trHora').textContent = `Piso ${p.n} · ${p.hora}`; $('trTit').textContent = p.titulo; this.avance(0); const F = FRASES_PISO[p.id] || ['Preparando…']; let i = 0;
    $('trFrase').textContent = F[0]; clearInterval(this.tm); this.tm = setInterval(() => { i = (i + 1) % F.length; $('trFrase').textContent = F[i]; }, 1600);
    $('transicion').classList.add('ver'); },
  avance(k) { $('trBar').style.width = Math.round(Math.min(1, k) * 100) + '%'; $('trPct').textContent = Math.round(Math.min(1, k) * 100) + ' %'; },
  cerrar() { clearInterval(this.tm); this.avance(1); setTimeout(() => $('transicion').classList.remove('ver'), 250); }
};
const cuadroLibre = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

/* ============ balizas: cada residuo pendiente tiene un haz de luz y un aro que late (se ven de lejos) ============ */
let BAL = null;
function materialesBaliza() {
  if (BAL) return BAL;
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.55, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const haz = new THREE.MeshBasicMaterial({ map: tx, color: 0x5fbf2a, transparent: true, opacity: .7, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false, fog: false });   // se ve aunque un mueble tape el residuo   // mezcla normal: se ve también sobre pisos y muros blancos
  const aro = new THREE.MeshBasicMaterial({ color: 0x4fae1f, transparent: true, opacity: .95, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  BAL = { haz, aro, gHaz: new THREE.CylinderGeometry(.14, .2, 1.6, 24, 1, true), gAro: new THREE.RingGeometry(.24, .34, 48) };
  return BAL;
}
function baliza(pos) {
  const B = materialesBaliza(), g = new THREE.Group(); g.position.fromArray(pos);
  const haz = new THREE.Mesh(B.gHaz, B.haz.clone()); haz.position.y = .8; haz.userData.sinAO = true; haz.renderOrder = 50; g.add(haz);
  const aro = new THREE.Mesh(B.gAro, B.aro.clone()); aro.rotation.x = -Math.PI / 2; aro.position.y = .01; aro.userData.sinAO = true; aro.renderOrder = 50; g.add(aro);
  const aro2 = new THREE.Mesh(B.gAro, B.aro.clone()); aro2.rotation.x = -Math.PI / 2; aro2.position.y = .012; aro2.userData.sinAO = true; aro2.renderOrder = 50; g.add(aro2);
  g.userData = { haz, aro, aro2, fase: Math.random() * 6 };
  return g;
}
M.CADA_CUADRO.push(() => {
  if (!PISO) return; const t = performance.now() / 1000;
  for (const r of PISO.residuos) {
    if (r.hecho || !r.bal) continue; const u = r.bal.userData, k = (t * .9 + u.fase) % 1, sel = PISO.sel === r;
    u.aro.scale.setScalar(1 + k * 1.8); u.aro.material.opacity = (1 - k) * .9;
    u.aro2.scale.setScalar(1 + ((k + .5) % 1) * 1.8); u.aro2.material.opacity = (1 - (k + .5) % 1) * .9;
    u.haz.material.opacity = sel ? .9 : .5 + Math.sin(t * 3 + u.fase) * .2; u.haz.material.color.setHex(sel ? 0xf0a818 : 0x5fbf2a);
    if (!sel && r.listo) { r.obj.position.y = r.base[1] + .04 + Math.sin(t * 2.4 + u.fase) * .04; r.obj.rotation.y += .006; }
  }
});

/* ============ un piso ============ */
let PISO = null;          // { p, punto, residuos:[{id, obj, etq, datos, hecho}], sel, esperando }
/* bolsa de residuos del piso: salen según qué tan seguido aparecen en la vida real (f: alta 3, media 2, baja 1;
   lo peligroso es «baja» y nunca hay más de uno a la vista, ni más de uno del baño). Sin repetir hasta que salgan todos. */
const PESO = { alta: 3, media: 2, baja: 1 };
const frecuencia = id => { const d = D.residuos[id] || {}; return d.f || (d.b === 'especial' ? 'baja' : 'media'); };
function sacarResiduo(p) {
  if (!PISO.bolsa || !PISO.bolsa.length) PISO.bolsa = p.residuos.slice();
  const visibles = PISO.residuos.filter(r => !r.hecho), hayPeligroso = visibles.some(r => r.datos.b === 'especial');
  // a la vista, nunca dos peligrosos ni dos del baño: así los residuos quedan repartidos por zonas
  const hayBano = visibles.some(r => r.datos.zona === 'bano'), esBano = id => (D.residuos[id] || {}).zona === 'bano';
  let lista = PISO.bolsa.filter(id => !visibles.some(r => r.id === id) && !(hayPeligroso && (D.residuos[id] || {}).b === 'especial') && !(hayBano && esBano(id)));
  if (!lista.length) lista = p.residuos.filter(id => !visibles.some(r => r.id === id) && !(hayBano && esBano(id)));
  if (!lista.length) lista = p.residuos.filter(id => !visibles.some(r => r.id === id));
  let total = lista.reduce((s, id) => s + PESO[frecuencia(id)], 0), x = Math.random() * total, id = lista[0];
  for (const c of lista) { x -= PESO[frecuencia(c)]; if (x <= 0) { id = c; break; } }
  const ix = PISO.bolsa.indexOf(id); if (ix >= 0) PISO.bolsa.splice(ix, 1); return id;   // (si salió de la lista de respaldo, no está en la bolsa)
}
/* descarta los lugares que la cámara no ve bien (un mueble, una persona o un tabique por delante) */
/* lugares cómodos: ni tan abajo que la etiqueta choque con la barra de canecas, ni pegados a los bordes, ni junto al lavaplatos
   (la etiqueta grande del seleccionado taparía el lavaplatos). Si quedan muy pocos, se usan todos. */
function lugaresComodos(lugares) {
  const W = innerWidth, H = innerHeight, v = new THREE.Vector3(), lava = PISO && PISO.lavaplatos;
  M.cam.updateMatrixWorld(); const buenos = lugares.filter(l => {
    v.set(l.pos[0], l.pos[1] + .45, l.pos[2]).project(M.cam);
    const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
    if (y > H - 210 || y < 130 || x < 90 || x > W - 90) return false;
    if (lava && Math.hypot(l.pos[0] - lava[0], l.pos[2] - lava[2]) < .75 && Math.abs(l.pos[1] - lava[1]) < .6) return false;
    return true; });
  return buenos.length >= 6 ? buenos : lugares;
}
function lugaresALaVista(lugares, grupo) {
  if (!grupo) return lugares;
  const dir = new THREE.Vector3(); M.cam.getWorldDirection(dir);
  const rc = new THREE.Raycaster(), buenos = []; rc.camera = M.cam;   // hay sprites en los pisos
  for (const l of lugares) {
    const p = new THREE.Vector3(...l.pos); p.y += .12;
    rc.set(p.clone().addScaledVector(dir, -40), dir); rc.far = 40;
    let hits = []; try { hits = rc.intersectObject(grupo, true); } catch (e) { return lugares; }
    const hit = hits.find(h => h.object.visible && !h.object.userData.sinAO && !(h.object.material && h.object.material.transparent && h.object.material.opacity < .5));
    if (!hit || hit.distance > 40 - .3) buenos.push(l);
  }
  return buenos.length >= 6 ? buenos : lugares;
}
/* lugar libre para un residuo: lo del baño sale en los lugares del baño (ids bano…) y lo demás fuera del baño.
   Prefiere otra zona: lejos de los residuos a la vista y del que se acaba de separar (uno al azar entre los 3 más lejanos). */
const VISIBLES = 3;   // residuos a la vista a la vez; al separar uno, sale otro
function lugarLibre(id = null, evitar = null) {
  const ocupados = PISO.residuos.filter(r => !r.hecho).map(r => r.lugar);
  const libres = PISO.lugares.filter(l => !ocupados.includes(l)), enBano = l => /^ba[nñ]o/.test(l.id || '');
  const zona = id && (D.residuos[id] || {}).zona === 'bano', hayBano = PISO.lugares.some(enBano);
  const pref = hayBano ? libres.filter(l => zona ? enBano(l) : !enBano(l)) : libres;
  const lista = pref.length ? pref : libres; if (!lista.length) return null;
  const lejos = ocupados.map(l => l.pos).concat(evitar ? [evitar] : []);
  if (!lejos.length) return azar(lista)[0];
  const dist = l => Math.min(...lejos.map(q => Math.hypot(l.pos[0] - q[0], l.pos[2] - q[2])));
  return azar(lista.slice().sort((a, b) => dist(b) - dist(a)).slice(0, 3))[0];
}
/* completa los residuos a la vista hasta VISIBLES */
function reponer(evitar = null, mostrar = true) {
  let n = PISO.residuos.filter(r => !r.hecho).length;
  while (n < VISIBLES) { const id = sacarResiduo(PISO.p), lugar = lugarLibre(id, evitar); if (!lugar) break; const r = ponerResiduo(id, lugar, 0); PISO.residuos.push(r); if (mostrar) r.aparecer(0); n++; }
}
/* los residuos solo se ven durante el turno: salen al oprimir «Iniciar» y se esconden al sonar el «¡Tiempo!» */
function mostrarResiduos() { PISO.residuos.filter(r => !r.hecho).forEach((r, i) => r.aparecer(i)); }
function esconderResiduos() {
  for (const r of PISO.residuos) {
    if (r.hecho) continue; r.listo = false; if (r.bal) r.bal.visible = false; const g = ++r.gen;
    const s0 = r.obj.scale.x; tween(260, k => { if (g === r.gen) r.obj.scale.setScalar(Math.max(.01, s0 * (1 - k))); }, EASE.lin).then(() => { if (g === r.gen) r.obj.visible = false; });
  }
}
const TAMANOS = { blanco: 1.3, negro: .9, verde: .95, especial: .55 };   // en la casa y la oficina salen muchos más aprovechables; lo peligroso es poco
async function jugarPiso(p, idx) {
  quitarResiduos();   // lo del piso anterior (residuos, marcas y punto ecológico) sale de la escena: solo quedan a la vista los 3 del piso nuevo
  TR.abrir(p); SON.sfx('transicion'); callar(); await cuadroLibre();
  ED.mostrar(p.n); luz(false); mirar(vistaPiso(p.n)); SON.ambiente(p.id);
  pintarEstado(p, 0);
  const L = ED.lugares(p.n), info = ED.pisos.find(x => x.id === p.id);
  if (!L.punto || !L.residuos.length) { console.warn('El piso', p.id, 'no está listo: se salta'); TR.cerrar(); return; }
  // punto ecológico: en la casa sin letrero ni cunchos (se vacía en el lavaplatos); en la oficina y la cafetería, con letrero y recipiente de cunchos
  const punto = RES.punto(K, { letrero: p.id !== 'casa', tamanos: TAMANOS, cunchos: p.id !== 'casa' }); punto.grupo.position.fromArray(L.punto.pos); punto.grupo.rotation.y = L.punto.rot || 0; ESCENA.add(punto.grupo);
  TR.avance(.12); await cuadroLibre();
  const anim = dt => punto.animar(dt); M.CADA_CUADRO.push(anim);
  for (const k of ORDEN) { const c = punto.canecas[k]; if (!c) continue; M.tocable(c.grupo, () => elegirCaneca(k)); c.grupo.userData.alPasar = on => PISO && PISO.sel && punto.resaltar(on ? k : null); }
  // el balde de cunchos se toca para vaciar (como la tecla V)
  if (punto.cunchos) { M.tocable(punto.cunchos.grupo, () => preparar('vaciar', 'cunchos')); punto.cunchos.grupo.userData.alPasar = on => PISO && PISO.sel && punto.resaltar(on ? 'cunchos' : null); }
  const enMundo = q => q ? [q.pos[0], q.pos[1] + info.y, q.pos[2]] : null;
  PISO = { p, punto, anim, residuos: [], sel: null, hechos: 0, bien: 0, lugares: L.residuos, bolsa: null, jugando: false, ronda: 0,
    lavaplatos: enMundo(info.sala?.lavaplatos) || enMundo(info.sala?.lavamanos) };
  zonaLavaplatos();
  await espera(700);   // la cámara llega al piso
  PISO.lugares = lugaresComodos(lugaresALaVista(L.residuos, info.sala?.grupo));
  const visibles = Math.min(VISIBLES, PISO.lugares.length);
  for (let i = 0; i < visibles; i++) { const id = sacarResiduo(p); PISO.residuos.push(ponerResiduo(id, lugarLibre(id), i)); TR.avance(.12 + .6 * (i + 1) / visibles); await cuadroLibre(); }
  try { const R = M.renderer; PISO.residuos.forEach(r => { r.obj.visible = true; r.obj.scale.setScalar(r.esc); }); if (R.compileAsync) await R.compileAsync(ESCENA, M.cam); else R.compile(ESCENA, M.cam); PISO.residuos.forEach(r => { r.obj.scale.setScalar(.01); r.obj.visible = false; }); } catch (e) { console.warn(e); }
  TR.avance(.95); await espera(450); TR.cerrar(); await espera(300);
  if (!S || !PISO) return;   // salieron al inicio mientras se armaba el piso
  letrero(p.hora, p.titulo, `Piso ${p.n} · ${nTurnos(S.rondas)} de ${fmtSeg(S.turnoSeg)}${S.T > 1 ? ' por equipo' : ''}`);
  await espera(1900); ocultarLetrero();
  // Maat explica (en grande, la primera vez) y da el pitazo inicial; ahí aparecen los residuos
  if (!S.explicado) { S.explicado = true; await explicar(p); }
  else await decir(`${esc(p.intro)}`, { ms: 5000 });
  if (!S || !PISO) return;
  // una o dos rondas: en cada una, cada equipo juega un turno; el momento de decisión va entre las dos (o al final si hay una sola)
  // un momento distinto para cada equipo (todos responden lo mismo: es justo); si faltan, se repiten
  // un momento distinto por equipo y ninguno repetido en toda la clase (si al piso le faltaran, se toman de los otros pisos)
  S.momUsados = S.momUsados || new Set();
  const libres = l => azar(l.filter(id => D.momentos[id] && !S.momUsados.has(id)));
  const lista = [...libres(p.momentos), ...libres(Object.keys(D.momentos).filter(id => !p.momentos.includes(id)))].slice(0, S.T);
  lista.forEach(id => S.momUsados.add(id));
  const momento = lista.length ? Array.from({ length: S.T }, (_, k) => D.momentos[lista[k % lista.length]]) : null, cuando = Math.min(1, S.rondas);
  const jugarM = async () => { for (let k = 0; k < S.T && S && PISO; k++) { S.activo = (idx + k) % S.T; pintarTurno(); pintarTablero(); await jugarMomento(momento[(idx + k) % S.T]); } };
  for (let ronda = 0; ronda < S.rondas && S && PISO; ronda++) {
    if (ronda === cuando && momento) { await jugarM(); if (!S || !PISO) return; }
    for (let k = 0; k < S.T && S && PISO; k++) await turnoEquipo(k, ronda);
  }
  if (S && PISO && momento && S.rondas === 1) await jugarM();
  if (!S || !PISO) return;
  $('bolsas').classList.remove('ver'); SON.sfx('racha');
  await decir(`<strong>${esc(p.titulo)}: listo.</strong> Separaron ${PISO.hechos} residuos, ${PISO.bien} perfectos.`, { ms: 3800, voz: reac('piso') });
  if (p.consejo) { const c = azar(p.consejo)[0]; await decir(`<strong>Consejo R³ para reducir:</strong> ${esc(c)}`, { ms: 6500, voz: vozConsejo(c) }); }
  M.CADA_CUADRO.splice(M.CADA_CUADRO.indexOf(anim), 1); ESCENA.remove(punto.grupo); PISO.lava?.quitar();
  PISO.residuos.forEach(r => { if (r.bal) ESCENA.remove(r.bal); if (!r.hecho) { r.etq?.quitar(); ESCENA.remove(r.obj); M.TOCABLES.delete(r.obj); } }); PISO = null;
}
/* la explicación inicial: Maat crece, cuenta las reglas y da el pitazo */
async function explicar() {
  document.body.classList.add('explica'); setTimeout(ajustarMaat, 650);
  const seg = fmtSeg(S.turnoSeg), G = $('guia');
  let n = 0; const paso = async (html, texto, boton = 'Siguiente', voz) => { n++; G.innerHTML = `<div class="g-cab"><span>📖 Instrucciones</span><span class="g-n">${[1, 2, 3, 4, 5].map(i => `<i class="${i === n ? 'si' : i < n ? 'ya' : ''}"></i>`).join('')}</span><span>Paso ${n} de 5</span></div>` + html; G.classList.add('ver'); await decir(texto, { acciones: [{ t: boton }], voz }); };
  await paso(`<div class="g-tit">1 · Inicien su turno</div><div class="g-fila"><div class="g-ejemplo"><span class="g-asi">Así se verá el botón</span><div class="g-iniciar">▶ Iniciar</div></div></div><div class="g-pie">Cada equipo: <b>${nTurnos(S.rondas)} de ${seg}</b> por piso</div>`,
    `¡Así se juega! Cuando sea su turno, opriman <strong>▶ Iniciar</strong>: suena el pitazo y arranca su tiempo. En cada piso, cada equipo tiene ${nTurnos(S.rondas)} de ${seg}.`, 'Siguiente', vozPaso1(S.rondas, S.turnoSeg));
  await paso(`<div class="g-tit">2 · Toquen un residuo</div><div class="g-fila"><div class="g-res"><span class="g-haz"></span><span class="g-aro"></span><span class="g-em">🧴</span><span class="g-q">?</span></div></div><div class="g-pie">Busquen la <b>luz verde</b>: ahí hay un residuo</div>`,
    TXT.paso2, 'Siguiente', TXT.paso2voz);
  await paso(`<div class="g-tit">3 · Elijan su caneca</div><div class="g-fila">${['blanco|Blanca|Aprovechables|1', 'negro|Negra|No aprovechables|2', 'verde|Verde|Orgánicos|3', 'especial|Posconsumo|Peligrosos|4'].map(x => { const [k, n, s, t] = x.split('|'); return `<div class="bolsa ${k}"><kbd>TECLA ${t}</kbd><b>${n}</b><small>${s}</small></div>`; }).join('')}</div><div class="g-pie">También pueden tocar la caneca en el punto ecológico</div>`,
    TXT.paso3);
  await paso(`<div class="g-tit">4 · ¿Tiene líquido o comida? Primero esto</div><div class="g-fila g-dos">
      <div class="g-caso"><div class="prep"><kbd>TECLA V</kbd><b>💧 Vaciar</b><small>Tiene <u>líquido</u></small></div><div class="g-ej">🧃 🥫 🧴<small>gaseosa, jugo, tinto</small></div></div>
      <div class="g-o">o</div>
      <div class="g-caso"><div class="prep"><kbd>TECLA L</kbd><b>🧼 Lavar</b><small>Tiene <u>comida pegada</u></small></div><div class="g-ej">🥛 🍯 🍱<small>yogur, mermelada, almuerzo</small></div></div>
    </div><div class="g-pie">Al lavar también se vacía · <b>Sucio no es negra:</b> se lava y va a la blanca</div>`,
    TXT.paso4);
  await paso(`<div class="g-tit">5 · Puntos</div><div class="g-tabla">
      <div class="g-col suman"><h4>✔ Suman</h4><p><b>+10</b>Caneca correcta</p><p><b>+5</b>Vaciado o lavado bien 💧🧼</p><p><b>+5</b>Rápido (menos de 4 s)</p><p><b>+5</b>3 seguidos bien 🔥</p><p><b>+10</b>Pregunta de cada piso</p></div>
      <div class="g-col restan"><h4>✖ Restan</h4><p><b>−5</b>Caneca equivocada</p><p><b>−8</b>Un peligroso mal puesto</p><p><b>−3</b>Bien, pero sin vaciar o lavar</p><p><b>−3</b>Pregunta de piso fallada</p></div>
    </div><div class="g-medio"><b>+3 apenas</b> si algo aprovechable va sucio a la negra: se acepta, pero se pierde el material</div>`,
    TXT.paso5, '¡Listos!');
  G.classList.remove('ver'); document.body.classList.remove('explica'); setTimeout(ajustarMaat, 650);
}
/* botón central: el equipo de turno oprime «Iniciar», suena el pitazo y arranca su tiempo */
const INI = { cancelar: null };
function botonIniciar(e, ronda) {
  return new Promise(res => {
    const el = $('iniciar'); el.style.setProperty('--c', e.c);
    $('iTurno').textContent = `${S.rondas > 1 ? `Turno ${ronda + 1} de ${S.rondas}` : 'Turno único'} · ${PISO.p.titulo}`; $('iNom').textContent = e.n; $('iSeg').textContent = `${fmtSeg(S.turnoSeg)} para separar todo lo que puedan`;
    el.classList.add('ver');
    const ir = () => { el.classList.remove('ver'); removeEventListener('keydown', tecla); INI.cancelar = null; res(); };
    INI.cancelar = () => { el.classList.remove('ver'); removeEventListener('keydown', tecla); $('bIniciar').onclick = null; INI.cancelar = null; };   // al salir: se cierra y no arranca nada
    const tecla = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ir(); } };
    $('bIniciar').onclick = ir; addEventListener('keydown', tecla);
    if (window.SEPARA_AUTO) setTimeout(ir, 200);
  });
}
/* un turno de equipo: separa todo lo que pueda en S.turnoSeg segundos; el reloj se detiene mientras un residuo vuela */
async function turnoEquipo(k, ronda) {
  S.activo = k; PISO.ronda = ronda; pintarTurno(); pintarTablero(); const e = S.equipos[k], antes = e.pts;
  PISO.turnoN = (PISO.turnoN || 0) + 1; pintarEstado(PISO.p, PISO.turnoN - 1);
  PISO.restante = S.turnoSeg; pintarReloj();
  SON.sfx('turno'); callar(); reponer(null, false);   // cada turno arranca con VISIBLES residuos, escondidos hasta «Iniciar»
  await botonIniciar(e, ronda);
  if (!S || !PISO) return;
  SON.sfx('pitazo'); decir(`<strong style="color:${e.c}">${esc(e.n)}</strong>: ¡a separar!`, { ms: 1800, voz: reac('ya') });
  mostrarResiduos(); PISO.jugando = true; document.body.classList.add('jugando'); PISO.tSel = performance.now(); PISO.turnoHechos = 0;
  await new Promise(res => {
    let ult = performance.now(), tic = 11;
    const tm = setInterval(() => {
      const now = performance.now(), dt = (now - ult) / 1000; ult = now;
      if (!PISO || !S) { clearInterval(tm); return res(); }
      if (PISO.ocupado || window.SEPARA_PAUSA) return;
      PISO.restante -= dt; pintarReloj();
      if (PISO.restante <= 10 && Math.ceil(PISO.restante) < tic) { tic = Math.ceil(PISO.restante); if (tic > 0) SON.sfx('tic'); }
      if (PISO.restante <= 0) { clearInterval(tm); res(); }
    }, 200);
  });
  while (PISO && PISO.ocupado) await espera(100);
  if (!PISO || !S) return;
  PISO.jugando = false; document.body.classList.remove('jugando'); if (PISO.sel) soltarSeleccion(); esconderResiduos(); $('bolsas').classList.remove('ver'); SON.sfx('fin_turno'); $('turno').classList.remove('poco');
  pintarEstado(PISO.p, PISO.turnoN);
  const ganados = e.pts - antes;
  await decir(`<strong>¡Tiempo!</strong> ${esc(e.n)} separó ${PISO.turnoHechos} residuos: ${ganados >= 0 ? '+' : ''}${ganados} puntos.`, { ms: 2800, voz: reac('tiempo') });
}
const ZONA_TOQUE = new THREE.MeshBasicMaterial({ visible: false });   // no se dibuja, pero el clic sí la encuentra
function ponerResiduo(id, lugar, i) {
  if (!lugar) lugar = PISO.lugares[i % PISO.lugares.length];
  const obj = RES.modelo(id, K); obj.position.fromArray(lugar.pos); obj.rotation.y = Math.random() * Math.PI * 2;
  obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // tamaño en pantalla: 1,6 veces el real, y los muy pequeños (colillas, mezclador, lapicero) crecen hasta medir ~30 cm
  const med = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()), mayor = Math.max(med.x, med.y, med.z) || .1;
  const esc = Math.min(3.6, Math.max(Math.min(ESCALA, .75 / mayor), .36 / mayor)), alto = Math.max(.12, med.y * esc);   // y los grandes (tubo, microondas) no pasan de ~75 cm
  obj.scale.setScalar(.01); obj.visible = false; ESCENA.add(obj);   // invisible (y sin marquita) hasta que Maat da el pitazo
  const r = { id, obj, esc, lugar, datos: D.residuos[id] || { n: id, b: 'negro', w: '' }, hecho: false, ok: false, alto, base: lugar.pos.slice(), listo: false };
  r.bal = baliza(lugar.pos); r.bal.visible = false; ESCENA.add(r.bal);
  // aparecer y esconder llevan un turno (r.gen): si el «¡Tiempo!» llega mientras uno está apareciendo, ese ya no vuelve a crecer
  r.gen = 0;
  r.aparecer = n => { const g = ++r.gen; setTimeout(() => { if (g !== r.gen || r.hecho) return; SON.sfx('hover'); r.bal.visible = true; obj.visible = true;
    tween(520, k => { if (g === r.gen) obj.scale.setScalar(Math.max(.01, esc * EASE.back(k))); }, EASE.lin).then(() => { if (g === r.gen) r.listo = true; }); }, 150 + n * 120); };
  r.etq = M.etiqueta(obj, '?', { clase: 'res', alto: alto + .12, escena: 'edificio' });
  r.etq.el.addEventListener('click', ev => { ev.stopPropagation(); elegirResiduo(r); });
  // zona de toque invisible: una caja que va del residuo hasta su marquita «?» (incluido el espacio entre los dos), un poco más ancha
  // que el residuo; así se acierta tocando el residuo, la marca o lo de en medio
  { const ancho = Math.max(.34, Math.max(med.x, med.z) * esc + .14), arriba = alto + .5;
    const zona = new THREE.Mesh(new THREE.BoxGeometry(ancho / esc, arriba / esc, ancho / esc), ZONA_TOQUE);
    zona.position.y = arriba / 2 / esc; zona.castShadow = zona.receiveShadow = false; obj.add(zona); }
  M.tocable(obj, () => elegirResiduo(r));
  obj.userData.alPasar = on => { if (!r.hecho && PISO && PISO.sel !== r) r.etq.texto(on ? esc(r.datos.n) : '?'); };
  return r;
}
function quitarResiduos() {
  if (!PISO) return; for (const r of PISO.residuos) { r.etq?.quitar(); ESCENA.remove(r.obj); if (r.bal) ESCENA.remove(r.bal); M.TOCABLES.delete(r.obj); }
  if (PISO.punto) { ESCENA.remove(PISO.punto.grupo); const i = M.CADA_CUADRO.indexOf(PISO.anim); if (i >= 0) M.CADA_CUADRO.splice(i, 1); }
  PISO = null;
}

/* elegir un residuo (solo durante el turno) */
function elegirResiduo(r) {
  if (!PISO || r.hecho || !PISO.jugando || PISO.ocupado || !r.listo) return;
  SON.iniciarSonido(); SON.sfx('tomar');
  if (PISO.sel && PISO.sel !== r) soltarSeleccion();
  PISO.sel = r; r.etq.el.classList.add('sel'); r.etq.texto(esc(r.datos.n) + (r.vacio || r.limpio ? ' ✨' : ''));
  const y0 = r.base[1]; tween(260, k => { r.obj.position.y = y0 + .22 * k; }, EASE.out);
  $('bNom').textContent = r.datos.n; $('bolsas').classList.add('ver');
}
function soltarSeleccion() {
  const r = PISO.sel; if (!r) return; r.etq.el.classList.remove('sel'); r.etq.texto('?');
  const y = r.obj.position.y; tween(200, k => r.obj.position.y = y + (r.base[1] - y) * k); PISO.sel = null;
}
/* rapidez: desde que el residuo anterior cayó (o empezó el turno) hasta que este cae: +5 hasta 4 s, nada desde 14 s */
const bonoRapidez = s => Math.max(0, Math.min(5, Math.round(5 * (14 - s) / 10)));
const ACC = { vaciar: 'vaciar', lavar: 'lavar' };
/* el lavaplatos se toca para preparar el residuo elegido: si tiene comida pegada lo lava; si no, lo vacía.
   Zona tocable invisible sobre el lavaplatos y un letrero «🚰 Lavaplatos» que sale solo con un residuo elegido. */
function zonaLavaplatos() {
  if (!PISO.lavaplatos) return;
  const z = new THREE.Mesh(new THREE.BoxGeometry(.75, .5, .6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
  z.position.fromArray(PISO.lavaplatos); z.position.y += .2; z.userData.sinAO = true; ESCENA.add(z);
  const usar = () => { const r = PISO?.sel; if (!r) return; const nec = r.datos.prep || []; preparar(nec.includes('lavar') && !r.limpio ? 'lavar' : 'vaciar', 'lavaplatos'); };
  M.tocable(z, usar);
  const ancla = new THREE.Object3D(); ancla.position.copy(z.position); ancla.visible = false; ESCENA.add(ancla);
  const etq = M.etiqueta(ancla, '🚰 Lavaplatos', { clase: 'lava', alto: .45, escena: 'edificio' });
  etq.el.addEventListener('click', ev => { ev.stopPropagation(); usar(); });
  const ver = () => { ancla.visible = !!(PISO && PISO.sel && PISO.jugando && !PISO.ocupado); };
  M.CADA_CUADRO.push(ver);
  PISO.lava = { quitar() { M.CADA_CUADRO.splice(M.CADA_CUADRO.indexOf(ver), 1); etq.quitar(); ESCENA.remove(z); ESCENA.remove(ancla); M.TOCABLES.delete(z); } };
}
const falta = r => (r.datos.prep || []).filter(x => x === 'vaciar' ? !r.vacio : !r.limpio);
/* vaciar (el cuncho al recipiente de cunchos o al lavaplatos) y lavar (en el lavaplatos o donde esté) */
async function preparar(tipo, donde = null) {
  if (!PISO || !PISO.sel || PISO.ocupado || !PISO.jugando) return;
  const r = PISO.sel, nec = r.datos.prep || [];
  // regla: con líquido se VACÍA; con comida pegada se LAVA, y al lavar también se vacía (un solo paso)
  const lavaLoQueSeVacia = tipo === 'lavar' && !nec.includes('lavar') && nec.includes('vaciar') && !r.vacio;   // se acepta: lavar también vacía
  if (!lavaLoQueSeVacia && (!nec.includes(tipo) || (tipo === 'vaciar' ? r.vacio : r.limpio))) {
    SON.sfx('boton');
    decir(tipo === 'vaciar' ? (nec.includes('lavar') && !r.limpio ? TXT.noLiquido : TXT.noVaciar)
      : (nec.length ? TXT.yaListo : r.datos.b === 'negro' ? TXT.noLavaNegra : TXT.noLavar), { expr: 'normal', ms: 2800 }); return;
  }
  PISO.ocupado = true; const tPrep = performance.now();   // la rapidez no cuenta el tiempo de vaciar o lavar
  const desde = r.obj.position.clone();
  const aCunchos = donde ? donde === 'cunchos' : tipo === 'vaciar' && PISO.punto.cunchos;
  const destino = aCunchos && PISO.punto.cunchos ? PISO.punto.cunchos.boca.clone().add(new THREE.Vector3(0, .35, 0)) : PISO.lavaplatos ? new THREE.Vector3(...PISO.lavaplatos).add(new THREE.Vector3(0, .35, 0)) : desde.clone().add(new THREE.Vector3(0, .3, 0));
  await tween(520, t => { r.obj.position.lerpVectors(desde, destino, t); r.obj.position.y += Math.sin(t * Math.PI) * .5; }, EASE.io);
  if (tipo === 'vaciar' || !r.vacio) { SON.sfx('vaciar'); await tween(420, t => r.obj.rotation.z = t * 1.9, EASE.out); gotas(destino, 0x8a5a2b, 14); if (r.obj.userData.liquido) r.obj.userData.liquido.visible = false; await espera(380); await tween(300, t => r.obj.rotation.z = 1.9 * (1 - t)); r.vacio = true; }
  if (tipo === 'lavar') { SON.sfx('lavar'); gotas(destino.clone().add(new THREE.Vector3(0, .35, 0)), 0x7fd3ff, 22); await tween(700, t => r.obj.rotation.y += .12, EASE.lin); if (r.obj.userData.sucio) r.obj.userData.sucio.visible = false; r.limpio = true; }
  await tween(480, t => { r.obj.position.lerpVectors(destino, desde, t); r.obj.position.y += Math.sin(t * Math.PI) * .4; }, EASE.io);
  r.etq.texto(esc(r.datos.n) + ' ✨'); PISO.tSel += performance.now() - tPrep;
  decir(lavaLoQueSeVacia ? TXT.bastaVaciar : tipo === 'vaciar' ? TXT.vaciado : TXT.lavado, { expr: 'feliz', ms: 2600 });
  PISO.ocupado = false;
}
function gotas(pos, color, n) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .85 }), g = new THREE.SphereGeometry(.018, 8, 6), lista = [];
  for (let i = 0; i < n; i++) { const s = new THREE.Mesh(g, m); s.position.copy(pos).add(new THREE.Vector3((Math.random() - .5) * .12, Math.random() * .08, (Math.random() - .5) * .12)); s.userData.v = new THREE.Vector3((Math.random() - .5) * .6, Math.random() * .5, (Math.random() - .5) * .6); ESCENA.add(s); lista.push(s); }
  tween(700, t => lista.forEach(s => { s.userData.v.y -= .06; s.position.addScaledVector(s.userData.v, .02); m.opacity = .85 * (1 - t); }), EASE.lin).then(() => { lista.forEach(s => ESCENA.remove(s)); g.dispose(); m.dispose(); });
}
/* caneca: puntaje afinado
   perfecto (caneca correcta y preparado)            +10 + rapidez (hasta +5) + racha (+5 desde el 3.º seguido)
   caneca correcta sin vaciar o lavar (contamina)     −3
   aprovechable sucio echado a la negra               +3  (se acepta, pero se pierde el material)
   caneca equivocada                                  −5  (−8 si hay un peligroso de por medio) */
async function elegirCaneca(k) {
  if (!PISO || !PISO.sel || PISO.ocupado || !PISO.jugando) return;
  const r = PISO.sel, d = r.datos, e = equipoTurno(), faltan = falta(r), seg = (performance.now() - PISO.tSel) / 1000;
  let caso, pts, destino = d.b;
  if (k === d.b && !faltan.length) caso = 'bien';
  else if (k === d.b) caso = 'sucio';
  else if (k === 'negro' && faltan.length && d.b === 'blanco') { caso = 'flojo'; destino = 'negro'; }
  else caso = 'mal';
  PISO.ocupado = true; PISO.sel = null; $('bolsas').classList.remove('ver'); PISO.punto.resaltar(null);
  r.hecho = true; r.ok = caso === 'bien'; r.etq.quitar(); M.TOCABLES.delete(r.obj); if (r.bal) ESCENA.remove(r.bal);
  S.total++; PISO.hechos++; PISO.turnoHechos++;
  const boca = PISO.punto.canecas[destino].boca.clone(), desde = r.obj.position.clone(), arriba = boca.clone(); arriba.y += .45;
  PISO.punto.abrir(destino); SON.sfx('tapa');
  await tween(650, t => { r.obj.position.lerpVectors(desde, arriba, t); r.obj.position.y += Math.sin(t * Math.PI) * .9; r.obj.rotation.x = t * 2.4; }, EASE.io);
  const s0 = r.obj.scale.x; await tween(220, t => { r.obj.position.lerpVectors(arriba, boca, t); r.obj.scale.setScalar(s0 * (1 - .7 * t)); }, EASE.lin);
  ESCENA.remove(r.obj); SON.sfx('caer', { mat: d.mat || 'plastico' }); await espera(110); PISO.punto.cerrar(destino);
  const prepTxt = faltan.map(x => x === 'vaciar' ? '💧 vaciar' : '🧼 lavar').join(' y ');
  const mas = d.mas ? `<div class="mas">${esc(d.mas)}</div>` : '';
  if (caso === 'bien') {
    e.racha++; S.bien++; PISO.bien++; const bono = bonoRapidez(seg), racha = e.racha >= 3 ? 5 : 0, prep = (d.prep || []).length ? 5 : 0; pts = 10 + prep + bono + racha;
    SON.sfx('acierto'); cara('feliz'); if (e.racha === 3) SON.sfx('racha');
    decir(`<span class="ok">✔ +${pts}</span> <small style="color:var(--ink3)">(10${prep ? ' + 5 preparado' : ''}${bono ? ` + ${bono} rapidez` : ''}${racha ? ' + 5 racha 🔥' : ''})</small> ${esc(d.w)}${mas}`, { voz: reac(e.racha === 3 ? 'racha' : prep ? 'prep' : 'bien'), expr: 'feliz', ms: 4200 });
  } else {
    e.racha = 0; S.fallos.push({ id: r.id, resp: k, caso });
    if (caso === 'flojo') { pts = 3; SON.sfx('turno'); cara('normal'); decir(`<span style="color:var(--warn)">+3 apenas.</span> Se acepta en la negra, pero se perdió un material aprovechable: con <strong>${prepTxt}</strong>, iba a la <strong>blanca</strong>. ${esc(d.w)}`, { expr: 'preocupada', ms: 6000, voz: reac('flojo') }); }
    else if (caso === 'sucio') { pts = -3; SON.sfx('resta'); cara('advertencia'); decir(`<span class="no">−3.</span> Es la caneca correcta, pero sin <strong>${prepTxt}</strong> contamina toda la bolsa. ${esc(d.w)}${mas}`, { expr: 'advertencia', ms: 6000, voz: reac(faltan.includes('lavar') ? 'sucioL' : 'sucioV') }); }
    else { pts = (d.b === 'especial' || k === 'especial') ? -8 : -5; SON.sfx('resta'); cara('preocupada'); decir(`<span class="no">${pts}.</span> <strong>${esc(d.n)}</strong> va en la <strong>${CAN[d.b]}</strong>, no en la ${CAN[k]}. ${esc(d.w)}${mas}`, { expr: 'preocupada', ms: 6500, voz: reac(pts === -8 ? 'peligro' : 'mal') }); }
  }
  sumar(e, pts); volarPuntos(S.activo, pts); pintarTablero(); pintarTurno();
  { // aciertos por categoría, para el diagnóstico del cierre
    const C = S.cat, ok = caso === 'bien'; C.sep[1]++; if (caso === 'bien' || caso === 'sucio') C.sep[0]++;
    if ((d.prep || []).length) { C.prep[1]++; if (ok) C.prep[0]++; }
    if (d.b === 'especial') { C.pel[1]++; if (ok) C.pel[0]++; } }
  // aparece otro residuo mientras quede tiempo de turno
  if (PISO.restante > 3) reponer(r.lugar.pos);
  PISO.tSel = performance.now(); PISO.ocupado = false;
}
function volarPuntos(k, p) {
  const dst = $('eq' + k)?.getBoundingClientRect(); if (!dst) return;
  const el = document.createElement('div'); el.className = 'pts' + (p < 0 ? ' menos' : ''); el.textContent = (p >= 0 ? '+' : '') + p; el.style.left = (innerWidth / 2) + 'px'; el.style.top = (innerHeight * .45) + 'px'; document.body.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transform = `translate(${dst.left + dst.width / 2 - innerWidth / 2}px,${dst.top - innerHeight * .45}px) scale(.6)`; el.style.opacity = '.2'; }));
  setTimeout(() => el.remove(), 1100);
}

/* ============ ventanas (momentos, Pregunta Maat, cierre) ============ */
function abrirModal(html, { ancho = false } = {}) { const m = $('modal'); m.className = (ancho ? 'ancho ' : '') + 'entra'; m.innerHTML = html; $('capa').classList.add('ver'); $('bolsas').classList.remove('ver'); }
function cerrarModal() { $('capa').classList.remove('ver', 'ancha'); $('modal').innerHTML = ''; document.body.classList.remove('resultados'); }

function jugarMomento(m) {
  return new Promise(res => {
    const e = equipoTurno(), orden = azar(m.o.map((_, i) => i));
    SON.sfx('momento'); callar();
    abrirModal(`<div class="mcab"><span class="ob">Momento · ${esc(m.tipo)}</span><span class="et" style="color:${e.c}">Responde ${esc(e.n)}</span></div>
      <h2>${m.e} ${esc(m.t)}</h2><div id="ops">${orden.map(i => `<button class="op" data-i="${i}" data-ok="${m.o[i].ok ? 1 : 0}">${esc(m.o[i].t)}</button>`).join('')}</div><div id="mRes"></div>`);
    decir(TXT.momento, { expr: 'normal', ms: 3000 });
    $('modal').querySelectorAll('.op').forEach(b => b.onclick = () => {
      const i = +b.dataset.i, ok = m.o[i].ok; SON.sfx(ok ? 'acierto' : 'error');
      $('modal').querySelectorAll('.op').forEach(x => { x.disabled = true; const j = +x.dataset.i; if (m.o[j].ok) x.classList.add('si'); else if (j === i) x.classList.add('no'); });
      S.cat.r3[1]++; if (ok) S.cat.r3[0]++;
      if (ok) { sumar(e, PTS); volarPuntos(S.activo, PTS); cara('feliz'); } else { sumar(e, -3); volarPuntos(S.activo, -3); S.fallos.push({ momento: m }); cara('preocupada'); }
      S.total++; if (ok) S.bien++; pintarTablero();
      $('mRes').innerHTML = `<div class="porq"><b>${ok ? '¡Bien!' : 'La mejor opción está marcada.'}</b> ${esc(m.w)}${m.mas ? `<div class="ref">${esc(m.mas)}</div>` : ''}</div><div class="btns"><button class="btn pri" id="mSeguir">Continuar</button></div>`;
      $('mSeguir').onclick = () => { SON.sfx('boton'); cerrarModal(); res(); }; $('mSeguir').focus();
    });
  });
}

async function preguntaMaat() {
  $('bolsas').classList.remove('ver'); ED.mostrar(0); luz(false); mirar(vistaPiso(0));
  letrero('Para cerrar', 'Pregunta Maat', 'Una por equipo · comodín 50:50'); await espera(1800); ocultarLetrero();
  for (let k = 0; k < S.T && S; k++) { S.activo = k; pintarTurno(); pintarTablero(); await unaPregunta(S.equipos[k], S.preg.shift() || D.preguntas[k % D.preguntas.length], PTS_MAAT); }
}
function unaPregunta(e, q0, valor) {
  // las opciones salen en otro orden cada vez (la correcta no queda siempre en el mismo lugar)
  const ord = azar(q0.o.map((_, i) => i)), q = { ...q0, o: ord.map(i => q0.o[i]), a: ord.indexOf(q0.a) };
  return new Promise(res => {
    let sel = null, con50 = false; const gone = new Set();
    const val = () => con50 ? Math.round(valor * .75) : valor;   // con 50:50 se gana un cuarto menos (20 → 15)
    const pintar = () => {
      abrirModal(`<div class="mcab"><span class="ob">Pregunta Maat</span><span class="et" style="color:${e.c}">Responde ${esc(e.n)}</span></div>
        <div class="valor">${con50 ? `<s>${valor}</s> ${val()} puntos (usaron 50:50)` : `${valor} puntos`}</div><div class="grande">${esc(q.q)}</div>
        <div id="ops">${q.o.map((t, i) => `<button class="op${gone.has(i) ? ' gone' : ''}${sel === i ? ' marc' : ''}" data-i="${i}">${esc(t)}</button>`).join('')}</div>
        <div id="mRes"></div><div class="btns">${e.l50 && !con50 ? '<button class="btn" id="b50">50:50</button>' : ''}<button class="btn pri" id="bFinal"${sel === null ? ' disabled' : ''}>¿Respuesta final?</button></div>`);
      $('modal').className = '';
      $('modal').querySelectorAll('.op').forEach(b => b.onclick = () => { sel = +b.dataset.i; SON.sfx('boton'); pintar(); });
      if ($('b50')) $('b50').onclick = () => { e.l50 = false; con50 = true; azar([0, 1, 2, 3].filter(i => i !== q.a)).slice(0, 2).forEach(i => gone.add(i)); if (gone.has(sel)) sel = null; SON.sfx('momento'); pintar(); };
      $('bFinal').onclick = async () => {
        $('modal').querySelectorAll('button').forEach(b => b.disabled = true); SON.sfx('redoble'); cara('sorpresa');
        await espera(1600);
        const ok = sel === q.a; SON.sfx(ok ? 'acierto' : 'error');
        $('modal').querySelectorAll('.op').forEach(x => { const j = +x.dataset.i; if (j === q.a) x.classList.add('si'); else if (j === sel) x.classList.add('no'); });
        if (ok) { sumar(e, val()); volarPuntos(S.equipos.indexOf(e), val()); cara('feliz'); } else { sumar(e, -5); volarPuntos(S.equipos.indexOf(e), -5); S.fallos.push({ pregunta: q }); cara('preocupada'); }
        S.total++; if (ok) S.bien++; pintarTablero();
        $('mRes').innerHTML = `<div class="porq"><b>${ok ? '¡Correcto!' : 'La respuesta correcta está marcada.'}</b> ${esc(q.w)}</div>`;
        $('modal').querySelector('.btns').innerHTML = '<button class="btn pri" id="mSeguir">Continuar</button>';
        $('mSeguir').onclick = () => { SON.sfx('boton'); cerrarModal(); res(); }; $('mSeguir').focus();
      };
    };
    SON.sfx('momento'); pintar();
    decir(`Pregunta Maat para <strong style="color:${e.c}">${esc(e.n)}</strong>.`, { expr: 'normal', ms: 3000, voz: reac('pregunta') });
  });
}
function empatados() { if (!S || S.T < 2) return []; const top = Math.max(...S.equipos.map(e => e.pts)); const k = S.equipos.filter(e => e.pts === top); return k.length > 1 ? k : []; }
async function desempate(lista) {
  letrero('¡Empate!', 'Desempate', 'Una pregunta más para cada equipo empatado'); await espera(1800); ocultarLetrero();
  for (const e of lista) { if (!S) return; S.activo = S.equipos.indexOf(e); pintarTurno(); await unaPregunta(e, S.preg.shift() || azar(D.preguntas)[0], 10); }
}

/* ============ cierre: «El mundo vuelve a fluir» (cinemática) y «El equilibrio también se aprende» (diagnóstico) ============ */
async function cierre(conCine = true) {
  quitarResiduos(); $('bolsas').classList.remove('ver'); callar();
  const r = S.equipos.slice().sort((a, b) => b.pts - a.pts), top = r[0].pts, empate = S.T > 1 && r.filter(e => e.pts === top).length > 1;
  avance({ texto: `Última clase: ${S.bien} de ${S.total} bien a la primera` + (S.T > 1 ? (empate ? ' · empate' : ` · ganó ${r[0].n}`) : ''), pct: 100, terminado: true, sigue: null });
  if (!window.SEPARA_AUTO && conCine) await cinematica(r, empate);
  if (!S) return;
  resultados(r, top, empate);
}

/* La cinemática (~22 s), «Con su fuerza, Maat transforma el barrio»:
   1) la energía del ganador (luces de su color) sube en espiral desde la calle y se junta en un orbe sobre el edificio de Maat;
   2) el orbe estalla en una onda que recorre la manzana y, a su paso, el barrio se vuelve sostenible (techos verdes, huertas,
      paneles solares, tanques de agua lluvia, jardines verticales, puntos ecológicos, árboles y ciclorrutas, en js/amb/edificio.js);
   3) la cámara se aleja hasta ver todo el barrio, cae el atardecer, se prenden las ventanas y salen fuegos artificiales;
   4) el mensaje final. Se puede saltar. El barrio queda transformado detrás de los resultados y vuelve a ser normal al salir. */
const CINE = { obj: [], cuadro: null, saltar: false, luz: null };
function barrioNormal() {
  const B = ED?.exterior?.barrio; if (!B) return;
  B.grupo.visible = false; for (const p of B.piezas) p.o.scale.setScalar(1e-4);
}
function diaDeNuevo() {
  const E = M.ESC.edificio; if (CINE.luz) { E.s.background.copy(CINE.luz.fondo); E.hemi.color.copy(CINE.luz.cielo); CINE.luz = null; }
  luz(true); try { ED?.exterior?.noche?.(0); } catch (e) {}
}
function quitarCine(conBarrio = false) {
  if (CINE.cuadro) { const k = M.CADA_CUADRO.indexOf(CINE.cuadro); if (k >= 0) M.CADA_CUADRO.splice(k, 1); CINE.cuadro = null; }
  for (const o of CINE.obj) { ESCENA.remove(o); o.traverse?.(x => { x.geometry?.dispose?.(); }); } CINE.obj = [];
  document.body.classList.remove('cine'); $('finCine')?.remove(); $('saltarCine')?.remove(); $('finGan')?.remove();
  diaDeNuevo(); if (!conBarrio) barrioNormal();
}
/* un brillo redondo (sprite) del color pedido */
function brillo(hex, a0 = .95) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64), k = new THREE.Color(hex);
  const rgb = (a, m = 1) => `rgba(${Math.round(Math.min(255, k.r * 255 * m + 255 * (1 - m)))},${Math.round(Math.min(255, k.g * 255 * m + 255 * (1 - m)))},${Math.round(Math.min(255, k.b * 255 * m + 255 * (1 - m)))},${a})`;
  gr.addColorStop(0, rgb(a0, .25)); gr.addColorStop(.25, rgb(a0 * .6)); gr.addColorStop(1, rgb(0)); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }));
}
async function cinematica(r = S.equipos, empate = false) {
  quitarCine(); CINE.saltar = false;
  ED.mostrar(-1); luz(true); giroLobby = false; M.VISTA.edificio.az = Math.PI / 4;
  const vf = vistaFuera(); mirar({ ...vf, target: [vf.target[0], vf.target[1] + 2.2, vf.target[2]], zoom: 1.12 });
  SON.ambiente('cierre'); SON.sfx('fanfarria');
  document.body.classList.add('cine'); setTimeout(ajustarMaat, 650); try { MAAT?.lado(1); } catch (e) {}
  const salto = document.createElement('button'); salto.id = 'saltarCine'; salto.className = 'btn'; salto.textContent = 'Saltar ›';
  salto.onclick = () => { CINE.saltar = true; SON.sfx('boton'); }; document.body.appendChild(salto);
  // quién le da la fuerza a Maat
  const gan = r[0], solo = S.T === 1, cGan = empate ? '#7cc24a' : gan.c, COL = new THREE.Color(cGan);
  const ban = document.createElement('div'); ban.id = 'finGan'; ban.style.setProperty('--c', cGan);
  ban.innerHTML = solo ? `<small>¡Lo lograste!</small><b>Con tu fuerza, Maat transforma el barrio</b>`
    : empate ? `<small>¡Empate!</small><b>Con la fuerza de todos, Maat transforma el barrio</b>`
    : `<small>Gana <span>${esc(gan.n)}</span></small><b>Con su fuerza, Maat transforma el barrio</b>`;
  document.body.appendChild(ban); requestAnimationFrame(() => ban.classList.add('ver'));
  const add = o => { o.frustumCulled = false; ESCENA.add(o); CINE.obj.push(o); return o; };   // sin recorte: las partículas arrancan escondidas y three.js las daría por fuera de cámara
  const basico = (color, op = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, toneMapped: false });
  const col = new THREE.Color(), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), e3 = new THREE.Vector3();
  const ponEsc = (im, j, x, y, z, s) => { mtx.compose(v3.set(x, y, z), q, e3.setScalar(Math.max(1e-4, s))); im.setMatrixAt(j, mtx); };
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
  const ORBE = new THREE.Vector3(0, 12.2, 0), T_ESTALLA = 3.7, V = 6.5;
  // 1 · la energía del ganador: luces que suben en espiral hasta el orbe
  const NE = 170, ener = add(new THREE.InstancedMesh(new THREE.SphereGeometry(.14, 8, 6), basico(0xffffff), NE)), eD = [];
  for (let i = 0; i < NE; i++) { eD.push({ a: Math.random() * 6.28, r: 8 + Math.random() * 9, y: -.1 + Math.random() * 2, t0: .3 + Math.random() * 1.6, dur: 1.6 + Math.random() * .8, giro: (Math.random() < .5 ? 1 : -1) * (2.4 + Math.random() * 2) });
    ener.setColorAt(i, col.copy(COL).lerp(new THREE.Color(0xffffff), Math.random() * .45)); }
  ener.instanceColor.needsUpdate = true;
  const orbe = add(new THREE.Mesh(new THREE.SphereGeometry(.55, 24, 16), basico(col.copy(COL).lerp(new THREE.Color(0xffffff), .55).getHex())));
  orbe.position.copy(ORBE); orbe.scale.setScalar(1e-4);
  const halo = add(brillo(cGan)); halo.position.copy(ORBE); halo.renderOrder = 70;
  const columna = add(new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.4, 14, 32, 1, true), basico(COL.getHex(), 0))); columna.position.set(0, 6.4, 0);
  columna.material.side = THREE.DoubleSide;
  // 2 · la onda que transforma el barrio
  const ondas = [0, 1, 2].map(k => { const m = new THREE.Mesh(new THREE.RingGeometry(.92, 1, 160), basico(k === 1 ? 0xa6e05f : COL.getHex(), 0)); m.material.side = THREE.DoubleSide; m.material.polygonOffset = true; m.material.polygonOffsetFactor = -6;
    m.rotation.x = -Math.PI / 2; m.position.y = -.05; m.scale.setScalar(1e-4); return add(m); });
  const B = ED.exterior?.barrio; if (B) { B.grupo.visible = true; for (const p of B.piezas) { p.o.scale.setScalar(1e-4); p.salio = false; } }
  // destellos donde aparece cada pieza
  const NP = 360, puf = add(new THREE.InstancedMesh(new THREE.SphereGeometry(.08, 6, 4), basico(0xffffff), NP)), pD = []; let pI = 0;
  for (let i = 0; i < NP; i++) { pD.push({ t0: -9 }); ponEsc(puf, i, 0, -50, 0, 0); }
  const PAL = [COL.getHex(), 0x8fd25a, 0xf6e27a, 0xffffff];
  const destello = (p, t) => { for (let k = 0; k < 12; k++) { const j = pI, d = pD[j]; pI = (pI + 1) % NP;
    Object.assign(d, { t0: t, x: p.x, y: p.y + .4, z: p.z, vx: (Math.random() - .5) * 3, vy: 1.5 + Math.random() * 2.5, vz: (Math.random() - .5) * 3 }); puf.setColorAt(j, col.setHex(PAL[k % 4])); } puf.instanceColor.needsUpdate = true; };
  let ultTin = 0, nTin = 0;
  // 3 · fuegos artificiales: cohetes que suben y estallan en el color del ganador y en los colores de Maat
  const NF = 1400, fue = add(new THREE.InstancedMesh(new THREE.SphereGeometry(.26, 8, 6), basico(0xffffff), NF)), fD = []; let fI = 0;
  for (let i = 0; i < NF; i++) { fD.push({ t0: -9, vida: 1 }); ponEsc(fue, i, 0, -50, 0, 0); }
  const cohetes = [], flashes = [0, 1, 2, 3, 4, 5].map(() => { const s = add(brillo(0xffffff, .9)); s.renderOrder = 71; s.userData.t0 = -9; return s; }); let flI = 0;
  const COLF = [COL.getHex(), COL.getHex(), 0x8fd25a, 0x5aa9f0, 0xff6a50, 0xffd75e, 0xffffff, 0xc58cff];
  let nCoh = 0, proxCoh = 9.4;
  const lanzar = t => { const x = -20 + Math.random() * 25, z = -20 + Math.random() * 25, alto = 15 + Math.random() * 7, c = nCoh < 3 ? COL.getHex() : COLF[Math.floor(Math.random() * COLF.length)];
    const m = add(new THREE.Mesh(new THREE.SphereGeometry(.24, 8, 6), basico(0xfff2c8))); m.position.set(x, 0, z);
    cohetes.push({ m, x, z, alto, c, t0: t, dur: .95 + Math.random() * .35 }); nCoh++; SON.sfx('cohete', { vol: .8, pan: cl(x / 20, -.8, .8) }); };
  const estallar = (k, t) => { const n = 150, doble = Math.random() < .35, c2 = COLF[Math.floor(Math.random() * COLF.length)];
    for (let i = 0; i < n; i++) { const j = fI, d = fD[j]; fI = (fI + 1) % NF; const u = Math.random() * 2 - 1, th = Math.random() * 6.28, s = Math.sqrt(1 - u * u), vel = 7.5 + Math.random() * 2.5;
      Object.assign(d, { t0: t, x: k.m.position.x, y: k.m.position.y, z: k.m.position.z, vx: s * Math.cos(th) * vel, vy: u * vel, vz: s * Math.sin(th) * vel, vida: 1.6 + Math.random() * .8, f: Math.random() * 6 });
      fue.setColorAt(j, col.setHex(doble && i % 2 ? c2 : k.c).lerp(new THREE.Color(0xffffff), Math.random() * .25)); }
    fue.instanceColor.needsUpdate = true;
    const f = flashes[flI]; flI = (flI + 1) % flashes.length; f.material.color.setHex(k.c); f.position.copy(k.m.position); f.userData.t0 = t;
    SON.sfx('estallido', { vol: .9, pan: cl(k.x / 20, -.8, .8) }); };
  // atardecer: se guardan los colores del día para devolverlos
  const E = M.ESC.edificio, fondoDia = E.s.background.clone(), cieloDia = E.hemi.color.clone(), solDia = E.sol.color.clone();
  CINE.luz = { fondo: fondoDia, cielo: cieloDia };
  const FONDO_NOCHE = new THREE.Color(0x1c2746), CIELO_NOCHE = new THREE.Color(0x6d7fb8), SOL_TARDE = new THREE.Color(0xff9c5c);
  const T0 = performance.now(); let alejo = false, ultT = 0;
  CINE.cuadro = () => {
    const t = (performance.now() - T0) / 1000 + (CINE.adelanto || 0), dt = Math.min(.05, Math.max(0, t - ultT)); ultT = t;
    // energía y orbe
    eD.forEach((e, i) => { const u = cl((t - e.t0) / e.dur);
      if (u <= 0 || u >= 1 || t > T_ESTALLA) { ponEsc(ener, i, 0, -50, 0, 0); return; }
      const w = EASE.io(u), a = e.a + e.giro * u, rr = e.r * (1 - w);
      ponEsc(ener, i, Math.cos(a) * rr, e.y + (ORBE.y - e.y) * w, Math.sin(a) * rr, 1.2 - .5 * u); });
    ener.instanceMatrix.needsUpdate = true;
    const crece = sm((t - .9) / 2.6), pulso = 1 + Math.sin(t * 9) * .06 * crece;
    if (t < T_ESTALLA) { orbe.scale.setScalar(Math.max(1e-4, crece * 1.7 * pulso)); halo.material.opacity = crece * .9; halo.scale.setScalar(2 + crece * 7 * pulso); }
    else { const k = cl((t - T_ESTALLA) / .5); orbe.scale.setScalar(Math.max(1e-4, 1.7 * (1 - k))); halo.material.opacity = .95 * (1 - sm((t - T_ESTALLA) / 1.4)); halo.scale.setScalar(9 + 30 * EASE.out(cl((t - T_ESTALLA) / 1.4))); }
    columna.material.opacity = t > T_ESTALLA - .3 ? .42 * (1 - sm((t - T_ESTALLA) / 1.6)) * sm((t - T_ESTALLA + .3) / .3) : 0; columna.scale.x = columna.scale.z = 1 + 1.5 * cl((t - T_ESTALLA) / 1.6);
    // ondas y barrio
    const frente = Math.max(0, (t - T_ESTALLA) * V);
    ondas.forEach((o, k) => { const u = cl((t - T_ESTALLA - k * .45) / 7.5); o.scale.setScalar(1e-4 + u * 50); o.material.opacity = u > 0 ? (1 - u) * .8 : 0; });
    if (B) for (const p of B.piezas) {
      const u = cl((frente - p.d) / (p.dur || (p.modo === 'y' ? 3.2 : 1.4)) / (p.dur ? V : 1)); if (u <= 0) continue;
      if (!p.salio) { p.salio = true; if (!p.dur) destello(p.o.position, t); if (t - ultTin > .11) { ultTin = t; SON.sfx('hover', { vol: .55, tono: (nTin++ % 8) * 1.5 }); } }
      const k = p.dur || p.modo === 'y' || p.modo === 'x' || p.modo === 'z' ? EASE.out(u) : EASE.back(u);
      if (p.modo === 'y') p.o.scale.set(1, Math.max(1e-4, k), 1); else if (p.modo === 'x') p.o.scale.set(Math.max(1e-4, k), 1, 1); else if (p.modo === 'z') p.o.scale.set(1, 1, Math.max(1e-4, k)); else p.o.scale.setScalar(Math.max(1e-4, k));
    }
    pD.forEach((d, i) => { const a = t - d.t0; if (a < 0 || a > .9) { if (a > .9 && a < 1.2) ponEsc(puf, i, 0, -50, 0, 0); return; }
      ponEsc(puf, i, d.x + d.vx * a, d.y + d.vy * a - 2.5 * a * a, d.z + d.vz * a, 1.3 * (1 - a / .9)); });
    puf.instanceMatrix.needsUpdate = true;
    if (t > T_ESTALLA + .3 && !alejo) { alejo = true; mirar({ target: [-4, 3.5, -4], tam: (vf.tam || 23.8) * 1.85, zoom: 1, az: Math.PI / 4 }); }
    // atardecer
    const n = sm((t - 7.8) / 3.6);
    E.s.background.copy(fondoDia).lerp(FONDO_NOCHE, n); E.hemi.color.copy(cieloDia).lerp(CIELO_NOCHE, n);
    E.sol.color.copy(solDia).lerp(SOL_TARDE, n); E.sol.intensity = 3.1 - 2.5 * n; E.hemi.intensity = .6 - .32 * n; M.IMAGEN.exposicion = 1 - .16 * n;
    try { ED.exterior.noche(n); } catch (e) {}
    // fuegos
    if (t >= proxCoh && !CINE.saltar) { if (!nCoh) SON.sfx('fuegos', { vol: .9 }); lanzar(t); if (nCoh % 4 === 0) lanzar(t + .05); proxCoh = t + .45 + Math.random() * .5; }
    for (let i = cohetes.length - 1; i >= 0; i--) { const k = cohetes[i], u = (t - k.t0) / k.dur;
      if (u >= 1) { k.m.position.set(k.x, k.alto, k.z); estallar(k, t); ESCENA.remove(k.m); k.m.geometry.dispose(); cohetes.splice(i, 1); continue; }
      k.m.position.set(k.x + Math.sin(u * 9) * .08, k.alto * EASE.out(u), k.z); }
    fD.forEach((d, i) => { const a = t - d.t0; if (a < 0 || a > d.vida) { if (a > d.vida && a < d.vida + .3) ponEsc(fue, i, 0, -50, 0, 0); return; }
      const arr = 1 - Math.exp(-a * 1.6), fin = 1 - a / d.vida;   // frenan por el aire y caen
      ponEsc(fue, i, d.x + d.vx * arr / 1.6, d.y + d.vy * arr / 1.6 - 1.4 * a * a, d.z + d.vz * arr / 1.6, (.75 + .35 * Math.sin(a * 22 + d.f)) * Math.min(1, fin * 1.6)); });
    fue.instanceMatrix.needsUpdate = true;
    for (const f of flashes) { const a = t - f.userData.t0; f.material.opacity = a >= 0 && a < .7 ? .9 * (1 - a / .7) : 0; f.scale.setScalar(9 + a * 22); }
    void dt;
  };
  M.CADA_CUADRO.push(CINE.cuadro);
  const momento = async seg => { while ((performance.now() - T0) / 1000 < seg && !CINE.saltar && S) await espera(60); };
  cara('feliz'); decir(TXT.logramos, { ms: 3000 });
  await momento(1.2); if (!CINE.saltar) SON.sfx('racha');
  await momento(T_ESTALLA); if (!CINE.saltar) SON.sfx('estallido', { vol: 1.2 });
  await momento(6.4); ban.classList.remove('ver');
  // «…¡El equilibrio está en nuestras manos!»: se espera a que Maat termine la frase
  let fluyo = CINE.saltar; if (!CINE.saltar) decir(TXT.fluir, { ms: 4800 }).then(() => { fluyo = true; });
  await momento(10.5); if (!CINE.saltar) SON.sfx('aplausos');
  while (!fluyo && !CINE.saltar && S) await espera(60); callar();
  await momento(12.5);
  const finC = document.createElement('div'); finC.id = 'finCine';
  finC.innerHTML = `<div class="t">SepaR<span class="r3">3</span>a</div><div class="l">El equilibrio está en nuestras manos.</div><div class="s">Cada residuo bien separado es una nueva oportunidad.</div>`;
  document.body.appendChild(finC); requestAnimationFrame(() => finC.classList.add('ver'));
  await momento(23); if (CINE.saltar) { CINE.adelanto = 30; await espera(700); }
  callar(); finC.classList.remove('ver'); await espera(500);
  CINE.adelanto = 0;
  if (B) for (const p of B.piezas) p.o.scale.setScalar(1);   // el barrio queda transformado detrás de los resultados
  quitarCine(true); mirar({ target: [-4, 3.5, -4], tam: (vf.tam || 23.8) * 1.85, zoom: 1 }); giroLobby = true;
}

/* Diagnóstico: el podio, cómo le fue al grupo en cada tema (con datos reales de la partida), los 3 tropiezos que más
   pesaron (agrupados por tipo, sin regaños) y una acción para la vida real. */
const TROPIEZOS = {
  pel: { tipo: 'Error crítico', t: 'No reconocimos un residuo peligroso', w: 'Pilas, medicamentos, bombillos, cuchillas y aceite usado no van con lo ordinario ni con lo aprovechable: van al punto posconsumo.' },
  sucio: { tipo: 'Error recurrente', t: 'Olvidamos vaciar o lavar antes de separar', w: 'Un envase con líquido o con comida contamina toda la bolsa blanca: primero se vacía o se lava, y ahí sí a su caneca.' },
  flojo: { tipo: 'Error recurrente', t: 'Confundimos un residuo sucio con uno no aprovechable', w: 'Sucio no es negra: lo aprovechable se lava, se escurre y va a la blanca, donde sí se recupera.' },
  mal: { tipo: 'Error recurrente', t: 'Nos equivocamos de caneca', w: 'Blanca: aprovechables limpios y secos. Verde: orgánicos. Negra: lo que no se puede aprovechar.' },
  momento: { tipo: 'Decisión', t: 'Tomamos una decisión menos sostenible', w: '' },
  pregunta: { tipo: 'Conocimiento', t: 'Una pregunta se nos escapó', w: '' },
};
const HABITOS = ['Lavar y escurrir los envases antes de la bolsa blanca', 'Llevar mi termo, mi taza y mi bolsa', 'Llevar pilas y medicamentos al punto posconsumo', 'Comprar con menos empaque'];
function resultados(r, top, empate) {
  SON.ambiente('cierre');
  const C = S.cat, max = Math.max(top, 10);
  // cada tema es una ficha: porcentaje grande, el tema, la barra y cuántos de cuántos
  const barra = (nom, ico, [ok, n]) => { const p = n ? Math.round(ok / n * 100) : null, cls = p == null ? '' : p >= 80 ? 'alto' : p >= 50 ? 'medio' : 'bajo';
    return `<div class="dg ${cls}"><div class="dg-n"><b>${p == null ? '—' : p + '<span>%</span>'}</b><em>${ico}</em></div><span class="dg-t">${nom}</span><div class="dg-b"><i data-w="${p ?? 0}" class="${cls}"></i></div><small>${n ? `${ok} de ${n}` : 'No salió en esta partida'}</small></div>`; };
  // agrupar los errores
  const G = {};
  for (const f of S.fallos) {
    let k, ej = '';
    if (f.id) { const d = D.residuos[f.id] || {}; k = f.caso === 'sucio' ? 'sucio' : f.caso === 'flojo' ? 'flojo' : (d.b === 'especial' || f.resp === 'especial') ? 'pel' : 'mal'; ej = d.n || ''; }
    else if (f.momento) { k = 'momento'; ej = f.momento.t; }
    else { k = 'pregunta'; ej = f.pregunta.q; }
    const g = G[k] || (G[k] = { k, n: 0, ej: [], w: f.momento?.w || f.pregunta?.w || '' }); g.n++; if (ej && !g.ej.includes(ej)) g.ej.push(ej);
  }
  const tropiezos = Object.values(G).sort((a, b) => (b.n * (b.k === 'pel' ? 2 : 1)) - (a.n * (a.k === 'pel' ? 2 : 1))).slice(0, 3).map((g, i) => { const T = TROPIEZOS[g.k];
    return `<li class="${g.k === 'pel' ? 'critico' : ''}"><span class="num">${i + 1}</span><div><em>${T.tipo} · ${g.n} ${g.n === 1 ? 'vez' : 'veces'}</em><b>${T.t}</b><p>${esc(T.w || g.w)}</p>${g.ej.length && g.k !== 'momento' && g.k !== 'pregunta' ? `<small>Ej.: ${g.ej.slice(0, 3).map(esc).join(', ')}</small>` : ''}</div></li>`; }).join('');
  const pctBien = S.total ? Math.round(S.bien / S.total * 100) : 0;
  abrirModal(`<div class="fin-top">
      <section class="fin-caja fin-podio"><span class="ob">El equilibrio también se aprende</span><h2>${S.T === 1 ? `${top} puntos` : empate ? '¡Empate!' : `🏆 Gana <span style="color:${r[0].c}">${esc(r[0].n)}</span>`}</h2>
        <div class="podio">${r.map((e, i) => `<div class="prow" style="--c:${e.c}"><span>${esc(e.n)}<small>${S.T > 1 ? (i === 0 && !empate ? 'Equipo ganador' : 'Equipo retador') : ''}</small></span><span class="track"><b data-w="${e.pts / max * 100}"></b></span><span class="p">${e.pts}</span></div>`).join('')}</div>
        <div class="fin-kpi" style="--p:${pctBien}"><span class="anillo"><b>${pctBien}<small>%</small></b></span><span><b>${S.bien} de ${S.total}</b> bien a la primera</span></div></section>
      <section class="fin-caja diag"><h3>¿Qué tan buenos somos separando?</h3><div class="dg-grid">${barra('Separación por canecas', '🗑️', C.sep)}${barra('Preparación: vaciar y lavar', '🧼', C.prep)}${barra('Residuos peligrosos', '🔋', C.pel)}${barra('Decisiones de las 3R', '♻️', C.r3)}</div></section>
    </div>
    <section class="fin-medio"><h3>${tropiezos ? 'Estos fueron nuestros tropiezos' : '¡Sin tropiezos!'}</h3>
      ${tropiezos ? `<ol class="tropiezos">${tropiezos}</ol>` : '<p class="sin">Todos los residuos llegaron a su caneca y todas las decisiones fueron sostenibles. ¡Edificio separador experto!</p>'}</section>
    <section class="fin-habito"><p class="frase">El planeta no necesita héroes que lo salven en un juego. <b>Necesita personas que cambien sus hábitos cuando el juego termina.</b></p>
      <div class="fh-der"><h3>¿Qué hábito vas a cambiar desde hoy?</h3><div class="habitos">${HABITOS.map(h => `<button class="hab">${h}</button>`).join('')}</div></div></section>
    <div class="btns"><button class="btn" id="bVolver">Volver al inicio</button><button class="btn pri" id="bOtra">Jugar otra vez</button></div>`, { ancho: true });
  document.body.classList.add('resultados');   // sin la barra de arriba: el puntaje ya está aquí y la ventana usa todo el alto
  $('modal').classList.add('final'); $('capa').classList.add('ancha');   // la ventana se corre a la derecha: Maat y su globo quedan a la izquierda
  requestAnimationFrame(() => requestAnimationFrame(() => $('modal').querySelectorAll('.prow b, .dg-b i').forEach(b => b.style.width = b.dataset.w + '%')));
  $('modal').querySelectorAll('.hab').forEach(b => b.onclick = () => { SON.sfx('acierto'); b.classList.toggle('si'); });
  $('bVolver').onclick = () => { SON.sfx('boton'); irAlInicio(); };
  $('bOtra').onclick = () => { SON.sfx('boton'); const c = S.cfg; cerrarModal(); jugar(c); };
  cara(tropiezos ? 'normal' : 'feliz'); setTimeout(() => decir(tropiezos ? TXT.aprender : TXT.gracias, { ms: 9000 }), 900);
}
function confeti() {
  const cv = $('confeti'), g = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#5c8f33', '#c3c9cf', '#1a9fd9', '#3c3f97', '#d42a1c', '#a9e07a'];
  const P = Array.from({ length: 170 }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .6, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6.28, c: cols[Math.floor(Math.random() * cols.length)], s: 6 + Math.random() * 8 }));
  const t0 = performance.now();
  (function paso(t) { g.clearRect(0, 0, cv.width, cv.height); P.forEach(p => { p.x += p.vx; p.y += p.vy; p.r += .1; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); });
    if (t - t0 < 5500) requestAnimationFrame(paso); else g.clearRect(0, 0, cv.width, cv.height); })(t0);
}
function letrero(hora, tit, sub) { $('lHora').textContent = hora; $('lTit').textContent = tit; $('lSub').textContent = sub || ''; $('letrero').classList.add('ver'); }
function ocultarLetrero() { $('letrero').classList.remove('ver'); }

/* ============ teclado y botones ============ */
document.querySelectorAll('#bolsas .prep').forEach(b => b.onclick = () => preparar(b.dataset.p));
document.querySelectorAll('#bolsas .bolsa').forEach(b => { b.onclick = () => elegirCaneca(b.dataset.k); b.onmouseenter = () => PISO?.sel && PISO.punto.resaltar(b.dataset.k); b.onmouseleave = () => PISO?.punto.resaltar(null); });
addEventListener('keydown', e => {
  if (e.target.matches && e.target.matches('input, textarea')) return;
  const n = +e.key;
  if (n >= 1 && n <= 4 && PISO?.sel && !$('capa').classList.contains('ver')) elegirCaneca(ORDEN[n - 1]);
  if (PISO?.sel && /^[vV]$/.test(e.key)) preparar('vaciar');
  if (PISO?.sel && /^[lL]$/.test(e.key)) preparar('lavar');
  if (e.key === 'Enter') { const b = $('mSeguir') || $('globo').querySelector('.acc button'); if (b) { e.preventDefault(); b.click(); } }
});
$('bVoz').onclick = () => { VOZ.on = !VOZ.on; try { localStorage.setItem('formaate-separa-voz', VOZ.on ? '1' : '0'); } catch (e) {} if (!VOZ.on) pararVoz(); pintarVozBtn(); };
pintarVozBtn();
$('bSonido').onclick = () => { SON.iniciarSonido(); SON.silencio(!SON.estaSilenciado()); $('bSonido').textContent = SON.estaSilenciado() ? '🔇' : '🔊'; };
$('bLobby').onclick = async () => { const i = await decir(TXT.salir, { expr: 'sorpresa', acciones: [{ t: 'Sí, volver' }, { t: 'Seguir jugando', sec: true }] }); if (i === 0) { quitarResiduos(); irAlInicio(); } };
addEventListener('pointerdown', () => SON.iniciarSonido(), { once: true });

/* ============ carga por etapas ============ */
const T0 = performance.now(), MARCAS = [];
const marca = n => { MARCAS.push([n, Math.round(performance.now() - T0)]); window.SEPARA_CARGA = MARCAS; };
async function cargar() {
  try {
    CARGA.paso('Contenido del día', 18);
    D = await fetch('contenido.json?v=ddf7733-202611300949', { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    cargarVoz();   // la voz de Maat se baja aparte: si no hay audios, habla solo con el globo
    var perfilP = import('../../comun/perfil.js').then(P => { PERFIL = P; }).catch(() => {});
    import('./sonido.js').then(m => { SON = { ...SON, ...m }; try { SON.ambiente('menu'); } catch (e) {} /* la música del inicio suena desde la carga */ try { $('bSonido').textContent = SON.estaSilenciado() ? '🔇' : '🔊'; } catch (e) {} }).catch(e => console.warn('sin sonido', e));
    await window.LETRAS;
    marca('contenido y letras'); CARGA.paso('Construyendo el edificio', 40);
    // Maat se descarga (5,6 MB) mientras se arma el edificio
    const maatP = import('../../maatilda.js').then(({ crearMaatilda }) => { const m = crearMaatilda({ canvas: $('maaLienzo'), base: '../', fondo: null, encuadre: 'hada', exposicion: 1.4 }); return Promise.race([m.listo.then(() => m), espera(40000).then(() => { throw new Error('Maat tardó demasiado'); })]); });
    maatP.catch(() => {});
    ED = await armarEdificio(K, { escena: ESCENA, base: '../amb/' });
    for (const f of ED.animar) M.CADA_CUADRO.push(dt => f(dt, performance.now() / 1000));
    marca('edificio'); CARGA.paso('Llamando a Maat', 58);
    try { MAAT = await maatP; ajustarMaat(); if (document.body.classList.contains('saluda')) MAAT.lado(-1); } catch (e) { console.warn('Maat no cargó', e); $('maa').style.display = 'none'; }
    // residuos: se arman todos una vez para que materiales y texturas queden listos
    marca('Maat'); CARGA.paso('Preparando los residuos', 70);
    const ids = Object.keys(D.residuos), tmp = new THREE.Group(); tmp.position.set(0, -40, 0); ESCENA.add(tmp);
    for (let i = 0; i < ids.length; i++) { const o = RES.modelo(ids[i], K); o.position.set((i % 8) * .5, 0, Math.floor(i / 8) * .5); tmp.add(o); CARGA.medio(70, 84, (i + 1) / ids.length); if (i % 4 === 3) await espera(0); }
    const pt = RES.punto(K); pt.grupo.position.set(-3, 0, 0); tmp.add(pt.grupo);
    marca('residuos'); CARGA.paso('Materiales, luces y sombras', 96);
    for (const p of ED.pisos) { if (p.sala) p.sala.grupo.visible = true; if (p.fachada) p.fachada.visible = true; }
    const BAR = ED.exterior?.barrio; if (BAR) { BAR.grupo.visible = true; for (const p of BAR.piezas) p.o.scale.setScalar(1); }   // el barrio del final también se compila aquí
    await M.precalentar();
    if (BAR) { BAR.grupo.visible = false; for (const p of BAR.piezas) p.o.scale.setScalar(1e-4); }
    marca('precalentar'); ESCENA.remove(tmp);
    M.arrancar();
    irAlInicio();
    if (FOTO) return modoFoto();
    CARGA.fin();
    // ?seguir (botón «Seguir» del portal): retoma la clase guardada en el piso siguiente, con los mismos equipos y puntos
    if (/[?&]seguir\b/.test(location.search)) {
      await perfilP; const g = PERFIL && PERFIL.progreso('separa'), sg = g && !g.terminado && g.sigue;
      history.replaceState(null, '', location.pathname);
      if (sg && sg.nombres && sg.nombres.length) { SON.iniciarSonido(); await espera(600); jugar({ ...sg, seguir: true }); }
    }
  } catch (e) { console.error(e); CARGA.error('Algo falló al abrir el juego: ' + (e.message || e) + '. Vuelve a abrir la página; si sigue, revisa la conexión a internet.'); }
}
addEventListener('separa-entra', () => { ajustarMaat(); }, { once: true });

/* ?foto=inicio|casa|oficina|cafeteria: deja la vista lista para una foto (jueces y portada) */
async function modoFoto() {
  CARGA.fin(); await espera(900);
  if (/^guia\d$/.test(FOTO)) {   // foto de un paso de la explicación (guia1 a guia5)
    const n = +FOTO.slice(4); jugar({ nombres: ['Equipo Azul', 'Equipo Verde'], turno: 90 });
    for (let i = 1; i <= n; i++) { while (!$('gAcc').querySelector('button') || !$('guia').classList.contains('ver')) await espera(100); await espera(i === n ? 1600 : 300); if (i < n) $('gAcc').querySelector('button').click(); await espera(400); }
    window.FOTO_LISTA = true; return;
  }
  if (FOTO !== 'inicio' && FOTO !== 'portada') {
    window.SEPARA_AUTO = true; window.SEPARA_PAUSA = true;   // sin explicaciones que esperen clic y con el reloj quieto
    jugar({ nombres: ['Equipo Azul', 'Equipo Verde'], turno: 90, desde: FOTO });
    while (!PISO || PISO.p.id !== FOTO || !PISO.jugando) await espera(100);
    await espera(1800); if (new URLSearchParams(location.search).has('globo')) decir('Ojo: <strong>Vaso de yogur con restos</strong> va en la <strong>bolsa blanca</strong>, pero primero se lava. Sucio no es negra.', { ms: 60000 }); else callar(); ocultarLetrero();
  } else { await espera(1500); }
  if (FOTO === 'portada') { document.body.classList.add('portada'); giroLobby = false; M.VISTA.edificio.az = Math.PI / 4; mirar(ED.camara(-1)); await espera(1500); }
  window.FOTO_LISTA = true;
}

/* acceso de prueba (solo lectura y acciones del jugador) para la prueba automática */
/* para probar el cierre sin jugar la clase: SEPARA.probarCierre() (datos de ejemplo) */
function probarCierre(conCine = true) {
  document.body.classList.remove('inicio', 'armando', 'saluda');
  S = { cfg: { nombres: ['Equipo Azul', 'Equipo Verde'], turno: 30, rondas: 1 }, T: 2, turnoSeg: 30, rondas: 1, activo: 0, explicado: true, total: 40, bien: 31, preg: [],
    cat: { sep: [27, 32], prep: [5, 9], pel: [2, 4], r3: [5, 6] },
    fallos: [{ id: 'yogur', resp: 'blanco', caso: 'sucio' }, { id: 'kumis', resp: 'blanco', caso: 'sucio' }, { id: 'pilas', resp: 'negro', caso: 'mal' }, { id: 'pet', resp: 'negro', caso: 'flojo' }, { id: 'jugo', resp: 'blanco', caso: 'sucio' }],
    equipos: [{ n: 'Equipo Azul', c: EQUIPOS[0].c, pts: 248, racha: 0 }, { n: 'Equipo Verde', c: EQUIPOS[1].c, pts: 211, racha: 0 }] };
  pintarTablero(); cierre(conCine);
}
/* ============ modo revisión (?revisar o Mayús + R): saltar a una escena y tomar notas ============
   Para revisar el juego sin recorrerlo todo. Las notas guardan la escena exacta (piso, turno, lo que dice Maat, la ventana
   abierta) y se quedan en este navegador; «Copiar todas» las deja listas para pegar en el chat. */
const REV = { clave: 'formaate-separa-notas' };
const notas = () => { try { return JSON.parse(localStorage.getItem(REV.clave) || '[]'); } catch (e) { return []; } };
const guardarNotas = l => { try { localStorage.setItem(REV.clave, JSON.stringify(l)); } catch (e) {} };
function escenaActual() {
  const b = document.body.classList, partes = [];
  if (b.contains('inicio')) partes.push(b.contains('armando') ? 'Inicio · armando la clase' : 'Inicio');
  else if (b.contains('cine')) partes.push('Final · cinemática');
  else if ($('modal').classList.contains('final') && $('capa').classList.contains('ver')) partes.push('Final · resultados');
  else if (PISO) { partes.push(`Piso ${PISO.p.n} · ${PISO.p.titulo}`); if (S) partes.push(`turno ${PISO.turnoN || 0} de ${S.rondas * S.T}${PISO.jugando ? ' (jugando)' : ''}`); if (PISO.sel) partes.push(`residuo elegido: ${PISO.sel.datos.n}`); }
  else if (S) partes.push('Clase en curso');
  if (b.contains('explica')) partes.push('explicación de Maat: ' + ($('guia').querySelector('.g-tit')?.textContent || ''));
  if ($('capa').classList.contains('ver') && !$('modal').classList.contains('final')) partes.push('ventana: ' + ($('modal').querySelector('.ob, h2')?.textContent || '').slice(0, 60));
  if ($('globo').classList.contains('ver')) partes.push(`Maat dice: «${$('gTxt').textContent.slice(0, 90)}»`);
  const v = VOZ.historial?.[0]; if (v && Date.now() - v.h < 15000) partes.push(`voz #${v.n ?? '?'}`);
  return partes.join(' · ');
}
async function irEscena(q) {
  const nE = Math.min(4, Math.max(1, +new URLSearchParams(location.search).get('equipos') || 2));   // ?equipos=4 para revisar con 4 equipos
  const base = { nombres: EQUIPOS.slice(0, nE).map(e => e.n), turno: 60, rondas: 1 };
  quitarCine(); cerrarModal(); callar();
  if (S || PISO) { irAlInicio(); await espera(500); }
  if (q === 'inicio') { if (!S && !document.body.classList.contains('inicio')) irAlInicio(); return; }
  SON.iniciarSonido();
  if (q === 'explicacion') return jugar({ ...base });
  if (q === 'final') return probarCierre(true);
  if (q === 'resultados') return probarCierre(false);
  jugar({ ...base, desde: q, seguir: true });   // seguir: sin la explicación inicial
}
function panelRevision() {
  if ($('revision')) { $('revision').classList.toggle('ver'); return; }
  const P = document.createElement('div'); P.id = 'revision'; P.className = 'ver';
  P.innerHTML = `<div class="rv-cab"><b>Modo revisión</b><button class="rv-x" title="Ocultar (Mayús + R)">✕</button></div>
    <div class="rv-t">Ir a</div>
    <div class="rv-ir">${[['inicio', 'Inicio'], ['explicacion', 'Explicación'], ['casa', 'Casa'], ['oficina', 'Oficina'], ['cafeteria', 'Cafetería'], ['pregunta', 'Pregunta Maat'], ['final', 'Final (cinemática)'], ['resultados', 'Resultados']].map(([q, t]) => `<button data-q="${q}">${t}</button>`).join('')}</div>
    <div class="rv-t">Nota sobre lo que estás viendo</div>
    <div class="rv-esc" id="rvEsc"></div>
    <textarea id="rvTxt" placeholder="Qué mejorar aquí… (Ctrl/⌘ + Enter guarda)"></textarea>
    <div class="rv-bot"><button class="pri" id="rvGuardar">Guardar nota</button><button id="rvCopiar">Copiar todas</button><button id="rvBajar">Descargar</button></div>
    <div class="rv-t">Notas <span id="rvN"></span></div><ol id="rvLista"></ol>`;
  document.body.appendChild(P);
  const pintar = () => { const l = notas(); $('rvN').textContent = l.length ? `(${l.length})` : '';
    $('rvLista').innerHTML = l.map((n, i) => `<li><small>${esc(n.escena)}</small>${esc(n.texto)}<button data-i="${i}" title="Borrar">✕</button></li>`).join('');
    $('rvLista').querySelectorAll('button').forEach(b => b.onclick = () => { const x = notas(); x.splice(+b.dataset.i, 1); guardarNotas(x); pintar(); }); };
  const md = () => notas().map((n, i) => `${i + 1}. **${n.escena}**\n   ${n.texto}`).join('\n');
  let escFija = '';
  const verEsc = () => { if (document.activeElement !== $('rvTxt')) escFija = escenaActual(); $('rvEsc').textContent = escFija || '—'; };
  setInterval(verEsc, 700); verEsc();
  $('rvTxt').addEventListener('focus', () => { escFija = escenaActual(); $('rvEsc').textContent = escFija; });   // la escena se congela al empezar a escribir
  const guardar = () => { const t = $('rvTxt').value.trim(); if (!t) return; const l = notas(); l.push({ texto: t, escena: escFija || escenaActual(), h: new Date().toISOString() }); guardarNotas(l); $('rvTxt').value = ''; $('rvTxt').blur(); pintar(); };
  $('rvGuardar').onclick = guardar;
  $('rvTxt').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) guardar(); });
  $('rvCopiar').onclick = async () => { try { await navigator.clipboard.writeText(md()); $('rvCopiar').textContent = '¡Copiadas!'; } catch (e) { $('rvCopiar').textContent = 'No se pudo'; } setTimeout(() => $('rvCopiar').textContent = 'Copiar todas', 1600); };
  $('rvBajar').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`# Notas de SepaR³a\n\n${md()}\n`], { type: 'text/markdown' })); a.download = 'notas-separa.md'; a.click(); };
  P.querySelectorAll('.rv-ir button').forEach(b => b.onclick = () => irEscena(b.dataset.q));
  P.querySelector('.rv-x').onclick = () => P.classList.remove('ver');
  pintar();
}
addEventListener('keydown', e => { if (e.shiftKey && (e.key === 'R' || e.key === 'r') && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) panelRevision(); });
if (/[?&]revisar\b/.test(location.search)) setTimeout(panelRevision, 0);
window.SEPARA = { get S() { return S; }, irEscena, probarCierre, get MAAT() { return MAAT; }, get PISO() { return PISO; }, elegirResiduo, elegirCaneca, preparar, D: () => D, frasesVoz, VOZ, ESCENA: () => ESCENA };
if (/[?&]auto\b/.test(location.search)) import('./prueba-auto.js');
cargar();

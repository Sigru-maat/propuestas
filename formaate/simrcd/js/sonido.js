/* Sonido del simulador, hecho en el navegador con Web Audio (y las voces del sistema): sin archivos, sin servicios.
   Cadena: fuentes → canal (música, efectos, voces) → maestro → compresor → parlantes; cada canal manda un poco a una
   reverberación (ConvolverNode con un impulso generado aquí), para que nada suene seco ni de 8 bits.

   API
     iniciarSonido()            el AudioContext nace con el primer gesto del jugador (clic, toque o tecla)
     sfx(nombre, {x, z, vol})   un golpe; con posición, baja con la distancia al centro de la vista de la obra
     motor(V)                   motor continuo del vehículo V (se llama cada cuadro; se apaga solo si V sale de escena)
     ambiente(escena)           fondo en bucle con fundido: 'oficina', 'obra', 'lobby', 'cierre' (remate) o null
     murmullo(persona, texto)   «simlish» (al estilo The Sims) con una voz del sistema en español según el género; hasta ~2,5 s
     vozDe(persona) · vocesSimlish() · frase(persona, texto)   qué voz, tono y frase le tocan (para la página de prueba)
     volumen(canal, v) · obtVolumen(canal) · silencio(bool) · estaSilenciado()
     pasoSonido(dt)             oficios (martillo, pala) y cambio de escena automático; lo llama animarVehiculos
     diagnostico()              cuántos nodos y motores hay vivos (para revisar fugas)
   Si el navegador no tiene Web Audio (o la prueba automática corre sin ventana), todo queda en silencio y nada falla.
   Los murmullos usan la Web Speech API (speechSynthesis), no Web Audio; sin voces en español quedan en silencio. */
import { AGENTES, R } from './sim.js';

let MOT = null;   // motor.js (VISTA y escena activa); se carga perezoso para que la página de prueba no arme el 3D
try { if (typeof document !== 'undefined' && document.getElementById('lienzo')) import('./motor.js').then(m => { MOT = m; }).catch(() => {}); } catch (e) {}

const CLAVE = 'formaate-sonido';
const CFG = { musica: .55, efectos: .8, voces: .75, silencio: false };
try { const g = JSON.parse(localStorage.getItem(CLAVE) || '{}'); for (const k of Object.keys(CFG)) if (typeof g[k] === typeof CFG[k]) CFG[k] = g[k]; } catch (e) {}
function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(CFG)); } catch (e) {} }

const A = { ctx: null, maestro: null, comp: null, rev: null, bus: {}, envio: {}, ruido: null, rosa: null, impulso: null };
const DIAG = { nodos: 0, golpes: 0, fallas: 0, ultimaFalla: null, cuenta: {} };
/* el sonido nunca rompe el juego: los errores se cuentan aquí (ver diagnostico()) y no suben */
function falla(e) { DIAG.fallas++; DIAG.ultimaFalla = String(e && e.stack || e).slice(0, 300); }
const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
const ahora = () => A.ctx ? A.ctx.currentTime : 0;
const listo = () => !!(A.ctx && A.ctx.state === 'running');
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const azar = (a, b) => a + Math.random() * (b - a);
const elegir = l => l[Math.floor(Math.random() * l.length)];

/* ---------- arranque ---------- */
let escuchando = false, ambientePedido = null;
export function iniciarSonido() {
  try {
    if (!AC || typeof document === 'undefined') return;
    if (!escuchando) {
      escuchando = true;
      const gesto = () => { crear(); if (A.ctx && A.ctx.state !== 'running' && !CFG.silencio) A.ctx.resume().catch(() => {}); };
      for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, gesto, { capture: true, passive: true });
      document.addEventListener('visibilitychange', () => { try { if (!A.ctx) return; if (document.hidden) { A.ctx.suspend(); callar(); } else if (!CFG.silencio) A.ctx.resume(); } catch (e) {} });
    }
    if (navigator.userActivation?.isActive) crear();
  } catch (e) {}
}
function crear() {
  if (A.ctx || !AC) return;
  try {
    const c = new AC({ latencyHint: 'interactive' }); A.ctx = c;
    A.comp = c.createDynamicsCompressor(); A.comp.threshold.value = -16; A.comp.knee.value = 14; A.comp.ratio.value = 3.2; A.comp.attack.value = .004; A.comp.release.value = .25;
    A.maestro = c.createGain(); A.maestro.gain.value = CFG.silencio ? 0 : .9;
    A.maestro.connect(A.comp); A.comp.connect(c.destination);
    // ruido blanco (2 s) y rosa (para lluvia de ciudad y aire)
    const n = c.sampleRate * 2, bl = c.createBuffer(1, n, c.sampleRate), d = bl.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; A.ruido = bl;
    const rs = c.createBuffer(1, n, c.sampleRate), p = rs.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; p[i] = (b0 + b1 + b2 + w * .1848) * .18; }
    A.rosa = rs;
    // reverberación: impulso estéreo de ruido con caída exponencial, más oscuro al final (sala mediana)
    const L = Math.floor(c.sampleRate * 2.1), imp = c.createBuffer(2, L, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const q = imp.getChannelData(ch); let lp = 0; for (let i = 0; i < L; i++) { const t = i / L, k = .55 - .45 * t; lp = lp * k + (Math.random() * 2 - 1) * (1 - k); q[i] = lp * Math.pow(1 - t, 3.2) * (i < c.sampleRate * .012 ? i / (c.sampleRate * .012) : 1); } }
    A.rev = c.createConvolver(); A.rev.buffer = imp; const rg = c.createGain(); rg.gain.value = .9; A.rev.connect(rg); rg.connect(A.maestro);
    for (const [k, envio] of [['musica', .32], ['efectos', .16], ['voces', .12]]) {
      const b = c.createGain(); b.gain.value = CFG[k]; b.connect(A.maestro); A.bus[k] = b;
      const e = c.createGain(); e.gain.value = envio; b.connect(e); e.connect(A.rev); A.envio[k] = e;
    }
    setInterval(barrerMotores, 300);
    if (ambientePedido) { const a = ambientePedido; ambientePedido = null; ambiente(a); }
  } catch (e) { console.warn('Sonido no disponible', e); A.ctx = null; }
}
iniciarSonido();

/* ---------- volumen ---------- */
export function volumen(canal, v) {
  try { if (!(canal in CFG) || canal === 'silencio') return; CFG[canal] = lim(+v || 0, 0, 1); guardar();
    if (A.bus[canal]) A.bus[canal].gain.setTargetAtTime(CFG[canal], ahora(), .05); } catch (e) {}
}
export const obtVolumen = canal => CFG[canal] ?? 0;
export function silencio(b = true) {
  try { CFG.silencio = !!b; guardar(); if (!A.ctx) return;
    if (CFG.silencio) callar();
    A.maestro.gain.setTargetAtTime(CFG.silencio ? 0 : .9, ahora(), .08);
    if (!CFG.silencio && A.ctx.state !== 'running' && !document.hidden) A.ctx.resume().catch(() => {}); } catch (e) {}
}
export const estaSilenciado = () => CFG.silencio;

/* ---------- piezas: cada nodo que se crea se libera solo al terminar ---------- */
const nodo = x => { DIAG.nodos++; return x; };
function soltar(...ns) { for (const x of ns) { if (!x) continue; try { x.disconnect(); } catch (e) {} DIAG.nodos--; } }
/* salida de un efecto: volumen (con distancia) y paneo; se suelta sola después de «dura» segundos */
function salida(canal, vol, pos, dura) {
  const c = A.ctx, g = nodo(c.createGain()), pn = nodo(c.createStereoPanner());
  const { g: gd, pan } = espacio(pos); g.gain.value = vol * gd; pn.pan.value = pan;
  g.connect(pn); pn.connect(A.bus[canal]);
  setTimeout(() => soltar(g, pn), (dura + .4) * 1000);
  return g;
}
/* tono con envolvente (ataque lineal, caída exponencial) y deslizamiento opcional */
function tono(dest, { t = ahora(), f = 440, f2 = null, tipo = 'sine', dur = .2, a = .005, g = .2, det = 0, desl = null, filtro = null }) {
  const c = A.ctx, o = nodo(c.createOscillator()), e = nodo(c.createGain()); let fl = null;
  o.type = tipo; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det;
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + (desl ?? dur));
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + a + dur);
  if (filtro) { fl = nodo(c.createBiquadFilter()); fl.type = 'lowpass'; fl.frequency.value = filtro; o.connect(fl); fl.connect(e); } else o.connect(e);
  e.connect(dest); o.start(t); o.stop(t + a + dur + .05); DIAG.golpes++;
  o.onended = () => { DIAG.golpes--; soltar(o, e, fl); };
}
/* ruido filtrado con envolvente; el filtro puede barrer de f a f2 */
function ruido(dest, { t = ahora(), dur = .2, a = .004, g = .2, f = 1000, f2 = null, q = 1, tipo = 'bandpass', rosa = false, caida = 'exp' }) {
  const c = A.ctx, s = nodo(c.createBufferSource()), fl = nodo(c.createBiquadFilter()), e = nodo(c.createGain());
  s.buffer = rosa ? A.rosa : A.ruido; s.loop = true; fl.type = tipo; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + dur);
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a);
  if (caida === 'lin') e.gain.linearRampToValueAtTime(0, t + a + dur); else e.gain.exponentialRampToValueAtTime(.0001, t + a + dur);
  s.connect(fl); fl.connect(e); e.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + a + dur + .05); DIAG.golpes++;
  s.onended = () => { DIAG.golpes--; soltar(s, fl, e); };
}
/* nota de piano eléctrico (FM suave, relación 1:1, el brillo cae rápido): cálida, nada de 8 bits */
function rhodes(dest, { t = ahora(), f = 440, dur = 1.6, g = .12 }) {
  const c = A.ctx, car = nodo(c.createOscillator()), mod = nodo(c.createOscillator()), mi = nodo(c.createGain()), e = nodo(c.createGain());
  car.frequency.value = f; mod.frequency.value = f; mi.gain.setValueAtTime(f * 1.4, t); mi.gain.exponentialRampToValueAtTime(f * .08, t + .6);
  mod.connect(mi); mi.connect(car.frequency); car.connect(e); e.connect(dest);
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .006); e.gain.exponentialRampToValueAtTime(g * .35, t + .25); e.gain.exponentialRampToValueAtTime(.0001, t + dur);
  car.start(t); mod.start(t); car.stop(t + dur + .05); mod.stop(t + dur + .05); DIAG.golpes++;
  car.onended = () => { DIAG.golpes--; soltar(car, mod, mi, e); };
}
/* marimba: senoidal con un parcial a 4x que se apaga primero */
function marimba(dest, { t = ahora(), f = 660, g = .14, dur = .7 }) { tono(dest, { t, f, g, dur, a: .003 }); tono(dest, { t, f: f * 3.98, g: g * .25, dur: .09, a: .002 }); tono(dest, { t, f: f * 2, g: g * .1, dur: .25, a: .003 }); }

/* ---------- espacio: distancia al centro de la vista y paneo según la cámara ---------- */
function espacio(pos) {
  if (!pos || pos.x == null || pos.z == null) return { g: 1, pan: 0 };
  const V = MOT?.VISTA?.obra; if (!V) return { g: 1, pan: lim(pos.x / 30, -.8, .8) };
  const dx = pos.x - V.target.x, dz = pos.z - V.target.z, zoom = V.zoom || 1, d = Math.hypot(dx, dz) * zoom;
  let g = 1 / (1 + (d / 16) ** 2);
  if (MOT.estadoMotor && MOT.estadoMotor.activa !== 'obra') g *= .08;   // desde la oficina, la obra apenas se oye
  const der = dx * Math.cos(V.az) - dz * Math.sin(V.az);                 // eje derecho de la pantalla
  return { g, pan: lim(der * zoom / 32, -.85, .85) };
}

/* ---------- efectos de un golpe ---------- */
const ultimo = {};
const EF = {
  clic(o) { tono(o, { f: 1250, f2: 700, dur: .045, g: .16, desl: .04 }); ruido(o, { dur: .012, g: .06, f: 4200, q: 1.5 }); return .1; },
  hover(o) { tono(o, { f: 1900, dur: .05, g: .025, a: .008, filtro: 3000 }); return .1; },
  tarea(o) { const t = ahora(); marimba(o, { t, f: 659.3, g: .13 }); marimba(o, { t: t + .11, f: 987.8, g: .12, dur: .9 }); return 1.2; },
  entregable(o) { const t = ahora();
    ruido(o, { t, dur: .32, a: .05, g: .14, f: 700, f2: 3200, q: .9, caida: 'lin' });     // la hoja vuela
    ruido(o, { t: t + .34, dur: .08, g: .2, f: 260, q: .8, tipo: 'lowpass' });             // cae en la carpeta
    marimba(o, { t: t + .38, f: 784, g: .1 }); marimba(o, { t: t + .5, f: 1174.7, g: .09, dur: 1 }); return 1.6; },
  alerta(o) { const t = ahora();
    for (const [k, f] of [[0, 587.3], [.2, 466.2], [.55, 587.3], [.75, 466.2]]) { tono(o, { t: t + k, f, tipo: 'triangle', g: .13, dur: .3, a: .02, filtro: 2200 }); tono(o, { t: t + k, f: f * 2, g: .03, dur: .2, a: .02 }); }
    ruido(o, { t, dur: .9, a: .2, g: .05, f: 120, tipo: 'lowpass', rosa: true }); return 1.4; },
  correcto(o) { const t = ahora(); [523.3, 659.3, 784, 1046.5].forEach((f, i) => rhodes(o, { t: t + i * .085, f, g: .11, dur: 1.4 })); return 1.8; },
  error(o) { const t = ahora();
    tono(o, { t, f: 311.1, f2: 293.7, tipo: 'sawtooth', g: .09, dur: .32, a: .015, filtro: 900 }); tono(o, { t: t + .24, f: 233.1, f2: 220, tipo: 'sawtooth', g: .1, dur: .55, a: .015, filtro: 700 });
    tono(o, { t, f: 155.6, g: .1, dur: .7, a: .02 }); return 1.1; },
  martillo(o) { const t = ahora(), k = azar(.9, 1.12);
    ruido(o, { t, dur: .025, g: .55, f: 2600 * k, q: 1.4 });                                // el golpe
    tono(o, { t, f: 190 * k, f2: 120, dur: .09, g: .32 });                                  // la madera responde
    tono(o, { t, f: 3150 * k, dur: .16, g: .05 }); tono(o, { t, f: 4720 * k, dur: .11, g: .03 });   // timbre del clavo
    return .4; },
  pala(o) { const t = ahora(); ruido(o, { t, dur: .16, a: .02, g: .22, f: 1700, f2: 900, q: 1.2 }); for (let i = 0; i < 4; i++) ruido(o, { t: t + .05 + i * .03, dur: .03, g: .12, f: azar(600, 1400), q: 3 }); return .4; },
  excavar(o) { const t = ahora(); ruido(o, { t, dur: .5, a: .06, g: .3, f: 380, f2: 180, q: .8 }); ruido(o, { t, dur: .4, a: .03, g: .1, f: 2200, q: 1.5, caida: 'lin' });
    for (let i = 0; i < 6; i++) ruido(o, { t: t + azar(.05, .45), dur: .04, g: .1, f: azar(500, 1500), q: 4 }); return .8; },
  escombro(o) { const t = ahora();
    ruido(o, { t, dur: 1.1, a: .08, g: .45, f: 140, tipo: 'lowpass', rosa: true });         // retumbo en la tolva
    for (let i = 0; i < 18; i++) { const tt = t + Math.pow(Math.random(), 1.6) * 1.1; ruido(o, { t: tt, dur: azar(.02, .07), g: azar(.08, .22), f: azar(350, 2200), q: azar(2, 6) }); }
    for (const f of [212, 331, 497]) tono(o, { t: t + .02, f: f * azar(.97, 1.03), dur: .5, g: .05, a: .004 });   // la lámina de la tolva
    ruido(o, { t: t + .1, dur: 1.5, a: .3, g: .05, f: 900, tipo: 'lowpass', caida: 'lin' });  // polvo que se asienta
    return 2.2; },
  residuo(o) { const t = ahora(); ruido(o, { t, dur: .09, g: .3, f: 300, tipo: 'lowpass' }); ruido(o, { t: t + .01, dur: .14, g: .1, f: 1600, q: 1.2 }); return .4; },
  saco(o) { const t = ahora(); ruido(o, { t, dur: .16, a: .006, g: .38, f: 200, tipo: 'lowpass', rosa: true }); ruido(o, { t, dur: .1, g: .08, f: 900, q: .8 }); return .4; },
  carga(o) { const t = ahora(); ruido(o, { t, dur: .25, g: .4, f: 120, tipo: 'lowpass', rosa: true }); for (const f of [180, 263, 410]) tono(o, { t, f, dur: .35, g: .05 }); return .6; },
  puerta(o) { const t = ahora();
    // chirrido de bisagra: pulsos de fricción a través de una resonancia que se mueve
    const c = A.ctx, s = nodo(c.createOscillator()), bp = nodo(c.createBiquadFilter()), e = nodo(c.createGain());
    s.type = 'sawtooth'; s.frequency.setValueAtTime(38, t); s.frequency.linearRampToValueAtTime(62, t + .25); s.frequency.linearRampToValueAtTime(45, t + .45);
    bp.type = 'bandpass'; bp.Q.value = 9; bp.frequency.setValueAtTime(850, t); bp.frequency.linearRampToValueAtTime(1250, t + .45);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.12, t + .06); e.gain.linearRampToValueAtTime(.08, t + .35); e.gain.linearRampToValueAtTime(0, t + .5);
    s.connect(bp); bp.connect(e); e.connect(o); s.start(t); s.stop(t + .55); DIAG.golpes++; s.onended = () => { DIAG.golpes--; soltar(s, bp, e); };
    ruido(o, { t: t + .55, dur: .14, g: .5, f: 160, tipo: 'lowpass', rosa: true }); tono(o, { t: t + .55, f: 82, f2: 60, dur: .18, g: .25 });
    ruido(o, { t: t + .56, dur: .05, g: .06, f: 2400, q: 2 }); return 1.1; },
  papel(o) { const t = ahora(); for (let i = 0; i < 9; i++) ruido(o, { t: t + i * azar(.025, .045), dur: azar(.02, .05), g: azar(.05, .14), f: azar(2500, 6500), q: azar(.8, 2), tipo: 'bandpass' });
    ruido(o, { t, dur: .3, a: .04, g: .05, f: 3500, tipo: 'highpass', caida: 'lin' }); return .6; },
  reversa(o) { const t = ahora(); for (const k of [0, .5]) { tono(o, { t: t + k, f: 1120, g: .14, dur: .3, a: .01 }); tono(o, { t: t + k, f: 2240, g: .02, dur: .25, a: .01 }); } return 1.1; },
  arranque(o) { const t = ahora(); for (let i = 0; i < 5; i++) ruido(o, { t: t + i * .11, dur: .09, g: .14, f: 220, q: 1.2 }); tono(o, { t: t + .5, f: 45, f2: 30, tipo: 'sawtooth', dur: .5, g: .1, a: .05, filtro: 400 }); return 1.2; },
};
export const EFECTOS = Object.keys(EF);
export function sfx(nombre, { x = null, z = null, vol = 1 } = {}) {
  try {
    if (!listo() || !EF[nombre]) return;
    const t = performance.now(); if (t - (ultimo[nombre] || 0) < (nombre === 'hover' ? 60 : 25)) return; ultimo[nombre] = t;
    if (DIAG.golpes > 120) return;   // nunca más de esto a la vez
    const pos = x != null ? { x, z } : null, { g } = espacio(pos); if (g * vol < .004) return;
    const o = salida('efectos', vol, pos, 3); EF[nombre](o); DIAG.cuenta[nombre] = (DIAG.cuenta[nombre] || 0) + 1;
  } catch (e) { falla(e); }
}

/* ---------- motores ---------- */
const TIPOS = {
  camioneta:   { f0: 27, f1: 88, cut0: 380, cut1: 1500, g: .12, chug: .25, sub: .25, pito: false },
  volqueta:    { f0: 17, f1: 46, cut0: 260, cut1: 900, g: .22, chug: .7, sub: .55, pito: true },
  camion:      { f0: 20, f1: 54, cut0: 300, cut1: 1050, g: .17, chug: .55, sub: .45, pito: true },
  retro:       { f0: 21, f1: 42, cut0: 280, cut1: 950, g: .18, chug: .6, sub: .5, pito: true, extra: 'hidraulico' },
  perforadora: { f0: 20, f1: 50, cut0: 300, cut1: 1000, g: .17, chug: .55, sub: .45, pito: true, extra: 'taladro' },
};
TIPOS.grua = { ...TIPOS.camion, extra: 'hidraulico' };
const ALIAS = { estacas: 'camion' };
const MOTORES = new Map();
function trabajoDe(V, M) {
  if (V._trabajo != null) return V._trabajo;     // la página de prueba lo fija a mano
  const E = V.extras || {}; let s = 0;
  if (E.retro) s = E.retro.giro.rotation.y + E.retro.pluma.rotation.z * 1.3 + E.retro.brazo.rotation.z + E.retro.cuch.rotation.z * .5;
  else if (E.perf) s = E.perf.mastil?.rotation.z * 1 + E.perf.barra.position.y * 2 + E.perf.barra.rotation.y * .3 + (E.perf.piv?.children[0]?.rotation.z || 0);
  else if (E.grua) s = E.grua.giro.rotation.y + E.grua.b2.scale.z + (E.pata1?.position.z || 0);
  const t = performance.now(), dt = Math.max(.016, (t - (M.tT || t)) / 1000), d = Math.abs(s - (M.sT ?? s)) / dt; M.sT = s; M.tT = t;
  M.trab = M.trab * .9 + lim(d / 1.2, 0, 1) * .1;
  if (d > .02) M.trabHasta = t + 900;                           // sigue «trabajando» un momento entre movimientos
  return t < (M.trabHasta || 0) ? Math.max(M.trab, .45) : M.trab * .5;
}
function armarMotor(V, P) {
  const c = A.ctx, t = c.currentTime, n = [];
  const k = x => { n.push(nodo(x)); return x; };
  const sal = k(c.createGain()), pn = k(c.createStereoPanner()); sal.gain.value = 0; sal.connect(pn); pn.connect(A.bus.efectos);
  const eng = k(c.createGain()); eng.gain.value = P.g; eng.connect(sal);
  const lp = k(c.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = P.cut0; lp.Q.value = .9; lp.connect(eng);
  const oA = k(c.createOscillator()); oA.type = 'sawtooth'; oA.frequency.value = P.f0; const gA = k(c.createGain()); gA.gain.value = .5; oA.connect(gA); gA.connect(lp);
  const oB = k(c.createOscillator()); oB.type = 'square'; oB.frequency.value = P.f0 * .5; oB.detune.value = 7; const gB = k(c.createGain()); gB.gain.value = P.sub * .5; oB.connect(gB); gB.connect(lp);
  // golpeteo del diésel: ruido grave modulado al ritmo de las explosiones
  const rz = k(c.createBufferSource()); rz.buffer = A.rosa; rz.loop = true; const bp = k(c.createBiquadFilter()); bp.type = 'bandpass'; bp.frequency.value = 220; bp.Q.value = .8;
  const am = k(c.createGain()); am.gain.value = P.chug * .6; const lfo = k(c.createOscillator()); lfo.frequency.value = P.f0; const lg = k(c.createGain()); lg.gain.value = P.chug * .6;
  rz.connect(bp); bp.connect(am); am.connect(lp); lfo.connect(lg); lg.connect(am.gain);
  const M = { V, P, n, sal, pn, eng, lp, oA, oB, lfo, bp, fuentes: [oA, oB, rz, lfo], visto: performance.now(), quieto: 0, trab: 0, proxPito: 0 };
  // hidráulico de la retro o taladro de la perforadora
  if (P.extra) {
    const hg = k(c.createGain()); hg.gain.value = 0; hg.connect(sal); M.hg = hg;
    const hz = k(c.createBufferSource()); hz.buffer = A.ruido; hz.loop = true; const hb = k(c.createBiquadFilter()); hb.type = 'bandpass';
    const ho = k(c.createOscillator()), hog = k(c.createGain());
    if (P.extra === 'hidraulico') { hb.frequency.value = 1500; hb.Q.value = 3; ho.type = 'sine'; ho.frequency.value = 540; hog.gain.value = .12; }
    else { hb.frequency.value = 420; hb.Q.value = 1.4; ho.type = 'sawtooth'; ho.frequency.value = 96; hog.gain.value = .08;
      const tr = k(c.createOscillator()), trg = k(c.createGain()), am2 = k(c.createGain()); tr.frequency.value = 13; trg.gain.value = .35; am2.gain.value = .65;
      tr.connect(trg); trg.connect(am2.gain); hz.connect(hb); hb.connect(am2); am2.connect(hg); M.fuentes.push(tr); }
    if (P.extra === 'hidraulico') { hz.connect(hb); hb.connect(hg); }
    const hlp = k(c.createBiquadFilter()); hlp.type = 'lowpass'; hlp.frequency.value = 1800; ho.connect(hlp); hlp.connect(hog); hog.connect(hg);
    M.ho = ho; M.fuentes.push(hz, ho);
  }
  // pito de reversa
  if (P.pito) { const bg = k(c.createGain()); bg.gain.value = 0; bg.connect(pn); const b1 = k(c.createOscillator()); b1.frequency.value = 1120; const b2 = k(c.createOscillator()); b2.frequency.value = 2240; const b2g = k(c.createGain()); b2g.gain.value = .12;
    b1.connect(bg); b2.connect(b2g); b2g.connect(bg); M.bg = bg; M.fuentes.push(b1, b2); }
  for (const s of M.fuentes) s.start(t, s.buffer ? Math.random() * 1.5 : 0);
  sal.gain.setTargetAtTime(1, t, .25);
  return M;
}
function apagarMotor(V, M, rapido = false) {
  MOTORES.delete(V);
  try { const t = ahora(), tau = rapido ? .05 : .25; M.sal.gain.cancelScheduledValues(t); M.sal.gain.setTargetAtTime(0, t, tau);
    for (const s of M.fuentes) s.stop(t + tau * 6); setTimeout(() => soltar(...M.n), tau * 6000 + 300); } catch (e) { falla(e); }
}
function barrerMotores() {
  try { if (typeof document !== 'undefined' && document.hidden) return; const t = performance.now();
    for (const [V, M] of MOTORES) if (!V.raiz?.parent || t - M.visto > 1200) apagarMotor(V, M); } catch (e) { falla(e); }
}
export function motor(V) {
  try {
    if (!V || !listo()) return;
    const P = TIPOS[V.tipo] || TIPOS[ALIAS[V.tipo]]; if (!P) return;   // carros y taxis del tráfico: son parte del ambiente
    let M = MOTORES.get(V); const t = performance.now();
    if (V.oculto || !V.raiz?.parent) { if (M) apagarMotor(V, M); return; }
    const vel = Math.abs(V._din?.v ?? V.vel ?? 0), trab = P.extra || V._trabajo != null ? trabajoDe(V, M || V._sndM || (V._sndM = { trab: 0 })) : 0;
    // apagado: arranca de nuevo cuando se mueve o trabaja
    if (!M) { if (V._sndApagado && vel < .15 && trab < .2) return; if (V._sndApagado) sfx('arranque', { x: V.x, z: V.z, vol: .8 }); V._sndApagado = false; M = armarMotor(V, P); MOTORES.set(V, M); if (V._sndM) { M.trab = V._sndM.trab; M.sT = V._sndM.sT; M.tT = V._sndM.tT; M.trabHasta = V._sndM.trabHasta; } V._sndM = M; }
    const dtR = Math.min(.25, (t - M.visto) / 1000); M.visto = t;
    // quieto y sin trabajar mucho rato: el operador lo apaga
    M.quieto = vel < .1 && trab < .1 ? M.quieto + dtR : 0;
    if (M.quieto > 9) { V._sndApagado = true; apagarMotor(V, M); return; }
    if (t - (M.ultAct || 0) < 45) return; M.ultAct = t;     // los parámetros se mueven ~20 veces por segundo
    const c = A.ctx, ct = c.currentTime, acel = Math.max(0, V._din?.a ?? 0);
    const rpm = lim(vel / 7 * .8 + lim(acel / 2, 0, 1) * .25 + trab * .45, 0, 1), f = P.f0 + (P.f1 - P.f0) * rpm;
    M.oA.frequency.setTargetAtTime(f, ct, .12); M.oB.frequency.setTargetAtTime(f * .5, ct, .12); M.lfo.frequency.setTargetAtTime(f, ct, .12);
    M.lp.frequency.setTargetAtTime(P.cut0 + (P.cut1 - P.cut0) * rpm, ct, .12); M.bp.frequency.setTargetAtTime(180 + rpm * 260, ct, .15);
    const { g, pan } = espacio({ x: V.x, z: V.z });
    M.eng.gain.setTargetAtTime(P.g * (.55 + .45 * rpm + lim(acel / 3, 0, .2)), ct, .1);
    M.sal.gain.setTargetAtTime(g, ct, .15); M.pn.pan.setTargetAtTime(pan, ct, .15);
    if (M.hg) { M.hg.gain.setTargetAtTime(trab * (P.extra === 'taladro' ? .22 : .14), ct, .12); M.ho.frequency.setTargetAtTime(P.extra === 'taladro' ? 80 + trab * 40 : 420 + trab * 260, ct, .2); }
    // pito de reversa: bip cada segundo mientras retrocede
    if (M.bg) { const rev = (V._din?.v ?? 0) < -.25;
      if (rev && ct >= M.proxPito - .05) { const t0 = Math.max(ct, M.proxPito); M.bg.gain.setValueAtTime(0, t0); M.bg.gain.linearRampToValueAtTime(.09, t0 + .01); M.bg.gain.setValueAtTime(.09, t0 + .4); M.bg.gain.linearRampToValueAtTime(0, t0 + .42); M.proxPito = t0 + .95; }
      if (!rev && M.proxPito < ct - 1) M.proxPito = 0; }
  } catch (e) { falla(e); }
}

/* ---------- oficios de la obra: martillo y pala al ritmo de la animación (ver pose() en personas.js) ---------- */
let escenaVista = null;
export function pasoSonido() {
  try {
    if (!listo()) return;
    for (const [V, M] of MOTORES) if (!V.raiz?.parent) apagarMotor(V, M);   // el vehículo salió de la escena
    const s = R.seg;
    for (const P of AGENTES) {
      if (P.vehiculo || P.oculto || P.escena === 'oficina') continue;
      if (P.anim === 'martillar') { const c = (s * 1.5 + P.id * .37) % 1; if (P._sndC != null && c < P._sndC && P._sndA === 'martillar') sfx('martillo', { x: P.x, z: P.z, vol: .7 }); P._sndC = c; P._sndA = 'martillar'; }
      else if (P.anim === 'palear') { const c = (s * .62 + P.id * .29) % 1; if (P._sndC != null && P._sndA === 'palear' && P._sndC < .3 && c >= .3) sfx('pala', { x: P.x, z: P.z, vol: .8 }); P._sndC = c; P._sndA = 'palear'; }
      else P._sndA = null;
    }
    // el fondo sigue a la escena (lote u oficina) una vez que el juego arrancó
    const act = MOT?.estadoMotor?.activa;
    if (act && act !== escenaVista) { escenaVista = act; if (AMB.nombre === 'obra' || AMB.nombre === 'oficina') ambiente(act); }
  } catch (e) { falla(e); }
}

/* ---------- ambientes ----------
   Oficina: interior. Tono de sala, aire acondicionado, teclados, mouse, hojas, esfero, un teléfono lejano y un reloj,
   todo pasado por la reverberación corta de un cuarto (paredes cerca, techo bajo). Sin pájaros ni tráfico.
   Obra: exterior. Viento, ciudad, carros y motos que pasan de lado a lado, pájaros y obras vecinas lejanas, con el
   rebote de las fachadas. El cambio de escena funde en ~1 s. */
const AMB = { nombre: null, actual: null };
function bucle(canal, nivel, tau = .6) {
  const c = A.ctx, g = nodo(c.createGain()); g.gain.value = 0; g.connect(A.bus[canal]); g.gain.setTargetAtTime(nivel, c.currentTime, tau);
  const B = { g, n: [g], fuentes: [], timers: [], vivo: true, nivel, tau };
  B.k = x => { B.n.push(nodo(x)); return x; };
  B.cada = (fn, a, b) => { const paso = () => { if (!B.vivo) return; try { if (listo()) fn(); } catch (e) { falla(e); } B.timers.push(setTimeout(paso, azar(a, b) * 1000)); }; B.timers.push(setTimeout(paso, azar(a * .3, b * .5) * 1000)); };
  B.ruidoFijo = (dest, { f, q = 1, tipo = 'lowpass', g = .1, rosa = true }) => { const s = B.k(c.createBufferSource()), fl = B.k(c.createBiquadFilter()), gg = B.k(c.createGain());
    s.buffer = rosa ? A.rosa : A.ruido; s.loop = true; fl.type = tipo; fl.frequency.value = f; fl.Q.value = q; gg.gain.value = g; s.connect(fl); fl.connect(gg); gg.connect(dest); s.start(0, Math.random() * 1.5); B.fuentes.push(s); gg.filtro = fl; return gg; };
  B.lfo = (param, hz, prof) => { const o = B.k(c.createOscillator()), og = B.k(c.createGain()); o.frequency.value = hz; og.gain.value = prof; o.connect(og); og.connect(param); o.start(0); B.fuentes.push(o); };
  B.zumbido = (dest, f, g) => { const o = B.k(c.createOscillator()), og = B.k(c.createGain()); o.frequency.value = f; og.gain.value = g; o.connect(og); og.connect(dest); o.start(0); B.fuentes.push(o); return og; };
  // un punto del espacio para un evento suelto (paneo y volumen); se suelta solo
  B.punto = (dest, pan, vol = 1, dura = 4) => { const p = nodo(c.createStereoPanner()), gg = nodo(c.createGain()); p.pan.value = pan; gg.gain.value = vol; gg.connect(p); p.connect(dest); setTimeout(() => soltar(gg, p), (dura + .5) * 1000); return gg; };
  B.parar = (tau = B.tau) => { B.vivo = false; B.timers.forEach(clearTimeout); const t = ahora(); g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, tau);
    for (const s of B.fuentes) try { s.stop(t + tau * 6); } catch (e) {} setTimeout(() => soltar(...B.n), tau * 6000 + 400); };
  return B;
}
/* impulso de un cuarto pequeño: reflejos tempranos marcados y cola corta (~0,4 s), un poco opaca (alfombra, cielo raso) */
function impulsoCuarto() {
  if (A.cuarto) return A.cuarto;
  const c = A.ctx, L = Math.floor(c.sampleRate * .45), imp = c.createBuffer(2, L, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const q = imp.getChannelData(ch); let lp = 0;
    for (let i = 0; i < L; i++) { const t = i / L; lp = lp * .6 + (Math.random() * 2 - 1) * .4; q[i] = lp * Math.pow(1 - t, 4.5) * .7; }
    for (const ms of [7, 11, 16, 23, 29, 37]) { const i = Math.floor(c.sampleRate * (ms + ch * 1.7) / 1000); if (i < L) q[i] += (Math.random() < .5 ? -1 : 1) * azar(.25, .5); } }
  return (A.cuarto = imp);
}
/* un sonido corto hecho a mano (osciladores con su propia cadena) que se suelta al terminar */
function suelto(nodos, fuente) { DIAG.golpes++; fuente.onended = () => { DIAG.golpes--; soltar(...nodos); }; }

const AMBIENTES = {
  oficina() {
    const B = bucle('efectos', .9, .25), c = A.ctx;
    // la sala: lo seco más el cuarto
    const sala = B.k(c.createGain()); sala.connect(B.g);
    const cv = B.k(c.createConvolver()); cv.buffer = impulsoCuarto(); const cg = B.k(c.createGain()); cg.gain.value = .55; sala.connect(cv); cv.connect(cg); cg.connect(B.g);
    // tono de sala: aire quieto y grave, como estar adentro con la puerta cerrada
    B.ruidoFijo(B.g, { f: 150, g: .07 });
    // aire acondicionado: soplido por la rejilla con un vaivén lentísimo, siseo fino y el zumbido del compresor (red de 60 Hz)
    const aa = B.ruidoFijo(B.g, { f: 700, q: .55, tipo: 'bandpass', g: .03 }); B.lfo(aa.gain, .045, .007);
    B.ruidoFijo(B.g, { f: 4200, tipo: 'highpass', g: .0035 });
    for (const [f, g] of [[120, .0045], [180, .0018], [240, .0009]]) B.zumbido(B.g, f, g);
    // teclados: ráfagas de teclas (clic y golpecito grave), con la barra espaciadora de vez en cuando
    B.cada(() => { const pan = azar(-.65, .65), vol = azar(.5, 1), t = ahora() + .02, n = Math.floor(azar(6, 28)), ts = []; let tt = t;
      for (let i = 0; i < n; i++) { tt += azar(.07, .17) + (Math.random() < .1 ? azar(.3, .7) : 0); ts.push(tt); }
      const o = B.punto(sala, pan, vol, tt - t + 1);
      for (const x of ts) { const esp = Math.random() < .13; ruido(o, { t: x, dur: .012, g: .028, f: azar(2600, 4200), q: 1.8 }); ruido(o, { t: x + .004, dur: esp ? .045 : .022, g: esp ? .05 : .03, f: esp ? 240 : 420, tipo: 'lowpass' }); } }, 4, 11);
    // mouse: clic, doble clic o la rueda
    B.cada(() => { const t = ahora() + .02, o = B.punto(sala, azar(-.5, .5), azar(.6, 1), 2);
      if (Math.random() < .3) { const n = Math.floor(azar(4, 10)); for (let i = 0; i < n; i++) ruido(o, { t: t + i * azar(.035, .05), dur: .004, g: .012, f: 2600, q: 3 }); }
      else for (const k of Math.random() < .35 ? [0, .12] : [0]) { ruido(o, { t: t + k, dur: .005, g: .04, f: 4200, q: 1.3 }); ruido(o, { t: t + k + .065, dur: .004, g: .018, f: 3400, q: 1.3 }); } }, 5, 14);
    // hojas: se pasa una página o se ordenan contra la mesa
    B.cada(() => { const t = ahora() + .02, o = B.punto(sala, azar(-.6, .6), azar(.6, 1), 3);
      if (Math.random() < .55) { ruido(o, { t, dur: .38, a: .08, g: .035, f: 1300, f2: 4200, q: .7, caida: 'lin' }); for (let i = 0; i < 5; i++) ruido(o, { t: t + azar(.05, .35), dur: azar(.015, .04), g: azar(.01, .025), f: azar(3000, 6000), q: 1.5 }); }
      else for (const k of [0, .28]) { ruido(o, { t: t + k, dur: .03, g: .07, f: 280, tipo: 'lowpass' }); ruido(o, { t: t + k, dur: .12, a: .01, g: .015, f: 3000, q: .8, caida: 'lin' }); } }, 8, 22);
    // esfero: el clic del esfero y unos trazos sobre el papel
    B.cada(() => { const t = ahora() + .02, n = Math.floor(azar(5, 14)); let tt = t + (Math.random() < .5 ? .25 : 0); const tr = [];
      for (let i = 0; i < n; i++) { const d = azar(.04, .13); tr.push([tt, d]); tt += d + azar(.01, .09); }
      const o = B.punto(sala, azar(-.45, .45), azar(.6, 1), tt - t + 1);
      if (tt > t + .25 || Math.random() < .5) ruido(o, { t, dur: .006, g: .03, f: 5200, q: 2 });
      for (const [x, d] of tr) ruido(o, { t: x, dur: d, a: d * .3, g: .013, f: azar(2600, 4000), q: 2.4, caida: 'lin' }); }, 11, 28);
    // teléfono lejano: dos o tres timbres electrónicos (trino) que nadie contesta rápido
    B.cada(() => { const t = ahora() + .05, nR = Math.random() < .5 ? 2 : 3, o = B.punto(sala, elegir([-.75, .75]), .9, nR * 2.3 + 1);
      const lp = nodo(c.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = 1900; lp.connect(o);
      const s = nodo(c.createOscillator()), m = nodo(c.createOscillator()), mg = nodo(c.createGain()), e = nodo(c.createGain());
      s.frequency.value = 1050; m.type = 'square'; m.frequency.value = 17; mg.gain.value = 140; m.connect(mg); mg.connect(s.frequency); s.connect(e); e.connect(lp); e.gain.value = 0;
      for (let r = 0; r < nR; r++) { const x = t + r * 2.3; e.gain.setValueAtTime(0, x); e.gain.linearRampToValueAtTime(.011, x + .02); e.gain.setValueAtTime(.011, x + .38); e.gain.linearRampToValueAtTime(0, x + .41);
        e.gain.setValueAtTime(0, x + .55); e.gain.linearRampToValueAtTime(.011, x + .57); e.gain.setValueAtTime(.011, x + .93); e.gain.linearRampToValueAtTime(0, x + .96); }
      const fin = t + nR * 2.3; s.start(t); m.start(t); s.stop(fin); m.stop(fin); suelto([s, m, mg, e, lp], s); }, 55, 130);
    // reloj de pared, tenue: tic, tac
    const reloj = B.k(c.createStereoPanner()); reloj.pan.value = .55; reloj.connect(sala); let tic = 0;
    B.cada(() => { const t = ahora() + .02, f = tic++ % 2 ? 2500 : 3100; ruido(reloj, { t, dur: .008, g: .009, f, q: 4 }); tono(reloj, { t, f: f * .62, dur: .012, g: .0015 }); }, 1, 1);
    return B;
  },
  obra() {
    const B = bucle('efectos', .9, .25), c = A.ctx;
    // lo lejano: sin agudos y con el rebote de las fachadas (eco corto que se repite poco)
    const lejos = B.k(c.createBiquadFilter()); lejos.type = 'lowpass'; lejos.frequency.value = 1800; lejos.connect(B.g);
    const eco = B.k(c.createDelay(1)); eco.delayTime.value = .21; const ecoG = B.k(c.createGain()); ecoG.gain.value = .32; const ecoF = B.k(c.createBiquadFilter()); ecoF.type = 'lowpass'; ecoF.frequency.value = 1100;
    lejos.connect(eco); eco.connect(ecoF); ecoF.connect(ecoG); ecoG.connect(eco); ecoG.connect(B.g);
    // viento suave: dos ráfagas, una a cada lado, que suben, bajan y cambian de color
    for (const [f, pan, r1, r2] of [[380, -.6, .07, .11], [560, .6, .09, .053]]) {
      const p = B.k(c.createStereoPanner()); p.pan.value = pan; p.connect(B.g);
      const v = B.ruidoFijo(p, { f, q: .5, tipo: 'bandpass', g: .03 }); B.lfo(v.gain, r1, .02); B.lfo(v.filtro.frequency, r2, f * .35);
    }
    const silbo = B.ruidoFijo(B.g, { f: 2400, q: 2, tipo: 'bandpass', g: .0025 }); B.lfo(silbo.gain, .06, .002);
    // ciudad: retumbo grave constante y tráfico que va y viene
    B.ruidoFijo(B.g, { f: 200, g: .075 });
    for (const [f, fr, pan] of [[620, .07, -.55], [880, .11, .5]]) {
      const p = B.k(c.createStereoPanner()); p.pan.value = pan; p.connect(B.g); const v = B.k(c.createGain()); v.gain.value = .016; v.connect(p);
      B.ruidoFijo(v, { f, q: .7, tipo: 'bandpass', g: 1 }); B.lfo(v.gain, fr, .012);
    }
    // un carro o una moto que pasa por la calle, de un lado al otro
    B.cada(() => { const t = ahora() + .05, dur = azar(3, 5.5), dir = Math.random() < .5 ? 1 : -1, moto = Math.random() < .3, pico = t + dur * azar(.42, .58);
      const p = nodo(c.createStereoPanner()), e = nodo(c.createGain()), lp = nodo(c.createBiquadFilter()); const n = [p, e, lp];
      p.pan.setValueAtTime(-.9 * dir, t); p.pan.linearRampToValueAtTime(.9 * dir, t + dur); p.connect(B.g); e.connect(p);
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(moto ? .03 : .045, pico); e.gain.linearRampToValueAtTime(0, t + dur);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(350, t); lp.frequency.linearRampToValueAtTime(moto ? 1400 : 1000, pico); lp.frequency.linearRampToValueAtTime(320, t + dur); lp.connect(e);
      const s = nodo(c.createBufferSource()); s.buffer = moto ? A.ruido : A.rosa; s.loop = true; s.connect(lp); n.push(s);
      if (moto) { const o = nodo(c.createOscillator()), og = nodo(c.createGain()); o.type = 'sawtooth'; o.frequency.setValueAtTime(68, t); o.frequency.linearRampToValueAtTime(96, pico); o.frequency.linearRampToValueAtTime(58, t + dur); og.gain.value = .25; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur); n.push(o, og); }
      s.start(t, Math.random()); s.stop(t + dur + .05); suelto(n, s); }, 5, 13);
    // pájaros: frases cortas de 2 a 6 trinos, lejos y a un lado
    B.cada(() => { const t = ahora(), g = B.punto(B.g, azar(-.8, .8), azar(.5, 1), 2);
      const tipo = Math.floor(Math.random() * 3), n = Math.floor(azar(2, 7)), base = azar(2600, 4200); let tt = t;
      for (let i = 0; i < n; i++) { const f0 = base * azar(.92, 1.08);
        if (tipo === 0) tono(g, { t: tt, f: f0, f2: f0 * 1.35, dur: .07, g: .018, a: .01 });
        else if (tipo === 1) tono(g, { t: tt, f: f0 * 1.4, f2: f0 * .8, dur: .1, g: .016, a: .008 });
        else { tono(g, { t: tt, f: f0, f2: f0 * 1.15, dur: .04, g: .014, a: .005 }); tono(g, { t: tt + .05, f: f0 * 1.15, f2: f0 * .9, dur: .05, g: .012, a: .005 }); }
        tt += azar(.09, .16); } }, 4, 12);
    // obras vecinas, lejos y de vez en cuando: martillazos, un golpe de lámina, una pulidora, un taladro o un pito de reversa
    B.cada(() => { const t = ahora() + .05, o = B.punto(lejos, azar(-.85, .85), azar(.5, 1), 5), cual = Math.random();
      if (cual < .35) { const n = Math.floor(azar(3, 8)), k = azar(.9, 1.1); for (let i = 0; i < n; i++) { const x = t + i * azar(.5, .7); ruido(o, { t: x, dur: .02, g: .09, f: 1700 * k, q: 1.4 }); tono(o, { t: x, f: 170 * k, f2: 120, dur: .07, g: .05 }); } }
      else if (cual < .55) { for (const f of [430, 690, 1090, 1520]) tono(o, { t, f: f * azar(.97, 1.03), dur: azar(.25, .5), g: .022, a: .002 }); ruido(o, { t, dur: .04, g: .08, f: 900, tipo: 'lowpass' }); }
      else if (cual < .72) { const d = azar(1, 2.6); ruido(o, { t, dur: d, a: .15, g: .03, f: 2200, q: 3, caida: 'lin' }); tono(o, { t, f: 1500, f2: 1650, dur: d, a: .15, g: .008, desl: d * .5 }); }
      else if (cual < .9) { const n = Math.floor(azar(10, 24)); for (let i = 0; i < n; i++) ruido(o, { t: t + i * .075, dur: .05, g: .05, f: 520, q: 1.3 }); }
      else for (let i = 0; i < 4; i++) tono(o, { t: t + i, f: 1100, dur: .38, g: .02, a: .01 }); }, 7, 18);
    // un pito lejano de vez en cuando
    B.cada(() => { const t = ahora(), f = azar(330, 420), o = B.punto(lejos, azar(-.7, .7), 1, 1.5); for (const k of [0, .22]) tono(o, { t: t + k, f, tipo: 'square', dur: .16, g: .01, a: .02, filtro: 900 }); }, 30, 70);
    return B;
  },
  lobby() {
    // música generativa: D mayor, 76 pulsos por minuto; colchón, bajo y piano eléctrico que improvisa en pentatónica
    const B = bucle('musica', .8), c = A.ctx, pulso = 60 / 76;
    const lp = B.k(c.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = 1300; lp.connect(B.g);
    const mid = n => 440 * Math.pow(2, (n - 69) / 12);
    const ACORDES = [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66, 69], [57, 61, 64, 67]];   // Dmaj7 · Bm7 · Gmaj9 · A7
    const PENTA = [62, 64, 66, 69, 71, 74, 76, 78, 81];
    let prox = c.currentTime + .15, paso = 0, nota = 4;
    const colchon = (t, notas, dur) => { for (const n of notas) for (const d of [-6, 6]) { const o = nodo(c.createOscillator()), e = nodo(c.createGain());
      o.type = 'triangle'; o.frequency.value = mid(n); o.detune.value = d; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.022, t + 1.4); e.gain.setValueAtTime(.022, t + dur - .4); e.gain.linearRampToValueAtTime(0, t + dur + 1.2);
      o.connect(e); e.connect(lp); o.start(t); o.stop(t + dur + 1.3); DIAG.golpes++; o.onended = () => { DIAG.golpes--; soltar(o, e); }; } };
    const programar = () => {
      if (!B.vivo) return;
      try { if (prox < c.currentTime) prox = c.currentTime + .05;   // si estuvo en pausa, no se pone al día de golpe
        if (listo()) while (prox < c.currentTime + .4) {
        const comp = Math.floor(paso / 8) % 4, enComp = paso % 8, ac = ACORDES[comp];
        if (enComp === 0) { colchon(prox, ac, pulso * 8); tono(lp, { t: prox, f: mid(ac[0] - 24), g: .12, dur: pulso * 6, a: .08 }); tono(lp, { t: prox, f: mid(ac[0] - 12), g: .03, dur: pulso * 3, a: .05, tipo: 'triangle' }); }
        if (enComp === 4) tono(lp, { t: prox, f: mid(ac[0] - 24 + 7), g: .06, dur: pulso * 3, a: .08 });
        if (Math.random() < (enComp % 2 ? .35 : .6)) { nota = lim(nota + elegir([-2, -1, -1, 1, 1, 2, 0]), 0, PENTA.length - 1); const dt = Math.random() < .25 ? pulso / 2 : 0;
          rhodes(B.g, { t: prox + dt, f: mid(PENTA[nota]), g: azar(.045, .075), dur: 1.8 }); }
        prox += pulso; paso++; }
      } catch (e) { falla(e); }
      B.timers.push(setTimeout(programar, 120));
    };
    programar();
    return B;
  },
};
/* remate al cerrar una etapa: arpegio que sube y un acorde que se abre; el fondo baja mientras suena */
function cierre() {
  const c = A.ctx, t = c.currentTime + .05, o = salida('musica', 1, null, 5), mid = n => 440 * Math.pow(2, (n - 69) / 12);
  [62, 66, 69, 73, 76, 78].forEach((n, i) => rhodes(o, { t: t + i * .12, f: mid(n), g: .09, dur: 2.2 }));
  for (const n of [50, 62, 66, 69, 73, 76]) for (const d of [-5, 5]) { const s = nodo(c.createOscillator()), e = nodo(c.createGain()); s.type = 'triangle'; s.frequency.value = mid(n); s.detune.value = d;
    e.gain.setValueAtTime(0, t + .5); e.gain.linearRampToValueAtTime(n < 60 ? .05 : .028, t + 1.2); e.gain.linearRampToValueAtTime(0, t + 4.2); s.connect(e); e.connect(o); s.start(t + .5); s.stop(t + 4.3); DIAG.golpes++; s.onended = () => { DIAG.golpes--; soltar(s, e); }; }
  marimba(o, { t: t + .75, f: mid(86), g: .05, dur: 1.2 });
  const B = AMB.actual; if (B) { B.g.gain.setTargetAtTime(B.nivel * .3, t, .2); setTimeout(() => { if (B.vivo) B.g.gain.setTargetAtTime(B.nivel, ahora(), .8); }, 3800); }
}
export function ambiente(escena) {
  try {
    if (escena === 'cierre') { if (listo()) cierre(); return; }
    if (!A.ctx) { ambientePedido = escena; return; }
    if (AMB.nombre === escena && AMB.actual?.vivo) return;
    const rapido = escena === 'obra' || escena === 'oficina';   // entre escenas el cambio se nota al instante
    if (AMB.actual) AMB.actual.parar(rapido ? .25 : undefined); AMB.actual = null; AMB.nombre = escena;
    if (escena && AMBIENTES[escena]) AMB.actual = AMBIENTES[escena]();
    if (rapido) escenaVista = escena;
  } catch (e) { falla(e); }
}

/* ---------- murmullo: «simlish» con las voces del sistema ----------
   Como en The Sims: la persona dice una frase corta de palabras inventadas, alegre y expresiva, con una voz humana del
   sistema (Web Speech API) en español. Mujeres con voz de mujer y hombres con voz de hombre; cada persona tiene su voz,
   su tono (pitch) y su ritmo (rate), estables con una semilla en su id. La frase sale de una semilla con la persona y el
   texto, conserva la pregunta o la exclamación del globo y dura más o menos lo que el texto, hasta ~2,5 s.
   Nunca hablan dos a la vez. Sin voces en español, silencio (mejor eso que un robot). Maat no murmura: tiene su voz grabada. */
const SS = typeof window !== 'undefined' && window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
const VOZ = { mujer: [], hombre: [], todas: [], cache: new Map(), listas: false };
// voces conocidas por género (Mac, iOS, Windows, Edge, Chrome). Las de la primera lista suenan más naturales.
const V_MUJER = /paulina|m[oó]nica|marisol|soledad|ang[eé]lica|isabela|francisca|ximena|valeria|camila|elvira|helena|laura|sabina|salom[eé]|dalia|paloma|elena|lupe|google espa/i;
const V_HOMBRE = /jorge|juan|diego|carlos|enrique|pablo|ra[uú]l|gonzalo|[aá]lvaro|andr[eé]s|jos[eé]|tom[aá]s|alonso|gerardo/i;
const V_MUJER2 = /\b(flo|sandy|shelley)\b/i, V_HOMBRE2 = /\b(eddy|reed|rocko)\b/i;   // voces Eloquence de Mac: más sintéticas, de respaldo
const V_NO = /grandma|grandpa|abuel|albert|bad news|good news|bahh|bells|boing|bubbles|cellos|wobble|zarvox|trinoids|whisper|jester|organ|superstar|ralph|fred|junior|kathy/i;
const REGION = l => /es[-_](co|419|us|mx|ar|cl|pe|ve|ec)/i.test(l) ? 0 : /es[-_]es/i.test(l) ? 2 : 1;   // preferimos acento latino
function cargarVoces() {
  try {
    if (!SS) return; const vs = SS.getVoices().filter(v => /^es\b|^es[-_]/i.test(v.lang) && !V_NO.test(v.name)); if (!vs.length) return;
    const base = v => v.name.replace(/\s*\(.*\)\s*$/, '').trim().toLowerCase();
    const orden = (a, b) => a.capa - b.capa || REGION(a.v.lang) - REGION(b.v.lang) || (b.v.localService ? 1 : 0) - (a.v.localService ? 1 : 0);
    const armar = (re1, re2) => { const l = []; for (const v of vs) { const capa = re1.test(v.name) ? 0 : re2.test(v.name) ? 1 : -1; if (capa >= 0) l.push({ v, capa }); }
      l.sort(orden); const vistos = new Set(); return l.filter(x => { const b = base(x.v); if (vistos.has(b)) return false; vistos.add(b); return true; }); };
    VOZ.mujer = armar(V_MUJER, V_MUJER2); VOZ.hombre = armar(V_HOMBRE, V_HOMBRE2);
    // sin nombre conocido: cualquier voz es, sin género sabido (se usa con el tono corrido)
    VOZ.todas = vs.filter((v, i, a) => a.findIndex(x => base(x) === base(v)) === i);
    VOZ.cache.clear(); VOZ.listas = true;
  } catch (e) { falla(e); }
}
if (SS) { cargarVoces(); try { SS.addEventListener('voiceschanged', cargarVoces); } catch (e) {} }
function hash(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function semilla(n) { let s = (typeof n === 'number' ? n * 2654435761 : hash(n)) >>> 0 || 7; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const MUJERES = /^(luz|ana|carmen|isabel|in[eé]s|raquel|beatriz|pilar|mercedes|roc[ií]o|sol|marisol|consuelo|nidia|ruth|ester|esther|yaneth|janeth|lizeth|sandra|patricia|gloria|diana|claudia|paola|marta|martha|lucy|yuli)\b/i;
function generoDe(p) {
  if (p.genero === 'mujer' || p.genero === 'hombre') return p.genero;
  if (p.genero === 'neutro') return null;
  const n = String(p.n || '').trim(); if (MUJERES.test(n)) return 'mujer';
  if (/^[A-ZÁÉÍÓÚ][a-záéíóúñ]+a$/.test(n.split(' ')[0] || '')) return 'mujer';
  return null;
}
/* voz, tono y ritmo de una persona: siempre los mismos para el mismo id */
function timbre(p) {
  const gen = generoDe(p), clave = (p.id ?? p.n ?? '?') + '|' + gen; if (VOZ.cache.has(clave)) return VOZ.cache.get(clave);
  const h = hash('voz|' + (p.id ?? p.n ?? 1)), r = semilla(h); r(); const u = (h % 997) / 997, w = r(), z = r();   // u reparte las voces entre las personas
  const de = l => { const cap = l.filter(x => x.capa === l[0].capa); return cap[Math.floor(u * cap.length)].v; };   // solo de la mejor capa disponible
  let voz = null, pitch, corrido = false;
  if (gen === 'mujer' || gen === 'hombre') {
    const l = VOZ[gen]; if (l.length) voz = de(l);
    else { const otra = VOZ[gen === 'mujer' ? 'hombre' : 'mujer']; voz = otra.length ? de(otra) : VOZ.todas[Math.floor(u * VOZ.todas.length)] || null; corrido = true; }
    pitch = gen === 'mujer' ? (corrido ? 1.45 + w * .2 : 1.08 + w * .27) : (corrido ? .55 + w * .12 : .82 + w * .16);
  } else {   // sin género: cualquier voz, tono medio
    const l = [...VOZ.mujer.filter(x => x.capa === VOZ.mujer[0]?.capa), ...VOZ.hombre.filter(x => x.capa === VOZ.hombre[0]?.capa)].map(x => x.v);
    const pool = l.length ? l : VOZ.todas; voz = pool[Math.floor(u * pool.length)] || null;
    pitch = VOZ.mujer.some(x => x.v === voz) ? .95 + w * .12 : VOZ.hombre.some(x => x.v === voz) ? 1 + w * .12 : 1 + (w - .5) * .1;
  }
  const T = { voz, pitch: +pitch.toFixed(2), rate: +(1.04 + z * .2).toFixed(2), genero: gen || 'neutro', corrido };
  VOZ.cache.set(clave, T); return T;
}
/* frase en simlish: sílabas suaves (una consonante amable y una vocal abierta), palabras de 1 a 3 sílabas, a veces
   agudas («gudivá», «ladú») o repetidas («lulú»), como el habla de The Sims: suena a idioma, no a deletreo */
const CONS = ['b', 'b', 'd', 'd', 'f', 'g', 'l', 'l', 'l', 'm', 'm', 'n', 'n', 'p', 's', 's', 't', 'v', 'ch', 'sh'];
const GRUPO = ['bl', 'br', 'pl', 'tr', 'gl'];
const VOC = ['a', 'a', 'a', 'e', 'e', 'i', 'o', 'o', 'u', 'u'];
const TILDE = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };
const INTERJ = ['Ay', 'Uy', 'Oh', 'Ah', 'Ujú', 'Ajá', 'Mira'];
const FEAS = /put|cul[oa]|pen[ei]|verg|tet[ao]|caca|pito|poll|mierd|chup|co[nñ]o|maric|pij|conch|cag|perr|zorr|nalg|pipi|popo|chimb|gonorr|huev|webo|guev|bob[oa]|tont|fe[oa]$|loc[oa]|vieja|mam[oó]n|pend/;
export function frase(persona, texto = '', silabas = 7) {
  const r = semilla((persona?.id ?? persona?.n ?? '') + '|' + texto), el = l => l[Math.floor(r() * l.length)];
  const silaba = (i, n) => { const on = r() < .09 ? el(GRUPO) : i === 0 && n > 1 && r() < .12 ? '' : el(CONS); let v = el(VOC); if (r() < .035) v = el(['ia', 'ue', 'io']); return on + v; };
  const palabra = n => { for (let k = 0; k < 8; k++) { let w;
      if (n === 2 && r() < .12) { const x = silaba(1, 2); w = x + x; }                       // repetida: «lulú», «bebé»
      else { w = ''; for (let i = 0; i < n; i++) w += silaba(i, n); }
      if (r() < .2) w += el(['n', 's', 'l']);
      if (n > 1 && r() < .45) w = w.replace(/([aeiou])([^aeiou]*)$/, (m, v, c) => TILDE[v] + c);   // aguda
      if (!FEAS.test(w)) return w; }
    return 'lalú'; };
  const pal = []; let s = 0;
  if (r() < .2) { pal.push(el(INTERJ)); s += 1; }
  while (s < silabas && pal.length < 5) { const n = Math.min(Math.round(1.6 + r() * 1.5), Math.max(1, silabas - s)); pal.push(palabra(n)); s += n; }
  if (pal.length < 2) pal.push(palabra(2));
  let f = pal.join(' '); if (pal.length >= 3 && r() < .4) f = f.replace(' ', ', ');
  f = f[0].toUpperCase() + f.slice(1);
  const limpio = String(texto).replace(/<[^>]+>/g, '').trim();
  return /\?$/.test(limpio) ? '¿' + f + '?' : /!$/.test(limpio) ? '¡' + f + '!' : f + '.';
}
let HABLA = null;   // { persona, u, timer }
function callar() { if (!HABLA) return; const h = HABLA; HABLA = null; clearTimeout(h.timer); try { SS?.cancel(); } catch (e) {} }
export function murmullo(persona, texto = '') {
  try {
    if (!persona || !SS || !listo() || CFG.silencio || persona.rol === 'maat' || persona.id === 'maat' || persona.maat) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (MOT?.estadoMotor && persona.escena && persona.escena !== MOT.estadoMotor.activa) return;   // no se oye lo de la otra escena
    if (!VOZ.listas) cargarVoces(); if (!VOZ.listas) return;                                           // sin voces en español: silencio
    const T = timbre(persona); if (!T.voz) return;
    const pos = persona.escena === 'obra' || !persona.escena ? { x: persona.x, z: persona.z } : null, { g: gd } = espacio(pos);
    const vol = (persona.escena === 'oficina' ? 1 : lim(gd * 1.6, 0, 1)) * obtVolumen('voces') * .85; if (vol < .03) return;
    const limpio = String(texto).replace(/<[^>]+>/g, ''), dur = lim(limpio.length * .045, .7, 2.4);
    const u = new SpeechSynthesisUtterance(frase(persona, limpio, lim(Math.round(dur * T.rate * 5), 3, 13)));
    u.voice = T.voz; u.lang = T.voz.lang; u.pitch = T.pitch; u.rate = T.rate; u.volume = lim(vol, 0, 1);
    callar();                                                       // nunca dos a la vez
    const h = { persona, u, texto: u.text, voz: T.voz.name };
    h.timer = setTimeout(() => { if (HABLA === h) callar(); }, 3000);   // tope: si la voz se alarga, se corta
    u.onend = u.onerror = () => { if (HABLA === h) { clearTimeout(h.timer); HABLA = null; } };
    HABLA = h; SS.speak(u); DIAG.cuenta.murmullo = (DIAG.cuenta.murmullo || 0) + 1;
    return () => { if (HABLA === h) callar(); };
  } catch (e) { falla(e); }
}
/* para la página de prueba: qué voz y qué frase le tocan a una persona */
export function vozDe(persona, texto = '') {
  if (!VOZ.listas) cargarVoces(); const T = timbre(persona);
  return { voz: T.voz ? T.voz.name + ' (' + T.voz.lang + ')' : null, pitch: T.pitch, rate: T.rate, genero: T.genero, corrido: T.corrido, frase: frase(persona, texto, 7) };
}
export const vocesSimlish = () => ({ mujer: VOZ.mujer.map(x => x.v.name + ' · ' + x.v.lang + (x.capa ? ' (respaldo)' : '')), hombre: VOZ.hombre.map(x => x.v.name + ' · ' + x.v.lang + (x.capa ? ' (respaldo)' : '')), es: VOZ.todas.length });

export function diagnostico() {
  return { contexto: A.ctx ? A.ctx.state : 'sin crear', nodos: DIAG.nodos, golpesSonando: DIAG.golpes, motores: [...MOTORES.values()].map(M => M.V.tipo + '#' + (M.V.id ?? '')),
    ambiente: AMB.nombre, hablando: HABLA ? HABLA.voz + ': ' + HABLA.texto : null, volumen: { ...CFG }, fallas: DIAG.fallas, ultimaFalla: DIAG.ultimaFalla, efectos: { ...DIAG.cuenta } };
}

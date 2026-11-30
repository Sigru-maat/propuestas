/* Sonido propio de SepaR³a, hecho en el navegador con Web Audio: sin archivos, sin servicios.
   Carácter: cálido, amable, de casa y de oficina. Instrumentos de la casa: tiple pulsado (cuerda Karplus-Strong),
   kalimba, piano de fieltro, campanita de mostrador y una percusión suave de maracas, palmas y bombo redondo.
   Cadena: fuentes → canal (música, ambiente, efectos) → agache (la música y el ambiente bajan cuando celebra un
   efecto) → maestro → compresor → parlantes. La música y los efectos mandan un poco a una sala cálida (reverberación
   por convolución con un impulso generado aquí); el ambiente manda a un cuarto pequeño, para que suene «adentro».

   API
     iniciarSonido()              el AudioContext nace con el primer gesto del jugador (clic, toque o tecla); se puede llamar varias veces
     sfx(nombre, {vol, pan, tono, dur, mat})   un efecto; «tono» sube o baja en semitonos; «dur» solo para el redoble;
                                  «mat» para 'caer': plastico, vidrio, metal, papel, organico, textil, sanitario,
                                  electronico, madera o peligroso (ver MATERIALES).
                                  Devuelve una función que lo corta (sirve sobre todo para el redoble).
     pararRedoble()               corta el redoble si está sonando
     ambiente(nombre)             fondo en bucle con fundido cruzado: 'casa', 'oficina', 'cafeteria', 'menu' (música),
                                  'cierre' (música de celebración corta, no se repite) o null (apaga)
     volumen(canal, v) · obtVolumen(canal)   canales 'musica', 'ambiente' y 'efectos'; v de 0 a 1
     silencio(bool) · estaSilenciado()       se recuerda en localStorage ('formaate-separa-silencio')
     diagnostico()                estado, nodos vivos y fallas (para revisar fugas en la página de prueba)
     EFECTOS · AMBIENTES          los nombres disponibles
   Si el navegador no deja crear audio, todo queda en silencio y nada falla. */

const CLAVE_SILENCIO = 'formaate-separa-silencio';
const CLAVE_VOLUMEN = 'formaate-separa-volumen';
/* efectos grabados (ver «efectos grabados» más abajo): van arriba porque el sonido puede arrancar al cargar el módulo */
const SFX = { base: '../audio/sfx-separa/', buf: {}, gan: {}, ini: {}, rms: {}, cargando: false };
const SFX_SINTE = new Set(['tomar', 'turno']);   // salieron casi mudas: se queda el sintetizado
const NIVEL = { boton: .2, pitazo: .32, fin_turno: .32, tic: .16, acierto: .26, resta: .22, tapa: .26, caer: .36, vaciar: .32, lavar: .26,
  momento: .22, redoble: .3, racha: .3, globo: .16, transicion: .2, aplausos: .36, cohete: .3, estallido: .6, fuegos: .42 };
const ALIAS = { fuegos: 'fuegos-show' };
const MEZCLA_EFECTOS = .72;   // los efectos grabados, un poco por debajo de la voz de Maat
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const azar = (a, b) => a + Math.random() * (b - a);
const elegir = l => l[Math.floor(Math.random() * l.length)];
const mid = n => 440 * Math.pow(2, (n - 69) / 12);      // nota MIDI → Hz
const nada = () => {};

const CFG = { musica: .45, ambiente: .7, efectos: .85, silencio: false };
try { const g = JSON.parse(localStorage.getItem(CLAVE_VOLUMEN) || '{}'); for (const k of ['musica', 'ambiente', 'efectos']) if (typeof g[k] === 'number' && isFinite(g[k])) CFG[k] = lim(g[k], 0, 1); } catch (e) {}
try { CFG.silencio = localStorage.getItem(CLAVE_SILENCIO) === '1'; } catch (e) {}
function guardarVolumen() { try { localStorage.setItem(CLAVE_VOLUMEN, JSON.stringify({ musica: CFG.musica, ambiente: CFG.ambiente, efectos: CFG.efectos })); } catch (e) {} }

const A = { ctx: null, maestro: null, comp: null, rev: null, cuarto: null, bus: {}, agache: {}, ruido: null, rosa: null, pulsos: new Map(), redoble: null };
const DIAG = { nodos: 0, golpes: 0, fallas: 0, ultimaFalla: null, cuenta: {} };
/* el sonido nunca rompe el juego: los errores se cuentan aquí y no suben */
function falla(e) { DIAG.fallas++; DIAG.ultimaFalla = String(e && e.stack || e).slice(0, 300); }
const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
const ahora = () => A.ctx ? A.ctx.currentTime : 0;
const listo = () => !!(A.ctx && A.ctx.state === 'running');
const oculto = () => typeof document !== 'undefined' && document.hidden;

/* ---------- arranque ---------- */
let escuchando = false, ambientePedido;   // undefined: nadie ha pedido ambiente todavía
export function iniciarSonido() {
  try {
    if (!AC || typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!escuchando) {
      escuchando = true;
      for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, despertar, { capture: true, passive: true });
      document.addEventListener('visibilitychange', () => {
        try { if (!A.ctx) return; if (document.hidden) A.ctx.suspend().catch(nada); else if (!CFG.silencio) A.ctx.resume().catch(nada); } catch (e) {}
      });
    }
    // intenta arrancar de una vez, sin esperar un clic: Chrome lo deja si ya hubo un clic en este sitio (por ejemplo, «Jugar»
    // en el portal); si el navegador no deja (Safari, primera visita), arranca con el primer clic o tecla
    despertar();
  } catch (e) { falla(e); }
}
function despertar() {
  try {
    crear(); cargarMuestras();
    if (A.ctx && A.ctx.state !== 'running' && !CFG.silencio && !oculto()) A.ctx.resume().catch(nada);
  } catch (e) { falla(e); }
}
function crear() {
  if (A.ctx || !AC) return;
  try {
    const c = new AC({ latencyHint: 'interactive' }); A.ctx = c;
    A.comp = c.createDynamicsCompressor(); A.comp.threshold.value = -18; A.comp.knee.value = 12; A.comp.ratio.value = 3; A.comp.attack.value = .005; A.comp.release.value = .22;
    A.maestro = c.createGain(); A.maestro.gain.value = CFG.silencio ? 0 : .9;
    A.maestro.connect(A.comp); A.comp.connect(c.destination);
    // ruido blanco y rosa (2 s cada uno, en bucle con un punto de arranque al azar)
    const n = c.sampleRate * 2, bl = c.createBuffer(1, n, c.sampleRate), d = bl.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; A.ruido = bl;
    const rs = c.createBuffer(1, n, c.sampleRate), p = rs.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; p[i] = (b0 + b1 + b2 + w * .1848) * .18; }
    A.rosa = rs;
    // sala cálida (~1,7 s): ruido estéreo con caída exponencial que se oscurece al final, con 12 ms de entrada suave
    const L = Math.floor(c.sampleRate * 1.7), imp = c.createBuffer(2, L, c.sampleRate), ent = c.sampleRate * .012;
    for (let ch = 0; ch < 2; ch++) { const q = imp.getChannelData(ch); let lp = 0;
      for (let i = 0; i < L; i++) { const t = i / L, k = .45 - .4 * t; lp = lp * (1 - k) + (Math.random() * 2 - 1) * k; q[i] = lp * Math.pow(1 - t, 3.6) * (i < ent ? i / ent : 1); } }
    A.rev = c.createConvolver(); A.rev.buffer = imp; const rg = c.createGain(); rg.gain.value = .8; A.rev.connect(rg); rg.connect(A.maestro);
    // cuarto pequeño (~0,45 s) para los ambientes: reflejos tempranos marcados y cola corta, algo opaca
    const Lc = Math.floor(c.sampleRate * .45), impc = c.createBuffer(2, Lc, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const q = impc.getChannelData(ch); let lp = 0;
      for (let i = 0; i < Lc; i++) { const t = i / Lc; lp = lp * .55 + (Math.random() * 2 - 1) * .45; q[i] = lp * Math.pow(1 - t, 4.2) * .6; }
      for (const ms of [6, 10, 15, 21, 28, 35]) { const i = Math.floor(c.sampleRate * (ms + ch * 1.9) / 1000); if (i < Lc) q[i] += (Math.random() < .5 ? -1 : 1) * azar(.2, .45); } }
    A.cuarto = c.createConvolver(); A.cuarto.buffer = impc; const cg = c.createGain(); cg.gain.value = .9; A.cuarto.connect(cg); cg.connect(A.maestro);
    for (const [k, aSala, aCuarto] of [['musica', .22, 0], ['efectos', .14, 0], ['ambiente', .06, .5]]) {
      const b = c.createGain(); b.gain.value = CFG[k];
      const ag = c.createGain(); ag.gain.value = 1; b.connect(ag); ag.connect(A.maestro); A.bus[k] = b; A.agache[k] = ag;
      const e1 = c.createGain(); e1.gain.value = aSala; ag.connect(e1); e1.connect(A.rev);
      if (aCuarto) { const e2 = c.createGain(); e2.gain.value = aCuarto; ag.connect(e2); e2.connect(A.cuarto); }
    }
    if (CFG.silencio) c.suspend().catch(nada);
    if (ambientePedido !== undefined) { const a = ambientePedido; ambientePedido = undefined; ambiente(a); }
  } catch (e) { falla(e); try { A.ctx && A.ctx.close(); } catch (e2) {} A.ctx = null; }
}
iniciarSonido();

/* ---------- volumen y silencio ---------- */
export function volumen(canal, v) {
  try {
    if (!['musica', 'ambiente', 'efectos'].includes(canal)) return;
    CFG[canal] = lim(+v || 0, 0, 1); guardarVolumen();
    if (A.bus[canal]) A.bus[canal].gain.setTargetAtTime(CFG[canal], ahora(), .05);
  } catch (e) { falla(e); }
}
export const obtVolumen = canal => (canal in CFG && canal !== 'silencio') ? CFG[canal] : 0;
export function silencio(b = true) {
  try {
    CFG.silencio = !!b; try { localStorage.setItem(CLAVE_SILENCIO, CFG.silencio ? '1' : '0'); } catch (e) {}
    if (!A.ctx) return;
    const t = ahora();
    if (CFG.silencio) {
      pararRedoble();
      A.maestro.gain.setTargetAtTime(0, t, .05);
      setTimeout(() => { try { if (CFG.silencio && A.ctx) A.ctx.suspend().catch(nada); } catch (e) {} }, 350);   // en silencio no gasta procesador
    } else {
      if (A.ctx.state !== 'running' && !oculto()) A.ctx.resume().catch(nada);
      A.maestro.gain.setTargetAtTime(.9, t, .08);
    }
  } catch (e) { falla(e); }
}
export const estaSilenciado = () => CFG.silencio;

/* que la música y el ambiente bajen un momento mientras celebra un efecto, y vuelvan solos */
function agachar(nivel, seg) {
  try { const t = ahora();
    for (const k of ['musica', 'ambiente']) { const p = A.agache[k] && A.agache[k].gain; if (!p) continue;
      p.cancelScheduledValues(t); p.setTargetAtTime(nivel, t, .06); p.setTargetAtTime(1, t + seg, .5); }
  } catch (e) { falla(e); }
}

/* ---------- voz de Maat: suena por el mismo AudioContext (Safari no deja sonar un <audio> nuevo fuera de un clic) ---------- */
const VOZBUF = new Map();
export const vozLista = () => listo();
export function vozDecodificar(url) {
  if (!A.ctx) return Promise.reject(new Error('sin contexto de audio'));
  if (VOZBUF.has(url)) return VOZBUF.get(url);
  const p = fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(b => new Promise((ok, no) => A.ctx.decodeAudioData(b, ok, no)));
  VOZBUF.set(url, p); p.catch(() => VOZBUF.delete(url)); return p;
}
/* la música y el ambiente bajan mientras habla Maat (seg) y vuelven solos; vozAgachar(0) los sube ya */
export function vozAgachar(seg) { if (seg > 0) agachar(.22, seg); else agachar(1, 0); }   // mientras habla Maat, la música y el ambiente bajan bastante
/* toca la voz; la música y el ambiente bajan mientras habla. Devuelve { parar() } */
export function vozTocar(buf) {
  if (!listo() || !buf) return null;
  try {
    const s = A.ctx.createBufferSource(), g = A.ctx.createGain(); s.buffer = buf; g.gain.value = 1.15;
    s.connect(g); g.connect(A.maestro); agachar(.22, buf.duration + .2); s.start();
    s.onended = () => { try { s.disconnect(); g.disconnect(); } catch (e) {} };
    return { parar() { try { s.onended = null; s.stop(); s.disconnect(); g.disconnect(); } catch (e) {} agachar(1, 0); } };
  } catch (e) { falla(e); return null; }
}

/* ---------- efectos grabados (ElevenLabs, voz/generar_sfx.py → audio/sfx-separa/) ----------
   Cada efecto busca su muestra: el nombre exacto, sus versiones («estallido-1», «estallido-2»…) o, para «caer», la del material.
   Al cargar se mide el pico y dónde empieza el sonido: se empareja el volumen (NIVEL es el pico que debe tener cada uno) y se
   recorta el silencio del comienzo para que suene justo a tiempo. Si una muestra no carga, suena el sintetizado de siempre. */
function cargarMuestras() {
  if (SFX.cargando || !A.ctx || typeof fetch === 'undefined') return; SFX.cargando = true;
  fetch(SFX.base + 'indice.json').then(r => r.json()).then(idx => Promise.all(Object.entries(idx).map(([id, v]) => SFX_SINTE.has(id) ? null :
    fetch(SFX.base + v.archivo).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => A.ctx.decodeAudioData(b, ok, no))).then(buf => {
      const d = buf.getChannelData(0); let pk = 0, ini = -1, s2 = 0;
      for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > pk) pk = x; s2 += x * x; if (ini < 0 && x > .02) ini = i; }
      if (pk < .003) return;
      SFX.buf[id] = buf; SFX.gan[id] = 1 / pk; SFX.ini[id] = Math.max(0, ini / buf.sampleRate - .008); SFX.rms[id] = Math.sqrt(s2 / d.length);
    }).catch(nada)))).catch(nada);
}
function muestra(nombre, op) {
  const base = ALIAS[nombre] || (nombre === 'caer' ? 'caer-' + ((op && op.mat) || 'plastico') : nombre);
  if (SFX.buf[base]) return base;
  const v = Object.keys(SFX.buf).filter(k => k.startsWith(base + '-'));
  if (v.length) return v[Math.floor(Math.random() * v.length)];
  return nombre === 'caer' && SFX.buf['caer-plastico'] ? 'caer-plastico' : null;
}
function tocarMuestra(o, id, nombre, op) {
  const c = A.ctx, b = SFX.buf[id], src = nodo(c.createBufferSource()), g = nodo(c.createGain()), t = ahora() + .005;
  src.buffer = b; src.playbackRate.value = Math.pow(2, (+op.tono || 0) / 12) * azar(.97, 1.03);
  g.gain.value = SFX.gan[id] * (NIVEL[nombre] ?? .3) * MEZCLA_EFECTOS; src.connect(g); g.connect(o);
  const off = SFX.ini[id] || 0; src.start(t, off); alTerminar(src, [src, g]);
  if (nombre === 'estallido' || nombre === 'aplausos' || nombre === 'fuegos') agachar(.55, Math.min(3, b.duration));
  const dura = (b.duration - off) / src.playbackRate.value;
  if (nombre === 'redoble') { const lim2 = lim(+(op && op.dur) || 1.5, .3, 6); try { g.gain.setValueAtTime(g.gain.value, t + lim2); g.gain.linearRampToValueAtTime(0, t + lim2 + .12); src.stop(t + lim2 + .15); } catch (e) {}
    return { dura: lim2 + .3, parar: () => { try { const tc = ahora(); g.gain.setTargetAtTime(0, tc, .02); src.stop(tc + .15); } catch (e) {} } }; }
  return dura;
}

/* ---------- piezas: cada nodo que se crea se suelta solo al terminar ---------- */
const nodo = x => { DIAG.nodos++; return x; };
function soltar(...ns) { for (const x of ns) { if (!x) continue; try { x.disconnect(); } catch (e) {} DIAG.nodos--; } }
function alTerminar(fuente, nodos) { DIAG.golpes++; fuente.onended = () => { DIAG.golpes--; soltar(...nodos); }; }

/* tono con envolvente: ataque lineal y caída exponencial, o sostenido (silbido) si «sost» */
function tono(dest, { t = ahora(), f = 440, f2 = null, desl = null, tipo = 'sine', dur = .2, a = .005, g = .2, det = 0, filtro = null, sost = false }) {
  const c = A.ctx, o = nodo(c.createOscillator()), e = nodo(c.createGain()); let fl = null;
  o.type = tipo; o.frequency.setValueAtTime(f, t); if (det) o.detune.setValueAtTime(det, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + (desl ?? dur));
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a);
  if (sost) { const r = Math.min(.08, dur * .35); e.gain.setValueAtTime(g, t + a + dur - r); e.gain.linearRampToValueAtTime(0, t + a + dur); }
  else e.gain.exponentialRampToValueAtTime(.0001, t + a + dur);
  if (filtro) { fl = nodo(c.createBiquadFilter()); fl.type = 'lowpass'; fl.frequency.value = filtro; o.connect(fl); fl.connect(e); } else o.connect(e);
  e.connect(dest); o.start(t); o.stop(t + a + dur + .05); alTerminar(o, [o, e, fl]);
  return o;
}
/* ruido filtrado con envolvente; el filtro puede barrer de f a f2 */
function ruido(dest, { t = ahora(), dur = .2, a = .004, g = .2, f = 1000, f2 = null, q = 1, tipo = 'bandpass', rosa = false, caida = 'exp' }) {
  const c = A.ctx, s = nodo(c.createBufferSource()), fl = nodo(c.createBiquadFilter()), e = nodo(c.createGain());
  s.buffer = rosa ? A.rosa : A.ruido; s.loop = true; fl.type = tipo; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + dur);
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a);
  if (caida === 'lin') e.gain.linearRampToValueAtTime(0, t + a + dur); else e.gain.exponentialRampToValueAtTime(.0001, t + a + dur);
  s.connect(fl); fl.connect(e); e.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + a + dur + .05); alTerminar(s, [s, fl, e]);
  return s;
}
/* tiple: cuerda pulsada (Karplus-Strong) calculada una vez por nota y guardada; se afina con playbackRate */
function cuerda(f) {
  const c = A.ctx, sr = c.sampleRate, N = Math.max(4, Math.floor(sr / f - .5));
  let b = A.pulsos.get(N);
  if (!b) {
    const L = Math.floor(sr * 1.8), buf = c.createBuffer(1, L, sr), y = buf.getChannelData(0);
    let lp = 0, m = 0;
    for (let i = 0; i < N; i++) { lp += (Math.random() * 2 - 1 - lp) * .55; y[i] = lp; m += lp; }   // púa suave: ruido algo opaco
    m /= N; for (let i = 0; i < N; i++) y[i] -= m;
    for (let i = N; i < L; i++) y[i] = .9968 * .5 * (y[i - N] + (i - N - 1 >= 0 ? y[i - N - 1] : 0));
    let pico = 1e-6; for (let i = 0; i < L; i++) pico = Math.max(pico, Math.abs(y[i]));
    const fin = Math.floor(sr * .03);
    for (let i = 0; i < L; i++) { y[i] /= pico; if (i < 24) y[i] *= i / 24; if (i > L - fin) y[i] *= (L - i) / fin; }
    b = { buf, real: sr / (N + .5) };
    if (A.pulsos.size > 48) A.pulsos.delete(A.pulsos.keys().next().value);
    A.pulsos.set(N, b);
  }
  return b;
}
function pulsada(dest, { t = ahora(), f = 440, g = .1, dur = 1.2 }) {
  const c = A.ctx, cu = cuerda(f), s = nodo(c.createBufferSource()), fl = nodo(c.createBiquadFilter()), e = nodo(c.createGain());
  s.buffer = cu.buf; s.playbackRate.value = f / cu.real;
  fl.type = 'lowpass'; fl.frequency.value = Math.min(6000, f * 7); fl.Q.value = .5;
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .003); e.gain.setTargetAtTime(0, t + dur * .75, dur * .06 + .01);
  s.connect(fl); fl.connect(e); e.connect(dest); s.start(t); s.stop(t + dur + .1); alTerminar(s, [s, fl, e]);
  return s;
}
/* piano de fieltro: fundamental doble (un poco desafinada, da calidez), parciales que se apagan y un martillo blando */
function piano(dest, { t = ahora(), f = 440, g = .08, dur = 1.4 }) {
  const c = A.ctx, lp = nodo(c.createBiquadFilter()), e = nodo(c.createGain()), os = [];
  lp.type = 'lowpass'; lp.Q.value = .3;
  lp.frequency.setValueAtTime(Math.min(5000, f * 6), t); lp.frequency.exponentialRampToValueAtTime(Math.max(260, f * 1.8), t + Math.min(.9, dur * .7));
  const k = Math.min(.18, dur * .3);
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .007); e.gain.exponentialRampToValueAtTime(g * .45, t + k); e.gain.exponentialRampToValueAtTime(.0001, t + dur);
  for (const [r, gg, det] of [[1, .5, -4], [1, .5, 4], [2, .22, 0], [3, .07, 0]]) {
    const o = nodo(c.createOscillator()), og = nodo(c.createGain()); o.frequency.value = f * r; o.detune.value = det; og.gain.value = gg;
    o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + .05); os.push(o, og);
  }
  lp.connect(e); e.connect(dest); alTerminar(os[0], [...os, lp, e]);
  ruido(dest, { t, dur: .025, g: g * .18, f: 900, tipo: 'lowpass' });
}
/* kalimba: senoidal redonda, un parcial alto que se apaga enseguida y el toque del pulgar */
function kalimba(dest, { t = ahora(), f = 880, g = .08, dur = 1.3 }) {
  tono(dest, { t, f, g, dur, a: .003 });
  if (f * 5.9 < 12000) tono(dest, { t, f: f * 5.9, g: g * .16, dur: .09, a: .002 });
  tono(dest, { t, f: f * 2, g: g * .07, dur: .3, a: .003 });
  ruido(dest, { t, dur: .006, g: g * .25, f: 2200, q: 1.2 });
}
/* campanita de mostrador: parciales inarmónicos con caídas distintas */
function campana(dest, { t = ahora(), f = 1318.5, g = .07, largo = 1 }) {
  for (const [r, gg, d] of [[1, 1, 2.2], [2.76, .42, 1], [5.4, .2, .4], [8.93, .08, .16]]) if (f * r < 14000) tono(dest, { t, f: f * r, g: g * gg, dur: d * largo, a: .002 });
  ruido(dest, { t, dur: .012, g: g * .4, f: 4000, tipo: 'highpass' });
}
/* bajo redondo: senoidal y un poco de segundo armónico para que se oiga en parlantes pequeños */
function bajo(dest, { t = ahora(), f = 87.3, g = .16, dur = .6 }) {
  const c = A.ctx, lp = nodo(c.createBiquadFilter()), e = nodo(c.createGain()), o1 = nodo(c.createOscillator()), o2 = nodo(c.createOscillator()), g2 = nodo(c.createGain());
  lp.type = 'lowpass'; lp.frequency.value = 800; o1.frequency.value = f; o2.type = 'triangle'; o2.frequency.value = f * 2; g2.gain.value = .22;
  const k = Math.min(.25, dur * .5);
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .01); e.gain.exponentialRampToValueAtTime(g * .55, t + k); e.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(e); e.connect(dest);
  o1.start(t); o2.start(t); o1.stop(t + dur + .05); o2.stop(t + dur + .05); alTerminar(o1, [o1, o2, g2, lp, e]);
}
/* metal suave para la fanfarria: dos sierras desafinadas con un filtro que abre y cierra (nada de 8 bits) */
function bronce(dest, { t = ahora(), f = 523.3, g = .06, dur = .5 }) {
  const c = A.ctx, lp = nodo(c.createBiquadFilter()), e = nodo(c.createGain()), ns = [lp, e], os = [];
  lp.type = 'lowpass'; lp.Q.value = 1.2;
  lp.frequency.setValueAtTime(f * 1.2, t); lp.frequency.exponentialRampToValueAtTime(Math.min(4200, f * 5), t + .07); lp.frequency.exponentialRampToValueAtTime(Math.min(2400, f * 2.4), t + .07 + dur * .6);
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .035); e.gain.linearRampToValueAtTime(g * .85, t + dur); e.gain.exponentialRampToValueAtTime(.0001, t + dur + .28);
  for (const det of [-7, 7]) { const o = nodo(c.createOscillator()); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); os.push(o); }
  const s = nodo(c.createOscillator()), sg = nodo(c.createGain()); s.frequency.value = f; sg.gain.value = .35; s.connect(sg); sg.connect(e); os.push(s); ns.push(sg);
  lp.connect(e); e.connect(dest);
  for (const o of os) { o.start(t); o.stop(t + dur + .32); }
  alTerminar(os[0], [...os, ...ns]);
}
/* colchón: triangulares desafinadas por un filtro suave, que entran y salen despacio */
function pad(dest, { t = ahora(), notas = [60, 64, 67], dur = 1, g = .02, ataque = .3 }) {
  const c = A.ctx, lp = nodo(c.createBiquadFilter()), e = nodo(c.createGain()), os = [];
  lp.type = 'lowpass'; lp.frequency.value = 1400;
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + ataque); e.gain.setValueAtTime(g, t + Math.max(ataque, dur)); e.gain.linearRampToValueAtTime(0, t + Math.max(ataque, dur) + .5);
  for (const n of notas) for (const det of [-7, 7]) { const o = nodo(c.createOscillator()); o.type = 'triangle'; o.frequency.value = mid(n); o.detune.value = det; o.connect(lp); os.push(o); }
  lp.connect(e); e.connect(dest);
  for (const o of os) { o.start(t); o.stop(t + Math.max(ataque, dur) + .6); }
  alTerminar(os[0], [...os, lp, e]);
}
/* percusión suave */
function bombo(dest, t, g = .2) { tono(dest, { t, f: 125, f2: 46, desl: .09, dur: .28, g, a: .003 }); ruido(dest, { t, dur: .006, g: g * .12, f: 1800, q: 1 }); }
function chasquido(dest, t, g = .06) { ruido(dest, { t, dur: .045, a: .001, g, f: 1900, q: 1.3 }); tono(dest, { t, f: 330, dur: .03, g: g * .3, a: .001, tipo: 'triangle' }); }
function palmas(dest, t, g = .08) { for (const k of [0, .011, .022]) ruido(dest, { t: t + k, dur: .012, a: .001, g, f: 1250, q: 1 }); ruido(dest, { t: t + .03, dur: .1, a: .001, g: g * .5, f: 1150, q: .8 }); }
function maraca(dest, t, g = .015) { ruido(dest, { t, dur: .04, a: .008, g, f: 6200, tipo: 'highpass' }); }

/* murmullo de una persona: sierra por dos formantes (vocales) que cambian con cada sílaba, lejos y sin palabras */
const VOCALES = [[730, 1090], [530, 1840], [290, 2250], [570, 860], [320, 900], [450, 1500], [400, 1700]];
function voz(dest, { t = ahora(), f0 = 120, silabas = 6, g = .1, risa = false, esc = 1, brillo = 1500, vocal = null, salto = [.9, 1.22] }) {
  const c = A.ctx, o = nodo(c.createOscillator()), f1 = nodo(c.createBiquadFilter()), f2 = nodo(c.createBiquadFilter()), g2 = nodo(c.createGain()), env = nodo(c.createGain()), lp = nodo(c.createBiquadFilter());
  o.type = 'sawtooth'; f1.type = 'bandpass'; f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 7; g2.gain.value = .55; lp.type = 'lowpass'; lp.frequency.value = brillo;
  o.connect(f1); o.connect(f2); f1.connect(env); f2.connect(g2); g2.connect(env); env.connect(lp); lp.connect(dest);
  env.gain.setValueAtTime(0, t); o.frequency.setValueAtTime(f0, t); f1.frequency.setValueAtTime(500, t); f2.frequency.setValueAtTime(1500, t);
  let tt = t;
  for (let i = 0; i < silabas; i++) {
    const d = risa ? azar(.1, .13) : azar(.09, .2), v = vocal || (risa ? VOCALES[0] : elegir(VOCALES)), ultima = i === silabas - 1;
    const fp = risa ? f0 * (1.4 - i * .05) : f0 * (ultima ? .8 : azar(salto[0], salto[1]));
    o.frequency.setTargetAtTime(fp, tt, .03);
    f1.frequency.setTargetAtTime(v[0] * esc, tt, .02); f2.frequency.setTargetAtTime(v[1] * esc, tt, .02);
    env.gain.setTargetAtTime(g * azar(.6, 1), tt, .015); env.gain.setTargetAtTime(0, tt + d * .75, .025);
    tt += d + (risa ? .035 : (Math.random() < .2 ? azar(.08, .22) : .02));
  }
  o.start(t); o.stop(tt + .35); alTerminar(o, [o, f1, f2, g2, env, lp]);
  return tt - t;
}

/* ---------- efectos ----------
   Cada uno recibe la salida «o» (volumen y paneo) y devuelve cuánto dura (o {dura, parar}). */
const st = op => Math.pow(2, (+(op && op.tono) || 0) / 12);

/* caída a la caneca según el material: el aire de la caída (≈0,08 s) y el golpe, que suena a lo que es */
function aire(o, t, g = .03) { ruido(o, { t, dur: .08, a: .025, g, f: 1300, f2: 700, q: .8, caida: 'lin' }); }
const CAIDA = {
  // botella o tarro hueco: «toc» de plástico con su resonancia, y rebota tres veces cada vez más corto
  plastico(o, t) { aire(o, t); const k = azar(.9, 1.1);
    [[0, 1], [.17, .5], [.28, .28], [.34, .14]].forEach(([d, v]) => { const x = t + .08 + d;
      ruido(o, { t: x, dur: .025, g: .14 * v, f: 1700 * k, q: 1.8 });
      for (const [f, du, g] of [[620, .09, .07], [1150, .06, .04], [1900, .04, .02]]) tono(o, { t: x, f: f * k, dur: du, g: g * v, a: .001 }); });
    return .8; },
  // frasco de vidrio: tintineo claro con cola larga y un toque grave contra el fondo; no se rompe
  vidrio(o, t) { aire(o, t); const k = azar(.94, 1.06);
    [[0, 1], [.15, .4]].forEach(([d, v]) => { const x = t + .08 + d;
      for (const [r, du, g] of [[1, .7, .045], [2.32, .45, .025], [3.6, .28, .016], [5.1, .16, .009]]) tono(o, { t: x, f: 1250 * k * r, dur: du, g: g * v, a: .001 });
      ruido(o, { t: x, dur: .04, g: .08 * v, f: 320, tipo: 'lowpass' }); });
    return 1.2; },
  // lata: repica rápido, con parciales de metal delgado, y se queda quieta
  metal(o, t) { aire(o, t); const k = azar(.92, 1.08); let x = t + .08, d = .09;
    for (let i = 0; i < 6; i++) { const v = Math.pow(.62, i);
      for (const [r, du, g] of [[1, .22, .035], [1.58, .16, .025], [2.31, .12, .018], [3.42, .08, .012]]) tono(o, { t: x, f: 930 * k * r * azar(.99, 1.01), dur: du, g: g * v, a: .001 });
      ruido(o, { t: x, dur: .012, g: .09 * v, f: 4200, q: 1.2 }); x += d; d *= .72; }
    return .9; },
  // papel o cartón: un golpe sordo de cartón y el papel que cruje y se acomoda
  papel(o, t) { aire(o, t, .035); const x = t + .08;
    ruido(o, { t: x, dur: .06, g: .12, f: 380, tipo: 'lowpass' }); ruido(o, { t: x, dur: .03, g: .04, f: 1100, q: 1 });
    for (let i = 0; i < 9; i++) ruido(o, { t: x + .02 + azar(0, .32), dur: azar(.015, .04), g: azar(.015, .045), f: azar(2500, 6500), q: azar(.8, 2) });
    return .7; },
  // orgánico: «plof» blando y húmedo, con una burbujita
  organico(o, t) { aire(o, t, .025); const x = t + .08;
    tono(o, { t: x, f: 160, f2: 70, desl: .1, dur: .16, g: .2, a: .006 });
    ruido(o, { t: x, dur: .12, a: .008, g: .12, f: 700, f2: 250, q: 1.2 });
    ruido(o, { t: x + .04, dur: .2, a: .02, g: .03, f: 1800, f2: 800, q: 2, caida: 'lin' });
    tono(o, { t: x + .09, f: 380, f2: 620, desl: .05, dur: .06, g: .02, a: .004 });
    return .7; },
  // ropa o tela: sordo y suave, sin agudos, con el roce de la tela
  textil(o, t) { aire(o, t, .02); const x = t + .08;
    ruido(o, { t: x, dur: .14, a: .015, g: .22, f: 220, tipo: 'lowpass', rosa: true });
    ruido(o, { t: x - .02, dur: .22, a: .04, g: .025, f: 800, q: .5, caida: 'lin' });
    return .6; },
  // papel higiénico o pañal: casi nada, un roce blandito
  sanitario(o, t) { const x = t + .06;
    ruido(o, { t, dur: .08, a: .03, g: .012, f: 1000, q: .6, caida: 'lin' });
    ruido(o, { t: x, dur: .08, a: .012, g: .06, f: 500, tipo: 'lowpass', rosa: true });
    for (let i = 0; i < 2; i++) ruido(o, { t: x + azar(.01, .12), dur: .02, g: .008, f: 3000, q: 1 });
    return .5; },
  // aparato: plástico duro que golpea y piezas sueltas que traquetean adentro
  electronico(o, t) { aire(o, t); const x = t + .08, k = azar(.95, 1.05);
    ruido(o, { t: x, dur: .02, g: .16, f: 2500 * k, q: 2 }); ruido(o, { t: x, dur: .06, g: .12, f: 300, tipo: 'lowpass' });
    for (const [f, du, g] of [[1400, .05, .045], [2150, .035, .025]]) tono(o, { t: x, f: f * k, dur: du, g, a: .001 });
    for (let i = 0; i < 7; i++) { const y = x + .02 + azar(0, .28); ruido(o, { t: y, dur: .01, g: azar(.02, .05), f: azar(3000, 5200), q: 3 }); }
    tono(o, { t: x + .12, f: 3100 * k, dur: .12, g: .008, a: .001 });
    return .7; },
  // madera: golpe seco con un rebotico
  madera(o, t) { aire(o, t); const k = azar(.93, 1.07);
    [[0, 1], [.12, .35]].forEach(([d, v]) => { const x = t + .08 + d;
      tono(o, { t: x, f: 380 * k, f2: 300 * k, desl: .06, dur: .08, g: .18 * v, a: .001 });
      tono(o, { t: x, f: 1150 * k, dur: .03, g: .04 * v, a: .001 }); ruido(o, { t: x, dur: .015, g: .07 * v, f: 1200, q: 2 }); });
    return .6; },
  // pilas o bombillo: algo pequeño que se pone con cuidado; un tintineo mínimo
  peligroso(o, t) { const x = t + .1, k = azar(.95, 1.05);
    ruido(o, { t, dur: .06, a: .03, g: .01, f: 1500, q: .7, caida: 'lin' });
    [[0, 1], [.07, .5]].forEach(([d, v]) => { ruido(o, { t: x + d, dur: .008, g: .04 * v, f: 4500, q: 3 }); tono(o, { t: x + d, f: 3200 * k, dur: .09, g: .012 * v, a: .001 }); });
    tono(o, { t: x + .03, f: 2600 * k, dur: .35, g: .008, a: .002 }); tono(o, { t: x + .03, f: 2600 * k * 2.4, dur: .18, g: .003, a: .002 });
    return .7; },
};
export const MATERIALES = Object.keys(CAIDA);

/* silbato de árbitro: tono alto con la bolita que vibra (trino) y el soplo */
function silbato(o, t, dur) {
  const c = A.ctx, s = nodo(c.createOscillator()), m = nodo(c.createOscillator()), mg = nodo(c.createGain()), am = nodo(c.createGain()), amg = nodo(c.createGain()), e = nodo(c.createGain()), fl = nodo(c.createBiquadFilter());
  s.frequency.setValueAtTime(2750, t); s.frequency.linearRampToValueAtTime(2900, t + .05);
  m.frequency.value = 38; mg.gain.value = 110; m.connect(mg); mg.connect(s.frequency);       // la bolita
  am.gain.value = .75; amg.gain.value = .25; m.connect(amg); amg.connect(am.gain);
  fl.type = 'lowpass'; fl.frequency.value = 6000;
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.06, t + .025); e.gain.setValueAtTime(.06, t + dur - .05); e.gain.linearRampToValueAtTime(0, t + dur);
  s.connect(am); am.connect(fl); fl.connect(e); e.connect(o);
  s.start(t); m.start(t); s.stop(t + dur + .05); m.stop(t + dur + .05); alTerminar(s, [s, m, mg, am, amg, e, fl]);
  ruido(o, { t, dur: dur - .03, a: .02, g: .02, f: 2900, q: 1.5, caida: 'lin' });
}
let tictac = 0;
const EF = {
  // un toque de madera: cuerpo grave, borde y el clic del dedo
  boton(o) { const t = ahora() + .005, k = azar(.97, 1.03);
    tono(o, { t, f: 620 * k, f2: 480 * k, desl: .05, dur: .07, g: .16, a: .002 });
    tono(o, { t, f: 1710 * k, dur: .025, g: .035, a: .001 });
    ruido(o, { t, dur: .008, g: .05, f: 3200, q: 1.2 });
    return .2; },
  hover(o) { const t = ahora() + .005; tono(o, { t, f: 1480 * azar(.98, 1.02), dur: .04, g: .018, a: .006 }); return .1; },
  // levantar un residuo: el aire que sube y un «up» redondo
  tomar(o) { const t = ahora() + .005;
    ruido(o, { t, dur: .16, a: .04, g: .07, f: 700, f2: 2600, q: 1.1, caida: 'lin' });
    tono(o, { t: t + .02, f: 440, f2: 760, desl: .08, dur: .1, g: .07, a: .01 });
    return .35; },
  // caneca blanca: plástico o papel contra una caneca hueca, y el papel que se acomoda
  soltar_blanco(o) { const t = ahora() + .005, k = azar(.95, 1.05), g = t + .1;
    ruido(o, { t, dur: .1, a: .03, g: .04, f: 1800, f2: 900, q: .8, caida: 'lin' });
    ruido(o, { t: g, dur: .05, g: .16, f: 1400 * k, q: 1.6 });
    for (const [f, d, gg] of [[310, .18, .09], [520, .12, .05], [870, .08, .03]]) tono(o, { t: g, f: f * k, dur: d, g: gg, a: .002 });
    for (let i = 0; i < 5; i++) ruido(o, { t: g + .03 + i * azar(.025, .05), dur: azar(.015, .035), g: azar(.02, .05), f: azar(3000, 6000), q: 1.4 });
    return .8; },
  // caneca negra: la bolsa cae sorda y cruje
  soltar_negro(o) { const t = ahora() + .005, g = t + .09;
    ruido(o, { t, dur: .09, a: .03, g: .03, f: 1200, f2: 600, q: .7, caida: 'lin' });
    ruido(o, { t: g, dur: .14, a: .004, g: .3, f: 170, tipo: 'lowpass', rosa: true });
    tono(o, { t: g, f: 95, f2: 60, dur: .14, g: .14 });
    for (let i = 0; i < 12; i++) ruido(o, { t: g + azar(0, .32), dur: azar(.008, .025), g: azar(.015, .045), f: azar(2500, 7000), q: azar(.8, 2.5) });
    return .8; },
  // caneca verde: un «plof» blando y húmedo, con una burbujita
  soltar_verde(o) { const t = ahora() + .005, g = t + .1;
    ruido(o, { t, dur: .1, a: .03, g: .025, f: 900, f2: 500, q: .7, caida: 'lin' });
    tono(o, { t: g, f: 160, f2: 70, desl: .1, dur: .16, g: .2, a: .006 });
    ruido(o, { t: g, dur: .12, a: .008, g: .12, f: 700, f2: 250, q: 1.2 });
    ruido(o, { t: g + .04, dur: .2, a: .02, g: .03, f: 1800, f2: 800, q: 2, caida: 'lin' });
    tono(o, { t: g + .09, f: 380, f2: 620, desl: .05, dur: .06, g: .02, a: .004 });
    return .8; },
  // punto posconsumo: metal o vidrio que tintinea y rebota dos veces
  soltar_especial(o) { const t = ahora() + .005, g = t + .1, k = azar(.96, 1.04);
    ruido(o, { t, dur: .1, a: .03, g: .025, f: 1500, f2: 800, q: .8, caida: 'lin' });
    const clin = (x, v) => {
      for (const [r, d, gg] of [[1, .5, .05], [2.41, .32, .03], [3.87, .2, .022], [5.53, .12, .012]]) tono(o, { t: x, f: 1560 * k * r, dur: d, g: gg * v, a: .001 });
      ruido(o, { t: x, dur: .01, g: .07 * v, f: 5000, q: 1 }); ruido(o, { t: x, dur: .05, g: .1 * v, f: 260, tipo: 'lowpass' }); };
    clin(g, 1); clin(g + .13, .45); clin(g + .21, .2);
    return 1.1; },
  // acierto: rasgueo de tiple en Fa mayor y dos notas de kalimba que suben
  acierto(o, op) { const t = ahora() + .01, s = st(op);
    [65, 69, 72, 77].forEach((n, i) => pulsada(o, { t: t + i * .022, f: mid(n) * s, g: .1, dur: 1.2 }));
    kalimba(o, { t: t + .12, f: mid(81) * s, g: .09 }); kalimba(o, { t: t + .24, f: mid(84) * s, g: .09, dur: 1.6 });
    agachar(.8, .7); return 2; },
  // error: un «oh-oh» de piano en mayor (Mi → Do), suave, y un golpecito de madera; acompaña, no regaña
  error(o, op) { const t = ahora() + .01, s = st(op);
    piano(o, { t, f: mid(64) * s, g: .09, dur: .7 }); piano(o, { t: t + .2, f: mid(60) * s, g: .08, dur: 1 });
    tono(o, { t: t + .2, f: 196 * s, f2: 180 * s, dur: .2, g: .05, a: .005, tipo: 'triangle', filtro: 600 });
    return 1.4; },
  // momento de decisión: un colchón abierto (Do sus2) y dos notas que preguntan
  momento(o) { const t = ahora() + .01;
    pad(o, { t, notas: [60, 62, 67, 72], dur: 1.1, g: .025, ataque: .35 });
    kalimba(o, { t: t + .05, f: mid(79), g: .08 }); kalimba(o, { t: t + .25, f: mid(86), g: .075, dur: 1.5 });
    ruido(o, { t, dur: .4, a: .2, g: .02, f: 2500, f2: 5000, q: .8, caida: 'lin' });
    agachar(.75, 1.2); return 2.2; },
  // cambio de equipo: soplo corto y la campanita de mostrador, «¡siguiente!»
  turno(o) { const t = ahora() + .01;
    ruido(o, { t, dur: .3, a: .12, g: .03, f: 500, f2: 2000, q: .9, caida: 'lin' });
    campana(o, { t: t + .18, f: 1318.5, g: .07 });
    kalimba(o, { t: t + .3, f: mid(72), g: .05 }); kalimba(o, { t: t + .42, f: mid(77), g: .055 });
    return 2.7; },
  // racha: escalera de kalimba que sube, un rasgueo y un destello de campana
  racha(o) { const t = ahora() + .01;
    [77, 79, 81, 84, 86, 89].forEach((n, i) => kalimba(o, { t: t + i * .065, f: mid(n), g: .06 + i * .006, dur: 1 }));
    ruido(o, { t, dur: .45, a: .3, g: .03, f: 1200, f2: 6000, q: .7, caida: 'lin' });
    [53, 65, 69, 72, 77].forEach((n, i) => pulsada(o, { t: t + .4 + i * .018, f: mid(n), g: .08, dur: 1.4 }));
    campana(o, { t: t + .42, f: 1760, g: .035 });
    agachar(.6, 1.4); return 2.6; },
  // pasar de un ambiente a otro: un remolino de aire que cruza y dos notas de llegada
  transicion(o) { const t = ahora() + .01, c = A.ctx;
    const p = nodo(c.createStereoPanner()); p.pan.setValueAtTime(-.8, t); p.pan.linearRampToValueAtTime(.8, t + 1); p.connect(o);
    ruido(p, { t, dur: .5, a: .45, g: .09, f: 350, f2: 2600, q: 1.2, caida: 'lin', rosa: true });
    pad(o, { t: t + .1, notas: [57, 60, 64, 67], dur: .9, g: .018, ataque: .4 });
    kalimba(o, { t: t + .85, f: mid(77), g: .06, dur: 1.4 }); kalimba(o, { t: t + .95, f: mid(84), g: .045, dur: 1.4 });
    setTimeout(() => soltar(p), 2800); return 2.4; },
  // tapa de caneca de pedal: el pedal, la bisagra y la tapa que topa arriba
  tapa(o) { const t = ahora() + .005, x = t + .17;
    ruido(o, { t, dur: .04, g: .12, f: 300, tipo: 'lowpass' }); ruido(o, { t, dur: .01, g: .04, f: 2400, q: 2 });
    ruido(o, { t: t + .05, dur: .12, a: .03, g: .02, f: 1400, f2: 1900, q: 6, caida: 'lin' });
    ruido(o, { t: x, dur: .02, g: .1, f: 1100, q: 1.5 });
    for (const [f, d, g] of [[420, .12, .06], [690, .08, .03]]) tono(o, { t: x, f, dur: d, g, a: .002 });
    return .6; },
  // Maat empieza a hablar: una burbujita muy suave
  globo(o) { const t = ahora() + .005, k = azar(.96, 1.04);
    tono(o, { t, f: 620 * k, f2: 1180 * k, desl: .05, dur: .07, g: .035, a: .004 }); tono(o, { t: t + .045, f: 1860 * k, dur: .05, g: .008, a: .003 });
    return .25; },
  // caída a la caneca según el material (opciones.mat)
  caer(o, op) { const f = CAIDA[op && op.mat] || CAIDA.plastico; return f(o, ahora() + .005); },
  // vaciar: el líquido que cae al lavaplatos, con gorgoteo, ~0,8 s
  vaciar(o) { const t = ahora() + .01;
    ruido(o, { t, dur: .7, a: .06, g: .09, f: 900, f2: 1500, q: 1.4, caida: 'lin' });                // el chorro
    ruido(o, { t, dur: .75, a: .05, g: .05, f: 350, tipo: 'lowpass', rosa: true, caida: 'lin' });      // el cuerpo del agua
    for (let i = 0; i < 22; i++) { const x = t + .05 + azar(0, .7), f = azar(300, 900); tono(o, { t: x, f, f2: f * azar(1.5, 2.2), desl: .03, dur: .04, g: azar(.01, .025), a: .003 }); }
    return 1.1; },
  // lavar: chorro de agua y el frote de la esponja, ~1 s
  lavar(o) { const t = ahora() + .01;
    ruido(o, { t, dur: .85, a: .08, g: .06, f: 2800, q: .6, caida: 'lin' });
    ruido(o, { t, dur: .85, a: .08, g: .03, f: 5000, tipo: 'highpass', caida: 'lin' });
    for (let i = 0; i < 5; i++) { const x = t + .1 + i * .16, p = i % 2 ? .3 : -.3, pn = nodo(A.ctx.createStereoPanner()); pn.pan.value = p; pn.connect(o);
      ruido(pn, { t: x, dur: .1, a: .04, g: .04, f: azar(1300, 2000), q: 1.2, caida: 'lin' }); setTimeout(() => soltar(pn), 1800); }
    for (let i = 0; i < 8; i++) { const x = t + azar(.1, .9), f = azar(500, 1100); tono(o, { t: x, f, f2: f * 1.8, desl: .03, dur: .035, g: .01, a: .003 }); }
    return 1.3; },
  // pitazo inicial del árbitro
  pitazo(o) { silbato(o, ahora() + .01, .55); return .9; },
  // fin del turno: doble pitazo corto
  fin_turno(o) { const t = ahora() + .01; silbato(o, t, .17); silbato(o, t + .27, .22); return .8; },
  // un tic del reloj de los últimos 10 segundos (alterna tic y tac en cada llamada)
  tic(o) { const t = ahora() + .005, alto = tictac++ % 2 === 0;
    ruido(o, { t, dur: .012, g: .09, f: alto ? 2400 : 1900, q: 3 });
    tono(o, { t, f: alto ? 1180 : 940, dur: .04, g: .06, a: .001 }); tono(o, { t, f: alto ? 480 : 400, dur: .05, g: .04, a: .001 });
    return .2; },
  // pierden puntos: dos notas que bajan y un deslizamiento corto
  resta(o) { const t = ahora() + .01;
    pulsada(o, { t, f: mid(72), g: .08, dur: .5 }); pulsada(o, { t: t + .12, f: mid(67), g: .08, dur: .7 });
    tono(o, { t: t + .02, f: 700, f2: 330, desl: .3, dur: .32, g: .04, a: .01, tipo: 'triangle', filtro: 1400 });
    return 1; },
  // redoble: caja que crece y un timbal grave debajo; se corta con la función que devuelve sfx o con pararRedoble()
  redoble(o, op) {
    const c = A.ctx, t = ahora() + .02, dura = lim(+(op && op.dur) || 1.5, .3, 6), fuentes = [];
    let x = t, i = 0;
    while (x < t + dura) { const p = (x - t) / dura, g = (.03 + .08 * p * p) * (i % 2 ? .85 : 1);
      fuentes.push(ruido(o, { t: x, dur: .06, a: .002, g, f: 2300 + (i % 2) * 300, q: .9 }));
      fuentes.push(tono(o, { t: x, f: 190 + (i % 2) * 12, dur: .05, g: g * .35, a: .002 }));
      x += azar(.92, 1.08) / (22 + 8 * p); i++; }
    const tim = nodo(c.createOscillator()), te = nodo(c.createGain()), tr = nodo(c.createOscillator()), tg = nodo(c.createGain());
    tim.frequency.value = 87.3; tr.frequency.value = 13; tg.gain.value = .25;      // trémolo de las baquetas del timbal
    te.gain.setValueAtTime(0, t); te.gain.linearRampToValueAtTime(.12, t + dura); te.gain.linearRampToValueAtTime(0, t + dura + .12);
    const tm = nodo(c.createGain()); tm.gain.value = 1; tr.connect(tg); tg.connect(tm.gain);
    tim.connect(tm); tm.connect(te); te.connect(o); tim.start(t); tr.start(t); tim.stop(t + dura + .15); tr.stop(t + dura + .15);
    alTerminar(tim, [tim, tr, tg, tm, te]); fuentes.push(tim, tr);
    const parar = () => { try { const tc = ahora();
      if (o.gain.cancelAndHoldAtTime) o.gain.cancelAndHoldAtTime(tc); else { const v = o.gain.value; o.gain.cancelScheduledValues(tc); o.gain.setValueAtTime(v, tc); }
      o.gain.setTargetAtTime(0, tc, .02);
      for (const s of fuentes) try { s.stop(tc + .15); } catch (e) {} } catch (e) {} };
    return { dura: dura + .3, parar }; },
  // aplausos: once personas que aplauden a su ritmo, cada una en su lugar, y un lecho que las funde
  aplausos(o) { const t = ahora() + .02, c = A.ctx, dura = 3.4, ns = [];
    ruido(o, { t, dur: dura, a: .5, g: .04, f: 1600, q: .6, caida: 'lin' });
    for (let p = 0; p < 11; p++) {
      const pn = nodo(c.createStereoPanner()); pn.pan.value = azar(-.85, .85); pn.connect(o); ns.push(pn);
      const ini = azar(0, .35), fin = azar(2.3, 3.3), ritmo = azar(3.6, 5.4), f = azar(900, 2300), vol = azar(.5, 1);
      for (let x = ini; x < fin; x += azar(.9, 1.1) / ritmo) { const env = Math.min(1, (x + .1) / .4) * Math.min(1, (fin - x) / .8);
        ruido(pn, { t: t + x, dur: azar(.02, .035), a: .001, g: .1 * vol * env + .004, f: f * azar(.93, 1.07), q: .9 }); }
    }
    setTimeout(() => soltar(...ns), (dura + 1.5) * 1000);
    agachar(.5, 3); return dura + 1; },
  // fanfarria de cierre: arpegio de metales suaves que sube a un Fa mayor, timbal, platillo y destellos de kalimba
  fanfarria(o) { const t = ahora() + .02, T = t + .51;
    [[0, 72, .16], [.17, 77, .16], [.34, 81, .16], [.51, 84, 1.6]].forEach(([d, n, du]) => bronce(o, { t: t + d, f: mid(n), g: .07, dur: du }));
    for (const n of [65, 69, 72]) bronce(o, { t: T, f: mid(n), g: .045, dur: 1.6 });
    bajo(o, { t: T, f: mid(41), g: .2, dur: 1.9 });
    tono(o, { t: T, f: mid(41) * 1.04, f2: mid(41), desl: .15, dur: 1, g: .18, a: .004 }); ruido(o, { t: T, dur: .08, g: .15, f: 200, tipo: 'lowpass', rosa: true });
    ruido(o, { t: T, dur: 2, a: .01, g: .04, f: 7000, tipo: 'highpass' });
    [89, 93, 96].forEach((n, i) => kalimba(o, { t: T + .2 + i * .08, f: mid(n), g: .04 }));
    agachar(.3, 2.6); return 3.2; },
  // fuegos artificiales: el cohete que sube silbando y el estallido (golpe grave, soplo y chisporroteo que cae)
  cohete(o) { const t = ahora() + .01, k = azar(.9, 1.15);
    tono(o, { t, f: 700 * k, f2: 2100 * k, desl: .9, dur: .95, g: .022, a: .05, tipo: 'sine' });
    ruido(o, { t, dur: .9, a: .08, g: .025, f: 2600, f2: 5200, q: 1.4, caida: 'lin' });
    return 1.1; },
  fuegos(o) { [0, .9, 2.1].forEach(d => setTimeout(() => { try { EF.estallido(o); } catch (e) {} }, d * 1000)); return 3.5; },
  estallido(o) { const t = ahora() + .01;
    tono(o, { t, f: 95, f2: 38, desl: .45, dur: .7, g: .22, a: .003 });
    ruido(o, { t, dur: .55, a: .003, g: .2, f: 380, tipo: 'lowpass', rosa: true });
    ruido(o, { t, dur: 1.2, a: .01, g: .035, f: 1800, q: .6, caida: 'lin' });
    for (let i = 0; i < 22; i++) { const x = t + .18 + Math.pow(Math.random(), 1.6) * 1.2; ruido(o, { t: x, dur: azar(.012, .03), a: .001, g: azar(.02, .05) * (1 - (x - t) / 1.6), f: azar(3500, 7000), q: 1.2, tipo: 'bandpass' }); }
    agachar(.7, .6); return 1.8; },
};
export const EFECTOS = Object.keys(EF);

const ultimo = {};
export function sfx(nombre, opciones = {}) {
  try {
    if (!A.ctx || !EF[nombre] || CFG.silencio) return nada;
    const op = opciones || {};
    if (A.ctx.state !== 'running') {   // el contexto se está despertando: suena apenas pueda
      if (oculto()) return nada;
      A.ctx.resume().then(() => { if (listo()) sfx(nombre, op); }).catch(nada);
      return nombre === 'redoble' ? pararRedoble : nada;
    }
    const ms = performance.now(); if (ms - (ultimo[nombre] || 0) < (nombre === 'hover' ? 70 : 25)) return nada; ultimo[nombre] = ms;
    if (DIAG.golpes > 220 && nombre !== 'redoble') return nada;   // nunca más de esto a la vez
    if (nombre === 'redoble') pararRedoble();
    const c = A.ctx, g = nodo(c.createGain()), pn = nodo(c.createStereoPanner());
    g.gain.value = lim(op.vol ?? 1, 0, 2); pn.pan.value = lim(+op.pan || 0, -1, 1); g.connect(pn); pn.connect(A.bus.efectos);
    let r;
    const mu = muestra(nombre, op);
    try { r = mu ? tocarMuestra(g, mu, nombre, op) : EF[nombre](g, op); } catch (e) { falla(e); r = 1; }
    const dura = typeof r === 'number' ? r : (r && r.dura) || 2;
    setTimeout(() => soltar(g, pn), (dura + .6) * 1000);
    DIAG.cuenta[nombre] = (DIAG.cuenta[nombre] || 0) + 1;
    if (r && r.parar) { const parar = () => { r.parar(); if (A.redoble === parar) A.redoble = null; }; if (nombre === 'redoble') A.redoble = parar; return parar; }
    return nada;
  } catch (e) { falla(e); return nada; }
}
export function pararRedoble() { try { if (A.redoble) { const p = A.redoble; A.redoble = null; p(); } } catch (e) { falla(e); } }

/* ---------- ambientes y música ---------- */
const AMB = { nombre: null, actual: null };
function bucle(canal, nivel, tau = .8) {
  const c = A.ctx, g = nodo(c.createGain()); g.gain.value = 0; g.connect(A.bus[canal]); g.gain.setTargetAtTime(nivel, c.currentTime, tau);
  const B = { g, n: [g], fuentes: [], timers: new Set(), vivo: true, nivel, tau };
  B.k = x => { B.n.push(nodo(x)); return x; };
  B.luego = (fn, seg) => { const id = setTimeout(() => { B.timers.delete(id); if (!B.vivo) return; try { fn(); } catch (e) { falla(e); } }, Math.max(0, seg) * 1000); B.timers.add(id); };
  // un evento que se repite cada a–b segundos, solo si el audio está andando
  B.cada = (fn, a, b) => { const paso = () => { try { if (listo()) fn(); } catch (e) { falla(e); } B.luego(paso, azar(a, b)); }; B.luego(paso, azar(a * .15, b * .45)); };
  // un pulso exacto (reloj): programa con el reloj del audio, un poco por delante
  B.pulso = (periodo, fn) => { let prox = 0, i = 0; const paso = () => { try { if (listo()) { const now = ahora(); if (prox < now) prox = now + .05; while (prox < now + .6) { fn(prox, i++); prox += periodo; } } } catch (e) { falla(e); } B.luego(paso, .25); }; paso(); };
  B.ruidoFijo = (dest, { f, q = 1, tipo = 'lowpass', g = .1, rosa = true }) => { const s = B.k(c.createBufferSource()), fl = B.k(c.createBiquadFilter()), gg = B.k(c.createGain());
    s.buffer = rosa ? A.rosa : A.ruido; s.loop = true; fl.type = tipo; fl.frequency.value = f; fl.Q.value = q; gg.gain.value = g; s.connect(fl); fl.connect(gg); gg.connect(dest); s.start(0, Math.random() * 1.5); B.fuentes.push(s); gg.filtro = fl; return gg; };
  B.lfo = (param, hz, prof) => { const o = B.k(c.createOscillator()), og = B.k(c.createGain()); o.frequency.value = hz; og.gain.value = prof; o.connect(og); og.connect(param); o.start(0); B.fuentes.push(o); };
  B.zumbido = (dest, f, g) => { const o = B.k(c.createOscillator()), og = B.k(c.createGain()); o.frequency.value = f; og.gain.value = g; o.connect(og); og.connect(dest); o.start(0); B.fuentes.push(o); return og; };
  // un lugar del espacio para un evento suelto (paneo y volumen); se suelta solo
  B.punto = (dest, pan, vol = 1, dura = 4) => { const p = nodo(c.createStereoPanner()), gg = nodo(c.createGain()); p.pan.value = lim(pan, -1, 1); gg.gain.value = vol; gg.connect(p); p.connect(dest); setTimeout(() => soltar(gg, p), (dura + .6) * 1000); return gg; };
  B.filtro = (dest, tipo, f, q = .7) => { const fl = B.k(c.createBiquadFilter()); fl.type = tipo; fl.frequency.value = f; fl.Q.value = q; fl.connect(dest); return fl; };
  B.parar = (tau = B.tau) => {
    if (!B.vivo) return; B.vivo = false; B.timers.forEach(clearTimeout); B.timers.clear();
    const t = ahora();
    try { if (g.gain.cancelAndHoldAtTime) g.gain.cancelAndHoldAtTime(t); else { const v = g.gain.value; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(v, t); } g.gain.setTargetAtTime(0, t, tau); } catch (e) {}
    for (const s of B.fuentes) try { s.stop(t + tau * 6); } catch (e) {}
    setTimeout(() => soltar(...B.n), tau * 6000 + 500);
  };
  return B;
}

/* --- piezas de los ambientes --- */
function teclado(B, dest) {   // ráfagas de teclas: el clic y el golpecito grave, con la barra espaciadora de vez en cuando
  const pan = azar(-.7, .7), t = ahora() + .02, n = Math.floor(azar(6, 26)), ts = []; let tt = t;
  for (let i = 0; i < n; i++) { tt += azar(.07, .16) + (Math.random() < .1 ? azar(.3, .6) : 0); ts.push(tt); }
  const o = B.punto(dest, pan, azar(.5, 1), tt - t + 1);
  for (const x of ts) { const esp = Math.random() < .13; ruido(o, { t: x, dur: .011, g: .024, f: azar(2400, 4000), q: 1.8 }); ruido(o, { t: x + .004, dur: esp ? .045 : .02, g: esp ? .045 : .026, f: esp ? 230 : 400, tipo: 'lowpass' }); }
}
function charla(B, dest, { vol = 1, risa = .06, dos = .4 } = {}) {   // una frase y, a veces, alguien que responde
  const t = ahora() + .03, mujer = Math.random() < .5, f0 = mujer ? azar(180, 235) : azar(98, 130), pan = azar(-.8, .8);
  const ri = Math.random() < risa;
  const d = voz(B.punto(dest, pan, azar(.5, 1) * vol, 5), { t, f0: ri ? f0 * 1.1 : f0, silabas: ri ? Math.floor(azar(4, 7)) : Math.floor(azar(4, 15)), g: .1, risa: ri });
  if (Math.random() < dos) { const m2 = Math.random() < .5; voz(B.punto(dest, lim(pan + azar(-.4, .4), -.9, .9), azar(.5, 1) * vol, 6), { t: t + d + azar(.15, .5), f0: m2 ? azar(180, 235) : azar(98, 130), silabas: Math.floor(azar(3, 12)), g: .1 }); }
}
function ceramica(o, t, v = 1) {   // taza sobre el plato
  const k = azar(.93, 1.07);
  for (const [f, d, g] of [[2900, .2, .012], [4150, .14, .008], [6100, .08, .005]]) tono(o, { t, f: f * k, dur: d, g: g * v, a: .001 });
  ruido(o, { t, dur: .03, g: .05 * v, f: 500, tipo: 'lowpass' });
}

const AMBIENTES = {
  /* casa: el apartamento de una pareja con un bebé y un perro. Cocina y sala: nevera que arranca y para, una gota del
     grifo, el bebé que balbucea o se ríe, el perro (ladra, se rasca, le suena la placa del collar, camina con las uñas),
     la pareja que habla bajito en la cocina, pájaros por la ventana (copetón, torcaza) y el barrio lejos. */
  casa() {
    const B = bucle('ambiente', .9), c = A.ctx;
    B.ruidoFijo(B.g, { f: 170, g: .045 });                                   // tono de la casa, aire quieto
    // nevera: zumbido grave y su ventilador; ciclos de encendido y apagado con su golpecito
    const nevP = B.k(c.createStereoPanner()); nevP.pan.value = -.45; nevP.connect(B.g);
    const vaiven = B.k(c.createGain()); vaiven.gain.value = 1; vaiven.connect(nevP); B.lfo(vaiven.gain, .11, .05);   // el motor no es parejo
    const nev = B.k(c.createGain()); nev.gain.value = 0; nev.connect(vaiven);
    for (const [f, g] of [[60, .008], [120, .007], [240, .0026], [360, .001]]) B.zumbido(nev, f, g);
    B.ruidoFijo(nev, { f: 320, q: 1.5, tipo: 'bandpass', g: .012 });
    let encendida = true; nev.gain.setTargetAtTime(1, ahora(), 1.5);
    const ciclo = () => { encendida = !encendida; const t = ahora() + .02;
      if (listo()) {
        if (encendida) { nev.gain.setTargetAtTime(1, t, 1.2); ruido(nevP, { t, dur: .08, g: .03, f: 150, tipo: 'lowpass' }); }
        else { nev.gain.setTargetAtTime(0, t, .6); ruido(nevP, { t: t + .4, dur: .06, g: .035, f: 220, tipo: 'lowpass' }); tono(nevP, { t: t + .4, f: 95, dur: .08, g: .018 }); }
      }
      B.luego(ciclo, encendida ? azar(35, 70) : azar(14, 30)); };
    B.luego(ciclo, azar(25, 50));
    // el bebé: balbuceo «ba-ba-da» o una risita, desde la sala
    const bebe = B.k(c.createStereoPanner()); bebe.pan.value = -.15; bebe.connect(B.g);
    B.cada(() => { const t = ahora() + .03, o = B.punto(bebe, azar(-.3, .3), azar(.6, 1), 4);
      if (Math.random() < .35) voz(o, { t, f0: azar(380, 440), silabas: Math.floor(azar(4, 7)), g: .09, risa: true, esc: 1.35, brillo: 3000 });
      else { const v = elegir([[730, 1090], [530, 1840], [400, 1700]]); voz(o, { t, f0: azar(330, 420), silabas: Math.floor(azar(2, 6)), g: .08, vocal: v, esc: 1.35, brillo: 2800, salto: [.85, 1.4] }); } }, 14, 32);
    // el perro: ladridos (cerca, en la casa), la placa del collar, se rasca, uñas en el piso
    const perro = B.k(c.createStereoPanner()); perro.pan.value = .3; perro.connect(B.g);
    B.cada(() => { const t = ahora() + .03, cual = Math.random(), o = B.punto(perro, azar(-.5, .6), 1, 4);
      if (cual < .35) { const n = Math.floor(azar(1, 4)), k = azar(.9, 1.1);
        for (let i = 0; i < n; i++) { const x = t + i * azar(.3, .45);
          tono(o, { t: x, f: 560 * k, f2: 360 * k, desl: .1, dur: .12, g: .045, a: .008, tipo: 'sawtooth', filtro: 2200 });
          ruido(o, { t: x, dur: .09, a: .006, g: .035, f: 1100 * k, q: 1.3 }); } }
      else if (cual < .65) { const n = Math.floor(azar(4, 10)); for (let i = 0; i < n; i++) { const x = t + i * azar(.09, .14);   // se rasca: el collar suena
        for (const f of [3400, 4700]) tono(o, { t: x, f: f * azar(.97, 1.03), dur: .06, g: .006, a: .001 }); ruido(o, { t: x, dur: .03, g: .01, f: 600, tipo: 'lowpass' }); } }
      else { const n = Math.floor(azar(5, 12)); for (let i = 0; i < n; i++) ruido(o, { t: t + i * azar(.16, .22), dur: .008, g: .014, f: 3600, q: 3 }); }   // uñas en la baldosa
    }, 10, 25);
    // la pareja hablando bajito en la cocina
    const cocina = B.filtro(B.g, 'lowpass', 1300);
    B.cada(() => charla(B, cocina, { vol: .45, risa: .08, dos: .7 }), 22, 50);
    // gota del grifo de la cocina
    const grifo = B.k(c.createStereoPanner()); grifo.pan.value = -.3; grifo.connect(B.g);
    B.cada(() => { const t = ahora() + .02, n = Math.floor(azar(2, 5)); for (let i = 0; i < n; i++) { const x = t + i * azar(.6, 1.1), f = azar(1000, 1300);
      tono(grifo, { t: x, f, f2: f * 1.8, desl: .04, dur: .06, g: .01, a: .002 }); } }, 20, 45);
    // la ventana: los pájaros entran por la derecha, sin graves
    const ventana = B.filtro(B.g, 'lowpass', 6500);
    const afuera = B.k(c.createStereoPanner()); afuera.pan.value = .6; afuera.connect(ventana); B.ruidoFijo(afuera, { f: 380, g: .018 });   // el aire de afuera
    // copetón: «tííí, tíuu, trrrr»
    B.cada(() => { const t = ahora() + .02, k = azar(.92, 1.08), o = B.punto(ventana, azar(.2, .9), azar(.5, 1), 2);
      tono(o, { t, f: 3300 * k, f2: 3700 * k, dur: .3, a: .04, g: .02, sost: true });
      tono(o, { t: t + .42, f: 4200 * k, f2: 3000 * k, dur: .28, a: .03, g: .02, sost: true });
      for (let i = 0; i < 7; i++) tono(o, { t: t + .82 + i * .045, f: 3900 * k, f2: 3400 * k, dur: .033, a: .004, g: .013 }); }, 12, 30);
    // torcaza: «uuu-u-uu», grave y suave
    B.cada(() => { const t = ahora() + .02, k = azar(.95, 1.05), o = B.punto(ventana, azar(.3, .9), azar(.4, .8), 3); let x = t;
      for (const [d, f1, f2] of [[.45, 520, 600], [.18, 590, 560], [.35, 600, 500]]) { tono(o, { t: x, f: f1 * k, f2: f2 * k, dur: d, a: .06, g: .02, tipo: 'triangle', filtro: 900, sost: true }); x += d + .12; } }, 18, 45);
    // pajaritos sueltos
    B.cada(() => { const t = ahora() + .02, o = B.punto(ventana, azar(-.2, .9), azar(.4, .9), 2), n = Math.floor(azar(2, 6)), b = azar(3200, 4600); let x = t;
      for (let i = 0; i < n; i++) { tono(o, { t: x, f: b * azar(.95, 1.05), f2: b * 1.25, dur: .05, g: .012, a: .006 }); x += azar(.08, .15); } }, 5, 14);
    // el barrio, lejos: sin agudos
    const barrio = B.filtro(B.g, 'lowpass', 900);
    B.cada(() => { const t = ahora() + .05, dur = azar(3.5, 6), dir = elegir([-1, 1]), pico = t + dur * azar(.4, .6);   // una moto que pasa
      const p = nodo(c.createStereoPanner()), e = nodo(c.createGain()), lp = nodo(c.createBiquadFilter()), o = nodo(c.createOscillator()), og = nodo(c.createGain()), s = nodo(c.createBufferSource());
      p.pan.setValueAtTime(-.7 * dir, t); p.pan.linearRampToValueAtTime(.7 * dir, t + dur); p.connect(barrio);
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.02, pico); e.gain.linearRampToValueAtTime(0, t + dur); e.connect(p);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(800, pico); lp.frequency.linearRampToValueAtTime(280, t + dur); lp.connect(e);
      o.type = 'sawtooth'; o.frequency.setValueAtTime(62, t); o.frequency.linearRampToValueAtTime(88, pico); o.frequency.linearRampToValueAtTime(55, t + dur); og.gain.value = .45; o.connect(og); og.connect(lp);
      s.buffer = A.rosa; s.loop = true; s.connect(lp);
      o.start(t); s.start(t, Math.random()); o.stop(t + dur + .05); s.stop(t + dur + .05); alTerminar(o, [o, og, s, lp, e, p]); }, 25, 60);
    B.cada(() => { const t = ahora() + .05, o = B.punto(barrio, azar(-.8, .8), 1, 2);   // pito de bus
      for (const f of [370, 466]) tono(o, { t, f, dur: .4, a: .02, g: .007, tipo: 'square', filtro: 700, sost: true }); }, 50, 110);
    B.cada(() => { const t = ahora() + .05, o = B.punto(barrio, azar(-.5, .5), 1.6, 14), n = Math.floor(azar(3, 6));   // campana de la iglesia
      for (let i = 0; i < n; i++) campana(o, { t: t + i * 2.2, f: 330, g: .02, largo: 2.2 }); }, 120, 240);
    return B;
  },
  /* oficina: silencio de trabajo. Aire acondicionado parejo, teclados y mouse, la impresora lejana de vez en cuando, la
     grapadora, una silla; casi nadie habla (a lo sumo alguien bajito al teléfono). Sin vajilla ni risas: eso es la cafetería. */
  oficina() {
    const B = bucle('ambiente', .9), c = A.ctx;
    B.ruidoFijo(B.g, { f: 140, g: .055 });                                   // tono de sala
    const aa = B.ruidoFijo(B.g, { f: 620, q: .5, tipo: 'bandpass', g: .032 }); B.lfo(aa.gain, .05, .005);   // aire acondicionado
    B.ruidoFijo(B.g, { f: 5000, tipo: 'highpass', g: .003, rosa: false });
    for (const [f, g] of [[120, .004], [240, .0014]]) B.zumbido(B.g, f, g);
    B.cada(() => teclado(B, B.g), 3, 9);
    B.cada(() => teclado(B, B.g), 6, 15);
    // mouse: clic o doble clic en algún puesto
    B.cada(() => { const t = ahora() + .02, o = B.punto(B.g, azar(-.6, .6), azar(.5, 1), 1);
      for (const k of Math.random() < .3 ? [0, .11] : [0]) { ruido(o, { t: t + k, dur: .005, g: .035, f: 4000, q: 1.3 }); ruido(o, { t: t + k + .06, dur: .004, g: .015, f: 3300, q: 1.3 }); } }, 3, 8);
    // alguien que habla bajito al teléfono, lejos y muy de vez en cuando
    const voces = B.filtro(B.g, 'lowpass', 900);
    B.cada(() => charla(B, voces, { vol: .3, risa: 0, dos: 0 }), 25, 55);
    // impresora lejana: arranca el motor, pasan las hojas y se apaga
    const lejos = B.filtro(B.g, 'lowpass', 2200);
    B.cada(() => { const t = ahora() + .05, paginas = Math.floor(azar(1, 5)), d = 1.2 + paginas * 1.1 + 1, o = B.punto(lejos, elegir([-.7, .7]), 1, d + 2);
      const m = nodo(c.createOscillator()), mf = nodo(c.createBiquadFilter()), me = nodo(c.createGain());
      m.type = 'sawtooth'; m.frequency.setValueAtTime(60, t); m.frequency.linearRampToValueAtTime(140, t + .8); m.frequency.setValueAtTime(140, t + d - .8); m.frequency.linearRampToValueAtTime(70, t + d);
      mf.type = 'lowpass'; mf.frequency.value = 500; me.gain.setValueAtTime(0, t); me.gain.linearRampToValueAtTime(.012, t + .6); me.gain.setValueAtTime(.012, t + d - .8); me.gain.linearRampToValueAtTime(0, t + d);
      m.connect(mf); mf.connect(me); me.connect(o); m.start(t); m.stop(t + d + .05); alTerminar(m, [m, mf, me]);
      ruido(o, { t, dur: d - .5, a: .5, g: .012, f: 1500, q: .6, caida: 'lin' });                      // ventilador
      for (let p = 0; p < paginas; p++) { const x = t + 1.2 + p * 1.1;
        ruido(o, { t: x, dur: .05, g: .03, f: 900, q: 2 });                                             // toma la hoja
        ruido(o, { t: x + .05, dur: .45, a: .05, g: .02, f: 2400, q: .9, caida: 'lin' });                // la hoja corre
        ruido(o, { t: x + .55, dur: .04, g: .025, f: 500, tipo: 'lowpass' }); } }, 40, 90);               // cae en la bandeja
    // grapadora
    B.cada(() => { const t = ahora() + .02, o = B.punto(B.g, azar(-.6, .6), azar(.5, 1), 1);
      ruido(o, { t, dur: .02, g: .05, f: 1600, q: 1.5 }); ruido(o, { t: t + .015, dur: .04, g: .06, f: 300, tipo: 'lowpass' }); ruido(o, { t: t + .12, dur: .015, g: .025, f: 2200, q: 2 }); }, 25, 60);
    // una silla que cruje
    B.cada(() => { const t = ahora() + .02, o = B.punto(B.g, azar(-.7, .7), azar(.4, .8), 1.2), s = nodo(c.createOscillator()), bp = nodo(c.createBiquadFilter()), e = nodo(c.createGain());
      s.type = 'sawtooth'; s.frequency.setValueAtTime(34, t); s.frequency.linearRampToValueAtTime(50, t + .25);
      bp.type = 'bandpass'; bp.Q.value = 8; bp.frequency.setValueAtTime(950, t); bp.frequency.linearRampToValueAtTime(1150, t + .3);
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.025, t + .05); e.gain.linearRampToValueAtTime(0, t + .32);
      s.connect(bp); bp.connect(e); e.connect(o); s.start(t); s.stop(t + .35); alTerminar(s, [s, bp, e]); }, 20, 50);
    // una taza que se pone en el escritorio
    B.cada(() => { const t = ahora() + .02, o = B.punto(B.g, azar(-.6, .6), azar(.5, .9), 1); ruido(o, { t, dur: .04, g: .05, f: 450, tipo: 'lowpass' }); tono(o, { t, f: 2300 * azar(.9, 1.1), dur: .08, g: .004, a: .001 }); }, 18, 45);
    return B;
  },
  /* cafetería de la oficina: conversación viva con risas, vajilla todo el tiempo, la cucharita, la máquina de espresso
     (molino, bomba, vapor de la leche y los golpes del portafiltro) y el microondas. Sin teclados ni impresora. */
  cafeteria() {
    const B = bucle('ambiente', .9), c = A.ctx;
    B.ruidoFijo(B.g, { f: 160, g: .05 });
    const bulla = B.ruidoFijo(B.g, { f: 560, q: .8, tipo: 'bandpass', g: .03 }); B.lfo(bulla.gain, .07, .008);   // la bulla de fondo
    const voces = B.filtro(B.g, 'lowpass', 1900);
    B.cada(() => charla(B, voces, { vol: 1, risa: .15, dos: .6 }), .4, 1.4);
    B.cada(() => charla(B, voces, { vol: .7, risa: .1, dos: .5 }), .8, 2.5);
    B.cada(() => charla(B, voces, { vol: .45, risa: .05, dos: .3 }), 1.5, 3.5);
    // vajilla: taza en el plato, platos que se apilan, cubiertos
    B.cada(() => { const t = ahora() + .02, o = B.punto(B.g, azar(-.8, .8), azar(.4, 1), 2), cual = Math.random();
      if (cual < .5) ceramica(o, t);
      else if (cual < .8) { const n = Math.floor(azar(2, 4)); for (let i = 0; i < n; i++) ceramica(o, t + i * azar(.12, .2), .8); }
      else { const n = Math.floor(azar(4, 9)); for (let i = 0; i < n; i++) tono(o, { t: t + azar(0, .4), f: azar(3000, 5200), dur: azar(.06, .14), g: azar(.003, .007), a: .001 }); } }, 2, 6);
    // la cucharita revolviendo el tinto
    B.cada(() => { const t = ahora() + .02, o = B.punto(B.g, azar(-.6, .6), azar(.5, .9), 3), n = Math.floor(azar(6, 13)), f = azar(3200, 3800);
      for (let i = 0; i < n; i++) tono(o, { t: t + i * azar(.13, .18), f: f * azar(.97, 1.03), dur: .05, g: azar(.003, .007), a: .001 }); }, 8, 20);
    // máquina de espresso: molino → bomba con el café que cae → a veces el vapor de la leche → golpes del portafiltro
    const caf = B.k(c.createStereoPanner()); caf.pan.value = .55; caf.connect(B.g);
    B.cada(() => { let t = ahora() + .05;
      { const d = azar(1.8, 2.8), s = nodo(c.createBufferSource()), bp = nodo(c.createBiquadFilter()), e = nodo(c.createGain()), am = nodo(c.createGain()), lf = nodo(c.createOscillator()), lg = nodo(c.createGain());
        s.buffer = A.ruido; s.loop = true; bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 1.4;      // molino
        lf.frequency.value = 42; lg.gain.value = .35; am.gain.value = .65; lf.connect(lg); lg.connect(am.gain);
        e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.025, t + .08); e.gain.setValueAtTime(.025, t + d - .15); e.gain.linearRampToValueAtTime(0, t + d);
        s.connect(bp); bp.connect(am); am.connect(e); e.connect(caf); s.start(t); lf.start(t); s.stop(t + d + .05); lf.stop(t + d + .05); alTerminar(s, [s, bp, am, lf, lg, e]);
        t += d + azar(1.5, 3); }
      for (const k of [0, .25]) { ruido(caf, { t: t + k, dur: .05, g: .06, f: 280, tipo: 'lowpass' }); ruido(caf, { t: t + k, dur: .015, g: .02, f: 1800, q: 2 }); }   // encaja el portafiltro
      t += .8;
      { const d = azar(5, 7), m = nodo(c.createOscillator()), bp = nodo(c.createBiquadFilter()), e = nodo(c.createGain());   // bomba vibratoria
        m.type = 'sawtooth'; m.frequency.value = 50; bp.type = 'bandpass'; bp.frequency.value = 240; bp.Q.value = 1.2;
        e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.022, t + .2); e.gain.setValueAtTime(.022, t + d - .3); e.gain.linearRampToValueAtTime(0, t + d);
        m.connect(bp); bp.connect(e); e.connect(caf); m.start(t); m.stop(t + d + .05); alTerminar(m, [m, bp, e]);
        ruido(caf, { t: t + 1.2, dur: d - 1.5, a: .3, g: .008, f: 1800, q: 1, caida: 'lin' });   // el café que cae en la taza
        t += d + azar(.8, 2); }
      if (Math.random() < .6) { const d = azar(3, 5);   // vapor para la leche: siseo y el chillido de la jarra que sube
        ruido(caf, { t, dur: d, a: .15, g: .022, f: 3800, tipo: 'highpass', caida: 'lin' });
        ruido(caf, { t, dur: d, a: .3, g: .012, f: 1500, f2: 2400, q: 7, caida: 'lin' });
        t += d + .6; }
      for (const k of [0, .22, .4]) ruido(caf, { t: t + k, dur: .06, g: .07, f: 320, tipo: 'lowpass' });      // golpea el portafiltro en el cajón
      ceramica(B.punto(caf, 0, 1, t + 1.2 - ahora() + 1), t + 1.2);                                                                 // la taza en el mostrador
    }, 25, 50);
    // microondas: tres pitidos al terminar
    B.cada(() => { const t = ahora() + .05, o = B.punto(B.g, -.6, 1, 2); for (let i = 0; i < 3; i++) tono(o, { t: t + i * .38, f: 2000, dur: .16, g: .006, a: .01, sost: true }); }, 60, 130);
    return B;
  },
  /* menú: pieza generativa en Fa mayor a 94 pulsos por minuto, como una mañana tranquila.
     Ciclo de 32 compases (unos 80 s): intro (piano, bajo y maracas), parte llena (bombo, chasquidos y melodía de
     tiple o kalimba) y un puente sin batería, con colchón. La melodía se arma por frases con motivos que se repiten. */
  menu() {
    const B = bucle('musica', .75, 1), c = A.ctx, sem = 60 / 94 / 4;
    const mezcla = B.filtro(B.g, 'lowpass', 5200);
    const ACORDES = [
      { b: 41, v: [57, 60, 64, 67] },   // Fa maj9
      { b: 45, v: [55, 60, 64, 67] },   // La m7
      { b: 38, v: [53, 57, 60, 64] },   // Re m9
      { b: 46, v: [57, 60, 62, 65] },   // Si♭ maj9
      { b: 43, v: [53, 57, 58, 62] },   // Sol m9
      { b: 45, v: [55, 60, 64, 67] },   // La m7
      { b: 46, v: [57, 60, 62, 65] },   // Si♭ maj9
      { b: 48, v: [55, 58, 62, 65] },   // Do 9sus4
    ];
    const PENTA = [65, 67, 69, 72, 74, 77, 79, 81, 84];   // Fa pentatónica mayor
    const COMP = [[[0, 6, 1], [6, 4, .8], [10, 6, .85]], [[0, 10, 1], [10, 6, .8]], [[0, 3, 1], [3, 5, .75], [10, 6, .85]], [[2, 6, .9], [8, 8, .95]]];
    const RITMOS = [[0, 3, 6, 10], [0, 4, 6, 8, 12], [2, 4, 7, 10, 12], [0, 6, 8, 11, 14], [0, 2, 4, 8]];
    const BAJO = { intro: [[0, 12, 1, 0], [12, 4, .7, 7]], lleno: [[0, 5, 1, 0], [6, 2, .7, 0], [10, 3, .85, 7], [14, 2, .6, 12]], puente: [[0, 16, .8, 0]] };
    let nota = 74, frase = null, mel = [];
    const pcs = ac => new Set([ac.b % 12, ...ac.v.map(n => n % 12)]);
    const deAcorde = ac => { const p = pcs(ac), cand = []; for (let n = 65; n <= 84; n++) if (p.has(n % 12)) cand.push(n);
      cand.sort((a, b) => Math.abs(a - nota) - Math.abs(b - nota)); return nota = elegir(cand.slice(0, 2)); };
    const vecina = () => { let i = PENTA.reduce((m, n, j) => Math.abs(n - nota) < Math.abs(PENTA[m] - nota) ? j : m, 0);
      i = lim(i + elegir([-1, -1, 1, 1, 2, -2, 0]), 0, PENTA.length - 1); return nota = PENTA[i]; };
    const melodia = (bar, ac, sec, ciclo) => {
      if (sec === 'intro') return ciclo > 0 && Math.random() < .5 ? [[elegir([0, 8]), deAcorde(ac), 8]] : [];
      const lugar = bar % 4;
      if (sec === 'puente') return lugar % 2 ? [] : [[elegir([0, 4]), deAcorde(ac), 10]];
      if (lugar === 3) return Math.random() < .5 ? [] : [[0, deAcorde(ac), 12]];
      const r = lugar === 1 ? frase.rB : frase.rA;
      return r.map((s, i) => [s, (s % 8 === 0 || i === 0) ? deAcorde(ac) : vecina(), (r[i + 1] ?? 16) - s]);
    };
    const tocar = (s, t) => {
      const bar = Math.floor(s / 16), p = s % 16, ciclo = Math.floor(bar / 32), en = bar % 32, ac = ACORDES[bar % 8];
      const sec = en < 8 ? 'intro' : en < 24 ? 'lleno' : 'puente', x = t + (p % 2 ? sem * .16 : 0);   // un poquito de swing
      if (p === 0) {
        if (bar % 8 === 0) frase = { comp: elegir(COMP), rA: elegir(RITMOS), rB: elegir(RITMOS), inst: Math.floor(bar / 8) % 2 ? 'kalimba' : 'tiple' };
        mel = melodia(bar, ac, sec, ciclo);
        if (sec === 'puente' && bar % 2 === 0) pad(mezcla, { t, notas: ac.v, dur: sem * 32, g: .012, ataque: 1 });
      }
      // piano
      const comp = (ciclo === 0 && en < 4) ? [[0, 16, .9]] : frase.comp, vp = sec === 'lleno' ? 1 : .75;
      for (const [s0, d, v] of comp) if (s0 === p) ac.v.forEach((n, i) => piano(mezcla, { t: x + i * .007 + azar(0, .006), f: mid(n), g: .028 * v * vp * azar(.85, 1), dur: d * sem + .35 }));
      // bajo
      if (!(ciclo === 0 && en < 2)) for (const [s0, d, v, iv] of BAJO[sec]) if (s0 === p) bajo(mezcla, { t: x, f: mid(ac.b + iv), g: .13 * v, dur: d * sem + .05 });
      // melodía
      for (const [s0, n, d] of mel) if (s0 === p) {
        if (frase.inst === 'kalimba') kalimba(mezcla, { t: x, f: mid(n), g: .05 * azar(.85, 1), dur: d * sem + .7 });
        else pulsada(mezcla, { t: x, f: mid(n), g: .075 * azar(.85, 1), dur: d * sem + .6 });
      }
      // percusión suave
      if (sec === 'lleno') {
        if (p === 0 || p === 10) bombo(mezcla, x, .17); if (p === 7 && Math.random() < .6) bombo(mezcla, x, .08);
        if (p === 4 || p === 12) chasquido(mezcla, x, .04);
        if ((en === 23 || en === 15) && p >= 13) chasquido(mezcla, x, .025);   // remate antes de la siguiente parte
      }
      if (sec === 'lleno' || (sec === 'intro' && (ciclo > 0 || en >= 4)) || (sec === 'puente' && en >= 30)) maraca(mezcla, x, p % 4 === 2 ? .016 : .009);
    };
    let prox = 0, paso = 0;
    const programar = () => {
      try { if (listo()) { const now = c.currentTime; if (prox < now) prox = now + .08;   // si estuvo en pausa, no se pone al día de golpe
        while (prox < now + .45) { const s = paso++, t = prox; prox += sem; tocar(s, t); } } } catch (e) { falla(e); }
      B.luego(programar, .12);
    };
    programar();
    return B;
  },
  /* cierre: celebración corta (~9 s) en Fa: tres compases con bombo, palmas, piano y una melodía de tiple que sube,
     y un acorde final con platillo, kalimba y timbal. No se repite. */
  cierre() {
    const B = bucle('musica', .9, .05), c = A.ctx, sem = 60 / 118 / 4, compas = sem * 16;
    const fin = () => { if (AMB.actual === B) { AMB.actual = null; AMB.nombre = null; } B.parar(.3); };
    if (!listo()) { B.luego(fin, .1); return B; }
    const m = B.filtro(B.g, 'lowpass', 6500), t0 = c.currentTime + .12, T = (b, s) => t0 + b * compas + s * sem;
    const ACS = [{ b: 41, v: [57, 60, 64, 65] }, { b: 46, v: [57, 62, 65, 69] }, { b: 48, v: [58, 62, 64, 67] }];
    const MEL = [[[0, 69], [2, 72], [4, 77], [8, 81], [12, 79], [14, 77]], [[0, 74], [2, 77], [4, 82], [8, 81], [12, 77]], [[0, 76], [2, 79], [4, 84], [8, 82], [10, 81], [12, 79], [14, 76]]];
    const compasDe = b => { const ac = ACS[b];
      for (const s of [0, 3, 6, 10, 12]) ac.v.forEach(n => piano(m, { t: T(b, s) + azar(0, .008), f: mid(n), g: s === 0 ? .045 : .032, dur: .5 }));
      for (let s = 0; s < 16; s += 2) bajo(m, { t: T(b, s), f: mid(ac.b + (s % 4 ? 12 : 0)), g: .15, dur: sem * 2 });
      for (const s of [0, 8]) bombo(m, T(b, s), .2); bombo(m, T(b, 11), .1);
      for (const s of [4, 12]) palmas(m, T(b, s), .07);
      for (let s = 0; s < 16; s++) maraca(m, T(b, s) + (s % 2 ? sem * .1 : 0), s % 2 ? .009 : .016);
      MEL[b].forEach(([s, n]) => { pulsada(m, { t: T(b, s), f: mid(n), g: .09, dur: .8 }); kalimba(m, { t: T(b, s), f: mid(n + 12), g: .02, dur: .6 }); });
    };
    const final = () => { const t = T(3, 0);
      for (const n of [57, 60, 65, 69, 77, 81]) piano(m, { t: t + azar(0, .02), f: mid(n), g: .045, dur: 3 });
      pad(m, { t, notas: [53, 57, 60, 65, 69], dur: 2, g: .018, ataque: .2 });
      bajo(m, { t, f: mid(41), g: .22, dur: 2.8 }); bombo(m, t, .26);
      tono(m, { t, f: mid(41) * 1.04, f2: mid(41), desl: .15, dur: 1.2, g: .14, a: .004 });
      ruido(m, { t: t - compas * .45, dur: .02, a: compas * .45, g: .03, f: 6000, tipo: 'highpass', caida: 'lin' });   // el platillo que crece
      ruido(m, { t, dur: 2.4, a: .005, g: .045, f: 5000, tipo: 'highpass' });                                         // y estalla
      pulsada(m, { t, f: mid(77), g: .09, dur: 2.2 });
      [84, 89, 93].forEach((n, i) => kalimba(m, { t: t + .1 + i * .09, f: mid(n), g: .045, dur: 2 }));
    };
    for (let b = 0; b < 3; b++) B.luego(() => compasDe(b), T(b, 0) - c.currentTime - .35);
    B.luego(final, T(3, 0) - c.currentTime - .9);
    B.luego(fin, T(3, 0) - c.currentTime + 3.6);
    return B;
  },
};
export const LISTA_AMBIENTES = Object.keys(AMBIENTES);
export { LISTA_AMBIENTES as AMBIENTES };

export function ambiente(nombre) {
  try {
    if (nombre !== null && nombre !== undefined && !AMBIENTES[nombre]) return;
    if (!A.ctx) { ambientePedido = nombre ?? null; return; }
    if (AMB.nombre === nombre && AMB.actual && AMB.actual.vivo && nombre !== 'cierre') return;
    if (AMB.actual) AMB.actual.parar(nombre === 'cierre' ? .3 : .8);
    AMB.actual = null; AMB.nombre = nombre ?? null;
    if (nombre) AMB.actual = SFX.buf['amb-' + nombre] ? ambienteGrabado('amb-' + nombre) : AMBIENTES[nombre]();
  } catch (e) { falla(e); }
}
/* ambiente grabado (ElevenLabs, en bucle sin corte): se empareja por volumen medio (RMS) y arranca en un punto al azar */
// de fondo, suave: más bajo que la voz y los efectos, sin el zumbido grave (la nevera, el aire) ni lo más agudo (la calle)
const RMS_AMBIENTE = .02;
function ambienteGrabado(id) {
  const c = A.ctx, b = SFX.buf[id], B = bucle('ambiente', 1, .8), src = B.k(c.createBufferSource()), g = B.k(c.createGain());
  const pa = B.k(c.createBiquadFilter()), pb = B.k(c.createBiquadFilter()), med = B.k(c.createBiquadFilter());
  pa.type = 'highpass'; pa.frequency.value = 170; pa.Q.value = .6;          // fuera el retumbo de la nevera y del aire acondicionado
  pb.type = 'lowpass'; pb.frequency.value = 5200; pb.Q.value = .5;          // fuera el siseo de la calle
  med.type = 'peaking'; med.frequency.value = 2600; med.Q.value = .9; med.gain.value = -4;   // deja espacio a la voz de Maat
  src.buffer = b; src.loop = true; g.gain.value = Math.min(RMS_AMBIENTE / (SFX.rms[id] || .05), .4 * SFX.gan[id]);
  src.connect(pa); pa.connect(pb); pb.connect(med); med.connect(g); g.connect(B.g); src.start(0, Math.random() * b.duration); B.fuentes.push(src); return B;
}
export const ambienteActual = () => AMB.nombre;

export function diagnostico() {
  return { estado: A.ctx ? A.ctx.state : 'sin audio', nodos: DIAG.nodos, golpes: DIAG.golpes, ambiente: AMB.nombre,
    volumen: { musica: CFG.musica, ambiente: CFG.ambiente, efectos: CFG.efectos }, silencio: CFG.silencio,
    fallas: DIAG.fallas, ultimaFalla: DIAG.ultimaFalla, efectos: { ...DIAG.cuenta }, muestras: Object.keys(SFX.buf).length };
}

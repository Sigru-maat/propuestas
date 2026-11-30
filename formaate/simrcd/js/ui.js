/* Interfaz: etapa y fecha, ritmo, tareas, novedades, Maat con sus escalones de ayuda, ventanas de decisión,
   carpeta del proyecto e indicadores. */
import { R, fechaDe, fmtFecha, seg, velEfectiva } from './sim.js';
import { S, txt, esc, indicadores, meta, norma, COSTO_PISTA } from './estado.js';
import { crearMaatilda } from '../../maatilda.js';
import * as SON from './sonido.js';
window.SIM_SONIDO = SON;

const $ = id => document.getElementById(id);
/* sonidos de la interfaz: clic en cualquier botón y un roce suave al pasar por tarjetas y opciones */
document.addEventListener('click', e => { if (e.target.closest('button:not([disabled])') && !e.target.closest('#maaAyuda')) SON.sfx('clic'); }, true);
document.addEventListener('pointerover', e => { const b = e.target.closest('.op,.herr.activa,.tarea.ahora,#lobby .seg button,.btn'); if (b && !b.contains(e.relatedTarget)) SON.sfx('hover'); }, true);
/* íconos de línea definidos en index.html (<symbol id="i-…">) */
export const ico = (n, c = '') => `<svg class="i ${c}"><use href="#i-${n}"/></svg>`;
/* ---------- barra superior ---------- */
export function pintarEtapa(et, num) {
  if ($('etBadge')) $('etBadge').textContent = num;
  $('etNum').innerHTML = `Etapa ${num} de 18${et.estado === 'por validar' ? ' <em>Por validar</em>' : ''}${S.demo ? ' <em class="demo" title="Demo: por ahora se juega la etapa 0">Demo</em>' : ''}`; $('etNom').textContent = et.n; $('etNom').title = et.n;
}
export function pintarReloj(diasEtapa) {
  $('fecha').textContent = fmtFecha(fechaDe(R.dia), true) + (R.retenido != null && R.dia >= R.retenido - .01 ? ' · esperando tu decisión' : '');
  $('etBar').style.width = Math.min(100, R.dia / diasEtapa * 100) + '%'; pintarRitmo();
}
/* el jugador solo puede pausar; el ritmo lo pone la capacitación (ver acelerar en sim.js) */
// la barra la arma el código (si el navegador guardó una página vieja, igual queda bien)
$('reloj').innerHTML = `<button id="bPausa" title="Pausa">${ico('pausa')}</button><div class="rt"><span class="fecha">${ico('cal')}<span id="fecha">—</span></span><span id="ritmo"></span></div><button id="bVoz"></button>`;
$('reloj').title = 'El ritmo lo pone la capacitación: acelera el trabajo de obra y vuelve a normal para explicar o decidir';
$('bPausa').onclick = () => { R.pausa = !R.pausa; if (R.pausa) VOZ.audio?.pause(); else VOZ.audio?.play().catch(() => {}); pintarRitmo(); };
/* panel de sonido: volumen de música, efectos y voces, voz de Maat y silencio general */
setTimeout(() => {
  const pan = document.createElement('div'); pan.id = 'panSon'; pan.className = 'card'; document.body.appendChild(pan);
  const fila = (c, n) => `<label><span>${n}</span><input type="range" min="0" max="1" step=".05" data-c="${c}" value="${SON.obtVolumen(c)}"></label>`;
  const pintaPan = () => { pan.innerHTML = `<b>Sonido</b>${fila('musica', 'Música y ambiente')}${fila('efectos', 'Efectos')}${fila('voces', 'Voces de las personas')}
    <button data-a="maat" class="${VOZ.on ? 'on' : ''}">${ico(VOZ.on ? 'voz' : 'mudo')} Voz de Maat</button><button data-a="todo" class="${SON.estaSilenciado() ? 'on' : ''}">${ico('mudo')} Silenciar todo</button>`;
    pan.querySelectorAll('input').forEach(i => i.oninput = () => SON.volumen(i.dataset.c, +i.value));
    pan.querySelector('[data-a="maat"]').onclick = () => { VOZ.on = !VOZ.on; try { localStorage.setItem('formaate-voz', VOZ.on ? '1' : '0'); } catch (e) {} if (!VOZ.on) pararVoz(); pintarVoz(); pintaPan(); };
    pan.querySelector('[data-a="todo"]').onclick = () => { SON.silencio(!SON.estaSilenciado()); if (SON.estaSilenciado()) pararVoz(); pintarVoz(); pintaPan(); }; };
  $('bVoz').onclick = e => { e.stopPropagation(); const r = $('bVoz').getBoundingClientRect(); pan.style.left = r.left + 'px'; pan.style.top = r.bottom + 8 + 'px'; pintaPan(); pan.classList.toggle('ver'); };
  document.addEventListener('pointerdown', e => { if (!pan.contains(e.target) && e.target !== $('bVoz') && !$('bVoz').contains(e.target)) pan.classList.remove('ver'); });
  pintarVoz();
});
export function ponerVel(v) { R.vel = v; pintarRitmo(); }
export function pintarRitmo() {
  const b = $('bPausa'), r = $('ritmo'), v = velEfectiva();
  const bi = R.pausa ? 'play' : 'pausa'; if (b.dataset.i !== bi) { b.dataset.i = bi; b.innerHTML = ico(bi); }
  b.title = R.pausa ? 'Seguir' : 'Pausa'; b.classList.toggle('on', R.pausa);
  const [t, c] = R.pausa ? ['En pausa', 'pausa'] : v > 1.2 ? ['Acelerado', 'rapido'] : v > 0 ? ['Normal', ''] : ['Esperando', 'espera'];
  if (r.dataset.t !== t) { r.dataset.t = t; r.className = c; r.innerHTML = (c === 'pausa' ? ico('pausa') : c === 'espera' ? ico('reloj') : c === 'rapido' ? '<i><s></s><s></s><s></s></i>' : ico('play')) + t; }
}
export function pintarIndicadores() {
  const i = indicadores(), m = meta();
  // sin dato todavía: guion apagado y anillo punteado (se mide cuando haya con qué)
  const valor = (id, v, vacio = '—') => { const el = $(id); el.textContent = v == null ? vacio : v + ' %'; el.classList.toggle('nd', v == null); el.title = v == null ? 'Todavía no hay con qué medirlo' : ''; };
  valor('iCum', i.cum); valor('iOrd', i.ord); valor('iApr', i.apr, m ? 'Meta ' + m + ' %' : '—');
  if (i.apr == null && m) $('iApr').classList.remove('nd');
  $('iApr').style.color = i.apr == null ? '' : (m && i.apr < m ? 'var(--bad)' : 'var(--ok)');
  $('iAyu').textContent = S.ayudas;
  // anillo alrededor del ícono con el porcentaje; en aprovechamiento, una marca donde está la meta
  const anillo = (k, v) => { const el = document.querySelector(`#tablero .ind[data-i="${k}"]`); if (el) el.style.setProperty('--p', v == null ? 0 : Math.max(0, Math.min(100, v))); };
  anillo('cum', i.cum); anillo('ord', i.ord); anillo('apr', i.apr);
  // color de estado del arco: bien, medio o mal (aprovechamiento se compara con la meta)
  const estado = (k, v, ref = 80) => { const el = document.querySelector(`#tablero .ind[data-i="${k}"]`); if (el) el.dataset.e = v == null ? '' : v >= ref ? 'bien' : v >= ref * .65 ? 'medio' : 'mal'; };
  estado('cum', i.cum); estado('ord', i.ord); estado('apr', i.apr, m || 50);
  const ap = document.querySelector('#tablero .ind[data-i="apr"]'); if (ap) { ap.style.setProperty('--m', m || 0); ap.style.setProperty('--mo', m ? .9 : 0); }
  const barra = (id, v) => { const el = $(id); if (el) el.style.width = (v == null ? 0 : Math.max(0, Math.min(100, v))) + '%'; };
  barra('iCumB', i.cum); barra('iOrdB', i.ord); barra('iAprB', i.apr);
}
/* ---------- tareas ---------- */
let TAREAS = [], alAbrir = {};
export function ponerTareas(lista) { TAREAS = lista.map(t => ({ ...t, estado: t.tuya ? 'pendiente' : 'otro' })); pintarTareas(); }
export function estadoTarea(id, estado) { const t = TAREAS.find(x => x.id === id); if (t) { if (estado === 'hecha' && t.estado !== 'hecha') SON.sfx('tarea'); t.estado = estado; pintarTareas(); } }
export function abrirConTarea(id, fn) { alAbrir[id] = fn; }
function pintarTareas() {
  const quien = t => t.tuya ? `<span class="tu">${esc(t.quien)}</span>` : esc(t.quien);
  $('tLista').innerHTML = TAREAS.map(t => `<div class="tarea ${t.tuya ? 'tuya' : ''} ${t.estado}" data-t="${t.id}"><span class="ic">${t.estado === 'hecha' ? ico('check') : t.estado === 'ahora' ? '!' : ''}</span><div><b>${esc(txt(t.t))}</b><small>${t.donde === 'campo' ? ico('obra') + 'Campo' : ico('oficina') + 'Oficina'} · ${quien(t)}</small>${t.estado === 'ahora' ? `<span class="ir">Hacerlo ahora ${ico('flecha')}</span>` : ''}</div></div>`).join('');
  const c = $('tCuenta'); if (c) c.textContent = TAREAS.length ? `${TAREAS.filter(t => t.estado === 'hecha').length} / ${TAREAS.length}` : '';
  $('tLista').querySelectorAll('.tarea.ahora').forEach(el => el.onclick = () => { const f = alAbrir[el.dataset.t]; if (f) f(); });
}
$('tMin').innerHTML = ico('menos'); $('tMin').title = 'Plegar la lista';
$('tMin').onclick = () => { const c = $('tareas').classList.toggle('cerrado'); $('tMin').innerHTML = ico(c ? 'mas' : 'menos'); $('tMin').title = c ? 'Ver todas las tareas' : 'Plegar la lista'; };
if (innerWidth < 760) { $('tareas').classList.add('cerrado'); $('tMin').innerHTML = ico('mas'); }

/* ---------- novedades de la obra ---------- */
export function novedad(html) { const d = document.createElement('div'); d.className = 'nov card'; d.innerHTML = `<b>${fmtFecha(fechaDe(R.dia))}</b>${html}`; $('feed').prepend(d); while ($('feed').children.length > 5) $('feed').lastChild.remove(); }
let tt = null; export function aviso(t, ms = 2600) { $('toast').textContent = t; $('toast').classList.add('ver'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('ver'), ms); }

/* ---------- Maat ---------- */
export const MAA = { m: null, listo: false, cola: [], actual: null, hasta: 0 };
export function iniciarMaatilda() {
  cargarVoz();
  try {
    MAA.m = crearMaatilda({ canvas: $('maaLienzo'), base: '../', fondo: null, encuadre: 'hada' });
    const tam = () => { const r = $('maaLienzo').getBoundingClientRect(); if (r.width) { MAA.m.tam(r.width, r.height); MAA.m.encuadre('hada'); } };
    MAA.cargada = MAA.m.listo.then(() => { MAA.listo = true; tam(); }).catch(() => { $('maa').style.display = 'none'; });
    addEventListener('resize', () => MAA.listo && tam());
  } catch (e) { console.warn('Maat no cargó', e); $('maa').style.display = 'none'; MAA.cargada = Promise.resolve(); }
}
/* decir: muestra el globo; con acciones, espera a que el jugador toque una */
/* ---------- voz de Maat ----------
   Las frases con audio están en ../audio/sim/ (indice.json: texto → archivo, y un .json con el tiempo de cada letra).
   Si la frase tiene audio, suena y la boca sigue esos tiempos; si no, Maat habla solo con el globo. */
const VOZ = { indice: {}, tiempos: {}, audio: null, on: true };
try { VOZ.on = localStorage.getItem('formaate-voz') !== '0'; } catch (e) {}
async function cargarVoz() {
  try { VOZ.indice = await fetch('../audio/sim/indice.json?v=ddf7733-202611300949').then(r => r.ok ? r.json() : {}); } catch (e) { VOZ.indice = {}; }
  for (const [texto, c] of Object.entries(VOZ.indice)) fetch(`../audio/sim/${c.archivo}.json?v=ddf7733-202611300949`).then(r => r.json()).then(j => VOZ.tiempos[texto] = j).catch(() => {});
}
function pararVoz() { if (VOZ.audio) { VOZ.audio.pause(); VOZ.audio = null; } }
/* devuelve cuántos ms dura el audio de la frase, o 0 si no suena */
function sonar(texto, expr) {
  pararVoz(); const c = VOZ.indice[texto], tm = VOZ.tiempos[texto];
  if (!VOZ.on || SON.estaSilenciado() || window.SIM_AUTO || !c || !tm) return 0;
  const a = new Audio(`../audio/sim/${c.archivo}.mp3`); VOZ.audio = a;
  a.play().then(() => { if (VOZ.audio === a && MAA.listo) MAA.m.hablar(texto, expr, tm); }).catch(() => { if (VOZ.audio === a) VOZ.audio = null; });
  return (tm.fin.at(-1) || 0) * 1000 + 700;
}
export function pintarVoz() { const b = $('bVoz'); if (b) { const mudo = SON.estaSilenciado(); b.innerHTML = ico(mudo ? 'mudo' : 'voz'); b.title = 'Sonido: volumen de música, efectos y voces'; } }

export function decir(t, { expr = null, acciones = null, ms = null } = {}) {
  return new Promise(res => {
    const texto = txt(t); $('gTxt').innerHTML = esc(texto); $('globo').classList.add('ver');
    $('gAcc').innerHTML = (acciones || []).map((a, i) => `<button class="${a.sec ? 'sec' : ''}" data-i="${i}">${esc(a.t)}</button>`).join('');
    if (MAA.listo) MAA.m.hablar(texto, expr || 'feliz');
    const voz = sonar(texto, expr || 'feliz');
    $('maa').classList.add('habla');
    clearTimeout(MAA.tm);
    if (acciones && acciones.length) { $('gAcc').querySelectorAll('button').forEach(b => b.onclick = () => { pararVoz(); $('globo').classList.remove('ver'); $('gAcc').innerHTML = ''; res(acciones[+b.dataset.i].v ?? +b.dataset.i); }); }
    else { const t = Math.max(ms ?? Math.max(3200, texto.length * 62), voz), fin = () => { $('globo').classList.remove('ver'); res(); };
      if (window.SIM_AUTO) seg(t / 1000).then(fin); else MAA.tm = setTimeout(fin, t); }
  });
}
export function callar() { pararVoz(); $('globo').classList.remove('ver'); $('maa').classList.remove('habla'); if (MAA.listo) MAA.m.callar(); }
// Maat vuelve a su tamaño cuando el globo se va
new MutationObserver(() => { if (!$('globo').classList.contains('ver')) $('maa').classList.remove('habla'); }).observe($('globo'), { attributes: true, attributeFilter: ['class'] });

/* ---------- ventanas ---------- */
let tEntra = null;
export function modal(html, { lateral = false, ancho = false } = {}) {
  // «entra»: las opciones aparecen escalonadas solo al abrir, no cada vez que la ventana se repinta
  const M = $('modal'), nueva = !$('capa').classList.contains('ver'); M.innerHTML = html;
  if (nueva) { SON.sfx('papel', { vol: .6 }); M.classList.add('entra'); clearTimeout(tEntra); tEntra = setTimeout(() => M.classList.remove('entra'), 800); }
  $('capa').classList.add('ver'); $('capa').classList.toggle('lateral', lateral); $('capa').classList.toggle('ancha', ancho); M.classList.toggle('ancho', ancho); $('modal').scrollTop = 0; return $('modal'); }
export function cerrarModal() { $('capa').classList.remove('ver', 'lateral', 'ancha'); $('modal').innerHTML = ''; quitarPista(); }
export const modalAbierto = () => $('capa').classList.contains('ver');

/* ---------- escalones de ayuda: Maat no deja que se omita nada en silencio ---------- */
export const ESCALON_SEG = [0, 14, 30, 48];   // segundos de espera para pasar a 2, 3 y 4
export function esperarTarea(tarea, { abrir, avance, et }) {
  // devuelve una promesa que se resuelve cuando la tarea se abre (por el jugador o por Maat en el escalón 4)
  return new Promise(res => {
    estadoTarea(tarea.id, 'ahora'); document.querySelector(`.tarea[data-t="${tarea.id}"]`)?.classList.add('brilla');
    const d = S.decisiones[S.etapa + '-' + tarea.momento] ||= { intentos: 0, escalon: 1, cerrado: false };
    let t = 0, hecho = false, ultimo = performance.now(), enAvance = false;
    const fin = (guiado) => { if (hecho) return; hecho = true; clearInterval(iv); estadoTarea(tarea.id, 'ahora'); res({ guiado }); };
    abrirConTarea(tarea.id, () => fin(false));
    if (abrir) abrir.alTocar = () => fin(false);
    if (window.SIM_AUTO) Promise.resolve().then(() => fin(true));   // prueba automática: abre en modo guiado
    const iv = setInterval(async () => {
      const ahora = performance.now(), dt = (ahora - ultimo) / 1000; ultimo = ahora;
      if (hecho || modalAbierto() || enAvance || velEfectiva() === 0) return;
      t += dt;
      if (d.escalon < 2 && t > ESCALON_SEG[1]) { d.escalon = 2; S.ayudas++; pintarIndicadores(); decir(et.escalones['2'].replace('{tarea}', txt(tarea.t).toLowerCase())); }
      else if (d.escalon < 3 && t > ESCALON_SEG[2]) { d.escalon = 3; S.ayudas++; pintarIndicadores(); enAvance = true; await decir(et.escalones['3']); if (avance) await avance(); await decir(et.avances[tarea.momento] || '', { expr: 'preocupada' }); enAvance = false; }
      else if (d.escalon < 4 && t > ESCALON_SEG[3]) { d.escalon = 4; S.ayudas++; pintarIndicadores(); await decir(et.escalones['4']); fin(true); }
    }, 250);
  });
}
/* ---------- carpeta ---------- */
let DOCS = null; export function ponerDocs(fn) { DOCS = fn; }
export function entregar(id, n, datos = {}) {
  S.carpeta[id] = { n: txt(n), dia: R.dia, fecha: fechaDe(R.dia), datos };
  $('nCarp').textContent = Object.keys(S.carpeta).length; $('bCarpeta').classList.remove('nuevo'); void $('bCarpeta').offsetWidth; $('bCarpeta').classList.add('nuevo');
  novedad(`A la carpeta: <b>${esc(txt(n))}</b>`); SON.sfx('entregable');
}
$('bCarpeta').onclick = () => abrirCarpeta();
export function abrirCarpeta(alCerrar = null) {
  SON.sfx('papel');
  const ets = S.datos.etapas, filas = [];
  for (const k of ['E00', 'E01']) { const et = ets[k]; for (const e of et.entregables) { if (e.solo === 'bogota' && S.param.norma !== 'bogota') continue; if (e.solo === 'hallazgo' && S.param.hallazgo === 'ninguno') continue; filas.push({ ...e, et: et.corto }); } }
  const m = modal(`<span class="ob">${Object.keys(S.carpeta).length} de ${filas.length} entregables</span><h2>Carpeta del proyecto</h2><p class="sit">Cada entregable queda aquí y pasa a las etapas siguientes. Toca uno para verlo.</p>
    <div class="carp">${filas.map(e => `<button data-d="${e.id}" ${S.carpeta[e.id] ? '' : 'disabled'}>${ico(S.carpeta[e.id] ? 'doc' : 'carpeta')}${esc(txt(e.n))}<small>${esc(e.et)}${S.carpeta[e.id] ? ' · ' + fmtFecha(S.carpeta[e.id].fecha) : ' · pendiente'}</small></button>`).join('')}</div>
    <div class="btns"><button class="btn pri" id="cCerrar">Cerrar</button></div>`);
  m.querySelector('#cCerrar').onclick = alCerrar || cerrarModal;
  m.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const html = DOCS ? DOCS(b.dataset.d) : ''; modal(`${html}<div class="btns"><button class="btn" id="dVolver">${ico('carpeta')} Carpeta</button><button class="btn pri" id="dCerrar">Cerrar</button></div>`); $('dVolver').onclick = () => abrirCarpeta(alCerrar); $('dCerrar').onclick = alCerrar || cerrarModal; });
}

/* ---------- ayuda a pedido: el «?» de Maat ----------
   Maat no da pistas sola: el jugador las pide y cada nivel cuesta conocimiento (ver COSTO_PISTA en estado.js).
   Nivel 1: lo que pide la norma. Nivel 2: descarta opciones que no van (o la idea clave). Nivel 3: marca la respuesta.
   Cada ventana de decisión registra cómo descartar y cómo marcar con ponerPista. */
const PISTA = { id: null, m: null, descartar: null, marcar: null };
export function ponerPista(id, m, { descartar = null, marcar = null } = {}) { Object.assign(PISTA, { id, m, descartar, marcar }); }
export function quitarPista() { PISTA.id = null; PISTA.m = null; PISTA.descartar = null; PISTA.marcar = null; }
const decision = id => S.decisiones[S.etapa + '-' + id] ||= { intentos: 0, escalon: 1, cerrado: false };
const primeraFrase = s => { const m = String(s || '').match(/^.*?[.!?](\s|$)/); return (m ? m[0] : s || '').trim(); };
let pidiendo = false;
// pregunta con botones; si otra frase de Maat reemplaza el globo antes de contestar, cuenta como «no»
function preguntar(texto, acciones) {
  const p = decir(texto, { acciones });
  const mis = [...$('gAcc').children];
  return Promise.race([p, new Promise(r => { const iv = setInterval(() => { if (!mis.length || !mis[0].isConnected) { clearInterval(iv); r(0); } }, 300); p.then(() => clearInterval(iv)); })]);
}
async function pedirAyuda() {
  if (pidiendo || $('globo').classList.contains('ver') && $('gAcc').children.length) return;
  pidiendo = true;
  try {
    SON.sfx('clic');
    // sin ventana de decisión abierta: si hay una tarea esperando, la ayuda es decir cuál es
    if (!PISTA.id) {
      const t = TAREAS.find(x => x.estado === 'ahora'), et = S.datos.etapas?.[S.etapa];
      const tm = t && et?.tareas.find(x => x.id === t.id);
      if (!t || !tm?.momento) { decir('Por ahora la obra avanza sola: mira lo que pasa. Cuando haya algo para ti, te aviso.', { expr: 'feliz' }); return; }
      const d = decision(tm.momento);
      if ((d.pistas || 0) < 1) {
        const r = await preguntar(`¿Quieres una pista? Cuesta ${COSTO_PISTA[1]} puntos de conocimiento.`, [{ t: 'Sí, dame una pista', v: 1 }, { t: 'Sigo por mi cuenta', v: 0, sec: true }]);
        if (!r) return; d.pistas = 1; S.ayudas++; pintarIndicadores();
      }
      document.querySelector(`.tarea[data-t="${t.id}"]`)?.classList.add('brilla');
      decir(`Lo que sigue es: ${txt(t.t).toLowerCase()}. Tócala en la lista de tareas o lo que brilla en la escena.`, { expr: 'feliz' });
      return;
    }
    const d = decision(PISTA.id), n = (d.pistas || 0) + 1;
    if (d.cerrado) { decir('Esta ya la resolviste. Lee el porqué y sigue.', { expr: 'feliz' }); return; }
    if (n > 3) { if (PISTA.marcar) PISTA.marcar(); decir('Ya te marqué la respuesta. Léela con calma antes de escoger.', { expr: 'feliz' }); return; }
    const r = await preguntar(`¿Quieres una pista${n > 1 ? ' más' : ''}? Cuesta ${COSTO_PISTA[n]} puntos de conocimiento.`, [{ t: n === 3 ? 'Sí, muéstrame la respuesta' : 'Sí, dame una pista', v: 1 }, { t: 'Sigo por mi cuenta', v: 0, sec: true }]);
    if (!r || !PISTA.id) return;
    d.pistas = n; S.ayudas++; pintarIndicadores();
    const m = PISTA.m, nq = m && norma(m.ob);
    if (n === 1) decir(nq?.que ? `Piensa en lo que pide la norma: ${txt(nq.que)}` : 'Piensa en qué pide la norma para este caso y qué pasa con cada residuo.', { expr: 'feliz' });
    else if (n === 2) { if (PISTA.descartar && PISTA.descartar()) decir('Quité las que no van. Entre las que quedan está la respuesta.', { expr: 'feliz' }); else decir(primeraFrase(txt(m?.por_que)) || 'Revisa con calma cada dato antes de decidir.', { expr: 'feliz' }); }
    else { if (PISTA.marcar && PISTA.marcar()) decir('Te marqué la respuesta. Mira por qué es esa antes de seguir.', { expr: 'feliz' }); else decir(txt(m?.por_que) || 'Sigue los pasos que te muestra la ventana.', { expr: 'feliz' }); }
  } finally { pidiendo = false; }
}
$('maaAyuda').onclick = e => { e.stopPropagation(); pedirAyuda(); };

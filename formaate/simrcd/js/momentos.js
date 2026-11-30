/* Momentos que pesan: la situación, la decisión del jugador, la consecuencia y la explicación con la norma vigente.
   El contenido (textos, opciones) viene de datos/etapas; aquí solo está la forma de jugarlo. Con «guiado», Maat
   muestra la respuesta paso a paso (escalón 4). */
import { S, txt, esc, norma, enBogota, capaNorma } from './estado.js';
import { modal, cerrarModal, decir, pintarIndicadores, ico, ponerPista } from './ui.js';
import { LOTE, ZONAS, PUNTOS, RECOMENDADO, PORTON, frentePunto } from './trazado.js';
import { huellaRot, solapan } from './geo.js';

const baraja = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
const nomOb = id => S.datos.obligaciones.lista.find(o => o.id === id)?.n || id;
/* cabecera de cada ventana: ícono del tipo de decisión, obligación, etapa y título */
const numEtapa = () => S.etapa ? 'Etapa ' + (+S.etapa.slice(1)) + ' · Decisión' : 'Decisión';
function cabecera(m, icono = 'lista', { sinSit = false } = {}) { return `<div class="mcab">${ico(icono)}<span class="ob">${esc(nomOb(m.ob))}</span><span class="et">${numEtapa()}</span></div><h2>${esc(txt(m.titulo))}</h2>${m.situacion && !sinSit ? `<p class="sit">${esc(txt(m.situacion))}</p>` : ''}`; }
/* ícono vectorial de cada punto de almacenamiento (en vez de emojis) */
export const ICONO_PUNTO = { petreos: 'ladrillo', madera: 'madera', metales: 'metal', reciclables: 'apr', ordinarios: 'basura', peligrosos: 'peligro' };
function normaHtml(ob) { const n = norma(ob); if (!n) return ''; const c = capaNorma(); return `<div class="ref"><b>${esc(enBogota() ? 'Nacional y Bogotá' : 'Norma nacional')}:</b> ${esc(n.que || '')} <i>(${esc(n.ref || '')} · ${esc(c.estado || '')})</i></div>`; }
function registrar(id, ok, extra = {}) { const d = S.decisiones[S.etapa + '-' + id] ||= { intentos: 0, escalon: 1 }; d.intentos++; if (ok) { d.cerrado = true; Object.assign(d, extra); } window.SIM_SONIDO?.sfx(ok ? 'correcto' : 'error'); pintarIndicadores(); return d; }
const porQue = (m, extra = '') => `<div class="porq"><b>Por qué:</b> ${esc(txt(m.por_que))}${extra}${normaHtml(m.ob)}</div>`;

/* ---------- elección simple ---------- */
export function eleccion(id, m, { guiado = false, extraHtml = '' } = {}) {
  return new Promise(res => {
    const ops = baraja(m.opciones.map((o, i) => ({ ...o, i })));
    const el = modal(`${cabecera(m, 'cum')}${extraHtml}<div class="preg">${esc(txt(m.pregunta))}</div><div id="ops">${ops.map(o => `<button class="op ${guiado && o.ok ? 'guia' : ''}" data-i="${o.i}">${esc(txt(o.t))}</button>`).join('')}</div><div id="fb"></div><div class="btns" id="bt"></div>`);
    ponerPista(id, m, { descartar: () => { const malas = [...el.querySelectorAll('.op')].filter(b => !m.opciones[+b.dataset.i].ok && !b.disabled && !b.classList.contains('descartada')); const q = malas.slice(0, Math.max(1, Math.ceil(malas.length / 2))); q.forEach(b => { b.disabled = true; b.classList.add('descartada'); }); return q.length > 0; }, marcar: () => { el.querySelectorAll('.op').forEach(b => { if (m.opciones[+b.dataset.i].ok) b.classList.add('guia'); }); return true; } });
    if (guiado) decir(m.por_que);
    el.querySelectorAll('.op').forEach(b => b.onclick = () => {
      const o = m.opciones[+b.dataset.i]; const d = registrar(id, o.ok);
      if (o.ok) { el.querySelectorAll('.op').forEach(x => { x.disabled = true; x.classList.remove('guia'); }); b.classList.add('si'); el.querySelector('#fb').innerHTML = porQue(m);
        el.querySelector('#bt').innerHTML = '<button class="btn pri" id="seguir">Seguir</button>'; el.querySelector('#seguir').onclick = () => { cerrarModal(); res({ ok: true, opcion: o, d }); };
        decir(d.intentos === 1 ? '¡Bien! ' + txt(m.por_que) : txt(m.por_que), { expr: 'feliz' }); }
      else { b.classList.add('no'); b.disabled = true; el.querySelector('#fb').innerHTML = `<div class="mal"><b>Consecuencia:</b> ${esc(txt(o.x || 'No es lo que pide la norma.'))}</div>`; decir(o.x || 'Piénsalo otra vez.', { expr: 'preocupada' }); }
    });
  });
}
/* ---------- selección múltiple ---------- */
export function multiple(id, m, opciones, pregunta, { guiado = false, minimo = null } = {}) {
  return new Promise(res => {
    const ops = baraja(opciones.map((o, i) => ({ ...o, i }))), sel = new Set();
    const el = modal(`${cabecera(m, 'lista')}<div class="preg">${esc(txt(pregunta))}</div><div id="ops">${ops.map(o => `<button class="op ${guiado && o.ok ? 'guia' : ''}" data-i="${o.i}"><span class="chk">☐</span> ${esc(txt(o.t))}</button>`).join('')}</div><div id="fb"></div><div class="btns" id="bt"><button class="btn pri" id="listo">Listo</button></div>`);
    ponerPista(id, m, { descartar: () => { const malas = [...el.querySelectorAll('.op')].filter(b => !opciones[+b.dataset.i].ok && !b.disabled && !b.classList.contains('descartada')); const q = malas.slice(0, Math.max(1, Math.ceil(malas.length / 2))); q.forEach(b => { b.disabled = true; b.classList.add('descartada'); }); return q.length > 0; }, marcar: () => { el.querySelectorAll('.op').forEach(b => { if (opciones[+b.dataset.i].ok) b.classList.add('guia'); }); return true; } });
    el.querySelectorAll('.op').forEach(b => b.onclick = () => { const i = +b.dataset.i; sel.has(i) ? sel.delete(i) : sel.add(i); b.classList.toggle('marc', sel.has(i)); b.innerHTML = `<span class="chk">${sel.has(i) ? '☑' : '☐'}</span> ${esc(txt(opciones[i].t))}`; });
    el.querySelector('#listo').onclick = () => {
      const buenas = opciones.map((o, i) => o.ok ? i : -1).filter(i => i >= 0);
      const faltan = buenas.filter(i => !sel.has(i)), sobran = [...sel].filter(i => !opciones[i].ok);
      const ok = minimo ? (sobran.length === 0 && sel.size >= minimo) : (faltan.length === 0 && sobran.length === 0);
      const d = registrar(id, ok);
      if (ok) { el.querySelectorAll('.op').forEach(b => { b.disabled = true; b.classList.remove('guia'); if (sel.has(+b.dataset.i)) b.classList.add('si'); }); el.querySelector('#fb').innerHTML = porQue(m);
        el.querySelector('#bt').innerHTML = '<button class="btn pri" id="seguir">Seguir</button>'; el.querySelector('#seguir').onclick = () => { cerrarModal(); res({ ok: true, sel: [...sel].map(i => opciones[i]), d }); }; decir(m.por_que, { expr: 'feliz' }); }
      else { el.querySelectorAll('.op').forEach(b => { const i = +b.dataset.i; b.classList.toggle('no', sobran.includes(i)); }); el.querySelector('#fb').innerHTML = `<div class="mal">${sobran.length ? 'Marcaste algo que no se hace. ' : ''}${!minimo && faltan.length ? `Falta${faltan.length > 1 ? 'n' : ''} ${faltan.length} medida${faltan.length > 1 ? 's' : ''}.` : ''}${minimo && sel.size < minimo ? `Escoge al menos ${minimo}.` : ''}</div>`; decir('Revisa la lista: ' + (sobran.length ? 'hay algo que no se debe hacer.' : 'te falta algo.'), { expr: 'preocupada' }); }
    };
  });
}

/* ---------- proyección de toneladas ---------- */
export function proyeccion(id, m, { guiado = false } = {}) {
  return new Promise(res => {
    const el = modal(`${cabecera(m, 'escombro')}<div class="preg">${esc(m.pregunta)}</div>
      <table class="t"><thead><tr><th>Material</th><th>Tipo</th><th>m³</th><th>Densidad (t/m³)</th><th>Toneladas</th></tr></thead><tbody>
      ${m.filas.map(f => `<tr><td><b>${esc(f.n)}</b></td><td>${esc(f.tipo)}</td><td>${f.m3}</td><td><select data-f="${f.id}"><option value="">Escoge…</option>${f.opciones.map(o => `<option value="${o}" ${guiado && o === f.ok ? 'selected' : ''}>${o.toLocaleString('es-CO')}</option>`).join('')}</select></td><td data-t="${f.id}">—</td></tr>`).join('')}
      <tr><td colspan="4"><b>Total proyectado (sin excavación)</b></td><td id="tot">—</td></tr></tbody></table>
      <p class="ref">${esc(m.nota_valores)}</p><div id="fb"></div><div class="btns" id="bt"><button class="btn pri" id="listo">Revisar el cálculo</button></div>`);
    const calc = () => { let tot = 0; for (const f of m.filas) { const v = +el.querySelector(`[data-f="${f.id}"]`).value; const t = v ? f.m3 * v : 0; tot += t; el.querySelector(`[data-t="${f.id}"]`).textContent = v ? t.toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' t' : '—'; } el.querySelector('#tot').textContent = tot ? tot.toLocaleString('es-CO', { maximumFractionDigits: 0 }) + ' t' : '—'; return tot; };
    el.querySelectorAll('select').forEach(s => s.onchange = calc); calc();
    ponerPista(id, m, { descartar: () => { let n = 0; for (const f of m.filas) { const s = el.querySelector(`[data-f="${f.id}"]`); const malas = [...s.options].filter(o => o.value && +o.value !== f.ok); malas.slice(0, Math.ceil(malas.length / 2)).forEach(o => { o.remove(); n++; }); } calc(); return n > 0; }, marcar: () => { for (const f of m.filas) { const s = el.querySelector(`[data-f="${f.id}"]`); s.value = String(f.ok); s.classList.add('guia'); } calc(); return true; } });
    if (guiado) decir('Concreto y mortero pesan unas 2,3 toneladas por metro cúbico; el ladrillo, 1,8; la madera, 0,6; y el acero, 7,85.');
    el.querySelector('#listo').onclick = () => {
      const malas = m.filas.filter(f => +el.querySelector(`[data-f="${f.id}"]`).value !== f.ok);
      const d = registrar(id, !malas.length);
      if (!malas.length) { const tot = calc(); const pet = m.filas.filter(f => f.tipo === 'Pétreos').reduce((a, f) => a + f.m3 * f.ok, 0);
        el.querySelectorAll('select').forEach(s => s.disabled = true); el.querySelector('#fb').innerHTML = porQue(m);
        el.querySelector('#bt').innerHTML = '<button class="btn pri" id="seguir">Seguir</button>'; el.querySelector('#seguir').onclick = () => { cerrarModal(); res({ ok: true, d, datos: { total: Math.round(tot), petreos: Math.round(pet), filas: m.filas.map(f => ({ n: f.n, tipo: f.tipo, m3: f.m3, den: f.ok, t: Math.round(f.m3 * f.ok * 10) / 10 })) } }); };
        decir(`Proyección lista: unas ${Math.round(tot).toLocaleString('es-CO')} toneladas.`, { expr: 'feliz' }); }
      else { el.querySelector('#fb').innerHTML = `<div class="mal">Revisa: ${malas.map(f => esc(f.n)).join(', ')}. Con esa densidad el peso no corresponde al material.</div>`; decir('Hay una densidad que no corresponde. Piensa cuánto pesa un metro cúbico de ese material.', { expr: 'preocupada' }); }
    };
  });
}

/* ---------- plano de implantación: ubicar los puntos de almacenamiento ---------- */
export function validarPunto(id, u, todos) {
  const def = PUNTOS.find(p => p.id === id), r = huellaRot(u.x, u.z, def.w, def.d, u.rot), R = S.datos.etapas.E00.momentos.M3.reglas;
  const M = .45;
  if (r.x0 < LOTE.x0 + M || r.x1 > LOTE.x1 - M || r.z0 < LOTE.z0 + M || r.z1 > LOTE.z1 - M) return R.dentro;
  for (const z of ZONAS) {
    if (z.circulo) { const cx = Math.max(r.x0, Math.min(z.circulo.x, r.x1)), cz = Math.max(r.z0, Math.min(z.circulo.z, r.z1)); if (Math.hypot(cx - z.circulo.x, cz - z.circulo.z) < z.circulo.r) return R.verde; if (id === 'peligrosos' && Math.hypot(cx - z.circulo.x, cz - z.circulo.z) < z.circulo.r + 4) return R.peligrosos_verde; continue; }
    if (solapan(r, z, .001)) return R.choque.replace('{que}', z.n.toLowerCase());
  }
  for (const [oid, ou] of Object.entries(todos)) { if (oid === id || !ou) continue; const od = PUNTOS.find(p => p.id === oid); if (solapan(r, huellaRot(ou.x, ou.z, od.w, od.d, ou.rot), -.3)) return R.choque.replace('{que}', 'el punto de ' + od.n.toLowerCase()); }
  // el frente de descarga: dentro del lote, sin tocar otros puntos ni zonas (salvo el acceso)
  const f = frentePunto(def, u);
  if (f.x0 < LOTE.x0 + .3 || f.x1 > LOTE.x1 - .3 || f.z0 < LOTE.z0 + .3 || f.z1 > LOTE.z1 - .5) return R.frente.replace('{que}', 'el cerramiento');
  for (const z of ZONAS) { if (z.circulo || z.via || z.sobre) continue; if (solapan(f, z, .001)) return R.frente.replace('{que}', z.n.toLowerCase()); }
  for (const [oid, ou] of Object.entries(todos)) { if (oid === id || !ou) continue; const od = PUNTOS.find(p => p.id === oid); if (solapan(f, huellaRot(ou.x, ou.z, od.w, od.d, ou.rot), .001)) return R.frente.replace('{que}', 'el punto de ' + od.n.toLowerCase()); }
  const acc = ZONAS.find(z => z.id === 'acceso'); const dist = Math.max(0, acc.x0 - r.x1, r.x0 - acc.x1) + Math.max(0, acc.z0 - r.z1, r.z0 - acc.z1);
  if (id === 'petreos' && dist > 1.0) return R.petreos_via;
  if (dist > 14) return R.cerca_via;
  if (id === 'peligrosos' && r.z1 > LOTE.z1 - 3) return R.peligrosos_frente;
  return null;
}
/* texturas del plano (vista cenital tipo maqueta), hechas en código una sola vez */
let TEX = null;
function texturas() {
  if (TEX) return TEX;
  const r = (a, b) => a + Math.random() * (b - a);
  const hacer = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h); return { u: c.toDataURL(), w, h }; };
  const base = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
  const motas = (g, w, h, n, cols, s0 = .7, s1 = 1.8) => { for (let i = 0; i < n; i++) { g.globalAlpha = r(.3, .85); g.fillStyle = cols[i % cols.length]; const t = r(s0, s1); g.fillRect(Math.random() * w, Math.random() * h, t, t); } g.globalAlpha = 1; };
  const manchas = (g, w, h, n, col, r0, r1) => { for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, q = r(r0, r1);
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + dx - q, y + dy - q, 2 * q, 2 * q); } } };
  TEX = {
    tierra: hacer(256, 256, (g, w, h) => { base(g, w, h, '#6c5b46'); manchas(g, w, h, 5, 'rgba(40,30,20,.17)', 70, 120); manchas(g, w, h, 6, 'rgba(150,128,96,.13)', 50, 90);
      manchas(g, w, h, 14, 'rgba(48,37,25,.13)', 18, 40); manchas(g, w, h, 12, 'rgba(140,120,90,.12)', 12, 30); manchas(g, w, h, 30, 'rgba(36,27,18,.12)', 4, 10);
      motas(g, w, h, 2400, ['#5f503d', '#7a6852', '#665643', '#857259'], .7, 1.5); motas(g, w, h, 140, ['#a8987c', '#3e3326', '#9b8b70'], 1.2, 2.6); }),
    grava: hacer(96, 96, (g, w, h) => { base(g, w, h, '#76736b'); manchas(g, w, h, 4, 'rgba(40,38,34,.25)', 10, 26); motas(g, w, h, 1100, ['#5c5952', '#9b978d', '#4a4842', '#b5b1a6'], 1, 2.6); }),
    concreto: hacer(128, 128, (g, w, h) => { base(g, w, h, '#8a8d8e'); manchas(g, w, h, 6, 'rgba(60,62,64,.18)', 14, 40); manchas(g, w, h, 4, 'rgba(200,200,196,.15)', 10, 30); motas(g, w, h, 700, ['#77797a', '#a3a5a4', '#6c6e6f']); }),
    pasto: hacer(128, 128, (g, w, h) => { base(g, w, h, '#4b7632'); manchas(g, w, h, 7, 'rgba(28,58,18,.38)', 12, 30); manchas(g, w, h, 6, 'rgba(130,170,76,.28)', 10, 26);
      g.lineWidth = 1; for (let i = 0; i < 900; i++) { const x = Math.random() * w, y = Math.random() * h; g.strokeStyle = ['#37602a', '#6c9c46', '#82b356', '#2f5422'][i % 4]; g.globalAlpha = r(.4, .9); g.beginPath(); g.moveTo(x, y); g.lineTo(x + r(-1, 1), y - r(1.5, 3.5)); g.stroke(); } g.globalAlpha = 1; }),
    asfalto: hacer(128, 128, (g, w, h) => { base(g, w, h, '#32383c'); manchas(g, w, h, 5, 'rgba(18,20,22,.3)', 14, 34); motas(g, w, h, 1000, ['#2a2f33', '#474e52', '#3d4448', '#565d61']); }),
    anden: hacer(36, 36, (g, w, h) => { base(g, w, h, '#9a9a92'); motas(g, w, h, 160, ['#8a8a83', '#aeaea6', '#7c7c75'], .6, 1.4); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, 1, w, 1); g.fillRect(1, 0, 1, h); }),
    madera: hacer(36, 36, (g, w, h) => { base(g, w, h, '#7c6544'); g.fillStyle = '#a98b5d'; for (let y = 2; y < h; y += 7) { g.fillRect(2, y, w - 4, 5); } g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 2; y < h; y += 7) g.fillRect(2, y + 4, w - 4, 1); motas(g, w, h, 90, ['#8f7449', '#c0a274'], .6, 1.4); }),
  };
  return TEX;
}
/* plaqueta de texto legible sobre el plano */
const anchoTxt = (t, tam) => t.length * tam * .53 + 14;
function plaqueta(x, y, lineas, { tam = 12, peso = 600, color = '#eef3f1', fondo = 'rgba(9,15,18,.72)', rot = 0 } = {}) {
  const w = Math.max(...lineas.map(l => anchoTxt(l, tam))) - 2, h = lineas.length * (tam + 3) + 7;
  return `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''}" pointer-events="none"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="4" fill="${fondo}" stroke="rgba(255,255,255,.1)"/>
    <text font-size="${tam}" font-weight="${peso}" text-anchor="middle" fill="${color}">${lineas.map((l, i) => `<tspan x="0" y="${-h / 2 + 4 + (i + 1) * (tam + 3) - 4}">${esc(l)}</tspan>`).join('')}</text></g>`;
}
export function planoPuntos(id, m, { guiado = false } = {}) {
  return new Promise(res => {
    const pos = {}; PUNTOS.forEach((p, i) => pos[p.id] = null);
    // lienzo: lote de 40 × 30 m, el andén y la bandeja con los puntos por ubicar
    const k = 18, pad = 30, Wpx = 40 * k + pad * 2, Hpx = 34.5 * k + pad * 2 + 110; const X = x => pad + (x - LOTE.x0) * k, Y = z => pad + (z - LOTE.z0) * k;
    const bandeja = PUNTOS.map((p, i) => ({ x: -16 + i * 6.6, z: 22.8 }));
    const ratio = (Wpx / Hpx).toFixed(4);
    const el = modal(`<div class="pl-grid"><div class="pl-lienzo"><svg id="plano" viewBox="0 0 ${Wpx} ${Hpx}" style="width:calc(min(100vh - 200px, 790px) * ${ratio})" font-family="Barlow, -apple-system, Helvetica, Arial, sans-serif"><g id="plFondo"></g><g id="plPiezas"></g></svg></div>
      <aside class="pl-lado">${cabecera(m, 'plano', { sinSit: true })}${m.situacion ? `<p class="sit">${esc(txt(m.situacion))}</p>` : ''}<div class="preg">${esc(m.pregunta)}</div>
      <div class="pl-av" id="plAv"></div><div class="plano-est" id="est"></div><div id="fb"></div>
      <div class="pl-ley"><span><svg viewBox="0 0 30 22"><rect x="1" y="1" width="28" height="20" rx="3" fill="#7b8794"/><rect x="1" y="1" width="28" height="20" rx="3" fill="url(#lAcan)"/><rect x="1" y="17" width="28" height="4" fill="#fff"/></svg>Techo acanalado: punto cubierto</span>
      <span><svg viewBox="0 0 30 22"><rect x="1" y="1" width="28" height="20" rx="3" fill="#7b8794"/><rect x="4" y="4" width="22" height="14" rx="2" fill="rgba(0,0,0,.28)"/><rect x="1" y="17" width="28" height="4" fill="#fff"/></svg>Fondo abierto: sin techo</span>
      <span><svg viewBox="0 0 30 22"><defs><pattern id="lAcan" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="2.2" height="5" fill="rgba(255,255,255,.25)"/></pattern></defs><rect x="1" y="1" width="28" height="20" rx="3" fill="none" stroke="rgba(255,255,255,.3)" stroke-dasharray="3 2"/><rect x="1" y="16" width="28" height="5" fill="#fff"/></svg>Raya blanca: lado por donde se descarga</span></div>
      <div class="btns" id="bt"><button class="btn" id="girar">${ico('girarD')} Girar el seleccionado</button><button class="btn pri" id="listo" disabled>Listo</button></div></aside></div>`, { ancho: true });
    ponerPista(id, m);
    const svg = el.querySelector('#plano'); let sel = null, arr = null;
    const T = '#e3ecef', T2 = '#a9bcc2';   // tinta clara del plano
    /* ---- fondo fijo: se dibuja una vez (texturas, zonas, árbol, andén, norte y escala) ---- */
    const TX = texturas(), pat = (n, t) => `<pattern id="t-${n}" width="${t.w}" height="${t.h}" patternUnits="userSpaceOnUse"><image href="${t.u}" width="${t.w}" height="${t.h}"/></pattern>`;
    let f = `<defs>${Object.entries(TX).map(([n, t]) => pat(n, t)).join('')}
      <pattern id="pGrid" width="${k}" height="${k}" patternUnits="userSpaceOnUse" x="${pad}" y="${pad}"><path d="M ${k} 0 L 0 0 0 ${k}" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="1"/></pattern>
      <pattern id="pGrid5" width="${k * 5}" height="${k * 5}" patternUnits="userSpaceOnUse" x="${pad}" y="${pad}"><path d="M ${k * 5} 0 L 0 0 0 ${k * 5}" fill="none" stroke="rgba(255,255,255,.13)" stroke-width="1.2"/></pattern>
      <pattern id="pGridF" width="${k}" height="${k}" patternUnits="userSpaceOnUse" x="${pad}" y="${pad}"><path d="M ${k} 0 L 0 0 0 ${k}" fill="none" stroke="rgba(150,205,222,.06)" stroke-width="1"/></pattern>
      <pattern id="pRaya" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V12" stroke="rgba(255,255,255,.16)" stroke-width="2.4"/></pattern>
      <pattern id="pAcan" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="rgba(0,0,0,.1)"/><rect width="3" height="7" fill="rgba(255,255,255,.2)"/></pattern>
      <pattern id="pRej" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="2" height="6" fill="rgba(10,25,35,.45)"/></pattern>
      <linearGradient id="pSol" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3d6" stop-opacity=".1"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
      <linearGradient id="pBisel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".35" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
      <radialGradient id="pCopa" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#93c45e"/><stop offset=".6" stop-color="#5a8f37"/><stop offset="1" stop-color="#365f22"/></radialGradient>
      <clipPath id="pLote"><rect x="${X(LOTE.x0)}" y="${Y(LOTE.z0)}" width="${40 * k}" height="${30 * k}"/></clipPath>
      <radialGradient id="pHoja" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#a9d86f"/><stop offset=".45" stop-color="#6aa23f"/><stop offset="1" stop-color="#2f5a1e"/></radialGradient>
      <radialGradient id="pHoja2" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#8fc45a"/><stop offset=".5" stop-color="#4f8a30"/><stop offset="1" stop-color="#244a16"/></radialGradient>
      <linearGradient id="pLosa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9bcbb"/><stop offset="1" stop-color="#8e9292"/></linearGradient>
      <radialGradient id="pFondo" cx="45%" cy="40%" r="80%"><stop offset="0" stop-color="#1b2a31"/><stop offset="1" stop-color="#0f181c"/></radialGradient>
      <filter id="pSomZ" x="-20%" y="-20%" width="150%" height="150%"><feDropShadow dx="3" dy="4" stdDeviation="2.2" flood-color="#000" flood-opacity=".5"/></filter>
      <filter id="pDifu" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
      <filter id="pSom" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="2" dy="4" stdDeviation="2.4" flood-color="#000" flood-opacity=".55"/></filter>
      <filter id="pBri" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#cdf5a6" flood-opacity=".85"/><feDropShadow dx="2" dy="5" stdDeviation="3" flood-color="#000" flood-opacity=".5"/></filter></defs>
      <rect width="${Wpx}" height="${Hpx}" fill="url(#pFondo)"/><rect width="${Wpx}" height="${Hpx}" fill="url(#pGridF)"/>`;
    // andén, franja verde y calzada
    f += `<rect x="${X(-21)}" y="${Y(15)}" width="${42 * k}" height="${2.4 * k}" fill="url(#t-anden)"/><rect x="${X(-21)}" y="${Y(15)}" width="${42 * k}" height="3" fill="rgba(0,0,0,.35)"/>
      <rect x="${X(-21)}" y="${Y(17.4)}" width="${42 * k}" height="${1.2 * k}" fill="url(#t-pasto)"/><rect x="${X(-21)}" y="${Y(18.6)}" width="${42 * k}" height="${.9 * k}" fill="url(#t-asfalto)"/>
      <rect x="${X(-21)}" y="${Y(17.4) - 1.5}" width="${42 * k}" height="3" fill="#b9b9b1"/>
      <rect x="${X(PORTON.x0)}" y="${Y(15)}" width="${(PORTON.x1 - PORTON.x0) * k}" height="${3.6 * k}" fill="url(#t-concreto)" opacity=".9"/>
      <text x="${X(19.6)}" y="${Y(16.45)}" font-size="13" font-weight="600" text-anchor="end" fill="#1d2326">Andén · en la calle están los sumideros</text>`;
    // lote: suelo, luz y cuadrícula
    f += `<rect x="${X(LOTE.x0) - 3}" y="${Y(LOTE.z0) - 3}" width="${40 * k + 6}" height="${30 * k + 6}" fill="rgba(0,0,0,.5)" filter="url(#pDifu)"/>
      <rect x="${X(LOTE.x0)}" y="${Y(LOTE.z0)}" width="${40 * k}" height="${30 * k}" fill="url(#t-tierra)"/>
      <rect x="${X(LOTE.x0)}" y="${Y(LOTE.z0)}" width="${40 * k}" height="${30 * k}" fill="url(#pSol)"/>
      <rect x="${X(LOTE.x0)}" y="${Y(LOTE.z0)}" width="${40 * k}" height="${30 * k}" fill="url(#pGrid)"/><rect x="${X(LOTE.x0)}" y="${Y(LOTE.z0)}" width="${40 * k}" height="${30 * k}" fill="url(#pGrid5)"/>
      <g clip-path="url(#pLote)"><rect x="${X(LOTE.x0)}" y="${Y(LOTE.z0)}" width="${40 * k}" height="${30 * k}" fill="none" stroke="rgba(0,0,0,.4)" stroke-width="22" filter="url(#pDifu)"/>
        <path d="M${X(-13.4)} ${Y(15.5)} C${X(-13.4)} ${Y(8)} ${X(-10)} ${Y(5)} ${X(-5)} ${Y(4.5)} M${X(-10.6)} ${Y(15.5)} C${X(-10.6)} ${Y(9)} ${X(-8)} ${Y(6.6)} ${X(-4)} ${Y(6.4)}" fill="none" stroke="rgba(40,30,20,.22)" stroke-width="7" stroke-dasharray="2 2.5" stroke-linecap="round"/></g>`;
    const etqZona = (z, cx, cy, wpx, hpx) => { const n = z.n, uno = anchoTxt(n, 12), es = n.split(' '); let lin = [n];
      if (uno > wpx - 8 || hpx < 24) { const mitad = es.length > 1 ? Math.ceil(es.length / 2) : 1; const dos = [es.slice(0, mitad).join(' '), es.slice(mitad).join(' ')].filter(Boolean);
        if (dos.length === 2 && Math.max(...dos.map(l => anchoTxt(l, 12))) <= wpx - 8 && hpx >= 42) lin = dos; else return plaqueta(cx, Y(z.z0) - 14, [n]); }
      return plaqueta(cx, cy, lin); };
    const techo = { campamento: '#aebcc3', banos: '#8fb3cc', porteria: '#cdbf9f' };
    const etqs = [];
    for (const z of ZONAS) {
      if (z.circulo) { const cx = X(z.circulo.x), cy = Y(z.circulo.z), R = z.circulo.r * k, c = R * .64;
        let sem = 7; const al = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
        const rac = []; for (let i = 0; i < 26; i++) { const a = al() * Math.PI * 2, d = Math.sqrt(al()) * c * .78; rac.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * .95, c * (.26 + al() * .16), al() < .45]); }
        rac.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1]));
        f += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#t-pasto)"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="5" filter="url(#pDifu)"/>
          <circle cx="${cx}" cy="${cy}" r="${R - 1}" fill="none" stroke="rgba(190,236,146,.7)" stroke-width="1.5" stroke-dasharray="6 5"/>
          <ellipse cx="${cx + c * .32}" cy="${cy + c * .38}" rx="${c * 1.08}" ry="${c * .98}" fill="rgba(10,18,6,.55)" filter="url(#pDifu)"/>
          <circle cx="${cx}" cy="${cy}" r="${c * .9}" fill="#2a4d1a"/>
          ${rac.map(([x, y, r, b]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="url(#${b ? 'pHoja2' : 'pHoja'})"/>`).join('')}
          ${rac.filter((_, i) => i % 3 === 0).map(([x, y, r]) => `<circle cx="${(x - r * .3).toFixed(1)}" cy="${(y - r * .35).toFixed(1)}" r="${(r * .32).toFixed(1)}" fill="#d4f29c" opacity=".28"/>`).join('')}`;
        etqs.push(plaqueta(cx, cy + R + 11, ['Árbol que se conserva'])); continue; }
      const x0 = X(z.x0), y0 = Y(z.z0), w = (z.x1 - z.x0) * k, h = (z.z1 - z.z0) * k, cx = x0 + w / 2, cy = y0 + h / 2;
      if (z.id === 'torre') { const e = 9, nc = Math.max(2, Math.round(w / (4.5 * k))), nf = Math.max(2, Math.round(h / (4.5 * k)));
        let col = ''; for (let i = 0; i <= nc; i++) for (let j = 0; j <= nf; j++) { const px = x0 + 10 + (w - 20) * i / nc, py = y0 + 10 + (h - 20) * j / nf; col += `<rect x="${px - 4}" y="${py - 4}" width="8" height="8" fill="#5d6264"/><rect x="${px - 4}" y="${py - 4}" width="8" height="2" fill="rgba(255,255,255,.35)"/>`; }
        f += `<rect x="${x0 + e}" y="${y0 + e}" width="${w}" height="${h}" fill="rgba(0,0,0,.5)" filter="url(#pDifu)"/>
          <path d="M${x0 + w} ${y0} l${e * .6} ${e * .6} V${y0 + h + e * .6} H${x0 + e * .6} L${x0} ${y0 + h} H${x0 + w} Z" fill="#5f6466"/>
          <path d="M${x0} ${y0 + h} l${e * .6} ${e * .6} H${x0 + w + e * .6} L${x0 + w} ${y0 + h} Z" fill="#4c5153"/>
          <rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="url(#pLosa)"/><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="url(#t-concreto)" opacity=".55"/>
          <rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="url(#pGrid)" opacity=".8"/>${col}
          <path d="M${x0 + 1} ${y0 + h - 1} V${y0 + 1} H${x0 + w - 1}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/>
          <rect x="${x0 + 18}" y="${y0 + 18}" width="${w - 36}" height="${h - 36}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.4" stroke-dasharray="10 6"/>
          <text x="${cx}" y="${cy + 2}" font-size="26" font-weight="700" letter-spacing="5" text-anchor="middle" fill="#fff" style="paint-order:stroke" stroke="rgba(30,36,38,.7)" stroke-width="5">TORRE</text>
          <text x="${cx}" y="${cy + 23}" font-size="12" font-weight="700" letter-spacing="1.6" text-anchor="middle" fill="#fff" fill-opacity=".9" style="paint-order:stroke" stroke="rgba(30,36,38,.7)" stroke-width="4">LOSA DE CIMENTACIÓN · FUTURO EDIFICIO</text>`; continue; }
      if (z.id === 'acceso') { f += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="url(#t-grava)"/><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-dasharray="9 6"/>
          <path d="M${cx - 17} ${y0 + 4} V${y0 + h - 4} M${cx + 17} ${y0 + 4} V${y0 + h - 4}" stroke="rgba(30,28,24,.32)" stroke-width="9" stroke-dasharray="3 2"/>
          ${[1, 4, 7].map(zz => `<path d="M${cx - 12} ${Y(zz) - 6} L${cx} ${Y(zz) + 4} L${cx + 12} ${Y(zz) - 6}" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}`;
        etqs.push(plaqueta(cx, Y((z.z0 + 11.2) / 2) + 18, ['Acceso de volquetas'], { rot: -90 })); continue; }
      if (z.id === 'lavado') { f += `<g filter="url(#pSomZ)"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="2" fill="url(#t-concreto)"/><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="2" fill="#4c8fb8" fill-opacity=".35"/>
          <rect x="${x0 + 8}" y="${y0 + 8}" width="${w - 16}" height="${h - 16}" fill="url(#pRej)"/><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="2" fill="none" stroke="rgba(255,255,255,.35)"/></g>`; etqs.push(etqZona(z, cx, cy, w, h)); continue; }
      if (z.id === 'materiales') { f += `<g filter="url(#pSomZ)"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="2" fill="url(#t-madera)"/><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="2" fill="url(#pBisel)"/><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="2" fill="none" stroke="rgba(0,0,0,.4)"/></g>`; etqs.push(etqZona(z, cx, cy, w, h)); continue; }
      // construcciones del campamento: techo acanalado con volumen
      const hor = w >= h, cumb = hor ? `M${x0 + 2} ${cy} H${x0 + w - 2}` : `M${cx} ${y0 + 2} V${y0 + h - 2}`, sombra = hor ? `<rect x="${x0}" y="${cy}" width="${w}" height="${h / 2}" fill="rgba(0,0,0,.2)"/>` : `<rect x="${cx}" y="${y0}" width="${w / 2}" height="${h}" fill="rgba(0,0,0,.2)"/>`;
      f += `<rect x="${x0 + 6}" y="${y0 + 8}" width="${w}" height="${h}" rx="2" fill="rgba(0,0,0,.42)" filter="url(#pDifu)"/>
        <g><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="2" fill="${techo[z.id] || z.c}"/><g ${hor ? '' : `transform="rotate(90 ${cx} ${cy})"`}><rect x="${hor ? x0 : cx - h / 2}" y="${hor ? y0 : cy - w / 2}" width="${hor ? w : h}" height="${hor ? h : w}" fill="url(#pAcan)" opacity=".8"/></g>${sombra}
        <path d="${cumb}" stroke="rgba(255,255,255,.55)" stroke-width="2.4"/><path d="${cumb}" stroke="rgba(0,0,0,.25)" stroke-width="1" transform="translate(0 1.6)"/>
        ${z.id === 'campamento' ? `<rect x="${x0 + w * .2}" y="${cy - h * .32}" width="12" height="9" rx="1.5" fill="#d9dfe1" stroke="rgba(0,0,0,.35)"/><rect x="${x0 + w * .68}" y="${cy + h * .12}" width="12" height="9" rx="1.5" fill="#d9dfe1" stroke="rgba(0,0,0,.35)"/>` : ''}
        <rect x="${x0 + .5}" y="${y0 + .5}" width="${w - 1}" height="${h - 1}" rx="2" fill="none" stroke="rgba(0,0,0,.5)" stroke-width="1.4"/><path d="M${x0 + 1.5} ${y0 + h - 1.5} V${y0 + 1.5} H${x0 + w - 1.5}" fill="none" stroke="rgba(255,255,255,.45)"/></g>`;
      etqs.push(etqZona(z, cx, cy, w, h));
    }
    // cerramiento con parales y el portón
    f += `<rect x="${X(LOTE.x0)}" y="${Y(LOTE.z0)}" width="${40 * k}" height="${30 * k}" fill="none" stroke="rgba(0,0,0,.55)" stroke-width="6"/>
      <path d="M${X(PORTON.x0)} ${Y(15)} H${X(LOTE.x0)} V${Y(LOTE.z0)} H${X(LOTE.x1)} V${Y(LOTE.z1)} H${X(PORTON.x1)}" fill="none" stroke="#e9eef0" stroke-width="2.6"/>`;
    for (let x = LOTE.x0; x <= LOTE.x1 + .01; x += 2.5) for (const z of [LOTE.z0, LOTE.z1]) if (z === LOTE.z0 || x <= PORTON.x0 || x >= PORTON.x1) f += `<rect x="${X(x) - 2.5}" y="${Y(z) - 2.5}" width="5" height="5" fill="#f4f7f8" stroke="rgba(0,0,0,.5)" stroke-width=".8"/>`;
    for (let z = LOTE.z0 + 2.5; z < LOTE.z1; z += 2.5) for (const x of [LOTE.x0, LOTE.x1]) f += `<rect x="${X(x) - 2.5}" y="${Y(z) - 2.5}" width="5" height="5" fill="#f4f7f8" stroke="rgba(0,0,0,.5)" stroke-width=".8"/>`;
    f += `<g transform="translate(${X((PORTON.x0 + PORTON.x1) / 2)} ${Y(15)})"><path d="M${-(PORTON.x1 - PORTON.x0) * k / 2} 0 H${(PORTON.x1 - PORTON.x0) * k / 2}" stroke="#ff8a6b" stroke-width="3" stroke-dasharray="6 4"/>
      <path d="M-8 ${1.2 * k + 6} L0 ${1.2 * k - 6} L8 ${1.2 * k + 6} Z" fill="#ff8a6b" stroke="rgba(0,0,0,.4)"/></g>`;
    etqs.push(plaqueta(X((PORTON.x0 + PORTON.x1) / 2) + 56, Y(16.2), ['Portón'], { color: '#ffb39e', peso: 700 }));
    // escala gráfica y norte
    f += `<g transform="translate(${X(-6.5)} ${Y(16.2) - 4})"><rect x="-8" y="-9" width="${5 * k + 52}" height="24" rx="4" fill="rgba(9,15,18,.78)"/><rect width="${2.5 * k}" height="6" fill="${T}"/><rect x="${2.5 * k}" width="${2.5 * k}" height="6" fill="none" stroke="${T}"/><text x="${5 * k + 8}" y="8" font-size="12.5" font-weight="700" fill="${T}">5 m</text></g>`;
    f += `<g transform="translate(${X(18.2)} ${Y(-12.4)})"><circle r="17" fill="rgba(9,15,18,.8)" stroke="rgba(255,255,255,.35)"/><path d="M0 -12 L6 6 L0 2.5 L-6 6 Z" fill="#fff"/><text y="-21" font-size="12" font-weight="700" text-anchor="middle" fill="#fff" style="paint-order:stroke" stroke="rgba(0,0,0,.6)" stroke-width="3">N</text></g>`;
    f += etqs.join('');
    // bandeja
    const yB = Y(19.6) + 4;
    f += `<rect x="${pad - 10}" y="${yB}" width="${Wpx - 2 * pad + 20}" height="${Hpx - yB - 10}" rx="10" fill="rgba(6,10,12,.6)" stroke="rgba(255,255,255,.1)"/>
      <text transform="translate(${pad + 5} ${(yB + Hpx - 10) / 2}) rotate(-90)" font-size="11" font-weight="700" letter-spacing="2" text-anchor="middle" fill="${T2}">BANDEJA</text>
      ${bandeja.map(b => `<rect x="${X(b.x) - 57}" y="${yB + 8}" width="114" height="${Hpx - yB - 26}" rx="8" fill="rgba(255,255,255,.035)" stroke="rgba(255,255,255,.08)"/>`).join('')}`;
    svg.querySelector('#plFondo').innerHTML = f;
    /* ---- piezas: se repintan al mover ---- */
    const pinta = () => {
      let h = '';
      const encima = [];
      // huecos de la bandeja: siempre visibles, así se ve qué falta y qué ya se ubicó
      PUNTOS.forEach((p, i) => { const b = bandeja[i], w = p.w * k, d = p.d * k, x = X(b.x) - w / 2, y = Y(b.z) - d / 2, u = pos[p.id], err = u ? validarPunto(p.id, u, pos) : null;
        h += `<rect x="${x}" y="${y}" width="${w}" height="${d}" rx="5" fill="rgba(255,255,255,.03)" stroke="rgba(255,255,255,${u ? .14 : .2})" stroke-dasharray="5 4" pointer-events="none"/>`;
        if (u) h += `<use href="#i-${ICONO_PUNTO[p.id]}" x="${X(b.x) - 11}" y="${Y(b.z) - 11}" width="22" height="22" style="color:rgba(255,255,255,.28)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>`;
        h += `<text x="${X(b.x)}" y="${Y(24.8) + 20}" font-size="13.5" font-weight="600" text-anchor="middle" fill="${!u ? T : err ? '#ff9a87' : '#8fe39c'}" pointer-events="none">${u ? (err ? '! ' : '✓ ') : ''}${esc(p.n.split(',')[0])}</text>`; });
      for (const p of PUNTOS) { const u = pos[p.id] || { ...bandeja[PUNTOS.indexOf(p)], rot: 0 }; const r = huellaRot(u.x, u.z, p.w, p.d, u.rot); const err = pos[p.id] ? validarPunto(p.id, u, pos) : null;
        const es = sel === p.id, borde = es ? '#fff' : !pos[p.id] ? 'rgba(255,255,255,.45)' : err ? '#ff7059' : 'rgba(255,255,255,.6)', bw = es ? 2 : err ? 2.2 : 1.2;
        const fr = frentePunto(p, u, .3), x0 = X(r.x0), y0 = Y(r.z0), wpx = (r.x1 - r.x0) * k, hpx = (r.z1 - r.z0) * k, isz = Math.min(24, Math.min(wpx, hpx) * .5);
        h += `<g data-p="${p.id}" style="cursor:grab" filter="url(#${es ? 'pBri' : 'pSom'})"><rect x="${x0}" y="${y0}" width="${wpx}" height="${hpx}" rx="4" fill="${p.color}"/>
          ${p.cubierto ? `<rect x="${x0}" y="${y0}" width="${wpx}" height="${hpx}" rx="4" fill="url(#pAcan)"/>` : `<rect x="${x0 + 4}" y="${y0 + 4}" width="${wpx - 8}" height="${hpx - 8}" rx="2" fill="rgba(0,0,0,.24)"/>`}
          <rect x="${x0}" y="${y0}" width="${wpx}" height="${hpx}" rx="4" fill="url(#pBisel)"/>
          <rect x="${X(fr.x0)}" y="${Y(fr.z0)}" width="${(fr.x1 - fr.x0) * k}" height="${(fr.z1 - fr.z0) * k}" fill="#fff" fill-opacity=".92"/>
          <rect x="${x0 + .5}" y="${y0 + .5}" width="${wpx - 1}" height="${hpx - 1}" rx="4" fill="none" stroke="${borde}" stroke-width="${bw}"/>
          <rect class="hl" x="${x0 - 2}" y="${y0 - 2}" width="${wpx + 4}" height="${hpx + 4}" rx="6" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.85)" stroke-width="1.5"/>
          <circle cx="${X(u.x)}" cy="${Y(u.z)}" r="${isz * .78}" fill="rgba(0,0,0,.28)"/>
          <use href="#i-${ICONO_PUNTO[p.id]}" x="${X(u.x) - isz / 2}" y="${Y(u.z) - isz / 2}" width="${isz}" height="${isz}" style="color:#fff" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
        const sx = X(r.x1) - 3, sy = Y(r.z0) + 3;
        if (pos[p.id] && err) h += `<circle cx="${sx}" cy="${sy}" r="8" fill="#ff7059" stroke="#1a0d0a" stroke-width="1.5"/><text x="${sx}" y="${sy + 4}" font-size="11" font-weight="800" text-anchor="middle" fill="#fff">!</text>`;
        else if (pos[p.id]) h += `<circle cx="${sx}" cy="${sy}" r="8" fill="#6bd47c" stroke="#0c1a06" stroke-width="1.5"/><path d="M${sx - 3.5} ${sy} l2.5 2.5 l4.5 -5" fill="none" stroke="#0c1a06" stroke-width="2"/>`;
        h += `</g>`;
        const nom = esc(p.n.split(',')[0]);
        if (pos[p.id] && es) encima.push(`<g pointer-events="none" transform="translate(${X(u.x)} ${Y(r.z0) - 12})"><rect x="${-nom.length * 4.1 - 9}" y="-15" width="${nom.length * 8.2 + 18}" height="22" rx="5" fill="#0e171b" stroke="rgba(255,255,255,.3)"/><text y="1" font-size="13" font-weight="700" text-anchor="middle" fill="#fff">${nom}</text></g>`); }
      svg.querySelector('#plPiezas').innerHTML = h + encima.join('');
      const est = PUNTOS.map(p => { const e = pos[p.id] ? validarPunto(p.id, pos[p.id], pos) : 'Sin ubicar'; const c = !pos[p.id] ? '' : e ? 'no' : 'ok';
        return `<span class="${c}" title="${esc(e || '')}"><i class="sw" style="background:${p.color}">${ico(ICONO_PUNTO[p.id])}</i><b>${esc(p.n.split(',')[0])}</b><em>${!pos[p.id] ? 'Sin ubicar' : e ? 'Revisar' : 'Bien ubicado'}</em></span>`; }).join('');
      el.querySelector('#est').innerHTML = est;
      const s = sel && pos[sel] ? validarPunto(sel, pos[sel], pos) : null; el.querySelector('#fb').innerHTML = s ? `<div class="mal">${esc(txt(s))}</div>` : '';
      const bien = PUNTOS.filter(p => pos[p.id] && !validarPunto(p.id, pos[p.id], pos)).length, todos = bien === PUNTOS.length, bL = el.querySelector('#listo');
      el.querySelector('#plAv').innerHTML = `<b>${bien}<small> / ${PUNTOS.length}</small></b><span>Bien ubicados<i>${PUNTOS.map(p => `<s class="${!pos[p.id] ? '' : validarPunto(p.id, pos[p.id], pos) ? 'no' : 'ok'}"></s>`).join('')}</i></span>`;
      if (!bL) return; bL.disabled = !todos; const tl = todos ? 'Listo' : `Listo · ${PUNTOS.length - bien === 1 ? 'falta 1 punto' : `faltan ${PUNTOS.length - bien} puntos`}`;
      if (bL.dataset.t !== tl) { bL.dataset.t = tl; bL.innerHTML = todos ? `Listo ${ico('check')}` : `${ico('candado')} ${tl}`; }
    };
    const aMetros = e => { const r = svg.getBoundingClientRect(); const sx = (e.clientX - r.left) / r.width * Wpx, sy = (e.clientY - r.top) / r.height * Hpx; return [LOTE.x0 + (sx - pad) / k, LOTE.z0 + (sy - pad) / k]; };
    let ultimoToque = 0;
    svg.addEventListener('pointerdown', e => { const g = e.target.closest('[data-p]'); if (!g) return; const id = g.dataset.p; svg.setPointerCapture(e.pointerId);
      if (performance.now() - ultimoToque < 320 && sel === id && pos[id]) { pos[id].rot = (pos[id].rot + Math.PI / 2) % (Math.PI * 2); pinta(); return; } ultimoToque = performance.now();
      sel = id; const [mx, mz] = aMetros(e); const u = pos[id] || { ...bandeja[PUNTOS.findIndex(p => p.id === id)], rot: 0 }; arr = { id, dx: u.x - mx, dz: u.z - mz, rot: u.rot }; pinta(); });
    svg.addEventListener('pointermove', e => { if (!arr) return; const [mx, mz] = aMetros(e); const snap = v => Math.round(v * 4) / 4; pos[arr.id] = { x: snap(mx + arr.dx), z: snap(mz + arr.dz), rot: arr.rot }; if (pos[arr.id].z > LOTE.z1 + 1) pos[arr.id] = null; pinta(); });
    svg.addEventListener('pointerup', () => { if (arr) { const e = pos[arr.id] && validarPunto(arr.id, pos[arr.id], pos); if (e) decir(e, { ms: 3800 }); } arr = null; });
    el.querySelector('#girar').onclick = () => { if (sel && pos[sel]) { pos[sel].rot = (pos[sel].rot + Math.PI / 2) % (Math.PI * 2); pinta(); } };
    el.querySelector('#listo').onclick = () => { const d = registrar(id, true); el.querySelector('#fb').innerHTML = porQue(m); el.querySelector('#bt').innerHTML = '<button class="btn pri" id="seguir">Seguir</button>'; el.querySelector('#seguir').onclick = () => { cerrarModal(); res({ ok: true, d, puntos: JSON.parse(JSON.stringify(pos)) }); }; decir('Así quedan en el plano. En Preliminares se construyen justo ahí.', { expr: 'feliz' }); };
    pinta();
    if (guiado) (async () => { const orden = ['petreos', 'madera', 'metales', 'reciclables', 'ordinarios', 'peligrosos']; const exp = { petreos: 'Pétreos, pegado al acceso: la volqueta carga sin entrar a la obra.', madera: 'Madera, cerca del acceso y con techo.', metales: 'Metales, también junto al acceso, para el camión de la chatarra.', reciclables: 'Papel, cartón y plásticos, cerca de la portería y con techo.', ordinarios: 'No aprovechables, al lado.', peligrosos: 'Peligrosos, lejos del frente y de la zona verde, con techo y dique.' };
      for (const pid of orden) { sel = pid; pos[pid] = { ...RECOMENDADO[pid] }; pinta(); await decir(exp[pid], { ms: 2600 }); } })();
  });
}

/* ---------- gestores y transportadores ---------- */
export function gestores(id, m, { guiado = false } = {}) {
  return new Promise(res => {
    const ver = new Set(), sel = { g: null, t: null }; const bog = enBogota();
    const valido = g => g.autorizado, okT = t => !bog || t.pin;
    const el = modal(`${cabecera(m, 'volqueta')}<div class="preg">Gestor para los pétreos</div><div class="gest" id="gg"></div><div class="preg">Transportador</div><div class="gest" id="gt"></div><div id="fb"></div><div class="btns" id="bt"><button class="btn pri" id="listo" disabled>Escoger estos</button></div>`);
    ponerPista(id, m);
    const pinta = () => {
      el.querySelector('#gg').innerHTML = m.gestores.map(g => `<div class="gc ${sel.g === g.id ? 'sel' : ''} ${guiado && g.id === 'A' ? 'op guia' : ''}"><b>${esc(g.n)}</b><div>${esc(g.que)}</div><div>${esc(g.precio)}</div>
        ${ver.has(g.id) ? `<div class="v ${g.autorizado ? 'ok' : 'no'}">${g.autorizado ? '✓ Aparece autorizado' + (g.aprovecha ? ' · aprovecha' : ' · disposición final') : '✗ ' + esc(txt(g.motivo))}</div>` : ''}
        <div class="acc"><button data-ver="${g.id}">${ico('cum')} Verificar</button><button class="pri" data-g="${g.id}">Escoger</button></div></div>`).join('');
      el.querySelector('#gt').innerHTML = m.transportes.map(t => `<div class="gc ${sel.t === t.id ? 'sel' : ''}"><b>${esc(t.n)}</b><div>${esc(t.que)}</div>
        ${ver.has(t.id) ? `<div class="v ${okT(t) ? 'ok' : 'no'}">${bog ? (t.pin ? '✓ PIN-TRANS vigente y QR' : '✗ No tiene PIN-TRANS') : (t.pin ? '✓ Carpa y documentos al día' : '✓ La norma nacional no exige registro; revisar carpa y altura de carga')}</div>` : ''}
        <div class="acc"><button data-ver="${t.id}">${ico('cum')} Verificar</button><button class="pri" data-tr="${t.id}">Escoger</button></div></div>`).join('');
      el.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { ver.add(b.dataset.ver); pinta(); });
      el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { if (!ver.has(b.dataset.g)) { decir(txt('Primero verifícalo en {verificar}.')); return; } sel.g = b.dataset.g; pinta(); });
      el.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { if (!ver.has(b.dataset.tr)) { decir('Primero verifica el transportador.'); return; } sel.t = b.dataset.tr; pinta(); });
      el.querySelector('#listo').disabled = !(sel.g && sel.t);
    };
    pinta(); if (guiado) decir('Verifica los tres: el más barato no está autorizado, y uno es disposición final. Escoge el que está autorizado y aprovecha.');
    el.querySelector('#listo').onclick = () => {
      const g = m.gestores.find(x => x.id === sel.g), t = m.transportes.find(x => x.id === sel.t);
      const malG = !valido(g) ? m.x_B : !g.aprovecha ? m.x_C : null, malT = !okT(t) ? m.x_T2 : null; const ok = !malG && !malT;
      const d = registrar(id, ok);
      if (ok) { el.querySelector('#fb').innerHTML = porQue(m); el.querySelector('#bt').innerHTML = '<button class="btn pri" id="seguir">Seguir</button>'; el.querySelector('#seguir').onclick = () => { cerrarModal(); res({ ok: true, d, gestor: g, transporte: t }); }; decir(m.por_que, { expr: 'feliz' }); }
      else { el.querySelector('#fb').innerHTML = `<div class="mal"><b>Consecuencia:</b> ${esc(txt(malG || malT))}</div>`; decir(malG || malT, { expr: 'preocupada' }); }
    };
  });
}

/* ---------- programa de manejo: revisar secciones, completar, fecha límite ---------- */
export function programa(id, m, { guiado = false, inicio, hallazgo } = {}) {
  return new Promise(async res => {
    const secs = norma('OB-PROGRAMA').secciones, info = m.secciones, listo = {};
    for (const s of secs) if (info[s].de) listo[s] = !!S.carpeta[{ M1: 'ficha', M2: 'proyeccion', M3: 'plano', M4: 'gestores' }[info[s].de]];
    const paso1 = () => new Promise(r => {
      const el = modal(`${cabecera(m, 'doc')}<div class="preg">Secciones del ${esc(norma('OB-PROGRAMA').documento)}</div>
        <table class="t secc"><tbody>${secs.map(s => `<tr class="${listo[s] ? 'lista' : ''}"><td class="est">${ico(listo[s] ? 'check' : 'doc')}</td><td><b>${esc(info[s].n)}</b>${info[s].de ? `<br><small>Viene de la carpeta</small>` : ''}</td><td id="s-${s}" style="text-align:right">${listo[s] ? '<span class="pill ok">Lista</span>' : `<button class="btn" data-s="${s}">Completar ${ico('flecha')}</button>`}</td></tr>`).join('')}</tbody></table>
        <div id="fb"></div><div class="btns" id="bt"><button class="btn pri" id="sig" disabled>Seguir a la fecha</button></div>`);
      ponerPista(id, m);
      const chk = () => { el.querySelector('#sig').disabled = !secs.every(s => listo[s]); };
      el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => completar(b.dataset.s).then(() => { listo[b.dataset.s] = true; r2(); }));
      const r2 = () => { paso1().then(r); }; chk(); el.querySelector('#sig').onclick = () => r();
      if (guiado) decir('Faltan prevención, demolición selectiva y aprovechamiento. Te ayudo con cada una.');
    });
    const completar = (s) => new Promise(async r => {
      const sub = { ...m, titulo: info[s].n, situacion: '', por_que: m.por_que };
      if (s === 'prevencion') { const x = await multiple(id + '-prev', { ...sub, por_que: 'Lo que no se compra de más ni se corta en obra no se vuelve residuo: la prevención va primero en el programa.' }, info[s].opciones, info[s].pregunta, { guiado, minimo: 2 }); r(x); }
      else if (s === 'demolicion') { const aplica = false; const x = await eleccion(id + '-dem', { ...sub, pregunta: info[s].pregunta, opciones: [{ t: 'No aplica: el terreno está vacío, no hay construcciones que demoler', ok: !aplica }, { t: 'Sí aplica: siempre se llena', ok: aplica, x: 'Solo aplica si hay algo que demoler; se marca que no aplica y por qué.' }], por_que: 'La demolición selectiva aplica cuando hay construcciones: se desmonta por tipos para aprovechar más.' }, { guiado }); r(x); }
      else if (s === 'aprovechamiento') { const x = await eleccion(id + '-apr', { ...sub, pregunta: info[s].pregunta, opciones: info[s].opciones.map(o => ({ ...o, x: o.ok ? '' : 'Reusar la tierra limpia en la misma obra cuenta como aprovechamiento.' })), por_que: 'Lo que se reutiliza dentro de la obra cuenta para la meta.' }, { guiado }); r(x); }
      else r();
    });
    await paso1();
    // fecha límite
    const prog = norma('OB-PROGRAMA'), { restarHabiles, restarCalendario, fmtFecha } = await import('./sim.js');
    const fCal = restarCalendario(inicio, prog.plazo.dias), fHab = restarHabiles(inicio, prog.plazo.dias), buena = prog.plazo.tipo === 'hábiles' ? fHab : fCal, otra = prog.plazo.tipo === 'hábiles' ? fCal : fHab;
    const tarde = new Date(inicio); tarde.setDate(tarde.getDate() - 5);
    const r2 = await eleccion(id, { ...m, titulo: 'Fecha límite para radicar', situacion: '', pregunta: txt(m.fecha_pregunta), opciones: [
      { t: fmtFecha(buena, true), ok: true }, { t: fmtFecha(otra, true), ok: false, x: prog.plazo.tipo === 'hábiles' ? 'En Bogotá el plazo es en días hábiles: sin contar sábados, domingos ni festivos, la fecha queda antes.' : 'La norma nacional cuenta días calendario.' },
      { t: fmtFecha(tarde, true), ok: false, x: 'Cinco días antes ya no se cumple el plazo y la obra no podría empezar.' }], por_que: m.por_que }, { guiado });
    res({ ok: true, d: S.decisiones[S.etapa + '-' + id], limite: buena });
  });
}

/* ---------- inspección de los puntos construidos (etapa 1) ---------- */
export function inspeccion(id, m, puntos, { guiado = false, enfocar } = {}) {
  return new Promise(res => {
    const items = Object.entries(m.chequeo), req = p => ['separacion', 'barrera', 'drenaje', 'senal', ...(p.def.cubierto ? ['cubierta'] : []), ...(p.def.id === 'peligrosos' ? ['dique'] : [])];
    const marc = {}; Object.keys(puntos).forEach(k => marc[k] = new Set()); let actual = Object.keys(puntos)[0];
    const el = modal(`${cabecera(m, 'cum')}<div id="tabsP" class="seg"></div><div class="preg" id="qP"></div><div id="ops"></div><div id="fb"></div><div class="btns" id="bt"><button class="btn pri" id="listo">Terminar la revisión</button></div>`, { lateral: true });
    ponerPista(id, m, { marcar: () => { guiado = true; pinta(); return true; } });
    const pinta = () => {
      el.querySelector('#tabsP').innerHTML = Object.values(puntos).map(p => `<button class="${actual === p.def.id ? 'on' : ''}" data-p="${p.def.id}"><i class="sw" style="background:${p.def.color}">${ico(ICONO_PUNTO[p.def.id] || 'doc')}</i>${esc(p.def.n.split(',')[0])}</button>`).join('');
      el.querySelector('#qP').textContent = `¿Qué debe tener el punto de ${puntos[actual].def.n.toLowerCase()}? Marca todo lo que exige.`;
      el.querySelector('#ops').innerHTML = items.map(([k, n]) => `<button class="op ${marc[actual].has(k) ? 'marc' : ''} ${guiado && req(puntos[actual]).includes(k) ? 'guia' : ''}" data-k="${k}"><span class="chk">${marc[actual].has(k) ? '☑' : '☐'}</span> ${esc(n)}</button>`).join('');
      el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { actual = b.dataset.p; enfocar && enfocar(puntos[actual]); pinta(); });
      el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const s = marc[actual]; s.has(b.dataset.k) ? s.delete(b.dataset.k) : s.add(b.dataset.k); pinta(); });
    };
    enfocar && enfocar(puntos[actual]); pinta();
    if (guiado) decir('Todos llevan separación, barrera, drenaje y señal. Madera, papel y peligrosos, además, techo. Peligrosos, también dique.');
    el.querySelector('#listo').onclick = () => {
      let errores = 0; for (const p of Object.values(puntos)) { const r = req(p), s = marc[p.def.id]; errores += r.filter(x => !s.has(x)).length + [...s].filter(x => !r.includes(x)).length; }
      const d = registrar(id, errores === 0);
      if (errores) { el.querySelector('#fb').innerHTML = `<div class="mal">Hay ${errores} ${errores > 1 ? 'casillas' : 'casilla'} por revisar. Recorre cada punto otra vez.</div>`; decir('Revisa otra vez: cada tipo de residuo pide cosas distintas.', { expr: 'preocupada' }); return; }
      const hallazgos = m.fallas.filter(f => puntos[f.punto]);
      el.querySelector('#fb').innerHTML = `<div class="mal"><b>Encontraste ${hallazgos.length} fallas en lo construido:</b><ul>${hallazgos.map(f => `<li>${esc(f.t)}</li>`).join('')}</ul></div>${porQue(m)}`;
      el.querySelector('#bt').innerHTML = '<button class="btn pri" id="seguir">Ordenar las correcciones</button>'; el.querySelector('#seguir').onclick = () => { cerrarModal(); res({ ok: true, d, fallas: hallazgos }); };
      decir('Bien revisado. Ahora la cuadrilla corrige lo que falta.', { expr: 'feliz' });
    };
  });
}

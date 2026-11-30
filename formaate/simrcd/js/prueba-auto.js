/* Prueba automática de punta a punta (solo para desarrollo; el juego no la carga).
   Uso en la consola: const P = await import('./js/prueba-auto.js'); await P.iniciar(); await P.correr(120);
   Corre la simulación cuadro a cuadro (sirve aunque la pestaña esté en segundo plano) y contesta en modo guiado. */
import * as M from './motor.js';
import { txt } from './estado.js';
export const LOG = [], ERR = [], CRUCES = new Set();
addEventListener('error', e => ERR.push(e.message)); addEventListener('unhandledrejection', e => ERR.push(String(e.reason && e.reason.stack || e.reason)));
const clic = sel => { const b = document.querySelector(sel); if (b && !b.disabled) { b.click(); return true; } return false; };
export function auto() {
  if (document.getElementById('globo').classList.contains('ver') && clic('#gAcc button')) return 'maatilda';
  const cap = document.getElementById('capa'); if (!cap.classList.contains('ver')) return null;
  if (clic('#seguir')) return 'seguir'; if (clic('#cSig')) return 'cierre';
  if (document.querySelector('#plano')) return clic('#listo') ? 'plano' : null;
  if (document.querySelector('.gest')) { clic('[data-ver="A"]'); clic('[data-ver="T1"]'); clic('[data-g="A"]'); clic('#modal [data-tr="T1"]'); return clic('#listo') ? 'gestores' : null; }
  if (document.querySelector('#tabsP')) { for (const t of [...document.querySelectorAll('#tabsP button')]) { const id = t.dataset.p; document.querySelector(`#tabsP [data-p="${id}"]`).click(); document.querySelectorAll('#ops .op.guia').forEach(b => { if (!b.classList.contains('marc')) b.click(); }); } return clic('#listo') ? 'inspeccion' : null; }
  if (document.querySelector('[data-s]')) { clic('[data-s]'); return 'completar'; }
  if (clic('#sig')) return 'sig';
  const guias = [...document.querySelectorAll('#ops .op.guia')].filter(b => !b.classList.contains('marc') && !b.classList.contains('si'));
  if (guias.length) { guias.forEach(b => b.click()); clic('#listo'); return 'guia'; }
  if (document.querySelector('table.t select')) { document.querySelectorAll('table.t select').forEach(sel => { const f = buenas().den[sel.dataset.f]; if (f && sel.value !== String(f)) { sel.value = String(f); sel.dispatchEvent(new Event('change')); } }); return clic('#listo') ? 'proyeccion' : null; }
  const bt = buenas().textos, ops = [...document.querySelectorAll('#ops .op')].filter(b => !b.disabled && bt.has(b.textContent.replace(/^[☐☑] /, '').trim()));
  if (ops.length) { ops.forEach(b => { if (!b.classList.contains('marc')) b.click(); }); clic('#listo'); return 'correcta'; }
  if (clic('#listo')) return 'listo';
  return null;
}
/* respuestas correctas según los datos (para cuando no hay modo guiado) */
let _b = null;
function buenas() { if (_b) return _b; const S = window.SIM.S, textos = new Set(), den = {};
  const rec = o => { if (Array.isArray(o)) o.forEach(rec); else if (o && typeof o === 'object') { if (o.ok === true && o.t) { textos.add(o.t); textos.add(txt(o.t)); } if (o.id && o.ok !== undefined && typeof o.ok === 'number') den[o.id] = o.ok; for (const v of Object.values(o)) rec(v); } };
  rec(S.datos.etapas); _b = { textos, den }; return _b; }
export async function iniciar(param = {}) {
  window.SIM_AUTO = true;
  for (const [k, v] of Object.entries(param)) document.querySelector(`#lobby .seg[data-k="${k}"] [data-v="${v}"]`)?.click();
  clic('#lEmp'); await new Promise(r => setTimeout(r, 600));
}
const canal = new MessageChannel(); let _r = null; canal.port1.onmessage = () => { const f = _r; _r = null; f && f(); };
const macro = () => new Promise(r => { _r = r; canal.port2.postMessage(0); });
export async function correr(s, dt = .05) {
  const n = Math.round(s / dt);
  for (let i = 0; i < n; i++) { for (const f of M.CADA_CUADRO) f(dt); for (let k = 0; k < 6; k++) await null; if (i % 25 === 0) await macro(); if (i % 20 === 0) for (const c of atraviesa()) if (![...CRUCES].some(x => x.endsWith(c))) CRUCES.add(window.SIM.R.dia.toFixed(1) + " " + c);
    if (i % 8 === 0) { const a = auto(); if (a) LOG.push(window.SIM.R.dia.toFixed(1) + ' ' + a); } }
  return estado();
}
export function estado() { const S = window.SIM; return { etapa: S.S.etapa, dia: S.R.dia.toFixed(1), carpeta: Object.keys(S.S.carpeta), log: LOG.slice(-8), err: ERR.slice(-5), cruces: [...CRUCES].slice(0, 12), personas: S.MUNDO.personas.map(p => `${p.n} ${p.x.toFixed(1)},${p.z.toFixed(1)} ${p.anim}`), vehiculos: S.MUNDO.vehiculos.map(v => `${v.tipo} ${v.x.toFixed(1)},${v.z.toFixed(1)}`) }; }
export async function foto(x, z, zoom, escena = 'obra') { if (x != null) { M.VISTA[escena].target.set(x, 0, z); M.VISTA[escena].zoom = zoom; } for (let i = 0; i < 80; i++) for (const f of M.CADA_CUADRO) f(0); await new Promise(r => setTimeout(r, 1300)); }
/* ¿alguien atravesó algo? revisa personas y vehículos contra las huellas sólidas y entre sí */
export function atraviesa() {
  const S = window.SIM, out = [];
  for (const p of S.MUNDO.personas) for (const h of S.HUELLAS) if (h.activa && h.tipo === 'solido' && p.x > h.x0 + .05 && p.x < h.x1 - .05 && p.z > h.z0 + .05 && p.z < h.z1 - .05) out.push(`${p.n} dentro de ${h.nombre}`);
  const ps = S.MUNDO.personas; for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (Math.hypot(ps[i].x - ps[j].x, ps[i].z - ps[j].z) < .45) out.push(`${ps[i].n} ⟷ ${ps[j].n}`);
  return out;
}

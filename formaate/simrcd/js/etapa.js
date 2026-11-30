/* Lo común a todas las etapas: preparar el reloj y la interfaz, la reunión de arranque, los momentos con el calendario
   retenido y los escalones de Maat, y el cierre con la carpeta, los indicadores y la conversación. */
import { R, hastaDia, seg, fechaDe, fmtFecha, acelerar } from './sim.js';
import { S, txt, esc, indicadores, meta, cumplimiento } from './estado.js';
import * as UI from './ui.js';
const ico = UI.ico;
import { CTX } from './main.js';
import { guardarProgreso } from '../../comun/perfil.js';

/* avance que muestra el portal ForMAATe en la tarjeta de Sim RCD (etapas 0 a 17: 18 en total) */
const TOTAL = 18;
const avance = (et, num, hecha) => guardarProgreso('simrcd', { texto: `Etapa ${num} de ${TOTAL} · ${et.n}${hecha ? ' · terminada' : ''}`, pct: (num + (hecha ? 1 : 0)) / TOTAL * 100, terminado: hecha && num + 1 >= TOTAL, etapa: num });

export function prepararEtapa(id, num, { ritmo, inicio }) {
  const et = S.datos.etapas[id]; S.etapa = id; R.dia = 0; R.ritmo = ritmo; R.retenido = null; if (inicio) R.inicio = new Date(inicio);
  UI.pintarEtapa(et, num); UI.ponerTareas(et.tareas.filter(t => visible(t))); UI.ponerVel(1);
  S.numEtapa = num; avance(et, num, false);
  return et;
}
export const visible = t => !(t.solo === 'bogota' && S.param.norma !== 'bogota') && !(t.solo === 'hallazgo' && S.param.hallazgo === 'ninguno');

/* diálogo de una reunión: cada persona dice su línea con su globo */
export async function dialogo(lineas, quienes) { for (const l of lineas) { const p = quienes[l.quien]; if (!p) continue; await p.decir(txt(l.t), Math.max(3.2, l.t.length * .055)); await seg(.3); } }

/* un momento: el calendario se detiene en ese día hasta que el jugador decide; Maat sube los escalones si no lo hace */
export async function momento(et, tareaId, dia, jugar, { abrir = null, avance = null, marcar = null } = {}) {
  const t = et.tareas.find(x => x.id === tareaId); if (!t || !visible(t)) return null;
  await hastaDia(dia); R.retenido = dia; const ritmoAntes = acelerar(1);
  const m = marcar ? marcar() : null;
  UI.novedad(`Tu tarea: <b>${esc(txt(t.t))}</b>`);
  const { guiado } = await UI.esperarTarea(t, { abrir, avance, et });
  if (m) m.quitar();
  const r = await jugar(guiado);
  UI.estadoTarea(tareaId, 'hecha'); R.retenido = null; UI.pintarIndicadores(); acelerar(ritmoAntes || 1);
  return r;
}
export function tareaEnCurso(id) { UI.estadoTarea(id, 'curso'); }
export function tareaHecha(id) { UI.estadoTarea(id, 'hecha'); }

/* cierre de la etapa */
export function cierre(et, { siguiente = 'Seguir' } = {}) {
  window.SIM_SONIDO?.ambiente('cierre');
  avance(et, S.numEtapa ?? 0, true);
  return new Promise(res => { const pinta = () => {
    const i = indicadores(), mt = meta();
    const ents = et.entregables.filter(e => visible(e));
    const m = UI.modal(`<span class="ob">Fin de la etapa</span><h2>${esc(et.n)}</h2><p class="sit">${esc(txt(et.maatilda.cierre))}</p>
      <div class="ficha"><b>Lo que quedó en la carpeta</b><ul style="margin:6px 0 0;padding-left:20px">${ents.map(e => `<li>${S.carpeta[e.id] ? '✅' : '⬜'} ${esc(txt(e.n))}</li>`).join('')}</ul></div>
      <div class="premio">${ico('cum')}<div><b>Cumplimiento de la norma: ${cumplimiento(et.entregables) ?? '—'} %</b><small>Todo lo que pide la norma en esta etapa quedó hecho y en la carpeta.</small></div></div>
      <table class="t"><tbody><tr><td>Conocimiento</td><td><b>${i.cum ?? '—'}${i.cum != null ? ' %' : ''}</b></td><td class="ref">100 % es decidir bien a la primera, sin pedir ayuda</td></tr>
      <tr><td>Orden de la obra</td><td><b>${i.ord ?? '—'}${i.ord != null ? ' %' : ''}</b></td><td class="ref">Residuos en su punto</td></tr>
      <tr><td>Aprovechamiento previsto</td><td><b>${i.apr ?? '—'}${i.apr != null ? ' %' : ''}</b></td><td class="ref">${mt ? `Meta: ${mt} %` : ''}</td></tr>
      <tr><td>Ayudas de Maat</td><td><b>${S.ayudas}</b></td><td class="ref">Pistas pedidas y recordatorios</td></tr></tbody></table>
      <div class="porq"><b>Para conversar:</b><ul style="margin:6px 0 0;padding-left:20px">${et.cierre.preguntas.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>
      <div class="btns"><button class="btn" id="cCarp">📁 Ver la carpeta</button><button class="btn pri" id="cSig">${esc(siguiente)}</button></div>`);
    m.querySelector('#cCarp').onclick = () => { UI.abrirCarpeta(pinta); };
    m.querySelector('#cSig').onclick = () => { UI.cerrarModal(); res(); };
  }; pinta(); });
}

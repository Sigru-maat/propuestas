/* Modo foto (solo para revisar el aspecto visual; el juego normal no lo carga).
   ?foto=<escena> lleva la simulación a un momento fijo, pone la cámara y avisa con window.FOTO_LISTA.
   Lo usa herramientas/foto.py. Cada escena: parámetros del lobby, hasta cuándo correr, segundos extra y cámara. */
import * as M from './motor.js';
import * as P from './prueba-auto.js';

const tarea = (id, e = 'hecha') => (document.querySelector(`.tarea[data-t="${id}"]`)?.className || '').includes(e);
const veh = t => window.SIM.MUNDO.vehiculos.find(v => v.tipo === t);
const pers = n => window.SIM.MUNDO.personas.find(p => p.n === n);
const globo = () => document.getElementById('globo').classList.contains('ver');
const habla = () => !!document.querySelector('.dice');
const E01 = { etapaInicial: 'E01' };

export const ESCENAS = {
  lobby:       { lobby: true },
  carga:       { carga: true },
  maat:        { param: {}, hasta: () => globo(), sinAuto: true, ui: true },
  oficina:     { param: {}, hasta: () => window.SIM.S.etapa === 'E00' && habla(), extra: .5, escena: 'oficina' },
  lote:        { param: {}, hasta: () => !!veh('camioneta'), extra: .5, cam: [0, 2, .95] },
  calle:       { param: {}, hasta: () => !!veh('camioneta'), extra: 1, cam: [-2, 20.5, 2.3] },
  topografia:  { param: {}, hasta: () => !!pers('Cadenero'), extra: 3, cam: [-6, 6, 2.0] },
  suelos:      { param: {}, hasta: () => !!pers('Operador') && pers('Operador').anim === 'operar', extra: 2, cam: [-3, 6.5, 2.6] },
  limpieza:    { param: { hallazgo: 'enterrados' }, hasta: () => { const v = veh('volqueta'); return v && Math.hypot(v.x - 8.8, v.z - 7.4) < .4; }, extra: 4, cam: [7, 3, 2.6] },
  contaminada: { param: { norma: 'nacional', hallazgo: 'contaminado' }, hasta: () => window.SIM.MUNDO.personas.some(p => p.rol === 'respel' && p.anim === 'palear'), extra: 3, cam: [13.5, -4, 3.0] },
  materiales:  { param: E01, hasta: () => !!veh('estacas') && window.SIM.MUNDO.personas.some(p => p.anim === 'agachar'), extra: 1, cam: [-9, 7, 2.3] },
  puntos:      { param: E01, hasta: () => tarea('T2'), extra: 1, cam: [-8, 4, 1.7] },
  cerramiento: { param: E01, hasta: () => tarea('T4'), extra: 2, cam: [-3, 13, 1.6] },
  campamento:  { param: E01, hasta: () => tarea('T6'), extra: 1, cam: [-13, -8, 2.0] },
  induccion:   { param: E01, hasta: () => tarea('T7') && habla(), extra: .3, cam: [-9.2, -9, 2.8] },
  decision:    { param: {}, hasta: () => !!document.querySelector('#plano'), sinAuto: true, ui: true },
};

export async function correrFoto(nombre) {
  const F = ESCENAS[nombre];
  try {
    if (!F) throw new Error('No existe la escena ' + nombre + '. Escenas: ' + Object.keys(ESCENAS).join(', '));
    if (F.carga) { document.getElementById('cPaso').textContent = 'Construyendo el barrio'; await new Promise(r => setTimeout(r, 1200)); window.FOTO_LISTA = true; return; }
    if (F.lobby) { await new Promise(r => setTimeout(r, 2500)); window.FOTO_LISTA = true; return; }
    await new Promise(r => setTimeout(r, 1500));
    await P.iniciar({ norma: 'bogota', hallazgo: 'ninguno', etapaInicial: 'E00', ...F.param });
    // corre cuadro a cuadro; contesta en modo guiado salvo cuando la escena es una ventana de decisión
    const dt = .05, max = 20000; let n = 0;
    while (!F.hasta() && n < max) { for (const f of M.CADA_CUADRO) f(dt); n++; for (let k = 0; k < 6; k++) await null; if (n % 8 === 0) { if (F.hasta()) break; P.auto(); } if (n % 25 === 0) await new Promise(r => setTimeout(r, 0)); }
    if (n >= max) throw new Error('La escena ' + nombre + ' no llegó a su momento');
    for (let i = 0; i < (F.extra || 0) / dt; i++) { for (const f of M.CADA_CUADRO) f(dt); for (let k = 0; k < 6; k++) await null; if (i % 8 === 0 && !F.sinAuto) P.auto(); if (i % 25 === 0) await new Promise(r => setTimeout(r, 0)); }
    if (!F.ui) { for (const id of ['tareas', 'feed', 'capa', 'globo']) document.getElementById(id).style.display = 'none'; }
    const esc = F.escena || (F.cam ? 'obra' : null);
    if (esc) M.usarEscena(esc, { suave: false });
    if (F.cam) { M.VISTA.obra.target.set(F.cam[0], 0, F.cam[1]); M.VISTA.obra.zoom = F.cam[2]; if (F.cam[3] != null) M.VISTA.obra.az = F.cam[3]; }
    await new Promise(r => setTimeout(r, 2200));
    window.FOTO_LISTA = true;
  } catch (e) { window.FOTO_ERROR = String(e && e.message || e); console.error(e); }
}

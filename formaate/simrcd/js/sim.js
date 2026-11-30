/* Reloj de la simulación y línea de tiempo. Todo lo que pasa en la obra espera días o segundos de la obra,
   así la pausa y la velocidad lo afectan todo por igual. */
export const R = {
  dia: 0,            // día de la etapa (con fracción)
  ritmo: 1,          // días de obra por segundo a velocidad normal (lo fija cada etapa)
  vel: 1,            // ritmo que pone la capacitación (no el jugador): 0 detenido, 1 normal, 2,5 a 3 trabajo de obra acelerado
  pausa: false,      // pausa del jugador (lo único que él controla)
  hablando: 0,       // personas hablando: mientras alguien habla, la obra va a ritmo normal para poder leer
  retenido: null,    // si hay una decisión pendiente, el calendario no pasa de este día
  seg: 0,            // segundos de obra transcurridos (para animaciones)
  inicio: new Date(2026, 1, 2),   // fecha del día 0 de la etapa
};
const ESPERAS = [];      // {tipo:'dia'|'seg', hasta, res}
export const AGENTES = [];   // personas y vehículos que se mueven (para no chocar)

export const ESCALA = 1.6;   // a velocidad normal, la obra va 1,6 veces más rápido que la vida real (como un simulador)
/* ritmo efectivo: la pausa del jugador manda; si alguien habla, a lo sumo normal */
export const velEfectiva = () => R.pausa ? 0 : R.hablando > 0 ? Math.min(R.vel, 1) : R.vel;
/* la capacitación acelera lo que es trabajo de obra y vuelve a normal para explicar o decidir; devuelve el ritmo anterior */
export const ACELERADO = 2.8;
export function acelerar(v = ACELERADO) { const antes = R.vel; R.vel = v; return antes; }
export function pasoReloj(dt) {
  const v = velEfectiva(), k = dt * v * ESCALA; R.seg += k;
  if (v > 0) { let d = R.dia + k * R.ritmo; if (R.retenido != null) d = Math.min(d, R.retenido); R.dia = Math.max(R.dia, d); }
  for (let i = ESPERAS.length - 1; i >= 0; i--) { const e = ESPERAS[i]; if ((e.tipo === 'dia' && R.dia >= e.hasta) || (e.tipo === 'seg' && R.seg >= e.hasta)) { ESPERAS.splice(i, 1); e.res(); } }
  return k;           // segundos de obra de este cuadro
}
export const hastaDia = d => new Promise(res => R.dia >= d ? res() : ESPERAS.push({ tipo: 'dia', hasta: d, res }));
export const seg = s => new Promise(res => ESPERAS.push({ tipo: 'seg', hasta: R.seg + s, res }));
export function lanzar(fn) { const p = (async () => { try { await fn(); } catch (e) { console.error('Tarea de la obra', e); } })(); return p; }
export function fechaDe(dia) { const f = new Date(R.inicio); f.setDate(f.getDate() + Math.floor(dia)); return f; }
export const fmtFecha = (f, largo = false) => f.toLocaleDateString('es-CO', largo ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' });
/* días hábiles: sin sábados, domingos ni festivos (el calendario de festivos viene de datos/calendario.json) */
export const FESTIVOS = new Set();
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function restarHabiles(f, n) { const d = new Date(f); let k = 0; while (k < n) { d.setDate(d.getDate() - 1); const w = d.getDay(); if (w !== 0 && w !== 6 && !FESTIVOS.has(iso(d))) k++; } return d; }
export function restarCalendario(f, n) { const d = new Date(f); d.setDate(d.getDate() - n); return d; }

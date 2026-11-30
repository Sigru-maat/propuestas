/* Estado del proyecto: parámetros escogidos, norma vigente (nacional siempre y la capa local encima),
   carpeta de entregables, decisiones, ayudas e indicadores. */
export const S = {
  demo: (() => { try { return new URLSearchParams(location.search).has('demo'); } catch (_) { return false; } })(),   // ?demo=1: el portal muestra solo la etapa 0
  datos: {},                       // json cargados
  param: { nombre: '', apariencia: 'neutro', perfil: 'residente', norma: 'bogota', hallazgo: 'ninguno', vis: 'novis', municipio: 'Especial', etapaInicial: 'E00' },
  carpeta: {},                     // id → {n, dia, datos}
  decisiones: {},                  // momento → {ok, intentos, escalon, datos}
  ayudas: 0,
  puntos: {},                      // ubicación de los puntos de almacenamiento (del plano)
  gestores: null,                  // {petreos:'A', transporte:'T1'}
  orden: { bien: 0, mal: 0 },
  etapa: null,
};
export async function cargarDatos() {
  const base = 'datos/';
  const j = u => fetch(base + u + '?v=' + Date.now()).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
  const [ob, nac, bog, e0, e1, cal] = await Promise.all([j('obligaciones.json'), j('norma/nacional.json'), j('norma/bogota.json'), j('etapas/E00.json'), j('etapas/E01.json'), j('calendario.json')]);
  S.datos = { obligaciones: ob, norma: { nacional: nac, bogota: bog }, etapas: { E00: e0, E01: e1 }, calendario: cal };
  const { FESTIVOS } = await import('./sim.js'); for (const f of cal.festivos) FESTIVOS.add(f);
}
/* norma de una obligación: la nacional, con la capa local encima si aplica */
export function norma(ob) {
  const nac = S.datos.norma.nacional.obligaciones[ob] || null;
  if (S.param.norma !== 'bogota') return nac;
  const loc = S.datos.norma.bogota.obligaciones[ob];
  if (loc === undefined) return nac; if (!nac && !loc) return null;
  return { ...(nac || {}), ...(loc || {}), capa: 'bogota' };
}
export const enBogota = () => S.param.norma === 'bogota';
export function capaNorma() { return enBogota() ? S.datos.norma.bogota : S.datos.norma.nacional; }
/* palabras que llena la norma en los textos */
export function vars() {
  const prog = norma('OB-PROGRAMA'), reg = norma('OB-REGISTRO'), ges = norma('OB-GESTORES');
  return {
    autoridad: capaNorma().autoridad, registro: reg.registro, doc_programa: prog.documento,
    plazo: `${prog.plazo.dias} días ${prog.plazo.tipo}`, dias_tipo: prog.plazo.tipo, verificar: ges.verificar,
    inicio: S.inicioObraTxt || 'el día de inicio', nombre: S.param.nombre || '',
  };
}
export function txt(t) { if (!t) return ''; const v = vars(); return t.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m); }
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- indicadores ---------- */
/* conocimiento: 100 si se decide bien a la primera y sin ayuda; baja con cada error, con cada escalón de Maat
   y con cada pista pedida con el «?» (nivel 1: 2 puntos, nivel 2: 5 más, nivel 3: 10 más) */
export const COSTO_PISTA = [0, 2, 5, 10];
export const costoPistas = n => COSTO_PISTA.slice(1, (n || 0) + 1).reduce((a, b) => a + b, 0);
export function puntajeMomento(d) { if (!d) return null; let p = 100 - (d.intentos - 1) * 25; if (d.escalon >= 3) p -= 15; if (d.escalon >= 4) p -= 25; p -= costoPistas(d.pistas); return Math.max(20, p); }
export function indicadores() {
  const ds = Object.values(S.decisiones).filter(d => d.cerrado);
  const cum = ds.length ? Math.round(ds.reduce((a, d) => a + puntajeMomento(d), 0) / ds.length) : null;
  const tot = S.orden.bien + S.orden.mal, ord = tot ? Math.round(S.orden.bien / tot * 100) : null;
  // aprovechamiento previsto: lo que va a gestores que aprovechan sobre el total proyectado (sin excavación)
  let apr = null; const pr = S.carpeta.proyeccion?.datos;
  if (pr) { const tot = pr.total, petreos = pr.petreos, otros = tot - petreos; const g = S.gestores?.petreos; apr = Math.round(((g === 'C' ? 0 : petreos) * .95 + otros * .7) / tot * 100); }
  return { cum, ord, apr };
}
/* cumplimiento de la norma: lo entregado sobre lo que pide (la capacitación lleva siempre a cumplir todo: es el premio) */
export function cumplimiento(entregables) {
  const vis = entregables.filter(e => !(e.solo === 'bogota' && S.param.norma !== 'bogota') && !(e.solo === 'hallazgo' && S.param.hallazgo === 'ninguno'));
  return vis.length ? Math.round(vis.filter(e => S.carpeta[e.id]).length / vis.length * 100) : null;
}
export function meta() {
  const m = norma('OB-META'); if (!m) return null;
  if (m.por_anio) return m.por_anio['2026'] ?? null;
  return m.tabla?.[S.param.municipio]?.['2026'] ?? null;
}

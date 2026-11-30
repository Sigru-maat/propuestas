/* Prueba automática de SepaR³a: se carga con ?auto en la dirección.
   await BOT(pBien, { equipos, turno }) juega sola una clase completa: inicio → explicación → 3 pisos con turnos por tiempo
   (vacía y lava cuando hace falta) → momentos → Pregunta Maat → cierre. Devuelve el registro y los errores de la consola.
   Para probar rápido, turno puede ser de pocos segundos (por ejemplo 15). */
window.__errs = []; addEventListener('error', e => window.__errs.push(e.message)); addEventListener('unhandledrejection', e => window.__errs.push(String(e.reason)));
window.BOT = async function (pBien = .75, { equipos = 2, turno = 15, rondas = 2, maxMin = 30 } = {}) {
  window.SEPARA_AUTO = true;
  const W = ms => new Promise(r => setTimeout(r, ms)), $ = id => document.getElementById(id), G = () => window.SEPARA, log = [], t0 = performance.now();
  const fin = ok => ({ ok, log, errs: window.__errs, min: ((performance.now() - t0) / 60000).toFixed(1) });
  while (performance.now() - t0 < maxMin * 60000) {
    await W(200);
    if (document.body.classList.contains('inicio')) {
      if (log.includes('fin')) return fin(true);
      document.querySelector(`input[name="equipos"][value="${equipos}"]`).click();
      const r = document.querySelector('input[name="turno"]'); r.value = String(turno); r.checked = true;
      document.querySelector(`input[name="rondas"][value="${rondas}"]`).click();
      document.querySelector('#fInicio button[type=submit]').click(); log.push('inicio'); await W(800); continue;
    }
    if ($('capa').classList.contains('ver')) {
      if ($('bOtra')) { log.push('fin'); return fin(true); }
      if ($('mSeguir')) { $('mSeguir').click(); continue; }
      const ops = [...document.querySelectorAll('#modal .op:not(:disabled):not(.gone)')];
      if ($('bFinal')) { if ($('bFinal').disabled) ops[Math.floor(Math.random() * ops.length)]?.click(); else { $('bFinal').click(); log.push('pregunta'); await W(2000); } continue; }
      if (ops.length) { const buena = ops.find(b => b.dataset.ok === '1'); (Math.random() < pBien && buena ? buena : ops[Math.floor(Math.random() * ops.length)]).click(); log.push('momento'); }
      continue;
    }
    const P = G().PISO; if (!P || !P.jugando || P.ocupado) continue;
    const r = P.residuos.find(x => !x.hecho && x.listo); if (!r) continue;
    G().elegirResiduo(r); await W(250); if (!G().PISO?.sel) continue;
    const bien = Math.random() < pBien;
    if (bien) for (const paso of (r.datos.prep || [])) { await G().preparar(paso); while (G().PISO?.ocupado) await W(100); }
    const ORD = ['blanco', 'negro', 'verde', 'especial'], k = bien ? r.datos.b : ORD.find(x => x !== r.datos.b);
    log.push(r.id + (bien ? '+' : '-')); G().elegirCaneca(k); await W(500);
  }
  return fin(false);
};

/* Arma el edificio de SepaR³a: la calle y la fachada (js/amb/edificio.js) y los pisos por dentro (js/amb/<piso>.js).
   Medidas comunes (todos los módulos las respetan):
     interior de cada piso: W = 8,6 m (x) × D = 6,8 m (z), alto libre 2,9 m; muros de 0,2 m por fuera de ese rectángulo
     el piso n está a y = n · 3,2 m (n = 0 cafetería, 1 oficina, 2 casa)
     en el corte quedan en pie los muros del fondo: x = −W/2 y z = −D/2; la cámara mira desde +x, +z (az = 45°)
   mostrar(n): los pisos de abajo se ven cerrados (fachada), el piso n se ve por dentro y los de arriba no se ven.
   mostrar(-1): el edificio completo por fuera (pantalla de inicio). */
export const MEDIDAS = { W: 8.6, D: 6.8, H: 2.9, T: .2, ALTO_PISO: 3.2 };
export const PISOS = [{ id: 'cafeteria', n: 0 }, { id: 'oficina', n: 1 }, { id: 'casa', n: 2 }];

export async function armarEdificio(K, { escena, base = '../amb/' } = {}) {
  const { THREE } = K, ed = { pisos: [], exterior: null, animar: [] };
  try {
    const m = await import(base + 'edificio.js'); const r = m.construir(K);
    ed.exterior = r; escena.add(r.grupo); if (r.animar) ed.animar.push(r.animar);
  } catch (e) { console.warn('edificio.js no está listo', e); }
  for (const p of PISOS) {
    const y = p.n * MEDIDAS.ALTO_PISO, item = { ...p, y, sala: null, fachada: ed.exterior?.pisos?.[p.n] || null };
    try {
      const m = await import(base + p.id + '.js'); const r = m.construir(K);
      r.grupo.position.y += y; escena.add(r.grupo); item.sala = r;
      if (r.animar) ed.animar.push(r.animar);
    } catch (e) { console.warn(`${p.id}.js no está listo`, e); }
    ed.pisos.push(item);
  }
  // gente: personas en cada piso y en la calle (js/gente.js, opcional). poblar devuelve { pisos: {casa|oficina|cafeteria: Group}, calle: Group, animar }
  try {
    const g = await import('../gente.js'); const r = g.poblar(K, ed);
    if (r) { ed.gente = r; if (r.calle) escena.add(r.calle); for (const p of ed.pisos) { const grp = r.pisos?.[p.id]; if (grp) { if (p.sala) p.sala.grupo.add(grp); else escena.add(grp); } } if (r.animar) ed.animar.push(r.animar); }
  } catch (e) { console.warn('gente.js no está listo', e); }
  /* vista del piso n: los de abajo cerrados, el n abierto y los de arriba ocultos */
  ed.mostrar = n => {
    for (const p of ed.pisos) {
      const abajo = n < 0 || p.n < n, este = p.n === n;
      if (p.fachada) p.fachada.visible = abajo;
      if (p.sala) p.sala.grupo.visible = este;
    }
    if (ed.exterior?.techo) ed.exterior.techo.visible = n < 0;
  };
  /* cámara del piso n (o del edificio completo con n = -1), ya con la altura del piso */
  ed.camara = n => {
    if (n < 0) return ed.exterior?.camara || { target: [0, 4, 0], tam: 26, zoom: 1 };
    const p = ed.pisos[n], c = p.sala?.camara || { target: [0, 1, 0], zoom: 1 };
    return { ...c, target: [c.target[0], c.target[1] + p.y, c.target[2]] };
  };
  /* lugares de residuos y punto ecológico del piso n, en coordenadas del mundo */
  ed.lugares = n => { const p = ed.pisos[n], s = p.sala || {}; return {
    residuos: (s.residuos || []).map(r => ({ ...r, pos: [r.pos[0], r.pos[1] + p.y, r.pos[2]] })),
    punto: s.punto ? { pos: [s.punto.pos[0], s.punto.pos[1] + p.y, s.punto.pos[2]], rot: s.punto.rot || 0 } : null }; };
  return ed;
}

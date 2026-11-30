/* Piso 0 de SepaR³a: la cafetería de la oficina de Maat, a nivel de la calle (vista en corte, como la sala de Sim RCD).
   Porcelanato cálido con un tapete de baldosa hidráulica frente al mesón, mesón de roble con cubierta de cuarzo, máquina de espresso
   con vapor, greca de tinto, lavaplatos, microondas, nevera pequeña, dispensador de agua, repisas con pocillos, tablero del menú,
   barra contra el ventanal con la calle, 3 mesas con sillas de colores, mesa comunal alta, lámparas colgantes, plantas y la cartelera de Maat
   «Hoy separamos» junto al espacio libre del punto ecológico (las canecas las pone js/res/punto.js).
   Versión minimalista (pedido de Erik, 26 nov.): pocos objetos, que el espacio respire. Todo es procedimental. Contrato: ver js/amb/_ejemplo.js y herramientas/frentes.md. */
import { dibujarLogo } from './logo.js';
import { lavaplatos } from './lavaplatos.js';
export function construir(K) {
  const { THREE, geo, MOVIL } = K, { mat, caja, cil, plano, fundir } = geo;
  const W = 8.6, D = 6.8, H = 2.9, T = .2, xO = -W / 2, zN = -D / 2;
  const Q = MOVIL ? .5 : 1;

  /* ---------- azar propio (la cafetería sale igual siempre) ---------- */
  let sem = 7331;
  const az = () => { sem = (sem * 16807) % 2147483647; return (sem - 1) / 2147483646; };
  const en = (a, b) => a + (b - a) * az();

  /* ---------- lienzos ---------- */
  const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const tex = (c, { m = null, color = true, rep = true } = {}) => {
    const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; if (m) t.userData.metros = m; return t;
  };
  const grano = (g, w, h, n, cols, a = .35, r0 = .6, r1 = 1.6) => { for (let i = 0; i < n; i++) { g.globalAlpha = a * en(.3, 1); g.fillStyle = cols[(az() * cols.length) | 0]; const r = en(r0, r1); g.fillRect(az() * w, az() * h, r, r); } g.globalAlpha = 1; };
  const nube = (g, w, h, n, rgb, r0, r1, a) => { for (let i = 0; i < n; i++) { const x = az() * w, y = az() * h, r = en(r0, r1), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } };
  const F = '-apple-system,Segoe UI,Helvetica,Arial,sans-serif';

  /* porcelanato de 60 × 60 cm, tono greige cálido, con veteado de piedra suave y juntas finas (2,4 m antes de repetirse) */
  function texPiso() {
    const N = 2048 * Q, n = 4, p = N / n, [c, g] = lienzo(N, N), [cb, b] = lienzo(N, N), [cr, r] = lienzo(N, N);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * p, y = j * p, t = en(-1, 1), R = 166 + t * 13, G = 141 + t * 11, B = 114 + t * 10;
      g.fillStyle = `rgb(${R | 0},${G | 0},${B | 0})`; g.fillRect(x, y, p, p);
      g.save(); g.beginPath(); g.rect(x, y, p, p); g.clip();
      nube(g, p, p, 0, '0,0,0', 1, 1, 0);
      for (let k = 0; k < 18; k++) { const xx = x + az() * p, yy = y + az() * p, rr = en(.08, .3) * p, gr = g.createRadialGradient(xx, yy, 0, xx, yy, rr); const cl = az() < .5 ? '170,158,140' : '236,228,214'; gr.addColorStop(0, `rgba(${cl},${en(.03, .08)})`); gr.addColorStop(1, `rgba(${cl},0)`); g.fillStyle = gr; g.fillRect(xx - rr, yy - rr, 2 * rr, 2 * rr); }
      // vetas suaves que cruzan la pieza
      for (let k = 0; k < 3; k++) { let xx = x + az() * p, yy = y; g.strokeStyle = `rgba(160,146,126,${en(.08, .2)})`; g.lineWidth = en(1, 3) * Q; g.beginPath(); g.moveTo(xx, yy); const a = en(-.6, .6); for (let s = 0; s < p * 1.2; s += 10) { xx += Math.sin(a + s * .01) * 6 * Q + en(-3, 3); yy += 10; g.lineTo(xx, yy); } g.stroke(); }
      g.restore();
      const rg = 70 + en(-10, 14) | 0; r.fillStyle = `rgb(${rg},${rg},${rg})`; r.fillRect(x, y, p, p);
      b.fillStyle = '#c4c4c4'; b.fillRect(x, y, p, p);
    }
    grano(g, N, N, 140000 * Q, ['#a89a86', '#f0e8da', '#8c8070', '#c9bba4'], .3, .6, 1.6);
    const jw = 3.2 * Q;
    for (let k = 0; k <= n; k++) for (const [ctx, col] of [[g, '#968b7c'], [b, '#3a3a3a'], [r, '#e0e0e0']]) { ctx.fillStyle = col; ctx.fillRect(k * p - jw / 2, 0, jw, N); ctx.fillRect(0, k * p - jw / 2, N, jw); }
    return { map: tex(c, { m: 2.4 }), bump: tex(cb, { m: 2.4, color: false }), rough: tex(cr, { m: 2.4, color: false }) };
  }
  /* baldosa hidráulica de 20 × 20 cm: flor de cuatro pétalos, cuartos de círculo en las esquinas y cenefa (crema, salvia, terracota) */
  function texHidraulica() {
    const N = 1024 * Q, n = 6, p = N / n, [c, g] = lienzo(N, N), [cb, b] = lienzo(N, N);
    g.fillStyle = '#ece3cf'; g.fillRect(0, 0, N, N); b.fillStyle = '#c8c8c8'; b.fillRect(0, 0, N, N);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * p, y = j * p, cx = x + p / 2, cy = y + p / 2;
      g.save(); g.beginPath(); g.rect(x, y, p, p); g.clip();
      g.fillStyle = '#ece3cf'; g.fillRect(x, y, p, p);
      g.fillStyle = '#5f7f69'; for (const [qx, qy] of [[x, y], [x + p, y], [x, y + p], [x + p, y + p]]) { g.beginPath(); g.arc(qx, qy, p * .3, 0, 7); g.fill(); }
      g.fillStyle = '#ece3cf'; for (const [qx, qy] of [[x, y], [x + p, y], [x, y + p], [x + p, y + p]]) { g.beginPath(); g.arc(qx, qy, p * .2, 0, 7); g.fill(); }
      g.fillStyle = '#c0704a'; for (const [qx, qy] of [[x, y], [x + p, y], [x, y + p], [x + p, y + p]]) { g.beginPath(); g.arc(qx, qy, p * .12, 0, 7); g.fill(); }
      g.fillStyle = '#c0704a'; for (let k = 0; k < 4; k++) { g.save(); g.translate(cx, cy); g.rotate(k * Math.PI / 2 + Math.PI / 4); g.beginPath(); g.ellipse(0, -p * .17, p * .07, p * .16, 0, 0, 7); g.fill(); g.restore(); }
      g.fillStyle = '#3e4a44'; g.beginPath(); g.arc(cx, cy, p * .06, 0, 7); g.fill();
      g.fillStyle = '#e0b85a'; g.beginPath(); g.arc(cx, cy, p * .03, 0, 7); g.fill();
      // desgaste y tono propio de cada baldosa
      g.fillStyle = `rgba(255,250,235,${en(0, .12)})`; g.fillRect(x, y, p, p);
      nube(g, N, N, 0, '0,0,0', 1, 1, 0);
      g.restore();
    }
    grano(g, N, N, 90000 * Q, ['#ffffff', '#8a7f6c', '#b3a68e'], .22, .6, 1.4);
    nube(g, N, N, 30, '120,104,80', 30 * Q, 120 * Q, .07);
    for (let k = 0; k <= n; k++) for (const [ctx, col, w] of [[g, 'rgba(90,82,70,.7)', 2.4], [b, '#404040', 3]]) { ctx.fillStyle = col; ctx.fillRect(k * p - w * Q / 2, 0, w * Q, N); ctx.fillRect(0, k * p - w * Q / 2, N, w * Q); }
    return { map: tex(c, { m: 1.2 }), bump: tex(cb, { m: 1.2, color: false }) };
  }
  /* estuco de los muros (casi liso) */
  function texMuro() {
    const N = 512 * Q, [c, g] = lienzo(N, N); g.fillStyle = '#f4f0e8'; g.fillRect(0, 0, N, N);
    nube(g, N, N, 26, '214,204,188', 30 * Q, 120 * Q, .15); grano(g, N, N, 20000 * Q, ['#e4ded2', '#ffffff', '#d8d0c2'], .3, .6, 1.4);
    return tex(c, { m: 2.5 });
  }
  /* azulejo tipo metro de 7,5 × 15 cm, esmaltado, trabado a media pieza */
  function texAzulejo() {
    const N = 1024 * Q, fil = 16, col = 8, fh = N / fil, cw = N / col, [c, g] = lienzo(N, N), [cb, b] = lienzo(N, N);
    g.fillStyle = '#cfcfc6'; g.fillRect(0, 0, N, N); b.fillStyle = '#303030'; b.fillRect(0, 0, N, N);
    for (let j = 0; j < fil; j++) for (let i = -1; i < col; i++) {
      const x = i * cw + (j % 2 ? cw / 2 : 0), y = j * fh, jw = 2.2 * Q, t = en(-6, 6);
      const gr = g.createLinearGradient(x, y, x, y + fh); gr.addColorStop(0, `rgb(${246 + t | 0},${246 + t | 0},${240 + t | 0})`); gr.addColorStop(.5, `rgb(${236 + t | 0},${238 + t | 0},${232 + t | 0})`); gr.addColorStop(1, `rgb(${226 + t | 0},${228 + t | 0},${222 + t | 0})`);
      g.fillStyle = gr; g.fillRect(x + jw, y + jw, cw - 2 * jw, fh - 2 * jw);
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + jw * 2, y + jw * 1.6, cw - 4 * jw, 1.4 * Q);
      const bg = b.createLinearGradient(x, y, x, y + fh); bg.addColorStop(0, '#a8a8a8'); bg.addColorStop(.15, '#d0d0d0'); bg.addColorStop(.85, '#d0d0d0'); bg.addColorStop(1, '#9a9a9a'); b.fillStyle = bg; b.fillRect(x + jw, y + jw, cw - 2 * jw, fh - 2 * jw);
    }
    return { map: tex(c, { m: 1.2 }), bump: tex(cb, { m: 1.2, color: false }) };
  }
  /* chapa de roble claro con barniz satinado */
  function texRoble() {
    const N = 1024 * Q, [c, g] = lienzo(N, N);
    for (let i = 0; i < 8; i++) { const y = i * N / 8, t = en(-10, 10), gr = g.createLinearGradient(0, y, 0, y + N / 8); gr.addColorStop(0, `rgb(${178 + t | 0},${136 + t | 0},${92 + t | 0})`); gr.addColorStop(.5, `rgb(${194 + t | 0},${152 + t | 0},${106 + t | 0})`); gr.addColorStop(1, `rgb(${176 + t | 0},${134 + t | 0},${90 + t | 0})`); g.fillStyle = gr; g.fillRect(0, y, N, N / 8); }
    for (let k = 0; k < 240; k++) { const y = az() * N, amp = en(1, 8), fr = en(.003, .012), ph = az() * 6; g.strokeStyle = az() < .65 ? `rgba(110,72,40,${en(.06, .2)})` : `rgba(240,210,170,${en(.05, .14)})`; g.lineWidth = en(.5, 2) * Q; g.beginPath(); for (let s = 0; s <= N; s += 6) g.lineTo(s, y + Math.sin(s * fr + ph) * amp); g.stroke(); }
    grano(g, N, N, 26000 * Q, ['#7a5434', '#e8c9a0', '#5e3f24'], .2, .5, 1.3);
    return tex(c, { m: 1.6 });
  }
  /* cuarzo blanco del mesón con pintas */
  function texCuarzo() {
    const N = 512 * Q, [c, g] = lienzo(N, N); g.fillStyle = '#efede8'; g.fillRect(0, 0, N, N);
    nube(g, N, N, 20, '200,196,188', 20 * Q, 90 * Q, .18); grano(g, N, N, 26000 * Q, ['#b8b4ac', '#8f8b84', '#ffffff', '#d6d1c6'], .5, .6, 2);
    return tex(c, { m: 1 });
  }
  /* tejido de los cojines */
  function texTela() {
    const N = 128, [c, g] = lienzo(N, N); g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < N; i += 2) { g.fillStyle = i % 4 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.14)'; g.fillRect(i, 0, 1, N); g.fillStyle = i % 4 ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.12)'; g.fillRect(0, i, N, 1); }
    grano(g, N, N, 2600, ['#ffffff', '#888888'], .35, .6, 1.2);
    return tex(c, { m: .12 });
  }
  /* la flor de Maat: cuatro pétalos en cometa (verde, plata, rojo y azul) */
  function flor(g, cx, cy, s) {
    if (dibujarLogo(g, cx, cy - s * .5, s * 2.1)) return;   // el logo original; lo de abajo es el respaldo
    const petalos = [[-.62, ['#9cc07a', '#4c7a2e', '#2f5a1c']], [.62, ['#f2f5f7', '#c3cbd1', '#8d979e']], [2.25, ['#f0866a', '#c8401f', '#8f2410']], [-2.25, ['#9fd0f0', '#3c78c0', '#283f8c']]];
    for (const [a, [c0, c1, c2]] of petalos) {
      g.save(); g.translate(cx, cy); g.rotate(a);
      const gr = g.createLinearGradient(-s * .4, -s * .2, s * .4, -s * 1.1); gr.addColorStop(0, c2); gr.addColorStop(.55, c1); gr.addColorStop(1, c0);
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -s * .12); g.quadraticCurveTo(s * .5, -s * .3, s * .46, -s * .9); g.quadraticCurveTo(0, -s * 1.12, -s * .46, -s * .9); g.quadraticCurveTo(-s * .5, -s * .3, 0, -s * .12); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = s * .03; g.beginPath(); g.moveTo(-s * .2, -s * .3); g.quadraticCurveTo(s * .05, -s * .7, s * .3, -s * .95); g.stroke();
      g.restore();
    }
  }
  /* cartelera de Maat sobre el punto ecológico: «Hoy separamos», la flor y los cuatro colores (pocas palabras, grandes) */
  function texCartelera() {
    const Wc = 1600, Hc = 760, [c, g] = lienzo(Wc, Hc);
    const f = g.createLinearGradient(0, 0, 0, Hc); f.addColorStop(0, '#26402f'); f.addColorStop(1, '#1d3325'); g.fillStyle = f; g.fillRect(0, 0, Wc, Hc);
    nube(g, Wc, Hc, 40, '255,255,255', 40, 180, .035);   // tiza borrada
    flor(g, 210, 250, 170);
    g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillStyle = '#f6f1e2'; g.font = `800 132px ${F}`; g.fillText('Hoy separamos', 420, 200);
    g.fillStyle = '#b9d59a'; g.font = `600 58px ${F}`; g.fillText('Cada residuo en su caneca', 424, 318);
    g.strokeStyle = 'rgba(246,241,226,.5)'; g.lineWidth = 4; g.setLineDash([16, 12]); g.beginPath(); g.moveTo(60, 430); g.lineTo(Wc - 60, 430); g.stroke(); g.setLineDash([]);
    const cols = [['#f4f4f2', '#222', 'Blanca', 'Aprovechables'], ['#2a2d30', '#fff', 'Negra', 'No aprovechables'], ['#4f8a2c', '#fff', 'Verde', 'Orgánicos'], ['#c8261a', '#fff', 'Roja', 'Posconsumo']];
    cols.forEach(([fc, tc, t1, t2], i) => { const x = 70 + i * 372, y = 470, w = 350, h = 220;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 6, y + 8, w, h);
      g.fillStyle = fc; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; g.strokeRect(x + 2, y + 2, w - 4, h - 4);
      g.fillStyle = tc; g.textAlign = 'center'; g.font = `800 70px ${F}`; g.fillText(t1, x + w / 2, y + 78); g.font = `600 40px ${F}`; g.fillText(t2, x + w / 2, y + 160); });
    g.textAlign = 'right'; g.fillStyle = 'rgba(246,241,226,.75)'; g.font = `700 40px ${F}`; g.fillText('Maat', Wc - 60, 76);
    grano(g, Wc, Hc, 30000, ['#ffffff', '#000000'], .05, .6, 1.4);
    return tex(c, { rep: false });
  }
  /* tablero del menú (tiza) */
  function texMenu() {
    const Wm = 640, Hm = 560, [c, g] = lienzo(Wm, Hm); g.fillStyle = '#23292a'; g.fillRect(0, 0, Wm, Hm);
    nube(g, Wm, Hm, 30, '255,255,255', 20, 90, .04);
    g.textBaseline = 'middle'; g.fillStyle = '#f3e7c4'; g.textAlign = 'center'; g.font = `800 66px ${F}`; g.fillText('Menú', Wm / 2, 62);
    g.strokeStyle = '#e0b85a'; g.lineWidth = 3; g.beginPath(); g.moveTo(120, 108); g.lineTo(Wm - 120, 108); g.stroke();
    const items = [['Tinto', '1.500'], ['Café con leche', '3.000'], ['Aromática', '1.500'], ['Pan de bono', '2.500'], ['Almojábana', '2.500'], ['Buñuelo', '2.000']];
    items.forEach(([n, p], i) => { const y = 160 + i * 64; g.textAlign = 'left'; g.fillStyle = '#f4f1ea'; g.font = `600 40px ${F}`; g.fillText(n, 46, y); g.textAlign = 'right'; g.fillStyle = '#b9d59a'; g.fillText('$' + p, Wm - 46, y); });
    grano(g, Wm, Hm, 9000, ['#ffffff'], .06, .6, 1.4);
    return tex(c, { rep: false });
  }
  /* la calle por el ventanal, a nivel del andén: andén, vía, carros, buses, locales del frente con toldos, árboles y cielo */
  function texCalle() {
    const Wc = 1536 * Q, Hc = 768 * Q, k = Q, [c, g] = lienzo(Wc, Hc);
    const cielo = g.createLinearGradient(0, 0, 0, Hc * .5); cielo.addColorStop(0, '#8db8dc'); cielo.addColorStop(1, '#dfe9ee'); g.fillStyle = cielo; g.fillRect(0, 0, Wc, Hc);
    g.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(az() * Wc, en(.03, .2) * Hc, en(40, 120) * k, en(8, 18) * k, 0, 0, 7); g.fill(); }
    // edificios del frente (2 a 4 pisos, locales abajo)
    const base = Hc * .62; let x = -20 * k;
    const fach = ['#b46a4c', '#d8cfbf', '#a65d43', '#e6dccb', '#9aa29a', '#c98f62', '#e0d4bc'], toldos = ['#2d7a4a', '#c8302a', '#e0a020', '#2f6db0', '#7a3b8c'], letreros = ['PANADERÍA', 'DROGUERÍA', 'PAPELERÍA', 'FRUTAS', 'FERRETERÍA', 'MISCELÁNEA'];
    while (x < Wc) {
      const bw = en(190, 300) * k, pisos = 2 + ((az() * 3) | 0), ph = 92 * k, bh = pisos * ph + 30 * k, col = fach[(az() * fach.length) | 0];
      g.fillStyle = col; g.fillRect(x, base - bh, bw, bh);
      if (col === '#b46a4c' || col === '#a65d43') { g.fillStyle = 'rgba(80,40,26,.25)'; for (let yy = base - bh; yy < base; yy += 6 * k) g.fillRect(x, yy, bw, 1.2 * k); }
      g.fillStyle = 'rgba(40,30,20,.35)'; g.fillRect(x, base - bh, bw, 8 * k);
      for (let p = 1; p < pisos; p++) { const yy = base - bh + 30 * k + (p - 1) * ph; for (let xx = x + 22 * k; xx < x + bw - 50 * k; xx += 70 * k) { g.fillStyle = '#e9e5dc'; g.fillRect(xx - 3 * k, yy + 12 * k, 52 * k, 62 * k); g.fillStyle = '#4c6274'; g.fillRect(xx, yy + 15 * k, 46 * k, 56 * k); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(xx, yy + 15 * k, 18 * k, 56 * k); g.fillStyle = '#e9e5dc'; g.fillRect(xx + 21 * k, yy + 15 * k, 3 * k, 56 * k); } }
      // local: vitrina, toldo y letrero
      const ly = base - ph + 6 * k; g.fillStyle = '#2b3236'; g.fillRect(x + 12 * k, ly + 26 * k, bw - 24 * k, ph - 32 * k);
      const vg = g.createLinearGradient(0, ly + 26 * k, 0, base); vg.addColorStop(0, 'rgba(255,240,200,.55)'); vg.addColorStop(1, 'rgba(255,220,160,.15)'); g.fillStyle = vg; g.fillRect(x + 18 * k, ly + 32 * k, bw - 36 * k, ph - 40 * k);
      g.fillStyle = 'rgba(60,50,40,.6)'; for (let i = 0; i < 6; i++) g.fillRect(x + en(24, bw - 40) * k / k, ly + en(50, 70) * k, en(8, 20) * k, en(10, 24) * k);
      const tc = toldos[(az() * toldos.length) | 0]; g.fillStyle = tc; g.beginPath(); g.moveTo(x + 6 * k, ly + 4 * k); g.lineTo(x + bw - 6 * k, ly + 4 * k); g.lineTo(x + bw + 4 * k, ly + 30 * k); g.lineTo(x - 4 * k, ly + 30 * k); g.fill();
      g.fillStyle = 'rgba(255,255,255,.75)'; for (let xx = x; xx < x + bw; xx += 28 * k) g.fillRect(xx, ly + 6 * k, 12 * k, 24 * k);
      g.fillStyle = '#f7f2e6'; g.fillRect(x + bw * .2, ly - 22 * k, bw * .6, 22 * k); g.fillStyle = tc; g.font = `800 ${15 * k}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letreros[(az() * letreros.length) | 0], x + bw / 2, ly - 11 * k);
      x += bw + en(0, 8) * k;
    }
    // andén del frente, vía con línea amarilla, andén propio con baldosa
    g.fillStyle = '#b9b2a5'; g.fillRect(0, base, Wc, 26 * k); g.fillStyle = '#8f8a80'; g.fillRect(0, base + 24 * k, Wc, 4 * k);
    const via = g.createLinearGradient(0, base + 28 * k, 0, Hc * .86); via.addColorStop(0, '#5d5f60'); via.addColorStop(1, '#4a4c4d'); g.fillStyle = via; g.fillRect(0, base + 28 * k, Wc, Hc * .86 - base - 28 * k);
    g.fillStyle = '#e8c33a'; for (let xx = 0; xx < Wc; xx += 90 * k) g.fillRect(xx, base + 82 * k, 50 * k, 5 * k);
    grano(g, Wc, Hc, 30000 * Q, ['#6a6c6e', '#3a3c3d'], .3, .6, 1.6);
    // carros y un bus del SITP
    const carro = (cx, cy, w, h, col) => { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(cx + 4 * k, cy + h - 4 * k, w, 8 * k); g.fillStyle = col; g.beginPath(); g.roundRect(cx, cy + h * .35, w, h * .5, 8 * k); g.fill(); g.beginPath(); g.roundRect(cx + w * .2, cy, w * .55, h * .45, 10 * k); g.fill(); g.fillStyle = '#28343c'; g.fillRect(cx + w * .25, cy + h * .07, w * .2, h * .3); g.fillRect(cx + w * .5, cy + h * .07, w * .2, h * .3); g.fillStyle = '#1c1c1c'; for (const wx of [.22, .78]) { g.beginPath(); g.arc(cx + w * wx, cy + h * .85, h * .17, 0, 7); g.fill(); } };
    carro(180 * k, base + 40 * k, 150 * k, 62 * k, '#d8d8d4'); carro(900 * k, base + 46 * k, 140 * k, 60 * k, '#c8302a'); carro(1250 * k, base + 36 * k, 160 * k, 64 * k, '#e7c227');
    g.fillStyle = '#2b6db8'; g.beginPath(); g.roundRect(440 * k, base - 30 * k, 360 * k, 110 * k, 12 * k); g.fill(); g.fillStyle = '#dfe6ea'; g.fillRect(440 * k, base + 50 * k, 360 * k, 14 * k);
    g.fillStyle = '#26323a'; for (let i = 0; i < 6; i++) g.fillRect((456 + i * 56) * k, base - 18 * k, 46 * k, 42 * k); g.fillStyle = '#1c1c1c'; for (const wx of [500, 740]) { g.beginPath(); g.arc(wx * k, base + 80 * k, 17 * k, 0, 7); g.fill(); }
    const and = Hc * .86; g.fillStyle = '#cbc3b4'; g.fillRect(0, and, Wc, Hc - and); g.fillStyle = '#a69e90'; g.fillRect(0, and, Wc, 6 * k);
    g.strokeStyle = 'rgba(120,112,100,.5)'; g.lineWidth = 1.5 * k; for (let xx = 0; xx < Wc; xx += 40 * k) { g.beginPath(); g.moveTo(xx, and + 6 * k); g.lineTo(xx - 20 * k, Hc); g.stroke(); }
    // árboles del andén y personas que pasan
    for (const tx of [80, 640, 1180]) { const X = tx * k; g.fillStyle = '#5b4632'; g.fillRect(X - 6 * k, base - 120 * k, 12 * k, 150 * k);
      for (let i = 0; i < 26; i++) { g.fillStyle = ['#4c7a34', '#3d6a2c', '#5d8c40', '#355d26'][(az() * 4) | 0]; g.beginPath(); g.arc(X + en(-70, 70) * k, base - en(130, 230) * k, en(22, 40) * k, 0, 7); g.fill(); } }
    for (const [px, pc] of [[340, '#c8302a'], [1010, '#2f6db0'], [1400, '#e0a020']]) { const X = px * k, Y = and + 4 * k; g.fillStyle = '#2c2c2c'; g.fillRect(X - 7 * k, Y - 44 * k, 6 * k, 44 * k); g.fillRect(X + 1 * k, Y - 44 * k, 6 * k, 44 * k); g.fillStyle = pc; g.beginPath(); g.roundRect(X - 12 * k, Y - 98 * k, 24 * k, 58 * k, 8 * k); g.fill(); g.fillStyle = '#c79a74'; g.beginPath(); g.arc(X, Y - 110 * k, 11 * k, 0, 7); g.fill(); }
    // bruma y luz de la mañana
    const br = g.createLinearGradient(0, 0, 0, Hc); br.addColorStop(0, 'rgba(255,250,240,.12)'); br.addColorStop(1, 'rgba(255,250,240,.02)'); g.fillStyle = br; g.fillRect(0, 0, Wc, Hc);
    return tex(c, { rep: false });
  }
  function texReloj() {
    const N = 256, [c, g] = lienzo(N, N), r = N / 2; g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, N, N);
    g.fillStyle = '#222'; for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, l = i % 5 ? 8 : 22, w = i % 5 ? 2 : 6; g.save(); g.translate(r, r); g.rotate(a); g.fillRect(-w / 2, -r + 10, w, l); g.restore(); }
    flor(g, r, r + 40, 22);
    return tex(c, { rep: false });
  }
  function texSuave(rgb = '255,255,255', a = .55) { const [c, g] = lienzo(64, 64), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return tex(c, { rep: false }); }
  function texSombra() { const [c, g] = lienzo(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.35, 'rgba(0,0,0,.7)'); gr.addColorStop(.7, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return tex(c, { rep: false }); }
  function texDegradado() { const [c, g] = lienzo(4, 128), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.25, 'rgba(0,0,0,.45)'); gr.addColorStop(.6, 'rgba(0,0,0,.1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); return tex(c, { rep: false }); }
  function texReflejo() {
    const N = 256, [c, g] = lienzo(N, N); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(0, 0, N, N);
    for (const [x, w, a] of [[40, 50, .55], [110, 16, .4], [170, 70, .3], [250, 22, .45]]) { g.save(); g.translate(x, 0); g.transform(1, 0, -.6, 1, 0, 0); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, N * 1.2); g.restore(); }
    return tex(c, { rep: false, color: false });
  }
  function texHojaPlanta(tipo) {
    const Wh = 128, Hh = 256, [c, g] = lienzo(Wh, Hh);
    const gr = g.createLinearGradient(0, Hh, 0, 0); gr.addColorStop(0, '#9aa890'); gr.addColorStop(.5, '#e2ecd8'); gr.addColorStop(1, '#f4faea'); g.fillStyle = gr; g.fillRect(0, 0, Wh, Hh);
    if (tipo === 'chica') { for (let y = 0; y < Hh; y += en(6, 14)) { g.fillStyle = `rgba(30,50,20,${en(.15, .35)})`; g.beginPath(); g.ellipse(Wh / 2, y, Wh * .4, en(1.5, 3.5), 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(250,236,120,.95)'; g.fillRect(0, 0, Wh * .12, Hh); g.fillRect(Wh * .88, 0, Wh * .12, Hh); }
    else { g.strokeStyle = 'rgba(250,255,230,.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(Wh / 2, Hh); g.lineTo(Wh / 2, 0); g.stroke();
      g.strokeStyle = 'rgba(250,255,230,.35)'; g.lineWidth = 1.3; for (let y = Hh * .9; y > 10; y -= 16) for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(Wh / 2, y); g.quadraticCurveTo(Wh / 2 + sx * Wh * .2, y - 8, Wh / 2 + sx * Wh * .48, y - 26); g.stroke(); } }
    grano(g, Wh, Hh, 1400, ['#ffffff', '#6a7a5a'], .2, .6, 1.4);
    return tex(c, { rep: false });
  }
  /* pantalla del portátil */
  function texPortatil() {
    const Wp = 512, Hp = 320, [c, g] = lienzo(Wp, Hp); const f = g.createLinearGradient(0, 0, Wp, Hp); f.addColorStop(0, '#eef3ee'); f.addColorStop(1, '#dfe9df'); g.fillStyle = f; g.fillRect(0, 0, Wp, Hp);
    g.fillStyle = '#2d5b1c'; g.fillRect(0, 0, Wp, 34); flor(g, 22, 22, 14); g.fillStyle = '#fff'; g.font = `700 18px ${F}`; g.fillText('Maat · informe de residuos', 44, 23);
    const bars = [.5, .62, .7, .66, .78, .82]; bars.forEach((v, i) => { g.fillStyle = ['#4f8a2c', '#7fb35a'][i % 2]; g.fillRect(40 + i * 72, 280 - v * 200, 46, v * 200); });
    g.fillStyle = '#333'; g.fillRect(30, 282, Wp - 60, 2);
    return tex(c, { rep: false });
  }

  /* ---------- materiales ---------- */
  const P = texPiso(), HID = texHidraulica(), AZ = texAzulejo(), muroT = texMuro(), robleT = texRoble(), telaT = texTela();
  const M = {
    piso: new THREE.MeshPhysicalMaterial({ map: P.map, bumpMap: P.bump, bumpScale: 1.2, roughnessMap: P.rough, roughness: 1, clearcoat: MOVIL ? 0 : .25, clearcoatRoughness: .3 }),
    hid: mat({ map: HID.map, bumpMap: HID.bump, bumpScale: 1, roughness: .72 }),
    muro: mat({ map: muroT, color: 0xffffff, roughness: .93 }),
    muroB: mat({ map: muroT, color: 0xf0ebe2, roughness: .93 }),
    verde: mat({ map: muroT, color: 0x86a58c, roughness: .92 }),      // muro de acento (salvia) detrás del punto ecológico
    terracota: mat({ map: muroT, color: 0xd6957a, roughness: .92 }),
    azulejo: mat({ map: AZ.map, bumpMap: AZ.bump, bumpScale: 1.4, roughness: .18 }),
    remate: mat({ color: 0x57514b, roughness: .62 }),
    losa: mat({ color: 0x9d9a94, roughness: .95 }),
    zocalo: mat({ color: 0xf1eee8, roughness: .38 }),
    roble: mat({ map: robleT, roughness: .5 }),
    robleOsc: mat({ map: robleT, color: 0xb59a80, roughness: .5 }),
    nogal: new THREE.MeshPhysicalMaterial({ map: robleT, color: 0x8a5a3c, roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }),
    cuarzo: mat({ map: texCuarzo(), roughness: .22 }),
    negro: mat({ color: 0x1c1d1f, roughness: .45, metalness: .3 }),
    acero: mat({ color: 0xc9cdd1, roughness: .28, metalness: .9 }),
    cromo: mat({ color: 0xe3e6e9, roughness: .12, metalness: 1 }),
    laton: mat({ color: 0xc9a25e, roughness: .3, metalness: .9 }),
    blanco: mat({ color: 0xf4f3ef, roughness: .45 }),
    plastBlanco: mat({ color: 0xeceae5, roughness: .35 }),
    plastOsc: mat({ color: 0x2a2c2e, roughness: .5 }),
    ceramica: mat({ color: 0xf1ede4, roughness: .3 }),
    ceramicaOsc: mat({ color: 0x3d4448, roughness: .4 }),
    ceramicaTerra: mat({ color: 0xc27a56, roughness: .6 }),
    tierra: mat({ color: 0x3b2a1e, roughness: 1 }),
    tallo: mat({ color: 0x5c6b34, roughness: .8 }),
    tronco: mat({ color: 0x6b5340, roughness: .9 }),
    cafe: mat({ color: 0x2b170c, roughness: .15 }),
    grano: mat({ color: 0x4a2a16, roughness: .5 }),
    papel: mat({ color: 0xf7f5ef, roughness: .9 }),
    carton: mat({ color: 0xc9a77a, roughness: .9 }),
    cojin: mat({ map: telaT, color: 0x4b5a52, roughness: .95 }),
    alu: mat({ color: 0x2c3033, roughness: .35, metalness: .6 }),
    pantallaNegra: mat({ color: 0x0c0d0e, roughness: .2 }),
    vidrioOsc: mat({ color: 0x1b2226, roughness: .1, metalness: .2 }),
  };
  M.vidrio = new THREE.MeshPhysicalMaterial({ color: 0xe4eef2, map: texReflejo(), roughness: .04, metalness: 0, transparent: true, opacity: .18, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide });
  M.botellon = new THREE.MeshPhysicalMaterial({ color: 0x8cc4ec, roughness: .08, transparent: true, opacity: .55, depthWrite: false, envMapIntensity: 1.4 });
  M.frasco = new THREE.MeshPhysicalMaterial({ color: 0xf0f4f2, roughness: .05, transparent: true, opacity: .35, depthWrite: false, envMapIntensity: 1.4 });
  const COLS = { mostaza: mat({ color: 0xd9a441, roughness: .45 }), salvia: mat({ color: 0x7f9c86, roughness: .45 }), terracota: mat({ color: 0xc9744f, roughness: .45 }), crema: mat({ color: 0xece3d2, roughness: .45 }) };

  /* ---------- ayudas ---------- */
  const g0 = new THREE.Group();        // el piso completo
  const est = new THREE.Group();        // lo fijo: al final se funde por material
  const torno = (perfil, m, seg = 24) => { const gg = new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), seg); const me = new THREE.Mesh(gg, m); me.castShadow = me.receiveShadow = true; return me; };
  const en3 = (me, x, y, z, rx = 0, ry = 0, rz = 0) => { me.position.set(x, y, z); me.rotation.set(rx, ry, rz); return me; };
  const vapores = [];                   // [x, y, z, escala] fuentes de vapor
  const sombrasC = [], sombrasF = [];   // manchas de contacto (grandes y finas)

  /* ---------- losa, piso y tapete de baldosa hidráulica ---------- */
  est.add(caja(W + T, .3, D + T, M.losa, -T / 2, -.17, -T / 2, { sombra: false }));
  est.add(caja(W, .02, D, M.piso, 0, -.01, 0, { sombra: false }));
  const hx0 = -3.7, hx1 = -.1, hz0 = zN + .62, hz1 = -1.82;     // frente al mesón
  est.add(caja(hx1 - hx0 + .08, .004, hz1 - hz0 + .08, mat({ color: 0x3e4a44, roughness: .6 }), (hx0 + hx1) / 2, .002, (hz0 + hz1) / 2, { sombra: false }));
  const hid = plano(hx1 - hx0, hz1 - hz0, M.hid, (hx0 + hx1) / 2, .0045, (hz0 + hz1) / 2); g0.add(hid);

  /* ---------- muros, ventanal y remates del corte ---------- */
  est.add(caja(W + T, H, T, M.muro, -T / 2, H / 2, zN - T / 2));
  const v0 = -1.75, v1 = 2.85, ys = .95, yh = 2.6;   // vano del ventanal (z) y antepecho/dintel (y)
  est.add(caja(T, H, v0 - zN, M.muroB, xO - T / 2, H / 2, (zN + v0) / 2));
  est.add(caja(T, H, D / 2 - v1, M.muroB, xO - T / 2, H / 2, (v1 + D / 2) / 2));
  est.add(caja(T, ys, v1 - v0, M.muroB, xO - T / 2, ys / 2, (v0 + v1) / 2));
  est.add(caja(T, H - yh, v1 - v0, M.muroB, xO - T / 2, (H + yh) / 2, (v0 + v1) / 2));
  // muro de acento salvia detrás del punto ecológico (pintura con un filo) y franja terracota tras la barra del ventanal
  est.add(caja(3.3, H - .13, .006, M.verde, 2.2, (H - .13) / 2 + .13, zN + .003, { sombra: false }));
  est.add(caja(.006, ys - .13, v1 - v0 + .4, M.terracota, xO + .003, (ys - .13) / 2 + .13, (v0 + v1) / 2, { sombra: false }));
  // remate del corte: concreto oscuro con bisel
  const rT = T + .03;
  est.add(caja(W + T + .03, .06, rT, M.remate, -T / 2, H + .028, zN - T / 2, { r: .012 }));
  est.add(caja(rT, .06, D + T + .03, M.remate, xO - T / 2, H + .028, -T / 2, { r: .012 }));
  est.add(caja(.03, H + .36, rT, M.remate, W / 2 + .012, H / 2 - .16, zN - T / 2, { r: .008 }));
  est.add(caja(rT, H + .36, .03, M.remate, xO - T / 2, H / 2 - .16, D / 2 + .012, { r: .008 }));
  // zócalo y cornisa
  for (const [w, d, x, z] of [[W, .02, 0, zN + .01], [.02, v0 - zN, xO + .01, (zN + v0) / 2], [.02, D / 2 - v1, xO + .01, (v1 + D / 2) / 2], [.02, v1 - v0, xO + .01, (v0 + v1) / 2]])
    est.add(caja(w, .12, d, M.zocalo, x, .06, z, { r: .004 }));
  for (const [w, d, x, z] of [[W, .05, 0, zN + .025], [.05, D, xO + .025, 0]]) est.add(caja(w, .07, d, M.blanco, x, H - .035, z));
  // ventanal: marco negro, montantes, vidrio y la calle detrás
  const xv = xO - T / 2;
  for (const y of [ys + .03, yh - .03]) est.add(caja(.1, .06, v1 - v0, M.negro, xv, y, (v0 + v1) / 2));
  const panos = 4, pw = (v1 - v0) / panos;
  for (let i = 0; i <= panos; i++) est.add(caja(.1, yh - ys, .05, M.negro, xv, (ys + yh) / 2, v0 + i * pw));
  est.add(caja(.1, .04, v1 - v0, M.negro, xv, 2.15, (v0 + v1) / 2));
  const vid = new THREE.Mesh(new THREE.PlaneGeometry(v1 - v0, yh - ys), M.vidrio); en3(vid, xv, (ys + yh) / 2, (v0 + v1) / 2, 0, Math.PI / 2); vid.castShadow = false; vid.userData.sinAO = true; g0.add(vid);
  const calle = new THREE.Mesh(new THREE.PlaneGeometry(v1 - v0, yh - ys), new THREE.MeshBasicMaterial({ map: texCalle(), color: 0xf2f2f2, toneMapped: true }));
  en3(calle, xO - T - .005, (ys + yh) / 2, (v0 + v1) / 2, 0, Math.PI / 2); calle.userData.sinAO = true; calle.castShadow = false; g0.add(calle);
  // vinilo de la cafetería sobre el vidrio (se lee al revés desde adentro, como en la vida real: solo una franja verde)
  est.add(caja(.004, .05, v1 - v0 - .1, mat({ color: 0x4f8a2c, roughness: .5 }), xv + .055, 1.25, (v0 + v1) / 2, { sombra: false }));

  /* ---------- mesón de roble con cubierta de cuarzo, salpicadero de azulejo, repisas y menú ---------- */
  const mx0 = -3.62, mx1 = -.18, md = .64, mz = zN + md / 2, mt = .92;
  est.add(caja(mx1 - mx0, .1, md - .06, M.negro, (mx0 + mx1) / 2, .05, mz - .03));
  const puertas = 6, dw = (mx1 - mx0) / puertas;
  for (let i = 0; i < puertas; i++) {
    const x = mx0 + (i + .5) * dw;
    est.add(caja(dw - .008, mt - .14, .02, M.roble, x, .1 + (mt - .14) / 2, zN + md - .01, { r: .003 }));
    est.add(caja(.012, .16, .018, M.negro, x + (i % 2 ? -1 : 1) * (dw / 2 - .05), .66, zN + md + .01));
  }
  // hueco del lavaplatos: el cuarzo y el mueble se parten alrededor de la poceta (lavaplatos.js)
  const LX = -1.18, LW = .46, LD = .36, LZ = zN + .33, la = LX - LW / 2, lb = LX + LW / 2, lz0 = LZ - LD / 2, lz1 = LZ + LD / 2;
  const cuerpo = (x0, x1, yTop) => est.add(caja(x1 - x0, yTop - .1, md - .04, M.robleOsc, (x0 + x1) / 2, .1 + (yTop - .1) / 2, mz - .02));
  cuerpo(mx0, la, mt - .04); cuerpo(lb, mx1, mt - .04); cuerpo(la, lb, mt - .26);
  const z0q = zN - .0, z1q = zN + md + .02, xq0 = mx0 - .01, xq1 = mx1 + .01;
  est.add(caja(la - xq0, .04, z1q - z0q, M.cuarzo, (xq0 + la) / 2, mt - .02, (z0q + z1q) / 2, { r: .006 }));
  est.add(caja(xq1 - lb, .04, z1q - z0q, M.cuarzo, (lb + xq1) / 2, mt - .02, (z0q + z1q) / 2, { r: .006 }));
  est.add(caja(LW, .04, lz0 - z0q, M.cuarzo, LX, mt - .02, (z0q + lz0) / 2));
  est.add(caja(LW, .04, z1q - lz1, M.cuarzo, LX, mt - .02, (lz1 + z1q) / 2));
  est.add(lavaplatos({ THREE }, { x: LX, z: LZ, top: mt, w: LW, d: LD, prof: .2, ceja: .025 }));
  est.add(caja(mx1 - mx0, mt * 0 + .6, .012, M.azulejo, (mx0 + mx1) / 2, mt + .3, zN + .006, { sombra: false }));
  // repisas abiertas de roble con soportes negros
  const rx0 = -3.5, rx1 = -1.3;
  for (const y of [1.62, 2.02]) { est.add(caja(rx1 - rx0, .035, .26, M.roble, (rx0 + rx1) / 2, y, zN + .13, { r: .004 }));
    for (const x of [rx0 + .15, rx1 - .15]) { est.add(caja(.02, .14, .02, M.negro, x, y - .085, zN + .012)); est.add(caja(.02, .02, .2, M.negro, x, y - .028, zN + .11)); } }
  // pocillos de colores (instanciados), frascos con café en grano y un pothos colgando
  {
    const lista = [], cols = [0xf1ede4, 0x7f9c86, 0xd9a441, 0xc9744f, 0x3d4448, 0xf1ede4];
    for (let i = 0; i < 6; i++) lista.push([rx0 + .2 + i * .12, 1.6375, zN + .12, cols[i % cols.length]]);
    const tg = new THREE.LatheGeometry([[0, 0], [.035, 0], [.042, .01], [.045, .095], [.04, .095], [.036, .012], [0, .012]].map(([r, y]) => new THREE.Vector2(r, y)), 16);
    const im = new THREE.InstancedMesh(tg, mat({ color: 0xffffff, roughness: .3 }), lista.length), d = new THREE.Object3D(), c = new THREE.Color();
    lista.forEach(([x, y, z, k], i) => { d.position.set(x, y, z); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, c.setHex(k)); });
    im.castShadow = im.receiveShadow = true; g0.add(im);
    for (let i = 0; i < 2; i++) { const x = -2.3 + i * .22, h = [.24, .2, .26, .18][i];
      const fr = torno([[0, 0], [.06, 0], [.065, .01], [.065, h], [.045, h + .02], [0, h + .02]], M.frasco, 18); en3(fr, x, 2.0375, zN + .13); g0.add(fr);
      est.add(en3(cil(.058, .058, h * [.7, .5, .8, .6][i], [M.grano, M.carton, M.grano, mat({ color: 0xe8d8b0, roughness: .8 })][i], 0, 0, 0, 14), x, 2.0375 + h * [.7, .5, .8, .6][i] / 2 + .01, zN + .13));
      est.add(en3(cil(.05, .05, .03, M.roble, 0, 0, 0, 14), x, 2.0375 + h + .035, zN + .13)); }
  }
  // tablero del menú al lado de las repisas
  // (va en el muro del ventanal, entre la esquina de la nevera y la barra, de cara al salón)
  const mnz = -2.22;
  est.add(caja(.03, .76, .86, M.roble, xO + .016, 1.85, mnz));
  const menu = new THREE.Mesh(new THREE.PlaneGeometry(.78, .68), mat({ map: texMenu(), roughness: .85 })); en3(menu, xO + .033, 1.85, mnz, 0, Math.PI / 2); g0.add(menu);
  // lámpara lineal sobre el mesón (dos globos)
  for (const x of [-2.9, -1.4]) {
    est.add(cil(.004, .004, H - 2.3, M.negro, x, 2.3 + (H - 2.3) / 2, zN + .5, 6));
    const gl = new THREE.Mesh(new THREE.SphereGeometry(.09, 20, 14), new THREE.MeshStandardMaterial({ color: 0xfff4e0, emissive: 0xffd9a0, emissiveIntensity: 2.2, roughness: .3 })); gl.position.set(x, 2.22, zN + .5); gl.castShadow = false; g0.add(gl);
    est.add(en3(cil(.03, .04, .04, M.laton, 0, 0, 0, 12), x, 2.32, zN + .5));
  }

  /* ---------- nevera pequeña (en la esquina) ---------- */
  const nx = -3.98, nz = zN + .34;
  est.add(caja(.6, 1.42, .6, mat({ color: 0xe9eaea, roughness: .3, metalness: .2 }), nx, .73, nz, { r: .02 }));
  est.add(caja(.56, .004, .01, M.plastOsc, nx, 1.02, nz + .302, { sombra: false }));
  est.add(caja(.02, .3, .03, M.acero, nx + .24, 1.2, nz + .32)); est.add(caja(.02, .3, .03, M.acero, nx + .24, .78, nz + .32));
  est.add(caja(.16, .2, .003, M.papel, nx - .1, .9, nz + .303, { sombra: false }));

  /* ---------- sobre el mesón ---------- */
  // máquina de espresso de dos grupos: cuerpo de acero, frente negro, manómetros, portafiltros, vaporizador y pocillos encima
  const ex = -2.92, ez = zN + .26, eh = .42;
  est.add(caja(.66, eh, .46, M.acero, ex, mt + eh / 2 + .02, ez, { r: .02 }));
  est.add(caja(.62, eh - .12, .01, M.negro, ex, mt + eh / 2 + .06, ez + .232));
  est.add(caja(.66, .02, .5, M.cromo, ex, mt + eh + .03, ez));
  est.add(caja(.6, .03, .14, M.cromo, ex, mt + .04, ez + .29));   // bandeja de goteo
  for (const sx of [-1, 1]) {
    est.add(en3(cil(.045, .05, .07, M.cromo, 0, 0, 0, 16), ex + sx * .15, mt + .22, ez + .27));
    est.add(en3(cil(.032, .032, .05, M.cromo, 0, 0, 0, 14), ex + sx * .15, mt + .17, ez + .29));
    est.add(en3(caja(.025, .025, .15, M.negro, 0, 0, 0), ex + sx * .15, mt + .17, ez + .39));
    est.add(en3(cil(.032, .032, .006, M.blanco, 0, 0, 0, 20), ex + sx * .08, mt + .34, ez + .236, Math.PI / 2));
    est.add(en3(cil(.026, .03, .05, M.ceramica, 0, 0, 0, 14), ex + sx * .15, mt + .08, ez + .29));     // pocillo bajo el grupo
    vapores.push([ex + sx * .15, mt + .11, ez + .29, .6]);
  }
  est.add(en3(cil(.006, .006, .2, M.cromo, 0, 0, 0, 8), ex + .3, mt + .22, ez + .27, .3, 0, .12));      // vaporizador
  vapores.push([ex + .32, mt + .12, ez + .33, 1]);
  for (let i = 0; i < 3; i++) est.add(en3(torno([[0, 0], [.03, 0], [.038, .01], [.04, .065], [.036, .065], [.032, .01], [0, .01]], M.ceramica, 14), ex - .15 + i * .15, mt + eh + .04, ez - .05));
  // greca de tinto (urna de acero con llave y visor)
  const gx = -2.05, gz = zN + .2;
  est.add(en3(torno([[0, 0], [.15, 0], [.155, .02], [.15, .44], [.13, .46], [.06, .5], [.02, .52], [0, .52]], M.acero, 28), gx, mt, gz));
  est.add(en3(cil(.01, .01, .3, M.vidrioOsc, 0, 0, 0, 8), gx + .11, mt + .22, gz + .11));
  est.add(en3(caja(.04, .04, .07, M.negro), gx, mt + .08, gz + .17)); est.add(en3(caja(.025, .05, .02, M.negro), gx, mt + .12, gz + .2));
  est.add(en3(cil(.08, .08, .015, M.cromo, 0, 0, 0, 16), gx, mt + .0075, gz + .2));
  vapores.push([gx, mt + .54, gz, 1.2]);
  // azucarera y vasos de cartón apilados
  const ax = -1.66;
  est.add(en3(torno([[0, 0], [.05, 0], [.055, .08], [.045, .09], [.02, .1], [.025, .115], [0, .115]], M.ceramicaTerra, 18), ax - .12, mt, zN + .14));
  est.add(en3(torno([[0, 0], [.032, 0], [.044, .32], [.04, .32], [0, .01]], mat({ color: 0xf3efe6, roughness: .8 }), 16), ax + .06, mt, zN + .13));
  // microondas
  const mwx = -.48, mwz = zN + .24;
  est.add(caja(.5, .29, .38, M.negro, mwx, mt + .145, mwz, { r: .012 }));
  est.add(caja(.34, .2, .004, M.vidrioOsc, mwx - .06, mt + .15, mwz + .192));
  est.add(caja(.1, .22, .004, mat({ color: 0x303436, roughness: .3, metalness: .5 }), mwx + .18, mt + .15, mwz + .192));
  est.add(caja(.06, .02, .003, new THREE.MeshStandardMaterial({ color: 0x0f1a10, emissive: 0x7fe08a, emissiveIntensity: 1.2 }), mwx + .18, mt + .23, mwz + .195));
  est.add(caja(.016, .18, .02, M.acero, mwx + .11, mt + .15, mwz + .2));

  /* ---------- dispensador de agua y espacio libre del punto ecológico ---------- */
  const dx = .3, dz = zN + .22;
  est.add(caja(.32, 1.0, .32, M.plastBlanco, dx, .5, dz, { r: .02 }));
  est.add(caja(.22, .14, .02, M.plastOsc, dx, .78, dz + .16));
  est.add(en3(caja(.03, .04, .04, mat({ color: 0x2f6db0, roughness: .4 }), 0, 0, 0), dx - .05, .82, dz + .18));
  est.add(en3(caja(.03, .04, .04, mat({ color: 0xc8302a, roughness: .4 }), 0, 0, 0), dx + .05, .82, dz + .18));
  est.add(caja(.2, .02, .1, M.plastOsc, dx, .6, dz + .14));
  const bot = torno([[0, 0], [.04, 0], [.04, .05], [.13, .1], [.135, .38], [.12, .42], [0, .42]], M.botellon, 24); en3(bot, dx, 1.0, dz); bot.castShadow = false; g0.add(bot);
  // el punto ecológico va libre contra el muro de acento (trae su propio letrero); la cartelera de Maat queda a su lado, sobre el mesón
  const PX = 2.15, PZ = zN + .4;
  const cbx = -.28, cby = 2.0, cbw = 1.8, cbh = .855;
  est.add(caja(cbw + .08, cbh + .08, .035, M.roble, cbx, cby, zN + .018, { r: .01 }));
  const cart = new THREE.Mesh(new THREE.PlaneGeometry(cbw, cbh), mat({ map: texCartelera(), roughness: .85 })); cart.position.set(cbx, cby, zN + .037); g0.add(cart);
  // flechita de tiza (piezas) hacia abajo: listón de roble con dos focos de riel que bañan la cartelera
  est.add(caja(cbw * .9, .03, .04, M.negro, cbx, cby + cbh / 2 + .16, zN + .06));
  for (const sx of [-1, 1]) { est.add(en3(cil(.035, .045, .14, M.negro, 0, 0, 0, 12), cbx + sx * .55, cby + cbh / 2 + .12, zN + .14, -.7)); }
  // reloj de pared
  const rlx = 3.86, rly = 2.28;
  const rl = new THREE.Mesh(new THREE.CircleGeometry(.16, 32), mat({ map: texReloj(), roughness: .3 })); rl.position.set(rlx, rly, zN + .03); g0.add(rl);
  est.add(en3(new THREE.Mesh(new THREE.TorusGeometry(.165, .014, 8, 32), M.negro), rlx, rly, zN + .03));
  const manecilla = (l, w, m) => { const gg = new THREE.Group(); const me = new THREE.Mesh(new THREE.BoxGeometry(w, l, .004), m); me.position.y = l / 2 - .015; gg.add(me); gg.position.set(rlx, rly, zN + .036); g0.add(gg); return gg; };
  const hora = manecilla(.085, .012, M.negro), minuto = manecilla(.125, .008, M.negro), segundo = manecilla(.13, .003, mat({ color: 0xc8302a }));

  /* ---------- barra contra el ventanal con butacos ---------- */
  const bz0 = -1.5, bz1 = 2.62, by = 1.05, bd = .42, bxc = xO + bd / 2;
  est.add(caja(bd, .045, bz1 - bz0, M.roble, bxc, by - .0225, (bz0 + bz1) / 2, { r: .008 }));
  for (const z of [bz0 + .2, (bz0 + bz1) / 2, bz1 - .2]) est.add(caja(.32, .03, .03, M.negro, xO + .17, by - .06, z));
  est.add(caja(.03, .03, bz1 - bz0 - .1, M.negro, xO + bd - .06, .25, (bz0 + bz1) / 2));     // reposapiés
  for (const z of [bz0 + .2, bz1 - .2]) est.add(caja(.03, by - .05, .03, M.negro, xO + bd - .06, (by - .05) / 2, z));
  const butacos = [-.7, .6, 1.9];
  butacos.forEach((z, i) => { const x = xO + .78;
    est.add(en3(cil(.17, .17, .05, [COLS.mostaza, COLS.salvia, COLS.terracota][i], 0, 0, 0, 20), x, .76, z));
    est.add(en3(cil(.018, .018, .7, M.negro, 0, 0, 0, 8), x, .38, z));
    est.add(en3(new THREE.Mesh(new THREE.TorusGeometry(.13, .008, 6, 24), M.negro), x, .3, z, Math.PI / 2));
    est.add(en3(cil(.17, .19, .02, M.negro, 0, 0, 0, 20), x, .01, z));
    sombrasF.push([x, z, .48, .48]); });
  // café a medio tomar sobre la barra
  const tazas = [];
  tazas.push([xO + .2, by, .55, M.ceramica]);

  /* ---------- mesas y sillas ---------- */
  function mesa(x, z, redonda) {
    if (redonda) est.add(en3(cil(.42, .42, .035, M.nogal, 0, 0, 0, 40), x, .7325, z)); else est.add(caja(.8, .035, .8, M.nogal, x, .7325, z, { r: .01 }));
    est.add(en3(cil(.03, .03, .69, M.negro, 0, 0, 0, 12), x, .36, z));
    est.add(en3(cil(.2, .23, .025, M.negro, 0, 0, 0, 24), x, .0125, z));
    if (!redonda) est.add(caja(.5, .02, .5, M.negro, x, .705, z));
    sombrasC.push([x, z, redonda ? 1.1 : 1.15, redonda ? 1.1 : 1.15, .52]);
    sombrasF.push([x, z, .55, .55]);
  }
  /* silla de concha (moldeada) con patas de roble; su frente mira hacia +z local */
  function silla(x, z, r, colM) {
    const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = r;
    s.add(caja(.44, .04, .42, colM, 0, .45, .01, { r: .018 }));
    const resp = caja(.44, .3, .035, colM, 0, .66, -.2, { r: .016 }); resp.rotation.x = -.16; s.add(resp);
    for (const sx of [-1, 1]) { const b = caja(.035, .26, .03, colM, sx * .2, .57, -.19); b.rotation.x = -.16; s.add(b); }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = cil(.014, .018, .44, M.roble, sx * .17, .22, sz * .16, 8); p.rotation.set(sz * .1, 0, -sx * .1); s.add(p); }
    s.add(caja(.32, .012, .012, M.negro, 0, .3, .16)); s.add(caja(.32, .012, .012, M.negro, 0, .3, -.16));
    est.add(s);
    sombrasF.push([x, z, .55, .55]);
  }
  const mira = (x, z, cx, cz) => Math.atan2(cx - x, cz - z);
  const MESAS = [[-1.75, -.75, true], [1.05, -.62, false], [1.6, 1.55, true]];
  for (const [x, z, r] of MESAS) mesa(x, z, r);
  const SILLAS = [
    [-2.4, -.75, 0, COLS.mostaza], [-1.75, -1.42, 0, COLS.salvia], [-1.15, -.45, 0, COLS.terracota],
    [.4, -.62, 0, COLS.terracota], [1.05, -1.28, 0, COLS.crema], [1.7, -.62, 0, COLS.salvia],
    [1.6, .9, 0, COLS.crema], [.95, 1.65, 0, COLS.mostaza], [2.22, 1.8, 0, COLS.terracota]];
  // giro suave de algunas sillas (no todas quedan perfectas: alguien se paró)
  SILLAS.forEach(([x, z, , c], i) => { const m = MESAS.reduce((a, b) => Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a); silla(x, z, mira(x, z, m[0], m[1]) + [0, .15, -.2, 0, .1, -.12, .1, 0, .25][i], c); });
  // lámparas colgantes sobre cada mesa: campana negra por fuera, latón por dentro, bombillo encendido
  // (cuelgan sobre la barra del ventanal: contra el muro se leen colgadas; sobre el salón taparían las mesas)
  const lamparas = [];
  for (const [x, z] of [[xO + .3, -.85], [xO + .3, .55], [xO + .3, 1.95]]) {
    const yl = 1.9;
    est.add(cil(.005, .005, H - yl - .2, M.negro, x, yl + .2 + (H - yl - .2) / 2, z, 6));
    const camp = torno([[.03, .22], [.05, .2], [.2, .02], [.21, 0], [.205, 0], [.195, .02], [.045, .2], [.025, .215]], M.negro, 32); en3(camp, x, yl, z); est.add(camp);
    const dentro = torno([[.195, .021], [.045, .199]], M.laton, 32); dentro.material = M.laton; en3(dentro, x, yl, z); est.add(dentro);
    est.add(en3(cil(.03, .03, .03, M.laton, 0, 0, 0, 12), x, yl + .23, z));
    const bom = new THREE.Mesh(new THREE.SphereGeometry(.05, 16, 10), new THREE.MeshStandardMaterial({ color: 0xfff6e8, emissive: 0xffcf8a, emissiveIntensity: 3.2 })); bom.position.set(x, yl + .05, z); bom.castShadow = false; g0.add(bom);
    lamparas.push(bom);
  }

  /* ---------- mesa comunal alta, al frente, con butacos ---------- */
  const ccx = -1.75, ccz = 2.9, cct = 1.0;
  est.add(caja(2.0, .045, .62, M.roble, ccx, cct - .0225, ccz, { r: .01 }));
  for (const sx of [-1, 1]) { est.add(caja(.04, cct - .045, .5, M.negro, ccx + sx * .88, (cct - .045) / 2, ccz)); est.add(caja(.08, .02, .56, M.negro, ccx + sx * .88, .01, ccz)); }
  est.add(caja(1.72, .03, .03, M.negro, ccx, .3, ccz));
  sombrasC.push([ccx, ccz, 2.3, .9]);
  [-.6, .1, .75].forEach((dxk, i) => { const x = ccx + dxk, z = ccz + .5;
    est.add(en3(cil(.17, .17, .05, [COLS.salvia, COLS.terracota, COLS.crema][i], 0, 0, 0, 20), x, .72, z));
    est.add(en3(cil(.018, .018, .68, M.negro, 0, 0, 0, 8), x, .36, z));
    est.add(en3(new THREE.Mesh(new THREE.TorusGeometry(.13, .008, 6, 24), M.negro), x, .28, z, Math.PI / 2));
    est.add(en3(cil(.17, .19, .02, M.negro, 0, 0, 0, 20), x, .01, z)); sombrasF.push([x, z, .48, .48]); });
  // en la mesa comunal: un termo
  est.add(en3(cil(.035, .035, .22, mat({ color: 0x2d5b1c, roughness: .4 }), 0, 0, 0, 14), ccx - .7, cct + .11, ccz - .1));

  /* ---------- detalles de vida en las mesas ---------- */
  // T1: tinto con su plato; T2: portátil con el informe; T3: dos tazas y un pan de bono
  tazas.push([-1.98, .75, -.92, M.ceramica], [1.32, .75, -.78, M.ceramicaOsc], [1.8, .75, 1.42, M.ceramicaTerra], [1.42, .75, 1.82, M.ceramica]);
  for (const [x, y, z, m] of tazas) {
    est.add(en3(torno([[0, 0], [.07, 0], [.075, .008], [0, .008]], m, 20), x, y, z));
    est.add(en3(torno([[0, 0], [.03, 0], [.038, .01], [.042, .085], [.039, .085], [.035, .012], [0, .012]], m, 20), x, y + .006, z));
    est.add(en3(new THREE.Mesh(new THREE.TorusGeometry(.022, .006, 6, 12, Math.PI), m), x + .045, y + .05, z, 0, 0, -Math.PI / 2));
    est.add(en3(new THREE.Mesh(new THREE.CircleGeometry(.036, 16), M.cafe), x, y + .08, z, -Math.PI / 2));
    vapores.push([x, y + .09, z, .7]);
  }
  // portátil abierto (T2)
  {
    const pg = new THREE.Group(); pg.position.set(.86, .75, -.55); pg.rotation.y = -.5;
    pg.add(caja(.34, .016, .24, M.acero, 0, .008, 0, { r: .006 }));
    pg.add(caja(.3, .002, .14, M.plastOsc, 0, .017, .02));
    const tapa = new THREE.Group(); tapa.position.set(0, .016, -.118); tapa.rotation.x = -.28; pg.add(tapa);
    tapa.add(caja(.34, .23, .008, M.acero, 0, .115, -.004, { r: .005 }));
    const tt = texPortatil(); const pan = new THREE.Mesh(new THREE.PlaneGeometry(.31, .2), new THREE.MeshStandardMaterial({ map: tt, emissive: 0xffffff, emissiveMap: tt, emissiveIntensity: .55, roughness: .25 })); pan.position.set(0, .115, .001); tapa.add(pan);
    pg.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g0.add(pg);
  }
  // pan de bono en servilleta (T3)
  { est.add(en3(caja(.18, .002, .18, M.papel), 1.84, .751, 1.76, 0, .5)); const pb = new THREE.Mesh(new THREE.SphereGeometry(.045, 14, 10), mat({ color: 0xd7a458, roughness: .8 })); pb.scale.y = .7; en3(pb, 1.84, .78, 1.76); est.add(pb); }

  /* ---------- plantas ---------- */
  function planta(x, z, tipo, y0 = 0) {
    const hojaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: texHojaPlanta(tipo === 'chica' ? 'chica' : 'ancha'), roughness: .5, side: THREE.DoubleSide, emissive: 0x16240c, emissiveIntensity: .6 });
    const d = new THREE.Object3D(), col = new THREE.Color(), lista = []; let geoH, tono;
    if (tipo === 'monstera') {
      est.add(en3(torno([[0, 0], [.2, 0], [.25, .05], [.27, .42], [.25, .42], [.23, .06], [0, .06]], M.ceramicaOsc, 28), x, y0, z));
      est.add(en3(new THREE.Mesh(new THREE.CircleGeometry(.245, 20), M.tierra), x, y0 + .39, z, -Math.PI / 2));
      const n = MOVIL ? 9 : 15;
      for (let i = 0; i < n; i++) { const a = i * 2.4, h = en(.75, 1.35), rr = en(.12, .32), tx = x + Math.sin(a) * rr, tz = z + Math.cos(a) * rr;
        const tallo = cil(.008, .012, h - .35, M.tallo, (x + tx) / 2, y0 + .35 + (h - .35) / 2, (z + tz) / 2, 5); tallo.rotation.set(Math.cos(a) * rr / h * 1.6, 0, -Math.sin(a) * rr / h * 1.6); est.add(tallo);
        lista.push({ p: [tx, y0 + h, tz], rx: en(.9, 1.4), ry: a, s: en(.8, 1.15) }); }
      geoH = hojaGeo(.42, .26, .25); tono = [0x3f6b2c, 0x2e5a22, 0x4d7d34];
    } else if (tipo === 'ficus') {
      est.add(en3(torno([[0, 0], [.18, 0], [.22, .5], [.205, .5], [.17, .04], [0, .04]], M.ceramica, 28), x, y0, z));
      est.add(en3(new THREE.Mesh(new THREE.CircleGeometry(.2, 20), M.tierra), x, y0 + .46, z, -Math.PI / 2));
      est.add(cil(.025, .035, 1.2, M.tronco, x, y0 + 1.05, z, 8)); est.add(en3(cil(.012, .018, .5, M.tronco, 0, 0, 0, 6), x + .1, y0 + 1.35, z, 0, 0, -.6));
      const n = MOVIL ? 90 : 170;
      for (let i = 0; i < n; i++) { const u = az() * Math.PI * 2, v = Math.acos(en(-.7, 1)), r = en(.15, .42); lista.push({ p: [x + Math.sin(v) * Math.cos(u) * r, y0 + 1.62 + Math.cos(v) * r * 1.15, z + Math.sin(v) * Math.sin(u) * r], rx: en(.6, 1.6), ry: az() * 7, s: en(.8, 1.2) }); }
      geoH = hojaGeo(.12, .055, .15); tono = [0x2f5a24, 0x3d6e2c, 0x4f7f36, 0x2a4f20];
    } else if (tipo === 'colgante') {   // pothos que cae de la repisa
      for (let i = 0; i < 60; i++) { const k = az(), tira = (i % 5) - 2; lista.push({ p: [x + tira * .05 + en(-.03, .03), y0 - k * .55, z + en(-.06, .08)], rx: en(1.2, 2), ry: az() * 7, s: en(.6, 1) }); }
      est.add(en3(torno([[0, 0], [.08, 0], [.1, .12], [.09, .12], [0, .02]], M.ceramica, 18), x, y0, z));
      geoH = hojaGeo(.08, .05, .1); tono = [0x4d8a34, 0x6aa040, 0x3d7a2c];
    } else {   // sansevieria
      est.add(en3(torno([[0, 0], [.13, 0], [.15, .28], [.14, .28], [.12, .03], [0, .03]], M.ceramicaTerra, 24), x, y0, z));
      est.add(en3(new THREE.Mesh(new THREE.CircleGeometry(.135, 16), M.tierra), x, y0 + .26, z, -Math.PI / 2));
      for (let i = 0; i < 26; i++) { const a = az() * 7, rr = en(0, .08); lista.push({ p: [x + Math.sin(a) * rr, y0 + .26, z + Math.cos(a) * rr], rx: en(.04, .42) * (.4 + rr * 8), ry: a, s: en(.65, 1.25) }); }
      geoH = hojaGeo(.6, .045, .08); tono = [0x3d6b2a, 0x56803a, 0x2f5422];
    }
    const im = new THREE.InstancedMesh(geoH, hojaMat, lista.length);
    lista.forEach((h, i) => { d.position.set(...h.p); d.rotation.set(h.rx, h.ry, 0, 'YXZ'); d.scale.setScalar(h.s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, col.setHex(tono[(az() * tono.length) | 0]).offsetHSL(en(-.02, .02), en(-.06, .04), en(-.05, .05))); });
    im.castShadow = true; im.receiveShadow = true; g0.add(im); return im;
  }
  function hojaGeo(L, w, curva) {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(w, L * .2, w * .9, L * .75, 0, L); sh.bezierCurveTo(-w * .9, L * .75, -w, L * .2, 0, 0);
    const gg = new THREE.ShapeGeometry(sh, 6), p = gg.attributes.position, uv = gg.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) / L; uv.setXY(i, x / (2 * w) + .5, y); p.setZ(i, -curva * y * y * L + Math.abs(x) * .35); }
    gg.computeVertexNormals(); return gg;
  }
  const plantas = [planta(3.88, zN + .42, 'monstera'), planta(-3.9, 3.05, 'ficus'), planta(-1.62, zN + .13, 'colgante', 2.0375)];
  sombrasC.push([3.88, zN + .42, .85, .85, .62], [-3.9, 3.05, .7, .7, .62]);

  /* ---------- sombras de contacto y oclusión en las esquinas ---------- */
  const sombraT = texSombra(), degT = texDegradado();
  function manchas(lista, op) {
    const m = new THREE.MeshBasicMaterial({ map: sombraT, color: 0x000000, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, lista.length), d = new THREE.Object3D();
    lista.forEach(([x, z, sx, sz, y = .006], i) => { d.position.set(x, y, z); d.scale.set(sx, 1, sz); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    im.userData.sinAO = true; im.renderOrder = 1; g0.add(im);
  }
  sombrasC.push([(mx0 + mx1) / 2, zN + .38, mx1 - mx0 + .3, .5], [nx, nz + .05, .8, .8], [dx, dz + .05, .5, .5], [bxc + .05, (bz0 + bz1) / 2, .55, bz1 - bz0 + .2]);
  manchas(sombrasC.map(([x, z, a, b]) => [x, z, a, b]), .5);
  manchas(sombrasF, .55);
  function franja(w, h, x, y, z, rot, op) {
    const gg = new THREE.PlaneGeometry(w, h); rot(gg);
    const me = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ map: degT, color: 0x000000, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    me.position.set(x, y, z); me.userData.sinAO = true; me.renderOrder = 1; g0.add(me);
  }
  const pisoR = gg => gg.rotateX(-Math.PI / 2);
  franja(W, .42, 0, .007, zN + .21, pisoR, .38);
  franja(D, .42, xO + .21, .007, 0, gg => { pisoR(gg); gg.rotateY(Math.PI / 2); }, .38);
  franja(W, .32, 0, .16, zN + .008, gg => gg.rotateZ(Math.PI), .28);
  franja(.5, H, xO + .25, H / 2, zN + .008, gg => gg.rotateZ(Math.PI / 2), .2);
  franja(.5, H, xO + .008, H / 2, zN + .25, gg => { gg.rotateZ(-Math.PI / 2); gg.rotateY(Math.PI / 2); }, .2);

  /* ---------- se funde lo fijo ---------- */
  g0.add(fundir(est));

  /* ---------- luz: el resplandor cálido de las lámparas (sin sombras propias) ---------- */
  const l1 = new THREE.PointLight(0xffd39a, MOVIL ? 1.6 : 2.2, 6.5, 1.6); l1.position.set(.2, 1.85, .45); g0.add(l1);
  const l2 = new THREE.PointLight(0xffe2b8, MOVIL ? 1.0 : 1.4, 4.5, 1.6); l2.position.set(-2.1, 2.1, zN + .9); g0.add(l2);
  // halos suaves bajo cada lámpara (luz que pinta la mesa) y bañado cálido sobre la cartelera
  const haloT = texSuave('255,214,160', .9);
  const haloM = new THREE.MeshBasicMaterial({ map: haloT, transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const [x, z] of [[xO + .3, -.85], [xO + .3, .55], [xO + .3, 1.95]]) { const h = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), haloM); h.position.set(x, by + .003, z); h.userData.sinAO = true; h.renderOrder = 2; g0.add(h); }
  const bano = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({ map: haloT, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending }));
  bano.position.set(cbx, cby + .15, zN + .045); bano.userData.sinAO = true; bano.renderOrder = 2; g0.add(bano);

  /* ---------- luz de la calle que entra por el ventanal: paños cálidos sobre la barra y el piso ---------- */
  {
    const lz = (() => { const [c, g] = lienzo(256, 256), gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, 'rgba(255,236,200,.9)'); gr.addColorStop(1, 'rgba(255,236,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      g.globalCompositeOperation = 'destination-in'; const gv = g.createLinearGradient(0, 0, 0, 256); gv.addColorStop(0, 'rgba(0,0,0,0)'); gv.addColorStop(.12, 'rgba(0,0,0,1)'); gv.addColorStop(.88, 'rgba(0,0,0,1)'); gv.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gv; g.fillRect(0, 0, 256, 256); return tex(c, { rep: false }); })();
    const lm = new THREE.MeshBasicMaterial({ map: lz, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < panos; i++) { const z0 = v0 + i * pw + .06, z1 = v0 + (i + 1) * pw - .06, zc = (z0 + z1) / 2 + .35;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.1, z1 - z0).rotateX(-Math.PI / 2), lm); pl.position.set(xO + .55 + 1.05, .008, zc); pl.userData.sinAO = true; pl.renderOrder = 2; g0.add(pl); }
  }

  /* ---------- vapor (café, greca, vaporizador) ---------- */
  const vapT = texSuave(), vap = [];
  if (!MOVIL) for (const [x, y, z, k] of vapores) for (let i = 0; i < 3; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: vapT, transparent: true, depthWrite: false, opacity: 0 }));
    sp.userData = { x, y, z, k, f: i / 3 + az() * .1, sinAO: true }; sp.scale.setScalar(.06); g0.add(sp); vap.push(sp);
  }
  g0.traverse(o => { if (o.isMesh && o.material && !o.material.transparent) o.receiveShadow = true; });

  /* ---------- residuos: 14 lugares a la vista (mesón, barra, mesas, piso) ---------- */
  const residuos = [
    { id: 'meson-molino', pos: [-3.3, mt, zN + .5] },
    { id: 'junto-cafetera', pos: [-2.4, mt, zN + .46] },
    { id: 'meson-azucar', pos: [-1.7, mt, zN + .47] },
    { id: 'junto-microondas', pos: [-.82, mt, zN + .46] },
    { id: 'piso-dispensador', pos: [.42, 0, zN + .72] },
    { id: 'barra-1', pos: [xO + .24, by, -.45] },
    { id: 'barra-2', pos: [xO + .24, by, 1.55] },
    { id: 'mesa1-a', pos: [-1.5, .75, -.92] },
    { id: 'mesa1-b', pos: [-1.88, .75, -.5] },
    { id: 'mesa2-a', pos: [1.22, .75, -.4] },
    { id: 'mesa3-a', pos: [1.38, .75, 1.42] },
    { id: 'mesa3-b', pos: [1.82, .75, 1.82] },
    { id: 'mesa-comunal', pos: [ccx - .1, cct, ccz - .02] },
    { id: 'mesa-comunal-b', pos: [ccx + .6, cct, ccz - .04] },
  ];

  let tv = 0;
  return {
    grupo: g0,
    camara: { target: [-.2, .9, -.1], zoom: 1, tam: 9.8 },
    residuos,
    punto: { pos: [PX, 0, PZ], rot: 0 },
    lavaplatos: { pos: [-1.18, .92, zN + .3] },   // se toca para vaciar o lavar
    animar: (dt) => {
      tv += dt;
      for (const sp of vap) { const u = (tv * .32 + sp.userData.f) % 1, k = sp.userData.k; sp.position.set(sp.userData.x + Math.sin(u * 6 + sp.userData.f * 9) * .015 * k, sp.userData.y + u * .22 * k, sp.userData.z); sp.material.opacity = Math.sin(u * Math.PI) * .32; sp.scale.setScalar((.04 + u * .09) * k); }
      const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
      segundo.rotation.z = -s / 60 * Math.PI * 2; minuto.rotation.z = -m / 60 * Math.PI * 2; hora.rotation.z = -h / 12 * Math.PI * 2;
      for (let i = 0; i < lamparas.length; i++) lamparas[i].material.emissiveIntensity = 3.2 + Math.sin(tv * 3 + i) * .02;
    },
  };
}

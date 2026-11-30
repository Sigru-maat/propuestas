/* Sala de juntas de la constructora (vista en corte): piso de roble, ventanal con la ciudad y los cerros, mesa de nogal con el plano
   de implantación, sillas ergonómicas, portátiles, tablero, pantalla con las ventas, maqueta del proyecto, plantas y la carpeta física
   del proyecto, que crece con cada entregable. Todo es procedimental (texturas dibujadas en el navegador).
   API que usan las etapas: OF.personas, OF.objetos (plano, carpeta, lapResidente, lapCompras), dibujarPlano, pintarVentas, hojaCarpeta. */
import { THREE, mat, caja, cil, plano, fundir, BufferGeometryUtils } from './geo.js';
import { texTexto, texDinamica } from './tex.js';
import { ESC, MOVIL, ANISO, CADA_CUADRO, estadoMotor, renderer, cam } from './motor.js';
import { persona } from './personas.js';

export const OF = { personas: {}, planoTex: null, pantalla: null, carpeta: null, hojas: 0, objetos: {} };

/* ---------- azar propio (la sala sale igual siempre) ---------- */
let sem = 4242;
const az = () => { sem = (sem * 16807) % 2147483647; return (sem - 1) / 2147483646; };
const en = (a, b) => a + (b - a) * az();
const Q = MOVIL ? .5 : 1;                 // calidad de las texturas

/* ---------- texturas de la sala ---------- */
const TC = {};
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, { m = null, color = true, rep = true } = {}) {
  const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO; if (color) t.colorSpace = THREE.SRGBColorSpace; if (m) t.userData.metros = m; return t;
}
function grano(g, w, h, n, cols, a = .35, r0 = .6, r1 = 1.6) { for (let i = 0; i < n; i++) { g.globalAlpha = a * en(.3, 1); g.fillStyle = cols[(az() * cols.length) | 0]; const r = en(r0, r1); g.fillRect(az() * w, az() * h, r, r); } g.globalAlpha = 1; }
function nube(g, w, h, n, rgb, r0, r1, a) { for (let i = 0; i < n; i++) { const x = az() * w, y = az() * h, r = en(r0, r1), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }

/* piso de roble natural en tablas de 20 cm (4,8 m antes de repetirse): color, relieve (juntas), brillo y tono propios en cada tabla */
function texPiso() {
  if (TC.piso) return TC.piso;
  const N = 2048 * Q, filas = 24, fh = N / filas;
  const [c, g] = lienzo(N, N), [cb, b] = lienzo(N, N), [cr, r] = lienzo(N, N);
  g.fillStyle = '#ab9478'; g.fillRect(0, 0, N, N); b.fillStyle = '#c8c8c8'; b.fillRect(0, 0, N, N); r.fillStyle = '#8c8c8c'; r.fillRect(0, 0, N, N);
  for (let f = 0; f < filas; f++) {
    const y = f * fh, cortes = []; let x = az() * N * .5; const x0 = x;
    while (x < x0 + N - N * .18) { cortes.push(x); x += en(.2, .42) * N; } cortes.push(x0 + N);
    for (let i = 0; i < cortes.length - 1; i++) {
      // cada tabla: tono (claro/oscuro), calidez (miel/gris) y su propio brillo
      const a = cortes[i], L = cortes[i + 1] - a, tono = en(-1, 1), cal = en(-1, 1), gris = az() < .18 ? en(.3, .6) : 0;
      let R = 176 + tono * 20 + cal * 6, G = 151 + tono * 17 + cal * 2, B = 123 + tono * 13 - cal * 5;
      const l = (R + G + B) / 3; R += (l - R) * gris; G += (l - G) * gris; B += (l - B) * gris;
      const rug = 118 + en(-26, 30) | 0;
      for (const dx of [0, -N]) {
        const X = a + dx; if (X > N || X + L < 0) continue;
        g.save(); g.beginPath(); g.rect(X, y, L, fh); g.clip();
        const gr = g.createLinearGradient(X, 0, X + L, 0); gr.addColorStop(0, `rgb(${R - 7 | 0},${G - 6 | 0},${B - 5 | 0})`); gr.addColorStop(en(.3, .7), `rgb(${R + 5 | 0},${G + 4 | 0},${B + 3 | 0})`); gr.addColorStop(1, `rgb(${R - 9 | 0},${G - 7 | 0},${B - 6 | 0})`);
        g.fillStyle = gr; g.fillRect(X, y, L, fh);
        // vetas largas y ondulantes; algunas tablas con catedral (veta en arco)
        const cat = az() < .3, cx = X + en(.2, .8) * L;
        for (let k = 0; k < 30; k++) { const yy = y + az() * fh, amp = en(.4, 2.6) * Q, fr = en(.003, .016), ph = az() * 6; g.strokeStyle = az() < .6 ? `rgba(104,72,44,${en(.05, .17)})` : `rgba(232,206,166,${en(.04, .12)})`; g.lineWidth = en(.4, 1.5) * Q;
          g.beginPath(); for (let s = 0; s <= L; s += 8) { let v = yy + Math.sin(s * fr + ph) * amp; if (cat) { const d = (X + s - cx) / (L * .35); v += Math.max(0, 1 - d * d) * (yy - y - fh / 2) * .5; } g.lineTo(X + s, v); } g.stroke(); }
        // poros finos
        g.fillStyle = 'rgba(70,46,26,.16)'; for (let k = 0; k < L * .9; k++) g.fillRect(X + az() * L, y + az() * fh, en(2, 7) * Q, .7);
        if (az() < .3) { const kx = X + en(.15, .85) * L, ky = y + en(.25, .75) * fh, kr = en(2.5, 5.5) * Q; const kg = g.createRadialGradient(kx, ky, 0, kx, ky, kr * 2.4); kg.addColorStop(0, 'rgba(76,48,26,.7)'); kg.addColorStop(.4, 'rgba(106,72,42,.3)'); kg.addColorStop(1, 'rgba(106,72,42,0)'); g.fillStyle = kg; g.beginPath(); g.ellipse(kx, ky, kr * 2.4, kr * 1.2, 0, 0, 7); g.fill(); }
        // desgaste y luz del barniz: zonas apenas más claras
        const dg = g.createRadialGradient(X + L * en(.2, .8), y + fh / 2, 0, X + L * .5, y + fh / 2, L * .6); dg.addColorStop(0, `rgba(255,240,215,${en(0, .07)})`); dg.addColorStop(1, 'rgba(255,240,215,0)'); g.fillStyle = dg; g.fillRect(X, y, L, fh);
        g.restore();
        // rugosidad por tabla, con vetas un poco más mates
        r.fillStyle = `rgb(${rug},${rug},${rug})`; r.fillRect(X, y, L, fh);
        r.save(); r.beginPath(); r.rect(X, y, L, fh); r.clip(); for (let k = 0; k < 10; k++) { r.fillStyle = `rgba(255,255,255,${en(.03, .1)})`; r.fillRect(X, y + az() * fh, L, en(1, 4) * Q); } r.restore();
        b.fillStyle = `rgb(${192 + en(-8, 8) | 0},${192},${192})`; b.fillRect(X + 1, y + 1, L - 2, fh - 2);
        b.save(); b.beginPath(); b.rect(X, y, L, fh); b.clip(); for (let k = 0; k < 12; k++) { b.fillStyle = `rgba(${az() < .5 ? '0,0,0' : '255,255,255'},.05)`; b.fillRect(X, y + az() * fh, L, en(1, 3)); } b.restore();
        // juntas de testa (biseladas)
        for (const [ctx, col, w] of [[g, 'rgba(58,38,22,.55)', 1.6], [b, '#3a3a3a', 2], [r, '#e6e6e6', 2]]) { ctx.fillStyle = col; ctx.fillRect(X - w / 2, y, w * Q, fh); }
      }
    }
    for (const [ctx, col] of [[g, 'rgba(52,34,20,.6)'], [b, '#2e2e2e'], [r, '#eaeaea']]) { ctx.fillStyle = col; ctx.fillRect(0, y - 1, N, 2 * Q + .5); }
    g.fillStyle = 'rgba(255,240,220,.12)'; g.fillRect(0, y + 1.5 * Q, N, 1.2 * Q);
  }
  grano(g, N, N, 90000 * Q, ['#6e4c30', '#dcc2a0', '#94704e'], .14, .5, 1.3);
  return TC.piso = { map: tex(c, { m: 4.8 }), bump: tex(cb, { m: 4.8, color: false }), rough: tex(cr, { m: 4.8, color: false }) };
}
/* chapa de nogal con barniz satinado */
function texNogal() {
  if (TC.nogal) return TC.nogal;
  const N = 1024 * Q, [c, g] = lienzo(N, N);
  g.fillStyle = '#6a452c'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 6; i++) { const y = i * N / 6, gr = g.createLinearGradient(0, y, 0, y + N / 6); const t = en(-12, 12); gr.addColorStop(0, `rgb(${98 + t | 0},${64 + t | 0},${40 + t | 0})`); gr.addColorStop(.5, `rgb(${116 + t | 0},${78 + t | 0},${50 + t | 0})`); gr.addColorStop(1, `rgb(${94 + t | 0},${62 + t | 0},${40 + t | 0})`); g.fillStyle = gr; g.fillRect(0, y, N, N / 6); }
  for (let k = 0; k < 260; k++) { const y = az() * N, amp = en(1, 10), fr = en(.003, .012), ph = az() * 6, cat = az() < .12; g.strokeStyle = az() < .6 ? `rgba(48,28,16,${en(.08, .28)})` : `rgba(170,120,80,${en(.05, .15)})`; g.lineWidth = en(.5, 2.2) * Q;
    g.beginPath(); for (let s = 0; s <= N; s += 6) { let yy = y + Math.sin(s * fr + ph) * amp; if (cat) { const d = (s - N / 2) / (N / 2); yy += -Math.max(0, 1 - d * d) * 40 * Q; } g.lineTo(s, yy); } g.stroke(); }
  grano(g, N, N, 24000 * Q, ['#3e2616', '#8a5c3a', '#2c1a0e'], .25, .5, 1.3);
  return TC.nogal = tex(c, { m: 1.8 });
}
/* tejido de las sillas y los sillones (gris claro: el color lo pone el material) */
function texTela() {
  if (TC.tela) return TC.tela;
  const N = 128, [c, g] = lienzo(N, N); g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < N; i += 2) { g.fillStyle = i % 4 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.14)'; g.fillRect(i, 0, 1, N); g.fillStyle = i % 4 ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.12)'; g.fillRect(0, i, N, 1); }
  grano(g, N, N, 2600, ['#ffffff', '#888888'], .35, .6, 1.2);
  return TC.tela = tex(c, { m: .12 });
}
/* malla técnica del respaldo */
function texMalla() {
  if (TC.malla) return TC.malla;
  const N = 128, [c, g] = lienzo(N, N); g.fillStyle = '#1b1f22'; g.fillRect(0, 0, N, N);
  g.strokeStyle = 'rgba(150,160,168,.45)'; g.lineWidth = 1.2; for (let i = -N; i < 2 * N; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + N, N); g.stroke(); g.beginPath(); g.moveTo(i, N); g.lineTo(i + N, 0); g.stroke(); }
  return TC.malla = tex(c, { m: .1 });
}
/* estuco de los muros: casi liso, con la irregularidad mínima de la pintura */
function texMuro() {
  if (TC.muro) return TC.muro;
  const N = 512 * Q, [c, g] = lienzo(N, N); g.fillStyle = '#f3f0ea'; g.fillRect(0, 0, N, N);
  nube(g, N, N, 26, '214,206,192', 30 * Q, 120 * Q, .16); grano(g, N, N, 20000 * Q, ['#e4dfd6', '#ffffff', '#d9d3c8'], .3, .6, 1.4);
  return TC.muro = tex(c, { m: 2.5 });
}
/* concreto de la losa (el corte del edificio) */
function texLosa() {
  if (TC.losa) return TC.losa;
  const N = 256, [c, g] = lienzo(N, N); g.fillStyle = '#9d9a94'; g.fillRect(0, 0, N, N);
  nube(g, N, N, 14, '120,116,108', 10, 50, .25); grano(g, N, N, 9000, ['#86837d', '#b5b2ab', '#6f6c66'], .4, .6, 1.8);
  return TC.losa = tex(c, { m: 1.5 });
}
/* tapete de pelo corto con borde */
function texTapete() {
  const N = 1024 * Q, [c, g] = lienzo(N, N); g.fillStyle = '#8a837b'; g.fillRect(0, 0, N, N);
  nube(g, N, N, 40, '120,112,104', N * .04, N * .14, .18); nube(g, N, N, 30, '160,152,142', N * .04, N * .12, .14);
  grano(g, N, N, 200000 * Q, ['#77706a', '#958e85', '#a39b91', '#6c665f', '#80786f'], .5, .6, 1.8);
  // dibujo tono sobre tono: líneas finas en rejilla, como un tapete de lana tejido
  g.strokeStyle = 'rgba(70,64,58,.16)'; g.lineWidth = 2 * Q; for (let x = N * .12; x < N * .9; x += N * .055) { g.beginPath(); g.moveTo(x, N * .1); g.lineTo(x, N * .9); g.stroke(); g.beginPath(); g.moveTo(N * .1, x); g.lineTo(N * .9, x); g.stroke(); }
  const b = N * .04; g.fillStyle = '#5d5750'; g.fillRect(0, 0, N, b); g.fillRect(0, N - b, N, b); g.fillRect(0, 0, b, N); g.fillRect(N - b, 0, b, N);
  grano(g, N, N, 30000 * Q, ['#4e4943', '#6a645c'], .4, .6, 1.6);
  g.strokeStyle = 'rgba(200,192,180,.45)'; g.lineWidth = 3 * Q; g.strokeRect(b * 1.6, b * 1.6, N - 3.2 * b, N - 3.2 * b);
  return tex(c, { rep: false });
}
/* tablero blanco con el cronograma: pocas palabras, grandes, y barras de colores (se lee aun de lejos) */
function texTablero() {
  const W = 1536, H = 768, [c, g] = lienzo(W, H); g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, W, H);
  nube(g, W, H, 10, '200,205,210', 60, 200, .08);
  const F = '-apple-system,Segoe UI,Helvetica,sans-serif';
  g.fillStyle = '#1f4f14'; g.font = `800 92px ${F}`; g.textBaseline = 'middle'; g.fillText('Cronograma', 60, 92);
  g.fillStyle = '#c8302a'; g.font = `700 54px ${F}`; g.textAlign = 'right'; g.fillText('2026', W - 60, 96); g.textAlign = 'left';
  g.strokeStyle = '#1f4f14'; g.lineWidth = 6; g.beginPath(); g.moveTo(60, 158); g.lineTo(W - 60, 158); g.stroke();
  const filas = [['Diseños', 0, .32, '#2f6db0'], ['Licencia', .22, .58, '#e0a020'], ['Ventas', .4, .9, '#4f8a2c'], ['Obra', .62, 1, '#c8302a']];
  filas.forEach(([t, a, b, col], i) => { const y = 240 + i * 128;
    g.fillStyle = '#2a2a2a'; g.font = `700 64px ${F}`; g.fillText(t, 60, y);
    const x0 = 470, x1 = W - 70; g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y + 46); g.lineTo(x1, y + 46); g.stroke();
    g.fillStyle = col; g.globalAlpha = .9; g.fillRect(x0 + (x1 - x0) * a, y - 30, (x1 - x0) * (b - a), 60); g.globalAlpha = 1; });
  g.strokeStyle = '#c8302a'; g.lineWidth = 5; g.setLineDash([18, 14]); const xh = 470 + (W - 540) * .62; g.beginPath(); g.moveTo(xh, 180); g.lineTo(xh, H - 40); g.stroke(); g.setLineDash([]);
  // marcas de marcador borrado
  g.globalAlpha = .06; g.fillStyle = '#334'; for (let i = 0; i < 6; i++) g.fillRect(en(0, W), en(0, H), en(80, 300), en(10, 30)); g.globalAlpha = 1;
  return tex(c, { rep: false });
}
/* render del proyecto para el cuadro de la pared */
function texRender() {
  const W = 512, H = 384, [c, g] = lienzo(W, H);
  const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#9cc4e0'); s.addColorStop(.7, '#f0e6d4'); g.fillStyle = s; g.fillRect(0, 0, W, H);
  g.fillStyle = '#6f8f78'; g.beginPath(); g.moveTo(0, 230); for (let x = 0; x <= W; x += 16) g.lineTo(x, 200 - Math.sin(x / 70) * 18); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  // torre de ladrillo con balcones
  const x0 = 150, w = 220, pisos = 9, ph = 24, y0 = 320;
  g.fillStyle = '#a65a38'; g.fillRect(x0, y0 - pisos * ph, w, pisos * ph); g.fillStyle = '#8a4a2e'; g.fillRect(x0 + w * .72, y0 - pisos * ph, w * .28, pisos * ph);
  for (let p = 0; p < pisos; p++) { const y = y0 - (p + 1) * ph; for (let k = 0; k < 6; k++) { g.fillStyle = '#2f4a5a'; g.fillRect(x0 + 10 + k * 35, y + 6, 22, 13); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x0 + 10 + k * 35, y + 6, 22, 3); } g.fillStyle = '#e9e4da'; g.fillRect(x0 - 6, y + 20, w + 12, 3); }
  g.fillStyle = '#e9e4da'; g.fillRect(x0 - 8, y0 - pisos * ph - 8, w + 16, 8);
  for (let i = 0; i < 9; i++) { const x = 40 + i * 55, r = 18 + (i % 3) * 6; g.fillStyle = '#4f7a3a'; g.beginPath(); g.arc(x, 330 - r * .4, r, 0, 7); g.fill(); }
  g.fillStyle = '#d8d2c6'; g.fillRect(0, 340, W, H - 340);
  g.fillStyle = 'rgba(20,30,28,.75)'; g.fillRect(0, H - 46, W, 46); g.fillStyle = '#fff'; g.font = '700 24px -apple-system,Segoe UI,sans-serif'; g.fillText('Altos del Parque', 18, H - 16);
  g.fillStyle = '#b8e04a'; g.font = '600 15px -apple-system,sans-serif'; g.textAlign = 'right'; g.fillText('52 apartamentos', W - 18, H - 17);
  return tex(c, { rep: false });
}
/* pantallas de los portátiles y su teclado */
function texPortatil(tipo) {
  const W = 320, H = 200, [c, g] = lienzo(W, H);
  if (tipo === 'hoja') {
    g.fillStyle = '#fbfbf9'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f6b2a'; g.fillRect(0, 0, W, 18); g.fillStyle = '#fff'; g.font = '700 11px sans-serif'; g.fillText('Proyección de RCD · Altos del Parque', 8, 13);
    g.strokeStyle = '#d5dad4'; for (let y = 30; y < H; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } for (let x = 0; x < W; x += 64) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x, H); g.stroke(); }
    g.font = '9px sans-serif'; for (let y = 40; y < H; y += 14) for (let x = 4; x < W; x += 64) { g.fillStyle = x < 60 ? '#444' : '#1d4f7a'; g.fillText(x < 60 ? ['Pétreos', 'Madera', 'Metales', 'Cartón', 'Plástico', 'Peligrosos', 'Otros', 'Total', 'Meta', 'Aprov.', 'Gestor'][(y / 14 | 0) % 11] : (az() * 900 | 0) + ',' + (az() * 9 | 0), x, y); }
    g.fillStyle = 'rgba(79,138,44,.85)'; for (let i = 0; i < 6; i++) g.fillRect(220 + i * 15, 190 - en(20, 60), 10, 60);
  } else {
    g.fillStyle = '#16212a'; g.fillRect(0, 0, W, H); g.fillStyle = '#e8b923'; g.font = '700 12px sans-serif'; g.fillText('Gestores verificados', 10, 18);
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#1d2c37' : '#22333f'; g.fillRect(8, 28 + i * 26, W - 16, 24); g.fillStyle = '#cfe1ea'; g.font = '10px sans-serif'; g.fillText(['Gestor RCD Norte', 'Transportes Sabana', 'Reciclar SAS', 'EcoMetales', 'Tierra Limpia', 'Recupera'][i], 16, 44 + i * 26); g.fillStyle = i < 4 ? '#7fc25a' : '#c4402b'; g.beginPath(); g.arc(W - 24, 40 + i * 26, 5, 0, 7); g.fill(); }
  }
  return tex(c, { rep: false });
}
function texTeclado() {
  if (TC.teclado) return TC.teclado;
  const W = 256, H = 180, [c, g] = lienzo(W, H); g.fillStyle = '#b9bdc1'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#26292c'; for (let f = 0; f < 6; f++) for (let k = 0; k < 14; k++) g.fillRect(14 + k * 16.6, 10 + f * 16, 13.5, 13);
  g.fillStyle = '#a9adb1'; g.fillRect(78, 112, 100, 60); g.strokeStyle = '#9a9ea2'; g.strokeRect(78, 112, 100, 60);
  return TC.teclado = tex(c, { rep: false });
}
/* hoja de papel con texto simulado (para las hojas de la carpeta y las libretas) */
function texHoja() {
  if (TC.hoja) return TC.hoja;
  const W = 128, H = 170, [c, g] = lienzo(W, H); g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2d5b1c'; g.fillRect(10, 10, 50, 5); g.fillStyle = 'rgba(40,40,40,.4)'; for (let y = 26; y < H - 12; y += 7) g.fillRect(10, y, en(60, 108), 2);
  return TC.hoja = tex(c, { rep: false });
}
/* esfera del reloj de pared (marca las 8:10) */
function texReloj() {
  const N = 256, [c, g] = lienzo(N, N), r = N / 2; g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, N, N);
  g.fillStyle = '#222'; for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, l = i % 5 ? 8 : 22, w = i % 5 ? 2 : 6; g.save(); g.translate(r, r); g.rotate(a); g.fillRect(-w / 2, -r + 10, w, l); g.restore(); }
  const aguja = (a, l, w) => { g.save(); g.translate(r, r); g.rotate(a); g.fillRect(-w / 2, -l, w, l + 14); g.restore(); };
  aguja((8 + 10 / 60) / 12 * Math.PI * 2, r * .5, 9); aguja(10 / 60 * Math.PI * 2, r * .75, 6); g.fillStyle = '#c8302a'; aguja(.4 * Math.PI * 2, r * .8, 2);
  return tex(c, { rep: false });
}
/* hoja suave para el vapor del café */
function texVapor() {
  const [c, g] = lienzo(64, 64), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return tex(c, { rep: false });
}

/* sombra de contacto (mancha radial suave) y degradado lineal para la oclusión en las esquinas */
function texSombra() {
  if (TC.sombra) return TC.sombra;
  const [c, g] = lienzo(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.35, 'rgba(0,0,0,.7)'); gr.addColorStop(.7, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return TC.sombra = tex(c, { rep: false });
}
function texDegradado() {
  if (TC.deg) return TC.deg;
  const [c, g] = lienzo(4, 128), gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.25, 'rgba(0,0,0,.45)'); gr.addColorStop(.6, 'rgba(0,0,0,.1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128); return TC.deg = tex(c, { rep: false });
}
/* reflejo del vidrio: franjas diagonales claras sobre un velo uniforme */
function texReflejo() {
  if (TC.reflejo) return TC.reflejo;
  const N = 256, [c, g] = lienzo(N, N); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(0, 0, N, N);
  for (const [x, w, a] of [[40, 50, .55], [110, 16, .4], [170, 70, .3], [250, 22, .45]]) { g.save(); g.translate(x, 0); g.transform(1, 0, -.6, 1, 0, 0); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, N * 1.2); g.restore(); }
  return TC.reflejo = tex(c, { rep: false, color: false });
}
/* bruma del aire de la ciudad: a ella se funden la fachada de abajo y el fondo (mismo color en los dos) */
const BRUMA = '#b0babf';
/* fondo de la escena (en pantalla): arriba el aire cálido de la tarde, abajo la bruma azulada con la silueta de la ciudad, y viñeta */
function texFondo() {
  const W = 1024, H = 640, [c, g] = lienzo(W, H);
  const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, '#e9e5de'); v.addColorStop(.38, '#dddbd5'); v.addColorStop(.68, '#c8cdcc'); v.addColorStop(1, BRUMA); g.fillStyle = v; g.fillRect(0, 0, W, H);
  // ciudad lejana en la bruma: torres y edificios apenas insinuados, desenfocados
  const [ct, gt] = lienzo(W, H);
  for (const [base, alto, a] of [[H * .62, 120, .16], [H * .74, 170, .2], [H * .9, 220, .24]]) {
    let x = -10; while (x < W) { const bw = en(18, 60), bh = en(.25, 1) * alto * (az() < .1 ? 1.6 : 1); gt.fillStyle = `rgba(118,132,140,${a})`; gt.fillRect(x, base - bh, bw, H); x += bw + en(2, 16); } }
  g.filter = 'blur(5px)'; g.drawImage(ct, 0, 0); g.filter = 'none';
  const lz = g.createRadialGradient(W * .5, H * .36, 20, W * .5, H * .42, W * .6); lz.addColorStop(0, 'rgba(255,248,236,.5)'); lz.addColorStop(1, 'rgba(255,248,236,0)'); g.fillStyle = lz; g.fillRect(0, 0, W, H);
  const o = g.createRadialGradient(W * .5, H * .5, W * .36, W * .5, H * .5, W * .78); o.addColorStop(0, 'rgba(50,48,46,0)'); o.addColorStop(1, 'rgba(50,48,46,.2)'); g.fillStyle = o; g.fillRect(0, 0, W, H);
  grano(g, W, H, 26000, ['#ffffff', '#8e959a'], .05, .6, 1.2);
  return tex(c, { rep: false });
}
/* hoja de planta: degradado de la base a la punta, nervio central y nervaduras (el tono lo pone cada instancia) */
function texHojaPlanta(tipo) {
  const k = 'hojaP' + tipo; if (TC[k]) return TC[k];
  const W = 128, H = 256, [c, g] = lienzo(W, H);
  const gr = g.createLinearGradient(0, H, 0, 0); gr.addColorStop(0, '#9aa890'); gr.addColorStop(.5, '#e2ecd8'); gr.addColorStop(1, '#f4faea'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (tipo === 'chica') {   // sansevieria: bandas transversales y borde amarillo
    for (let y = 0; y < H; y += en(6, 14)) { g.fillStyle = `rgba(30,50,20,${en(.15, .35)})`; g.beginPath(); g.ellipse(W / 2, y, W * .4, en(1.5, 3.5), 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(250,236,120,.95)'; g.fillRect(0, 0, W * .12, H); g.fillRect(W * .88, 0, W * .12, H);
  } else {
    g.strokeStyle = 'rgba(250,255,230,.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 0); g.stroke();
    g.strokeStyle = 'rgba(250,255,230,.35)'; g.lineWidth = 1.3; for (let y = H * .9; y > 10; y -= 16) for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(W / 2, y); g.quadraticCurveTo(W / 2 + sx * W * .2, y - 8, W / 2 + sx * W * .48, y - 26); g.stroke(); }
  }
  grano(g, W, H, 1400, ['#ffffff', '#6a7a5a'], .2, .6, 1.4);
  return TC[k] = tex(c, { rep: false });
}
/* fibra del tapete (relieve) */
function texFibra() {
  const N = 256, [c, g] = lienzo(N, N); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); grano(g, N, N, 26000, ['#ffffff', '#000000', '#a0a0a0', '#505050'], .45, .6, 1.5);
  return tex(c, { m: .25, color: false });
}

/* ---------- piezas ---------- */
function torno(perfil, m, seg = 24) { const g = new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), seg); const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; return me; }
function en3(me, x, y, z, rx = 0, ry = 0, rz = 0) { me.position.set(x, y, z); me.rotation.set(rx, ry, rz); return me; }
const M = {};   // materiales de la sala (se arman una vez)
function materiales() {
  const P = texPiso();
  M.piso = MOVIL ? mat({ map: P.map, bumpMap: P.bump, bumpScale: 1, roughnessMap: P.rough, roughness: 1 })
    : new THREE.MeshPhysicalMaterial({ map: P.map, bumpMap: P.bump, bumpScale: 1, roughnessMap: P.rough, roughness: 1.1, clearcoat: .32, clearcoatRoughness: .28, envMapIntensity: .9 });
  pisoSinRepetir(M.piso);
  M.muro = mat({ map: texMuro(), color: 0xffffff, roughness: .93 });
  M.muroB = mat({ map: texMuro(), color: 0xe9ece8, roughness: .93 });
  M.remate = mat({ color: 0x57514b, roughness: .62 });
  M.losa = mat({ map: texLosa(), roughness: .95 });
  M.zocalo = mat({ color: 0xf1eee8, roughness: .38 });
  M.alu = mat({ color: 0x2c3033, roughness: .35, metalness: .6 });
  M.aluClaro = mat({ color: 0xc3c6c9, roughness: .3, metalness: .85 });
  M.acero = mat({ color: 0x1f2225, roughness: .45, metalness: .55 });
  M.cromo = mat({ color: 0xdfe2e5, roughness: .15, metalness: 1 });
  M.plast = mat({ color: 0x1a1c1e, roughness: .55 });
  M.tela = mat({ map: texTela(), color: 0x3a434a, roughness: .95 });
  M.telaSillon = mat({ map: texTela(), color: 0xb7a58c, roughness: .95 });
  M.malla = mat({ map: texMalla(), roughness: .75 });
  M.blanco = mat({ color: 0xf4f3ef, roughness: .5 });
  M.lacado = mat({ color: 0xe9e5dc, roughness: .35 });
  M.roble = mat({ map: texPiso().map, color: 0xf2e6d8, roughness: .55 });
  M.ceramica = mat({ color: 0xe8e4dc, roughness: .3 });
  M.ceramicaOsc = mat({ color: 0x3d4448, roughness: .4 });
  M.tierra = mat({ color: 0x3b2a1e, roughness: 1 });
  M.tallo = mat({ color: 0x5c6b34, roughness: .8 });
  M.tronco = mat({ color: 0x6b5340, roughness: .9 });
  M.papel = mat({ color: 0xf7f5ef, roughness: .9 });
  M.cortina = mat({ color: 0xe9e2d4, roughness: 1, side: THREE.DoubleSide });
  M.vidrio = new THREE.MeshPhysicalMaterial({ color: 0xe4eef2, map: texReflejo(), roughness: .04, metalness: 0, transparent: true, opacity: .2, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide });
  M.nogal = new THREE.MeshPhysicalMaterial({ map: texNogal(), roughness: .42, clearcoat: .55, clearcoatRoughness: .3 });
}

/* el piso no se repite: cada hilada de tablas toma una hilada al azar de la textura y la corre a lo largo, y encima va una variación
   de tono muy amplia (como la luz y el desgaste de un piso real). Así no aparece el patrón cada 4,8 m. */
function pisoSinRepetir(m) {
  const fn = `vec2 uvPiso(vec2 uv){ float f = floor(uv.y * 24.); float a = fract(sin(f * 91.345 + 7.13) * 47453.21), b = fract(sin(f * 37.17 + 1.7) * 24634.63);
      return vec2(uv.x + a * 3., (floor(b * 24.) + fract(uv.y * 24.)) / 24.); }
    vec4 texP(sampler2D t, vec2 uv){ return textureGrad(t, uvPiso(uv), dFdx(uv), dFdy(uv)); }
    float tonoHilada(vec2 uv){ float f = floor(uv.y * 24.); return .95 + .1 * fract(sin(f * 12.9898 + 4.1) * 43758.5453); }`;
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + fn)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texP(map, vMapUv);
        float mac = 1. + .055 * sin(vMapUv.x * 1.3 + vMapUv.y * .7) * sin(vMapUv.y * 1.9 - vMapUv.x * .5) + .03 * sin(vMapUv.x * 3.1 - vMapUv.y * 2.3);
        sampledDiffuseColor.rgb *= tonoHilada(vMapUv) * mac; diffuseColor *= sampledDiffuseColor;
      #endif`)
      .replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment.replace('texture2D( roughnessMap, vRoughnessMapUv )', 'texP( roughnessMap, vRoughnessMapUv )'))
      .replace('#include <bumpmap_pars_fragment>', THREE.ShaderChunk.bumpmap_pars_fragment.replaceAll('texture2D( bumpMap, vBumpMapUv', 'texP( bumpMap, vBumpMapUv'));
  };
  m.customProgramCacheKey = () => 'pisoSinRepetir';
}
/* silla ergonómica: asiento tapizado, respaldo de malla con lumbar, brazos, pistón y base de cinco aspas con rodachinas.
   Frente de la silla hacia +z local (allí mira quien se sienta). */
function silla(g, x, z, r) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = r;
  s.add(caja(.5, .075, .48, M.tela, 0, .47, .015, { r: .035 }));
  s.add(caja(.42, .035, .38, M.plast, 0, .418, .01));
  const resp = new THREE.Group(); resp.position.set(0, .56, -.24); resp.rotation.x = -.12; s.add(resp);
  resp.add(caja(.46, .5, .03, M.plast, 0, .26, -.012, { r: .02 }));
  resp.add(caja(.42, .45, .02, M.malla, 0, .26, .008));
  resp.add(caja(.36, .07, .035, M.plast, 0, .12, .012, { r: .015 }));
  s.add(caja(.07, .2, .05, M.plast, 0, .48, -.24));
  for (const sx of [-1, 1]) { s.add(caja(.03, .2, .05, M.plast, sx * .265, .56, -.03)); s.add(caja(.075, .03, .26, M.plast, sx * .265, .67, -.01, { r: .013 })); }
  s.add(cil(.026, .026, .26, M.cromo, 0, .26, 0, 12)); s.add(cil(.042, .036, .07, M.plast, 0, .37, 0, 12)); s.add(cil(.05, .05, .05, M.aluClaro, 0, .1, 0, 14));
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 + .3, dx = Math.sin(a), dz = Math.cos(a);
    const asp = caja(.045, .032, .29, M.aluClaro, dx * .16, .08, dz * .16); asp.rotation.y = a; s.add(asp);
    const ru = cil(.024, .024, .03, M.plast, dx * .3, .026, dz * .3, 10); ru.rotation.set(0, a, Math.PI / 2); s.add(ru); }
  g.add(s);
}
/* portátil abierto; quien lo usa queda hacia +z local */
function portatil(x, z, r, pantalla) {
  const g = new THREE.Group(); g.position.set(x, .785, z); g.rotation.y = r;
  g.add(caja(.34, .016, .24, M.aluClaro, 0, .008, 0, { r: .006 }));
  const tec = new THREE.Mesh(new THREE.PlaneGeometry(.31, .2), mat({ map: texTeclado(), roughness: .5 })); en3(tec, 0, .0165, .005, -Math.PI / 2); tec.receiveShadow = true; g.add(tec);
  const tapa = new THREE.Group(); tapa.position.set(0, .016, -.118); tapa.rotation.x = -.28; g.add(tapa);
  tapa.add(caja(.34, .23, .008, M.aluClaro, 0, .115, -.004, { r: .005 }));
  tapa.add(caja(.33, .22, .002, mat({ color: 0x0c0d0e, roughness: .2 }), 0, .115, .001));
  const t = texPortatil(pantalla); const pan = new THREE.Mesh(new THREE.PlaneGeometry(.305, .19), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .55, roughness: .25 }));
  pan.position.set(0, .118, .0025); tapa.add(pan);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
/* taza de café con plato */
function taza(g, x, z, col = M.ceramica) {
  const t = torno([[0, 0], [.03, 0], [.038, .01], [.042, .085], [.039, .085], [.035, .012], [0, .012]], col, 20); en3(t, x, .788, z); g.add(t);
  const asa = new THREE.Mesh(new THREE.TorusGeometry(.022, .006, 6, 12, Math.PI), col); en3(asa, x + .045, .833, z, 0, 0, -Math.PI / 2); g.add(asa);
  const cafe = new THREE.Mesh(new THREE.CircleGeometry(.036, 16), mat({ color: 0x2b170c, roughness: .15 })); en3(cafe, x, .862, z, -Math.PI / 2); g.add(cafe);
  g.add(torno([[0, 0], [.07, 0], [.075, .008], [0, .008]], col, 20)); g.children[g.children.length - 1].position.set(x, .785, z);
}
/* planta en matera: hojas instanciadas (pocas llamadas de dibujo) */
function hojaGeo(L, w, curva) {
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(w, L * .2, w * .9, L * .75, 0, L); sh.bezierCurveTo(-w * .9, L * .75, -w, L * .2, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 6), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) / L; uv.setXY(i, x / (2 * w) + .5, y); p.setZ(i, -curva * y * y * L + Math.abs(x) * .35); }
  g.computeVertexNormals(); return g;
}
function planta(s, est, x, z, tipo) {
  const hojaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: texHojaPlanta(tipo === 'chica' ? 'chica' : 'ancha'), roughness: .5, side: THREE.DoubleSide, emissive: 0x16240c, emissiveIntensity: .6 });
  const d = new THREE.Object3D(), col = new THREE.Color(), lista = [];
  if (tipo === 'monstera') {
    est.add(en3(torno([[0, 0], [.2, 0], [.25, .05], [.27, .42], [.25, .42], [.23, .06], [0, .06]], M.ceramicaOsc, 28), x, 0, z));
    est.add(en3(new THREE.Mesh(new THREE.CircleGeometry(.245, 20), M.tierra), x, .39, z, -Math.PI / 2));
    const n = MOVIL ? 9 : 14;
    for (let i = 0; i < n; i++) { const a = i * 2.4, h = en(.75, 1.35), rr = en(.12, .32), tx = x + Math.sin(a) * rr, tz = z + Math.cos(a) * rr;
      const tallo = cil(.008, .012, h - .35, M.tallo, (x + tx) / 2, .35 + (h - .35) / 2, (z + tz) / 2, 5); tallo.rotation.set(Math.cos(a) * rr / h * 1.6, 0, -Math.sin(a) * rr / h * 1.6); est.add(tallo);
      lista.push({ p: [tx, h, tz], rx: en(.9, 1.4), ry: a, s: en(.8, 1.15) }); }
    var geo = hojaGeo(.42, .26, .25), tono = [0x3f6b2c, 0x2e5a22, 0x4d7d34];
  } else if (tipo === 'ficus') {
    est.add(en3(torno([[0, 0], [.18, 0], [.22, .5], [.205, .5], [.17, .04], [0, .04]], M.ceramica, 28), x, 0, z));
    est.add(en3(new THREE.Mesh(new THREE.CircleGeometry(.2, 20), M.tierra), x, .46, z, -Math.PI / 2));
    est.add(cil(.025, .035, 1.2, M.tronco, x, 1.05, z, 8)); est.add(en3(cil(.012, .018, .5, M.tronco, 0, 0, 0, 6), x + .1, 1.35, z, 0, 0, -.6)); est.add(en3(cil(.012, .018, .45, M.tronco, 0, 0, 0, 6), x - .08, 1.5, z + .05, .5, 0, .5));
    const n = MOVIL ? 90 : 170;
    for (let i = 0; i < n; i++) { const u = az() * Math.PI * 2, v = Math.acos(en(-.7, 1)), r = en(.15, .42); lista.push({ p: [x + Math.sin(v) * Math.cos(u) * r, 1.62 + Math.cos(v) * r * 1.15, z + Math.sin(v) * Math.sin(u) * r], rx: en(.6, 1.6), ry: az() * 7, s: en(.8, 1.2) }); }
    var geo = hojaGeo(.12, .055, .15), tono = [0x2f5a24, 0x3d6e2c, 0x4f7f36, 0x2a4f20];
  } else {   // planta pequeña (sansevieria)
    est.add(en3(torno([[0, 0], [.13, 0], [.15, .28], [.14, .28], [.12, .03], [0, .03]], M.ceramicaOsc, 24), x, 0, z));
    est.add(en3(new THREE.Mesh(new THREE.CircleGeometry(.135, 16), M.tierra), x, .26, z, -Math.PI / 2));
    for (let i = 0; i < 26; i++) { const a = az() * 7, rr = en(0, .08); lista.push({ p: [x + Math.sin(a) * rr, .26, z + Math.cos(a) * rr], rx: en(.04, .42) * (.4 + rr * 8), ry: a, s: en(.65, 1.25) }); }
    var geo = hojaGeo(.6, .045, .08), tono = [0x3d6b2a, 0x56803a, 0x2f5422];
  }
  const im = new THREE.InstancedMesh(geo, hojaMat, lista.length);
  lista.forEach((h, i) => { d.position.set(...h.p); d.rotation.set(h.rx, h.ry, 0, 'YXZ'); d.scale.setScalar(h.s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, col.setHex(tono[(az() * tono.length) | 0]).offsetHSL(en(-.02, .02), en(-.06, .04), en(-.05, .05))); });
  im.castShadow = true; im.receiveShadow = true; s.add(im); return im;
}

/* sombras de contacto: manchas suaves bajo cada mueble (lo que la oclusión de pantalla no alcanza a marcar) */
function manchas(s, lista, opacidad) {
  const m = new THREE.MeshBasicMaterial({ map: texSombra(), color: 0x000000, transparent: true, opacity: opacidad, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, lista.length), d = new THREE.Object3D();
  lista.forEach(([x, z, sx, sz, y = .003, r = 0], i) => { d.position.set(x, y, z); d.rotation.set(0, r, 0); d.scale.set(sx, 1, sz); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  im.userData.sinAO = true; im.renderOrder = 1; s.add(im); return im;
}
/* oclusión en el encuentro de muros y piso: franjas con degradado (el lado oscuro va contra el muro) */
function franja(s, w, h, x, y, z, rot, opacidad) {
  const g = new THREE.PlaneGeometry(w, h); rot(g);
  const me = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: texDegradado(), color: 0x000000, transparent: true, opacity: opacidad, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  me.position.set(x, y, z); me.userData.sinAO = true; me.renderOrder = 1; s.add(me); return me;
}
/* haces de sol por los paños del ventanal: prismas del vidrio al piso, con brillo aditivo que se apaga al llegar al piso, y polvo en suspensión */
function hacesDeSol(s, dir, panos) {
  const pos = [], k = [], lat = [];
  for (const [x, y0, y1, z0, z1] of panos) {
    const A = [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]];
    const B = A.map(([X, Y, Z]) => { const t = (Y - .01) / -dir.y; return [X + dir.x * t, .01, Z + dir.z * t]; });
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const [p, kk, l] of [[A[i], 0, 0], [A[j], 0, 1], [B[j], 1, 1], [A[i], 0, 0], [B[j], 1, 1], [B[i], 1, 0]]) { pos.push(...p); k.push(kk); lat.push(l); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 1)); g.setAttribute('lat', new THREE.Float32BufferAttribute(lat, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(0xffd8a4) }, fuerza: { value: MOVIL ? .055 : .064 }, t: { value: 0 } },
    vertexShader: 'attribute float k; attribute float lat; varying float vK; varying float vL; varying vec3 vP; void main(){ vK=k; vL=lat; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    // cada cara es más densa en su centro y se desvanece hacia sus aristas: el haz se ve como volumen de aire, no como lámina
    fragmentShader: `uniform vec3 color; uniform float fuerza; uniform float t; varying float vK; varying float vL; varying vec3 vP;
      void main(){ float q = clamp(1. - vK, 0., 1.); float borde = pow(sin(3.14159 * clamp(vL, 0., 1.)), 1.6);
        float a = fuerza * 1.25 * borde * pow(q, 1.25) * (.9 + .1 * sin(vP.y * 3. + vP.z * 2. + t * .4)) * smoothstep(0., .06, vK + .02);
        gl_FragColor = vec4(color * 1.6, clamp(a, 0., 1.)); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const me = new THREE.Mesh(g, m); me.userData.sinAO = true; me.renderOrder = 2; s.add(me);
  // polvo que flota en la luz
  let polvo = null;
  if (!MOVIL) {
    const n = 700, pp = new Float32Array(n * 3), base = [];
    for (let i = 0; i < n; i++) { const [x, y0, y1, z0, z1] = panos[(az() * panos.length) | 0], y = en(y0, y1), t = en(.1, .9) * y / -dir.y; base.push([x + dir.x * t, y + dir.y * t, en(z0, z1) + dir.z * t, az() * 6]); }
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const cg = cv.getContext('2d'), gr = cg.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,240,210,1)'); gr.addColorStop(1, 'rgba(255,240,210,0)'); cg.fillStyle = gr; cg.fillRect(0, 0, 32, 32);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    polvo = new THREE.Points(pg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 1.6, sizeAttenuation: false, transparent: true, opacity: .34, depthWrite: false, blending: THREE.AdditiveBlending }));
    polvo.userData.base = base; s.add(polvo);
  }
  return { me, polvo };
}
/* la ciudad que se ve por el ventanal: una ciudad en 3D (calles con carriles y cebras, andenes, parques, edificios de ladrillo, concreto y
   vidrio con sus ventanas, tanques en las cubiertas, árboles, carros, cerros lejanos y cielo de la tarde) que se fotografía una sola vez
   con una cámara en perspectiva puesta en la ventana, 26 m arriba de la calle. Esa foto va en un plano detrás del vidrio: se ve con
   perspectiva y bruma reales y no cuesta nada por cuadro. */
function fotoCiudad(sol, ancho, alto) {
  const OX = -17, OZ = -30, B = 44, ALTO = 46, HZ = .0013;
  const esc = new THREE.Scene(), ojo = new THREE.Vector3(0, ALTO, 0);
  const uni = { sol: { value: sol.clone().negate() }, colSol: { value: new THREE.Color(0xffd9ac).multiplyScalar(1.25) }, cielo: { value: new THREE.Color(0xc4d2de).multiplyScalar(.55) },
    bruma: { value: new THREE.Color(0xdcd8cc) }, ojo: { value: ojo }, G: { value: 0 }, OFF: { value: new THREE.Vector2(OX, OZ) }, HZ: { value: HZ } };
  const vs = `varying vec3 vW; varying vec3 vN; varying vec3 vC;
    void main(){ vec4 p = vec4(position, 1.); vec3 n = normal; vC = vec3(1.);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vC = instanceColor;
      #endif
      vec4 w = modelMatrix * p; vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const fs = `uniform vec3 sol; uniform vec3 colSol; uniform vec3 cielo; uniform vec3 bruma; uniform vec3 ojo; uniform float G; uniform vec2 OFF; uniform float HZ;
    varying vec3 vW; varying vec3 vN; varying vec3 vC;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    void main(){
      vec3 n = normalize(vN); vec3 c = vC; float hy = vW.y - G; float brillo = 0.;
      #if TIPO < 2
        if (n.y < .5) {
          float u = abs(n.x) > .5 ? vW.z : vW.x;
          #if TIPO == 0
            float fy = fract(hy / 3.), fu = fract(u / 1.7); vec2 id = vec2(floor(hy / 3.), floor(u / 1.7));
            float ven = step(.3, fy) * step(fy, .8) * step(.16, fu) * step(fu, .84) * step(3.2, hy);
            float lit = step(.86, h21(id + floor(vW.xz * .07) * 7.));
            vec3 vid = mix(vec3(.05, .065, .08), vec3(.34, .4, .46), smoothstep(.3, .8, fy)); vid = mix(vid, vec3(1., .72, .4) * .8, lit); brillo = lit * ven * .5;
            c *= .86 + .28 * ruido(vec2(u, hy) * vec2(.8, 2.4));
            c = mix(c, vec3(.5, .48, .45), step(fy, .07) * step(3., hy));
            c = mix(c * .6, c, smoothstep(.8, .86, fy) + step(fy, .3));
            c = mix(c, vid, ven);
            if (hy < 3.2) c = mix(c, vec3(.03, .035, .04), step(.1, fu) * step(fu, .9) * step(.25, hy) * step(hy, 2.6));
          #else
            float fy = fract(hy / 3.6), fu = fract(u / 1.5); vec2 id = vec2(floor(hy / 3.6), floor(u / 1.5));
            vec3 vid = mix(vec3(.10, .16, .21), vec3(.5, .58, .64), .35 + .5 * h21(id) * smoothstep(0., 1., fy)) * vC;
            c = mix(vec3(.12, .13, .14), vid, step(.04, fu) * step(.06, fy)); brillo = .3 * step(.93, h21(id * 1.7));
          #endif
        } else { c = vec3(.42, .41, .39) * (.85 + .3 * ruido(vW.xz * 1.3)); }
      #elif TIPO == 2
        vec2 q = mod(vW.xz - OFF, 44.); bool cx = q.x < 12., cz = q.y < 12.;
        float r = ruido(vW.xz * 2.) * .5 + ruido(vW.xz * .3) * .5;
        if (cx || cz) {
          c = vec3(.06, .062, .066) * (.85 + .3 * r);
          if (cx && !cz) { if (abs(q.x - 6.) < .12 && fract(vW.z / 6.) < .5) c = vec3(.6, .58, .5); if (abs(q.x - .6) < .1 || abs(q.x - 11.4) < .1) c = vec3(.45); if (q.y > 41. && fract(q.x / 1.2) < .55 && q.x > 1. && q.x < 11.) c = vec3(.62); }
          if (cz && !cx) { if (abs(q.y - 6.) < .12 && fract(vW.x / 6.) < .5) c = vec3(.6, .58, .5); if (abs(q.y - .6) < .1 || abs(q.y - 11.4) < .1) c = vec3(.45); if (q.x > 41. && fract(q.y / 1.2) < .55 && q.y > 1. && q.y < 11.) c = vec3(.62); }
        } else if (q.x < 14.5 || q.y < 14.5 || q.x > 41.5 || q.y > 41.5) {
          c = vec3(.38, .36, .33) * (.9 + .2 * r); if ((q.x > 12. && q.x < 12.25) || (q.y > 12. && q.y < 12.25)) c = vec3(.52, .51, .48);
        } else c = vec3(.2, .19, .17) * (.85 + .3 * r);
      #elif TIPO == 3
        c *= .62 + .7 * ruido(vW.xz * 2.4 + vW.y * 3.1);
      #endif
      float dif = max(dot(n, sol), 0.);
      #if TIPO == 3
        dif = dif * .8 + .2;
      #endif
      vec3 col = c * (cielo * (.75 + .35 * n.y) + colSol * dif) + c * brillo;
      #if TIPO < 2
        col *= mix(.5, 1., clamp(hy / 6., 0., 1.));
      #endif
      float d = length(vW - ojo); col = mix(col, bruma, (1. - exp(-d * HZ)) * .72);
      gl_FragColor = vec4(col, 1.);
    }`;
  const material = tipo => new THREE.ShaderMaterial({ uniforms: uni, vertexShader: vs, fragmentShader: fs, defines: { TIPO: tipo } });
  const agregar = (geo, m, lista) => { if (!lista.length) return; const im = new THREE.InstancedMesh(geo, m, lista.length), d = new THREE.Object3D(), cc = new THREE.Color();
    lista.forEach(([x, y, z, sx, sy, sz, r, col], i) => { d.position.set(x, y, z); d.rotation.set(0, r, 0); d.scale.set(sx, sy, sz); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, cc.set(col)); });
    im.frustumCulled = false; esc.add(im); };
  // cielo de la tarde: azul arriba, dorado y blanquecino en el horizonte, resplandor hacia el sol
  esc.add(new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { sol: uni.sol },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 sol; varying vec3 vD; void main(){ float h = clamp(vD.y, 0., 1.);
      vec3 c = mix(vec3(.93, .8, .62), vec3(.42, .6, .82), pow(h, .45)); float s = max(dot(normalize(vD), normalize(sol)), 0.);
      c += vec3(1., .78, .5) * (pow(s, 6.) * .45 + pow(s, 60.) * 1.2); gl_FragColor = vec4(c, 1.); }` })));
  // suelo, cerros lejanos
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), material(2)); suelo.position.set(-2400, 0, 0); esc.add(suelo);
  const cerro = [], ang = 64; for (let i = 0; i <= ang; i++) { const a = -1.2 + 2.4 * i / ang, h = 90 + 70 * Math.sin(i * .37) + 40 * Math.sin(i * 1.13) + 18 * Math.sin(i * 2.9), x = -Math.cos(a) * 2400, z = Math.sin(a) * 2400; cerro.push(x, 0, z, x, h, z); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cerro, 3)); const idx = []; for (let i = 0; i < ang; i++) idx.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3); cg.setIndex(idx); cg.computeVertexNormals();
  const cm = material(3); cm.side = THREE.DoubleSide; const cerros = new THREE.InstancedMesh(cg, cm, 1); cerros.setMatrixAt(0, new THREE.Matrix4()); cerros.setColorAt(0, new THREE.Color('#56705c')); cerros.frustumCulled = false; esc.add(cerros);
  // manzanas de 44 m: lotes de 3 x 3 (más torres hacia el centro), parques con árboles, árboles en los andenes y carros
  const caja1 = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), edif = [], vidrio = [], tanques = [], parques = [], arboles = [], troncos = [], carros = [], cabinas = [];
  const ladrillos = ['#a85b3c', '#b66a4a', '#94503a', '#a2614a', '#c9c1b4', '#d9d1c2', '#9c9a95', '#b47a5c', '#a5583a'], verdes = ['#3f6a2c', '#4e7a34', '#5d8a3c', '#355c26', '#6f8f44'];
  const arbol = (x, z, k = 1) => { const h = en(2.6, 4.2) * k, r = en(1.6, 2.6) * k; arboles.push([x, h, z, r, r * en(.8, 1), r, az() * 7, verdes[(az() * verdes.length) | 0]]); troncos.push([x, 0, z, .14, h, .14, 0, '#4a3a2c']); };
  const nb = MOVIL ? 10 : 18;
  for (let bi = -1; bi >= -nb; bi--) for (let bj = -nb; bj <= nb; bj++) {
    const X0 = OX + B * bi + 14.5, Z0 = OZ + B * bj + 14.5, L = 27, lejos = -bi;
    if (Math.abs(Z0 + L / 2) > lejos * 44 * 1.25 + 60) continue;   // fuera del campo de visión
    const cerca = lejos < 6;
    if (az() < .1) { parques.push([X0 + L / 2, .03, Z0 + L / 2, L, .06, L, 0, '#4d6e30']); if (cerca) for (let k = 0; k < 22; k++) arbol(X0 + en(1.5, L - 1.5), Z0 + en(1.5, L - 1.5), en(.9, 1.3)); continue; }
    const torre = lejos < 5 ? 0 : .015 + .22 * Math.exp(-Math.pow((bi + 9) / 2.5, 2) - Math.pow((bj + 1) / 3, 2));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const w = en(7, 8.6), d = en(7, 8.6), cx = X0 + 4.5 + i * 9, cz = Z0 + 4.5 + j * 9;
      if (az() < torre) { const p = Math.round(en(10, 24)); vidrio.push([cx, 0, cz, w, p * 3.6, d, 0, ['#9fb6c6', '#b9c6cc', '#8fa7b4', '#c8c4b8'][(az() * 4) | 0]]); continue; }
      const h = Math.round(en(2, lejos < 4 ? 6 : 11)) * 3 + .6; edif.push([cx, 0, cz, w, h, d, 0, ladrillos[(az() * ladrillos.length) | 0]]);
      if (cerca) for (let k = 0; k < (az() * 3 | 0) + 1; k++) tanques.push([cx + en(-w, w) * .3, h, cz + en(-d, d) * .3, en(.8, 2), en(.8, 1.8), en(.8, 2), 0, ['#d8d8d4', '#8a8c8e', '#5e6062'][(az() * 3) | 0]]);
    }
    if (cerca) {
      for (let t = 2; t < 42; t += en(6, 9)) { arbol(OX + B * bi + 13.2, OZ + B * bj + t, .8); arbol(OX + B * bi + t, OZ + B * bj + 13.2, .8); }
      for (let k = 0; k < 4; k++) { const carril = az() < .5 ? 3.2 : 8.8, cal = en(14, 40), col = ['#e8e8e6', '#1d1f22', '#9a1f1a', '#3a5a8a', '#b8bcc0', '#d8c060'][(az() * 6) | 0];
        const [x, z, r] = az() < .5 ? [OX + B * bi + carril, OZ + B * bj + cal, 0] : [OX + B * bi + cal, OZ + B * bj + carril, Math.PI / 2];
        carros.push([x, 0, z, 1.8, .8, 4.3, r, col]); cabinas.push([x, .8, z, 1.6, .55, 2.2, r, '#1a2026']); }
    }
  }
  agregar(caja1, material(0), edif); agregar(caja1, material(1), vidrio); agregar(caja1, material(0), tanques); agregar(caja1, material(3), parques);
  agregar(new THREE.IcosahedronGeometry(1, 1), material(3), arboles); agregar(new THREE.CylinderGeometry(.6, 1, 1, 6).translate(0, .5, 0), material(3), troncos);
  agregar(caja1, material(3), carros); agregar(caja1, material(3), cabinas);
  // la foto: cámara en la ventana, mirando al occidente y apenas hacia abajo
  const pc = new THREE.PerspectiveCamera(44, ancho / alto, .5, 6000); pc.position.copy(ojo); pc.rotation.set(0, Math.PI / 2, 0, 'YXZ'); pc.rotateX(-.16); pc.updateMatrixWorld();
  const px = MOVIL ? 1024 : 2048, rt = new THREE.WebGLRenderTarget(px, Math.round(px * alto / ancho), { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const antes = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(esc, pc); renderer.setRenderTarget(antes);
  esc.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return rt.texture;
}
/* planos con la foto de la ciudad detrás del vidrio: uno para cada lado desde donde la cámara puede mirar el ventanal (así nunca asoman
   por fuera del edificio); se muestra el que corresponde a la vista. */
function ciudadPorVentana(s, V, sol) {
  const d = 1.2, z0 = V.z0 - d - .25, z1 = V.z1 + d + .25, y0 = V.y0 - d - .25, y1 = V.y1 - d + .25, ancho = z1 - z0, alto = y1 - y0;
  const t = fotoCiudad(sol, ancho, alto), m = new THREE.MeshBasicMaterial({ map: t, color: 0xb4b4b4, fog: false });
  const parte = (za, zb) => { const g = new THREE.PlaneGeometry(zb - za, alto), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, ((z1 - zb) + uv.getX(i) * (zb - za)) / ancho);
    const me = new THREE.Mesh(g, m); en3(me, V.x - d, (y0 + y1) / 2, (za + zb) / 2, 0, Math.PI / 2); me.userData.sinAO = true; s.add(me); return me; };
  const sur = parte(z0, V.z1 - d + .25), norte = parte(V.z0 + d - .25, z1);   // sur: cámara al sur (+z); norte: cámara al norte
  const dir = new THREE.Vector3();
  CADA_CUADRO.push(() => { if (estadoMotor.activa !== 'oficina') return; cam.getWorldDirection(dir); sur.visible = dir.x < 0 && dir.z < 0; norte.visible = dir.x < 0 && dir.z >= 0; });
}
/* luz ambiente propia de la sala (reflejos y rebote): un cuarto cálido con el ventanal brillante al occidente y luz del techo */
function entornoSala() {
  const e = new THREE.Scene(), b = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k * .8), side: THREE.BackSide });
  const cuarto = new THREE.Mesh(new THREE.BoxGeometry(10, 3, 8), [b(0xa69f96, .95), b(0x8f8a84, .9), b(0xb5b0a8, 1.05), b(0x7a6150, .7), b(0xa6a29c, .95), b(0xa6a29c, .85)]); e.add(cuarto);
  const ven = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdfeaf2).multiplyScalar(5) })); ven.position.set(-4.95, .3, 0); ven.rotation.y = Math.PI / 2; e.add(ven);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(3, .3), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2b8).multiplyScalar(4) })); techo.position.set(0, 1.45, 0); techo.rotation.x = Math.PI / 2; e.add(techo);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(e, .04).texture; pm.dispose(); return t;
}

/* ---------- la torre y la ciudad alrededor ----------
   La sala es el último piso de una torre de ladrillo de 7 pisos. Abajo está la ciudad de verdad, en 3D: calles con carriles, cebras y
   sardineles, andenes con árboles, parqueaderos, parques, edificios con ventanas, cubiertas con antepecho, tanques y aires, carros.
   Todo con un sombreado propio: sol de la tarde con sombras de cada edificio y árbol (se marchan sobre un mapa de alturas),
   oclusión en los encuentros, cielo y bruma por distancia. */
const CALLE = -.34 - 7 * 3.22;                         // nivel de la calle (y)
const SOLX = new THREE.Vector3(-.5, .78, .38).normalize();
const TORRE = { x0: -4.5, x1: 4.3, z0: -3.6, z1: 3.4 };
const SALA = { v0: -2.3, v1: 2.7, ys: .8, yh: 2.4 };      // vano del ventanal de la sala (z) y su antepecho y dintel (y)
const HM = { n: MOVIL ? 512 : 1024, L: 256, max: 64 };    // mapa de alturas: 256 m de lado
let UNI = null;
function uniCiudad() {
  if (UNI) return UNI;
  return UNI = { solX: { value: SOLX }, colSol: { value: new THREE.Color(1.0, .85, .66).multiplyScalar(1.55) }, colCielo: { value: new THREE.Color(.5, .6, .74).multiplyScalar(.5) },
    colBruma: { value: new THREE.Color(0xb9c2c4) }, camDir: { value: new THREE.Vector3(-1, -1, -1).normalize() }, camPos: { value: new THREE.Vector3() },
    hMap: { value: null }, G: { value: CALLE }, OFF: { value: new THREE.Vector2(-22, -20) }, ladrillo: { value: null }, ladrilloN: { value: null } };
}
const GLSL_COMUN = `uniform vec3 solX; uniform vec3 colSol; uniform vec3 colCielo; uniform vec3 colBruma; uniform vec3 camDir; uniform vec3 camPos; uniform sampler2D hMap; uniform float G; uniform vec2 OFF;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float alturaEn(vec2 xz){ vec2 uv = (xz + ${HM.L / 2}.) / ${HM.L}.; if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return 0.; return texture2D(hMap, uv).r * ${HM.max}.; }
  // sombra del sol: avanza hacia el sol sobre el mapa de alturas; borde suave según la distancia (penumbra)
  float sombraSol(vec3 p){ float s = 1., t = .25;
    for (int i = 0; i < ${MOVIL ? 14 : 34}; i++){ vec3 q = p + solX * t; float h = G + alturaEn(q.xz); s = min(s, smoothstep(-.02, .015 * t + .04, q.y - h)); if (s < .01 || q.y > G + ${HM.max}.) break; t = t * 1.15 + .1; }
    return s; }
  // oclusión del suelo junto a lo alto (edificios, árboles, sardineles)
  float oclusion(vec3 p){ float o = 0.; for (int i = 0; i < 6; i++){ float a = float(i) * 1.047 + .4; vec2 d = vec2(cos(a), sin(a));
      o += clamp((G + alturaEn(p.xz + d * 1.1) - p.y) / 2.5, 0., 1.) * .6 + clamp((G + alturaEn(p.xz + d * 2.8) - p.y) / 6., 0., 1.) * .4; } return 1. - o / 6. * .75; }
  vec3 cieloEn(vec3 r, float sem){ float e = clamp(r.y, -1., 1.); vec3 c = mix(vec3(.96, .84, .68), vec3(.42, .6, .86), pow(clamp(e, 0., 1.), .55));
    vec2 nu = r.xz / max(r.y, .08) * 1.6 + sem * 7.; float cl = smoothstep(.45, .85, ruido(nu) * .65 + ruido(nu * 2.7) * .35); c = mix(c, vec3(1., .96, .9), cl * .55);
    c += vec3(1., .78, .5) * pow(max(dot(r, solX), 0.), 24.) * .8;
    float az = atan(r.z, r.x); float sk = .05 + .1 * step(.55, h21(vec2(floor(az * 9. + sem * 3.), 2.))) + .06 * ruido(vec2(az * 30., sem));
    if (e < sk) c = mix(vec3(.2, .21, .23), vec3(.32, .33, .34), step(.5, fract(az * 120.)) * step(.5, fract(e * 60.)));
    return c; }
  vec3 luz(vec3 alb, vec3 n, vec3 p, float ao){ float dif = max(dot(n, solX), 0.); float sh = dif > 0. ? sombraSol(p + n * .6 + vec3(0., .05, 0.)) : 0.;
    return alb * (colCielo * (.68 + .32 * n.y) * ao + colSol * dif * sh); }
  vec3 bruma(vec3 col, vec3 p){ float d = dot(p - camPos, camDir) - 300.; float f = (1. - exp(-max(d - 22., 0.) * .012)) * .7;
    f = max(f, .1 * (1. - smoothstep(0., 9., p.y - G)) * smoothstep(0., 40., d)); return mix(col, colBruma, f); }`;

/* ladrillo de la torre (2 m x 1,2 m): color y relieve (mapa de normales) */
function texLadrillo() {
  if (TC.ladr) return TC.ladr;
  const ppm = 256, W = 2 * ppm, H = Math.round(1.2 * ppm), [c, g] = lienzo(W, H), [ch, gh] = lienzo(W, H);
  g.fillStyle = '#b3a89c'; g.fillRect(0, 0, W, H); gh.fillStyle = '#000'; gh.fillRect(0, 0, W, H);
  const lh = H / 16, lw = W / 8, j = ppm * .011;
  for (let f = 0; f < 16; f++) for (let x = (f % 2) * -lw / 2; x < W; x += lw) {
    const y = f * lh, t = en(-1, 1), osc = az() < .08, q = az() < .06;
    const r = 158 + t * 16 + (q ? 16 : 0) - (osc ? 34 : 0), gg = 86 + t * 10 - (osc ? 22 : 0), b = 60 + t * 8 - (osc ? 12 : 0);
    const gr = g.createLinearGradient(0, y, 0, y + lh); gr.addColorStop(0, `rgb(${r + 8 | 0},${gg + 6 | 0},${b + 5 | 0})`); gr.addColorStop(1, `rgb(${r - 8 | 0},${gg - 5 | 0},${b - 4 | 0})`);
    g.fillStyle = gr; g.fillRect(x + j, y + j, lw - j, lh - j);
    for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(${az() < .5 ? '60,28,16' : '230,190,160'},${en(.08, .22)})`; g.fillRect(x + j + az() * (lw - 3 * j), y + j + az() * (lh - 3 * j), en(1, 4), en(1, 3)); }
    // relieve: cara de la pieza a 1 con canto redondeado; mortero hundido
    for (let k = 0; k < 4; k++) { const v = Math.round(255 * (.55 + k * .15)); gh.fillStyle = `rgb(${v},${v},${v})`; gh.fillRect(x + j + k, y + j + k, lw - j - 2 * k, lh - j - 2 * k); }
  }
  grano(g, W, H, 22000, ['#6e3a26', '#c69070', '#5a3020', '#e0c4ac'], .16, .6, 1.4);
  grano(gh, W, H, 9000, ['#000000', '#ffffff'], .08, .6, 1.6);
  // normales desde la altura
  const hd = gh.getImageData(0, 0, W, H).data, nc = document.createElement('canvas'); nc.width = W; nc.height = H; const ng = nc.getContext('2d'), nd = ng.createImageData(W, H);
  const hh = (x, y) => hd[(((y + H) % H) * W + ((x + W) % W)) * 4] / 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (hh(x + 1, y) - hh(x - 1, y)) * 2.2, dy = (hh(x, y + 1) - hh(x, y - 1)) * 2.2, l = Math.hypot(dx, dy, 1), i = (y * W + x) * 4;
    nd.data[i] = (-dx / l * .5 + .5) * 255; nd.data[i + 1] = (dy / l * .5 + .5) * 255; nd.data[i + 2] = (1 / l * .5 + .5) * 255; nd.data[i + 3] = 255; }
  ng.putImageData(nd, 0, 0);
  const tc = tex(c), tn = tex(nc, { color: false }); for (const t of [tc, tn]) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
  return TC.ladr = [tc, tn];
}

/* la torre: muros con ventanas de verdad (vano con fondo, marco, vidrio retrasado), alféizares y placas que sobresalen, local comercial con
   vitrina y marquesina en el primer piso. Atributo dat: tipo (0 ladrillo, 1 vano, 2 vidrio, 3 concreto, 4 metal oscuro, 5 vitrina), u, v, azar. */
function torre(s) {
  const P = [], Nn = [], U = [], D = [], I = [];
  const q4 = (pts, n, uvs, tipo, locs, sem) => { const k = P.length / 3; pts.forEach((p, i) => { P.push(...p); Nn.push(...n); U.push(...uvs[i]); D.push(tipo, locs[i][0], locs[i][1], sem); }); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const L0 = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const caras = [   // p0 (abajo a la izquierda, visto desde afuera), tangente, normal, largo
    [TORRE.x0, TORRE.z1, [1, 0], [0, 1], TORRE.x1 - TORRE.x0], [TORRE.x1, TORRE.z1, [0, -1], [1, 0], TORRE.z1 - TORRE.z0],
    [TORRE.x1, TORRE.z0, [-1, 0], [0, -1], TORRE.x1 - TORRE.x0], [TORRE.x0, TORRE.z0, [0, 1], [-1, 0], TORRE.z1 - TORRE.z0]];
  const PISO = 3.22, NP = 7;
  caras.forEach(([x0, z0, t, n, L], ic) => {
    const pt = (u, y, d) => [x0 + t[0] * u + n[0] * d, y, z0 + t[1] * u + n[1] * d], N3 = [n[0], 0, n[1]], T3 = [t[0], 0, t[1]];
    const rect = (u0, u1, y0, y1, d, tipo, sem = 0, nn = N3) => q4([pt(u0, y0, d), pt(u1, y0, d), pt(u1, y1, d), pt(u0, y1, d)], nn, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], tipo, L0, sem);
    // caja que sobresale de la fachada (alféizar, placa, marquesina): frente, cara de arriba, de abajo y puntas
    const saliente = (u0, u1, y0, y1, dp, tipo) => {
      rect(u0, u1, y0, y1, dp, tipo);
      q4([pt(u0, y1, dp), pt(u1, y1, dp), pt(u1, y1, 0), pt(u0, y1, 0)], [0, 1, 0], [[u0, 0], [u1, 0], [u1, dp], [u0, dp]], tipo, L0, 0);
      q4([pt(u0, y0, 0), pt(u1, y0, 0), pt(u1, y0, dp), pt(u0, y0, dp)], [0, -1, 0], [[u0, 0], [u1, 0], [u1, dp], [u0, dp]], tipo, L0, 0);
      q4([pt(u0, y0, 0), pt(u0, y0, dp), pt(u0, y1, dp), pt(u0, y1, 0)], T3.map(v => -v), [[0, y0], [dp, y0], [dp, y1], [0, y1]], tipo, L0, 0);
      q4([pt(u1, y0, dp), pt(u1, y0, 0), pt(u1, y1, 0), pt(u1, y1, dp)], T3, [[0, y0], [dp, y0], [dp, y1], [0, y1]], tipo, L0, 0); };
    // vano: cuatro caras hacia adentro y el vidrio al fondo
    const vano = (u0, u1, y0, y1, r, tipoV, sem) => {
      q4([pt(u0, y0, 0), pt(u0, y0, -r), pt(u0, y1, -r), pt(u0, y1, 0)], T3, [[u0, y0], [u0 - r, y0], [u0 - r, y1], [u0, y1]], 1, [[0, 0], [1, 0], [1, 1], [0, 1]], sem);
      q4([pt(u1, y0, -r), pt(u1, y0, 0), pt(u1, y1, 0), pt(u1, y1, -r)], T3.map(v => -v), [[u1 + r, y0], [u1, y0], [u1, y1], [u1 + r, y1]], 1, [[1, 0], [0, 0], [0, 1], [1, 1]], sem);
      q4([pt(u0, y1, 0), pt(u0, y1, -r), pt(u1, y1, -r), pt(u1, y1, 0)], [0, -1, 0], [[u0, y1], [u0, y1 + r], [u1, y1 + r], [u1, y1]], 1, [[0, 0], [1, 0], [1, 1], [0, 1]], sem);
      q4([pt(u0, y0, -r), pt(u0, y0, 0), pt(u1, y0, 0), pt(u1, y0, -r)], [0, 1, 0], [[u0, y0 - r], [u0, y0], [u1, y0], [u1, y0 - r]], 1, [[1, 0], [0, 0], [0, 1], [1, 1]], sem);
      q4([pt(u0, y0, -r), pt(u1, y0, -r), pt(u1, y1, -r), pt(u0, y1, -r)], N3, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], tipoV, L0, sem); };
    for (let p = 0; p < NP; p++) {
      const yf = CALLE + p * PISO, yb = yf + PISO - .32, local = p === 0;
      const vw = local ? 2.1 : 1.5, paso = local ? 2.9 : 2.4, nv = Math.max(1, Math.floor((L - .5) / paso)), m0 = (L - nv * paso) / 2;
      const wy0 = yf + (local ? .3 : .92), wy1 = yf + (local ? 2.75 : 2.62);
      rect(0, L, yf, wy0, 0, local ? 3 : 0); rect(0, L, wy1, yb, 0, 0);
      let u = 0;
      for (let i = 0; i < nv; i++) { const c = m0 + paso / 2 + i * paso, u0 = c - vw / 2, u1 = c + vw / 2, sem = h21js(ic * 97 + p * 13 + i);
        rect(u, u0, wy0, wy1, 0, local ? 3 : 0); u = u1;
        vano(u0, u1, wy0, wy1, local ? .22 : .16, local ? 5 : 2, sem);
        if (!local) saliente(u0 - .09, u1 + .09, wy0 - .06, wy0, .07, 3); }
      rect(u, L, wy0, wy1, 0, local ? 3 : 0);
      // placa de entrepiso: sobresale 3 cm con su goterón
      saliente(-.03, L + .03, yb, yb + .32, .035, 3);
      if (local) saliente(-.03, L + .03, wy1 + .1, wy1 + .22, 1.1, 4);   // marquesina del local
    }
    // la sala: su placa en las cuatro caras y, en los muros que quedan en pie (norte y occidental), el ladrillo por fuera hasta el remate
    const yS = CALLE + NP * PISO; saliente(-.03, L + .03, yS, yS + .32, .035, 3);
    if (ic === 2) rect(0, L, yS + .32, 2.9, .004, 0);
    if (ic === 3) { const a0 = SALA.v0 - TORRE.z0, a1 = SALA.v1 - TORRE.z0;
      rect(0, L, yS + .32, SALA.ys, .004, 0); rect(0, a0, SALA.ys, SALA.yh, .004, 0); rect(a1, L, SALA.ys, SALA.yh, .004, 0); rect(0, L, SALA.yh, 2.9, .004, 0);
      saliente(a0 - .06, a1 + .06, SALA.ys - .05, SALA.ys, .05, 3); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('dat', new THREE.Float32BufferAttribute(D, 4)); g.setIndex(I);
  const [lc, ln] = texLadrillo(), uni = uniCiudad(); uni.ladrillo.value = lc; uni.ladrilloN.value = ln;
  const m = new THREE.ShaderMaterial({ uniforms: uni, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 dat; varying vec3 vW; varying vec3 vN; varying vec2 vU; varying vec4 vD;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; vU = uv; vD = dat; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GLSL_COMUN + `uniform sampler2D ladrillo; uniform sampler2D ladrilloN; varying vec3 vW; varying vec3 vN; varying vec2 vU; varying vec4 vD;
      void main(){ vec3 n = normalize(vN); int tipo = int(vD.x + .5); vec3 t = normalize(cross(vec3(0., 1., 0.), n) + vec3(1e-4)); vec3 alb; float ao = 1.; float hy = vW.y - G;
        float fp = mod(hy, 3.22);
        if (tipo == 0) {
          // ladrillo: cada franja de 1,2 m toma un tramo distinto de la textura (sin repetición a la vista)
          vec2 uv = vU / vec2(2., 1.2); float fr = floor(uv.y); uv.x += floor(h21(vec2(fr, 3.)) * 8.) * .125;
          vec2 dx = dFdx(vU / vec2(2., 1.2)), dy = dFdy(vU / vec2(2., 1.2));
          alb = textureGrad(ladrillo, uv, dx, dy).rgb; vec3 tn = textureGrad(ladrilloN, uv, dx, dy).xyz * 2. - 1.;
          n = normalize(n * tn.z + t * tn.x * .8 + vec3(0., 1., 0.) * tn.y * .8);
          alb *= .88 + .2 * ruido(vU * vec2(.35, .5)) ; alb *= 1. - .1 * smoothstep(.55, .9, ruido(vec2(vU.x * 3., vU.y * .12)));   // manchas de lluvia
          ao *= 1. - .35 * smoothstep(2.4, 2.9, fp) * step(fp, 2.9) - .3 * (1. - smoothstep(0., .25, fp));   // bajo la placa y sobre ella
          ao *= 1. - .3 * (1. - smoothstep(0., 1.2, hy));
        } else if (tipo == 1) {
          alb = vec3(.62, .58, .53) * (.9 + .15 * ruido(vU * 9.)); ao = mix(1., .45, vD.y);
        } else if (tipo == 3 || tipo == 4) {
          alb = tipo == 3 ? vec3(.56, .55, .52) * (.88 + .2 * ruido(vU * vec2(1.5, 6.))) : vec3(.12, .13, .14);
          if (n.y < -.5) ao = .45;
        } else {
          // vidrio: marco de aluminio, interior (cortina, persiana o luz) y el reflejo del cielo con nubes, distinto en cada ventana
          vec2 lc = vD.yz; float sem = vD.w; bool vit = tipo == 5;
          vec2 tam = vit ? vec2(2.1, 2.45) : vec2(1.5, 1.7); vec2 m = lc * tam; float bd = min(min(m.x, tam.x - m.x), min(m.y, tam.y - m.y));
          float mull = vit ? min(abs(m.x - tam.x / 3.), abs(m.x - tam.x * 2. / 3.)) : abs(m.x - tam.x * .5);
          float trav = vit ? abs(m.y - 2.05) : 99.;
          if (bd < .045 || mull < .022 || trav < .025) { alb = vec3(.18, .19, .2); if (bd < .045 && m.y > tam.y - .045) alb += .12; }
          else {
            vec3 inter; float r = h21(vec2(sem * 91., 7.));
            if (vit) inter = mix(vec3(.55, .42, .28), vec3(.95, .82, .62), .5 + .5 * ruido(m * 2. + sem * 10.)) * (.6 + .4 * step(.3, m.y));
            else {
              inter = vec3(.05, .055, .06) + vec3(.06, .05, .04) * smoothstep(.2, 1.7, m.y);
              if (r < .22) inter = vec3(.95, .74, .46) * (.35 + .25 * smoothstep(1.7, .2, m.y));
              else if (r < .45) { float cx = h21(vec2(sem, 3.)) < .5 ? m.x : tam.x - m.x; if (cx < tam.x * .4) inter = vec3(.78, .74, .66) * (.85 + .15 * sin(m.x * 40.)); }
              else if (r < .62) { if (m.y > tam.y * (1. - .3 - .4 * h21(vec2(sem, 5.)))) inter = vec3(.72, .7, .66) * (.8 + .2 * step(.5, fract(m.y * 30.))); }
            }
            vec3 nn = normalize(n + t * (h21(vec2(sem, 1.)) - .5) * .25 + vec3(0., 1., 0.) * (h21(vec2(sem, 2.)) - .5) * .2);
            vec3 rf = reflect(camDir, nn); float fr = .22 + .7 * pow(1. - max(dot(-camDir, nn), 0.), 4.);
            vec3 refl = cieloEn(rf, sem) * (vit ? .6 : 1.);
            float som = 1. - .55 * smoothstep(tam.y - .5, tam.y, m.y);   // sombra del dintel
            vec3 col = mix(inter * (vit ? 1.2 : 1.), refl, vit ? fr * .6 : fr) * som;
            gl_FragColor = vec4(bruma(col, vW), 1.); return;
          }
        }
        vec3 col = luz(alb, n, vW, ao);
        gl_FragColor = vec4(bruma(col, vW), 1.); }` });
  const me = new THREE.Mesh(g, m); me.userData.sinAO = true; me.frustumCulled = false; s.add(me);
  return me;
}
/* copa de árbol: varios racimos grumosos fundidos (no una esfera lisa), base aplanada */
let COPA = null;
function copa() {
  if (COPA) return COPA;
  const gs = [];
  for (const [x, y, z, r] of [[0, 0, 0, .78], [.42, .18, .1, .55], [-.38, .12, -.2, .58], [.05, .34, -.4, .5], [-.1, .4, .38, .5], [.2, -.15, -.42, .45]]) {
    let g = new THREE.IcosahedronGeometry(r, 2); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = BufferGeometryUtils.mergeVertices(g); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), k = 1 + .14 * Math.sin(vx * 9 + vz * 5) * Math.sin(vy * 8 - vx * 4) + .08 * Math.sin(vz * 17 + vy * 13);
      p.setXYZ(i, x + vx * k, y + Math.max(vy * k, -r * .55), z + vz * k); }
    g.computeVertexNormals(); gs.push(g); }
  return COPA = BufferGeometryUtils.mergeGeometries(gs);
}
function h21js(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

/* la ciudad alrededor: manzanas de 44 m (calles de 12 m), lotes de 9 m, alturas que crecen lejos de la torre (así nada tapa la sala) */
function ciudadAlrededor(s) {
  const uni = uniCiudad(), B = 44, OX = -22, OZ = -20, R = MOVIL ? 2 : 3;
  const edif = [], vidrio = [], equipos = [], arboles = [], troncos = [], carros = [], cabinas = [];
  const [hc, hg] = lienzo(HM.n, HM.n), k = HM.n / HM.L, X = x => (x + HM.L / 2) * k, Z = z => (z + HM.L / 2) * k;
  hg.fillStyle = '#000'; hg.fillRect(0, 0, HM.n, HM.n); hg.globalCompositeOperation = 'lighten';
  const alto = (x0, z0, w, d, h) => { const v = Math.min(255, Math.round(h / HM.max * 255)); hg.fillStyle = `rgb(${v},0,0)`; hg.fillRect(X(x0), Z(z0), w * k, d * k); };
  const disco = (x, z, r, h) => { const v = Math.min(255, Math.round(h / HM.max * 255)); hg.fillStyle = `rgb(${v},0,0)`; hg.beginPath(); hg.arc(X(x), Z(z), r * k, 0, 7); hg.fill(); };
  alto(TORRE.x0, TORRE.z0, TORRE.x1 - TORRE.x0, TORRE.z1 - TORRE.z0, 2.9 - CALLE);
  const verdes = ['#3f6a2c', '#4e7a34', '#5d8a3c', '#355c26', '#6f8f44', '#57703a'];
  const fach = ['#a85b3c', '#b66a4a', '#94503a', '#a2614a', '#d6cfc2', '#e2dccf', '#a9a7a2', '#b47a5c', '#c8b9a0', '#8d8a86'];
  const arbol = (x, z, kk = 1) => { const h = en(3.2, 5) * kk, r = en(1.6, 2.5) * kk; arboles.push([x, CALLE + h, z, r, r * en(.85, 1.05), r, az() * 7, verdes[(az() * verdes.length) | 0]]); troncos.push([x, CALLE, z, .16, h, .16, 0, '#4a3a2c']); disco(x, z, r * .85, h + r * .7); };
  const maxH = (x, z) => { const d = Math.hypot(x, z); return d < 50 ? 12.9 : d < 80 ? 22 : 48; };
  for (let bi = -R; bi <= R; bi++) for (let bj = -R; bj <= R; bj++) {
    const X0 = OX + B * bi, Z0 = OZ + B * bj, lx = X0 + 14.5, lz = Z0 + 14.5, L = 27, propia = bi === 0 && bj === 0;
    // árboles en los andenes y carros en las calles de esta manzana
    for (let t = 16; t < 41; t += en(6.5, 8.5)) { arbol(X0 + 13.3, Z0 + t, .85); arbol(X0 + t, Z0 + 13.3, .85); if (az() < .7) arbol(X0 + 42.7, Z0 + t, .85); }
    for (let kk = 0; kk < 5; kk++) { const carril = az() < .5 ? 3.4 : 8.6, cal = en(15, 41), col = ['#e8e8e6', '#1d1f22', '#9a1f1a', '#3a5a8a', '#b8bcc0', '#d8c060', '#5a5e62', '#f2f2f0'][(az() * 8) | 0];
      const [x, z, r] = az() < .5 ? [X0 + carril, Z0 + cal, 0] : [X0 + cal, Z0 + carril, Math.PI / 2];
      const [w, l] = r ? [4.3, 1.8] : [1.8, 4.3];
      carros.push([x, CALLE, z, 1.8, .78, 4.3, r, col]); cabinas.push([x, CALLE + .76, z + (r ? 0 : .15), 1.62, .56, 2.2, r, '#20262c']); alto(x - w / 2, z - l / 2, w, l, 1.4); }
    if (!propia && az() < .12 && Math.hypot(lx + 13, lz + 13) > 30) {   // parque
      for (let kk = 0; kk < 26; kk++) arbol(lx + en(1.5, L - 1.5), lz + en(1.5, L - 1.5), en(.9, 1.35)); continue; }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const w = en(7.2, 8.7), d = en(7.2, 8.7), cx = lx + 4.5 + i * 9, cz = lz + 4.5 + j * 9;
      if (propia && cx + w / 2 > -12 && cx - w / 2 < 12 && cz + d / 2 > -11 && cz - d / 2 < 11) continue;   // la plazoleta de la torre
      if (!propia && az() < .08) continue;                                                                // lote de parqueadero
      const hmax = maxH(cx, cz);
      if (hmax > 50 && az() < .3) { const h = Math.round(en(9, 17)) * 3.6; vidrio.push([cx, CALLE, cz, w, h, d, 0, ['#9fb6c6', '#b9c6cc', '#8fa7b4', '#c8c4b8'][(az() * 4) | 0]]); alto(cx - w / 2, cz - d / 2, w, d, h); continue; }
      const h = Math.min(propia ? 9.9 : hmax, Math.round(en(2, Math.max(3, hmax / 3))) * 3 + .9);
      edif.push([cx, CALLE, cz, w, h, d, 0, fach[(az() * fach.length) | 0]]); alto(cx - w / 2, cz - d / 2, w, d, h);
      for (let e = 0; e < (az() * 3 | 0) + 1; e++) { const ew = en(.8, 2.2), ed = en(.8, 2), eh = en(.7, 1.8), ex = cx + en(-1, 1) * (w / 2 - 1.4), ez = cz + en(-1, 1) * (d / 2 - 1.4);
        equipos.push([ex, CALLE + h, ez, ew, eh, ed, 0, ['#d8d8d4', '#8a8c8e', '#5e6062', '#c9c2b4'][(az() * 4) | 0]]); alto(ex - ew / 2, ez - ed / 2, ew, ed, h + eh); }
    }
    if (propia) for (const [x, z] of [[-8, 6], [-8, -6], [7, 6.5], [7.5, -6], [0, 7.5], [-1, -7.5]]) arbol(x + en(-.5, .5), z + en(-.5, .5), 1.1);
  }
  // mapa de alturas
  const hmt = new THREE.CanvasTexture(hc); hmt.flipY = false; hmt.minFilter = hmt.magFilter = THREE.LinearFilter; hmt.generateMipmaps = false; uni.hMap.value = hmt;
  const vs = `varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec3 vL; varying vec3 vS; varying vec2 vCen;
    void main(){ vec4 p = vec4(position, 1.); vec3 n = normal; vC = vec3(1.); vS = vec3(1.); vCen = vec2(0.);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n; vCen = floor(instanceMatrix[3].xz * 2. + .5); vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      #endif
      #ifdef USE_INSTANCING_COLOR
        vC = instanceColor;
      #endif
      vL = position * vS; vec4 w = modelMatrix * p; vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const fs = GLSL_COMUN + `uniform sampler2D ladrillo; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec3 vL; varying vec3 vS; varying vec2 vCen;
    void main(){
      vec3 n = normalize(vN); vec3 c = vC; float hy = vW.y - G; float ao = 1.; vec3 emi = vec3(0.);
      #if TIPO < 2
        vec2 cen = vCen; float hb = h21(cen * .5 + .17);
        if (n.y < .5) {
          float u = abs(n.x) > .5 ? vW.z : vW.x;
          #if TIPO == 0
            float per = 1.6 + .5 * hb, fy = fract(hy / 3.), fu = fract(u / per); vec2 id = vec2(floor(hy / 3.), floor(u / per));
            float ven = step(.32, fy) * step(fy, .8) * step(.16, fu) * step(fu, .84) * step(3.2, hy);
            float r = h21(id + cen * .37);
            vec3 nj = normalize(n + vec3(h21(id + 3.1) - .5, h21(id + 5.7) - .5, h21(id + 8.3) - .5) * .3);
            vec3 vid = mix(vec3(.05, .055, .065), cieloEn(reflect(camDir, nj), r) * .85, .3 + .45 * h21(id + 1.9));
            vid = mix(vid, vec3(.82, .78, .7), step(.82, r) * step(.55, fy));   // cortina
            vid = mix(vid, vec3(1., .74, .42) * .8, step(.94, r));
            float bor = min(min(fu - .16, .84 - fu) * per, min(fy - .32, .8 - fy) * 3.);
            vid *= .55 + .45 * smoothstep(.0, .09, bor);                      // vano en sombra
            if (bor < .035) vid = vec3(.2, .21, .22);                          // marco
            c *= .86 + .24 * ruido(vec2(u, hy) * vec2(.7, 2.2));
            if (vC.r - vC.b > .15) { vec3 lt = textureGrad(ladrillo, vec2(u, hy) / vec2(2., 1.2), dFdx(vec2(u, hy) / vec2(2., 1.2)), dFdy(vec2(u, hy) / vec2(2., 1.2))).rgb; c *= mix(1., dot(lt, vec3(.33)) * 4.6, .65); }
            else c *= .94 + .06 * step(.5, fract(hy / .6));
            c = mix(c, vec3(.78, .76, .72), step(.29, fy) * step(fy, .32) * step(.13, fu) * step(fu, .87) * step(3.2, hy));   // alféizar
            c = mix(c, vec3(.62, .6, .56), step(fy, .08) * step(3., hy) * step(.5, hb));                     // placas a la vista
            c = mix(c, vid, ven); ao *= 1. - .3 * step(.79, fy) * step(fy, .86) * ven;
            if (hy < 3.4) { float loc = step(.08, fract(u / 3.)) * step(.25, hy) * step(hy, 2.8); c = mix(c * .8, mix(vec3(.08, .09, .1), vec3(.75, .6, .4), step(.6, h21(vec2(floor(u / 3.), hb)))), loc); }
          #else
            float fy = fract(hy / 3.6), fu = fract(u / 1.5); vec2 id = vec2(floor(hy / 3.6), floor(u / 1.5));
            vec3 vid = mix(vec3(.10, .16, .21), vec3(.5, .58, .64), .35 + .5 * h21(id) * smoothstep(0., 1., fy)) * vC;
            c = mix(vec3(.12, .13, .14), vid, step(.04, fu) * step(.06, fy));
            vec3 rf = reflect(camDir, n); c = mix(c, cieloEn(rf, hb), .35);
          #endif
          ao *= mix(.55, 1., clamp(hy / 5., 0., 1.));
        } else {
          // cubierta: antepecho con su remate, grava o manto y la sombra del antepecho hacia adentro
          float e = min(vS.x * .5 - abs(vL.x), vS.z * .5 - abs(vL.z));
          vec3 cub = hb < .4 ? vec3(.38, .37, .35) : hb < .7 ? vec3(.5, .5, .48) : vec3(.5, .32, .24);
          c = cub * (.9 + .16 * ruido(vW.xz * .45)) * (.95 + .05 * ruido(vW.xz * 6.));
          if (vS.y > 2.5) { if (e < .28) c = vec3(.62, .6, .57); else ao *= 1. - .5 * exp(-(e - .28) / .5); }
        }
      #elif TIPO == 2
        vec2 q = mod(vW.xz - OFF, 44.); bool cx = q.x < 12., cz = q.y < 12.;
        float r = ruido(vW.xz * 1.7) * .5 + ruido(vW.xz * .23) * .5;
        if (cx || cz) {
          c = vec3(.1, .102, .106) * (.82 + .3 * r) * (.92 + .16 * ruido(vW.xz * .12)); c *= .96 + .08 * ruido(vW.xz * 14.);
          if (cx && !cz) { float a = q.x;
            if (abs(a - 6.) < .1 && fract(vW.z / 6.) < .5) c = vec3(.78, .74, .62);
            if (abs(a - .55) < .08 || abs(a - 11.45) < .08) c = vec3(.66);
            if (((q.y > 12.4 && q.y < 15.2) || (q.y > 40.8 && q.y < 43.6)) && fract(a / 1.1) < .55 && a > .9 && a < 11.1) c = vec3(.8, .8, .78);
            if ((abs(q.y - 15.8) < .15 && a < 6.) || (abs(q.y - 40.2) < .15 && a > 6.)) c = vec3(.8); }
          if (cz && !cx) { float a = q.y;
            if (abs(a - 6.) < .1 && fract(vW.x / 6.) < .5) c = vec3(.78, .74, .62);
            if (abs(a - .55) < .08 || abs(a - 11.45) < .08) c = vec3(.66);
            if (((q.x > 12.4 && q.x < 15.2) || (q.x > 40.8 && q.x < 43.6)) && fract(a / 1.1) < .55 && a > .9 && a < 11.1) c = vec3(.8, .8, .78);
            if ((abs(q.x - 15.8) < .15 && a > 6.) || (abs(q.x - 40.2) < .15 && a < 6.)) c = vec3(.8); }
          c *= .85 + .15 * smoothstep(0., 1.5, min(min(q.x, 12. - q.x), min(q.y, 12. - q.y)) * 9.);
        } else if (q.x < 14.5 || q.y < 14.5 || q.x > 41.5 || q.y > 41.5) {
          float b = min(min(q.x - 12., 44. - q.x), min(q.y - 12., 44. - q.y));
          vec2 lo = fract(vW.xz / .6); c = vec3(.6, .58, .54) * (.9 + .14 * h21(floor(vW.xz / .6))) * (1. - .2 * step(min(lo.x, lo.y), .05));
          if (b < .25) c = vec3(.74, .72, .68); else if (b < .3) c *= .6;
        } else {
          vec2 lq = q - 14.5; vec2 lot = floor(lq / 9.); float hl = h21(lot + floor((vW.xz - OFF) / 44.) * 7.);
          bool plaza = abs(vW.x) < 12.5 && abs(vW.z) < 11.5;
          if (plaza) { vec2 lo = fract(vW.xz / 1.2); c = vec3(.68, .64, .58) * (.9 + .12 * h21(floor(vW.xz / 1.2))) * (1. - .22 * step(min(lo.x, lo.y), .04)); }
          else if (hl < .45) { c = vec3(.22, .31, .13) * (.75 + .45 * ruido(vW.xz * .7)) * (.95 + .08 * step(.5, fract(vW.x / 2.))); }
          else if (hl < .7) { c = vec3(.12, .122, .125) * (.85 + .3 * r); vec2 st = fract(lq / vec2(2.5, 9.)); if (st.x < .04 && st.y > .1 && st.y < .55) c = vec3(.75); }
          else { vec2 lo = fract(vW.xz / .5); c = vec3(.5, .47, .43) * (.88 + .16 * h21(floor(vW.xz / .5))) * (1. - .15 * step(min(lo.x, lo.y), .06)); }
        }
        ao = oclusion(vW);
      #elif TIPO == 3
        float hj = ruido(vW.xz * 3.1 + vW.y * 4.3) * .6 + ruido(vW.xz * 7.7 - vW.y * 6.1) * .4;
        n = normalize(n + vec3(hj - .5, 0., ruido(vW.zx * 5.3 + vW.y * 2.) - .5) * .9);
        c *= .5 + .85 * hj; ao = (.6 + .4 * clamp(n.y + .4, 0., 1.)) * (.55 + .45 * smoothstep(.25, .6, hj));
      #elif TIPO == 4
        if (n.y > .5) c = vec3(.12, .14, .16); else c *= .9;
      #elif TIPO == 5
        // equipos de cubierta: lámina con rejillas y la base en sombra
        if (n.y < .5) { c *= .8 + .2 * step(.5, fract((vW.y - G) * 9.)); ao = .6 + .4 * smoothstep(0., .4, vL.y); } else c *= .95;
      #endif
      vec3 col = luz(c, n, vW, ao) + emi;
      #if TIPO == 3
        col += c * colSol * .12 * max(dot(-n, solX), 0.);
      #endif
      gl_FragColor = vec4(bruma(col, vW), 1.);
    }`;
  const material = tipo => new THREE.ShaderMaterial({ uniforms: uni, vertexShader: vs, fragmentShader: fs, defines: { TIPO: tipo } });
  const agregar = (geo, m, lista) => { if (!lista.length) return; const im = new THREE.InstancedMesh(geo, m, lista.length), d = new THREE.Object3D(), cc = new THREE.Color();
    lista.forEach(([x, y, z, sx, sy, sz, r, col], i) => { d.position.set(x, y, z); d.rotation.set(0, r, 0); d.scale.set(sx, sy, sz); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, cc.set(col)); });
    im.frustumCulled = false; im.userData.sinAO = true; s.add(im); };
  const caja1 = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(HM.L * 2.4, HM.L * 2.4).rotateX(-Math.PI / 2), material(2)); suelo.position.y = CALLE; suelo.userData.sinAO = true; suelo.frustumCulled = false; s.add(suelo);
  agregar(caja1, material(0), edif); agregar(caja1, material(1), vidrio); agregar(caja1, material(5), equipos);
  agregar(copa(), material(3), arboles); agregar(new THREE.CylinderGeometry(.6, 1, 1, 6).translate(0, .5, 0), material(3), troncos);
  agregar(new THREE.BoxGeometry(1, 1, 1, 1, 1, 1).translate(0, .5, 0), material(4), carros); agregar(caja1, material(4), cabinas);
  const dir = new THREE.Vector3();
  CADA_CUADRO.push(() => { if (estadoMotor.activa !== 'oficina') return; cam.getWorldDirection(dir); uni.camDir.value.copy(dir); uni.camPos.value.copy(cam.position); });
}

export function oficina() {
  const E = ESC.oficina, s = E.s;
  sem = 4242; materiales();
  const W = 8.6, D = 6.8, H = 2.9, T = .2;
  const xO = -W / 2, zN = -D / 2;               // muro occidental y muro norte (los dos que quedan en pie en el corte)
  const est = new THREE.Group();                 // todo lo fijo: al final se funde por material

  /* ---- losa, piso, tapete ---- */
  est.add(caja(W + T, .32, D + T, M.losa, -T / 2, -.18, -T / 2, { sombra: false }));
  est.add(caja(W, .02, D, M.piso, 0, -.01, 0, { sombra: false }));
  // tapete con cuerpo (1,4 cm) y fibra en relieve
  const fib = texFibra(); fib.repeat.set(5.4 / .25, 3.3 / .25);
  est.add(caja(5.4, .02, 3.3, mat({ color: 0x5d5750, roughness: 1 }), .4, .01, .3, { r: .008, sombra: false }));
  const tap = plano(5.385, 3.285, mat({ map: texTapete(), bumpMap: fib, bumpScale: 4, roughness: 1 }), .4, .0205, .3); s.add(tap);

  /* ---- el edificio sigue hacia abajo (la sala es un piso de una torre de ladrillo) y el fondo con viñeta ---- */
  // fondo con viñeta: un plano lejano que siempre mira a la cámara (un fondo de textura dañaría la oclusión de pantalla)
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texFondo(), depthWrite: false, fog: false, toneMapped: false }));
  fondo.userData.sinAO = true; fondo.renderOrder = -10; fondo.frustumCulled = false; s.add(fondo);
  const vd = new THREE.Vector3();
  CADA_CUADRO.push(() => { if (estadoMotor.activa !== 'oficina') return; cam.getWorldDirection(vd); fondo.position.copy(cam.position).addScaledVector(vd, cam.far * .9); fondo.quaternion.copy(cam.quaternion); fondo.scale.set((cam.right - cam.left) * 1.02, (cam.top - cam.bottom) * 1.02, 1); });
  torre(s); ciudadAlrededor(s);

  /* ---- muros con zócalo, corte oscuro arriba y ventanal ---- */
  est.add(caja(W + T, H, T, M.muro, -T / 2, H / 2, zN - T / 2));
  const v0 = -2.3, v1 = 2.7, ys = .8, yh = 2.4;   // vano del ventanal (z) y antepecho/dintel (y)
  est.add(caja(T, H, v0 - zN, M.muroB, xO - T / 2, H / 2, (zN + v0) / 2));
  est.add(caja(T, H, D / 2 - v1, M.muroB, xO - T / 2, H / 2, (v1 + D / 2) / 2));
  est.add(caja(T, ys, v1 - v0, M.muroB, xO - T / 2, ys / 2, (v0 + v1) / 2));
  est.add(caja(T, H - yh, v1 - v0, M.muroB, xO - T / 2, (H + yh) / 2, (v0 + v1) / 2));
  // tapas del corte: pañete, bloque de arcilla con sus celdas y pañete (se ve el muro cortado como en un plano de arquitectura)
  // remate del corte: una pieza de concreto oscuro con bisel que sobresale 1,5 cm a cada lado (se lee como muro cortado, con volumen)
  const rem = M.remate, rT = T + .03;
  est.add(caja(W + T + .03, .06, rT, rem, -T / 2 + .0, H + .028, zN - T / 2, { r: .012 }));
  est.add(caja(rT, .06, D + T + .03, rem, xO - T / 2, H + .028, -T / 2, { r: .012 }));
  est.add(caja(.03, H + .36, rT, rem, W / 2 + .012, H / 2 - .16, zN - T / 2, { r: .008 }));
  est.add(caja(rT, H + .36, .03, rem, xO - T / 2, H / 2 - .16, D / 2 + .012, { r: .008 }));
  // zócalo de madera lacada (12 cm) con su canto biselado y una dilatación oscura arriba; cornisa de yeso bajo el corte
  for (const [w, d, x, z] of [[W, .02, 0, zN + .01], [.02, v0 - zN, xO + .01, (zN + v0) / 2], [.02, D / 2 - v1, xO + .01, (v1 + D / 2) / 2]]) {
    est.add(caja(w, .12, d, M.zocalo, x, .06, z, { r: .004 }));
    est.add(caja(w === .02 ? .004 : w, .006, w === .02 ? d : .004, mat({ color: 0x3a342e, roughness: .9 }), x + (w === .02 ? -.008 : 0), .123, z + (w === .02 ? 0 : -.008), { sombra: false })); }
  for (const [w, d, x, z] of [[W, .05, 0, zN + .025], [.05, D, xO + .025, 0]]) { est.add(caja(w, .07, d, M.blanco, x, H - .035, z)); est.add(caja(w === .05 ? .025 : w, .03, w === .05 ? d : .025, M.blanco, x + (w === .05 ? .035 : 0), H - .085, z + (w === .05 ? 0 : .035))); }
  // ventanal: marco de aluminio, montantes, travesaño, alféizar de piedra y persianas enrollables
  const xv = xO - T / 2;
  for (const y of [ys + .03, yh - .03, 2.0]) est.add(caja(.1, .06, v1 - v0, M.alu, xv, y, (v0 + v1) / 2));
  const paños = 4, pw = (v1 - v0) / paños;
  for (let i = 0; i <= paños; i++) est.add(caja(.1, yh - ys, .055, M.alu, xv, (ys + yh) / 2, v0 + i * pw));
  est.add(caja(.26, .035, v1 - v0 + .12, mat({ color: 0xdcd8d0, roughness: .3 }), xO + .03, ys + .015, (v0 + v1) / 2));
  const vid = new THREE.Mesh(new THREE.PlaneGeometry(v1 - v0, yh - ys), M.vidrio); en3(vid, xv, (ys + yh) / 2, (v0 + v1) / 2, 0, Math.PI / 2); vid.castShadow = false; vid.userData.sinAO = true; s.add(vid);
  est.add(caja(.1, .09, v1 - v0, M.blanco, xO + .06, yh - .02, (v0 + v1) / 2));
  for (const [i, baja] of [[0, .55], [2, .3], [3, .75]]) est.add(caja(.012, baja, pw - .04, M.cortina, xO + .08, yh - .07 - baja / 2, v0 + (i + .5) * pw));
  for (const [i, baja] of [[0, .55], [2, .3], [3, .75]]) est.add(caja(.025, .025, pw - .05, M.alu, xO + .08, yh - .07 - baja, v0 + (i + .5) * pw));

  /* ---- muro norte: biblioteca, tablero, cuadro, panel de listones con la pantalla, puerta ---- */
  // biblioteca
  const bx = -3.55, bw = 1.4, bd = .38, bz = zN + bd / 2;
  est.add(caja(bw, .04, bd, M.lacado, bx, 1.98, bz)); est.add(caja(bw, .08, bd, M.lacado, bx, .04, bz));
  for (const sx of [-1, 0, 1]) est.add(caja(.03, 2, bd, M.lacado, bx + sx * (bw / 2 - .015), 1, bz));
  est.add(caja(bw, 2, .015, M.roble, bx, 1, zN + .008));
  const repisas = [.45, .85, 1.25, 1.62]; for (const y of repisas) est.add(caja(bw - .04, .025, bd - .02, M.lacado, bx, y, bz));
  // AZ de colores y libros (instanciados)
  const libros = [], col = new THREE.Color(), d = new THREE.Object3D();
  for (const [k, y] of [[0, .08], [1, .465], [2, .865], [3, 1.265], [4, 1.635]]) { let xx = bx - bw / 2 + .05; const fin = bx + bw / 2 - .05;
    while (xx < fin - .03) { if (xx > bx - .02 && xx < bx + .02) { xx = bx + .03; continue; } const az_ = k % 2 === 0, w = az_ ? .07 : en(.025, .045), h = az_ ? en(.3, .32) : en(.2, .3); if (k === 2 && xx > bx + .2) break; if (xx + w > fin) break;
      libros.push({ x: xx + w / 2, y: y + h / 2, z: bz + .02, w, h, d: az_ ? .28 : en(.17, .24), c: az_ ? [0x2d5b1c, 0x1d4f7a, 0xc8302a, 0xe8b923, 0x2d5b1c][(az() * 5) | 0] : [0x7a3b2e, 0x2f4858, 0xd8cfb8, 0x4a5a3a, 0x8c6a3e, 0x23262a][(az() * 6) | 0], t: az() < .1 ? en(-.12, .12) : 0 }); xx += w + .004; } }
  const lib = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .6 }), libros.length);
  libros.forEach((l, i) => { d.position.set(l.x, l.y, l.z); d.rotation.set(0, 0, l.t); d.scale.set(l.w, l.h, l.d); d.updateMatrix(); lib.setMatrixAt(i, d.matrix); lib.setColorAt(i, col.setHex(l.c).offsetHSL(0, 0, en(-.04, .04))); });
  lib.castShadow = lib.receiveShadow = true; s.add(lib);
  // casco blanco, rollo de planos y caja de muestras en la biblioteca
  const casco = new THREE.Mesh(new THREE.SphereGeometry(.13, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat({ color: 0xf4f4f0, roughness: .35 })); en3(casco, bx + .35, .87, bz + .02); casco.scale.set(1, .85, 1.15); est.add(casco);
  est.add(en3(cil(.15, .15, .012, mat({ color: 0xf4f4f0, roughness: .35 }), 0, 0, 0, 20), bx + .35, .869, bz + .03));
  for (const [yy, zz] of [[1.298, -.06], [1.298, .01], [1.358, -.025]]) est.add(en3(cil(.035, .035, .5, M.papel, 0, 0, 0, 12), bx + .3, yy, bz + zz, 0, 0, Math.PI / 2));
  est.add(caja(.36, .2, .3, mat({ color: 0xb08c5e, roughness: .9 }), bx - .45, 1.733, bz));
  // tablero con el cronograma (marco de aluminio y bandeja con marcadores)
  const tbx = -1.35, tbw = 2.2, tbh = 1.1;
  const tab = new THREE.Mesh(new THREE.PlaneGeometry(tbw, tbh), mat({ map: texTablero(), roughness: .2 }));
  tab.position.set(tbx, 1.6, zN + .022); s.add(tab);
  est.add(caja(tbw + .05, tbh + .05, .02, M.aluClaro, tbx, 1.6, zN + .01));
  est.add(caja(tbw * .6, .025, .06, M.aluClaro, tbx, 1.6 - tbh / 2 - .03, zN + .04));
  for (let i = 0; i < 4; i++) est.add(en3(cil(.009, .009, .12, mat({ color: [0x1d1d1d, 0xc8302a, 0x1d4f7a, 0x2d5b1c][i], roughness: .4 }), 0, 0, 0, 8), tbx - .25 + i * .07, 1.6 - tbh / 2 - .008, zN + .045, 0, 0, Math.PI / 2));
  // cuadro con el render del proyecto
  const crx = .32; est.add(caja(.82, .64, .03, mat({ color: 0x1f1f1f, roughness: .5 }), crx, 1.6, zN + .016));
  const cuadro = new THREE.Mesh(new THREE.PlaneGeometry(.72, .54), mat({ map: texRender(), roughness: .25 })); cuadro.position.set(crx, 1.6, zN + .033); s.add(cuadro);
  // panel de listones de roble detrás de la pantalla
  const lx0 = .95, lx1 = 3.0; for (let x = lx0; x < lx1; x += .07) est.add(caja(.045, H - .12, .035, M.roble, x + .0225, (H - .12) / 2 + .06, zN + .0175));
  est.add(caja(lx1 - lx0, H - .12, .01, mat({ color: 0x1e1c1a, roughness: .9 }), (lx0 + lx1) / 2, (H - .12) / 2 + .06, zN + .004, { sombra: false }));
  // credenza de roble con patas metálicas
  const cx = 1.98, cw = 1.9, cd = .45, cz = zN + .035 + cd / 2;
  est.add(caja(cw, .5, cd, M.roble, cx, .43, cz, { r: .01 }));
  for (let i = 0; i < 4; i++) { est.add(caja(cw / 4 - .012, .46, .004, mat({ color: 0xe0d2bf, map: texPiso().map, roughness: .5 }), cx - cw * 3 / 8 + i * cw / 4, .43, cz + cd / 2 + .002)); est.add(caja(.012, .1, .015, M.acero, cx - cw * 3 / 8 + i * cw / 4 + (i % 2 ? -1 : 1) * .2, .45, cz + cd / 2 + .01)); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) est.add(caja(.025, .18, .025, M.acero, cx + sx * (cw / 2 - .08), .09, cz + sz * (cd / 2 - .06)));
  // pantalla de ventas
  OF.pantalla = texDinamica(1280, 720);
  const pant = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .956), new THREE.MeshStandardMaterial({ map: OF.pantalla.t, emissive: 0xffffff, emissiveMap: OF.pantalla.t, emissiveIntensity: .85, roughness: .55, envMapIntensity: .4 }));
  pant.position.set(cx, 1.6, zN + .072); s.add(pant);
  est.add(caja(1.73, .985, .035, mat({ color: 0x111214, roughness: .3, metalness: .4 }), cx, 1.6, zN + .052));
  pintarVentas(0);
  // sobre la credenza: cafetera, tazas, matera chica, libros
  est.add(caja(.22, .32, .3, mat({ color: 0x24272a, roughness: .35, metalness: .3 }), cx + .65, .84, cz - .02, { r: .02 }));
  est.add(caja(.16, .05, .02, M.cromo, cx + .65, .82, cz + .135));
  taza(est, cx + .4, cz + .05); est.children.slice(-4).forEach(o => o.position.y -= .105); taza(est, cx + .3, cz - .08); est.children.slice(-4).forEach(o => o.position.y -= .105);
  for (let i = 0; i < 3; i++) est.add(caja(.24, .035, .32, mat({ color: [0x2d5b1c, 0xe9e5dc, 0x1d4f7a][i], roughness: .6 }), cx - .55, .7 + .018 + i * .036, cz, { r: .004 }));
  const mat2 = planta(s, est, cx - .15, cz, 'chica'); mat2.position.y = .68; est.children.slice(-2).forEach(o => o.position.y += .68);
  // puerta de roble con marco y manija
  const px = 3.62; est.add(caja(1.04, 2.18, .045, M.roble, px, 1.09, zN + .023)); est.add(caja(1.14, .06, .06, M.blanco, px, 2.21, zN + .03));
  for (const sx of [-1, 1]) est.add(caja(.05, 2.24, .06, M.blanco, px + sx * .545, 1.12, zN + .03));
  est.add(caja(.14, .02, .03, M.cromo, px - .38, 1.02, zN + .07)); est.add(caja(.04, .07, .012, M.cromo, px - .42, 1.02, zN + .05));
  // reloj de pared sobre la puerta
  const rl = new THREE.Mesh(new THREE.CircleGeometry(.14, 32), mat({ map: texReloj(), roughness: .3 }));
  rl.position.set(px, 2.55, zN + .03); s.add(rl); est.add(en3(new THREE.Mesh(new THREE.TorusGeometry(.145, .012, 8, 32), M.acero), px, 2.55, zN + .03));

  /* ---- mesa de juntas: nogal con canto, patas de acero y caja de conexiones ---- */
  const mx = .4, mz = .3, mw = 4.2, md = 1.6;
  const tablero = caja(mw, .05, md, M.nogal, mx, .76, mz, { r: .018 }); s.add(tablero);
  for (const x of [-1.3, 2.1]) { est.add(caja(.08, .7, .08, M.acero, x, .375, mz - .48)); est.add(caja(.08, .7, .08, M.acero, x, .375, mz + .48)); est.add(caja(.1, .03, 1.2, M.acero, x, .015, mz)); est.add(caja(.08, .05, 1.1, M.acero, x, .71, mz)); }
  est.add(caja(3.3, .04, .08, M.acero, .4, .71, mz));
  est.add(caja(.3, .006, .12, M.acero, -1.15, .788, mz)); est.add(caja(.26, .002, .08, mat({ color: 0x3a3e42, roughness: .4 }), -1.15, .792, mz));

  // plano de implantación sobre la mesa (se redibuja con las decisiones)
  OF.planoTex = texDinamica(1024, 768); const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), mat({ map: OF.planoTex.t, roughness: .85 }));
  pl.rotation.x = -Math.PI / 2; pl.position.set(.4, .7865, .3); pl.receiveShadow = true; s.add(pl); OF.objetos.plano = pl;
  // escalímetro, lápiz y planos enrollados
  const esc = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .3, 3), mat({ color: 0xf2f2ee, roughness: .4 })); en3(esc, .95, .797, .72, 0, .4, Math.PI / 2); esc.castShadow = true; s.add(esc);
  est.add(en3(cil(.004, .004, .17, mat({ color: 0xe8b923, roughness: .5 }), 0, 0, 0, 6), -.2, .79, .75, 0, -.7, Math.PI / 2));
  for (let i = 0; i < 2; i++) est.add(en3(cil(.032, .032, .62, mat({ color: i ? 0xe9e6dc : 0xd8e3ea, roughness: .85 }), 0, 0, 0, 14), 2.05 + i * .02, .817, .96 + i * .07, 0, -.06, Math.PI / 2));

  // carpeta física del proyecto: tapa con rótulo y argollas; las hojas se apilan encima
  const carp = new THREE.Group(); carp.position.set(1.75, .785, .65); carp.rotation.y = -.08; s.add(carp); OF.carpeta = carp; OF.objetos.carpeta = carp;
  const verde = mat({ color: 0x2d5b1c, roughness: .55 });
  carp.add(caja(.33, .006, .42, verde, 0, .003, 0, { r: .002 }));
  carp.add(caja(.04, .045, .42, verde, -.165, .022, 0, { r: .004 }));
  const rot = new THREE.Mesh(new THREE.PlaneGeometry(.22, .3), mat({ map: texTexto('carpeta', 256, 340, '#f4f1e6', [{ t: 'ALTOS DEL PARQUE', s: 20, y: 60, c: '#2d5b1c', b: true }, { t: 'Gestión de RCD', s: 22, y: 110, c: '#333' }, { t: 'Carpeta del proyecto', s: 16, y: 150, c: '#777' }, { t: 'Residente ambiental', s: 16, y: 290, c: '#4f8a2c' }], { borde: '#2d5b1c' }), roughness: .85 }));
  en3(rot, .02, .0065, 0, -Math.PI / 2); carp.add(rot);
  for (const zz of [-.12, 0, .12]) carp.add(en3(new THREE.Mesh(new THREE.TorusGeometry(.022, .003, 6, 16, Math.PI), M.cromo), -.12, .006, zz, 0, Math.PI / 2, 0));
  carp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // computadores, libretas, celulares, tazas y agua
  OF.objetos.lapResidente = portatil(-.5, .92, 0, 'hoja'); s.add(OF.objetos.lapResidente);
  OF.objetos.lapCompras = portatil(1.4, -.32, Math.PI, 'gestores'); s.add(OF.objetos.lapCompras);
  const libreta = (x, z, r, c) => { est.add(en3(caja(.15, .012, .21, mat({ color: c, roughness: .7 }), 0, 0, 0, { r: .003 }), x, .791, z, 0, r)); const h = new THREE.Mesh(new THREE.PlaneGeometry(.13, .19), mat({ map: texHoja(), roughness: .9 })); en3(h, x, .7975, z, -Math.PI / 2, 0, r); s.add(h); };
  libreta(2.25, .3, -Math.PI / 2 + .1, 0x1d1d1d); libreta(.2, -.32, .15, 0x8c6a3e); libreta(.85, .98, -.2, 0x1d4f7a);
  est.add(en3(cil(.004, .004, .14, M.cromo, 0, 0, 0, 6), 2.3, .8, .45, 0, .3, Math.PI / 2));
  for (const [x, z, r] of [[-.15, 1.0, .3], [1.75, -.45, -.2]]) { est.add(en3(caja(.075, .008, .155, mat({ color: 0x16181a, roughness: .25 }), 0, 0, 0, { r: .006 }), x, .79, z, 0, r)); }
  taza(est, -.95, .55); taza(est, 1.05, 1.0); taza(est, 2.2, -.12, mat({ color: 0x2d5b1c, roughness: .35 }));
  const vasoM = new THREE.MeshPhysicalMaterial({ color: 0xeef6f8, roughness: .05, transparent: true, opacity: .3, depthWrite: false });
  for (const [x, z] of [[-.75, .7], [.25, -.05], [1.7, .05]]) { const v = torno([[0, 0], [.032, 0], [.036, .11], [.033, .11], [.029, .004], [0, .004]], vasoM, 18); en3(v, x, .785, z); v.castShadow = false; v.userData.sinAO = true; s.add(v);
    const ag = cil(.03, .028, .07, mat({ color: 0xbfd9e2, roughness: .05, transparent: true, opacity: .35 }), x, .825, z, 14); ag.castShadow = false; ag.userData.sinAO = true; s.add(ag); }
  const jarra = torno([[0, 0], [.06, 0], [.065, .02], [.06, .2], [.045, .24], [.04, .24], [.055, .2], [.058, .02], [0, .01]], vasoM, 22); en3(jarra, -1.5, .785, .55); jarra.userData.sinAO = true; jarra.castShadow = false; s.add(jarra);

  /* ---- sillas y personas: la directora en la cabecera, los demás a los lados ----
     La reunión es mitad mujeres y mitad hombres (sin contar al jugador, que se ve como escogió en el menú), con las funciones
     repartidas sin estereotipos: directora de obra e ingeniera de suelos; arquitecto y compras. */
  const puestos = { director: [2.85, .3, -Math.PI / 2], residente: [-.5, 1.45, Math.PI], arquitecto: [.6, 1.45, Math.PI], suelos: [.2, -.85, 0], compras: [1.4, -.85, 0] };
  const genero = { director: 'mujer', arquitecto: 'hombre', suelos: 'mujer', compras: 'hombre' };
  for (const [rol, [x, z, r]] of Object.entries(puestos)) {
    // la silla mira hacia la mesa (su frente es +z local)
    silla(est, x, z, r + en(-.06, .06));
    const p = persona(rol, { oficina: true, genero: genero[rol] }); p.poner(x, z, r); p.raiz.position.y = 0; p.anim = 'sentado';
    p.raiz.translateZ(-.12); p.x = p.raiz.position.x; p.z = p.raiz.position.z;   // al sentarse, la cadera va sobre la silla
    s.add(p.raiz); OF.personas[rol] = p;
  }
  // dos sillas libres en la cabecera opuesta y un costado
  silla(est, -2.1, .42, Math.PI / 2 + .38); silla(est, -1.25, -1.02, .3);

  /* ---- rincón de espera: dos sillones y mesa redonda ---- */
  const sillon = (x, z, r) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r;
    g.add(caja(.72, .16, .7, M.telaSillon, 0, .34, 0, { r: .05 })); g.add(caja(.72, .42, .14, M.telaSillon, 0, .6, -.3, { r: .05 }));
    for (const sx of [-1, 1]) g.add(caja(.12, .26, .66, M.telaSillon, sx * .36, .45, -.01, { r: .04 }));
    g.add(caja(.62, .07, .6, M.telaSillon, 0, .45, .02, { r: .03 }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = cil(.016, .012, .26, M.roble, sx * .3, .13, sz * .28, 8); p.rotation.set(sz * .12, 0, -sx * .12); g.add(p); }
    est.add(g); };
  sillon(2.35, 2.55, Math.PI * .85); sillon(3.65, 2.4, -Math.PI * .7);
  est.add(cil(.32, .32, .03, M.roble, 3.0, .45, 2.95, 32)); est.add(cil(.025, .025, .43, M.acero, 3.0, .22, 2.95, 10)); est.add(cil(.2, .22, .02, M.acero, 3.0, .01, 2.95, 24));
  est.add(caja(.2, .02, .28, mat({ color: 0xc8302a, roughness: .6 }), 3.0, .475, 2.95));

  /* ---- maqueta del proyecto en vitrina ---- */
  // contra el muro norte, justo debajo del cuadro con el render del proyecto (la vitrina queda por debajo del cuadro)
  const qx = crx, qz = zN + .33, BAJA = -.15;
  const mq = new THREE.Group(); mq.position.y = BAJA; est.add(mq);
  mq.add(caja(.75, .9, .55, M.lacado, qx, .45, qz));
  mq.add(caja(.7, .015, .5, mat({ color: 0x8ea36a, roughness: .9 }), qx, .908, qz));
  const maq = mat({ color: 0xf2efe8, roughness: .6 }), ven = mat({ color: 0x5f7f8f, roughness: .2, metalness: .3 });
  mq.add(caja(.36, .42, .2, maq, qx - .05, .915 + .21, qz - .05));
  for (let p = 1; p < 7; p++) mq.add(caja(.38, .006, .22, maq, qx - .05, .915 + p * .06, qz - .045));
  for (let p = 0; p < 7; p++) for (let k = 0; k < 4; k++) mq.add(caja(.05, .03, .005, ven, qx - .2 + k * .1, .945 + p * .06, qz + .051));
  // balcones en voladizo con baranda de vidrio, podio de locales, calle con andén, carros y arbolitos
  const baranda = mat({ color: 0x9fc0cc, roughness: .1, metalness: .2 });
  for (let p = 1; p < 7; p++) { mq.add(caja(.32, .005, .035, maq, qx - .05, .915 + p * .06 - .002, qz + .07)); mq.add(caja(.32, .016, .002, baranda, qx - .05, .915 + p * .06 + .006, qz + .087)); }
  mq.add(caja(.5, .045, .3, mat({ color: 0xd8d2c6, roughness: .6 }), qx - .03, .938, qz - .03)); for (let k = 0; k < 6; k++) mq.add(caja(.06, .028, .004, mat({ color: 0x2c3a40, roughness: .2 }), qx - .25 + k * .08, .935, qz + .121));
  mq.add(caja(.7, .003, .07, mat({ color: 0x45484b, roughness: .8 }), qx, .917, qz + .215)); mq.add(caja(.7, .005, .025, mat({ color: 0xcfcac0, roughness: .8 }), qx, .918, qz + .168));
  for (let k = 0; k < 2; k++) mq.add(caja(.045, .016, .022, mat({ color: [0xc8302a, 0xe8e8e6][k], roughness: .4 }), qx - .15 + k * .25, .926, qz + .2 + k * .025));
  for (let i = 0; i < 5; i++) { mq.add(cil(.003, .003, .03, M.tronco, qx - .3 + i * .12, .93, qz + .166, 5)); mq.add(en3(new THREE.Mesh(new THREE.IcosahedronGeometry(.022, 1), mat({ color: [0x5f8a44, 0x4e7a34, 0x6f9a4c][i % 3], roughness: .9 })), qx - .3 + i * .12, .962, qz + .166)); }
  for (let i = 0; i < 3; i++) mq.add(en3(new THREE.Mesh(new THREE.IcosahedronGeometry(.02, 1), mat({ color: 0x5f8a44, roughness: .9 })), qx + .24, .935, qz - .18 + i * .1));
  const vitrina = new THREE.Mesh(new THREE.BoxGeometry(.72, .5, .52), new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: texReflejo(), roughness: .02, transparent: true, opacity: .32, depthWrite: false, envMapIntensity: 2.2 }));
  en3(vitrina, qx, 1.165 + BAJA, qz); vitrina.userData.sinAO = true; s.add(vitrina);
  // aristas de la vitrina (perfil de aluminio) y tapa
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mq.add(caja(.014, .5, .014, M.aluClaro, qx + sx * .36, 1.165, qz + sz * .26));
  for (const y of [.917, 1.413]) { for (const sz of [-1, 1]) mq.add(caja(.734, .014, .014, M.aluClaro, qx, y, qz + sz * .26)); for (const sx of [-1, 1]) mq.add(caja(.014, .014, .534, M.aluClaro, qx + sx * .36, y, qz)); }
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(.4, .1), mat({ map: texTexto('placa', 256, 64, '#1f2322', [{ t: 'Altos del Parque · maqueta', s: 18, y: 32, c: '#e8e4da', b: true }]), roughness: .4 }));
  en3(placa, qx, .78 + BAJA, qz + .276); s.add(placa);

  /* ---- plantas ---- */
  planta(s, est, -3.85, 2.95, 'ficus');
  planta(s, est, -3.7, -2.45, 'monstera');
  planta(s, est, 4.0, 1.3, 'chica');

  /* ---- la luz de la lámpara del techo (el techo no se ve en el corte) ---- */
  const lyl = 2.6;

  /* ---- sombras de contacto y oclusión en las esquinas ---- */
  const yt = .022;   // sobre el tapete
  manchas(s, [[mx, mz, 4.7, 2.1, yt], [-1.3, mz, .5, 1.5, yt], [2.1, mz, .5, 1.5, yt]], .42);
  const sillasXZR = [[2.85, .3, -Math.PI / 2], [-.5, 1.45, Math.PI], [.6, 1.45, Math.PI], [.2, -.85, 0], [1.4, -.85, 0], [-2.1, .42, Math.PI / 2 + .38], [-1.25, -1.02, .3]];
  manchas(s, [
    ...sillasXZR.map(([x, z]) => [x, z, .82, .82, yt]),
    [2.35, 2.55, 1.1, 1.05], [3.65, 2.4, 1.1, 1.05], [3.0, 2.95, .8, .8],
    [cx, cz + .04, cw + .3, cd + .38], [bx, bz + .03, bw + .28, bd + .38], [qx, qz, 1.0, .82], [px, zN + .25, 1.2, .4],
    [-3.85, 2.95, .7, .7], [-3.7, -2.45, .82, .82], [4.0, 1.3, .5, .5]], .62);
  // contacto fino: rodachinas de cada silla, patas de la mesa, de los sillones, de la credenza y de la mesa auxiliar
  const finos = [];
  for (const [x, z, r] of sillasXZR) for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 + .3 + r; finos.push([x + Math.sin(a) * .3, z + Math.cos(a) * .3, .09, .09, yt]); finos.push([x + Math.sin(a) * .16, z + Math.cos(a) * .16, .07, .26, yt, a]); }
  for (const x of [-1.3, 2.1]) for (const sz of [-1, 1]) finos.push([x, mz + sz * .48, .2, .2, yt]);
  for (const [x, z, r] of [[2.35, 2.55, Math.PI * .85], [3.65, 2.4, -Math.PI * .7]]) for (const sx of [-1, 1]) for (const sz of [-1, 1]) finos.push([x + Math.cos(r) * sx * .3 + Math.sin(r) * sz * .28, z - Math.sin(r) * sx * .3 + Math.cos(r) * sz * .28, .1, .1]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) finos.push([cx + sx * (cw / 2 - .08), cz + sz * (cd / 2 - .06), .1, .1]);
  finos.push([3.0, 2.95, .5, .5]);
  manchas(s, finos, .75);
  const piso = g => g.rotateX(-Math.PI / 2);
  franja(s, W, .42, 0, .002, zN + .21, piso, .42);
  franja(s, D, .42, xO + .21, .002, 0, g => { piso(g); g.rotateY(Math.PI / 2); }, .42);
  franja(s, W, .32, 0, .16, zN + .002, g => g.rotateZ(Math.PI), .32);
  franja(s, D, .32, xO + .002, .16, 0, g => { g.rotateZ(Math.PI); g.rotateY(Math.PI / 2); }, .32);
  franja(s, .5, H, xO + .25, H / 2, zN + .002, g => g.rotateZ(Math.PI / 2), .22);         // rincón: sobre el muro norte, oscuro hacia el muro occidental
  franja(s, .5, H, xO + .002, H / 2, zN + .25, g => { g.rotateZ(-Math.PI / 2); g.rotateY(Math.PI / 2); }, .22);

  /* ---- se funde lo fijo ---- */
  const fijo = fundir(est); s.add(fijo);

  /* ---- luz: sol de la tarde por el ventanal, lámpara cálida sobre la mesa y relleno suave ---- */
  E.sol.intensity = .3; E.sol.castShadow = false; E.hemi.intensity = .26;
  s.environment = entornoSala(); s.environmentIntensity = 1;
  // cielo raso que no se ve (de cara al piso) pero sí da sombra: así el sol entra solo por el ventanal
  const raso = new THREE.Mesh(new THREE.PlaneGeometry(W + 1, D + 1).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  raso.material.shadowSide = THREE.DoubleSide; raso.position.set(-.3, H, -.3); raso.castShadow = true; raso.userData.sinAO = true; s.add(raso);
  const sol = new THREE.DirectionalLight(0xffd6a8, MOVIL ? 3.6 : 6.2);
  sol.position.set(xO - 9, 7.5, -1.2); sol.target.position.set(-1, 0, .6); s.add(sol); s.add(sol.target);
  if (!MOVIL) { sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); const c = sol.shadow.camera; c.left = -6; c.right = 6; c.top = 6; c.bottom = -6; c.near = 1; c.far = 30; c.updateProjectionMatrix(); sol.shadow.bias = -.0004; sol.shadow.normalBias = .02; sol.shadow.radius = 4; }
  const foco = new THREE.SpotLight(0xffdcb0, MOVIL ? 3 : 4, 6, 1.0, 1, 1.4); foco.position.set(mx, lyl - .05, mz); foco.target.position.set(mx, 0, mz); s.add(foco); s.add(foco.target);
  if (!MOVIL) { foco.castShadow = true; foco.shadow.mapSize.set(2048, 2048); foco.shadow.radius = 3; foco.shadow.bias = -.0006; foco.shadow.camera.near = .3; foco.shadow.camera.far = 5; }
  for (const [x, z] of [[1.9, -2.6], [-3, 2.2]]) { const l = new THREE.PointLight(0xffe6c4, .8, 5, 1.8); l.position.set(x, 2.5, z); s.add(l); }
  // haces de sol: cada paño del ventanal, por debajo de su persiana
  const dirSol = sol.target.position.clone().sub(sol.position).normalize(), persiana = { 0: .55, 2: .3, 3: .75 }, panos = [];
  for (let i = 0; i < paños; i++) { const z0 = v0 + i * pw + .035, z1 = v0 + (i + 1) * pw - .035, techo = Math.min(yh - .06, persiana[i] ? yh - .07 - persiana[i] : 9);
    if (techo > 2.03) { panos.push([xO, 2.03, techo, z0, z1]); panos.push([xO, ys + .06, 1.97, z0, z1]); } else panos.push([xO, ys + .06, Math.min(techo, 1.97), z0, z1]); }
  const haz = hacesDeSol(s, dirSol, panos);
  // la ciudad de verdad, 24 m abajo, vista por el vano del ventanal
  ciudadPorVentana(s, { x: xv - .01, y0: ys + .06, y1: yh - .06, z0: v0 + .03, z1: v1 - .03 }, dirSol);
  // bañadores de luz en el muro norte (dibujan su abanico sobre el estuco) y el resplandor de la pantalla de ventas
  if (!MOVIL) for (const x of [-2.55, -.75, .32]) { const l = new THREE.SpotLight(0xffd9a8, 7, 3.6, .55, .7, 1.4); l.position.set(x, H - .08, zN + .32); l.target.position.set(x, .6, zN + .02); s.add(l); s.add(l.target); }
  const luzPant = new THREE.PointLight(0x9fd8b8, MOVIL ? .35 : .55, 2.4, 2); luzPant.position.set(cx, 1.55, zN + .5); s.add(luzPant);
  const halo = (() => { const [c, g] = lienzo(256, 160), gr = g.createRadialGradient(128, 80, 10, 128, 80, 128); gr.addColorStop(0, 'rgba(150,220,180,.55)'); gr.addColorStop(.5, 'rgba(120,200,160,.18)'); gr.addColorStop(1, 'rgba(120,200,160,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 160); return tex(c, { rep: false }); })();
  const resp = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.7), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55 }));
  resp.position.set(cx, 1.6, zN + .038); resp.userData.sinAO = true; s.add(resp);
  CADA_CUADRO.push(dt => { if (estadoMotor.activa !== 'oficina') return; haz.me.material.uniforms.t.value += dt;
    if (haz.polvo) { const p = haz.polvo.geometry.attributes.position, tt = haz.me.material.uniforms.t.value; haz.polvo.userData.base.forEach(([x, y, z, f], i) => p.setXYZ(i, x + Math.sin(tt * .13 + f) * .06, y + Math.sin(tt * .09 + f * 2) * .05, z + Math.cos(tt * .11 + f) * .06)); p.needsUpdate = true; } });

  /* ---- detalle vivo: vapor del café y las hojas que se mecen apenas ---- */
  if (!MOVIL) {
    const vt = texVapor(), vap = [];
    for (const [x, z] of [[-.95, .55], [1.05, 1.0]]) for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: vt, transparent: true, depthWrite: false, opacity: 0 })); sp.userData = { x, z, f: i / 3, sinAO: true }; sp.scale.setScalar(.06); s.add(sp); vap.push(sp); }
    let t = 0;
    CADA_CUADRO.push(dt => { if (estadoMotor.activa !== 'oficina') return; t += dt;
      for (const sp of vap) { const u = (t * .35 + sp.userData.f) % 1; sp.position.set(sp.userData.x + Math.sin(u * 6 + sp.userData.f * 9) * .015, .87 + u * .22, sp.userData.z); sp.material.opacity = Math.sin(u * Math.PI) * .35; sp.scale.setScalar(.04 + u * .09); } });
  }
  s.traverse(o => { if (o.isMesh && o.material && !o.material.transparent) o.receiveShadow = true; });
  dibujarPlano({});
  return OF;
}

/* plano de la mesa: el mismo trazado del juego, en papel bond con rótulo, norte y escala */
import { LOTE, ZONAS, PUNTOS, PORTON } from './trazado.js';
export function dibujarPlano(puntos) {
  const { g, c } = OF.planoTex; const w = c.width, h = c.height;
  g.fillStyle = '#f6f3e9'; g.fillRect(0, 0, w, h);
  const vi = g.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, w * .7); vi.addColorStop(0, 'rgba(0,0,0,0)'); vi.addColorStop(1, 'rgba(120,100,60,.12)'); g.fillStyle = vi; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#2b2b2b'; g.lineWidth = 3; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 1; g.strokeRect(20, 20, w - 40, h - 40);
  g.strokeStyle = 'rgba(80,110,140,.14)'; g.lineWidth = 1; for (let x = 20; x < w - 20; x += 32) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, h - 20); g.stroke(); } for (let y = 20; y < h - 20; y += 32) { g.beginPath(); g.moveTo(20, y); g.lineTo(w - 20, y); g.stroke(); }
  const k = Math.min((w - 80) / 40, (h - 140) / 30), ox = w / 2, oy = 40 + 15 * k; const X = x => ox + x * k, Y = z => oy + z * k;
  g.fillStyle = '#d6d0c2'; g.fillRect(X(-24), Y(15), 48 * k, 3.6 * k); g.fillStyle = '#9a9a9a'; g.fillRect(X(-24), Y(18.6), 48 * k, 2.5 * k);
  g.strokeStyle = '#fff'; g.setLineDash([14, 10]); g.lineWidth = 2; g.beginPath(); g.moveTo(X(-24), Y(19.85)); g.lineTo(X(24), Y(19.85)); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#3a3a3a'; g.lineWidth = 4; g.strokeRect(X(LOTE.x0), Y(LOTE.z0), 40 * k, 30 * k);
  g.font = '600 18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const z of ZONAS) { g.fillStyle = z.c; g.strokeStyle = '#8a8478'; g.lineWidth = 2;
    if (z.circulo) { g.beginPath(); g.arc(X(z.circulo.x), Y(z.circulo.z), z.circulo.r * k, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#3d5f24'; g.fillText('Árbol', X(z.circulo.x), Y(z.circulo.z)); continue; }
    g.fillRect(X(z.x0), Y(z.z0), (z.x1 - z.x0) * k, (z.z1 - z.z0) * k); g.strokeRect(X(z.x0), Y(z.z0), (z.x1 - z.x0) * k, (z.z1 - z.z0) * k);
    if (z.id === 'torre') { g.save(); g.beginPath(); g.rect(X(z.x0), Y(z.z0), (z.x1 - z.x0) * k, (z.z1 - z.z0) * k); g.clip(); g.strokeStyle = 'rgba(120,110,95,.25)'; g.lineWidth = 1; for (let i = -400; i < 600; i += 12) { g.beginPath(); g.moveTo(X(z.x0) + i, Y(z.z0)); g.lineTo(X(z.x0) + i + 300, Y(z.z1)); g.stroke(); } g.restore(); }
    g.fillStyle = '#4a463e'; g.fillText(z.n, X((z.x0 + z.x1) / 2), Y((z.z0 + z.z1) / 2)); }
  for (const p of PUNTOS) { const u = puntos[p.id]; if (!u) continue; const r = Math.round(u.rot / (Math.PI / 2)) % 2 !== 0, W = r ? p.d : p.w, D = r ? p.w : p.d;
    g.fillStyle = p.color; g.globalAlpha = .85; g.fillRect(X(u.x - W / 2), Y(u.z - D / 2), W * k, D * k); g.globalAlpha = 1; g.strokeStyle = '#1d2120'; g.lineWidth = 2; g.strokeRect(X(u.x - W / 2), Y(u.z - D / 2), W * k, D * k);
    g.fillStyle = '#fff'; g.font = '700 15px sans-serif'; g.fillText(p.n.split(',')[0], X(u.x), Y(u.z)); g.font = '600 18px sans-serif'; }
  // rótulo
  const rx = w - 330, ry = h - 112; g.fillStyle = '#fbfaf5'; g.fillRect(rx, ry, 300, 84); g.strokeStyle = '#2b2b2b'; g.lineWidth = 2; g.strokeRect(rx, ry, 300, 84); g.beginPath(); g.moveTo(rx, ry + 44); g.lineTo(rx + 300, ry + 44); g.stroke();
  g.textAlign = 'left'; g.fillStyle = '#2d5b1c'; g.font = '700 21px sans-serif'; g.fillText('Implantación · Altos del Parque', rx + 10, ry + 23);
  g.fillStyle = '#555'; g.font = '500 14px sans-serif'; g.fillText('Plano A-01 · Escala 1:250 · Arquitectura', rx + 10, ry + 64);
  // norte y escala gráfica
  const nx = 70, ny = h - 80; g.fillStyle = '#2b2b2b'; g.beginPath(); g.moveTo(nx, ny - 30); g.lineTo(nx + 12, ny + 8); g.lineTo(nx, ny); g.lineTo(nx - 12, ny + 8); g.closePath(); g.fill(); g.font = '700 16px sans-serif'; g.textAlign = 'center'; g.fillText('N', nx, ny - 42);
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#fff' : '#2b2b2b'; g.fillRect(120 + i * 5 * k, h - 64, 5 * k, 8); } g.strokeStyle = '#2b2b2b'; g.lineWidth = 1; g.strokeRect(120, h - 64, 20 * k, 8); g.font = '500 13px sans-serif'; g.fillStyle = '#2b2b2b'; g.fillText('0', 120, h - 44); g.fillText('20 m', 120 + 20 * k, h - 44);
  g.fillStyle = '#c8302a'; g.font = '700 18px sans-serif'; g.textAlign = 'center'; g.fillText('▲ Acceso', X((PORTON.x0 + PORTON.x1) / 2), Y(16.6));
  OF.planoTex.actualizar();
}
/* pantalla de la sala de ventas: unidades vendidas, avance hacia el punto de equilibrio y ritmo por mes */
export function pintarVentas(n, total = 52) {
  const { g, c } = OF.pantalla; const w = c.width, h = c.height, k = w / 512;
  const f = g.createLinearGradient(0, 0, w, h); f.addColorStop(0, '#0d2230'); f.addColorStop(1, '#10301f'); g.fillStyle = f; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.05)'; for (let x = 0; x < w; x += 24 * k) g.fillRect(x, 0, 1, h);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const F = '-apple-system,Segoe UI,Helvetica,sans-serif';
  g.fillStyle = '#d8efc2'; g.font = `800 ${30 * k}px ${F}`; g.fillText('Ventas', 22 * k, 44 * k);
  g.fillStyle = 'rgba(216,239,194,.7)'; g.font = `600 ${18 * k}px ${F}`; g.fillText('Altos del Parque', 140 * k, 44 * k);
  g.fillStyle = '#fff'; g.font = `800 ${92 * k}px ${F}`; g.fillText(String(n), 20 * k, 134 * k);
  const anchoN = g.measureText(String(n)).width; g.fillStyle = 'rgba(255,255,255,.7)'; g.font = `700 ${30 * k}px ${F}`; g.fillText(`/ ${total}`, 22 * k + anchoN + 10 * k, 132 * k);
  const pct = Math.round(n / total * 100); g.textAlign = 'right'; g.fillStyle = '#8fd266'; g.font = `800 ${56 * k}px ${F}`; g.fillText(pct + ' %', w - 22 * k, 130 * k); g.textAlign = 'left';
  const bx = 22 * k, by = 168 * k, bw = w - 44 * k, bh = 26 * k;
  g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(bx, by, bw, bh);
  const gb = g.createLinearGradient(bx, 0, bx + bw, 0); gb.addColorStop(0, '#4f8a2c'); gb.addColorStop(1, '#9ad46a'); g.fillStyle = gb; g.fillRect(bx, by, bw * n / total, bh);
  const eq = Math.ceil(total * .6), ex = bx + bw * eq / total; g.fillStyle = '#f0c030'; g.fillRect(ex - 3 * k, by - 10 * k, 6 * k, bh + 20 * k);
  g.font = `700 ${16 * k}px ${F}`; g.textAlign = 'center'; g.fillText('equilibrio', ex, by - 16 * k);
  // ritmo por mes (barras)
  const meses = ['feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep'], cy = h - 12 * k, ch = 48 * k, cw = (w - 44 * k) / meses.length;
  let resta = n; const porMes = meses.map((_, i) => { const v = Math.min(resta, Math.round(n * [.04, .08, .16, .2, .18, .14, .12, .08][i])); resta -= v; return v; }); porMes[porMes.length - 1] += resta;
  const mx = Math.max(4, ...porMes);
  meses.forEach((m, i) => { const x = 22 * k + i * cw, bhh = ch * porMes[i] / mx; g.fillStyle = porMes[i] ? 'rgba(143,210,102,.9)' : 'rgba(255,255,255,.12)'; g.fillRect(x + cw * .18, cy - bhh - 18 * k, cw * .64, Math.max(3 * k, bhh));
    g.fillStyle = 'rgba(255,255,255,.65)'; g.font = `600 ${14 * k}px ${F}`; g.textAlign = 'center'; g.fillText(m, x + cw / 2, cy); });
  g.textAlign = 'left';
  OF.pantalla.actualizar();
}
/* agregar una hoja a la carpeta física (la pila crece con cada entregable) */
let hojaGeoC = null;
export function hojaCarpeta() {
  OF.hojas++; hojaGeoC ||= new THREE.BoxGeometry(.29, .004, .39);
  const m = mat({ color: [0xffffff, 0xf3efe2, 0xeef4ea][OF.hojas % 3], map: texHoja(), roughness: .9 });
  const h = new THREE.Mesh(hojaGeoC, m); h.position.set(.012 + (Math.random() - .5) * .01, .008 + OF.hojas * .0045, (Math.random() - .5) * .01); h.rotation.y = (Math.random() - .5) * .04; h.castShadow = true; h.receiveShadow = true; OF.carpeta.add(h);
}

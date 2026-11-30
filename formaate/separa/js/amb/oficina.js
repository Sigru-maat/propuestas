/* SepaR³a · piso 1: la oficina abierta de Maat (vista en corte).
   Una oficina de trabajo moderna y luminosa: seis puestos en una isla con panel divisor, sillas ergonómicas, monitores encendidos,
   teclados, lámparas y papeles; la multifuncional con su mesa de resmas y tóner; archivador, estación de café con greca y
   microondas, botellón de agua, cartelera de corcho, ventanal con la ciudad y los cerros, plantas y alfombra modular bajo los puestos.
   El punto ecológico va contra el muro norte (lo arma otro frente: aquí solo queda el espacio).
   Todo es procedimental (texturas dibujadas en el navegador), como la sala de juntas de Sim RCD (../simrcd/js/oficina.js).
   Contrato: construir(K) → { grupo, camara, residuos, punto, animar } (ver herramientas/frentes.md). */

let THREE, mat, caja, cil, plano, fundir, renderer, ANISO = 4, MOVIL = false, Q = 1;

/* ---------- azar propio (la oficina sale igual siempre) ---------- */
let sem = 1717;
const az = () => { sem = (sem * 16807) % 2147483647; return (sem - 1) / 2147483646; };
const en = (a, b) => a + (b - a) * az();

/* ---------- texturas ---------- */
const TC = {};
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, { m = null, color = true, rep = true } = {}) {
  const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO; if (color) t.colorSpace = THREE.SRGBColorSpace; if (m) t.userData.metros = m; return t;
}
function grano(g, w, h, n, cols, a = .35, r0 = .6, r1 = 1.6) { for (let i = 0; i < n; i++) { g.globalAlpha = a * en(.3, 1); g.fillStyle = cols[(az() * cols.length) | 0]; const r = en(r0, r1); g.fillRect(az() * w, az() * h, r, r); } g.globalAlpha = 1; }
function nube(g, w, h, n, rgb, r0, r1, a) { for (let i = 0; i < n; i++) { const x = az() * w, y = az() * h, r = en(r0, r1), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }
const FUENTE = '-apple-system,Segoe UI,Helvetica,Arial,sans-serif';

/* porcelanato de 60 × 60 cm, gris cálido claro con veta suave de piedra; junta fina. 2,4 m antes de repetirse.
   Sale color, relieve (juntas) y rugosidad (cada pieza con su brillo). */
function texPorcelanato() {
  if (TC.porc) return TC.porc;
  const N = 1024 * Q, n = 4, p = N / n, [c, g] = lienzo(N, N), [cb, b] = lienzo(N, N), [cr, r] = lienzo(N, N);
  g.fillStyle = '#c4bdb3'; g.fillRect(0, 0, N, N); b.fillStyle = '#c0c0c0'; b.fillRect(0, 0, N, N); r.fillStyle = '#5a5a5a'; r.fillRect(0, 0, N, N);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * p, y = j * p, t = en(-1, 1);
    g.save(); g.beginPath(); g.rect(x, y, p, p); g.clip();
    g.fillStyle = `rgb(${197 + t * 12 | 0},${189 + t * 12 | 0},${178 + t * 10 | 0})`; g.fillRect(x, y, p, p);
    nube(g, p, p, 0, '0,0,0', 1, 1, 0);
    for (let k = 0; k < 9; k++) { const cx = x + az() * p, cy = y + az() * p, rr = en(.15, .5) * p, gr = g.createRadialGradient(cx, cy, 0, cx, cy, rr); const cl = az() < .5 ? '178,172,164' : '232,229,222'; gr.addColorStop(0, `rgba(${cl},.22)`); gr.addColorStop(1, `rgba(${cl},0)`); g.fillStyle = gr; g.fillRect(cx - rr, cy - rr, 2 * rr, 2 * rr); }
    // veta de piedra: pocas líneas largas, finas y suaves
    for (let k = 0; k < 5; k++) { g.strokeStyle = `rgba(${az() < .6 ? '150,144,136' : '245,242,236'},${en(.08, .2)})`; g.lineWidth = en(.6, 2.2) * Q; g.beginPath(); let yy = y + az() * p; const a = en(-.5, .5);
      for (let s = 0; s <= p; s += 6) { yy += Math.sin(s * .03 + k) * 1.2 + a * 6; g.lineTo(x + s, yy); } g.stroke(); }
    g.restore();
    const rg = 82 + en(-12, 12) | 0; r.fillStyle = `rgb(${rg},${rg},${rg})`; r.fillRect(x + 2, y + 2, p - 4, p - 4);
  }
  grano(g, N, N, 70000 * Q, ['#b8b2a9', '#ece8e1', '#9e988f'], .2, .5, 1.3);
  for (let i = 0; i <= n; i++) for (const [ctx, col, w] of [[g, '#8e867b', 3], [b, '#606060', 3], [r, '#d8d8d8', 3]]) { ctx.fillStyle = col; ctx.fillRect(i * p - w / 2 * Q, 0, w * Q, N); ctx.fillRect(0, i * p - w / 2 * Q, N, w * Q); }
  return TC.porc = { map: tex(c, { m: 2.4 }), bump: tex(cb, { m: 2.4, color: false }), rough: tex(cr, { m: 2.4, color: false }) };
}
/* alfombra modular de 50 × 50 cm (gris azulado), cada pieza con la fibra en otra dirección (efecto damero) */
function texAlfombra() {
  if (TC.alf) return TC.alf;
  const N = 1024 * Q, n = 4, p = N / n, [c, g] = lienzo(N, N), [cb, b] = lienzo(N, N);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * p, y = j * p, giro = (i + j) % 2, t = en(-1, 1);
    g.fillStyle = `rgb(${92 + t * 4 + giro * 6 | 0},${100 + t * 4 + giro * 6 | 0},${108 + t * 4 + giro * 5 | 0})`; g.fillRect(x, y, p, p);
    b.fillStyle = '#808080'; b.fillRect(x, y, p, p);
    g.save(); g.beginPath(); g.rect(x, y, p, p); g.clip(); b.save(); b.beginPath(); b.rect(x, y, p, p); b.clip();
    for (let k = 0; k < p; k += 3 * Q) { const a = en(.04, .12); g.fillStyle = `rgba(${az() < .5 ? '255,255,255' : '20,24,30'},${a})`; b.fillStyle = `rgba(${az() < .5 ? '255,255,255' : '0,0,0'},.18)`;
      if (giro) { g.fillRect(x + k, y, 1.5 * Q, p); b.fillRect(x + k, y, 1.5 * Q, p); } else { g.fillRect(x, y + k, p, 1.5 * Q); b.fillRect(x, y + k, p, 1.5 * Q); } }
    g.restore(); b.restore();
  }
  grano(g, N, N, 160000 * Q, ['#4e5660', '#8a929b', '#6c747d', '#3f4650'], .45, .6, 1.6);
  grano(b, N, N, 60000 * Q, ['#ffffff', '#000000'], .3, .6, 1.4);
  nube(g, N, N, 26, '60,64,70', 30 * Q, 120 * Q, .08);
  for (let i = 0; i <= n; i++) { g.fillStyle = 'rgba(40,44,50,.5)'; g.fillRect(i * p - Q, 0, 2 * Q, N); g.fillRect(0, i * p - Q, N, 2 * Q); }
  return TC.alf = { map: tex(c, { m: 2 }), bump: tex(cb, { m: 2, color: false }) };
}
/* estuco de los muros: casi liso, con la irregularidad mínima de la pintura */
function texMuro() {
  if (TC.muro) return TC.muro;
  const N = 512 * Q, [c, g] = lienzo(N, N); g.fillStyle = '#f3f0ea'; g.fillRect(0, 0, N, N);
  nube(g, N, N, 26, '214,206,192', 30 * Q, 120 * Q, .16); grano(g, N, N, 20000 * Q, ['#e4dfd6', '#ffffff', '#d9d3c8'], .3, .6, 1.4);
  return TC.muro = tex(c, { m: 2.5 });
}
function texLosa() {
  if (TC.losa) return TC.losa;
  const N = 256, [c, g] = lienzo(N, N); g.fillStyle = '#9d9a94'; g.fillRect(0, 0, N, N);
  nube(g, N, N, 14, '120,116,108', 10, 50, .25); grano(g, N, N, 9000, ['#86837d', '#b5b2ab', '#6f6c66'], .4, .6, 1.8);
  return TC.losa = tex(c, { m: 1.5 });
}
/* tela de las sillas y del panel divisor (gris claro: el color lo pone el material) */
function texTela() {
  if (TC.tela) return TC.tela;
  const N = 128, [c, g] = lienzo(N, N); g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < N; i += 2) { g.fillStyle = i % 4 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.14)'; g.fillRect(i, 0, 1, N); g.fillStyle = i % 4 ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.12)'; g.fillRect(0, i, N, 1); }
  grano(g, N, N, 2600, ['#ffffff', '#888888'], .35, .6, 1.2);
  return TC.tela = tex(c, { m: .12 });
}
function texMalla() {
  if (TC.malla) return TC.malla;
  const N = 128, [c, g] = lienzo(N, N); g.fillStyle = '#1b1f22'; g.fillRect(0, 0, N, N);
  g.strokeStyle = 'rgba(150,160,168,.45)'; g.lineWidth = 1.2; for (let i = -N; i < 2 * N; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + N, N); g.stroke(); g.beginPath(); g.moveTo(i, N); g.lineTo(i + N, 0); g.stroke(); }
  return TC.malla = tex(c, { m: .1 });
}
/* roble claro de los tableros (chapa con barniz mate) */
function texRoble() {
  if (TC.roble) return TC.roble;
  const N = 1024 * Q, [c, g] = lienzo(N, N); g.fillStyle = '#c9a77f'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 8; i++) { const y = i * N / 8, t = en(-10, 10), gr = g.createLinearGradient(0, y, 0, y + N / 8); gr.addColorStop(0, `rgb(${196 + t | 0},${162 + t | 0},${122 + t | 0})`); gr.addColorStop(.5, `rgb(${208 + t | 0},${174 + t | 0},${134 + t | 0})`); gr.addColorStop(1, `rgb(${194 + t | 0},${160 + t | 0},${121 + t | 0})`); g.fillStyle = gr; g.fillRect(0, y, N, N / 8); }
  for (let k = 0; k < 240; k++) { const y = az() * N, amp = en(1, 8), fr = en(.003, .012), ph = az() * 6; g.strokeStyle = az() < .65 ? `rgba(120,84,50,${en(.06, .2)})` : `rgba(240,214,176,${en(.05, .14)})`; g.lineWidth = en(.5, 2) * Q;
    g.beginPath(); for (let s = 0; s <= N; s += 6) g.lineTo(s, y + Math.sin(s * fr + ph) * amp); g.stroke(); }
  grano(g, N, N, 30000 * Q, ['#8a6440', '#e8cfa8', '#a67c52'], .2, .5, 1.3);
  return TC.roble = tex(c, { m: 1.6 });
}
/* corcho de la cartelera, con lo que tiene clavado (hojas, notas, calendario, el afiche de separar y fotos) */
function texCartelera() {
  const W = 1600 * Q, H = 900 * Q, [c, g] = lienzo(W, H), k = Q;
  g.fillStyle = '#b98a5a'; g.fillRect(0, 0, W, H);
  grano(g, W, H, 90000 * Q, ['#8a5e34', '#d9ac78', '#6e4a28', '#c99a66'], .55, .8, 2.4);
  nube(g, W, H, 30, '120,80,40', 40 * k, 160 * k, .12);
  const hoja = (x, y, w, h, rot, fondo, dib) => { g.save(); g.translate(x * k, y * k); g.rotate(rot); g.fillStyle = 'rgba(40,24,10,.28)'; g.fillRect(-w / 2 * k + 5 * k, -h / 2 * k + 7 * k, w * k, h * k);
    g.fillStyle = fondo; g.fillRect(-w / 2 * k, -h / 2 * k, w * k, h * k); g.translate(-w / 2 * k, -h / 2 * k); g.scale(k, k); dib(); g.restore(); };
  const chinche = (x, y, col) => { g.fillStyle = 'rgba(30,20,10,.35)'; g.beginPath(); g.arc(x * k + 3 * k, y * k + 4 * k, 9 * k, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x * k, y * k, 9 * k, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x * k - 3 * k, y * k - 3 * k, 3 * k, 0, 7); g.fill(); };
  const txt = (t, x, y, s, col = '#222', peso = 700, al = 'left') => { g.fillStyle = col; g.font = `${peso} ${s}px ${FUENTE}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const lineas = (x, y, w, n, paso = 22, col = 'rgba(40,40,40,.35)') => { g.fillStyle = col; for (let i = 0; i < n; i++) g.fillRect(x, y + i * paso, w * en(.55, 1), 7); };
  // afiche: separa en la fuente (los cuatro colores del código nacional)
  hoja(360, 330, 520, 520, -.02, '#fbfaf5', () => {
    g.fillStyle = '#2d5b1c'; g.fillRect(0, 0, 520, 110); txt('Separa en la fuente', 30, 56, 50, '#fff', 800);
    const filas = [['#f4f4f2', 'Aprovechables', 'papel, cartón, plástico, vidrio, metal'], ['#26292c', 'No aprovechables', 'servilletas, papel sucio'], ['#4f8a2c', 'Orgánicos', 'restos de comida'], ['#c8261a', 'Peligrosos', 'pilas, tóner, bombillos']];
    filas.forEach(([col, t, s], i) => { const y = 160 + i * 92; g.fillStyle = col; g.strokeStyle = '#9a9a94'; g.lineWidth = 4; g.beginPath(); g.arc(70, y + 10, 34, 0, 7); g.fill(); g.stroke(); txt(t, 125, y - 4, 36, '#1d1d1d', 800); txt(s, 125, y + 32, 22, '#5a5a5a', 500); });
  });
  chinche(360, 82, '#c8302a');
  // calendario de noviembre
  hoja(880, 250, 380, 360, .03, '#ffffff', () => {
    g.fillStyle = '#1d4f7a'; g.fillRect(0, 0, 380, 70); txt('Noviembre', 190, 36, 40, '#fff', 800, 'center');
    g.strokeStyle = '#c9ccd0'; g.lineWidth = 2; for (let i = 0; i <= 7; i++) { g.beginPath(); g.moveTo(10 + i * 51, 80); g.lineTo(10 + i * 51, 350); g.stroke(); } for (let j = 0; j <= 5; j++) { g.beginPath(); g.moveTo(10, 80 + j * 54); g.lineTo(367, 80 + j * 54); g.stroke(); }
    for (let d = 1; d <= 30; d++) { const i = (d + 5) % 7, j = Math.floor((d + 5) / 7); txt(String(d), 18 + i * 51, 96 + j * 54, 18, '#444', 600); if (d === 26) { g.strokeStyle = '#c8302a'; g.lineWidth = 5; g.beginPath(); g.arc(35 + i * 51, 107 + j * 54, 24, 0, 7); g.stroke(); } }
  });
  chinche(880, 80, '#e8b923');
  // cumpleaños del mes
  hoja(1300, 230, 320, 260, -.04, '#fff6d8', () => { txt('Cumpleaños', 160, 46, 38, '#c8302a', 800, 'center'); ['Laura · 4', 'Andrés · 12', 'Camila · 19', 'Julián · 27'].forEach((t, i) => txt(t, 40, 104 + i * 40, 28, '#333', 600)); });
  chinche(1300, 108, '#2f6db0');
  // notas adhesivas
  for (const [x, y, col, t] of [[760, 640, '#ffe36e', 'Pedir tóner'], [930, 600, '#9fe3a6', 'Lunes 9:00'], [1100, 660, '#ff9fb8', 'Comité'], [1240, 560, '#9fd2ff', 'Reciclar ✓']]) hoja(x, y, 150, 150, en(-.12, .12), col, () => { txt(t, 75, 60, 24, '#2b2b2b', 700, 'center'); lineas(20, 92, 110, 2, 22, 'rgba(40,40,40,.25)'); });
  // circular y foto del equipo
  hoja(1400, 640, 260, 330, .05, '#fbfbf7', () => { g.fillStyle = '#4f8a2c'; g.fillRect(0, 0, 260, 34); txt('Circular 14', 16, 18, 20, '#fff', 700); lineas(20, 60, 220, 10, 24); });
  chinche(1400, 490, '#4f8a2c');
  hoja(1520, 300, 140, 110, -.08, '#ffffff', () => { const gr = g.createLinearGradient(0, 0, 0, 110); gr.addColorStop(0, '#9cc4e0'); gr.addColorStop(1, '#6f9a54'); g.fillStyle = gr; g.fillRect(8, 8, 124, 94); g.fillStyle = '#3a3a3a'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(30 + i * 27, 70, 10, 0, 7); g.fill(); g.fillRect(22 + i * 27, 78, 16, 24); } });
  // marco de aluminio pintado en el borde del lienzo
  g.strokeStyle = 'rgba(60,40,20,.35)'; g.lineWidth = 10 * k; g.strokeRect(5 * k, 5 * k, W - 10 * k, H - 10 * k);
  return tex(c, { rep: false });
}
/* pantallas de los monitores (6 tipos). La del tablero de indicadores se redibuja en animar() */
function texPantalla(tipo) {
  const W = 512, H = 300, [c, g] = lienzo(W, H);
  const txt = (t, x, y, s, col, peso = 600) => { g.fillStyle = col; g.font = `${peso} ${s}px ${FUENTE}`; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const barra = (titulo, col) => { g.fillStyle = col; g.fillRect(0, 0, W, 28); txt(titulo, 12, 15, 15, '#fff', 700); g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(W - 18 - i * 18, 14, 5, 0, 7); g.fill(); } };
  if (tipo === 'hoja') {
    g.fillStyle = '#fbfbf9'; g.fillRect(0, 0, W, H); barra('Inventario de residuos · noviembre', '#2f6b2a');
    g.strokeStyle = '#d5dad4'; for (let y = 44; y < H; y += 18) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } for (let x = 0; x < W; x += 86) { g.beginPath(); g.moveTo(x, 28); g.lineTo(x, H); g.stroke(); }
    g.fillStyle = '#e3efdc'; g.fillRect(0, 28, W, 16);
    const fil = ['Papel', 'Cartón', 'PET', 'Vidrio', 'Metal', 'Orgánicos', 'Tóner', 'Pilas', 'Ordinarios', 'Total', 'Meta', 'Aprov. %', 'Gestor'];
    for (let i = 0; i < fil.length; i++) { const y = 54 + i * 18; txt(fil[i], 6, y, 12, '#333'); for (let x = 92; x < W; x += 86) txt(((az() * 90 | 0) + ',' + (az() * 9 | 0)), x + 6, y, 12, '#1d4f7a', 500); }
  } else if (tipo === 'correo') {
    g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, W, H); barra('Bandeja de entrada', '#1d4f7a');
    g.fillStyle = '#e6eaee'; g.fillRect(0, 28, 110, H); ['Recibidos', 'Enviados', 'Borradores', 'Archivo'].forEach((t, i) => txt(t, 12, 50 + i * 24, 13, i ? '#555' : '#1d4f7a', i ? 500 : 700));
    for (let i = 0; i < 9; i++) { const y = 34 + i * 29; g.fillStyle = i === 1 ? '#dbe8f5' : '#fff'; g.fillRect(116, y, W - 122, 26); g.fillStyle = ['#4f8a2c', '#c8302a', '#e0a020', '#2f6db0'][i % 4]; g.beginPath(); g.arc(132, y + 13, 8, 0, 7); g.fill();
      txt(['Certificado del gestor', 'Recolección del jueves', 'Informe de aprovechamiento', 'Capacitación SepaR³a', 'Compra de canecas', 'Factura de tóner', 'Reunión del comité', 'Cuadro de residuos', 'Fotos del punto'][i], 148, y + 9, 13, '#222', 700); g.fillStyle = 'rgba(60,60,60,.35)'; g.fillRect(148, y + 17, en(120, 280), 4); }
  } else if (tipo === 'grafico') {
    g.fillStyle = '#16212a'; g.fillRect(0, 0, W, H);
  } else if (tipo === 'texto') {
    g.fillStyle = '#e9ecef'; g.fillRect(0, 0, W, H); barra('Informe mensual.docx', '#2f6db0');
    g.fillStyle = '#ffffff'; g.fillRect(110, 36, 292, H - 36); txt('Informe de gestión ambiental', 126, 62, 15, '#1d1d1d', 800);
    g.fillStyle = 'rgba(50,50,50,.4)'; for (let y = 84; y < H - 10; y += 12) { if ((y / 12 | 0) % 6 === 0) continue; g.fillRect(126, y, en(180, 262), 4); }
  } else if (tipo === 'plano') {
    g.fillStyle = '#1d232a'; g.fillRect(0, 0, W, H); barra('Plano · punto ecológico piso 1', '#3a434c');
    g.strokeStyle = '#7fd0ff'; g.lineWidth = 2; g.strokeRect(60, 60, 390, 210); g.beginPath(); g.moveTo(60, 160); g.lineTo(250, 160); g.lineTo(250, 270); g.moveTo(330, 60); g.lineTo(330, 140); g.stroke();
    g.strokeStyle = '#f2c94c'; for (let i = 0; i < 4; i++) g.strokeRect(270 + i * 40, 230, 32, 32);
    g.strokeStyle = 'rgba(127,208,255,.25)'; g.lineWidth = 1; for (let x = 0; x < W; x += 20) { g.beginPath(); g.moveTo(x, 28); g.lineTo(x, H); g.stroke(); }
    txt('2,60 m', 300, 284, 12, '#f2c94c', 700);
  } else {   // videollamada
    g.fillStyle = '#202326'; g.fillRect(0, 0, W, H);
    const cols = ['#5f7f9a', '#8a6f5a', '#6f8f5a', '#9a7a8a'];
    for (let i = 0; i < 4; i++) { const x = 8 + (i % 2) * 250, y = 8 + (i / 2 | 0) * 132; g.fillStyle = cols[i]; g.fillRect(x, y, 246, 126); g.fillStyle = 'rgba(30,30,30,.55)'; g.beginPath(); g.arc(x + 123, y + 52, 24, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + 123, y + 126, 54, 44, 0, Math.PI, 0); g.fill(); txt(['Maat', 'Obra', 'Gestor', 'Comité'][i], x + 8, y + 114, 12, '#fff', 700); }
    g.fillStyle = '#c8302a'; g.beginPath(); g.arc(W / 2, H - 16, 10, 0, 7); g.fill();
  }
  return tex(c, { rep: false });
}
/* tablero de indicadores (pantalla viva): barras por mes y la meta de aprovechamiento */
function pintarGrafico(P, t) {
  const g = P.g, W = P.c.width, H = P.c.height;
  g.fillStyle = '#16212a'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#1f3a2a'; g.fillRect(0, 0, W, 28); g.fillStyle = '#e8f2e4'; g.font = `700 15px ${FUENTE}`; g.textBaseline = 'middle'; g.fillText('Aprovechamiento 2026', 12, 15);
  g.fillStyle = '#b8e04a'; g.font = `800 34px ${FUENTE}`; g.fillText(Math.round(78 + 4 * Math.sin(t * .4)) + ' %', 360, 62);
  g.fillStyle = '#8fa3ad'; g.font = `500 12px ${FUENTE}`; g.fillText('meta 80 %', 372, 92);
  g.strokeStyle = 'rgba(255,255,255,.12)'; for (let y = 120; y < H - 20; y += 30) { g.beginPath(); g.moveTo(16, y); g.lineTo(W - 16, y); g.stroke(); }
  for (let i = 0; i < 11; i++) { const h = 60 + 90 * (.5 + .5 * Math.sin(i * .9 + 1.3)) * (i === 10 ? .6 + .4 * (.5 + .5 * Math.sin(t * 1.3)) : 1); g.fillStyle = i === 10 ? '#e8b923' : '#4f8a2c'; g.fillRect(22 + i * 30, H - 24 - h, 20, h); }
  g.strokeStyle = '#c8302a'; g.setLineDash([8, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(16, H - 154); g.lineTo(W - 16, H - 154); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#7fc25a'; g.beginPath(); g.moveTo(350, H - 30); for (let x = 0; x <= 140; x += 10) g.lineTo(350 + x, H - 30 - x * .55 - 8 * Math.sin(x * .1 + t)); g.lineTo(490, H - 30); g.fill();
  P.actualizar();
}
function texTeclado() {
  if (TC.teclado) return TC.teclado;
  const W = 256, H = 90, [c, g] = lienzo(W, H); g.fillStyle = '#2a2d30'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#d9dcdf'; for (let f = 0; f < 5; f++) for (let k = 0; k < 15; k++) { if (f === 4 && k > 3 && k < 10) continue; g.fillRect(6 + k * 16.4, 6 + f * 16.5, 13.5, 13); }
  g.fillRect(6 + 4 * 16.4, 6 + 4 * 16.5, 6 * 16.4 - 3, 13);
  return TC.teclado = tex(c, { rep: false });
}
function texHoja() {
  if (TC.hoja) return TC.hoja;
  const W = 128, H = 170, [c, g] = lienzo(W, H); g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2d5b1c'; g.fillRect(10, 10, 50, 5); g.fillStyle = 'rgba(40,40,40,.4)'; for (let y = 26; y < H - 12; y += 7) g.fillRect(10, y, en(60, 108), 2);
  return TC.hoja = tex(c, { rep: false });
}
/* esfera del reloj (sin agujas: las agujas son piezas que se mueven) */
function texReloj() {
  const N = 256, [c, g] = lienzo(N, N), r = N / 2; g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, N, N);
  g.fillStyle = '#222'; for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, l = i % 5 ? 8 : 22, w = i % 5 ? 2 : 6; g.save(); g.translate(r, r); g.rotate(a); g.fillRect(-w / 2, -r + 10, w, l); g.restore(); }
  g.fillStyle = '#4f8a2c'; g.font = `800 20px ${FUENTE}`; g.textAlign = 'center'; g.fillText('maat', r, r + 52);
  return tex(c, { rep: false });
}
function texVapor() {
  const [c, g] = lienzo(64, 64), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return tex(c, { rep: false });
}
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
function texReflejo() {
  if (TC.reflejo) return TC.reflejo;
  const N = 256, [c, g] = lienzo(N, N); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(0, 0, N, N);
  for (const [x, w, a] of [[40, 50, .55], [110, 16, .4], [170, 70, .3], [250, 22, .45]]) { g.save(); g.translate(x, 0); g.transform(1, 0, -.6, 1, 0, 0); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, N * 1.2); g.restore(); }
  return TC.reflejo = tex(c, { rep: false, color: false });
}
function texHojaPlanta(tipo) {
  const k = 'hojaP' + tipo; if (TC[k]) return TC[k];
  const W = 128, H = 256, [c, g] = lienzo(W, H);
  const gr = g.createLinearGradient(0, H, 0, 0); gr.addColorStop(0, '#9aa890'); gr.addColorStop(.5, '#e2ecd8'); gr.addColorStop(1, '#f4faea'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (tipo === 'chica') {
    for (let y = 0; y < H; y += en(6, 14)) { g.fillStyle = `rgba(30,50,20,${en(.15, .35)})`; g.beginPath(); g.ellipse(W / 2, y, W * .4, en(1.5, 3.5), 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(250,236,120,.95)'; g.fillRect(0, 0, W * .12, H); g.fillRect(W * .88, 0, W * .12, H);
  } else {
    g.strokeStyle = 'rgba(250,255,230,.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 0); g.stroke();
    g.strokeStyle = 'rgba(250,255,230,.35)'; g.lineWidth = 1.3; for (let y = H * .9; y > 10; y -= 16) for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(W / 2, y); g.quadraticCurveTo(W / 2 + sx * W * .2, y - 8, W / 2 + sx * W * .48, y - 26); g.stroke(); }
  }
  grano(g, W, H, 1400, ['#ffffff', '#6a7a5a'], .2, .6, 1.4);
  return TC[k] = tex(c, { rep: false });
}
/* resma de papel: envoltura blanca con franja verde y rótulo */
function texResma() {
  if (TC.resma) return TC.resma;
  const W = 256, H = 128, [c, g] = lienzo(W, H); g.fillStyle = '#f6f5f0'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2f7a3a'; g.fillRect(0, H * .55, W, H * .2); g.fillStyle = '#fff'; g.font = `800 22px ${FUENTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CARTA · 75 g', W / 2, H * .65);
  g.fillStyle = '#333'; g.font = `700 20px ${FUENTE}`; g.fillText('500 hojas', W / 2, H * .3);
  return TC.resma = tex(c, { rep: false });
}
/* pantalla táctil de la multifuncional */
function texPanelImpresora() {
  const W = 256, H = 160, [c, g] = lienzo(W, H); g.fillStyle = '#0f2233'; g.fillRect(0, 0, W, H);
  const items = [['Copiar', '#2f6db0'], ['Escanear', '#4f8a2c'], ['Imprimir', '#e0a020'], ['Fax', '#7a5a9a']];
  items.forEach(([t, col], i) => { const x = 14 + (i % 2) * 118, y = 30 + (i / 2 | 0) * 62; g.fillStyle = col; g.fillRect(x, y, 108, 52); g.fillStyle = '#fff'; g.font = `700 18px ${FUENTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + 54, y + 26); });
  g.fillStyle = '#9fb4c4'; g.font = `600 13px ${FUENTE}`; g.textAlign = 'left'; g.fillText('Lista · tóner 12 %', 12, 15);
  return tex(c, { rep: false });
}

/* ---------- piezas ---------- */
function torno(perfil, m, seg = 24) { const g = new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), seg); const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; return me; }
function en3(me, x, y, z, rx = 0, ry = 0, rz = 0) { me.position.set(x, y, z); me.rotation.set(rx, ry, rz); return me; }
const M = {};
function materiales() {
  const P = texPorcelanato(), A = texAlfombra();
  M.piso = MOVIL ? mat({ map: P.map, bumpMap: P.bump, bumpScale: 1, roughnessMap: P.rough, roughness: 1 })
    : new THREE.MeshPhysicalMaterial({ map: P.map, bumpMap: P.bump, bumpScale: 1, roughnessMap: P.rough, roughness: 1, clearcoat: .25, clearcoatRoughness: .2, envMapIntensity: .8 });
  M.alfombra = mat({ map: A.map, bumpMap: A.bump, bumpScale: 3, roughness: 1 });
  M.muro = mat({ map: texMuro(), color: 0xffffff, roughness: .93 });
  M.muroB = mat({ map: texMuro(), color: 0xeceee9, roughness: .93 });
  M.muroVerde = mat({ map: texMuro(), color: 0xc9d6c0, roughness: .93 });
  M.remate = mat({ color: 0x57514b, roughness: .62 });
  M.losa = mat({ map: texLosa(), roughness: .95 });
  M.zocalo = mat({ color: 0xf1eee8, roughness: .38 });
  M.alu = mat({ color: 0x2c3033, roughness: .35, metalness: .6 });
  M.aluClaro = mat({ color: 0xc3c6c9, roughness: .3, metalness: .85 });
  M.acero = mat({ color: 0x1f2225, roughness: .45, metalness: .55 });
  M.blancoMetal = mat({ color: 0xeceeee, roughness: .35, metalness: .25 });
  M.cromo = mat({ color: 0xdfe2e5, roughness: .15, metalness: 1 });
  M.plast = mat({ color: 0x1a1c1e, roughness: .55 });
  M.plastGris = mat({ color: 0x3a3e42, roughness: .5 });
  M.plastClaro = mat({ color: 0xe6e7e4, roughness: .45 });
  M.tela = mat({ map: texTela(), color: 0x3a434a, roughness: .95 });
  M.telaVerde = mat({ map: texTela(), color: 0x5f8048, roughness: .95 });
  M.telaPanel = mat({ map: texTela(), color: 0x7f9a6a, roughness: .97 });
  M.malla = mat({ map: texMalla(), roughness: .75 });
  M.blanco = mat({ color: 0xf4f3ef, roughness: .5 });
  M.melamina = mat({ color: 0xf2f1ec, roughness: .42 });
  M.roble = mat({ map: texRoble(), color: 0xffffff, roughness: .5 });
  M.ceramica = mat({ color: 0xe8e4dc, roughness: .3 });
  M.ceramicaOsc = mat({ color: 0x3d4448, roughness: .4 });
  M.ceramicaVerde = mat({ color: 0x4f7a3a, roughness: .35 });
  M.tierra = mat({ color: 0x3b2a1e, roughness: 1 });
  M.tallo = mat({ color: 0x5c6b34, roughness: .8 });
  M.tronco = mat({ color: 0x6b5340, roughness: .9 });
  M.papel = mat({ color: 0xf7f5ef, roughness: .9 });
  M.carton = mat({ color: 0xb08c5e, roughness: .9 });
  M.cortina = mat({ color: 0xe9e2d4, roughness: 1, side: THREE.DoubleSide });
  M.archivador = mat({ color: 0x8d9296, roughness: .4, metalness: .35 });
  M.vidrio = new THREE.MeshPhysicalMaterial({ color: 0xe4eef2, map: texReflejo(), roughness: .04, metalness: 0, transparent: true, opacity: .2, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide });
  M.pantallaNegra = mat({ color: 0x0c0d0e, roughness: .2 });
}

/* silla ergonómica: asiento tapizado, respaldo de malla con lumbar, brazos, pistón y base de cinco aspas con rodachinas.
   Frente de la silla hacia +z local. */
function silla(g, x, z, r, tela = M.tela) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = r;
  s.add(caja(.5, .075, .48, tela, 0, .47, .015, { r: .035 }));
  s.add(caja(.42, .035, .38, M.plast, 0, .418, .01));
  const resp = new THREE.Group(); resp.position.set(0, .56, -.24); resp.rotation.x = -.12; s.add(resp);
  resp.add(caja(.46, .55, .03, M.plast, 0, .28, -.012, { r: .02 }));
  resp.add(caja(.42, .5, .02, M.malla, 0, .28, .008));
  resp.add(caja(.36, .07, .035, M.plast, 0, .12, .012, { r: .015 }));
  resp.add(caja(.3, .1, .04, tela, 0, .6, -.005, { r: .03 }));   // cabecero
  s.add(caja(.07, .2, .05, M.plast, 0, .48, -.24));
  for (const sx of [-1, 1]) { s.add(caja(.03, .2, .05, M.plast, sx * .265, .56, -.03)); s.add(caja(.075, .03, .26, M.plast, sx * .265, .67, -.01, { r: .013 })); }
  s.add(cil(.026, .026, .26, M.cromo, 0, .26, 0, 12)); s.add(cil(.042, .036, .07, M.plast, 0, .37, 0, 12)); s.add(cil(.05, .05, .05, M.plast, 0, .1, 0, 14));
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 + .3, dx = Math.sin(a), dz = Math.cos(a);
    const asp = caja(.045, .032, .29, M.plast, dx * .16, .08, dz * .16); asp.rotation.y = a; s.add(asp);
    const ru = cil(.024, .024, .03, M.plast, dx * .3, .026, dz * .3, 10); ru.rotation.set(0, a, Math.PI / 2); s.add(ru); }
  g.add(s);
}
/* taza con café (y vapor, si se pide) */
function taza(g, x, y, z, col = M.ceramica) {
  const t = torno([[0, 0], [.03, 0], [.038, .01], [.042, .095], [.039, .095], [.035, .012], [0, .012]], col, 20); en3(t, x, y, z); g.add(t);
  const asa = new THREE.Mesh(new THREE.TorusGeometry(.024, .006, 6, 12, Math.PI), col); en3(asa, x + .046, y + .05, z, 0, 0, -Math.PI / 2); g.add(asa);
  const cafe = new THREE.Mesh(new THREE.CircleGeometry(.036, 16), mat({ color: 0x2b170c, roughness: .15 })); en3(cafe, x, y + .08, z, -Math.PI / 2); g.add(cafe);
}
/* pila de hojas sueltas, un poco desordenada */
function hojas(g, s, x, y, z, r, n = 4) {
  for (let i = 0; i < n; i++) { const rr = r + en(-.12, .12), dx = en(-.015, .015), dz = en(-.015, .015);
    g.add(en3(caja(.21, .003, .297, M.papel, 0, 0, 0, { sombra: i === 0 }), x + dx, y + .0015 + i * .0032, z + dz, 0, rr)); }
  const h = new THREE.Mesh(new THREE.PlaneGeometry(.2, .28), mat({ map: texHoja(), roughness: .9 })); en3(h, x, y + .0035 + n * .0032, z, -Math.PI / 2, 0, r); s.add(h);
}
/* planta en matera: hojas instanciadas */
function hojaGeo(L, w, curva) {
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(w, L * .2, w * .9, L * .75, 0, L); sh.bezierCurveTo(-w * .9, L * .75, -w, L * .2, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 6), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) / L; uv.setXY(i, x / (2 * w) + .5, y); p.setZ(i, -curva * y * y * L + Math.abs(x) * .35); }
  g.computeVertexNormals(); return g;
}
const PLANTAS = [];
function planta(s, est, x, z, tipo, y0 = 0, escala = 1) {
  const hojaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: texHojaPlanta(tipo === 'chica' ? 'chica' : 'ancha'), roughness: .5, side: THREE.DoubleSide, emissive: 0x16240c, emissiveIntensity: .6 });
  const d = new THREE.Object3D(), col = new THREE.Color(), lista = [];
  const add = me => { me.position.y += y0; est.add(me); };
  let geo, tono;
  if (tipo === 'monstera') {
    add(en3(torno([[0, 0], [.2, 0], [.25, .05], [.27, .42], [.25, .42], [.23, .06], [0, .06]], M.ceramicaOsc, 28), x, 0, z));
    add(en3(new THREE.Mesh(new THREE.CircleGeometry(.245, 20), M.tierra), x, .39, z, -Math.PI / 2));
    const n = MOVIL ? 9 : 15;
    for (let i = 0; i < n; i++) { const a = i * 2.4, h = en(.75, 1.35), rr = en(.12, .32), tx = x + Math.sin(a) * rr, tz = z + Math.cos(a) * rr;
      const tallo = cil(.008, .012, h - .35, M.tallo, (x + tx) / 2, .35 + (h - .35) / 2, (z + tz) / 2, 5); tallo.rotation.set(Math.cos(a) * rr / h * 1.6, 0, -Math.sin(a) * rr / h * 1.6); add(tallo);
      lista.push({ p: [tx, h + y0, tz], rx: en(.9, 1.4), ry: a, s: en(.8, 1.15) }); }
    geo = hojaGeo(.42, .26, .25); tono = [0x3f6b2c, 0x2e5a22, 0x4d7d34];
  } else if (tipo === 'ficus') {
    add(en3(torno([[0, 0], [.18, 0], [.22, .5], [.205, .5], [.17, .04], [0, .04]], M.ceramica, 28), x, 0, z));
    add(en3(new THREE.Mesh(new THREE.CircleGeometry(.2, 20), M.tierra), x, .46, z, -Math.PI / 2));
    add(cil(.025, .035, 1.2, M.tronco, x, 1.05, z, 8)); add(en3(cil(.012, .018, .5, M.tronco, 0, 0, 0, 6), x + .1, 1.35, z, 0, 0, -.6)); add(en3(cil(.012, .018, .45, M.tronco, 0, 0, 0, 6), x - .08, 1.5, z + .05, .5, 0, .5));
    const n = MOVIL ? 90 : 170;
    for (let i = 0; i < n; i++) { const u = az() * Math.PI * 2, v = Math.acos(en(-.7, 1)), r = en(.15, .42); lista.push({ p: [x + Math.sin(v) * Math.cos(u) * r, 1.62 + Math.cos(v) * r * 1.15 + y0, z + Math.sin(v) * Math.sin(u) * r], rx: en(.6, 1.6), ry: az() * 7, s: en(.8, 1.2) }); }
    geo = hojaGeo(.12, .055, .15); tono = [0x2f5a24, 0x3d6e2c, 0x4f7f36, 0x2a4f20];
  } else if (tipo === 'mini') {   // suculenta o potus pequeño de escritorio
    add(en3(torno([[0, 0], [.045, 0], [.055, .09], [.05, .09], [.04, .01], [0, .01]], az() < .5 ? M.ceramica : M.ceramicaVerde, 16), x, 0, z));
    add(en3(new THREE.Mesh(new THREE.CircleGeometry(.05, 12), M.tierra), x, .085, z, -Math.PI / 2));
    for (let i = 0; i < 14; i++) { const a = az() * 7; lista.push({ p: [x + Math.sin(a) * .01, .085 + y0, z + Math.cos(a) * .01], rx: en(.5, 1.3), ry: a, s: en(.7, 1.1) }); }
    geo = hojaGeo(.09, .04, .1); tono = [0x3d6b2a, 0x56803a, 0x4b7a32];
  } else {   // sansevieria
    add(en3(torno([[0, 0], [.13 * escala, 0], [.15 * escala, .28 * escala], [.14 * escala, .28 * escala], [.12 * escala, .03], [0, .03]], M.ceramicaOsc, 24), x, 0, z));
    add(en3(new THREE.Mesh(new THREE.CircleGeometry(.135 * escala, 16), M.tierra), x, .26 * escala, z, -Math.PI / 2));
    for (let i = 0; i < 26; i++) { const a = az() * 7, rr = en(0, .08) * escala; lista.push({ p: [x + Math.sin(a) * rr, .26 * escala + y0, z + Math.cos(a) * rr], rx: en(.04, .42) * (.4 + rr * 8), ry: a, s: en(.65, 1.25) * escala }); }
    geo = hojaGeo(.6, .045, .08); tono = [0x3d6b2a, 0x56803a, 0x2f5422];
  }
  const im = new THREE.InstancedMesh(geo, hojaMat, lista.length);
  lista.forEach((h, i) => { d.position.set(...h.p); d.rotation.set(h.rx, h.ry, 0, 'YXZ'); d.scale.setScalar(h.s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, col.setHex(tono[(az() * tono.length) | 0]).offsetHSL(en(-.02, .02), en(-.06, .04), en(-.05, .05))); });
  im.castShadow = true; im.receiveShadow = true; s.add(im);
  if (tipo === 'monstera' || tipo === 'ficus') PLANTAS.push({ im, x, y: y0 + .4, z, f: az() * 6 });
  return im;
}
function manchas(s, lista, opacidad) {
  const m = new THREE.MeshBasicMaterial({ map: texSombra(), color: 0x000000, transparent: true, opacity: opacidad, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, lista.length), d = new THREE.Object3D();
  lista.forEach(([x, z, sx, sz, y = .003, r = 0], i) => { d.position.set(x, y, z); d.rotation.set(0, r, 0); d.scale.set(sx, 1, sz); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  im.userData.sinAO = true; im.renderOrder = 1; s.add(im); return im;
}
function franja(s, w, h, x, y, z, rot, opacidad) {
  const g = new THREE.PlaneGeometry(w, h); rot(g);
  const me = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: texDegradado(), color: 0x000000, transparent: true, opacity: opacidad, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  me.position.set(x, y, z); me.userData.sinAO = true; me.renderOrder = 1; s.add(me); return me;
}
/* luz de la mañana por los paños del ventanal: haces de aire iluminado (aditivos) y la mancha de sol sobre el piso */
function hacesDeSol(s, dir, panos) {
  const pos = [], k = [], lat = [], piso = [], uvp = [];
  for (const [x, y0, y1, z0, z1] of panos) {
    const A = [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]];
    const B = A.map(([X, Y, Z]) => { const t = (Y - .01) / -dir.y; return [X + dir.x * t, .012, Z + dir.z * t]; });
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const [p, kk, l] of [[A[i], 0, 0], [A[j], 0, 1], [B[j], 1, 1], [A[i], 0, 0], [B[j], 1, 1], [B[i], 1, 0]]) { pos.push(...p); k.push(kk); lat.push(l); } }
    for (const [p, u, v] of [[B[0], 0, 0], [B[1], 1, 0], [B[2], 1, 1], [B[0], 0, 0], [B[2], 1, 1], [B[3], 0, 1]]) { piso.push(...p); uvp.push(u, v); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 1)); g.setAttribute('lat', new THREE.Float32BufferAttribute(lat, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(0xffe2b8) }, fuerza: { value: MOVIL ? .055 : .07 }, t: { value: 0 } },
    vertexShader: 'attribute float k; attribute float lat; varying float vK; varying float vL; varying vec3 vP; void main(){ vK=k; vL=lat; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 color; uniform float fuerza; uniform float t; varying float vK; varying float vL; varying vec3 vP;
      void main(){ float q = clamp(1. - vK, 0., 1.); float borde = pow(sin(3.14159 * clamp(vL, 0., 1.)), 1.6);
        float a = fuerza * 1.25 * borde * pow(q, 1.25) * (.9 + .1 * sin(vP.y * 3. + vP.z * 2. + t * .4)) * smoothstep(0., .06, vK + .02);
        gl_FragColor = vec4(color * 1.6, clamp(a, 0., 1.)); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const me = new THREE.Mesh(g, m); me.userData.sinAO = true; me.renderOrder = 2; s.add(me);
  // mancha de sol en el piso: luz cálida aditiva con borde suave
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute(piso, 3)); gp.setAttribute('uv', new THREE.Float32BufferAttribute(uvp, 2));
  const mp = new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color(0xffd9a6) }, fuerza: { value: .42 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 color; uniform float fuerza; varying vec2 vUv; void main(){ vec2 e = min(vUv, 1. - vUv); float a = smoothstep(0., .08, e.x) * smoothstep(0., .05, e.y); gl_FragColor = vec4(color * fuerza * a, 1.); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const mancha = new THREE.Mesh(gp, mp); mancha.userData.sinAO = true; mancha.renderOrder = 2; s.add(mancha);
  let polvo = null;
  if (!MOVIL) {
    const n = 420, pp = new Float32Array(n * 3), base = [];
    for (let i = 0; i < n; i++) { const [x, y0, y1, z0, z1] = panos[(az() * panos.length) | 0], y = en(y0, y1), t = en(.1, .9) * y / -dir.y; base.push([x + dir.x * t, y + dir.y * t, en(z0, z1) + dir.z * t, az() * 6]); }
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const cg = cv.getContext('2d'), gr = cg.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,240,210,1)'); gr.addColorStop(1, 'rgba(255,240,210,0)'); cg.fillStyle = gr; cg.fillRect(0, 0, 32, 32);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    polvo = new THREE.Points(pg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 1.6, sizeAttenuation: false, transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending }));
    polvo.userData.base = base; polvo.userData.sinAO = true; s.add(polvo);
  }
  return { me, polvo };
}

/* la ciudad por el ventanal (la misma de Sim RCD): calles, edificios de ladrillo y vidrio, árboles, carros y los cerros, en 3D,
   fotografiada una sola vez con una cámara en perspectiva puesta en la ventana. Esa foto va en un plano detrás del vidrio. */
function fotoCiudad(sol, ancho, alto) {
  const OX = -17, OZ = -30, B = 44, ALTO = 15, HZ = .0016;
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
  const pc = new THREE.PerspectiveCamera(44, ancho / alto, .5, 6000); pc.position.copy(ojo); pc.rotation.set(0, Math.PI / 2, 0, 'YXZ'); pc.rotateX(-.04); pc.updateMatrixWorld();
  const px = MOVIL ? 1024 : 2048, rt = new THREE.WebGLRenderTarget(px, Math.round(px * alto / ancho), { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const antes = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(esc, pc); renderer.setRenderTarget(antes);
  esc.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return rt.texture;
}

function ciudadPorVentana(s, V, sol) {
  const d = 1.2, z0 = V.z0 - d - .25, z1 = V.z1 - d + .25, y0 = V.y0 - d - .25, y1 = V.y1 - d + .25, ancho = z1 - z0, alto = y1 - y0;
  const t = fotoCiudad(sol, ancho, alto), m = new THREE.MeshBasicMaterial({ map: t, color: 0xbcbcbc, fog: false });
  const me = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), m); en3(me, V.x - d, (y0 + y1) / 2, (z0 + z1) / 2, 0, Math.PI / 2); me.userData.sinAO = true; s.add(me);
}

/* ---------- puesto de trabajo ----------
   Isla de escritorios enfrentados, con panel divisor en el medio. lado = -1: quien trabaja queda al norte (z negativo), mirando a +z;
   lado = +1: al sur, mirando a -z. (u, v) son coordenadas del puesto: u a lo largo de x, v la distancia desde el divisor hacia quien trabaja. */
const ALTO_MESA = .75;
function monitor(est, s, x, z, r, tPant, ancho = .56) {
  const g = new THREE.Group(); g.position.set(x, ALTO_MESA, z); g.rotation.y = r;
  g.add(caja(.22, .012, .16, M.plast, 0, .006, 0, { r: .004 }));                  // base
  g.add(caja(.045, .3, .025, M.plast, 0, .16, -.045));                             // brazo
  const alto = ancho * .58;
  g.add(caja(ancho, alto, .025, M.plast, 0, .2 + alto / 2, -.02, { r: .006 }));     // carcasa
  g.add(caja(ancho * .4, alto * .4, .04, M.plast, 0, .2 + alto / 2, -.045, { r: .01 }));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(ancho - .02, alto - .03), new THREE.MeshStandardMaterial({ map: tPant, emissive: 0xffffff, emissiveMap: tPant, emissiveIntensity: .62, roughness: .3, envMapIntensity: .3 }));
  p.position.set(0, .2 + alto / 2 + .006, -.0065); p.castShadow = false; g.add(p);
  est.add(g);
}
function teclado(est, s, x, z, r) {
  const g = new THREE.Group(); g.position.set(x, ALTO_MESA, z); g.rotation.y = r;
  g.add(caja(.44, .018, .14, M.plastGris, 0, .009, 0, { r: .005 }));
  const t = new THREE.Mesh(new THREE.PlaneGeometry(.42, .125), mat({ map: texTeclado(), roughness: .6 })); en3(t, 0, .0185, 0, -Math.PI / 2); g.add(t);
  est.add(g);
}
function raton(est, x, z) { const m = new THREE.Mesh(new THREE.SphereGeometry(.03, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.plast); m.scale.set(1, .55, 1.6); en3(m, x, ALTO_MESA + .002, z); est.add(m);
  est.add(caja(.22, .003, .19, mat({ color: 0x2a3a2e, roughness: .9 }), x, ALTO_MESA + .0015, z, { sombra: false })); }
/* lámpara de escritorio LED (brazo articulado); la cabeza apunta hacia (hx, hz) */
function lampara(est, x, z, giro, col = M.blancoMetal) {
  const g = new THREE.Group(); g.position.set(x, ALTO_MESA, z); g.rotation.y = giro;
  g.add(cil(.07, .075, .02, col, 0, .01, 0, 20));
  const b1 = caja(.018, .42, .018, col, 0, 0, 0); b1.position.set(0, .22, .06); b1.rotation.x = .3; g.add(b1);
  const b2 = caja(.016, .36, .016, col, 0, 0, 0); b2.position.set(0, .43, .23); b2.rotation.x = -1.05; g.add(b2);
  g.add(en3(cil(.018, .018, .03, M.plast, 0, 0, 0, 10), 0, .4, .12, 0, 0, Math.PI / 2));
  const cab = caja(.07, .03, .26, col, 0, .36, .38, { r: .01 }); cab.rotation.x = .12; g.add(cab);
  const led = new THREE.Mesh(new THREE.PlaneGeometry(.05, .22), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff4e0).multiplyScalar(2.2) })); en3(led, 0, .343, .385, Math.PI / 2 + .12); led.castShadow = false; g.add(led);
  est.add(g);
}
function puesto(est, s, x, lado, k, op) {
  const Z = v => lado * v, rot = lado > 0 ? 0 : Math.PI;
  // pedestal (cajonera) bajo el escritorio, del lado de la lámpara
  est.add(caja(.4, .56, .55, M.melamina, x - .36, .29, Z(.4), { r: .006 }));
  for (let i = 0; i < 3; i++) { const yy = [.47, .32, .14][i], h = [.13, .13, .22][i]; est.add(caja(.38, .004, .005, mat({ color: 0xc9cac6, roughness: .5 }), x - .36, yy - h / 2 - .005 + .02, Z(.4) + lado * .278, { sombra: false })); est.add(caja(.12, .012, .012, M.aluClaro, x - .36, yy + .02, Z(.4) + lado * .284)); }
  est.add(cil(.02, .02, .02, M.plast, x - .5, .01, Z(.2))); est.add(cil(.02, .02, .02, M.plast, x - .22, .01, Z(.6)));
  // monitor, teclado, ratón, lámpara, papeles
  monitor(est, s, x + (op.monU || 0), Z(.17), rot, op.pantalla, op.ancho || .56);
  if (op.doble) monitor(est, s, x + .5, Z(.2), rot + (lado > 0 ? -.35 : .35), op.doble, .46);
  teclado(est, s, x, Z(.5), rot); raton(est, x + .26, Z(.5));
  lampara(est, x - .48, Z(.12), lado > 0 ? 0 : Math.PI);
  if (op.hojas) hojas(est, s, x + op.hojas[0], ALTO_MESA, Z(op.hojas[1]), en(-.4, .4), 3 + (az() * 3 | 0));
  if (op.taza) taza(est, x + op.taza[0], ALTO_MESA, Z(op.taza[1]), op.tazaCol || M.ceramica);
  if (op.planta) planta(s, est, x + op.planta[0], Z(op.planta[1]), 'mini', ALTO_MESA);
  if (op.portalapiz) { const u = op.portalapiz; est.add(cil(.035, .035, .1, M.plastGris, x + u[0], ALTO_MESA + .05, Z(u[1]), 14));
    for (let i = 0; i < 4; i++) est.add(en3(cil(.004, .004, .15, mat({ color: [0x1d4f7a, 0xc8302a, 0x1d1d1d, 0xe8b923][i], roughness: .4 }), 0, 0, 0, 6), x + u[0] + en(-.015, .015), ALTO_MESA + .13, Z(u[1]) + en(-.015, .015), en(-.2, .2), 0, en(-.2, .2))); }
  if (op.telefono) { const u = op.telefono, g = new THREE.Group(); g.position.set(x + u[0], ALTO_MESA, Z(u[1])); g.rotation.y = rot + .25;
    g.add(caja(.2, .05, .18, M.plast, 0, .03, 0, { r: .01 })); g.add(caja(.05, .04, .18, M.plastGris, -.07, .07, 0, { r: .015 }));
    g.add(caja(.08, .002, .05, mat({ color: 0x9fc0d8, roughness: .3 }), .04, .056, -.03, { sombra: false })); est.add(g); }
  if (op.carpeta) { const u = op.carpeta; est.add(en3(caja(.25, .02, .32, mat({ color: u[2], roughness: .6 }), 0, 0, 0, { r: .004 }), x + u[0], ALTO_MESA + .01, Z(u[1]), 0, en(-.3, .3))); }
  if (op.libreta) { const u = op.libreta; est.add(en3(caja(.15, .012, .21, mat({ color: 0x1d1d1d, roughness: .7 }), 0, 0, 0, { r: .003 }), x + u[0], ALTO_MESA + .006, Z(u[1]), 0, .2));
    const h = new THREE.Mesh(new THREE.PlaneGeometry(.13, .19), mat({ map: texHoja(), roughness: .9 })); en3(h, x + u[0], ALTO_MESA + .0125, Z(u[1]), -Math.PI / 2, 0, .2); s.add(h); }
  if (op.notas) for (let i = 0; i < 3; i++) est.add(caja(.076, .004, .076, mat({ color: [0xffe36e, 0x9fe3a6, 0xff9fb8][i], roughness: .8 }), x + op.notas[0] + i * .015, ALTO_MESA + .002 + i * .004, Z(op.notas[1]) + i * .01, { sombra: false }));
  // silla, un poco corrida y girada (no todas iguales)
  silla(est, x + (op.sillaU || 0), Z(1.12 + (op.sillaV || 0)), (lado > 0 ? Math.PI : 0) + (op.sillaR || 0), k % 3 === 1 ? M.telaVerde : M.tela);
}

/* ---------- la oficina ---------- */
export function construir(K) {
  ({ THREE } = K); ({ mat, caja, cil, plano, fundir } = K.geo);
  renderer = K.motor.renderer; ANISO = K.motor.ANISO || 4; MOVIL = !!K.MOVIL; Q = MOVIL ? .5 : 1;
  sem = 1717; PLANTAS.length = 0; materiales();
  const s = new THREE.Group(); s.name = 'oficina';
  const est = new THREE.Group();
  const W = 8.6, D = 6.8, H = 2.9, T = .2, xO = -W / 2, zN = -D / 2;

  /* ---- losa, porcelanato y alfombra modular bajo la isla de puestos ---- */
  est.add(caja(W + T, .3, D + T, M.losa, -T / 2, -.17, -T / 2, { sombra: false }));
  est.add(caja(W, .02, D, M.piso, 0, -.01, 0, { sombra: false }));
  const AX0 = -3.0, AX1 = .7, AZ0 = -1.75, AZ1 = 1.75;
  est.add(caja(AX1 - AX0, .008, AZ1 - AZ0, M.alfombra, (AX0 + AX1) / 2, .004, (AZ0 + AZ1) / 2, { sombra: false }));
  for (const [w, d, x, z] of [[AX1 - AX0, .03, (AX0 + AX1) / 2, AZ0], [AX1 - AX0, .03, (AX0 + AX1) / 2, AZ1], [.03, AZ1 - AZ0, AX0, 0], [.03, AZ1 - AZ0, AX1, 0]])
    est.add(caja(w, .009, d, M.aluClaro, x, .0045, z, { sombra: false }));

  /* ---- muros con zócalo, remate de corte y ventanal al occidente ---- */
  est.add(caja(W + T, H, T, M.muroVerde, -T / 2, H / 2, zN - T / 2));
  const v0 = -2.3, v1 = 2.6, ys = .82, yh = 2.45;
  est.add(caja(T, H, v0 - zN, M.muroB, xO - T / 2, H / 2, (zN + v0) / 2));
  est.add(caja(T, H, D / 2 - v1, M.muroB, xO - T / 2, H / 2, (v1 + D / 2) / 2));
  est.add(caja(T, ys, v1 - v0, M.muroB, xO - T / 2, ys / 2, (v0 + v1) / 2));
  est.add(caja(T, H - yh, v1 - v0, M.muroB, xO - T / 2, (H + yh) / 2, (v0 + v1) / 2));
  const rem = M.remate, rT = T + .03;
  est.add(caja(W + T + .03, .06, rT, rem, -T / 2, H + .028, zN - T / 2, { r: .012 }));
  est.add(caja(rT, .06, D + T + .03, rem, xO - T / 2, H + .028, -T / 2, { r: .012 }));
  est.add(caja(.03, H + .34, rT, rem, W / 2 + .012, H / 2 - .15, zN - T / 2, { r: .008 }));
  est.add(caja(rT, H + .34, .03, rem, xO - T / 2, H / 2 - .15, D / 2 + .012, { r: .008 }));
  for (const [w, d, x, z] of [[W, .02, 0, zN + .01], [.02, v0 - zN, xO + .01, (zN + v0) / 2], [.02, D / 2 - v1, xO + .01, (v1 + D / 2) / 2], [.02, v1 - v0, xO + .01, (v0 + v1) / 2]]) {
    est.add(caja(w, .1, d, M.zocalo, x, .05, z, { r: .004 }));
    est.add(caja(w === .02 ? .004 : w, .006, w === .02 ? d : .004, mat({ color: 0x3a342e, roughness: .9 }), x + (w === .02 ? -.008 : 0), .103, z + (w === .02 ? 0 : -.008), { sombra: false })); }
  for (const [w, d, x, z] of [[W, .05, 0, zN + .025], [.05, D, xO + .025, 0]]) est.add(caja(w, .07, d, M.blanco, x, H - .035, z));
  // ventanal: marco de aluminio negro, montantes, travesaño, alféizar de piedra y persianas enrollables
  const xv = xO - T / 2;
  for (const y of [ys + .03, yh - .03, 2.05]) est.add(caja(.1, .06, v1 - v0, M.alu, xv, y, (v0 + v1) / 2));
  const paños = 4, pw = (v1 - v0) / paños;
  for (let i = 0; i <= paños; i++) est.add(caja(.1, yh - ys, .055, M.alu, xv, (ys + yh) / 2, v0 + i * pw));
  est.add(caja(.26, .035, v1 - v0 + .12, mat({ color: 0xdcd8d0, roughness: .3 }), xO + .03, ys + .015, (v0 + v1) / 2));
  const vid = new THREE.Mesh(new THREE.PlaneGeometry(v1 - v0, yh - ys), M.vidrio); en3(vid, xv, (ys + yh) / 2, (v0 + v1) / 2, 0, Math.PI / 2); vid.castShadow = false; vid.userData.sinAO = true; s.add(vid);
  est.add(caja(.1, .09, v1 - v0, M.blanco, xO + .06, yh + .02, (v0 + v1) / 2));
  const persiana = { 0: .5, 1: .22, 3: .62 };
  for (const [i, baja] of Object.entries(persiana)) { est.add(caja(.012, baja, pw - .04, M.cortina, xO + .08, yh - .03 - baja / 2, v0 + (+i + .5) * pw)); est.add(caja(.025, .025, pw - .05, M.alu, xO + .08, yh - .03 - baja, v0 + (+i + .5) * pw)); }

  /* ---- mueble bajo bajo el ventanal: AZ, plantas y cosas de los puestos ---- */
  const mbx = xO + .23, mbd = .42, mz0 = -1.95, mz1 = 1.75, mbh = .7;
  est.add(caja(mbd, mbh - .03, mz1 - mz0, M.melamina, mbx, (mbh - .03) / 2 + .02, (mz0 + mz1) / 2, { r: .006 }));
  est.add(caja(mbd + .02, .03, mz1 - mz0 + .02, M.roble, mbx, mbh - .015 + .02, (mz0 + mz1) / 2, { r: .004 }));
  for (let i = 1; i < 4; i++) est.add(caja(.004, mbh - .1, .004, mat({ color: 0xc9cac6, roughness: .5 }), mbx + mbd / 2 + .001, mbh / 2 + .02, mz0 + i * (mz1 - mz0) / 4, { sombra: false }));
  for (let i = 0; i < 4; i++) est.add(caja(.012, .14, .012, M.aluClaro, mbx + mbd / 2 + .008, .5, mz0 + (i + .5) * (mz1 - mz0) / 4 + .2));
  const TOPE = mbh + .02;
  // AZ de colores de pie, con lomo
  { const libros = [], d = new THREE.Object3D(), col = new THREE.Color(); let zz = -.15;
    for (let i = 0; i < 5; i++) { const w = .075; libros.push([mbx - .02, TOPE + .16, zz + w / 2, [0x2d5b1c, 0x1d4f7a, 0xc8302a, 0xe8b923, 0x2d5b1c, 0x1d4f7a, 0xe9e5dc, 0x2d5b1c, 0x8c6a3e][i]]); zz += w + .004; }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.28, .32, .07), new THREE.MeshStandardMaterial({ roughness: .6 }), libros.length);
    libros.forEach(([x, y, z, c], i) => { d.position.set(x, y, z); d.rotation.set(i === 8 ? .12 : 0, 0, 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, col.setHex(c).offsetHSL(0, 0, en(-.04, .04))); });
    im.castShadow = im.receiveShadow = true; s.add(im);
    const et = new THREE.InstancedMesh(new THREE.PlaneGeometry(.04, .12), mat({ color: 0xf4f2ea, roughness: .8 }), libros.length);
    libros.forEach(([x, y, z], i) => { d.position.set(x + .141, y + .04, z); d.rotation.set(0, Math.PI / 2, 0); d.updateMatrix(); et.setMatrixAt(i, d.matrix); }); s.add(et); }
  planta(s, est, mbx, -1.55, 'chica', TOPE, .8);

  /* ---- muro norte: archivador, estación de café con cartelera, botellón, punto ecológico (espacio), multifuncional ---- */
  // archivador metálico de 4 gavetas
  const arX = -3.32, arW = .5, arD = .62, arH = 1.34, arZ = zN + arD / 2 + .02;
  est.add(caja(arW, arH, arD, M.archivador, arX, arH / 2, arZ, { r: .008 }));
  for (let i = 0; i < 4; i++) { const yy = .17 + i * .325, fz = arZ + arD / 2;
    est.add(caja(arW - .03, .3, .012, M.archivador, arX, yy + .01, fz + .004, { r: .004 }));
    est.add(caja(.2, .022, .03, M.aluClaro, arX, yy + .07, fz + .02, { r: .006 }));
    est.add(caja(.09, .04, .004, mat({ color: 0xf4f2ea, roughness: .8 }), arX, yy + .12, fz + .012, { sombra: false })); }

  // estación de café: credenza blanca con tablero de roble
  const cfX = -1.75, cfW = 1.7, cfD = .5, cfZ = zN + cfD / 2 + .03, cfH = .74;
  est.add(caja(cfW, cfH - .03, cfD, M.melamina, cfX, (cfH - .03) / 2, cfZ, { r: .006 }));
  est.add(caja(cfW + .02, .03, cfD + .02, M.roble, cfX, cfH - .015, cfZ, { r: .004 }));
  for (let i = 0; i < 4; i++) { est.add(caja(.004, cfH - .1, .004, mat({ color: 0xc9cac6, roughness: .5 }), cfX - cfW / 2 + (i + 1) * cfW / 5, cfH / 2, cfZ + cfD / 2 + .001, { sombra: false })); }
  for (let i = 0; i < 4; i++) est.add(caja(.012, .14, .012, M.aluClaro, cfX - cfW / 2 + (i + .5) * cfW / 4 + .16, cfH - .16, cfZ + cfD / 2 + .008));
  est.add(caja(cfW - .04, .06, .04, mat({ color: 0x2a2a2a, roughness: .8 }), cfX, .03, cfZ + cfD / 2 - .05, { sombra: false }));
  // microondas, greca, termo, bandeja con pocillos, azucarera, vasos desechables y servilletas
  { const x = cfX - .55, y = cfH;
    est.add(caja(.48, .28, .36, mat({ color: 0x2a2d30, roughness: .35, metalness: .3 }), x, y + .14, cfZ - .04, { r: .015 }));
    est.add(caja(.3, .2, .005, mat({ color: 0x101214, roughness: .1 }), x - .05, y + .14, cfZ + .142, { sombra: false }));
    est.add(caja(.08, .2, .005, mat({ color: 0x4a4e52, roughness: .4 }), x + .17, y + .14, cfZ + .142, { sombra: false }));
    const pmw = new THREE.Mesh(new THREE.PlaneGeometry(.05, .02), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7fe08a).multiplyScalar(1.6) })); en3(pmw, x + .17, y + .24, cfZ + .146); s.add(pmw); }
  { const x = cfX - .02, y = cfH;   // greca (cafetera de filtro) con jarra
    est.add(caja(.22, .04, .26, M.plast, x, y + .02, cfZ - .04, { r: .01 }));
    est.add(caja(.22, .38, .1, M.plast, x, y + .19, cfZ - .13, { r: .02 }));
    est.add(caja(.22, .07, .24, M.plast, x, y + .36, cfZ - .05, { r: .015 }));
    est.add(torno([[0, 0], [.07, 0], [.075, .04], [.07, .14], [.05, .16], [0, .16]], new THREE.MeshPhysicalMaterial({ color: 0xd8e4e8, roughness: .05, transparent: true, opacity: .35 }), 18)); est.children[est.children.length - 1].position.set(x, y + .04, cfZ);
    est.add(cil(.068, .07, .07, mat({ color: 0x2b170c, roughness: .2 }), x, y + .08, cfZ, 18));
    est.add(cil(.077, .077, .025, M.plast, x, y + .2, cfZ, 18));
    const luz = new THREE.Mesh(new THREE.CircleGeometry(.008, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a3c).multiplyScalar(2) })); en3(luz, x + .07, y + .03, cfZ + .092); s.add(luz); }
  { const x = cfX + .45, z = cfZ - .08; est.add(caja(.34, .015, .24, M.plast, x, cfH + .008, z, { r: .006 }));
    for (const [dx, dz, c] of [[-.1, -.05, M.ceramica], [0, -.05, M.ceramicaVerde], [.1, -.05, M.ceramica], [-.06, .06, M.ceramica]]) { const t = torno([[0, 0], [.03, 0], [.038, .01], [.042, .095], [.039, .095], [.035, .012], [0, .012]], c, 18); en3(t, x + dx, cfH + .016, z + dz); est.add(t); } }
  est.add(torno([[0, 0], [.045, 0], [.05, .08], [.04, .1], [.012, .11], [0, .12]], M.ceramica, 18)); est.children[est.children.length - 1].position.set(cfX + .74, cfH, cfZ - .12);   // azucarera
  for (let i = 0; i < 1; i++) est.add(torno([[0, 0], [.026, 0], [.036, .16], [0, .16]], M.papel, 16)), est.children[est.children.length - 1].position.set(cfX + .74 - i * .08, cfH, cfZ + .05);   // vasos desechables apilados
  // cartelera de corcho sobre la estación de café
  const ctW = 1.6, ctH = .9, ctY = 1.62;
  est.add(caja(ctW + .05, ctH + .05, .025, M.aluClaro, cfX, ctY, zN + .013));
  const cart = new THREE.Mesh(new THREE.PlaneGeometry(ctW, ctH), mat({ map: texCartelera(), roughness: .95 })); cart.position.set(cfX, ctY, zN + .027); cart.receiveShadow = true; s.add(cart);
  for (const [px, py, c] of [[360, 82, 0xc8302a], [880, 80, 0xe8b923], [1300, 108, 0x2f6db0], [1400, 490, 0x4f8a2c]]) est.add(en3(cil(.012, .012, .02, mat({ color: c, roughness: .35 }), 0, 0, 0, 10), cfX - ctW / 2 + px / 1600 * ctW, ctY + ctH / 2 - py / 900 * ctH, zN + .037, Math.PI / 2));
  // botellón de agua
  const bwX = -.66, bwZ = zN + .22;
  est.add(caja(.32, .98, .32, M.plastClaro, bwX, .49, bwZ, { r: .02 }));
  est.add(caja(.2, .14, .04, mat({ color: 0x3a3e42, roughness: .4 }), bwX, .78, bwZ + .17));
  est.add(cil(.012, .012, .03, mat({ color: 0x2f6db0, roughness: .3 }), bwX - .05, .72, bwZ + .175, 8)); est.add(cil(.012, .012, .03, mat({ color: 0xc8302a, roughness: .3 }), bwX + .05, .72, bwZ + .175, 8));
  est.add(caja(.22, .02, .1, M.plastGris, bwX, .55, bwZ + .19));
  const bot = torno([[0, 0], [.13, 0], [.14, .04], [.14, .36], [.12, .42], [.04, .47], [.035, .5], [0, .5]], new THREE.MeshPhysicalMaterial({ color: 0x7fb6e0, roughness: .05, transparent: true, opacity: .55, depthWrite: false, envMapIntensity: 1.4 }), 24);
  en3(bot, bwX, 1.48, bwZ, Math.PI); bot.castShadow = false; s.add(bot);
  est.add(cil(.115, .115, .32, mat({ color: 0x9fd0f0, roughness: .1, transparent: true, opacity: .45 }), bwX, 1.24, bwZ, 20));
  est.add(caja(.04, .2, .06, M.plastClaro, bwX + .19, 1.0, bwZ));
  est.add(torno([[0, 0], [.025, 0], [.033, .12], [0, .12]], M.papel, 14)); est.children[est.children.length - 1].position.set(bwX + .19, 1.1, bwZ);

  // ESPACIO DEL PUNTO ECOLÓGICO (2,6 m × 0,7 m) entre el botellón y la multifuncional: lo arma otro frente
  const PX = 1.14, PZ = zN + .38;

  // multifuncional grande con su mueble, bandejas de papel, alimentador y panel táctil
  const imX = 3.36, imZ = zN + .38, imW = .66, imD = .6;
  { const gris = mat({ color: 0xe2e3e0, roughness: .45 }), osc = M.plastGris;
    est.add(caja(imW, .44, imD, gris, imX, .26, imZ, { r: .01 }));                            // gabinete con dos bandejas
    est.add(caja(imW, .05, imD - .04, osc, imX, .02, imZ, { sombra: false }));
    for (let i = 0; i < 4; i++) { const yy = .14 + i * .145; est.add(caja(imW - .02, .004, .005, mat({ color: 0x8c8f92, roughness: .5 }), imX, yy + .065, imZ + imD / 2 + .002, { sombra: false })); est.add(caja(.16, .025, .02, osc, imX, yy + .03, imZ + imD / 2 + .01, { r: .006 })); }
    est.add(caja(imW, .26, imD, gris, imX, .61, imZ, { r: .01 }));                            // cuerpo con dos bandejas más
    est.add(caja(imW - .02, .12, imD - .08, mat({ color: 0x1c1e20, roughness: .6 }), imX, .8, imZ - .02));   // salida interna (oscura)
    est.add(caja(imW, .05, imD, gris, imX - .0, .76, imZ - .0, { r: .006 }));
    hojas(est, s, imX - .04, .785, imZ + .02, Math.PI / 2 + .05, 3);                           // hojas recién impresas
    est.add(caja(imW, .14, imD, gris, imX, .93, imZ, { r: .012 }));                           // escáner
    est.add(caja(imW - .14, .09, imD - .12, gris, imX - .02, 1.045, imZ - .04, { r: .012 }));  // alimentador automático
    est.add(caja(imW - .2, .01, .22, osc, imX - .02, 1.095, imZ + .04));
    hojas(est, s, imX - .02, 1.1, imZ + .04, Math.PI / 2, 2);
    est.add(caja(.05, .16, imD - .1, gris, imX + imW / 2 + .02, .62, imZ, { r: .01 }));      // bandeja manual (bypass)
    // panel táctil inclinado
    const pg = new THREE.Group(); pg.position.set(imX + .14, 1.0, imZ + imD / 2 + .03); pg.rotation.x = -.85; est.add(pg);
    pg.add(caja(.3, .2, .03, osc, 0, 0, 0, { r: .01 }));
    const pan = new THREE.Mesh(new THREE.PlaneGeometry(.24, .15), new THREE.MeshStandardMaterial({ map: texPanelImpresora(), emissive: 0xffffff, emissiveMap: texPanelImpresora(), emissiveIntensity: .7, roughness: .25 })); pan.position.set(-.015, 0, .0155); pg.add(pan);
    est.add(caja(.18, .05, .035, M.plast, imX - .16, .95, imZ + imD / 2 + .01, { sombra: false }));   // logo y botón
  }
  const ledImp = new THREE.Mesh(new THREE.CircleGeometry(.009, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x48ff7a).multiplyScalar(2.2) }));
  en3(ledImp, imX + .3, .985, imZ + imD / 2 + .02); s.add(ledImp);
  // mesita de resmas y tóner al lado de la impresora
  const msX = 4.04, msZ = zN + .32, msH = .7;
  est.add(caja(.48, .03, .48, M.roble, msX, msH - .015, msZ, { r: .004 }));
  est.add(caja(.44, .5, .44, M.melamina, msX, .3, msZ, { r: .006 }));
  est.add(caja(.44, .02, .44, M.melamina, msX, .03, msZ));
  { const rm = mat({ map: texResma(), roughness: .8 });
    for (let i = 0; i < 3; i++) { const r = caja(.216, .052, .28, M.papel, 0, 0, 0); r.material = [M.papel, M.papel, M.papel, M.papel, rm, M.papel]; en3(r, msX - .08, msH + .026 + i * .053, msZ - .08, 0, en(-.08, .08)); s.add(r); }
    for (let i = 0; i < 2; i++) { const r = caja(.216, .052, .28, M.papel, 0, 0, 0); r.material = [M.papel, M.papel, M.papel, M.papel, rm, M.papel]; en3(r, msX, .07 + i * .053, msZ + .02, 0, en(-.1, .1)); s.add(r); } }
  est.add(caja(.4, .3, .3, M.carton, msX - .02, .15, msZ + .5, { r: .004 }));                   // caja de resmas en el piso
  est.add(caja(.4, .005, .3, mat({ color: 0x9a7a50, roughness: .9 }), msX - .02, .302, msZ + .5, { sombra: false }));
  // reloj de pared sobre la multifuncional (las agujas se mueven)
  const rlx = imX + .3, rly = 2.25;
  const rl = new THREE.Mesh(new THREE.CircleGeometry(.16, 32), mat({ map: texReloj(), roughness: .3 })); rl.position.set(rlx, rly, zN + .03); s.add(rl);
  est.add(en3(new THREE.Mesh(new THREE.TorusGeometry(.165, .014, 8, 32), M.acero), rlx, rly, zN + .03));
  const aguja = (l, w, c, z) => { const g = new THREE.Group(); g.position.set(rlx, rly, zN + z); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l + .02), new THREE.MeshBasicMaterial({ color: c })); m.position.y = l / 2 - .01; g.add(m); s.add(g); return g; };
  const agH = aguja(.08, .012, 0x222222, .034), agM = aguja(.12, .008, 0x222222, .036), agS = aguja(.13, .003, 0xc8302a, .038);
  // letrero de la empresa en el muro verde, sobre el botellón
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(.9, .32), new THREE.MeshStandardMaterial({ map: (() => { const [c, g] = lienzo(720, 256); g.clearRect(0, 0, 720, 256);
    g.fillStyle = '#2d5b1c'; g.beginPath(); g.arc(110, 128, 92, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `800 110px ${FUENTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', 110, 134);
    g.fillStyle = '#2d4a24'; g.font = `800 132px ${FUENTE}`; g.textAlign = 'left'; g.fillText('maat', 230, 120); g.fillStyle = '#4f6b45'; g.font = `600 34px ${FUENTE}`; g.fillText('gestión de residuos', 236, 206); return tex(c, { rep: false }); })(), transparent: true, roughness: .5 }));
  logo.position.set(-.3, 2.2, zN + .012); s.add(logo);

  /* ---- isla de seis puestos: escritorios enfrentados con panel divisor ---- */
  const IX = [-1.75, -.55], DW = 1.2, DD = .75;
  const bx0 = IX[0] - DW / 2, bx1 = IX[1] + DW / 2;
  for (const lado of [-1, 1]) for (const x of IX) {
    est.add(caja(DW - .006, .025, DD, M.roble, x, ALTO_MESA - .0125, lado * DD / 2, { r: .004 }));
    est.add(caja(DW - .006, .004, DD, M.melamina, x, ALTO_MESA - .027, lado * DD / 2, { sombra: false }));
  }
  // estructura blanca: patas en marco, viga central con bandeja de cables
  for (const x of [bx0 + .03, IX[0] + DW / 2, bx1 - .03]) {
    for (const sz of [-1, 1]) est.add(caja(.05, ALTO_MESA - .04, .05, M.blancoMetal, x, (ALTO_MESA - .04) / 2, sz * (DD - .06)));
    est.add(caja(.05, .03, DD * 2 - .06, M.blancoMetal, x, ALTO_MESA - .055, 0));
    est.add(caja(.06, .025, DD * 2 - .02, M.blancoMetal, x, .0125, 0));
  }
  est.add(caja(bx1 - bx0 - .06, .05, .06, M.blancoMetal, (bx0 + bx1) / 2, ALTO_MESA - .07, 0));
  est.add(caja(bx1 - bx0 - .1, .08, .16, mat({ color: 0x5a5e62, roughness: .5, metalness: .4 }), (bx0 + bx1) / 2, ALTO_MESA - .14, 0));
  // panel divisor tapizado (verde salvia) con perfil de aluminio y portalápices de riel
  const pdH = .4;
  est.add(caja(bx1 - bx0 - .04, pdH, .035, M.telaPanel, (bx0 + bx1) / 2, ALTO_MESA + pdH / 2 + .005, 0, { r: .008 }));
  est.add(caja(bx1 - bx0 - .03, .018, .04, M.aluClaro, (bx0 + bx1) / 2, ALTO_MESA + pdH + .012, 0, { r: .004 }));
  for (const x of IX) for (const sz of [-1, 1]) est.add(caja(.012, pdH - .02, .045, M.aluClaro, x + DW / 2 - .02, ALTO_MESA + pdH / 2, 0));
  // pantallas
  const PG = K.tex.texDinamica(512, 300); pintarGrafico(PG, 0);
  const pant = { hoja: texPantalla('hoja'), correo: texPantalla('correo'), texto: texPantalla('texto'), plano: texPantalla('plano'), video: texPantalla('video') };
  // los seis puestos: cada uno con lo suyo (para que no se vean iguales)
  const P = [
    // fila norte (la cámara ve el respaldo de sus monitores)
    [IX[0], -1, { pantalla: pant.correo, hojas: [-.28, .36], sillaR: .18, sillaU: .05 }],
    [IX[1], -1, { pantalla: PG.t, taza: [.3, .3], sillaR: -.12, sillaV: .08 }],
    // fila sur (de espaldas a la cámara: se ven sus pantallas)
    [IX[0], 1, { pantalla: pant.texto, planta: [.45, .1], sillaR: -.25, sillaV: .1 }],
    [IX[1], 1, { pantalla: pant.hoja, libreta: [.35, .32], sillaR: .2 }],
  ];
  P.forEach(([x, lado, op], k) => puesto(est, s, x, lado, k, op));
  // vapor del café de los puestos y de la greca
  const vapores = [[IX[1] + .3, ALTO_MESA + .09, -.3], [cfX - .02, cfH + .25, cfZ]];

  /* ---- mesa del café (rincón de pausa): mesa redonda alta, tres taburetes y una planta ---- */
  const mcX = 2.2, mcZ = 2.3, mcH = .74;
  est.add(cil(.42, .42, .03, M.roble, mcX, mcH - .015, mcZ, 40));
  est.add(cil(.42, .42, .006, M.melamina, mcX, mcH - .033, mcZ, 40));
  est.add(cil(.03, .03, mcH - .05, M.acero, mcX, (mcH - .03) / 2, mcZ, 12));
  est.add(cil(.26, .28, .02, M.acero, mcX, .01, mcZ, 30));
  const sillaCafe = (x, z, r) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r;
    g.add(caja(.42, .03, .42, M.roble, 0, .46, 0, { r: .012 }));
    const resp = caja(.42, .2, .025, M.roble, 0, .72, -.2, { r: .01 }); resp.rotation.x = -.1; g.add(resp);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = cil(.012, .012, .46, M.acero, sx * .18, .23, sz * .18, 8); p.rotation.set(sz * .05, 0, -sx * .05); g.add(p); }
    for (const sx of [-1, 1]) { const p = cil(.01, .01, .28, M.acero, sx * .18, .6, -.19, 8); g.add(p); }
    est.add(g); };
  sillaCafe(mcX - .6, mcZ - .15, Math.PI / 2 - .1); sillaCafe(mcX + .45, mcZ + .4, Math.PI * 1.3);
  taza(est, mcX + .18, mcH, mcZ - .1, M.ceramicaVerde);
  planta(s, est, 3.95, 2.85, 'monstera');
  // sofá de dos puestos (azul petróleo) con cojines, mesa de centro de roble con revistas
  const sfX = 3.05, sfZ = -.55, telaSofa = mat({ map: texTela(), color: 0x3d5f6c, roughness: .95 });
  { const g = new THREE.Group(); g.position.set(sfX, 0, sfZ);
    g.add(caja(1.7, .2, .78, telaSofa, 0, .3, 0, { r: .05 }));
    for (const sx of [-1, 1]) g.add(caja(.78, .13, .66, telaSofa, sx * .4, .46, .05, { r: .05 }));
    g.add(caja(1.7, .42, .18, telaSofa, 0, .6, -.3, { r: .06 }));
    for (const sx of [-1, 1]) g.add(caja(.16, .3, .78, telaSofa, sx * .85, .5, 0, { r: .05 }));
    for (const [sx, c] of [[-1, 0xe0b04a], [1, 0xe9e2d4]]) { const co = caja(.4, .36, .12, mat({ map: texTela(), color: c, roughness: .95 }), sx * .52, .66, -.16, { r: .05 }); co.rotation.set(-.25, sx * -.2, sx * .08); g.add(co); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cil(.02, .015, .2, M.roble, sx * .78, .1, sz * .32, 8));
    est.add(g); }
  const mdX = sfX, mdZ = .45;
  est.add(caja(1.0, .035, .55, M.roble, mdX, .4, mdZ, { r: .01 }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) est.add(caja(.03, .38, .03, M.acero, mdX + sx * .45, .19, mdZ + sz * .23));
  est.add(caja(.94, .02, .5, M.acero, mdX, .12, mdZ));
  for (let i = 0; i < 1; i++) est.add(en3(caja(.22, .008, .29, mat({ color: [0xc8302a, 0x2f6db0, 0xf4f2ea][i], roughness: .6 }), 0, 0, 0), mdX - .25 + i * .03, .422 + i * .009, mdZ + i * .02, 0, en(-.3, .3)));
  planta(s, est, xO + .38, zN + .38, 'monstera');

  /* ---- sombras de contacto y oclusión en los rincones ---- */
  const sillasXZ = P.map(([x, lado, op]) => [x + (op.sillaU || 0), lado * (1.12 + (op.sillaV || 0))]);
  manchas(s, [[(bx0 + bx1) / 2, 0, bx1 - bx0 + .4, DD * 2 + .3, .011]], .5);
  manchas(s, [
    ...sillasXZ.map(([x, z]) => [x, z, .8, .8, .011]),
    ...P.map(([x, lado]) => [x - .36, lado * .4, .55, .7, .011]),
    [arX, arZ + .04, arW + .3, arD + .3], [cfX, cfZ + .04, cfW + .3, cfD + .35], [bwX, bwZ + .03, .5, .5], [imX + .02, imZ + .03, imW + .35, imD + .35], [msX, msZ, .66, .66], [msX - .02, msZ + .5, .58, .48],
    [mbx + .02, (mz0 + mz1) / 2, mbd + .3, mz1 - mz0 + .3], [mcX, mcZ, 1.0, 1.0], [mcX - .6, mcZ - .15, .55, .55], [mcX + .45, mcZ + .4, .55, .55],
    [3.95, 2.85, .82, .82], [sfX, sfZ, 2.0, 1.05], [mdX, mdZ, 1.25, .8], [xO + .38, zN + .38, .82, .82]], .74);
  const finos = [];
  for (const [x, z] of sillasXZ) for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 + .3; finos.push([x + Math.sin(a) * .3, z + Math.cos(a) * .3, .09, .09, .011]); }
  for (const x of [bx0 + .03, IX[0] + DW / 2, bx1 - .03]) finos.push([x, 0, .14, DD * 2, .011]);
  finos.push([mcX, mcZ, .62, .62]);
  manchas(s, finos, .82);
  const piso = g => g.rotateX(-Math.PI / 2);
  franja(s, W, .5, 0, .002, zN + .25, piso, .5);
  franja(s, D, .5, xO + .25, .002, 0, g => { piso(g); g.rotateY(Math.PI / 2); }, .5);
  franja(s, W, .32, 0, .16, zN + .002, g => g.rotateZ(Math.PI), .3);
  franja(s, D, .32, xO + .002, .16, 0, g => { g.rotateZ(Math.PI); g.rotateY(Math.PI / 2); }, .3);
  franja(s, .5, H, xO + .25, H / 2, zN + .002, g => g.rotateZ(Math.PI / 2), .22);
  franja(s, .5, H, xO + .002, H / 2, zN + .25, g => { g.rotateZ(-Math.PI / 2); g.rotateY(Math.PI / 2); }, .22);

  /* ---- se funde lo fijo ---- */
  s.add(fundir(est));

  /* ---- luz: la ventana y una luz cálida de relleno sobre los puestos (sin sombras propias) ---- */
  const dirSol = new THREE.Vector3(8, -6.2, 2.4).normalize(), panos = [];
  for (let i = 0; i < paños; i++) { const z0 = v0 + i * pw + .035, z1 = v0 + (i + 1) * pw - .035, techo = persiana[i] ? yh - .03 - persiana[i] : yh - .06;
    if (techo > 2.08) { panos.push([xO, 2.08, techo, z0, z1]); panos.push([xO, ys + .06, 2.02, z0, z1]); } else panos.push([xO, ys + .06, Math.min(techo, 2.02), z0, z1]); }
  const haz = hacesDeSol(s, dirSol, panos);
  ciudadPorVentana(s, { x: xv - .01, y0: ys + .06, y1: yh - .06, z0: v0 + .03, z1: v1 - .03 }, dirSol);
  const relleno = new THREE.PointLight(0xffe6c8, MOVIL ? 1.0 : 1.2, 7, 1.6); relleno.position.set(-1.0, 2.6, .2); s.add(relleno);
  const ventana = new THREE.PointLight(0xffe2bc, MOVIL ? 1.1 : 1.6, 5, 1.6); ventana.position.set(xO + .5, 1.7, .2); s.add(ventana);

  /* ---- vida: vapor, reloj, pantalla de indicadores, led de la impresora, hojas que se mecen y polvo en la luz ---- */
  const vt = texVapor(), vap = [];
  if (!MOVIL) for (const [x, y, z] of vapores) for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: vt, transparent: true, depthWrite: false, opacity: 0 })); sp.userData = { x, y, z, f: i / 3, sinAO: true }; sp.scale.setScalar(.06); s.add(sp); vap.push(sp); }
  const pv = new THREE.Vector3();
  let tg = 0, tt = 0;
  const animar = (dt, t) => {
    tt += dt;
    for (const sp of vap) { const u = (tt * .35 + sp.userData.f) % 1; sp.position.set(sp.userData.x + Math.sin(u * 6 + sp.userData.f * 9) * .015, sp.userData.y + u * .22, sp.userData.z); sp.material.opacity = Math.sin(u * Math.PI) * .35; sp.scale.setScalar(.04 + u * .09); }
    const d = new Date(), seg = d.getSeconds() + d.getMilliseconds() / 1000, min = d.getMinutes() + seg / 60, hor = (d.getHours() % 12) + min / 60;
    agS.rotation.z = -seg / 60 * Math.PI * 2; agM.rotation.z = -min / 60 * Math.PI * 2; agH.rotation.z = -hor / 12 * Math.PI * 2;
    tg += dt; if (tg > .5) { tg = 0; pintarGrafico(PG, tt); }
    ledImp.material.color.setHex(Math.sin(tt * 3) > .2 ? 0x48ff7a : 0x0a3a18).multiplyScalar(2.2);
    haz.me.material.uniforms.t.value = tt;
    if (haz.polvo) { const p = haz.polvo.geometry.attributes.position; haz.polvo.userData.base.forEach(([x, y, z, f], i) => p.setXYZ(i, x + Math.sin(tt * .13 + f) * .06, y + Math.sin(tt * .09 + f * 2) * .05, z + Math.cos(tt * .11 + f) * .06)); p.needsUpdate = true; }
    if (!MOVIL) for (const pl of PLANTAS) {      // la planta se mece apenas, girando alrededor de la base de su matera
      pl.im.rotation.set(Math.sin(tt * .5 + pl.f) * .008, 0, Math.sin(tt * .37 + pl.f * 2) * .008);
      pv.set(pl.x, pl.y, pl.z); pl.im.position.copy(pv).sub(pv.applyEuler(pl.im.rotation)); }
    void t;
  };
  s.traverse(o => { if (o.isMesh && o.material && !o.material.transparent) o.receiveShadow = true; });

  /* ---- lugares de los residuos: sobre los puestos, junto a la impresora, en la mesa del café, en el mueble del ventanal y en el piso ---- */
  const yM = ALTO_MESA + .002;
  const residuos = [
    { id: 'puesto-1', pos: [IX[0] + .44, yM, -.6] },
    { id: 'puesto-2', pos: [IX[1] + .44, yM, -.62] },
    { id: 'puesto-3', pos: [IX[0] - .34, yM, .6] },
    { id: 'puesto-4', pos: [IX[1] - .3, yM, .6] },
    { id: 'mesa-centro', pos: [mdX + .2, .418, mdZ + .02] },
    { id: 'impresora-mesita', pos: [msX + .1, msH + .002, msZ + .1] },
    { id: 'impresora-piso', pos: [imX - .1, 0, imZ + .62] },
    { id: 'cafe-greca', pos: [cfX + .4, cfH + .002, cfZ + .14] },
    { id: 'cafe-microondas', pos: [cfX - .95 + .2, cfH + .002, cfZ + .16] },
    { id: 'mesa-cafe', pos: [mcX - .1, mcH + .002, mcZ + .14] },
    { id: 'archivador', pos: [arX - .05, arH + .002, arZ + .16] },
    { id: 'ventanal-mueble', pos: [mbx + .02, TOPE + .002, .9] },
    { id: 'ventanal-mueble-2', pos: [mbx + .02, TOPE + .002, -.85] },
    { id: 'piso-puestos', pos: [.15, 0, 1.75] },
    { id: 'piso-pasillo', pos: [xO + .95, 0, -1.0] },
  ];

  return {
    grupo: s,
    camara: { target: [.1, .85, .1], zoom: 1, tam: 9.9 },
    residuos,
    punto: { pos: [PX, 0, PZ], rot: 0 },
    animar,
  };
}

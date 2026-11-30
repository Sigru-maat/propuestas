/* Lo que se construye y se usa en la obra. Cada pieza registra su huella para que nada se monte sobre nada,
   y las que se construyen tienen un avance de 0 a 1 que se dibuja por partes (placa, muros, cubierta, señal).
   Todo es procedural: texturas dibujadas en lienzo, láminas con su onda real, bultos abombados y escombro abollado. */
import { THREE, mat, caja, cil, plano, huella, quitarHuella, huellaRot, fundir } from './geo.js';
import { TX, texTexto, azar, entre } from './tex.js';
import { LOTE, PORTON, PEATONAL, PUNTOS, ZONAS, ARBOLES_ANDEN, ARBOL_LOTE, SUMIDEROS, CALLE } from './trazado.js';
import { Y_CALZADA } from './mundo.js';
import { ANISO, MOVIL } from './motor.js';
import { sfx } from './sonido.js';

/* =====================================================================================================
   Texturas propias de la obra (lienzo, sin imágenes). «m» = metros que cubre la textura.
   ===================================================================================================== */
const TC = {};
function tx(nombre, w, h, dib, { m = 1, color = true, rep = true } = {}) {
  if (TC[nombre]) return TC[nombre];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); dib(g, w, h);
  const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO; if (color) t.colorSpace = THREE.SRGBColorSpace; t.userData.metros = m; TC[nombre] = t; return t;
}
function prng(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function motas(g, w, h, n, colores, r, rmin, rmax, alfa) { for (let i = 0; i < n; i++) { g.globalAlpha = alfa * (.3 + .7 * r()); g.fillStyle = colores[(r() * colores.length) | 0]; const s = rmin + (rmax - rmin) * r(); g.fillRect(r() * w, r() * h, s, s); } g.globalAlpha = 1; }
function nubes(g, w, h, n, rgb, r, rmin, rmax, alfa) { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s = rmin + (rmax - rmin) * r(); const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, `rgba(${rgb},${alfa})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); } }
function chorreos(g, w, h, n, rgb, r, alfa, desde = 0) { for (let i = 0; i < n; i++) { const x = r() * w, an = 2 + r() * 10, la = h * (.15 + r() * .6); const gr = g.createLinearGradient(0, desde, 0, desde + la); gr.addColorStop(0, `rgba(${rgb},${alfa * (.4 + r() * .6)})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x, desde, an, la); } }

/* bloque de concreto de 40 × 20 cm con junta de mortero de 1 cm, trabado (1,2 m × 1,2 m) */
function dibBloque(g, w, h, relieve) {
  const r = prng(31), filas = 6, cols = 3, bw = w / cols, bh = h / filas, j = 7;
  g.fillStyle = relieve ? '#1c1c1c' : '#9d988d'; g.fillRect(0, 0, w, h);
  if (!relieve) motas(g, w, h, 6000, ['#857f75', '#b0aa9e', '#77716a'], r, .8, 2.2, .55);
  for (let f = 0; f < filas; f++) for (let i = -1; i <= cols; i++) {
    const x = i * bw + (f % 2 ? bw / 2 : 0), y = f * bh, v = (r() * 34 - 17) | 0, hv = (r() * 8 - 4) | 0;
    if (relieve) { g.fillStyle = `rgb(${205 + v},${205 + v},${205 + v})`; g.fillRect(x + j / 2, y + j / 2, bw - j, bh - j); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + j / 2, y + j / 2, bw - j, 2);
      // bordes despicados
      for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(30,30,30,.8)'; g.beginPath(); g.arc(x + j / 2 + (r() < .5 ? 0 : bw - j), y + j / 2 + r() * (bh - j), 2 + r() * 4, 0, 7); g.fill(); } }
    else { g.fillStyle = `rgb(${166 + v + hv},${162 + v},${153 + v - hv})`; g.fillRect(x + j / 2, y + j / 2, bw - j, bh - j);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + j / 2, y + j / 2, bw - j, 3);
      // la junta queda rehundida: sombra bajo cada bloque y a su derecha
      g.fillStyle = 'rgba(38,35,30,.6)'; g.fillRect(x + j / 2, y + bh - j / 2, bw - j + 3, 3); g.fillRect(x + bw - j / 2, y + j / 2, 3, bh - j + 2);
      g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x + j / 2, y + bh - j / 2 - 4, bw - j, 4);
      // esquinas despicadas y rebabas de mortero
      for (let k = 0; k < 2; k++) { g.fillStyle = 'rgba(70,66,58,.55)'; g.beginPath(); g.arc(x + j / 2 + (r() < .5 ? 2 : bw - j - 2), y + j / 2 + (r() < .5 ? 2 : bh - j - 2), 1.5 + r() * 3.5, 0, 7); g.fill(); }
      if (r() < .35) { g.fillStyle = 'rgba(205,200,190,.35)'; g.beginPath(); g.ellipse(x + r() * bw, y + bh - j / 2 - 2, 6 + r() * 14, 2 + r() * 3, 0, 0, 7); g.fill(); } }
  }
  // poros del bloque vibrado
  motas(g, w, h, 9000, relieve ? ['#7a7a7a', '#9a9a9a'] : ['#6f6a62', '#86817a', '#bbb6ac'], r, .8, 2.4, relieve ? .55 : .5);
  if (!relieve) { nubes(g, w, h, 22, '95,88,76', r, 20, 80, .2); nubes(g, w, h, 8, '210,205,195', r, 15, 50, .12); chorreos(g, w, h, 14, '70,66,58', r, .18, h * .05); }
}
const TXO = {
  bloque: () => tx('ob-bloque', 512, 512, (g, w, h) => dibBloque(g, w, h, false), { m: 1.2 }),
  bloqueR: () => tx('ob-bloqueR', 512, 512, (g, w, h) => dibBloque(g, w, h, true), { m: 1.2, color: false }),
  /* placa de concreto con acabado de escoba, juntas y manchas (2 m) */
  placa: () => tx('ob-placa', 512, 512, (g, w, h) => { const r = prng(5); g.fillStyle = '#bdbab2'; g.fillRect(0, 0, w, h);
    motas(g, w, h, 16000, ['#aeaba3', '#cbc8c0', '#a19e96', '#d6d3cb'], r, .6, 1.8, .4);
    g.globalAlpha = .07; for (let y = 0; y < h; y += 3) { g.fillStyle = r() < .5 ? '#6d6a63' : '#ffffff'; g.fillRect(0, y + r() * 2, w, 1); } g.globalAlpha = 1;
    nubes(g, w, h, 14, '120,114,100', r, 30, 110, .16); nubes(g, w, h, 6, '70,66,60', r, 10, 40, .18);
    g.fillStyle = 'rgba(60,58,54,.55)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);   // junta de control
  }, { m: 2 }),
  /* zinc galvanizado: lentejuela, polvo y algo de óxido en las ondas */
  zinc: () => tx('ob-zinc', 512, 512, (g, w, h) => { const r = prng(9); g.fillStyle = '#a9afb3'; g.fillRect(0, 0, w, h);
    // dos hojas de 76 cm por baldosa (20 ondas de 7,6 cm): cada hoja con su tono, más vieja o más nueva
    for (let k = 0; k < 2; k++) { const v = (r() * 26 - 13) | 0; g.fillStyle = `rgb(${165 + v},${171 + v},${175 + v})`; g.fillRect(k * w / 2, 0, w / 2, h); }
    // ondas pintadas en su sitio (de lejos se promedian en vez de hacer muaré)
    for (let k = 0; k < 20; k++) { const x0 = k * w / 20, P = w / 20; const gr = g.createLinearGradient(x0, 0, x0 + P, 0);
      gr.addColorStop(0, 'rgba(255,255,255,.26)'); gr.addColorStop(.25, 'rgba(255,255,255,.06)'); gr.addColorStop(.55, 'rgba(20,24,28,.28)'); gr.addColorStop(.8, 'rgba(20,24,28,.08)'); gr.addColorStop(1, 'rgba(255,255,255,.26)'); g.fillStyle = gr; g.fillRect(x0, 0, P, h); }
    // lentejuela del galvanizado y polvo que se asienta en los valles
    for (let i = 0; i < 380; i++) { const v = (r() * 34 - 17) | 0; g.fillStyle = `rgba(${172 + v},${178 + v},${182 + v},.35)`; g.beginPath(); g.ellipse(r() * w, r() * h, 4 + r() * 12, 3 + r() * 9, r() * 3, 0, 7); g.fill(); }
    nubes(g, w, h, 26, '150,138,118', r, 20, 90, .22); nubes(g, w, h, 10, '90,92,90', r, 30, 120, .16);
    // traslapo entre hojas: borde oscuro y uno claro
    for (const x of [0, w / 2]) { g.fillStyle = 'rgba(30,32,34,.55)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(235,238,240,.35)'; g.fillRect(x + 3, 0, 2, h); }
    // óxido: parches en los traslapos y chorreos que bajan desde los tornillos de las correas
    for (const yy of [.12, .45, .8]) for (let k = 0; k < 20; k++) { if (r() < .55) continue; const x = (k + .5) * w / 20, y = yy * h;
      g.fillStyle = 'rgba(70,50,36,.8)'; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill();
      const gr = g.createLinearGradient(0, y, 0, y + 30 + r() * 60); gr.addColorStop(0, `rgba(140,78,38,${.3 + r() * .3})`); gr.addColorStop(1, 'rgba(140,78,38,0)'); g.fillStyle = gr; g.fillRect(x - 2, y, 4 + r() * 3, 90); }
    nubes(g, w, h, 12, '150,86,40', r, 6, 30, .32); nubes(g, w, h, 5, '120,62,28', r, 20, 60, .2);
    for (const x of [0, w / 2]) { const gr = g.createLinearGradient(x - 14, 0, x + 18, 0); gr.addColorStop(0, 'rgba(140,80,40,0)'); gr.addColorStop(.5, 'rgba(140,80,40,.22)'); gr.addColorStop(1, 'rgba(140,80,40,0)'); g.fillStyle = gr; g.fillRect(x - 14, 0, 32, h); }
    motas(g, w, h, 5000, ['#8d9398', '#d0d4d6', '#7a6a58'], r, .6, 1.6, .3);
  }, { m: 1.52 }),
  /* lámina verde del cerramiento: pintura, salpicado de barro abajo y polvo (u en metros, v de abajo a arriba) */
  lamina: () => tx('ob-lamina', 512, 256, (g, w, h) => { const r = prng(17); g.fillStyle = '#2e6a40'; g.fillRect(0, 0, w, h);
    // nervios pintados en su sitio (10 por cada 2,4 m, igual que la onda de la lámina): se leen aun de lejos
    for (let k = 0; k < 10; k++) { const x0 = k * w / 10, P = w / 10;
      g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x0, 0, P * .125, h); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x0 + P * .125, 0, P * .25, h);
      g.fillStyle = 'rgba(0,18,8,.32)'; g.fillRect(x0 + P * .375, 0, P * .125, h); g.fillStyle = 'rgba(0,18,8,.12)'; g.fillRect(x0 + P * .5, 0, P * .1, h); }
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(.75, 'rgba(0,0,0,0)'); gr.addColorStop(.88, 'rgba(110,86,58,.35)'); gr.addColorStop(1, 'rgba(96,74,50,.75)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.globalAlpha = .25 + r() * .35; g.fillStyle = r() < .5 ? '#6b5137' : '#80654a'; const x = r() * w, y = h - Math.pow(r(), 2.2) * h * .3; g.fillRect(x, y, 1 + r() * 2.5, 1 + r() * 2.5); } g.globalAlpha = 1;
    motas(g, w, h, 3000, ['#28603a', '#3b7a4c', '#24563a'], r, .6, 1.6, .35); chorreos(g, w, h, 10, '30,45,35', r, .18);
    g.strokeStyle = 'rgba(200,210,200,.25)'; for (let i = 0; i < 14; i++) { g.lineWidth = .8; g.beginPath(); const x = r() * w, y = r() * h * .8; g.moveTo(x, y); g.lineTo(x + r() * 30 - 15, y + r() * 8); g.stroke(); }
    // óxido que escurre desde los tornillos de las correas y desde el remate de arriba
    for (const fy of [.043, .457, .848]) for (let x = 26; x < w; x += w / 9.6) { if (r() < .3) continue; const y = fy * h, la = 18 + r() * (fy > .8 ? 30 : 70);
      const gr = g.createLinearGradient(0, y, 0, y + la); gr.addColorStop(0, `rgba(150,82,36,${.35 + r() * .35})`); gr.addColorStop(1, 'rgba(150,82,36,0)'); g.fillStyle = gr; g.fillRect(x - 1.5 + r() * 2, y, 2 + r() * 3, la);
      g.fillStyle = 'rgba(96,58,30,.7)'; g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
    chorreos(g, w, h, 16, '138,80,40', r, .22, 0);
    // pintura cansada: zonas más claras por el sol
    nubes(g, w, h, 10, '120,160,120', r, 30, 90, .1);
  }, { m: 2.4 }),
  /* pintura del contenedor con suciedad (multiplica el color) */
  mugre: () => tx('ob-mugre', 512, 256, (g, w, h) => { const r = prng(23); g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, w, h);
    motas(g, w, h, 4000, ['#d8d6d0', '#ffffff', '#c9c6be'], r, .6, 1.6, .35);
    chorreos(g, w, h, 46, '110,104,92', r, .34); nubes(g, w, h, 12, '160,150,135', r, 20, 70, .24);
    chorreos(g, w, h, 12, '150,84,40', r, .42); chorreos(g, w, h, 6, '120,64,30', r, .5, h * .02);   // óxido que baja desde el techo
    const gr = g.createLinearGradient(0, h * .7, 0, h); gr.addColorStop(0, 'rgba(120,96,70,0)'); gr.addColorStop(.6, 'rgba(118,92,64,.35)'); gr.addColorStop(1, 'rgba(100,78,54,.75)'); g.fillStyle = gr; g.fillRect(0, h * .7, w, h * .3);
    for (let i = 0; i < 700; i++) { g.globalAlpha = .3 + r() * .4; g.fillStyle = r() < .5 ? '#6b5137' : '#7d6248'; const s = 1 + r() * 3; g.fillRect(r() * w, h - Math.pow(r(), 2) * h * .25, s, s); } g.globalAlpha = 1;
    nubes(g, w, h, 10, '150,90,50', r, 4, 16, .4); }, { m: null, rep: false }),
  /* plástico moldeado de los baños: polvo, rayones y barro abajo (multiplica el color) */
  mugreP: () => tx('ob-mugreP', 256, 512, (g, w, h) => { const r = prng(61); g.fillStyle = '#f2f2f0'; g.fillRect(0, 0, w, h);
    nubes(g, w, h, 14, '170,165,150', r, 20, 60, .2); chorreos(g, w, h, 18, '120,115,100', r, .22);
    g.strokeStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 40; i++) { g.lineWidth = .7; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + r() * 26 - 13, y + r() * 6 - 3); g.stroke(); }
    const gr = g.createLinearGradient(0, h * .82, 0, h); gr.addColorStop(0, 'rgba(110,88,62,0)'); gr.addColorStop(1, 'rgba(105,82,58,.7)'); g.fillStyle = gr; g.fillRect(0, h * .82, w, h * .18);
    for (let i = 0; i < 400; i++) { g.globalAlpha = .3 + r() * .4; g.fillStyle = '#6e5539'; const s = 1 + r() * 2.5; g.fillRect(r() * w, h - Math.pow(r(), 2.2) * h * .16, s, s); } g.globalAlpha = 1; }, { m: null, rep: false }),
  /* un bloque suelto: cara con poros y aristas, y la cara de arriba con sus dos celdas huecas */
  bloqueCara: () => tx('ob-bloqueCara', 128, 64, (g, w, h) => { const r = prng(71); g.fillStyle = '#928d83'; g.fillRect(0, 0, w, h); motas(g, w, h, 1600, ['#7d786f', '#a8a397', '#6c675f'], r, .6, 1.8, .55);
    g.strokeStyle = 'rgba(60,56,50,.55)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); nubes(g, w, h, 4, '110,104,92', r, 8, 22, .2); }, { m: null, rep: false }),
  bloqueTop: () => tx('ob-bloqueTop', 128, 64, (g, w, h) => { const r = prng(73); g.fillStyle = '#959086'; g.fillRect(0, 0, w, h); motas(g, w, h, 1200, ['#7d786f', '#a8a397'], r, .6, 1.6, .5);
    for (const x of [.1, .55]) { const gr = g.createLinearGradient(0, h * .22, 0, h * .78); gr.addColorStop(0, '#1d1b18'); gr.addColorStop(1, '#4a463f'); g.fillStyle = gr; g.fillRect(w * x, h * .22, w * .35, h * .56); }
    g.strokeStyle = 'rgba(60,56,50,.5)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); }, { m: null, rep: false }),
  /* barro pisado (calcomanía con transparencia) */
  barro: () => tx('ob-barro', 256, 256, (g, w, h) => { const r = prng(83); g.clearRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const x = w * (.15 + r() * .7), y = h * (.15 + r() * .7), s = 10 + r() * 34; const gr = g.createRadialGradient(x, y, 0, x, y, s); const c = r() < .5 ? '96,74,52' : '120,96,70'; gr.addColorStop(0, `rgba(${c},${.35 + r() * .3})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
    for (let i = 0; i < 1500; i++) { const x = w / 2 + (r() - .5) * w * .8, y = h / 2 + (r() - .5) * h * .8; g.globalAlpha = .25 + r() * .4; g.fillStyle = r() < .5 ? '#5d4630' : '#8a6d4d'; g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2); } g.globalAlpha = 1; }, { m: null, rep: false }),
  /* polvo y morusa de escombro sobre una placa (calcomanía): manchas de polvo, raspones y esquirlas sueltas */
  polvo: () => tx('ob-polvo', 512, 512, (g, w, h) => { const r = prng(97); g.clearRect(0, 0, w, h);
    nubes(g, w, h, 40, '128,116,98', r, 30, 110, .2); nubes(g, w, h, 14, '90,80,66', r, 15, 50, .18);
    g.strokeStyle = 'rgba(80,72,60,.18)'; for (let i = 0; i < 30; i++) { g.lineWidth = 2 + r() * 6; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + r() * 120 - 60, y + r() * 40 - 20); g.stroke(); }
    for (let i = 0; i < 260; i++) { const c = ['#cfcac0', '#9b958a', '#b5653f', '#7d6b58', '#e2ded6'][(r() * 5) | 0]; g.fillStyle = c; g.globalAlpha = .7 + r() * .3; const x = r() * w, y = r() * h, s = 2 + Math.pow(r(), 2) * 9;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y + r() * s * .5); g.lineTo(x + s * .5, y + s); g.lineTo(x - s * .3, y + s * .6); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - s * .2, y + s * .8, s, 1.5); }
    g.globalAlpha = 1; motas(g, w, h, 4000, ['#6e6456', '#b4ad9f'], r, .6, 1.8, .35);
    const fd = g.createRadialGradient(w / 2, h / 2, w * .3, w / 2, h / 2, w * .62); fd.addColorStop(0, 'rgba(0,0,0,1)'); fd.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = fd; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }, { m: null, rep: false }),
  /* manchas de un muro a la intemperie (calcomanía vertical): chorreos bajo la viga, humedad que sube, salpicado de barro,
     eflorescencia y algo de lama. Rompe la repetición del bloque; u se repite a lo largo del muro, v cubre toda la altura. */
  manchaMuro: () => tx('ob-manchaMuro', 256, 512, (g, w, h) => { const r = prng(113); g.clearRect(0, 0, w, h);
    nubes(g, w, h, 26, '84,78,68', r, 18, 70, .16); nubes(g, w, h, 10, '60,56,50', r, 10, 34, .14);
    for (let i = 0; i < 22; i++) { const x = r() * w, an = 3 + r() * 16, la = h * (.12 + r() * .5), gr = g.createLinearGradient(0, 0, 0, la); gr.addColorStop(0, `rgba(58,54,48,${.22 + r() * .25})`); gr.addColorStop(1, 'rgba(58,54,48,0)'); g.fillStyle = gr; g.fillRect(x, 0, an, la); g.fillRect(x + an * .3, la * .6, an * .4, la * .5); }
    const hb = g.createLinearGradient(0, h * .62, 0, h); hb.addColorStop(0, 'rgba(92,78,60,0)'); hb.addColorStop(.55, 'rgba(92,76,58,.3)'); hb.addColorStop(1, 'rgba(84,66,46,.62)'); g.fillStyle = hb; g.fillRect(0, h * .62, w, h * .38);
    for (let i = 0; i < 18; i++) { const x = r() * w, y = h * (.72 + r() * .2), s = 12 + r() * 40, gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(72,60,46,.35)'); gr.addColorStop(1, 'rgba(72,60,46,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
    for (let i = 0; i < 900; i++) { g.globalAlpha = .25 + r() * .5; g.fillStyle = r() < .6 ? '#5f4a33' : '#7a6248'; const s = 1 + r() * 3.2; g.fillRect(r() * w, h - Math.pow(r(), 1.8) * h * .3, s, s); } g.globalAlpha = 1;
    for (let i = 0; i < 9; i++) { const x = r() * w, y = h * (.55 + r() * .35), s = 8 + r() * 22, gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(232,228,216,.35)'); gr.addColorStop(1, 'rgba(232,228,216,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
    for (let i = 0; i < 6; i++) { const x = r() * w, an = 4 + r() * 10, la = h * (.06 + r() * .12), gr = g.createLinearGradient(0, h, 0, h - la); gr.addColorStop(0, 'rgba(52,62,40,.45)'); gr.addColorStop(1, 'rgba(52,62,40,0)'); g.fillStyle = gr; g.fillRect(x, h - la, an, la); } }, { m: 1.6 }),
  /* cemento derramado alrededor de la estiba (calcomanía gris clara) */
  derrame: () => tx('ob-derrame', 256, 256, (g, w, h) => { const r = prng(101); g.clearRect(0, 0, w, h); nubes(g, w, h, 30, '200,198,190', r, 10, 50, .4); motas(g, w, h, 1500, ['#d8d6cf', '#a9a69e'], r, .6, 2, .5);
    const fd = g.createRadialGradient(w / 2, h / 2, w * .2, w / 2, h / 2, w * .5); fd.addColorStop(0, 'rgba(0,0,0,1)'); fd.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = fd; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }, { m: null, rep: false }),
  /* rastro de llantas de volqueta a la entrada (calcomanía, v a lo largo del recorrido) */
  rastro: () => tx('ob-rastro', 256, 512, (g, w, h) => { const r = prng(89); g.clearRect(0, 0, w, h);
    nubes(g, w, h, 40, '104,82,58', r, 20, 60, .32); g.globalCompositeOperation = 'destination-in'; const fd = g.createLinearGradient(0, 0, w, 0); fd.addColorStop(0, 'rgba(0,0,0,0)'); fd.addColorStop(.15, 'rgba(0,0,0,1)'); fd.addColorStop(.85, 'rgba(0,0,0,1)'); fd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = fd; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    for (const cx of [.27, .73]) for (const dx of [-17, 17]) { const x0 = w * cx + dx;   // llantas dobles: dos huellas por lado, que serpentean un poco
      for (let y = 0; y < h; y += 3) { const x = x0 + Math.sin(y / 70 + cx * 9) * 5; g.fillStyle = `rgba(70,52,34,${.3 + r() * .15})`; g.fillRect(x - 12, y, 24, 3);
        if (y % 12 === 0) { g.fillStyle = 'rgba(46,33,20,.35)'; g.fillRect(x - 11, y, 9, 4); g.fillRect(x + 2, y + 6, 9, 4); } } }
    const fv = g.createLinearGradient(0, 0, 0, h); fv.addColorStop(0, 'rgba(0,0,0,0)'); fv.addColorStop(.25, 'rgba(0,0,0,1)'); fv.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = fv; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }, { m: null, rep: false }),
  /* bulto de cemento de 50 kg (papel, banda de color, letras) */
  cemento: () => tx('ob-cemento', 256, 160, (g, w, h) => { const r = prng(3); g.fillStyle = '#c6c0b0'; g.fillRect(0, 0, w, h); motas(g, w, h, 2500, ['#b5ae9d', '#d6d0c2'], r, .6, 1.5, .4);
    g.fillStyle = '#1f6a3a'; g.fillRect(0, 54, w, 52); g.fillStyle = '#c8302a'; g.fillRect(0, 106, w, 8);
    g.fillStyle = '#fff'; g.font = '800 30px Helvetica,Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CEMENTO GRIS', w / 2, 80);
    g.fillStyle = '#3a3a36'; g.font = '700 18px Helvetica,Arial,sans-serif'; g.fillText('USO GENERAL · 50 kg', w / 2, 134); nubes(g, w, h, 8, '150,148,140', r, 10, 40, .25); }, { m: null, rep: false }),
  /* tela de polipropileno tejida (big bag) */
  lona: () => tx('ob-lona', 256, 256, (g, w, h) => { const r = prng(41); g.fillStyle = '#ecebe4'; g.fillRect(0, 0, w, h);
    // tejido de cintas de polipropileno: cada celda muestra la cinta de arriba (clara) o la de abajo (sombreada)
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const arriba = ((x + y) / 4) % 2 === 0; g.fillStyle = arriba ? `rgba(255,255,255,${.1 + r() * .06})` : `rgba(0,0,0,${.08 + r() * .06})`; g.fillRect(x, y, 4, 4); g.fillStyle = 'rgba(0,0,0,.08)'; arriba ? g.fillRect(x, y + 3, 4, 1) : g.fillRect(x + 3, y, 1, 4); }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(0,0,0,${.03 + r() * .04})`; r() < .5 ? g.fillRect(0, (r() * h / 4 | 0) * 4, w, 4) : g.fillRect((r() * w / 4 | 0) * 4, 0, 4, h); }
    nubes(g, w, h, 8, '150,135,110', r, 10, 50, .18); nubes(g, w, h, 4, '110,95,75', r, 6, 20, .2); }, { m: .6 }),
  /* madera de estiba y formaleta, con veta y nudos */
  madera: () => tx('ob-madera', 256, 256, (g, w, h) => { const r = prng(13); g.fillStyle = '#b08a5c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.strokeStyle = r() < .5 ? 'rgba(110,74,40,.35)' : 'rgba(214,180,130,.3)'; g.lineWidth = .5 + r() * 1.8; g.beginPath(); const y = r() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 12) g.lineTo(x, y + Math.sin(x / 26 + i) * 2.4); g.stroke(); }
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(90,55,25,.55)'; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * 4, 2 + r() * 2, 0, 0, 7); g.fill(); }
    nubes(g, w, h, 6, '70,60,50', r, 10, 40, .2); }, { m: 1 }),
  /* escombro mezclado: concreto, ladrillo y tierra (neutro, se tiñe con el color) */
  escombro: () => tx('ob-escombro', 512, 512, (g, w, h) => { const r = prng(29); g.fillStyle = '#b6aa98'; g.fillRect(0, 0, w, h);
    nubes(g, w, h, 30, '120,96,72', r, 20, 60, .35);
    for (let i = 0; i < 1600; i++) { const c = ['#d2cec6', '#a59f95', '#c07a55', '#8d6a4e', '#77706a', '#e1ddd4'][(r() * 6) | 0]; g.fillStyle = c; g.globalAlpha = .55 + r() * .45; const s = 2 + Math.pow(r(), 3) * 14; g.beginPath(); g.moveTo(r() * w, r() * h); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + s, y + r() * s * .4); g.lineTo(x + s * .6, y + s); g.lineTo(x - s * .2, y + s * .7); g.closePath(); g.fill(); }
    g.globalAlpha = 1; motas(g, w, h, 9000, ['#5c4a3a', '#cfc8bb', '#6e5e50'], r, .6, 2, .5); }, { m: 2.5 }),
  /* tierra removida y talud (más oscura y húmeda que la del lote) */
  tierra: () => tx('ob-tierra', 512, 512, (g, w, h) => { const r = prng(37); g.fillStyle = '#6e563f'; g.fillRect(0, 0, w, h);
    nubes(g, w, h, 30, '90,70,50', r, 20, 70, .45); nubes(g, w, h, 18, '140,112,82', r, 20, 60, .3);
    motas(g, w, h, 18000, ['#5a4532', '#856a4f', '#4a3828', '#9a7d5e'], r, .6, 2.6, .55);
    for (let i = 0; i < 200; i++) { g.fillStyle = r() < .5 ? 'rgba(170,160,145,.7)' : 'rgba(120,110,100,.7)'; const s = 2 + r() * 4; g.fillRect(r() * w, r() * h, s, s * .7); } }, { m: 3 }),
  /* polisombra verde (malla de sombra), con transparencia */
  polisombra: () => tx('ob-polisombra', 128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(34,92,56,.95)'; g.lineWidth = 2.6;
    for (let i = 0; i < w; i += 5) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } g.lineWidth = 1.6; for (let j = 0; j < h; j += 4) { g.beginPath(); g.moveTo(0, j); g.lineTo(w, j); g.stroke(); } }, { m: .4 }),
  /* geotextil gris */
  geotextil: () => tx('ob-geotextil', 256, 256, (g, w, h) => { const r = prng(43); g.fillStyle = '#5b5c58'; g.fillRect(0, 0, w, h); motas(g, w, h, 12000, ['#4a4b47', '#70716c', '#3f403d'], r, .6, 2, .6); nubes(g, w, h, 6, '110,90,70', r, 20, 60, .25); }, { m: 1 }),
  /* cinta de peligro: franjas diagonales amarillas y negras */
  cinta: () => tx('ob-cinta', 256, 32, (g, w, h) => { g.fillStyle = '#f0c419'; g.fillRect(0, 0, w, h); g.fillStyle = '#161616';
    for (let x = -h; x < w + h; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill(); } }, { m: 1.2 }),
  /* rejilla metálica (malla eslabonada) para el rollo de malla vieja */
  malla: () => tx('ob-malla', 128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(160,162,158,1)'; g.lineWidth = 2.4; const s = 32;
    for (let i = -w; i < w * 2; i += s) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); } }, { m: .25 }),
};

/* letrero legible: panel con banda de color, ícono y texto grande (se dibuja a 512 px de ancho) */
function letrero(clave, w, h, { fondo = '#ffffff', banda = '#2d5b1c', tinta = '#1d1d1d', tintaBanda = '#ffffff', icono = '', titulo = '', lineas = [], borde = null, pie = null }) {
  return tx('ob-sen-' + clave, w, h, (g) => {
    g.fillStyle = fondo; g.fillRect(0, 0, w, h);
    const bh = Math.round(h * .42); g.fillStyle = banda; g.fillRect(0, 0, w, bh);
    if (icono) { g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(bh * .62, bh / 2, bh * .38, 0, 7); g.fill(); g.font = `${Math.round(bh * .48)}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(icono, bh * .62, bh / 2 + 2); }
    g.fillStyle = tintaBanda; g.textAlign = icono ? 'left' : 'center'; g.textBaseline = 'middle';
    let s = Math.round(bh * .46); g.font = `800 ${s}px -apple-system,Helvetica,Arial,sans-serif`; const xi = icono ? bh * 1.12 : w / 2, maxw = icono ? w - bh * 1.12 - 14 : w - 28;
    while (g.measureText(titulo).width > maxw && s > 10) { s -= 2; g.font = `800 ${s}px -apple-system,Helvetica,Arial,sans-serif`; } g.fillText(titulo, xi, bh / 2 + 2);
    const resto = h - bh, n = lineas.length + (pie ? 1 : 0);
    lineas.forEach((l, i) => { let t = Math.round(Math.min(resto / (n + .6), h * .17)); g.font = `${i === 0 ? 700 : 500} ${t}px -apple-system,Helvetica,Arial,sans-serif`; while (g.measureText(l).width > w - 30 && t > 9) { t -= 1; g.font = `${i === 0 ? 700 : 500} ${t}px -apple-system,Helvetica,Arial,sans-serif`; }
      g.fillStyle = tinta; g.textAlign = 'center'; g.fillText(l, w / 2, bh + resto * (i + .75) / (n + .5)); });
    if (pie) { g.fillStyle = pie.c || '#c8302a'; g.font = `800 ${Math.round(h * .1)}px -apple-system,Helvetica,Arial,sans-serif`; g.textAlign = 'center'; g.fillText(pie.t, w / 2, h - resto / (n + .5) * .55); }
    const lw = borde ? Math.max(5, w / 70) : 0; if (borde) { g.strokeStyle = borde; g.lineWidth = lw; g.strokeRect(lw / 2, lw / 2, w - lw, h - lw); }
    // envejecido leve
    const r = prng(clave.length * 97 + 7); nubes(g, w, h, 5, '120,110,90', r, 20, 80, .08); motas(g, w, h, 600, ['#000', '#fff'], r, .6, 1.4, .08);
  }, { m: null, rep: false });
}

/* rótulo de una sola línea, con el texto lo más grande posible */
function rotuloTex(clave, w, h, fondo, texto, tinta = '#ffffff') {
  return tx('ob-rot-' + clave, w, h, (g) => { g.fillStyle = fondo; g.fillRect(0, 0, w, h); let s = Math.round(h * .62); g.font = `800 ${s}px -apple-system,Helvetica,Arial,sans-serif`;
    while (g.measureText(texto).width > w * .92 && s > 10) { s -= 2; g.font = `800 ${s}px -apple-system,Helvetica,Arial,sans-serif`; }
    g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, w / 2, h / 2 + 2); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); }, { m: null, rep: false });
}

/* =====================================================================================================
   Materiales
   ===================================================================================================== */
const RELIEVE = !MOVIL;
const M = {
  bloque: (c = 0xffffff) => mat({ map: TXO.bloque(), color: c, ...(RELIEVE ? { bumpMap: TXO.bloqueR(), bumpScale: 2.2 } : {}), roughness: .93 }),
  placa: () => mat({ map: TXO.placa(), color: 0xd9d5cc, roughness: .88 }),
  concreto: () => mat({ map: TXO.placa(), color: 0xd8d4cc, roughness: .9 }),
  zinc: () => mat({ map: TXO.zinc(), roughness: .52, metalness: .6, side: THREE.DoubleSide }),
  lamina: () => mat({ map: TXO.lamina(), roughness: .55, metalness: .3, side: THREE.DoubleSide }),
  tubo: () => mat({ color: 0x8c949a, roughness: .38, metalness: .75 }),
  posteVerde: () => mat({ color: 0x24533a, roughness: .5, metalness: .5 }),
  acero: () => mat({ color: 0x3d4247, roughness: .45, metalness: .7 }),
  negro: () => mat({ color: 0x1e2022, roughness: .6 }),
  caucho: () => mat({ color: 0x1b1c1d, roughness: .92 }),
  madera: (c = 0xffffff) => mat({ map: TXO.madera(), color: c, roughness: .85 }),
  vidrio: () => mat({ color: 0x8fb1c2, roughness: .06, metalness: .55, envMapIntensity: 1.4 }),
  lona: (c = 0xffffff) => mat({ map: TXO.lona(), color: c, roughness: .95 }),
  tierra: () => mat({ map: TXO.tierra(), roughness: 1 }),
};
const zona = id => ZONAS.find(z => z.id === id);
const sombrear = (g, emite = true) => { g.traverse(o => { if (o.isMesh && !o.userData.decal) { o.castShadow = emite; o.receiveShadow = true; } }); return g; };

/* =====================================================================================================
   Calcomanías sobre el piso: sombra de contacto (oclusión ambiental) y barro. No proyectan ni reciben sombra.
   ===================================================================================================== */
const MDEC = new Map();
function matDecal(map, opacity, color = 0x000000) { const k = map.uuid + opacity + color; if (!MDEC.has(k)) MDEC.set(k, new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); return MDEC.get(k); }
function decal(geo, m, y) { const me = new THREE.Mesh(geo, m); me.position.y = y; me.renderOrder = 2; me.userData.decal = true; me.userData.noFundir = true; me.castShadow = false; me.receiveShadow = false; return me; }
/* sombra suave de contacto bajo una huella w × d (se desborda «margen» metros) */
function sombraContacto(w, d, { margen = .35, fuerza = .5, y = .008 } = {}) {
  const W = w + 2 * margen, D = d + 2 * margen, q = v => Math.round(v * 20) / 20;
  const t = tx(`ob-ao-${q(W)}-${q(D)}-${q(margen)}`, 128, 128, (g, cw, ch) => { g.clearRect(0, 0, cw, ch); const mx = margen / W * cw, mz = margen / D * ch;
    g.filter = `blur(${Math.max(1.5, Math.min(mx, mz) * .42)}px)`; g.fillStyle = '#ffffff'; g.fillRect(mx * .75, mz * .75, cw - mx * 1.5, ch - mz * 1.5); g.filter = 'none'; }, { m: null, rep: false });
  return decal(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), matDecal(t, fuerza), y);
}
/* franja oscura pegada a un muro (oclusión en la unión muro-piso): largo L, ancho a, oscura del lado -z */
function texFranja() { return tx('ob-franja', 4, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, { m: null, rep: false }); }
function franjaAO(L, a, fuerza = .38) { return decal(new THREE.PlaneGeometry(L, a).rotateX(-Math.PI / 2), matDecal(texFranja(), fuerza), 0); }
/* mancha de barro irregular */
function barro(w, d, y = .01, fuerza = .9, giro = 0) { const me = decal(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), matDecal(TXO.barro(), fuerza, 0xffffff), y); me.rotation.y = giro; return me; }

/* =====================================================================================================
   Geometrías de ayuda
   ===================================================================================================== */
const hashP = (x, y, z, s) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.31) * 43758.5453; return h - Math.floor(h); };
/* abolla una geometría (mismo desplazamiento para vértices en el mismo sitio, así no se abre) */
function abollar(geo, amp, s = 0) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = (v) => +v.toFixed(4);
    p.setXYZ(i, x + (hashP(k(x), k(y), k(z), s) - .5) * amp, y + (hashP(k(y), k(z), k(x), s + 1) - .5) * amp, z + (hashP(k(z), k(x), k(y), s + 2) - .5) * amp); }
  geo.computeVertexNormals(); return geo;
}
/* abomba los lados (sacos, bultos, big bags): más ancho en la mitad de la altura */
function abombar(geo, h, k = .08, kTop = 0) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / (h / 2); const f = 1 + k * (1 - y * y); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); if (kTop && y > .6) p.setY(i, p.getY(i) + kTop * (1 - Math.min(1, (Math.abs(p.getX(i)) + Math.abs(p.getZ(i))) * 1.2))); }
  geo.computeVertexNormals(); return geo;
}
/* perfiles de lámina */
const ondaSeno = (x, P, a) => Math.sin(x / P * Math.PI * 2) * a / 2;
const ondaTrap = (x, P, a) => { const t = (((x % P) + P) % P) / P; return (t < .125 ? t / .125 : t < .375 ? 1 : t < .5 ? 1 - (t - .375) / .125 : 0) * a - a / 2; };
/* lámina ondulada o trapezoidal en el plano XY (normal +z); u en metros a lo ancho, v de 0 (abajo) a 1 (arriba) */
function laminaGeo(ancho, alto, P, a, onda, { seg = MOVIL ? 4 : 8, metrosU = 1, fase = 0 } = {}) {
  const n = Math.max(2, Math.round(ancho / P * seg)); const g = new THREE.PlaneGeometry(ancho, alto, n, 1);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + ancho / 2 + fase; p.setZ(i, onda(x, P, a)); uv.setX(i, x / metrosU); }
  g.computeVertexNormals(); return g;
}
/* caja con coordenadas de textura absolutas en metros (las hiladas de bloque quedan trabadas entre sí) */
function cajaAbs(w, h, d, m, x, y, z, metros) {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z);
  const uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i)); const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
    let u, v; if (nx >= ny && nx >= nz) { u = Z; v = Y; } else if (ny >= nz) { u = X; v = Z; } else { u = X; v = Y; } uv.setXY(i, u / metros, v / metros); }
  const me = new THREE.Mesh(g, m); me.castShadow = true; me.receiveShadow = true; return me;
}
/* torno (perfil girado): canecas, baldes, llantas */
function torno(perfil, m, seg = 20) { const me = new THREE.Mesh(new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), seg), m); me.castShadow = true; me.receiveShadow = true; return me; }
/* un tubo entre dos puntos */
function barra(a, b, r, m, seg = 8) { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), L = va.distanceTo(vb);
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, seg), m); me.position.copy(va).add(vb).multiplyScalar(.5);
  me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()); me.castShadow = true; me.receiveShadow = true; return me; }
/* muchas copias de una geometría en una sola llamada de dibujo */
function instancias(geo, m, mats) { const im = new THREE.InstancedMesh(geo, m, mats.length); mats.forEach((mm, i) => im.setMatrixAt(i, mm)); im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); return im; }
const matriz = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
/* une las mallas de un grupo suelto por material (menos llamadas de dibujo); las instancias quedan aparte */
function compacto(g) { const aparte = g.children.filter(c => c.isInstancedMesh || c.userData.noFundir); aparte.forEach(c => g.remove(c)); const f = fundir(g); aparte.forEach(c => f.add(c)); f.position.copy(g.position); f.rotation.copy(g.rotation); f.scale.copy(g.scale); g.position.set(0, 0, 0); return f; }
/* panel plano con textura (letreros) */
function panel(w, h, map, x, y, z, ry = 0, extra = {}) { const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat({ map, roughness: .55, ...extra })); me.position.set(x, y, z); me.rotation.y = ry; me.castShadow = true; me.receiveShadow = true; return me; }

/* =====================================================================================================
   Puntos de almacenamiento
   ===================================================================================================== */
const COLOR_SENAL = { petreos: '#6f6455', madera: '#8a5a2b', metales: '#4e5b69', reciclables: '#f4f4f0', ordinarios: '#1d1d1d', peligrosos: '#c8302a' };
const TEXTO_SENAL = { petreos: ['RCD PÉTREOS', 'Concreto, ladrillo, mortero', 'Sin mezclar con otros'], madera: ['MADERA', 'Limpia y seca', 'Sin clavos ni plástico'], metales: ['METALES', 'Chatarra separada', 'Varilla, alambre, lámina'], reciclables: ['APROVECHABLES', 'Papel, cartón y plásticos', 'Limpios y secos'], ordinarios: ['NO APROVECHABLES', 'Residuos ordinarios', 'Caneca negra'], peligrosos: ['PELIGROSOS', 'Solo personal autorizado', 'RESPEL · con dique'] };

export function punto(def, u, { fallas = [] } = {}) {
  const r = Math.round(u.rot / (Math.PI / 2)) % 4, W = def.w, D = def.d;
  const g = new THREE.Group(); g.position.set(u.x, 0, u.z); g.rotation.y = r * Math.PI / 2; g.name = 'punto-' + def.id;
  const P = { def, g, u, partes: {}, avance: 0, fallas: new Set(fallas), contenido: new THREE.Group(), carga: 0 };
  const hp = huellaRot(u.x, u.z, W, D, u.rot);

  /* placa con pendiente del 2 % hacia la cuneta del frente, con rejilla */
  const placa = new THREE.Group(); g.add(placa); P.partes.placa = placa;
  { const pg = new THREE.BoxGeometry(W, .16, D, 1, 1, 4); const p = pg.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, .08 - (p.getZ(i) + D / 2) / D * .05);   // atrás 16 cm, adelante 11 cm
    pg.translate(0, .08, 0); pg.computeVertexNormals();
    const uv = pg.attributes.uv, n = pg.attributes.normal; for (let i = 0; i < uv.count; i++) { const ny = Math.abs(n.getY(i)) > .5; uv.setXY(i, (ny || Math.abs(n.getZ(i)) > .5 ? p.getX(i) : p.getZ(i)) / 2, (ny ? p.getZ(i) : p.getY(i)) / 2); }
    const m = new THREE.Mesh(pg, M.placa()); m.castShadow = m.receiveShadow = true; placa.add(m);
    // cuneta y rejilla (sobre el borde del frente, sin salirse de la huella)
    placa.add(caja(W - .1, .03, .2, mat({ color: 0x55534e, roughness: .9 }), 0, .1, D / 2 - .16));
    const rej = new THREE.BoxGeometry(.018, .02, .18), rm = []; for (let x = -W / 2 + .12; x < W / 2 - .1; x += .06) rm.push(matriz(x, .125, D / 2 - .16));
    placa.add(instancias(rej, M.acero(), rm)); placa.add(caja(W - .1, .02, .02, M.acero(), 0, .125, D / 2 - .255)); placa.add(caja(W - .1, .02, .02, M.acero(), 0, .125, D / 2 - .065));
  }
  const topY = z => .16 - (z + D / 2) / D * .05;
  /* calcomanía que sigue la pendiente de la placa */
  const sobrePlaca = (me) => { me.updateMatrix(); const geo = me.geometry.clone().applyMatrix4(me.matrix), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, topY(p.getZ(i)) + .004); me.geometry = geo; me.position.set(0, 0, 0); me.rotation.set(0, 0, 0); me.scale.set(1, 1, 1); return me; };

  /* muros de bloque con mortero, columnetas de confinamiento y viga de amarre (el frente queda abierto para cargar) */
  const alto = def.id === 'petreos' ? 1.6 : def.id === 'peligrosos' ? 2.0 : 1.3, e = .15;
  const muros = new THREE.Group(); g.add(muros); P.partes.muros = muros; const co = M.concreto();
  // las hiladas de abajo quedan más sucias (barro salpicado y humedad que sube)
  const blK = k => M.bloque([0x95887a, 0xaea596, 0xc0b9ad, 0xccc6bc][k] ?? 0xd6d1c8);
  const hiladas = Math.round(alto / .2), y0 = .14;
  const tramosMuro = [[0, -D / 2 + e / 2, W, 'x'], [-W / 2 + e / 2, e / 2, D - e, 'z'], [W / 2 - e / 2, e / 2, D - e, 'z']];
  if (def.id === 'reciclables' || def.id === 'metales') tramosMuro.push([0, -.2 + e / 2, D - e - .4, 'z', .12]);
  const columnas = [[-W / 2 + e / 2, -D / 2 + e / 2], [W / 2 - e / 2, -D / 2 + e / 2], [-W / 2 + e / 2, D / 2 - e / 2], [W / 2 - e / 2, D / 2 - e / 2]];
  if (W >= 4) columnas.push([0, -D / 2 + e / 2]);
  for (let k = 0; k < hiladas; k++) {
    const y = y0 + k * .2 + .1, h = new THREE.Group(), ult = k === hiladas - 1, bl = blK(k);
    for (const [cx, cz, L, eje, ee = e] of tramosMuro) {
      h.add(eje === 'x' ? cajaAbs(L, .2, ee, bl, cx, y, cz, 1.2) : cajaAbs(ee, .2, L, bl, cx, y, cz, 1.2));
    }
    if (def.id === 'peligrosos' && k < 3) { h.add(cajaAbs(.85, .2, e * .8, bl, -W / 2 + .5, y, D / 2 - .3, 1.2)); h.add(cajaAbs(.85, .2, e * .8, bl, W / 2 - .5, y, D / 2 - .3, 1.2)); }
    for (const [cx, cz] of columnas) h.add(caja(.2, .2, .2, co, cx, y, cz));
    if (ult) {   // viga de amarre en concreto, un poco más ancha
      for (const [cx, cz, L, eje, ee = e] of tramosMuro) h.add(eje === 'x' ? caja(L + .04, .1, ee + .05, co, cx, y + .15, cz) : caja(ee + .05, .1, L + .02, co, cx, y + .15, cz));
      for (const [cx, cz] of columnas) h.add(caja(.22, .1, .22, co, cx, y + .15, cz));
    }
    const hc = compacto(h); hc.visible = false; muros.add(hc);
  }
  /* oclusión: franjas oscuras donde el muro toca la placa, sombra de contacto alrededor y barro de cargue al frente */
  const ao = new THREE.Group(); g.add(ao);
  { const a = .42, Ls = D - e - .3, zc = e / 2 - .12;
    const t1 = franjaAO(W - 2 * e, a); t1.position.set(0, 0, -D / 2 + e + a / 2); ao.add(sobrePlaca(t1));
    const t2 = franjaAO(Ls, a); t2.rotation.y = Math.PI / 2; t2.position.set(-W / 2 + e + a / 2, 0, zc); ao.add(sobrePlaca(t2));
    const t3 = franjaAO(Ls, a); t3.rotation.y = -Math.PI / 2; t3.position.set(W / 2 - e - a / 2, 0, zc); ao.add(sobrePlaca(t3));
    for (const tm of tramosMuro.filter(t => t[4])) { for (const s of [-1, 1]) { const t = franjaAO(tm[2] - .2, .3, .3); t.rotation.y = s * Math.PI / 2; t.position.set(tm[0] + s * (tm[4] / 2 + .15), 0, tm[1]); ao.add(sobrePlaca(t)); } } }
  /* manchas del muro terminado: cada cara con su propio pedazo de la textura (no se ve el mismo patrón repetido) */
  const manchas = new THREE.Group(); g.add(manchas);
  { const H = hiladas * .2, mm = mat({ map: TXO.manchaMuro(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, roughness: 1 }), ru = prng(W * 31 + D * 17 + hiladas);
    for (const [cx, cz, L, eje, ee = e] of tramosMuro) for (const sg of [-1, 1]) {
      const pg = new THREE.PlaneGeometry(L, H), uv = pg.attributes.uv, o = ru() * 7; for (let i = 0; i < uv.count; i++) uv.setX(i, o + uv.getX(i) * L / 1.6);
      const me = decal(pg, mm, y0 + H / 2); const off = ee / 2 + .004;
      if (eje === 'x') { me.position.x = cx; me.position.z = cz + sg * off; me.rotation.y = sg > 0 ? 0 : Math.PI; } else { me.position.x = cx + sg * off; me.position.z = cz; me.rotation.y = sg * Math.PI / 2; }
      manchas.add(me); } }
  placa.add(sombraContacto(W, D, { margen: .32, fuerza: .5 }));
  if (def.id !== 'peligrosos') { const pv = decal(new THREE.PlaneGeometry(W - 2 * e - .1, D - e - .45).rotateX(-Math.PI / 2), matDecal(TXO.polvo(), def.id === 'petreos' ? .95 : .7, 0xffffff), 0); pv.position.set(0, 0, (e - .45) / 2 + .02); pv.rotation.y = (W * 3 + D) % 1 > .5 ? Math.PI : 0; ao.add(sobrePlaca(pv)); }
  if (def.id !== 'peligrosos') { const ru = prng(W * 100 + D * 7 + def.id.length); for (let i = 0; i < 2; i++) { const b = barro(1.1 + ru() * .6, .7 + ru() * .3, 0, .75, ru() * .6 - .3); b.position.set((ru() - .5) * (W - 1.6), 0, D / 2 - .62); placa.add(sobrePlaca(b)); } }
  /* dique contra derrames (peligrosos): sardinel pintado y piso epóxico */
  if (def.id === 'peligrosos') { const dq = new THREE.Group();
    dq.add(caja(W - .4, .14, .1, mat({ color: 0xe8b923, roughness: .6 }), 0, .21, D / 2 - .5));
    for (let i = 0; i < 6; i++) dq.add(caja(.16, .142, .102, mat({ color: 0x1c1c1c, roughness: .6 }), -W / 2 + .4 + i * .36, .21, D / 2 - .5));
    dq.add(caja(W - .4, .02, D - .9, mat({ color: 0x5b6b5e, roughness: .25 }), 0, .155, -.15));
    g.add(dq); P.partes.dique = dq; }

  /* cubierta de teja de zinc ondulada sobre tubos, correas y canal */
  let postes = [], resto = null;
  if (def.cubierto) { const c = new THREE.Group(); g.add(c); P.partes.cubierta = c; const tu = M.tubo();
    const hB = 2.42, hF = 2.72;   // atrás más bajo: el agua cae al canal de atrás
    for (const [x, z, h] of [[-W / 2 + .1, -D / 2 + .1, hB], [W / 2 - .1, -D / 2 + .1, hB], [-W / 2 + .1, D / 2 - .1, hF], [W / 2 - .1, D / 2 - .1, hF]]) {
      const pt = new THREE.Group(); pt.add(cil(.045, .045, h, tu, x, .14 + h / 2, z, 10)); pt.add(caja(.16, .012, .16, M.acero(), x, .15, z)); postes.push(pt); c.add(pt); }
    resto = new THREE.Group(); c.add(resto);
    const ang = Math.atan2(hF - hB, D - .2);
    // vigas (perfil rectangular) sobre los postes y correas a lo ancho
    for (const [z, h] of [[-D / 2 + .1, hB], [D / 2 - .1, hF]]) resto.add(caja(W + .1, .1, .06, M.acero(), 0, .14 + h + .05, z));
    for (const x of [-W / 2 + .1, W / 2 - .1]) { const v = caja(.06, .1, D, M.acero(), x, .14 + (hB + hF) / 2 + .05, 0); v.rotation.x = -ang; resto.add(v); }
    for (let i = 0; i <= 3; i++) { const t = i / 3, z = -D / 2 + .1 + t * (D - .2), y = .14 + hB + t * (hF - hB) + .12; resto.add(caja(W + .1, .05, .04, mat({ color: 0x6c7379, roughness: .5, metalness: .6 }), 0, y, z)); }
    // teja ondulada real (onda de 7,6 cm)
    const L = Math.hypot(D + .5, hF - hB), tg = laminaGeo(W + .4, L, .076, .018, ondaSeno, { metrosU: 1.52, seg: MOVIL ? 2 : 4 });
    const t = new THREE.Mesh(tg, M.zinc()); t.rotation.x = -Math.PI / 2 - ang; t.position.set(0, .14 + (hB + hF) / 2 + .19, 0); t.castShadow = true; t.receiveShadow = true; resto.add(t);
    // canal de lluvia y bajante atrás
    resto.add(caja(W + .4, .08, .1, M.tubo(), 0, .14 + hB + .02, -D / 2 - .14)); resto.add(cil(.035, .035, hB, M.tubo(), W / 2 + .05, .14 + hB / 2, -D / 2 - .14, 8));
  }

  /* señal legible: panel con banda de color, ícono y texto, sobre dos tubos */
  const [t1, t2, t3] = TEXTO_SENAL[def.id], fondo = COLOR_SENAL[def.id];
  const claro = def.id === 'reciclables';
  const sen = new THREE.Group(); sen.position.set(-W / 2 + .3, 0, D / 2 + .05); g.add(sen); P.partes.senal = sen;
  const tex = letrero('punto-' + def.id, 512, 300, { fondo: '#ffffff', banda: claro ? '#1f5f99' : fondo, icono: def.icono, titulo: t1, lineas: [t2, t3], tinta: '#1d1d1d', borde: claro ? '#1f5f99' : fondo });
  const sw = Math.min(1.15, W - .5), sh = sw * .585;
  for (const dx of [-.02, sw - .02]) sen.add(cil(.03, .03, 2.4, M.tubo(), dx, 1.2, -.02, 8));
  sen.add(caja(sw + .04, sh + .04, .025, M.acero(), sw / 2 - .02, 2.4 - sh / 2 - .02, -.005));
  sen.add(panel(sw, sh, tex, sw / 2 - .02, 2.4 - sh / 2 - .02, .012));
  sen.add(panel(sw, sh, tex, sw / 2 - .02, 2.4 - sh / 2 - .02, -.022, Math.PI));

  /* dotación: canecas con tapa, estibas, punto ecológico, extintor y kit antiderrames */
  const dot = new THREE.Group(); g.add(dot); P.partes.dotacion = dot;
  const caneca = (x, z, color, rot = '♻') => { const c = new THREE.Group(); c.position.set(x, .14, z); const m = mat({ color, roughness: .42 });
    c.add(torno([[0, 0], [.25, 0], [.27, .05], [.29, .8], [.31, .82], [.31, .86], [0, .86]], m, 22));
    c.add(torno([[0, .9], [.32, .87], [.33, .84], [.3, .84]], m, 22)); c.add(caja(.12, .03, .05, m, 0, .92, 0));
    for (const s of [-1, 1]) c.add(caja(.03, .06, .1, m, s * .3, .7, 0));
    c.add(panel(.3, .22, letrero('can-' + rot + color, 128, 96, { fondo: '#ffffff', banda: '#' + new THREE.Color(color).getHexString(), titulo: rot, lineas: [def.id === 'peligrosos' ? 'RESPEL' : def.id === 'ordinarios' ? 'Ordinarios' : 'Aprovechables'], tintaBanda: color === 0xf4f4f0 ? '#1d4f7a' : '#fff' }), 0, .5, .3, 0, { roughness: .6 }));
    dot.add(c); return c; };
  const estiba = (x, z, w = 1.2, d = 1.0) => { const e = new THREE.Group(); e.position.set(x, .14, z); const mm = M.madera(0xc9b08a);
    for (let i = 0; i < 5; i++) e.add(caja(w, .022, d / 5 - .03, mm, 0, .13, -d / 2 + d / 10 + i * d / 5));
    for (const s of [-1, 0, 1]) e.add(caja(w, .1, .09, mm, 0, .06, s * (d / 2 - .045))); dot.add(e); return e; };
  if (def.id === 'reciclables') { caneca(-1.35, -.65, 0xf4f4f0); caneca(-.65, -.65, 0xf4f4f0); estiba(1.0, -.55);
    const lon = new THREE.Mesh(abombar(new THREE.BoxGeometry(.95, .9, .95, 3, 3, 3), .9, .07), M.lona()); lon.position.set(1.0, .14 + .12 + .45, -.55); dot.add(lon);
    for (const [x, z] of [[.55, -1], [1.45, -1], [.55, -.1], [1.45, -.1]]) { const a = new THREE.Mesh(new THREE.TorusGeometry(.07, .014, 6, 12, Math.PI), M.lona(0xdcd8c8)); a.position.set(x, .14 + .12 + .9, z); dot.add(a); } }
  if (def.id === 'ordinarios') { caneca(-.45, -.35, 0x1d1d1d, '🗑'); caneca(.45, -.35, 0x1d1d1d, '🗑'); }
  if (def.id === 'peligrosos') { caneca(-.6, -.35, 0xc8302a, '☣'); caneca(.1, -.35, 0xc8302a, '☣');
    const ext = new THREE.Group(); ext.position.set(.95, .14, -.62); ext.add(caja(.3, .5, .04, mat({ color: 0xc8302a, roughness: .5 }), 0, 1.25, -.05));
    ext.add(cil(.08, .08, .5, mat({ color: 0xd2342a, roughness: .25, metalness: .2 }), 0, .55, .08, 14)); ext.add(cil(.03, .03, .08, M.negro(), 0, .84, .08, 8)); ext.add(caja(.1, .03, .03, M.negro(), .04, .89, .08));
    ext.add(caja(.02, 1.4, .02, M.acero(), 0, .7, -.07)); dot.add(ext);
    const kit = torno([[0, 0], [.2, 0], [.21, .5], [.19, .52], [0, .52]], mat({ color: 0xe8b923, roughness: .45 }), 16); kit.position.set(.45, .14, -.6); dot.add(kit); }
  if (def.id === 'madera') { estiba(-1.0, -.6, 1.2, 1.0); estiba(.4, -.6, 1.2, 1.0); }
  if (def.id === 'metales') { estiba(-1.0, -.3, 1.4, 1.6); }
  g.add(P.contenido); P.contenido.position.y = .14;
  sombrear(g);

  /* avance: placa → hiladas → dique → postes y cubierta → señal → dotación */
  P.ponerAvance = (a) => {
    P.avance = a;
    placa.visible = a > 0; placa.scale.y = Math.min(1, a / .2) || .001;
    const am = Math.max(0, Math.min(1, (a - .2) / .45)); muros.children.forEach((h, k) => h.visible = am * hiladas > k); ao.visible = am > 0; manchas.visible = am >= 1;
    if (P.partes.dique) P.partes.dique.visible = a > .7 && !P.fallas.has('dique');
    if (P.partes.cubierta) { const ac = Math.max(0, Math.min(1, (a - .65) / .25)); P.partes.cubierta.visible = ac > 0 && !P.fallas.has('cubierta'); postes.forEach((p, i) => p.visible = ac > i * .12); resto.visible = ac > .8; }
    sen.visible = a >= .95 && !P.fallas.has('senal'); dot.visible = a >= .98;
  };
  P.corregir = (item) => { P.fallas.delete(item); P.ponerAvance(P.avance); };
  P.ponerAvance(0);
  // huella sólida (la placa) y el punto de entrega, al frente
  P.huella = huella('punto ' + def.n, hp.x0, hp.x1, hp.z0, hp.z1, { grupo: 'punto-' + def.id });
  const fr = new THREE.Vector3(0, 0, D / 2 + .55).applyAxisAngle(new THREE.Vector3(0, 1, 0), r * Math.PI / 2);
  P.entrega = [u.x + fr.x, u.z + fr.z];
  /* agregar un residuo al punto: se acomoda en filas dentro */
  P.recibir = (obj) => { const n = P.carga++; const cols = Math.max(1, Math.floor((W - .6) / .7)); const i = n % cols, j = Math.floor(n / cols) % 3, k = Math.floor(n / (cols * 3));
    obj.position.set(-W / 2 + .5 + i * .7 + entre(-.05, .05), .02 + k * .18, -D / 2 + .5 + j * .65); obj.rotation.set(0, entre(-.4, .4), 0); P.contenido.add(obj); sfx('residuo', { x: u.x, z: u.z }); };
  return P;
}

/* =====================================================================================================
   Residuos (para cargarlos y dejarlos en su punto)
   ===================================================================================================== */
export function residuo(tipo) {
  const g = new THREE.Group(); g.userData.tipo = tipo;
  switch (tipo) {
    case 'bolsas': {   // sacos de cemento vacíos, arrugados
      const m = mat({ map: TXO.cemento(), roughness: .95 });
      for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(abollar(new THREE.BoxGeometry(.46, .03, .68, 4, 1, 5), .045, i + 1), m); b.position.set(entre(-.04, .04), .02 + i * .035, entre(-.04, .04)); b.rotation.y = entre(-.35, .35); g.add(b); }
      break; }
    case 'lamina': {   // retales de lámina trapezoidal doblados
      const m = M.lamina();
      for (let i = 0; i < 3; i++) { const geo = laminaGeo(.9, .36, .2, .025, ondaTrap, { seg: 8 }); abollar(geo, .03, i + 3); const s = new THREE.Mesh(geo, m); s.rotation.x = -Math.PI / 2; s.rotation.z = entre(-.3, .3); s.position.set(entre(-.08, .08), .02 + i * .03, 0); g.add(s); }
      break; }
    case 'madera': {   // tablas de formaleta con clavos y restos de concreto
      const m = M.madera(0xa88a66), cl = M.acero();
      for (let i = 0; i < 4; i++) { const L = entre(.8, 1.2); const t = caja(L, .025, entre(.1, .16), m, 0, .015 + i * .028, entre(-.14, .14)); t.rotation.y = entre(-.25, .25); g.add(t);
        if (i % 2) { const c = caja(entre(.1, .25), .012, .08, mat({ color: 0xb5b1a8, roughness: 1 }), entre(-.3, .3), .03 + i * .028, t.position.z); g.add(c); } }
      g.add(caja(.12, .12, .1, m, -.35, .08, 0)); g.add(cil(.003, .003, .06, cl, .3, .14, 0, 4));
      break; }
    case 'malla': {   // rollo de malla eslabonada con su alma
      const mg = new THREE.CylinderGeometry(.24, .24, .95, 18, 1, true); { const uv = mg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 4); }
      const m = new THREE.Mesh(mg, mat({ map: TXO.malla(), transparent: true, alphaTest: .35, side: THREE.DoubleSide, metalness: .6, roughness: .5 }));
      m.rotation.z = Math.PI / 2; m.position.y = .24; g.add(m);
      const n = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .95, 14, 1, true), m.material); n.rotation.z = Math.PI / 2; n.position.y = .24; g.add(n);
      for (const x of [-.3, .3]) { const a = new THREE.Mesh(new THREE.TorusGeometry(.245, .006, 4, 20), M.acero()); a.rotation.y = Math.PI / 2; a.position.set(x, .24, 0); g.add(a); }
      break; }
    case 'tubo': {     // tubos y varilla oxidada amarrados
      const ox = mat({ color: 0x6d4a34, roughness: .75, metalness: .45 }), gal = mat({ color: 0x8e979c, roughness: .4, metalness: .7 });
      for (let i = 0; i < 3; i++) { const t = cil(.035, .035, 1.5, i === 1 ? gal : ox, 0, .04 + (i === 2 ? .06 : 0), (i - .5) * .075, 10); t.rotation.z = Math.PI / 2; g.add(t); }
      for (let i = 0; i < 5; i++) { const v = cil(.009, .009, 1.3, ox, 0, .02, -.18 + i * .025, 5); v.rotation.z = Math.PI / 2; v.rotation.y = entre(-.08, .08); g.add(v); }
      for (const x of [-.45, .45]) { const a = new THREE.Mesh(new THREE.TorusGeometry(.085, .006, 4, 12), M.negro()); a.rotation.y = Math.PI / 2; a.position.set(x, .06, 0); g.add(a); }
      break; }
    case 'plastico': { // plástico de empaque arrugado
      const geo = abollar(new THREE.IcosahedronGeometry(.3, 2), .14, 7); const m = new THREE.Mesh(geo, mat({ color: 0xe8eef0, roughness: .22, transparent: true, opacity: .82, flatShading: true }));
      m.scale.set(1.3, .45, 1); m.position.y = .13; g.add(m);
      const f = new THREE.Mesh(abollar(new THREE.PlaneGeometry(.5, .3, 4, 3), .08, 2), mat({ color: 0xdfe8ec, roughness: .25, transparent: true, opacity: .7, side: THREE.DoubleSide })); f.rotation.x = -1.2; f.position.set(.2, .08, .2); g.add(f);
      break; }
    case 'carton': {   // cajas desarmadas y amarradas con zuncho
      const m = mat({ color: 0xb48c5c, roughness: .95 });
      for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(abollar(new THREE.BoxGeometry(.72, .025, .56, 3, 1, 3), .025, i + 9), m); c.position.set(entre(-.04, .04), .015 + i * .03, entre(-.03, .03)); c.rotation.y = entre(-.15, .15); g.add(c); }
      { const et = panel(.2, .12, letrero('carton-flecha', 128, 80, { fondo: '#b48c5c', banda: '#b48c5c', titulo: '↑↑', lineas: ['FRÁGIL'], tintaBanda: '#3a2a1a', tinta: '#3a2a1a' }), .12, .11, 0, 0); et.rotation.x = -Math.PI / 2; g.add(et); }
      for (const x of [-.18, .18]) g.add(caja(.02, .1, .6, mat({ color: 0x2f5fa0, roughness: .5 }), x, .05, 0));
      break; }
    case 'pintura': {  // cuñetes de pintura con chorreos y asa
      const lata = mat({ color: 0xe6e8e9, metalness: .55, roughness: .32 }), tap = mat({ color: 0x2f6fb0, roughness: .4 });
      for (let i = 0; i < 2; i++) { const c = new THREE.Group(); c.position.set(i * .3 - .15, 0, i * .05); c.add(torno([[0, 0], [.13, 0], [.135, .02], [.14, .28], [.145, .29], [0, .29]], lata, 18));
        c.add(cil(.146, .146, .03, tap, 0, .3, 0, 18)); const asa = new THREE.Mesh(new THREE.TorusGeometry(.13, .006, 4, 16, Math.PI), M.acero()); asa.position.y = .3; asa.rotation.y = i; c.add(asa);
        c.add(panel(.16, .12, letrero('pintura', 128, 96, { fondo: '#ffffff', banda: '#2f6fb0', titulo: 'VINILO', lineas: ['Tipo 1 · 5 gal'] }), 0, .15, .142, 0)); g.add(c); }
      break; }
    case 'ordinario': {   // bolsa negra amarrada
      const geo = new THREE.LatheGeometry([[0, 0], [.18, .01], [.25, .1], [.24, .25], [.16, .36], [.05, .42], [.03, .46], [.07, .52], [0, .5]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
      abollar(geo, .05, 4); const m = new THREE.Mesh(geo, mat({ color: 0x1c1d1f, roughness: .28, metalness: .1 })); m.castShadow = true; g.add(m);
      break; }
    default: {   // pétreos: trozos de concreto y ladrillo
      const c = mat({ map: TXO.placa(), color: 0xc8c4bb, roughness: .95 }), la = mat({ color: 0xa65a38, roughness: .9 });
      for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(abollar(new THREE.BoxGeometry(entre(.14, .26), entre(.08, .14), entre(.12, .22), 2, 1, 2), .05, i + 11), i % 3 ? c : la); m.position.set(entre(-.15, .15), .06 + (i > 3 ? .1 : 0), entre(-.15, .15)); m.rotation.y = entre(0, 3); g.add(m); }
    }
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/* =====================================================================================================
   Cerramiento del frente: lámina trapezoidal sobre postes, correas y riostras; portón y puerta peatonal
   ===================================================================================================== */
export function cerramiento() {
  const g = new THREE.Group(); g.name = 'cerramiento'; const z = LOTE.z1 - .12, H = 2.3;
  const lam = M.lamina(), lamTramo = [lam, mat({ map: TXO.lamina(), color: 0xe6efe2, roughness: .6, metalness: .28, side: THREE.DoubleSide }), mat({ map: TXO.lamina(), color: 0xd2d8c8, roughness: .62, metalness: .28, side: THREE.DoubleSide }), lam, mat({ map: TXO.lamina(), color: 0xf4fff0, roughness: .5, metalness: .32, side: THREE.DoubleSide })], poste = M.posteVerde(), riostra = mat({ color: 0x2b5f43, roughness: .5, metalness: .45 }), remate = mat({ color: 0x214d33, roughness: .45, metalness: .45 });
  const tramos = []; const cortes = [[LOTE.x0 + .25, PORTON.x0], [PORTON.x1, PEATONAL.x0], [PEATONAL.x1, LOTE.x1 - .25]];
  for (const [a, b] of cortes) { const n = Math.max(1, Math.round((b - a) / 2.4)); for (let i = 0; i < n; i++) tramos.push([a + (b - a) * i / n, a + (b - a) * (i + 1) / n]); }
  const piezas = [];
  const avisoObra = letrero('aviso-obra', 384, 256, { fondo: '#f4d21c', banda: '#161616', tintaBanda: '#f4d21c', icono: '⚠️', titulo: 'PELIGRO', lineas: ['OBRA EN CONSTRUCCIÓN', 'Use casco y botas'], borde: '#161616' });
  const avisoAseo = letrero('aviso-aseo', 384, 256, { fondo: '#ffffff', banda: '#2d6a3e', icono: '♻️', titulo: 'OBRA LIMPIA', lineas: ['Aquí separamos los RCD', 'Altos del Parque'], borde: '#2d6a3e' });
  tramos.forEach(([a, b], idx) => {
    const t = new THREE.Group(), L = b - a;
    // postes de tubo de 2" con dado de concreto
    for (const x of [a, b]) { t.add(cil(.045, .045, H + .35, poste, x, (H + .35) / 2 - .05, z - .02, 10)); t.add(cil(.06, .06, .02, poste, x, H + .31, z - .02, 10)); t.add(caja(.22, .05, .22, M.concreto(), x, .025, z - .02)); }
    // correas por dentro (lado del lote)
    for (const y of [.35, 1.25, H - .1]) t.add(caja(L, .05, .05, poste, (a + b) / 2, y, z - .07));
    // riostra diagonal por dentro, anclada a una estaca
    if (idx % 2 === 0) { t.add(barra([a + .05, 1.5, z - .08], [a + .28, .02, z - .3], .025, riostra)); t.add(caja(.06, .12, .06, M.madera(), a + .28, .05, z - .3)); }
    // lámina trapezoidal real (nervio cada 25 cm) por fuera, mirando a la calle
    const geo = laminaGeo(L + .02, H, .24, .035, ondaTrap, { metrosU: 2.4, fase: a - .01 });
    const p = new THREE.Mesh(geo, lamTramo[idx % lamTramo.length]); p.position.set((a + b) / 2, H / 2 + .04, z + .03); p.castShadow = true; p.receiveShadow = true; t.add(p);
    // remate (flanche) arriba y traslapo entre tramos
    t.add(caja(L + .02, .045, .085, remate, (a + b) / 2, H + .06, z + .035)); t.add(caja(.05, H - .02, .012, remate, b, H / 2 + .04, z + .058));
    // oclusión al pie de la lámina, por dentro (hacia el lote)
    const f = franjaAO(L, .55, .34); f.rotation.y = Math.PI; f.position.set((a + b) / 2, .012, z + .02 - .275); t.add(f);
    // y por fuera, sobre el andén: sombra al pie y el polvo que se junta contra la lámina
    const fo = franjaAO(L, .4, .3); fo.position.set((a + b) / 2, .013, z + .06 + .2); t.add(fo);
    const po = decal(new THREE.PlaneGeometry(L + .2, .5).rotateX(-Math.PI / 2), matDecal(TXO.barro(), .55, 0xffffff), .014); po.position.set((a + b) / 2, 0, z + .3); t.add(po);
    // tornillos de la lámina sobre las correas (puntos claros)
    if (!MOVIL) { const tg = new THREE.SphereGeometry(.012, 5, 4), ms = []; for (const y of [.35, 1.25, H - .1]) for (let x = a + .1; x < b - .05; x += .25) ms.push(matriz(x, y, z + .05)); t.add(instancias(tg, mat({ color: 0xd8dcd8, metalness: .6, roughness: .35 }), ms)); }
    // avisos cada tanto
    if (idx % 4 === 1) t.add(panel(.6, .4, avisoObra, (a + b) / 2, 1.55, z + .065));
    if (idx % 4 === 3) t.add(panel(.75, .5, avisoAseo, (a + b) / 2, 1.5, z + .065));
    const tc = compacto(t); tc.visible = false; g.add(tc); piezas.push({ g: tc, x: (a + b) / 2 });
  });
  // portón vehicular de dos hojas (bisagras en los extremos), abre hacia adentro del lote
  const hojas = []; const w = (PORTON.x1 - PORTON.x0) / 2;
  for (const [lado, x] of [[1, PORTON.x0], [-1, PORTON.x1]]) {
    const h = new THREE.Group(); h.position.set(x, 0, z);
    const geo = laminaGeo(w - .1, H - .25, .24, .035, ondaTrap, { metrosU: 2.4 }); const p = new THREE.Mesh(geo, lam); p.position.set(lado * w / 2, H / 2 + .08, .03); p.castShadow = true; h.add(p);
    const marco = M.acero();
    h.add(caja(w - .02, .07, .07, marco, lado * w / 2, H - .02, 0)); h.add(caja(w - .02, .07, .07, marco, lado * w / 2, .15, 0)); h.add(caja(w - .02, .05, .05, marco, lado * w / 2, H / 2, -.01));
    h.add(caja(.07, H - .1, .07, marco, lado * (w - .04), H / 2 + .05, 0)); h.add(caja(.07, H - .1, .07, marco, lado * .06, H / 2 + .05, 0));
    h.add(barra([lado * .08, .19, -.03], [lado * (w - .06), H - .06, -.03], .025, marco));
    h.add(cil(.07, .07, H + .6, poste, 0, (H + .6) / 2 - .2, -.02, 10)); h.add(cil(.08, .08, .02, poste, 0, H + .41, -.02, 10));
    for (const y of [.4, H - .3]) h.add(cil(.03, .03, .14, M.negro(), lado * .1, y, -.02, 8));
    if (lado < 0) { h.add(caja(.12, .05, .04, M.negro(), lado * (w - .1), 1.1, .07)); h.add(cil(.012, .012, .5, M.acero(), lado * (w - .14), .3, -.05, 6)); }
    sombrear(h); h.visible = false; g.add(h); hojas.push({ g: h, lado });
  }
  // barro y rastro de llantas de volqueta desde el portón hacia adentro
  const rastro = new THREE.Group(); rastro.visible = false; g.add(rastro);
  { const w0 = PORTON.x1 - PORTON.x0 - .6, L = 7.5; rastro.add(decal(new THREE.PlaneGeometry(w0, L).rotateX(-Math.PI / 2), matDecal(TXO.rastro(), .85, 0xffffff), .011).translateX((PORTON.x0 + PORTON.x1) / 2).translateZ(z - .15 - L / 2));
    rastro.add(barro(3.2, 1.6, .013, .8, .2).translateX(PORTON.x0 + 2.2).translateZ(z - 1.0)); rastro.add(barro(2.6, 1.4, .013, .7, -.3).translateX(PORTON.x1 - 1.8).translateZ(z - 2.4)); }
  // aviso del portón sobre su poste
  const avPorton = new THREE.Group(); avPorton.position.set(PORTON.x0 - .45, 0, z + .08); avPorton.visible = false; g.add(avPorton);
  avPorton.add(panel(.8, .5, letrero('aviso-volquetas', 384, 240, { fondo: '#ffffff', banda: '#c8302a', icono: '🚚', titulo: 'ATENCIÓN', lineas: ['Entrada y salida', 'de volquetas'], borde: '#c8302a' }), 0, 2.0, 0));
  // puerta peatonal con marco, chapa y aviso
  const puerta = new THREE.Group(); puerta.position.set(PEATONAL.x0, 0, z); const pw = PEATONAL.x1 - PEATONAL.x0;
  { const geo = laminaGeo(pw - .1, 2.0, .24, .035, ondaTrap, { metrosU: 2.4 }); const pp = new THREE.Mesh(geo, lam); pp.position.set(pw / 2, 1.1, .03); puerta.add(pp);
    const mc = M.acero(); puerta.add(caja(pw - .02, .05, .05, mc, pw / 2, 2.1, 0)); puerta.add(caja(pw - .02, .05, .05, mc, pw / 2, .12, 0)); puerta.add(caja(.05, 2.0, .05, mc, .04, 1.1, 0)); puerta.add(caja(.05, 2.0, .05, mc, pw - .04, 1.1, 0));
    puerta.add(caja(.05, .16, .05, M.negro(), pw - .14, 1.05, .07)); puerta.add(caja(.08, .02, .04, M.tubo(), pw - .14, 1.12, .1));
    puerta.add(cil(.045, .045, H + .35, poste, 0, (H + .35) / 2 - .05, -.02, 10)); puerta.add(cil(.045, .045, H + .35, poste, pw, (H + .35) / 2 - .05, -.02, 10)); puerta.add(caja(pw, .05, .05, poste, pw / 2, H + .05, -.02));
    puerta.add(panel(.5, .32, letrero('aviso-peatonal', 320, 200, { fondo: '#ffffff', banda: '#1f5f99', icono: '🚶', titulo: 'PEATONAL', lineas: ['Solo personal', 'con dotación'], borde: '#1f5f99' }), pw / 2, 1.6, .07)); }
  sombrear(puerta); puerta.visible = false; g.add(puerta);
  // valla de la licencia: dos parales en perfil, marco y panel (el panel se pone con licencia())
  const valla = new THREE.Group(); valla.position.set(9.5, 0, z + .1); valla.visible = false; g.add(valla);
  const vallaFija = () => { const vf = new THREE.Group(); const ac = M.acero();
    for (const dx of [-1.6, 1.6]) { vf.add(caja(.1, 4.6, .1, ac, dx, 2.3, -.07)); vf.add(caja(.3, .06, .3, M.concreto(), dx, .03, -.07)); }
    vf.add(caja(3.78, 2.18, .05, ac, 0, 3.35, -.03)); for (const y of [2.6, 4.1]) vf.add(caja(3.3, .06, .06, ac, 0, y, -.08)); return sombrear(vf); };
  valla.add(vallaFija());
  sombrear(g);
  const C = { g, piezas, hojas, puerta, valla, abierto: 0,
    ponerAvance(a) { const n = Math.floor(a * piezas.length + 1e-6); piezas.forEach((p, i) => p.g.visible = i < n); const fin = a >= .999; hojas.forEach(h => h.g.visible = fin); puerta.visible = fin; avPorton.visible = fin; rastro.visible = fin; },
    abrir(f) { C.abierto = f; hojas.forEach(h => h.g.rotation.y = h.lado * f * 1.45); },
    licencia(numero, registro) {
      valla.clear(); valla.add(vallaFija());
      const t = panel(3.6, 2.0, tx('ob-valla-' + numero + registro, 1024, 568, (c, w, h) => {
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#2d5b1c'; c.fillRect(0, 0, w, 110); c.fillStyle = '#c9a227'; c.fillRect(0, 110, w, 8);
        c.fillStyle = '#fff'; c.font = '800 58px -apple-system,Helvetica,Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LICENCIA DE CONSTRUCCIÓN', w / 2, 58);
        c.fillStyle = '#2d5b1c'; c.font = '800 50px -apple-system,Helvetica,Arial,sans-serif'; c.fillText(numero, w / 2, 170);
        const filas = [['Proyecto', 'Altos del Parque · Vivienda multifamiliar'], ['Uso', 'Residencial · 6 pisos · 5.200 m²'], ['Titular', 'Constructora (proyecto de ejemplo)'], ['Gestión de RCD', registro]];
        c.textAlign = 'left'; filas.forEach(([k, v], i) => { const y = 250 + i * 66; c.fillStyle = i % 2 ? '#ffffff' : '#eef3ea'; c.fillRect(40, y - 30, w - 80, 60); c.fillStyle = '#55605a'; c.font = '600 30px -apple-system,Helvetica,Arial,sans-serif'; c.fillText(k, 64, y);
          c.fillStyle = i === 3 ? '#c8302a' : '#1d2120'; c.font = `${i === 3 ? 800 : 600} 32px -apple-system,Helvetica,Arial,sans-serif`; c.fillText(v, 330, y); });
        c.fillStyle = '#2d5b1c'; c.fillRect(0, h - 40, w, 40); c.fillStyle = '#fff'; c.font = '600 22px -apple-system,Helvetica,Arial,sans-serif'; c.textAlign = 'center'; c.fillText('Curaduría urbana · Valla informativa obligatoria', w / 2, h - 20);
        c.strokeStyle = '#2d5b1c'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
      }, { m: null, rep: false }), 0, 3.35, .0);
      valla.add(t); valla.visible = true; },
  };
  C.huellas = [huella('cerramiento oeste', LOTE.x0 + .26, PORTON.x0, LOTE.z1 - .22, LOTE.z1 - .02, { grupo: 'cerramiento' }), huella('cerramiento centro', PORTON.x1, PEATONAL.x0, LOTE.z1 - .22, LOTE.z1 - .02, { grupo: 'cerramiento' }), huella('cerramiento este', PEATONAL.x1, LOTE.x1 - .26, LOTE.z1 - .22, LOTE.z1 - .02, { grupo: 'cerramiento' })];
  C.huellas.forEach(h => h.activa = false);
  return C;
}

/* =====================================================================================================
   Campamento: contenedor de oficina, baños portátiles y portería
   ===================================================================================================== */
export function contenedor(x, z, rot, { color = 0xe9ecef, rotulo = 'OFICINA DE OBRA', escalera = true } = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; const L = 6.06, A = 2.44, H = 2.6, y0 = .3;
  const pin = mat({ map: TXO.mugre(), color, roughness: .5, metalness: .25, side: THREE.DoubleSide }), marco = mat({ color: 0x39424a, roughness: .5, metalness: .55 });
  const cuerpo = new THREE.Group();
  cuerpo.add(caja(L - .1, H - .1, A - .1, pin, 0, y0 + H / 2, 0));
  // paredes corrugadas (nervio cada 28 cm)
  const lado = (ancho, alto) => { const geo = laminaGeo(ancho, alto, .28, .045, ondaTrap, { metrosU: ancho }); return geo; };
  for (const s of [1, -1]) { const m = new THREE.Mesh(lado(L - .2, H - .24), pin); m.position.set(0, y0 + H / 2, s * (A / 2 - .03)); if (s < 0) m.rotation.y = Math.PI; cuerpo.add(m);
    const e = new THREE.Mesh(lado(A - .2, H - .24), pin); e.position.set(s * (L / 2 - .03), y0 + H / 2, 0); e.rotation.y = s * Math.PI / 2; cuerpo.add(e); }
  // techo, rieles, esquineros y piezas de esquina
  cuerpo.add(caja(L, .06, A, pin, 0, y0 + H - .02, 0));
  for (const s of [1, -1]) { cuerpo.add(caja(L, .12, .1, marco, 0, y0 + H - .06, s * (A / 2 - .05))); cuerpo.add(caja(L, .16, .1, marco, 0, y0 + .08, s * (A / 2 - .05))); cuerpo.add(caja(.1, .12, A, marco, s * (L / 2 - .05), y0 + H - .06, 0)); cuerpo.add(caja(.1, .16, A, marco, s * (L / 2 - .05), y0 + .08, 0)); }
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { cuerpo.add(caja(.14, H, .14, marco, dx * (L / 2 - .07), y0 + H / 2, dz * (A / 2 - .07)));
    for (const yy of [y0 + .09, y0 + H - .09]) cuerpo.add(caja(.18, .12, .17, mat({ color: 0x2b3238, roughness: .6, metalness: .5 }), dx * (L / 2 - .08), yy, dz * (A / 2 - .08))); }
  for (const dx of [-L / 2 + .6, L / 2 - .6]) for (const dz of [-A / 2 + .4, A / 2 - .4]) cuerpo.add(caja(.4, y0, .4, mat({ map: TXO.bloque(), roughness: .9 }), dx, y0 / 2, dz));    // apoyos en bloque
  // ventanas con marco, vidrio y reja
  const vid = M.vidrio(), rej = M.negro(), fz = A / 2 + .03;
  for (const dx of [-1.6, 1.25]) { cuerpo.add(caja(1.24, .94, .05, marco, dx, 1.85, fz)); cuerpo.add(caja(1.1, .8, .04, vid, dx, 1.85, fz + .02)); cuerpo.add(caja(.03, .8, .05, marco, dx, 1.85, fz + .03));
    cuerpo.add(caja(1.3, .05, .14, marco, dx, 1.38, fz + .05));   // alféizar
    const bars = []; for (let i = 0; i < 7; i++) bars.push(matriz(dx - .5 + i * (1 / 6), 1.85, fz + .1)); cuerpo.add(instancias(new THREE.BoxGeometry(.016, .86, .016), rej, bars)); cuerpo.add(caja(1.12, .02, .02, rej, dx, 2.26, fz + .1)); cuerpo.add(caja(1.12, .02, .02, rej, dx, 1.44, fz + .1)); }
  // ventana trasera
  cuerpo.add(caja(1.0, .6, .05, marco, .4, 1.95, -fz)); cuerpo.add(caja(.88, .48, .04, vid, .4, 1.95, -fz - .02));
  // puerta metálica con manija y bisagras
  cuerpo.add(caja(1.0, 2.12, .05, marco, -.1, y0 + 1.06, fz)); cuerpo.add(caja(.9, 2.02, .05, mat({ color: 0x7b8896, roughness: .45, metalness: .45 }), -.1, y0 + 1.04, fz + .015));
  for (let i = 0; i < 3; i++) cuerpo.add(caja(.7, .012, .01, marco, -.1, y0 + .5 + i * .55, fz + .045));
  cuerpo.add(caja(.14, .03, .04, M.tubo(), .22, y0 + 1.0, fz + .06)); cuerpo.add(caja(.05, .1, .02, M.negro(), .26, y0 + 1.06, fz + .045));
  // aire acondicionado: unidad exterior sobre ménsulas, con rejilla del ventilador, y tubería
  { const ac = new THREE.Group(); ac.position.set(2.45, .95, fz + .04); const bl = mat({ color: 0xf0f0ec, roughness: .45 });
    ac.add(caja(.78, .55, .3, bl, 0, 0, .15, { r: .02 })); ac.add(cil(.2, .2, .02, M.negro(), -.1, 0, .305, 20).rotateX(Math.PI / 2));
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.06 + i * .045, .005, 4, 24), M.acero()); r.position.set(-.1, 0, .315); ac.add(r); }
    for (let i = 0; i < 6; i++) ac.add(caja(.14, .008, .02, M.acero(), .27, -.18 + i * .07, .31));
    for (const dx of [-.3, .3]) { ac.add(caja(.04, .04, .36, M.acero(), dx, -.3, .15)); ac.add(barra([dx, -.3, .32], [dx, -.6, 0], .012, M.acero())); }
    ac.add(barra([.4, .1, .1], [.4, 1.25, .02], .018, mat({ color: 0xe8e8e2, roughness: .5 }))); ac.add(caja(.5, .03, .03, mat({ color: 0xe8e8e2, roughness: .5 }), .15, 1.25, .02));
    cuerpo.add(ac); }
  // unidad interior (se ve por la ventana) y lámpara sobre la puerta
  cuerpo.add(caja(.8, .25, .05, mat({ color: 0xf6f6f2, roughness: .5 }), 1.25, 2.38, fz + .02));
  cuerpo.add(caja(.22, .1, .12, M.negro(), -.1, y0 + 2.25, fz + .07)); cuerpo.add(caja(.18, .03, .08, mat({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: .5 }), -.1, y0 + 2.19, fz + .08));
  // rótulo del campamento
  const rt = panel(2.0, .38, rotuloTex('cont-' + rotulo, 640, 120, '#2d5b1c', rotulo), -1.6, 2.6, fz + .035); cuerpo.add(rt);
  // escalera metálica de dos pasos con descanso y pasamanos (no sale más de 65 cm del frente)
  if (escalera) { const es = new THREE.Group(), ac = M.acero(), rejilla = mat({ color: 0x6b7278, roughness: .5, metalness: .6 });
    es.add(caja(1.1, .04, .3, rejilla, -.1, y0 - .02, fz + .17)); es.add(caja(1.1, .04, .26, rejilla, -.1, .16, fz + .45));
    for (const sx of [-.66, .46]) { es.add(barra([sx, 0, fz + .62], [sx, y0, fz + .3], .022, ac)); es.add(caja(.04, y0, .04, ac, sx, y0 / 2, fz + .05)); }
    es.add(barra([.5, y0, fz + .32], [.5, y0 + .95, fz + .32], .02, ac)); es.add(barra([.5, .16, fz + .58], [.5, 1.1, fz + .58], .02, ac)); es.add(barra([.5, y0 + .95, fz + .32], [.5, 1.1, fz + .58], .018, ac));
    cuerpo.add(es); }
  g.add(compacto(cuerpo));
  g.add(sombraContacto(L, A, { margen: .45, fuerza: .6 })); g.add(barro(1.6, 1.0, .012, .7, .15).translateX(-.1).translateZ(fz + .9));
  sombrear(g);
  return g;
}
export function bano(x, z, rot = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const mp = TXO.mugreP(), az = mat({ map: mp, color: 0x1b5ea6, roughness: .42 }), azO = mat({ map: mp, color: 0x154c88, roughness: .45 }), azC = mat({ map: mp, color: 0x2a74c0, roughness: .4 }), bl = mat({ color: 0xf2f2ee, roughness: .3 });
  // base de patines y cuerpo moldeado, un poco más angosto arriba
  g.add(caja(1.04, .1, 1.04, azO, 0, .05, 0, { r: .03 }));
  { const geo = new THREE.BoxGeometry(1.0, 2.0, 1.0, 2, 4, 2), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 - (p.getY(i) + 1) / 2 * .05; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, az).translateY(1.1)); }
  for (let i = 0; i < 3; i++) { for (const s of [-1, 1]) g.add(caja(.035, 1.8, .05, azO, s * .5, 1.05, -.28 + i * .28)); g.add(caja(.05, 1.8, .035, azO, -.28 + i * .28, 1.05, -.5)); }
  // techo traslúcido abovedado con borde
  g.add(caja(1.02, .06, 1.02, azO, 0, 2.12, 0, { r: .02 }));
  const t = new THREE.Mesh(new THREE.SphereGeometry(.62, 18, 8, 0, Math.PI * 2, 0, .9), mat({ map: TXO.mugreP(), color: 0xb9bfc2, roughness: .6 })); t.scale.set(1, .32, 1); t.position.y = 1.99; g.add(t);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const n = caja(.03, .025, .5, azO, Math.cos(a) * .3, 2.13, Math.sin(a) * .3); n.rotation.y = -a + Math.PI / 2; n.rotation.x = 0; g.add(n); }   // nervios del techo
  g.add(cil(.06, .07, .08, mat({ color: 0x1d1f20, roughness: .5 }), 0, 2.2, 0, 10));
  // puerta en azul claro con marco, manija, indicador libre/ocupado, rejilla y letrero
  g.add(caja(.84, 1.9, .03, azO, 0, 1.05, .5)); g.add(caja(.76, 1.82, .03, azC, 0, 1.05, .515));
  for (let i = 0; i < 5; i++) g.add(caja(.4, .02, .02, azO, 0, 1.72 + i * .045, .535));
  g.add(caja(.05, .16, .05, bl, .3, 1.02, .535)); g.add(caja(.12, .05, .02, mat({ color: 0x2f9a3a, emissive: 0x1f6a28, emissiveIntensity: .4 }), .3, 1.2, .535));
  g.add(panel(.3, .3, letrero('bano', 128, 128, { fondo: '#ffffff', banda: '#1b5ea6', titulo: '🚻', lineas: ['BAÑO'] }), 0, 1.42, .534));
  // tubo de ventilación atrás
  g.add(cil(.05, .05, 1.1, mat({ color: 0x1d1f20, roughness: .5 }), .3, 1.9, -.47, 10));
  g.add(sombraContacto(1.04, 1.04, { margen: .28, fuerza: .55 }));
  sombrear(g); return g;
}
export function porteria() {
  const z = zona('porteria'), g = new THREE.Group(); g.position.set((z.x0 + z.x1) / 2, 0, (z.z0 + z.z1) / 2);
  const pin = mat({ map: TXO.mugre(), color: 0xf2f0ea, roughness: .55 }), marco = mat({ color: 0x3a4148, roughness: .5, metalness: .5 }), vid = M.vidrio();
  // placa, zócalo, muros y cubierta con alero
  g.add(caja(2.1, .12, 2.0, M.placa(), 0, .06, 0));
  g.add(caja(1.86, .3, 1.66, mat({ map: TXO.bloque(), roughness: .9 }), 0, .27, 0));
  g.add(caja(1.84, 2.1, 1.64, pin, 0, 1.47, 0));
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(caja(.08, 2.42, .08, marco, dx * .92, 1.33, dz * .82));
  const techo = new THREE.Mesh(laminaGeo(2.14, 2.04, .076, .018, ondaSeno, { metrosU: 1.52, seg: MOVIL ? 2 : 4 }), M.zinc()); techo.rotation.x = -Math.PI / 2 + .08; techo.position.y = 2.66; techo.castShadow = true; g.add(techo);
  g.add(caja(2.14, .1, .06, marco, 0, 2.6, .98)); g.add(caja(2.14, .1, .06, marco, 0, 2.6, -.98));
  // ventana grande al frente (hacia la entrada) y lateral, con mesón
  g.add(caja(1.3, .95, .05, marco, 0, 1.6, .83)); g.add(caja(1.2, .85, .04, vid, 0, 1.6, .85)); g.add(caja(1.4, .05, .22, marco, 0, 1.12, .9));
  g.add(caja(.05, .85, 1.0, marco, -.93, 1.65, .1)); g.add(caja(.04, .75, .9, vid, -.95, 1.65, .1));
  g.add(caja(.05, .85, 1.0, marco, .93, 1.65, .1)); g.add(caja(.04, .75, .9, vid, .95, 1.65, .1));
  // puerta atrás
  g.add(caja(.84, 1.96, .05, marco, .3, 1.4, -.83)); g.add(caja(.76, 1.9, .04, mat({ color: 0x7b8896, roughness: .45, metalness: .45 }), .3, 1.38, -.85)); g.add(caja(.1, .03, .04, M.tubo(), .58, 1.35, -.88));
  // letrero y lámpara
  g.add(panel(1.2, .26, rotuloTex('porteria', 480, 104, '#2d5b1c', 'PORTERÍA · REGISTRO'), 0, 2.34, .86));
  g.add(caja(.2, .08, .12, M.negro(), .75, 2.42, .9)); g.add(caja(.16, .02, .08, mat({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: .6 }), .75, 2.37, .92));
  // por dentro: mesa y silla (se ven por el vidrio)
  g.add(caja(1.0, .05, .45, M.madera(0x9a7a5a), 0, 1.05, .55)); g.add(caja(.4, .45, .4, mat({ color: 0x2b2f33, roughness: .6 }), 0, .7, 0));
  g.add(sombraContacto(2.1, 2.0, { margen: .32, fuerza: .5 })); g.add(barro(1.2, .7, .012, .6, .3).translateZ(-1.35));
  sombrear(g); return g;
}

/* =====================================================================================================
   Medidas de control
   ===================================================================================================== */
export function lavadoLlantas() {
  const z = zona('lavado'), g = new THREE.Group(); const W = z.x1 - z.x0, D = z.z1 - z.z0;
  g.position.set((z.x0 + z.x1) / 2, 0, (z.z0 + z.z1) / 2);
  g.add(caja(W, .06, D, M.placa(), 0, .03, 0));
  // dos fosos con rejilla de platina (una sola malla instanciada por foso) y marco de ángulo
  const pl = new THREE.BoxGeometry(.035, .025, .62);
  for (let i = 0; i < 2; i++) { const zz = -.6 + i * 1.2; g.add(caja(W - .3, .03, .7, mat({ color: 0x3d3428, roughness: .3 }), 0, .05, zz));
    const ms = []; for (let x = -W / 2 + .25; x < W / 2 - .2; x += .09) ms.push(matriz(x, .075, zz)); g.add(instancias(pl, M.acero(), ms));
    g.add(caja(W - .3, .04, .04, M.acero(), 0, .075, zz - .33)); g.add(caja(W - .3, .04, .04, M.acero(), 0, .075, zz + .33)); }
  // barro en las orillas
  g.add(plano(W - .4, .5, mat({ map: TXO.tierra(), color: 0x8a7158, roughness: .5, transparent: true, opacity: .7 }), 0, .065, 1.25));
  // tanque desarenador, motobomba y manguera
  const tq = new THREE.Group(); tq.position.set(-W / 2 - .7, 0, 0); g.add(tq);
  tq.add(torno([[0, 0], [.5, 0], [.52, .04], [.52, 1.05], [.48, 1.1], [0, 1.12]], mat({ color: 0x1c1d1e, roughness: .45 }), 22));
  for (const y of [.3, .75]) { const a = new THREE.Mesh(new THREE.TorusGeometry(.522, .012, 4, 28), mat({ color: 0x121314, roughness: .5 })); a.rotation.x = Math.PI / 2; a.position.y = y; tq.add(a); }
  tq.add(caja(.4, .28, .3, mat({ color: 0xc8302a, roughness: .45, metalness: .3 }), .1, .14, .65)); tq.add(cil(.06, .06, .3, M.negro(), .1, .3, .65, 10).rotateZ(Math.PI / 2));
  const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(.3, .2, .65), new THREE.Vector3(.7, .04, .8), new THREE.Vector3(1.2, .04, .5), new THREE.Vector3(1.4, .04, 0), new THREE.Vector3(1.0, .04, -.4), new THREE.Vector3(.75, .04, -.1)]);
  tq.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 40, .025, 6, false), mat({ color: 0xe8b923, roughness: .5 })));
  sombrear(g); return g;
}
export function proteccionSumidero(x, z) {
  const g = new THREE.Group(); g.position.set(x, Y_CALZADA, z);
  g.add(new THREE.Mesh(abollar(new THREE.BoxGeometry(1.2, .02, .75, 6, 1, 4), .02, 5), mat({ map: TXO.geotextil(), roughness: .95 })).translateY(.02).translateZ(.2));
  const saco = mat({ map: TXO.lona(), color: 0xcdbf9a, roughness: 1 });
  const sacoGeo = () => abollar(abombar(new THREE.BoxGeometry(.45, .16, .28, 3, 2, 2), .16, .1), .025, 3);
  for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(sacoGeo(), saco); s.position.set(-.6 + i * .4, .1, .62); s.rotation.y = entre(-.2, .2); g.add(s); }
  for (const dx of [-.75, .75]) { const s = new THREE.Mesh(sacoGeo(), saco); s.position.set(dx, .1, .3); s.rotation.y = Math.PI / 2 + entre(-.15, .15); g.add(s); }
  const s2 = new THREE.Mesh(sacoGeo(), saco); s2.position.set(-.1, .25, .62); s2.rotation.y = .1; g.add(s2);
  sombrear(g); return g;
}
export function proteccionArbol(x, z, r = .55) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const pol = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.7, 20, 1, true), mat({ map: TXO.polisombra(), transparent: true, alphaTest: .3, side: THREE.DoubleSide, roughness: .9 }));
  const uv = pol.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r / .4, uv.getY(i) * 1.7 / .4); pol.position.y = .95; g.add(pol);
  const m = M.madera(0xb89a74); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + .4; g.add(caja(.06, 1.95, .06, m, Math.cos(a) * (r + .03), .95, Math.sin(a) * (r + .03))); }
  for (const y of [.12, 1.78]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r + .01, .008, 4, 28), mat({ color: 0xd8c9a0, roughness: .9 })); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}

/* =====================================================================================================
   Acopio de materiales: cinco estibas (bloque, cemento, teja de zinc, lámina, postes con tablas y varilla)
   ===================================================================================================== */
export function acopioMateriales() {
  const z = zona('materiales'), g = new THREE.Group(); g.position.set((z.x0 + z.x1) / 2, 0, (z.z0 + z.z1) / 2);
  const items = [];
  const mEst = M.madera(0xc8ae88);
  const estiba = (x, zz, w = 1.2, d = 1.0) => { const e = new THREE.Group(); e.position.set(x, 0, zz);
    for (let i = 0; i < 5; i++) e.add(caja(w, .022, d / 5 - .035, mEst, 0, .133, -d / 2 + d / 10 + i * d / 5));
    for (let i = 0; i < 3; i++) e.add(caja(w, .022, .1, mEst, 0, .011, (i - 1) * (d / 2 - .05)));
    for (const s of [-1, 0, 1]) for (const t of [-1, 0, 1]) e.add(caja(.1, .08, .1, mEst, s * (w / 2 - .05), .062, t * (d / 2 - .05)));
    e.add(sombraContacto(w, d, { margen: .28, fuerza: .55 }));
    g.add(e); return e; };
  // 1. bloque de concreto: cubo trabado de 3 × 3 × 6
  const e1 = estiba(-1.9, -1.4);
  { const bg = new THREE.BoxGeometry(.39, .19, .19), ms = []; for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) for (let k = 0; k < 5; k++) { const rot = j % 2; ms.push(rot ? matriz(-.39 + i * .39, .245 + j * .195, -.39 + k * .195) : matriz(-.39 + i * .39, .245 + j * .195, -.39 + k * .195)); }
    const cara = mat({ map: TXO.bloqueCara(), roughness: .92 }), arriba = mat({ map: TXO.bloqueTop(), roughness: .92 });
    // caras: +x, -x (cabezas), +y, -y (con las celdas), +z, -z
    e1.add(instancias(bg, [cara, cara, arriba, arriba, cara, cara], ms));
    // zuncho plástico (dos vueltas por cada lado) y película estirable en las hiladas de abajo
    const zm = mat({ color: 0x2f5f9a, roughness: .45 });
    for (const d of [-.3, .3]) { e1.add(caja(1.19, .012, .03, zm, 0, 1.322, d)); e1.add(caja(.03, .012, .98, zm, d * 1.3, 1.322, 0));
      for (const s of [-1, 1]) { e1.add(caja(.006, 1.18, .03, zm, s * .592, .735, d)); e1.add(caja(.03, 1.18, .006, zm, d * 1.3, .735, s * .493)); } }
    const pel = new THREE.Mesh(abollar(new THREE.BoxGeometry(1.205, .62, 1.0, 6, 3, 5), .012, 5), mat({ color: 0xdfe7ea, roughness: .12, metalness: .1, transparent: true, opacity: .32, depthWrite: false }));
    pel.position.y = .45; pel.userData.noFundir = true; e1.add(pel);
    e1.add(decal(new THREE.PlaneGeometry(1.7, 1.4).rotateX(-Math.PI / 2), matDecal(TXO.polvo(), .55, 0xffffff), .012)); }
  // 2. cemento: 5 camadas cruzadas de bultos abombados, bajo plástico
  const e2 = estiba(-.4, -1.4);
  { const bg = abombar(new THREE.BoxGeometry(.47, .12, .72, 3, 2, 4), .12, .07), bm = mat({ map: TXO.cemento(), roughness: .95 }), ms = [];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) ms.push(j % 2 ? matriz(0, .2 + j * .125, -.24 + i * .48, Math.PI / 2 + entre(-.04, .04)) : matriz(-.25 + i * .5, .2 + j * .125, 0, entre(-.04, .04)));
    e2.add(instancias(bg, bm, ms));
    const pl = new THREE.Mesh(abollar(new THREE.BoxGeometry(1.24, .5, 1.06, 6, 3, 6), .04, 8), mat({ color: 0xe6edf0, roughness: .15, transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false })); pl.position.y = .55; pl.userData.noFundir = true; e2.add(pl);
    // bulto roto con cemento regado al pie, y un ladrillo que sujeta el plástico
    e2.add(decal(new THREE.PlaneGeometry(1.9, 1.6).rotateX(-Math.PI / 2), matDecal(TXO.derrame(), .85, 0xffffff), .013).translateX(.25).translateZ(.3));
    e2.add(caja(.2, .06, .1, mat({ color: 0xa9583a, roughness: .9 }), .3, .835, .1)); }
  // 3. teja de zinc n.º 6 (1,83 m) apilada sobre la estiba
  const e3 = estiba(1.4, -1.4);
  { const tg = laminaGeo(.8, 1.83, .076, .02, ondaSeno, { metrosU: 1.52 }); const zm = M.zinc();
    for (let i = 0; i < 12; i++) { const t = new THREE.Mesh(tg, zm); t.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + entre(-.015, .015)); t.position.set(entre(-.01, .01), .16 + i * .022, entre(-.01, .01)); e3.add(t); }
    for (const d of [-.55, .55]) e3.add(caja(.012, .3, .84, M.acero(), d, .28, 0)); }
  // 4. lámina trapezoidal verde del cerramiento
  const e4 = estiba(-1.55, 1.05, 1.4, 1.0);
  { const lg = laminaGeo(1.0, 2.3, .24, .035, ondaTrap, { metrosU: 2.4 }); const lm = M.lamina();
    for (let i = 0; i < 10; i++) { const t = new THREE.Mesh(lg, lm); t.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + entre(-.012, .012)); t.position.set(0, .17 + i * .036, entre(-.01, .01)); e4.add(t); }
    for (const d of [-.7, .7]) e4.add(caja(.012, .42, 1.04, M.acero(), d, .34, 0)); }
  items.push(e4);
  // 5. postes del cerramiento, tablas y un paquete de varilla corrugada sobre durmientes
  const e5 = estiba(1.25, 1.05, 1.4, 1.0);
  { const pm = M.posteVerde(), pg = new THREE.CylinderGeometry(.045, .045, 2.6, 10), ms = [];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6 - j; i++) ms.push(matriz(-.14 * (5 - j) / 2 + i * .14 - .1, .2 + j * .085, -.25, 0, 0, Math.PI / 2));
    e5.add(instancias(pg, pm, ms));
    const tm = M.madera(0xd0b088); for (let i = 0; i < 8; i++) e5.add(caja(2.4, .045, .19, tm, 0, .17 + (i % 4) * .047, .12 + Math.floor(i / 4) * .2));
    // varilla: durmientes y paquete amarrado con alambre
    const ox = mat({ color: 0x5e4232, roughness: .7, metalness: .5 }), vg = new THREE.CylinderGeometry(.0095, .0095, 4.4, 5), vs = [];
    for (const dx of [-3.3, -1.25, .8]) e5.add(caja(.12, .1, .5, M.madera(0x9a7a5a), dx, .05, 1.0));
    e5.add(sombraContacto(4.4, .4, { margen: .22, fuerza: .45 }).translateX(-1.25).translateZ(1.0));
    for (let j = 0; j < 4; j++) for (let i = 0; i < 14 - j; i++) vs.push(matriz(-1.25 + entre(-.03, .03), .115 + j * .02, 1.0 - .14 + i * .021 + j * .01, entre(-.004, .004), 0, Math.PI / 2));
    e5.add(instancias(vg, ox, vs));
    for (const dx of [-2.6, -1.25, .1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(.17, .005, 4, 14), M.negro()); a.rotation.y = Math.PI / 2; a.scale.set(1, .4, 1); a.position.set(dx, .15, 1.0); e5.add(a); }
  }
  items.push(e5);
  sombrear(g);
  return { g, items };
}

/* =====================================================================================================
   Equipos de topografía y suelos (etapa 0)
   ===================================================================================================== */
export function estacionTotal() { const g = new THREE.Group(); const al = mat({ color: 0xd8b02a, roughness: .45, metalness: .3 });
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; g.add(barra([Math.cos(a) * .34, 0, Math.sin(a) * .34], [Math.cos(a) * .06, 1.42, Math.sin(a) * .06], .02, al)); g.add(barra([Math.cos(a) * .34, 0, Math.sin(a) * .34], [Math.cos(a) * .36, -.04, Math.sin(a) * .36], .008, M.acero())); }
  g.add(cil(.1, .1, .05, al, 0, 1.43, 0, 14)); const eq = new THREE.Group(); eq.position.y = 1.46; g.add(eq);
  const cuerpo = mat({ color: 0xeceee8, roughness: .35 });
  eq.add(caja(.16, .06, .16, mat({ color: 0x2a2c2e, roughness: .5 }), 0, .03, 0, { r: .01 })); eq.add(caja(.08, .22, .18, cuerpo, -.08, .17, 0, { r: .015 })); eq.add(caja(.08, .22, .18, cuerpo, .08, .17, 0, { r: .015 }));
  const tel = cil(.045, .05, .2, mat({ color: 0x2a2c2e, roughness: .4 }), 0, .2, .02, 14); tel.rotation.x = Math.PI / 2; eq.add(tel); eq.add(caja(.1, .07, .01, mat({ color: 0x5aa9d6, emissive: 0x1a4a66, emissiveIntensity: .4 }), 0, .14, -.095)); g.userData.cabeza = eq;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
export function prisma() { const g = new THREE.Group(); g.add(cil(.015, .015, 2.0, mat({ color: 0xe8e8e2, metalness: .4, roughness: .4 }), 0, 1.0, 0, 6)); for (let i = 0; i < 8; i++) g.add(cil(.017, .017, .25, mat({ color: i % 2 ? 0xc8302a : 0xffffff, roughness: .5 }), 0, .15 + i * .25, 0, 6));
  g.add(cil(.065, .065, .05, mat({ color: 0xe86a2a, roughness: .4 }), 0, 2.03, 0, 14).rotateX(Math.PI / 2)); g.add(cil(.045, .045, .052, mat({ color: 0x9fd0ea, roughness: .05, metalness: .8 }), 0, 2.03, .002, 14).rotateX(Math.PI / 2)); g.add(cil(.02, .02, .06, M.negro(), 0, 1.4, .02, 8)); return g; }
export function cajaMuestras(caso) { const g = new THREE.Group(); const mm = M.madera(0xc0a07a); g.add(caja(1.0, .03, .5, mm, 0, .015, 0)); for (const s of [-1, 1]) { g.add(caja(1.0, .14, .02, mm, 0, .08, s * .24)); g.add(caja(.02, .14, .5, mm, s * .49, .08, 0)); }
  for (let i = 0; i < 3; i++) { const c = i === 2 && caso === 'contaminado' ? 0x22201c : i === 1 && caso === 'enterrados' ? 0x8f6a52 : 0x7a5a3e; const m = cil(.04, .04, .9, mat({ map: TXO.tierra(), color: c === 0x7a5a3e ? 0xffffff : c, roughness: .95 }), 0, .07, -.15 + i * .15, 10); m.rotation.z = Math.PI / 2; g.add(m);
    g.add(caja(.08, .01, .05, mat({ color: 0xffffff }), .5, .1, -.15 + i * .15)); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
export function estaca(x, z, color = 0xe86a2a) { const g = new THREE.Group(); g.position.set(x, 0, z); g.add(caja(.05, .6, .05, M.madera(0xd8c09a), 0, .3, 0)); g.add(caja(.055, .1, .055, mat({ color, roughness: .5 }), 0, .55, 0)); g.add(cil(.004, .004, .02, M.acero(), 0, .61, 0, 4)); return g; }

/* hallazgo: montículo de relleno con escombro. Todo lo que la excavación retira (terrones, pedazos, varillas) es
   BoxGeometry y la llanta es TorusGeometry: la etapa 0 los esconde por tandas mientras la retro carga la volqueta. */
const altoRelleno = (x, z) => .36 * Math.pow(Math.max(0, 1 - (x / 1.15) ** 2 - (z / .85) ** 2), .65);
function terron(rx, ry, rz, s) {   // caja deformada en domo (sigue siendo BoxGeometry), con textura proyectada desde arriba
  const geo = new THREE.BoxGeometry(1, 1, 1, 6, 3, 6), p = geo.attributes.position, uv = geo.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) + .5, p.getZ(i)).normalize(); p.setXYZ(i, v.x * rx, Math.max(0, v.y) * ry, v.z * rz); }
  abollar(geo, Math.min(rx, rz) * .22, s); for (let i = 0; i < p.count; i++) { if (p.getY(i) < 0) p.setY(i, 0); uv.setXY(i, p.getX(i) / 1.2, p.getZ(i) / 1.2); }
  geo.computeVertexNormals(); return geo;
}
export function hallazgoEnterrados(x, z) { const g = new THREE.Group(); g.position.set(x, 0, z);
  const tierra = mat({ map: TXO.escombro(), color: 0xa08a72, roughness: 1 }), tierraOsc = mat({ map: TXO.tierra(), color: 0xcfc0ac, roughness: 1 });
  const mats = [mat({ map: TXO.escombro(), color: 0xd27a50, roughness: .9 }), mat({ map: TXO.placa(), color: 0xc0bcb2, roughness: .95 }), mat({ color: 0x2b2b2b, roughness: .8 }), mat({ color: 0xe9eef0, roughness: .4 })];
  const ox = mat({ color: 0x6a4630, roughness: .7, metalness: .45 });
  const terrones = [[0, 0, .95, .34, .72], [-.55, .25, .55, .22, .45], [.6, -.2, .5, .2, .45], [.15, .45, .5, .18, .35], [-.25, -.42, .55, .2, .38]];
  const piezas = [];
  for (let i = 0; i < 18; i++) { const lad = i % 3 === 2, geo = abollar(lad ? new THREE.BoxGeometry(.24, .1, .12, 2, 1, 1) : new THREE.BoxGeometry(entre(.14, .34), entre(.06, .16), entre(.1, .28), 2, 1, 2), lad ? .025 : .05, i + 21);
    const m = new THREE.Mesh(geo, mats[i % 4]); const px = entre(-.8, .8), pz = entre(-.55, .55); m.position.set(px, altoRelleno(px, pz) + .02, pz); m.rotation.set(entre(-.4, .4), entre(0, 3), entre(-.4, .4)); m.castShadow = m.receiveShadow = true; piezas.push(m); }
  for (let i = 0; i < 4; i++) {   // varillas retorcidas que salen del relleno
    const m = new THREE.Mesh(new THREE.BoxGeometry(.018, .018, entre(.5, .9)), ox); const px = entre(-.5, .5), pz = entre(-.35, .35); m.position.set(px, altoRelleno(px, pz) + .05, pz); m.rotation.set(entre(-.5, .5), entre(0, 3), entre(-.3, .3)); m.castShadow = true; piezas.push(m); }
  // orden: un terrón y luego sus piezas, así cada tanda que se lleva la retro baja el montículo
  terrones.forEach(([tx0, tz0, rx, ry, rz], k) => { const m = new THREE.Mesh(terron(rx, ry, rz, k + 3), k % 2 ? tierraOsc : tierra); m.position.set(tx0, 0, tz0); m.castShadow = m.receiveShadow = true; g.add(m); piezas.slice(k * 3, k * 3 + 3).forEach(p => g.add(p)); });
  piezas.slice(15).forEach(p => g.add(p));
  const ll = new THREE.Mesh(new THREE.TorusGeometry(.32, .12, 10, 22), M.caucho()); ll.rotation.set(Math.PI / 2 - .22, 0, .12); ll.position.set(.62, altoRelleno(.62, .38) + .02, .38); ll.castShadow = true; g.add(ll);
  // relleno regado alrededor: contorno irregular y un halo de tierra suelta que se funde con el pasto
  const sh = new THREE.Shape(); for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI * 2, rr = 1.0 * (.84 + .16 * Math.sin(a * 3 + .7) * Math.cos(a * 2) + .07 * Math.sin(a * 9)); i ? sh.lineTo(Math.cos(a) * rr * 1.35, Math.sin(a) * rr * 1.05) : sh.moveTo(Math.cos(a) * rr * 1.35, Math.sin(a) * rr * 1.05); }
  const sg = new THREE.ShapeGeometry(sh, 4).rotateX(-Math.PI / 2); const suv = sg.attributes.uv, sp = sg.attributes.position; for (let i = 0; i < suv.count; i++) suv.setXY(i, sp.getX(i) / 1.3, sp.getZ(i) / 1.3);
  const suelo = new THREE.Mesh(sg, mat({ map: TXO.escombro(), color: 0x93826e, roughness: 1 })); suelo.position.y = .008; suelo.receiveShadow = true; g.add(suelo);
  const halo = barro(3.6, 2.9, .006, .9); g.add(halo);
  return g; }
/* mancha de hidrocarburo: irregular, brillante (se encoge en planta con scale x, z) */
export function manchaContaminada(x, z) { const g = new THREE.Group(); g.position.set(x, 0, z);
  const sh = new THREE.Shape(); const n = 22; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = 1.3 * (.78 + .22 * Math.sin(a * 3 + 1) * Math.cos(a * 2) + .08 * Math.sin(a * 7)); i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const geo = new THREE.ShapeGeometry(sh, 6).rotateX(-Math.PI / 2); const m = new THREE.Mesh(geo, mat({ color: 0x17130f, roughness: .12, metalness: .35, transparent: true, opacity: .9 })); m.position.y = .012; m.scale.set(1.2, 1, 1); m.receiveShadow = true; g.add(m);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24).rotateX(-Math.PI / 2), mat({ color: 0x3a2c20, roughness: 1, transparent: true, opacity: .45, depthWrite: false })); halo.position.y = .008; m.add(halo);
  return g; }

/* =====================================================================================================
   Limpieza del terreno (hallazgo del estudio de suelos)
   ===================================================================================================== */
/* excavación de verdad: el hueco baja 0,9 m bajo el terreno. Como el suelo del lote está en y≈0 y lo taparía, el interior
   usa un material que recorta la boca (el rayo de la cámara hasta el plano del terreno) y escribe la profundidad de esa
   boca: lo que está encima (gente, máquina, tierra) lo tapa normal y el pasto de adentro deja de verse. Crece con scale x, z.
   children[0] es el fondo (la etapa 0 le cambia el color cuando termina). */
const BOCA_Y = .016;
function matHueco(base, A, B, U) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, ...base });
  m.onBeforeCompile = sh => {
    sh.uniforms.uInv = U.inv; sh.uniforms.uPV = U.pv; sh.uniforms.uAB = { value: new THREE.Vector2(A, B) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;\nuniform mat4 uInv;\nuniform mat4 uPV;\nuniform vec2 uAB;')
      .replace('void main() {', `void main() {
        vec3 dirC = isOrthographic ? -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(vMundo - cameraPosition);
        vec3 bocaQ = vMundo + dirC * ((${BOCA_Y.toFixed(3)} - vMundo.y) / min(dirC.y, -1e-4));
        vec2 bocaL = abs((uInv * vec4(bocaQ, 1.0)).xz / uAB);
        if (pow(bocaL.x, 4.0) + pow(bocaL.y, 4.0) > 1.0) discard;
        vec4 bocaC = uPV * vec4(bocaQ, 1.0); gl_FragDepth = clamp(bocaC.z / bocaC.w * .5 + .5, 0.0, 1.0);`);
  };
  const clonar = m.clone.bind(m); m.clone = () => { const c = clonar(); c.onBeforeCompile = m.onBeforeCompile; c.clone = m.clone; return c; };
  return m;
}
export function excavacion(x, z, w = 2.6, d = 2.0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.userData.temporal = true;
  const A = (w - .3) / 2, B = (d - .3) / 2, PROF = .9, N = MOVIL ? 20 : 36, r = prng(7), f = Array.from({ length: N }, () => .9 + r() * .2);
  const U = { inv: { value: new THREE.Matrix4() }, pv: { value: new THREE.Matrix4() } };
  const alDibujar = me => { me.onBeforeRender = (rr, sc, cam) => { U.inv.value.copy(me.matrixWorld).invert(); U.pv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); }; me.castShadow = false; me.receiveShadow = true; me.frustumCulled = false; return me; };
  const sup = (k, ax, az, j = 1) => { const a = k / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = Math.pow(Math.abs(c) ** 4 + Math.abs(s) ** 4, -.25) * j; return [c * ax * e, s * az * e]; };
  /* malla de anillos: cada anillo [rx, rz, y, color, irregular]; las caras miran hacia «adentro» (se voltean si hace falta) */
  const anillos = (capas) => { const pos = [], col = [], uvs = [];
    for (let c = 0; c < capas.length - 1; c++) for (let k = 0; k < N; k++) {
      const q = [[c, k], [c, k + 1], [c + 1, k + 1], [c + 1, k]].map(([cc, kk]) => { const [ax, az, y, co, irr] = capas[cc]; const [px, pz] = sup(kk % N, ax, az, irr ? f[kk % N] : 1); return [px, y + (irr ? (hashP(kk % N, cc, 2, 3) - .5) * .06 : 0), pz, co]; });
      const [a0, b0, c0] = [q[0], q[1], q[2]].map(v => new THREE.Vector3(v[0], v[1], v[2])); const nrm = new THREE.Vector3().subVectors(b0, a0).cross(new THREE.Vector3().subVectors(c0, a0));
      const voltear = nrm.y < 0;   // corte y corona: siempre mirando hacia arriba (adentro del hueco o afuera del borde)
      for (const t of voltear ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { pos.push(q[t][0], q[t][1], q[t][2]); col.push(...q[t][3]); uvs.push((q[t][0] + q[t][2]) / 2.2, q[t][1] / 1.1); } }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); tg.computeVertexNormals(); return tg; };
  // estratos del corte: capa vegetal oscura, relleno con escombro (rojizo y gris), arcilla ocre y el fondo húmedo
  const capaV = [.42, .32, .24], relleno = [.78, .62, .52], relleno2 = [.66, .6, .56], arcilla = [.98, .72, .46], humedo = [.42, .34, .27];
  const corte = [[A, B, BOCA_Y, capaV], [A * .97, B * .97, -.1, capaV, 1], [A * .93, B * .93, -.16, relleno, 1], [A * .87, B * .87, -.34, relleno2, 1], [A * .82, B * .82, -.46, arcilla, 1], [A * .74, B * .74, -.7, arcilla.map(v => v * .8), 1], [A * .68, B * .68, -PROF, humedo, 1]];
  const mt = { map: TXO.tierra(), vertexColors: true };
  // fondo: abanico al nivel del fondo, con la misma orilla irregular
  { const pos = [], uvs = []; const [ax, az] = [A * .68, B * .68];
    for (let k = 0; k < N; k++) { const [x0, z0] = sup(k, ax, az, f[k]), [x1, z1] = sup(k + 1, ax, az, f[(k + 1) % N]); pos.push(0, -PROF, 0, x1, -PROF, z1, x0, -PROF, z0); uvs.push(0, 0, x1 / 2, z1 / 2, x0 / 2, z0 / 2); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); fg.computeVertexNormals();
    if (fg.attributes.normal.getY(0) < 0) { for (let i = 0; i < pos.length; i += 9) for (let j = 0; j < 3; j++) [pos[i + 3 + j], pos[i + 6 + j]] = [pos[i + 6 + j], pos[i + 3 + j]]; fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.computeVertexNormals(); }
    const fondo = alDibujar(new THREE.Mesh(fg, matHueco({ map: TXO.tierra(), color: 0x5a4636 }, A, B, U))); fondo.renderOrder = 1; g.add(fondo); }
  const paredes = alDibujar(new THREE.Mesh(anillos(corte), matHueco(mt, A, B, U))); paredes.renderOrder = 2; g.add(paredes);
  // donde se excava ya no hay pasto: al crecer el hueco se recogen las matas que quedan dentro del borde
  let escala = -1; const dibujar = paredes.onBeforeRender, mi = new THREE.Matrix4(), v = new THREE.Vector3(), cero = new THREE.Matrix4().makeScale(0, 0, 0);
  paredes.onBeforeRender = (rr, sc, cam, ...resto) => { dibujar(rr, sc, cam, ...resto);
    if (g.scale.x === escala) return; escala = g.scale.x; const inv = U.inv.value, ex = A + .45, ez = B + .45;
    sc.traverse(o => { if (!o.isInstancedMesh || !/pasto/i.test(o.name)) return; let cambio = false;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, mi); v.setFromMatrixPosition(mi).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if ((v.x / ex) ** 2 + (v.z / ez) ** 2 < 1) { o.setMatrixAt(i, cero); cambio = true; } }
      if (cambio) o.instanceMatrix.needsUpdate = true; }); };
  // pedazos de ladrillo y concreto que quedaron en el fondo, un charco y piedras asomando en el corte
  const mL = matHueco({ color: 0x8c4a30 }, A, B, U), mC = matHueco({ color: 0x8a867e }, A, B, U), mA = matHueco({ color: 0x2a241e, roughness: .1, metalness: .3 }, A, B, U);
  const ch = alDibujar(new THREE.Mesh(new THREE.CircleGeometry(.3, 14).rotateX(-Math.PI / 2), mA)); ch.scale.set(1.5, 1, .8); ch.position.set(-.25, -PROF + .01, .15); ch.renderOrder = 3; g.add(ch);
  for (let i = 0; i < 12; i++) { const c = alDibujar(new THREE.Mesh(abollar(new THREE.BoxGeometry(.16, .08, .11, 1, 1, 1), .04, i + 50), i % 2 ? mC : mL)); const a = r() * 6.28, rr = Math.sqrt(r()) * .55;
    c.position.set(Math.cos(a) * A * rr, -PROF + .035, Math.sin(a) * B * rr); c.rotation.set(r() - .5, r() * 3, r() - .5); c.renderOrder = 4; g.add(c); }
  // corona: el borde levantado con la tierra que sale, de la boca hacia afuera (encima del terreno: material normal)
  const tm = mat({ map: TXO.tierra(), color: 0xffffff, vertexColors: true, roughness: 1 });
  const borde = [[A, B, BOCA_Y, [.46, .4, .34]], [A + .14, B + .14, .19, [.78, .7, .6], 1], [A + .3, B + .3, .25, [.9, .82, .72], 1], [A + .48, B + .48, .12, [.88, .8, .7], 1], [A + .66, B + .66, .006, [.84, .78, .7], 1]];
  const co = new THREE.Mesh(anillos(borde), tm); co.castShadow = co.receiveShadow = true; g.add(co);
  // tierra removida: montículos abollados afuera del borde
  const tmm = mat({ map: TXO.tierra(), color: 0xa89480, roughness: 1 });
  for (const [mx, mz, s] of [[-A - .75, .1, 1], [A + .7, -.35, .8], [.1, -B - .75, .9], [.7, B + .7, .6]]) {
    const geo = abollar(new THREE.SphereGeometry(.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), .14, mx * 3 + mz); const m = new THREE.Mesh(geo, tmm); m.scale.set(s * (Math.abs(mx) > Math.abs(mz) ? .7 : 1.6), .6 * s, s * (Math.abs(mx) > Math.abs(mz) ? 1.6 : .7)); m.position.set(mx, 0, mz); m.castShadow = m.receiveShadow = true; g.add(m); }
  g.scale.set(.05, 1, .05); return g;
}
/* bolsa grande de lona (big bag) de 1 m³: costados abombados, cuatro asas y falda arriba */
export function granBolsa(color = 0xeeeee6, rotulo = null) {
  const g = new THREE.Group(); g.userData.tipo = 'granBolsa';
  const tono = new THREE.Color(color).multiply(new THREE.Color(0xddd6c3));
  const lona = mat({ map: TXO.lona(), color: tono.getHex(), vertexColors: true, roughness: .93 }), lonaT = mat({ map: TXO.lona(), color: tono.getHex(), roughness: .93 }), cinta = mat({ map: TXO.lona(), color: 0xb9ae94, roughness: .9 });
  // cuerpo lleno: costados abombados, arrugas de la tela y el pie sucio de tierra (colores por vértice)
  const geo = abollar(abombar(new THREE.BoxGeometry(.88, .85, .88, 7, 7, 7), .85, .075, .03), .022, rotulo ? rotulo.length : 3), p = geo.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + .425, sucio = Math.max(0, 1 - y / .28), arr = .93 + hashP(+p.getX(i).toFixed(3), +y.toFixed(3), +p.getZ(i).toFixed(3), 9) * .1;
    col.push(arr * (1 - sucio * .42), arr * (1 - sucio * .48), arr * (1 - sucio * .56)); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const cuerpo = new THREE.Mesh(geo, lona); cuerpo.position.y = .43; g.add(cuerpo);
  // cintas de izaje cosidas en las esquinas (bajan por el costado), asas arriba y el bolsillo de documentos
  for (const [x, z] of [[.43, .43], [.43, -.43], [-.43, .43], [-.43, -.43]]) { const s = Math.atan2(x, z) + Math.PI / 4;
    const c = caja(.075, .8, .012, cinta, x * .98, .43, z * .98); c.rotation.y = s; g.add(c);
    const a = new THREE.Mesh(new THREE.TorusGeometry(.075, .014, 6, 14, Math.PI), cinta); a.position.set(x * .9, .87, z * .9); a.rotation.set(-.35 * Math.sign(z), s, 0); g.add(a); }
  g.add(caja(.88 * 1.07, .045, .012, cinta, 0, .62, -.47)); g.add(caja(.88 * 1.07, .045, .012, cinta, 0, .62, .47));   // faja de refuerzo
  g.add(caja(.2, .26, .01, mat({ color: 0xd9dcd2, roughness: .3, transparent: true, opacity: .75 }), -.26, .32, -.475));
  if (rotulo) {   // abierta arriba: se ve lo que lleva
    g.add(torno([[.0, .86], [.4, .86], [.43, .9], [.36, .93], [.0, .9]], lonaT, 16));
    if (rotulo === 'LLANTAS') { const ll = new THREE.Mesh(new THREE.TorusGeometry(.24, .085, 8, 20), M.caucho()); ll.rotation.set(Math.PI / 2 - .25, 0, .1); ll.position.set(.04, .95, -.03); g.add(ll); }
    else if (rotulo === 'PLÁSTICO') { const cs = [0x2f6fb0, 0xe9e9e4, 0x1d1d1d, 0x6aa84f, 0xd9d2c0];
      for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(abollar(new THREE.IcosahedronGeometry(.12, 1), .07, i + 4), mat({ color: cs[i % 5], roughness: .35, metalness: .05 })); b.scale.set(1.2, .6, 1); b.position.set(Math.cos(i * 2.4) * .2, .93 + (i % 3) * .02, Math.sin(i * 2.4) * .2); b.rotation.y = i; g.add(b); } }
    else { const t = new THREE.Mesh(abollar(new THREE.SphereGeometry(.36, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), .06, 2), mat({ map: TXO.tierra(), color: 0x8a6e52, roughness: 1 })); t.scale.y = .25; t.position.y = .9; g.add(t); }
  } else g.add(torno([[0, .86], [.2, .86], [.13, .97], [.09, 1.0], [0, 1.0]], lonaT, 12));   // cerrada con su falda amarrada
  if (rotulo) { const r = panel(.5, .5, letrero('bb-' + rotulo, 256, 256, rotulo === 'RESPEL' ? { fondo: '#ffffff', banda: '#d23a2a', icono: '☣️', titulo: 'RESPEL', lineas: ['Tierra con', 'hidrocarburos'], borde: '#d23a2a' } : { fondo: '#ffffff', banda: '#2d5b1c', icono: '♻️', titulo: rotulo, lineas: ['Aprovechable', 'Separado en obra'], borde: '#2d5b1c' }), 0, .42, .492, 0, { roughness: .8 }); g.add(r); }
  sombrear(g); return g;
}
export function llanta() { const g = new THREE.Group(); g.userData.tipo = 'llanta';
  const perfil = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2; perfil.push([.31 + Math.cos(a) * .1, Math.sin(a) * .12]); }
  const m = torno(perfil, M.caucho(), 24); m.position.y = .12; g.add(m);   // acostada en el suelo
  const lab = new THREE.Mesh(new THREE.TorusGeometry(.412, .018, 4, 32), mat({ color: 0x141516, roughness: 1 })); lab.rotation.x = Math.PI / 2; lab.position.y = .12; g.add(lab);
  const rin = torno([[.21, .02], [.2, .12], [.21, .22]], M.acero(), 20); g.add(rin);
  sombrear(g); return g; }
/* cinta de peligro con estacas alrededor de un rectángulo (zona delimitada); avance de 0 a 1 la va mostrando */
export function cintaPeligro(x0, x1, z0, z1) {
  const g = new THREE.Group(); g.userData.temporal = true;
  const est = mat({ color: 0xe86a2a, roughness: .6 }), blanco = mat({ color: 0xf2f2ee, roughness: .6 }), cinta = mat({ map: TXO.cinta(), roughness: .55, side: THREE.DoubleSide });
  const esq = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], tramos = [];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = esq[i], [bx, bz] = esq[(i + 1) % 4];
    const p = new THREE.Group(); p.add(cil(.03, .035, 1.0, est, ax, .5, az, 8)); p.add(cil(.032, .032, .12, blanco, ax, .78, az, 8)); p.add(cil(.12, .14, .04, mat({ color: 0x1c1d1e, roughness: .7 }), ax, .02, az, 12)); g.add(p);
    const L = Math.hypot(bx - ax, bz - az), geo = new THREE.PlaneGeometry(L, .075, 12, 1), pp = geo.attributes.position, uv = geo.attributes.uv;
    for (let k = 0; k < pp.count; k++) { const t = pp.getX(k) / L + .5; pp.setY(k, pp.getY(k) - Math.sin(t * Math.PI) * .06); uv.setX(k, t * L / 1.2); }
    const t = new THREE.Mesh(geo, cinta); t.position.set((ax + bx) / 2, .86, (az + bz) / 2); t.rotation.y = -Math.atan2(bz - az, bx - ax); g.add(t); tramos.push(t);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, ponerAvance(a) { tramos.forEach((t, i) => t.visible = a >= (i + 1) / 4 - .01); g.children.filter(c => !tramos.includes(c)).forEach((c, i) => c.visible = a >= i / 4); } };
}
/* carga de la volqueta: un montón de escombro que crece dentro de la tolva */
export function cargaTolva(color = 0x8a7a68) {
  const geo = new THREE.BoxGeometry(4.1, 1, 2.1, 16, 1, 8), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const x = p.getX(i) / 2.05, z = p.getZ(i) / 1.05; const mont = Math.max(0, 1 - x * x * .9 - z * z * .7); p.setY(i, .5 + mont * .35 + (hashP(+p.getX(i).toFixed(3), 0, +p.getZ(i).toFixed(3), 3) - .5) * .12 * mont); }
  geo.computeVertexNormals(); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * .9);
  const c = new THREE.Color(color).lerp(new THREE.Color(0xffffff), .35);
  const m = new THREE.Mesh(geo, mat({ map: TXO.escombro(), color: c.getHex(), roughness: 1 })); m.castShadow = m.receiveShadow = true;
  // pedazos sueltos de concreto, ladrillo y bloque sobre el montón (en la escala del montón: se aplanan mientras llena)
  if (!MOVIL) { const altoM = (x, z) => { const X = x / 2.05, Z = z / 1.05; const mont = Math.max(0, 1 - X * X * .9 - Z * Z * .7); return .5 + mont * .35; };
    const r = prng(color % 9973 + 11), cols = [0x9d978c, 0xa04f33, 0x7c766c, 0xaaa396];
    cols.forEach((cc, ci) => { const geo = abollar(new THREE.BoxGeometry(.2, .13, .15, 2, 2, 2), .07, ci + 3), ms = [];
      for (let i = 0; i < 16; i++) { const x = (r() - .5) * 3.4, zz = (r() - .5) * 1.7, sc = .6 + r() * .9; ms.push(matriz(x, altoM(x, zz) - .01, zz, r() * 6, (r() - .5) * .8, (r() - .5) * .8, sc)); }
      const im = instancias(geo, mat({ color: new THREE.Color(cc).lerp(new THREE.Color(color), .25).getHex(), roughness: .95 }), ms); m.add(im); }); }
  m.position.set(0, .07, 0); m.scale.y = .01; m.userData.llenar = f => { m.scale.y = Math.max(.01, f) * 1.05; m.position.y = .07 + m.scale.y / 2; }; return m;
}

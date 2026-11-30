/* Residuos de la oficina y la cafetería de SepaR³a, en 3D. Ver js/residuos3d.js.
   MODELOS = { id: (K) => THREE.Group }, K = { THREE, geo, tex, motor, MOVIL }. Escala real en metros, origen en el centro
   de la base (el objeto se apoya en y = 0). El juego los muestra a 1,6 veces su tamaño: los detalles que dan la lectura
   (etiquetas, grietas, manchas) van marcados y con contraste, para que se entiendan en un video beam.
   Todo es procedimental: texturas dibujadas en canvas (con caché) y materiales PBR de geo.mat (compartidos). */

let T = null, G = null, Q = 1, ANISO = 4;
const TX = {};                                  // caché de texturas de canvas
function ini(K) { if (T) return; T = K.THREE; G = K.geo; Q = K.MOVIL ? .5 : 1; ANISO = (K.motor && K.motor.ANISO) || 4; }

/* ---------- utilidades ---------- */
function rnd(s) { let x = (s >>> 0) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
const lerp = (a, b, t) => a + (b - a) * t;
const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/* lienzo con caché: se dibuja en coordenadas fijas (w × h) y se guarda a la resolución de la calidad (Q) */
function lz(clave, w, h, dib, { color = true, rep = false } = {}) {
  if (TX[clave]) return TX[clave];
  const c = document.createElement('canvas'); c.width = Math.max(16, Math.round(w * Q)); c.height = Math.max(16, Math.round(h * Q));
  const g = c.getContext('2d'); g.scale(c.width / w, c.height / h); dib(g, w, h, rnd(clave.length * 7919 + clave.charCodeAt(0) * 131 + (clave.charCodeAt(clave.length - 1) || 0)));
  const t = new T.CanvasTexture(c); t.anisotropy = ANISO; if (color) t.colorSpace = T.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = T.RepeatWrapping;
  TX[clave] = t; return t;
}
const mat = p => G.mat(p);
function me(geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sombra = true) {
  const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = sombra; o.receiveShadow = true; return o;
}
const grupo = (...h) => { const g = new T.Group(); for (const o of h) if (o) g.add(o); return g; };
const fuente = (s, peso = 700, fam = 'Helvetica,Arial,sans-serif') => `${peso} ${s}px ${fam}`;
/* manchas suaves */
function mancha(g, x, y, r, rgb, a) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
function grano(g, w, h, n, cols, a, r0, r1, R) { for (let i = 0; i < n; i++) { g.globalAlpha = a * (.3 + .7 * R()); g.fillStyle = cols[(R() * cols.length) | 0]; const r = lerp(r0, r1, R()); g.fillRect(R() * w, R() * h, r, r); } g.globalAlpha = 1; }
/* anillo de café (borde más oscuro, irregular, como queda al secarse) */
function anillo(g, x, y, r, R, a = .35, rgb = '120,74,36') {
  g.save(); for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i <= 64; i++) { const t = i / 64 * Math.PI * 2, rr = r * (1 + (R() - .5) * .04) - k * 1.2; g.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr); }
    g.strokeStyle = `rgba(${rgb},${a * (1 - k * .3)})`; g.lineWidth = 2.5 - k * .6; g.stroke(); }
  g.globalAlpha = .12; g.fillStyle = `rgb(${rgb})`; g.beginPath(); g.arc(x, y, r * .97, 0, 7); g.fill(); g.restore();
}
/* grietas ramificadas (vidrio, plástico) */
function grietas(g, x, y, n, largo, R, { col = 'rgba(235,240,245,.9)', ancho = 1.6, sombra = null, ramas = 2 } = {}) {
  const rama = (x, y, a, l, w, k) => {
    g.beginPath(); g.moveTo(x, y); let px = x, py = y;
    for (let d = 0; d < l; d += 6) { a += (R() - .5) * .35; px += Math.cos(a) * 6; py += Math.sin(a) * 6; g.lineTo(px, py);
      if (k > 0 && R() < .06) rama(px, py, a + (R() < .5 ? 1 : -1) * (.4 + R() * .8), l * .35 * R() + 10, w * .7, k - 1); }
    if (sombra) { g.strokeStyle = sombra; g.lineWidth = w + 2; g.stroke(); }
    g.strokeStyle = col; g.lineWidth = w; g.stroke();
  };
  for (let i = 0; i < n; i++) rama(x, y, i / n * Math.PI * 2 + R() * .5, largo * (.5 + R() * .6), ancho, ramas);
}
/* código de barras */
function barras(g, x, y, w, h, R) { g.fillStyle = '#fff'; g.fillRect(x - 4, y - 4, w + 8, h + 8); g.fillStyle = '#111'; let px = x; while (px < x + w - 3) { const b = 1 + (R() * 3 | 0); g.fillRect(px, y, b, h); px += b + 1 + (R() * 3 | 0); } }
/* geometría: deforma cada vértice con f(v) (v es un Vector3 editable) */
function deformar(geo, f) { const p = geo.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v, i); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); return geo; }
function tubo(puntos, r, m, seg = 64, rad = 8) { const c = new T.CatmullRomCurve3(puntos.map(p => new T.Vector3(...p))); return me(new T.TubeGeometry(c, seg, r, rad, false), m); }
function rectRed(w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
/* papel: lámina con curva (los dos lados), impresa arriba y lisa debajo */
function lamina(w, d, sx, sz, f, mArriba, mAbajo) {
  const geo = new T.PlaneGeometry(w, d, sx, sz); geo.rotateX(-Math.PI / 2); deformar(geo, f);
  const a = me(geo, mArriba), b = me(geo, mAbajo); return grupo(a, b);
}

/* ======================= texturas ======================= */
/* hoja carta impresa: encabezado, párrafos de «texto» gris, tabla o gráfica; v = variante */
function texHoja(v) {
  return lz('hoja' + v, 600, 776, (g, w, h, R) => {
    g.fillStyle = '#f7f6f1'; g.fillRect(0, 0, w, h);
    grano(g, w, h, 5000, ['#e9e6dc', '#ffffff'], .5, .6, 1.4, R);
    const gris = ['#5f6368', '#7b8086', '#8e9399'];
    const linea = (x, y, ancho, alto = 7, c = gris[1 + (R() * 2 | 0)]) => { let px = x; g.fillStyle = c; while (px < x + ancho - 12) { const pw = Math.min(14 + R() * 46, x + ancho - px); g.fillRect(px, y, pw, alto); px += pw + 7; } };
    // encabezado: logo genérico (hoja verde) y título
    g.fillStyle = '#4f8a2c'; g.beginPath(); g.ellipse(70, 66, 20, 20, 0, 0, 7); g.fill(); g.fillStyle = '#f7f6f1'; g.beginPath(); g.ellipse(70, 66, 8, 14, .6, 0, 7); g.fill();
    g.fillStyle = '#3c4043'; g.fillRect(104, 52, 230 + R() * 60, 15); g.fillStyle = '#9aa0a6'; g.fillRect(104, 74, 160, 8);
    g.fillStyle = '#c3c6c9'; g.fillRect(50, 104, w - 100, 2);
    let y = 130;
    g.fillStyle = '#3c4043'; g.fillRect(50, y, 200 + R() * 100, 11); y += 30;
    const parrafo = n => { for (let i = 0; i < n; i++) { linea(50, y, i === n - 1 ? 180 + R() * 220 : w - 100); y += 17; } y += 12; };
    parrafo(5 + (R() * 3 | 0));
    if (v === 1) {     // tabla
      const x0 = 50, cw = (w - 100) / 4; g.strokeStyle = '#a8acb0'; g.lineWidth = 1.5;
      for (let r = 0; r <= 6; r++) { g.beginPath(); g.moveTo(x0, y + r * 22); g.lineTo(w - 50, y + r * 22); g.stroke(); }
      g.fillStyle = '#dfe1e3'; g.fillRect(x0, y, w - 100, 22);
      for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { g.fillStyle = r ? gris[2] : gris[0]; g.fillRect(x0 + c * cw + 8, y + r * 22 + 8, 30 + R() * (cw - 50), 6); }
      y += 160;
    } else if (v === 2) {     // gráfica de barras
      g.strokeStyle = '#8e9399'; g.lineWidth = 2; g.beginPath(); g.moveTo(70, y); g.lineTo(70, y + 150); g.lineTo(w - 70, y + 150); g.stroke();
      for (let i = 0; i < 8; i++) { const bh = 30 + R() * 110; g.fillStyle = i % 3 === 0 ? '#6f9a52' : '#9ea3a8'; g.fillRect(90 + i * 56, y + 150 - bh, 34, bh); }
      y += 180;
    } else { for (let i = 0; i < 5; i++) { g.fillStyle = gris[0]; g.beginPath(); g.arc(62, y + 4, 3.5, 0, 7); g.fill(); linea(76, y, w - 160 - R() * 140); y += 20; } y += 12; }
    while (y < h - 90) parrafo(3 + (R() * 4 | 0));
    linea(50, h - 70, 120, 6, '#aab0b5'); g.fillStyle = '#9aa0a6'; g.fillRect(w / 2 - 8, h - 48, 16, 8);
    // uso: marcas de dedos, un anillo de tinto en una, doblez
    mancha(g, w * R(), h * R(), 90, '150,140,120', .07);
    if (v === 0) anillo(g, w * .72, h * .78, 58, R, .3);
    if (v === 2) { g.fillStyle = 'rgba(40,60,160,.55)'; g.font = 'italic 600 30px Georgia,serif'; g.fillText('Revisado ✓', w - 230, h - 110); }
    g.fillStyle = 'rgba(120,110,95,.18)'; g.fillRect(0, h * .5 - 1, w, 2); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(0, h * .5 + 1, w, 1.5);
  });
}
function texPapelLiso() { return lz('papelLiso', 128, 128, (g, w, h, R) => { g.fillStyle = '#f1efe9'; g.fillRect(0, 0, w, h); grano(g, w, h, 400, ['#e2dfd5', '#fff'], .5, .6, 1.4, R); }); }

/* portada de revista: foto (paisaje con casa), cabezote, titulares, código de barras */
function texRevista() {
  return lz('revista', 600, 786, (g, w, h, R) => {
    let gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2f8fb7'); gr.addColorStop(.5, '#9ad1d4'); gr.addColorStop(.62, '#f6d58e'); gr.addColorStop(1, '#e07b39');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    mancha(g, 430, 330, 130, '255,240,190', .9);
    g.fillStyle = '#2f6b3a'; g.beginPath(); g.moveTo(0, 560); for (let x = 0; x <= w; x += 20) g.lineTo(x, 520 - Math.sin(x * .012) * 60 - Math.sin(x * .031) * 18); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#4f8a2c'; g.beginPath(); g.moveTo(0, 640); for (let x = 0; x <= w; x += 20) g.lineTo(x, 610 - Math.sin(x * .02 + 1) * 30); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    // casa
    g.fillStyle = '#f4efe6'; g.fillRect(150, 470, 170, 120); g.fillStyle = '#b4492f'; g.beginPath(); g.moveTo(130, 475); g.lineTo(235, 400); g.lineTo(340, 475); g.fill();
    g.fillStyle = '#3d4a55'; g.fillRect(180, 505, 40, 40); g.fillRect(255, 520, 36, 70);
    // cabezote
    g.fillStyle = '#ffffff'; g.font = fuente(150, 900); g.textAlign = 'center'; g.textBaseline = 'top'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 8; g.fillText('VIVIR', w / 2, 18); g.shadowBlur = 0;
    g.fillStyle = '#ffde3b'; g.fillRect(36, 182, 250, 44); g.fillStyle = '#1f2a33'; g.font = fuente(30, 800); g.textAlign = 'left'; g.fillText('CASA VERDE', 50, 189);
    g.fillStyle = '#fff'; g.font = fuente(34, 800); g.fillText('Ideas para', 40, 250); g.fillText('reciclar', 40, 288);
    g.font = fuente(24, 600); g.fillText('20 recetas fáciles', 40, 340); g.fillText('Huerta en el balcón', 40, 372);
    barras(g, 40, h - 100, 120, 60, R); g.fillStyle = '#fff'; g.font = fuente(22, 800); g.textAlign = 'right'; g.fillText('$ 12.900', w - 30, h - 46);
    // desgaste: brillo rayado y esquina pelada
    g.globalAlpha = .18; g.strokeStyle = '#fff'; for (let i = 0; i < 30; i++) { g.lineWidth = .5 + R(); g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.lineTo(x + (R() - .5) * 120, y + (R() - .5) * 40); g.stroke(); } g.globalAlpha = 1;
    anillo(g, w * .64, h * .7, 60, R, .28, '90,55,25');
  });
}
function texRevistaAtras() {
  return lz('revistaAtras', 300, 393, (g, w, h, R) => {
    g.fillStyle = '#d6333b'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h * .42, 80, 0, 7); g.fill();
    g.fillStyle = '#d6333b'; g.font = fuente(46, 900); g.textAlign = 'center'; g.fillText('-30%', w / 2, h * .46); g.fillStyle = '#fff'; g.font = fuente(26, 800); g.fillText('ESTA SEMANA', w / 2, h * .78);
  });
}
function texCanto() { return lz('cantoPaginas', 256, 32, (g, w, h, R) => { g.fillStyle = '#ece8df'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 1.5) { g.fillStyle = `rgba(${R() < .3 ? '120,110,100' : '255,255,255'},${.25 + R() * .3})`; g.fillRect(0, y, w, .7); } }); }

/* papel kraft (sobre de manila): fibras, tono irregular, dobleces, mancha y etiqueta escrita a mano */
function texKraft(lado) {
  return lz('kraft' + lado, 460, 648, (g, w, h, R) => {
    g.fillStyle = '#c89f62'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) mancha(g, R() * w, R() * h, 60 + R() * 120, R() < .5 ? '150,110,60' : '225,190,130', .14);
    grano(g, w, h, 9000, ['#a77d45', '#dcb57a', '#8e6a3a'], .45, .5, 1.6, R);
    g.globalAlpha = .22; g.strokeStyle = '#7d5a2e'; for (let i = 0; i < 260; i++) { g.lineWidth = .5; g.beginPath(); const x = R() * w, y = R() * h, a = R() * 6.3; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke(); } g.globalAlpha = 1;
    // bordes gastados
    g.strokeStyle = 'rgba(110,78,40,.45)'; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
    if (lado === 'atras') {
      // solapa (triángulo truncado) con su pegante y el borde
      const fh = 190; g.fillStyle = 'rgba(120,85,40,.18)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w * .72, fh); g.lineTo(w * .28, fh); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(90,60,25,.55)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 2); g.lineTo(w * .28, fh); g.lineTo(w * .72, fh); g.lineTo(w, 2); g.stroke();
      // costura central y dobleces de uso
      g.strokeStyle = 'rgba(100,70,35,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, fh); g.lineTo(w / 2, h); g.stroke();
      g.fillStyle = 'rgba(90,60,30,.16)'; g.fillRect(0, h * .56, w, 3); g.fillStyle = 'rgba(255,235,200,.25)'; g.fillRect(0, h * .56 + 3, w, 2);
      // etiqueta escrita a mano
      g.save(); g.translate(w / 2, h * .74); g.rotate(-.04); g.fillStyle = '#fbfaf4'; g.fillRect(-150, -55, 300, 110); g.strokeStyle = 'rgba(0,0,0,.12)'; g.strokeRect(-150, -55, 300, 110);
      g.fillStyle = '#1c3a8a'; g.font = 'italic 600 40px "Bradley Hand","Segoe Print",Georgia,serif'; g.textAlign = 'center'; g.fillText('Contabilidad', 0, -8); g.font = 'italic 500 28px "Bradley Hand","Segoe Print",Georgia,serif'; g.fillText('Facturas nov.', 0, 34); g.restore();
      anillo(g, w * .28, h * .42, 52, R, .32, '95,55,20');
    } else { g.fillStyle = 'rgba(60,40,20,.5)'; for (let i = 0; i < 4; i++) g.fillRect(w * .35, h * .5 + i * 28, w * .45 - i * 30, 5); }
  });
}

/* etiqueta del tóner y franja de la tapa */
function texToner() {
  return lz('tonerEtq', 720, 160, (g, w, h, R) => {
    g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#111'; g.fillRect(0, 0, 150, h); g.fillStyle = '#fff'; g.font = fuente(58, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('K', 75, h / 2);
    g.textAlign = 'left'; g.fillStyle = '#141414'; g.font = fuente(50, 900); g.fillText('TÓNER NEGRO', 172, 48);
    g.font = fuente(26, 600); g.fillStyle = '#444'; g.fillText('TN-2050 · láser · 2.600 pág.', 174, 98);
    g.fillStyle = '#2b2b2b'; g.font = fuente(20, 500); g.fillText('No arrojar al fuego · Devolver al fabricante', 174, 134);
    barras(g, 600, 30, 90, 58, R);
    // polvo de tóner y huellas sobre la etiqueta
    for (let i = 0; i < 6; i++) mancha(g, R() * w, R() * h, 20 + R() * 40, '40,40,40', .18);
  });
}
function texPlasticoNegro(clave, base, polvo) {
  return lz(clave, 512, 256, (g, w, h, R) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); grano(g, w, h, 6000, ['#000', '#3a3c3f'], .35, .6, 1.4, R);
    g.globalAlpha = .25; g.strokeStyle = '#8a8d90'; for (let i = 0; i < 40; i++) { g.lineWidth = .4 + R() * .6; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.lineTo(x + (R() - .5) * 90, y + (R() - .5) * 20); g.stroke(); } g.globalAlpha = 1;
    for (let i = 0; i < polvo; i++) mancha(g, R() * w, R() * h, 10 + R() * 50, '120,120,118', .22);
  }, { rep: true });
}

/* vaso de tinto: exterior blanco con borde azul impreso y chorreadura; interior con anillos de café */
function texVaso() {
  return lz('vasoExt', 1024, 256, (g, w, h, R) => {
    g.fillStyle = '#f7f5f0'; g.fillRect(0, 0, w, h); grano(g, w, h, 3000, ['#e7e3da', '#fff'], .5, .6, 1.4, R);
    g.fillStyle = '#2f6fa3'; g.fillRect(0, 0, w, 16); g.fillStyle = '#2f6fa3'; for (let x = 0; x < w; x += 64) { g.beginPath(); g.arc(x + 32, 26, 6, 0, 7); g.fill(); }
    // chorreaduras de tinto desde el borde
    for (const [x0, l] of [[180, 150], [205, 90], [700, 120]]) { g.strokeStyle = 'rgba(110,62,26,.75)'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, 8); let y = 8, x = x0; while (y < l) { y += 8; x += (R() - .5) * 3; g.lineTo(x, y); } g.stroke(); g.fillStyle = 'rgba(100,55,22,.8)'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
    mancha(g, 640, 220, 60, '160,140,110', .25);
  }, { rep: true });
}
function texVasoInt() {
  return lz('vasoInt', 512, 256, (g, w, h, R) => {
    let gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#5a3214'); gr.addColorStop(.35, '#8a5a32'); gr.addColorStop(.38, '#6b3e1a'); gr.addColorStop(.42, '#d8c3a6'); gr.addColorStop(.6, '#e9dfd0'); gr.addColorStop(.64, '#b08b62'); gr.addColorStop(.66, '#eae2d6'); gr.addColorStop(1, '#f4f1ea');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); grano(g, w, h, 1500, ['#6b4a2a', '#fff'], .25, .6, 1.4, R);
  }, { rep: true });
}
function texFaja() {
  return lz('faja', 1024, 160, (g, w, h, R) => {
    g.fillStyle = '#a7774a'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 6) { g.fillStyle = x % 12 ? 'rgba(80,50,25,.22)' : 'rgba(230,200,160,.18)'; g.fillRect(x, 0, 3, h); }
    grano(g, w, h, 3000, ['#7a5230', '#c99a6a'], .4, .6, 1.6, R);
    for (const x0 of [0, w / 2]) {
      g.fillStyle = '#f6efe2'; g.font = fuente(70, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TINTO', x0 + w * .25, h * .42);
      g.font = fuente(24, 700); g.fillText('¡CUIDADO, CALIENTE!', x0 + w * .25, h * .8);
      g.fillStyle = '#3b2412'; g.beginPath(); g.ellipse(x0 + w * .25 - 165, h * .45, 20, 28, .5, 0, 7); g.fill(); g.strokeStyle = '#a7774a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0 + w * .25 - 178, h * .25); g.quadraticCurveTo(x0 + w * .25 - 160, h * .45, x0 + w * .25 - 152, h * .66); g.stroke();
    }
    mancha(g, 300, 120, 50, '60,35,15', .35);
  }, { rep: true });
}

/* plástico gris claro / oscuro del mouse, visto desde arriba (u = x, v = z), con la raya de los botones y la grieta */
function texMouse() {
  return lz('mouse', 300, 560, (g, w, h, R) => {
    g.fillStyle = '#4a4e53'; g.fillRect(0, 0, w, h); grano(g, w, h, 4000, ['#2c2f33', '#6d7277'], .35, .6, 1.6, R);
    // brillo gastado donde se apoya la palma
    mancha(g, w / 2, h * .7, 110, '140,145,150', .3);
    // raya entre los botones y corte transversal
    g.strokeStyle = '#141618'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h * .42); g.stroke();
    g.beginPath(); g.moveTo(w * .08, h * .45); g.quadraticCurveTo(w / 2, h * .38, w * .92, h * .45); g.stroke();
    // logo genérico
    g.fillStyle = '#9aa0a6'; g.font = fuente(24, 800); g.textAlign = 'center'; g.fillText('OFI', w * .7, h * .3);
    // grieta en el botón izquierdo y astilla blanca
    g.fillStyle = '#0c0d0e'; g.beginPath(); g.moveTo(w * .62, h * .74); g.lineTo(w * .82, h * .7); g.lineTo(w * .97, h * .8); g.lineTo(w * .95, h * .93); g.lineTo(w * .74, h * .95); g.lineTo(w * .6, h * .86); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(215,220,225,.9)'; g.lineWidth = 3; g.stroke();
    grietas(g, w * .64, h * .76, 5, 320, R, { col: 'rgba(10,10,10,.95)', ancho: 4, sombra: 'rgba(225,230,235,.8)' });
    for (let i = 0; i < 25; i++) { g.strokeStyle = `rgba(200,200,200,${.15 + R() * .25})`; g.lineWidth = .7; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.lineTo(x + (R() - .5) * 50, y + (R() - .5) * 50); g.stroke(); }
  });
}

/* pantalla de celular rota: vidrio negro con telaraña de grietas y una parte del LCD con fuga de color */
function texPantalla() {
  return lz('pantalla', 340, 700, (g, w, h, R) => {
    g.fillStyle = '#07090b'; g.fillRect(0, 0, w, h);
    // fuga de tinta del LCD (manchas de color de una pantalla dañada)
    const gr = g.createRadialGradient(w * .7, h * .3, 5, w * .7, h * .3, 170); gr.addColorStop(0, 'rgba(120,60,220,.85)'); gr.addColorStop(.35, 'rgba(40,140,200,.55)'); gr.addColorStop(.7, 'rgba(10,10,20,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { g.fillStyle = ['rgba(60,255,120,.55)', 'rgba(255,60,200,.5)', 'rgba(255,255,255,.5)'][i % 3]; g.fillRect(w * .1 + i * 41, 0, 3, h); }
    // reflejo
    g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.moveTo(0, h * .1); g.lineTo(w, h * .45); g.lineTo(w, h * .6); g.lineTo(0, h * .25); g.fill();
    // telaraña: impacto en la esquina de abajo, grietas largas y anillos
    const cx = w * .28, cy = h * .78;
    grietas(g, cx, cy, 16, 700, R, { col: 'rgba(235,240,246,.95)', ancho: 2.6, sombra: 'rgba(0,0,0,.6)', ramas: 2 });
    g.strokeStyle = 'rgba(225,232,240,.7)'; g.lineWidth = 1.4; for (const r of [26, 55, 95]) { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, rr = r * (1 + (R() - .5) * .3); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.stroke(); }
    g.fillStyle = 'rgba(210,220,230,.65)'; g.beginPath(); g.arc(cx, cy, 14, 0, 7); g.fill();
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(230,235,240,${.3 + R() * .5})`; const a = R() * 6.28, r = R() * 40; g.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2 + R() * 3, 2 + R() * 3); }
  });
}
function texTubo() {
  return lz('tubo', 64, 2048, (g, w, h, R) => {
    g.fillStyle = '#f5f6f2'; g.fillRect(0, 0, w, h);
    // extremos ennegrecidos (tubo gastado) y polvo
    for (const [y0, s] of [[0, 1], [h, -1]]) { const gr = g.createLinearGradient(0, y0, 0, y0 + s * 170); gr.addColorStop(0, 'rgba(40,38,36,.85)'); gr.addColorStop(.35, 'rgba(70,66,60,.55)'); gr.addColorStop(1, 'rgba(90,85,80,0)'); g.fillStyle = gr; g.fillRect(0, Math.min(y0, y0 + s * 170), w, 170); }
    for (let i = 0; i < 30; i++) mancha(g, R() * w, R() * h, 10 + R() * 30, '170,165,150', .25);
    g.save(); g.translate(w * .5, 300); g.rotate(-Math.PI / 2); g.fillStyle = 'rgba(60,70,80,.85)'; g.font = fuente(15, 700); g.textAlign = 'center'; g.fillText('T8  36 W  6500 K', 0, 5); g.restore();
  });
}
/* filtro de papel y borra */
function texFiltro() {
  return lz('filtro', 512, 256, (g, w, h, R) => {
    const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#7a4d27'); gr.addColorStop(.3, '#b48656'); gr.addColorStop(.55, '#dcc5a2'); gr.addColorStop(.6, '#a77e50'); gr.addColorStop(.63, '#efe7d8'); gr.addColorStop(1, '#f7f4ec');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); grano(g, w, h, 3000, ['#8a6a48', '#fff'], .35, .6, 1.5, R);
    for (let i = 0; i < 12; i++) mancha(g, R() * w, h * (.45 + R() * .5), 25 + R() * 35, '110,70,35', .3);
    // costura lateral y del fondo, prensadas (picado)
    for (const x0 of [0, w - 14]) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x0, 0, 14, h); g.fillStyle = 'rgba(120,90,60,.45)'; for (let y = 0; y < h; y += 6) g.fillRect(x0 + 3, y, 8, 3); }
    g.fillStyle = 'rgba(120,80,45,.5)'; for (let x = 0; x < w; x += 6) g.fillRect(x, h - 10, 3, 8);
    g.globalAlpha = .25; g.strokeStyle = '#7a5a3a'; for (let i = 0; i < 30; i++) { g.lineWidth = 1; g.beginPath(); const x = R() * w; g.moveTo(x, 0); g.lineTo(x + (R() - .5) * 40, h); g.stroke(); } g.globalAlpha = 1;
  }, { rep: true });
}
function texBorra() {
  return lz('borra', 256, 256, (g, w, h, R) => {
    g.fillStyle = '#2a1a10'; g.fillRect(0, 0, w, h); grano(g, w, h, 14000, ['#120a05', '#4a2f1b', '#5d3c22', '#1d120a'], .9, .8, 2.4, R);
  }, { rep: true });
}
function texBolsaTe() {
  return lz('bolsaTe', 256, 300, (g, w, h, R) => {
    g.fillStyle = '#cfa57a'; g.fillRect(0, 0, w, h);
    mancha(g, w / 2, h * .55, 120, '120,70,35', .75); grano(g, w, h, 5000, ['#5b3519', '#3d2410', '#8b5a2b'], .55, 1, 3, R);
    g.globalAlpha = .4; g.strokeStyle = '#f3e6d3'; for (let i = 0; i < 200; i++) { g.lineWidth = .5; g.beginPath(); const x = R() * w, y = R() * h, a = R() * 6.3; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); g.stroke(); } g.globalAlpha = 1;
    // bordes engrapados y prensados (más claros) con su picado
    g.fillStyle = 'rgba(240,225,200,.75)'; g.fillRect(0, 0, w, 26); g.fillRect(0, h - 18, w, 18); g.fillStyle = 'rgba(110,80,50,.5)'; for (let x = 4; x < w; x += 10) { g.fillRect(x, 6, 5, 14); g.fillRect(x, h - 14, 5, 9); }
    g.fillStyle = 'rgba(90,55,25,.4)'; g.fillRect(0, h * .45, w, 3);
  });
}
function texEtiquetaTe() {
  return lz('etqTe', 200, 240, (g, w, h) => {
    g.fillStyle = '#2f8a4a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6f2e6'; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = '#2f8a4a'; g.fillRect(18, 18, w - 36, h - 36);
    g.fillStyle = '#fff'; g.font = fuente(88, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TÉ', w / 2, h * .62);
    g.fillStyle = '#bde59a'; g.beginPath(); g.ellipse(w / 2, h * .26, 34, 16, -.5, 0, 7); g.fill(); g.strokeStyle = '#2f8a4a'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2 - 28, h * .3); g.lineTo(w / 2 + 26, h * .22); g.stroke();
    mancha(g, w * .3, h * .85, 60, '110,70,30', .5);
  });
}
function texManchaTe() { return lz('manchaTe', 256, 256, (g, w, h, R) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 6; i++) mancha(g, w / 2 + (R() - .5) * 60, h / 2 + (R() - .5) * 60, 70 + R() * 30, '110,66,28', .35); anillo(g, w / 2, h / 2, 100, R, .3, '100,58,24'); }, {}); }

/* comida: arroz con salsa, granos y manchas */
function texArroz() {
  return lz('arroz', 256, 256, (g, w, h, R) => {
    g.fillStyle = '#efe8d6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { const x = R() * w, y = R() * h, a = R() * 6.3; g.fillStyle = `rgba(${R() < .5 ? '255,253,245' : '205,195,170'},.9)`; g.beginPath(); g.ellipse(x, y, 4.5, 1.8, a, 0, 7); g.fill(); g.fillStyle = 'rgba(150,135,105,.35)'; g.beginPath(); g.ellipse(x + 1, y + 1.2, 4.5, 1.6, a, 0, 7); g.fill(); }
    for (let i = 0; i < 5; i++) mancha(g, R() * w, R() * h, 30 + R() * 40, '170,70,30', .55);
  }, { rep: true });
}
function texRecipiente() {
  return lz('recipiente', 256, 256, (g, w, h, R) => {
    g.fillStyle = '#eef0ec'; g.fillRect(0, 0, w, h); grano(g, w, h, 1500, ['#d7dad6', '#fff'], .4, .6, 1.4, R);
    for (let i = 0; i < 20; i++) { g.strokeStyle = 'rgba(160,160,150,.35)'; g.lineWidth = .6; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.lineTo(x + (R() - .5) * 60, y + (R() - .5) * 10); g.stroke(); }
  }, { rep: true });
}
function texTapa() {
  return lz('tapa', 340, 240, (g, w, h, R) => {
    g.fillStyle = '#2f7fc1'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(15,45,80,.5)'; g.lineWidth = 6; g.strokeRect(22, 22, w - 44, h - 44);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.font = fuente(18, 700); g.textAlign = 'center'; g.fillText('MICROONDAS ✓  LAVAVAJILLAS ✓', w / 2, h / 2 + 6);
    g.font = fuente(26, 900); g.fillText('5', w / 2, h / 2 + 50); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2 - 22, h / 2 + 52); g.lineTo(w / 2, h / 2 + 18); g.lineTo(w / 2 + 22, h / 2 + 52); g.closePath(); g.stroke();
  });
}
/* grasa de salsa (capa transparente encima del plástico; el juego la oculta al lavar) */
function texGrasa(clave, w, h, n, a, rep) {
  return lz(clave, w, h, (g, W, H, R) => { g.clearRect(0, 0, W, H); for (let i = 0; i < n; i++) mancha(g, R() * W, R() * H, 18 + R() * 26, '195,90,35', a); }, { rep });
}
/* colillas */
function texFiltroCig() {
  return lz('filtroCig', 128, 128, (g, w, h, R) => {
    g.fillStyle = '#d98d3f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.fillStyle = R() < .5 ? 'rgba(255,220,170,.7)' : 'rgba(150,80,25,.6)'; g.beginPath(); g.arc(R() * w, R() * h, .8 + R() * 2, 0, 7); g.fill(); }
    g.fillStyle = '#e6c25a'; g.fillRect(0, h - 10, w, 4);
  }, { rep: true });
}
function texPapelCig() {
  return lz('papelCig', 128, 128, (g, w, h, R) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#191512'); gr.addColorStop(.18, '#4a3f36'); gr.addColorStop(.3, '#8c8278'); gr.addColorStop(.42, '#d8cfbf'); gr.addColorStop(1, '#f3efe6'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    grano(g, w, h, 600, ['#bbb', '#7a6a55'], .5, .8, 2, R); for (let i = 0; i < 6; i++) mancha(g, R() * w, h * (.4 + R() * .5), 12, '170,130,60', .4);
  }, { rep: true });
}
/* microondas */
function texCarcasa(v) {
  return lz('carcasa' + v, 512, 400, (g, w, h, R) => {
    g.fillStyle = '#e8e5dc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) mancha(g, R() * w, R() * h, 50 + R() * 120, R() < .6 ? '205,192,160' : '240,238,232', .25);
    grano(g, w, h, 3000, ['#cbc6b8', '#fff'], .3, .6, 1.4, R);
    for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(120,115,105,${.15 + R() * .25})`; g.lineWidth = .7; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.lineTo(x + (R() - .5) * 120, y + (R() - .5) * 30); g.stroke(); }
    // óxido abajo y en los cantos
    { const gr = g.createLinearGradient(0, h, 0, h - 60); gr.addColorStop(0, 'rgba(140,80,35,.55)'); gr.addColorStop(1, 'rgba(140,80,35,0)'); g.fillStyle = gr; g.fillRect(0, h - 60, w, 60); }
    for (let i = 0; i < 7; i++) { const x = R() * w, y = h - R() * 40; mancha(g, x, y, 12 + R() * 22, '150,75,25', .5); mancha(g, x, y, 3 + R() * 5, '80,35,10', .6); }
    for (let i = 0; i < 3; i++) mancha(g, R() * w, R() * 30, 10 + R() * 14, '150,80,30', .35);
    if (v === 'lado') { g.fillStyle = '#3a3a38'; for (let r = 0; r < 6; r++) for (let c = 0; c < 10; c++) g.fillRect(150 + c * 30, 60 + r * 22, 18, 8); mancha(g, 300, 60, 110, '60,40,20', .45); }
    if (v === 'arriba') { mancha(g, w * .78, h * .3, 90, '70,45,25', .55); mancha(g, w * .78, h * .3, 40, '30,20,10', .55); grasa(g, w, h, R, 14); }
  });
}
function grasa(g, w, h, R, n = 40) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${R() < .5 ? '170,120,50' : '120,70,30'},${.2 + R() * .35})`; g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * 5, 0, 7); g.fill(); } }
function texPuerta() {
  return lz('puertaMicro', 680, 500, (g, w, h, R) => {
    g.fillStyle = '#222527'; g.fillRect(0, 0, w, h); grano(g, w, h, 3000, ['#111', '#3b3f42'], .3, .6, 1.4, R);
    // ventana con malla perforada
    const x0 = 70, y0 = 80, ww = w - 170, hh = h - 160;
    g.fillStyle = '#0d1012'; g.fillRect(x0, y0, ww, hh);
    const gr = g.createLinearGradient(x0, y0, x0 + ww, y0 + hh); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(.4, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x0, y0, ww, hh);
    g.fillStyle = 'rgba(90,96,100,.55)'; for (let y = y0 + 6; y < y0 + hh; y += 9) for (let x = x0 + 6 + (y / 9 % 2) * 4.5; x < x0 + ww; x += 9) g.fillRect(x, y, 3.5, 3.5);
    g.strokeStyle = '#4a4f53'; g.lineWidth = 6; g.strokeRect(x0, y0, ww, hh);
    // vidrio roto
    grietas(g, x0 + ww * .7, y0 + hh * .3, 9, 260, R, { col: 'rgba(225,232,240,.85)', ancho: 2, sombra: 'rgba(0,0,0,.6)' });
    // grasa y huellas cerca de la manija
    for (let i = 0; i < 8; i++) mancha(g, w - 60 + (R() - .5) * 40, h * (.2 + R() * .6), 20 + R() * 20, '160,150,130', .25);
    g.fillStyle = '#7d8286'; g.font = fuente(22, 800); g.textAlign = 'left'; g.fillText('HOGAR · 700 W', x0, h - 36);
  });
}
function texPanel() {
  return lz('panelMicro', 220, 520, (g, w, h, R) => {
    g.fillStyle = '#2b2e31'; g.fillRect(0, 0, w, h); grano(g, w, h, 1500, ['#1a1c1e', '#44484c'], .3, .6, 1.4, R);
    g.fillStyle = '#0b0f0c'; g.fillRect(20, 26, w - 40, 60); g.fillStyle = 'rgba(80,200,120,.35)'; g.font = fuente(38, 700, 'Menlo,Consolas,monospace'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('--:--', w / 2, 58);
    const nombres = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '◷', '0', '✱'];
    for (let i = 0; i < 12; i++) { const c = i % 3, r = (i / 3) | 0, x = 22 + c * 62, y = 108 + r * 50; if (i === 4) { g.fillStyle = '#0a0a0a'; g.fillRect(x, y, 52, 38); continue; }
      g.fillStyle = '#9ea4a8'; g.beginPath(); g.roundRect(x, y, 52, 38, 6); g.fill(); g.fillStyle = '#25282a'; g.font = fuente(22, 800); g.fillText(nombres[i], x + 26, y + 20); }
    g.fillStyle = '#4b9a4c'; g.beginPath(); g.roundRect(20, 318, w - 40, 44, 8); g.fill(); g.fillStyle = '#fff'; g.font = fuente(22, 900); g.fillText('INICIO', w / 2, 341);
    g.fillStyle = '#c0392b'; g.beginPath(); g.roundRect(20, 372, w - 40, 38, 8); g.fill(); g.fillStyle = '#fff'; g.fillText('PARAR', w / 2, 392);
    for (let i = 0; i < 6; i++) mancha(g, R() * w, R() * h, 20 + R() * 25, '170,150,120', .3);
  });
}
function texInterior() {
  return lz('interiorMicro', 256, 256, (g, w, h, R) => {
    g.fillStyle = '#d4cfc4'; g.fillRect(0, 0, w, h); grano(g, w, h, 1500, ['#b9b3a6', '#eee'], .35, .6, 1.4, R); grasa(g, w, h, R); grasa(g, w, h, R);
    for (let i = 0; i < 5; i++) mancha(g, R() * w, R() * h, 18 + R() * 30, '110,60,25', .45);
  }, { rep: true });
}
function texQuemado() { return lz('quemado', 256, 256, (g, w, h, R) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 7; i++) mancha(g, w / 2 + (R() - .5) * 80, h / 2 + (R() - .5) * 80, 40 + R() * 50, '90,45,15', .5); mancha(g, w / 2, h / 2, 40, '30,15,5', .6); anillo(g, w / 2, h / 2, 92, R, .3, '120,70,25'); }); }

/* ======================= modelos ======================= */

/* hojas impresas: 4 hojas tamaño carta (21,6 × 27,9 cm), desordenadas; la de arriba con la esquina levantada */
function papel(K) {
  ini(K);
  const g = new T.Group(), liso = mat({ map: texPapelLiso(), roughness: .9, side: T.BackSide, shadowSide: T.DoubleSide });
  const W = .216, D = .279, R = rnd(31);
  const conf = [[.0, .0, -.12, 1], [.03, -.02, .22, 2], [-.025, .025, -.38, 0], [.012, .01, .08, 1]];
  conf.forEach(([x, z, ry, v], k) => {
    const arriba = mat({ map: texHoja(v), roughness: .88, side: T.FrontSide, shadowSide: T.DoubleSide });
    const y0 = .0004 + k * .0012, ult = k === conf.length - 1, a = R() * 6;
    const lam = lamina(W, D, ult ? 24 : 10, ult ? 30 : 14, v => {
      let y = y0 + Math.sin(v.x * 18 + a) * .0006 + Math.sin(v.z * 14 + a) * .0006;
      if (ult) {     // esquina doblada hacia arriba y doblez de la mitad
        const c = (v.x / W + .5) + (v.z / D + .5) - 1.35; if (c > 0) y += c * c * .16;
        y += Math.max(0, .006 - Math.abs(v.z) * .06) ;
      }
      if (k === 2) y += Math.max(0, (v.x / W + .5) - .75) ** 2 * .05;     // otra con el borde ondulado
      v.y = y;
    }, arriba, liso);
    lam.position.set(x, 0, z); lam.rotation.y = ry; g.add(lam);
  });
  return g;
}

/* revista doblada: portada brillante, la mitad enrollada hacia arriba; canto de páginas */
function revista(K) {
  ini(K);
  const W = .21, D = .275, E = .005, R0 = .11, x0 = .035;
  const geo = new T.BoxGeometry(W, E, D, 40, 1, 2);
  deformar(geo, v => {
    const y = v.y + E / 2, s = v.x - x0;
    if (s > 0) { const th = s / R0; v.x = x0 + (R0 - y) * Math.sin(th); v.y = R0 - (R0 - y) * Math.cos(th); }
    else v.y = y;
    v.y += Math.max(0, -v.x - .07) * .05 * (v.z / D + .5);     // esquina del lomo apenas levantada
  });
  const canto = mat({ map: texCanto(), roughness: .8 });
  const ms = [canto, mat({ color: 0xc8303a, roughness: .35 }), mat({ map: texRevista(), roughness: .3, metalness: 0 }), mat({ map: texRevistaAtras(), roughness: .3 }), canto, canto];
  const m = new T.Mesh(geo, ms); m.castShadow = m.receiveShadow = true;
  const g = grupo(m); m.rotation.y = .35; return g;
}

/* sobre de manila (22,9 × 32,4 cm, con algo adentro): solapa, broche de mariposa en bronce y etiqueta escrita a mano */
function sobre(K) {
  ini(K);
  const W = .229, D = .324, E = .007;
  const geo = new T.BoxGeometry(W, E, D, 10, 1, 14);
  deformar(geo, v => { const fx = 1 - (2 * v.x / W) ** 4, fz = 1 - (2 * v.z / D) ** 4; v.y += E / 2; if (v.y > E * .5) v.y = .001 + (E - .001) * fx * fz + Math.sin(v.z * 40) * .0006; else v.y = 0; });
  const kA = mat({ map: texKraft('atras'), roughness: .95 }), kB = mat({ map: texKraft('frente'), roughness: .95 }), canto = mat({ color: 0xa47b44, roughness: .95 });
  const cuerpo = new T.Mesh(geo, [canto, canto, kA, kB, canto, canto]); cuerpo.castShadow = cuerpo.receiveShadow = true;
  // solapa levantada apenas (proyecta su borde)
  const s = new T.Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W * .22, .094); s.lineTo(-W * .22, .094); s.closePath();
  const sg = new T.ShapeGeometry(s); sg.rotateX(Math.PI / 2); deformar(sg, v => { v.y = E + .0006 + Math.max(0, v.z) * .03; });
  const uv = sg.attributes.uv, p = sg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / W + .5, 1 - p.getZ(i) / D * .999);
  const solapa = me(sg, mat({ map: texKraft('atras'), color: 0xe9dcc8, roughness: .95, side: T.DoubleSide })); solapa.position.z = -D / 2;
  // broche: arandela, ojal y patas de mariposa
  const bronce = mat({ color: 0xb8893c, roughness: .35, metalness: .9 });
  const zb = -D / 2 + .108;
  const broche = grupo(me(new T.CylinderGeometry(.008, .008, .0012, 20), bronce, 0, E + .0012, zb), me(new T.BoxGeometry(.003, .0016, .03), bronce, -.0045, E + .002, zb, 0, .5, 0), me(new T.BoxGeometry(.003, .0016, .03), bronce, .0045, E + .002, zb, 0, -.5, 0));
  const ojal = me(new T.CylinderGeometry(.0042, .0042, .0013, 16), bronce, 0, E + .004, zb - .085 + .1 * 0); ojal.position.set(0, E + .0045, -D / 2 + .088);
  const g = grupo(cuerpo, solapa, broche, ojal); g.rotation.y = -.25; return grupo(g);
}

/* cartucho de tóner láser: cuerpo negro de perfil irregular, tapas grises, manija, etiqueta, lengüeta naranja y polvo de tóner */
function toner(K) {
  ini(K);
  const L = .32, b = .0025;
  const s = new T.Shape(); [[-.05, 0], [.045, 0], [.055, .012], [.055, .075], [.04, .095], [-.03, .1], [-.05, .082]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath();
  const ext = (prof, bev) => { const gg = new T.ExtrudeGeometry(s, { depth: prof, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 4 }); gg.rotateY(-Math.PI / 2); gg.translate(prof / 2, 0, 0); return gg; };
  const negro = mat({ map: texPlasticoNegro('tonerNegro', '#161719', 10), roughness: .45 });
  const gris = mat({ map: texPlasticoNegro('tonerGris', '#6c7074', 14), color: 0xffffff, roughness: .55 });
  const g = new T.Group();
  const cuerpo = me(ext(L, b), negro, 0, b, 0); g.add(cuerpo);
  for (const sx of [-1, 1]) { const t = me(ext(.016, .003), gris, sx * (L / 2 + .008), .0015, 0); t.scale.set(1, 1.03, 1.06); g.add(t); }
  // manija arriba
  const mg = grupo(me(new T.BoxGeometry(.012, .018, .016), gris, -.04, .109, -.005), me(new T.BoxGeometry(.012, .018, .016), gris, .04, .109, -.005), me(new T.BoxGeometry(.1, .011, .02, 1, 1, 1), gris, 0, .121, -.005));
  g.add(mg);
  // persiana del tambor (franja gris abajo al frente) y tambor verde que se asoma
  g.add(me(new T.BoxGeometry(L * .92, .012, .004), gris, 0, .02, .0585 + b));
  g.add(me(new T.CylinderGeometry(.006, .006, L * .9, 16), mat({ color: 0x2f6b4f, roughness: .3, metalness: .2 }), 0, .009, .052, 0, 0, Math.PI / 2));
  // etiqueta al frente
  const et = me(new T.PlaneGeometry(.21, .047), mat({ map: texToner(), roughness: .6 }), .02, .046, .0555 + b + .0007, 0, 0, 0, false); g.add(et);
  // lengüeta naranja del sello (en la tapa de la derecha)
  g.add(me(new T.BoxGeometry(.03, .002, .018), mat({ color: 0xf08a1c, roughness: .5 }), L / 2 + .03, .066, .035, 0, 0, -.25));
  g.add(me(new T.BoxGeometry(.016, .045, .002), mat({ color: 0xf08a1c, roughness: .5 }), L / 2 + .017, .055, .045));
  // polvo de tóner regado en el piso
  const polvo = me(new T.PlaneGeometry(.16, .1), mat({ map: lz('polvoToner', 128, 80, (gg, w, h, R) => { gg.clearRect(0, 0, w, h); for (let i = 0; i < 40; i++) mancha(gg, w * (.2 + R() * .6), h * (.3 + R() * .5), 6 + R() * 16, '25,25,25', .35); }), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), .1, .0008, .085, -Math.PI / 2, 0, 0, false);
  g.add(polvo);
  g.rotation.y = .2; return grupo(g);
}

/* lapicero de barril transparente: tinta casi agotada, tapa azul mordida y punta manchada */
function lapicero(K) {
  ini(K);
  const g = new T.Group(), r = .0048, L = .118;
  const barril = me(new T.CylinderGeometry(r, r, L, 6, 1, false), mat({ color: 0xcfe2ee, roughness: .15, metalness: .1, transparent: true, opacity: .32, depthWrite: false }), 0, 0, 0, 0, 0, Math.PI / 2);
  const tinta = mat({ color: 0x1f3f9e, roughness: .3 });
  const tuboT = me(new T.CylinderGeometry(.0017, .0017, L * .92, 10), mat({ color: 0xf2f2ee, roughness: .4, transparent: true, opacity: .8 }), .002, 0, 0, 0, 0, Math.PI / 2);
  const tintaQ = me(new T.CylinderGeometry(.0018, .0018, .022, 10), tinta, -L * .32, 0, 0, 0, 0, Math.PI / 2);
  const conoG = new T.CylinderGeometry(.0016, r * .95, .02, 6); const cono = me(conoG, mat({ color: 0xf1f1ec, roughness: .4, transparent: true, opacity: .75 }), -L / 2 - .01, 0, 0, 0, 0, Math.PI / 2);
  const punta = me(new T.SphereGeometry(.0011, 10, 8), mat({ color: 0xc9ccd0, roughness: .2, metalness: 1 }), -L / 2 - .0205, 0, 0);
  const tapon = me(new T.CylinderGeometry(.0042, .0042, .006, 12), tinta, L / 2 + .002, 0, 0, 0, 0, Math.PI / 2);
  // tapa puesta atrás, mordida (achatada y con muescas) y con el gancho
  const azul = mat({ color: 0x2552c4, roughness: .45 });
  const tg = new T.CylinderGeometry(r * 1.12, r * 1.12, .05, 16, 6); deformar(tg, v => { const t = (v.y + .025) / .05; if (t > .7) { const k = (t - .7) / .3; v.z *= 1 - .55 * k; v.x *= 1 + .12 * k; v.x += Math.sin(v.y * 900) * .0004 * k; } });
  const tapa = me(tg, azul, L / 2 + .012, 0, 0, 0, 0, -Math.PI / 2);
  const gancho = me(new T.BoxGeometry(.04, .0012, .0035), azul, L / 2 + .002, r * 1.12 + .0011, 0, 0, 0, 0);
  // manchas de tinta en la punta
  const manchaT = me(new T.SphereGeometry(.0028, 10, 8), tinta, -L / 2 - .006, .0008, .0018); manchaT.scale.set(2, .35, .7);
  g.add(barril, tuboT, tintaQ, cono, punta, tapon, tapa, gancho, manchaT);
  g.rotation.x = .35; g.position.y = r * 1.16; g.rotation.y = -.25;
  return grupo(g);
}

/* vaso desechable de tinto (7 oz) con faja de cartón, borde enrollado, chorreaduras y cuncho adentro; algo aplastado */
function vasocafe(K) {
  ini(K);
  const rt = .037, rb = .026, h = .086, seg = 48;
  const perfil = n => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push(new T.Vector2(lerp(rb, rt, t), t * h)); } return p; };
  const aplastar = v => { const a = Math.atan2(v.z, v.x), t = v.y / h; const k = 1 - .09 * Math.max(0, Math.cos(a - .9)) ** 3 * sst(.3, 1, t); v.x *= k; v.z *= k; };
  const ge = deformar(new T.LatheGeometry(perfil(10), seg), aplastar);
  const gi = deformar(new T.LatheGeometry(perfil(10).map(p => new T.Vector2(p.x - .0007, p.y)), seg), aplastar);
  const ext = me(ge, mat({ map: texVaso(), roughness: .6 })), int = me(gi, mat({ map: texVasoInt(), roughness: .55, side: T.BackSide }));
  const borde = me(deformar(new T.TorusGeometry(rt - .0002, .0019, 8, seg), v => { const y = v.z; v.z = -v.y; v.y = y; aplastar(v); v.y += h; }), mat({ color: 0xf3f1ec, roughness: .5 }));
  borde.rotation.set(0, 0, 0);
  const fondo = me(new T.CircleGeometry(rb, 32), mat({ color: 0xece8e0, roughness: .7 }), 0, .001, 0, Math.PI / 2, 0, 0);
  const cuncho = me(new T.CircleGeometry(rb * 1.02 + .0005, 32), mat({ color: 0x2a140a, roughness: .08 }), 0, .007, 0, -Math.PI / 2, 0, 0, false);
  // faja de cartón
  const fp = []; for (let i = 0; i <= 4; i++) { const t = .22 + i / 4 * .5; fp.push(new T.Vector2(lerp(rb, rt, t) + .0016, t * h)); }
  const faja = me(deformar(new T.LatheGeometry(fp, seg), aplastar), mat({ map: texFaja(), roughness: .9 }));
  const liquido = grupo(cuncho); liquido.name = 'liquido';
  const g = grupo(ext, int, borde, fondo, liquido, faja); g.rotation.y = .8;
  // gota de tinto en el piso
  const gota = me(new T.CircleGeometry(.012, 20), mat({ color: 0x3a1d0c, roughness: .1, polygonOffset: true, polygonOffsetFactor: -2 }), .04, .0004, .03, -Math.PI / 2, 0, 0, false); gota.scale.set(1.4, 1, 1);
  const out = grupo(g, gota); out.userData.liquido = liquido;     // «Vaciar» oculta el cuncho; las chorreaduras quedan
  return out;
}

/* mezclador plástico (paleta de 11 cm) usado, con la punta manchada de tinto */
function mezclador(K) {
  ini(K);
  const L = .112, w = .0075, e = .0016;
  const s = new T.Shape(); s.moveTo(-L / 2, -w / 2); s.lineTo(L / 2 - .02, -w / 2); s.quadraticCurveTo(L / 2 - .012, -w * .85, L / 2, -w * .75); s.quadraticCurveTo(L / 2 + .003, 0, L / 2, w * .75); s.quadraticCurveTo(L / 2 - .012, w * .85, L / 2 - .02, w / 2); s.lineTo(-L / 2, w / 2); s.quadraticCurveTo(-L / 2 - .003, 0, -L / 2, -w / 2);
  const geo = new T.ExtrudeGeometry(s, { depth: e, bevelEnabled: true, bevelThickness: .0003, bevelSize: .0003, bevelSegments: 1, curveSegments: 6, steps: 1 });
  geo.rotateX(-Math.PI / 2);
  deformar(geo, v => { v.y += .0005 + Math.max(0, v.x + .01) ** 2 * .5; });     // doblado: la punta se levanta
  const blanco = mat({ color: 0xf2efe6, roughness: .35 });
  const palo = me(geo, blanco);
  // manchas de tinto en la paleta (capa encima)
  const mg = new T.PlaneGeometry(.032, w * 1.6, 8, 1); mg.rotateX(-Math.PI / 2); deformar(mg, v => { v.x += L / 2 - .016; v.y = .0005 + e + .0006 + Math.max(0, v.x + .01) ** 2 * .5; });
  const mt = me(mg, mat({ map: lz('mezMancha', 128, 32, (g, W, H, R) => { g.clearRect(0, 0, W, H); const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(100,55,20,0)'); gr.addColorStop(.35, 'rgba(100,55,20,.75)'); gr.addColorStop(1, 'rgba(70,35,12,.95)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); for (let i = 0; i < 20; i++) mancha(g, R() * W * .4, R() * H, 4, '100,55,20', .6); }), transparent: true, roughness: .15, depthWrite: false }), 0, 0, 0, 0, 0, 0, false);
  const gota = me(new T.CircleGeometry(.007, 18), mat({ color: 0x4a260f, roughness: .12, polygonOffset: true, polygonOffsetFactor: -2 }), L / 2 - .012, .0004, .004, -Math.PI / 2, 0, 0, false); gota.scale.set(1.5, 1, 1);
  const g = grupo(palo, mt, gota); g.rotation.y = .6; return grupo(g);
}

/* mouse con cable: carcasa rajada, astilla, rueda gastada y cable cortado con los hilos pelados */
function mouse(K) {
  ini(K);
  const a = .031, c = .058, H = .037;
  const alto = (x, z) => { const q = 1 - (x / a) ** 2 - (z / c) ** 2; return q <= 0 ? 0 : H * Math.sqrt(q) * (1 + .18 * (z / c)) / 1.0; };
  const geo = new T.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  deformar(geo, v => { const nx = v.x, nz = v.z, ny = v.y; let x = nx * a, z = nz * c; x *= 1 - .14 * Math.max(0, -nz); v.set(x, ny * H * (1 + .18 * nz) + .003, z); });
  const uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / (2 * a) + .5, 1 - (p.getZ(i) / (2 * c) + .5));
  const casco = me(geo, mat({ map: texMouse(), roughness: .42 }));
  const base = me(new T.CylinderGeometry(1, 1, .004, 40), mat({ color: 0x1b1c1e, roughness: .7 }), 0, .002, 0); base.scale.set(a * .98, 1, c * .98);
  // rueda (de lado, con estrías)
  const zr = -c * .52, yr = alto(0, zr) + .003;
  const rueda = me(new T.CylinderGeometry(.0085, .0085, .0065, 20), mat({ map: lz('rueda', 64, 64, (g, w, h) => { g.fillStyle = '#1c1d1f'; g.fillRect(0, 0, w, h); g.fillStyle = '#3f4246'; for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 2, h); }, { rep: true }), roughness: .8 }), 0, yr - .0065, zr, 0, 0, Math.PI / 2);
  // cable: sale por delante, serpentea y termina cortado
  const neg = mat({ color: 0x202224, roughness: .55 });
  const pts = [[0, .004, -c], [0, .003, -c - .03], [.03, .0026, -c - .07], [.09, .0026, -c - .06], [.12, .0026, -c - .01], [.1, .0026, .04], [.13, .0026, .09], [.18, .0026, .1]];
  const cable = tubo(pts, .0024, neg, 90, 8);
  const fin = new T.Vector3(.18, .0026, .1), hilos = new T.Group(), cols = [0xd23a2a, 0x2f9a45, 0xf2f2f2, 0xc98b3a];
  cols.forEach((col, i) => { const ang = -.5 + i * .33; hilos.add(tubo([[fin.x - .004, .0026, fin.z], [fin.x + .006, .0026, fin.z + Math.sin(ang) * .004], [fin.x + .014 + i * .002, .0016, fin.z + Math.sin(ang) * .012]], .0008, mat({ color: col, roughness: .5 }), 10, 5));
    hilos.add(tubo([[fin.x + .014 + i * .002, .0016, fin.z + Math.sin(ang) * .012], [fin.x + .02 + i * .002, .0012, fin.z + Math.sin(ang) * .016]], .0004, mat({ color: 0xd28b4a, roughness: .25, metalness: 1 }), 4, 4)); });
  const funda = me(new T.CylinderGeometry(.0028, .0024, .006, 10), mat({ color: 0x2a2c2e, roughness: .6 }), fin.x - .001, .0026, fin.z, 0, 0, Math.PI / 2);
  const m = grupo(casco, base, rueda); m.rotation.y = .4;
  return grupo(m, cable, hilos, funda);
}

/* celular viejo con la pantalla rota: telaraña, fuga de color en el LCD, marco gastado */
function celular(K) {
  ini(K);
  const W = .074, E = .0095, D = .15;
  const cuerpo = G.caja(W, E, D, mat({ color: 0x2c2f33, roughness: .35, metalness: .6 }), 0, E / 2, 0, { r: .006 });
  const frente = G.caja(W - .002, .0008, D - .002, mat({ color: 0x0a0b0c, roughness: .12 }), 0, E - .0003, 0, { r: .0045, sombra: false });
  const pant = me(new T.PlaneGeometry(.066, .128), mat({ map: texPantalla(), roughness: .08, emissive: 0xffffff, emissiveMap: lz('pantallaLuz', 34, 70, (g, w, h) => { const gr = g.createRadialGradient(w * .7, h * .3, 1, w * .7, h * .3, 18); gr.addColorStop(0, 'rgb(60,30,110)'); gr.addColorStop(1, 'rgb(0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), emissiveIntensity: .6 }), 0, E + .0002, 0, -Math.PI / 2, 0, 0, false);
  const metal = mat({ color: 0x8d9298, roughness: .3, metalness: 1 });
  const auricular = me(new T.BoxGeometry(.012, .0004, .0016), mat({ color: 0x3a3d40, roughness: .6 }), 0, E + .0003, -D / 2 + .007, 0, 0, 0, false);
  const camara = me(new T.CylinderGeometry(.0017, .0017, .0004, 12), mat({ color: 0x1e2a3a, roughness: .05, metalness: .5 }), .012, E + .0003, -D / 2 + .007, 0, 0, 0, false);
  const boton = me(new T.CylinderGeometry(.0045, .0045, .0005, 24), mat({ color: 0x131416, roughness: .3 }), 0, E + .0003, D / 2 - .0075, 0, 0, 0, false);
  const anilloB = me(new T.TorusGeometry(.0046, .0004, 6, 24), metal, 0, E + .0004, D / 2 - .0075, Math.PI / 2, 0, 0, false);
  const botonesL = grupo(me(new T.BoxGeometry(.0012, .003, .012), metal, W / 2 + .0004, E / 2, -.03), me(new T.BoxGeometry(.0012, .003, .008), metal, -W / 2 - .0004, E / 2, -.035), me(new T.BoxGeometry(.0012, .003, .008), metal, -W / 2 - .0004, E / 2, -.022));
  // esquina golpeada: abolladura (pintura saltada)
  const golpe = me(new T.SphereGeometry(.004, 10, 8), mat({ color: 0xb9bec4, roughness: .5, metalness: 1 }), -W / 2 + .001, E * .55, D / 2 - .002); golpe.scale.set(.7, .7, .7);
  // vidrio levantado: astillas sueltas en el piso
  const astillas = new T.Group(), vidrio = mat({ color: 0xbfd0d8, roughness: .05, metalness: .3, transparent: true, opacity: .7 }), R = rnd(77);
  for (let i = 0; i < 6; i++) { const t = new T.Shape(); t.moveTo(0, 0); t.lineTo(.004 + R() * .004, .001); t.lineTo(.002, .005 + R() * .003); const s = me(new T.ShapeGeometry(t), vidrio, .045 + R() * .02, .0005, .03 + R() * .04, -Math.PI / 2, 0, R() * 6, false); astillas.add(s); }
  const g = grupo(cuerpo, frente, pant, auricular, camara, boton, anilloB, botonesL, golpe); g.rotation.y = -.35;
  return grupo(g, astillas);
}

/* tubo fluorescente T8 de 1,2 m: vidrio opalino, extremos ennegrecidos, casquillos de aluminio con dos pines */
function tubo_(K) {
  ini(K);
  const L = 1.2, r = .013, g = new T.Group();
  const vidrio = me(new T.CylinderGeometry(r, r, L - .05, 28, 1, true), mat({ map: texTubo(), roughness: .3, emissive: 0xffffff, emissiveIntensity: .05 }), 0, r, 0, 0, 0, Math.PI / 2);
  g.add(vidrio);
  const alu = mat({ color: 0xc5c9cc, roughness: .35, metalness: 1 }), aisl = mat({ color: 0xece9e0, roughness: .6 }), laton = mat({ color: 0xc7a35a, roughness: .3, metalness: 1 });
  for (const s of [-1, 1]) {
    const x = s * (L / 2 - .0125);
    g.add(me(new T.CylinderGeometry(r * 1.03, r * 1.03, .025, 24), alu, x, r, 0, 0, 0, Math.PI / 2));
    g.add(me(new T.CylinderGeometry(r * .7, r * .7, .003, 20), aisl, x + s * .0135, r, 0, 0, 0, Math.PI / 2));
    for (const dz of [-.0064, .0064]) g.add(me(new T.CylinderGeometry(.0012, .0012, .007, 8), laton, x + s * .018, r, dz, 0, 0, Math.PI / 2));
    g.add(me(new T.TorusGeometry(r * 1.02, .0012, 6, 24), alu, s * (L / 2 - .025), r, 0, 0, Math.PI / 2, 0));
  }
  return g;
}

/* filtro de papel cónico (n.º 4) usado, caído de lado con la boca hacia la cámara: papel manchado de café con sus costuras
   prensadas, la borra húmeda adentro y regada por fuera */
function borra(K) {
  ini(K);
  const L = .12, R = rnd(5), f = [R() * 6, R() * 6, R() * 6];
  const rx = t => lerp(.032, .058, t), rz = t => lerp(.003, .036, Math.pow(t, .75));   // semiejes: ancho (al piso) y alto
  /* pasa del cilindro (eje y) a un cono aplanado acostado: eje → x, ancho → z, alto → y (apoyado en el piso) */
  const acostar = (geo, k = 1, tope = 9) => deformar(geo, v => {
    const t = (v.y + L / 2) / L, a = Math.atan2(v.z, v.x), cr = Math.cos(a), sr = Math.sin(a);
    const arr = 1 + .06 * Math.sin(a * 5 + f[0] + t * 4) * t + .04 * Math.sin(a * 11 + f[1]) * t;   // arrugas
    let lx = cr * rx(t) * k * arr, lz = sr * rz(t) * k * arr;
    lz = Math.min(lz, -rz(t) * k + (tope + (tope < 1 ? .12 * Math.sin(a * 4 + t * 9 + f[1]) + .08 * Math.sin(a * 9 + t * 17) : 0)) * 2 * rz(t) * k);
    const caida = t > .75 && lz > 0 ? (t - .75) * .12 * (1 + Math.sin(a * 3 + f[2])) : 0;      // la boca se vence un poco
    v.set(v.y, lz + rz(t) + .0006 - caida * lz * 3, lx);
  });
  const papelG = acostar(new T.CylinderGeometry(1, 1, L, 72, 14, true));
  const papelF = mat({ map: texFiltro(), roughness: .9, side: T.DoubleSide, shadowSide: T.DoubleSide });
  const filtro = me(papelG, papelF);
  // borra adentro: el mismo cono, más chico y cortado a media altura (su tapa es la cara que se ve en la boca)
  const bG = acostar(new T.CylinderGeometry(1, 1, L * .96, 48, 10, false), .93, .45);
  const borraM = mat({ map: texBorra(), bumpMap: texBorra(), bumpScale: 3, roughness: .6 });
  const dentro = me(bG, borraM); dentro.position.x = -.002;
  // borra regada frente a la boca: montón irregular
  const mg = new T.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  deformar(mg, v => { const x = v.x, z = v.z, q = v.y, k = 1 + .14 * Math.sin(x * 2.3 + z * 1.7 + f[0]) + .06 * Math.sin(z * 5 - x * 3 + f[1]); v.set(x * .042 * k, q ** 1.6 * .017 * (1 + .25 * Math.sin(x * 9 + z * 7)), z * .05 * k); });
  const monte = me(mg, borraM, L / 2 + .014, 0, .002);
  const anilloSuelo = me(new T.PlaneGeometry(.2, .16), mat({ map: lz('manchaFiltro', 160, 128, (g, w, hh, R2) => { g.clearRect(0, 0, w, hh); for (let i = 0; i < 8; i++) mancha(g, w * (.55 + R2() * .3), hh * (.3 + R2() * .4), 20 + R2() * 25, '80,45,18', .35); anillo(g, w * .7, hh * .5, 34, R2, .3, '90,50,20'); }), transparent: true, depthWrite: false, roughness: .3, polygonOffset: true, polygonOffsetFactor: -2 }), .03, .0004, .004, -Math.PI / 2, 0, 0, false);
  // granos regados
  const gn = 80, inst = new T.InstancedMesh(new T.BoxGeometry(.0026, .0014, .0026), mat({ color: 0x24160c, roughness: .9 }), gn), m4 = new T.Matrix4(), qq = new T.Quaternion(), e = new T.Euler();
  for (let i = 0; i < gn; i++) { const a = (R() - .5) * 2.6, d = .07 + R() * .06; m4.compose(new T.Vector3(L / 2 + Math.cos(a) * d - .04, .0007, Math.sin(a) * d * 1.2), qq.setFromEuler(e.set(0, R() * 6, 0)), new T.Vector3(1, 1, 1).multiplyScalar(.6 + R())); inst.setMatrixAt(i, m4); }
  inst.receiveShadow = true;
  const g = grupo(filtro, dentro, monte, anilloSuelo, inst); g.position.x = -.02; g.rotation.y = -Math.PI / 4;
  return grupo(g);
}

/* bolsita de té usada: almohadilla manchada y húmeda, grapa, hilo y etiqueta verde «TÉ»; charquito café debajo */
function te(K) {
  ini(K);
  const W = .052, D = .064, g = new T.Group();
  const bg = new T.PlaneGeometry(W, D, 16, 16); bg.rotateX(-Math.PI / 2);
  deformar(bg, v => { const fx = 1 - (2 * v.x / W) ** 2, fz = 1 - (2 * v.z / D) ** 2; v.y = .0008 + .009 * Math.max(0, fx) ** .7 * Math.max(0, fz) ** .7 + Math.sin(v.x * 300) * .0003; });
  const bolsa = me(bg, mat({ map: texBolsaTe(), roughness: .7, side: T.DoubleSide, shadowSide: T.DoubleSide }));
  const grapa = me(new T.BoxGeometry(.008, .0007, .0012), mat({ color: 0xcfd3d6, roughness: .25, metalness: 1 }), 0, .0014, -D / 2 + .006);
  const hilo = tubo([[0, .0014, -D / 2 + .006], [.01, .001, -D / 2 - .02], [.04, .0008, -D / 2 - .03], [.07, .0008, -D / 2 - .005], [.085, .0009, .01]], .0007, mat({ color: 0xf2eee4, roughness: .9 }), 40, 5);
  const etq = me(new T.BoxGeometry(.026, .0006, .031), [0, 0, 0, 0, 0, 0].map((_, i) => i === 2 ? mat({ map: texEtiquetaTe(), roughness: .8 }) : mat({ color: 0xf2eee4, roughness: .8 })), .09, .0006, .028, 0, .35, 0);
  const charco = me(new T.PlaneGeometry(.1, .1), mat({ map: texManchaTe(), transparent: true, depthWrite: false, roughness: .25, polygonOffset: true, polygonOffsetFactor: -2 }), 0, .0003, 0, -Math.PI / 2, 0, 0, false);
  g.add(charco, bolsa, grapa, hilo, etq); g.rotation.y = .25; g.position.x = -.02; return grupo(g);
}

/* recipiente plástico del almuerzo con restos de arroz, arvejas, zanahoria y salsa; la tapa azul recostada atrás */
function recipiente(K) {
  ini(K);
  const W = .17, D = .12, H = .062, r = .022, e = .0028;
  const plast = mat({ map: texRecipiente(), roughness: .38 });
  plast.map.repeat.set(6, 6);
  const anilloS = rectRed(W, D, r); anilloS.holes.push(rectRed(W - 2 * e, D - 2 * e, r - e));
  const pared = new T.ExtrudeGeometry(anilloS, { depth: H, bevelEnabled: false, curveSegments: 6 }); pared.rotateX(-Math.PI / 2);
  const pisoG = new T.ExtrudeGeometry(rectRed(W, D, r), { depth: e, bevelEnabled: false, curveSegments: 6 }); pisoG.rotateX(-Math.PI / 2);
  const labio = new T.ExtrudeGeometry((() => { const s = rectRed(W + .008, D + .008, r + .004); s.holes.push(rectRed(W - 2 * e, D - 2 * e, r - e)); return s; })(), { depth: .003, bevelEnabled: false, curveSegments: 6 }); labio.rotateX(-Math.PI / 2);
  const g = grupo(me(pared, plast), me(pisoG, plast), me(labio, plast, 0, H - .003, 0));
  // comida: arroz en un montículo irregular a un lado, salsa
  const ag = new T.PlaneGeometry(W - .012, D - .012, 30, 22); ag.rotateX(-Math.PI / 2); const R = rnd(9);
  const ph = [R() * 6, R() * 6];
  deformar(ag, v => { const u = v.x / (W / 2), w = v.z / (D / 2); const borde = Math.max(0, 1 - Math.max(Math.abs(u), Math.abs(w)) ** 6);
    const monton = Math.exp(-((u + .35) ** 2 * 2.2 + (w + .1) ** 2 * 3)); v.y = e + .002 + borde * (.004 + .022 * monton + Math.sin(u * 9 + ph[0]) * Math.sin(w * 7 + ph[1]) * .0025); });
  const sucio = new T.Group(); sucio.name = 'sucio'; g.add(sucio);     // «Lavar» lo oculta: el recipiente queda limpio debajo
  const comida = me(ag, mat({ map: texArroz(), roughness: .8, bumpMap: texArroz(), bumpScale: 1.5 }));
  sucio.add(comida);
  // grasa en las paredes por dentro: la misma pared, apenas hacia adentro, con manchas transparentes
  const gr = texGrasa('grasaRecip', 256, 256, 8, .38, true); gr.repeat.set(6, 6);
  const grasa = me(pared, mat({ map: gr, transparent: true, depthWrite: false, roughness: .3, polygonOffset: true, polygonOffsetFactor: -2 }), 0, .0006, 0, 0, 0, 0, false);
  grasa.scale.set(1 - .0012 / W, .985, 1 - .0012 / D); sucio.add(grasa);
  // arvejas y zanahoria
  const nv = 14, arv = new T.InstancedMesh(new T.SphereGeometry(.0042, 10, 8), mat({ color: 0x6aa83a, roughness: .5 }), nv), zan = new T.InstancedMesh(new T.BoxGeometry(.007, .006, .007), mat({ color: 0xe9792a, roughness: .55 }), 10), m4 = new T.Matrix4(), qq = new T.Quaternion();
  for (let i = 0; i < nv; i++) { const x = Math.min(W / 2 - .014, (R() - .3) * W * .7), z = (R() - .5) * D * .7, u = x / (W / 2), w = z / (D / 2); const y = e + .002 + .004 + .022 * Math.exp(-((u + .35) ** 2 * 2.2 + (w + .1) ** 2 * 3)) + .002; m4.compose(new T.Vector3(x, y, z), qq, new T.Vector3(1, 1, 1)); arv.setMatrixAt(i, m4); }
  for (let i = 0; i < 10; i++) { const x = (R() - .5) * W * .7, z = (R() - .5) * D * .7, u = x / (W / 2), w = z / (D / 2); const y = e + .002 + .004 + .022 * Math.exp(-((u + .35) ** 2 * 2.2 + (w + .1) ** 2 * 3)) + .002; m4.compose(new T.Vector3(x, y, z), qq.setFromEuler(new T.Euler(R(), R() * 6, R())), new T.Vector3(1, 1, 1)); zan.setMatrixAt(i, m4); }
  arv.castShadow = zan.castShadow = true; sucio.add(arv, zan);
  // un hueso de pollo
  const hueso = grupo(me(new T.CylinderGeometry(.0028, .0028, .04, 10), mat({ color: 0xe9dcc2, roughness: .6 }), 0, 0, 0, 0, 0, Math.PI / 2), me(new T.SphereGeometry(.0055, 10, 8), mat({ color: 0xe9dcc2, roughness: .6 }), .021, 0, 0), me(new T.SphereGeometry(.005, 10, 8), mat({ color: 0xd8c39c, roughness: .6 }), -.021, 0, 0));
  hueso.position.set(.035, e + .012, .02); hueso.rotation.set(0, .7, .15); sucio.add(hueso);
  // tapa recostada contra el recipiente, por detrás (se ve desde la cámara)
  const tg = new T.ExtrudeGeometry(rectRed(W + .01, D + .01, r + .005), { depth: .007, bevelEnabled: true, bevelThickness: .001, bevelSize: .001, bevelSegments: 1, curveSegments: 6 });
  const uvT = tg.attributes.uv; for (let i = 0; i < uvT.count; i++) uvT.setXY(i, uvT.getX(i) / (W + .01) + .5, uvT.getY(i) / (D + .01) + .5);
  const tapa = me(tg, mat({ map: texTapa(), roughness: .4 }));
  const tapaG = grupo(tapa); tapa.position.set(0, (D + .01) / 2, 0); tapaG.position.set(0, 0, -D / 2 - .028); tapaG.rotation.x = -.38;
  g.add(tapaG);
  // salsa en la cara de la tapa que se ve (sigue a la tapa, pero vive en «sucio»)
  const sTapa = new T.Group(); sTapa.position.copy(tapaG.position); sTapa.rotation.copy(tapaG.rotation);
  sTapa.add(me(new T.PlaneGeometry(W + .01, D + .01), mat({ map: texGrasa('grasaTapa', 340, 240, 5, .5, false), transparent: true, depthWrite: false, roughness: .3, polygonOffset: true, polygonOffsetFactor: -2 }), 0, (D + .01) / 2, .0082, 0, 0, 0, false));
  sucio.add(sTapa);
  g.rotation.y = -.15; const out = grupo(g); out.userData.sucio = sucio; return out;
}

/* tres colillas: filtro corcho, papel quemado con ceniza, una doblada y aplastada; cenizas regadas */
function colillas(K) {
  ini(K);
  const r = .0042, fM = mat({ map: texFiltroCig(), roughness: .8 }), pM = mat({ map: texPapelCig(), roughness: .9 }), ceniza = mat({ color: 0x77736e, roughness: 1 });
  const una = (lf, lp, doblez, aplast) => {
    const c = new T.Group();
    const f = me(new T.CylinderGeometry(r, r, lf, 14), fM, 0, lf / 2, 0); c.add(f);
    const pa = new T.Group(); pa.position.y = lf; pa.rotation.z = doblez;
    const pg = new T.CylinderGeometry(r * .97, r * .98, lp, 14, 4); deformar(pg, v => { const t = (v.y + lp / 2) / lp; v.x *= 1 + .1 * Math.sin(v.z * 900) * t; v.z *= 1 - .25 * t; });
    pa.add(me(pg, pM, 0, lp / 2, 0)); pa.add(me(new T.CylinderGeometry(r * .9, r * .97, .0016, 14), ceniza, 0, lp + .0008, 0)); c.add(pa);
    c.rotation.z = Math.PI / 2; c.scale.set(1, 1, aplast); c.position.y = r * aplast; return c;
  };
  const a = una(.021, .012, 0, 1); a.position.set(-.02, r, .0); a.rotation.y = .3;
  const b = una(.021, .016, .55, .7); b.position.set(.012, r * .7, .022); b.rotation.y = 2.2;
  const c = una(.021, .007, 0, .8); c.position.set(.02, r * .8, -.018); c.rotation.y = -.9;
  const cen = me(new T.PlaneGeometry(.09, .08), mat({ map: lz('cenizas', 128, 128, (g, w, h, R) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 18; i++) mancha(g, w * (.2 + R() * .6), h * (.2 + R() * .6), 6 + R() * 16, '90,88,84', .4); for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(${R() < .5 ? '60,58,55' : '160,156,150'},.8)`; g.fillRect(w * (.2 + R() * .6), h * (.2 + R() * .6), 1.5, 1.5); } }), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), 0, .0004, 0, -Math.PI / 2, 0, 0, false);
  return grupo(cen, a, b, c);
}

/* horno microondas pequeño dañado (45 × 26 × 35 cm): carcasa amarillenta con óxido y abolladura, quemón de la rejilla,
   puerta entreabierta con el vidrio roto, cavidad sucia con su plato giratorio y un botón arrancado del panel */
function microondas(K) {
  ini(K);
  const W = .45, H = .26, D = .35, pw = .11, y0 = .012, t = .012, g = new T.Group();
  const carc = mat({ map: texCarcasa('base'), roughness: .45, metalness: .25 }), carcL = mat({ map: texCarcasa('lado'), roughness: .45, metalness: .25 }), carcA = mat({ map: texCarcasa('arriba'), roughness: .45, metalness: .25 });
  const inter = mat({ map: texInterior(), roughness: .55 }), negro = mat({ color: 0x1d1f21, roughness: .4 });
  const xc = -W / 2 + t, xd = W / 2 - pw;                                     // cavidad: de xc a xd
  // techo abollado
  const techo = new T.BoxGeometry(W, t, D, 24, 1, 20);
  deformar(techo, v => { const d2 = ((v.x - .06) ** 2 + (v.z + .03) ** 2) / .009; v.y -= .007 * Math.exp(-d2); });
  const tm = new T.Mesh(techo, [carc, carc, carcA, inter, carc, carc]); tm.position.set(0, y0 + H - t / 2, 0); tm.castShadow = tm.receiveShadow = true; g.add(tm);
  g.add(G.caja(W, t, D, carc, 0, y0 + t / 2, 0));
  const ladoI = new T.Mesh(new T.BoxGeometry(t, H - 2 * t, D), [carc, carc, carc, carc, carc, carc]); ladoI.position.set(-W / 2 + t / 2, y0 + H / 2, 0); ladoI.castShadow = ladoI.receiveShadow = true; g.add(ladoI);
  const ladoD = new T.Mesh(new T.BoxGeometry(t, H - 2 * t, D), [carcL, carc, carc, carc, carc, carc]); ladoD.position.set(W / 2 - t / 2, y0 + H / 2, 0); ladoD.castShadow = ladoD.receiveShadow = true; g.add(ladoD);
  g.add(G.caja(W - 2 * t, H - 2 * t, t, carc, 0, y0 + H / 2, -D / 2 + t / 2));
  g.add(G.caja(.008, H - 2 * t, D - t, carc, xd, y0 + H / 2, t / 2));
  // revestimiento interior de la cavidad
  const cw = xd - xc - .004, ch = H - 2 * t - .002, cd = D - t - .03, cz = -D / 2 + t + cd / 2, cx = (xc + xd) / 2, cy = y0 + H / 2;
  const caja = (w, h, d, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), inter); o.position.set(x, y, z); o.receiveShadow = true; return o; };
  g.add(caja(cw, .002, cd, cx, y0 + t + .001, cz), caja(cw, .002, cd, cx, y0 + H - t - .001, cz), caja(cw, ch, .002, cx, cy, -D / 2 + t + .001), caja(.002, ch, cd, xc + .001, cy, cz), caja(.002, ch, cd, xd - .005, cy, cz));
  // marco frontal de la cavidad
  const fm = negro, zf = D / 2 - .015;
  g.add(G.caja(cw + .004, .012, .03, fm, cx, y0 + t + .006, zf), G.caja(cw + .004, .012, .03, fm, cx, y0 + H - t - .006, zf));
  // plato giratorio con su aro, y comida quemada
  g.add(me(new T.TorusGeometry(.085, .004, 6, 32), negro, cx, y0 + t + .006, cz, Math.PI / 2, 0, 0));
  g.add(me(new T.CylinderGeometry(.118, .118, .006, 40), mat({ color: 0xcfe0da, roughness: .06, metalness: .1, transparent: true, opacity: .55 }), cx, y0 + t + .013, cz));
  g.add(me(new T.PlaneGeometry(.2, .2), mat({ map: texQuemado(), transparent: true, depthWrite: false, roughness: .5 }), cx, y0 + t + .0165, cz, -Math.PI / 2, 0, 0, false));
  // panel de control
  const panelM = [negro, negro, negro, negro, mat({ map: texPanel(), roughness: .4 }), negro];
  const panel = new T.Mesh(new T.BoxGeometry(W / 2 - .001 - xd - .004, H - .004, .02), panelM); panel.position.set((xd + .004 + W / 2 - .001) / 2, y0 + H / 2, D / 2 - .006); panel.castShadow = panel.receiveShadow = true; g.add(panel);
  g.add(me(new T.CylinderGeometry(.016, .017, .014, 24), mat({ color: 0xb9bec2, roughness: .3, metalness: .8 }), panel.position.x, y0 + .038, D / 2 + .006, Math.PI / 2, 0, 0));
  g.add(me(new T.BoxGeometry(.003, .012, .003), negro, panel.position.x, y0 + .044, D / 2 + .0135));
  // puerta entreabierta (bisagra a la izquierda)
  const dw = xd - (-W / 2) + .002, dh = H - .006, de = .028;
  const pm = [negro, negro, negro, negro, mat({ map: texPuerta(), roughness: .25 }), mat({ map: texPuerta(), color: 0x9aa0a4, roughness: .4 })];
  const puerta = new T.Mesh(new T.BoxGeometry(dw, dh, de), pm); puerta.position.set(dw / 2, 0, de / 2); puerta.castShadow = puerta.receiveShadow = true;
  const manija = G.caja(.018, .16, .02, negro, dw - .02, 0, de + .01, { r: .006 });
  const bis = new T.Group(); bis.add(puerta, manija); bis.position.set(-W / 2, y0 + H / 2, D / 2 - .002); bis.rotation.y = -.5; g.add(bis);
  // patas y cable con enchufe
  for (const [x, z] of [[-W / 2 + .04, -D / 2 + .04], [W / 2 - .04, -D / 2 + .04], [-W / 2 + .04, D / 2 - .04], [W / 2 - .04, D / 2 - .04]]) g.add(me(new T.CylinderGeometry(.012, .014, y0, 12), negro, x, y0 / 2, z));
  const cab = mat({ color: 0x1a1a1a, roughness: .6 });
  g.add(tubo([[W / 2 - .06, y0 + .05, -D / 2 - .003], [W / 2 - .03, y0 + .02, -D / 2 - .03], [W / 2 + .03, .004, -D / 2 - .01], [W / 2 + .05, .004, .02], [W / 2 + .045, .004, .1]], .0035, cab, 40, 8));
  const ench = grupo(G.caja(.026, .016, .032, mat({ color: 0x222, roughness: .5 }), 0, .008, 0, { r: .004 }), me(new T.BoxGeometry(.0015, .006, .018), mat({ color: 0xcfd3d6, roughness: .2, metalness: 1 }), -.0065, .008, .024), me(new T.BoxGeometry(.0015, .006, .018), mat({ color: 0xcfd3d6, roughness: .2, metalness: 1 }), .0065, .008, .024));
  ench.position.set(W / 2 + .045, 0, .115); ench.rotation.y = .3; g.add(ench);
  return g;
}

export const MODELOS = { papel, revista, sobre, toner, lapicero, vasocafe, mezclador, mouse, celular, tubo: tubo_, borra, te, recipiente, colillas, microondas };

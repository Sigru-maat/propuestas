/* El barrio y el lote, con detalle de juego de ciudad: calle con sardineles biselados, cuneta, demarcación gastada,
   sumideros, tapas, postes de concreto con crucetas y cables en catenaria, luminarias LED; casas de barrio bogotano
   (ladrillo con placas a la vista, dinteles, ventanas con marco y vidrio, rejas, balcones, locales con persiana,
   cubiertas con tanques, antenas, casetones y «pelos» de varilla), culatas; parque con cancha, juegos y bancas;
   árboles de copa con muchas hojas y su viento; pasto por matas con variación; y manzanas alrededor.
   Todo lo que estorba registra su huella. Lo repetido se funde por material (pocas llamadas de dibujo). */
import { THREE, mat, caja, cil, plano, huella, NAV } from './geo.js';
import { TX, texTexto } from './tex.js';
import { ANISO, MOVIL } from './motor.js';
import { LOTE, CALLE, PORTON, SUMIDEROS, ARBOLES_ANDEN, ARBOL_LOTE } from './trazado.js';

export const Y_CALZADA = -0.15;
/* altura del suelo para un vehículo: calzada abajo, andén y lote arriba, rampa en el vado del portón */
export function sueloY(x, z) {
  if (z >= CALLE.calzadaZ0 && z <= CALLE.calzadaZ1) return Y_CALZADA;
  if (z > CALLE.andenZ1 && z < CALLE.calzadaZ0 && x > PORTON.x0 - 1.5 && x < PORTON.x1 + 1.5) return Y_CALZADA * (z - CALLE.andenZ1) / (CALLE.calzadaZ0 - CALLE.andenZ1);
  return 0;
}
export const ARBOLES = [];   // árboles sembrados (posición y especie); el viento los mueve en el sombreador

/* ---------- azar propio (el barrio sale igual siempre) ---------- */
let SEM = 4242;
const az = () => { SEM = (SEM * 16807) % 2147483647; return (SEM - 1) / 2147483646; };
const en = (a, b) => a + (b - a) * az();
const elige = a => a[(az() * a.length) | 0];
const BL = [1, 1, 1];
const hexC = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mulC = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
/* calvas de tierra del lote (x, z, radio): las dibuja el suelo y ahí el pasto es ralo */
const CALVAS = [[-14, -6, 2.4], [-2.5, -9.5, 1.9], [6, 8.2, 2.1], [16.5, -3, 1.6], [-9.5, 2.5, 1.5], [2.5, -1, 1.3], [10, -11.5, 2.0], [-17, 10.5, 1.4], [-4, 4.5, 1.0], [12.5, 2, 1.1], [-12, -12, 1.2], [4, -5, 1.0]];

/* ---------- texturas propias del barrio (dibujadas aquí, a escala) ---------- */
const CX = {};
function lienzo(nombre, w, h, dibujar, { m = 1, rep = true, color = true } = {}) {
  if (CX[nombre]) return CX[nombre];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); dibujar(g, w, h);   // lienzo en CPU: no pierde el dibujo si la GPU se queda sin memoria
  const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO; if (color) t.colorSpace = THREE.SRGBColorSpace; t.userData.metros = m; CX[nombre] = t; return t;
}
function puntos(g, w, h, n, cols, r0, r1, a) { for (let i = 0; i < n; i++) { g.globalAlpha = a * en(.3, 1); g.fillStyle = elige(cols); const r = en(r0, r1); g.fillRect(az() * w, az() * h, r, r); } g.globalAlpha = 1; }
function nube(g, w, h, n, rgb, r0, r1, a) { for (let i = 0; i < n; i++) { const x = az() * w, y = az() * h, r = en(r0, r1); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }
function grieta(g, x, y, L, ang, ancho, col) { g.strokeStyle = col; g.lineWidth = ancho; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < L; i++) { ang += en(-.5, .5); x += Math.cos(ang) * 4; y += Math.sin(ang) * 4; g.lineTo(x, y); } g.stroke(); }
/* ruido de valor en JS, para pintar texturas píxel a píxel (bordes irregulares, manchas sin forma de círculo) */
function ruidoJS() {
  const N = 256, P = new Float32Array(N * N); for (let i = 0; i < N * N; i++) P[i] = az();
  const v = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, x0 = xi & 255, y0 = yi & 255, x1 = (xi + 1) & 255, y1 = (yi + 1) & 255;
    const a = P[y0 * N + x0], b = P[y0 * N + x1], c = P[y1 * N + x0], d = P[y1 * N + x1], ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy; };
  return (x, y, o = 3) => { let s = 0, A = .5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += v(x * f + i * 17.3, y * f + i * 9.1) * A; n += A; A *= .5; f *= 2.03; } return s / n; };
}
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mezcla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/* mapa de normales (relieve) a partir de un campo de alturas; queda en un lienzo con la misma orientación que el color */
function lienzoNormales(H, w, h, fuerza, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), img = g.createImageData(w, h), o = img.data;
  const at = (x, y) => { if (rep) { x = (x + w) % w; y = (y + h) % h; } else { x = Math.min(w - 1, Math.max(0, x)); y = Math.min(h - 1, Math.max(0, y)); } return H[y * w + x]; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (at(x + 1, y) - at(x - 1, y)) * fuerza, dy = (at(x, y + 1) - at(x, y - 1)) * fuerza, l = Math.hypot(dx, dy, 1), k = (y * w + x) * 4;
    o[k] = (-dx / l * .5 + .5) * 255; o[k + 1] = (dy / l * .5 + .5) * 255; o[k + 2] = (1 / l * .5 + .5) * 255; o[k + 3] = 255; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; return t;
}
/* lienzo con relieve: dibujar(g, w, h) pinta el color y devuelve las alturas (Float32Array w×h, 0 a 1) */
function lienzoN(nombre, w, h, dibujar, { m = 1, fuerza = 3, rep = true } = {}) {
  if (CX[nombre]) return CX[nombre];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); const H = dibujar(g, w, h);
  const map = new THREE.CanvasTexture(c); if (rep) map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = ANISO; map.colorSpace = THREE.SRGBColorSpace; map.userData.metros = m;
  const normal = lienzoNormales(H, w, h, fuerza, rep); normal.userData.metros = m;
  return (CX[nombre] = { map, normal });
}
/* aparejo de piezas (ladrillo, bloque): color por pieza, juntas hundidas y canto redondeado en el relieve */
function aparejo(g, w, h, filas, porFila, junta, colorPieza, ruidoPieza = .08) {
  const H = new Float32Array(w * h), fh = h / filas, lw = w / porFila, img = g.getImageData(0, 0, w, h), o = img.data;
  for (let f = 0; f < filas; f++) for (let i = 0; i < porFila; i++) {
    const x0 = Math.round(i * lw + (f % 2 ? lw / 2 : 0)), y0 = Math.round(f * fh), pw = Math.round(lw), ph = Math.round(fh), c = colorPieza(f, i), alto = .75 + az() * .25, ladeo = en(-.12, .12);
    for (let yy = junta; yy < ph - junta; yy++) for (let xx = junta; xx < pw - junta; xx++) {
      const X = (x0 + xx) % w, Y = (y0 + yy) % h, k = Y * w + X, borde = Math.min(xx - junta, pw - junta - 1 - xx, yy - junta, ph - junta - 1 - yy);
      const bev = Math.min(1, (borde + 1) / 3.5), gr = (az() - .5) * ruidoPieza;
      H[k] = alto * bev + gr + ladeo * (xx / pw - .5);
      const s = (.9 + .1 * bev) * (1 + gr * 1.2) * (1.04 - .1 * yy / ph);
      o[k * 4] = Math.min(255, c[0] * s); o[k * 4 + 1] = Math.min(255, c[1] * s); o[k * 4 + 2] = Math.min(255, c[2] * s); o[k * 4 + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0); return H;
}

/* hojas: atlas de 3 × 2 racimos con transparencia real (sin bordes negros al alejarse). Cada racimo tiene luz pareja:
   la forma de la copa la da la luz por vértice, no cada tarjeta (así no se ve como bolas o coliflor) */
const CELDA = { urapan: [0, 0], jazmin: [1, 0], eucalipto: [2, 0], guayacan: [0, 1], ocobo: [1, 1], cipres: [2, 1] };
const HC = 3, HR = 2;
let TEX_HOJAS = null;
function texHojas() {
  if (TEX_HOJAS) return TEX_HOJAS;
  const S = MOVIL ? 256 : 512, NW = S * HC, NH = S * HR;
  const mk = () => { const c = document.createElement('canvas'); c.width = NW; c.height = NH; return c.getContext('2d', { willReadFrequently: true }); };
  const gc = mk(), ga = mk(); ga.fillStyle = '#000'; ga.fillRect(0, 0, NW, NH);
  const fondo = { urapan: '#4c7434', jazmin: '#33552a', eucalipto: '#62785f', guayacan: '#5b6c30', ocobo: '#5a6b3e', cipres: '#304c36' };
  const verde = { urapan: [84, 124, 54], jazmin: [54, 88, 40], eucalipto: [112, 132, 108], guayacan: [88, 112, 48], ocobo: [82, 106, 56], cipres: [50, 80, 54] };
  const flores = { guayacan: [[232, 186, 44], [242, 206, 76], [210, 156, 36]], ocobo: [[222, 146, 180], [234, 172, 200], [198, 118, 156]] };
  const nHojas = { urapan: 1700, jazmin: 2600, eucalipto: 700, guayacan: 1700, ocobo: 1700, cipres: 3000 };
  for (const [tipo, [i, j]] of Object.entries(CELDA)) {
    const ox = i * S, oy = j * S, cx = ox + S / 2, cy = oy + S / 2, V = verde[tipo], fl = flores[tipo];
    gc.fillStyle = fondo[tipo]; gc.fillRect(ox, oy, S, S);
    for (const g of [gc, ga]) { g.lineCap = 'round'; }
    // núcleo del racimo (la copa no se ve hueca); las hojas de encima le dan el borde lobulado
    for (let q = 0, nq = tipo === 'eucalipto' ? 4 : 6; q < nq; q++) { const a = az() * 6.283, d = S * en(0, .12), rx = S * en(.11, .17) * (tipo === 'eucalipto' ? .7 : 1), ry = rx * en(.6, 1), rot = az() * 3;
      ga.fillStyle = '#fff'; ga.beginPath(); ga.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rx, ry, rot, 0, 6.283); ga.fill();
      gc.fillStyle = `rgb(${V[0] * .62 | 0},${V[1] * .62 | 0},${V[2] * .62 | 0})`; gc.beginPath(); gc.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rx, ry, rot, 0, 6.283); gc.fill(); }
    if (tipo !== 'cipres') for (let r = 0; r < 9; r++) { const a = az() * 6.283, L = S * en(.25, .42); for (const g of [gc, ga]) { g.strokeStyle = g === gc ? '#4a3a2a' : '#fff'; g.lineWidth = S / 220; g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(a + .4) * L * .5, cy + Math.sin(a + .4) * L * .5, cx + Math.cos(a) * L, cy + Math.sin(a) * L); g.stroke(); } }
    const n = nHojas[tipo] * (S / 512) ** 2;
    for (let k = 0; k < n; k++) {
      const rr = S * .46 * Math.pow(az(), .55), a = az() * 6.283, x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      const esFlor = fl && az() < (rr > S * .2 ? .4 : .12);
      const L = S * (esFlor ? en(.018, .03) : tipo === 'eucalipto' ? en(.07, .1) : tipo === 'jazmin' ? en(.02, .032) : tipo === 'cipres' ? en(.03, .05) : en(.03, .05));
      const W = L * (esFlor ? .85 : tipo === 'eucalipto' ? .2 : tipo === 'jazmin' ? .55 : tipo === 'cipres' ? .2 : .38);
      const ang = tipo === 'eucalipto' ? Math.PI / 2 + en(-.55, .55) : tipo === 'cipres' ? -Math.PI / 2 + en(-.9, .9) : az() * 6.283;
      const luz = 1 + en(-.13, .13);
      let b = esFlor ? elige(fl) : V.map((v, q) => v * (1 + en(-.09, .09) + (q === 0 ? en(-.04, .1) : 0)));
      if (!esFlor && tipo === 'urapan' && az() < .06) b = [124, 128, 62];     // alguna hoja vieja
      const C = (k2) => `rgb(${Math.min(255, b[0] * luz * k2) | 0},${Math.min(255, b[1] * luz * k2) | 0},${Math.min(255, b[2] * luz * k2) | 0})`;
      gc.save(); ga.save(); gc.translate(x, y); ga.translate(x, y); gc.rotate(ang); ga.rotate(ang);
      const gr = gc.createLinearGradient(0, -W / 2, 0, W / 2); gr.addColorStop(0, C(1.07)); gr.addColorStop(1, C(.88)); gc.fillStyle = gr;
      gc.beginPath(); gc.ellipse(0, 0, L / 2, W / 2, 0, 0, 6.283); gc.fill(); ga.fillStyle = '#fff'; ga.beginPath(); ga.ellipse(0, 0, L / 2, W / 2, 0, 0, 6.283); ga.fill();
      if (!esFlor && L > 12) { gc.strokeStyle = C(.7); gc.lineWidth = .7; gc.beginPath(); gc.moveTo(-L / 2, 0); gc.lineTo(L / 2, 0); gc.stroke(); }
      gc.restore(); ga.restore();
    }
  }
  const gb = mk(); gb.filter = `blur(${S / 400}px)`; gb.drawImage(ga.canvas, 0, 0);   // alfa suave: el sombreador la afila al píxel
  const dc = gc.getImageData(0, 0, NW, NH).data, da = gb.getImageData(0, 0, NW, NH).data, out = new Uint8Array(NW * NH * 4);
  for (let k = 0; k < NW * NH; k++) { out[k * 4] = dc[k * 4]; out[k * 4 + 1] = dc[k * 4 + 1]; out[k * 4 + 2] = dc[k * 4 + 2]; out[k * 4 + 3] = da[k * 4]; }
  const t = new THREE.DataTexture(out, NW, NH); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = ANISO; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; TEX_HOJAS = t; return t;
}
/* coordenadas de una tarjeta de hojas en el atlas */
const uvHoja = (celda) => { const [ci, cj] = CELDA[celda], cw = 1 / HC, ch = 1 / HR, u0 = ci * cw, v0 = cj * ch; return { u0, v0, cw, ch, centro: [u0 + cw / 2, v0 + ch / 2], esq: (a, b) => [u0 + cw * (.008 + a * .984), v0 + ch * (.008 + b * .984)] }; };
const T = {
  corteza: () => lienzo('corteza', 128, 256, (g, w, h) => { g.fillStyle = '#6b5a4a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.strokeStyle = elige(['rgba(50,40,32,.55)', 'rgba(140,124,104,.4)', 'rgba(90,78,64,.5)']); g.lineWidth = en(1, 3); const x = az() * w; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y / 23 + i) * 3, y); g.stroke(); }
    nube(g, w, h, 8, '120,140,90', 10, 30, .25); }, { m: 1.2 }),
  pintura: () => lienzo('pinturaVia', 256, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    puntos(g, w, h, 2600, ['#000'], .8, 2.6, .9); nube(g, w, h, 14, '0,0,0', 6, 22, .55); puntos(g, w, h, 4000, ['#777'], .6, 1.6, .5); }, { m: 2, color: false }),
  desgaste: () => lienzo('desgaste', 2048, 512, (g, w, h) => {   // 32 m de calzada × 7 m: rodadas, parches, piel de cocodrilo, grietas selladas y aceite
    g.clearRect(0, 0, w, h); const Z = v => v / 7 * h, Xm = v => v / 32 * w;
    for (const zc of [1.75, 5.25]) { for (const dz of [-.82, .82]) { const gr = g.createLinearGradient(0, Z(zc + dz - .38), 0, Z(zc + dz + .38)); gr.addColorStop(0, 'rgba(22,22,24,0)'); gr.addColorStop(.5, 'rgba(22,22,24,.3)'); gr.addColorStop(1, 'rgba(22,22,24,0)'); g.fillStyle = gr; g.fillRect(0, Z(zc + dz - .38), w, Z(.76)); }
      // centro del carril: más claro y con goteras de aceite
      { const gr = g.createLinearGradient(0, Z(zc - .4), 0, Z(zc + .4)); gr.addColorStop(0, 'rgba(120,118,112,0)'); gr.addColorStop(.5, 'rgba(120,118,112,.12)'); gr.addColorStop(1, 'rgba(120,118,112,0)'); g.fillStyle = gr; g.fillRect(0, Z(zc - .4), w, Z(.8)); }
      for (let i = 0; i < 46; i++) { const x = az() * w, r = en(5, 20), y = Z(zc + en(-.2, .2)); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(10,10,12,.42)'); gr.addColorStop(1, 'rgba(10,10,12,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * en(1, 2.2), r, 0, 0, 6.283); g.fill(); } }
    // parches: unos nuevos (negros, borde sellado) y otros viejos (grises, desmoronados)
    for (let i = 0; i < 11; i++) { const x = az() * w, y = Z(en(.3, 5.4)), pw = Xm(en(.8, 3.5)), ph = Z(en(.6, 1.8)), nuevo = az() < .5;
      g.fillStyle = nuevo ? 'rgba(20,21,23,.42)' : 'rgba(96,95,90,.32)'; g.fillRect(x, y, pw, ph);
      for (let k = 0; k < pw * ph / 30; k++) { g.fillStyle = nuevo ? 'rgba(60,60,62,.35)' : 'rgba(40,40,42,.3)'; g.fillRect(x + az() * pw, y + az() * ph, 2, 2); }
      g.strokeStyle = nuevo ? 'rgba(8,8,10,.65)' : 'rgba(30,30,32,.5)'; g.lineWidth = nuevo ? 3 : 2; g.strokeRect(x, y, pw, ph); }
    // piel de cocodrilo en las rodadas
    for (let q = 0; q < 5; q++) { const cx = az() * w, cy = Z(elige([.93, 2.57, 4.43, 6.07]) + en(-.15, .15)), rx = Xm(en(.8, 2)), ry = Z(.3);
      for (let i = 0; i < 70; i++) { const x = cx + en(-rx, rx), y = cy + en(-ry, ry), a = az() * 6.28; g.strokeStyle = 'rgba(14,14,16,.55)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * en(5, 12), y + Math.sin(a) * en(5, 12)); g.stroke(); } }
    for (let i = 0; i < 34; i++) grieta(g, az() * w, az() * h, en(10, 45), az() * 6.28, en(.8, 1.6), 'rgba(16,16,18,.6)');
    for (let i = 0; i < 9; i++) grieta(g, az() * w, az() * h, en(20, 70), az() * 6.28, 4, 'rgba(8,8,10,.5)');     // sellos de grieta
    { g.strokeStyle = 'rgba(10,10,12,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, Z(3.5)); for (let x = 0; x <= w; x += 16) g.lineTo(x, Z(3.5) + Math.sin(x / 70) * 3 + en(-1.5, 1.5)); g.stroke(); }   // junta del centro
    puntos(g, w, h, 7000, ['#1a1a1c', '#8a8a86'], .8, 2, .28);
  }, { m: 1, color: true }),
  ventanas: () => lienzo('ventanas', 512, 512, (g, w, h) => {      // 4 × 4 interiores: cortinas, persianas, cuartos con luz
    const s = 128;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * s, y = j * s;
      const gr = g.createLinearGradient(x, y, x, y + s); gr.addColorStop(0, '#2a3238'); gr.addColorStop(1, '#161b1f'); g.fillStyle = gr; g.fillRect(x, y, s, s);
      const t = (i + j * 4) % 5;
      if (t === 1) { g.fillStyle = 'rgba(255,214,150,.35)'; g.fillRect(x + s * .2, y + s * .2, s * .6, s * .6); }
      if (t === 0 || t === 3) { const c = elige(['#d9cbb0', '#e8e4dc', '#a88c9c', '#8fa3b8', '#9aa06e', '#c79a7a']); for (const lado of [0, 1]) { const cw = s * en(.22, .42), cx0 = lado ? x + s - cw : x; g.fillStyle = c; g.fillRect(cx0, y, cw, s); for (let k = 0; k < cw; k += 6) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(cx0 + k, y, 2, s); } } }
      if (t === 2) { for (let k = 0; k < s; k += 7) { g.fillStyle = 'rgba(210,210,200,.75)'; g.fillRect(x, y + k, s, 4); } }
      if (t === 4) { g.fillStyle = 'rgba(240,238,230,.55)'; g.fillRect(x, y, s, s); }
      const rf = g.createLinearGradient(x, y, x + s * .6, y + s); rf.addColorStop(0, 'rgba(190,215,235,.55)'); rf.addColorStop(.5, 'rgba(120,150,175,.22)'); rf.addColorStop(1, 'rgba(40,55,70,.1)'); g.fillStyle = rf; g.fillRect(x, y, s, s);
      g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.moveTo(x + s * .55, y); g.lineTo(x + s * .75, y); g.lineTo(x + s * .35, y + s); g.lineTo(x + s * .15, y + s); g.fill(); }
  }, { m: 1, rep: false }),
  puerta: () => lienzo('puerta', 128, 256, (g, w, h) => { g.fillStyle = '#e9e6e0'; g.fillRect(0, 0, w, h);
    for (const [y0, y1] of [[14, 118], [138, 242]]) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(14, y0, w - 28, y1 - y0); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(18, y0 + 4, w - 36, y1 - y0 - 8); g.fillStyle = 'rgba(0,0,0,.06)'; for (let x = 24; x < w - 24; x += 10) g.fillRect(x, y0 + 8, 3, y1 - y0 - 16); }
    g.fillStyle = '#333'; g.fillRect(w - 26, 128, 8, 20); puntos(g, w, h, 600, ['#777', '#fff'], .6, 1.4, .2); }, { m: 1, rep: false }),
  persiana: () => lienzo('persiana', 64, 128, (g, w, h) => { for (let y = 0; y < h; y++) { const v = 150 + Math.sin(y / h * Math.PI * 2 * 12) * 40 | 0; g.fillStyle = `rgb(${v},${v + 2},${v + 4})`; g.fillRect(0, y, w, 1); } nube(g, w, h, 4, '120,90,60', 8, 20, .25); }, { m: 1.2 }),
  toldo: () => lienzo('toldo', 128, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#c9c4bc'; g.fillRect(i * 16, 0, 16, h); } }, { m: 1.6 }),
  dintel: () => lienzo('dintel', 256, 32, (g, w, h) => { g.fillStyle = '#c9c1b3'; g.fillRect(0, 0, w, h); for (let i = 0; i < 24; i++) { const v = en(-16, 12) | 0; g.fillStyle = `rgb(${150 + v},${86 + v * .6 | 0},${62 + v * .4 | 0})`; g.fillRect(i * w / 24 + 1.2, 1.5, w / 24 - 2.4, h - 3); } puntos(g, w, h, 900, ['#7a3d24', '#c88763'], .6, 1.4, .3); }, { m: 2.4 }),
  cubierta: () => lienzo('cubierta', 512, 512, (g, w, h) => {      // manto impermeable con traslapos, parches y manchas de agua
    g.fillStyle = '#8f8a80'; g.fillRect(0, 0, w, h); puntos(g, w, h, 16000, ['#7f7a70', '#a39e94', '#6f6a62'], .6, 1.8, .4);
    for (let y = 0; y < h; y += w / 4) { g.fillStyle = 'rgba(40,36,32,.28)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 3, w, 2); }
    nube(g, w, h, 18, '70,64,56', 20, 90, .1); nube(g, w, h, 10, '170,160,140', 20, 70, .1); }, { m: 6 }),
  cesped: () => lienzo('cespedB', MOVIL ? 512 : 1024, MOVIL ? 512 : 1024, (g, w, h) => {        // pasto kikuyo de franjas y parque (8 m): verde apagado, manchas secas y tréboles, sin círculos ni costuras
    const b = 256, cb = document.createElement('canvas'); cb.width = cb.height = b; const gb = cb.getContext('2d'), img = gb.createImageData(b, b), o = img.data, nz = ruidoJS();
    const T_ = (u, v, F, oct, k) => { const x = u * F, y = v * F, a = nz(x + k, y, oct), bq = nz(x - F + k, y, oct), c = nz(x + k, y - F, oct), d = nz(x - F + k, y - F, oct); return a * (1 - u) * (1 - v) + bq * u * (1 - v) + c * (1 - u) * v + d * u * v; };   // ruido que empata en los bordes
    for (let y = 0; y < b; y++) for (let x = 0; x < b; x++) { const u = x / b, v = y / b;
      const gr = sst(.3, .7, T_(u, v, 6, 3, 0)), se = sst(.58, .74, T_(u, v, 9, 3, 50)), tr = sst(.62, .72, T_(u, v, 40, 2, 9));
      let c = mezcla([82, 100, 56], [106, 120, 70], gr); c = mezcla(c, [138, 130, 86], se * .55); c = mezcla(c, [66, 94, 50], tr * .5);
      const q = (y * b + x) * 4; o[q] = c[0]; o[q + 1] = c[1]; o[q + 2] = c[2]; o[q + 3] = 255; }
    gb.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) g.drawImage(cb, dx, dy, w, h);
    const R = (a, bb) => a + (bb - a) * az(); g.lineCap = 'round';
    for (let i = 0; i < (w * h) / 26; i++) { const x = az() * w, y = az() * h, cl = az() < .45; g.strokeStyle = cl ? 'rgba(150,158,104,.32)' : 'rgba(38,54,26,.38)'; g.lineWidth = R(.8, 1.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + R(-2, 2), y - R(2, 6)); g.stroke(); }
    puntos(g, w, h, 900, ['#c9c08a', '#8f8a62'], .8, 1.6, .5);     // hojitas secas y florecitas de trébol
  }, { m: 8 }),
  ladrillo: () => lienzoN('ladrilloB', 512, 512, (g, w, h) => {        // ladrillo a la vista de Bogotá (2,4 m): juntas hundidas, piezas de varios cocidos
    g.fillStyle = '#9d958a'; g.fillRect(0, 0, w, h); puntos(g, w, h, 6000, ['#8a8278', '#b0a89c'], .6, 1.4, .4);
    const H = aparejo(g, w, h, 16, 4, 2, () => { const v = en(-14, 12), q = az(); return q < .07 ? [104, 62, 50] : q < .13 ? [166, 112, 84] : q < .17 ? [118, 80, 70] : [142 + v, 84 + v * .6, 62 + v * .45]; }, .1);
    puntos(g, w, h, 7000, ['#6a3a26', '#a8704e', '#7f5a44'], .6, 1.5, .2); nube(g, w, h, 10, '60,52,46', 30, 90, .1); nube(g, w, h, 6, '190,180,165', 20, 60, .08);
    return H;
  }, { m: 2.4, fuerza: 2.2 }),
  culata: () => lienzoN('culataB', 512, 512, (g, w, h) => {           // culata de bloque de arcilla con mortero rebosado (2,4 m)
    g.fillStyle = '#958c80'; g.fillRect(0, 0, w, h); puntos(g, w, h, 5000, ['#857c70', '#a89f92'], .6, 1.4, .4);
    const H = aparejo(g, w, h, 12, 6, 3, () => { const v = en(-14, 12); return [150 + v, 100 + v * .6, 78 + v * .45]; }, .08);
    for (let i = 0; i < 40; i++) { const f = (az() * 12) | 0, c = (az() * 6) | 0, x = c * w / 6 + (f % 2 ? w / 12 : 0), y = (f + 1) * h / 12 - 6; g.fillStyle = 'rgba(160,150,135,.6)'; g.fillRect(x + 3, y - 3, w / 6 - 6, 5); for (let xx = 3; xx < w / 6 - 3; xx++) { const k = ((y - 2) | 0) * w + (((x + xx) | 0) % w); if (k >= 0 && k < H.length) H[k] = .35; } }
    puntos(g, w, h, 6000, ['#7f5a44', '#a8826a', '#6f6a60'], .6, 1.5, .2); nube(g, w, h, 12, '70,62,54', 30, 110, .12);
    return H;
  }, { m: 2.4, fuerza: 2 }),
  teja: () => lienzoN('tejaB', 512, 512, (g, w, h) => {              // teja de barro (1,6 m): cobijas convexas, canales, traslapo con sombra, liquen y hollín
    const img = g.createImageData(w, h), o = img.data, H = new Float32Array(w * h), nc = 8, cw = w / nc, nr = 4, rh = h / nr, nz = ruidoJS();
    const tono = []; for (let i = 0; i < nc * (nr + 1); i++) { const q = az(), v = en(-.08, .08); tono.push(q < .1 ? [112, 58, 42] : q < .2 ? [170, 98, 64] : q < .26 ? [96, 72, 58] : [146 * (1 + v), 74 * (1 + v), 48 * (1 + v)]); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (x / cw) | 0, tx = (x % cw) / cw, ty = y / rh + (i % 2 ? .5 : 0), j = Math.floor(ty), fy = ty - j, c = tono[i * (nr + 1) + (j % nr)];
      const u = (tx - .5) / .4, cob = Math.abs(u) < 1, p = cob ? Math.sqrt(1 - u * u) : 0;
      let alt = cob ? .3 + .7 * p : .1 + .06 * Math.cos(tx * 6.283) ; alt += .22 * fy;
      let k = cob ? .6 + .42 * p - .12 * Math.max(0, u) : .42;      // luz de arriba a la izquierda
      if (fy < .07) k *= .6 + 5.7 * fy;                               // sombra del labio de la teja de arriba
      if (fy > .93 && cob) k *= 1.12;                                 // canto expuesto
      const n1 = nz(x / 90, y / 90, 3), liq = sst(.62, .78, n1) * (cob ? 1 : .6), hol = sst(.66, .8, nz(x / 50 + 40, y / 50, 2)) * .5;
      let col = mezcla(c, [104, 108, 88], liq * .7); col = mezcla(col, [52, 46, 42], hol); const gr = 1 + (az() - .5) * .1;
      const q = (y * w + x) * 4; o[q] = Math.min(255, col[0] * k * gr); o[q + 1] = Math.min(255, col[1] * k * gr); o[q + 2] = Math.min(255, col[2] * k * gr); o[q + 3] = 255;
      H[y * w + x] = alt + (az() - .5) * .03;
    }
    g.putImageData(img, 0, 0); return H;
  }, { m: 1.6, fuerza: 3 }),
  cancha: () => lienzo('canchaB', MOVIL ? 1024 : 2048, MOVIL ? 512 : 1024, (g, w, h) => {   // cancha múltiple de concreto pintado (20 × 8,8 m), gastada donde se juega
    const k = w / 1024, m = 40 * k, nz = ruidoJS();
    g.fillStyle = '#7a4c3e'; g.fillRect(0, 0, w, h); g.fillStyle = '#3c6556'; g.fillRect(m, m, w - 2 * m, h - 2 * m);
    // la pintura se lava y deja ver el concreto: más en el centro, frente a los arcos y en las esquinas de saque
    const img = g.getImageData(0, 0, w, h), o = img.data;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const u = x / w, v = y / h, n = nz(u * 70, v * 35, 3) * .7 + nz(u * 12, v * 6, 2) * .3;
      const juego = Math.max(Math.exp(-((u - .5) ** 2 / .02 + (v - .5) ** 2 / .08)), Math.exp(-((u - .1) ** 2 / .006 + (v - .5) ** 2 / .05)), Math.exp(-((u - .9) ** 2 / .006 + (v - .5) ** 2 / .05)));
      const lav = sst(.5, .9, n + juego * .28) * .32;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const q = ((y + dy) * w + x + dx) * 4, f = .9 + az() * .16;
        o[q] = (o[q] + (150 - o[q]) * lav) * f; o[q + 1] = (o[q + 1] + (146 - o[q + 1]) * lav) * f; o[q + 2] = (o[q + 2] + (136 - o[q + 2]) * lav) * f; } }
    g.putImageData(img, 0, 0);
    // líneas con pintura gastada
    g.strokeStyle = 'rgba(232,230,220,.85)'; g.lineWidth = 5 * k; g.strokeRect(m, m, w - 2 * m, h - 2 * m);
    g.beginPath(); g.moveTo(w / 2, m); g.lineTo(w / 2, h - m); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 62 * k, 0, 6.283); g.stroke();
    for (const s_ of [1, -1]) { g.beginPath(); g.arc(s_ > 0 ? m : w - m, h / 2, 130 * k, -Math.PI / 2, Math.PI / 2, s_ < 0); g.stroke(); }
    g.strokeStyle = 'rgba(214,180,80,.75)'; g.lineWidth = 3 * k; for (const s_ of [1, -1]) { g.beginPath(); g.arc(s_ > 0 ? m : w - m, h / 2, 210 * k, -Math.PI / 2.6, Math.PI / 2.6, s_ < 0); g.stroke(); }
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${.3 + az() * .5})`; g.fillRect(az() * w, az() * h, 2 + az() * 4 * k, 2 + az() * 3 * k); } g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#5f6a60'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    // juntas de dilatación del concreto, marcas de caucho, grietas y hojas
    g.strokeStyle = 'rgba(30,34,30,.45)'; g.lineWidth = 2 * k; for (let x = w / 4; x < w; x += w / 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    for (let i = 0; i < 90; i++) { const x = (az() < .6 ? .5 + (az() - .5) * .5 : az()) * w, y = az() * h, a = az() * 6.28, L = (5 + az() * 16) * k; g.strokeStyle = `rgba(22,22,22,${.06 + az() * .1})`; g.lineWidth = (1 + az() * 1.5) * k; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + .6) * L, y + Math.sin(a + .6) * L, x + Math.cos(a) * L * 1.6, y + Math.sin(a) * L * 1.6); g.stroke(); }
    for (let i = 0; i < 26; i++) grieta(g, az() * w, az() * h, 10 + az() * 30, az() * 6.28, 1.2 * k, 'rgba(26,28,24,.5)');
    nube(g, w, h, 40, '40,44,38', 6 * k, 22 * k, .14); puntos(g, w, h, 2400, ['#6b5a3a', '#4a5a32', '#8a7a52'], 1.2 * k, 3 * k, .4);
    // borde con mugre y musgo junto al bordillo
    const gB = g.createLinearGradient(0, 0, 0, 24 * k); gB.addColorStop(0, 'rgba(40,46,30,.5)'); gB.addColorStop(1, 'rgba(40,46,30,0)'); g.fillStyle = gB; g.fillRect(0, 0, w, 24 * k); g.save(); g.translate(0, h); g.scale(1, -1); g.fillRect(0, 0, w, 24 * k); g.restore();
  }, { m: 1, rep: false }),
  mural: () => lienzo('muralB', 1024, 512, (g, w, h) => {            // mural de barrio en la culata, desteñido y descascarado (deja ver el bloque)
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#8fb3c4'); sky.addColorStop(1, '#e6d2a8'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e3b25a'; g.beginPath(); g.arc(w * .72, h * .32, 70, 0, 6.283); g.fill();
    for (const [c, y0, amp] of [['#5d7f8c', .55, 60], ['#4f7350', .68, 45], ['#3a5a3e', .82, 30]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * y0 + Math.sin(x / 90 + y0 * 10) * amp + Math.sin(x / 37) * amp * .3); g.lineTo(w, h); g.fill(); }
    g.fillStyle = '#b4463c'; g.beginPath(); g.ellipse(w * .25, h * .42, 70, 40, -.4, 0, 6.283); g.fill(); g.fillStyle = '#3d7a92'; g.beginPath(); g.moveTo(w * .25 + 50, h * .4); g.lineTo(w * .25 + 140, h * .3); g.lineTo(w * .25 + 70, h * .46); g.fill();
    g.fillStyle = '#2a2420'; g.font = '800 54px sans-serif'; g.textAlign = 'center'; g.fillText('EL BARRIO ES DE TODOS', w * .5, h * .93);
    g.fillStyle = 'rgba(210,190,165,.32)'; g.fillRect(0, 0, w, h); nube(g, w, h, 40, '190,160,130', 30, 120, .28);
    for (let i = 0; i < 26; i++) { const x = az() * w; g.fillStyle = 'rgba(70,60,50,.16)'; g.fillRect(x, 0, en(3, 9), h * en(.3, 1)); }   // chorreaduras
    // descascarado: se borra la pintura en manchas (más en los bordes y abajo)
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 420; i++) { const bx = az() < .5 ? (az() < .5 ? en(0, 90) : en(w - 90, w)) : az() * w, by = az() < .4 ? en(h * .75, h) : az() * h, r = en(2, 9); g.fillStyle = `rgba(0,0,0,${en(.6, 1)})`; g.beginPath(); g.ellipse(bx, by, r, r * en(.4, 1), az() * 3, 0, 6.283); g.fill(); }
    const gB = g.createLinearGradient(0, 0, 0, h); gB.addColorStop(0, 'rgba(0,0,0,.25)'); gB.addColorStop(.12, 'rgba(0,0,0,0)'); gB.addColorStop(.85, 'rgba(0,0,0,0)'); gB.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = gB; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  }, { m: 1, rep: false }),
  fachadas: () => lienzo('fachadas', 1024, 1024, (g, w, h) => {      // 4 × 4 vanos de 3 m × 2,7 m para las manzanas de alrededor
    const s = 256, px = s / 3, py = s / 2.7;
    const ladrillo = (x, y) => { g.fillStyle = '#c9c1b3'; g.fillRect(x, y, s, s); const fh = s / 2.7 * .075, lw = s / 3 * .25; for (let f = 0; f * fh < s; f++) for (let i = -1; i * lw < s; i++) { const v = en(-18, 14) | 0; g.fillStyle = `rgb(${148 + v},${88 + v * .6 | 0},${64 + v * .4 | 0})`; g.fillRect(x + i * lw + (f % 2 ? lw / 2 : 0) + .8, y + f * fh + .8, lw - 1.6, fh - 1.6); } g.fillStyle = '#b9b4aa'; g.fillRect(x, y + s - py * .2, s, py * .2); };
    const panete = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, s, s); puntos(g, s, s, 0, [], 1, 1, 0); for (let i = 0; i < 700; i++) { g.globalAlpha = .15; g.fillStyle = elige(['#000', '#fff']); g.fillRect(x + az() * s, y + az() * s, 1.5, 1.5); } g.globalAlpha = 1; const gr = g.createLinearGradient(0, y + s * .7, 0, y + s); gr.addColorStop(0, 'rgba(60,50,40,0)'); gr.addColorStop(1, 'rgba(60,50,40,.18)'); g.fillStyle = gr; g.fillRect(x, y, s, s); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, y + s - py * .14, s, py * .14); };
    const ventana = (x, y, u0, u1, v0, v1, marcoC, reja, dintel) => { const X0 = x + u0 * px, X1 = x + u1 * px, Y0 = y + s - v1 * py, Y1 = y + s - v0 * py;
      if (dintel) { g.fillStyle = '#9c5236'; g.fillRect(X0 - 6, Y0 - 16, X1 - X0 + 12, 14); }
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X0 - 3, Y0 - 3, X1 - X0 + 6, Y1 - Y0 + 6);
      const gr = g.createLinearGradient(X0, Y0, X1, Y1); gr.addColorStop(0, '#9fb9c9'); gr.addColorStop(.45, '#3e5361'); gr.addColorStop(1, '#22313b'); g.fillStyle = gr; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      if (az() < .6) { g.fillStyle = elige(['rgba(225,215,190,.7)', 'rgba(200,170,180,.6)', 'rgba(240,240,235,.6)']); g.fillRect(X0, Y0, (X1 - X0) * .3, Y1 - Y0); g.fillRect(X1 - (X1 - X0) * .3, Y0, (X1 - X0) * .3, Y1 - Y0); }
      g.strokeStyle = marcoC; g.lineWidth = 5; g.strokeRect(X0, Y0, X1 - X0, Y1 - Y0); g.lineWidth = 3; g.beginPath(); g.moveTo((X0 + X1) / 2, Y0); g.lineTo((X0 + X1) / 2, Y1); g.stroke();
      if (reja) { g.strokeStyle = 'rgba(30,30,30,.9)'; g.lineWidth = 2; for (let k = X0 + 8; k < X1; k += 11) { g.beginPath(); g.moveTo(k, Y0); g.lineTo(k, Y1); g.stroke(); } }
      g.fillStyle = '#d8d2c6'; g.fillRect(X0 - 7, Y1, X1 - X0 + 14, 7); };
    const puerta = (x, y, c) => { const X0 = x + 1.0 * px, X1 = x + 2.0 * px, Y0 = y + s - 2.2 * py; g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(X0 - 3, Y0 - 3, X1 - X0 + 6, y + s - Y0); g.fillStyle = c; g.fillRect(X0, Y0, X1 - X0, y + s - Y0 - 2); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(X0 + 8, Y0 + 10, X1 - X0 - 16, 70); g.fillRect(X0 + 8, Y0 + 100, X1 - X0 - 16, 70); };
    const cel = [];
    const C = ['#efe3c8', '#cfe0cf', '#efc7ae', '#c9dbe6', '#e8cf8f', '#f1efea'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) cel.push([i * s, j * s]);
    const [a0, a1, a2, a3, b0, b1, b2, b3, c0, c1, c2, c3, d0, d1, d2, d3] = cel;
    ladrillo(...a0); ventana(...a0, .8, 2.2, .95, 2.15, '#e8e6e0', false, true);
    ladrillo(...a1); ventana(...a1, .75, 2.25, .95, 2.15, '#4a3a2c', true, true);
    ladrillo(...a2); ventana(...a2, .9, 2.1, .05, 2.2, '#4a3a2c', false, true); g.fillStyle = '#2a2a2a'; for (let k = 0; k < 14; k++) g.fillRect(a2[0] + .6 * px + k * 9, a2[1] + s - 1.05 * py, 2, .95 * py); g.fillRect(a2[0] + .6 * px, a2[1] + s - 1.08 * py, 1.8 * px, 4);
    ladrillo(...a3); ventana(...a3, .45, 1.25, 1.0, 2.1, '#e8e6e0', false, true); ventana(...a3, 1.75, 2.55, 1.4, 2.1, '#e8e6e0', false, true);
    [b0, b1, b2, b3, c0, c1].forEach((p, k) => { panete(...p, C[k]); ventana(...p, .8, 2.2, .95, 2.15, k % 2 ? '#2e3a2e' : '#f4f2ee', k === 2 || k === 5, false); });
    ladrillo(...c2); puerta(...c2, '#5b3a26'); ventana(...c2, 2.25, 2.85, 1.2, 2.1, '#4a3a2c', true, true);
    panete(...c3, '#e6e2da'); puerta(...c3, '#2e5a3a'); ventana(...c3, 2.2, 2.85, 1.1, 2.1, '#f4f2ee', true, false);
    ladrillo(...d0); { const [x, y] = d0; g.fillStyle = '#2a2a2a'; g.fillRect(x + .2 * px, y + s - 2.5 * py, 2.6 * px, 2.5 * py); for (let k = 0; k < 2.4 * py; k += 6) { g.fillStyle = `rgb(${150 + (k % 12 ? 20 : 0)},${152 + (k % 12 ? 20 : 0)},${156 + (k % 12 ? 20 : 0)})`; g.fillRect(x + .25 * px, y + s - 2.45 * py + k, 2.5 * px, 5); } }
    panete(...d1, '#f1efea'); { const [x, y] = d1; g.fillStyle = elige(['#c8302a', '#2f6a9a', '#3f7a2a']); g.fillRect(x, y + s - 2.75 * py, s, .32 * py); g.fillStyle = '#fff'; g.font = '700 22px sans-serif'; g.fillText(elige(['TIENDA', 'PANADERÍA', 'DROGUERÍA', 'MISCELÁNEA']), x + 20, y + s - 2.5 * py); const gr = g.createLinearGradient(x, 0, x + s, 0); gr.addColorStop(0, '#7f9fb0'); gr.addColorStop(1, '#3a4e5a'); g.fillStyle = gr; g.fillRect(x + .15 * px, y + s - 2.3 * py, 2.7 * px, 2.25 * py); g.fillStyle = 'rgba(255,230,180,.35)'; g.fillRect(x + .3 * px, y + s - 1.2 * py, 2.4 * px, .9 * py); }
    panete(...d2, '#efe3c8'); { const [x, y] = d2; for (let k = 0; k < 2.3 * py; k += 8) { g.fillStyle = k % 16 ? '#b9bcc0' : '#9da0a5'; g.fillRect(x + .3 * px, y + s - 2.35 * py + k, 2.4 * px, 8); } }
    ladrillo(...d3); { const [x, y] = d3; g.fillStyle = '#3a3a3a'; g.fillRect(x + 1.3 * px, y + s - 2.2 * py, .4 * px, .25 * py); }
  }, { m: 1, rep: false }),
  tactil: () => lienzo('tactilB', 128, 128, (g, w, h) => {          // loseta táctil de 30 cm: ocre gastado por el paso, barras guía
    g.fillStyle = '#a99a72'; g.fillRect(0, 0, w, h); puntos(g, w, h, 1800, ['#9a8b64', '#b8aa82', '#8a7d5e'], .6, 1.6, .5);
    for (let i = 0; i < 4; i++) { const x = i * 32 + 9; g.fillStyle = 'rgba(70,62,44,.35)'; g.fillRect(x + 2, 6, 14, 118); g.fillStyle = '#b7a77c'; g.fillRect(x, 4, 14, 118); g.fillStyle = 'rgba(255,250,230,.22)'; g.fillRect(x, 4, 3, 118); }
    g.fillStyle = 'rgba(60,56,48,.5)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); nube(g, w, h, 6, '70,66,58', 10, 40, .25);
  }, { m: .3 }),
  grafiti: () => lienzo('grafiti', 1024, 1024, (g, w, h) => {      // 4 tiras de grafiti de barrio (letras de aerosol con borde y chorreado), fondo transparente
    g.clearRect(0, 0, w, h); const fr = h / 4;
    const tags = [['BRK', '#3a72b8', '#f2f0e8'], ['K-ZOE', '#c8402e', '#1a1a1a'], ['SUBA 23', '#2f8a4a', '#f4e04a'], ['NIKO', '#7a3a9a', '#e8e8e8']];
    tags.forEach(([t, c1, c2], i) => { const y = i * fr + fr * .72; g.save(); g.translate(w * .05, y); g.rotate(en(-.06, .04));
      g.font = `900 ${fr * .62}px "Arial Black", Impact, sans-serif`; g.lineJoin = 'round';
      g.lineWidth = fr * .09; g.strokeStyle = c2; g.strokeText(t, 0, 0); g.fillStyle = c1; g.fillText(t, 0, 0);
      g.lineWidth = fr * .02; g.strokeStyle = 'rgba(15,15,15,.9)'; g.strokeText(t, 0, 0);
      const tw = g.measureText(t).width; for (let k = 0; k < 12; k++) { const x = en(0, tw); g.fillStyle = c1; g.globalAlpha = .55; g.fillRect(x, en(-4, 6), 2.5, en(10, fr * .25)); } g.globalAlpha = 1; g.restore(); });
    // desteñido y descascarado
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(0,0,0,${en(.2, .7)})`; g.fillRect(az() * w, az() * h, en(1, 6), en(1, 4)); } g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  }, { m: 1, rep: false }),
  gradAO: () => lienzo('gradAO', 8, 128, (g, w, h) => { for (let y = 0; y < h; y++) { const v = 1 - y / (h - 1), a = Math.pow(1 - v, 2.2); const c = a * 255 | 0; g.fillStyle = `rgb(${c},${c},${c})`; g.fillRect(0, y, w, 1); } }, { rep: false, color: false }),
  disco: () => lienzo('discoAO', 128, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, '#fff'); gr.addColorStop(.45, '#bbb'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, { rep: false, color: false }),
};
/* suelo del lote (40 × 30 m, sin repetir), pintado píxel a píxel: tierra con pasto, calvas y huellas con borde roto
   por ruido (no calcomanías), trocha y sendero de ancho variable, humedad al pie de las medianeras y relieve.
   Deja en TIERRA cuánto hay de tierra en cada punto, para que el pasto se abra justo ahí. */
let TIERRA = null;
const tierraEn = (x, z) => { if (!TIERRA) return 0; const { w, h, d, ppm } = TIERRA; const i = Math.min(w - 1, Math.max(0, ((x - LOTE.x0) * ppm) | 0)), j = Math.min(h - 1, Math.max(0, ((z - LOTE.z0) * ppm) | 0)); return d[j * w + i]; };
const SENDERO = [[[-6.8, 15.2], [-5.5, 10], [1, 6.5], [7, 3.5]], [[7, 3.5], [11, 1.5], [13, -4], [12, -9]]];
const bezP = (P, t) => { const u = 1 - t; return [0, 1].map(i => u * u * u * P[0][i] + 3 * u * u * t * P[1][i] + 3 * u * t * t * P[2][i] + t * t * t * P[3][i]); };
function sueloLote() {
  if (CX.sueloLote) return CX.sueloLote;
  const LW = LOTE.x1 - LOTE.x0, LD = LOTE.z1 - LOTE.z0, w = MOVIL ? 1000 : 1600, ppm = w / LW, h = Math.round(LD * ppm);
  const X = x => (x - LOTE.x0) * ppm, Z = z => (z - LOTE.z0) * ppm, R = r => r * ppm;
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); return g; };
  // máscaras borrosas (el ruido les rompe el borde después)
  const mc = mk(), mr = mk(), ms = mk();
  const blob = (g, cx, cy, r, asp, rot, f1, f2) => { g.beginPath(); const n = 48; for (let i = 0; i <= n; i++) { const t = i / n * 6.283, rr = r * (.75 + .17 * Math.sin(t * f1 + cx) * Math.cos(t * f2 + cy) + .08 * Math.sin(t * 7 + cy)); const ex = Math.cos(t) * rr, ey = Math.sin(t) * rr * asp; g.lineTo(cx + ex * Math.cos(rot) - ey * Math.sin(rot), cy + ex * Math.sin(rot) + ey * Math.cos(rot)); } g.fill(); };
  mc.fillStyle = '#fff';
  for (const [x, z, r] of CALVAS) { const cx = X(x), cy = Z(z), rr = R(r), asp = en(.55, .95), rot = az() * 3.14;
    mc.filter = `blur(${R(r * .3).toFixed(1)}px)`; blob(mc, cx, cy, rr, asp, rot, 2 + ((az() * 4) | 0), 1 + ((az() * 3) | 0));
    for (let q = 0; q < 3; q++) { const a = az() * 6.283, dd = rr * en(.6, 1.1); blob(mc, cx + Math.cos(a) * dd, cy + Math.sin(a) * dd, rr * en(.25, .5), en(.6, 1), az() * 3, 3, 2); } }
  mc.filter = 'none';
  // trocha del portón: dos rodadas de ancho variable
  const pc = (PORTON.x0 + PORTON.x1) / 2; mr.fillStyle = '#fff'; mr.filter = `blur(${R(.12).toFixed(1)}px)`;
  for (const dx of [-1.05, 1.05]) for (let z = 15.2; z > -1.5; z -= .08) { const x = pc + dx - (15 - z) * .08 + Math.sin(z * .7) * .12, r = R(.26 + .08 * Math.sin(z * 1.7 + dx) + (z < 1 ? (z + 1.5) * -.06 : 0)); if (r > 1) { mr.beginPath(); mr.arc(X(x), Z(z), r, 0, 6.283); mr.fill(); } }
  mr.filter = 'none';
  // sendero de la gente: ancho que cambia, a veces casi desaparece
  ms.fillStyle = '#fff'; ms.filter = `blur(${R(.1).toFixed(1)}px)`;
  for (const P of SENDERO) for (let t = 0; t <= 1; t += .004) { const [x, z] = bezP(P, t), r = R(.2 + .14 * Math.sin(t * 19 + P[0][0]) * Math.sin(t * 7.3) + .06); if (r > .5) { ms.beginPath(); ms.arc(X(x), Z(z), r, 0, 6.283); ms.fill(); } }
  ms.filter = 'none';
  const dC = mc.getImageData(0, 0, w, h).data, dR = mr.getImageData(0, 0, w, h).data, dS = ms.getImageData(0, 0, w, h).data;
  const nz = ruidoJS(), g = mk(), img = g.createImageData(w, h), o = img.data, H = new Float32Array(w * h), TD = new Float32Array(w * h);
  const VERDE = [70, 82, 42], PAJA = [120, 110, 66], OSC = [56, 66, 36], T1 = [132, 114, 84], T2 = [98, 84, 60], TH = [80, 70, 52];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, wx = x / ppm, wz = y / ppm;
    const n1 = nz(wx * .16, wz * .16, 3), n2 = nz(wx * .8 + 50, wz * .8, 3), n3 = nz(wx * 4 + 100, wz * 4, 2), rnd = az();
    const tC = sst(.32, .62, dC[k * 4] / 255 + (n2 - .5) * .9 + (n3 - .5) * .4);
    const tR = sst(.34, .66, dR[k * 4] / 255 + (n2 - .5) * .7 + (n3 - .5) * .45) * .92;
    const tS = sst(.36, .7, dS[k * 4] / 255 + (n2 - .5) * 1.0 + (n3 - .5) * .5) * .8;
    const e = Math.max(tC, tR, tS), borde = e * (1 - e) * 4;
    const seco = sst(.45, .72, n1), dW = Math.min(wx, LW - wx, wz) + (n3 - .5) * .7, hum = 1 - sst(0, 1.8, dW);
    let c = mezcla(VERDE, PAJA, seco); c = mezcla(c, OSC, hum * .6); c = c.map(v => v * (.84 + .3 * n3));
    let t = mezcla(T1, T2, Math.min(1, Math.max(0, n2 * 1.4 - .2))); t = mezcla(t, TH, hum * .7); t = t.map(v => v * (.9 + .2 * n3));
    c = mezcla(c, t, e); const f = (1 - .12 * borde) * (1 - .3 * hum) * (.93 + .14 * rnd);
    o[k * 4] = Math.min(255, c[0] * f); o[k * 4 + 1] = Math.min(255, c[1] * f); o[k * 4 + 2] = Math.min(255, c[2] * f); o[k * 4 + 3] = 255;
    H[k] = (1 - e) * .5 - tR * .25 + n3 * .35 + rnd * .1; TD[k] = e;
  }
  g.putImageData(img, 0, 0);
  // piedritas en la tierra y escombro menudo (lo que deja un lote baldío)
  for (let i = 0, n = 2600 * (w / 1600) ** 2; i < n; i++) { const x = az() * w, y = az() * h; if (TD[((y | 0) * w + (x | 0))] < .45 && az() < .85) continue; const s = en(1.2, 3.4);
    g.fillStyle = elige(['#8f8676', '#a39a88', '#6e6658', '#7a5644', '#b4ad9c']); g.globalAlpha = en(.5, .9); g.beginPath(); g.ellipse(x, y, s, s * en(.6, 1), az() * 3, 0, 6.283); g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + s * .4, y + s * .5, s, s * .6, 0, 0, 6.283); g.fill(); }
  for (let k = 0; k < 110; k++) { const x = az() * w, y = az() * h, s = en(2, 6); g.fillStyle = elige(['#7a5644', '#8a8880', '#a9a498', '#5e5446', '#b8b2a4']); g.globalAlpha = en(.4, .7); g.save(); g.translate(x, y); g.rotate(az() * 3); g.fillRect(-s / 2, -s / 4, s, s / 2); g.restore(); }
  g.globalAlpha = 1;
  const map = new THREE.CanvasTexture(g.canvas); map.anisotropy = ANISO; map.colorSpace = THREE.SRGBColorSpace;
  TIERRA = { w, h, d: TD, ppm };
  return (CX.sueloLote = { map, normal: lienzoNormales(H, w, h, 2.2, false) });
}
/* celdas del atlas de fachadas: [col, fila] */
const FA = { ladV: [[0, 0], [1, 0], [3, 0]], ladBalcon: [2, 0], pan: [[0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2]], ladPuerta: [2, 2], panPuerta: [3, 2], persiana: [0, 3], local: [1, 3], garaje: [2, 3], ciego: [3, 3] };
const PAN_C = ['#efe3c8', '#cfe0cf', '#efc7ae', '#c9dbe6', '#e8cf8f', '#f1efea'];

/* ---------- materiales del barrio (con color por vértice: sombra de contacto y variación) ---------- */
const MT = {};
let VIENTO = { value: 0 };
/* variación a gran escala en el espacio del mundo (rompe la repetición de las texturas): dos tintes mezclados
   por ruido suave, chorreaduras verticales en los muros y un sesgo de mipmap que quita el moiré del ladrillo lejano */
const RUIDO_GLSL = `varying vec3 vMW;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ return vn(p) * .55 + vn(p * 2.13 + 7.1) * .3 + vn(p * 4.7 + 3.3) * .15; }\n`;
const v3 = c => `vec3(${c.map(v => v.toFixed(3)).join(',')})`;
function variado(props, { esc = .08, tA = [1, 1, 1], tB = [1, 1, 1], mugre = 0, sesgo = 0, pie = 0, clave }) {
  const m = new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0, vertexColors: true, ...props });
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vMW;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      vMW = (modelMatrix * wq).xyz;`);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + RUIDO_GLSL);
    if (sesgo) f = f.replace('#include <map_fragment>', `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D(map, vMapUv, ${sesgo.toFixed(2)});
        diffuseColor *= sampledDiffuseColor;
      #endif`);
    f = f.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = vMW.xz * ${esc.toFixed(4)} + vec2(vMW.y * ${(esc * .35).toFixed(4)});
        float fv = smoothstep(.2, .8, fbm(q));
        diffuseColor.rgb *= mix(${v3(tA)}, ${v3(tB)}, fv);
        ${mugre ? `float ch = vn(vec2((vMW.x + vMW.z) * 1.7, vMW.y * .18)) * vn(vec2((vMW.x - vMW.z) * .9 + 3., 1.));
        diffuseColor.rgb *= 1. - ${mugre.toFixed(3)} * smoothstep(.25, .6, ch);` : ''}
        ${pie ? `diffuseColor.rgb *= 1. - ${pie.toFixed(3)} * (1. - smoothstep(0., 1.4, vMW.y)) * (.6 + .4 * vn(vec2((vMW.x + vMW.z) * 2.3, 0.)));` : ''} }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'variado-' + clave;
  return m;
}
function M(k, props, { sombra = true, m = null, v = null } = {}) { MT[k] = { m: props.isMaterial ? props : v ? variado(props, { clave: k, ...v }) : mat({ vertexColors: true, ...props }), sombra, metros: m }; }
function materiales() {
  if (MT.asfalto) return;
  M('asfalto', { map: TX.asfalto(), roughness: .93 }, { sombra: false, v: { esc: .045, tA: [.86, .87, .88], tB: [1.1, 1.08, 1.04] } });
  M('desgaste', { map: T.desgaste(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, roughness: .9 }, { sombra: false });
  M('pinturaVia', { alphaMap: T.pintura(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, roughness: .7 }, { sombra: false, m: 2 });
  M('loseta', { map: TX.loseta(), roughness: .88 }, { v: { esc: .11, tA: [.86, .85, .83], tB: [1.04, 1.03, 1.0] } });
  M('concreto', { map: TX.concreto(), roughness: .9 }, { v: { esc: .09, tA: [.84, .83, .8], tB: [1.04, 1.03, 1.0], mugre: .12 } });
  M('pasto', { map: T.cesped(), roughness: .97 }, { sombra: false, v: { esc: .035, tA: [.86, .88, .8], tB: [1.06, 1.02, .92], mugre: .1 } });
  M('tactil', { map: T.tactil(), roughness: .85 }, { sombra: false, v: { esc: .2, tA: [.86, .85, .84], tB: [1.04, 1.03, 1.0] } });
  M('tierra', { map: TX.tierra(), roughness: 1 }, { sombra: false, v: { esc: .3, tA: [.8, .78, .76], tB: [1.05, 1.03, 1] } });
  M('ladrillo', { map: T.ladrillo().map, normalMap: T.ladrillo().normal, normalScale: new THREE.Vector2(.9, .9), roughness: .9 }, { v: { esc: .06, tA: [.9, .86, .84], tB: [1.04, 1.03, 1.04], mugre: .2, sesgo: .6, pie: .2 } });
  M('panete', { map: TX.panete(), roughness: .92 }, { v: { esc: .07, tA: [.9, .89, .87], tB: [1.02, 1.02, 1.01], mugre: .2, pie: .22 } });
  M('culata', { map: T.culata().map, normalMap: T.culata().normal, normalScale: new THREE.Vector2(.8, .8), roughness: .95 }, { v: { esc: .05, tA: [.86, .84, .82], tB: [1.06, 1.03, 1.0], mugre: .26, sesgo: .6, pie: .26 } });
  M('dintel', { map: T.dintel(), roughness: .9 });
  M('remate', { map: TX.concreto(), roughness: .85 });
  M('cubierta', { map: T.cubierta(), roughness: .95 }, { sombra: false, v: { esc: .12, tA: [.78, .78, .77], tB: [1.06, 1.04, 1.0], mugre: .15 } });
  M('teja', { map: T.teja().map, normalMap: T.teja().normal, roughness: .78 }, { v: { esc: .12, tA: [.8, .8, .8], tB: [1.06, 1.02, .98], mugre: .16, sesgo: .4 } });
  M('vidrio', { map: T.ventanas(), roughness: .06, metalness: .35, envMapIntensity: 1.5 }, { sombra: false });
  M('marco', { roughness: .45, metalness: .35 });
  M('hierro', { roughness: .5, metalness: .55 });
  M('pintura', { roughness: .55 });
  M('puerta', { map: T.puerta(), roughness: .5, metalness: .3 });
  M('persiana', { map: T.persiana(), roughness: .55, metalness: .5 });
  M('toldo', { map: T.toldo(), roughness: .85, side: THREE.DoubleSide });
  M('fachadas', { map: T.fachadas(), roughness: .85 }, { v: { esc: .05, tA: [.88, .86, .85], tB: [1.04, 1.03, 1.02], mugre: .22, sesgo: .4, pie: .2 } });
  M('madera', { map: TX.madera(), roughness: .75 });
  M('corteza', { map: T.corteza(), roughness: .95 });
  M('cable', { color: 0x161616, roughness: .55 }, { sombra: false });     // sin sombra: los cables no rayan la calzada
  M('tanque', { roughness: .42, metalness: .1 });
  M('cancha', { map: T.cancha(), roughness: .8 }, { sombra: false });
  M('caucho', { roughness: .95 }, { sombra: false });
  M('mural', { map: T.mural(), transparent: true, depthWrite: false, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, { sombra: false });
  M('grafiti', { map: T.grafiti(), transparent: true, depthWrite: false, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, { sombra: false });
  M('mallaVelo', { color: 0x9aa0a6, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide, roughness: .6, metalness: .4 }, { sombra: false });
  M('malla', { map: TX.malla(), transparent: true, alphaTest: .45, side: THREE.DoubleSide, roughness: .6, metalness: .5 });
  // sombra de contacto horneada: tiras al pie de los muros y discos bajo las copas (oclusión ambiental)
  M('aoSuelo', new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: T.gradAO(), transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), { sombra: false });
  M('aoDisco', new THREE.MeshBasicMaterial({ color: 0x0a0d06, alphaMap: T.disco(), transparent: true, opacity: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), { sombra: false });
  M('led', { color: 0xfffbe8, emissive: 0xfff3d0, emissiveIntensity: .35, roughness: .3 }, { sombra: false });
  // hojas: tarjetas con transparencia, normales de copa (luz suave), viento en el sombreador y sin oscurecer el revés
  const hojas = new THREE.MeshStandardMaterial({ map: texHojas(), alphaTest: .42, alphaToCoverage: !MOVIL, side: THREE.DoubleSide, vertexColors: true, roughness: .82, metalness: 0 });
  hojas.customProgramCacheKey = () => 'hojas-' + (MOVIL ? 'm' : 'a2c');
  hojas.onBeforeCompile = s => {
    s.uniforms.uT = VIENTO;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float hh = clamp((position.y - 1.2) / 7.0, 0.0, 1.0);
      float ph = position.x * .37 + position.z * .29;
      transformed.x += (sin(uT * 1.6 + ph) * .045 + sin(uT * 4.7 + position.y * 2.3 + position.x * 1.7) * .012) * hh;
      transformed.z += (cos(uT * 1.25 + ph * 1.3) * .035 + cos(uT * 5.3 + position.y * 1.9) * .01) * hh;
      transformed.y += sin(uT * 3.1 + ph * 2.0) * .012 * hh;`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(.05, .07, .03);')
      // borde de hoja nítido y suave: la transparencia se afila al ancho de un píxel (sin el punteado de la cobertura)
      // y se compensa la pérdida de cobertura en los mipmaps lejanos (la copa no se deshace al alejarse)
      .replace('#include <alphatest_fragment>', MOVIL ? `if (diffuseColor.a < alphaTest) discard;` : `{
        vec2 ts = vec2(textureSize(map, 0)), ddx = dFdx(vMapUv * ts), ddy = dFdy(vMapUv * ts);
        float lod = max(0., .5 * log2(max(dot(ddx, ddx), dot(ddy, ddy))));
        float a = diffuseColor.a * (1. + lod * .18);
        a = clamp((a - alphaTest) / max(fwidth(a), 1e-4) + .5, 0., 1.);
        if (a < .01) discard;
        diffuseColor.a = a; }`);
  };
  M('hojas', hojas);
  // pasto por matas: hojas dobladas, color de la base a la punta, normales hacia arriba
  const pasto = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 });
  pasto.onBeforeCompile = s => {
    s.uniforms.uT = VIENTO;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = vec3(0.);
      #endif
      float hb = max(position.y, 0.) * max(position.y, 0.);
      transformed.x += sin(uT * 1.9 + ip.x * .5 + ip.z * .3) * .12 * hb;
      transformed.z += cos(uT * 1.5 + ip.z * .45) * .08 * hb;`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  M('pastoMata', pasto);
}
const metrosDe = k => MT[k].metros || (MT[k].m.map && MT[k].m.map.userData.metros) || (MT[k].m.alphaMap && MT[k].m.alphaMap.userData.metros) || 1;

/* ---------- acumulador: junta todo lo estático por material ---------- */
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();
class Acum {
  constructor() { this.b = new Map(); }
  buf(k) { let b = this.b.get(k); if (!b) { if (!MT[k]) throw new Error('Material desconocido ' + k); b = { p: [], n: [], u: [], c: [] }; this.b.set(k, b); } return b; }
  /* cuadrilátero P[4] (en orden alrededor); n: normal deseada (opcional); col: un color o cuatro */
  quad(k, P, uv, col = BL, n = null) {
    const b = this.buf(k);
    _a.set(P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]); _b.set(P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]); _n.crossVectors(_a, _b).normalize();
    let ord = [0, 1, 2, 0, 2, 3];
    if (n && _n.x * n[0] + _n.y * n[1] + _n.z * n[2] < 0) ord = [0, 2, 1, 0, 3, 2];
    const nn = n || [_n.x, _n.y, _n.z], muchos = Array.isArray(col[0]);
    for (const i of ord) { b.p.push(P[i][0], P[i][1], P[i][2]); b.n.push(nn[0], nn[1], nn[2]); b.u.push(uv[i][0], uv[i][1]); const c = muchos ? col[i] : col; b.c.push(c[0], c[1], c[2]); }
  }
  /* cualquier geometría de three, ya movida con una matriz */
  geo(k, g, m4 = null, col = BL) {
    const gg = g.index ? g.toNonIndexed() : g.clone(); if (m4) gg.applyMatrix4(m4);
    const p = gg.attributes.position, n = gg.attributes.normal, u = gg.attributes.uv, c = gg.attributes.color, b = this.buf(k);
    for (let i = 0; i < p.count; i++) { b.p.push(p.getX(i), p.getY(i), p.getZ(i)); b.n.push(n.getX(i), n.getY(i), n.getZ(i)); b.u.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      if (c) b.c.push(c.getX(i) * col[0], c.getY(i) * col[1], c.getZ(i) * col[2]); else b.c.push(col[0], col[1], col[2]); }
    gg.dispose();
  }
  /* caja alineada con los ejes, con coordenadas de textura en metros; ao: oscurece el pie de los muros */
  caja(k, x0, x1, y0, y1, z0, z1, op = {}) {
    if (x1 < x0) [x0, x1] = [x1, x0]; if (z1 < z0) [z0, z1] = [z1, z0];
    if (op.ao && y0 < 1.2 && y1 > 1.25) { this.caja(k, x0, x1, y0, 1.2, z0, z1, { ...op, sin: (op.sin || '') + 'py' }); this.caja(k, x0, x1, 1.2, y1, z0, z1, { ...op, ao: false, sin: (op.sin || '') + 'ny' }); return; }
    const sin = op.sin || '', col = op.col || BL, kf = op.kf || {}, ou = op.ou || 0, ov = op.ov || 0;
    const ao = y => op.ao ? Math.min(1, .58 + .42 * Math.max(0, y) / 1.2) : 1;
    const F = [
      ['px', [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], p => [-p[2], p[1]]],
      ['nx', [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], p => [p[2], p[1]]],
      ['pz', [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], p => [p[0], p[1]]],
      ['nz', [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], p => [-p[0], p[1]]],
      ['py', [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], p => [p[0], -p[2]]],
      ['ny', [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], p => [p[0], p[2]]],
    ];
    for (const [id, P, n, f] of F) {
      if (sin.includes(id) || (id === 'ny' && !op.fondo)) continue;
      const kk = kf[id] || k, m = metrosDe(kk), MU = op.mu || m, MV = op.mv || m;
      const uv = P.map(p => { const [a, b] = f(p); return [(a - ou) / MU, (b - ov) / MV]; });
      const cc = (id === 'py' || id === 'ny') ? mulC(col, ao(id === 'py' ? 9 : y0)) : P.map(p => mulC(col, ao(p[1])));
      this.quad(kk, P, uv, cc, n);
    }
  }
  mallas(nombre = 'barrio') {
    const g = new THREE.Group(); g.name = nombre;
    for (const [k, b] of this.b) {
      if (!b.p.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); geo.computeBoundingSphere();
      const me = new THREE.Mesh(geo, MT[k].m); me.castShadow = MT[k].sombra; me.receiveShadow = true; me.name = nombre + ':' + k;
      if (k === 'cable') me.userData.sinAO = true;
      g.add(me);
    }
    this.b.clear(); return g;
  }
}
/* piezas de three ya ubicadas */
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3(), _e = new THREE.Euler(), ARRIBA = new THREE.Vector3(0, 1, 0);
const en4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => _m4.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
/* matriz que lleva un cilindro de eje Y (alto 1, centrado) a ir de a hasta b */
function entre2(a, b) { _a.subVectors(b, a); const L = _a.length(); _q.setFromUnitVectors(ARRIBA, _a.clone().normalize()); return _m4.compose(_p.addVectors(a, b).multiplyScalar(.5), _q, _s.set(1, L, 1)); }
const GEO = {};
const geoC = (rt, rb, seg = 8, abierto = false) => { const k = `c${rt},${rb},${seg},${abierto}`; return GEO[k] ||= new THREE.CylinderGeometry(rt, rb, 1, seg, 1, abierto); };
function tubo(A, k, a, b, r0, r1 = r0, seg = 8, col = BL) { A.geo(k, geoC(r1, r0, seg), entre2(new THREE.Vector3(...a), new THREE.Vector3(...b)), col); }
/* sombra de contacto: tira oscura al pie de un muro (de a hasta b), que se desvanece hacia afuera (nx, nz) */
function aoTira(A, ax, az_, bx, bz, nx, nz, ancho = .8, y = .004) { A.quad('aoSuelo', [[ax, y, az_], [bx, y, bz], [bx + nx * ancho, y, bz + nz * ancho], [ax + nx * ancho, y, az_ + nz * ancho]], [[0, 0], [1, 0], [1, 1], [0, 1]], BL, [0, 1, 0]); }
function aoCaja(A, x0, x1, z0, z1, ancho = .8, y = .004) { aoTira(A, x0, z1, x1, z1, 0, 1, ancho, y); aoTira(A, x1, z0, x0, z0, 0, -1, ancho, y); aoTira(A, x1, z1, x1, z0, 1, 0, ancho, y); aoTira(A, x0, z0, x0, z1, -1, 0, ancho, y); }

/* ---------- vegetación ---------- */
const ESPECIE = {
  urapan:    { celda: 'urapan', tinte: [1, 1, 1], fuste: .42, fy: .82, ramas: 6, rc: .5, hoja: 1.0 },
  jazmin:    { celda: 'jazmin', tinte: [1, 1, 1], fuste: .3, fy: .9, ramas: 5, rc: .55, hoja: .85 },
  eucalipto: { celda: 'eucalipto', tinte: [1, 1, 1], fuste: .5, fy: 1.5, ramas: 5, rc: .45, hoja: 1.15 },
  guayacan:  { celda: 'guayacan', tinte: [1, 1, 1], fuste: .45, fy: .66, ramas: 6, rc: .5, hoja: 1.0 },
  chicala:   { celda: 'ocobo', tinte: [1, 1, 1], fuste: .4, fy: .8, ramas: 6, rc: .5, hoja: .95 },
  cipres:    { celda: 'cipres', tinte: [1, 1, 1], fuste: .12, fy: 2.4, ramas: 0, rc: .5, hoja: .8 },
};
const CARGA = MOVIL ? .5 : 1;
/* árbol: tronco y ramas (corteza), copa de racimos de hojas en varios volúmenes, normales de copa y sombra interior */
function sembrar(A, x, z, { alto = 7, copa = 3, tipo = 'urapan', densidad = 1 } = {}) {
  const E = ESPECIE[tipo] || ESPECIE.urapan, tinte = E.tinte.map(v => v * en(.9, 1.08)), h0 = alto * E.fuste, r0 = .09 + alto * .025;
  const lean = [en(-.25, .25), en(-.25, .25)], top = new THREE.Vector3(x + lean[0], h0, z + lean[1]);
  const cort = c => mulC(BL, c);
  // raíz, fuste y ramas
  A.geo('corteza', geoC(r0 * 1.0, r0 * 1.9, 9), en4(x, .22, z, 0, 1, .44, 1), cort(.7));
  A.geo('corteza', geoC(r0 * .82, r0, 9), entre2(new THREE.Vector3(x, .2, z), top), cort(.9));
  const fy = E.fy, C = new THREE.Vector3(top.x, h0 + copa * fy * .72, top.z), centros = [];
  if (tipo === 'cipres') {
    A.geo('corteza', geoC(r0 * .3, r0 * .8, 7), entre2(top, new THREE.Vector3(top.x, alto * .92, top.z)), cort(.8));
    const n = 6; for (let i = 0; i < n; i++) { const t = i / (n - 1), y = h0 + (alto - h0) * (.12 + t * .8); centros.push([new THREE.Vector3(top.x + en(-.15, .15), y, top.z + en(-.15, .15)), copa * (1 - t * .78) * .62]); }
    C.set(top.x, h0 + (alto - h0) * .45, top.z);
  } else {
    for (let i = 0; i < E.ramas; i++) {
      const th = i / E.ramas * 6.283 + en(-.4, .4), el = en(.45, 1.05), L = copa * en(.55, .82);
      const s = new THREE.Vector3(top.x, h0 - en(0, h0 * .18), top.z), d = new THREE.Vector3(Math.cos(th) * Math.cos(el), Math.sin(el) * fy, Math.sin(th) * Math.cos(el)).normalize();
      const f = s.clone().addScaledVector(d, L);
      A.geo('corteza', geoC(r0 * .2, r0 * .55, 6), entre2(s, f), cort(.85));
      const m = s.clone().lerp(f, .55), d2 = new THREE.Vector3(Math.cos(th + .9), .7, Math.sin(th + .9)).normalize(), f2 = m.clone().addScaledVector(d2, L * .45);
      A.geo('corteza', geoC(r0 * .1, r0 * .28, 5), entre2(m, f2), cort(.85));
      centros.push([f, copa * E.rc * en(.72, 1.15)], [f2, copa * E.rc * en(.5, .8)]);
    }
    centros.push([new THREE.Vector3(top.x, h0 + copa * fy * 1.15, top.z), copa * E.rc * 1.05], [C.clone(), copa * E.rc * .9]);
  }
  // radio efectivo de la copa (para la sombra interior)
  let R = 0; for (const [c, r] of centros) R = Math.max(R, c.clone().sub(C).multiply(new THREE.Vector3(1, 1 / fy, 1)).length() + r);
  const UH = uvHoja(E.celda), uvC = UH.centro;
  const nv = (p) => { const v = new THREE.Vector3((p.x - C.x), (p.y - C.y) / (fy * fy), (p.z - C.z)).normalize(); v.y += .32; return v.normalize(); };
  const colorEn = (p, var1) => { const dd = Math.min(1.15, new THREE.Vector3(p.x - C.x, (p.y - C.y) / fy, p.z - C.z).length() / R); const alto01 = Math.min(1, Math.max(0, (p.y - C.y) / (R * fy) * .5 + .5));
    const k = (.42 + .62 * dd * dd) * (.8 + .28 * alto01) * var1; return [tinte[0] * k, tinte[1] * k, tinte[2] * k]; };
  const b = A.buf('hojas'), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), pc = new THREE.Vector3();
  for (const [cc, rc] of centros) {
    // relleno oscuro (que no se vea a través de la copa)
    const ico = new THREE.IcosahedronGeometry(rc * .66, densidad < 1 || MOVIL ? 0 : 1).toNonIndexed(), ip = ico.attributes.position;
    for (let i = 0; i < ip.count; i++) { pc.set(ip.getX(i) + cc.x, ip.getY(i) * Math.min(fy, 1.2) + cc.y, ip.getZ(i) + cc.z); const n = nv(pc), col = mulC(colorEn(pc, 1), .55);
      b.p.push(pc.x, pc.y, pc.z); b.n.push(n.x, n.y, n.z); b.u.push(...uvC); b.c.push(...col); }
    ico.dispose();
    const nc = Math.round((MOVIL ? 19 : 46) * rc * rc * CARGA * densidad + 8);     // muchas tarjetas pequeñas: textura fina, sin lóbulos grandes
    for (let i = 0; i < nc; i++) {
      const r = rc * (.38 + .62 * Math.cbrt(az())); e1.set(en(-1, 1), en(-1, 1), en(-1, 1)).normalize(); pc.copy(cc).addScaledVector(e1, r); pc.y = cc.y + (pc.y - cc.y) * Math.min(fy, 1.25);
      const sz = E.hoja * en(.8, 1.15) * Math.max(.4, Math.min(1.05, rc * .55)) * (MOVIL ? 1.4 : 1), var1 = en(.85, 1.12);
      e1.set(en(-1, 1), en(-.4, .4), en(-1, 1)).normalize(); e2.set(en(-1, 1), en(-1, 1), en(-1, 1)).cross(e1).normalize();
      const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, bb]) => pc.clone().addScaledVector(e1, a * sz / 2).addScaledVector(e2, bb * sz / 2));
      const rot = (az() * 4) | 0, U = [[0, 0], [1, 0], [1, 1], [0, 1]].map((_, q) => [[0, 0], [1, 0], [1, 1], [0, 1]][(q + rot) % 4]).map(([a, bb]) => UH.esq(a, bb));
      for (const q of [0, 1, 2, 0, 2, 3]) { const p = P[q], n = nv(p), col = colorEn(p, var1); b.p.push(p.x, p.y, p.z); b.n.push(n.x, n.y, n.z); b.u.push(...U[q]); b.c.push(...col); }
    }
  }
  // sombra de contacto de la copa en el suelo (suave, más ancha que la copa)
  { const r = copa * (tipo === 'cipres' ? .8 : 1.2), cx = top.x * .6 + x * .4, cz = top.z * .6 + z * .4, y = .013; A.quad('aoDisco', [[cx - r, y, cz + r], [cx + r, y, cz + r], [cx + r, y, cz - r], [cx - r, y, cz - r]], [[0, 0], [1, 0], [1, 1], [0, 1]], BL, [0, 1, 0]); }
  ARBOLES.push({ x, z, tipo, alto, copa });
}
/* árbol con huella (los que están donde camina la gente) */
function arbolH(A, x, z, op) { sembrar(A, x, z, op); huella('árbol ' + x.toFixed(1) + ',' + z.toFixed(1), x - .3, x + .3, z - .3, z + .3, { grupo: 'arbol' }); }
/* arbusto o mata: pocas tarjetas cerca del suelo */
function arbusto(A, x, z, r = .6, tipo = 'jazmin', y = 0) {
  const E = ESPECIE[tipo], UH = uvHoja(E.celda), b = A.buf('hojas'), C = new THREE.Vector3(x, y + r * .5, z), pc = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const tinte = E.tinte.map(v => v * en(.85, 1.05)), n = Math.round((14 + 28 * r * r) * CARGA);
  const ico = new THREE.IcosahedronGeometry(r * .7, 1).toNonIndexed(), ip = ico.attributes.position;
  for (let i = 0; i < ip.count; i++) { pc.set(ip.getX(i) + x, Math.max(y, ip.getY(i) * .75 + C.y), ip.getZ(i) + z); const nn = pc.clone().sub(C).normalize(); nn.y += .4; nn.normalize(); b.p.push(pc.x, pc.y, pc.z); b.n.push(nn.x, nn.y, nn.z); b.u.push(...UH.centro); b.c.push(...mulC(tinte, .5)); }
  ico.dispose();
  for (let i = 0; i < n; i++) { e1.set(en(-1, 1), en(-.2, 1), en(-1, 1)).normalize(); pc.copy(C).addScaledVector(e1, r * en(.45, 1)); pc.y = Math.max(y + .1, pc.y);
    const sz = r * en(.7, 1.1); e1.set(en(-1, 1), en(-.3, .3), en(-1, 1)).normalize(); e2.set(en(-1, 1), en(-1, 1), en(-1, 1)).cross(e1).normalize();
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, bb]) => pc.clone().addScaledVector(e1, a * sz / 2).addScaledVector(e2, bb * sz / 2)), U = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, bb]) => UH.esq(a, bb));
    const v = en(.8, 1.1);
    for (const q of [0, 1, 2, 0, 2, 3]) { const p = P[q], nn = p.clone().sub(C).normalize(); nn.y += .45; nn.normalize(); const k = (.55 + .5 * Math.min(1, p.distanceTo(C) / r)) * v; b.p.push(p.x, p.y, p.z); b.n.push(nn.x, nn.y, nn.z); b.u.push(...U[q]); b.c.push(...mulC(tinte, k)); }
  }
}
/* maleza: matojos altos de pasto (unas espigas secas) con alguna hoja ancha al pie */
function maleza(A, r) {
  const n = 3 + ((az() * 4) | 0);
  for (let i = 0; i < n; i++) { const a = az() * 6.283, d = r * Math.sqrt(az()) * .7, hh = en(.55, 1.1), sw = hh * en(.6, .9);
    const seco = az() < .35, col = seco ? [en(.62, .7), en(.58, .64), en(.34, .4)] : [en(.34, .42), en(.46, .54), en(.2, .26)];
    A.geo('pastoMata', geoPasto(9, 3), en4(Math.cos(a) * d, 0, Math.sin(a) * d, az() * 6.283, sw, hh, sw), col); }
  if (az() < .5) arbusto(A, en(-.1, .1), en(-.1, .1), r * .45, 'urapan');
}
/* árbol suelto (por si otra parte lo necesita) */
export function arbol(x, z, op = {}) { materiales(); const A = new Acum(); arbolH(A, x, z, op); const g = A.mallas('árbol'); return g; }
export function mata(x, z, r = .6) { materiales(); const A = new Acum(); arbusto(A, 0, 0, r, 'urapan'); const g = A.mallas('mata'); const m = g.children[0]; m.removeFromParent(); m.position.set(x, 0, z); m.castShadow = true; return m; }

/* mata de pasto: 9 hojas dobladas en 3 tramos, más oscuras en la base */
const GEO_PASTO = {};
function geoPasto(hojas = 7, tramos = 2) {
  const kk = hojas + "-" + tramos; if (GEO_PASTO[kk]) return GEO_PASTO[kk];
  const p = [], n = [], c = [];
  for (let i = 0; i < hojas; i++) {
    const th = i / hojas * 6.283 + en(-.3, .3), ox = Math.cos(th) * en(0, .05), oz = Math.sin(th) * en(0, .05), H = en(.55, 1), w = en(.022, .034), lean = en(.15, .45);
    const dx = Math.cos(th), dz = Math.sin(th), px = -dz, pz = dx, amar = az() < .2;
    const pts = []; for (let s = 0; s <= tramos; s++) { const t = s / tramos; pts.push([ox + dx * lean * t * t * H, H * t, oz + dz * lean * t * t * H, w * (1 - t * .92)]); }
    for (let s = 0; s < tramos; s++) { const [a, b] = [pts[s], pts[s + 1]]; const A0 = [a[0] - px * a[3], a[1], a[2] - pz * a[3]], A1 = [a[0] + px * a[3], a[1], a[2] + pz * a[3]], B0 = [b[0] - px * b[3], b[1], b[2] - pz * b[3]], B1 = [b[0] + px * b[3], b[1], b[2] + pz * b[3]];
      const ca = .22 + .9 * (s / tramos) ** 1.3, cb = .22 + .9 * ((s + 1) / tramos) ** 1.3, t0 = amar ? [1.16, 1.1, .8] : BL;
      for (const [v, k, f] of [[A0, ca, s / tramos], [A1, ca, s / tramos], [B1, cb, (s + 1) / tramos], [A0, ca, s / tramos], [B1, cb, (s + 1) / tramos], [B0, cb, (s + 1) / tramos]]) { p.push(...v); n.push(dx * .55, 1, dz * .55); const t = [1 + (t0[0] - 1) * f, 1 + (t0[1] - 1) * f, 1 + (t0[2] - 1) * f]; c.push(t[0] * k, t[1] * k, t[2] * k); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.attributes.normal.array.forEach((_, i, arr) => { if (i % 3 === 0) { const l = Math.hypot(arr[i], arr[i + 1], arr[i + 2]); arr[i] /= l; arr[i + 1] /= l; arr[i + 2] /= l; } });
  GEO_PASTO[kk] = g; return g;
}
/* matas de pasto (instanciadas) dentro de un rectángulo, evitando zonas; densidad(x,z) entre 0 y 1 */
export function pastoAlto(x0, x1, z0, z1, n, evitar = () => false, color = 0x8a9a52, { alto = .34, densidad = () => 1, sombra = true, hojas = 7, tramos = 2, colorEn = null, altoEn = null } = {}) {
  materiales();
  const m = new THREE.InstancedMesh(geoPasto(hojas, tramos), MT.pastoMata.m, n), d = new THREE.Object3D(), c = new THREE.Color(), base = new THREE.Color(color); let k = 0;
  const hsl = {}; base.getHSL(hsl);
  for (let i = 0; i < n * 6 && k < n; i++) {
    const x = en(x0, x1), z = en(z0, z1); if (evitar(x, z) || az() > densidad(x, z)) continue;
    const ka = altoEn ? altoEn(x, z) : 1;
    d.position.set(x, 0, z); d.rotation.set(en(-.12, .12), en(0, 6.283), en(-.12, .12)); const sh = alto * en(.8, 1.4) * Math.sqrt(ka); d.scale.set(sh, alto * en(.55, 1.5) * ka, sh); d.updateMatrix(); m.setMatrixAt(k, d.matrix);
    if (colorEn) { colorEn(x, z, c); c.getHSL(hsl); }
    c.setHSL(hsl.h + en(-.025, .02), hsl.s * en(.85, 1.1), hsl.l * en(.88, 1.15)); m.setColorAt(k, c); if (!colorEn) base.getHSL(hsl); k++;
  }
  m.count = k; m.castShadow = sombra; m.receiveShadow = true; return m;
}

/* ---------- sistema de una fachada: u a lo largo (izquierda→derecha visto desde afuera), d hacia afuera ---------- */
function marcoF(dir, x0, x1, z0, z1) {
  if (dir === '+z') return { L: x1 - x0, n: [0, 0, 1], p: (u, d) => [x0 + u, z1 + d] };
  if (dir === '-z') return { L: x1 - x0, n: [0, 0, -1], p: (u, d) => [x1 - u, z0 - d] };
  if (dir === '+x') return { L: z1 - z0, n: [1, 0, 0], p: (u, d) => [x1 + d, z1 - u] };
  return { L: z1 - z0, n: [-1, 0, 0], p: (u, d) => [x0 - d, z0 + u] };
}
function cajaF(A, k, F, u0, u1, y0, y1, d0, d1, op) { const [ax, az_] = F.p(u0, d0), [bx, bz] = F.p(u1, d1); A.caja(k, ax, bx, y0, y1, az_, bz, op); }
function quadF(A, k, F, u0, u1, y0, y1, d, uv, col = BL) { const [ax, az_] = F.p(u0, d), [bx, bz] = F.p(u1, d); A.quad(k, [[ax, y0, az_], [bx, y0, bz], [bx, y1, bz], [ax, y1, az_]], uv, col, F.n); }
const celdaG = () => { const j = (az() * 4) | 0, v0 = 1 - (j + 1) / 4, v1 = 1 - j / 4; return [[0, v0], [1, v0], [1, v1], [0, v1]]; };
const celdaV = () => { const i = (az() * 4) | 0, j = (az() * 4) | 0; return [[i / 4 + .01, 1 - (j + 1) / 4 + .01], [(i + 1) / 4 - .01, 1 - (j + 1) / 4 + .01], [(i + 1) / 4 - .01, 1 - j / 4 - .01], [i / 4 + .01, 1 - j / 4 - .01]]; };

/* ventana completa en un vano (vidrio, marco con divisiones, alféizar, dintel y reja) */
function ventanaF(A, F, u0, u1, y0, y1, rec, est, { reja = false, alfeizar = true } = {}) {
  quadF(A, 'vidrio', F, u0, u1, y0, y1, -rec + .03, celdaV());
  const mk = 'marco', mc = est.marcoC, fd0 = -rec + .015, fd1 = -rec + .09, t = .055;
  cajaF(A, mk, F, u0, u1, y1 - t, y1, fd0, fd1, { col: mc }); cajaF(A, mk, F, u0, u1, y0, y0 + t, fd0, fd1, { col: mc });
  cajaF(A, mk, F, u0, u0 + t, y0, y1, fd0, fd1, { col: mc }); cajaF(A, mk, F, u1 - t, u1, y0, y1, fd0, fd1, { col: mc });
  const um = (u0 + u1) / 2; cajaF(A, mk, F, um - .025, um + .025, y0, y1, fd0, fd1 - .01, { col: mc });
  if (y1 - y0 > 1.1) { const yt = y1 - (y1 - y0) * .28; cajaF(A, mk, F, u0, u1, yt - .02, yt + .02, fd0, fd1 - .01, { col: mc }); }
  if (alfeizar) cajaF(A, 'remate', F, u0 - .09, u1 + .09, y0 - .07, y0, -rec, .07, { col: [.92, .9, .86] });
  if (est.tipo === 'ladrillo') cajaF(A, 'dintel', F, u0 - .12, u1 + .12, y1, y1 + .22, -.005, .012, { mu: 2.4, mv: .22, ov: y1 });
  else cajaF(A, 'remate', F, u0 - .12, u1 + .12, y1, y1 + .1, -.0, .035, { col: est.col });
  if (reja) { const n = Math.max(3, Math.round((u1 - u0) / .13)), rc = [.16, .16, .17];
    for (let i = 1; i < n; i++) { const u = u0 + (u1 - u0) * i / n; cajaF(A, 'hierro', F, u - .012, u + .012, y0, y1, -.06, -.035, { col: rc }); }
    for (const y of [y0 + .04, y0 + (y1 - y0) * .5, y1 - .04]) cajaF(A, 'hierro', F, u0, u1, y - .015, y + .015, -.065, -.03, { col: rc }); }
}
/* un piso de fachada: los vanos y los paños de muro alrededor (con espesor: el sol entra en los vanos) */
function pisoF(A, F, yb, yt, vanos, est, rec) {
  const us = new Set([0, F.L]), ys = new Set([yb, yt]);
  for (const v of vanos) { us.add(v.u0); us.add(v.u1); ys.add(v.y0); ys.add(v.y1); }
  const U = [...us].sort((a, b) => a - b), Y = [...ys].sort((a, b) => a - b);
  for (let j = 0; j < Y.length - 1; j++) {
    let ini = null;
    for (let i = 0; i <= U.length - 1; i++) {
      const hueco = i < U.length - 1 && vanos.some(v => U[i] >= v.u0 - 1e-6 && U[i + 1] <= v.u1 + 1e-6 && Y[j] >= v.y0 - 1e-6 && Y[j + 1] <= v.y1 + 1e-6);
      const fin = i === U.length - 1 || hueco;
      if (!fin && ini === null) ini = U[i];
      if (fin && ini !== null) { cajaF(A, est.muro, F, ini, U[i], Y[j], Y[j + 1], -rec, 0, { col: est.col, ao: true }); ini = null; }
    }
  }
}
/* fachada completa de una casa del barrio */
function fachada(A, F, pisos, est, H) {
  const rec = .17, W = F.L, vp = Math.max(1, Math.round(W / 3.3)), letreros = [];
  for (let p = 0; p < pisos; p++) {
    const yb = p * 2.7, yt = (p + 1) * 2.7, vanos = [];
    for (let i = 0; i < vp; i++) {
      const uc = W * (i + .5) / vp, bw = W / vp;
      if (p === 0) {
        if (i === 0) { vanos.push({ u0: uc - .55, u1: uc + .55, y0: 0, y1: 2.2, tipo: 'puerta' }); continue; }
        if (est.local && i === vp - 1) { const lw = Math.min(3.2, bw - .5); vanos.push({ u0: uc - lw / 2, u1: uc + lw / 2, y0: 0, y1: 2.5, tipo: 'local' }); continue; }
        const ww = Math.min(1.6, bw - 1.1); vanos.push({ u0: uc - ww / 2, u1: uc + ww / 2, y0: .95, y1: 2.15, tipo: 'ventana', reja: true }); continue;
      }
      const balc = est.balcon && (i === vp - 1) && p >= 1 && (p % 2 === 1 || est.tipo === 'ladrillo');
      const ww = balc ? Math.min(1.4, bw - 1.2) : Math.min(1.75, bw - 1.05);
      vanos.push(balc ? { u0: uc - ww / 2, u1: uc + ww / 2, y0: yb + .02, y1: yb + 2.2, tipo: 'balcon' } : { u0: uc - ww / 2, u1: uc + ww / 2, y0: yb + .95, y1: yb + 2.2, tipo: 'ventana', reja: est.rejaArriba });
    }
    pisoF(A, F, yb, yt, vanos, est, rec);
    for (const v of vanos) {
      if (v.tipo === 'ventana') ventanaF(A, F, v.u0, v.u1, v.y0, v.y1, rec, est, { reja: v.reja });
      else if (v.tipo === 'balcon') { ventanaF(A, F, v.u0, v.u1, v.y0, v.y1, rec, est, { alfeizar: false });
        const b0 = v.u0 - .55, b1 = v.u1 + .55, yl = yb;
        cajaF(A, 'remate', F, b0, b1, yl - .12, yl + .04, 0, .78, { col: [.86, .85, .82] });
        if (est.tipo === 'ladrillo') { const hc = [.14, .14, .15];
          cajaF(A, 'hierro', F, b0, b1, yl + .95, yl + 1.0, .72, .76, { col: hc });
          for (const u of [b0 + .02, b1 - .02]) cajaF(A, 'hierro', F, u - .02, u + .02, yl, yl + 1.0, .02, .76, { col: hc });
          for (let u = b0 + .1; u < b1 - .05; u += .12) cajaF(A, 'hierro', F, u - .01, u + .01, yl + .04, yl + .95, .73, .75, { col: hc });
          for (const s of [b0, b1]) for (let d = .1; d < .72; d += .12) cajaF(A, 'hierro', F, s - .01, s + .01, yl + .04, yl + .95, d - .01, d + .01, { col: hc });
        } else { cajaF(A, est.muro, F, b0, b1, yl + .04, yl + .95, .66, .78, { col: est.col }); for (const s of [b0, b1 - .12]) cajaF(A, est.muro, F, s, s + .12, yl + .04, yl + .95, 0, .78, { col: est.col }); }
      } else if (v.tipo === 'puerta') {
        quadF(A, 'puerta', F, v.u0, v.u1, 0, v.y1, -rec + .04, [[0, 0], [1, 0], [1, 1], [0, 1]], est.puertaC);
        cajaF(A, 'remate', F, v.u0 - .1, v.u1 + .1, 0, .06, -rec, .25, { col: [.8, .8, .78] });
        if (est.tipo !== 'ladrillo') cajaF(A, 'remate', F, v.u0 - .12, v.u1 + .12, v.y1, v.y1 + .1, 0, .035, { col: est.col }); else cajaF(A, 'dintel', F, v.u0 - .12, v.u1 + .12, v.y1, v.y1 + .22, -.005, .012, { mu: 2.4, mv: .22, ov: v.y1 });
      } else if (v.tipo === 'local') {
        quadF(A, 'vidrio', F, v.u0, v.u1, 0, v.y1, -rec + .03, celdaV());
        cajaF(A, 'persiana', F, v.u0, v.u1, v.y1 - .55, v.y1, -rec + .05, -rec + .14, {});
        cajaF(A, 'hierro', F, v.u0, v.u1, v.y1, v.y1 + .25, -rec + .02, .02, { col: [.3, .3, .32] });
        for (const u of [v.u0, v.u1 - .06]) cajaF(A, 'hierro', F, u, u + .06, 0, v.y1, -rec + .02, -rec + .1, { col: [.25, .25, .27] });
        letreros.push({ u0: v.u0 - .1, u1: v.u1 + .1, y0: v.y1 + .3, y1: v.y1 + .95 });
        if (est.toldo) { const tc = est.toldo, [ax, aw] = F.p(v.u0 - .15, 0), [bx, bw2] = F.p(v.u1 + .15, 0), [cx, cw] = F.p(v.u1 + .15, .95), [dx, dw] = F.p(v.u0 - .15, .95);
          A.quad('toldo', [[ax, v.y1 + .25, aw], [bx, v.y1 + .25, bw2], [cx, v.y1 - .12, cw], [dx, v.y1 - .12, dw]], [[0, 0], [(v.u1 - v.u0 + .3) / 1.6, 0], [(v.u1 - v.u0 + .3) / 1.6, .6], [0, .6]], tc);
          const fr = F.p(v.u0 - .15, .95), fr2 = F.p(v.u1 + .15, .95); A.quad('toldo', [[fr[0], v.y1 - .12, fr[1]], [fr2[0], v.y1 - .12, fr2[1]], [fr2[0], v.y1 - .38, fr2[1]], [fr[0], v.y1 - .38, fr[1]]], [[0, 0], [(v.u1 - v.u0 + .3) / 1.6, 0], [(v.u1 - v.u0 + .3) / 1.6, .2], [0, .2]], mulC(tc, .85)); }
      }
    }
    // placa a la vista entre pisos
    if (p >= 1 && est.tipo === 'ladrillo') cajaF(A, 'remate', F, -.0, W, yb - .1, yb + .12, -.02, .03, { col: [.78, .77, .74] });
    if (p >= 1 && est.tipo !== 'ladrillo') cajaF(A, 'remate', F, -.0, W, yb - .05, yb + .05, -.02, .02, { col: mulC(est.col, .92) });
  }
  // remate: muro de antepecho y cornisa
  cajaF(A, est.muro, F, 0, W, pisos * 2.7, H, -rec, 0, { col: est.col });
  cajaF(A, 'remate', F, -.04, W + .04, H, H + .07, -rec - .08, .06, { col: [.82, .81, .78] });
  if (est.tipo === 'ladrillo') cajaF(A, 'dintel', F, 0, W, H - .3, H - .08, -.005, .012, { mu: 2.4, mv: .22, ov: H - .3 });
  // zócalo
  cajaF(A, 'remate', F, 0, W, 0, .38, -rec, .03, { col: est.zocalo || [.62, .6, .58], ao: true });
  return { rec, letreros };
}
/* cubierta plana: placa, antepechos, tanques, antenas, casetón, «pelos» de varilla y ropa colgada */
function techoPlano(A, x0, x1, z0, z1, yR, est, { frente = null, sinAntepecho = '', simple = false } = {}) {
  const W = x1 - x0, D = z1 - z0, hp = simple ? .6 : en(.7, 1.0), t = .15, cc = est.culataC || BL;
  // acabado de la placa: manto gris, anticorrosivo rojo, impermeabilizante claro, manto asfáltico oscuro o gravilla
  const acabado = elige([[1, 1, 1], [1, 1, 1], [.86, .66, .58], [1.14, 1.12, 1.08], [.68, .68, .7], [.98, .9, .76]]).map(v => v * en(.9, 1.05));
  A.caja('cubierta', x0 + t, x1 - t, yR - .02, yR, z0 + t, z1 - t, { sin: 'pxnxpznz', col: acabado });
  const remC = elige([[.8, .79, .76], [.72, .7, .67], [.86, .85, .82]]);
  const muro = (a0, a1, b0, b1, k) => { A.caja(k, a0, a1, yR, yR + hp, b0, b1, { col: k === est.muro ? est.col : cc }); A.caja('remate', a0 - .03, a1 + .03, yR + hp, yR + hp + .06, b0 - .03, b1 + .03, { col: remC }); };
  // sombra de contacto de los antepechos sobre la placa
  if (!simple) { const y = yR + .003, a = .55; aoTira(A, x0 + t, z0 + t, x1 - t, z0 + t, 0, 1, a, y); aoTira(A, x1 - t, z1 - t, x0 + t, z1 - t, 0, -1, a, y); aoTira(A, x0 + t, z1 - t, x0 + t, z0 + t, 1, 0, a, y); aoTira(A, x1 - t, z0 + t, x1 - t, z1 - t, -1, 0, a, y); }
  if (!sinAntepecho.includes('-z') && frente !== '-z') muro(x0, x1, z0, z0 + t, 'culata');
  if (!sinAntepecho.includes('+z') && frente !== '+z') muro(x0, x1, z1 - t, z1, 'culata');
  if (!sinAntepecho.includes('-x') && frente !== '-x') muro(x0, x0 + t, z0 + t, z1 - t, 'culata');
  if (!sinAntepecho.includes('+x') && frente !== '+x') muro(x1 - t, x1, z0 + t, z1 - t, 'culata');
  const lugar = (m) => [en(x0 + m, x1 - m), en(z0 + m, z1 - m)];
  // tanques de agua (negros, azules o de fibrocemento; sobre base de concreto o sobre una torre de ángulo)
  const nt = W * D > 120 ? 2 : W * D > 50 && az() < .3 ? 2 : 1, colT = elige([[.12, .13, .13], [.12, .13, .13], [.12, .13, .13], [.14, .3, .58], [.7, .67, .6]]);
  for (let i = 0; i < nt; i++) { if (W < 3 || D < 3) break; const [x, z] = lugar(1.3), r = en(.4, .66), h = r * en(1.5, 2.1), torre = az() < .25, yb = yR + (torre ? 1.1 : .18);
    if (torre) { for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) A.caja('hierro', x + dx * (r - .02) - .03, x + dx * (r - .02) + .03, yR, yb, z + dz * (r - .02) - .03, z + dz * (r - .02) + .03, { col: [.3, .3, .32] }); A.caja('hierro', x - r - .05, x + r + .05, yb - .06, yb, z - r - .05, z + r + .05, { col: [.32, .32, .34] }); }
    else A.caja('remate', x - r - .1, x + r + .1, yR, yb, z - r - .1, z + r + .1, { col: [.75, .74, .72] });
    A.geo('tanque', geoC(r, r * .96, 14), en4(x, yb + h / 2, z, 0, 1, h), colT);
    for (const f of [.3, .62]) A.geo('tanque', geoC(r + .012, r + .012, 14, true), en4(x, yb + h * f, z, 0, 1, .045), mulC(colT, .75));
    A.geo('tanque', new THREE.ConeGeometry(r * .98, r * .3, 14, 1, true), en4(x, yb + h + r * .15, z), mulC(colT, 1.1));
    A.geo('tanque', geoC(r * .35, r * .35, 8), en4(x, yb + h + r * .32, z, 0, 1, .06), mulC(colT, .9));
    tubo(A, 'pintura', [x + r, yb + .12, z], [x + r + .25, yb + .12, z], .025, .025, 6, [.85, .85, .82]); tubo(A, 'pintura', [x + r + .25, yb + .12, z], [x + r + .25, yR, z], .025, .025, 6, [.85, .85, .82]); }
  // ventilaciones, extractores y claraboyas (lo menudo que da escala a las cubiertas)
  if (W > 2.5 && D > 2.5) for (let i = 0, nv = simple ? (az() < .5 ? 1 : 0) : 1 + ((az() * 3) | 0); i < nv; i++) { const [x, z] = lugar(.6), q = az();
    if (q < .4) { A.geo('hierro', geoC(.09, .09, 8), en4(x, yR + .35, z, 0, 1, .7), [.55, .56, .58]); A.geo('hierro', new THREE.ConeGeometry(.17, .14, 8), en4(x, yR + .76, z), [.5, .5, .52]); }
    else if (q < .75) { A.caja('remate', x - .4, x + .4, yR, yR + .55, z - .3, z + .3, { col: [.88, .88, .86] }); A.caja('hierro', x - .3, x + .3, yR + .1, yR + .45, z + .3, z + .31, { col: [.3, .3, .32] }); }
    else { A.caja('remate', x - .55, x + .55, yR, yR + .2, z - .55, z + .55, { col: [.78, .77, .74] }); A.geo('vidrio', new THREE.SphereGeometry(.5, 10, 5, 0, 6.283, 0, 1.3), en4(x, yR + .2, z, 0, 1, .45), [.9, .95, 1]); } }
  if (simple) return;
  // casetón de la escalera
  if (az() < .55 && W > 5 && D > 6) { const cw = 2.3, cd = 2.8, cx = x0 + t + cw / 2 + en(0, W - cw - 2 * t), cz = z0 + t + cd / 2 + en(0, Math.max(0, D * .45 - cd));
    A.caja('culata', cx - cw / 2, cx + cw / 2, yR, yR + 2.4, cz - cd / 2, cz + cd / 2, { col: cc, ao: false });
    A.caja('remate', cx - cw / 2 - .1, cx + cw / 2 + .1, yR + 2.4, yR + 2.55, cz - cd / 2 - .1, cz + cd / 2 + .1, { col: [.78, .77, .74] });
    A.quad('puerta', [[cx - .45, yR, cz + cd / 2 + .01], [cx + .45, yR, cz + cd / 2 + .01], [cx + .45, yR + 2.05, cz + cd / 2 + .01], [cx - .45, yR + 2.05, cz + cd / 2 + .01]], [[0, 0], [1, 0], [1, 1], [0, 1]], elige([[.55, .32, .2], [.25, .32, .45], [.85, .85, .82]]), [0, 0, 1]); }
  // «pelos»: varillas que esperan el siguiente piso
  if (az() < .35) for (const x of [x0 + .3, (x0 + x1) / 2, x1 - .3]) for (const z of [z0 + .3, z1 - .3]) { A.caja('remate', x - .15, x + .15, yR, yR + .25, z - .15, z + .15, { col: [.7, .69, .66] }); for (const [dx, dz] of [[-.07, -.07], [.07, -.07], [-.07, .07], [.07, .07]]) A.caja('hierro', x + dx - .009, x + dx + .009, yR + .25, yR + en(.6, .95), z + dz - .009, z + dz + .009, { col: [.42, .25, .16] }); }
  // antena de televisión o antena parabólica
  if (az() < .6) { const [x, z] = lugar(.6), hc = [.55, .56, .58]; tubo(A, 'hierro', [x, yR, z], [x, yR + 2.6, z], .025, .025, 6, hc); for (const [y, L] of [[2.5, .9], [2.25, .7], [2.0, .5]]) A.caja('hierro', x - L / 2, x + L / 2, yR + y - .01, yR + y + .01, z - .01, z + .01, { col: hc }); }
  if (az() < .4) { const [x, z] = lugar(.6); tubo(A, 'hierro', [x, yR, z], [x, yR + .7, z], .025, .025, 6, [.4, .4, .42]); A.geo('pintura', new THREE.SphereGeometry(.38, 14, 8, 0, 6.283, 0, 1.0), en4(x + .1, yR + .75, z + .1, .8, 1, .45, 1, -1.0, 0), [.9, .9, .9]); }
  // ropa colgada
  if (az() < .3 && W > 4) { const z = en(z0 + 1, z1 - 1), xa = x0 + .5, xb = Math.min(x1 - .5, xa + en(2.5, 4)), y = yR + 1.6;
    for (const x of [xa, xb]) tubo(A, 'hierro', [x, yR, z], [x, y, z], .02, .02, 5, [.5, .5, .5]);
    tubo(A, 'cable', [xa, y, z], [xb, y, z], .006, .006, 3);
    for (let x = xa + .3; x < xb - .3; x += en(.35, .6)) { const w = en(.25, .45), h = en(.3, .7); A.caja('pintura', x, x + w, y - h, y, z - .01, z + .01, { col: elige([[.85, .2, .2], [.2, .35, .7], [.95, .95, .92], [.95, .75, .2], [.3, .6, .4], [.7, .4, .7]]) }); } }
  // matas en materas
  if (az() < .4) for (let i = 0; i < 3; i++) { const [x, z] = lugar(.5); A.caja('pintura', x - .2, x + .2, yR, yR + .35, z - .2, z + .2, { col: [.62, .3, .2] }); arbusto(A, x, z, .32, elige(['jazmin', 'urapan']), yR + .3); }
}
/* caballete: media caña de teja a lo largo de la cumbrera, con la textura a escala */
function caballete(L) { const g = new THREE.CylinderGeometry(.15, .15, 1, 10, 1, true, Math.PI, Math.PI), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .3, uv.getY(i) * L / 1.6); return g; }
/* tejado de barro en secciones (cumbreras a lo largo de x), con aleros y culatas */
function tejado(A, x0, x1, z0, z1, yR, est, { aleroF = .5, frente = '+z' } = {}) {
  const D = z1 - z0, n = Math.max(1, Math.round(D / 9)), sd = D / n, pend = .44, ov = .1, k0 = en(.68, .8), tint = [k0, k0 * en(.8, .88), k0 * en(.8, .9)];
  for (let s = 0; s < n; s++) {
    const za = z0 + s * sd, zb = za + sd, zm = (za + zb) / 2, hr = sd / 2 * pend;
    const eS = (s === n - 1 && frente === '+z') ? aleroF : (s === n - 1 ? .35 : .05), eN = (s === 0 && frente === '-z') ? aleroF : (s === 0 ? .35 : .05);
    const L1 = Math.hypot(sd / 2 + eS, hr + eS * pend), L2 = Math.hypot(sd / 2 + eN, hr + eN * pend);
    A.quad('teja', [[x0 - ov, yR - eS * pend, zb + eS], [x1 + ov, yR - eS * pend, zb + eS], [x1 + ov, yR + hr, zm], [x0 - ov, yR + hr, zm]], [[x0 / 1.6, 0], [x1 / 1.6, 0], [x1 / 1.6, L1 / 1.6], [x0 / 1.6, L1 / 1.6]], tint, [0, 1, pend]);
    A.quad('teja', [[x1 + ov, yR - eN * pend, za - eN], [x0 - ov, yR - eN * pend, za - eN], [x0 - ov, yR + hr, zm], [x1 + ov, yR + hr, zm]], [[x1 / 1.6, 0], [x0 / 1.6, 0], [x0 / 1.6, L2 / 1.6], [x1 / 1.6, L2 / 1.6]], mulC(tint, .97), [0, 1, -pend]);
    A.caja('remate', x0 - ov, x1 + ov, yR + hr - .04, yR + hr + .03, zm - .14, zm + .14, { col: [.62, .58, .52] });
    A.geo('teja', caballete(x1 - x0 + 2 * ov), en4((x0 + x1) / 2, yR + hr + .02, zm, 0, 1, x1 - x0 + 2 * ov, 1, 0, -Math.PI / 2), mulC(tint, .85));
    for (const [z, e] of [[zb + eS, 1], [za - eN, -1]]) if ((e > 0 ? eS : eN) > .2) { const ye = yR - (e > 0 ? eS : eN) * pend;
      A.caja('madera', x0 - ov, x1 + ov, ye - .16, ye + .02, z - .03, z + .03, { col: [.55, .4, .3] });
      // canal de lámina (media caña con borde) y bajante pegado al muro
      const zc = z + e * .1, cg = elige([[.62, .63, .64], [.78, .77, .74], [.42, .44, .46]]);
      tubo(A, 'pintura', [x0 - ov, ye - .08, zc], [x1 + ov, ye - .08, zc], .07, .07, 8, cg); A.caja('pintura', x0 - ov, x1 + ov, ye - .03, ye - .01, zc - .08, zc + .08, { col: mulC(cg, 1.1) });
      const xb = az() < .5 ? x0 + .25 : x1 - .25, zw = e > 0 ? zb + .07 : za - .07;
      tubo(A, 'pintura', [xb, ye - .12, zc], [xb, ye - .45, zw], .045, .045, 8, cg); tubo(A, 'pintura', [xb, ye - .45, zw], [xb, .25, zw], .045, .045, 8, cg);
      for (let y = 1; y < ye - .6; y += 1.5) A.caja('hierro', xb - .06, xb + .06, y, y + .035, zw - e * .06, zw + e * .06, { col: [.3, .3, .31] }); }
    for (const x of [x0 + .02, x1 - .02]) A.quad(est.muroCulata || 'culata', [[x, yR, za], [x, yR, zb], [x, yR + hr, zm], [x, yR + hr, zm]], [[za / 2.4, yR / 2.4], [zb / 2.4, yR / 2.4], [zm / 2.4, (yR + hr) / 2.4], [zm / 2.4, (yR + hr) / 2.4]], est.culataC || BL, [x < (x0 + x1) / 2 ? -1 : 1, 0, 0]);
  }
}

/* lo que tiene una culata de verdad: bajantes de agua lluvia con abrazaderas, parches de pañete, un tubo de gas,
   y la mancha oscura que deja el agua bajo el remate. lado: -1 mira a -x, +1 a +x; libre: tramo [z0, z1] que no se toca */
function culataDeco(A, x, za, zb, H, lado, libre = null) {
  const visible = (Math.abs(x + 20.25) < .3 && lado > 0) || (Math.abs(x - 20.25) < .3 && lado < 0) || (Math.abs(Math.abs(x) - 46) < .3 && Math.sign(x) === lado);
  if (!visible || H < 4.5 || zb - za < 4) return;
  const fuera = z => libre && z > libre[0] && z < libre[1], d = lado * .012;
  // estructura a la vista: columnas y vigas de concreto que enmarcan los paños de bloque (así se construye en Bogotá)
  { const cc = mulC([.8, .79, .76], en(.94, 1.04)), sal = lado * .035, nP = Math.floor((H - .3) / 2.7), L = zb - za, nv = Math.max(1, Math.round(L / en(4, 5.2)));
    const C_ = (z0, z1, y0, y1, e = sal) => A.caja('remate', Math.min(x, x + e), Math.max(x, x + e), y0, y1, z0, z1, { col: mulC(cc, en(.96, 1.03)) });
    for (let i = 0; i <= nv; i++) { const z = za - .3 + (L + .6) * i / nv; C_(Math.max(za - .3, z - .17), Math.min(zb + .3, z + .17), 0, H); }
    for (let p = 1; p <= nP; p++) { const y = p * 2.7; if (y > H - .4) break; C_(za - .3, zb + .3, y - .12, y + .14, sal * .7); }
    C_(za - .3, zb + .3, H - .18, H, sal * 1.2); }
  // grafitis al pie (letras de aerosol) en el lado que da a la calle o al lote
  if (az() < .75) { const w = en(2.4, 4), z = en(za + .5, zb - w - .5), y = en(.25, .5); if (!fuera(z) && !fuera(z + w)) { const c = celdaG();
    A.quad('grafiti', [[x + d * 2.4, y, lado > 0 ? z + w : z], [x + d * 2.4, y, lado > 0 ? z : z + w], [x + d * 2.4, y + w * .25, lado > 0 ? z : z + w], [x + d * 2.4, y + w * .25, lado > 0 ? z + w : z]], c, BL, [lado, 0, 0]); } }
  // parches de pañete (arreglos que nadie pintó)
  for (let i = 0; i < 2; i++) { const w = en(.6, 1.5), h = en(.5, 1.1), z = en(za, zb - w), y = en(.8, H - h - .6); if (fuera(z) || fuera(z + w)) continue;
    A.quad('panete', [[x + d * 1.4, y, z], [x + d * 1.4, y, z + w], [x + d * 1.4, y + h, z + w], [x + d * 1.4, y + h, z]], [[0, 0], [w / 2, 0], [w / 2, h / 2], [0, h / 2]], mulC([.72, .6, .52], en(.9, 1.05)), [lado, 0, 0]); }
  // bajantes de PVC con abrazaderas y codo al pie
  for (const z of [za + en(.3, 1.5), zb - en(.3, 1.5)]) { if (fuera(z) || az() < .35) continue; const xx = x + lado * .09, col = elige([[.82, .82, .8], [.9, .88, .84], [.55, .55, .55]]);
    A.geo('pintura', geoC(.05, .05, 8), en4(xx, H / 2 + .1, z, 0, 1, H - .2), col);
    for (let y = 1.2; y < H - .3; y += 1.6) A.caja('hierro', xx - .07, xx + .07, y, y + .04, z - .065, z + .065, { col: [.35, .35, .36] });
    tubo(A, 'pintura', [xx, .35, z], [xx + lado * .3, .05, z], .05, .05, 8, col); }
}
/* ---------- casas del barrio (con todo su detalle) ---------- */
function estiloCasa(e, extra = {}) {
  const base = [
    { tipo: 'ladrillo', muro: 'ladrillo', col: BL, marcoC: [.92, .91, .88], puertaC: [.35, .22, .14], balcon: true, local: false },
    { tipo: 'panete', muro: 'panete', col: hexC('#efe0c4'), marcoC: [.95, .95, .93], puertaC: [.28, .45, .32], local: true, toldo: [.85, .25, .2], rejaArriba: true },
    { tipo: 'ladrillo', muro: 'ladrillo', col: [.96, .94, .92], marcoC: [.3, .24, .18], puertaC: [.85, .85, .82], balcon: true, local: true, toldo: [.25, .45, .75] },
    { tipo: 'panete', muro: 'panete', col: hexC('#cfe0d6'), marcoC: [.22, .3, .24], puertaC: [.55, .3, .2], balcon: true },
    { tipo: 'panete', muro: 'panete', col: hexC('#f0c9ae'), marcoC: [.45, .3, .2], puertaC: [.35, .25, .2], rejaArriba: true, local: true, toldo: [.25, .55, .3] },
    { tipo: 'panete', muro: 'panete', col: hexC('#d8e3ee'), marcoC: [.95, .95, .93], puertaC: [.2, .3, .5], balcon: true },
  ];
  return { culataC: [1, 1, 1], ...base[e % base.length], ...extra };
}
/* tonos de ladrillo por casa (cada lote de ladrillo sale de un horno distinto) y de bloque de las culatas */
const PAL_LAD = [[1, 1, 1], [.84, .8, .8], [1.06, 1.0, .94], [.92, .85, .88], [1.0, .95, .84], [.78, .72, .7], [1.08, 1.04, 1.0]];
const PAL_CUL = [[1, 1, 1], [.9, .86, .84], [1.04, 1.0, .94], [.84, .82, .8], [.96, .94, .9]];
const tonoDe = P => elige(P).map(v => v * en(.95, 1.04));
const LETREROS = [['Tienda Doña Rosa', '#c8302a'], ['Panadería El Trigal', '#a8641e'], ['Droguería', '#1f6fa8'], ['Ferretería', '#2a6a3a'], ['Papelería', '#6a3a8a'], ['Miscelánea', '#c87a1a']];
let nLetrero = 0;
/* volúmenes de los edificios (x0, x1, alto, z0, z1): con ellos se sabe si un edificio tapa lo que pasa en la obra */
export const CAJAS = [];
/* ¿algún edificio tapa el punto (x, z) visto desde el azimut az? rayo del punto hacia la cámara contra cada caja */
export function tapado(x, z, az, alto = 1.2, ISO = Math.atan(1 / Math.SQRT2)) {
  const dx = Math.sin(az) * Math.cos(ISO), dy = Math.sin(ISO), dz = Math.cos(az) * Math.cos(ISO);
  for (const [x0, x1, h, z0, z1] of CAJAS) {
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) continue;
    let t0 = 0, t1 = 400;
    for (const [o, d, a, b] of [[x, dx, x0, x1], [alto, dy, 0, h], [z, dz, z0, z1]]) {
      if (Math.abs(d) < 1e-6) { if (o < a || o > b) { t0 = 1; t1 = 0; break; } continue; }
      let ta = (a - o) / d, tb = (b - o) / d; if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) break;
    }
    if (t0 <= t1 && t1 > .3) return true;
  }
  return false;
}
function casa(A, { x0, x1, z0, z1, pisos, frente = 1, estilo = 0, cubierta = 'plana', esquina = false, mural = false, balcon, nombre }, extras) {
  const est = estiloCasa(estilo, balcon === undefined ? {} : { balcon }); if (est.tipo === 'ladrillo') est.col = tonoDe(PAL_LAD).map((v, i) => v * est.col[i]); est.culataC = tonoDe(PAL_CUL);
  const H = pisos * 2.7 + .9, yR = pisos * 2.7 + .25, dir = frente > 0 ? '+z' : '-z';
  CAJAS.push([x0, x1, H, z0, z1]);
  const F = marcoF(dir, x0, x1, z0, z1), rec = .17;
  const vx0 = x0, vx1 = esquina ? x1 - rec : x1, vz0 = frente < 0 ? z0 + rec : z0, vz1 = frente > 0 ? z1 - rec : z1;
  const techo = cubierta === 'teja' ? yR : yR;
  A.caja('culata', vx0, vx1, 0, techo, vz0, vz1, { col: est.culataC, ao: true, sin: 'py' });
  culataDeco(A, vx0, vz0 + .3, vz1 - .3, techo, -1, mural ? null : 0);
  if (!esquina) culataDeco(A, vx1, vz0 + .3, vz1 - .3, techo, 1, mural ? [-8.5, 4.5] : null);
  const { letreros } = fachada(A, F, pisos, est, cubierta === 'teja' ? yR : H);
  if (esquina) fachada(A, marcoF('+x', x0, x1, z0, frente > 0 ? z1 - rec : z1), pisos, { ...est, local: false }, H);
  if (cubierta === 'teja') tejado(A, x0, x1, z0, z1, yR, est, { frente: dir });
  else techoPlano(A, x0, x1, z0, z1, yR, est, { frente: dir, sinAntepecho: esquina ? '+x' : '' });
  // la parte de atrás (la que se ve desde el lote en las casas del fondo): ventanitas de baño y patio de ropas
  const atras = frente > 0 ? '-z' : '+z';
  if (frente < 0) { const B = marcoF(atras, x0, x1, z0, z1); for (let p = 1; p < pisos; p++) for (let u = 1.2; u < B.L - 1; u += en(2.6, 4.2)) { if (az() < .3) continue; const w = en(.6, 1.0), y = p * 2.7 + en(1.2, 1.5);
    quadF(A, 'vidrio', B, u, u + w, y, y + .6, .02, celdaV()); for (const [a, b, c, d] of [[u - .05, u + w + .05, y - .05, y], [u - .05, u + w + .05, y + .6, y + .65], [u - .05, u, y, y + .6], [u + w, u + w + .05, y, y + .6]]) cajaF(A, 'marco', B, a, b, c, d, 0, .05, { col: [.85, .85, .84] }); } }
  aoCaja(A, x0, x1, z0, z1, .9, .004);
  if (mural) { const fx = x1 + .012; A.quad('mural', [[fx, 5.2, 4], [fx, 5.2, -8], [fx, yR - .8, -8], [fx, yR - .8, 4]], [[0, 0], [1, 0], [1, 1], [0, 1]], BL, [1, 0, 0]); }
  // letreros de los locales
  for (const l of letreros) { const [t, c] = LETREROS[nLetrero++ % LETREROS.length]; extras.push({ F, l, t, c }); }
  huella(nombre, x0, x1, z0, z1);
}
function letreros(g, extras) {
  for (const { F, l, t, c } of extras) {
    const w = l.u1 - l.u0, h = l.y1 - l.y0, tx = texTexto('letrero-' + t, 512, Math.round(512 * h / w), c, [{ t, s: Math.round(Math.min(512 * h / w * .6, 470 / (.56 * t.length))), y: Math.round(256 * h / w), b: true }], { borde: '#ffffff' });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .08), [mat({ color: 0xdedede }), mat({ color: 0xdedede }), mat({ color: 0xdedede }), mat({ color: 0xdedede }), mat({ map: tx, roughness: .5, emissive: 0x222222, emissiveMap: tx }), mat({ color: 0xdedede })]);
    const [x, z] = F.p((l.u0 + l.u1) / 2, .05); m.position.set(x, (l.y0 + l.y1) / 2, z); m.rotation.y = Math.atan2(F.n[0], F.n[2]); m.castShadow = true; m.receiveShadow = true; g.add(m);
  }
}

/* ---------- casas sencillas de las manzanas de alrededor (fachada por vanos con el atlas) ---------- */
function casaSimple(A, x0, x1, z0, z1, dir, pisos) {
  const F = marcoF(dir, x0, x1, z0, z1), W = F.L, nb = Math.max(1, Math.round(W / 3)), bw = W / nb, yR = pisos * 2.7 + .25;
  CAJAS.push([x0, x1, yR, z0, z1]);
  const lad = az() < .32, colI = lad ? null : (az() * 6) | 0, pc = lad ? tonoDe(PAL_LAD) : hexC(PAN_C[colI]), tf = lad ? pc : BL;
  A.caja('culata', x0, x1, 0, yR, z0, z1, { ao: true, sin: 'py', col: tonoDe(PAL_CUL) });
  aoCaja(A, x0, x1, z0, z1, .8, .004);
  const uvC = ([i, j]) => [[i / 4 + .004, 1 - (j + 1) / 4 + .004], [(i + 1) / 4 - .004, 1 - (j + 1) / 4 + .004], [(i + 1) / 4 - .004, 1 - j / 4 - .004], [i / 4 + .004, 1 - j / 4 - .004]];
  const sup = lad ? elige(FA.ladV) : FA.pan[colI];
  for (let p = 0; p < pisos; p++) for (let i = 0; i < nb; i++) {
    let c = sup;
    if (p === 0) c = i === 0 ? (lad ? FA.ladPuerta : FA.panPuerta) : elige(lad ? [FA.persiana, FA.local, sup, FA.ciego] : [FA.local, FA.garaje, sup, sup]);
    else if (lad && az() < .15) c = FA.ladBalcon;
    quadF(A, 'fachadas', F, i * bw, (i + 1) * bw, p * 2.7, (p + 1) * 2.7, .02, uvC(c), tf);
    // relieve de la ventana: alféizar y dintel salidos (dan sombra; la ventana ya no se ve pegada)
    if (!MOVIL && p >= 1 && c === sup && c !== FA.ladV[2]) { const u0 = i * bw + .8 * bw / 3, u1 = i * bw + 2.2 * bw / 3, y0 = p * 2.7 + .95, y1 = p * 2.7 + 2.15;
      cajaF(A, 'remate', F, u0 - .08, u1 + .08, y0 - .07, y0, .02, .12, { col: [.9, .89, .86] });
      cajaF(A, 'remate', F, u0 - .05, u1 + .05, y1, y1 + .09, .02, .07, { col: lad ? [.66, .44, .36] : mulC(pc, .96) });
      // algunos vanos con balcón volado (placa, baranda de hierro y matera): rompe la fila de ventanas iguales
      if (az() < .16) { const b0 = i * bw + .25, b1 = (i + 1) * bw - .25, yb = p * 2.7, pr = en(.55, .8), hc = elige([[.15, .15, .16], [.85, .85, .83], [.25, .32, .28]]);
        cajaF(A, 'remate', F, b0, b1, yb - .06, yb + .08, .02, pr, { col: [.86, .85, .82] });
        if (az() < .5) cajaF(A, lad ? 'ladrillo' : 'panete', F, b0, b1, yb + .08, yb + .95, pr - .1, pr, { col: pc });
        else { cajaF(A, 'hierro', F, b0, b1, yb + .9, yb + .95, pr - .05, pr, { col: hc }); for (let u = b0 + .02; u < b1; u += .22) cajaF(A, 'hierro', F, u, u + .025, yb + .08, yb + .9, pr - .04, pr - .015, { col: hc }); }
        if (az() < .5) cajaF(A, 'remate', F, b0 + .1, b0 + .55, yb + .08, yb + .38, pr - .35, pr - .12, { col: [.62, .36, .26] }); } }
  }
  // la parte de atrás también tiene ventanas (es lo que más se ve desde la cámara en las casas que dan al norte)
  const opu = { '+z': '-z', '-z': '+z', '+x': '-x', '-x': '+x' }[dir], B = marcoF(opu, x0, x1, z0, z1);
  for (let p = 0; p < pisos; p++) for (let i = 0; i < nb; i++) quadF(A, 'fachadas', B, i * bw, (i + 1) * bw, p * 2.7, (p + 1) * 2.7, .02, uvC(p === 0 ? elige([FA.ciego, FA.ciego, FA.ladV[0]]) : elige([FA.ladV[0], FA.ladV[2], FA.ladV[2], FA.ciego, FA.ladV[1]])), [.94, .9, .88]);
  cajaF(A, 'ladrillo', B, 0, W, pisos * 2.7, yR + .7, -.0, .02, { col: [.94, .9, .88] });
  cajaF(A, lad ? 'ladrillo' : 'panete', F, 0, W, pisos * 2.7, yR + .7, -.0, .02, { col: pc });
  cajaF(A, 'remate', F, -.03, W + .03, yR + .7, yR + .77, -.05, .07, { col: [.82, .81, .78] });
  if (pisos >= 2) cajaF(A, 'remate', F, 0, W, 2.62, 2.78, 0, .05, { col: [.8, .79, .76] });
  if (az() < .22) tejado(A, x0, x1, z0, z1, yR, { culataC: BL }, { frente: dir, aleroF: .4 });
  else techoPlano(A, x0, x1, z0, z1, yR, { muro: lad ? 'ladrillo' : 'panete', col: pc, culataC: BL }, { frente: dir, simple: MOVIL || az() < .5 });
}
/* una manzana: casas medianeras por el borde y patios adentro */
function manzana(A, x0, x1, z0, z1, { lados = 'NSEO', huellas = false } = {}) {
  A.caja('concreto', x0, x1, -.2, -.01, z0, z1, { sin: 'pxnxpznz', col: [.86, .84, .8] });
  const prof = Math.min(13, (Math.min(x1 - x0, z1 - z0)) / 2 - .5);
  const fila = (a0, a1, f) => { let a = a0; while (a < a1 - 2) { let w = en(6, 11); if (a1 - a - w < 5) w = a1 - a; const b = Math.min(a1, a + w); f(a, b, Math.max(6, prof - en(0, 3)), [1, 2, 2, 3, 3, 3, 4, 4, 5, 6][(az() * 10) | 0]); a = b; } };
  if (lados.includes('S')) fila(x0, x1, (a, b, d, p) => casaSimple(A, a, b, z1 - d, z1, '+z', p));
  if (lados.includes('N')) fila(x0, x1, (a, b, d, p) => casaSimple(A, a, b, z0, z0 + d, '-z', p));
  const zA = lados.includes('N') ? z0 + prof : z0, zB = lados.includes('S') ? z1 - prof : z1;
  if (lados.includes('E')) fila(zA, zB, (a, b, d, p) => casaSimple(A, x1 - d, x1, a, b, '+x', p));
  if (lados.includes('O')) fila(zA, zB, (a, b, d, p) => casaSimple(A, x0, x0 + d, a, b, '-x', p));
  if (!MOVIL && x1 - x0 > 2 * prof + 6 && z1 - z0 > 2 * prof + 6) { const n = Math.floor((x1 - x0) * (z1 - z0) / 900); for (let i = 0; i < n; i++) sembrar(A, en(x0 + prof + 2, x1 - prof - 2), en(z0 + prof + 2, z1 - prof - 2), { alto: en(6, 9), copa: en(2, 3), tipo: elige(['urapan', 'jazmin', 'eucalipto', 'cipres']), densidad: .6 }); }
}

/* ---------- calles ---------- */
/* sardinel con bisel: cara a la calzada, chaflán y corona. lado: +1 si la calzada queda hacia +z (o +x) */
function sardinel(A, eje, a0, a1, c, lado, { alto = .17, ancho = .15, bis = .035 } = {}) {
  const yb = Y_CALZADA - .02, yt = Y_CALZADA + alto, cs = c, cb = c - lado * ancho, col = [.9, .89, .86];
  const P = (s, y, cc) => eje === 'x' ? [s, y, cc] : [cc, y, s];
  const n = eje === 'x' ? [0, 0, lado] : [lado, 0, 0], nt = eje === 'x' ? [0, 1, 0] : [0, 1, 0], nc = eje === 'x' ? [0, .7, lado * .7] : [lado * .7, .7, 0];
  const L = a1 - a0, m = 4;
  A.quad('concreto', [P(a0, yb, cs), P(a1, yb, cs), P(a1, yt - bis, cs), P(a0, yt - bis, cs)], [[a0 / m, 0], [a1 / m, 0], [a1 / m, .05], [a0 / m, .05]], [mulC(col, .5), mulC(col, .5), mulC(col, .82), mulC(col, .82)], n);
  { const ya = Y_CALZADA + .0035, w = .32; A.quad('aoSuelo', [P(a0, ya, cs), P(a1, ya, cs), P(a1, ya, cs + lado * w), P(a0, ya, cs + lado * w)], [[0, 0], [1, 0], [1, 1], [0, 1]], BL, [0, 1, 0]); }
  A.quad('concreto', [P(a0, yt - bis, cs), P(a1, yt - bis, cs), P(a1, yt, cs - lado * bis), P(a0, yt, cs - lado * bis)], [[a0 / m, 0], [a1 / m, 0], [a1 / m, .01], [a0 / m, .01]], mulC(col, 1.04), nc);
  A.quad('concreto', [P(a0, yt, cs - lado * bis), P(a1, yt, cs - lado * bis), P(a1, yt, cb), P(a0, yt, cb)], [[a0 / m, 0], [a1 / m, 0], [a1 / m, .04], [a0 / m, .04]], mulC(col, 1.08), nt);
  // juntas cada 1 m
  if (!MOVIL) for (let s = Math.ceil(a0) + .5; s < a1; s += 1) A.quad('cable', [P(s - .006, yt + .001, cs - lado * bis), P(s + .006, yt + .001, cs - lado * bis), P(s + .006, yt + .001, cb), P(s - .006, yt + .001, cb)], [[0, 0], [1, 0], [1, 1], [0, 1]], [.35, .35, .35], nt);
}
/* franja de pintura gastada sobre la calzada */
function pintura(A, eje, a0, a1, c, ancho, col, { trazo = 0, hueco = 0 } = {}) {
  const y = Y_CALZADA + .003, P = (s, cc) => eje === 'x' ? [s, y, cc] : [cc, y, s];
  const seg = (s0, s1) => A.quad('pinturaVia', [P(s0, c - ancho / 2), P(s1, c - ancho / 2), P(s1, c + ancho / 2), P(s0, c + ancho / 2)], [[s0 / 2, 0], [s1 / 2, 0], [s1 / 2, ancho / 2], [s0 / 2, ancho / 2]], col, [0, 1, 0]);
  if (!trazo) seg(a0, a1); else for (let s = a0; s < a1; s += trazo + hueco) seg(s, Math.min(a1, s + trazo));
}
/* calzada con asfalto, desgaste y cuneta */
function calzada(A, eje, a0, a1, c0, c1, { centro = 'doble', bordes = true } = {}) {
  const y = Y_CALZADA, P = (s, cc) => eje === 'x' ? [s, y, cc] : [cc, y, s], n = [0, 1, 0], mA = metrosDe('asfalto');
  A.quad('asfalto', [P(a0, c0), P(a1, c0), P(a1, c1), P(a0, c1)], [[a0 / mA, c0 / mA], [a1 / mA, c0 / mA], [a1 / mA, c1 / mA], [a0 / mA, c1 / mA]], BL, n);
  const yd = y + .0015, Pd = (s, cc) => eje === 'x' ? [s, yd, cc] : [cc, yd, s];
  A.quad('desgaste', [Pd(a0, c0), Pd(a1, c0), Pd(a1, c1), Pd(a0, c1)], [[a0 / 32, 0], [a1 / 32, 0], [a1 / 32, (c1 - c0) / 7], [a0 / 32, (c1 - c0) / 7]], BL, n);
  // cuneta de concreto a cada lado
  const yc = y + .002, Pc = (s, cc) => eje === 'x' ? [s, yc, cc] : [cc, yc, s];
  for (const [p, q] of [[c0, c0 + .38], [c1 - .38, c1]]) A.quad('concreto', [Pc(a0, p), Pc(a1, p), Pc(a1, q), Pc(a0, q)], [[a0 / 4, p / 4], [a1 / 4, p / 4], [a1 / 4, q / 4], [a0 / 4, q / 4]], [.82, .81, .78], n);
  const cm = (c0 + c1) / 2, AM = [.84, .68, .26], BLA = [.9, .9, .87];
  if (centro === 'doble') { pintura(A, eje, a0, a1, cm - .11, .11, AM); pintura(A, eje, a0, a1, cm + .11, .11, AM); }
  else if (centro === 'trazos') pintura(A, eje, a0, a1, cm, .12, BLA, { trazo: 3, hueco: 5 });
  if (bordes) { pintura(A, eje, a0, a1, c0 + .5, .12, BLA); pintura(A, eje, a0, a1, c1 - .5, .12, BLA); }
}
/* tapa de alcantarilla */
function tapa(A, x, z) { A.geo('hierro', geoC(.36, .38, 20), en4(x, Y_CALZADA + .004, z, 0, 1, .012), [.3, .3, .3]); A.geo('hierro', geoC(.43, .45, 20, true), en4(x, Y_CALZADA + .004, z, 0, 1, .014), [.55, .55, .55]); for (let i = -2; i <= 2; i++) A.caja('hierro', x - .3, x + .3, Y_CALZADA + .01, Y_CALZADA + .016, z + i * .11 - .02, z + i * .11 + .02, { col: [.22, .22, .22] }); }

/* ---------- la calle del frente, con todo su mobiliario ---------- */
const CARRERAS = [[-57.8, -46], [46, 57.8], [-129.8, -118], [118, 129.8]];      // franja de cada carrera (andén + calzada + andén)
const CALLES_Z = [[-43.8, -32], [44.6, 56.4], [-99.8, -88], [100, 111.8]];
const XL = 185, ZL = 175;
function tramosX(lim0, lim1, bandas) { const out = []; let a = lim0; for (const [b0, b1] of [...bandas].sort((p, q) => p[0] - q[0])) { if (b1 <= lim0 || b0 >= lim1) continue; if (b0 > a) out.push([a, b0]); a = Math.max(a, b1); } if (a < lim1) out.push([a, lim1]); return out; }
function calle(E, A) {
  const asfZ = [CALLE.calzadaZ0, CALLE.calzadaZ1];
  calzada(A, 'x', -XL, XL, ...asfZ);
  // tramos de andén entre carreras (las carreras cortan el andén con su calzada)
  const cortes = CARRERAS.map(([a, b]) => [a + 2.4, b - 2.4]);
  for (const [a0, a1] of tramosX(-XL, XL, cortes)) {
    // lado del lote: andén de loseta, franja verde y sardinel
    A.caja('loseta', a0, a1, -.2, 0, CALLE.andenZ0, CALLE.andenZ1, { sin: 'pz', col: [.98, .97, .95] });
    A.quad('tactil', [[a0, .002, 16.1], [a1, .002, 16.1], [a1, .002, 16.4], [a0, .002, 16.4]], [[a0 / .3, 0], [a1 / .3, 0], [a1 / .3, 1], [a0 / .3, 1]], [.92, .92, .92], [0, 1, 0]);
    A.caja('concreto', a0, a1, -.2, .012, CALLE.andenZ1 - .06, CALLE.andenZ1 + .04, { col: [.86, .85, .82], sin: 'nz' });
    const vado = [PORTON.x0 - 1.4, PORTON.x1 + 1.4];
    for (const [b0, b1] of tramosX(a0, a1, [vado])) { A.caja('pasto', b0, b1, -.2, -.01, CALLE.andenZ1 + .04, CALLE.calzadaZ0 - .15, { sin: 'nzpz', col: [.95, .97, .9] }); sardinel(A, 'x', b0, b1, CALLE.calzadaZ0, 1); }
    // lado del parque
    sardinel(A, 'x', a0, a1, CALLE.calzadaZ1, -1);
    A.caja('pasto', a0, a1, -.2, -.01, CALLE.calzadaZ1 + .15, CALLE.verde2Z1 - .04, { sin: 'nzpz', col: [.95, .97, .9] });
    A.caja('concreto', a0, a1, -.2, .012, CALLE.verde2Z1 - .04, CALLE.verde2Z1 + .06, { col: [.86, .85, .82], sin: 'pz' });
    A.caja('loseta', a0, a1, -.2, 0, CALLE.verde2Z1 + .06, CALLE.anden2Z1, { sin: 'nz', col: [.98, .97, .95] });
    A.quad('tactil', [[a0, .002, 27.65], [a1, .002, 27.65], [a1, .002, 27.95], [a0, .002, 27.95]], [[a0 / .3, 0], [a1 / .3, 0], [a1 / .3, 1], [a0 / .3, 1]], [.92, .92, .92], [0, 1, 0]);
  }
  // vado del portón: rampa de concreto escobillado del andén a la calzada, con aletas
  { const v0 = PORTON.x0 - 1.4, v1 = PORTON.x1 + 1.4, za = CALLE.andenZ1 + .04, zb = CALLE.calzadaZ0;
    A.quad('concreto', [[v0, 0, za], [v1, 0, za], [v1, Y_CALZADA + .01, zb], [v0, Y_CALZADA + .01, zb]], [[v0 / 1.5, 0], [v1 / 1.5, 0], [v1 / 1.5, 1], [v0 / 1.5, 1]], [.95, .94, .9], [0, 1, .12]);
    for (const [x, s] of [[v0, -1], [v1, 1]]) A.quad('concreto', [[x, -.2, za], [x, 0, za], [x, Y_CALZADA + .01, zb], [x, -.2, zb]], [[0, 0], [0, .05], [.3, .05], [.3, 0]], [.7, .7, .68], [s, 0, 0]);
    A.caja('concreto', PORTON.x0 - 1.4, PORTON.x1 + 1.4, -.2, .003, CALLE.andenZ0 + .02, CALLE.andenZ1 - .06, { sin: 'nzpz', col: [.9, .89, .86] }); }
  // carreras y calles de las otras manzanas
  for (const [b0, b1] of CARRERAS) {
    const c0 = b0 + 2.4, c1 = b1 - 2.4;
    for (const [z0, z1] of tramosX(-ZL, ZL, [[CALLE.calzadaZ0, CALLE.calzadaZ1], ...CALLES_Z.map(([a, b]) => [a + 2.4, b - 2.4])])) {
      calzada(A, 'z', z0, z1, c0, c1, { centro: 'trazos', bordes: false });
    }
    for (const [z0, z1] of tramosX(-ZL, ZL, [[CALLE.andenZ0, CALLE.anden2Z1], ...CALLES_Z])) {
      for (const [x0, x1, s] of [[b0, c0, 1], [c1, b1, -1]]) { A.caja('loseta', x0, x1, -.2, 0, z0, z1, { col: [.96, .95, .93] }); sardinel(A, 'z', z0, z1, s > 0 ? c0 : c1, s > 0 ? 1 : -1); }
    }
    // cebras y línea de pare en el cruce con la calle del lote
    for (const [zc, sg] of [[CALLE.andenZ0 - 1.5, -1], [CALLE.anden2Z1 + 1.5, 1]]) { for (let x = c0 + .5; x < c1 - .4; x += 1.0) A.quad('pinturaVia', [[x, Y_CALZADA + .003, zc - 1.2], [x + .55, Y_CALZADA + .003, zc - 1.2], [x + .55, Y_CALZADA + .003, zc + 1.2], [x, Y_CALZADA + .003, zc + 1.2]], [[0, 0], [.27, 0], [.27, 1.2], [0, 1.2]], [.95, .95, .92], [0, 1, 0]);
      pintura(A, 'x', c0, c1, zc + sg * 1.8, .3, [.95, .95, .92]); }
  }
  for (const [b0, b1] of CALLES_Z) {
    const c0 = b0 + 2.4, c1 = b1 - 2.4; calzada(A, 'x', -XL, XL, c0, c1, { centro: 'trazos', bordes: false });
    for (const [x0, x1] of tramosX(-XL, XL, CARRERAS.map(([a, b]) => [a + 2.4, b - 2.4]))) for (const [z0, z1, s] of [[b0, c0, 1], [c1, b1, -1]]) { A.caja('loseta', x0, x1, -.2, 0, z0, z1, { col: [.96, .95, .93] }); sardinel(A, 'x', x0, x1, s > 0 ? c0 : c1, s > 0 ? 1 : -1); }
  }
  // sumideros: rejilla de hierro en la cuneta y boca en el sardinel
  for (const [x, z] of SUMIDEROS) {
    const s = new THREE.Group(); s.position.set(x, Y_CALZADA, z); s.userData.sumidero = true; s.name = 'sumidero';
    A.caja('concreto', x - .6, x + .6, Y_CALZADA, Y_CALZADA + .012, CALLE.calzadaZ0 + .01, CALLE.calzadaZ0 + .56, { col: [.7, .69, .66] });
    A.caja('hierro', x - .5, x + .5, Y_CALZADA + .012, Y_CALZADA + .02, CALLE.calzadaZ0 + .06, CALLE.calzadaZ0 + .5, { col: [.12, .12, .13] });
    for (let i = 0; i < 9; i++) A.caja('hierro', x - .45 + i * .1125 - .022, x - .45 + i * .1125 + .022, Y_CALZADA + .02, Y_CALZADA + .028, CALLE.calzadaZ0 + .08, CALLE.calzadaZ0 + .48, { col: [.3, .3, .31] });
    A.caja('hierro', x - .55, x + .55, Y_CALZADA + .0, Y_CALZADA + .1, CALLE.calzadaZ0 - .005, CALLE.calzadaZ0 + .002, { col: [.05, .05, .05] });
    E.s.add(s); E.sumideros.push(s);
  }
  for (const [x, z] of [[-40, 21.4], [-12, 23.3], [15, 21.6], [36, 23.6], [-70, 21.6], [72, 23.4]]) tapa(A, x, z);
  // postes de energía de concreto con crucetas, aisladores, transformador y cables en catenaria
  const zP = CALLE.verde2Z1 - .4, postes = [];
  for (let x = CALLE.x0 + 6; x < CALLE.x1; x += 28) {
    const gc = [.78, .77, .74];
    A.geo('concreto', geoC(.14, .24, 12), en4(x, 5, zP, 0, 1, 10), gc);
    A.geo('concreto', geoC(.26, .3, 10), en4(x, .12, zP, 0, 1, .24), [.7, .69, .66]);
    A.caja('concreto', x - .07, x + .07, 9.05, 9.2, zP - 1.0, zP + 1.0, { col: gc }); A.caja('concreto', x - .06, x + .06, 7.9, 8.03, zP - .65, zP + .65, { col: gc });
    for (const dz of [-.85, -.3, .3, .85]) { A.geo('pintura', geoC(.035, .05, 8), en4(x, 9.29, zP + dz, 0, 1, .18), [.88, .9, .92]); A.geo('pintura', geoC(.06, .06, 10), en4(x, 9.31, zP + dz, 0, 1, .03), [.8, .82, .84]); }
    for (const dz of [-.5, .5]) A.geo('pintura', geoC(.04, .04, 8), en4(x, 8.12, zP + dz, 0, 1, .14), [.25, .25, .25]);
    tubo(A, 'hierro', [x, 8.3, zP - .02], [x, 9.0, zP - .9], .015, .015, 4, [.5, .5, .5]); tubo(A, 'hierro', [x, 8.3, zP + .02], [x, 9.0, zP + .9], .015, .015, 4, [.5, .5, .5]);
    if (x === 28 || x === -56) { A.geo('pintura', geoC(.38, .38, 16), en4(x - .45, 7.0, zP, 0, 1, 1.1), [.6, .62, .62]); A.geo('pintura', geoC(.4, .4, 16), en4(x - .45, 7.58, zP, 0, 1, .06), [.5, .52, .52]); A.caja('hierro', x - .25, x - .08, 6.6, 7.3, zP - .08, zP + .08, { col: [.4, .4, .4] }); }
    A.geo('hierro', geoC(.022, .022, 6), en4(x, 6.4, zP, 0, 1, .9, 1, 0, Math.PI / 2), [.3, .3, .3]);
    A.quad('pintura', [[x + .21, 2.2, zP - .12], [x + .21, 2.2, zP + .12], [x + .21, 2.5, zP + .12], [x + .21, 2.5, zP - .12]], [[0, 0], [1, 0], [1, 1], [0, 1]], [.95, .82, .15], [1, 0, 0]);
    postes.push(x); huella('poste ' + x.toFixed(0), x - .2, x + .2, CALLE.verde2Z1 - .6, CALLE.verde2Z1 - .2);
  }
  const cat = (a, b, sag, r = .014, n = 18) => { const pts = []; for (let k = 0; k <= n; k++) { const t = k / n; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t)); } A.geo('cable', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, r, 4)); };
  for (let i = 0; i < postes.length - 1; i++) { const a = postes[i], b = postes[i + 1];
    for (const dz of [-.85, .3, .85]) cat([a, 9.38, zP + dz], [b, 9.38, zP + dz], .55, .013);
    for (const dz of [-.5, .5]) cat([a, 8.2, zP + dz], [b, 8.2, zP + dz], .7, .018);
    for (const [dy, dz, sg] of [[6.4, -.12, .9], [6.32, .08, 1.02]]) cat([a, dy, zP + dz], [b, dy, zP + dz], sg, .022);
  }
  // acometidas: del poste a las casas de enfrente, cruzando la calle por encima de todo
  for (const [px, cx, cz, cy] of [[-28, -33, 15.05, 5.6], [-56, -42, 15.05, 6.3], [28, 33.5, 15.05, 5.6], [56, 42, 15.05, 8.8]]) cat([px, 6.4, zP], [cx, cy, cz], .35, .012);
  // luminarias LED de brazo curvo (lado del lote)
  const gal = [.62, .64, .66];
  for (const x of [-30, -8.5, 9, 30, -66, 66, -84, 84]) {
    const z = CALLE.calzadaZ0 - .45;
    A.caja('concreto', x - .25, x + .25, -.05, .06, z - .25, z + .25, { col: [.75, .74, .7] }); A.caja('hierro', x - .14, x + .14, .06, .08, z - .14, z + .14, { col: gal });
    A.geo('hierro', geoC(.1, .16, 12), en4(x, 4.05, z, 0, 1, 8), gal); A.geo('hierro', geoC(.19, .19, 12), en4(x, .5, z, 0, 1, .9), mulC(gal, .9));
    const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 7.6, z), new THREE.Vector3(x, 8.15, z + .25), new THREE.Vector3(x, 8.3, z + .9), new THREE.Vector3(x, 8.3, z + 1.7)]);
    A.geo('hierro', new THREE.TubeGeometry(curva, 12, .045, 8), null, gal);
    A.caja('hierro', x - .2, x + .2, 8.2, 8.36, z + 1.55, z + 2.25, { col: [.42, .44, .46] });
    A.caja('led', x - .15, x + .15, 8.185, 8.2, z + 1.62, z + 2.18, {});
    huella('luminaria ' + x, x - .15, x + .15, CALLE.calzadaZ0 - .6, CALLE.calzadaZ0 - .3);
  }
  // hidrante y señales
  { const x = -35.6, z = 17.95; A.geo('pintura', geoC(.12, .14, 12), en4(x, .4, z, 0, 1, .8), [.95, .78, .12]); A.geo('pintura', new THREE.SphereGeometry(.13, 12, 8, 0, 6.283, 0, 1.6), en4(x, .8, z), [.95, .78, .12]); A.geo('pintura', geoC(.05, .05, 8), en4(x, .55, z, 0, 1, .42, 1, 0, Math.PI / 2), [.85, .2, .15]); huella('hidrante', x - .2, x + .2, z - .2, z + .2); }
  const senal = (x, z, txt, fondo, borde) => { A.geo('hierro', geoC(.03, .03, 8), en4(x, 1.3, z, 0, 1, 2.6), [.6, .62, .64]); const g = new THREE.Mesh(new THREE.CircleGeometry(.32, 24), mat({ map: texTexto('senal-' + txt, 128, 128, fondo, [{ t: txt, s: 54, y: 66, c: '#111', b: true }], { borde }), roughness: .5 })); g.position.set(x, 2.45, z + .035); g.castShadow = true; senales.push(g); huella('señal ' + txt, x - .1, x + .1, z - .1, z + .1); };
  const senales = [];
  senal(40.5, 26.25, '30', '#ffffff', '#c8302a'); senal(-62.5, 17.95, 'PARE', '#c8302a', '#ffffff');
  return senales;
}

/* ---------- el barrio: casas, patios y el parque ---------- */
function barrio(E, A) {
  const extras = [];
  // costado occidental (frente a la calle)
  casa(A, { x0: -46, x1: -37, z0: -6, z1: 15, pisos: 3, estilo: 1, nombre: 'casa O3' }, extras);
  casa(A, { x0: -37, x1: -28.4, z0: -10, z1: 15, pisos: 2, estilo: 3, cubierta: 'teja', nombre: 'casa O2' }, extras);
  casa(A, { x0: -28.4, x1: -20.25, z0: -15, z1: 15, pisos: 4, estilo: 0, balcon: false, nombre: 'casa O1' }, extras);
  // costado oriental
  casa(A, { x0: 20.25, x1: 28, z0: -15, z1: 15, pisos: 1, estilo: 4, cubierta: 'teja', nombre: 'casa E1' }, extras);
  casa(A, { x0: 28, x1: 37, z0: -8, z1: 15, pisos: 2, estilo: 5, cubierta: 'teja', nombre: 'casa E2' }, extras);
  casa(A, { x0: 37, x1: 46, z0: -4, z1: 15, pisos: 5, estilo: 2, esquina: true, nombre: 'casa E3' }, extras);
  // fondo: casas que dan a la otra calle, de espaldas al lote
  casa(A, { x0: -20.25, x1: -10, z0: -32, z1: -15.25, pisos: 3, estilo: 3, frente: -1, nombre: 'casa N1' }, extras);
  casa(A, { x0: -10, x1: 2, z0: -30, z1: -15.25, pisos: 5, estilo: 0, frente: -1, nombre: 'casa N2' }, extras);
  casa(A, { x0: 2, x1: 11, z0: -28, z1: -15.25, pisos: 2, estilo: 1, frente: -1, cubierta: 'teja', nombre: 'casa N3' }, extras);
  casa(A, { x0: 11, x1: 20.25, z0: -30, z1: -15.25, pisos: 4, estilo: 4, frente: -1, nombre: 'casa N4' }, extras);
  // detrás de las casas de los costados: casas que dan a la calle de atrás y patios con tapias, ropas y algún árbol
  const atras = [[-46, -37, -6], [-37, -28.4, -10], [-28.4, -20.25, -15], [20.25, 28, -15], [28, 37, -8], [37, 46, -4]];
  for (const [a, b, zf] of atras) {
    const zc = Math.min(zf - 3, -18), pis = elige([2, 3, 3, 4]);
    casaSimple(A, a, b, -32, zc, '-z', pis); huella('casa fondo ' + a, a, b, -32, zc);
    if (zf - zc > 1) { A.caja('concreto', a, b, -.2, .01, zc, zf, { sin: 'pxnxpznz', col: [.8, .78, .74] });
      for (const x of [a + .08, b - .08]) A.caja('culata', x - .08, x + .08, 0, 2.4, zc, zf, { ao: true });
      if (zf - zc > 4 && az() < .8) { const z = (zc + zf) / 2; for (const x of [a + .6, b - .6]) tubo(A, 'hierro', [x, 0, z], [x, 1.9, z], .02, .02, 5, [.5, .5, .5]); tubo(A, 'cable', [a + .6, 1.85, z], [b - .6, 1.85, z], .006, .006, 3);
        for (let x = a + .9; x < b - .9; x += en(.4, .7)) { const w = en(.25, .45), h = en(.3, .7); A.caja('pintura', x, x + w, 1.85 - h, 1.85, z - .01, z + .01, { col: elige([[.85, .2, .2], [.2, .35, .7], [.95, .95, .92], [.95, .75, .2], [.3, .6, .4]]) }); } }
      if (zf - zc > 6 && az() < .7) sembrar(A, (a + b) / 2 + en(-1, 1), (zc + zf) / 2 + en(-1.5, 1.5), { alto: en(5, 7), copa: en(1.6, 2.2), tipo: elige(['jazmin', 'urapan', 'chicala']), densidad: .8 });
      if (zf - zc > 5) { const zz = zc + .1; A.caja('culata', a + .2, a + 2.4, 0, 2.3, zz, zz + 1.8, { ao: true }); A.quad('teja', [[a + .1, 2.3, zz + 1.95], [a + 2.5, 2.3, zz + 1.95], [a + 2.5, 2.6, zz - .05], [a + .1, 2.6, zz - .05]], [[0, 0], [1.5, 0], [1.5, 1.3], [0, 1.3]], [.75, .78, .82], [0, 1, .15]); } }
  }
  // antejardines de las casas del fondo hacia la calle de atrás
  for (const [a, b, z] of [[-10, 2, -30], [2, 11, -28], [11, 20.25, -30]]) { A.caja('pasto', a, b, -.2, .01, -32, z, { sin: 'pxnxpznz' }); for (let x = a + .1; x < b; x += .12) A.caja('hierro', x - .01, x + .01, 0, .9, -31.95, -31.93, { col: [.15, .15, .16] }); arbusto(A, (a + b) / 2, (z - 32) / 2 + -0, .7, 'jazmin'); }
  A.caja('concreto', -46, 46, -.2, -.004, -32, 15, { sin: 'pxnxpznz', col: [.82, .8, .76] });
  letreros(E.s, extras);
  // frente de la calle: un parque de barrio (bajo, para no tapar la obra)
  parque(E, A);
  // manzanas de alrededor (para que el barrio siga hasta el horizonte)
  const xs = [[-XL, -129.8], [-118, -57.8], [-46, 46], [57.8, 118], [129.8, XL]], zs = [[-ZL, -99.8], [-88, -43.8], [-32, 15], [29.2, 44.6], [56.4, 100], [111.8, ZL]];
  for (const [x0, x1] of xs) for (const [z0, z1] of zs) {
    if (x0 === -46 && (z0 === -32 || z0 === 29.2)) continue;
    if (MOVIL && (Math.abs(x0) > 120 || Math.abs(z0) > 95)) { A.caja('concreto', x0, x1, -.2, -.01, z0, z1, { sin: 'pxnxpznz', col: [.8, .78, .74] }); continue; }
    manzana(A, x0, x1, z0, z1, { lados: z0 === 29.2 ? 'NSEO' : 'NSEO' });
  }
}
function parque(E, A) {
  const z0 = CALLE.anden2Z1, z1 = 44.6, x0 = -46, x1 = 46;
  A.caja('pasto', x0, x1, -.2, .0, z0, z1, { sin: 'pxnxpznz', col: [1, 1, 1] });
  // senderos con bordillo
  const sendero = (a0, a1, b0, b1) => { A.caja('concreto', a0, a1, -.1, .025, b0, b1, { col: [1.0, .97, .92] }); };
  const zs = 33.2; sendero(x0, x1, zs - .9, zs + .9);
  for (const x of [-30, 0, 30]) sendero(x - .9, x + .9, zs + .9, z1);
  // bancas de madera con patas de concreto
  for (const x of [-40, -24, -12, 8, 20, 38]) { const z = zs - 1.25;
    for (const dx of [-.7, .7]) A.caja('concreto', x + dx - .07, x + dx + .07, 0, .42, z - .25, z + .22, { col: [.75, .74, .71] });
    for (let k = 0; k < 4; k++) A.caja('madera', x - .85, x + .85, .42, .46, z - .2 + k * .11, z - .2 + k * .11 + .09, { col: [.85, .62, .42] });
    for (let k = 0; k < 3; k++) A.caja('madera', x - .85, x + .85, .55 + k * .12, .64 + k * .12, z - .27, z - .23, { col: [.85, .62, .42] });
    huella('banca ' + x, x - .85, x + .85, z - .3, z + .25);
    // caneca al lado
    if (x === -24 || x === 20) { A.geo('pintura', geoC(.22, .2, 14, true), en4(x + 1.4, .45, z, 0, 1, .7), [.15, .45, .25]); A.geo('hierro', geoC(.03, .03, 6), en4(x + 1.4, .45, z - .26, 0, 1, .9), [.3, .3, .3]); huella('caneca ' + x, x + 1.15, x + 1.65, z - .3, z + .25); }
  }
  // faroles del parque
  for (const x of [-36, -6, 14, 42]) { const z = zs + 1.3;
    A.geo('hierro', geoC(.05, .08, 10), en4(x, 1.8, z, 0, 1, 3.6), [.12, .13, .14]); A.geo('hierro', geoC(.12, .16, 10), en4(x, .2, z, 0, 1, .4), [.12, .13, .14]);
    A.geo('led', geoC(.14, .1, 10), en4(x, 3.75, z, 0, 1, .3)); A.geo('hierro', new THREE.ConeGeometry(.22, .2, 10), en4(x, 4.0, z), [.12, .13, .14]);
    huella('farol ' + x, x - .15, x + .15, z - .15, z + .15); }
  // cancha múltiple
  { const c0 = 6, c1 = 26, d0 = 35.4, d1 = 44.2;
    A.caja('concreto', c0 - .3, c1 + .3, -.1, .03, d0 - .3, d1 + .3, { col: [.8, .79, .76] });
    // bordillo de concreto alrededor (la cancha queda en su cajón) y sombra de contacto por dentro
    for (const [a0, a1, b0, b1] of [[c0 - .42, c1 + .42, d0 - .42, d0 - .2], [c0 - .42, c1 + .42, d1 + .2, d1 + .42], [c0 - .42, c0 - .2, d0 - .2, d1 + .2], [c1 + .2, c1 + .42, d0 - .2, d1 + .2]]) A.caja('concreto', a0, a1, -.1, .13, b0, b1, { col: [.86, .85, .82] });
    aoCaja(A, c1 + .2, c0 - .2, d1 + .2, d0 - .2, .5, .033);
    A.quad('cancha', [[c0, .031, d1], [c1, .031, d1], [c1, .031, d0], [c0, .031, d0]], [[0, 0], [1, 0], [1, 1], [0, 1]], BL, [0, 1, 0]);
    for (const [x, s] of [[c0 + .9, -1], [c1 - .9, 1]]) { const zc = (d0 + d1) / 2, gc = [.95, .95, .95];
      for (const dz of [-1.5, 1.5]) tubo(A, 'pintura', [x, 0, zc + dz], [x, 2.0, zc + dz], .045, .045, 8, gc); tubo(A, 'pintura', [x, 2.0, zc - 1.5], [x, 2.0, zc + 1.5], .045, .045, 8, gc);
      A.quad('malla', [[x + s * .9, 0, zc - 1.5], [x + s * .9, 0, zc + 1.5], [x, 2.0, zc + 1.5], [x, 2.0, zc - 1.5]], [[0, 0], [12, 0], [12, 9], [0, 9]], [.8, .8, .8], null);
      huella('arco ' + x, x - .1 + (s > 0 ? 0 : -.9), x + .1 + (s > 0 ? .9 : 0), zc - 1.6, zc + 1.6); }
    for (const x of [c0 - .25, c1 + .25]) { for (let z = d0 - .25; z <= d1 + .25; z += 2.2) tubo(A, 'hierro', [x, 0, z], [x, 4, z], .03, .03, 6, [.45, .46, .48]); A.quad('malla', [[x, .05, d0 - .25], [x, .05, d1 + .25], [x, 4, d1 + .25], [x, 4, d0 - .25]], [[0, 0], [(d1 - d0) * 4, 0], [(d1 - d0) * 4, 16], [0, 16]], [.42, .44, .46], [x < 16 ? -1 : 1, 0, 0]); A.quad('mallaVelo', [[x, .05, d0 - .25], [x, .05, d1 + .25], [x, 4, d1 + .25], [x, 4, d0 - .25]], [[0, 0], [1, 0], [1, 1], [0, 1]], BL, [x < 16 ? -1 : 1, 0, 0]); tubo(A, 'hierro', [x, 2, d0 - .25], [x, 2, d1 + .25], .02, .02, 6, [.45, .46, .48]); }
    for (let x = c0 - .25; x <= c1 + .25; x += 2.5) tubo(A, 'hierro', [x, 0, d1 + .25], [x, 4, d1 + .25], .03, .03, 6, [.45, .46, .48]);
    A.quad('malla', [[c0 - .25, .05, d1 + .25], [c1 + .25, .05, d1 + .25], [c1 + .25, 4, d1 + .25], [c0 - .25, 4, d1 + .25]], [[0, 0], [(c1 - c0) * 4, 0], [(c1 - c0) * 4, 16], [0, 16]], [.42, .44, .46], [0, 0, 1]); A.quad('mallaVelo', [[c0 - .25, .05, d1 + .25], [c1 + .25, .05, d1 + .25], [c1 + .25, 4, d1 + .25], [c0 - .25, 4, d1 + .25]], [[0, 0], [1, 0], [1, 1], [0, 1]], BL, [0, 0, 1]); tubo(A, 'hierro', [c0 - .25, 2, d1 + .25], [c1 + .25, 2, d1 + .25], .02, .02, 6, [.45, .46, .48]);
    for (const x of [c0 - .25, c1 + .25]) tubo(A, 'hierro', [x, 4, d0 - .25], [x, 4, d1 + .25], .025, .025, 6, [.45, .46, .48]);
    tubo(A, 'hierro', [c0 - .25, 4, d1 + .25], [c1 + .25, 4, d1 + .25], .025, .025, 6, [.45, .46, .48]);
    huella('cancha', c0 - .4, c1 + .4, d0 - .4, d1 + .4, { tipo: 'suelo' }); }
  // juegos infantiles sobre piso de caucho
  { const a0 = -26, a1 = -14, b0 = 37, b1 = 43;
    A.caja('caucho', a0, a1, -.1, .035, b0, b1, { col: [.82, .35, .22] });
    const r = [.85, .2, .15], am = [.98, .78, .12], az_ = [.15, .45, .8], ve = [.25, .6, .3];
    for (const [x, z] of [[-24, 38.5], [-22.6, 38.5], [-24, 39.9], [-22.6, 39.9]]) tubo(A, 'pintura', [x, 0, z], [x, 2.6, z], .05, .05, 8, am);
    A.caja('pintura', -24.1, -22.5, 1.3, 1.4, 38.4, 40, { col: az_ }); A.quad('pintura', [[-24.2, 2.6, 38.4], [-22.4, 2.6, 38.4], [-23.3, 3.3, 39.2], [-23.3, 3.3, 39.2]], [[0, 0], [1, 0], [.5, 1], [.5, 1]], r, [0, 1, -1]); A.quad('pintura', [[-22.4, 2.6, 40], [-24.2, 2.6, 40], [-23.3, 3.3, 39.2], [-23.3, 3.3, 39.2]], [[0, 0], [1, 0], [.5, 1], [.5, 1]], r, [0, 1, 1]);
    A.quad('pintura', [[-22.5, 2.6, 38.4], [-22.5, 2.6, 40], [-23.3, 3.3, 39.2], [-23.3, 3.3, 39.2]], [[0, 0], [1, 0], [.5, 1], [.5, 1]], mulC(r, .85), [1, 1, 0]); A.quad('pintura', [[-24.1, 2.6, 40], [-24.1, 2.6, 38.4], [-23.3, 3.3, 39.2], [-23.3, 3.3, 39.2]], [[0, 0], [1, 0], [.5, 1], [.5, 1]], mulC(r, .85), [-1, 1, 0]);
    A.quad('pintura', [[-22.5, 1.4, 38.75], [-22.5, 1.4, 39.65], [-19.8, .3, 39.65], [-19.8, .3, 38.75]], [[0, 0], [1, 0], [1, 1], [0, 1]], az_, null);
    for (const z of [38.7, 39.7]) A.caja('pintura', -22.55, -19.8, .3, 1.55, z - .04, z, { col: az_, sin: 'pyny' });
    for (let y = .3; y < 1.3; y += .3) A.caja('pintura', -24.6, -24.0, y, y + .04, 38.6, 39.8, { col: ve });
    // columpios
    for (const x of [-18.5, -15]) { tubo(A, 'pintura', [x, 0, 38], [x, 2.4, 39], .05, .05, 8, ve); tubo(A, 'pintura', [x, 0, 40], [x, 2.4, 39], .05, .05, 8, ve); }
    tubo(A, 'pintura', [-18.5, 2.4, 39], [-15, 2.4, 39], .05, .05, 8, ve);
    for (const x of [-17.6, -15.9]) { for (const dx of [-.22, .22]) tubo(A, 'hierro', [x + dx, 2.4, 39], [x + dx, .5, 39], .008, .008, 4, [.6, .6, .6]); A.caja('caucho', x - .28, x + .28, .45, .5, 38.85, 39.15, { col: [.15, .15, .15] }); }
    huella('juegos', -24.8, -14.6, 37.8, 40.4); }
  // árboles del parque (lejos de la calle para no tapar la obra), arbustos y pasto corto
  const ocupado = (x, z, m = 0) => (z < zs + 1.5 + m) || (Math.abs(x + 30) < 1.6 + m || Math.abs(x) < 1.6 + m || Math.abs(x - 30) < 1.6 + m) || (x > 5 - m && x < 27 + m && z > 34.8 - m) || (x > -27 - m && x < -13.5 - m && z > 36.5 - m) || Math.abs(x - 42) < 1 && z < 35.5;
  const tipos = ['urapan', 'jazmin', 'eucalipto', 'urapan', 'jazmin', 'cipres', 'urapan', 'eucalipto'];
  let n = 0;
  for (let i = 0; i < 400 && n < (MOVIL ? 9 : 15); i++) { const x = en(x0 + 2, x1 - 2), z = en(36.2, z1 - 1.8); if (ocupado(x, z, 1.6) || ARBOLES.some(a => Math.hypot(a.x - x, a.z - z) < 5.2)) continue;
    const tipo = tipos[n % tipos.length]; arbolH(A, x, z, { alto: tipo === 'cipres' ? en(8, 11) : en(6, 9.5), copa: tipo === 'cipres' ? en(1.6, 2) : en(2.4, 3.3), tipo }); n++; }
  for (let i = 0; i < 60; i++) { const x = en(x0 + 1, x1 - 1), z = en(z0 + .8, z1 - .6); if (ocupado(x, z, .8) && z > zs - 1.5) continue; if (z > zs - 1.6 && z < zs + 1.6) continue; if (ARBOLES.some(a => Math.hypot(a.x - x, a.z - z) < 1.5)) continue; if (z < zs - 2.3 && z > z0 + .2 && i % 3) arbusto(A, x, z, en(.35, .6), elige(['jazmin', 'urapan'])); }
  if (!MOVIL) E.s.add(pastoAlto(x0, x1, z0 + .2, z1, 7000, (x, z) => (z > zs - 1 && z < zs + 1) || Math.abs(x + 30) < 1 || Math.abs(x) < 1 || Math.abs(x - 30) < 1 || (x > 5.6 && x < 26.4 && z > 35) || (x > -26.2 && x < -13.8 && z > 36.8), 0x637640, { alto: .13, sombra: false, hojas: 5, tramos: 1 }));
}

/* ---------- el lote antes de la obra ---------- */
export function lote(E) {
  materiales();
  const g = new THREE.Group(); g.name = 'lote';
  const { x0, x1, z0, z1 } = LOTE, A = new Acum();
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: sueloLote().map, normalMap: sueloLote().normal, normalScale: new THREE.Vector2(1.2, 1.2), roughness: .97 })); p.position.set((x0 + x1) / 2, .005, (z0 + z1) / 2); p.receiveShadow = true; g.add(p); }   // una sola vez sobre todo el lote
  // muros medianeros (de los vecinos) por dentro del lote: ladrillo con remate, manchas de humedad al pie
  for (const [a, b, c, d] of [[x0, x0 + .25, z0, z1], [x1 - .25, x1, z0, z1], [x0, x1, z0, z0 + .25]]) {
    A.caja('culata', a, b, 0, 2.6, c, d, { ao: true }); A.caja('remate', a - .03, b + .03, 2.6, 2.68, c, d, { col: [.78, .77, .74] });
    huella('medianera ' + a, a, b, c, d, { grupo: 'medianera' });
  }
  // sombra de contacto al pie de las medianeras, por dentro del lote
  aoTira(A, x0 + .25, z1, x0 + .25, z0 + .25, 1, 0, .9, .009); aoTira(A, x1 - .25, z0 + .25, x1 - .25, z1, -1, 0, .9, .009); aoTira(A, x0 + .25, z0 + .25, x1 - .25, z0 + .25, 0, 1, .9, .009);
  for (let x = x0 + 3; x < x1; x += 3.2) A.caja('culata', x - .14, x + .14, 0, 2.6, z0 + .25, z0 + .33, { ao: true });   // columnetas de amarre
  for (const xx of [x0, x1]) for (let z = z0 + 3; z < z1 - 1; z += 3.2) A.caja('culata', xx === x0 ? x0 + .25 : x1 - .33, xx === x0 ? x0 + .33 : x1 - .25, 0, 2.6, z - .14, z + .14, { ao: true });
  // malla vieja del frente, con portón de dos hojas abierto
  const malla = new THREE.Group(); malla.name = 'mallaVieja';
  const tuboM = mat({ color: 0x6f7378, roughness: .55, metalness: .6 }), oxido = mat({ color: 0x7b5a3e, roughness: .8, metalness: .3 });
  const mMalla = mat({ map: TX.malla(), transparent: true, alphaTest: .45, side: THREE.DoubleSide, roughness: .6, metalness: .5 });
  for (const [a, b] of [[x0 + .25, PORTON.x0], [PORTON.x1, x1 - .25]]) {
    const n = Math.ceil((b - a) / 2.5);
    for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; const p = cil(.04, .04, 2.1, i % 3 ? tuboM : oxido, x, 1.05, z1 - .12, 8); malla.add(p); }
    malla.add(cil(.025, .025, b - a, tuboM, (a + b) / 2, 2.05, z1 - .12, 6).rotateZ(Math.PI / 2));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(b - a, 1.95), mMalla); const uv = p.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (b - a) / .25 * .25, uv.getY(i) * 1.95 / .25 * .25); p.position.set((a + b) / 2, 1.0, z1 - .12); p.castShadow = true; malla.add(p);
    huella('malla vieja ' + a, a, b, z1 - .2, z1 - .05, { grupo: 'malla' });
  }
  for (const [lado, x] of [[-1, PORTON.x0], [1, PORTON.x1]]) {
    const h = new THREE.Group(); h.position.set(x, 0, z1 - .12); const w = (PORTON.x1 - PORTON.x0) / 2;
    h.add(cil(.035, .035, 1.9, tuboM, -lado * w, 1, 0, 8)); h.add(cil(.025, .025, w, tuboM, -lado * w / 2, 1.95, 0, 6).rotateZ(Math.PI / 2)); h.add(cil(.025, .025, w, tuboM, -lado * w / 2, .1, 0, 6).rotateZ(Math.PI / 2));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.85), mMalla); p.position.set(-lado * w / 2, 1.02, 0); p.castShadow = true; h.add(p);
    h.rotation.y = lado * -1.35; malla.add(h);
    huella('hoja portón ' + lado, x - (lado < 0 ? 0 : .3), x + (lado < 0 ? .3 : 0), z1 - w - .1, z1 - .05, { grupo: 'malla' });
  }
  // aviso de ventas sobre la malla
  const av = new THREE.Group(); av.name = 'avisoVentas'; av.position.set(3, 0, z1 - .3);
  av.add(caja(4.2, 2.2, .06, mat({ map: texTexto('ventas', 512, 270, '#2d5b1c', [{ t: 'PRÓXIMAMENTE', s: 30, y: 50, c: '#cfe7b8', b: true }, { t: 'Altos del Parque', s: 54, y: 118, b: true }, { t: '52 apartamentos · Sala de ventas', s: 26, y: 180 }, { t: 'Constructora (proyecto de ejemplo)', s: 20, y: 230, c: '#cfe7b8' }]), roughness: .6 }), 0, 2.9, 0));
  // estructura de la valla: parales de perfil, travesaños, riostras y dados de concreto
  const perfil = mat({ color: 0x4a4e52, roughness: .5, metalness: .6 }), dado = mat({ map: TX.concreto(), color: 0xc9c5bc, roughness: .9 });
  for (const x of [-1.6, 1.6]) { av.add(caja(.1, 4.05, .1, perfil, x, 2.02, -.1)); av.add(caja(.34, .22, .34, dado, x, .11, -.1)); const r = caja(.05, 1.9, .05, perfil, x, .95, -.62); r.rotation.x = -.5; av.add(r); av.add(caja(.22, .14, .22, dado, x, .07, -1.05)); }
  for (const y of [2.2, 3.6]) av.add(caja(3.4, .06, .05, perfil, 0, y, -.08));
  av.add(caja(4.26, .05, .1, perfil, 0, 4.02, 0)); av.add(caja(4.26, .05, .1, perfil, 0, 1.78, 0));
  av.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.add(av); huella('aviso de ventas', 1.2, 4.8, z1 - .5, z1 - .2, { grupo: 'malla' });
  g.add(malla);
  // el árbol que se conserva
  arbolH(A, ARBOL_LOTE.x, ARBOL_LOTE.z, { alto: 9.5, copa: 3.7, tipo: 'urapan' });
  g.add(A.mallas('lote fijo'));
  // pasto del lote: matas por instancias, más ralo en la trocha del portón y en las calvas
  const evitar = (x, z) => Math.hypot(x - ARBOL_LOTE.x, z - ARBOL_LOTE.z) < .6;
  const ondas = (x, z) => .5 + .28 * Math.sin(x * .23 + z * .17) * Math.cos(z * .31 - x * .11) + .22 * Math.sin(x * .61 + 1.3) * Math.sin(z * .53 + .4);
  // el pasto se abre donde el suelo pintó tierra (calvas, rodadas, sendero): el mismo borde roto, sin círculos
  const dens = (x, z) => { const borde = Math.min(x - x0, x1 - x, z - z0) < 1.2 ? 1.25 : 1; const n = .82 + .3 * (ondas(x, z) - .5), t = tierraEn(x, z);
    return Math.min(1, Math.max(0, n * borde * Math.max(.03, 1 - t * 1.35))); };
  // color por zonas: verde jugoso junto a los muros y en lo húmedo, pajizo en lo seco y lo pisado
  const cVerde = new THREE.Color(0x6c8a3a), cPaja = new THREE.Color(0xa69a5a), cOscuro = new THREE.Color(0x4f6e2c);
  const colorEn = (x, z, c) => { const seco = Math.min(1, Math.max(0, ondas(x * .7 + 9, z * .7 - 4) * 1.5 - .45 + tierraEn(x, z) * .8)), humedo = Math.max(0, 1 - Math.min(x - x0, x1 - x, z - z0) / 2.2);
    c.copy(cVerde).lerp(cPaja, seco * .85).lerp(cOscuro, humedo * .7); };
  const altoEn = (x, z) => (.75 + .5 * ondas(x * 1.3, z * 1.3) + Math.max(0, 1 - Math.min(x - x0, x1 - x, z - z0) / 1.5) * .45) * (1 - .5 * tierraEn(x, z));
  const pasto = pastoAlto(x0 + .4, x1 - .4, z0 + .4, z1 - .4, MOVIL ? 5000 : 18000, evitar, 0x8a9a52, { alto: .34, densidad: dens, sombra: false, hojas: MOVIL ? 5 : 7, colorEn, altoEn }); pasto.name = 'pastoLote'; g.add(pasto);
  // matas sueltas (se esconden cuando algo se construye encima)
  const matas = new THREE.Group(); matas.name = 'matas';
  const sitios = [[-17, -12, .8], [17, -12.5, .9], [18, 3, .7], [-18.5, -2, .6], [8, -13.6, .7], [-3, -13.5, .6], [-19, 8, .5], [19, -6, .55], [-12, -14, .5], [12, -14.1, .45], [19.1, 13.6, .5], [-19.2, 13.5, .45], [-6, 13.9, .4], [6, 14, .5], [14, -14, .5]];
  // maleza contra las medianeras (lo que crece donde nadie corta)
  for (let i = 0; i < (MOVIL ? 10 : 26); i++) { const lado = i % 3, t = en(.04, .96); const x = lado === 0 ? x0 + en(.45, .9) : lado === 1 ? x1 - en(.45, .9) : x0 + t * (x1 - x0), z = lado === 2 ? z0 + en(.45, .9) : z0 + t * (z1 - z0) * .9;
    if (Math.hypot(x - ARBOL_LOTE.x, z - ARBOL_LOTE.z) < 3.5) continue; sitios.push([x, z, en(.28, .5)]); }
  for (const [x, z, r] of sitios) { const B = new Acum(); if (r < .52 && az() < .8) maleza(B, r); else arbusto(B, 0, 0, r, az() < .5 ? 'urapan' : 'jazmin'); const m = B.mallas('mata'); m.position.set(x, 0, z); m.traverse(o => { if (o.isMesh) o.castShadow = true; }); matas.add(m); }
  g.add(matas);
  E.s.add(g); E.lote = g; E.pasto = pasto; E.matas = matas;
  return g;
}
/* quitar el pasto y las matas debajo de lo que se construye (nada atraviesa nada) */
export function podar(E, r, m = .3) {
  const p = E.pasto; if (p) { const M4 = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { p.getMatrixAt(i, M4); M4.decompose(v, q, s); if (v.x > r.x0 - m && v.x < r.x1 + m && v.z > r.z0 - m && v.z < r.z1 + m && s.x > 0) { s.set(0, 0, 0); M4.compose(v, q, s); p.setMatrixAt(i, M4); } }
    p.instanceMatrix.needsUpdate = true; }
  if (E.matas) for (const c of E.matas.children) if (c.position.x > r.x0 - 1 && c.position.x < r.x1 + 1 && c.position.z > r.z0 - 1 && c.position.z < r.z1 + 1) c.visible = false;
}

/* ---------- arma el mundo de la obra ---------- */
export function mundo(E) {
  materiales();
  E.sumideros = [];
  const base = plano(800, 800, mat({ map: TX.concreto(), color: 0xa9a59b, roughness: .95 }), 0, -.22, 0); base.receiveShadow = true; E.s.add(base);
  const A = new Acum();
  const senales = calle(E, A);
  // árboles de la franja verde del lado del lote (trazado) y del andén de enfrente
  for (const [x, z] of ARBOLES_ANDEN) { arbolH(A, x, z, { alto: en(4.8, 6.8), copa: en(1.7, 2.5), tipo: elige(['urapan', 'jazmin', 'guayacan', 'urapan', 'eucalipto', 'jazmin']) }); A.geo('tierra', geoC(.55, .6, 16), en4(x, -.005, z, 0, 1, .01)); }
  const postes = []; for (let x = CALLE.x0 + 6; x < CALLE.x1; x += 28) postes.push(x);
  for (let x = -XL + 10; x < XL; x += 17) { const xa = x + en(-2, 2); if (postes.some(px => Math.abs(px - xa) < 3) || CARRERAS.some(([a, b]) => xa > a - 1.5 && xa < b + 1.5) || Math.abs(xa - 40.5) < 2) continue;
    const z = (CALLE.calzadaZ1 + CALLE.verde2Z1) / 2 + .05; arbolH(A, xa, z, { alto: en(5, 7.6), copa: en(1.7, 2.6), tipo: elige(['urapan', 'urapan', 'jazmin', 'jazmin', 'guayacan', 'eucalipto']) }); A.geo('tierra', geoC(.55, .6, 16), en4(xa, -.005, z, 0, 1, .01)); }
  barrio(E, A);
  const g = A.mallas('barrio'); E.s.add(g);
  for (const s of senales) E.s.add(s);
  // pasto de las franjas verdes, corto y con variación
  if (!MOVIL) for (const [za, zb] of [[CALLE.andenZ1 + .05, CALLE.calzadaZ0 - .16], [CALLE.calzadaZ1 + .16, CALLE.verde2Z1 - .05]]) E.s.add(pastoAlto(-90, 90, za, zb, 2500, (x, z) => (za < 20 && x > PORTON.x0 - 1.4 && x < PORTON.x1 + 1.4) || CARRERAS.some(([a, b]) => x > a && x < b), 0x6b7c44, { alto: .12, sombra: false, hojas: 5, tramos: 1 }));
  // zonas por donde no caminan las personas: la calzada
  NAV.zonasProhibidas.push({ x0: CALLE.x0, x1: CALLE.x1, z0: CALLE.calzadaZ0 - .1, z1: CALLE.calzadaZ1 + .1 });
  huella('calzada', CALLE.x0, CALLE.x1, CALLE.calzadaZ0, CALLE.calzadaZ1, { tipo: 'suelo' });
  lote(E);
}
export function mecer(t) { VIENTO.value = t; }

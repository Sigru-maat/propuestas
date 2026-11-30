/* Texturas dibujadas en el navegador (sin imágenes importadas), con materiales PBR completos.
   Cada material real se construye a escala: la textura cubre «m» metros y las cajas reparten sus coordenadas según su
   tamaño real. Por cada material se calcula un campo de alturas en metros (mortero hundido, áridos, ondas del zinc…) y de
   ahí salen tres mapas: color, normales (relieve con luz) y ORM (R = oclusión, G = rugosidad, B = metal).
   mat() de geo.js los conecta solos, y agrega una variación de tono en coordenadas del mundo para que no se note
   la repetición. Todo es repetible sin costuras (ruido periódico) y usa su propio azar: no cambia la secuencia de azar()
   con la que mundo.js y obra.js ubican las cosas. */
import * as THREE from 'three';
import { ANISO, MOVIL } from './motor.js';

let semilla = 7;
export const azar = () => { semilla = (semilla * 16807) % 2147483647; return (semilla - 1) / 2147483646; };
export const entre = (a, b) => a + (b - a) * azar();
const CACHE = {};
const ESCALA = MOVIL ? .5 : 1;      // en el celular, la mitad de resolución (un cuarto de memoria y de tiempo)

/* ---------- utilidades ---------- */
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mezcla = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
function rng(s) { let x = (s >>> 0) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
function hs(a, b = 0, c = 0) { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const semillaDe = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

/* ruido de valor periódico (se repite sin costura en el tamaño de la textura), en octavas; sale normalizado 0..1.
   celdas: número de celdas en todo el ancho (o [en x, en y] para un ruido estirado) */
function fbm(L, celdas, oct = 4, pers = .5) {
  const N = L.N, out = new Float32Array(N * N);
  let cx = Array.isArray(celdas) ? celdas[0] : celdas, cy = Array.isArray(celdas) ? celdas[1] : celdas, amp = 1;
  const i0 = new Int32Array(N), i1 = new Int32Array(N), fw = new Float32Array(N), j0 = new Int32Array(N), j1 = new Int32Array(N), fv = new Float32Array(N);
  for (let o = 0; o < oct && cx <= N && cy <= N; o++, cx *= 2, cy *= 2, amp *= pers) {
    const g = new Float32Array(cx * cy); for (let i = 0; i < g.length; i++) g[i] = L.r();
    for (let x = 0; x < N; x++) { const u = x * cx / N, f = u - Math.floor(u), a = Math.floor(u) % cx; i0[x] = a; i1[x] = (a + 1) % cx; fw[x] = f * f * (3 - 2 * f); }
    for (let y = 0; y < N; y++) { const u = y * cy / N, f = u - Math.floor(u), a = Math.floor(u) % cy; j0[y] = a * cx; j1[y] = ((a + 1) % cy) * cx; fv[y] = f * f * (3 - 2 * f); }
    for (let y = 0; y < N; y++) { const ra = j0[y], rb = j1[y], fy = fv[y], fila = y * N;
      for (let x = 0; x < N; x++) { const a = g[ra + i0[x]], b = g[ra + i1[x]], c = g[rb + i0[x]], d = g[rb + i1[x]], fx = fw[x];
        const t = a + (b - a) * fx, u = c + (d - c) * fx; out[fila + x] += (t + (u - t) * fy) * amp; } }
  }
  let mn = Infinity, mx = -Infinity; for (let i = 0; i < out.length; i++) { const v = out[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
  const k = 1 / Math.max(1e-6, mx - mn); for (let i = 0; i < out.length; i++) out[i] = (out[i] - mn) * k;
  return out;
}
/* desenfoque de caja periódico (dos pasadas ≈ gaussiano) */
function desenfocar(src, N, r) {
  const a = Float32Array.from(src), b = new Float32Array(N * N), w = 1 / (2 * r + 1), mas = new Int32Array(N), menos = new Int32Array(N);
  for (let x = 0; x < N; x++) { mas[x] = (x + r + 1) % N; menos[x] = ((x - r) % N + N) % N; }
  for (let p = 0; p < 2; p++) {
    for (let y = 0; y < N; y++) { const f = y * N; let s = 0; for (let k = -r; k <= r; k++) s += a[f + ((k % N) + N) % N];
      for (let x = 0; x < N; x++) { b[f + x] = s * w; s += a[f + mas[x]] - a[f + menos[x]]; } }
    for (let x = 0; x < N; x++) { let s = 0; for (let k = -r; k <= r; k++) s += b[(((k % N) + N) % N) * N + x];
      for (let y = 0; y < N; y++) { a[y * N + x] = s * w; s += b[mas[y] * N + x] - b[menos[y] * N + x]; } }
  }
  return a;
}
/* marca un disco (con borde suave) en una máscara, quedándose con el máximo */
function disco(L, m, x, y, r, peso = 1) {
  const N = L.N, R = Math.ceil(r), xi = Math.round(x), yi = Math.round(y);
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const d = Math.hypot(xi + dx - x, yi + dy - y); if (d > r) continue;
    const i = ((((yi + dy) % N) + N) % N) * N + ((((xi + dx) % N) + N) % N), v = (1 - d / (r + 1e-6)) * peso; if (v > m[i]) m[i] = v; }
}
/* grieta: camino al azar que se ramifica */
function grieta(L, m, x, y, ang, largo, ancho, ramas = 2) {
  for (let k = 0; k < largo; k++) {
    ang += (L.r() - .5) * .32; x += Math.cos(ang); y += Math.sin(ang); disco(L, m, x, y, ancho);
    if (ramas > 0 && L.r() < .008) grieta(L, m, x, y, ang + (L.r() < .5 ? 1 : -1) * (.5 + L.r() * .9), 8 + largo * .35 * L.r(), ancho * .75, ramas - 1);
  }
}
const pon = (A, i, c) => { A[i * 3] = c[0]; A[i * 3 + 1] = c[1]; A[i * 3 + 2] = c[2]; };
const por = (A, i, k) => { A[i * 3] *= k; A[i * 3 + 1] *= k; A[i * 3 + 2] *= k; };
const hacia = (A, i, c, t) => { A[i * 3] += (c[0] - A[i * 3]) * t; A[i * 3 + 1] += (c[1] - A[i * 3 + 1]) * t; A[i * 3 + 2] += (c[2] - A[i * 3 + 2]) * t; };
/* trazos cortos (hojas de pasto, fibras): cambian el tono y levantan un poco la altura */
function trazos(L, n, { largo = [2, 5], tono = [.75, 1.25], tinte = null, alto = .0015, donde = null }) {
  const { N, A, H, s } = L;
  for (let k = 0; k < n; k++) {
    let x = L.r() * N, y = L.r() * N; if (donde && L.r() > donde[(y | 0) * N + (x | 0)]) continue;
    const a = L.r() * Math.PI * 2, l = lerp(largo[0], largo[1], L.r()) * Math.max(.6, s), t = lerp(tono[0], tono[1], L.r()), dx = Math.cos(a), dy = Math.sin(a);
    const ti = tinte ? tinte[(L.r() * tinte.length) | 0] : null;
    for (let p = 0; p < l; p++) { const i = ((((y | 0) % N) + N) % N) * N + ((((x | 0) % N) + N) % N), f = p / l;
      if (ti) hacia(A, i, ti, .55); por(A, i, lerp(t, 1 + (t - 1) * 1.3, f)); H[i] += alto * (1 - f * .4); x += dx; y += dy; }
  }
}

/* ---------- constructor de materiales PBR ---------- */
function datos(N, bytes, { color = false, alfa = false } = {}) {
  const t = new THREE.DataTexture(bytes, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = ANISO; t.flipY = false; t.unpackAlignment = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.userData.alfa = alfa; return t;
}
/* nombre, resolución (escritorio), metros que cubre, dibujar(L), opciones:
   ns fuerza del relieve · aoR radio de la oclusión (px a resolución completa) · aoP profundidad (m) que se ve oscura
   aoC cuánto de esa oclusión se pinta en el color · absoluta: la rugosidad del mapa reemplaza la del material
   macro: { a, escala, tinte, ta } variación de tono en el mundo */
function pbr(nombre, N0, m, dibujar, op = {}) {
  if (CACHE[nombre]) return CACHE[nombre];
  const N = Math.max(64, Math.round(N0 * ESCALA)), NN = N * N;
  const L = { N, s: N / N0, m, texel: m / N, r: rng(semillaDe(nombre)), A: new Float32Array(NN * 3), H: new Float32Array(NN), R: new Float32Array(NN).fill(1), M: null, alfa: null };
  dibujar(L);
  const { A, H, R, M, alfa } = L;
  // oclusión por cavidad: lo que queda más bajo que su entorno recibe menos luz ambiente
  const r = Math.max(1, Math.round((op.aoR ?? 3) * L.s)), B = desenfocar(H, N, r), prof = op.aoP ?? .004, ao = new Float32Array(NN);
  for (let i = 0; i < NN; i++) ao[i] = cl(1 - Math.max(0, B[i] - H[i]) / prof * .6, .3, 1);
  const col = new Uint8Array(NN * 4), nor = new Uint8Array(NN * 4), orm = new Uint8Array(NN * 4), aoC = op.aoC ?? .55;
  const k2 = (op.ns ?? 1) / (2 * L.texel), sig = new Int32Array(N), ant = new Int32Array(N);
  for (let x = 0; x < N; x++) { sig[x] = (x + 1) % N; ant[x] = (x - 1 + N) % N; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, o = i * 4, kk = 1 - (1 - ao[i]) * aoC;
    col[o] = cl(A[i * 3] * kk) * 255; col[o + 1] = cl(A[i * 3 + 1] * kk) * 255; col[o + 2] = cl(A[i * 3 + 2] * kk) * 255; col[o + 3] = alfa ? cl(alfa[i]) * 255 : 255;
    // normales en espacio tangente (u = x, v = y; la textura no se voltea)
    const nx = -(H[y * N + sig[x]] - H[y * N + ant[x]]) * k2, ny = -(H[sig[y] * N + x] - H[ant[y] * N + x]) * k2, l = 1 / Math.sqrt(nx * nx + ny * ny + 1);
    nor[o] = (nx * l * .5 + .5) * 255; nor[o + 1] = (ny * l * .5 + .5) * 255; nor[o + 2] = (l * .5 + .5) * 255; nor[o + 3] = 255;
    orm[o] = ao[i] * 255; orm[o + 1] = cl(R[i]) * 255; orm[o + 2] = M ? cl(M[i]) * 255 : 255; orm[o + 3] = 255;
  }
  const t = datos(N, col, { color: true, alfa: !!alfa });
  t.userData.metros = m;
  t.userData.pbr = { normal: datos(N, nor), orm: datos(N, orm), ns: 1, ao: op.aoI ?? 1, metal: !!M, absoluta: !!op.absoluta, macro: op.macro || null, env: op.env || null };
  CACHE[nombre] = t; return t;
}

/* mampostería (ladrillo, bloque): piezas en hiladas trabadas con mortero hundido, bordes astillados y tono por pieza */
function mamposteria(L, { filas, porFila, junta, prof, astilla, bisel, pieza, mortero }) {
  const { N, A, H, R } = L, ch = N / filas, lw = N / porFila, jw = junta / L.texel / 2;
  const nb = fbm(L, porFila * 3, 4), nm = fbm(L, 90, 3), na = fbm(L, 140, 2);
  for (let y = 0; y < N; y++) {
    const fila = Math.floor(y / ch), ly = y - fila * ch + .5, off = (fila % 2) * lw / 2;
    for (let x = 0; x < N; x++) {
      const xx = (x + off) % N, colm = Math.floor(xx / lw), lx = xx - colm * lw + .5, i = y * N + x, g = L.r();
      const e = Math.min(lx, lw - lx, ly, ch - ly) - jw + (na[i] - .5) * astilla * 2;
      if (e < 0) { pon(A, i, mortero(g, nm[i], i)); H[i] = -prof + (nm[i] - .5) * prof * .35 + (g - .5) * .0006; R[i] = .95 + (g - .5) * .1; }
      else { const id = fila * porFila + colm; pon(A, i, pieza(id, g, nb[i], lx / lw, ly / ch, i)); H[i] = -prof * (1 - sstep(0, bisel, e)) * .8 + (nb[i] - .5) * .0012 + (g - .5) * .0005 + (hs(id, 9) - .5) * .0015;
        R[i] = .86 + (g - .5) * .12 + (hs(id, 4) - .5) * .08; }
    }
  }
}

export const TX = {
  /* asfalto con áridos, grietas (algunas selladas con brea), parches de reparación y manchas de aceite */
  asfalto: () => pbr('asfalto', 1024, 12, L => {
    const { N, A, H, R, s } = L, n1 = fbm(L, 5, 5), n2 = fbm(L, 48, 3), n3 = fbm(L, 170, 2), nr = fbm(L, 12, 4);
    for (let i = 0; i < N * N; i++) {
      const g = L.r(); let v = .26 + (n1[i] - .5) * .07 + (n2[i] - .5) * .05 + (n3[i] - .5) * .05 + (g - .5) * .08;
      let c = [v, v * 1.01 + .004, v * 1.035 + .008];
      if (g > .972) { const k = .1 + L.r() * .12; c = [v + k, v + k * .96, v + k * .88]; H[i] += .0012; R[i] = .8; }
      else if (g < .025) { c = [v * .62, v * .62, v * .64]; H[i] -= .001; }
      pon(A, i, c); H[i] += (n3[i] - .5) * .0016 + (g - .5) * .0006 + (n2[i] - .5) * .001; R[i] = Math.min(R[i], .93 + (g - .5) * .12);
      const pul = sstep(.6, .85, nr[i]); if (pul) { por(A, i, 1 - pul * .12); R[i] -= pul * .1; }      // asfalto pulido por las llantas
    }
    // parches de reparación (cortes de servicios): rectángulos con otra mezcla y costura de sello
    for (let k = 0; k < 4; k++) {
      const pw = (60 + L.r() * 170) * s | 0, ph = (40 + L.r() * 110) * s | 0, px = L.r() * N | 0, py = L.r() * N | 0, nuevo = L.r() < .55, tono = nuevo ? .8 : 1.1;
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
        const i = ((py + y) % N) * N + (px + x) % N, e = Math.min(x, y, pw - 1 - x, ph - 1 - y) + (n3[i] - .5) * 2.4 * s;
        const borde = sstep(0, 3.5 * s, e);                                          // corte con sierra: escalón de 4 mm y sello angosto
        if (e < 1.1 * s) { hacia(A, i, [.16, .16, .165], .35); H[i] -= .0015; R[i] = .72; }
        else { const k = lerp(1, tono, .35 + .65 * borde); por(A, i, k); H[i] += .004 * borde + (nuevo ? -(n2[i] - .5) * .0008 : 0); if (nuevo) R[i] *= .95; }
      }
    }
    // grietas: unas abiertas, otras selladas con una franja de brea brillante
    const gm = new Float32Array(N * N), sm = new Float32Array(N * N);
    for (let k = 0; k < 13; k++) {
      const x = L.r() * N, y = L.r() * N, a = (L.r() < .5 ? 0 : Math.PI / 2) + (L.r() - .5) * .8, largo = (90 + L.r() * 320) * s;
      if (L.r() < .25) { const t = new Float32Array(N * N); grieta(Object.assign({}, L, { r: rng(k * 977 + 5) }), t, x, y, a, largo, 1.9 * s, 1); for (let i = 0; i < t.length; i++) if (t[i] > sm[i]) sm[i] = t[i]; }
      grieta(Object.assign({}, L, { r: rng(k * 977 + 5) }), gm, x, y, a, largo, .9 * Math.max(.8, s), 2);
    }
    const halo = desenfocar(gm, N, Math.max(1, Math.round(3 * s)));
    for (let i = 0; i < N * N; i++) {
      if (sm[i] > 0) { const t = sstep(0, .5, sm[i]) * (.55 + n3[i] * .3); hacia(A, i, [.12, .12, .125], t * .7); R[i] = lerp(R[i], .55, t); H[i] += .0004 * t; }
      const hl = cl(halo[i] * 2.2) * (1 - gm[i]); if (hl > 0 && sm[i] < .2) { hacia(A, i, [.38, .37, .35], hl * .32); H[i] -= .0016 * hl; }   // borde desgranado
      if (gm[i] > 0 && sm[i] < .2) { const t = Math.sqrt(gm[i]); por(A, i, 1 - t * .62); H[i] -= .006 * t; R[i] = lerp(R[i], 1, t); }
    }
    // manchas de aceite y de agua
    for (let k = 0; k < 10; k++) {
      const cx = L.r() * N, cy = L.r() * N, rad = (8 + L.r() * 30) * s, R0 = Math.ceil(rad), agua = L.r() < .3;
      for (let dy = -R0; dy <= R0; dy++) for (let dx = -R0; dx <= R0; dx++) {
        const d = Math.hypot(dx, dy) / rad; if (d > 1) continue; const i = ((((cy + dy) | 0) % N + N) % N) * N + ((((cx + dx) | 0) % N + N) % N);
        const t = cl((1 - d) * (1 - d) * (1 - d) * (.3 + n2[i] * 1.4) * (.6 + n3[i] * .8)); por(A, i, 1 - t * (agua ? .14 : .26)); R[i] = lerp(R[i], agua ? .6 : .42, t);
      }
    }
  }, { aoR: 2, aoP: .003, macro: { a: .1, escala: 9, tinte: [1.05, 1.03, .97], ta: .35, anti: true, detalle: .35, rodadas: [.95, 2.55, 4.45, 6.05] } }),

  /* concreto: tono manchado, poros, nidos y juntas de dilatación en el borde de cada paño de 4 m */
  concreto: () => pbr('concreto', 512, 4, L => {
    const { N, A, H, R, s } = L, n1 = fbm(L, 3, 5), n2 = fbm(L, 24, 4), n3 = fbm(L, 100, 2), n4 = fbm(L, 6, 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, g = L.r(); let v = .72 + (n1[i] - .5) * .11 + (n2[i] - .5) * .06 + (g - .5) * .05;
      pon(A, i, [v, v * .99, v * .955]); H[i] = (n2[i] - .5) * .0016 + (n3[i] - .5) * .0009 + (g - .5) * .0004; R[i] = .95 + (g - .5) * .08;
      const mancha = sstep(.66, .86, n4[i]); if (mancha) { por(A, i, 1 - mancha * .08); R[i] -= mancha * .06; }
      const j = Math.min(x, N - x, y, N - y); if (j < 1.4 * Math.max(.7, s)) { por(A, i, .62); H[i] -= .004; }
    }
    const pm = new Float32Array(N * N); for (let k = 0; k < N * N * .005; k++) disco(L, pm, L.r() * N, L.r() * N, (.6 + L.r() * 1.1) * Math.max(.7, s));
    for (let i = 0; i < N * N; i++) if (pm[i]) { por(A, i, 1 - pm[i] * .38); H[i] -= .0015 * pm[i]; }
  }, { aoR: 2, aoP: .003, macro: { a: .1, escala: 7, tinte: [1.03, 1.0, .94], ta: .4, detalle: .3, manchas: 1 } }),

  /* loseta de andén de 40 × 40 cm: juntas sucias, bisel, piezas asentadas desparejas, piezas cambiadas, una rota y chicles */
  loseta: () => pbr('loseta', 1024, 3.2, L => {
    const { N, A, H, R, s } = L, ts = N / 8, jw = Math.max(.8, 1.1 * s), n1 = fbm(L, 4, 5), n2 = fbm(L, 64, 3), n3 = fbm(L, 200, 2);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, tx = Math.floor(x / ts), ty = Math.floor(y / ts), lx = x - tx * ts + .5, ly = y - ty * ts + .5, g = L.r();
      const e = Math.min(lx, ts - lx, ly, ts - ly) + (n3[i] - .5) * .9;
      const h0 = hs(tx, ty, 1), h1 = hs(tx, ty, 2), h2 = hs(tx, ty, 3);
      if (e < jw) { const v = .30 + (n2[i] - .5) * .08 + (g - .5) * .05; pon(A, i, [v, v * .97, v * .9]); H[i] = -.005; R[i] = 1; continue; }
      let v = .66 + (h0 - .5) * .08 + (n2[i] - .5) * .055 + (n3[i] - .5) * .04 + (g - .5) * .06 - (n1[i] - .5) * .08;
      let c = [v, v * .985, v * .94]; if (h0 > .97) c = [v * 1.05, v * 1.03, v * .97];      // pieza cambiada, más nueva
      if (g > .985) c = [c[0] * .78, c[1] * .78, c[2] * .8];                               // árido oscuro
      pon(A, i, c);
      const bis = sstep(jw, jw + 2.6 * Math.max(.7, s), e);
      H[i] = -.0035 * (1 - bis) + ((lx / ts - .5) * (h1 - .5) + (ly / ts - .5) * (h2 - .5)) * .006 + (n3[i] - .5) * .0007 + (g - .5) * .0004;
      R[i] = .9 + (g - .5) * .1 - sstep(.55, .8, n1[i]) * .08;
    }
    // una loseta rota y chicles pisados
    const gm = new Float32Array(N * N); for (let k = 0; k < 3; k++) { const tx = (L.r() * 8) | 0, ty = (L.r() * 8) | 0; grieta(L, gm, (tx + .2 + L.r() * .6) * ts, (ty + .1) * ts, Math.PI / 2 + (L.r() - .5), ts * .8, 1.1 * Math.max(.8, s), 1); }
    const cm = new Float32Array(N * N); for (let k = 0; k < 40; k++) disco(L, cm, L.r() * N, L.r() * N, (1.2 + L.r() * 2.2) * Math.max(.7, s));
    for (let i = 0; i < N * N; i++) { if (gm[i]) { por(A, i, 1 - gm[i] * .55); H[i] -= .003 * gm[i]; } if (cm[i]) { hacia(A, i, [.3, .3, .3], sstep(0, .3, cm[i]) * .8); R[i] = .7; H[i] += .0004; } }
  }, { aoR: 2, aoP: .0025, macro: { a: .09, escala: 6, tinte: [1.04, 1.0, .9], ta: .5, piezas: [8, 8, 0, 1, .055] } }),

  /* loseta táctil guía: barras en relieve a lo largo del andén */
  tactil: () => pbr('tactil', 256, .4, L => {
    const { N, A, H, R } = L, n1 = fbm(L, 4, 4), n2 = fbm(L, 40, 3), pb = N / 4;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, g = L.r(), t = (y % pb) / pb, ex = Math.min(x, N - x) / N, ey = Math.min(y, N - y) / N;
      const barra = sstep(.2, .32, t) * (1 - sstep(.68, .8, t)) * sstep(.04, .09, ex);
      const v = (n2[i] - .5) * .06 + (g - .5) * .05 + barra * .06, sucio = sstep(.55, .9, n1[i]) * .15 * (1 - barra);
      pon(A, i, [(.82 + v) * (1 - sucio), (.64 + v) * (1 - sucio), (.17 + v * .5) * (1 - sucio * .6)]);
      H[i] = barra * .005 + (g - .5) * .0003; R[i] = .85 + (g - .5) * .1 - barra * .12;
      if (Math.min(ex, ey) < .01) { por(A, i, .55); H[i] = -.003; }
    }
  }, { aoR: 3, aoP: .004 }),

  /* pasto de parque: tono que cambia en manchas, matas, hojas y algo de tierra */
  pasto: () => pbr('pasto', 1024, 6, L => {
    const { N, A, H, R } = L, n1 = fbm(L, 4, 4), n2 = fbm(L, 22, 4), n3 = fbm(L, 90, 2), n4 = fbm(L, 9, 4);
    const osc = [.21, .29, .13], cla = [.40, .46, .23], sec = [.55, .52, .33], n5 = fbm(L, 7, 4);
    for (let i = 0; i < N * N; i++) {
      const g = L.r(); let c = mezcla(osc, cla, sstep(.15, .9, n2[i] * .75 + n3[i] * .35 - .05));
      c = mezcla(c, sec, sstep(.6, .9, n1[i]) * .5); c = mezcla(c, [.18, .26, .12], sstep(.66, .9, n4[i]) * .35);
      const calva = sstep(.8, .9, n5[i] * .8 + n3[i] * .2); if (calva) { c = mezcla(c, mezcla([.42, .35, .26], [.5, .43, .32], n3[i]), calva * .75); H[i] -= .002 * calva; }
      const k = 1 + (g - .5) * .16; pon(A, i, [c[0] * k, c[1] * k, c[2] * k]); H[i] += (n2[i] - .5) * .005 + (n3[i] - .5) * .002; R[i] = .95 + (g - .5) * .08;
      if (g > .997) { hacia(A, i, [.42, .34, .24], .6); H[i] -= .0015; }
    }
    trazos(L, N * N * .09, { largo: [2, 6], tono: [.84, 1.16], tinte: [[.36, .42, .2], [.26, .34, .15], [.44, .45, .27]], alto: .0016 });
  }, { aoR: 2, aoP: .005, aoC: .55, macro: { a: .15, escala: 6, tinte: [1.14, 1.05, .74], ta: .6, anti: true, detalle: .35 } }),

  /* tierra: terrones, zonas húmedas y piedras */
  tierra: () => pbr('tierra', 512, 5, L => {
    const { N, A, H, R, s } = L, n1 = fbm(L, 4, 5), n2 = fbm(L, 24, 4), n3 = fbm(L, 96, 2);
    for (let i = 0; i < N * N; i++) {
      const g = L.r(); let c = mezcla([.44, .33, .23], [.6, .48, .34], n2[i]);
      const hum = sstep(.6, .82, n1[i]); c = mezcla(c, [c[0] * .7, c[1] * .68, c[2] * .66], hum);
      const terron = sstep(.6, .72, n3[i]); const k = 1 + (g - .5) * .22 + terron * .12; pon(A, i, [c[0] * k, c[1] * k, c[2] * k]);
      H[i] = (n2[i] - .5) * .012 + (n3[i] - .5) * .003 + terron * .004 + (g - .5) * .0008; R[i] = .97 - hum * .15 + (g - .5) * .05;
    }
    const pm = new Float32Array(N * N), pc = new Float32Array(N * N);
    for (let k = 0; k < 2200 * s * s; k++) { const x = L.r() * N, y = L.r() * N, r = (.7 + L.r() * L.r() * 3.2) * Math.max(.7, s); disco(L, pm, x, y, r); disco(L, pc, x, y, r, .3 + L.r() * .7); }
    for (let i = 0; i < N * N; i++) if (pm[i]) { const t = sstep(0, .25, pm[i]); hacia(A, i, mezcla([.5, .48, .44], [.7, .64, .55], pc[i]), t); H[i] += .005 * Math.sqrt(pm[i]); R[i] = lerp(R[i], .8, t); }
  }, { aoR: 2, aoP: .005, aoC: .7, macro: { a: .12, escala: 6, tinte: [1.06, .98, .9], ta: .4, anti: true, detalle: .35 } }),

  /* lote baldío: pasto seco en matas y calvas de tierra con piedras */
  lote: () => pbr('lote', 1024, 14, L => {
    const { N, A, H, R, s } = L, n1 = fbm(L, 5, 5), n2 = fbm(L, 26, 4), n3 = fbm(L, 110, 2), n4 = fbm(L, 9, 4), n5 = fbm(L, 3, 3);
    const suelo = new Float32Array(N * N), pastoM = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const g = L.r(), t = sstep(.6, .68, n1[i] * .7 + n2[i] * .3 + (n3[i] - .5) * .1); suelo[i] = t; pastoM[i] = 1 - t;
      let p = mezcla([.34, .38, .2], [.54, .5, .32], cl(n2[i] * .9 + (n5[i] - .5) * .6)); p = mezcla(p, [.25, .33, .15], sstep(.62, .85, n4[i]) * .6);
      let ti = mezcla([.45, .37, .28], [.57, .48, .37], n3[i]);
      const c = mezcla(p, ti, t), k = 1 + (g - .5) * .16; pon(A, i, [c[0] * k, c[1] * k, c[2] * k]);
      H[i] = (n2[i] - .5) * .01 * (1 - t) - t * .008 + (n3[i] - .5) * .003; R[i] = .96 + (g - .5) * .06;
    }
    trazos(L, N * N * .085, { largo: [2, 6], tono: [.8, 1.22], tinte: [[.58, .54, .34], [.4, .43, .22], [.64, .58, .42]], alto: .0025, donde: pastoM });
    const pm = new Float32Array(N * N); for (let k = 0; k < 3000 * s * s; k++) { const x = L.r() * N, y = L.r() * N; if (suelo[(y | 0) * N + (x | 0)] > .4) disco(L, pm, x, y, (.6 + L.r() * 1.6) * Math.max(.7, s)); }
    for (let i = 0; i < N * N; i++) if (pm[i]) { hacia(A, i, [.62, .58, .52], sstep(0, .3, pm[i])); H[i] += .004 * pm[i]; }
    // tierra húmeda en lo más bajo de las calvas: un poco más oscura y lisa, con brillo
    const ch = fbm(L, 14, 3);
    for (let i = 0; i < N * N; i++) { const h = sstep(.8, .9, ch[i]) * sstep(.8, .98, suelo[i]), t = sstep(.3, 1, h); if (h) { por(A, i, 1 - h * .14 - t * .08); R[i] = lerp(R[i], .25, t); H[i] = lerp(H[i], -.008, t); } }
  }, { aoR: 2, aoP: .005, aoC: .6, macro: { a: .13, escala: 9, tinte: [1.1, 1.0, .78], ta: .5, anti: true, detalle: .35 } }),

  /* ladrillo a la vista (tolete de Bogotá, 24,5 × 5,5 cm con junta de 1 cm): aparejo de soga, tono por pieza, quemados y eflorescencia */
  ladrillo: () => pbr('ladrillo', 1024, 2.6, L => mamposteria(L, {
    filas: 40, porFila: 10, junta: .011, prof: .007, astilla: 1.1, bisel: 2.2,
    pieza: (id, g, n, u, v) => {
      const h = hs(id, 1), h2 = hs(id, 2); let c = h < .6 ? mezcla([.62, .30, .18], [.70, .37, .23], h2) : h < .85 ? mezcla([.55, .26, .16], [.6, .29, .18], h2) : h < .96 ? [.72, .42, .27] : [.42, .22, .15];
      const k = 1 + (n - .5) * .2 + (g - .5) * .12; c = [c[0] * k, c[1] * k, c[2] * k];
      if (hs(id, 3) > .93) c = mezcla(c, [.8, .76, .7], sstep(.4, .9, n) * .45);     // eflorescencia (salitre)
      return c;
    },
    mortero: (g, n) => { const v = .6 + (n - .5) * .12 + (g - .5) * .1; return [v, v * .96, v * .9]; },
  }), { aoR: 3, aoP: .005, macro: { a: .07, escala: 6, tinte: [1.06, .98, .94], ta: .4, muro: 1, piezas: [40, 10, 1, 2, .045] } }),

  /* culata de bloque de arcilla (31 × 20 cm) con mortero rebosado, chorreaduras y salpicaduras de cemento */
  culata: () => pbr('culata', 512, 2.48, L => {
    const { N, A, H, R } = L;
    mamposteria(L, {
      filas: 12, porFila: 8, junta: .013, prof: .004, astilla: 1.3, bisel: 1.5,
      pieza: (id, g, n, u, v) => { const h = hs(id, 1); let c = mezcla([.68, .42, .29], [.74, .49, .34], h); if (hs(id, 5) > .96) c = [.63, .39, .27];
        const k = 1 + (n - .5) * .12 + (g - .5) * .05 + Math.sin(v * Math.PI * 12) * .02; return [c[0] * k, c[1] * k, c[2] * k]; },
      mortero: (g, n) => { const v = .64 + (n - .5) * .1 + (g - .5) * .06; return [v, v * .97, v * .93]; },
    });
    const ch = fbm(L, [10, 2], 4), nv = fbm(L, 4, 4), sp = fbm(L, 30, 3);
    for (let i = 0; i < N * N; i++) {
      const t = sstep(.72, .95, ch[i]) * sstep(.4, .85, nv[i]); if (t) por(A, i, 1 - t * .1);
      const c = sstep(.9, .94, sp[i]); if (c) { hacia(A, i, [.6, .55, .5], c * .3); H[i] += c * .0012; }      // pocas salpicaduras de cemento (de lejos se veían como neblina)
      if (H[i] < -.002) H[i] += .003 * sp[i];     // mortero rebosado, desparejo
    }
  }, { aoR: 2, aoP: .004, macro: { a: .09, escala: 6, tinte: [1.05, .97, .92], ta: .4, muro: 1, piezas: [12, 8, 1, 2, .05], estructura: 1 } }),

  /* pañete pintado: grano fino, ondulaciones de la llana y suciedad suave */
  panete: () => pbr('panete', 512, 2, L => {
    const { N, A, H, R } = L, n1 = fbm(L, 3, 4), n2 = fbm(L, 18, 4), n3 = fbm(L, 120, 2), gm = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) { const g = L.r(), v = .93 + (n2[i] - .5) * .04 + (g - .5) * .04 - sstep(.6, .9, n1[i]) * .06;
      pon(A, i, [v, v * .985, v * .955]); H[i] = (n2[i] - .5) * .0012 + (n3[i] - .5) * .0008 + (g - .5) * .0003; R[i] = .92 + (g - .5) * .08; }
    for (let k = 0; k < 2; k++) grieta(L, gm, L.r() * N, L.r() * N, L.r() * 6, 60 + L.r() * 80, .9, 1);
    for (let i = 0; i < N * N; i++) if (gm[i]) { por(A, i, 1 - gm[i] * .25); H[i] -= .0008 * gm[i]; }
  }, { aoR: 2, aoP: .002, macro: { a: .05, escala: 5, tinte: [1.0, .97, .93], ta: .4, muro: .8 } }),

  /* teja de barro española: canales y cobijas a lo largo de la pendiente (u), hiladas traslapadas, tono por pieza y líquenes */
  tejaBarro: () => pbr('tejaBarro', 512, 1.6, L => {
    const { N, A, H, R } = L, pw = N / 8, cw = N / 4, n1 = fbm(L, 18, 3), n2 = fbm(L, 40, 3), n3 = fbm(L, 14, 4);
    for (let y = 0; y < N; y++) {
      const b = Math.floor(y / pw), t = (y - b * pw) / pw, perfil = .5 - .5 * Math.cos(Math.PI * 2 * t), off = hs(b, 7) * cw;
      for (let x = 0; x < N; x++) {
        const i = y * N + x, g = L.r(), xc = (x + off) % N, cur = Math.floor(xc / cw), lu = (xc - cur * cw) / cw, id = b * 97 + cur, h = hs(id, 1);
        let c = h < .5 ? mezcla([.58, .33, .24], [.64, .39, .28], hs(id, 2)) : h < .8 ? [.5, .29, .21] : h < .93 ? [.68, .46, .33] : [.38, .25, .2];
        const k = .84 + (n2[i] - .5) * .2 + (g - .5) * .1 + perfil * .3 - (1 - lu) * .06 - (1 - sstep(0, .1, lu)) * .3; c = [c[0] * k, c[1] * k, c[2] * k];
        c = mezcla(c, [.28, .26, .22], sstep(.68, .86, n1[i]) * .35);                    // líquenes y hollín
        c = mezcla(c, [.3, .34, .18], sstep(.6, .85, n3[i]) * (1 - perfil) * .45);       // musgo en los canales
        pon(A, i, c); H[i] = .028 * perfil + .012 * lu + (n2[i] - .5) * .001; R[i] = .9 + (g - .5) * .1;
      }
    }
  }, { aoR: 6, aoP: .02, aoC: .7, macro: { a: .1, escala: 7, tinte: [.92, .9, .88], ta: .5, piezas: [8, 0, 0, 1, .05] } }),

  /* teja de zinc ondulada (onda de 7,6 cm): galvanizado con flores, óxido en los valles, chorreaduras, tornillos y traslapo */
  zinc: () => pbr('zinc', 512, 2.28, L => {
    const { N, A, H, R } = L, M = L.M = new Float32Array(N * N).fill(1), ondas = 30;
    const n1 = fbm(L, 4, 4), sp = fbm(L, 50, 2), ox = fbm(L, 16, 4), ch = fbm(L, [40, 2], 3);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, g = L.r(), sn = Math.sin(Math.PI * 2 * ondas * x / N), v = .6 + (sp[i] - .5) * .07 + (n1[i] - .5) * .08 + (g - .5) * .03;
      let c = [v * .97, v, v * 1.03]; const raya = sstep(.55, .85, ch[i]) * .2; c = [c[0] * (1 - raya), c[1] * (1 - raya), c[2] * (1 - raya)];
      const r = sstep(.74, .88, ox[i]) * (.25 + .75 * (.5 - .5 * sn)) * .85; c = mezcla(c, [.46 + g * .08, .25, .13], r);
      pon(A, i, c); H[i] = .009 * sn; R[i] = lerp(.32 + (sp[i] - .5) * .1 + raya * .3, .88, r); M[i] = 1 - r;
      if (y < Math.max(1, L.s * 1.5)) { por(A, i, .55); H[i] -= .001; }                // traslapo de láminas
    }
    for (const fy of [.25, .75]) for (let k = 0; k < ondas; k++) {
      const cx = (k + .25) * N / ondas, cy = fy * N, rr = 1.8 * Math.max(.7, L.s);
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.hypot(dx, dy), i = ((((cy + dy) | 0) + N) % N) * N + ((((cx + dx) | 0) + N) % N);
        if (d < rr) { pon(A, i, [.45, .45, .44]); H[i] += .002; R[i] = .5; } else if (d < rr * 2.2) { hacia(A, i, [.45, .26, .14], .5 * (1 - d / (rr * 2.2))); M[i] = .5; } }
    }
  }, { aoR: 3, aoP: .008, absoluta: true, aoI: .8 }),

  /* lámina trapezoidal pintada del cerramiento: nervios, pintura desteñida en las crestas, rayones y salpicaduras */
  laminaVerde: () => pbr('laminaVerde', 512, 2, L => {
    const { N, A, H, R } = L, M = L.M = new Float32Array(N * N).fill(.55), pw = N / 8, n1 = fbm(L, 4, 4), n2 = fbm(L, 30, 3), sal = fbm(L, [6, 40], 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, g = L.r(), f = (x % pw) / pw;
      const h = f < .14 ? 1 : f < .26 ? 1 - (f - .14) / .12 : f < .78 ? (Math.abs(f - .52) < .03 ? .08 : 0) : f < .9 ? (f - .78) / .12 : 1;
      const v = (n2[i] - .5) * .05 + (g - .5) * .03 + h * .09 - (n1[i] - .5) * .06;
      let c = [.18 + v, .41 + v, .24 + v]; const sucio = sstep(.62, .85, sal[i]) * .35; c = mezcla(c, [.4, .36, .28], sucio);
      pon(A, i, c); H[i] = .022 * h; R[i] = .45 + sucio * .4 + (g - .5) * .06;
    }
    const rm = new Float32Array(N * N); for (let k = 0; k < 14; k++) { const x0 = L.r() * N, y0 = L.r() * N, a = (L.r() - .5) * .8 + (L.r() < .5 ? 0 : Math.PI), l = (8 + L.r() * 50) * L.s; for (let p = 0; p < l; p++) disco(L, rm, x0 + Math.cos(a) * p, y0 + Math.sin(a) * p, .7); }
    for (let i = 0; i < N * N; i++) if (rm[i]) { const t = sstep(0, .3, rm[i]); hacia(A, i, L.r() < .2 ? [.45, .26, .14] : [.62, .63, .62], t * .85); R[i] = lerp(R[i], .4, t); M[i] = lerp(M[i], 1, t); }
  }, { aoR: 4, aoP: .01, aoC: .8, absoluta: true, macro: { a: .06, escala: 5, tinte: [1.05, 1.0, .9], ta: .4 } }),

  /* madera de pino aserrada: veta deformada, anillos, nudos, fibras y tablas de tono distinto */
  madera: () => pbr('madera', 512, 1, L => {
    const { N, A, H, R } = L, w = fbm(L, [3, 10], 4), fib = fbm(L, [4, 160], 2), tb = fbm(L, [1, 6], 2), nudos = [];
    for (let k = 0; k < 4; k++) nudos.push([L.r() * N, L.r() * N, (5 + L.r() * 10) * L.s]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, g = L.r(); let yy = y + (w[i] - .5) * 34 * L.s;
      let nd = 0; for (const [nx, ny, nr] of nudos) { let dx = x - nx, dy = y - ny; dx -= Math.round(dx / N) * N; dy -= Math.round(dy / N) * N; const d = Math.hypot(dx / 2.2, dy); yy += nr * 3 * Math.exp(-d / (nr * 1.5)) * Math.sign(dy || 1); nd = Math.max(nd, 1 - sstep(nr * .4, nr, d)); }
      const anillo = Math.pow(.5 + .5 * Math.sin(yy / (9 * L.s) * Math.PI), 6);
      let c = mezcla([.72, .56, .36], [.6, .43, .25], anillo * .7 + (tb[i] - .5) * .5); const k = 1 + (fib[i] - .5) * .14 + (g - .5) * .06; c = [c[0] * k, c[1] * k, c[2] * k];
      c = mezcla(c, [.36, .22, .12], nd * .85); pon(A, i, c); H[i] = -anillo * .0005 + (fib[i] - .5) * .0004 - nd * .0008; R[i] = .82 + anillo * .1 + (g - .5) * .06;
    }
  }, { aoR: 2, aoP: .001, aoC: .4 }),

  /* piso laminado de la oficina: tablas de 19 × 150 cm trabadas al azar, veta y biselado */
  piso: () => pbr('piso', 1024, 3, L => {
    const { N, A, H, R } = L, filas = 16, ph = N / filas, pl = N / 2, w = fbm(L, [2, 24], 4), fib = fbm(L, [4, 200], 2);
    for (let y = 0; y < N; y++) {
      const f = Math.floor(y / ph), ly = y - f * ph + .5, off = hs(f, 3) * N;
      for (let x = 0; x < N; x++) {
        const i = y * N + x, xx = (x + off) % N, t = Math.floor(xx / pl), lx = xx - t * pl + .5, id = f * 7 + t, g = L.r();
        const e = Math.min(lx, pl - lx, ly, ph - ly), veta = Math.pow(.5 + .5 * Math.sin((y + (w[i] - .5) * 40 * L.s + hs(id, 2) * 50) / (5 * L.s) * Math.PI), 4);
        let c = mezcla([.70, .54, .37], [.58, .42, .28], hs(id, 1) * .7 + veta * .4); const k = 1 + (fib[i] - .5) * .12 + (g - .5) * .04; c = [c[0] * k, c[1] * k, c[2] * k];
        if (e < 1) { c = [c[0] * .55, c[1] * .55, c[2] * .55]; } pon(A, i, c); H[i] = -(1 - sstep(.5, 2.2, e)) * .0012 - veta * .0002; R[i] = .8 + veta * .1 + (g - .5) * .05;
      }
    }
  }, { aoR: 2, aoP: .001, aoC: .4 }),

  /* bloque de concreto de 40 × 20 cm con mortero */
  bloque: () => pbr('bloque', 512, 1.2, L => {
    const { N, A, H, R } = L;
    mamposteria(L, { filas: 6, porFila: 3, junta: .01, prof: .006, astilla: 1.2, bisel: 2,
      pieza: (id, g, n) => { const v = .62 + (hs(id, 1) - .5) * .07 + (n - .5) * .07 + (g - .5) * .1; return [v, v * .985, v * .95]; },
      mortero: (g, n) => { const v = .5 + (n - .5) * .1 + (g - .5) * .08; return [v, v * .98, v * .94]; } });
    const pm = new Float32Array(N * N); for (let k = 0; k < N * N * .01; k++) disco(L, pm, L.r() * N, L.r() * N, (.6 + L.r()) * Math.max(.7, L.s));
    for (let i = 0; i < N * N; i++) if (pm[i] && H[i] > -.002) { por(A, i, 1 - pm[i] * .4); H[i] -= .0012 * pm[i]; }
  }, { aoR: 2, aoP: .004, macro: { a: .06, escala: 5, tinte: [1.02, 1.0, .96], ta: .3, muro: .7, piezas: [6, 3, 1, 2, .03] } }),

  /* polisombra (tela de sombra tejida): hilos en dos direcciones, con transparencia */
  polisombra: () => pbr('polisombra', 256, .5, L => {
    const { N, A, H, R } = L, al = L.alfa = new Float32Array(N * N), n1 = fbm(L, 8, 3), p = N / 42;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, fx = (x % p) / p, fy = (y % (p * 1.2)) / (p * 1.2), hx = Math.abs(fx - .5) < .22, hy = Math.abs(fy - .5) < .14, k = .85 + (n1[i] - .5) * .25 + (L.r() - .5) * .1;
      pon(A, i, [.14 * k, .38 * k, .22 * k]); al[i] = hx || hy ? 1 : 0; H[i] = hx ? .0008 * Math.cos((fx - .5) * Math.PI * 2) : hy ? .0006 : -.001; R[i] = .9;
    }
  }, { aoR: 1, aoP: .001, aoC: .3 }),

  /* malla eslabonada galvanizada: rombos de 6 cm con alambre redondo (con transparencia) */
  malla: () => pbr('malla', 256, .25, L => {
    const { N, A, H, R } = L, al = L.alfa = new Float32Array(N * N), P = N / 4, rw = 2.3 * Math.max(.6, L.s), n1 = fbm(L, 6, 3);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, a = ((x + y) % P + P) % P, b = ((x - y) % P + P) % P, d = Math.min(a, P - a, b, P - b);
      if (d < rw) { const t = d / rw, v = .62 + (1 - t) * .12 + (n1[i] - .5) * .1; pon(A, i, [v * .97, v, v * 1.02]); al[i] = 1; H[i] = .0012 * Math.sqrt(1 - t * t); R[i] = .5; }
      else { pon(A, i, [.5, .5, .5]); al[i] = 0; H[i] = 0; }
    }
  }, { aoR: 1, aoP: .001, aoC: .2 }),

  vidrio: () => { const t = lienzo('vidrio', 128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w * .4, h); gr.addColorStop(0, '#7f9cad'); gr.addColorStop(.38, '#b9cdd6'); gr.addColorStop(.46, '#86a2b0'); gr.addColorStop(1, '#3d5564'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(28,34,38,.28)'; g.fillRect(0, h * .58, w, h * .42);          // interior en penumbra
    g.fillStyle = 'rgba(214,204,180,.35)'; g.fillRect(w * .62, h * .08, w * .34, h * .9);   // cortina
    g.fillStyle = 'rgba(235,228,210,.22)'; g.fillRect(w * .04, h * .06, w * .2, h * .88); }, { m: 1, rep: false });
    t.userData.pbr = { env: TX.entornoCielo() }; return t; },
  cielo: () => lienzo('cieloVentana', 512, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7fb0d6'); gr.addColorStop(.7, '#cfe0ea'); gr.addColorStop(1, '#e8eef0'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(41); g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(r() * w, r() * h * .45, 20 + r() * 50, 6 + r() * 10, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 16; i++) { const x = i * 34 + r() * 10 - 6, bh = 70 + r() * 170, bw = 22 + r() * 18; g.fillStyle = ['#8f97a0', '#a49a8e', '#7d8893', '#b3aa9c'][(r() * 4) | 0]; g.fillRect(x, h - bh, bw, bh);
      g.fillStyle = 'rgba(40,55,70,.45)'; for (let yy = h - bh + 8; yy < h - 30; yy += 12) for (let xx = x + 4; xx < x + bw - 4; xx += 7) g.fillRect(xx, yy, 4, 6); }
    g.fillStyle = '#4c6b3a'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(r() * w, h - 22 + r() * 10, 10 + r() * 16, 0, 7); g.fill(); } g.fillStyle = '#5d7e45'; g.fillRect(0, h - 18, w, 18); }, { m: 1, rep: false }),

  /* cielo de Bogotá en proyección equirrectangular, para reflejos de vidrios (envMap) */
  entornoCielo: () => { if (CACHE.entornoCielo) return CACHE.entornoCielo;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), w = 1024, h = 512, r = rng(77);
    const gr = g.createLinearGradient(0, 0, 0, h / 2); gr.addColorStop(0, '#3f78b8'); gr.addColorStop(.6, '#8fb8dc'); gr.addColorStop(1, '#dfe9ee'); g.fillStyle = gr; g.fillRect(0, 0, w, h / 2);
    for (let i = 0; i < 70; i++) { const x = r() * w, y = h * (.12 + r() * .3), rx = 30 + r() * 90; g.fillStyle = `rgba(255,255,255,${.25 + r() * .4})`; g.beginPath(); g.ellipse(x, y, rx, rx * (.18 + r() * .2), 0, 0, 7); g.fill(); }
    g.fillStyle = '#7f8a8f'; g.fillRect(0, h / 2 - 30, w, 30); for (let x = 0; x < w; x += 10 + r() * 20) { g.fillStyle = ['#6f7a80', '#8e8a84', '#5f6b62'][(r() * 3) | 0]; const bh = 8 + r() * 46; g.fillRect(x, h / 2 - bh, 8 + r() * 22, bh); }
    const gs = g.createLinearGradient(0, h / 2, 0, h); gs.addColorStop(0, '#6a6c60'); gs.addColorStop(1, '#3b3a33'); g.fillStyle = gs; g.fillRect(0, h / 2, w, h / 2);
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; CACHE.entornoCielo = t; return t; },
};

/* lienzo de canvas 2D (vidrio, vista por la ventana, letreros) */
function lienzo(nombre, w, h, dibujar, { m = 1, color = true, rep = true } = {}) {
  if (CACHE[nombre]) return CACHE[nombre];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  dibujar(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = ANISO; if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.userData.metros = m; CACHE[nombre] = t; return t;
}
/* letrero con texto (vallas, señales, rótulos) */
export function texTexto(clave, w, h, fondo, lineas, { borde = null, logo = false } = {}) {
  return lienzo('txt-' + clave, w, h, (g) => {
    g.fillStyle = fondo; g.fillRect(0, 0, w, h);
    if (borde) { g.strokeStyle = borde; g.lineWidth = Math.max(4, w / 60); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth); }
    for (const l of lineas) { g.fillStyle = l.c || '#fff'; g.font = `${l.b ? '700' : '500'} ${l.s}px -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif`; g.textAlign = l.a || 'center'; g.textBaseline = 'middle';
      const x = l.a === 'left' ? (l.x ?? 20) : w / 2; g.fillText(l.t, x, l.y); }
    if (logo) { g.fillStyle = '#4f8a2c'; g.beginPath(); g.arc(w - 60, 60, 34, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '800 30px sans-serif'; g.textAlign = 'center'; g.fillText('M', w - 60, 62); }
  }, { rep: false });
}
/* lienzo dinámico (pantallas, plano de la mesa) */
export function texDinamica(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  return { c, g: c.getContext('2d'), t, actualizar() { t.needsUpdate = true; } };
}

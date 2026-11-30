/* Punto ecológico de SepaR³a: 4 canecas de pedal sobre una tarima, con letrero de Maat arriba.
   Código de colores de Colombia (Res. 2184 de 2019) y, aparte, la caneca roja de posconsumo:
     1 blanco    Aprovechables      2 negro     No aprovechables
     3 verde     Orgánicos          4 especial  Posconsumo (rojo)
   Contrato (lo usa el juego, ver js/residuos3d.js):
     punto(K, { letrero = true, tamanos, cunchos = false }) →   cunchos: true agrega el balde de cunchos (devuelve cunchos: { grupo, boca }, clave 'cunchos')
                                        con letrero: false (la casa) no van postes, letrero ni tablero; solo las canecas sobre una base baja
      { grupo, canecas, abrir(clave), cerrar(clave), resaltar(clave|null), animar(dt) }
     canecas[clave] = { grupo, boca: THREE.Vector3 }   boca: punto del mundo por donde entra el residuo (se actualiza en animar)
   tamanos: { blanco: 1.3, negro: .9, … } escala de cada caneca (por defecto todas 1); el ancho se reparte según la escala.
   Medidas reales: canecas de 55 × 55 × 85 cm, conjunto de 2,64 m de ancho y 0,72 m de fondo. Origen: centro de la base,
   en el piso; las canecas miran hacia +z. Cada malla de una caneca lleva userData.clave. */

const CANECAS = [
  { clave: 'blanco', n: 1, nombre: 'Aprovechables', sub: ['Plástico, vidrio, metal,', 'papel y cartón limpios'], color: 0xeceeee, bolsa: 0xf7f7f4, tinta: '#ffffff', banda: '#56616a', icono: 'reciclar' },
  { clave: 'negro', n: 2, nombre: 'No aprovechables', sub: ['Servilletas, papel higiénico,', 'envolturas sucias'], color: 0x2a2c2f, bolsa: 0x161719, tinta: '#ffffff', banda: '#2a2c2f', icono: 'bolsa' },
  { clave: 'verde', n: 3, nombre: 'Orgánicos', sub: ['Restos de comida,', 'cáscaras y hojas'], color: 0x3c7d2a, bolsa: 0x4a9a30, tinta: '#ffffff', banda: '#3c7d2a', icono: 'hoja' },
  { clave: 'especial', n: 4, nombre: 'Posconsumo', sub: ['Pilas, bombillos', 'y medicamentos'], color: 0xc42a1f, bolsa: 0xd8352a, tinta: '#ffffff', banda: '#c42a1f', icono: 'pila' },
];
const ANCHO = .55, ALTO = .85, PASO = .64, TARIMA = .07;
const CUERPO = ALTO - .05;          // alto del cuerpo; la tapa completa los 85 cm

/* ---------- lienzos ---------- */
const CACHE = new Map();
function lienzo(THREE, clave, w, h, dibujar) {
  if (CACHE.has(clave)) return CACHE.get(clave);
  const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; CACHE.set(clave, t); return t;
}
const FUENTE = '"Nunito","Comfortaa",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function ajustar(g, t, max, tam, peso = 800) { let s = tam; do { g.font = `${peso} ${s}px ${FUENTE}`; s -= 2; } while (g.measureText(t).width > max && s > 10); }

/* íconos simples, en un cuadro de lado L con centro en (cx, cy) */
function icono(g, tipo, cx, cy, L, color) {
  g.save(); g.translate(cx, cy); g.fillStyle = color; g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
  if (tipo === 'reciclar') {          // tres flechas que se persiguen
    const R = L * .34; g.lineWidth = L * .11;
    for (let k = 0; k < 3; k++) {
      const a0 = -Math.PI / 2 + k * 2 * Math.PI / 3 + .32, a1 = a0 + 2 * Math.PI / 3 - .7;
      g.beginPath(); g.arc(0, 0, R, a0, a1); g.stroke();
      const ax = Math.cos(a1) * R, ay = Math.sin(a1) * R, tx = -Math.sin(a1), ty = Math.cos(a1), nx = Math.cos(a1), ny = Math.sin(a1), p = L * .17;
      g.beginPath(); g.moveTo(ax + tx * p * 1.1, ay + ty * p * 1.1); g.lineTo(ax + nx * p - tx * p * .3, ay + ny * p - ty * p * .3); g.lineTo(ax - nx * p - tx * p * .3, ay - ny * p - ty * p * .3); g.closePath(); g.fill();
    }
  } else if (tipo === 'bolsa') {      // bolsa de basura amarrada
    g.beginPath(); g.moveTo(-L * .08, -L * .22); g.bezierCurveTo(-L * .42, -L * .1, -L * .44, L * .38, -L * .2, L * .4); g.lineTo(L * .2, L * .4);
    g.bezierCurveTo(L * .44, L * .38, L * .42, -L * .1, L * .08, -L * .22); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-L * .06, -L * .2); g.lineTo(-L * .2, -L * .42); g.lineTo(-L * .02, -L * .3); g.lineTo(L * .2, -L * .42); g.lineTo(L * .06, -L * .2); g.closePath(); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = L * .03; g.beginPath(); g.moveTo(-L * .14, L * .05); g.quadraticCurveTo(-L * .04, L * .18, -L * .12, L * .32); g.stroke(); g.globalCompositeOperation = 'source-over';
  } else if (tipo === 'hoja') {       // hoja con nervadura
    g.rotate(-.5); g.beginPath(); g.moveTo(0, L * .42); g.bezierCurveTo(-L * .42, L * .1, -L * .3, -L * .32, 0, -L * .44); g.bezierCurveTo(L * .3, -L * .32, L * .42, L * .1, 0, L * .42); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = L * .04; g.beginPath(); g.moveTo(0, L * .36); g.lineTo(0, -L * .34); g.stroke();
    for (const s of [-1, 1]) for (const y of [-.12, .04, .2]) { g.beginPath(); g.moveTo(0, L * y); g.lineTo(s * L * .17, L * (y - .12)); g.stroke(); }
    g.globalCompositeOperation = 'source-over';
  } else if (tipo === 'pila') {       // pila y bombillo
    g.lineWidth = L * .06;
    rr(g, -L * .44, -L * .2, L * .2, L * .5, L * .04); g.fill(); g.fillRect(-L * .38, -L * .27, L * .08, L * .08);
    g.fillStyle = '#fff'; g.font = `900 ${L * .16}px ${FUENTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+', -L * .34, -L * .06); g.fillStyle = color;
    g.beginPath(); g.arc(L * .2, -L * .08, L * .2, Math.PI * .8, Math.PI * 2.2); g.lineTo(L * .3, L * .2); g.lineTo(L * .1, L * .2); g.closePath(); g.fill();
    g.fillRect(L * .1, L * .24, L * .2, L * .05); g.fillRect(L * .12, L * .32, L * .16, L * .05);
  }
  g.restore();
}

/* etiqueta de cada caneca (se usa en el frente de la caneca y en el tablero de atrás) */
function texEtiqueta(THREE, C) {
  return lienzo(THREE, 'etq-' + C.clave, 512, 512, (g, w, h) => {
    const borde = C.clave === 'blanco' ? '#9aa3aa' : C.banda;
    g.clearRect(0, 0, w, h); rr(g, 6, 6, w - 12, h - 12, 46); g.fillStyle = '#fbfaf6'; g.fill(); g.lineWidth = 12; g.strokeStyle = borde; g.stroke();
    rr(g, 26, 26, w - 52, 128, 30); g.fillStyle = C.banda; g.fill();       // franja del color, separada del borde por blanco
    // número en un círculo
    g.beginPath(); g.arc(96, 90, 48, 0, 7); g.fillStyle = '#ffffff'; g.fill();
    g.fillStyle = C.banda; g.font = `900 70px ${FUENTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(C.n), 96, 94);
    // nombre
    g.fillStyle = C.tinta; g.textAlign = 'left'; const pal = C.nombre.split(' ');
    if (pal.length > 1) { ajustar(g, pal[1], 318, 50); g.fillText(pal[0], 160, 66); g.fillText(pal[1], 160, 114); }
    else { ajustar(g, C.nombre, 318, 56); g.fillText(C.nombre, 160, 92); }
    // ícono grande
    const ci = C.banda;
    g.beginPath(); g.arc(w / 2, 282, 98, 0, 7); g.fillStyle = C.banda + '22'; g.fill();
    icono(g, C.icono, w / 2, 282, 170, ci);
    g.fillStyle = '#3a3f44'; g.textAlign = 'center'; g.font = `700 30px ${FUENTE}`;
    g.fillText(C.sub[0], w / 2, 420); g.fillText(C.sub[1], w / 2, 458);
  });
}

/* letrero de arriba: «Punto ecológico», en el verde de Maat */
function texLetrero(THREE) {
  return lienzo(THREE, 'letrero-punto', 1600, 224, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2d5b1c'); gr.addColorStop(.55, '#4f8a2c'); gr.addColorStop(1, '#6aa53b');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.08)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(w * (.2 + k * .17), h * 1.6, 180 + k * 40, 0, 7); g.fill(); }
    // logo: círculo blanco con la M de Maat
    g.beginPath(); g.arc(118, h / 2, 76, 0, 7); g.fillStyle = '#fff'; g.fill();
    g.fillStyle = '#4f8a2c'; g.font = `900 92px ${FUENTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', 118, h / 2 + 6);
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `900 108px ${FUENTE}`; g.fillText('Punto ecológico', 228, h / 2 - 10);
    g.font = `700 34px ${FUENTE}`; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('Separa en la fuente · Maat', 234, h / 2 + 70);
    // los 4 colores, con su número
    const col = ['#eceeee', '#2a2c2f', '#3c7d2a', '#c42a1f'];
    col.forEach((c, i) => { const x = 1130 + i * 112, y = h / 2; g.beginPath(); g.arc(x, y, 44, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke();
      g.fillStyle = i === 0 ? '#3d4850' : '#fff'; g.font = `900 52px ${FUENTE}`; g.textAlign = 'center'; g.fillText(String(i + 1), x, y + 3); });
  });
}
/* plástico soplado: grano fino y líneas verticales del molde (se multiplica por el color de cada caneca) */
function texPlastico(THREE) {
  return lienzo(THREE, 'plastico-caneca', 256, 256, (g, w, h) => {
    g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h);
    let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 2600; k++) { const v = 222 + r() * 33 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    for (let k = 0; k < 12; k++) { g.fillStyle = `rgba(0,0,0,${.012 + r() * .018})`; g.fillRect(r() * w, 0, 1 + r() * 3, h); }
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.85, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(60,50,40,.18)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);       // algo de polvo y roce abajo
  });
}
/* adentro de la caneca: la bolsa vista desde arriba, más oscura hacia el fondo */
function texBoca(THREE) {
  return lienzo(THREE, 'boca-caneca', 128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * .62); gr.addColorStop(0, '#0c0c0c'); gr.addColorStop(.6, '#3a3a3a'); gr.addColorStop(1, '#bdbdbd');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

/* ---------- geometrías (una sola vez, compartidas por las cuatro canecas) ---------- */
function geometrias(K) {
  const { THREE, geo } = K;
  // cuerpo: caja redondeada que se angosta hacia abajo (como las canecas de pedal apilables)
  const cuerpo = geo.cajaGeo(ANCHO - .01, CUERPO, ANCHO - .01, { r: .05 });
  const p = cuerpo.attributes.position, uv = cuerpo.attributes.uv, n = cuerpo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + CUERPO / 2, s = .9 + .1 * y / CUERPO;
    p.setXYZ(i, p.getX(i) * s, y, p.getZ(i) * s);
    // coordenadas: u alrededor, v a lo alto (para el grano del plástico)
    const ax = Math.abs(n.getX(i)), az = Math.abs(n.getZ(i));
    uv.setXY(i, (ax > az ? p.getZ(i) : p.getX(i)) * 2 + (ax > az ? .5 : 0), y / CUERPO);
  }
  cuerpo.computeBoundingSphere();
  // contorno para resaltar: el cuerpo inflado por sus normales
  const contorno = cuerpo.clone(), pc = contorno.attributes.position;
  for (let i = 0; i < pc.count; i++) pc.setXYZ(i, pc.getX(i) + n.getX(i) * .03, pc.getY(i) + n.getY(i) * .03, pc.getZ(i) + n.getZ(i) * .03);
  // bolsa que asoma por el borde: una franja arrugada alrededor de la boca, doblada sobre el borde
  const bolsa = bolsaGeo(THREE, ANCHO / 2 + .004, .055);
  const tapa = geo.cajaGeo(ANCHO + .02, .04, ANCHO + .02, { r: .018 });
  const tapaAlta = geo.cajaGeo(ANCHO - .1, .022, ANCHO - .1, { r: .02 });
  const contornoTapa = geo.cajaGeo(ANCHO + .055, .07, ANCHO + .055, { r: .03 });
  return { cuerpo, contorno, bolsa, tapa, tapaAlta, contornoTapa };
}
function bolsaGeo(THREE, a, rEsq) {
  // perímetro de un cuadrado redondeado de semilado a (punto y normal hacia afuera): por cada lado, un tramo recto y una esquina
  const per = [], RECTO = 20, ARCO = 10;
  for (let q = 0; q < 4; q++) {
    const c = Math.cos(-q * Math.PI / 2), s = Math.sin(-q * Math.PI / 2), rot = (x, z, nx, nz) => per.push([x * c - z * s, x * s + z * c, nx * c - nz * s, nx * s + nz * c]);
    for (let k = 0; k < RECTO; k++) rot(-a + rEsq + 2 * (a - rEsq) * k / RECTO, a, 0, 1);
    for (let k = 0; k < ARCO; k++) { const t = k / ARCO * Math.PI / 2; rot(a - rEsq + Math.sin(t) * rEsq, a - rEsq + Math.cos(t) * rEsq, Math.sin(t), Math.cos(t)); }
  }
  per.push(per[0]); const M = per.length - 1;
  const filas = 9, pos = [], uvs = [], idx = [];
  const T = Math.PI * 2, ruido = (u, k) => Math.sin(u * T * 6 + k) * .5 + Math.sin(u * T * 15 + k * 2.3) * .3 + Math.sin(u * T * 29 + k * .7) * .2;   // cierra sin costura
  for (let j = 0; j <= filas; j++) {
    for (let k = 0; k <= M; k++) {
      const [x, z, nx, nz] = per[k], u = k / M;
      const cuelga = .07 + .05 * (ruido(u, 1.7) * .5 + .5);          // cuánto cuelga por fuera (de 7 a 12 cm)
      let off, y;
      if (j === 0) { off = -.028; y = .004; }                          // adentro de la boca
      else if (j === 1) { off = -.008; y = .022; }                     // sobre el borde
      else if (j === 2) { off = .012; y = .018; }
      else { const t = (j - 2) / (filas - 2); off = .014 + .01 * t; y = .01 - cuelga * t; }
      const arr = j >= 2 ? (.006 + .004 * (j / filas)) * ruido(u, j * .4) : 0;   // pliegues verticales
      pos.push(x + nx * (off + arr), y, z + nz * (off + arr)); uvs.push(u * 8, j / filas);
    }
  }
  for (let j = 0; j < filas; j++) for (let k = 0; k < M; k++) { const a0 = j * (M + 1) + k, b0 = a0 + M + 1; idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function punto(K, { letrero = true, tamanos = null, cunchos = false } = {}) {
  const { THREE, geo } = K;
  const BASE = letrero ? TARIMA : .022;      // sin letrero (la casa): una base baja y discreta
  // tamaño de cada caneca (escala) y su lugar: cada una ocupa PASO × escala de ancho, así no se montan
  const ESC = CANECAS.map(C => Math.max(.3, Math.min(2, +(tamanos && tamanos[C.clave]) || 1)));
  const ANCHOS = ESC.map(e => PASO * e), TOTAL = ANCHOS.reduce((a, b) => a + b, 0);
  const X = []; { let x = -TOTAL / 2; for (const a of ANCHOS) { X.push(x + a / 2); x += a; } }
  const FONDO_T = Math.max(.72, ANCHO * Math.max(...ESC) + .06 + (letrero ? .1 : .02));     // con letrero, espacio atrás para que la tapa abra sin tocar el tablero
  const Z = ESC.map(e => FONDO_T / 2 - .035 - ANCHO * e / 2);      // todas alineadas al frente de la base
  const grupo = new THREE.Group(); grupo.name = 'punto-ecologico';
  const G = geometrias(K), plast = texPlastico(THREE);
  const metal = new THREE.MeshStandardMaterial({ color: 0x5d646b, metalness: .75, roughness: .38 });
  const metalClaro = new THREE.MeshStandardMaterial({ color: 0xb8bec4, metalness: .85, roughness: .3 });

  /* ---- tarima de plástico reciclado: marco y listones, con una franja de color bajo cada caneca ---- */
  const madera = new THREE.MeshStandardMaterial({ color: 0x55575a, roughness: .72, map: lienzo(THREE, 'tarima', 256, 64, (g, w, h) => {
    g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, w, h); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 60; k++) { g.strokeStyle = `rgba(0,0,0,${.04 + r() * .07})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const y = r() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + (r() - .5) * 8, w * .7, y + (r() - .5) * 8, w, y); g.stroke(); }
    for (let k = 0; k < 500; k++) { const v = 170 + r() * 80 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * w, r() * h, 1.5, 1.5); } }) });
  const ANCHO_T = TOTAL + .08, tar = new THREE.Group();
  if (!letrero) {
    // base discreta: una plataforma baja gris cálido con canto redondeado y una franja fina de color bajo cada caneca
    const gris = new THREE.MeshStandardMaterial({ color: 0x8d8a84, roughness: .7, map: madera.map });
    tar.add(geo.caja(ANCHO_T - .04, BASE, FONDO_T - .02, gris, 0, BASE / 2, 0, { r: .008 }));
    CANECAS.forEach((C, i) => { const m = new THREE.MeshStandardMaterial({ color: C.color, roughness: .45 }); tar.add(geo.caja(ANCHOS[i] - .16 * ESC[i], .006, .01, m, X[i], BASE * .55, (FONDO_T - .02) / 2 + .001)); });
  } else {
    tar.add(geo.caja(ANCHO_T, .03, FONDO_T, metal, 0, .015, 0));
    for (let k = 0; k < 6; k++) tar.add(geo.caja(ANCHO_T - .02, .035, FONDO_T / 6 - .012, madera, 0, .03 + .0175, -FONDO_T / 2 + FONDO_T / 12 + k * FONDO_T / 6, { r: .006 }));
    // zócalo del frente con las franjas de color
    CANECAS.forEach((C, i) => { const m = new THREE.MeshStandardMaterial({ color: C.color, roughness: .45 }); tar.add(geo.caja(ANCHOS[i] - .1 * ESC[i], .03, .012, m, X[i], .035, FONDO_T / 2 + .004)); });
    // postes y tablero de atrás
    const ZP = -FONDO_T / 2 + .03, ALTO_P = 2.02;
    for (const s of [-1, 1]) {
      tar.add(geo.caja(.05, ALTO_P, .05, metal, s * (ANCHO_T / 2 - .03), TARIMA + ALTO_P / 2, ZP, { r: .008 }));
      tar.add(geo.caja(.12, .012, .12, metalClaro, s * (ANCHO_T / 2 - .03), TARIMA + .006, ZP));
    }
    const tablero = new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: .6, metalness: .1 });
    tar.add(geo.caja(ANCHO_T - .08, .62, .02, tablero, 0, TARIMA + 1.27, ZP - .005, { r: .01 }));
    tar.add(geo.caja(ANCHO_T - .08, .025, .04, metal, 0, TARIMA + .95, ZP + .005));
    // tablero: la etiqueta de cada caneca, grande, encima de su caneca
    CANECAS.forEach((C, i) => {
      const m = new THREE.MeshStandardMaterial({ map: texEtiqueta(THREE, C), roughness: .55, transparent: true, alphaTest: .5 });
      const L = Math.min(.5, ANCHOS[i] - .06); const pl = new THREE.Mesh(new THREE.PlaneGeometry(L, L), m); pl.position.set(X[i], TARIMA + 1.28, ZP + .007); pl.receiveShadow = true; tar.add(pl);
    });
    // letrero de Maat arriba
    const mLetrero = new THREE.MeshStandardMaterial({ map: texLetrero(THREE), roughness: .5 });
    const verdeOsc = new THREE.MeshStandardMaterial({ color: 0x2d5b1c, roughness: .5 });
    const YL = TARIMA + 1.82;
    tar.add(geo.caja(ANCHO_T + .04, .37, .05, verdeOsc, 0, YL, ZP, { r: .012 }));
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO_T, ANCHO_T * 224 / 1600), mLetrero); pl.position.set(0, YL, ZP + .0255); tar.add(pl);
  }
  grupo.add(geo.fundir(tar));       // todo lo fijo, en pocas mallas

  /* ---- canecas ---- */
  const canecas = {}, est = {};
  const bocaMat = new THREE.MeshStandardMaterial({ map: texBoca(THREE), roughness: .5 });
  CANECAS.forEach((C, i) => {
    const g = new THREE.Group(); g.name = 'caneca-' + C.clave; g.position.set(X[i], BASE, Z[i]); g.scale.setScalar(ESC[i]); grupo.add(g);
    const cuerpoM = new THREE.MeshPhysicalMaterial({ color: C.color, map: plast, roughness: C.clave === 'negro' ? .5 : .42, clearcoat: .35, clearcoatRoughness: .45, emissive: 0xffffff, emissiveIntensity: 0 });
    const tapaM = new THREE.MeshPhysicalMaterial({ color: C.color, map: plast, roughness: .36, clearcoat: .5, clearcoatRoughness: .3, emissive: 0xffffff, emissiveIntensity: 0 });
    const bolsaM = new THREE.MeshPhysicalMaterial({ color: C.bolsa, roughness: .32, clearcoat: .7, clearcoatRoughness: .25, side: THREE.DoubleSide, sheen: .4, sheenColor: 0xffffff });
    const cuerpo = new THREE.Mesh(G.cuerpo, cuerpoM); cuerpo.castShadow = cuerpo.receiveShadow = true; g.add(cuerpo);
    // boca (adentro de la bolsa) y la bolsa que se dobla sobre el borde
    const boca = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO - .07, ANCHO - .07), new THREE.MeshStandardMaterial({ map: bocaMat.map, color: new THREE.Color(C.clave === 'blanco' ? 0xcfd2d2 : C.bolsa).multiplyScalar(C.clave === 'negro' ? 1 : .8), roughness: .5 }));
    boca.rotation.x = -Math.PI / 2; boca.position.y = CUERPO + .003; g.add(boca);
    const bolsa = new THREE.Mesh(G.bolsa, bolsaM); bolsa.position.y = CUERPO; bolsa.castShadow = true; bolsa.receiveShadow = true; g.add(bolsa);
    // relieves del molde a los lados: dos costillas verticales por cara lateral y una agarradera
    for (const s of [-1, 1]) {
      for (const dz of [-.12, .12]) { const c = geo.caja(.012, CUERPO * .62, .03, cuerpoM, s * (ANCHO / 2 - .012), CUERPO * .45, dz, { r: .005 }); c.rotation.z = s * .045; g.add(c); }
      g.add(geo.caja(.03, .03, .2, tapaM, s * (ANCHO / 2 + .004), CUERPO - .09, 0, { r: .012 }));
    }
    // etiqueta del frente (un poco inclinada, como la cara de la caneca)
    const etq = new THREE.Mesh(new THREE.PlaneGeometry(.36, .36), new THREE.MeshStandardMaterial({ map: texEtiqueta(THREE, C), roughness: .5, transparent: true, alphaTest: .5, emissive: 0xffffff, emissiveIntensity: 0 }));
    const yE = CUERPO * .58, sE = .9 + .1 * yE / CUERPO; etq.position.set(0, yE, (ANCHO - .01) / 2 * sE + .003); etq.rotation.x = Math.atan(.1 * (ANCHO - .01) / 2 / CUERPO); etq.receiveShadow = true; g.add(etq);
    // en una caneca pequeña la etiqueta no baja de 26 cm (cabiendo en la cara), para que se siga leyendo
    { const e = ESC[i], k = Math.min(.88 * ANCHO * e, Math.max(.36 * e, .26)) / (.36 * e); etq.scale.setScalar(k); }
    // tapa con bisagra atrás
    const piv = new THREE.Group(); piv.position.set(0, CUERPO + .012, -ANCHO / 2 - .002); g.add(piv);
    const tapa = new THREE.Mesh(G.tapa, tapaM); tapa.position.set(0, .02, ANCHO / 2 + .002); tapa.castShadow = tapa.receiveShadow = true; piv.add(tapa);
    const alta = new THREE.Mesh(G.tapaAlta, tapaM); alta.position.set(0, .046, ANCHO / 2 + .01); alta.castShadow = true; piv.add(alta);
    const ceja = geo.caja(.22, .022, .035, tapaM, 0, .012, ANCHO + .02, { r: .01 }); piv.add(ceja);        // ceja del frente para levantarla a mano
    for (const s of [-1, 1]) { const b = geo.cil(.014, .014, .07, metal, s * .17, 0, -.004, 12); b.rotation.z = Math.PI / 2; g.add(b); b.position.y = CUERPO + .012; b.position.z = -ANCHO / 2 - .006; }
    // pedal
    const pivP = new THREE.Group(); pivP.position.set(0, .07, ANCHO / 2 - .03); g.add(pivP);
    const pedal = geo.caja(.2, .028, .11, metal, 0, 0, .06, { r: .01 }); pivP.add(pedal);
    pivP.add(geo.caja(.17, .006, .07, new THREE.MeshStandardMaterial({ color: 0x1f2123, roughness: .9 }), 0, .016, .07));
    // contornos para resaltar
    const brillo = new THREE.MeshBasicMaterial({ color: 0xffe36b, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const cont = new THREE.Mesh(G.contorno, brillo); cont.visible = false; g.add(cont);
    const contT = new THREE.Mesh(G.contornoTapa, brillo); contT.position.set(0, .03, ANCHO / 2 + .002); contT.visible = false; piv.add(contT);
    g.traverse(o => { if (o.isMesh) o.userData.clave = C.clave; });
    canecas[C.clave] = { grupo: g, boca: new THREE.Vector3() };
    est[C.clave] = { piv, pivP, cuerpoM, tapaM, etqM: etq.material, brillo, cont, contT, abre: 0, abreObj: 0, res: 0, resObj: 0, t: Math.random() * 6 };
  });

  /* ---- recipiente de cunchos (oficina y cafetería): balde con embudo y rejilla, a la derecha de las canecas ---- */
  let cun = null;
  if (cunchos) {
    const cg = new THREE.Group(); cg.name = 'cunchos'; cg.position.set(ANCHO_T / 2 + .3, 0, FONDO_T / 2 - .2); grupo.add(cg);
    const balde = new THREE.MeshPhysicalMaterial({ color: 0x2f7fc0, map: plast, roughness: .4, clearcoat: .4, emissive: 0xffffff, emissiveIntensity: 0 });
    const H = .42, perfil = [[0, 0], [.13, 0], [.135, .01], [.155, H - .03], [.168, H - .02], [.17, H], [.158, H + .004]];
    const cuerpo = new THREE.Mesh(new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), 40), balde); cuerpo.castShadow = cuerpo.receiveShadow = true; cg.add(cuerpo);
    // aros de refuerzo
    for (const y of [.06, .345]) { const a = new THREE.Mesh(new THREE.TorusGeometry(.136 + y * .05, .006, 6, 40).rotateX(Math.PI / 2), balde); a.position.y = y; cg.add(a); }
    // embudo encima: cono que baja hacia el balde, con rejilla para retener los sólidos (bolsitas de té, tapas)
    const embM = new THREE.MeshPhysicalMaterial({ color: 0xe9edf0, roughness: .3, clearcoat: .5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0 });
    const emb = new THREE.Mesh(new THREE.LatheGeometry([[.035, H - .1], [.05, H - .04], [.15, H + .03], [.162, H + .045], [.166, H + .05]].map(([r, y]) => new THREE.Vector2(r, y)), 40), embM); emb.castShadow = true; cg.add(emb);
    const rej = new THREE.Group(), acero = new THREE.MeshStandardMaterial({ color: 0x9aa2aa, metalness: .9, roughness: .3 });
    for (let k = -6; k <= 6; k++) { const l = 2 * Math.sqrt(Math.max(0, .148 ** 2 - (k * .022) ** 2)); if (l < .02) continue; rej.add(geo.caja(.004, .004, l, acero, k * .022, 0, 0, { sombra: false })); }
    rej.add(geo.caja(.27, .004, .006, acero, 0, .002, 0, { sombra: false }));
    const aro = new THREE.Mesh(new THREE.TorusGeometry(.149, .004, 6, 40).rotateX(Math.PI / 2), acero); rej.add(aro);
    rej.position.y = H + .03; cg.add(rej);
    // agarradera
    const asa = new THREE.Mesh(new THREE.TorusGeometry(.17, .005, 6, 30, Math.PI), acero); asa.rotation.set(-1.15, 0, 0); asa.position.y = H - .02;      // agarradera acostada hacia atrás (no tapa la etiqueta) cg.add(asa);
    // etiqueta «Cunchos»
    const etqT = lienzo(THREE, 'etq-cunchos', 512, 384, (g, w, h) => {
      rr(g, 6, 6, w - 12, h - 12, 40); g.fillStyle = '#fbfaf6'; g.fill(); g.lineWidth = 12; g.strokeStyle = '#2f7fc0'; g.stroke();
      rr(g, 26, 26, w - 52, 120, 28); g.fillStyle = '#2f7fc0'; g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 84px ${FUENTE}`; g.fillText('Cunchos', w / 2, 90);
      // vaso que se vacía
      g.save(); g.translate(w / 2 - 40, 250); g.rotate(-.6); g.fillStyle = '#2f7fc0'; g.beginPath(); g.moveTo(-34, -46); g.lineTo(34, -46); g.lineTo(24, 46); g.lineTo(-24, 46); g.closePath(); g.fill(); g.restore();
      g.fillStyle = '#5aa8e0'; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(w / 2 + 30 + k * 6, 236 + k * 24, 8, 12, 0, 0, 7); g.fill(); }
      g.fillStyle = '#3a3f44'; g.font = `700 30px ${FUENTE}`; g.fillText('Restos de café, jugo y gaseosa', w / 2, 340);
    });
    const etqM = new THREE.MeshStandardMaterial({ map: etqT, roughness: .5, transparent: true, alphaTest: .5, emissive: 0xffffff, emissiveIntensity: 0 });
    const etq = new THREE.Mesh(new THREE.CylinderGeometry(.1525, .1435, .19, 24, 1, true, Math.PI / 4 - .82, 1.64), etqM); etq.position.y = .2; cg.add(etq);     // curva, pegada al balde
    // contorno para resaltar
    const brillo = new THREE.MeshBasicMaterial({ color: 0xffe36b, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const cont = new THREE.Mesh(new THREE.LatheGeometry([[0, -.01], [.15, -.01], [.185, H + .07], [0, H + .07]].map(([r, y]) => new THREE.Vector2(r, y)), 32), brillo); cont.visible = false; cg.add(cont);
    cg.traverse(o => { if (o.isMesh) o.userData.clave = 'cunchos'; });
    cun = { grupo: cg, boca: new THREE.Vector3(), mats: [balde, embM, etqM], brillo, cont, res: 0, resObj: 0, t: 0, alto: H + .06 };
  }

  const actualizar = () => {
    grupo.updateMatrixWorld(true);
    for (const k in canecas) canecas[k].grupo.localToWorld(canecas[k].boca.set(0, CUERPO + .06, .03));
    if (cun) cun.grupo.localToWorld(cun.boca.set(0, cun.alto, 0));
  };
  actualizar();
  const existe = k => { if (k === 'cunchos' && cun) return false; if (!est[k]) console.warn('punto: caneca desconocida', k); return !!est[k]; };
  return {
    grupo, canecas,
    cunchos: cun ? { grupo: cun.grupo, boca: cun.boca } : null,
    abrir(k) { if (existe(k)) est[k].abreObj = 1; },
    cerrar(k) { if (k == null) { for (const c in est) est[c].abreObj = 0; } else if (existe(k)) est[k].abreObj = 0; },
    resaltar(k) { for (const c in est) est[c].resObj = c === k ? 1 : 0; if (cun) cun.resObj = k === 'cunchos' ? 1 : 0; },
    animar(dt) {
      dt = Math.min(dt || 0, .1);
      for (const k in est) {
        const e = est[k];
        // tapa: abre rápido con un leve rebote y cierra con suavidad
        const vel = e.abreObj > e.abre ? 9 : 6; e.abre += (e.abreObj - e.abre) * (1 - Math.exp(-dt * vel));
        if (Math.abs(e.abreObj - e.abre) < 1e-4) e.abre = e.abreObj;
        const a = e.abre, reb = e.abreObj ? Math.sin(a * Math.PI) * .06 : 0;
        e.piv.rotation.x = -(a * 1.75 + reb);
        e.pivP.rotation.x = a * .22;
        // resaltado: brillo suave que respira
        e.res += (e.resObj - e.res) * (1 - Math.exp(-dt * 10)); e.t += dt;
        const r = e.res < .005 ? 0 : e.res, pulso = .75 + .25 * Math.sin(e.t * 4.2);
        e.cont.visible = e.contT.visible = r > 0;
        e.brillo.opacity = .9 * r * pulso;
        e.cuerpoM.emissiveIntensity = e.tapaM.emissiveIntensity = (k === 'negro' ? .04 : k === 'blanco' ? .0 : .045) * r;
        e.etqM.emissiveIntensity = .12 * r;
      }
      if (cun) { cun.res += (cun.resObj - cun.res) * (1 - Math.exp(-dt * 10)); cun.t += dt; const r = cun.res < .005 ? 0 : cun.res;
        cun.cont.visible = r > 0; cun.brillo.opacity = .9 * r * (.75 + .25 * Math.sin(cun.t * 4.2)); for (const m of cun.mats) m.emissiveIntensity = .05 * r; }
      actualizar();
    },
  };
}

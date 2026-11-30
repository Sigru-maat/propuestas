/* Más residuos de la casa para SepaR³a (cocina, aseo, ropa, papeles, envases), modelados por código (sin imágenes ni modelos descargados).
   MODELOS = { id: (K) => THREE.Group }. Escala real en metros; origen en el centro de la base (el objeto se apoya en y = 0).
   Mismo estilo que js/res/casa.js: colores francos, etiquetas grandes dibujadas en canvas, siluetas que se reconocen sin leer,
   materiales PBR. Grupos que el juego maneja: capa(g, 'liquido') se oculta al «Vaciar» y capa(g, 'sucio') al «Lavar».
   Ver el contrato en js/residuos3d.js. */
import * as THREE from 'three';

/* ---------- utilidades (copiadas de casa.js: allá no se exportan) ---------- */
const TAU = Math.PI * 2;
const FUENTE = '"Nunito","Comfortaa",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
const TX = new Map(), MT = new Map(), GE = new Map();
function lz(clave, w, h, dibujar, { rep = false } = {}) {        // textura de canvas, una sola vez
  if (TX.has(clave)) return TX.get(clave);
  const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  TX.set(clave, t); return t;
}
const mt = (clave, f) => { if (!MT.has(clave)) MT.set(clave, f()); return MT.get(clave); };   // material compartido
const ge = (clave, f) => { if (!GE.has(clave)) GE.set(clave, f()); return GE.get(clave); };   // geometría compartida
const std = (p) => new THREE.MeshStandardMaterial({ roughness: .6, metalness: 0, ...p });
const fis = (p) => new THREE.MeshPhysicalMaterial({ roughness: .4, metalness: 0, ...p });
function M(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }
const torno = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function azar(s) { let x = s >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
function h3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function ruido3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), u), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), u), v),
           L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), u), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), u), v), w);
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function texto(g, t, x, y, tam, color, { peso = 900, al = 'center', borde = null, bw = 0, max = 0 } = {}) {
  let s = tam; g.font = `${peso} ${s}px ${FUENTE}`; if (max) while (g.measureText(t).width > max && s > 8) { s -= 2; g.font = `${peso} ${s}px ${FUENTE}`; }
  g.textAlign = al; g.textBaseline = 'middle';
  if (borde) { g.lineWidth = bw; g.strokeStyle = borde; g.lineJoin = 'round'; g.strokeText(t, x, y); }
  g.fillStyle = color; g.fillText(t, x, y);
}
function moteado(g, w, h, n, colores, tam, semilla, alfa = [.15, .5]) {
  const r = azar(semilla);
  for (let i = 0; i < n; i++) { g.globalAlpha = alfa[0] + r() * (alfa[1] - alfa[0]); g.fillStyle = colores[i % colores.length]; const s = tam * (.4 + r()); g.beginPath(); g.ellipse(r() * w, r() * h, s, s * (.5 + r() * .5), r() * 3, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}
function mancha(g, x, y, R, color, alfa, semilla) {     // mancha de borde irregular (grasa, salsa)
  const r = azar(semilla); g.save(); g.globalAlpha = alfa; g.fillStyle = color; g.beginPath();
  const n = 18; for (let k = 0; k <= n; k++) { const a = k / n * TAU, rad = R * (.7 + r() * .45); const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad * .85; k ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.fill(); g.globalAlpha = alfa * .6; g.lineWidth = R * .08; g.strokeStyle = color; g.stroke(); g.restore();
}
function barras(g, x, y, w, h, semilla = 3) { const r = azar(semilla); g.fillStyle = '#fff'; g.fillRect(x - 6, y - 6, w + 12, h + 12); g.fillStyle = '#111'; let px = x; while (px < x + w - 3) { const b = 2 + (r() * 4 | 0); g.fillRect(px, y, b, h); px += b + 2 + (r() * 4 | 0); } }
/* deforma una geometría con ruido (arrugas) a partir de la dirección de cada vértice */
function arrugar(geo, amp, frec, semilla = 1) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize();
    const d = (ruido3(n.x * frec + semilla, n.y * frec, n.z * frec) - .5) * 1.4 + (ruido3(n.x * frec * 2.7, n.y * frec * 2.7 + semilla, n.z * frec * 2.7) - .5) * .6;
    v.multiplyScalar(1 + d * amp); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals(); return geo;
}
/* recorre los vértices de una geometría con f(v, i) y recalcula normales */
function deformar(geo, f) { const p = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v, i); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); return geo; }
/* cilindro abierto (para etiquetas que envuelven) con u alrededor y v a lo alto */
const banda = (r, h, seg = 48, arco = TAU, desde = 0) => new THREE.CylinderGeometry(r, r, h, seg, 1, true, desde, arco);
/* tubo de radio variable a lo largo de una curva; sy aplana la sección en vertical (medias, cintas). u = largo, v = alrededor */
function tuboVar(curva, n, nr, rf, sy = 1) {
  const pos = [], uv = [], idx = [], up = new THREE.Vector3(0, 1, 0), B = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const t = i / n, P = curva.getPointAt(t), T = curva.getTangentAt(t), r = rf(t);
    B.crossVectors(T, up); if (B.lengthSq() < 1e-6) B.set(1, 0, 0); B.normalize(); N.crossVectors(B, T).normalize();
    for (let j = 0; j <= nr; j++) { const a = j / nr * TAU, c = Math.cos(a) * r, s = Math.sin(a) * r * sy;
      pos.push(P.x + B.x * c + N.x * s, P.y + B.y * c + N.y * s, P.z + B.z * c + N.z * s); uv.push(t, j / nr); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < nr; j++) { const a = i * (nr + 1) + j, b = a + nr + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  q.setIndex(idx); q.computeVertexNormals(); return q;
}
const curva = (pts) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
/* rectángulo redondeado como contorno de THREE.Shape / THREE.Path */
function rrS(s, x, y, w, h, r) { s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
const forma = (f) => { const s = new THREE.Shape(); f(s); return s; };
/* extruye una forma del plano XY hacia +z con bisel; la deja apoyada en y = 0 y centrada en z */
function extruir(s, d, b = 0, seg = 3) { const q = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: seg, curveSegments: 20 }); q.translate(0, b, -d / 2); return q; }

/* grupos que el juego maneja: líquido (se oculta al «Vaciar») y sucio (se oculta al «Lavar»). El envase queda limpio debajo. */
function capa(g, tipo) { const c = new THREE.Group(); c.name = tipo; g.userData[tipo] = c; g.add(c); return c; }

/* materiales base */
const vidrio = (color = 0xeaf6f2, op = .3) => fis({ color, transparent: true, opacity: op, roughness: .08, clearcoat: .3, clearcoatRoughness: .1, depthWrite: false, envMapIntensity: .55 });
const aluminio = () => mt('aluminio', () => std({ color: 0xd3d7dc, metalness: 1, roughness: .28 }));
const negro = () => mt('negro-boca', () => std({ color: 0x111111, roughness: .8 }));
const invisible = () => mt('invisible', () => new THREE.MeshBasicMaterial({ visible: false }));
/* espuma de icopor: bolitas apretadas (se repite; las UV de extrusiones van en metros) */
const texIcopor = () => lz('icopor', 256, 256, (c, w, h) => {
  c.fillStyle = '#f6f6f2'; c.fillRect(0, 0, w, h); const r = azar(17);
  for (let k = 0; k < 260; k++) { const x = r() * w, y = r() * h, s = 6 + r() * 7; c.strokeStyle = `rgba(190,190,180,${.25 + r() * .3})`; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, s, 0, TAU); c.stroke(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(x - s * .3, y - s * .3, s * .35, 0, TAU); c.fill(); }
}, { rep: true });
/* rosca E27 (bombillos) */
function roscaE27(g) {
  const rosca = [[0, 0], [.004, 0], [.006, .0025], [.0118, .003]]; for (let k = 0; k <= 24; k++) rosca.push([.0128 + .0011 * Math.sin(k / 24 * TAU * 6), .004 + k * .001]); rosca.push([.0132, .029]);
  g.add(M(ge('e27-rosca', () => torno(rosca, 36)), mt('rosca', () => std({ color: 0xc9ccd0, metalness: 1, roughness: .3 }))));
  g.add(M(ge('e27-punta', () => new THREE.CylinderGeometry(.004, .004, .003, 16)), mt('laton', () => std({ color: 0xc8a050, metalness: 1, roughness: .35 })), 0, .0012, 0));
  g.add(M(ge('e27-aisl', () => new THREE.CylinderGeometry(.0105, .006, .0035, 24)), mt('negro-vidrio', () => std({ color: 0x151515, roughness: .3 })), 0, .0035, 0));
}

/* ======================================================================================= */
/* ---------- envases plásticos ---------- */

/* galón de detergente líquido: blanco, con asa hueca, etiqueta azul; destapado, con detergente azul en la boca */
function detergente() {
  const g = new THREE.Group(), D = .095, b = .007;
  const mP = mt('det-plast', () => fis({ color: 0xf7f8fa, roughness: .38, clearcoat: .35 }));
  g.add(M(ge('det-cuerpo', () => extruir(forma(s => { s.moveTo(-.07, 0); s.lineTo(.07, 0); s.quadraticCurveTo(.075, 0, .075, .008); s.lineTo(.075, .17); s.quadraticCurveTo(.075, .2, .045, .208);
    s.lineTo(-.045, .208); s.quadraticCurveTo(-.075, .2, -.075, .17); s.lineTo(-.075, .008); s.quadraticCurveTo(-.075, 0, -.07, 0); }), D, b, 4)), mP));
  // asa hueca arriba a la derecha (la silueta clásica del galón)
  g.add(M(ge('det-asa', () => { const s = forma(s => rrS(s, .004, .165, .072, .125, .028)); const h = new THREE.Path(); rrS(h, .022, .224, .036, .048, .016); s.holes.push(h); return extruir(s, .026, .006, 3); }), mP));
  // etiqueta azul al frente y atrás
  const etq = lz('det-etq', 384, 400, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1f63d6'); gr.addColorStop(1, '#0b3a94'); c.fillStyle = gr; rr(c, 0, 0, w, h, 40); c.fill();
    c.fillStyle = 'rgba(255,255,255,.18)'; const r = azar(4); for (let k = 0; k < 18; k++) { c.beginPath(); c.arc(r() * w, r() * h * .5, 6 + r() * 22, 0, TAU); c.fill(); }
    texto(c, 'LIMPIO', w / 2, h * .2, 96, '#fff', { borde: '#082a70', bw: 8, max: w - 40 });
    c.fillStyle = '#7fd4ff'; c.beginPath(); c.moveTo(0, h * .44); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * .44 + Math.sin(x / w * TAU * 1.5) * 14); c.lineTo(w, h * .62); c.lineTo(0, h * .62); c.fill();
    texto(c, 'Detergente', w / 2, h * .5, 48, '#0b3a94', { max: w - 40 }); texto(c, 'líquido', w / 2, h * .58, 36, '#0b3a94', { peso: 800 });
    c.fillStyle = '#ff8a1c'; c.beginPath(); c.arc(w * .72, h * .8, 56, 0, TAU); c.fill(); texto(c, '3 L', w * .72, h * .8, 50, '#fff');
    // camiseta limpia
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(70, 270); c.lineTo(100, 255); c.lineTo(150, 255); c.lineTo(180, 270); c.lineTo(170, 295); c.lineTo(158, 290); c.lineTo(158, 370); c.lineTo(92, 370); c.lineTo(92, 290); c.lineTo(80, 295); c.closePath(); c.fill();
  });
  const mE = mt('det-etq', () => std({ map: etq, roughness: .4, transparent: true }));
  const pe = ge('det-etq', () => new THREE.PlaneGeometry(.13, .136));
  g.add(M(pe, mE, 0, .096, D / 2 + b + .0006)); const atras = M(pe, mE, 0, .096, -D / 2 - b - .0006); atras.rotation.y = Math.PI; g.add(atras);
  // boca abierta a la izquierda, con rosca
  const yb = .208 + 2 * b;
  g.add(M(ge('det-boca', () => new THREE.CylinderGeometry(.019, .021, .026, 32, 1, true)), mP, -.04, yb + .009, 0));
  for (let k = 0; k < 3; k++) g.add(M(ge('det-rosca', () => new THREE.TorusGeometry(.0195, .0012, 6, 32).rotateX(Math.PI / 2)), mP, -.04, yb + .008 + k * .005, 0));
  g.add(M(ge('det-borde', () => new THREE.TorusGeometry(.0185, .0016, 6, 32).rotateX(Math.PI / 2)), mP, -.04, yb + .022, 0));
  g.add(M(ge('det-hueco', () => new THREE.CircleGeometry(.018, 28).rotateX(-Math.PI / 2)), negro(), -.04, yb + .012, 0));
  // tapa azul acostada al lado
  const tp = M(ge('det-tapa', () => { const t = new THREE.CylinderGeometry(.025, .025, .028, 36); deformar(t, v => { const r = Math.hypot(v.x, v.z); if (r > .024) { const a = Math.atan2(v.z, v.x), f = Math.round(a / TAU * 36) % 2 ? 1 : 1.04; v.x *= f; v.z *= f; } }); return t; }),
    mt('det-tapa', () => fis({ color: 0x1f63d6, roughness: .3, clearcoat: .5 })), -.115, .025, .05);
  tp.rotation.set(0, .5, Math.PI / 2); g.add(tp);
  // detergente: lo que queda en la boca, un chorreón por el frente y un charquito (se vacía)
  const liq = capa(g, 'liquido'), mL = mt('det-liq', () => fis({ color: 0x2f8cff, roughness: .05, clearcoat: 1, transparent: true, opacity: .92, emissive: 0x0a3a9a, emissiveIntensity: .35 }));
  liq.add(M(ge('det-sup', () => new THREE.CircleGeometry(.0178, 28).rotateX(-Math.PI / 2)), mL, -.04, yb + .016, 0));
  liq.add(M(ge('det-gota', () => new THREE.CapsuleGeometry(.0032, .05, 4, 8)), mL, -.05, yb - .03, D / 2 + b + .002));
  liq.add(M(ge('det-gota2', () => new THREE.CapsuleGeometry(.0026, .022, 4, 8)), mL, -.028, yb - .016, D / 2 + b + .002));
  liq.add(M(ge('det-charco', () => new THREE.SphereGeometry(.028, 20, 6, 0, TAU, 0, Math.PI / 2).scale(1.3, .1, 1)), mL, -.045, 0, D / 2 + b + .03));
  g.rotation.y = -.2;
  return g;
}

/* bolsa plástica de supermercado, blanca y arrugada, con las asas */
function bolsaplastica() {
  const g = new THREE.Group();
  const tex = lz('bolsa-sup', 512, 256, (c, w, h) => {
    c.fillStyle = '#f3f5f6'; c.fillRect(0, 0, w, h);
    for (const x0 of [0, w / 2]) { const cx = x0 + w / 4;
      c.fillStyle = '#e3262e'; c.beginPath(); c.arc(cx, h * .4, 54, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx - 28, h * .4 - 14); c.lineTo(cx + 26, h * .4 - 14); c.lineTo(cx + 18, h * .4 + 14); c.lineTo(cx - 20, h * .4 + 14); c.closePath(); c.fill();
      c.beginPath(); c.arc(cx - 14, h * .4 + 26, 6, 0, TAU); c.arc(cx + 12, h * .4 + 26, 6, 0, TAU); c.fill();
      texto(c, 'SúperBarrio', cx, h * .72, 40, '#1d4fa8', { max: w / 2 - 30 }); texto(c, 'gracias por su compra', cx, h * .86, 20, '#e3262e', { peso: 800 }); }
    const r = azar(9); c.strokeStyle = 'rgba(150,160,170,.35)'; c.lineWidth = 1.5; for (let k = 0; k < 70; k++) { const x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * 60, y + (r() - .5) * 30); c.stroke(); }
  });
  const m = mt('bolsa-sup', () => fis({ map: tex, roughness: .42, clearcoat: .6, clearcoatRoughness: .25, side: THREE.DoubleSide, transparent: true, opacity: .95 }));
  const cuerpo = ge('bolsa-cuerpo', () => { const q = new THREE.SphereGeometry(.08, 72, 44); arrugar(q, .13, 3, 3); arrugar(q, .05, 10, 8); deformar(q, v => { v.y += Math.abs(Math.sin(v.x * 60 + v.z * 25)) * .003; });
    q.scale(1.35, .62, 1.05); deformar(q, v => { if (v.y < 0) v.y *= .18; v.y += .009; }); return q; });
  g.add(M(cuerpo, m));
  // asas: dos cintas planas que salen arriba y caen de lado
  const mA = mt('bolsa-asa', () => fis({ color: 0xf6f8f9, roughness: .4, clearcoat: .6, side: THREE.DoubleSide }));
  const asa = (pts, clave) => ge(clave, () => { const q = tuboVar(curva(pts), 50, 10, t => .014 * (1 - .35 * Math.sin(t * Math.PI)), .3); deformar(q, v => { v.y += (ruido3(v.x * 90, v.z * 90, 2) - .5) * .004; }); return q; });
  g.add(M(ge('bolsa-cuello', () => arrugar(new THREE.CylinderGeometry(.012, .03, .03, 24, 4), .25, 6, 2)), mA, -.01, .07, 0));
  g.add(M(asa([[-.025, .075, -.006], [-.04, .1, -.01], [-.035, .135, -.01], [-.01, .148, -.008], [.012, .13, -.004], [.008, .08, 0]], 'bolsa-asa1'), mA));
  g.add(M(asa([[-.02, .078, .008], [-.035, .1, .03], [-.03, .118, .065], [-.005, .12, .08], [.015, .1, .06], [.0, .08, .01]], 'bolsa-asa2'), mA));
  g.rotation.y = .3;
  return g;
}

/* empaque vacío de arroz: plástico transparente con etiqueta, aplanado y arrugado, con unos granos adentro */
function granos() {
  const g = new THREE.Group(), W = .15, H = .24;
  const tex = lz('granos', 384, 600, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(232,240,246,.4)'; c.fillRect(0, 0, w, h);
    // sellos dentados arriba y abajo
    for (const y0 of [0, h - 30]) { c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(0, y0, w, 30); c.fillStyle = 'rgba(190,200,210,.8)'; for (let x = 0; x < w; x += 8) c.fillRect(x, y0 + 4, 3, 22); }
    // etiqueta
    rr(c, 14, h * .24, w - 28, h * .5, 26); c.fillStyle = '#ffd23a'; c.fill();
    c.fillStyle = '#d7261e'; rr(c, 14, h * .24, w - 28, 110, 26); c.fill(); c.fillRect(14, h * .24 + 60, w - 28, 50);
    texto(c, 'Doña Clara', w / 2, h * .24 + 52, 54, '#fff', { max: w - 60 });
    texto(c, 'ARROZ', w / 2, h * .5, 92, '#1d4fa8', { borde: '#fff', bw: 10, max: w - 50 });
    texto(c, 'blanco · 1 kg', w / 2, h * .6, 36, '#7a3b00', { peso: 800 });
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(w / 2, h * .68, 70, 18, 0, 0, TAU); c.fill(); c.fillStyle = '#2b78c5'; c.beginPath(); c.ellipse(w / 2, h * .68, 70, 18, 0, 0, Math.PI); c.lineTo(w / 2 - 70, h * .68); c.fill();
    // ventana transparente con granos dibujados alrededor
    const r = azar(3); for (let k = 0; k < 40; k++) { c.fillStyle = 'rgba(255,255,250,.9)'; c.beginPath(); c.ellipse(r() * w, h * .78 + r() * h * .14, 5, 2.2, r() * 3, 0, TAU); c.fill(); }
  });
  const m = mt('granos', () => fis({ map: tex, transparent: true, roughness: .18, clearcoat: 1, clearcoatRoughness: .1, side: THREE.DoubleSide, depthWrite: false }));
  const lamina = (arriba, clave) => ge(clave, () => { const q = new THREE.PlaneGeometry(W, H, 24, 36);
    deformar(q, v => { const u = v.x / (W / 2), t = v.y / (H / 2), s = Math.max(0, 1 - Math.abs(t) * 1.12), inf = (1 - Math.pow(Math.abs(u), 3)) * Math.min(1, s * 3);
      v.z = arriba ? .009 * inf + (ruido3(v.x * 60, v.y * 60, 3) - .5) * .007 * inf + Math.abs(Math.sin(v.x * 70 + v.y * 30)) * .0015 : 0; });
    q.rotateX(-Math.PI / 2); q.translate(0, .0015, 0); return q; });
  const sup = M(lamina(true, 'granos-sup'), m); sup.renderOrder = 2; g.add(sup);
  const inf = M(lamina(false, 'granos-inf'), mt('granos-inf', () => fis({ color: 0xe8eef2, transparent: true, opacity: .35, roughness: .2, side: THREE.DoubleSide, depthWrite: false }))); inf.renderOrder = 1; g.add(inf);
  // granos que quedaron adentro, juntos en una esquina
  const n = 46, grano = new THREE.InstancedMesh(ge('grano', () => new THREE.CapsuleGeometry(.0013, .0038, 3, 6)), mt('grano', () => std({ color: 0xfbf8ee, roughness: .45 })), n), o = new THREE.Object3D(), r = azar(21);
  for (let k = 0; k < n; k++) { const a = r() * TAU, d = Math.sqrt(r()) * .035; o.position.set(-.035 + Math.cos(a) * d, .0028, .085 + Math.sin(a) * d * .6); o.rotation.set(Math.PI / 2, 0, r() * TAU); o.updateMatrix(); grano.setMatrixAt(k, o.matrix); }
  grano.castShadow = true; g.add(grano);
  g.rotation.y = .35;
  return g;
}

/* pote de crema corporal: lila, ancho y bajito, destapado (la tapa boca arriba al lado), con restos de crema */
function crema() {
  const g = new THREE.Group(), R = .042, H = .05;
  const mP = mt('crema-plast', () => fis({ color: 0xa98bd6, roughness: .3, clearcoat: .6 }));
  g.add(M(ge('crema-pote', () => torno([[0, 0], [R - .004, 0], [R, .004], [R, H - .009], [R - .0035, H - .007], [R - .0035, H]], 48)), mP));
  g.add(M(ge('crema-dentro', () => new THREE.CylinderGeometry(R - .0055, R - .0055, H - .004, 48, 1, true).translate(0, H / 2 + .002, 0)), mt('crema-dentro', () => fis({ color: 0xb9a0e0, roughness: .3, side: THREE.BackSide }))));
  g.add(M(ge('crema-fondo', () => new THREE.CircleGeometry(R - .0055, 40).rotateX(-Math.PI / 2)), mt('crema-dentro2', () => fis({ color: 0xb59ade, roughness: .3 })), 0, .005, 0));
  g.add(M(ge('crema-borde', () => new THREE.TorusGeometry(R - .0045, .0012, 6, 48).rotateX(Math.PI / 2)), mP, 0, H, 0));
  for (let k = 0; k < 2; k++) g.add(M(ge('crema-rosca', () => new THREE.TorusGeometry(R - .0033, .0008, 6, 48).rotateX(Math.PI / 2)), mP, 0, H - .0055 + k * .003, 0));
  const etq = lz('crema-etq', 512, 128, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a4fc0'; c.fillRect(0, 0, w, 10); c.fillRect(0, h - 10, w, 10);
    for (const x0 of [0, w / 2]) { texto(c, 'Crema', x0 + w / 4, h * .36, 46, '#5a2fa0', { max: w / 2 - 60 }); texto(c, 'corporal · avena', x0 + w / 4, h * .7, 22, '#7a4fc0', { peso: 800 });
      c.fillStyle = '#d9b26a'; for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(x0 + 26, 34 + k * 26, 6, 11, .5, 0, TAU); c.fill(); } }
  });
  g.add(M(banda(R + .0004, .03, 48), mt('crema-etq', () => std({ map: etq, roughness: .35 })), 0, .023, 0));
  // tapa de rosca boca arriba al lado: se le ve el forro con crema
  const T = new THREE.Group(); T.position.set(.068, 0, .035);
  const mT = mt('crema-tapa', () => fis({ color: 0x7a4fc0, roughness: .3, clearcoat: .6 }));
  T.add(M(ge('crema-tapa', () => { const t = new THREE.CylinderGeometry(R + .002, R + .002, .014, 48, 1, true); deformar(t, v => { const a = Math.atan2(v.z, v.x), f = Math.round(a / TAU * 60) % 2 ? 1 : 1.025; v.x *= f; v.z *= f; }); return t.translate(0, .007, 0); }), mT));
  T.add(M(ge('crema-tapa-fondo', () => new THREE.CircleGeometry(R + .002, 48).rotateX(Math.PI / 2)), mT, 0, .0002, 0));
  T.add(M(ge('crema-tapa-in', () => new THREE.CylinderGeometry(R + .0005, R + .0005, .013, 48, 1, true).translate(0, .0075, 0)), mt('crema-tapa-in', () => fis({ color: 0x8e66cc, roughness: .35, side: THREE.BackSide }))));
  T.add(M(ge('crema-forro', () => new THREE.CircleGeometry(R + .0005, 48).rotateX(-Math.PI / 2)), mt('crema-forro', () => std({ color: 0xa88ad4, roughness: .5 })), 0, .0025, 0));
  T.add(M(ge('crema-tapa-borde', () => new THREE.TorusGeometry(R + .0013, .0011, 6, 48).rotateX(Math.PI / 2)), mT, 0, .014, 0));
  g.add(T);
  // sucio: crema blanca untada en la pared, un montoncito en el fondo con la marca del dedo, y en el forro de la tapa (se lava)
  const sucio = capa(g, 'sucio'), mC = mt('crema-blanca', () => fis({ color: 0xfdfbf6, roughness: .35, clearcoat: .3 }));
  const unte = lz('crema-unte', 256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); const r = azar(5); c.fillStyle = 'rgba(253,251,246,.97)'; c.fillRect(0, h - 26, w, 26);
    for (let k = 0; k < 16; k++) { const x = r() * w, a = 14 + r() * 26, l = 30 + r() * 80; rr(c, x, h - l, a, l, a / 2); c.fill(); } });
  const pu = M(ge('crema-unte', () => new THREE.CylinderGeometry(R - .0062, R - .0062, H - .008, 48, 1, true).translate(0, H / 2, 0)), mt('crema-unte', () => std({ map: unte, transparent: true, roughness: .35, side: THREE.BackSide, depthWrite: false })));
  pu.castShadow = false; sucio.add(pu);
  sucio.add(M(ge('crema-monto', () => arrugar(new THREE.SphereGeometry(.03, 28, 8, 0, TAU, 0, Math.PI / 2).scale(1, .6, 1), .16, 3, 2)), mC, -.004, .005, .003));
  sucio.add(M(ge('crema-pico', () => new THREE.ConeGeometry(.009, .016, 12)), mC, -.002, .028, .0));
  const tf = lz('crema-forro-s', 128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); mancha(c, w * .5, h * .5, 44, '#fdfbf6', 1, 3); mancha(c, w * .35, h * .4, 20, '#ffffff', 1, 8); });
  const fo = M(ge('crema-forro-s', () => new THREE.CircleGeometry(R - .002, 40).rotateX(-Math.PI / 2)), mt('crema-forro-s', () => std({ map: tf, transparent: true, roughness: .35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })), T.position.x, .0032, T.position.z);
  fo.castShadow = false; sucio.add(fo);
  sucio.add(M(ge('crema-gota', () => new THREE.SphereGeometry(.0045, 12, 6, 0, TAU, 0, Math.PI / 2).scale(1.4, .7, 1)), mC, R - .004, H, .0));
  return g;
}

/* tapas plásticas sueltas de colores: unas boca abajo, otras boca arriba (se les ve el forro) */
function tapas() {
  const g = new THREE.Group();
  const lado = (r, h) => ge(`tapa-lado-${r}-${h}`, () => { const t = new THREE.CylinderGeometry(r, r, h, 44, 1, true); deformar(t, v => { const a = Math.atan2(v.z, v.x), f = Math.round(a / TAU * 44) % 2 ? 1 : 1.035; v.x *= f; v.z *= f; }); return t; });
  const una = (x, z, r, h, color, boca, ry = 0, tilt = 0) => {
    const m = mt('tapa-' + color, () => fis({ color, roughness: .32, clearcoat: .5 })), mi = mt('tapa-in-' + color, () => fis({ color: new THREE.Color(color).multiplyScalar(.75), roughness: .4, side: THREE.BackSide }));
    const t = new THREE.Group();
    t.add(M(lado(r, h), m)); const inn = M(ge(`tapa-in-${r}-${h}`, () => new THREE.CylinderGeometry(r * .88, r * .88, h * .96, 36, 1, true)), mi); t.add(inn);
    t.add(M(ge(`tapa-top-${r}`, () => new THREE.CircleGeometry(r * 1.01, 40).rotateX(-Math.PI / 2)), m, 0, h / 2, 0));
    t.add(M(ge(`tapa-aro-${r}`, () => new THREE.TorusGeometry(r * .7, r * .05, 6, 36).rotateX(Math.PI / 2)), m, 0, h / 2, 0));
    t.add(M(ge(`tapa-canto-${r}`, () => new THREE.RingGeometry(r * .88, r * 1.02, 40).rotateX(Math.PI / 2)), m, 0, -h / 2, 0));
    t.add(M(ge(`tapa-forro-${r}`, () => new THREE.CircleGeometry(r * .88, 36).rotateX(Math.PI / 2)), mt('tapa-forro', () => std({ color: 0xe8e8e2, roughness: .6 })), 0, h / 2 - .0008, 0));
    t.add(M(ge(`tapa-sello-${r}`, () => new THREE.TorusGeometry(r * .95, r * .06, 6, 36).rotateX(Math.PI / 2)), m, 0, -h / 2 - r * .03, 0));     // anillo de seguridad
    const p = new THREE.Group(); p.add(t); if (boca) t.rotation.x = Math.PI; p.position.set(x, h / 2, z); p.rotation.set(tilt, ry, 0); g.add(p);
  };
  una(0, 0, .016, .017, 0xd62828, false); una(.04, .012, .016, .017, 0x1d6fd8, true, .4); una(-.035, .025, .021, .021, 0x2fa84f, false, .2);
  una(.012, -.038, .016, .017, 0xf2c014, true); una(-.03, -.03, .0145, .012, 0xf5f5f0, false, 0); una(.05, -.03, .0145, .012, 0xf07c1a, false, .8);
  return g;
}

/* trozo de vinipel arrugado: plástico transparente brillante, una bola apretada y una lámina medio extendida */
function vinipel() {
  const g = new THREE.Group();
  const vetas = lz('vinipel', 256, 256, (c, w, h) => { c.fillStyle = 'rgba(200,226,244,.72)'; c.fillRect(0, 0, w, h); const r = azar(6);
    for (let k = 0; k < 60; k++) { c.strokeStyle = `rgba(255,255,255,${.5 + r() * .5})`; c.lineWidth = 1 + r() * 3; c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.quadraticCurveTo(x + (r() - .5) * 80, y + (r() - .5) * 80, x + (r() - .5) * 120, y + (r() - .5) * 120); c.stroke(); } }, { rep: true });
  const m = mt('vinipel', () => fis({ map: vetas, color: 0xe6f4fc, transparent: true, opacity: .9, roughness: .12, sheen: .5, sheenColor: 0xffffff, clearcoat: 1, clearcoatRoughness: .04, iridescence: .35, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.3 }));
  const bola = (r0, sem, clave) => ge(clave, () => { const q = new THREE.IcosahedronGeometry(r0, 5);
    deformar(q, v => { const n = v.clone().normalize(); const f = 1 + (ruido3(n.x * 3 + sem, n.y * 3, n.z * 3) - .5) * .7 + (Math.abs(ruido3(n.x * 9, n.y * 9 + sem, n.z * 9) - .5)) * .5 + Math.abs(Math.sin(n.x * 17 + n.y * 11 + sem)) * .08;
      v.copy(n).multiplyScalar(r0 * f); v.x *= 1.35; v.y = v.y < 0 ? v.y * .4 : v.y * .7; v.y += r0 * .42; }); return q; });
  const b1 = M(bola(.034, 2, 'vinipel-b1'), m); b1.renderOrder = 3; g.add(b1);
  const b2 = M(bola(.022, 7, 'vinipel-b2'), mt('vinipel-in', () => fis({ color: 0xf4fbff, transparent: true, opacity: .8, roughness: .2, depthWrite: false }))); b2.renderOrder = 2; g.add(b2);
  const lam = M(ge('vinipel-lam', () => { const q = new THREE.PlaneGeometry(.13, .09, 40, 30); deformar(q, v => { const d = Math.max(0, .03 - Math.hypot(v.x + .05, v.y)); v.z = Math.abs(ruido3(v.x * 70, v.y * 70, 4) - .5) * .012 + Math.abs(Math.sin(v.x * 90 + v.y * 40)) * .002 + d * .6; }); q.rotateX(-Math.PI / 2); return q.translate(0, .001, 0); }), m, .06, 0, .02);
  lam.rotation.y = -.4; lam.renderOrder = 1; lam.castShadow = false; g.add(lam);
  return g;
}

/* ---------- cartón y papel ---------- */
const kraft = (clave, extra) => lz(clave, 512, 512, (c, w, h) => {
  c.fillStyle = '#c4935a'; c.fillRect(0, 0, w, h); moteado(c, w, h, 900, ['#b5844c', '#d1a46c', '#a87a44'], 2.4, clave.length * 3, [.2, .45]);
  c.fillStyle = 'rgba(120,80,40,.08)'; for (let x = 0; x < w; x += 10) c.fillRect(x, 0, 4, h);      // corrugado que se transparenta
  if (extra) extra(c, w, h);
});

/* caja de cartón corrugado de un domicilio: abierta, con las aletas levantadas, cinta cortada y guía de envío */
function cajadomicilio() {
  const g = new THREE.Group(), W = .3, D = .22, H = .17;
  const lado = kraft('caja-lado', (c, w, h) => {
    c.strokeStyle = '#222'; c.fillStyle = '#222'; c.lineWidth = 10;
    for (const x of [w * .3, w * .45]) { c.beginPath(); c.moveTo(x, h * .62); c.lineTo(x, h * .3); c.stroke(); c.beginPath(); c.moveTo(x - 26, h * .36); c.lineTo(x, h * .26); c.lineTo(x + 26, h * .36); c.fill(); }
    rr(c, w * .58, h * .26, w * .32, h * .4, 10); c.lineWidth = 6; c.stroke();
    c.beginPath(); c.moveTo(w * .66, h * .32); c.lineTo(w * .82, h * .32); c.lineTo(w * .77, h * .46); c.lineTo(w * .71, h * .46); c.closePath(); c.stroke(); c.fillRect(w * .735, h * .46, 8, h * .12); c.fillRect(w * .7, h * .58, w * .08, 8);
    texto(c, 'FRÁGIL', w * .5, h * .8, 70, '#222');
  });
  const frente = kraft('caja-frente', (c, w, h) => {
    c.save(); c.translate(w * .55, h * .5); c.rotate(-.04); c.fillStyle = '#fbfbf8'; c.fillRect(-170, -130, 340, 260); c.fillStyle = '#e3262e'; c.fillRect(-170, -130, 340, 46);
    texto(c, 'ENVÍO', -100, -107, 32, '#fff'); texto(c, '→ PAQUETE', 70, -107, 26, '#fff', { peso: 800 });
    c.fillStyle = '#555'; for (let k = 0; k < 4; k++) c.fillRect(-150, -60 + k * 24, 200 - k * 30, 10); barras(c, -150, 50, 300, 60, 11); c.restore();
    c.fillStyle = 'rgba(60,40,20,.5)'; c.font = `900 60px ${FUENTE}`; c.textAlign = 'left'; c.fillText('♻', 30, h - 40);
  });
  const dentro = kraft('caja-dentro', (c, w, h) => { c.fillStyle = 'rgba(255,240,215,.35)'; c.fillRect(0, 0, w, h); });
  const mL = mt('caja-lado', () => std({ map: lado, roughness: .92 })), mF = mt('caja-frente', () => std({ map: frente, roughness: .92 })), mK = mt('caja-k', () => std({ map: kraft('caja-k'), roughness: .92 }));
  const mI = mt('caja-dentro', () => std({ map: dentro, roughness: .95, side: THREE.BackSide }));
  g.add(M(ge('caja', () => new THREE.BoxGeometry(W, H, D)), [mL, mL, invisible(), mK, mF, mK], 0, H / 2, 0));
  g.add(M(ge('caja-in', () => new THREE.BoxGeometry(W - .007, H - .004, D - .007)), [mI, mI, invisible(), mI, mI, mI], 0, H / 2 + .002, 0));
  // aletas: tablitas de 4 mm, con el canto corrugado
  const mA = [mt('caja-canto', () => std({ color: 0xa87a44, roughness: .95 })), mt('caja-canto', () => std({ color: 0xa87a44, roughness: .95 })), mt('caja-canto', () => std({ color: 0xa87a44, roughness: .95 })), mt('caja-canto', () => std({ color: 0xa87a44, roughness: .95 })), mK, mt('caja-dentro-f', () => std({ map: dentro, roughness: .95 }))];
  const aleta = (w, x, z, rx, rz, giro) => { const p = new THREE.Group(); p.position.set(x, H, z); p.rotation.set(rx, 0, rz);
    const a = M(ge(`caja-aleta-${w}`, () => new THREE.BoxGeometry(w, D / 2, .004).translate(0, D / 4, 0)), mA); if (giro) a.rotation.y = Math.PI / 2; p.add(a); g.add(p); return p; };
  const af = aleta(W - .004, 0, D / 2 - .002, 1.15, 0, false);
  aleta(W - .004, 0, -D / 2 + .002, -.75, 0, false);
  aleta(D - .01, -W / 2 + .002, 0, 0, .85, true); aleta(D - .01, W / 2 - .002, 0, 0, -1.45, true);
  // cinta café brillante: un pedazo cortado en la aleta del frente y otro pegado bajando por el costado
  const mC = mt('caja-cinta', () => fis({ color: 0xa8743a, roughness: .2, clearcoat: 1, transparent: true, opacity: .85 }));
  af.add(M(ge('caja-cinta1', () => new THREE.BoxGeometry(.05, .085, .0012).translate(0, .0425, 0)), mC, .02, 0, .0028));
  g.add(M(ge('caja-cinta2', () => new THREE.BoxGeometry(.05, .06, .0012)), mC, .02, H - .03, D / 2 + .0008));
  return g;
}

/* caja plegadiza de un jarabe, vacía, parada, con la aleta de arriba abierta */
function plegadiza() {
  const g = new THREE.Group(), W = .056, H = .13, D = .042;
  const frente = lz('pleg-frente', 256, 600, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#e2187c'); gr.addColorStop(1, '#ff7a1a'); c.fillStyle = gr; c.fillRect(0, h * .42, w, h * .2);
    c.fillStyle = '#ff7a1a'; c.fillRect(0, h * .62, w, 10);
    texto(c, 'Loratadina', w / 2, h * .14, 46, '#2a2a6a', { max: w - 24 }); texto(c, 'jarabe', w / 2, h * .23, 40, '#e2187c', { peso: 800 });
    texto(c, '5 mg / 5 ml', w / 2, h * .31, 28, '#2a2a6a', { peso: 800 });
    texto(c, 'ANTIALÉRGICO', w / 2, h * .52, 30, '#fff', { max: w - 20 });
    // frasquito dibujado
    c.fillStyle = '#c66a1a'; rr(c, w / 2 - 34, h * .68, 68, 120, 14); c.fill(); c.fillStyle = '#fff'; c.fillRect(w / 2 - 34, h * .74, 68, 52); c.fillStyle = '#e2187c'; c.fillRect(w / 2 - 18, h * .655, 36, 20);
    texto(c, '120 ml', w / 2, h * .94, 40, '#2a2a6a');
  });
  const lado = lz('pleg-lado', 192, 600, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#e2187c'; c.fillRect(0, h * .42, w, h * .2);
    c.fillStyle = '#999'; for (let k = 0; k < 10; k++) c.fillRect(20, 40 + k * 22, (w - 40) * (.5 + (k * 37 % 50) / 100), 8); barras(c, 30, h * .72, w - 60, 70, 5); texto(c, 'Lote 2208 · Vence 05/27', w / 2, h * .92, 18, '#555', { peso: 800 }); });
  const mF = mt('pleg-f', () => std({ map: frente, roughness: .45 })), mL = mt('pleg-l', () => std({ map: lado, roughness: .45 })), mB = mt('pleg-b', () => std({ color: 0xffffff, roughness: .5 }));
  g.add(M(ge('pleg', () => new THREE.BoxGeometry(W, H, D)), [mL, mL, invisible(), mB, mF, mL], 0, H / 2, 0));
  g.add(M(ge('pleg-in', () => new THREE.BoxGeometry(W - .002, H - .001, D - .002)), mt('pleg-in', () => std({ color: 0xb8b2a8, roughness: .9, side: THREE.BackSide })), 0, H / 2 + .0005, 0));
  // aleta de cierre (con su lengüeta) abierta hacia atrás, y las dos orejitas
  const mA = mt('pleg-aleta', () => std({ color: 0xffffff, roughness: .5, side: THREE.DoubleSide }));
  const p = new THREE.Group(); p.position.set(0, H, -D / 2); p.rotation.x = -2.1;
  p.add(M(ge('pleg-aleta', () => new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate(0, 0, D / 2)), mA));
  const lg = M(ge('pleg-leng', () => { const s = forma(s => { s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2 - .006, .013); s.lineTo(-W / 2 + .006, .013); s.closePath(); }); return new THREE.ShapeGeometry(s); }), mA, 0, 0, D); lg.rotation.x = Math.PI / 2 - .4; p.add(lg);
  g.add(p);
  const oreja = ge('pleg-oreja', () => { const s = forma(s => { s.moveTo(-D / 2, 0); s.lineTo(D / 2, 0); s.lineTo(D / 2 - .006, .014); s.lineTo(-D / 2 + .01, .014); s.closePath(); }); return new THREE.ShapeGeometry(s); });
  for (const sx of [-1, 1]) { const q = new THREE.Group(); q.position.set(sx * W / 2, H, 0); q.rotation.z = -sx * .55; const o = M(oreja, mA); o.rotation.y = Math.PI / 2; q.add(o); g.add(q); }
  g.rotation.y = .35;
  return g;
}

/* periódico doblado por la mitad, con cabezote, titular y foto; una hoja de adentro se asoma */
function periodico() {
  const g = new THREE.Group(), W = .29, D = .37, E = .01;
  const SERIF = 'Georgia,"Times New Roman",serif';
  const lineas = (c, x, y, w, y1, r) => { c.fillStyle = 'rgba(60,60,60,.55)'; for (; y < y1; y += 14) c.fillRect(x, y, w * (.85 + r() * .15), 6); };
  const tapa = lz('periodico', 600, 766, (c, w, h) => {
    c.fillStyle = '#ece6d6'; c.fillRect(0, 0, w, h); moteado(c, w, h, 300, ['#d8d0bc', '#f4efe2'], 3, 4, [.2, .5]); const r = azar(8);
    c.fillStyle = '#1a1a1a'; c.font = `900 104px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EL DIARIO', w / 2, 72);
    c.fillRect(28, 130, w - 56, 5); c.fillRect(28, 166, w - 56, 2); c.font = `italic 600 22px ${SERIF}`; c.fillText('Domingo 29 de noviembre · $ 2.500', w / 2, 149);
    c.font = `900 58px ${SERIF}`; c.fillText('Sube el reciclaje', w / 2, 212); c.fillText('en los barrios', w / 2, 270);
    // foto en blanco y negro: calle con edificios y personas
    const fx = 28, fy = 310, fw = 330, fh = 230; const gr = c.createLinearGradient(0, fy, 0, fy + fh); gr.addColorStop(0, '#b9b5ac'); gr.addColorStop(1, '#6a6660'); c.fillStyle = gr; c.fillRect(fx, fy, fw, fh);
    c.fillStyle = '#4a4742'; for (let k = 0; k < 6; k++) { const bw = 40 + r() * 30, bh = 80 + r() * 100; c.fillRect(fx + k * 56, fy + fh - bh - 40, bw, bh); }
    c.fillStyle = '#2a2826'; c.fillRect(fx, fy + fh - 40, fw, 40); for (let k = 0; k < 4; k++) { const px = fx + 60 + k * 70; c.beginPath(); c.arc(px, fy + fh - 92, 12, 0, TAU); c.fill(); c.fillRect(px - 13, fy + fh - 80, 26, 50); }
    lineas(c, 380, 316, 190, 540, r); c.fillStyle = '#1a1a1a'; c.fillRect(380, 300, 150, 10);
    for (let k = 0; k < 3; k++) { const x = 28 + k * 188; c.fillStyle = '#1a1a1a'; c.fillRect(x, 570, 130, 12); lineas(c, x, 596, 172, h - 30, r); }
  });
  const atras = lz('periodico-atras', 300, 383, (c, w, h) => { c.fillStyle = '#ebe5d5'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8261a'; c.fillRect(20, 20, w - 40, 120); texto(c, 'GRAN', w / 2, 60, 46, '#fff'); texto(c, 'OFERTA', w / 2, 108, 46, '#fff');
    const r = azar(5); c.fillStyle = 'rgba(60,60,60,.55)'; for (let y = 160; y < h - 20; y += 9) c.fillRect(20, y, (w - 40) * (.7 + r() * .3), 4); });
  const canto = lz('periodico-canto', 256, 32, (c, w, h) => { c.fillStyle = '#e6dfcc'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { c.fillStyle = `rgba(150,140,120,${.2 + (y * 7 % 5) / 10})`; c.fillRect(0, y, w, .8); } });
  const mC = mt('periodico-canto', () => std({ map: canto, roughness: .9 }));
  const geo = ge('periodico', () => { const q = new THREE.BoxGeometry(W, E, D, 30, 1, 4);
    deformar(q, v => { const t = (v.x + W / 2) / .014; let y = v.y; if (t < 1) y *= Math.sqrt(Math.max(t, 0)) * .8 + .2; y += E / 2;
      const c = (v.x / W + .5) + (v.z / D + .5) - 1.45; if (c > 0) y += c * c * .2; y += Math.sin(v.z * 9) * .002; v.y = y; }); return q; });
  g.add(M(geo, [mC, mC, mt('periodico', () => std({ map: tapa, roughness: .92 })), mt('periodico-atras', () => std({ map: atras, roughness: .92 })), mC, mC]));
  // hoja de adentro que se salió un poco
  const hoja = lz('periodico-hoja', 300, 383, (c, w, h) => { c.fillStyle = '#e9e3d2'; c.fillRect(0, 0, w, h); const r = azar(12); for (let k = 0; k < 4; k++) { c.fillStyle = '#1a1a1a'; c.fillRect(14 + k * 72, 20, 50, 8); c.fillStyle = 'rgba(60,60,60,.5)'; for (let y = 40; y < h - 14; y += 8) c.fillRect(14 + k * 72, y, 62 * (.7 + r() * .3), 3.5); } });
  const lam = M(ge('periodico-lam', () => { const q = new THREE.PlaneGeometry(W * .96, D * .96, 16, 16); deformar(q, v => { v.z = Math.max(0, v.x / W - .2) ** 2 * .05 + (ruido3(v.x * 30, v.y * 30, 1) - .5) * .004; }); q.rotateX(-Math.PI / 2); return q.translate(0, .002, 0); }),
    mt('periodico-hoja', () => std({ map: hoja, roughness: .92, side: THREE.DoubleSide })), .03, 0, .02);
  lam.rotation.y = -.18; g.add(lam);
  g.rotation.y = .12;
  return g;
}

/* cuaderno viejo de espiral: tapa azul con calcomanías, la tapa medio abierta deja ver las hojas rayadas */
function cuaderno() {
  const g = new THREE.Group(), W = .2, D = .27, E = .012;
  const tapa = lz('cuaderno-tapa', 400, 540, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2c6bd0'); gr.addColorStop(1, '#1b48a0'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    moteado(c, w, h, 160, ['#ffffff'], 3, 7, [.05, .2]);
    rr(c, 70, 70, w - 120, 150, 16); c.fillStyle = '#fbfbf6'; c.fill(); c.strokeStyle = '#1b48a0'; c.lineWidth = 4; c.stroke();
    texto(c, 'CUADERNO', w / 2 + 10, 104, 40, '#1b48a0'); c.fillStyle = '#9ab'; c.fillRect(100, 140, w - 180, 2); c.fillRect(100, 190, w - 180, 2);
    c.fillStyle = '#20307a'; c.font = `italic 700 34px "Comic Sans MS","Chalkboard SE",${FUENTE}`; c.textAlign = 'center'; c.fillText('Matemáticas', w / 2 + 10, 128); c.font = `italic 700 26px "Comic Sans MS","Chalkboard SE",${FUENTE}`; c.fillText('Sofía · 5° B', w / 2 + 10, 178);
    // calcomanías
    const estrella = (x, y, s, col) => { c.fillStyle = col; c.beginPath(); for (let j = 0; j < 10; j++) { const a = j / 10 * TAU - Math.PI / 2, rad = j % 2 ? s * .45 : s; c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); } c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(); };
    estrella(110, 330, 46, '#ffd21f'); estrella(300, 450, 30, '#ff7ab8');
    c.fillStyle = '#3cc46a'; c.beginPath(); c.arc(290, 310, 44, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 6; c.stroke(); c.fillStyle = '#123'; c.beginPath(); c.arc(276, 300, 6, 0, TAU); c.arc(304, 300, 6, 0, TAU); c.fill(); c.lineWidth = 5; c.strokeStyle = '#123'; c.beginPath(); c.arc(290, 312, 20, .3, Math.PI - .3); c.stroke();
    c.fillStyle = '#e94b3c'; c.beginPath(); c.moveTo(130, 470); c.bezierCurveTo(90, 430, 130, 400, 150, 430); c.bezierCurveTo(170, 400, 210, 430, 170, 470); c.lineTo(150, 490); c.closePath(); c.fill();
    // desgaste: esquinas peladas, anillo de café y huecos del espiral
    c.fillStyle = 'rgba(255,255,255,.55)'; for (const [x, y] of [[w, h], [w, 0], [0, h]]) { c.beginPath(); c.arc(x, y, 34, 0, TAU); c.fill(); }
    c.strokeStyle = 'rgba(110,70,30,.45)'; c.lineWidth = 8; c.beginPath(); c.arc(260, 400, 50, 0, 5.4); c.stroke();
    c.fillStyle = '#0d1d44'; for (let y = 10; y < h; y += 20.5) { c.beginPath(); c.arc(14, y, 4.5, 0, TAU); c.fill(); }
  });
  const hoja = lz('cuaderno-hoja', 400, 540, (c, w, h) => {
    c.fillStyle = '#fbfbf7'; c.fillRect(0, 0, w, h); c.fillStyle = '#9cc0e8'; for (let y = 60; y < h; y += 22) c.fillRect(0, y, w, 2); c.fillStyle = '#e88'; c.fillRect(60, 0, 2.5, h);
    c.strokeStyle = 'rgba(40,60,140,.8)'; c.lineWidth = 2.5; const r = azar(3); for (let k = 0; k < 14; k++) { const y = 76 + k * 22 + 4; c.beginPath(); c.moveTo(74, y); let x = 74; const fin = 140 + r() * 220; while (x < fin) { x += 6; c.lineTo(x, y - 4 + Math.sin(x * .5) * 4 + r() * 2); } c.stroke(); }
    c.fillStyle = '#20307a'; c.font = `700 30px "Comic Sans MS",${FUENTE}`; c.textAlign = 'left'; c.fillText('125 + 48 = 173', 90, 430);
  });
  const canto = lz('cuaderno-canto', 256, 32, (c, w, h) => { c.fillStyle = '#f2f0ea'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 1.6) { c.fillStyle = `rgba(150,150,140,${.2 + (y * 13 % 7) / 20})`; c.fillRect(0, y, w, .6); } });
  const mCanto = mt('cuaderno-canto', () => std({ map: canto, roughness: .85 })), mAzul = mt('cuaderno-azul', () => std({ color: 0x1b48a0, roughness: .6 }));
  g.add(M(ge('cuaderno-atras', () => new THREE.BoxGeometry(W, .0015, D)), mAzul, 0, .00075, 0));
  g.add(M(ge('cuaderno-hojas', () => new THREE.BoxGeometry(W - .014, E - .003, D - .006)), [mCanto, mCanto, mt('cuaderno-hoja', () => std({ map: hoja, roughness: .85 })), mCanto, mCanto, mCanto], .004, .0015 + (E - .003) / 2, 0));
  const p = new THREE.Group(); p.position.set(-W / 2 + .008, E - .0006, 0); p.rotation.z = .3;
  p.add(M(ge('cuaderno-tapa', () => new THREE.BoxGeometry(W - .008, .0015, D).translate((W - .008) / 2, 0, 0)), [mAzul, mAzul, mt('cuaderno-tapa', () => std({ map: tapa, roughness: .55 })), mt('cuaderno-tapa-in', () => std({ color: 0xc9d4e6, roughness: .8 })), mAzul, mAzul]));
  g.add(p);
  // espiral metálico
  const mE = mt('espiral', () => std({ color: 0xc8ccd2, metalness: 1, roughness: .3 })), esp = ge('espiral', () => new THREE.TorusGeometry(.0075, .0009, 6, 18));
  for (let k = 0; k < 26; k++) { const o = M(esp, mE, -W / 2 + .004, E / 2 + .001, -D / 2 + .006 + k * (D - .012) / 25); o.rotation.z = .2; g.add(o); }
  g.rotation.y = -.25;
  return g;
}

/* factura impresa: hoja carta doblada en tres y medio abierta, con logo, tabla y total */
function factura() {
  const g = new THREE.Group(), W = .216, D = .279;
  const tex = lz('factura', 600, 776, (c, w, h) => {
    c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2f8f4a'; c.beginPath(); c.arc(76, 74, 40, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.fillRect(66, 46, 20, 56); c.fillRect(52, 46, 48, 14);       // logo: un tornillo
    texto(c, 'Ferretería El Tornillo', 132, 60, 34, '#1d3d2a', { al: 'left', max: 260 }); texto(c, 'NIT 900.123.456-7', 132, 96, 20, '#555', { al: 'left', peso: 700 });
    rr(c, 400, 34, 172, 82, 10); c.strokeStyle = '#2f8f4a'; c.lineWidth = 3; c.stroke(); texto(c, 'FACTURA', 486, 58, 26, '#2f8f4a'); texto(c, 'ELECTRÓNICA', 486, 82, 18, '#2f8f4a', { peso: 800 }); texto(c, 'FE-1043', 486, 104, 18, '#333', { peso: 800 });
    c.fillStyle = '#888'; for (let k = 0; k < 3; k++) c.fillRect(40, 150 + k * 22, 240 - k * 40, 8);
    const x0 = 40, y0 = 240, cw = [60, 300, 80, 80]; c.fillStyle = '#2f8f4a'; c.fillRect(x0, y0, w - 80, 30);
    ['Cant.', 'Descripción', 'Valor', 'Total'].forEach((t, i) => texto(c, t, x0 + cw.slice(0, i).reduce((a, b) => a + b, 0) + 8, y0 + 15, 18, '#fff', { al: 'left', peso: 800 }));
    const r = azar(4); for (let k = 0; k < 8; k++) { const y = y0 + 30 + k * 28; if (k % 2) { c.fillStyle = '#eef6f0'; c.fillRect(x0, y, w - 80, 28); }
      texto(c, String(1 + (r() * 5 | 0)), x0 + 14, y + 14, 18, '#333', { al: 'left', peso: 700 }); c.fillStyle = '#777'; c.fillRect(x0 + 70, y + 10, 120 + r() * 160, 8);
      texto(c, (2 + r() * 30 | 0) + '.900', x0 + 448, y + 14, 17, '#333', { al: 'left', peso: 700 }); texto(c, (5 + r() * 40 | 0) + '.800', x0 + 528, y + 14, 17, '#333', { al: 'left', peso: 700 }); }
    c.strokeStyle = '#2f8f4a'; c.lineWidth = 2; c.strokeRect(x0, y0, w - 80, 30 + 8 * 28);
    rr(c, 330, 510, 230, 70, 10); c.fillStyle = '#2f8f4a'; c.fill(); texto(c, 'TOTAL  $ 87.400', 445, 545, 30, '#fff', { max: 210 });
    // código QR y CUFE
    c.fillStyle = '#111'; for (let i = 0; i < 21; i++) for (let j = 0; j < 21; j++) if (r() < .5 || ((i < 7 || i > 13) && j < 7) || (i < 7 && j > 13)) c.fillRect(40 + i * 7, 600 + j * 7, 7, 7);
    c.fillStyle = '#fff'; for (const [i, j] of [[1, 1], [15, 1], [1, 15]]) c.fillRect(40 + i * 7, 600 + j * 7, 35, 35); c.fillStyle = '#111'; for (const [i, j] of [[2, 2], [16, 2], [2, 16]]) c.fillRect(40 + i * 7, 600 + j * 7, 21, 21);
    c.fillStyle = '#999'; for (let k = 0; k < 5; k++) c.fillRect(210, 610 + k * 18, 330 - k * 20, 6);
  });
  const geo = ge('factura', () => { const q = new THREE.PlaneGeometry(W, D, 6, 72); q.rotateX(-Math.PI / 2); const f1 = D / 3, f2 = 2 * D / 3, a1 = .42, a3 = .3;
    deformar(q, v => { const s = v.z + D / 2; if (s < f1) { const d = f1 - s; v.z = f1 - D / 2 - d * Math.cos(a1); v.y = d * Math.sin(a1); } else if (s > f2) { const d = s - f2; v.z = f2 - D / 2 + d * Math.cos(a3); v.y = d * Math.sin(a3); } else { v.z = s - D / 2; v.y = 0; } v.y += .0006; }); return q; });
  g.add(M(geo, mt('factura', () => std({ map: tex, roughness: .85, side: THREE.FrontSide, shadowSide: THREE.DoubleSide }))));
  g.add(M(geo, mt('factura-atras', () => std({ color: 0xeeece4, roughness: .9, side: THREE.BackSide, shadowSide: THREE.DoubleSide }))));
  g.rotation.y = .3;
  return g;
}

/* ---------- vidrio y metal ---------- */

/* frasco de café soluble con su tapa roja; adentro quedan granos y polvo de café pegado */
function frascocafe() {
  const g = new THREE.Group();
  const perfil = [[0, .003], [.03, 0], [.037, .002], [.041, .008], [.0415, .016], [.0415, .1], [.039, .11], [.033, .117], [.031, .119], [.031, .128]];
  const b = M(ge('cafe-frasco', () => torno(perfil, 48)), mt('cafe-vidrio', () => vidrio(0xe3eee8, .26))); b.renderOrder = 2; g.add(b);
  g.add(M(ge('cafe-fondo', () => new THREE.CylinderGeometry(.036, .034, .006, 40)), mt('cafe-vfondo', () => vidrio(0xcfe2d8, .5)), 0, .004, 0));
  g.add(M(ge('cafe-borde', () => new THREE.TorusGeometry(.041, .0018, 6, 44).rotateX(Math.PI / 2)), mt('vidrio-borde', () => vidrio(0xffffff, .5)), 0, .012, 0));
  const etq = lz('cafe-etq', 512, 192, (c, w, h) => {
    c.fillStyle = '#3a1d0e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9a63a'; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#c8261a'; c.fillRect(8, h * .6, w - 16, 40);
    texto(c, 'Café Cumbre', w * .58, h * .32, 54, '#f3dca8', { max: w * .64 }); texto(c, 'SOLUBLE · 170 g', w * .58, h * .6 + 20, 28, '#fff', { peso: 800 });
    const cx = 80, cy = h * .52; c.fillStyle = '#f3ead2'; c.beginPath(); c.moveTo(cx - 38, cy - 20); c.lineTo(cx + 38, cy - 20); c.lineTo(cx + 30, cy + 34); c.lineTo(cx - 30, cy + 34); c.closePath(); c.fill(); c.lineWidth = 7; c.strokeStyle = '#f3ead2'; c.beginPath(); c.arc(cx + 40, cy + 2, 13, -1.4, 1.4); c.stroke();
    c.strokeStyle = 'rgba(243,220,168,.8)'; c.lineWidth = 4; for (const dx of [-14, 2, 18]) { c.beginPath(); c.moveTo(cx + dx, cy - 30); c.bezierCurveTo(cx + dx - 10, cy - 45, cx + dx + 10, cy - 55, cx + dx, cy - 70); c.stroke(); }
  });
  g.add(M(banda(.0422, .056, 48, 4.2, -.5), mt('cafe-etq', () => std({ map: etq, roughness: .55 })), 0, .058, 0));
  g.add(M(banda(.0421, .056, 48, 4.2, -.5), mt('etq-reves', () => std({ color: 0xe8e2d4, roughness: .8, side: THREE.BackSide })), 0, .058, 0));     // el revés de la etiqueta, visto a través del vidrio
  const tapa = ge('cafe-tapa', () => { const t = torno([[.0335, .114], [.0335, .141], [.031, .1445], [0, .145]], 48); deformar(t, v => { if (v.y < .14) { const a = Math.atan2(v.z, v.x), f = Math.round(a / TAU * 48) % 2 ? 1 : 1.03; v.x *= f; v.z *= f; } }); return t; });
  g.add(M(tapa, mt('cafe-tapa', () => fis({ color: 0xc0201a, roughness: .35, clearcoat: .5 }))));
  // sucio: granos en el fondo y polvo pegado en las paredes (se lava)
  const sucio = capa(g, 'sucio');
  const granulos = lz('cafe-granulos', 128, 128, (c, w, h) => { c.fillStyle = '#4a2611'; c.fillRect(0, 0, w, h); moteado(c, w, h, 260, ['#2a1306', '#6a3818', '#7a4520'], 3, 5, [.5, 1]); }, { rep: true });
  const fondo = M(ge('cafe-res', () => arrugar(new THREE.SphereGeometry(.037, 28, 8, 0, TAU, 0, Math.PI / 2).scale(1, .32, 1), .18, 4, 3)), mt('cafe-granulos', () => std({ map: granulos, roughness: .8 })), 0, .006, 0);
  fondo.renderOrder = 1; sucio.add(fondo);
  const pared = lz('cafe-pared', 256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); const r = azar(7);
    for (let k = 0; k < 500; k++) { const y = h - Math.pow(r(), 2.2) * h; c.fillStyle = `rgba(${60 + r() * 40 | 0},${30 + r() * 20 | 0},10,${.5 + r() * .5})`; c.beginPath(); c.arc(r() * w, y, 1 + r() * 3.5, 0, TAU); c.fill(); }
    for (let k = 0; k < 6; k++) mancha(c, r() * w, h * (.3 + r() * .5), 10 + r() * 14, '#4a2611', .9, k + 2); });
  const pp = M(ge('cafe-pared', () => banda(.0398, .1, 44).translate(0, .057, 0)), mt('cafe-pared', () => std({ map: pared, transparent: true, roughness: .7, side: THREE.DoubleSide, depthWrite: false })));
  pp.renderOrder = 1; pp.castShadow = false; sucio.add(pp);
  g.rotation.y = .4;
  return g;
}

/* botella de vino de vidrio verde oscuro, sin corcho, con etiqueta crema y un cuncho de vino */
function botellalicor() {
  const g = new THREE.Group();
  const perfil = [[0, .013], [.01, .014], [.019, .009], [.029, .002], [.0355, 0], [.0375, .006], [.0375, .2], [.035, .214], [.025, .234], [.017, .255], [.0148, .275], [.0148, .296], [.0165, .298], [.0165, .305], [.0128, .306], [.0128, .3]];
  const b = M(ge('vino', () => torno(perfil, 48)), mt('vino-vidrio', () => fis({ color: 0x0f4a1c, transparent: true, opacity: .8, roughness: .04, clearcoat: 1, clearcoatRoughness: .04, depthWrite: false, envMapIntensity: 1.1 })));
  b.renderOrder = 2; g.add(b);
  const etq = lz('vino-etq', 512, 256, (c, w, h) => {
    c.fillStyle = '#f3ead2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b38a3a'; c.lineWidth = 4; c.strokeRect(10, 10, w - 20, h - 20); c.strokeRect(18, 18, w - 36, h - 36);
    const cx = w / 2, cy = h * .36; c.fillStyle = '#5a1438'; for (let i = 0; i < 4; i++) for (let j = 0; j <= 3 - i; j++) { c.beginPath(); c.arc(cx - (3 - i) * 9 + j * 18, cy - 20 + i * 15, 9, 0, TAU); c.fill(); }
    c.fillStyle = '#4a7a2a'; c.beginPath(); c.ellipse(cx + 26, cy - 34, 18, 9, -.5, 0, TAU); c.fill();
    c.fillStyle = '#7a1028'; c.font = `italic 900 52px Georgia,serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Valle Alto', cx, h * .66);
    texto(c, 'VINO TINTO · 750 ml', cx, h * .84, 24, '#5a4a2a', { peso: 800 });
  });
  g.add(M(banda(.0379, .085, 48, 3.2, -.3), mt('vino-etq', () => std({ map: etq, roughness: .7 })), 0, .115, 0));
  g.add(M(banda(.0378, .085, 48, 3.2, -.3), mt('etq-reves', () => std({ color: 0xe8e2d4, roughness: .8, side: THREE.BackSide })), 0, .115, 0));
  // cápsula de aluminio vinotinto en el cuello, rasgada arriba
  g.add(M(ge('vino-capsula', () => banda(.0152, .03, 32).translate(0, .282, 0)), mt('vino-capsula', () => std({ color: 0x6a0a22, metalness: .8, roughness: .35, side: THREE.DoubleSide }))));
  g.add(M(ge('vino-hueco', () => new THREE.CircleGeometry(.0126, 24).rotateX(-Math.PI / 2)), negro(), 0, .3, 0));
  // cuncho de vino en el fondo y gotas en la boca (se vacía)
  const liq = capa(g, 'liquido'), mV = mt('vino-liq', () => fis({ color: 0x7a0c26, roughness: .08, clearcoat: 1, transparent: true, opacity: .95, emissive: 0xa0002a, emissiveIntensity: .9 }));
  const l = M(ge('vino-liq', () => torno([[0, .016], [.01, .017], [.019, .012], [.029, .005], [.0352, .004], [.0355, .007], [.0355, .05], [0, .05]], 44)), mt('vino-liq-op', () => fis({ color: 0x3a0612, roughness: .1, clearcoat: 1, transparent: true, opacity: .7, depthWrite: false, emissive: 0x4a0016, emissiveIntensity: .5 }))); l.renderOrder = 3; liq.add(l);     // se dibuja después del vidrio oscuro: si no, no se ve
  liq.add(M(ge('vino-sup', () => new THREE.CircleGeometry(.0124, 20).rotateX(-Math.PI / 2)), mV, 0, .3015, 0));
  liq.add(M(ge('vino-gota', () => new THREE.CapsuleGeometry(.0022, .012, 4, 8)), mV, .0158, .292, 0));
  return g;
}

/* lata de atún abierta con abrelatas: la tapa doblada hacia atrás, adentro aceite y pedacitos de atún */
function atun() {
  const g = new THREE.Group(), R = .043, H = .034;
  const tex = lz('atun', 512, 128, (c, w, h) => {
    c.fillStyle = '#ffd21f'; c.fillRect(0, 0, w, h); c.fillStyle = '#0d2f6e'; c.fillRect(0, 0, w, 24); c.fillRect(0, h - 24, w, 24);
    c.fillStyle = '#fff'; for (let x = 0; x < w; x += 24) { c.beginPath(); c.arc(x + 12, 24, 8, Math.PI, 0); c.fill(); }
    for (const x0 of [0, w / 2]) { const cx = x0 + 62, cy = h / 2 + 2;
      c.fillStyle = '#1f6fd0'; c.beginPath(); c.ellipse(cx, cy, 40, 17, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(cx + 34, cy); c.lineTo(cx + 58, cy - 18); c.lineTo(cx + 58, cy + 18); c.closePath(); c.fill();
      c.fillStyle = '#cfe3ff'; c.beginPath(); c.ellipse(cx - 4, cy + 6, 30, 7, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(cx - 24, cy - 4, 5, 0, TAU); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(cx - 24, cy - 4, 2.5, 0, TAU); c.fill();
      texto(c, 'ATÚN', x0 + 180, h * .43, 50, '#d7261e', { borde: '#fff', bw: 6, max: 130 }); texto(c, 'en aceite', x0 + 180, h * .7, 20, '#0d2f6e', { peso: 900 }); }
  });
  g.add(M(ge('atun-lado', () => banda(R, H - .006, 48).translate(0, H / 2, 0)), mt('atun', () => std({ map: tex, metalness: .45, roughness: .3 }))));
  for (const y of [.002, H - .002]) g.add(M(ge('atun-aro', () => new THREE.TorusGeometry(R, .0023, 6, 48).rotateX(Math.PI / 2)), aluminio(), 0, y, 0));
  const mOro = mt('atun-oro', () => std({ color: 0xd9b060, metalness: .85, roughness: .3, side: THREE.DoubleSide }));
  g.add(M(ge('atun-fondo', () => new THREE.CircleGeometry(R, 40).rotateX(-Math.PI / 2)), mOro, 0, .004, 0));
  g.add(M(ge('atun-pared', () => banda(R - .001, H - .006, 40).translate(0, H / 2, 0)), mt('atun-pared', () => std({ color: 0xdcb866, metalness: .85, roughness: .3, side: THREE.BackSide }))));
  // tapa cortada con abrelatas (borde dentado), levantada y doblada hacia atrás
  const tapaGeo = ge('atun-tapa', () => { const q = new THREE.CircleGeometry(R - .003, 48, 0, TAU); const p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y); if (r > R - .004) { const a = Math.atan2(y, x), f = 1 + (Math.round(a / TAU * 48) % 2 ? -.04 : 0); p.setX(i, x * f); p.setY(i, y * f); } p.setZ(i, Math.sin(r * 700) * .0005); }
    q.rotateX(-Math.PI / 2); q.translate(0, 0, R - .003); deformar(q, v => { if (v.z > R) v.y += (v.z - R) * .35; }); return q; });
  const tg = new THREE.Group(); tg.position.set(0, H, -R + .003); tg.rotation.x = -1.95;
  tg.add(M(tapaGeo, mt('atun-tapa', () => std({ color: 0xcfd3d8, metalness: .8, roughness: .3, side: THREE.FrontSide }))));
  tg.add(M(tapaGeo, mt('atun-tapa-in', () => std({ color: 0xb4b8be, metalness: .9, roughness: .22, side: THREE.BackSide }))));
  g.add(tg);
  // sucio: aceite dorado en el fondo, pedacitos de atún y aceite untado en la tapa (se lava)
  const sucio = capa(g, 'sucio');
  sucio.add(M(ge('atun-aceite', () => new THREE.CircleGeometry(R - .0015, 40).rotateX(-Math.PI / 2)), mt('atun-aceite', () => fis({ color: 0xc98a1e, roughness: .05, clearcoat: 1, transparent: true, opacity: .85, emissive: 0x6a3a00, emissiveIntensity: .35 })), 0, .007, 0));
  const trozo = ge('atun-trozo', () => arrugar(new THREE.SphereGeometry(.009, 12, 8).scale(1.3, .55, 1), .35, 4, 2)), mA = mt('atun-carne', () => std({ color: 0xc9a07e, roughness: .7 })), r = azar(9);
  for (let k = 0; k < 10; k++) { const a = r() * TAU, d = Math.sqrt(r()) * (R - .012); const o = M(trozo, mA, Math.cos(a) * d, .0075, Math.sin(a) * d); o.scale.setScalar(.5 + r() * .7); o.rotation.y = r() * TAU; sucio.add(o); }
  const unte = lz('atun-unte', 128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); mancha(c, w * .5, h * .55, 40, '#b8781a', .7, 4); });
  const tgs = new THREE.Group(); tgs.position.copy(tg.position); tgs.rotation.copy(tg.rotation); sucio.add(tgs);
  const ut = M(tapaGeo, mt('atun-unte', () => std({ map: unte, transparent: true, roughness: .2, side: THREE.BackSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))); ut.castShadow = false; tgs.add(ut);
  g.rotation.y = .5;
  return g;
}

/* bola de papel aluminio limpio, arrugado, sobre un pedazo medio estirado */
function papelaluminio() {
  const g = new THREE.Group();
  const m = mt('foil', () => std({ color: 0xf2f4f6, metalness: .9, roughness: .38, flatShading: true, side: THREE.DoubleSide, envMapIntensity: 1.6 }));
  const bola = ge('foil-bola', () => { const q = new THREE.IcosahedronGeometry(.032, 3);
    deformar(q, v => { const n = v.clone().normalize(); const f = 1 + (ruido3(n.x * 3 + 1, n.y * 3, n.z * 3) - .5) * .55 + (ruido3(n.x * 9, n.y * 9 + 4, n.z * 9) - .5) * .3 + (h3(Math.round(n.x * 20), Math.round(n.y * 20), Math.round(n.z * 20)) - .5) * .08;
      v.copy(n).multiplyScalar(.032 * f); v.y = v.y * .85 + .027; v.x *= 1.1; }); return q; });
  g.add(M(bola, m));
  const lam = M(ge('foil-lam', () => { const q = new THREE.PlaneGeometry(.12, .085, 26, 18); deformar(q, v => { v.z = (ruido3(v.x * 70, v.y * 70, 2) - .5) * .012 + (h3(Math.round(v.x * 300), Math.round(v.y * 300), 1) - .5) * .003 + Math.max(0, Math.abs(v.x) - .04) * .12; }); q.rotateX(-Math.PI / 2); return q.translate(0, .006, 0); }), m, .03, 0, .02);
  lam.rotation.y = .5; g.add(lam);
  return g;
}

/* desodorante en aerosol: lata alta y delgada, azul oscuro con trazo plateado, tapa negra */
function aerosol() {
  const g = new THREE.Group(), R = .0245;
  g.add(M(ge('deo-cuerpo', () => torno([[0, .006], [.016, .002], [.0225, 0], [.0245, .004], [.0245, .13], [.0225, .137], [.016, .142], [.0125, .144], [.0125, .147], [0, .147]], 44)), mt('deo-metal', () => std({ color: 0xc7ccd3, metalness: 1, roughness: .25 }))));
  const tex = lz('deo', 512, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0d1b3e'); gr.addColorStop(1, '#1d3a7a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (const x0 of [0, w / 2]) {
      c.fillStyle = '#c9d2dc'; c.beginPath(); c.moveTo(x0, h * .78); c.bezierCurveTo(x0 + 80, h * .5, x0 + 170, h * .95, x0 + w / 2, h * .55); c.lineTo(x0 + w / 2, h * .68); c.bezierCurveTo(x0 + 170, h * 1.05, x0 + 80, h * .62, x0, h * .9); c.fill();
      c.save(); c.translate(x0 + w / 4, h * .3); c.rotate(-Math.PI / 2); texto(c, 'FRESH', 0, 0, 70, '#fff', { max: h * .5 }); c.restore();
      c.fillStyle = '#25c2ff'; c.beginPath(); c.arc(x0 + w / 4 + 70, h * .3, 30, 0, TAU); c.fill(); texto(c, '48h', x0 + w / 4 + 70, h * .3, 28, '#0d1b3e');
    }
  });
  g.add(M(banda(.0247, .118, 44), mt('deo', () => std({ map: tex, metalness: .5, roughness: .3 })), 0, .068, 0));
  g.add(M(ge('deo-tapa', () => torno([[.0255, .123], [.0258, .158], [.023, .1655], [.014, .169], [0, .1695]], 44)), mt('deo-tapa', () => fis({ color: 0x15161a, roughness: .25, clearcoat: .8 }))));
  g.add(M(ge('deo-aro', () => new THREE.TorusGeometry(.0256, .0011, 6, 44).rotateX(Math.PI / 2)), mt('deo-metal', () => std({ color: 0xc7ccd3, metalness: 1, roughness: .25 })), 0, .124, 0));
  return g;
}

/* ---------- icopor y Tetra Pak ---------- */

/* bandeja blanca de icopor de la carne, con la película rota y manchas de sangre */
function icopor() {
  const g = new THREE.Group(), W = .23, D = .17, H = .022, r0 = .025;
  const tx = texIcopor(); tx.repeat.set(14, 14);
  const mI = mt('icopor-bandeja', () => std({ map: tx, color: 0xffffff, roughness: .85 }));
  const ext = (dx) => forma(s => rrS(s, -W / 2 - dx, -D / 2 - dx, W + 2 * dx, D + 2 * dx, r0 + dx));
  const pared = ge('icopor-pared', () => { const s = ext(0), h = new THREE.Path(); rrS(h, -W / 2 + .007, -D / 2 + .007, W - .014, D - .014, r0 - .007); s.holes.push(h);
    const q = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false, curveSegments: 10 }); q.rotateX(-Math.PI / 2); deformar(q, v => { const f = 1 + .07 * v.y / H; v.x *= f; v.z *= f; }); return q; });
  g.add(M(pared, mI));
  g.add(M(ge('icopor-piso', () => new THREE.ShapeGeometry(ext(-.006), 10).rotateX(-Math.PI / 2)), mI, 0, .003, 0));
  const ceja = ge('icopor-ceja', () => { const s = ext(.022 * .5 + .008), h = new THREE.Path(); rrS(h, -W / 2 * 1.07 + .001, -D / 2 * 1.07 + .001, W * 1.07 - .002, D * 1.07 - .002, r0); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: .002, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2); });
  g.add(M(ceja, mI, 0, H - .002, 0));
  // película plástica rota: tapa casi toda la bandeja, con un desgarrón grande
  const pel = lz('icopor-pel', 512, 384, (c, w, h) => {
    c.fillStyle = 'rgba(240,248,252,.55)'; c.fillRect(0, 0, w, h); const r = azar(5);
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; for (let k = 0; k < 30; k++) { c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.lineTo(x + (r() - .5) * 140, y + (r() - .5) * 60); c.stroke(); }
    c.globalCompositeOperation = 'destination-out'; c.beginPath(); const n = 26; for (let k = 0; k <= n; k++) { const a = k / n * TAU, rad = (90 + r() * 70) * (k % 2 ? .75 : 1); const px = w * .62 + Math.cos(a) * rad * 1.4, py = h * .55 + Math.sin(a) * rad; k ? c.lineTo(px, py) : c.moveTo(px, py); } c.fill();
    c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 5; c.stroke();
  });
  const mP = mt('icopor-pel', () => fis({ map: pel, transparent: true, roughness: .08, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
  const pl = M(ge('icopor-pel', () => { const q = new THREE.PlaneGeometry(W * 1.1, D * 1.1, 20, 16); deformar(q, v => { v.z = -Math.max(0, 1 - (2 * v.x / W) ** 2) * Math.max(0, 1 - (2 * v.y / D) ** 2) * .008 + (ruido3(v.x * 60, v.y * 60, 3) - .5) * .003; }); return q.rotateX(-Math.PI / 2); }), mP, 0, H + .001, 0);
  pl.renderOrder = 2; pl.castShadow = false; g.add(pl);
  // sucio: manchas de sangre en el piso, almohadilla empapada y un charquito en la esquina (se lava)
  const sucio = capa(g, 'sucio');
  const man = lz('icopor-sangre', 512, 384, (c, w, h) => { c.clearRect(0, 0, w, h); mancha(c, w * .3, h * .4, 70, '#9a0f1a', .55, 3); mancha(c, w * .7, h * .62, 90, '#b8141f', .45, 5); mancha(c, w * .5, h * .5, 40, '#7a0a14', .5, 9);
    const r = azar(2); for (let k = 0; k < 20; k++) mancha(c, r() * w, r() * h, 6 + r() * 12, '#a0101c', .5, k + 10); });
  const ms = M(ge('icopor-sangre', () => new THREE.ShapeGeometry(ext(-.007), 10).rotateX(-Math.PI / 2)), mt('icopor-sangre', () => std({ map: man, transparent: true, roughness: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })), 0, .0035, 0);
  const uv = ms.geometry.attributes.uv, pp = ms.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pp.getX(i) / W + .5, -pp.getZ(i) / D + .5);
  ms.castShadow = false; sucio.add(ms);
  const alm = lz('icopor-alm', 256, 192, (c, w, h) => { c.fillStyle = '#f4f0ee'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(200,190,190,.6)'; for (let x = 8; x < w; x += 16) for (let y = 8; y < h; y += 16) c.fillRect(x, y, 4, 4);
    mancha(c, w * .55, h * .5, 80, '#b8141f', .75, 4); mancha(c, w * .5, h * .5, 45, '#7a0a14', .7, 7); });
  sucio.add(M(ge('icopor-alm', () => new THREE.BoxGeometry(.12, .006, .08)), [mt('icopor-alm-c', () => std({ color: 0xe8d8d8, roughness: .9 })), mt('icopor-alm-c', () => std({ color: 0xe8d8d8, roughness: .9 })), mt('icopor-alm', () => std({ map: alm, roughness: .8 })), mt('icopor-alm-c', () => std({ color: 0xe8d8d8, roughness: .9 })), mt('icopor-alm-c', () => std({ color: 0xe8d8d8, roughness: .9 })), mt('icopor-alm-c', () => std({ color: 0xe8d8d8, roughness: .9 }))], -.02, .006, .01));
  sucio.add(M(ge('icopor-charco', () => new THREE.SphereGeometry(.02, 18, 6, 0, TAU, 0, Math.PI / 2).scale(1.4, .1, 1)), mt('icopor-charco', () => fis({ color: 0x8a0a16, roughness: .05, clearcoat: 1, emissive: 0x3a0006, emissiveIntensity: .4 })), .075, .0035, -.045));
  g.rotation.y = -.2;
  return g;
}

/* bloque protector de icopor de un electrodoméstico: esquinero escalonado con huecos */
function icoporbloque() {
  const g = new THREE.Group();
  const tx = texIcopor(); const mI = mt('icopor-bloque', () => { const t = tx.clone(); t.repeat.set(16, 16); t.needsUpdate = true; return std({ map: t, color: 0xfbfbf8, roughness: .9 }); });
  const s = forma(s => { s.moveTo(0, 0); s.lineTo(.2, 0); s.lineTo(.2, .035); s.lineTo(.12, .035); s.lineTo(.12, .065); s.lineTo(.06, .065); s.lineTo(.06, .15); s.lineTo(0, .15); s.closePath(); });
  const h1 = new THREE.Path(); h1.absarc(.03, .11, .013, 0, TAU, false); s.holes.push(h1);
  const h2 = new THREE.Path(); rrS(h2, .14, .009, .045, .016, .005); s.holes.push(h2);
  const geo = ge('icopor-bloque', () => { const q = extruir(s, .13, .003, 2); q.translate(-.1, 0, 0); return q; });
  g.add(M(geo, mI));
  // costillas de refuerzo en la cara alta y un hueco redondo arriba
  for (const z of [-.04, 0, .04]) g.add(M(ge('icopor-costilla', () => new THREE.BoxGeometry(.04, .012, .008)), mI, .0, .041 + .006, z));
  g.add(M(ge('icopor-hueco', () => new THREE.CircleGeometry(.014, 24).rotateX(-Math.PI / 2)), mt('icopor-sombra', () => std({ color: 0x9a9a92, roughness: 1 })), -.07, .1565, 0));
  const marca = lz('icopor-marca', 128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(150,150,140,.9)'; c.lineWidth = 6; c.beginPath(); c.moveTo(w / 2, 20); c.lineTo(w - 20, h - 30); c.lineTo(20, h - 30); c.closePath(); c.stroke(); texto(c, '6', w / 2, h * .58, 44, 'rgba(150,150,140,.9)'); texto(c, 'PS', w / 2, h - 12, 22, 'rgba(150,150,140,.9)'); });
  g.add(M(ge('icopor-marca', () => new THREE.PlaneGeometry(.035, .035)), mt('icopor-marca', () => std({ map: marca, transparent: true, roughness: .9, depthWrite: false })), .06, .022, .0685));
  g.rotation.y = -.5;
  return g;
}

/* caja de leche Tetra Pak de 1 litro, blanca y azul, abierta cortando la oreja de una esquina */
function leche() {
  const g = new THREE.Group(), W = .095, H = .195, D = .064;
  const frente = lz('leche-frente', 384, 768, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    const gr = c.createLinearGradient(0, h * .5, 0, h); gr.addColorStop(0, '#1f7ad8'); gr.addColorStop(1, '#0c4aa0'); c.fillStyle = gr; c.beginPath(); c.moveTo(0, h * .55); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * .55 + Math.sin(x / w * TAU) * 22); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    c.fillStyle = '#0c4aa0'; for (const [x, y, s] of [[60, 90, 34], [300, 140, 28], [250, 60, 18]]) { c.beginPath(); c.ellipse(x, y, s * 1.3, s, .4, 0, TAU); c.fill(); }    // manchas de vaca
    texto(c, 'LECHE', w / 2, h * .26, 100, '#0c4aa0', { max: w - 30 }); texto(c, 'entera', w / 2, h * .36, 52, '#1f7ad8', { peso: 800 });
    // vaso de leche
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2 - 60, h * .6); c.lineTo(w / 2 + 60, h * .6); c.lineTo(w / 2 + 48, h * .8); c.lineTo(w / 2 - 48, h * .8); c.closePath(); c.fill();
    c.fillStyle = '#dff0ff'; c.fillRect(w / 2 - 50, h * .6 + 10, 18, 120);
    texto(c, 'Larga vida · 1 L', w / 2, h * .9, 40, '#fff', { peso: 800, max: w - 30 });
  });
  const lado = lz('leche-lado', 256, 768, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#0c4aa0'; c.fillRect(0, h * .58, w, h * .42);
    rr(c, 20, h * .2, w - 40, h * .34, 12); c.strokeStyle = '#0c4aa0'; c.lineWidth = 4; c.stroke(); texto(c, 'Información', w / 2, h * .24, 26, '#0c4aa0', { peso: 800 });
    c.fillStyle = '#8aa'; for (let k = 0; k < 8; k++) c.fillRect(34, h * (.28 + k * .03), (w - 68) * (.5 + (k * 37 % 50) / 100), 7); texto(c, '♻ Tetra Pak', w / 2, h * .8, 34, '#fff', { peso: 800 }); });
  const mF = mt('leche-f', () => std({ map: frente, roughness: .45 })), mL = mt('leche-l', () => std({ map: lado, roughness: .45 })), mT = mt('leche-t', () => std({ color: 0xf7f7f4, roughness: .45 }));
  g.add(M(ge('leche-caja', () => new THREE.BoxGeometry(W, H, D)), [mL, mL, mT, mT, mF, mF], 0, H / 2, 0));
  g.add(M(ge('leche-sello', () => new THREE.BoxGeometry(W, .006, .0025)), mT, 0, H + .003, 0));
  const mO = mt('leche-oreja', () => std({ color: 0xf2f4f6, roughness: .45, side: THREE.DoubleSide }));
  // oreja izquierda doblada contra el costado
  const ore = M(ge('leche-oreja', () => { const s = forma(s => { s.moveTo(-D / 2, 0); s.lineTo(D / 2, 0); s.lineTo(0, -.03); s.closePath(); }); return new THREE.ShapeGeometry(s); }), mO, -W / 2 - .0008, H - .002, 0); ore.rotation.y = -Math.PI / 2; g.add(ore);
  // oreja derecha desdoblada hacia arriba y cortada en la punta: ahí está la boca
  const pico = new THREE.Group(); pico.position.set(W / 2 - .002, H, 0); pico.rotation.z = -.25;
  const corte = ge('leche-pico', () => { const s = forma(s => { s.moveTo(-D / 2, 0); s.lineTo(D / 2, 0); s.lineTo(.011, .026); s.lineTo(-.011, .026); s.closePath(); }); return new THREE.ShapeGeometry(s); });
  for (const dz of [-.004, .004]) { const o = M(corte, mO, dz * .5, 0, 0); o.rotation.y = Math.PI / 2; o.position.x = dz; o.rotation.z = dz > 0 ? .12 : -.12; pico.add(o); }
  pico.add(M(ge('leche-boca', () => new THREE.CircleGeometry(.0105, 20).rotateX(-Math.PI / 2).scale(.45, 1, 1)), negro(), 0, .0262, 0));
  g.add(pico);
  // cuncho: leche en la boca, un hilo que bajó por el costado y un charquito (se vacía)
  const liq = capa(g, 'liquido'), mLe = mt('leche-liq', () => fis({ color: 0xfbfaf4, roughness: .15, clearcoat: .8 }));
  const sup = new THREE.Group(); sup.position.copy(pico.position); sup.rotation.copy(pico.rotation); liq.add(sup);
  sup.add(M(ge('leche-sup', () => new THREE.CircleGeometry(.0098, 20).rotateX(-Math.PI / 2).scale(.42, 1, 1)), mLe, 0, .0268, 0));
  liq.add(M(ge('leche-hilo', () => new THREE.CapsuleGeometry(.0022, .07, 4, 8)), mLe, W / 2 + .001, H - .05, .012));
  liq.add(M(ge('leche-charco', () => new THREE.SphereGeometry(.024, 20, 6, 0, TAU, 0, Math.PI / 2).scale(1.3, .1, 1)), mLe, W / 2 + .02, 0, .016));
  g.rotation.y = -.3;
  return g;
}

/* ---------- orgánicos ---------- */

/* cáscaras de papa (tiras que se enroscan) y de cebolla (hojas secas y una capa morada) en un montoncito */
function cascaras() {
  const g = new THREE.Group(), r = azar(31);
  const piel = lz('papa-piel', 256, 128, (c, w, h) => { c.fillStyle = '#9a6a3a'; c.fillRect(0, 0, w, h); moteado(c, w, h, 260, ['#6e4520', '#b5844f', '#5a381a'], 3, 6, [.3, .7]); moteado(c, w, h, 12, ['#4a2c12'], 6, 3, [.5, .8]); });
  const pulpa = lz('papa-pulpa', 128, 64, (c, w, h) => { c.fillStyle = '#f1e2a4'; c.fillRect(0, 0, w, h); moteado(c, w, h, 60, ['#e4cf86', '#f8eec4'], 3, 2, [.3, .6]); });
  const mPi = mt('papa-piel', () => std({ map: piel, roughness: .85, side: THREE.FrontSide })), mPu = mt('papa-pulpa', () => std({ map: pulpa, roughness: .55, side: THREE.BackSide }));
  const tira = (k) => { const L = .07 + r() * .05, A = .018 + r() * .01, Rc = .012 + r() * .015, tw = (r() - .5) * 1.5;
    const q = new THREE.PlaneGeometry(L, A, 28, 4); deformar(q, v => { const a = v.x / Rc, yy = v.y; v.x = Rc * Math.sin(a) * (1 + a * .04); const z = Rc * (1 - Math.cos(a)); v.y = yy * Math.cos(tw * v.x * 10) + z * .3; v.z = z + yy * Math.sin(tw * v.x * 10) + (ruido3(v.x * 90, yy * 90, k) - .5) * .003; });
    q.rotateX(-Math.PI / 2); return q; };
  for (let k = 0; k < 6; k++) { const q = tira(k), x = (r() - .5) * .07, z = (r() - .5) * .06, y = .006 + k * .004;
    const a = M(q, mPi, x, y, z), b = M(q, mPu, x, y, z); for (const o of [a, b]) { o.rotation.set((r() - .5) * .6, r() * TAU, (r() - .5) * .6); g.add(o); } }
  // cebolla: hojas secas cobrizas, delgadas y translúcidas
  const mSeca = mt('cebolla-seca', () => fis({ color: 0xc27a35, roughness: .45, sheen: .6, sheenColor: 0xf0c080, transparent: true, opacity: .85, side: THREE.DoubleSide }));
  for (let k = 0; k < 4; k++) { const q = ge('cebolla-hoja' + k, () => arrugar(new THREE.SphereGeometry(.025, 16, 10, 0, 1.6 + k * .2, .3, 1.5), .12, 4, k));
    const o = M(q, mSeca, .05 + (r() - .5) * .04, .012 + k * .003, (r() - .5) * .06); o.rotation.set(Math.PI / 2 + (r() - .5), r() * TAU, 0); g.add(o); }
  // una capa gruesa de cebolla morada
  const capaM = ge('cebolla-morada', () => new THREE.SphereGeometry(.028, 22, 12, 0, 2.2, .5, 1.4));
  const cm = new THREE.Group(); cm.add(M(capaM, mt('cebolla-morada', () => fis({ color: 0x8a1f5a, roughness: .3, clearcoat: .6 }))));
  const cin = M(capaM, mt('cebolla-in', () => fis({ color: 0xf2dbe6, roughness: .3, side: THREE.BackSide }))); cin.scale.setScalar(.9); cm.add(cin);
  cm.position.set(-.045, .02, .03); cm.rotation.set(-Math.PI * .5, 0, .3); g.add(cm);
  return g;
}

/* cáscaras de naranja: dos medias cáscaras (afuera naranja con poros, adentro blanca) y una tira en espiral */
function citricos() {
  const g = new THREE.Group(), R = .037, TH = 1.75;
  const piel = lz('naranja-piel', 256, 128, (c, w, h) => { c.fillStyle = '#f2840e'; c.fillRect(0, 0, w, h); moteado(c, w, h, 900, ['#d86c06', '#ffa03a', '#c95e04'], 1.8, 4, [.3, .7]); moteado(c, w, h, 10, ['#6a4a10'], 2.5, 8, [.3, .6]); }, { rep: true });
  const albedo = lz('naranja-pith', 128, 128, (c, w, h) => { c.fillStyle = '#fbf3e0'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(230,200,150,.55)'; c.lineWidth = 2; for (let k = 0; k < 10; k++) { c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(k / 10 * w, h); c.stroke(); } });
  const mP = mt('naranja-piel', () => std({ map: piel, roughness: .55, side: THREE.FrontSide })), mB = mt('naranja-pith', () => std({ map: albedo, roughness: .8, side: THREE.BackSide }));
  const casco = ge('naranja-casco', () => deformar(new THREE.SphereGeometry(R, 36, 18, 0, TAU, Math.PI - TH, TH), v => { const a = Math.atan2(v.z, v.x); if (v.y > -R * .2) v.y += Math.sin(a * 5) * .003; }));
  const aro = ge('naranja-aro', () => new THREE.TorusGeometry(R * Math.sin(TH) * .97, R * .055, 6, 40).rotateX(Math.PI / 2));
  const media = (x, z, rx, rz, ry) => { const c = new THREE.Group(); c.add(M(casco, mP)); const i = M(casco, mB); i.scale.setScalar(.92); c.add(i);
    c.add(M(aro, mt('naranja-aro', () => std({ color: 0xfbf0d8, roughness: .8 })), 0, -R * Math.cos(TH) * .96, 0)); c.scale.set(1, .85, 1);
    const p = new THREE.Group(); p.add(c); c.position.y = R * .85; p.position.set(x, 0, z); p.rotation.set(rx, ry, rz); g.add(p); };
  media(-.03, -.01, 0, 0, 0); media(.045, .02, 0, 0, 0);
  g.children[1].rotation.set(.35, 0, -1.05); g.children[1].position.set(.06, .036, .02);
  // tira en espiral, acostada
  const tira = ge('naranja-tira', () => { const q = new THREE.PlaneGeometry(.26, .016, 90, 2); deformar(q, v => { const s = v.x + .13, a = s / .022, rad = .018 + s * .1; const y = v.y; v.x = Math.cos(a) * rad; v.z = Math.sin(a) * rad; v.y = .009 + y * .9 + s * .02; }); return q; });
  const t = new THREE.Group(); t.add(M(tira, mt('naranja-piel2', () => std({ map: piel, roughness: .55, side: THREE.BackSide })))); t.add(M(tira, mt('naranja-pith2', () => std({ color: 0xfbf3e0, roughness: .8, side: THREE.FrontSide }))));
  t.position.set(-.01, 0, .07); t.scale.set(1, .6, 1); g.add(t);
  return g;
}

/* huesos del almuerzo: un hueso de pierna de pollo, uno de ala, y una rodaja de hueso de res con tuétano */
function huesos() {
  const g = new THREE.Group();
  const tex = lz('hueso', 256, 128, (c, w, h) => { c.fillStyle = '#ece0c4'; c.fillRect(0, 0, w, h); moteado(c, w, h, 120, ['#d8c8a4', '#f6eedc'], 4, 3, [.3, .6]); moteado(c, w, h, 14, ['#8a4a24', '#a0603a'], 7, 9, [.5, .8]); });
  const mH = mt('hueso', () => std({ map: tex, roughness: .5 }));
  const pierna = ge('hueso-pierna', () => torno([[0, 0], [.007, .001], [.0115, .006], [.0105, .013], [.006, .022], [.0045, .045], [.0048, .07], [.0068, .082], [.0105, .088], [.0095, .095], [0, .097]], 24));
  const p = new THREE.Group(); p.add(M(pierna, mH)); p.add(M(ge('hueso-cond', () => new THREE.SphereGeometry(.007, 12, 8)), mH, .005, .091, 0)); p.add(M(ge('hueso-cond', () => new THREE.SphereGeometry(.007, 12, 8)), mH, -.005, .091, 0));
  p.add(M(ge('hueso-carne', () => arrugar(new THREE.SphereGeometry(.007, 10, 8).scale(1.6, 1, 1), .4, 3, 4)), mt('hueso-carne', () => std({ color: 0x8a4a28, roughness: .6 })), .003, .016, .006));
  p.rotation.z = Math.PI / 2; p.position.set(.045, .011, -.01); const pp = new THREE.Group(); pp.add(p); pp.rotation.y = .5; g.add(pp);
  // ala: dos huesitos delgados juntos
  const ala = ge('hueso-ala', () => torno([[0, 0], [.004, .001], [.0055, .005], [.0028, .012], [.0026, .04], [.0045, .046], [.004, .05], [0, .051]], 16));
  for (const [x, z, ry] of [[-.02, .04, 1.3], [-.015, .048, 1.15]]) { const o = M(ala, mH, x, .004, z); o.rotation.set(0, ry, Math.PI / 2); g.add(o); }
  // rodaja de hueso de res
  const aroH = ge('hueso-res', () => { const s = forma(s => { s.absellipse(0, 0, .03, .024, 0, TAU, false); }); const h = new THREE.Path(); h.absellipse(.003, 0, .012, .01, 0, TAU, true); s.holes.push(h); const q = extruir(s, .016, .002, 2); q.translate(0, -.002, 0); q.rotateX(-Math.PI / 2); q.translate(0, .01, 0); return q; });
  g.add(M(aroH, mt('hueso-res', () => std({ color: 0xd9c49a, roughness: .6 })), -.04, 0, -.02));
  g.add(M(ge('hueso-tuetano', () => new THREE.CylinderGeometry(.0115, .0115, .016, 20).scale(1, 1, .87)), mt('hueso-tuetano', () => std({ color: 0x8a3a24, roughness: .45 })), -.037, .009, -.02));
  return g;
}

/* ---------- ropa y aseo ---------- */

/* par de medias sin pareja: una a rayas rojas y amarillas, otra gris con talón y punta azules */
function medias() {
  const g = new THREE.Group();
  const media = (clave, pinta, pts, R, sy) => {
    const tex = lz(clave, 512, 128, pinta), m = mt(clave, () => std({ map: tex, roughness: .95 }));
    const cv = curva(pts), q = ge(clave, () => tuboVar(cv, 60, 18, t => R * (t < .06 ? 1.05 : t < .45 ? 1 : t < .55 ? 1.08 : t > .9 ? Math.sqrt(Math.max(0, 1 - ((t - .9) / .1) ** 2)) * .9 + .1 : .95), sy));
    const o = M(q, m); g.add(o);
    const fin = cv.getPointAt(0), tg = cv.getTangentAt(0); const tapa = M(ge(clave + '-boca', () => new THREE.CircleGeometry(R * 1.05, 18).scale(1, sy, 1)), mt('media-boca', () => std({ color: 0x2a2a2a, roughness: 1, side: THREE.DoubleSide })), fin.x, fin.y, fin.z);
    tapa.lookAt(fin.clone().sub(tg)); g.add(tapa);
  };
  media('media-rayas', (c, w, h) => { c.fillStyle = '#e33b2e'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd21f'; for (let x = 30; x < w * .9; x += 36) c.fillRect(x, 0, 16, h); c.fillStyle = '#fff'; c.fillRect(0, 0, 26, h);
    c.fillStyle = '#b52418'; c.fillRect(w * .9, 0, w * .1, h); c.fillRect(w * .45, h * .5, w * .1, h * .5); c.fillStyle = 'rgba(255,255,255,.12)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.5); },
    [[-.02, .009, -.12], [-.015, .009, -.06], [-.01, .009, -.015], [.015, .009, .015], [.06, .009, .025], [.11, .009, .03]], .03, .28);
  media('media-gris', (c, w, h) => { c.fillStyle = '#9aa0a8'; c.fillRect(0, 0, w, h); moteado(c, w, h, 600, ['#b8bec6', '#7a8088'], 2, 3, [.3, .7]); c.fillStyle = '#1f5fbf'; c.fillRect(0, 0, 30, h); c.fillRect(w * .88, 0, w * .12, h); c.fillRect(w * .44, h * .5, w * .12, h * .5); },
    [[.09, .026, -.09], [.04, .026, -.07], [.0, .024, -.045], [-.03, .022, -.01], [-.06, .016, .03], [-.075, .01, .07]], .027, .28);
  return g;
}

/* tenis viejo con la suela despegada adelante: se abre como una boca */
function zapatos() {
  const g = new THREE.Group(), L = .27, A = .1, HS = .028;
  const ancho = (x) => { const t = x / (L / 2); return (t > .1 ? .05 : t > -.35 ? .04 + (t + .35) * .022 : .043) * Math.sqrt(Math.max(0, 1 - t * t)) * 1.0 + .0005; };
  const huella = () => forma(s => { const n = 48; for (let k = 0; k <= n; k++) { const a = k / n * TAU, x = Math.cos(a) * L / 2, z = Math.sign(Math.sin(a)) * ancho(x); k ? s.lineTo(x, z) : s.moveTo(x, z); } });
  const suela = (h, clave) => ge(clave, () => { const q = new THREE.ExtrudeGeometry(huella(), { depth: h, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 2, curveSegments: 12 }); q.rotateX(Math.PI / 2); q.translate(0, h + .002, 0); return q; });
  g.add(M(suela(.008, 'tenis-suela1'), mt('tenis-caucho', () => std({ color: 0x8e8a82, roughness: .9 }))));
  const mid = M(suela(.017, 'tenis-suela2'), mt('tenis-mid', () => std({ color: 0xeeeae0, roughness: .7 })), 0, .009, 0); g.add(mid);
  g.add(M(ge('tenis-plantilla', () => new THREE.ShapeGeometry(huella(), 12).rotateX(Math.PI / 2)), mt('tenis-plantilla', () => std({ color: 0x3a3430, roughness: 1, side: THREE.DoubleSide })), 0, HS + .0015, 0));
  // capellada: media elipsoide azul, baja hacia la punta; adelante se levanta (la suela despegada)
  const x0 = -.01, alza = (x) => x > x0 ? (x - x0) * .42 : 0;
  const tela = lz('tenis-tela', 512, 256, (c, w, h) => {
    c.fillStyle = '#2b4f9e'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.08)'; for (let x = 0; x < w; x += 5) for (let y = 0; y < h; y += 5) c.fillRect(x, y, 2, 2);
    c.strokeStyle = '#ffffff'; c.lineWidth = 16; for (const x0 of [w * .25, w * .75]) { c.beginPath(); c.moveTo(x0 - 90, h * .8); c.lineTo(x0 - 30, h * .45); c.lineTo(x0 + 20, h * .7); c.lineTo(x0 + 80, h * .38); c.stroke(); }
    c.fillStyle = '#eeeae0'; c.beginPath(); c.ellipse(w / 2, h, 90, 80, 0, 0, TAU); c.fill(); c.fillStyle = '#e33b2e'; c.fillRect(0, h * .55, 26, h * .45); c.fillRect(w - 26, h * .55, 26, h * .45);
    moteado(c, w, h, 90, ['#6a5a40', '#8a7a5a'], 10, 5, [.15, .35]); const gr = c.createLinearGradient(0, h * .7, 0, h); gr.addColorStop(0, 'rgba(110,90,60,0)'); gr.addColorStop(1, 'rgba(110,90,60,.6)'); c.fillStyle = gr; c.fillRect(0, h * .7, w, h * .3);
  });
  const cap = ge('tenis-capellada', () => { const q = new THREE.SphereGeometry(1, 48, 20, 0, TAU, 0, Math.PI / 2);
    deformar(q, v => { const x = v.x * L / 2 * .97, z = v.z * A / 2 * .92; let y = v.y * .085; const t = x / (L / 2); y *= t < -.1 ? 1 : 1 - .58 * Math.pow((t + .1) / 1.1, 1.3); if (x < -.005) y = Math.min(y, .062); v.set(x, y + HS + alza(x), z); }); return q; });
  g.add(M(cap, mt('tenis-tela', () => std({ map: tela, roughness: .9, side: THREE.DoubleSide }))));
  // boca del tenis (el hueco del pie), cuello acolchado y lengüeta
  const yC = HS + .062;
  g.add(M(ge('tenis-hueco', () => new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2).scale(.052, 1, .03)), mt('tenis-hueco', () => std({ color: 0x1a1816, roughness: 1 })), -.07, yC + .0008, 0));
  g.add(M(ge('tenis-cuello', () => new THREE.TorusGeometry(1, .14, 8, 32).rotateX(Math.PI / 2).scale(.053, .06, .032)), mt('tenis-cuello', () => std({ color: 0xe33b2e, roughness: .9 })), -.07, yC + .002, 0));
  const leng = M(ge('tenis-leng', () => new THREE.BoxGeometry(.045, .005, .036)), mt('tenis-leng', () => std({ color: 0x23468c, roughness: .9 })), -.015, yC + .008, 0); leng.rotation.z = .45; g.add(leng);
  // cordones blancos cruzando el empeine
  const mC = mt('tenis-cordon', () => std({ color: 0xf4f2ea, roughness: .8 }));
  for (let k = 0; k < 5; k++) { const x = .0 + k * .017, t = x / (L / 2), y = .085 * Math.sqrt(Math.max(0, 1 - (x / (L / 2 * .97)) ** 2)) * (1 - .58 * Math.pow((t + .1) / 1.1, 1.3)) + HS + alza(x);
    const o = M(ge('tenis-cordon', () => new THREE.BoxGeometry(.004, .003, .04)), mC, x, y + .001, 0); o.rotation.z = -.35 - k * .05; o.rotation.y = k % 2 ? .4 : -.4; g.add(o); }
  g.add(M(ge('tenis-cordon-suelto', () => new THREE.TubeGeometry(curva([[.0, .1, .01], [-.02, .08, .05], [-.03, .03, .07], [-.06, .002, .08], [-.09, .002, .06]]), 30, .0018, 6, false)), mC));
  g.rotation.y = .4;
  return g;
}

/* trapo de cocina a cuadros rojos, gastado y manchado, doblado, con el borde deshilachado */
function trapo() {
  const g = new THREE.Group(), W = .16, D = .12;
  const tela = lz('trapo', 512, 400, (c, w, h) => {
    c.fillStyle = '#f4efe6'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(205,40,40,.55)'; for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 32, h); for (let y = 0; y < h; y += 64) c.fillRect(0, y, w, 32);
    c.fillStyle = 'rgba(255,255,255,.12)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
    mancha(c, w * .3, h * .35, 60, '#7a5a30', .35, 3); mancha(c, w * .72, h * .7, 46, '#5a4a3a', .3, 8); mancha(c, w * .6, h * .25, 26, '#a04a10', .35, 5);
    moteado(c, w, h, 200, ['#8a7a6a', '#c0b0a0'], 3, 6, [.1, .3]);
    const gr = c.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, w * .7); gr.addColorStop(0, 'rgba(160,140,110,0)'); gr.addColorStop(1, 'rgba(160,140,110,.3)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  const mT = mt('trapo', () => std({ map: tela, roughness: .97, side: THREE.DoubleSide })), mCanto = mt('trapo-canto', () => std({ color: 0xd8a8a0, roughness: .97 }));
  const bulto = ge('trapo-bulto', () => { const q = new THREE.BoxGeometry(W, .016, D, 14, 2, 12);
    deformar(q, v => { const ex = Math.abs(v.x) / (W / 2), ez = Math.abs(v.z) / (D / 2), bord = Math.max(ex, ez); const baja = v.y > 0 && bord > .85 ? (bord - .85) * .04 : 0;
      v.y = v.y - baja + (v.y > 0 ? (ruido3(v.x * 50, 1, v.z * 50) - .5) * .004 : 0) + .008; v.x *= 1 + (ruido3(v.z * 40, 2, 0) - .5) * .05; }); return q; });
  g.add(M(bulto, [mCanto, mCanto, mT, mCanto, mCanto, mCanto]));
  // pliegue de encima
  const ple = M(ge('trapo-pliegue', () => { const q = new THREE.PlaneGeometry(W * .9, D * .5, 12, 8); deformar(q, v => { v.z = (ruido3(v.x * 40, v.y * 40, 5) - .5) * .004; }); q.rotateX(-Math.PI / 2); return q; }), mT, -.005, .0175, -.02); g.add(ple);
  // flecos del borde
  const mF = mt('trapo-fleco', () => std({ color: 0xe6d6c8, roughness: 1 }));
  for (let k = 0; k < 14; k++) { const o = M(ge('trapo-fleco', () => new THREE.CylinderGeometry(.0007, .0007, .008, 4)), mF, -W / 2 + .006 + k * .011, .002, D / 2 + .003); o.rotation.set(Math.PI / 2 + (k % 3 - 1) * .3, 0, (k % 2 - .5) * .4); g.add(o); }
  g.rotation.y = .2;
  return g;
}

/* paquete de pañitos húmedos (blando, con tapa de cierre) y tres pañitos usados arrugados al lado */
function panitos() {
  const g = new THREE.Group(), W = .19, H = .042, D = .105;
  const tex = lz('panitos', 512, 300, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#bfe6ff'); gr.addColorStop(1, '#6cc0f2'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; for (const [x, y, s] of [[60, 60, 26], [90, 50, 32], [120, 62, 24], [420, 240, 24], [450, 230, 30], [478, 244, 22]]) { c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); }
    texto(c, 'Pañitos', w * .5, h * .42, 74, '#1d4fa8', { borde: '#fff', bw: 10, max: w - 220 }); texto(c, 'húmedos · bebé', w * .5, h * .62, 34, '#1d4fa8', { peso: 800 });
    rr(c, w - 130, h - 80, 110, 60, 14); c.fillStyle = '#ff7ab8'; c.fill(); texto(c, '50 und', w - 75, h - 50, 30, '#fff');
  });
  const mE = mt('panitos', () => fis({ map: tex, roughness: .35, clearcoat: .6 })), mE2 = mt('panitos-b', () => fis({ color: 0x8fd0f6, roughness: .35, clearcoat: .6 }));
  const paq = ge('panitos-paq', () => { const q = new THREE.BoxGeometry(W, H, D, 16, 4, 10);
    deformar(q, v => { const ex = Math.abs(v.x) / (W / 2), ez = Math.abs(v.z) / (D / 2); const f = (1 - Math.pow(ex, 6)) * (1 - Math.pow(ez, 4)); if (v.y > 0) v.y *= .2 + .8 * f; else v.y *= .4 + .6 * Math.min(1, f * 3); v.y += H / 2 * .9; if (ex > .9) v.z *= 1 - (ex - .9) * 1.5; }); return q; });
  const pg = new THREE.Group(); pg.add(M(paq, [mE2, mE2, mE, mE2, mE2, mE2]));
  // tapa plástica abierta; asoma un pañito
  const mTp = mt('panitos-tapa', () => fis({ color: 0xffffff, roughness: .3, clearcoat: .6 }));
  pg.add(M(ge('panitos-marco', () => { const s = forma(s => rrS(s, -.036, -.02, .072, .04, .012)); const h = new THREE.Path(); rrS(h, -.028, -.012, .056, .024, .008); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: .003, bevelEnabled: false }).rotateX(-Math.PI / 2); }), mTp, 0, H * .9, 0));
  pg.add(M(ge('panitos-hueco', () => new THREE.PlaneGeometry(.056, .024).rotateX(-Math.PI / 2)), negro(), 0, H * .9 + .0005, 0));
  const tapa = new THREE.Group(); tapa.position.set(0, H * .9 + .003, -.02); tapa.rotation.x = -1.9;
  tapa.add(M(ge('panitos-tapa', () => { const q = new THREE.ExtrudeGeometry(forma(s => rrS(s, -.036, 0, .072, .04, .012)), { depth: .004, bevelEnabled: true, bevelSize: .001, bevelThickness: .001, bevelSegments: 2 }); return q.rotateX(-Math.PI / 2).translate(0, 0, .04); }), mTp)); pg.add(tapa);
  const mW = mt('panito', () => fis({ map: lz('panito', 256, 256, (c, w, h) => { c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(190,200,205,.6)'; c.lineWidth = 2; for (let k = -w; k < w * 2; k += 18) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + h, h); c.stroke(); c.beginPath(); c.moveTo(k, h); c.lineTo(k + h, 0); c.stroke(); } mancha(c, w * .4, h * .6, 40, '#c8b89a', .35, 4); mancha(c, w * .7, h * .3, 24, '#a89a80', .3, 9); }, { rep: true }), roughness: .5, clearcoat: .5, clearcoatRoughness: .4, sheen: .5, side: THREE.DoubleSide }));
  pg.add(M(ge('panitos-asoma', () => arrugar(new THREE.SphereGeometry(.014, 16, 10).scale(1.4, 1, .7), .3, 4, 2)), mW, 0, H * .9 + .01, 0));
  pg.position.set(-.04, 0, -.03); pg.rotation.y = .25; g.add(pg);
  // pañitos usados: bultos blandos y planos
  const panito = (k) => ge('panito-' + k, () => { const q = new THREE.SphereGeometry(.035, 40, 24); arrugar(q, .3, 5, k * 3); arrugar(q, .08, 14, k * 7); q.scale(1.2, .32, 1); deformar(q, v => { if (v.y < 0) v.y *= .2; v.y += .004; }); return q; });
  [[.075, .055, .3], [.02, .075, 1.8], [.11, -.01, 2.6]].forEach(([x, z, ry], k) => { const o = M(panito(k), mW, x, 0, z); o.rotation.y = ry; o.scale.setScalar(1 - k * .12); g.add(o); });
  return g;
}

/* copitos de algodón usados, regados; algunos con la punta amarillenta */
function copitos() {
  const g = new THREE.Group(), r = azar(8);
  const algodon = lz('algodon', 64, 64, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); moteado(c, w, h, 80, ['#e6e6e6', '#ffffff'], 3, 2, [.4, .8]); });
  const punta = ge('copito-punta', () => arrugar(new THREE.SphereGeometry(.0042, 14, 10).scale(1, 1.7, 1), .12, 6, 3));
  const mLimpio = mt('copito-blanco', () => std({ map: algodon, roughness: 1 })), mUsado = mt('copito-usado', () => std({ map: algodon, color: 0xe6c98a, roughness: 1 }));
  const palos = [mt('copito-palo-b', () => fis({ color: 0xffffff, roughness: .35, clearcoat: .4 })), mt('copito-palo-a', () => fis({ color: 0x7ec8f0, roughness: .35, clearcoat: .4 })), mt('copito-palo-r', () => fis({ color: 0xf6a8c8, roughness: .35, clearcoat: .4 }))];
  for (let k = 0; k < 7; k++) {
    const c = new THREE.Group(), L = .066, dobla = k === 2 || k === 5;
    if (dobla) { c.add(M(ge('copito-palo-d', () => new THREE.TubeGeometry(curva([[0, -L / 2, 0], [0, -.004, 0], [.006, .012, 0], [.016, L / 2 - .004, 0]]), 16, .0016, 6)), palos[k % 3])); }
    else c.add(M(ge('copito-palo', () => new THREE.CylinderGeometry(.0016, .0016, L, 8)), palos[k % 3]));
    c.add(M(punta, k % 3 === 0 ? mUsado : mLimpio, 0, -L / 2 - .004, 0)); c.add(M(punta, k % 2 ? mUsado : mLimpio, dobla ? .016 : 0, L / 2 + .003, 0));
    c.rotation.set(0, 0, Math.PI / 2); const p = new THREE.Group(); p.add(c); p.position.set((r() - .5) * .07, .0045 + k * .0015, (r() - .5) * .07); p.rotation.y = r() * TAU; g.add(p);
  }
  return g;
}

/* recogedor verde con el montoncito del barrido: polvo gris, pelos, papelitos y migas */
function polvo() {
  const g = new THREE.Group();
  const mP = mt('recogedor', () => fis({ color: 0x3cbf5a, roughness: .4, clearcoat: .3, side: THREE.DoubleSide }));
  const F = .25, B = .21, P = .19;     // ancho adelante, ancho atrás, fondo
  const base = ge('recog-base', () => { const s = forma(s => { s.moveTo(-F / 2, 0); s.lineTo(F / 2, 0); s.lineTo(B / 2, P); s.lineTo(-B / 2, P); s.closePath(); }); return new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: false }).rotateX(-Math.PI / 2); });
  g.add(M(base, mP, 0, 0, P / 2));  // la forma va de adelante (y = 0) hacia atrás (y = P)
  // paredes: atrás alta, a los lados bajan hacia adelante
  const pared = M(ge('recog-atras', () => new THREE.BoxGeometry(B, .065, .004).translate(0, .0325, 0)), mP, 0, 0, -P / 2); pared.rotation.x = -.15; g.add(pared);
  const lado = ge('recog-lado', () => { const s = forma(s => { s.moveTo(0, 0); s.lineTo(P, 0); s.lineTo(P, .065); s.quadraticCurveTo(P * .4, .05, 0, .006); s.closePath(); }); return new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: false }); });
  for (const sx of [-1, 1]) { const o = M(lado, mP); const ang = Math.atan2((F - B) / 2, P); o.rotation.y = sx > 0 ? Math.PI / 2 - ang : Math.PI / 2 + ang; o.position.set(sx * F / 2 - (sx > 0 ? .004 : 0), 0, P / 2); g.add(o); }
  // labio de caucho adelante y mango
  g.add(M(ge('recog-labio', () => new THREE.BoxGeometry(F, .003, .014)), mt('recog-labio', () => std({ color: 0x1f2a22, roughness: .8 })), 0, .0015, P / 2 + .006));
  const mango = M(ge('recog-mango', () => new THREE.BoxGeometry(.036, .012, .13).translate(0, 0, -.065)), mP, 0, .062, -P / 2 - .006); mango.rotation.x = .35; g.add(mango);
  const ojal = M(ge('recog-ojal', () => new THREE.TorusGeometry(.007, .002, 6, 16).rotateX(Math.PI / 2)), mt('recog-ojal', () => std({ color: 0x1f6a32, roughness: .5 })), 0, .062 + Math.sin(.35) * .115 + .0065, -P / 2 - .006 - Math.cos(.35) * .115); g.add(ojal);
  // montoncito de polvo
  const pol = lz('polvo', 256, 256, (c, w, h) => { c.fillStyle = '#6e6a64'; c.fillRect(0, 0, w, h); moteado(c, w, h, 900, ['#4a4640', '#8a867e', '#5a4e40', '#9a9284'], 3, 4, [.3, .8]); moteado(c, w, h, 60, ['#3a3430'], 2, 9, [.6, .9]); });
  g.add(M(ge('polvo-monto', () => { const q = arrugar(new THREE.SphereGeometry(.075, 40, 14, 0, TAU, 0, Math.PI / 2).scale(1.15, .36, 1), .2, 5, 2); return q; }), mt('polvo', () => std({ map: pol, roughness: 1 })), .0, .004, .02));
  // pelusas, pelos, papelitos y migas
  const mPel = mt('pelusa', () => std({ color: 0xb4b0a8, roughness: 1 }));
  for (const [x, z, s] of [[-.05, .04, 1], [.06, .0, .8], [.02, .06, .6]]) { const o = M(ge('pelusa', () => arrugar(new THREE.IcosahedronGeometry(.009, 2), .5, 4, 3)), mPel, x, .012, z); o.scale.setScalar(s); g.add(o); }
  const mPelo = mt('pelo', () => std({ color: 0x3a2a1c, roughness: .6 })), r = azar(14);
  for (let k = 0; k < 7; k++) { const x0 = (r() - .5) * .1, z0 = .02 + (r() - .5) * .08; const pts = []; for (let j = 0; j < 6; j++) pts.push([x0 + Math.cos(j * 1.3 + k) * .018 + j * .006, .02 + Math.sin(j) * .004, z0 + Math.sin(j * 1.3 + k) * .018]); g.add(M(ge('pelo' + k, () => new THREE.TubeGeometry(curva(pts), 30, .00035, 3)), mPelo)); }
  const papel = [mt('papelito-b', () => std({ color: 0xfaf8f2, roughness: .9, side: THREE.DoubleSide })), mt('papelito-r', () => std({ color: 0xe33b2e, roughness: .5, side: THREE.DoubleSide })), mt('papelito-a', () => std({ color: 0xffd21f, roughness: .6, side: THREE.DoubleSide }))];
  for (let k = 0; k < 6; k++) { const o = M(ge('papelito', () => { const q = new THREE.PlaneGeometry(.016, .011, 3, 2); deformar(q, v => { v.z = (ruido3(v.x * 200, v.y * 200, 1) - .5) * .004; }); return q; }), papel[k % 3], (r() - .5) * .11, .014 + r() * .008, .02 + (r() - .5) * .08); o.rotation.set(-Math.PI / 2 + (r() - .5) * .8, 0, r() * TAU); g.add(o); }
  const miga = new THREE.InstancedMesh(ge('miga', () => new THREE.DodecahedronGeometry(.002, 0)), mt('miga', () => std({ color: 0xc8963c, roughness: .8 })), 24), o = new THREE.Object3D();
  for (let k = 0; k < 24; k++) { o.position.set((r() - .5) * .16, .006 + r() * .012, .02 + (r() - .5) * .12); o.rotation.set(r() * 3, r() * 3, 0); o.scale.setScalar(.6 + r()); o.updateMatrix(); miga.setMatrixAt(k, o.matrix); } g.add(miga);
  g.rotation.y = .5;
  return g;
}

/* cargador de celular dañado: el adaptador con las patas, el cable enredado y un tramo pelado con los alambres afuera */
function cargador() {
  const g = new THREE.Group();
  const mB = mt('carg-blanco', () => fis({ color: 0xf2f2ee, roughness: .35, clearcoat: .5 })), mMet = mt('carg-metal', () => std({ color: 0xd8dade, metalness: 1, roughness: .25 }));
  // adaptador acostado: cubo redondeado, patas planas hacia un lado
  const ad = new THREE.Group();
  ad.add(M(ge('carg-cubo', () => extruir(forma(s => rrS(s, -.0175, 0, .035, .035, .006)), .03, .003, 3)), mB));
  for (const x of [-.0065, .0065]) ad.add(M(ge('carg-pata', () => new THREE.BoxGeometry(.0018, .007, .017).translate(0, 0, .0085)), mMet, x, .0175, .018));
  ad.add(M(ge('carg-puerto', () => new THREE.PlaneGeometry(.013, .005)), negro(), 0, .0175, -.0181)); ad.children[ad.children.length - 1].rotation.y = Math.PI;
  const etq = lz('carg-etq', 128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(120,120,120,.8)'; for (let k = 0; k < 6; k++) c.fillRect(20, 24 + k * 14, 88 - k * 8, 5); texto(c, '5V ⎓ 2A', w / 2, h - 18, 18, 'rgba(110,110,110,.9)', { peso: 800 }); });
  const et = M(ge('carg-etq', () => new THREE.PlaneGeometry(.03, .03)), mt('carg-etq', () => std({ map: etq, transparent: true, depthWrite: false })), 0, .038, 0); et.rotation.x = -Math.PI / 2; ad.add(et);
  ad.position.set(-.05, 0, -.02); ad.rotation.y = .6; g.add(ad);
  // cable enredado
  const r = azar(23), pts = [[-.05 + Math.sin(.6) * -.02, .003, -.02 + Math.cos(.6) * -.02]];
  for (let k = 0; k < 28; k++) { const a = k * .9, rad = .025 + r() * .035; pts.push([.01 + Math.cos(a) * rad, .002 + (k % 5) * .0018, .01 + Math.sin(a) * rad * .8]); }
  pts.push([.07, .002, .045], [.095, .002, .05]);
  const cv = curva(pts), mC = mt('carg-cable', () => fis({ color: 0xebeae4, roughness: .45, clearcoat: .3 }));
  g.add(M(ge('carg-cable1', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cv.getSpacedPoints(400).slice(0, 371)), 500, .0018, 8)), mC));
  const fin = cv.getSpacedPoints(400).slice(379);
  g.add(M(ge('carg-cable2', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fin), 60, .0018, 8)), mC));
  // tramo pelado: alambres de colores y el blindaje de cobre
  const a = cv.getPointAt(370 / 400), b = cv.getPointAt(380 / 400);
  [[0xd62828, .0007], [0x111111, -.0007], [0xc87a38, 0]].forEach(([col, d], k) => { const m = new THREE.Vector3().lerpVectors(a, b, .5); m.y += .002 + k * .0008; m.x += d * 2; m.z += d;
    g.add(M(ge('carg-alambre' + k, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a.clone(), m, b.clone()]), 10, .0006, 5)), mt('carg-al' + col, () => std({ color: col, roughness: col === 0xc87a38 ? .3 : .6, metalness: col === 0xc87a38 ? 1 : 0 })))); });
  // conector USB-C al final del cable
  const tip = cv.getPointAt(1), tg = cv.getTangentAt(1);
  const con = new THREE.Group(); con.add(M(ge('carg-con', () => new THREE.BoxGeometry(.009, .006, .022).translate(0, 0, .011)), mB)); con.add(M(ge('carg-con-met', () => new THREE.BoxGeometry(.0085, .0028, .008).translate(0, 0, .026)), mMet));
  con.position.copy(tip); con.position.y = .003; con.lookAt(tip.clone().add(tg).setY(.003)); g.add(con);
  return g;
}

/* insecticida en aerosol: lata grande verde y amarilla, con la cucaracha tachada, franja de advertencia y tapa naranja */
function insecticida() {
  const g = new THREE.Group(), R = .033;
  g.add(M(ge('ins-cuerpo', () => torno([[0, .007], [.022, .002], [.03, 0], [.033, .005], [.033, .18], [.03, .188], [.02, .196], [.014, .198], [.014, .202], [0, .202]], 48)), mt('ins-metal', () => std({ color: 0xc9ccd0, metalness: 1, roughness: .28 }))));
  const tex = lz('ins', 512, 512, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b8a2f'); gr.addColorStop(.6, '#29b24a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd21f'; c.fillRect(0, h * .16, w, h * .5);
    for (const x0 of [0, w / 2]) { const cx = x0 + w / 4, cy = h * .4;
      texto(c, 'MATAPLAGAS', cx, h * .08, 44, '#fff', { borde: '#0b4a18', bw: 6, max: w / 2 - 20 });
      c.fillStyle = '#4a2a10'; c.beginPath(); c.ellipse(cx, cy, 36, 56, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(cx, cy - 62, 20, 16, 0, 0, TAU); c.fill();     // cucaracha
      c.strokeStyle = '#4a2a10'; c.lineWidth = 6; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(cx + s * 30, cy - 20 + k * 22); c.lineTo(cx + s * 62, cy - 34 + k * 30); c.lineTo(cx + s * 74, cy - 10 + k * 34); c.stroke(); }
      c.lineWidth = 4; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(cx + s * 8, cy - 74); c.quadraticCurveTo(cx + s * 40, cy - 120, cx + s * 70, cy - 110); c.stroke(); }
      c.strokeStyle = '#d7261e'; c.lineWidth = 16; c.beginPath(); c.arc(cx, cy - 10, 96, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(cx - 68, cy - 78); c.lineTo(cx + 68, cy + 58); c.stroke();
      // franja de advertencia
      c.save(); c.beginPath(); c.rect(x0, h * .7, w / 2, h * .16); c.clip(); c.fillStyle = '#ffd21f'; c.fillRect(x0, h * .7, w / 2, h * .16); c.fillStyle = '#111'; for (let k = -4; k < 10; k++) { c.beginPath(); c.moveTo(x0 + k * 40, h * .86); c.lineTo(x0 + k * 40 + 20, h * .86); c.lineTo(x0 + k * 40 + 60, h * .7); c.lineTo(x0 + k * 40 + 40, h * .7); c.fill(); } c.restore();
      rr(c, x0 + 26, h * .735, w / 2 - 52, h * .09, 8); c.fillStyle = '#fff'; c.fill(); texto(c, '¡PELIGRO! TÓXICO', cx, h * .78, 30, '#d7261e', { max: w / 2 - 70 });
      c.save(); c.translate(cx, h * .93); c.rotate(Math.PI / 4); c.fillStyle = '#fff'; c.fillRect(-20, -20, 40, 40); c.strokeStyle = '#d7261e'; c.lineWidth = 5; c.strokeRect(-20, -20, 40, 40); c.restore(); texto(c, '!', cx, h * .93, 30, '#111');
    }
  });
  g.add(M(banda(.0332, .17, 48), mt('ins', () => std({ map: tex, metalness: .35, roughness: .35 })), 0, .093, 0));
  // tapa naranja con el botón y la boquilla
  const mT = mt('ins-tapa', () => fis({ color: 0xff6a10, roughness: .35, clearcoat: .5 }));
  g.add(M(ge('ins-tapa', () => torno([[.0285, .19], [.0285, .214], [.026, .222], [0, .223]], 40)), mT));
  g.add(M(ge('ins-boton', () => new THREE.BoxGeometry(.018, .008, .022)), mt('ins-boton', () => fis({ color: 0xf2f2ee, roughness: .4 })), 0, .227, .002));
  g.add(M(ge('ins-boquilla', () => new THREE.CylinderGeometry(.0025, .0025, .01, 10).rotateX(Math.PI / 2)), mt('negro-vidrio', () => std({ color: 0x151515, roughness: .3 })), 0, .227, .017));
  g.rotation.y = -.3;
  return g;
}

/* galón metálico de pintura sin tapa: asa de alambre, etiqueta, pintura turquesa seca adentro y chorreada por fuera */
function pintura() {
  const g = new THREE.Group(), R = .084, H = .19;
  const tex = lz('pintura', 1024, 256, (c, w, h) => {
    c.fillStyle = '#f6f6f2'; c.fillRect(0, 0, w, h);
    for (const x0 of [0, w / 2]) {
      c.fillStyle = '#1aa3a8'; c.beginPath(); c.moveTo(x0 + 20, h * .55); for (let x = 20; x < w / 2 - 20; x += 10) c.lineTo(x0 + x, h * .5 + Math.sin(x * .05) * 6 - 40); for (let x = w / 2 - 20; x > 20; x -= 10) c.lineTo(x0 + x, h * .7 + Math.sin(x * .07) * 8); c.fill();
      texto(c, 'COLORAMA', x0 + w / 4, h * .2, 64, '#1d3d6a', { max: w / 2 - 60 }); texto(c, 'Vinilo tipo 1', x0 + w / 4, h * .55, 46, '#fff', { max: w / 2 - 80 });
      rr(c, x0 + w / 4 - 90, h * .76, 180, 48, 10); c.fillStyle = '#d7261e'; c.fill(); texto(c, '1 GALÓN', x0 + w / 4, h * .76 + 24, 32, '#fff');
    }
  });
  g.add(M(ge('pintura-lado', () => banda(R, H - .01, 56).translate(0, H / 2, 0)), mt('pintura', () => std({ map: tex, metalness: .3, roughness: .4 }))));
  for (const y of [.004, H - .004]) g.add(M(ge('pintura-aro', () => new THREE.TorusGeometry(R, .004, 8, 56).rotateX(Math.PI / 2)), aluminio(), 0, y, 0));
  g.add(M(ge('pintura-garganta', () => banda(R - .008, .012, 48).translate(0, H - .002, 0)), mt('pintura-gar', () => std({ color: 0xc0c4c8, metalness: 1, roughness: .3, side: THREE.DoubleSide }))));
  g.add(M(ge('pintura-pared', () => banda(R - .008, H - .02, 48).translate(0, H / 2 + .004, 0)), mt('pintura-pared', () => std({ color: 0xb8bcc0, metalness: .9, roughness: .35, side: THREE.BackSide }))));
  // pintura seca en el fondo y untada en las paredes por dentro
  const mPi = mt('pintura-color', () => fis({ color: 0x1aa3a8, roughness: .25, clearcoat: .6 }));
  g.add(M(ge('pintura-fondo', () => arrugar(new THREE.CylinderGeometry(R - .009, R - .009, .02, 40), .04, 4, 2)), mPi, 0, .03, 0));
  const unte = lz('pintura-unte', 512, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#1aa3a8'; c.fillRect(0, 0, w, 14); const r = azar(4); for (let k = 0; k < 26; k++) { const x = r() * w, a = 6 + r() * 14, l = 20 + r() * 90; rr(c, x, 0, a, l, a / 2); c.fill(); } c.fillRect(0, h - 30, w, 30); });
  const pu = M(ge('pintura-unte', () => banda(R - .0088, H - .03, 48).translate(0, H / 2 + .008, 0)), mt('pintura-unte', () => std({ map: unte, transparent: true, roughness: .25, side: THREE.BackSide, depthWrite: false }))); pu.castShadow = false; g.add(pu);
  // chorreones por fuera: un borde grueso sobre el canto y gotas que bajan
  g.add(M(ge('pintura-borde', () => arrugar(new THREE.TorusGeometry(R - .003, .005, 8, 56, 2.4).rotateX(Math.PI / 2), .1, 6, 3)), mPi, 0, H, 0));
  const r = azar(7); for (let k = 0; k < 7; k++) { const a = .15 + k * .33, l = .03 + r() * .08; const o = M(ge('pintura-chorro' + k, () => new THREE.CapsuleGeometry(.0032 + r() * .002, l, 4, 8)), mPi, Math.cos(a) * (R + .0025), H - l / 2 - .004, Math.sin(a) * (R + .0025)); g.add(o); }
  // asa de alambre caída hacia atrás, con agarradera plástica, y sus orejas
  const asa = new THREE.Group(); asa.position.y = H - .03; asa.rotation.x = -1.15;
  asa.add(M(ge('pintura-asa', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(new THREE.EllipseCurve(0, 0, R + .006, .11, 0, Math.PI, false).getPoints(40).map(p => new THREE.Vector3(p.x, p.y, 0))), 60, .0018, 6)), aluminio()));
  asa.add(M(ge('pintura-agarre', () => new THREE.CylinderGeometry(.007, .007, .06, 14).rotateZ(Math.PI / 2)), mt('pintura-agarre', () => std({ color: 0x222222, roughness: .6 })), 0, .11, 0));
  g.add(asa);
  for (const s of [-1, 1]) g.add(M(ge('pintura-oreja', () => new THREE.BoxGeometry(.006, .02, .016)), aluminio(), s * (R + .003), H - .03, 0));
  // tapa apoyada contra el galón, con la cara de abajo pintada
  const tp = new THREE.Group(); tp.position.set(R + .07, .02, .04); tp.rotation.set(Math.PI, 0, .2);
  tp.add(M(ge('pintura-tapa', () => new THREE.CylinderGeometry(R - .004, R - .004, .006, 48)), [aluminio(), aluminio(), mPi]));
  g.add(tp);
  g.rotation.y = .3;
  return g;
}

/* bombillo LED: rosca E27, cuello blanco y domo opalino */
function bombilloled() {
  const g = new THREE.Group();
  roscaE27(g);
  g.add(M(ge('led-cuello', () => torno([[.0134, .028], [.016, .033], [.02, .045], [.0235, .055], [.025, .0595], [0, .06]], 40)), mt('led-cuello', () => fis({ color: 0xf4f4f0, roughness: .35, clearcoat: .3 }))));
  const domo = []; for (let k = 0; k <= 24; k++) { const a = -1.0 + k / 24 * (Math.PI / 2 + 1.0); domo.push([Math.max(0, Math.cos(a) * .03), .086 + Math.sin(a) * .03]); } domo.unshift([.0245, .058]);
  g.add(M(ge('led-domo', () => torno(domo, 48)), mt('led-domo', () => fis({ color: 0xfbfbf8, roughness: .3, clearcoat: .7, clearcoatRoughness: .2, sheen: .4, emissive: 0xffffff, emissiveIntensity: .05 }))));
  g.add(M(ge('led-junta', () => new THREE.TorusGeometry(.0247, .0011, 6, 40).rotateX(Math.PI / 2)), mt('led-junta', () => std({ color: 0xc8ccd0, metalness: .8, roughness: .3 })), 0, .0595, 0));
  const etq = lz('led-etq', 512, 64, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); for (const x0 of [0, w / 2]) { texto(c, 'LED 9W', x0 + w / 4, h / 2, 40, '#1d6fd8', { max: w / 2 - 20 }); } });
  g.add(M(ge('led-etq', () => new THREE.CylinderGeometry(.0222, .0186, .01, 40, 1, true)), mt('led-etq', () => std({ map: etq, roughness: .4 })), 0, .046, 0));
  g.rotation.z = .06;
  return g;
}

export const MODELOS = {
  detergente, bolsaplastica, granos, crema, tapas, vinipel, cajadomicilio, plegadiza, periodico, cuaderno, factura,
  frascocafe, botellalicor, atun, aluminio: papelaluminio, aerosol, icopor, icoporbloque, leche, cascaras, citricos, huesos,
  medias, zapatos, trapo, panitos, copitos, polvo, cargador, insecticida, pintura, bombilloled,
};

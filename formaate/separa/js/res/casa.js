/* Residuos de la casa para SepaR³a, modelados por código (sin imágenes ni modelos descargados).
   MODELOS = { id: (K) => THREE.Group }. Escala real en metros; origen en el centro de la base (el objeto se apoya en y = 0).
   El juego los muestra a 1,6 veces su tamaño real y desde lejos: por eso los colores son francos, las etiquetas grandes
   y la silueta de cada uno se reconoce sin leer nada. Materiales PBR (estándar y físico) y etiquetas dibujadas en canvas.
   Ver el contrato en js/residuos3d.js. */
import * as THREE from 'three';

/* ---------- utilidades ---------- */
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
function mancha(g, x, y, R, color, alfa, semilla) {     // mancha de borde irregular, con el centro más claro (grasa, salsa)
  const r = azar(semilla); g.save(); g.globalAlpha = alfa; g.fillStyle = color; g.beginPath();
  const n = 18; for (let k = 0; k <= n; k++) { const a = k / n * TAU, rad = R * (.7 + r() * .45); const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad * .85; k ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.fill(); g.globalAlpha = alfa * .6; g.lineWidth = R * .08; g.strokeStyle = color; g.stroke(); g.restore();
}
/* deforma una geometría con ruido (arrugas); con plano = true la base queda plana en y = 0 */
function arrugar(geo, amp, frec, semilla = 1) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize();
    const d = (ruido3(n.x * frec + semilla, n.y * frec, n.z * frec) - .5) * 1.4 + (ruido3(n.x * frec * 2.7, n.y * frec * 2.7 + semilla, n.z * frec * 2.7) - .5) * .6;
    v.multiplyScalar(1 + d * amp); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals(); return geo;
}
/* cilindro abierto (para etiquetas que envuelven) con u alrededor y v a lo alto */
const banda = (r, h, seg = 48, arco = TAU, desde = 0) => new THREE.CylinderGeometry(r, r, h, seg, 1, true, desde, arco);

/* grupos que el juego maneja: líquido (se oculta al «Vaciar») y sucio (se oculta al «Lavar»). El envase queda limpio debajo. */
function capa(g, tipo) { const c = new THREE.Group(); c.name = tipo; g.userData[tipo] = c; g.add(c); return c; }

/* materiales base */
// el reflejo del cuarto en el vidrio se baja: si no, vela lo que hay adentro (restos, cunchos)
const vidrio = (color = 0xeaf6f2, op = .3) => fis({ color, transparent: true, opacity: op, roughness: .08, clearcoat: .3, clearcoatRoughness: .1, depthWrite: false, envMapIntensity: .55 });   // una sola cara: dos capas de vidrio se ven lechosas
const aluminio = () => mt('aluminio', () => std({ color: 0xd3d7dc, metalness: 1, roughness: .28 }));

/* ======================================================================================= */
/* botella PET de 600 ml, vacía, con tapa azul y etiqueta de agua */
function pet() {
  const g = new THREE.Group();
  const perfil = [[0, .004], [.012, .001], [.02, 0], [.027, .003], [.031, .008], [.0325, .016], [.0325, .052]];
  for (let k = 0; k <= 6; k++) perfil.push([k % 2 ? .0305 : .0325, .056 + k * .006]);     // anillos de agarre
  perfil.push([.0325, .094], [.0328, .148], [.031, .16], [.026, .172], [.019, .183], [.0135, .19], [.0135, .195], [.0175, .1965], [.0175, .199], [.0135, .2], [.0135, .207]);
  const cuerpo = ge('pet', () => torno(perfil, 48));
  const m = mt('pet', () => fis({ color: 0xe4f2f8, transparent: true, opacity: .24, roughness: .06, clearcoat: .35, clearcoatRoughness: .08, depthWrite: false, envMapIntensity: .65 }));
  const b = M(cuerpo, m); b.renderOrder = 2; g.add(b);
  // etiqueta azul que envuelve
  const etq = lz('pet-etq', 512, 160, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0d5fae'); gr.addColorStop(1, '#1b8fe0'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, h * .72); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * .72 + Math.sin(x / w * TAU * 3) * 9); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    c.fillStyle = '#7fd0ff'; c.beginPath(); c.moveTo(0, h * .8); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * .8 + Math.sin(x / w * TAU * 3 + 1.3) * 7); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    for (const x0 of [0, w / 2]) { texto(c, 'Manantial', x0 + w / 4, h * .36, 50, '#fff', { max: w / 2 - 20 }); texto(c, 'AGUA · 600 ml', x0 + w / 4, h * .9, 20, '#0d5fae', { peso: 800 }); }
  });
  g.add(M(banda(.0333, .052), mt('pet-etq', () => std({ map: etq, roughness: .35, side: THREE.DoubleSide })), 0, .121, 0));
  // tapa azul con estrías
  const tapa = ge('pet-tapa', () => { const t = new THREE.CylinderGeometry(.0155, .0158, .016, 40, 1); const p = t.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r > .015) { const a = Math.atan2(z, x), f = 1 + (Math.round(a / TAU * 40) % 2 ? .0 : .03); p.setX(i, x * f); p.setZ(i, z * f); } }
    t.computeVertexNormals(); return t; });
  g.add(M(tapa, mt('tapa-azul', () => fis({ color: 0x1565c0, roughness: .35, clearcoat: .4 })), 0, .215, 0));
  g.add(M(ge('pet-anillo', () => new THREE.TorusGeometry(.0148, .0013, 6, 32).rotateX(Math.PI / 2)), mt('tapa-azul2', () => fis({ color: 0x1e74d0, roughness: .4 })), 0, .2055, 0));
  // un cuncho de gaseosa en el fondo (se vacía)
  const liq = capa(g, 'liquido');
  const cuncho = M(ge('pet-cuncho', () => torno([[0, .006], [.012, .004], [.02, .0035], [.027, .006], [.0305, .01], [.0313, .017], [.0313, .03], [0, .03]], 40)), mt('gaseosa', () => std({ color: 0x7a2c0a, transparent: true, opacity: .95, roughness: .3, envMapIntensity: .25, emissive: 0x6a2204, emissiveIntensity: .55 })));
  cuncho.renderOrder = 1; cuncho.castShadow = false; liq.add(cuncho);
  const burb = new THREE.InstancedMesh(ge('burbuja', () => new THREE.SphereGeometry(.0009, 6, 4)), mt('burbuja', () => std({ color: 0xffe8c8, roughness: .2, transparent: true, opacity: .7 })), 14), o = new THREE.Object3D(), r = azar(5);
  for (let k = 0; k < 14; k++) { const a = r() * TAU, d = r() * .028; o.position.set(Math.cos(a) * d, .0305, Math.sin(a) * d); o.updateMatrix(); burb.setMatrixAt(k, o.matrix); }
  burb.renderOrder = 1; liq.add(burb);
  return g;
}

/* lata de gaseosa de 355 ml */
function lata() {
  const g = new THREE.Group();
  const abajo = ge('lata-abajo', () => torno([[0, .006], [.022, .004], [.025, .0005], [.028, 0], [.0315, .004], [.033, .012]], 48));
  const arriba = ge('lata-arriba', () => torno([[.033, .1], [.0315, .107], [.0275, .1155], [.0268, .1185], [.0272, .1215], [.0262, .1225], [.0252, .1195], [.025, .118], [0, .1178]], 48));
  g.add(M(abajo, aluminio())); g.add(M(arriba, aluminio()));
  const tex = lz('lata', 512, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#c4161c'); gr.addColorStop(.5, '#e2231a'); gr.addColorStop(1, '#c4161c'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#fff'; c.lineWidth = 16; c.beginPath(); c.moveTo(0, h * .72); c.bezierCurveTo(w * .25, h * .5, w * .4, h * .95, w * .7, h * .7); c.bezierCurveTo(w * .85, h * .58, w * .95, h * .68, w, h * .72); c.stroke();
    c.lineWidth = 5; c.strokeStyle = '#ffd6d6'; c.beginPath(); c.moveTo(0, h * .8); c.bezierCurveTo(w * .25, h * .58, w * .4, h * 1.03, w * .7, h * .78); c.bezierCurveTo(w * .85, h * .66, w * .95, h * .76, w, h * .8); c.stroke();
    for (const x0 of [w * .25, w * .75]) texto(c, 'COLA', x0, h * .38, 92, '#fff', { max: w * .44 });
    c.fillStyle = '#e8e8e8'; c.fillRect(0, 0, w, 10); c.fillRect(0, h - 10, w, 10);
    texto(c, '355 ml', w * .5, h * .92, 22, '#fff', { peso: 700 }); texto(c, '355 ml', 0, h * .92, 22, '#fff', { peso: 700 });
  });
  g.add(M(banda(.033, .088, 48), mt('lata-cuerpo', () => std({ map: tex, metalness: .55, roughness: .26 })), 0, .056, 0));
  // anillo para abrir, ya abierto (asoma la boca oscura)
  g.add(M(ge('lata-boca', () => new THREE.CircleGeometry(.0075, 20).rotateX(-Math.PI / 2).scale(1, 1, .6)), mt('negro-boca', () => std({ color: 0x111111, roughness: .8 })), 0, .1182, .012));
  const anillo = M(ge('lata-anillo', () => new THREE.TorusGeometry(.0065, .0016, 6, 20).rotateX(Math.PI / 2).scale(1, 1, 1.5)), aluminio(), 0, .1195, -.006); anillo.rotation.x = -.25; g.add(anillo);
  g.add(M(ge('lata-remache', () => new THREE.CylinderGeometry(.0025, .0025, .002, 12)), aluminio(), 0, .1192, .002));
  // cuncho: la gaseosa que asoma por la boca y unas gotas sobre la tapa (se vacía)
  const liq = capa(g, 'liquido'), mG = mt('gaseosa-op', () => fis({ color: 0x4a1c06, roughness: .05, clearcoat: 1, emissive: 0x2a0e00, emissiveIntensity: .3 }));
  liq.add(M(ge('lata-liq', () => new THREE.CircleGeometry(.0072, 20).rotateX(-Math.PI / 2).scale(1, 1, .58)), mG, 0, .1185, .012));
  const gota = ge('lata-gota', () => new THREE.SphereGeometry(.0028, 10, 6, 0, TAU, 0, Math.PI / 2).scale(1, .35, 1));
  [[.008, .02, 1], [-.01, .013, .8], [.014, .006, .6], [-.004, .021, .7]].forEach(([x, z, e]) => { const o = M(gota, mG, x, .1182, z); o.scale.setScalar(e); liq.add(o); });
  return g;
}

/* caja de jugo Tetra Pak de 1 litro, con tapa rosca */
function jugo() {
  const g = new THREE.Group(), W = .074, D = .06, H = .18;
  const frente = lz('jugo-frente', 256, 640, (c, w, h) => {
    c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h);
    const gr = c.createLinearGradient(0, h * .3, 0, h); gr.addColorStop(0, '#ff9f1c'); gr.addColorStop(1, '#f26b0f'); c.fillStyle = gr; c.fillRect(0, h * .3, w, h * .7);
    c.fillStyle = '#2f8f2f'; c.fillRect(0, h * .26, w, h * .05);
    texto(c, 'Huerta', w / 2, h * .1, 58, '#2f7d2b', { max: w - 20 }); texto(c, 'del valle', w / 2, h * .19, 28, '#2f7d2b', { peso: 700 });
    // media naranja
    const cx = w / 2, cy = h * .52, R = 82; c.beginPath(); c.arc(cx, cy, R + 8, 0, TAU); c.fillStyle = '#fff3d6'; c.fill(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fillStyle = '#ffb31a'; c.fill();
    c.strokeStyle = '#fff3d6'; c.lineWidth = 6; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.stroke(); }
    c.beginPath(); c.arc(cx, cy, 12, 0, TAU); c.fillStyle = '#fff3d6'; c.fill();
    c.fillStyle = '#2f8f2f'; c.beginPath(); c.ellipse(cx + 62, cy - 78, 30, 13, -.6, 0, TAU); c.fill();
    texto(c, 'JUGO DE', w / 2, h * .75, 40, '#fff', { max: w - 24 }); texto(c, 'NARANJA', w / 2, h * .83, 46, '#fff', { max: w - 16 });
    texto(c, '1 L', w / 2, h * .935, 40, '#fff8e6');
  });
  const lado = lz('jugo-lado', 256, 640, (c, w, h) => {
    c.fillStyle = '#ff9f1c'; c.fillRect(0, 0, w, h); c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h * .3); c.fillStyle = '#2f8f2f'; c.fillRect(0, h * .26, w, h * .05);
    rr(c, 22, h * .36, w - 44, h * .4, 14); c.fillStyle = '#fffaf0'; c.fill();
    texto(c, 'Información', w / 2, h * .4, 24, '#333', { peso: 800 }); texto(c, 'nutricional', w / 2, h * .44, 24, '#333', { peso: 800 });
    c.fillStyle = '#999'; for (let k = 0; k < 8; k++) c.fillRect(36, h * (.49 + k * .032), (w - 72) * (.5 + (k * 37 % 50) / 100), 7);
    texto(c, 'Tetra Pak', w / 2, h * .1, 30, '#1d5ea8', { peso: 800 }); texto(c, '♻ Recicla', w / 2, h * .86, 30, '#fff', { peso: 800 });
  });
  const tope = lz('jugo-tope', 128, 128, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb31a'; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14); });
  const mF = mt('jugo-f', () => std({ map: frente, roughness: .45 })), mL = mt('jugo-l', () => std({ map: lado, roughness: .45 })), mT = mt('jugo-t', () => std({ map: tope, roughness: .5 }));
  const caja = M(ge('jugo-caja', () => new THREE.BoxGeometry(W, H, D)), [mL, mL, mT, mT, mF, mF], 0, H / 2, 0); g.add(caja);
  // aleta de sello arriba y orejas dobladas a los lados
  g.add(M(ge('jugo-sello', () => new THREE.BoxGeometry(W, .007, .0025)), mT, 0, H + .0035, 0));
  const oreja = ge('jugo-oreja', () => { const s = new THREE.Shape(); s.moveTo(-D / 2, 0); s.lineTo(D / 2, 0); s.lineTo(0, -.026); s.closePath(); return new THREE.ShapeGeometry(s); });
  for (const sx of [-1, 1]) { const o = M(oreja, mt('jugo-oreja', () => std({ color: 0xfff5e0, roughness: .5, side: THREE.DoubleSide }))); o.rotation.y = sx * Math.PI / 2; o.position.set(sx * (W / 2 + .0008), H - .002, 0); g.add(o); }
  // tapa rosca verde
  g.add(M(ge('jugo-base-tapa', () => new THREE.CylinderGeometry(.015, .016, .003, 28)), mt('blanco-plast', () => fis({ color: 0xf2f2ee, roughness: .4 })), .012, H + .0015, .008));
  // pico abierto (la tapa quedó al lado, acostada): por la boca se ve el jugo que quedó
  g.add(M(ge('jugo-pico', () => new THREE.CylinderGeometry(.0105, .0105, .008, 28, 1, true)), mt('blanco-plast', () => fis({ color: 0xf2f2ee, roughness: .4 })), .012, H + .006, .008));
  g.add(M(ge('jugo-hueco', () => new THREE.CircleGeometry(.0102, 24).rotateX(-Math.PI / 2)), mt('negro-boca', () => std({ color: 0x111111, roughness: .8 })), .012, H + .0035, .008));
  const tp = M(ge('jugo-tapa', () => new THREE.CylinderGeometry(.0115, .012, .012, 28)), mt('tapa-verde', () => fis({ color: 0x2f9b3a, roughness: .35, clearcoat: .4 })), .058, .0115, .03); tp.rotation.z = Math.PI / 2; tp.rotation.y = .4; g.add(tp);
  // cuncho: jugo en la boca y un hilo que escurrió por el frente (se vacía)
  const liq = capa(g, 'liquido'), mJ = mt('jugo-liq', () => fis({ color: 0xf08a0c, roughness: .08, clearcoat: 1, emissive: 0x7a3000, emissiveIntensity: .25 }));
  liq.add(M(ge('jugo-sup', () => new THREE.CircleGeometry(.0101, 24).rotateX(-Math.PI / 2)), mJ, .012, H + .0075, .008));
  liq.add(M(ge('jugo-gota', () => new THREE.CapsuleGeometry(.0016, .03, 4, 8)), mJ, .02, H - .016, D / 2 + .0008));
  liq.add(M(ge('jugo-charco', () => new THREE.CircleGeometry(.012, 20).rotateX(-Math.PI / 2).scale(1.4, 1, 1)), mJ, .022, .0006, D / 2 + .008));
  return g;
}

/* frasco de vidrio de mermelada, destapado (la tapa de cuadros al lado), con restos de mermelada adentro */
function frasco() {
  const g = new THREE.Group();
  const perfil = [[0, .003], [.026, .0], [.032, .002], [.0355, .008], [.036, .02], [.036, .066], [.034, .073], [.0295, .077], [.0295, .085]];
  const b = M(ge('frasco', () => torno(perfil, 48)), mt('vidrio-frasco', () => vidrio(0xd5ece4, .28))); b.renderOrder = 2; g.add(b);
  g.add(M(ge('frasco-fondo', () => new THREE.CylinderGeometry(.031, .029, .006, 40)), mt('vidrio-fondo', () => vidrio(0xcfe8de, .55)), 0, .004, 0));
  // la luz en el borde del vidrio: un anillo claro arriba y abajo (se lee mejor a lo lejos)
  g.add(M(ge('frasco-borde', () => new THREE.TorusGeometry(.0355, .0018, 6, 40).rotateX(Math.PI / 2)), mt('vidrio-borde', () => vidrio(0xffffff, .5)), 0, .009, 0));
  const etq = lz('frasco-etq', 512, 160, (c, w, h) => {
    c.fillStyle = '#fbf3df'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7a2a5a'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20);
    texto(c, 'Mermelada', w / 2, h * .36, 50, '#6b1f4f', { max: w - 140 }); texto(c, 'de mora', w / 2, h * .7, 38, '#6b1f4f', { peso: 800 });
    for (const [x, y] of [[50, 60], [70, 95], [42, 108], [w - 50, 60], [w - 70, 95], [w - 42, 108]]) { c.beginPath(); c.arc(x, y, 15, 0, TAU); c.fillStyle = '#4a1240'; c.fill(); c.beginPath(); c.arc(x - 4, y - 4, 4, 0, TAU); c.fillStyle = '#b65a9a'; c.fill(); }
  });
  g.add(M(banda(.0363, .038, 40, 2.6, -.5), mt('frasco-etq', () => std({ map: etq, roughness: .7, side: THREE.DoubleSide })), 0, .042, 0));
  // tapa metálica con estrías y la cara de arriba pintada a cuadros rojos
  const tapa = ge('frasco-tapa', () => { const pts = []; for (let k = 0; k <= 8; k++) pts.push([.0325 + (k % 2 ? .0006 : 0), .077 + k * .0021]); pts.push([.0325, .094], [.031, .0955], [0, .0957]); return torno(pts, 48); });
  const T = new THREE.Group(); T.add(M(tapa, mt('tapa-dorada', () => std({ color: 0xd9a63a, metalness: 1, roughness: .32 }))));
  const cuadros = lz('cuadros', 128, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(200,30,40,.85)'; for (let i = 0; i < 8; i++) { c.fillRect(i * 16, 0, 8, h); c.fillRect(0, i * 16, w, 8); } c.fillStyle = 'rgba(160,10,25,.5)'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) c.fillRect(i * 16, j * 16, 8, 8); });
  T.add(M(ge('frasco-tapa-top', () => new THREE.CircleGeometry(.0305, 40).rotateX(-Math.PI / 2)), mt('tapa-cuadros', () => std({ map: cuadros, roughness: .6 })), 0, .0959, 0));
  T.position.set(.062, -.077, .028); g.add(T);      // la tapa quedó al lado, sobre el piso
  // restos de mermelada: una capa en el fondo y chorreones en la pared (se lavan)
  const sucio = capa(g, 'sucio'), mMer = mt('mermelada', () => std({ color: 0x6a1048, roughness: .3, envMapIntensity: .3, emissive: 0x3a0024, emissiveIntensity: .3 }));
  sucio.add(M(ge('mer-fondo', () => arrugar(new THREE.SphereGeometry(.031, 24, 6, 0, TAU, 0, Math.PI / 2).scale(1, .4, 1), .12, 3, 6)), mMer, 0, .006, 0));
  const pared = lz('mer-pared', 256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); const r = azar(12); c.fillStyle = 'rgba(110,16,72,.95)';
    for (let k = 0; k < 9; k++) { const x = r() * w, l = 20 + r() * 80, a = 8 + r() * 14; rr(c, x, h - l, a, l, a / 2); c.fill(); } c.fillRect(0, h - 14, w, 14); });
  const mP = mt('mer-pared', () => std({ map: pared, transparent: true, roughness: .3, envMapIntensity: .3, depthWrite: false, side: THREE.DoubleSide }));
  const pp = M(ge('mer-pared', () => banda(.0345, .05, 40).translate(0, .031, 0)), mP); pp.renderOrder = 1; pp.castShadow = false; sucio.add(pp);
  return g;
}

/* caja de cereal, abierta arriba */
function carton() {
  const g = new THREE.Group(), W = .19, H = .27, D = .065;
  const frente = lz('cereal-frente', 512, 728, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffd23a'); gr.addColorStop(1, '#ff9a1a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.25)'; for (let k = 0; k < 14; k++) { c.save(); c.translate(w / 2, h * .62); c.rotate(k / 14 * TAU); c.beginPath(); c.moveTo(0, 0); c.lineTo(-40, -h); c.lineTo(40, -h); c.fill(); c.restore(); }
    rr(c, 30, 34, w - 60, 150, 30); c.fillStyle = '#d7261e'; c.fill();
    texto(c, 'Maizitos', w / 2, 112, 110, '#fff', { borde: '#8a1410', bw: 10, max: w - 90 });
    texto(c, 'HOJUELAS DE MAÍZ', w / 2, 222, 40, '#7a3b00', { peso: 900, max: w - 50 });
    // tazón con hojuelas
    const cx = w / 2, cy = h * .64;
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(cx, cy, 190, 46, 0, 0, TAU); c.fill();
    c.fillStyle = '#2b78c5'; c.beginPath(); c.moveTo(cx - 190, cy); c.bezierCurveTo(cx - 180, cy + 190, cx + 180, cy + 190, cx + 190, cy); c.ellipse(cx, cy, 190, 46, 0, 0, Math.PI); c.fill();
    c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(cx - 110, cy + 60, 22, 60, -.3, 0, TAU); c.fill();
    const r = azar(5); for (let k = 0; k < 60; k++) { const a = r() * TAU, d = Math.sqrt(r()); const x = cx + Math.cos(a) * d * 170, y = cy - 20 + Math.sin(a) * d * 46 - r() * 50;
      c.fillStyle = ['#e7a72c', '#f3c04a', '#d58d1c'][k % 3]; c.beginPath(); c.ellipse(x, y, 20 + r() * 10, 13 + r() * 6, r() * 3, 0, TAU); c.fill(); c.strokeStyle = 'rgba(140,70,0,.5)'; c.lineWidth = 2; c.stroke(); }
    c.fillStyle = '#1aa04a'; rr(c, w - 170, h - 96, 140, 64, 16); c.fill(); texto(c, '500 g', w - 100, h - 64, 40, '#fff');
  });
  const atras = lz('cereal-atras', 512, 728, (c, w, h) => {
    c.fillStyle = '#ffc93a'; c.fillRect(0, 0, w, h); rr(c, 40, 60, w - 80, h - 120, 30); c.fillStyle = '#fff'; c.fill();
    texto(c, '¡Laberinto!', w / 2, 120, 64, '#d7261e');
    c.strokeStyle = '#2b78c5'; c.lineWidth = 14; const r = azar(9); for (let k = 0; k < 14; k++) { c.beginPath(); const x = 80 + r() * 340, y = 180 + r() * 440; c.moveTo(x, y); c.lineTo(x + (r() < .5 ? 120 : 0), y + (r() < .5 ? 0 : 120)); c.stroke(); }
  });
  const lado = lz('cereal-lado', 160, 728, (c, w, h) => { c.fillStyle = '#ffb32a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(14, 240, w - 28, 380); c.fillStyle = '#aaa'; for (let k = 0; k < 12; k++) c.fillRect(26, 270 + k * 28, (w - 52) * (.4 + (k * 31 % 60) / 100), 8);
    c.save(); c.translate(w / 2, 130); c.rotate(-Math.PI / 2); texto(c, 'Maizitos', 0, 0, 56, '#d7261e', { borde: '#fff', bw: 6 }); c.restore(); });
  const dentro = mt('carton-gris', () => std({ color: 0x9c8e78, roughness: .85 }));
  const mF = mt('cereal-f', () => std({ map: frente, roughness: .5 })), mA = mt('cereal-a', () => std({ map: atras, roughness: .5 })), mL = mt('cereal-l', () => std({ map: lado, roughness: .5 }));
  g.add(M(ge('cereal-caja', () => new THREE.BoxGeometry(W, H, D)), [mL, mL, dentro, dentro, mF, mA], 0, H / 2, 0));
  // boca abierta: la bolsa interior asoma y las aletas se abren
  g.add(M(ge('cereal-bolsa', () => arrugar(new THREE.SphereGeometry(.05, 20, 10, 0, TAU, 0, Math.PI / 2).scale(1.75, .45, .55), .12, 2.2, 3)), mt('bolsa-cereal', () => fis({ color: 0xe9eef0, roughness: .3, clearcoat: .8, transparent: true, opacity: .9 })), 0, H - .004, 0));
  const aleta = (w, d) => new THREE.PlaneGeometry(w, d).translate(0, d / 2, 0);
  const mAleta = mt('cereal-aleta', () => std({ color: 0xffb32a, roughness: .5, side: THREE.DoubleSide }));
  const af = M(ge('aleta-larga', () => aleta(W, D * .9)), mAleta, 0, H, D / 2); af.rotation.x = .55; g.add(af);
  const ab = M(ge('aleta-larga', () => aleta(W, D * .9)), mAleta, 0, H, -D / 2); ab.rotation.x = -.35; g.add(ab);
  for (const s of [-1, 1]) { const a = M(ge('aleta-corta', () => aleta(D, D * .45)), mAleta, s * W / 2, H, 0); a.rotation.y = Math.PI / 2; a.rotation.x = s * .5; g.add(a); }
  return g;
}

/* cáscara de banano: el extremo arriba y cuatro tiras que caen hasta el piso */
function banano() {
  const g = new THREE.Group();
  const piel = lz('banano-piel', 256, 512, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#c99a14'); gr.addColorStop(.25, '#f2cd2a'); gr.addColorStop(.5, '#f7d93e'); gr.addColorStop(.75, '#f2cd2a'); gr.addColorStop(1, '#c99a14');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(150,120,10,.35)'; c.fillRect(w * .48, 0, 6, h);       // arista del banano
    const g2 = c.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, 'rgba(110,140,20,.45)'); g2.addColorStop(.15, 'rgba(110,140,20,0)'); g2.addColorStop(.85, 'rgba(90,50,10,0)'); g2.addColorStop(1, 'rgba(90,50,10,.55)'); c.fillStyle = g2; c.fillRect(0, 0, w, h);
    moteado(c, w, h, 90, ['#5a3a10', '#7a4f14', '#3e2808'], 5, 11, [.35, .8]);
    moteado(c, w, h, 8, ['#6b4512'], 18, 4, [.2, .35]);
  });
  const pulpa = lz('banano-pulpa', 128, 256, (c, w, h) => { c.fillStyle = '#efe4bf'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(170,140,80,.35)'; c.lineWidth = 2; for (let k = 0; k < 12; k++) { const x = (k + .5) / 12 * w; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (k % 3 - 1) * 3, h); c.stroke(); } moteado(c, w, h, 30, ['#c9a86a'], 3, 2, [.15, .35]); });
  const mP = mt('banano-piel', () => std({ map: piel, roughness: .5, side: THREE.DoubleSide })), mI = mt('banano-pulpa', () => std({ map: pulpa, roughness: .75, side: THREE.DoubleSide }));
  // curva del centro de una tira, en (radio, alto): sube un poco desde el extremo, cae y queda en el piso con la punta algo levantada
  const curva = new THREE.CatmullRomCurve3([[.011, .058], [.03, .066], [.054, .05], [.072, .02], [.092, .006], [.122, .004], [.148, .01], [.16, .02]].map(([r, y]) => new THREE.Vector3(r, y, 0)));
  const tira = (ang, largo, ancho, semilla) => {
    const nu = 26, nv = 6, pos = [], pos2 = [], uv = [], idx = [], r = azar(semilla);
    const dir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)), lado = new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang));
    const giro = (r() - .5) * .5;
    for (let i = 0; i <= nu; i++) {
      const s = i / nu, p = curva.getPoint(s * largo), t = curva.getTangent(s * largo);
      const nrm = new THREE.Vector3(-t.y, t.x, 0);                          // normal en el plano (radio, alto), hacia arriba y afuera
      const w = ancho * (.62 + .38 * Math.sin(Math.min(1, s * 1.6) * Math.PI / 2)) * (1 - .82 * Math.pow(Math.max(0, (s - .72) / .28), 1.6));
      for (let j = 0; j <= nv; j++) {
        const q = j / nv * 2 - 1, curl = -.35 * w * q * q;                    // la piel se curva: bordes hacia abajo
        const lat = q * w + giro * s * w * .3;
        const v = dir.clone().multiplyScalar(p.x).addScaledVector(lado, lat);
        v.y = p.y + nrm.y * curl; v.addScaledVector(dir, nrm.x * curl);
        v.y = Math.max(v.y, .0015);
        pos.push(v.x, v.y, v.z); pos2.push(v.x - dir.x * nrm.x * .0025, Math.max(.0006, v.y - nrm.y * .0025), v.z - dir.z * nrm.x * .0025);
        uv.push(j / nv, s);
      }
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const mk = (P) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); return q; };
    g.add(M(mk(pos), mP)); g.add(M(mk(pos2), mI));
  };
  const r = azar(21);
  [[.2, 1, .021], [1.75, .93, .02], [3.3, .97, .022], [4.75, .88, .019]].forEach(([a, l, w], k) => tira(a + (r() - .5) * .3, l, w, k + 3));
  // extremo cerrado de la cáscara y el pedúnculo
  g.add(M(ge('banano-cuello', () => new THREE.CylinderGeometry(.0105, .0125, .022, 16)), mP, 0, .066, 0));
  const ped = M(ge('banano-ped', () => new THREE.CylinderGeometry(.0042, .006, .032, 10).translate(0, .016, 0)), mt('banano-ped', () => std({ color: 0x5b4a22, roughness: .8 })), 0, .075, 0);
  ped.rotation.z = -.5; ped.rotation.y = .6; g.add(ped);
  g.add(M(ge('banano-punta', () => new THREE.SphereGeometry(.0052, 10, 8)), mt('banano-punta', () => std({ color: 0x2e2312, roughness: .9 })), .0145, .101, -.012));
  return g;
}

/* cáscaras de huevo: tres mitades y algunos pedazos */
function huevo() {
  const g = new THREE.Group();
  const cascara = lz('huevo-cascara', 128, 128, (c, w, h) => { c.fillStyle = '#dcb48e'; c.fillRect(0, 0, w, h); moteado(c, w, h, 160, ['#c79a6f', '#e8c9a8', '#b98a60'], 2.5, 7, [.2, .5]); });
  const mExt = mt('huevo-ext', () => std({ map: cascara, roughness: .62 })), mInt = mt('huevo-int', () => std({ color: 0xf6f0e2, roughness: .55, side: THREE.BackSide }));
  const mitad = (semilla) => {
    const pts = []; for (let k = 0; k <= 14; k++) { const t = k / 14 * (Math.PI * .56); pts.push([Math.sin(t) * .022, .031 * (1 - Math.cos(t))]); }
    const q = torno(pts, 36), p = q.attributes.position, n = pts.length, r = azar(semilla), jag = [];
    for (let i = 0; i <= 36; i++) jag.push(i === 36 ? jag[0] : (r() * .006 + (i % 2) * .002));
    for (let i = 0; i <= 36; i++) { const id = i * n + n - 1, id2 = i * n + n - 2; p.setY(id, p.getY(id) - jag[i]); p.setY(id2, p.getY(id2) - jag[i] * .35); }
    q.computeVertexNormals(); return q;
  };
  const casc = (x, y, z, rx, rz, ry, s) => { const q = ge('huevo-m' + s, () => mitad(s)), o = new THREE.Group(); o.add(M(q, mExt)); const i = M(q, mInt); i.scale.setScalar(.985); o.add(i); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  casc(-.03, .0, .012, 0, 0, 0, 1);                       // boca arriba: se ve el blanco de adentro
  casc(.034, .023, -.006, 1.25, 0, .6, 2);                // de lado
  casc(.0, .03, -.04, Math.PI, 0, 1.2, 3);                // boca abajo
  // pedacitos curvos, con la cara de afuera hacia arriba
  const pedazo = ge('huevo-pedazo', () => new THREE.SphereGeometry(.022, 8, 4, 0, 1.1, 0, .5).translate(0, -.0193, 0));
  const r = azar(33); [[.055, .028], [-.062, -.02], [.012, .05]].forEach(([x, z], k) => { const o = M(pedazo, mExt, x, 0, z); o.rotation.y = r() * TAU; o.scale.setScalar(.8 + r() * .4); g.add(o); });
  return g;
}

/* restos de comida: un montoncito de arroz con papa, un poco de hogao y arvejas */
function sobras() {
  const g = new THREE.Group();
  const arroz = lz('arroz', 256, 256, (c, w, h) => { c.fillStyle = '#f3efe4'; c.fillRect(0, 0, w, h); const r = azar(4); for (let k = 0; k < 700; k++) { c.save(); c.translate(r() * w, r() * h); c.rotate(r() * TAU); c.fillStyle = r() < .5 ? '#fffdf6' : '#e6dfcc'; c.beginPath(); c.ellipse(0, 0, 7, 2.6, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(150,135,100,.35)'; c.lineWidth = 1; c.stroke(); c.restore(); } }, { rep: true });
  const mArroz = mt('arroz', () => std({ map: arroz, roughness: .55 }));
  const monte = ge('sobras-monte', () => { const q = arrugar(new THREE.SphereGeometry(.058, 32, 16), .14, 3, 2), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { let y = p.getY(i); y = y < 0 ? y * .08 : y * .75; p.setXYZ(i, p.getX(i) * 1.05, y + .004, p.getZ(i) * .9); } q.computeVertexNormals(); return q; });
  g.add(M(monte, mArroz, -.01, 0, 0));
  // granos sueltos por encima y alrededor (instanciados)
  const grano = ge('grano', () => new THREE.SphereGeometry(.001, 6, 4).scale(3.6, 1.2, 1.2));
  const n = 140, inst = new THREE.InstancedMesh(grano, mt('grano', () => std({ color: 0xfffaee, roughness: .45 })), n), r = azar(17), o = new THREE.Object3D();
  for (let k = 0; k < n; k++) { const a = r() * TAU, d = Math.sqrt(r()) * (k < 100 ? .056 : .085), suelto = k >= 100; const x = Math.cos(a) * d - .01, z = Math.sin(a) * d * .9;
    const y = suelto ? .001 : Math.max(.002, .044 * Math.sqrt(Math.max(0, 1 - (d / .06) ** 2)) + .003);
    o.position.set(x, y, z); o.rotation.set(r() * TAU, r() * TAU, r() * TAU); o.updateMatrix(); inst.setMatrixAt(k, o.matrix); }
  inst.castShadow = inst.receiveShadow = true; g.add(inst);
  // pedazos de papa (amarillos, con algo de cáscara)
  const papa = ge('papa', () => { const q = new THREE.BoxGeometry(.026, .02, .022, 3, 3, 3); return arrugar(q, .09, 4, 5); });
  const mPapa = mt('papa', () => std({ color: 0xe9c25a, roughness: .55 }));
  const mCasc = mt('papa-casc', () => std({ color: 0x9a6a36, roughness: .8 }));
  [[.034, .012, .018, .4], [.048, .011, -.012, 1.3], [.022, .03, -.008, 2.1]].forEach(([x, y, z, ry], k) => { const p = M(papa, mPapa, x, y, z); p.rotation.set(.3 * k, ry, .2); g.add(p);
    const c = M(ge('papa-c', () => new THREE.BoxGeometry(.027, .004, .023)), mCasc, 0, -.0095, 0); p.add(c); });
  // presa de pollo a medio comer: carne dorada y el hueso que asoma
  const pollo = M(ge('pollo', () => arrugar(new THREE.SphereGeometry(.022, 20, 12).scale(1.5, .7, 1), .12, 3, 9)), mt('pollo', () => fis({ color: 0xa8642a, roughness: .38, clearcoat: .5 })), -.062, .014, -.03); pollo.rotation.y = .7; g.add(pollo);
  const mHueso = mt('hueso', () => std({ color: 0xeee2c6, roughness: .5 }));
  const hueso = new THREE.Group(); hueso.add(M(ge('hueso-c', () => new THREE.CylinderGeometry(.0042, .0042, .045, 10).rotateZ(Math.PI / 2)), mHueso));
  hueso.add(M(ge('hueso-n', () => new THREE.SphereGeometry(.0065, 10, 8)), mHueso, .024, 0, 0)); hueso.position.set(-.04, .012, -.008); hueso.rotation.y = .7; g.add(hueso);
  // hogao (tomate y cebolla) encima y unas arvejas
  g.add(M(ge('hogao', () => arrugar(new THREE.SphereGeometry(.016, 16, 8, 0, TAU, 0, Math.PI / 2).scale(1.3, .35, 1), .2, 4, 8)), mt('hogao', () => fis({ color: 0xc8401c, roughness: .3, clearcoat: .6 })), -.02, .044, .006));
  const arveja = ge('arveja', () => new THREE.SphereGeometry(.0042, 12, 8));
  [[.002, .03, -.016], [.012, .022, .022], [-.044, .012, .022], [.064, .004, .03]].forEach(([x, y, z]) => g.add(M(arveja, mt('arveja', () => fis({ color: 0x5d9a2a, roughness: .35, clearcoat: .4 })), x, y, z)));
  return g;
}

/* servilleta arrugada con grasa */
function servilleta() {
  const g = new THREE.Group();
  const tex = lz('servilleta', 512, 256, (c, w, h) => {
    c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(0,0,0,.05)'; c.lineWidth = 2; for (let x = 0; x < w; x += 10) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }     // gofrado del papel
    mancha(c, 140, 120, 70, '#d29236', .7, 3); mancha(c, 150, 116, 36, '#a96614', .5, 5);
    mancha(c, 360, 80, 54, '#d29236', .65, 7); mancha(c, 300, 190, 32, '#b8321c', .8, 9); mancha(c, 440, 180, 40, '#c88a30', .6, 13); mancha(c, 230, 40, 30, '#b8321c', .7, 19);
    mancha(c, 60, 210, 22, '#8a5a24', .4, 15);
  });
  const geo = ge('servilleta', () => { const q = new THREE.IcosahedronGeometry(.04, 3), p = q.attributes.position, v = new THREE.Vector3();
    // uv esféricas antes de deformar
    const uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); uv[i * 2] = Math.atan2(v.z, v.x) / TAU + .5; uv[i * 2 + 1] = v.y * .5 + .5; }
    q.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize();
      const f = 1 + (ruido3(n.x * 3 + 1, n.y * 3, n.z * 3) - .5) * .6 + (ruido3(n.x * 7, n.y * 7 + 4, n.z * 7) - .5) * .35 + (Math.abs(Math.sin(n.x * 9 + n.z * 7)) - .5) * .12;
      v.multiplyScalar(f); v.y = v.y < 0 ? v.y * .35 : v.y * .78; p.setXYZ(i, v.x * 1.15, v.y + .014, v.z); }
    q.computeVertexNormals(); return q; });       // sin índices: caras planas, como papel arrugado
  g.add(M(geo, mt('servilleta', () => std({ map: tex, roughness: .9 }))));
  // una esquina que queda estirada sobre el piso
  const esquina = ge('serv-esq', () => { const q = new THREE.PlaneGeometry(.045, .04, 4, 4).rotateX(-Math.PI / 2); const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, .0015 + Math.abs(Math.sin(p.getX(i) * 140)) * .002 + Math.max(0, -p.getZ(i)) * .25); q.computeVertexNormals(); return q; });
  const e = M(esquina, mt('servilleta-esq', () => std({ map: tex, roughness: .9, side: THREE.DoubleSide })), .045, 0, .02); e.rotation.y = -.6; g.add(e);
  return g;
}

/* paquete metalizado de papas fritas, abierto y tirado, con unas papas afuera */
function papas() {
  const g = new THREE.Group(), W = .15, H = .21, T = .022;
  const tex = lz('papas', 384, 512, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#e01b24'); gr.addColorStop(.6, '#b80f1a'); gr.addColorStop(1, '#e8343a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    // estrella amarilla
    c.fillStyle = '#ffd200'; c.beginPath(); for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, r = k % 2 ? 120 : 160; c.lineTo(w / 2 + Math.cos(a) * r, h * .5 + Math.sin(a) * r * .9); } c.fill();
    texto(c, 'PAPAS', w / 2, h * .3, 96, '#fff', { borde: '#7a0a10', bw: 12, max: w - 40 });
    texto(c, 'FRITAS', w / 2, h * .41, 56, '#ffd200', { borde: '#7a0a10', bw: 8 });
    const r = azar(6); for (let k = 0; k < 9; k++) { const x = w / 2 + (r() - .5) * 160, y = h * .6 + (r() - .5) * 70; c.fillStyle = '#f5c242'; c.beginPath(); c.ellipse(x, y, 34, 24, r() * 3, 0, TAU); c.fill(); c.strokeStyle = '#c98a1c'; c.lineWidth = 4; c.stroke(); }
    texto(c, 'Sal y limón', w / 2, h * .84, 40, '#fff', { peso: 800 });
    // sellos dentados arriba y abajo
    for (const y0 of [0, h - 34]) { c.fillStyle = '#c9ccd0'; c.fillRect(0, y0, w, 34); c.strokeStyle = '#8b9096'; c.lineWidth = 3; for (let x = 0; x < w; x += 8) { c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y0 + 34); c.stroke(); } }
  });
  const mPrint = mt('papas-print', () => std({ map: tex, metalness: .65, roughness: .26 }));
  const mPlata = mt('papas-plata', () => std({ color: 0xc8ccd2, metalness: 1, roughness: .22, side: THREE.BackSide }));
  // cara del paquete: se infla en el centro y queda plana en los sellos; arriba está abierta (las dos caras se separan)
  const cara = (signo) => ge('papas-cara' + signo, () => {
    const q = new THREE.PlaneGeometry(W, H, 18, 26), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), u = x / (W / 2), v = (y + H / 2) / H;
      const sello = v < .07 ? 0 : v < .14 ? (v - .07) / .07 : 1;
      let z = T * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 3.5))) * Math.sin(Math.min(1, sello) * Math.PI / 2);
      if (v > .86) { const t = (v - .86) / .14; z = z * (1 - t) + (T * .55 + t * .02) * (1 - Math.abs(u) * .6); }   // boca abierta
      z += (ruido3(x * 60, y * 60, signo) - .5) * .004 * sello;                           // arrugas
      p.setZ(i, z * signo);
    }
    if (signo < 0) q.scale(-1, 1, 1);      // la cara de atrás mira hacia atrás
    q.computeVertexNormals(); return q;
  });
  const bolsa = new THREE.Group();
  for (const s of [1, -1]) { bolsa.add(M(cara(s), mPrint)); bolsa.add(M(cara(s), mPlata)); }
  // acostado: la cara del frente mira arriba
  bolsa.rotation.x = -Math.PI / 2; bolsa.rotation.z = .35; bolsa.position.y = T + .002; bolsa.rotation.y = .06;
  g.add(bolsa);
  // papas que se salieron por la boca
  const papa = ge('papa-frita', () => { const q = new THREE.CircleGeometry(.017, 20).rotateX(-Math.PI / 2), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Math.sin(x * 160) * .002 + (x * x + z * z) * 3); p.setX(i, x * 1.25); } q.computeVertexNormals(); return q; });
  const mPapa = mt('papa-frita', () => fis({ color: 0xf0b83a, roughness: .45, clearcoat: .5, side: THREE.DoubleSide }));
  const r = azar(12); const sx = Math.sin(.35), cz = Math.cos(.35);
  for (let k = 0; k < 4; k++) { const d = .12 + r() * .05; const p = M(papa, mPapa, -sx * d + (r() - .5) * .05, .002 + k * .0015, -cz * d + (r() - .5) * .03); p.rotation.set((r() - .5) * .5, r() * TAU, (r() - .5) * .5); g.add(p); }
  return g;
}

/* vaso de yogur de fresa con restos, la tapa medio despegada y una cucharita */
function yogur() {
  const g = new THREE.Group(), RB = .028, RT = .036, H = .084;
  const tex = lz('yogur', 512, 192, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff5d8f'); gr.addColorStop(1, '#e8336f'); c.fillStyle = gr; c.fillRect(0, h * .42, w, h * .58);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, h * .45); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * .45 + Math.sin(x / w * TAU * 4) * 8); c.lineTo(w, 0); c.lineTo(0, 0); c.fill();
    for (const x0 of [0, w / 2]) { texto(c, 'YOGUR', x0 + w / 4, h * .24, 52, '#e8336f', { max: w / 2 - 30 });
      const fx = x0 + w / 4, fy = h * .72; c.fillStyle = '#d4142c'; c.beginPath(); c.moveTo(fx - 22, fy - 12); c.quadraticCurveTo(fx, fy + 40, fx + 22, fy - 12); c.quadraticCurveTo(fx, fy - 24, fx - 22, fy - 12); c.fill();
      c.fillStyle = '#3a9a2a'; c.beginPath(); c.ellipse(fx, fy - 16, 14, 6, 0, 0, TAU); c.fill(); c.fillStyle = '#ffe7a0'; for (let k = 0; k < 6; k++) c.fillRect(fx - 10 + (k % 3) * 9, fy - 4 + Math.floor(k / 3) * 12, 3, 4);
      texto(c, 'fresa', fx + 70, fy, 30, '#fff', { peso: 800 }); }
  });
  g.add(M(ge('yogur-lado', () => new THREE.CylinderGeometry(RT, RB, H, 40, 1, true).translate(0, H / 2, 0)), mt('yogur-lado', () => std({ map: tex, roughness: .4 }))));
  // adentro: el vaso con restos rosados en las paredes y en el fondo
  const resto = lz('yogur-resto', 256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(240,150,180,.95)'); gr.addColorStop(.45, 'rgba(250,200,215,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    const r = azar(3); for (let k = 0; k < 14; k++) { const x = r() * w, l = 30 + r() * 70; c.fillStyle = 'rgba(236,130,165,.7)'; rr(c, x, h * .1, 10 + r() * 14, l, 6); c.fill(); } });
  g.add(M(ge('yogur-dentro', () => new THREE.CylinderGeometry(RT * .965, RB * .96, H - .003, 40, 1, true).translate(0, H / 2 + .0015, 0)), mt('yogur-limpio', () => std({ color: 0xf7f5f2, roughness: .35, side: THREE.BackSide }))));
  g.add(M(ge('yogur-fondo', () => new THREE.CylinderGeometry(RB, RB * .97, .004, 40)), mt('blanco-plast', () => fis({ color: 0xf2f2ee, roughness: .4 })), 0, .002, 0));
  // sucio: restos rosados en la pared, en el fondo y debajo de la tapa (se lavan)
  const sucio = capa(g, 'sucio');
  const capaRes = M(ge('yogur-res', () => new THREE.CylinderGeometry(RT * .955, RB * .95, H - .004, 40, 1, true).translate(0, H / 2 + .002, 0)), mt('yogur-dentro', () => std({ map: resto, transparent: true, roughness: .35, side: THREE.BackSide, depthWrite: false })));
  capaRes.castShadow = false; sucio.add(capaRes);
  sucio.add(M(ge('yogur-charco', () => arrugar(new THREE.SphereGeometry(.026, 24, 8, 0, TAU, 0, Math.PI / 2).scale(1, .25, 1), .08, 3, 4)), mt('yogur-rosa', () => fis({ color: 0xf3a2bd, roughness: .25, clearcoat: .8 })), 0, .004, 0));
  g.add(M(ge('yogur-borde', () => new THREE.TorusGeometry(RT + .001, .0022, 8, 40).rotateX(Math.PI / 2)), mt('blanco-plast', () => fis({ color: 0xf2f2ee, roughness: .4 })), 0, H, 0));
  // tapa de aluminio despegada: sale de la bisagra atrás y se enrolla hacia arriba y atrás (su cara de abajo, con yogur, mira al frente)
  const tapa = ge('yogur-tapa', () => { const q = new THREE.CircleGeometry(RT + .004, 36), p = q.attributes.position, Rc = .045;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), d = p.getY(i) + RT + .004; const a = d / Rc; p.setXYZ(i, x, Rc * Math.sin(a), -Rc * (1 - Math.cos(a))); }
    q.computeVertexNormals(); return q; });
  const tapaTex = lz('yogur-tapa', 256, 256, (c, w, h) => { c.fillStyle = '#d9dde2'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8336f'; c.beginPath(); c.arc(w / 2, h / 2, w * .4, 0, TAU); c.fill(); texto(c, 'YOGUR', w / 2, h * .46, 44, '#fff'); texto(c, 'fresa', w / 2, h * .62, 30, '#fff', { peso: 800 }); });
  const tapaRes = lz('yogur-tapa-res', 128, 128, (c, w, h) => { c.fillStyle = '#e4e6ea'; c.fillRect(0, 0, w, h); mancha(c, w / 2, h / 2, 46, '#f4b0c6', .95, 4); mancha(c, w * .45, h * .55, 26, '#ec8fb0', .7, 6); });
  const tg = new THREE.Group(); tg.position.set(0, H + .002, -RT); tg.rotation.y = .3;
  tg.add(M(tapa, mt('yogur-tapa', () => std({ map: tapaTex, metalness: .6, roughness: .3, side: THREE.FrontSide }))));
  tg.add(M(tapa, mt('yogur-tapa-abajo', () => std({ color: 0xe4e6ea, metalness: .5, roughness: .3, side: THREE.BackSide }))));
  g.add(tg);
  const tgs = new THREE.Group(); tgs.position.copy(tg.position); tgs.rotation.copy(tg.rotation); sucio.add(tgs);
  const tr = M(tapa, mt('yogur-tapa-res', () => std({ map: tapaRes, metalness: .3, roughness: .35, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: -2 }))); tr.castShadow = false; tgs.add(tr);
  // cucharita
  const mC = mt('cuchara', () => fis({ color: 0xffffff, roughness: .3, clearcoat: .5 }));
  const cu = new THREE.Group(); cu.add(M(ge('cuchara-mango', () => new THREE.BoxGeometry(.006, .095, .0018).translate(0, .0475, 0)), mC));
  cu.add(M(ge('cuchara-pala', () => new THREE.SphereGeometry(.009, 14, 8).scale(1, 1.5, .35)), mC, 0, -.004, 0));
  cu.position.set(.012, .02, .006); cu.rotation.set(-.15, 0, -.42); g.add(cu);
  return g;
}

/* botella plástica con aceite de cocina usado: turbio, oscuro y con restos */
function aceite() {
  const g = new THREE.Group();
  const perfil = [[0, .003], [.03, 0], [.038, .004], [.041, .014], [.041, .1], [.036, .118], [.036, .134], [.041, .152], [.041, .2], [.036, .222], [.022, .238], [.015, .245], [.015, .256]];
  const b = M(ge('aceite', () => torno(perfil, 44)), mt('aceite-plast', () => fis({ color: 0xf2e7b8, transparent: true, opacity: .12, roughness: .12, clearcoat: .25, envMapIntensity: .6, side: THREE.DoubleSide, depthWrite: false })));
  b.renderOrder = 3; g.add(b);
  // aceite usado: llena hasta 2/3, oscuro y turbio, con un poco de sedimento en el fondo
  const liq = perfil.slice(0, 9).map(([r, y]) => [Math.max(0, r - .0022), y + .002]).filter(([, y]) => y < .165); liq.push([.0385, .165], [0, .165]);
  const l = M(ge('aceite-liq', () => torno(liq, 44)), mt('aceite-liq', () => fis({ color: 0x6a2a00, roughness: .2, clearcoat: .5, envMapIntensity: .35, emissive: 0x7a3600, emissiveIntensity: .45 })));
  l.renderOrder = 1; g.add(l);
  g.add(M(ge('aceite-sed', () => new THREE.CylinderGeometry(.036, .034, .012, 32)), mt('aceite-sed', () => std({ color: 0x3a2208, roughness: .6, transparent: true, opacity: .9 })), 0, .009, 0));
  // película de grasa en la pared vacía
  const pel = lz('aceite-pel', 256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); const r = azar(8); for (let k = 0; k < 24; k++) { c.fillStyle = `rgba(150,95,20,${.25 + r() * .35})`; rr(c, r() * w, r() * h * .6, 4 + r() * 10, 20 + r() * 60, 5); c.fill(); } });
  g.add(M(ge('aceite-pelicula', () => banda(.0405, .05, 44).translate(0, .19, 0)), mt('aceite-pel', () => std({ map: pel, transparent: true, roughness: .2, depthWrite: false, side: THREE.DoubleSide }))));
  // etiqueta amarilla con girasol, manchada de aceite
  const etq = lz('aceite-etq', 512, 192, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffd21f'); gr.addColorStop(1, '#f0a800'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2f7d2b'; c.fillRect(0, h - 34, w, 34);
    for (const x0 of [0, w / 2]) { const cx = x0 + 60, cy = h * .45; c.fillStyle = '#ffb000'; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; c.beginPath(); c.ellipse(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, 16, 7, a, 0, TAU); c.fill(); } c.beginPath(); c.arc(cx, cy, 20, 0, TAU); c.fillStyle = '#6b3a10'; c.fill();
      texto(c, 'ACEITE', x0 + 170, h * .34, 50, '#7a2a00', { max: 150 }); texto(c, 'vegetal', x0 + 170, h * .62, 30, '#7a2a00', { peso: 800 }); texto(c, '1 L', x0 + w / 4, h - 17, 24, '#fff', { peso: 800 }); }
    mancha(c, 120, 60, 40, '#8a5a10', .35, 3); mancha(c, 390, 130, 50, '#8a5a10', .3, 5);
  });
  g.add(M(ge('aceite-etq', () => banda(.0413, .07, 44).translate(0, .06, 0)), mt('aceite-etq', () => std({ map: etq, roughness: .4, side: THREE.DoubleSide }))));
  // tapa roja abatible y un chorreón por fuera
  g.add(M(ge('aceite-tapa', () => new THREE.CylinderGeometry(.0175, .018, .02, 28)), mt('tapa-roja', () => fis({ color: 0xc8261a, roughness: .35, clearcoat: .4 })), 0, .265, 0));
  g.add(M(ge('aceite-tapa2', () => new THREE.CylinderGeometry(.007, .009, .006, 16)), mt('tapa-roja', () => fis({ color: 0xc8261a, roughness: .35, clearcoat: .4 })), .006, .278, 0));
  g.add(M(ge('aceite-charco', () => new THREE.CircleGeometry(.03, 24).rotateX(-Math.PI / 2).scale(1.4, 1, 1)), mt('aceite-charco', () => fis({ color: 0x6a3c08, roughness: .1, clearcoat: 1, transparent: true, opacity: .75, depthWrite: false })), .046, .0008, .03));
  return g;
}

/* dos pilas AA */
function pilas() {
  const g = new THREE.Group(), R = .00725, L = .0505;
  const tex = lz('pila', 512, 512, (c, w, h) => {      // x: a lo largo (el polo + a la derecha); y: alrededor
    c.fillStyle = '#1a1a1c'; c.fillRect(0, 0, w, h);
    const gr = c.createLinearGradient(0, 0, 0, h); for (let k = 0; k <= 4; k++) { gr.addColorStop(k / 4, k % 2 ? '#f6a560' : '#a8541e'); } c.fillStyle = gr; c.fillRect(w * .72, 0, w * .28, h);
    for (const y of [h * .25, h * .75]) { texto(c, 'AA', w * .17, y, 120, '#f09a52'); texto(c, '1,5V', w * .47, y, 96, '#fff', { peso: 800 }); texto(c, '+', w * .86, y, 130, '#1a1a1c'); }
  });
  // el cilindro va de lado: u alrededor (a lo ancho del lienzo), v a lo largo. Se gira el lienzo: el cobre queda en el polo +
  const cuerpo = ge('pila', () => { const q = new THREE.CylinderGeometry(R, R, L, 28, 1, true), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, v, u); } return q; });
  const mCuerpo = mt('pila', () => std({ map: tex, metalness: .5, roughness: .32 }));
  const mPolo = mt('pila-polo', () => std({ color: 0xd8dade, metalness: 1, roughness: .25 }));
  const una = (x, z, ry) => {
    const p = new THREE.Group(); p.add(M(cuerpo, mCuerpo));
    p.add(M(ge('pila-tapa', () => new THREE.CylinderGeometry(R * .96, R * .96, .0008, 24)), mPolo, 0, L / 2 + .0004, 0));
    p.add(M(ge('pila-tapa', () => new THREE.CylinderGeometry(R * .96, R * .96, .0008, 24)), mPolo, 0, -L / 2 - .0004, 0));
    p.add(M(ge('pila-nub', () => new THREE.CylinderGeometry(.0026, .0028, .0016, 16)), mPolo, 0, L / 2 + .0016, 0));
    p.rotation.z = Math.PI / 2; const q = new THREE.Group(); q.add(p); q.position.set(x, R, z); q.rotation.y = ry; g.add(q);
  };
  una(0, -.0085, .1); una(.004, .0085, -.18);
  return g;
}

/* bombillo ahorrador en espiral (apagado) */
function bombillo() {
  const g = new THREE.Group();
  // rosca E27 con filete
  const rosca = []; rosca.push([0, 0], [.004, 0], [.006, .0025], [.0118, .003]); for (let k = 0; k <= 24; k++) { const y = .004 + k * .001; rosca.push([.0128 + .0011 * Math.sin(k / 24 * TAU * 6), y]); } rosca.push([.0132, .029]);
  g.add(M(ge('bombillo-rosca', () => torno(rosca, 36)), mt('rosca', () => std({ color: 0xc9ccd0, metalness: 1, roughness: .3 }))));
  g.add(M(ge('bombillo-punta', () => new THREE.CylinderGeometry(.004, .004, .003, 16)), mt('laton', () => std({ color: 0xc8a050, metalness: 1, roughness: .35 })), 0, .0012, 0));
  g.add(M(ge('bombillo-aisl', () => new THREE.CylinderGeometry(.0105, .006, .0035, 24)), mt('negro-vidrio', () => std({ color: 0x151515, roughness: .3 })), 0, .0035, 0));
  // base de plástico blanco
  g.add(M(ge('bombillo-base', () => torno([[.0134, .028], [.0158, .032], [.021, .044], [.0225, .052], [.0225, .056], [0, .0565]], 40)), mt('bombillo-base', () => fis({ color: 0xf4f4f0, roughness: .35, clearcoat: .3 }))));
  g.add(M(ge('bombillo-anillo', () => new THREE.TorusGeometry(.0222, .0012, 6, 40).rotateX(Math.PI / 2)), mt('bombillo-gris', () => std({ color: 0xb8bcc0, roughness: .4 })), 0, .047, 0));
  // tubo en espiral doble: sube por una hélice, da la vuelta arriba y baja por la otra
  const ptsT = [], vueltas = 3, R = .0155, y0 = .061, y1 = .118, n = 90;
  ptsT.push(new THREE.Vector3(R * .6, .055, 0));
  for (let k = 0; k <= n; k++) { const t = k / n, a = t * vueltas * TAU; ptsT.push(new THREE.Vector3(Math.cos(a) * R, y0 + t * (y1 - y0), Math.sin(a) * R)); }
  const aF = vueltas * TAU; ptsT.push(new THREE.Vector3(Math.cos(aF) * R * .45, y1 + .007, Math.sin(aF) * R * .45), new THREE.Vector3(-Math.cos(aF) * R * .45, y1 + .007, -Math.sin(aF) * R * .45));
  for (let k = n; k >= 0; k--) { const t = k / n, a = t * vueltas * TAU + Math.PI; ptsT.push(new THREE.Vector3(Math.cos(a) * R, y0 + t * (y1 - y0), Math.sin(a) * R)); }   // a media vuelta de la primera
  ptsT.push(new THREE.Vector3(-R * .6, .055, 0));
  const tubo = ge('bombillo-tubo', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsT), 420, .0042, 10, false));
  g.add(M(tubo, mt('bombillo-vidrio', () => fis({ color: 0xfbfbf6, roughness: .32, clearcoat: .6, clearcoatRoughness: .2, sheen: .3, emissive: 0xfff6e0, emissiveIntensity: .06 }))));
  g.rotation.z = .08;
  return g;
}

/* medicamentos vencidos: un blíster de pastillas (con algunas ya sacadas) y su cajita */
function medicamentos() {
  const g = new THREE.Group();
  const caja = lz('medi-caja', 512, 256, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f6fc5'; c.fillRect(0, 0, 120, h); c.fillStyle = '#7bc4ff'; c.fillRect(120, 0, 14, h);
    c.fillStyle = '#fff'; c.fillRect(42, h / 2 - 34, 36, 68); c.fillRect(26, h / 2 - 18, 68, 36);       // cruz
    texto(c, 'Acetaminofén', 150, h * .26, 50, '#1b3d6b', { al: 'left', max: w - 170 }); texto(c, '500 mg · 10 tabletas', 150, h * .5, 30, '#1f6fc5', { peso: 800, al: 'left' });
    rr(c, 150, h * .66, 300, 62, 12); c.fillStyle = '#d6201a'; c.fill(); texto(c, 'VENCE 03/2025', 300, h * .66 + 32, 34, '#fff');
  });
  const lado = lz('medi-lado', 128, 64, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f6fc5'; c.fillRect(0, 0, 30, h); });
  const mC = mt('medi-caja', () => std({ map: caja, roughness: .5 })), mL = mt('medi-lado', () => std({ map: lado, roughness: .5 }));
  const cj = M(ge('medi-cj', () => new THREE.BoxGeometry(.1, .024, .05)), [mL, mL, mC, mL, mL, mL], .012, .012, -.03); cj.rotation.y = .18; g.add(cj);
  // blíster: lámina de aluminio con burbujas de plástico; tres ya están rotas y vacías
  const bl = new THREE.Group();
  const foil = lz('medi-foil', 256, 128, (c, w, h) => { c.fillStyle = '#cfd3d8'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(31,111,197,.55)'; for (let k = 0; k < 6; k++) texto(c, 'Acetaminofén 500', 128, 12 + k * 22, 15, 'rgba(31,111,197,.6)', { peso: 800 }); });
  bl.add(M(ge('medi-lam', () => new THREE.BoxGeometry(.096, .0012, .046)), [aluminio(), aluminio(), mt('medi-foil', () => std({ map: foil, metalness: .8, roughness: .3 })), aluminio(), aluminio(), aluminio()], 0, .0006, 0));
  const burbuja = ge('medi-burb', () => new THREE.SphereGeometry(.0072, 16, 8, 0, TAU, 0, Math.PI / 2).scale(1.35, .62, 1));
  const pastilla = ge('medi-past', () => new THREE.SphereGeometry(.0058, 16, 8).scale(1.3, .45, .85));
  const rota = ge('medi-rota', () => new THREE.CircleGeometry(.0065, 16).rotateX(-Math.PI / 2).scale(1.3, 1, .9));
  const mB = mt('medi-burb', () => fis({ color: 0xffffff, transparent: true, opacity: .4, roughness: .08, clearcoat: 1, depthWrite: false }));
  const mP = mt('medi-past', () => std({ color: 0xffffff, roughness: .6 })), mR = mt('medi-rota', () => std({ color: 0x55595e, metalness: .6, roughness: .5, side: THREE.DoubleSide }));
  const vacias = new Set([0, 1, 6]);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
    const k = j * 5 + i, x = -.038 + i * .019, z = j ? .011 : -.011;
    if (vacias.has(k)) { const r = M(rota, mR, x, .0013, z); bl.add(r); const b = M(burbuja, mB, x, .0012, z); b.scale.set(1, .35, 1); b.renderOrder = 2; bl.add(b); }
    else { bl.add(M(pastilla, mP, x, .0035, z)); const b = M(burbuja, mB, x, .0012, z); b.renderOrder = 2; bl.add(b); }
  }
  bl.position.set(-.006, 0, .03); bl.rotation.y = -.25; g.add(bl);
  return g;
}

/* ======================= residuos de la familia: bebé, mascota y plantas ======================= */

/* bolsita verde con el popó del perro, anudada arriba */
function popo() {
  const g = new THREE.Group();
  const tex = lz('popo-bolsa', 256, 256, (c, w, h) => {
    c.fillStyle = '#3f9a3a'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.55)';
    for (const [x, y, s] of [[60, 70, 1], [180, 60, .8], [120, 170, 1.1], [220, 200, .9], [30, 210, .8]]) {     // huellas de perro
      c.beginPath(); c.ellipse(x, y + 10 * s, 14 * s, 11 * s, 0, 0, TAU); c.fill();
      for (const [dx, dy] of [[-15, -8], [-5, -17], [7, -17], [16, -8]]) { c.beginPath(); c.ellipse(x + dx * s, y + dy * s, 5 * s, 6 * s, 0, 0, TAU); c.fill(); } }
  }, { rep: true });
  const m = mt('popo-bolsa', () => fis({ map: tex, roughness: .32, clearcoat: .7, clearcoatRoughness: .3, side: THREE.DoubleSide }));
  // cuerpo: bolsa llena y blanda, con el contenido que se adivina (bultos) y la base aplastada
  const cuerpo = ge('popo-cuerpo', () => { const q = arrugar(new THREE.SphereGeometry(.03, 28, 18), .16, 2.6, 7), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { let y = p.getY(i); const x = p.getX(i), z = p.getZ(i); y = y < -.012 ? -.012 - (y + .012) * .15 : y;
      const cue = Math.max(0, y) / .03; p.setXYZ(i, x * (1.25 - cue * .55), y + .0135, z * (1.05 - cue * .45)); }
    q.computeVertexNormals(); return q; });
  g.add(M(cuerpo, m));
  // cuello retorcido, nudo y las dos orejas de la bolsa
  const cuello = ge('popo-cuello', () => { const q = new THREE.CylinderGeometry(.004, .011, .022, 14, 4), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = (p.getY(i) + .011) * 90; const x = p.getX(i), z = p.getZ(i); p.setX(i, x * Math.cos(a) - z * Math.sin(a)); p.setZ(i, x * Math.sin(a) + z * Math.cos(a)); }
    q.computeVertexNormals(); return q; });
  g.add(M(cuello, m, 0, .046, 0));
  g.add(M(ge('popo-nudo', () => arrugar(new THREE.SphereGeometry(.0075, 12, 8), .2, 4, 2)), m, 0, .058, 0));
  const oreja = ge('popo-oreja', () => { const q = new THREE.PlaneGeometry(.018, .034, 4, 6).translate(0, .017, 0), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setX(i, x * (1 - y * 12)); p.setZ(i, Math.sin(x * 260) * .0015 + y * y * 6); } q.computeVertexNormals(); return q; });
  for (const s of [-1, 1]) { const o = M(oreja, m, s * .003, .06, 0); o.rotation.set(-.2, s * .4, s * -.9); g.add(o); }
  return g;
}

/* arena de gato usada: pala plástica con ranuras y terrones */
function arena() {
  const g = new THREE.Group();
  const pala = lz('arena-pala', 256, 320, (c, w, h) => {
    c.clearRect(0, 0, w, h); rr(c, 4, 4, w - 8, h - 8, 40); c.fillStyle = '#2aa3b8'; c.fill();
    c.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 7; k++) { rr(c, 30 + k * 30, 40, 14, h - 90, 7); c.fill(); } c.globalCompositeOperation = 'source-over';
  });
  const mP = mt('arena-pala', () => fis({ map: pala, alphaTest: .5, roughness: .38, clearcoat: .3, side: THREE.DoubleSide }));
  const mBorde = mt('arena-borde', () => fis({ color: 0x2aa3b8, roughness: .38, clearcoat: .3 }));
  const P = new THREE.Group();
  const hoja = M(ge('arena-hoja', () => new THREE.PlaneGeometry(.1, .125).rotateX(-Math.PI / 2)), mP, 0, .004, 0); P.add(hoja);
  for (const s of [-1, 1]) P.add(M(ge('arena-lado', () => new THREE.BoxGeometry(.005, .022, .125)), mBorde, s * .0505, .013, 0));
  P.add(M(ge('arena-fondo', () => new THREE.BoxGeometry(.105, .03, .005)), mBorde, 0, .017, -.062));
  const mango = M(ge('arena-mango', () => new THREE.BoxGeometry(.026, .008, .11)), mBorde, 0, .02, -.115); mango.rotation.x = -.22; P.add(mango);
  P.add(M(ge('arena-agujero', () => new THREE.TorusGeometry(.008, .0028, 6, 16).rotateX(Math.PI / 2)), mt('arena-borde2', () => fis({ color: 0x1f8a9c, roughness: .4 })), 0, .033, -.15));
  P.rotation.y = .5; P.position.z = .03; g.add(P);
  // terrones de arena usada (gris amarillento, con grano) y arena suelta
  const grano = lz('arena-grano', 128, 128, (c, w, h) => { c.fillStyle = '#b9ab90'; c.fillRect(0, 0, w, h); moteado(c, w, h, 600, ['#8f826b', '#d8ccb2', '#6f6553', '#efe6d0'], 1.6, 3, [.4, .9]); }, { rep: true });
  const mT = mt('arena-terron', () => std({ map: grano, roughness: .95 }));
  const terron = ge('arena-terron', () => arrugar(new THREE.IcosahedronGeometry(.013, 2), .28, 3, 5));
  const r = azar(41), cs = Math.cos(.5), sn = Math.sin(.5);
  for (let k = 0; k < 7; k++) { const lx = (r() - .5) * .07, lz = (r() - .5) * .08 + .005, x = lx * cs + lz * sn, z = -lx * sn + lz * cs + .03;
    const t = M(terron, mT, x, .016 + r() * .006, z); t.scale.set(.7 + r() * .6, .55 + r() * .3, .7 + r() * .5); t.rotation.set(r() * 3, r() * 3, r() * 3); g.add(t); }
  const n = 90, inst = new THREE.InstancedMesh(ge('arena-g', () => new THREE.IcosahedronGeometry(.0018, 0)), mt('arena-g', () => std({ color: 0xa89b80, roughness: 1 })), n), o = new THREE.Object3D();
  for (let k = 0; k < n; k++) { const a = r() * TAU, d = .03 + r() * .07; o.position.set(Math.cos(a) * d, .0012, Math.sin(a) * d * .8 + .03); o.rotation.set(r() * 3, r() * 3, 0); o.scale.setScalar(.6 + r() * .8); o.updateMatrix(); inst.setMatrixAt(k, o.matrix); }
  inst.receiveShadow = true; g.add(inst);
  return g;
}

/* lata de comida para gato, vacía, con la tapa de abre fácil levantada */
function latagato() {
  const g = new THREE.Group(), R = .042, H = .038;
  const tex = lz('latagato', 512, 128, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7b3fa8'); gr.addColorStop(1, '#5a2a86'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e9e9ee'; c.fillRect(0, 0, w, 8); c.fillRect(0, h - 8, w, 8);
    for (const x0 of [0, w / 2]) {
      const cx = x0 + 58, cy = h / 2 + 4;             // carita de gato
      c.fillStyle = '#ffb347'; c.beginPath(); c.moveTo(cx - 34, cy - 14); c.lineTo(cx - 28, cy - 44); c.lineTo(cx - 10, cy - 26); c.lineTo(cx + 10, cy - 26); c.lineTo(cx + 28, cy - 44); c.lineTo(cx + 34, cy - 14); c.closePath(); c.fill();
      c.beginPath(); c.ellipse(cx, cy, 36, 30, 0, 0, TAU); c.fill();
      c.fillStyle = '#2a1a3a'; c.beginPath(); c.ellipse(cx - 13, cy - 4, 4, 7, 0, 0, TAU); c.ellipse(cx + 13, cy - 4, 4, 7, 0, 0, TAU); c.fill();
      c.fillStyle = '#e8507a'; c.beginPath(); c.moveTo(cx - 5, cy + 8); c.lineTo(cx + 5, cy + 8); c.lineTo(cx, cy + 14); c.fill();
      texto(c, 'Michi', x0 + 170, h * .4, 50, '#fff', { max: 140 }); texto(c, 'atún · 85 g', x0 + 170, h * .74, 22, '#ffd27a', { peso: 800 });
    }
  });
  g.add(M(ge('latagato-lado', () => banda(R, H - .006, 48).translate(0, H / 2, 0)), mt('latagato', () => std({ map: tex, metalness: .5, roughness: .3 }))));
  g.add(M(ge('latagato-aro', () => new THREE.TorusGeometry(R, .0022, 6, 48).rotateX(Math.PI / 2)), aluminio(), 0, H - .002, 0));
  g.add(M(ge('latagato-aro', () => new THREE.TorusGeometry(R, .0022, 6, 48).rotateX(Math.PI / 2)), aluminio(), 0, .002, 0));
  g.add(M(ge('latagato-fondo', () => new THREE.CircleGeometry(R, 40).rotateX(-Math.PI / 2)), mt('latagato-dentro', () => std({ color: 0xc9cdd2, metalness: .9, roughness: .35, side: THREE.DoubleSide })), 0, .004, 0));
  g.add(M(ge('latagato-pared', () => banda(R - .001, H - .006, 40).translate(0, H / 2, 0)), mt('latagato-pared', () => std({ color: 0xd8dbe0, metalness: .9, roughness: .3, side: THREE.BackSide }))));
  // restos de comida pegados al fondo
  const resto = ge('latagato-resto', () => arrugar(new THREE.SphereGeometry(.012, 12, 6, 0, TAU, 0, Math.PI / 2).scale(1.4, .35, 1), .3, 4, 3));
  const mR = mt('latagato-resto', () => fis({ color: 0x8a5a3a, roughness: .45, clearcoat: .4 }));
  const sucio = capa(g, 'sucio');      // se lavan
  [[-.015, .01], [.018, -.012], [.004, .02], [-.02, -.018]].forEach(([x, z], k) => { const o = M(resto, mR, x, .004, z); o.scale.setScalar(.6 + k * .2); sucio.add(o); });
  const salpica = lz('latagato-sal', 256, 64, (c, w, h) => { c.clearRect(0, 0, w, h); const r = azar(4); c.fillStyle = 'rgba(120,75,45,.8)'; for (let k = 0; k < 18; k++) { c.beginPath(); c.ellipse(r() * w, h - r() * h * .8, 4 + r() * 8, 3 + r() * 5, 0, 0, TAU); c.fill(); } c.fillRect(0, h - 8, w, 8); });
  const ps = M(ge('latagato-pared-s', () => banda(R - .0018, H - .008, 40).translate(0, H / 2, 0)), mt('latagato-sal', () => std({ map: salpica, transparent: true, roughness: .4, side: THREE.BackSide, depthWrite: false }))); ps.castShadow = false; sucio.add(ps);
  // tapa levantada desde el frente, con su anilla
  const tg = new THREE.Group(); tg.position.set(0, H, -R + .002); tg.rotation.x = -1.15;
  const tapa = M(ge('latagato-tapa', () => new THREE.CircleGeometry(R - .002, 40).rotateX(-Math.PI / 2).translate(0, 0, R - .002)), mt('latagato-tapa', () => std({ color: 0xcfd3d8, metalness: .7, roughness: .32, side: THREE.DoubleSide })));
  tg.add(tapa);
  const anilla = M(ge('latagato-anilla', () => new THREE.TorusGeometry(.01, .0022, 6, 20).rotateX(Math.PI / 2)), aluminio(), 0, .002, 2 * R - .02); tg.add(anilla);
  g.add(tg);
  return g;
}

/* maquillaje: labial gastado (sin tapa) y polvo compacto casi vacío, abierto */
function labial() {
  const g = new THREE.Group();
  const oro = mt('oro', () => std({ color: 0xd8b25a, metalness: 1, roughness: .25 }));
  const negro = mt('negro-brillo', () => fis({ color: 0x141416, roughness: .25, clearcoat: .8 }));
  // labial acostado: base negra, anillo dorado, funda dorada y la barra roja gastada en bisel
  const L = new THREE.Group();
  L.add(M(ge('labial-base', () => new THREE.CylinderGeometry(.0095, .0095, .04, 24)), negro, 0, .02, 0));
  L.add(M(ge('labial-anillo', () => new THREE.CylinderGeometry(.0098, .0098, .004, 24)), oro, 0, .042, 0));
  L.add(M(ge('labial-funda', () => new THREE.CylinderGeometry(.0082, .0082, .018, 24)), oro, 0, .053, 0));
  const barra = ge('labial-barra', () => { const q = new THREE.CylinderGeometry(.0062, .0062, .016, 20, 4), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); if (y > 0) p.setY(i, Math.min(y, -x * .9 + .002)); } q.computeVertexNormals(); return q; });   // gastado: corte en bisel muy bajo
  L.add(M(barra, mt('labial-rojo', () => fis({ color: 0xb0122a, roughness: .35, clearcoat: .4 })), 0, .068, 0));
  L.rotation.z = Math.PI / 2; L.position.set(.04, .0098, .02); L.rotation.y = .5;
  const LL = new THREE.Group(); LL.add(L); LL.rotation.y = .4; g.add(LL);
  // polvo compacto abierto: estuche rosado, espejo en la tapa y la pastilla casi acabada (se ve el fondo)
  const C = new THREE.Group(), R = .034;
  const mCaja = mt('compacto', () => fis({ color: 0xe7a7b4, roughness: .3, clearcoat: .6, metalness: .1 }));
  C.add(M(ge('compacto-base', () => new THREE.CylinderGeometry(R, R, .011, 36)), mCaja, 0, .0055, 0));
  const polvo = lz('compacto-polvo', 256, 256, (c, w, h) => { c.fillStyle = '#c9ccd2'; c.fillRect(0, 0, w, h);
    const gr = c.createRadialGradient(w / 2, h / 2, w * .2, w / 2, h / 2, w * .5); gr.addColorStop(0, 'rgba(224,180,150,0)'); gr.addColorStop(.55, 'rgba(224,180,150,.6)'); gr.addColorStop(.8, 'rgba(214,168,136,1)'); gr.addColorStop(1, 'rgba(214,168,136,1)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    moteado(c, w, h, 60, ['#d9a888', '#efc7a6'], 6, 5, [.3, .6]); });
  C.add(M(ge('compacto-pan', () => new THREE.CircleGeometry(R - .004, 36).rotateX(-Math.PI / 2)), mt('compacto-polvo', () => std({ map: polvo, roughness: .9 })), 0, .0112, 0));
  const tapa = new THREE.Group(); tapa.position.set(0, .011, -R); tapa.rotation.x = -1.9;
  tapa.add(M(ge('compacto-tapa', () => new THREE.CylinderGeometry(R, R, .006, 36).translate(0, .003, R)), mCaja));
  tapa.add(M(ge('compacto-espejo', () => new THREE.CircleGeometry(R - .005, 36).rotateX(Math.PI / 2).translate(0, -.0002, R)), mt('espejo', () => std({ color: 0xc9d6e0, metalness: .55, roughness: .12 }))));
  C.add(tapa); C.position.set(-.025, 0, -.01); C.rotation.y = .3; g.add(C);
  return g;
}

/* frasco de envase ovalado (champú) o con dosificador (jabón) */
function envaseOvalado(clave, perfil, ancho, color) {
  return ge(clave, () => { const q = torno(perfil, 40); q.scale(1, 1, ancho); q.computeVertexNormals(); return q; });
}
function champu() {
  const g = new THREE.Group();
  const perfil = [[0, .002], [.03, 0], [.036, .006], [.037, .02], [.036, .12], [.033, .16], [.026, .178], [.016, .186], [.016, .19]];
  const tex = lz('champu', 256, 512, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#1a8f8a'); gr.addColorStop(.5, '#34c3b6'); gr.addColorStop(1, '#1a8f8a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    // etiqueta al frente: u = 0 del torno mira a +z (se dibuja en los dos bordes del lienzo para que no se corte)
    for (const x0 of [0, w]) { rr(c, x0 - 70, h * .22, 140, h * .5, 20); c.fillStyle = 'rgba(255,255,255,.92)'; c.fill();
    texto(c, 'Champú', x0, h * .32, 34, '#136a66', { max: 124 }); texto(c, 'Hierbas', x0, h * .4, 24, '#2a9d55', { peso: 800 });
    c.fillStyle = '#4caf50'; for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(x0 - 26 + k * 26, h * .54, 10, 22, (k - 1) * .5, 0, TAU); c.fill(); }
    texto(c, '400 ml', x0, h * .66, 20, '#136a66', { peso: 800 }); }
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(w * .08, 0, 10, h);
  });
  const cuerpo = envaseOvalado('champu', perfil, .55);
  // el torno pone u alrededor y v a lo largo del perfil: la etiqueta usa v ≈ alto
  g.add(M(cuerpo, mt('champu', () => fis({ map: tex, roughness: .3, clearcoat: .6 }))));
  // tapa de bisagra (flip-top) blanca, más ancha
  const mT = mt('champu-tapa', () => fis({ color: 0xf4f4f0, roughness: .35, clearcoat: .4 }));
  g.add(M(ge('champu-tapa', () => new THREE.CylinderGeometry(.021, .023, .024, 32).scale(1, 1, .7)), mT, 0, .2, 0));
  g.add(M(ge('champu-pico', () => new THREE.BoxGeometry(.01, .004, .008)), mT, 0, .2135, .01));
  return g;
}
function jabon() {
  const g = new THREE.Group();
  const perfil = [[0, .002], [.028, 0], [.034, .006], [.035, .02], [.035, .11], [.031, .128], [.02, .138], [.013, .142], [.013, .148]];
  const b = M(envaseOvalado('jabon', perfil, .75), mt('jabon-plast', () => fis({ color: 0xd9c6ef, transparent: true, opacity: .45, roughness: .12, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })));
  b.renderOrder = 2; g.add(b);
  // un resto de jabón lila en el fondo
  g.add(M(ge('jabon-resto', () => new THREE.CylinderGeometry(.03, .028, .008, 32).scale(1, 1, .72)), mt('jabon-resto', () => fis({ color: 0x9a6cd0, roughness: .1, clearcoat: 1, transparent: true, opacity: .85 })), 0, .006, 0));
  const etq = lz('jabon-etq', 512, 160, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#8a5cc4'; c.fillRect(0, h - 26, w, 26);
    for (const x0 of [0, w / 2]) { texto(c, 'Jabón', x0 + w / 4, h * .3, 48, '#6a3ea8', { max: w / 2 - 30 }); texto(c, 'líquido · lavanda', x0 + w / 4, h * .62, 24, '#8a5cc4', { peso: 800 }); } });
  g.add(M(ge('jabon-etq', () => banda(.0353, .05, 40).scale(1, 1, .75).translate(0, .06, 0)), mt('jabon-etq', () => std({ map: etq, roughness: .5, side: THREE.DoubleSide }))));
  // dosificador: rosca, vástago, cabeza y pico hacia el frente
  const mD = mt('dosif', () => fis({ color: 0xf6f6f2, roughness: .3, clearcoat: .5 }));
  g.add(M(ge('dosif-rosca', () => new THREE.CylinderGeometry(.016, .016, .012, 28)), mD, 0, .154, 0));
  g.add(M(ge('dosif-vastago', () => new THREE.CylinderGeometry(.0045, .0045, .016, 12)), mD, 0, .168, 0));
  g.add(M(ge('dosif-cabeza', () => new THREE.CylinderGeometry(.011, .012, .012, 24)), mD, 0, .181, 0));
  const pico = M(ge('dosif-pico', () => new THREE.BoxGeometry(.008, .007, .03).translate(0, 0, .015)), mD, 0, .183, .006); pico.rotation.x = .12; g.add(pico);
  return g;
}

/* carrito de juguete de plástico, entero y limpio */
function juguete() {
  const g = new THREE.Group();
  const rojo = mt('carrito', () => fis({ color: 0xe0322a, roughness: .28, clearcoat: .8 }));
  const amarillo = mt('carrito-am', () => fis({ color: 0xffc928, roughness: .3, clearcoat: .6 }));
  const llanta = mt('llanta', () => std({ color: 0x1c1c1e, roughness: .7 }));
  const rinM = mt('rin-blanco', () => fis({ color: 0xf2f2ee, roughness: .35 }));
  g.add(M(ge('carrito-chasis', () => new THREE.BoxGeometry(.12, .03, .062)), rojo, 0, .029, 0));
  g.add(M(ge('carrito-cab2', () => { const q = new THREE.BoxGeometry(.06, .032, .056, 4, 2, 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * .75 - .004); q.computeVertexNormals(); return q; }), amarillo, -.008, .06, 0));
  const ventana = mt('carrito-vent', () => fis({ color: 0x7cc8f0, roughness: .1, clearcoat: 1 }));
  for (const s of [-1, 1]) g.add(M(ge('carrito-vent', () => new THREE.BoxGeometry(.034, .016, .002)), ventana, -.01, .06, s * .0285));
  g.add(M(ge('carrito-parab', () => new THREE.BoxGeometry(.002, .018, .046)), ventana, .019, .059, 0));
  for (const z of [.018, -.018]) g.add(M(ge('carrito-luz', () => new THREE.BoxGeometry(.003, .008, .012)), amarillo, .0615, .032, z));
  g.add(M(ge('carrito-parach', () => new THREE.BoxGeometry(.006, .008, .064)), mt('gris-plast', () => fis({ color: 0x9aa0a6, roughness: .4 })), .062, .018, 0));
  const rueda = ge('carrito-rueda', () => new THREE.CylinderGeometry(.016, .016, .012, 24).rotateX(Math.PI / 2));
  const rin = ge('carrito-rin', () => new THREE.CylinderGeometry(.007, .007, .0125, 16).rotateX(Math.PI / 2));
  for (const [x, z] of [[.038, .031], [.038, -.031], [-.038, .031], [-.038, -.031]]) { g.add(M(rueda, llanta, x, .016, z)); g.add(M(rin, rinM, x, .016, z)); }
  g.rotation.y = .4;
  return g;
}

/* camión volteo de juguete: plástico con volco y ejes de metal */
function juguetemetal() {
  const g = new THREE.Group();
  const azul = mt('camion-azul', () => fis({ color: 0x1f6fd0, roughness: .3, clearcoat: .7 }));
  const acero = mt('acero', () => std({ color: 0xb8bdc3, metalness: 1, roughness: .3 }));
  const acero2 = mt('acero-osc', () => std({ color: 0x7d838a, metalness: 1, roughness: .38 }));
  const llanta = mt('llanta', () => std({ color: 0x1c1c1e, roughness: .7 }));
  g.add(M(ge('camion-chasis', () => new THREE.BoxGeometry(.16, .012, .05)), acero2, 0, .024, 0));
  g.add(M(ge('camion-cab', () => new THREE.BoxGeometry(.045, .045, .062)), azul, .056, .052, 0));
  g.add(M(ge('camion-capo', () => new THREE.BoxGeometry(.022, .026, .058)), azul, .088, .043, 0));
  const vidrioC = mt('carrito-vent', () => fis({ color: 0x7cc8f0, roughness: .1, clearcoat: 1 }));
  g.add(M(ge('camion-parab', () => new THREE.BoxGeometry(.002, .02, .052)), vidrioC, .0795, .062, 0));
  for (const s of [-1, 1]) g.add(M(ge('camion-vent', () => new THREE.BoxGeometry(.028, .018, .002)), vidrioC, .058, .062, s * .0312));
  // volco de lámina metálica, un poco levantado
  const volco = new THREE.Group(); volco.position.set(-.075, .032, 0); volco.rotation.z = .22;
  volco.add(M(ge('volco-fondo', () => new THREE.BoxGeometry(.1, .003, .066).translate(.05, 0, 0)), acero));
  for (const s of [-1, 1]) volco.add(M(ge('volco-lado', () => new THREE.BoxGeometry(.1, .03, .003).translate(.05, .015, 0)), acero, 0, 0, s * .0315));
  volco.add(M(ge('volco-frente', () => new THREE.BoxGeometry(.003, .036, .066).translate(0, .018, 0)), acero, .1, 0, 0));
  volco.add(M(ge('volco-tejad', () => new THREE.BoxGeometry(.018, .003, .066).translate(.009, 0, 0)), acero, .1, .036, 0));
  g.add(volco);
  // ejes de metal a la vista y llantas
  const eje = ge('camion-eje', () => new THREE.CylinderGeometry(.0025, .0025, .086, 10).rotateX(Math.PI / 2));
  const rueda = ge('camion-rueda', () => new THREE.CylinderGeometry(.017, .017, .014, 24).rotateX(Math.PI / 2));
  const tapa = ge('camion-tapa', () => new THREE.CylinderGeometry(.007, .007, .0145, 16).rotateX(Math.PI / 2));
  for (const x of [.06, -.045]) { g.add(M(eje, acero, x, .017, 0)); for (const z of [.036, -.036]) { g.add(M(rueda, llanta, x, .017, z)); g.add(M(tapa, acero, x, .017, z)); } }
  g.rotation.y = .5;
  return g;
}

/* tren de madera pintada: locomotora y un vagón con cubos */
function juguetemadera() {
  const g = new THREE.Group();
  const veta = lz('madera-juguete', 256, 256, (c, w, h) => { c.fillStyle = '#e3c08e'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(150,100,50,.35)'; c.lineWidth = 2; for (let k = 0; k < 30; k++) { c.beginPath(); const y = k * 9 + 3; c.moveTo(0, y); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * .05 + k) * 3); c.stroke(); } }, { rep: true });
  const pint = (clave, color) => mt('mad-' + clave, () => std({ color, map: veta, roughness: .6 }));
  const natural = mt('mad-natural', () => std({ map: veta, roughness: .7 }));
  const rojo = pint('rojo', 0xe04a3a), azul = pint('azul', 0x3a7ad0), verde = pint('verde', 0x4caf50), amarillo = pint('am', 0xffd04a);
  const caja = (w, h, d, m, x, y, z) => M(ge(`mj-${w}-${h}-${d}`, () => new THREE.BoxGeometry(w, h, d)), m, x, y, z);
  const rueda = ge('mj-rueda', () => new THREE.CylinderGeometry(.013, .013, .008, 20).rotateX(Math.PI / 2));
  const L = new THREE.Group();
  L.add(caja(.1, .012, .05, natural, 0, .018, 0));
  L.add(M(ge('mj-caldera', () => new THREE.CylinderGeometry(.018, .018, .055, 24).rotateZ(Math.PI / 2)), rojo, .018, .042, 0));
  L.add(caja(.036, .05, .048, azul, -.03, .049, 0));
  L.add(caja(.044, .006, .054, amarillo, -.03, .077, 0));
  L.add(M(ge('mj-chim', () => new THREE.CylinderGeometry(.0075, .006, .022, 16)), amarillo, .034, .07, 0));
  for (const x of [.03, -.028]) for (const z of [.028, -.028]) L.add(M(rueda, natural, x, .013, z));
  g.add(L);
  const V = new THREE.Group(); V.position.x = -.11;
  V.add(caja(.08, .012, .05, natural, 0, .018, 0)); V.add(caja(.08, .022, .004, verde, 0, .035, .023)); V.add(caja(.08, .022, .004, verde, 0, .035, -.023));
  for (const x of [.025, -.025]) for (const z of [.028, -.028]) V.add(M(rueda, natural, x, .013, z));
  const cubo = (m, x, y, z, r) => { const c = caja(.024, .024, .024, m, x, y, z); c.rotation.y = r; V.add(c); };
  cubo(amarillo, -.018, .036, 0, .2); cubo(rojo, .016, .036, .002, -.3); cubo(azul, 0, .06, 0, .5);
  g.add(V);
  g.add(caja(.014, .006, .006, natural, -.055, .018, 0));     // enganche
  g.position.x = .045; const G = new THREE.Group(); G.add(g); G.rotation.y = .45;
  return G;
}

/* bolsa de kumis vacía, cortada en una esquina, con restos y un cuncho */
function kumis() {
  const g = new THREE.Group(), W = .13, H = .2;
  const tex = lz('kumis', 320, 480, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    const gr = c.createLinearGradient(0, h * .55, 0, h); gr.addColorStop(0, '#1f7ac8'); gr.addColorStop(1, '#0f4f96'); c.fillStyle = gr; c.fillRect(0, h * .58, w, h * .42);
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, h * .6); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * .6 + Math.sin(x / w * TAU * 2) * 10); c.lineTo(w, h * .5); c.lineTo(0, h * .5); c.fill();
    texto(c, 'Kumis', w / 2, h * .22, 86, '#0f4f96', { max: w - 30 }); texto(c, 'leche fermentada', w / 2, h * .33, 26, '#1f7ac8', { peso: 800 });
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(w / 2, h * .75, 70, 46, 0, 0, TAU); c.fill(); texto(c, '1 L', w / 2, h * .75, 52, '#0f4f96');
    c.fillStyle = '#7ab83a'; c.fillRect(0, h * .42, w, 10);
    for (const y0 of [0, h - 22]) { c.fillStyle = '#e6eaee'; c.fillRect(0, y0, w, 22); }
  });
  const mB = mt('kumis-bolsa', () => fis({ map: tex, roughness: .35, clearcoat: .6, side: THREE.DoubleSide }));
  // bolsa casi plana, con arrugas, y la esquina de arriba cortada en diagonal
  const bolsa = ge('kumis-bolsa', () => { const q = new THREE.PlaneGeometry(W, H, 16, 24), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); const u = x / (W / 2), v = (y + H / 2) / H;
      if (x + (y - H / 2) > W / 2 - .03) { const d = (x + (y - H / 2) - (W / 2 - .03)) / 2; x -= d; y -= d; }       // corte de la esquina
      const inf = Math.max(0, 1 - Math.pow(Math.abs(u), 4)) * Math.sin(Math.min(1, v * 6) * Math.PI / 2) * (1 - v * .6);
      p.setXYZ(i, x, y, .006 * inf + (ruido3(x * 70, y * 70, 1) - .5) * .004); }
    q.computeVertexNormals(); q.rotateX(-Math.PI / 2); q.translate(0, .004, 0); return q; });
  const b = M(bolsa, mB); b.rotation.y = .5; g.add(b);
  const ang = .5, esq = new THREE.Vector3(W / 2 - .012, 0, -H / 2 + .012).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
  // sucio: kumis seco untado cerca del corte (se lava)
  const sucio = capa(g, 'sucio');
  const unte = lz('kumis-unte', 128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); mancha(c, w * .6, h * .4, 40, '#fbf8ee', .95, 3); mancha(c, w * .35, h * .65, 22, '#f4efe0', .9, 7); });
  const un = M(ge('kumis-unte', () => new THREE.PlaneGeometry(.05, .05).rotateX(-Math.PI / 2)), mt('kumis-unte', () => std({ map: unte, transparent: true, roughness: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })), esq.x * .72, .0115, esq.z * .72);
  un.castShadow = false; sucio.add(un);
  // líquido: el cuncho que se sale por la esquina (se vacía)
  const liq = capa(g, 'liquido');
  const charco = M(ge('kumis-charco', () => arrugar(new THREE.SphereGeometry(.022, 20, 6, 0, TAU, 0, Math.PI / 2).scale(1.3, .12, 1), .12, 3, 5)), mt('kumis-liq', () => fis({ color: 0xfaf6ea, roughness: .15, clearcoat: .9 })), esq.x + .016, .0005, esq.z - .012);
  liq.add(charco);
  return g;
}

/* ---------- baño: reconocibles por su forma y su empaque, sin nada grotesco ---------- */

/* condón: la envoltura de aluminio rasgada y el condón envuelto en papel higiénico */
function condon() {
  const g = new THREE.Group();
  const tex = lz('condon-env', 256, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#7a2aa8'); gr.addColorStop(1, '#c0399c'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, h / 2, 62, 0, TAU); c.stroke();       // el anillo marcado
    texto(c, 'Amor+', w / 2, h * .2, 42, '#fff'); texto(c, 'ultra fino', w / 2, h * .84, 24, '#ffd6f2', { peso: 800 });
    c.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 0; k < w; k += 10) { c.fillRect(k, 0, 5, 6); c.fillRect(k, h - 6, 5, 6); c.fillRect(0, k, 6, 5); c.fillRect(w - 6, k, 6, 5); }   // borde dentado
  });
  // envoltura cuadrada, rasgada en una esquina y algo doblada
  const env = ge('condon-env', () => { const s = new THREE.Shape(), a = .027, d = .004; s.moveTo(-a, -a);
    for (let k = 0; k <= 10; k++) s.lineTo(-a + k * a * .2, -a - (k % 2) * d * .4); s.lineTo(a, a - .016);
    for (let k = 0; k <= 6; k++) s.lineTo(a - .016 * k / 6 + (k % 2) * .0015, a - .016 + .016 * k / 6 + (k % 2) * .0015);   // rasgadura
    s.lineTo(-a, a); s.closePath();
    const q = new THREE.ShapeGeometry(s, 4), p = q.attributes.position, uv = q.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); uv.setXY(i, x / (2 * a) + .5, y / (2 * a) + .5); p.setZ(i, Math.max(0, x + y) * .12); }
    q.rotateX(-Math.PI / 2); q.translate(0, .0015, 0); q.computeVertexNormals(); return q; });
  const e = M(env, mt('condon-env', () => std({ map: tex, metalness: .6, roughness: .3, side: THREE.DoubleSide })), -.03, 0, .01); e.rotation.y = .4; g.add(e);
  // condón envuelto en un poco de papel higiénico (una bolita blanca): no se ve nada
  const bolita = M(ge('condon-papel', () => arrugar(new THREE.IcosahedronGeometry(.02, 3), .25, 3, 4)), mt('condon-papel', () => std({ color: 0xfbfaf7, roughness: .95 })), .025, .014, -.01);
  bolita.scale.set(1.2, .7, .9); g.add(bolita);
  return g;
}

/* toalla higiénica enrollada en su envoltura de color pastel */
function toalla() {
  const g = new THREE.Group();
  const tex = lz('toalla-env', 256, 128, (c, w, h) => { c.fillStyle = '#e6c8ec'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 20; k++) { c.beginPath(); c.arc((k * 53) % w, (k * 37) % h, 5 + k % 4, 0, TAU); c.fill(); }
    c.strokeStyle = 'rgba(160,100,180,.6)'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= w; x += 6) c.lineTo(x, h * .5 + Math.sin(x * .1) * 6); c.stroke(); }, { rep: true });
  const mE = mt('toalla-env', () => fis({ map: tex, roughness: .4, clearcoat: .4, side: THREE.DoubleSide }));
  // rollo aplanado con los extremos plisados
  const rollo = ge('toalla-rollo', () => { const q = new THREE.CylinderGeometry(.018, .018, .075, 28, 6), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = Math.abs(y) / .0375, k = 1 - Math.pow(Math.max(0, t - .7) / .3, 2) * .45; const a = Math.atan2(p.getZ(i), p.getX(i)); const pl = 1 + (t > .7 ? Math.sin(a * 10) * .06 : 0);
      p.setX(i, p.getX(i) * k * pl); p.setZ(i, p.getZ(i) * k * pl * .78); }
    q.computeVertexNormals(); return q; });
  const r = M(rollo, mE); r.rotation.z = Math.PI / 2; r.position.y = .015; const G = new THREE.Group(); G.add(r);
  // cinta adhesiva que cierra el rollo
  G.add(M(ge('toalla-cinta', () => new THREE.BoxGeometry(.03, .0012, .016)), mt('toalla-cinta', () => fis({ color: 0xb06ac8, roughness: .3 })), 0, .029, .006));
  G.rotation.y = .5; g.add(G);
  return g;
}

/* pañal desechable enrollado y cerrado con sus cintas */
function panal() {
  const g = new THREE.Group();
  const tex = lz('panal', 512, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    const col = ['#7cc8f0', '#ffd04a', '#8ad46a', '#ff9ab8']; for (let k = 0; k < 26; k++) { const x = (k * 97) % w, y = (k * 61) % h; c.fillStyle = col[k % 4]; c.beginPath(); for (let j = 0; j < 10; j++) { const a = j / 10 * TAU - Math.PI / 2, r = j % 2 ? 6 : 13; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); }
    c.fillStyle = 'rgba(200,215,230,.6)'; c.fillRect(0, h * .12, w, 6); c.fillRect(0, h * .85, w, 6); }, { rep: true });
  const mP = mt('panal', () => std({ map: tex, roughness: .85 }));
  const bulto = ge('panal-bulto', () => { const q = new THREE.CapsuleGeometry(.033, .05, 8, 24), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * 1.25 + (ruido3(x * 40, y * 40, z * 40) - .5) * .006, y, z * .85 + (ruido3(y * 30, z * 30, 2) - .5) * .005); }
    q.computeVertexNormals(); return q; });
  const b = M(bulto, mP); b.rotation.z = Math.PI / 2; b.position.y = .029; const G = new THREE.Group(); G.add(b);
  // bordes elásticos (pliegues) y las dos cintas azules que lo cierran
  const pl = ge('panal-pliegue', () => new THREE.TorusGeometry(.03, .003, 6, 24, Math.PI));
  for (const x of [-.03, .03]) { const t = M(pl, mt('panal-pl', () => std({ color: 0xeef2f6, roughness: .8 })), x, .03, 0); t.rotation.y = Math.PI / 2; t.scale.set(1, 1.05, 1.1); G.add(t); }
  const cinta = ge('panal-cinta', () => { const q = new THREE.BoxGeometry(.02, .0015, .03, 1, 1, 4), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setY(i, p.getY(i) - z * z * 22); } q.computeVertexNormals(); return q; });
  for (const x of [-.022, .022]) G.add(M(cinta, mt('panal-cinta', () => fis({ color: 0x3aa0e8, roughness: .35, clearcoat: .4 })), x, .057, .006));
  G.rotation.y = .35; g.add(G);
  return g;
}

/* gasa usada, doblada, con una mancha tenue */
function gasa() {
  const g = new THREE.Group();
  const tex = lz('gasa', 256, 256, (c, w, h) => { c.fillStyle = '#f6f4ee'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(190,185,170,.6)'; c.lineWidth = 1.5;
    for (let k = 0; k < w; k += 6) { c.beginPath(); c.moveTo(k + Math.sin(k) * .8, 0); c.lineTo(k, h); c.stroke(); c.beginPath(); c.moveTo(0, k); c.lineTo(w, k + Math.cos(k) * .8); c.stroke(); }
    const gr = c.createRadialGradient(w * .55, h * .5, 6, w * .55, h * .5, 70); gr.addColorStop(0, 'rgba(200,140,120,.38)'); gr.addColorStop(.7, 'rgba(215,175,150,.18)'); gr.addColorStop(1, 'rgba(220,190,160,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const q = ge('gasa', () => { const q = new THREE.PlaneGeometry(.07, .07, 12, 12), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, .003 + (ruido3(x * 50, y * 50, 3) - .5) * .006 + Math.max(0, x - .025) * .25); } q.computeVertexNormals(); q.rotateX(-Math.PI / 2); return q; });
  const mG = mt('gasa', () => std({ map: tex, roughness: 1, side: THREE.DoubleSide }));
  g.add(M(ge('gasa-capas', () => new THREE.BoxGeometry(.066, .004, .066)), mt('gasa-canto', () => std({ color: 0xeeebe2, roughness: 1 })), 0, .002, 0));
  const top = M(q, mG); top.position.y = .002; g.add(top);
  g.rotation.y = .3;
  return g;
}

/* curitas usadas: tres tiras color piel, algo dobladas */
function curita() {
  const g = new THREE.Group();
  const tex = lz('curita', 256, 64, (c, w, h) => { c.fillStyle = '#e8b48a'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(160,110,80,.35)'; for (let x = 6; x < w; x += 9) for (let y = 6; y < h; y += 9) c.fillRect(x, y, 2, 2);
    c.fillStyle = '#f6eee6'; rr(c, w * .36, 10, w * .28, h - 20, 6); c.fill();
    const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, 26); gr.addColorStop(0, 'rgba(190,120,100,.35)'); gr.addColorStop(1, 'rgba(200,150,120,0)'); c.fillStyle = gr; c.fillRect(w * .36, 10, w * .28, h - 20);   // uso: apenas un tono
    c.fillStyle = 'rgba(80,60,40,.15)'; c.fillRect(0, 0, 18, h); c.fillRect(w - 18, 0, 18, h); });
  const m = mt('curita', () => std({ map: tex, roughness: .7, side: THREE.DoubleSide }));
  const tira = (curl, s) => ge('curita-' + s, () => { const q = new THREE.PlaneGeometry(.072, .019, 16, 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, .0015 + Math.max(0, Math.abs(x) - .02) ** 2 * curl); } q.computeVertexNormals(); q.rotateX(-Math.PI / 2); return q; });
  [[0, 0, .2, 30, 1], [.012, .026, -.7, 60, 2], [-.018, -.022, 1.3, 15, 3]].forEach(([x, z, r, curl, s]) => { const o = M(tira(curl, s), m, x, s * .0008, z); o.rotation.y = r; g.add(o); });
  return g;
}

/* cepillo de dientes gastado, con las cerdas abiertas */
function cepillo() {
  const g = new THREE.Group();
  const azul = mt('cepillo', () => fis({ color: 0x2a8ad8, roughness: .3, clearcoat: .7 })), blanco = mt('cepillo-b', () => fis({ color: 0xf4f6f8, roughness: .35, clearcoat: .5 }));
  const mango = ge('cepillo-mango', () => { const q = new THREE.CapsuleGeometry(.0055, .14, 4, 12), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (y > .05 ? .7 : 1.15)); p.setZ(i, p.getZ(i) * .7 + (y > .04 ? (y - .04) * .12 : 0)); } q.computeVertexNormals(); return q; });
  const C = new THREE.Group(); C.add(M(mango, azul));
  C.add(M(ge('cepillo-agarre', () => new THREE.CapsuleGeometry(.0062, .04, 4, 12).scale(1.15, 1, .75)), blanco, 0, -.03, 0));
  C.add(M(ge('cepillo-cabeza', () => new THREE.CapsuleGeometry(.0058, .02, 4, 12).scale(1, 1, .55)), azul, 0, .078, .002));
  // cerdas: penachos instanciados que se abren hacia los lados (gastado)
  const n = 24, inst = new THREE.InstancedMesh(ge('cerda', () => new THREE.CylinderGeometry(.0011, .0008, .011, 5).translate(0, .0055, 0)), mt('cerda', () => std({ color: 0xf2f4f6, roughness: .5 })), n), o = new THREE.Object3D(), r = azar(9);
  for (let k = 0; k < n; k++) { const i = k % 8, j = Math.floor(k / 8), x = (j - 1) * .0032, y = .069 + i * .0026; o.position.set(x, y, .004); o.rotation.set(Math.PI / 2 + (r() - .5) * .3, 0, -(j - 1) * .55 + (r() - .5) * .3); o.updateMatrix(); inst.setMatrixAt(k, o.matrix); }
  inst.castShadow = true; C.add(inst);
  C.rotation.set(-Math.PI / 2, 0, 0); C.position.y = .0055; C.rotation.z = .1; const G = new THREE.Group(); G.add(C); G.rotation.y = .6; g.add(G);
  return g;
}

/* pedacito de jabón en barra, gastado y delgado */
function jabonpedazo() {
  const g = new THREE.Group();
  const q = ge('jabon-pedazo', () => { const q = new THREE.SphereGeometry(.024, 28, 14), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * 1.35, Math.sign(y) * Math.pow(Math.abs(y) / .024, 1.6) * .0062 + .0062, z * .95); }
    q.computeVertexNormals(); return q; });
  const tex = lz('jabon-pedazo', 128, 128, (c, w, h) => { c.fillStyle = '#b8e0c8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.5; for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(10 + k * 14, 20); c.quadraticCurveTo(20 + k * 12, 64, 8 + k * 15, 110); c.stroke(); } moteado(c, w, h, 40, ['#d6f0e0'], 3, 2, [.3, .6]); });
  const j = M(q, mt('jabon-pedazo', () => fis({ map: tex, roughness: .35, clearcoat: .5, sheen: .3 }))); j.rotation.y = .4; g.add(j);
  return g;
}

/* cuchilla de afeitar desechable */
function cuchilla() {
  const g = new THREE.Group();
  const naranja = mt('cuchilla', () => fis({ color: 0xf07a1a, roughness: .3, clearcoat: .6 })), azul = mt('cuchilla-az', () => fis({ color: 0x1f4fa0, roughness: .35, clearcoat: .5 }));
  const C = new THREE.Group();
  C.add(M(ge('cuchilla-mango', () => new THREE.BoxGeometry(.11, .007, .012).translate(-.055, 0, 0)), naranja, 0, .0035, 0));
  C.add(M(ge('cuchilla-agarre', () => new THREE.BoxGeometry(.04, .0075, .0125)), azul, -.07, .0036, 0));
  const cab = new THREE.Group(); cab.position.set(.012, .006, 0); cab.rotation.z = -.35;
  cab.add(M(ge('cuchilla-cab', () => new THREE.BoxGeometry(.014, .008, .04)), azul));
  const hoja = mt('hoja-acero', () => std({ color: 0xd8dde2, metalness: 1, roughness: .2 }));
  for (const x of [-.002, .002]) cab.add(M(ge('cuchilla-hoja', () => new THREE.BoxGeometry(.0012, .0012, .036)), hoja, x, .0042, 0));
  cab.add(M(ge('cuchilla-tira', () => new THREE.BoxGeometry(.003, .0013, .036)), mt('cuchilla-tira', () => fis({ color: 0x8ad0c8, roughness: .3 })), .0055, .0042, 0));
  C.add(cab); C.position.x = .03; const G = new THREE.Group(); G.add(C); G.rotation.y = .5; g.add(G);
  return g;
}

/* juguete electrónico con pilas: pianito-teléfono para bebé con teclas, botones y luces */
function juguetepilas() {
  const g = new THREE.Group();
  const cuerpo = mt('pianito', () => fis({ color: 0x2f8de0, roughness: .3, clearcoat: .6 }));
  g.add(M(ge('pianito-base', () => new THREE.CapsuleGeometry(.045, .07, 6, 20).rotateZ(Math.PI / 2).scale(1, .38, 1)), cuerpo, 0, .018, 0));
  // teclas de colores al frente
  const colores = [0xe53935, 0xff9800, 0xfdd835, 0x43a047, 0x8e24aa];
  colores.forEach((c, i) => g.add(M(ge('pianito-tecla', () => new THREE.BoxGeometry(.017, .008, .03)), mt('tecla' + i, () => fis({ color: c, roughness: .3, clearcoat: .6 })), -.04 + i * .02, .033, .018)));
  // botones redondos y luces encendidas (estrella y dos focos)
  const boton = ge('pianito-boton', () => new THREE.CylinderGeometry(.007, .0075, .006, 20));
  [[-.05, -.016, 0xfdd835], [-.03, -.022, 0xe53935], [.05, -.016, 0x43a047]].forEach(([x, z, c], i) => g.add(M(boton, mt('boton' + i, () => fis({ color: c, roughness: .3, clearcoat: .7 })), x, .035, z)));
  const estrella = ge('pianito-estrella', () => { const s = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - Math.PI / 2, r = k % 2 ? .006 : .013; k ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: false }).rotateX(-Math.PI / 2); });
  g.add(M(estrella, mt('luz-estrella', () => std({ color: 0xfff3a0, emissive: 0xffd23a, emissiveIntensity: 1.6, roughness: .3 })), .008, .033, -.018));
  for (const [x, c, e] of [[.025, 0xff7aa8, 0xff3a7a], [-.012, 0x8ff0ff, 0x30c8ff]]) g.add(M(ge('pianito-foco', () => new THREE.SphereGeometry(.0045, 12, 8, 0, TAU, 0, Math.PI / 2)), mt('foco' + c, () => std({ color: c, emissive: e, emissiveIntensity: 1.4, roughness: .2 })), x, .034, -.022));
  // parlante y asa
  const parl = lz('pianito-parl', 64, 64, (c, w, h) => { c.fillStyle = '#1f6fb8'; c.fillRect(0, 0, w, h); c.fillStyle = '#0e3a66'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(10 + i * 14.5, 10 + j * 14.5, 4, 0, TAU); c.fill(); } });
  g.add(M(ge('pianito-parl', () => new THREE.CircleGeometry(.011, 20).rotateX(-Math.PI / 2)), mt('pianito-parl', () => std({ map: parl, roughness: .5 })), .048, .0345, .012));
  const asa = M(ge('pianito-asa', () => new THREE.TorusGeometry(.03, .0055, 8, 24, Math.PI)), mt('pianito-asa', () => fis({ color: 0xfdd835, roughness: .3, clearcoat: .6 })), 0, .03, -.032); asa.rotation.x = -.5; g.add(asa);
  g.rotation.y = -.2;
  return g;
}

/* body de bebé viejo, doblado: algodón desteñido con estrellitas, motas y una mancha */
function ropa() {
  const g = new THREE.Group(), W = .15, D = .12;
  const tela = lz('body-tela', 512, 420, (c, w, h) => {
    c.fillStyle = '#8fbfe0'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.14)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.5);        // tejido de punto
    c.fillStyle = 'rgba(255,255,255,.75)'; const r = azar(14);
    for (let k = 0; k < 28; k++) { const x = r() * w, y = r() * h, s = 9 + r() * 6; c.beginPath(); for (let j = 0; j < 10; j++) { const a = j / 10 * TAU - Math.PI / 2, rr2 = j % 2 ? s * .45 : s; c.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } c.fill(); }
    // cuello redondo con ribete y la palabra «bebé»
    c.strokeStyle = '#8fb6cf'; c.lineWidth = 14; c.beginPath(); c.arc(w / 2, -30, 110, .35, Math.PI - .35); c.stroke();
    texto(c, 'bebé', w / 2, h * .55, 84, '#ffffff', { borde: '#5f93b8', bw: 6 });
    moteado(c, w, h, 260, ['#ffffff', '#9fc0d6'], 2.2, 9, [.3, .7]);      // motas del uso
    mancha(c, w * .7, h * .78, 38, '#c8a060', .35, 21);                      // mancha vieja
    const gr = c.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * .7); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(240,240,230,.22)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);   // desteñido en los bordes
  });
  const mTela = mt('body-tela', () => std({ map: tela, roughness: .95, side: THREE.DoubleSide }));
  const mCanto = mt('body-canto', () => std({ color: 0x86b3d2, roughness: .95 }));
  // bulto doblado: caja blanda con la cara de arriba ondulada
  const bulto = ge('body-bulto', () => { const q = new THREE.BoxGeometry(W, .022, D, 14, 2, 12), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ex = Math.abs(x) / (W / 2), ez = Math.abs(z) / (D / 2);
      const bord = Math.max(ex, ez), baja = y > 0 ? (bord > .85 ? (bord - .85) * .05 : 0) : 0;
      p.setY(i, y - baja + (y > 0 ? (ruido3(x * 50, 1, z * 50) - .5) * .004 : 0) + .011); p.setX(i, x * (1 + (ruido3(z * 40, 2, 0) - .5) * .04)); }
    q.computeVertexNormals(); return q; });
  g.add(M(bulto, [mCanto, mCanto, mTela, mCanto, mCanto, mCanto]));
  // mangas dobladas encima, a los lados, y los broches de la entrepierna asomando
  const manga = ge('body-manga', () => { const q = new THREE.BoxGeometry(.045, .007, .03, 4, 1, 3), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (ruido3(p.getX(i) * 60, 0, p.getZ(i) * 60) - .5) * .003); q.computeVertexNormals(); return q; });
  for (const s of [-1, 1]) { const m = M(manga, mTela, s * .045, .0255, -.03); m.rotation.y = s * .5; g.add(m); }
  const lengueta = M(ge('body-leng', () => new THREE.BoxGeometry(.05, .004, .03)), mTela, 0, .002, D / 2 + .012); g.add(lengueta);
  for (const x of [-.014, 0, .014]) g.add(M(ge('body-broche', () => new THREE.CylinderGeometry(.0028, .0028, .0025, 12)), mt('broche', () => std({ color: 0xe2e4e8, metalness: 1, roughness: .3 })), x, .0045, D / 2 + .02));
  g.rotation.y = .25;
  return g;
}

/* hojas secas y una flor marchita */
function hojas() {
  const g = new THREE.Group();
  const hojaTex = (clave, base, borde) => lz(clave, 256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.beginPath(); c.moveTo(w / 2, 8); c.bezierCurveTo(w * .95, h * .25, w * .9, h * .7, w / 2, h - 30); c.bezierCurveTo(w * .1, h * .7, w * .05, h * .25, w / 2, 8); c.closePath();
    const gr = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * .55); gr.addColorStop(0, base); gr.addColorStop(1, borde); c.fillStyle = gr; c.fill();
    c.save(); c.clip(); moteado(c, w, h, 50, ['#5a3510', '#3e2508', '#a06a2a'], 6, clave.length * 7, [.2, .5]); c.restore();
    c.strokeStyle = 'rgba(70,40,10,.7)'; c.lineWidth = 4; c.beginPath(); c.moveTo(w / 2, 12); c.lineTo(w / 2, h - 4); c.stroke();
    c.lineWidth = 2; for (let k = 1; k < 7; k++) { const y = 20 + k * 30; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w / 2, y); c.quadraticCurveTo(w / 2 + s * 40, y - 6, w / 2 + s * (70 - Math.abs(k - 3.5) * 8), y - 30); c.stroke(); } }
  });
  const hoja = (tex, x, z, ry, s, curl, semilla) => {
    const q = new THREE.PlaneGeometry(.06, .07, 8, 10).rotateX(-Math.PI / 2), p = q.attributes.position, r = azar(semilla);
    for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i); p.setY(i, .002 + curl * ((px / .03) ** 2 * .007 + Math.max(0, -pz / .035) ** 2 * .009 + Math.max(0, pz / .035) ** 3 * .004) + (r() - .5) * .001); }
    q.computeVertexNormals();
    const o = M(q, mt('hoja-' + tex.uuid, () => std({ map: tex, alphaTest: .5, roughness: .85, side: THREE.DoubleSide })), x, 0, z); o.rotation.y = ry; o.scale.setScalar(s); o.castShadow = false; g.add(o);   // sin sombra: el recorte de la hoja no llega a la sombra
  };
  const t1 = hojaTex('hoja1', '#c8892e', '#7a4a14'), t2 = hojaTex('hoja2', '#a8742c', '#5e3a10'), t3 = hojaTex('hoja3', '#b7a040', '#7a5a1a');
  hoja(t1, -.04, .02, .4, 1, .55, 1); hoja(t2, .03, .035, -1.1, .9, .8, 2); hoja(t3, .0, -.03, 2.2, .85, .4, 3); hoja(t1, .055, -.02, 3.6, .7, 1, 4);
  // flor marchita: tallo arqueado y cabeza caída, pétalos opacos y arrugados
  const tallo = new THREE.CatmullRomCurve3([[-.07, .003, -.01], [-.03, .012, -.02], [.0, .02, -.035], [.02, .018, -.05], [.03, .008, -.06]].map(v => new THREE.Vector3(...v)));
  g.add(M(ge('flor-tallo', () => new THREE.TubeGeometry(tallo, 20, .0022, 6, false)), mt('flor-tallo', () => std({ color: 0x6b6a2a, roughness: .8 }))));
  const hojita = M(ge('flor-hojita', () => { const q = new THREE.PlaneGeometry(.012, .028, 2, 4).translate(0, .014, 0), p = q.attributes.position; for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) * (1 - Math.abs(p.getY(i) - .014) * 50)); p.setZ(i, p.getY(i) * p.getY(i) * 20); } q.computeVertexNormals(); return q; }), mt('flor-hojita', () => std({ color: 0x7a6a28, roughness: .85, side: THREE.DoubleSide })), -.03, .013, -.02);
  hojita.rotation.set(-1.45, .5, .3); hojita.castShadow = false; g.add(hojita);
  const cabeza = new THREE.Group(); cabeza.position.set(.032, .012, -.062); cabeza.rotation.set(1.1, .3, 0);
  const petalo = ge('flor-petalo', () => { const q = arrugar(new THREE.SphereGeometry(.012, 10, 6, 0, 1, 0, 1.2), .25, 5, 4); q.scale(1, 1, .5); q.computeVertexNormals(); return q; });
  const mPet = mt('flor-petalo', () => std({ color: 0xb06a78, roughness: .8, side: THREE.DoubleSide }));
  for (let k = 0; k < 7; k++) { const pp = M(petalo, mPet); pp.rotation.set(.4, k / 7 * TAU, 0); cabeza.add(pp); }
  cabeza.add(M(ge('flor-centro', () => new THREE.SphereGeometry(.005, 10, 8)), mt('flor-centro', () => std({ color: 0x5a3a14, roughness: .9 })), 0, .009, 0));
  g.add(cabeza);
  // un pétalo caído en el piso
  const suelto = M(petalo, mPet, .05, .003, -.03); suelto.rotation.set(Math.PI / 2, 0, .8); g.add(suelto);
  return g;
}

/* papel higiénico usado: una bola blanca y blanda de papel arrugado (limpia a la vista) con una tira que cuelga */
function papelhig() {
  const g = new THREE.Group();
  const tex = lz('papelhig', 256, 256, (c, w, h) => {
    c.fillStyle = '#fbfaf7'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(180,175,165,.22)'; for (let y = 6; y < h; y += 16) for (let x = (y / 16 % 2) * 8 + 4; x < w; x += 16) { c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); }   // gofrado de puntos
    c.strokeStyle = 'rgba(160,155,145,.25)'; c.setLineDash([4, 5]); c.lineWidth = 2; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();     // línea de corte
  }, { rep: true });
  const m = mt('papelhig', () => std({ map: tex, roughness: .95, side: THREE.DoubleSide }));
  const bola = ge('papelhig-bola', () => { const q = new THREE.IcosahedronGeometry(.032, 4), p = q.attributes.position, v = new THREE.Vector3();
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(); uv[i * 2] = (Math.atan2(n.z, n.x) / TAU + .5) * 3; uv[i * 2 + 1] = (n.y * .5 + .5) * 2;
      const f = 1 + (ruido3(n.x * 2.6 + 3, n.y * 2.6, n.z * 2.6) - .5) * .5 + (ruido3(n.x * 6, n.y * 6 + 2, n.z * 6) - .5) * .22 + (Math.abs(Math.sin(n.x * 11 + n.y * 5 + n.z * 7)) - .5) * .06;
      v.multiplyScalar(f); v.y = v.y < 0 ? v.y * .55 : v.y * .85; p.setXYZ(i, v.x * 1.1, v.y + .019, v.z); }
    q.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); q.computeVertexNormals(); return q; });     // caras suaves: papel blando, no tieso como la servilleta
  g.add(M(bola, m));
  // una tira que se suelta de la bola y cae ondulada al piso, con borde rasgado
  const tira = ge('papelhig-tira', () => { const q = new THREE.PlaneGeometry(.04, .07, 6, 12).translate(0, -.035, 0), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), t = -y / .07;
      const ang = t * 1.5; p.setXYZ(i, x * (1 + t * .15) + Math.sin(t * 5) * .002, -Math.sin(ang) * .035 * (1 - t * .2), -(1 - Math.cos(ang)) * .045 + Math.sin(x * 120 + t * 4) * .002);
      if (t > .97) p.setZ(i, p.getZ(i) + (ruido3(x * 300, 1, 0) - .5) * .006); }
    q.computeVertexNormals(); return q; });
  const t = M(tira, m, .012, .034, .022); t.rotation.y = .5; g.add(t);
  return g;
}

/* tubo de cartón vacío del papel higiénico, acostado, con la costura en espiral y un resto de papel pegado */
function rollo() {
  const g = new THREE.Group(), R = .021, L = .098;
  const kraft = lz('rollo-kraft', 256, 256, (c, w, h) => {
    c.fillStyle = '#b8895a'; c.fillRect(0, 0, w, h); moteado(c, w, h, 500, ['#a87a4c', '#c99c6c', '#9a6e42'], 2, 8, [.2, .5]);
    c.strokeStyle = 'rgba(80,50,25,.55)'; c.lineWidth = 3; for (let k = -2; k < 3; k++) { c.beginPath(); c.moveTo(k * w / 2, h); c.lineTo(k * w / 2 + w, 0); c.stroke(); }   // costura en espiral
    c.fillStyle = 'rgba(255,255,250,.9)'; c.save(); c.translate(w * .3, h * .6); c.rotate(-.78); c.fillRect(-60, -6, 120, 12); c.restore();                       // tira de papel pegada con goma
  });
  const mExt = mt('rollo-ext', () => std({ map: kraft, roughness: .9 }));
  const mInt = mt('rollo-int', () => std({ color: 0x8e6640, roughness: .95, side: THREE.BackSide }));
  const tubo = ge('rollo-tubo', () => new THREE.CylinderGeometry(R, R, L, 36, 1, true));
  const T = new THREE.Group(); T.add(M(tubo, mExt)); const ti = M(tubo, mInt); ti.scale.set(.96, 1, .96); T.add(ti);
  const canto = ge('rollo-canto', () => new THREE.RingGeometry(R * .96, R, 36).rotateX(-Math.PI / 2));
  const mCanto = mt('rollo-canto', () => std({ color: 0x9a7046, roughness: .9, side: THREE.DoubleSide }));
  T.add(M(canto, mCanto, 0, L / 2, 0)); T.add(M(canto, mCanto, 0, -L / 2, 0));
  T.rotation.z = Math.PI / 2; T.rotation.x = .02; T.scale.set(1, 1, .93);      // un poco aplastado por el peso
  const G = new THREE.Group(); G.add(T); G.position.y = R * .95; G.rotation.y = .55; g.add(G);
  return g;
}

export const MODELOS = {
  pet, lata, jugo, frasco, carton, banano, huevo, sobras, servilleta, papas, yogur, aceite, pilas, bombillo, medicamentos,
  popo, arena, latagato, labial, champu, jabon, juguete, juguetepilas, ropa, hojas, papelhig, rollo,
  juguetemetal, juguetemadera, kumis, condon, toalla, panal, gasa, curita, cepillo, jabonpedazo, cuchilla,
};

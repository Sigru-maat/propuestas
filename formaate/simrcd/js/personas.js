/* Personas de la obra y de la oficina: cuerpo con proporciones reales (1,60 a 1,82 m), ropa de obra según el rol
   (casco con ala y nervio, chaleco reflectivo con cintas, botas, guantes), cara pintada en la piel y herramientas en la mano.
   Animaciones: caminar (cadera, hombros y brazos en contrafase, rodilla que se dobla en el vuelo), hablar, señalar, mirar,
   cargar, martillar, palear, agacharse, operar, sentarse, escribir y firmar; las poses se mezclan suave al cambiar.
   Los pies quedan siempre en el piso: la altura de la cadera sale del largo de las piernas en cada cuadro.
   Caminan por la grilla de caminos y se esperan entre sí: nadie atraviesa a nadie.
   Cada parte del cuerpo es una sola malla por material (geometrías fundidas con color por vértice): pocas llamadas de dibujo. */
import { THREE, mat, ruta, libreEn, NAV, BufferGeometryUtils } from './geo.js';
import { AGENTES, seg, ESCALA, R as R_SIM } from './sim.js';
import { etiqueta, MOVIL } from './motor.js';
import { circulos } from './vehiculos.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { S } from './estado.js';

const PIEL = [0xc68d64, 0xa06a46, 0xdcae8c, 0x7b4d32, 0xe4bf9e, 0xb57c55];
const PELO = [0x231a13, 0x3a281b, 0x121010, 0x5a4330, 0x7d756c];
/* rol: casco, chaleco, camisa, pantalón (convención de la obra; por validar).
   g: género del personaje cuando es siempre el mismo (la directora de la oficina es la misma en la obra); pm: probabilidad de que
   sea mujer cuando el rol lo ocupa cualquiera de la cuadrilla. nf: cómo se nombra el rol si es mujer.
   Oficina (etapa 0): directora y ingeniera de suelos, arquitecto y compras → mitad y mitad, sin contar al jugador. */
export const ROLES = {
  director:   { n: 'Director de obra', nf: 'Directora de obra', g: 'mujer', casco: 0xf4f4f0, chaleco: 0x1e3a5f, camisa: 0xdfe8f1, pant: 0x3a4250, oficina: { camisa: 0xdde7f2, pant: 0x2e3440, saco: 0x2c3442 } },
  residente:  { n: 'Tú · residente ambiental', casco: 0x4f8a2c, chaleco: 0xb8e04a, camisa: 0xf2f2ee, pant: 0x2f3b4c, oficina: { camisa: 0xffffff, pant: 0x30394a } },
  arquitecto: { n: 'Arquitecto', nf: 'Arquitecta', g: 'hombre', casco: 0xf4f4f0, chaleco: 0xe8762c, camisa: 0x2b2b2b, pant: 0x2a2a2a, oficina: { camisa: 0x2b2b2b, pant: 0x4a4038 } },
  suelos:     { n: 'Ingeniero de suelos', nf: 'Ingeniera de suelos', g: 'mujer', casco: 0xf4f4f0, chaleco: 0xe8762c, camisa: 0x7c8f6a, pant: 0x4a4a3e, oficina: { camisa: 0x9db0c8, pant: 0x5a5246 } },
  compras:    { n: 'Compras', g: 'hombre', casco: 0xf4f4f0, chaleco: 0xe8762c, camisa: 0xe9d7d0, pant: 0x3a3a46, oficina: { camisa: 0xe7c9c0, pant: 0x2e2e3a } },
  maestro:    { n: 'Maestro de obra', nf: 'Maestra de obra', g: 'hombre', casco: 0xe8762c, chaleco: 0xe8d23a, camisa: 0x4d5d74, pant: 0x2f3d55 },
  sst:        { n: 'Profesional SST', g: 'mujer', casco: 0xc8302a, chaleco: 0xe8d23a, camisa: 0xf0f0ea, pant: 0x2f3b4c },
  contratista:{ n: 'Contratista del cerramiento', g: 'hombre', casco: 0x1d6fb8, chaleco: 0xe8762c, camisa: 0x5f6b77, pant: 0x2f3d55 },
  almacenista:{ n: 'Almacenista', g: 'hombre', casco: 0xf4f4f0, chaleco: 0xe8d23a, camisa: 0x8a7f72, pant: 0x3c3a36 },
  obrero:     { n: 'Ayudante de obra', pm: .3, casco: 0xf2c230, chaleco: 0xe8d23a, camisa: 0x7a8b9c, pant: 0x34465e },
  topografo:  { n: 'Topógrafo', nf: 'Topógrafa', g: 'hombre', casco: 0xf4f4f0, chaleco: 0xe8762c, camisa: 0x9aa59a, pant: 0x3f4a3a },
  respel:     { n: 'Técnico de residuos peligrosos', nf: 'Técnica de residuos peligrosos', pm: .5, casco: 0xf4f4f0, chaleco: null, camisa: 0xf0f0ea, pant: 0xe6e6de, overol: true },
  operador:   { n: 'Operador', nf: 'Operadora', pm: .3, casco: 0xf2c230, chaleco: 0xe8762c, camisa: 0x4a5560, pant: 0x2c3540 },
  conductor:  { n: 'Conductor', nf: 'Conductora', pm: .2, casco: 0xf2c230, chaleco: 0xe8d23a, camisa: 0x5a6878, pant: 0x2e3846 },
  vigilante:  { n: 'Vigilante', g: 'mujer', casco: null, chaleco: null, camisa: 0x2f3e57, pant: 0x1f2633, gorra: 0x1f2633 },
  peaton:     { n: '', pm: .5, casco: null, chaleco: null },
};
/* nombres propios que usan las etapas: el personaje se ve como su nombre (si la etapa lo pone después de crearlo, se rehace) */
const NOMBRES = { 'Wilson': 'hombre', 'Jhon Fredy': 'hombre', 'Yeison': 'hombre', 'Óscar': 'hombre', 'Luz Marina': 'mujer', 'Cadenero': 'hombre', 'Topógrafo': 'hombre' };
/* cómo se nombra el rol de una persona según su género */
export const nombreRol = (rolId, genero) => { const r = ROLES[rolId]; return r ? (genero === 'mujer' && r.nf) || r.n : ''; };
/* el residente (el jugador) se ve como escogió en el menú: 'mujer', 'hombre' o 'neutro' (prefiero no decir) */
const aparienciaJugador = () => { const a = S.param?.apariencia; return a === 'mujer' || a === 'hombre' ? a : 'neutro'; };

/* ---------- materiales compartidos (color por vértice) ---------- */
const TELA = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0 });
const BRILLO = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .02, envMapIntensity: 1.2 });
/* alta visibilidad: el color fluorescente y la cinta reflectiva brillan un poco con su propio color, como de día bajo el sol */
const HIVIS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .68, metalness: 0 });
HIVIS.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * 0.2;'); };
HIVIS.customProgramCacheKey = () => 'hivis-personas';
const MADERA = mat({ color: 0x9a7048, roughness: .7 }), ACERO = mat({ color: 0x8d9398, roughness: .38, metalness: .75 }), NEGRO = mat({ color: 0x1d1f21, roughness: .5 });
const SEG = MOVIL ? 8 : 12;
/* ropa de trabajo común en obra: camisas de dril, camisetas y pantalones de jean o dril */
const CAMISAS_OBRA = [0x7a8b9c, 0x3f5a7a, 0xb9ae96, 0x7e3a33, 0x55603f, 0x2f3134, 0xd9d4c6, 0x9a5a2e, 0x4b6a8a, 0x8c8f93];
const PANT_OBRA = [0x34465e, 0x2a3a52, 0x43566e, 0x3a3a3c, 0x4e4636, 0x5b5446];
/* volumen: de lejos (cámara isométrica) la figura tiene que leerse con cuerpo, no como un alfiler.
   Piernas, brazos y tronco algo más gruesos que el maniquí base; en la obra, además, un poco más de presencia en total */
const G_PIERNA = [1.17, 1, 1.15], G_BRAZO = [1.15, 1, 1.15], G_TORSO = [1.11, 1, 1.07], PRESENCIA = 1.08;              // segmentos de cada cilindro del cuerpo (en celular, más liviano)

/* cara pintada sobre la cabeza: ojos, cejas, nariz, boca y sombras suaves. Una textura por tono de piel, pelo y tipo de rostro.
   mujer: cejas más finas y arqueadas, línea de pestañas marcada y labios con su color natural (sin maquillaje); el resto, igual */
const CARAS = new Map();
function cara(piel, pelo, tipo = 'hombre') {
  const k = piel + '_' + pelo + '_' + tipo; if (CARAS.has(k)) return CARAS.get(k);
  const fem = tipo === 'mujer';
  const W = 256, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const P = new THREE.Color(piel), hx = '#' + P.getHexString(), osc = '#' + P.clone().multiplyScalar(.72).getHexString(), cal = '#' + P.clone().lerp(new THREE.Color(0xd06a5a), fem ? .27 : .22).getHexString();
  g.fillStyle = hx; g.fillRect(0, 0, W, H);
  const cx = 64;                         // el frente de la cabeza (u = 0,25)
  const rg = (x, y, r, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; };
  rg(cx - 17, 74, 12, cal, .55); rg(cx + 17, 74, 12, cal, .55);                 // mejillas
  rg(cx - 15, 60, 9, osc, .45); rg(cx + 15, 60, 9, osc, .45);                   // cuencas
  rg(cx, 72, fem ? 5 : 6, osc, fem ? .28 : .35);                                  // sombra de la nariz
  const PE = '#' + new THREE.Color(pelo).getHexString();
  for (const l of [-1, 1]) {
    g.fillStyle = '#f3efe8'; g.beginPath(); g.ellipse(cx + l * 14, 60, 5, 2.6, 0, 0, Math.PI * 2); g.fill();                   // blanco del ojo
    g.fillStyle = '#2a1d14'; g.beginPath(); g.ellipse(cx + l * 14 - l * .5, 60, 2.8, 2.6, 0, 0, Math.PI * 2); g.fill();        // iris
    g.fillStyle = '#0d0907'; g.beginPath(); g.arc(cx + l * 14 - l * .5, 60, 1.2, 0, Math.PI * 2); g.fill();
    if (fem) {                                                                                                                   // pestañas: línea oscura y un remate hacia afuera
      g.strokeStyle = '#1c1410'; g.lineWidth = 1.9; g.beginPath(); g.ellipse(cx + l * 14, 60, 5.4, 3, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      g.lineWidth = 1.3; g.beginPath(); g.moveTo(cx + l * 19, 58.6); g.lineTo(cx + l * 21, 57.2); g.stroke();
      g.strokeStyle = PE; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + l * 8.5, 53); g.quadraticCurveTo(cx + l * 15, 49.2, cx + l * 20.5, 53.2); g.stroke();   // ceja
    } else {
      g.strokeStyle = osc; g.lineWidth = 1.3; g.beginPath(); g.ellipse(cx + l * 14, 60, 5.3, 3, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();   // párpado
      g.strokeStyle = PE; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + l * 8, 53.5); g.quadraticCurveTo(cx + l * 14, 51, cx + l * 20, 54); g.stroke();   // ceja
    }
  }
  if (fem) {                             // labios: arco superior suave e inferior más lleno, con el tono natural de la piel
    const lab = '#' + P.clone().lerp(new THREE.Color(0xa84f4c), .42).getHexString();
    g.fillStyle = lab; g.beginPath(); g.moveTo(cx - 7, 85); g.quadraticCurveTo(cx - 3, 82.6, cx, 83.8); g.quadraticCurveTo(cx + 3, 82.6, cx + 7, 85);
    g.quadraticCurveTo(cx, 90.5, cx - 7, 85); g.fill();
    g.strokeStyle = '#' + P.clone().lerp(new THREE.Color(0x5a2220), .5).getHexString(); g.lineWidth = 1.1; g.beginPath(); g.moveTo(cx - 6.5, 85.2); g.quadraticCurveTo(cx, 86.4, cx + 6.5, 85.2); g.stroke();
  } else {
    g.strokeStyle = '#' + P.clone().lerp(new THREE.Color(0x6a2a24), .45).getHexString(); g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - 7, 85); g.quadraticCurveTo(cx, 87.5, cx + 7, 85); g.stroke();                                   // boca
    rg(cx, 89.5, 5, osc, .3);                                                                                                   // labio inferior
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: .62 }); CARAS.set(k, m); return m;
}

/* ---------- piezas: geometrías con color por vértice que se funden por material ---------- */
const V2 = (r, y) => new THREE.Vector2(Math.max(0, r), y);
/* miembro redondeado que baja desde el origen: radio r0 arriba, r1 abajo, largo L */
function miembro(r0, r1, L, seg = SEG) {
  const p = [V2(0, -L - r1 * .55), V2(r1 * .72, -L - r1 * .4), V2(r1, -L - r1 * .05), V2((r0 + r1) / 2 * 1.04, -L * .5), V2(r0, -r0 * .1), V2(r0 * .72, r0 * .45), V2(0, r0 * .6)];
  return new THREE.LatheGeometry(p, seg);
}
const torno = (perfil, seg = SEG + 4) => new THREE.LatheGeometry(perfil.map(([r, y]) => V2(r, y)), seg);
const POLVO = new THREE.Color(0x9b8768);
const hash = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
const c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
/* color por vértice: oclusión suave (lo que mira abajo queda en sombra), grano de la tela y polvo de obra.
   polvo = [y donde empieza, y donde es máximo, cantidad] en coordenadas de la parte, o un número (polvo parejo) */
function pieza(g, color, M = 'tela', x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, uvFija = null, polvo = 0, ao = true } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  let gg = g.index ? g.toNonIndexed() : g.clone(); gg.applyMatrix4(m);
  for (const a of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv'].includes(a)) gg.deleteAttribute(a);
  if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(gg.attributes.position.count * 2), 2));
  if (uvFija) { const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uvFija[0], uvFija[1]); }
  const col = new THREE.Color(color ?? 0xffffff), n = gg.attributes.position.count, a = new Float32Array(n * 3);
  const pos = gg.attributes.position, nor = gg.attributes.normal, tela = M !== 'piel' && color != null, c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    c.copy(col);
    if (tela) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      let pd = typeof polvo === 'number' ? polvo : polvo[2] * c01((polvo[0] - py) / (polvo[0] - polvo[1]));
      if (pd > 0) { pd *= .55 + .9 * hash(Math.floor(px * 28), Math.floor(py * 28), Math.floor(pz * 28)); c.lerp(POLVO, c01(pd)); }
      let k = 1 + (hash(px * 61, py * 61, pz * 61) - .5) * .06;
      if (ao && nor) k *= .76 + .24 * (nor.getY(i) * .5 + .5);
      c.multiplyScalar(k);
    }
    a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b;
  }
  gg.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return { g: gg, M };
}
/* funde las piezas de una parte del cuerpo: una malla por material */
function fundir(grupo, piezas, mats, esc = null) {
  if (esc) { const in_ = new THREE.Group(); in_.scale.set(...esc); grupo.add(in_); grupo = in_; }   // volumen extra en el marco del hueso (sin deformar al doblar)
  const por = new Map();
  for (const p of piezas) { if (!por.has(p.M)) por.set(p.M, []); por.get(p.M).push(p.g); }
  for (const [k, gs] of por) { const me = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(gs, false), mats[k]); me.castShadow = true; me.receiveShadow = true; grupo.add(me); }
}
const caj = (w, h, d, r = .012) => new THREE.BoxGeometry(w, h, d, 1, 1, 1).toNonIndexed();
const cajR = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, MOVIL ? 1 : 2, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));
const cil = (rt, rb, h, seg = SEG) => new THREE.CylinderGeometry(rt, rb, h, seg);
const esf = (r, ws = SEG + 2, hs = SEG - 2) => new THREE.SphereGeometry(r, ws, hs);
const UV_PIEL = [.75, .5];               // un punto de la nuca: piel lisa para cuello, manos, orejas y nariz

/* cabeza con mandíbula: la esfera se angosta abajo y adelante sale el mentón (en mujer, mandíbula más fina y mentón más corto) */
const CABEZAS = new Map();
function cabezaGeo(tipo = 'hombre') {
  if (CABEZAS.has(tipo)) return CABEZAS.get(tipo);
  const fem = tipo === 'mujer', neu = tipo === 'neutro';
  const g = new THREE.SphereGeometry(.105, MOVIL ? 18 : 28, MOVIL ? 14 : 20), p = g.attributes.position;
  const aj = fem ? .36 : neu ? .31 : .28, men = fem ? .05 : neu ? .08 : .1;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ab = Math.max(0, -y / .105);                                    // 0 en el ecuador, 1 en el mentón
    x *= (fem ? .78 : .8) * (1 - aj * ab * ab); z *= .92 * (1 - .12 * ab);
    if (z > 0) z *= 1 + men * ab;                                         // el mentón un poco adelante
    if (y > 0) y *= 1.02; else y *= fem ? 1.04 : 1.08;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); CABEZAS.set(tipo, g); return g;
}

/* sombra de contacto: una mancha suave bajo los pies que asienta a la persona en el piso (también se ve de lejos) */
let SOMBRA = null;
function sombraContacto() {
  if (!SOMBRA) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.86)'); gr.addColorStop(.4, 'rgba(0,0,0,.55)'); gr.addColorStop(.7, 'rgba(0,0,0,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const geo = new THREE.PlaneGeometry(.96, .76); geo.rotateX(-Math.PI / 2);
    SOMBRA = { m, geo };
  }
  const me = new THREE.Mesh(SOMBRA.geo, SOMBRA.m); me.position.y = .012; me.renderOrder = 1; me.raycast = () => {}; me.name = 'sombra-contacto';
  return me;
}

let NID = 0;
/* género con que nace una persona: el que le pidan (op.genero), el que escogió el jugador (residente), el de su nombre,
   el fijo del rol o, en las cuadrillas, uno variado (también hay mujeres en obra) */
function generoInicial(rolId, rol, s, nombre, genero) {
  if (genero === 'mujer' || genero === 'hombre' || genero === 'neutro') return genero;
  if (rolId === 'residente') return aparienciaJugador();
  if (nombre && NOMBRES[nombre]) return NOMBRES[nombre];
  if (rol.g) return rol.g;
  const pm = rol.pm ?? .3;
  if (pm >= .5) return s % 2 ? 'mujer' : 'hombre';         // mitad y mitad: dos que llegan juntos no son del mismo género
  return hash(s * .917 + 3.3, 4.2, s * .31 + 1.1) < pm ? 'mujer' : 'hombre';
}
/* arma el cuerpo (cadera, tronco, cabeza, piernas y brazos) según el rol y el género. Devuelve la cadera y las partes */
function cuerpo(rolId, oficina, s, gen) {
  const rol = ROLES[rolId] || ROLES.obrero;
  const fem = gen === 'mujer', neu = gen === 'neutro';
  const ropa = oficina && rol.oficina ? rol.oficina : rol;
  const deObra = !oficina && rolId !== 'peaton';
  const tonoPiel = PIEL[s % PIEL.length], tonoPelo = PELO[(s * 7 + 3) % PELO.length];
  const MATS = { tela: TELA, brillo: BRILLO, hivis: HIVIS, piel: cara(tonoPiel, tonoPelo, gen) };
  /* en una cuadrilla nadie viste igual: los roles de oficio (ayudante, operador, conductor…) varían camisa, pantalón,
     el tono del chaleco (nuevo o ya gastado), las mangas y la contextura; los roles que se reconocen por su ropa la conservan */
  const rnd = k => hash(s * 1.37 + k * 7.13, k * 3.1 + 1.7, s * .71 + k);
  const oficio = !oficina && ['obrero', 'operador', 'conductor', 'almacenista', 'contratista', 'maestro'].includes(rolId);
  const cCamisa = oficio && rolId !== 'maestro' ? CAMISAS_OBRA[Math.floor(rnd(1) * CAMISAS_OBRA.length)]
    : ropa.camisa ?? [0x8a9aa8, 0xb8574f, 0x5a7a5a, 0xd9c79a, 0x6a6aa0, 0xe8e2d6][s % 6];
  const cPant = oficio && rolId !== 'maestro' ? PANT_OBRA[Math.floor(rnd(2) * PANT_OBRA.length)] : ropa.pant ?? [0x2c3a52, 0x3a3a3a, 0x5a4c3c, 0x46556b][s % 4];
  const cChaleco = rol.chaleco == null ? null : oficio ? new THREE.Color(rol.chaleco).lerp(new THREE.Color(0x8a8458), .22 * rnd(3)).multiplyScalar(.94 + .1 * rnd(8)).getHex() : rol.chaleco;
  const remangado = oficio && rnd(4) < .42;      // mangas recogidas hasta el codo
  const prof = fem ? (oficio ? [1, .97, 1.05, 1.02][Math.floor(rnd(5) * 4)] : .98) : neu ? 1 : oficio ? [1, 1.1, .97, 1.16, 1.04][Math.floor(rnd(5) * 5)] : 1;   // contextura: unos más gruesos de tronco
  const cBota = rol.overol ? 0xe8e4d8 : oficina ? 0x2a1f19 : rolId === 'peaton' ? [0xeeeeea, 0x2a2a2e, 0x6a4a34][s % 3] : 0x4a3424;
  const cSuela = rolId === 'peaton' ? 0xf2f2ee : 0x1c1a18;
  const cGuante = rol.overol ? 0xe6c43a : 0x8b7b5c;
  const largo = !fem && !neu && s % 3 === 0;     // pelo largo recogido (hombres)
  const peinado = ['cola', 'mono', 'trenza'][Math.floor(rnd(9) * 3)];   // mujer: cola, moño o trenza (bajo el casco, recogido)
  const mangaCorta = rolId === 'peaton' && s % 2 === 0;
  // estatura variada: hombres 1,68 a 1,83 m; mujeres 1,56 a 1,68 m; neutro, media
  const alto = fem ? [.93, .955, .915, .945, .965, .925][s % 6] : neu ? [.97, .96, .98][s % 3] : [1, .965, 1.03, .985, 1.05, .975][s % 6];
  // contextura: hombros más angostos en mujer (la cadera se compensa abajo); neutro, media
  const ancho = (fem ? .91 : 1) * (neu ? .97 : oficio ? [1, 1.06, .96, 1.1, 1.0][Math.floor(rnd(6) * 5)] : [1, 1.04, .97, 1.06, .99][s % 5]);
  const sucio = deObra || rol.overol ? [.7, 1, .45, .85, 1.15][s % 5] : 0;   // cuánto polvo de obra trae encima

  const cadera = new THREE.Group(); cadera.position.y = .93 * alto; cadera.scale.setScalar(alto);
  // ---- piernas: muslo .43, pierna .41, del tobillo al piso .09 ----
  const pierna = (lado) => {
    const muslo = new THREE.Group(); muslo.position.set(lado * .088, -.03, 0); cadera.add(muslo);
    const mz = [pieza(torno([[0, -.455], [.04, -.452], [.054, -.43], [.06, -.35], [.07, -.2], [.08, -.08], [.086, -.01], [.08, .04], [.05, .07], [0, .075]], SEG), cPant, 'tela', 0, 0, 0, { polvo: [-.22, -.45, .2 * sucio] })];   // muslo con rodilla
    if (deObra && !rol.overol) mz.push(pieza(cajR(.024, .13, .1, .01), cPant, 'tela', lado * .066, -.24, -.005, { rz: lado * -.04, polvo: [-.2, -.3, .15 * sucio] }));   // bolsillo de carga
    fundir(muslo, mz, MATS, G_PIERNA);
    const rodilla = new THREE.Group(); rodilla.position.y = -.43; muslo.add(rodilla);
    const pz = [pieza(torno([[0, -.43], [.03, -.428], [.042, -.41], [.046, -.3], [.058, -.13], [.056, -.05], [.05, 0], [.03, .02], [0, .025]], SEG), cPant, 'tela', 0, 0, 0, { polvo: [-.05, -.42, .5 * sucio] })];   // pierna con pantorrilla
    if (deObra || rol.overol) pz.push(pieza(cil(.052, .055, .15), cBota, 'tela', 0, -.35, .002, { polvo: .3 * sucio }));             // caña de la bota
    fundir(rodilla, pz, MATS, G_PIERNA);
    const tobillo = new THREE.Group(); tobillo.position.y = -.41; rodilla.add(tobillo);
    const fz = [pieza(cajR(.1, .085, .25, .035), cBota, deObra ? 'tela' : 'brillo', 0, -.045, .045, { polvo: .35 * sucio }),
                pieza(cajR(.108, .028, .262, .012), cSuela, 'tela', 0, -.078, .046)];
    if (deObra) fz.push(pieza(cajR(.104, .05, .07, .022), cBota, 'brillo', 0, -.055, .14, { polvo: .3 * sucio }));                 // puntera
    fundir(tobillo, fz, MATS, [1.08, 1, 1.04]);
    return { muslo, rodilla, tobillo };
  };
  const PI = pierna(-1), PD = pierna(1);
  // ---- tronco: pelvis, cintura, pecho y hombros (sección elíptica) ----
  const tronco = new THREE.Group(); tronco.scale.x = ancho; cadera.add(tronco);
  const pt = [];
  const ELIP = { sz: .66 };
  pt.push(pieza(torno([[0, -.03], [.06, -.028], [.11, -.008], [.138, .03], [.149, .08], [.15, .12]]), cPant, 'tela', 0, 0, 0, { sz: .74, sx: fem && !(oficina && ropa.saco) ? 1.07 : 1 }));          // pelvis (en mujer, la cadera conserva su ancho)
  if (!rol.overol || oficina) pt.push(pieza(torno([[.149, .1], [.152, .1], [.152, .135], [.149, .135]]), oficina ? 0x1d1b1a : 0x2b2620, 'tela', 0, 0, 0, { sz: .73 }));   // cinturón
  if ((!oficina || !ropa.saco) && (!rol.overol || oficina)) pt.push(pieza(cajR(.05, .035, .012, .006), 0xa8a9a4, 'brillo', 0, .117, .112));    // hebilla
  const perfilTorso = [[.148, .1], [.145, .19], [.158, .29], [.178, .37], [.186, .41], [.178, .445], [.145, .48], [.09, .505], [.05, .515], [0, .52]];
  pt.push(pieza(torno(perfilTorso), cCamisa, 'tela', 0, 0, 0, ELIP));
  if (rol.overol && !oficina) {     // overol desechable con capucha y cremallera
    pt.push(pieza(caj(.012, .38, .01), 0xcfcfc8, 'tela', 0, .3, .112));
  }
  if (cChaleco && !oficina) {    // chaleco reflectivo: abierto adelante, dos cintas y tirantes
    const ch = cChaleco;
    pt.push(pieza(torno([[.155, .125], [.152, .19], [.165, .29], [.185, .37], [.192, .41], [.185, .445], [.153, .478], [.115, .497]], SEG + 6), ch, 'hivis', 0, 0, 0, ELIP));
    for (const [y, r] of [[.2, .158], [.3, .172]]) pt.push(pieza(torno([[r, y], [r + .006, y + .002], [r + .008, y + .032], [r + .002, y + .034]], SEG + 6), 0xd9dcda, 'hivis', 0, 0, 0, ELIP));
    pt.push(pieza(caj(.012, .32, .006), 0x2a2a28, 'tela', 0, .29, .114));                                                  // cierre del chaleco
    for (const l of [-1, 1]) pt.push(pieza(cajR(.07, .06, .02, .006), ch, 'hivis', l * .07, .16, .1, { ry: l * .35 }));       // bolsillos bajos
    pt.push(pieza(cajR(.04, .05, .016, .005), ch, 'hivis', .08, .375, .108, { ry: .4, rx: -.15 }));                            // bolsillo del pecho con esfero
    pt.push(pieza(cil(.005, .005, .05, 6), 0x1d4f9a, 'brillo', .072, .405, .112, { ry: .4 }));
  }
  if (oficina && ropa.saco) {       // saco abierto de quien dirige la obra (con corbata o con la blusa abierta en el cuello)
    pt.push(pieza(torno([[.156, .06], [.153, .2], [.166, .3], [.189, .38], [.195, .42], [.182, .46], [.152, .488], [.11, .508]], SEG + 6), ropa.saco, 'tela', 0, 0, 0, ELIP));   // holgado: la camisa no lo atraviesa en la espalda
    pt.push(pieza(caj(.07, .36, .01), cCamisa, 'tela', 0, .31, .118));                                       // camisa a la vista
    if (fem) pt.push(pieza(caj(.03, .05, .004), null, 'piel', 0, .47, .121, { uvFija: UV_PIEL }));            // escote en V de la blusa
    else pt.push(pieza(caj(.022, .26, .006), 0x7a2a2a, 'tela', 0, .33, .124));                               // corbata
  }
  if (oficina || rolId === 'peaton' || rolId === 'vigilante') {   // cuello de camisa
    pt.push(pieza(torno([[.058, .492], [.07, .5], [.068, .522], [.06, .53]]), cCamisa, 'tela', 0, 0, .006, { sz: .95 }));
  }
  pt.push(pieza(fem ? cil(.041, .047, .085) : cil(.046, .052, .085), null, 'piel', 0, .54, .006, { uvFija: UV_PIEL }));   // cuello
  fundir(tronco, pt, MATS, [G_TORSO[0], G_TORSO[1], G_TORSO[2] * prof]);
  // ---- cabeza ----
  // en mujer la cabeza no se angosta con los hombros: se compensa ese ajuste del tronco
  const cabeza = new THREE.Group(); cabeza.position.set(0, .655, .016); if (fem) cabeza.scale.set(1.1 / .91, 1.1, 1.1); else cabeza.scale.setScalar(1.12); tronco.add(cabeza);
  const pc = [pieza(cabezaGeo(gen), null, 'piel')];
  pc.push(pieza(fem ? cajR(.018, .036, .025, .009) : cajR(.021, .04, .028, .01), null, 'piel', 0, -.01, fem ? .086 : .088, { rx: .22, uvFija: UV_PIEL }));     // nariz
  for (const l of [-1, 1]) pc.push(pieza(esf(.022, 8, 6), null, 'piel', l * .084, -.004, -.004, { sx: .45, sy: 1.15, uvFija: UV_PIEL }));   // orejas
  const pelo = tonoPelo;
  /* pelo recogido de mujer, atrás en la nuca (sale bajo el ala del casco o de la gorra). dz: cuánto más atrás */
  const recogido = (y0, dz = 0) => {
    if (peinado === 'mono') { pc.push(pieza(esf(.043, 14, 10), pelo, 'tela', 0, y0 - .02, -.1 - dz, { sx: 1.05, sy: .85, sz: .82 })); pc.push(pieza(esf(.03, 10, 8), pelo, 'tela', 0, y0 + .012, -.088 - dz, { sx: 1.3, sz: .7 })); }
    else if (peinado === 'cola') { pc.push(pieza(esf(.03, 10, 8), pelo, 'tela', 0, y0, -.098 - dz, { sx: 1.1, sz: .8 })); pc.push(pieza(miembro(.029, .015, .15, 10), pelo, 'tela', 0, y0 - .008, -.106 - dz, { rx: .36, sx: 1.15, sz: .85 })); }
    else { for (let k = 0; k < 5; k++) pc.push(pieza(esf(.026 - k * .0025, 10, 8), pelo, 'tela', 0, y0 - .012 - k * .032, -.104 - dz - k * .013, { sx: 1.05, sy: 1.18, sz: .85 })); }   // trenza
  };
  if (rol.casco && !oficina) {
    const cc = rol.casco;
    pc.push(pieza(new THREE.SphereGeometry(.1, 18, 10, 0, Math.PI * 2, 0, Math.PI * .62), pelo, 'tela', 0, .012, -.008, { rx: -.5, sx: .86, sz: .98 }));   // pelo bajo el casco
    if (fem) recogido(-.03, .004);
    pc.push(pieza(torno([[.122, 0], [.124, .02], [.118, .06], [.1, .1], [.068, .128], [.03, .138], [0, .14]], 22), cc, 'brillo', 0, .036, -.004, { sx: .9, sz: 1.06 }));   // copa
    pc.push(pieza(torno([[.122, -.004], [.148, -.002], [.152, .007], [.124, .016]], 24), cc, 'brillo', 0, .032, .022, { sx: .92, sz: 1.2, rx: -.06 }));   // ala, más larga adelante (visera)
    const nervio = new THREE.TorusGeometry(.121, .0065, 6, 20, Math.PI * .6); nervio.rotateZ(Math.PI * .2); nervio.rotateY(Math.PI / 2);
    pc.push(pieza(nervio, cc, 'brillo', 0, .036, -.004, { sx: .9, sy: 1.13, sz: 1.08 }));                       // nervio sobre la copa
    pc.push(pieza(caj(.004, .07, .004), 0x262422, 'tela', .082, -.02, .02, { rz: .1 }));                         // barbuquejo
    pc.push(pieza(caj(.004, .07, .004), 0x262422, 'tela', -.082, -.02, .02, { rz: -.1 }));
  } else if (rol.gorra) {
    pc.push(pieza(new THREE.SphereGeometry(.104, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), rol.gorra, 'tela', 0, .022, 0, { sx: .86, sy: .9, sz: .98 }));
    pc.push(pieza(cajR(.13, .012, .09, .006), rol.gorra, 'tela', 0, .028, .115, { rx: -.12 }));
    pc.push(pieza(new THREE.SphereGeometry(.098, 16, 8, 0, Math.PI * 2, Math.PI * .3, Math.PI * .32), pelo, 'tela', 0, .0, -.01, { sx: .86, sz: .96 }));
    if (fem) recogido(-.02);
  } else if (fem) {               // sin casco: pelo que enmarca la cara (abierto adelante) hasta la mandíbula, y recogido atrás
    pc.push(pieza(new THREE.SphereGeometry(.112, 20, 12, 0, Math.PI * 2, 0, Math.PI * .5), pelo, 'tela', 0, .008, -.01, { rx: -.58, sx: .84, sy: 1.04, sz: .98 }));
    pc.push(pieza(new THREE.SphereGeometry(.108, 22, 12, Math.PI / 2 + 1.0, Math.PI * 2 - 2.0, Math.PI * .3, Math.PI * .36), pelo, 'tela', 0, .004, -.008, { sx: .92, sz: .97 }));
    recogido(-.01, .006);
  } else {
    pc.push(pieza(new THREE.SphereGeometry(.11, 20, 12, 0, Math.PI * 2, 0, Math.PI * .5), pelo, 'tela', 0, .006, -.012, { rx: -.62, sx: .82, sy: 1.04, sz: .97 }));
    if (largo) { pc.push(pieza(miembro(.036, .022, .15, 10), pelo, 'tela', 0, .02, -.1, { rx: .35 })); pc.push(pieza(esf(.035, 10, 8), pelo, 'tela', 0, .03, -.098)); }
  }
  if (rol.overol && !oficina) {     // media máscara con filtros (residuos peligrosos)
    pc.push(pieza(esf(.04, 14, 10), 0x34373a, 'brillo', 0, -.052, .072, { sx: 1.05, sy: .95, sz: .75 }));
    for (const l of [-1, 1]) pc.push(pieza(cil(.017, .017, .016, 12), 0xb8486e, 'brillo', l * .04, -.066, .086, { rx: Math.PI / 2, ry: l * .7 }));
    for (const l of [-1, 1]) pc.push(pieza(caj(.004, .006, .09), 0x262422, 'tela', l * .07, -.03, .02, { ry: l * .3 }));   // correas
  }
  fundir(cabeza, pc, MATS);
  // ---- brazos: hombro, brazo .28, antebrazo .245, mano ----
  // brazos: en mujer, más delgados (el tronco ya los acerca); el brazo no se adelgaza de más con el ancho del tronco
  const GB = fem ? [G_BRAZO[0] * .92 / .91, 1, G_BRAZO[2] * .92] : G_BRAZO;
  const brazo = (lado) => {
    const hombro = new THREE.Group(); hombro.position.set(lado * .2, .44, -.006); tronco.add(hombro);
    const ph = [pieza(esf(.06), cCamisa, 'tela', -lado * .008, -.01, 0, { sx: .95, sy: 1.05, sz: .95 }), pieza(miembro(.056, .044, .27), cCamisa)];
    if (cChaleco && !oficina) ph.push(pieza(esf(.064, 14, 8), cChaleco, 'hivis', -lado * .025, .006, 0, { sx: .85, sy: .5, sz: .95 }));   // hombrera del chaleco
    if (oficina && ropa.saco) ph[1] = pieza(miembro(.06, .049, .27), ropa.saco);
    fundir(hombro, ph, MATS, GB);
    const codo = new THREE.Group(); codo.position.y = -.28; hombro.add(codo);
    const pcd = [];
    if (mangaCorta) pcd.push(pieza(miembro(.042, .032, .24), null, 'piel', 0, 0, 0, { uvFija: UV_PIEL }));
    else if (remangado) {            // antebrazo al aire y la manga enrollada sobre el codo
      pcd.push(pieza(miembro(.041, .032, .24), null, 'piel', 0, 0, 0, { uvFija: UV_PIEL }));
      pcd.push(pieza(torno([[.044, -.035], [.053, -.03], [.055, 0], [.052, .03], [.044, .035]], SEG), cCamisa, 'tela', 0, -.012, 0, { ao: false }));
    }
    else pcd.push(pieza(miembro(.046, .036, .24), oficina && ropa.saco ? ropa.saco : cCamisa));
    fundir(codo, pcd, MATS, GB);
    const mano = new THREE.Group(); mano.position.y = -.25; codo.add(mano);
    const conGuante = deObra || rol.overol;
    const cm = conGuante ? cGuante : null, Mm = conGuante ? 'tela' : 'piel', uv = conGuante ? null : UV_PIEL;
    // la palma mira al cuerpo; los dedos se cierran hacia adentro y el pulgar queda adelante
    const pm = [pieza(cajR(.034, .085, .072, .015), cm, Mm, 0, -.045, 0, { uvFija: uv }),
                pieza(cajR(.03, .06, .066, .013), cm, Mm, -lado * .006, -.092, 0, { rz: lado * .22, uvFija: uv }),                // dedos (algo cerrados)
                pieza(cajR(.022, .05, .024, .01), cm, Mm, -lado * .012, -.05, .04, { rx: .35, rz: lado * .2, uvFija: uv })];   // pulgar
    if (conGuante) pm.push(pieza(cil(.044, .04, .05), cm, 'tela', 0, -.005, 0));                                   // puño del guante
    fundir(mano, pm, MATS, fem ? [1.02, .98, 1.02] : [1.1, 1.06, 1.1]);
    return { hombro, codo, mano };
  };
  const BI = brazo(-1), BD = brazo(1);
  return { cadera, alto, partes: { cadera, tronco, cabeza, PI, PD, BI, BD } };
}
/* rehace el cuerpo con otro género (p. ej. cuando la etapa le pone el nombre después de crearla, o el jugador cambia su apariencia):
   conserva posición, rumbo, etiquetas y lo que lleva en la mano */
function reconstruir(P, gen) {
  if (P.enMano) P.enMano.removeFromParent();
  for (const g of Object.values(P._herr)) g.removeFromParent(); P._herr = {};
  const vieja = P.partes.cadera; vieja.removeFromParent();
  vieja.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  const c = cuerpo(P.rol, P.escena === 'oficina', P.semilla, gen);
  P.raiz.add(c.cadera); P.partes = c.partes; P.alto = c.alto; P.genero = gen; P._p = null;
  if (P.enMano) c.partes.tronco.add(P.enMano);
}

export function persona(rolId, { oficina = false, semilla = null, nombre = null, genero = null } = {}) {
  const rol = ROLES[rolId] || ROLES.obrero, id = ++NID, s = semilla ?? id;
  const gen = generoInicial(rolId, rol, s, nombre, genero);
  const R = new THREE.Group(); R.name = 'persona-' + rolId;
  R.add(sombraContacto()); if (!oficina) R.scale.setScalar(PRESENCIA);
  const c = cuerpo(rolId, oficina, s, gen); R.add(c.cadera);

  const P = {
    id, rol: rolId, semilla: s, genero: gen, _generoFijo: !!genero || rolId === 'residente', _n: nombre || nombreRol(rolId, gen),
    raiz: R, anim: 'quieto', fase: Math.random() * 6, vel: 1.35, radio: .32, x: 0, z: 0, rumbo: 0, oculto: false,
    partes: c.partes, enMano: null, esperando: 0, etq: null, dice: null, alto: c.alto, _p: null, _herr: {},
    /* el nombre: si es un nombre propio conocido y no coincide con cómo se ve, se rehace el cuerpo */
    get n() { return this._n; },
    set n(v) { this._n = v; const g = NOMBRES[v]; if (g && g !== this.genero && !this._generoFijo) reconstruir(this, g); },
    poner(x, z, rumbo = this.rumbo) { this.x = x; this.z = z; this.rumbo = rumbo; this.rumboObj = null; R.position.set(x, R.position.y, z); R.rotation.y = rumbo; return this; },
    mirarA(x, z) { this.rumboObj = Math.atan2(x - this.x, z - this.z); },
    cargar(obj) { if (this.enMano) this.enMano.removeFromParent(); this.enMano = obj; if (obj) { obj.position.set(0, .3, .33); obj.rotation.set(0, 0, 0); this.partes.tronco.add(obj); } },
    soltar() { const o = this.enMano; this.enMano = null; if (o) o.removeFromParent(); return o; },
    nombre(html, clase = '') { if (this.etq) this.etq.quitar(); this.etq = html ? etiqueta(R, html, { clase, alto: 2.05, escena: this.escena }) : null; },
    async decir(t, s = 3.6) { if (this.dice) this.dice.quitar(); this.dice = etiqueta(R, `<b>${nombreRol(rolId, this.genero).replace('Tú · ', '') || this.n}</b>${t}`, { clase: 'dice', alto: oficina ? 1.75 : 2.15, escena: this.escena }); window.SIM_SONIDO?.murmullo(this, t); const prev = this.anim; if (prev === 'quieto' || prev === 'sentado') this.anim = prev === 'sentado' ? 'sentadoHabla' : 'hablar'; R_SIM.hablando++; try { await seg(s * ESCALA); } finally { R_SIM.hablando--; } if (this.dice) { this.dice.quitar(); this.dice = null; } if (this.anim === 'hablar' || this.anim === 'sentadoHabla') this.anim = prev; },
    escena: oficina ? 'oficina' : 'obra',
  };
  P.ir = (x, z, op = {}) => irA(P, x, z, op);
  R.userData.persona = P;
  return P;
}

/* ---------- herramientas en la mano (se crean la primera vez que hacen falta) ---------- */
function herramienta(P, tipo) {
  if (P._herr[tipo]) return P._herr[tipo];
  const g = new THREE.Group(); g.name = 'herr-' + tipo;
  const sh = o => { o.castShadow = true; o.receiveShadow = true; return o; };
  if (tipo === 'pala') {          // mango en el eje Y (de la mano de atrás hacia la hoja), hoja al final
    const m = sh(new THREE.Mesh(new THREE.CylinderGeometry(.016, .018, .98, 8), MADERA)); m.position.y = .44; g.add(m);
    const t = sh(new THREE.Mesh(new THREE.BoxGeometry(.12, .025, .025), NEGRO)); t.position.y = -.05; g.add(t);
    const cu = sh(new THREE.Mesh(new THREE.CylinderGeometry(.022, .03, .1, 8), ACERO)); cu.position.y = .95; g.add(cu);
    const h = sh(new THREE.Mesh(new THREE.BoxGeometry(.22, .27, .012), ACERO)); h.position.set(0, 1.11, .014); h.rotation.x = -.18; g.add(h);
    P.raiz.add(g);
  } else if (tipo === 'martillo') {   // en la mano derecha: el mango sale del puño hacia adelante
    const m = sh(new THREE.Mesh(new THREE.CylinderGeometry(.013, .016, .34, 8), MADERA)); m.rotation.x = Math.PI / 2; m.position.z = .14; g.add(m);
    const c = sh(new THREE.Mesh(new THREE.BoxGeometry(.04, .13, .042), ACERO)); c.position.set(0, .02, .3); g.add(c);
    g.position.set(0, -.07, .01); P.partes.BD.mano.add(g);
  } else if (tipo === 'tabla') {      // tabla de apuntes en la mano izquierda
    const b = sh(new THREE.Mesh(new THREE.BoxGeometry(.23, .31, .012), mat({ color: 0x6b4a32, roughness: .6 }))); g.add(b);
    const h = new THREE.Mesh(new THREE.PlaneGeometry(.2, .26), mat({ color: 0xf4f2ea, roughness: .9 })); h.position.z = .007; h.position.y = -.015; g.add(h);
    const p = sh(new THREE.Mesh(new THREE.BoxGeometry(.08, .03, .02), ACERO)); p.position.set(0, .15, .01); g.add(p);
    g.position.set(.06, -.1, .1); g.rotation.set(-1.15, 0, -.25); P.partes.BI.mano.add(g);
  }
  P._herr[tipo] = g; return g;
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
/* la pala va de la mano de atrás a la de adelante y sigue hasta el piso */
function ponerPala(P, g) {
  P.raiz.updateMatrixWorld(true);
  P.partes.BD.mano.localToWorld(_a.set(0, -.06, .01)); P.partes.BI.mano.localToWorld(_b.set(0, -.06, .01));
  P.raiz.worldToLocal(_a); P.raiz.worldToLocal(_b);
  _d.subVectors(_b, _a); if (_d.lengthSq() < 1e-4) return; _d.normalize();
  g.position.copy(_a).addScaledVector(_d, -.08); g.quaternion.setFromUnitVectors(_up, _d);
}

/* caminar a un punto por la grilla, esperando a quien esté adelante */
async function irA(P, x, z, { vel = null, final = 'quieto', mirar = null } = {}) {
  const mi = P._tok = (P._tok || 0) + 1; P._andando = true;   // una orden nueva reemplaza a la anterior (que termina sin colgarse)
  try {
  const v = vel || P.vel; let pts = ruta(P.x, P.z, x, z), k = 0, desvios = 0, ver = NAV.version; P._dest = [x, z]; P._pts = pts;
  P.anim = P.enMano ? 'cargarCaminar' : 'caminar';
  let reintentos = 0;
  while (!pts.length && reintentos++ < 30) { P.anim = 'quieto'; await seg(1); if (P._tok !== mi) return; pts = ruta(P.x, P.z, x, z); P._pts = pts; }   // sin camino por ahora: espera y vuelve a buscar
  while (k < pts.length) {
    if (NAV.version !== ver) { ver = NAV.version; const n = ruta(P.x, P.z, x, z); if (n.length) { pts = n; k = 0; P._pts = pts; } }   // algo nuevo se construyó: recalcular
    const [px, pz] = pts[k]; P._k = k;
    const dx = px - P.x, dz = pz - P.z, L = Math.hypot(dx, dz);
    if (L < .05) { k++; continue; }
    await new Promise(r => (P._sigs ||= []).push(r));   // espera al siguiente cuadro (lo resuelve animarPersonas)
    if (P._tok !== mi) return;
    const dt = P._dt; if (!dt) continue;
    const ux = dx / L, uz = dz / L; let bloqueo = null;
    for (const o of AGENTES) { if (o === P || o.oculto || (o.escena !== P.escena && !o.vehiculo)) continue;
      const cs = o.vehiculo ? circulos(o) : [[o.x, o.z, o.radio || .32]];
      for (const [cx, cz, r] of cs) { const ox = cx - P.x, oz = cz - P.z, ade = ox * ux + oz * uz, lat = Math.abs(ox * uz - oz * ux), lim = r + P.radio + .08;
        // en curso de choque: adelante, en el carril de paso y cerca
        if (ade > 0 && ade < lim + .3 && lat < lim && (o.vehiculo || P.id > o.id || o.anim !== 'caminar' && o.anim !== 'cargarCaminar')) { bloqueo = o; break; } }
      if (bloqueo) break; }
    if (bloqueo) {
      P.esperando += dt; P.anim = 'quieto';
      // si el que estorba está quieto (o la espera es larga), buscar otro camino rodeándolo; nunca atravesarlo
      const quieto = !bloqueo.vehiculo && bloqueo.anim !== 'caminar' && bloqueo.anim !== 'cargarCaminar';
      if ((quieto && P.esperando > .6) || P.esperando > 3) {
        P.esperando = 0; desvios++;
        const extra = AGENTES.filter(o => o !== P && !o.oculto && !o.vehiculo && o.escena === P.escena && Math.hypot(o.x - P.x, o.z - P.z) < 6).map(o => [o.x, o.z, (o.radio || .32) + .1]);
        if (bloqueo.vehiculo) for (const c of circulos(bloqueo)) extra.push(c);
        const nuevo = ruta(P.x, P.z, x, z, extra); if (nuevo.length) { pts = nuevo; k = 0; P._pts = pts; }
        if (desvios > 40) break;     // sin salida: se queda donde está (no atraviesa)
      }
      continue;
    }
    P.esperando = 0; P.anim = P.enMano ? 'cargarCaminar' : 'caminar';
    const paso = Math.min(L, v * dt); P.x += ux * paso; P.z += uz * paso; P.rumboObj = Math.atan2(ux, uz);
  }
  P.anim = final; if (mirar) P.mirarA(mirar[0], mirar[1]);
  } finally { if (P._tok === mi) P._andando = false; }
}

const lerpA = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
/* articulaciones que se mezclan (ángulos en radianes):
   m = muslo hacia adelante, r = rodilla doblada, t = tobillo extra, mz = pierna abierta; h = hombro (negativo = brazo adelante),
   hz = brazo abierto, hy = brazo girado, c = codo (negativo = doblado), w = muñeca; tx/ty/tz = tronco; ky/kz = cadera; cab/caby/cabz = cabeza;
   sent = 1 si está sentado (la cadera queda a la altura de la silla) */
const CLAVES = ['ml', 'mr', 'rl', 'rr', 'tl', 'tr', 'mzl', 'mzr', 'hl', 'hr', 'hlz', 'hrz', 'hly', 'hry', 'cl', 'cr', 'wl', 'wr', 'tx', 'ty', 'tz', 'ky', 'kz', 'cab', 'caby', 'cabz', 'sent', 'resp', 'fl', 'fr', 'pl', 'pr'];
const L1 = .43, L2 = .41, PIE = .09;
/* cómo se lleva la carga: con las dos manos por debajo (bulto al frente) o con la derecha a un lado (jalón, prisma, varilla) */
function agarrar(P, o) {
  const x = P.enMano ? P.enMano.position.x : 0;
  if (x > .1) { o.hr = -.3; o.cr = -.95; o.hrz = .08; o.pr = .4; o.hl = .05; o.cl = -.2; }
  else { o.hl = o.hr = -.42; o.cl = o.cr = -1.15; o.hlz = o.hrz = .16; o.hly = o.hry = .25; o.wl = o.wr = -.3; }
}
const suave = x => x * x * (3 - 2 * x);
function pose(P, t) {
  const o = {}; for (const k of CLAVES) o[k] = 0;
  const f = P.fase, i = P.id;
  o.hlz = .05; o.hrz = .05; o.cl = o.cr = -.12; o.fl = o.fr = 1; o.resp = Math.sin(t * 1.7 + i) * .5 + .5;
  switch (P.anim) {
    case 'caminar': case 'cargarCaminar': {
      const carga = P.anim === 'cargarCaminar', A = carga ? .3 : .38, sf = Math.sin(f), cf = Math.cos(f);
      // pierna izquierda adelante cuando sen(f) > 0; la rodilla se dobla en el vuelo (cuando la pierna avanza)
      o.ml = .04 + A * sf; o.mr = .04 - A * sf;
      o.rl = .1 + .78 * Math.pow(Math.max(0, cf), 1.6) + .12 * Math.max(0, -cf) * Math.max(0, sf); o.rr = .1 + .78 * Math.pow(Math.max(0, -cf), 1.6) + .12 * Math.max(0, cf) * Math.max(0, -sf);
      o.tl = -.25 * Math.max(0, sf) + .35 * Math.max(0, -sf) * Math.max(0, -cf); o.tr = -.25 * Math.max(0, -sf) + .35 * Math.max(0, sf) * Math.max(0, cf);   // talón al pisar, punta al despegar
      o.fl = 1 - .7 * Math.max(0, cf); o.fr = 1 - .7 * Math.max(0, -cf);   // en el vuelo el pie cuelga
      o.ky = .1 * sf; o.ty = -.17 * sf; o.kz = .035 * cf; o.tz = -.025 * cf;
      o.tx = carga ? -.04 : .06; o.cab = carga ? .08 : -.03; o.caby = .06 * sf;
      if (carga) agarrar(P, o);
      else { o.hl = .5 * sf; o.hr = -.5 * sf; o.cl = -.18 - .38 * Math.max(0, -sf); o.cr = -.18 - .38 * Math.max(0, sf); o.hlz = o.hrz = .1; }
      break; }
    case 'hablar': {
      const g = Math.sin(t * 2.6 + i), g2 = Math.sin(t * 1.7 + i * 2);
      o.hr = -.45 - .22 * g; o.cr = -1.15 - .2 * g2; o.hry = -.3; o.hrz = .12; o.wr = -.2;
      o.hl = -.15 - .2 * Math.max(0, g2); o.cl = -.5 - .3 * Math.max(0, g2); o.hly = .2;
      o.cab = Math.sin(t * 2.3 + i) * .06; o.caby = Math.sin(t * .9 + i) * .2; o.cabz = Math.sin(t * 1.3 + i) * .04;
      o.ml = .05; o.mr = -.04; o.rl = .12; o.rr = .04; o.ky = .05; o.kz = .03; o.ty = Math.sin(t * .8 + i) * .06; break; }
    case 'senalar':
      o.hr = -1.42; o.hrz = .25; o.hry = -.2; o.cr = -.04; o.wr = -.1; o.hl = .12; o.hlz = .45; o.cl = -1.3; o.hly = 1.8;   // mano izquierda en la cintura
      o.cab = -.04; o.caby = .1; o.ty = .14; o.ml = .1; o.rl = .12; o.mr = -.06; o.kz = -.03; break;
    case 'mirar':      // revisa con la tabla de apuntes
      o.cab = .32; o.caby = Math.sin(t * .6 + i) * .18; o.tx = .1; o.hl = -.85; o.cl = -1.15; o.hlz = -.04; o.wl = .1;
      o.hr = -.55 + Math.sin(t * 1.4 + i) * .05; o.cr = -1.1; o.hrz = -.05; o.hry = .4; o.ml = .04; o.rl = .1; o.mr = -.02; o.kz = .04; break;
    case 'martillar': {   // inclinado sobre el trabajo: el golpe baja rápido y el martillo sube lento
      const c = ((t * 1.5 + i * .37) % 1), sube = c < .72 ? suave(c / .72) : 1 - suave((c - .72) / .28);
      o.tx = .55; o.ty = .12; o.ml = .45; o.rl = .55; o.mr = -.12; o.rr = .35; o.mzl = .06; o.mzr = -.06;
      o.hr = -.55 - 1.25 * sube; o.cr = -.35 - .9 * sube; o.hrz = .12; o.wr = .3 - .5 * sube;
      o.hl = -.85; o.cl = -.35; o.hlz = .02; o.cab = .25; break; }
    case 'palear': {      // clava, levanta y bota hacia un lado
      const c = (t * .62 + i * .29) % 1, clava = suave(Math.min(1, c / .3)), alza = c < .3 ? 0 : c < .7 ? suave((c - .3) / .4) : 1 - suave((c - .7) / .3);
      o.ml = .55; o.rl = .6 + .15 * (1 - alza); o.mr = -.25; o.rr = .3; o.mzl = .1; o.mzr = -.12;
      o.tx = .6 - .35 * alza + .1 * clava * (1 - alza); o.ty = .35 - .55 * alza; o.tz = -.05;
      o.hl = -.95 + .2 * clava - .35 * alza; o.cl = -.25 - .35 * alza; o.hlz = -.05;
      o.hr = -.25 + .2 * clava - .6 * alza; o.cr = -1.05 + .15 * alza; o.hrz = -.18; o.hry = .3;
      o.cab = .3 - .2 * alza; o.caby = -.15; break; }
    case 'agachar': {     // en cuclillas, una rodilla más baja, las manos al piso
      o.ml = 1.45; o.rl = 2.15; o.mr = 1.05; o.rr = 2.25; o.mzl = .18; o.mzr = -.12; o.tr = .35;
      o.tx = .5; o.hl = o.hr = -.85; o.cl = o.cr = -.25; o.hlz = o.hrz = -.05; o.cab = .25; break; }
    case 'cargar': agarrar(P, o); o.tx = -.04; o.rl = .08; o.rr = .08; break;
    case 'operar': o.pl = o.pr = 1; o.hl = o.hr = -.75; o.cl = o.cr = -.95; o.hlz = o.hrz = -.08; o.tx = .12; o.cab = .12; o.ml = .2; o.rl = .25; o.mr = -.05; o.cl += Math.sin(t * 2 + i) * .06; break;
    case 'sentado': case 'sentadoHabla': case 'escribir': case 'firmar':
      o.sent = 1; o.ml = o.mr = 1.48; o.rl = o.rr = 1.42; o.mzl = .08; o.mzr = -.08; o.tl = o.tr = -.05; o.tx = -.06;
      o.hl = o.hr = -.5; o.cl = o.cr = -1.05; o.hlz = o.hrz = -.04; o.pl = o.pr = 1;
      if (P.anim === 'sentadoHabla') { o.hr = -.75 - Math.sin(t * 2.6 + i) * .22; o.cr = -1.3; o.hry = -.3; o.cab = Math.sin(t * 2.2 + i) * .07; o.caby = Math.sin(t * .8) * .22; o.tx = .02; }
      else if (P.anim === 'escribir') { o.hl = o.hr = -.72; o.cl = o.cr = -1.0 + Math.sin(t * 9 + i) * .05; o.cab = .3; o.tx = .14; }
      else if (P.anim === 'firmar') { o.hr = -.78; o.cr = -1.12 + Math.sin(t * 8) * .1; o.hry = Math.sin(t * 5) * .12; o.hl = -.66; o.cl = -1.0; o.cab = .38; o.tx = .2; }
      else { o.caby = Math.sin(t * .4 + i) * .25; o.cab = Math.sin(t * .7 + i) * .04; }
      break;
    default: {          // de pie: apoya más una pierna, respira y mira alrededor; cada quien con su postura y sus hábitos
      const ciclo = Math.floor(t / 8 + i * .37), lado = hash(i, ciclo, 3) < .5 ? 1 : -1, hi = k => hash(i * 1.3 + k, k * 2.7, i * .9) - .5;
      const abre = .045 + .05 * (hi(1) + .5);                                       // cada quien se para con los pies más o menos abiertos
      o.ml = .03 + .04 * hi(2) * lado; o.mr = .03 - .04 * hi(2) * lado; o.rl = lado > 0 ? .24 : .05; o.rr = lado > 0 ? .05 : .24; o.mzl = abre; o.mzr = -abre;
      o.kz = .055 * lado + Math.sin(t * .37 + i) * .012; o.tz = -.035 * lado; o.ty = Math.sin(t * .31 + i) * .06 + hi(3) * .14; o.tx = hi(4) * .06;
      o.hl = Math.sin(t * .7 + i) * .04; o.hr = -o.hl; o.hlz = o.hrz = .07 + .04 * (hi(5) + .5); o.cl = -.1 - .15 * (hi(6) + .5); o.cr = -.1 - .15 * (hi(7) + .5);
      o.cab = Math.sin(t * .5 + i) * .05 + hi(8) * .1; o.caby = Math.sin(t * .23 + i) * .35 + hi(9) * .3; o.cabz = hi(10) * .1;
      const habito = P.habito ?? (P.escena === 'oficina' || P.rol === 'peaton' ? 0 : Math.floor(hash(i * 1.7, ciclo, 9) * 8));
      if (habito === 1) { o.hl = o.hr = .12; o.hlz = o.hrz = .45; o.cl = o.cr = -1.3; o.hly = o.hry = 1.8; o.tx = -.03; }                       // manos en la cintura
      else if (habito === 2) { o.hl = -.3; o.hr = -.26; o.hlz = o.hrz = .1; o.cl = -1.75; o.cr = -1.85; o.hly = o.hry = 1.0; o.wl = o.wr = .2; o.pl = o.pr = .4; o.tx = -.04; }   // brazos cruzados
      else if (habito === 3) { o.hl = o.hr = .42; o.hlz = o.hrz = .06; o.cl = o.cr = -1.0; o.hly = o.hry = 2.0; o.tx = -.02; }              // manos atrás
      else if (habito === 4) { o.hl = .12; o.hlz = .45; o.cl = -1.3; o.hly = 1.8; o.kz = .07; o.rl = .05; o.rr = .26; o.tz = -.05; }     // una mano en la cintura, el peso en esa pierna
      else if (habito === 5) { o.hl = o.hr = -.12; o.hlz = o.hrz = .22; o.cl = o.cr = -.8; o.hly = o.hry = .9; o.wl = o.wr = .3; }        // pulgares en el cinturón
      else if (habito === 6) { o.hl = -.72; o.hlz = .0; o.cl = -1.5; o.hly = 1.15; o.wl = -.15; o.pl = .6; o.cab = .45; o.caby = -.12; }               // mira el reloj
      break;
    }
  }
  return o;
}
export function animarPersonas(lista, dtObra, t) {
  // separación mínima: si dos personas quedan muy juntas, se abren un poco (sin entrar a nada sólido)
  if (dtObra > 0) for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
    const a = lista[i], b = lista[j]; if (a.oculto || b.oculto || a.escena !== b.escena || a.escena === 'oficina') continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = a.radio + b.radio + .02;
    if (d < min && d > 1e-4) { const e = (min - d) / 2 + .005, ux = dx / d, uz = dz / d;
      if (libreEn(a.x - ux * e, a.z - uz * e)) { a.x -= ux * e; a.z -= uz * e; } if (libreEn(b.x + ux * e, b.z + uz * e)) { b.x += ux * e; b.z += uz * e; } }
  }
  for (const P of lista) {
    if (P.rol === 'residente') { const a = aparienciaJugador(); if (a !== P.genero) reconstruir(P, a); }   // el jugador puede cambiar su apariencia en el menú
    P._dt = dtObra; if (P._sigs && P._sigs.length) { const fs = P._sigs; P._sigs = []; for (const f of fs) f(); }
    const { cadera, tronco, cabeza, PI, PD, BI, BD } = P.partes, R = P.raiz;
    if (P.rumboObj != null) { P.rumbo = lerpA(P.rumbo, P.rumboObj, Math.min(1, dtObra * 10)); }
    R.position.x = P.x; R.position.z = P.z; R.rotation.y = P.rumbo;
    if (P.oculto && !R.visible) continue;
    const anda = P.anim === 'caminar' || P.anim === 'cargarCaminar';
    // cadencia según la velocidad real: unos 0,9 pasos dobles por segundo a 1,35 m/s
    if (dtObra > 0) P.fase += dtObra * (anda ? P.vel * (P.anim === 'cargarCaminar' ? 4.6 : 4.15) / (P.alto || 1) : 3);
    const o = pose(P, t);
    // mezcla suave hacia la pose (las transiciones entre animaciones no saltan)
    const k = dtObra > 0 ? 1 - Math.exp(-dtObra * (anda ? 16 : 7.5)) : .2;
    if (!P._p) { P._p = { ...o }; }
    const p = P._p; for (const c of CLAVES) p[c] += (o[c] - p[c]) * k;
    PI.muslo.rotation.set(-p.ml, 0, -p.mzl); PD.muslo.rotation.set(-p.mr, 0, p.mzr);
    PI.rodilla.rotation.x = p.rl; PD.rodilla.rotation.x = p.rr;
    // el pie queda plano en el piso salvo el talón y la punta al caminar
    PI.tobillo.rotation.x = (p.ml - p.rl) * p.fl + p.tl; PD.tobillo.rotation.x = (p.mr - p.rr) * p.fr + p.tr;
    BI.hombro.rotation.set(p.hl, p.hly, -p.hlz, 'XZY'); BD.hombro.rotation.set(p.hr, -p.hry, p.hrz, 'XZY');   // primero gira el brazo sobre su eje, luego lo abre y lo lleva adelante
    BI.codo.rotation.x = p.cl; BD.codo.rotation.x = p.cr; BI.mano.rotation.set(p.wl, p.pl * 1.4, 0); BD.mano.rotation.set(p.wr, -p.pr * 1.4, 0);   // p = palma hacia abajo
    cadera.rotation.set(0, p.ky, p.kz);
    tronco.rotation.set(p.tx, p.ty - p.ky, p.tz - p.kz * .6);
    tronco.scale.y = 1 + p.resp * .012; tronco.scale.z = 1 + p.resp * .02;
    cabeza.rotation.set(p.cab - p.tx * .45, p.caby - p.ty * .5, p.cabz);
    // altura de la cadera: la pierna más estirada toca el piso (sentado: sobre la silla)
    const hL = L1 * Math.cos(p.ml) * Math.cos(p.mzl) + L2 * Math.cos(p.ml - p.rl), hR = L1 * Math.cos(p.mr) * Math.cos(p.mzr) + L2 * Math.cos(p.mr - p.rr);
    const pie = Math.max(hL, hR) + PIE + .02 - .015 * Math.min(1, Math.abs(p.kz) * 20);
    const a = P.alto || 1;
    cadera.position.y = (pie * (1 - p.sent) + .565 * p.sent) * a;
    // los pies quedan bajo el cuerpo: si las piernas van adelante (cuclillas), la cadera se corre atrás
    const zL = L1 * Math.sin(p.ml) + L2 * Math.sin(p.ml - p.rl), zR = L1 * Math.sin(p.mr) + L2 * Math.sin(p.mr - p.rr);
    cadera.position.z = anda ? 0 : -((zL + zR) / 2) * .75 * a * (1 - p.sent);
    herramientas(P);
  }
}
/* muestra la herramienta de cada trabajo y la pone en su sitio */
function herramientas(P) {
  const libre = !P.enMano, an = P.anim;
  const quiere = libre && an === 'palear' ? 'pala' : libre && an === 'martillar' ? 'martillo' : libre && an === 'mirar' && P.escena === 'obra' && P.rol !== 'topografo' ? 'tabla' : null;
  for (const [k, g] of Object.entries(P._herr)) g.visible = k === quiere;
  if (!quiere) return;
  const g = herramienta(P, quiere); g.visible = true;
  if (quiere === 'pala') ponerPala(P, g);
}

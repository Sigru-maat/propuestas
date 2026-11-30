/* SepaR³a · la gente del edificio de Maat (frente «gente»).
   Personas con proporciones reales (1,56 a 1,84 m), ropa de Bogotá (oficina, casual, chaqueta y bufanda, delantal en la cocina
   y en la cafetería), cara pintada en la piel (ojos, cejas, nariz, boca, mejillas y barba) y pelo con varios peinados.
   Mitad mujeres y mitad hombres, con tonos de piel y de pelo variados.

   Cómo se arma una persona (versión propia y liviana de ../simrcd/js/personas.js):
   1) un esqueleto de grupos (cadera, piernas, tronco, cabeza y brazos) y piezas con color por vértice;
   2) se pone en su pose (sentada en su silla, de pie en el mesón, caminando…) con brazos por cinemática inversa hasta el teclado,
      la taza o el mesón, y piernas que llegan justas al piso;
   3) se «hornea»: cada pieza se funde en el hueso animado más cercano, una malla por material. Una persona sentada tecleando
      queda en unas 10 mallas; solo giran unos pocos grupos (cabeza, tronco, antebrazos).

   Contrato (lo usa js/3d/edificio-armar.js):
     poblar(K, ed) → { pisos: { casa, oficina, cafeteria }: THREE.Group (coordenadas locales del piso, y = 0 el piso),
                       calle: THREE.Group (coordenadas del mundo), animar(dt, t) }
   Nadie tapa los lugares de residuos ni el punto ecológico desde la cámara (isométrica, az = 45°, desde +x, +z):
   cada puesto se escogió fuera de la diagonal de cada lugar (o lejos, donde el rayo ya pasa por encima de la cabeza). */
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let THREE, BGU, MOVIL = false, SEG = 12;
/* presencia: un poco más grandes que la medida real para que se lean en la vista isométrica proyectada (como en Sim RCD) */
const PRESENCIA = 1.07;
let TELA, BRILLO, SOMBRA = null;
const CARAS = new Map(), CABEZAS = new Map();
export const ULTIMO = {};          // para revisar desde la página de prueba (quién tapa qué)

/* ---------- paletas ---------- */
const PIEL = { muyClara: 0xf1cdb0, clara: 0xe2b896, trigueña: 0xc99470, morena: 0xa8704a, oscura: 0x7e4e30, muyOscura: 0x5a3622 };
const PELO = { negro: 0x17110d, castOsc: 0x2c1e15, castano: 0x4a3222, castClaro: 0x7a5434, canoso: 0x9a958e, mono: 0xb08a50, vino: 0x4a1f1c };
const hash = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
const c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

/* ---------- cara pintada sobre la cabeza: ojos, cejas, nariz, boca, mejillas y, si la tiene, barba ---------- */
function cara(piel, pelo, fem, barba) {
  const k = [piel, pelo, fem, barba].join('_'); if (CARAS.has(k)) return CARAS.get(k);
  const W = 256, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const P = new THREE.Color(piel), hx = '#' + P.getHexString(), osc = '#' + P.clone().multiplyScalar(.7).getHexString();
  const cal = '#' + P.clone().lerp(new THREE.Color(0xd06a5a), fem ? .28 : .2).getHexString(), PE = '#' + new THREE.Color(pelo).getHexString();
  g.fillStyle = hx; g.fillRect(0, 0, W, H);
  const cx = 64;                                                    // el frente de la cabeza queda en u = 0,25
  const rg = (x, y, r, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; };
  rg(cx - 17, 74, 12, cal, .55); rg(cx + 17, 74, 12, cal, .55);  // mejillas
  rg(cx - 15, 60, 9, osc, .45); rg(cx + 15, 60, 9, osc, .45);    // cuencas
  rg(cx, 72, 6, osc, .32);                                          // sombra de la nariz
  if (barba) {                                                      // barba corta: mandíbula, mentón y bigote
    g.globalAlpha = barba === 'sombra' ? .28 : .82; g.fillStyle = PE;
    g.beginPath(); g.moveTo(cx - 30, 66); g.quadraticCurveTo(cx - 28, 100, cx, 104); g.quadraticCurveTo(cx + 28, 100, cx + 30, 66);
    g.lineTo(cx + 24, 70); g.quadraticCurveTo(cx + 18, 92, cx, 92); g.quadraticCurveTo(cx - 18, 92, cx - 24, 70); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(cx, 81, 10, 3.2, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx, 94, 9, 6, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  }
  for (const l of [-1, 1]) {
    g.fillStyle = '#f3efe8'; g.beginPath(); g.ellipse(cx + l * 14, 60, 5, 2.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1d14'; g.beginPath(); g.ellipse(cx + l * 14 - l * .5, 60, 2.8, 2.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0d0907'; g.beginPath(); g.arc(cx + l * 14 - l * .5, 60, 1.2, 0, Math.PI * 2); g.fill();
    g.lineCap = 'round';
    if (fem) {
      g.strokeStyle = '#1c1410'; g.lineWidth = 1.9; g.beginPath(); g.ellipse(cx + l * 14, 60, 5.4, 3, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      g.lineWidth = 1.3; g.beginPath(); g.moveTo(cx + l * 19, 58.6); g.lineTo(cx + l * 21, 57.2); g.stroke();
      g.strokeStyle = PE; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx + l * 8.5, 53); g.quadraticCurveTo(cx + l * 15, 49.2, cx + l * 20.5, 53.2); g.stroke();
    } else {
      g.strokeStyle = osc; g.lineWidth = 1.3; g.beginPath(); g.ellipse(cx + l * 14, 60, 5.3, 3, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      g.strokeStyle = PE; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx + l * 8, 53.5); g.quadraticCurveTo(cx + l * 14, 51, cx + l * 20, 54); g.stroke();
    }
  }
  if (fem) {
    const lab = '#' + P.clone().lerp(new THREE.Color(0xa84f4c), .42).getHexString();
    g.fillStyle = lab; g.beginPath(); g.moveTo(cx - 7, 85); g.quadraticCurveTo(cx - 3, 82.6, cx, 83.8); g.quadraticCurveTo(cx + 3, 82.6, cx + 7, 85); g.quadraticCurveTo(cx, 90.5, cx - 7, 85); g.fill();
  } else {
    g.strokeStyle = '#' + P.clone().lerp(new THREE.Color(0x6a2a24), .45).getHexString(); g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(cx - 7, 85); g.quadraticCurveTo(cx, 87.5, cx + 7, 85); g.stroke(); rg(cx, 89.5, 5, osc, .3);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: .62 }); CARAS.set(k, m); return m;
}

/* ---------- piezas con color por vértice (oclusión suave y grano de tela) ---------- */
const V2 = (r, y) => new THREE.Vector2(Math.max(0, r), y);
const torno = (perfil, seg = SEG + 4, p0 = 0, pl = Math.PI * 2) => new THREE.LatheGeometry(perfil.map(([r, y]) => V2(r, y)), seg, p0, pl);
function miembro(r0, r1, L, seg = SEG) {      // miembro redondeado que baja desde el origen
  return new THREE.LatheGeometry([V2(0, -L - r1 * .55), V2(r1 * .72, -L - r1 * .4), V2(r1, -L - r1 * .05), V2((r0 + r1) / 2 * 1.04, -L * .5), V2(r0, -r0 * .1), V2(r0 * .72, r0 * .45), V2(0, r0 * .6)], seg);
}
const caj = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cajR = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, MOVIL ? 1 : 2, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));
const cil = (rt, rb, h, seg = SEG) => new THREE.CylinderGeometry(rt, rb, h, seg);
const esf = (r, ws = SEG + 2, hs = SEG - 2) => new THREE.SphereGeometry(r, ws, hs);
const UV_PIEL = [.75, .5];                    // un punto de la nuca: piel lisa para cuello, manos, orejas y nariz
function pieza(geo, color, M = 'tela', x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, uvFija = null, ao = true } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m);
  for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (uvFija) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uvFija[0], uvFija[1]); }
  const col = new THREE.Color(color ?? 0xffffff), n = g.attributes.position.count, a = new Float32Array(n * 3);
  const pos = g.attributes.position, nor = g.attributes.normal, tela = M !== 'piel' && color != null, c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    c.copy(col);
    if (tela) { let k = 1 + (hash(pos.getX(i) * 61, pos.getY(i) * 61, pos.getZ(i) * 61) - .5) * .07; if (ao && nor) k *= .74 + .26 * (nor.getY(i) * .5 + .5); c.multiplyScalar(k); }
    a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return { g, M };
}

/* cabeza con mandíbula: la esfera se angosta abajo y adelante sale el mentón */
function cabezaGeo(fem) {
  const k = fem ? 'm' : 'h'; if (CABEZAS.has(k)) return CABEZAS.get(k);
  const g = new THREE.SphereGeometry(.105, MOVIL ? 18 : 28, MOVIL ? 14 : 20), p = g.attributes.position;
  const aj = fem ? .36 : .28, men = fem ? .05 : .1;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const ab = Math.max(0, -y / .105);
    x *= (fem ? .78 : .8) * (1 - aj * ab * ab); z *= .92 * (1 - .12 * ab); if (z > 0) z *= 1 + men * ab;
    y *= y > 0 ? 1.02 : (fem ? 1.04 : 1.08); p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); CABEZAS.set(k, g); return g;
}

/* mancha de sombra bajo los pies (asienta a la persona en el piso) */
function sombraContacto() {
  if (!SOMBRA) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.8)'); gr.addColorStop(.45, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const geo = new THREE.PlaneGeometry(.8, .62); geo.rotateX(-Math.PI / 2); SOMBRA = { m, geo };
  }
  const me = new THREE.Mesh(SOMBRA.geo, SOMBRA.m); me.position.y = .01; me.renderOrder = 1; me.raycast = () => {}; me.userData.sinAO = true; return me;
}

const porFuera0 = sp => sp.top === 'sueter' || sp.top === 'camiseta' || sp.top === 'polo' || sp.top === 'blusa';
/* ---------- el cuerpo ----------
   sp: { g: 'm'|'h', piel, pelo, peinado, alto, ancho, top: 'camisa'|'blusa'|'camiseta'|'sueter'|'polo',
         capa: null|'saco'|'chaqueta'|'cardigan', delantal, cTop, cCapa, cPant, falda, cZap, gafas, barba, bufanda, gorra, corbata } */
function cuerpo(sp) {
  const fem = sp.g === 'm', alto = sp.alto * PRESENCIA, ancho = sp.ancho ?? (fem ? .91 : 1);
  const piezas = [], H = {};
  const add = (hueso, p, esc) => { if (esc) p.g.scale(esc[0], esc[1], esc[2]); p.hueso = hueso; piezas.push(p); };
  const cPant = sp.cPant ?? 0x2e3440, cZap = sp.cZap ?? 0x2a1f19, cTop = sp.cTop ?? 0xdde7f2, cCapa = sp.cCapa, capa = sp.capa;
  const cMedia = sp.cMedia ?? (sp.falda ? new THREE.Color(sp.piel).multiplyScalar(.82).getHex() : cPant);
  const manga = capa ? cCapa : cTop, mangaCorta = sp.top === 'camiseta' || sp.top === 'polo';

  const cadera = new THREE.Group(); cadera.scale.setScalar(alto); H.cadera = cadera;
  // ---- piernas: muslo .43, pierna .41, tobillo al piso .09 ----
  const GP = fem ? [1.08, 1, 1.08] : [1.17, 1, 1.15];
  const pierna = lado => {
    const muslo = new THREE.Group(); muslo.position.set(lado * .088, -.03, 0); cadera.add(muslo);
    add(muslo, pieza(torno([[0, -.455], [.04, -.452], [.054, -.43], [.06, -.35], [.07, -.2], [.08, -.08], [.086, -.01], [.08, .04], [.05, .07], [0, .075]], SEG), sp.falda ? cMedia : cPant), GP);
    const rodilla = new THREE.Group(); rodilla.position.y = -.43; muslo.add(rodilla);
    add(rodilla, pieza(torno([[0, -.43], [.03, -.428], [.042, -.41], [.046, -.3], [.058, -.13], [.056, -.05], [.05, 0], [.03, .02], [0, .025]], SEG), sp.falda ? cMedia : cPant), GP);
    if (sp.botas) add(rodilla, pieza(cil(.052, .056, .17), cZap, 'brillo', 0, -.33, .002), GP);
    const tobillo = new THREE.Group(); tobillo.position.y = -.41; rodilla.add(tobillo);
    add(tobillo, pieza(cajR(.1, .085, .25, .035), cZap, 'brillo', 0, -.045, .045), [1.06, 1, 1.02]);
    add(tobillo, pieza(cajR(.108, .028, .262, .012), sp.cSuela ?? 0x1c1a18, 'tela', 0, -.078, .046), [1.06, 1, 1.02]);
    return { muslo, rodilla, tobillo };
  };
  H.PI = pierna(-1); H.PD = pierna(1);
  // ---- pelvis, falda y tronco ----
  const tronco = new THREE.Group(); tronco.scale.x = ancho; cadera.add(tronco); H.tronco = tronco;
  const GT = [1.11, 1, 1.07 * (sp.prof ?? 1)], ELIP = { sz: .66 };
  add(cadera, pieza(torno([[0, -.03], [.06, -.028], [.11, -.008], [.138, .03], [.149, .08], [.15, .12]]), sp.falda ?? cPant, 'tela', 0, 0, 0, { sz: .74, sx: fem ? 1.02 * ancho : ancho }), [GT[0], 1, GT[2]]);
  if (sp.falda) add(cadera, pieza(torno([[0, -.36], [.22, -.36], [.23, -.33], [.2, -.16], [.17, .02], [.155, .125]], SEG + 6), sp.falda, 'tela', 0, 0, 0, { sz: .78, sx: 1.05 * ancho }), [GT[0], 1, GT[2]]);
  const perfil = fem ? [[.142, .1], [.136, .2], [.152, .29], [.172, .36], [.18, .41], [.172, .445], [.14, .48], [.088, .505], [.05, .515], [0, .52]]
                     : [[.148, .1], [.145, .19], [.158, .29], [.178, .37], [.186, .41], [.178, .445], [.145, .48], [.09, .505], [.05, .515], [0, .52]];
  const pt = [];
  if (!sp.falda && !porFuera0(sp) && !capa) pt.push(pieza(torno([[.149, .1], [.152, .1], [.152, .135], [.149, .135]]), 0x1d1b1a, 'tela', 0, 0, 0, { sz: .73 }));   // cinturón
  const porFuera = porFuera0(sp) && !capa;
  pt.push(pieza(torno(porFuera ? [[.156, .06], [.158, .1], ...perfil.slice(1)] : perfil), cTop, 'tela', 0, 0, 0, ELIP));
  if (sp.top === 'sueter' && !capa) pt.push(pieza(torno([[.159, .05], [.162, .05], [.162, .09], [.159, .09]], SEG + 6), new THREE.Color(cTop).multiplyScalar(.82).getHex(), 'tela', 0, 0, 0, ELIP));   // resorte del suéter
  if (capa) {                       // saco, chaqueta o cárdigan abierto adelante
    pt.push(pieza(torno([[.156, capa === 'chaqueta' ? .08 : .04], [.153, .2], [.166, .3], [.189, .38], [.195, .42], [.182, .46], [.152, .488], [.11, .508]], SEG + 6), cCapa, 'tela', 0, 0, 0, ELIP));
    if (capa === 'chaqueta') pt.push(pieza(caj(.012, .38, .008), 0x2a2a28, 'brillo', 0, .29, .119));
    else pt.push(pieza(caj(.07, .38, .01), cTop, 'tela', 0, .3, .118));
  }
  if (sp.top === 'camisa' || sp.top === 'polo') pt.push(pieza(torno([[.058, .492], [.07, .5], [.068, .522], [.06, .53]]), cTop, 'tela', 0, 0, .006, { sz: .95 }));   // cuello de camisa
  if (sp.top === 'sueter' || sp.top === 'camiseta') pt.push(pieza(new THREE.TorusGeometry(.056, .011, 6, 18), new THREE.Color(cTop).multiplyScalar(.85).getHex(), 'tela', 0, .512, .008, { rx: Math.PI / 2 - .2, sx: 1.05 }));
  if (sp.top === 'blusa' || (fem && capa === 'saco')) pt.push(pieza(new THREE.CircleGeometry(.032, 3), null, 'piel', 0, .478, .118, { rz: -Math.PI / 2, rx: -.25, sy: 1.5, uvFija: UV_PIEL }));   // escote en V
  if (sp.corbata) pt.push(pieza(caj(.024, .26, .006), sp.corbata, 'tela', 0, .33, .125));
  if (sp.delantal) {                // delantal de cocina o de barista: peto, tiras y bolsillo
    pt.push(pieza(cajR(.25, .3, .012, .004), sp.delantal, 'tela', 0, .32, .12));
    for (const l of [-1, 1]) pt.push(pieza(caj(.014, .12, .01), sp.delantal, 'tela', l * .055, .51, .085, { rx: -.5, rz: l * -.2 }));
    pt.push(pieza(torno([[.153, .155], [.156, .155], [.156, .17], [.153, .17]], SEG + 6), sp.delantal, 'tela', 0, 0, 0, ELIP));
  }
  if (sp.bufanda) {                 // bufanda de lana (Bogotá es frío): vuelta al cuello y una punta adelante
    pt.push(pieza(new THREE.TorusGeometry(.066, .026, 8, 18), sp.bufanda, 'tela', 0, .5, .01, { rx: Math.PI / 2 - .25, sx: 1.08 }));
    pt.push(pieza(cajR(.07, .2, .03, .012), sp.bufanda, 'tela', .04, .4, .12, { rz: .08 }));
  }
  pt.push(pieza(fem ? cil(.041, .047, .085) : cil(.046, .052, .085), null, 'piel', 0, .54, .006, { uvFija: UV_PIEL }));   // cuello
  for (const p of pt) add(tronco, p, GT);
  if (sp.delantal) add(cadera, pieza(cajR(.3, .4, .012, .004), sp.delantal, 'tela', 0, -.07, .125), [GT[0], 1, 1]);   // falda del delantal
  if (sp.bolso) {                   // bolso o morral
    if (sp.bolso === 'morral') add(tronco, pieza(cajR(.26, .34, .13, .04), sp.cBolso ?? 0x2b3a4a, 'tela', 0, .3, -.17), GT);
    else { add(tronco, pieza(caj(.012, .42, .012), 0x3a2a20, 'tela', -.02, .3, .0, { rz: .62 })); add(cadera, pieza(cajR(.24, .18, .07, .03), sp.cBolso ?? 0x6a3f2a, 'tela', -.2, .05, .02, { rz: .1 })); }
  }
  // ---- cabeza ----
  const cabeza = new THREE.Group(); cabeza.position.set(0, .655, .016); if (fem) cabeza.scale.set(1.1 / ancho, 1.1, 1.1); else cabeza.scale.set(1.12 / ancho, 1.12, 1.12); tronco.add(cabeza); H.cabeza = cabeza;
  const pc = [pieza(cabezaGeo(fem), null, 'piel')];
  pc.push(pieza(fem ? cajR(.018, .036, .025, .009) : cajR(.021, .04, .028, .01), null, 'piel', 0, -.01, fem ? .086 : .088, { rx: .22, uvFija: UV_PIEL }));   // nariz
  for (const l of [-1, 1]) pc.push(pieza(esf(.022, 8, 6), null, 'piel', l * .084, -.004, -.004, { sx: .45, sy: 1.15, uvFija: UV_PIEL }));   // orejas
  const pe = sp.pelo, cap = (r = .11, rx = -.62, y = .006) => pc.push(pieza(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI * .5), pe, 'tela', 0, y, -.012, { rx, sx: .82, sy: 1.04, sz: .97 }));
  const marco = (y1 = .36) => pc.push(pieza(new THREE.SphereGeometry(.108, 22, 12, Math.PI / 2 + 1.0, Math.PI * 2 - 2.0, Math.PI * .3, Math.PI * y1), pe, 'tela', 0, .004, -.008, { sx: .92, sz: .97 }));
  const cortina = (abajo, ancha = 1) => pc.push(pieza(torno([[.088, .05], [.092, -.02], [.09, -.1], [.084 * ancha, abajo + .015], [.096 * ancha, abajo], [.104 * ancha, abajo + .02], [.112, -.1], [.114, -.02], [.1, .065]], 20, 1.0, Math.PI * 2 - 2.0), pe, 'tela', 0, 0, -.018, { sx: .84, rx: .1 }));
  switch (sp.peinado) {
    case 'corto': cap(); break;
    case 'rapado': cap(.106, -.5, .0); break;
    case 'crespo': cap(.118, -.55, .01); pc.push(pieza(esf(.1, 14, 10), pe, 'tela', 0, .045, -.03, { sx: .9, sy: .7, sz: .95 })); break;
    case 'canas': pc.push(pieza(new THREE.SphereGeometry(.109, 20, 8, Math.PI / 2 + 1.25, Math.PI * 2 - 2.5, Math.PI * .34, Math.PI * .24), pe, 'tela', 0, .0, -.01, { sx: .84, sz: .97 })); break;
    case 'cola': cap(.112, -.58, .008); marco(.3); pc.push(pieza(esf(.03, 10, 8), pe, 'tela', 0, .02, -.1, { sx: 1.1, sz: .8 })); pc.push(pieza(miembro(.028, .014, .12, 10), pe, 'tela', 0, .012, -.108, { rx: .55, sx: 1.15, sz: .85 })); break;
    case 'mono': cap(.112, -.58, .008); marco(.3); pc.push(pieza(esf(.045, 14, 10), pe, 'tela', 0, .07, -.085, { sx: 1.05, sy: .9, sz: .85 })); break;
    case 'melena': cap(.11, -.52, .004); cortina(-.1, 1.06); break;
    case 'largo': cap(.11, -.55, .0); cortina(-.21); break;
    case 'afro': pc.push(pieza(esf(.15, 20, 14), pe, 'tela', 0, .045, -.03, { sx: .92, sy: .86, sz: .92 })); break;
    case 'trenzas': cap(.112, -.55, .008); for (let i = 0; i < 7; i++) { const a = -1.1 + i * (2.2 / 6); pc.push(pieza(miembro(.014, .011, .26, 6), pe, 'tela', Math.sin(a) * .088, .0, -.01 - Math.cos(a) * .088, { rx: .12 * Math.cos(a), rz: -.12 * Math.sin(a) })); } break;
    default: cap();
  }
  if (sp.gorra) {                   // gorra de barista con visera
    pc.push(pieza(new THREE.SphereGeometry(.112, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), sp.gorra, 'tela', 0, .022, 0, { sx: .86, sy: .88, sz: .98 }));
    pc.push(pieza(cajR(.13, .012, .09, .006), sp.gorra, 'tela', 0, .03, .118, { rx: -.12 }));
  }
  if (sp.gafas) {                   // gafas de montura delgada
    for (const l of [-1, 1]) pc.push(pieza(new THREE.TorusGeometry(.021, .0032, 5, 16), sp.gafas, 'brillo', l * .03, .012, .094, { sx: 1.1 }));
    pc.push(pieza(caj(.02, .004, .004), sp.gafas, 'brillo', 0, .016, .097));
    for (const l of [-1, 1]) pc.push(pieza(caj(.003, .004, .085), sp.gafas, 'brillo', l * .054, .014, .05, { ry: l * .12 }));
  }
  for (const p of pc) add(cabeza, p);
  // ---- brazos: hombro, brazo .28, antebrazo .245, mano ----
  const GB = fem ? [1.06, 1, 1.06] : [1.15, 1, 1.15];
  const brazo = lado => {
    const hombro = new THREE.Group(); hombro.position.set(lado * .2, .44, -.006); tronco.add(hombro);
    add(hombro, pieza(esf(.06), manga, 'tela', -lado * .008, -.01, 0, { sx: .95, sy: 1.05, sz: .95 }), GB);
    if (mangaCorta && !capa) add(hombro, pieza(miembro(.05, .042, .27), null, 'piel', 0, 0, 0, { uvFija: UV_PIEL }), GB);
    else add(hombro, pieza(miembro(capa ? .06 : .056, capa ? .049 : .044, .27), manga), GB);
    if (sp.delantal) add(hombro, pieza(esf(.062, 12, 6), manga, 'tela', 0, 0, 0, { sy: .4 }), GB);
    const codo = new THREE.Group(); codo.position.y = -.28; hombro.add(codo);
    if (mangaCorta && !capa) add(codo, pieza(miembro(.042, .032, .24), null, 'piel', 0, 0, 0, { uvFija: UV_PIEL }), GB);
    else if (sp.remangado && !capa) { add(codo, pieza(miembro(.041, .032, .24), null, 'piel', 0, 0, 0, { uvFija: UV_PIEL }), GB); add(codo, pieza(torno([[.044, -.035], [.053, -.03], [.055, 0], [.052, .03], [.044, .035]], SEG), manga, 'tela', 0, -.012, 0, { ao: false }), GB); }
    else add(codo, pieza(miembro(.046, .036, .24), manga), GB);
    if (mangaCorta && !capa) add(hombro, pieza(torno([[.05, -.13], [.062, -.125], [.066, -.05], [.063, 0], [.05, .03]], SEG), manga, 'tela', 0, 0, 0), GB);   // manga corta
    const mano = new THREE.Group(); mano.position.y = -.25; codo.add(mano);
    const uv = UV_PIEL;
    add(mano, pieza(cajR(.034, .085, .072, .015), null, 'piel', 0, -.045, 0, { uvFija: uv }), fem ? [1.02, .98, 1.02] : [1.1, 1.06, 1.1]);
    add(mano, pieza(cajR(.03, .06, .066, .013), null, 'piel', -lado * .006, -.092, 0, { rz: lado * .22, uvFija: uv }), fem ? [1.02, .98, 1.02] : [1.1, 1.06, 1.1]);
    add(mano, pieza(cajR(.022, .05, .024, .01), null, 'piel', -lado * .012, -.05, .04, { rx: .35, rz: lado * .2, uvFija: uv }), fem ? [1.02, .98, 1.02] : [1.1, 1.06, 1.1]);
    return { hombro, codo, mano };
  };
  H.BI = brazo(-1); H.BD = brazo(1);
  const MATS = { tela: TELA, brillo: BRILLO, piel: cara(sp.piel, sp.pelo, fem, sp.barba || null) };
  return { cadera, H, piezas, MATS, alto, add };
}

/* ---------- objetos en la mano (piezas del hueso de la mano: se hornean con ella) ---------- */
function objeto(C, tipo, lado = 1) {
  const B = lado > 0 ? C.H.BD : C.H.BI, m = B.mano, a = (p) => C.add(m, p);
  if (tipo === 'taza') {            // pocillo de tinto: su eje sigue el z de la mano (queda derecho con el antebrazo adelante)
    a(pieza(torno([[0, -.045], [.032, -.045], [.038, -.035], [.04, .045], [.036, .045], [.032, -.032], [0, -.032]], 16), 0xf2efe8, 'brillo', -lado * .03, -.085, .045, { rx: Math.PI / 2 }));
    a(pieza(new THREE.CircleGeometry(.033, 14), 0x3a2216, 'brillo', -lado * .03, -.085, .083, {}));
  } else if (tipo === 'termo') {
    a(pieza(cil(.034, .034, .2, 14), 0x2d5b1c, 'brillo', -lado * .03, -.085, .06, { rx: Math.PI / 2 }));
  } else if (tipo === 'celular') {
    a(pieza(cajR(.072, .148, .009, .006), 0x1a1c1e, 'brillo', -lado * .028, -.105, .02, { rx: .1 }));
    a(pieza(caj(.064, .132, .002), 0x3b6f9a, 'brillo', -lado * .028, -.105, .026, { rx: .1 }));
  } else if (tipo === 'jarra') {    // jarra de acero para la leche (barista)
    a(pieza(torno([[0, 0], [.04, 0], [.045, .06], [.042, .11], [.046, .12], [0, .12]], 16), 0xc9ccce, 'brillo', -lado * .035, -.09, .0, { rx: Math.PI / 2, ry: 0 }));
  } else if (tipo === 'cuchillo') {
    a(pieza(caj(.016, .02, .1), 0x2a2420, 'tela', -lado * .02, -.08, .06));
    a(pieza(caj(.004, .03, .14), 0xd0d4d6, 'brillo', -lado * .02, -.08, .17));
  } else if (tipo === 'libro') {
    a(pieza(cajR(.15, .21, .025, .004), 0x1d4f7a, 'tela', -lado * .05, -.1, .03, { ry: lado * .3 }));
  }
}

/* bebé envuelto en su cobija (cabeza con cara pintada y gorrito); devuelve piezas en el marco del bebé, acostado a lo largo de x */
function piezasBebe() {
  const piel = PIEL.clara, ps = [];
  ps.push(pieza(new THREE.CapsuleGeometry(.085, .22, 4, 12), 0xa9c8b8, 'tela', 0, 0, 0, { rz: Math.PI / 2, sz: .85 }));          // cobija
  ps.push(pieza(cabezaGeo(false), null, 'piel', .21, .015, .01, { sx: .7, sy: .7, sz: .7, rz: Math.PI / 2, ry: 0 }));            // cabeza
  ps.push(pieza(new THREE.SphereGeometry(.07, 14, 8, 0, Math.PI * 2, 0, Math.PI * .5), 0xf2efe6, 'tela', .225, .01, 0, { rz: -Math.PI / 2 - .5, sx: .9 }));   // gorrito
  void piel; return ps;
}
function bebeSuelto(materialCara) {
  const g = new THREE.Group(), por = new Map();
  for (const p of piezasBebe()) { if (!por.has(p.M)) por.set(p.M, []); por.get(p.M).push(p.g); }
  for (const [M, gs] of por) { const me = new THREE.Mesh(BGU.mergeGeometries(gs, false), M === 'piel' ? materialCara : M === 'brillo' ? BRILLO : TELA); me.castShadow = me.receiveShadow = true; g.add(me); }
  g.name = 'bebe'; return g;
}
/* ---------- hornear: cada pieza se funde en el hueso animado más cercano (una malla por material) ---------- */
function hornear(P, anclas) {
  P.raiz.updateMatrixWorld(true);
  const set = new Set(anclas); set.add(P.raiz);
  const por = new Map(), inv = new THREE.Matrix4(), m = new THREE.Matrix4();
  for (const pz of P.piezas) {
    let a = pz.hueso; while (!set.has(a)) a = a.parent;
    inv.copy(a.matrixWorld).invert(); m.multiplyMatrices(inv, pz.hueso.matrixWorld);
    const g = pz.g.clone().applyMatrix4(m), k = a.uuid + pz.M;
    if (!por.has(k)) por.set(k, { a, M: pz.M, gs: [] }); por.get(k).gs.push(g);
  }
  for (const { a, M, gs } of por.values()) {
    const me = new THREE.Mesh(BGU.mergeGeometries(gs, false), P.MATS[M]); me.castShadow = true; me.receiveShadow = true; a.add(me);
    for (const g of gs) g.dispose();
  }
  for (const pz of P.piezas) pz.g.dispose();
  P.piezas = null;
}

/* ---------- poses ---------- */
const L1 = .43, L2 = .41;
/* piernas de una persona sentada: la cadera sobre el asiento y los pies justo en el piso (s = cuánto adelanta la canilla) */
function piernasSentado(P, asiento, s = .12, abre = .07) {
  const { cadera, PI, PD } = P.H, a = P.alto;
  cadera.position.y = asiento + .1 * a;
  const h = cadera.position.y / a - .03 - .092;
  const m = Math.acos(Math.max(-.6, Math.min(1, (h - L2 * Math.cos(s)) / L1)));
  for (const [L, l] of [[PI, -1], [PD, 1]]) {
    const ss = s + l * .05 * (P.i % 2 ? 1 : -1);
    L.muslo.rotation.set(-m, 0, l * abre);
    L.rodilla.rotation.x = m - ss; L.tobillo.rotation.x = ss;
  }
  cadera.position.z = 0;
}
/* de pie: piernas casi rectas, una más apoyada; la cadera a la altura justa */
function piernasPie(P, apoyo = 1) {
  const { cadera, PI, PD } = P.H, a = P.alto;
  const mI = .03 + .03 * apoyo, mD = .03 - .03 * apoyo, rI = apoyo > 0 ? .2 : .05, rD = apoyo > 0 ? .05 : .2;
  PI.muslo.rotation.set(-mI, 0, -.02); PD.muslo.rotation.set(-mD, 0, .02);
  PI.rodilla.rotation.x = rI; PD.rodilla.rotation.x = rD; PI.tobillo.rotation.x = mI - rI; PD.tobillo.rotation.x = mD - rD;
  const hI = L1 * Math.cos(mI) + L2 * Math.cos(mI - rI), hD = L1 * Math.cos(mD) + L2 * Math.cos(mD - rD);
  cadera.position.y = (Math.max(hI, hD) + .03 + .092) * a; cadera.rotation.z = .03 * apoyo;
}
/* brazo hasta un punto del mundo (cinemática inversa de dos huesos en el plano del brazo); codo hacia abajo y afuera */
let _v = null;
function alcanzar(P, lado, objetivo, { abre = .12, giro = 0 } = {}) {
  const B = lado > 0 ? P.H.BD : P.H.BI, tr = P.H.tronco;
  P.raiz.updateMatrixWorld(true);
  _v.copy(objetivo); tr.worldToLocal(_v); _v.sub(B.hombro.position);   // en el marco del tronco (escalado por la estatura y el ancho)
  _v.x *= P.ancho;                                                    // deshace el ancho del tronco para medir de verdad
  const A1 = .28, A2 = .3, D = Math.min(A1 + A2 - .005, Math.max(.12, _v.length()));
  const lat = Math.atan2(_v.x, -_v.y) * 0 ;
  void lat;
  const f = _v.z, d = -_v.y, dl = Math.hypot(f, d);
  const phi = Math.atan2(f, d);                                       // ángulo del objetivo desde la vertical (adelante +)
  const beta = Math.acos(Math.max(-1, Math.min(1, (A1 * A1 + D * D - A2 * A2) / (2 * A1 * D))));
  const flex = Math.PI - Math.acos(Math.max(-1, Math.min(1, (A1 * A1 + A2 * A2 - D * D) / (2 * A1 * A2))));
  void dl;
  const az = Math.atan2(lado * _v.x, Math.max(.05, Math.hypot(f, d))) ;   // hacia afuera (+) o adentro (−)
  B.hombro.rotation.set(-(phi - beta), lado * giro, lado * (abre + az * .9), 'XZY');
  B.codo.rotation.x = -flex;
}

/* la mano que lleva una taza o una jarra la mantiene derecha (el eje del objeto queda vertical) */
function nivelar(P, lado) {
  const B = lado > 0 ? P.H.BD : P.H.BI;
  B.mano.rotation.set(-Math.PI / 2 - (B.hombro.rotation.x + B.codo.rotation.x) - P.H.tronco.rotation.x, 0, 0);
}
/* ---------- personas ---------- */
let NID = 0;
function persona(sp) {
  const C = cuerpo(sp), R = new THREE.Group(); R.name = 'persona';
  R.add(C.cadera);
  const P = { raiz: R, H: C.H, piezas: C.piezas, MATS: C.MATS, alto: C.alto, ancho: sp.ancho ?? (sp.g === 'm' ? .91 : 1), i: ++NID, sp, C, base: {}, anim: null, fase: hash(NID, 3, 7) * 6.28 };
  return P;
}
function poner(P, x, z, rumbo) { P.raiz.position.set(x, 0, z); P.raiz.rotation.y = rumbo; P.x = x; P.z = z; P.rumbo = rumbo; }
/* guarda la rotación de base de los huesos que se animan */
function guardar(P, huesos) { P.anclas = huesos; P.base = huesos.map(h => h.rotation.clone()); P.basePos = huesos.map(h => h.position.clone()); }

/* sentada en una silla (x, z, rumbo), con la altura del asiento; actividad: teclear | charlar | taza | celular | tv | libro */
function sentada(sp, x, z, rumbo, asiento, act, op = {}) {
  const P = persona(sp), H = P.H;
  if (act === 'taza') objeto(P.C, 'taza', 1);
  if (act === 'celular') objeto(P.C, 'celular', 1);
  if (act === 'libro') objeto(P.C, 'libro', -1);
  if (act === 'arrullar') { for (const p of piezasBebe()) { p.g.rotateY(-.25); p.g.translate(-.02, .24, .25); p.M = p.M === 'piel' ? 'bebe' : p.M; P.C.add(H.tronco, p); } P.MATS.bebe = cara(PIEL.trigueña, PELO.negro, false, null); }
  const adelante = op.adelante ?? .04;
  poner(P, x + Math.sin(rumbo) * adelante, z + Math.cos(rumbo) * adelante, rumbo);
  piernasSentado(P, asiento, op.canilla ?? .14, .07);
  H.tronco.rotation.x = op.inclina ?? (act === 'teclear' ? .1 : act === 'tv' ? -.2 : .04);
  H.cabeza.rotation.x = act === 'teclear' ? .12 : act === 'celular' || act === 'libro' ? .4 : 0;
  H.cabeza.rotation.y = op.mira ?? 0;
  const sin = Math.sin(rumbo), cos = Math.cos(rumbo), punto = (f, l, y) => new THREE.Vector3(P.x + sin * f + cos * l, y, P.z + cos * f - sin * l);
  const mesa = op.mesa ?? .76;
  if (act === 'teclear') {
    const kb = op.teclado;            // [x, z] del teclado (en el piso)
    const dx = kb[0] - P.x, dz = kb[1] - P.z, f = dx * sin + dz * cos;
    alcanzar(P, 1, punto(f - .02, -.13, mesa + .045), { abre: .18 }); alcanzar(P, -1, punto(f - .02, .13, mesa + .045), { abre: .18 });
    H.BD.mano.rotation.set(-.5, -1.2, 0); H.BI.mano.rotation.set(-.5, 1.2, 0);
  } else if (act === 'charlar' || act === 'taza') {
    const f = op.alcance ?? .42;
    alcanzar(P, -1, punto(f, .14, mesa + .05), { abre: .16 }); H.BI.mano.rotation.set(-.3, 1.3, 0);
    alcanzar(P, 1, punto(f - .02, -.16, mesa + .06), { abre: .18 }); if (act === 'taza') nivelar(P, 1); else H.BD.mano.rotation.set(-.2, -.4, 0);
  } else if (act === 'celular') {
    const fc = op.alcance ?? .26;
    alcanzar(P, 1, punto(fc, -.05, asiento + .38), { abre: .1 }); alcanzar(P, -1, punto(fc, .05, asiento + .36), { abre: .1 });
    H.BD.mano.rotation.set(-.2, -1.0, .2); H.BI.mano.rotation.set(-.2, 1.0, -.2);
  } else if (act === 'arrullar') {    // el bebé en brazos: los antebrazos por debajo y la mirada en él
    H.cabeza.rotation.set(.42, -.15, 0);
    alcanzar(P, -1, punto(.2, .14, asiento + .36), { abre: .05 }); alcanzar(P, 1, punto(.24, -.1, asiento + .38), { abre: .05 });
    H.BI.mano.rotation.set(-.3, 1.2, 0); H.BD.mano.rotation.set(-.3, -1.2, 0);
  } else if (act === 'libro') {
    alcanzar(P, -1, punto(.32, .02, asiento + .36), { abre: .08 }); alcanzar(P, 1, punto(.3, -.12, asiento + .3), { abre: .1 });
    H.BI.mano.rotation.set(-.6, 1.4, 0);
  } else {                          // tv / descanso: manos sobre los muslos
    alcanzar(P, 1, punto(.3, -.12, asiento + .2), { abre: .12 }); alcanzar(P, -1, punto(.3, .12, asiento + .2), { abre: .12 });
    H.BD.mano.rotation.set(-1.0, 0, 0); H.BI.mano.rotation.set(-1.0, 0, 0);
  }
  const anclas = act === 'teclear' ? [H.tronco, H.cabeza, H.BI.codo, H.BD.codo]
               : act === 'taza' || act === 'charlar' ? [H.tronco, H.cabeza, H.BD.hombro, H.BD.codo]
               : [H.tronco, H.cabeza];
  if (act === 'taza') {             // pose de llevarse la taza a la boca (se mezcla en animar)
    const b = { h: H.BD.hombro.rotation.clone(), c: H.BD.codo.rotation.x };
    H.BD.hombro.rotation.set(-.55, -.2, -.42, 'XZY'); H.BD.codo.rotation.x = -2.2;
    P.boca = { h: H.BD.hombro.rotation.clone(), c: H.BD.codo.rotation.x }; P.mesa = b;
    H.BD.hombro.rotation.copy(b.h); H.BD.codo.rotation.x = b.c;
  }
  hornear(P, anclas); guardar(P, anclas); P.act = act; P.mira = op.mira ?? 0;
  return P;
}
/* de pie; actividad: cocinar | barista | taza | celular | esperar */
function dePie(sp, x, z, rumbo, act, op = {}) {
  const P = persona(sp), H = P.H;
  if (act === 'taza') objeto(P.C, 'taza', 1);
  if (act === 'celular') objeto(P.C, 'celular', 1);
  if (act === 'cocinar') objeto(P.C, 'cuchillo', 1);
  if (act === 'barista' || act === 'entregar') objeto(P.C, 'jarra', -1);
  if (act === 'entregar') objeto(P.C, 'taza', 1);
  if (act === 'arrullar') for (const p of piezasBebe()) {   // el bebé en brazos, sobre el antebrazo izquierdo y contra el pecho
    p.g.rotateY(-.25); p.g.translate(-.02, .24, .25); p.M = p.M === 'piel' ? 'bebe' : p.M; P.C.add(H.tronco, p);
  }
  if (act === 'arrullar') P.MATS.bebe = cara(PIEL.trigueña, PELO.negro, false, null);
  poner(P, x, z, rumbo);
  P.raiz.add(sombraContacto());
  piernasPie(P, op.apoyo ?? (P.i % 2 ? 1 : -1));
  const sin = Math.sin(rumbo), cos = Math.cos(rumbo), punto = (f, l, y) => new THREE.Vector3(P.x + sin * f + cos * l, y, P.z + cos * f - sin * l);
  if (act === 'cocinar' || act === 'barista') {
    const y = op.meson ?? .92, f = op.alcance ?? .42;
    H.tronco.rotation.x = .16; H.cabeza.rotation.x = .38;
    alcanzar(P, 1, punto(f, -.1, y + .06), { abre: .14 }); alcanzar(P, -1, punto(f, .12, y + .05), { abre: .14 });
    H.BD.mano.rotation.set(act === 'cocinar' ? -.3 : -.1, -1.2, 0); H.BI.mano.rotation.set(-.4, 1.2, 0);
  } else if (act === 'arrullar') {   // carga al bebé: los dos antebrazos por debajo, la cabeza mirándolo
    H.cabeza.rotation.set(.45, -.15, 0);
    alcanzar(P, -1, punto(.2, .14, 1.06 * P.alto), { abre: .05 }); alcanzar(P, 1, punto(.24, -.08, 1.08 * P.alto), { abre: .05 });
    H.BI.mano.rotation.set(-.3, 1.2, 0); H.BD.mano.rotation.set(-.3, -1.2, 0);
  } else if (act === 'entregar') {   // le pasa el tinto a quien está en la fila; la jarra en la otra mano
    H.tronco.rotation.x = .05; H.cabeza.rotation.x = .1;
    alcanzar(P, 1, punto(.5, -.04, 1.16 * P.alto), { abre: .1 }); nivelar(P, 1);
    H.BI.hombro.rotation.set(-.15, 0, -.1, 'XZY'); H.BI.codo.rotation.x = -1.1; nivelar(P, -1);
  } else if (act === 'taza') {
    H.cabeza.rotation.y = op.mira ?? 0;
    H.BI.hombro.rotation.set(.04, 0, -.08, 'XZY'); H.BI.codo.rotation.x = -.15;
    alcanzar(P, 1, punto(.26, -.06, 1.0 * P.alto + .02), { abre: .2 }); nivelar(P, 1);
    const b = { h: H.BD.hombro.rotation.clone(), c: H.BD.codo.rotation.x };
    H.BD.hombro.rotation.set(-.5, -.2, -.42, 'XZY'); H.BD.codo.rotation.x = -2.25;
    P.boca = { h: H.BD.hombro.rotation.clone(), c: H.BD.codo.rotation.x }; P.mesa = b;
    H.BD.hombro.rotation.copy(b.h); H.BD.codo.rotation.x = b.c;
  } else if (act === 'celular') {
    H.cabeza.rotation.x = .42; H.tronco.rotation.x = .03;
    alcanzar(P, 1, punto(.28, -.04, 1.05 * P.alto), { abre: .08 }); alcanzar(P, -1, punto(.27, .04, 1.03 * P.alto), { abre: .08 });
    H.BD.mano.rotation.set(-.2, -1.0, .2); H.BI.mano.rotation.set(-.2, 1.0, -.2);
  } else {                          // esperar: brazos sueltos o cruzados atrás
    H.BI.hombro.rotation.set(.06, 0, -.07, 'XZY'); H.BD.hombro.rotation.set(.06, 0, .07, 'XZY'); H.BI.codo.rotation.x = -.2; H.BD.codo.rotation.x = -.25;
    H.cabeza.rotation.y = op.mira ?? 0;
  }
  const anclas = act === 'arrullar' ? [H.tronco, H.cabeza]
               : act === 'cocinar' || act === 'barista' || act === 'entregar' ? [H.tronco, H.cabeza, H.BD.hombro, H.BD.codo]
               : act === 'taza' ? [H.tronco, H.cabeza, H.BD.hombro, H.BD.codo] : [H.tronco, H.cabeza];
  hornear(P, anclas); guardar(P, anclas); P.act = act; P.mira = op.mira ?? 0;
  return P;
}
/* camina ida y vuelta entre a y b (en el piso y), con una pausa al dar la vuelta */
function caminante(sp, a, b, op = {}) {
  const P = persona(sp), H = P.H;
  if (op.objeto) objeto(P.C, op.objeto, 1);
  P.raiz.add(sombraContacto());
  poner(P, a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1]));
  piernasPie(P, 0);
  const anclas = [H.cadera, H.tronco, H.cabeza, H.PI.muslo, H.PD.muslo, H.PI.rodilla, H.PD.rodilla, H.PI.tobillo, H.PD.tobillo, H.BI.hombro, H.BD.hombro];
  if (op.objeto === 'celular') { alcanzar(P, 1, new THREE.Vector3(a[0], 1.05, a[1]).add(new THREE.Vector3(Math.sin(P.rumbo), 0, Math.cos(P.rumbo)).multiplyScalar(.28)), { abre: .08 }); H.BD.mano.rotation.set(-.2, -1, .2); }
  else H.BD.codo.rotation.x = -.2;
  H.BI.codo.rotation.x = -.2;
  hornear(P, anclas); guardar(P, anclas);
  P.act = 'caminar'; P.ruta = { a, b, u: op.u ?? 0, dir: 1, vel: op.vel ?? 1.1, pausa: 0, k: 1, y: op.y ?? 0 };
  P.raiz.position.y = P.ruta.y;
  return P;
}

/* ---------- animación ociosa (barata: solo giran los huesos horneados como anclas) ---------- */
const suave = x => x * x * (3 - 2 * x);
function animarPersona(P, dt, t) {
  const H = P.H, i = P.i, f = P.fase;
  const resp = Math.sin(t * 1.7 + f) * .5 + .5;
  H.tronco.scale.z = 1 + resp * .018; H.tronco.scale.y = 1 + resp * .008;
  const bi = P.anclas.indexOf(H.cabeza), bt = P.anclas.indexOf(H.tronco);
  const cab = P.base[bi], tro = P.base[bt];
  if (P.act === 'caminar') return caminar(P, dt, t);
  // la cabeza: mira alrededor despacio y, de vez en cuando, hacia otro lado
  const ciclo = Math.floor(t / 7 + i * .37), mirada = (hash(i, ciclo, 5) - .5) * .7;
  P._mir = (P._mir ?? 0) + (mirada - (P._mir ?? 0)) * Math.min(1, dt * 1.5);
  if (P.act === 'teclear') {
    H.cabeza.rotation.set(cab.x + Math.sin(t * .5 + f) * .04, cab.y + Math.sin(t * .23 + f) * .12 + P._mir * .25, cab.z);
    const kI = P.anclas.indexOf(H.BI.codo), kD = P.anclas.indexOf(H.BD.codo);
    const pausa = Math.sin(t * .4 + f) > .75 ? 0 : 1;              // a ratos para y lee
    H.BI.codo.rotation.x = P.base[kI].x + Math.max(0, Math.sin(t * 11 + f)) * .07 * pausa;
    H.BD.codo.rotation.x = P.base[kD].x + Math.max(0, Math.sin(t * 11 + f + 2.1)) * .07 * pausa;
    H.tronco.rotation.x = tro.x + Math.sin(t * .3 + f) * .02;
  } else if (P.act === 'taza') {
    const per = 9, u = ((t + f * 3) % per) / per;                   // cada 9 s se lleva la taza a la boca
    const s = u < .12 ? suave(u / .12) : u < .3 ? 1 : u < .42 ? 1 - suave((u - .3) / .12) : 0;
    const hI = P.anclas.indexOf(H.BD.hombro), cI = P.anclas.indexOf(H.BD.codo);
    H.BD.hombro.rotation.set(P.mesa.h.x + (P.boca.h.x - P.mesa.h.x) * s, P.mesa.h.y + (P.boca.h.y - P.mesa.h.y) * s, P.mesa.h.z + (P.boca.h.z - P.mesa.h.z) * s, 'XZY');
    H.BD.codo.rotation.x = P.mesa.c + (P.boca.c - P.mesa.c) * s; void hI; void cI;
    H.cabeza.rotation.set(cab.x - s * .18, cab.y * (1 - s) + P._mir * .4 * (1 - s), cab.z);
  } else if (P.act === 'charlar') {
    const hI = P.anclas.indexOf(H.BD.hombro), cI = P.anclas.indexOf(H.BD.codo), g = Math.sin(t * 2.3 + f), hab = Math.sin(t * .35 + f) > 0 ? 1 : .2;
    H.BD.hombro.rotation.set(P.base[hI].x - Math.max(0, g) * .25 * hab, P.base[hI].y, P.base[hI].z, 'XZY');
    H.BD.codo.rotation.x = P.base[cI].x - Math.max(0, Math.sin(t * 3.1 + f)) * .3 * hab;
    H.cabeza.rotation.set(cab.x + Math.sin(t * 2.2 + f) * .05 * hab, cab.y + Math.sin(t * .6 + f) * .15, cab.z + Math.sin(t * .9 + f) * .04);
  } else if (P.act === 'cocinar' || P.act === 'barista') {
    const hI = P.anclas.indexOf(H.BD.hombro), cI = P.anclas.indexOf(H.BD.codo);
    const corte = P.act === 'cocinar' ? Math.max(0, Math.sin(t * 7 + f)) * .16 : (Math.sin(t * 1.6 + f) * .5 + .5) * .22;
    H.BD.codo.rotation.x = P.base[cI].x + corte; H.BD.hombro.rotation.x = P.base[hI].x + (P.act === 'barista' ? Math.sin(t * 1.6 + f) * .06 : 0);
    const levanta = Math.sin(t * .27 + f) > .8 ? 1 : 0;            // a ratos levanta la cabeza
    P._lev = (P._lev ?? 0) + (levanta - (P._lev ?? 0)) * Math.min(1, dt * 2);
    H.cabeza.rotation.set(cab.x - P._lev * .4, cab.y + P._lev * .5, cab.z);
    H.tronco.rotation.x = tro.x - P._lev * .06;
  } else if (P.act === 'arrullar') {
    H.tronco.rotation.set(tro.x, tro.y + Math.sin(t * 1.3 + f) * .12, tro.z + Math.sin(t * 1.3 + f) * .03);
    H.cabeza.rotation.set(cab.x + Math.sin(t * .6 + f) * .04, cab.y + Math.sin(t * .4 + f) * .1, cab.z);
  } else if (P.act === 'entregar') {
    const hI = P.anclas.indexOf(H.BD.hombro), cI = P.anclas.indexOf(H.BD.codo), g = Math.sin(t * .9 + f);
    H.BD.hombro.rotation.set(P.base[hI].x + g * .05, P.base[hI].y, P.base[hI].z, 'XZY'); H.BD.codo.rotation.x = P.base[cI].x - g * .06;
    H.cabeza.rotation.set(cab.x + Math.sin(t * 2.1 + f) * .04, cab.y + Math.sin(t * .5 + f) * .1, cab.z);
  } else if (P.act === 'celular' || P.act === 'libro') {
    const levanta = Math.sin(t * .21 + f) > .85 ? 1 : 0;
    P._lev = (P._lev ?? 0) + (levanta - (P._lev ?? 0)) * Math.min(1, dt * 2);
    H.cabeza.rotation.set(cab.x - P._lev * .45 + Math.sin(t * .8 + f) * .02, cab.y + P._mir * .3 * P._lev, cab.z);
  } else {                           // tv, esperar
    H.cabeza.rotation.set(cab.x + Math.sin(t * .5 + f) * .03, cab.y + P._mir * (P.act === 'tv' ? .25 : .9), cab.z + Math.sin(t * .3 + f) * .03);
    H.tronco.rotation.y = tro.y + Math.sin(t * .31 + f) * .04;
  }
}
/* caminar: pasos con cadera, hombros y brazos en contrafase y rodilla que se dobla en el vuelo; los pies quedan en el piso */
function caminar(P, dt, t) {
  const H = P.H, r = P.ruta, A = P.anclas, b = P.base;
  const [ax, az] = r.a, [bx, bz] = r.b, L = Math.hypot(bx - ax, bz - az);
  const yaw = Math.atan2(bx - ax, bz - az) + (r.dir > 0 ? 0 : Math.PI);
  if (r.pausa > 0) { r.pausa -= dt; r.k = Math.max(0, r.k - dt * 3); }
  else {
    r.k = Math.min(1, r.k + dt * 3);
    r.u += r.dir * r.vel * dt * r.k / L;
    if (r.u >= 1 || r.u <= 0) { r.u = c01(r.u); r.dir *= -1; r.pausa = 1.2 + hash(P.i, Math.floor(t), 2) * 2.5; }
  }
  P.x = ax + (bx - ax) * r.u; P.z = az + (bz - az) * r.u;
  // gira suave hacia donde va
  let d = yaw - P.rumbo; d = Math.atan2(Math.sin(d), Math.cos(d)); P.rumbo += d * Math.min(1, dt * (r.pausa > 0 ? 3 : 8));
  P.raiz.position.set(P.x, r.y, P.z); P.raiz.rotation.y = P.rumbo;
  P.fase += dt * r.vel * 4.15 * r.k / P.alto;
  const k = r.k, s = Math.sin(P.fase), c = Math.cos(P.fase), Am = .36 * k;
  const ml = .04 * k + Am * s, mr = .04 * k - Am * s;
  const rl = .06 + (.8 * Math.pow(Math.max(0, c), 1.6) + .1 * Math.max(0, -c) * Math.max(0, s)) * k;
  const rr = .06 + (.8 * Math.pow(Math.max(0, -c), 1.6) + .1 * Math.max(0, c) * Math.max(0, -s)) * k;
  const fl = 1 - .7 * Math.max(0, c) * k, fr = 1 - .7 * Math.max(0, -c) * k;
  H.PI.muslo.rotation.set(-ml, 0, .02); H.PD.muslo.rotation.set(-mr, 0, -.02);
  H.PI.rodilla.rotation.x = rl; H.PD.rodilla.rotation.x = rr;
  H.PI.tobillo.rotation.x = (ml - rl) * fl - .2 * Math.max(0, s) * k; H.PD.tobillo.rotation.x = (mr - rr) * fr - .2 * Math.max(0, -s) * k;
  const iT = A.indexOf(H.tronco), iC = A.indexOf(H.cabeza), iBI = A.indexOf(H.BI.hombro), iBD = A.indexOf(H.BD.hombro);
  H.cadera.rotation.set(0, .1 * s * k, .03 * c * k);
  H.tronco.rotation.set(b[iT].x + .05 * k, -.16 * s * k, -.022 * c * k);
  H.cabeza.rotation.set(b[iC].x - .03 * k, .05 * s * k + (r.pausa > 0 ? Math.sin(t * .7 + P.i) * .5 : 0), 0);
  H.BI.hombro.rotation.set(b[iBI].x + .45 * s * k, b[iBI].y, b[iBI].z + .05, 'XZY');
  if (P.sp._celular) H.BD.hombro.rotation.copy(b[iBD]);
  else H.BD.hombro.rotation.set(b[iBD].x - .45 * s * k, b[iBD].y, b[iBD].z + .05, 'XZY');
  const hL = L1 * Math.cos(ml) + L2 * Math.cos(ml - rl), hR = L1 * Math.cos(mr) + L2 * Math.cos(mr - rr);
  H.cadera.position.y = (Math.max(hL, hR) + .03 + .092 - .01 * k) * P.alto;
}

/* ---------- quién es quién: gente de Bogotá (mitad mujeres, mitad hombres) ---------- */
const GENTE = {
  // apartamento (piso 2)
  cocinera:  { g: 'm', piel: PIEL.morena, pelo: PELO.negro, peinado: 'mono', alto: .95, top: 'camiseta', cTop: 0x7f9c86, cPant: 0x3d5a80, delantal: 0xe9e3d6, cZap: 0xe8e6e0, cSuela: 0xf2f2ee },
  mama:      { g: 'm', piel: PIEL.morena, pelo: PELO.negro, peinado: 'mono', alto: .95, top: 'sueter', cTop: 0xe9e3d6, cPant: 0x6b7a72 },
  papa:      { g: 'h', piel: PIEL.clara, pelo: PELO.castOsc, peinado: 'corto', alto: 1.0, top: 'sueter', cTop: 0x5f6f7f, cPant: 0x2f3b4c, gafas: 0x2a2420, barba: 'corta' },
  abuela:    { g: 'm', piel: PIEL.trigueña, pelo: PELO.canoso, peinado: 'melena', alto: .93, top: 'blusa', cTop: 0x6a4a7a, capa: 'cardigan', cCapa: 0xd8cfbf, cPant: 0x4a4038, gafas: 0x8a6a3a },
  nino:      { g: 'h', piel: PIEL.trigueña, pelo: PELO.castOsc, peinado: 'crespo', alto: .7, ancho: .9, top: 'camiseta', cTop: 0xc8302a, cPant: 0x3d5a80, cZap: 0xeeeeea, cSuela: 0xf2f2ee },
  // oficina (piso 1)
  ana:       { g: 'm', piel: PIEL.clara, pelo: PELO.castano, peinado: 'largo', alto: .95, top: 'blusa', cTop: 0x9b3a3f, capa: 'saco', cCapa: 0x2c3442, cPant: 0x2e3440 },
  jhon:      { g: 'h', piel: PIEL.trigueña, pelo: PELO.negro, peinado: 'corto', alto: 1.01, top: 'camisa', cTop: 0xdfe8f1, cPant: 0x3a4250, corbata: null, barba: 'sombra' },
  luz:       { g: 'm', piel: PIEL.muyOscura, pelo: PELO.negro, peinado: 'trenzas', alto: .96, top: 'sueter', cTop: 0xd9a441, cPant: 0x2a2a2e },
  andres:    { g: 'h', piel: PIEL.morena, pelo: PELO.negro, peinado: 'crespo', alto: 1.03, top: 'camisa', cTop: 0x8aa3c0, capa: 'saco', cCapa: 0x5a5246, cPant: 0x2e2e3a, gafas: 0x1a1a1a },
  david:     { g: 'h', piel: PIEL.muyClara, pelo: PELO.castano, peinado: 'corto', alto: 1.02, top: 'camisa', cTop: 0x9db0c8, remangado: true, cPant: 0x4a4038, barba: 'corta' },
  catalina:  { g: 'm', piel: PIEL.trigueña, pelo: PELO.castOsc, peinado: 'cola', alto: .94, top: 'camisa', cTop: 0xf4f2ee, cPant: 0x4a5a6a, gafas: 0x6a3a2a },
  // cafetería (piso 0)
  barista:   { g: 'h', piel: PIEL.oscura, pelo: PELO.negro, peinado: 'rapado', alto: .99, top: 'camiseta', cTop: 0x2a2d30, cPant: 0x2a2a2e, delantal: 0x2d5b1c, gorra: 0x2d5b1c, barba: 'corta' },
  fila:      { g: 'm', piel: PIEL.muyClara, pelo: PELO.mono, peinado: 'largo', alto: .93, top: 'sueter', cTop: 0xe9e2d4, capa: 'chaqueta', cCapa: 0x3d5f6c, cPant: 0x3d5a80, bufanda: 0xb5643f, bolso: 'cartera' },
  diana:     { g: 'm', piel: PIEL.morena, pelo: PELO.castOsc, peinado: 'afro', alto: .95, top: 'blusa', cTop: 0x2f6db0, cPant: 0x2a2a2e },
  felipe:    { g: 'h', piel: PIEL.clara, pelo: PELO.castClaro, peinado: 'corto', alto: 1.04, top: 'polo', cTop: 0x5a7a5a, cPant: 0x4e4636, barba: 'corta' },
  marta:     { g: 'm', piel: PIEL.clara, pelo: PELO.vino, peinado: 'melena', alto: .92, top: 'sueter', cTop: 0x7a2a3a, cPant: 0x2e3440, gafas: 0x2a2420 },
  carlos:    { g: 'h', piel: PIEL.trigueña, pelo: PELO.canoso, peinado: 'canas', alto: .98, top: 'camisa', cTop: 0xe7c9c0, capa: 'chaqueta', cCapa: 0x4a4038, cPant: 0x3a3a46, gafas: 0x1a1a1a },
  sofia:     { g: 'm', piel: PIEL.oscura, pelo: PELO.negro, peinado: 'cola', alto: .96, top: 'camiseta', cTop: 0xc9744f, cPant: 0x3d5a80, cZap: 0xeeeeea, cSuela: 0xf2f2ee },
  miguel:    { g: 'h', piel: PIEL.morena, pelo: PELO.castOsc, peinado: 'corto', alto: 1.0, top: 'sueter', cTop: 0x3a4a5a, cPant: 0x2a3a52 },
  // calle
  p1:        { g: 'h', piel: PIEL.trigueña, pelo: PELO.negro, peinado: 'corto', alto: 1.02, top: 'camisa', cTop: 0xdde7f2, capa: 'chaqueta', cCapa: 0x1f2633, cPant: 0x3a3a3c, bolso: 'morral', cBolso: 0x2b2b2e, _celular: false },
  p2:        { g: 'm', piel: PIEL.clara, pelo: PELO.castano, peinado: 'largo', alto: .95, top: 'sueter', cTop: 0x9a5a2e, capa: 'saco', cCapa: 0x7a6a58, cPant: 0x2a2a2e, bufanda: 0xece3d2, bolso: 'cartera', cBolso: 0x2a1f19, botas: true },
  p3:        { g: 'm', piel: PIEL.muyOscura, pelo: PELO.negro, peinado: 'afro', alto: .96, top: 'camiseta', cTop: 0xe8b923, capa: 'chaqueta', cCapa: 0x3d5a80, cPant: 0x2a2a2e, cZap: 0xeeeeea, cSuela: 0xf2f2ee },
  p4:        { g: 'h', piel: PIEL.clara, pelo: PELO.canoso, peinado: 'canas', alto: .99, top: 'camisa', cTop: 0xe9d7d0, capa: 'saco', cCapa: 0x4a5a3a, cPant: 0x5b5446, gafas: 0x1a1a1a, bufanda: 0x7a3b2e },
  p5:        { g: 'm', piel: PIEL.trigueña, pelo: PELO.castOsc, peinado: 'cola', alto: .94, top: 'blusa', cTop: 0xf2f2ee, falda: 0x2f3e57, cZap: 0x1a1a1a, capa: 'chaqueta', cCapa: 0x8a2a2a },
  p6:        { g: 'h', piel: PIEL.oscura, pelo: PELO.negro, peinado: 'rapado', alto: 1.04, top: 'sueter', cTop: 0x4b6a8a, cPant: 0x3d5a80, bolso: 'morral', cBolso: 0xc8302a, barba: 'corta', _celular: true },
};

/* ---------- poblar el edificio ---------- */
export function poblar(K, ed) {
  THREE = K.THREE; BGU = K.geo.BufferGeometryUtils; MOVIL = !!K.MOVIL; SEG = MOVIL ? 8 : 12;
  _v = new THREE.Vector3();
  TELA = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0 });
  BRILLO = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .02, envMapIntensity: 1.1 });
  const todos = [], pisos = {}, sp = id => GENTE[id];
  const grupo = (nombre, lista) => { const g = new THREE.Group(); g.name = nombre; for (const P of lista) { g.add(P.raiz); todos.push(P); } return g; };

  /* apartamento (blanco y sereno): la mamá en el sofá arrulla al bebé y el papá se toma un tinto en el comedor, mirándolos */
  {
    const lista = [
      sentada(sp('mama'), -4.0, 1.25, Math.PI / 2, .4, 'arrullar', { adelante: .04, inclina: -.1, canilla: .5 }),
      sentada(sp('papa'), -3.04, -1.2, Math.PI / 2, .47, 'taza', { mesa: .75, alcance: .3, mira: .5 }),
    ];
    pisos.casa = grupo('gente-casa', lista);
  }
  /* oficina (menos puestos): dos tecleando en la fila norte, de cara a la cámara, y alguien de pie con su tinto junto a la greca */
  {
    const yS = .51, mesa = .75;
    const lista = [
      sentada(sp('ana'), -1.7, -1.12, .1, yS, 'teclear', { teclado: [-1.75, -.5], mesa, adelante: .14 }),
      sentada(sp('jhon'), -.55, -1.2, -.05, yS, 'teclear', { teclado: [-.55, -.5], mesa, adelante: .16 }),
      dePie(sp('catalina'), -1.5, -2.42, .55, 'taza', { mira: .4 }),
    ];
    pisos.oficina = grupo('gente-oficina', lista);
  }
  /* cafetería: el barista lleva un tinto a la mesa de al lado; tres comensales */
  {
    const yS = .47, mira = (x, z, cx, cz) => Math.atan2(cx - x, cz - z);
    const lista = [
      dePie(sp('barista'), -3.55, -2.4, mira(-3.55, -2.4, -2.4, -.9), 'entregar'),
      sentada(sp('diana'), -2.4, -.75, mira(-2.4, -.75, -1.75, -.75), yS, 'charlar', { mesa: .75, alcance: .36, mira: .35 }),
      sentada(sp('felipe'), -1.75, -1.42, mira(-1.75, -1.42, -1.75, -.75), yS, 'taza', { mesa: .75, alcance: .36, mira: -.4 }),
      sentada(sp('carlos'), 1.7, -.62, mira(1.7, -.62, 1.05, -.62), yS, 'taza', { mesa: .75, alcance: .38 }),
    ];
    pisos.cafeteria = grupo('gente-cafeteria', lista);
  }
  /* calle: dos caminan ida y vuelta en un tramo corto del andén y una espera en la esquina para cruzar */
  const yA = -.1, calleL = [
    caminante(sp('p1'), [-7.4, 5.05], [-4.9, 5.05], { y: yA, vel: 1.15, u: .2 }),
    caminante(sp('p6'), [5.7, -4.8], [5.7, -2.0], { y: yA, vel: 1.0, u: .45, objeto: 'celular' }),
    dePie(sp('p5'), 6.55, 5.7, .75, 'esperar', { mira: .6 }),
  ];
  for (const P of calleL) if (P.act !== 'caminar') P.raiz.position.y = yA;
  const calle = grupo('gente-calle', calleL);

  const animar = (dt, t) => { dt = Math.min(dt, .1); for (const P of todos) if (P.raiz.parent && visible(P.raiz)) animarPersona(P, dt, t); };
  const r = { pisos, calle, animar };
  ULTIMO.r = r; ULTIMO.ed = ed; ULTIMO.todos = todos;
  return r;
}
/* solo se anima a quien se ve (el piso oculto no gasta) */
function visible(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }

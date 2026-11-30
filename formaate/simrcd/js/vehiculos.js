/* Vehículos: cada uno llega por una razón (trae material, equipo o personas) y se mueve por la calzada o por el acceso
   de la obra. Esperan a quien tengan adelante: nada se atraviesa.
   Modelos: carrocería de perfiles redondeados (extruidos con bisel), vidrios oscuros que reflejan, llantas con banda de
   rodadura y rin, faros, placas, espejos y detalles. Las partes fijas de cada vehículo se funden en pocas mallas.
   Física visual: aceleración y frenado con límite, suspensión que cabecea y se inclina (resorte amortiguado), ruedas
   delanteras que giran con la dirección, ruedas que ruedan según la velocidad, luces de freno y reversa, polvo en la tierra. */
import { THREE, mat, caja, cil, fundir, HUELLAS } from './geo.js';
import { AGENTES } from './sim.js';
import { TX, texTexto } from './tex.js';
import { CALLE, LOTE } from './trazado.js';
import { MOVIL, ANISO, renderer } from './motor.js';
import { motor as sonarMotor, pasoSonido } from './sonido.js';

const PI = Math.PI;
const SEG = MOVIL ? { lat: 16, curva: 6, bisel: 2 } : { lat: 30, curva: 12, bisel: 3 };

/* ---------- reflejo de exterior: cielo, horizonte con siluetas de ciudad y piso de tierra ----------
   Las pinturas, vidrios y metales de los vehículos reflejan esto (y no un cuarto): la línea del horizonte corre por las
   puertas y los vidrios como en un carro de verdad. Se hace una sola vez, en código; en celular no se usa. */
function cieloExterior() {
  if (MOVIL) return null;
  try {
    const s = new THREE.Scene(), gen = new THREE.PMREMGenerator(renderer);
    s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vP; void main(){ float y = vP.y;
        vec3 cen = vec3(.5, .64, .86), hor = vec3(1.1, 1.1, 1.08), sue = vec3(.42, .4, .36);
        vec3 c = y > 0. ? mix(hor, cen, pow(smoothstep(0., .85, y), .55)) : mix(vec3(.66, .65, .62), sue, smoothstep(0., .22, -y));
        c += vec3(.3, .27, .22) * pow(max(dot(vP, normalize(vec3(.55, .6, .4))), 0.), 10.);
        float nb = sin(vP.x * 9. + sin(vP.z * 7.) * 2.) * sin(vP.z * 8. + vP.y * 5.) * .5 + .5;
        c = mix(c, vec3(1.3, 1.3, 1.28), smoothstep(.55, .85, nb) * smoothstep(.08, .3, y) * (1. - smoothstep(.75, .95, y)) * .8);
        gl_FragColor = vec4(c, 1.); }` })));
    // edificios y árboles en el horizonte: bandas oscuras que cortan el reflejo
    const ed = new THREE.MeshBasicMaterial({ color: 0x6d6a66 }), ar = new THREE.MeshBasicMaterial({ color: 0x3f4a35 });
    for (let i = 0; i < 46; i++) {
      const a = i / 46 * PI * 2 + Math.sin(i * 3.7) * .05, d = 34 + Math.sin(i * 5.1) * 6, alto = 2 + Math.abs(Math.sin(i * 2.3)) * 9, arbol = i % 3 === 1;
      const b = new THREE.Mesh(arbol ? new THREE.SphereGeometry(2.4, 10, 6) : new THREE.BoxGeometry(5 + Math.abs(Math.sin(i)) * 6, alto, 5), arbol ? ar : ed);
      b.position.set(Math.cos(a) * d, arbol ? .8 : alto / 2 - 1.2, Math.sin(a) * d); b.lookAt(0, b.position.y, 0); s.add(b);
    }
    const t = gen.fromScene(s, 0, .1, 200).texture; gen.dispose(); return t;
  } catch (e) { return null; }
}
const ENV_EXT = cieloExterior();
/* ---------- materiales ---------- */
const MC = new Map();
const una = (k, f) => { if (!MC.has(k)) MC.set(k, f()); return MC.get(k); };
const fisico = p => MOVIL ? new THREE.MeshStandardMaterial({ color: p.color, roughness: p.roughness, metalness: p.metalness, map: p.map || null })
  : new THREE.MeshPhysicalMaterial({ envMap: ENV_EXT, envMapIntensity: 1.15, ...p });
/* superficies curvas: con cámara ortográfica un panel plano refleja un solo color; se dobla un poco la normal según la
   posición para que el cielo, el horizonte y las nubes corran por el capó, las puertas y los vidrios (y se muevan al andar) */
function curvar(m, A) {
  if (MOVIL) return m;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCurW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCurW = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCurW;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 cw = vCurW * 1.3;
        vec3 curP = (viewMatrix * vec4(sin(cw.x * 1.7 + cw.z * 1.1) + .5 * sin(cw.x * 4.1 - cw.y * 3.), sin(cw.y * 2.3 + cw.x * .7) * .6, cos(cw.z * 1.9 - cw.y * 1.3) + .5 * cos(cw.z * 3.7 + cw.x * 2.9), 0.)).xyz * ${A.toFixed(3)};
        normal = normalize(normal + curP);`)
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\nclearcoatNormal = normalize(clearcoatNormal + curP);');
  };
  const k0 = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => k0() + 'curvar' + A;
  return m;
}
/* metales propios (no se comparten con la caché general): reflejan el exterior */
const metal = p => { const m = new THREE.MeshStandardMaterial({ roughness: .4, metalness: .6, ...p }); if (ENV_EXT) { m.envMap = ENV_EXT; m.envMapIntensity = p.envMapIntensity ?? 1.1; } return m; };
/* pintura de carro: brillante con laca; «metal» para colores metalizados; «mate» para maquinaria */
function pintura(color, { metal = null, mate = false } = {}) {
  const c = new THREE.Color(color), hsl = {}; c.getHSL(hsl);
  const met = metal ?? (hsl.s < .25 && hsl.l > .15 && hsl.l < .8 ? .55 : .12);
  return una('p' + color + met + mate, () => curvar(fisico({ color, metalness: mate ? .1 : met, roughness: mate ? .5 : .36, clearcoat: mate ? .22 : .6, clearcoatRoughness: mate ? .4 : .12 }), mate ? .1 : .16));
}
const VID = una('vid', () => curvar(fisico({ color: 0x26343e, metalness: .08, roughness: .04, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.5, specularIntensity: 1 }), .38));
const CROMO = metal({ color: 0xeef1f3, roughness: .14, metalness: .92, envMapIntensity: 1.3 });
const ALUM = metal({ color: 0xc9ced2, roughness: .26, metalness: .85 });
const NEGRO = metal({ color: 0x1d1f21, roughness: .5, metalness: .1, envMapIntensity: .8 });
const PLAST = metal({ color: 0x2a2c2e, roughness: .74, metalness: 0, envMapIntensity: .6 });
const CHASIS = metal({ color: 0x25282a, roughness: .5, metalness: .55 });
const GRIS = metal({ color: 0x5c6165, roughness: .42, metalness: .65 });
const ACERO = metal({ color: 0x8a8f93, roughness: .3, metalness: .88 });
const RIN_CAMION = metal({ color: 0xd4d6d7, roughness: .34, metalness: .7 });
const FARO = mat({ color: 0xf2f1ea, emissive: 0xfff1cf, emissiveIntensity: .45, roughness: .08, metalness: .3 });
const AMBAR = mat({ color: 0xe89a2a, emissive: 0xff9a22, emissiveIntensity: .25, roughness: .2 });
const REFLEJO = mat({ color: 0xb01a14, emissive: 0x6a0806, emissiveIntensity: .4, roughness: .3 });

/* ---------- texturas propias (dibujadas aquí, sin imágenes) ---------- */
const TC = {};
function lienzo(nombre, w, h, dibujar, { metros = 1, rep = true } = {}) {
  if (TC[nombre]) return TC[nombre];
  const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.metros = metros; return (TC[nombre] = t);
}
/* banda de rodadura: u da la vuelta a la llanta, v recorre el perfil; «bandas» son los tramos de v que tocan el piso */
function texLlanta(bandas, nombre) {
  return lienzo(nombre, 512, 64, (g, w, h) => {
    g.fillStyle = '#2c2d2f'; g.fillRect(0, 0, w, h);
    // costado: anillo de borde y letras en relieve (manchas apenas más claras), algo de goma gastada
    for (const v of [.05, .95]) { g.fillStyle = '#38393b'; g.fillRect(0, v * h - 1, w, 2); }
    g.fillStyle = '#363739'; for (const v of [.12, .82]) for (let i = 0; i < 2; i++) { const x0 = (i * .5 + .08) * w; for (let k = 0; k < 9; k++) g.fillRect(x0 + k * 9, v * h, 6, 3); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${90 + Math.random() * 30},${82 + Math.random() * 20},70,${.04 + Math.random() * .05})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 1 + Math.random() * 2); }
    for (const [v0, v1] of bandas) {
      const y0 = v0 * h, y1 = v1 * h; g.fillStyle = '#1b1c1d'; g.fillRect(0, y0, w, y1 - y0);
      g.fillStyle = '#0d0d0e'; for (let i = 0; i < 40; i++) { const x = i * w / 40; g.fillRect(x, y0, 3, (y1 - y0) * .42); g.fillRect(x + w / 80, y0 + (y1 - y0) * .58, 3, (y1 - y0) * .42); }
      g.fillRect(0, (y0 + y1) / 2 - 1, w, 2);
    }
  }, { rep: false });
}
const TX_CINTA = () => lienzo('cintaReflectiva', 128, 16, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f4f4f0' : '#c4161c'; g.fillRect(i * w / 4, 0, w / 4, h); } }, { metros: .6 });
const TX_REJILLA_CROMO = () => lienzo('rejillaCromo', 64, 64, (g, w, h) => { g.fillStyle = '#1a1c1e'; g.fillRect(0, 0, w, h); for (let j = 0; j < 9; j++) { g.fillStyle = '#e4e8eb'; g.fillRect(0, j * 7 + 1, w, 3); } for (let i = 0; i < 4; i++) { g.fillStyle = '#cfd4d8'; g.fillRect(i * 16 + 7, 0, 2, h); } }, { metros: .3 });
const TX_REJILLA = () => lienzo('rejillaCamion', 64, 64, (g, w, h) => { g.fillStyle = '#16181a'; g.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) { g.fillStyle = '#4a4f54'; g.fillRect(0, j * 8 + 1, w, 3); } }, { metros: .25 });
const TX_LAMINA = () => lienzo('laminaAntideslizante', 128, 128, (g, w, h) => { g.fillStyle = '#80868b'; g.fillRect(0, 0, w, h);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { g.save(); g.translate(i * 16 + 8, j * 16 + 8); g.rotate((i + j) % 2 ? .8 : -.8); g.fillStyle = '#a3a9ae'; g.fillRect(-5, -1.2, 10, 2.4); g.restore(); } }, { metros: .5 });
const TX_PERSIANA = () => lienzo('persianaMotor', 64, 64, (g, w, h) => { g.fillStyle = '#2a2d30'; g.fillRect(0, 0, w, h); for (let j = 0; j < 10; j++) { g.fillStyle = '#5b6166'; g.fillRect(4, j * 6 + 2, w - 8, 2); } }, { metros: .4 });

/* madera de obra curtida: tablas grises y pardas con veta, nudos, puntas oscuras y mugre (u a lo largo de la veta) */
function texMadera(nombre, vertical) {
  return lienzo(nombre, 256, 256, (g, w, h) => {
    let sem = vertical ? 7 : 3; const az = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
    if (vertical) { g.translate(w, 0); g.rotate(PI / 2); }
    g.fillStyle = '#8c7458'; g.fillRect(0, 0, w, h);
    for (let j = 0; j < 8; j++) { const v = (az() - .5) * 34, gr = az() * 18; g.fillStyle = `rgb(${142 + v - gr},${118 + v - gr * .6},${88 + v})`; g.fillRect(0, j * h / 8, w, h / 8); }
    for (let i = 0; i < 120; i++) { const y = az() * h, dk = az() < .6; g.strokeStyle = dk ? `rgba(70,52,36,${.15 + az() * .25})` : `rgba(190,170,140,${.1 + az() * .15})`; g.lineWidth = .6 + az() * 1.4;
      g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 12) g.lineTo(x, y + Math.sin(x / (20 + az() * 30) + i) * 2.2); g.stroke(); }
    for (let i = 0; i < 6; i++) { const x = az() * w, y = az() * h, r = 3 + az() * 4; const gg = g.createRadialGradient(x, y, 0, x, y, r * 2.2); gg.addColorStop(0, 'rgba(50,36,24,.85)'); gg.addColorStop(.45, 'rgba(80,60,40,.45)'); gg.addColorStop(1, 'rgba(80,60,40,0)'); g.fillStyle = gg; g.beginPath(); g.ellipse(x, y, r * 2.4, r * 1.2, 0, 0, PI * 2); g.fill(); }
    for (let j = 0; j <= 8; j++) { g.fillStyle = 'rgba(40,30,20,.55)'; g.fillRect(0, j * h / 8 - 1, w, 2); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${60 + az() * 50},${50 + az() * 40},${40 + az() * 30},${.05 + az() * .12})`; g.fillRect(az() * w, az() * h, 1 + az() * 3, 1 + az() * 2); }
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(160,160,155,.10)'); gr.addColorStop(1, 'rgba(70,58,44,.18)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { metros: 1.1 });
}
/* lámina pintada con uso (tolva de volqueta): rayones de la carga, abolladuras, pintura saltada y óxido que chorrea (se multiplica por el color) */
const TX_TOLVA = () => lienzo('tolvaGastada', 256, 256, (g, w, h) => {
  let sem = 11; const az = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const x = az() * w, y = az() * h, r = 8 + az() * 22, gg = g.createRadialGradient(x - r * .3, y - r * .3, 0, x, y, r); gg.addColorStop(0, 'rgba(255,255,255,.25)'); gg.addColorStop(.6, 'rgba(150,150,150,.12)'); gg.addColorStop(1, 'rgba(150,150,150,0)'); g.fillStyle = gg; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 70; i++) { const x = az() * w, y = az() * h, L = 10 + az() * 60; g.strokeStyle = `rgba(${150 + az() * 50},${145 + az() * 40},${140 + az() * 40},${.12 + az() * .2})`; g.lineWidth = .5 + az() * 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y + (az() - .5) * 6); g.stroke(); }
  for (let i = 0; i < 14; i++) { const x = az() * w, y = az() * h; g.fillStyle = `rgba(120,116,110,${.3 + az() * .3})`; g.beginPath(); g.ellipse(x, y, 1.5 + az() * 4, 1 + az() * 2.5, az() * 3, 0, PI * 2); g.fill(); }
  for (let i = 0; i < 22; i++) { const x = az() * w, y = az() * h * .8, L = 20 + az() * 80, gg = g.createLinearGradient(0, y, 0, y + L); gg.addColorStop(0, 'rgba(130,85,50,.32)'); gg.addColorStop(1, 'rgba(140,90,50,0)'); g.fillStyle = gg; g.fillRect(x, y, 1.5 + az() * 3, L); }
  for (let i = 0; i < 1400; i++) { const v = 150 + az() * 100; g.fillStyle = `rgba(${v},${v},${v},.12)`; g.fillRect(az() * w, az() * h, 1 + az() * 2, 1 + az() * 2); }
}, { metros: 3.2 });

/* placas de Colombia: amarilla (particular) o blanca (servicio público) */
const LETRAS = 'BCDFGHJKLMNPRSTVWXYZ';
function placa(n, publica) {
  const k = n % 9, t = LETRAS[(k * 7 + 3) % 20] + LETRAS[(k * 11 + 5) % 20] + LETRAS[(k * 3 + 1) % 20] + ' ' + String(100 + (k * 137) % 900);
  return mat({ map: texTexto('placa-' + t + publica, 256, 128, publica ? '#f3f3ef' : '#f2c312', [{ t, s: 62, y: 56, c: '#151515', b: true }, { t: 'BOGOTÁ D.C.', s: 20, y: 106, c: '#151515', b: true }], { borde: '#151515' }), roughness: .45, metalness: .2 });
}
function rotuloMat(texto, c = '#2d5b1c', fondo = '#ffffff') { return mat({ map: texTexto('rot-' + texto + fondo, 512, 128, fondo, [{ t: texto, s: 56, y: 66, c, b: true }]), roughness: .5 }); }

/* ---------- desgaste: polvo y barro que suben desde el piso (en el sombreador, sin texturas) ----------
   «alto»: hasta dónde llega el barro (m sobre el piso); «fuerza»: cuánto tapa; además salpicaduras y manchas sueltas */
const RUIDO_GLSL = `
float sucH(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float sucN(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(sucH(i),sucH(i+vec3(1,0,0)),f.x),mix(sucH(i+vec3(0,1,0)),sucH(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(sucH(i+vec3(0,0,1)),sucH(i+vec3(1,0,1)),f.x),mix(sucH(i+vec3(0,1,1)),sucH(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
const SUCIOS = new Map();
function ensuciar(m, { alto = 1, fuerza = 1, color = 0x6a573f } = {}) {
  const k = m.uuid + '|' + alto + '|' + fuerza + '|' + color; if (SUCIOS.has(k)) return SUCIOS.get(k);
  const s = m.clone(), c = new THREE.Color(color), prev = m.onBeforeCompile, k0 = m.customProgramCacheKey.bind(m);
  s.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.sucColor = { value: c };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSucP; varying float vSucY; varying float vSucV;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSucP = position; vSucY = (modelMatrix * vec4(position, 1.)).y; vSucV = 1. - abs(normalize(objectNormal).y);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSucP; varying float vSucY; varying float vSucV; uniform vec3 sucColor;' + RUIDO_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sucN1 = sucN(vSucP * 2.3) * .65 + sucN(vSucP * 9.) * .35;
        float sucY = vSucY - .02 + (sucN1 - .5) * ${(alto * .7).toFixed(3)};
        float sucF = 1. - smoothstep(${(alto * .3).toFixed(3)}, ${alto.toFixed(3)}, sucY);
        float sucP = 1. - smoothstep(${(alto * .6).toFixed(3)}, ${(alto * 2.2).toFixed(3)}, sucY);
        sucF = clamp(sucF * ${fuerza.toFixed(3)} * (.7 + sucN(vSucP * 23.) * .45) + smoothstep(.7, .9, sucN(vSucP * 6. + 3.)) * ${(.25 * fuerza).toFixed(3)}, 0., .94);
        diffuseColor.rgb = mix(diffuseColor.rgb, sucColor * 1.5, sucP * ${(.3 * fuerza).toFixed(3)});
        diffuseColor.rgb = mix(diffuseColor.rgb, sucColor * (.7 + sucN1 * .5), sucF);
        // chorreados de mugre que bajan por las caras verticales y manchas grandes de uso (rompen el color plano)
        float sucC = smoothstep(.58, .9, sucN(vec3(vSucP.x * 15., vSucP.y * .7, vSucP.z * 15.))) * smoothstep(.3, .7, sucN(vSucP * 1.4 + 7.)) * smoothstep(.55, .9, vSucV);
        float sucM = sucN(vSucP * .8 + 11.);
        diffuseColor.rgb *= (1. - sucC * ${(.26 * fuerza).toFixed(3)}) * (.9 + sucM * .17);
        diffuseColor.rgb = mix(diffuseColor.rgb, sucColor * .55, sucC * ${(.18 * fuerza).toFixed(3)});`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - sucF; roughnessFactor = clamp(mix(roughnessFactor, .96, max(max(sucF, sucP * .4), sucC * .5)) + (sucM - .5) * .14, .04, 1.);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1. - max(sucF, sucP * .5);\n#endif');
  };
  s.customProgramCacheKey = () => k0() + 'sucio' + alto + fuerza;
  SUCIOS.set(k, s); return s;
}
/* desgaste por tipo: la maquinaria trae barro; la camioneta, polvo de obra; los carros, solo lo de la calle */
const DESGASTE = { volqueta: { alto: 1.45, fuerza: 1.1 }, retro: { alto: 1.4, fuerza: 1.1 }, estacas: { alto: 1.05, fuerza: .9 }, grua: { alto: 1.0, fuerza: .85 }, perforadora: { alto: 1.2, fuerza: 1 },
  camioneta: { alto: .62, fuerza: .55, color: 0x8a765c }, carro: { alto: .34, fuerza: .32, color: 0x6c655c }, taxi: { alto: .34, fuerza: .35, color: 0x6c655c } };

/* ---------- forma más orgánica: estrecha el techo (caída de los vidrios) y redondea la planta en las puntas ---------- */
function ahusar(grupo, s) {
  const e = .01;
  grupo.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, nr = o.geometry.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = s(x, y);
      const kx = (s(x + e, y) - s(x - e, y)) / (2 * e), ky = (s(x, y + e) - s(x, y - e)) / (2 * e);
      p.setZ(i, z * k);
      if (nr) { const nz = nr.getZ(i), a = nr.getX(i) - nz * z * kx / k, b = nr.getY(i) - nz * z * ky / k, c = nz / k, L = Math.hypot(a, b, c) || 1; nr.setXYZ(i, a / L, b / L, c / L); }
    }
    p.needsUpdate = true; if (nr) nr.needsUpdate = true; o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox();
  });
}
const suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- sombra de contacto (oscurece el piso justo debajo: el vehículo se asienta) ---------- */
const TX_SOMBRA = () => lienzo('sombraContacto', 128, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.filter = 'blur(14px)'; g.fillStyle = 'rgba(0,0,0,1)';
  const r = 18, x0 = 22, y0 = 22, x1 = w - 22, y1 = h - 22; g.beginPath(); g.moveTo(x0 + r, y0); g.arcTo(x1, y0, x1, y1, r); g.arcTo(x1, y1, x0, y1, r); g.arcTo(x0, y1, x0, y0, r); g.arcTo(x0, y0, x1, y0, r); g.fill();
}, { rep: false });
const MAT_SOMBRA = () => una('sombra', () => new THREE.MeshBasicMaterial({ map: TX_SOMBRA(), color: 0x000000, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
function sombraContacto(V) {
  const geo = una('geoSombra', () => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-PI / 2); return g; });
  const g = new THREE.Group(); V.cuerpo.add(g);       // en el marco del cuerpo (x a lo largo), sin cabeceo
  const pon = (x, z, l, a, op) => { const m = MAT_SOMBRA().clone(); m.opacity = op; const s = new THREE.Mesh(geo, m); s.scale.set(l, 1, a); s.position.set(x, .035, z);
    s.castShadow = s.receiveShadow = false; s.renderOrder = 1; s.userData.sinAO = true; g.add(s); };
  const xs = V.ruedas.map(w => w.x), x0 = Math.min(...xs), x1 = Math.max(...xs);
  pon((x0 + x1) / 2, 0, (x1 - x0) + V.ancho * .95, V.ancho * 1.3, V.largo > 6 ? .62 : .58);
  for (const w of V.ruedas) { pon(w.x, w.z, w.r * 2.1, w.a * 1.6 + .12, .5); pon(w.x, w.z, w.r * 1.15, w.a * 1.05, .55); }
}

/* ---------- huellas de llanta en la tierra: una sola malla instanciada para toda la obra ---------- */
const HUELLA = { max: MOVIL ? 240 : 900, i: 0, obj: null, t: 0, nacio: null, mt: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color(), cuenta: 0 };
const TX_HUELLA = () => lienzo('huellaLlanta', 64, 128, (g, w, h) => {
  // tierra removida por la llanta: color de barro (se mezcla, no multiplica, así se ve tierra también sobre el pasto),
  // bordes difusos, tacos de la banda en V más oscuros y un poco de tierra suelta a los lados
  const im = g.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, e = 1 - Math.abs(x - w / 2) / (w / 2), borde = Math.min(1, e / .28), u = Math.abs(x - w / 2) / (w / 2);
    const taco = ((y + u * 9) % 9) < 4 && u > .14 && u < .82 ? 1 : 0, n = Math.random();
    const v = taco ? -26 : 8; d[i] = 128 + v + n * 14; d[i + 1] = 104 + v + n * 12; d[i + 2] = 76 + v + n * 10;
    d[i + 3] = 255 * Math.max(0, Math.min(1, borde * (.62 + taco * .3) + (n - .5) * .25 * borde));
  }
  g.putImageData(im, 0, 0);
}, { rep: false });
function crearHuellas() {
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-PI / 2);
  const m = new THREE.MeshLambertMaterial({ map: TX_HUELLA(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  // el canal rojo del color de cada instancia es la fuerza de la huella (se borra con el tiempo)
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\n diffuseColor.a *= vColor.r;\n#endif'); };
  const im = new THREE.InstancedMesh(geo, m, HUELLA.max); im.frustumCulled = false; im.renderOrder = 1; im.userData.sinAO = true; im.castShadow = false; im.receiveShadow = true;
  const cero = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < HUELLA.max; i++) { im.setMatrixAt(i, cero); im.setColorAt(i, new THREE.Color(0, 0, 0)); }
  HUELLA.nacio = new Float32Array(HUELLA.max).fill(-1e9); HUELLA.obj = im;
}
function marcarHuella(V, x, y, z, rumbo, ancho, largo) {
  if (!HUELLA.obj) crearHuellas();
  if (!HUELLA.obj.parent && V.raiz.parent) V.raiz.parent.add(HUELLA.obj);
  const i = HUELLA.i; HUELLA.i = (i + 1) % HUELLA.max;
  HUELLA.e.set(0, rumbo, 0); HUELLA.q.setFromEuler(HUELLA.e); HUELLA.v.set(x, y + .03, z); HUELLA.s.set(ancho, 1, largo);
  HUELLA.mt.compose(HUELLA.v, HUELLA.q, HUELLA.s); HUELLA.obj.setMatrixAt(i, HUELLA.mt); HUELLA.obj.instanceMatrix.needsUpdate = true;
  HUELLA.nacio[i] = HUELLA.t; HUELLA.obj.setColorAt(i, HUELLA.c.setRGB(.48, .48, .48)); if (HUELLA.obj.instanceColor) HUELLA.obj.instanceColor.needsUpdate = true; HUELLA.cuenta = Math.min(HUELLA.max, HUELLA.cuenta + 1);
}
/* las huellas se van borrando: la fuerza (canal rojo del color de la instancia) baja hasta 0 */
function pasoHuellas(dt) {
  if (!HUELLA.obj) return; HUELLA.t += dt;
  if ((HUELLA._acum = (HUELLA._acum || 0) + dt) < .4) return; HUELLA._acum = 0;
  const ic = HUELLA.obj.instanceColor;
  for (let i = 0; i < HUELLA.max; i++) { const edad = HUELLA.t - HUELLA.nacio[i]; if (edad > 260) continue;
    const k = .48 * (1 - Math.min(1, Math.max(0, (edad - 30) / 170))); ic.setXYZ(i, k, k, k); }
  ic.needsUpdate = true;
}

/* ---------- geometría ---------- */
/* arco de rueda: puntos del contorno que pasan por encima de la rueda (centro cx, cy, radio R) desde la línea y0 */
function arco(cx, cy, R, y0, n = 12) {
  const a = Math.asin(Math.max(-1, Math.min(1, (y0 - cy) / R))), out = [];
  for (let i = 0; i <= n; i++) { const t = PI - a - (PI - 2 * a) * i / n; out.push([cx + Math.cos(t) * R, cy + Math.sin(t) * R, 0]); }
  return out;
}
/* contorno con esquinas redondeadas: cada punto [x, y, radio] */
function forma(pts) {
  const s = new THREE.Shape(), n = pts.length, V2 = (x, y) => new THREE.Vector2(x, y);
  const esq = pts.map((p, i) => {
    const P = V2(p[0], p[1]), A = V2(...pts[(i - 1 + n) % n]), B = V2(...pts[(i + 1) % n]), r = p[2] || 0;
    if (!r) return { P, a: P, b: P, r };
    const da = A.clone().sub(P), db = B.clone().sub(P), la = da.length(), lb = db.length();
    return { P, a: P.clone().add(da.multiplyScalar(Math.min(r, la * .48) / la)), b: P.clone().add(db.multiplyScalar(Math.min(r, lb * .48) / lb)), r };
  });
  s.moveTo(esq[0].b.x, esq[0].b.y);
  for (let i = 1; i <= n; i++) { const e = esq[i % n]; s.lineTo(e.a.x, e.a.y); if (e.r) s.quadraticCurveTo(e.P.x, e.P.y, e.b.x, e.b.y); }
  return s;
}
/* perfil lateral extruido a lo ancho (z), centrado, con bisel que redondea los bordes sin crecer el contorno */
function perfil(pts, ancho, m, bisel = .06) {
  const prof = Math.max(.002, ancho - 2 * bisel);
  const g = new THREE.ExtrudeGeometry(forma(pts), { depth: prof, bevelEnabled: bisel > 0, bevelThickness: bisel, bevelSize: bisel, bevelOffset: -bisel, bevelSegments: SEG.bisel, curveSegments: SEG.curva });
  g.translate(0, 0, -prof / 2);
  const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; return me;
}
/* barra entre dos puntos del plano x-y (a la altura z), de grosor «g» y ancho «w» en z; «fuera» la corre hacia su normal */
function barra(x1, y1, x2, y2, z, g, w, m, fuera = 0) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = dy / L, ny = -dx / L;
  const me = caja(L, g, w, m, (x1 + x2) / 2 + nx * fuera, (y1 + y2) / 2 + ny * fuera, z); me.rotation.z = Math.atan2(dy, dx); return me;
}
const espejo = (m, z) => { const o = m.clone(); o.position.z = -m.position.z; if (z) o.rotation.y = PI - m.rotation.y; return o; };
/* plano con textura (rótulo, placa) mirando hacia +z (lado izquierdo) o la dirección indicada */
function lamina(w, h, m, x, y, z, rotY = 0) { const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); me.position.set(x, y, z); me.rotation.y = rotY; return me; }

/* ---------- ruedas ---------- */
const GEO = new Map();
function geoRueda(r, a, doble, tipoRin) {
  const k = [r, a, doble, tipoRin].join('|'); if (GEO.has(k)) return GEO.get(k);
  const ri = r * (doble || tipoRin === 'camion' ? .58 : .66), V2 = (x, y) => new THREE.Vector2(x, y);
  const perfilLl = (h, o) => [V2(ri, o - h * .9), V2(r * .86, o - h), V2(r * .97, o - h * .8), V2(r, o - h * .48), V2(r, o + h * .48), V2(r * .97, o + h * .8), V2(r * .86, o + h), V2(ri, o + h * .9)];
  const pts = doble ? [...perfilLl(a / 4 * .96, -a / 4), ...perfilLl(a / 4 * .96, a / 4)] : perfilLl(a / 2, 0);
  const n = pts.length - 1, bandas = doble ? [[3 / n, 4 / n], [11 / n, 12 / n]] : [[3 / n, 4 / n]];
  const llanta = new THREE.LatheGeometry(pts, SEG.lat); llanta.rotateX(PI / 2);
  const h = a / 2;
  const rinP = [V2(.001, -h * .5), V2(ri * .96, -h * .5), V2(ri * .96, h * .62), V2(ri * 1.03, h * .8), V2(ri * .9, h * .74), V2(ri * .8, h * .5), V2(ri * .32, h * .6), V2(ri * .2, h * .82), V2(.001, h * .86)];
  const rin = new THREE.LatheGeometry(rinP, SEG.lat); rin.rotateX(PI / 2);
  // huecos del rin (rayos) y pernos
  const hs = [], nh = tipoRin === 'camion' ? 8 : 5;
  for (let i = 0; i < nh; i++) {
    const t = i / nh * PI * 2, b = new THREE.BoxGeometry(ri * (tipoRin === 'camion' ? .16 : .3), ri * (tipoRin === 'camion' ? .16 : .2), .02);
    b.rotateZ(t); b.translate(Math.cos(t) * ri * .58, Math.sin(t) * ri * .58, h * .58); hs.push(b);
    const p = new THREE.CylinderGeometry(ri * .035, ri * .035, .03, 6); p.rotateX(PI / 2); p.translate(Math.cos(t + .3) * ri * .27, Math.sin(t + .3) * ri * .27, h * .78); hs.push(p);
  }
  const huecos = unir(hs);
  const out = { llanta, rin, huecos, tex: texLlanta(bandas, 'llanta' + n) };
  GEO.set(k, out); return out;
}
function unir(gs) { const pos = [], nor = []; for (const g of gs) { const ng = g.index ? g.toNonIndexed() : g; pos.push(...ng.attributes.position.array); nor.push(...ng.attributes.normal.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g; }
const MAT_LLANTA = new Map();
function rueda(r, a, { doble = false, rin = 'carro', lado = 1 } = {}) {
  const G = geoRueda(r, a, doble, rin);
  const ml = MAT_LLANTA.get(G.tex.uuid) || (MAT_LLANTA.set(G.tex.uuid, mat({ map: G.tex, color: 0xffffff, roughness: .9 })), MAT_LLANTA.get(G.tex.uuid));
  const piv = new THREE.Group(), giro = new THREE.Group(), lad = new THREE.Group(); piv.add(giro); giro.add(lad); if (lado < 0) lad.rotation.y = PI;
  const mr = rin === 'camion' ? RIN_CAMION : rin === 'maquina' ? pintura(0xd8a326, { mate: true }) : ALUM;
  for (const [g, m] of [[G.llanta, ml], [G.rin, mr], [G.huecos, NEGRO]]) { const me = new THREE.Mesh(g, m); me.castShadow = true; me.receiveShadow = true; lad.add(me); }
  return { piv, giro };
}

/* ---------- partes compartidas ---------- */
/* cabina de camión de frente plano (tipo NPR/Hino). Origen: centro de la cabina, piso de la cabina; rueda delantera en (wx, wy) */
function cabinaFrontal(F, c, { W = 2.24, Lc = 1.75, H = 2.1, wx = 0, wy = -.2, R = .6 } = {}) {
  const pin = pintura(c), x0 = -Lc / 2, x1 = Lc / 2;
  // cascarón con parabrisas inclinado y techo redondeado; se estrecha arriba y se redondea en las esquinas del frente
  const T = new THREE.Group(), sl = (y) => x1 + .045 - .21 * (y - 1.02) / (H - 1.18);
  T.add(perfil([[x0, 0, .05], ...arco(wx, wy, R, 0), [x1 - .02, 0, .05], [x1 + .03, .5, .08], [x1 + .045, 1.02, .12], [x1 - .165, H - .16, .26], [x1 - .42, H, .3], [x0 + .06, H, .14], [x0, H - .5, .06]], W, pin, .13));
  T.add(perfil([[sl(1.1) + .026, 1.1, 0], [sl(H - .22) + .026, H - .22, 0], [sl(H - .22) - .02, H - .22, 0], [sl(1.1) - .02, 1.1, 0]], W - .24, VID, .015));
  T.add(perfil([[-.08, 1.08, .02], [sl(1.08) - .09, 1.08, .02], [sl(H - .26) - .1, H - .26, .06], [-.08, H - .26, .05]], W + .014, VID, 0));
  ahusar(T, (x, y) => (1 - .06 * suave(1.45, H, y)) * (1 - .05 * Math.pow(suave(x1 - .4, x1 + .06, x), 1.5)));
  while (T.children.length) F.add(T.children[0]);
  F.add(perfil(arco(wx, wy, R - .005, .02, 10).concat(arco(wx, wy, R - .07, .02, 10).reverse()), W - .08, PLAST, 0));
  // marco negro bajo el parabrisas y logo
  F.add(barra(sl(1.0) + .01, 1.0, sl(1.08) + .02, 1.08, 0, .04, W - .3, NEGRO, .01));
  F.add(caja(.02, .07, .3, CROMO, x1 + .06, 1.18 - .2, 0));
  for (const l of [-1, 1]) {
    const z = l * (W / 2 + .004);
    F.add(caja(.014, 1.0, .012, NEGRO, -.14, .52, z));
    F.add(caja(.16, .035, .03, CROMO, -.04, 1.0, l * (W / 2 + .012)));
    // franjas decorativas de fábrica a lo largo de la cabina
    F.add(caja(Lc - .32, .11, .012, mat({ color: 0xb3261e, roughness: .4 }), -.1, .64, l * (W / 2 + .004))); F.add(caja(Lc - .32, .035, .012, mat({ color: 0x1f3550, roughness: .4 }), -.1, .76, l * (W / 2 + .004)));
    // espejos con brazo
    F.add(caja(.04, .04, .36, NEGRO, x1 - .12, H * .66, l * (W / 2 + .16))); F.add(caja(.04, .04, .36, NEGRO, x1 - .12, H * .4, l * (W / 2 + .16)));
    F.add(caja(.1, .44, .2, NEGRO, x1 - .1, H * .55, l * (W / 2 + .34), { r: .04 }));
    F.add(caja(.08, .16, .17, NEGRO, x1 + .02, .3, l * (W / 2 + .14), { r: .04 }));
    // faros y direccionales
    F.add(caja(.07, .2, .44, FARO, x1 + .03, .36, l * (W / 2 - .36), { r: .05 }));
    F.add(caja(.06, .14, .13, AMBAR, x1 + .03, .36, l * (W / 2 - .08), { r: .03 }));
    // escalones detrás de la rueda
    for (const y of [-.28, .1]) F.add(caja(.36, .05, .2, ACERO, x0 + .3, y, l * (W / 2 - .06)));
    F.add(caja(.04, .5, .04, ACERO, x0 + .14, -.05, l * (W / 2 - .02)));
  }
  F.add(caja(.04, .34, W * .6, mat({ map: TX_REJILLA(), roughness: .5, metalness: .4 }), x1 + .03, .72, 0));
  F.add(caja(.03, .05, .5, CROMO, x1 + .055, .96, 0));
  F.add(caja(.24, .3, W + .04, GRIS, x1 + .07, .05, 0, { r: .05 }));                       // bómper
  F.add(caja(.3, .05, W - .34, NEGRO, x1 - .3, H - .06, 0));                                // visera
  for (const z of [-.4, 0, .4]) F.add(caja(.05, .04, .12, AMBAR, x1 - .48, H + .02, z));    // luces de gálibo
  for (const z of [-.35, .3]) F.add(barra(sl(1.16) + .03, 1.16, sl(1.55) + .03, 1.55, z, .02, .03, NEGRO, .02));   // limpiabrisas
}
/* chasis de camión: largueros, travesaños, tanque, caja de baterías, guardafangos traseros y bómper trasero con cinta */
function chasisCamion(F, V, { x0, x1, y = .62, ejes, tanque = .2, sub = null }) {
  for (const l of [-1, 1]) F.add(caja(x1 - x0, .26, .1, CHASIS, (x0 + x1) / 2, y, l * .45));
  if (sub) for (const l of [-1, 1]) F.add(caja(sub[1] - sub[0], .2, .12, CHASIS, (sub[0] + sub[1]) / 2, .84, l * .45));
  for (let x = x0 + .3; x < x1; x += 1.1) F.add(caja(.08, .2, .8, CHASIS, x, y, 0));
  F.add(cil(.27, .27, 1.05, ALUM, tanque, .58, -1.0, 18).rotateZ(PI / 2));
  for (const s of [-.4, .4]) F.add(cil(.29, .29, .04, CHASIS, tanque + s, .58, -1.0, 18).rotateZ(PI / 2));
  F.add(caja(.6, .46, .4, NEGRO, tanque, .6, 1.0, { r: .03 }));
  for (const ex of ejes) { F.add(cil(.09, .09, 1.7, CHASIS, ex.x, ex.r, 0, 10).rotateX(PI / 2)); if (ex.trasero) F.add(new THREE.Mesh(new THREE.SphereGeometry(.24, 12, 8), CHASIS).translateX(ex.x).translateY(ex.r)); }
  const ultimo = Math.min(...ejes.map(e => e.x));
  for (const l of [-1, 1]) F.add(caja(.03, .5, .56, PLAST, ultimo - .62, .4, l * .92));
  const xr = V.largo / 2;
  F.add(caja(.12, .16, 2.2, mat({ map: TX_CINTA(), roughness: .4 }), -xr + .08, .5, 0));
  for (const l of [-1, 1]) { F.add(caja(.04, .5, .04, CHASIS, -xr + .25, .62, l * .7)); }
}
/* luces traseras de camión (cuerpo) */
function lucesTraseras(F, V, x, y, z, L) { for (const l of [-1, 1]) { F.add(caja(.07, .16, .3, L.stop, x, y, l * z, { r: .03 })); F.add(caja(.07, .1, .1, L.rev, x, y - .15, l * (z - .08), { r: .02 })); F.add(caja(.07, .1, .1, AMBAR, x, y - .15, l * (z + .06), { r: .02 })); } }

let VID_N = 0;
/* tipos: camioneta, estacas, grua, perforadora, volqueta, retro (retrocargadora), carro, taxi */
export function vehiculo(tipo, { color = null, rotulo = null } = {}) {
  const n = ++VID_N;
  const R = new THREE.Group(), cuerpo = new THREE.Group(); R.add(cuerpo);
  const susp = new THREE.Group(), carro = new THREE.Group(); cuerpo.add(susp); susp.add(carro);
  const ruedas = [];
  const V = { id: 10000 + n, tipo, raiz: R, cuerpo, x: 0, z: 0, rumbo: 0, vel: 0, vmax: 6, vehiculo: true, ruedas, extras: {}, oculto: false,
    acel: 2.6, freno: 4, suspension: { pitch: .011, roll: .02, alto: .6 } };
  // luces propias (para freno, reversa y baliza)
  const L = { stop: mat({ color: 0x7a1010, emissive: 0xff2414, emissiveIntensity: .2, roughness: .25 }).clone(), rev: mat({ color: 0xdcdcdc, emissive: 0xffffff, emissiveIntensity: 0, roughness: .2 }).clone(), baliza: null };
  V._luces = L;
  const F = new THREE.Group();          // partes fijas de la carrocería (se funden al final)
  const ponRueda = (x, z, r, a, op = {}) => { const w = rueda(r, a, { ...op, lado: z < 0 ? -1 : 1 }); w.piv.position.set(x, r, z); cuerpo.add(w.piv); ruedas.push({ w: w.piv, giro: w.giro, r, x, z, a }); };
  const baliza = (x, y, z) => { L.baliza = mat({ color: 0xf0a020, emissive: 0xff9a10, emissiveIntensity: .4, roughness: .2, transparent: true, opacity: .92 }).clone();
    carro.add(cil(.09, .1, .06, NEGRO, x, y, z, 12)); const b = cil(.075, .085, .14, L.baliza, x, y + .1, z, 12); b.castShadow = false; carro.add(b); };

  if (tipo === 'carro' || tipo === 'taxi') {
    // turismos: sedán, hatchback y camioneta SUV; el taxi es un hatchback compacto (tipo Picanto/Spark) con aviso
    const taxi = tipo === 'taxi', forma = taxi ? 'taxi' : ['sedan', 'suv', 'hatch', 'sedan', 'suv'][n % 5];
    const P = {
      sedan: { Lg: 4.3, r: .33, Ra: .4, yb: .25, capo: .76, cint: .98, techo: 1.45, cowl: .98, t0: -.02, t1: -.9, lun: -1.62, xf: 1.36, xr: -1.34, cola: 'baul' },
      hatch: { Lg: 4.3, r: .33, Ra: .4, yb: .25, capo: .8, cint: 1.0, techo: 1.5, cowl: 1.02, t0: .1, t1: -1.6, lun: -2.02, xf: 1.38, xr: -1.36, cola: 'porton' },
      suv:   { Lg: 4.3, r: .37, Ra: .46, yb: .36, capo: .98, cint: 1.13, techo: 1.68, cowl: 1.08, t0: .3, t1: -1.72, lun: -2.04, xf: 1.38, xr: -1.36, cola: 'porton' },
      taxi:  { Lg: 4.0, r: .31, Ra: .38, yb: .24, capo: .78, cint: .98, techo: 1.5, cowl: .84, t0: .02, t1: -1.5, lun: -1.88, xf: 1.26, xr: -1.22, cola: 'porton' },
    }[forma];
    const { Lg, r, Ra, yb, capo, cint, techo, cowl, t0, t1, lun, xf, xr } = P, W = 1.78, h = Lg / 2, porton = P.cola === 'porton', suv = forma === 'suv';
    const c = color ?? (taxi ? 0xe8b51e : [0xc9cdd1, 0x22303f, 0x6b2426, 0x2b2e31, 0xecebe6, 0x5d6267, 0xb3a68f, 0xe2e2dd, 0x9aa0a6][n % 9]);
    V.largo = Lg; V.ancho = 1.75; V.suspension = { pitch: .013, roll: suv ? .034 : .026, alto: suv ? .7 : .55 }; V.acel = 2.6; V.freno = 4.5;
    const pin = pintura(c, taxi ? { metal: .05 } : {});
    // carrocería baja: bómper, capó, cintura y baúl (o portón)
    const cola = porton ? [[lun - .02, cint + .02, .04], [-h + .03, cint - .04, .14], [-h - .01, capo - .06, .14]] : [[lun, cint + .03, .04], [-h + .12, cint + .01, .22], [-h - .01, capo - .1, .12]];
    F.add(perfil([[-h + .05, yb + .08, .08], ...arco(xr, r, Ra, yb), ...arco(xf, r, Ra, yb), [h - .05, yb + .05, .08], [h + .02, capo - .26, .12], [h - .03, capo - .02, .18],
      [cowl + .35, cint - .05, .7], [cowl, cint, .04], ...cola], W, pin, .14));
    // invernadero: vidrio con techo pintado encima; los parales van por fuera
    const gh = [[cowl - .02, cint - .01], [t0, techo, .16], [t1, techo, .16], [porton ? -h + .1 : lun, porton ? cint + .02 : cint, 0]];
    F.add(perfil([[gh[0][0], gh[0][1], 0], gh[1], gh[2], [gh[3][0], gh[3][1], 0]], W - .26, VID, .1));
    F.add(perfil([[gh[1][0] + .12, techo - .07, 0], [gh[1][0] - .02, techo + .03, .08], [gh[2][0] + .02, techo + .03, .08], [gh[2][0] - .1, techo - .07, 0]], W - .23, pin, .05));
    for (const l of [-1, 1]) {
      const z = l * ((W - .26) / 2 - .004), zs = l * (W / 2 + .001);
      F.add(barra(gh[0][0] - .02, gh[0][1] + .02, gh[1][0], gh[1][1], z, .06, .05, pin));                        // paral A
      const xb = (t0 + t1) / 2 + (porton ? .25 : .05);
      F.add(caja(.09, techo - cint, .05, NEGRO, xb, (techo + cint) / 2, z));                                       // paral B (negro brillante)
      if (porton) { F.add(barra(t1, techo - .02, gh[3][0] + .02, gh[3][1] + .04, z, .26, .05, pin, -.1)); F.add(caja(.06, techo - cint, .05, NEGRO, (xb + t1) / 2 - .1, (techo + cint) / 2, z)); }
      else F.add(barra(gh[2][0] + .02, gh[2][1] - .02, gh[3][0] + .06, gh[3][1] + .03, z, .2, .05, pin, -.07));
      // marco negro de las ventanas (moldura bajo el vidrio)
      F.add(caja(gh[0][0] - gh[3][0] - .1, .04, .05, NEGRO, (gh[0][0] + gh[3][0]) / 2, cint + .02, z));
      // líneas de puertas, manijas, espejos, moldura inferior
      for (const x of [cowl - .04, xb, porton ? xr + .55 : -1.48]) F.add(caja(.012, cint - yb - .2, .012, NEGRO, x, (cint + yb + .2) / 2, zs));
      for (const x of [xb + .45, xb - .55]) F.add(caja(.14, .03, .02, taxi ? NEGRO : CROMO, x, cint - .12, l * (W / 2 + .006)));
      F.add(caja(.16, .1, .2, pin, cowl - .14, cint + .07, l * (W / 2 + .07), { r: .04 })); F.add(caja(.07, .05, .1, NEGRO, cowl - .1, cint + .02, l * (W / 2 - .02)));
      F.add(caja(xf - xr - Ra * 2 - .1, .09, .02, suv ? PLAST : NEGRO, (xf + xr) / 2, yb + .1, l * (W / 2 - .005)));
      if (suv) for (const x of [xf, xr]) F.add(perfil(arco(x, r, Ra + .06, yb, 12).concat(arco(x, r, Ra, yb + .01, 12).reverse()), .08, PLAST, .02).translateZ(l * (W / 2 - .03)));
      // luces: faros alargados con luz diurna, stops que envuelven la esquina, reversa
      F.add(caja(.1, .1, .42, FARO, h - .07, capo - .12, l * .58, { r: .04 })); F.add(caja(.06, .022, .36, FARO, h - .04, capo - .2, l * .6));
      F.add(caja(.08, .12, .4, L.stop, -h + .03, porton ? cint - .1 : cint - .1, l * .6, { r: .04 }));
      F.add(caja(.07, .06, .12, L.rev, -h + .02, capo - .18, l * .5, { r: .02 }));
      F.add(caja(.1, .05, .08, AMBAR, h - .1, yb + .2, l * .72, { r: .02 }));
    }
    // frente: parrilla, toma de aire y bómperes; atrás difusor
    F.add(caja(.06, .14, .7, NEGRO, h - .01, capo - .24, 0, { r: .04 })); F.add(caja(.04, .05, .14, CROMO, h + .025, capo - .23, 0));
    F.add(caja(.06, .1, 1.0, PLAST, h, yb + .12, 0, { r: .03 })); F.add(caja(.07, .1, 1.2, PLAST, -h + .02, yb + .16, 0, { r: .03 }));
    F.add(caja(Lg - .5, .12, W - .24, CHASIS, 0, yb, 0));
    for (const x of [xf, xr]) F.add(perfil(arco(x, r, Ra - .005, yb + .02, 10).concat(arco(x, r, Ra - .07, yb + .02, 10).reverse()), W - .06, PLAST, 0));   // pasos de rueda oscuros
    const pl = placa(n, taxi); F.add(lamina(.34, .17, pl, h + .035, yb + .3, 0, PI / 2)); F.add(lamina(.34, .17, pl, -h - .03, capo - .05, 0, -PI / 2));
    if (suv) for (const l of [-1, 1]) F.add(caja(-t1 + t0 - .2, .05, .05, NEGRO, (t0 + t1) / 2, techo + .06, l * .6));
    if (!suv && !taxi) F.add(caja(.4, .04, .05, NEGRO, -.5, techo + .04, 0, { r: .02 }));      // antena aleta
    if (taxi) {
      const mt = mat({ map: texTexto('taxi-techo', 256, 96, '#f6f4ea', [{ t: 'TAXI', s: 60, y: 50, c: '#151515', b: true }], { borde: '#151515' }), roughness: .4, emissive: 0x333322 });
      F.add(caja(.44, .14, .2, mat({ color: 0xf6f4ea, roughness: .4 }), -.7, techo + .1, 0, { r: .04 }));
      F.add(lamina(.42, .13, mt, -.7, techo + .1, .102)); F.add(lamina(.42, .13, mt, -.7, techo + .1, -.102, PI));
      // franja de cuadros a los lados (servicio público)
      const cu = mat({ map: lienzo('cuadrosTaxi', 128, 16, (g, w, hh) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#141414' : '#f2c21b'; g.fillRect(i * 8, j * 8, 8, 8); } }, { metros: .5 }), roughness: .4 });
      for (const l of [-1, 1]) F.add(lamina(Lg * .6, .08, cu, -.1, cint - .24, l * (W / 2 + .004), l > 0 ? 0 : PI));
    }
    V._ahusar = (x, y) => (1 - .15 * suave(cint - .02, techo, y)) * (1 - .1 * Math.pow(suave(h - .62, h + .03, Math.abs(x)), 1.4));
    for (const [x, z] of [[xf, .76], [xf, -.76], [xr, .76], [xr, -.76]]) ponRueda(x, z, r, suv ? .23 : .21);
  } else if (tipo === 'camioneta') {
    // camioneta doble cabina (tipo Hilux) con platón y equipo de topografía
    const c = color ?? 0xf1f1ee, pin = pintura(c, { metal: .05 }), W = 1.88, h = 2.64, r = .39, xf = 1.66, xr = -1.56;
    V.largo = 5.3; V.ancho = 1.9; V.suspension = { pitch: .012, roll: .03, alto: .75 }; V.acel = 2.3; V.freno = 4.2;
    F.add(perfil([[-h + .04, .5, .06], [-h + .04, .36, .04], ...arco(xr, r, .47, .32), ...arco(xf, r, .47, .32), [h - .06, .36, .06], [h + .02, .62, .08], [h - .04, .98, .14],
      [1.25, 1.12, .3], [.82, 1.15, .04], [-.7, 1.16, .04], [-.72, .88, 0], [-h + .02, .88, .04]], W, pin, .1));
    const gh = [[.86, 1.12], [.18, 1.7], [-.6, 1.71], [-.66, 1.14]];
    F.add(perfil([[gh[0][0], gh[0][1], 0], [gh[1][0], gh[1][1], .12], [gh[2][0], gh[2][1], .06], [gh[3][0], gh[3][1], 0]], 1.64, VID, .1));
    F.add(perfil([[gh[1][0] + .1, gh[1][1] - .07, 0], [gh[1][0] - .02, gh[1][1] + .03, .07], [gh[2][0] + .02, gh[2][1] + .03, .05], [gh[2][0] - .03, gh[2][1] - .07, 0]], 1.67, pin, .05));
    for (const l of [-1, 1]) {
      const z = l * .81, zs = l * (W / 2 + .001);
      F.add(barra(gh[0][0] - .02, gh[0][1] + .03, gh[1][0], gh[1][1], z, .06, .05, pin));
      F.add(caja(.08, .56, .05, pin, -.12, 1.43, z)); F.add(caja(.1, .58, .05, pin, -.63, 1.43, z));
      for (const x of [.84, -.12, -.68]) F.add(caja(.012, .66, .012, NEGRO, x, .82, zs));
      for (const x of [.3, -.45]) F.add(caja(.13, .03, .02, CROMO, x, 1.02, l * (W / 2 + .006)));
      F.add(caja(.14, .12, .2, NEGRO, gh[0][0] - .12, 1.22, l * 1.0, { r: .04 }));
      // guardabarros de plástico y estribo
      for (const x of [xf, xr]) F.add(perfil(arco(x, r, .52, .32, 10).concat(arco(x, r, .44, .32, 10).reverse()), .1, PLAST, .02).translateZ(l * (W / 2 - .02)));
      F.add(caja(1.5, .05, .2, ACERO, .1, .42, l * (W / 2 + .04)));
      // platón: paredes y compuerta
      F.add(caja(1.92, .32, .07, pin, -1.66, 1.02, l * .9, { r: .03 })); F.add(caja(1.92, .04, .1, PLAST, -1.66, 1.19, l * .9));
      F.add(caja(.08, .2, .36, FARO, h - .06, .86, l * .6, { r: .05 }));
      F.add(caja(.07, .3, .14, L.stop, -h + .02, .98, l * .8, { r: .03 })); F.add(caja(.06, .08, .12, L.rev, -h + .015, .79, l * .8, { r: .02 }));
    }
    F.add(caja(.07, .34, 1.78, pin, -h + .05, 1.02, 0, { r: .03 })); F.add(caja(.08, .05, 1.8, PLAST, -h + .05, 1.19, 0));
    F.add(caja(1.9, .03, 1.72, PLAST, -1.66, .9, 0));
    F.add(caja(.07, .3, .9, mat({ map: TX_REJILLA(), roughness: .5, metalness: .4 }), h - .02, .78, 0, { r: .03 })); F.add(caja(.05, .05, 1.0, CROMO, h + .01, .93, 0));
    F.add(caja(.2, .22, 1.92, PLAST, h, .46, 0, { r: .06 })); F.add(caja(.2, .2, 1.9, CROMO, -h, .55, 0, { r: .05 }));
    F.add(caja(h * 2 - .7, .12, W - .3, CHASIS, -.1, .36, 0));
    // barras de techo y equipo de topografía en el platón
    for (const l of [-1, 1]) F.add(caja(1.0, .05, .05, NEGRO, -.22, 1.78, l * .62));
    for (const x of [-.55, .1]) F.add(caja(.05, .04, 1.3, NEGRO, x, 1.81, 0));
    F.add(caja(.9, .3, .4, mat({ color: 0xd27a1e, roughness: .5 }), -1.3, 1.07, .45, { r: .04 }));
    F.add(caja(.5, .28, .32, mat({ color: 0x2b3c55, roughness: .5 }), -2.0, 1.06, -.45, { r: .04 }));
    F.add(cil(.05, .05, 1.4, mat({ color: 0xd8d2b8, roughness: .5 }), -1.7, .98, -.1, 8).rotateZ(PI / 2));
    const pl = placa(n, false); F.add(lamina(.34, .17, pl, h + .11, .48, 0, PI / 2)); F.add(lamina(.34, .17, pl, -h - .005, .8, 0, -PI / 2));
    if (rotulo) { const m = rotuloMat(rotulo); F.add(lamina(1.1, .27, m, .35, .82, W / 2 + .01)); F.add(lamina(1.1, .27, m, .35, .82, -W / 2 - .01, PI)); }
    for (const [x, z] of [[xf, .79], [xf, -.79], [xr, .79], [xr, -.79]]) ponRueda(x, z, r, .27);
    V._ahusar = (x, y) => (1 - .13 * suave(1.13, 1.74, y)) * (1 - .07 * Math.pow(suave(h - .55, h + .03, Math.abs(x)), 1.4));
  } else if (tipo === 'retro') {
    // retrocargadora: cargador adelante (+x), retroexcavadora atrás que gira hacia donde trabaja
    const AM = pintura(color ?? 0xd8a326, { mate: true });
    V.largo = 6.2; V.ancho = 2.3; V.vmax = 3.5; V.acel = 1.2; V.freno = 3; V.suspension = { pitch: .008, roll: .012, alto: 1.1 };
    // bastidor, motor con capó inclinado y guardabarros
    F.add(caja(3.6, .5, 1.0, CHASIS, -.1, .82, 0));
    F.add(perfil([[.2, .95, 0], [2.08, .95, .06], [2.12, 1.55, .1], [1.95, 1.72, .14], [.3, 1.98, .1], [.2, 1.98, 0]], 1.05, AM, .12));
    F.add(caja(.04, .45, .7, mat({ map: TX_PERSIANA(), roughness: .5 }), 2.13, 1.25, 0));
    for (const l of [-1, 1]) {
      F.add(caja(.04, .3, .02, mat({ map: TX_PERSIANA(), roughness: .5 }), 1.2, 1.55, l * .53));
      F.add(caja(.08, .12, .22, FARO, 2.0, 1.75, l * .38, { r: .04 }));
      F.add(perfil(arco(1.35, .55, .74, .9, 10).concat(arco(1.35, .55, .64, .9, 10).reverse()), .42, AM, .03).translateZ(l * 1.02));
      F.add(perfil(arco(-1.25, .78, 1.0, 1.25, 12).concat(arco(-1.25, .78, .88, 1.25, 12).reverse()), .55, AM, .03).translateZ(l * 1.05));
      F.add(caja(.6, .06, .5, ACERO, -.3, .62, l * .78));
      F.add(caja(.06, .12, .16, L.stop, -1.86, 1.5, l * .62, { r: .03 }));
    }
    F.add(cil(.06, .07, .75, NEGRO, 1.55, 2.32, .32, 10)); F.add(cil(.075, .075, .05, CROMO, 1.55, 2.69, .32, 10));
    F.add(caja(.4, .7, 1.7, CHASIS, -1.65, 1.25, 0, { r: .06 }));             // contrapeso / torre trasera
    // cabina con estructura antivuelco
    const cab = new THREE.Group(); cab.position.set(-.55, 1.4, 0); F.add(cab);
    cab.add(caja(1.7, .14, 1.86, AM, 0, 1.6, 0, { r: .06 })); cab.add(caja(1.4, .5, 1.6, CHASIS, 0, .12, 0));
    for (const [x, z] of [[.72, .8], [.72, -.8], [-.72, .8], [-.72, -.8]]) cab.add(caja(.09, 1.55, .09, NEGRO, x, .8, z, { r: .02 }));
    cab.add(caja(.03, 1.25, 1.52, VID, .74, .92, 0)); cab.add(caja(.03, 1.0, 1.52, VID, -.74, 1.0, 0));
    for (const l of [-1, 1]) { cab.add(caja(1.36, 1.15, .03, VID, 0, .95, l * .8)); cab.add(caja(.06, 1.1, .03, NEGRO, .05, .95, l * .815)); }
    cab.add(caja(.55, .55, .5, NEGRO, -.1, .55, 0, { r: .06 })); cab.add(caja(.3, .4, .08, NEGRO, .35, .7, 0));
    for (const l of [-1, 1]) cab.add(caja(.06, .1, .2, FARO, .82, 1.5, l * .65, { r: .03 }));
    baliza(-.55 - .4, 1.4 + 1.7, -.55);
    for (const [x, r, a] of [[1.35, .55, .36], [-1.25, .78, .5]]) for (const l of [-1, 1]) ponRueda(x, l * (.95 + a / 2 - .1), r, a, { rin: 'maquina' });
    // cargador frontal (brazos, cilindros y cucharón con dientes)
    for (const l of [-1, 1]) {
      const z = l * .72;
      F.add(perfil([[.35, 1.77, .08], [.55, 1.97, .08], [2.2, 1.1, .1], [2.75, .85, .06], [2.75, .6, .06], [2.1, .77, .1], [.4, 1.53, .08]], .15, AM, .03).translateZ(z));
      F.add(cil(.07, .07, .9, AM, 1.0, 1.42, l * .6, 10).rotateZ(-1.1)); F.add(cil(.04, .04, .7, CROMO, 1.55, 1.17, l * .6, 8).rotateZ(-1.1));
    }
    F.add(perfil([[2.65, .08, .02], [3.25, .05, .03], [3.22, .14, .02], [2.78, .2, .05], [2.72, .86, .05], [2.85, .98, .02], [2.62, .98, .02], [2.52, .3, .12]], 2.36, ACERO, .03));
    for (const l of [-1, 1]) F.add(caja(.62, .9, .06, ACERO, 2.88, .5, l * 1.16, { r: .02 }));
    for (let i = 0; i < 8; i++) F.add(caja(.14, .06, .1, CHASIS, 3.3, .07, -1.0 + i * 2 / 7));
    F.add(caja(.12, .45, 1.6, AM, 2.66, .7, 0, { r: .03 }));
    // estabilizadores traseros
    for (const l of [-1, 1]) {
      F.add(barra(-2.2, 1.15, -2.42, .3, l * 1.12, .16, .16, AM)); F.add(caja(.36, .05, .44, ACERO, -2.45, .3, l * 1.18));
      F.add(cil(.05, .05, .7, CROMO, -2.22, .78, l * .98, 8).rotateZ(-.25)); F.add(caja(.3, .2, 2.0, AM, -2.25, 1.0, 0, { r: .04 }));
    }
    // retroexcavadora: base giratoria atrás, pluma, brazo y cucharón (cadena de dos tramos)
    const giro = new THREE.Group(); giro.position.set(-2.15, 1.15, 0); carro.add(giro);
    // base giratoria: fundición con orejas para la pluma y el cilindro de levante
    giro.add(caja(.55, .7, .7, AM, .02, -.05, 0, { r: .08 })); giro.add(cil(.13, .13, .82, CROMO, -.05, 0, 0, 12).rotateX(PI / 2));
    for (const l of [-1, 1]) giro.add(caja(.36, .5, .06, AM, -.2, -.25, l * .2, { r: .02 }));
    giro.add(cil(.08, .08, .5, CROMO, -.3, -.42, 0, 10).rotateX(PI / 2));
    const pluma = new THREE.Group(); giro.add(pluma);
    // pluma en «banana»: viga cajón gruesa, con placas de refuerzo y bujes en las puntas
    pluma.add(perfil([[.14, -.22, .08], [-1.3, .2, .34], [-3.02, -.18, .08], [-3.02, .2, .08], [-1.45, .7, .34], [.12, .22, .08]], .4, AM, .06));
    for (const l of [-1, 1]) pluma.add(perfil([[-.9, .32, .05], [-1.4, .5, .1], [-1.95, .38, .05], [-1.45, .26, .1]], .02, AM, 0).translateZ(l * .205));
    pluma.add(cil(.15, .15, .46, AM, -1.42, .48, 0, 14).rotateX(PI / 2)); pluma.add(cil(.13, .13, .44, AM, -2.9, 0, 0, 14).rotateX(PI / 2));
    for (const z of [-.24, .24]) pluma.add(cil(.06, .06, .04, CROMO, -2.9, 0, z, 10).rotateX(PI / 2));
    // mangueras por el lomo de la pluma
    for (const z of [-.08, .08]) pluma.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.05, .3, z], [-1.4, .76, z], [-2.75, .26, z], [-3.0, .32, z * 1.4]].map(q => new THREE.Vector3(...q))), MOVIL ? 10 : 24, .022, 6), NEGRO));
    const brazo = new THREE.Group(); brazo.position.x = -2.9; pluma.add(brazo);
    // brazo (balancín): cajón con palanca arriba del pivote para el cilindro
    brazo.add(perfil([[.38, .5, .06], [.12, .22, .05], [-2.35, .1, .05], [-2.42, -.02, .04], [-2.35, -.11, .04], [.15, -.24, .06], [.5, .3, .06]], .3, AM, .05));
    brazo.add(cil(.09, .09, .36, AM, .42, .42, 0, 12).rotateX(PI / 2)); brazo.add(cil(.08, .08, .36, AM, -2.32, 0, 0, 12).rotateX(PI / 2));
    // varillaje del cucharón (dos bielas y su eje)
    for (const l of [-1, 1]) brazo.add(caja(.42, .06, .03, ACERO, -2.05, .12, l * .17).rotateZ(-.25));
    brazo.add(cil(.05, .05, .4, CROMO, -1.85, .19, 0, 8).rotateX(PI / 2));
    const cuch = new THREE.Group(); cuch.position.x = -2.3; brazo.add(cuch);
    cuch.add(perfil([[0, .05, .02], [-.12, .25, .04], [-.6, .12, .12], [-.66, -.3, .02], [-.5, -.3, .02], [-.42, -.12, .08], [-.1, -.08, .03]], .62, ACERO, .03));
    for (const l of [-1, 1]) cuch.add(caja(.22, .2, .04, ACERO, -.02, .16, l * .14, { r: .02 }));
    for (let i = 0; i < 4; i++) cuch.add(caja(.12, .05, .07, CHASIS, -.6, -.33, -.22 + i * .147));
    const carga = new THREE.Mesh(new THREE.SphereGeometry(.26, 10, 7), mat({ color: 0x7a6146, roughness: .95 })); carga.scale.set(1, .6, 1); carga.position.set(-.3, -.05, 0); carga.visible = false; cuch.add(carga);
    // cilindros hidráulicos que se estiran entre sus dos puntos de anclaje (levante, balancín y cucharón)
    V._hidr = [
      hidraulico(giro, giro, [-.3, -.42, 0], pluma, [-1.35, .05, 0], .12, AM),
      hidraulico(giro, pluma, [-1.42, .62, 0], brazo, [.42, .52, 0], .1, AM),
      hidraulico(giro, brazo, [.1, .34, 0], cuch, [.02, .26, 0], .085, AM),
    ];
    V.extras.retro = { giro, pluma, brazo, cuch, carga, L1: 2.9, L2: 2.3 };
    giro.rotation.y = 0; pluma.rotation.z = -1.15; brazo.rotation.z = 2.3; cuch.rotation.z = .8;
    if (rotulo) { const m = rotuloMat(rotulo, '#222', '#f3f1ea'); F.add(lamina(1.0, .25, m, 1.0, 1.12, .531)); F.add(lamina(1.0, .25, m, 1.0, 1.12, -.531, PI)); }
    F.add(lamina(.34, .17, placa(n, true), -2.06, 1.0, 0, -PI / 2));
  } else if (tipo === 'volqueta') {
    // volqueta de trompa (tipo Kenworth/International): capó largo, cabina, tolva con visera sobre la cabina
    const c = color ?? 0xbd4a30, pin = pintura(c, { metal: .1 }), W = 2.3;
    V.largo = 7.6; V.ancho = 2.4; V.vmax = 5; V.acel = 1.3; V.freno = 3.2; V.suspension = { pitch: .006, roll: .014, alto: 1.4 };
    chasisCamion(F, V, { x0: -3.75, x1: 3.55, ejes: [{ x: 2.8, r: .52 }, { x: -1.4, r: .52, trasero: true }, { x: -2.75, r: .52, trasero: true }], tanque: .35, sub: [-3.6, .8] });
    // cabina
    const cx0 = 1.0, cx1 = 2.42, cy0 = .95, cy1 = 3.08;
    F.add(perfil([[cx0, cy0, .04], [cx1, cy0, .04], [cx1 + .02, cy0 + 1.0, .06], [cx1 - .12, cy1 - .1, .14], [cx1 - .3, cy1, .14], [cx0 + .1, cy1, .14], [cx0, cy1 - .4, .08]], W, pin, .12));
    F.add(barra(cx1 + .02, cy0 + 1.08, cx1 - .11, cy1 - .16, 0, .03, W - .26, VID, .012));
    F.add(perfil([[cx0 + .55, cy0 + 1.06, .02], [cx1 - .06, cy0 + 1.06, .02], [cx1 - .16, cy1 - .18, .05], [cx0 + .55, cy1 - .18, .04]], W + .014, VID, 0));
    // capó y guardabarros sobre la rueda delantera
    F.add(perfil([[cx1 - .05, 1.15, 0], [3.66, 1.15, .04], [3.7, 1.86, .1], [3.5, 2.0, .12], [cx1 - .05, 2.06, 0]], 1.5, pin, .14));
    F.add(caja(.06, .74, 1.2, mat({ map: TX_REJILLA_CROMO(), roughness: .3, metalness: .6 }), 3.69, 1.5, 0, { r: .03 }));
    F.add(caja(.08, .82, .07, CROMO, 3.7, 1.5, .63)); F.add(caja(.08, .82, .07, CROMO, 3.7, 1.5, -.63)); F.add(caja(.08, .07, 1.3, CROMO, 3.7, 1.9, 0));
    F.add(caja(.26, .36, 2.46, CROMO, 3.68, .72, 0, { r: .06 }));
    for (const l of [-1, 1]) {
      F.add(perfil(arco(2.8, .52, .7, .95, 12).concat([[3.55, .95, 0], [3.55, 1.0, 0]]).concat(arco(2.8, .52, .62, 1.0, 12).reverse()), .5, pin, .03).translateZ(l * .92));
      F.add(caja(.1, .18, .3, FARO, 3.42, 1.2, l * 1.0, { r: .05 }));
      F.add(caja(.012, cy1 - cy0 - .3, .012, NEGRO, cx0 + .52, cy0 + (cy1 - cy0) / 2, l * (W / 2 + .004)));
      F.add(caja(.16, .035, .03, CROMO, cx0 + .7, cy0 + .95, l * (W / 2 + .012)));
      F.add(caja(.04, .04, .4, NEGRO, cx1 - .05, 2.55, l * (W / 2 + .18))); F.add(caja(.1, .48, .22, NEGRO, cx1 - .02, 2.45, l * (W / 2 + .38), { r: .04 }));
      for (const y of [.55, .9]) F.add(caja(.38, .05, .22, ACERO, cx0 + .35, y, l * (W / 2 - .02)));
      // tubo de escape vertical y filtro de aire
      F.add(cil(.08, .08, 2.6, CROMO, cx0 - .07, 2.1, l * 1.3, 12)); F.add(cil(.09, .07, .1, NEGRO, cx0 - .07, 3.43, l * 1.3, 12)); F.add(caja(.05, .05, .2, CHASIS, cx0 - .03, 2.6, l * 1.2));
      F.add(cil(.22, .22, .7, ALUM, 2.6, 1.9, l * .98, 16));
      for (const x of [-1.4, -2.75]) F.add(caja(.9, .06, .05, NEGRO, x, 1.06, l * 1.17));
    }
    F.add(caja(.3, .05, W - .1, NEGRO, cx1 - .2, cy1 + .02, 0));
    for (const z of [-.5, -.25, 0, .25, .5]) F.add(caja(.05, .04, .1, AMBAR, cx1 - .32, cy1 + .03, z));
    baliza(cx0 + .95, cy1 + .02, .7);
    if (rotulo) { const m = rotuloMat(rotulo, '#333'); F.add(lamina(.85, .22, m, cx0 + .97, 1.6, W / 2 + .01)); F.add(lamina(.85, .22, m, cx0 + .97, 1.6, -W / 2 - .01, PI)); }
    lucesTraseras(F, V, -3.78, .78, .9, L);
    const pl = placa(n, true); F.add(lamina(.34, .17, pl, 3.83, .72, 0, PI / 2)); F.add(lamina(.34, .17, pl, -3.86, .82, 0, -PI / 2));
    for (const [x, d] of [[2.8, false], [-1.4, true], [-2.75, true]]) for (const l of [-1, 1]) ponRueda(x, l * (d ? .9 : 1.0), .52, d ? .56 : .32, { doble: d, rin: 'camion' });
    // bastidor y tolva basculante
    const bastidor = new THREE.Group(); bastidor.position.set(-1.05, 1.02, 0); carro.add(bastidor); V.extras.bastidor = bastidor;
    const tolva = new THREE.Group(); tolva.position.set(-.3, .2, 0); bastidor.add(tolva);
    const T = new THREE.Group(), pt = una('tolva' + c, () => curvar(fisico({ color: c, map: TX_TOLVA(), metalness: .18, roughness: .52, clearcoat: .2, clearcoatRoughness: .45 }), .08));
    T.add(caja(4.4, .12, 2.3, pt, 0, 0, 0)); T.add(caja(4.2, .015, 2.16, una('tolvaPiso', () => metal({ color: 0x7d7062, map: TX_TOLVA(), roughness: .66, metalness: .5 })), 0, .07, 0)); T.add(caja(4.3, .16, .14, CHASIS, 0, -.14, .6)); T.add(caja(4.3, .16, .14, CHASIS, 0, -.14, -.6));
    for (const l of [-1, 1]) {
      T.add(caja(4.4, 1.2, .07, pt, 0, .6, l * 1.15)); T.add(caja(4.44, .1, .14, pt, 0, 1.22, l * 1.17, { r: .03 }));
      for (let i = 0; i < 6; i++) T.add(caja(.08, 1.1, .08, pt, -2.0 + i * .8, .58, l * 1.2, { r: .02 }));
      T.add(caja(4.3, .12, .02, mat({ map: TX_CINTA(), roughness: .4 }), 0, .12, l * 1.245));
    }
    T.add(caja(.08, 2.1, 2.3, pt, 2.2, 1.05, 0)); T.add(barra(2.2, 2.1, 2.95, 2.35, 0, .06, 2.3, pt));
    for (let i = 0; i < 3; i++) T.add(caja(.06, .06, 2.2, pt, 2.25, .5 + i * .55, 0));
    T.add(caja(.1, 1.3, 2.36, pt, -2.22, .62, 0, { r: .02 })); T.add(caja(.12, .1, 2.4, CHASIS, -2.25, 1.28, 0));
    T.add(cil(.1, .1, .8, CROMO, 1.7, -.25, 0, 10).rotateZ(-.4));
    tolva.add(fundir(T)); V.extras.tolva = tolva;
  } else {
    // camiones de cabina frontal: cabina adelante (+x), carrocería atrás
    const c = color ?? { estacas: 0xe9e9e4, grua: 0xcf9f30, perforadora: 0xd36d30 }[tipo] ?? 0xe9e9e4;
    V.largo = 7.0; V.ancho = 2.4; V.vmax = 5; V.acel = 1.5; V.freno = 3.4; V.suspension = { pitch: .007, roll: .016, alto: 1.3 };
    const cab = new THREE.Group(); cab.position.set(2.62, .72, 0); F.add(cab);
    cabinaFrontal(cab, tipo === 'grua' ? 0xf1f0ea : c, { wx: 2.6 - 2.62, wy: .5 - .72, R: .6 });
    chasisCamion(F, V, { x0: -3.45, x1: 2.0, ejes: [{ x: 2.6, r: .5 }, { x: -2.1, r: .5, trasero: true }], tanque: .25, sub: [-3.4, 1.4] });
    lucesTraseras(F, V, -3.48, .74, .9, L);
    const pl = placa(n, true); F.add(lamina(.34, .17, pl, 3.58, .62, 0, PI / 2)); F.add(lamina(.34, .17, pl, -3.54, .44, 0, -PI / 2));
    for (const l of [-1, 1]) F.add(caja(.06, .5, .04, CHASIS, -3.42, .58, l * .2));
    for (const [x, d] of [[2.6, false], [-2.1, true]]) for (const l of [-1, 1]) ponRueda(x, l * (d ? .9 : .98), .5, d ? .55 : .3, { doble: d, rin: 'camion' });
    const bastidor = new THREE.Group(); bastidor.position.set(-1.05, 1.02, 0); carro.add(bastidor); V.extras.bastidor = bastidor;
    const B = new THREE.Group();
    if (tipo === 'estacas') {
      const pis = mat({ map: texMadera('tablaPiso', false), color: 0xd8d0c4, roughness: .9 }), est = mat({ map: texMadera('poste', true), color: 0xc4b8a6, roughness: .88 }), tab = mat({ map: texMadera('tabla', false), roughness: .86 });
      B.add(caja(4.8, .12, 2.3, pis, 0, 0, 0));
      for (let i = 0; i < 7; i++) B.add(caja(.1, .12, 2.3, CHASIS, -2.3 + i * .77, -.12, 0));
      for (const l of [-1, 1]) {
        B.add(caja(4.8, .14, .06, CHASIS, 0, -.02, l * 1.16)); B.add(caja(4.6, .1, .02, mat({ map: TX_CINTA(), roughness: .4 }), 0, -.02, l * 1.195));
        for (let i = 0; i < 6; i++) { B.add(caja(.1, 1.34, .1, est, -2.3 + i * .92, .72, l * 1.1)); B.add(caja(.16, .16, .14, CHASIS, -2.3 + i * .92, .1, l * 1.12)); }
        for (const y of [.32, .64, .96, 1.28]) B.add(caja(4.78, .15, .05, tab, 0, y, l * 1.155, { r: .015 }));
      }
      // frontal alto con marco metálico (protege la cabina) y compuerta trasera
      for (const y of [.32, .64, .96, 1.28]) B.add(caja(.05, .15, 2.3, tab, 2.36, y, 0, { r: .015 }));
      for (const z of [-1.1, 1.1]) B.add(caja(.1, 1.72, .1, CHASIS, 2.4, .86, z));
      B.add(caja(.1, .1, 2.3, CHASIS, 2.4, 1.72, 0)); for (const z of [-.6, 0, .6]) B.add(caja(.06, 1.7, .06, CHASIS, 2.42, .86, z));
      for (const y of [.32, .64, .96]) B.add(caja(.05, .15, 2.3, tab, -2.38, y, 0, { r: .015 }));
      for (const z of [-.8, 0, .8]) B.add(caja(.1, 1.1, .1, est, -2.4, .6, z));
      V.extras.carga = new THREE.Group(); V.extras.carga.position.y = .08; bastidor.add(V.extras.carga);
    } else if (tipo === 'grua') {
      const pin = pintura(c, { mate: true });
      B.add(caja(4.8, .16, 2.3, mat({ map: TX_LAMINA(), roughness: .45, metalness: .6 }), 0, 0, 0));
      for (const l of [-1, 1]) { B.add(caja(4.8, .3, .06, pin, 0, .12, l * 1.15)); B.add(caja(4.6, .1, .02, mat({ map: TX_CINTA(), roughness: .4 }), 0, .1, l * 1.185)); }
      B.add(caja(.42, .32, 2.2, pin, 1.9, -.2, 0, { r: .04 }));          // cajón de los estabilizadores
      B.add(cil(.46, .54, .5, pin, 1.95, .35, 0, 20));                   // pedestal
      const base = new THREE.Group(); base.position.set(1.95, .1, 0); bastidor.add(base);
      const giro = new THREE.Group(); giro.position.y = .5; base.add(giro);
      giro.add(caja(.75, .62, .75, pin, 0, .3, 0, { r: .1 })); giro.add(cil(.48, .48, .1, CHASIS, 0, .02, 0, 20));
      giro.add(caja(.3, .5, .4, mat({ color: 0x2a2d30, roughness: .6 }), .5, .45, .15));           // mandos
      const pliegue = new THREE.Group(); giro.add(pliegue);
      const b1 = new THREE.Group(); b1.position.y = .85; pliegue.add(b1);
      b1.add(caja(.38, 3.2, .38, pin, 0, 1.6, 0, { r: .06 })); b1.add(cil(.09, .09, 1.8, pin, .3, 1.0, 0, 10)); b1.add(cil(.055, .055, 1.3, CROMO, .3, 2.3, 0, 8));
      b1.add(cil(.22, .22, .5, pin, 0, 3.15, 0, 14).rotateZ(PI / 2));
      const b2 = new THREE.Group(); b2.position.y = 3.15; b1.add(b2);
      b2.add(caja(.32, .32, 4.2, pin, 0, 0, -2.1, { r: .06 })); b2.add(caja(.25, .25, 1.2, ACERO, 0, -.02, -3.6)); b2.add(cil(.07, .07, 1.6, pin, 0, .3, -1.0, 10).rotateX(PI / 2));
      const punta = new THREE.Group(); punta.position.z = -4.15; b2.add(punta);
      punta.add(cil(.12, .12, .14, CHASIS, 0, -.05, 0, 12).rotateZ(PI / 2));
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1, 6), NEGRO); cable.scale.y = .6; cable.position.y = -.35; punta.add(cable);
      const gancho = new THREE.Group(); gancho.position.y = -.65; punta.add(gancho);
      gancho.add(caja(.2, .26, .14, mat({ color: 0xd8b02a, metalness: .4, roughness: .4 }), 0, -.1, 0, { r: .04 }));
      gancho.add(new THREE.Mesh(new THREE.TorusGeometry(.07, .022, 6, 12, PI * 1.5), CHASIS).translateY(-.3));
      // estabilizadores: viga que sale y pata que baja
      const patas = [];
      for (const l of [-1, 1]) {
        const pata = new THREE.Group(); pata.position.set(1.9, -.25, l * .9); bastidor.add(pata);
        pata.add(caja(.18, .18, 1.25, pin, 0, 0, l * -.38)); pata.add(caja(.2, .3, .2, pin, 0, -.05, l * .22, { r: .03 }));
        const pie = new THREE.Group(); pie.position.set(0, -.15, l * .22); pata.add(pie);
        const vas = caja(.12, 1, .12, CROMO, 0, -.5, 0); pie.add(vas); const zap = caja(.4, .05, .4, CHASIS, 0, -1, 0); pie.add(zap);
        V.extras['pata' + l] = pata; patas.push({ pata, pie });
      }
      for (const p of patas) p.pie.scale.y = .12;
      baliza(-.25 + 2.62, .72 + 2.12, .6);
      V.extras.grua = { giro, b1, b2, punta, cable, gancho, largoCable: 1 };
      V._grua = { pliegue, patas, F: 1 }; pliegue.rotation.y = PI / 2;
      V.extras.carga = new THREE.Group(); V.extras.carga.position.set(-.5, .1, 0); bastidor.add(V.extras.carga);
    } else if (tipo === 'perforadora') {
      const pin = pintura(c, { mate: true });
      B.add(caja(4.6, .16, 2.3, mat({ map: TX_LAMINA(), roughness: .45, metalness: .6 }), 0, 0, 0));
      for (const l of [-1, 1]) B.add(caja(4.4, .1, .02, mat({ map: TX_CINTA(), roughness: .4 }), 0, -.02, l * 1.16));
      // unidad hidráulica, malacate, tablero de mandos y caja de tubos
      B.add(caja(1.2, .55, 1.7, pin, 1.6, .35, 0, { r: .08 })); for (const l of [-1, 1]) B.add(caja(.9, .34, .02, mat({ map: TX_PERSIANA(), roughness: .5 }), 1.6, .36, l * .86));
      for (const z of [-.5, .5]) { B.add(caja(.1, .62, .1, CHASIS, .95, .38, z)); } B.add(caja(.12, .08, 1.1, CHASIS, .95, .69, 0));
      B.add(cil(.06, .06, .5, NEGRO, 1.95, .85, .6, 8));
      B.add(cil(.2, .2, 1.3, CHASIS, .45, .3, 0, 16).rotateX(PI / 2)); B.add(cil(.24, .24, .05, pin, .45, .3, .66, 16).rotateX(PI / 2)); B.add(cil(.24, .24, .05, pin, .45, .3, -.66, 16).rotateX(PI / 2));
      B.add(caja(.5, .7, .25, mat({ color: 0x3a4048, roughness: .5, metalness: .4 }), -.2, .43, 1.0, { r: .04 }));
      for (let i = 0; i < 4; i++) B.add(cil(.015, .015, .25, NEGRO, -.38 + i * .12, .88, .98, 6));
      B.add(caja(1.6, .4, .66, mat({ color: 0x4c5560, roughness: .6, metalness: .4 }), -.6, .28, -.72, { r: .04 }));
      for (let i = 0; i < 5; i++) B.add(cil(.045, .045, 1.5, CROMO, -.6, .53, -.95 + i * .1, 10).rotateZ(PI / 2));
      // gatos estabilizadores traseros: el vástago baja hasta el piso cuando se levanta el mástil
      V._gatos = [];
      for (const l of [-1, 1]) { B.add(caja(.22, .34, .22, pin, -2.05, -.1, l * 1.0, { r: .02 })); B.add(caja(.26, .05, .26, CHASIS, -2.05, .08, l * 1.0));
        const vas = new THREE.Mesh(una('geoVastago', () => new THREE.CylinderGeometry(.045, .045, 1, 10).translate(0, -.5, 0)), CROMO); vas.position.set(-2.05, -.27, l * 1.0); vas.scale.y = .2;
        const pie = new THREE.Mesh(una('geoPieGato', () => { const g = new THREE.CylinderGeometry(.16, .19, .05, 14); return g; }), CHASIS); pie.position.set(-2.05, -.49, l * 1.0);
        bastidor.add(vas, pie); V._gatos.push({ vas, pie }); }
      // mangueras hidráulicas: de la unidad hidráulica, por el borde de la plataforma, hasta el pie del mástil
      const MANG = mat({ color: 0x121314, roughness: .55 });
      for (const dz of [0, .07, .14]) {
        const c = new THREE.CatmullRomCurve3([[1.05, .42, .78], [.7, .2, .96], [-.2, .12, 1.0], [-1.4, .12, .98], [-1.95, .22, .72], [-2.2, .55, .34]].map(([x, y, z]) => new THREE.Vector3(x - dz * .3, y + dz * .2, z - dz)));
        B.add(new THREE.Mesh(new THREE.TubeGeometry(c, MOVIL ? 16 : 40, .024, 6), MANG));
      }
      // mástil abatible al final del camión (primer hijo del pivote)
      const piv = new THREE.Group(); piv.position.set(-2.25, .75, 0); bastidor.add(piv);
      for (const z of [-.42, .42]) B.add(caja(.16, .7, .12, CHASIS, -2.25, .38, z)); B.add(cil(.08, .08, 1.0, CROMO, -2.25, .75, 0, 10).rotateX(PI / 2));
      const mastil = new THREE.Group(); piv.add(mastil); mastil.rotation.z = -PI / 2 + .05;
      const M = new THREE.Group();
      for (const l of [-1, 1]) M.add(caja(.12, 4.6, .12, pin, 0, 2.3, l * .22, { r: .02 }));
      for (let i = 0; i < 8; i++) { M.add(caja(.06, .06, .44, pin, 0, .3 + i * .58, 0)); const d = caja(.04, .7, .04, pin, 0, .59 + i * .58, 0); d.rotation.x = (i % 2 ? 1 : -1) * .68; M.add(d); }
      M.add(caja(.42, .3, .62, CHASIS, 0, 4.6, 0, { r: .04 })); M.add(cil(.15, .15, .08, CROMO, .12, 4.7, 0, 14).rotateX(PI / 2));
      M.add(cil(.09, .09, 1.6, pin, -.2, .9, 0, 10)); M.add(cil(.05, .05, 1.0, CROMO, -.2, 1.9, 0, 8));
      // mangueras a lo largo del mástil con abrazaderas, y cadena de arrastre del cabezal
      for (const z of [-.1, .1]) { M.add(cil(.026, .026, 4.1, mat({ color: 0x121314, roughness: .55 }), .11, 2.35, z, 6)); for (let y = .6; y < 4.4; y += .9) M.add(caja(.07, .05, .07, ACERO, .11, y, z)); }
      M.add(caja(.05, 3.2, .16, mat({ color: 0x2b2d2f, roughness: .7 }), -.11, 2.6, 0));
      for (let y = 1.1; y < 4.2; y += .16) M.add(caja(.07, .03, .18, NEGRO, -.11, y, 0));
      mastil.add(fundir(M));
      const barra2 = new THREE.Group(); mastil.add(barra2); barra2.position.y = 1.2;
      barra2.add(cil(.05, .05, 3.0, CROMO, 0, 1.8, 0, 10)); barra2.add(caja(.34, .36, .34, pin, 0, 3.35, 0, { r: .05 }));
      barra2.add(cil(.05, .05, 2.1, ACERO, 0, -.75, 0, 10));
      const hel = new THREE.Mesh(helicoide(.05, .17, -1.75, .2, 7, MOVIL ? 80 : 160), mat({ color: 0xb9bec2, roughness: .3, metalness: .85, side: THREE.DoubleSide })); hel.castShadow = true; barra2.add(hel);
      const broca = new THREE.Mesh(new THREE.ConeGeometry(.12, .3, 10), CROMO); broca.rotation.x = PI; broca.position.y = -1.88; barra2.add(broca);
      V.extras.perf = { piv, mastil, barra: barra2 };
      baliza(-.25 + 2.62, .72 + 2.12, .6);
    }
    if (B.children.length) bastidor.add(fundir(B));
    if (rotulo) { const m = rotuloMat(rotulo, '#333'); F.add(lamina(.84, .21, m, 2.62 + .38, .72 + .66, 2.24 / 2 + .01)); F.add(lamina(.84, .21, m, 2.62 + .38, .72 + .66, -2.24 / 2 - .01, PI)); }
  }
  // funde la carrocería fija; las luces de cada vehículo quedan como material propio
  const fijo = fundir(F); carro.add(fijo);
  if (V._ahusar) ahusar(fijo, V._ahusar);
  const hc = V.suspension.alto; susp.position.y = hc; carro.position.y = -hc;
  R.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // barro y polvo según el oficio del vehículo (no en vidrios, luces ni placas)
  const dg = DESGASTE[tipo];
  if (dg) R.traverse(o => { const m = o.material; if (!o.isMesh || !m || Array.isArray(m) || m.transparent || m === VID || m === L.stop || m === L.rev || (m.emissive && m.emissiveIntensity > 0 && m.emissive.getHex())) return;
    o.material = ensuciar(m, dg); });
  sombraContacto(V);
  // ruedas que giran con la dirección: el eje más adelantado
  const xMax = Math.max(...ruedas.map(w => w.x)), xs = ruedas.map(w => w.x).filter(x => x < xMax - .5);
  for (const w of ruedas) w.direccion = w.x > xMax - .1;
  V.batalla = xMax - (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : xMax - 2.5);
  V.radio = V.ancho / 2 + .2;
  V.poner = (x, z, rumbo = V.rumbo) => { V.x = x; V.z = z; V.rumbo = rumbo; R.position.set(x, 0, z); R.rotation.y = rumbo - PI / 2; if (V._din) { V._din.px = x; V._din.pz = z; V._din.pr = rumbo; } return V; };
  /* recorrer una lista de puntos; reversa: avanza con la cola por delante */
  V.recorrer = (pts, { vmax = V.vmax, reversa = false } = {}) => recorrer(V, pts, vmax, reversa);
  return V;
}
/* cilindro hidráulico entre un punto de «a» y otro de «b» (cada uno en su propio marco); vive en «padre» y se recalcula cada cuadro */
function hidraulico(padre, a, pa, b, pb, r, m) {
  const g = new THREE.Group(); padre.add(g);
  const geo = una('geoHidr', () => new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, .5, 0));
  const camisa = new THREE.Mesh(geo, m), vas = new THREE.Mesh(geo, CROMO), ojo = new THREE.Mesh(geo, CHASIS);
  camisa.scale.set(r, 1, r); vas.scale.set(r * .48, 1, r * .48); ojo.scale.set(r * 1.15, r * 1.6, r * 1.15); ojo.position.y = -r * .8;
  for (const o of [camisa, vas, ojo]) { o.castShadow = o.receiveShadow = true; g.add(o); }
  return { g, camisa, vas, a, b, pa: new THREE.Vector3(...pa), pb: new THREE.Vector3(...pb), L0: 0 };
}
const _ha = new THREE.Vector3(), _hb = new THREE.Vector3(), _hy = new THREE.Vector3(0, 1, 0);
function moverHidraulicos(V) {
  V.raiz.updateMatrixWorld(true);
  for (const H of V._hidr) {
    const P = H.g.parent; H.a.localToWorld(_ha.copy(H.pa)); H.b.localToWorld(_hb.copy(H.pb)); P.worldToLocal(_ha); P.worldToLocal(_hb);
    _hb.sub(_ha); const L = _hb.length(); if (L < 1e-3) continue;
    if (!H.L0) H.L0 = L;
    const lc = Math.min(L * .92, H.L0 * .62);            // la camisa tiene largo fijo; el vástago sale lo que falte
    H.g.position.copy(_ha); H.g.quaternion.setFromUnitVectors(_hy, _hb.divideScalar(L));
    H.camisa.scale.y = lc; H.vas.scale.y = L - lc * .9; H.vas.position.y = lc * .9;
  }
}

/* superficie helicoidal (la broca de la perforadora) */
function helicoide(r0, r1, y0, y1, vueltas, seg) {
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg, a = t * vueltas * PI * 2, y = y0 + (y1 - y0) * t; pos.push(Math.cos(a) * r0, y, Math.sin(a) * r0, Math.cos(a) * r1, y - .04, Math.sin(a) * r1); }
  for (let i = 0; i < seg; i++) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* círculos de choque a lo largo del vehículo */
export function circulos(V) { const n = Math.max(2, Math.round(V.largo / 2.2)), out = [], sx = Math.sin(V.rumbo), sz = Math.cos(V.rumbo);
  for (let i = 0; i < n; i++) { const s = -V.largo / 2 + V.largo * (i + .5) / n; out.push([V.x + sx * s, V.z + sz * s, V.ancho / 2 + .1]); }
  return out; }
/* ¿hay algo adelante en el camino? devuelve el agente y a qué distancia está (desde el frente) */
function delante(V, ux, uz, dist) {
  const fx = V.x + ux * (V.largo / 2), fz = V.z + uz * (V.largo / 2); let mejor = null, dmin = Infinity;
  for (const o of AGENTES) {
    if (o === V || o.oculto || o.escena === 'oficina') continue;
    const cs = o.vehiculo ? circulos(o) : [[o.x, o.z, o.radio || .4]];
    for (const [cx, cz, r] of cs) {
      const rx = cx - fx, rz = cz - fz, ade = rx * ux + rz * uz, lat = Math.abs(-rx * uz + rz * ux);
      if (ade > -.6 && ade < dist && lat < V.ancho / 2 + r + .25 && ade - r < dmin) { dmin = ade - r; mejor = o; }
    }
  }
  return mejor ? { o: mejor, d: Math.max(0, dmin) } : null;
}
function obstaculo(V, ux, uz, dist) { const r = delante(V, ux, uz, dist); return r ? r.o : null; }
const angulo = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
/* velocidad con aceleración y frenado limitados (como un conductor) */
function acercar(V, meta, dt, urgente) {
  if (meta > V.vel) V.vel = Math.min(meta, V.vel + V.acel * dt * Math.min(1, .35 + V.vel / 3));   // arranca suave
  else V.vel = Math.max(meta, V.vel - (urgente ? V.freno * 2.2 : V.freno) * dt);
}
/* a dónde se hace a un lado una persona que le cierra el paso: primero hacia su lado, lejos de postes, muros y obras */
function apartadero(V, P, ux, uz) {
  const sx = -uz, sz = ux, lado = ((P.x - V.x) * sx + (P.z - V.z) * sz) >= 0 ? 1 : -1, m = .5;
  const libre = (x, z) => !HUELLAS.some(h => h.activa && h.tipo === 'solido' && x > h.x0 - m && x < h.x1 + m && z > h.z0 - m && z < h.z1 + m);
  for (const d of [1.4, 1.9, 2.5, 3.2]) for (const l of [lado, -lado]) for (const ad of [0, 1.2, -1.2]) {
    const x = P.x + sx * (V.ancho / 2 + d) * l + ux * ad, z = P.z + sz * (V.ancho / 2 + d) * l + uz * ad;
    if (libre(x, z)) return [x, z];
  }
  return [P.x + sx * (V.ancho / 2 + 1.4) * lado, P.z + sz * (V.ancho / 2 + 1.4) * lado];
}
async function recorrer(V, pts, vmax, reversa) {
  for (let k = 0; k < pts.length; k++) {
    const [px, pz] = pts[k];
    // lo que falta del camino después de este punto y el giro que viene en este punto
    let resto = 0; for (let j = k; j < pts.length - 1; j++) resto += Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]);
    while (true) {
      const dx = px - V.x, dz = pz - V.z, L = Math.hypot(dx, dz); if (L < .15) break;
      await new Promise(r => V._sig = r); const dt = V._dt; if (!dt) continue;
      const ux = dx / L, uz = dz / L;
      // rumbo: hacia donde va el frente (en reversa, la cola apunta al destino)
      const objetivo = Math.atan2(ux, uz) + (reversa ? PI : 0);
      const d = angulo(objetivo - V.rumbo);
      V.rumbo += d * Math.min(1, dt * 3.2);
      let curva = 1;
      if (k < pts.length - 1) { const nx = pts[k + 1][0] - px, nz = pts[k + 1][1] - pz, g = Math.abs(angulo(Math.atan2(nx, nz) - Math.atan2(ux, uz))); curva = Math.pow(Math.max(0, 1 - g / PI), 1.6); }
      const vCurva = Math.sqrt((vmax * curva * .85 + 1) ** 2 + 2 * V.freno * .7 * L);
      const vFin = Math.sqrt(2 * V.freno * .55 * (L + resto)) + .25;
      const alinear = Math.max(.12, Math.cos(Math.min(Math.abs(d), PI / 2)));
      const ob = delante(V, ux, uz, 2.4 + V.vel * 1.1), libre = !ob;
      // si una persona quieta le cierra el paso, el conductor pita y ella se hace a un lado
      V._bloq = ob ? (V._bloq || 0) + dt : 0;
      if (ob && !ob.o.vehiculo && V._bloq > 2 && !ob.o._andando && !ob.o._ocupado && ob.o.ir) { V._bloq = 0; const [ax, az] = apartadero(V, ob.o, ux, uz); ob.o.ir(ax, az); }
      // casi en el sitio y con alguien parado en el puesto final: se estaciona ahí mismo (no se queda esperando para siempre)
      if (ob && !ob.o.vehiculo && V._bloq > 4 && k === pts.length - 1 && L < 3.2 && V.vel < .05) { V.vel = 0; return; }
      // una persona que no logra pasar (atascada contra el vehículo): se le pide que se haga a un lado y luego sigue a donde iba
      if (ob && !ob.o.vehiculo && V._bloq > 8 && ob.o._andando && ob.o.ir) { V._bloq = 0; const P = ob.o, dest = P._dest, [ax, az] = apartadero(V, P, ux, uz);
        Promise.resolve(P.ir(ax, az)).then(() => { if (dest && !P._andando) P.ir(dest[0], dest[1]); }); }
      const meta = libre ? Math.min(vmax, vCurva, vFin) * alinear * (reversa ? .7 : 1) : Math.min(V.vel, Math.sqrt(2 * V.freno * Math.max(0, ob.d - .8)));
      acercar(V, meta, dt, !libre);
      const paso = Math.min(L, V.vel * dt); V.x += ux * paso; V.z += uz * paso;
    }
  }
  V.vel = 0;
}
/* lleva el cucharón de la retro hacia un punto (x, y, z) del mundo: base girada hacia él y pluma + brazo resueltos
   como dos tramos; t de 0 a 1 interpola desde la posición actual (para animar) */
export function apuntarRetro(V, x, y, z, t = 1) {
  const r = V.extras.retro, base = new THREE.Vector3(); r.giro.getWorldPosition(base);
  const dx = x - base.x, dz = z - base.z, dy = y - base.y;
  // ángulo de giro en el marco del vehículo: el brazo sale hacia -x local
  const rot = V.raiz.rotation.y, ang = Math.atan2(dz, -dx) - rot, h = Math.hypot(dx, dz);
  const D = Math.min(r.L1 + r.L2 - .05, Math.max(.8, Math.hypot(h, dy)));
  const a2 = Math.acos(Math.max(-1, Math.min(1, (r.L1 * r.L1 + r.L2 * r.L2 - D * D) / (2 * r.L1 * r.L2))));
  const a1 = Math.atan2(dy, h) + Math.asin(Math.min(1, r.L2 * Math.sin(a2) / D));
  // pluma hacia -x: rotación z positiva la baja; brazo dobla hacia abajo
  const pz = -a1, bz = PI - a2, cz = .9 - (pz + bz) * .5;
  const lerp = (a, b) => a + (b - a) * t; const dg = angulo(ang - r.giro.rotation.y);
  r.giro.rotation.y += dg * t; r.pluma.rotation.z = lerp(r.pluma.rotation.z, pz); r.brazo.rotation.z = lerp(r.brazo.rotation.z, bz); r.cuch.rotation.z = lerp(r.cuch.rotation.z, cz);
}

/* ---------- física visual: suspensión, dirección, ruedas, luces y polvo ---------- */
const huellaPermitida = (x, z) => z < LOTE.z1 - 1.2 && x > LOTE.x0 + 1 && x < LOTE.x1 - 1;
const enTierra = (x, z) => x > LOTE.x0 + .5 && x < LOTE.x1 - .5 && z > LOTE.z0 + .5 && z < LOTE.z1 - .3;
function dinamica(V, dtMedido, dt) {
  const D = V._din || (V._din = { px: V.x, pz: V.z, pr: V.rumbo, v: 0, a: 0, w: 0, giro: 0, p: 0, pv: 0, r: 0, rv: 0, y: 0, yv: 0, t: Math.random() * 10, polvo: 0 });
  if (!(dt > 0)) return;
  D.t += dt;
  const fx = Math.sin(V.rumbo), fz = Math.cos(V.rumbo);
  let dx = V.x - D.px, dz = V.z - D.pz, dr = angulo(V.rumbo - D.pr);
  if (Math.hypot(dx, dz) > 4 || Math.abs(dr) > 1.2) { dx = dz = dr = 0; }
  D.px = V.x; D.pz = V.z; D.pr = V.rumbo;
  const m = dtMedido > 0 ? dtMedido : dt, vI = (dx * fx + dz * fz) / m, wI = dr / m;
  const v0 = D.v, kf = 1 - Math.exp(-dt * 12);
  D.v += (vI - D.v) * kf; D.w += (wI - D.w) * kf;
  D.a += ((D.v - v0) / dt - D.a) * (1 - Math.exp(-dt * 7));
  // suspensión: cabeceo (frenar baja la nariz) y balanceo hacia afuera de la curva, resorte amortiguado
  const S = V.suspension, tp = Math.max(-.07, Math.min(.07, D.a * S.pitch)), tr = Math.max(-.08, Math.min(.08, D.v * D.w * S.roll));
  const tierra = enTierra(V.x, V.z), bache = tierra ? Math.sin(D.t * 7.3 + V.id) * Math.sin(D.t * 3.1) * .018 * Math.min(1, Math.abs(D.v) / 3) : 0;
  const n = Math.ceil(dt / (1 / 90)), h = dt / n, K = 70, C = 7.5;
  for (let i = 0; i < n; i++) {
    D.pv += ((tp + bache * .6 - D.p) * K - D.pv * C) * h; D.p += D.pv * h;
    D.rv += ((tr - D.r) * K - D.rv * C) * h; D.r += D.rv * h;
    D.yv += ((bache * .5 - D.y) * K * 1.5 - D.yv * C) * h; D.y += D.yv * h;
  }
  const susp = V.cuerpo.children[0]; susp.rotation.z = D.p; susp.rotation.x = D.r; susp.position.y = V.suspension.alto + D.y;
  // dirección (modelo de bicicleta) y giro de las ruedas
  const vs = Math.abs(D.v) > .25 ? D.v : 0;
  if (vs) D.giro += (Math.max(-.6, Math.min(.6, Math.atan(D.w * V.batalla / vs))) - D.giro) * (1 - Math.exp(-dt * 8));
  for (const w of V.ruedas) { w.giro.rotation.z -= D.v * dt / w.r; if (w.direccion) w.w.rotation.y = D.giro; }
  // luces: freno al desacelerar o detenido en la vía; reversa al retroceder; baliza que destella
  const L = V._luces;
  const frena = (D.a < -.5 && Math.abs(D.v) > .2) || (V.carril != null && Math.abs(D.v) < .3);
  L.stop.emissiveIntensity += ((frena ? 2.4 : .22) - L.stop.emissiveIntensity) * Math.min(1, dt * 14);
  L.rev.emissiveIntensity = D.v < -.25 ? 1.6 : 0;
  if (L.baliza) L.baliza.emissiveIntensity = .3 + 3.2 * Math.pow(Math.max(0, Math.sin(D.t * 6.5)), 6);
  // huellas de las llantas en la tierra (eje delantero y trasero, llantas de afuera): cada tramo une el punto anterior con el actual
  if (tierra && huellaPermitida(V.x, V.z)) {
    D.huella = (D.huella || 0) + Math.abs(D.v) * dt;
    if (D.huella > .7) { D.huella = 0;
      const xs = V.ruedas.map(w => w.x), ejes = [Math.min(...xs)], y = (V.raiz.position.y || 0), ult = D.ult || (D.ult = {});
      for (const ex of ejes) for (const l of [-1, 1]) {
        const ws = V.ruedas.filter(w => Math.abs(w.x - ex) < .05 && Math.sign(w.z) === l); if (!ws.length) continue;
        const w = ws.reduce((a, b) => Math.abs(b.z) > Math.abs(a.z) ? b : a), px = V.x + fx * w.x - fz * w.z, pz = V.z + fz * w.x + fx * w.z, k = ex + '|' + l, u = ult[k];
        if (u) { const ddx = px - u[0], ddz = pz - u[1], dd = Math.hypot(ddx, ddz); if (dd > .2 && dd < 3) marcarHuella(V, (px + u[0]) / 2, y, (pz + u[1]) / 2, Math.atan2(ddx, ddz), w.a * 1.15, dd + .06); }
        ult[k] = [px, pz];
      } }
  } else D.ult = null;
  // polvo leve detrás de las ruedas traseras cuando anda por la tierra
  if (tierra && Math.abs(D.v) > .7 && POLVO.max) {
    D.polvo += Math.abs(D.v) * dt * (V.largo > 6 ? 2.6 : 1.6);
    const xr = Math.min(...V.ruedas.map(w => w.x)) - .3 * Math.sign(D.v);
    while (D.polvo >= 1) { D.polvo--; for (const l of [-1, 1]) { const lx = xr, lz = l * (V.ancho / 2 - .15);
      emitir(V, V.x + fx * lx + fz * lz, (V.raiz.position.y || 0) + .15, V.z + fz * lx - fx * lz, -fx * D.v * .15, -fz * D.v * .15, V.largo > 6 ? 1.25 : .9); } }
  }
}
export function animarVehiculos(lista, dt) {
  for (const V of lista) {
    const dm = V._dtPrev; V._dtPrev = dt;
    V._dt = dt; if (V._sig) { const f = V._sig; V._sig = null; f(); }
    V.raiz.position.set(V.x, V.raiz.position.y, V.z); V.raiz.rotation.y = V.rumbo - PI / 2;
    dinamica(V, dm, dt);
    if (V._grua) plegarGrua(V, dt);
    if (V._gatos) trabajoPerforadora(V, dt);
    if (V._hidr) moverHidraulicos(V);
    sonarMotor(V);      // motor, hidráulico o taladro y pito de reversa (js/sonido.js; si no hay audio, no hace nada)
  }
  pasoSonido(dt);       // martillo y pala de la cuadrilla, y el fondo que sigue a la escena
  pasoPolvo(dt); pasoHuellas(dt);
}
/* perforadora: con el mástil arriba bajan los gatos al piso; al perforar sale tierra alrededor del hueco (queda ahí) */
const MONTONES = [];
const _v = new THREE.Vector3();
function geoMonton() {
  return una('geoMonton', () => {
    const V2 = (x, y) => new THREE.Vector2(x, y), g = new THREE.LatheGeometry([V2(.001, -.02), V2(.1, -.015), V2(.15, .05), V2(.24, .1), V2(.36, .08), V2(.5, .04), V2(.66, .012), V2(.78, 0)], MOVIL ? 14 : 28);
    const p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x);
      const n = Math.sin(a * 5 + 1.3) * .5 + Math.sin(a * 9 + 4) * .3 + Math.sin(a * 2.3) * .4, k = 1 + n * .14 * Math.min(1, r / .3);
      p.setXYZ(i, x * k, p.getY(i) * (1 + n * .25), z * k);
      c.setHex(r < .16 ? 0x3e3226 : 0x6e5a42).lerp(new THREE.Color(0x8a7558), Math.max(0, Math.min(1, (r - .35) / .4)) * .6); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  });
}
function trabajoPerforadora(V, dt) {
  const P = V.extras.perf, f = Math.max(0, Math.min(1, 1 - Math.abs(P.mastil.rotation.z) / (PI / 2 - .05))), e = Math.min(1, f * 1.6);
  for (const G of V._gatos) { G.vas.scale.y = .2 + e * .53; G.pie.position.y = -.49 - e * .5; }
  const prof = Math.max(0, Math.min(1, (1.15 - P.barra.position.y) / 1.5));
  if (f > .95 && prof > .02) {
    P.barra.localToWorld(_v.set(0, -1.9, 0));
    let m = MONTONES.find(o => Math.hypot(o.position.x - _v.x, o.position.z - _v.z) < 1.2 && o.parent);
    if (!m && V.raiz.parent) {
      m = new THREE.Mesh(geoMonton(), una('matMonton', () => mat({ vertexColors: true, roughness: .97 }))); m.receiveShadow = true; m.castShadow = false;
      m.position.set(_v.x, V.raiz.position.y || 0, _v.z); m.rotation.y = Math.random() * PI * 2; m.scale.setScalar(.01); m.userData.temporal = true;
      V.raiz.parent.add(m); MONTONES.push(m); if (MONTONES.length > 8) MONTONES.shift().removeFromParent();
    }
    if (m) { const s = Math.max(m.scale.x, .25 + prof * .75); m.scale.set(s, s, s); }
  }
}
/* la grúa viaja con el brazo plegado hacia atrás; se despliega cuando salen los estabilizadores */
function plegarGrua(V, dt) {
  const G = V._grua, gr = V.extras.grua, pz = Math.abs(V.extras['pata1'].position.z), salida = Math.max(0, Math.min(1, (pz - .9) / .6));
  const reposo = salida < .01 && Math.abs(gr.giro.rotation.y) < 1e-4 && Math.abs(gr.b2.scale.z - 1) < 1e-3;
  G.F = reposo ? Math.min(1, G.F + dt * .8) : Math.min(G.F, Math.max(0, 1 - salida * 4));
  const e = G.F * G.F * (3 - 2 * G.F); G.pliegue.rotation.y = e * PI / 2;
  for (const p of G.patas) p.pie.scale.y = .12 + .3 * salida;
}

/* ---------- polvo: un solo sistema de partículas para toda la obra ---------- */
const POLVO = { max: MOVIL ? 0 : 180, n: 0, i: 0, obj: null, pos: null, vel: null, vida: null, tam: null, alfa: null, t0: null };
function crearPolvo() {
  const N = POLVO.max, g = new THREE.BufferGeometry();
  POLVO.pos = new Float32Array(N * 3); POLVO.tam = new Float32Array(N); POLVO.alfa = new Float32Array(N); POLVO.vel = new Float32Array(N * 3); POLVO.vida = new Float32Array(N); POLVO.t0 = new Float32Array(N);
  g.setAttribute('position', new THREE.BufferAttribute(POLVO.pos, 3)); g.setAttribute('tam', new THREE.BufferAttribute(POLVO.tam, 1)); g.setAttribute('alfa', new THREE.BufferAttribute(POLVO.alfa, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(0xcdb692) }, escala: { value: 40 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float tam; attribute float alfa; uniform float escala; varying float vA; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=tam*escala; vA=alfa; }',
    fragmentShader: 'uniform vec3 color; varying float vA; void main(){ vec2 c=gl_PointCoord-.5; float d=length(c)*2.; float a=1.-smoothstep(.15,1.,d); a*=a*vA; if(a<.003) discard; gl_FragColor=vec4(color,a); }',
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 2; p.userData.sinAO = true;
  const tam = new THREE.Vector2();
  p.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(tam); m.uniforms.escala.value = cam.projectionMatrix.elements[5] * tam.y / 2; };
  POLVO.obj = p;
}
function emitir(V, x, y, z, vx, vz, tam) {
  if (!POLVO.obj) crearPolvo();
  if (!POLVO.obj.parent && V.raiz.parent) V.raiz.parent.add(POLVO.obj);
  const i = POLVO.i; POLVO.i = (i + 1) % POLVO.max;
  POLVO.pos[i * 3] = x + (Math.random() - .5) * .3; POLVO.pos[i * 3 + 1] = y; POLVO.pos[i * 3 + 2] = z + (Math.random() - .5) * .3;
  POLVO.vel[i * 3] = vx + (Math.random() - .5) * .5; POLVO.vel[i * 3 + 1] = .25 + Math.random() * .35; POLVO.vel[i * 3 + 2] = vz + (Math.random() - .5) * .5;
  POLVO.vida[i] = 1.6 + Math.random() * .8; POLVO.t0[i] = 0; POLVO.tam[i] = tam * (.7 + Math.random() * .5);
}
function pasoPolvo(dt) {
  if (!POLVO.obj || !(dt > 0)) return;
  for (let i = 0; i < POLVO.max; i++) {
    if (POLVO.t0[i] >= POLVO.vida[i]) { POLVO.alfa[i] = 0; continue; }
    POLVO.t0[i] += dt; const f = POLVO.t0[i] / POLVO.vida[i];
    for (let k = 0; k < 3; k++) POLVO.pos[i * 3 + k] += POLVO.vel[i * 3 + k] * dt;
    POLVO.vel[i * 3] *= 1 - dt * 1.5; POLVO.vel[i * 3 + 2] *= 1 - dt * 1.5; POLVO.vel[i * 3 + 1] *= 1 - dt * .8;
    POLVO.tam[i] += dt * .9; POLVO.alfa[i] = Math.min(1, f * 6) * (1 - f) * .42;
  }
  const g = POLVO.obj.geometry; g.attributes.position.needsUpdate = g.attributes.tam.needsUpdate = g.attributes.alfa.needsUpdate = true;
}

/* ---------- tráfico de la calle ---------- */
export function trafico(escena, n = 5) {
  // la vía tiene 180 m: con menos de unos 10 carros se ve vacía en cualquier encuadre
  n = Math.max(n, MOVIL ? 5 : 10);
  const autos = [], largo = CALLE.x1 - CALLE.x0;
  // cada carril lleva sus carros repartidos a lo largo de la vía (con algo de azar) y a una velocidad parecida: no se forman filas
  const porCarril = [Math.ceil(n / 2), Math.floor(n / 2)], vCarril = [8.4, 8.9];
  let k = 0;
  for (let carril = 0; carril < 2; carril++) for (let j = 0; j < porCarril[carril]; j++, k++) {
    const tipo = k % 3 === 1 ? 'taxi' : 'carro', v = vehiculo(tipo); escena.add(v.raiz);
    const z = CALLE.carriles[carril], dir = carril === 0 ? -1 : 1;   // carril 0 va al occidente
    const paso = largo / porCarril[carril], x = CALLE.x0 + paso * (j + .5) + (carril ? paso * .45 : 0) + Math.sin(k * 12.9898) * paso * .2;
    v.carril = carril; v.dir = dir; v.poner(((x - CALLE.x0) % largo + largo) % largo + CALLE.x0, z, dir < 0 ? -PI / 2 : PI / 2); v.vmax = vCarril[carril] + Math.sin(k * 7.13) * .25;
    autos.push(v); AGENTES.push(v);
  }
  return {
    autos,
    paso(dt) {
      for (const v of autos) {
        const ux = v.dir, uz = 0, ob = delante(v, ux, uz, 9 + v.vel * 1.8);
        // sigue al de adelante con distancia segura (unos 1,4 s) y frena suave; si algo se le atraviesa, frena fuerte
        // ante un vehículo de la obra (que maniobra y puede salir en reversa) deja más espacio
        const brecha = (ob && !autos.includes(ob.o) && ob.o.vehiculo ? 6.5 : 2.8) + Math.max(0, (ob?.o.vel ?? 0)) * 1.4;
        const meta = ob ? Math.min(v.vmax, Math.sqrt(2 * 2.6 * Math.max(0, ob.d - brecha)), ob.d > brecha + 4 ? v.vmax : (ob.o.vel ?? 0) + Math.max(0, ob.d - brecha) * .5) : v.vmax;
        acercar(v, meta, dt, ob && ob.d < 2.4);
        v.x += ux * v.vel * dt; v.z = CALLE.carriles[v.carril];
        // cede el paso: si un vehículo de la obra lleva rato trabado a menos de 8 m, el carro retrocede despacio
        for (const a of AGENTES) if (a.vehiculo && !autos.includes(a) && (a._bloq || 0) > 2 && Math.abs(a.x - v.x) < 8 && Math.abs(a.z - v.z) < 3.2) { v.vel = 0; v.x -= ux * 1.6 * dt; break; }
        if (v.x > CALLE.x1) v.x = CALLE.x0; if (v.x < CALLE.x0) v.x = CALLE.x1;
        v.rumbo = v.dir < 0 ? -PI / 2 : PI / 2;
        v.raiz.position.set(v.x, v.raiz.position.y, v.z); v.raiz.rotation.y = v.rumbo - PI / 2;
        dinamica(v, dt, dt);
      }
    }
  };
}

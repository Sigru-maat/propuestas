/* Motor 3D de SepaR³a. Es el motor de Sim RCD (simrcd/js/motor.js, 26 nov. 2026) con la misma imagen:
   sombras de contacto PCSS, ambiente PMREM, oclusión GTAO, bloom muy leve, ACES y la gradación final de Maat.
   Cambios para SepaR³a: una sola escena interior («edificio»: los ambientes de la casa y la oficina, uno al lado del otro),
   cámara isométrica fija por ambiente (sin arrastrar ni girar con el mouse; se pasa de un ambiente a otro con enfocar()),
   sin tilt-shift y sin los botones de Sim RCD. Selección de objetos (tocable) y etiquetas igual que allá. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ambienteCielo, TONOS } from './cielo.js';

export const MOVIL = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const FOTO = /[?&]foto=/.test(location.search);
const ISO = Math.atan(1 / Math.SQRT2);           // 35,264°: isometría exacta
const lienzo = document.getElementById('lienzo');
export { lienzo };
const CENTRO_NIEBLA = [0, -2];                   // centro de la manzana (x, z)

/* ---------- sombras de contacto (PCSS) ----------
   Se activan solo en computador. La luz pide PCSS poniendo shadow.radius = 1000 + 10000·k, donde k es el
   ancho de la penumbra (en UV del mapa) por unidad de profundidad entre quien tapa y quien recibe.
   Cualquier otra sombra (radius < 1000) sigue con el PCF de three.js. */
const PCSS_GLSL = `
  float maatRuido(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  const vec2 MAAT_DISCO[16] = vec2[16](
    vec2(-.9420, -.3991), vec2(.9456, -.7689), vec2(-.0942, -.9294), vec2(.3450, .2939),
    vec2(-.9159, .4577), vec2(-.8154, -.8791), vec2(-.3828, .2768), vec2(.9748, .7565),
    vec2(.4432, -.9751), vec2(.5374, -.4737), vec2(-.2650, -.4189), vec2(.7920, .1909),
    vec2(-.2419, .9971), vec2(-.8141, .9144), vec2(.1998, .7864), vec2(.1438, -.1410));
  float maatPCSS(sampler2D mapa, vec2 tam, float radio, vec4 c){
    float k = (radio - 1000.) / 10000.;
    vec2 texel = 1. / tam;
    float a = maatRuido(gl_FragCoord.xy) * 6.2831853; float sa = sin(a), ca = cos(a);
    mat2 giro = mat2(ca, sa, -sa, ca);
    // 1) buscar quién tapa, en un radio que alcance sombras de unos 30 m de alto
    float busca = clamp(k * .12, 2. * texel.x, 28. * texel.x);
    float suma = 0., n = 0.;
    for (int i = 0; i < 16; i++) {
      float d = unpackRGBAToDepth(texture2D(mapa, c.xy + giro * MAAT_DISCO[i] * busca));
      if (d < c.z) { suma += d; n += 1.; }
    }
    if (n < .5) return 1.;
    float tapa = suma / n;
    // 2) penumbra según la distancia entre quien tapa y quien recibe
    float pen = clamp(k * (c.z - tapa), 1.5 * texel.x, 34. * texel.x);
    float luz = 0.;
    for (int i = 0; i < 16; i++) {
      vec2 o = giro * MAAT_DISCO[i] * pen;
      luz += step(c.z, unpackRGBAToDepth(texture2D(mapa, c.xy + o)));
      luz += step(c.z, unpackRGBAToDepth(texture2D(mapa, c.xy - o * .5)));
    }
    return luz / 32.;
  }
`;
if (!MOVIL) {
  let ch = THREE.ShaderChunk.shadowmap_pars_fragment;
  ch = ch.replace('float getShadow(', PCSS_GLSL + '\n\tfloat getShadow(');
  ch = ch.replace('#if defined( SHADOWMAP_TYPE_PCF )', 'if ( shadowRadius >= 1000.0 ) return maatPCSS( shadowMap, shadowMapSize, shadowRadius, shadowCoord );\n\t\t#if defined( SHADOWMAP_TYPE_PCF )');
  THREE.ShaderChunk.shadowmap_pars_fragment = ch;
}

/* ---------- neblina del borde ----------
   En vista isométrica todo está casi a la misma distancia de la cámara, así que la neblina por profundidad no
   se nota. Aquí la profundidad de la neblina es la distancia horizontal al centro de la obra (la ciudad se
   pierde en la bruma hacia los bordes) más un poco de la profundidad de cámara (lo de arriba del cuadro, que
   está más lejos, queda un poco más velado). Solo aplica donde la escena tiene fog (la obra). */
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth; varying vec4 vMaatNiebla;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vMaatNiebla = vec4(transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz), - mvPosition.z);
#endif`;
// la distancia se calcula por píxel: los planos grandes (calles de 180 m) tienen muy pocos vértices
THREE.ShaderChunk.fog_pars_fragment = THREE.ShaderChunk.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec4 vMaatNiebla;');
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(/vFogDepth/g, 'maatProf').replace('#ifdef USE_FOG', `#ifdef USE_FOG
  float maatProf = length(vMaatNiebla.xz - vec2(${CENTRO_NIEBLA[0].toFixed(1)}, ${CENTRO_NIEBLA[1].toFixed(1)})) + max(0., vMaatNiebla.w - 300.) * .5 - clamp(vMaatNiebla.y, 0., 12.) * .6;`).replace('float fogFactor = smoothstep( fogNear, fogFar, maatProf );',
  // perspectiva aérea: un velo azulado muy leve que crece desde el centro antes de la bruma fuerte del borde
  'float fogFactor = min(1., smoothstep( fogNear, fogFar, maatProf ) + MAAT_VELO * smoothstep( 14., fogNear + 30., maatProf ));');
THREE.ShaderChunk.fog_pars_fragment = '#define MAAT_VELO ' + (MOVIL ? '.07' : '.09') + '\n' + THREE.ShaderChunk.fog_pars_fragment;
export const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
let razonPixel = Math.min(devicePixelRatio, MOVIL ? 1.75 : 2);
renderer.setPixelRatio(razonPixel);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = MOVIL ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
export const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const pmrem = new THREE.PMREMGenerator(renderer);

/* ---------- luz del día ---------- */
// sol de media mañana: unos 47° sobre el horizonte (sombras largas pero sin tapar medio lote), desde el oriente-sur de la obra (las sombras caen hacia la derecha de la vista)
const DIR_SOL = new THREE.Vector3(-0.62, 0.84, 0.47).normalize();
const ENV_CIELO = ambienteCielo(pmrem, DIR_SOL, { intensidad: 1.04, disco: 4 });
const ENV_SALA = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

/* ---------- escenas ---------- */
function nuevaEscena({ fondo, env, sol, hemi, sombra = 64, mapa = MOVIL ? 2048 : 4096, pcss = 0 }) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(fondo);
  s.environment = env;
  const h = new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]); s.add(h);
  const d = new THREE.DirectionalLight(sol[0], sol[1]);
  d.castShadow = true;
  d.shadow.mapSize.set(mapa, mapa);
  const c = d.shadow.camera; c.left = -sombra; c.right = sombra; c.top = sombra; c.bottom = -sombra; c.near = 1; c.far = 300;
  d.shadow.bias = -0.00018; d.shadow.normalBias = 0.03; d.shadow.radius = MOVIL ? 3 : 2;
  s.add(d); s.add(d.target);
  return { s, sol: d, hemi: h, dirSol: sol[2].clone().normalize(), alcance: sombra, pcss: MOVIL ? 0 : pcss };
}
export const ESC = {
  // interior: luz de ventana blanda (como la oficina de Sim RCD), con un poco más de alcance de sombra porque hay varios ambientes
  edificio: nuevaEscena({ fondo: 0xe9e5dd, env: ENV_SALA, sol: [0xfff1de, 2.3, new THREE.Vector3(0.7, 1, 0.55)], hemi: [0xfffaf0, 0x8a8278, .6], sombra: 16, mapa: MOVIL ? 2048 : 4096, pcss: Math.tan(THREE.MathUtils.degToRad(2.2)) }),
};
void ENV_CIELO; void TONOS;

/* ---------- cámara isométrica ---------- */
export const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 900);
export const VISTA = {
  edificio: { az: Math.PI / 4, zoom: 1, target: new THREE.Vector3(0, 1, 0), tam: 12, limites: [-60, 60, -20, 20] },
};
const anim = { az: VISTA.edificio.az, zoom: 1, target: VISTA.edificio.target.clone() };
export const estadoMotor = { activa: 'edificio', ultimoToque: 0 };

const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _t = new THREE.Vector3(), ARRIBA = new THREE.Vector3(0, 1, 0);
export function aplicarCamara() {
  const v = VISTA[estadoMotor.activa], E = ESC[estadoMotor.activa];
  const asp = innerWidth / innerHeight, tam = v.tam / anim.zoom * (asp < 1 ? 1.45 : 1);
  cam.left = -tam * asp / 2; cam.right = tam * asp / 2; cam.top = tam / 2; cam.bottom = -tam / 2;
  const dist = 300;
  cam.position.set(anim.target.x + Math.sin(anim.az) * Math.cos(ISO) * dist, anim.target.y + Math.sin(ISO) * dist, anim.target.z + Math.cos(anim.az) * Math.cos(ISO) * dist);
  cam.lookAt(anim.target); cam.updateProjectionMatrix();
  sombraSigueVista(E, tam, asp);
}

/* La sombra sigue la vista: su caja cubre lo que se ve en el suelo (más un margen para lo alto que queda fuera)
   y se mueve en pasos de un texel del mapa, para que los bordes no titilen al desplazar la cámara. */
function sombraSigueVista(E, tam, asp) {
  const d = E.sol, c = d.shadow.camera, L = E.dirSol;
  const mitadAncho = tam * asp / 2, mitadFondo = tam / 2 / Math.sin(ISO);
  let al = Math.min(E.alcance, Math.hypot(mitadAncho, mitadFondo) + 6);
  al = Math.ceil(al / 4) * 4;                                         // tamaño en escalones: no cambia en cada cuadro del zoom
  if (Math.abs(c.right - al) > .01) { c.left = -al; c.right = al; c.top = al; c.bottom = -al; c.updateProjectionMatrix(); }
  const texel = 2 * al / d.shadow.mapSize.x;
  _r.crossVectors(ARRIBA, L).normalize(); _u.crossVectors(L, _r);
  const a = Math.round(anim.target.dot(_r) / texel) * texel, b = Math.round(anim.target.dot(_u) / texel) * texel, z = anim.target.dot(L);
  _t.copy(_r).multiplyScalar(a).addScaledVector(_u, b).addScaledVector(L, z);
  d.target.position.copy(_t); d.position.copy(_t).addScaledVector(L, 140);
  d.target.updateMatrixWorld();
  // penumbra PCSS: k = tan(ángulo del sol) · profundidad del mapa / ancho del mapa
  if (E.pcss) d.shadow.radius = 1000 + 10000 * (E.pcss * (c.far - c.near) / (2 * al));
}

/* ---------- posproceso ---------- */
/* Gradación final (después del tone mapping, en sRGB): curva de contraste suave, sombras un poco frías y luces
   cálidas como un día limpio, vibración moderada, viñeta muy leve, tilt-shift casi imperceptible y un grano
   mínimo que evita escalones en los degradados. */
const GRADO = {
  uniforms: {
    tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / innerWidth, 1 / innerHeight) },
    contraste: { value: .17 }, vibra: { value: .15 }, sat: { value: 1.0 },
    frio: { value: new THREE.Vector3(.972, .992, 1.036) }, calido: { value: new THREE.Vector3(1.014, 1.004, .986) },
    vineta: { value: .10 }, tilt: { value: 0 }, nitidez: { value: MOVIL ? 0 : .18 }, t: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; uniform float contraste, vibra, sat, vineta, tilt, nitidez, t; uniform vec3 frio, calido; varying vec2 vUv;
    float luma(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      // tilt-shift: franja central nítida; arriba y abajo un desenfoque de muy pocos píxeles
      float banda = smoothstep(.42, .62, abs(vUv.y - .52)) * tilt;
      if (banda > .01) {
        float r = 1.1 * banda; vec3 b = c;
        b += texture2D(tDiffuse, vUv + px * vec2( r, 0.)).rgb; b += texture2D(tDiffuse, vUv + px * vec2(-r, 0.)).rgb;
        b += texture2D(tDiffuse, vUv + px * vec2(0.,  r)).rgb; b += texture2D(tDiffuse, vUv + px * vec2(0., -r)).rgb;
        b += texture2D(tDiffuse, vUv + px * vec2( r, r) * .7).rgb; b += texture2D(tDiffuse, vUv + px * vec2(-r, -r) * .7).rgb;
        b += texture2D(tDiffuse, vUv + px * vec2(-r, r) * .7).rgb; b += texture2D(tDiffuse, vUv + px * vec2( r, -r) * .7).rgb;
        c = b / 9.;
      } else if (nitidez > 0.) {
        // nitidez de contraste adaptativa (leve), solo en la franja enfocada
        vec3 n = texture2D(tDiffuse, vUv + vec2(0., px.y)).rgb, s = texture2D(tDiffuse, vUv - vec2(0., px.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2(px.x, 0.)).rgb, w = texture2D(tDiffuse, vUv - vec2(px.x, 0.)).rgb;
        vec3 mn = min(c, min(min(n, s), min(e, w))), mx = max(c, max(max(n, s), max(e, w)));
        vec3 amp = sqrt(clamp(min(mn, 1. - mx) / max(mx, 1e-4), 0., 1.));
        vec3 wgt = -amp * nitidez * .2;
        c = clamp((c + (n + s + e + w) * wgt) / (1. + 4. * wgt), 0., 1.);
      }
      // curva en S suave alrededor del gris medio
      c = clamp(c, 0., 1.);
      c = mix(c, c * c * (3. - 2. * c), contraste);
      // sombras frías, luces cálidas
      float l = luma(c);
      c *= mix(frio, calido, smoothstep(.15, .75, l));
      // vibración: sube la saturación de lo poco saturado, sin quemar lo ya saturado
      float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), s0 = mx - mn;
      l = luma(c);
      c = mix(vec3(l), c, sat * (1. + vibra * (1. - s0)));
      // viñeta
      vec2 q = vUv - .5; c *= 1. - vineta * smoothstep(.35, .95, dot(q, q) * 2.2);
      // grano mínimo
      c += (fract(sin(dot(gl_FragCoord.xy + t, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
      gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
    }`,
};

let composer = null, rpass = null, gtao = null, bloom = null, grado = null;
try {
  const rt = new THREE.WebGLRenderTarget(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  rpass = new RenderPass(ESC.edificio.s, cam); composer.addPass(rpass);
  if (!MOVIL) {
    // oclusión ambiental GTAO, calculada a la mitad de la resolución de pantalla y suavizada
    gtao = new GTAOPass(ESC.edificio.s, cam, innerWidth, innerHeight);
    for (const m of [gtao.gtaoMaterial, gtao.depthRenderMaterial, gtao.pdMaterial]) { m.defines.PERSPECTIVE_CAMERA = 0; m.needsUpdate = true; }
    gtao.updateGtaoMaterial({ radius: 2.6, distanceExponent: 1.4, thickness: 2.6, distanceFallOff: 1, scale: 2.2, samples: 16 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    gtao.blendIntensity = 1.0;
    // mezcla: curva que marca más las uniones (muro-suelo, máquina-suelo) sin oscurecer lo abierto, con un tinte
    // apenas frío en lo ocluido (luz de cielo que no llega)
    gtao.blendMaterial.fragmentShader = `uniform float intensity; uniform sampler2D tDiffuse; varying vec2 vUv;
      void main(){ float a = pow(clamp(texture2D(tDiffuse, vUv).r, 0., 1.), 1.45);
        vec3 o = vec3(a) * mix(vec3(.93, .965, 1.), vec3(1.), a);
        gl_FragColor = vec4(mix(vec3(1.), o, intensity), 1.); }`;
    gtao.blendMaterial.needsUpdate = true;
    if (/[?&]ver=ao\b/.test(location.search)) gtao.output = GTAOPass.OUTPUT.Denoise;   // depuración: solo la oclusión
    // no cuentan para la oclusión: puntos, líneas, objetos marcados sinAO y transparencias suaves
    gtao.overrideVisibility = function () {
      const cache = this._visibilityCache;
      this.scene.traverse(o => {
        cache.set(o, o.visible); const m = o.material;
        if (o.isPoints || o.isLine || o.isSprite || o.userData.sinAO || (m && !Array.isArray(m) && m.transparent && (m.depthWrite === false || m.opacity < .6))) o.visible = false;
      });
    };
    const ajustar = gtao.setSize.bind(gtao);
    gtao.setSize = (w, h) => ajustar(Math.max(1, Math.round(w / Math.max(1, renderer.getPixelRatio()))), Math.max(1, Math.round(h / Math.max(1, renderer.getPixelRatio()))));
    composer.addPass(gtao);
    // bloom muy leve: solo brillos fuertes (reflejos del sol en vidrios y metal)
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .14, .55, 1.15);
    composer.addPass(bloom);
  }
  composer.addPass(new OutputPass());
  grado = new ShaderPass(GRADO); composer.addPass(grado);
} catch (e) { console.warn('Sin posproceso', e); composer = null; gtao = null; bloom = null; grado = null; }

/* Ajustes de imagen que se pueden cambiar en vivo (consola: SIM_IMAGEN.tilt = 0, etc.). */
const IMAGEN_TILT = { obra: 0 };
export const IMAGEN = {
  get exposicion() { return renderer.toneMappingExposure; }, set exposicion(v) { renderer.toneMappingExposure = v; },
  get ao() { return gtao ? gtao.blendIntensity : 0; }, set ao(v) { if (gtao) { gtao.enabled = v > 0; gtao.blendIntensity = v; } },
  get bloom() { return bloom ? bloom.strength : 0; }, set bloom(v) { if (bloom) { bloom.enabled = v > 0; bloom.strength = v; } },
  get tilt() { return IMAGEN_TILT.obra; }, set tilt(v) { IMAGEN_TILT.obra = v; if (grado && estadoMotor.activa === 'obra') grado.uniforms.tilt.value = v; },
  get contraste() { return grado ? grado.uniforms.contraste.value : 0; }, set contraste(v) { if (grado) grado.uniforms.contraste.value = v; },
};
window.SIM_IMAGEN = IMAGEN;

export function usarEscena(nombre, { suave = true } = {}) {
  estadoMotor.activa = nombre;
  const v = VISTA[nombre];
  if (!suave) { anim.az = v.az; anim.zoom = v.zoom; anim.target.copy(v.target); }
  if (rpass) rpass.scene = ESC[nombre].s;
  if (gtao) gtao.scene = ESC[nombre].s;
  // en la oficina (espacio chico) la oclusión va más corta
  if (gtao) gtao.updateGtaoMaterial({ radius: .35, thickness: .3 });
  // en la oficina la oclusión va más suave: evita halos entre objetos cercanos (matera y puerta)
  if (gtao && gtao.enabled) gtao.blendIntensity = .75;
  // el tilt-shift solo en la obra (en la oficina desenfocaría el tablero y la pizarra)
  if (grado) grado.uniforms.tilt.value = 0;
  aplicarCamara();
  document.querySelectorAll('#vista button').forEach(b => b.classList.toggle('on', b.dataset.e === nombre));
}
export function enfocar(x, z, { zoom = null, y = 0, escena = null } = {}) {
  const v = VISTA[escena || estadoMotor.activa]; v.target.set(x, y, z); if (zoom) v.zoom = zoom;
}
export function girar(paso) { const v = VISTA[estadoMotor.activa]; v.az += paso * Math.PI / 2; }
export function zoomar(f) { const v = VISTA[estadoMotor.activa]; v.zoom = Math.max(.55, Math.min(4.5, v.zoom * f)); }

/* ---------- controles: arrastrar para mover, rueda o pellizco para acercar ---------- */
const punteros = new Map(); let arrastre = null, pellizco = null, movido = 0;
const rc = new THREE.Raycaster(), ndc = new THREE.Vector2();
/* el jugador no mueve la cámara (la mueve el juego); en la página de prueba se puede activar: CONTROL.mover = true */
export const CONTROL = { mover: /[?&]mover\b/.test(location.search) };
export const TOCABLES = new Set();        // objetos con userData.alTocar
export function tocable(obj, fn, opciones = {}) { obj.userData.alTocar = fn; obj.userData.tocarOp = opciones; TOCABLES.add(obj); return obj; }
function aNdc(e) { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); }
function sobreSuelo(e) { aNdc(e); rc.setFromCamera(ndc, cam); const p = new THREE.Vector3(); rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p); return p; }
lienzo.addEventListener('pointerdown', e => {
  lienzo.setPointerCapture(e.pointerId); punteros.set(e.pointerId, { x: e.clientX, y: e.clientY }); movido = 0;
  if (punteros.size === 1) arrastre = { x: e.clientX, y: e.clientY, t: VISTA[estadoMotor.activa].target.clone() };
  if (punteros.size === 2) { const [a, b] = [...punteros.values()]; pellizco = { d: Math.hypot(a.x - b.x, a.y - b.y), z: VISTA[estadoMotor.activa].zoom }; arrastre = null; }
  estadoMotor.ultimoToque = performance.now();
});
lienzo.addEventListener('pointermove', e => {
  if (!punteros.has(e.pointerId)) { hover(e); return; }
  punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const v = VISTA[estadoMotor.activa];
  if (pellizco && punteros.size === 2) { const [a, b] = [...punteros.values()]; v.zoom = Math.max(.55, Math.min(4.5, pellizco.z * Math.hypot(a.x - b.x, a.y - b.y) / pellizco.d)); movido = 99; return; }
  if (arrastre && CONTROL.mover) {
    const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y; movido = Math.max(movido, Math.hypot(dx, dy));
    const ppm = innerHeight / (cam.top - cam.bottom);             // píxeles por metro en pantalla
    const r = new THREE.Vector3(Math.cos(anim.az), 0, -Math.sin(anim.az)), f = new THREE.Vector3(-Math.sin(anim.az), 0, -Math.cos(anim.az));
    v.target.copy(arrastre.t).addScaledVector(r, -dx / ppm).addScaledVector(f, dy / ppm / Math.sin(ISO));
    const L = v.limites; v.target.x = Math.max(L[0], Math.min(L[1], v.target.x)); v.target.z = Math.max(L[2], Math.min(L[3], v.target.z));
    estadoMotor.ultimoToque = performance.now();
  }
});
function fin(e) {
  if (punteros.has(e.pointerId) && movido < 6 && punteros.size === 1) tocar(e);
  punteros.delete(e.pointerId); if (punteros.size < 2) pellizco = null; if (!punteros.size) arrastre = null;
}
lienzo.addEventListener('pointerup', fin); lienzo.addEventListener('pointercancel', fin);
lienzo.addEventListener('wheel', e => { e.preventDefault(); if (!CONTROL.mover) return; zoomar(e.deltaY > 0 ? 1 / 1.12 : 1.12); estadoMotor.ultimoToque = performance.now(); }, { passive: false });
function objetivo(e) {
  aNdc(e); rc.setFromCamera(ndc, cam);
  const lista = [...TOCABLES].filter(o => { let p = o; while (p) { if (!p.visible) return false; if (p.isScene) return p === ESC[estadoMotor.activa].s; p = p.parent; } return false; });
  const hit = rc.intersectObjects(lista, true)[0]; if (!hit) return null;
  let o = hit.object; while (o && !o.userData.alTocar) o = o.parent; return o;
}
function tocar(e) { const o = objetivo(e); if (o) o.userData.alTocar(o, sobreSuelo(e)); }
/* al pasar el mouse: cursor de mano y aviso al objeto (userData.alPasar(true|false)) para que se resalte */
let sobre = null;
function hover(e) { if (MOVIL) return; const o = objetivo(e); lienzo.style.cursor = o ? 'pointer' : (CONTROL.mover ? 'grab' : 'default');
  if (o !== sobre) { sobre?.userData.alPasar?.(false); o?.userData.alPasar?.(true); sobre = o; } }
export { sobreSuelo };

/* ---------- etiquetas HTML que siguen a un objeto 3D ---------- */
const capaEtq = document.getElementById('etiquetas');
const ETQ = new Set();
export function etiqueta(obj, html, { clase = '', alto = 2.2, escena = null } = {}) {
  const el = document.createElement('div'); el.className = 'etq ' + clase; el.innerHTML = html; capaEtq.appendChild(el);
  const e = { obj, el, alto, escena, quitar() { el.remove(); ETQ.delete(e); }, texto(h) { el.innerHTML = h; } };
  ETQ.add(e); return e;
}
const _v = new THREE.Vector3();
function moverEtiquetas() {
  for (const e of ETQ) {
    let vis = e.obj.visible !== false; let p = e.obj; while (p && vis) { if (!p.visible) vis = false; p = p.parent; }
    const esc = e.escena || 'edificio';
    if (!vis || esc !== estadoMotor.activa) { e.el.style.display = 'none'; continue; }
    e.obj.getWorldPosition(_v); _v.y += e.alto; _v.project(cam);
    if (_v.z > 1) { e.el.style.display = 'none'; continue; }
    e.el.style.display = ''; const w = e.el.offsetWidth || 0, x = (_v.x + 1) / 2 * innerWidth;
    e.el.style.left = Math.max(w / 2 + 6, Math.min(innerWidth - w / 2 - 6, x)) + 'px'; e.el.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px';
  }
}

/* ---------- bucle ---------- */
export const CADA_CUADRO = [];
const reloj = new THREE.Clock();
/* Si el computador no da abasto, baja la calidad por pasos; si sobra, recupera resolución (no los efectos, para
   no ir y venir). Pasos hacia abajo: resolución hasta 1,25× → sin oclusión GTAO → 1× → sin bloom → 0,75×.
   Si va muy lento (más de ~45 ms por cuadro) actúa a los 1,5 s y sin esperar una segunda medición.
   Computadores sin tarjeta de video (Chrome dibujando por software) o con ?calidad=baja arrancan ya en lo más bajo.
   En el modo foto no cambia nada. */
// cambiar la resolución rehace los búferes (se ve un parpadeo): nada en los primeros segundos después de la carga,
// y en lo normal solo si dos mediciones seguidas lo piden (un tirón suelto no cuenta)
const ritmo = { suma: 0, n: 0, maxRazon: razonPixel, desde: Infinity, pide: 0 };
export const CALIDAD = { pasos: 0, software: false }; window.SIM_CALIDAD = CALIDAD;
try {
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  const nom = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  CALIDAD.tarjeta = nom; CALIDAD.software = /swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(nom);
} catch (e) {}
function bajarCalidad() {
  let r = razonPixel;
  if (r > 1.25) r = Math.max(1.25, r - .25);
  else if (gtao && gtao.enabled) { gtao.enabled = false; CALIDAD.pasos++; return true; }
  else if (r > 1) r = 1;
  else if (bloom && bloom.enabled) { bloom.enabled = false; CALIDAD.pasos++; return true; }
  else if (r > .75) r = .75;
  else return false;
  razonPixel = r; renderer.setPixelRatio(r); if (composer) composer.setPixelRatio(r); tamano(); CALIDAD.pasos++; return true;
}
export function calidadBaja() { while (bajarCalidad()); ritmo.maxRazon = razonPixel; }
if (!FOTO && (CALIDAD.software || /[?&]calidad=baja\b/.test(location.search))) calidadBaja();
/* Sin tarjeta de video (o ?calidad=minima): además, sin posproceso y sombras recalculadas cada segundo, no en cada
   cuadro. Y un aviso para que activen la aceleración por hardware del navegador, que es lo que de verdad lo arregla. */
if (!FOTO && (CALIDAD.software || /[?&]calidad=minima\b/.test(location.search))) {
  composer = null; gtao = null; bloom = null; CALIDAD.minima = true;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  let ts = 0; CADA_CUADRO.push(dt => { ts += dt; if (ts > 1) { ts = 0; renderer.shadowMap.needsUpdate = true; } });
}
if (CALIDAD.software && !FOTO) {
  const av = document.createElement('div'); av.id = 'avisoLento'; av.setAttribute('role', 'status');
  av.innerHTML = '<b>Este computador está dibujando el juego sin la tarjeta de video</b>, por eso va lento.<br>En Chrome o Edge: Configuración → Sistema → activa «Usar aceleración por hardware» y vuelve a abrir el navegador. <u>Cerrar</u>';
  av.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:99999;max-width:640px;padding:12px 18px;border-radius:12px;background:rgba(120,30,20,.92);color:#fff;font:500 15px/1.4 Barlow,system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.4);cursor:pointer;text-align:center';
  av.onclick = () => av.remove(); document.body.appendChild(av);
}
function vigilarRitmo(dt) {
  if (FOTO || MOVIL || document.hidden || performance.now() < ritmo.desde) return;
  ritmo.suma += dt; ritmo.n++;
  if (ritmo.suma < 1.5) return;
  const medio = ritmo.suma / ritmo.n;
  if (medio > .045) { ritmo.suma = 0; ritmo.n = 0; ritmo.pide = 0; bajarCalidad(); return; }
  if (ritmo.suma < 3) return;
  ritmo.suma = 0; ritmo.n = 0;
  const pide = medio > .028 ? -1 : medio < .0145 ? 1 : 0;
  if (!pide || pide !== ritmo.pide) { ritmo.pide = pide; return; }
  ritmo.pide = 0;
  if (pide < 0) { bajarCalidad(); return; }
  if (razonPixel < ritmo.maxRazon) { const r = Math.min(ritmo.maxRazon, razonPixel + .25); razonPixel = r; renderer.setPixelRatio(r); if (composer) composer.setPixelRatio(r); tamano(); }
}
/* Precalentar: compila los materiales de las dos escenas y pinta unos cuadros de cada una (con el posproceso),
   todo detrás de la pantalla de carga. Así la primera vez que algo aparece en cámara no hay tirón ni cuadro negro. */
export async function precalentar() {
  const activa = estadoMotor.activa;
  for (const n of ['edificio']) {
    usarEscena(n, { suave: false }); aplicarCamara();
    try { if (renderer.compileAsync) await renderer.compileAsync(ESC[n].s, cam); else renderer.compile(ESC[n].s, cam); } catch (e) { console.warn('precalentar', n, e); }
    for (let i = 0; i < 3; i++) { if (composer) composer.render(); else renderer.render(ESC[n].s, cam); await new Promise(r => { requestAnimationFrame(() => r()); setTimeout(r, 120); }); }
  }
  usarEscena(activa, { suave: false });
  ritmo.desde = performance.now() + 3000;
}
function cuadro() {
  requestAnimationFrame(cuadro);
  const crudo = Math.min(.5, reloj.getDelta()), dt = Math.min(.05, crudo);
  const v = VISTA[estadoMotor.activa], k = 1 - Math.pow(.0016, dt);
  // giro por el camino más corto
  anim.az += (v.az - anim.az) * k; anim.zoom += (v.zoom - anim.zoom) * k; anim.target.lerp(v.target, k);
  for (const f of CADA_CUADRO) f(dt);
  aplicarCamara();
  if (grado) grado.uniforms.t.value = (grado.uniforms.t.value + 17.3) % 1000;
  if (composer) composer.render(); else renderer.render(ESC[estadoMotor.activa].s, cam);
  moverEtiquetas();
  vigilarRitmo(crudo);
}
export function arrancar() { usarEscena('edificio', { suave: false }); cuadro(); }
function tamano() {
  renderer.setSize(innerWidth, innerHeight, false);
  if (composer) composer.setSize(innerWidth, innerHeight);
  if (grado) grado.uniforms.px.value.set(1 / (innerWidth * renderer.getPixelRatio()), 1 / (innerHeight * renderer.getPixelRatio()));
  aplicarCamara();
}
addEventListener('resize', tamano); tamano();
// SepaR³a: sin botones de giro ni zoom; la cámara la mueve el juego (enfocar)

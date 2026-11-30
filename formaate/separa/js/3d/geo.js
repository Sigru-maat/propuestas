/* Geometría y orden del espacio: materiales, cajas con textura a escala real, huellas en planta (para que nada se atraviese)
   y la grilla de caminos por donde andan las personas. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

export { THREE, BufferGeometryUtils };
const MCACHE = new Map();
/* material estándar, compartido si las propiedades son iguales. Si la textura de color trae mapas PBR (tex.js),
   se conectan solos: relieve (normalMap), rugosidad y oclusión (ORM), metal, reflejo del cielo y variación de tono
   en el mundo. Para no usarlos: mat({ ..., pbr: false }). Un normalMap, roughnessMap, aoMap o envMap explícito manda. */
export function mat(p) {
  const k = JSON.stringify(p, (key, v) => (v && v.isTexture) ? v.uuid : v);
  if (MCACHE.has(k)) return MCACHE.get(k);
  const q = { roughness: .85, metalness: 0, ...p }; delete q.pbr;
  const P = p.pbr !== false && p.map && p.map.userData && p.map.userData.pbr;
  if (P) {
    if (P.normal && !('normalMap' in p)) { q.normalMap = P.normal; q.normalScale = new THREE.Vector2(P.ns, P.ns); }
    if (P.orm) {
      if (!('roughnessMap' in p)) { q.roughnessMap = P.orm; if (P.absoluta) q.roughness = 1; }
      if (!('aoMap' in p)) { q.aoMap = P.orm; q.aoMapIntensity = P.ao; }
      if (P.metal && !('metalnessMap' in p)) q.metalnessMap = P.orm;
    }
    if (P.env && !('envMap' in p)) q.envMap = P.env;
  }
  const m = new THREE.MeshStandardMaterial(q);
  if (P && P.macro) variacionMacro(m, P.macro);
  MCACHE.set(k, m); return m;
}
/* variación de tono a escala de metros (en coordenadas del mundo): rompe la repetición de la textura sin costo de memoria.
   anti: además mezcla, por manchas de varios metros, una segunda lectura de la textura girada y corrida (color, relieve,
   rugosidad, metal y oclusión), así el patrón no se repite a la vista. muro: suciedad de salpique en la base, chorreaduras
   verticales de lluvia y manchas de humedad (en metros del mundo, ya que el suelo está en y = 0).
   piezas: [filas, porFila, trabado, paso, tono] cada pieza (ladrillo, loseta, hilada de teja) se lee de otro lugar de la
   textura, corrido un número entero de piezas, así no hay dos paños iguales; tono agrega variación propia a cada pieza.
   detalle: nitidez de cerca, una segunda lectura fina de la misma textura (girada) que modula el brillo.
   rodadas: [metros desde el borde…] franjas pulidas y más oscuras donde pisan las llantas (a lo largo de u).
   estructura: culata de Bogotá, con la estructura de concreto a la vista (viga en cada placa, cada 2,7 m, y columnas
   cada tanto), remiendos de pañete gris y lechada que escurre bajo las vigas. Lo liso no lleva el relieve del ladrillo.
   manchas: manchas de agua empozada y moho con borde marcado (cubiertas, placas, patios). */
function variacionMacro(m, { a, escala, tinte = [1, 1, 1], ta = 0, anti = false, muro = 0, piezas = null, detalle = 0, rodadas = null, estructura = 0, manchas = 0 }) {
  const f = v => Number(v).toFixed(5), clave = ['macro', a, escala, ...tinte, ta, anti, muro, piezas, detalle, rodadas, estructura, manchas].join(':');
  const C = THREE.ShaderChunk, AR = 'mat2(-0.50485, 0.86321, -0.86321, -0.50485)', ARt = 'mat2(-0.50485, -0.86321, 0.86321, -0.50485)';
  const leer = (chunk, tex, uv) => chunk.split(`texture2D( ${tex}, ${uv} )`).join(`aTex( ${tex}, ${uv} )`);
  const [pF, pP, pT, pS, pTono] = piezas || [1, 0, 0, 1, 0];
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMacroW;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 mw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            mw = instanceMatrix * mw;
          #endif
          vMacroW = (modelMatrix * mw).xyz; }`);
    let fs = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMacroW;
      float aT = 0.0, aRod = 0.0, aPz = 0.5, aPlano = 0.0;
      float mH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float mN(vec3 p) { vec3 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u);
        return mix(mix(mix(mH(i), mH(i + vec3(1,0,0)), u.x), mix(mH(i + vec3(0,1,0)), mH(i + vec3(1,1,0)), u.x), u.y),
                   mix(mix(mH(i + vec3(0,0,1)), mH(i + vec3(1,0,1)), u.x), mix(mH(i + vec3(0,1,1)), mH(i + vec3(1,1,1)), u.x), u.y), u.z); }
      vec2 aUv(vec2 uv) { return ${AR} * uv + vec2(0.3713, 0.6127); }
      vec2 pUv(vec2 uv) {
        float r = floor(uv.y * ${f(pF)}), c = ${pP > 0 ? `floor(uv.x * ${f(pP)} + ${f(pT * .5)} * (r - 2.0 * floor(r * 0.5)))` : '0.0'};
        float h1 = mH(vec3(c * 1.37 + 0.21, r * 0.71 + 3.3, 5.1)), h2 = mH(vec3(c * 0.53 + 7.7, r * 1.19 + 0.4, 9.3));
        aPz = mH(vec3(c * 0.91 + 2.9, r * 0.37 + 6.1, 1.7));
        float du = ${pP > 0 ? `floor(h1 * ${f(pP)}) / ${f(pP)}` : 'h1'}, dv = floor(h2 * ${f(pF / pS)}) * ${f(pS / pF)};
        float lejos = step(0.7, max(fwidth(uv.y * ${f(pF)}), fwidth(uv.x * ${f(Math.max(pP, 1))})));     // pieza menor que un píxel: sin corrimiento
        return uv + vec2(du, dv) * (1.0 - lejos); }
      vec4 aTex(sampler2D s, vec2 uv) {
        ${piezas ? 'return textureGrad(s, pUv(uv), dFdx(uv), dFdy(uv));' : 'vec4 c = texture2D(s, uv); return aT > 0.001 ? mix(c, texture2D(s, aUv(uv)), aT) : c;'} }`);
    const macro = `
        { vec3 w = vMacroW;
          float n = mN(w * ${f(1 / escala)}) * 0.55 + mN(w * ${f(1 / (escala * 3.7))} + 17.0) * 0.3 + mN(w * ${f(3 / escala)} + 5.0) * 0.15;
          diffuseColor.rgb *= 1.0 + ${f(a)} * (n * 2.0 - 1.0) * 1.6;
          float t = smoothstep(0.35, 0.8, mN(w * ${f(1 / (escala * 2.3))} + 41.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(${f(tinte[0])}, ${f(tinte[1])}, ${f(tinte[2])}), ${f(ta)} * t);
          ${piezas && pTono ? `diffuseColor.rgb *= 1.0 + ${f(pTono)} * (aPz * 2.0 - 1.0);` : ''}
          ${detalle ? `{ vec2 uD = mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 3.31 + vec2(0.17, 0.53);
            float lD = dot(texture2D(map, uD).rgb, vec3(0.3, 0.55, 0.15)), lM = dot(texture2D(map, uD, 6.0).rgb, vec3(0.3, 0.55, 0.15));
            diffuseColor.rgb *= mix(1.0, clamp(lD / max(lM, 0.02), 0.55, 1.6), ${f(detalle)}); }` : ''}
          ${rodadas ? `{ float d = vMapUv.y * ${f(m.map.userData.metros || 1)}, rr = 0.0, oc = 0.0, wob = (mN(vec3(vMapUv.x * 2.1, 1.3, 0.0)) - 0.5) * 0.3;
            ${rodadas.map(r => `rr += exp(-pow((d - ${f(r)} - wob) / 0.32, 2.0));`).join(' ')}
            ${rodadas.length >= 2 ? rodadas.filter((_, i) => i % 2 === 0).map((r, i) => `oc += exp(-pow((d - ${f((r + rodadas[i * 2 + 1]) / 2)} - wob * 0.6) / 0.22, 2.0));`).join(' ') : ''}
            float vr = 0.65 + 0.35 * mN(vec3(vMapUv.x * 0.9, d * 0.4, 4.0)); aRod = clamp(rr, 0.0, 1.0) * vr;
            diffuseColor.rgb *= 1.0 - 0.09 * aRod - 0.07 * clamp(oc, 0.0, 1.0) * mN(vec3(vMapUv.x * 1.7, 2.0, 8.0)); }` : ''}
          ${muro ? `float hz = w.x + w.z;
          float base = (1.0 - smoothstep(0.0, 0.55 + 0.6 * mN(vec3(hz * 1.3, 0.0, 7.0)), w.y)) * 0.32;
          float ch = smoothstep(0.6, 0.9, mN(vec3(hz * 0.9, w.y * 0.06, 3.0))) * smoothstep(0.4, 0.75, mN(vec3(hz * 0.22, w.y * 0.12, 11.0)));
          float hu = smoothstep(0.55, 0.85, mN(w * 0.45 + 31.0) * 0.7 + mN(w * 1.6 + 7.0) * 0.3);
          diffuseColor.rgb *= 1.0 - ${f(muro)} * (base + ch * 0.24 + hu * 0.12);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.88, 0.8), ${f(muro)} * base * 2.0);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.84, 0.8, 0.79), ${f(muro)} * hu);     // humedad: más oscuro, sin perder el color` : ''}
          ${estructura ? `{ float hz = w.x + w.z, yy = mod(w.y, 2.7), fw = max(fwidth(w.y), 0.008), fh = max(fwidth(hz), 0.008);
            float viga = smoothstep(2.4 - fw, 2.4 + fw, yy) * (1.0 - smoothstep(2.69 - fw, 2.69 + fw, yy));
            float cc = floor(hz / 4.3), lc = hz - cc * 4.3, hc = mH(vec3(cc * 1.3 + 0.7, 3.7, 1.9));
            float col = step(hc, 0.62) * smoothstep(0.0, fh, lc) * (1.0 - smoothstep(0.3 - fh, 0.3 + fh, lc));
            float fr = max(viga, col);
            vec2 q = vec2(hz / 2.9, w.y / 2.1), ci = floor(q), cf = fract(q);      // remiendos de pañete: pocos, de tamaño y lugar distinto, borde irregular
            float on = step(mH(vec3(ci * 1.31 + 0.5, 41.0)), 0.075), pw = 0.004 + fw;
            vec4 rc = vec4(mH(vec3(ci, 1.1)), mH(vec3(ci, 2.3)), mH(vec3(ci, 3.7)), mH(vec3(ci, 4.9)));
            float e = min(min(cf.x - 0.05 - 0.45 * rc.x, 0.95 - 0.35 * rc.y - cf.x) * 2.9, min(cf.y - 0.05 - 0.5 * rc.z, 0.95 - 0.3 * rc.w - cf.y) * 2.1)
              + (mN(vec3(hz * 3.1, w.y * 3.1, 9.0)) - 0.5) * 0.24 + (mN(vec3(hz * 13.0, w.y * 13.0, 2.0)) - 0.5) * 0.06;
            float pa = on * smoothstep(-pw, pw, e) * (1.0 - fr);
            float anillo = on * (1.0 - smoothstep(0.0, 0.03 + fw * 2.0, abs(e))) * (1.0 - fr);
            float gr = mN(w * 11.0 + 3.0), gm = mN(vec3(hz * 1.1, w.y * 1.1, 8.0));
            vec3 cC = vec3(0.26, 0.252, 0.232) * (0.82 + 0.3 * gm) * (0.92 + 0.16 * gr);
            cC *= 1.0 - 0.16 * (1.0 - smoothstep(2.4, 2.48, yy)) * viga;     // canto inferior de la viga, más sucio
            vec3 cP = vec3(0.25, 0.245, 0.232) * (0.88 + 0.2 * mN(vec3(hz * 1.7, w.y * 1.7, 21.0))) * (0.95 + 0.1 * gr);
            float bajo = step(yy, 2.4) * (1.0 - smoothstep(0.0, 0.35 + 0.9 * mN(vec3(hz * 2.6, 0.0, 5.0)), 2.4 - yy)) * smoothstep(0.45, 0.75, mN(vec3(hz * 7.0, 0.5, 2.0)) * 0.7 + mN(vec3(hz * 19.0, w.y * 0.3, 4.0)) * 0.3);     // mugre que escurre bajo la viga
            diffuseColor.rgb *= 1.0 - bajo * 0.3 * (1.0 - col);
            diffuseColor.rgb *= 1.0 - anillo * 0.35;     // borde del remiendo, más oscuro
            diffuseColor.rgb = mix(diffuseColor.rgb, cP, pa);
            diffuseColor.rgb = mix(diffuseColor.rgb, cC, fr);
            aPlano = max(fr, pa) * ${f(estructura)}; }` : ''}
          ${manchas ? `{ float mn = mN(w * 0.33 + 71.0) * 0.65 + mN(w * 1.4 + 3.0) * 0.25 + mN(w * 6.0) * 0.1;
            float dentro = smoothstep(0.6, 0.64, mn), borde = smoothstep(0.6, 0.625, mn) - smoothstep(0.625, 0.66, mn);
            float moho = smoothstep(0.62, 0.8, mN(w * 0.7 + 19.0)) * dentro;
            diffuseColor.rgb *= 1.0 - ${f(manchas)} * (dentro * 0.12 + borde * 0.15);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.86, 0.7), ${f(manchas)} * moho * 0.6); }` : ''} }`;
    if (anti || piezas) {
      fs = fs.replace('#include <map_fragment>', `${anti ? `aT = smoothstep(0.4, 0.6, mN(vMacroW * ${f(1 / escala)} + 23.0) * 0.7 + mN(vMacroW * ${f(2.7 / escala)} + 61.0) * 0.3);` : ''}
        ${leer(C.map_fragment, 'map', 'vMapUv')}${macro}`)
        .replace('#include <roughnessmap_fragment>', leer(C.roughnessmap_fragment, 'roughnessMap', 'vRoughnessMapUv'))
        .replace('#include <metalnessmap_fragment>', leer(C.metalnessmap_fragment, 'metalnessMap', 'vMetalnessMapUv'))
        .replace('#include <aomap_fragment>', leer(C.aomap_fragment, 'aoMap', 'vAoMapUv').replace('* aoMapIntensity + 1.0', '* aoMapIntensity * (1.0 - aPlano) + 1.0'))
        .replace('#include <normal_fragment_maps>', piezas ? leer(C.normal_fragment_maps, 'normalMap', 'vNormalMapUv') + (estructura ? `
          #ifndef FLAT_SHADED
            if (aPlano > 0.001) { vec3 nG = normalize(vNormal) * faceDirection; normal = normalize(mix(normal, nG, aPlano)); }
          #endif` : '') : C.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
          `vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
          if (aT > 0.001) { vec3 nB = texture2D( normalMap, aUv(vNormalMapUv) ).xyz * 2.0 - 1.0; nB.xy = ${ARt} * nB.xy; mapN = mix(mapN, nB, aT); }`));
    } else fs = fs.replace('#include <map_fragment>', `#include <map_fragment>${macro}`);
    if (rodadas) { const inc = '#include <roughnessmap_fragment>', mas = '\n roughnessFactor *= 1.0 - 0.28 * aRod;';
      fs = fs.includes(inc) ? fs.replace(inc, inc + mas) : fs.replace(/(float roughnessFactor[\s\S]*?#endif)/, '$1' + mas); }
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => clave;
}
/* caja con coordenadas de textura en metros: la textura se repite según el tamaño real de cada cara */
export function cajaGeo(w, h, d, { r = 0, metros = null } = {}) {
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001)) : new THREE.BoxGeometry(w, h, d);
  if (metros) {
    const uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      let u, v; if (nx >= ny && nx >= nz) { u = z; v = y; } else if (ny >= nz) { u = x; v = z; } else { u = x; v = y; }
      uv.setXY(i, u / metros, v / metros);
    }
  }
  return g;
}
export function caja(w, h, d, m, x = 0, y = 0, z = 0, op = {}) {
  const metros = op.metros ?? (m.map && m.map.userData.metros) ?? null;
  const me = new THREE.Mesh(cajaGeo(w, h, d, { r: op.r || 0, metros }), m);
  me.position.set(x, y, z); me.castShadow = op.sombra !== false; me.receiveShadow = true; return me;
}
export function cil(rt, rb, h, m, x = 0, y = 0, z = 0, seg = 16) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg), metros = m.map && m.map.userData.metros;
  if (metros) {     // textura a escala real: alrededor del perímetro, a lo alto y en las tapas
    const uv = g.attributes.uv, n = g.attributes.normal, per = Math.PI * (rt + rb);
    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(n.getY(i)) > .99) { const r = Math.max(rt, rb); uv.setXY(i, (uv.getX(i) - .5) * 2 * r / metros, (uv.getY(i) - .5) * 2 * r / metros); }
      else uv.setXY(i, uv.getX(i) * per / metros, uv.getY(i) * h / metros);
    }
  }
  const me = new THREE.Mesh(g, m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; return me;
}
export function plano(w, d, m, x = 0, y = 0, z = 0) {
  const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
  const metros = m.map && m.map.userData.metros; if (metros) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / metros, uv.getY(i) * d / metros); }
  const me = new THREE.Mesh(g, m); me.position.set(x, y, z); me.receiveShadow = true; return me;
}
export function grupo(...hijos) { const g = new THREE.Group(); for (const h of hijos) if (h) g.add(h); return g; }
export function sombras(o, emite = true) { o.traverse(c => { if (c.isMesh) { c.castShadow = emite; c.receiveShadow = true; } }); return o; }
/* une las mallas estáticas de un grupo por material (menos llamadas de dibujo) */
export function fundir(g) {
  g.updateMatrixWorld(true); const porMat = new Map();
  g.traverse(c => { if (c.isMesh && !c.userData.noFundir) { const k = c.material.uuid; if (!porMat.has(k)) porMat.set(k, { m: c.material, gs: [], sombra: c.castShadow }); const gg = c.geometry.clone().applyMatrix4(c.matrixWorld); for (const a of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv'].includes(a)) gg.deleteAttribute(a); if (!gg.index) { } porMat.get(k).gs.push(gg.index ? gg.toNonIndexed() : gg); } });
  const out = new THREE.Group();
  for (const { m, gs, sombra } of porMat.values()) { const f = BufferGeometryUtils.mergeGeometries(gs, false); if (!f) continue; const me = new THREE.Mesh(f, m); me.castShadow = sombra; me.receiveShadow = true; out.add(me); }
  return out;
}

/* ---------- huellas en planta: nada se monta sobre nada ---------- */
export const HUELLAS = [];
/* rect = {x0,x1,z0,z1}; tipo: 'solido' bloquea a personas y vehículos; 'suelo' solo marca un área (vía, andén); 'pasable' no bloquea */
export function huella(nombre, x0, x1, z0, z1, { tipo = 'solido', grupo = null, permite = [], obj = null } = {}) {
  const h = { nombre, x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), tipo, grupo, permite, obj, activa: true };
  HUELLAS.push(h); NAV.sucia = true; NAV.version++; return h;
}
export function quitarHuella(h) { const i = HUELLAS.indexOf(h); if (i >= 0) HUELLAS.splice(i, 1); NAV.sucia = true; NAV.version++; }
export const solapan = (a, b, m = 0) => a.x0 < b.x1 - m && a.x1 > b.x0 + m && a.z0 < b.z1 - m && a.z1 > b.z0 + m;
export function huellaRot(x, z, w, d, rot) { const r = Math.round(rot / (Math.PI / 2)) % 2 !== 0; const W = r ? d : w, D = r ? w : d; return { x0: x - W / 2, x1: x + W / 2, z0: z - D / 2, z1: z + D / 2 }; }
/* prueba: lista los sólidos que se montan entre sí */
export function choques() {
  const s = HUELLAS.filter(h => h.activa && h.tipo === 'solido'), out = [];
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
    const a = s[i], b = s[j]; if (a.grupo && a.grupo === b.grupo) continue; if (a.permite.includes(b.nombre) || b.permite.includes(a.nombre)) continue;
    if (solapan(a, b, .001)) out.push(a.nombre + ' ⟷ ' + b.nombre);
  }
  return out;
}

/* ---------- grilla de caminos (A*) para las personas ---------- */
export const NAV = { version: 0, x0: -46, z0: -40, celda: .5, nx: 184, nz: 160, sucia: true, bloq: null, radio: .38, zonasProhibidas: [] };
function construirNav() {
  const { nx, nz, celda, x0, z0, radio } = NAV; const b = new Uint8Array(nx * nz);
  const marcar = (r, inflar) => { const i0 = Math.max(0, Math.floor((r.x0 - inflar - x0) / celda)), i1 = Math.min(nx - 1, Math.floor((r.x1 + inflar - x0) / celda)), j0 = Math.max(0, Math.floor((r.z0 - inflar - z0) / celda)), j1 = Math.min(nz - 1, Math.floor((r.z1 + inflar - z0) / celda));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) b[j * nx + i] = 1; };
  for (const h of HUELLAS) if (h.activa && h.tipo === 'solido') marcar(h, radio);
  for (const z of NAV.zonasProhibidas) marcar(z, 0);
  NAV.bloq = b; NAV.sucia = false;
}
const celdaDe = (x, z) => [Math.round((x - NAV.x0) / NAV.celda), Math.round((z - NAV.z0) / NAV.celda)];
let BQ = null;   // grilla en uso (la de siempre o una copia con obstáculos temporales)
const libreC = (i, j) => i >= 0 && j >= 0 && i < NAV.nx && j < NAV.nz && !(BQ || NAV.bloq)[j * NAV.nx + i];
/* el punto libre más cercano (para salir de un área que se va a ocupar) */
export function libreCerca(x, z) { if (NAV.sucia) construirNav(); let [i, j] = celdaDe(x, z); if (!libreC(i, j)) [i, j] = masCercanaLibre(i, j); return [NAV.x0 + i * NAV.celda, NAV.z0 + j * NAV.celda]; }
export function libreEn(x, z) { if (NAV.sucia) construirNav(); const [i, j] = celdaDe(x, z); return libreC(i, j); }
function masCercanaLibre(i, j) { for (let r = 1; r < 16; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (Math.max(Math.abs(di), Math.abs(dj)) === r && libreC(i + di, j + dj)) return [i + di, j + dj]; return [i, j]; }
/* extra: obstáculos temporales [[x, z, r], …] (otras personas paradas en el camino) */
export function ruta(ax, az, bx, bz, extra = null) {
  if (NAV.sucia) construirNav();
  BQ = null;
  if (extra && extra.length) { BQ = NAV.bloq.slice(); for (const [x, z, r] of extra) { const R = r + NAV.radio; for (let j = Math.floor((z - R - NAV.z0) / NAV.celda); j <= Math.ceil((z + R - NAV.z0) / NAV.celda); j++) for (let i = Math.floor((x - R - NAV.x0) / NAV.celda); i <= Math.ceil((x + R - NAV.x0) / NAV.celda); i++) if (i >= 0 && j >= 0 && i < NAV.nx && j < NAV.nz && Math.hypot(NAV.x0 + i * NAV.celda - x, NAV.z0 + j * NAV.celda - z) < R) BQ[j * NAV.nx + i] = 1; } }
  try { return rutaA(ax, az, bx, bz); } finally { BQ = null; }
}
function rutaA(ax, az, bx, bz) {
  const { nx } = NAV; let [si, sj] = celdaDe(ax, az), [ti, tj] = celdaDe(bx, bz);
  if (!libreC(si, sj)) [si, sj] = masCercanaLibre(si, sj);
  const objLibre = libreC(ti, tj);
  const N = NAV.nx * NAV.nz, g = new Float32Array(N).fill(Infinity), de = new Int32Array(N).fill(-1), cerr = new Uint8Array(N);
  const h = (i, j) => Math.hypot(i - ti, j - tj);
  // montículo binario para la lista abierta
  const H = []; const sube = (x) => { H.push(x); let i = H.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } };
  const saca = () => { const top = H[0], last = H.pop(); if (H.length) { H[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < H.length && H[l][0] < H[m][0]) m = l; if (r < H.length && H[r][0] < H[m][0]) m = r; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } } return top; };
  sube([h(si, sj), si, sj]); g[sj * nx + si] = 0;
  const vec = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  let n = 0, mejor = sj * nx + si, mejorH = h(si, sj), llego = false;
  while (H.length && n++ < 40000) {
    const [, i, j] = saca();
    const id = j * nx + i; if (cerr[id]) continue; cerr[id] = 1;
    const hh = h(i, j); if (hh < mejorH) { mejorH = hh; mejor = id; }
    if (i === ti && j === tj) { llego = true; break; }
    for (const [di, dj, c] of vec) { const a = i + di, b = j + dj; if (!libreC(a, b)) continue; if (di && dj && (!libreC(i + di, j) || !libreC(i, j + dj))) continue;
      const k = b * nx + a, ng = g[id] + c; if (ng < g[k]) { g[k] = ng; de[k] = id; sube([ng + h(a, b), a, b]); } }
  }
  // si el destino está ocupado o no se alcanza, se llega al punto alcanzable más cercano (del mismo lado)
  const fin = llego ? tj * nx + ti : mejor;
  if (objLibre && !llego) return [];   // el destino está libre pero cerrado por ahora: esperar
  const pts = []; let k = fin; while (k >= 0) { pts.push([NAV.x0 + (k % nx) * NAV.celda, NAV.z0 + Math.floor(k / nx) * NAV.celda]); k = de[k]; }
  pts.reverse();
  // suavizar: quitar puntos intermedios cuando hay línea libre
  const vis = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(L / (NAV.celda * .5)); for (let s = 1; s < n; s++) { const x = p[0] + (q[0] - p[0]) * s / n, z = p[1] + (q[1] - p[1]) * s / n; const [ci, cj] = celdaDe(x, z); if (!libreC(ci, cj)) return false; } return true; };
  const out = [pts[0]]; let a = 0;
  while (a < pts.length - 1) { let b = pts.length - 1; while (b > a + 1 && !vis(pts[a], pts[b])) b--; out.push(pts[b]); a = b; }
  if (llego && libreEn(bx, bz)) out[out.length - 1] = [bx, bz];
  out[0] = [ax, az];   // se arranca desde donde está (sin dar un paso hacia el centro de la celda)
  return out;
}

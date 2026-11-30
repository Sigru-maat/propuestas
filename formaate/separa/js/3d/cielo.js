/* Cielo procedural de media mañana: domo con gradiente (cenit azul, horizonte con bruma), halo del sol
   y suelo que devuelve luz cálida. No se ve directo (la cámara isométrica mira hacia abajo): sirve para
   iluminar con el ambiente (PMREM) y para dar el color de la bruma de la distancia. Todo en código, sin imágenes. */
import * as THREE from 'three';

export const TONOS = {
  cenit: 0x4c7fc0,        // azul limpio arriba
  medio: 0x98b8d8,        // azul que se aclara hacia el horizonte
  horizonte: 0xd6e0e6,    // franja blanquecina de bruma
  bruma: 0xc3d3e2,        // color de la neblina de la distancia (y del fondo)
  sol: 0xffe5c6,          // sol cálido de media mañana (sin llegar a naranja)
  suelo: 0x9a8f78,        // rebote del terreno (tierra y pasto vistos de lejos)
};

const VERT = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG = `
  uniform vec3 cenit, medio, horizonte, suelo, solColor, solDir; uniform float intensidad, disco;
  varying vec3 vDir;
  void main(){
    vec3 d = normalize(vDir); float h = d.y;
    // gradiente del cielo: horizonte → medio → cenit
    float a = clamp(h, 0., 1.);
    vec3 c = mix(horizonte, medio, smoothstep(0., .28, a));
    c = mix(c, cenit, smoothstep(.22, 1., a));
    // halo del sol (dispersión de Mie) y disco
    float sd = max(dot(d, normalize(solDir)), 0.);
    c += solColor * (pow(sd, 6.) * .22 + pow(sd, 48.) * .55);
    c += solColor * smoothstep(.9990, .9996, sd) * disco;
    // bajo el horizonte: suelo que rebota luz cálida, con bruma cerca del horizonte
    vec3 g = mix(horizonte * .92, suelo, smoothstep(0., -.35, h));
    c = mix(g, c, smoothstep(-.03, .02, h));
    gl_FragColor = vec4(c * intensidad, 1.);
  }`;

/* domo del cielo; dirSol apunta HACIA el sol */
export function domoCielo(dirSol, { intensidad = 1, disco = 6, radio = 50 } = {}) {
  const u = {
    cenit: { value: new THREE.Color(TONOS.cenit) }, medio: { value: new THREE.Color(TONOS.medio) },
    horizonte: { value: new THREE.Color(TONOS.horizonte) }, suelo: { value: new THREE.Color(TONOS.suelo) },
    solColor: { value: new THREE.Color(TONOS.sol) }, solDir: { value: dirSol.clone().normalize() },
    intensidad: { value: intensidad }, disco: { value: disco },
  };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, fog: false });
  const domo = new THREE.Mesh(new THREE.SphereGeometry(radio, 48, 24), m);
  domo.userData.sinAO = true; domo.frustumCulled = false;
  return domo;
}

/* mapa de ambiente prefiltrado (reflejos y luz difusa del cielo) */
export function ambienteCielo(pmrem, dirSol, op = {}) {
  const esc = new THREE.Scene(); esc.add(domoCielo(dirSol, op));
  const rt = pmrem.fromScene(esc, 0, 0.1, 100);
  return rt.texture;
}

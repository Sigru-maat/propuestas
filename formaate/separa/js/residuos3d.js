/* Residuos y punto ecológico de SepaR³a, en 3D.
   Los modelos están en js/res/casa.js (residuos de la casa), js/res/hogar.js (más residuos del hogar) y js/res/oficina.js (oficina y cafetería); cada uno exporta
   MODELOS = { id: (K) => THREE.Group }. Escala real en metros, origen en el centro de la base (el objeto se apoya en y = 0).
   Este archivo los reúne y arma el punto ecológico (lo construye js/res/punto.js).
     IDS                     lista de todos los residuos disponibles
     modelo(id, K)           un residuo nuevo (si no existe, uno genérico)
     punto(K)                { grupo, canecas:{ blanco|negro|verde|especial: { grupo, boca:THREE.Vector3 (mundo, por dónde entra) } },
                               abrir(clave), cerrar(clave), resaltar(clave|null), animar(dt) } */
import * as CASA from './res/casa.js';
import * as OFI from './res/oficina.js';
import * as HOGAR from './res/hogar.js';
import * as PUNTO from './res/punto.js';

export const MODELOS = { ...(CASA.MODELOS || {}), ...(OFI.MODELOS || {}), ...(HOGAR.MODELOS || {}) };
export const IDS = Object.keys(MODELOS);
export function modelo(id, K) {
  const f = MODELOS[id];
  if (f) { const g = f(K); g.userData.residuo = id; return g; }
  const { THREE } = K, g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.08, 2), new THREE.MeshStandardMaterial({ color: 0xb9c0c6, roughness: .7 }));
  m.position.y = .08; m.castShadow = true; g.add(m); g.userData.residuo = id; return g;
}
export const punto = (K, op) => PUNTO.punto(K, op);

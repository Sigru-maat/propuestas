/* Trazado del proyecto (en metros). Lo comparten el mundo 3D, el plano de implantación y las etapas.
   x crece hacia el oriente, z hacia la calle (sur). El lote es medianero: vecinos al oriente, occidente y norte. */
export const LOTE = { x0: -20, x1: 20, z0: -15, z1: 15 };
export const CALLE = {
  andenZ0: 15, andenZ1: 17.4,          // andén de loseta junto al lote
  verdeZ1: 18.6,                       // franja verde con árboles, hasta el sardinel
  calzadaZ0: 18.6, calzadaZ1: 25.6,    // dos carriles
  verde2Z1: 26.8, anden2Z1: 29.2,      // andén del frente
  carriles: [20.35, 23.85],            // carril hacia el occidente (z 20,35) y hacia el oriente (z 23,85)
  x0: -90, x1: 90,
};
export const PORTON = { x0: -15, x1: -9, z: 15 };        // acceso vehicular
export const PEATONAL = { x0: -7.4, x1: -6.2 };
export const SUMIDEROS = [[-21.5, 18.75], [6.5, 18.75]];  // sumideros sobre la cuneta del lado del lote
export const ARBOLES_ANDEN = [[-24, 18], [-3, 18], [4.5, 18], [13, 18], [22, 18]];
export const ARBOL_LOTE = { x: 15.5, z: 10.5, r: 3 };     // árbol que se conserva dentro del lote
/* implantación que deja el arquitecto (zonas reservadas) */
export const ZONAS = [
  { id: 'torre', n: 'Torre', x0: -7, x1: 17, z0: -13.5, z1: 4.5, c: '#d9d2c4' },
  { id: 'acceso', n: 'Acceso de volquetas', x0: -15, x1: -9, z0: -1, z1: 15, c: '#cfcac0', via: true },
  { id: 'lavado', n: 'Lavado de llantas', x0: -15, x1: -9, z0: 11.2, z1: 14.4, c: '#b8c6cf', sobre: 'acceso' },
  { id: 'campamento', n: 'Campamento', x0: -19.7, x1: -10.8, z0: -14.7, z1: -8.4, c: '#e6dccb' },
  { id: 'banos', n: 'Baños', x0: -19.6, x1: -16.2, z0: -7.9, z1: -5.9, c: '#dfe6ef' },
  { id: 'porteria', n: 'Portería', x0: -5.8, x1: -3.6, z0: 12.4, z1: 14.5, c: '#e6dccb' },
  { id: 'materiales', n: 'Acopio de materiales', x0: -8.6, x1: -2.8, z0: 6, z1: 10.8, c: '#ece3cf' },
  { id: 'verde', n: 'Zona verde', circulo: ARBOL_LOTE, c: '#cfe0b8' },
];
/* puntos de almacenamiento que el residente ubica (tamaño en planta, w a lo largo de x sin girar) */
export const PUNTOS = [
  { id: 'petreos', n: 'Pétreos', w: 6, d: 4, color: '#9a8f80', icono: '🧱', cubierto: false },
  { id: 'madera', n: 'Madera', w: 4, d: 3, color: '#b48a5a', icono: '🪵', cubierto: true },
  { id: 'metales', n: 'Metales', w: 4, d: 3, color: '#7b8794', icono: '🔩', cubierto: false },
  { id: 'reciclables', n: 'Papel, cartón y plásticos', w: 4, d: 3, color: '#3f88c5', icono: '♻️', cubierto: true },
  { id: 'ordinarios', n: 'No aprovechables', w: 2, d: 2, color: '#3a3a3a', icono: '🗑️', cubierto: false },
  { id: 'peligrosos', n: 'Peligrosos', w: 2.6, d: 2, color: '#c8302a', icono: '☣️', cubierto: true },
];
/* ubicación recomendada (la que muestra Maat cuando lo hacen juntas) */
export const RECOMENDADO = {
  petreos: { x: -17.5, z: 6.5, rot: Math.PI / 2 },
  madera: { x: -18, z: 1.0, rot: Math.PI / 2 },
  metales: { x: -18, z: -3.4, rot: Math.PI / 2 },
  reciclables: { x: 1, z: 12.3, rot: Math.PI },
  ordinarios: { x: 4.6, z: 12.6, rot: Math.PI },
  peligrosos: { x: 1.2, z: 7.6, rot: 0 },
};
/* franja de descarga frente al lado abierto de un punto (debe quedar libre y alcanzable) */
export function frentePunto(def, u, fondo = 1.4) {
  const r = ((Math.round(u.rot / (Math.PI / 2)) % 4) + 4) % 4, W = def.w, D = def.d;
  const W2 = r % 2 ? D : W, D2 = r % 2 ? W : D;   // tamaño en planta ya girado
  if (r === 0) return { x0: u.x - W2 / 2, x1: u.x + W2 / 2, z0: u.z + D2 / 2, z1: u.z + D2 / 2 + fondo };
  if (r === 1) return { x0: u.x + W2 / 2, x1: u.x + W2 / 2 + fondo, z0: u.z - D2 / 2, z1: u.z + D2 / 2 };
  if (r === 2) return { x0: u.x - W2 / 2, x1: u.x + W2 / 2, z0: u.z - D2 / 2 - fondo, z1: u.z - D2 / 2 };
  return { x0: u.x - W2 / 2 - fondo, x1: u.x - W2 / 2, z0: u.z - D2 / 2, z1: u.z + D2 / 2 };
}
export const ENTRADA = { x: -12, z: 15 };

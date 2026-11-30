/* El logo original de Maat (la flor de marca/maat-flor.png) para los letreros dibujados en lienzo.
   Se carga antes de construir (espera de primer nivel), así los letreros salen ya con el logo. Si no carga, cada
   letrero dibuja su flor de respaldo. */
export const LOGO = await new Promise(res => {
  const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null);
  i.src = new URL('../../../marca/maat-flor.png', import.meta.url).href;
});
/* dibuja el logo centrado en (cx, cy) con ese alto; devuelve false si no hay logo */
export function dibujarLogo(g, cx, cy, alto) {
  if (!LOGO) return false;
  const w = alto * LOGO.naturalWidth / LOGO.naturalHeight; g.drawImage(LOGO, cx - w / 2, cy - alto / 2, w, alto); return true;
}

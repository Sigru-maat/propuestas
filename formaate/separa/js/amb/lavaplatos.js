/* Lavaplatos de acero inoxidable cepillado, de sobreponer, como el de la referencia de Erik (29 nov. 2026):
   ceja plana alrededor, poceta honda de esquinas redondeadas, fondo con desagüe y canastilla, ranuras de rebose,
   y grifo moderno de cuerpo cuadrado con palanca lateral. Lo usan la casa y la cafetería.
     lavaplatos(K, { x, z, top, w, d, prof, ceja, grifo })  → THREE.Group
     x, z: centro del hueco · top: altura del mesón · w, d: hueco · prof: hondo · ceja: ancho del borde · grifo: true/false
   El mesón debe dejar el hueco libre (sin tapas ni muebles dentro de la poceta). */
let MATS = null;
function materiales(THREE) {
  if (MATS) return MATS;
  // cepillado: rayas finas en una sola dirección (en el color y en la rugosidad), como el acero satinado
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const y = Math.random() * 512, v = Math.random() < .5 ? 170 + Math.random() * 40 : 245, a = .06 + Math.random() * .14;
    g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(Math.random() * 512 - 200, y, 120 + Math.random() * 420, .6 + Math.random() * 1.1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  const r = t.clone(); r.colorSpace = THREE.NoColorSpace; r.needsUpdate = true;
  // metal no puro (como los demás metales del juego): la luz de la sala lo aclara y el entorno le da los reflejos
  const acero = (color, rough) => new THREE.MeshStandardMaterial({ color, map: t, roughnessMap: r, roughness: rough, metalness: .72, envMapIntensity: 1, side: THREE.DoubleSide });
  MATS = {
    ceja: acero(0xc8cdd2, .4),        // borde de arriba: más claro, recibe la luz
    pared: acero(0xb6bcc1, .44),       // paredes de la poceta
    fondo: acero(0xa0a6ab, .48),        // fondo: más oscuro (le llega menos luz)
    cromo: new THREE.MeshStandardMaterial({ color: 0xe4e8ec, roughness: .22, metalness: .8, envMapIntensity: 1.2 }),
    oscuro: new THREE.MeshStandardMaterial({ color: 0x24272a, roughness: .5, metalness: .4 }),
  };
  return MATS;
}
/* rectángulo de esquinas redondeadas (para la boca y el fondo de la poceta) */
function rect(THREE, w, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
export function lavaplatos(K, { x = 0, z = 0, top = .92, w = .56, d = .42, prof = .2, ceja = .03, grifo = true } = {}) {
  const { THREE } = K, M = materiales(THREE), G = new THREE.Group(), R = .045, N = 64;
  // ceja: lámina con el hueco, apenas sobre el mesón y con el canto biselado
  const sc = rect(THREE, w + 2 * ceja, d + 2 * ceja, R + ceja * .6); sc.holes.push(rect(THREE, w, d, R));
  const gc = new THREE.ExtrudeGeometry(sc, { depth: .006, bevelEnabled: true, bevelThickness: .003, bevelSize: .004, bevelSegments: 2, curveSegments: 10 });
  gc.rotateX(-Math.PI / 2); const mc = new THREE.Mesh(gc, M.ceja); mc.position.y = top + .001; mc.receiveShadow = true; G.add(mc);
  // paredes: se sigue el contorno redondeado de la boca hacia abajo, con el fondo un poco más chico (paredes casi verticales)
  const boca = rect(THREE, w, d, R).getSpacedPoints(N), base = rect(THREE, w - .02, d - .02, R * .8).getSpacedPoints(N);
  const pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const a = boca[i % N], b = base[i % N]; pos.push(a.x, top, -a.y, b.x, top - prof, -b.y); }
  for (let i = 0; i < N; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gp.setIndex(idx);
  // coordenadas de textura: alrededor y hacia abajo (el cepillado corre horizontal en las paredes)
  const uv = []; for (let i = 0; i <= N; i++) { const u = i / N * 4; uv.push(u, 1, u, 0); } gp.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  gp.computeVertexNormals(); const mp = new THREE.Mesh(gp, M.pared); mp.receiveShadow = true; G.add(mp);
  // fondo con una leve pendiente hacia el desagüe
  const gf = new THREE.ShapeGeometry(rect(THREE, w - .02, d - .02, R * .8), 10); gf.rotateX(-Math.PI / 2);
  { const p = gf.attributes.position, u = gf.attributes.uv; for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i); p.setY(i, Math.hypot(px, pz) * .02); u.setXY(i, px * 3, pz * 3); } gf.computeVertexNormals(); }
  const mf = new THREE.Mesh(gf, M.fondo); mf.position.y = top - prof + .001; mf.receiveShadow = true; G.add(mf);
  // desagüe con canastilla: aro de cromo, plato con ranuras y botón al centro
  const yd = top - prof + .004;
  { const aro = new THREE.Mesh(new THREE.TorusGeometry(.042, .006, 8, 40), M.cromo); aro.rotation.x = -Math.PI / 2; aro.position.y = yd; G.add(aro);
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(.038, .038, .003, 40), M.cromo); pl.position.y = yd; G.add(pl);
    for (let k = 0; k < 3; k++) { const ra = new THREE.Mesh(new THREE.TorusGeometry(.012 + k * .009, .0018, 4, 32), M.oscuro); ra.rotation.x = -Math.PI / 2; ra.position.y = yd + .002; G.add(ra); }
    const bt = new THREE.Mesh(new THREE.CylinderGeometry(.013, .015, .012, 24), M.cromo); bt.position.y = yd + .007; G.add(bt); }
  // dos ranuras de rebose en la pared de atrás
  for (const dx of [-.012, .012]) { const rr = new THREE.Mesh(new THREE.BoxGeometry(.006, .03, .002), M.oscuro); rr.position.set(-w / 2 + .09 + dx, top - .045, -d / 2 + .0035); G.add(rr); }
  // grifo moderno: base, cuerpo cuadrado alto, caño recto hacia la poceta y palanca al lado
  if (grifo) {
    const gz = -d / 2 - ceja - .04, gx = 0;
    const caja = (sx, sy, sz, px, py, pz, m = M.cromo) => { const me = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); me.position.set(px, py, pz); me.castShadow = true; G.add(me); return me; };
    { const bs = new THREE.Mesh(new THREE.CylinderGeometry(.03, .032, .012, 24), M.cromo); bs.position.set(gx, top + .006, gz); G.add(bs); }
    caja(.042, .30, .042, gx, top + .16, gz);
    caja(.042, .036, .23, gx, top + .292, gz + .094);
    caja(.03, .012, .03, gx, top + .268, gz + .2, M.oscuro);           // aireador
    const pal = caja(.016, .016, .085, gx + .036, top + .14, gz + .02); pal.rotation.x = -.35;   // palanca
    caja(.022, .026, .022, gx + .03, top + .14, gz, M.cromo);
  }
  G.position.set(x, 0, z);
  return G;
}

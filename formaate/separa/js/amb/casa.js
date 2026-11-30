/* Piso 2 de SepaR³a: el apartamento de una pareja con su bebé, en Bogotá, visto en corte como la sala de juntas de Sim RCD.
   Blanco, minimalista y sereno: muros blancos, roble claro y pocos objetos con mucho aire. Los colores de Maat solo aparecen como
   acentos (cojines, manta, el cuadro de los 4 pétalos, juguetes, el móvil de la cuna).
   - Cocina blanca lineal con columnas de nevera y horno, mesón de cuarzo, ventana y repisa de roble.
   - Comedor redondo pequeño con silla de comer para el bebé.
   - Sala con sofá bajo, mesa de centro, tapete de lana y lámpara de papel.
   - Rincón del bebé: cuna de roble con móvil, alfombra de juego con juguetes y cesta.
   - Plantas escultóricas (ficus lyrata, monstera, olivo) y un perro dormido en su cama.
   El punto ecológico (4 canecas, sin letrero) lo pone otro módulo contra el muro norte, junto a la cocina.
   Todo es procedimental. Contrato: ver herramientas/frentes.md. */
import { lavaplatos } from './lavaplatos.js';
let THREE, mat, caja, cil, plano, fundir, TX, ANISO = 4, MOVIL = false;

/* ---------- azar propio (el apartamento sale igual siempre) ---------- */
let sem = 2026;
const az = () => { sem = (sem * 16807) % 2147483647; return (sem - 1) / 2147483646; };
const en = (a, b) => a + (b - a) * az();
let Q = 1;                                   // calidad de las texturas (la mitad en el celular)
const MAAT = { verde: 0x5c8f33, plata: 0xc3c9cf, azul: 0x1a9fd9, indigo: 0x3c3f97, rojo: 0xd42a1c };

/* ---------- texturas ---------- */
const TC = {};
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, { m = null, color = true, rep = true } = {}) {
  const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO; if (color) t.colorSpace = THREE.SRGBColorSpace; if (m) t.userData.metros = m; return t;
}
function grano(g, w, h, n, cols, a = .35, r0 = .6, r1 = 1.6) { for (let i = 0; i < n; i++) { g.globalAlpha = a * en(.3, 1); g.fillStyle = cols[(az() * cols.length) | 0]; const r = en(r0, r1); g.fillRect(az() * w, az() * h, r, r); } g.globalAlpha = 1; }
function nube(g, w, h, n, rgb, r0, r1, a) { for (let i = 0; i < n; i++) { const x = az() * w, y = az() * h, r = en(r0, r1), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }
/* estuco de los muros: casi liso, con la irregularidad mínima de la pintura (el color lo pone el material) */
function texMuro() {
  if (TC.muro) return TC.muro;
  const N = 512 * Q, [c, g] = lienzo(N, N); g.fillStyle = '#f3f0ea'; g.fillRect(0, 0, N, N);
  nube(g, N, N, 26, '214,206,192', 30 * Q, 120 * Q, .16); grano(g, N, N, 20000 * Q, ['#e4dfd6', '#ffffff', '#d9d3c8'], .3, .6, 1.4);
  return TC.muro = tex(c, { m: 2.5 });
}
/* piso de roble natural en tablas de 20 cm (4,8 m antes de repetirse), como el de la sala de juntas de Sim RCD:
   color, relieve (juntas), brillo y tono propios en cada tabla */
function texPiso() {
  if (TC.piso) return TC.piso;
  const N = 2048 * Q, filas = 24, fh = N / filas;
  const [c, g] = lienzo(N, N), [cb, b] = lienzo(N, N), [cr, r] = lienzo(N, N);
  g.fillStyle = '#ab9478'; g.fillRect(0, 0, N, N); b.fillStyle = '#c8c8c8'; b.fillRect(0, 0, N, N); r.fillStyle = '#8c8c8c'; r.fillRect(0, 0, N, N);
  for (let f = 0; f < filas; f++) {
    const y = f * fh, cortes = []; let x = az() * N * .5; const x0 = x;
    while (x < x0 + N - N * .18) { cortes.push(x); x += en(.2, .42) * N; } cortes.push(x0 + N);
    for (let i = 0; i < cortes.length - 1; i++) {
      const a = cortes[i], L = cortes[i + 1] - a, tono = en(-1, 1), cal = en(-1, 1), gris = az() < .18 ? en(.3, .6) : 0;
      let R = 212 + tono * 14 + cal * 5, G = 190 + tono * 12 + cal * 2, B = 160 + tono * 10 - cal * 4;
      const l = (R + G + B) / 3; R += (l - R) * gris; G += (l - G) * gris; B += (l - B) * gris;
      const rug = 118 + en(-26, 30) | 0;
      for (const dx of [0, -N]) {
        const X = a + dx; if (X > N || X + L < 0) continue;
        g.save(); g.beginPath(); g.rect(X, y, L, fh); g.clip();
        const gr = g.createLinearGradient(X, 0, X + L, 0); gr.addColorStop(0, `rgb(${R - 7 | 0},${G - 6 | 0},${B - 5 | 0})`); gr.addColorStop(en(.3, .7), `rgb(${R + 5 | 0},${G + 4 | 0},${B + 3 | 0})`); gr.addColorStop(1, `rgb(${R - 9 | 0},${G - 7 | 0},${B - 6 | 0})`);
        g.fillStyle = gr; g.fillRect(X, y, L, fh);
        const cat = az() < .3, cx = X + en(.2, .8) * L;
        for (let k = 0; k < 30; k++) { const yy = y + az() * fh, amp = en(.4, 2.6) * Q, fr = en(.003, .016), ph = az() * 6; g.strokeStyle = az() < .6 ? `rgba(104,72,44,${en(.05, .17)})` : `rgba(232,206,166,${en(.04, .12)})`; g.lineWidth = en(.4, 1.5) * Q;
          g.beginPath(); for (let s = 0; s <= L; s += 8) { let v = yy + Math.sin(s * fr + ph) * amp; if (cat) { const d = (X + s - cx) / (L * .35); v += Math.max(0, 1 - d * d) * (yy - y - fh / 2) * .5; } g.lineTo(X + s, v); } g.stroke(); }
        g.fillStyle = 'rgba(70,46,26,.16)'; for (let k = 0; k < L * .9; k++) g.fillRect(X + az() * L, y + az() * fh, en(2, 7) * Q, .7);
        if (az() < .3) { const kx = X + en(.15, .85) * L, ky = y + en(.25, .75) * fh, kr = en(2.5, 5.5) * Q; const kg = g.createRadialGradient(kx, ky, 0, kx, ky, kr * 2.4); kg.addColorStop(0, 'rgba(76,48,26,.7)'); kg.addColorStop(.4, 'rgba(106,72,42,.3)'); kg.addColorStop(1, 'rgba(106,72,42,0)'); g.fillStyle = kg; g.beginPath(); g.ellipse(kx, ky, kr * 2.4, kr * 1.2, 0, 0, 7); g.fill(); }
        const dg = g.createRadialGradient(X + L * en(.2, .8), y + fh / 2, 0, X + L * .5, y + fh / 2, L * .6); dg.addColorStop(0, `rgba(255,240,215,${en(0, .07)})`); dg.addColorStop(1, 'rgba(255,240,215,0)'); g.fillStyle = dg; g.fillRect(X, y, L, fh);
        g.restore();
        r.fillStyle = `rgb(${rug},${rug},${rug})`; r.fillRect(X, y, L, fh);
        b.fillStyle = `rgb(${192 + en(-8, 8) | 0},${192},${192})`; b.fillRect(X + 1, y + 1, L - 2, fh - 2);
        for (const [ctx, col, w] of [[g, 'rgba(58,38,22,.55)', 1.6], [b, '#3a3a3a', 2], [r, '#e6e6e6', 2]]) { ctx.fillStyle = col; ctx.fillRect(X - w / 2, y, w * Q, fh); }
      }
    }
    for (const [ctx, col] of [[g, 'rgba(52,34,20,.6)'], [b, '#2e2e2e'], [r, '#eaeaea']]) { ctx.fillStyle = col; ctx.fillRect(0, y - 1, N, 2 * Q + .5); }
    g.fillStyle = 'rgba(255,240,220,.12)'; g.fillRect(0, y + 1.5 * Q, N, 1.2 * Q);
  }
  grano(g, N, N, 90000 * Q, ['#6e4c30', '#dcc2a0', '#94704e'], .14, .5, 1.3);
  return TC.piso = { map: tex(c, { m: 4.8 }), bump: tex(cb, { m: 4.8, color: false }), rough: tex(cr, { m: 4.8, color: false }) };
}
/* el piso no se repite: cada hilada toma una hilada al azar de la textura y la corre a lo largo (como en Sim RCD) */
function pisoSinRepetir(m) {
  const fn = `vec2 uvPiso(vec2 uv){ float f = floor(uv.y * 24.); float a = fract(sin(f * 91.345 + 7.13) * 47453.21), b = fract(sin(f * 37.17 + 1.7) * 24634.63);
      return vec2(uv.x + a * 3., (floor(b * 24.) + fract(uv.y * 24.)) / 24.); }
    vec4 texP(sampler2D t, vec2 uv){ return textureGrad(t, uvPiso(uv), dFdx(uv), dFdy(uv)); }
    float tonoHilada(vec2 uv){ float f = floor(uv.y * 24.); return .95 + .1 * fract(sin(f * 12.9898 + 4.1) * 43758.5453); }`;
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + fn)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texP(map, vMapUv);
        float mac = 1. + .055 * sin(vMapUv.x * 1.3 + vMapUv.y * .7) * sin(vMapUv.y * 1.9 - vMapUv.x * .5) + .03 * sin(vMapUv.x * 3.1 - vMapUv.y * 2.3);
        sampledDiffuseColor.rgb *= tonoHilada(vMapUv) * mac; diffuseColor *= sampledDiffuseColor;
      #endif`)
      .replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment.replace('texture2D( roughnessMap, vRoughnessMapUv )', 'texP( roughnessMap, vRoughnessMapUv )'))
      .replace('#include <bumpmap_pars_fragment>', THREE.ShaderChunk.bumpmap_pars_fragment.replaceAll('texture2D( bumpMap, vBumpMapUv', 'texP( bumpMap, vBumpMapUv'));
  };
  m.customProgramCacheKey = () => 'casaPisoSinRepetir';
}
/* concreto de la losa (el corte del edificio) */
function texLosa() {
  if (TC.losa) return TC.losa;
  const N = 256, [c, g] = lienzo(N, N); g.fillStyle = '#9d9a94'; g.fillRect(0, 0, N, N);
  nube(g, N, N, 14, '120,116,108', 10, 50, .25); grano(g, N, N, 9000, ['#86837d', '#b5b2ab', '#6f6c66'], .4, .6, 1.8);
  return TC.losa = tex(c, { m: 1.5 });
}
/* cuarzo del mesón: blanco cálido con motas grises y negras */
function texMeson() {
  if (TC.meson) return TC.meson;
  const N = 512 * Q, [c, g] = lienzo(N, N); g.fillStyle = '#f1efea'; g.fillRect(0, 0, N, N);
  nube(g, N, N, 30, '214,210,202', 20 * Q, 90 * Q, .2);
  grano(g, N, N, 26000 * Q, ['#b8b2a8', '#8c877f', '#f7f4ee', '#cfc9bf'], .6, .8, 2.2);
  grano(g, N, N, 500 * Q, ['#8a8680', '#a09b94'], .5, .8, 2);
  return TC.meson = tex(c, { m: .9 });
}
/* chapa de roble claro con barniz mate (muebles, mesa, listones) */
function texRoble() {
  if (TC.roble) return TC.roble;
  const N = 1024 * Q, [c, g] = lienzo(N, N);
  for (let i = 0; i < 8; i++) { const y = i * N / 8, gr = g.createLinearGradient(0, y, 0, y + N / 8), t = en(-10, 10);
    gr.addColorStop(0, `rgb(${196 + t | 0},${160 + t | 0},${118 + t | 0})`); gr.addColorStop(.5, `rgb(${210 + t | 0},${174 + t | 0},${130 + t | 0})`); gr.addColorStop(1, `rgb(${194 + t | 0},${158 + t | 0},${116 + t | 0})`); g.fillStyle = gr; g.fillRect(0, y, N, N / 8); }
  for (let k = 0; k < 300; k++) { const y = az() * N, amp = en(1, 9) * Q, fr = en(.003, .012), ph = az() * 6, cat = az() < .12;
    g.strokeStyle = az() < .6 ? `rgba(128,90,52,${en(.06, .2)})` : `rgba(240,214,174,${en(.05, .14)})`; g.lineWidth = en(.5, 2) * Q;
    g.beginPath(); for (let s = 0; s <= N; s += 6) { let yy = y + Math.sin(s * fr + ph) * amp; if (cat) { const d = (s - N / 2) / (N / 2); yy += -Math.max(0, 1 - d * d) * 36 * Q; } g.lineTo(s, yy); } g.stroke(); }
  g.fillStyle = 'rgba(96,64,36,.12)'; for (let k = 0; k < 9000 * Q; k++) g.fillRect(az() * N, az() * N, en(2, 6) * Q, .8);
  grano(g, N, N, 26000 * Q, ['#8a6440', '#e8cfa6', '#a07a50'], .16, .5, 1.3);
  return TC.roble = tex(c, { m: 1.4 });
}
/* tejido de sofá, cojines y butaca (gris claro: el color lo pone el material) */
function texTela() {
  if (TC.tela) return TC.tela;
  const N = 128, [c, g] = lienzo(N, N); g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < N; i += 2) { g.fillStyle = i % 4 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.14)'; g.fillRect(i, 0, 1, N); g.fillStyle = i % 4 ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.12)'; g.fillRect(0, i, N, 1); }
  grano(g, N, N, 2600, ['#ffffff', '#888888'], .35, .6, 1.2);
  return TC.tela = tex(c, { m: .12 });
}
function texFibra() {
  if (TC.fibra) return TC.fibra;
  const N = 256, [c, g] = lienzo(N, N); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); grano(g, N, N, 26000, ['#ffffff', '#000000', '#a0a0a0', '#505050'], .45, .6, 1.5);
  return TC.fibra = tex(c, { m: .25, color: false });
}
/* luz de la tarde que entra por la ventana de la sala y cae en el piso (con la sombra del marco) */
function texLuzVentana() {
  if (TC.luzV) return TC.luzV;
  const W = 256, H = 256, [c, g] = lienzo(W, H);
  g.filter = 'blur(7px)'; g.fillStyle = 'rgba(255,214,160,1)'; g.fillRect(18, 18, W - 36, H - 36);
  g.fillStyle = 'rgba(0,0,0,1)'; g.globalCompositeOperation = 'destination-out'; g.fillRect(W / 2 - 5, 0, 10, H); g.fillRect(0, H * .5 - 4, W, 8);
  g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  return TC.luzV = tex(c, { rep: false });
}
function texVapor() {
  if (TC.vapor) return TC.vapor;
  const [c, g] = lienzo(64, 64), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return TC.vapor = tex(c, { rep: false });
}
function texHalo() {
  if (TC.halo) return TC.halo;
  const [c, g] = lienzo(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,150,.9)'); gr.addColorStop(.3, 'rgba(255,190,120,.35)'); gr.addColorStop(1, 'rgba(255,180,110,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return TC.halo = tex(c, { rep: false });
}
function texSombra() {
  if (TC.sombra) return TC.sombra;
  const [c, g] = lienzo(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.35, 'rgba(0,0,0,.7)'); gr.addColorStop(.7, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return TC.sombra = tex(c, { rep: false });
}
function texDegradado() {
  if (TC.deg) return TC.deg;
  const [c, g] = lienzo(4, 128), gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.25, 'rgba(0,0,0,.45)'); gr.addColorStop(.6, 'rgba(0,0,0,.1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128); return TC.deg = tex(c, { rep: false });
}
function texReflejo() {
  if (TC.reflejo) return TC.reflejo;
  const N = 256, [c, g] = lienzo(N, N); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(0, 0, N, N);
  for (const [x, w, a] of [[40, 50, .55], [110, 16, .4], [170, 70, .3], [250, 22, .45]]) { g.save(); g.translate(x, 0); g.transform(1, 0, -.6, 1, 0, 0); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, N * 1.2); g.restore(); }
  return TC.reflejo = tex(c, { rep: false, color: false });
}
/* hoja de planta: degradado de la base a la punta, nervio central y nervaduras (el tono lo pone cada instancia) */
function texHojaPlanta(tipo) {
  const k = 'hojaP' + tipo; if (TC[k]) return TC[k];
  const W = 128, H = 256, [c, g] = lienzo(W, H);
  const gr = g.createLinearGradient(0, H, 0, 0); gr.addColorStop(0, '#9aa890'); gr.addColorStop(.5, '#e2ecd8'); gr.addColorStop(1, '#f4faea'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (tipo === 'chica') {
    for (let y = 0; y < H; y += en(6, 14)) { g.fillStyle = `rgba(30,50,20,${en(.15, .35)})`; g.beginPath(); g.ellipse(W / 2, y, W * .4, en(1.5, 3.5), 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(250,236,120,.95)'; g.fillRect(0, 0, W * .12, H); g.fillRect(W * .88, 0, W * .12, H);
  } else {
    g.strokeStyle = 'rgba(250,255,230,.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 0); g.stroke();
    g.strokeStyle = 'rgba(250,255,230,.35)'; g.lineWidth = 1.3; for (let y = H * .9; y > 10; y -= 16) for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(W / 2, y); g.quadraticCurveTo(W / 2 + sx * W * .2, y - 8, W / 2 + sx * W * .48, y - 26); g.stroke(); }
  }
  grano(g, W, H, 1400, ['#ffffff', '#6a7a5a'], .2, .6, 1.4);
  return TC[k] = tex(c, { rep: false });
}
function torno(perfil, m, seg = 24) { const g = new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), seg); const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; return me; }
function en3(me, x, y, z, rx = 0, ry = 0, rz = 0) { me.position.set(x, y, z); me.rotation.set(rx, ry, rz); return me; }
function esfera(r, m, x, y, z, sx = 1, sy = 1, sz = 1, seg = 16) { const me = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * .7 | 0)), m); me.position.set(x, y, z); me.scale.set(sx, sy, sz); me.castShadow = me.receiveShadow = true; return me; }
/* grupo armado en coordenadas locales y puesto en el mundo (rot alrededor de y) */
function pieza(padre, x, z, r = 0, y = 0) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = r; padre.add(g); return g; }
/* planta en matera: hojas instanciadas en un grupo propio (se mecen apenas) */
function hojaGeo(L, w, curva) {
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(w, L * .2, w * .9, L * .75, 0, L); sh.bezierCurveTo(-w * .9, L * .75, -w, L * .2, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 6), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) / L; uv.setXY(i, x / (2 * w) + .5, y); p.setZ(i, -curva * y * y * L + Math.abs(x) * .35); }
  g.computeVertexNormals(); return g;
}
/* haces de sol por los paños de una ventana: prismas del vidrio al piso, con brillo aditivo que se apaga al llegar al piso
   (como en la sala de juntas de Sim RCD), y polvo en suspensión. paños: [x, y0, y1, z0, z1] */
function hacesDeSol(s, dir, panos) {
  const pos = [], k = [], lat = [];
  for (const [x, y0, y1, z0, z1] of panos) {
    const A = [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]];
    const B = A.map(([X, Y, Z]) => { const t = (Y - .01) / -dir.y; return [X + dir.x * t, .01, Z + dir.z * t]; });
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const [p, kk, l] of [[A[i], 0, 0], [A[j], 0, 1], [B[j], 1, 1], [A[i], 0, 0], [B[j], 1, 1], [B[i], 1, 0]]) { pos.push(...p); k.push(kk); lat.push(l); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 1)); g.setAttribute('lat', new THREE.Float32BufferAttribute(lat, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(0xffd8a4) }, fuerza: { value: MOVIL ? .08 : .1 }, t: { value: 0 } },
    vertexShader: 'attribute float k; attribute float lat; varying float vK; varying float vL; varying vec3 vP; void main(){ vK=k; vL=lat; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 color; uniform float fuerza; uniform float t; varying float vK; varying float vL; varying vec3 vP;
      void main(){ float q = clamp(1. - vK, 0., 1.); float borde = pow(sin(3.14159 * clamp(vL, 0., 1.)), 1.6);
        float a = fuerza * 1.25 * borde * pow(q, 1.25) * (.9 + .1 * sin(vP.y * 3. + vP.z * 2. + t * .4)) * smoothstep(0., .06, vK + .02);
        gl_FragColor = vec4(color * 1.6, clamp(a, 0., 1.)); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const me = new THREE.Mesh(g, m); me.userData.sinAO = true; me.renderOrder = 2; s.add(me);
  let polvo = null;
  if (!MOVIL) {
    const n = 260, pp = new Float32Array(n * 3), base = [];
    for (let i = 0; i < n; i++) { const [x, y0, y1, z0, z1] = panos[(az() * panos.length) | 0], y = en(y0, y1), t = en(.1, .9) * y / -dir.y; base.push([x + dir.x * t, y + dir.y * t, en(z0, z1) + dir.z * t, az() * 6]); }
    const [cv, cg] = lienzo(32, 32), gr = cg.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,240,210,1)'); gr.addColorStop(1, 'rgba(255,240,210,0)'); cg.fillStyle = gr; cg.fillRect(0, 0, 32, 32);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    polvo = new THREE.Points(pg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 1.6, sizeAttenuation: false, transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending }));
    polvo.userData.base = base; polvo.frustumCulled = false; s.add(polvo);
  }
  return { me, polvo };
}
/* sombras de contacto: manchas suaves bajo cada mueble */
function manchas(s, lista, opacidad) {
  const m = new THREE.MeshBasicMaterial({ map: texSombra(), color: 0x000000, transparent: true, opacity: opacidad, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, lista.length), d = new THREE.Object3D();
  lista.forEach(([x, z, sx, sz, y = .003, r = 0], i) => { d.position.set(x, y, z); d.rotation.set(0, r, 0); d.scale.set(sx, 1, sz); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  im.userData.sinAO = true; im.renderOrder = 1; s.add(im); return im;
}
/* oclusión en los encuentros: franjas con degradado (el lado oscuro va contra el muro) */
function franja(s, w, h, x, y, z, rot, opacidad, textura = texDegradado(), color = 0x000000, aditiva = false) {
  const g = new THREE.PlaneGeometry(w, h); rot(g);
  const me = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: textura, color, transparent: true, opacity: opacidad, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: aditiva ? THREE.AdditiveBlending : THREE.NormalBlending }));
  me.position.set(x, y, z); me.userData.sinAO = true; me.renderOrder = 1; s.add(me); return me;
}
function halo(s, x, y, z, tam, op = .4) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHalo(), transparent: true, depthWrite: false, opacity: op, blending: THREE.AdditiveBlending })); sp.position.set(x, y, z); sp.scale.setScalar(tam); sp.userData.sinAO = true; s.add(sp); return sp; }
/* cuadro abstracto de los 4 pétalos de Maat sobre lienzo crudo */
function texPetalos() {
  if (TC.petalos) return TC.petalos;
  const W = 768, H = 540, [c, g] = lienzo(W, H); g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, W, H);
  nube(g, W, H, 20, '226,220,208', 30, 120, .25); grano(g, W, H, 30000, ['#e6e0d4', '#fbf9f4'], .3, .6, 1.4);
  const cx = W * .5, cy = H * .5, cols = ['#5c8f33', '#1a9fd9', '#3c3f97', '#c3c9cf'];
  cols.forEach((col, k) => { g.save(); g.translate(cx, cy); g.rotate(k * Math.PI / 2 + Math.PI / 4); g.globalAlpha = .92; g.fillStyle = col;
    g.beginPath(); g.moveTo(0, -12); g.bezierCurveTo(70, -60, 62, -170, 0, -200); g.bezierCurveTo(-62, -170, -70, -60, 0, -12); g.fill(); g.restore(); });
  g.globalAlpha = 1; g.fillStyle = '#d42a1c'; g.beginPath(); g.arc(cx, cy, 13, 0, 7); g.fill();
  g.strokeStyle = 'rgba(40,40,40,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(W * .1, H * .9); g.lineTo(W * .32, H * .9); g.stroke();
  return TC.petalos = tex(c, { rep: false });
}
/* lámina de la luna y las estrellas sobre la cuna (trazo fino) */
function texLuna() {
  if (TC.luna) return TC.luna;
  const W = 384, H = 480, [c, g] = lienzo(W, H); g.fillStyle = '#f6f3ec'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#3c3f97'; g.beginPath(); g.arc(W * .5, H * .44, 90, 0, 7); g.fill(); g.fillStyle = '#f6f3ec'; g.beginPath(); g.arc(W * .5 + 42, H * .44 - 28, 84, 0, 7); g.fill();
  g.fillStyle = '#1a9fd9'; for (const [x, y, r] of [[.25, .2, 7], [.78, .66, 5], [.7, .22, 4], [.3, .72, 4]]) { g.save(); g.translate(W * x, H * y); for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, 0); g.lineTo(r * .5, -r * .5); g.lineTo(0, -r * 2.6); g.lineTo(-r * .5, -r * .5); g.fill(); } g.restore(); }
  return TC.luna = tex(c, { rep: false });
}
/* tapete de lana crudo de la sala: tejido fino con un borde tono sobre tono */
function texAlfombra() {
  if (TC.alfombra) return TC.alfombra;
  const W = 1024 * Q, H = 1024 * Q, [c, g] = lienzo(W, H); g.fillStyle = '#ece6da'; g.fillRect(0, 0, W, H);
  nube(g, W, H, 40, '220,212,198', W * .04, W * .14, .18);
  g.strokeStyle = 'rgba(120,108,90,.07)'; g.lineWidth = 1; for (let y = 0; y < H; y += 3 * Q) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  grano(g, W, H, 180000 * Q, ['#ddd5c6', '#f7f2e8', '#cfc6b5'], .45, .6, 1.8);
  const b = W * .05; g.strokeStyle = 'rgba(150,136,112,.35)'; g.lineWidth = 10 * Q; g.strokeRect(b, b, W - 2 * b, H - 2 * b);
  g.lineWidth = 3 * Q; g.strokeRect(b * 1.6, b * 1.6, W - 3.2 * b, H - 3.2 * b);
  return TC.alfombra = tex(c, { rep: false });
}
/* fieltro de la alfombra de juego: anillos suaves con un camino de colores Maat */
function texAlfombraJuego() {
  if (TC.juego) return TC.juego;
  const N = 512, [c, g] = lienzo(N, N); g.fillStyle = '#ebe8e2'; g.fillRect(0, 0, N, N);
  for (const [r, col] of [[240, '#e2ded6'], [200, '#ebe8e2'], [160, '#e2ded6'], [120, '#ebe8e2']]) { g.fillStyle = col; g.beginPath(); g.arc(N / 2, N / 2, r, 0, 7); g.fill(); }
  ['#5c8f33', '#1a9fd9', '#3c3f97', '#c3c9cf'].forEach((col, k) => { g.strokeStyle = col; g.globalAlpha = .55; g.lineWidth = 10; g.beginPath(); g.arc(N / 2, N / 2, 220, k * Math.PI / 2 + .2, k * Math.PI / 2 + 1.3); g.stroke(); });
  g.globalAlpha = 1; grano(g, N, N, 40000, ['#d6d2ca', '#f6f4ef'], .4, .6, 1.5);
  return TC.juego = tex(c, { rep: false });
}
/* porcelanato del baño: piezas de 60 cm gris muy claro con junta fina */
function texPorcelanato() {
  if (TC.porc) return TC.porc;
  const N = 512, [c, g] = lienzo(N, N); g.fillStyle = '#e9e8e4'; g.fillRect(0, 0, N, N);
  nube(g, N, N, 24, '214,212,206', 30, 120, .25); grano(g, N, N, 30000, ['#dcdad5', '#f6f5f2', '#cfccc6'], .3, .6, 1.4);
  g.fillStyle = '#bdb9b1'; for (let i = 0; i <= 2; i++) { g.fillRect(i * N / 2 - 1.5, 0, 3, N); g.fillRect(0, i * N / 2 - 1.5, N, 3); }
  return TC.porc = tex(c, { m: 1.2 });
}
/* azulejo blanco de 10 cm de la ducha */
function texAzulejoBano() {
  if (TC.azb) return TC.azb;
  const N = 256, [c, g] = lienzo(N, N); g.fillStyle = '#d6d4cf'; g.fillRect(0, 0, N, N);
  const p = N / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const t = en(-5, 5); g.fillStyle = `rgb(${247 + t | 0},${246 + t | 0},${242 + t | 0})`; g.fillRect(i * p + 2, j * p + 2, p - 4, p - 4); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(i * p + 2, j * p + 2, p - 4, 3); }
  return TC.azb = tex(c, { m: .4 });
}
/* mimbre de la cesta */
function texMimbre() {
  if (TC.mimbre) return TC.mimbre;
  const N = 128, [c, g] = lienzo(N, N); g.fillStyle = '#c8a878'; g.fillRect(0, 0, N, N);
  for (let y = 0; y < N; y += 8) for (let x = 0; x < N; x += 16) { const o = (y / 8) % 2 * 8; g.fillStyle = 'rgba(120,88,50,.35)'; g.fillRect(x + o, y, 2, 8); g.fillStyle = 'rgba(255,240,210,.25)'; g.fillRect(x + o + 3, y + 1, 10, 3); }
  return TC.mimbre = tex(c, { m: .12 });
}

/* ---------- materiales ---------- */
const M = {};
function materiales() {
  const P = texPiso();
  M.piso = MOVIL ? mat({ map: P.map, bumpMap: P.bump, bumpScale: 1, roughnessMap: P.rough, roughness: 1 })
    : new THREE.MeshPhysicalMaterial({ map: P.map, bumpMap: P.bump, bumpScale: 1, roughnessMap: P.rough, roughness: 1.1, clearcoat: .22, clearcoatRoughness: .35, envMapIntensity: .8 });
  pisoSinRepetir(M.piso);
  M.muro = mat({ map: texMuro(), color: 0xfdfbf6, roughness: .94 });
  M.remate = mat({ color: 0x57514b, roughness: .62 });
  M.losa = mat({ map: texLosa(), roughness: .95 });
  M.blanco = mat({ color: 0xf6f5f1, roughness: .34 });
  M.blancoMate = mat({ color: 0xf2f0ea, roughness: .7 });
  M.junta = mat({ color: 0xcdc9c0, roughness: .8 });
  M.meson = mat({ map: texMeson(), roughness: .18 });
  M.roble = mat({ map: texRoble(), color: 0xf6e6d0, roughness: .55 });
  M.negro = mat({ color: 0x141517, roughness: .12 });
  M.plata = mat({ color: MAAT.plata, roughness: .28, metalness: .85 });
  M.inox = mat({ color: 0xc8ccd0, roughness: .3, metalness: .85 });
  M.lino = mat({ map: texTela(), color: 0xefebe2, roughness: .95 });
  M.linoOsc = mat({ map: texTela(), color: 0xddd6c9, roughness: .95 });
  for (const k of ['verde', 'plata', 'azul', 'indigo']) M['tela_' + k] = mat({ map: texTela(), color: MAAT[k], roughness: .95 });
  for (const k of ['verde', 'azul', 'indigo', 'rojo']) M[k] = mat({ color: MAAT[k], roughness: .45 });
  M.ceramica = mat({ color: 0xf3f0ea, roughness: .3 });
  M.concreto = mat({ color: 0xd9d6cf, roughness: .92 });
  M.tierra = mat({ color: 0x3b2a1e, roughness: 1 });
  M.tallo = mat({ color: 0x5c6b34, roughness: .8 });
  M.tronco = mat({ color: 0x7a6c5c, roughness: .95 });
  M.mimbre = mat({ map: texMimbre(), roughness: .9 });
  M.cortina = mat({ map: texTela(), color: 0xfaf8f3, roughness: 1, side: THREE.DoubleSide });
  M.vidrio = new THREE.MeshPhysicalMaterial({ color: 0xe4eef2, map: texReflejo(), roughness: .04, metalness: 0, transparent: true, opacity: .16, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide });
  M.foco = new THREE.MeshStandardMaterial({ color: 0xfff3dc, emissive: 0xffc27a, emissiveIntensity: 2.2, roughness: .4 });
  M.papel = new THREE.MeshStandardMaterial({ color: 0xfbf6ec, emissive: 0xffcf96, emissiveIntensity: .75, roughness: .95, side: THREE.DoubleSide });
  M.opalo = new THREE.MeshStandardMaterial({ color: 0xfbf8f2, emissive: 0xffd6a0, emissiveIntensity: .7, roughness: .25 });
}

/* ---------- piezas ---------- */
/* silla de comedor de roble con asiento de cuerda (frente hacia +z local) */
function silla(p, x, z, r) {
  const s = pieza(p, x, z, r);
  s.add(caja(.44, .035, .42, M.roble, 0, .45, .01, { r: .01 }));
  s.add(caja(.38, .02, .36, M.linoOsc, 0, .475, .02, { r: .008 }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) s.add(cil(.017, .014, sz < 0 ? .8 : .44, M.roble, sx * .19, sz < 0 ? .4 : .22, sz * .18, 8));
  const resp = new THREE.Mesh(new THREE.TorusGeometry(.2, .018, 8, 24, Math.PI), M.roble); en3(resp, 0, .78, -.18, 0, 0, 0); resp.scale.set(1, .35, 1); resp.castShadow = true; s.add(resp);
}
/* silla de comer del bebé, de roble con bandeja */
function trona(p, x, z, r) {
  const s = pieza(p, x, z, r);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const pt = cil(.016, .016, .9, M.roble, sx * .19, .45, sz * .17, 8); pt.rotation.set(-sz * .1, 0, sx * .1); s.add(pt); }
  s.add(caja(.32, .03, .3, M.roble, 0, .6, 0, { r: .008 })); s.add(caja(.3, .28, .025, M.roble, 0, .76, -.14, { r: .008 }));
  s.add(caja(.36, .025, .2, M.blanco, 0, .78, .18, { r: .01 }));
  s.add(caja(.26, .05, .24, M.tela_plata, 0, .64, 0, { r: .02 }));
}
/* lámpara de papel (tipo Akari): globo de papel con nervios, cable y bombillo */
function lampPapel(p, s, x, y, z, H) {
  p.add(cil(.004, .004, H - .05 - (y + .3), M.negro, x, (H - .05 + y + .3) / 2, z, 6));
  const g = torno(Array.from({ length: 17 }, (_, i) => { const t = i / 16, a = t * Math.PI; return [Math.max(.03, Math.sin(a) * .26), t * .5]; }), M.papel, 32);
  en3(g, x, y - .2, z); g.castShadow = false; s.add(g);
  for (let k = 1; k < 8; k++) { const t = k / 8, r = Math.sin(t * Math.PI) * .262; const a = new THREE.Mesh(new THREE.TorusGeometry(r, .0025, 4, 32), mat({ color: 0xd8cbb2, roughness: .9 })); en3(a, x, y - .2 + t * .5, z, Math.PI / 2); s.add(a); }
}
/* planta escultórica: hojas instanciadas en un grupo propio que se mece apenas */
const PLANTAS = [];
function planta(g, est, x, z, tipo, y0 = 0) {
  const hojaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: texHojaPlanta('ancha'), roughness: .5, side: THREE.DoubleSide, emissive: 0x16240c, emissiveIntensity: .5 });
  const grp = new THREE.Group(); grp.position.set(x, y0, z); g.add(grp);
  const d = new THREE.Object3D(), col = new THREE.Color(), lista = [];
  const pot = (perfil, m, rT, yT) => { est.add(en3(torno(perfil, m, 32), x, y0, z)); est.add(en3(new THREE.Mesh(new THREE.CircleGeometry(rT, 24), M.tierra), x, y0 + yT, z, -Math.PI / 2)); };
  let geo, tono;
  if (tipo === 'monstera') {
    pot([[0, 0], [.24, 0], [.27, .04], [.28, .4], [.26, .4], [.25, .05], [0, .05]], M.concreto, .255, .37);
    const n = MOVIL ? 10 : 16;
    for (let i = 0; i < n; i++) { const a = i * 2.4, h = en(.8, 1.5), rr = en(.14, .38), tx = Math.sin(a) * rr, tz = Math.cos(a) * rr;
      const tallo = cil(.008, .012, h - .35, M.tallo, x + tx / 2, y0 + .35 + (h - .35) / 2, z + tz / 2, 5); tallo.rotation.set(Math.cos(a) * rr / h * 1.6, 0, -Math.sin(a) * rr / h * 1.6); est.add(tallo);
      lista.push({ p: [tx, h, tz], rx: en(.9, 1.4), ry: a, s: en(.9, 1.25) }); }
    geo = hojaGeo(.42, .27, .25); tono = [0x3f6b2c, 0x2e5a22, 0x4d7d34];
  } else if (tipo === 'lyrata') {   // ficus lyrata: tallo alto con hojas grandes de violín
    pot([[0, 0], [.17, 0], [.2, .45], [.185, .45], [.16, .04], [0, .04]], M.blancoMate, .185, .42);
    est.add(cil(.022, .03, 1.6, M.tronco, x, y0 + 1.15, z, 8));
    est.add(en3(cil(.012, .018, .55, M.tronco, 0, 0, 0, 6), x + .12, y0 + 1.55, z, 0, 0, -.5));
    for (let i = 0; i < 26; i++) { const t = i / 26, a = i * 2.3, h = 1.0 + t * 1.15, rr = .06 + Math.sin(t * Math.PI) * .2 + (i % 3 === 0 ? .08 : 0);
      lista.push({ p: [Math.sin(a) * rr + (h > 1.5 ? .08 : 0), h, Math.cos(a) * rr], rx: en(.6, 1.2), ry: a, s: en(.85, 1.15) }); }
    geo = hojaGeo(.3, .2, .08); tono = [0x2f5a24, 0x3a6a2a, 0x2a4f20];
  } else if (tipo === 'olivo') {   // olivo en matera: tronco torcido y copa de hojas finas plateadas
    pot([[0, 0], [.27, 0], [.28, .45], [.26, .45], [.25, .05], [0, .05]], M.concreto, .26, .42);
    const ramas = [[0, .45, 0, .06, .8, .1], [.08, 1.05, .05, .035, .45, -.5], [-.05, 1.1, -.03, .035, .5, .6], [.02, 1.15, .1, .03, .4, .2]];
    est.add(en3(cil(.045, .07, .7, M.tronco, 0, 0, 0, 8), x, y0 + .78, z, .06, 0, .1));
    for (const [dx, y, dz, r, L, rz] of ramas.slice(1)) est.add(en3(cil(r * .6, r, L, M.tronco, 0, 0, 0, 7), x + dx + Math.sin(-rz) * L * .4, y0 + y + L * .35, z + dz, rz * .3, 0, rz));
    const centros = [[.05, 1.55, 0, .4], [.36, 1.42, .05, .3], [-.3, 1.46, -.05, .3], [.08, 1.38, .32, .28], [0, 1.4, -.3, .28], [.12, 1.8, .05, .26]];
    for (const [cx, cy, cz, R] of centros) for (let i = 0; i < (MOVIL ? 70 : 140); i++) { const u = az() * 7, v = Math.acos(en(-.6, 1)), r = R * Math.cbrt(az()); lista.push({ p: [cx + Math.sin(v) * Math.cos(u) * r, cy + Math.cos(v) * r * .8, cz + Math.sin(v) * Math.sin(u) * r], rx: en(.4, 2), ry: az() * 7, s: en(.8, 1.2) }); }
    geo = hojaGeo(.085, .016, .02); tono = [0x7d8f63, 0x8e9e74, 0x6d8058, 0x9aa88a];
  } else {   // matica de hierbas
    pot([[0, 0], [.05, 0], [.06, .1], [.055, .1], [.045, .01], [0, .01]], M.ceramica, .052, .09);
    for (let i = 0; i < 22; i++) { const a = az() * 7, rr = en(0, .05); lista.push({ p: [Math.sin(a) * rr, .1 + en(0, .1), Math.cos(a) * rr], rx: en(.3, 1.2), ry: a, s: en(.7, 1.2) }); }
    geo = hojaGeo(.06, .03, .03); tono = [0x4f8a34, 0x5f9a3e, 0x3f7a2c];
  }
  const im = new THREE.InstancedMesh(geo, hojaMat, lista.length);
  lista.forEach((h, i) => { d.position.set(...h.p); d.rotation.set(h.rx, h.ry, 0, 'YXZ'); d.scale.setScalar(h.s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, col.setHex(tono[(az() * tono.length) | 0]).offsetHSL(en(-.02, .02), en(-.05, .04), en(-.05, .05))); });
  im.castShadow = true; im.receiveShadow = true; grp.add(im); PLANTAS.push({ grp, f: az() * 6, k: tipo === 'olivo' ? .8 : tipo === 'hierba' ? .4 : 1 }); return grp;
}

export function construir(K) {
  THREE = K.THREE; ({ mat, caja, cil, plano, fundir } = K.geo); TX = K.tex.TX;
  ANISO = (K.motor && K.motor.ANISO) || 4; MOVIL = !!K.MOVIL; Q = MOVIL ? .5 : 1;
  sem = 2026; PLANTAS.length = 0; materiales();
  const W = 8.6, D = 6.8, H = 2.9, T = .2;
  const xO = -W / 2, zN = -D / 2;               // muro occidental y muro norte (los que quedan en pie en el corte)
  const s = new THREE.Group(); s.name = 'casa';
  const est = new THREE.Group();                // todo lo fijo: al final se funde por material
  const vivos = [];

  /* ---- losa y piso de roble claro continuo ---- */
  est.add(caja(W + T, .3, D + T, M.losa, -T / 2, -.17, -T / 2, { sombra: false }));
  est.add(caja(W, .02, D, M.piso, 0, -.01, 0, { sombra: false }));

  /* ---- muros blancos con dos ventanas, zócalo delgado y remate del corte ---- */
  const VN = { x0: -3.0, x1: -1.8, y0: 1.15, y1: 2.25 };     // ventana de la cocina, sobre el lavaplatos
  const VO = { z0: -2.3, z1: -.7, y0: .55, y1: 2.4 };       // ventanal del comedor (muro occidental)
  const zW = zN - T / 2, xW = xO - T / 2;
  est.add(caja(VN.x0 - (xO - T), H, T, M.muro, (xO - T + VN.x0) / 2, H / 2, zW));
  est.add(caja(W / 2 - VN.x1, H, T, M.muro, (VN.x1 + W / 2) / 2, H / 2, zW));
  est.add(caja(VN.x1 - VN.x0, VN.y0, T, M.muro, (VN.x0 + VN.x1) / 2, VN.y0 / 2, zW));
  est.add(caja(VN.x1 - VN.x0, H - VN.y1, T, M.muro, (VN.x0 + VN.x1) / 2, (H + VN.y1) / 2, zW));
  est.add(caja(T, H, VO.z0 - zN, M.muro, xW, H / 2, (zN + VO.z0) / 2));
  est.add(caja(T, H, D / 2 - VO.z1, M.muro, xW, H / 2, (VO.z1 + D / 2) / 2));
  est.add(caja(T, VO.y0, VO.z1 - VO.z0, M.muro, xW, VO.y0 / 2, (VO.z0 + VO.z1) / 2));
  est.add(caja(T, H - VO.y1, VO.z1 - VO.z0, M.muro, xW, (H + VO.y1) / 2, (VO.z0 + VO.z1) / 2));
  const rT = T + .03;
  est.add(caja(W + T + .03, .06, rT, M.remate, -T / 2, H + .028, zW, { r: .012 }));
  est.add(caja(rT, .06, D + T + .03, M.remate, xW, H + .028, -T / 2, { r: .012 }));
  est.add(caja(.03, H + .36, rT, M.remate, W / 2 + .012, H / 2 - .16, zW, { r: .008 }));
  est.add(caja(rT, H + .36, .03, M.remate, xW, H / 2 - .16, D / 2 + .012, { r: .008 }));
  est.add(caja(W, .06, .012, M.blanco, 0, .03, zN + .006)); est.add(caja(.012, .06, D, M.blanco, xO + .006, .03, 0));
  // ventanas con marco de roble, vidrio y la ciudad detrás
  const ventana = (eje, a0, a1, y0, y1) => {
    const ca = (a0 + a1) / 2, L = a1 - a0, prof = .1;
    const bx = (w, h, d, u, y, off = 0) => eje === 'z' ? caja(w, h, d, M.roble, u, y, zN - prof + off) : caja(d, h, w, M.roble, xO - prof + off, y, u);
    est.add(bx(L, .045, .06, ca, y0 + .022)); est.add(bx(L, .045, .06, ca, y1 - .022));
    for (const u of [a0 + .022, ca, a1 - .022]) est.add(bx(.045, y1 - y0, .06, u, (y0 + y1) / 2));
    const vid = new THREE.Mesh(new THREE.PlaneGeometry(L, y1 - y0), M.vidrio); vid.castShadow = false; vid.userData.sinAO = true;
    const fuera = new THREE.Mesh(new THREE.PlaneGeometry(L + .5, y1 - y0 + .4), new THREE.MeshBasicMaterial({ map: TX.cielo(), color: 0xf0f0f0 })); fuera.userData.sinAO = true;
    if (eje === 'z') { en3(vid, ca, (y0 + y1) / 2, zN - prof); en3(fuera, ca, (y0 + y1) / 2, zN - T - .03); est.add(caja(L + .06, .02, .22, M.blanco, ca, y0 - .01, zN - .07)); }
    else { en3(vid, xO - prof, (y0 + y1) / 2, ca, 0, Math.PI / 2); en3(fuera, xO - T - .03, (y0 + y1) / 2, ca, 0, Math.PI / 2); est.add(caja(.22, .02, L + .06, M.blanco, xO - .07, y0 - .01, ca)); }
    s.add(vid); s.add(fuera);
  };
  ventana('z', VN.x0, VN.x1, VN.y0, VN.y1); ventana('x', VO.z0, VO.z1, VO.y0, VO.y1);
  // persiana enrollable blanca a medio bajar en la cocina; cortinas de lino blanco en el ventanal
  est.add(caja(VN.x1 - VN.x0 - .06, .3, .012, M.cortina, (VN.x0 + VN.x1) / 2, VN.y1 - .17, zN - .025));
  est.add(en3(cil(.025, .025, VN.x1 - VN.x0 - .04, M.blanco, 0, 0, 0, 12), (VN.x0 + VN.x1) / 2, VN.y1 - .02, zN - .03, 0, 0, Math.PI / 2));
  est.add(caja(.04, .03, VO.z1 - VO.z0 + 1.0, M.blanco, xO + .03, H - .03, (VO.z0 + VO.z1) / 2));
  for (const [za, zb] of [[VO.z0 - .45, VO.z0 + .05], [VO.z1 - .05, VO.z1 + .4]]) {
    const n = 40, g = new THREE.PlaneGeometry(zb - za, H - .07, n, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 48) * .03 + .02);
    g.computeVertexNormals(); const me = new THREE.Mesh(g, M.cortina); en3(me, xO + .09, (H - .07) / 2 + .01, (za + zb) / 2, 0, Math.PI / 2); me.castShadow = me.receiveShadow = true; est.add(me);
  }

  /* ---- cocina blanca lineal: columnas de nevera y horno, gabinetes sin tiradores, mesón de cuarzo, repisa de roble ---- */
  // columnas (x de -4,3 a -3,1)
  const CX0 = xO, CX1 = -3.1, CH = 2.36, CD = .62;
  est.add(caja(CX1 - CX0, CH - .08, CD - .02, M.blanco, (CX0 + CX1) / 2, .08 + (CH - .08) / 2, zN + (CD - .02) / 2));
  est.add(caja(CX1 - CX0 - .04, .08, CD - .08, M.junta, (CX0 + CX1) / 2, .04, zN + (CD - .08) / 2, { sombra: false }));
  for (const [x0, x1, y0, y1] of [[CX0, CX0 + .6, .085, 1.42], [CX0, CX0 + .6, 1.425, CH], [CX0 + .6, CX1, .085, .78], [CX0 + .6, CX1, 1.42, CH]])
    est.add(caja(x1 - x0 - .004, y1 - y0 - .004, .02, M.blanco, (x0 + x1) / 2, (y0 + y1) / 2, zN + CD - .01, { r: .003 }));
  est.add(caja(.56, .6, .02, M.negro, CX0 + .9, 1.1, zN + CD - .01, { r: .004 })); est.add(caja(.5, .03, .022, M.plata, CX0 + .9, 1.35, zN + CD));
  for (const [x, y0, y1] of [[CX0 + .56, .5, 1.3], [CX0 + .56, 1.55, 2.2], [CX0 + .64, 1.55, 2.2]]) est.add(caja(.018, y1 - y0, .025, M.roble, x, (y0 + y1) / 2, zN + CD + .005));
  // gabinetes bajos (x de -3,1 a 0) con ranura para abrir y zócalo hundido
  const BX0 = CX1, BX1 = -.95, BD = .6, nm = Math.round((BX1 - BX0) / .6);
  est.add(caja(BX1 - BX0, .08, BD - .06, M.junta, (BX0 + BX1) / 2, .04, zN + (BD - .06) / 2, { sombra: false }));
  { // cuerpo de los gabinetes, partido bajo el lavaplatos para que la poceta quede libre
    const sx = (VN.x0 + VN.x1) / 2, s0 = sx - .3, s1 = sx + .3, cuerpo = (x0, x1, yTop) => est.add(caja(x1 - x0, yTop - .08, BD - .03, M.blanco, (x0 + x1) / 2, .08 + (yTop - .08) / 2, zN + (BD - .03) / 2));
    cuerpo(BX0, s0, .86); cuerpo(s1, BX1, .86); cuerpo(s0, s1, .7); }
  for (let i = 0; i < nm; i++) { const w = (BX1 - BX0) / nm, cx = BX0 + w * (i + .5);
    est.add(caja(w - .004, .7, .02, M.blanco, cx, .43, zN + BD - .01, { r: .003 })); }
  est.add(caja(BX1 - BX0, .03, .02, M.junta, (BX0 + BX1) / 2, .81, zN + BD - .025, { sombra: false }));
  // mesón de cuarzo con el lavaplatos y la parrilla de inducción
  const SX = (VN.x0 + VN.x1) / 2, SW = .6, mz = zN + (BD + .02) / 2, md = BD + .02;
  const a = SX - SW / 2, b = SX + SW / 2;
  est.add(caja(a - BX0, .03, md, M.meson, (BX0 + a) / 2, .905, mz)); est.add(caja(BX1 - b, .03, md, M.meson, (b + BX1) / 2, .905, mz));
  est.add(caja(SW, .03, .09, M.meson, SX, .905, zN + .045)); est.add(caja(SW, .03, .08, M.meson, SX, .905, zN + md - .04));
  { const z0 = zN + .09, z1 = zN + md - .08;   // lavaplatos de acero inoxidable cepillado (lavaplatos.js), en el hueco del mesón
    est.add(lavaplatos({ THREE }, { x: SX, z: (z0 + z1) / 2, top: .92, w: SW, d: z1 - z0, prof: .19, ceja: .028 })); }
  est.add(caja(BX1 - BX0, .23, .012, M.meson, (BX0 + BX1) / 2, 1.035, zN + .006, { sombra: false, metros: .9 }));
  const PX = -1.31; est.add(caja(.58, .006, .5, M.negro, PX, .923, zN + .3));
  for (const [dx, dz, r] of [[-.14, -.1, .09], [.14, -.1, .07], [-.14, .12, .07], [.14, .12, .09]]) { const a2 = new THREE.Mesh(new THREE.TorusGeometry(r, .003, 4, 32), mat({ color: 0x4a4c50, roughness: .3 })); en3(a2, PX + dx, .927, zN + .3 + dz, Math.PI / 2); est.add(a2); }
  // olla de esmalte blanco con vapor
  const OX = PX - .14, OZ = zN + .2;
  est.add(en3(torno([[0, 0], [.12, 0], [.125, .01], [.125, .15], [.118, .15], [.118, .012], [0, .012]], M.ceramica, 32), OX, .926, OZ));
  est.add(en3(torno([[0, .025], [.07, .022], [.127, .004], [.13, 0], [0, .012]], M.ceramica, 32), OX, 1.076, OZ));
  est.add(esfera(.016, M.roble, OX, 1.11, OZ));
  // aceite, molinillo de roble y un cuenco con limones; repisa de roble con cerámica
  est.add(en3(torno([[0, 0], [.03, 0], [.03, .16], [.012, .2], [.01, .24], [0, .24]], mat({ color: 0xa8b88a, roughness: .1, transparent: true, opacity: .75 }), 14), -1.75, 1.615, zN + .12));
  est.add(cil(.022, .026, .18, M.roble, -1.66, 1.705, zN + .12, 12));
  est.add(caja(.85, .03, .24, M.roble, -1.35, 1.6, zN + .12));
  for (const [x, perfil, h] of [[-1.45, [[0, 0], [.05, 0], [.07, .06], [.05, .16], [.03, .2], [0, .2]], 0], [-1.22, [[0, 0], [.08, 0], [.09, .03], [0, .03]], 0], [-1.22, [[0, 0], [.08, 0], [.09, .03], [0, .03]], .03]])
    est.add(en3(torno(perfil, M.ceramica, 24), x, 1.615 + h, zN + .12));
  planta(s, est, -1.03, zN + .12, 'hierba', 1.615);
  planta(s, est, VN.x1 - .15, zN - .06, 'hierba', VN.y0);

  /* ---- comedor redondo con silla de comer del bebé y lámpara de ópalo ---- */
  const MX = -2.4, MZ = -1.2, MR = .46;
  est.add(cil(MR, MR, .03, M.roble, MX, .735, MZ, 48)); est.add(cil(.05, .06, .7, M.roble, MX, .37, MZ, 16)); est.add(cil(.24, .26, .025, M.roble, MX, .0125, MZ, 32));
  const asientos = [[Math.PI, 'silla'], [-Math.PI / 3, 'silla'], [Math.PI / 3, 'trona']];
  for (const [ang, tipo] of asientos) { const x = MX + Math.cos(ang) * .64, z = MZ + Math.sin(ang) * .64, r = Math.atan2(MX - x, MZ - z); (tipo === 'silla' ? silla : trona)(est, x, z, r); }
  est.add(en3(torno([[0, 0], [.025, 0], [.035, .05], [.02, .12], [.013, .14], [0, .14]], M.ceramica, 18), MX + .05, .75, MZ + .05));
  { const r = cil(.003, .003, .3, M.tallo, MX + .05, 1.0, MZ + .05, 4); r.rotation.z = .15; est.add(r); for (let i = 0; i < 6; i++) est.add(esfera(.018, mat({ color: 0x8aa06a, roughness: .7 }), MX + .02 + i * .012, .95 + i * .035, MZ + .05 + (i % 2 ? .02 : -.02), 1, .5, 1.6)); }
  est.add(cil(.004, .004, H - 1.75, M.negro, MX, (H + 1.75) / 2, MZ, 6)); est.add(esfera(.15, M.opalo, MX, 1.6, MZ, 1, 1, 1, 24)); est.add(cil(.03, .03, .05, M.plata, MX, 1.76, MZ, 12));

  /* ---- sala: sofá bajo de lino contra el muro, tapete de lana, mesa de centro de roble, lámpara de papel y el cuadro de los pétalos ---- */
  const SZ = 1.55, SL = 2.15;
  const so = pieza(est, xO + .47, SZ, Math.PI / 2);
  so.add(caja(SL - .06, .08, .84, M.roble, 0, .04, 0));
  so.add(caja(SL, .2, .92, M.lino, 0, .18, 0, { r: .05 }));
  so.add(caja(SL, .38, .2, M.lino, 0, .47, -.36, { r: .07 }));
  for (const sx of [-1, 1]) so.add(caja(.16, .26, .92, M.lino, sx * (SL / 2 - .08), .34, 0, { r: .06 }));
  for (let i = 0; i < 2; i++) so.add(caja((SL - .32) / 2 - .01, .12, .7, M.lino, -(SL - .32) / 4 + i * (SL - .32) / 2, .34, .07, { r: .05 }));
  for (const [x, m, r] of [[-.72, M.tela_verde, .18], [-.45, M.lino, -.08], [.66, M.tela_indigo, -.15]]) so.add(en3(caja(.42, .4, .13, m, 0, 0, 0, { r: .07 }), x, .56, -.2, -.22, r, 0));
  so.add(caja(.36, .03, .7, M.tela_azul, .93, .49, .02, { r: .01 })); so.add(caja(.36, .22, .03, M.tela_azul, .93, .38, .37, { r: .01 }));
  // tapete de lana crudo
  const RX0 = -3.8, RX1 = -.95, RZ0 = .2, RZ1 = 2.9, rx = (RX0 + RX1) / 2, rz = (RZ0 + RZ1) / 2;
  const fib = texFibra(); fib.repeat.set((RX1 - RX0) / .25, (RZ1 - RZ0) / .25);
  est.add(caja(RX1 - RX0, .014, RZ1 - RZ0, mat({ color: 0xc9c0b0, roughness: 1 }), rx, .007, rz, { r: .006, sombra: false }));
  s.add(plano(RX1 - RX0 - .015, RZ1 - RZ0 - .015, mat({ map: texAlfombra(), bumpMap: fib, bumpScale: 2.5, roughness: 1 }), rx, .0145, rz));
  // mesa de centro redonda de roble (tambor bajo)
  const TX0 = -2.35, TZ0 = 1.55;
  est.add(cil(.46, .46, .035, M.roble, TX0, .335, TZ0, 48)); est.add(cil(.4, .4, .3, M.roble, TX0, .165, TZ0, 48)); est.add(cil(.38, .38, .012, M.junta, TX0, .313, TZ0, 48));
  est.add(caja(.2, .025, .26, M.ceramica, TX0 + .12, .365, TZ0 - .26, { r: .004 })); est.add(caja(.19, .02, .24, M.indigo, TX0 + .13, .388, TZ0 - .27, { r: .004 }));
  lampPapel(est, s, TX0, 1.62, TZ0, H);
  // el cuadro de los 4 pétalos sobre el sofá
  est.add(caja(.03, .8, 1.1, M.roble, xO + .015, 1.55, SZ));
  { const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.05, .75), mat({ map: texPetalos(), roughness: .8 })); en3(pl, xO + .032, 1.55, SZ, 0, Math.PI / 2); pl.receiveShadow = true; s.add(pl); }

  /* ---- rincón del bebé: cuna de roble con móvil, lámina de la luna, alfombra de juego con juguetes y cesta ---- */
  const KX = 3.2, KZ = .53, KW = 1.22, KD = .66;
  { const c = pieza(est, KX, KZ, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.add(caja(.045, .92, .045, M.roble, sx * (KW / 2 - .022), .46, sz * (KD / 2 - .022), { r: .006 }));
    for (const y of [.3, .88]) { for (const sz of [-1, 1]) c.add(caja(KW - .05, .035, .03, M.roble, 0, y, sz * (KD / 2 - .022))); for (const sx of [-1, 1]) c.add(caja(.03, .035, KD - .05, M.roble, sx * (KW / 2 - .022), y, 0)); }
    for (let x = -KW / 2 + .1; x < KW / 2 - .06; x += .075) for (const sz of [-1, 1]) c.add(cil(.009, .009, .56, M.roble, x, .59, sz * (KD / 2 - .022), 6));
    for (let z = -KD / 2 + .1; z < KD / 2 - .06; z += .075) for (const sx of [-1, 1]) c.add(cil(.009, .009, .56, M.roble, sx * (KW / 2 - .022), .59, z, 6));
    c.add(caja(KW - .08, .12, KD - .08, M.blancoMate, 0, .38, 0, { r: .03 }));
    c.add(caja(.5, .03, KD - .14, M.tela_plata, .2, .455, 0, { r: .012 }));
    c.add(esfera(.07, M.lino, -.32, .5, 0, 1.4, .6, 1));
    const conejo = pieza(c, -.05, 0, .4, .44); conejo.add(esfera(.06, M.lino, 0, .06, 0, 1, 1.1, .9)); conejo.add(esfera(.042, M.lino, 0, .15, .01)); for (const sg of [-1, 1]) conejo.add(esfera(.014, M.lino, sg * .02, .22, 0, 1, 3, .7));
  }
  // móvil de los 4 pétalos: brazo de roble y pétalos que giran despacio
  est.add(caja(.025, .9, .025, M.roble, KX + KW / 2 - .02, 1.33, KZ - KD / 2 + .03)); est.add(caja(.5, .025, .025, M.roble, KX + KW / 2 - .26, 1.77, KZ - KD / 2 + .03));
  const movil = new THREE.Group(); movil.position.set(KX + .1, 1.77, KZ - KD / 2 + .03 + .0); s.add(movil);
  movil.add(en3(cil(.003, .003, .12, M.negro, 0, 0, 0, 4), 0, -.06, 0));
  const cruz = new THREE.Group(); cruz.position.y = -.12; movil.add(cruz);
  [M.verde, M.azul, M.indigo, mat({ color: MAAT.plata, roughness: .3, metalness: .5 })].forEach((m, k) => { const a = k * Math.PI / 2, x = Math.cos(a) * .16, z = Math.sin(a) * .16;
    cruz.add(en3(cil(.002, .002, .18, M.negro, 0, 0, 0, 4), x, -.09, z)); const p = esfera(.045, m, x, -.2, z, .6, 1.3, .25); p.rotation.y = -a; cruz.add(p); });
  cruz.add(en3(cil(.003, .003, .32, M.roble, 0, 0, 0, 4), 0, 0, 0, 0, 0, Math.PI / 2)); cruz.add(en3(cil(.003, .003, .32, M.roble, 0, 0, 0, 4), 0, 0, 0, Math.PI / 2));
  vivos.push((dt, t) => { cruz.rotation.y = t * .25; });
  // alfombra de juego redonda con juguetes
  const AJX = 1.6, AJZ = 1.7;
  est.add(cil(.72, .72, .014, mat({ color: 0xdedad2, roughness: 1 }), AJX, .007, AJZ, 64));
  { const t = new THREE.Mesh(new THREE.CircleGeometry(.715, 64), mat({ map: texAlfombraJuego(), roughness: 1 })); en3(t, AJX, .0145, AJZ, -Math.PI / 2); t.receiveShadow = true; s.add(t); }
  // aros apilables, cubos de madera y una pelota
  const aros = [[.075, M.verde], [.062, M.azul], [.05, M.indigo], [.04, M.rojo]];
  est.add(cil(.085, .085, .02, M.roble, AJX + .2, .025, AJZ + .32, 24)); est.add(cil(.008, .008, .18, M.roble, AJX + .2, .12, AJZ + .32, 8));
  aros.forEach(([r, m], i) => { const a2 = new THREE.Mesh(new THREE.TorusGeometry(r, .022, 10, 24), m); en3(a2, AJX + .2, .055 + i * .04, AJZ + .32, Math.PI / 2); a2.castShadow = true; est.add(a2); });
  for (const [dx, dz, y, r, m] of [[-.25, -.18, .04, .3, M.roble], [-.16, -.22, .04, -.2, M.azul], [-.21, -.2, .1, .5, M.verde]]) est.add(en3(caja(.07, .07, .07, m, 0, 0, 0, { r: .008 }), AJX + dx, .014 + y - .005, AJZ + dz, 0, r, 0));
  est.add(esfera(.07, M.rojo, AJX + .45, .085, AJZ - .05, 1, 1, 1, 20));
  // cesta de mimbre con una manta índigo
  const CEX = 4.05, CEZ = 1.3;
  est.add(en3(torno([[0, 0], [.18, 0], [.2, .04], [.22, .32], [.205, .32], [.185, .05], [0, .05]], M.mimbre, 28), CEX, 0, CEZ));
  est.add(esfera(.18, M.tela_indigo, CEX, .3, CEZ, 1, .35, 1)); est.add(en3(caja(.12, .3, .02, M.tela_indigo, 0, 0, 0, { r: .01 }), CEX + .19, .24, CEZ + .05, 0, 0, -.15));

  /* ---- baño en la esquina del fondo (x de 2,7 a 4,3; z de -3,4 a -0,85), con tabiques cortados a 1,2 m ---- */
  const BA = { x0: 2.8, z1: -.85, h: 1.2, hl: .9, t: .1, v0: 3.5, v1: 4.2 };   // hl: el tabique lateral es más bajo para no tapar el punto ecológico
  est.add(caja(W / 2 - BA.x0, .012, BA.z1 - zN, mat({ map: texPorcelanato(), roughness: .28 }), (BA.x0 + W / 2) / 2, .006, (zN + BA.z1) / 2, { sombra: false }));
  const tabique = (x0, x1, z0, z1, h = BA.h) => { const w = x1 - x0, d = z1 - z0;
    est.add(caja(w, h, d, M.muro, (x0 + x1) / 2, h / 2, (z0 + z1) / 2));
    est.add(caja(w + (w > d ? .015 : .03), .035, d + (d > w ? .015 : .03), M.remate, (x0 + x1) / 2, h + .016, (z0 + z1) / 2, { r: .008 }));
    est.add(caja(w > d ? w : .012, .06, w > d ? .012 : d, M.blanco, (x0 + x1) / 2 + (w > d ? 0 : .056), .03, (z0 + z1) / 2 + (w > d ? .056 : 0))); };
  tabique(BA.x0 - BA.t, BA.x0, zN, BA.z1, BA.hl);                       // tabique lateral
  tabique(BA.x0 - BA.t, BA.v0, BA.z1, BA.z1 + BA.t);                    // tabique del frente, a la izquierda del vano
  tabique(BA.v1, W / 2, BA.z1, BA.z1 + BA.t);                           // y a la derecha
  for (const x of [BA.v0, BA.v1]) est.add(caja(.012, BA.h, BA.t + .02, M.roble, x + (x === BA.v0 ? .006 : -.006), BA.h / 2, BA.z1 + BA.t / 2));
  // ducha: plato, azulejo, división de vidrio con perfil plateado y regadera
  const DX0 = 3.45, DZ1 = -2.5;
  est.add(caja(W / 2 - DX0, .035, DZ1 - zN, M.blanco, (DX0 + W / 2) / 2, .0175, (zN + DZ1) / 2));
  est.add(caja(.5, .004, .03, M.plata, (DX0 + W / 2) / 2, .037, DZ1 - .12));
  est.add(caja(W / 2 - DX0, 2.1, .01, mat({ map: texAzulejoBano(), roughness: .12 }), (DX0 + W / 2) / 2, 1.05, zN + .005, { sombra: false }));
  { const vg = new THREE.Mesh(new THREE.PlaneGeometry(W / 2 - DX0 - .2, 1.95), new THREE.MeshPhysicalMaterial({ color: 0xeaf3f5, map: texReflejo(), roughness: .03, transparent: true, opacity: .28, depthWrite: false, envMapIntensity: 1.8, side: THREE.DoubleSide }));
    en3(vg, (DX0 + .2 + W / 2) / 2, 1.01, DZ1); vg.userData.sinAO = true; vg.castShadow = false; s.add(vg); }
  est.add(caja(W / 2 - DX0 - .2, .02, .025, M.plata, (DX0 + .2 + W / 2) / 2, 1.99, DZ1)); est.add(caja(.02, 1.95, .025, M.plata, DX0 + .2, 1.01, DZ1));
  est.add(cil(.012, .012, .3, M.plata, 3.95, 2.05, zN + .15, 8).rotateX(Math.PI / 2)); est.add(cil(.1, .1, .012, M.plata, 3.95, 2.0, zN + .3, 24));
  est.add(caja(.12, .12, .03, M.plata, 3.95, 1.1, zN + .02, { r: .01 })); est.add(cil(.012, .012, .08, M.plata, 3.95, 1.1, zN + .06, 8).rotateX(Math.PI / 2));
  // toalla colgada en la división de vidrio
  est.add(caja(.36, .5, .025, M.tela_verde, 4.0, 1.75, DZ1 + .03, { r: .01 })); est.add(caja(.36, .32, .025, M.tela_verde, 4.0, 1.84, DZ1 - .03, { r: .01 })); est.add(caja(.36, .04, .08, M.tela_verde, 4.0, 2.01, DZ1, { r: .015 }));
  // mueble de lavamanos flotante de roble, lavamanos de cerámica, espejo redondo y repisa
  const LVX = 3.11, LVA = 3.0;
  est.add(caja(.62, .27, .45, M.roble, LVX, .69, zN + .225, { r: .008 })); est.add(caja(.64, .03, .47, M.meson, LVX, .84, zN + .235));
  est.add(en3(torno([[0, 0], [.1, 0], [.17, .04], [.18, .11], [.17, .11], [.155, .045], [.09, .015], [0, .015]], M.ceramica, 32), LVA, .855, zN + .25));
  est.add(cil(.01, .01, .14, M.plata, LVA, 1.0, zN + .07, 8).rotateX(Math.PI / 2)); est.add(caja(.04, .04, .02, M.plata, LVA, 1.0, zN + .01));
  { const es = new THREE.Mesh(new THREE.CircleGeometry(.27, 48), new THREE.MeshStandardMaterial({ color: 0xd4dde2, roughness: .18, metalness: .55 })); es.position.set(LVX, 1.58, zN + .015); s.add(es);
    est.add(en3(new THREE.Mesh(new THREE.TorusGeometry(.275, .012, 8, 48), M.roble), LVX, 1.58, zN + .015)); }
  est.add(caja(.58, .02, .11, M.roble, LVX, 1.13, zN + .055));
  est.add(en3(torno([[0, 0], [.025, 0], [.025, .1], [.01, .12], [0, .12]], mat({ color: 0xe9e4d8, roughness: .3 }), 14), LVX - .2, 1.14, zN + .055));
  planta(s, est, LVX - .22, zN + .1, 'hierba', .855);
  // sanitario suspendido con su pulsador, contra el tabique
  { const sn = pieza(est, BA.x0, -2.55, Math.PI / 2);
    sn.add(caja(.38, .32, .55, M.ceramica, 0, .38, .3, { r: .14 })); sn.add(caja(.4, .035, .52, M.ceramica, 0, .555, .31, { r: .08 }));
    sn.add(caja(.2, .13, .012, M.plata, 0, 1.0, .006, { r: .01 })); }
  // papelera con pedal
  est.add(cil(.1, .1, .3, M.blancoMate, 2.95, .15, -3.0, 24)); est.add(cil(.102, .102, .02, M.plata, 2.95, .31, -3.0, 24));

  /* ---- plantas escultóricas y el perro dormido en su cama ---- */
  planta(s, est, -3.92, -.12, 'lyrata');
  planta(s, est, -3.82, 3.0, 'monstera');
  planta(s, est, 3.9, 2.95, 'olivo');
  const PEX = .4, PEZ = 2.5;
  est.add(cil(.42, .44, .07, M.linoOsc, PEX, .035, PEZ, 40));
  { const t = new THREE.Mesh(new THREE.TorusGeometry(.36, .085, 12, 40), M.linoOsc); en3(t, PEX, .11, PEZ, Math.PI / 2); t.castShadow = t.receiveShadow = true; est.add(t); }
  const perro = pieza(s, PEX, PEZ, -.5, .07), pel = mat({ color: 0xe9dcc4, roughness: .9 }), pelO = mat({ color: 0xc9b392, roughness: .9 });
  const cuerpo = esfera(.2, pel, 0, .1, 0, 1.25, .55, .75); perro.add(cuerpo);
  perro.add(esfera(.1, pel, .2, .1, .14, 1.05, .8, .95)); perro.add(esfera(.05, pel, .29, .085, .2, 1.2, .8, .9)); perro.add(esfera(.014, M.negro, .34, .095, .225));
  for (const sg of [-1, 1]) perro.add(esfera(.045, pelO, .17 + sg * .05, .14, .12 - sg * .04, .6, .3, 1));
  for (const [x, z] of [[.24, .24], [.16, .27]]) perro.add(esfera(.035, pel, x, .035, z, 1.6, .7, .9));
  { const cola = new THREE.Mesh(new THREE.TorusGeometry(.18, .035, 8, 20, Math.PI * .9), pel); en3(cola, -.05, .05, .02, Math.PI / 2, 0, 2.2); cola.castShadow = true; perro.add(cola); }
  vivos.push((dt, t) => { const r = 1 + Math.sin(t * 1.3) * .03; cuerpo.scale.set(1.25, .55 * r, .75 * (1 + (r - 1) * .5)); });

  /* ---- luz de la tarde por el ventanal: paño cálido en el piso y haces con polvo ---- */
  {
    const gq = new THREE.BufferGeometry(), y = .02, v = [[xO + .5, VO.z0 + .18], [xO + .5, VO.z1 + .18], [xO + 2.0, VO.z1 + .72], [xO + 2.0, VO.z0 + .72]];
    gq.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap(([x, z]) => [x, y, z]), 3));
    gq.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); gq.setIndex([0, 2, 1, 0, 3, 2]);
    const me = new THREE.Mesh(gq, new THREE.MeshBasicMaterial({ map: texLuzVentana(), color: 0xffd9a8, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    me.userData.sinAO = true; me.renderOrder = 2; s.add(me);
    const zc = (VO.z0 + VO.z1) / 2, haz = hacesDeSol(s, new THREE.Vector3(.84, -1, .3).normalize(), [[xO - .1, VO.y0 + .05, VO.y1 - .05, VO.z0 + .04, zc - .03], [xO - .1, VO.y0 + .05, VO.y1 - .05, zc + .03, VO.z1 - .04]]);
    vivos.push((dt, t) => { haz.me.material.uniforms.t.value = t;
      if (haz.polvo) { const p = haz.polvo.geometry.attributes.position; haz.polvo.userData.base.forEach(([x, y2, z, f], i) => p.setXYZ(i, x + Math.sin(t * .13 + f) * .06, y2 + Math.sin(t * .09 + f * 2) * .05, z + Math.cos(t * .11 + f) * .06)); p.needsUpdate = true; } });
  }

  /* ---- sombras de contacto y oclusión en las esquinas ---- */
  const yt = .017;
  manchas(s, [[rx, rz, RX1 - RX0 + .3, RZ1 - RZ0 + .3, .002], [AJX, AJZ, 1.7, 1.7, .002]], .2);
  manchas(s, [
    [MX, MZ, 1.4, 1.4], [(CX0 + CX1) / 2, zN + .35, 1.5, .9], [(BX0 + BX1) / 2, zN + .32, BX1 - BX0 + .3, .85],
    [xO + .47, SZ, 1.2, SL + .3, yt], [TX0, TZ0, 1.15, 1.15, yt], [KX, KZ, KW + .3, KD + .35], [CEX, CEZ, .55, .55], [LVX, zN + .3, .8, .6], [2.95, -3.0, .3, .3], [3.0, -2.55, .5, .7],
    [-3.92, -.12, .6, .6], [-3.82, 3.0, .75, .75], [3.9, 2.95, .85, .85], [PEX, PEZ, 1.0, 1.0], [AJX + .2, AJZ + .32, .25, .25, yt]], .55);
  const finos = [];
  for (const [ang] of asientos) { const x = MX + Math.cos(ang) * .64, z = MZ + Math.sin(ang) * .64; finos.push([x, z, .5, .5]); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) finos.push([KX + sx * (KW / 2 - .02), KZ + sz * (KD / 2 - .02), .1, .1]);
  manchas(s, finos, .5);
  const piso = g => g.rotateX(-Math.PI / 2);
  franja(s, W, .42, 0, .002, zN + .21, piso, .32);
  franja(s, D, .42, xO + .21, .002, 0, g => { piso(g); g.rotateY(Math.PI / 2); }, .32);
  franja(s, W, .32, 0, .16, zN + .002, g => g.rotateZ(Math.PI), .22);
  franja(s, D, .32, xO + .002, .16, 0, g => { g.rotateZ(Math.PI); g.rotateY(Math.PI / 2); }, .22);
  franja(s, .5, H, xO + .25, H / 2, zN + .002, g => g.rotateZ(Math.PI / 2), .16);
  franja(s, .5, H, xO + .002, H / 2, zN + .25, g => { g.rotateZ(-Math.PI / 2); g.rotateY(Math.PI / 2); }, .16);

  /* ---- luz cálida y suave: la lámpara de papel y la de ópalo del comedor (sin sombras) ---- */
  const l1 = new THREE.PointLight(0xffc88e, MOVIL ? 3 : 4.5, 4.5, 1.5); l1.position.set(TX0, 1.6, TZ0); s.add(l1);
  const l2 = new THREE.PointLight(0xffc88e, MOVIL ? 2.5 : 3.6, 4, 1.5); l2.position.set(MX, 1.4, MZ); s.add(l2);
  halo(s, TX0, 1.62, TZ0, 1.1, .45); halo(s, MX, 1.6, MZ, .75, .4);

  /* ---- vapor de la olla, plantas que se mecen ---- */
  if (!MOVIL) {
    const vt = texVapor(), vap = [];
    for (let i = 0; i < 6; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: vt, transparent: true, depthWrite: false, opacity: 0 })); sp.userData = { f: i / 6, sinAO: true }; s.add(sp); vap.push(sp); }
    vivos.push((dt, t) => { for (const sp of vap) { const u = (t * .3 + sp.userData.f) % 1; sp.position.set(OX + Math.sin(u * 5 + sp.userData.f * 9) * .03 + u * .04, 1.12 + u * .38, OZ + Math.cos(u * 4 + sp.userData.f * 7) * .02 + u * .05); sp.material.opacity = Math.sin(u * Math.PI) * .38; sp.scale.setScalar(.08 + u * .2); } });
  }
  vivos.push((dt, t) => { for (const p of PLANTAS) { p.grp.rotation.z = Math.sin(t * .7 + p.f) * .01 * p.k; p.grp.rotation.x = Math.sin(t * .55 + p.f * 1.7) * .008 * p.k; } });

  /* ---- se funde lo fijo ---- */
  s.add(fundir(est));
  s.traverse(o => { if (o.isMesh && o.material && !o.material.transparent) o.receiveShadow = true; });

  /* ---- lugares de los residuos y del punto ecológico ---- */
  const residuos = [
    { id: 'meson-estufa', pos: [-1.85, .92, zN + .34] },
    { id: 'meson-lavaplatos', pos: [-2.9, .92, zN + .34] },
    { id: 'comedor-1', pos: [MX - .2, .75, MZ + .14] },
    { id: 'comedor-2', pos: [MX + .17, .75, MZ - .17] },
    { id: 'mesa-centro-1', pos: [TX0 - .2, .353, TZ0 + .1] },
    { id: 'mesa-centro-2', pos: [TX0 + .18, .353, TZ0 + .2] },
    { id: 'junto-cuna', pos: [KX + .88, 0, KZ + .05] },
    { id: 'alfombra-juego-1', pos: [AJX - .38, .015, AJZ + .28] },
    { id: 'alfombra-juego-2', pos: [AJX + .3, .015, AJZ - .38] },
    { id: 'cama-mascota', pos: [PEX - .7, 0, PEZ - .3] },
    { id: 'junto-ficus', pos: [-3.38, 0, -.2] },
    { id: 'junto-monstera', pos: [-3.25, 0, 3.12] },
    { id: 'junto-olivo', pos: [3.08, 0, 2.95] },
    { id: 'piso-cocina', pos: [-1.3, 0, -2.1] },
    { id: 'piso-sala', pos: [-.45, 0, 1.1] },
    { id: 'bano1', pos: [LVX + .21, .855, zN + .32] },     // en el lavamanos
    { id: 'bano2', pos: [2.98, 0, -2.15] },                // junto al sanitario
    { id: 'bano3', pos: [LVX + .18, 1.14, zN + .055] },    // en la repisa bajo el espejo
    { id: 'bano4', pos: [3.95, .012, -2.2] },              // en el piso, frente a la ducha
  ];
  const punto = { pos: [.4, 0, zN + .37], rot: 0 };     // x de -0,9 a 1,7, contra el muro norte; el tabique del baño (bajo) no lo tapa

  return {
    grupo: s,
    camara: { target: [-.1, 1.0, .1], zoom: 1.32, tam: 12 },
    residuos, punto,
    lavaplatos: { pos: [SX, .9, zN + .32] },
    lavamanos: { pos: [LVA, .87, zN + .25] },
    animar: (dt, t) => { for (const f of vivos) f(dt, t); },
  };
}

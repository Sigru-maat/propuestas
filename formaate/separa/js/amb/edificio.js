/* SepaR³a · el edificio de Maat por fuera y su calle (frente «edificio»).
   Torre de ladrillo de 3 pisos en una esquina de Bogotá: abajo la cafetería con vitrina hacia la calle, en el medio la oficina
   y arriba el apartamento. Alrededor: andenes de loseta con guía táctil, sardineles, calle y carrera con cebras, vecinos
   (casa de ladrillo, edificio pañetado y una culata alta), árboles, postes de luz, mesas del café y el letrero de Maat.
   Todo procedimental (sin imágenes).

   Contrato (lo usa js/3d/edificio-armar.js):
     grupo   todo lo fijo de afuera (no incluye los pisos)
     pisos   [fachada0, fachada1, fachada2]: la caja cerrada de cada piso vista por fuera, ya puesta en su altura (y = n · 3,2).
             Empata con los pisos por dentro: interior W 8,6 × D 6,8, muros de 0,2 por fuera de ese rectángulo.
             La de arriba de las visibles lleva el remate oscuro del corte (como Sim RCD); se prende sola en animar().
     techo   cubierta, antepecho, tanque, paneles solares (solo con el edificio completo)
     camara  vista de postal del edificio completo
     animar  árboles que se mecen y la luz del café que respira apenas */
import { dibujarLogo } from './logo.js';
export function construir(K) {
  const { THREE, geo, tex } = K, { caja, cil, mat, fundir, plano } = geo, { TX } = tex;
  const ANISO = (K.motor && K.motor.ANISO) || 4;
  const W = 8.6, D = 6.8, T = .2, AP = 3.2, X = W / 2 + T, Z = D / 2 + T;   // X = 4,5 · Z = 3,6 (cara de afuera de los muros)
  const Y_AND = -.1, Y_CALLE = -.26;                                      // andén y calle (el piso del café queda 10 cm arriba del andén)
  const BANDA = AP - .28, TOPE = AP - .006;                               // placa de entrepiso vista en fachada (concreto claro)
  let sem = 20261126; const az = () => (sem = (sem * 16807) % 2147483647) / 2147483647, en = (a, b) => a + (b - a) * az();

  /* ---------- lienzos propios (vidrios, vitrina, letreros) ---------- */
  function lienzo(w, h, dibujar) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t;
  }
  function flor(g, cx, cy, r) {     // la flor de Maat: el logo original (logo.js); si no cargó, cuatro pétalos dibujados
    if (dibujarLogo(g, cx, cy, r * 2.1)) return;
    const cols = ['#4f9a3a', '#b9bec4', '#2f74b5', '#cf3f32'];
    for (let i = 0; i < 4; i++) { g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4 + i * Math.PI / 2); g.fillStyle = cols[i];
      g.beginPath(); g.ellipse(0, -r * .52, r * .3, r * .52, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, r * .13, 0, Math.PI * 2); g.fill();
  }
  const FUENTE = '-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';
  /* vidrio de ventana: reflejo del cielo y lo que se adivina adentro (cortinas, persiana, planta y lámpara) */
  function texVidrio(k) {
    return lienzo(256, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w * .5, h); gr.addColorStop(0, '#a9c2d2'); gr.addColorStop(.35, '#c8d8e0'); gr.addColorStop(.5, '#8aa3b2'); gr.addColorStop(1, '#3e5361');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(24,30,34,.38)'; g.fillRect(0, h * .45, w, h * .55);
      if (k === 0) { g.fillStyle = 'rgba(232,222,200,.6)'; g.fillRect(0, 0, w * .2, h); g.fillRect(w * .8, 0, w * .2, h); }
      if (k === 1) { g.fillStyle = 'rgba(226,220,206,.78)'; g.fillRect(0, 0, w, h * .38); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, h * .37, w, 3); }
      if (k === 2) { g.fillStyle = 'rgba(214,210,200,.55)'; for (let y = 4; y < h * .7; y += 9) g.fillRect(0, y, w, 5); }
      if (k === 3) { const l = g.createRadialGradient(w * .7, h * .35, 2, w * .7, h * .35, w * .5); l.addColorStop(0, 'rgba(255,214,150,.75)'); l.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(40,70,36,.75)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(w * .22 + Math.cos(i * 1.7) * 22, h * .62 - i * 6, 16, 8, i, 0, 7); g.fill(); } }
      g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(w * .15, 0); g.lineTo(w * .42, 0); g.lineTo(w * .05, h); g.lineTo(0, h); g.lineTo(0, h * .6); g.fill();   // brillo diagonal
    });
  }
  /* la cafetería por dentro, vista a través de la vitrina: muro cálido, barra de madera, repisas, tablero, lámparas, gente */
  function texCafe(lado) {
    return lienzo(1024, 300, (g, w, h) => {
      const fondo = g.createLinearGradient(0, 0, 0, h); fondo.addColorStop(0, '#d9c19c'); fondo.addColorStop(.6, '#c9a983'); fondo.addColorStop(1, '#8a6c52'); g.fillStyle = fondo; g.fillRect(0, 0, w, h);
      // cielo raso y luz de lámparas colgantes
      g.fillStyle = '#efe6d6'; g.fillRect(0, 0, w, h * .1);
      for (let x = 70; x < w; x += 150) { g.strokeStyle = '#2a2520'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * .26); g.stroke();
        const l = g.createRadialGradient(x, h * .3, 2, x, h * .34, 110); l.addColorStop(0, 'rgba(255,226,170,.95)'); l.addColorStop(.25, 'rgba(255,210,150,.45)'); l.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = l; g.fillRect(x - 120, 0, 240, h);
        g.fillStyle = '#2d2a26'; g.beginPath(); g.moveTo(x - 16, h * .3); g.lineTo(x + 16, h * .3); g.lineTo(x + 8, h * .24); g.lineTo(x - 8, h * .24); g.fill();
        g.fillStyle = '#fff3d8'; g.fillRect(x - 12, h * .3, 24, 3); }
      if (lado === 'z') {
        // tablero del menú y repisas con tazas y frascos
        g.fillStyle = '#2f3b33'; g.fillRect(w * .08, h * .2, 170, 92); g.fillStyle = 'rgba(240,240,230,.85)'; g.font = `600 15px ${FUENTE}`; g.textAlign = 'left';
        ['Tinto ....... 2.500', 'Café con leche', 'Aromática', 'Pandebono'].forEach((t, i) => g.fillText(t, w * .08 + 12, h * .2 + 22 + i * 19));
        for (const y of [h * .24, h * .38]) { g.fillStyle = '#6e4e34'; g.fillRect(w * .34, y, 260, 7);
          for (let x = w * .34 + 10; x < w * .34 + 250; x += 22) { g.fillStyle = ['#f4f1ea', '#e7dccb', '#4f9a3a', '#c7a46e'][(x / 22 | 0) % 4]; g.fillRect(x, y - 16, 14, 16); } }
        flor(g, w * .62, h * .3, 30);
        // barra
        g.fillStyle = '#5b3d28'; g.fillRect(w * .3, h * .56, w * .45, h * .44); g.fillStyle = '#e8e2d6'; g.fillRect(w * .3 - 6, h * .54, w * .45 + 12, 9);
        g.fillStyle = 'rgba(255,255,255,.08)'; for (let x = w * .3; x < w * .75; x += 18) g.fillRect(x, h * .58, 2, h * .4);
        g.fillStyle = '#9aa0a4'; g.fillRect(w * .46, h * .42, 60, 40); g.fillStyle = '#c33f32'; g.fillRect(w * .46 + 8, h * .42 + 6, 14, 8);   // cafetera
      } else {
        g.fillStyle = '#7a5a3e'; for (let x = 30; x < w; x += 300) g.fillRect(x, h * .2, 180, 120);   // cuadros
        g.fillStyle = '#e9e1d2'; for (let x = 40; x < w; x += 300) g.fillRect(x, h * .2 + 10, 160, 100);
        g.fillStyle = '#4f9a3a'; for (let x = 70; x < w; x += 300) { g.beginPath(); g.arc(x + 60, h * .2 + 60, 26, 0, 7); g.fill(); }
      }
      // mesas, sillas y gente (siluetas suaves)
      const persona = (x, y, s, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y - 52 * s, 13 * s, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 20 * s, y); g.quadraticCurveTo(x - 22 * s, y - 38 * s, x, y - 38 * s); g.quadraticCurveTo(x + 22 * s, y - 38 * s, x + 20 * s, y); g.fill(); };
      const mesa = x => { g.fillStyle = '#3a2c22'; g.fillRect(x - 3, h * .74, 6, h * .26); g.fillStyle = '#d8cdb9'; g.beginPath(); g.ellipse(x, h * .74, 38, 7, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(x - 8, h * .74 - 12, 10, 10); };
      const lugares = lado === 'z' ? [120, 860] : [160, 520, 860];
      lugares.forEach((x, i) => { persona(x - 46, h * .86, 1.1, ['#3d4f6a', '#7d3b34', '#3a5a3a', '#5a4a6a'][i % 4]); mesa(x); if (i % 2 === 0) persona(x + 48, h * .86, 1.05, ['#8a6a3c', '#2f3c48'][i % 2]); });
      // piso
      const p = g.createLinearGradient(0, h * .86, 0, h); p.addColorStop(0, '#9c7b5c'); p.addColorStop(1, '#6e5440'); g.fillStyle = p; g.fillRect(0, h * .88, w, h * .12);
      // reflejo en la vitrina: el cielo y la calle, más fuerte arriba
      const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, 'rgba(200,220,235,.35)'); r.addColorStop(.4, 'rgba(200,220,235,.08)'); r.addColorStop(1, 'rgba(60,70,80,.1)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.1)'; for (let x = -100; x < w; x += 340) { g.beginPath(); g.moveTo(x + 120, 0); g.lineTo(x + 200, 0); g.lineTo(x + 60, h); g.lineTo(x - 20, h); g.fill(); }
    });
  }
  function texFascia() {
    return lienzo(1024, 64, (g, w, h) => {
      g.fillStyle = '#f7f6f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#6f8a52'; g.fillRect(0, h - 5, w, 5);   // aviso blanco con filete verde Maat
      flor(g, w * .5 - 150, h / 2 - 1, 26);
      g.fillStyle = '#2b302c'; g.font = `600 30px ${FUENTE}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('CAFETERÍA  MAAT', w * .5 - 116, h / 2 + 1);
    });
  }
  function texPlaca() {
    return lienzo(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#d9dcdf'); gr.addColorStop(.5, '#b9bdc1'); gr.addColorStop(1, '#cfd2d5'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.25)'; for (let x = 0; x < w; x += 3) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.globalAlpha = Math.random() * .4; g.stroke(); } g.globalAlpha = 1;
      flor(g, 110, h / 2, 78);
      g.fillStyle = '#2a2f33'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = `500 30px ${FUENTE}`; g.fillText('EDIFICIO', 210, h / 2 - 34);
      g.font = `700 74px ${FUENTE}`; g.fillText('MAAT', 206, h / 2 + 22);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, h - 3, w, 3);
    });
  }
  /* logo de la torre: la flor de Maat y «MAAT» en verde salvia, pintados en el antepecho blanco de la fachada, cerca de la esquina.
     Discreto (no es un aviso luminoso), pero desde la calle se sabe que es el edificio de Maat */
  function texLogoMuro() {
    return lienzo(1024, 256, (g, w, h) => {
      flor(g, 128, h / 2, 92);
      g.fillStyle = '#4e6a3b'; g.font = `700 150px ${FUENTE}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      if ('letterSpacing' in g) g.letterSpacing = '22px'; g.fillText('MAAT', 262, h / 2 + 8);
    });
  }
  function texNomenclatura() {
    return lienzo(256, 96, (g, w, h) => { g.fillStyle = '#f2efe6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1f3b6a'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = '#1f3b6a'; g.font = `700 34px ${FUENTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Cl. 45 # 7-10', w / 2, h / 2 + 2); });
  }

  /* ---------- materiales ---------- */
  const env = TX.entornoCielo();
  const M = {
    ladrillo: mat({ map: TX.panete(), color: 0xfbfaf6 }),   // la torre de Maat va pañetada y pintada de blanco (pedido de Erik); conserva sus chorreaduras suaves
    ladrilloV: mat({ map: TX.ladrillo(), color: 0xe6d2c4 }),                   // ladrillo de un vecino, más claro
    ladrilloB: mat({ map: TX.ladrillo(), color: 0xfffcf9 }),                   // ladrillo normal de los vecinos (la torre de Maat es la única blanca)
    ladrilloO: mat({ map: TX.ladrillo(), color: 0xc9a48c }),                   // ladrillo más quemado de otro vecino
    pasto: mat({ map: TX.pasto(), color: 0xc8dcae, roughness: .95 }),          // cubierta verde de Maat
    pradera: mat({ map: TX.pasto(), color: 0xd6e8bc, roughness: .95 }),   // los lotes del final
    hoja2: mat({ color: 0x5f8f3e, roughness: .85 }), hoja3: mat({ color: 0x2f5a26, roughness: .85 }),
    florAzul: mat({ color: 0x7fa6d6, roughness: .8 }), florBlanca: mat({ color: 0xf4f2ea, roughness: .8 }),
    placa: mat({ map: TX.concreto(), color: 0xc9d6b8, roughness: .9 }),   // bandas de entrepiso en verde salvia suave (verde Maat)
    verdeMaat: mat({ color: 0x6f8a52, roughness: .55, metalness: .25 }),   // marquesina del café: el verde del logo, apagado
    azulMaat: mat({ color: 0x8fb2d2, roughness: .5 }),
    panete: mat({ map: TX.panete(), color: 0xeee4d0 }),
    paneteV: mat({ map: TX.panete(), color: 0xd9dcd2 }),
    culata: mat({ map: TX.culata() }),
    piedra: mat({ map: TX.concreto(), color: 0x6c6862, roughness: .8 }),
    alfeizar: mat({ map: TX.concreto(), color: 0xe9e6df, roughness: .7 }),
    remate: mat({ color: 0x57514b, roughness: .62 }),
    alu: mat({ color: 0x2c3033, roughness: .35, metalness: .6 }),
    aluClaro: mat({ color: 0xbfc3c6, roughness: .3, metalness: .8 }),
    hierro: mat({ color: 0x23272a, roughness: .5, metalness: .5 }),
    loseta: mat({ map: TX.loseta() }),
    tactil: mat({ map: TX.tactil(), color: 0xa39c90 }),
    concreto: mat({ map: TX.concreto() }),
    asfalto: mat({ map: TX.asfalto() }),
    pasto: mat({ map: TX.pasto() }),
    tierra: mat({ map: TX.tierra() }),
    cubierta: mat({ map: TX.concreto(), color: 0x9d9a93, roughness: .95 }),
    pintura: mat({ color: 0xf2efe6, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    pinturaAm: mat({ color: 0xe8b62c, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    tronco: mat({ color: 0x5f4a3a, roughness: .95 }),
    madera: mat({ map: TX.madera(), color: 0xc49a6c, roughness: .6 }),
    mesa: mat({ color: 0xe9e5dc, roughness: .4 }),
    teja: mat({ map: TX.tejaBarro() }),
    tanque: mat({ color: 0x2f3438, roughness: .55 }),
    panel: mat({ color: 0x1d2b44, roughness: .2, metalness: .5, envMap: env, envMapIntensity: .9 }),
    geranio: mat({ color: 0xc8323a, roughness: .8 }),
    hoja: mat({ color: 0x3f6a2c, roughness: .85 }),
    lampara: mat({ color: 0xfff3dc, emissive: 0xfff0d0, emissiveIntensity: .6, roughness: .3 }),
  };
  /* ladrillo de la torre: el relieve del mortero más marcado, tono propio de cada pieza (las de un lote más quemado, otras más
     claras), chorreaduras bajo cada alféizar y bajo cada placa de entrepiso, y la mugre de salpique arriba del andén */
  const ALF = []; let Y_FACH = 0;      // alféizares de la torre en el mundo: [s0, s1, y, eje (0: cara +z, 1: cara +x)]
  {
    const m = M.ladrillo; m.normalScale = new THREE.Vector2(.8, .8);
    const uAlf = { value: Array.from({ length: 24 }, () => new THREE.Vector4(0, 0, 0, -1)) }, prev = m.onBeforeCompile, k0 = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
    m.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      ALF.slice(0, 24).forEach((a, i) => uAlf.value[i].set(...a));
      sh.uniforms.uAlf = uAlf;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uAlf[24];')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 w = vMacroW; float hz = w.x + w.z;
          // tono por pieza: cada ladrillo un poco distinto (cocción), con algunas piezas más oscuras
          diffuseColor.rgb *= 1.0 + 0.11 * (aPz * 2.0 - 1.0) - 0.12 * step(0.93, aPz);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 0.95, 0.9), step(0.8, fract(aPz * 7.3)) * 0.5);
          // chorreaduras de agua bajo los alféizares (columnas irregulares que se desvanecen hacia abajo)
          float st = 0.0;
          for (int i = 0; i < 24; i++) { vec4 a = uAlf[i]; if (a.w < 0.0) continue;
            float cara = a.w < 0.5 ? step(abs(w.z - ${Z.toFixed(2)}), 0.03) : step(abs(w.x - ${X.toFixed(2)}), 0.03);
            float sx = a.w < 0.5 ? w.x : w.z, dy = a.z - w.y;
            if (cara > 0.5 && sx > a.x - 0.1 && sx < a.y + 0.1 && dy > 0.0 && dy < 1.6) {
              float col = smoothstep(0.35, 0.8, mN(vec3(sx * 13.0, dy * 0.6, float(i) * 3.1)));
              float largo = 0.5 + 1.0 * mN(vec3(sx * 4.0, 0.0, float(i)));
              st = max(st, col * (1.0 - smoothstep(0.05, largo, dy)) * smoothstep(a.x - 0.1, a.x + 0.05, sx) * (1.0 - smoothstep(a.y - 0.05, a.y + 0.1, sx))); } }
          diffuseColor.rgb *= 1.0 - 0.12 * st;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.9, 0.86), st * 0.4);
          // agua que escurre bajo cada placa de entrepiso
          float d2 = ${(BANDA).toFixed(3)} - mod(w.y, ${AP.toFixed(2)});
          if (w.y > 0.5 && d2 > 0.0 && d2 < 1.2) { float c2 = smoothstep(0.5, 0.85, mN(vec3(hz * 9.0, w.y * 0.15, 5.0)));
            diffuseColor.rgb *= 1.0 - 0.22 * c2 * (1.0 - smoothstep(0.0, 0.35 + 0.7 * mN(vec3(hz * 2.3, 1.0, 2.0)), d2)); }
          // salpique y humedad que sube desde el andén
          float sp = 1.0 - smoothstep(0.0, 0.5 + 0.5 * mN(vec3(hz * 1.7, 0.0, 9.0)), w.y + 0.1);
          diffuseColor.rgb *= 1.0 - 0.25 * sp * (0.6 + 0.4 * mN(w * 7.0)); }`);
    };
    m.customProgramCacheKey = () => k0() + 'edifLadrillo';
  }
  const VID = [0, 1, 2, 3].map(k => mat({ map: texVidrio(k), roughness: .06, metalness: .25, envMap: env, envMapIntensity: .7 }));
  const cafeZ = texCafe('z'), cafeX = texCafe('x');
  const M_CAFE = [cafeZ, cafeX].map(t => new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .42, roughness: .08, metalness: .1, envMap: env, envMapIntensity: .45 }));
  const M_FASCIA = new THREE.MeshStandardMaterial({ map: texFascia(), roughness: .5, metalness: .2 });
  const M_PLACA = new THREE.MeshStandardMaterial({ map: texPlaca(), roughness: .32, metalness: .75, envMap: env, envMapIntensity: .8 });
  const M_NOMEN = new THREE.MeshStandardMaterial({ map: texNomenclatura(), roughness: .5 });
  const M_COPA = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 });

  /* ---------- utilidades ---------- */
  /* coordenadas de textura en metros del mundo (así las hiladas de ladrillo empatan entre pedazos de muro y entre pisos) */
  function uvMundo(g, yOff, mats) {
    for (const me of g.children) {
      if (!mats.includes(me.material)) continue;
      const m = me.material.map.userData.metros, p = me.geometry.attributes.position, n = me.geometry.attributes.normal, uv = me.geometry.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i) + yOff, z = p.getZ(i);
        let u, v; if (nx >= ny && nx >= nz) { u = z; v = y; } else if (ny >= nz) { u = x; v = z; } else { u = x; v = y; }
        uv.setXY(i, u / m, v / m);
      }
      uv.needsUpdate = true;
    }
  }
  function cerrar(g, yOff = 0) { const f = fundir(g); uvMundo(f, yOff, [M.ladrillo, M.ladrilloV, M.ladrilloB, M.ladrilloO, M.culata, M.pasto]); return f; }
  /* un muro de fachada: eje 'z' (muro en z = cara, recorre x) o 'x' (muro en x = cara, recorre z); d crece hacia afuera */
  function lado(eje, cara) {
    const B = (g, m, s0, s1, y0, y1, d0, d1, op) => {
      if (s1 - s0 < 1e-4 || y1 - y0 < 1e-4 || d1 - d0 < 1e-4) return null;
      const me = eje === 'z' ? caja(s1 - s0, y1 - y0, d1 - d0, m, (s0 + s1) / 2, (y0 + y1) / 2, (d0 + d1) / 2, op) : caja(d1 - d0, y1 - y0, s1 - s0, m, (d0 + d1) / 2, (y0 + y1) / 2, (s0 + s1) / 2, op);
      g.add(me); return me;
    };
    return { eje, cara, B };
  }
  /* muro macizo con vanos [{s0, s1, y0, y1}] */
  function muro(g, L, m, sA, sB, y0, y1, vanos) {
    const c = L.cara; let s = sA;
    for (const v of [...vanos].sort((a, b) => a.s0 - b.s0)) {
      L.B(g, m, s, v.s0, y0, y1, c - T, c);
      L.B(g, m, v.s0, v.s1, y0, v.y0, c - T, c);
      L.B(g, m, v.s0, v.s1, v.y1, y1, c - T, c);
      s = v.s1;
    }
    L.B(g, m, s, sB, y0, y1, c - T, c);
  }
  /* ventana dentro de un vano: alféizar de piedra, marco de aluminio con montantes, vidrio retrasado */
  function ventana(g, L, v) {
    const c = L.cara, { s0, s1 } = v, pf = .05, d0 = c - .14, d1 = c - .07;
    let y0 = v.y0;
    if (!v.puerta && v.alfeizar !== false) { ALF.push([s0, s1, y0 + Y_FACH, L.eje === 'z' ? 0 : 1]); L.B(g, M.alfeizar, s0 - .06, s1 + .06, y0 - .04, y0 + .025, c - .12, c + .05, { r: .006 }); y0 += .025; }
    // dintel: hilada de concreto claro sobre el vano
    if (v.dintel !== false) L.B(g, M.alfeizar, s0 - .04, s1 + .04, v.y1, v.y1 + .07, c - .02, c + .008);
    const vid = v.mat || VID[v.k ?? 0];
    L.B(g, vid, s0, s1, y0, v.y1, c - .115, c - .105, { metros: 0, sombra: false });
    L.B(g, M.alu, s0, s1, y0, y0 + pf, d0, d1); L.B(g, M.alu, s0, s1, v.y1 - pf, v.y1, d0, d1);
    L.B(g, M.alu, s0, s0 + pf, y0, v.y1, d0, d1); L.B(g, M.alu, s1 - pf, s1, y0, v.y1, d0, d1);
    const div = v.div || 1; for (let i = 1; i < div; i++) { const s = s0 + (s1 - s0) * i / div; L.B(g, M.alu, s - .025, s + .025, y0, v.y1, d0 + .005, d1 - .005); }
    if (v.trav) L.B(g, M.alu, s0, s1, v.trav - .025, v.trav + .025, d0 + .005, d1 - .005);
  }
  const hueco = (s0, s1, y0, y1, op = {}) => ({ s0, s1, y0, y1, ...op });
  const kV = (n, i) => [0, 2, 1, 3, 0, 1, 3, 2, 1, 0][(n * 3 + i) % 10];

  /* ---------- lo verde de la torre de Maat: jardineras, jardín vertical y cubierta verde ---------- */
  const HOJAS = () => { const k = az(); return k < .4 ? M.hoja : k < .75 ? M.hoja2 : M.hoja3; };
  /* jardinera bajo una ventana: matera blanca con plantas y flores en los colores de Maat (rojo, azul, blanco) */
  function jardinera(g, L, s0, s1, y) {
    L.B(g, M.alfeizar, s0, s1, y, y + .18, L.cara + .05, L.cara + .25, { r: .01 });
    for (let s = s0 + .06; s < s1 - .03; s += .09) {
      const k = az(), m = k < .16 ? M.geranio : k < .26 ? M.florAzul : k < .34 ? M.florBlanca : HOJAS();
      L.B(g, m, s - .05, s + .05, y + .16, y + .24 + az() * .1, L.cara + .07 + az() * .04, L.cara + .21 + az() * .04, { r: .02 });
    }
    for (let s = s0 + .1; s < s1 - .05; s += .23) L.B(g, HOJAS(), s - .03, s + .03, y - .12 - az() * .25, y + .02, L.cara + .2, L.cara + .25, { r: .015 });   // matas que cuelgan
  }
  /* jardín vertical: panel con hojas de varios verdes, más tupido abajo */
  function jardinVertical(g, L, s0, s1, y0, y1) {
    L.B(g, M.hoja3, s0 - .03, s1 + .03, y0, y1, L.cara, L.cara + .04);
    for (let y = y0 + .04; y < y1 - .06; y += .12) for (let s = s0; s < s1 - .02; s += .1) {
      const k = az(), m = k < .05 ? M.florAzul : k < .08 ? M.geranio : HOJAS();
      L.B(g, m, s + en(-.02, .02), s + .11 + en(-.02, .03), y, y + .13 + az() * .05, L.cara + .03, L.cara + .08 + az() * .07, { r: .02 });
    }
  }

  /* ---------- fachadas de los tres pisos ---------- */
  const remates = [];
  function fachada(n) {
    const g = new THREE.Group(), Lz = lado('z', Z), Lx = lado('x', X), y0 = n === 0 ? Y_AND : 0; Y_FACH = n * AP;
    let vz = [], vx = [];
    if (n === 0) {
      // cafetería: vitrina larga hacia la calle (+z), puerta de vidrio en la esquina y vitrina hacia la carrera (+x)
      vz = [hueco(-4.15, 3.25, .38, 2.5, { div: 6, trav: 2.12, mat: M_CAFE[0], alfeizar: false, dintel: false }), hueco(3.5, 4.3, 0, 2.5, { div: 1, puerta: true, mat: M_CAFE[0], dintel: false })];
      vx = [hueco(-.7, 3.05, .38, 2.5, { div: 3, trav: 2.12, mat: M_CAFE[1], alfeizar: false, dintel: false })];
    } else if (n === 1) {
      // oficina: ventanas anchas de dos naves
      vz = [-2.85, 0, 2.85].map((s, i) => hueco(s - 1, s + 1, .9, 2.45, { div: 2, trav: 2.05, k: kV(n, i) }));
      vx = [-1.7, 1.75].map((s, i) => hueco(s - 1, s + 1, .9, 2.45, { div: 2, trav: 2.05, k: kV(n, i + 3) }));
    } else {
      // apartamento: ventanas verticales con jardinera y una puerta-ventana con balcón francés
      vz = [hueco(-3.65, -2.35, .95, 2.35, { div: 2, k: 0 }), hueco(-1.4, -.1, .95, 2.35, { div: 2, k: 3 }), hueco(1.15, 2.75, .05, 2.35, { div: 2, trav: 2.0, k: 1, puerta: true })];
      vx = [hueco(-2.55, -1.25, .95, 2.35, { div: 2, k: 2 }), hueco(.85, 2.15, .95, 2.35, { div: 2, k: 0 }), hueco(-3.2, -2.85, 1.7, 2.3, { k: 2 })];
    }
    // muros: los de afuera con vanos; los del fondo macizos (cierran la caja)
    muro(g, Lz, M.ladrillo, -X, X, y0, BANDA, vz);
    muro(g, Lx, M.ladrillo, -Z, Z - T, y0, BANDA, vx);
    g.add(caja(2 * X, BANDA - y0, T, M.ladrillo, 0, (BANDA + y0) / 2, -Z + T / 2));
    g.add(caja(T, BANDA - y0, 2 * Z - 2 * T, M.ladrillo, -X + T / 2, (BANDA + y0) / 2, 0));
    for (const v of vz) ventana(g, Lz, v); for (const v of vx) ventana(g, Lx, v);
    // placa de entrepiso: banda de concreto claro que sobresale 3 cm; tapa la caja por arriba
    g.add(caja(2 * X + .06, TOPE - BANDA, 2 * Z + .06, M.placa, 0, (BANDA + TOPE) / 2, 0, { r: .01 }));
    g.add(caja(2 * X + .062, .012, 2 * Z + .062, M.remate, 0, BANDA + .006, 0, { sombra: false }));   // junta oscura bajo la placa
    if (n === 0) {
      // zócalo de piedra y la base de la vitrina
      Lz.B(g, M.piedra, -X, 3.5, Y_AND, .38, Z - .02, Z + .025); Lz.B(g, M.piedra, 4.3, X, Y_AND, .38, Z - .02, Z + .025);
      Lx.B(g, M.piedra, -Z, Z - .02, Y_AND, .38, X - .02, X + .025);
      // fachada del café: aviso, marquesina metálica con tensores y la placa del edificio
      Lz.B(g, M_FASCIA, -4.2, 4.35, 2.6, 2.88, Z + .025, Z + .06, { metros: 0 });
      Lz.B(g, M.verdeMaat, -4.3, 3.35, 2.52, 2.555, Z, Z + .7); Lz.B(g, M.verdeMaat, -4.3, 3.35, 2.49, 2.555, Z + .67, Z + .71);
      for (const s of [-3.6, -.4, 2.8]) Lz.B(g, M.hierro, s - .008, s + .008, 2.55, 2.75, Z + .03, Z + .6);
      Lx.B(g, M.verdeMaat, -.8, 3.15, 2.52, 2.555, X, X + .6); Lx.B(g, M.verdeMaat, -.8, 3.15, 2.49, 2.555, X + .57, X + .61);
      Lx.B(g, M_PLACA, -2.85, -1.45, 1.35, 2.05, X, X + .03, { metros: 0 });
      Lx.B(g, M.hierro, -2.88, -1.42, 1.32, 1.35, X, X + .025);
      Lx.B(g, M_NOMEN, -2.55, -1.75, .85, 1.15, X, X + .015, { metros: 0 });
      // manija de la puerta y luz cálida sobre la puerta
      Lz.B(g, M.aluClaro, 3.6, 3.63, .9, 1.6, Z - .06, Z - .02);
      Lz.B(g, M.lampara, 3.82, 3.98, 2.4, 2.47, Z, Z + .14);
    }
    if (n === 2) {
      // balcón francés (baranda de hierro) y jardineras con geranios
      const v = vz[2]; Lz.B(g, M.hierro, v.s0, v.s1, 1.0, 1.03, Z, Z + .14);
      for (let s = v.s0 + .02; s <= v.s1; s += .11) Lz.B(g, M.hierro, s - .008, s + .008, .05, 1.0, Z + .11, Z + .13);
      Lz.B(g, M.alfeizar, v.s0 - .08, v.s1 + .08, 0, .05, Z - .08, Z + .18);
      jardinera(g, Lz, vz[0].s0, vz[0].s1, .74); jardinera(g, Lz, vz[1].s0, vz[1].s1, .74); jardinera(g, Lx, vx[0].s0, vx[0].s1, .74); jardinera(g, Lx, vx[1].s0, vx[1].s1, .74);
    }
    if (n === 1) {   // oficina: jardineras en todas las ventanas
      for (const v of vz) jardinera(g, Lz, v.s0, v.s1, .69); for (const v of vx) jardinera(g, Lx, v.s0, v.s1, .69);
    }
    if (n >= 1) jardinVertical(g, Lx, 2.95, 3.5, 0, AP - .3);   // jardín vertical en la esquina de la carrera (pisos 1 y 2)
    if (n >= 1) {
      // aire acondicionado de la oficina y bajante de aguas lluvias
      if (n === 1) { Lx.B(g, mat({ color: 0xb9bab4, roughness: .5, metalness: .2 }), -3.25, -2.7, 2.02, 2.4, X, X + .24, { r: .02 }); Lx.B(g, M.alu, -3.2, -2.75, 2.06, 2.36, X + .241, X + .245); }
    }
    Lz.B(g, M.azulMaat, -4.42, -4.32, y0, AP, Z, Z + .1);   // bajante en azul Maat suave
    const f = cerrar(g, n * AP); f.position.y = n * AP;
    // remate oscuro del corte: borde de la placa (se prende solo cuando esta es la fachada de arriba y se mira un piso por dentro)
    const r = new THREE.Group(), rT = T + .03;
    r.add(caja(2 * X + .04, .05, rT, M.remate, 0, TOPE - .02, Z - T / 2, { r: .01 }));
    r.add(caja(rT, .05, 2 * Z + .04, M.remate, X - T / 2, TOPE - .02, 0, { r: .01 }));
    r.add(caja(2 * X + .04, .05, rT, M.remate, 0, TOPE - .02, -Z + T / 2, { r: .01 }));
    r.add(caja(rT, .05, 2 * Z + .04, M.remate, -X + T / 2, TOPE - .02, 0, { r: .01 }));
    r.visible = false; f.add(r); remates.push(r);
    return f;
  }
  const pisos = [0, 1, 2].map(fachada);

  /* ---------- cubierta ---------- */
  const techo = (() => {
    const g = new THREE.Group(), A = .85, e = .15;
    g.add(caja(2 * X - .2, .05, 2 * Z - .2, M.cubierta, 0, .02, 0));
    g.add(caja(2 * X, A, e, M.ladrillo, 0, A / 2, Z - e / 2)); g.add(caja(2 * X, A, e, M.ladrillo, 0, A / 2, -Z + e / 2));
    g.add(caja(e, A, 2 * Z - 2 * e, M.ladrillo, X - e / 2, A / 2, 0)); g.add(caja(e, A, 2 * Z - 2 * e, M.ladrillo, -X + e / 2, A / 2, 0));
    // remate del antepecho (concreto, con gotero)
    for (const [w, d, x, z] of [[2 * X + .08, e + .08, 0, Z - e / 2], [2 * X + .08, e + .08, 0, -Z + e / 2], [e + .08, 2 * Z - .1, X - e / 2, 0], [e + .08, 2 * Z - .1, -X + e / 2, 0]])
      g.add(caja(w, .06, d, M.alfeizar, x, A + .03, z, { r: .008 }));
    // cuarto de escaleras con el tanque encima
    g.add(caja(2.0, 2.3, 1.8, M.ladrillo, -X + e + 1.0, 1.15, -Z + e + .9));
    g.add(caja(2.1, .08, 1.9, M.alfeizar, -X + e + 1.0, 2.34, -Z + e + .9));
    g.add(caja(.05, 1.95, .85, mat({ color: 0x4d5a52, roughness: .5, metalness: .4 }), -X + e + 2.02, .98, -Z + e + 1.1));
    { const lg = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .65), new THREE.MeshStandardMaterial({ map: texLogoMuro(), transparent: true, alphaTest: .35, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      lg.position.set(X - 1.85, A * .46, Z + .004); lg.receiveShadow = true; lg.castShadow = false; g.add(lg); }   // el logo, en el antepecho que mira a la calle
    g.add(cil(.6, .62, 1.15, M.tanque, -X + e + .9, 2.38 + .58, -Z + e + .9, 24));
    g.add(cil(.62, .62, .06, M.tanque, -X + e + .9, 2.38 + 1.18, -Z + e + .9, 24));
    // paneles solares (inclinados hacia el sol de la mañana)
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const p = new THREE.Group(), x = -.6 + i * 1.15, z = .1 + j * 1.9;
      const tab = caja(1.05, .04, 1.65, M.panel, 0, 0, 0, { metros: 0 }); p.add(tab);
      p.add(caja(1.07, .045, .03, M.aluClaro, 0, 0, .83)); p.add(caja(1.07, .045, .03, M.aluClaro, 0, 0, -.83));
      for (let k = -1; k <= 1; k += 2) p.add(caja(.02, .045, 1.65, M.aluClaro, k * .525, 0, 0));
      p.rotation.x = -.26; p.position.set(x, .55, z); g.add(p);
      g.add(caja(.04, .5, .04, M.aluClaro, x, .3, z - .75)); g.add(caja(.04, .3, .04, M.aluClaro, x, .2, z + .75));
    }
    // cubierta verde: pasto, jardineras contra el antepecho, dos arbolitos y el tanque de agua lluvia
    g.add(caja(2 * X - 2 * e - .1, .06, 2 * Z - 2 * e - .1, M.pasto, 0, .06, 0));   // techo verde bajo los paneles solares (cubierta biosolar)
    for (const [x0, x1, z0, z1] of [[-X + e, X - e, Z - e - .45, Z - e], [X - e - .45, X - e, -Z + e, Z - e]]) {
      g.add(caja(x1 - x0, .32, z1 - z0, M.alfeizar, (x0 + x1) / 2, .16, (z0 + z1) / 2));
      const lx = x1 - x0 > z1 - z0; for (let t = 0; t < (lx ? x1 - x0 : z1 - z0) - .08; t += .13) {
        const x = lx ? x0 + .06 + t : (x0 + x1) / 2 + en(-.1, .1), z = lx ? (z0 + z1) / 2 + en(-.1, .1) : z0 + .06 + t, k = az();
        g.add(caja(.14, .18 + az() * .22, .14, k < .1 ? M.geranio : k < .17 ? M.florAzul : HOJAS(), x, .38 + az() * .06, z, { r: .04 })); } }
    for (const [x, z] of [[2.7, 2.4], [3.6, -.9]]) {
      g.add(cil(.28, .24, .4, M.alfeizar, x, .22, z, 16)); g.add(cil(.035, .045, .7, M.tronco, x, .75, z, 8));
      for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(.2 + az() * .1, 0), HOJAS()); c.position.set(x + en(-.2, .2), 1.15 + en(-.12, .2), z + en(-.2, .2)); c.castShadow = true; g.add(c); } }
    g.add(cil(.32, .32, .9, M.verdeMaat, -X + e + 2.4, .47, -Z + e + .45, 20)); g.add(cil(.34, .34, .05, M.alfeizar, -X + e + 2.4, .94, -Z + e + .45, 20));   // tanque de agua lluvia
    // ductos de ventilación
    for (const [x, z] of [[3.6, -2.6], [2.9, -2.9]]) { g.add(cil(.07, .07, .5, M.aluClaro, x, .27, z, 12)); g.add(cil(.12, .12, .05, M.aluClaro, x, .53, z, 12)); }
    const f = cerrar(g, 3 * AP); f.position.y = 3 * AP; return f;
  })();

  /* ---------- la calle: andenes, sardineles, calzadas, cebras ---------- */
  const g = new THREE.Group(), fijo = new THREE.Group();
  const AND = 3.0, CAL = 7.0, AX = X + AND, AZ = Z + AND, CX0 = AX, CX1 = AX + CAL, CZ0 = AZ, CZ1 = AZ + CAL, E = 46;
  const losa = (m, x0, x1, z0, z1, y, h = .14) => fijo.add(caja(x1 - x0, h, z1 - z0, m, (x0 + x1) / 2, y - h / 2, (z0 + z1) / 2, { sombra: false }));
  // suelo de fondo (lotes y potreros a lo lejos)
  const base = plano(2 * E, 2 * E, M.tierra, 0, Y_CALLE - .02, 0); fijo.add(base);
  // calzadas: calle (a lo largo de x) y carrera (a lo largo de z)
  losa(M.asfalto, -E, E, CZ0, CZ1, Y_CALLE, .1); losa(M.asfalto, CX0, CX1, -E, CZ0, Y_CALLE, .1); losa(M.asfalto, CX0, CX1, CZ1, E, Y_CALLE, .1);
  // andenes de esta manzana
  losa(M.loseta, -E, AX, Z, AZ, Y_AND); losa(M.loseta, X, AX, -E, Z, Y_AND);
  // andenes del frente
  losa(M.loseta, -E, CX0, CZ1, CZ1 + AND, Y_AND); losa(M.loseta, CX1, E, CZ1, CZ1 + AND, Y_AND); losa(M.loseta, CX1, CX1 + AND, -E, CZ0, Y_AND);
  // sardineles (bordillos de concreto)
  const sard = (x0, x1, z0, z1) => fijo.add(caja(x1 - x0, .2, z1 - z0, M.concreto, (x0 + x1) / 2, Y_AND - .085, (z0 + z1) / 2, { r: .02 }));
  sard(-E, AX, AZ - .15, AZ); sard(AX - .15, AX, -E, AZ); sard(-E, CX0, CZ1, CZ1 + .15); sard(CX1, E, CZ1, CZ1 + .15); sard(CX1, CX1 + .15, -E, CZ0);
  // guía táctil a lo largo de los andenes (en la esquina, el cruce)
  losa(M.tactil, -E, AX - 1.2, AZ - 1.6, AZ - 1.2, Y_AND + .004, .02); losa(M.tactil, AX - 1.6, AX - 1.2, -E, AZ - 1.6, Y_AND + .004, .02);
  // zonas verdes del frente: un parque en la esquina de enfrente y una franja de pasto en la otra
  losa(M.pasto, CX1 + AND, E, CZ1 + AND, E, Y_AND + .02, .1); losa(M.pasto, -E, CX0 - 2, CZ1 + AND, E, Y_AND + .02, .1); losa(M.pasto, CX1 + AND, E, -E, CZ0 - 2, Y_AND + .02, .1);
  // demarcación: línea central amarilla doble, bordes blancos y cebras en las cuatro bocas del cruce
  const raya = (m, x0, x1, z0, z1) => fijo.add(plano(x1 - x0, z1 - z0, m, (x0 + x1) / 2, Y_CALLE + .003, (z0 + z1) / 2));
  const zc = (CZ0 + CZ1) / 2, xc = (CX0 + CX1) / 2;
  for (const d of [-.08, .08]) { raya(M.pinturaAm, -E, CX0 - 3.4, zc + d - .05, zc + d + .05); raya(M.pinturaAm, CX1 + 3.4, E, zc + d - .05, zc + d + .05);
    raya(M.pinturaAm, xc + d - .05, xc + d + .05, -E, CZ0 - 3.4); raya(M.pinturaAm, xc + d - .05, xc + d + .05, CZ1 + 3.4, E); }
  for (const z of [CZ0 + .35, CZ1 - .35]) { raya(M.pintura, -E, CX0 - 3.4, z - .06, z + .06); raya(M.pintura, CX1 + 3.4, E, z - .06, z + .06); }
  for (const x of [CX0 + .35, CX1 - .35]) { raya(M.pintura, x - .06, x + .06, -E, CZ0 - 3.4); raya(M.pintura, x - .06, x + .06, CZ1 + 3.4, E); }
  for (let k = 0; k < 11; k++) {
    const t = CX0 + .5 + k * .6; raya(M.pintura, t, t + .38, CZ0 - 3.0, CZ0 - .6); raya(M.pintura, t, t + .38, CZ1 + .6, CZ1 + 3.0);
    const u = CZ0 + .5 + k * .6; raya(M.pintura, CX0 - 3.0, CX0 - .6, u, u + .38); raya(M.pintura, CX1 + .6, CX1 + 3.0, u, u + .38);
  }
  // líneas de pare frente a las cebras
  raya(M.pintura, CX0 + .3, xc - .2, CZ0 - 3.35, CZ0 - 3.15); raya(M.pintura, xc + .2, CX1 - .3, CZ1 + 3.15, CZ1 + 3.35);
  raya(M.pintura, CX0 - 3.35, CX0 - 3.15, zc + .2, CZ1 - .3); raya(M.pintura, CX1 + 3.15, CX1 + 3.35, CZ0 + .3, zc - .2);
  // sumideros junto al sardinel
  for (const [x, z, w, d] of [[-6, AZ + .25, .8, .35], [AX + .25, -7, .35, .8], [-17, AZ + .25, .8, .35]]) {
    fijo.add(caja(w, .02, d, M.hierro, x, Y_CALLE + .005, z, { sombra: false })); }

  /* ---------- vecinos ---------- */
  function vecino({ x0, x1, z0, z1, pisos, m, caras = ['z', 'x'], vent = 2.2, culata = false, alto = 3, azotea = true }) {
    const v = new THREE.Group(), H = pisos * alto, y0 = Y_AND;
    v.add(caja(x1 - x0, H - y0, z1 - z0, m, (x0 + x1) / 2, (H + y0) / 2, (z0 + z1) / 2));
    v.add(caja(x1 - x0 + .1, .1, z1 - z0 + .1, culata ? M.concreto : M.alfeizar, (x0 + x1) / 2, H + .05, (z0 + z1) / 2));
    if (!culata && azotea) {   // antepecho con remate, tanque de agua y un ducto
      const e = .14, A = .7, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      for (const [w, d, x, z] of [[x1 - x0, e, cx, z1 - e / 2], [x1 - x0, e, cx, z0 + e / 2], [e, z1 - z0, x1 - e / 2, cz], [e, z1 - z0, x0 + e / 2, cz]]) {
        v.add(caja(w, A, d, m, x, H + A / 2, z)); v.add(caja(w + .06, .05, d + .06, M.alfeizar, x, H + A + .025, z)); }
      v.add(cil(.5, .52, 1.0, M.tanque, x0 + 1.4, H + .6, z0 + 1.4, 20));
      v.add(caja(1.2, .9, 1.0, M.panete, x0 + 1.4, H + .45, z0 + 3.0));
    }
    if (!culata) for (const c of caras) {
      const L = c === 'z' ? lado('z', z1) : lado('x', x1), a = c === 'z' ? x0 : z0, b = c === 'z' ? x1 : z1, n = Math.max(1, Math.round((b - a) / vent));
      for (let p = 0; p < pisos; p++) {
        if (p > 0) L.B(v, M.alfeizar, a, b, p * alto - .1, p * alto + .08, L.cara, L.cara + .03);
        for (let i = 0; i < n; i++) {
          const s = a + (b - a) * (i + .5) / n, w = Math.min(1.3, (b - a) / n - .7), yb = p * alto + .95, yt = p * alto + 2.3;
          if (p === 0 && i === n - 1 && c === 'z') { L.B(v, mat({ color: 0x5a3e2c, roughness: .6 }), s - .5, s + .5, y0, 2.2, L.cara, L.cara + .03); continue; }   // puerta de la casa
          L.B(v, VID[(p + i) % 4], s - w / 2, s + w / 2, yb, yt, L.cara, L.cara + .012, { metros: 0, sombra: false });
          L.B(v, M.alfeizar, s - w / 2 - .06, s + w / 2 + .06, yb - .05, yb, L.cara, L.cara + .07);
          L.B(v, M.alu, s - w / 2 - .04, s + w / 2 + .04, yt, yt + .04, L.cara, L.cara + .03);
          L.B(v, M.alu, s - w / 2 - .04, s - w / 2, yb, yt, L.cara, L.cara + .03); L.B(v, M.alu, s + w / 2, s + w / 2 + .04, yb, yt, L.cara, L.cara + .03);
          L.B(v, M.alu, s - .015, s + .015, yb, yt, L.cara, L.cara + .02);
        }
      }
    }
    return v;
  }
  const vecinos = new THREE.Group();
  vecinos.add(vecino({ x0: -12.6, x1: -X - .02, z0: -4.2, z1: Z, pisos: 2, m: M.ladrilloV, caras: ['z'], vent: 2.6, alto: 2.8, azotea: false }));
  // tejado de barro de la casa vecina
  { const tj = caja(8.3, .06, 4.6, M.teja, (-12.6 - X) / 2, 5.6 + .9, 1.25); tj.rotation.x = .38; vecinos.add(tj); const tj2 = caja(8.3, .06, 4.6, M.teja, (-12.6 - X) / 2, 5.6 + .9, -2.45); tj2.rotation.x = -.38; vecinos.add(tj2);
    vecinos.add(caja(8.1, 1.7, .2, M.ladrilloV, (-12.6 - X) / 2, 5.6 + .85 - .1, Z - .1)); }
  vecinos.add(vecino({ x0: -X, x1: X, z0: -12.5, z1: -Z - .02, pisos: 2, m: M.ladrilloO, caras: ['x'], vent: 2.1, alto: 3.0 }));
  vecinos.add(vecino({ x0: -14, x1: -X - .02, z0: -12.5, z1: -4.3, pisos: 5, m: M.culata, culata: true, alto: 2.7 }));
  vecinos.add(vecino({ x0: -24, x1: -12.8, z0: -4.2, z1: Z, pisos: 3, m: M.ladrilloB, caras: ['z'], vent: 2.4, alto: 2.9 }));
  vecinos.add(vecino({ x0: -X, x1: X, z0: -24, z1: -12.7, pisos: 2, m: M.ladrilloB, caras: ['x'], vent: 2.3, alto: 2.9 }));
  fijo.add(vecinos);

  /* ---------- mobiliario: mesas del café, materas, bolardos, postes, caneca y cicloparqueadero ---------- */
  const mob = new THREE.Group();
  for (const [x, z] of [[-2.6, Z + .95], [.4, Z + .95]]) {
    mob.add(cil(.32, .32, .03, M.mesa, x, Y_AND + .74, z, 24)); mob.add(cil(.025, .025, .72, M.hierro, x, Y_AND + .37, z, 8)); mob.add(cil(.2, .22, .02, M.hierro, x, Y_AND + .01, z, 16));
    mob.add(cil(.05, .04, .1, M.mesa, x + .1, Y_AND + .81, z - .05, 12));
    for (const dx of [-.55, .55]) { const xs = x + dx; mob.add(caja(.4, .04, .4, M.madera, xs, Y_AND + .45, z)); mob.add(caja(.4, .42, .04, M.madera, xs + (dx > 0 ? .2 : -.2) * 0 , Y_AND + .68, z - .2));
      for (const [a, b] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) mob.add(caja(.025, .45, .025, M.hierro, xs + a, Y_AND + .225, z + b)); }
  }
  // materas largas con plantas a los lados de la vitrina
  for (const [x, z, w, d] of [[-4.0, Z + .35, .5, .5], [3.0, Z + .35, .5, .5], [X + .35, -1.2, .5, .5], [X + .35, 3.25, .5, .5]]) {
    mob.add(caja(w, .55, d, M.remate, x, Y_AND + .275, z, { r: .02 }));
    for (let i = 0; i < 7; i++) mob.add(caja(.12, .3 + az() * .35, .12, M.hoja, x + en(-.15, .15), Y_AND + .6 + az() * .1, z + en(-.15, .15), { r: .05 }));
  }
  // bolardos en la esquina
  for (let i = 0; i < 4; i++) { mob.add(cil(.07, .08, .8, M.hierro, AX - .4 - i * .9 * (i < 2 ? 1 : 0), Y_AND + .4, AZ - .4 - (i >= 2 ? (i - 1) * .9 : 0), 12)); }
  // caneca pública de dos bocas (blanca y negra... la de Bogotá) y cicloparqueadero
  mob.add(caja(.5, .9, .35, mat({ color: 0x3f6b46, roughness: .5, metalness: .3 }), X + 2.55, Y_AND + .45, -2.4, { r: .03 }));
  mob.add(caja(.36, .12, .02, mat({ color: 0x1a1c1d }), X + 2.55, Y_AND + .75, -2.22));
  for (let i = 0; i < 3; i++) { const z = -5.2 - i * .6; mob.add(caja(.04, .7, .04, M.aluClaro, X + 1.8, Y_AND + .35, z - .35)); mob.add(caja(.04, .7, .04, M.aluClaro, X + 1.8, Y_AND + .35, z + .05)); mob.add(caja(.04, .04, .44, M.aluClaro, X + 1.8, Y_AND + .7, z - .15)); }
  fijo.add(mob);
  // postes de luz
  function poste(x, z, giro) {
    const p = new THREE.Group(); p.add(cil(.07, .1, 7.2, mat({ color: 0x9aa0a3, roughness: .4, metalness: .6 }), 0, 3.6, 0, 12));
    const brazo = caja(1.6, .07, .07, mat({ color: 0x9aa0a3, roughness: .4, metalness: .6 }), .8, 7.1, 0); p.add(brazo);
    p.add(caja(.55, .1, .25, M.hierro, 1.6, 7.05, 0, { r: .03 })); p.add(caja(.45, .02, .18, M.lampara, 1.6, 6.995, 0));
    p.position.set(x, Y_AND, z); p.rotation.y = giro; return p;
  }
  fijo.add(poste(-7.5, AZ - .35, -Math.PI / 2)); fijo.add(poste(AX - .35, -7.5, 0)); fijo.add(poste(CX1 + .35, CZ1 + .35, Math.PI * .75));

  /* ---------- árboles (copas de racimos, se mecen) ---------- */
  const copas = [];
  function arbol(x, z, s = 1, tono = 0) {
    const a = new THREE.Group(), h = 2.3 * s;
    a.add(cil(.09 * s, .14 * s, h, M.tronco, 0, h / 2, 0, 8));
    // alcorque (cuadro de tierra en el andén)
    const copa = new THREE.Group(), geos = [], col = new THREE.Color(), base = [[.13, .24, .08], [.11, .21, .09], [.16, .26, .07]][tono];
    // copa: racimos de hojas (muchos poliedros chicos, facetados) agrupados en 5 o 6 masas
    const masas = []; for (let j = 0; j < 6; j++) masas.push([en(-.85, .85) * s, en(.3, 1.6) * s, en(-.85, .85) * s, en(.55, .85) * s]);
    for (let i = 0; i < 130; i++) {
      const [mx, my, mz, mr] = masas[i % masas.length], th = az() * 6.28, ph = Math.acos(en(-1, 1)), rr = mr * Math.cbrt(az());
      const cx = mx + Math.sin(ph) * Math.cos(th) * rr, cy = my + Math.cos(ph) * rr * .8, cz = mz + Math.sin(ph) * Math.sin(th) * rr;
      const r = en(.2, .34) * s, gg = new THREE.IcosahedronGeometry(r, 1), p = gg.attributes.position, nn = gg.attributes.normal;
      gg.rotateX(az() * 3); gg.rotateY(az() * 3);
      for (let k = 0; k < p.count; k++) { const j = 1 + (az() - .5) * .3; p.setXYZ(k, p.getX(k) * j + cx, p.getY(k) * .8 * j + cy + h * .85, p.getZ(k) * j + cz);
        // normal que mezcla la del racimo con la de la masa: la copa se sombrea como un volumen redondo y blando
        const ox = cx - mx + nn.getX(k) * r, oy = cy - my + nn.getY(k) * r, oz = cz - mz + nn.getZ(k) * r, l = Math.hypot(ox, oy, oz) || 1; nn.setXYZ(k, nn.getX(k) * .45 + ox / l * .55, nn.getY(k) * .45 + oy / l * .55, nn.getZ(k) * .45 + oz / l * .55); }
      const c = new Float32Array(p.count * 3), luz = (cy + (cx + cz) * .3) / (2.2 * s), v = (az() - .5) * .22;
      for (let k = 0; k < p.count; k++) { const l = .55 + .6 * Math.max(0, Math.min(1, luz)) + v;
        col.setRGB(base[0] * l, base[1] * l * (1 + v * .4), base[2] * l); c[k * 3] = col.r; c[k * 3 + 1] = col.g; c[k * 3 + 2] = col.b; }
      gg.setAttribute('color', new THREE.BufferAttribute(c, 3)); geos.push(gg.index ? gg.toNonIndexed() : gg);
    }
    const me = new THREE.Mesh(geo.BufferGeometryUtils.mergeGeometries(geos), M_COPA); me.castShadow = me.receiveShadow = true; copa.add(me);
    copa.position.y = 0; a.add(copa); copas.push({ o: copa, f: az() * 6.28, v: .7 + az() * .4 });
    a.position.set(x, Y_AND, z); return a;
  }
  const arboles = new THREE.Group();
  for (const [x, z, s, t] of [[-8.6, AZ - .8, 1.05, 0], [-15.5, AZ - .8, 1.15, 1], [-22, AZ - .8, 1, 2], [AX - .8, -9, 1.1, 1], [AX - .8, -16, 1, 0], [AX - .8, -23, 1.15, 2],
    [CX1 + 4.5, CZ1 + 5.5, 1.35, 0], [CX1 + 9.5, CZ1 + 4.8, 1.2, 2], [CX1 + 6, CZ1 + 10.5, 1.3, 1], [-6, CZ1 + 5.2, 1.25, 1], [-13, CZ1 + 5, 1.15, 0], [CX1 + 5.2, -6, 1.2, 2], [CX1 + 5.4, -14, 1.3, 0]])
    arboles.add(arbol(x, z, s, t));
  for (const [x, z] of [[-8.6, AZ - .8], [-15.5, AZ - .8], [-22, AZ - .8], [AX - .8, -9], [AX - .8, -16], [AX - .8, -23]])
    fijo.add(caja(1.0, .02, 1.0, M.tierra, x, Y_AND + .005, z, { sombra: false }));

  /* ---------- carros (mismo modelo que los turismos de Sim RCD, simrcd/js/vehiculos.js, traído aquí) ----------
     Carrocería de perfiles redondeados extruidos con bisel, vidrios que reflejan un cielo exterior, llantas con banda de
     rodadura y rin con rayos, faros, stops, placas de Bogotá, espejos y sombra de contacto. */
  const PI = Math.PI, MOV = !!K.MOVIL, SEG = MOV ? { lat: 16, curva: 6, bisel: 2 } : { lat: 30, curva: 12, bisel: 3 };
  const ENV_EXT = (() => {
    if (MOV || !K.motor || !K.motor.renderer) return env;
    try {
      const s = new THREE.Scene(), gen = new THREE.PMREMGenerator(K.motor.renderer);
      s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec3 vP; void main(){ float y = vP.y;
          vec3 cen = vec3(.5, .64, .86), hor = vec3(1.1, 1.1, 1.08), sue = vec3(.42, .4, .36);
          vec3 c = y > 0. ? mix(hor, cen, pow(smoothstep(0., .85, y), .55)) : mix(vec3(.66, .65, .62), sue, smoothstep(0., .22, -y));
          c += vec3(.3, .27, .22) * pow(max(dot(vP, normalize(vec3(.55, .6, .4))), 0.), 10.);
          float nb = sin(vP.x * 9. + sin(vP.z * 7.) * 2.) * sin(vP.z * 8. + vP.y * 5.) * .5 + .5;
          c = mix(c, vec3(1.3, 1.3, 1.28), smoothstep(.55, .85, nb) * smoothstep(.08, .3, y) * (1. - smoothstep(.75, .95, y)) * .8);
          gl_FragColor = vec4(c, 1.); }` })));
      const ed = new THREE.MeshBasicMaterial({ color: 0x6d6a66 }), ar = new THREE.MeshBasicMaterial({ color: 0x3f4a35 });
      for (let i = 0; i < 46; i++) {
        const a = i / 46 * PI * 2 + Math.sin(i * 3.7) * .05, d = 34 + Math.sin(i * 5.1) * 6, alto = 2 + Math.abs(Math.sin(i * 2.3)) * 9, arb = i % 3 === 1;
        const b = new THREE.Mesh(arb ? new THREE.SphereGeometry(2.4, 10, 6) : new THREE.BoxGeometry(5 + Math.abs(Math.sin(i)) * 6, alto, 5), arb ? ar : ed);
        b.position.set(Math.cos(a) * d, arb ? .8 : alto / 2 - 1.2, Math.sin(a) * d); b.lookAt(0, b.position.y, 0); s.add(b);
      }
      const t = gen.fromScene(s, 0, .1, 200).texture; gen.dispose(); return t;
    } catch (e) { return env; }
  })();
  /* con cámara ortográfica un panel plano refleja un solo color: se dobla un poco la normal según la posición */
  function curvar(m, A) {
    if (MOV) return m;
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCurW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCurW = (modelMatrix * vec4(position, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCurW;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec3 cw = vCurW * 1.3;
          vec3 curP = (viewMatrix * vec4(sin(cw.x * 1.7 + cw.z * 1.1) + .5 * sin(cw.x * 4.1 - cw.y * 3.), sin(cw.y * 2.3 + cw.x * .7) * .6, cos(cw.z * 1.9 - cw.y * 1.3) + .5 * cos(cw.z * 3.7 + cw.x * 2.9), 0.)).xyz * ${A.toFixed(3)};
          normal = normalize(normal + curP);`)
        .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\nclearcoatNormal = normalize(clearcoatNormal + curP);');
    };
    m.customProgramCacheKey = () => 'edCurvar' + A; return m;
  }
  const fisico = p => MOV ? new THREE.MeshStandardMaterial({ color: p.color, roughness: p.roughness, metalness: p.metalness, map: p.map || null, envMap: env })
    : new THREE.MeshPhysicalMaterial({ envMap: ENV_EXT, envMapIntensity: 1.15, ...p });
  const metalV = p => new THREE.MeshStandardMaterial({ roughness: .4, metalness: .6, envMap: ENV_EXT, envMapIntensity: 1.1, ...p });
  const PINT = new Map();
  function pintura(color, metal = null) {
    if (PINT.has(color)) return PINT.get(color);
    const c = new THREE.Color(color), hsl = {}; c.getHSL(hsl); const met = metal ?? (hsl.s < .25 && hsl.l > .15 && hsl.l < .8 ? .55 : .12);
    const m = curvar(fisico({ color, metalness: met, roughness: .36, clearcoat: .6, clearcoatRoughness: .12 }), .16); PINT.set(color, m); return m;
  }
  const VC = {
    vid: curvar(fisico({ color: 0x26343e, metalness: .08, roughness: .04, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.5, specularIntensity: 1 }), .38),
    cromo: metalV({ color: 0xeef1f3, roughness: .14, metalness: .92, envMapIntensity: 1.3 }), alum: metalV({ color: 0xc9ced2, roughness: .26, metalness: .85 }),
    negro: metalV({ color: 0x1d1f21, roughness: .5, metalness: .1, envMapIntensity: .8 }), plast: metalV({ color: 0x2a2c2e, roughness: .74, metalness: 0, envMapIntensity: .6 }),
    chasis: metalV({ color: 0x25282a, roughness: .5, metalness: .55 }),
    faro: mat({ color: 0xf2f1ea, emissive: 0xfff1cf, emissiveIntensity: .45, roughness: .08, metalness: .3 }), ambar: mat({ color: 0xe89a2a, emissive: 0xff9a22, emissiveIntensity: .25, roughness: .2 }),
  };
  const texLlanta = (() => { let t = null; return bandas => t || (t = lienzo(512, 64, (g, w, h) => {
    g.fillStyle = '#2c2d2f'; g.fillRect(0, 0, w, h);
    for (const v of [.05, .95]) { g.fillStyle = '#38393b'; g.fillRect(0, v * h - 1, w, 2); }
    g.fillStyle = '#363739'; for (const v of [.12, .82]) for (let i = 0; i < 2; i++) { const x0 = (i * .5 + .08) * w; for (let k = 0; k < 9; k++) g.fillRect(x0 + k * 9, v * h, 6, 3); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${90 + az() * 30},${82 + az() * 20},70,${.04 + az() * .05})`; g.fillRect(az() * w, az() * h, 2 + az() * 6, 1 + az() * 2); }
    for (const [v0, v1] of bandas) { const y0 = v0 * h, y1 = v1 * h; g.fillStyle = '#1b1c1d'; g.fillRect(0, y0, w, y1 - y0);
      g.fillStyle = '#0d0d0e'; for (let i = 0; i < 40; i++) { const x = i * w / 40; g.fillRect(x, y0, 3, (y1 - y0) * .42); g.fillRect(x + w / 80, y0 + (y1 - y0) * .58, 3, (y1 - y0) * .42); }
      g.fillRect(0, (y0 + y1) / 2 - 1, w, 2); } })); })();
  function arco(cx, cy, R, y0, n = 12) {
    const a = Math.asin(Math.max(-1, Math.min(1, (y0 - cy) / R))), out = [];
    for (let i = 0; i <= n; i++) { const t = PI - a - (PI - 2 * a) * i / n; out.push([cx + Math.cos(t) * R, cy + Math.sin(t) * R, 0]); }
    return out;
  }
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
  function perfil(pts, ancho, m, bisel = .06) {
    const prof = Math.max(.002, ancho - 2 * bisel);
    const gg = new THREE.ExtrudeGeometry(forma(pts), { depth: prof, bevelEnabled: bisel > 0, bevelThickness: bisel, bevelSize: bisel, bevelOffset: -bisel, bevelSegments: SEG.bisel, curveSegments: SEG.curva });
    gg.translate(0, 0, -prof / 2); const me = new THREE.Mesh(gg, m); me.castShadow = me.receiveShadow = true; return me;
  }
  function barra(x1, y1, x2, y2, z, gr, w, m, fuera = 0) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = dy / L, ny = -dx / L;
    const me = caja(L, gr, w, m, (x1 + x2) / 2 + nx * fuera, (y1 + y2) / 2 + ny * fuera, z); me.rotation.z = Math.atan2(dy, dx); return me;
  }
  const lamina = (w, h, m, x, y, z, rotY = 0) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); me.position.set(x, y, z); me.rotation.y = rotY; return me; };
  function unir(gs) { const pos = [], nor = []; for (const q of gs) { const ng = q.index ? q.toNonIndexed() : q; pos.push(...ng.attributes.position.array); nor.push(...ng.attributes.normal.array); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return q; }
  const GEOR = new Map();
  function geoRueda(r, a) {
    const k = r + '|' + a; if (GEOR.has(k)) return GEOR.get(k);
    const ri = r * .66, V2 = (x, y) => new THREE.Vector2(x, y), h = a / 2;
    const pts = [V2(ri, -h * .9), V2(r * .86, -h), V2(r * .97, -h * .8), V2(r, -h * .48), V2(r, h * .48), V2(r * .97, h * .8), V2(r * .86, h), V2(ri, h * .9)];
    const llanta = new THREE.LatheGeometry(pts, SEG.lat); llanta.rotateX(PI / 2);
    const rin = new THREE.LatheGeometry([V2(.001, -h * .5), V2(ri * .96, -h * .5), V2(ri * .96, h * .62), V2(ri * 1.03, h * .8), V2(ri * .9, h * .74), V2(ri * .8, h * .5), V2(ri * .32, h * .6), V2(ri * .2, h * .82), V2(.001, h * .86)], SEG.lat); rin.rotateX(PI / 2);
    const hs = [];
    for (let i = 0; i < 5; i++) { const t = i / 5 * PI * 2, b = new THREE.BoxGeometry(ri * .3, ri * .2, .02); b.rotateZ(t); b.translate(Math.cos(t) * ri * .58, Math.sin(t) * ri * .58, h * .58); hs.push(b);
      const p = new THREE.CylinderGeometry(ri * .035, ri * .035, .03, 6); p.rotateX(PI / 2); p.translate(Math.cos(t + .3) * ri * .27, Math.sin(t + .3) * ri * .27, h * .78); hs.push(p); }
    const out = { llanta, rin, huecos: unir(hs), ml: mat({ map: texLlanta([[3 / 7, 4 / 7]]), color: 0xffffff, roughness: .9 }) }; GEOR.set(k, out); return out;
  }
  function rueda(r, a, lado) {
    const G = geoRueda(r, a), piv = new THREE.Group(), giro = new THREE.Group(), lad = new THREE.Group(); piv.add(giro); giro.add(lad); if (lado < 0) lad.rotation.y = PI;
    for (const [q, m] of [[G.llanta, G.ml], [G.rin, VC.alum], [G.huecos, VC.negro]]) { const me = new THREE.Mesh(q, m); me.castShadow = me.receiveShadow = true; lad.add(me); }
    return { piv, giro };
  }
  const suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function ahusar(grp, s) {
    const e = .01;
    grp.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position, nr = o.geometry.attributes.normal;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = s(x, y);
        const kx = (s(x + e, y) - s(x - e, y)) / (2 * e), ky = (s(x, y + e) - s(x, y - e)) / (2 * e); p.setZ(i, z * k);
        if (nr) { const nz = nr.getZ(i), a = nr.getX(i) - nz * z * kx / k, b = nr.getY(i) - nz * z * ky / k, c = nz / k, L = Math.hypot(a, b, c) || 1; nr.setXYZ(i, a / L, b / L, c / L); } }
      p.needsUpdate = true; if (nr) nr.needsUpdate = true; o.geometry.computeBoundingSphere(); });
  }
  /* sombra de contacto: un plano con un rectángulo redondeado desenfocado (también para mesas y sillas del café) */
  const TX_SOMBRA = lienzo(128, 128, (q, w, h) => { q.clearRect(0, 0, w, h); q.filter = 'blur(14px)'; q.fillStyle = '#000';
    const r = 18, x0 = 22, y0 = 22, x1 = w - 22, y1 = h - 22; q.beginPath(); q.moveTo(x0 + r, y0); q.arcTo(x1, y0, x1, y1, r); q.arcTo(x1, y1, x0, y1, r); q.arcTo(x0, y1, x0, y0, r); q.arcTo(x0, y0, x1, y0, r); q.fill(); });
  TX_SOMBRA.colorSpace = THREE.NoColorSpace;
  const GEO_SOMBRA = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), MSOM = new Map();
  function sombra(par, x, y, z, l, a, op, rot = 0) {
    const k = op.toFixed(2); if (!MSOM.has(k)) MSOM.set(k, new THREE.MeshBasicMaterial({ map: TX_SOMBRA, color: 0x000000, transparent: true, opacity: op, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    const s = new THREE.Mesh(GEO_SOMBRA, MSOM.get(k)); s.scale.set(l, 1, a); s.position.set(x, y, z); s.rotation.y = rot;
    s.castShadow = s.receiveShadow = false; s.renderOrder = 1; s.userData.sinAO = true; s.userData.noFundir = true; par.add(s); return s;
  }
  const LETRAS = 'BCDFGHJKLMNPRSTVWXYZ';
  function placa(n, publica) {
    const k = n % 9, t = LETRAS[(k * 7 + 3) % 20] + LETRAS[(k * 11 + 5) % 20] + LETRAS[(k * 3 + 1) % 20] + ' ' + String(100 + (k * 137) % 900);
    return mat({ map: tex.texTexto('placa-' + t + publica, 256, 128, publica ? '#f3f3ef' : '#f2c312', [{ t, s: 62, y: 56, c: '#151515', b: true }, { t: 'BOGOTÁ D.C.', s: 20, y: 106, c: '#151515', b: true }], { borde: '#151515' }), roughness: .45, metalness: .2 });
  }
  let NCAR = 0;
  /* turismo: 'sedan', 'hatch', 'suv' o 'taxi'. Mira hacia +x (local); devuelve { R, ruedas, stop } */
  function turismo(tipo, color) {
    const n = ++NCAR, taxi = tipo === 'taxi', R = new THREE.Group(), carro = new THREE.Group(), F = new THREE.Group(), ruedas = [];
    const P = {
      sedan: { Lg: 4.3, r: .33, Ra: .4, yb: .25, capo: .76, cint: .98, techo: 1.45, cowl: .98, t0: -.02, t1: -.9, lun: -1.62, xf: 1.36, xr: -1.34, cola: 'baul' },
      hatch: { Lg: 4.3, r: .33, Ra: .4, yb: .25, capo: .8, cint: 1.0, techo: 1.5, cowl: 1.02, t0: .1, t1: -1.6, lun: -2.02, xf: 1.38, xr: -1.36, cola: 'porton' },
      suv: { Lg: 4.3, r: .37, Ra: .46, yb: .36, capo: .98, cint: 1.13, techo: 1.68, cowl: 1.08, t0: .3, t1: -1.72, lun: -2.04, xf: 1.38, xr: -1.36, cola: 'porton' },
      taxi: { Lg: 4.0, r: .31, Ra: .38, yb: .24, capo: .78, cint: .98, techo: 1.5, cowl: .84, t0: .02, t1: -1.5, lun: -1.88, xf: 1.26, xr: -1.22, cola: 'porton' },
    }[tipo];
    const { Lg, r, Ra, yb, capo, cint, techo, cowl, t0, t1, lun, xf, xr } = P, W = 1.78, h = Lg / 2, porton = P.cola === 'porton', suv = tipo === 'suv';
    const pin = pintura(color, taxi ? .05 : null), stop = mat({ color: 0x7a1010, emissive: 0xff2414, emissiveIntensity: .2, roughness: .25 }).clone(), rev = mat({ color: 0xdcdcdc, roughness: .2 });
    const cola = porton ? [[lun - .02, cint + .02, .04], [-h + .03, cint - .04, .14], [-h - .01, capo - .06, .14]] : [[lun, cint + .03, .04], [-h + .12, cint + .01, .22], [-h - .01, capo - .1, .12]];
    F.add(perfil([[-h + .05, yb + .08, .08], ...arco(xr, r, Ra, yb), ...arco(xf, r, Ra, yb), [h - .05, yb + .05, .08], [h + .02, capo - .26, .12], [h - .03, capo - .02, .18],
      [cowl + .35, cint - .05, .7], [cowl, cint, .04], ...cola], W, pin, .14));
    const gh = [[cowl - .02, cint - .01], [t0, techo, .16], [t1, techo, .16], [porton ? -h + .1 : lun, porton ? cint + .02 : cint, 0]];
    F.add(perfil([[gh[0][0], gh[0][1], 0], gh[1], gh[2], [gh[3][0], gh[3][1], 0]], W - .26, VC.vid, .1));
    F.add(perfil([[gh[1][0] + .12, techo - .07, 0], [gh[1][0] - .02, techo + .03, .08], [gh[2][0] + .02, techo + .03, .08], [gh[2][0] - .1, techo - .07, 0]], W - .23, pin, .05));
    for (const l of [-1, 1]) {
      const z = l * ((W - .26) / 2 - .004), zs = l * (W / 2 + .001), xb = (t0 + t1) / 2 + (porton ? .25 : .05);
      F.add(barra(gh[0][0] - .02, gh[0][1] + .02, gh[1][0], gh[1][1], z, .06, .05, pin));
      F.add(caja(.09, techo - cint, .05, VC.negro, xb, (techo + cint) / 2, z));
      if (porton) { F.add(barra(t1, techo - .02, gh[3][0] + .02, gh[3][1] + .04, z, .26, .05, pin, -.1)); F.add(caja(.06, techo - cint, .05, VC.negro, (xb + t1) / 2 - .1, (techo + cint) / 2, z)); }
      else F.add(barra(gh[2][0] + .02, gh[2][1] - .02, gh[3][0] + .06, gh[3][1] + .03, z, .2, .05, pin, -.07));
      F.add(caja(gh[0][0] - gh[3][0] - .1, .04, .05, VC.negro, (gh[0][0] + gh[3][0]) / 2, cint + .02, z));
      for (const x of [cowl - .04, xb, porton ? xr + .55 : -1.48]) F.add(caja(.012, cint - yb - .2, .012, VC.negro, x, (cint + yb + .2) / 2, zs));
      for (const x of [xb + .45, xb - .55]) F.add(caja(.14, .03, .02, taxi ? VC.negro : VC.cromo, x, cint - .12, l * (W / 2 + .006)));
      F.add(caja(.16, .1, .2, pin, cowl - .14, cint + .07, l * (W / 2 + .07), { r: .04 })); F.add(caja(.07, .05, .1, VC.negro, cowl - .1, cint + .02, l * (W / 2 - .02)));
      F.add(caja(xf - xr - Ra * 2 - .1, .09, .02, suv ? VC.plast : VC.negro, (xf + xr) / 2, yb + .1, l * (W / 2 - .005)));
      if (suv) for (const x of [xf, xr]) F.add(perfil(arco(x, r, Ra + .06, yb, 12).concat(arco(x, r, Ra, yb + .01, 12).reverse()), .08, VC.plast, .02).translateZ(l * (W / 2 - .03)));
      F.add(caja(.1, .1, .42, VC.faro, h - .07, capo - .12, l * .58, { r: .04 })); F.add(caja(.06, .022, .36, VC.faro, h - .04, capo - .2, l * .6));
      F.add(caja(.08, .12, .4, stop, -h + .03, cint - .1, l * .6, { r: .04 }));
      F.add(caja(.07, .06, .12, rev, -h + .02, capo - .18, l * .5, { r: .02 }));
      F.add(caja(.1, .05, .08, VC.ambar, h - .1, yb + .2, l * .72, { r: .02 }));
    }
    F.add(caja(.06, .14, .7, VC.negro, h - .01, capo - .24, 0, { r: .04 })); F.add(caja(.04, .05, .14, VC.cromo, h + .025, capo - .23, 0));
    F.add(caja(.06, .1, 1.0, VC.plast, h, yb + .12, 0, { r: .03 })); F.add(caja(.07, .1, 1.2, VC.plast, -h + .02, yb + .16, 0, { r: .03 }));
    F.add(caja(Lg - .5, .12, W - .24, VC.chasis, 0, yb, 0));
    for (const x of [xf, xr]) F.add(perfil(arco(x, r, Ra - .005, yb + .02, 10).concat(arco(x, r, Ra - .07, yb + .02, 10).reverse()), W - .06, VC.plast, 0));
    const pl = placa(n, taxi); F.add(lamina(.34, .17, pl, h + .035, yb + .3, 0, PI / 2)); F.add(lamina(.34, .17, pl, -h - .03, capo - .05, 0, -PI / 2));
    if (suv) for (const l of [-1, 1]) F.add(caja(-t1 + t0 - .2, .05, .05, VC.negro, (t0 + t1) / 2, techo + .06, l * .6));
    if (!suv && !taxi) F.add(caja(.4, .04, .05, VC.negro, -.5, techo + .04, 0, { r: .02 }));
    if (taxi) {
      const mt = mat({ map: tex.texTexto('taxi-techo', 256, 96, '#f6f4ea', [{ t: 'TAXI', s: 60, y: 50, c: '#151515', b: true }], { borde: '#151515' }), roughness: .4, emissive: 0x333322 });
      F.add(caja(.44, .14, .2, mat({ color: 0xf6f4ea, roughness: .4 }), -.7, techo + .1, 0, { r: .04 }));
      F.add(lamina(.42, .13, mt, -.7, techo + .1, .102)); F.add(lamina(.42, .13, mt, -.7, techo + .1, -.102, PI));
      const cu = mat({ map: lienzo(128, 16, (q, w, hh) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { q.fillStyle = (i + j) % 2 ? '#141414' : '#f2c21b'; q.fillRect(i * 8, j * 8, 8, 8); } }), roughness: .4 });
      for (const l of [-1, 1]) F.add(lamina(Lg * .6, .08, cu, -.1, cint - .24, l * (W / 2 + .004), l > 0 ? 0 : PI));
    }
    const fijoC = fundir(F); carro.add(fijoC);
    ahusar(fijoC, (x, y) => (1 - .15 * suave(cint - .02, techo, y)) * (1 - .1 * Math.pow(suave(h - .62, h + .03, Math.abs(x)), 1.4)));
    for (const [x, z] of [[xf, .76], [xf, -.76], [xr, .76], [xr, -.76]]) { const w = rueda(r, suv ? .23 : .21, z < 0 ? -1 : 1); w.piv.position.set(x, r, z); R.add(w.piv); ruedas.push({ giro: w.giro, r }); }
    R.add(carro); R.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    sombra(R, (xf + xr) / 2, .035, 0, (xf - xr) + 1.7, 2.3, .58);
    for (const x of [xf, xr]) for (const z of [.76, -.76]) { sombra(R, x, .036, z, r * 2.1, .5, .5); }
    return { R, ruedas, stop, carro, largo: Lg };
  }
  const carros = new THREE.Group();
  // parqueados junto al sardinel: el taxi en la calle y una camioneta blanca en la carrera
  const pTaxi = turismo('taxi', 0xe8b51e); pTaxi.R.position.set(-10.5, Y_CALLE + .05, AZ + .98); pTaxi.R.rotation.y = PI; carros.add(pTaxi.R);
  const pSuv = turismo('suv', 0xecebe6); pSuv.R.position.set(AX + .98, Y_CALLE + .05, -12.5); pSuv.R.rotation.y = -PI / 2; carros.add(pSuv.R);
  /* tráfico: tres carros que pasan en loop (calle en los dos sentidos y la carrera hacia -z). Frenan antes de cada cebra,
     esperan un momento y siguen; nadie entra al cruce si otro carro va por él. */
  const XC = (CX0 + CX1) / 2, ZC = (CZ0 + CZ1) / 2;
  const rutas = [
    { tipo: 'sedan', color: 0x6b2426, dir: [-1, 0], fijo: ZC - .6, desde: 46, paro: CX1 + 3.6 + 2.2 },     // calle hacia -x (carril de este lado)
    { tipo: 'hatch', color: 0x22303f, dir: [1, 0], fijo: ZC + 1.7, desde: -46, paro: CX0 - 3.6 - 2.2 },      // calle hacia +x
    { tipo: 'taxi', color: 0xe8b51e, dir: [0, -1], fijo: XC + 1.7, desde: 46, paro: CZ1 + 3.6 + 2.2 },       // carrera hacia -z
  ];
  const trafico = rutas.map((ru, i) => {
    const c = turismo(ru.tipo, ru.color); carros.add(c.R);
    c.R.rotation.y = ru.dir[0] > 0 ? 0 : ru.dir[0] < 0 ? PI : PI / 2;
    return { ...ru, c, pos: [30, -14, 34][i], v: 6, espera: 0, paso: false };
  });
  const enCruce = q => { const x = q.dir[0] ? q.pos : q.fijo, z = q.dir[0] ? q.fijo : q.pos; return x > CX0 - 2.6 && x < CX1 + 2.6 && z > CZ0 - 2.6 && z < CZ1 + 2.6; };
  function moverTrafico(dt) {
    for (const q of trafico) {
      const sg = q.dir[0] || q.dir[1], falta = (q.paro - q.pos) * sg;   // metros hasta la línea de pare (positivo: antes)
      let vObj = 7.5;
      if (!q.paso && falta > -.1) {
        if (falta < 9) vObj = Math.max(0, 7.5 * Math.sqrt(Math.max(0, falta) / 9));
        if (falta < .35) { vObj = 0; q.espera += dt; if (q.espera > 1.4 && !trafico.some(o => o !== q && (o.ocupa || enCruce(o)))) { q.paso = q.ocupa = true; q.espera = 0; } }
      }
      const a = vObj > q.v ? 2.6 : 5.5; q.v += Math.max(-a * dt, Math.min(a * dt, vObj - q.v));
      q.pos += sg * q.v * dt;
      if (sg * q.pos > 46) { q.pos = -sg * 46; q.paso = false; }
      if (q.ocupa && falta < -20) q.ocupa = false;      // ya salió del cruce
      const x = q.dir[0] ? q.pos : q.fijo, z = q.dir[0] ? q.fijo : q.pos;
      q.c.R.position.set(x, Y_CALLE + .05, z);
      for (const w of q.c.ruedas) w.giro.rotation.z -= q.v * dt / w.r;
      q.c.stop.emissiveIntensity = vObj < q.v - .05 || q.v < .1 ? 1.4 : .2;
      q.c.carro.rotation.z = (vObj < q.v - .1 ? -.012 : vObj > q.v + .1 ? .008 : 0) * .8 + q.c.carro.rotation.z * .2;   // cabeceo al frenar y arrancar
    }
  }
  moverTrafico(0);
  // sombras de contacto de las mesas y sillas de afuera del café (se asientan en el andén)
  for (const [x, z] of [[-2.6, Z + .95], [.4, Z + .95]]) {
    sombra(carros, x, Y_AND + .004, z, .95, .95, .55); sombra(carros, x, Y_AND + .005, z, .45, .45, .5);
    for (const dx of [-.55, .55]) sombra(carros, x + dx, Y_AND + .004, z, .62, .62, .52);
  }
  g.add(carros);
  g.add(cerrar(fijo)); g.add(arboles);
  // las fachadas y la cubierta van dentro del grupo (edificio-armar.js solo agrega el grupo a la escena y les cambia la visibilidad)
  for (const p of pisos) g.add(p); g.add(techo);

  /* ---------- el barrio sostenible del final (oculto): lo que Maat les regala a los vecinos con la fuerza del ganador ----------
     Techos verdes con huertas, paneles solares y tanques de agua lluvia; jardineras y jardines verticales; puntos ecológicos,
     huerta comunitaria, árboles nuevos y ciclorruta. Cada pieza es un bloque fundido que crece desde su base cuando la onda
     de la cinemática pasa por su distancia al edificio (juego.js). */
  const barrio = new THREE.Group(); barrio.visible = false;
  const BP = [];
  const MB = {
    tanqueLluvia: mat({ color: 0x4f86b8, roughness: .45 }), tapaLluvia: mat({ color: 0x2f5678, roughness: .5 }),
    lechuga: mat({ color: 0x7cbc4a, roughness: .8 }), tomate: mat({ color: 0xd8402e, roughness: .55 }), zanahoria: mat({ color: 0xe38a2c, roughness: .7 }),
    cBlanca: mat({ color: 0xf1f1ec, roughness: .45 }), cNegra: mat({ color: 0x2a2c2e, roughness: .5 }), cVerde: mat({ color: 0x3f8f45, roughness: .5 }), cRoja: mat({ color: 0xc8323a, roughness: .5 }),
    letrero: mat({ color: 0x6f8a52, roughness: .55 }),
    cicla: mat({ color: 0x3f9a58, roughness: .7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    compost: mat({ color: 0x5a4632, roughness: .8 }),
  };
  /* una pieza: build agrega mallas en coordenadas del mundo; se funde y se corre al ancla para que crezca desde ahí */
  function pieza(build, ax, ay, az2, modo = 's', dur = null) {
    const gr = new THREE.Group(); build(gr);
    const f = fundir(gr); for (const me of f.children) me.geometry.translate(-ax, -ay, -az2);
    f.position.set(ax, ay, az2); f.scale.setScalar(1e-4); barrio.add(f);
    BP.push({ o: f, d: Math.hypot(ax, az2), modo, dur });
  }
  const techoVerde = (gr, x0, x1, z0, z1, y) => {
    gr.add(caja(x1 - x0, .1, z1 - z0, M.pasto, (x0 + x1) / 2, y + .05, (z0 + z1) / 2, { sombra: false }));
    const n = Math.round((x1 - x0) * (z1 - z0) / 2.2);
    for (let i = 0; i < n; i++) { const h = en(.12, .32); gr.add(caja(en(.22, .4), h, en(.22, .4), HOJAS(), en(x0 + .3, x1 - .3), y + .1 + h / 2, en(z0 + .3, z1 - .3), { r: .06 })); }
  };
  /* huerta: camas de madera con tierra; lechugas, tomateras con tomates y zanahorias */
  const huerta = (gr, x, z, camas, y, largo = 2.2) => {
    for (let i = 0; i < camas; i++) { const zc = z + i * 1.05;
      gr.add(caja(largo, .34, .72, M.madera, x, y + .17, zc, { r: .02 })); gr.add(caja(largo - .1, .04, .62, M.tierra, x, y + .34, zc, { sombra: false }));
      for (let s = -largo / 2 + .2; s < largo / 2 - .1; s += .28) for (const dz of [-.15, .15]) {
        const k = (i + Math.round(s * 4)) % 3, px = x + s + en(-.03, .03), pz = zc + dz;
        if (k === 0) gr.add(caja(.2, .16, .2, MB.lechuga, px, y + .44, pz, { r: .08 }));
        else if (k === 1) { gr.add(caja(.16, .34, .16, M.hoja2, px, y + .53, pz, { r: .07 })); for (let t = 0; t < 3; t++) gr.add(caja(.07, .07, .07, MB.tomate, px + en(-.07, .07), y + .45 + az() * .25, pz + en(-.07, .07), { r: .03 })); }
        else { gr.add(caja(.1, .2, .1, M.hoja, px, y + .48, pz, { r: .04 })); gr.add(caja(.05, .05, .05, MB.zanahoria, px, y + .37, pz, { r: .02 })); }
      } }
  };
  /* paneles solares inclinados hacia la calle, con patas de aluminio */
  const paneles = (gr, x0, z, n, y, paso = 1.08) => {
    for (let i = 0; i < n; i++) { const x = x0 + i * paso, p = new THREE.Group(); p.position.set(x, y + .55, z); p.rotation.x = -.5;
      p.add(caja(1.0, .045, 1.55, M.panel, 0, 0, 0, { r: .01 })); p.add(caja(1.04, .05, .04, M.aluClaro, 0, -.01, .78)); p.add(caja(1.04, .05, .04, M.aluClaro, 0, -.01, -.78));
      for (let k = 1; k < 4; k++) p.add(caja(.012, .05, 1.5, M.aluClaro, -.5 + k * .25, .005, 0));
      gr.add(p); gr.add(caja(.05, .5, .05, M.aluClaro, x - .42, y + .25, z + .5)); gr.add(caja(.05, .5, .05, M.aluClaro, x + .42, y + .25, z + .5));
      gr.add(caja(.05, .95, .05, M.aluClaro, x - .42, y + .47, z - .5)); gr.add(caja(.05, .95, .05, M.aluClaro, x + .42, y + .47, z - .5)); }
  };
  const tanqueLluvia = (gr, x, y, z, h = 1.1, r = .45) => {
    gr.add(cil(r, r, h, MB.tanqueLluvia, x, y + h / 2, z, 24)); gr.add(cil(r + .03, r + .03, .07, MB.tapaLluvia, x, y + h + .035, z, 24));
    for (const k of [.3, .7]) gr.add(cil(r + .012, r + .012, .04, MB.tapaLluvia, x, y + h * k, z, 24));
    gr.add(cil(.05, .05, .2, M.aluClaro, x, y + .12, z + r + .08, 8));
  };
  const bajante = (gr, x, z, y0, y1) => { gr.add(cil(.055, .055, y1 - y0, M.aluClaro, x, (y0 + y1) / 2, z, 10)); };
  /* punto ecológico de barrio: blanca, negra, verde y roja (posconsumo), con su letrero verde */
  const puntoEco = (gr, x, z, rot) => {
    const p = new THREE.Group(); p.position.set(x, Y_AND, z); p.rotation.y = rot;
    [MB.cBlanca, MB.cNegra, MB.cVerde, MB.cRoja].forEach((m, i) => { const px = (i - 1.5) * .56;
      p.add(caja(.5, .82, .44, m, px, .41, 0, { r: .04 })); p.add(caja(.52, .06, .46, m === MB.cBlanca ? M.alfeizar : M.remate, px, .85, 0, { r: .02 })); p.add(caja(.26, .04, .02, M.remate, px, .7, .225)); });
    p.add(caja(.06, 1.7, .06, M.aluClaro, -1.2, .85, -.1)); p.add(caja(.9, .42, .04, MB.letrero, -.8, 1.55, -.1, { r: .02 })); p.add(caja(.5, .14, .02, M.alfeizar, -.8, 1.6, -.075));
    gr.add(p);
  };
  const arbolito = (gr, x, z, s = 1) => {
    gr.add(cil(.07 * s, .11 * s, 1.9 * s, M.tronco, x, Y_AND + .95 * s, z, 8)); gr.add(caja(.9, .02, .9, M.tierra, x, Y_AND + .01, z, { sombra: false }));
    for (const [dx, dy, dz, r, m] of [[0, 2.3, 0, .85, M.hoja2], [-.45, 1.95, .2, .6, M.hoja], [.4, 2.0, -.25, .62, M.hoja3], [.1, 2.75, .1, .55, M.hoja2]]) {
      const me = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), m); me.position.set(x + dx * s, Y_AND + dy * s, z + dz * s); me.castShadow = true; gr.add(me); }
  };
  /* jardín vertical grande (culata): hojas gruesas, más tupidas abajo, con flores en los colores de Maat */
  const muroVerde = (gr, L, s0, s1, y0, y1) => {
    L.B(gr, M.hoja3, s0, s1, y0, y1, L.cara, L.cara + .05);
    for (let y = y0 + .1; y < y1 - .1; y += .26) for (let s = s0 + .1; s < s1 - .1; s += .24) {
      const k = az(), m = k < .015 ? M.florAzul : k < .03 ? M.geranio : k < .04 ? M.florBlanca : HOJAS();
      L.B(gr, m, s + en(-.04, .02), s + .26 + en(-.02, .05), y, y + .28 + az() * .08, L.cara + .04, L.cara + .14 + az() * .12, { r: .05 }); }
  };
  // ventanas de los vecinos (mismo cálculo que vecino()): jardinera bajo cada una
  const jardinerasVecino = (gr, x0, x1, z0, z1, cara, pisos, alto, vent, puerta) => {
    const L = cara === 'z' ? lado('z', z1) : lado('x', x1), a = cara === 'z' ? x0 : z0, b = cara === 'z' ? x1 : z1, n = Math.max(1, Math.round((b - a) / vent));
    for (let p = 0; p < pisos; p++) for (let i = 0; i < n; i++) {
      if (puerta && p === 0 && i === n - 1) continue;
      const s = a + (b - a) * (i + .5) / n, w = Math.min(1.3, (b - a) / n - .7); jardinera(gr, L, s - w / 2, s + w / 2, p * alto + .95 - .25);
    }
  };
  // 1 · vecino de atrás (ladrillo quemado): techo verde, huerta, paneles, tanque de lluvia con bajante y caneca en el andén
  pieza(gr => techoVerde(gr, -4.3, 4.3, -12.3, -3.8, 6.1), 0, 6.1, -8);
  pieza(gr => huerta(gr, 1.7, -11.3, 3, 6.2), 1.7, 6.2, -10.2);
  pieza(gr => paneles(gr, -3.2, -5.2, 4, 6.2), -1.6, 6.2, -5.2);
  pieza(gr => tanqueLluvia(gr, 3.5, 6.2, -5.0), 3.5, 6.2, -5.0);
  pieza(gr => { bajante(gr, 4.6, -4.05, Y_AND, 6.8); tanqueLluvia(gr, 5.05, Y_AND, -4.6, .95, .38); }, 4.8, Y_AND, -4.3, 'y');
  pieza(gr => jardinerasVecino(gr, -X, X, -12.5, -Z - .02, 'x', 2, 3.0, 2.1, false), X, 0, -8);
  // 2 · casa del tejado: paneles sobre la teja, jardineras, bajante y tanque
  pieza(gr => { const sl = new THREE.Group(); sl.position.set((-12.6 - X) / 2, 6.5, 1.25); sl.rotation.x = .38;
    for (let i = 0; i < 5; i++) { sl.add(caja(1.0, .045, 1.6, M.panel, -2.6 + i * 1.12, .07, -.2, { r: .01 })); sl.add(caja(1.04, .03, .04, M.aluClaro, -2.6 + i * 1.12, .07, .62)); }
    gr.add(sl); }, -8.55, 6.5, 1.25);
  pieza(gr => jardinerasVecino(gr, -12.6, -X - .02, -4.2, Z, 'z', 2, 2.8, 2.6, true), -8.5, 0, Z);
  pieza(gr => { bajante(gr, -12.4, Z + .1, Y_AND, 5.7); tanqueLluvia(gr, -11.95, Y_AND, Z + .55, .95, .38); }, -12.2, Y_AND, Z + .4, 'y');
  // 3 · vecino de tres pisos: techo verde, paneles, huerta, tanque y jardineras
  pieza(gr => techoVerde(gr, -23.8, -13, -4, 3.4, 8.8), -18.4, 8.8, -.3);
  pieza(gr => paneles(gr, -21.2, 2.2, 5, 8.9), -19, 8.9, 2.2);
  pieza(gr => huerta(gr, -15.2, -3.3, 3, 8.9), -15.2, 8.9, -2.2);
  pieza(gr => tanqueLluvia(gr, -13.7, 8.9, 2.5), -13.7, 8.9, 2.5);
  pieza(gr => jardinerasVecino(gr, -24, -12.8, -4.2, Z, 'z', 3, 2.9, 2.4, true), -18.4, 0, Z);
  // 4 · vecino del fondo: techo verde, dos filas de paneles, huerta y jardineras hacia la carrera
  pieza(gr => techoVerde(gr, -4.3, 4.3, -23.8, -12.9, 5.8), 0, 5.8, -18.3);
  pieza(gr => { paneles(gr, -.6, -14.4, 4, 5.9); paneles(gr, -.6, -16.4, 4, 5.9); }, 1, 5.9, -15.4);
  pieza(gr => huerta(gr, -2.2, -22.4, 3, 5.9), -2.2, 5.9, -21.3);
  pieza(gr => jardinerasVecino(gr, -X, X, -24, -12.7, 'x', 2, 2.9, 2.3, false), X, 0, -18.3);
  // 5 · culata alta: jardines verticales que trepan por sus dos caras visibles
  pieza(gr => muroVerde(gr, lado('x', -X - .02), -12.3, -4.6, 6.3, 13.2), -X, 6.3, -8.4, 'y');
  pieza(gr => muroVerde(gr, lado('z', -4.28), -13.8, -4.7, 6.1, 13.2), -9.2, 6.1, -4.3, 'y');
  pieza(gr => techoVerde(gr, -13.9, -4.6, -12.4, -4.4, 13.6), -9.2, 13.6, -8.4);
  // 6 · la calle y los parques: puntos ecológicos, huerta comunitaria con compostera, árboles nuevos y ciclorrutas
  pieza(gr => puntoEco(gr, -12.4, 5.75, 0), -12.4, Y_AND, 5.75);
  pieza(gr => puntoEco(gr, 6.85, -12.6, Math.PI / 2), 6.85, Y_AND, -12.6);
  pieza(gr => puntoEco(gr, 3.2, CZ1 + 2.0, Math.PI), 3.2, Y_AND, CZ1 + 2.0);
  pieza(gr => { huerta(gr, CX1 + 7.6, CZ1 + 7.4, 3, Y_AND + .12, 2.6); huerta(gr, CX1 + 11, CZ1 + 7.4, 3, Y_AND + .12, 2.6);
    for (let i = 0; i < 2; i++) { const x = CX1 + 13.6 + i * .9; gr.add(caja(.8, .8, .8, MB.compost, x, Y_AND + .52, CZ1 + 7.6, { r: .03 })); gr.add(caja(.84, .06, .84, M.remate, x, Y_AND + .95, CZ1 + 7.6)); } }, CX1 + 9.3, Y_AND, CZ1 + 8.4);
  for (const [x, z, s] of [[0, CZ1 + 5.6, 1.1], [-20, CZ1 + 5.4, 1.2], [-28, CZ1 + 5.8, 1], [CX1 + 5.6, 0, 1.15], [CX1 + 5.2, -21, 1.1], [CX1 + 5.8, -29, 1.2], [CX1 + 13, CZ1 + 12, 1.25], [CX1 + 2.5, CZ1 + 11, 1.1]])
    pieza(gr => arbolito(gr, x, z, s), x, Y_AND, z);
  pieza(gr => gr.add(caja(CX0 - 3.4 + 46, .01, 1.0, MB.cicla, (CX0 - 3.4 - 46) / 2, Y_CALLE + .006, CZ1 - 1.15, { sombra: false })), CX0 - 3.4, Y_CALLE, CZ1 - 1.15, 'x');
  pieza(gr => gr.add(caja(1.0, .01, CZ0 - 3.4 + 46, MB.cicla, CX1 - 1.15, Y_CALLE + .006, (CZ0 - 3.4 - 46) / 2, { sombra: false })), CX1 - 1.15, Y_CALLE, CZ0 - 3.4, 'z');
  // los lotes pelados se vuelven pradera (crece desde el edificio, por debajo de calles y andenes) y salen árboles
  pieza(gr => gr.add(plano(2 * E, 2 * E, M.pradera, 0, Y_CALLE - .006, 0)), 0, Y_CALLE, 0, 's', 6.5);
  for (const [x, z, s] of [[-30, -8, 1.3], [-34, -20, 1.2], [-26, -30, 1.35], [-12, -31, 1.2], [-2, -36, 1.3], [-20, -40, 1.1], [-38, -34, 1.25], [-31, 2, 1.15], [-8, -42, 1.2]])
    pieza(gr => arbolito(gr, x, z, s), x, Y_AND, z);
  g.add(barrio);
  /* atardecer de la cinemática: ventanas encendidas y faroles (k de 0 a 1) */
  function noche(k) {
    for (const v of VID) { v.emissive.setHex(0xffc27a); v.emissiveIntensity = k * .5; }
    M.lampara.emissiveIntensity = .6 + k * 3; for (const c of M_CAFE) c.emissiveIntensity = .42 + k * .6;
  }

  /* ---------- vida: árboles que se mecen; el remate del corte sigue a la vista ---------- */
  function animar(dt, t) {
    moverTrafico(Math.min(dt, .05));
    for (const c of copas) { c.o.rotation.z = Math.sin(t * c.v + c.f) * .012; c.o.rotation.x = Math.sin(t * c.v * .8 + c.f * 1.7) * .009; }
    // el remate oscuro va en la fachada visible de más arriba, y solo cuando se mira un piso por dentro (sin cubierta)
    let arriba = -1; pisos.forEach((p, i) => { if (p.visible) arriba = i; });
    remates.forEach((r, i) => { r.visible = !techo.visible && i === arriba; });
  }
  remates.forEach(r => { r.visible = false; });
  return { grupo: g, pisos, techo, camara: { target: [.5, 5.7, .5], tam: 19.5, zoom: 1 }, animar, barrio: { grupo: barrio, piezas: BP }, noche };
}

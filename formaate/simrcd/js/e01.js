/* ETAPA 1 · Preliminares.
   La obra arranca: reunión en el lote, llega el material, se construyen primero los puntos de almacenamiento (donde
   quedaron en el plano), luego el cerramiento, el campamento, la portería y las medidas de control, y la inducción.
   Cada residuo nace de un trabajo y una persona lo lleva a su punto. */
import { THREE, huella, quitarHuella, NAV, HUELLAS, huellaRot } from './geo.js';
import { R, hastaDia, seg, lanzar, fechaDe, fmtFecha, acelerar } from './sim.js';
import { S, txt, enBogota } from './estado.js';
import * as UI from './ui.js';
import { CTX, MUNDO } from './main.js';
import { ESC, usarEscena, VISTA } from './motor.js';
import { prepararEtapa, dialogo, momento, tareaEnCurso, tareaHecha, cierre } from './etapa.js';
import * as MO from './momentos.js';
import * as OB from './obra.js';
import { podar } from './mundo.js';
import { PUNTOS, ZONAS, CALLE, PORTON, ARBOLES_ANDEN, ARBOL_LOTE, SUMIDEROS, LOTE } from './trazado.js';
import { PROYECTO } from './docs.js';
import { sfx } from './sonido.js';

const E = () => ESC.obra;
const zona = id => ZONAS.find(z => z.id === id);
const L0 = CALLE.carriles[0];
const ENTRAR = [[-3, L0], [-9, 19.8], [-11.6, 17.2], [-12, 13]];
const SALIR_REV = [[-12, 15.6]], SALIR_FWD = [[-14, 18.6], [-17.5, L0], [-90, L0]];

export async function etapaE01() {
  const et = prepararEtapa('E01', 1, { ritmo: .05, inicio: S.inicioObra });
  usarEscena('obra'); document.getElementById('vista').style.display = 'none';
  for (const o of [...E().s.children]) if (o.userData.temporal) o.removeFromParent();
  CTX.limpiarMarcas();
  VISTA.obra.target.set(-6, 0, 6); VISTA.obra.zoom = 1.25;
  podar(E(), zona('acceso'));
  R.vel = 0; await UI.decir(et.maatilda.intro, { acciones: [{ t: 'Empezar' }] }); UI.ponerVel(1);

  /* ---------- reunión de arranque en el lote ---------- */
  const rolesReu = ['director', 'residente', 'maestro', 'sst', 'contratista', 'almacenista'];
  const G = {}; const centro = [-1, -3];
  rolesReu.forEach((r, i) => { G[r] = CTX.persona(r, -13.5 + (i % 3) * 1.4, 9 - Math.floor(i / 3) * 1.4, { rumbo: Math.PI }); });
  await Promise.all(rolesReu.map((r, i) => { const a = Math.PI * (.15 + i * .14); return G[r].ir(centro[0] + Math.cos(a) * 2.4, centro[1] + Math.sin(a) * 2.4, { mirar: centro }); }));
  CTX.foco(centro[0], centro[1] + 1, 2.2);
  await dialogo(et.reunion.dialogo, G);
  await UI.decir(et.maatilda.reunion, { ms: 5000 });
  UI.entregar('acta', 'Acta de inicio con el {registro}');
  await momento(et, 'T1', .5, g => MO.eleccion('M1', et.momentos.M1, { guiado: g }), { avance: () => avanceMontones() });
  // cada uno a lo suyo: el trabajo de obra va acelerado (vuelve a normal cuando alguien habla o el jugador decide)
  acelerar();
  const D = G.director; lanzar(async () => { await D.ir(-11, 16.4); CTX.quitarPersona(D); });
  lanzar(async () => { await G.almacenista.ir(-1.6, 8.4, { mirar: [-5, 8.4] }); G.almacenista.anim = 'mirar'; });
  lanzar(async () => { await G.residente.ir(.5, 4.5, { mirar: [-6, 8] }); });
  lanzar(async () => { await G.contratista.ir(-4, 13.2, { mirar: [-4, 15] }); });
  lanzar(async () => { await G.maestro.ir(-3, 1, { mirar: [-6, 8] }); });
  const cuadrilla = { maestro: G.maestro, wilson: CTX.persona('obrero', -7, 3, { nombre: 'Wilson' }), jhon: CTX.persona('obrero', -6, 2, { nombre: 'Jhon Fredy' }), luz: CTX.persona('obrero', -5, 3, { nombre: 'Luz Marina' }) };
  cuadrilla.wilson.n = 'Wilson'; cuadrilla.jhon.n = 'Jhon Fredy'; cuadrilla.luz.n = 'Luz Marina';
  const yo = G.residente; const sst = G.sst; const contr = G.contratista;

  /* ---------- material para los puntos (camión de estacas) ---------- */
  await hastaDia(1); tareaEnCurso('T2');
  const acopio = OB.acopioMateriales(); acopio.g.children.forEach(c => c.visible = false); E().s.add(acopio.g); const za = zona('materiales'); podar(E(), za);
  await despejar(za); huella('acopio de materiales', za.x0, za.x1, za.z0, za.z1, { grupo: 'acopio' });
  const cam = CTX.vehiculo('estacas', 42, L0, -Math.PI / 2, { rotulo: 'MATERIALES' });
  for (let i = 0; i < 5; i++) cam.extras.carga.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, .55, 1.0), new THREE.MeshStandardMaterial({ color: [0x9e9b93, 0xc9b98e, 0x9aa0a6, 0x2e6e3e, 0x8a6a4a][i], roughness: .8 })).translateX(-1.9 + i * .9).translateY(.3));
  cam.extras.carga.children.forEach(m => m.castShadow = true);
  UI.novedad('Llega el camión con bloque, cemento, teja y lámina.');
  await sst.ir(-7.4, 13.4, { mirar: [-12, 16] }); sst.anim = 'senalar';
  await cam.recorrer([...ENTRAR, [-12, 7.2]], { vmax: 5 }); sst.anim = 'quieto';
  CTX.foco(-8, 7.5, 2);
  const descargues = acopio.g.children.map((c, i) => [c, cam.extras.carga.children[i]]);
  const porteadores = [cuadrilla.wilson, cuadrilla.jhon, cuadrilla.luz];
  await Promise.all(porteadores.map(async (p, k) => {
    for (let i = k; i < descargues.length; i += 3) { const [dest, bulto] = descargues[i]; await p.ir(-9.7, 5.4 + (i % 3) * 1.1, { mirar: [-12, 7] }); p.anim = 'agachar'; await seg(.6);
      if (bulto) bulto.visible = false; const b = OB.residuo('carton'); p.cargar(b); const wp = new THREE.Vector3(); dest.getWorldPosition(wp);
      const [bx, bz] = borde(za, wp.x, wp.z); await p.ir(bx, bz, { mirar: [wp.x, wp.z] }); p.anim = 'agachar'; await seg(.5); p.soltar(); dest.visible = true; sfx('saco', { x: bx, z: bz }); }
    await p.ir(-6 + k, 4.5);
  }));
  await sst.ir(-7.4, 13.4, { mirar: [-12, 16] }); sst.anim = 'senalar';
  await cam.recorrer(SALIR_REV, { vmax: 3, reversa: true }); await cam.recorrer([[-7.5, L0 + .2]], { vmax: 2.5, reversa: true }); sst.anim = 'quieto';
  await cam.recorrer([[-30, L0], [-90, L0]], { vmax: 6 }); CTX.quitarVehiculo(cam);

  /* ---------- puntos de almacenamiento, donde quedaron en el plano ---------- */
  UI.decir(et.maatilda.puntos, { ms: 4200 });
  const fallas = et.momentos.M2.fallas; const PT = {};
  for (const def of PUNTOS) { const u = S.puntos[def.id]; await despejar(huellaRot(u.x, u.z, def.w, def.d, u.rot)); }
  for (const def of PUNTOS) { const u = S.puntos[def.id]; PT[def.id] = OB.punto(def, u, { fallas: fallas.filter(f => f.punto === def.id).map(f => f.item) }); E().s.add(PT[def.id].g); }
  MUNDO.puntos = PT;
  const resDe = { reciclables: ['bolsas', 'reciclables'], ordinarios: ['ordinario', 'ordinarios'], metales: ['tubo', 'metales'], madera: ['madera', 'madera'], peligrosos: ['pintura', 'peligrosos'], petreos: ['bloque', 'petreos'] };
  // dos cuadrillas: una al frente (aprovechables, no aprovechables, peligrosos), otra junto al acceso (metales, madera, pétreos)
  const cuadrillas = [{ gente: [cuadrilla.maestro, cuadrilla.wilson], orden: ['reciclables', 'ordinarios', 'peligrosos'] }, { gente: [cuadrilla.jhon, cuadrilla.luz], orden: ['metales', 'madera', 'petreos'] }];
  const construir = async (c) => { for (const id of c.orden) {
    const P = PT[id], u = P.u, hr = huellaRot(u.x, u.z, P.def.w, P.def.d, u.rot); podar(E(), hr);
    const [ex, ez] = P.entrega, lado = [ex - u.x, ez - u.z], L = Math.hypot(...lado) || 1;
    await Promise.all([c.gente[0].ir(ex + lado[1] / L * 1.3, ez - lado[0] / L * 1.3, { mirar: [u.x, u.z] }), c.gente[1].ir(ex - lado[1] / L * 1.3, ez + lado[0] / L * 1.3, { mirar: [u.x, u.z] })]);
    c.gente[0].anim = c.gente[0] === cuadrilla.maestro ? 'mirar' : 'palear'; c.gente[1].anim = 'martillar';
    const dur = id === 'petreos' ? .4 : .3, ini = R.dia;
    while (R.dia < ini + dur) { P.ponerAvance(Math.min(1, (R.dia - ini) / dur)); await seg(.1); }
    P.ponerAvance(1); UI.novedad(`Quedó construido el punto de <b>${P.def.n.toLowerCase()}</b>.`);
    const [tipo, dest] = resDe[id]; const quien = c.gente[1]; lanzar(() => llevar(quien, tipo, [ex + lado[1] / L * .8, ez - lado[0] / L * .8], PT[dest]));
  } };
  CTX.foco(-8, 4, 1.25);
  await Promise.all(cuadrillas.map(construir));
  // la cuadrilla deja libre el acceso
  await Promise.all([cuadrilla.maestro.ir(-4, 2.5), cuadrilla.wilson.ir(-2.5, 1.2), cuadrilla.jhon.ir(-1, 2.5), cuadrilla.luz.ir(-3, 0)]);
  for (const p of Object.values(cuadrilla)) p.anim = 'quieto';
  tareaHecha('T2');

  /* ---------- revisión de los puntos ---------- */
  lanzar(() => yo.ir(-6, 8));
  const rev = await momento(et, 'T3', R.dia + .3, g => MO.inspeccion('M2', et.momentos.M2, PT, { guiado: g, enfocar: p => { VISTA.obra.target.set(p.u.x, 0, p.u.z); VISTA.obra.zoom = 2.4; } }));
  const correcciones = lanzar(async () => { for (const f of rev.fallas) { const P = PT[f.punto]; await cuadrilla.jhon.ir(...P.entrega, { mirar: [P.u.x, P.u.z] }); cuadrilla.jhon.anim = 'martillar'; await seg(2.5); P.corregir(f.item); cuadrilla.jhon.anim = 'quieto'; UI.novedad(`Corregido: ${f.t.replace('no tiene', 'ya tiene').replace('quedaron sin', 'ya tienen')}`); }
    UI.entregar('puntos', 'Puntos de almacenamiento construidos y revisados', { fallas: rev.fallas }); });

  /* ---------- cerramiento del frente (retirar la malla vieja) ---------- */
  const d1 = R.dia; tareaEnCurso('T4'); UI.decir(et.maatilda.cerramiento, { ms: 4500 });
  const yeison = CTX.persona('obrero', -19, 16.4, { nombre: 'Yeison' }), oscar = CTX.persona('obrero', -20, 16.4, { nombre: 'Óscar' }); yeison.n = 'Yeison'; oscar.n = 'Óscar';
  const C = OB.cerramiento(); E().s.add(C.g); MUNDO.cerramiento = C;
  const malla = E().lote.getObjectByName('mallaVieja'), aviso = E().lote.getObjectByName('avisoVentas');
  const partes = [...malla.children].sort((a, b) => (a.position.x || 0) - (b.position.x || 0));
  CTX.foco(-2, 13, 1.4);
  // retiro de la malla: cada rollo va a metales
  await Promise.all([contr.ir(-14, 13.4, { mirar: [-14, 15] }), yeison.ir(-17, 13.4), oscar.ir(-11, 12.6)]);
  contr.anim = 'mirar';
  const nRollos = 2;
  for (let k = 0; k < nRollos; k++) {
    const desde = Math.floor(partes.length * k / nRollos), hasta = Math.floor(partes.length * (k + 1) / nRollos);
    const x = -18 + 36 * (k + .5) / nRollos; await yeison.ir(x, 13.6, { mirar: [x, 15] }); yeison.anim = 'martillar'; await seg(1.0);
    for (let i = desde; i < hasta; i++) partes[i].visible = false; if (k === 2 && aviso) aviso.visible = false;
    yeison.anim = 'quieto'; lanzar(() => llevar(k % 2 ? oscar : cuadrilla.luz, 'malla', [x, 13.2], PT.metales));
  }
  for (const h of HUELLAS.filter(h => h.grupo === 'malla')) h.activa = false; C.huellas.forEach(h => h.activa = true); NAV.sucia = true; NAV.version++;
  // postes y lámina, de occidente a oriente
  const d2 = R.dia; let ultimo = 0; let mal = false;
  while (C.piezas.length && R.dia < d2 + 2.2) {
    const a = Math.min(1, (R.dia - d2) / 2.2); C.ponerAvance(a);
    const i = Math.floor(a * C.piezas.length); if (i !== ultimo && i < C.piezas.length) { ultimo = i; const x = C.piezas[i].x; lanzar(() => yeison.ir(x, 13.7, { mirar: [x, 15], final: 'martillar' })); lanzar(() => contr.ir(x - 1.5, 13.4, { mirar: [x, 15], final: 'mirar' }));
      if (i % 4 === 1) lanzar(() => llevar(oscar, i % 8 === 1 ? 'lamina' : 'plastico', [x, 13], i % 8 === 1 ? PT.metales : PT.reciclables)); }
    if (!mal && a > .45) { mal = true; await errorSeparacion(et, yeison, yo, PT); }
    await seg(.1);
  }
  C.ponerAvance(1); yeison.anim = contr.anim = 'quieto'; await correcciones; tareaHecha('T4');
  MUNDO.alCuadro.push(dt => { let cerca = false; for (const v of MUNDO.vehiculos) if (Math.hypot(v.x + 12, v.z - 15) < 11) cerca = true; const f = C.abierto + ((cerca ? 1 : 0) - C.abierto) * Math.min(1, dt * 2); C.abrir(f); });
  UI.novedad('El cerramiento quedó listo, con portón y puerta peatonal.');

  /* ---------- campamento, baños y portería ---------- */
  tareaEnCurso('T6'); UI.decir(et.maatilda.campamento, { ms: 4200 });
  const zc = zona('campamento'); podar(E(), zc); podar(E(), zona('banos')); podar(E(), zona('porteria')); await despejar(zc); await despejar(zona('banos')); await despejar(zona('porteria'));
  // un viaje del camión grúa: el contenedor de oficina y almacén, y los tres baños
  const gr = CTX.vehiculo('grua', 42, L0, -Math.PI / 2, { rotulo: 'IZAJE' });
  const cont = OB.contenedor(0, 0, 0, { rotulo: 'OFICINA Y ALMACÉN' }); gr.extras.carga.add(cont); cont.position.set(-.6, 0, 0); cont.scale.set(.72, .72, .72);
  const banos = [0, 1, 2].map(i => { const b = OB.bano(0, 0); b.scale.setScalar(.7); b.position.set(1.0 - i * .85, 1.9, .55); gr.extras.carga.add(b); return b; });
  UI.novedad('Llega el camión grúa con el contenedor del campamento y los baños.');
  await gr.recorrer([...ENTRAR, [-12, 2], [-8, -4], [-2, -8.5], [-1.5, -11.5], [-6.8, -11.5]], { vmax: 6 });
  CTX.foco(-12, -10, 1.6);
  await izar(gr, cont, -17.4, -11.55, Math.PI / 2);
  huella('contenedor del campamento', -17.4 - 1.3, -17.4 + 1.9, -11.55 - 3.1, -11.55 + 3.1, { grupo: 'campamento' });
  for (const [i, x] of [-19.0, -17.85, -16.7].entries()) { await izar(gr, banos[i], x, -6.9, 0); huella('baño ' + i, x - .6, x + .6, -7.5, -6.3, { grupo: 'banos' }); }
  lanzar(() => llevar(cuadrilla.luz, 'carton', [-14.2, -8.0], PT.reciclables));
  await gr.recorrer([[-1.5, -11.5]], { vmax: 2.5, reversa: true });
  await gr.recorrer([[-2, -7], [-9, -3], [-12, 3], [-12, 15.6], ...SALIR_FWD], { vmax: 6 }); CTX.quitarVehiculo(gr);
  const zp = zona('porteria'); const port = OB.porteria(); port.scale.set(1, .01, 1); E().s.add(port); huella('portería', zp.x0, zp.x1, zp.z0, zp.z1, { grupo: 'porteria' });
  await Promise.all([cuadrilla.wilson.ir(zp.x0 - .6, zp.z0 - .5, { mirar: [zp.x0, zp.z0] }), cuadrilla.jhon.ir(zp.x1 + .6, zp.z0 - .5, { mirar: [zp.x1, zp.z0] })]); cuadrilla.wilson.anim = cuadrilla.jhon.anim = 'martillar';
  const dp = R.dia; while (R.dia < dp + .35) { port.scale.y = Math.max(.01, (R.dia - dp) / .35); await seg(.1); } port.scale.y = 1; cuadrilla.wilson.anim = cuadrilla.jhon.anim = 'quieto';
  const vig = CTX.persona('vigilante', -4.7, 11.6, { nombre: 'Vigilante' }); vig.anim = 'quieto'; vig.mirarA(-12, 15);
  C.licencia(PROYECTO.lic, S.registro || txt('{registro}')); UI.novedad('Se instaló la valla con la licencia y el ' + txt('{registro}') + '.');
  tareaHecha('T6');

  /* ---------- medidas de control ---------- */
  const med = await momento(et, 'T7', R.dia + .3, g => MO.multiple('M4', et.momentos.M4, et.momentos.M4.opciones, et.momentos.M4.pregunta, { guiado: g }), { avance: () => avanceBarro() });
  const ids = new Set(med.sel.map(o => o.id)); const tareasMed = [];
  if (ids.has('llantas')) tareasMed.push((async () => { const zl = zona('lavado'); await cuadrilla.wilson.ir(zl.x0 - .7, (zl.z0 + zl.z1) / 2, { mirar: [zl.x0, zl.z0] }); cuadrilla.wilson.anim = 'palear'; await seg(2); E().s.add(OB.lavadoLlantas()); cuadrilla.wilson.anim = 'quieto'; UI.novedad('Quedó el lavado de llantas a la salida.'); })());
  if (ids.has('sumideros')) tareasMed.push((async () => { for (const [x, z] of SUMIDEROS) { await oscar.ir(x, 17.9, { mirar: [x, 19] }); oscar.anim = 'agachar'; await seg(1.2); E().s.add(OB.proteccionSumidero(x, z)); oscar.anim = 'quieto'; } UI.novedad('Sumideros protegidos con geotextil y sacos.'); })());
  if (ids.has('arbol')) tareasMed.push((async () => { for (const [x, z] of ARBOLES_ANDEN.filter(([x]) => x > -20 && x < 20)) { await yeison.ir(x + .9, 17.1, { mirar: [x, z] }); yeison.anim = 'martillar'; await seg(.9); E().s.add(OB.proteccionArbol(x, z)); yeison.anim = 'quieto'; }
    await yeison.ir(ARBOL_LOTE.x - 1.2, ARBOL_LOTE.z + 1.2); E().s.add(OB.proteccionArbol(ARBOL_LOTE.x, ARBOL_LOTE.z, .7)); UI.novedad('Árboles protegidos con polisombra.'); })());
  if (ids.has('humectar')) tareasMed.push((async () => { const P = PT.petreos; await cuadrilla.jhon.ir(...P.entrega, { mirar: [P.u.x, P.u.z] }); cuadrilla.jhon.anim = 'operar'; await seg(1.6); cuadrilla.jhon.anim = 'quieto'; UI.novedad('Se humectan los acopios de pétreos.'); })());
  CTX.foco(-4, 14, 1.3); await Promise.all(tareasMed);
  UI.entregar('medidas', 'Medidas de control instaladas', { sel: med.sel });

  /* ---------- inducción a los contratistas ---------- */
  const lugar = [-10.2, -10.5]; const todos = [cuadrilla.wilson, yeison, cuadrilla.luz, cuadrilla.jhon, oscar, contr];
  await Promise.all(todos.map((p, i) => p.ir(lugar[0] + 1.2 + (i % 3) * 1.1, lugar[1] + 2.2 + Math.floor(i / 3) * 1.1, { mirar: lugar })));
  await Promise.all([sst.ir(lugar[0], lugar[1], { mirar: [lugar[0] + 2, lugar[1] + 2.5] }), yo.ir(lugar[0] - 1, lugar[1] + .9, { mirar: [lugar[0] + 2, lugar[1] + 2.5] })]);
  CTX.foco(lugar[0] + 1, lugar[1] + 1.5, 2.6);
  await sst.decir('Buenos días. Antes de trabajar: dónde va cada residuo, qué es peligroso y lo que nunca se hace.', 4.2);
  const ind = await momento(et, 'T8', R.dia + .2, async (g) => {
    const m = et.momentos.M5; const t = await MO.multiple('M5', m, m.temas, m.temas_pregunta, { guiado: g });
    let cert = null; if (enBogota()) { const tabla = `<table class="t"><thead><tr><th>Nombre</th><th>Labor</th><th>Certificación</th></tr></thead><tbody>${m.personal.map(p => `<tr><td>${p.n}</td><td>${p.rol}</td><td>${p.cert ? '✓ vigente' : '✗ no tiene'}</td></tr>`).join('')}</tbody></table>`;
      cert = await MO.eleccion('M5b', { ...m, titulo: 'Certificación de competencia', situacion: '', pregunta: m.cert_pregunta, opciones: m.cert_opciones }, { guiado: g, extraHtml: tabla }); }
    return { temas: t.sel, cert };
  });
  UI.entregar('induccion', 'Registro de la inducción', { temas: ind.temas }); if (enBogota()) UI.entregar('cert', 'Certificaciones de competencia del personal');
  if (enBogota()) { await yeison.decir('Listo, mientras me certifico le ayudo al almacenista.', 3.5); lanzar(() => yeison.ir(-15.2, -9.0, { mirar: [-17.4, -11.5] })); }
  for (const p of todos) if (p !== yeison) lanzar(() => p.ir(-6 + Math.random() * 6, 6 + Math.random() * 3));

  /* ---------- recorrido final ---------- */
  CTX.foco(-6, 4, 1.15);
  for (const id of ['petreos', 'madera', 'reciclables']) { const P = PT[id]; await yo.ir(...P.entrega, { mirar: [P.u.x, P.u.z] }); yo.anim = 'mirar'; await seg(1.2); }
  await hastaDia(Math.max(R.dia + .5, et.dias - .5));
  await UI.decir(et.maatilda.cierre, { ms: 5000 });
  R.vel = 0; await cierre(et, { siguiente: 'Terminar por ahora' });
  UI.modal(`<h2>Siguiente: Etapa 2 · El terreno</h2><p class="sit">Demolición o descapote, según el caso. Está en construcción: primero validamos con el equipo de Maat estas dos etapas.</p><div class="btns"><button class="btn pri" onclick="location.reload()">Volver a empezar</button></div>`);
}

/* el punto justo afuera de un área, frente a (x, z): ahí se para quien deja algo adentro */
function borde(r, x, z, m = .75) { const op = [[r.x0 - m, Math.min(r.z1, Math.max(r.z0, z))], [r.x1 + m, Math.min(r.z1, Math.max(r.z0, z))], [Math.min(r.x1, Math.max(r.x0, x)), r.z0 - m], [Math.min(r.x1, Math.max(r.x0, x)), r.z1 + m]];
  op.sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z)); return op[0]; }
/* antes de ocupar un área, quien esté parado ahí se corre (nadie queda dentro de algo) */
async function despejar(r, m = .5) {
  const dentro = MUNDO.personas.filter(p => p.x > r.x0 - m && p.x < r.x1 + m && p.z > r.z0 - m && p.z < r.z1 + m);
  await Promise.all(dentro.map(p => { const cands = [[r.x0 - 1, p.z], [r.x1 + 1, p.z], [p.x, r.z0 - 1], [p.x, r.z1 + 1]]; cands.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z)); return p.ir(...cands[0]); }));
}
/* llevar un residuo desde donde se generó hasta su punto */
async function llevar(p, tipo, [x, z], P, { soltarEn = null } = {}) {
  const r = OB.residuo(tipo); r.position.set(x, 0, z); E().s.add(r);
  while (p._ocupado) await seg(.3); p._ocupado = true;
  try {
    await p.ir(x + .5, z + .3, { mirar: [x, z] }); p.anim = 'agachar'; await seg(.5); r.removeFromParent(); p.cargar(r); r.position.set(0, .3, .33);
    const dest = soltarEn || P; await p.ir(...dest.entrega, { mirar: [dest.u.x, dest.u.z] }); p.anim = 'agachar'; await seg(.45); p.soltar(); dest.recibir(r);
    if (dest === P) S.orden.bien++; UI.pintarIndicadores();
  } finally { p._ocupado = false; p.anim = 'quieto'; }
  return r;
}
/* el error de separación: el ayudante bota el plástico en madera */
async function errorSeparacion(et, yeison, yo, PT) {
  const r = await llevar(yeison, 'plastico', [yeison.x + .3, yeison.z - .4], PT.reciclables, { soltarEn: PT.madera }); S.orden.mal++;
  const marca = CTX.marcar(PT.madera.g, '⚠ Plástico en madera', 'obra', 2.8); sfx('alerta'); VISTA.obra.target.set(PT.madera.u.x, 0, PT.madera.u.z); VISTA.obra.zoom = 2.2;
  await momento(et, 'T5', R.dia, g => MO.eleccion('M3', et.momentos.M3, { guiado: g }), { avance: () => avanceMadera(PT.madera) });
  marca.quitar();
  await yo.ir(PT.madera.entrega[0] + 1, PT.madera.entrega[1] + .4, { mirar: PT.madera.entrega });
  await yo.decir('Yeison, el plástico va en aprovechables, allá. Si se mezcla con la madera, nadie la recibe.', 4.2);
  await yeison.ir(PT.madera.entrega[0] - .6, PT.madera.entrega[1], { mirar: [PT.madera.u.x, PT.madera.u.z] });
  yeison.anim = 'agachar'; await seg(.5); r.removeFromParent(); yeison.cargar(r); await yeison.ir(...PT.reciclables.entrega); yeison.anim = 'agachar'; await seg(.4); yeison.soltar(); PT.reciclables.recibir(r); S.orden.bien++; yeison.anim = 'quieto';
  await yeison.decir('Entendido, ya no se repite.', 2.6);
}
/* el camión grúa iza el contenedor desde su plataforma hasta su sitio */
async function izar(V, obj, x, z, rot) {
  const gr = V.extras.grua; const s = E().s; const wp = new THREE.Vector3(); obj.getWorldPosition(wp);
  const q = new THREE.Quaternion(); obj.getWorldQuaternion(q);
  s.attach(obj);
  // patas estabilizadoras
  for (let k = 0; k <= 10; k++) { for (const l of [-1, 1]) V.extras['pata' + l].position.z = l * (.9 + k / 10 * .6); await seg(.05); }
  const base = new THREE.Vector3(); gr.giro.getWorldPosition(base);
  const objetivoGiro = Math.atan2(x - base.x, z - base.z), dist = Math.hypot(x - base.x, z - base.z);
  const ini = { x: wp.x, y: wp.y, z: wp.z, s: obj.scale.x, r: obj.rotation.y };
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1, 6), new THREE.MeshStandardMaterial({ color: 0x222222 })); s.add(cable);
  const N = 48;
  for (let k = 0; k <= N; k++) {
    const t = k / N, e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const ox = ini.x + (x - ini.x) * e, oz = ini.z + (z - ini.z) * e, oy = ini.y + Math.sin(t * Math.PI) * 2.2 + (0 - ini.y) * e;
    obj.position.set(ox, Math.max(0, oy), oz); obj.rotation.y = ini.r + (rot - ini.r) * e; const sc = ini.s + (1 - ini.s) * e; obj.scale.set(sc, sc, sc);
    // el brazo apunta a la carga
    const a = Math.atan2(ox - base.x, oz - base.z) - V.rumbo + Math.PI / 2; gr.giro.rotation.y = a + Math.PI; gr.b2.scale.z = Math.max(1, Math.hypot(ox - base.x, oz - base.z) / 4.2);
    const tip = new THREE.Vector3(); gr.punta.getWorldPosition(tip); const top = new THREE.Vector3(ox, Math.max(0, oy) + 3.0, oz);
    cable.position.copy(tip).add(top).multiplyScalar(.5); cable.scale.y = Math.max(.1, tip.distanceTo(top)); cable.lookAt(top); cable.rotateX(Math.PI / 2);
    await seg(.07);
  }
  cable.removeFromParent();
  sfx('carga', { x, z });
  for (let k = 0; k <= 10; k++) { gr.b2.scale.z = 1 + (gr.b2.scale.z - 1) * (1 - k / 10); for (const l of [-1, 1]) V.extras['pata' + l].position.z = l * (1.5 - k / 10 * .6); await seg(.05); }
  gr.giro.rotation.y = 0;
}
/* vistas previas de los escalones 3 */
async function previa(fn, ms = 4200) { const g = new THREE.Group(); fn(g); E().s.add(g); await new Promise(r => setTimeout(r, ms)); g.removeFromParent(); }
const avanceMontones = () => previa(g => { ['lamina', 'bolsas', 'plastico', 'madera', 'carton', 'lamina', 'plastico', 'ordinario', 'bolsas'].forEach((t, i) => { const r = OB.residuo(t); r.position.set(-15 + Math.sin(i) * 1.6, i * .04, 9 + Math.cos(i * 1.3) * 1.4); g.add(r); }); VISTA.obra.target.set(-14, 0, 9); VISTA.obra.zoom = 2.4; });
const avanceMadera = (P) => previa(g => { for (let i = 0; i < 6; i++) { const r = OB.residuo(i % 2 ? 'plastico' : 'carton'); r.position.set(P.u.x + Math.sin(i) * 1.2, .2 + i * .05, P.u.z + Math.cos(i) * .8); g.add(r); } });
const avanceBarro = () => previa(g => { for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(.5 + Math.random() * .4, 12), new THREE.MeshStandardMaterial({ color: 0x6b4f36, roughness: 1, transparent: true, opacity: .8 })); m.rotation.x = -Math.PI / 2; m.position.set(-14 + i * 1.6, -.14, 19.5 + Math.sin(i) * .6); g.add(m); } VISTA.obra.target.set(-6, 0, 19); VISTA.obra.zoom = 2; });

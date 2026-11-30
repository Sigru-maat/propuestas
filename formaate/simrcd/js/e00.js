/* ETAPA 0 · Estudios, diseños, licencia y trámites.
   En la oficina: reunión de arranque y las decisiones del residente. En el lote: topografía y tres sondeos de suelos.
   No hay volquetas ni residuos sueltos: todavía no hay dónde ponerlos. */
import { THREE } from './geo.js';
import { R, hastaDia, seg, lanzar, fechaDe, fmtFecha, acelerar } from './sim.js';
import { S, txt, enBogota, norma } from './estado.js';
import * as UI from './ui.js';
import { CTX, MUNDO } from './main.js';
import { ESC, usarEscena, VISTA } from './motor.js';
import { OF, dibujarPlano, pintarVentas, hojaCarpeta } from './oficina.js';
import { prepararEtapa, dialogo, momento, tareaEnCurso, tareaHecha, cierre } from './etapa.js';
import * as MO from './momentos.js';
import { estacionTotal, prisma, cajaMuestras, estaca, hallazgoEnterrados, manchaContaminada, residuo, excavacion, granBolsa, llanta, cintaPeligro, cargaTolva } from './obra.js';
import { apuntarRetro } from './vehiculos.js';
import { sfx } from './sonido.js';
import { RECOMENDADO, CALLE } from './trazado.js';
import { PROYECTO } from './docs.js';

const DIA_INICIO_OBRA = 180;
const VISITA = 7;   // ritmo de las visitas de topografía y suelos (cada una en 12 s o menos)
const SONDEOS = [[-3, 6], [4, -1], [11, -7]];
/* rutas del camión de perforación: siempre de frente, pasando por el sitio del sondeo antes de perforarlo y nunca por donde está la gente */
const RUTAS_SONDEO = [[[-8, 10.5], [-3, 8], [-3, 4.2], [-3, 2.7]], [[-2.8, -.5], [1.5, .2], [4, -2.6], [4, -4.3]], [[4, -6.4], [8.5, -6.2], [11, -8.6], [11, -10.3]]];

export async function etapaE00() {
  const et = prepararEtapa('E00', 0, { ritmo: .9, inicio: new Date(2026, 1, 2) });
  S.inicioObra = fechaDe(DIA_INICIO_OBRA); S.inicioObraTxt = fmtFecha(S.inicioObra, true);
  document.getElementById('vista').style.display = 'flex';
  document.querySelectorAll('#vista button').forEach(b => b.onclick = () => usarEscena(b.dataset.e));
  usarEscena('oficina', { suave: false });
  const P = OF.personas;
  R.vel = 0;
  await UI.decir(et.maatilda.intro, { acciones: [{ t: 'Empezar' }] });
  UI.ponerVel(1);
  // reunión de arranque (el primer día)
  R.ritmo = .03; await dialogo(et.reunion.dialogo, P);
  await UI.decir(et.maatilda.reunion, { ms: 5200 });
  for (const t of et.tareas) if (!t.tuya) tareaEnCurso(t.id);

  // campo: topografía y suelos
  // de aquí en adelante la obra y el calendario van acelerados; vuelven a normal cuando alguien habla o el jugador decide
  acelerar(); R.ritmo = .2; const campo = lanzar(() => visitaLote(et));
  // ventas, en la pantalla de la oficina
  lanzar(async () => { let n = 0; while (R.dia < et.dias) { await seg(.6); const v = Math.min(52, Math.floor(Math.max(0, R.dia - 20) / 160 * 34)); if (v !== n) { n = v; pintarVentas(n); } } });

  // decisiones del residente, en su día
  const enOficina = (obj) => () => { CTX.ver('oficina'); return CTX.marcar(obj, '👆 Tu tarea', 'oficina', .35); };
  await campo; tareaHecha('T1'); R.ritmo = .9;
  if (S.param.hallazgo !== 'ninguno') {
    await momento(et, 'T9', R.dia, async (guiado) => { const m = et.momentos.M7[S.param.hallazgo]; const r = await MO.eleccion('M7', { ...m, titulo: et.momentos.M7.titulo, ob: et.momentos.M7.ob }, { guiado });
      UI.entregar('hallazgo', 'Informe del hallazgo y plan de retiro', { texto: m.situacion, plan: m.opciones.find(o => o.ok).t }); hojaCarpeta(); return r; }, { marcar: () => { CTX.ver('obra'); CTX.foco(SONDEOS[S.param.hallazgo === 'enterrados' ? 1 : 2][0], SONDEOS[S.param.hallazgo === 'enterrados' ? 1 : 2][1], 1.8); return null; } });
  }

  CTX.ver('oficina');
  await momento(et, 'T2', Math.max(R.dia + 2, 38), async (guiado) => {
    const ficha = `<dl class="ficha"><dt>Proyecto</dt><dd>${PROYECTO.n} · ${PROYECTO.und} apartamentos ${S.param.vis === 'vis' ? 'VIS' : 'No VIS'}</dd><dt>Área construida</dt><dd>${PROYECTO.area.toLocaleString('es-CO')} m² en ${PROYECTO.pisos} pisos</dd><dt>Licencia de construcción</dt><dd>En trámite en la curaduría</dd></dl>`;
    const r = await MO.eleccion('M1', et.momentos.M1, { guiado, extraHtml: ficha }); UI.entregar('ficha', 'Ficha del generador'); hojaCarpeta(); return r;
  }, { marcar: enOficina(OF.objetos.carpeta) });
  await momento(et, 'T3', 46, async (guiado) => { const r = await MO.proyeccion('M2', et.momentos.M2, { guiado }); UI.entregar('proyeccion', 'Proyección de RCD', r.datos); hojaCarpeta(); return r; }, { marcar: enOficina(OF.objetos.lapResidente) });
  await momento(et, 'T4', 68, async (guiado) => {
    const r = await MO.planoPuntos('M3', et.momentos.M3, { guiado }); S.puntos = r.puntos; dibujarPlano(S.puntos); UI.entregar('plano', 'Plano con los puntos de almacenamiento'); hojaCarpeta();
    P.arquitecto.decir('Listo, lo paso a la implantación. En preliminares se construyen ahí.', 4); return r;
  }, { marcar: enOficina(OF.objetos.plano), avance: () => avanceSinPunto() });
  await momento(et, 'T5', 92, async (guiado) => {
    const r = await MO.gestores('M4', et.momentos.M4, { guiado }); S.gestores = { petreos: r.gestor.id, transporte: r.transporte.id, gestorN: r.gestor.n, gestorQue: r.gestor.que, transN: r.transporte.n };
    UI.entregar('gestores', 'Gestores y transportadores verificados'); hojaCarpeta(); P.compras.decir('Perfecto, les confirmo a ellos.', 3.5); return r;
  }, { marcar: enOficina(OF.objetos.lapCompras) });
  // con hallazgo: antes de la obra se limpia el terreno, con el gestor ya verificado
  if (S.param.hallazgo !== 'ninguno') await limpieza(et);
  CTX.ver('oficina');
  if (enBogota()) await momento(et, 'T7', 110, async (guiado) => { const r = await MO.eleccion('M6', et.momentos.M6, { guiado }); UI.entregar('circular', 'Compra de material valorizado (Anexo 6)'); hojaCarpeta(); return r; }, { marcar: enOficina(OF.objetos.lapCompras) });
  await momento(et, 'T6', 124, async (guiado) => {
    const r = await MO.programa('M5', et.momentos.M5, { guiado, inicio: S.inicioObra });
    // el director firma
    P.director.anim = 'firmar'; await P.director.decir('Revisado. Lo firmo y lo radicamos hoy.', 3.8); P.director.anim = 'sentado';
    UI.entregar('programa', '{doc_programa}', { limite: r.limite }); hojaCarpeta(); return r;
  }, { marcar: enOficina(OF.objetos.carpeta) });
  // respuesta de la autoridad: el registro del proyecto
  await hastaDia(R.dia + 12);
  const codigo = enBogota() ? `PIN-GEN 2026-${String(Math.floor(Math.random() * 9000) + 1000)}` : `RCD-${String(Math.floor(Math.random() * 90000) + 10000)}-2026`;
  UI.entregar('registro', '{registro} del proyecto', { codigo }); hojaCarpeta(); S.registro = codigo;
  await UI.decir(`Llegó el ${txt('{registro}')} del proyecto: ${codigo}. Sin él la obra no puede empezar.`, { ms: 4500 });
  // licencia y ventas
  await hastaDia(150); UI.entregar('licencia', 'Licencia de construcción'); hojaCarpeta(); UI.decir(et.maatilda.licencia, { ms: 4000 });
  await hastaDia(et.dias - 2); tareaHecha('T8'); pintarVentas(32);
  await P.director.decir('Llegamos al punto de equilibrio. La obra arranca el ' + S.inicioObraTxt + '.', 4.2);
  await hastaDia(et.dias);
  R.vel = 0; await cierre(et, { siguiente: S.demo ? 'Terminar la demo' : 'Seguir a Preliminares ▶' });
  if (S.demo) return finDemo();
  document.getElementById('vista').style.display = 'none';
}

/* demo del portal (?demo=1): la capacitación termina en la etapa 0; Maat lo cuenta y ofrece volver o repetir */
async function finDemo() {
  window.SIM_SONIDO?.ambiente('cierre');
  const v = await UI.decir('Hasta aquí llega la demo: terminaste la etapa 0. Pronto llegan las demás etapas del proyecto, desde los preliminares hasta la entrega. ¿Volvemos a ForMAATe o repites la etapa?',
    { expr: 'feliz', acciones: [{ t: 'Volver a ForMAATe', v: 'portal' }, { t: 'Repetir la etapa 0', v: 'repetir', sec: true }] });
  S.finDemo = v; if (window.SIM_AUTO) return;   // la prueba automática anota la opción y no sale de la página
  if (v === 'repetir') location.reload(); else location.href = '../';
}

/* el lote: camioneta de topografía y equipo de perforación, cada uno con su misión */
async function visitaLote(et) {
  // cada visita (semana 1 y semana 2) dura 12 segundos o menos: va más acelerada que el resto de la obra
  await hastaDia(2); const ritmoAntes = acelerar(VISITA); CTX.ver('obra'); UI.aviso('En el proyecto: topografía'); UI.decir(et.maatilda.campo, { ms: 4500 });
  CTX.foco(-6, 6, 1.35);
  // topografía
  const cam = CTX.vehiculo('camioneta', 24, CALLE.carriles[0], -Math.PI / 2, { rotulo: 'TOPOGRAFÍA' });
  // la camioneta se orilla frente al portón: el equipo entra a pie y ella sigue por la calle al terminar
  await cam.recorrer([[2, CALLE.carriles[0]], [-5, 19.9], [-7.5, 19.9]], { vmax: 8 });
  const topo = CTX.persona('topografo', -6.6, 18.4), cad = CTX.persona('obrero', -8.4, 18.4); topo.n = 'Topógrafo'; cad.n = 'Cadenero';
  const est = estacionTotal(); topo.cargar(new THREE.Group());
  await topo.ir(-4, 1); topo.soltar(); est.position.set(-4, 0, .25); ESC.obra.s.add(est); topo.anim = 'mirar'; topo.mirarA(-4, -3);
  const pr = prisma(); cad.cargar(pr); pr.position.set(.18, -.5, .25);
  cad.vel = 2.4; for (const [x, z] of [[-15, -10], [11, -9], [4, 5]]) {
    await cad.ir(x, z); cad.anim = 'cargar'; topo.mirarA(x, z); est.userData.cabeza.rotation.y = Math.atan2(x + 4, z - .25); CTX.foco((x - 4) / 2, (z + 1) / 2);
    await seg(.5);
  }
  await Promise.all([cad.ir(-8.4, 18.4), topo.ir(-6.6, 18.4)]); est.removeFromParent(); cad.soltar();
  CTX.quitarPersona(topo); CTX.quitarPersona(cad);
  await cam.recorrer([[-12, 20.2], [-20, CALLE.carriles[0]], [-42, CALLE.carriles[0]]], { vmax: 8 });
  CTX.quitarVehiculo(cam);
  // estudio de suelos: tres sondeos
  UI.aviso('En el proyecto: estudio de suelos'); acelerar(VISITA * 1.3);   // los vehículos frenan y aceleran como de verdad: los sondeos van un poco más rápidos para no pasar de 12 s
  const perf = CTX.vehiculo('perforadora', 24, CALLE.carriles[0], -Math.PI / 2, { rotulo: 'SUELOS' });
  const ing = CTX.persona('suelos', -10.6, 17.2); ing.n = 'Ingeniera de suelos';
  await perf.recorrer([[-3, CALLE.carriles[0]], [-9, 19.8], [-11.6, 17.2], [-12, 12.5]], { vmax: 7.5 });
  const ayu = CTX.persona('operador', -10.4, 12.5); ayu.oculto = true; ayu.raiz.visible = false; ayu.vel = 2.4; ing.vel = 2.2;
  const muestras = cajaMuestras(S.param.hallazgo === 'ninguno' ? 'limpio' : S.param.hallazgo); muestras.visible = false; muestras.userData.temporal = true; ESC.obra.s.add(muestras);
  for (let i = 0; i < SONDEOS.length; i++) {
    const [hx, hz] = SONDEOS[i];
    // estacionar con el mástil (atrás) sobre el sondeo: el camión mira al norte
    await perf.recorrer(RUTAS_SONDEO[i], { vmax: 6 });
    CTX.foco(hx, hz, 1.7);
    if (ayu.oculto) { ayu.poner(perf.x + 1.7, perf.z + 1.5); ayu.oculto = false; ayu.raiz.visible = true; }
    await ayu.ir(hx + 1.6, hz + 1.2); ayu.anim = 'operar'; ayu.mirarA(hx, hz);
    lanzar(async () => { await ing.ir(hx - 1.8, hz + 1.5); ing.anim = 'mirar'; ing.mirarA(hx, hz); });
    const { piv, barra } = perf.extras.perf;
    for (let k = 0; k <= 12; k++) { piv.children[0].rotation.z = -Math.PI / 2 + .05 + (Math.PI / 2 - .05) * k / 12; await seg(.05); }
    for (let k = 0; k <= 24; k++) { barra.position.y = 1.2 - k / 24 * 1.6; barra.rotation.y += .7; await seg(.05); }
    for (let k = 0; k <= 12; k++) { barra.position.y = -.4 + k / 12 * 1.6; await seg(.04); }
    for (let k = 0; k <= 12; k++) { piv.children[0].rotation.z = -Math.PI / 2 + .05 + (Math.PI / 2 - .05) * (1 - k / 12); await seg(.04); }
    ESC.obra.s.add(estaca(hx, hz));
    if (i === 0) { muestras.position.set(hx - 2.2, 0, hz + 3.4); muestras.visible = true; }
    if (i === 1 && S.param.hallazgo === 'enterrados') { const h = hallazgoEnterrados(hx + 2.5, hz + 1.2); ESC.obra.s.add(h); const mk = CTX.marcar(h, '⚠ Hallazgo: relleno con escombro', 'obra', .8); mk.el.classList.add('hallazgo'); MUNDO.hallazgo = { g: h, marca: mk }; UI.novedad('El sondeo 2 encontró <b>relleno con escombro</b>.'); sfx('alerta');  }
    if (i === 2 && S.param.hallazgo === 'contaminado') { const h = manchaContaminada(hx + 2.8, hz + 1.4); ESC.obra.s.add(h); const mk = CTX.marcar(h, '⚠ Hallazgo: tierra con hidrocarburos', 'obra', .5); mk.el.classList.add('hallazgo'); MUNDO.hallazgo = { g: h, marca: mk }; UI.novedad('El sondeo 3 encontró <b>tierra con olor a combustible</b>.'); sfx('alerta');  }
    await seg(.3);
  }
  await ayu.ir(perf.x + 1.7, perf.z - 1); CTX.quitarPersona(ayu);
  lanzar(async () => { await ing.ir(-10.6, 16.6); CTX.quitarPersona(ing); });
  await perf.recorrer([[11, -11.6], [8, -12.4], [2, -12.4], [-6, -11.8], [-10.8, -8], [-12, -1], [-12, 8], [-12, 14.6], [-13.6, 18.4], [-17, CALLE.carriles[0]], [-42, CALLE.carriles[0]]], { vmax: 7.5 });
  CTX.quitarVehiculo(perf); acelerar(ritmoAntes);
  UI.novedad('Topografía y suelos entregaron sus informes.');
}

/* ---------- limpieza del terreno ----------
   Relleno con escombro: la retro excava, la cuadrilla separa llanta y plástico, la volqueta sale al gestor de pétreos.
   Tierra con hidrocarburos: se delimita, se excava con protección, se empaca en bolsas rotuladas y sale con el gestor
   de residuos peligrosos; una muestra confirma que el suelo quedó limpio. Todo acelerado; se habla a ritmo normal. */
const ENTRA = [[-3, CALLE.carriles[0]], [-9, 19.8], [-11.6, 17.2], [-12, 13], [-12, 8.5]];
const SALE = [[-12, 4], [-12, 14.6], [-13.6, 18.4], [-17, CALLE.carriles[0]], [-85, CALLE.carriles[0]]];
async function limpieza(et) {
  const caso = S.param.hallazgo, H = MUNDO.hallazgo; const ritmo = R.ritmo; R.ritmo = .15;
  // vista desde el otro lado del lote: el árbol grande no tapa el trabajo
  CTX.ver('obra'); const az0 = VISTA.obra.az; if (S.param.hallazgo === 'enterrados') VISTA.obra.az = az0 - Math.PI; tareaEnCurso('T10'); UI.aviso('En el proyecto: limpieza del terreno');
  UI.decir(et.maatilda.limpieza[caso], { ms: 6500 });
  const sst = CTX.persona('sst', -10.6, 16.4); sst.n = 'Profesional SST';
  const yo = CTX.persona('residente', -11.4, 16.4);
  if (caso === 'enterrados') await limpiarRelleno(et, H, sst, yo); else await limpiarContaminada(et, H, sst, yo);
  await Promise.all([sst.ir(-10.6, 16.4), yo.ir(-11.4, 16.6)]); CTX.quitarPersona(sst); CTX.quitarPersona(yo);
  VISTA.obra.az = az0; R.ritmo = ritmo; tareaHecha('T10'); UI.novedad('El terreno quedó limpio y los soportes están en la carpeta.');
}
const decidirLimpieza = (et) => momento(et, 'T10', R.dia, async (guiado) => {
  const M = et.momentos.M8, m = M[S.param.hallazgo]; const r = await MO.eleccion('M8', { ...m, titulo: M.titulo, ob: M.ob }, { guiado });
  UI.entregar('limpieza', 'Soportes de la limpieza del terreno'); hojaCarpeta(); return r; });

async function limpiarRelleno(et, H, sst, yo) {
  const [hx, hz] = [H.g.position.x, H.g.position.z];
  CTX.foco(hx + 1.5, hz + 3, 1.5);
  lanzar(() => sst.ir(2.6, 4.6, { mirar: [hx, hz] })); lanzar(() => yo.ir(1.6, 3.6, { mirar: [hx, hz] }));
  const a1 = CTX.persona('obrero', -10.4, 17); a1.n = 'Wilson'; const a2 = CTX.persona('obrero', -11, 17.4); a2.n = 'Óscar';
  lanzar(() => a1.ir(3.4, -.6, { mirar: [hx, hz] })); lanzar(() => a2.ir(3.4, 1.2, { mirar: [hx, hz] }));
  // la retro entra primero y se ubica con el brazo hacia el relleno
  const re = CTX.vehiculo('retro', 42, CALLE.carriles[0], -Math.PI / 2, { rotulo: 'EXCAVACIÓN' });
  await re.recorrer([...ENTRA, [-6, 6], [3, 6], [8, 5], [11.5, 1.5]], { vmax: 3.5 });
  const vo = CTX.vehiculo('volqueta', 46, CALLE.carriles[0], -Math.PI / 2, { rotulo: (S.gestores?.transN || 'TRANSPORTADOR').toUpperCase() });
  const carga = cargaTolva(); vo.extras.tolva.add(carga);
  const llegaVol = vo.recorrer([...ENTRA, [-6, 7.2], [8.8, 7.4]], { vmax: 5 });
  // bolsas de separación al lado
  const bLl = granBolsa(0xeeeee6, 'LLANTAS'), bPl = granBolsa(0xeeeee6, 'PLÁSTICO'); bLl.position.set(2.2, 0, -.9); bPl.position.set(2.2, 0, .5); bLl.userData.temporal = bPl.userData.temporal = true; ESC.obra.s.add(bLl, bPl);
  const ex = excavacion(hx, hz); ESC.obra.s.add(ex);
  const piezas = H.g.children.filter(c => c.geometry?.type === 'BoxGeometry'), ll = H.g.children.find(c => c.geometry?.type === 'TorusGeometry');
  const r = re.extras.retro, n = 5;
  const mover = async (x, y, z, s = 1.5) => { for (let k = 1; k <= 12; k++) { apuntarRetro(re, x, y, z, k / 12); await seg(s / 12); } };
  await llegaVol;
  for (let i = 0; i < n; i++) {
    await mover(hx + Math.sin(i) * .4, -.35, hz + Math.cos(i * 1.7) * .3); r.carga.visible = true; sfx('excavar', { x: hx, z: hz });
    ex.scale.set((i + 1) / n, 1, (i + 1) / n); piezas.slice(Math.floor(piezas.length * i / n), Math.floor(piezas.length * (i + 1) / n)).forEach(p => p.visible = false);
    if (i === 1 && ll) { ll.visible = false; const l = llanta(); l.position.set(hx - 1.3, 0, hz - .5); l.userData.temporal = true; ESC.obra.s.add(l);
      await a1.decir('¡Salió una llanta! Esa no va en la volqueta.', 3.2);
      lanzar(async () => { await a1.ir(hx - 1.9, hz - .6, { mirar: [hx - 1.3, hz - .5] }); a1.anim = 'agachar'; await seg(.5); l.removeFromParent(); const c = llanta(); a1.cargar(c); await a1.ir(3.1, -.9, { mirar: [2.2, -.9] }); a1.soltar(); a1.mirarA(hx, hz); }); }
    if (i === 2) lanzar(async () => { await a2.ir(hx - 1.9, hz + .7, { mirar: [hx, hz] }); a2.anim = 'agachar'; await seg(.5); const c = residuo('plastico'); a2.cargar(c); await a2.ir(3.1, .6, { mirar: [2.2, .5] }); a2.soltar(); a2.mirarA(hx, hz); });
    await mover(7.6, 2.9, 6.9); r.carga.visible = false; carga.userData.llenar((i + 1) / n); sfx('escombro', { x: vo.x, z: vo.z });
  }
  // queda la tierra removida; la retro recoge el brazo y sale
  H.marca?.quitar?.(); H.g.removeFromParent(); ex.children[0].material = ex.children[0].material.clone(); ex.children[0].material.color.set(0x6b5540);
  await mover(re.x - 1, 3.2, re.z + 1, .8);
  const salRetro = lanzar(async () => { await re.recorrer([[13.4, -1.6], [11, -4.4], [3, -5], [-6, -4], [-11, -1], ...SALE], { vmax: 3.5 }); CTX.quitarVehiculo(re); });
  await seg(1);
  await decidirLimpieza(et);
  UI.novedad(`La volqueta sale hacia <b>${S.gestores?.gestorN || 'el gestor de pétreos'}</b> con el documento de transporte.`);
  await vo.recorrer([[12, 6], [13.6, 2.5], [13, -3], [4, -5.2], [-4, -4.6], [-10.8, -1], ...SALE], { vmax: 5 }); CTX.quitarVehiculo(vo);
  await salRetro;
  // la llanta y el plástico salen aparte
  const ca = CTX.vehiculo('estacas', 46, CALLE.carriles[0], -Math.PI / 2, { rotulo: 'APROVECHABLES' });
  await ca.recorrer([...ENTRA, [-6, 3.6], [0, 3.4], [3.6, 3.4]], { vmax: 4.5 });
  await Promise.all([[a1, bLl], [a2, bPl]].map(async ([p, b], k) => { await p.ir(b.position.x + .1, b.position.z + (k ? .95 : -.95), { mirar: [b.position.x, b.position.z] }); p.anim = 'agachar'; await seg(.4);
    b.removeFromParent(); const c = granBolsa(0xeeeee6); c.scale.setScalar(.55); p.cargar(c); await p.ir(1.2 + k * 1.2, 1.4, { mirar: [1.2 + k * 1.2, 3.4] }); p.soltar(); const q = granBolsa(0xeeeee6); q.scale.setScalar(.8); q.position.set(-1.2 + k * 1.1, 0, 0); ca.extras.carga.add(q); sfx('saco', { x: ca.x, z: ca.z }); }));
  await ca.recorrer([[8, 4.6], [12, 6.4], [13.6, 2.5], [13, -3], [4, -5.2], [-4, -4.6], [-10.8, -1], ...SALE], { vmax: 4.5 }); CTX.quitarVehiculo(ca);
  await Promise.all([a1.ir(-10.4, 17), a2.ir(-11, 17.4)]); CTX.quitarPersona(a1); CTX.quitarPersona(a2);
}

async function limpiarContaminada(et, H, sst, yo) {
  const [hx, hz] = [H.g.position.x, H.g.position.z], mancha = H.g.children[0];
  CTX.foco(hx - 1, hz + 2.5, 1.6);
  // 1. delimitar y avisar
  const x0 = hx - 2, x1 = hx + 2, z0 = hz - 2, z1 = hz + 2; const cinta = cintaPeligro(x0, x1, z0, z1); cinta.ponerAvance(0); ESC.obra.s.add(cinta.g);
  lanzar(() => yo.ir(x0 - 1.4, z1 + 1.6, { mirar: [hx, hz] }));
  const esq = [[x0 - .5, z1 + .5], [x0 - .5, z0 - .5], [x1 + .5, z0 - .5], [x1 + .5, z1 + .5]];
  for (let i = 0; i < 4; i++) { await sst.ir(...esq[i], { mirar: [hx, hz] }); sst.anim = 'agachar'; await seg(.5); cinta.ponerAvance((i + 1) / 4); sst.anim = 'quieto'; }
  await sst.ir(x0 - .4, z1 + 2.6, { mirar: [hx, hz] });
  UI.novedad(`Se avisó a <b>${S.datos.norma[enBogota() ? 'bogota' : 'nacional'].autoridad}</b> y la zona quedó delimitada.`);
  // 2. excavar con protección y empacar en bolsas rotuladas sobre plástico
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6), new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: .4 })); piso.rotation.x = -Math.PI / 2; piso.position.set(hx, .015, z1 + 1.4); piso.userData.temporal = true; ESC.obra.s.add(piso);
  const t1 = CTX.persona('respel', -10.4, 17), t2 = CTX.persona('respel', -11, 17.4);
  await Promise.all([t1.ir(hx - .9, hz + .6, { mirar: [hx, hz] }), t2.ir(hx + .9, hz - .6, { mirar: [hx, hz] })]);
  await t1.decir('Con overol, guantes y careta: esto es residuo peligroso.', 3.4);
  t1.anim = t2.anim = 'palear';
  const bolsas = [];
  for (let i = 0; i < 3; i++) {
    const b = granBolsa(0xeeeee6, 'RESPEL'); b.position.set(hx - 1.3 + i * 1.3, 0, z1 + 1.4); b.scale.y = .1; b.userData.temporal = true; ESC.obra.s.add(b); bolsas.push(b);
    for (let k = 1; k <= 10; k++) { b.scale.y = .1 + .9 * k / 10; const f = 1 - (i * 10 + k) / 30; mancha.scale.set(1.2 * (.15 + .85 * f), 1, .15 + .85 * f); await seg(.35); }
  }
  mancha.visible = false; t1.anim = t2.anim = 'quieto';
  // 3. el gestor de residuos peligrosos se lo lleva, con sus documentos
  const ca = CTX.vehiculo('estacas', 46, CALLE.carriles[0], -Math.PI / 2, { rotulo: 'RESPEL', color: 0xf2f2ee });
  await ca.recorrer([...ENTRA, [-6, 4.6], [4, 4.6], [hx - 3.5, z1 + 4.3]], { vmax: 4.5 });
  await decidirLimpieza(et);
  await Promise.all([t1, t2].map(async (t, k) => { for (let i = k; i < bolsas.length; i += 2) { const b = bolsas[i];
    await t.ir(b.position.x, b.position.z + .9, { mirar: [b.position.x, b.position.z] }); t.anim = 'agachar'; await seg(.4); b.removeFromParent();
    const c = granBolsa(0xeeeee6, 'RESPEL'); c.scale.setScalar(.55); t.cargar(c); await t.ir(ca.x - 1.5 + i * .4, ca.z - 1.7, { mirar: [ca.x, ca.z] }); t.soltar();
    const q = granBolsa(0xeeeee6, 'RESPEL'); q.scale.setScalar(.8); q.position.set(-1.4 + i * 1.0, 0, 0); ca.extras.carga.add(q); sfx('saco', { x: ca.x, z: ca.z }); } }));
  UI.novedad('El camión del gestor de <b>residuos peligrosos</b> sale con el manifiesto de carga.');
  const sal = lanzar(async () => { await ca.recorrer([[hx + 1, z1 + 4.5], [15, 5.5], [13, 7.8], [4, 7.6], [-6, 7.6], [-11.5, 10], ...SALE.slice(1)], { vmax: 4.5 }); CTX.quitarVehiculo(ca); });
  // 4. muestra de confirmación
  const ing = CTX.persona('suelos', -10.6, 16.8); ing.n = 'Ingeniera de suelos';
  await ing.ir(hx - .8, hz + .3, { mirar: [hx, hz] }); ing.anim = 'agachar'; await seg(1.2); ing.anim = 'quieto';
  await ing.decir('La muestra de confirmación salió limpia.', 3);
  piso.removeFromParent(); cinta.g.removeFromParent(); H.marca?.quitar?.(); H.g.removeFromParent();
  await sal;
  await Promise.all([t1.ir(-10.4, 17), t2.ir(-11, 17.4), ing.ir(-10.6, 16.8)]); CTX.quitarPersona(t1); CTX.quitarPersona(t2); CTX.quitarPersona(ing);
}

/* escalón 3 del plano: así se ve una obra sin punto limpio (vista previa y vuelve) */
async function avanceSinPunto() {
  const antes = (await import('./motor.js')).estadoMotor.activa; CTX.ver('obra'); VISTA.obra.target.set(-8, 0, 6); VISTA.obra.zoom = 1.9;
  const g = new THREE.Group(); const tipos = ['bolsas', 'lamina', 'madera', 'plastico', 'carton', 'pintura', 'ordinario', 'tubo', 'bolsas', 'madera', 'plastico', 'lamina'];
  tipos.forEach((t, i) => { const r = residuo(t); r.position.set(-7 + Math.sin(i * 2.3) * 2.2, i * .03, 6 + Math.cos(i * 1.7) * 1.8); r.rotation.y = i; g.add(r); });
  ESC.obra.s.add(g); await new Promise(r => setTimeout(r, 4200)); g.removeFromParent(); CTX.ver(antes);
}

/* para empezar en la etapa 1: la etapa 0 resuelta como la haría el residente */
export function resolverE00() {
  const et = S.datos.etapas.E00; R.inicio = new Date(2026, 1, 2); S.inicioObra = fechaDe(DIA_INICIO_OBRA); S.inicioObraTxt = fmtFecha(S.inicioObra, true);
  S.puntos = JSON.parse(JSON.stringify(RECOMENDADO)); dibujarPlano(S.puntos);
  S.gestores = { petreos: 'A', transporte: 'T1', gestorN: 'Gestor A', gestorQue: 'Planta de aprovechamiento de pétreos', transN: 'Transportador 1' };
  const m2 = et.momentos.M2; const filas = m2.filas.map(f => ({ n: f.n, tipo: f.tipo, m3: f.m3, den: f.ok, t: Math.round(f.m3 * f.ok * 10) / 10 }));
  const codigo = enBogota() ? 'PIN-GEN 2026-4821' : 'RCD-48210-2026'; S.registro = codigo;
  const dias = { ficha: 28, proyeccion: 46, plano: 68, gestores: 92, circular: 110, programa: 124, registro: 136, licencia: 150 };
  for (const e of et.entregables) { if (e.solo === 'bogota' && !enBogota()) continue; if (e.solo === 'hallazgo' && S.param.hallazgo === 'ninguno') continue;
    S.carpeta[e.id] = { n: txt(e.n), dia: dias[e.id] || 20, fecha: fechaDe(dias[e.id] || 20), datos: e.id === 'proyeccion' ? { total: Math.round(filas.reduce((a, f) => a + f.t, 0)), petreos: Math.round(filas.filter(f => f.tipo === 'Pétreos').reduce((a, f) => a + f.t, 0)), filas } : e.id === 'registro' ? { codigo } : e.id === 'hallazgo' ? { texto: 'Hallazgo del estudio de suelos.', plan: 'Caracterizar y planear el retiro.' } : {} }; }
  document.getElementById('nCarp').textContent = Object.keys(S.carpeta).length;
}

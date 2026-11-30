/* Arranque: carga los datos, arma el barrio y la oficina, muestra el lobby y corre las etapas.
   El bucle mueve el reloj, las personas, los vehículos y el tráfico. */
import * as THREE from 'three';
import { ESC, CADA_CUADRO, arrancar, usarEscena, VISTA, estadoMotor, etiqueta, MOVIL, precalentar } from './motor.js';
import { R, pasoReloj, AGENTES, seg, hastaDia } from './sim.js';
import { S, cargarDatos, txt, esc, enBogota } from './estado.js';
import { mundo, mecer, sueloY, Y_CALZADA, tapado } from './mundo.js';
import { oficina, OF } from './oficina.js';
import { animarPersonas, persona } from './personas.js';
import { animarVehiculos, trafico, vehiculo } from './vehiculos.js';
import { HUELLAS, choques, ruta, libreEn } from './geo.js';
import * as UI from './ui.js';
import { documento } from './docs.js';
import { RECOMENDADO } from './trazado.js';
import { perfil, guardarPerfil } from '../../comun/perfil.js';

export const MUNDO = { personas: [], vehiculos: [], trafico: null, cerramiento: null, puntos: {}, alCuadro: [] };
const $ = id => document.getElementById(id);

/* ---------- ayudas para las etapas ---------- */
export const CTX = {
  /* poner una persona en la obra */
  persona(rol, x, z, op = {}) { const p = persona(rol, op); p.poner(x, z, op.rumbo ?? 0); ESC.obra.s.add(p.raiz); MUNDO.personas.push(p); AGENTES.push(p); if (rol === 'residente') p.nombre('Tú', 'tu'); return p; },
  quitarPersona(p) { p.raiz.removeFromParent(); p.nombre(null); if (p.dice) p.dice.quitar(); MUNDO.personas.splice(MUNDO.personas.indexOf(p), 1); const i = AGENTES.indexOf(p); if (i >= 0) AGENTES.splice(i, 1); },
  vehiculo(tipo, x, z, rumbo, op = {}) { const v = vehiculo(tipo, op); v.poner(x, z, rumbo); ESC.obra.s.add(v.raiz); MUNDO.vehiculos.push(v); AGENTES.push(v); return v; },
  quitarVehiculo(v) { v.raiz.removeFromParent(); MUNDO.vehiculos.splice(MUNDO.vehiculos.indexOf(v), 1); const i = AGENTES.indexOf(v); if (i >= 0) AGENTES.splice(i, 1); },
  /* la cámara sigue lo que pasa, salvo que el jugador la esté moviendo */
  foco(x, z, zoom = null, escena = 'obra') {
    if (performance.now() - estadoMotor.ultimoToque < 7000) return; const v = VISTA[escena]; v.target.set(x, 0, z); if (zoom) v.zoom = zoom;
    // si un edificio tapa lo que pasa, la cámara gira sola al lado desde donde se ve (después el jugador puede girar)
    // se mira una zona (el punto y cuatro alrededor, a 2,5 m): solo cuenta como tapada si casi toda lo está
    const oculta = az => [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].filter(([a, b]) => tapado(x + a, z + b, az, 1.6)).length >= 4;
    if (escena === 'obra' && oculta(v.az)) for (const k of [1, -1, 2]) { const az = v.az + k * Math.PI / 2; if (!oculta(az)) { v.az = az; break; } }
  },
  ver(escena) { if (estadoMotor.activa !== escena) { usarEscena(escena); } },
  marcar(obj, html, escena = 'obra', alto = 1.2) { const e = etiqueta(obj, html, { clase: 'marca', escena, alto }); (MUNDO.marcas ||= []).push(e); return e; },
  limpiarMarcas() { for (const e of MUNDO.marcas || []) e.quitar(); MUNDO.marcas = []; },
};

/* ---------- lobby ----------
   Portada sobre el barrio en 3D (la cámara gira despacio detrás) y el panel para armar la obra.
   Conserva .seg[data-k] [data-v], #lNom y #lEmp: los usa la prueba automática. */
function lobby() {
  return new Promise(res => {
    window.SIM_SONIDO?.ambiente('lobby');
    let p = { ...S.param }; try { Object.assign(p, JSON.parse(localStorage.getItem('formaate-sim') || '{}')); } catch (_) { }
    // nombre y apariencia vienen del perfil compartido del portal ForMAATe; si se cambian aquí, se guardan allá
    { const pf = perfil(); p.nombre = pf.nombre; p.apariencia = pf.apariencia; }
    if (S.demo) p.etapaInicial = 'E00';   // la demo es solo la etapa 0
    const alPerfil = () => { const pf = perfil(); if (pf.nombre !== p.nombre.trim() || pf.apariencia !== p.apariencia) guardarPerfil({ nombre: p.nombre, apariencia: p.apariencia }); };
    const L = $('lobby'); L.style.display = 'grid'; document.body.classList.add('en-lobby');
    // la cámara recorre el barrio mientras se escoge; al empezar vuelve a su sitio
    const v0 = { az: VISTA.obra.az, zoom: VISTA.obra.zoom, target: VISTA.obra.target.clone() };
    let girando = true; VISTA.obra.zoom = MOVIL ? .9 : 1.02; VISTA.obra.target.set(1, 0, 4);
    let tGiro = 0; CADA_CUADRO.push(dt => { if (!girando) return; tGiro += dt; VISTA.obra.az = v0.az + Math.sin(tGiro * .09) * .42; });   // vaivén suave, sin mostrar los bordes del mundo
    const ic = n => `<svg class="i"><use href="#i-${n}"/></svg>`;
    let primera = true;
    // opción: [valor, título, detalle, deshabilitada, ícono]
    // en las tarjetas grandes, «i» es el número de la etapa en una insignia en vez de un ícono
    const seg = (k, ops, { n = ops.length, grande = false } = {}) => `<div class="seg ${grande ? 'grande' : ''}" data-k="${k}" style="--n:${n}">${ops.map(([v, t, s, dis, i]) =>
      `<button data-v="${v}" class="${p[k] === v ? 'on' : ''}" aria-pressed="${p[k] === v}" ${dis ? 'disabled title="Disponible más adelante"' : ''}>${grande ? `<span class="num"><small>Etapa</small><b>${i}</b></span>` : i && !dis ? ic(i) : ''}<span>${grande ? `<b>${t}</b>` : t}${s ? `<small>${s}</small>` : ''}</span>${dis ? `<em>${ic('candado')}</em>` : ''}</button>`).join('')}</div>`;
    const pinta = () => {
      const scroll = L.querySelector('.cuerpo')?.scrollTop || 0;
      L.innerHTML = `<section class="portada ${primera ? 'entra' : ''}">
          <button class="volver" id="lVolver" title="Volver al portal ForMAATe" aria-label="Volver a ForMAATe">${ic('flecha')}<img class="flor" src="../marca/maat-flor.png" alt=""><img src="../marca/formaate-texto-blanco.svg" alt="ForMAATe"></button>
          <span class="sello-sim"><img src="../marca/sim-rcd.svg" alt="">Simulador de obra</span>
          <h1>Sim <span>RCD</span></h1>
          <p class="lema">Un proyecto de vivienda, desde los estudios hasta la entrega, con todo lo que pide la norma de <b>residuos de construcción y demolición</b>. Maat te guía en cada paso.</p>
          <div class="chips"><span>${ic('obra')}<span>18 etapas<small>de obra</small></span></span><span>${ic('norma')}<span>Nacional y Bogotá<small>Norma vigente</small></span></span><span>${ic('apr')}<span>Separar y aprovechar<small>Meta de la obra</small></span></span></div>
        </section>
        <section class="panel ${primera ? 'entra' : ''}">
          <header>${ic('casco')}<div><b>Nueva obra</b><small>Escoge cómo quieres vivir el proyecto</small></div></header>
          <div class="cuerpo">
            <div class="campo"><label>Tu nombre (opcional)</label><input id="lNom" value="${esc(p.nombre)}" maxlength="40" placeholder="¿Cómo te llamamos en la obra?" autocomplete="off"></div>
            <div class="campo"><label>Cómo te ves en la obra <small>solo cambia tu personaje</small></label>${seg('apariencia', [['mujer', 'Mujer', '', false, 'persona'], ['hombre', 'Hombre', '', false, 'persona'], ['neutro', 'Prefiero no decir', '', false, 'persona']])}</div>
            <div class="campo"><label>Tu papel en la obra</label>${seg('perfil', [['residente', 'Residente ambiental o SST', 'Todo el cumplimiento', false, 'casco'], ['director', 'Dirección de obra', '', true, 'persona'], ['operario', 'Operación', '', true, 'obra'], ['transportador', 'Transporte', '', true, 'volqueta']], { n: 2 })}</div>
            <div class="campo"><label>Norma que aplica</label>${seg('norma', [['nacional', 'Nacional', 'Res. 472 y 1257', false, 'norma'], ['bogota', 'Bogotá', 'Nacional + Decreto 646', false, 'ciudad']])}</div>
            ${p.norma === 'nacional' ? `<div class="campo"><label>Categoría del municipio <small>define la meta</small></label>${seg('municipio', [['Especial', 'Especial'], ['1-3', '1, 2 y 3'], ['4-6', '4, 5 y 6']])}</div>` : ''}
            <div class="campo"><label>Vivienda</label>${seg('vis', [['novis', 'No VIS', 'Vivienda no social', false, 'edificio'], ['vis', 'VIS', 'De interés social', false, 'casa']])}</div>
            <div class="campo"><label>Lo que encuentra el estudio de suelos</label>${seg('hallazgo', [['ninguno', 'Sin hallazgos', 'Terreno limpio', false, 'terreno'], ['enterrados', 'Enterrados', 'Residuos de un botadero viejo', false, 'escombro'], ['contaminado', 'Contaminada', 'Tierra con hidrocarburos', false, 'gota']])}</div>
            <div class="campo"><label>Empezar en</label>${seg('etapaInicial', [['E00', 'Estudios y diseños', 'Unos 8 minutos', false, '0'], S.demo ? ['E01', 'Preliminares', 'Pronto', true, '1'] : ['E01', 'Preliminares', 'Etapa 0 ya resuelta', false, '1']], { grande: true })}</div>
          </div>
          <div class="pie"><button id="lEmp">Empezar el proyecto ${ic('flecha')}</button><p class="ref">${ic('peligro')}<span>${S.demo ? '<b>Demo:</b> por ahora se juega la etapa 0 de 18; las demás vienen pronto.' : 'Por ahora están las etapas 0 y 1 de 18.'} <b>Contenido por validar</b> con el equipo de Maat; los gestores y el proyecto son de ejemplo.</span></p></div>
        </section>`;
      primera = false; L.querySelector('.cuerpo').scrollTop = scroll;
      $('lVolver').onclick = () => { p.nombre = $('lNom').value; alPerfil(); window.SIM_SONIDO?.sfx?.('clic'); location.href = '../'; };
      $('lNom').onchange = () => { p.nombre = $('lNom').value; alPerfil(); };
      L.querySelectorAll('.seg').forEach(s => s.querySelectorAll('button').forEach(b => b.onclick = () => { p[s.dataset.k] = b.dataset.v; p.nombre = $('lNom').value; if (s.dataset.k === 'apariencia') alPerfil(); pinta(); }));
      $('lNom').onkeydown = e => { if (e.key === 'Enter') $('lEmp').click(); };
      $('lEmp').onclick = () => {
        p.nombre = $('lNom').value.trim(); alPerfil(); S.param = p; try { localStorage.setItem('formaate-sim', JSON.stringify(p)); } catch (_) { }
        girando = false; VISTA.obra.az = v0.az; VISTA.obra.zoom = v0.zoom; VISTA.obra.target.copy(v0.target); usarEscena('obra', { suave: false });
        L.style.display = 'none'; document.body.classList.remove('en-lobby'); res();
      };
    };
    pinta();
  });
}

/* ---------- prueba automática: nada se monta, todo se amarra ---------- */
export function prueba() {
  const out = { choques: choques(), datos: [], ok: true };
  const obs = new Set(S.datos.obligaciones.lista.map(o => o.id));
  for (const [id, et] of Object.entries(S.datos.etapas)) {
    for (const t of et.tareas) { if (t.ob && !obs.has(t.ob)) out.datos.push(`${id} ${t.id}: obligación ${t.ob} no existe`); if (t.momento && !et.momentos[t.momento]) out.datos.push(`${id} ${t.id}: momento ${t.momento} no existe`); }
    for (const [mid, m] of Object.entries(et.momentos)) { if (!obs.has(m.ob)) out.datos.push(`${id} ${mid}: obligación ${m.ob} no existe`); }
    for (const e of et.entregables) if (/\{\w+\}/.test(txt(e.n))) out.datos.push(`${id} entregable ${e.id}: texto sin llenar`);
  }
  for (const n of ['nacional', 'bogota']) { const prev = S.param.norma; S.param.norma = n; for (const k of ['OB-PROGRAMA', 'OB-REGISTRO', 'OB-GESTORES']) { const v = txt('{registro}{plazo}{verificar}'); if (/\{/.test(v)) out.datos.push(`norma ${n}: faltan datos`); } S.param.norma = prev; }
  out.ok = !out.choques.length && !out.datos.length;
  return out;
}

/* ---------- arranque ---------- */
async function iniciar() {
  const C = window.CARGA || { paso() { }, fin() { }, error() { } };
  // deja pintar la barra entre paso y paso (con tope de tiempo: en una pestaña oculta no hay cuadros)
  const cuadroO = () => new Promise(r => { requestAnimationFrame(() => r()); setTimeout(r, 120); });
  const respiro = () => cuadroO().then(() => new Promise(r => setTimeout(r, 0)));
  C.paso('Leyendo la norma', 22);
  try { await cargarDatos(); } catch (e) { C.error('No se pudieron leer los datos de la simulación. Abre esta página desde el servidor de prueba.'); return; }
  C.paso('Construyendo el barrio', 40); await respiro();
  mundo(ESC.obra);
  C.paso('Amoblando la oficina', 52); await respiro();
  oficina();
  MUNDO.trafico = trafico(ESC.obra.s, MOVIL ? 4 : 6);
  C.paso('Despertando a Maat', 64); await respiro();
  UI.ponerDocs(documento); UI.iniciarMaatilda();
  CADA_CUADRO.push(dt => {
    const K = pasoReloj(dt);
    // acelerado, el paso de cada cuadro es más largo (como en la prueba automática); se limita para que nadie se salte un choque
    const k = Math.min(K, .14);
    animarPersonas(MUNDO.personas, k, R.seg); animarPersonas(Object.values(OF.personas), k, R.seg); animarVehiculos(MUNDO.vehiculos, k); MUNDO.trafico.paso(k);
    for (const v of MUNDO.vehiculos) v.raiz.position.y = sueloY(v.x, v.z); for (const v of MUNDO.trafico.autos) v.raiz.position.y = Y_CALZADA;
    mecer(R.seg); for (const f of MUNDO.alCuadro) f(K);
  });
  // todo se carga y se compila detrás de la pantalla de carga: así la portada entra sin tirones ni destellos
  C.paso('Preparando los materiales', 78); await respiro();
  await precalentar();
  C.paso('Esperando a Maat', 90);
  await Promise.race([UI.MAA.cargada, new Promise(r => setTimeout(r, 45000))]);
  arrancar();
  C.paso('Últimos retoques', 97);
  for (let i = 0; i < 24; i++) await cuadroO();   // la cámara y las sombras ya en su sitio
  C.fin();
  window.SIM = { S, R, MUNDO, CTX, prueba, HUELLAS, ruta, libreEn, AGENTES, UI, OF };
  if (new URLSearchParams(location.search).has('prueba')) { console.log('PRUEBA', JSON.stringify(prueba())); }
  const foto = new URLSearchParams(location.search).get('foto');
  if (foto) import('./fotos.js').then(m => m.correrFoto(foto));
  await lobby();
  window.SIM_SONIDO?.ambiente(estadoMotor.activa);
  setInterval(() => { if (S.etapa) UI.pintarReloj(S.datos.etapas[S.etapa].dias); UI.pintarIndicadores(); }, 250);
  const { etapaE00, resolverE00 } = await import('./e00.js');
  const { etapaE01 } = await import('./e01.js');
  if (S.demo) { await etapaE00(); return; }   // la demo termina con la etapa 0 (ver finDemo en e00.js)
  if (S.param.etapaInicial === 'E01') { resolverE00(); } else { await etapaE00(); }
  await etapaE01();
}
iniciar();

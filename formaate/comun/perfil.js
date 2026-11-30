/* Perfil del jugador compartido por todas las herramientas de ForMAATe (portal, Sim RCD, ReciHogar…).
   Vive en el navegador (localStorage): nombre, apariencia y el avance en cada herramienta.
   Uso como módulo:  import { perfil, guardarPerfil, progreso, guardarProgreso } from '../comun/perfil.js';
   Uso sin módulos:  <script src="../comun/perfil.js" type="module"></script> y luego window.FORMAATE_PERFIL.

   Avance de una herramienta (lo escribe cada una cuando el jugador avanza):
     guardarProgreso('simrcd', { texto: 'Etapa 1 de 18 · Preliminares', pct: 11, terminado: false })
   El portal lo muestra en la tarjeta de esa herramienta. */
const CLAVE = 'formaate-perfil', CPROG = 'formaate-progreso';
const leer = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (e) { return d; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const APARIENCIAS = ['mujer', 'hombre', 'neutro'];

/* el perfil actual; si no hay, se arma con lo que el jugador ya había puesto en Sim RCD */
export function perfil() {
  let p = leer(CLAVE, null);
  if (!p) {
    const sim = leer('formaate-sim', {}) || {};
    p = { nombre: sim.nombre || '', apariencia: APARIENCIAS.includes(sim.apariencia) ? sim.apariencia : 'neutro', creado: null };
  }
  return { nombre: String(p.nombre || '').slice(0, 40), apariencia: APARIENCIAS.includes(p.apariencia) ? p.apariencia : 'neutro', creado: p.creado || null };
}
export const tienePerfil = () => !!leer(CLAVE, null);
export function guardarPerfil(cambios = {}) {
  const p = { ...perfil(), ...cambios };
  p.nombre = String(p.nombre || '').trim().slice(0, 40);
  if (!APARIENCIAS.includes(p.apariencia)) p.apariencia = 'neutro';
  p.creado ||= new Date().toISOString(); p.actualizado = new Date().toISOString();
  escribir(CLAVE, p);
  // Sim RCD guarda su configuración aparte: se mantiene al día con el nombre y la apariencia
  const sim = leer('formaate-sim', null); if (sim) escribir('formaate-sim', { ...sim, nombre: p.nombre, apariencia: p.apariencia });
  avisar(); return p;
}
export function borrarPerfil() { try { localStorage.removeItem(CLAVE); localStorage.removeItem(CPROG); } catch (e) { } avisar(); }

/* avance por herramienta: { texto, pct (0-100), terminado, fecha } */
export function progreso(id) { return (leer(CPROG, {}) || {})[id] || null; }
export function todoElProgreso() { return leer(CPROG, {}) || {}; }
export function guardarProgreso(id, datos = {}) {
  const todo = todoElProgreso();
  todo[id] = { ...(todo[id] || {}), ...datos, fecha: new Date().toISOString() };
  if (todo[id].pct != null) todo[id].pct = Math.max(0, Math.min(100, Math.round(todo[id].pct)));
  escribir(CPROG, todo); avisar(); return todo[id];
}

/* saludo sin género: «Hola, Laura» o «Hola» */
export const saludo = () => { const n = perfil().nombre; return n ? `Hola, ${n}` : 'Hola'; };

function avisar() { try { dispatchEvent(new CustomEvent('formaate-perfil')); } catch (e) { } }
try { window.FORMAATE_PERFIL = { perfil, tienePerfil, guardarPerfil, borrarPerfil, progreso, todoElProgreso, guardarProgreso, saludo }; } catch (e) { }

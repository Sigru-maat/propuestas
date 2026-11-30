"""Pasa la bitácora vieja de ForMAATe (bitacora.json v0 + proceso, norma, guion, catálogo) al formato de la plantilla única.
Uso: python3 -I convertir.py <carpeta artefactos/formaate> <salida.json>"""
import json, os, re, sys

R = sys.argv[1]; OUT = sys.argv[2]
J = lambda f: json.load(open(os.path.join(R, f), encoding='utf-8'))
b = J('archivo/bitacora-v0/bitacora.json') if os.path.exists(os.path.join(R, 'archivo/bitacora-v0/bitacora.json')) else J('bitacora.json')
proc = J('proceso.json'); norma = J('norma.json'); guion = J('guion.json'); herr = J('herramientas.json')
HOY = '2026-11-29'

# estados viejos → los cinco de la plantilla
EST = {'idea': 'idea', 'por definir': 'idea', 'por decidir': 'idea', 'por diseñar': 'diseno', 'por validar': 'diseno', 'nuevo': 'diseno',
       'prototipo': 'construccion', 'en prototipo': 'construccion', 'en curso': 'construccion', 'abierto': 'construccion', 'pendiente': 'construccion',
       'activo': 'listo', 'hecho': 'listo', 'validado': 'listo', 'decidido': 'listo', 'registrado': 'listo', 'corregido por Erik': 'listo',
       'en pausa': 'pausa', 'descartado': 'pausa', 'por hacer': 'idea'}
est = lambda s, d='idea': EST.get((s or '').strip(), d)
n = [0]
def T(titulo, estado='idea', desc='', quien='', fecha='', area='', id=None, **k):
    n[0] += 1
    t = {'id': id or f't{n[0]:03d}', 'titulo': titulo, 'estado': estado}
    if desc: t['descripcion'] = desc
    if quien: t['quien'] = quien
    if fecha: t['fecha'] = fecha
    if area: t['area'] = area
    t.update({k2: v for k2, v in k.items() if v})
    return t
G = lambda grupo, tarjetas, area='', nota='': {k: v for k, v in {'grupo': grupo, 'area': area, 'nota': nota, 'tarjetas': tarjetas}.items() if v}
lista = lambda xs: '\n'.join('- ' + x for x in xs)

# ---------------- Resumen ----------------
activas = [h for h in herr['herramientas'] if h['estado'] == 'activo']
pronto = [h for h in herr['herramientas'] if h['estado'] != 'activo']
resumen = [
    G('Qué es ForMAATe', [
        T('Portal de juegos y simuladores de Maat', 'construccion',
          'ForMAATe es la colección de herramientas de aprendizaje de Maat sobre residuos: el **hogar**, la **oficina** y la **construcción y demolición (RCD)**. '
          'Cada herramienta se juega aparte y todas comparten la marca, la guía (Maat), la pantalla de carga y el perfil del jugador.\n'
          'Sitio propio previsto: **formaate.maat.com.co**. Hoy se publica en pruebas en nueva.maat.com.co/formaate/ (lo publica Nicolás).',
          'Chat Oficina · ForMAATe', HOY, 'portal', id='res-que-es'),
    ] + [T(h['nombre'], 'construccion' if h.get('demo') else 'listo', h['descripcion'] + (f"\n{h['detalle']}" if h.get('detalle') else ''), '', HOY, h['id'],
           id=f'res-{h["id"]}', imagen=h.get('portada') or h.get('sello')) for h in activas]
      + [T(h['nombre'], 'idea', h['descripcion'], '', HOY, 'portal', id=f'res-{h["id"]}', imagen=h.get('sello')) for h in pronto]),
]

# ---------------- Proceso ----------------
portal_proc = G('Portal', [
    T('1. Pantalla de carga', 'listo', 'Aparece al instante con el logo de Maat y ForMAATe, una barra real por etapas y frases divertidas. Entra con un fundido.', '', '2026-11-27', 'portal', id='pro-carga'),
    T('2. Perfil (opcional)', 'listo', 'Nombre y apariencia (mujer, hombre o prefiero no decir). Sirve en las herramientas que se juegan solo, como Sim RCD.', '', '2026-11-27', 'portal', id='pro-perfil'),
    T('3. Carrusel de herramientas', 'listo', 'SepaR³a primero, Sim RCD como demo y las que vienen (SimRemodela, SimHSEQ). Se desliza con flechas, rueda, arrastrando o con el dedo.', '', '2026-11-29', 'portal', id='pro-carrusel'),
    T('4. Cada herramienta vuelve al portal', 'listo', 'Botón «← ForMAATe» en cada herramienta; el avance queda en su tarjeta.', '', '2026-11-27', 'portal', id='pro-volver'),
], 'portal')
etapas = []
for e in proc['etapas']:
    d = (e.get('jugable') or '') + ('\n' if e.get('jugable') else '') + lista(e.get('actividades', []))
    etapas.append(T(f"{e['id']} · {e['n']}", 'construccion' if e.get('estado_juego') == 'prototipo' or e['id'] in ('E00', 'E01') else 'idea',
                    d, '', proc.get('actualizado', ''), 'simrcd', id=f"pro-{e['id']}", etiquetas=[e.get('grupo', '')]))
separa_proc = G('SepaR³a', [
    T('Un día en el edificio de Maat', 'listo', 'Tres pisos: la casa (piso 2), la oficina (piso 1) y la cafetería (piso 0). Maat explica en grande y da el pitazo inicial.', 'Chat Residuos del hogar', '2026-11-27', 'separa', id='pro-sep-dia'),
    T('Turnos por equipo', 'listo', 'De 1 a 4 equipos frente a un solo computador. 1 o 2 turnos por piso, de 30 s a 1½ min; la clase dura unos 20 minutos.', 'Chat Residuos del hogar', '2026-11-27', 'separa', id='pro-sep-turnos'),
    T('Momentos y consejo R³', 'listo', 'En cada piso, cada equipo responde un momento de decisión (la mayoría sobre las 3R) y Maat cierra con un consejo para reducir.', 'Chat Residuos del hogar', '2026-11-27', 'separa', id='pro-sep-momentos'),
    T('Pregunta Maat y cierre', 'listo', 'Pregunta final por equipo, cinemática «El mundo vuelve a fluir» y diagnóstico «El equilibrio también se aprende».', 'Chat Residuos del hogar', '2026-11-28', 'separa', id='pro-sep-cierre'),
], 'separa')
proceso = [portal_proc, separa_proc, G('Sim RCD · 18 etapas de la obra', etapas, 'simrcd', 'Hoy se juegan la 0 y la 1; en el portal solo la 0, como demo.')]

# ---------------- Reglas ----------------
reglas = [
    G('SepaR³a · puntaje', [
        T('Caneca correcta', 'listo', '+10, más hasta +5 por rapidez y +5 de racha desde el tercero seguido.', '', '2026-11-27', 'separa', id='reg-sep-1'),
        T('Vaciar y lavar', 'listo', '+5 si había que vaciarlo o lavarlo y se hizo. Caneca correcta sin prepararlo: −3. Sucio no es negra: lo aprovechable se lava y va a la blanca.', '', '2026-11-27', 'separa', id='reg-sep-2'),
        T('Errores', 'listo', 'Caneca equivocada: −5 (−8 si hay un peligroso de por medio).', '', '2026-11-27', 'separa', id='reg-sep-3'),
        T('Momentos y Pregunta Maat', 'listo', 'Momento: +10 o −3. Pregunta Maat: +20 (15 con 50:50) o −5.', '', '2026-11-27', 'separa', id='reg-sep-4'),
    ], 'separa'),
    G('Sim RCD', [
        T('El ritmo lo pone la capacitación', 'listo', 'El jugador solo pausa; el trabajo de obra va acelerado y vuelve a normal cuando alguien habla o hay que decidir.', '', '2026-11-24', 'simrcd', id='reg-sim-ritmo'),
        T('Conocimiento y ayudas de Maat', 'listo', '100 % es decidir bien a la primera y sin ayuda. Las pistas del «?» cuestan 2, 5 y 10 puntos. El cumplimiento de la norma es el premio al cierre de cada etapa.', '', '2026-11-26', 'simrcd', id='reg-sim-conoc'),
    ], 'simrcd'),
    G('Prototipo de Estructura (archivado)', [T(r['t'], 'pausa', r['d'], '', '', 'simrcd', id=f'reg-est-{i}') for i, r in enumerate(b.get('reglas', []))], 'simrcd', 'El diorama de Estructura quedó en archivo/estructura/.'),
]

# ---------------- Personajes ----------------
pj = guion['personaje']
personajes = [G('Maat, la guía de todas las herramientas', [
    T('Maat', 'construccion', f"{pj.get('quien','')}\n**Personalidad:** {pj.get('personalidad','')}\n**Trato:** {pj.get('trato','')}\n**Voz:** {pj.get('voz','')} · Kate 2 (ElevenLabs).",
      'Chat Maatilda', HOY, 'maat', id='per-maat', imagen='marca/maat-flor.png'),
    T('Gestos al explicar', 'listo', 'Presentar, señalar, contar, asentir y espera. Los escoge sola según lo que dice.', 'Chat Maatilda', '2026-11-25', 'maat', id='per-maat-gestos'),
    T('Sonrisa con ojos abiertos y parpadeo natural', 'listo', 'En «feliz» y «orgullosa» ya sonríe con los ojos abiertos.', 'Chat Maatilda', '2026-11-28', 'maat', id='per-maat-ojos'),
] + [T(e['n'], est(e.get('estado')), (e.get('idea') or '') + (f"\nMomento: {e['momento']}" if e.get('momento') else ''), '', '', 'maat', id=f"per-esc-{e['id']}") for e in b.get('escenas', [])[:8]], 'maat'),
    G('Personas', [
        T('Oficina y obra de Sim RCD', 'listo', 'Mitad mujeres y mitad hombres, funciones sin estereotipos. Murmullo en «simlish» al hablar.', 'Chat SimRCD', '2026-11-26', 'simrcd', id='per-sim-gente'),
        T('La casa, la oficina y la cafetería de SepaR³a', 'listo', 'Una pareja con su bebé y su perro en la casa; gente de oficina y de cafetería.', 'Chat Residuos del hogar', '2026-11-27', 'separa', id='per-sep-gente'),
    ])]

# ---------------- Sonido ----------------
ind_sim = J('audio/sim/indice.json'); ind_sep = J('audio/separa/indice.json')
voz = [T('Sim RCD · ' + (c.get('origen') or t[:60]), 'listo', t, 'Kate 2 · ElevenLabs', (c.get('fecha') or '')[:10], 'simrcd', id=f'son-sim-{c["archivo"]}', audio=f'audio/sim/{c["archivo"]}.mp3') for t, c in ind_sim.items()]
_vistos = set(); _sep = []
for _t, _c in ind_sep.items():
    _o = (_c.get('origen') or '').rstrip(' 0123456789')
    if _o in _vistos: continue
    _vistos.add(_o); _sep.append((_t, _c))
voz_sep = [T('SepaR³a · ' + (c.get('origen') or t[:60]), 'listo', t, 'Kate 2 · ElevenLabs', (c.get('fecha') or '')[:10], 'separa', id=f'son-sep-{c["archivo"]}', audio=f'audio/separa/{c["archivo"]}.mp3') for t, c in _sep[:6]]
sonido = [
    G('Voz de Maat', voz + voz_sep, 'maat', f'Hay {len(ind_sim)} frases con audio en Sim RCD y {len(ind_sep)} en SepaR³a. Antes de generar más se pide aprobación de créditos.'),
    G('Efectos, ambiente y música', [
        T('Sim RCD: sonido hecho en el navegador', 'listo', 'Efectos de obra, motores y pito de reversa, ambiente de oficina (interior) y de proyecto (exterior), música en el menú y al cierre, murmullos en simlish. Se escuchan en simrcd/sonidos.html.', 'Chat SimRCD', '2026-11-26', 'simrcd', id='son-sim-efectos'),
        T('SepaR³a: sonido propio', 'listo', 'Ambiente por piso, música y efectos propios. Se escuchan en separa/sonidos.html.', 'Chat Residuos del hogar', '2026-11-27', 'separa', id='son-sep-efectos'),
    ] + [T(s['n'], est(s.get('estado')), '', '', '', 'portal', id=f'son-v0-{i}') for i, s in enumerate(b.get('sonidos', []))]),
]

# ---------------- Arte y 3D ----------------
arte = [
    G('Marca', [
        T('Logo de ForMAATe', 'listo', 'Flor original de Maat junto al nombre ForMAATe, con MAAT en verde.', 'Chat Oficina · ForMAATe', '2026-11-26', 'portal', id='art-logo', imagen='marca/formaate.svg'),
        T('Sellos de las herramientas', 'listo', 'Un solo sistema: mismo cuadro, pictograma de línea en carbón y acento verde Maat.', '', '2026-11-27', 'portal', id='art-sellos', imagen='marca/sim-rcd.svg'),
        T('Sello de SepaR³a', 'listo', 'Tres canecas y un residuo que cae.', '', '2026-11-27', 'separa', id='art-sello-sep', imagen='marca/separa.svg'),
        T('Sello de SimRemodela', 'diseno', 'Casa y rodillo.', '', '2026-11-27', 'portal', id='art-sello-rem', imagen='marca/sim-remodela.svg'),
        T('Sello de SimHSEQ', 'diseno', 'Casco y chulo verde.', '', '2026-11-29', 'portal', id='art-sello-hseq', imagen='marca/sim-hseq.svg'),
    ], 'portal'),
    G('Escenas 3D', [
        T('Sim RCD: barrio, proyecto y oficina', 'listo', 'Rediseño visual 2.0 con jueces a ciegas; regla de Erik: nunca bajar del nivel alcanzado.', 'Chat SimRCD', '2026-11-25', 'simrcd', id='art-sim-3d', imagen='comun/portadas/simrcd.jpg'),
        T('SepaR³a: edificio de 3 pisos', 'listo', 'Casa blanca y zen, oficina y cafetería, con 60 residuos modelados.', 'Chat Residuos del hogar', '2026-11-28', 'separa', id='art-sep-3d', imagen='comun/portadas/separa.jpg'),
    ]),
    G('Arte del prototipo de Estructura (archivado)', [T(a['n'], est(a.get('estado')), '', '', '', 'simrcd', id=f'art-v0-{i}') for i, a in enumerate(b.get('arte', []))], 'simrcd'),
]

# ---------------- Contenido ----------------
contenido = [
    G('Norma de RCD (Sim RCD)', [T(f"{p['id']} · {p['t']}", 'diseno',
        f"**Nacional:** {p.get('nacional',{}).get('que','')} ({p.get('nacional',{}).get('ref','')})" + (f"\n**Bogotá:** {p['bogota'].get('que','')} ({p['bogota'].get('ref','')})" if p.get('bogota') else ''),
        'Por validar con ingeniería', norma.get('actualizado', ''), 'simrcd', id=f"con-{p['id']}", etiquetas=[p.get('fase', '')]) for p in norma['procedimientos']], 'simrcd',
      'Matriz verificada con fuentes; falta la validación del equipo de Maat.'),
    G('Norma de separación (SepaR³a)', [T('Separación en la fuente: casa y oficina', 'listo', 'Verificada con fuentes en separa/NORMA.md: código de colores (blanca, negra, verde) y posconsumo.', 'Chat Residuos del hogar', '2026-11-27', 'separa', id='con-sep-norma')], 'separa'),
    G('Fichas de residuos', [T(f"{c['ficha']} · {c['n']}", est(c.get('estado')), f"Escena: {c.get('escena','')}", '', '', 'simrcd', id=f"con-ficha-{c['ficha']}") for c in b.get('contenido', [])], 'simrcd'),
]
perfiles = [G('Perfiles de jugador', [T(p['n'], est(p.get('estado')), f"Para: {p.get('para','')}", '', '', 'simrcd', id=f'perf-{i}') for i, p in enumerate(b.get('perfiles', []))], 'simrcd')]

# ---------------- Pendientes ----------------
def area_de(t):
    t = t.lower()
    return 'separa' if 'separ' in t else 'maat' if ('maat' in t and 'voz' in t) or 'cara de maat' in t else 'portal' if any(x in t for x in ('portal', 'publica', 'monetiz')) else 'simrcd'
vistos = set(); pend = []
for p in b.get('pendientes', []):
    t = p['t'] if isinstance(p, dict) else p
    if t in vistos or 'Regenerar 2 audios' in t: continue
    vistos.add(t); pend.append(T(t, 'idea', '', p.get('quien', '') if isinstance(p, dict) else '', '', area_de(t)))
pend = [
    T('Volver a publicar en pruebas la última versión', 'construccion', 'En nueva.maat.com.co/formaate/ quedó la del 26 nov. Ver los pasos en chats/LEEME.md.', 'Nicolás', '2026-11-27', 'portal', id='pen-publicar'),
    T('Sitio propio formaate.maat.com.co', 'idea', 'Subdominio y flujo de publicación (armar-sitio.sh).', 'Nicolás', '2026-11-26', 'portal', id='pen-sitio'),
    T('Jugar las etapas 0 y 1 de Sim RCD y escuchar los murmullos', 'idea', '', 'Erik', '2026-11-26', 'simrcd', id='pen-jugar-sim'),
] + pend

# ---------------- Decisiones y versiones ----------------
dec = [T(d['t'][:110] + ('…' if len(d['t']) > 110 else ''), 'listo', d['t'] if len(d['t']) > 110 else '', 'Erik', d.get('fecha', ''), area_de(d['t'])) for d in b.get('decisiones', [])]
dec = [
    T('Bitácora con un solo formato para todos los proyectos', 'listo', 'ForMAATe arma la primera y es la plantilla de referencia.', 'Erik', HOY, 'portal', id='dec-bitacora'),
    T('Portal en carrusel: SepaR³a primero y Sim RCD como demo de la etapa 0', 'listo', 'Vienen SimRemodela y SimHSEQ.', 'Erik', HOY, 'portal', id='dec-carrusel'),
    T('El nombre es ForMAATe (antes ForMAATdonos), en todo', 'listo', '', 'Erik', '2026-11-26', 'portal', id='dec-nombre'),
] + sorted(dec, key=lambda t: t.get('fecha', ''), reverse=True)
def area_v(v):
    return 'simrcd' if 'sim' in v else 'simrcd'
ver = [T(f"v{v['v']}", 'listo', lista(v['cambios']), '', v.get('fecha', ''), area_v(v['v']), id=f"ver-{v['v']}") for v in sorted(b.get('versiones', []), key=lambda v: v.get('fecha', ''), reverse=True)]

# ---------------- Comentarios registrados ----------------
com = []
for c in b.get('comentarios', []):
    com.append({'id': c['id'], 'fecha': c.get('fecha', '')[:10], 'area': 'simrcd', 'tarjeta': '', 'donde': f"{c.get('elemento',{}).get('tipo','')}: {c.get('elemento',{}).get('nombre','')}",
                'texto': c.get('texto', ''), 'estado': 'resuelto' if c.get('estado') in ('hecho', 'descartado', 'registrado') else 'abierto', 'respuesta': c.get('respuesta', '')})

out = {
    'plantilla': 'bitacora-1',
    'proyecto': {
        'nombre': 'ForMAATe', 'subtitulo': 'Juegos y simuladores de Maat sobre residuos',
        'version': 'Portal 1.2 · Sim RCD 2.4 · SepaR³a 1.x', 'actualizado': HOY,
        'que_es': 'Colección de herramientas de aprendizaje sobre residuos del hogar, la oficina y la construcción y demolición. Cada herramienta se juega aparte; todas comparten la marca, la guía (Maat), la pantalla de carga y el perfil del jugador.',
        'espera': ['Jugar SepaR³a y la demo de Sim RCD y comentar aquí lo que no convenza.', 'Aprobar créditos de ElevenLabs antes de generar más frases de Maat.', 'Confirmar con Nicolás la publicación en formaate.maat.com.co.'],
    },
    'areas': [{'id': 'portal', 'nombre': 'Portal'}, {'id': 'separa', 'nombre': 'SepaR³a'}, {'id': 'simrcd', 'nombre': 'Sim RCD'}, {'id': 'maat', 'nombre': 'Maat'}],
    'enlaces': [
        {'titulo': 'Portal en pruebas', 'url': 'https://nueva.maat.com.co/formaate/', 'tipo': 'pruebas', 'nota': 'Lo publica Nicolás desde la rama formaate.'},
        {'titulo': 'Portal en producción', 'url': 'https://formaate.maat.com.co/', 'tipo': 'produccion', 'nota': 'Todavía no existe: pedido a Nicolás.'},
        {'titulo': 'Portal en el computador de Erik', 'url': 'http://localhost:8770/', 'tipo': 'local', 'nota': 'Servidor de prueba del Mac.'},
        {'titulo': 'Código (PR 17, rama formaate)', 'url': 'https://github.com/Sigru-maat/Oficina/pull/17', 'tipo': 'fuente', 'nota': 'artefactos/formaate/'},
    ],
    'extras': [{'id': 'perfiles', 'nombre': 'Perfiles', 'emoji': '👥', 'despues': 'contenido'}],
    'secciones': {'resumen': resumen, 'proceso': proceso, 'reglas': reglas, 'personajes': personajes, 'sonido': sonido, 'arte': arte,
                  'contenido': contenido, 'perfiles': perfiles, 'pendientes': [G('', pend)], 'decisiones': [G('', dec)], 'versiones': [G('', ver)]},
    'comentarios': com,
}
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
cuenta = {k: sum(len(g['tarjetas']) for g in v) for k, v in out['secciones'].items()}
print(cuenta, 'comentarios', len(com))

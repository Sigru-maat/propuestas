"""Pone en la bitácora de ForMAATe TODA la investigación de Sim RCD, sin resumir: proceso constructivo (proceso.json),
norma nacional y de Bogotá (norma.json), visión y fichas de la simulación (simulacion.json), cómo se aprende
(aprendizaje.json), guion de Maat (guion.json) y lo que solo estaba en la bitácora vieja (archivo/bitacora-v0).

Se puede correr las veces que haga falta: reemplaza solo los grupos que marca con "origen": "investigacion" y
agrega el detalle a las tarjetas de etapa (pro-E00…pro-E17) sin tocar su título, estado ni descripción, que los
mantiene el chat de Sim RCD. Las demás tarjetas (otros chats) no se tocan.
Uso: python3 -I comun/bitacora/agregar-investigacion.py   (desde artefactos/formaate)"""
import json, os, re

AQUI = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(AQUI))
J = lambda f: json.load(open(os.path.join(R, f), encoding='utf-8'))
B = J('bitacora.json'); P = J('proceso.json'); N = J('norma.json'); S = J('simulacion.json'); A = J('aprendizaje.json'); G = J('guion.json')
V0 = J('archivo/bitacora-v0/bitacora.json')
ORI = 'investigacion'
FOTO = lambda i: f'fotos/{i}.jpg' if os.path.exists(os.path.join(R, 'fotos', f'{i}.jpg')) else ''
FICHA = P['fichas']
fichas = lambda ids: [{'id': i, 'n': FICHA.get(i, i), 'img': FOTO(i)} for i in ids]
NOMPERF = {'operario': 'Operario de obra', 'residente': 'Residente ambiental o SST', 'director': 'Director de obra', 'transportador': 'Transportador', 'todos': 'Todos los perfiles'}
perf = lambda xs: ', '.join(NOMPERF.get(x, x) for x in xs)
PROC = {p['id']: p for p in N['procedimientos']}
FUENTE = {f['id']: f for f in P.get('fuentes', [])}
OBLIG = {o['id']: o for o in S.get('obligaciones', [])}

def T(id, titulo, estado='diseno', desc='', area='simrcd', detalle=None, **k):
    t = {'id': id, 'titulo': titulo, 'estado': estado, 'area': area}
    if desc: t['descripcion'] = desc
    if detalle: t['detalle'] = [b for b in detalle if b]
    t.update({a: b for a, b in k.items() if b})
    return t
def grupo(nombre, tarjetas, nota='', area='simrcd'):
    return {'grupo': nombre, 'area': area, 'nota': nota, 'origen': ORI, 'tarjetas': tarjetas}
def poner(seccion, grupos, antes_de_origen=False):
    """quita los grupos viejos de la investigación en esa sección y pone los nuevos al final"""
    gs = [g for g in B['secciones'].get(seccion, []) if g.get('origen') != ORI]
    B['secciones'][seccion] = gs + grupos
def lista(t, xs): return {'t': t, 'lista': [str(x) for x in xs]} if xs else None
def tabla(t, cols, filas): return {'t': t, 'tabla': {'cols': cols, 'filas': [[str(c) if c is not None else '' for c in f] for f in filas]}} if filas else None
def txt(t, s): return {'t': t, 'texto': s} if s else None
def norma_de(ids):
    return tabla('Lo que pide la norma', ['Procedimiento', 'Nacional', 'Bogotá', 'En el juego'],
                 [[f"{i} · {PROC[i]['t']}" if i in PROC else i,
                   f"{PROC[i]['nacional']['que']} ({PROC[i]['nacional'].get('ref','')})" if i in PROC and PROC[i].get('nacional') else '',
                   f"{PROC[i]['bogota']['que']} ({PROC[i]['bogota'].get('ref','')})" if i in PROC and PROC[i].get('bogota') else '',
                   PROC[i].get('juego', '') if i in PROC else ''] for i in ids])

# ======================= PROCESO: las 18 etapas con todo su detalle =======================
uso_ficha = {}
for e in P['etapas']:
    for c in e.get('casos', []):
        for r in c.get('residuos', []): uso_ficha.setdefault(r, []).append(f"{e['id']} {e['n']} ({c['n']})")
for pt in P.get('puntos', []):
    for r in pt.get('residuos', []): uso_ficha.setdefault(r, []).append(f"Punto {pt['id']} {pt['n']}")

def detalle_etapa(e):
    det = [tabla('Datos de la etapa', ['Dato', 'Valor'], [r for r in [
        ['Grupo', e.get('grupo', '')], ['Fase', f"{e.get('fase','')} · {P.get('fases',{}).get(e.get('fase',''),'')}" if e.get('fase') else ''],
        ['Aplica', e.get('aplica', '')], ['Minutos de juego (propuesta)', e.get('minutos', '')], ['¿El juego interviene?', e.get('interviene', '')],
        ['Perfiles que la juegan', perf(e.get('perfiles', []))], ['Estado en el juego', e.get('estado_juego', '')]] if r[1] not in ('', None)]),
        txt('Cómo se vive en el juego', e.get('jugable', '')), txt('Nota', e.get('nota', '')),
        lista('Actividades y tareas', e.get('actividades', []))]
    for c in e.get('casos', []):
        det.append({'t': f"Caso: {c['n']}", 'fichas': fichas(c.get('residuos', []))})
        det.append(txt('', c.get('efecto', '')))
    pts = [p for p in P.get('puntos', []) if p.get('etapas') == 'todas' or (isinstance(p.get('etapas'), list) and e['id'] in p['etapas'])]
    if pts and e['id'] != 'E00': det.append(lista('Puntos de generación activos', [p['n'] for p in pts]))
    det.append(norma_de(e.get('norma', [])))
    for pr in e.get('prototipo', []) if isinstance(e.get('prototipo'), list) else ([e['prototipo']] if e.get('prototipo') else []):
        det.append(tabla(f"Prototipo v{pr.get('version','')}", ['Dato', 'Valor'], [[k, v] for k, v in pr.items() if k != 'version']))
    det.append({'t': 'Fuentes', 'enlaces': [{'n': FUENTE.get(f, {}).get('n', f), 'url': FUENTE.get(f, {}).get('url', '')} for f in e.get('fuentes', [])]} if e.get('fuentes') else None)
    return [d for d in det if d]

ids_etapa = {f"pro-{e['id']}": e for e in P['etapas']}
encontradas = set()
for g in B['secciones'].get('proceso', []):
    for t in g.get('tarjetas', []):
        if t['id'] in ids_etapa:
            t['detalle'] = detalle_etapa(ids_etapa[t['id']]); encontradas.add(t['id'])
faltan = [T(i, f"{e['id']} · {e['n']}", 'idea', e.get('jugable', ''), detalle=detalle_etapa(e)) for i, e in ids_etapa.items() if i not in encontradas]

prog = []
prog.append(grupo('Cómo está armado el proceso', [
    T('inv-pro-intro', 'Proceso constructivo fusionado', 'diseno', P.get('intro', ''), detalle=[
        txt('Estado', P.get('estado', '')), txt('Duración total propuesta', f"{P.get('duracion_total','')} minutos"),
        tabla('Las 12 fases', ['Fase', 'Qué es'], [[k, v] for k, v in P.get('fases', {}).items()]),
        txt('Lo que falta', P.get('faltan', ''))], fecha=P.get('actualizado', '')),
    T('inv-pro-parametros', 'Parámetros que escoge el estudiante', 'diseno', 'Cambian la obra y sus residuos.', detalle=[
        tabla('Parámetros', ['Parámetro', 'Opciones', 'Qué cambia'], [[x['n'], ' · '.join(x.get('opciones', [])), x.get('efecto', '')] for x in P.get('parametros', [])])]),
    T('inv-pro-transversales', P['transversales'].get('n', 'Residuos de toda la obra'), 'diseno', P['transversales'].get('nota', ''), detalle=[
        {'t': 'Residuos', 'fichas': fichas(P['transversales'].get('residuos', []))}, norma_de(P['transversales'].get('norma', []))]),
] + faltan, 'Las 18 etapas están arriba, cada una con su detalle completo (actividades, casos, residuos con su ficha, puntos de generación y norma).'))
prog.append(grupo('Puntos de generación de la obra', [
    T(f"inv-punto-{p['id']}", f"{p['id']} · {p['n']}", 'diseno', '', detalle=[
        txt('Etapas', 'Toda la obra, desde preliminares' if p.get('etapas') == 'todas' else ', '.join(p.get('etapas') or [])),
        {'t': 'Residuos', 'fichas': fichas(p.get('residuos', []))}, txt('Peligrosos o especiales', p.get('peligrosos', '')),
        txt('Nota', 'Ya está en el diorama.' if p.get('en_diorama') else ''), txt('Ojo', 'Es una inferencia, falta confirmarla.' if p.get('inferido') else '')]) for p in P.get('puntos', [])]))
prog.append(grupo('Modos que cambian el proceso', [T(f"inv-modo-{i}", m['n'], 'diseno', '', detalle=[txt('La obra', m.get('obra', '')), txt('Los residuos', m.get('residuos', ''))]) for i, m in enumerate(P.get('modos', []))]))
prog.append(grupo('Cantidades, tren de obra y escenarios', [
    T('inv-pro-cantidades', 'Cuánto residuo sale y en qué etapas pesa más', 'diseno', '', detalle=[lista('Lo que dicen los estudios', P.get('cantidades', []))]),
    T('inv-pro-tren', P.get('tren', {}).get('n', 'Tren de obra'), 'idea', P.get('tren', {}).get('juego', ''), detalle=[lista('Qué dicen las fuentes', P.get('tren', {}).get('puntos', []))]),
] + [T(f"inv-pro-esc-{i}", x['n'], 'idea', x.get('residuos', '')) for i, x in enumerate(P.get('escenarios_aparte', []))]
  + [T('inv-pro-pendientes', 'Por definir en el proceso', 'idea', '', detalle=[lista('Pendientes', P.get('pendientes', []))]),
     T('inv-pro-fuentes', 'Fuentes del proceso constructivo', 'listo', f"{len(P.get('fuentes', []))} fuentes.", detalle=[
        {'t': g, 'enlaces': [{'n': f['n'], 'url': f.get('url', '')} for f in P['fuentes'] if f.get('grupo') == g]} for g in dict.fromkeys(f.get('grupo', '') for f in P.get('fuentes', []))])]))
poner('proceso', prog)

# ======================= SIMULACIÓN (pestaña extra) =======================
Vv, M, Ar = S['vision'], S['mecanica'], S['arquitectura']
def ficha_sim(f):
    pe = f.get('perfiles', {}); re = f.get('reunion', {})
    return [tabla('Datos', ['Dato', 'Valor'], [['Minutos', f.get('minutos', '')], ['Reloj', f.get('reloj', '')], ['Dónde', f.get('donde', '')], ['Estado', f.get('estado', '')]]),
            txt('Cómo se ve el terreno', f.get('lote', '')), txt('Lo que no aparece', f.get('fuera', '')),
            tabla('Quién la juega', ['Perfil', 'Qué hace'], [[NOMPERF.get(k, k), v] for k, v in pe.items()]),
            txt(f"Reunión de arranque · {re.get('lugar','')}", f"Asisten: {', '.join(re.get('asisten', []))}.\n**Maat:** «{re.get('maatilda','')}»"),
            tabla('Tareas de la reunión', ['Tarea', 'Dónde', 'Quién', 'Obligación'], [[f"{t.get('id','')} {t.get('t','')}", t.get('donde', ''), t.get('quien', ''), OBLIG.get(t.get('ob'), {}).get('n', t.get('ob') or '—')] for t in re.get('tareas', [])]),
            tabla('Lo que pasa en la obra, con su causa', ['Cuándo', 'Qué pasa', 'Causa'], [[x.get('t', ''), x.get('e', ''), x.get('causa', '')] for x in f.get('eventos', [])]),
            tabla('Momentos que pesan', ['Momento', 'Situación', 'Decisión', 'Consecuencia', 'Por qué (Maat)'],
                  [[f"{m.get('id','')} · {OBLIG.get(m.get('ob'), {}).get('n', m.get('ob',''))} · {perf(m.get('perfil', []))}{' · solo ' + m['solo'] if m.get('solo') else ''}", m.get('situacion', ''), m.get('decision', ''), m.get('consecuencia', ''), m.get('por_que', '')] for m in f.get('momentos', [])]),
            lista('Entregables que quedan en la carpeta', f.get('entregables', [])), txt('Residuos', f.get('residuos', '')),
            lista('Qué pasa a las etapas siguientes', f.get('pasa_a', [])), lista('Preguntas para conversar al cierre', f.get('cierre', []))]
sim = [
    grupo('La visión', [
        T('inv-sim-principio', 'Todo en la obra tiene una causa', 'listo', Vv.get('principio', ''), detalle=[txt('Qué es', Vv.get('que_es', '')), txt('Lo central en RCD', Vv.get('alcance_rcd', ''))]),
        T('inv-sim-capas', 'Hoy residuos; mañana todo el manejo ambiental', 'idea', Vv.get('capas_nota', ''), detalle=[tabla('Capas', ['Capa', 'Estado'], [[c['n'], c.get('estado', '')] for c in Vv.get('capas', [])])]),
    ] + [T(f'inv-sim-calidad-{i}', c['t'], 'diseno', c.get('d', '')) for i, c in enumerate(Vv.get('calidad', []))], f"Estado: {S.get('estado','')}"),
    grupo('La mecánica', [T(f"inv-sim-parte-{p['id']}", p['n'], 'diseno', p.get('d', '')) for p in M.get('partes', [])] + [
        T('inv-sim-guia', M['guia']['n'], 'listo', M['guia'].get('d', ''), detalle=[{'t': 'Escalones de ayuda', 'numerada': M['guia'].get('escalones', [])}]),
        T('inv-sim-consecuencias', 'De dónde vienen las consecuencias', 'diseno', M.get('consecuencias', '')),
        T('inv-sim-tiempo', 'El tiempo', 'listo', M.get('tiempo', '')),
    ] + [T(f"inv-sim-modo-{m['id']}", m['n'], 'diseno', m.get('d', '')) for m in M.get('modos', [])], M.get('intro', '')),
    grupo('La arquitectura modular', [T(f"inv-sim-capa-{c['id']}", c['n'], 'diseno', c.get('d', ''), etiquetas=[f"Cambia: {c.get('cambia','')}"]) for c in Ar.get('capas', [])]
          + [T('inv-sim-revision', 'Revisión del equipo de Maat', 'diseno', Ar.get('revision', ''))], Ar.get('intro', '')),
    grupo('Obligaciones estables', [T('inv-sim-obligaciones', f"{len(S.get('obligaciones', []))} obligaciones", 'diseno', 'Lo que hay que hacer, sin importar el número de anexo.', detalle=[
        tabla('Obligaciones', ['Código', 'Obligación', 'Norma hoy'], [[o['id'], o['n'], ', '.join(o.get('norma', []))] for o in S.get('obligaciones', [])])])]),
    grupo('Cómo trabajamos', [
        T('inv-sim-fases', 'Fases de trabajo', 'construccion', '', detalle=[tabla('Fases', ['Fase', 'Qué', 'Estado'], [[f['n'], f.get('t', ''), f.get('estado', '')] for f in S.get('fases', [])])]),
        T('inv-sim-terminado', 'Cuándo una etapa está terminada', 'listo', '', detalle=[lista('Lista', S.get('terminado', []))]),
        T('inv-sim-decidir', 'Por decidir', 'idea', '', detalle=[lista('Preguntas', S.get('por_decidir', []))])]),
    grupo('Fichas de etapa', [T(f"inv-sim-ficha-{f['id']}", f"{f['id']} · {f['n']}", 'diseno', (f.get('reunion') or {}).get('maatilda', ''), detalle=ficha_sim(f)) for f in S.get('fichas', [])],
          'La plantilla de cada etapa: reunión, tareas, lo que pasa en la obra, momentos, entregables y cierre.'),
]
poner('simulacion', sim)

# ======================= CÓMO SE APRENDE (pestaña extra) =======================
apr = [
    grupo('La propuesta', [T('inv-apr-intro', 'Cómo se aprende', 'idea', A.get('intro', ''), detalle=[txt('Estado', A.get('estado', ''))]),
        T('inv-apr-ciclo', A['ciclo']['n'], 'diseno', A['ciclo'].get('nota', ''), detalle=[{'t': 'Los cuatro pasos', 'numerada': A['ciclo'].get('pasos', [])}])]
      + [T(f"inv-apr-prop-{p['id']}", p['t'], 'idea', p.get('d', '')) for p in A.get('propuestas', [])]),
    grupo('Qué hace cada perfil', [T(f"inv-apr-perfil-{p['id']}", p['n'], 'diseno', p.get('hace', ''), detalle=[
        txt('Qué decide', p.get('decide', '')), txt('Su consecuencia', p.get('consecuencia', '')), txt('Cómo lo vive', p.get('como', ''))]) for p in A.get('perfiles', [])]),
    grupo('Lo que dice la evidencia', [T(f'inv-apr-ev-{i}', e['t'], 'listo', e.get('d', ''), etiquetas=[e.get('fuente', '')]) for i, e in enumerate(A.get('evidencia', []))]),
    grupo('Por decidir y fuentes', [T('inv-apr-decidir', 'Por decidir', 'idea', '', detalle=[lista('Preguntas', A.get('decidir', []))]),
        T('inv-apr-fuentes', 'Fuentes', 'listo', A.get('nota_fuentes', ''), detalle=[lista('Fuentes', A.get('fuentes', []))])]),
]
poner('aprendizaje', apr)

# ======================= NORMA (pestaña extra): las 20, nacional y Bogotá =======================
def card_norma(p):
    return T(f"con-{p['id']}", f"{p['id']} · {p['t']}", 'diseno',
             f"**Nacional:** {p.get('nacional',{}).get('que','')}" + (f"\n**Bogotá:** {p['bogota'].get('que','')}" if p.get('bogota') else ''),
             detalle=[tabla('Ficha', ['Dato', 'Valor'], [['Fase', p.get('fase', '')], ['Etapa', p.get('etapa', '')], ['Perfiles', perf(p.get('perfiles', []))],
                     ['Referencia nacional', p.get('nacional', {}).get('ref', '')], ['Plazo nacional', p.get('nacional', {}).get('plazo', '')], ['Documento nacional', p.get('nacional', {}).get('documento', '')],
                     ['Referencia Bogotá', (p.get('bogota') or {}).get('ref', '')], ['Plazo Bogotá', (p.get('bogota') or {}).get('plazo', '')], ['Documento Bogotá', (p.get('bogota') or {}).get('documento', '')]]),
                     txt('En el juego', p.get('juego', ''))], quien='Por validar con ingeniería', etiquetas=[p.get('fase', '')])
for t_ in [r for r in (t.get('detalle') or [])] if False else []: pass
# las tarjetas de norma salen de Contenido y pasan a su pestaña (mismos id)
B['secciones']['contenido'] = [g for g in B['secciones'].get('contenido', []) if g.get('grupo') != 'Norma de RCD (Sim RCD)']
met = N.get('metas', {})
nor = [
    grupo('Principio y avisos', [T('inv-norma-principio', 'Cómo está armada la norma', 'listo', N.get('principio', ''), detalle=[txt('Estado', N.get('estado', '')), lista('Avisos', N.get('avisos', []))], fecha=N.get('actualizado', '')),
        T('inv-norma-metas', 'Metas de aprovechamiento', 'listo', '', detalle=[
            tabla(f"Nacional · {met.get('nacional',{}).get('fuente','')}", ['Categoría', '2023', '2026', '2030'], [[r.get('categoria', ''), r.get('2023', ''), r.get('2026', ''), r.get('2030', '')] for r in met.get('nacional', {}).get('tabla', [])]),
            txt('Cómo se calcula', met.get('nacional', {}).get('calculo', '')),
            txt(f"Bogotá · {met.get('bogota',{}).get('fuente','')}", f"**Aprovechamiento:** {met.get('bogota',{}).get('aprovechamiento','')}\n**Circularidad:** {met.get('bogota',{}).get('circularidad','')}")])]
      + [T(f"inv-norma-perfil-{p['id']}", p['n'], 'listo', p.get('vive', '')) for p in N.get('perfiles', [])]),
    grupo('Los 20 procedimientos, nacional y Bogotá', [card_norma(p) for p in N['procedimientos']], 'Contrastados con el proceso constructivo; cada etapa de Proceso muestra los suyos.'),
    grupo('Fuentes de la norma', [T('inv-norma-fuentes', f"{len(N.get('fuentes', []))} fuentes", 'listo', '', detalle=[{'t': 'Fuentes', 'enlaces': [{'n': f"{f['id']} · {f['n']}", 'url': f.get('url', '')} for f in N.get('fuentes', [])]}])]),
]
poner('norma', nor)

# ======================= CONTENIDO: las 62 fichas =======================
poner('contenido', [grupo('Las 62 fichas de caracterización de residuos', [
    T(f"inv-ficha-{i}", f"{i} · {n}", 'diseno', '', imagen=FOTO(i), detalle=[lista('Dónde aparece', uso_ficha.get(i, []))] if uso_ficha.get(i) else None) for i, n in FICHA.items()],
    'Cada residuo del juego sale de una ficha (fichas METARESIDUOS de Maat).')])

# ======================= PERSONAJES: guion completo de Maat y las 22 escenas =======================
pj = G['personaje']; SEC = {s['id']: s['n'] for s in G.get('secciones', [])}
pers = [grupo('Guion de Maat', [T('inv-guion-maat', 'Cómo habla Maat', 'diseno', pj.get('reglas_texto', ''), area='maat', detalle=[
        txt('Quién es', pj.get('quien', '')), txt('Personalidad', pj.get('personalidad', '')), txt('Trato', pj.get('trato', '')), txt('Voz', pj.get('voz', '')),
        txt('Cómo se ve', pj.get('visual', '')), txt('Audio', G.get('audio', ''))])]
      + [T(f"inv-guion-{s}", f"{SEC[s]}", 'diseno', f"{sum(1 for l in G['lineas'] if l['s']==s)} líneas.", area='maat', detalle=[
          tabla('Líneas', ['Código', 'Cuándo', 'Perfil', 'Texto', 'Voz'], [[l['id'], l.get('cuando', ''), NOMPERF.get(l.get('perfil'), l.get('perfil', '')), l.get('texto', ''), l.get('voz', '')] for l in G['lineas'] if l['s'] == s])]) for s in SEC],
      f"{len(G['lineas'])} líneas, por sección. Estado: {G.get('estado','')}", 'maat'),
    grupo('Escenas de Maat', [T(f"inv-esc-{e['id']}", e['n'], 'diseno' if e.get('estado') == 'por diseñar' else 'idea', e.get('idea') or 'Idea de la animación: por definir.', area='maat',
        etiquetas=[e.get('momento', ''), e.get('linea', '')]) for e in V0.get('escenas', [])], 'Animaciones cortas en las que Maat presenta la capacitación y cada etapa.', 'maat')]
# las 8 escenas que había puesto el convertidor se reemplazan por las 22 completas
for g in B['secciones'].get('personajes', []):
    g['tarjetas'] = [t for t in g.get('tarjetas', []) if not t['id'].startswith('per-esc-')]
B['secciones']['personajes'] = [g for g in B['secciones']['personajes'] if g.get('tarjetas')]
poner('personajes', pers)

# ======================= RESUMEN: lo que solo estaba en la bitácora vieja =======================
poner('resumen', [grupo('De la bitácora anterior', [
    T('inv-v0-enlaces', 'Enlaces que tenía la bitácora anterior', 'listo', 'Algunos son del computador de Erik y solo abren allá.', area='portal',
      detalle=[tabla('Enlaces', ['Enlace', 'Estado', 'Nota'], [[f"{e['n']}" + (f" ({e['url']})" if e.get('url') else ''), e.get('estado', ''), e.get('nota', '')] for e in V0.get('enlaces', [])])]),
    T('inv-v0-celular', 'Ver en el celular (servidor local)', 'listo', V0.get('celular', {}).get('nota', ''), area='portal',
      detalle=[tabla('Datos', ['Dato', 'Valor'], [[k, v] for k, v in V0.get('celular', {}).items() if k != 'nota'])]),
    T('inv-v0-que-es', 'Qué era al principio', 'listo', V0.get('que_es', ''), area='simrcd', etiquetas=[V0.get('nota_nombre', '')]),
], area='portal')])

# comentarios de la bitácora vieja: tipo, elemento, momento y versión del juego en «donde»
V0C = {c['id']: c for c in V0.get('comentarios', [])}
for c in B.get('comentarios', []):
    v = V0C.get(c.get('id'))
    if v: c['donde'] = ' · '.join(x for x in [v.get('tipo', ''), f"{v.get('elemento',{}).get('tipo','')}: {v.get('elemento',{}).get('nombre','')}", v.get('momento', ''), f"juego v{v.get('version','')}" if v.get('version') else '', v.get('prioridad', '')] if x)

# extras: pestañas nuevas en su lugar
ex = [x for x in B.get('extras', []) if x['id'] not in ('simulacion', 'aprendizaje', 'norma')]
ex += [{'id': 'simulacion', 'nombre': 'Simulación', 'emoji': '🎮', 'despues': 'proceso'},
       {'id': 'aprendizaje', 'nombre': 'Cómo se aprende', 'emoji': '🎓', 'despues': 'reglas'},
       {'id': 'norma', 'nombre': 'Norma', 'emoji': '⚖️', 'despues': 'contenido'}]
B['extras'] = ex
json.dump(B, open(os.path.join(R, 'bitacora.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print({k: sum(len(g['tarjetas']) for g in v) for k, v in B['secciones'].items()})

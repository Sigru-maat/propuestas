"""Pone la pantalla de carga única (comun/carga/carga.html) en cada página de ForMAATe, con su nombre y sus frases
(comun/carga/paginas.json). Va escrita dentro de cada página, entre <!-- carga:inicio --> y <!-- carga:fin -->,
para que aparezca al instante sin esperar ningún archivo. No se edita a mano en la página: se cambia aquí y se corre
    python3 -I comun/carga/aplicar.py          (desde artefactos/formaate)
La primera vez reemplaza la pantalla de carga vieja de la página y quita su CSS viejo."""
import json, os, re

AQUI = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(AQUI))
PLANT = open(os.path.join(AQUI, 'carga.html'), encoding='utf-8').read()
CFG = json.load(open(os.path.join(AQUI, 'paginas.json'), encoding='utf-8'))['paginas']
INI, FIN = '<!-- carga:inicio · no editar aquí: comun/carga/carga.html -->', '<!-- carga:fin -->'

def bloque(c):
    b = PLANT
    for k, v in {'{{NOMBRE}}': c['nombre'], '{{NOMBRE_SVG}}': c['svg'], '{{RAIZ}}': c['raiz'], '{{PASO0}}': c.get('paso0', 'Abriendo'),
                 '{{FRASES}}': json.dumps(c['frases'], ensure_ascii=False).replace('<', '\\u003c'), '{{ESPERA}}': str(int(c.get('espera', 30))),
                 '{{EVENTO}}': c.get('evento', '')}.items():
        b = b.replace(k, v)
    return f'{INI}\n{b.rstrip()}\n{FIN}'

for pag, c in CFG.items():
    p = os.path.join(R, pag); t = open(p, encoding='utf-8').read(); antes = t
    if INI.split(' ·')[0] in t:
        i = t.index(INI.split(' ·')[0]); j = t.index(FIN, i) + len(FIN)
        t = t[:i] + bloque(c) + t[j:]
    else:
        m = re.search(r'<div id="(carga|cargando)"', t)
        if not m: print('sin pantalla de carga:', pag); continue
        j = t.index('</script>', m.start()) + len('</script>')
        viejo = t[m.start():j]; extra = ''
        # SepaR³a: su espera de las letras iba dentro de la pantalla vieja; se conserva en su propio script
        k = viejo.find('window.LETRAS=')
        if k >= 0:
            fin_l = viejo.find('/* si en', k); cuerpo = viejo[k:fin_l if fin_l > 0 else viejo.rfind('})();')].rstrip()
            extra = ("\n<script>\n/* SepaR³a: espera a que lleguen las letras antes de armar el juego (va aparte de la pantalla de carga común) */\n"
                     "(function(){var $=function(i){return document.getElementById(i)};CARGA.paso('Letras',10);\n  " + cuerpo + "\n})();\n</script>")
        t = t[:m.start()] + bloque(c) + extra + t[j:]
        # CSS viejo de la pantalla de carga (en la cabeza de la página)
        cab = t[:t.index(INI)]
        cab2 = re.sub(r'(?m)^#carga(?:ndo)?\b[^{}]*\{[^{}]*\}[ \t]*(?:/\*.*?\*/)?[ \t]*\n', '', cab)
        cab2 = re.sub(r'(?m)^@media[^{]*\{#carga(?:ndo)?\b.*\n', '', cab2)
        cab2 = re.sub(r'(?m)^/\* -+ pantalla de carga[^\n]*\*/\n', '', cab2)
        t = cab2 + t[len(cab):]
    if t != antes:
        open(p, 'w', encoding='utf-8').write(t); print('al día:', pag)
    else:
        print('sin cambios:', pag)

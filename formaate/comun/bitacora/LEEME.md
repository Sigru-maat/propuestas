# Plantilla única de bitácora (bitacora-1)

Desde el 29 nov. 2026 todos los proyectos de Erik usan esta misma bitácora (regla en `~/.claude/CLAUDE.md`). ForMAATe es la primera y sirve de referencia.

## Archivos

| Archivo | Qué es |
|---|---|
| `plantilla.html` | La página. Es igual para todos los proyectos: no se edita, solo se copia y se le cambia el `<title>`. |
| `bitacora.json` | Los datos del proyecto. Va al lado de la página (en ForMAATe: `artefactos/formaate/bitacora.json`). |
| `convertir-v0.py` | Script que se usó una sola vez para pasar la bitácora vieja de ForMAATe a este formato. |

## Copiar a otro proyecto

1. Copia `plantilla.html` como `bitacora.html` en la carpeta del proyecto y cambia solo la línea `<title>Bitácora</title>` (por ejemplo, `<title>Bitácora Ludqi</title>`).
2. Escribe su `bitacora.json` con el formato de abajo.
3. **Proyectos de Maat:** publícala como página de Claude con `capabilities: {comments: {composer_only: true}, db: {}, user: {}}` y súbele `bitacora.json` y las imágenes y audios que use.
   **Ludqi:** se abre en el servidor local del Mac. Comentar y editar quedan desactivados solos; la bitácora se lee igual.

## Formato de `bitacora.json`

```json
{
  "plantilla": "bitacora-1",
  "proyecto": { "nombre": "…", "subtitulo": "…", "version": "…", "actualizado": "AAAA-MM-DD",
                "que_es": "…", "espera": ["Lo que se espera de Erik", "…"], "acento": "#3f7d3a (opcional)" },
  "areas": [ { "id": "portal", "nombre": "Portal" } ],
  "enlaces": [ { "titulo": "…", "url": "https://…", "tipo": "pruebas | produccion | local | fuente", "nota": "…" } ],
  "extras": [ { "id": "perfiles", "nombre": "Perfiles", "emoji": "👥", "despues": "contenido" } ],
  "secciones": {
    "resumen | proceso | reglas | personajes | sonido | arte | contenido | pendientes | decisiones | versiones | <extra>": [
      { "grupo": "Título del grupo", "area": "portal", "nota": "…",
        "tarjetas": [ { "id": "único-y-estable", "titulo": "…", "estado": "idea | diseno | construccion | listo | pausa",
                        "descripcion": "Texto con **negrilla**, saltos de línea y listas con «- »", "quien": "…", "fecha": "AAAA-MM-DD",
                        "area": "(opcional, si no la del grupo)", "imagen": "ruta o https", "audio": "ruta .mp3", "enlace": "https://…", "etiquetas": ["…"] } ] }
    ]
  },
  "comentarios": [ { "id": "…", "fecha": "AAAA-MM-DD", "area": "…", "tarjeta": "id de la tarjeta", "donde": "…",
                     "texto": "…", "estado": "abierto | resuelto", "respuesta": "…" } ]
}
```

- **Pestañas fijas, en este orden:** Resumen, Proceso, Reglas, Personajes, Sonido, Arte y 3D, Contenido, Pendientes, Decisiones, Versiones, Comentarios. Las vacías no se muestran. Las extra (`extras`) se insertan después de la que diga `despues`.
- **Estados:** 💡 idea · ✏️ en diseño · 🔨 en construcción · ✅ listo · ⏸ en pausa.
- **`id` de cada tarjeta:** nunca cambia. Las ediciones y los comentarios se amarran a él.
- **Detalle desplegable (`detalle`):** una tarjeta puede llevar todo su detalle, sin resumir. Se abre con «▸ Ver el detalle» y ocupa el ancho completo. Es una lista de bloques, cada uno con título `t` opcional:
  `{"t":"…","texto":"…"}` · `{"t":"…","lista":["…"]}` · `{"t":"…","numerada":["…"]}` · `{"t":"…","tabla":{"cols":["…"],"filas":[["…"]]}}` · `{"t":"…","fichas":[{"id":"2.01","n":"Concreto","img":"fotos/2.01.jpg"}]}` · `{"t":"…","enlaces":[{"n":"…","url":"https://…"}]}`.
  La búsqueda también mira el detalle.
- **Datos de investigación que viven en su propio archivo:** se pasan a la bitácora con un script que se puede repetir sin duplicar. En ForMAATe es `agregar-investigacion.py`, que pone `proceso.json`, `norma.json`, `simulacion.json`, `aprendizaje.json` y `guion.json` en grupos marcados `"origen": "investigacion"`. Si cambia uno de esos archivos, se vuelve a correr el script; esos grupos no se editan a mano.

## Comentar y editar (página publicada en Claude)

- **💬 Comentar:** abre el comentario de Claude sobre esa tarjeta. Le llega al chat del proyecto, que responde en el mismo hilo y lo marca resuelto. Después lo anota en `comentarios`, con su `estado` y su `respuesta`, para que quede en la pestaña Comentarios.
- **✏️ Editar:** la edición se guarda en la base compartida, en la colección `ediciones`, documento `<id de la tarjeta>`, con los campos `titulo`, `estado`, `quien`, `descripcion` y `editado`. La página muestra la edición encima del dato original.
  - Esa edición pasa a ser la versión buena. En cada tanda, el chat la lee (`ArtifactData list ediciones`), la pasa a `bitacora.json` y borra el documento de `ediciones`.

## Al día

Al terminar cada tanda de trabajo, el chat del proyecto actualiza en `bitacora.json`:
- la versión y la fecha (`proyecto.version` y `proyecto.actualizado`);
- `pendientes`, `decisiones` y `versiones` de su área;
- lo que cambió en las demás pestañas.

Luego vuelve a publicar la página y sube los cambios al repositorio.

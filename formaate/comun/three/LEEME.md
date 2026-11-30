# three.js 0.160.0, guardado aquí

Copia del motor 3D (licencia MIT, © three.js authors) para que los juegos de ForMAATe funcionen **sin internet**.
Solo están los archivos que usan los juegos y sus dependencias, bajados de `cdn.jsdelivr.net/npm/three@0.160.0/`
el 29 nov. 2026. Las páginas los cargan con su importmap: `"three": "../comun/three/build/three.module.js"` y
`"three/addons/": "../comun/three/examples/jsm/"`.

Si un juego importa un módulo nuevo de `three/addons/`, hay que traerlo también (con lo que él importe).

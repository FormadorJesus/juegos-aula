# ⚔️ Mazmorra Táctica d20 — Arquitectura Modular

Juego de tablero táctico de mazmorras con estética **Pixel Art 16-bit** e integración nativa con **`sala_movil/`** (mando en el móvil para ficha de personaje, equipo, mochila y conjuros), basado íntegramente en el *Manual de Reglas — Juego de Tablero Táctico de Mazmorras*.

## 🧩 Estructura Modular

Todo el contenido del juego está desacoplado en `data/` y registrado mediante `window.MazmorraData` (`data/registry.js`):

- `data/registry.js` — Registro central (`modificarReglas`, `registrarClase`, `registrarEquipo`, `registrarConjuro`, `registrarEnemigo`, `registrarTrampa`, `registrarAventura`).
- `data/reglas.js` — Reglas d20, tabla de PX (Nv. 1–5), espacios de conjuro, tabla de tesoros `1d20`, puertas y las 4 trampas estándar.
- `data/equipo.js` — Armas, armaduras, escudos, consumibles y objetos mágicos (+1, Anillo de Protección).
- `data/conjuros.js` — Los 16 conjuros de Mago y los 16 conjuros de Clérigo (Trucos y Niveles 1 a 3).
- `data/clases.js` — Guerrero, Pícaro, Mago y Clérigo (Nv. 1–5).
- `data/enemigos.js` — Goblin, Esqueleto, Orco y Ogro (Tamaño Grande `2×2`).
- `data/aventuras/*.js` — Aventuras independientes en formato **multipantalla** (`pantallas: [ ... ]`):
  1. `cripta_olvidada.js` — *La Cripta de los Huesos* (Nv. 1)
  2. `guarida_orco.js` — *La Fortaleza del Colmillo* (Nv. 1–2)
  3. `camara_ogro.js` — *La Cámara del Ogro Señor* (Nv. 2–3, jefe Ogro `2×2`)

## ➕ Cómo añadir contenido nuevo

### Añadir una pantalla extra a una aventura (campaña multipantalla)
En cualquier archivo de `data/aventuras/`, añade un segundo objeto al array `pantallas: [ pantalla1, pantalla2 ]`. Al despejar la pantalla 1, `MazmorraEngine` guarda automáticamente el estado del grupo (PG, PX, oro, equipo, espacios de conjuro) mediante `MazmorraSave` (`js/save-manager.js`) y avanza a la pantalla 2.

### Añadir una clase, enemigo o conjuro nuevo
Crea un archivo en `data/`, cárgalo con `<script>` en `index.html` y `mando.html`, y llama a:
```js
MazmorraData.registrarEnemigo({ id: 'zombi', nombre: 'Zombi', spriteId: 'esqueleto', tamano: 1, pg: 18, ca: 10, velocidad: 4, ... });
```

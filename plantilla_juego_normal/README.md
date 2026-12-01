# 🧩 Plantilla Base para Juegos Normales (Pixel Art 16-Bit)

Esta carpeta contiene una **plantilla completa, modular y jugable** para crear nuevos **Juegos Normales** en `juegos-aula` en cuestión de minutos, cumpliendo automáticamente todos los estándares del aula.

---

## 📌 Los dos tipos de juegos en `juegos-aula`

Cada juego declara su categoría en su archivo `info.json` mediante el campo `"tipo"`:

| Tipo (`"tipo"`) | Descripción | Requisitos obligatorios |
| :--- | :--- | :--- |
| **`"normal"`** | Juegos multitema de uso general en el aula (ESO y Bachillerato). | • Pixel Art 16-bit de gran detalle, calidad y animado.<br>• Fondos variados y animados.<br>• Botón selector de ejercicios y curso (`BancoUI.crearSelector`).<br>• Botón de pantalla completa (`BancoUI.bindFullscreenButton`).<br>• Selector de número de participantes (1 a 4).<br>• Personalización completa de los participantes. |
| **`"especialista"`** | Juegos diseñados a medida para trabajar un contenido o mecánica matemática concreta (ej. *Misión Dominio*, *Operación Radar*). | • Mecánica didáctica especializada.<br>• Botón de pantalla completa.<br>• Campo `"especialidad"` en `info.json`. |

---

## ⚡ Cómo crear un nuevo Juego Normal en 1 comando

Desde la raíz del repositorio ejecuta:

```bash
node plantilla_juego_normal/crear-juego.mjs <carpeta> "<Título del Juego>" [icono]
```

Ejemplo:

```bash
node plantilla_juego_normal/crear-juego.mjs piratas "Travesía Pirata Matemática" 🏴‍☠️
```

El script copia la plantilla en la nueva carpeta, genera su `info.json` con `"tipo": "normal"`, actualiza `data/config.js` e `index.html`, y deja el juego listo para abrir y personalizar.

*(Si prefieres hacerlo manualmente, basta con copiar `plantilla_juego_normal/`, cambiar `"tipo": "normal"` y eliminar `"esPlantilla": true` en `info.json`.)*

---

## 🗂️ Estructura de archivos de la plantilla

```text
plantilla_juego_normal/
├── index.html          # Estructura HTML5, barra permanente, setup y escenario en vivo
├── info.json           # Metadatos para el lanzador del aula (tipo: "normal", portada: "portada.js")
├── portada.js          # Portada Pixel Art 16-bit animada para la cuadrícula del índice general
├── css/
│   └── styles.css      # Sistema visual con variables :root fáciles de re-tematizar
├── data/
│   └── config.js       # Única fuente de verdad: título, participantes, rondas, slots y paletas
└── js/
    ├── audio.js        # Sintetizador retro 16-bit (Web Audio API, sin MP3 externos)
    ├── pixel-engine.js # Motor Pixel Art: PixelGrid, dithering Bayer 4x4, outline 1px y partículas
    ├── fondos.js       # 5 fondos animados 16-bit + PixelFondos.register() para añadir más
    ├── pixel-art.js    # Sprites 48×56 animados con personalización + render del escenario
    └── juego.js        # Controlador de partida con puntos "HOOK:" para reglas propias
```

---

## 🛠️ Guía rápida de personalización

### 1. Configurar datos y personalización (`data/config.js`)
Edita `GAME_CONFIG`:
- `participantes`: `min`, `max`, `default`, etiquetas (`Jugador` / `Equipo` / `Piloto`...).
- `slotsPersonalizacion`: define las categorías personalizables (ej. `arquetipo`, `tocado`, `accesorio`). Toda la interfaz de tarjetas de personalización se genera automáticamente a partir de este array.
- `paletas`, `pieles`, `nombresDefecto` y `ejerciciosDefault`.

### 2. Añadir fondos animados 16-bit (`js/fondos.js`)
La plantilla incluye **5 fondos animados** (`bosque`, `volcan`, `costa`, `espacio`, `glaciar`). Puedes añadir más registrándolos así:

```js
PixelFondos.register({
  id: 'desierto',
  nombre: 'Dunas del Faraón',
  icono: '🏜️',
  subtitulo: 'Pirámides al atardecer y brisa de arena',
  groundYRatio: 0.78,
  accentColor: '#f59e0b',
  draw(ctx, w, h, t) {
    const b = PixelEngine.createBrush(ctx, w, h);
    b.ditherSky(0, Math.round(h * 0.78), ['#1e293b', '#c2410c', '#f59e0b', '#fde68a']);
    // ... dibuja pirámides, dunas y partículas animadas usando t
  }
});
```

### 3. Personalizar sprites y animaciones (`js/pixel-art.js`)
Modifica `buildCharacterGrid(p, { state, t, facing })` usando `PixelEngine.PixelGrid`:
- Dibuja con `rect`, `hline`, `vline`, `line`, `circle`, `ellipse`, `ditherRect` y `pattern`.
- Llama a `g.applyOutline('#101522')` al final para un contorno pixel-art 16-bit nítido.
- Soporta 4 estados animados: `'idle'`, `'action'`, `'hurt'` y `'victory'`.

### 4. Adaptar la mecánica del juego (`js/juego.js`)
Busca los comentarios `HOOK:` en `handleAnswer()` para transformar la puntuación base en daño de combate, avance por casillas, velocidad en carrera, recolección de tesoros o cualquier mecánica que imagines.

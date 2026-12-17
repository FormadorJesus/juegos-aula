# 🎮 Juegos Interactivos de Matemáticas para el Aula

Repositorio de juegos educativos diseñados para pizarra digital y dispositivos del aula, organizados en **dos tipos de juegos** y respaldados por un **Banco de Ejercicios Matemáticos** compartido (`1.º ESO – 2.º Bachillerato`).

---

## 🧭 Dos tipos de juegos

### 1. 🎮 Juegos Normales (`"tipo": "normal"`)
Juegos multitema de uso general en cualquier curso y bloque de matemáticas. Todos cumplen el mismo estándar de calidad:
- **Pixel Art 16-bit de gran detalle y animado**
- **Fondos variados y animados**
- **Botón selector de ejercicios y curso** conectado a `banco_ejercicios/`
- **Botón de pantalla completa**
- **Selector de número de participantes** (individual o equipos)
- **Personalización de participantes** (nombre, colores, sprites/equipamiento)

Juegos actuales:
- `duelo_oeste/` — **Duelo en el Oeste** (2 pistoleros simultáneos, pregunta única central y 4 respuestas a cada lado, 5 fondos 16-bit)
- `invasion_alien/` — **Invasión Alien: Torres de Energía** (1–4 defensores, turbina generadora, 4 carriles y torres mejorables, 5 fondos 16-bit y récords)
- `motos/` — **Moto GP Matemático** (1–4 pilotos, 6 circuitos/fondos)
- `Gladiadores/` — **Coliseo Matemático — Duelo de Gladiadores**
- `Espacial/` — **Galaxia Matemática**
- `heromath_mazmorra/` — **HeroMath: La Mazmorra Matemática** (2–4 equipos)

### 2. 🎯 Juegos de Especialista (`"tipo": "especialista"`)
Experiencias diseñadas a medida para profundizar en un contenido o mecánica matemática concreta:
- `funciones/` — **Misión Dominio: Navegación Cósmica** (*Dominio de Funciones · 1.º Bachillerato*)
- `radar/` — **Operación Radar Subterráneo** (*Coordenadas y Recta Numérica Vertical · Panel Docente*)
- `ajedrez_corona/` — **Ajedrez de la Corona: Batalla Medieval** (*Ajedrez Táctico · 2 Jugadores Táctil · Notación Algebraica ES/FIDE*)
- `primopolis/` — **PrimoPolis: Imperio de Números** (*Números Primos, Potencias y Producto · 2 Jugadores Simultáneos con paneles laterales · Carreteras compartidas y Ciudad Central cada 5s · Pixel Art 16-bit*)

---

## 🧩 Crear un nuevo Juego Normal rápidamente (Plantilla)

Usa la plantilla modular incluida en [`plantilla_juego_normal/`](plantilla_juego_normal/README.md) para crear un nuevo Juego Normal completo en segundos:

```bash
node plantilla_juego_normal/crear-juego.mjs <carpeta> "<Título del Juego>" [icono]
```

Ejemplo:

```bash
node plantilla_juego_normal/crear-juego.mjs piratas "Travesía Pirata Matemática" 🏴‍☠️
```

Consulta [`plantilla_juego_normal/README.md`](plantilla_juego_normal/README.md) para ver la guía completa de personalización de sprites, fondos animados 16-bit y reglas de juego.

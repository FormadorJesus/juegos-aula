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
- `primopolis/` — **PrimoPolis: Factoría de Primos** (*Divisibilidad y Factorización en Primos · Minas de múltiplos de 2, 3, 5 y 7 · Fábricas divisoras ÷2, ÷3, ÷5, ÷7 · 2 Jugadores Simultáneos y Ciudad Central cada 5s*)
- `arrakis_dune/` — **Arrakis: Colonos de Dune** (*Probabilidad 2d6 y Estrategia estilo Catán en Dune con **Sala Móvil** · Cartas de recursos e Intriga privadas en el móvil · Selección de construcción en móvil y colocación táctil en la pizarra · 2–4 Casas Humanos/IA*)
- `vapor_europa/` — **Vapor sobre Europa** (*Teoría de Grafos y Estrategia estilo Viajeros al Tren: Europa en estética **Steampunk victoriana** con **Sala Móvil** · Cartas de vagón, billetes de destino secretos y mini-mapa privado de Europa en cada móvil · 41 ciudades, 90 rutas, túneles, ferrís, estaciones y analítica de grafos · 2–5 Compañías Humanos/IA*)
- `mazmorra_tactica/` — **Mazmorra Táctica d20** (*Tablero Táctico Pixel Art 16-bit con **Sala Móvil** · Ficha de personaje, equipo y 32 conjuros en el móvil · Barra de Iniciativa superior, alcance de movimiento y Línea de Visión en vivo · Aventuras modulares con guardado*)
- `defensa_cartesiana/` — **Comando Cartesiano: Defensa Orbital** (*Plano Cartesiano `(x, y)` estilo Missile Command · Doble teclado numérico con 10 dígitos y signo negativo · Tierra en `(0, 0)` lanzando proyectiles con retraso y detonación activa de radio 1 unidad contra asteroides*)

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

---

## 📱 Sistema reutilizable Pantalla + Móviles sin P2P (`sala_movil/`)

Módulo compartido para que cualquier juego de la pizarra pueda interactuar con **2 o más móviles con información oculta** (cartas privadas, acciones simultáneas, quiz, subastas) en Wi-Fi de aula que bloquean P2P/WebRTC (todo por **HTTPS / WSS puerto 443**):
- Panel docente, diagnóstico Wi-Fi y laboratorio en vivo: [`sala_movil/index.html`](sala_movil/index.html)
- Mando móvil universal: [`sala_movil/mando.html`](sala_movil/mando.html)
- Guía de integración del SDK (`<script src="../sala_movil/sdk.js"></script>`): [`sala_movil/README.md`](sala_movil/README.md)


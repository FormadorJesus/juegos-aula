# 📱 Sala Móvil · Sistema Reutilizable Pantalla + Móviles (Sin P2P)

Infraestructura compartida para que cualquier juego de `FormadorJesus/juegos-aula` funcione en la **pizarra digital (Host)** mientras **2 o más alumnos interactúan en secreto desde sus móviles** (elección de cartas privadas, acciones simultáneas, quiz tipo test, subastas numéricas o respuestas ocultas).

**100 % compatible con Wi-Fi de centros educativos que bloquean P2P / WebRTC:** toda la comunicación viaja por tráfico web estándar **HTTPS / WSS (puerto 443)** a través de canales aislados por jugador.

---

## Arquitectura del sistema

```
sala_movil/
├── config.js               # Configuración global (Firebase RTDB / ntfy HTTPS / WS / Local)
├── sdk.js                  # SDK reutilizable `window.AulaMovil` (Host + Mando)
├── mando.html              # Mando móvil universal (sirve para TODOS los juegos)
├── index.html              # Panel docente: diagnóstico Wi-Fi + laboratorio en vivo
├── info.json               # Registro como herramienta en el catálogo principal
├── portada.js              # Portada animada Pixel Art 16-bit
├── css/
│   ├── mando.css           # Estilos móvil-first + cortina de privacidad
│   └── console.css         # Estilos del panel docente
├── js/
│   ├── qr.js               # Generador QR 100 % local en JS puro (sin APIs externas)
│   ├── transports.js       # Adaptadores sin P2P: firebase, ntfy, ws, local
│   ├── mando-ui.js         # Renderizador de las 7 vistas móviles nativas
│   └── console-demo.js     # Laboratorio interactivo con móviles simulados
└── server/
    └── relay-server.mjs    # Servidor WebSocket opcional (Node.js sin dependencias)
```

## Privacidad de cartas y acciones

- Cada móvil se suscribe únicamente a su **canal privado** (`p-<playerId>`) y al canal general de sala (`all`).
- Las manos de cartas privadas de un jugador **nunca** se envían a los canales de otros alumnos.
- Las jugadas secretas viajan directamente del móvil al canal privado del `host`.
- El móvil incluye un botón **🙈 Ocultar** que cubre la pantalla con un toque si pasa un compañero cerca.

## Transportes disponibles (todos sin P2P)

1. **`firebase` (⭐ Recomendado para uso diario con 20–35 móviles):** Firebase Realtime Database vía HTTPS puerto 443 (`fetch` + `EventSource` SSE con fallback automático a consulta periódica). Solo hay que pegar la `firebaseDatabaseUrl` una vez en [`config.js`](config.js).
2. **`ntfy` (⚡ Cero configuración, listo al instante):** Relay HTTPS puerto 443 (`https://ntfy.sh` o servidor propio) mediante `POST text/plain` + SSE/polling. Funciona desde el minuto 1 en GitHub Pages sin crear cuentas.
3. **`ws` (Opcional autoalojado):** Conecta con `node sala_movil/server/relay-server.mjs` en Cloud Run o en un equipo del aula.
4. **`local` (Simulador offline):** Usa `BroadcastChannel` + `localStorage` para probar varios móviles simulados en el mismo navegador sin internet.

## Integración rápida en cualquier juego nuevo

```html
<script src="../sala_movil/sdk.js"></script>
<script>
  const sala = await AulaMovil.crearHost({
    juegoId: 'duelo_estrategico',
    tituloJuego: 'Duelo Estratégico',
    minJugadores: 2,
    maxJugadores: 8
  });

  // 1. Pintar lobby con QR + código + lista de alumnos conectados
  sala.montarLobby('#lobby', {
    onEmpezar: (jugadores) => nuevaRonda(jugadores)
  });

  // 2. Lanzar una ronda secreta simultánea (cada móvil recibe su propia vista)
  async function nuevaRonda(jugadores) {
    const res = await sala.pedirAccionOculta({
      rondaId: 'r1',
      tiempoSegundos: 30,
      vistaPorJugador: (j) => ({
        tipo: 'cartas', // 'cartas' | 'botones' | 'quiz' | 'numero' | 'texto' | 'espera' | 'resultado'
        titulo: `Mano de ${j.nombre}`,
        items: cartasDe(j.id),
        maxSeleccion: 1,
        confirmar: true
      }),
      onProgreso: ({ listos, total, jugador }) => {
        console.log(`${jugador.nombre} listo (${listos}/${total})`);
      }
    });

    // 3. Revelar todas las elecciones a la vez en la pizarra
    console.log(res.lista);
  }
</script>
```

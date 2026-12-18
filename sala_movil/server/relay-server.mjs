#!/usr/bin/env node
/**
 * sala_movil/server/relay-server.mjs
 * ============================================================================
 * SERVIDOR RELAY WEBSOCKET OPCIONAL (CERO DEPENDENCIAS NPM)
 * ============================================================================
 * Úsalo solo si quieres alojar tu propio servidor relay en Cloud Run, Render,
 * Fly.io o en un ordenador del aula (en lugar de Firebase RTDB o ntfy.sh).
 *
 * Ejecución:
 *   node sala_movil/server/relay-server.mjs
 *   PORT=8080 node sala_movil/server/relay-server.mjs
 */
import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT) || 8787;
const WS_MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

// rooms: Map<roomCode, { host: client|null, players: Map<playerId, client> }>
const rooms = new Map();

function getRoom(code) {
  if (!rooms.has(code)) {
    rooms.set(code, { host: null, players: new Map() });
  }
  return rooms.get(code);
}

function sendFrame(socket, opcode, payloadBuf) {
  if (socket.destroyed) return;
  const len = payloadBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  socket.write(Buffer.concat([header, payloadBuf]));
}

function sendJson(client, obj) {
  sendFrame(client.socket, 0x1, Buffer.from(JSON.stringify(obj), 'utf8'));
}

function handleMessage(client, rawText) {
  let msg;
  try {
    msg = JSON.parse(rawText);
  } catch (_) {
    return;
  }

  if (msg.type === 'register' && msg.room && msg.id) {
    cleanupClient(client);
    const code = String(msg.room).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    const room = getRoom(code);
    client.room = code;
    client.role = msg.role === 'host' ? 'host' : 'player';
    client.id = String(msg.id).slice(0, 48);

    if (client.role === 'host') {
      room.host = client;
    } else {
      room.players.set(client.id, client);
    }
    sendJson(client, { type: 'registered', room: code, role: client.role, id: client.id });
    return;
  }

  if (msg.type === 'relay' && client.room && msg.env) {
    const room = rooms.get(client.room);
    if (!room) return;
    const to = msg.to;
    const packet = { type: 'msg', env: msg.env };

    if (to === 'host') {
      if (room.host) sendJson(room.host, packet);
    } else if (to === 'all' && client.role === 'host') {
      for (const p of room.players.values()) sendJson(p, packet);
    } else if (client.role === 'host') {
      const target = room.players.get(String(to));
      if (target) sendJson(target, packet);
    }
    return;
  }

  if (msg.type === 'close_room' && client.role === 'host' && client.room) {
    rooms.delete(client.room);
  }
}

function cleanupClient(client) {
  if (!client.room) return;
  const room = rooms.get(client.room);
  if (!room) return;
  if (client.role === 'host' && room.host === client) {
    room.host = null;
  } else if (room.players.get(client.id) === client) {
    room.players.delete(client.id);
  }
  if (!room.host && room.players.size === 0) {
    rooms.delete(client.room);
  }
  client.room = null;
}

const server = http.createServer((req, res) => {
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify({
    ok: true,
    service: 'aula-movil-ws-relay',
    activeRooms: rooms.size
  }));
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }

  const accept = crypto
    .createHash('sha1')
    .update(key + WS_MAGIC)
    .digest('base64');

  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );

  const client = { socket, room: null, role: null, id: null };
  let buffer = Buffer.alloc(0);

  socket.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 2) {
      const b0 = buffer[0];
      const b1 = buffer[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buffer.length < 4) break;
        payloadLen = buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buffer.length < 10) break;
        payloadLen = Number(buffer.readBigUInt64BE(2));
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      if (buffer.length < offset + maskLen + payloadLen) break;

      const maskKey = masked ? buffer.subarray(offset, offset + 4) : null;
      offset += maskLen;
      const payload = Buffer.from(buffer.subarray(offset, offset + payloadLen));
      buffer = buffer.subarray(offset + payloadLen);

      if (masked && maskKey) {
        for (let i = 0; i < payload.length; i++) {
          payload[i] ^= maskKey[i % 4];
        }
      }

      if (opcode === 0x8) {
        sendFrame(socket, 0x8, Buffer.alloc(0));
        socket.end();
        return;
      }
      if (opcode === 0x9) {
        sendFrame(socket, 0xa, payload); // Pong
      } else if (opcode === 0x1) {
        handleMessage(client, payload.toString('utf8'));
      }
    }
  });

  socket.on('close', () => cleanupClient(client));
  socket.on('error', () => cleanupClient(client));
});

server.listen(PORT, () => {
  console.log(`[AulaMovil Relay] Escuchando en ws://0.0.0.0:${PORT}`);
});

import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { getAppPin } from './db.js';
import type { WsEvent } from './types.js';

let wss: WebSocketServer | null = null;

export function attachWebSocket(server: Server): WebSocketServer {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (socket, req) => {
    const pin = getAppPin();
    if (pin) {
      const url = new URL(req.url || '/ws', 'http://localhost');
      const supplied = url.searchParams.get('pin') || '';
      const addr = req.socket.remoteAddress || '';
      const isLoopback = addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
      const bridgePin = process.env.APP_PIN?.trim() || '';
      const ok = supplied === pin || (isLoopback && bridgePin !== '' && supplied === bridgePin);
      if (!ok) {
        socket.close(4001, 'PIN required');
        return;
      }
    }

    socket.on('error', () => {
      // Ignore client disconnects.
    });
  });

  return wss;
}

export function broadcast(event: WsEvent): void {
  if (!wss) return;
  const payload = JSON.stringify(event);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

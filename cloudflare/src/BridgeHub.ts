import { DurableObject } from 'cloudflare:workers';

export interface Env {
  BRIDGE_HUB: DurableObjectNamespace<BridgeHub>;
  ASSETS: Fetcher;
  BRIDGE_SECRET: string;
  APP_PIN?: string;
}

function offline(health = false) {
  return Response.json({ bridgeOnline: false, error: 'PC đang tắt hoặc bridge chưa kết nối' },
    { status: health ? 200 : 503 });
}

function encode(bytes: Uint8Array) {
  let raw = '';
  for (let i = 0; i < bytes.length; i += 8192)
    raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(raw);
}

export class BridgeHub extends DurableObject<Env> {
  private pending = new Map<string, (response: Response) => void>();

  private bridge() {
    return this.ctx.getWebSockets('bridge').find(s => s.readyState === WebSocket.OPEN);
  }

  private broadcast(payload: string) {
    for (const client of this.ctx.getWebSockets('client')) {
      try { client.send(payload); } catch { client.close(1011); }
    }
  }

  private reset(online: boolean) {
    for (const finish of this.pending.values()) finish(offline());
    this.broadcast(JSON.stringify({ type: 'bridge:status', online }));
  }

  async fetch(req: Request) {
    const url = new URL(req.url);
    const path = url.pathname;
    const health = path === '/api/health';
    const status = path === '/api/auth/status';
    const verify = path === '/api/auth/verify';
    const pin = this.env.APP_PIN;
    const denied = () => Response.json({ error: 'Mã PIN không đúng', ok: false }, { status: 401 });
    if (path === '/bridge') {
      if (!this.env.BRIDGE_SECRET || req.headers.get('authorization') !== 'Bearer ' + this.env.BRIDGE_SECRET)
        return denied();
    } else if (pin && !health && !status && !verify &&
      (req.headers.get('X-App-Pin') || url.searchParams.get('pin')) !== pin) return denied();

    if (path === '/bridge' || path === '/ws') {
      if (req.method !== 'GET' || req.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
        return new Response(null, { status: 426 });
      const pair = new WebSocketPair();
      const pc = path === '/bridge';
      if (pc) for (const old of this.ctx.getWebSockets('bridge')) old.close(4000, 'Replaced');
      this.ctx.acceptWebSocket(pair[1], [pc ? 'bridge' : 'client']);
      if (pc) this.reset(true);
      else pair[1].send(JSON.stringify({ type: 'bridge:status', online: !!this.bridge() }));
      return new Response(null, { status: 101, webSocket: pair[0] });
    }

    if (!this.bridge()) return offline(health);
    if (status && pin) return Response.json({ pinEnabled: true });
    if (this.pending.size >= 64) return new Response(null, { status: 429 });
    if (Number(req.headers.get('content-length')) > 2097152) return new Response(null, { status: 413 });
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (bytes.length > 2097152) return new Response(null, { status: 413 });
    if (verify && pin) {
      try {
        if (JSON.parse(new TextDecoder().decode(bytes)).pin !== pin) return denied();
      } catch { return denied(); }
    }
    const socket = this.bridge();
    if (!socket) return offline(health);
    const id = crypto.randomUUID();
    const headers: Record<string,string> = {};
    for (const key of ['content-type', 'x-app-pin', 'accept']) {
      const value = req.headers.get(key);
      if (value) headers[key] = value;
    }
    return new Promise<Response>(resolve => {
      const timer = setTimeout(() => finish(Response.json({ error: 'PC không phản hồi' }, { status: 504 })), 60000);
      const finish = (res: Response) => {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve(res);
      };
      this.pending.set(id, finish);
      try {
        socket.send(JSON.stringify({ type: 'rpc:request', id, method: req.method,
          path: path + url.search, headers, bodyBase64: encode(bytes) }));
      } catch { finish(offline(health)); }
    });
  }

  webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    if (socket !== this.bridge() || typeof message !== 'string') return;
    try {
      const frame = JSON.parse(message);
      if (frame.type === 'ws:broadcast') {
        this.broadcast(typeof frame.payload === 'string' ? frame.payload : JSON.stringify(frame.payload));
      } else if (frame.type === 'rpc:response') {
        const finish = this.pending.get(frame.id);
        if (!finish) return;
        const body = frame.bodyBase64 ? Uint8Array.from(atob(frame.bodyBase64), c => c.charCodeAt(0)) : null;
        finish(new Response(body, { status: frame.status, headers: frame.headers }));
      }
    } catch { socket.close(1003, 'Invalid frame'); }
  }

  webSocketClose(socket: WebSocket) {
    if (this.ctx.getTags(socket).includes('bridge') && !this.bridge()) this.reset(false);
  }

  webSocketError(socket: WebSocket) {
    socket.close(1011);
    this.webSocketClose(socket);
  }
}

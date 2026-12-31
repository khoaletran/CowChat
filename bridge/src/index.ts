import { spawn, type ChildProcess } from 'node:child_process';
import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import WebSocket from 'ws';

const root = resolve(import.meta.dirname, '../..');
const local = new URL(process.env.LOCAL_SERVER_URL || 'http://127.0.0.1:4310');
const remote = new URL('/bridge', process.env.RELAY_URL);
const secret = process.env.BRIDGE_SECRET;
const pin = process.env.APP_PIN;
const localPin = process.env.COWCHAT_LOCAL_PIN ?? pin;
if (!secret || local.hostname !== '127.0.0.1' || local.protocol !== 'http:' ||
    !(remote.protocol === 'wss:' || (remote.hostname === '127.0.0.1' && remote.protocol === 'ws:')))
  throw Error('Kiểm tra bridge/.env');
const file = resolve(root, 'data/bridge.log');
mkdirSync(resolve(root, 'data'), { recursive: true });
function log(text: string) {
  try {
    if ((statSync(file, { throwIfNoEntry: false })?.size || 0) > 1048576) renameSync(file, file + '.1');
    appendFileSync(file, new Date().toISOString() + ' ' + text + '\n');
  } catch { /* Logging must not interrupt the relay. */ }
}

let child: ChildProcess | undefined;
let stopped = false;
let relay: WebSocket | undefined;
let events: WebSocket | undefined;
let retries = 0;
function retry() {
  if (!stopped) setTimeout(connect, [1000, 2000, 5000, 10000, 15000][Math.min(retries++, 4)]);
}

async function ensureServer() {
  try {
    const res = await fetch(new URL('/api/auth/status', local), { signal: AbortSignal.timeout(3000), redirect: 'error' });
    const auth = await res.json() as { pinEnabled: boolean };
    if (typeof auth.pinEnabled !== 'boolean' || (auth.pinEnabled && !localPin)) {
      log('Kiểm tra APP_PIN của server và bridge');
      return false;
    }
    return true;
  } catch (err) {
    if (!stopped && !child && process.env.AUTO_START_SERVER === 'true' &&
        (err as {cause?:NodeJS.ErrnoException}).cause?.code === 'ECONNREFUSED') {
      const env: NodeJS.ProcessEnv = { ...process.env, HOST: local.hostname, PORT: local.port || '80' };
      delete env.BRIDGE_SECRET;
      child = spawn(process.execPath, ['dist/index.js'], {
        cwd: resolve(root, 'server'), env, windowsHide: true, stdio: 'ignore',
      });
      child.on('error', () => log('Không khởi động được server'));
      child.on('close', () => { child = undefined; log('Server stopped'); });
      log('Starting server');
    }
    return false;
  }
}

interface RPC {
  id: string; method: string; path: string; headers: Record<string,string>; bodyBase64: string;
}
async function forward(socket: WebSocket, req: RPC) {
  const reply = (status: number, body: Buffer, headers: Record<string,string>) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({
      type: 'rpc:response', id: req.id, status, headers, bodyBase64: body.toString('base64'),
    }));
  };
  try {
    const url = new URL(req.path, local);
    if (url.origin !== local.origin || !url.pathname.startsWith('/api/')) throw Error();
    const headers = new Headers();
    for (const key of ['content-type', 'x-app-pin', 'accept'])
      if (req.headers[key]) headers.set(key, req.headers[key]);
    if (url.pathname.startsWith('/api/local/') || url.pathname === '/api/auth/pin') {
      return reply(403, Buffer.from('{}'), {});
    }
    // The Worker authenticates the phone with its own PIN. Keep the PC PIN local.
    if (pin && localPin && localPin !== pin) {
      if (url.pathname === '/api/auth/verify' && req.method === 'POST') {
        const input = JSON.parse(Buffer.from(req.bodyBase64, 'base64').toString());
        if (input.pin === pin) req.bodyBase64 = Buffer.from(JSON.stringify({pin:localPin})).toString('base64');
      } else if (headers.get('x-app-pin') === pin || url.searchParams.get('pin') === pin) {
        headers.set('x-app-pin', localPin);
      }
    }
    const response = await fetch(url, {
      method: req.method, headers, redirect: 'manual', signal: AbortSignal.timeout(58000),
      body: req.bodyBase64 ? Buffer.from(req.bodyBase64, 'base64') : undefined,
    });
    const out = Object.fromEntries(response.headers);
    for (const key of ['connection','content-length','transfer-encoding','keep-alive','content-encoding']) delete out[key];
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length > 22000000) throw Error();
    reply(response.status, body, out);
  } catch { reply(502, Buffer.from('{"error":"Local server unavailable"}'), {'content-type':'application/json'}); }
}

function monitor(ws: WebSocket) {
  let alive = true;
  ws.on('error', () => ws.terminate());
  ws.on('pong', () => { alive = true; });
  const interval = setInterval(() => {
    if (!alive) return ws.terminate();
    alive = false;
    if (ws.readyState === WebSocket.OPEN) ws.ping();
  }, 25000);
  ws.once('close', () => clearInterval(interval));
}

async function connect() {
  if (!await ensureServer()) return retry();
  if (stopped) return;
  const url = new URL('/ws', local);
  url.protocol = 'ws:';
  if (localPin) url.searchParams.set('pin', localPin);
  const src = events = new WebSocket(url, { handshakeTimeout: 10000 });
  monitor(src);
  let dest: WebSocket | undefined;
  src.once('close', code => {
    if (code === 4001) log('Local PIN rejected');
    if (dest) dest.terminate();
    else retry();
  });
  src.once('open', () => {
    const ws = dest = relay = new WebSocket(remote, {
      headers: { Authorization: 'Bearer ' + secret }, handshakeTimeout: 10000,
    });
    monitor(ws);
    ws.on('open', () => { retries = 0; log('Connected'); process.send?.('online'); });
    ws.once('close', code => {
      process.send?.('offline');
      log('Disconnected ' + code);
      src.terminate();
      if (code === 4000) return shutdown();
      retry();
    });
    ws.on('message', data => {
      try {
        const frame = JSON.parse(data.toString());
        if (frame.type === 'rpc:request') void forward(ws, frame);
      } catch { log('Invalid frame'); }
    });
    src.on('message', data => {
      if (ws.readyState === WebSocket.OPEN)
        ws.send(JSON.stringify({ type: 'ws:broadcast', payload: data.toString() }));
    });
  });
}

function shutdown() {
  stopped = true;
  relay?.terminate();
  events?.terminate();
  child?.kill();
}
if (process.connected) process.on('disconnect', () => { shutdown(); process.exit(0); });
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
void connect();

import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import WebSocket from 'ws';
import { once } from 'node:events';
import { createServer } from 'node:net';

const root = resolve(import.meta.dirname, '../..');
const tmp = mkdtempSync(resolve(tmpdir(), 'warroom-'));
async function port() {
  const s = createServer().listen(0,'127.0.0.1');
  await once(s,'listening');
  const p = (s.address() as {port:number}).port;
  await new Promise<void>(done => s.close(() => done()));
  return p;
}
const wp = await port(), lp = await port();
const api = 'http://127.0.0.1:' + wp;
const ws = 'ws://127.0.0.1:' + wp;
const secret = crypto.randomUUID();
const pin = '518293';
const headers = {'X-App-Pin':pin,'Content-Type':'application/json'};
const jobs: ChildProcess[] = [];
function start(dir:string, args:string[], env:Record<string,string> = {}) {
  const proc = spawn(process.execPath,args,{cwd:resolve(root,dir),env:{...process.env,...env},
    stdio:'inherit',windowsHide:true});
  jobs.push(proc);
}
async function until(check:()=>Promise<boolean>) {
  for (let i=0;i<100;i++) {
    if (jobs.some(j=>j.exitCode !== null)) throw Error('Process exited');
    if (await check().catch(()=>false)) return;
    await wait(300);
  }
  throw Error('Timeout: '+check);
}
let client: WebSocket | undefined;
try {
  start('cloudflare',['node_modules/wrangler/bin/wrangler.js','dev','--local','--ip','127.0.0.1',
    '--port',String(wp),'--persist-to',tmp,'--var','BRIDGE_SECRET:'+secret,'--var','APP_PIN:'+pin],
    {WRANGLER_SEND_METRICS:'false'});
  const health = async () => (await fetch(api+'/api/health')).json() as Promise<{bridgeOnline?:boolean;ok?:boolean}>;
  await until(async()=> (await health()).bridgeOnline === false);
  assert.equal((await fetch(api+'/api/rooms',{headers})).status,503);
  assert.equal((await fetch(api+'/api/rooms')).status,401);
  const bad = new WebSocket(ws+'/bridge',{headers:{Authorization:'Bearer bad'}});
  const [,response] = await once(bad,'unexpected-response',{signal:AbortSignal.timeout(5000)});
  assert.equal(response.statusCode,401);
  bad.on('error',()=>{}); bad.terminate();
  client = new WebSocket(ws+'/ws?pin='+pin);
  const events: {type:string;online?:boolean}[] = [];
  client.on('message',d=>events.push(JSON.parse(d.toString())));
  await until(async()=>events.some(e=>e.online===false));
  start('bridge',['dist/index.js'],{BRIDGE_SECRET:secret,APP_PIN:pin,WARROOM_PIN:pin,
    WARROOM_DB_PATH:resolve(tmp,'chat.db'),LOCAL_SERVER_URL:'http://127.0.0.1:'+lp,
    AUTO_START_SERVER:'true',RELAY_URL:ws});
  await until(async()=>events.some(e=>e.online===true));
  const rooms = await fetch(api+'/api/rooms',{headers});
  assert.equal(rooms.status,200);
  assert.ok(Array.isArray((await rooms.json() as {rooms:unknown[]}).rooms));
  const post = await fetch(api+'/api/rooms',{method:'POST',headers,body:JSON.stringify({name:'Phòng thử'})});
  assert.equal(post.status,201);
  assert.ok((await post.text()).includes('Phòng thử'));
  await until(async()=>events.some(e=>e.type==='room:updated'));
  const pc = jobs.pop()!;
  if (process.platform === 'win32') spawnSync('taskkill.exe',['/PID',String(pc.pid),'/T','/F'],{windowsHide:true});
  else pc.kill();
  await untilOffline();
  async function untilOffline() {
    for (let n=0;n<40;n++) {
      if (events.at(-1)?.online === false && (await health()).bridgeOnline === false) return;
      await wait(150);
    }
    throw Error('Missing disconnect notification');
  }
  console.log('PASS disconnect, offline, PIN, secret, online, GET, POST, realtime');
} finally {
  client?.terminate();
  for (const job of jobs.reverse()) if (job.pid && job.exitCode===null) {
    if (process.platform==='win32') spawnSync('taskkill.exe',['/PID',String(job.pid),'/T','/F'],{windowsHide:true});
    else job.kill();
  }
}

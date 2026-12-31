import { fork, type ChildProcess } from 'node:child_process';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import type { Router } from 'express';
import { getAppPin } from '../db.js';

export function bridgeRoutes(router: Router, port: number) {
  let child: ChildProcess | undefined;
  let online = false;
  const dir = resolve(import.meta.dirname, '../../../bridge');
  router.post('/local/bridge', (req, res) => {
    const host = req.hostname;
    const origin = req.get('origin') || '';
    if (!['127.0.0.1','localhost'].includes(host) ||
        !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '') ||
        !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || !req.is('application/json')) {
      return res.sendStatus(403);
    }
    const enabled = req.body?.enabled;
    if (enabled === true && !child) {
      if (!existsSync(resolve(dir,'.env')) || !existsSync(resolve(dir,'dist/index.js')))
        return res.status(503).json({error:'Chưa cấu hình Bridge.'});
      const worker = fork(resolve(dir,'dist/index.js'), [], {
        cwd: dir, silent: true, execArgv: ['--env-file=.env'],
        env: { ...process.env, AUTO_START_SERVER:'false', LOCAL_SERVER_URL:'http://127.0.0.1:'+port,
          COWCHAT_LOCAL_PIN: getAppPin() || '' },
      });
      child = worker;
      worker.stdout?.resume();
      worker.stderr?.resume();
      worker.on('message', msg => { if (child === worker) online = msg === 'online'; });
      const clear = () => { if (child === worker) { online = false; child = undefined; } };
      worker.once('exit', clear);
      worker.once('error', clear);
    } else if (enabled === false && child) {
      child.kill();
      child = undefined;
      online = false;
    }
    res.json({ enabled: Boolean(child), online });
  });
}

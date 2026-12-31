import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { createApiRouter } from './routes/api.js';
import { attachWebSocket } from './ws.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4310);
const host = process.env.HOST || '0.0.0.0';

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.use('/api', createApiRouter(port));

const webDistDir = resolve(__dirname, '..', '..', 'web', 'dist');
if (existsSync(webDistDir)) {
  app.use(express.static(webDistDir));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
      next();
      return;
    }
    res.sendFile(join(webDistDir, 'index.html'));
  });
}

const server = createServer(app);
attachWebSocket(server);

server.listen(port, host, () => {
  console.log(`WarRoom Chat server running at http://localhost:${port}`);
});

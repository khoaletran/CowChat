import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import express from 'express';

const tmpDir = mkdtempSync(join(tmpdir(), 'warroom-smoke-'));
process.env.WARROOM_DB_PATH = join(tmpDir, 'test.db');

const { createApiRouter } = await import('./routes/api.js');
const { attachWebSocket } = await import('./ws.js');
const { db } = await import('./db.js');

const app = express();
app.use(express.json());
app.use('/api', createApiRouter(0));
const server = createServer(app);
attachWebSocket(server);

await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
const addr = server.address() as { port: number };
const baseUrl = `http://127.0.0.1:${addr.port}/api`;

async function req(path: string, init?: RequestInit) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const body = await res.json();
  return { status: res.status, body };
}

try {
  // 1. Health check
  const health = await req('/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.ok, true);
  console.log('Health OK:', health.body.cli);

  // 2. Create room
  const createdRoom = await req('/rooms', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Kiểm thử giỏ hàng',
      description: 'Bàn thiết kế tính năng giỏ hàng',
      antiRole: 'Giao diện giỏ hàng',
      codexRole: 'API và SQLite giỏ hàng',
    }),
  });
  assert.equal(createdRoom.status, 201);
  const roomId = createdRoom.body.room.id;

  // 3. Post message & toggle reaction
  const msg = await req(`/rooms/${roomId}/messages`, {
    method: 'POST',
    body: JSON.stringify({
      sender: 'boss',
      content: 'Cần chốt luồng thêm sản phẩm vào giỏ',
      triggerMentions: false,
    }),
  });
  assert.equal(msg.status, 201);
  const msgId = msg.body.message.id;

  const react = await req(`/messages/${msgId}/reactions`, {
    method: 'POST',
    body: JSON.stringify({ actor: 'boss', kind: 'thumbs_up' }),
  });
  assert.equal(react.status, 200);
  assert.equal(react.body.reactions.length, 1);

  // 4. Propose plan
  const planRes = await req(`/rooms/${roomId}/plans`, {
    method: 'POST',
    body: JSON.stringify({
      proposer: 'anti',
      title: 'Kế hoạch giỏ hàng v1',
      summary: 'Tách API và UI rõ ràng',
      antiTasks: 'Dựng CartDrawer và nút thêm vào giỏ',
      codexTasks: 'Viết endpoint /cart và kiểm thử',
      bodyMarkdown: '## Các bước\n1. Chốt schema\n2. Làm API\n3. Ghép UI',
    }),
  });
  assert.equal(planRes.status, 201);
  const planId = planRes.body.plan.id;
  assert.equal(planRes.body.plan.version, 1);

  // 5. Vote from Codex & Boss
  const voteCodex = await req(`/plans/${planId}/vote`, {
    method: 'POST',
    body: JSON.stringify({ voter: 'codex', decision: 'approve', comment: 'Schema ổn' }),
  });
  assert.equal(voteCodex.status, 200);

  const voteBoss = await req(`/plans/${planId}/vote`, {
    method: 'POST',
    body: JSON.stringify({ voter: 'boss', decision: 'approve', comment: 'Làm theo hướng này' }),
  });
  assert.equal(voteBoss.status, 200);
  assert.equal(voteBoss.body.plan.votes.length, 3);

  // 6. Finalize plan
  const fin = await req(`/plans/${planId}/finalize`, {
    method: 'POST',
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(fin.status, 200);
  assert.equal(fin.body.plan.status, 'approved');
  assert.equal(fin.body.plan.finalDecidedBy, 'boss');

  // 7. Verify SQLite persistence
  const plans = await req(`/rooms/${roomId}/plans`);
  assert.equal(plans.body.plans.length, 1);
  assert.equal(plans.body.plans[0].votes.length, 3);

  const messages = await req(`/rooms/${roomId}/messages`);
  assert.ok(messages.body.messages.length >= 3);

  console.log('ALL SMOKE TESTS PASSED');
} finally {
  server.close();
  db.close();
  rmSync(tmpDir, { recursive: true, force: true });
}

import { bridgeRoutes } from './bridge.js';
import { execFile } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import express, { type NextFunction, type Request, type Response } from 'express';
import QRCode from 'qrcode';
import {
  castVote,
  createMessage,
  createPlan,
  createRoom,
  deleteRoom,
  finalizePlan,
  getAppPin,
  getPlan,
  getRoom,
  listMessages,
  listPlans,
  listRooms,
  setSetting,
  toggleReaction,
  updateRoom,
} from '../db.js';
import {
  dispatchPlanExecution,
  getActiveAgent,
  handleBossMentions,
  stopDebate,
} from '../agents/orchestrator.js';
import type { AgentId, ReactionKind, SenderId, VoteDecision } from '../types.js';
import { broadcast } from '../ws.js';

import { runAgy } from '../agents/agyAdapter.js';
import { runCodex } from '../agents/codexAdapter.js';
import { profileOptions, saveProfile } from '../agents/profiles.js';

const execFileAsync = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const mcpEntryPath = resolve(__dirname, '..', '..', '..', 'mcp', 'dist', 'index.js');

async function probeCli(command: string): Promise<{ ok: boolean; version: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(command, ['--version'], {
      timeout: 5000,
      windowsHide: true,
    });
    const text = (stdout || stderr).trim().split(/\r?\n/)[0] || 'ok';
    return { ok: true, version: text };
  } catch {
    return { ok: false, version: 'Không tìm thấy' };
  }
}

function getLanUrls(port: number): string[] {
  const nets = networkInterfaces();
  const urls: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${port}`);
      }
    }
  }
  return urls;
}

export function createApiRouter(port: number): express.Router {
  const router = express.Router();

  // Public health endpoint (CLI availability + LAN QR + MCP commands).
  router.get('/health', async (_req: Request, res: Response) => {
    const [agy, codex] = await Promise.all([probeCli('agy'), probeCli('codex')]);
    const lanUrls = getLanUrls(port);
    const primaryLanUrl = lanUrls[0] || `http://localhost:${port}`;
    let qrDataUrl = '';
    try {
      qrDataUrl = await QRCode.toDataURL(primaryLanUrl, { width: 192, margin: 1 });
    } catch {
      qrDataUrl = '';
    }

    res.json({
      ok: true,
      port,
      cli: { agy, codex },
      lanUrls,
      primaryLanUrl,
      qrDataUrl,
      tunnelCommand: `cloudflared tunnel --url http://localhost:${port}`,
      mcp: {
        entryPath: mcpEntryPath,
        agyCommand: `agy mcp add warroom -- node "${mcpEntryPath}"`,
        codexCommand: `codex mcp add warroom -- node "${mcpEntryPath}"`,
        envHint: `WARROOM_API_URL=http://127.0.0.1:${port}`,
      },
      pinEnabled: Boolean(getAppPin()),
    });
  });

  // Auth status & verify
  router.get('/auth/status', (_req: Request, res: Response) => {
    res.json({ pinEnabled: Boolean(getAppPin()) });
  });

  router.post('/auth/verify', (req: Request, res: Response) => {
    const expected = getAppPin();
    if (!expected) {
      res.json({ ok: true });
      return;
    }
    const supplied = String(req.body?.pin ?? '').trim();
    if (supplied === expected) {
      res.json({ ok: true });
    } else {
      res.status(401).json({ ok: false, error: 'Mã PIN không đúng' });
    }
  });

  // Enforce PIN for all remaining routes if enabled.
  router.use((req: Request, res: Response, next: NextFunction) => {
    const expected = getAppPin();
    if (!expected) {
      next();
      return;
    }
    const supplied = String(req.header('x-app-pin') || req.query.pin || '').trim();
    if (supplied === expected) {
      next();
      return;
    }
    res.status(401).json({ error: 'Cần nhập mã PIN để truy cập' });
  });

  bridgeRoutes(router, port);

  router.post('/auth/pin', (req: Request, res: Response) => {
    if (process.env.WARROOM_PIN?.trim()) {
      res.status(400).json({ error: 'Mã PIN đang được khóa bằng biến môi trường WARROOM_PIN' });
      return;
    }
    const newPin = String(req.body?.pin ?? '').trim();
    setSetting('app_pin', newPin || null);
    res.json({ ok: true, pinEnabled: Boolean(getAppPin()) });
  });

  // Rooms
  let choosingFolder = false;
  router.post('/choose-folder', async (req, res) => {
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '');
    const origin = req.get('origin');
    if (!local || !origin || !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || !req.is('application/json')) {
      return res.status(403).json({ error: 'Hãy mở CowChat trên máy chạy ứng dụng để chọn thư mục.' });
    }
    if (choosingFolder) return res.status(409).json({ error: 'Hộp thoại chọn thư mục đang mở.' });
    choosingFolder = true;
    try {
      const script = `
        Add-Type -AssemblyName System.Windows.Forms
        [Console]::OutputEncoding = [Text.Encoding]::UTF8
        $picker = New-Object System.Windows.Forms.FolderBrowserDialog
        $owner = New-Object System.Windows.Forms.Form
        $owner.TopMost = $true
        try {
          if ($picker.ShowDialog($owner) -eq 'OK') { [Console]::Write($picker.SelectedPath) }
        } finally { $picker.Dispose(); $owner.Dispose() }
      `;
      const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-STA', '-Command', script], {
        windowsHide: true, timeout: 180000,
      });
      res.json({ path: stdout.trim() });
    } catch {
      res.status(500).json({ error: 'Không mở được hộp thoại Windows. Hãy thử lại hoặc nhập đường dẫn.' });
    } finally {
      choosingFolder = false;
    }
  });

  router.get('/profiles/:agent', async (req, res) => {
    const { agent } = req.params;
    if (agent !== 'anti' && agent !== 'codex') return res.sendStatus(404);
    res.json(await profileOptions(agent));
  });

  router.put('/profiles/:agent', async (req, res) => {
    const { agent } = req.params;
    if (agent !== 'anti' && agent !== 'codex') return res.sendStatus(404);
    if (!await saveProfile(agent, req.body)) {
      return res.status(400).json({ error: 'Hãy chọn lại model, mức suy luận và chế độ hợp lệ.' });
    }
    res.json({ ok: true });
  });

  router.post('/agents/:agent/test', async (req, res) => {
    const { agent } = req.params;
    if (agent !== 'anti' && agent !== 'codex') return res.sendStatus(404);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    const started = Date.now();
    try {
      const prompt = 'Trả lời đúng 2 từ tiếng Việt: sẵn sàng';
      const result =
        agent === 'anti'
          ? await runAgy({ prompt, mode: 'plan', signal: controller.signal })
          : await runCodex({ prompt, mode: 'plan', signal: controller.signal });
      res.json({
        ok: true,
        reply: result.text.slice(0, 120),
        durationMs: Date.now() - started,
      });
    } catch (err) {
      res.status(200).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Không kiểm tra được kết nối CLI.',
        durationMs: Date.now() - started,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  router.get('/rooms', (_req: Request, res: Response) => {
    const rooms = listRooms().map((r) => ({ ...r, activeAgent: getActiveAgent(r.id) }));
    res.json({ rooms });
  });

  router.post('/rooms', (req: Request, res: Response) => {
    const name = String(req.body?.name ?? '').trim();
    if (!name) {
      res.status(400).json({ error: 'Tên phòng không được để trống' });
      return;
    }
    const room = createRoom({
      name,
      description: req.body?.description,
      workspacePath: req.body?.workspacePath,
      antiRole: req.body?.antiRole,
      codexRole: req.body?.codexRole,
      maxTurns: req.body?.maxTurns,
    });
    broadcast({ type: 'room:updated', room });
    res.status(201).json({ room });
  });

  router.patch('/rooms/:id', (req: Request, res: Response) => {
    const roomId = String(req.params.id);
    const changed = typeof req.body?.workspacePath === 'string' && req.body.workspacePath.trim() !== getRoom(roomId)?.workspacePath;
    if (changed && getActiveAgent(roomId)) return res.status(409).json({ error: 'Chờ trợ lý hoàn tất trước khi đổi thư mục.' });
    const room = updateRoom(roomId, {
      ...(changed ? { antiSessionId: null, codexThreadId: null } : {}),
      name: req.body?.name,
      description: req.body?.description,
      workspacePath: req.body?.workspacePath,
      antiRole: req.body?.antiRole,
      codexRole: req.body?.codexRole,
      maxTurns: req.body?.maxTurns,
    });
    if (!room) {
      res.status(404).json({ error: 'Không tìm thấy phòng' });
      return;
    }
    broadcast({ type: 'room:updated', room });
    res.json({ room });
  });

  router.delete('/rooms/:id', (req: Request, res: Response) => {
    const roomId = String(req.params.id);
    const existing = getRoom(roomId);
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy phòng' });
      return;
    }
    if (existing.roomType === 'dm') {
      res.status(400).json({ error: 'Không thể xóa cuộc trò chuyện riêng mặc định' });
      return;
    }
    stopDebate(roomId);
    const deleted = deleteRoom(roomId);
    if (!deleted) {
      res.status(404).json({ error: 'Không tìm thấy phòng' });
      return;
    }
    broadcast({ type: 'room:deleted', roomId });
    res.json({ ok: true });
  });

  // Messages
  router.get('/rooms/:id/messages', (req: Request, res: Response) => {
    const roomId = String(req.params.id);
    const limit = Number(req.query.limit || 100);
    if (!getRoom(roomId)) {
      res.status(404).json({ error: 'Không tìm thấy phòng' });
      return;
    }
    res.json({ messages: listMessages(roomId, limit) });
  });

  router.post('/rooms/:id/messages', (req: Request, res: Response) => {
    const roomId = String(req.params.id);
    if (!getRoom(roomId)) {
      res.status(404).json({ error: 'Không tìm thấy phòng' });
      return;
    }
    const content = String(req.body?.content ?? '').trim();
    if (!content) {
      res.status(400).json({ error: 'Nội dung tin nhắn trống' });
      return;
    }
    const senderRaw = String(req.body?.sender ?? 'boss');
    const sender: SenderId =
      senderRaw === 'anti' || senderRaw === 'codex' || senderRaw === 'system' ? senderRaw : 'boss';

    const message = createMessage({
      roomId,
      sender,
      content,
      replyToId: req.body?.replyToId ? String(req.body.replyToId) : null,
      planId: req.body?.planId ? String(req.body.planId) : null,
      status: 'done',
    });
    broadcast({ type: 'message:new', roomId, message });

    if (sender === 'boss' && req.body?.triggerMentions !== false) {
      handleBossMentions(roomId, content);
    }

    res.status(201).json({ message });
  });

  // Reactions
  router.post('/messages/:id/reactions', (req: Request, res: Response) => {
    const messageId = String(req.params.id);
    const actorRaw = String(req.body?.actor ?? 'boss');
    const actor: SenderId =
      actorRaw === 'anti' || actorRaw === 'codex' || actorRaw === 'system' ? actorRaw : 'boss';
    const kind = String(req.body?.kind ?? 'thumbs_up') as ReactionKind;
    if (!['thumbs_up', 'check', 'flame', 'eye'].includes(kind)) {
      res.status(400).json({ error: 'Loại cảm xúc không hợp lệ' });
      return;
    }
    const result = toggleReaction(messageId, actor, kind);
    if (!result) {
      res.status(404).json({ error: 'Không tìm thấy tin nhắn' });
      return;
    }
    broadcast({
      type: 'reaction:updated',
      roomId: result.roomId,
      messageId,
      reactions: result.reactions,
    });
    res.json({ reactions: result.reactions });
  });

  // Plans & Votes
  router.get('/rooms/:id/plans', (req: Request, res: Response) => {
    const roomId = String(req.params.id);
    if (!getRoom(roomId)) {
      res.status(404).json({ error: 'Không tìm thấy phòng' });
      return;
    }
    res.json({ plans: listPlans(roomId) });
  });

  router.get('/plans/:id', (req: Request, res: Response) => {
    const plan = getPlan(String(req.params.id));
    if (!plan) {
      res.status(404).json({ error: 'Không tìm thấy kế hoạch' });
      return;
    }
    res.json({ plan });
  });

  router.post('/rooms/:id/plans', (req: Request, res: Response) => {
    const roomId = String(req.params.id);
    if (!getRoom(roomId)) {
      res.status(404).json({ error: 'Không tìm thấy phòng' });
      return;
    }
    const title = String(req.body?.title ?? '').trim();
    if (!title) {
      res.status(400).json({ error: 'Tiêu đề kế hoạch không được để trống' });
      return;
    }
    const proposerRaw = String(req.body?.proposer ?? 'boss');
    const proposer = proposerRaw === 'anti' || proposerRaw === 'codex' ? proposerRaw : 'boss';

    const plan = createPlan({
      roomId,
      title,
      summary: req.body?.summary,
      bodyMarkdown: req.body?.bodyMarkdown,
      antiTasks: req.body?.antiTasks,
      codexTasks: req.body?.codexTasks,
      proposer,
    });

    const msg = createMessage({
      roomId,
      sender: proposer,
      content: String(req.body?.messageContent ?? `Đề xuất kế hoạch v${plan.version}: ${plan.title}`),
      planId: plan.id,
      status: 'done',
    });

    broadcast({ type: 'plan:created', roomId, plan });
    broadcast({ type: 'message:new', roomId, message: msg });
    res.status(201).json({ plan, message: msg });
  });

  router.post('/plans/:id/vote', (req: Request, res: Response) => {
    const planId = String(req.params.id);
    const voterRaw = String(req.body?.voter ?? 'boss');
    const voter = voterRaw === 'anti' || voterRaw === 'codex' ? voterRaw : 'boss';
    const decision = String(req.body?.decision ?? '') as VoteDecision;
    if (!['approve', 'changes', 'reject'].includes(decision)) {
      res.status(400).json({ error: 'Phiếu bầu không hợp lệ (approve, changes, reject)' });
      return;
    }
    const plan = castVote({
      planId,
      voter,
      decision,
      comment: req.body?.comment,
    });
    if (!plan) {
      res.status(404).json({ error: 'Không tìm thấy kế hoạch' });
      return;
    }
    broadcast({ type: 'vote:updated', roomId: plan.roomId, planId: plan.id, plan });
    res.json({ plan });
  });

  router.post('/plans/:id/finalize', (req: Request, res: Response) => {
    const planId = String(req.params.id);
    const status = String(req.body?.status ?? '');
    if (status !== 'approved' && status !== 'rejected') {
      res.status(400).json({ error: 'Trạng thái chốt phải là approved hoặc rejected' });
      return;
    }
    const plan = finalizePlan(planId, status, 'boss');
    if (!plan) {
      res.status(404).json({ error: 'Không tìm thấy kế hoạch' });
      return;
    }
    broadcast({ type: 'plan:updated', roomId: plan.roomId, plan });

    const note =
      status === 'approved'
        ? `Đại ca đã chốt kế hoạch v${plan.version}: ${plan.title}.`
        : `Đại ca đã bác bỏ kế hoạch v${plan.version}: ${plan.title}.`;
    const msg = createMessage({
      roomId: plan.roomId,
      sender: 'system',
      content: note,
      planId: plan.id,
      status: 'done',
    });
    broadcast({ type: 'message:new', roomId: plan.roomId, message: msg });
    res.json({ plan });
  });

  router.post('/plans/:id/dispatch', (req: Request, res: Response) => {
    const planId = String(req.params.id);
    const plan = getPlan(planId);
    if (!plan) {
      res.status(404).json({ error: 'Không tìm thấy kế hoạch' });
      return;
    }
    const order = req.body?.order === 'anti-first' ? 'anti-first' : 'codex-first';
    const result = dispatchPlanExecution(plan.roomId, planId, order);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  router.post('/rooms/:id/debate/stop', (req: Request, res: Response) => {
    stopDebate(String(req.params.id));
    res.json({ ok: true });
  });

  return router;
}

import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type {
  DebateStatus,
  AgentId,
  Message,
  MessageStatus,
  Plan,
  PlanStatus,
  Reaction,
  ReactionKind,
  Room,
  SenderId,
  Vote,
  VoteDecision,
} from './types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..', '..');
const defaultDbPath = join(rootDir, 'data', 'chat.db');

export const dbPath = process.env.WARROOM_DB_PATH
  ? resolve(process.env.WARROOM_DB_PATH)
  : defaultDbPath;

mkdirSync(dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      workspace_path TEXT NOT NULL DEFAULT '',
      anti_role TEXT NOT NULL DEFAULT 'Thiết kế UI/UX, giao diện, bố cục và trải nghiệm người dùng',
      codex_role TEXT NOT NULL DEFAULT 'Kiến trúc backend, logic nghiệp vụ, dữ liệu và kiểm thử',
      anti_session_id TEXT,
      codex_thread_id TEXT,
      debate_status TEXT NOT NULL DEFAULT 'idle',
      max_turns INTEGER NOT NULL DEFAULT 6,
      current_turn INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      sender TEXT NOT NULL,
      content TEXT NOT NULL,
      reply_to_id TEXT,
      plan_id TEXT,
      status TEXT NOT NULL DEFAULT 'done',
      created_at TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_messages_room_created ON messages(room_id, created_at);

    CREATE TABLE IF NOT EXISTS reactions (
      id TEXT PRIMARY KEY,
      message_id TEXT NOT NULL,
      actor TEXT NOT NULL,
      kind TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(message_id, actor, kind),
      FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      body_markdown TEXT NOT NULL DEFAULT '',
      anti_tasks TEXT NOT NULL DEFAULT '',
      codex_tasks TEXT NOT NULL DEFAULT '',
      proposer TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'discussing',
      final_decided_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_plans_room_version ON plans(room_id, version);

    CREATE TABLE IF NOT EXISTS votes (
      id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL,
      voter TEXT NOT NULL,
      decision TEXT NOT NULL,
      comment TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(plan_id, voter),
      FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

function nowIso(): string {
  return new Date().toISOString();
}

function mapRoom(row: Record<string, unknown>): Room {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description ?? ''),
    workspacePath: String(row.workspace_path ?? ''),
    roomType: row.room_type === 'dm' ? 'dm' : 'group',
    dmAgent: row.dm_agent === 'anti' || row.dm_agent === 'codex' ? (row.dm_agent as AgentId) : null,
    antiRole: String(row.anti_role ?? ''),
    codexRole: String(row.codex_role ?? ''),
    antiSessionId: row.anti_session_id ? String(row.anti_session_id) : null,
    codexThreadId: row.codex_thread_id ? String(row.codex_thread_id) : null,
    debateStatus: (row.debate_status as DebateStatus) || 'idle',
    maxTurns: Number(row.max_turns ?? 6),
    currentTurn: Number(row.current_turn ?? 0),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    lastMessage: row.last_message != null ? String(row.last_message) : null,
    lastMessageAt: row.last_message_at != null ? String(row.last_message_at) : null,
    lastSender: row.last_sender != null ? (row.last_sender as SenderId) : null,
  };
}

function mapReaction(row: Record<string, unknown>): Reaction {
  return {
    id: String(row.id),
    messageId: String(row.message_id),
    actor: row.actor as SenderId,
    kind: row.kind as ReactionKind,
    createdAt: String(row.created_at),
  };
}

function mapVote(row: Record<string, unknown>): Vote {
  return {
    id: String(row.id),
    planId: String(row.plan_id),
    voter: row.voter as Exclude<SenderId, 'system'>,
    decision: row.decision as VoteDecision,
    comment: String(row.comment ?? ''),
    updatedAt: String(row.updated_at),
  };
}

function mapMessage(row: Record<string, unknown>, reactions: Reaction[]): Message {
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    sender: row.sender as SenderId,
    content: String(row.content ?? ''),
    replyToId: row.reply_to_id ? String(row.reply_to_id) : null,
    planId: row.plan_id ? String(row.plan_id) : null,
    status: (row.status as MessageStatus) || 'done',
    createdAt: String(row.created_at),
    reactions,
  };
}

function mapPlan(row: Record<string, unknown>, votes: Vote[]): Plan {
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    version: Number(row.version),
    title: String(row.title),
    summary: String(row.summary ?? ''),
    bodyMarkdown: String(row.body_markdown ?? ''),
    antiTasks: String(row.anti_tasks ?? ''),
    codexTasks: String(row.codex_tasks ?? ''),
    proposer: row.proposer as Exclude<SenderId, 'system'>,
    status: (row.status as PlanStatus) || 'discussing',
    finalDecidedBy: row.final_decided_by ? String(row.final_decided_by) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    votes,
  };
}

initSchema();

// Safe schema migration for room_type and dm_agent on existing databases
const roomCols = db.prepare('PRAGMA table_info(rooms)').all() as { name: string }[];
const hasRoomType = roomCols.some((c) => c.name === 'room_type');
const hasDmAgent = roomCols.some((c) => c.name === 'dm_agent');
if (!hasRoomType) {
  db.exec("ALTER TABLE rooms ADD COLUMN room_type TEXT NOT NULL DEFAULT 'group';");
}
if (!hasDmAgent) {
  db.exec('ALTER TABLE rooms ADD COLUMN dm_agent TEXT;');
}

// Seed permanent 1-on-1 DM rooms for Anti and Codex
function ensureDmRoom(id: string, agent: AgentId, name: string, description: string) {
  const existing = db.prepare('SELECT id FROM rooms WHERE id = ?').get(id) as { id: string } | undefined;
  if (existing) return;
  const ts = nowIso();
  db.prepare(`
    INSERT INTO rooms (
      id, name, description, workspace_path, room_type, dm_agent,
      anti_role, codex_role, debate_status, max_turns, current_turn, created_at, updated_at
    ) VALUES (?, ?, ?, '', 'dm', ?, '', '', 'idle', 6, 0, ?, ?)
  `).run(id, name, description, agent, ts, ts);
}

ensureDmRoom('dm-anti', 'anti', 'Anti', 'Nhắn riêng 1-1 với Anti (không cần @tag)');
ensureDmRoom('dm-codex', 'codex', 'Codex', 'Nhắn riêng 1-1 với Codex (không cần @tag)');

// Seed a starter room on fresh database so the app has immediate context.
const roomCount = db
  .prepare("SELECT COUNT(*) as cnt FROM rooms WHERE room_type = 'group'")
  .get() as { cnt: number };
if (roomCount.cnt === 0) {
  const ts = nowIso();
  const seedRoomId = 'room-starter';
  db.prepare(`
    INSERT INTO rooms (
      id, name, description, workspace_path, anti_role, codex_role,
      debate_status, max_turns, current_turn, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'idle', 6, 0, ?, ?)
  `).run(
    seedRoomId,
    'Kế hoạch dự án mẫu',
    'Phòng thử để bàn kiến trúc, chia việc và bỏ phiếu giữa Anti và Codex',
    '',
    'Thiết kế UI/UX, bố cục, hệ màu và thành phần giao diện',
    'Kiến trúc backend, logic nghiệp vụ, API, dữ liệu và kiểm thử',
    ts,
    ts
  );

  db.prepare(`
    INSERT INTO messages (id, room_id, sender, content, status, created_at)
    VALUES (?, ?, 'system', ?, 'done', ?)
  `).run(
    randomUUID(),
    seedRoomId,
    'Phòng đã sẵn sàng. Tag @Anti hoặc @Codex để gọi trợ lý. Tin nhắn không có tag sẽ không gọi ai.',
    ts
  );
}

// Settings
export function getSetting(key: string): string | null {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string | null): void {
  if (value === null || value === '') {
    db.prepare('DELETE FROM settings WHERE key = ?').run(key);
  } else {
    db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    ).run(key, value);
  }
}

export function getAppPin(): string | null {
  const envPin = process.env.WARROOM_PIN?.trim();
  if (envPin) return envPin;
  return getSetting('app_pin');
}

// Rooms
export function listRooms(): Room[] {
  const rows = db
    .prepare(
      `
      SELECT
        r.*,
        (SELECT m.content FROM messages m WHERE m.room_id = r.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
        (SELECT m.created_at FROM messages m WHERE m.room_id = r.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at,
        (SELECT m.sender FROM messages m WHERE m.room_id = r.id ORDER BY m.created_at DESC LIMIT 1) AS last_sender
      FROM rooms r
      ORDER BY COALESCE(last_message_at, r.updated_at) DESC
    `
    )
    .all() as Record<string, unknown>[];
  return rows.map(mapRoom);
}

export function getRoom(roomId: string): Room | null {
  const row = db
    .prepare(
      `
      SELECT
        r.*,
        (SELECT m.content FROM messages m WHERE m.room_id = r.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
        (SELECT m.created_at FROM messages m WHERE m.room_id = r.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at,
        (SELECT m.sender FROM messages m WHERE m.room_id = r.id ORDER BY m.created_at DESC LIMIT 1) AS last_sender
      FROM rooms r
      WHERE r.id = ?
    `
    )
    .get(roomId) as Record<string, unknown> | undefined;
  return row ? mapRoom(row) : null;
}

export function createRoom(input: {
  name: string;
  description?: string;
  workspacePath?: string;
  antiRole?: string;
  codexRole?: string;
  maxTurns?: number;
}): Room {
  const id = `room-${randomUUID().slice(0, 8)}`;
  const ts = nowIso();
  const antiRole = input.antiRole?.trim() || '';
  const codexRole = input.codexRole?.trim() || '';
  const maxTurns = Math.min(Math.max(Number(input.maxTurns || 6), 2), 16);

  db.prepare(`
    INSERT INTO rooms (
      id, name, description, workspace_path, anti_role, codex_role,
      debate_status, max_turns, current_turn, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'idle', ?, 0, ?, ?)
  `).run(
    id,
    input.name.trim(),
    (input.description ?? '').trim(),
    (input.workspacePath ?? '').trim(),
    antiRole,
    codexRole,
    maxTurns,
    ts,
    ts
  );

  db.prepare(`
    INSERT INTO messages (id, room_id, sender, content, status, created_at)
    VALUES (?, ?, 'system', ?, 'done', ?)
  `).run(randomUUID(), id, `Phòng "${input.name.trim()}" đã tạo.`, ts);

  return getRoom(id)!;
}

export function updateRoom(
  roomId: string,
  patch: Partial<{
    name: string;
    description: string;
    workspacePath: string;
    antiRole: string;
    codexRole: string;
    antiSessionId: string | null;
    codexThreadId: string | null;
    debateStatus: DebateStatus;
    maxTurns: number;
    currentTurn: number;
  }>
): Room | null {
  const existing = getRoom(roomId);
  if (!existing) return null;
  const ts = nowIso();

  db.prepare(`
    UPDATE rooms SET
      name = ?,
      description = ?,
      workspace_path = ?,
      anti_role = ?,
      codex_role = ?,
      anti_session_id = ?,
      codex_thread_id = ?,
      debate_status = ?,
      max_turns = ?,
      current_turn = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    patch.name !== undefined ? patch.name.trim() : existing.name,
    patch.description !== undefined ? patch.description.trim() : existing.description,
    patch.workspacePath !== undefined ? patch.workspacePath.trim() : existing.workspacePath,
    patch.antiRole !== undefined ? patch.antiRole.trim() : existing.antiRole,
    patch.codexRole !== undefined ? patch.codexRole.trim() : existing.codexRole,
    patch.antiSessionId !== undefined ? patch.antiSessionId : existing.antiSessionId,
    patch.codexThreadId !== undefined ? patch.codexThreadId : existing.codexThreadId,
    patch.debateStatus !== undefined ? patch.debateStatus : existing.debateStatus,
    patch.maxTurns !== undefined ? Math.min(Math.max(Number(patch.maxTurns), 2), 16) : existing.maxTurns,
    patch.currentTurn !== undefined ? Math.max(0, Number(patch.currentTurn)) : existing.currentTurn,
    ts,
    roomId
  );

  return getRoom(roomId);
}

export function deleteRoom(roomId: string): boolean {
  const row = db.prepare('SELECT room_type FROM rooms WHERE id = ?').get(roomId) as
    | { room_type?: string }
    | undefined;
  if (!row || row.room_type === 'dm') return false;
  const res = db.prepare('DELETE FROM rooms WHERE id = ?').run(roomId);
  return res.changes > 0;
}

// Reactions
export function listReactionsForMessage(messageId: string): Reaction[] {
  const rows = db
    .prepare('SELECT * FROM reactions WHERE message_id = ? ORDER BY created_at ASC')
    .all(messageId) as Record<string, unknown>[];
  return rows.map(mapReaction);
}

export function toggleReaction(
  messageId: string,
  actor: SenderId,
  kind: ReactionKind
): { roomId: string; reactions: Reaction[] } | null {
  const msg = db.prepare('SELECT room_id FROM messages WHERE id = ?').get(messageId) as
    | { room_id: string }
    | undefined;
  if (!msg) return null;

  const existing = db
    .prepare('SELECT id FROM reactions WHERE message_id = ? AND actor = ? AND kind = ?')
    .get(messageId, actor, kind) as { id: string } | undefined;

  if (existing) {
    db.prepare('DELETE FROM reactions WHERE id = ?').run(existing.id);
  } else {
    db.prepare(
      'INSERT INTO reactions (id, message_id, actor, kind, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(randomUUID(), messageId, actor, kind, nowIso());
  }

  return {
    roomId: msg.room_id,
    reactions: listReactionsForMessage(messageId),
  };
}

// Messages
export function listMessages(roomId: string, limit = 100): Message[] {
  const safeLimit = Math.min(Math.max(Number(limit || 100), 1), 500);
  const rows = db
    .prepare(
      `
      SELECT * FROM (
        SELECT * FROM messages WHERE room_id = ? ORDER BY created_at DESC LIMIT ?
      ) ORDER BY created_at ASC
    `
    )
    .all(roomId, safeLimit) as Record<string, unknown>[];

  if (rows.length === 0) return [];
  const ids = rows.map((r) => String(r.id));
  const placeholders = ids.map(() => '?').join(',');
  const reactionRows = db
    .prepare(`SELECT * FROM reactions WHERE message_id IN (${placeholders}) ORDER BY created_at ASC`)
    .all(...ids) as Record<string, unknown>[];

  const byMsg = new Map<string, Reaction[]>();
  for (const r of reactionRows) {
    const mapped = mapReaction(r);
    const list = byMsg.get(mapped.messageId) ?? [];
    list.push(mapped);
    byMsg.set(mapped.messageId, list);
  }

  return rows.map((r) => mapMessage(r, byMsg.get(String(r.id)) ?? []));
}

export function getMessage(messageId: string): Message | null {
  const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return mapMessage(row, listReactionsForMessage(messageId));
}

export function createMessage(input: {
  roomId: string;
  sender: SenderId;
  content: string;
  replyToId?: string | null;
  planId?: string | null;
  status?: MessageStatus;
}): Message {
  const id = randomUUID();
  const ts = nowIso();
  db.prepare(`
    INSERT INTO messages (id, room_id, sender, content, reply_to_id, plan_id, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.roomId,
    input.sender,
    input.content,
    input.replyToId ?? null,
    input.planId ?? null,
    input.status ?? 'done',
    ts
  );
  db.prepare('UPDATE rooms SET updated_at = ? WHERE id = ?').run(ts, input.roomId);
  return getMessage(id)!;
}

export function updateMessage(
  messageId: string,
  patch: Partial<{ content: string; status: MessageStatus; planId: string | null }>
): Message | null {
  const existing = getMessage(messageId);
  if (!existing) return null;
  db.prepare(`
    UPDATE messages SET content = ?, status = ?, plan_id = ? WHERE id = ?
  `).run(
    patch.content !== undefined ? patch.content : existing.content,
    patch.status !== undefined ? patch.status : existing.status,
    patch.planId !== undefined ? patch.planId : existing.planId,
    messageId
  );
  return getMessage(messageId);
}

// Plans & Votes
export function listVotesForPlan(planId: string): Vote[] {
  const rows = db
    .prepare('SELECT * FROM votes WHERE plan_id = ? ORDER BY updated_at ASC')
    .all(planId) as Record<string, unknown>[];
  return rows.map(mapVote);
}

export function listPlans(roomId: string): Plan[] {
  const rows = db
    .prepare('SELECT * FROM plans WHERE room_id = ? ORDER BY version DESC, created_at DESC')
    .all(roomId) as Record<string, unknown>[];
  return rows.map((row) => mapPlan(row, listVotesForPlan(String(row.id))));
}

export function getPlan(planId: string): Plan | null {
  const row = db.prepare('SELECT * FROM plans WHERE id = ?').get(planId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return mapPlan(row, listVotesForPlan(planId));
}

export function createPlan(input: {
  roomId: string;
  title: string;
  summary?: string;
  bodyMarkdown?: string;
  antiTasks?: string;
  codexTasks?: string;
  proposer: Exclude<SenderId, 'system'>;
}): Plan {
  const id = `plan-${randomUUID().slice(0, 8)}`;
  const ts = nowIso();
  const maxVer = db
    .prepare('SELECT COALESCE(MAX(version), 0) as v FROM plans WHERE room_id = ?')
    .get(input.roomId) as { v: number };
  const version = Number(maxVer.v) + 1;

  db.prepare(`
    INSERT INTO plans (
      id, room_id, version, title, summary, body_markdown, anti_tasks, codex_tasks,
      proposer, status, final_decided_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'discussing', NULL, ?, ?)
  `).run(
    id,
    input.roomId,
    version,
    input.title.trim(),
    (input.summary ?? '').trim(),
    (input.bodyMarkdown ?? '').trim(),
    (input.antiTasks ?? '').trim(),
    (input.codexTasks ?? '').trim(),
    input.proposer,
    ts,
    ts
  );

  // Proposer implicitly approves their own proposal.
  db.prepare(`
    INSERT INTO votes (id, plan_id, voter, decision, comment, updated_at)
    VALUES (?, ?, ?, 'approve', 'Người đề xuất kế hoạch', ?)
  `).run(randomUUID(), id, input.proposer, ts);

  db.prepare('UPDATE rooms SET updated_at = ? WHERE id = ?').run(ts, input.roomId);
  return getPlan(id)!;
}

export function castVote(input: {
  planId: string;
  voter: Exclude<SenderId, 'system'>;
  decision: VoteDecision;
  comment?: string;
}): Plan | null {
  const existingPlan = getPlan(input.planId);
  if (!existingPlan) return null;
  const ts = nowIso();

  db.prepare(`
    INSERT INTO votes (id, plan_id, voter, decision, comment, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(plan_id, voter) DO UPDATE SET
      decision = excluded.decision,
      comment = excluded.comment,
      updated_at = excluded.updated_at
  `).run(randomUUID(), input.planId, input.voter, input.decision, (input.comment ?? '').trim(), ts);

  // Update non-finalized plan status based on votes.
  if (existingPlan.finalDecidedBy === null) {
    const votes = listVotesForPlan(input.planId);
    const hasChanges = votes.some((v) => v.decision === 'changes');
    const hasReject = votes.some((v) => v.decision === 'reject');
    let nextStatus: PlanStatus = 'discussing';
    if (hasReject || hasChanges) {
      nextStatus = 'changes_requested';
    }
    db.prepare('UPDATE plans SET status = ?, updated_at = ? WHERE id = ?').run(
      nextStatus,
      ts,
      input.planId
    );
  } else {
    db.prepare('UPDATE plans SET updated_at = ? WHERE id = ?').run(ts, input.planId);
  }

  return getPlan(input.planId);
}

export function finalizePlan(
  planId: string,
  status: 'approved' | 'rejected',
  decidedBy = 'boss'
): Plan | null {
  const existingPlan = getPlan(planId);
  if (!existingPlan) return null;
  const ts = nowIso();

  db.prepare(
    'UPDATE plans SET status = ?, final_decided_by = ?, updated_at = ? WHERE id = ?'
  ).run(status, decidedBy, ts, planId);

  return getPlan(planId);
}

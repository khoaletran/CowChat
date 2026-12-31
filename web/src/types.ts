export type AgentId = 'anti' | 'codex';
export type SenderId = 'boss' | 'anti' | 'codex' | 'system';
export type MessageStatus = 'streaming' | 'done' | 'error';
export type DebateStatus = 'idle' | 'running' | 'paused';
export type PlanStatus = 'discussing' | 'changes_requested' | 'approved' | 'rejected';
export type VoteDecision = 'approve' | 'changes' | 'reject';
export type ReactionKind = 'thumbs_up' | 'check' | 'flame' | 'eye';

export interface Room {
  id: string;
  name: string;
  description: string;
  workspacePath: string;
  roomType?: 'group' | 'dm';
  dmAgent?: AgentId | null;
  antiRole: string;
  codexRole: string;
  antiSessionId: string | null;
  codexThreadId: string | null;
  debateStatus: DebateStatus;
  maxTurns: number;
  currentTurn: number;
  createdAt: string;
  updatedAt: string;
  lastMessage?: string | null;
  lastMessageAt?: string | null;
  lastSender?: SenderId | null;
  activeAgent?: AgentId | null;
}

export interface Reaction {
  id: string;
  messageId: string;
  actor: SenderId;
  kind: ReactionKind;
  createdAt: string;
}

export interface Message {
  id: string;
  roomId: string;
  sender: SenderId;
  content: string;
  replyToId: string | null;
  planId: string | null;
  status: MessageStatus;
  createdAt: string;
  reactions: Reaction[];
}

export interface Vote {
  id: string;
  planId: string;
  voter: Exclude<SenderId, 'system'>;
  decision: VoteDecision;
  comment: string;
  updatedAt: string;
}

export interface Plan {
  id: string;
  roomId: string;
  version: number;
  title: string;
  summary: string;
  bodyMarkdown: string;
  antiTasks: string;
  codexTasks: string;
  proposer: Exclude<SenderId, 'system'>;
  status: PlanStatus;
  finalDecidedBy: string | null;
  createdAt: string;
  updatedAt: string;
  votes: Vote[];
}

export interface DebateState {
  roomId: string;
  status: DebateStatus;
  currentTurn: number;
  maxTurns: number;
  activeAgent: AgentId | null;
}

export interface HealthInfo {
  ok: boolean;
  port: number;
  cli: {
    agy: { ok: boolean; version: string };
    codex: { ok: boolean; version: string };
  };
  lanUrls: string[];
  primaryLanUrl: string;
  qrDataUrl: string;
  tunnelCommand: string;
  mcp: {
    entryPath: string;
    agyCommand: string;
    codexCommand: string;
    envHint: string;
  };
  pinEnabled: boolean;
}

export type WsEvent =
  | { type: 'message:new'; roomId: string; message: Message }
  | { type: 'message:delta'; roomId: string; messageId: string; content: string }
  | { type: 'message:done'; roomId: string; message: Message }
  | { type: 'reaction:updated'; roomId: string; messageId: string; reactions: Reaction[] }
  | { type: 'agent:typing'; roomId: string; agent: AgentId; isTyping: boolean; statusText?: string }
  | { type: 'plan:created'; roomId: string; plan: Plan }
  | { type: 'plan:updated'; roomId: string; plan: Plan }
  | { type: 'vote:updated'; roomId: string; planId: string; plan: Plan }
  | { type: 'debate:state'; roomId: string; state: DebateState }
  | { type: 'room:updated'; room: Room }
  | { type: 'room:deleted'; roomId: string };

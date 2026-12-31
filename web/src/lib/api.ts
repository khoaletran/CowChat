import type {
  AgentId,
  HealthInfo,
  Message,
  Plan,
  Reaction,
  ReactionKind,
  Room,
  VoteDecision,
} from '../types';

const PIN_KEY = 'warroom_pin';

export function getSavedPin(): string {
  try {
    return localStorage.getItem(PIN_KEY) || '';
  } catch {
    return '';
  }
}

export function setSavedPin(pin: string): void {
  try {
    if (pin) localStorage.setItem(PIN_KEY, pin);
    else localStorage.removeItem(PIN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const pin = getSavedPin();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (pin) headers['X-App-Pin'] = pin;

  const res = await fetch(`/api${path}`, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const err = new Error(String(data.error || `Lỗi ${res.status}`));
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  return data as T;
}

export interface Profile { model: string; effort: string; mode: string }
export interface ProfileOptions {
  profile: Profile;
  defaults: Profile;
  models: { id: string; name: string; efforts: string[]; effortMode?: 'suffix' | 'flag' }[];
  modes: string[];
  warning: string;
}

export const api = {
  bridge: (enabled?: boolean) => request<{enabled:boolean; online:boolean}>('/local/bridge', {
    method:'POST', body:JSON.stringify({enabled}),
  }),
  profile: (agent: AgentId) => request<ProfileOptions>('/profiles/' + agent),
  saveProfile: (agent: AgentId, profile: Profile) =>
    request<{ ok: boolean }>('/profiles/' + agent, { method: 'PUT', body: JSON.stringify(profile) }),
  testAgent: (agent: AgentId) =>
    request<{ ok: boolean; reply?: string; error?: string; durationMs?: number }>(
      `/agents/${agent}/test`,
      { method: 'POST', body: '{}' }
    ),
  chooseFolder: () => request<{ path: string }>('/choose-folder', { method: 'POST', body: '{}' }),
  health: () => request<HealthInfo>('/health'),
  authStatus: () => request<{ pinEnabled: boolean }>('/auth/status'),
  verifyPin: (pin: string) =>
    request<{ ok: boolean }>('/auth/verify', { method: 'POST', body: JSON.stringify({ pin }) }),
  setPin: (pin: string) =>
    request<{ ok: boolean; pinEnabled: boolean }>('/auth/pin', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),

  listRooms: () => request<{ rooms: Room[] }>('/rooms'),
  createRoom: (payload: {
    name: string;
    description?: string;
    workspacePath?: string;
    antiRole?: string;
    codexRole?: string;
    maxTurns?: number;
  }) => request<{ room: Room }>('/rooms', { method: 'POST', body: JSON.stringify(payload) }),
  updateRoom: (roomId: string, payload: Partial<Room>) =>
    request<{ room: Room }>(`/rooms/${roomId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteRoom: (roomId: string) =>
    request<{ ok: boolean }>(`/rooms/${roomId}`, { method: 'DELETE' }),

  listMessages: (roomId: string) => request<{ messages: Message[] }>(`/rooms/${roomId}/messages`),
  sendMessage: (roomId: string, content: string, replyToId?: string | null) =>
    request<{ message: Message }>(`/rooms/${roomId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ sender: 'boss', content, replyToId: replyToId ?? null }),
    }),
  toggleReaction: (messageId: string, kind: ReactionKind) =>
    request<{ reactions: Reaction[] }>(`/messages/${messageId}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ actor: 'boss', kind }),
    }),

  listPlans: (roomId: string) => request<{ plans: Plan[] }>(`/rooms/${roomId}/plans`),
  createPlan: (
    roomId: string,
    payload: {
      title: string;
      summary: string;
      bodyMarkdown: string;
      antiTasks: string;
      codexTasks: string;
    }
  ) =>
    request<{ plan: Plan; message: Message }>(`/rooms/${roomId}/plans`, {
      method: 'POST',
      body: JSON.stringify({ proposer: 'boss', ...payload }),
    }),
  votePlan: (planId: string, decision: VoteDecision, comment = '') =>
    request<{ plan: Plan }>(`/plans/${planId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ voter: 'boss', decision, comment }),
    }),
  finalizePlan: (planId: string, status: 'approved' | 'rejected') =>
    request<{ plan: Plan }>(`/plans/${planId}/finalize`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),
  dispatchPlan: (planId: string, order: 'codex-first' | 'anti-first') =>
    request<{ ok: boolean }>(`/plans/${planId}/dispatch`, {
      method: 'POST',
      body: JSON.stringify({ order }),
    }),

  stopDebate: (roomId: string) =>
    request<{ ok: boolean }>(`/rooms/${roomId}/debate/stop`, { method: 'POST' }),

};

export function createWsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const pin = getSavedPin();
  const qs = pin ? `?pin=${encodeURIComponent(pin)}` : '';
  return `${protocol}//${window.location.host}/ws${qs}`;
}

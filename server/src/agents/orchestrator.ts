import {
  castVote,
  createMessage,
  createPlan,
  getPlan,
  getRoom,
  listMessages,
  listPlans,
  updateMessage,
  updateRoom,
} from '../db.js';
import type { AgentId, DebateState, Message, Plan } from '../types.js';
import { broadcast } from '../ws.js';
import { runAgy } from './agyAdapter.js';
import { runCodex } from './codexAdapter.js';
import { buildExecutionPrompt, buildPlanningPrompt, parseAgentBlocks } from './prompts.js';

interface ActiveRoomRun {
  abortController: AbortController;
  pending?: { agent: AgentId; messages: Message[] }[];
  activeAgent: AgentId | null;
  stopRequested: boolean;
}

const activeRuns = new Map<string, ActiveRoomRun>();

export function getActiveAgent(roomId: string): AgentId | null {
  return activeRuns.get(roomId)?.activeAgent ?? null;
}

function emitDebateState(roomId: string): void {
  const room = getRoom(roomId);
  if (!room) return;
  const state: DebateState = {
    roomId,
    status: room.debateStatus,
    currentTurn: room.currentTurn,
    maxTurns: room.maxTurns,
    activeAgent: getActiveAgent(roomId),
  };
  broadcast({ type: 'debate:state', roomId, state });
}

function postSystemMessage(roomId: string, content: string): Message {
  const msg = createMessage({ roomId, sender: 'system', content, status: 'done' });
  broadcast({ type: 'message:new', roomId, message: msg });
  return msg;
}

async function runSingleTurn(
  roomId: string,
  agent: AgentId,
  run: ActiveRoomRun,
  messages: Message[]
): Promise<{ message: Message; createdPlan: Plan | null }> {
  const room = getRoom(roomId);
  if (!room) throw new Error('Không tìm thấy phòng');

  run.activeAgent = agent;
  emitDebateState(roomId);
  broadcast({
    type: 'agent:typing',
    roomId,
    agent,
    isTyping: true,
    statusText: agent === 'anti' ? 'Anti đang soạn phản hồi' : 'Codex đang soạn phản hồi',
  });

  const placeholder = createMessage({
    roomId,
    sender: agent,
    content: '',
    status: 'streaming',
  });
  broadcast({ type: 'message:new', roomId, message: placeholder });

  try {
    const plans = listPlans(roomId);
    const prompt = buildPlanningPrompt({ agent, room, messages, plans });

    const onDelta = (partial: string) => {
      const display = partial.replace(/```plan-(proposal|vote)[\s\S]*$/i, '').trim();
      broadcast({ type: 'message:delta', roomId, messageId: placeholder.id, content: display });
    };
    const onStatus = (statusText: string) => {
      broadcast({ type: 'agent:typing', roomId, agent, isTyping: true, statusText });
    };

    const result =
      agent === 'anti'
        ? await runAgy({
            prompt,
            workspacePath: room.workspacePath || undefined,
            sessionId: room.antiSessionId,
            mode: 'plan',
            signal: run.abortController.signal,
            onDelta,
            onStatus,
          })
        : await runCodex({
            prompt,
            workspacePath: room.workspacePath || undefined,
            sessionId: room.codexThreadId,
            mode: 'plan',
            signal: run.abortController.signal,
            onDelta,
            onStatus,
          });

    if (agent === 'anti' && result.sessionId) {
      updateRoom(roomId, { antiSessionId: result.sessionId });
    } else if (agent === 'codex' && result.sessionId) {
      updateRoom(roomId, { codexThreadId: result.sessionId });
    }

    const parsed = parseAgentBlocks(result.text);

    let createdPlan: Plan | null = null;
    for (const prop of parsed.proposals) {
      const plan = createPlan({
        roomId,
        title: prop.title,
        summary: prop.summary,
        bodyMarkdown: prop.body,
        antiTasks: prop.antiTasks,
        codexTasks: prop.codexTasks,
        proposer: agent,
      });
      createdPlan = plan;
      broadcast({ type: 'plan:created', roomId, plan });
    }

    for (const vote of parsed.votes) {
      const targetPlan = getPlan(vote.planId) ?? createdPlan ?? listPlans(roomId)[0];
      if (targetPlan) {
        const updatedPlan = castVote({
          planId: targetPlan.id,
          voter: agent,
          decision: vote.decision,
          comment: vote.comment,
        });
        if (updatedPlan) {
          broadcast({ type: 'vote:updated', roomId, planId: updatedPlan.id, plan: updatedPlan });
        }
      }
    }

    const finalContent =
      parsed.cleanText || (createdPlan ? `Đã đề xuất kế hoạch v${createdPlan.version}: ${createdPlan.title}` : result.text);

    const finalized = updateMessage(placeholder.id, {
      content: finalContent,
      planId: createdPlan?.id ?? null,
      status: 'done',
    })!;
    broadcast({ type: 'message:done', roomId, message: finalized });

    return { message: finalized, createdPlan };
  } catch (err) {
    const errText = err instanceof Error ? err.message : 'Lỗi không xác định khi gọi CLI';
    const errored = updateMessage(placeholder.id, {
      content: errText,
      status: 'error',
    })!;
    broadcast({ type: 'message:done', roomId, message: errored });
    throw err;
  } finally {
    run.activeAgent = null;
    broadcast({ type: 'agent:typing', roomId, agent, isTyping: false });
    emitDebateState(roomId);
  }
}

export function stopDebate(roomId: string): void {
  const run = activeRuns.get(roomId);
  if (run) {
    run.stopRequested = true;
    run.abortController.abort();
  }
  updateRoom(roomId, { debateStatus: 'idle', currentTurn: 0 });
  emitDebateState(roomId);
}

export function taggedAgents(content: string): AgentId[] {
  const lower = content.toLowerCase();
  if (/(?:^|[\s,;:(])@all(?![\p{L}\p{N}_-])/u.test(lower)) {
    return ['anti', 'codex'];
  }
  const tags = lower.matchAll(/(?:^|[\s,;:(])@(anti|codex)(?![\p{L}\p{N}_-])/gu);
  return [...new Set(Array.from(tags, tag => tag[1] as AgentId))];
}

export function handleBossMentions(roomId: string, content: string): void {
  const room = getRoom(roomId);
  const agents =
    room?.roomType === 'dm' && room.dmAgent ? [room.dmAgent] : taggedAgents(content);
  if (!agents.length) return;
  const messages = listMessages(roomId, 20).filter(m => m.status !== 'streaming');
  const turns = agents.map(agent => ({ agent, messages }));
  const current = activeRuns.get(roomId);
  if (current) {
    if (current.pending && !current.stopRequested) current.pending.push(...turns);
    else postSystemMessage(roomId, 'Phòng đang bận. Hãy tag lại khi hoàn tất.');
    return;
  }
  const run: ActiveRoomRun = {
    abortController: new AbortController(), activeAgent: null, stopRequested: false, pending: turns,
  };
  activeRuns.set(roomId, run);
  void (async () => {
    try {
      while (turns.length && !run.stopRequested) {
        const turn = turns.shift()!;
        await runSingleTurn(roomId, turn.agent, run, turn.messages).catch(() => {
          // The failed turn already has an error message.
        });
      }
    } finally {
      activeRuns.delete(roomId);
      emitDebateState(roomId);
    }
  })();
}

export function dispatchPlanExecution(
  roomId: string,
  planId: string,
  order: 'codex-first' | 'anti-first'
): { ok: boolean; error?: string } {
  if (activeRuns.has(roomId)) {
    return { ok: false, error: 'Phòng đang có lượt chạy, hãy tạm dừng hoặc chờ hoàn tất' };
  }
  const room = getRoom(roomId);
  if (!room) return { ok: false, error: 'Không tìm thấy phòng' };
  if (!room.workspacePath.trim()) {
    return { ok: false, error: 'Phòng chưa gắn thư mục dự án (workspacePath)' };
  }
  const plan = getPlan(planId);
  if (!plan || plan.roomId !== roomId) return { ok: false, error: 'Không tìm thấy kế hoạch' };
  if (plan.status !== 'approved') {
    return { ok: false, error: 'Chỉ giao việc được khi Đại ca đã chốt kế hoạch' };
  }

  const run: ActiveRoomRun = {
    abortController: new AbortController(),
    activeAgent: null,
    stopRequested: false,
  };
  activeRuns.set(roomId, run);

  const sequence: AgentId[] = order === 'codex-first' ? ['codex', 'anti'] : ['anti', 'codex'];
  postSystemMessage(
    roomId,
    `Bắt đầu giao việc cho kế hoạch v${plan.version} theo thứ tự ${sequence[0] === 'codex' ? 'Codex -> Anti' : 'Anti -> Codex'}.`
  );

  void (async () => {
    let partnerSummary = '';
    try {
      for (const agent of sequence) {
        if (run.stopRequested) break;
        run.activeAgent = agent;
        emitDebateState(roomId);
        broadcast({
          type: 'agent:typing',
          roomId,
          agent,
          isTyping: true,
          statusText: `${agent === 'anti' ? 'Anti' : 'Codex'} đang thực thi nhiệm vụ`,
        });

        const placeholder = createMessage({
          roomId,
          sender: agent,
          content: '',
          planId: plan.id,
          status: 'streaming',
        });
        broadcast({ type: 'message:new', roomId, message: placeholder });

        try {
          const prompt = buildExecutionPrompt({ agent, room, plan, partnerSummary });
          const onDelta = (partial: string) => {
            broadcast({ type: 'message:delta', roomId, messageId: placeholder.id, content: partial });
          };
          const result =
            agent === 'anti'
              ? await runAgy({
                  prompt,
                  workspacePath: room.workspacePath,
                  sessionId: room.antiSessionId,
                  mode: 'execute',
                  signal: run.abortController.signal,
                  onDelta,
                })
              : await runCodex({
                  prompt,
                  workspacePath: room.workspacePath,
                  sessionId: room.codexThreadId,
                  mode: 'execute',
                  signal: run.abortController.signal,
                  onDelta,
                });

          partnerSummary = result.text;
          const doneMsg = updateMessage(placeholder.id, { content: result.text, status: 'done' })!;
          broadcast({ type: 'message:done', roomId, message: doneMsg });
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : 'Lỗi thực thi';
          const failed = updateMessage(placeholder.id, { content: errMsg, status: 'error' })!;
          broadcast({ type: 'message:done', roomId, message: failed });
          break;
        } finally {
          run.activeAgent = null;
          broadcast({ type: 'agent:typing', roomId, agent, isTyping: false });
          emitDebateState(roomId);
        }
      }
      if (!run.stopRequested) {
        postSystemMessage(roomId, `Đã kết thúc lượt giao việc cho kế hoạch v${plan.version}.`);
      }
    } finally {
      activeRuns.delete(roomId);
      emitDebateState(roomId);
    }
  })();

  return { ok: true };
}

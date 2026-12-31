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
  mode: 'single' | 'debate' | 'execute';
  activeAgent: AgentId | null;
  stopRequested: boolean;
  pauseRequested: boolean;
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

function hasBothAgentsApproved(plan: Plan | null): boolean {
  if (!plan || plan.finalDecidedBy !== null) return false;
  const anti = plan.votes.find((v) => v.voter === 'anti');
  const codex = plan.votes.find((v) => v.voter === 'codex');
  return anti?.decision === 'approve' && codex?.decision === 'approve';
}

async function runSingleTurn(
  roomId: string,
  agent: AgentId,
  run: ActiveRoomRun,
  turnInfo?: string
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
    const messages = listMessages(roomId, 20).filter((m) => m.id !== placeholder.id);
    const plans = listPlans(roomId);
    const prompt = buildPlanningPrompt({ agent, room, messages, plans, turnInfo });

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

export function triggerSingleAgent(roomId: string, agent: AgentId): boolean {
  if (activeRuns.has(roomId)) return false;
  const room = getRoom(roomId);
  if (!room) return false;

  const run: ActiveRoomRun = {
    abortController: new AbortController(),
    mode: 'single',
    activeAgent: agent,
    stopRequested: false,
    pauseRequested: false,
  };
  activeRuns.set(roomId, run);

  void runSingleTurn(roomId, agent, run)
    .catch(() => {
      // Error already persisted as message in chat.
    })
    .finally(() => {
      activeRuns.delete(roomId);
      emitDebateState(roomId);
    });

  return true;
}

export function startDebate(
  roomId: string,
  options?: { maxTurns?: number; starter?: AgentId }
): boolean {
  const existing = activeRuns.get(roomId);
  if (existing) return false;

  const room = getRoom(roomId);
  if (!room) return false;

  const maxTurns = options?.maxTurns
    ? Math.min(Math.max(Number(options.maxTurns), 2), 16)
    : room.maxTurns;
  const startTurn = room.debateStatus === 'paused' ? room.currentTurn : 0;

  updateRoom(roomId, { debateStatus: 'running', maxTurns, currentTurn: startTurn });
  const run: ActiveRoomRun = {
    abortController: new AbortController(),
    mode: 'debate',
    activeAgent: null,
    stopRequested: false,
    pauseRequested: false,
  };
  activeRuns.set(roomId, run);
  emitDebateState(roomId);

  const starter: AgentId = options?.starter ?? 'anti';

  void (async () => {
    let turn = startTurn;
    let currentAgent: AgentId =
      turn % 2 === 0 ? starter : starter === 'anti' ? 'codex' : 'anti';

    try {
      while (turn < maxTurns && !run.stopRequested && !run.pauseRequested) {
        turn += 1;
        updateRoom(roomId, { currentTurn: turn });
        emitDebateState(roomId);

        await runSingleTurn(roomId, currentAgent, run, `${turn}/${maxTurns}`);

        const latestPlan = listPlans(roomId)[0] ?? null;
        if (hasBothAgentsApproved(latestPlan)) {
          postSystemMessage(
            roomId,
            `Anti và Codex đều đã đồng ý kế hoạch v${latestPlan!.version}. Chờ Đại ca xem xét và chốt cuối.`
          );
          break;
        }

        currentAgent = currentAgent === 'anti' ? 'codex' : 'anti';
      }

      if (run.pauseRequested) {
        updateRoom(roomId, { debateStatus: 'paused' });
      } else {
        updateRoom(roomId, { debateStatus: 'idle' });
        if (!run.stopRequested && turn >= maxTurns) {
          postSystemMessage(roomId, `Đã hoàn thành ${maxTurns} lượt thảo luận.`);
        }
      }
    } catch {
      updateRoom(roomId, { debateStatus: run.pauseRequested ? 'paused' : 'idle' });
    } finally {
      activeRuns.delete(roomId);
      emitDebateState(roomId);
    }
  })();

  return true;
}

export function pauseDebate(roomId: string): void {
  const run = activeRuns.get(roomId);
  if (run) {
    run.pauseRequested = true;
    run.abortController.abort();
  }
  updateRoom(roomId, { debateStatus: 'paused' });
  emitDebateState(roomId);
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

export function handleBossMentions(roomId: string, content: string): void {
  const lower = content.toLowerCase();
  const hasAnti = /@anti\b/.test(lower);
  const hasCodex = /@codex\b/.test(lower);
  const hasAll = /@all\b/.test(lower);

  if (!hasAnti && !hasCodex && !hasAll) return;

  // If debate or another turn is active, pause it so boss message steers cleanly.
  if (activeRuns.has(roomId)) {
    pauseDebate(roomId);
    return;
  }

  if (hasAll || (hasAnti && hasCodex)) {
    startDebate(roomId, { maxTurns: 2, starter: 'anti' });
  } else if (hasAnti) {
    triggerSingleAgent(roomId, 'anti');
  } else if (hasCodex) {
    triggerSingleAgent(roomId, 'codex');
  }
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
    mode: 'execute',
    activeAgent: null,
    stopRequested: false,
    pauseRequested: false,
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
        if (run.stopRequested || run.pauseRequested) break;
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
      if (!run.stopRequested && !run.pauseRequested) {
        postSystemMessage(roomId, `Đã kết thúc lượt giao việc cho kế hoạch v${plan.version}.`);
      }
    } finally {
      activeRuns.delete(roomId);
      emitDebateState(roomId);
    }
  })();

  return { ok: true };
}

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  ArrowLeft,
  ClipboardPlus,
  Folder,
  PanelRight,
  Pause,
  Play,
  Send,
  Square,
  X,
} from 'lucide-react';
import type {
  AgentId,
  Message,
  Plan,
  ReactionKind,
  Room,
  VoteDecision,
} from '../types';
import { MessageBubble } from './MessageBubble';
import { NewPlanModal } from './NewPlanModal';

interface ChatWindowProps {
  room: Room;
  messages: Message[];
  plans: Plan[];
  typing: Partial<Record<AgentId, { isTyping: boolean; statusText?: string }>>;
  onBackMobile: () => void;
  onToggleRightPanel: () => void;
  onSendMessage: (content: string, replyToId?: string | null) => Promise<void>;
  onReact: (messageId: string, kind: ReactionKind) => Promise<void>;
  onCreatePlan: (payload: {
    title: string;
    summary: string;
    antiTasks: string;
    codexTasks: string;
    bodyMarkdown: string;
  }) => Promise<void>;
  onVote: (planId: string, decision: VoteDecision, comment: string) => Promise<void>;
  onFinalize: (planId: string, status: 'approved' | 'rejected') => Promise<void>;
  onDispatch: (planId: string, order: 'codex-first' | 'anti-first') => Promise<void>;
  onOpenPlanDetail: (plan: Plan) => void;
  onStartDebate: (maxTurns: number) => Promise<void>;
  onPauseDebate: () => Promise<void>;
  onStopDebate: () => Promise<void>;
  onTriggerAgent: (agent: AgentId) => Promise<void>;
}

const MENTIONS = [
  { tag: '@Anti', desc: 'Gọi Anti trả lời' },
  { tag: '@Codex', desc: 'Gọi Codex trả lời' },
  { tag: '@All', desc: 'Hai bên lần lượt trao đổi' },
];

export function ChatWindow({
  room,
  messages,
  plans,
  typing,
  onBackMobile,
  onToggleRightPanel,
  onSendMessage,
  onReact,
  onCreatePlan,
  onVote,
  onFinalize,
  onDispatch,
  onOpenPlanDetail,
  onStartDebate,
  onPauseDebate,
  onStopDebate,
  onTriggerAgent,
}: ChatWindowProps) {
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [showMention, setShowMention] = useState(false);
  const [sending, setSending] = useState(false);
  const [maxTurns, setMaxTurns] = useState(room.maxTurns || 6);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMaxTurns(room.maxTurns || 6);
  }, [room.id, room.maxTurns]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typing.anti?.isTyping, typing.codex?.isTyping]);

  const handleInputChange = (val: string) => {
    setText(val);
    const lastWord = val.split(/\s+/).pop() || '';
    setShowMention(lastWord.startsWith('@'));
  };

  const insertMention = (tag: string) => {
    const parts = text.split(/\s+/);
    parts.pop();
    setText([...parts, tag, ''].join(' '));
    setShowMention(false);
  };

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onSendMessage(trimmed, replyTo?.id ?? null);
      setText('');
      setReplyTo(null);
      setShowMention(false);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const isRunning = room.debateStatus === 'running';
  const activeAgent = typing.anti?.isTyping
    ? 'anti'
    : typing.codex?.isTyping
      ? 'codex'
      : room.activeAgent;

  const planMap = new Map(plans.map((p) => [p.id, p]));
  const msgMap = new Map(messages.map((m) => [m.id, m]));

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-[var(--bg)]">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 md:h-14 md:flex-nowrap md:px-4 md:py-0">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBackMobile}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] md:hidden"
          >
            <ArrowLeft size={18} strokeWidth={1.5} />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold text-[var(--text-primary)]">
              {room.name}
            </h1>
            <div className="flex items-center gap-3 text-[11.5px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: activeAgent === 'anti' ? 'var(--approve)' : 'var(--anti)',
                  }}
                />
                Anti
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: activeAgent === 'codex' ? 'var(--approve)' : 'var(--codex)',
                  }}
                />
                Codex
              </span>
              <span className="font-mono-num">
                {room.currentTurn}/{room.maxTurns}
              </span>
              {room.workspacePath && (
                <span className="hidden items-center gap-1 truncate sm:inline-flex">
                  <Folder size={11} strokeWidth={1.5} />
                  <span className="max-w-[160px] truncate">{room.workspacePath}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Debate controls */}
        <div className="flex items-center gap-1.5">
          <select
            value={maxTurns}
            onChange={(e) => setMaxTurns(Number(e.target.value))}
            title="Số lượt thảo luận"
            className="font-mono-num hidden h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] text-[var(--text-primary)] outline-none sm:block"
          >
            {[4, 6, 8, 10, 12].map((n) => (
              <option key={n} value={n}>
                {n} lượt
              </option>
            ))}
          </select>

          {!isRunning ? (
            <button
              type="button"
              onClick={() => void onStartDebate(maxTurns)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
            >
              <Play size={13} strokeWidth={1.75} />
              Thảo luận
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onPauseDebate()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[12.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              <Pause size={13} strokeWidth={1.5} />
              Tạm dừng
            </button>
          )}

          {(isRunning || room.debateStatus === 'paused') && (
            <button
              type="button"
              onClick={() => void onStopDebate()}
              title="Dừng hẳn"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--reject)] transition-colors hover:bg-[var(--reject-soft)]"
            >
              <Square size={13} strokeWidth={1.5} />
            </button>
          )}

          <button
            type="button"
            disabled={Boolean(activeAgent)}
            onClick={() => void onTriggerAgent('anti')}
            className="hidden h-8 items-center rounded-lg border border-[var(--border)] px-2.5 text-[12px] font-medium text-[var(--anti)] transition-colors hover:bg-[var(--surface-subtle)] disabled:opacity-45 sm:inline-flex"
          >
            Gọi Anti
          </button>
          <button
            type="button"
            disabled={Boolean(activeAgent)}
            onClick={() => void onTriggerAgent('codex')}
            className="hidden h-8 items-center rounded-lg border border-[var(--border)] px-2.5 text-[12px] font-medium text-[var(--codex)] transition-colors hover:bg-[var(--surface-subtle)] disabled:opacity-45 sm:inline-flex"
          >
            Gọi Codex
          </button>

          <button
            type="button"
            onClick={onToggleRightPanel}
            title="Bảng kế hoạch và kết nối"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            <PanelRight size={17} strokeWidth={1.5} />
          </button>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-4 md:px-6">
        <div className="mx-auto flex max-w-4xl flex-col gap-3">
          {messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              replyTarget={msg.replyToId ? msgMap.get(msg.replyToId) : undefined}
              linkedPlan={msg.planId ? planMap.get(msg.planId) : undefined}
              hasWorkspace={Boolean(room.workspacePath.trim())}
              onReply={(m) => setReplyTo(m)}
              onReact={onReact}
              onVote={onVote}
              onFinalize={onFinalize}
              onDispatch={onDispatch}
              onOpenPlanDetail={onOpenPlanDetail}
            />
          ))}

          {(typing.anti?.isTyping || typing.codex?.isTyping) && (
            <div className="flex items-center gap-2 px-10 text-[12px] text-[var(--text-muted)]">
              <span>
                {typing.anti?.isTyping
                  ? typing.anti.statusText || 'Anti đang trả lời'
                  : typing.codex?.statusText || 'Codex đang trả lời'}
              </span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-[var(--border)] bg-[var(--surface)] px-3 py-3 md:px-4">
        <div className="relative mx-auto max-w-4xl">
          {showMention && (
            <div className="absolute bottom-full left-0 mb-2 w-60 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-1.5">
              {MENTIONS.map((m) => (
                <button
                  key={m.tag}
                  type="button"
                  onClick={() => insertMention(m.tag)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors hover:bg-[var(--surface-subtle)]"
                >
                  <span className="font-mono-num font-medium text-[var(--accent)]">{m.tag}</span>
                  <span className="text-[var(--text-muted)]">{m.desc}</span>
                </button>
              ))}
            </div>
          )}

          {replyTo && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border-l-2 border-[var(--accent)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[12px]">
              <div className="min-w-0">
                <span className="font-medium text-[var(--text-primary)]">
                  Trả lời {replyTo.sender === 'anti' ? 'Anti' : replyTo.sender === 'codex' ? 'Codex' : 'Đại ca'}:
                </span>{' '}
                <span className="truncate text-[var(--text-secondary)]">{replyTo.content}</span>
              </div>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="shrink-0 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X size={14} strokeWidth={1.5} />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewPlan(true)}
              title="Đề xuất kế hoạch"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)]"
            >
              <ClipboardPlus size={18} strokeWidth={1.5} />
            </button>

            <textarea
              rows={1}
              value={text}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Nhắn tin, gõ @ để gọi Anti hoặc Codex"
              className="max-h-36 min-h-[40px] flex-1 resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-[14px] leading-snug text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
            />

            <button
              type="button"
              disabled={!text.trim() || sending}
              onClick={() => void handleSend()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-45"
            >
              <Send size={17} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>

      {showNewPlan && (
        <NewPlanModal onClose={() => setShowNewPlan(false)} onSubmit={onCreatePlan} />
      )}
    </section>
  );
}

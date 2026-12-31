import { api } from '../lib/api';
import { FolderPicker } from './FolderPicker';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  ArrowLeft,
  SlidersHorizontal,
  ClipboardPlus,
  Folder,
  PanelRight,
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
import { AgentProfile } from './AgentProfile';
import { AvatarBadge } from './FarmIcons';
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
  onStopDebate: () => Promise<void>;
}

const MENTIONS = [
  { tag: '@Anti', desc: 'Gọi Anti trả lời' },
  { tag: '@Codex', desc: 'Gọi Codex trả lời' },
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
  onStopDebate,
}: ChatWindowProps) {
  const [profile, setProfile] = useState<AgentId | null>(null);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [showMention, setShowMention] = useState(false);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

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

  const activeAgent = typing.anti?.isTyping
    ? 'anti'
    : typing.codex?.isTyping
      ? 'codex'
      : room.activeAgent;

  const planMap = new Map(plans.map((p) => [p.id, p]));
  const msgMap = new Map(messages.map((m) => [m.id, m]));

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-[var(--bg)]">
      {profile && <AgentProfile agent={profile} onClose={() => setProfile(null)} />}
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
              <button type="button" title="Chỉnh hồ sơ Anti" onClick={() => setProfile('anti')}
                className="inline-flex shrink-0 items-center gap-1.5 rounded font-medium hover:text-[var(--accent)]">
                <AvatarBadge sender="anti" size={18} />
                <span className={activeAgent === 'anti' ? 'font-semibold text-[var(--approve)]' : ''}>Anti</span>
                <SlidersHorizontal size={12} />
              </button>
              <button type="button" title="Chỉnh hồ sơ Codex" onClick={() => setProfile('codex')}
                className="inline-flex shrink-0 items-center gap-1.5 rounded font-medium hover:text-[var(--accent)]">
                <AvatarBadge sender="codex" size={18} />
                <span className={activeAgent === 'codex' ? 'font-semibold text-[var(--approve)]' : ''}>Codex</span>
                <SlidersHorizontal size={12} />
              </button>
              {room.workspacePath && (
                <span className="hidden items-center gap-1 truncate sm:inline-flex">
                  <Folder size={11} strokeWidth={1.5} />
                  <span className="max-w-[160px] truncate">{room.workspacePath}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <FolderPicker disabled={Boolean(activeAgent)} onPick={async workspacePath => {
            await api.updateRoom(room.id, { workspacePath });
          }} />
          {activeAgent && (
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
            onClick={onToggleRightPanel}
            title="Bảng kế hoạch và kết nối"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            <PanelRight size={17} strokeWidth={1.5} />
          </button>
        </div>
      </header>

      {/* Messages */}
      <div className="pasture-bg flex-1 overflow-y-auto px-3 py-4 md:px-6">
        <div className="mx-auto flex max-w-4xl flex-col gap-3">
          {messages.map((msg) => (
            <MessageBubble
              onProfile={setProfile}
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
              placeholder="Tag @Anti hoặc @Codex để nhận trả lời"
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

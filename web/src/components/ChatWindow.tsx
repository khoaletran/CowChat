import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  ClipboardPlus,
  Folder,
  HelpCircle,
  PanelRight,
  Send,
  Settings,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  AgentId,
  Message,
  Plan,
  ReactionKind,
  Room,
  VoteDecision,
} from '../types';
import { FarmBackdrop } from './FarmBackdrop';
import { AvatarBadge, PastureEmptyArt } from './FarmIcons';
import { FolderPicker } from './FolderPicker';
import { MessageBubble } from './MessageBubble';
import { Button } from './ui/Primitives';

interface ChatWindowProps {
  room: Room;
  messages: Message[];
  plans: Plan[];
  typing: Partial<Record<AgentId, { isTyping: boolean; statusText?: string }>>;
  onBackMobile: () => void;
  onToggleRightPanel: () => void;
  onOpenSettings: (tab?: 'agents' | 'remote' | 'mcp' | 'appearance', agent?: AgentId) => void;
  onOpenHelp: () => void;
  onOpenNewPlan: () => void;
  onSendMessage: (content: string, replyToId?: string | null) => Promise<void>;
  onReact: (messageId: string, kind: ReactionKind) => Promise<void>;
  onVote: (planId: string, decision: VoteDecision, comment: string) => Promise<void>;
  onFinalize: (planId: string, status: 'approved' | 'rejected') => Promise<void>;
  onDispatch: (planId: string, order: 'codex-first' | 'anti-first') => Promise<void>;
  onOpenPlanDetail: (plan: Plan) => void;
  onStopDebate: () => Promise<void>;
  onToast: (tone: 'success' | 'error' | 'info', message: string) => void;
}

const MENTIONS = [
  { tag: '@Anti', desc: 'Gọi Anti (UI/UX)', tone: 'var(--anti)' },
  { tag: '@Codex', desc: 'Gọi Codex (Logic/API)', tone: 'var(--codex)' },
  { tag: '@All', desc: 'Hai bên lần lượt bàn', tone: 'var(--accent)' },
];

const STARTER_PROMPTS = [
  { label: 'Lên kế hoạch cùng 2 trợ lý', text: '@All cùng lên kế hoạch cho tính năng mới: ' },
  { label: 'Nhờ Anti thiết kế giao diện', text: '@Anti đề xuất bố cục và giao diện cho ' },
  { label: 'Nhờ Codex rà soát logic', text: '@Codex phân tích kiến trúc, dữ liệu và test cho ' },
];

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ChatWindow({
  room,
  messages,
  plans,
  typing,
  onBackMobile,
  onToggleRightPanel,
  onOpenSettings,
  onOpenHelp,
  onOpenNewPlan,
  onSendMessage,
  onReact,
  onVote,
  onFinalize,
  onDispatch,
  onOpenPlanDetail,
  onStopDebate,
  onToast,
}: ChatWindowProps) {
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [showMention, setShowMention] = useState(false);
  const [sending, setSending] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeAgent: AgentId | null = typing.anti?.isTyping
    ? 'anti'
    : typing.codex?.isTyping
      ? 'codex'
      : room.activeAgent ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typing.anti?.isTyping, typing.codex?.isTyping]);

  useEffect(() => {
    if (!activeAgent) {
      setElapsedSec(0);
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeAgent]);

  const handleInputChange = (val: string) => {
    setText(val);
    const lastWord = val.split(/\s+/).pop() || '';
    setShowMention(lastWord.startsWith('@'));
  };

  const insertMentionFromPopup = (tag: string) => {
    const parts = text.split(/\s+/);
    parts.pop();
    setText([...parts, tag, ''].join(' '));
    setShowMention(false);
    textareaRef.current?.focus();
  };

  const appendQuickMention = (tag: string) => {
    const next = text.trim() ? `${text.trimEnd()} ${tag} ` : `${tag} `;
    setText(next);
    textareaRef.current?.focus();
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

  const planMap = new Map(plans.map((p) => [p.id, p]));
  const msgMap = new Map(messages.map((m) => [m.id, m]));
  const hasUserMessages = messages.some((m) => m.sender !== 'system');
  const hasWorkspace = Boolean(room.workspacePath.trim());
  const isDm = room.roomType === 'dm' && Boolean(room.dmAgent);
  const dmName = room.dmAgent === 'anti' ? 'Anti' : room.dmAgent === 'codex' ? 'Codex' : room.name;

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-[var(--bg)]">
      {/* Header */}
      <header className="milk-glass z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2.5 md:h-14 md:flex-nowrap md:px-4 md:py-0">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBackMobile}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] md:hidden"
            aria-label="Quay lại"
          >
            <ArrowLeft size={18} strokeWidth={1.6} />
          </button>
          <div className="flex min-w-0 items-center gap-2.5">
            {isDm && room.dmAgent && (
              <AvatarBadge sender={room.dmAgent} size={34} />
            )}
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-bold text-[var(--text-primary)]">
                {room.name}
              </h1>
              {isDm && room.dmAgent ? (
                <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--approve)]" />
                    {activeAgent === room.dmAgent ? 'Đang trả lời...' : 'Đang hoạt động'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenSettings('agents', room.dmAgent!)}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[var(--accent)]"
                  >
                    <SlidersHorizontal size={11} strokeWidth={1.6} />
                    Model
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 text-[12px] text-[var(--text-muted)]">
                  <button
                    type="button"
                    title="Cài đặt Anti"
                    onClick={() => onOpenSettings('agents', 'anti')}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md font-semibold transition-colors hover:text-[var(--anti)]"
                  >
                    <AvatarBadge sender="anti" size={18} />
                    <span className={activeAgent === 'anti' ? 'text-[var(--approve)]' : ''}>Anti</span>
                    <SlidersHorizontal size={11} strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    title="Cài đặt Codex"
                    onClick={() => onOpenSettings('agents', 'codex')}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md font-semibold transition-colors hover:text-[var(--codex)]"
                  >
                    <AvatarBadge sender="codex" size={18} />
                    <span className={activeAgent === 'codex' ? 'text-[var(--approve)]' : ''}>Codex</span>
                    <SlidersHorizontal size={11} strokeWidth={1.6} />
                  </button>
                  {hasWorkspace && (
                    <span className="hidden items-center gap-1 truncate sm:inline-flex">
                      <Folder size={12} strokeWidth={1.6} />
                      <span className="font-mono-num max-w-[160px] truncate text-[11px]">
                        {room.workspacePath}
                      </span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <FolderPicker
            size="sm"
            disabled={Boolean(activeAgent)}
            onError={(msg) => onToast('error', msg)}
            onPick={async (workspacePath) => {
              await api.updateRoom(room.id, { workspacePath });
              onToast('success', 'Đã gắn thư mục dự án');
            }}
          />
          {activeAgent && (
            <Button variant="danger" size="sm" onClick={() => void onStopDebate()} title="Dừng ngay">
              <Square size={12} strokeWidth={1.75} />
              Dừng
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={onOpenHelp}
            title="Hướng dẫn nhanh"
            className="hidden w-8 px-0 sm:inline-flex"
          >
            <HelpCircle size={17} strokeWidth={1.6} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleRightPanel}
            title="Bảng kế hoạch và cấu hình phòng"
            className="w-8 px-0"
          >
            <PanelRight size={17} strokeWidth={1.6} />
          </Button>
        </div>
      </header>

      {/* Messages */}
      <div className="relative flex-1 overflow-hidden">
        <FarmBackdrop />
        <div className="relative z-10 h-full overflow-x-hidden overflow-y-auto px-3 py-4 md:px-6">
        <div className="chat-stream mx-auto flex w-full max-w-4xl flex-col gap-3">
          {!hasUserMessages && (
            <div className="mx-auto my-2 w-full max-w-xl rounded-3xl border border-[var(--border)] bg-[var(--surface)]/92 p-6 shadow-[var(--shadow-card)] backdrop-blur-md">
              <div className="flex flex-col items-center text-center">
                <PastureEmptyArt className="mb-2" />
                <h2 className="text-[16px] font-bold text-[var(--text-primary)]">
                  {isDm ? `Nhắn riêng với ${dmName}` : `Bắt đầu trong phòng ${room.name}`}
                </h2>
                <p className="mt-1 max-w-md text-[13px] text-[var(--text-secondary)]">
                  {isDm
                    ? `Mọi tin nhắn gửi tại đây đều được ${dmName} trả lời trực tiếp, không cần @tag.`
                    : 'Tag @Anti hoặc @Codex để trao đổi kế hoạch. Khi chưa có tag, tin nhắn chỉ lưu làm ghi chú.'}
                </p>
              </div>

              {/* 3-step onboarding checklist */}
              <div className="mt-4 flex flex-col gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                    {hasWorkspace ? (
                      <CheckCircle2 size={15} className="text-[var(--approve)]" />
                    ) : (
                      <Circle size={15} className="text-[var(--text-muted)]" />
                    )}
                    1. Gắn thư mục dự án
                  </span>
                  <span className="text-[11.5px] text-[var(--text-muted)]">
                    {hasWorkspace ? 'Đã gắn' : 'Nên làm'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                    <Circle size={15} className="text-[var(--text-muted)]" />
                    2. Kiểm tra model & đăng nhập CLI
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenSettings('agents', 'anti')}
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--accent)] hover:underline"
                  >
                    <Settings size={12} strokeWidth={1.75} />
                    Mở cài đặt
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                    <Circle size={15} className="text-[var(--text-muted)]" />
                    3. Gửi yêu cầu đầu tiên bên dưới
                  </span>
                  <button
                    type="button"
                    onClick={onOpenNewPlan}
                    className="text-[11.5px] font-semibold text-[var(--accent)] hover:underline"
                  >
                    Hoặc tạo kế hoạch
                  </button>
                </div>
              </div>

              {/* Starter chips */}
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {STARTER_PROMPTS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      setText(chip.text);
                      textareaRef.current?.focus();
                    }}
                    className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <MessageBubble
              onProfile={(agent) => onOpenSettings('agents', agent)}
              key={msg.id}
              message={msg}
              replyTarget={msg.replyToId ? msgMap.get(msg.replyToId) : undefined}
              linkedPlan={msg.planId ? planMap.get(msg.planId) : undefined}
              hasWorkspace={hasWorkspace}
              onReply={(m) => setReplyTo(m)}
              onReact={onReact}
              onVote={onVote}
              onFinalize={onFinalize}
              onDispatch={onDispatch}
              onOpenPlanDetail={onOpenPlanDetail}
            />
          ))}

          {/* Live Agent Activity Card */}
          {activeAgent && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[var(--shadow-sm)] sm:max-w-md">
              <div className="flex min-w-0 items-center gap-2.5">
                <AvatarBadge sender={activeAgent} size={28} />
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-bold text-[var(--text-primary)]">
                    {activeAgent === 'anti'
                      ? typing.anti?.statusText || 'Anti đang suy nghĩ'
                      : typing.codex?.statusText || 'Codex đang suy nghĩ'}
                  </div>
                  <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                    Đã chạy {formatElapsed(elapsedSec)}
                  </div>
                </div>
              </div>
              <Button variant="danger" size="sm" onClick={() => void onStopDebate()}>
                <Square size={11} strokeWidth={1.75} />
                Dừng
              </Button>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
        </div>
      </div>

      {/* Composer */}
      <div className="milk-glass z-20 border-t border-[var(--border)] px-3 py-2.5 md:px-4 md:py-3">
        <div className="relative mx-auto max-w-4xl">
          {showMention && (
            <div className="absolute bottom-full left-0 mb-2 w-64 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-md)]">
              {MENTIONS.map((m) => (
                <button
                  key={m.tag}
                  type="button"
                  onClick={() => insertMentionFromPopup(m.tag)}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[12.5px] transition-colors hover:bg-[var(--surface-subtle)]"
                >
                  <span className="font-mono-num font-semibold" style={{ color: m.tone }}>
                    {m.tag}
                  </span>
                  <span className="text-[var(--text-muted)]">{m.desc}</span>
                </button>
              ))}
            </div>
          )}

          {replyTo && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border-l-2 border-[var(--accent)] bg-[var(--surface-subtle)] px-3 py-1.5 text-[12px]">
              <div className="min-w-0">
                <span className="font-semibold text-[var(--text-primary)]">
                  Trả lời {replyTo.sender === 'anti' ? 'Anti' : replyTo.sender === 'codex' ? 'Codex' : 'Đại ca'}:
                </span>{' '}
                <span className="truncate text-[var(--text-secondary)]">{replyTo.content}</span>
              </div>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="shrink-0 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X size={14} strokeWidth={1.6} />
              </button>
            </div>
          )}

          {/* One-tap mention bar (only in group rooms) */}
          {!isDm && (
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {MENTIONS.map((m) => (
                  <button
                    key={m.tag}
                    type="button"
                    onClick={() => appendQuickMention(m.tag)}
                    className="font-mono-num rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11.5px] font-semibold shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--accent)]"
                    style={{ color: m.tone }}
                  >
                    {m.tag}
                  </button>
                ))}
              </div>
              <span className="hidden text-[11px] text-[var(--text-muted)] sm:inline">
                Enter để gửi · Shift+Enter xuống dòng
              </span>
            </div>
          )}

          <div className="flex items-end gap-2">
            <Button
              variant="secondary"
              size="lg"
              onClick={onOpenNewPlan}
              title="Đề xuất thẻ kế hoạch"
              className="w-10 px-0"
            >
              <ClipboardPlus size={18} strokeWidth={1.6} />
            </Button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isDm
                  ? `Nhắn riêng cho ${dmName}...`
                  : 'Nhắn tin, chọn @Anti hoặc @Codex để gọi trợ lý'
              }
              className="max-h-36 min-h-[42px] flex-1 resize-none rounded-3xl border-[1.5px] border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-[14px] leading-snug text-[var(--text-primary)] shadow-[var(--shadow-sm)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
            />

            <Button
              variant="primary"
              size="lg"
              disabled={!text.trim() || sending}
              onClick={() => void handleSend()}
              aria-label="Gửi tin nhắn"
              className="w-10 px-0"
            >
              <Send size={17} strokeWidth={1.75} />
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

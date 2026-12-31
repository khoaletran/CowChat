import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, CornerUpLeft, Eye, Flame, RotateCcw, Settings, ThumbsUp } from 'lucide-react';
import type { Message, Plan, ReactionKind, VoteDecision } from '../types';
import { AvatarBadge } from './FarmIcons';
import { PlanCard } from './PlanCard';

interface MessageBubbleProps {
  onProfile: (agent: 'anti' | 'codex') => void;
  message: Message;
  replyTarget?: Message;
  linkedPlan?: Plan;
  hasWorkspace: boolean;
  onReply: (message: Message) => void;
  onReact: (messageId: string, kind: ReactionKind) => Promise<void>;
  onVote: (planId: string, decision: VoteDecision, comment: string) => Promise<void>;
  onFinalize: (planId: string, status: 'approved' | 'rejected') => Promise<void>;
  onDispatch: (planId: string, order: 'codex-first' | 'anti-first') => Promise<void>;
  onOpenPlanDetail: (plan: Plan) => void;
}

const REACTION_ITEMS: Array<{ kind: ReactionKind; label: string; Icon: typeof ThumbsUp }> = [
  { kind: 'thumbs_up', label: 'Thích', Icon: ThumbsUp },
  { kind: 'check', label: 'Đã xem', Icon: Check },
  { kind: 'flame', label: 'Hay', Icon: Flame },
  { kind: 'eye', label: 'Theo dõi', Icon: Eye },
];

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function senderLabel(sender: Message['sender']): string {
  if (sender === 'anti') return 'Anti';
  if (sender === 'codex') return 'Codex';
  if (sender === 'boss') return 'Đại ca';
  return 'Hệ thống';
}

export function MessageBubble({
  onProfile,
  message,
  replyTarget,
  linkedPlan,
  hasWorkspace,
  onReply,
  onReact,
  onVote,
  onFinalize,
  onDispatch,
  onOpenPlanDetail,
}: MessageBubbleProps) {
  if (message.sender === 'system') {
    return (
      <div className="my-2 flex flex-col items-center">
        <div className="max-w-lg rounded-xl border border-[var(--border)] bg-[var(--straw)]/90 px-3.5 py-1.5 text-center text-[12px] font-medium text-[var(--text-secondary)] shadow-[var(--shadow-sm)]">
          {message.content === 'Phòng đã sẵn sàng. Nhắn đề bài và chọn @Anti, @Codex hoặc bấm Thảo luận để hai bên trao đổi và lập thẻ kế hoạch.'
            ? 'Phòng đã sẵn sàng. Tag @Anti hoặc @Codex để gọi trợ lý. Tin nhắn không có tag sẽ không gọi ai.'
            : message.content}
        </div>
      </div>
    );
  }

  const isBoss = message.sender === 'boss';
  const isAnti = message.sender === 'anti';

  const groupedReactions = REACTION_ITEMS.map((item) => ({
    ...item,
    count: message.reactions.filter((r) => r.kind === item.kind).length,
    mine: message.reactions.some((r) => r.kind === item.kind && r.actor === 'boss'),
  })).filter((r) => r.count > 0);

  const bubbleClass = isBoss
    ? 'rounded-2xl rounded-tr-sm bubble-boss'
    : message.status === 'error'
      ? 'rounded-2xl rounded-tl-sm border border-[var(--reject)] bg-[var(--reject-soft)] text-[var(--reject)]'
      : isAnti
        ? 'rounded-2xl rounded-tl-sm bubble-anti'
        : 'rounded-2xl rounded-tl-sm bubble-codex';

  return (
    <div className={`group flex min-w-0 gap-2.5 ${isBoss ? 'justify-end' : 'justify-start'}`}>
      {!isBoss && (
        <button
          type="button"
          title={isAnti ? 'Cài đặt Anti' : 'Cài đặt Codex'}
          onClick={() => onProfile(isAnti ? 'anti' : 'codex')}
          className="mt-1 shrink-0 transition-transform active:scale-95"
        >
          <AvatarBadge sender={isAnti ? 'anti' : 'codex'} size={36} />
        </button>
      )}

      <div
        className={`flex min-w-0 max-w-[82%] flex-col md:max-w-[72%] ${
          isBoss ? 'items-end' : 'items-start'
        }`}
      >
        <div className={`mb-1 flex items-center gap-2 ${isBoss ? 'flex-row-reverse' : ''}`}>
          <span
            className="text-[12px] font-bold"
            style={{
              color: isBoss
                ? 'var(--text-primary)'
                : isAnti
                  ? 'var(--anti)'
                  : 'var(--codex)',
            }}
          >
            {senderLabel(message.sender)}
          </span>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            {formatTime(message.createdAt)}
          </span>
        </div>

        <div
          className="relative flex w-full min-w-0 flex-col"
          style={{ alignItems: isBoss ? 'flex-end' : 'flex-start' }}
        >
          <div
            className={`msg-bubble relative max-w-full overflow-hidden px-3.5 py-2.5 text-[14px] leading-relaxed shadow-[var(--shadow-sm)] ${bubbleClass}`}
          >
            {/* Subtle signature corner motif */}
            {!isBoss && message.status !== 'error' && isAnti && (
              <svg
                className="pointer-events-none absolute -right-1 -top-1 opacity-15"
                width="44"
                height="32"
                viewBox="0 0 44 32"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="32" cy="8" r="10" fill="var(--anti)" />
                <circle cx="16" cy="4" r="5" fill="var(--anti)" />
              </svg>
            )}
            {!isBoss && message.status !== 'error' && !isAnti && (
              <svg
                className="pointer-events-none absolute -right-1 -top-1 opacity-20"
                width="46"
                height="32"
                viewBox="0 0 46 32"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="36" cy="10" r="8" fill="var(--codex)" />
                <circle cx="24" cy="6" r="7" fill="var(--codex)" />
                <circle cx="16" cy="12" r="5" fill="var(--codex)" />
              </svg>
            )}

            {replyTarget && (
              <div
                className={`mb-2 rounded-lg border-l-2 px-2.5 py-1 text-[12px] ${
                  isBoss
                    ? 'border-white/60 bg-white/15 text-white/90'
                    : 'border-[var(--accent)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <div className="font-semibold">{senderLabel(replyTarget.sender)}</div>
                <div className="line-clamp-1">{replyTarget.content}</div>
              </div>
            )}

            <div className={`md-content relative z-10 ${isBoss ? 'md-content-inverse' : ''}`}>
              {message.content ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
              ) : (
                <span className="text-[13px] opacity-70">Đang xử lý...</span>
              )}
            </div>

            {message.status === 'error' && !isBoss && (
              <div className="relative z-10 mt-2.5 flex flex-wrap gap-2 border-t border-[var(--reject)]/20 pt-2">
                <button
                  type="button"
                  onClick={() => onProfile(isAnti ? 'anti' : 'codex')}
                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-[var(--surface)] px-2.5 text-[11.5px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  <Settings size={12} strokeWidth={1.75} />
                  Mở cài đặt
                </button>
                <button
                  type="button"
                  onClick={() => onReply(message)}
                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-[var(--surface)] px-2.5 text-[11.5px] font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  <RotateCcw size={12} strokeWidth={1.75} />
                  Thử lại
                </button>
              </div>
            )}
          </div>

          {/* Hover actions */}
          {message.status === 'done' && (
            <div
              className={`mt-1 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 ${
                isBoss ? 'flex-row-reverse' : ''
              }`}
            >
              <button
                type="button"
                title="Trả lời"
                onClick={() => onReply(message)}
                className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
              >
                <CornerUpLeft size={13} strokeWidth={1.5} />
              </button>
              {REACTION_ITEMS.map(({ kind, label, Icon }) => (
                <button
                  key={kind}
                  type="button"
                  title={label}
                  onClick={() => void onReact(message.id, kind)}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
                >
                  <Icon size={13} strokeWidth={1.5} />
                </button>
              ))}
            </div>
          )}

          {/* Active reactions */}
          {groupedReactions.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {groupedReactions.map(({ kind, Icon, count, mine }) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => void onReact(message.id, kind)}
                  className={`inline-flex h-6 items-center gap-1 rounded-md border px-1.5 text-[11px] font-medium transition-colors ${
                    mine
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Icon size={11} strokeWidth={1.5} />
                  <span className="font-mono-num">{count}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {linkedPlan && (
          <PlanCard
            plan={linkedPlan}
            hasWorkspace={hasWorkspace}
            onVote={onVote}
            onFinalize={onFinalize}
            onDispatch={onDispatch}
            onOpenDetail={onOpenPlanDetail}
          />
        )}
      </div>

      {isBoss && (
        <div className="mt-1 shrink-0">
          <AvatarBadge sender="boss" size={34} />
        </div>
      )}
    </div>
  );
}

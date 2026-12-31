import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Edit3,
  ExternalLink,
  Play,
  X,
  XCircle,
} from 'lucide-react';
import type { Plan, VoteDecision } from '../types';
import { AvatarBadge } from './FarmIcons';

interface PlanCardProps {
  plan: Plan;
  hasWorkspace: boolean;
  onVote: (planId: string, decision: VoteDecision, comment: string) => Promise<void>;
  onFinalize: (planId: string, status: 'approved' | 'rejected') => Promise<void>;
  onDispatch: (planId: string, order: 'codex-first' | 'anti-first') => Promise<void>;
  onOpenDetail: (plan: Plan) => void;
}

const STATUS_META: Record<Plan['status'], { label: string; color: string; bg: string }> = {
  discussing: { label: 'Đang bàn', color: 'var(--text-secondary)', bg: 'var(--surface-subtle)' },
  changes_requested: { label: 'Cần sửa', color: 'var(--changes)', bg: 'var(--changes-soft)' },
  approved: { label: 'Đã chốt', color: 'var(--approve)', bg: 'var(--approve-soft)' },
  rejected: { label: 'Bác bỏ', color: 'var(--reject)', bg: 'var(--reject-soft)' },
};

const VOTE_LABELS: Record<VoteDecision, string> = {
  approve: 'Đồng ý',
  changes: 'Cần sửa',
  reject: 'Phản đối',
};

const VOTERS: Array<{ id: 'boss' | 'anti' | 'codex'; label: string }> = [
  { id: 'boss', label: 'Đại ca' },
  { id: 'anti', label: 'Anti' },
  { id: 'codex', label: 'Codex' },
];

export function PlanCard({
  plan,
  hasWorkspace,
  onVote,
  onFinalize,
  onDispatch,
  onOpenDetail,
}: PlanCardProps) {
  const [comment, setComment] = useState('');
  const [order, setOrder] = useState<'codex-first' | 'anti-first'>('codex-first');
  const [busy, setBusy] = useState(false);

  const meta = STATUS_META[plan.status];
  const bossVote = plan.votes.find((v) => v.voter === 'boss');
  const bothApproved =
    plan.votes.some((v) => v.voter === 'anti' && v.decision === 'approve') &&
    plan.votes.some((v) => v.voter === 'codex' && v.decision === 'approve');

  const handleVote = async (decision: VoteDecision) => {
    setBusy(true);
    try {
      await onVote(plan.id, decision, comment.trim());
      setComment('');
    } finally {
      setBusy(false);
    }
  };

  const handleFinalize = async (status: 'approved' | 'rejected') => {
    setBusy(true);
    try {
      await onFinalize(plan.id, status);
    } finally {
      setBusy(false);
    }
  };

  const handleDispatch = async () => {
    setBusy(true);
    try {
      await onDispatch(plan.id, order);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-2 w-full max-w-xl rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-num inline-flex items-center gap-1 rounded-lg bg-[var(--straw)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
              <ClipboardList size={12} strokeWidth={1.5} />
              v{plan.version}
            </span>
            <span
              className="rounded-md px-2 py-0.5 text-[11.5px] font-medium"
              style={{ color: meta.color, backgroundColor: meta.bg }}
            >
              {bothApproved && plan.status === 'discussing' ? 'Chờ chốt' : meta.label}
            </span>
            <span className="text-[11.5px] text-[var(--text-muted)]">
              Đề xuất: {plan.proposer === 'anti' ? 'Anti' : plan.proposer === 'codex' ? 'Codex' : 'Đại ca'}
            </span>
          </div>
          <h3 className="mt-2 text-[14.5px] font-semibold text-[var(--text-primary)]">
            {plan.title}
          </h3>
          {plan.summary && (
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
              {plan.summary}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onOpenDetail(plan)}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)]"
        >
          Xem chi tiết
          <ExternalLink size={12} strokeWidth={1.5} />
        </button>
      </div>

      {(plan.antiTasks || plan.codexTasks) && (
        <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg bg-[var(--surface-subtle)] p-2.5 text-[12px] sm:grid-cols-2">
          <div>
            <span className="font-medium text-[var(--anti)]">Anti</span>
            <p className="mt-0.5 text-[var(--text-secondary)]">
              {plan.antiTasks || 'Chưa phân công'}
            </p>
          </div>
          <div>
            <span className="font-medium text-[var(--codex)]">Codex</span>
            <p className="mt-0.5 text-[var(--text-secondary)]">
              {plan.codexTasks || 'Chưa phân công'}
            </p>
          </div>
        </div>
      )}

      {/* 3-voter rail */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {VOTERS.map((voter) => {
          const vote = plan.votes.find((v) => v.voter === voter.id);
          const color =
            vote?.decision === 'approve'
              ? 'var(--approve)'
              : vote?.decision === 'changes'
                ? 'var(--changes)'
                : vote?.decision === 'reject'
                  ? 'var(--reject)'
                  : 'var(--text-muted)';
          const bg =
            vote?.decision === 'approve'
              ? 'var(--approve-soft)'
              : vote?.decision === 'changes'
                ? 'var(--changes-soft)'
                : vote?.decision === 'reject'
                  ? 'var(--reject-soft)'
                  : 'var(--surface-subtle)';

          return (
            <div
              key={voter.id}
              className="rounded-lg border border-[var(--border)] px-2.5 py-2"
              style={{ backgroundColor: bg }}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                  <AvatarBadge sender={voter.id} size={20} />
                  {voter.label}
                </span>
                <span className="text-[11px] font-semibold" style={{ color }}>
                  {vote ? VOTE_LABELS[vote.decision] : 'Chưa bỏ'}
                </span>
              </div>
              {vote?.comment && (
                <p className="mt-1 truncate text-[11px] text-[var(--text-secondary)]" title={vote.comment}>
                  {vote.comment}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Vote actions */}
      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Lý do vote (tùy chọn)"
            className="h-8 min-w-[140px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleVote('approve')}
            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
              bossVote?.decision === 'approve'
                ? 'border-[var(--approve)] bg-[var(--approve-soft)] text-[var(--approve)]'
                : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <Check size={13} strokeWidth={1.75} />
            Đồng ý
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleVote('changes')}
            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
              bossVote?.decision === 'changes'
                ? 'border-[var(--changes)] bg-[var(--changes-soft)] text-[var(--changes)]'
                : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <Edit3 size={13} strokeWidth={1.5} />
            Cần sửa
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleVote('reject')}
            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
              bossVote?.decision === 'reject'
                ? 'border-[var(--reject)] bg-[var(--reject-soft)] text-[var(--reject)]'
                : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            <X size={13} strokeWidth={1.75} />
            Phản đối
          </button>
        </div>

        {/* Final sign-off & dispatch */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {plan.status !== 'approved' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleFinalize('approved')}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                <CheckCircle2 size={14} strokeWidth={1.5} />
                Chốt kế hoạch
              </button>
            )}
            {plan.status !== 'rejected' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleFinalize('rejected')}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-[12px] font-medium text-[var(--reject)] transition-colors hover:bg-[var(--reject-soft)] disabled:opacity-50"
              >
                <XCircle size={14} strokeWidth={1.5} />
                Bác bỏ
              </button>
            )}
          </div>

          {plan.status === 'approved' && (
            <div className="flex items-center gap-2">
              <select
                value={order}
                onChange={(e) => setOrder(e.target.value as 'codex-first' | 'anti-first')}
                className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-[12px] text-[var(--text-primary)] outline-none"
              >
                <option value="codex-first">Codex trước, Anti sau</option>
                <option value="anti-first">Anti trước, Codex sau</option>
              </select>
              <button
                type="button"
                disabled={busy || !hasWorkspace}
                title={hasWorkspace ? 'Giao việc theo vai trò' : 'Cần gắn thư mục dự án cho phòng'}
                onClick={() => void handleDispatch()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--approve)] px-3 text-[12px] font-medium text-white transition-colors hover:opacity-90 disabled:opacity-45"
              >
                <Play size={13} strokeWidth={1.5} />
                Giao việc
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

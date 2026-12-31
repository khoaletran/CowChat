import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy, Download, X } from 'lucide-react';
import type { Plan } from '../types';

interface PlanDetailModalProps {
  plan: Plan;
  onClose: () => void;
}

export function PlanDetailModal({ plan, onClose }: PlanDetailModalProps) {
  const [copied, setCopied] = useState(false);

  const buildMarkdown = () =>
    [
      `# ${plan.title} (v${plan.version})`,
      plan.summary ? `\n${plan.summary}` : '',
      plan.antiTasks ? `\n## Phần Anti\n${plan.antiTasks}` : '',
      plan.codexTasks ? `\n## Phần Codex\n${plan.codexTasks}` : '',
      plan.bodyMarkdown ? `\n## Chi tiết\n${plan.bodyMarkdown}` : '',
    ]
      .filter(Boolean)
      .join('\n');

  const handleCopy = async () => {
    await navigator.clipboard.writeText(buildMarkdown());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const blob = new Blob([buildMarkdown()], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plan-v${plan.version}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] p-5">
          <div>
            <span className="font-mono-num rounded bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
              v{plan.version}
            </span>
            <h2 className="mt-2 text-[17px] font-semibold text-[var(--text-primary)]">
              {plan.title}
            </h2>
            {plan.summary && (
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{plan.summary}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {(plan.antiTasks || plan.codexTasks) && (
            <div className="mb-4 grid grid-cols-1 gap-3 rounded-xl bg-[var(--surface-subtle)] p-3 text-[13px] sm:grid-cols-2">
              <div>
                <div className="font-medium text-[var(--anti)]">Phạm vi Anti</div>
                <p className="mt-1 text-[var(--text-secondary)]">
                  {plan.antiTasks || 'Chưa phân công'}
                </p>
              </div>
              <div>
                <div className="font-medium text-[var(--codex)]">Phạm vi Codex</div>
                <p className="mt-1 text-[var(--text-secondary)]">
                  {plan.codexTasks || 'Chưa phân công'}
                </p>
              </div>
            </div>
          )}

          <div className="md-content text-[14px] leading-relaxed text-[var(--text-primary)]">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {plan.bodyMarkdown || '_Chưa có nội dung chi tiết_'}
            </ReactMarkdown>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] p-4">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            {copied ? <Check size={14} strokeWidth={1.5} /> : <Copy size={14} strokeWidth={1.5} />}
            {copied ? 'Đã sao chép' : 'Sao chép'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-[13px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
          >
            <Download size={14} strokeWidth={1.5} />
            Tải file .md
          </button>
        </div>
      </div>
    </div>
  );
}

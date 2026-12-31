import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';

interface NewPlanModalProps {
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    summary: string;
    antiTasks: string;
    codexTasks: string;
    bodyMarkdown: string;
  }) => Promise<void>;
}

export function NewPlanModal({ onClose, onSubmit }: NewPlanModalProps) {
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [antiTasks, setAntiTasks] = useState('');
  const [codexTasks, setCodexTasks] = useState('');
  const [bodyMarkdown, setBodyMarkdown] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        summary: summary.trim(),
        antiTasks: antiTasks.trim(),
        codexTasks: codexTasks.trim(),
        bodyMarkdown: bodyMarkdown.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] p-4">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
            Đề xuất thẻ kế hoạch
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <label className="flex flex-col gap-1 text-[13px] text-[var(--text-secondary)]">
            Tiêu đề
            <input
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Tách module giỏ hàng"
              className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="flex flex-col gap-1 text-[13px] text-[var(--text-secondary)]">
            Tóm tắt ngắn
            <input
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Mục tiêu và hướng giải quyết chính"
              className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[13px] text-[var(--text-secondary)]">
              Phần Anti
              <input
                value={antiTasks}
                onChange={(e) => setAntiTasks(e.target.value)}
                placeholder="UI, CSS, bố cục"
                className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
            </label>
            <label className="flex flex-col gap-1 text-[13px] text-[var(--text-secondary)]">
              Phần Codex
              <input
                value={codexTasks}
                onChange={(e) => setCodexTasks(e.target.value)}
                placeholder="API, dữ liệu, test"
                className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-[13px] text-[var(--text-secondary)]">
            Chi tiết (Markdown)
            <textarea
              rows={5}
              value={bodyMarkdown}
              onChange={(e) => setBodyMarkdown(e.target.value)}
              placeholder="Liệt kê các bước thực hiện và điều kiện hoàn thành"
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--border)] p-4">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-[var(--border)] px-4 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving || !title.trim()}
            className="h-9 rounded-lg bg-[var(--accent)] px-4 text-[13px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            {saving ? 'Đang gửi' : 'Gửi kế hoạch'}
          </button>
        </div>
      </form>
    </div>
  );
}

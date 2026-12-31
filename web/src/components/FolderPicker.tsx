import { useState } from 'react';
import { FolderOpen } from 'lucide-react';
import { api } from '../lib/api';

export function FolderPicker({ onPick, disabled }: {
  onPick: (path: string) => void | Promise<void>;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  async function choose() {
    setBusy(true);
    try {
      const { path } = await api.chooseFolder();
      if (path) await onPick(path);
    } catch (err) {
      window.alert((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" onClick={choose} disabled={busy || disabled} title="Chọn thư mục dự án trên máy tính"
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-2 text-xs font-medium hover:bg-[var(--surface-subtle)] disabled:opacity-50">
      <FolderOpen size={16} /> {busy ? 'Đang chọn…' : 'Chọn thư mục'}
    </button>
  );
}

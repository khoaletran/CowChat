import { useState } from 'react';
import { FolderOpen } from 'lucide-react';
import { api } from '../lib/api';
import { Button } from './ui/Primitives';

export function FolderPicker({
  onPick,
  onError,
  disabled,
  label = 'Chọn thư mục',
  size = 'sm',
}: {
  onPick: (path: string) => void | Promise<void>;
  onError?: (message: string) => void;
  disabled?: boolean;
  label?: string;
  size?: 'sm' | 'md';
}) {
  const [busy, setBusy] = useState(false);

  async function choose() {
    setBusy(true);
    try {
      const { path } = await api.chooseFolder();
      if (path) await onPick(path);
    } catch (err) {
      const msg = (err as Error).message || 'Không mở được hộp thoại chọn thư mục';
      if (onError) onError(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      variant="secondary"
      size={size}
      onClick={() => void choose()}
      disabled={busy || disabled}
      title="Chọn thư mục dự án trên máy tính"
    >
      <FolderOpen size={15} strokeWidth={1.6} />
      {busy ? 'Đang chọn' : label}
    </Button>
  );
}

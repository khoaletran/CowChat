import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { api, setSavedPin } from '../lib/api';

interface PinGateProps {
  onUnlocked: () => void;
}

export function PinGate({ onUnlocked }: PinGateProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.verifyPin(pin.trim());
      setSavedPin(pin.trim());
      onUnlocked();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mã PIN không đúng');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full items-center justify-center bg-[var(--bg)] p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"
      >
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
            <Lock size={18} strokeWidth={1.5} />
          </div>
          <div>
            <h1 className="text-[16px] font-semibold text-[var(--text-primary)]">WarRoom Chat</h1>
            <p className="text-[13px] text-[var(--text-secondary)]">Nhập mã PIN để mở phòng</p>
          </div>
        </div>

        <input
          type="password"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="Mã PIN"
          className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[14px] text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent)]"
        />

        {error && <p className="mt-2 text-[12px] text-[var(--reject)]">{error}</p>}

        <button
          type="submit"
          disabled={loading || !pin.trim()}
          className="mt-4 h-10 w-full rounded-lg bg-[var(--accent)] text-[14px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {loading ? 'Đang kiểm tra' : 'Mở khóa'}
        </button>
      </form>
    </div>
  );
}

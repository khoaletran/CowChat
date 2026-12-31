import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] border border-transparent shadow-[var(--shadow-sm)]',
  secondary:
    'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]',
  ghost:
    'bg-transparent text-[var(--text-secondary)] border border-transparent hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]',
  danger:
    'bg-[var(--reject-soft)] text-[var(--reject)] border border-transparent hover:opacity-90',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-2.5 text-[12px] rounded-lg gap-1.5',
  md: 'h-9 px-3.5 text-[13px] rounded-xl gap-1.5',
  lg: 'h-10 px-4 text-[14px] rounded-xl gap-2',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
      {...rest}
    />
  );
}

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'anti' | 'codex';

const BADGE_STYLES: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--surface-subtle)] text-[var(--text-secondary)]',
  success: 'bg-[var(--approve-soft)] text-[var(--approve)]',
  warning: 'bg-[var(--changes-soft)] text-[var(--changes)]',
  danger: 'bg-[var(--reject-soft)] text-[var(--reject)]',
  anti: 'bg-[var(--anti-bg)] text-[var(--anti)]',
  codex: 'bg-[var(--codex-bg)] text-[var(--codex)]',
};

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11.5px] font-semibold ${BADGE_STYLES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

interface ModalProps {
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

export function Modal({
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  onClose,
  footer,
  children,
}: ModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`flex max-h-[90dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-md)]`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold text-[var(--text-primary)]">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">{subtitle}</p>
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Đóng" className="w-8 px-0">
            <X size={16} strokeWidth={1.75} />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((t) => {
        const Icon =
          t.tone === 'success' ? CheckCircle2 : t.tone === 'error' ? AlertCircle : Info;
        const toneClass =
          t.tone === 'success'
            ? 'border-[var(--approve)] bg-[var(--surface)] text-[var(--approve)]'
            : t.tone === 'error'
              ? 'border-[var(--reject)] bg-[var(--surface)] text-[var(--reject)]'
              : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)]';
        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] font-medium shadow-[var(--shadow-card)] ${toneClass}`}
          >
            <Icon size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />
            <span className="min-w-0 flex-1 text-[var(--text-primary)]">{t.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="shrink-0 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              aria-label="Đóng thông báo"
            >
              <X size={14} strokeWidth={1.75} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

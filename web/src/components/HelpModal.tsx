import { CheckCircle2, Keyboard, MessageSquare, Vote } from 'lucide-react';
import { Button, Modal } from './ui/Primitives';

export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      title="Hướng dẫn nhanh CowChat"
      subtitle="Quy trình làm việc cùng Bò Anti và Cừu Codex"
      maxWidthClass="max-w-md"
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          Đã hiểu
        </Button>
      }
    >
      <div className="flex flex-col gap-5 p-5 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
        <section>
          <div className="mb-2 flex items-center gap-2 font-bold text-[var(--text-primary)]">
            <MessageSquare size={15} strokeWidth={1.75} />
            Cách gọi trợ lý trong phòng
          </div>
          <ul className="space-y-1.5 pl-1">
            <li>
              <code className="font-mono-num rounded bg-[var(--anti-bg)] px-1.5 py-0.5 text-[12px] font-semibold text-[var(--anti)]">
                @Anti
              </code>{' '}
              — chỉ gọi Anti trả lời (mặc định lo UI/UX, bố cục).
            </li>
            <li>
              <code className="font-mono-num rounded bg-[var(--codex-bg)] px-1.5 py-0.5 text-[12px] font-semibold text-[var(--codex)]">
                @Codex
              </code>{' '}
              — chỉ gọi Codex trả lời (mặc định lo logic, API, test).
            </li>
            <li>
              <code className="font-mono-num rounded bg-[var(--straw)] px-1.5 py-0.5 text-[12px] font-semibold text-[var(--text-primary)]">
                @All
              </code>{' '}
              — gọi lần lượt hai bên cùng trao đổi.
            </li>
            <li className="text-[12.5px] text-[var(--text-muted)]">
              Tin nhắn không có tag sẽ lưu vào phòng làm ghi chú, không tốn lượt gọi AI.
            </li>
          </ul>
        </section>

        <section>
          <div className="mb-2 flex items-center gap-2 font-bold text-[var(--text-primary)]">
            <Vote size={15} strokeWidth={1.75} />
            Quy trình 4 bước an toàn
          </div>
          <ol className="space-y-1.5 pl-1">
            <li className="flex items-start gap-2">
              <CheckCircle2 size={14} className="mt-1 shrink-0 text-[var(--approve)]" />
              <span>
                <strong>Thảo luận:</strong> khi bàn kế hoạch, cả hai chỉ đọc và không sửa file.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 size={14} className="mt-1 shrink-0 text-[var(--approve)]" />
              <span>
                <strong>Bỏ phiếu:</strong> cả Đại ca, Anti và Codex đều vote trực tiếp trên thẻ kế hoạch.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 size={14} className="mt-1 shrink-0 text-[var(--approve)]" />
              <span>
                <strong>Chốt kế hoạch:</strong> chỉ Đại ca mới có quyền bấm Chốt hoặc Bác bỏ.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 size={14} className="mt-1 shrink-0 text-[var(--approve)]" />
              <span>
                <strong>Giao việc:</strong> chạy tuần tự theo vai trò để tránh ghi đè file nhau.
              </span>
            </li>
          </ol>
        </section>

        <section>
          <div className="mb-2 flex items-center gap-2 font-bold text-[var(--text-primary)]">
            <Keyboard size={15} strokeWidth={1.75} />
            Phím tắt
          </div>
          <div className="grid grid-cols-2 gap-2 text-[12.5px]">
            <div className="flex items-center justify-between rounded-lg bg-[var(--surface-subtle)] px-2.5 py-1.5">
              <span>Gửi tin</span>
              <kbd className="font-mono-num rounded bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-medium">
                Enter
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[var(--surface-subtle)] px-2.5 py-1.5">
              <span>Xuống dòng</span>
              <kbd className="font-mono-num rounded bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-medium">
                Shift+Enter
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[var(--surface-subtle)] px-2.5 py-1.5">
              <span>Gọi trợ lý</span>
              <kbd className="font-mono-num rounded bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-medium">
                @
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[var(--surface-subtle)] px-2.5 py-1.5">
              <span>Đóng hộp thoại</span>
              <kbd className="font-mono-num rounded bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-medium">
                Esc
              </kbd>
            </div>
          </div>
        </section>
      </div>
    </Modal>
  );
}

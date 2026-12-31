import { useState } from 'react';
import {
  ClipboardList,
  Folder,
  FolderX,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type { Plan, Room } from '../types';
import { PastureEmptyArt } from './FarmIcons';
import { FolderPicker } from './FolderPicker';
import { Badge, Button, Modal } from './ui/Primitives';

interface RightPanelProps {
  room: Room;
  plans: Plan[];
  onClose: () => void;
  onOpenPlanDetail: (plan: Plan) => void;
  onOpenNewPlan: () => void;
  onUpdateRoom: (patch: Partial<Room>) => Promise<void>;
  onDeleteRoom: (roomId: string) => Promise<void>;
  onToast: (tone: 'success' | 'error' | 'info', message: string) => void;
}

const PLAN_STATUS_META: Record<
  Plan['status'],
  { label: string; tone: 'neutral' | 'warning' | 'success' | 'danger' }
> = {
  discussing: { label: 'Đang bàn', tone: 'neutral' },
  changes_requested: { label: 'Cần sửa', tone: 'warning' },
  approved: { label: 'Đã chốt', tone: 'success' },
  rejected: { label: 'Bác bỏ', tone: 'danger' },
};

export function RightPanel({
  room,
  plans,
  onClose,
  onOpenPlanDetail,
  onOpenNewPlan,
  onUpdateRoom,
  onDeleteRoom,
  onToast,
}: RightPanelProps) {
  const [tab, setTab] = useState<'plans' | 'room'>('plans');
  const [filter, setFilter] = useState<'all' | 'active' | 'approved'>('all');
  const [workspacePath, setWorkspacePath] = useState(room.workspacePath);
  const [description, setDescription] = useState(room.description);
  const [savingRoom, setSavingRoom] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const filteredPlans = plans.filter((p) => {
    if (filter === 'active') return p.status === 'discussing' || p.status === 'changes_requested';
    if (filter === 'approved') return p.status === 'approved';
    return true;
  });

  const saveRoomSettings = async () => {
    setSavingRoom(true);
    try {
      await onUpdateRoom({
        workspacePath: workspacePath.trim(),
        description: description.trim(),
      });
      onToast('success', 'Đã lưu cấu hình phòng');
    } catch (err) {
      onToast('error', (err as Error).message);
    } finally {
      setSavingRoom(false);
    }
  };

  return (
    <aside className="flex h-full w-full flex-col border-l border-[var(--border)] bg-[var(--surface)] lg:w-[320px] lg:shrink-0">
      <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
        <div className="flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] p-1">
          <button
            type="button"
            onClick={() => setTab('plans')}
            className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold transition-colors ${
              tab === 'plans'
                ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <ClipboardList size={14} strokeWidth={1.6} />
            Kế hoạch
          </button>
          <button
            type="button"
            onClick={() => setTab('room')}
            className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold transition-colors ${
              tab === 'room'
                ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <SlidersHorizontal size={14} strokeWidth={1.6} />
            Phòng này
          </button>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} title="Đóng bảng" className="w-8 px-0">
          <X size={16} strokeWidth={1.6} />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'plans' ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {(
                  [
                    ['all', 'Tất cả'],
                    ['active', 'Đang bàn'],
                    ['approved', 'Đã chốt'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFilter(id)}
                    className={`rounded-full px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                      filter === id
                        ? 'bg-[var(--straw)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <Button variant="secondary" size="sm" onClick={onOpenNewPlan} className="w-8 px-0">
                <Plus size={14} strokeWidth={1.8} />
              </Button>
            </div>

            {filteredPlans.length === 0 ? (
              <div className="flex flex-col items-center rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-5 text-center text-[12.5px] text-[var(--text-muted)]">
                <PastureEmptyArt className="mb-2" />
                {filter === 'all' ? 'Chưa có thẻ kế hoạch nào' : 'Không có kế hoạch khớp bộ lọc'}
                {filter === 'all' && (
                  <Button variant="primary" size="sm" onClick={onOpenNewPlan} className="mt-3">
                    <Plus size={13} strokeWidth={1.8} />
                    Tạo kế hoạch đầu tiên
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {filteredPlans.map((p) => {
                  const approveCount = p.votes.filter((v) => v.decision === 'approve').length;
                  const meta = PLAN_STATUS_META[p.status];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onOpenPlanDetail(p)}
                      className="flex w-full flex-col gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--surface-subtle)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num rounded-full bg-[var(--straw)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                          v{p.version}
                        </span>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </div>
                      <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                        {p.title}
                      </div>
                      <div className="font-mono-num text-[11.5px] text-[var(--text-muted)]">
                        Đồng ý: {approveCount}/3 phiếu
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-sm)]">
              <div className="mb-2 flex items-center gap-1.5 text-[13px] font-bold text-[var(--text-primary)]">
                <Folder size={14} strokeWidth={1.75} />
                Thư mục dự án
              </div>
              <input
                value={workspacePath}
                onChange={(e) => setWorkspacePath(e.target.value)}
                placeholder="D:\project\ten-du-an"
                className="font-mono-num h-9 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[11.5px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
              <div className="mt-2.5 flex items-center gap-2">
                <FolderPicker
                  size="sm"
                  label="Chọn từ máy"
                  onPick={(path) => setWorkspacePath(path)}
                  onError={(msg) => onToast('error', msg)}
                />
                {workspacePath && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setWorkspacePath('')}
                    title="Gỡ thư mục"
                  >
                    <FolderX size={14} strokeWidth={1.6} />
                    Gỡ
                  </Button>
                )}
              </div>
            </section>

            <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-sm)]">
              <label className="flex flex-col gap-1.5 text-[13px] font-bold text-[var(--text-primary)]">
                Mô tả phòng
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ghi chú ngắn mục tiêu của phòng này"
                  className="resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-2.5 text-[12.5px] font-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>
              <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--text-muted)]">
                Phân công việc cho Anti và Codex trực tiếp trong đoạn chat khi bạn giao đề bài.
              </p>
              <Button
                variant="primary"
                size="sm"
                disabled={savingRoom}
                onClick={() => void saveRoomSettings()}
                className="mt-3 w-full"
              >
                <Save size={13} strokeWidth={1.75} />
                {savingRoom ? 'Đang lưu' : 'Lưu cấu hình phòng'}
              </Button>
            </section>

            {room.roomType !== 'dm' && (
              <section className="rounded-3xl border border-[var(--reject)]/25 bg-[var(--reject-soft)]/50 p-4">
                <div className="mb-1 text-[13px] font-bold text-[var(--reject)]">Xóa phòng</div>
                <p className="mb-3 text-[12px] text-[var(--text-secondary)]">
                  Xóa vĩnh viễn toàn bộ tin nhắn và thẻ kế hoạch trong phòng này.
                </p>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full"
                >
                  <Trash2 size={13} strokeWidth={1.7} />
                  Xóa phòng này
                </Button>
              </section>
            )}
          </div>
        )}
      </div>

      {confirmDelete && (
        <Modal
          title="Xóa phòng nhóm?"
          subtitle={`Phòng "${room.name}"`}
          maxWidthClass="max-w-sm"
          onClose={() => !deleting && setConfirmDelete(false)}
          footer={
            <>
              <Button
                variant="secondary"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
              >
                Hủy
              </Button>
              <Button
                variant="danger"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    await onDeleteRoom(room.id);
                    setConfirmDelete(false);
                  } finally {
                    setDeleting(false);
                  }
                }}
              >
                <Trash2 size={14} strokeWidth={1.7} />
                {deleting ? 'Đang xóa' : 'Xóa phòng'}
              </Button>
            </>
          }
        >
          <p className="p-5 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
            Toàn bộ tin nhắn và thẻ kế hoạch trong phòng này sẽ bị xóa vĩnh viễn.
          </p>
        </Modal>
      )}
    </aside>
  );
}

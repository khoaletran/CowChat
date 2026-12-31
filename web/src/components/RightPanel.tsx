import { useState } from 'react';
import {
  ClipboardList,
  Folder,
  FolderX,
  Plus,
  Save,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { Plan, Room } from '../types';
import { AvatarBadge, PastureEmptyArt } from './FarmIcons';
import { FolderPicker } from './FolderPicker';
import { Badge, Button } from './ui/Primitives';

interface RightPanelProps {
  room: Room;
  plans: Plan[];
  onClose: () => void;
  onOpenPlanDetail: (plan: Plan) => void;
  onOpenNewPlan: () => void;
  onUpdateRoom: (patch: Partial<Room>) => Promise<void>;
  onToast: (tone: 'success' | 'error' | 'info', message: string) => void;
}

const PLAN_STATUS_META: Record<Plan['status'], { label: string; tone: 'neutral' | 'warning' | 'success' | 'danger' }> = {
  discussing: { label: 'Đang bàn', tone: 'neutral' },
  changes_requested: { label: 'Cần sửa', tone: 'warning' },
  approved: { label: 'Đã chốt', tone: 'success' },
  rejected: { label: 'Bác bỏ', tone: 'danger' },
};

const ROLE_PRESETS = [
  {
    label: 'UI × Backend',
    anti: 'Thiết kế UI/UX, bố cục, hệ màu và thành phần giao diện',
    codex: 'Kiến trúc backend, logic nghiệp vụ, API, dữ liệu và kiểm thử',
  },
  {
    label: 'Thiết kế × Review',
    anti: 'Đề xuất giải pháp, luồng người dùng và bản phác thảo tính năng',
    codex: 'Phản biện kỹ thuật, kiểm tra rủi ro, bảo mật và hiệu năng',
  },
  {
    label: 'Sửa lỗi × Test',
    anti: 'Kiểm tra giao diện, tái hiện lỗi và chỉnh sửa hiển thị',
    codex: 'Truy vết nguyên nhân gốc, sửa logic và viết test kiểm chứng',
  },
];

export function RightPanel({
  room,
  plans,
  onClose,
  onOpenPlanDetail,
  onOpenNewPlan,
  onUpdateRoom,
  onToast,
}: RightPanelProps) {
  const [tab, setTab] = useState<'plans' | 'room'>('plans');
  const [filter, setFilter] = useState<'all' | 'active' | 'approved'>('all');
  const [workspacePath, setWorkspacePath] = useState(room.workspacePath);
  const [antiRole, setAntiRole] = useState(room.antiRole);
  const [codexRole, setCodexRole] = useState(room.codexRole);
  const [savingRoom, setSavingRoom] = useState(false);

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
        antiRole: antiRole.trim(),
        codexRole: codexRole.trim(),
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
        <div className="flex items-center gap-1 rounded-xl bg-[var(--surface-subtle)] p-1">
          <button
            type="button"
            onClick={() => setTab('plans')}
            className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-semibold transition-colors ${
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
            className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-semibold transition-colors ${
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
                    className={`rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                      filter === id
                        ? 'bg-[var(--straw)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <Button variant="secondary" size="sm" onClick={onOpenNewPlan} className="px-2">
                <Plus size={14} strokeWidth={1.75} />
              </Button>
            </div>

            {filteredPlans.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-5 text-center text-[12.5px] text-[var(--text-muted)]">
                <PastureEmptyArt className="mb-2" />
                {filter === 'all' ? 'Chưa có thẻ kế hoạch nào' : 'Không có kế hoạch khớp bộ lọc'}
                {filter === 'all' && (
                  <Button variant="primary" size="sm" onClick={onOpenNewPlan} className="mt-3">
                    <Plus size={13} strokeWidth={1.75} />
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
                      className="flex w-full flex-col gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--surface-subtle)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num rounded bg-[var(--straw)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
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
            <section className="rounded-2xl border border-[var(--border)] p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-[13px] font-bold text-[var(--text-primary)]">
                <Folder size={14} strokeWidth={1.75} />
                Thư mục dự án
              </div>
              <input
                value={workspacePath}
                onChange={(e) => setWorkspacePath(e.target.value)}
                placeholder="D:\project\ten-du-an"
                className="font-mono-num h-9 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[11.5px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
              <div className="mt-2 flex items-center gap-2">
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

            <section className="rounded-2xl border border-[var(--border)] p-3.5">
              <div className="mb-2 text-[13px] font-bold text-[var(--text-primary)]">
                Vai trò trong phòng
              </div>
              <div className="mb-3 flex flex-wrap gap-1.5">
                {ROLE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setAntiRole(preset.anti);
                      setCodexRole(preset.codex);
                    }}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-2 py-1 text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <AvatarBadge sender="anti" size={18} />
                    Anti
                  </span>
                  <textarea
                    rows={2}
                    value={antiRole}
                    onChange={(e) => setAntiRole(e.target.value)}
                    className="resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-2 text-[12px] font-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[12px] font-semibold text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <AvatarBadge sender="codex" size={18} />
                    Codex
                  </span>
                  <textarea
                    rows={2}
                    value={codexRole}
                    onChange={(e) => setCodexRole(e.target.value)}
                    className="resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-2 text-[12px] font-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </label>
              </div>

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
          </div>
        )}
      </div>
    </aside>
  );
}

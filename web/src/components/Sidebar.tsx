import { FolderPicker } from './FolderPicker';
import { useMemo, useState, type FormEvent } from 'react';
import { HelpCircle, Moon, Plus, Search, Settings, Sun, Trash2, X } from 'lucide-react';
import { Folder } from 'lucide-react';
import type { Room } from '../types';
import { CowLogo } from './FarmIcons';

interface SidebarProps {
  rooms: Room[];
  activeRoomId: string | null;
  dark: boolean;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onSelectRoom: (roomId: string) => void;
  onCreateRoom: (payload: {
    name: string;
    description: string;
    workspacePath: string;
    antiRole: string;
    codexRole: string;
  }) => Promise<void>;
  onDeleteRoom: (roomId: string) => Promise<void>;
}

function formatShortTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (sameDay) {
    return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

function senderPrefix(sender?: string | null): string {
  if (sender === 'boss') return 'Bạn: ';
  if (sender === 'anti') return 'Anti: ';
  if (sender === 'codex') return 'Codex: ';
  return '';
}

export function Sidebar({
  rooms,
  activeRoomId,
  dark,
  onToggleTheme,
  onOpenSettings,
  onOpenHelp,
  onSelectRoom,
  onCreateRoom,
  onDeleteRoom,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [workspacePath, setWorkspacePath] = useState('');
  const [antiRole, setAntiRole] = useState(
    'Thiết kế UI/UX, bố cục, hệ màu và thành phần giao diện'
  );
  const [codexRole, setCodexRole] = useState(
    'Kiến trúc backend, logic nghiệp vụ, API, dữ liệu và kiểm thử'
  );
  const [creating, setCreating] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.workspacePath.toLowerCase().includes(q)
    );
  }, [rooms, query]);

  const submitCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await onCreateRoom({
        name: name.trim(),
        description: description.trim(),
        workspacePath: workspacePath.trim(),
        antiRole: antiRole.trim(),
        codexRole: codexRole.trim(),
      });
      setName('');
      setDescription('');
      setWorkspacePath('');
      setShowCreate(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <aside className="flex h-full w-full flex-col border-r border-[var(--border)] bg-[var(--surface)] md:w-[272px] md:shrink-0">
      <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
        <div className="flex items-center gap-2.5">
          <CowLogo size={30} />
          <span className="text-[16px] font-bold text-[var(--text-primary)]">CowChat</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleTheme}
            title={dark ? 'Chuyển nền sáng' : 'Chuyển nền tối'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            {dark ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            title="Tạo phòng"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            <Plus size={18} strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div className="p-3">
        <div className="relative">
          <Search
            size={15}
            strokeWidth={1.5}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm phòng"
            className="h-9 w-full rounded-lg bg-[var(--surface-subtle)] pl-9 pr-3 text-[13px] text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:ring-1 focus:ring-[var(--border-strong)]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {filtered.length === 0 ? (
          <div className="px-3 py-8 text-center text-[13px] text-[var(--text-muted)]">
            Không có phòng nào khớp
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {filtered.map((room) => {
              const isActive = room.id === activeRoomId;
              const isLive = room.debateStatus === 'running' || Boolean(room.activeAgent);
              return (
                <div
                  key={room.id}
                  onClick={() => onSelectRoom(room.id)}
                  className={`group relative flex cursor-pointer items-start gap-3 rounded-2xl px-3 py-2.5 transition-colors ${
                    isActive
                      ? 'border border-[var(--border-strong)] bg-[var(--accent-soft)] shadow-[var(--shadow-sm)]'
                      : 'border border-transparent hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <div className="relative mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--straw)] text-[13px] font-bold text-[var(--text-primary)] shadow-[var(--shadow-sm)]">
                    {room.name.slice(0, 2).toUpperCase()}
                    {isLive && (
                      <span
                        title="Đang thảo luận"
                        className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--surface)] bg-[var(--approve)]"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[14px] font-medium text-[var(--text-primary)]">
                        {room.name}
                      </span>
                      <span className="font-mono-num shrink-0 text-[11px] text-[var(--text-muted)]">
                        {formatShortTime(room.lastMessageAt || room.updatedAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[12.5px] text-[var(--text-secondary)]">
                      {room.lastMessage
                        ? `${senderPrefix(room.lastSender)}${room.lastMessage}`
                        : room.description || 'Chưa có tin nhắn'}
                    </p>
                    {room.workspacePath && (
                      <div className="mt-1 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                        <Folder size={11} strokeWidth={1.5} />
                        <span className="truncate">{room.workspacePath}</span>
                      </div>
                    )}
                  </div>
                  {rooms.length > 1 && (
                    <button
                      type="button"
                      title="Xóa phòng"
                      onClick={(e) => {
                        e.stopPropagation();
                        void onDeleteRoom(room.id);
                      }}
                      className="absolute right-2 top-8 hidden h-6 w-6 items-center justify-center rounded-md bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:text-[var(--reject)] group-hover:flex"
                    >
                      <Trash2 size={13} strokeWidth={1.5} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5 border-t border-[var(--border)] p-3">
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="btn-tactile-primary flex h-9 w-full items-center justify-center gap-2 rounded-full text-[13px] font-bold"
        >
          <Plus size={15} strokeWidth={2} />
          Tạo phòng
        </button>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[var(--surface-subtle)] text-[12px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          >
            <Settings size={14} strokeWidth={1.6} />
            Cài đặt
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            className="flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[var(--surface-subtle)] text-[12px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          >
            <HelpCircle size={14} strokeWidth={1.6} />
            Hướng dẫn
          </button>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={submitCreate}
            className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Tạo phòng mới</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-[13px] text-[var(--text-secondary)]">
                Tên phòng
                <input
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Thiết kế trang giỏ hàng"
                  className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-[13px] text-[var(--text-secondary)]">
                Mô tả ngắn
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mục tiêu cần bàn và chốt"
                  className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-[13px] text-[var(--text-secondary)]">
                Thư mục dự án (tùy chọn)
              </label>
              <div className="flex min-w-0 items-center gap-2">
                <input aria-label="Thư mục dự án"
                  value={workspacePath}
                  onChange={(e) => setWorkspacePath(e.target.value)}
                  placeholder="Chưa chọn thư mục"
                  className="min-w-0 flex-1 h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 font-mono-num text-[12.5px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
                <FolderPicker onPick={setWorkspacePath} />
              </div>

              <label className="flex flex-col gap-1 text-[13px] text-[var(--text-secondary)]">
                Vai trò của Anti
                <input
                  value={antiRole}
                  onChange={(e) => setAntiRole(e.target.value)}
                  className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-[13px] text-[var(--text-secondary)]">
                Vai trò của Codex
                <input
                  value={codexRole}
                  onChange={(e) => setCodexRole(e.target.value)}
                  className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>

            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="h-9 rounded-lg border border-[var(--border)] px-4 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)]"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={creating || !name.trim()}
                className="h-9 rounded-lg bg-[var(--accent)] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {creating ? 'Đang tạo' : 'Tạo phòng'}
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
}

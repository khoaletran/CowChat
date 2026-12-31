import { BridgeSwitch } from './BridgeSwitch';
import { useMemo, useState, type FormEvent } from 'react';
import { Folder, HelpCircle, Moon, Plus, Search, Settings, Sun, Trash2, X } from 'lucide-react';
import type { Room } from '../types';
import { AvatarBadge, CowLogo } from './FarmIcons';
import { FolderPicker } from './FolderPicker';
import { Button, Modal } from './ui/Primitives';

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

function senderPrefix(sender?: string | null, isDm?: boolean): string {
  if (sender === 'boss') return 'Bạn: ';
  if (isDm) return '';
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
  const [filter, setFilter] = useState<'all' | 'dm' | 'group'>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Room | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [workspacePath, setWorkspacePath] = useState('');
  const [creating, setCreating] = useState(false);

  const { dmRooms, groupRooms } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = (r: Room) =>
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      r.workspacePath.toLowerCase().includes(q);
    return {
      dmRooms: rooms.filter((r) => r.roomType === 'dm' && matches(r)),
      groupRooms: rooms.filter((r) => r.roomType !== 'dm' && matches(r)),
    };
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
      });
      setName('');
      setDescription('');
      setWorkspacePath('');
      setShowCreate(false);
    } finally {
      setCreating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await onDeleteRoom(confirmDelete.id);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const renderRoomItem = (room: Room) => {
    const isDm = room.roomType === 'dm' && Boolean(room.dmAgent);
    const isActive = room.id === activeRoomId;
    const isLive = room.debateStatus === 'running' || Boolean(room.activeAgent);

    return (
      <div
        key={room.id}
        onClick={() => onSelectRoom(room.id)}
        className={`group relative flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors ${
          isActive
            ? 'border border-[var(--border-strong)] bg-[var(--accent-soft)] shadow-[var(--shadow-sm)]'
            : 'border border-transparent hover:bg-[var(--surface-subtle)]'
        }`}
      >
        <div className="relative shrink-0">
          {isDm && room.dmAgent ? (
            <AvatarBadge sender={room.dmAgent} size={42} />
          ) : (
            <div className="flex h-[42px] w-[42px] items-center justify-center rounded-full border border-[var(--border)] bg-[var(--straw)] text-[13px] font-bold text-[var(--text-primary)] shadow-[var(--shadow-sm)]">
              {room.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          {(isDm || isLive) && (
            <span
              title={isLive ? 'Đang trả lời' : 'Sẵn sàng'}
              className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[var(--surface)] bg-[var(--approve)]"
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[14px] font-bold text-[var(--text-primary)]">
              {room.name}
            </span>
            <span className="font-mono-num shrink-0 text-[11px] text-[var(--text-muted)]">
              {formatShortTime(room.lastMessageAt || room.updatedAt)}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[12.5px] text-[var(--text-secondary)]">
            {room.lastMessage
              ? `${senderPrefix(room.lastSender, isDm)}${room.lastMessage}`
              : isDm
                ? `Nhắn riêng với ${room.name}`
                : room.description || 'Chưa có tin nhắn'}
          </p>
          {!isDm && room.workspacePath && (
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <Folder size={10} strokeWidth={1.6} />
              <span className="truncate">{room.workspacePath}</span>
            </div>
          )}
        </div>

        {!isDm && (
          <button
            type="button"
            title="Xóa phòng"
            aria-label={`Xóa phòng ${room.name}`}
            onClick={(e) => {
              e.stopPropagation();
              setConfirmDelete(room);
            }}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] opacity-75 transition-colors hover:bg-[var(--reject-soft)] hover:text-[var(--reject)] sm:opacity-0 sm:group-hover:opacity-100"
          >
            <Trash2 size={14} strokeWidth={1.6} />
          </button>
        )}
      </div>
    );
  };

  const showDm = filter === 'all' || filter === 'dm';
  const showGroup = filter === 'all' || filter === 'group';

  return (
    <aside className="flex h-full w-full flex-col border-r border-[var(--border)] bg-[var(--surface)] md:w-[288px] md:shrink-0">
      <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
        <div className="flex items-center gap-2.5">
          <CowLogo size={30} />
          <span className="font-cute text-[17px] font-bold text-[var(--text-primary)]">CowChat</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleTheme}
            title={dark ? 'Chuyển nền sáng' : 'Chuyển nền tối'}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            {dark ? <Sun size={16} strokeWidth={1.6} /> : <Moon size={16} strokeWidth={1.6} />}
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            title="Tạo phòng nhóm"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            <Plus size={18} strokeWidth={1.6} />
          </button>
        </div>
      </div>

      <BridgeSwitch />
      {/* Search + Messenger/Zalo filter pills */}
      <div className="flex flex-col gap-2.5 p-3 pb-2">
        <div className="relative">
          <Search
            size={15}
            strokeWidth={1.6}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm người hoặc phòng"
            className="h-9 w-full rounded-full bg-[var(--surface-subtle)] pl-9 pr-3 text-[13px] text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:ring-1 focus:ring-[var(--border-strong)]"
          />
        </div>
        <div className="flex items-center gap-1">
          {(
            [
              ['all', 'Tất cả'],
              ['dm', 'Nhắn riêng'],
              ['group', 'Nhóm'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`rounded-full px-3 py-1 text-[12px] font-bold transition-colors ${
                filter === id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {showDm && dmRooms.length > 0 && (
          <div className="mb-3">
            <div className="px-3 pb-1 pt-2 text-[11.5px] font-bold text-[var(--text-muted)]">
              Nhắn riêng
            </div>
            <div className="flex flex-col gap-1">{dmRooms.map(renderRoomItem)}</div>
          </div>
        )}

        {showGroup && (
          <div>
            <div className="flex items-center justify-between px-3 pb-1 pt-1">
              <span className="text-[11.5px] font-bold text-[var(--text-muted)]">Phòng nhóm</span>
              <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                {groupRooms.length}
              </span>
            </div>
            {groupRooms.length === 0 ? (
              <div className="px-3 py-5 text-center text-[12.5px] text-[var(--text-muted)]">
                Chưa có phòng nhóm nào
              </div>
            ) : (
              <div className="flex flex-col gap-1">{groupRooms.map(renderRoomItem)}</div>
            )}
          </div>
        )}
      </div>

      {/* Bottom actions */}
      <div className="flex flex-col gap-1.5 border-t border-[var(--border)] p-3">
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="btn-tactile-primary flex h-9 w-full items-center justify-center gap-2 rounded-full text-[13px] font-bold"
        >
          <Plus size={15} strokeWidth={2} />
          Tạo phòng nhóm
        </button>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-8 items-center justify-center gap-1.5 rounded-full bg-[var(--surface-subtle)] text-[12px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          >
            <Settings size={14} strokeWidth={1.6} />
            Cài đặt
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            className="flex h-8 items-center justify-center gap-1.5 rounded-full bg-[var(--surface-subtle)] text-[12px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          >
            <HelpCircle size={14} strokeWidth={1.6} />
            Hướng dẫn
          </button>
        </div>
      </div>

      {/* Create group room modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={submitCreate}
            className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-md)]"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-[17px] font-bold text-[var(--text-primary)]">Tạo phòng mới</h2>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  Vai trò của Anti và Codex sẽ phân trực tiếp trong đoạn chat
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
              >
                <X size={16} strokeWidth={1.7} />
              </button>
            </div>

            <div className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1 text-[13px] font-semibold text-[var(--text-secondary)]">
                Tên phòng
                <input
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Thiết kế trang giỏ hàng"
                  className="h-10 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13.5px] font-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-[13px] font-semibold text-[var(--text-secondary)]">
                Mô tả ngắn
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mục tiêu cần bàn và chốt"
                  className="h-10 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13.5px] font-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
                  Thư mục dự án (tùy chọn)
                </span>
                <div className="flex min-w-0 items-center gap-2">
                  <input
                    aria-label="Thư mục dự án"
                    value={workspacePath}
                    onChange={(e) => setWorkspacePath(e.target.value)}
                    placeholder="Chưa chọn thư mục"
                    className="font-mono-num h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[12px] font-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                  <FolderPicker onPick={setWorkspacePath} size="md" />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setShowCreate(false)}>
                Hủy
              </Button>
              <Button type="submit" variant="primary" disabled={creating || !name.trim()}>
                {creating ? 'Đang tạo' : 'Tạo phòng'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmDelete && (
        <Modal
          title="Xóa phòng nhóm?"
          subtitle={`Phòng "${confirmDelete.name}"`}
          maxWidthClass="max-w-sm"
          onClose={() => !deleting && setConfirmDelete(null)}
          footer={
            <>
              <Button
                variant="secondary"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
              >
                Hủy
              </Button>
              <Button
                variant="danger"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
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

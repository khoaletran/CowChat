import { FolderPicker } from './FolderPicker';
import { useEffect, useState } from 'react';
import {
  Check,
  ClipboardList,
  Copy,
  Lock,
  Plug,
  Save,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import { api, setSavedPin } from '../lib/api';
import type { HealthInfo, Plan, Room } from '../types';
import { PastureEmptyArt } from './FarmIcons';

interface RightPanelProps {
  room: Room;
  plans: Plan[];
  health: HealthInfo | null;
  onClose: () => void;
  onOpenPlanDetail: (plan: Plan) => void;
  onUpdateRoom: (patch: Partial<Room>) => Promise<void>;
  onRefreshHealth: () => Promise<void>;
}

const PLAN_STATUS_LABEL: Record<Plan['status'], string> = {
  discussing: 'Đang bàn',
  changes_requested: 'Cần sửa',
  approved: 'Đã chốt',
  rejected: 'Bác bỏ',
};

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-2.5">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium text-[var(--text-secondary)]">{label}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)]"
        >
          {copied ? <Check size={12} strokeWidth={1.5} /> : <Copy size={12} strokeWidth={1.5} />}
          {copied ? 'Đã chép' : 'Sao chép'}
        </button>
      </div>
      <code className="font-mono-num block break-all text-[11px] text-[var(--text-primary)]">
        {value}
      </code>
    </div>
  );
}

export function RightPanel({
  room,
  plans,
  health,
  onClose,
  onOpenPlanDetail,
  onUpdateRoom,
  onRefreshHealth,
}: RightPanelProps) {
  const [tab, setTab] = useState<'plans' | 'connect'>('plans');
  const [workspacePath, setWorkspacePath] = useState(room.workspacePath);
  useEffect(() => setWorkspacePath(room.workspacePath), [room.workspacePath]);
  const [antiRole, setAntiRole] = useState(room.antiRole);
  const [codexRole, setCodexRole] = useState(room.codexRole);
  const [savingRoom, setSavingRoom] = useState(false);

  const [pinInput, setPinInput] = useState('');
  const [pinStatus, setPinStatus] = useState('');

  const saveRoomSettings = async () => {
    setSavingRoom(true);
    try {
      await onUpdateRoom({
        workspacePath: workspacePath.trim(),
        antiRole: antiRole.trim(),
        codexRole: codexRole.trim(),
      });
    } finally {
      setSavingRoom(false);
    }
  };

  const handleSavePin = async (clear = false) => {
    setPinStatus('');
    try {
      const next = clear ? '' : pinInput.trim();
      const res = await api.setPin(next);
      setSavedPin(next);
      setPinInput('');
      setPinStatus(res.pinEnabled ? 'Đã bật khóa PIN' : 'Đã tắt khóa PIN');
      await onRefreshHealth();
    } catch (err) {
      setPinStatus(err instanceof Error ? err.message : 'Không lưu được mã PIN');
    }
  };

  return (
    <aside className="flex h-full w-full flex-col border-l border-[var(--border)] bg-[var(--surface)] lg:w-[320px] lg:shrink-0">
      <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
        <div className="flex items-center gap-1 rounded-lg bg-[var(--surface-subtle)] p-1">
          <button
            type="button"
            onClick={() => setTab('plans')}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] font-medium transition-colors ${
              tab === 'plans'
                ? 'bg-[var(--surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <ClipboardList size={14} strokeWidth={1.5} />
            Kế hoạch
          </button>
          <button
            type="button"
            onClick={() => setTab('connect')}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] font-medium transition-colors ${
              tab === 'connect'
                ? 'bg-[var(--surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Plug size={14} strokeWidth={1.5} />
            Kết nối
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Đóng bảng"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
        >
          <X size={16} strokeWidth={1.5} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'plans' ? (
          <div className="flex flex-col gap-4">
            {/* Room config section */}
            <section className="rounded-xl border border-[var(--border)] p-3">
              <div className="mb-2.5 text-[13px] font-semibold text-[var(--text-primary)]">
                Cấu hình phòng
              </div>
              <div className="flex flex-col gap-2.5">
                <label className="flex flex-col gap-1 text-[12px] text-[var(--text-secondary)]">
                  Thư mục dự án
                  <input aria-label="Thư mục dự án"
                    value={workspacePath}
                    onChange={(e) => setWorkspacePath(e.target.value)}
                    placeholder="Chưa chọn thư mục"
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono-num text-[11.5px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </label>
                <FolderPicker onPick={setWorkspacePath} disabled={Boolean(room.activeAgent)} />
                <label className="flex flex-col gap-1 text-[12px] text-[var(--text-secondary)]">
                  Vai trò Anti
                  <input
                    value={antiRole}
                    onChange={(e) => setAntiRole(e.target.value)}
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[12px] text-[var(--text-secondary)]">
                  Vai trò Codex
                  <input
                    value={codexRole}
                    onChange={(e) => setCodexRole(e.target.value)}
                    className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </label>
                <button
                  type="button"
                  disabled={savingRoom}
                  onClick={() => void saveRoomSettings()}
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[var(--surface-subtle)] text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)]"
                >
                  <Save size={13} strokeWidth={1.5} />
                  {savingRoom ? 'Đang lưu' : 'Lưu cấu hình'}
                </button>
              </div>
            </section>

            {/* Plans list */}
            <section>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                  Danh sách kế hoạch
                </span>
                <span className="font-mono-num text-[11.5px] text-[var(--text-muted)]">
                  {plans.length}
                </span>
              </div>

              {plans.length === 0 ? (
                <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-4 text-center text-[12.5px] text-[var(--text-muted)]">
                  <PastureEmptyArt className="mb-2" />
                  Chưa có thẻ kế hoạch nào
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {plans.map((p) => {
                    const approveCount = p.votes.filter((v) => v.decision === 'approve').length;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onOpenPlanDetail(p)}
                        className="flex w-full flex-col gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left transition-colors hover:bg-[var(--surface-subtle)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-num text-[11px] font-medium text-[var(--text-muted)]">
                            v{p.version}
                          </span>
                          <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                            {PLAN_STATUS_LABEL[p.status]}
                          </span>
                        </div>
                        <div className="text-[13px] font-medium text-[var(--text-primary)]">
                          {p.title}
                        </div>
                        <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                          Đồng ý: {approveCount}/3
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* CLI Status */}
            <section className="rounded-xl border border-[var(--border)] p-3">
              <div className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-primary)]">
                <Terminal size={14} strokeWidth={1.5} />
                CLI trên máy
              </div>
              <div className="flex flex-col gap-2 text-[12.5px]">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">agy (Anti)</span>
                  <span className="font-mono-num flex items-center gap-1.5 text-[12px]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: health?.cli.agy.ok ? 'var(--approve)' : 'var(--reject)',
                      }}
                    />
                    {health?.cli.agy.version || 'Đang kiểm tra'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">codex</span>
                  <span className="font-mono-num flex items-center gap-1.5 text-[12px]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: health?.cli.codex.ok ? 'var(--approve)' : 'var(--reject)',
                      }}
                    />
                    {health?.cli.codex.version || 'Đang kiểm tra'}
                  </span>
                </div>
              </div>
            </section>

            {/* Phone LAN & QR */}
            <section className="rounded-xl border border-[var(--border)] p-3">
              <div className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-primary)]">
                <Smartphone size={14} strokeWidth={1.5} />
                Mở trên điện thoại
              </div>
              {health?.qrDataUrl && (
                <div className="mb-2.5 flex justify-center rounded-lg bg-white p-2">
                  <img src={health.qrDataUrl} alt="Mã QR LAN" className="h-36 w-36" />
                </div>
              )}
              <CopyRow label="Wi-Fi nhà (LAN)" value={health?.primaryLanUrl || 'http://localhost:4310'} />
              <div className="mt-2">
                <CopyRow
                  label="Cloudflare Tunnel (4G/5G)"
                  value={health?.tunnelCommand || 'cloudflared tunnel --url http://localhost:4310'}
                />
              </div>
            </section>

            {/* PIN Lock */}
            <section className="rounded-xl border border-[var(--border)] p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-primary)]">
                  <Lock size={14} strokeWidth={1.5} />
                  Khóa mã PIN
                </div>
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  {health?.pinEnabled ? 'Đang bật' : 'Đang tắt'}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="PIN mới"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  disabled={!pinInput.trim()}
                  onClick={() => void handleSavePin(false)}
                  className="h-8 rounded-lg bg-[var(--accent)] px-3 text-[12px] font-medium text-white disabled:opacity-45"
                >
                  Đặt
                </button>
              </div>
              {health?.pinEnabled && (
                <button
                  type="button"
                  onClick={() => void handleSavePin(true)}
                  className="mt-2 text-[12px] text-[var(--reject)] hover:underline"
                >
                  Tắt khóa PIN
                </button>
              )}
              {pinStatus && <p className="mt-1.5 text-[11.5px] text-[var(--text-secondary)]">{pinStatus}</p>}
            </section>

            {/* MCP Commands */}
            <section className="flex flex-col gap-2">
              <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                Gắn MCP cho phiên ngoài
              </div>
              <CopyRow
                label="Thêm vào Anti (agy)"
                value={health?.mcp.agyCommand || 'agy mcp add warroom -- node mcp/dist/index.js'}
              />
              <CopyRow
                label="Thêm vào Codex"
                value={health?.mcp.codexCommand || 'codex mcp add warroom -- node mcp/dist/index.js'}
              />
            </section>
          </div>
        )}
      </div>
    </aside>
  );
}

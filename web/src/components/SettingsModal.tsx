import { useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Check,
  Copy,
  Lock,
  Moon,
  Palette,
  Plug,
  Smartphone,
  Sun,
} from 'lucide-react';
import { api, setSavedPin, type Profile, type ProfileOptions } from '../lib/api';
import type { AgentId, HealthInfo } from '../types';
import { AvatarBadge } from './FarmIcons';
import { Badge, Button, Modal } from './ui/Primitives';

export type SettingsTab = 'agents' | 'remote' | 'mcp' | 'appearance';

interface SettingsModalProps {
  initialTab?: SettingsTab;
  initialAgent?: AgentId;
  health: HealthInfo | null;
  dark: boolean;
  density: 'comfortable' | 'compact';
  onToggleTheme: (nextDark: boolean) => void;
  onChangeDensity: (next: 'comfortable' | 'compact') => void;
  onRefreshHealth: () => Promise<void>;
  onToast: (tone: 'success' | 'error' | 'info', message: string) => void;
  onClose: () => void;
}

const EFFORT_LABELS: Record<string, string> = {
  none: 'Tắt',
  low: 'Thấp',
  medium: 'Vừa',
  high: 'Cao',
  xhigh: 'Rất cao',
  max: 'Tối đa',
  ultra: 'Ultra',
  plan: 'Chỉ lập kế hoạch',
  'read-only': 'Chỉ đọc',
  'accept-edits': 'Cho phép chỉnh sửa',
  'workspace-write': 'Cho phép sửa trong thư mục dự án',
  auto: 'Tự động (Auto)',
};

function CopyBlock({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-[var(--text-secondary)]">{label}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--accent)] hover:underline"
        >
          {copied ? <Check size={12} strokeWidth={1.75} /> : <Copy size={12} strokeWidth={1.75} />}
          {copied ? 'Đã chép' : 'Sao chép'}
        </button>
      </div>
      <code className="font-mono-num block break-all text-[11.5px] text-[var(--text-primary)]">
        {value}
      </code>
    </div>
  );
}

function AgentConfigCard({
  agent,
  cliStatus,
  onToast,
}: {
  agent: AgentId;
  cliStatus?: { ok: boolean; version: string };
  onToast: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [data, setData] = useState<ProfileOptions | null>(null);
  const [draft, setDraft] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    durationMs?: number;
  } | null>(null);

  const name = agent === 'anti' ? 'Anti' : 'Codex';

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .profile(agent)
      .then((info) => {
        if (!active) return;
        setData(info);
        setDraft(info.profile);
      })
      .catch((err) => {
        if (active) onToast('error', (err as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [agent, onToast]);

  const selected = data?.models.find((m) => m.id === draft?.model);
  const levels = selected?.efforts ?? [];
  const optional = agent === 'codex' || !levels.length || selected?.effortMode === 'flag';
  const valid =
    Boolean(draft && selected) &&
    (levels.includes(draft!.effort) || (optional && !draft!.effort));

  const handleSave = async () => {
    if (!draft || !valid) return;
    setSaving(true);
    try {
      await api.saveProfile(agent, draft);
      onToast('success', `Đã lưu hồ sơ ${name}`);
    } catch (err) {
      onToast('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testAgent(agent);
      if (res.ok) {
        setTestResult({
          ok: true,
          message: `Phản hồi ổn: "${res.reply || 'sẵn sàng'}"`,
          durationMs: res.durationMs,
        });
      } else {
        setTestResult({
          ok: false,
          message: res.error || 'Chưa kết nối được CLI',
          durationMs: res.durationMs,
        });
      }
    } catch (err) {
      setTestResult({ ok: false, message: (err as Error).message });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AvatarBadge sender={agent} size={40} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-bold text-[var(--text-primary)]">{name}</span>
              <Badge tone={cliStatus?.ok ? 'success' : 'danger'}>
                {cliStatus?.ok ? cliStatus.version : 'Chưa tìm thấy CLI'}
              </Badge>
            </div>
            <p className="text-[12px] text-[var(--text-secondary)]">
              Áp dụng từ lượt trả lời kế tiếp cho mọi phòng
            </p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={testing}
          onClick={() => void handleTest()}
        >
          <Activity size={13} strokeWidth={1.75} />
          {testing ? 'Đang thử' : 'Kiểm tra kết nối'}
        </Button>
      </div>

      {testResult && (
        <div
          className={`mb-3 rounded-xl border px-3 py-2 text-[12.5px] ${
            testResult.ok
              ? 'border-[var(--approve)] bg-[var(--approve-soft)] text-[var(--approve)]'
              : 'border-[var(--reject)] bg-[var(--reject-soft)] text-[var(--reject)]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="break-words">{testResult.message}</span>
            {testResult.durationMs != null && (
              <span className="font-mono-num shrink-0 text-[11px] opacity-80">
                {(testResult.durationMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <p className="py-4 text-[13px] text-[var(--text-muted)]">Đang tải danh sách model...</p>
      ) : data && draft ? (
        <div className="flex flex-col gap-3">
          {data.warning && (
            <p className="text-[12px] text-[var(--changes)]">{data.warning}</p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[12.5px] font-semibold text-[var(--text-secondary)]">
              Model
              <select
                value={draft.model}
                onChange={(e) => {
                  const nextModel = data.models.find((m) => m.id === e.target.value)!;
                  const nextEffort = nextModel.efforts.includes(draft.effort)
                    ? draft.effort
                    : agent === 'codex' || nextModel.effortMode === 'flag'
                      ? ''
                      : nextModel.efforts.includes('medium')
                        ? 'medium'
                        : nextModel.efforts[0] || '';
                  setDraft({ ...draft, model: nextModel.id, effort: nextEffort });
                }}
                className="h-9 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[13px] font-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              >
                {!selected && (
                  <option disabled value={draft.model}>
                    {draft.model} (không khả dụng)
                  </option>
                )}
                {data.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[12.5px] font-semibold text-[var(--text-secondary)]">
              Mức suy luận
              <select
                value={draft.effort}
                disabled={!levels.length}
                onChange={(e) => setDraft({ ...draft, effort: e.target.value })}
                className="h-9 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[13px] font-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)] disabled:opacity-50"
              >
                {optional && <option value="">Theo mặc định</option>}
                {levels.map((l) => (
                  <option key={l} value={l}>
                    {EFFORT_LABELS[l] || l} ({l})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1 text-[12.5px] font-semibold text-[var(--text-secondary)]">
            Chế độ khi Đại ca giao việc
            <select
              value={draft.mode}
              onChange={(e) => setDraft({ ...draft, mode: e.target.value })}
              className="h-9 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[13px] font-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            >
              {data.modes.map((m) => (
                <option key={m} value={m}>
                  {EFFORT_LABELS[m] || m}
                </option>
              ))}
            </select>
          </label>

          <div className="mt-1 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
            <button
              type="button"
              onClick={() => setDraft(data.defaults)}
              className="text-[12.5px] font-medium text-[var(--text-secondary)] hover:underline"
            >
              Đặt lại mặc định
            </button>
            <Button
              variant="primary"
              size="sm"
              disabled={!valid || saving}
              onClick={() => void handleSave()}
            >
              {saving ? 'Đang lưu' : `Lưu ${name}`}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const NAV_ITEMS: Array<{ id: SettingsTab; label: string; Icon: typeof Bot }> = [
  { id: 'agents', label: 'Trợ lý & Model', Icon: Bot },
  { id: 'remote', label: 'Điện thoại & PIN', Icon: Smartphone },
  { id: 'mcp', label: 'Kết nối MCP', Icon: Plug },
  { id: 'appearance', label: 'Giao diện', Icon: Palette },
];

export function SettingsModal({
  initialTab = 'agents',
  initialAgent = 'anti',
  health,
  dark,
  density,
  onToggleTheme,
  onChangeDensity,
  onRefreshHealth,
  onToast,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [focusedAgent, setFocusedAgent] = useState<AgentId>(initialAgent);
  const [pinInput, setPinInput] = useState('');

  const handleSavePin = async (clear = false) => {
    try {
      const next = clear ? '' : pinInput.trim();
      const res = await api.setPin(next);
      setSavedPin(next);
      setPinInput('');
      await onRefreshHealth();
      onToast('success', res.pinEnabled ? 'Đã bật khóa mã PIN' : 'Đã tắt khóa mã PIN');
    } catch (err) {
      onToast('error', (err as Error).message);
    }
  };

  return (
    <Modal
      title="Cài đặt CowChat"
      subtitle="Quản lý model, kết nối điện thoại, MCP và hiển thị"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="flex min-h-[420px] flex-col md:flex-row">
        {/* Left Navigation */}
        <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-[var(--border)] bg-[var(--surface-subtle)]/50 p-2 md:w-52 md:flex-col md:border-b-0 md:border-r md:p-3">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex h-9 shrink-0 items-center gap-2 rounded-xl px-3 text-[13px] font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--surface)] text-[var(--accent)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <Icon size={15} strokeWidth={1.75} />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Right Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === 'agents' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFocusedAgent('anti')}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-semibold transition-colors ${
                    focusedAgent === 'anti'
                      ? 'border-[var(--anti)] bg-[var(--anti-bg)] text-[var(--anti)]'
                      : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <AvatarBadge sender="anti" size={18} />
                  Anti (agy)
                </button>
                <button
                  type="button"
                  onClick={() => setFocusedAgent('codex')}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-semibold transition-colors ${
                    focusedAgent === 'codex'
                      ? 'border-[var(--codex)] bg-[var(--codex-bg)] text-[var(--codex)]'
                      : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <AvatarBadge sender="codex" size={18} />
                  Codex
                </button>
              </div>

              <AgentConfigCard
                key={focusedAgent}
                agent={focusedAgent}
                cliStatus={focusedAgent === 'anti' ? health?.cli.agy : health?.cli.codex}
                onToast={onToast}
              />

              <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
                Mẹo: Khi bàn kế hoạch trong chat, cả Anti và Codex luôn chạy ở chế độ chỉ đọc. Quyền sửa file chỉ kích hoạt khi Đại ca đã chốt kế hoạch và bấm Giao việc.
              </p>
            </div>
          )}

          {tab === 'remote' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[auto_1fr]">
                {health?.qrDataUrl && (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border)] bg-white p-3">
                    <img src={health.qrDataUrl} alt="Mã QR LAN" className="h-36 w-36" />
                    <span className="mt-1 text-[11px] font-medium text-[#685745]">
                      Quét bằng điện thoại
                    </span>
                  </div>
                )}
                <div className="flex flex-col justify-center gap-2.5">
                  <CopyBlock
                    label="Mở qua Wi-Fi nhà (LAN)"
                    value={health?.primaryLanUrl || 'http://localhost:4310'}
                  />
                  <CopyBlock
                    label="Mở từ xa bằng Cloudflare Tunnel (4G/5G)"
                    value={health?.tunnelCommand || 'cloudflared tunnel --url http://localhost:4310'}
                  />
                </div>
              </div>

              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[14px] font-bold text-[var(--text-primary)]">
                    <Lock size={15} strokeWidth={1.75} />
                    Khóa mã PIN
                  </div>
                  <Badge tone={health?.pinEnabled ? 'success' : 'neutral'}>
                    {health?.pinEnabled ? 'Đang bật' : 'Đang tắt'}
                  </Badge>
                </div>
                <p className="mb-3 text-[12.5px] text-[var(--text-secondary)]">
                  Bắt buộc bật mã PIN trước khi mở link Cloudflare Tunnel ra ngoài Internet.
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Nhập mã PIN mới"
                    className="h-9 min-w-[160px] flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] outline-none focus:border-[var(--accent)]"
                  />
                  <Button
                    variant="primary"
                    disabled={!pinInput.trim()}
                    onClick={() => void handleSavePin(false)}
                  >
                    Đặt PIN
                  </Button>
                  {health?.pinEnabled && (
                    <Button variant="danger" onClick={() => void handleSavePin(true)}>
                      Tắt khóa
                    </Button>
                  )}
                </div>
              </section>
            </div>
          )}

          {tab === 'mcp' && (
            <div className="flex flex-col gap-3">
              <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                Gắn MCP server khi đại ca muốn các phiên Anti hoặc Codex đang mở bên ngoài (IDE / terminal) tự đọc tin nhắn, gửi đề xuất và bỏ phiếu trực tiếp trong phòng.
              </p>
              <CopyBlock
                label="Thêm vào Anti (agy CLI)"
                value={health?.mcp.agyCommand || 'agy mcp add warroom -- node mcp/dist/index.js'}
              />
              <CopyBlock
                label="Thêm vào Codex (codex CLI)"
                value={health?.mcp.codexCommand || 'codex mcp add warroom -- node mcp/dist/index.js'}
              />
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-[12px] text-[var(--text-secondary)]">
                Các công cụ hỗ trợ: <span className="font-mono-num">chat_list_rooms</span>,{' '}
                <span className="font-mono-num">chat_read_messages</span>,{' '}
                <span className="font-mono-num">chat_send_message</span>,{' '}
                <span className="font-mono-num">chat_propose_plan</span>,{' '}
                <span className="font-mono-num">chat_vote_plan</span>,{' '}
                <span className="font-mono-num">chat_get_plan</span>.
              </div>
            </div>
          )}

          {tab === 'appearance' && (
            <div className="flex flex-col gap-5">
              <section>
                <h3 className="mb-2 text-[13.5px] font-bold text-[var(--text-primary)]">Chế độ nền</h3>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleTheme(false)}
                    className={`flex items-center gap-2.5 rounded-2xl border p-3.5 text-left transition-colors ${
                      !dark
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <Sun size={18} strokeWidth={1.75} />
                    <div>
                      <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                        Đồng cỏ sáng
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)]">Kem ấm, dịu mắt</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleTheme(true)}
                    className={`flex items-center gap-2.5 rounded-2xl border p-3.5 text-left transition-colors ${
                      dark
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <Moon size={18} strokeWidth={1.75} />
                    <div>
                      <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                        Đêm trăng tối
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)]">Gỗ tối, làm đêm</div>
                    </div>
                  </button>
                </div>
              </section>

              <section>
                <h3 className="mb-2 text-[13.5px] font-bold text-[var(--text-primary)]">
                  Mật độ tin nhắn
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onChangeDensity('comfortable')}
                    className={`rounded-2xl border p-3 text-left transition-colors ${
                      density === 'comfortable'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                      Thoải mái
                    </div>
                    <div className="text-[11.5px] text-[var(--text-muted)]">
                      Khoảng thở rộng, dễ đọc
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDensity('compact')}
                    className={`rounded-2xl border p-3 text-left transition-colors ${
                      density === 'compact'
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <div className="text-[13.5px] font-bold text-[var(--text-primary)]">Gọn</div>
                    <div className="text-[11.5px] text-[var(--text-muted)]">
                      Hiện nhiều tin hơn
                    </div>
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

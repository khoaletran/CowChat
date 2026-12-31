import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { api, type Profile, type ProfileOptions } from '../lib/api';
import type { AgentId } from '../types';

const labels: Record<string, string> = {
  none: 'Tắt', low: 'Thấp', medium: 'Vừa', high: 'Cao', xhigh: 'Rất cao', max: 'Tối đa', ultra: 'Ultra',
  plan: 'Chỉ lập kế hoạch', 'read-only': 'Chỉ đọc', 'accept-edits': 'Cho phép chỉnh sửa',
  'workspace-write': 'Cho phép sửa trong thư mục dự án', auto: 'Tự động (Auto)',
};
const field = 'mt-1.5 h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 font-normal focus:outline-2 focus:outline-[var(--accent)]';

export function AgentProfile({ agent, onClose }: { agent: AgentId; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<ProfileOptions>();
  const [draft, setDraft] = useState<Profile>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const name = agent === 'anti' ? 'Anti' : 'Codex';
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    let active = true;
    api.profile(agent).then(info => {
      if (!active) return;
      setData(info);
      setDraft(info.profile);
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; el.close(); };
  }, [agent]);

  const selected = data?.models.find(m => m.id === draft?.model);
  const levels = selected?.efforts ?? [];
  const optional = agent === 'codex' || !levels.length || selected?.effortMode === 'flag';
  const valid = draft && selected && (levels.includes(draft.effort) || (optional && !draft.effort));
  const color = 'var(--' + agent + ')';
  return (
    <dialog ref={dialog} aria-labelledby="profile-heading" onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}
      className="m-auto max-h-[92dvh] w-[min(420px,94vw)] rounded-2xl bg-[var(--surface)] p-5 text-sm text-[var(--text-primary)] shadow-xl backdrop:bg-black/40">
      <header className="mb-5 flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl text-lg font-semibold text-white" style={{ background: color }}>{name[0]}</span>
        <div className="flex-1">
          <h2 id="profile-heading" className="text-base font-semibold">Hồ sơ {name}</h2>
          <p className="text-xs text-[var(--text-secondary)]">Áp dụng từ lượt sau cho mọi phòng</p>
        </div>
        <button aria-label="Đóng" disabled={busy} onClick={onClose} className="rounded-lg p-2 hover:bg-[var(--surface-hover)]"><X size={18}/></button>
      </header>
      {!data && !error && <p role="status">Đang tải danh sách model…</p>}
      {data && draft && <form className="space-y-4" onSubmit={async e => {
        e.preventDefault();
        if (!valid || busy) return;
        setBusy(true);
        setError('');
        try { await api.saveProfile(agent, draft); onClose(); }
        catch (err) { setError((err as Error).message); setBusy(false); }
      }}>
        {data.warning && <p role="status" className="text-[var(--changes)]">{data.warning}</p>}
        <label className="block font-medium">Model
          <select className={field} value={draft.model} disabled={busy} onChange={e => {
            const model = data.models.find(m => m.id === e.target.value)!;
            const effort = model.efforts.includes(draft.effort) ? draft.effort :
              agent === 'codex' || model.effortMode === 'flag' ? '' :
              model.efforts.includes('medium') ? 'medium' : model.efforts[0] || '';
            setDraft({ ...draft, model: model.id, effort });
          }}>
            {!selected && <option disabled value={draft.model}>{draft.model} (không khả dụng)</option>}
            {data.models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label className="block font-medium">Mức suy luận
          <select className={field} value={draft.effort} disabled={busy || !levels.length} onChange={e => setDraft({ ...draft, effort: e.target.value })}>
            {optional && <option value="">Theo mặc định</option>}
            {levels.map(l => <option key={l} value={l}>{labels[l]} ({l})</option>)}
          </select>
        </label>
        <div>
          <label className="block font-medium">Chế độ khi giao việc
            <select className={field} value={draft.mode} disabled={busy} onChange={e => setDraft({ ...draft, mode: e.target.value })}>
              {data.modes.map(m => <option key={m} value={m}>{labels[m]}</option>)}
            </select>
          </label>
          <p className="mt-2 text-xs leading-5 text-[var(--text-secondary)]">Khi thảo luận, {name} chỉ lập kế hoạch và không sửa file.</p>
        </div>
        <footer className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
          <button type="button" disabled={busy} className="py-2 text-[var(--text-secondary)] hover:underline" onClick={() => setDraft(data.defaults)}>Đặt lại mặc định</button>
          <button disabled={busy || !valid} className="rounded-lg bg-[var(--accent)] px-4 py-2.5 font-medium text-white disabled:opacity-50">{busy ? 'Đang lưu…' : 'Lưu hồ sơ'}</button>
        </footer>
      </form>}
      {error && <p role="alert" className="mt-3 text-[var(--reject)]">{error}</p>}
    </dialog>
  );
}


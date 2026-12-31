import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export function BridgeSwitch() {
  const [state, setState] = useState<{enabled:boolean; online:boolean}>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const local = ['localhost','127.0.0.1'].includes(location.hostname);
  useEffect(() => {
    if (!local || busy) return;
    let active = true;
    const refresh = () => api.bridge().then(value => {
      if (active) { setState(value); setError(''); }
    }).catch(e => { if (active) setError(e.message); });
    void refresh();
    const timer = setInterval(refresh, state?.enabled && !state.online ? 2000 : 10000);
    return () => { active = false; clearInterval(timer); };
  }, [local,busy,state?.enabled,state?.online]);
  if (!local) return null;
  return <div className="border-b border-[var(--border)] px-4 py-2.5">
    <button type="button" role="switch" aria-label="Bridge" aria-checked={!!state?.enabled}
      disabled={busy || !state} className="flex w-full items-center justify-between gap-2 text-left disabled:opacity-60"
      onClick={async () => {
        setBusy(true);
        try { setState(await api.bridge(!state?.enabled)); }
        catch(e) { setError((e as Error).message); }
        finally { setBusy(false); }
      }}>
      <span className="text-sm font-semibold">Bridge
        <span className="ml-2 text-xs font-normal text-[var(--text-secondary)]">
          {busy || !state ? 'Đang kiểm tra…' : state.online ? 'Đã kết nối' : state.enabled ? 'Đang kết nối…' : 'Đã tắt'}
        </span>
      </span>
      <span className="flex h-6 w-11 items-center rounded-full p-1" style={{background:state?.enabled?'var(--approve)':'var(--text-muted)'}}>
        <span className={'size-4 rounded-full bg-white shadow transition-transform '+(state?.enabled?'translate-x-5':'')} />
      </span>
    </button>
    <p className="mt-1 text-xs text-[var(--text-secondary)]">{error || 'Truy cập từ điện thoại qua Cloudflare'}</p>
  </div>;
}

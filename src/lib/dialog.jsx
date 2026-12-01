// In-app confirm/alert. window.confirm() is silently blocked in some iPhone
// web views (home-screen apps, in-app browsers), so buttons looked dead.
import { useEffect, useState } from 'react';
let push = null;
const queue = [];
function open(d) { return new Promise((resolve) => { const item = { ...d, resolve }; push ? push(item) : queue.push(item); }); }
export const ask = (text, opts = {}) => open({ kind: 'confirm', text, ...opts });
export const notify = (text) => open({ kind: 'alert', text });

export function Dialogs() {
  const [d, setD] = useState(null);
  useEffect(() => { push = setD; if (queue.length) setD(queue.shift()); return () => { push = null; }; }, []);
  if (!d) return null;
  const done = (v) => { d.resolve(v); setD(queue.shift() || null); };
  return (
    <div className="sheet-bg" style={{ alignItems: 'center', zIndex: 100 }} onClick={() => done(false)}>
      <div className="card" style={{ background: '#fff', width: 'calc(100% - 40px)', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 16, padding: 20 }} onClick={(e) => e.stopPropagation()}>
        <div className="t" style={{ fontSize: 16, lineHeight: 1.7, whiteSpace: 'pre-line' }}>{d.text}</div>
        {d.kind === 'confirm' ? (
          <div className="row" style={{ gap: 10 }}>
            <button className="btn o" style={{ flex: 1 }} onClick={() => done(false)}>إلغاء</button>
            <button className={'btn ' + (d.danger ? 'r' : 'l')} style={{ flex: 1 }} onClick={() => done(true)}>{d.ok || 'تأكيد'}</button>
          </div>
        ) : <button className="btn l" onClick={() => done(true)}>تمام</button>}
      </div>
    </div>
  );
}

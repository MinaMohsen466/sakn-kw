import { useState } from 'react';
import { Icon } from '../lib/icons';
import { Crystal } from '../lib/ui';
import { signOut } from '../lib/push';

// Shown after joining with an invite link, until a house admin approves the request.
export default function Waiting({ onRefresh }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="app nonav">
      <div className="auth-top">
        <Crystal size={200} style={{ left: -85, top: 40, transform: 'rotate(-16deg)' }} />
        <Crystal kind="gem2" size={100} style={{ right: -30, top: 170, transform: 'rotate(18deg)', opacity: 0.8 }} />
        <div className="logo"><Icon n="lock" /></div>
        <div className="big" style={{ fontSize: 28 }}>طلبك وصل للمشرف</div>
        <div className="sub" style={{ fontSize: 14, marginTop: 6, color: 'rgba(255,255,255,.8)', whiteSpace: 'normal', padding: '0 24px', lineHeight: 1.6 }}>أول ما يوافق عليك مشرف السكن، تقدر تدخل وتشوف كل شي</div>
      </div>
      <div className="card auth-card">
        <div className="banner info"><Icon n="users" />للحماية، ما أحد يدخل السكن ويشوف الحسابات والدردشة إلا بموافقة المشرف.</div>
        <button className="btn l" disabled={busy} onClick={async () => { setBusy(true); await onRefresh(); setBusy(false); }}><Icon n="refresh" />{busy ? '...' : 'تحديث'}</button>
        <button type="button" className="link" onClick={signOut}>تسجيل خروج</button>
      </div>
    </div>
  );
}

import { ask, notify } from '../lib/dialog';
import { useEffect, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { shortDate } from '../lib/money';
import { Header, Icon, Sheet, waLink } from '../lib/ui';
import { signedUrl, uploadDoc, uploadErrorText } from '../lib/receipts';

const kb = (b) => !b ? '' : b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const isImg = (d) => (d.mime || '').startsWith('image/');
const isPdf = (d) => d.mime === 'application/pdf' || /\.pdf$/i.test(d.path);

export default function Docs() {
  const { house, me, isAdmin, nameOf, can } = useHouse();
  const canUp = can('upload_docs');
  const [docs, setDocs] = useState(null);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(null);
  const [q, setQ] = useState('');
  const load = async () => { const { data } = await supabase.from('house_docs').select('*').eq('house_id', house.id).order('created_at', { ascending: false }); setDocs(data || []); };
  useEffect(() => { load(); }, [house.id]);
  const list = (docs || []).filter((d) => !q || d.title.includes(q));

  return (
    <>
      <Header title="أوراق السكن" icon="archive" sub="العقد، البطاقات، الفواتير الرسمية..." onBack={() => history.back()} right={canUp && <button className="ic icl" onClick={() => setAdding(true)} aria-label="رفع ورقة"><Icon n="plus" /></button>} />
      <div className="content">
        {canUp && <button className="card row pick" onClick={() => setAdding(true)}>
          <div className="row" style={{ gap: 12 }}><div className="ico hl"><Icon n="plus" /></div><div style={{ textAlign: 'right' }}><div className="t">رفع ورقة جديدة</div><div className="s">صورة أو PDF، تقدر تطبعها أي وقت</div></div></div>
        </button>}
        {(docs || []).length > 4 && <div style={{ position: 'relative' }}><input className="inp" placeholder="بحث" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingRight: 44 }} /><span style={{ position: 'absolute', right: 14, top: 15, color: 'var(--muted)' }}><Icon n="search" size={20} /></span></div>}
        {docs && <div className="card" style={{ padding: '6px 16px' }}>
          {list.map((d) => (
            <button className="li" key={d.id} style={{ width: '100%', textAlign: 'right' }} onClick={() => setOpen(d)}>
              <div className="ico"><Icon n={isImg(d) ? 'camera' : 'file'} /></div>
              <div className="grow"><div className="t">{d.title}</div><div className="s">{nameOf(d.uploaded_by)} · {shortDate(d.created_at)}{d.size_bytes ? ' · ' + kb(d.size_bytes) : ''}</div></div>
              <span className="s"><Icon n="chevL" /></span>
            </button>
          ))}
          {!list.length && <div className="empty"><Icon n="archive" /><div>{canUp ? 'ما في أوراق بعد. ارفع عقد الإيجار أو أي ورقة يحتاجها السكن.' : 'ما في أوراق بعد. مدير السكن يرفعها هنا.'}</div></div>}
        </div>}
      </div>
      {adding && <AddDoc house={house} onClose={() => setAdding(false)} onDone={() => { setAdding(false); load(); }} />}
      {open && <DocSheet d={open} canDelete={open.uploaded_by === me.user_id || isAdmin} nameOf={nameOf} onClose={() => setOpen(null)} onDeleted={() => { setOpen(null); load(); }} />}
    </>
  );
}

function AddDoc({ house, onClose, onDone }) {
  const [file, setFile] = useState(null); const [title, setTitle] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function save() {
    setErr('');
    if (!file) return setErr('اختر الملف');
    if (file.size > 20 * 1048576) return setErr('الملف أكبر من 20 ميجا');
    setBusy(true);
    try {
      const path = await uploadDoc(house.id, file);
      const { error } = await supabase.from('house_docs').insert({ house_id: house.id, title: title.trim() || file.name.replace(/\.[^.]+$/, ''), path, mime: file.type || null, size_bytes: file.size });
      if (error) throw error;
      onDone();
    } catch (e) { setErr(uploadErrorText(e)); setBusy(false); }
  }
  return (
    <Sheet title="رفع ورقة" onClose={onClose}>
      <label className="card row pick">
        <div className="row" style={{ gap: 10 }}>
          <div className="receipt"><Icon n={file ? 'check' : 'file'} /></div>
          <div><div className="t">{file ? file.name : 'اختر ملف'}</div><div className="s">{file ? 'اضغط للتغيير' : 'PDF أو صورة، حتى 20 ميجا'}</div></div>
        </div>
        <input type="file" accept="image/*,application/pdf,.doc,.docx" hidden onChange={(e) => { const f = e.target.files[0]; if (f) { setFile(f); if (!title) setTitle(f.name.replace(/\.[^.]+$/, '')); } }} />
      </label>
      <div><span className="lbl">اسم الورقة</span><input className="inp" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً: عقد الإيجار 2026" /></div>
      {err && <div className="err">{err}</div>}
      <button className="btn l" disabled={busy} onClick={save}>{busy ? 'جاري الرفع...' : 'حفظ'}</button>
    </Sheet>
  );
}

function DocSheet({ d, canDelete, nameOf, onClose, onDeleted }) {
  const [url, setUrl] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { signedUrl(d.path).then(setUrl).catch(() => setErr('تعذر فتح الملف')); }, [d.path]);
  function print() {
    if (!url) return;
    if (isImg(d)) {
      const w = window.open('', '_blank'); if (!w) return;
      w.document.write(`<!doctype html><title>${d.title.replace(/</g, '')}</title><style>body{margin:0}img{width:100%}@page{margin:10mm}</style><img src="${url}" onload="setTimeout(()=>print(),200)">`);
      w.document.close();
    } else window.open(url, '_blank');
  }
  async function share() {
    setErr('');
    try {
      const blob = await (await fetch(url)).blob();
      const ext = (d.path.split('.').pop() || '').toLowerCase();
      const file = new File([blob], `${d.title}.${ext}`, { type: d.mime || blob.type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: d.title }); return; }
    } catch (e) { if (e?.name === 'AbortError') return; }
    // fallback: a link valid for 7 days, sent on WhatsApp
    try {
      const link = await supabase.storage.from('receipts').createSignedUrl(d.path, 604800);
      if (link.error) throw link.error;
      window.open(waLink(`${d.title}\n${link.data.signedUrl}\n(الرابط صالح 7 أيام)`), '_blank');
    } catch { setErr('تعذرت المشاركة'); }
  }
  async function download() { try { location.href = await signedUrl(d.path, { download: d.title }); } catch { setErr('تعذر التحميل'); } }
  async function del() {
    if (!await ask(`حذف "${d.title}"؟ ما يمكن استرجاعه.`, { danger: true, ok: 'حذف' })) return;
    await supabase.storage.from('receipts').remove([d.path]);
    const { error } = await supabase.from('house_docs').delete().eq('id', d.id);
    error ? setErr(error.message) : onDeleted();
  }
  return (
    <Sheet title={d.title} onClose={onClose}>
      <div className="s">رفعها {nameOf(d.uploaded_by)} · {shortDate(d.created_at)}{d.size_bytes ? ' · ' + kb(d.size_bytes) : ''}</div>
      {url && isImg(d) && <img src={url} alt={d.title} style={{ width: '100%', borderRadius: 'var(--r2)', background: '#fff' }} />}
      {url && isPdf(d) && <iframe src={url} title={d.title} style={{ width: '100%', height: 360, border: 0, borderRadius: 'var(--r2)', background: '#fff' }} />}
      {err && <div className="err">{err}</div>}
      <div className="row" style={{ gap: 10 }}>
        <button className="btn l" style={{ flex: 1 }} disabled={!url} onClick={print}><Icon n="file" />{isImg(d) ? 'طباعة' : 'فتح وطباعة'}</button>
        <button className="btn o" style={{ flex: 1 }} disabled={!url} onClick={share}><Icon n="share" />مشاركة</button>
      </div>
      <button className="btn o" disabled={!url} onClick={download}><Icon n="download" />تحميل</button>
      {canDelete && <button className="btn o" style={{ color: 'var(--red)' }} onClick={del}><Icon n="trash" />حذف</button>}
    </Sheet>
  );
}

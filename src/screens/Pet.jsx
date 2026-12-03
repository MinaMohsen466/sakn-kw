import { useEffect, useState } from 'react';
import { useHouse, go } from '../App';
import { supabase } from '../lib/supabase';
import { ask, notify } from '../lib/dialog';
import { Header, Icon, Sheet } from '../lib/ui';
import { PetIcon, PET_KIND_ICON } from '../lib/peticons';
import { Cat, CatFace, COLORS, mood, moodOf, myPet, petAction, since, sleeping, stats, toggleWear, usePets, wearFor } from '../lib/pets';

// My cat (or the house cat): care, clothes, visits.
export default function Pet() {
  const { house, me, nameOf, active, isOwner, reload: reloadHouse } = useHouse();
  const [pets, reload] = usePets(house);
  const [events, setEvents] = useState([]);
  const [closet, setCloset] = useState(false);
  const [busy, setBusy] = useState('');
  const [say, setSay] = useState('');
  const [sayPet, setSayPet] = useState(null);
  const [scene, setScene] = useState(null); // feed | play | bath | sleep, for a few seconds
  const loadEvents = () => supabase.from('pet_events').select('*').eq('house_id', house.id).order('created_at', { ascending: false }).limit(12).then(({ data }) => setEvents(data || []));
  useEffect(() => { if (house.pets_mode !== 'off') loadEvents(); }, [house.id, pets]);

  if (!house.pets_mode || house.pets_mode === 'off') return (
    <><Header title="القطط" icon="paw" onBack={() => history.back()} />
      <div className="content"><div className="card empty"><Icon n="paw" /><div>القطط مو مفعّلة في هالسكن.{isOwner ? <><br />تقدر تفعّلها من <a className="link" href="#/admin">لوحة الأدمن</a>.</> : <><br />اطلب من الأدمن يفعّلها.</>}</div></div></div></>
  );
  if (!pets) return <><Header title="القطط" icon="paw" onBack={() => history.back()} /><div className="content"><div className="card empty">…</div></div></>;

  // drop the cat for me: "each" = un-adopt (deleted), "house" = hide the shared cat just for me
  async function setOff(off, p) {
    if (off && !await ask(house.pets_mode === 'house'
      ? `تخفي ${p ? p.name : 'القطّة'} عندك؟ ما راح تشوفها في الرئيسية ولا تقدر تهتم فيها، وباقي السكن يشوفونها عادي. تقدر ترجعها من هنا بأي وقت.`
      : `تلغي تبنّي ${p.name}؟ بتختفي نهائياً وتنمسح أخبارها، وأي قطّة عندك زيارة ترجع لبيتها. تقدر تتبنّى قطّة جديدة بعدين.`, { danger: true, ok: house.pets_mode === 'house' ? 'أخفيها' : 'ألغِ التبنّي' })) return;
    setBusy('off');
    const { error } = await supabase.rpc('pet_off', { p_house: house.id, p_off: off });
    setBusy('');
    if (error) { notify('ما قدرنا نكمّل، جرّب مرة ثانية'); return; }
    if (off && house.pets_mode === 'each') notify(`تم. ${p.name} ما عادت قطّتك`);
    await Promise.all([reload(), reloadHouse()]);
  }

  const offHere = house.pets_mode === 'house' && me.pet_off;
  if (offHere) return <><Header title="القطط" icon="paw" onBack={() => history.back()} />
    <div className="content"><div className="card empty"><Icon n="eye" /><div>قطّة السكن مخفية عندك.<br />ما تطلع لك في الرئيسية، وباقي السكن يشوفونها عادي.</div>
      <button className="btn l" style={{ marginTop: 12 }} disabled={!!busy} onClick={() => setOff(false)}><Icon n="paw" />رجّع القطّة</button></div></div></>;

  const pet = myPet(house, pets, me.user_id);
  if (!pet) return <><Header title="تبنّى قطّتك" icon="paw" onBack={() => history.back()} /><div className="content"><Adopt house={house} me={me} onDone={reload} />
    {house.pets_mode === 'house' && <button className="btn o pet-off" disabled={!!busy} onClick={() => setOff(true)}><Icon n="eye" />ما أبي قطّة، خفّها عني</button>}</div></>;

  const petName = (id) => pets.find((x) => x.id === id)?.name || '';
  const guests = pets.filter((x) => x.visiting === me.user_id && x.id !== pet.id);
  const away = pet.visiting && house.pets_mode === 'each';
  const host = away ? pets.find((x) => x.owner === pet.visiting) : null;
  const s = stats(pet);
  const asleep = sleeping(pet);

  async function act(kind, target = pet, hostId) {
    if ((target === pet && ['feed', 'play', 'bath', 'sleep'].includes(kind)) || ['together', 'share', 'fight', 'makeup'].includes(kind)) { setScene({ k: kind, at: Date.now() }); setTimeout(() => setScene((x) => (x && Date.now() - x.at >= 5900 ? null : x)), 6000); }
    setBusy(kind + target.id);
    try { const note = await petAction(target, kind, hostId); setSay(`${target.name} ${note}`); setSayPet(target); await reload(); }
    catch (e) { notify(e.message === 'host has no cat' ? 'ما عنده قطّة بعد' : e.message); }
    setBusy('');
  }
  async function visit(m) {
    if (!await ask(`ترسل طلب زيارة لـ${nameOf(m.user_id)}؟ ${pet.name} تروح لما يوافق.`)) return;
    act('visit', pet, m.user_id);
  }

  return (
    <>
      <Header title={pet.name} icon="paw" sub={house.pets_mode === 'house' ? 'قطّة السكن' : 'قطّتك'} onBack={() => history.back()}
        right={<button className="ic icl" onClick={() => setCloset(true)} aria-label="الدولاب"><PetIcon n="closet" size={26} /></button>} />
      <div className="content">
        <div className="pet-room">
          <div className="pet-win" /><div className="pet-floor" />
          {away ? (
            // she is not home: an empty room with a note on the door and one clear way to bring her back
            <div className="pet-away">
              <span className="pa-sign"><Icon n="door" />في زيارة</span>
              <span className="pa-ghost"><Cat pet={pet} w={92} /></span>
              <b>{pet.name} عند {nameOf(pet.visiting)}{pet.visit_at ? ` · ${since(pet.visit_at)}` : ''}</b>
              <button className="btn l" disabled={!!busy} onClick={() => act('return')}><Icon n="home" />رجّع {pet.name} البيت</button>
            </div>
          ) : (
            <Room pet={pet} guests={guests} asleep={asleep} s={s} scene={scene?.k} sceneAt={scene?.at} />
          )}
          {(!away || say) && <div className="pet-say"><CatFace pet={say && sayPet ? sayPet : pet} expr={say ? 'happy' : moodOf(pet)[1]} />{say || mood(pet)}</div>}
        </div>

        {pet.visit_req && !away && <div className="card pet-req">
          <CatFace pet={pet} expr="happy" size={40} />
          <div className="grow"><div className="t">طلبت زيارة عند {nameOf(pet.visit_req)}</div><div className="s">تنتظر موافقته</div></div>
          <button className="btn o sm" style={{ width: 'auto', padding: '0 12px' }} disabled={!!busy} onClick={() => act('cancel')}>إلغاء</button>
        </div>}
        {pets.filter((x) => x.visit_req === me.user_id).map((x) => (
          <div className="card pet-req in" key={x.id}>
            <CatFace pet={x} expr="love" size={44} />
            <div className="grow"><div className="t">{x.name} تبي تزورك</div><div className="s">قطّة {nameOf(x.owner)}{pet ? ` · تلعب مع ${pet.name}` : ''}</div></div>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn l sm" style={{ width: 'auto', padding: '0 14px' }} disabled={!!busy} onClick={() => act('accept', x)}><Icon n="check" />موافق</button>
              <button className="btn o sm" style={{ width: 'auto', padding: '0 12px', color: 'var(--red)' }} disabled={!!busy} onClick={() => act('decline', x)}>لا</button>
            </div>
          </div>
        ))}
        {away && host && <>
          <div className="sec">{pet.name} و{host.name} عند {nameOf(pet.visiting)}</div>
          <Together pet={pet} other={host} busy={busy} act={act} />
        </>}

        {!away && <>
          <div className="card pet-rings">
            <Ring icon="food" label="الشبع" v={s.food} c="#F2A65A" />
            <Ring icon="play" label="السعادة" v={s.fun} c="#1F9D63" />
            <Ring icon="bath" label="النظافة" v={s.clean} c="#4C9BD6" />
          </div>
          <div className="pet-acts">
            {[['feed', 'food', 'أكّل'], ['play', 'play', 'العب'], ['bath', 'bath', 'نظّف'], ['sleep', 'sleep', 'نوّم']].map(([k, i, l]) => (
              <button key={k} className={busy === k + pet.id ? 'on' : ''} disabled={!!busy} onClick={() => act(k)}><PetIcon n={i} size={34} />{l}</button>
            ))}
          </div>
        </>}

        {guests.map((g) => <div key={g.id}>
          <div className="sec">{g.name} عندك زيارة ({nameOf(g.owner)})<button className="link" disabled={!!busy} onClick={() => act('return', g)}>رجّعها لبيتها</button></div>
          {pet && <Together pet={g} other={pet} busy={busy} act={act} />}
        </div>)}

        {house.pets_mode === 'each' && <>
          <div className="sec">قطط السكن</div>
          <div className="card" style={{ padding: '4px 14px' }}>
            {active.filter((m) => m.user_id !== me.user_id).map((m) => {
              const p = pets.find((x) => x.owner === m.user_id);
              return (
                <div className="li" key={m.user_id}>
                  <span className="pet-mini">{p ? <Cat pet={p} w={44} /> : <PetIcon n="paw" size={24} />}</span>
                  <div className="grow"><div className="t">{p ? p.name : 'ما عنده قطّة'}</div><div className="s">{m.display_name}{p?.visiting ? ` · في زيارة ${p.visiting === me.user_id ? 'عندك' : 'عند ' + nameOf(p.visiting)}` : p && sleeping(p) ? ' · نايمة' : ''}</div></div>
                  {house.pets_visits && !away && <button className="btn o sm pet-visit" disabled={!!busy || !!pet.visit_req} onClick={() => visit(m)}><PetIcon n="visit" size={20} />زيارة</button>}
                </div>
              );
            })}
            {active.length < 2 && <div className="empty">ما في أحد ثاني بالسكن</div>}
          </div>
        </>}

        {events.length > 0 && <>
          <div className="sec">آخر الأخبار</div>
          <div className="card" style={{ padding: '4px 14px' }}>
            {events.map((e) => (
              <div className="li" key={e.id}>
                <div className="ico pet-ev"><PetIcon n={PET_KIND_ICON[e.kind]} size={26} /></div>
                <div className="grow"><div className="t">{petName(e.pet_id)}{e.other_pet && ['together', 'fight', 'share', 'makeup'].includes(e.kind) ? ` و${petName(e.other_pet)}` : ''} {e.note}{e.other_pet && ['visit', 'accept'].includes(e.kind) ? ` عند ${petName(e.other_pet)}` : ''}</div><div className="s">{nameOf(e.actor)} · {new Date(e.created_at).toLocaleTimeString('ar-KW', { hour: 'numeric', minute: '2-digit' })}</div></div>
              </div>
            ))}
          </div>
        </>}

        <button className="btn o pet-off" disabled={!!busy} onClick={() => setOff(true, pet)}>
          <Icon n={house.pets_mode === 'house' ? 'eye' : 'trash'} />{house.pets_mode === 'house' ? 'أخفِ القطّة عندي' : `إلغاء تبنّي ${pet.name}`}
        </button>
      </div>
      {closet && <Closet pet={pet} onClose={() => setCloset(false)} onSaved={reload} />}
    </>
  );
}

function Ring({ icon, label, v, c }) {
  return (
    <div className="pet-ring">
      <div className="pet-ring-c" style={{ background: `conic-gradient(${c} ${v * 3.6}deg, rgba(14,59,46,.08) 0)` }}><span><PetIcon n={icon} size={28} /></span></div>
      <b>{v}%</b><small>{label}</small>
    </div>
  );
}

function Together({ pet, other, busy, act }) {
  return (
    <div className="pet-acts">
      {[['together', 'play', 'العبوا'], ['share', 'food', 'أكّلهم'], ['fight', 'fight', 'هواش'], ['makeup', 'makeup', 'صالحهم']].map(([k, i, l]) => (
        <button key={k} className={busy === k + pet.id ? 'on' : ''} disabled={!!busy} onClick={() => act(k, pet)}><PetIcon n={i} size={34} />{l}</button>
      ))}
    </div>
  );
}

function Looks({ v, set }) {
  const items = wearFor(v.style);
  return <>
    <div className="pet-preview"><Cat pet={v} w={130} happy /></div>
    <div className="seg"><button className={v.style === 'cute' ? 'on' : ''} onClick={() => set({ ...v, style: 'cute', wear: v.wear.filter((k) => wearFor('cute').some((w) => w.k === k)) })}>كيوت</button><button className={v.style === 'ghost' ? 'on' : ''} onClick={() => set({ ...v, style: 'ghost', wear: v.wear.filter((k) => wearFor('ghost').some((w) => w.k === k)) })}>القطّ الشبح</button></div>
    {v.style === 'cute' && <div><span className="lbl">اللون</span><div className="chips">{COLORS.map(([k, l, c]) => <button key={k} className={'chip' + (v.color === k ? ' on' : '')} onClick={() => set({ ...v, color: k })}><span className="pet-dot" style={{ background: c }} />{l}</button>)}</div></div>}
    <div><span className="lbl">الملابس</span><div className="pet-wear">{items.map((w) => (
      <button key={w.k} className={v.wear.includes(w.k) ? 'on' : ''} onClick={() => set({ ...v, wear: toggleWear(v.wear, w.k) })}><Cat pet={{ ...v, wear: [w.k] }} w={54} />{w.l}</button>
    ))}</div></div>
  </>;
}

function Adopt({ house, me, onDone }) {
  const [v, set] = useState({ name: '', style: 'cute', color: 'orange', wear: [] });
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!v.name.trim()) return notify('سمّ قطّتك');
    setBusy(true);
    const { error } = await supabase.from('pets').insert({ house_id: house.id, owner: house.pets_mode === 'house' ? null : me.user_id, name: v.name.trim(), style: v.style, color: v.color, wear: v.wear });
    setBusy(false);
    if (error) return notify(error.message);
    onDone();
  }
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="banner info"><Icon n="paw" />{house.pets_mode === 'house' ? 'قطّة وحدة للسكن كله، والكل يهتم فيها.' : 'كل واحد له قطّته. اختار شكلها وسمّها.'}</div>
      <input className="inp" placeholder="اسمها، مثلاً بسبوسة" value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} maxLength={30} />
      <Looks v={v} set={set} />
      <button className="btn l" disabled={busy} onClick={save}><Icon n="paw" />تبنّاها</button>
    </div>
  );
}

function Closet({ pet, onClose, onSaved }) {
  const [v, set] = useState({ name: pet.name, style: pet.style, color: pet.color, wear: pet.wear || [] });
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!v.name.trim()) return notify('سمّ قطّتك');
    setBusy(true);
    const { error } = await supabase.from('pets').update({ name: v.name.trim(), style: v.style, color: v.color, wear: v.wear }).eq('id', pet.id);
    setBusy(false);
    if (error) return notify(error.message);
    onSaved(); onClose();
  }
  return (
    <Sheet title="الدولاب" onClose={onClose}>
      <div className="col" style={{ gap: 14 }}>
        <input className="inp" value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} maxLength={30} />
        <Looks v={v} set={set} />
        <button className="btn l" disabled={busy} onClick={save}><Icon n="check" />حفظ</button>
      </div>
    </Sheet>
  );
}

// the room: bed, bowl and toy; the cat walks to each one for its action
function Room({ pet, guests, asleep, s, scene, sceneAt }) {
  const ghost = pet.style === 'ghost';
  const fedRecently = pet.fed_at && Date.now() - new Date(pet.fed_at) < 3 * 36e5;
  const [bowl, setBowl] = useState(fedRecently ? 'crumbs' : 'empty');
  const [phase, setPhase] = useState('idle'); // walk -> do
  useEffect(() => {
    if (!scene) { setPhase('idle'); return; }
    setPhase(scene === 'bath' ? 'do' : 'walk');
    const t = [];
    if (scene === 'feed' || (scene === 'share' && guests.length)) { t.push(setTimeout(() => setBowl('full'), 150)); t.push(setTimeout(() => setBowl('half'), 3400)); t.push(setTimeout(() => setBowl('crumbs'), 5000)); }
    t.push(setTimeout(() => setPhase('do'), 1300));
    return () => t.forEach(clearTimeout);
  }, [sceneAt]);
  const k = scene || (asleep ? 'sleep' : 'idle');
  const inBed = k === 'sleep' && (phase === 'do' || !scene);
  const doing = phase === 'do' || !scene;
  const g = guests[0];
  const pair = !!g && ['together', 'share', 'fight', 'makeup'].includes(k);
  const pairExpr = { together: 'laugh', share: 'happy', fight: 'angry', makeup: 'love' };
  const at = g ? { idle: '58%', together: '56%', share: '168px', fight: '52%', makeup: '55%', feed: '150px', play: '58%', bath: '58%', sleep: 'calc(100% - 82px)' }[k]
    : { idle: '44%', feed: '122px', play: '46%', bath: '44%', sleep: 'calc(100% - 82px)' }[k];
  const gAt = { together: '30%', share: '92px', fight: '48%', makeup: '39%' }[pair ? k : ''] || '28%';
  const w = g ? 96 : ghost ? 104 : 116;
  return (
    <div className="pet-stage2">
      <div className="pet-bed"><svg viewBox="0 0 150 70" width="150"><ellipse cx="75" cy="64" rx="70" ry="5" fill="#0E3B2E" opacity=".12"/><path d="M8 40 C8 14 142 14 142 40 L142 46 L8 46Z" fill="#145240"/><ellipse cx="75" cy="40" rx="60" ry="14" fill="#DDF5A8"/><ellipse cx="75" cy="38" rx="48" ry="9" fill="#C6F36B" opacity=".7"/></svg></div>
      <div className={'pet-bowl ' + bowl}>
        {(scene === 'feed' || (scene === 'share' && g)) && <div className="pet-kibbles">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ '--i': i }} />)}</div>}
        <svg viewBox="0 0 70 34" width="70"><ellipse cx="35" cy="31" rx="32" ry="3" fill="#0E3B2E" opacity=".12"/>
          <g className="food"><ellipse cx="35" cy="10" rx="25" ry="6" fill="#B9773E"/><circle cx="24" cy="8" r="3.4" fill="#8E5527"/><circle cx="33" cy="6" r="3.4" fill="#C98A4B"/><circle cx="42" cy="8" r="3.4" fill="#8E5527"/><circle cx="30" cy="11" r="3" fill="#A86A33"/><circle cx="46" cy="11" r="3" fill="#C98A4B"/></g>
          <g className="crumbs"><circle cx="28" cy="11" r="2.2" fill="#8E5527"/><circle cx="40" cy="12" r="2" fill="#B9773E"/></g>
          <path d="M5 10 h60 l-6 18 c-1 3 -3 4 -6 4 H17 c-3 0 -5 -1 -6 -4z" fill="#0E3B2E"/><ellipse cx="35" cy="10" rx="30" ry="6" fill="none" stroke="#1F6B52" stroke-width="3"/><path d="M28 21 a2 2 0 1 0 .1 0 M35 18.5 a1.6 1.6 0 1 0 .1 0 M42 21 a2 2 0 1 0 .1 0" fill="#C6F36B"/><circle cx="35" cy="24" r="3" fill="#C6F36B"/></svg>
      </div>
      {!ghost && !(pair && k === 'fight' && doing) && <div className={'pet-ball' + ((k === 'play' || (pair && k === 'together')) && doing ? ' roll' : '')}><svg viewBox="0 0 34 34" width="32"><circle cx="17" cy="17" r="15" fill="#C6F36B" stroke="#0E3B2E" stroke-width="2"/><path d="M4 12 C12 15 22 15 30 11 M5 23 C13 19 22 20 30 24" stroke="#0E3B2E" stroke-width="2" fill="none"/></svg></div>}
      {g && (pair && k === 'fight' && doing ? null : (
        <div className={'pet-actor g ' + (pair ? k : 'idle') + (doing ? ' doing' : ' walking')} style={{ left: gAt }}>
          <Cat pet={g} w={92} mirror expr={pair && doing ? pairExpr[k] : undefined} happy={!pair} wave={k === 'together' && doing && g.style !== 'ghost'} />
        </div>
      ))}
      {guests.slice(1).map((x, i) => <div key={x.id} className="pet-guest" style={{ left: 18 + i * 14 + '%' }}><Cat pet={x} w={80} mirror /></div>)}
      {pair && k === 'fight' && doing ? null : (
        <div className={'pet-actor me ' + k + (doing ? ' doing' : ' walking') + (inBed ? ' inbed' : '')} style={{ left: at }}>
          {inBed && !ghost ? <Cat pet={pet} w={w * 0.95} pose="loaf" closed />
            : <Cat pet={pet} w={w} pose="sit" closed={inBed} expr={pair && doing ? pairExpr[k] : undefined} happy={k === 'play' || (s.food > 70 && s.fun > 70)} wave={(k === 'play' || k === 'together') && doing && !ghost} hold={ghost && (k === 'play' || k === 'together') && doing ? 'phone' : null} />}
          {k === 'bath' && doing && <div className="pet-bubbles">{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} style={{ '--i': i }} />)}</div>}
          {inBed && <span className="pet-zz">z<small>z</small></span>}
        </div>
      )}
      {pair && k === 'fight' && doing && (
        <div className="pet-fight">
          <svg className="cloud" viewBox="0 0 200 130" width="190"><path d="M40 110 C10 110 6 76 30 68 C24 40 58 28 74 44 C82 16 124 14 132 40 C152 26 184 40 176 66 C198 74 194 110 166 110Z" fill="#fff" stroke="#0E3B2E" stroke-width="3"/><path d="M60 80 l10 -6 M140 74 l8 8 M100 60 l0 -10 M76 96 l-8 6 M128 98 l10 4" stroke="#0E3B2E" stroke-width="3" stroke-linecap="round"/></svg>
          <span className="pf-a"><CatFace pet={g} expr="angry" size={46} /></span>
          <span className="pf-b"><CatFace pet={pet} expr="angry" size={46} /></span>
          <i className="pf-s s1">✦</i><i className="pf-s s2">✦</i><i className="pf-s s3">✦</i>
        </div>
      )}
      {pair && k === 'makeup' && doing && <span className="pet-hearts room"><i>💚</i><i>💚</i><i>💚</i></span>}
      <div className="pet-bed front"><svg viewBox="0 0 150 70" width="150"><path d="M4 42 C4 30 146 30 146 42 L142 58 C140 64 132 66 124 66 H26 C18 66 10 64 8 58Z" fill="#1B6B52" stroke="#0E3B2E" stroke-width="2.4"/><path d="M14 46 C40 52 110 52 136 46" stroke="#C6F36B" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/></svg></div>
    </div>
  );
}

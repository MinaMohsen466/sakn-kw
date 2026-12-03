// House cats: shared helpers, the <Cat> drawing, and loading pets for the current house.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { cuteBack, cuteCat, ghostCat } from './catart';

export const COLORS = [['orange', 'برتقالية', '#F7A957'], ['calico', 'كاليكو', '#F2A65A'], ['grey', 'رمادية', '#A9B1BB'], ['black', 'سوداء', '#3B3B44']];
// clothes, one per slot
export const WEAR = [
  { k: 'hoodie', l: 'هودي سكني', slot: 'body' },
  { k: 'dishdasha', l: 'دشداشة', slot: 'body', cute: true },
  { k: 'shorts', l: 'شورت', slot: 'body', ghost: true },
  { k: 'ghutra', l: 'غترة وعقال', slot: 'head' },
  { k: 'cap', l: 'كاب', slot: 'head' },
  { k: 'crown', l: 'تاج', slot: 'head', cute: true },
  { k: 'glasses', l: 'نظارة', slot: 'face', cute: true },
  { k: 'scarf', l: 'سكارف', slot: 'neck', cute: true },
  { k: 'bow', l: 'بابيون', slot: 'neck', cute: true },
];
export const wearFor = (style) => WEAR.filter((w) => (style === 'ghost' ? !w.cute : !w.ghost));
export function toggleWear(list, k) {
  if (list.includes(k)) return list.filter((x) => x !== k);
  const slot = WEAR.find((w) => w.k === k)?.slot;
  return [...list.filter((x) => WEAR.find((w) => w.k === x)?.slot !== slot), k];
}

// 0..100, dropping with time since the last care
const H = 36e5;
const level = (at, hours) => Math.max(0, Math.min(100, Math.round(100 - ((Date.now() - new Date(at).getTime()) / H / hours) * 100)));
export function stats(p) {
  return { food: level(p.fed_at, 24), fun: level(p.played_at, 36), clean: level(p.bathed_at, 72) };
}
export const sleeping = (p) => p.slept_at && Date.now() - new Date(p.slept_at).getTime() < 2 * H;
export function moodOf(p) {
  if (sleeping(p)) return ['نايمة… خلّها ترتاح', 'sleepy'];
  const s = stats(p);
  if (s.food < 30) return ['جوعانة!', 'cry'];
  if (s.clean < 30) return ['تبي تتنظف', 'oops'];
  if (s.fun < 30) return ['زهقانة، العب معها', 'sad'];
  if (s.food > 70 && s.fun > 70) return ['مبسوطة ومرتاحة', 'love'];
  return ['تمام', 'happy'];
}
export const mood = (p) => moodOf(p)[0];

// the cat's own face as an emoji, like the classic cat emojis:\n// happy 😺 grin 😸 joy 😹 love 😻 smirk 😼 kiss 😽 weary 🙀 cry 😿 pout 😾, plus sad, angry, shock, oops, sleepy
export function CatFace({ pet, expr = 'happy', size = 22, className = '' }) {
  const p = pet || {};
  const svg = p.style === 'ghost'
    ? ghostCat({ w: size, view: '36 12 128 124' })
    : cuteCat(p.color || 'orange', { w: size, headOnly: true, expr, happy: expr === 'happy' });
  return <span className={'cat-face ' + className} dangerouslySetInnerHTML={{ __html: svg }} />;
}

// a cat drawing; pose: sit | peek | loaf | box. Ghost cats always stand.
export function Cat({ pet, w = 90, pose = 'sit', wave, happy, closed, mirror, tail, hold, expr, className = '', style }) {
  const p = pet || {};
  const svg = p.style === 'ghost'
    ? ghostCat({ w, wear: p.wear || [], hold: hold || (wave ? 'phone' : null), mirror, view: pose === 'peek' ? '30 0 140 130' : undefined })
    : cuteCat(p.color || 'orange', { w, pose, wave, happy, closed, mirror, tail, expr, wear: p.wear || [] });
  return <span className={'catart ' + className} style={{ display: 'inline-flex', lineHeight: 0, ...style }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

// seen from behind, climbing down
export function CatBack({ pet, w = 90, step = 0, look, act, lifted }) {
  const key = pet?.style === 'ghost' ? 'ghost' : pet?.color || 'orange';
  return <span className="catart" style={{ display: 'inline-flex', lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: cuteBack(key, { w, step, look, act, lifted, wear: pet?.wear || [] }) }} />;
}

// pets of a house (with live updates)
export function usePets(house) {
  const [pets, setPets] = useState(null);
  const load = useCallback(async () => {
    if (!house || house.pets_mode === 'off' || !house.pets_mode) { setPets([]); return; }
    const { data } = await supabase.from('pets').select('*').eq('house_id', house.id).order('created_at');
    setPets(data || []);
  }, [house?.id, house?.pets_mode]);
  useEffect(() => {
    load();
    if (!house?.id || house.pets_mode === 'off') return;
    const ch = supabase.channel('pets-' + house.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pets', filter: `house_id=eq.${house.id}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);
  return [pets, load];
}
// how long ago, in short Kuwaiti words
export function since(t) {
  const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60000));
  if (m < 2) return 'من شوي';
  if (m < 60) return `من ${m} دقيقة`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? 'من ساعة' : h === 2 ? 'من ساعتين' : `من ${h} ساعات`;
  const d = Math.round(h / 24);
  return d === 1 ? 'من يوم' : d === 2 ? 'من يومين' : `من ${d} أيام`;
}

export const myPet = (house, pets, uid) => (pets || []).find((p) => (house.pets_mode === 'house' ? !p.owner : p.owner === uid));

export async function petAction(pet, kind, host) {
  const { data, error } = await supabase.rpc('pet_action', { p_pet: pet.id, p_kind: kind, p_host: host || null });
  if (error) throw error;
  return data;
}

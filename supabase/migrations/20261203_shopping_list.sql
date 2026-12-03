-- Shared shopping list: any member adds what the house is missing, whoever buys it ticks it,
-- then the buyer turns their bought items into one split expense (expense_id links them).
create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null references public.houses(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  qty text check (qty is null or char_length(qty) <= 20),
  added_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  bought_by uuid references auth.users(id) on delete set null,
  bought_at timestamptz,
  expense_id uuid references public.expenses(id) on delete set null
);
create index if not exists shopping_items_house_idx on public.shopping_items (house_id, created_at);
alter table public.shopping_items enable row level security;

drop policy if exists shop_sel on public.shopping_items;
create policy shop_sel on public.shopping_items for select using (is_member(house_id));

drop policy if exists shop_ins on public.shopping_items;
create policy shop_ins on public.shopping_items for insert with check (
  is_member(house_id) and added_by = auth.uid() and bought_by is null and expense_id is null);

-- Any member can tick / untick. Ticking records yourself as the buyer; an expense link must be an
-- expense of this house that you created yourself (and you must be the buyer of the item).
drop policy if exists shop_upd on public.shopping_items;
create policy shop_upd on public.shopping_items for update using (is_member(house_id)) with check (
  is_member(house_id)
  and (bought_by is null or bought_by = auth.uid() or expense_id is not null or is_admin(house_id))
  and (expense_id is null or exists (select 1 from expenses e where e.id = expense_id and e.house_id = shopping_items.house_id and e.created_by = auth.uid())));

drop policy if exists shop_del on public.shopping_items;
create policy shop_del on public.shopping_items for delete using (
  added_by = auth.uid() or bought_by = auth.uid() or is_admin(house_id));

-- Members cannot rewrite who added an item or move it to another house.
create or replace function public.shopping_items_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if new.house_id <> old.house_id or new.added_by <> old.added_by or new.created_at <> old.created_at then
    raise exception 'not allowed';
  end if;
  if old.expense_id is not null and new.expense_id is distinct from old.expense_id then raise exception 'already an expense'; end if;
  if new.bought_by is null then new.bought_at := null; new.expense_id := null;
  elsif old.bought_by is distinct from new.bought_by then new.bought_at := now(); end if;
  return new;
end $$;
drop trigger if exists shopping_items_guard on public.shopping_items;
create trigger shopping_items_guard before update on public.shopping_items for each row execute function public.shopping_items_guard();

grant select, insert, update, delete on public.shopping_items to authenticated;
revoke all on public.shopping_items from anon;

do $$ begin
  alter publication supabase_realtime add table public.shopping_items;
exception when duplicate_object then null; end $$;

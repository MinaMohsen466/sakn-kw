-- Traveling members and rent exemptions.
--
-- members.away_since: set while a member is traveling (null = at home). A member can mark
-- themselves, or an admin can mark anyone (the existing members_upd policy already allows both).
-- New expenses dated on or after away_since don't split on them by default.
alter table public.members add column if not exists away_since date;

-- rent_exemptions: an admin takes a member out of one month's rent. Their share for that
-- month is spread over the other members by rent weight.
create table if not exists public.rent_exemptions (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null references public.houses(id) on delete cascade,
  month date not null,
  user_id uuid not null,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (house_id, month, user_id)
);
alter table public.rent_exemptions enable row level security;
create policy rent_exempt_sel on public.rent_exemptions for select using (is_member(house_id));
create policy rent_exempt_ins on public.rent_exemptions for insert with check (is_admin(house_id));
create policy rent_exempt_del on public.rent_exemptions for delete using (is_admin(house_id));
create index if not exists rent_exemptions_house_month on public.rent_exemptions (house_id, month);

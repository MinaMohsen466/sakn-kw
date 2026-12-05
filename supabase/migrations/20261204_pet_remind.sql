-- Push notifications when an adopted cat is hungry, dirty or bored (edge function pet-remind, hourly).
-- pet_alerts remembers which care time we already notified about, so each need notifies once
-- until the cat is cared for again. Only the edge function (service role) touches it.
create table if not exists public.pet_alerts (
  pet_id uuid not null references public.pets(id) on delete cascade,
  need text not null check (need in ('food','clean','fun')),
  care_at timestamptz not null,
  sent_at timestamptz not null default now(),
  primary key (pet_id, need)
);
alter table public.pet_alerts enable row level security;
revoke all on public.pet_alerts from anon, authenticated;

create or replace function public.call_pet_remind()
returns bigint language sql security definer set search_path = public as $$
  select net.http_post(
    url := 'https://nesbhgljgamxpoqongpl.supabase.co/functions/v1/pet-remind',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  )
$$;
revoke all on function public.call_pet_remind() from public, anon, authenticated;

-- every hour, on the hour (the function itself skips 11pm-8am Kuwait time)
select cron.schedule('pet-remind-hourly', '0 * * * *', 'select public.call_pet_remind()');

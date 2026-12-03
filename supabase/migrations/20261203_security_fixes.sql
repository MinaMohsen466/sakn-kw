-- Security review fixes (2026-12-03)

-- 1) Private chat attachments: any house member could list and download files
--    sent in someone else's private chat (they all live under <house>/chat/).
--    Now a chat file is readable only by its uploader or by someone who can see
--    the chat message that holds it.
create index if not exists chat_messages_file_path_idx on public.chat_messages (file_path) where file_path is not null;
drop policy if exists receipts_sel on storage.objects;
create policy receipts_sel on storage.objects for select to authenticated using (
  bucket_id = 'receipts'
  and is_member(((storage.foldername(name))[1])::uuid)
  and (
    (storage.foldername(name))[2] is distinct from 'chat'
    or owner = auth.uid()
    or exists (
      select 1 from public.chat_messages m
      where m.file_path = objects.name
        and (m.to_user is null or m.to_user = auth.uid() or m.user_id = auth.uid())
    )
  )
);

-- 2) Message edits enforced on the server too: only the sender, only text,
--    only within 15 minutes, and only while nobody wrote after it.
--    Reply and reminder link can't be changed after sending.
create or replace function public.chat_pin_guard()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if new.kind <> old.kind or new.user_id <> old.user_id or new.house_id <> old.house_id
     or new.file_path is distinct from old.file_path or new.poll is distinct from old.poll
     or new.to_user is distinct from old.to_user or new.reply_to is distinct from old.reply_to
     or new.link is distinct from old.link or new.created_at <> old.created_at then
    raise exception 'not allowed';
  end if;
  if new.body is distinct from old.body or new.mentions is distinct from old.mentions then
    if auth.uid() is distinct from old.user_id then raise exception 'only the sender can edit'; end if;
    if old.kind <> 'text' then raise exception 'only text messages can be edited'; end if;
    if old.created_at < now() - interval '15 minutes' then raise exception 'edit time is over'; end if;
    if exists (
      select 1 from chat_messages x
      where x.house_id = old.house_id and x.id <> old.id and x.created_at > old.created_at
        and (case when old.to_user is null then x.to_user is null
                  else (x.user_id = old.user_id and x.to_user = old.to_user) or (x.user_id = old.to_user and x.to_user = old.user_id) end)
    ) then raise exception 'a newer message exists'; end if;
    new.edited_at := now();
  end if;
  if (new.pinned_at is distinct from old.pinned_at or new.pinned_by is distinct from old.pinned_by)
     and (not is_admin(old.house_id) or old.to_user is not null) then
    raise exception 'only admin can pin';
  end if;
  return new;
end $function$;

-- 3) Hardening flagged by the Supabase security advisor
revoke execute on function public.period_payments_check() from public, anon, authenticated;
alter function public.members_guard() set search_path = public;
alter function public.settlements_guard() set search_path = public;
alter function public.houses_guard() set search_path = public;
alter function public.chat_reactions_guard() set search_path = public;
alter function public.pets_guard() set search_path = public;

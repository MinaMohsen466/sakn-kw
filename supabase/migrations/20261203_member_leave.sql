-- A member leaving the house: the app shows their final statement (expenses, settlements,
-- unpaid rent) and then closes the membership in one step. A member can leave by themselves,
-- or an admin can check someone out. The owner, the rent collector and a fund custodian
-- have to hand their role over first.
alter table public.members
  add column if not exists left_at timestamptz,
  add column if not exists left_by uuid,
  add column if not exists final_balance numeric, -- expenses/settlements balance at leaving (+ owed to them, - they owe)
  add column if not exists rent_due numeric;      -- unpaid rent at leaving

-- Same guard as before, plus: leave_house() may turn a member inactive (flag app.leave).
create or replace function public.members_guard()
returns trigger language plpgsql set search_path = public as $function$
declare v_leave boolean := coalesce(current_setting('app.leave', true), '') = '1';
begin
  if new.user_id <> old.user_id or new.house_id <> old.house_id then
    raise exception 'not allowed';
  end if;
  if not is_admin(old.house_id) and not v_leave then
    if new.role <> old.role or new.rent_weight <> old.rent_weight or new.active <> old.active
       or new.perms is distinct from old.perms or new.pending is distinct from old.pending then
      raise exception 'only admin can change this';
    end if;
  end if;
  -- managers can't demote, remove or restrict the owner
  if coalesce(auth.role(), '') <> 'service_role' and old.user_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
     and exists (select 1 from houses where id = old.house_id and created_by = old.user_id)
     and (new.role <> old.role or new.active <> old.active or new.perms is distinct from old.perms or new.rent_weight <> old.rent_weight) then
    raise exception 'only the owner can change the owner';
  end if;
  if new.verified_at is distinct from old.verified_at and coalesce(current_setting('app.verify', true), '') <> '1'
     and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'verification can only be set by the member';
  end if;
  return new;
end $function$;

create or replace function public.leave_house(p_house uuid, p_user uuid, p_final numeric, p_rent_due numeric)
returns void language plpgsql security definer set search_path = public as $$
declare v_mode text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not (is_member(p_house) and (p_user = auth.uid() or is_admin(p_house))) then raise exception 'not allowed'; end if;
  if exists (select 1 from houses where id = p_house and created_by = p_user) then raise exception 'owner'; end if;
  if exists (select 1 from houses where id = p_house and rent_collector = p_user) then raise exception 'rent_collector'; end if;
  if exists (select 1 from funds where house_id = p_house and custodian = p_user) then raise exception 'custodian'; end if;

  perform set_config('app.leave', '1', true);
  update members set active = false, role = 'member', left_at = now(), left_by = auth.uid(),
         final_balance = round(coalesce(p_final, 0), 3), rent_due = round(coalesce(p_rent_due, 0), 3)
   where house_id = p_house and user_id = p_user and active;
  if not found then raise exception 'not a member'; end if;
  perform set_config('app.leave', '', true);

  -- take them off rotations and bills, and send their cat home
  update chores set members = array_remove(members, p_user) where house_id = p_house and p_user = any(members);
  update recurring_bills set payer = null where house_id = p_house and payer = p_user;
  select pets_mode into v_mode from houses where id = p_house;
  if v_mode = 'each' then delete from pets where house_id = p_house and owner = p_user; end if;
  update pets set visiting = null, visit_at = null where house_id = p_house and visiting = p_user;
  update pets set visit_req = null, visit_req_at = null where house_id = p_house and visit_req = p_user;
end $$;
revoke all on function public.leave_house(uuid, uuid, numeric, numeric) from public, anon;
grant execute on function public.leave_house(uuid, uuid, numeric, numeric) to authenticated;

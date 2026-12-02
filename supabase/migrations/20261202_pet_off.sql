-- Any member can drop the cat for themselves.
-- "each" mode: un-adopt = their cat is deleted (with its news), and other cats visiting
-- or asking to visit them are sent home. "house" mode: the shared cat is only hidden for them.
alter table public.members add column if not exists pet_off boolean not null default false;

create or replace function public.pet_off(p_house uuid, p_off boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_mode text;
begin
  if not is_member(p_house) then raise exception 'not a member'; end if;
  select pets_mode into v_mode from houses where id = p_house;
  if p_off and v_mode = 'each' then
    delete from pets where house_id = p_house and owner = auth.uid();
    update pets set visiting = null, visit_at = null where house_id = p_house and visiting = auth.uid();
    update pets set visit_req = null, visit_req_at = null where house_id = p_house and visit_req = auth.uid();
  end if;
  update members set pet_off = p_off and v_mode = 'house' where house_id = p_house and user_id = auth.uid();
end $$;
revoke all on function public.pet_off(uuid, boolean) from public, anon;
grant execute on function public.pet_off(uuid, boolean) to authenticated;

-- При входе через Google полное имя само в профиль не попадает: его видят все, поэтому
-- человек пишет его сам. До этого в поиске его нет.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  zone text := new.raw_user_meta_data ->> 'timezone';
  own_name text := '';
begin
  if zone is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = zone) then
    zone := 'Europe/Kyiv';
  end if;
  if coalesce(new.raw_app_meta_data ->> 'provider', 'email') = 'email' then
    own_name := left(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), 40);
  end if;
  insert into public.profiles (user_id, timezone, name) values (new.id, zone, own_name);
  insert into public.settings (user_id) values (new.id);
  insert into public.weekend_bank (user_id) values (new.id);
  return new;
end;
$$;

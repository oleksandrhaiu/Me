-- Личных сообщений больше нет: удаляются таблица, сами сообщения и функции.
drop function public.send_message(uuid, uuid, uuid, text, jsonb);
drop function public.conversations(uuid);
drop function public.unread_messages(uuid);
drop function public.messages_with(uuid, uuid);
delete from public.reports where kind = 'message';
drop table public.messages;
alter table public.reports drop constraint reports_kind_check;
alter table public.reports add constraint reports_kind_check check (kind in ('post', 'comment'));

drop function public.shared_item(uuid, text, uuid);

create or replace function public.report_content(p_user uuid, p_kind text, p_id uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_author uuid;
  v_text text;
  v_total int;
begin
  if p_kind = 'post' then
    select f.author_id, concat_ws(' ', nullif(f.text, ''), f.share::text) into v_author, v_text
    from public.feed(p_user, null, null, p_id) f;
  elsif p_kind = 'comment' then
    select c.user_id, c.text into v_author, v_text from public.post_comments c
    where c.id = p_id and public.can_see(p_user, c.user_id);
  end if;
  if v_author is null or v_author = p_user then
    return 'missing';
  end if;

  insert into public.reports (user_id, kind, target_id, author_id, text)
  values (p_user, p_kind, p_id, v_author, v_text)
  on conflict (user_id, kind, target_id) do nothing;

  select count(*) into v_total from public.reports where kind = p_kind and target_id = p_id;
  if v_total >= 3 and p_kind = 'post' then
    update public.posts set hidden_at = now() where id = p_id and hidden_at is null;
  elsif v_total >= 3 and p_kind = 'comment' then
    update public.post_comments set hidden_at = now() where id = p_id and hidden_at is null;
  end if;
  return 'ok';
end;
$$;

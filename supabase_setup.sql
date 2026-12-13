-- Run ONCE in Supabase Dashboard -> SQL Editor. Safe to re-run.

-- 1) Registration: copy name / role / phone / email into `profiles` for every new sign-up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'user');
begin
  if r not in ('user','responder') then r := 'user'; end if;
  insert into public.profiles (id, name, role, email, phone, is_demo)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1)),
    r, new.email, new.raw_user_meta_data->>'phone', false
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2) "Try demo" list: every account in the DB (name, role, email only), readable before sign-in.
create or replace function public.list_accounts()
returns table (id uuid, name text, role text, email text, is_demo boolean)
language sql stable security definer set search_path = public as $$
  select id, name, role, email, is_demo from public.profiles order by is_demo desc, created_at asc;
$$;
revoke all on function public.list_accounts() from public;
grant execute on function public.list_accounts() to anon, authenticated;

-- 3) Repeating notification: remember when a responder opened an alert.
alter table public.responder_status add column if not exists opened_at timestamptz;

create or replace function public.mark_alert_opened(p_alert uuid)
returns void language sql security definer set search_path = public as $$
  update public.responder_status
     set opened_at = coalesce(opened_at, now())
   where alert_id = p_alert and responder_id = auth.uid();
$$;
revoke all on function public.mark_alert_opened(uuid) from public;
grant execute on function public.mark_alert_opened(uuid) to authenticated;

-- 4) Make sure realtime sends responder_status changes (ignore the error if already added).
do $$ begin
  alter publication supabase_realtime add table public.responder_status;
exception when others then null; end $$;

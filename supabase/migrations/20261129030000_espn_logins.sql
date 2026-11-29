-- One ESPN sign-in per user (Nov 29, Luis: adding an ESPN league is signing in to ESPN).
-- ESPN's two sign-in cookies (SWID, espn_s2) read every league the user is in, public or
-- private, and list them, so the server keeps one login per user rather than one per league
-- (league_logins stays for per-league logins such as Yahoo's). The login itself lives only
-- in Vault; this row points at it, and deleting the row (or the account) deletes it.

create table public.espn_logins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  secret_id uuid not null unique,  -- vault.secrets.id
  updated_at timestamptz not null default now()
);

alter table public.espn_logins enable row level security;
-- Supabase grants every new public table to anon and authenticated; take that back.
-- No grants and no policies for any app role: only the server touches ESPN logins.
revoke all on public.espn_logins from anon, authenticated;

create function private.delete_espn_login_secret()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from vault.secrets where id = old.secret_id;
  return old;
end;
$$;

create trigger espn_logins_delete_secret
  after delete on public.espn_logins
  for each row execute function private.delete_espn_login_secret();

-- Server only: store or replace a user's ESPN login (a JSON string the server builds:
-- {"SWID": ..., "espn_s2": ...}).
create function public.set_espn_login(p_user_id uuid, p_login text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sid uuid;
begin
  select secret_id into sid
    from public.espn_logins
   where user_id = p_user_id
     for update;
  if sid is null then
    insert into public.espn_logins (user_id, secret_id)
    values (p_user_id, vault.create_secret(p_login));
  else
    perform vault.update_secret(sid, p_login);
    update public.espn_logins set updated_at = now() where user_id = p_user_id;
  end if;
end;
$$;

-- Server only: read a user's ESPN login back, decrypted (null when there is none).
create function public.get_espn_login(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.decrypted_secret
    from public.espn_logins l
    join vault.decrypted_secrets s on s.id = l.secret_id
   where l.user_id = p_user_id;
$$;

revoke all on function public.set_espn_login(uuid, text) from public, anon, authenticated;
revoke all on function public.get_espn_login(uuid) from public, anon, authenticated;
grant execute on function public.set_espn_login(uuid, text) to service_role;
grant execute on function public.get_espn_login(uuid) to service_role;

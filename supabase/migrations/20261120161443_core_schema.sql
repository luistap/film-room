-- Film Room core schema (Nov 20): leagues, members, league logins, week rows,
-- push tokens. Decisions: DESIGN.md "Leagues and access" and "Platform".
--
-- Who can do what:
-- * The app (role authenticated) reads only its own rows: its leagues, its
--   memberships, its week rows and its push tokens. It can leave a league,
--   remove its own push tokens, and register push tokens through
--   register_push_token(). Everything else is written by the server.
-- * The server (Railway, service_role) writes leagues, members and week rows,
--   and stores and reads league logins through set_league_login() and
--   get_league_login(). Logins live only in Vault, encrypted; no app role can
--   read them.
-- * anon (not signed in) gets nothing.
-- Deleting an account (auth.users) deletes its memberships, league logins,
-- week rows and push tokens. Leaving a league deletes that league's login and
-- week rows for that user.

create schema if not exists private;
revoke all on schema private from public;

-- Leagues --------------------------------------------------------------------

-- One row per league and season on a platform, shared by everyone in it, so
-- the server polls each league once.
create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('espn', 'sleeper', 'yahoo')),
  -- The platform's league ID (ESPN, Sleeper) or league key (Yahoo). A public
  -- ESPN league can be read with its ID alone, so only members see it.
  external_id text not null,
  season int not null check (season between 2000 and 2100),
  name text,
  created_at timestamptz not null default now(),
  unique (platform, external_id, season)
);

create table public.league_members (
  league_id uuid not null references public.leagues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  team_id text,  -- the user's team, in the platform's IDs
  created_at timestamptz not null default now(),
  primary key (league_id, user_id)
);
create index league_members_user_id_idx on public.league_members (user_id);

-- League logins: ESPN private leagues' espn_s2 and SWID, Yahoo refresh tokens.
-- Sleeper and public ESPN leagues need none.
create table public.league_logins (
  league_id uuid not null,
  user_id uuid not null,
  secret_id uuid not null unique,  -- vault.secrets.id; the login itself is only in Vault
  updated_at timestamptz not null default now(),
  primary key (league_id, user_id),
  foreign key (league_id, user_id)
    references public.league_members (league_id, user_id) on delete cascade
);

-- Week rows ------------------------------------------------------------------

-- One row per user, league and week: the WeekPayload the app renders. Its
-- contract is NOTES.md App step 3; schema_version is
-- FilmRoomKit.payloadSchemaVersion.
create table public.week_payloads (
  league_id uuid not null,
  user_id uuid not null,
  season int not null check (season between 2000 and 2100),
  week int not null check (week between 1 and 22),
  schema_version int not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (league_id, user_id, season, week),
  foreign key (league_id, user_id)
    references public.league_members (league_id, user_id) on delete cascade
);
create index week_payloads_user_id_idx on public.week_payloads (user_id);

-- Push tokens ----------------------------------------------------------------

-- Every APNs token an install has: the device's (alerts), push-to-start (Live
-- Activities), each Live Activity's own, and the widgets' (iOS 26). The server
-- deletes tokens Apple reports dead (HTTP 410).
create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  install_id uuid not null,  -- made by the app once per install
  kind text not null
    check (kind in ('device', 'push_to_start', 'live_activity', 'widgets')),
  token text not null,
  -- Builds from Xcode get sandbox tokens; TestFlight and App Store, production.
  apns_env text not null check (apns_env in ('sandbox', 'production')),
  -- Live Activity tokens only: which activity, and the league it shows.
  activity_id text,
  league_id uuid references public.leagues (id) on delete cascade,
  updated_at timestamptz not null default now(),
  unique (kind, token),
  check ((kind = 'live_activity') = (activity_id is not null)),
  check ((kind = 'live_activity') = (league_id is not null))
);
create index push_tokens_user_id_idx on public.push_tokens (user_id);
create index push_tokens_league_id_idx on public.push_tokens (league_id);
create index push_tokens_install_kind_idx on public.push_tokens (install_id, kind);

-- Access ---------------------------------------------------------------------

alter table public.leagues enable row level security;
alter table public.league_members enable row level security;
alter table public.league_logins enable row level security;
alter table public.week_payloads enable row level security;
alter table public.push_tokens enable row level security;

-- Supabase grants every new public table to anon and authenticated; take that
-- back and grant only what the app needs. service_role keeps full access.
revoke all on public.leagues, public.league_members, public.league_logins,
  public.week_payloads, public.push_tokens from anon, authenticated;
grant select on public.leagues, public.league_members, public.week_payloads,
  public.push_tokens to authenticated;
grant delete on public.league_members, public.push_tokens to authenticated;
-- league_logins: no grants and no policies for any app role.

create policy "read leagues you are in" on public.leagues
  for select to authenticated
  using (exists (
    select 1 from public.league_members m
    where m.league_id = leagues.id and m.user_id = (select auth.uid())
  ));

create policy "read your memberships" on public.league_members
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "leave a league" on public.league_members
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "read your week rows" on public.week_payloads
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "read your push tokens" on public.push_tokens
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "remove your push tokens" on public.push_tokens
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- League logins in Vault -----------------------------------------------------

-- A deleted login row (league left, account deleted) takes its Vault secret.
create function private.delete_league_login_secret()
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

create trigger league_logins_delete_secret
  after delete on public.league_logins
  for each row execute function private.delete_league_login_secret();

-- Server only: store or replace a member's login (a JSON string the server
-- builds, e.g. {"espn_s2": ..., "SWID": ...}).
create function public.set_league_login(p_league_id uuid, p_user_id uuid, p_login text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sid uuid;
begin
  select secret_id into sid
    from public.league_logins
   where league_id = p_league_id and user_id = p_user_id
     for update;
  if sid is null then
    insert into public.league_logins (league_id, user_id, secret_id)
    values (p_league_id, p_user_id, vault.create_secret(p_login));
  else
    perform vault.update_secret(sid, p_login);
    update public.league_logins
       set updated_at = now()
     where league_id = p_league_id and user_id = p_user_id;
  end if;
end;
$$;

-- Server only: read a member's login back, decrypted.
create function public.get_league_login(p_league_id uuid, p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.decrypted_secret
    from public.league_logins l
    join vault.decrypted_secrets s on s.id = l.secret_id
   where l.league_id = p_league_id and l.user_id = p_user_id;
$$;

revoke all on function public.set_league_login(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.get_league_login(uuid, uuid) from public, anon, authenticated;
grant execute on function public.set_league_login(uuid, uuid, text) to service_role;
grant execute on function public.get_league_login(uuid, uuid) to service_role;

-- Push token registration ----------------------------------------------------

-- The app calls this for each token Apple hands it. A new device, push-to-start
-- or widget token replaces the install's previous one of that kind. A token
-- already stored under another account (the phone signed in as someone else)
-- moves to the caller.
create function public.register_push_token(
  p_install_id uuid,
  p_kind text,
  p_token text,
  p_apns_env text,
  p_activity_id text default null,
  p_league_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_league_id is not null and not exists (
    select 1 from public.league_members
     where league_id = p_league_id and user_id = uid
  ) then
    raise exception 'not a member of that league' using errcode = '42501';
  end if;
  if p_kind <> 'live_activity' then
    delete from public.push_tokens
     where install_id = p_install_id and kind = p_kind and token <> p_token;
  end if;
  insert into public.push_tokens
    (user_id, install_id, kind, token, apns_env, activity_id, league_id)
  values
    (uid, p_install_id, p_kind, p_token, p_apns_env, p_activity_id, p_league_id)
  on conflict (kind, token) do update
    set user_id = excluded.user_id,
        install_id = excluded.install_id,
        apns_env = excluded.apns_env,
        activity_id = excluded.activity_id,
        league_id = excluded.league_id,
        updated_at = now();
end;
$$;

revoke all on function public.register_push_token(uuid, text, text, text, text, uuid)
  from public, anon;
grant execute on function public.register_push_token(uuid, text, text, text, text, uuid)
  to authenticated;

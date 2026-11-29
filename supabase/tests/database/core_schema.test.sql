-- Access rules for the core schema (supabase/migrations/*_core_schema.sql).
-- Run: supabase test db --remote   (everything rolls back; nothing is kept)
--
-- Two made-up users: Ann is in league L1; Bo is in L1 and L2.
--   Ann  aaaaaaaa-0000-4000-8000-000000000001
--   Bo   bbbbbbbb-0000-4000-8000-000000000002
--   L1   11111111-0000-4000-8000-000000000001 (shared)
--   L2   22222222-0000-4000-8000-000000000002 (Bo only)

begin;
-- The CLI logs in with a temporary role; act as the database owner.
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(31);

-- Setup, as the database owner ----------------------------------------------

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ann@example.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bo@example.test', 'authenticated', 'authenticated');

insert into public.leagues (id, platform, external_id, season, name) values
  ('11111111-0000-4000-8000-000000000001', 'espn', 'test-league-1', 2026, 'Shared'),
  ('22222222-0000-4000-8000-000000000002', 'sleeper', 'test-league-2', 2026, 'Bo only');

insert into public.league_members (league_id, user_id, team_id) values
  ('11111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', '1'),
  ('11111111-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', '2'),
  ('22222222-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', '7');

insert into public.week_payloads (league_id, user_id, season, week, schema_version, payload) values
  ('11111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 2026, 11, 1, '{"who": "ann"}'),
  ('11111111-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 2026, 11, 1, '{"who": "bo"}'),
  ('22222222-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', 2026, 11, 1, '{"who": "bo"}');

-- The server stores Ann's ESPN login, then replaces it.
select public.set_league_login('11111111-0000-4000-8000-000000000001',
  'aaaaaaaa-0000-4000-8000-000000000001', '{"espn_s2": "old", "SWID": "{test}"}');
select public.set_league_login('11111111-0000-4000-8000-000000000001',
  'aaaaaaaa-0000-4000-8000-000000000001', '{"espn_s2": "new", "SWID": "{test}"}');
create temp table ann_secret on commit drop as
  select secret_id from public.league_logins
   where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';

-- 1-4: logins
select is(public.get_league_login('11111111-0000-4000-8000-000000000001',
  'aaaaaaaa-0000-4000-8000-000000000001'), '{"espn_s2": "new", "SWID": "{test}"}',
  'the server reads the latest login back');
select is((select count(*)::int from public.league_logins), 1,
  'replacing a login keeps one row');
select is((select count(*)::int from vault.secrets where id = (select secret_id from ann_secret)), 1,
  'the login is in Vault');
select isnt((select secret from vault.secrets where id = (select secret_id from ann_secret)),
  '{"espn_s2": "new", "SWID": "{test}"}', 'Vault stores it encrypted');

-- 5: server-only functions are closed to the app
select ok(not has_function_privilege('authenticated',
  'public.get_league_login(uuid, uuid)', 'execute'), 'the app role cannot call get_league_login');
-- 6
select ok(not has_function_privilege('authenticated',
  'public.set_league_login(uuid, uuid, text)', 'execute'), 'the app role cannot call set_league_login');
-- 7
select ok(not has_function_privilege('anon',
  'public.register_push_token(uuid, text, text, text, text, uuid)', 'execute'),
  'anon cannot register push tokens');

-- As Ann ---------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';

-- 8-10: reads
select is((select count(*)::int from public.week_payloads), 1, 'Ann sees one week row');
select is((select payload ->> 'who' from public.week_payloads), 'ann', 'and it is hers');
select is((select count(*)::int from public.leagues), 1, 'Ann sees only the league she is in');
-- 11
select is((select count(*)::int from public.league_members), 1, 'Ann sees only her own membership');

-- 12-17: what she cannot touch
select throws_ok('select * from public.league_logins', '42501', null,
  'Ann cannot read league logins');
select throws_ok('select * from vault.decrypted_secrets', '42501', null,
  'Ann cannot read Vault');
select throws_ok($$select public.get_league_login('11111111-0000-4000-8000-000000000001',
  'aaaaaaaa-0000-4000-8000-000000000001')$$, '42501', null,
  'Ann cannot call get_league_login');
select throws_ok($$insert into public.week_payloads (league_id, user_id, season, week, schema_version, payload)
  values ('11111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 2026, 12, 1, '{}')$$,
  '42501', null, 'Ann cannot write week rows');
select throws_ok($$update public.week_payloads set payload = '{}'$$, '42501', null,
  'Ann cannot change week rows');
select throws_ok($$insert into public.leagues (platform, external_id, season)
  values ('espn', 'mine', 2026)$$, '42501', null, 'Ann cannot add leagues herself');

-- 18-20: push tokens
select lives_ok($$select public.register_push_token('cccccccc-0000-4000-8000-000000000003',
  'device', 'token-1', 'sandbox')$$, 'Ann registers her phone''s token');
select lives_ok($$select public.register_push_token('cccccccc-0000-4000-8000-000000000003',
  'device', 'token-2', 'sandbox')$$, 'Apple hands the install a new token');
select is((select token from public.push_tokens), 'token-2',
  'the new token replaced the old one');
-- 21
select throws_ok($$select public.register_push_token('cccccccc-0000-4000-8000-000000000003',
  'live_activity', 'la-token', 'sandbox', 'activity-1', '22222222-0000-4000-8000-000000000002')$$,
  '42501', null, 'Ann cannot register a Live Activity for a league she is not in');

-- As Bo ----------------------------------------------------------------------

set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-4000-8000-000000000002", "role": "authenticated"}';

-- 22-24
select is((select count(*)::int from public.week_payloads), 2, 'Bo sees his two week rows');
select is((select count(*)::int from public.leagues), 2, 'Bo sees both his leagues');
select is((select count(*)::int from public.push_tokens), 0, 'Bo cannot see Ann''s token');

-- Bo tries to delete everyone's tokens (matches none), then signs in on Ann's
-- phone, which hands the same token to his account.
delete from public.push_tokens;
select public.register_push_token('cccccccc-0000-4000-8000-000000000003', 'device', 'token-2', 'sandbox');

-- Ann leaves the shared league.
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
delete from public.league_members;

-- Back to the owner to check what happened -------------------------------------

set local role postgres;

-- 25-28
select is((select user_id from public.push_tokens where token = 'token-2'),
  'bbbbbbbb-0000-4000-8000-000000000002'::uuid, 'the token moved to Bo''s account');
select is((select count(*)::int from public.league_members
  where league_id = '11111111-0000-4000-8000-000000000001'), 1,
  'Ann leaving kept Bo in the league');
select is((select count(*)::int from public.week_payloads
  where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 0, 'and removed her week row');
select is((select count(*)::int from vault.secrets where id = (select secret_id from ann_secret)), 0,
  'and deleted her login from Vault');

-- 29: anon
set local role anon;
select throws_ok('select * from public.week_payloads', '42501', null,
  'not signed in: no access');
set local role postgres;

-- 30-31: deleting Bo's account removes everything of his
delete from auth.users where id = 'bbbbbbbb-0000-4000-8000-000000000002';
-- (only Bo's: the live project has real members' rows since Nov 23)
select is((select count(*)::int from public.league_members where user_id = 'bbbbbbbb-0000-4000-8000-000000000002')
  + (select count(*)::int from public.week_payloads where user_id = 'bbbbbbbb-0000-4000-8000-000000000002'),
  0, 'account deletion removes memberships and week rows');
select is((select count(*)::int from public.push_tokens), 0,
  'account deletion removes push tokens');

select * from finish();
rollback;

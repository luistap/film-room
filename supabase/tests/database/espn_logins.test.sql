-- One ESPN sign-in per user (supabase/migrations/*_espn_logins.sql).
-- Counts name the test users: the live project has real rows.
-- Run: supabase test db --remote   (everything rolls back; nothing is kept)
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'ann@example.test', 'authenticated', 'authenticated');

-- The server stores Ann's ESPN login, then replaces it (a new sign-in).
select public.set_espn_login('aaaaaaaa-0000-4000-8000-000000000001', '{"SWID": "{test}", "espn_s2": "old"}');
select public.set_espn_login('aaaaaaaa-0000-4000-8000-000000000001', '{"SWID": "{test}", "espn_s2": "new"}');
create temp table ann_secret on commit drop as
  select secret_id from public.espn_logins where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';

select is(public.get_espn_login('aaaaaaaa-0000-4000-8000-000000000001'), '{"SWID": "{test}", "espn_s2": "new"}',
  'the server reads the latest login back');
select is((select count(*)::int from public.espn_logins where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 1,
  'a new sign-in keeps one row');
select isnt((select secret from vault.secrets where id = (select secret_id from ann_secret)),
  '{"SWID": "{test}", "espn_s2": "new"}', 'Vault stores it encrypted');
select ok(not has_function_privilege('authenticated', 'public.get_espn_login(uuid)', 'execute'),
  'the app role cannot call get_espn_login');
select ok(not has_function_privilege('authenticated', 'public.set_espn_login(uuid, text)', 'execute'),
  'the app role cannot call set_espn_login');

-- As Ann
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select throws_ok('select * from public.espn_logins', '42501', null, 'Ann cannot read ESPN logins, even her own');
select throws_ok($$select public.get_espn_login('aaaaaaaa-0000-4000-8000-000000000001')$$, '42501', null,
  'Ann cannot call get_espn_login');

-- Sign out of ESPN (Nov 30): the server deletes Ann's row, and the Vault secret goes with it
set local role postgres;
insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000002', 'bob@example.test', 'authenticated', 'authenticated');
select public.set_espn_login('aaaaaaaa-0000-4000-8000-000000000002', '{"SWID": "{test}", "espn_s2": "bob"}');
create temp table bob_secret on commit drop as
  select secret_id from public.espn_logins where user_id = 'aaaaaaaa-0000-4000-8000-000000000002';
set local role service_role;
delete from public.espn_logins where user_id = 'aaaaaaaa-0000-4000-8000-000000000002';
set local role postgres;
select is((select count(*)::int from public.espn_logins where user_id = 'aaaaaaaa-0000-4000-8000-000000000002'), 0,
  'the server role can delete a kept sign-in');
select is((select count(*)::int from vault.secrets where id = (select secret_id from bob_secret)), 0,
  'signing out of ESPN deletes its Vault secret');
select is((select count(*)::int from public.espn_logins where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 1,
  'and leaves everyone else''s');

-- Deleting the account takes the login and its Vault secret
set local role postgres;
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is((select count(*)::int from public.espn_logins where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 0,
  'the login row goes with the account');
select is((select count(*)::int from vault.secrets where id = (select secret_id from ann_secret)), 0,
  'and so does its Vault secret');

select * from finish();
rollback;

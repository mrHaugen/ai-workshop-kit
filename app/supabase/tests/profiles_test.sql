-- Access rules for app.profiles: a user reads only their own profile, and a
-- visitor who is not signed in reads nothing. Copy this pattern for new tables.
begin;
select plan(2);

-- Two users, each with a profile (as postgres, which bypasses RLS).
insert into auth.users (id, email) values
	('00000000-0000-0000-0000-00000000000a', 'a@example.no'),
	('00000000-0000-0000-0000-00000000000b', 'b@example.no');
insert into app.profiles (user_id, email) values
	('00000000-0000-0000-0000-00000000000a', 'a@example.no'),
	('00000000-0000-0000-0000-00000000000b', 'b@example.no');

-- Signed in as user A: only A's profile, never B's.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a"}';
select results_eq(
	'select user_id from app.profiles',
	$$values ('00000000-0000-0000-0000-00000000000a'::uuid)$$,
	'user A reads only their own profile'
);

-- Not signed in: nothing at all.
reset role;
set local role anon;
set local request.jwt.claims = '{}';
select throws_ok(
	'select * from app.profiles',
	'42501',
	null,
	'a visitor who is not signed in reads nothing'
);

select * from finish();
rollback;

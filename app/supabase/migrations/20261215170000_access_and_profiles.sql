-- Who may sign in, and one profile per user.
-- The server reads and writes both tables with its own database connection
-- (DATABASE_URL), which RLS does not limit. RLS is on so that no API role
-- reads more than the policies below allow.

-- The addresses that may sign in. Stored in lower case; the server lowers
-- what the user types before it asks. No API role reads this table: no grant
-- and no policy.
create table app.access_emails (
	email text primary key check (email = lower(email)),
	created_at timestamptz not null default now()
);
alter table app.access_emails enable row level security;

-- Made at the first sign-in.
create table app.profiles (
	user_id uuid primary key references auth.users (id) on delete cascade,
	email text not null,
	created_at timestamptz not null default now()
);
alter table app.profiles enable row level security;

-- A signed-in user reads their own profile and nothing else. A visitor who is
-- not signed in (anon) gets no rights on the schema at all.
grant usage on schema app to authenticated;
grant select on app.profiles to authenticated;
create policy "Users read their own profile" on app.profiles
	for select to authenticated
	using (user_id = (select auth.uid()));

-- The app's own schema. Everything the project owns lives here.
-- It is not exposed through the Supabase API: it is not in [api].schemas in
-- supabase/config.toml, and the API roles get no rights on it. The server
-- reaches the database directly; the browser never does.
create schema if not exists app;

revoke all on schema app from public, anon, authenticated;

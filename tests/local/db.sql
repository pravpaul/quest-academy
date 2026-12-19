create schema auth authorization supabase_auth_admin;
grant create on database sb to supabase_auth_admin;
create schema extensions;
grant usage on schema auth, extensions, public to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

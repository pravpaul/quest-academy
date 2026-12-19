do $$ begin
  create role supabase_auth_admin login password 'pw' noinherit createrole;
  create role authenticator login password 'pw' noinherit;
  create role service_role nologin bypassrls;
exception when duplicate_object then null; end $$;
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
grant anon, authenticated, service_role to authenticator;

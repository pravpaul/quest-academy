-- Quest Academy: first database migration.
-- Paste the whole file into Supabase > SQL Editor > New query, then press Run.
-- Safe to run once on a new project. Later changes go in 0002_..., 0003_... files,
-- which only ADD to this. Never edit this file after it has been run.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Invite codes. A parent needs one to sign up. Children inherit their parent's
-- code, and leaderboards only show children who share the same code.
create table public.invite_codes (
  code        text primary key check (code ~ '^[A-Z0-9-]{4,24}$'),
  label       text,
  max_uses    int  not null default 50,
  uses        int  not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  role         text not null check (role in ('parent','child')),
  nickname     text not null check (char_length(nickname) between 1 and 24),
  username     text unique check (username ~ '^[a-z0-9_]{3,20}$'),
  parent_id    uuid references public.profiles(id) on delete cascade,
  invite_code  text references public.invite_codes(code),
  friend_code  text unique,
  leaderboard  boolean not null default false,   -- parent switches on
  created_at   timestamptz not null default now(),
  check ((role = 'child') = (parent_id is not null))
);
create index on public.profiles(parent_id);

-- One-time tokens a parent makes just before creating a child account.
create table public.child_tokens (
  token       uuid primary key default gen_random_uuid(),
  parent_id   uuid not null references public.profiles(id) on delete cascade,
  expires_at  timestamptz not null default now() + interval '15 minutes'
);

-- Parent-controlled settings, one row per child per game.
-- game: 'english' | 'maths' (later games just add new keys).
create table public.child_settings (
  child_id    uuid not null references public.profiles(id) on delete cascade,
  game        text not null check (game ~ '^[a-z0-9-]{2,30}$'),
  settings    jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  primary key (child_id, game)
);

-- Saved game progress. game 'shared' holds avatar, pets and eggs used by every game.
-- data.v is the progress format version; games upgrade old data when they load it.
create table public.progress (
  child_id    uuid not null references public.profiles(id) on delete cascade,
  game        text not null check (game ~ '^[a-z0-9-]{2,30}$'),
  data        jsonb not null,
  version     int  not null default 1,
  client_updated bigint not null default 0,      -- ms timestamp from the device
  updated_at  timestamptz not null default now(),
  primary key (child_id, game)
);

-- A daily copy of each progress row, kept for 60 days, so a bad release can be undone.
create table public.progress_backups (
  id          bigint generated always as identity primary key,
  child_id    uuid not null references public.profiles(id) on delete cascade,
  game        text not null,
  data        jsonb not null,
  version     int  not null,
  backed_up_at timestamptz not null default now()
);
create index on public.progress_backups(child_id, game, backed_up_at desc);

-- Every answer, append-only. Lets new stats be worked out from past play later.
create table public.events (
  id          bigint generated always as identity primary key,
  child_id    uuid not null references public.profiles(id) on delete cascade,
  game        text not null,
  kind        text not null,
  item_id     text,
  ok          boolean,
  data        jsonb,
  at          timestamptz not null default now()
);
create index on public.events(child_id, game, at desc);

-- Minutes played per subject per day (day is the device's local date).
create table public.daily_time (
  child_id    uuid not null references public.profiles(id) on delete cascade,
  game        text not null,
  day         date not null,
  seconds     int  not null default 0,
  primary key (child_id, game, day)
);

-- Weekly XP per game, for leaderboards.
create table public.weekly_xp (
  child_id    uuid not null references public.profiles(id) on delete cascade,
  game        text not null,
  week_start  date not null,
  xp          int  not null default 0 check (xp >= 0),
  updated_at  timestamptz not null default now(),
  primary key (child_id, game, week_start)
);
create index on public.weekly_xp(game, week_start);

-- Friendships: both children's parents must approve before they become active.
create table public.friendships (
  id            bigint generated always as identity primary key,
  child_a       uuid not null references public.profiles(id) on delete cascade, -- asked
  child_b       uuid not null references public.profiles(id) on delete cascade, -- was asked
  ok_parent_a   boolean not null default false,
  ok_parent_b   boolean not null default false,
  created_at    timestamptz not null default now(),
  check (child_a <> child_b)
);
create unique index friendships_pair on public.friendships (least(child_a, child_b), greatest(child_a, child_b));

-- Friend challenges: the same questions for two friends, best score wins.
create table public.challenges (
  id           bigint generated always as identity primary key,
  game         text not null,
  from_child   uuid not null references public.profiles(id) on delete cascade,
  to_child     uuid not null references public.profiles(id) on delete cascade,
  items        jsonb not null,
  from_score   int, from_total int, from_secs int,
  to_score     int, to_total int, to_secs int,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '7 days'
);
create index on public.challenges(from_child);
create index on public.challenges(to_child);

-- Ideas and feedback from parents. Read them in Supabase > Table Editor.
create table public.feedback (
  id          bigint generated always as identity primary key,
  parent_id   uuid references public.profiles(id) on delete set null,
  message     text not null check (char_length(message) between 1 and 4000),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.is_parent_of(child uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = child and p.parent_id = auth.uid());
$$;

create or replace function public.my_role()
returns text language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.new_friend_code()
returns text language plpgsql volatile set search_path = '' as $$
declare c text;
begin
  loop
    -- 6 characters, no look-alikes (0/O, 1/I)
    select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random()*32)::int, 1), '')
      into c from generate_series(1,6);
    exit when not exists (select 1 from public.profiles where friend_code = c);
  end loop;
  return c;
end $$;

-- ---------------------------------------------------------------------------
-- New accounts: parents need a valid invite code; children need a parent token.
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  r text := meta->>'role';
  inv public.invite_codes;
  tok public.child_tokens;
  par public.profiles;
begin
  if r = 'parent' then
    select * into inv from public.invite_codes
      where code = upper(trim(meta->>'invite_code')) and active and uses < max_uses for update;
    if not found then raise exception 'INVALID_INVITE'; end if;
    update public.invite_codes set uses = uses + 1 where code = inv.code;
    insert into public.profiles (id, role, nickname, invite_code)
      values (new.id, 'parent', left(coalesce(nullif(trim(meta->>'nickname'),''), 'Parent'), 24), inv.code);
  elsif r = 'child' then
    delete from public.child_tokens where token = (meta->>'token')::uuid and expires_at > now()
      returning * into tok;
    if not found then raise exception 'INVALID_CHILD_TOKEN'; end if;
    select * into par from public.profiles where id = tok.parent_id;
    insert into public.profiles (id, role, nickname, username, parent_id, invite_code, friend_code)
      values (new.id, 'child', left(trim(meta->>'nickname'), 24), lower(meta->>'username'),
              par.id, par.invite_code, public.new_friend_code());
    insert into public.child_settings (child_id, game, settings) values
      (new.id, 'english', '{"dailyMinutes":15,"target":400,"perDay":10,"level":"auto"}'),
      (new.id, 'maths',   '{"dailyMinutes":15,"target":400,"perDay":10,"level":"auto","timer":"auto"}');
  else
    raise exception 'INVALID_ROLE';
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row level security: who can see and change what
-- ---------------------------------------------------------------------------

alter table public.invite_codes     enable row level security;
alter table public.profiles         enable row level security;
alter table public.child_tokens     enable row level security;
alter table public.child_settings   enable row level security;
alter table public.progress         enable row level security;
alter table public.progress_backups enable row level security;
alter table public.events           enable row level security;
alter table public.daily_time       enable row level security;
alter table public.weekly_xp        enable row level security;
alter table public.friendships      enable row level security;
alter table public.challenges       enable row level security;
alter table public.feedback         enable row level security;
-- invite_codes, child_tokens, progress_backups: no policies, so only the
-- dashboard and the functions below can touch them.

create policy "see self and own children" on public.profiles for select
  using (id = auth.uid() or parent_id = auth.uid());
create policy "parent edits own children" on public.profiles for update
  using (parent_id = auth.uid()) with check (parent_id = auth.uid());
create policy "parent edits self" on public.profiles for update
  using (id = auth.uid() and role = 'parent') with check (id = auth.uid() and role = 'parent' and parent_id is null);

create policy "child reads, parent reads" on public.child_settings for select
  using (child_id = auth.uid() or public.is_parent_of(child_id));
create policy "parent writes" on public.child_settings for insert
  with check (public.is_parent_of(child_id));
create policy "parent updates" on public.child_settings for update
  using (public.is_parent_of(child_id)) with check (public.is_parent_of(child_id));

create policy "child and parent read" on public.progress for select
  using (child_id = auth.uid() or public.is_parent_of(child_id));
-- children write progress only through save_progress()

create policy "child and parent read" on public.events for select
  using (child_id = auth.uid() or public.is_parent_of(child_id));
create policy "child logs own" on public.events for insert
  with check (child_id = auth.uid());

create policy "child and parent read" on public.daily_time for select
  using (child_id = auth.uid() or public.is_parent_of(child_id));

create policy "child and parent read" on public.weekly_xp for select
  using (child_id = auth.uid() or public.is_parent_of(child_id));

create policy "parent sends feedback" on public.feedback for insert
  with check (parent_id = auth.uid() and public.my_role() = 'parent');

-- friendships and challenges are only reached through the functions below.

-- ---------------------------------------------------------------------------
-- Functions the app calls
-- ---------------------------------------------------------------------------

-- Parent: get a one-time token, then create the child's login with it.
create or replace function public.new_child_token()
returns uuid language plpgsql security definer set search_path = '' as $$
declare t uuid;
begin
  if public.my_role() is distinct from 'parent' then raise exception 'NOT_PARENT'; end if;
  if (select count(*) from public.profiles where parent_id = auth.uid()) >= 6 then raise exception 'TOO_MANY_CHILDREN'; end if;
  delete from public.child_tokens where expires_at < now();
  insert into public.child_tokens (parent_id) values (auth.uid()) returning token into t;
  return t;
end $$;

create or replace function public.username_taken(u text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where username = lower(u));
$$;

create or replace function public.set_child_password(child uuid, new_password text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_parent_of(child) then raise exception 'NOT_YOUR_CHILD'; end if;
  if char_length(new_password) < 6 then raise exception 'PASSWORD_TOO_SHORT'; end if;
  update auth.users set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf')),
    updated_at = now() where id = child;
end $$;

-- Deletes the child's login and, through cascades, every row about them.
create or replace function public.delete_child(child uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_parent_of(child) then raise exception 'NOT_YOUR_CHILD'; end if;
  delete from auth.users where id = child;
end $$;

-- Parent: delete self and all their children.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'parent' then raise exception 'NOT_PARENT'; end if;
  delete from auth.users where id in (select id from public.profiles where parent_id = auth.uid());
  delete from auth.users where id = auth.uid();
end $$;

-- Child: save progress. Only writes if the device copy is newer, so an old
-- offline iPad can never overwrite newer progress. Keeps a daily backup.
create or replace function public.save_progress(p_game text, p_data jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  stamp bigint := coalesce((p_data->>'updated')::bigint, 0);
  ver int := coalesce((p_data->>'v')::int, 1);
  cur public.progress;
begin
  if public.my_role() is distinct from 'child' then raise exception 'NOT_CHILD'; end if;
  if p_game !~ '^[a-z0-9-]{2,30}$' then raise exception 'BAD_GAME'; end if;
  if pg_column_size(p_data) > 400000 then raise exception 'TOO_BIG'; end if;
  select * into cur from public.progress where child_id = me and game = p_game for update;
  if found then
    if stamp <= cur.client_updated then return false; end if;
    if not exists (select 1 from public.progress_backups b where b.child_id = me and b.game = p_game
                   and b.backed_up_at > now() - interval '1 day') then
      insert into public.progress_backups (child_id, game, data, version) values (me, p_game, cur.data, cur.version);
      delete from public.progress_backups where child_id = me and backed_up_at < now() - interval '60 days';
    end if;
    update public.progress set data = p_data, version = ver, client_updated = stamp, updated_at = now()
      where child_id = me and game = p_game;
  else
    insert into public.progress (child_id, game, data, version, client_updated) values (me, p_game, p_data, ver, stamp);
  end if;
  return true;
end $$;

-- Child: add playing time (sent every 30 s or so). Returns seconds used today.
create or replace function public.add_time(p_game text, p_day date, p_seconds int)
returns int language plpgsql security definer set search_path = '' as $$
declare s int;
begin
  if public.my_role() is distinct from 'child' then raise exception 'NOT_CHILD'; end if;
  if p_day < current_date - 2 or p_day > current_date + 2 then raise exception 'BAD_DAY'; end if;
  insert into public.daily_time (child_id, game, day, seconds)
    values (auth.uid(), p_game, p_day, greatest(0, least(p_seconds, 300)))
    on conflict (child_id, game, day) do update set seconds = public.daily_time.seconds + excluded.seconds
    returning seconds into s;
  return s;
end $$;

create or replace function public.set_week_xp(p_game text, p_week date, p_xp int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'child' then raise exception 'NOT_CHILD'; end if;
  insert into public.weekly_xp (child_id, game, week_start, xp) values (auth.uid(), p_game, p_week, greatest(0, least(p_xp, 100000)))
    on conflict (child_id, game, week_start) do update set xp = excluded.xp, updated_at = now();
end $$;

-- Weekly leaderboard: children with the same invite code whose parent switched
-- it on. Only nicknames and avatars are returned. The caller always sees themself.
create or replace function public.leaderboard(p_game text, p_week date)
returns table (nickname text, xp int, wear jsonb, pet text, is_me boolean)
language sql stable security definer set search_path = '' as $$
  with me as (select invite_code as code from public.profiles where id = auth.uid())
  select pr.nickname, coalesce(w.xp, 0), sh.data->'wear', sh.data->>'pet', pr.id = auth.uid()
  from public.profiles pr
  join me on pr.invite_code = me.code
  left join public.weekly_xp w on w.child_id = pr.id and w.game = p_game and w.week_start = p_week
  left join public.progress sh on sh.child_id = pr.id and sh.game = 'shared'
  where pr.role = 'child' and (pr.leaderboard or pr.id = auth.uid() or pr.parent_id = auth.uid())
  order by 2 desc, 1
  limit 50;
$$;

-- Friends ------------------------------------------------------------------

create or replace function public.send_friend_request(p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare other public.profiles; me public.profiles;
begin
  select * into me from public.profiles where id = auth.uid() and role = 'child';
  if not found then raise exception 'NOT_CHILD'; end if;
  select * into other from public.profiles where friend_code = upper(trim(p_code)) and role = 'child';
  if not found then raise exception 'NO_SUCH_CODE'; end if;
  if other.id = me.id then raise exception 'THAT_IS_YOU'; end if;
  if (select count(*) from public.friendships where child_a = me.id and not (ok_parent_a and ok_parent_b)) >= 10 then
    raise exception 'TOO_MANY_REQUESTS'; end if;
  insert into public.friendships (child_a, child_b, ok_parent_a, ok_parent_b)
    values (me.id, other.id, other.parent_id = me.parent_id, other.parent_id = me.parent_id)
    on conflict do nothing;
  return other.nickname;
end $$;

-- For a child: their friends and requests. For a parent: their children's.
create or replace function public.friend_list()
returns table (id bigint, child_id uuid, child_nickname text, friend_id uuid, friend_nickname text,
               friend_wear jsonb, friend_pet text, active boolean, waiting_on_me boolean, i_asked boolean)
language sql stable security definer set search_path = '' as $$
  select f.id, mine.id, mine.nickname, oth.id, oth.nickname, sh.data->'wear', sh.data->>'pet',
         f.ok_parent_a and f.ok_parent_b,
         -- for a parent: does this request still need *my* approval?
         case when mine.id = f.child_a then not f.ok_parent_a else not f.ok_parent_b end,
         mine.id = f.child_a
  from public.friendships f
  join public.profiles mine on mine.id in (f.child_a, f.child_b)
       and (mine.id = auth.uid() or mine.parent_id = auth.uid())
  join public.profiles oth on oth.id = case when mine.id = f.child_a then f.child_b else f.child_a end
  left join public.progress sh on sh.child_id = oth.id and sh.game = 'shared'
  order by f.created_at desc;
$$;

create or replace function public.approve_friend(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare f public.friendships;
begin
  select * into f from public.friendships where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if public.is_parent_of(f.child_a) then update public.friendships set ok_parent_a = true where id = p_id; end if;
  if public.is_parent_of(f.child_b) then update public.friendships set ok_parent_b = true where id = p_id; end if;
  if not (public.is_parent_of(f.child_a) or public.is_parent_of(f.child_b)) then raise exception 'NOT_YOUR_CHILD'; end if;
end $$;

-- Either child, or either parent, can end a friendship or decline a request.
create or replace function public.remove_friend(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare f public.friendships;
begin
  select * into f from public.friendships where id = p_id;
  if not found then return; end if;
  if auth.uid() in (f.child_a, f.child_b) or public.is_parent_of(f.child_a) or public.is_parent_of(f.child_b) then
    delete from public.friendships where id = p_id;
  else raise exception 'NOT_ALLOWED'; end if;
end $$;

create or replace function public.are_friends(x uuid, y uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f where f.ok_parent_a and f.ok_parent_b
    and ((f.child_a = x and f.child_b = y) or (f.child_a = y and f.child_b = x)));
$$;

-- Challenges -----------------------------------------------------------------

create or replace function public.create_challenge(p_friend uuid, p_game text, p_items jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare cid bigint;
begin
  if public.my_role() is distinct from 'child' then raise exception 'NOT_CHILD'; end if;
  if not public.are_friends(auth.uid(), p_friend) then raise exception 'NOT_FRIENDS'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 3 and 20 then raise exception 'BAD_ITEMS'; end if;
  if (select count(*) from public.challenges where from_child = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'TOO_MANY_TODAY'; end if;
  insert into public.challenges (game, from_child, to_child, items) values (p_game, auth.uid(), p_friend, p_items)
    returning id into cid;
  return cid;
end $$;

create or replace function public.submit_challenge(p_id bigint, p_score int, p_total int, p_secs int)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.challenges;
begin
  select * into c from public.challenges where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_score < 0 or p_score > p_total or p_total > 20 then raise exception 'BAD_SCORE'; end if;
  if c.from_child = auth.uid() and c.from_score is null then
    update public.challenges set from_score = p_score, from_total = p_total, from_secs = p_secs where id = p_id;
  elsif c.to_child = auth.uid() and c.to_score is null then
    update public.challenges set to_score = p_score, to_total = p_total, to_secs = p_secs where id = p_id;
  else raise exception 'ALREADY_PLAYED'; end if;
end $$;

-- A child's challenges (both directions), or a parent's children's.
create or replace function public.challenge_list()
returns table (id bigint, game text, items jsonb, mine_is_from boolean, child_id uuid, child_nickname text, friend_nickname text,
               my_score int, my_total int, my_secs int, their_score int, their_total int, their_secs int,
               created_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.game, c.items, mine.id = c.from_child, mine.id, mine.nickname, oth.nickname,
    case when mine.id = c.from_child then c.from_score else c.to_score end,
    case when mine.id = c.from_child then c.from_total else c.to_total end,
    case when mine.id = c.from_child then c.from_secs else c.to_secs end,
    case when mine.id = c.from_child then c.to_score else c.from_score end,
    case when mine.id = c.from_child then c.to_total else c.from_total end,
    case when mine.id = c.from_child then c.to_secs else c.from_secs end,
    c.created_at, c.expires_at
  from public.challenges c
  join public.profiles mine on mine.id in (c.from_child, c.to_child) and (mine.id = auth.uid() or mine.parent_id = auth.uid())
  join public.profiles oth on oth.id = case when mine.id = c.from_child then c.to_child else c.from_child end
  where c.created_at > now() - interval '30 days'
  order by c.created_at desc
  limit 60;
$$;

-- ---------------------------------------------------------------------------
-- Permissions for the app's logged-in users
-- ---------------------------------------------------------------------------

revoke all on all functions in schema public from public, anon;
grant execute on function
  public.new_child_token(), public.username_taken(text), public.set_child_password(uuid, text),
  public.delete_child(uuid), public.delete_my_account(), public.save_progress(text, jsonb),
  public.add_time(text, date, int), public.set_week_xp(text, date, int), public.leaderboard(text, date),
  public.send_friend_request(text), public.friend_list(), public.approve_friend(bigint),
  public.remove_friend(bigint), public.create_challenge(uuid, text, jsonb),
  public.submit_challenge(bigint, int, int, int), public.challenge_list(),
  public.is_parent_of(uuid), public.my_role()
to authenticated;

-- Table access. Grant exactly what the app needs; row level security above
-- still decides which rows. (New Supabase projects may not grant anything by
-- default, and older ones grant everything, so start from nothing.)
revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.child_settings, public.progress, public.events,
  public.daily_time, public.weekly_xp to authenticated;
grant update (nickname, leaderboard) on public.profiles to authenticated;
grant insert, update on public.child_settings to authenticated;
grant insert on public.events, public.feedback to authenticated;
grant usage on all sequences in schema public to authenticated;
grant all on all tables in schema public to service_role;

-- One starter invite code. Change it or add more in Table Editor > invite_codes.
insert into public.invite_codes (code, label, max_uses) values ('ALEYNA-FRIENDS', 'First families', 50);

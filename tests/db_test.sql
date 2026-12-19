\set ON_ERROR_STOP 1
-- helpers: act as a user
create or replace function pg_temp.noop() returns void language sql as $$ select $$;
-- parent signups
insert into auth.users (id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','pa@x.com','{"role":"parent","invite_code":"aleyna-friends","nickname":"Praveen"}'),
 ('00000000-0000-0000-0000-0000000000b1','pb@x.com','{"role":"parent","invite_code":"ALEYNA-FRIENDS","nickname":"Bob"}');
do $$ begin
  begin insert into auth.users (email,raw_user_meta_data) values ('bad@x.com','{"role":"parent","invite_code":"NOPE"}');
    raise exception 'should have failed'; exception when others then if sqlerrm <> 'INVALID_INVITE' then raise; end if; end;
  begin insert into auth.users (email,raw_user_meta_data) values ('kid@x.com','{"role":"child","token":"00000000-0000-0000-0000-000000000000","username":"kid","nickname":"K"}');
    raise exception 'should have failed'; exception when others then if sqlerrm <> 'INVALID_CHILD_TOKEN' then raise; end if; end;
end $$;
select code, uses from invite_codes;

-- parent A makes a token and child
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select new_child_token() as tok \gset
reset role;
insert into auth.users (id,email,raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a2','aleyna@kids.x',
  json_build_object('role','child','token',:'tok','username','Aleyna','nickname','Aley')::jsonb);
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
select new_child_token() as tok2 \gset
reset role;
insert into auth.users (id,email,raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000b2','bobkid@kids.x',
  json_build_object('role','child','token',:'tok2','username','bobkid','nickname','Bobby')::jsonb);
-- token reuse fails
do $$ begin
  begin insert into auth.users (email,raw_user_meta_data) values ('k2@x.com', json_build_object('role','child','token',current_setting('my.tok', true),'username','k2','nickname','K2')::jsonb);
  exception when others then null; end; end $$;
select role, nickname, username, parent_id is not null as has_parent, invite_code, length(friend_code) from profiles order by created_at, role;

-- child A saves progress
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
select save_progress('english', '{"v":2,"updated":100,"xp":10}') as first_save;
select save_progress('english', '{"v":2,"updated":50,"xp":1}') as older_ignored;
select save_progress('english', '{"v":2,"updated":200,"xp":20}') as newer_saved;
select save_progress('shared', '{"v":1,"updated":1,"wear":{"skin":"sk-1"},"pet":"cat"}');
select data->>'xp' as xp from progress where game='english';
select add_time('english', current_date, 30), add_time('english', current_date, 999);
select set_week_xp('english', '2026-12-14', 120);
insert into events (child_id, game, kind, item_id, ok) values (auth.uid(), 'english', 'answer', 'e1', true);
select count(*) as child_sees_settings from child_settings;
-- child cannot change settings / own profile / others' progress
update child_settings set settings = '{}' ; select count(*) filter (where settings = '{}') as wiped from child_settings;
do $$ begin begin update profiles set leaderboard = true where id = auth.uid(); exception when others then raise notice 'child profile update blocked: %', sqlerrm; end; end $$;
select count(*) as rows_updated_check from profiles where leaderboard;
do $$ begin begin insert into progress (child_id, game, data) values (auth.uid(), 'x', '{}'); raise exception 'BAD'; exception when insufficient_privilege then raise notice 'direct progress insert blocked'; end; end $$;
select friend_code as fc_a from profiles where id = auth.uid() \gset

-- child B: cannot see A, sends friend request using A's code
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select count(*) as b_sees_profiles from profiles;
select count(*) as b_sees_a_progress from progress;
select save_progress('english', '{"v":2,"updated":5,"xp":99}');
select set_week_xp('english', '2026-12-14', 300);
select send_friend_request(:'fc_a') as befriended;
select friend_nickname, active from friend_list();
do $$ begin begin perform create_challenge('00000000-0000-0000-0000-0000000000a2','english','["e1","e2","e3"]'); raise exception 'BAD'; exception when others then if sqlerrm <> 'NOT_FRIENDS' then raise; end if; end; end $$;
-- leaderboard before opt-in: B sees only self
select nickname, xp, is_me from leaderboard('english','2026-12-14');

-- parent A: sees own child only, approves friend, opts in leaderboard, edits settings
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select nickname from profiles order by nickname;
select count(*) as a_sees_progress from progress;
select child_nickname, friend_nickname, active, waiting_on_me from friend_list();
select approve_friend(id) from friend_list();
update profiles set leaderboard = true where id = '00000000-0000-0000-0000-0000000000a2';
update child_settings set settings = settings || '{"dailyMinutes":20}' where game = 'english';
select settings->>'dailyMinutes' as mins from child_settings where game='english';
do $$ begin begin update profiles set invite_code = 'X' where id = '00000000-0000-0000-0000-0000000000a2'; raise exception 'BAD'; exception when insufficient_privilege then raise notice 'invite code change blocked'; end; end $$;
-- parent A can't touch B's child
do $$ begin begin perform delete_child('00000000-0000-0000-0000-0000000000b2'); raise exception 'BAD'; exception when others then if sqlerrm <> 'NOT_YOUR_CHILD' then raise; end if; end; end $$;
select set_child_password('00000000-0000-0000-0000-0000000000a2', 'newpass1');
-- parent B approves
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
select approve_friend(id) from friend_list();
select child_nickname, friend_nickname, active from friend_list();
-- child B: leaderboard shows A (opted in) + self; challenge works
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select nickname, xp, wear, pet, is_me from leaderboard('english','2026-12-14');
select create_challenge('00000000-0000-0000-0000-0000000000a2','english','["e1","e2","e3"]') as cid \gset
select submit_challenge(:cid, 2, 3, 40);
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
select friend_nickname, my_score, their_score from challenge_list();
select submit_challenge(:cid, 3, 3, 35);
select set_config('my.cid', :'cid', false);
do $$ begin begin perform submit_challenge(current_setting('my.cid')::bigint, 3, 3, 1); raise exception 'BAD'; exception when others then if sqlerrm <> 'ALREADY_PLAYED' then raise; end if; end; end $$;
select friend_nickname, my_score, their_score from challenge_list();
-- feedback
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
insert into feedback (parent_id, message) values (auth.uid(), 'Add a spelling bee mode');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
do $$ begin begin insert into feedback (parent_id, message) values (auth.uid(), 'hi'); raise exception 'BAD'; exception when insufficient_privilege then raise notice 'child feedback blocked'; end; end $$;
-- parent deletes child B side
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
select delete_child('00000000-0000-0000-0000-0000000000b2');
reset role;
select count(*) as profiles_left, (select count(*) from friendships) as friendships_left, (select count(*) from challenges) as challenges_left from profiles;
select (select encrypted_password from auth.users where id='00000000-0000-0000-0000-0000000000a2') = extensions.crypt('newpass1', (select encrypted_password from auth.users where id='00000000-0000-0000-0000-0000000000a2')) as pw_ok;

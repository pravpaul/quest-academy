# Quest Academy

Game-style English and Maths practice for Grade 6 ICSE, with logins for children and parents.

- **Word Quest** (English): a grammar quest, reading aloud, fix-the-passage and a lesson.
- **Maths Quest** (Maths): division, then ratio and proportion, with reading checks, lessons and Bob the helper. (Its folder is still `ratio-rush`, so old links keep working.)
- Parents pick Easy, Medium or Hard. No question is ever given twice, there is no countdown on a question, and answers show only when asked for.
- Children log in with a username and password. Parents log in with email.
- Parents see a weekly summary per subject, set a daily time limit and weekly target per subject, approve friends and switch leaderboards on or off.
- Friend challenges (same 8 questions, best score wins) and weekly leaderboards for children who joined with the same invite code.

It is a plain static site (no build step) plus one small function on **Netlify**, with **Supabase** for logins and saved progress.

```
public/                  the website Netlify serves
  index.html             login + kids' home (js/hub.js)
  parent.html            parent page (js/parent.js)
  privacy.html
  config.js              Supabase URL + anon key
  js/qa.js               logins, saving, time limits, answer log (used by every page)
  js/play.js             links the practice pages to the login, settings, coins and round notes
  js/avatar.js           avatar, pet and world drawings shared by all games
  games/<game>/          the map, avatar, pets, badges and friend challenges
  games/<game>/play/     the daily practice
  content/*-v2.json      the questions now in use
  content/english.json, maths.json   the first set, kept for older challenges and records
netlify/functions/bob.mjs  Bob's AI replies
supabase/migrations/     database changes, run in order
tests/                   database tests and a local end-to-end test
```

## First-time setup

### 1. Supabase
1. Create a project at supabase.com (region: Mumbai).
2. **SQL Editor → New query**: paste all of `supabase/migrations/0001_init.sql` and press **Run**.
3. **Authentication → Sign In / Providers → Email**: turn **off** "Confirm email". (Children's logins have no real email, so they can't confirm one.)
4. **Authentication → URL Configuration**: set **Site URL** to your Netlify address (e.g. `https://quest-academy.netlify.app`) and add `https://quest-academy.netlify.app/**` to Redirect URLs. This makes "forgot password" emails work.
5. **Project Settings → API**: copy the **Project URL** and the **anon public** key into `public/config.js`. Never use the `service_role` key anywhere in this site.

### 2. Netlify
1. **Add new site → Import an existing project → GitHub** and pick this repo.
2. Build command: leave empty. Publish directory: `public` (already set in `netlify.toml`).
3. Every push to `main` deploys. Every pull request gets its own preview link.

### 3. Invite codes
The first code is `ALEYNA-FRIENDS` (50 sign-ups). Add or switch off codes in **Supabase → Table Editor → invite_codes**. Share sign-up links like `https://quest-academy.netlify.app/?invite=ALEYNA-FRIENDS`.

Parent ideas from the "Send ideas" box are in **Table Editor → feedback**.

## Bob the helper

Bob gives written hints. If a parent ticks "Let Bob the helper talk using AI" in Settings (off by default), `netlify/functions/bob.mjs` asks Claude through Netlify's AI Gateway, which uses the site's Netlify credits, so no key is stored here. It needs a logged-in child, that setting, and allows 40 replies per child in 24 hours. Optional Netlify environment variables: `BOB_MODEL`, `BOB_DAILY`.

## Easy-to-change choices

- Reading voice: Voice 1, recorded in `games/word-quest/play/audio/`. Changing it means making new clips.
- Hints per fix-the-passage text: `hintsPerPassage` in `content/english-v2.json` (now 2).
- When Bob says which reading choice to tap: `TELL_AFTER` in `games/ratio-rush/play/tutor.js` (now the 3rd ask, 99 = never).

## Adding questions

Questions live in `public/content/*.json`, not in the game code.

- Every question has a permanent `id`. **Never reuse or change an id**: saved progress (missed questions, review dates, challenges) points at it.
- To stop using a question, add `"retired": true` rather than deleting it.
- New ids should follow the existing pattern for the topic (e.g. `t45`, `w87`).
- New topics need an entry in that file's `topics` list.

## Adding features without breaking progress

Saved progress is stored per child per game in the `progress` table (`data` column) and on the device.

1. **Only add fields.** Don't rename or remove saved fields. If something must change shape, bump `s.v` in the game's `tidy()` function and convert older data there. `tidy()` runs every time progress loads.
2. **Shared across games** (avatar, pets, eggs) is the list `SHARED_KEYS` in `js/qa.js`. Coins, XP and streaks are per game.
3. **Avatar items and pets** live in `js/avatar.js`. Ids are permanent, like question ids.
4. **New game:** add it to `GAMES` and `DEFAULT_SETTINGS` in `js/qa.js`, add `public/content/<game>.json`, and add its default settings to the `handle_new_user` function in a new migration.
5. **Database changes** go in a new file, `supabase/migrations/0002_<what>.sql`, and so on. Never edit a migration that has already been run.
6. **Try changes on the pull request's preview link** before merging. Preview links use the same database, so test with a test child account.
7. **Undo:** Netlify → Deploys → pick an older deploy → "Publish deploy". The server also keeps a daily copy of each child's progress for 60 days in `progress_backups`.

### Restoring a child's progress from a backup
In the SQL Editor:
```sql
-- find the child and pick a backup
select b.id, p.nickname, b.game, b.backed_up_at from progress_backups b join profiles p on p.id = b.child_id order by b.backed_up_at desc;
-- restore it (replace 123). The new updated stamp makes it win over the device copy.
update progress set data = jsonb_set(b.data, '{updated}', to_jsonb((extract(epoch from now())*1000)::bigint)), client_updated = (extract(epoch from now())*1000)::bigint
from progress_backups b where b.id = 123 and progress.child_id = b.child_id and progress.game = b.game;
```

## How the pieces fit

- **Children's logins.** A child's username becomes a hidden email, `<username>@kids.quest-academy.app`. No email is ever sent to it. Parents create child logins from the parent page using a one-time token, so nobody can create a child account without a parent.
- **Who sees what.** This is enforced by the database (row level security), not just the app. Parents see only their children. Children see only themselves. Friends need both parents' approval. Leaderboards show only children whose parent switched them on, within the same invite code.
- **Saving.** Every change saves to the device at once and to Supabase about 1.5 seconds later. If the iPad is offline, it keeps trying. The server ignores a save older than what it already has, so an old device can't overwrite newer progress.
- **Time limits.** Each game counts active minutes (screen on, touched in the last 90 seconds) per subject per day. Once the parent's limit is reached, the daily quest locks until tomorrow. A round already in progress can finish.

## Tests

`npm install`, then `node tests/smoke/smoke.mjs [screenshot folder]` plays both games, Bob, a challenge and the parent page in about 30 seconds against an in-memory stand-in for Supabase and Claude (needs Playwright). The older `tests/local/e2e.js` was written for the first version of the games.

`tests/db_test.sql` checks the database rules against a local Postgres. `tests/local/` runs the whole site locally with real Supabase Auth (GoTrue) and PostgREST, and drives two families through sign-up, play, friends, a challenge and the time limit in Chrome. See `tests/README.md`.

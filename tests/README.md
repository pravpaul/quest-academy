# Tests

## Database rules (`db_test.sql`)
Runs the migration against a plain local Postgres with a tiny stand-in for Supabase's `auth` schema, then checks who can see and change what (parents, children, friends, challenges, leaderboards, deletes).

```sh
createdb qa
psql -d qa -v ON_ERROR_STOP=1 -f tests/auth_stub.sql -f supabase/migrations/0001_init.sql
psql -d qa -v ON_ERROR_STOP=1 -f tests/db_test.sql
```

## Whole site, end to end (`local/`)
Runs the real Supabase Auth server (GoTrue) and PostgREST against a local Postgres, serves `public/` on http://localhost:8000 with the same URL layout as Supabase, and drives Chrome with Playwright through: two parents signing up, adding children, playing both games, friend requests and approvals, a maths challenge, settings, feedback and the daily time limit.

1. Download the GoTrue (`supabase/auth`) and PostgREST release binaries into `/tmp/bins` (GoTrue's `migrations` folder too).
2. `bash tests/local/rebuild.sh`, then start GoTrue (`auth serve` with `auth.env`) and `node tests/local/server.js /tmp/sbtest/site`.
3. `npm i playwright-core` and `node tests/local/e2e.js`. Screenshots go to `/tmp/shots`.

`db.sql` deliberately gives the app's roles no default table access, like a new Supabase project, so missing grants show up here first.

set -e
REPO=${REPO:-$(cd "$(dirname "$0")/../.." && pwd)}
cd /tmp/sbtest
pkill -f "postgrest pgrst.conf" || true
su postgres -c "psql -q -f roles.sql; dropdb --if-exists sb; createdb sb; psql -q -d sb -v ON_ERROR_STOP=1 -f db.sql"
(set -a; . ./auth.env; set +a; /tmp/bins/auth migrate >/dev/null 2>&1)
su postgres -c "psql -q -d sb -v ON_ERROR_STOP=1 -f $REPO/supabase/migrations/0001_init.sql"
nohup /tmp/bins/postgrest pgrst.conf > pgrst.log 2>&1 &
sleep 2
rm -rf site && cp -r $REPO/public site
printf "window.QA_CONFIG = { supabaseUrl: 'http://localhost:8000', supabaseAnonKey: '%s', childEmailDomain: 'kids.quest-academy.app' };\n" "$(cat anon.key)" > site/config.js
echo rebuilt

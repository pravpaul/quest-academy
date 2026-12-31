// A small in-memory stand-in for Supabase, Netlify's function host and Claude, for smoke.mjs only.
// It does NOT check the database rules; tests/db_test.sql does that.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg' };
export const PORT = 8123, BASE = 'http://localhost:' + PORT;
const U = { kid: '00000000-0000-4000-8000-000000000001', par: '00000000-0000-4000-8000-000000000002' };
export const db = {
  profiles: [{ id: U.kid, role: 'child', nickname: 'Tester', username: 'tester', parent_id: U.par, friend_code: 'AAAA11', invite_code: 'X', leaderboard: false }, { id: U.par, role: 'parent', nickname: 'Parent', invite_code: 'X' }],
  child_settings: [], progress: [], daily_time: [], events: [], feedback: [], challenges: []
};
export const ids = U, claude = { calls: [], say: () => 'All 4 boxes hold it together. Will 1 box be more or less?\nCHOICES: More | Less' };
process.env.QA_SUPABASE_URL = BASE; process.env.ANTHROPIC_BASE_URL = BASE + '/claude'; process.env.ANTHROPIC_API_KEY = 'test-key-not-real';
const bob = (await import('../../netlify/functions/bob.mjs')).default;
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const session = id => { const exp = Math.floor(Date.now() / 1000) + 36000, user = { id, aud: 'authenticated', role: 'authenticated', email: 'x@example.test' }; return { access_token: `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: id, exp })}.sig`, token_type: 'bearer', expires_in: 36000, expires_at: exp, refresh_token: 'r' + id, user }; };
const uidOf = req => { try { return JSON.parse(Buffer.from(req.headers.authorization.split('.')[1], 'base64url')).sub; } catch (e) { return null; } };
const upsert = (t, keys, row) => { const x = db[t].find(r => keys.every(k => r[k] === row[k])); x ? Object.assign(x, row) : db[t].push({ ...row }); };
const RPC = {
  save_progress: (u, a) => { upsert('progress', ['child_id', 'game'], { child_id: u, game: a.p_game, data: a.p_data, updated_at: new Date().toISOString() }); return true; },
  add_time: (u, a) => { const r = db.daily_time.find(x => x.child_id === u && x.game === a.p_game && x.day === a.p_day); r ? r.seconds += a.p_seconds : db.daily_time.push({ child_id: u, game: a.p_game, day: a.p_day, seconds: a.p_seconds }); return true; },
  set_week_xp: () => true, friend_list: () => [{ id: 1, child_id: U.kid, friend_id: 'f1', friend_nickname: 'Pal', active: true, waiting_on_me: false }],
  challenge_list: () => db.challenges, leaderboard: () => [], submit_challenge: (u, a) => { db.submitted = a; return true; },
  create_challenge: (u, a) => { db.challenges.push({ id: 7, child_id: u, game: a.p_game, items: a.p_items, friend_nickname: 'Pal', my_score: null, their_score: null, their_total: null }); return 7; }
};
export const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, BASE), json = (s, b, h = {}) => { res.writeHead(s, { 'content-type': 'application/json', ...h }); res.end(req.method === 'HEAD' ? undefined : JSON.stringify(b)); };
  let raw = ''; for await (const c of req) raw += c; const body = raw ? JSON.parse(raw) : null, p = url.pathname;
  if (p === '/api/bob') { const r = await bob(new Request(BASE + p, { method: req.method, headers: req.headers, body: raw || undefined })); return json(r.status, await r.json()); }
  if (p === '/claude/v1/messages') { claude.calls.push(body); return json(200, { id: 'm', type: 'message', role: 'assistant', model: body.model, content: [{ type: 'text', text: claude.say() }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }); }
  if (p === '/auth/v1/token') return json(200, session(body.email && body.email.startsWith('parent') ? U.par : U.kid));
  if (p === '/auth/v1/user') { const u = uidOf(req); return u ? json(200, { id: u }) : json(401, {}); }
  if (p.startsWith('/auth/')) return json(200, {});
  if (p.startsWith('/rest/v1/rpc/')) { const f = RPC[p.slice(13)]; return f ? json(200, f(uidOf(req), body || {})) : json(404, { message: 'no rpc ' + p }); }
  if (p.startsWith('/rest/v1/')) {
    const t = p.slice(9); if (!db[t]) return json(404, { message: 'no table ' + t });
    if (req.method === 'POST') { for (const r of [].concat(body)) t === 'child_settings' ? upsert(t, ['child_id', 'game'], r) : db[t].push({ at: new Date().toISOString(), ...r }); res.writeHead(201); return res.end(); }
    let rows = db[t]; for (const [k, v] of url.searchParams) { if (v.startsWith('eq.')) rows = rows.filter(r => String(r[k]) === v.slice(3)); else if (v.startsWith('gte.')) rows = rows.filter(r => String(r[k]) >= v.slice(4)); }
    if (/pgrst.object/.test(req.headers.accept || '')) return rows.length ? json(200, rows[0]) : json(406, { code: 'PGRST116', message: 'no rows', details: 'The result contains 0 rows' });
    return json(200, rows, { 'content-range': `${rows.length ? '0-' + (rows.length - 1) : '*'}/${rows.length}` });
  }
  if (p === '/config.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(`window.QA_CONFIG={supabaseUrl:'${BASE}',supabaseAnonKey:'k',childEmailDomain:'kids.test'};`); }
  let f = path.join(ROOT, decodeURIComponent(p)); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) return json(404, { p });
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});

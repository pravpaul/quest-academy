/* Quest Academy client library.
   Handles logins, saving progress (to Supabase, with a copy on the device),
   daily time limits, the answer log, friends, challenges and leaderboards.
   Every game page and the home and parent pages load this file. */
(function () {
  'use strict';
  const C = window.QA_CONFIG || {};
  const configured = !!(C.supabaseUrl && C.supabaseAnonKey && !/PASTE/.test(C.supabaseUrl + C.supabaseAnonKey));
  const sb = configured && window.supabase
    ? window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'qa-auth' } })
    : null;

  // Progress fields shared by every game (avatar, pets, eggs). Coins stay per game.
  const SHARED_KEYS = ['owned', 'wear', 'pets', 'pet', 'eggs'];
  const GAMES = {
    english: { title: 'Word Quest', subject: 'English', path: '/games/word-quest/' },
    maths: { title: 'Maths Quest', subject: 'Maths', path: '/games/ratio-rush/' }
  };
  const DEFAULT_SETTINGS = {
    english: { dailyMinutes: 15, target: 400, perDay: 10, level: 'auto' },
    maths: { dailyMinutes: 15, target: 400, perDay: 10, level: 'auto', timer: 'auto' }
  };

  /* ---------- small helpers ---------- */
  const pad = n => String(n).padStart(2, '0');
  const fmt = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => fmt(new Date());
  const monday = (s = today()) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return fmt(d); };
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return fmt(d); };
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function must(p) { const { data, error } = await p; if (error) throw error; return data; }

  const MESSAGES = {
    INVALID_INVITE: 'That invite code is not right, or it has been used up.',
    'Database error saving new user': 'That invite code is not right, or it has been used up.',
    'Invalid login credentials': 'That username or password is not right. Try again!',
    'User already registered': 'There is already an account with that email. Try logging in.',
    NOT_YOUR_CHILD: 'That child is not linked to your account.',
    TOO_MANY_CHILDREN: 'You can add up to 6 children.',
    PASSWORD_TOO_SHORT: 'The password needs at least 6 characters.',
    NO_SUCH_CODE: 'No one has that friend code. Check the letters and try again.',
    THAT_IS_YOU: "That's your own friend code!",
    TOO_MANY_REQUESTS: 'You have lots of friend requests waiting. Ask a parent to approve them first.',
    NOT_FRIENDS: 'You can only challenge friends your parent has approved.',
    TOO_MANY_TODAY: "That's 10 challenges today. Try again tomorrow!",
    ALREADY_PLAYED: 'This challenge has already been played.',
    'Failed to fetch': 'Could not reach the internet. Check the Wi-Fi and try again.'
  };
  function friendly(e) {
    const m = (e && (e.message || e.error_description || e)) + '';
    for (const [k, v] of Object.entries(MESSAGES)) if (m.includes(k)) return v;
    if (/password/i.test(m) && /6/.test(m)) return MESSAGES.PASSWORD_TOO_SHORT;
    return m || 'Something went wrong. Please try again.';
  }

  /* ---------- accounts ---------- */
  const childEmail = u => `${String(u).trim().toLowerCase()}@${C.childEmailDomain || 'kids.quest-academy.app'}`;
  const validUsername = u => /^[a-z0-9_]{3,20}$/.test(String(u).trim().toLowerCase());

  async function session() {
    if (!sb) return null;
    try { const { data } = await sb.auth.getSession(); return data.session; } catch (e) { return null; }
  }
  async function loadProfile(uid) {
    try {
      const p = await must(sb.from('profiles').select('*').eq('id', uid).single());
      ls.set('qa:profile:' + uid, p);
      return p;
    } catch (e) { return ls.get('qa:profile:' + uid); }
  }
  async function me() {
    const s = await session(); if (!s) return null;
    const p = await loadProfile(s.user.id);
    return p ? { user: s.user, profile: p } : null;
  }
  async function signInChild(username, password) {
    if (!sb) throw new Error('The site is not set up yet.');
    return must(sb.auth.signInWithPassword({ email: childEmail(username), password }));
  }
  async function signInParent(email, password) {
    if (!sb) throw new Error('The site is not set up yet.');
    return must(sb.auth.signInWithPassword({ email: email.trim(), password }));
  }
  async function signUpParent({ email, password, nickname, invite }) {
    if (!sb) throw new Error('The site is not set up yet.');
    const data = await must(sb.auth.signUp({
      email: email.trim(), password,
      options: { data: { role: 'parent', invite_code: invite.trim().toUpperCase(), nickname: nickname.trim() }, emailRedirectTo: location.origin + '/parent.html' }
    }));
    return data;
  }
  async function resetParentPassword(email) {
    return must(sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + '/parent.html#reset' }));
  }
  async function signOut() { if (sb) { try { await sb.auth.signOut(); } catch (e) {} } }

  // Parent: make a child login. Uses a throwaway client so the parent stays signed in.
  async function createChild({ nickname, username, password }) {
    username = String(username).trim().toLowerCase();
    if (!validUsername(username)) throw new Error('Usernames are 3 to 20 letters, numbers or _ (no spaces).');
    if (!nickname.trim()) throw new Error('Please enter a nickname.');
    if (String(password).length < 6) throw new Error(MESSAGES.PASSWORD_TOO_SHORT);
    if (await must(sb.rpc('username_taken', { u: username }))) throw new Error('That username is taken. Try adding a number.');
    const token = await must(sb.rpc('new_child_token'));
    const tmp = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'qa-tmp' } });
    const { error } = await tmp.auth.signUp({ email: childEmail(username), password, options: { data: { role: 'child', token, username, nickname: nickname.trim() } } });
    if (error) throw error;
    try { await tmp.auth.signOut(); } catch (e) {}
  }

  /* ---------- saving ---------- */
  // Saves to the device at once and to the server shortly after. Keeps trying
  // when offline. The server ignores a save that is older than what it has.
  function makeSaver(uid, key) {
    const lk = `qa:${uid}:${key}`;
    let pending = null, timer = null, busy = false;
    async function flush() {
      clearTimeout(timer); timer = null;
      if (!pending || busy || !sb) return;
      busy = true;
      const data = pending; pending = null;
      try { await must(sb.rpc('save_progress', { p_game: key, p_data: data })); status('saved'); }
      catch (e) { if (!pending) pending = data; status('offline'); timer = setTimeout(flush, 20000); }
      busy = false;
      if (pending && !timer) timer = setTimeout(flush, 1500);
    }
    return {
      local: () => ls.get(lk),
      set(data) { ls.set(lk, data); pending = data; if (!timer) timer = setTimeout(flush, 1500); },
      flush
    };
  }
  let statusCb = null;
  function status(s) { if (statusCb) statusCb(s); }
  const newer = (a, b) => ((a && a.updated) || 0) >= ((b && b.updated) || 0) ? a : b;

  /* ---------- answer log ---------- */
  function makeLog(uid, game) {
    const lk = `qa:${uid}:events`;
    let q = ls.get(lk) || [], busy = false;
    async function flush() {
      if (busy || !q.length || !sb) return;
      busy = true;
      const batch = q.slice(0, 50);
      try { await must(sb.from('events').insert(batch)); q = q.slice(batch.length); ls.set(lk, q); }
      catch (e) {}
      busy = false;
    }
    setInterval(flush, 15000);
    return {
      add(kind, f = {}) {
        const { item, ok, ...rest } = f;
        q.push({ child_id: uid, game, kind, item_id: item ?? null, ok: ok ?? null, data: Object.keys(rest).length ? rest : null, at: new Date().toISOString() });
        if (q.length > 500) q = q.slice(-500);
        ls.set(lk, q);
        if (q.length >= 20) flush();
      },
      flush
    };
  }

  /* ---------- daily time limit ---------- */
  function makeTimer(uid, game, limitMin, serverSecs) {
    const lk = `qa:${uid}:time:${game}`;
    let day = today(), local = ls.get(lk);
    let used = Math.max(serverSecs || 0, local && local.day === day ? local.used : 0);
    let unsent = local && local.day === day ? (local.unsent || 0) : 0;
    let lastInput = Date.now(), over = false, paused = false;
    const limit = Math.max(0, +limitMin || 0) * 60;
    const cbs = [];
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true }));
    const check = () => { if (!over && limit && used >= limit) { over = true; cbs.forEach(f => { try { f(); } catch (e) {} }); } };
    async function send() {
      if (!unsent || !sb) return;
      const n = unsent;
      try { await must(sb.rpc('add_time', { p_game: game, p_day: day, p_seconds: n })); unsent -= n; ls.set(lk, { day, used, unsent }); } catch (e) {}
    }
    setInterval(() => {
      if (today() !== day) { send(); day = today(); used = 0; unsent = 0; over = false; }
      if (paused || document.hidden || Date.now() - lastInput > 90000) return;
      used++; unsent++;
      if (used % 5 === 0) ls.set(lk, { day, used, unsent });
      check();
    }, 1000);
    setInterval(send, 30000);
    addEventListener('pagehide', () => { ls.set(lk, { day, used, unsent }); send(); });
    check();
    return {
      get used() { return used; },
      limit,
      left: () => limit ? Math.max(0, limit - used) : Infinity,
      isOver: () => !!limit && used >= limit,
      onOver(f) { cbs.push(f); if (over) f(); },
      pause(p) { paused = !!p; },
      send
    };
  }

  /* ---------- start a game ---------- */
  function goLogin() {
    location.href = '/?next=' + encodeURIComponent(location.pathname + location.search);
    return new Promise(() => {});
  }
  async function fetchJSON(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error('Could not load ' + url);
    return r.json();
  }
  async function tryOr(p, fallback) { try { return await p; } catch (e) { return fallback; } }

  // Going back to a page the browser kept in memory would show, and then save, old progress.
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

  async function startGame(game, opts = {}) {
    const m = await me();
    if (!m || m.profile.role !== 'child') return goLogin();
    const uid = m.user.id, ck = k => `qa:${uid}:cache:${k}`;
    const [content, setRow, progRow, sharedRow, timeRow] = await Promise.all([
      fetchJSON('/content/' + (opts.content || game) + '.json'),
      tryOr(must(sb.from('child_settings').select('settings').eq('child_id', uid).eq('game', game).maybeSingle()), undefined),
      tryOr(must(sb.from('progress').select('data').eq('child_id', uid).eq('game', game).maybeSingle()), undefined),
      tryOr(must(sb.from('progress').select('data').eq('child_id', uid).eq('game', 'shared').maybeSingle()), undefined),
      tryOr(must(sb.from('daily_time').select('seconds').eq('child_id', uid).eq('game', game).eq('day', today()).maybeSingle()), undefined)
    ]);
    if (setRow !== undefined) ls.set(ck('settings:' + game), setRow ? setRow.settings : null);
    const settings = Object.assign({}, DEFAULT_SETTINGS[game], setRow !== undefined ? (setRow && setRow.settings) : ls.get(ck('settings:' + game)));

    const gameSaver = makeSaver(uid, game), sharedSaver = makeSaver(uid, 'shared');
    const gLocal = gameSaver.local(), sLocal = sharedSaver.local();
    const gServer = progRow ? progRow.data : null, sServer = sharedRow ? sharedRow.data : null;
    const data = newer(gServer, gLocal), shared = newer(sServer, sLocal);
    // If this device has newer progress than the server (played offline), send it up.
    if (data && data === gLocal && progRow !== undefined && (!gServer || gLocal.updated > (gServer.updated || 0))) gameSaver.set(gLocal);
    if (shared && shared === sLocal && sharedRow !== undefined && (!sServer || sLocal.updated > (sServer.updated || 0))) sharedSaver.set(sLocal);

    const log = makeLog(uid, game);
    const timer = makeTimer(uid, game, settings.dailyMinutes, timeRow ? timeRow.seconds : 0);

    // A friend challenge to play, from ?challenge=<id>
    let challenge = null;
    const cid = new URLSearchParams(location.search).get('challenge');
    if (cid) {
      const list = await tryOr(must(sb.rpc('challenge_list')), []);
      const c = list.find(x => String(x.id) === cid && x.game === game && x.my_score === null && x.child_id === uid);
      if (c) challenge = { id: c.id, items: c.items, friend: c.friend_nickname, theirScore: c.their_score, theirTotal: c.their_total };
    }

    let lastShared = JSON.stringify(SHARED_KEYS.map(k => shared && shared[k]));
    let xpTimer = null, xpArgs = null;
    function save(S, extra = {}) {
      const own = Object.assign({}, S);
      SHARED_KEYS.forEach(k => delete own[k]);
      delete own.settings;
      gameSaver.set(own);
      const sh = JSON.stringify(SHARED_KEYS.map(k => S[k]));
      if (sh !== lastShared) {
        lastShared = sh;
        const s = { v: 1, updated: S.updated || Date.now() };
        SHARED_KEYS.forEach(k => { s[k] = S[k]; });
        sharedSaver.set(s);
      }
      if (extra.week && extra.weekXP !== undefined && sb) {
        xpArgs = { p_game: game, p_week: extra.week, p_xp: Math.round(extra.weekXP) };
        clearTimeout(xpTimer);
        xpTimer = setTimeout(sendXP, 2000);
      }
    }
    function sendXP() {
      clearTimeout(xpTimer); xpTimer = null;
      if (!xpArgs || !sb) return;
      const a = xpArgs; xpArgs = null;
      sb.rpc('set_week_xp', a).then(r => { if (r.error && !xpArgs) xpArgs = a; }, () => { if (!xpArgs) xpArgs = a; });
    }
    addEventListener('online', () => { gameSaver.flush(); sharedSaver.flush(); log.flush(); timer.send(); sendXP(); });
    addEventListener('pagehide', () => { gameSaver.flush(); sharedSaver.flush(); log.flush(); sendXP(); });

    return {
      game, uid, profile: m.profile, content, bank: content.items.filter(q => !q.retired), topics: content.topics,
      settings, data, shared, timer, challenge,
      save,
      log: (kind, f) => log.add(kind, f),
      async submitChallenge(score, total, secs) {
        if (!challenge) return;
        try { await must(sb.rpc('submit_challenge', { p_id: challenge.id, p_score: score, p_total: total, p_secs: Math.round(secs) })); return true; }
        catch (e) { return friendly(e); }
      },
      onStatus(f) { statusCb = f; },
      home: '/'
    };
  }

  /* ---------- friend challenges ---------- */
  // The one-step questions from the new sets, in the shape the challenge screen plays.
  // Their ids get a "v2-" in front, because a few match ids in the first set.
  function challengeItems(game, c) {
    const out = [];
    for (const q of c.items) {
      if (q.retired || q.steps || q.type === 'rewrite') continue;
      const n = Object.assign({}, q, { id: 'v2-' + q.id });
      if (q.pic) { if (!q.pic.balls) continue; n.pic = q.pic.balls; }
      if (q.type === 'num' || q.type === 'ratio') { n.type = 'num'; n.a = [Array.isArray(q.a) ? q.a.join(':') : String(q.a)]; }
      if (q.type === 'mcq') { const turn = [...q.id].reduce((a, x) => a + x.charCodeAt(0), 0) % q.o.length; n.o = q.o.map((_, i) => q.o[(i + turn) % q.o.length]); n.a = n.o.indexOf(q.o[q.a]); }
      out.push(n);
    }
    return out;
  }
  // Questions a child has met in practice, whichever game it is.
  const seenIn = d => { const l = (d && d.lab) || {}; return new Set([...(l.seen || []), ...Object.keys(l.seen2 || {})]); };

  /* ---------- for the home and parent pages ---------- */
  const api = {
    friends: () => must(sb.rpc('friend_list')),
    sendFriend: code => must(sb.rpc('send_friend_request', { p_code: code })),
    approveFriend: id => must(sb.rpc('approve_friend', { p_id: id })),
    removeFriend: id => must(sb.rpc('remove_friend', { p_id: id })),
    challenges: () => must(sb.rpc('challenge_list')),
    createChallenge: (friend, game, items) => must(sb.rpc('create_challenge', { p_friend: friend, p_game: game, p_items: items })),
    leaderboard: (game, week = monday()) => must(sb.rpc('leaderboard', { p_game: game, p_week: week })),
    children: uid => must(sb.from('profiles').select('*').eq('parent_id', uid).order('created_at')),
    settingsFor: child => must(sb.from('child_settings').select('*').eq('child_id', child)),
    saveSettings: (child, game, settings) => must(sb.from('child_settings').upsert({ child_id: child, game, settings, updated_at: new Date().toISOString() })),
    progressFor: child => must(sb.from('progress').select('game,data,updated_at').eq('child_id', child)),
    timeFor: (child, from) => must(sb.from('daily_time').select('game,day,seconds').eq('child_id', child).gte('day', from)),
    setLeaderboard: (child, on) => must(sb.from('profiles').update({ leaderboard: !!on }).eq('id', child)),
    setNickname: (id, nickname) => must(sb.from('profiles').update({ nickname }).eq('id', id)),
    setChildPassword: (child, pw) => must(sb.rpc('set_child_password', { child, new_password: pw })),
    deleteChild: child => must(sb.rpc('delete_child', { child })),
    deleteMyAccount: () => must(sb.rpc('delete_my_account')),
    sendFeedback: (uid, message) => must(sb.from('feedback').insert({ parent_id: uid, message })),
    timeToday: async (uid) => {
      const rows = await tryOr(must(sb.from('daily_time').select('game,seconds').eq('child_id', uid).eq('day', today())), []);
      const out = {}; rows.forEach(r => { out[r.game] = r.seconds; });
      // the device may know about time not yet sent
      for (const g of Object.keys(GAMES)) { const l = ls.get(`qa:${uid}:time:${g}`); if (l && l.day === today()) out[g] = Math.max(out[g] || 0, l.used); }
      return out;
    }
  };

  window.QA = Object.assign({
    sb, configured, GAMES, SHARED_KEYS, DEFAULT_SETTINGS,
    today, monday, addDays, esc, ls, sleep, friendly, fetchJSON,
    childEmail, validUsername, session, me, signInChild, signInParent, signUpParent, resetParentPassword, signOut, createChild,
    startGame, challengeItems, seenIn
  }, api);
})();

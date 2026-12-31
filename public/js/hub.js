/* Quest Academy home page: logins, the kids' home, friends, challenges, leaderboards. */
(function () {
  'use strict';
  const app = document.getElementById('app');
  const { esc } = QA;
  const params = new URLSearchParams(location.search);
  const DEFAULT_WEAR = { skin: 'sk-2', hair: 'hs-long', hairc: 'hc-brown', face: 'face-smile', shirt: 'shirt-blue', hat: null, bg: 'bg-island' };
  const COIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffd23f" stroke="#1d2440" stroke-width="2"/><circle cx="12" cy="12" r="6" fill="none" stroke="#c99a00" stroke-width="2"/></svg>';
  const CLOCK = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="21" r="15" fill="#fff" stroke="#1d2440" stroke-width="3.5"/><path d="M20 21V12M20 21l6 4" stroke="#ff5a5f" stroke-width="3.5" stroke-linecap="round"/></svg>';
  const LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3l6 13 14 2-10 10 3 14-13-7-13 7 3-14L4 18l14-2z" fill="#ffd23f" stroke="#1d2440" stroke-width="3" stroke-linejoin="round"/></svg>';
  const mini = (wear, pet) => `<span class="mini"><svg viewBox="20 -2 80 76">${avatar(Object.assign({}, DEFAULT_WEAR, wear || {}))}</svg></span>`;
  const toast = msg => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2800); };
  const show = html => { app.innerHTML = html; };

  /* ---------- logins ---------- */
  let loginTab = params.get('parent') || params.get('invite') ? 'parent' : 'kid';
  let parentMode = params.get('invite') ? 'signup' : 'login';

  function renderSetup() {
    show(`<div class="hero"><div class="logo" style="justify-content:center">${LOGO}<h1>Quest Academy</h1></div></div>
      <div class="card login"><h2>Almost ready</h2><p class="muted">The site isn't connected to its database yet. Add the Supabase URL and anon key to <b>config.js</b> (see the README).</p></div>`);
  }

  function renderLogin(msg) {
    const kid = `<form id="kidForm" class="stack" autocomplete="on">
        <label>Username<input name="u" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></label>
        <label>Password<input name="p" type="password" autocomplete="current-password" required></label>
        <button class="btn green" type="submit">Let's go!</button>
        <p class="muted">Forgot your password? Ask your parent to reset it.</p></form>`;
    const parentLogin = `<form id="parentLogin" class="stack">
        <label>Email<input name="e" type="email" autocomplete="email" required></label>
        <label>Password<input name="p" type="password" autocomplete="current-password" required></label>
        <button class="btn blue" type="submit">Log in</button>
        <div class="row"><button type="button" class="btn white small" id="toSignup">New here? Sign up</button><button type="button" class="btn white small" id="forgot">Forgot password</button></div></form>`;
    const parentSignup = `<form id="parentSignup" class="stack">
        <p class="muted">Parents sign up first, then add each child from the parent page. You need an invite code from the family who shared this site.</p>
        <label>Invite code<input name="i" value="${esc(params.get('invite') || '')}" autocapitalize="characters" required></label>
        <label>Your first name (shown only to you)<input name="n" maxlength="24" required></label>
        <label>Email<input name="e" type="email" autocomplete="email" required></label>
        <label>Password (8+ characters)<input name="p" type="password" minlength="8" autocomplete="new-password" required></label>
        <label class="switch"><input type="checkbox" name="c" required> I'm the parent or guardian and agree to the <a href="/privacy.html" target="_blank">privacy note</a>.</label>
        <button class="btn blue" type="submit">Create parent account</button>
        <button type="button" class="btn white small" id="toLogin">I already have an account</button></form>`;
    show(`<div class="hero"><div class="logo" style="justify-content:center">${LOGO}<h1>Quest Academy</h1></div><p>English and Maths adventures for Grade 6</p></div>
      <div class="card login">
        <div class="tabs"><button data-tab="kid" class="${loginTab === 'kid' ? 'on' : ''}">I'm a kid</button><button data-tab="parent" class="${loginTab === 'parent' ? 'on' : ''}">I'm a parent</button></div>
        ${msg ? `<p class="${msg.ok ? 'ok' : 'err'}">${esc(msg.text)}</p>` : ''}
        ${loginTab === 'kid' ? kid : parentMode === 'signup' ? parentSignup : parentLogin}
      </div>
      <p class="muted" style="text-align:center;color:#fff;margin-top:16px"><a href="/privacy.html">Privacy</a></p>`);
  }

  async function busy(form, fn) {
    const b = form.querySelector('button[type=submit]'); const t = b.textContent;
    b.disabled = true; b.textContent = 'Please wait…';
    try { await fn(); } catch (e) { b.disabled = false; b.textContent = t; renderLogin({ text: QA.friendly(e) }); }
  }

  app.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, v = n => (f.elements[n] ? f.elements[n].value : '');
    if (f.id === 'kidForm') return busy(f, async () => {
      if (!QA.validUsername(v('u'))) throw new Error('Usernames are letters, numbers or _ with no spaces.');
      await QA.signInChild(v('u'), v('p'));
      const next = params.get('next');
      if (next && next.startsWith('/') && !next.startsWith('//')) location.href = next; else start();
    });
    if (f.id === 'parentLogin') return busy(f, async () => { await QA.signInParent(v('e'), v('p')); location.href = '/parent.html'; });
    if (f.id === 'parentSignup') return busy(f, async () => {
      const d = await QA.signUpParent({ email: v('e'), password: v('p'), nickname: v('n'), invite: v('i') });
      if (d.session) location.href = '/parent.html';
      else { parentMode = 'login'; renderLogin({ ok: true, text: 'Account created! Check your email for a link to confirm it, then log in.' }); }
    });
    if (f.id === 'addFriend') return addFriend(v('code'));
  });

  /* ---------- kid home ---------- */
  let K = null; // { profile, shared, progress, time, settings, friends, challenges }
  let lbGame = 'english', lbRows = null;

  async function loadKid(m) {
    const uid = m.user.id;
    const [prog, settings, time, friends, chals] = await Promise.all([
      QA.sb.from('progress').select('game,data').eq('child_id', uid).then(r => r.data || []),
      QA.sb.from('child_settings').select('game,settings').eq('child_id', uid).then(r => r.data || []),
      QA.timeToday(uid),
      QA.friends().catch(() => []),
      QA.challenges().catch(() => [])
    ]);
    const P = {}; prog.forEach(r => { P[r.game] = r.data; });
    // the device may hold newer progress than the server
    for (const g of Object.keys(QA.GAMES).concat('shared')) { const l = QA.ls.get(`qa:${uid}:${g}`); if (l && (!P[g] || (l.updated || 0) > (P[g].updated || 0))) P[g] = l; }
    const St = {}; settings.forEach(r => { St[r.game] = Object.assign({}, QA.DEFAULT_SETTINGS[r.game], r.settings); });
    K = { uid, profile: m.profile, P, St, time, friends, chals };
  }

  function gameTile(g) {
    const info = QA.GAMES[g], s = K.St[g] || QA.DEFAULT_SETTINGS[g], d = K.P[g] || {};
    const used = K.time[g] || 0, lim = (s.dailyMinutes || 0) * 60;
    const left = lim ? Math.max(0, Math.ceil((lim - used) / 60)) : null, over = lim && used >= lim;
    const done = d.days && d.days[QA.today()] && d.days[QA.today()].done;
    return `<a class="game ${g} ${over ? 'locked' : ''}" href="${info.path}">
      <h3>${esc(info.title)}</h3><p style="margin:0">${esc(info.subject)}</p>
      <div class="chips"><span class="chip">${COIN}${d.coins || 0}</span>
        ${lim ? `<span class="chip">${CLOCK}${over ? 'Done for today' : `${left} min left`}</span>` : ''}
        ${done ? '<span class="chip">Quest done ✓</span>' : ''}</div>
      <span class="go">${over ? 'See you tomorrow' : 'PLAY'}</span></a>`;
  }

  function challengeRow(c) {
    const g = QA.GAMES[c.game] || { title: c.game, path: '/' };
    const mine = c.my_score, theirs = c.their_score;
    let status, action = '';
    if (mine === null && new Date(c.expires_at) > new Date()) { status = `<span class="tag wait">Your turn</span>`; action = `<a class="btn small green" href="${g.path}?challenge=${c.id}">Play</a>`; }
    else if (mine === null) status = '<span class="tag">Expired</span>';
    else if (theirs === null) status = `<span class="tag wait">Waiting for ${esc(c.friend_nickname)}</span>`;
    else status = mine > theirs ? `<span class="tag win">You won ${mine}–${theirs}</span>` : mine < theirs ? `<span class="tag lose">${esc(c.friend_nickname)} won ${theirs}–${mine}</span>` : `<span class="tag">Tie ${mine}–${theirs}</span>`;
    return `<li><span class="grow"><b>${esc(g.title)}</b> with ${esc(c.friend_nickname)}<br>${status}</span>${action}</li>`;
  }

  function renderKid() {
    const sh = K.P.shared || {}, wear = Object.assign({}, DEFAULT_WEAR, sh.wear || {});
    const active = K.friends.filter(f => f.active), pending = K.friends.filter(f => !f.active);
    const myTurn = K.chals.filter(c => c.my_score === null && new Date(c.expires_at) > new Date());
    const other = K.chals.filter(c => !myTurn.includes(c)).slice(0, 8);
    show(`<div class="top"><div class="logo">${LOGO}<h1>Hi, ${esc(K.profile.nickname)}!</h1></div>
        <button class="btn white small" id="logout">Log out</button></div>
      <section class="grid2">
        <div class="stack">
          <div class="card scene" style="padding:10px">${scene(wear, sh.pet)}</div>
          <div class="grid2">${Object.keys(QA.GAMES).map(gameTile).join('')}</div>
        </div>
        <div class="stack">
          <div class="card" id="challenges"><h2>Challenges</h2>
            ${myTurn.length ? `<ul class="list">${myTurn.map(challengeRow).join('')}</ul>` : '<p class="muted">No challenges waiting for you.</p>'}
            ${active.length ? `<details ${params.get('new') ? 'open' : ''}><summary>Challenge a friend</summary>
              <div class="stack" style="margin-top:10px">
                <label>Friend<select id="chFriend">${active.map(f => `<option value="${f.friend_id}">${esc(f.friend_nickname)}</option>`).join('')}</select></label>
                <div class="row">${Object.entries(QA.GAMES).map(([g, i]) => `<button class="btn small ${g === 'english' ? 'pink' : 'green'}" data-newch="${g}">${esc(i.title)}</button>`).join('')}</div>
                <p class="muted">You both get the same 8 questions. Highest score wins!</p></div></details>` : '<p class="muted">Add a friend below to send challenges.</p>'}
            ${other.length ? `<details><summary>Recent results</summary><ul class="list" style="margin-top:10px">${other.map(challengeRow).join('')}</ul></details>` : ''}
          </div>
          <div class="card"><h2>Leaderboard <span class="muted">this week</span></h2>
            <div class="tabs">${Object.entries(QA.GAMES).map(([g, i]) => `<button data-lb="${g}" class="${g === lbGame ? 'on' : ''}">${esc(i.title)}</button>`).join('')}</div>
            <div id="lb"><p class="muted">Loading…</p></div>
            ${K.profile.leaderboard ? '' : '<p class="muted">Only you can see your score here. Ask your parent to switch on leaderboards so friends can see it too.</p>'}
          </div>
          <div class="card"><h2>Friends</h2>
            <p class="muted">Your friend code</p><div><span class="code">${esc(K.profile.friend_code || '')}</span></div>
            <form id="addFriend" class="row"><input name="code" placeholder="Friend's code" autocapitalize="characters" autocomplete="off" maxlength="8" required><button class="btn small blue" type="submit" style="flex:0 0 auto">Add</button></form>
            ${active.length || pending.length ? `<ul class="list">${active.concat(pending).map(f => `<li>${mini(f.friend_wear)}<span class="grow"><b>${esc(f.friend_nickname)}</b><br><span class="muted">${f.active ? 'Friends' : 'Waiting for parents to say OK'}</span></span><button class="btn small white" data-unfriend="${f.id}" data-name="${esc(f.friend_nickname)}">${f.active ? 'Remove' : 'Cancel'}</button></li>`).join('')}</ul>` : '<p class="muted">Swap friend codes with a friend. Your parents both need to say OK first.</p>'}
          </div>
        </div>
      </section>`);
    drawLeaderboard();
    if (location.hash === '#challenges') document.getElementById('challenges').scrollIntoView();
  }

  async function drawLeaderboard() {
    const el = document.getElementById('lb'); if (!el) return;
    try { lbRows = await QA.leaderboard(lbGame); } catch (e) { el.innerHTML = `<p class="err">${esc(QA.friendly(e))}</p>`; return; }
    el.innerHTML = lbRows.length ? `<ul class="list">${lbRows.map((r, i) => `<li class="${r.is_me ? 'me' : ''}"><span class="rank">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>${mini(r.wear)}<span class="grow"><b>${esc(r.nickname)}</b>${r.is_me ? ' (you)' : ''}</span><b>${r.xp} XP</b></li>`).join('')}</ul>` : '<p class="muted">No scores yet this week. Play to get on the board!</p>';
  }

  async function addFriend(code) {
    try { const name = await QA.sendFriend(code); toast(`Request sent to ${name}! A parent needs to say OK.`); K.friends = await QA.friends(); renderKid(); }
    catch (e) { toast(QA.friendly(e)); }
  }

  async function newChallenge(game, btn) {
    const friend = document.getElementById('chFriend').value;
    btn.disabled = true;
    try {
      const [v2, old, d] = await Promise.all([QA.fetchJSON(`/content/${game}-v2.json`), QA.fetchJSON(`/content/${game}.json`), QA.progressFor(K.uid).then(r => (r.find(x => x.game === game) || {}).data, () => null)]);
      const seen = QA.seenIn(d);
      // questions this child has not met in practice; only if those run out, the first set
      let pool = QA.challengeItems(game, v2).filter(q => q.lvl <= 2 && !seen.has(q.id.slice(3)));
      if (pool.length < 8) pool = pool.concat(old.items.filter(q => !q.retired && q.lvl === 1));
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const items = pool.slice(0, 8).map(q => q.id);
      const id = await QA.createChallenge(friend, game, items);
      location.href = `${QA.GAMES[game].path}?challenge=${id}`;
    } catch (e) { btn.disabled = false; toast(QA.friendly(e)); }
  }

  app.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) { loginTab = b.dataset.tab; return renderLogin(); }
    if (b.id === 'toSignup') { parentMode = 'signup'; return renderLogin(); }
    if (b.id === 'toLogin') { parentMode = 'login'; return renderLogin(); }
    if (b.id === 'forgot') {
      const em = app.querySelector('input[name=e]').value;
      if (!em) return renderLogin({ text: 'Type your email first, then tap Forgot password.' });
      try { await QA.resetParentPassword(em); renderLogin({ ok: true, text: 'Check your email for a link to set a new password.' }); } catch (err) { renderLogin({ text: QA.friendly(err) }); }
      return;
    }
    if (b.id === 'logout') { await QA.signOut(); loginTab = 'kid'; return renderLogin(); }
    if (b.dataset.lb) { lbGame = b.dataset.lb; app.querySelectorAll('[data-lb]').forEach(x => x.classList.toggle('on', x === b)); return drawLeaderboard(); }
    if (b.dataset.newch) return newChallenge(b.dataset.newch, b);
    if (b.dataset.unfriend) {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again'; return; }
      try { await QA.removeFriend(+b.dataset.unfriend); K.friends = await QA.friends(); renderKid(); } catch (err) { toast(QA.friendly(err)); }
    }
  });

  async function start() {
    if (!QA.configured) return renderSetup();
    const m = await QA.me();
    if (!m) return renderLogin();
    if (m.profile.role === 'parent') { location.href = '/parent.html'; return; }
    await loadKid(m);
    renderKid();
  }
  start().catch(e => show(`<div class="card login"><h2>Oops!</h2><p class="err">${esc(QA.friendly(e))}</p><a class="btn" href="/">Try again</a></div>`));
})();

/* Quest Academy parent page: add children, settings, weekly summaries, friend approvals, feedback. */
(function () {
  'use strict';
  const app = document.getElementById('app');
  const { esc, today, monday, addDays } = QA;
  const toast = msg => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2800); };
  const show = html => { app.innerHTML = html; };
  const diff = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

  let ME = null, kids = [], sel = null, tab = 'summary', C = {}, D = null, adding = false, recovering = false;

  /* ---------- weekly summary maths (mirrors the games' own parent view) ---------- */
  function topicStats(d, from) {
    const out = {};
    for (const [day, v] of Object.entries(d.days || {})) {
      if (from && day < from) continue;
      for (const [k, [ok, n]] of Object.entries(v.t || {})) { out[k] = out[k] || [0, 0]; out[k][0] += ok; out[k][1] += n; }
    }
    return out;
  }
  function weekStats(d, ws) {
    const r = { n: 0, ok: 0, days: 0, xp: 0, sec: 0, tn: 0, sl: 0, sh: 0 };
    for (let i = 0; i < 7; i++) {
      const v = (d.days || {})[addDays(ws, i)]; if (!v) continue;
      r.n += v.n || 0; r.ok += v.ok || 0; r.xp += v.xp || 0; if (v.done) r.days++;
      r.sec += v.sec || 0; r.tn += v.tn || 0; r.sl += v.sl || 0; r.sh += v.sh || 0;
    }
    return r;
  }
  function summaryText(g, d, s, kid) {
    const c = C[g], ws = monday(), we = addDays(ws, 6), w = weekStats(d, ws), st = topicStats(d, ws), all = topicStats(d);
    const wk = d.start ? Math.floor(diff(d.start, today()) / 7) + 1 : 1;
    const lines = Object.entries(st).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).map(([k, [o, n]]) => `  ${c.topics[k] || k}: ${pct(o, n)}% (${o}/${n})`);
    const weak = Object.entries(all).filter(([, v]) => v[1] >= 3).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).slice(0, 3).map(([k]) => c.topics[k] || k);
    const out = [`${kid.nickname} · ${c.title} weekly summary`, `Week ${wk} (${ws} to ${we})`,
      `Days practised: ${w.days}/7 · Questions: ${w.n} · Accuracy: ${pct(w.ok, w.n)}% · XP: ${w.xp}/${s.target}`,
      `Day streak: ${d.streak || 0} · Total XP: ${d.xp || 0} · Badges: ${(d.badges || []).length}`];
    out.push(`Average time per question: ${w.tn ? Math.round(w.sec / w.tn) + ' s' : '–'} · Asked for the answer: ${w.sh}`,
      'Topics this week:', ...(lines.length ? lines : ['  (none yet)']), `Weakest overall: ${weak.join(', ') || 'not enough data yet'}`, 'Rounds this week:');
    const rounds = roundsOf(d).filter(r => String(r.at) >= ws);
    out.push(...(rounds.length ? rounds.map(r => `  ${when(r)} · ${roundTitle(r)}: ${r.head || ''}${r.detail ? '\n     ' + r.detail : ''}`) : ['  (none yet)']));
    return out.join('\n');
  }

  /* ---------- notes on each round, saved by the practice pages (js/play.js) ---------- */
  const LEVELS = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
  const roundsOf = d => ((d.lab || {}).rounds || []);
  const when = r => new Date(r.at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const roundTitle = r => `${r.kind && r.title && r.kind !== 'quest' ? r.kind + ', ' : ''}${r.title || r.kind || 'Round'} (${LEVELS[r.level] || ''})`;
  function roundHtml(r) {
    return `<li><span class="grow"><b>${esc(roundTitle(r))}</b> <span class="muted">${esc(when(r))}</span><br>${esc(r.head || '')}${r.detail ? `<br><span class="muted">${esc(r.detail)}</span>` : ''}
      ${(r.chats || []).length ? `<details><summary>What was said with Bob</summary>${r.chats.map(c => `<p class="muted"><b>${esc(c.q)}</b></p>${c.talk.map(t => `<p><b>${esc(sel.nickname)}:</b> ${esc(t.q)}<br><b>Bob:</b> ${esc(t.a)}</p>`).join('')}`).join('')}</details>` : ''}</span></li>`;
  }
  function leftHtml(g, d) { // how many questions this child has not met yet
    const seen = QA.seenIn(d), n = l => C[g].fresh.filter(q => q.lvl === l && !seen.has(q.id)).length;
    return `<p class="muted">New ${g === 'maths' ? 'ratio ' : ''}questions left: Easy ${n(1)}, Medium ${n(2)}, Hard ${n(3)}. No question is ever given twice. When a level runs out, the nearest one fills in.${g === 'maths' ? ' Division questions are made fresh each time.' : ''}</p>`;
  }

  function summaryCard(g) {
    const c = C[g], d = D.P[g] || {}, s = D.S[g], kid = sel;
    const ws = monday(), w = weekStats(d, ws), all = topicStats(d);
    const mins = Array.from({ length: 7 }, (_, i) => Math.round(((D.T[g] || {})[addDays(ws, i)] || 0) / 60));
    const maxM = Math.max(s.dailyMinutes || 15, ...mins, 1);
    const rows = Object.keys(c.topics).filter(k => c.now[k] || all[k]).map(k => { const a = all[k], p = a ? pct(a[0], a[1]) : null;
      return `<div>${esc(c.topics[k])}</div><div class="bar"><i class="${p === null ? '' : p < 60 ? 'low' : p < 80 ? 'mid' : 'hi'}" style="width:${p || 0}%"></i></div><div>${p === null ? '–' : p + '%'} <span class="muted">(${a ? a[1] : 0})</span></div>`; }).join('');
    const hist = Object.keys(d.days || {}).sort().reverse().slice(0, 14);
    return `<div class="card"><h2>${esc(c.title)} <span class="muted">${esc(QA.GAMES[g].subject)}</span></h2>
      ${!d.days ? '<p class="muted">Not played yet.</p>' : ''}
      <div class="stats"><div class="stat"><span>Days this week</span><b>${w.days}/7</b></div>
        <div class="stat"><span>Accuracy this week</span><b>${pct(w.ok, w.n)}%</b></div>
        <div class="stat"><span>Weekly XP</span><b>${w.xp}/${s.target}</b></div>
        <div class="stat"><span>Day streak</span><b>${d.streak || 0}</b></div>
        <div class="stat"><span>Avg time / question</span><b>${w.tn ? Math.round(w.sec / w.tn) + ' s' : '–'}</b></div><div class="stat"><span>Asked for the answer</span><b>${w.sh}</b></div>
      </div>
      <h3>Minutes played this week <span class="muted">limit ${s.dailyMinutes ? s.dailyMinutes + ' min/day' : 'none'}</span></h3>
      <div class="week">${mins.map((m, i) => `<div><span>${m}</span><i class="${s.dailyMinutes && m >= s.dailyMinutes ? 'over' : ''}" style="height:${Math.round(m / maxM * 70)}px"></i><span>${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]}</span></div>`).join('')}</div>
      <h3>Accuracy by topic <span class="muted">all time</span></h3><div class="tb">${rows}</div>
      ${leftHtml(g, d)}
      <h3>Latest rounds</h3>
      ${roundsOf(d).length ? `<ul class="list">${roundsOf(d).slice(0, 3).map(roundHtml).join('')}</ul>${roundsOf(d).length > 3 ? `<details><summary>Earlier rounds (${roundsOf(d).length - 3})</summary><ul class="list">${roundsOf(d).slice(3).map(roundHtml).join('')}</ul></details>` : ''}` : '<p class="muted">No rounds yet.</p>'}
      <details><summary>Last 14 days</summary>
        ${hist.length ? `<table><tr><th>Date</th><th>Questions</th><th>Correct</th><th>XP</th></tr>${hist.map(day => { const v = d.days[day]; return `<tr><td>${esc(day)}${v.done ? ' ✓' : ''}</td><td>${v.n || 0}</td><td>${v.ok || 0}</td><td>${v.xp || 0}</td></tr>`; }).join('')}</table>` : '<p class="muted">No practice yet.</p>'}</details>
      <button class="btn white small" data-copy="${g}">Copy weekly summary</button>
    </div>`;
  }

  function settingsCard(g) {
    const s = D.S[g], sel_ = (name, opts, v) => `<select name="${name}">${opts.map(([val, t]) => `<option value="${val}" ${String(val) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    return `<form class="card" data-settings="${g}"><h2>${esc(C[g].title)} <span class="muted">${esc(QA.GAMES[g].subject)}</span></h2>
      <label>Daily time limit${sel_('dailyMinutes', [[0, 'No limit'], [5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [20, '20 minutes'], [25, '25 minutes'], [30, '30 minutes'], [40, '40 minutes'], [45, '45 minutes'], [60, '1 hour']], s.dailyMinutes)}</label>
      <label>Weekly XP target (opens the treasure chest)<input name="target" type="number" inputmode="numeric" min="50" step="50" value="${s.target}"></label>
      <label>Questions in the daily quest${sel_('perDay', [6, 8, 10, 12, 15].map(v => [v, v]), s.perDay)}</label>
      <label>Difficulty${sel_('level', [['1', 'Easy'], ['2', 'Medium'], ['3', 'Hard'], ['auto', 'Auto (Easy for 2 weeks, then Medium, Hard from week 8)']], s.level)}</label>
      ${g === 'maths' ? `<label class="switch"><input type="checkbox" name="bobAI" ${s.bobAI === true ? 'checked' : ''}> Let Bob the helper talk using AI</label>
      <p class="muted">Off: Bob gives written hints. On: your child can speak or type to Bob, and their words and the question on screen are sent to an AI (Claude, by Anthropic) for a reply. No name or login is sent. You can read the chats on the Weekly summary page. AI can make mistakes. Up to 40 replies a day.</p>` : ''}
      <button class="btn blue small" type="submit">Save ${esc(C[g].title)} settings</button>
      <p class="muted">Changes apply the next time the game is opened.</p></form>`;
  }

  function friendsCard() {
    const mine = D.F.filter(f => f.child_id === sel.id);
    const waiting = mine.filter(f => !f.active && f.waiting_on_me), others = mine.filter(f => !(!f.active && f.waiting_on_me));
    const ch = D.Ch.filter(c => c.child_id === sel.id).slice(0, 10);
    return `<div class="card"><h2>Friends</h2>
        <p class="muted">${esc(sel.nickname)}'s friend code is <b>${esc(sel.friend_code)}</b>. Friends can send each other challenges once both parents approve. Only nicknames are shared.</p>
        ${waiting.length ? `<h3>Waiting for you</h3><ul class="list">${waiting.map(f => `<li><span class="grow"><b>${esc(f.friend_nickname)}</b><br><span class="muted">${f.i_asked ? `${esc(sel.nickname)} asked to be friends` : `wants to be friends with ${esc(sel.nickname)}`}</span></span><button class="btn small green" data-approve="${f.id}">Approve</button><button class="btn small white" data-decline="${f.id}">Decline</button></li>`).join('')}</ul>` : ''}
        ${others.length ? `<ul class="list">${others.map(f => `<li><span class="grow"><b>${esc(f.friend_nickname)}</b><br><span class="muted">${f.active ? 'Friends' : 'Waiting for their parent'}</span></span><button class="btn small white" data-decline="${f.id}">Remove</button></li>`).join('')}</ul>` : waiting.length ? '' : '<p class="muted">No friends yet.</p>'}
      </div>
      <div class="card"><h2>Leaderboard</h2>
        <label class="switch"><input type="checkbox" id="lbToggle" ${sel.leaderboard ? 'checked' : ''}> Show ${esc(sel.nickname)} on the weekly leaderboard</label>
        <p class="muted">The leaderboard shows nickname, avatar and weekly XP to other children who joined with the same invite code (${esc(ME.profile.invite_code)}). Off by default.</p></div>
      <div class="card"><h2>Recent challenges</h2>
        ${ch.length ? `<table><tr><th>Game</th><th>Friend</th><th>Score</th></tr>${ch.map(c => `<tr><td>${esc((QA.GAMES[c.game] || {}).title || c.game)}</td><td>${esc(c.friend_nickname)}</td><td>${c.my_score ?? '–'} vs ${c.their_score ?? '–'}</td></tr>`).join('')}</table>` : '<p class="muted">None yet.</p>'}</div>`;
  }

  function accountCard() {
    return `<form class="card" id="nickForm"><h2>Login details</h2>
        <p class="muted">Username: <b>${esc(sel.username)}</b> (this can't be changed)</p>
        <label>Nickname (shown to friends)<input name="n" maxlength="24" value="${esc(sel.nickname)}" required></label>
        <button class="btn small blue" type="submit">Save nickname</button></form>
      <form class="card" id="pwForm"><h2>Reset password</h2>
        <label>New password for ${esc(sel.nickname)}<input name="p" type="text" minlength="6" autocomplete="off" required></label>
        <button class="btn small blue" type="submit">Set password</button></form>
      <div class="card"><h2>Delete ${esc(sel.nickname)}'s account</h2>
        <p class="muted">Deletes the login, all progress, friends and challenges. This can't be undone.</p>
        <button class="danger" id="delKid">Delete ${esc(sel.nickname)}'s account</button></div>`;
  }

  function addCard() {
    return `<form class="card" id="addKid"><h2>Add a child</h2>
      <p class="muted">Your child logs in with this username and password. Use a nickname, not their full name.</p>
      <label>Nickname<input name="n" maxlength="24" required></label>
      <label>Username (letters, numbers, _ )<input name="u" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="20" required></label>
      <label>Password (6+ characters)<input name="p" type="text" minlength="6" autocomplete="off" required></label>
      <button class="btn green small" type="submit">Create login</button>
      ${kids.length ? '<button class="btn white small" type="button" id="cancelAdd">Cancel</button>' : ''}</form>`;
  }

  function render() {
    const head = `<div class="top"><div class="logo"><h1>Quest Academy · Parents</h1></div><span class="who">${esc(ME.profile.nickname)}</span>
      <button class="btn white small" id="logout">Log out</button></div>`;
    const kidBar = `<div class="kids">${kids.map(k => `<button data-kid="${k.id}" class="${sel && k.id === sel.id && !adding ? 'on' : ''}">${esc(k.nickname)}</button>`).join('')}<button id="add" class="${adding ? 'on' : ''}">+ Add a child</button></div>`;
    let body = '';
    if (adding || !kids.length) body = `<div class="grid2">${addCard()}<div class="card"><h2>How it works</h2>
        <p class="muted">1. Add each child here with a username and password.<br>2. On their iPad, open this site, tap "I'm a kid" and log in.<br>3. Come back here to see their weekly progress and set time limits.</p></div></div>`;
    else if (!D) body = '<p class="loading" style="margin-top:10vh">Loading…</p>';
    else {
      const tabs = [['summary', 'Weekly summary'], ['settings', 'Settings'], ['friends', 'Friends & leaderboard'], ['account', 'Login']];
      body = `<div class="tabs">${tabs.map(([k, n]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
        <div class="grid2" style="margin-top:14px">${tab === 'summary' ? Object.keys(QA.GAMES).map(summaryCard).join('')
          : tab === 'settings' ? Object.keys(QA.GAMES).map(settingsCard).join('')
          : tab === 'friends' ? friendsCard() : accountCard()}</div>`;
    }
    show(`${head}<div class="stack">${kidBar}${body}
      <div class="grid2" style="margin-top:10px">
        <form class="card" id="fbForm"><h2>Send ideas</h2><p class="muted">Ideas for new games, questions or features? They go straight to the family running this site.</p>
          <textarea name="m" maxlength="4000" required placeholder="Your idea…"></textarea><button class="btn small pink" type="submit">Send</button></form>
        <div class="card"><h2>Your account</h2><p class="muted">Invite code: <b>${esc(ME.profile.invite_code)}</b>. Share this site and code with other parents you trust.</p>
          <p class="muted"><a href="/privacy.html">Privacy note</a></p>
          <button class="danger" id="delMe">Delete my account and my children's accounts</button></div>
      </div></div>`);
  }

  function renderRecover(msg) {
    show(`<form class="card login" id="newPw"><h2>Set a new password</h2>${msg ? `<p class="err">${esc(msg)}</p>` : ''}
      <label>New password (8+ characters)<input name="p" type="password" minlength="8" autocomplete="new-password" required></label>
      <button class="btn blue" type="submit">Save password</button></form>`);
  }

  /* ---------- data ---------- */
  async function loadContent() {
    for (const g of Object.keys(QA.GAMES)) {
      if (C[g]) continue;
      const [c, v2] = await Promise.all([QA.fetchJSON(`/content/${g}.json`), QA.fetchJSON(`/content/${g}-v2.json`)]);
      c.title = QA.GAMES[g].title; c.now = v2.topics; c.topics = Object.assign({}, c.topics, v2.topics); c.fresh = v2.items.filter(q => !q.retired);
      C[g] = c;
    }
  }
  async function loadKid() {
    D = null; render();
    const ws = monday();
    const [prog, sets, time, F, Ch] = await Promise.all([QA.progressFor(sel.id), QA.settingsFor(sel.id), QA.timeFor(sel.id, ws), QA.friends(), QA.challenges()]);
    const P = {}, S = {}, T = {};
    prog.forEach(r => { P[r.game] = r.data; });
    for (const g of Object.keys(QA.GAMES)) S[g] = Object.assign({}, QA.DEFAULT_SETTINGS[g]);
    sets.forEach(r => { S[r.game] = Object.assign({}, QA.DEFAULT_SETTINGS[r.game], r.settings); });
    time.forEach(r => { (T[r.game] = T[r.game] || {})[r.day] = r.seconds; });
    D = { P, S, T, F, Ch };
    render();
  }
  async function reloadKids(selectId) {
    kids = await QA.children(ME.user.id);
    sel = kids.find(k => k.id === selectId) || kids[0] || null;
    if (sel && !adding) await loadKid(); else render();
  }

  /* ---------- events ---------- */
  app.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'logout') { await QA.signOut(); location.href = '/'; return; }
    if (b.id === 'add') { adding = true; return render(); }
    if (b.id === 'cancelAdd') { adding = false; return render(); }
    if (b.dataset.kid) { adding = false; sel = kids.find(k => k.id === b.dataset.kid); return loadKid(); }
    if (b.dataset.tab) { tab = b.dataset.tab; return render(); }
    if (b.dataset.copy) {
      const text = summaryText(b.dataset.copy, D.P[b.dataset.copy] || {}, D.S[b.dataset.copy], sel);
      try { await navigator.clipboard.writeText(text); toast('Summary copied'); } catch (err) { toast('Could not copy'); }
      return;
    }
    if (b.dataset.approve) { try { await QA.approveFriend(+b.dataset.approve); toast('Approved'); await loadKid(); } catch (err) { toast(QA.friendly(err)); } return; }
    if (b.dataset.decline) { try { await QA.removeFriend(+b.dataset.decline); await loadKid(); } catch (err) { toast(QA.friendly(err)); } return; }
    if (b.id === 'delKid') {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = `Tap again to delete ${sel.nickname} forever`; return; }
      try { await QA.deleteChild(sel.id); toast('Deleted'); tab = 'summary'; await reloadKids(); } catch (err) { toast(QA.friendly(err)); }
      return;
    }
    if (b.id === 'delMe') {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again to delete everything forever'; return; }
      try { await QA.deleteMyAccount(); await QA.signOut(); location.href = '/'; } catch (err) { toast(QA.friendly(err)); }
    }
  });
  app.addEventListener('change', async e => {
    if (e.target.id === 'lbToggle') {
      try { await QA.setLeaderboard(sel.id, e.target.checked); sel.leaderboard = e.target.checked; toast(e.target.checked ? 'Leaderboard on' : 'Leaderboard off'); }
      catch (err) { e.target.checked = !e.target.checked; toast(QA.friendly(err)); }
    }
  });
  app.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, v = n => f.elements[n].value, btn = f.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      if (f.id === 'addKid') {
        await QA.createChild({ nickname: v('n'), username: v('u'), password: v('p') });
        toast(`Login created for ${v('n')}!`); adding = false;
        const u = v('u').trim().toLowerCase();
        kids = await QA.children(ME.user.id);
        await reloadKids((kids.find(k => k.username === u) || {}).id);
        return;
      }
      if (f.dataset.settings) {
        const g = f.dataset.settings, s = Object.assign({}, D.S[g]);
        s.dailyMinutes = +v('dailyMinutes'); s.target = Math.max(50, Math.round(+v('target') || 400)); s.perDay = +v('perDay'); s.level = v('level');
        if (g === 'maths') s.bobAI = f.elements.bobAI.checked;
        await QA.saveSettings(sel.id, g, s); D.S[g] = s; toast('Settings saved');
      }
      if (f.id === 'nickForm') { await QA.setNickname(sel.id, v('n').trim()); sel.nickname = v('n').trim(); toast('Nickname saved'); render(); return; }
      if (f.id === 'pwForm') { await QA.setChildPassword(sel.id, v('p')); toast(`Password changed for ${sel.nickname}`); f.reset(); }
      if (f.id === 'fbForm') { await QA.sendFeedback(ME.user.id, v('m').trim()); toast('Thanks! Your idea was sent.'); f.reset(); }
      if (f.id === 'newPw') {
        const { error } = await QA.sb.auth.updateUser({ password: v('p') }); if (error) throw error;
        recovering = false; history.replaceState(null, '', '/parent.html'); toast('Password saved'); return start();
      }
    } catch (err) {
      if (f.id === 'newPw') return renderRecover(QA.friendly(err));
      toast(QA.friendly(err));
    }
    btn.disabled = false;
  });

  async function start() {
    if (!QA.configured) { location.href = '/'; return; }
    if (recovering) return renderRecover();
    const m = await QA.me();
    if (!m) { location.href = '/?parent=1'; return; }
    if (m.profile.role !== 'parent') { location.href = '/'; return; }
    ME = m;
    await loadContent();
    await reloadKids();
  }
  if (QA.sb) QA.sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') { recovering = true; renderRecover(); } });
  start().catch(e => show(`<div class="card login"><h2>Oops!</h2><p class="err">${esc(QA.friendly(e))}</p><a class="btn" href="/parent.html">Try again</a></div>`));
})();

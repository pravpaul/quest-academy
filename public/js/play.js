/* Quest Academy practice pages (Word Quest and Maths Quest): the bridge between the
   questions and the child's account. Loads settings and progress through qa.js, gives
   XP and coins, marks the day done, keeps the round notes the parent page shows, and
   turns the iPad's own speech recognition into one simple microphone.

   Everything a practice page saves lives in progress.lab, so it never touches the
   avatar, pets or older progress. Only ever ADD fields there. */
(function () {
  'use strict';
  const { today, monday, addDays, esc } = QA;
  const COIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffd23f" stroke="#1d2440" stroke-width="2"/><circle cx="12" cy="12" r="6" fill="none" stroke="#c99a00" stroke-width="2"/></svg>';
  const CLOCK = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="21" r="15" fill="#fff" stroke="#1d2440" stroke-width="3.5"/><path d="M20 21V12M20 21l6 4" stroke="#ff5a5f" stroke-width="3.5" stroke-linecap="round"/></svg>';
  const HOME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11L12 3l9 8v10h-6v-6H9v6H3z" fill="currentColor"/></svg>';
  const MAX_ROUNDS = 30;

  const toast = t => { const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); };
  const weekOf = (start, day) => Math.max(0, Math.floor((new Date(day + 'T12:00:00') - new Date(start + 'T12:00:00')) / 6048e5));

  async function boot(game, run) {
    const G = await QA.startGame(game, { content: game + '-v2' });
    // Start from what is saved. The avatar page fills in anything else that is missing.
    const S = Object.assign({ v: 2, start: monday(), xp: 0, coins: 0, streak: 0, lastDone: null, items: {}, days: {}, chests: [], badges: [], stats: {} }, G.data || {});
    for (const k of QA.SHARED_KEYS) if (G.shared && G.shared[k] !== undefined) S[k] = G.shared[k];
    S.stats = S.stats || {}; S.days = S.days || {};
    const lab = S.lab = S.lab || {};
    const bump = (k, n = 1) => { S.stats[k] = (S.stats[k] || 0) + n; };

    const week = () => addDays(S.start, weekOf(S.start, today()) * 7);
    const weekXP = () => { let t = 0; for (let i = 0; i < 7; i++) t += (S.days[addDays(week(), i)] || {}).xp || 0; return t; };
    const day = () => S.days[today()] = S.days[today()] || { xp: 0, n: 0, ok: 0, t: {}, done: false };
    function save() { S.updated = Date.now(); G.save(S, { week: week(), weekXP: weekXP() }); hud(); }

    // Easy / Medium / Hard comes from the parent page. Auto rises with the weeks.
    const w = weekOf(S.start, today()) + 1;
    const level = ['1', '2', '3'].includes(String(G.settings.level)) ? String(G.settings.level) : w <= 2 ? '1' : w <= 7 ? '2' : '3';

    function hud() {
      const el = document.getElementById('hud'); if (!el) return;
      el.innerHTML = `<span class="chip pillc">${COIN}${S.coins}</span>${G.timer.limit ? `<span class="chip pillc" title="Minutes left today">${CLOCK}${G.timer.isOver() ? 'Done' : Math.ceil(G.timer.left() / 60) + ' min'}</span>` : ''}<a class="chip pillc homeb" href="../" aria-label="Back to the map">${HOME}</a>`;
    }
    setInterval(hud, 15000);

    let combo = 0, earned = { xp: 0, coins: 0 };
    function award(xp, coins) {
      if (new Date().getDay() === 5) coins *= 2; // double-coin Fridays
      day().xp += xp; S.xp += xp; S.coins += coins; earned.xp += xp; earned.coins += coins;
    }

    const P = {
      game, content: G.content, settings: G.settings, level, timer: G.timer, save, hud, toast,
      perDay: Math.max(4, Math.min(20, +G.settings.perDay || 10)),
      store: {
        get: (k, d) => lab[k] === undefined ? d : JSON.parse(JSON.stringify(lab[k])),
        set(k, v) { lab[k] = JSON.parse(JSON.stringify(v)); save(); },
        del(k) { delete lab[k]; save(); }
      },
      /* One finished question. how: 'first' (right first time), 'later' (right after another try), 'shown'. */
      answer({ id, topic, how, extra, secs, type }) {
        const d = day(), ok = how === 'first';
        d.n++; if (ok) d.ok++;
        const t = d.t[topic] = d.t[topic] || [0, 0]; t[1]++; if (ok) t[0]++;
        if (secs) { d.sec = (d.sec || 0) + Math.min(600, secs); d.tn = (d.tn || 0) + 1; }
        if (how === 'shown') d.sh = (d.sh || 0) + 1;
        combo = ok ? combo + 1 : 0; S.stats.bestCombo = Math.max(S.stats.bestCombo || 0, combo);
        if (how !== 'shown') { if (type === 'spell') bump('spellOk'); if (type === 'num') bump('numOk'); }
        if (how === 'later') bump('fixed');
        const [xp, c] = how === 'shown' ? [2, 0] : ok && !extra ? [10, 5] : [5, 2];
        award(xp, c); G.log('answer', { item: id, ok, topic, how, secs }); save();
      },
      bonus(xp, coins) { award(xp, coins); save(); },
      earned() { const e = earned; earned = { xp: 0, coins: 0 }; return e; },
      /* A whole quest or passage was finished: today's platform on the map is done. */
      finishDay(perfect) {
        const d = day(), t = today(); if (d.done) return false;
        d.done = true;
        S.streak = S.lastDone === addDays(t, -1) ? (S.streak || 0) + 1 : S.lastDone === t ? S.streak : 1;
        S.lastDone = t; bump('quests'); if (perfect) bump('perfect');
        award(20, 10); save(); return true;
      },
      /* Notes on one round, for the parent page. The same id replaces the earlier version. */
      round(e) {
        const list = lab.rounds = lab.rounds || [], k = list.findIndex(x => x.id === e.id);
        const r = Object.assign({ at: new Date().toISOString(), level }, e);
        if (k < 0) list.unshift(r); else { r.at = list[k].at; list[k] = r; }
        lab.rounds = list.slice(0, MAX_ROUNDS);
        lab.rounds.slice(8).forEach(x => delete x.chats); // chats with Bob take room, so only the latest rounds keep them
        save();
      },
      /* The home of a finished day. Returns true if it took over the screen. */
      timeUp(main) {
        if (!G.timer.isOver()) return false;
        main.innerHTML = `<div class="center"><h2 class="big">Great work today!</h2><p style="font-size:20px">You have used your ${esc(G.settings.dailyMinutes)} minutes for today. Come back tomorrow for more!</p><a class="btn green" href="../">Back to the map</a></div>`;
        return true;
      },
      prize() {
        const e = P.earned(), first = P._first; P._first = false;
        return `<p class="gems">+${e.xp} XP &nbsp; ${COIN} +${e.coins} coins</p>${first ? '<p style="font-size:20px">Today’s adventure is done! Go back to the map to spin the prize wheel.</p>' : ''}<a class="btn blue" href="../">Back to the map</a>`;
      },
      askBob: G.settings.bobAI === true ? askBob : null
    };
    const fd = P.finishDay; P.finishDay = p => (P._first = fd(p) || P._first);

    async function askBob(body, signal) {
      const s = await QA.session(), fail = code => Object.assign(new Error(code), { code });
      if (!s) throw fail('not_granted');
      const r = await fetch('/api/bob', { method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + s.access_token }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw fail(j.error || 'http_' + r.status);
      return j;
    }

    G.timer.onOver(() => { hud(); toast('Time is nearly up! Finish this one, then you are done for today.'); });
    hud();
    return run(P);
  }

  /* The browser's speech recognition as {start, stop, onPartial, onFinal, onState}. null if there is none. */
  function microphone() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return null;
    const subs = { p: new Set(), f: new Set(), s: new Set() }, on = k => f => { subs[k].add(f); return () => subs[k].delete(f); };
    const tell = (k, v) => [...subs[k]].forEach(f => f(v));
    let r = null;
    return {
      onPartial: on('p'), onFinal: on('f'), onState: on('s'),
      start: () => new Promise((res, rej) => {
        let sent = 0, last = '', live = false; const me = r = new SR();
        me.lang = 'en-IN'; me.continuous = true; me.interimResults = true;
        me.onstart = () => { live = true; res(); };
        me.onresult = e => {
          let part = '';
          for (let i = sent; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal && i === sent) { sent++; if (t.trim() && t.trim() !== last) tell('f', { text: (last ? ' ' : '') + t.trim() }); last = t.trim(); } else part += t; }
          tell('p', { text: part });
        };
        me.onerror = e => { const c = ['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error) ? 'not_granted' : e.error; if (!live || c === 'not_granted') rej(Object.assign(new Error(c), { code: c })); };
        me.onend = () => { if (r === me) r = null; tell('s', { state: 'idle' }); };
        try { me.start(); } catch (e) { rej(e); }
      }),
      stop: () => new Promise(res => { const me = r; if (!me) return res(); const end = me.onend; const t = setTimeout(res, 900); me.onend = () => { clearTimeout(t); end(); res(); }; try { me.stop(); } catch (e) { clearTimeout(t); res(); } })
    };
  }

  function oops(e) {
    document.getElementById('main').innerHTML = `<div class="center"><h2 class="big">Oops!</h2><p>${esc(QA.friendly(e))}</p><a class="btn green" href="/">Back home</a></div>`;
  }
  window.PLAY = { start: (game, run) => boot(game, run).catch(oops), microphone };
})();

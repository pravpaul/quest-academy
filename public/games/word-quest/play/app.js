/* Word Quest practice: grammar quest, reading aloud, fix the passage, lessons.
   P (js/play.js) holds the login, settings, saving and rewards. */
PLAY.start('english', P => {
const C = P.content;
const $ = id => document.getElementById(id);
const main = $('main');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const store = P.store;
const PRAISE = ['Brilliant!', 'Nailed it!', 'Awesome!', 'Super!', 'Great job!', 'Epic!'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const LV = C.levels;
const L = P.level;
let tab = 'quest';

/* ---------- speech out ---------- */
/* Recorded clips (audio/*.mp3, one Indian English voice on every device). C.audio: key -> [file, start, length]. */
let AC = null, clipSrc = null, sayRun = 0, liveUtter = null, clipOn = '';
const FILES = {};
function hush() { // stop every sound
  sayRun++; clipOn = '';
  if (clipSrc) { try { clipSrc.stop(); } catch (e) {} clipSrc = null; }
  try { speechSynthesis.cancel(); } catch (e) {}
}
async function playClip(key) { // true once played, false if there is no clip
  const c = C.audio[key], run = sayRun; if (!c) return false;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume();
    const [file, start, len] = c;
    FILES[file] = FILES[file] || fetch('audio/' + file + '.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => AC.decodeAudioData(b));
    const buf = await FILES[file].catch(e => { delete FILES[file]; throw e; });
    if (run !== sayRun) return true;
    await new Promise(res => { const n = clipSrc = AC.createBufferSource(); n.buffer = buf; n.connect(AC.destination); n.onended = res; n.start(0, start, len + .06); });
    return true;
  } catch (e) { return false; }
}
async function speak(text, rate, key) {
  hush(); const run = sayRun; clipOn = key || '';
  if (key && await playClip(key)) { if (run === sayRun) clipOn = ''; return; }
  if (run === sayRun) { await sayOne(text, rate || .9); if (run === sayRun) clipOn = ''; }
}
const toggleSpeak = (text, rate, key) => clipOn === key ? hush() : speak(text, rate, key); // press again to stop
function pickVoice() {
  try {
    const robotic = /Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley|Albert|Bad News|Bells|Boing|Bubbles|Cellos|Fred|Jester|Junior|Kathy|Organ|Ralph|Superstar|Trinoids|Whisper|Wobble|Zarvox/;
    const v = speechSynthesis.getVoices().filter(x => /^en/i.test(x.lang) && !robotic.test(x.name));
    for (const re of [/[-_]IN.*(Premium|Enhanced|Natural)|(Premium|Enhanced|Natural).*[-_]IN/i, /[-_]IN/i, /[-_]US/i, /./]) { const f = v.find(x => re.test(x.name + ' ' + x.lang)); if (f) return f; }
  } catch (e) {}
}
/* One sound at a time: the next starts only after the last has ended and a clear gap has passed. */
const wait = ms => new Promise(r => setTimeout(r, ms));
const canSynth = () => !!(window.speechSynthesis && window.SpeechSynthesisUtterance);
function sayOne(text, rate) {
  if (!canSynth()) return Promise.resolve();
  return new Promise(res => {
    const u = liveUtter = new SpeechSynthesisUtterance(text), v = pickVoice(); // kept in liveUtter: Chrome drops an unreferenced one part-way
    if (v) u.voice = v; u.lang = v ? v.lang : 'en-IN'; u.rate = rate;
    const t = setTimeout(res, 6000); u.onend = u.onerror = () => { clearTimeout(t); res(); };
    speechSynthesis.speak(u);
  });
}
async function speakParts(it, show, only) {
  hush(); const run = sayRun, ok = () => run === sayRun;
  await wait(200); // speaking straight after cancel() clips the first sound
  const say = async (key, text, rate) => { if (!await playClip(key) && ok()) await sayOne(text, rate); };
  const part = async i => { show(i); await say(it.w + '|' + i, it.say[i], .7); };
  if (only != null) { if (ok()) await part(only); if (ok()) show(-1); return; }
  if (ok()) { await say(it.w + '|word', it.w, .8); await wait(700); }
  for (let i = 0; i < it.say.length && ok(); i++) { await part(i); show(-1); await wait(i === it.st ? 900 : 700); }
  if (ok()) await say(it.w + '|word', it.w, .75);
}
const SPK = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="2" width="8" height="13" rx="4" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';

/* ---------- speech in: the browser's own speech recognition ---------- */
const micChecked = true; let srBlocked = false;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function makeListener(onText, onEnd) {
  let finals = [], partial = '', stopped = false;
  const emit = () => onText((finals.join(' ') + ' ' + partial).trim());
  if (SR && !srBlocked) {
    let base = [], cur = [];
    const r = new SR(); r.lang = 'en-IN'; r.continuous = true; r.interimResults = true;
    r.onresult = e => { partial = ''; cur = []; for (let i = 0; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) cur.push(t); else partial += ' ' + t; } finals = base.concat(cur); emit(); };
    r.onerror = e => { if (!stopped) { stopped = true; onEnd(e.error || 'failed'); } };
    r.onend = () => { base = finals.slice(); cur = []; if (!stopped) { try { r.start(); } catch (e) { stopped = true; onEnd('ended'); } } }; // Safari stops after pauses: keep going until Stop
    try { r.start(); } catch (e) { stopped = true; setTimeout(() => onEnd('failed'), 0); }
    return { stop: async () => { stopped = true; try { r.stop(); } catch (e) {} await new Promise(res => setTimeout(res, 700)); onEnd('stopped'); } };
  }
  setTimeout(() => onEnd('unavailable'), 0);
  return { stop: async () => {} };
}
const micAvailable = () => !!(SR && !srBlocked);

/* ---------- nothing is ever shown twice ---------- */
const SEEN = new Set(store.get('seen', []));   // question ids shown, and passage ids finished, saved with the child's progress
const markSeen = id => { SEEN.add(id); store.set('seen', [...SEEN]); };
const atLevel = l => C.items.filter(i => !SEEN.has(i.id) && !i.retired && i.lvl === +l);
/* When a level runs out, the nearest level fills in, so there is something new every day. */
const NEAR = {1: [1, 2, 3], 2: [2, 1, 3], 3: [3, 2, 1]};
const freshItems = l => { for (const k of NEAR[l]) { const c = atLevel(k); if (c.length) return c; } return []; };
const freshPassages = list => { for (const k of NEAR[L]) { const c = list.filter(p => p.lvl === k && !p.retired && !SEEN.has(p.id)); if (c.length) return c; } return []; };
const NONE = '<p style="font-size:22px">You have finished everything new here. Well done! Ask a grown-up for a new set. Try another tab for now.</p>';

/* ---------- log ---------- */
function addLog(kind, title, score, detail) { P.round({id: 'e' + Date.now().toString(36), kind, title, head: score, detail}); }
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1600); }

/* ---------- level + tabs ---------- */
function drawTop() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => go(b.dataset.t));
let stopActive = null;
function go(t) {
  hush();
  if (stopActive) { stopActive(); stopActive = null; }
  tab = t; drawTop();
  ({quest: questStart, read: readList, fix: fixList, learn: learnView})[t]();
}

/* ---------- grammar quest ---------- */
const HELP = {mcq: 'Pick the best answer.', spot: 'Find the mistake! Tap the wrong part.', jumble: 'Tap the words in the right order.', spell: 'Listen, then type the word.', rewrite: 'Write the whole sentence. Capital letters and punctuation count!'};
const SLOW = {mcq: 30, spot: 30, jumble: 50, spell: 60, rewrite: 120}; // seconds; slower than this and the next question is a little easier
let Q = null;
const sp = s => String(s).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const loose = s => sp(s).toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const sylHtml = it => '<b>' + it.syl.map((s, i) => i === it.st ? s.toUpperCase() : s).join('·') + '</b>';
function lev(a, b) { const m = a.length, n = b.length; let p = Array.from({length: n + 1}, (_, j) => j); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; }
const wordDiff = (a, b) => lev(a.split(' '), b.split(' '));
/* Typed sentences are marked strictly: capitals, commas and end marks all count. */
function strictCheck(v, answers) {
  v = sp(v);
  if (answers.some(a => sp(a) === v)) return {ok: true};
  const ans = answers.find(a => loose(a) === loose(v));
  if (!ans) return {ok: false, close: answers.some(a => wordDiff(loose(a), loose(v)) <= 1)};
  const A = sp(ans), msgs = [];
  if (/^[a-z]/.test(v)) msgs.push('Start the sentence with a capital letter.');
  if (!/[.?!"]$/.test(v)) msgs.push('End the sentence with a full stop or a question mark.');
  else if (v.slice(-1) !== A.slice(-1)) msgs.push('Check the last punctuation mark. Is it a statement or a question?');
  const cA = (A.match(/,/g) || []).length, cV = (v.match(/,/g) || []).length;
  if (cV < cA) msgs.push('A comma is missing.'); else if (cV > cA) msgs.push('There is one comma too many.');
  if (!msgs.length) {
    const aw = A.split(' '), vw = v.split(' ');
    if (aw.some((w, i) => vw[i] && w !== vw[i] && w.replace(/[^A-Za-z]/g, '').toLowerCase() === vw[i].replace(/[^A-Za-z]/g, '').toLowerCase() && /^[A-Z]/.test(w))) msgs.push('Names, days, months, places and the word “I” always start with a capital letter.');
  }
  if (!msgs.length) msgs.push('Check the capital letters and punctuation marks.');
  return {ok: false, punct: true, msgs};
}
/* Look-alike sentences: she finds every place where they differ before she may answer. */
function lcs(a, b) {
  const T = Array.from({length: a.length + 1}, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < a.length && j < b.length) if (a[i] === b[j]) { out.push(a[i]); i++; j++; } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++;
  return out;
}
function lookAlike(q) { // null, or for each option its words as {w, place}: place is null where all the sentences agree
  if (q.type !== 'mcq' || q.o.length < 3) return null;
  const toks = q.o.map(o => o.split(' ')); if (toks.some(t => t.length < 4)) return null;
  if (toks.every(t => t.length === toks[0].length)) { // same number of words: compare word by word
    const cols = toks[0].map((w, i) => i).filter(i => toks.some(t => t[i] !== toks[0][i]));
    if (cols.length && cols.length <= 5 && cols.length <= toks[0].length / 2) return {rows: toks.map(t => t.map((w, i) => ({w, place: cols.includes(i) ? i : null}))), places: cols};
  }
  const same = toks.reduce(lcs), longest = Math.max(...toks.map(t => t.length)); if (same.length < longest * .5) return null;
  const rows = toks.map(t => { let n = 0; return t.map(w => w === same[n] ? (n++, {w, place: null}) : {w, place: n}); });
  const places = [...new Set(rows.flat().filter(x => x.place !== null).map(x => x.place))];
  return places.length && places.length <= 5 ? {rows, places} : null;
}
function questStart() {
  if (P.timeUp(main)) return;
  const left = NEAR[L].reduce((n, l) => n + atLevel(l).length, 0);
  Q = {main: Math.min(P.perDay, left), n: 0, extra: [], extraN: 0, missed: [], first: 0, times: [], easier: 0, ease: false, slow: 0, typeCount: {}, lastTypes: [], doneCount: 0, log: []};
  main.innerHTML = `<div class="center"><h2 class="big">Grammar quest</h2>${left ? `<p class="muted">${Q.main} new questions. There is no timer, so take your time. A wrong answer can be tried again, and the right answer only shows if you ask for it. No question ever comes back: if one is missed, a different question on the same topic comes at the end.</p><button class="btn green" id="qgo">Start quest</button>` : NONE}</div>`;
  if (left) $('qgo').onclick = questNext;
}
function pickNext() {
  let c = [];
  if (Q.ease && +L > 1) { const e = atLevel(+L - 1), soft = e.filter(i => i.type === 'mcq' || i.type === 'spot'); c = soft.length ? soft : e; }
  else if (Q.ease) c = freshItems(L).filter(i => i.type === 'mcq' || i.type === 'spot');
  if (c.length) Q.easier++; else c = freshItems(L);
  const last = Q.lastTypes.slice(-2);
  if (last.length === 2 && last[0] === last[1]) { const v = c.filter(i => i.type !== last[0]); if (v.length) c = v; }
  const w = c.map(i => 1 / (1 + 1.5 * (Q.typeCount[i.type] || 0))), tot = w.reduce((a, b) => a + b, 0);
  let r = Math.random() * tot, k = 0; while (k < c.length - 1 && (r -= w[k]) > 0) k++;
  return c[k];
}
/* After a miss: an unseen question on the same topic, at this level or the one below. */
function pickExtra() {
  while (Q.extra.length && Q.extraN < 4) {
    const t = Q.extra.shift();
    for (const l of [+L, +L - 1]) { const c = atLevel(l).filter(i => i.topic === t); if (c.length) { Q.extraN++; return pick(c); } }
  }
}
function questNext() {
  hush();
  let q, again = false;
  if (Q.n < Q.main) { q = pickNext(); Q.typeCount[q.type] = (Q.typeCount[q.type] || 0) + 1; Q.lastTypes.push(q.type); Q.n++; }
  else { q = pickExtra(); if (!q) return questEnd(); again = true; }
  markSeen(q.id);
  const t0 = Date.now(), look = lookAlike(q); let tries = 0, settled = false, finding = !!look;
  const head = `<div class="qhead"><div class="prog"><i style="width:${Math.round(Q.doneCount / (Q.main + Math.min(4, Q.missed.length)) * 100)}%"></i></div><span class="chip">${again ? 'Extra practice' : Q.n + ' / ' + Q.main}</span><span class="chip">${esc(C.topics[q.topic] || q.topic)}</span></div><p class="inst" id="inst">${look ? 'These look almost the same. First, tap each place where they are different.' : HELP[q.type]}</p>`;
  let body = '';
  if (q.type === 'mcq') {
    const order = shuffle(q.o.map((t, k) => k));
    body = `<p class="qq">${esc(q.q).replace(/___/g, '<u></u>')}</p><div class="opts">${order.map((k, n) => `<button class="opt" data-k="${k}"><b>${'ABCD'[n]}</b>${look ? '<span>' + look.rows[k].map(x => `<span class="tk" data-pl="${x.place === null ? '' : x.place}">${esc(x.w)}</span>`).join(' ') + '</span>' : esc(q.o[k])}</button>`).join('')}</div>${look ? '<div id="dif" class="row" style="margin-top:14px"></div>' : ''}`;
  } else if (q.type === 'spot') {
    body = `<div class="parts">${q.parts.map((p, k) => `<button class="part" data-k="${k}">${esc(p)}</button>`).join('')}</div>`;
  } else if (q.type === 'jumble') {
    body = `<div class="line" id="jl"></div><div class="wb" id="jb">${shuffle(q.w.map((w, k) => k)).map(k => `<button class="w" data-k="${k}">${esc(q.w[k])}</button>`).join('')}</div><button class="btn" id="chk" disabled>Check</button>`;
  } else if (q.type === 'spell') {
    const blank = q.s.replace(new RegExp(q.w, 'i'), '_'.repeat(q.w.length));
    body = `<div class="row" style="margin-bottom:12px"><button class="btn pink" id="hear">${SPK} Hear the word</button><button class="btn pink" id="syl">${SPK} Say it in parts</button><button class="btn white" id="hint">Show the sentence</button></div><div class="row" id="parts" style="margin-bottom:12px"></div><p class="given" id="hs" hidden>${esc(blank)}</p><input id="sp" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Type the word"><div style="margin-top:12px"><button class="btn" id="chk">Check</button></div>`;
  } else if (q.type === 'rewrite') {
    body = `<p class="qq" style="font-size:24px">${esc(q.q)}</p><p class="given">${esc(q.s)}</p><textarea id="rw" spellcheck="false" autocapitalize="off" aria-label="Your sentence"></textarea><div style="margin-top:12px"><button class="btn" id="chk">Check</button></div>`;
  }
  main.innerHTML = head + body + (q.topic === 'voice' ? `<details class="help"><summary>Explain active and passive</summary>${VOICE_HELP}</details>` : '') + '<div id="fbx"></div>';
  const answerHtml = () => q.type === 'mcq' ? 'Answer: <b>' + esc(q.o[q.a]) + '</b>' : q.type === 'spot' ? 'Correct sentence: <b>' + esc(q.fix) + '</b>' : q.type === 'jumble' ? 'Right order: <b>' + esc(q.w.join(' ')) + '</b>' : q.type === 'spell' ? 'It is spelt <b>' + esc(q.w) + '</b> (' + sylHtml(q) + ')' : 'One right answer: <b>' + esc(q.a[0]) + '</b>';
  const finishQ = (how, extra) => {
    if (settled) return; settled = true;
    const s = Math.round((Date.now() - t0) / 1000);
    Q.doneCount++;
    P.answer({id: q.id, topic: q.topic, how: how === 'shown' ? 'shown' : tries ? 'later' : 'first', extra: again, secs: s, type: q.type});
    if (again) Q.log.push(q.id + ' ' + s + 's extra' + (how === 'right' && tries === 0 ? ' ✓' : ' ✗'));
    else {
      Q.times.push(s); Q.log.push(q.id + ' ' + s + 's');
      if (how === 'right' && tries === 0) Q.first++;
      if (tries > 0 || how === 'shown') { Q.extra.push(q.topic); Q.missed.push(q.id); }
      if (s > SLOW[q.type] + (look ? 30 : 0)) Q.slow++;
      Q.ease = s > SLOW[q.type] + (look ? 30 : 0) || how === 'shown' || tries >= 2;
    }
    main.querySelectorAll('.opt,.part,.w,#chk,#sp,#rw').forEach(b => b.disabled = true);
    const good = how === 'right', fresh = good && tries === 0;
    const easeMsg = !again && Q.ease && Q.n < Q.main ? '<p>Next, here comes a friendlier one. Take your time.</p>' : '';
    $('fbx').innerHTML = `<div class="fb ${good ? 'good' : 'meh'}"><b>${fresh ? pick(PRAISE) : good ? 'Got it!' : 'Here is the answer'}</b>${how === 'shown' ? '<p>' + answerHtml() + '</p>' : extra ? '<p>' + extra + '</p>' : ''}${q.tip ? `<p>${esc(q.tip)}</p>` : ''}${q.type === 'spell' && good ? `<p>${sylHtml(q)}</p>` : ''}${easeMsg}<div><button class="btn blue" id="nx">Next</button></div></div>`;
    $('nx').onclick = questNext; $('nx').focus({preventScroll: true});
  };
  const help = msg => {
    $('fbx').innerHTML = `<div class="fb bad"><b>Not quite</b><p>${msg}</p><div class="row"><button class="btn white sm" id="show">Show me the answer</button></div></div>`;
    $('show').onclick = reveal;
  };
  const reveal = () => {
    if (q.type === 'mcq') main.querySelector(`.opt[data-k="${q.a}"]`).classList.add('right');
    if (q.type === 'spot') main.querySelector(`.part[data-k="${q.a}"]`).classList.add('right');
    finishQ('shown');
  };
  if (look) {
    const found = new Set();
    const mark = pl => { found.add(pl); main.querySelectorAll('.tk').forEach(t => { if (t.dataset.pl !== '' && +t.dataset.pl === pl) t.classList.add('dif'); }); };
    const state = msg => {
      const left = look.places.length - found.size;
      if (!left) { finding = false; $('inst').textContent = 'You can see every difference now. Which one is correct?'; $('dif').innerHTML = ''; return; }
      $('dif').innerHTML = `<span class="chip">${found.size} of ${look.places.length} found</span><button class="btn white sm" id="dshow">Show me what is different</button><span class="muted">${esc(msg || 'Check capitals, commas, apostrophes and each verb.')}</span>`;
      $('dshow').onclick = () => { look.places.forEach(mark); state(); };
    };
    state();
    main.querySelector('.opts').addEventListener('click', e => {
      if (!finding) return; e.stopPropagation();
      const t = e.target.closest('.tk'); if (!t) return;
      if (t.dataset.pl === '') state('“' + t.textContent + '” is the same in all of them. Keep looking.'); else { mark(+t.dataset.pl); state('Yes, that changes!'); }
    }, true);
  }
  if (q.type === 'mcq') main.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    if (+b.dataset.k === q.a) { b.classList.add('right'); finishQ('right'); }
    else { tries++; b.classList.add('wrong'); b.disabled = true; help('Have another go, or ask for the answer.'); }
  });
  if (q.type === 'spot') main.querySelectorAll('.part').forEach(b => b.onclick = () => {
    if (+b.dataset.k === q.a) { b.classList.add('right'); finishQ('right', 'Correct sentence: <b>' + esc(q.fix) + '</b>'); }
    else { tries++; b.classList.add('wrong'); b.disabled = true; help('That part is fine. Look again, or ask for the answer.'); }
  });
  if (q.type === 'jumble') {
    const jl = $('jl'), jb = $('jb');
    const upd = () => { $('chk').disabled = jb.children.length > 0; };
    main.querySelectorAll('.w').forEach(b => b.onclick = () => { if (settled) return; (b.parentNode === jb ? jl : jb).appendChild(b); upd(); });
    $('chk').onclick = () => {
      const s = [...jl.children].map(b => b.textContent).join(' ');
      if (s === q.w.join(' ') || (q.alt || []).includes(s)) return finishQ('right');
      tries++; help('Not the right order yet. Tap words to move them back, then try again.');
    };
  }
  if (q.type === 'spell') {
    $('hear').onclick = () => speak(q.w + '. ' + q.s + '. ' + q.w, .85, q.w + '|say');
    const show = i => document.querySelectorAll('#parts button').forEach((b, k) => b.classList.toggle('on', k === i));
    $('syl').onclick = () => {
      $('parts').innerHTML = q.say.length > 1 ? q.say.map((p, k) => `<button class="btn white sm" data-p="${k}">Part ${k + 1}${k === q.st ? ' (strong)' : ''}</button>`).join('') : '';
      document.querySelectorAll('#parts button').forEach(b => b.onclick = () => speakParts(q, show, +b.dataset.p));
      speakParts(q, show);
    };
    $('hint').onclick = () => { $('hs').hidden = false; };
    const chk = () => {
      const v = $('sp').value.trim(); if (!v || settled) return;
      if (v.toLowerCase() === q.w.toLowerCase()) return finishQ('right');
      tries++;
      let k = 0; while (k < v.length && k < q.w.length && v[k].toLowerCase() === q.w[k].toLowerCase()) k++;
      help((k ? `The first ${k > 1 ? k + ' letters' : 'letter'} (“${esc(q.w.slice(0, k))}”) ${k > 1 ? 'are' : 'is'} right. ` : 'The first letter is not right. ') + (tries >= 2 ? 'Press “Say it in parts” to hear each part, or ask for the answer.' : 'Listen again and have another go.'));
      $('sp').select();
    };
    $('chk').onclick = chk; $('sp').onkeydown = e => { if (e.key === 'Enter') chk(); };
    setTimeout(() => $('sp').focus(), 50);
  }
  if (q.type === 'rewrite') {
    $('chk').onclick = () => {
      const v = $('rw').value.trim(); if (!v || settled) return;
      const r = strictCheck(v, q.a);
      if (r.ok) return finishQ('right');
      tries++;
      help(r.punct ? r.msgs.map(esc).join(' ') : r.close ? 'So close! Just one word is off. Check it carefully.' : 'Read the instruction again and have another go.');
    };
  }
}
function questEnd() {
  P.finishDay(Q.first === Q.main);
  const missed = Q.missed.map(id => C.items.find(i => i.id === id));
  const stars = Q.first >= 9 ? 3 : Q.first >= 7 ? 2 : Q.first >= 5 ? 1 : 0;
  const avg = Q.times.length ? Math.round(Q.times.reduce((a, b) => a + b, 0) / Q.times.length) : 0;
  main.innerHTML = `<div class="center"><h2 class="big">Quest complete!</h2><p style="font-size:60px;line-height:1;color:var(--coin);text-shadow:0 3px 0 var(--edge)">${'★'.repeat(stars)}<span style="opacity:.25">${'★'.repeat(3 - stars)}</span></p>
  <p style="font-size:24px">${Q.first} of ${Q.main} right first time</p><p class="muted">Average ${avg} seconds a question${Q.easier ? ` · ${Q.easier} easier question${Q.easier > 1 ? 's' : ''} given` : ''}</p>
  ${missed.length ? `<p class="muted">Topics to practise: ${missed.map(q => esc(C.topics[q.topic] || q.topic)).filter((v, i, a) => a.indexOf(v) === i).join(', ')}</p>` : ''}
  ${P.prize()}<button class="btn white sm" id="again">Another quest</button></div>`;
  $('again').onclick = questStart;
  addLog('Grammar quest', '', `${Q.first}/${Q.main} first try, avg ${avg}s a question, ${Q.slow} slow, ${Q.easier} easier given`, (missed.length ? 'Missed: ' + missed.map(q => `${q.id} (${C.topics[q.topic] || q.topic})`).join(', ') + '. ' : '') + 'Times: ' + Q.log.join(', '));
}

/* ---------- read aloud ---------- */
const RESULTS = {};
const STOP = new Set('a an the in on at of to and or but is was be it its he she we they i you my his her our their with for as by from that this so if'.split(' '));
function readList() {
  if (P.timeUp(main)) return;
  const ps = freshPassages(C.read), best = {};
  main.innerHTML = `<h2 class="big">Read aloud</h2><p class="muted" style="margin:6px 0 14px">Pick a passage. Read it out loud and the page listens, then shows any words that were skipped or misread. Then answer questions about it. You can also go straight to the questions.</p>
  <div class="list">${ps.length ? '' : NONE}${ps.map(p => `<div class="pick"><h3>${esc(p.title)}</h3><span class="muted">${p.text.split(/\s+/).length} words · ${p.qs.length} questions${best[p.id] ? ' · best ' + best[p.id] + '%' : ''}</span>
    <div class="row" style="margin-top:6px"><button class="btn green sm" data-a="read" data-id="${p.id}">Read aloud</button><button class="btn blue sm" data-a="q" data-id="${p.id}">Questions only</button>${RESULTS[p.id] ? `<button class="btn white sm" data-a="res" data-id="${p.id}">My last reading</button>` : ''}</div></div>`).join('')}</div>
  <p class="muted" style="margin-top:14px">${micAvailable() ? 'The microphone is ready.' : micChecked ? 'This screen can’t use the microphone, so a grown-up does the checking: tap each word she misreads.' : 'Checking for a microphone…'}</p>`;
  main.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
    const p = C.read.find(x => x.id === b.dataset.id);
    if (b.dataset.a === 'read') readGo(p); else if (b.dataset.a === 'res') readGo(p, null, true); else readQuiz(p, {skipped: true});
  });
}
const NUM = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'], TENS = ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
function numWords(n) {
  if (n < 20) return NUM[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + NUM[n % 10] : '');
  if (n < 1000) return NUM[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + numWords(n % 100) : '');
  return String(n);
}
const EQUIV = {mister: 'mr', missus: 'mrs', misses: 'mrs', ok: 'okay', colour: 'color', favourite: 'favorite', neighbours: 'neighbors'};
const tok = s => s.toLowerCase().replace(/[’‘]/g, "'").replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function spokenUnits(text) {
  const out = [];
  for (let w of tok(text.replace(/(\d),(\d)/g, '$1$2')).split(' ')) {
    if (!w) continue;
    if (/^\d+$/.test(w) && +w < 1000) out.push(...numWords(+w).split(' ')); else out.push(EQUIV[w] || w);
  }
  return out;
}
function passageUnits(p) {
  const words = p.text.split(/\s+/), units = [], names = new Set((p.names || []).map(n => n.toLowerCase()));
  words.forEach((w, wi) => tok(w).split(' ').forEach(u => { if (u) units.push({u: EQUIV[u] || u, wi, name: names.has(u) || names.has(u.replace(/s$/, ''))}); }));
  return {words, units};
}
function same(a, b) {
  if (a === b) return true;
  if (a.length >= 6 && Math.abs(a.length - b.length) <= 1 && levS(a, b) <= 1) return true;
  if (a.length >= 9 && levS(a, b) <= 2) return true;
  return false;
}
function levS(a, b) { return lev([...a], [...b]); }
/* Line up what was heard against the passage, word by word (edit-distance alignment). */
function align(units, heard) {
  const m = units.length, n = heard.length, INF = 1e9;
  const D = Array.from({length: m + 1}, () => new Float32Array(n + 1));
  for (let i = 0; i <= m; i++) D[i][0] = i; for (let j = 0; j <= n; j++) D[0][j] = j * .9;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const u = units[i - 1], match = same(u.u, heard[j - 1]) ? 0 : (u.name ? .4 : 1);
    D[i][j] = Math.min(D[i - 1][j - 1] + match, D[i - 1][j] + 1, D[i][j - 1] + .9);
  }
  // Free end: she may have stopped part-way. Find the passage position that best explains everything heard.
  let bi = 0, bc = INF; for (let i = 0; i <= m; i++) { const c = D[i][n]; if (c <= bc) { bc = c; bi = i; } }
  const st = units.map(() => ({s: 'unread'}));
  let i = bi, j = n;
  while (i > 0 && j > 0) {
    const u = units[i - 1], match = same(u.u, heard[j - 1]) ? 0 : (u.name ? .4 : 1);
    if (Math.abs(D[i][j] - (D[i - 1][j - 1] + match)) < 1e-4) { st[i - 1] = match === 0 || u.name ? {s: 'ok'} : {s: 'sub', h: heard[j - 1]}; i--; j--; }
    else if (Math.abs(D[i][j] - (D[i - 1][j] + 1)) < 1e-4) { st[i - 1] = {s: 'skip'}; i--; }
    else j--;
  }
  while (i > 0) { st[i - 1] = {s: 'skip'}; i--; }
  return {st, reached: bi};
}
function wordStatus(words, units, st) {
  const res = words.map(() => ({s: 'ok'})), rank = {ok: 0, unread: 1, sub: 2, skip: 3};
  const seen = words.map(() => []);
  units.forEach((u, k) => seen[u.wi].push(st[k]));
  seen.forEach((arr, wi) => { if (!arr.length) return; let w = arr[0]; arr.forEach(a => { if (rank[a.s] > rank[w.s]) w = a; }); if (arr.some(a => a.s === 'unread') && arr.some(a => a.s !== 'unread')) w = arr.find(a => a.s !== 'ok' && a.s !== 'unread') || {s: 'ok'}; res[wi] = w; });
  return res;
}
const clean = w => w.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, '');
const PAUSE = {',': '/', ';': '/', ':': '/', '.': '//', '!': '//', '?': '//'};
function readGo(p, mode, resume) {
  const {words, units} = passageUnits(p);
  mode = mode || (micAvailable() ? 'mic' : 'grown');
  let listener = null, t0 = 0, transcript = '', status = null, pause = null;
  const draw = () => {
    main.innerHTML = `<div class="qhead"><h2>${esc(p.title)}</h2><button class="btn white sm" id="back">All passages</button></div>
    <div class="row" id="ctl"></div><p class="heard" id="heard"></p>
    <p class="passage" id="ps">${words.map((w, k) => { const m = PAUSE[w.slice(-1)] || PAUSE[w.slice(-2, -1)] || ''; return `<span class="wd" data-k="${k}">${esc(w)}</span>${m ? `<span class="pz" aria-hidden="true">${m}</span>` : ''}`; }).join(' ')}</p><div id="res"></div>`;
    $('back').onclick = () => { stopAll(); readList(); };
    controls('ready');
  };
  const spans = () => main.querySelectorAll('#ps .wd');
  const paint = ws => spans().forEach((s, k) => { s.className = 'wd ' + ws[k].s; });
  const stopAll = () => { if (listener) { const l = listener; listener = null; l.stop(); } hush(); };
  stopActive = stopAll;
  function controls(state) {
    const c = $('ctl');
    if (state === 'ready') {
      c.innerHTML = (mode === 'mic' ? `<button class="btn green mic" id="go">${MIC} Start reading</button>` : `<button class="btn green" id="go">Start (grown-up check)</button>`) +
        `<button class="btn pink mic" id="listen">${SPK} Listen first</button><button class="btn blue" id="skipq">Skip to the questions</button>` +
        (micAvailable() ? `<button class="btn white sm" id="mode">${mode === 'mic' ? 'Grown-up checks instead' : 'Use the microphone'}</button>` : '');
      $('listen').onclick = () => toggleSpeak(p.text, .9, p.id);
      $('skipq').onclick = () => { stopAll(); stopActive = null; readQuiz(p, {skipped: true}); };
      $('go').onclick = mode === 'mic' ? startMic : startGrown;
      if ($('mode')) $('mode').onclick = () => { mode = mode === 'mic' ? 'grown' : 'mic'; controls('ready'); };
      $('heard').innerHTML = (mode === 'mic' ? 'Press Start, then read the whole passage out loud in a clear voice.' : 'She reads aloud. Tap any word she skips or misreads (tap again to undo), then press Done.') + '<br><b>Pause tip:</b> take a short breath at each <b>/</b> (comma) and a longer one at each <b>//</b> (full stop).';
    } else if (state === 'listening') {
      c.innerHTML = `<button class="btn red mic" id="stop"><span class="dot"></span> I've finished</button>`;
      $('stop').onclick = async () => { $('stop').disabled = true; const l = listener; listener = null; if (l) await l.stop(); };
    } else if (state === 'grown') {
      c.innerHTML = `<button class="btn red" id="done">Done</button>`;
      $('done').onclick = () => finishGrown();
    }
  }
  function startMic() {
    hush();
    transcript = ''; t0 = 0;
    listener = makeListener(text => {
      if (!t0 && text) t0 = Date.now(); // the clock starts with her first word
      transcript = text; $('heard').textContent = text ? '…' + text.slice(-90) : '';
      const {st, reached} = align(units, spokenUnits(text));
      const ws = wordStatus(words, units, st);
      spans().forEach((s, k) => { s.className = 'wd' + (ws[k].s === 'unread' ? '' : ws[k].s === 'ok' || (ws[k].s === 'sub' && STOP.has(clean(words[k]).toLowerCase())) ? ' ok' : ''); });
      const cur = reached < units.length ? units[reached].wi : -1; if (cur >= 0 && spans()[cur]) spans()[cur].classList.add('cur');
    }, reason => {
      listener = null;
      if (!transcript) {
        if (['not_granted', 'not-allowed', 'service-not-allowed', 'unavailable', 'failed', 'audio-capture'].includes(String(reason))) {
          $('heard').textContent = 'The microphone isn’t available here, so let’s use a grown-up check instead.'; mode = 'grown'; srBlocked = true; controls('ready'); return;
        }
        $('heard').textContent = 'I didn’t hear anything. Try again, a little louder.'; controls('ready'); return;
      }
      finishMic();
    });
    controls('listening'); $('heard').textContent = 'Listening… start reading! Remember to pause at / and //.';
  }
  function finishMic() {
    const {st} = align(units, spokenUnits(transcript));
    status = wordStatus(words, units, st).map((s, k) => s.s === 'sub' && STOP.has(clean(words[k]).toLowerCase()) ? {s: 'ok'} : s);
    showResult('microphone', Math.max(1, Math.round((Date.now() - (t0 || Date.now() - 1000)) / 1000)));
  }
  function startGrown() {
    t0 = Date.now(); status = words.map(() => ({s: 'ok'}));
    spans().forEach((s, k) => { s.classList.add('tap'); s.onclick = () => { status[k] = {s: status[k].s === 'ok' ? 'sub' : 'ok'}; s.classList.toggle('sub', status[k].s === 'sub'); }; });
    controls('grown'); $('heard').textContent = 'Grown-up: tap each word she skips or misreads. Also notice whether she paused at / and //.';
  }
  function finishGrown() { spans().forEach(s => { s.onclick = null; s.classList.remove('tap'); }); showResult('grown-up', Math.max(1, Math.round((Date.now() - t0) / 1000))); }
  function showResult(how, secs) {
    RESULTS[p.id] = {status, how, secs, pause};
    const redraw = () => {
      RESULTS[p.id] = {status, how, secs, pause};
      paint(status);
      const reached = status.filter(s => s.s !== 'unread').length, okN = status.filter(s => s.s === 'ok').length;
      const acc = reached ? Math.round(okN / reached * 100) : 0, wpm = Math.round(reached / (secs / 60));
      const tricky = []; status.forEach((s, k) => { if (s.s === 'sub' || s.s === 'skip') { const w = clean(words[k]); if (w && !tricky.some(t => t.w === w)) tricky.push({w, h: s.h, s: s.s}); } });
      $('ctl').innerHTML = ''; $('heard').textContent = '';
      const pb = (v, t) => `<button class="btn ${pause === v ? 'green' : 'white'} sm" data-p="${v}">${t}</button>`;
      $('res').innerHTML = `<div class="stats"><div class="stat"><span>Words read right</span><b>${acc}%</b></div><div class="stat"><span>Words read</span><b>${reached}/${words.length}</b></div><div class="stat"><span>Speed</span><b>${wpm}</b> <span>words a minute</span></div></div>
      ${tricky.length ? `<h3 style="margin-bottom:8px">Words to practise</h3><div class="tw">${tricky.map(t => `<button data-w="${esc(t.w)}">${SPK} ${esc(t.w)} ${t.s === 'skip' ? '<small>skipped</small>' : t.h ? `<small>heard “${esc(t.h)}”</small>` : ''}</button>`).join('')}</div>` : `<p style="font-size:22px">Every word read correctly. Superstar!</p>`}
      <div class="row" style="margin:14px 0 4px"><b>Grown-up: did she pause at the commas and full stops?</b>${pb('yes', 'Yes')}${pb('mostly', 'Mostly')}${pb('not yet', 'Not yet')}</div>
      <p class="muted" style="margin:8px 0 12px">${how === 'microphone' ? 'Green = read right, yellow = misread, red = skipped. The computer’s ear isn’t perfect, and it can’t hear pauses, so a grown-up can tap any word to change it.' : 'Yellow words were marked by the grown-up. Tap to change.'}</p>
      <div class="row"><button class="btn blue" id="qs">Answer the questions</button><button class="btn white" id="again">Read it again</button></div>`;
      main.querySelectorAll('.tw button').forEach(b => b.onclick = () => speak(b.dataset.w, .75, 'w|' + b.dataset.w));
      main.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { pause = b.dataset.p; redraw(); });
      $('again').onclick = () => readGo(p, mode);
      $('qs').onclick = () => { stopActive = null; readQuiz(p, {acc, reached, wpm, tricky: tricky.map(t => t.w), how, pause}); };
      spans().forEach((s, k) => { s.classList.add('tap'); s.onclick = () => { status[k] = {s: status[k].s === 'ok' ? 'sub' : 'ok'}; redraw(); }; });
    };
    redraw();
  }
  draw();
  if (resume && RESULTS[p.id]) { const R = RESULTS[p.id]; status = R.status; pause = R.pause; mode = R.how === 'microphone' ? 'mic' : 'grown'; showResult(R.how, R.secs); }
}
function readQuiz(p, r) {
  const saved = store.get('quiz:' + p.id, {i: 0, right: 0, shown: 0, missedQ: []});
  let {i, right, shown} = saved; const missedQ = saved.missedQ;
  const save = n => store.set('quiz:' + p.id, {i: n, right, shown, missedQ});
  const qs = p.qs, wasSkipped = !!r.skipped;
  const step = () => {
    if (i >= qs.length) {
      markSeen(p.id); delete RESULTS[p.id]; store.del('quiz:' + p.id);
      if (!wasSkipped) P.bonus(20, 10); P.finishDay(false);
      const best = store.get('readBest', {}); if (!wasSkipped) { best[p.id] = Math.max(best[p.id] || 0, r.acc); store.set('readBest', best); }
      main.innerHTML = `<div class="center"><h2 class="big">Well done!</h2><div class="stats" style="width:100%">${wasSkipped ? '' : `<div class="stat"><span>Reading accuracy</span><b>${r.acc}%</b></div><div class="stat"><span>Speed</span><b>${r.wpm}</b> <span>words a minute</span></div>`}<div class="stat"><span>Questions right first try</span><b>${right}/${qs.length}</b></div></div>${P.prize()}<button class="btn white sm" id="more">Another passage</button></div>`;
      $('more').onclick = readList;
      addLog('Read aloud', p.title, wasSkipped ? `questions only (reading skipped): ${right}/${qs.length} first try` : `${r.acc}% words right, ${r.wpm} wpm, pauses: ${r.pause || 'not rated'}, questions ${right}/${qs.length} first try`, (wasSkipped ? '' : `Checked by ${r.how}.` + (r.tricky.length ? ' Tricky words: ' + r.tricky.join(', ') + '.' : '')) + (shown ? ` Answers shown on request: ${shown}.` : '') + (missedQ.length ? ' Missed first try: ' + missedQ.join(' | ') : ''));
      return;
    }
    const q = qs[i], order = shuffle(q.o.map((t, k) => k)); let tries = 0, over = false;
    main.innerHTML = `<div class="qhead"><h2>${esc(p.title)}</h2><span class="chip">Question ${i + 1} / ${qs.length}</span></div>
    <div class="row" style="margin-bottom:10px"><button class="btn white sm" id="rb">${RESULTS[p.id] ? 'Back to my reading' : 'Read the passage aloud'}</button><button class="btn white sm" id="al">All passages</button></div>
    <details style="margin-bottom:12px"><summary class="muted" style="cursor:pointer">Look back at the passage</summary><p class="passage" style="font-size:19px">${esc(p.text)}</p></details>
    <p class="qq">${esc(q.q)}</p><div class="opts">${order.map((k, n) => `<button class="opt" data-k="${k}"><b>${'ABCD'[n]}</b>${esc(q.o[k])}</button>`).join('')}</div><div id="fbx"></div>`;
    $('rb').onclick = () => RESULTS[p.id] ? readGo(p, null, true) : readGo(p); $('al').onclick = readList;
    const end = (how) => {
      if (over) return; over = true; save(i + 1);
      P.answer({id: p.id + '-q' + (i + 1), topic: 'read', how: how === 'shown' ? 'shown' : tries ? 'later' : 'first'});
      main.querySelectorAll('.opt').forEach(x => x.disabled = true);
      $('fbx').innerHTML = `<div class="fb ${how === 'right' ? 'good' : 'meh'}"><b>${how === 'right' ? (tries ? 'Got it!' : pick(PRAISE)) : 'Here is the answer'}</b><p>${esc(q.tip)}</p><div><button class="btn blue" id="nx">Next</button></div></div>`;
      $('nx').onclick = () => { i++; step(); };
    };
    main.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      if (+b.dataset.k === q.a) { if (!tries) right++; b.classList.add('right'); end('right'); return; }
      if (!tries) missedQ.push('Q' + (i + 1) + ' ' + q.q.slice(0, 45)); tries++; b.classList.add('wrong'); b.disabled = true;
      $('fbx').innerHTML = `<div class="fb bad"><b>Not quite</b><p>Look back at the passage and have another go, or ask for the answer.</p><div class="row"><button class="btn white sm" id="show">Show me the answer</button></div></div>`;
      $('show').onclick = () => { shown++; main.querySelector(`.opt[data-k="${q.a}"]`).classList.add('right'); end('shown'); };
    });
  };
  step();
}

/* ---------- fix the passage ---------- */
function parseFix(text) {
  const segs = [], re = /\{([^|}]+)\|([^|}]+)\|([^}]+)\}/g; let last = 0, m, e = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) segs.push({t: text.slice(last, m.index)});
    segs.push({err: e++, wrong: m[1], right: m[2].split('/'), tip: m[3]}); last = re.lastIndex;
  }
  if (last < text.length) segs.push({t: text.slice(last)});
  return segs;
}
function fixList() {
  if (P.timeUp(main)) return;
  const fs = freshPassages(C.fix), best = {};
  main.innerHTML = `<h2 class="big">Fix the passage</h2><p class="muted" style="margin:6px 0 14px">Read the passage carefully. Some words are wrong. Tap a wrong word and type the correct one. Only tap when you are sure: too many wrong taps lose stars!</p>
  <div class="list">${fs.length ? '' : NONE}${fs.map(f => `<button class="pick" data-id="${f.id}"><h3>${esc(f.title)}</h3><span class="muted">${parseFix(f.text).filter(s => s.err !== undefined).length} mistakes to find${best[f.id] != null ? ' · best ' + best[f.id] + ' found' : ''}</span></button>`).join('')}</div>`;
  main.querySelectorAll('.pick').forEach(b => b.onclick = () => fixGo(C.fix.find(f => f.id === b.dataset.id)));
}
function fixGo(f) {
  const segs = parseFix(f.text), errs = segs.filter(s => s.err !== undefined);
  const st = errs.map(() => ({state: 'open', tries: 0}));
  const allowed = errs.length + 2; // wrong taps allowed before a short slow-down
  let falseTaps = 0, hints = 0, locked = false, ended = false;
  let html = '', k = 0;
  for (const s of segs) {
    if (s.err !== undefined) html += `<span class="wd tap" data-e="${s.err}" data-k="${k++}">${esc(s.wrong)}</span>`;
    else html += s.t.split(/(\s+)/).map(p => /[A-Za-z]/.test(p) ? `<span class="wd tap" data-k="${k++}">${esc(p)}</span>` : esc(p)).join('');
  }
  main.innerHTML = `<div class="qhead"><h2>${esc(f.title)}</h2><button class="btn white sm" id="back">All passages</button></div>
  <div class="row" style="margin-bottom:6px"><span class="chip" id="cnt"></span><span class="chip" id="wt"></span><button class="btn white sm" id="hint">Hint</button><button class="btn white sm" id="rd">${SPK} Read it to me</button></div>
  <p class="passage" id="ps">${html}</p><div id="box"></div><div id="end"></div>`;
  $('back').onclick = fixList;
  $('rd').onclick = () => toggleSpeak(segs.map(s => s.t != null ? s.t : s.wrong).join(''), .9, f.id);
  const all = () => [...main.querySelectorAll('#ps .wd')];
  const count = () => {
    const done = st.filter(s => s.state !== 'open').length;
    $('cnt').textContent = `${st.filter(s => s.state === 'found').length} found · ${errs.length - done} left`;
    $('wt').textContent = `Wrong taps: ${falseTaps}`; $('wt').classList.toggle('again', falseTaps > allowed);
    if (done === errs.length) end();
  };
  count();
  const maxHints = C.hintsPerPassage, hintText = () => { $('hint').textContent = hints < maxHints ? `Hint (${maxHints - hints} left)` : 'No hints left'; }; hintText();
  $('hint').onclick = () => {
    const open = st.findIndex(s => s.state === 'open'); if (open < 0) return;
    if (hints >= maxHints) { toast('No hints left. Read the sentence out loud. Which word sounds or looks wrong?'); return; }
    hints++; hintText();
    const idx = +main.querySelector(`[data-e="${open}"]`).dataset.k;
    all().forEach(s => s.classList.toggle('hint', Math.abs(+s.dataset.k - idx) <= 3));
    setTimeout(() => all().forEach(s => s.classList.remove('hint')), 2600);
  };
  const resolve = (e, s, state, typed) => {
    st[e].state = state; s.className = 'wd ' + (state === 'found' ? 'found' : 'shown');
    s.innerHTML = `<s>${esc(errs[e].wrong)}</s> ${esc(typed || errs[e].right[0])}`; count();
  };
  all().forEach(s => s.onclick = () => {
    if (locked || ended) return;
    if (s.dataset.e === undefined) {
      if (s.classList.contains('found') || s.classList.contains('shown')) return;
      falseTaps++; s.classList.remove('fine'); void s.offsetWidth; s.classList.add('fine'); setTimeout(() => s.classList.remove('fine'), 700); count();
      if (falseTaps > allowed) { locked = true; $('ps').style.opacity = .45; toast('Slow down! Read the sentence again before you tap.'); setTimeout(() => { locked = false; $('ps').style.opacity = ''; }, 4000); }
      else toast(falseTaps === allowed ? 'That word is fine. Careful: one more wrong tap and you must wait.' : 'That word is fine');
      return;
    }
    const e = +s.dataset.e; if (st[e].state !== 'open') return;
    all().forEach(x => x.classList.remove('sel')); s.classList.add('sel');
    $('box').innerHTML = `<div class="fixbox"><p style="font-size:20px">Yes, “${esc(errs[e].wrong)}” is wrong! What should it be?</p><input id="fx" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Correct word"><div class="row"><button class="btn green sm" id="fxok">Check</button><button class="btn white sm" id="fxshow">Show me the word</button><button class="btn white sm" id="fxno">Cancel</button></div><p id="fxmsg" class="muted"></p></div>`;
    $('fx').focus();
    const check = () => {
      const v = $('fx').value.trim().replace(/[.,!?;:]+$/, ''); if (!v) return;
      const ans = errs[e].right, caseOnly = ans.some(a => a.toLowerCase() === errs[e].wrong.toLowerCase());
      const ok = ans.some(a => caseOnly ? a === v : a.toLowerCase() === v.toLowerCase());
      if (ok) { resolve(e, s, 'found', v); $('box').innerHTML = `<div class="fb good"><b>${st[e].tries ? 'Got it!' : pick(PRAISE)}</b><p>${esc(errs[e].tip)}</p></div>`; return; }
      st[e].tries++;
      $('fxmsg').textContent = caseOnly ? 'Look closely at the capital letter.' : st[e].tries > 1 ? 'Not quite. Sound it out slowly, or ask me to show the word.' : 'Not quite. Have another go.'; $('fx').select();
    };
    $('fxok').onclick = check; $('fx').onkeydown = ev => { if (ev.key === 'Enter') check(); };
    $('fxshow').onclick = () => { resolve(e, s, 'shown'); $('box').innerHTML = `<div class="fb meh"><b>The answer is “${esc(errs[e].right[0])}”</b><p>${esc(errs[e].tip)}</p></div>`; };
    $('fxno').onclick = () => { s.classList.remove('sel'); $('box').innerHTML = ''; };
  });
  $('end').innerHTML = `<div class="row" style="margin-top:12px"><button class="btn white sm" id="give">I’ve finished</button></div>`;
  $('give').onclick = () => { st.forEach((x, e) => { if (x.state === 'open') { x.state = 'missed'; const s = main.querySelector(`[data-e="${e}"]`); s.className = 'wd skip'; s.innerHTML = `<s>${esc(errs[e].wrong)}</s> ${esc(errs[e].right[0])}`; } }); count(); };
  function end() {
    if (ended) return; ended = true; markSeen(f.id);
    st.forEach((x, e) => P.answer({id: f.id + '-' + (e + 1), topic: 'fix', how: x.state !== 'found' ? 'shown' : x.tries ? 'later' : 'first'}));
    P.finishDay(false);
    $('box').innerHTML = '';
    const found = st.filter(s => s.state === 'found').length, first = st.filter(s => s.state === 'found' && s.tries === 0).length, shownN = st.filter(s => s.state === 'shown').length;
    const stars = found === errs.length && falseTaps <= 2 ? 3 : found >= errs.length - 1 && falseTaps <= allowed ? 2 : found >= Math.ceil(errs.length / 2) ? 1 : 0;
    const best = store.get('fixBest', {}); best[f.id] = Math.max(best[f.id] || 0, found); store.set('fixBest', best);
    $('end').innerHTML = `<p style="font-size:44px;line-height:1;color:var(--coin);text-shadow:0 3px 0 var(--edge);margin:10px 0">${'★'.repeat(stars)}<span style="opacity:.25">${'★'.repeat(3 - stars)}</span></p><div class="stats"><div class="stat"><span>Mistakes fixed</span><b>${found}/${errs.length}</b></div><div class="stat"><span>Fixed first try</span><b>${first}</b></div><div class="stat"><span>Wrong taps</span><b>${falseTaps}</b></div><div class="stat"><span>Hints</span><b>${hints}</b></div></div>
    <h3>What to remember</h3><ul class="tips">${errs.map((x, e) => `<li><b>${esc(x.wrong)} → ${esc(x.right[0])}</b> ${st[e].state === 'found' ? '✓' : st[e].state === 'shown' ? '(shown)' : '(missed)'} · ${esc(x.tip)}</li>`).join('')}</ul>
    <div class="center" style="margin-top:12px">${P.prize()}<button class="btn white sm" id="more">Another passage</button></div>`;
    $('more').onclick = fixList;
    addLog('Fix the passage', f.title, `${found}/${errs.length} fixed (${first} first try), ${falseTaps} wrong taps, ${hints} hints, ${shownN} shown`, st.some(s => s.state !== 'found') ? 'Not found / shown: ' + errs.filter((x, e) => st[e].state !== 'found').map(x => x.wrong + '→' + x.right[0]).join(', ') : '');
  }
}

/* ---------- lesson: active and passive ---------- */
const who = (c, t) => `<span class="${c}">${t}</span>`;
const ACT = `${who('doer', 'The monkey')} ${who('verb', 'ate')} ${who('recv', 'the banana')}.`, PAS = `${who('recv', 'The banana')} ${who('verb', 'was eaten')} by ${who('doer', 'the monkey')}.`;
const VOICE_HELP = `<div class="voice"><p><b>Active:</b> the doer comes first.</p><p class="vs">${ACT}</p><p><b>Passive:</b> the thing it happened to comes first.</p><p class="vs">${PAS}</p>
  <h3>How to change active into passive</h3><ol><li>Find the ${who('verb', 'action')}. Ask “who or what did it happen to?” Put that ${who('recv', 'first')}.</li><li>Add <b>is, are, was</b> or <b>were</b>. Yesterday’s action takes was (one) or were (many).</li><li>Use the third form of the verb: eat, ate, <b>eaten</b>.</li><li>Write <b>by</b> and then the ${who('doer', 'doer')}.</li></ol>
  <h3>The time stays the same</h3><table><tr><th>Active</th><th>Passive</th></tr>${[['eats', 'is eaten'], ['ate', 'was eaten'], ['is eating', 'is being eaten'], ['will eat', 'will be eaten'], ['has eaten', 'has been eaten']].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table></div>`;
// [active sentence, receiver, wrong receiver, be, wrong be, third form, wrong forms, doer]
const BUILD = [
  ['The choir sang two songs.', 'Two songs', 'The choir', 'were', 'was', 'sung', ['sang', 'singing'], 'the choir'],
  ['The wind broke two branches.', 'Two branches', 'The wind', 'were', 'was', 'broken', ['broke', 'breaking'], 'the wind'],
  ['My uncle drove the van.', 'The van', 'My uncle', 'was', 'were', 'driven', ['drove', 'driving'], 'my uncle'],
  ['A bee stung the gardener.', 'The gardener', 'A bee', 'was', 'were', 'stung', ['sting', 'stinging'], 'a bee'],
  ['The twins wrote these poems.', 'These poems', 'The twins', 'were', 'was', 'written', ['wrote', 'writing'], 'the twins'],
  ['The magician hid the coins.', 'The coins', 'The magician', 'were', 'was', 'hidden', ['hid', 'hiding'], 'the magician'],
];
const FAMILY = C.lesson.filter(t => t.split(' ').length === 3).map(t => t.replace('.', '').split(', '));
function learnView() {
  main.innerHTML = `<h2 class="big">Verb families</h2><p style="margin:8px 0">Many verbs have three forms: Now I <b>sing</b>. Then I <b>sang</b>. I have <b>sung</b>. Tap a family to hear it.</p>
  <table class="fam"><tr><th></th><th>1. Now</th><th>2. Past, on its own</th><th>3. With a helper</th></tr>${FAMILY.map((f, k) => `<tr><td><button class="btn pink sm" data-f="${k}" aria-label="Hear ${esc(f.join(', '))}">${SPK}</button></td><td>${esc(f[0])}</td><td>${esc(f[1])}</td><td>${esc(f[2])}</td></tr>`).join('')}</table>
  <p style="margin:12px 0">Use form 3 after a helper: <b>is, are, was, were, be, been, has, have, had.</b></p><p class="vs">Meera ${who('verb', 'sang')} the song. &nbsp; The song ${who('verb', 'was sung')} by Meera.</p>
  <h2 class="big" style="margin-top:26px">Active and passive</h2><div class="row" style="margin-top:12px"><button class="btn pink sm" data-s="The monkey ate the banana.">${SPK} Hear the active one</button><button class="btn pink sm" data-s="The banana was eaten by the monkey.">${SPK} Hear the passive one</button></div><div style="margin-top:12px">${VOICE_HELP}</div><h2 style="margin:20px 0 8px">Now build one, step by step</h2><div id="bld"></div>`;
  main.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { const f = FAMILY[+b.dataset.f]; speak(`Now I ${f[0]}. Then I ${f[1]}. I have ${f[2]}.`, .8, f.join(', ') + '.'); });
  main.querySelectorAll('[data-s]').forEach(b => b.onclick = () => speak(b.dataset.s, .85, b.dataset.s));
  buildOne();
}
function buildOne() {
  const n = BUILD.findIndex((b, k) => !SEEN.has('voice' + k));
  if (n < 0) { $('bld').innerHTML = '<p style="font-size:22px">You have built them all. Well done!</p>'; return; }
  const [act, recv, badR, be, badB, third, bad, doer] = BUILD[n], got = [];
  const steps = [['Who or what did the action happen to? That goes first.', recv, [badR]], [`Is “${recv.toLowerCase()}” one or many? Pick the helping word.`, be, [badB]], ['Now pick the third form of the verb.', third, bad]];
  const step = () => {
    const k = got.length, line = `<p class="given">${esc(act)}</p><p class="vs">${got.map((g, j) => who(j ? 'verb' : 'recv', esc(g))).join(' ')}${k < 3 ? ' …' : ` by ${who('doer', esc(doer))}.`}</p>`;
    if (k === 3) { markSeen('voice' + n); $('bld').innerHTML = line + '<div class="fb good"><b>You built a passive sentence!</b><div><button class="btn blue" id="bn">Build another</button></div></div>'; $('bn').onclick = buildOne; return; }
    const [ask, right, wrong] = steps[k];
    $('bld').innerHTML = line + `<p class="inst">Step ${k + 1} of 3. ${esc(ask)}</p><div class="opts">${shuffle([right, ...wrong]).map(o => `<button class="opt">${esc(o)}</button>`).join('')}</div><p class="muted" id="bm" style="margin-top:10px"></p>`;
    $('bld').querySelectorAll('.opt').forEach(b => b.onclick = () => {
      if (b.textContent === right) { got.push(right); step(); return; }
      b.classList.add('wrong'); b.disabled = true;
      $('bm').textContent = ['That one is the doer. Look for the one the action happened to.', 'Count again: one takes “was”, many take “were”.', 'After was or were, use the third form, as in eat, ate, eaten.'][k];
    });
  };
  step();
}

/* ---------- start ---------- */
try { speechSynthesis.getVoices(); } catch (e) {}
go('quest');
});

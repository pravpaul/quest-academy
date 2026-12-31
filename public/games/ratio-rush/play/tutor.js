/* ---------- Bob the helper: the child talks, types or taps, and Bob answers with one small hint, out loud ----------
   ASK is set only when a parent has switched Bob's AI on (Settings on the parent page). It goes to
   netlify/functions/bob.mjs, which holds Bob's instructions. Without it Bob uses the written hints. */
function makeTutor({ASK, DICT, speak, hush, SPK}) {
let tutorOff = '';
const BOT = '<svg class="bot" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4v7" stroke="#2a1a2e" stroke-width="3"/><circle cx="24" cy="4" r="3" fill="#ffd23f" stroke="#2a1a2e" stroke-width="2"/><rect x="6" y="11" width="36" height="30" rx="9" fill="#4cc3ff" stroke="#2a1a2e" stroke-width="3"/><rect x="12" y="18" width="24" height="12" rx="6" fill="#fff" stroke="#2a1a2e" stroke-width="2"/><circle cx="19" cy="24" r="3" fill="#2a1a2e"/><circle cx="29" cy="24" r="3" fill="#2a1a2e"/><path d="M19 35h10" stroke="#2a1a2e" stroke-width="3" stroke-linecap="round"/></svg>';
const MIC = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" style="vertical-align:-6px"><rect x="8" y="2" width="8" height="13" rx="4" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';
const TELL_AFTER = 3; // on the reading check, after this many calls for help Bob says which choice to tap (99 = never)
const MAX_ASKS = 14; // per question; after that a person is the better helper

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const inWords = n => n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? '[ -]' + ONES[n % 10] : '') : null;
/* Second lock on the answer: checks a reply before she sees or hears it.
   secrets = answers she has not reached yet, known = text already on her screen. */
function givesAway(reply, secrets, known) {
  const t = ' ' + reply.toLowerCase().replace(/[’]/g, "'").replace(/(\d),(?=\d{3})/g, '$1') + ' ', k = known.toLowerCase().replace(/[’]/g, "'");
  return secrets.some(a => {
    if (Array.isArray(a)) { const w = n => `(?:${n}${inWords(n) ? '|' + inWords(n) : ''})`; return new RegExp(`\\b${w(a[0])}\\s*(?::|to|is to)\\s*${w(a[1])}\\b`).test(t); }
    if (typeof a === 'number') {
      const n = `(?:${a}${inWords(a) ? '|' + inWords(a) : ''})`;
      const onScreen = new RegExp(`(?<![\\d.])${a}(?![\\d])`).test(k);
      if (onScreen) return new RegExp(`(?:=|equals|answer is|answer's|makes|gives|you get|gets?|that's|that is)\\s*₹?${n}\\b(?!\\s*[×÷+:])`).test(t);
      if (a === 1) return /(?:=|equals|answer is|you get|gives)\s*(?:1|one)\b/.test(t); // "one part", "one more" are fine
      return new RegExp(`(?<![\\d.])\\b${n}\\b`).test(t);
    }
    const sum = String(a).match(/^(\d+) ([÷×]) (\d+)$/);
    if (sum) return new RegExp(`\\b${sum[1]}\\s*${sum[2] === '÷' ? '(?:÷|/|divided? by)' : '(?:×|x|times|multipl(?:y|ied) by)'}\\s*${sum[3]}\\b`).test(t);
    const s = String(a).toLowerCase().replace(/[’]/g, "'");
    if (s === 'yes' || s === 'no') return new RegExp(`answer is ${s}|^\\s*${s}\\b[,.! ]|they are (?:not )?(?:equal|the same)|(?:is|are) not equal`).test(t);
    return t.includes(s);
  });
}

/* True when a reply says nearly the same as an earlier one. */
const bag = t => new Set(t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 2 && !/^(the|and|you|that|this|now|can|let|lets|what|with|one)$/.test(w)));
const repeats = (reply, before) => { const a = bag(reply); return before.some(t => { const b = bag(t), both = [...a].filter(w => b.has(w)).length; return both / Math.max(1, Math.min(a.size, b.size)) > .6; }); };
/* ctx() returns what is on her screen right now: {screen, secrets, fallback} */
const isStuck = t => /don.?t (know|understand|get)|do not (know|understand|get)|what do i do|what (now|next)|help|confus|stuck|no idea|not sure|tell me|wrong|why/i.test(t);
function tutor(host, ctx, log, opener) {
  const turns = [], stage = {}; let gen = 0, asks = 0, open = false, busy = false, listening = false, ctl = null, offs = [], heard = '', live = '', quiet = 0, dead = false, last = '';
  host.innerHTML = `<button class="btn stuck" id="tOpen">${BOT} I’m stuck. Help me, Bob!</button><div class="tut" id="tut" hidden>
    <div class="row" style="justify-content:space-between"><b style="font-size:22px">${BOT} Bob the helper</b><button class="btn white sm" id="tClose">Close</button></div>
    <div class="chat" id="tChat" aria-live="polite"></div>
    <div class="row" id="tQuick"></div>
    <div class="row"><button class="btn green" id="tMic" hidden></button><button class="btn pink sm" id="tAgain" hidden>${SPK} Say it again</button></div>
    <form class="row" id="tForm"><input id="tText" autocomplete="off" maxlength="300" placeholder="Or type your question" aria-label="Your question"><button class="btn blue sm">Ask</button></form><p class="muted" id="tNote"></p></div>`;
  const el = id => host.querySelector('#' + id);
  const say = (who, text) => { const p = document.createElement('p'); p.className = 'say ' + who; p.textContent = text; el('tChat').appendChild(p); while (el('tChat').children.length > 4) el('tChat').firstChild.remove(); p.scrollIntoView({block: 'nearest'}); return p; };
  const talk = text => { last = text; el('tAgain').hidden = false; speak(text); };
  const FIRST_CHIPS = ['I don’t understand the question', 'What do I do first?', 'I got it wrong. Why?'];
  const chips = list => { const own = !!(list && list.length); el('tQuick').innerHTML = ''; [...(own ? list : FIRST_CHIPS.slice(0, 2)), own ? 'I don’t know' : FIRST_CHIPS[2]].forEach(t => { const b = document.createElement('button'); b.className = own ? 'btn blue sm' : 'word'; b.dataset.q = t; b.textContent = t; b.onclick = () => { hush(); ask(t); }; el('tQuick').appendChild(b); }); };
  const bobSays = (text, list) => { say('bot', text); turns.push({role: 'assistant', content: text}); chips(list); talk(text); };
  const paint = () => {
    el('tMic').hidden = !DICT || !ASK; el('tForm').hidden = !ASK; el('tMic').disabled = busy;
    el('tMic').innerHTML = listening ? '<span class="dot"></span> Listening. Tap when done' : MIC + ' Tap and talk';
    el('tMic').className = 'btn ' + (listening ? 'red' : 'green');
    host.querySelectorAll('[data-q],#tForm button').forEach(b => { b.disabled = busy || listening; });
    el('tNote').textContent = tutorOff || (DICT || !ASK ? '' : 'To talk on an iPad: tap the box, then tap the microphone on the keyboard.');
  };
  const endListen = async send => {
    if (!listening) return; listening = false; clearTimeout(quiet);
    try { await DICT.stop(); } catch (e) {}
    offs.forEach(f => typeof f === 'function' && f()); offs = [];
    const t = (heard + ' ' + live).replace(/\s+/g, ' ').trim(); if (dead) return;
    el('tText').value = ''; paint();
    if (send && t) ask(t, true); else if (send) el('tNote').textContent = 'I didn’t hear anything. Tap and try again, a little louder.';
  };
  const listen = () => { // start() must run straight from her tap
    hush(); heard = live = ''; listening = true;
    const wait = () => { clearTimeout(quiet); quiet = setTimeout(() => endListen(true), 3000); el('tText').value = (heard + ' ' + live).trim(); }; // 3 quiet seconds after talking sends it
    offs = [DICT.onPartial(({text}) => { live = text || ''; if (live) wait(); }), DICT.onFinal(({text}) => { heard += text || ''; live = ''; wait(); }),
      DICT.onState(({state}) => { if (state === 'idle' && listening) endListen(true); })];
    DICT.start().catch(e => { listening = false; clearTimeout(quiet); offs.forEach(f => typeof f === 'function' && f()); offs = []; if (e && ['not_granted', 'unavailable'].includes(e.code)) DICT = null; if (!dead) { paint(); if (!DICT) el('tNote').textContent = 'The microphone isn’t allowed here. You can type, or tap a button above.'; } });
    paint();
  };
  async function ask(text, spokenByHer) {
    if (busy || dead) return;
    say('her', text);
    if (asks++ >= MAX_ASKS) { const m = 'You have worked hard on this one! Let’s ask a grown-up to look at it with us.'; say('bot', m); talk(m); return; }
    const c = ctx(), g = gen, st = stage[c.phase + gen] = stage[c.phase + gen] || {n: 0, stuck: 0}, nth = ++st.n, stuck = isStuck(text) ? ++st.stuck : st.stuck, before = turns.filter(t => t.role === 'assistant').map(t => t.content), t0 = Date.now();
    const plain = () => c.phase === 'work' && /^\D*\d+\D*$/.test(text) && !before.some(b => b.includes('tap Check')) ? 'Good thinking. Type it in and tap Check, and we will find out!' : c.fallbacks.find(f => !before.some(b => b.includes(f))) || 'This one is tricky! Let’s ask a grown-up to look at it with us.';
    turns.push({role: 'user', content: text}); let reply = '', by = 'claude', picks = [];
    if ((stuck >= TELL_AFTER || nth >= 6) && c.tell) { reply = c.tell(); by = 'told her'; } // never keep her stuck on the reading check
    else if (!ASK) { reply = plain(); by = 'hint'; }
    const wait = say('bot', reply || 'Hmm, let me think…');
    if (!reply) {
      busy = true; paint(); ctl = new AbortController();
      const bad = r => givesAway(r, c.secrets, c.screenText) ? 'gave away an answer. Write a hint that names none of the secret answers' : repeats(r, before) ? 'said the same thing as before. Say something new that tells her the next thing to do' : '';
      const get = async extra => { const [t, list] = (await ASK({screen: c.screen, stuck, retry: extra, turns: turns.slice(-11)}, ctl.signal)).text.trim().split(/\s*CHOICES:\s*/i); picks = (list || '').split('|').map(x => x.trim().replace(/[.*]+$/, '')).filter(x => x && x.length < 32 && !givesAway(x, c.secrets, '')).slice(0, 3); if (picks.length < 2) picks = []; return t.replace(/^Bob:\s*/i, '').trim(); };
      try {
        reply = await get(''); let why = reply ? bad(reply) : 'was empty';
        if (why) { by = 'claude, second try'; reply = await get(why); if (!reply || bad(reply)) { reply = plain(); by = 'hint'; picks = []; } }
      } catch (e) {
        if (dead || g !== gen || (e && e.code === 'cancelled')) return; picks = [];
        const code = e && e.code; reply = plain(); by = 'hint (' + (code || 'error') + ')';
        if (['not_granted', 'off', 'daily_limit'].includes(code)) { tutorOff = code === 'daily_limit' ? 'Bob has talked a lot today, so he is using the written hints now.' : 'Bob is using the written hints.'; ASK = null; }
        else if (code === 'rate_limited') el('tNote').textContent = 'Bob needs a short rest. Here is a written hint for now.';
      }
    }
    if (dead || g !== gen) return;
    busy = false; const note = el('tNote').textContent;
    reply = reply.replace(/[*_#`]/g, '').slice(0, 400); if (stuck === 2 && c.blocks && isStuck(text) && !st.blocks) { st.blocks = 1; c.blocks(); if (!/blocks/.test(reply)) reply += ' I put something on the screen above to help you.'; } turns.push({role: 'assistant', content: reply});
    wait.textContent = reply; chips(picks); paint(); if (note.startsWith('Bob needs')) el('tNote').textContent = note;
    log({q: text, a: reply, voice: !!spokenByHer, by, s: Math.round((Date.now() - t0) / 1000)}); talk(reply);
    if (tutorOff) el('tNote').textContent = tutorOff;
  }
  el('tOpen').onclick = () => { open = true; el('tOpen').hidden = true; el('tut').hidden = false; paint(); if (!turns.length) { const o = opener(); bobSays(o.say, o.chips); paint(); } el('tut').scrollIntoView({block: 'nearest'}); };
  el('tClose').onclick = () => { endListen(false); hush(); open = false; el('tut').hidden = true; el('tOpen').hidden = false; };
  el('tMic').onclick = () => listening ? endListen(true) : listen();
  el('tAgain').onclick = () => speak(last);
  el('tForm').onsubmit = e => { e.preventDefault(); const t = el('tText').value.trim(); if (!t || busy) return; el('tText').value = ''; hush(); ask(t); };
  chips();
  /* she has moved on: drop any reply still on its way, and carry on from the new place */
  return {refresh: () => open && paint(), moved(text, list) {
    gen++; if (ctl) ctl.abort(); if (busy) { busy = false; const w = el('tChat').lastElementChild; if (w) w.remove(); }
    if (listening) endListen(false);
    if (!open) { turns.length = 0; el('tChat').innerHTML = ''; return; }
    bobSays(text, list); paint();
  }, stop() { dead = true; endListen(false); if (ctl) ctl.abort(); host.innerHTML = ''; }};
}
return tutor;
}

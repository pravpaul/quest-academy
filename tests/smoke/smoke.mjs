// Plays both games end to end against the stand-in server. Run: npm install, then node tests/smoke/smoke.mjs [screenshot folder]
import assert from 'node:assert'; import fs from 'node:fs'; import { createRequire } from 'node:module';
import { server, db, ids, claude, BASE, PORT } from './mock.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2], EN = JSON.parse(fs.readFileSync(new URL('../../public/content/english-v2.json', import.meta.url))), MA = JSON.parse(fs.readFileSync(new URL('../../public/content/maths-v2.json', import.meta.url)));
await new Promise(r => server.listen(PORT, r));
const browser = await chromium.launch(), errors = [], sleep = ms => new Promise(r => setTimeout(r, ms));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const open = async (name, view = { width: 820, height: 1180 }) => { const c = await browser.newContext({ viewport: view, hasTouch: true, reducedMotion: 'reduce' }); await c.route(/fonts\.(googleapis|gstatic)/, r => r.abort()); const p = await c.newPage(); p.setDefaultTimeout(10000); p.on('pageerror', e => errors.push(name + ': ' + e.message)); p.on('response', r => { if (r.status() >= 400 && !/favicon|child_settings|progress|daily_time/.test(r.url())) errors.push(name + ': ' + r.status() + ' ' + r.url()); }); return p; };
const shot = (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true });
const wide = async (p, n) => { const [w, v] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert(w <= v + 1, `${n} is wider than the screen: ${w} > ${v}`); };
const row = g => db.progress.find(r => r.child_id === ids.kid && r.game === g), lab = g => row(g).data.lab;
const set = (g, s) => { const r = db.child_settings.find(x => x.game === g); r ? Object.assign(r.settings, s) : db.child_settings.push({ child_id: ids.kid, game: g, settings: s }); };
const step = m => console.log('ok  ' + m);
try {
  // existing progress from the first version of the site must survive
  const old = { v: 2, updated: Date.now() - 864e5, start: iso(new Date(Date.now() - 12 * 864e5)), xp: 340, coins: 77, streak: 2, lastDone: iso(new Date(Date.now() - 864e5)), items: { s1: { b: 0, r: 0, w: 1, due: '2026-12-20' } }, days: { [iso(new Date(Date.now() - 864e5))]: { xp: 90, n: 10, ok: 8, t: { spelling: [2, 3] }, done: true } }, badges: ['first'], stats: { quests: 4, bestCombo: 3 }, chests: [] };
  for (const g of ['english', 'maths']) { db.progress.push({ child_id: ids.kid, game: g, data: structuredClone(old) }); set(g, { dailyMinutes: 15, target: 400, perDay: 10, level: '2' }); }
  db.progress.push({ child_id: ids.kid, game: 'shared', data: { v: 1, updated: 5, owned: ['hat-crown'], wear: { hat: 'hat-crown', skin: 'sk-2', hair: 'hs-long', hairc: 'hc-brown', face: 'face-smile', shirt: 'shirt-blue', bg: 'bg-island' }, pets: { cat: { lv: 2 } }, pet: 'cat', eggs: { common: 1, rare: 0, legendary: 0 } } });

  const k = await open('kid');
  await k.goto(BASE); await k.fill('input[name=u]', 'tester'); await k.fill('input[name=p]', 'test-only'); await k.click('#kidForm button[type=submit]');
  await k.waitForSelector('#challenges'); await wide(k, 'home'); await shot(k, 'home');
  assert(/Maths Quest/.test(await k.textContent('body')) && !/Ratio Rush/.test(await k.textContent('body'))); step('login and home page');

  /* ---------- English quest ---------- */
  await k.goto(BASE + '/games/word-quest/'); await k.waitForSelector('#start'); await shot(k, 'english-map'); await k.click('#start', { force: true }); await k.waitForURL('**/word-quest/play/');
  await k.click('#qgo');
  let missed = false, count = 0;
  while (!(await k.$('#again'))) {
    assert(count++ < 16, 'English quest never ended');
    const seen = await k.evaluate(id => JSON.parse(localStorage.getItem(`qa:${id}:english`)).lab.seen, ids.kid), q = EN.items.find(i => i.id === seen[seen.length - 1]);
    if (count <= 2) await shot(k, 'english-q' + count); await wide(k, 'English ' + q.id);
    if (await k.$('#dshow')) await k.click('#dshow');
    if (q.type === 'mcq') { if (!missed) { missed = true; await k.click(`.opt[data-k="${(q.a + 1) % q.o.length}"]`); } await k.click(`.opt[data-k="${q.a}"]`); }
    else if (q.type === 'spot') await k.click(`.part[data-k="${q.a}"]`);
    else if (q.type === 'jumble') { for (const w of q.w) await k.evaluate(w => [...document.querySelectorAll('#jb .w')].find(b => b.textContent === w).click(), w); await k.click('#chk'); }
    else if (q.type === 'spell') { await k.fill('#sp', q.w); await k.click('#chk'); }
    else { await k.fill('#rw', q.a[0]); await k.click('#chk'); }
    await k.click('#nx');
  }
  await shot(k, 'english-end'); await sleep(2200);
  let d = row('english').data, t = d.days[iso(new Date())];
  assert.equal(new Set(d.lab.seen).size, d.lab.seen.length, 'a question was repeated'); assert(t.done && t.n >= 10); assert.equal(d.streak, 3); assert.equal(d.stats.quests, 5); assert(d.xp > 340 && d.coins > 77); assert(d.items.s1 && d.badges.includes('first')); assert.equal(d.lab.rounds.length, 1);
  assert.equal(row('shared').data.pets.cat.lv, 2); assert(d.lab.seen.every(id => EN.items.find(i => i.id === id).lvl <= 2)); step(`English quest: ${t.n} questions, +${t.xp} XP, old progress kept`);
  await k.click('a:has-text("Back to the map")'); await k.waitForSelector('a:has-text("More practice")'); assert(await k.$('#spinGo')); await shot(k, 'english-map-done'); step('map shows the day as done, with the prize wheel');

  /* ---------- reading (grown-up check) and fix the passage ---------- */
  await k.goto(BASE + '/games/word-quest/play/'); await k.click('[data-t=read]'); await k.click('[data-a=read]'); if (await k.$('#mode')) await k.click('#mode'); await k.click('#go'); await k.click('#ps .wd >> nth=3'); await k.click('#done'); await shot(k, 'english-reading'); await wide(k, 'reading');
  await k.click('[data-t=read]'); const rid = await k.getAttribute('[data-a=q]', 'data-id'), R = EN.read.find(r => r.id === rid); await k.click('[data-a=q]');
  for (const q of R.qs) { await k.waitForSelector('.opt'); await k.locator('.opt', { hasText: q.o[q.a] }).first().click(); await sleep(60); const n = await k.$('#nx') || await k.$('#main .fb .btn'); if (n) await n.click(); await sleep(60); }
  await k.waitForSelector('#more'); await shot(k, 'english-reading-end'); assert((await k.evaluate(id => JSON.parse(localStorage.getItem(`qa:${id}:english`)).lab.seen, ids.kid)).includes(rid)); step('reading passage and its questions');
  await k.click('[data-t=fix]'); await k.click('#main .pick >> nth=0'); await sleep(200); await shot(k, 'english-fix'); await wide(k, 'fix'); await k.click('[data-t=learn]'); await sleep(200); await shot(k, 'english-lesson'); step('fix the passage and lesson open');

  /* ---------- Maths quest, Bob with written hints only ---------- */
  await k.goto(BASE + '/games/ratio-rush/'); await k.waitForSelector('#start'); await shot(k, 'maths-map'); await k.click('#start', { force: true }); await k.waitForURL('**/ratio-rush/play/'); await k.click('#qgo'); await k.waitForSelector('#tOpen');
  await k.click('#tOpen'); assert(await k.isHidden('#tForm')); assert(await k.isHidden('#tMic')); await k.click('#tQuick button >> nth=0'); await sleep(150); assert((await k.$$('#tChat .bot')).length >= 2); assert.equal(claude.calls.length, 0); await shot(k, 'maths-bob-hints'); step('Bob without AI: written hints, nothing sent');
  // now with AI
  set('maths', { bobAI: true }); await k.goto(BASE + '/games/ratio-rush/play/'); await k.click('#qgo'); await k.click('#tOpen'); assert(await k.isVisible('#tForm'));
  await k.fill('#tText', 'I do not know what to do'); await k.click('#tForm button'); await k.waitForFunction(() => /Will 1 box/.test(document.querySelector('#tChat').textContent)); await shot(k, 'maths-bob-ai');
  assert.equal(claude.calls.length, 1); assert(!/tester|Tester|0000-4000/.test(JSON.stringify(claude.calls[0]))); assert.equal(claude.calls[0].output_config.effort, 'low'); assert.equal(db.events.filter(e => e.kind === 'bob').length, 1); step('Bob with AI: replies, no name sent, counted');
  claude.say = () => 'x'; const solve = async () => {
    for (let n = 0; n < 60; n++) {
      if (await k.$('[data-h=no]')) { await k.click('[data-h=no]'); return; }
      if (await k.$('#more')) { await k.click('#more'); continue; }
      const seen = await k.evaluate(() => 1), txt = await k.evaluate(() => document.querySelector('#qt').textContent);
      if (await k.$('#rd .ro')) { for (const b of await k.$$('.ro:not([disabled])')) { await b.click(); await sleep(20); if (!(await k.$('#rd .ro'))) break; } continue; }
      if (await k.$('#show')) { await k.click('#show'); await sleep(20); continue; }
      const o = await k.$('#work .opt:not([disabled])'); if (o) { await o.click(); await sleep(20); continue; }
      if (await k.$('.pad')) { for (const b of await k.$$('.box')) { await b.click(); await k.click('[data-p="9"]'); await k.click('[data-p="7"]'); } await k.click('[data-p="ok"]'); await sleep(20); }
    } throw new Error('stuck on a maths question');
  };
  await shot(k, 'maths-q1'); let m = 0; while (!(await k.$('#again'))) { assert(m++ < 16); await wide(k, 'maths'); await solve(); await sleep(30); if (m === 7) await shot(k, 'maths-q7'); }
  await shot(k, 'maths-end'); await sleep(2200); d = row('maths').data; t = d.days[iso(new Date())];
  assert(t.done && t.n >= 10); assert(d.coins >= 77); assert.equal(d.streak, 3); assert(d.lab.rounds[0].chats.length === 1); assert(Object.keys(d.lab.seen2).length >= 12); step(`Maths quest: ${t.n} questions, round notes and Bob's chat saved`);

  /* ---------- Bob's locks ---------- */
  const token = await k.evaluate(() => JSON.parse(localStorage.getItem('qa-auth')).access_token), ask = (tok, b = { screen: 's', stuck: 1, turns: [{ role: 'user', content: 'help' }] }) => fetch(BASE + '/api/bob', { method: 'POST', headers: tok ? { authorization: 'Bearer ' + tok } : {}, body: JSON.stringify(b) }).then(r => r.status);
  assert.equal(await ask(null), 401); assert.equal(await ask(token, { screen: 's' }), 400); for (let i = 0; i < 40; i++) db.events.push({ child_id: ids.kid, kind: 'bob', at: new Date().toISOString() }); assert.equal(await ask(token), 429); set('maths', { bobAI: false }); assert.equal(await ask(token), 403); step('Bob refuses: no login, bad request, over the daily limit, switched off');

  /* ---------- time limit ---------- */
  db.daily_time.length = 0; db.daily_time.push({ child_id: ids.kid, game: 'english', day: iso(new Date()), seconds: 901 });
  await k.goto(BASE + '/games/word-quest/play/'); await k.waitForSelector('text=Great work today!'); await shot(k, 'time-up'); await k.goto(BASE + '/privacy.html'); await sleep(200); db.daily_time.length = 0; await k.evaluate(id => localStorage.removeItem(`qa:${id}:time:english`), ids.kid); step('daily time limit');

  /* ---------- challenges ---------- */
  for (const g of ['english', 'maths']) {
    db.challenges.length = 0; await k.goto(BASE + '/'); await k.waitForSelector(`[data-newch=${g}]`, { state: 'attached' }); await k.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); const before = new Set(g === 'english' ? lab(g).seen : Object.keys(lab(g).seen2));
    await k.click(`[data-newch=${g}]`); await k.waitForSelector('#chal'); const its = db.challenges[0].items; assert.equal(its.length, 8); assert(its.every(i => i.startsWith('v2-') && !before.has(i.slice(3))), g + ' challenge used a seen question: ' + its);
    await k.click('#chal', { force: true }); for (let i = 0; i < 60 && !db.submitted; i++) { await sleep(60); if (await k.$('#next')) { await k.click('#next'); continue; } const q = await k.$('.opt:not([disabled]), .part:not([disabled])'); if (q) { await q.click(); continue; } if (await k.$('#wb .w')) { while (await k.$('#wb .w')) await k.click('#wb .w >> nth=0'); await k.click('#check'); } else if (await k.$('#sp')) { await k.fill('#sp', 'word'); await k.click('#check'); } else if (await k.$('.pad button[data-k="1"]')) { await k.click('.pad button[data-k="1"]'); await k.click('#check'); } if (!(await k.$('#next')) && await k.$('#reveal')) await k.click('#reveal'); }
    assert(db.submitted && db.submitted.p_total === 8, g + ' challenge not finished'); db.submitted = null; await sleep(1800); step(g + ' challenge from unseen questions');
  }

  /* ---------- parent page ---------- */
  const p = await open('parent', { width: 1180, height: 820 }); await p.goto(BASE + '/?parent=1'); await p.fill('input[name=e]', 'parent@example.test'); await p.fill('input[name=p]', 'test-only'); await p.click('button[type=submit]'); await p.waitForURL('**/parent.html'); await p.waitForSelector('text=Latest rounds'); await shot(p, 'parent-summary');
  assert(/What was said with Bob/.test(await p.textContent('body'))); await p.click('[data-tab=settings]'); await shot(p, 'parent-settings'); assert.equal(await p.locator('[data-settings=maths] select[name=level]').inputValue(), '2'); await p.check('input[name=bobAI]'); await p.selectOption('[data-settings=maths] select[name=level]', '1'); await p.click('[data-settings=maths] button[type=submit]'); await sleep(300);
  const ms = db.child_settings.find(x => x.game === 'maths').settings; assert(ms.bobAI === true && ms.level === '1'); step('parent page: rounds, chats, settings');
  assert.deepEqual(errors, []); console.log('ALL PASSED');
} catch (e) { console.error(e); console.error('page errors:', errors); process.exitCode = 1; for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: '/tmp/fail.png' }).catch(() => {}); }
await browser.close(); server.closeAllConnections(); server.close();

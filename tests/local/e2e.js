const { chromium } = require('playwright-core');
const B = 'http://localhost:8000';
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function page(browser, name) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const p = await ctx.newPage();
  p.on('console', m => { if (m.type() === 'error') errors.push(`[${name}] ${m.text()}`); });
  p.on('pageerror', e => errors.push(`[${name}] PAGEERROR ${e.message}`));
  p.on('dialog', d => { errors.push(`[${name}] DIALOG ${d.message()}`); d.dismiss(); });
  return p;
}
const shot = (p, n) => p.screenshot({ path: `/tmp/shots/${n}.png`, fullPage: true });
async function parentSignup(p, name, email) {
  await p.goto(B + '/?invite=ALEYNA-FRIENDS');
  await p.fill('input[name=n]', name); await p.fill('input[name=e]', email); await p.fill('input[name=p]', 'parentpass1');
  await p.check('input[name=c]'); await p.click('button[type=submit]');
  await p.waitForURL('**/parent.html'); await p.waitForSelector('#addKid');
}
async function addKid(p, nick, user, pw) {
  await p.fill('#addKid input[name=n]', nick); await p.fill('#addKid input[name=u]', user); await p.fill('#addKid input[name=p]', pw);
  await p.click('#addKid button[type=submit]');
  await p.waitForSelector('[data-tab=summary]', { timeout: 15000 });
}
async function kidLogin(p, user, pw) {
  await p.goto(B + '/'); await p.waitForSelector('#kidForm');
  await p.fill('input[name=u]', user); await p.fill('input[name=p]', pw); await p.click('button[type=submit]');
  await p.waitForSelector('#challenges', { timeout: 15000 });
}
// Ratio Rush keeps a question open after a wrong try until she asks for the answer.
async function askAnswer(p) { await sleep(100); if (!(await p.$('#next')) && await p.$('#reveal')) await p.click('#reveal'); }
async function playRound(p, max = 40) {
  for (let i = 0; i < max; i++) {
    await sleep(150);
    if (await p.$('#next')) { await p.click('#next'); continue; }
    if (!(await p.$('#qa'))) return i;
    if (await p.$('.opt:not([disabled])')) { await p.click('.opt >> nth=1'); await askAnswer(p); continue; }
    if (await p.$('.part:not([disabled])')) { await p.click('.part >> nth=0'); continue; }
    if (await p.$('#wb .w')) { while (await p.$('#wb .w')) await p.click('#wb .w >> nth=0'); await p.click('#check'); continue; }
    if (await p.$('#sp')) { await p.fill('#sp', 'word'); await p.click('#check'); continue; }
    if (await p.$('.pad button[data-k="1"]:not([disabled])')) { await p.click('.pad button[data-k="1"]'); await p.click('#check'); await sleep(100); if (!(await p.$('#next'))) { await p.click('.pad button[data-k="clr"]'); await p.click('.pad button[data-k="7"]'); await p.click('#check'); await askAnswer(p); } continue; }
  }
  return max;
}
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  try {
    // Parent A signs up and adds Aleyna
    const pa = await page(browser, 'parentA');
    await parentSignup(pa, 'Praveen', 'praveen@example.com'); await shot(pa, '01-parent-empty');
    await addKid(pa, 'Aley', 'aleyna', 'pass123'); await shot(pa, '02-parent-kid-added');
    // Kid A logs in, plays Word Quest
    const ka = await page(browser, 'kidA');
    await kidLogin(ka, 'aleyna', 'pass123'); await shot(ka, '03-kid-home');
    await ka.click('a.game.english'); await ka.waitForSelector('#start', { timeout: 15000 }); await shot(ka, '04-wordquest-home');
    await ka.click('#start',{force:true}); await ka.waitForSelector('#qa .card'); await shot(ka, '05-wordquest-question');
    const n = await playRound(ka); console.log('english steps', n);
    await shot(ka, '06-wordquest-end');
    await sleep(2500); // let saves flush
    // Buy nothing; play maths
    await ka.goto(B + '/games/ratio-rush/'); await ka.waitForSelector('#start', { timeout: 15000 });
    await ka.click('#start',{force:true}); await ka.waitForSelector('#qa .card'); await shot(ka, '07-ratiorush-question');
    console.log('maths steps', await playRound(ka)); await shot(ka, '08-ratiorush-end');
    await sleep(2500);
    // Parent B + Bobby, friends
    const pb = await page(browser, 'parentB');
    await parentSignup(pb, 'Sam', 'sam@example.com'); await addKid(pb, 'Bobby', 'bobkid', 'pass456');
    const kb = await page(browser, 'kidB');
    await kidLogin(kb, 'bobkid', 'pass456');
    await ka.goto(B + '/'); await ka.waitForSelector('.code');
    const code = (await ka.textContent('.code')).trim(); console.log('Aley code', code);
    await kb.fill('#addFriend input', code); await kb.click('#addFriend button'); await sleep(1500); await shot(kb, '09-kid-friend-request');
    // both parents approve
    for (const p of [pa, pb]) { await p.reload(); await p.waitForSelector('[data-tab=friends]'); await p.click('[data-tab=friends]'); await p.waitForSelector('[data-approve]'); await p.click('[data-approve]'); await sleep(1200); }
    await pa.click('#lbToggle'); await sleep(800); await shot(pa, '10-parent-friends');
    // Bobby challenges Aley in maths
    await kb.reload(); await kb.waitForSelector('#chFriend', { state: 'attached' });
    await kb.click('#challenges summary'); await kb.click('[data-newch=maths]');
    await kb.waitForSelector('#chal', { timeout: 15000 }); await shot(kb, '11-challenge-home');
    await kb.click('#chal',{force:true}); console.log('chal steps', await playRound(kb)); await shot(kb, '12-challenge-done');
    await sleep(1500);
    await ka.reload(); await ka.waitForSelector('#challenges'); await shot(ka, '13-kidA-home-challenge');
    const playLink = await ka.$('#challenges a.btn'); console.log('Aley has challenge link', !!playLink);
    if (playLink) { await playLink.click(); await ka.waitForSelector('#chal'); await ka.click('#chal',{force:true}); await playRound(ka); await sleep(1500); await shot(ka, '14-challenge-result'); }
    // Parent summary
    await pa.reload(); await pa.waitForSelector('[data-tab=summary]'); await sleep(500); await shot(pa, '15-parent-summary');
    await pa.click('[data-tab=settings]'); await shot(pa, '16-parent-settings');
    await pa.selectOption('form[data-settings=english] select[name=dailyMinutes]', '5'); await pa.click('form[data-settings=english] button[type=submit]'); await sleep(800);
    // feedback
    await pa.fill('#fbForm textarea', 'Please add a spelling bee mode'); await pa.click('#fbForm button'); await sleep(800);
    // time limit: pretend Aley used 16+ minutes of English today
    require('child_process').execSync(`su postgres -c "psql -q -d sb -c \\"insert into public.daily_time select id,'english',current_date,1000 from public.profiles where username='aleyna' on conflict (child_id,game,day) do update set seconds=1000\\""`);
    const kt = await page(browser, 'kidA-ipad');
    await kt.setViewportSize({ width: 768, height: 1024 });
    await kidLogin(kt, 'aleyna', 'pass123'); await shot(kt, '17-kid-home-ipad');
    await kt.goto(B + '/games/word-quest/'); await kt.waitForSelector('.big'); await shot(kt, '18-time-up');
    console.log('time-up text:', await kt.textContent('.big'));
    const xp = require('child_process').execSync(`su postgres -c "psql -tA -d sb -c \\"select game||'='||xp from public.weekly_xp w join public.profiles p on p.id=w.child_id where p.username='aleyna' order by 1\\""`).toString();
    console.log('weekly xp:', xp.trim().replace(/\n/g, ' '));
    console.log('done');
  } catch (e) { console.log('FAILED', e.message); }
  console.log('ERRORS:\n' + errors.join('\n'));
  await browser.close();
})();

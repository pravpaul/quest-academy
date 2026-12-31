/* Maths Quest practice: 'division then ratio' quests, lessons, and Bob the helper (tutor.js).
   P (js/play.js) holds the login, settings, saving and rewards. */
PLAY.start('maths', P => {
const C = P.content;
const $ = id => document.getElementById(id);
const main = $('main');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const store = P.store;
const local = { get() { try { return localStorage.getItem('qa:voice') || ''; } catch (e) { return ''; } }, set(v) { try { localStorage.setItem('qa:voice', v); } catch (e) {} } }; // voices differ on every device
const PRAISE = ['Brilliant!', 'Nailed it!', 'Awesome!', 'Super!', 'Great job!', 'Epic!'];
const byId = Object.fromEntries(C.items.map(i => [i.id, i]));
const LV = C.levels;
const L = P.level;
let tab = 'quest';

/* ---------- speech out ---------- */
const spoken = t => t.replace(/\bIyer/g, 'Eye-yer').replace(/\bMrs\b\.?/g, 'Missus').replace(/₹\s?([\d.]+)/g, '$1 rupees').replace(/(\d)\s*:\s*(?=[\d_])/g, '$1 to ').replace(/___\s*:\s*/g, '___ to ').replace(/_{2,}/g, ' what number ').replace(/½/g, 'one half').replace(/⅓/g, 'one third').replace(/½ : ⅓/g, 'one half to one third').replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/−/g, ' minus ').replace(/=/g, ' equals ').replace(/\bcm\b/g, 'centimetres').replace(/\bkm\b/g, 'kilometres').replace(/\bkg\b/g, 'kilograms').replace(/(\d) g\b/g, '$1 grams').replace(/(\d) m\b/g, '$1 metres');
/* Indian English first. A device voice is used only if it is Indian; a British one is never chosen. */
const devVoices = () => { try { return speechSynthesis.getVoices(); } catch (e) { return []; } };
const natural = v => /natural|neural|online/i.test(v.name) ? 3 : /premium|enhanced|siri/i.test(v.name + v.voiceURI) ? 2 : 1;
const indian = () => devVoices().filter(v => /^en[-_]IN/i.test(v.lang)).sort((a, b) => natural(b) - natural(a));
let voicePick = local.get();
function speak(text) {
  text = spoken(text); try { speechSynthesis.cancel(); } catch (e) {}
  const all = devVoices(), v = (voicePick && all.find(x => x.voiceURI === voicePick)) || indian()[0] || all.find(x => /^en[-_]US/i.test(x.lang));
  try { const u = new SpeechSynthesisUtterance(text); u.rate = .9; u.lang = v ? v.lang : 'en-IN'; if (v) u.voice = v; speechSynthesis.speak(u); } catch (e) {}
}
function drawVoices() {
  const sel = $('voice'), ind = indian(), best = ind[0];
  sel.innerHTML = `<option value="">Best for this device${best ? ': ' + esc(best.name) : ''}</option>` + ind.map(v => `<option value="${esc(v.voiceURI)}">Indian: ${esc(v.name)}</option>`).join('');
  sel.value = voicePick; if (sel.selectedIndex < 0) sel.value = '';
  $('voiceInfo').textContent = best && natural(best) > 1 ? 'This device has a natural Indian English voice.' : (best ? 'This device has only a basic Indian English voice, so it may sound robotic.' : 'This device has no Indian English voice yet.') + ' On an iPad, a grown-up can try adding one in Settings, Accessibility, under the spoken voices for English (India).';
}
$('voice').onchange = () => { voicePick = $('voice').value; local.set(voicePick); $('hear').click(); };
$('hear').onclick = () => speak('Hello, I am Bob! Mrs Iyer makes 21 laddoos in 3 hours. How many is that in just one hour?');
try { speechSynthesis.addEventListener('voiceschanged', drawVoices); } catch (e) {}
const hush = () => { try { speechSynthesis.cancel(); } catch (e) {} };
const SPK = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style="vertical-align:-4px"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';

/* ---------- pictures ---------- */
const block = c => `<svg viewBox="0 0 46 46" aria-hidden="true"><rect x="3" y="7" width="40" height="36" rx="7" fill="${c}" stroke="#2a1a2e" stroke-width="3"/><rect x="10" y="2" width="10" height="7" rx="2" fill="${c}" stroke="#2a1a2e" stroke-width="3"/><rect x="26" y="2" width="10" height="7" rx="2" fill="${c}" stroke="#2a1a2e" stroke-width="3"/><path d="M9 14h20" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55"/></svg>`;
function picHtml(p) {
  if (!p) return '';
  if (p.balls) return `<div class="pic">${p.balls.map(([n, c, name]) => `<div class="grp" role="img" aria-label="${esc(name)} blocks">${block(c).repeat(n)}</div>`).join('')}</div>`;
  if (p.bars) { const m = Math.max(4, ...p.bars.map(b => b[1])); return `<div class="pic"><div class="bm">${p.bars.map(([n, k, v]) => `<div><span>${esc(n)}</span><span class="cells" style="--m:${m}">${`<b>${v ?? ''}</b>`.repeat(k)}</span></div>`).join('')}${p.total ? `<p>All together: ${esc(p.total)}</p>` : ''}</div></div>`; }
  return `<div class="pic"><table class="tb">${p.table.map(r => `<tr>${r.map((v, k) => k ? `<td${v === '?' ? ' class="q"' : ''}>${esc(v)}</td>` : `<th>${esc(v)}</th>`).join('')}</tr>`).join('')}</table></div>`;
}
const hat = () => gems >= 50 ? '<g stroke="#2a1a2e" stroke-width="2"><path d="M4 5a9 11 0 0 1 18 0z" fill="#8b5cf6"/><path d="M10 5a3 10 0 0 1 6 0z" fill="#ffd23f"/></g>' : gems >= 30 ? '<path d="M6 2V-7l3.500 4L13-9l3.500 6L20-7V2z" fill="#ffd23f" stroke="#2a1a2e" stroke-width="2" stroke-linejoin="round"/>' : gems >= 15 ? '<path d="M3 2h20L14-11z" fill="#6d4be0" stroke="#2a1a2e" stroke-width="2" stroke-linejoin="round"/><circle cx="13" cy="-3" r="1.600" fill="#ffd23f"/>' : gems >= 5 ? '<path d="M6 3a7 7 0 0 1 14 0h6v2H6z" fill="#ef4444" stroke="#2a1a2e" stroke-width="2" stroke-linejoin="round"/>' : '';
const GEM = '<svg class="gem" viewBox="0 0 24 22" aria-hidden="true"><path d="M6 2h12l5 7-11 12L1 9z" fill="#22b8cf" stroke="#2a1a2e" stroke-width="2" stroke-linejoin="round"/><path d="M6 2l6 7 6-7M1 9h22" fill="none" stroke="#2a1a2e" stroke-width="1.500"/></svg>';
const guy = () => '<span class="guy"><svg viewBox="-3 -12 32 44" aria-hidden="true"><g stroke="#2a1a2e" stroke-width="2"><rect x="7" y="1" width="12" height="10" rx="2" fill="#ffd9a8"/><rect x="6" y="11" width="14" height="11" fill="#ff6fb5"/><rect x="1" y="11" width="5" height="10" fill="#ffd9a8"/><rect x="20" y="11" width="5" height="10" fill="#ffd9a8"/><rect x="6" y="22" width="7" height="9" fill="#3b82f6"/><rect x="13" y="22" width="7" height="9" fill="#3b82f6"/></g><path d="M10.500 5v2M15.500 5v2" stroke="#2a1a2e" stroke-width="2"/>' + hat() + '</svg></span>';

/* ---------- notes on each round, for the parent page ---------- */
const FEEL = {easy: 'too easy', ok: 'just right', hard: 'sum too hard', words: 'words confusing'};
const wrongs = r => r.tries ? ` (tried ${r.wrong.join(', ')})` : '';
const label = r => r.id.startsWith('d-') ? 'Division ' + r.id.split('-').slice(2, 4).join(' ÷ ') : `${r.id} ${C.topics[r.topic] || C.old[r.id] || ''}`;
function lines(e) {
  const A = e.answers.filter(r => !r.extra), n = A.length, avg = n ? Math.round(A.reduce((a, r) => a + r.s, 0) / n) : 0, first = A.filter(r => r.how === 'right' && !r.tries).length;
  const rd = e.answers.filter(r => r.read), alone = e.answers.filter(r => r.help === 'no' && !r.tutor && !r.hints && r.how === 'right').length, helped = e.answers.filter(r => r.help === 'yes').length;
  const list = (t, f, w) => { const x = e.answers.filter(f); return x.length ? `${t}: ${x.map(r => label(r) + (w ? wrongs(r) : '')).join(', ')}.` : ''; };
  return {head: `${first}/${n} first try${n < e.main ? ` (stopped after ${n} of ${e.main})` : ''}, average ${avg}s${e.v ? `, ${alone} alone and ${helped} with a grown-up` : ''}, ${e.answers.filter(r => r.hints).length} used a hint`,
    detail: [rd.length ? `Reading check right first time: ${rd.filter(r => !r.read.tries).length} of ${rd.length}.` : '', list('Missed', r => r.tries || r.how === 'shown', 1), list('Asked for the answer', r => r.how === 'shown'), list('Asked Bob', r => r.tutor), list('Grown-up helped', r => r.help === 'yes'), list('Words confusing', r => r.feel === 'words'), list('Sum too hard', r => r.feel === 'hard'), list('Too easy', r => r.feel === 'easy')].filter(Boolean).join(' ')};
}
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1600); }

/* ---------- level + tabs ---------- */
function drawTop() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => go(b.dataset.t));
let onKey = null;
document.addEventListener('keydown', e => { if (onKey && !(e.target.closest && e.target.closest('input,textarea')) && !e.metaKey && !e.ctrlKey && !e.altKey) onKey(e); });
let tutor = null, TUT = null; const endTutor = () => { if (TUT) { TUT.stop(); TUT = null; } };
function go(t) { hush(); endTutor(); onKey = null; Q = null; tab = t; drawTop(); ({quest: questHome, learn: learnList})[t](); }

/* ---------- what she has already done: no question is ever given twice ---------- */
const seen = store.get('seen2', {});
const markSeen = id => { seen[id] = 1; store.set('seen2', seen); };
let gems = store.get('gems', 0);
const need = store.get('need', {}); // times tables that were slow or wrong, so they come up more often (with new numbers)
const solo = store.get('solo', {}); // sums she got right alone, per skill and level: after 3 the steps fold away
const FOLD = 3;

/* ---------- division questions, made from number facts ---------- */
const DIVS = {1: [[2, 3, 4, 5, 10], 2, 6], 2: [[2, 3, 4, 5, 10], 3, 10], 3: [[2, 3, 4, 5], 11, 24]};
const PLAN = {1: 'slplt', 2: 'lptpt', 3: 'bptbt'};
const NAMES = ['Dev', 'Ela', 'Rohan', 'Mina', 'Arun', 'Tia', 'Neil', 'Pooja', 'Sam', 'Lina'], THINGS = ['marbles', 'stickers', 'cherries', 'shells', 'cards', 'beads', 'grapes', 'coins'];
const TALES = [
  (n, d) => [`${n} buns go on ${d} trays. Every tray gets the same number. How many buns are on one tray?`, [`buns on 1 tray`, `trays`, `buns on all ${d} trays`], 'buns', ...[`All ${d} trays hold ${n} buns. Will 1 tray be more than that, or less?`, ['More', 'Less']]],
  (n, d) => [`${n} children make ${d} equal teams. How many children are in one team?`, [`children in 1 team`, `teams`, `children in all ${d} teams`], 'children', ...[`All ${d} teams have ${n} children. Will 1 team be more than that, or less?`, ['More', 'Less']]],
  (n, d, w) => [`${w} has ${n} apples. Each bag holds ${d} apples. How many bags does ${w} need?`, [`bags ${w} needs`, `apples in 1 bag`, `apples in all`], 'bags', ...[`We put ${d} apples in a bag, then ${d} in the next, until all ${n} are gone. Are we adding groups on, or splitting into equal groups?`, ['Adding on', 'Splitting']]],
  (n, d, w) => [`${w} reads ${n} pages in ${d} days. It is the same number every day. How many pages is that in one day?`, [`pages in 1 day`, `days`, `pages in ${d} days`], 'pages', ...[`${d} days is ${n} pages. Will 1 day be more than that, or less?`, ['More', 'Less']]],
  (n, d) => [`A hall has ${n} chairs. There are ${d} chairs in every row. How many rows are there?`, [`rows in the hall`, `chairs in 1 row`, `chairs in the hall`], 'rows', ...[`We put ${d} chairs in a row, then ${d} in the next, until all ${n} are used. Are we adding groups on, or splitting into equal groups?`, ['Adding on', 'Splitting']]],
  (n, d) => [`A rope is ${n} metres long. It is cut into ${d} equal pieces. How long is one piece?`, [`metres in 1 piece`, `pieces`, `metres in the whole rope`], 'metres', ...[`The whole rope is ${n} metres. Will 1 piece be more than that, or less?`, ['More', 'Less']]],
  (n, d, w) => [`One ride costs ₹${d}. ${w} has ₹${n}. How many rides can ${w} take?`, [`rides ${w} can take`, `rupees for 1 ride`, `rupees ${w} has`], 'rides', ...[`${w} pays ₹${d}, then ₹${d} again, until all ₹${n} is gone. Are we adding groups on, or splitting into equal groups?`, ['Adding on', 'Splitting']]],
  (n, d) => [`A baker makes ${n} cakes in ${d} hours. It is the same number every hour. How many cakes is that in one hour?`, [`cakes in 1 hour`, `hours`, `cakes in ${d} hours`], 'cakes', ...[`${d} hours makes ${n} cakes. Will 1 hour be more than that, or less?`, ['More', 'Less']]],
  (n, d) => [`${n} stickers fill ${d} pages of an album. Every page has the same number. How many stickers are on one page?`, [`stickers on 1 page`, `pages`, `stickers on all ${d} pages`], 'stickers', ...[`All ${d} pages hold ${n} stickers. Will 1 page be more than that, or less?`, ['More', 'Less']]],
  (n, d, w) => [`${w} plants ${n} seeds. ${w} puts ${d} seeds in every pot. How many pots does ${w} use?`, [`pots ${w} uses`, `seeds in 1 pot`, `seeds in all`], 'pots', ...[`${w} puts ${d} seeds in a pot, then ${d} in the next, until all ${n} are gone. Are we adding groups on, or splitting into equal groups?`, ['Adding on', 'Splitting']]],
  (n, d) => [`${d} buses take ${n} children to the zoo. Every bus takes the same number. How many children are on one bus?`, [`children on 1 bus`, `buses`, `children on all ${d} buses`], 'children', ...[`All ${d} buses carry ${n} children. Will 1 bus be more than that, or less?`, ['More', 'Less']]],
  (n, d, w) => [`${w} saves ₹${d} every day. ${w} wants to buy a game for ₹${n}. How many days will it take?`, [`days it will take`, `rupees saved in 1 day`, `rupees for the game`], 'days', ...[`${w} saves ₹${d}, then ₹${d} more, until there is ₹${n}. Think of the ₹${n} as piles of ₹${d}. Are we adding groups on, or splitting into equal groups?`, ['Adding on', 'Splitting']]],
  (n, d) => [`A coach puts ${n} players into groups of ${d}. How many groups are there?`, [`groups there are`, `players in 1 group`, `players in all`], 'groups', ...[`The coach calls out ${d} players, then ${d} more, until all ${n} have a group. Are we adding groups on, or splitting into equal groups?`, ['Adding on', 'Splitting']]],
  (n, d) => [`${d} identical boxes weigh ${n} kg together. How heavy is one box?`, [`kilograms 1 box weighs`, `boxes`, `kilograms all ${d} boxes weigh`], 'kg', ...[`All ${d} boxes weigh ${n} kilograms. Will 1 box be more than that, or less?`, ['More', 'Less']]],
  (n, d, w) => [`${w} walks ${n} km in ${d} days. It is the same distance every day. How far does ${w} walk in one day?`, [`kilometres in 1 day`, `days`, `kilometres in ${d} days`], 'km', ...[`${d} days is ${n} kilometres. Will 1 day be more than that, or less?`, ['More', 'Less']]],
  (n, d) => [`A shelf holds ${d} jars. A shop has ${n} jars to put away. How many shelves does it need?`, [`shelves the shop needs`, `jars on 1 shelf`, `jars in the shop`], 'shelves', ...[`We put ${d} jars on a shelf, then ${d} on the next, until all ${n} are put away. Are we adding groups on, or splitting into equal groups?`, ['Adding on', 'Splitting']]]];
const USED_TALES = [2, 7]; // stories she has already been given
const pieces = (n, d) => { const big = n >= 20 * d ? 20 : 10; return [big * d, n - big * d]; };
function makeDiv(id) {
  const [, f, n, d, k] = id.split('-').map((x, i) => i > 1 ? +x : x), a = n / d, base = {id, topic: 'div', type: 'num', a, div: [n, d], tip: `${d} × ${a} = ${n}, so ${n} ÷ ${d} = ${a}.`, h: [`Think of the ${d} times table.`, `${d} times what makes ${n}?`]};
  const split = last => { const [x, y] = pieces(n, d); return y ? [{q: `${n} is ${x} + ${y}. First, what is ${x} ÷ ${d}?`, a: x / d, h: `${x / 10} ÷ ${d} is ${x / 10 / d}. So ${x} ÷ ${d} is ten times that.`}, {q: `Now, what is ${y} ÷ ${d}?`, a: y / d, h: `${d} times what makes ${y}?`, div: [y, d]}, {q: last, a, h: 'Add your two answers.'}] : [{q: last, a, h: `${x / 10} ÷ ${d} is ${x / 10 / d}. So ${x} ÷ ${d} is ten times that.`}]; };
  if (f === 's') { const o = THINGS[(n * 3 + d) % 8]; return {...base, q: `${d} friends share ${n} ${o} equally. How many does each friend get?`, open: 1, h: ['Tap “Give one to each” until they are all gone.', 'Now count one bowl.']}; }
  if (f === 'l') return {...base, type: 'steps', q: `Use the ${d} times table to work out ${n} ÷ ${d}.`, steps: [{q: `${d} × what number = ${n}?`, a, h: `Count up in ${d}s until you reach ${n}.`, div: [n, d]}, {q: `So what is ${n} ÷ ${d}?`, a, h: 'It is the number you just found.'}]};
  if (f === 'p') return {...base, q: `${n} ÷ ${d} = ___`};
  if (f === 'b') return {...base, type: 'steps', q: `Work out ${n} ÷ ${d}.`, steps: split(`Add them. What is ${n} ÷ ${d}?`), tip: `Break ${n} into easy pieces, divide each one, then add.`};
  const [q, o, suf, say, chips] = TALES[k](n, d, NAMES[(n + d * 3 + k) % 10]), s = q.split(/(?<=[.?!])\s+/).length - 1, last = q.split(/(?<=[.?!])\s+/)[s], read = {q: 'I need to find how many…', o, a: 0, s}, money = suf;
  const fits = {q: 'Which sum fits this story?', o: [`${n} ÷ ${d}`, `${n} × ${d}`, `${d} ÷ ${n}`], a: `${n} ÷ ${d}`, why: ['', 'That would make a much bigger number. Are we splitting, or adding more?', `Nearly! Dividing is right. But start with the whole amount, the one we split up.`], h: 'We start with the whole amount and split it equally. So the whole amount goes first.', say, chips};
  const rest = a > 10 ? split(last).map((x, i, all) => i === all.length - 1 ? {...x, suf: money} : x) : [{q: last, a, h: `${d} times what makes ${n}?`, div: [n, d], suf: money}];
  return {...base, type: 'steps', q, read, steps: [fits, ...rest]};
}
const getQ = id => id.startsWith('d-') ? makeDiv(id) : byId[id];
function divIds(f, l) {
  const [ds, lo, hi] = DIVS[l], out = [];
  for (const d of ds) for (let a = lo; a <= (l === 1 && d === 4 ? 5 : hi); a++) { if (f === 'b' && !(a % 10)) continue; if ('pl'.includes(f) && ['12/3', '20/4', '10/2', '14/2', '30/3', '27/3', '9/3'].includes(a * d + '/' + d)) continue; /* already used in the test lab or a lesson */ if (f === 't') TALES.forEach((_, k) => USED_TALES.includes(k) || out.push(`d-t-${a * d}-${d}-${k}`)); else out.push(`d-${f}-${a * d}-${d}`); }
  return out;
}
const weighted = (a, w) => { const ws = a.map(w); let r = Math.random() * ws.reduce((x, y) => x + y, 0), k = 0; while (k < a.length - 1 && (r -= ws[k]) > 0) k++; return a[k]; };
function pickDiv(f, l, d, small) {
  const used = Q.used.filter(u => u.startsWith('d-')).map(u => u.split('-').slice(2, 4).join('/')), tale = Q.used.filter(u => u.startsWith('d-t')).map(u => u.split('-')[4]);
  const ok = i => { const p = i.split('-'); return !seen[i] && !used.includes(p[2] + '/' + p[3]) && !tale.includes(p[4]); };
  let c = divIds(f, l).filter(ok);
  if (!c.length) c = divIds('t', l).filter(ok);
  if (!c.length) c = divIds(f, l);
  if (d) { const x = c.filter(i => +i.split('-')[3] === d); if (x.length) c = x; }
  if (small) { const x = c.filter(i => { const p = i.split('-'); return p[2] / p[3] <= (l === 1 ? 4 : 6); }); if (x.length) c = x; }
  return weighted(c, i => { const d = i.split('-')[3]; return (1 + 2 * (need[d] || 0)) / (1 + 5 * used.filter(u => u.split('/')[1] === d).length); });
}
function pickRatio(l, topic, soft) {
  const free = C.items.filter(i => i.lvl === l && !seen[i.id] && !Q.used.includes(i.id));
  let c = topic ? free.filter(i => i.topic === topic) : free;
  if (!c.length) c = free;
  if (!c.length) { // this level is used up: the nearest level with something new
    const near = C.items.filter(i => !seen[i.id] && !Q.used.includes(i.id)), gap = Math.min(...near.map(i => Math.abs(i.lvl - l)));
    c = near.filter(i => Math.abs(i.lvl - l) === gap); const same = topic ? c.filter(i => i.topic === topic) : []; if (same.length) c = same;
  }
  if (!c.length) c = C.items.filter(i => i.lvl === l && !Q.used.includes(i.id) && (!topic || i.topic === topic)); // every single question has been used
  if (!c.length) c = C.items.filter(i => i.lvl === l && !Q.used.includes(i.id));
  if (soft) { const x = c.filter(i => i.soft); if (x.length) c = x; }
  if (!topic) {
    if (c.some(i => i.topic !== 'share')) c = c.filter(i => i.topic !== 'share');
    const n = {}; Q.used.forEach(id => { const t = getQ(id).topic; n[t] = (n[t] || 0) + 1; });
    const few = Math.min(...c.map(i => n[i.topic] || 0)); c = c.filter(i => (n[i.topic] || 0) === few);
    const stories = c.filter(i => i.read); if (stories.length && Math.random() < .8) c = stories;
    const t = pick([...new Set(c.map(i => i.topic))]); c = c.filter(i => i.topic === t);
  }
  return pick(c).id;
}

/* ---------- quest ---------- */
const SLOW = {mcq: 45, num: 30, ratio: 60, steps: 100}; // seconds of working time, after the reading; slower than this and the next question is a friendlier one
let Q = null, clock = 0, hiddenAt = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (hiddenAt) { clock += Date.now() - hiddenAt; hiddenAt = 0; } }); // time with the iPad locked doesn't count
const HATS = [[5, 'a red cap'], [15, 'a wizard hat'], [30, 'a crown'], [50, 'a rainbow helmet']];
function questHome() {
  if (P.timeUp(main)) return;
  const next = HATS.find(h => gems < h[0]);
  main.innerHTML = `<div class="center"><h2 class="big">Maths quest</h2><span class="bigguy">${guy()}</span>
   <p class="gems">${GEM} ${gems} reading gem${gems === 1 ? '' : 's'}</p><p style="font-size:20px;font-weight:500;max-width:32em">${next ? `Read carefully to win gems. ${next[0] - gems} more and you get <b>${next[1]}</b>!` : 'You have won every hat!'}</p>
   <button class="btn green" id="qgo" style="font-size:28px;min-height:76px;padding:8px 40px">Play</button><p class="muted">${Math.floor(P.perDay / 2)} division questions, then ${Math.ceil(P.perDay / 2)} ratio questions. No timer.</p><div class="row" style="justify-content:center"><button class="btn white sm" id="justDiv">Only division</button><button class="btn white sm" id="toLearn">Learn it first</button></div></div>`;
  $('qgo').onclick = () => questStart(); $('justDiv').onclick = () => questStart('div', 5); $('toLearn').onclick = () => go('learn');
}
function questStart(topic, n) {
  Q = {id: 'r' + Date.now().toString(36), L, topic: topic || '', main: topic ? n || 4 : P.perDay, nDiv: topic === 'div' ? n || 4 : topic ? 0 : Math.floor(P.perDay / 2), used: [], extra: [], ease: false, last: null, t: new Date().toLocaleString('en-GB', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}), answers: [], cur: null, read: 0, readOk: 0};
  questNext();
}
function questNext() {
  const n = Q.answers.filter(a => !a.extra).length, l = +Q.L, down = Math.max(1, l - 1);
  let id, ex = false, eased = false;
  if (n < Q.main) {
    const isDiv = n < Q.nDiv, same = Q.last && (Q.last.topic === 'div') === isDiv; eased = Q.ease && same;
    if (isDiv) id = eased ? pickDiv(l === 1 ? 's' : 'l', down, Q.last.d, true) : pickDiv(PLAN[l][n % 5], l);
    else id = eased ? pickRatio(down, Q.last.topic, l === 1) : pickRatio(l, Q.topic || ([1, 3].includes(n - Q.nDiv) ? 'share' : ''));
  } else if (Q.extra.length) { const e = Q.extra.shift(); ex = eased = true; id = e.topic === 'div' ? pickDiv('l', down, e.d, true) : pickRatio(down, e.topic, false); }
  else return questEnd();
  Q.cur = {id, eased, extra: ex}; Q.used.push(id); markSeen(id); ask();
}
function record(done) {
  const answers = Q.answers.map(r => ({...r})), l = lines({v: 2, main: Q.main, answers});
  const chats = answers.filter(r => r.tutor).slice(0, 5).map(r => ({q: r.q.slice(0, 220), talk: r.tutor.slice(0, 6).map(t => ({q: String(t.q).slice(0, 200), a: String(t.a).slice(0, 300)}))}));
  P.round({id: Q.id, kind: 'quest', title: Q.topic ? 'Practice: ' + C.topics[Q.topic] : 'Maths quest', head: l.head, detail: l.detail, done: !!done, ...(chats.length ? {chats} : {})});
}
const ratioTxt = a => Array.isArray(a) ? a[0] + ' : ' + a[1] : String(a);
const withUnit = (f, v) => (f.pre || '') + ratioTxt(v) + (f.suf ? ' ' + f.suf : '');
const rich = s => esc(s).replace(/___/g, '<u></u>').replace(/(\S+) : (\S+)/g, '<span style="white-space:nowrap">$1 : $2</span>').replace(/(₹?[\d½⅓]+) ([÷×]) (₹?\d+)/g, '<span style="white-space:nowrap">$1 $2 $3</span>');
const sentences = q => q.split(/(?<=[.?!])\s+/);

/* Blocks to share out, or jumps to count up. She does the counting; it never says the answer. */
function blocks(host, n, d) {
  const box = document.createElement('div'); box.className = 'deal'; host.appendChild(box);
  if (n <= 30) {
    let given = 0;
    const draw = () => { const left = n - given * d; box.innerHTML = `<div class="pile">${left ? `<span class="muted">${left} left to share</span><div>${'<i></i>'.repeat(left)}</div>` : '<b>All shared out! Now count one bowl.</b>'}</div><div class="bowls">${`<div class="bowl">${'<i></i>'.repeat(given)}</div>`.repeat(d)}</div><button class="btn blue sm"${left ? '' : ' disabled'}>Give one to each</button>`; box.querySelector('button').onclick = () => { given++; draw(); }; };
    draw(); return;
  }
  let sum = 0; const jumps = [], big = n / d > 10;
  const draw = () => {
    box.innerHTML = `<p>${sum === n ? `<b>You reached ${n}! ${big ? `How many ${d}s did you add in all?` : 'How many jumps did you make?'}</b>` : `Count up in ${d}s until you reach ${n}.`}</p><div class="jumps">${jumps.map(j => `<span>${j[1]}${big ? `<small>+ ${j[0]} ${j[0] > 1 ? d + 's' : d}</small>` : ''}</span>`).join('')}</div><div class="row">${big ? `<button class="btn blue sm" data-j="10"${sum + 10 * d > n ? ' disabled' : ''}>Add ten ${d}s (${10 * d})</button>` : ''}<button class="btn blue sm" data-j="1"${sum + d > n ? ' disabled' : ''}>Add one more ${d}</button></div>`;
    box.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { sum += b.dataset.j * d; jumps.push([+b.dataset.j, sum]); draw(); });
  };
  draw();
}

function ask() {
  const cur = Q.cur, q = getQ(cur.id), extra = cur.extra, key = q.topic + Q.L;
  clock = Date.now(); hiddenAt = 0;
  let tries = 0, hints = 0, wrong = [], settled = false, step = 0, shownSteps = 0, given = 0, readTries = 0, readS = 0, lastTry = 0;
  const done = [];
  let steps = q.steps, folded = !!(steps && (solo[key] || 0) >= FOLD && !cur.eased);
  const at = Math.min(Q.answers.filter(a => !a.extra).length, Q.main), S = sentences(q.q), full = q.steps && q.steps[q.steps.length - 1];
  main.innerHTML = `<div class="qhead"><div class="path" role="img" aria-label="${extra ? 'Bonus question' : `Question ${at + 1} of ${Q.main}`}">${Array.from({length: Q.main}, (_, k) => `<i class="${k < at ? 'd' : ''}">${k === Math.min(at, Q.main - 1) ? guy() : ''}</i>`).join('')}</div><span class="chip${extra ? ' again' : ''}">${extra ? 'Bonus' : at + 1 + ' of ' + Q.main}</span><span class="chip" id="gemN">${GEM} ${gems}</span></div>
   ${extra ? '<p class="inst">A new question to practise something tricky.</p>' : Q.last && Q.last.topic === q.topic && q.topic === 'share' ? '<p class="inst">New story, new numbers! Start fresh.</p>' : ''}<div class="qq" id="qt"></div><div id="pics"></div><div id="rd"></div>
   <div class="tools" id="tools" hidden></div><div id="hints"></div><div id="blk"></div><div id="tutor"></div><div id="work"></div><div id="fbx" aria-live="polite"></div>`;
  let shown = q.read ? 1 : S.length, readingNow = !!q.read; const chat = []; let told = false;
  endTutor();
  const qt = $('qt'), sent = (s, k) => `<span class="sn" data-s="${k}">${rich(s)}</span> `;
  if (q.read) reading(); else { qt.innerHTML = S.map(sent).join(''); working(); }

  /* what the tutor is told: only what she can see, plus the answers it must keep secret */
  const context = () => {
    const see = S.slice(0, shown).join(' '), f = readingNow ? null : field();
    if (readingNow) return {phase: 'read', screenText: see + ' ' + q.read.o.join(' '), secrets: [(full || q).a].filter(x => typeof x === 'number' || Array.isArray(x)),
      tell: shown < S.length ? null : () => { told = true; return `Let’s do this one together. Tap “${q.read.o[0]}”. That is what the yellow line tells us. Then we start the maths.`; },
      fallbacks: [shown < S.length ? 'Tap Next sentence to see what comes next in the story.' : 'Some choices are things the story already told us. We want the thing it is asking for.', 'Try to picture the story in your head. What is happening in it?'],
      screen: `She is still READING the question, one sentence at a time. She cannot answer the maths yet.\nSentences she can see so far: ${see}\n${shown < S.length ? 'There are more sentences. She taps “Next sentence” to see them.' : `She must now tap one choice: “${q.read.q}” Choices: ${q.read.o.join(' / ')}. The right one is: ${q.read.o[0]}.`}\nRetell the story simply so she can picture it, and say plainly what we want to find. If she says something close to the right choice, say yes and tell her to tap it. Do not start the maths yet.`};
    const all = steps ? steps.slice(folded ? 0 : step).map(x => x.a) : [q.type === 'mcq' ? q.o[q.a] : q.a], before = steps && !folded ? steps.slice(0, step).map(x => `${x.q} ${withUnit(x, x.a)}`).join(' ') : '';
    const now = folded ? full.q : steps ? steps[step].q : q.q, hs = hintsFor(), pic = q.pic ? q.pic.balls ? 'Blocks: ' + q.pic.balls.map(b => b[0] + ' ' + b[2]).join(', ') : q.pic.bars ? 'Bars showing equal parts: ' + q.pic.bars.map(b => `${b[0]} ${b[1]} parts`).join(', ') : 'A table: ' + q.pic.table.map(t => t.join(' ')).join('; ') : '';
    return {screenText: [see, before, now, pic, q.o ? q.o.join(' ') : '', f.o ? f.o.join(' ') : ''].join(' '), secrets: all, phase: 'work', fallbacks: [...hs, f.div ? 'Use the blocks on your screen. Share them out, or count up, and see how many you get.' : 'Do just the first tiny bit. Which number will you start with?'],
      blocks: f.div && !q.open && !folded ? () => { if ($('show3')) $('show3').click(); } : null,
      screen: `Question on her screen: ${see}${q.o ? `\nChoices: ${q.o.join(' / ')}` : ''}${pic ? `\nPicture: ${pic}` : ''}${before ? `\nSteps she has finished: ${before}` : ''}${steps && !folded ? `\nThe step she is on now: ${now}` : ''}${f.lab ? `\nThe answer boxes are labelled: ${f.lab.join(', then ')}` : ''}\nWrong answers she has tried: ${wrong.length ? wrong.join(', ') : 'none'}\n${f.say ? `A good first question a parent would ask: ${f.say}\n` : ''}${f.o ? `She taps one of these sums: ${f.o.join(' / ')}\n` : ''}A written hint you may build on: ${hs[0]}\nSECRET answers, for you only, never say them: ${all.map(ratioTxt).join('; ')}`};
  };
  /* how Bob starts, and what he says when she moves on: the question a parent would ask first */
  const opener = () => {
    if (readingNow) return shown < S.length ? {say: 'Let’s read it together. When you have read the yellow line, tap Next sentence.'} : {say: `Look at the yellow line. ${/…$/.test(q.read.q) ? 'You are choosing what we need to find' : q.read.q} Is it ${q.read.o.slice(0, -1).join(', ')}, or ${q.read.o[q.read.o.length - 1]}?`.replace('find Is it', 'find. Is it')};
    const f = field(); if (f.say) return {say: f.say, chips: f.chips};
    return {say: `${steps && !folded ? 'Now this: ' + f.q + ' ' : ''}${hintsFor()[0]}`};
  };
  const moved = pre => { if (TUT) { const o = opener(); TUT.moved(pre + o.say, o.chips); } };
  TUT = tutor($('tutor'), context, t => chat.push(t), opener);

  /* step 1: read it, one sentence at a time, then show it was understood. No numbers can be typed yet. */
  function reading() {
    let n = 1; Q.read++;
    const lit = k => qt.querySelectorAll('.sn').forEach(x => x.classList.toggle('lit', +x.dataset.s === k));
    const draw = () => {
      shown = n; qt.innerHTML = S.slice(0, n).map(sent).join(''); lit(n - 1);
      if (n < S.length) { $('rd').innerHTML = `<button class="btn blue" id="more">Next sentence</button>`; $('more').onclick = () => { n++; draw(); if (n === S.length) moved(''); }; return; }
      const order = shuffle(q.read.o.map((_, k) => k));
      lit(q.read.s); $('rd').innerHTML = `<div class="rdbox"><p><b>${/…$/.test(q.read.q) ? 'Finish the sentence' : 'Answer this'} to win a gem ${GEM}</b></p><p class="rq">${rich(q.read.q)}</p><div class="opts">${order.map(k => `<button class="opt ro" data-r="${k}">${rich(q.read.o[k])}</button>`).join('')}</div><p id="rm" class="muted" aria-live="polite"></p></div>`;
      main.querySelectorAll('.ro').forEach(b => b.onclick = () => {
        if (+b.dataset.r === q.read.a) {
          readS = Math.max(1, Math.round((Date.now() - clock) / 1000));
          if (!readTries && !told) { gems++; Q.readOk++; store.set('gems', gems); $('gemN').innerHTML = GEM + ' ' + gems; const h = HATS.find(h => h[0] === gems); toast(h ? `You won ${h[1]}!` : 'Careful reader! +1 gem'); }
          readingNow = false; $('rd').innerHTML = ''; lit(-1); clock = Date.now(); working(); moved('Yes, that is what we need! ');
        } else { readTries++; b.classList.add('wrong'); b.disabled = true; lit(q.read.s); $('rm').textContent = 'Not that one. The yellow line tells you what we need. Which choice says the same thing?'; }
      });
    };
    draw();
  }

  /* step 2: work it out */
  function field() { return folded ? full : steps ? steps[step] : q; }
  function hintsFor() { return folded ? steps.map(s => s.h) : steps ? [steps[step].h] : q.h; }
  const addHint = html => { const d = document.createElement('p'); d.className = 'hintbox'; d.innerHTML = html; $('hints').appendChild(d); };
  function tools() {
    const f = field(), words = Object.keys(C.words).filter(w => new RegExp('\\b' + w + '\\b', 'i').test(q.q)).slice(0, 2);
    $('tools').hidden = false;
    $('tools').innerHTML = `<button class="btn blue sm" id="hint">Give me a hint</button>${folded ? '<button class="btn white sm" id="unfold">Break it into steps</button>' : ''}${f.div && !q.open && !folded ? '<button class="btn white sm" id="show3">Show me with blocks</button>' : ''}<button class="btn pink sm" id="say">${SPK} Read to me</button>${words.map(w => `<button class="word" data-w="${w}">What does “${w}” mean?</button>`).join('')}`;
    $('say').onclick = () => speak(q.q + (q.type === 'mcq' ? ' ' + [...main.querySelectorAll('.opt')].map(o => o.dataset.t).join('. Or, ') : steps && !folded && step < steps.length ? ' ' + steps[step].q : ''));
    $('hint').onclick = () => { const h = hintsFor(); if (given >= h.length) return; addHint(`<b>Hint:</b> ${rich(h[given])}`); given++; hints++; $('hint').disabled = given >= h.length; };
    if ($('unfold')) $('unfold').onclick = () => { folded = false; hints++; given = 0; $('hints').innerHTML = ''; $('fbx').innerHTML = ''; tools(); drawStep(); };
    if ($('show3')) $('show3').onclick = () => { hints++; $('show3').remove(); blocks($('blk'), f.div[0], f.div[1]); };
    main.querySelectorAll('.word').forEach(b => b.onclick = () => { addHint(`<b>${esc(b.dataset.w)}</b>: ${rich(C.words[b.dataset.w])}`); b.remove(); });
  }
  function working() {
    $('pics').innerHTML = picHtml(q.pic); if (q.open) blocks($('pics'), q.div[0], q.div[1]);
    lastTry = Date.now(); tools();
    if (q.type === 'mcq') {
      $('work').innerHTML = `<div class="opts">${shuffle(q.o.map((_, k) => k)).map((k, n) => `<button class="opt" data-k="${k}" data-t="${esc(q.o[k])}"><b>${'ABCD'[n]}</b><span>${rich(q.o[k])}</span></button>`).join('')}</div>`;
      main.querySelectorAll('.opt').forEach(b => b.onclick = () => {
        if (+b.dataset.k === q.a) return finish('right');
        b.classList.add('wrong'); b.disabled = true; wrong.push(q.o[+b.dataset.k]); oops();
      });
    } else if (steps && !folded) drawStep();
    else entry($('work'), field(), (v, clear) => check(field(), v, clear, () => finish('right')));
  }
  function finish(how) {
    if (settled) return; settled = true; onKey = null; hush(); endTutor();
    const s = Math.max(1, Math.round((Date.now() - clock) / 1000)), good = how === 'right', fresh = good && !tries, d = q.div ? q.div[1] : 0;
    const rec = {id: q.id, topic: q.topic, q: q.q, s, tries, hints, how, wrong: wrong.slice(0, 6), feel: '', help: '', eased: !!cur.eased, extra: !!extra, folded};
    if (chat.length) rec.tutor = chat.slice(0, 10);
    if (q.read) rec.read = {tries: readTries, s: readS};
    Q.answers.push(rec); if (!extra && (tries || how === 'shown') && Q.extra.length < 3) Q.extra.push({topic: q.topic, d});
    Q.last = {topic: q.topic, d}; Q.cur = {...cur, over: true}; record();
    P.answer({id: q.id, topic: q.topic, how: how === 'shown' ? 'shown' : tries ? 'later' : 'first', extra: !!extra, secs: s, type: ['num', 'ratio'].includes(q.type) ? 'num' : q.type});
    $('tools').hidden = true; $('hints').innerHTML = ''; $('blk').innerHTML = '';
    main.querySelectorAll('.opt').forEach(b => b.disabled = true);
    if (q.type === 'mcq') main.querySelector(`.opt[data-k="${q.a}"]`).classList.add('right'); else if (!steps || folded) $('work').innerHTML = '';
    const ans = q.type === 'mcq' ? q.o[q.a] : withUnit(full || q, (full || q).a);
    $('fbx').innerHTML = `<div class="fb ${good ? 'good' : 'meh'}"><b>${fresh ? pick(PRAISE) : good ? 'You got there!' : 'Here is how it works'}</b><p>Answer: <strong>${rich(ans)}</strong></p><p>${rich(q.tip)}</p>
      <div class="feel" role="group" aria-label="How was that question?"><span>How was it?</span>${[['easy', 'Too easy'], ['ok', 'Just right'], ['hard', 'Too hard'], ['words', 'Confusing words']].map(([k, t]) => `<button data-f="${k}">${t}</button>`).join('')}</div>
      <p><b>Did a grown-up help you?</b></p><div class="row"><button class="btn green" data-h="no">No, just me</button><button class="btn blue" data-h="yes">Yes, they helped</button></div></div>`;
    main.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { rec.feel = rec.feel === b.dataset.f ? '' : b.dataset.f; main.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('on', x.dataset.f === rec.feel)); });
    main.querySelectorAll('[data-h]').forEach(b => b.onclick = () => {
      rec.help = b.dataset.h; const hard = s > SLOW[q.type] || tries >= 2 || how === 'shown' || rec.help === 'yes' || !!rec.tutor || rec.feel === 'hard' || rec.feel === 'words';
      Q.ease = hard;
      if (d) { need[d] = Math.max(0, Math.min(3, (need[d] || 0) + (hard || tries ? 1 : -1))); store.set('need', need); }
      if (fresh && !hints && !rec.tutor && rec.help === 'no' && !cur.eased) { solo[key] = (solo[key] || 0) + 1; store.set('solo', solo); } else if (folded) { solo[key] = 0; store.set('solo', solo); }
      record(); questNext(); main.scrollIntoView({block: 'start'});
    });
    $('fbx').scrollIntoView({block: 'nearest'});
  }
  function oops(msg, free) {
    const quick = Date.now() - lastTry < 5000 && !free && !msg; lastTry = Date.now();
    if (!free) tries++;
    const soft = msg || (given < hintsFor().length ? 'Tap <b>Give me a hint</b> for some help.' : 'Read the hint again and work it out slowly.');
    $('fbx').innerHTML = `<div class="fb ${free ? 'meh' : 'bad'}"><b>${free ? 'Nearly there!' : quick ? 'That was quick!' : 'Not yet. Try again!'}</b><p>${quick ? 'Read the question once more, slowly. ' : ''}${soft}</p><div class="row"><button class="btn white sm" id="show">${steps && !folded ? 'Show me this step' : 'Show me the answer'}</button></div></div>`;
    $('show').onclick = () => { if (!steps || folded) return finish('shown'); shownSteps++; nextStep(); };
    $('fbx').scrollIntoView({block: 'nearest'});
  }

  /* answer boxes with a big number pad, so the iPad keyboard never covers the question */
  function entry(host, f, check) {
    const isR = Array.isArray(f.a), v = isR ? ['', ''] : ['']; let k = 0;
    const bx = n => `<span class="bx">${f.lab ? `<small>${esc(f.lab[n])}</small>` : ''}<button class="box" data-b="${n}" aria-label="${f.lab ? 'Number of ' + esc(f.lab[n]) : isR ? ['First', 'Second'][n] + ' number' : 'Your answer'}"></button></span>`;
    host.insertAdjacentHTML('beforeend', `<div class="ans">${f.pre ? `<span>${esc(f.pre)}</span>` : ''}${bx(0)}${isR ? '<span>:</span>' + bx(1) : ''}${f.suf ? `<span>${esc(f.suf)}</span>` : ''}</div>
     <div class="pad">${['1', '2', '3', 'del', '4', '5', '6', isR ? ':' : '', '7', '8', '9', 'ok', '0'].filter(x => x !== '').map(x => `<button data-p="${x}"${x === 'ok' ? ' class="ok"' : x === 'del' ? ' class="del" aria-label="Delete"' : x === '0' ? ' style="grid-column:1/4"' : ''}>${x === 'ok' ? 'Check' : x === 'del' ? '⌫' : x}</button>`).join('')}</div>`);
    if (!isR) { const o = host.querySelector('[data-p="ok"]'); o.style.gridRow = '2 / span 3'; o.style.gridColumn = '4'; }
    const boxes = [...host.querySelectorAll('.box')];
    const draw = () => boxes.forEach((b, n) => { b.textContent = v[n]; b.classList.toggle('on', n === k); });
    const press = p => {
      if (settled) return;
      if (p === 'del') { if (!v[k] && k) k--; else v[k] = v[k].slice(0, -1); }
      else if (p === ':') { if (isR && v[0]) k = 1; }
      else if (p === 'ok') {
        if (isR && k === 0 && v[0] && !v[1]) { k = 1; return draw(); }
        if (v.some(x => !x)) return toast(isR ? 'Fill in both boxes' : 'Type a number first');
        check(v.map(Number), () => { v.fill(''); k = 0; draw(); });
      } else if (v[k].length < 5) v[k] += p;
      draw();
    };
    boxes.forEach((b, n) => b.onclick = () => { k = n; draw(); });
    host.querySelectorAll('[data-p]').forEach(b => b.onclick = () => press(b.dataset.p));
    onKey = e => {
      if (/^\d$/.test(e.key) || e.key === ':') press(e.key); else if (e.key === 'Backspace') press('del');
      else if (e.key === 'Enter' && !(document.activeElement && document.activeElement.closest('button') && !document.activeElement.closest('.pad,.ans'))) { e.preventDefault(); press('ok'); }
    };
    draw();
  }
  function check(f, v, clear, right) {
    if (!Array.isArray(f.a)) { if (v[0] === f.a) return right(); wrong.push(String(v[0])); clear(); return oops(); }
    const [a, b] = f.a, [x, y] = v;
    if (x === a && y === b) return right();
    if (x && x * b === y * a) return clear(), oops(`${x} : ${y} is correct, but it can be made smaller. What divides both numbers?`, true);
    wrong.push(v.join(':')); clear();
    if (y && x * a === y * b) return oops(f.lab ? `Your numbers are good, but look at the names on the boxes. <b>${esc(f.lab[0])}</b> goes first.` : 'Your numbers are good, but check the order.');
    oops();
  }
  function nextStep() {
    const s = steps[step]; done.push(`<div class="st done"><span>${rich(s.q)}</span><b>${rich(withUnit(s, s.a))}</b></div>`);
    step++; $('fbx').innerHTML = ''; $('hints').innerHTML = ''; $('blk').innerHTML = ''; given = 0; lastTry = Date.now();
    if (step >= steps.length) { $('work').innerHTML = done.join(''); return finish(shownSteps ? 'shown' : 'right'); }
    if (q.topic === 'share' && q.pic && q.pic.bars && s.div) $('pics').innerHTML = picHtml({...q.pic, bars: q.pic.bars.map(b => [b[0], b[1], s.a])});
    tools(); drawStep(); moved('Good, that step is done! ');
  }
  function drawStep() {
    const f = steps[step], w = $('work'); w.innerHTML = done.join('') + `<div class="st now"><small>Step ${step + 1} of ${steps.length}</small>${rich(f.q)}</div>`;
    if (!f.o) return entry(w, f, (v, clear) => check(f, v, clear, nextStep));
    onKey = null; w.insertAdjacentHTML('beforeend', `<div class="opts">${shuffle(f.o).map(o => `<button class="opt" data-c="${esc(o)}">${rich(o)}</button>`).join('')}</div>`);
    w.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { if (b.dataset.c === f.a) return nextStep(); b.classList.add('wrong'); b.disabled = true; wrong.push(b.dataset.c); oops(f.why && f.why[f.o.indexOf(b.dataset.c)]); });
  }
}
function questEnd() {
  const A = Q.answers.filter(r => !r.extra), first = A.filter(r => r.how === 'right' && !r.tries).length, n = A.length, stars = first >= n * .9 ? 3 : first >= n * .6 ? 2 : 1, {topic, main: m, read, readOk} = Q;
  record(true); onKey = null; if (!topic) P.finishDay(first === n);
  const missed = [...new Set(A.filter(r => r.tries || r.how === 'shown').map(r => r.topic))].map(t => C.lessons.find(l => l.t === t)).filter(Boolean);
  main.innerHTML = `<div class="center"><h2 class="big">Quest complete!</h2><span class="bigguy">${guy()}</span><p style="font-size:64px;line-height:1;color:var(--coin);-webkit-text-stroke:3px var(--edge)" role="img" aria-label="${stars} of 3 stars">${'★'.repeat(stars)}<span style="opacity:.25">${'★'.repeat(3 - stars)}</span></p>
   <p style="font-size:24px">${first} of ${n} right first time</p>${read ? `<p class="gems">${GEM} You read ${readOk} of ${read} stories carefully</p>` : ''}
   ${missed.length ? `<p style="font-weight:500">Tap one to see how it works.</p><div class="row" style="justify-content:center">${missed.map(l => `<button class="btn white sm" data-t="${l.t}">${esc(l.title)}</button>`).join('')}</div>` : ''}
   ${P.prize()}<button class="btn white sm" id="again">Play again with new questions</button></div>`;
  Q = null;
  $('again').onclick = () => P.timeUp(main) || questStart(topic, topic ? m : 0);
  main.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = 'learn'; drawTop(); lesson(b.dataset.t); });
}

/* ---------- lessons ---------- */
function learnList() {
  main.innerHTML = `<h2 class="big">Learn it first</h2><p class="muted" style="margin:6px 0 14px">Short picture lessons. Each one takes about a minute.</p><div class="list">${C.lessons.map(l => `<button class="pick" data-t="${l.t}"><h3>${esc(l.title)}</h3><span class="muted">${esc(C.topics[l.t])}</span></button>`).join('')}</div>`;
  main.querySelectorAll('.pick').forEach(b => b.onclick = () => lesson(b.dataset.t));
}
function lesson(t) {
  const l = C.lessons.find(x => x.t === t); let n = 0;
  main.innerHTML = `<div class="qhead"><h2>${esc(l.title)}</h2><button class="btn white sm" id="back">All lessons</button></div><div id="ls"></div><div class="row"><button class="btn green" id="more">Next</button><button class="btn pink sm" id="say">${SPK} Read to me</button></div>`;
  const add = () => { const s = l.steps[n++]; $('ls').insertAdjacentHTML('beforeend', `<p class="lx">${rich(s.x)}</p>${picHtml(s.p)}`); if (s.deal) blocks($('ls'), s.deal[0], s.deal[1]); if (n >= l.steps.length) { $('more').textContent = 'Try some questions'; $('more').onclick = () => { tab = 'quest'; drawTop(); questStart(t); main.scrollIntoView({block: 'start'}); }; } $('more').scrollIntoView({block: 'nearest'}); };
  $('more').onclick = add; $('back').onclick = () => { hush(); learnList(); };
  $('say').onclick = () => speak(l.steps.slice(0, n).map(s => s.x).join(' '));
  add();
}

/* ---------- start ---------- */
tutor = makeTutor({ASK: P.askBob, DICT: P.askBob && PLAY.microphone(), speak, hush, SPK});
drawVoices(); go('quest');
});

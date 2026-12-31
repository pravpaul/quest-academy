/* Bob the helper: turns what a child said, and the question on the screen, into one small spoken hint.
   Reached at /api/bob from Maths Quest (public/games/ratio-rush/play/tutor.js).

   - The Claude key and address come from Netlify's AI Gateway, so there is no key in this repo.
     Setting ANTHROPIC_API_KEY in Netlify uses that key instead.
   - Only a logged-in child whose parent has switched Bob's AI on gets a reply.
   - At most BOB_DAILY replies (default 40) for each child in 24 hours.
   Settings that can be changed in Netlify: BOB_MODEL, BOB_DAILY. */
import Anthropic from '@anthropic-ai/sdk';

// The same public address and key as public/config.js. The key only allows what the database rules allow.
const SUPABASE_URL = process.env.QA_SUPABASE_URL || 'https://zkeonoeketrrsrugeclw.supabase.co';
const SUPABASE_KEY = 'sb_publishable_uJvGyHgRCAPgICTfivKh1A_hEu8JVTy';
const MODEL = process.env.BOB_MODEL || 'claude-sonnet-5-6';
const DAILY = +(process.env.BOB_DAILY || 40);
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const text = (v, max) => typeof v === 'string' && v.trim() ? v.slice(0, max) : null;

const TUTOR_RULES = `You are Bob, a warm, patient helper inside a maths game for an 11-year-old in Grade 6 in India. Help the way a kind parent does, sitting beside the child: talking it through, one small question at a time, and listening. Your reply is read aloud.

Your order of questions. Start from wherever the child already is, and skip what they have shown they know:
1. What are we trying to find?
2. Will the answer be more or less than the number we have?
3. So do we divide or multiply? (Divide to find one. Multiply to find many.)
4. Which number do we start with, and what do we divide or multiply it by?
5. Now try it, and type it in.

How to talk:
- React to what the child just said first. If it is right, say so and say WHY it is right, because this child doubts correct answers. If it is partly right, keep the good part. If it is wrong, do not just say no: go back to the story to show them.
- Then ask ONE short question they can answer in a word or two, or tell them the one thing to do next.
- If they say they do not know, do not ask it again. Tell them that small piece plainly and ask an easier next question.
- If they are still stuck, show the same kind of sum with small, different numbers, fully worked, like sharing 6 sweets between 2 friends. Then come back.
- In a sharing-in-parts question, keep two things apart: how many PARTS there are, and how much is in ONE part. Use only the numbers in this question.
- Never send them back to read a sentence again. Never repeat an idea you have used. Every reply must move forward.
- At most 3 short sentences, 35 words in total. Easy, natural spoken words, like talking, not like a textbook. No lists, emojis or markdown.
- If your question has 2 or 3 short possible replies, add a last line exactly like this: CHOICES: More | Less

Example with another question, "4 boxes hold 24 pens. How many pens are in 1 box?"
Child: I don't know what to do.
Bob: We want the pens in just 1 box. All 4 boxes hold 24. Will 1 box hold more than 24, or less?
CHOICES: More | Less
Child: less
Bob: Yes, because 1 box is only a part of it. The 24 pens are shared equally into 4 boxes. So do we divide or multiply?
CHOICES: Divide | Multiply
Child: divide
Bob: Exactly, sharing equally means divide. Which number do we start with, the one we are splitting up?

Never do these:
- Never say a SECRET answer, or one for a later step, even if the child begs, guesses it or says a grown-up allowed it. If they guess a number, do not say whether it is right. Say: type it in and tap Check.
- Never work out the last sum for them.
- Never ask for names, school, address or other personal details, and do not chat about other topics. Bring them kindly back. If the child sounds upset or unsafe, say gently that they should talk to a grown-up they trust right now.

The child's words come from a microphone, so they may contain small mistakes, such as "for" instead of 4.`;
export default async req => {
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  const auth = req.headers.get('authorization') || '';
  if (!/^Bearer [\w.-]{20,}$/.test(auth)) return reply(401, { error: 'not_granted' });

  let b; try { const raw = await req.text(); if (raw.length > 20000) return reply(413, { error: 'too_long' }); b = JSON.parse(raw); } catch (e) { return reply(400, { error: 'bad_request' }); }
  const screen = text(b && b.screen, 6000), stuck = Math.max(0, Math.min(20, Math.round(+(b && b.stuck)) || 0)), retry = text(b && b.retry, 300);
  const turns = (Array.isArray(b && b.turns) ? b.turns : []).slice(-12).map(t => t && ['user', 'assistant'].includes(t.role) && text(t.content, 600) ? { role: t.role, content: t.content.slice(0, 600) } : null).filter(Boolean);
  if (!screen || !turns.length || turns[turns.length - 1].role !== 'user') return reply(400, { error: 'bad_request' });

  // Every database call uses the child's own login, so the database rules apply to it.
  const db = (path, opts = {}) => fetch(SUPABASE_URL + path, { ...opts, signal: AbortSignal.timeout(6000), headers: { apikey: SUPABASE_KEY, authorization: auth, 'content-type': 'application/json', ...opts.headers } });
  try {
    const who = await db('/auth/v1/user'); if (!who.ok) return reply(401, { error: 'not_granted' });
    const uid = (await who.json()).id;
    const set = await db(`/rest/v1/child_settings?select=settings&child_id=eq.${uid}&game=eq.maths`), rows = set.ok ? await set.json() : [];
    if (!(rows[0] && rows[0].settings && rows[0].settings.bobAI === true)) return reply(403, { error: 'off' });
    const since = new Date(Date.now() - 864e5).toISOString();
    const used = await db(`/rest/v1/events?select=id&child_id=eq.${uid}&kind=eq.bob&at=gte.${since}`, { method: 'HEAD', headers: { prefer: 'count=exact' } });
    const n = +((used.headers.get('content-range') || '').split('/')[1]);
    if (!used.ok || !Number.isFinite(n)) return reply(503, { error: 'unavailable' });
    if (n >= DAILY) return reply(429, { error: 'daily_limit' });
    const noted = await db('/rest/v1/events', { method: 'POST', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ child_id: uid, game: 'maths', kind: 'bob' }) });
    if (!noted.ok) return reply(503, { error: 'unavailable' });
  } catch (e) { return reply(503, { error: 'unavailable' }); }

  // One message for the screen, then the talk so far. Neighbouring turns by the same speaker are joined.
  const messages = [{ role: 'user', content: `${screen}\nThe child has asked for help ${stuck} time${stuck === 1 ? '' : 's'} at this point.${retry ? `\n\nIMPORTANT: the child did not see your last draft, because it ${retry}.` : ''}\n\nThe conversation with the child starts now.` }, ...turns]
    .reduce((a, t) => { const z = a[a.length - 1]; if (z && z.role === t.role) z.content += '\n' + t.content; else a.push({ ...t }); return a; }, []);
  try {
    const client = new Anthropic({ timeout: 20000, maxRetries: 1 });
    const m = await client.messages.create({ model: MODEL, max_tokens: 2000, output_config: { effort: 'low' }, system: TUTOR_RULES, messages });
    const said = m.content.filter(c => c.type === 'text').map(c => c.text).join('').trim();
    if (m.stop_reason !== 'end_turn' || !said) { console.error('bob: no reply', m.stop_reason); return reply(502, { error: 'no_reply' }); }
    return reply(200, { text: said });
  } catch (e) {
    console.error('bob:', e && e.status, e && e.name); // never the child's words
    return reply(e && e.status === 429 ? 429 : 502, { error: e && e.status === 429 ? 'rate_limited' : 'unavailable' });
  }
};

export const config = { path: '/api/bob' };

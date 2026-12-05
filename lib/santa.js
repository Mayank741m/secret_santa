// Secret Santa API. One handler used by both local server.js and Vercel (api/[...path].js).
const crypto = require('crypto');
const store = require('./store');

const token = () => crypto.randomBytes(12).toString('base64url');
const clean = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const bad = (msg, code = 400) => { const e = new Error(msg); e.code = code; throw e; };

// ---------- the draw ----------
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function listNames(arr) {
  if (arr.length <= 1) return arr.join('');
  return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
}
function runDraw(ev) {
  const P = ev.participants;
  const n = P.length;
  if (n < 3) return { ok: false, message: 'You need at least 3 people for a Secret Santa draw. Add a few more names.' };
  const blocked = new Set();
  for (const [a, b] of ev.blocked) { blocked.add(a + '|' + b); blocked.add(b + '|' + a); }
  const adj = P.map((g, i) =>
    shuffle(P.map((_, j) => j).filter((j) => j !== i && !blocked.has(g.id + '|' + P[j].id))));
  const matchR = new Array(n).fill(-1);
  let visited;
  const tryK = (u) => {
    for (const v of adj[u]) {
      if (visited.has(v)) continue;
      visited.add(v);
      if (matchR[v] === -1 || tryK(matchR[v])) { matchR[v] = u; return true; }
    }
    return false;
  };
  for (const i of shuffle(P.map((_, k) => k))) {
    visited = new Set();
    if (!tryK(i)) {
      const givers = [i, ...[...visited].map((v) => matchR[v])];
      const gn = [...new Set(givers)].map((k) => P[k].name);
      const rn = [...visited].map((k) => P[k].name);
      let msg;
      if (rn.length === 0) {
        msg = `${P[i].name} isn't allowed to give to anyone — every other person is blocked. Remove a "can't match" rule for ${P[i].name} and try again.`;
      } else {
        msg = `${listNames(gn)} can only give to ${listNames(rn)} between them — that's ${gn.length} people competing for ${rn.length} spot${rn.length === 1 ? '' : 's'}, so a fair draw isn't possible. Remove one of their "can't match" rules, or add more people, then try again.`;
      }
      return { ok: false, message: msg };
    }
  }
  const map = {};
  matchR.forEach((giver, receiver) => { map[P[giver].id] = P[receiver].id; });
  return { ok: true, map };
}

// ---------- AI (Anthropic API; swap this one function for any other provider) ----------
async function ai(system, user, maxTokens = 500) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-haiku-5-5', max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    return (j.content || []).map((c) => c.text || '').join('').trim() || null;
  } catch (e) { return null; }
}

// ---------- views (nothing here reveals who drew whom, except /reveal) ----------
function hostView(ev) {
  const nameOf = (id) => (ev.participants.find((p) => p.id === id) || {}).name;
  return {
    name: ev.name, budget: ev.budget, date: ev.date,
    drawn: !!ev.assignments,
    participants: ev.participants.map((p) => ({ id: p.id, name: p.name, token: p.token, opened: !!p.opened })),
    blocked: ev.blocked.map(([a, b]) => ({ a, b, aName: nameOf(a), bName: nameOf(b) })),
    revealed: (ev.revealed || []).map(([g, r]) => ({ giver: nameOf(g), receiver: nameOf(r) })),
    total: ev.participants.length,
  };
}
function personView(ev, p) {
  const out = {
    me: { name: p.name, wishlist: p.wishlist || [] },
    event: { name: ev.name, budget: ev.budget, date: ev.date },
    drawn: !!ev.assignments,
    match: null, asGiver: [], asReceiver: [],
  };
  if (ev.assignments) {
    const m = ev.participants.find((x) => x.id === ev.assignments[p.id]);
    if (m) out.match = { name: m.name, wishlist: m.wishlist || [] };
    out.asGiver = ev.notes.filter((n) => n.giver === p.id)
      .map((n) => ({ from: n.from === 'santa' ? 'me' : 'match', text: n.text, ts: n.ts }));
    out.asReceiver = ev.notes.filter((n) => n.receiver === p.id)
      .map((n) => ({ from: n.from === 'santa' ? 'santa' : 'me', text: n.text, ts: n.ts }));
  }
  return out;
}
function parseNames(list) {
  const seen = new Set(); const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const name = clean(raw, 40);
    if (name && !seen.has(name.toLowerCase())) { seen.add(name.toLowerCase()); out.push(name); }
  }
  return out.slice(0, 60);
}
function applySettings(ev, b) {
  if (b.name !== undefined) ev.name = clean(b.name, 60) || 'Secret Santa';
  if (b.budget !== undefined) ev.budget = Math.max(0, Math.min(10000000, Math.round(Number(b.budget) || 0)));
  if (b.date !== undefined) ev.date = clean(b.date, 10);
  if (b.names !== undefined) {
    const names = parseNames(b.names);
    const old = new Map(ev.participants.map((p) => [p.name.toLowerCase(), p]));
    ev.participants = names.map((n) => old.get(n.toLowerCase()) || { id: token().slice(0, 8), name: n, token: token(), wishlist: [], opened: false });
    const ids = new Set(ev.participants.map((p) => p.id));
    ev.blocked = ev.blocked.filter(([a, c]) => ids.has(a) && ids.has(c));
  }
  if (b.blocked !== undefined && Array.isArray(b.blocked)) {
    const ids = new Set(ev.participants.map((p) => p.id));
    ev.blocked = b.blocked.filter((x) => x && ids.has(x.a) && ids.has(x.b) && x.a !== x.b).map((x) => [x.a, x.b]);
  }
}

// ---------- routes ----------
const routes = [];
const route = (method, pattern, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '([\\w-]+)') + '$'), fn });
const hostEv = async (t) => (await store.eventByHost(t)) || bad('Event not found', 404);
async function personEv(t) {
  const ev = await store.eventByPerson(t);
  const p = ev && ev.participants.find((x) => x.token === t);
  return p ? { ev, p } : bad('Link not found', 404);
}

route('POST', '/api/events', async (body) => {
  const ev = { id: token(), hostToken: token(), name: 'Secret Santa', budget: 500, date: '', participants: [], blocked: [], assignments: null, notes: [], revealed: [] };
  applySettings(ev, body);
  await store.put(ev);
  return { hostToken: ev.hostToken };
});
route('GET', '/api/h/:t', async (body, [t]) => hostView(await hostEv(t)));
route('PUT', '/api/h/:t', async (body, [t]) => {
  const ev = await hostEv(t);
  if (ev.assignments) bad('The draw is done — redo the draw if you need to change the list.');
  applySettings(ev, body); await store.put(ev);
  return hostView(ev);
});
route('POST', '/api/h/:t/draw', async (body, [t]) => {
  const ev = await hostEv(t);
  if (ev.assignments && !body.redo) bad('The draw has already happened.');
  const r = runDraw(ev);
  if (!r.ok) return { ok: false, message: r.message };
  ev.assignments = r.map; ev.notes = []; ev.revealed = [];
  ev.participants.forEach((p) => { p.opened = false; });
  await store.put(ev);
  return { ok: true, view: hostView(ev) };
});
// The only place pairs are shown to the host: Reveal day, one pair at a time.
route('POST', '/api/h/:t/reveal', async (body, [t]) => {
  const ev = await hostEv(t);
  if (!ev.assignments) bad('Run the draw first.');
  const done = new Set(ev.revealed.map(([g]) => g));
  const left = ev.participants.filter((p) => !done.has(p.id));
  if (!left.length) return { done: true, view: hostView(ev) };
  const g = left[crypto.randomInt(left.length)];
  ev.revealed.push([g.id, ev.assignments[g.id]]); await store.put(ev);
  const v = hostView(ev);
  return { pair: v.revealed[v.revealed.length - 1], view: v };
});

route('GET', '/api/s/:t', async (body, [t]) => {
  const { ev, p } = await personEv(t);
  if (ev.assignments && !p.opened) { p.opened = true; await store.put(ev); }
  return personView(ev, p);
});
route('POST', '/api/s/:t/wishlist', async (body, [t]) => {
  const { ev, p } = await personEv(t);
  p.wishlist = (Array.isArray(body.items) ? body.items : []).map((s) => clean(s, 80)).filter(Boolean).slice(0, 3);
  await store.put(ev);
  return personView(ev, p);
});
const addNote = (from) => async (body, [t]) => {
  const { ev, p } = await personEv(t);
  if (!ev.assignments) bad('The draw has not happened yet.');
  const text = clean(body.text, 300);
  if (!text) bad('Write something first.');
  if (from === 'santa') {
    ev.notes.push({ giver: p.id, receiver: ev.assignments[p.id], from, text, ts: Date.now() });
  } else {
    const giver = Object.keys(ev.assignments).find((g) => ev.assignments[g] === p.id);
    if (!ev.notes.some((n) => n.receiver === p.id && n.from === 'santa')) bad('No notes to reply to yet.');
    ev.notes.push({ giver, receiver: p.id, from, text, ts: Date.now() });
  }
  await store.put(ev);
  return personView(ev, p);
};
route('POST', '/api/s/:t/note', addNote('santa'));
route('POST', '/api/s/:t/reply', addNote('match'));

route('POST', '/api/s/:t/reword', async (body, [t]) => {
  await personEv(t);
  const text = clean(body.text, 300);
  if (!text) bad('Type a hint first, then I will help word it.');
  const out = await ai(
    'You help people write anonymous Secret Santa hints. Rewrite the hint so it is funnier and more cryptic, while hiding who wrote it: remove names, job titles, gender clues, inside jokes and anything that points to the writer. Keep it under 40 words, playful, festive, in the same language as the hint. Reply with only the rewritten hint.',
    text, 200);
  if (out) return { text: out.replace(/^["“]|["”]$/g, '') };
  return { text: `Whispers from the North Pole: "${text}" …and that's all the sleigh bells will tell you. 🔔`, fallback: true };
});
route('POST', '/api/s/:t/ideas', async (body, [t]) => {
  const { ev, p } = await personEv(t);
  if (!ev.assignments) bad('The draw has not happened yet.');
  const m = ev.participants.find((x) => x.id === ev.assignments[p.id]);
  const wl = m.wishlist || [];
  const out = await ai(
    'You suggest thoughtful Secret Santa gifts. Reply ONLY with a JSON array of exactly 3 objects: {"title": string, "why": string (one short friendly sentence), "price": number (approximate rupees)}. Every price must be at or below the budget. Prefer ideas inspired by the wishlist; if it is empty, pick safe, delightful crowd-pleasers. Do not mention names.',
    `Budget: ₹${ev.budget}\nWishlist: ${wl.length ? wl.join('; ') : '(empty)'}`, 600);
  if (out) {
    try {
      const arr = JSON.parse(out.slice(out.indexOf('['), out.lastIndexOf(']') + 1));
      if (Array.isArray(arr) && arr.length) {
        return { ideas: arr.slice(0, 3).map((i) => ({ title: clean(i.title, 80), why: clean(i.why, 160), price: Math.min(Number(i.price) || 0, ev.budget) })) };
      }
    } catch (e) { /* fall through */ }
  }
  const b = ev.budget;
  const base = wl.length ? wl : ['something cosy', 'a treat'];
  return {
    fallback: true,
    ideas: [
      { title: `A little twist on "${base[0]}"`, why: 'Starts from their wishlist, so it is sure to land.', price: Math.round(b * 0.8) },
      { title: 'Gourmet snack & chocolate box', why: 'Almost everyone loves a treat.', price: Math.round(b * 0.5) },
      { title: 'Cosy mug with hand-picked tea or coffee', why: 'Warm, thoughtful and well inside budget.', price: Math.round(b * 0.4) },
    ],
  };
});

// ---------- handler ----------
async function readBody(req) {
  if (req.body !== undefined && req.body !== null) { // Vercel pre-parses the body
    if (typeof req.body === 'string') { try { return req.body ? JSON.parse(req.body) : {}; } catch (e) { bad('Bad JSON'); } }
    return Buffer.isBuffer(req.body) ? JSON.parse(req.body.toString() || '{}') : req.body;
  }
  return new Promise((resolve, reject) => {
    let s = '';
    req.on('data', (c) => { s += c; if (s.length > 100000) { reject(Object.assign(new Error('Too big'), { code: 413 })); req.destroy(); } });
    req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(Object.assign(new Error('Bad JSON'), { code: 400 })); } });
  });
}

async function handle(req, res) {
  const send = (code, obj) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(obj)); };
  try {
    const pathname = new URL(req.url, 'http://x').pathname;
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = pathname.match(r.re);
      if (!m) continue;
      const body = req.method === 'GET' ? {} : await readBody(req);
      return send(200, await r.fn(body, m.slice(1)));
    }
    send(404, { error: 'Not found' });
  } catch (e) {
    send(e.code && e.code < 600 ? e.code : 500, { error: e.message });
  }
}

module.exports = { handle };

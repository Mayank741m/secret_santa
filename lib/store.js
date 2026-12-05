// Storage: Upstash Redis (Vercel) when configured, a local JSON file otherwise.
// API: eventById, eventByHost, eventByPerson, put(ev)
const fs = require('fs');
const path = require('path');

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOK = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

function redisStore() {
  const cmd = async (c) => {
    const r = await fetch(URL_, { method: 'POST', headers: { authorization: 'Bearer ' + TOK }, body: JSON.stringify(c) });
    const j = await r.json();
    if (j.error) throw new Error('Storage error: ' + j.error);
    return j.result;
  };
  const load = async (id) => { if (!id) return null; const s = await cmd(['GET', 'ev:' + id]); return s ? JSON.parse(s) : null; };
  return {
    eventById: load,
    eventByHost: async (t) => load(await cmd(['GET', 'host:' + t])),
    eventByPerson: async (t) => load(await cmd(['GET', 'p:' + t])),
    put: async (ev) => {
      const cmds = [['SET', 'ev:' + ev.id, JSON.stringify(ev)], ['SET', 'host:' + ev.hostToken, ev.id]];
      ev.participants.forEach((p) => cmds.push(['SET', 'p:' + p.token, ev.id]));
      const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + TOK }, body: JSON.stringify(cmds) });
      if (!r.ok) throw new Error('Storage error: could not save');
    },
  };
}

function fileStore() {
  const dir = path.join(__dirname, '..', 'data');
  const file = path.join(dir, 'events.json');
  let db = null;
  const load = () => {
    if (db) return db;
    db = { events: {} };
    try { db = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { /* fresh */ }
    return db;
  };
  return {
    eventById: async (id) => load().events[id] || null,
    eventByHost: async (t) => Object.values(load().events).find((e) => e.hostToken === t) || null,
    eventByPerson: async (t) => Object.values(load().events).find((e) => e.participants.some((p) => p.token === t)) || null,
    put: async (ev) => {
      load().events[ev.id] = ev;
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(db));
      fs.renameSync(file + '.tmp', file);
    },
  };
}

function missingStore() {
  const fail = async () => { const e = new Error("The database isn't connected yet. In Vercel: Storage → create an Upstash Redis database and connect it to this project, then redeploy."); e.code = 503; throw e; };
  return { eventById: fail, eventByHost: fail, eventByPerson: fail, put: fail };
}

module.exports = URL_ && TOK ? redisStore() : process.env.VERCEL ? missingStore() : fileStore();

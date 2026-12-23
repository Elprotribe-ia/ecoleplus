// Worker ÉcolePlus : sert le site et l'API (/api/*) avec la base D1 "ecoleplus".
import { handle } from './api.js';

const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
let ready = false;

const store = (DB) => ({
  async init() {
    if (ready) return;
    await DB.batch([
      DB.prepare('CREATE TABLE IF NOT EXISTS ep_docs (coll TEXT PRIMARY KEY, data TEXT NOT NULL)'),
      DB.prepare('CREATE TABLE IF NOT EXISTS ep_users (id TEXT PRIMARY KEY, data TEXT NOT NULL)'),
      DB.prepare('CREATE TABLE IF NOT EXISTS ep_sessions (token TEXT PRIMARY KEY, uid TEXT NOT NULL, exp INTEGER NOT NULL)')
    ]);
    ready = true;
  },
  async getDoc(c) { const r = await DB.prepare('SELECT data FROM ep_docs WHERE coll = ?1').bind(c).first(); return r ? JSON.parse(r.data) : undefined; },
  async allDocs() { const { results } = await DB.prepare('SELECT coll, data FROM ep_docs').all(); const o = {}; results.forEach((r) => { o[r.coll] = JSON.parse(r.data); }); return o; },
  async setDocs(o) {
    const st = Object.keys(o).map((k) => DB.prepare('INSERT INTO ep_docs (coll, data) VALUES (?1, ?2) ON CONFLICT(coll) DO UPDATE SET data = ?2').bind(k, JSON.stringify(o[k])));
    if (st.length) await DB.batch(st);
  },
  async clearDocs() { await DB.prepare('DELETE FROM ep_docs').run(); },
  async countUsers() { const r = await DB.prepare('SELECT COUNT(*) AS n FROM ep_users').first(); return r ? r.n : 0; },
  async getUser(id) { const r = await DB.prepare('SELECT data FROM ep_users WHERE id = ?1').bind(id).first(); return r ? JSON.parse(r.data) : null; },
  async putUser(u) { await DB.prepare('INSERT INTO ep_users (id, data) VALUES (?1, ?2) ON CONFLICT(id) DO UPDATE SET data = ?2').bind(u.id, JSON.stringify(u)).run(); },
  async delUser(id) { await DB.prepare('DELETE FROM ep_users WHERE id = ?1').bind(id).run(); },
  async listUsers() { const { results } = await DB.prepare('SELECT data FROM ep_users').all(); return results.map((r) => JSON.parse(r.data)); },
  async putSession(t, uid, exp) { await DB.prepare('INSERT INTO ep_sessions (token, uid, exp) VALUES (?1, ?2, ?3)').bind(t, uid, exp).run(); },
  async getSession(t) { return DB.prepare('SELECT uid, exp FROM ep_sessions WHERE token = ?1').bind(t).first(); },
  async delSession(t) { await DB.prepare('DELETE FROM ep_sessions WHERE token = ?1').bind(t).run(); },
  async delUserSessions(uid) { await DB.prepare('DELETE FROM ep_sessions WHERE uid = ?1').bind(uid).run(); },
  async wipe() { await DB.batch([DB.prepare('DELETE FROM ep_docs'), DB.prepare('DELETE FROM ep_users'), DB.prepare('DELETE FROM ep_sessions')]); }
});

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!u.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    const S = store(env.DB);
    await S.init();
    let body = null;
    if (req.method !== 'GET') {
      try { body = await req.json(); } catch (e) { return J({ error: 'JSON invalide' }, 400); }
    }
    const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
    const r = await handle(req.method, u.pathname, body, token, S);
    return J(r.json, r.status);
  }
};

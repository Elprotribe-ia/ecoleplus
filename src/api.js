// API ÉcolePlus : comptes, connexion et synchronisation. Indépendante de la base (voir worker.js).
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function hashPw(pw, salt) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, k, 256));
}
const rnd = () => hex(crypto.getRandomValues(new Uint8Array(24)));
const ROLES = ['direction', 'enseignant', 'parent', 'eleve'];
const pub = (u) => ({ id: u.id, nom: u.nom, role: u.role, eleves: u.eleves || [], classes: u.classes || [] });
const SKIP = ['draft', 'dirty', 'owner', 'maj'];
const ks = (o) => Object.keys(o || {});
const strip = (db, maj) => { const o = {}; ks(db).forEach((k) => { if (!SKIP.includes(k)) o[k] = db[k]; }); o.maj = maj; return o; };
const list = (v) => (Array.isArray(v) ? v.map(String) : []);

function filterFor(u, all) {
  const db = {};
  ks(all).forEach((k) => { if (k !== 'maj') db[k] = all[k]; });
  if (u.role === 'direction') return db;
  const el = db.eleves || [];
  const mine = u.role === 'enseignant' ? el.filter((e) => (u.classes || []).includes(e.classe)) : el.filter((e) => (u.eleves || []).includes(e.id));
  const ids = new Set(mine.map((e) => e.id)), cl = new Set(u.role === 'enseignant' ? u.classes || [] : mine.map((e) => e.classe));
  const notes = {};
  ks(db.notes).forEach((k) => { if (ids.has(k.split('|')[0])) notes[k] = db.notes[k]; });
  return Object.assign(db, {
    eleves: mine, classes: (db.classes || []).filter((c) => cl.has(c.id)), notes,
    presences: (db.presences || []).filter((p) => ids.has(p.eleve)),
    paiements: u.role === 'enseignant' ? [] : (db.paiements || []).filter((p) => ids.has(p.eleve))
  });
}
async function newSession(S, u) { const t = rnd(); await S.putSession(t, u.id, Date.now() + 30 * 864e5); return t; }

export async function handle(m, path, body, token, S) {
  const R = (status, json) => ({ status, json });
  const b = body || {};
  if (path === '/api/status' && m === 'GET') {
    const configured = (await S.countUsers()) > 0, e = configured ? await S.getDoc('etab') : null;
    return R(200, { configured, etab: e ? { nom: e.nom, ville: e.ville } : null });
  }
  if (path === '/api/setup' && m === 'POST') {
    if (await S.countUsers()) return R(409, { error: 'Cet établissement est déjà configuré.' });
    const c = b.compte || {}, id = String(c.id || '').trim().toLowerCase();
    if (!id || !String(c.nom || '').trim() || String(c.pw || '').length < 6 || !b.db || !b.db.etab) return R(400, { error: 'Données de configuration invalides.' });
    const salt = rnd(), u = { id, nom: String(c.nom).trim(), role: 'direction', eleves: [], classes: [], salt, h: await hashPw(String(c.pw), salt), rev: Date.now() };
    await S.clearDocs();
    await S.setDocs(strip(b.db, Number(b.db.maj) || Date.now()));
    await S.putUser(u);
    return R(200, { token: await newSession(S, u), user: pub(u) });
  }
  if (path === '/api/login' && m === 'POST') {
    const u = await S.getUser(String(b.id || '').trim().toLowerCase());
    if (!u || (await hashPw(String(b.pw || ''), u.salt)) !== u.h) return R(401, { error: 'Identifiant ou mot de passe incorrect' });
    return R(200, { token: await newSession(S, u), user: pub(u) });
  }
  const s = token ? await S.getSession(token) : null;
  const me = s && s.exp > Date.now() ? await S.getUser(s.uid) : null;
  if (!me) return R(401, { error: 'Non connecté.' });
  if (path === '/api/logout' && m === 'POST') { await S.delSession(token); return R(200, { ok: true }); }
  if (path === '/api/pull' && m === 'GET') {
    const all = await S.allDocs(), cur = Number(all.maj || 0);
    return R(200, { maj: me.role === 'direction' ? cur : Math.max(cur, me.rev || 0), db: all.etab ? filterFor(me, all) : null, user: pub(me) });
  }
  if (path === '/api/push' && m === 'POST') {
    const nb = b.db, cur = Number((await S.getDoc('maj')) || 0);
    if (!nb || typeof nb !== 'object') return R(400, { error: 'Corps invalide.' });
    if (me.role === 'direction') {
      if (!nb.etab) return R(400, { error: 'Données invalides.' });
      if (cur > Number(b.maj || 0)) return R(409, { error: 'Version obsolète.' });
      const maj = Number(b.maj) || Date.now();
      await S.setDocs(strip(nb, maj));
      return R(200, { ok: true, maj });
    }
    if (me.role !== 'enseignant') return R(403, { error: 'Accès refusé.' });
    const all = await S.allDocs(), now = Date.now();
    const ok = new Set((all.eleves || []).filter((e) => (me.classes || []).includes(e.classe)).map((e) => e.id));
    const notes = {};
    ks(all.notes).forEach((k) => { if (!ok.has(k.split('|')[0])) notes[k] = all.notes[k]; });
    ks(nb.notes).forEach((k) => { if (ok.has(k.split('|')[0])) notes[k] = nb.notes[k]; });
    const presences = (all.presences || []).filter((p) => !ok.has(p.eleve)).concat((nb.presences || []).filter((p) => ok.has(p.eleve)));
    await S.setDocs({ notes, presences, maj: now });
    return R(200, { ok: true, maj: now });
  }
  if (me.role !== 'direction') return R(403, { error: 'Réservé à la direction.' });
  if (path === '/api/users' && m === 'GET') return R(200, { users: (await S.listUsers()).map(pub) });
  if (path === '/api/users' && m === 'POST') {
    const id = String(b.id || '').trim().toLowerCase(), nom = String(b.nom || '').trim(), pw = String(b.pw || '');
    if (!id || !nom || !ROLES.includes(b.role)) return R(400, { error: 'Nom, identifiant et rôle obligatoires.' });
    const old = await S.getUser(id);
    if ((!old || pw) && pw.length < 6) return R(400, { error: 'Mot de passe : 6 caractères minimum.' });
    if (old && old.id === me.id && b.role !== 'direction') return R(400, { error: 'Vous ne pouvez pas retirer votre propre rôle de direction.' });
    const u = Object.assign({}, old || {}, { id, nom, role: b.role, eleves: list(b.eleves), classes: list(b.classes), rev: Date.now() });
    if (pw) { u.salt = rnd(); u.h = await hashPw(pw, u.salt); }
    await S.putUser(u);
    if (old && (pw || old.role !== b.role) && id !== me.id) await S.delUserSessions(id);
    return R(200, { ok: true });
  }
  if (path === '/api/users/delete' && m === 'POST') {
    const id = String(b.id || '').trim().toLowerCase();
    if (id === me.id) return R(400, { error: 'Vous ne pouvez pas supprimer votre propre compte.' });
    await S.delUser(id); await S.delUserSessions(id);
    return R(200, { ok: true });
  }
  if (path === '/api/reset' && m === 'POST') { await S.wipe(); return R(200, { ok: true }); }
  return R(404, { error: 'introuvable' });
}

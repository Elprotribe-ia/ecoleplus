'use strict';
const KEY = 'ecoleplus:v4', MODES = ['Espèces', 'Mobile money', 'Virement'];
let FRAIS = 0;
let MAT = [];
const ROLE = { direction: 'Direction', enseignant: 'Enseignant', parent: 'Parent', eleve: 'Élève' };
const NAV = {
  direction: ['dashboard', 'eleves', 'presences', 'classes', 'notes', 'finances', 'communication', 'rapports', 'comptes', 'parametres'],
  enseignant: ['accueil', 'presences', 'classes', 'notes'], parent: ['accueil', 'bulletin', 'finances'], eleve: ['accueil', 'bulletin']
};
const LBL = { dashboard: 'Tableau de bord', accueil: 'Accueil', eleves: 'Élèves', presences: 'Présences', classes: 'Classes', notes: 'Notes', finances: 'Finances', communication: 'Communication', rapports: 'Rapports', comptes: 'Comptes', parametres: 'Paramètres', bulletin: 'Bulletin', encaisser: 'Encaissement', inscription: 'Nouvelle inscription' };
const WIZ = [
  ['Identité', [['nom', 'Nom'], ['prenom', 'Prénom(s)'], ['naiss', 'Date de naissance', 'date'], ['sexe', 'Sexe', ['Féminin', 'Masculin']], ['lieu', 'Lieu de naissance']]],
  ['Classe', [['classe', 'Classe', 'classes']]],
  ['Parents', [['parent', 'Nom du parent'], ['tel', 'Téléphone', 'tel'], ['adresse', 'Adresse']]],
  ['Pièces', [['acte', 'Acte de naissance', 'chk'], ['certif', 'Certificat de scolarité', 'chk'], ['photo', 'Photo d’identité', 'chk']]],
  ['Paiement', [['acompte', 'Acompte reçu (FCFA)', 'number'], ['mode', 'Mode de paiement', MODES]]]
];
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Number(n).toLocaleString('fr-FR') + ' FCFA';
const today = () => new Date().toISOString().slice(0, 10);

function load() { try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch (e) { /* indisponible */ } return blank(); }
function blank() { return { etab: null, classes: [], matieres: [], eleves: [], notes: {}, presences: [], paiements: [], messages: [], draft: null, seq: 0, maj: 0, dirty: false }; }
const lines = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);
const CYC = [['pre', 'Préscolaire', ['Petite section', 'Moyenne section', 'Grande section']], ['pri', 'Primaire', ['CP1', 'CP2', 'CE1', 'CE2', 'CM1', 'CM2']], ['col', 'Collège', ['6e', '5e', '4e', '3e']], ['lyg', 'Lycée général', ['2nde A', '2nde C', '2nde D', '1ère A', '1ère C', '1ère D', 'Tle A', 'Tle C', 'Tle D']], ['lyt', 'Lycée technique', ['2nde F', '1ère F', 'Tle F', '2nde G', '1ère G', 'Tle G']]];
const DEF_MATS = 'Français;4\nMathématiques;4\nHistoire-Géographie;3\nSciences de la vie;2\nAnglais;2\nÉducation physique;1';
const SETUP = [
  ['Établissement', [['nom', 'Nom de l’établissement'], ['type', 'Type', ['Public', 'Privé laïc', 'Privé confessionnel', 'Communautaire']], ['ville', 'Ville'], ['adresse', 'Quartier / adresse'], ['tel', 'Téléphone', 'tel'], ['email', 'E-mail', 'email'], ['agrement', 'N° d’agrément ou d’autorisation (facultatif)'], ['devise', 'Devise ou slogan (facultatif)']]],
  ['Cycles', 'cycles'],
  ['Année scolaire', [['annee', 'Année scolaire'], ['debut', 'Début des cours', 'date'], ['fin', 'Fin des cours', 'date'], ['regime', 'Découpage', ['Trimestres', 'Semestres']], ['frais', 'Scolarité par élève (FCFA)', 'number'], ['insc', 'Frais d’inscription (FCFA)', 'number']]],
  ['Classes', 'classes'], ['Matières', 'mats'],
  ['Direction', [['dnom', 'Nom du directeur ou de la directrice'], ['did', 'Identifiant de connexion (ex. e-mail)'], ['dpw', 'Mot de passe (6 caractères minimum)', 'password'], ['dpw2', 'Confirmer le mot de passe', 'password']]]
];
function checkSetup(n) {
  const d = ui.setup.d;
  if (n === 0 && (!(d.nom || '').trim() || !(d.ville || '').trim())) return 'Le nom et la ville sont obligatoires.';
  if (n === 1 && !CYC.some((c) => d[c[0]])) return 'Choisissez au moins un cycle.';
  if (n === 2 && (!d.annee || !(+d.frais > 0))) return 'Indiquez l’année scolaire et les frais de scolarité.';
  if (n === 3 && !lines(d.classes).length) return 'Ajoutez au moins une classe.';
  if (n === 4 && !lines(d.mats).length) return 'Ajoutez au moins une matière.';
  if (n === 5) {
    if (!(d.dnom || '').trim() || !(d.did || '').trim()) return 'Nom et identifiant de la direction obligatoires.';
    if ((d.dpw || '').length < 6) return 'Mot de passe : 6 caractères minimum.';
    if (d.dpw !== d.dpw2) return 'Les deux mots de passe sont différents.';
  }
  return '';
}
function buildDb(d) {
  const b = blank();
  b.etab = { nom: d.nom.trim(), type: d.type, ville: d.ville.trim(), adresse: d.adresse || '', tel: d.tel || '', email: d.email || '', agrement: d.agrement || '', devise: d.devise || '' };
  b.cycles = CYC.filter((c) => d[c[0]]).map((c) => c[1]);
  b.annee = { libelle: d.annee, debut: d.debut || '', fin: d.fin || '', regime: d.regime, frais: +d.frais || 0, insc: +d.insc || 0 };
  b.classes = lines(d.classes).map((n, i) => ({ id: 'c' + (i + 1), nom: n }));
  b.matieres = lines(d.mats).map((l, i) => { const q = l.split(';'); return ['m' + (i + 1), q[0].trim(), parseFloat((q[1] || '1').replace(',', '.')) || 1]; });
  b.seq = 100;
  b.maj = Date.now();
  return b;
}
function setupHtml() {
  const st0 = ui.setup, d = st0.d, st = SETUP[st0.step], k = st[1];
  const fld = (x) => {
    const t = x[2], v = d[x[0]] === undefined ? '' : d[x[0]];
    if (t === 'chk') return '<label class="c"><input type="checkbox" data-s="' + x[0] + '"' + (v ? ' checked' : '') + '>' + x[1] + '</label>';
    return '<label>' + x[1] + '</label>' + (Array.isArray(t) ? '<select data-s="' + x[0] + '">' + t.map((o) => '<option' + (o === v ? ' selected' : '') + '>' + o + '</option>').join('') + '</select>' : '<input data-s="' + x[0] + '" type="' + (t || 'text') + '" value="' + esc(v) + '">');
  };
  const body = k === 'cycles' ? '<p class="mute">Cochez les cycles enseignés dans votre établissement.</p>' + CYC.map((c) => fld([c[0], c[1], 'chk'])).join('')
    : k === 'classes' ? '<label>Une classe par ligne (modifiable plus tard)</label><textarea data-s="classes" rows="10">' + esc(d.classes || '') + '</textarea>'
      : k === 'mats' ? '<label>Une matière par ligne, au format nom;coefficient</label><textarea data-s="mats" rows="10">' + esc(d.mats || '') + '</textarea>'
        : k.map(fld).join('');
  return '<div class="login"><div class="l"><div class="circ"></div><h1>Bienvenue sur ÉcolePlus</h1><p>Configurons votre établissement. Cela prend 2 minutes et tout reste modifiable ensuite.</p></div><div class="r" style="align-items:flex-start"><div style="width:100%;max-width:460px;margin:auto"><div class="pills">' +
    SETUP.map((w, i) => '<span class="pill ' + (i === st0.step ? 'on' : '') + '">' + (i + 1) + ' ' + w[0] + '</span>').join('') + '</div><h2>' + st[0] + '</h2>' + body + '<p class="red">' + esc(ui.msg) + '</p><p>' +
    (st0.step ? '<button class="btn alt" data-act="sprev">← Retour</button> ' : '') + (st0.step < SETUP.length - 1 ? '<button class="btn" data-act="snext">Continuer →</button>' : '<button class="btn" data-act="sfinish">Terminer la configuration</button>') + '</p></div></div></div>';
}
function applyCfg() {
  FRAIS = (db.annee && +db.annee.frais) || 0; MAT = db.matieres || [];
  if (!db.classes.find((c) => c.id === ui.classe)) ui.classe = (db.classes[0] || {}).id || '';
  if (!MAT.find((m) => m[0] === ui.matiere)) ui.matiere = (MAT[0] || [])[0] || '';
}
function persist() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* ignore */ } }
let syncTimer = null;
function save() { db.maj = Date.now(); db.dirty = true; persist(); clearTimeout(syncTimer); syncTimer = setTimeout(() => sync(true), 2000); }
let db = load(), session = null, view = '';
const ui = { classe: '', matiere: '', date: today(), q: '', sel: '', srv: null, sync: '', users: [], cf: {}, cRole: 'enseignant', csel: { eleves: [], classes: [] }, step: 0, pay: '', last: null, msg: '', setup: { step: 0, d: { type: 'Public', regime: 'Trimestres', annee: '2026–2027', mats: DEF_MATS } } };
const app = $('#app');
const AUTHK = 'ecoleplus:auth';
let auth = null;
try { auth = JSON.parse(localStorage.getItem(AUTHK)); } catch (e) { auth = null; }
function setAuth(a) { auth = a; try { if (a) localStorage.setItem(AUTHK, JSON.stringify(a)); else localStorage.removeItem(AUTHK); } catch (e) { /* ignore */ } }
const sessOf = (u) => ({ role: u.role, nom: u.nom, eleves: u.eleves || [], classes: u.classes || [] });
async function api(path, method, body) {
  const r = await fetch(path, { method: method || 'GET', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (auth ? auth.token : '') }, body: body ? JSON.stringify(body) : undefined });
  let j = {};
  try { j = await r.json(); } catch (e) { /* vide */ }
  return { ok: r.ok, status: r.status, j };
}
const clean = () => { const o = Object.assign({}, db); delete o.draft; delete o.dirty; delete o.owner; return o; };
const canWrite = () => !!auth && (auth.user.role === 'direction' || auth.user.role === 'enseignant');
function adopt(s) { const dr = db.draft; db = Object.assign(blank(), s.db); db.draft = dr; db.maj = s.maj; db.dirty = false; db.owner = auth.user.id; applyCfg(); persist(); }
let syncing = false;
async function sync(quiet) {
  if (!auth || syncing) return;
  if (!navigator.onLine) { ui.sync = 'Hors ligne : synchronisation dès le retour du réseau.'; if (!quiet) render(); return; }
  syncing = true;
  let changed = !quiet;
  try {
    if (db.dirty && canWrite()) {
      const p = await api('/api/push', 'POST', { maj: db.maj || 0, db: clean() });
      if (p.ok) { db.maj = p.j.maj; db.dirty = false; persist(); ui.sync = '✓ Envoyé à ' + new Date().toLocaleTimeString('fr-FR'); }
      else if (p.status === 409) { db.dirty = false; ui.sync = 'Conflit : la version du serveur a été reprise.'; }
      else if (p.status === 401) throw 401;
      else ui.sync = 'Échec de l’envoi (' + p.status + ').';
    }
    if (!db.dirty) {
      const r = await api('/api/pull');
      if (r.status === 401) throw 401;
      if (r.ok && r.j.db && (r.j.maj !== db.maj || db.owner !== auth.user.id)) { adopt(r.j); changed = true; ui.sync = '✓ À jour à ' + new Date().toLocaleTimeString('fr-FR'); }
    }
  } catch (e) {
    if (e === 401) { setAuth(null); session = null; ui.msg = 'Session expirée : reconnecte-toi.'; changed = true; } else ui.sync = 'Serveur injoignable (hors ligne ?).';
  }
  syncing = false;
  if (changed) render();
}
async function doLogin(id, pw) {
  ui.msg = 'Connexion…'; render();
  try {
    const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, pw }) });
    const j = await r.json();
    if (!r.ok) { ui.msg = j.error || 'Erreur de connexion'; render(); return; }
    if (db.owner && db.owner !== j.user.id) { db = blank(); persist(); }
    setAuth({ token: j.token, user: j.user }); session = sessOf(j.user); view = ''; ui.msg = ''; ui.sync = '';
    await sync(false);
  } catch (e) { ui.msg = 'Connexion impossible : vérifie ta connexion internet.'; render(); }
}
async function finishSetup() {
  const err = checkSetup(5);
  if (err) { ui.msg = err; render(); return; }
  const d = ui.setup.d, b = buildDb(d);
  ui.msg = 'Création de l’établissement…'; render();
  try {
    const r = await fetch('/api/setup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ db: b, compte: { nom: d.dnom.trim(), id: d.did.trim(), pw: d.dpw } }) });
    const j = await r.json();
    if (!r.ok) { ui.msg = j.error || 'Erreur'; render(); return; }
    setAuth({ token: j.token, user: j.user }); db = b; db.owner = j.user.id; db.dirty = false; applyCfg(); persist();
    session = sessOf(j.user); view = ''; ui.msg = ''; ui.setup = null; render();
  } catch (e) { ui.msg = 'Connexion internet nécessaire pour créer l’établissement.'; render(); }
}
async function logout() {
  try { if (db.dirty && canWrite()) await sync(true); if (auth) await api('/api/logout', 'POST'); } catch (e) { /* hors ligne */ }
  setAuth(null); session = null; view = ''; render();
}
async function doReset() {
  try {
    const r = await api('/api/reset', 'POST');
    if (!r.ok) { ui.msg = r.j.error || 'Échec de la remise à zéro.'; render(); return; }
  } catch (e) { ui.msg = 'Connexion internet nécessaire pour tout effacer.'; render(); return; }
  setAuth(null); db = blank(); persist(); session = null; ui.confirm = false; ui.srv = { configured: false };
  ui.setup = { step: 0, d: { type: 'Public', regime: 'Trimestres', annee: '2026–2027', mats: DEF_MATS } }; applyCfg(); render();
}
async function loadUsers() { const r = await api('/api/users'); if (r.ok) ui.users = r.j.users; else ui.msg = r.j.error || 'Erreur'; render(); }
async function boot() {
  if (!db.etab && !auth) { try { const r = await fetch('/api/status'); ui.srv = r.ok ? await r.json() : { error: true }; } catch (e) { ui.srv = { error: true }; } }
  render();
  if (auth) sync(true);
}

const cls = (id) => db.classes.find((c) => c.id === id) || { nom: '?' };
const el = (id) => db.eleves.find((e) => e.id === id);
const full = (e) => e.prenom + ' ' + e.nom;
const paid = (id) => db.paiements.filter((p) => p.eleve === id).reduce((s, p) => s + p.montant, 0);
const note = (e, m) => { const v = db.notes[e + '|' + m]; return v === undefined ? '' : v; };
function moy(e) { let t = 0, c = 0; MAT.forEach((m) => { const v = note(e, m[0]); if (v !== '') { t += v * m[2]; c += m[2]; } }); return c ? t / c : null; }
const moyTxt = (e) => { const m = moy(e); return m === null ? '–' : (Math.round(m * 10 + 1e-9) / 10).toFixed(1).replace('.', ','); };
function presPct(e) { const p = db.presences.filter((x) => x.eleve === e); return p.length ? Math.round(100 * p.filter((x) => x.statut !== 'A').length / p.length) + ' %' : '–'; }
const mine = () => (session.role === 'parent' || session.role === 'eleve' ? db.eleves.filter((e) => session.eleves.includes(e.id)) : db.eleves);
const opts = (list, sel, f) => list.map((x) => '<option value="' + f(x)[0] + '"' + (f(x)[0] === sel ? ' selected' : '') + '>' + esc(f(x)[1]) + '</option>').join('');
const clsOpts = (sel) => opts(db.classes, sel, (c) => [c.id, c.nom]);
const stat = (big, label, extra, cl) => '<div class="card ' + (cl || '') + '"><div class="big">' + big + '</div><b>' + label + '</b><div class="mute">' + (extra || '') + '</div></div>';
const classEleves = () => db.eleves.filter((e) => e.classe === ui.classe);
const statut = (id) => { const p = paid(id); return p >= FRAIS ? 'Soldé' : p === 0 ? 'En retard' : 'Partiel'; };

const V = {
  dashboard() {
    const enc = db.paiements.reduce((s, p) => s + p.montant, 0), att = db.eleves.length * FRAIS;
    const tp = db.presences.filter((p) => p.date === today()), pr = tp.length ? Math.round(100 * tp.filter((p) => p.statut !== 'A').length / tp.length) + ' %' : '–';
    const rec = db.paiements.slice(-4).reverse().map((p) => '<tr><td>Paiement de ' + fmt(p.montant) + '</td><td>' + esc(full(el(p.eleve) || { prenom: '', nom: '' })) + '</td></tr>').join('');
    return '<div class="cards">' + stat(db.eleves.length, 'Élèves inscrits') + stat(pr, 'Présence aujourd’hui', tp.length + ' appels', 'hl') + stat(fmt(enc), 'Encaissés', 'sur ' + fmt(att) + ' attendus') + stat('<span class="red">' + fmt(att - enc) + '</span>', 'Impayés', db.eleves.filter((e) => paid(e.id) < FRAIS).length + ' familles') + '</div>' +
      '<div class="two"><div class="card"><h2>Activités récentes</h2><table>' + rec + '</table></div><div class="card"><h2>Raccourcis</h2><p><button class="btn" data-act="go" data-v="inscription">Nouvelle inscription</button></p><p><button class="btn alt" data-act="go" data-v="presences">Faire l’appel</button></p><p><button class="btn alt" data-act="go" data-v="encaisser">Encaisser un paiement</button></p><p><button class="btn alt" data-act="go" data-v="communication">Publier une annonce</button></p></div></div>';
  },
  accueil() {
    const r = session.role;
    if (r === 'direction') return V.dashboard();
    if (r === 'enseignant') {
      return '<div class="card"><h2>Bonjour, ' + esc(session.nom) + '</h2><p class="mute">Vos classes</p>' + (db.classes.length ? db.classes.map((c) => '<div class="item"><b>' + esc(c.nom) + '</b><div class="mute">' + db.eleves.filter((e) => e.classe === c.id).length + ' élèves</div></div>').join('') : '<p class="mute">Aucune classe ne vous est encore attribuée. Contactez la direction.</p>') + '<p><button class="btn" data-act="go" data-v="presences">Faire l’appel</button> <button class="btn alt" data-act="go" data-v="notes">Saisir les notes</button></p></div>';
    }
    const msg = db.messages.length ? db.messages[db.messages.length - 1] : null;
    const kids = mine().map((e) => '<div class="card"><h2>' + esc(full(e)) + '</h2><p class="mute">' + esc(cls(e.classe).nom) + '</p></div><div class="cards">' + stat(moyTxt(e.id) + ' / 20', 'Moyenne') + stat(presPct(e.id), 'Présence') + (r === 'parent' ? stat(fmt(Math.max(0, FRAIS - paid(e.id))), 'Solde', '', 'hl') : '') + '</div>').join('');
    return '<div class="card"><h2>Bonjour, ' + esc(session.nom) + '</h2></div>' + (kids || '<div class="card"><p class="mute">Aucun élève n’est lié à ce compte. Contactez la direction.</p></div>') + (msg ? '<div class="card"><h3>Message de l’école</h3><p><b>' + esc(msg.objet) + '</b><br>' + esc(msg.texte) + '</p></div>' : '');
  },
  eleves() {
    const q = ui.q.toLowerCase(), list = db.eleves.filter((e) => (full(e) + e.mat).toLowerCase().includes(q));
    const s = el(ui.sel) || list[0];
    const det = s ? '<h2>' + esc(full(s)) + '</h2><p class="mute">' + s.mat + ' · ' + cls(s.classe).nom + ' · Active</p><div class="two"><div><h3>Contacts</h3><p>' + esc(s.parent || '–') + '<br>' + esc(s.tel) + '<br>' + esc(s.adresse) + '</p></div><div><h3>Situation scolaire</h3><p>Présence : ' + presPct(s.id) + '<br>Moyenne : ' + moyTxt(s.id) + ' / 20<br>Solde : ' + fmt(FRAIS - paid(s.id)) + '</p></div></div><h3>Documents</h3><p>' + [['acte', 'Acte de naissance'], ['certif', 'Certificat de scolarité'], ['photo', 'Photo d’identité']].map((d) => (s.pieces.includes(d[0]) ? '✓ ' : '✗ ') + d[1]).join('<br>') + '</p><button class="btn alt sm" data-act="delel" data-e="' + s.id + '">' + (ui.confirmDel === s.id ? 'Cliquer encore pour supprimer' : 'Supprimer le dossier') + '</button>' : '';
    return '<div class="card row"><input placeholder="Rechercher par nom ou matricule" data-act="q" value="' + esc(ui.q) + '" style="flex:1"><button class="btn" data-act="go" data-v="inscription">Nouvelle inscription</button></div><div class="two" style="grid-template-columns:1fr 1.6fr"><div class="card"><h3>' + list.length + ' élèves</h3>' +
      list.map((e) => '<div class="item ' + (s && e.id === s.id ? 'on' : '') + '" data-act="sel" data-e="' + e.id + '"><b>' + esc(e.prenom + ' ' + e.nom.toUpperCase()) + '</b><div class="mute">' + cls(e.classe).nom + ' · Dossier ' + (e.pieces.length === 3 ? 'complet' : 'incomplet') + '</div></div>').join('') + '</div><div class="card">' + det + '</div></div>';
  },
  inscription() {
    const d = db.draft || (db.draft = { sexe: 'Féminin', classe: (db.classes[0] || {}).id || '', mode: 'Espèces' }), st = WIZ[ui.step];
    const pills = WIZ.map((w, i) => '<span class="pill ' + (i === ui.step ? 'on' : '') + '" data-act="step" data-n="' + i + '">' + (i + 1) + ' ' + w[0] + '</span>').join('');
    const f = st[1].map((x) => {
      const k = x[0], t = x[2], v = d[k] || '';
      if (t === 'chk') return '<label class="c"><input type="checkbox" data-d="' + k + '"' + (d[k] ? ' checked' : '') + '>' + x[1] + '</label>';
      const inp = t === 'classes' ? '<select data-d="' + k + '">' + clsOpts(v) + '</select>' : Array.isArray(t) ? '<select data-d="' + k + '">' + t.map((o) => '<option' + (o === v ? ' selected' : '') + '>' + o + '</option>').join('') + '</select>' : '<input data-d="' + k + '" type="' + (t || 'text') + '" value="' + esc(v) + '">';
      return '<label>' + x[1] + '</label>' + inp;
    }).join('');
    return '<div class="pills">' + pills + '</div><div class="two" style="grid-template-columns:2fr 1fr"><div class="card"><h2>' + st[0] + '</h2>' + f + '<p style="text-align:right">' + (ui.step ? '<button class="btn alt" data-act="step" data-n="' + (ui.step - 1) + '">← Retour</button> ' : '') + (ui.step < 4 ? '<button class="btn" data-act="step" data-n="' + (ui.step + 1) + '">Continuer →</button>' : '<button class="btn" data-act="finish">Valider l’inscription</button>') + '</p><p class="red">' + esc(ui.msg) + '</p></div>' +
      '<div class="card dark"><h3>Dossier en cours</h3><p><b>' + esc((d.prenom || '') + ' ' + (d.nom || '')) + '</b></p><p>Année ' + esc((db.annee || {}).libelle || '') + '<br>Matricule généré à validation</p><p class="mute">Brouillon enregistré automatiquement</p></div></div>';
  },
  presences() {
    const L = classEleves(), day = db.presences.filter((p) => p.date === ui.date);
    const get = (id) => (day.find((p) => p.eleve === id) || {}).statut || 'P';
    const n = (s) => L.filter((e) => get(e.id) === s).length, NM = { P: 'Présent', R: 'Retard', A: 'Absent' };
    return '<div class="row"><select data-act="ui" data-k="classe">' + clsOpts(ui.classe) + '</select><input type="date" data-act="ui" data-k="date" value="' + ui.date + '"><div class="card dark" style="margin:0;margin-left:auto"><b>' + n('P') + ' présents · ' + n('A') + ' absents · ' + n('R') + ' retard</b></div></div><p class="mute">Touchez un statut pour le modifier</p><div class="card"><table><tr><th>Élève</th><th>Statut</th></tr>' +
      L.map((e) => '<tr><td>' + esc(full(e)) + '</td><td><button class="btn sm" style="background:' + { P: 'var(--green)', R: 'var(--gold)', A: 'var(--red)' }[get(e.id)] + '" data-act="cycle" data-e="' + e.id + '">' + NM[get(e.id)] + '</button></td></tr>').join('') + '</table></div><button class="btn" data-act="valider">Valider l’appel</button> <span class="ok">' + esc(ui.msg) + '</span>';
  },
  classes() {
    const c = cls(ui.classe), add = session.role === 'direction' ? '<div class="card"><form data-form="classe" class="row"><input name="nom" placeholder="Nouvelle classe (ex. 6e, CM2, Tle C)" required style="flex:1"><button class="btn sm">Ajouter la classe</button></form></div>' : '';
    if (!db.classes.length) return add + '<p class="mute">Aucune classe.</p>';
    return add + '<div class="row"><select data-act="ui" data-k="classe">' + clsOpts(ui.classe) + '</select></div><div class="card"><h2>' + esc(c.nom) + '</h2><p class="mute">' + classEleves().length + ' élèves</p><table>' + classEleves().map((e) => '<tr><td>' + esc(full(e)) + '</td><td class="mute">' + esc(e.mat) + '</td></tr>').join('') + '</table></div>';
  },
  notes() {
    const L = classEleves(), vals = L.map((e) => note(e.id, ui.matiere)).filter((v) => v !== ''), m = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1).replace('.', ',') : '–';
    return '<div class="row"><select data-act="ui" data-k="classe">' + clsOpts(ui.classe) + '</select><select data-act="ui" data-k="matiere">' + opts(MAT, ui.matiere, (x) => [x[0], x[1] + ' (coef ' + x[2] + ')']) + '</select><b style="margin-left:auto">Moyenne de classe ' + m + ' / 20</b></div><div class="card"><table><tr><th>Élève</th><th>Note /20</th></tr>' +
      L.map((e) => '<tr><td>' + esc(full(e)) + '</td><td><input type="number" min="0" max="20" step="0.25" style="width:100px" data-act="note" data-e="' + e.id + '" value="' + note(e.id, ui.matiere) + '"></td></tr>').join('') + '</table></div><p class="mute">Les notes sont enregistrées dès la saisie.</p>';
  },
  bulletin() {
    return mine().map((e) => {
      const m = moy(e.id), dec = m === null ? '–' : m >= 14 ? 'Admis(e) · Félicitations' : m >= 10 ? 'Admis(e)' : 'Insuffisant';
      return '<div class="card"><div class="row" style="justify-content:space-between"><b>' + esc(db.etab.nom.toUpperCase()) + '</b><h2>BULLETIN DU 1er TRIMESTRE</h2></div><h1>' + esc(e.prenom + ' ' + e.nom.toUpperCase()) + '</h1><p class="mute">Classe : ' + cls(e.classe).nom + ' · Matricule : ' + e.mat + ' · Effectif : ' + db.eleves.filter((x) => x.classe === e.classe).length + '</p><table><tr><th>Matière</th><th>Coef.</th><th>Note</th></tr>' +
        MAT.map((x) => '<tr><td>' + x[1] + '</td><td>' + x[2] + '</td><td>' + (note(e.id, x[0]) === '' ? '–' : note(e.id, x[0]) + '/20') + '</td></tr>').join('') + '</table><div class="two"><div><h3>Moyenne générale</h3><div class="big ok">' + moyTxt(e.id) + ' / 20</div></div><div><h3>Décision du conseil</h3><div class="big ok" style="font-size:20px">' + dec + '</div></div></div><p class="mute" style="text-align:right">Le directeur — Signature et cachet</p></div>';
    }).join('');
  },
  finances() {
    const L = mine(), att = L.length * FRAIS, enc = L.reduce((s, e) => s + paid(e.id), 0), isD = session.role === 'direction';
    return '<div class="cards">' + stat(fmt(att), 'Attendu') + stat(fmt(enc), 'Encaissé') + stat('<span class="red">' + fmt(att - enc) + '</span>', 'Reste à payer') + '</div><div class="card"><table><tr><th>Élève</th><th>Dû</th><th>Payé</th><th>Reste</th><th>Statut</th>' + (isD ? '<th></th>' : '') + '</tr>' +
      L.map((e) => '<tr><td>' + esc(full(e)) + '</td><td>' + FRAIS.toLocaleString('fr-FR') + '</td><td>' + paid(e.id).toLocaleString('fr-FR') + '</td><td>' + Math.max(0, FRAIS - paid(e.id)).toLocaleString('fr-FR') + '</td><td class="' + (statut(e.id) === 'En retard' ? 'red' : '') + '">' + statut(e.id) + '</td>' + (isD ? '<td><button class="btn sm alt" data-act="enc" data-e="' + e.id + '">Encaisser</button></td>' : '') + '</tr>').join('') + '</table></div>';
  },
  encaisser() {
    const sel = ui.pay || (db.eleves[0] || {}).id, p = ui.last;
    const rec = p ? '<h2 style="text-align:center">REÇU DE PAIEMENT</h2><p class="mute" style="text-align:center">N° ' + p.rec + '</p><p>Élève<br><b>' + esc(full(el(p.eleve) || { prenom: 'Élève supprimé', nom: '' })) + '</b></p><p>Objet<br><b>Scolarité</b></p><p>Mode<br><b>' + p.mode + '</b></p><div class="big ok" style="text-align:center">TOTAL PAYÉ<br>' + fmt(p.montant) + '</div><p class="mute" style="text-align:center">Merci pour votre paiement</p>' : '<p class="mute">Le reçu apparaît ici après confirmation.</p>';
    return '<div class="two"><div class="card"><h2>Nouveau paiement</h2><form data-form="pay"><label>Élève</label><select name="eleve">' + opts(db.eleves, sel, (e) => [e.id, full(e) + ' · ' + cls(e.classe).nom]) + '</select><label>Montant reçu (FCFA)</label><input name="montant" type="number" min="1" required><label>Mode de paiement</label><select name="mode">' + MODES.map((m) => '<option>' + m + '</option>').join('') + '</select><p style="text-align:right"><button class="btn">Confirmer le paiement</button></p></form></div><div class="card">' + rec + '</div></div>';
  },
  communication() {
    return '<div class="two"><div class="card"><h2>Nouvelle annonce</h2><form data-form="msg"><label>Destinataires</label><select name="dest"><option>Tous les parents</option>' + db.classes.map((c) => '<option>Parents · Classe de ' + c.nom + '</option>').join('') + '</select><label>Objet</label><input name="objet" required><label>Message</label><textarea name="texte" rows="5" required></textarea><p style="text-align:right"><button class="btn">Programmer l’envoi</button></p></form></div><div class="card"><h2>Messages récents</h2>' +
      (db.messages.length ? db.messages.slice().reverse().map((m) => '<p><b>' + esc(m.objet) + '</b><br><span class="mute">' + m.date + ' · ' + esc(m.dest) + '</span></p>').join('') : '<p class="mute">Aucun message.</p>') + '<p class="mute">Les messages sont enregistrés dans l’app ; l’envoi SMS/WhatsApp reste à brancher.</p></div></div>';
  },
  rapports() {
    const enc = db.paiements.reduce((s, p) => s + p.montant, 0), all = db.presences.length, abs = db.presences.filter((p) => p.statut === 'A').length, ms = db.eleves.map((e) => moy(e.id)).filter((x) => x !== null);
    const bars = MODES.map((m) => { const t = db.paiements.filter((p) => p.mode === m).reduce((s, p) => s + p.montant, 0); return '<p>' + m + ' — ' + fmt(t) + '<div style="background:var(--green);height:10px;width:' + (enc ? Math.round(100 * t / enc) : 0) + '%"></div></p>'; }).join('');
    return '<div class="cards">' + stat(db.eleves.length + ' élèves', 'Effectif') + stat(ms.length ? (ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(1).replace('.', ',') + ' / 20' : '–', 'Moyenne générale') + stat(all ? (100 - Math.round(100 * abs / all)) + ' %' : '–', 'Assiduité globale') + stat('<span class="red">' + fmt(db.eleves.length * FRAIS - enc) + '</span>', 'Impayés à recouvrer') + '</div><div class="card"><h2>Recettes par mode de paiement</h2>' + bars + '</div>';
  },
  comptes() {
    const r = ui.cRole || 'enseignant', cf = ui.cf || {}, sel = ui.csel || { eleves: [], classes: [] };
    const links = r === 'enseignant' ? '<label>Classes attribuées</label>' + (db.classes.map((c) => '<label class="c"><input type="checkbox" name="cl" value="' + c.id + '"' + (sel.classes.includes(c.id) ? ' checked' : '') + '>' + esc(c.nom) + '</label>').join('') || '<p class="mute">Créez d’abord des classes.</p>')
      : r === 'parent' || r === 'eleve' ? '<label>' + (r === 'parent' ? 'Enfant(s) de ce parent' : 'Élève concerné') + '</label>' + (db.eleves.map((e) => '<label class="c"><input type="' + (r === 'parent' ? 'checkbox' : 'radio') + '" name="el" value="' + e.id + '"' + (sel.eleves.includes(e.id) ? ' checked' : '') + '>' + esc(full(e)) + ' · ' + esc(cls(e.classe).nom) + '</label>').join('') || '<p class="mute">Inscrivez d’abord des élèves.</p>') : '';
    const rows = ui.users.map((u) => '<tr><td><b>' + esc(u.nom) + '</b><div class="mute">' + esc(u.id) + '</div></td><td>' + esc(ROLE[u.role]) + '<div class="mute">' + esc(u.role === 'enseignant' ? u.classes.map((c) => cls(c).nom).join(', ') : u.eleves.map((i) => (el(i) ? full(el(i)) : '?')).join(', ')) + '</div></td><td><button class="btn sm alt" data-act="cedit" data-u="' + esc(u.id) + '">Modifier</button> <button class="btn sm alt" data-act="cdel" data-u="' + esc(u.id) + '">' + (ui.confirmU === u.id ? 'Confirmer' : 'Supprimer') + '</button></td></tr>').join('');
    return '<div class="two"><div class="card"><h2>Créer ou modifier un compte</h2><form data-form="compte"><label>Nom complet</label><input name="nom" required value="' + esc(cf.nom || '') + '"><label>Identifiant de connexion</label><input name="id" required autocomplete="off" value="' + esc(cf.id || '') + '"><label>Mot de passe (6 caractères min. ; vide = inchangé)</label><input name="pw" type="password" autocomplete="new-password"><label>Rôle</label><select data-act="crole">' + Object.keys(ROLE).map((k) => '<option value="' + k + '"' + (k === r ? ' selected' : '') + '>' + ROLE[k] + '</option>').join('') + '</select>' + links + '<p class="red">' + esc(ui.msg) + '</p><p style="text-align:right"><button class="btn">Enregistrer le compte</button></p></form></div><div class="card"><h2>Comptes</h2><table>' + (rows || '<tr><td class="mute">Aucun compte.</td></tr>') + '</table></div></div>';
  },
  parametres() {
    const E = db.etab, A = db.annee;
    return '<div class="card"><h2>Établissement</h2><p><b>' + esc(E.nom) + '</b> · ' + esc(E.type) + '<br>' + esc(E.ville) + (E.adresse ? ', ' + esc(E.adresse) : '') + '<br>' + esc(E.tel || '') + ' ' + esc(E.email || '') + '</p><p class="mute">Année ' + esc(A.libelle) + ' · ' + esc(A.regime) + ' · Scolarité ' + fmt(A.frais) + '<br>Cycles : ' + esc((db.cycles || []).join(', ') || '–') + '</p></div><div class="card"><h2>Synchronisation</h2><p class="mute">' + esc(ui.sync || 'Les données sont envoyées au serveur automatiquement.') + '</p><button class="btn" data-act="syncnow">Synchroniser maintenant</button></div><div class="card"><h2>Zone dangereuse</h2><p class="mute">Efface TOUTES les données de l’école (serveur et appareils) et les comptes, puis relance la configuration.</p><button class="btn alt" data-act="reset">' + (ui.confirm ? 'Cliquer encore pour tout effacer' : 'Tout effacer et reconfigurer') + '</button><p class="red">' + esc(ui.msg) + '</p></div>';
  }
};

function loginHtml(titre) {
  return '<div class="login"><div class="l"><div class="circ"></div><h1>L’école,<br>simplement.</h1><p>Une gestion fiable, même lorsque la connexion ne l’est pas.</p></div><div class="r"><form data-form="login"><h2>Bienvenue</h2><p class="mute">Connectez-vous à votre établissement</p><label>Établissement</label><input value="' + esc(titre) + '" readonly><label>Identifiant</label><input name="id" required autocomplete="username"><label>Mot de passe</label><input name="pw" type="password" required autocomplete="current-password"><p><button class="btn" style="width:100%">Connexion sécurisée</button></p><p class="red">' + esc(ui.msg) + '</p></form></div></div>';
}
function render() {
  if (!db.etab) {
    if (auth || ui.srv === null) { app.innerHTML = '<div class="page"><p class="mute">Chargement…</p></div>'; return; }
    if (ui.srv.error) { app.innerHTML = '<div class="page"><div class="card"><h2>Connexion internet requise</h2><p>Le premier lancement a besoin d’internet pour joindre le serveur de l’école.</p><button class="btn" data-act="retry">Réessayer</button></div></div>'; return; }
    app.innerHTML = ui.srv.configured ? loginHtml(ui.srv.etab && ui.srv.etab.nom ? ui.srv.etab.nom + ' — ' + (ui.srv.etab.ville || '') : 'Votre établissement') : setupHtml();
    return;
  }
  if (!session) { app.innerHTML = loginHtml(db.etab.nom + ' — ' + db.etab.ville); return; }
  const nav = NAV[session.role];
  if (!nav.includes(view) && !['inscription', 'encaisser'].includes(view)) view = nav[0];
  app.innerHTML = '<div class="shell"><aside class="side"><div class="logo">ÉcolePlus</div><div class="sub">' + esc(db.etab.nom) + '<br>' + esc(db.etab.ville) + '</div>' + nav.map((v) => '<button data-act="go" data-v="' + v + '" class="' + (v === view ? 'on' : '') + '">' + LBL[v] + '</button>').join('') + '</aside><div class="main"><div class="top"><h1>' + LBL[view] + '</h1><button class="who" data-act="logout" title="Se déconnecter">' + ROLE[session.role].slice(0, 2).toUpperCase() + ' ⏻</button></div><div class="page">' + V[view]() + '</div></div></div>';
}

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-act]');
  if (!t) return;
  const a = t.dataset.act, e = t.dataset.e;
  if (['ui', 'q', 'note', 'crole'].includes(a)) return;
  ui.msg = ''; if (a !== 'reset') ui.confirm = false;
  if (a !== 'delel') ui.confirmDel = null;
  if (a !== 'cdel') ui.confirmU = null;
  if (a === 'go') { view = t.dataset.v; if (view === 'inscription') ui.step = 0; if (view === 'comptes') loadUsers(); }
  else if (a === 'logout') { logout(); return; }
  else if (a === 'sel') ui.sel = e;
  else if (a === 'delel') {
    if (ui.confirmDel !== e) ui.confirmDel = e;
    else {
      ui.confirmDel = null; db.eleves = db.eleves.filter((x) => x.id !== e); db.paiements = db.paiements.filter((x) => x.eleve !== e); db.presences = db.presences.filter((x) => x.eleve !== e);
      Object.keys(db.notes).forEach((k) => { if (k.split('|')[0] === e) delete db.notes[k]; });
      save();
    }
  }
  else if (a === 'enc') { ui.pay = e; ui.last = null; view = 'encaisser'; }
  else if (a === 'step') ui.step = +t.dataset.n;
  else if (a === 'cycle') {
    let p = db.presences.find((x) => x.date === ui.date && x.eleve === e);
    if (!p) { p = { date: ui.date, eleve: e, statut: 'P' }; db.presences.push(p); }
    p.statut = { P: 'R', R: 'A', A: 'P' }[p.statut]; save();
  } else if (a === 'valider') {
    classEleves().forEach((x) => { if (!db.presences.find((p) => p.date === ui.date && p.eleve === x.id)) db.presences.push({ date: ui.date, eleve: x.id, statut: 'P' }); });
    save(); ui.msg = '✓ Appel validé';
  } else if (a === 'finish') {
    const d = db.draft || {};
    if (!d.nom || !d.prenom) { ui.msg = 'Nom et prénom obligatoires (étape Identité).'; }
    else if (!d.classe) { ui.msg = 'Aucune classe : ajoute-en une dans Classes.'; }
    else {
      db.seq += 1;
      const id = 'e' + db.seq, pieces = ['acte', 'certif', 'photo'].filter((k) => d[k]);
      db.eleves.push({ id, nom: d.nom.trim(), prenom: d.prenom.trim(), sexe: d.sexe, naiss: d.naiss, lieu: d.lieu, classe: d.classe, mat: 'EP-' + (db.annee.libelle || '2026').slice(2, 4) + '-' + String(db.seq).padStart(4, '0'), parent: d.parent || '', tel: d.tel || '', adresse: d.adresse || '', pieces });
      if (+d.acompte > 0) db.paiements.push({ id: 'p' + db.seq, eleve: id, montant: +d.acompte, mode: d.mode, date: today(), rec: 'REC-' + (db.annee.libelle || '2026').slice(0, 4) + '-' + String(db.seq).padStart(5, '0') });
      db.draft = null; ui.sel = id; view = 'eleves'; save();
    }
  } else if (a === 'snext') {
    const err = checkSetup(ui.setup.step), d = ui.setup.d;
    if (err) ui.msg = err; else { ui.setup.step += 1; if (ui.setup.step === 3 && !d.classes) d.classes = CYC.filter((c) => d[c[0]]).flatMap((c) => c[2]).join('\n'); }
  } else if (a === 'sprev') { ui.setup.step -= 1;
  } else if (a === 'sfinish') { finishSetup(); return;
  } else if (a === 'syncnow') { ui.sync = 'Synchronisation…'; sync(false);
  } else if (a === 'retry') { ui.srv = null; boot();
  } else if (a === 'cedit') {
    const u = ui.users.find((v) => v.id === t.dataset.u);
    if (u) { ui.cf = { nom: u.nom, id: u.id }; ui.cRole = u.role; ui.csel = { eleves: u.eleves.slice(), classes: u.classes.slice() }; }
  } else if (a === 'cdel') {
    if (ui.confirmU !== t.dataset.u) ui.confirmU = t.dataset.u;
    else { ui.confirmU = null; api('/api/users/delete', 'POST', { id: t.dataset.u }).then((r) => { if (!r.ok) ui.msg = r.j.error || 'Erreur'; return loadUsers(); }); return; }
  } else if (a === 'reset') {
    if (!ui.confirm) ui.confirm = true; else { doReset(); return; }
  }
  render();
});
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.dataset.act === 'q') { ui.q = t.value; render(); const i = $('[data-act=q]'); if (i) { i.focus(); i.setSelectionRange(t.value.length, t.value.length); } }
});
document.addEventListener('change', (ev) => {
  const t = ev.target, a = t.dataset.act;
  if (t.dataset.s) { ui.setup.d[t.dataset.s] = t.type === 'checkbox' ? t.checked : t.value; }
  else if (t.dataset.d) { if (!db.draft) db.draft = {}; db.draft[t.dataset.d] = t.type === 'checkbox' ? t.checked : t.value; save(); if (t.dataset.d === 'nom' || t.dataset.d === 'prenom') render(); }
  else if (a === 'ui') { ui[t.dataset.k] = t.value; render(); }
  else if (a === 'crole') { const f = t.form; ui.cf = { nom: f.elements.nom.value, id: f.elements.id.value }; ui.cRole = t.value; ui.csel = { eleves: [], classes: [] }; render(); }
  else if (a === 'note') {
    const k = t.dataset.e + '|' + ui.matiere;
    const nv = parseFloat(t.value);
    if (t.value === '' || isNaN(nv)) delete db.notes[k]; else db.notes[k] = Math.min(20, Math.max(0, nv));
    save();
  }
});
document.addEventListener('submit', (ev) => {
  const f = ev.target, k = f.dataset.form;
  if (!k) return;
  ev.preventDefault();
  const x = f.elements;
  if (k === 'login') {
    doLogin(x.id.value, x.pw.value); return;
  } else if (k === 'compte') {
    const role = ui.cRole || 'enseignant', eleves = [...f.querySelectorAll('[name=el]:checked')].map((i) => i.value), classes = [...f.querySelectorAll('[name=cl]:checked')].map((i) => i.value);
    if ((role === 'parent' || role === 'eleve') && !eleves.length) { ui.msg = 'Choisissez au moins un élève.'; render(); return; }
    api('/api/users', 'POST', { nom: x.nom.value, id: x.id.value, pw: x.pw.value, role, eleves, classes }).then((r) => { if (r.ok) { ui.cf = {}; ui.csel = { eleves: [], classes: [] }; ui.msg = 'Compte enregistré.'; return loadUsers(); } ui.msg = r.j.error || 'Erreur'; render(); });
    return;
  } else if (k === 'pay') {
    if (!x.eleve.value) return;
    db.seq += 1;
    ui.last = { id: 'p' + db.seq, eleve: x.eleve.value, montant: parseInt(x.montant.value, 10), mode: x.mode.value, date: today(), rec: 'REC-' + (db.annee.libelle || '2026').slice(0, 4) + '-' + String(db.seq).padStart(5, '0') };
    db.paiements.push(ui.last); ui.pay = x.eleve.value; save();
  } else if (k === 'classe') { db.seq += 1; db.classes.push({ id: 'c' + db.seq, nom: x.nom.value.trim() }); applyCfg(); save();
  } else if (k === 'msg') { db.messages.push({ dest: x.dest.value, objet: x.objet.value, texte: x.texte.value, date: today() }); save(); }
  render();
});
window.addEventListener('online', () => sync(true));
applyCfg();
if (auth) session = sessOf(auth.user);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* ignore */ });
boot();

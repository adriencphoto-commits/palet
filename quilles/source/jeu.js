/* ============================================================
   JEU : réglages, déroulé d'une partie, adversaires, jeu en ligne,
   lancer à la manette en AR, lancer au doigt ou à la souris.
   ============================================================ */
const OPTIONS = [
  { k: 'level', label: 'Adversaire', v: [[0, 'Aino', 'lance au petit bonheur'], [1, 'Eero', 'vise le tas'], [2, 'Helmi', 'sait compter jusqu’à 50'], [3, 'Urho', 'rate rarement']], partie: true },
  { k: 'dist', label: 'Distance des quilles', v: [[2, '2 m'], [2.5, '2,5 m'], [3, '3 m'], [3.5, '3,5 m'], [4, '4 m']], partie: true },
  { k: 'trois', label: 'Après trois lancers ratés de suite', v: [['perd', 'Éliminé'], ['zero', 'Retour à zéro']], partie: true },
  { k: 'aide', label: 'Aide au lancer', v: [[2, 'Forte'], [1, 'Légère'], [0, 'Aucune']] },
  { k: 'force', label: 'Force du bras', v: [[1, 'Réelle'], [1.3, 'Aidée'], [1.7, 'Petit geste']], xr: true },
  { k: 'fond', label: 'Place derrière les quilles', v: [[0.8, '0,8 m'], [1.2, '1,2 m'], [2, '2 m']], xr: true },
  { k: 'large', label: 'Largeur du terrain', v: [[0.75, '1,5 m'], [1.1, '2,2 m'], [1.6, '3,2 m']], xr: true },
  { k: 'gfx', label: 'Affichage', v: [['auto', 'Auto'], ['fluide', 'Fluide'], ['beau', 'Beau']] },
  { k: 'sound', label: 'Son', v: [[true, 'Oui'], [false, 'Non']] },
];
const VERSION = +'@V@' || 1, cfg = { level: 1, dist: 3, trois: 'perd', aide: 2, force: 1.3, fond: 1.2, large: 1.1, gfx: 'auto', sound: true, record: 0 };
const garde = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }, relis = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
{ const s = relis('quilles-ar') || {}; for (const o of OPTIONS) if (o.v.some(v => v[0] === s[o.k])) cfg[o.k] = s[o.k]; if (s.record > 0) cfg.record = s.record | 0; }

const $ = id => document.getElementById(id), V3 = BABYLON.Vector3, Q4 = BABYLON.Quaternion, CALME = matchMedia('(prefers-reduced-motion:reduce)');
const canvas = $('vue'), DPR = window.devicePixelRatio || 1, BASE = 1 / Math.min(matchMedia('(pointer:coarse)').matches ? 1.7 : 2, DPR), CIEL = new BABYLON.Color4(0.62, 0.78, 0.87, 1);
const engine = new BABYLON.Engine(canvas, true, { alpha: true, stencil: false, audioEngine: false, xrCompatible: true }); engine.setHardwareScalingLevel(BASE);
const scene = new BABYLON.Scene(engine); scene.useRightHandedSystem = true; scene.clearColor = CIEL; scene.skipPointerMovePicking = true;
const cam = new BABYLON.TargetCamera('cam', new V3(1, 1.2, -2.5), scene); cam.minZ = 0.05; cam.maxZ = 900; cam.fov = 0.8;
const D = batir(scene), snd = new Son(), net = new Net('ludaro-quilles-v1-', 'quilles-table', 'quilles');
const equipe = ['aino', 'eero', 'helmi', 'urho'].map(q => { const p = personne(scene, q, D.mP, D.piste); p.o = D.plat('og', D.mOmbre, 1, 1); p.o.visibility = 0.75; p.o.setEnabled(true); for (const m of p.n.getChildMeshes()) { D.portent.push(m); m.receiveShadows = false; } return p; });

let state = 'accueil', mode = 'solo', xrOn = false, xr = null, vue = 'accueil', avant = 'accueil', arOk = false, ardoiseSale = true, msg = null, hudSale = true;
// P.s : scores, P.r : lancers ratés de suite, P.n : numéro du lancer, P.c : quille visée
const monde = new Monde(cfg.dist), P = { s: [0, 0], r: [0, 0], n: 0, tour: 0, ouvre: 0, phase: 'idle', c: null, t: 0, attente: 0, gagnant: -1, pourquoi: '', nb: [0, 0], best: 0, T: [], bouge: null, decal: null, dernier: null };
const essai = () => mode === 'essai', humain = e => e === 0, ami = () => mode === 'ligne', amiNom = () => net.autre.nom || 'ton ami', reste = e => 50 - P.s[e];

/* ---------- quilles et bâton : corps physique et objet ---------- */
const OR = BABYLON.Color3.FromHexString(COUL.soleil); for (const c of monde.L) { c.o = D.forme(c); c.o.overlayColor = OR; c.o.overlayAlpha = 0.42; c.vu = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, on: false }; }
const baton = monde.b, viseur = D.plat('viseur', D.mAnn, 1, 1), mire = D.plat('mire', D.mAnn, 0.07, 0.07);
const montre = (c, x, y, z, q) => { const v = c.vu; v.x = x; v.y = y; v.z = z; v.nx = 2 * (q[0] * q[1] - q[3] * q[2]); v.ny = 1 - 2 * (q[0] * q[0] + q[2] * q[2]); v.nz = 2 * (q[1] * q[2] + q[3] * q[0]); v.on = true; c.o.setEnabled(true); c.o.position.set(x, y, z); c.o.rotationQuaternion.set(q[0], q[1], q[2], q[3]); };
const vers = (q, t) => { const s = q[3] < 0 ? -1 : 1, a = [q[0] * s * (1 - t), q[1] * s * (1 - t), q[2] * s * (1 - t), q[3] * s * (1 - t) + t], l = 1 / Math.hypot(...a); return a.map(v => v * l); }; // de q vers debout
const main = { p: [0, 1, 0], q: [0, 0, -Math.SQRT1_2, Math.SQRT1_2], on: false };
function montrer(now) {
  const lev = P.phase === 'releve' ? lisse(0, 0.75, P.t) : 0;
  for (const c of monde.q) { const r = lev && P.bouge && P.bouge.find(b => b[0] === c); if (r) { const q = vers(c.q, lev), ny = 1 - 2 * (q[0] * q[0] + q[2] * q[2]), y = Math.max(0, ny) * c.bas + c.R * Math.sqrt(Math.max(0, 1 - ny * ny)); montre(c, c.x + (r[1] - c.x) * lev, y, c.z + (r[2] - c.z) * lev, q); } else montre(c, c.x, c.y, c.z, c.q); }
  if (main.on) montre(baton, ...main.p, main.q); else if (baton.actif && P.phase !== 'releve') { const k = P.decal ? 1 - lisse(0, 0.38, P.t) : 0; montre(baton, baton.x + (k ? P.decal[0] * k : 0), baton.y + (k ? P.decal[1] * k : 0), baton.z + (k ? P.decal[2] * k : 0), baton.q); } else { baton.o.setEnabled(false); baton.vu.on = false; }
  const pls = 1 + Math.sin(now / 170) * 0.05; for (const c of monde.q) c.o.renderOverlay = P.phase === 'compte' && P.T.includes(c.num);
  const vis = P.c && (P.phase === 'attente') && state === 'jeu' && (!xrOn || cfg.aide > 0); viseur.setEnabled(!!vis); if (vis) { viseur.position.set(P.c.x, 0.004, P.c.z); viseur.scaling.setAll(0.112 * pls); }
  D.ombrager(monde.L);
}

/* ---------- réglages, messages ---------- */
const terrainIci = () => xrOn ? { dist: cfg.dist, large: cfg.large, fond: cfg.fond } : { dist: cfg.dist, large: TERRAIN.large, fond: -TERRAIN.bout - cfg.dist };
function poserTerrain(t) { t = t || (ami() && P.terrain) || terrainIci(); monde.dist = t.dist; monde.large = t.large; monde.fond = t.fond; const petit = t.large < TERRAIN.large - 0.01 || t.fond < -TERRAIN.bout - t.dist - 0.01; D.cadrer(t.large, -(t.dist + t.fond), 0.02, xrOn || petit, state === 'placement' ? 0.85 : xrOn ? 0.28 : 0.45); D.monde.setEnabled(!xrOn); }
function apply() { snd.on = cfg.sound; snd.ambiance(cfg.sound ? snd.fond : 0); garde('quilles-ar', cfg); }
function setOpt(k, v) { cfg[k] = v; const joue = P.phase !== 'idle' && P.phase !== 'fini' && state !== 'accueil' && !ami(); poserTerrain(); if (k === 'dist' && joue) nouvelle(); else if (P.phase === 'idle' && k === 'dist') monde.former(); else if ((k === 'fond' || k === 'large') && joue) serrer(); apply(); if (k === 'gfx') startQuality(); if (k === 'level') placerGens(); drawDom(); if (panel.kind) dessiner(); ardoiseSale = true; }
function serrer() { const W = monde.large - 0.1, zf = -(monde.dist + monde.fond) + 0.1; if (P.phase === 'attente' || P.phase === 'bot') for (const c of monde.q) if (Math.abs(c.x) > W || c.z < zf) { c.x = borne(c.x, -W, W); c.z = Math.max(c.z, zf); c.nx = 0.5; c.ny = 0.9; } for (const [c, x, z] of monde.relever()) c.debout(x, z); }
const PLACES = [[-2.75, -5.2, 1], [2.55, -4.9, -1], [2.9, -6.0, -1], [-2.65, -6.35, 1]];
const rival = () => mode === 'solo' ? equipe[cfg.level] : ami() ? equipe[net.host ? 2 : 1] : null;
function placerGens() {
  for (const [k, p] of equipe.entries()) { if (p.direct) Gestes.lacher(p); Gestes.coiffer(p, ami() && net.on && rival() === p ? net.autre : null); const joue = rival() === p && state !== 'accueil', on = joue || !xrOn; p.joue = joue; p.n.setEnabled(on); p.o.setEnabled(on); if (joue) { p.x = -0.95; p.z = 0.16; p.a = -0.10; } else { const [x, z] = PLACES[k]; p.x = x; p.z = z; p.a = Math.atan2(-(0 - x), -(-1.5 - z)); } p.n.position.set(p.x, 0, p.z); p.n.rotation.y = p.a; const t = GENS[p.qui].taille; p.o.position.set(p.x - 0.06 * t, 0.0035, p.z - 0.03 * t); p.o.scaling.set(0.72 * t, 1, 0.64 * t); }
  if (state !== 'placement') D.refaireOmbres();
}
const say = (t, sub = '', d = 1.9) => { msg = { t, sub, until: performance.now() + d * 1000 }; ardoiseSale = true; const a = $('annonce'); a.textContent = t; if (sub) { const e = document.createElement('small'); e.textContent = sub; a.append(e); } a.classList.add('on'); clearTimeout(say.h); say.h = setTimeout(() => a.classList.remove('on'), d * 1000); };
const taire = () => { msg = null; $('annonce').classList.remove('on'); ardoiseSale = true; };
const NOMS = () => ['Toi', ami() ? net.nom : OPTIONS[0].v[cfg.level][1]];
const REPLIQUES = [
  { bien: ['Regarde, regarde !', 'J’ai même pas visé'], rate: ['Il est lourd, ce bout de bois', 'C’est le vent !'], battu: ['On refait, on refait ?', 'Pas grave, je suis petite', 'Tu m’apprends ce lancer ?'], gagne: ['J’ai gagné, et j’ai huit ans', 'Je vais le dire à tout le monde', 'Tu pleures pas, hein ?'] },
  { bien: ['Dans le tas !', 'Ça, c’est du bois qui chante'], rate: ['Pff, trop fort', 'La quille a bougé, non ?'], battu: ['Bien joué. Un café ?', 'Je te devais bien ça', 'Le bâton n’en faisait qu’à sa tête'], gagne: ['Une revanche avant le sauna ?', 'Ça, c’est du beau bois', 'Allez, à table'] },
  { bien: ['Comme prévu', 'Je compte, moi'], rate: ['Tiens, erreur de calcul', 'Ça ne change rien à mon plan'], battu: ['Il fallait la 12, je le savais', 'Je vais refaire mes calculs', 'Une chance sur trente, bravo'], gagne: ['Cinquante, pile', 'C’était écrit au quinzième point', 'Les chiffres ne mentent pas'] },
  { bien: ['Hm.', 'Soixante étés de pratique'], rate: ['Le soleil est bas', 'Hm. Bon.'], battu: ['Toi, tu reviendras', 'Hm. Joli bras', 'Le lac t’a aidé'], gagne: ['Le lac est calme, moi aussi', 'Patience, jeunesse', 'Hm. Voilà'] },
];
const replique = (k, p = 0.45) => { if (mode !== 'solo' || Math.random() > p) return ''; const l = REPLIQUES[cfg.level][k]; return `« ${l[Math.floor(Math.random() * l.length)]} »`; };

/* ============================================================
   DÉROULÉ : viser, lancer, compter, relever
   ============================================================ */
const aLancer = () => state === 'jeu' && P.phase === 'attente';
const milieu = () => { let x = 0, z = 0; for (const c of monde.q) { x += c.x / 12; z += c.z / 12; } return [x, z]; };
function conseilQuille() { // la quille proposée : celle qui finit la partie, sinon le cœur du tas ou la plus forte utile
  const R = reste(P.tour), q = monde.q; if (R <= 12) return q[R - 1]; const seul = c => q.filter(d => d !== c && Math.hypot(d.x - c.x, d.z - c.z) < 0.16).length, L = q.slice().sort((a, b) => seul(b) - seul(a)); if (seul(L[0]) >= 4) { const m = milieu(); return q.slice().sort((a, b) => Math.hypot(a.x - m[0], a.z - m[1]) - Math.hypot(b.x - m[0], b.z - m[1]))[0]; } return q.slice().sort((a, b) => b.num - a.num)[0];
}
function nouvelle(qui = 0) { Verdict.raz(); P.s = [0, 0]; P.r = [0, 0]; P.nb = [0, 0]; P.best = 0; P.n = 0; P.gagnant = -1; P.tour = essai() ? 0 : qui; P.dernier = null; recu.clear(); attendu.clear(); poserTerrain(); monde.former(); donner(); }
function donner() { // au joueur du tour de lancer
  P.t = 0; P.T = []; P.bouge = null; P.decal = null; baton.actif = false; bot.plan = null; bot.vide(); flat.id = null; P.photo = photo(); const moi = humain(P.tour); P.phase = moi ? 'attente' : 'bot'; main.on = true; hudSale = ardoiseSale = true;
  if (moi) { P.c = conseilQuille(); main.p = pointMain(); main.q = tenue(flat.pointe); conseiller(); if (P.r[0] === 2) say('Dernière chance', cfg.trois === 'perd' ? 'un troisième raté et tu es éliminé' : 'un troisième raté et tu repars de zéro', 1.7); else if (reste(0) <= 12) say(`La ${reste(0)} pour gagner`, '', 1.4); }
  if (ami()) { net.garder(); const a = P.dernier; if (a && a.n === P.n && moi) { P.dernier = null; } }
}
function lancer(p, q, v, w, decal) {
  if (humain(P.tour) && ami()) { P.dernier = { k: 'lancer', n: P.n, p, q, v, w }; net.tell(P.dernier); }
  P.ecart = null; if (humain(P.tour) && P.c) { const c = chute(p, v, 0.075); if (c) P.ecart = [c.x - P.c.x, c.z - P.c.z]; }
  main.on = false; P.decal = decal || null; P.phase = 'vol'; P.t = 0; P.nb[P.tour]++; monde.lancer(p, q, v, w); snd.souffle(mondeV(...p)); hudSale = ardoiseSale = true; $('conseil').hidden = true;
}
const manque = () => { const e = P.ecart; return !e ? 'aucune quille couchée' : e[1] > 0.22 ? 'trop court' : e[1] < -0.30 ? 'trop long' : e[0] < -0.09 ? 'trop à gauche' : e[0] > 0.09 ? 'trop à droite' : 'aucune quille couchée'; };
function compter() { // tout est immobile
  const e = P.tour, moi = humain(e), T = monde.tombees(), n = pointsDe(T), s0 = P.s[e]; P.T = T; P.t = 0; P.phase = 'compte'; hudSale = ardoiseSale = true; let t, s = '', fin = false, d = 1.9;
  if (!n) { P.r[e]++; t = 'Raté'; if (P.r[e] >= 3) { if (cfg2('trois') === 'perd' && !essai()) { fin = true; t = 'Trois ratés de suite'; s = moi ? 'tu es éliminé' : `${NOMS()[1]} est éliminé${['aino', 'helmi'].includes(rival().qui) && !ami() ? 'e' : ''}`; P.gagnant = e ^ 1; P.pourquoi = 'trois'; } else { P.r[e] = 0; P.s[e] = 0; t = 'Trois ratés de suite'; s = 'retour à zéro'; } } else s = moi ? (P.r[e] === 2 ? 'encore un et c’est fini' : manque()) : replique('rate', 0.7); if (P.r[e] === 2 && moi && (cfg2('trois') === 'zero' || essai())) s = 'encore un et tu repars de zéro'; }
  else {
    P.r[e] = 0; P.s[e] = apresScore(s0, n); P.best = moi ? Math.max(P.best, n) : P.best; t = T.length > 1 ? `${T.length} quilles` : `La ${n} toute seule`; const pts = `${n} point${n > 1 ? 's' : ''}`;
    if (P.s[e] === 50) { fin = true; P.gagnant = e; P.pourquoi = '50'; t = '50 pile !'; d = 2.6; s = moi ? 'c’est gagné' : ''; } else if (s0 + n > 50) { t = `${s0 + n}, c’est trop`; s = 'retour à 25'; } else s = moi || ami() ? pts : replique('bien', 0.45) || pts;
    if (moi || ami()) { snd.point(Math.min(6, 1 + Math.round(n / 2))); } if (n >= 7 || fin) { foule(fin ? 2 : 0.8); snd.bravo(mondeV(0, 1, -5), fin ? 50 : 20); }
  }
  say(t, s, d); P.attente = d - 0.15; P.fin = fin; P.bouge = monde.relever();
}
function relever() { P.phase = 'releve'; P.t = 0; if (P.bouge.length) snd.tick(false); }
function apres() {
  for (const [c, x, z] of P.bouge || []) c.debout(x, z); P.bouge = null; baton.actif = false; const moi = humain(P.tour);
  if (ami()) { if (moi) net.tell({ k: 'etat', n: P.n, s: P.s, r: P.r, q: monde.etat() }); else { const a = attendu.get(P.n); if (a) accorder(a); } }
  if (!essai()) Verdict.suivre(P.s[0], P.s[1]); if (P.fin) return finir(); if (!essai()) P.tour ^= 1; P.n++; donner();
}
const DEHORS = [{ normal: [[['hourra', 1.3]], [['dehors-bravo', 1.2]], [['hourra', 1], ['dehors-bravo', 0.8]]], serre: [[['hourra', 1.6], ['hourra', 1, 1.08]], [['hourra', 1.5], ['dehors-bravo', 1.1]]], large: [[['dehors-bravo', 1.2], ['hourra', 1]], [['dehors-bravo', 1.3]]] }, { normal: [[['dehors-oh', 1]], [['dehors-bravo', 0.7]]] }];
function finir() { P.phase = 'fini'; P.fin = false; const g = P.gagnant === 0, X = REPLIQUES[cfg.level]; Verdict.rendre({ d: g ? 0 : 1, moi: P.s[0], lui: P.s[1], genre: essai() ? 'record' : P.pourquoi === 'trois' ? 'normal' : '', dits: { normal: X[g ? 'battu' : 'gagne'] }, sansDit: mode !== 'solo' }); if (essai() && (!cfg.record || P.nb[0] < cfg.record)) { P.neuf = cfg.record > 0; cfg.record = P.nb[0]; apply(); } else P.neuf = false; snd.final(g); Fete.lancer({ jeu: 'quilles', gagne: g, son: cfg.sound, xr: xrOn, scene, devant: 0.75, taille: 0.3 }); if (snd.ok) setTimeout(() => { if (!Verdict.salle(Verdict.par(snd, () => snd.lieu(mondeV(0, 1, -5))), DEHORS) && g) snd.bravo(mondeV(0, 1, -5), 60); }, 500); if (g) foule(2); P.ouvre = P.s[0] <= P.s[1] ? 0 : 1; net.ici = false; net.oublier(); state = 'menu'; vue = 'pause'; main.on = false; taire(); drawDom(); if (xrOn) showPanel('menu'); }

/* ============================================================
   EN LIGNE : on échange des lancers numérotés
   ============================================================ */
const recu = new Map(), attendu = new Map(), cfg2 = k => ami() && P.regles ? P.regles[k] : cfg[k]; let amiPret = false; net.ici = false;
const nb = (v, a, b) => Number.isFinite(v) ? borne(v, a, b) : 0, liste = (L, n, a, b) => Array.isArray(L) && L.length === n && L.every(Number.isFinite) ? L.map(v => borne(v, a, b)) : null, bonT = t => ({ dist: nb(t && t.dist, 1.5, 4.5) || 3, large: nb(t && t.large, 0.6, 2) || 1, fond: nb(t && t.fond, 0.5, 5) || 1 });
const photo = () => ({ n: P.n, tour: P.tour, s: P.s.slice(), r: P.r.slice(), nb: P.nb.slice(), t: { dist: monde.dist, large: monde.large, fond: monde.fond }, regles: { trois: cfg2('trois') }, q: monde.q.map(c => [c.x, c.y, c.z, ...c.q]) });
const retourner = f => ({ ...f, tour: f.tour ^ 1, s: [f.s[1], f.s[0]], r: [f.r[1], f.r[0]], nb: [f.nb[1], f.nb[0]] });
function reprendre(f) { // repartir d'une photo de la partie
  const q = Array.isArray(f.q) && f.q.length === 12 && f.q.map(l => liste(l, 7, -10, 10)); if (!q || q.includes(null)) return false; P.terrain = bonT(f.t); P.regles = { trois: f.regles && f.regles.trois === 'zero' ? 'zero' : 'perd' }; P.n = nb(f.n, 0, 1e6); P.tour = f.tour ? 1 : 0; for (const k of ['s', 'r', 'nb']) P[k] = liste(f[k], 2, 0, 1e4) || [0, 0]; P.gagnant = -1; poserTerrain(); monde.q.forEach((c, i) => c.poser(q[i][0], q[i][1], q[i][2], q[i].slice(3))); donner(); return true;
}
function accorder(a) { attendu.delete(a.n); const s = liste(a.s, 2, 0, 50), r = liste(a.r, 2, 0, 3), q = Array.isArray(a.q) && a.q.length === 12 && a.q.map(l => liste(l, 2, -10, 10)); if (!s || !r || !q || q.includes(null)) return; P.s = [s[1], s[0]]; P.r = [r[1], r[0]]; monde.q.forEach((c, i) => { if (Math.hypot(c.x - q[i][0], c.z - q[i][1]) > 1e-7) c.debout(q[i][0], q[i][1]); }); hudSale = ardoiseSale = true; }
function pretLigne() { net.ici = true; net.tell({ k: 'pret', v: true, t: terrainIci() }); departLigne(); }
function departLigne() { if (!net.host || !net.on || !net.ici || !amiPret || state !== 'jeu' || !['idle', 'fini'].includes(P.phase)) return; const a = terrainIci(), b = P.terrainAmi || a, t = { dist: Math.min(a.dist, b.dist), large: Math.min(a.large, b.large), fond: Math.min(a.fond, b.fond) }, qui = P.phase === 'fini' ? P.ouvre : 0; net.tell({ k: 'partie', t, qui: qui ^ 1, trois: cfg.trois }); commencer(t, qui, cfg.trois); }
function commencer(t, qui, trois) { P.terrain = bonT(t); P.regles = { trois: trois === 'zero' ? 'zero' : 'perd' }; taire(); nouvelle(qui); placerGens(); if (qui) say(net.nom + ' commence', '', 1.6); else say('À toi de commencer', '', 1.6); }
net.sauve = () => ['idle', 'fini'].includes(P.phase) ? null : { f: P.photo, d: P.dernier };
net.dit = m => {
  if (m.k === '_connecte') { mode = 'ligne'; amiPret = false; net.ici = false; P.phase = 'idle'; P.terrain = null; snd.tick(true); if (state === 'accueil') { vue = 'ligne'; } placerGens(); drawDom(); if (panel.kind) dessiner(); }
  else if (m.k === '_identite') { placerGens(); hudSale = ardoiseSale = true; if (panel.kind) dessiner(); }
  else if (m.k === '_coupe') { amiPret = false; if (state === 'jeu') say('Liaison coupée', 'on garde la partie, elle revient toute seule', 3); hudSale = ardoiseSale = true; drawDom(); }
  else if (m.k === '_retour') { if (net.ici) net.tell({ k: 'pret', v: true, t: terrainIci() }); if (P.dernier) net.tell(P.dernier); if (net.host && !['idle', 'fini'].includes(P.phase)) net.tell({ k: 'photo', f: retourner(P.photo) }); say('Liaison revenue', '', 1.4); drawDom(); }
  else if (m.k === '_parti') { if (state !== 'accueil' && ami()) { P.phase = 'idle'; if (xrOn) { state = 'menu'; mode = 'solo'; vider(); placerGens(); say('Ton ami est parti', '', 3); showPanel('menu'); } else home('ligne'); } drawDom(); }
  else if (m.k === 'pret') { amiPret = !!m.v; if (m.t) P.terrainAmi = bonT(m.t); if (!amiPret && state === 'jeu') say(net.nom + ' est en pause', '', 2); departLigne(); hudSale = ardoiseSale = true; drawDom(); }
  else if (m.k === 'partie' && !net.host) { if (state === 'jeu') commencer(m.t, m.qui ? 1 : 0, m.trois); }
  else if (m.k === 'lancer') { const l = { n: nb(m.n, 0, 1e6), p: liste(m.p, 3, -6, 6), q: liste(m.q, 4, -1, 1), v: liste(m.v, 3, -15, 15), w: liste(m.w, 3, -40, 40) }; if (l.p && l.q && l.v && l.w) recu.set(l.n, l); }
  else if (m.k === 'etat') { attendu.set(m.n, m); if (m.n === P.n - 1 && (P.phase === 'attente' || P.phase === 'fini')) accorder(m); }
  else if (m.k === 'photo' && !net.host) { if (m.f && (P.phase === 'idle' || nb(m.f.n, 0, 1e6) > P.n)) { mode = 'ligne'; if (reprendre(m.f)) placerGens(); } }
};
net.sortir = () => xrOn ? xr.baseExperience.exitXRAsync() : null;
net.change = () => { drawDom(); if (panel.kind) dessiner(); };

/* ---------- les gens réagissent ---------- */
function foule(k) { if (CALME.matches) return; for (const p of equipe) if (!p.joue || Math.random() < 0.5) { p.saut = 0.5 + 0.55 * k + Math.random() * 0.4; p.sd = Math.random() * 0.25; } }
let cri = 9;
function vivre(dt, now) {
  const reg = baton.actif && !monde.calme ? baton : null; for (const p of equipe) {
    if (!p.n.isEnabled()) continue; p.t += dt; if (p.joue && ami() && p.chef) { Gestes.parler(p, dt); if (Gestes.suivre(p, dt)) continue; } let y = 0; if (p.saut > 0) { if (p.sd > 0) p.sd -= dt; else { p.saut -= dt; y = Math.abs(Math.sin(p.saut * 9)) * 0.10; } } p.n.position.y = y; const lev = y > 0.005 ? 2.3 : 0;
    if (!CALME.matches) p.n.rotation.z = Math.sin(p.t * 0.9) * 0.012; const vx = reg ? reg.x : 0, vz = reg ? reg.z : p.joue ? monde.cz : P.phase === 'attente' || P.phase === 'bot' ? 0 : monde.cz, dx = vx - p.x, dz = vz - p.z; let a = Math.atan2(-dx, -dz) - p.a; a = Math.atan2(Math.sin(a), Math.cos(a)); const k = 1 - Math.exp(-dt * 5); p.tete.rotation.y += (clamp(a, -1.1, 1.1) - p.tete.rotation.y) * k; p.tete.rotation.x += ((reg ? clamp(Math.atan2(reg.y - 1.3, Math.hypot(dx, dz)), -0.4, 0.3) : -0.14) - p.tete.rotation.x) * k;
    if (!(p.joue && bot.bras)) for (const [i, b] of p.bras.entries()) b.rotation.x += ((lev || Math.sin(p.t * 1.1 + i * 3) * 0.05) - b.rotation.x) * (1 - Math.exp(-dt * 12));
  }
  if (D.monde.isEnabled()) { const t = now / 1000, b = D.mMer.bumpTexture; b.uOffset = t * 0.004; b.vOffset = t * 0.008; D.flotter(t); if ((cri -= dt) < 0) { cri = 18 + Math.random() * 26; if (state !== 'accueil') snd.coucou(mondeV(6, 4, -12)); } }
}

/* ============================================================
   FABRIQUER UN LANCER : à plat (il fauche) ou en pointe (il pique)
   ============================================================ */
const tenue = pointe => pointe ? [-Math.sin(0.70), 0, 0, Math.cos(0.70)] : [0, 0, -Math.SQRT1_2, Math.SQRT1_2]; // axe du bâton vers l'avant, ou en travers
function tirVers(p, pointe, x, z, angle) {
  const A = angle || (pointe ? 0.80 : 0.34), dx = x - p[0], dz = z - p[2], l = Math.hypot(dx, dz) || 1, R = QUILLE.R, c = pointe ? [x - dx / l * 0.10, 0.10, z - dz / l * 0.10] : [x - dx / l * R, 0.075, z - dz / l * R], v = viserLob(p, c, A); if (!v) return null; const T = Math.hypot(c[0] - p[0], c[2] - p[2]) / Math.hypot(v[0], v[2]), lacet = Math.atan2(-dx, -dz), a = Math.sin(lacet / 2), b = Math.cos(lacet / 2);
  let q, w; if (pointe) { const t = -(Math.PI / 2 - A) / 2, s = Math.sin(t), k = Math.cos(t); q = [b * s, a * k, -a * s, b * k]; const g = -(A * 1.85) / T; w = [g * Math.cos(lacet), 0, -g * Math.sin(lacet)]; } else { const s = Math.SQRT1_2; q = [-a * s, a * s, -b * s, b * s]; w = [-4 * Math.cos(lacet), 0, 4 * Math.sin(lacet)]; } return { p, q, v, w };
}
/* L'aide ramène un lancer vers la quille visée, sans le faire à ta place. */
function corriger(p, v) { const y = 0.075, r = chute(p, v, y), a = [0, [0.35, 0.50], [0.62, 0.84]][cfg.aide], vh = Math.hypot(v[0], v[2]); if (!r || !a || !P.c || vh < 0.4 || v[2] > -0.3) return v; const A = clamp(Math.atan2(v[1], vh), 0.08, 1.25), c = [P.c.x, P.c.z + QUILLE.R], ex = r.x - c[0], ez = r.z - c[1], g = Math.exp(-((ex / 1.1) ** 2) - (ez / 2.4) ** 2); return viserLob(p, [c[0] + ex * (1 - a[0] * g), y, c[1] + ez * (1 - a[1] * g)], A) || v; } // la force est plus dure à sentir que la direction : elle est davantage aidée

/* ---------- l'adversaire : il essaie des lancers dans sa tête, puis sa main tremble ---------- */
const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += Math.random(); return (s - 3) / 0.7071; };
const FORCE = [{ x: 0.150, z: 0.24, idees: 2, calcul: 0.2 }, { x: 0.085, z: 0.14, idees: 5, calcul: 0.5 }, { x: 0.055, z: 0.085, idees: 12, calcul: 1 }, { x: 0.026, z: 0.045, idees: 18, calcul: 1 }];
const labo = new Monde(3);
const bot = {
  plan: null, bras: false, t: 0, L: [], sim: null, mieux: null, vide() { this.L = []; this.sim = this.mieux = null; this.t = 0; },
  main(p, a) { const t = GENS[p.qui].taille, c = Math.cos(p.a), s = Math.sin(p.a), L = 0.47 * t, X = 0.198 * t, Y = 1.125 * t - L * Math.cos(a), Z = -L * Math.sin(a) - 0.03; return [p.x + X * c + Z * s, Y, p.z - X * s + Z * c]; },
  valeur(n) { const R = reste(1), F = FORCE[cfg.level]; if (!n) return -4 - 7 * P.r[1]; if (n === R) return 60; if (n > R) return -14 * F.calcul; const a = R - n; return n + (a <= 12 && a > 0 ? 3.5 * F.calcul : 0) - (a === 0 ? 0 : 0); },
  idees() { // les lancers à essayer, les plus prometteurs d'abord
    const F = FORCE[cfg.level], R = reste(1), L = []; for (const c of monde.q) { const pres = monde.q.filter(d => d !== c && Math.hypot(d.x - c.x, d.z - c.z) < 0.14).length, devant = monde.q.filter(d => d !== c && d.z > c.z && d.z - c.z < 0.5 && Math.abs(d.x - c.x) < 0.08).length; L.push({ c, pointe: true, e: (c.num === R ? 40 : c.num > R ? -20 : c.num) - pres * 3 - devant * 1.5 }); L.push({ c, pointe: false, e: (pres + 1) * 1.7 - (R < pres + 1 ? 12 : 0) + (R > 12 ? 1 : 0) }); } if (F.idees < 4) for (const l of L) l.e = Math.random() * 6 + (l.pointe ? 0 : 5); L.sort((a, b) => b.e - a.e); this.L = L.slice(0, F.idees); this.p0 = this.main(rival(), 0.62); this.mieux = { ...this.L[0], v: -99 };
  },
  reflechir(ms) { const t0 = performance.now(); while (performance.now() - t0 < ms) { if (!this.sim) { const l = this.L.shift(); if (!l) return true; const t = tirVers(this.p0, l.pointe, l.c.x, l.c.z); if (!t) continue; labo.copier(monde); labo.lancer(t.p, t.q, t.v, t.w); this.sim = l; } let vif = true; for (let i = 0; i < 12 && vif; i++) vif = labo.pas(); if (!vif || labo.t > 1.9) { const T = labo.q.filter(c => c.ny < 0.45 && c.y < 0.055).map(c => c.num), v = this.valeur(pointsDe(T)); if (v > this.mieux.v) this.mieux = { ...this.sim, v }; this.sim = null; } } return false; },
  tirer() { const F = FORCE[cfg.level], m = this.mieux, k = monde.dist / 3.5; return tirVers(this.p0, m.pointe, m.c.x + gauss() * F.x * k, m.c.z + gauss() * F.z * k) || tirVers(this.p0, false, m.c.x, m.c.z); },
  jouer(dt) {
    const p = rival(), b = p.bras[1]; if (ami() && p.direct) { // l'ami est en AR : on voit son vrai geste, le bâton part quand il lâche
      const [m, q] = Gestes.tenu(p); main.p = m; if (q) main.q = q; const r = recu.get(P.n) || this.plan; if (r) { recu.delete(P.n); this.plan = null; lancer(r.p, r.q, r.v, r.w, main.p.map((v, i) => v - r.p[i])); } return;
    }
    if (!this.plan) { // réfléchir, ou attendre le lancer de l'ami
      const el = ami() ? Gestes.elan * 0.55 : 0, m = this.main(p, el); if (ami()) { this.bras = true; b.rotation.x += (el - b.rotation.x) * (1 - Math.exp(-dt * 14)); } main.p = [m[0], m[1] - 0.035, m[2]]; main.q = tenue(false); if (ami()) { const r = recu.get(P.n); if (!r) return; recu.delete(P.n); this.plan = r; } else { if (!this.mieux) this.idees(); const fini = this.reflechir(xrOn ? 3 : 6); if ((!fini && P.t < 2.6) || P.t < 0.7) return; this.plan = this.tirer(); } this.t = 0; this.pt = Math.abs(2 * (this.plan.q[1] * this.plan.q[2] + this.plan.q[3] * this.plan.q[0])) > 0.6; }
    this.t += dt; this.bras = true; const t = this.t, t0 = 0.6, t1 = 1.2, t2 = 1.47; let a = 0; if (t < t0) a = 0.55 * lisse(0, t0, t); else if (t < t1) a = 0.55 - 1.55 * lisse(t0, t1, t); else a = -1.0 + 2.6 * Math.min(1, ((t - t1) / (t2 - t1 + 0.12)) ** 1.35); b.rotation.x = a; const m = this.main(p, a); main.p = [m[0], m[1] - 0.035, m[2]]; main.q = tenue(this.pt);
    if (t > t1 && a >= 0.62) { const r = this.plan; this.plan = null; this.relache = 0.5; lancer(r.p, r.q, r.v, r.w, main.p.map((v, i) => v - r.p[i])); }
  },
};

/* ---------- chocs ---------- */
let dernierChoc = 0, fortChoc = 0; const mondeV = (x, y, z) => V3.TransformCoordinates(new V3(x, y, z), D.root.getWorldMatrix());
monde.choc = k => { const n = performance.now(), f = -k.vn * (k.mat ? 1 : 0.7); if (n - dernierChoc < 24 && f < fortChoc * 1.2) return; dernierChoc = n; fortChoc = f; const v = mondeV(k.px, k.py, k.pz); k.mat ? snd.bois(v, f) : snd.sol(v, f); if (f > 0.8) { pulseAll(clamp(f / 7, 0.06, 0.6), 24); vibre(Math.min(24, f * 5)); } };
const vibre = ms => { if (!xrOn && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } };

/* ============================================================
   SANS CASQUE : toucher une quille pour la viser, tirer, lâcher ;
   quilles dispersées : glisser de côté pour déplacer la vue
   ============================================================ */
const flat = { id: null, x: 0, y: 0, dx: 0, dy: 0, t: 0, pointe: false, vue: null }, points = Array.from({ length: 26 }, () => { const m = BABYLON.MeshBuilder.CreateSphere('pt', { diameter: 0.030, segments: 6 }, scene); m.material = points0(); m.parent = D.piste; m.isPickable = false; m.setEnabled(false); return m; });
function points0() { return points0.m || (points0.m = D.lum('pts', '#ffffff', 0.92)); }
const portrait = () => innerWidth < innerHeight, tirer0 = () => clamp(Math.min(innerHeight * 0.30, 300), 120, 300);
function pointMain() { // le bâton tenu en bas de l'écran, à hauteur de la ligne
  if (xrOn) return main.p; const f = camS.vu.subtract(cam.position).normalize(), r = V3.Cross(f, V3.UpReadOnly).normalize(), u = V3.Cross(r, f), d = 3.25, t = Math.tan(cam.fov / 2); const p = cam.position.add(f.scale(d)).subtract(u.scale(d * t * 0.44)); return [p.x, Math.max(0.4, p.y), p.z];
}
function visee() { const L = tirer0(), u = clamp(flat.dy / L, 0, 1.25), t = flat.t, b = [0.060, 0.036, 0.020][cfg.aide] * (cfg.dist / 3.5) * Math.min(1, t * 1.2); return { u, x: P.c.x - flat.dx / L * 0.5 + Math.sin(t * 1.9) * b, z: P.c.z - (u - 0.62) * 1.25 + Math.cos(t * 1.45) * b * 1.3 }; }
const tirFronde = () => { const { x, z } = visee(); return tirVers(main.p, flat.pointe, x, z); };
function viserEcran(x, y) { // la quille la plus proche du doigt
  const b = canvas.getBoundingClientRect(), W = engine.getRenderWidth(), H = engine.getRenderHeight(), vp = cam.viewport.toGlobal(W, H); let m = null, n = 48; for (const c of monde.q) { const q = V3.Project(new V3(c.x, 0.09, c.z), BABYLON.Matrix.IdentityReadOnly, scene.getTransformMatrix(), vp), d = Math.hypot(q.x / W * b.width - x, q.y / H * b.height - y); if (d < n) { n = d; m = c; } } return m;
}
canvas.addEventListener('pointerdown', e => {
  if (xrOn || state !== 'jeu') return; if (P.phase === 'compte') { P.t = Math.max(P.t, P.attente - 0.05); return; } if (!aLancer() || flat.id !== null) return; flat.id = e.pointerId; flat.x = e.clientX; flat.y = e.clientY; flat.dx = flat.dy = flat.t = 0; flat.vue = null; try { canvas.setPointerCapture(e.pointerId); } catch (_) { } vibre(8);
});
canvas.addEventListener('pointermove', e => { if (e.pointerId !== flat.id) return; const x = flat.dx, y = flat.dy; flat.dx = e.clientX - flat.x; flat.dy = e.clientY - flat.y;
  if (flat.vue === null && Math.hypot(flat.dx, flat.dy) >= 12) { flat.vue = dispersees() && Math.abs(flat.dx) > flat.dy; if (!flat.vue) camS.libre = null; else if (!camS.libre) camS.libre = { x: camS.c.x, z: camS.c.z }; } // le premier geste décide : de côté la vue, vers le bas le lancer
  if (flat.vue && aLancer() && camS.libre) glisserVue(flat.dx - x, flat.dy - y);
});
function glisserVue(dx, dy) { // le sol suit le doigt, sans sortir de la zone des quilles
  const L = camS.libre, e = etendue(monde.q, 0), h = cam.position.y, d = Math.hypot(cam.position.x - L.x, h, cam.position.z - L.z), m = 2 * d * Math.tan(cam.fov / 2) / innerHeight; L.x = clamp(L.x - dx * m, e.x - e.w, e.x + e.w); L.z = clamp(L.z - dy * m * d / h, e.z - e.h, e.z + e.h);
}
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => {
  if (e.pointerId !== flat.id) return; flat.id = null; if (!aLancer() || n !== 'pointerup' || flat.vue) return; if (Math.hypot(flat.dx, flat.dy) < 12) { const c = viserEcran(e.clientX, e.clientY); if (c) viser(c); return; }
  if (flat.dy < tirer0() * 0.16) return conseiller(); const t = tirFronde(); if (t) lancer(t.p, t.q, t.v, t.w);
});
function viser(c) { P.c = c; camS.libre = null; hudSale = true; snd.tick(true); vibre(8); conseiller(); }
function conseiller(t) { if (xrOn) return; const f = $('conseil'); f.textContent = t || (dispersees() ? `Tu vises la ${P.c.num}. Glisse de côté pour voir les autres.` : P.nb[0] < 2 ? 'Pose le doigt, tire vers le bas, lâche. Touche une quille pour la viser.' : `Tu vises la ${P.c.num}`); f.hidden = false; }
function flatUpdate(dt) {
  const on = aLancer() && !xrOn; let n = 0; mire.setEnabled(false); if (on) {
    const tient = flat.id !== null && !flat.vue && flat.dy > 6; if (tient) flat.t += dt; const u = tient ? visee().u : 0, m = pointMain(), k = 1 - Math.exp(-dt * 16), now = performance.now() / 1000, q = tenue(flat.pointe), c = [m[0], m[1] - u * 0.07 + (tient ? 0 : Math.sin(now * 2) * 0.004), m[2] + u * 0.25]; main.p = main.p.map((v, i) => v + (c[i] - v) * k); if (Math.abs(main.p[0] - c[0]) + Math.abs(main.p[1] - c[1]) > 0.8) main.p = c; const l0 = main.q.map((v, i) => v + (q[i] - v) * k), l = Math.hypot(...l0); main.q = l0.map(v => v / l);
    if (tient && flat.dy > tirer0() * 0.16) { const t = tirFronde(); if (t) { const r = chute(t.p, t.v, 0.075), part = [0.30, 0.65, 1][cfg.aide]; if (r) { if (cfg.aide === 2) { mire.setEnabled(true); mire.position.set(r.x, 0.005, r.z); } n = Math.round(points.length * part); for (let i = 0; i < n; i++) { const s = r.t * (i + 1) / points.length; points[i].setEnabled(true); points[i].position.set(t.p[0] + t.v[0] * s, t.p[1] + t.v[1] * s - GRAV / 2 * s * s, t.p[2] + t.v[2] * s); points[i].scaling.setAll(0.75 - 0.3 * i / points.length); } } } }
  } for (let i = n; i < points.length; i++) if (points[i].isEnabled()) points[i].setEnabled(false);
}

/* ============================================================
   MANETTES : le bâton suit la main, la vitesse au lâcher fait tout
   ============================================================ */
const mkHand = side => ({ side, src: null, ok: false, p: new V3(), ro: new V3(), rd: new V3(), rq: new Q4(), gq: new Q4(), sq: false, tr: false, b4: false, b5: false, ax: 0, ay: 0, ray: null, hot: null, drag: null, H: [], tient: false });
const hands = [mkHand('left'), mkHand('right')], mRay = D.lum('rayon', '#ffe08a', 0.6); let mainForte = 1;
for (const h of hands) { h.ray = BABYLON.MeshBuilder.CreateCylinder('rayon', { height: 1, diameterTop: 0.0012, diameterBottom: 0.004, tessellation: 8 }, scene); h.ray.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, 0.5, 0)); h.ray.material = mRay; h.ray.isVisible = false; h.ray.isPickable = false; h.ray.rotationQuaternion = new Q4(); }
function pulse(h, a, ms) { const g = h.src && h.src.gamepad, act = g && g.hapticActuators && g.hapticActuators[0]; if (act && act.pulse) try { act.pulse(clamp(a, 0, 1), ms); } catch (e) { } }
function pulseAll(a, ms) { if (xrOn) for (const h of hands) pulse(h, a, ms); }
function readPads(frame, ref) {
  for (const h of hands) { h.ok = false; h.src = null; }
  for (const src of frame.session.inputSources) {
    if (src.handedness === 'none' || src.hand || !src.gripSpace) continue; const h = hands[src.handedness === 'left' ? 0 : 1], sq0 = h.sq, tr0 = h.tr, a = frame.getPose(src.targetRaySpace, ref), g = frame.getPose(src.gripSpace, ref); h.src = src; if (!a || !g) continue; h.ok = true;
    const p = a.transform.position, m = a.transform.matrix, o = a.transform.orientation, k = g.transform.position; h.ro.set(p.x, p.y, p.z); h.rd.set(-m[8], -m[9], -m[10]); h.rq.set(o.x, o.y, o.z, o.w); h.p.set(k.x, k.y, k.z); { const u = g.transform.orientation; h.gq.set(u.x, u.y, u.z, u.w); }
    const b = src.gamepad ? src.gamepad.buttons : [], val = i => b[i] ? b[i].value || +b[i].pressed : 0, dn = i => !!(b[i] && b[i].pressed), v = Math.max(val(1), val(0)); h.sq = sq0 ? v > 0.40 : v > 0.55; h.tr = val(0) > 0.5; h.aDown = dn(4) && !h.b4; h.b4 = dn(4); h.bDown = dn(5) && !h.b5; h.b5 = dn(5); const x = src.gamepad ? src.gamepad.axes : []; h.ax = Math.abs(x[2] || 0) > 0.15 ? x[2] : 0; h.ay = Math.abs(x[3] || 0) > 0.15 ? x[3] : 0; h.sqDown = h.sq && !sq0; h.trDown = h.tr && !tr0;
  }
  for (const h of hands) if (!h.ok) h.sq = h.tr = h.sqDown = h.trDown = h.aDown = h.bDown = false;
}
function versJeu(p, o, dir) { const r = D.root, a = r.rotation.y, c = Math.cos(a), s = Math.sin(a), dx = dir ? p.x : p.x - r.position.x, dz = dir ? p.z : p.z - r.position.z; o.set(c * dx - s * dz, dir ? p.y : p.y - r.position.y, s * dx + c * dz); return o; }
const _o = new V3(), _d = new V3(), _q = new Q4(), TIGE = new Q4(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
// pose du bâton dans le poing, dans le repère du jeu : il suit la barre que serre la main
function poseMain(h) { versJeu(h.p, _o); const a = D.root.rotation.y; new Q4(0, Math.sin(-a / 2), 0, Math.cos(-a / 2)).multiplyToRef(h.gq, _q); _q.multiplyInPlace(TIGE); return { p: [_o.x, _o.y, _o.z], q: [_q.x, _q.y, _q.z, _q.w] }; }
// droite des moindres carrés sur les positions récentes : [vitesse x, y, z]
function pente(H, a, b) { let L = H.filter(q => q.t >= a && q.t <= b); if (L.length < 3) L = H.filter(q => q.t >= a - 0.16 && q.t <= b).slice(-3); if (L.length < 3) return null; /* image lente : on élargit */ let t = 0; const m = [0, 0, 0]; for (const q of L) { t += q.t; for (const i of [0, 1, 2]) m[i] += q.p[i]; } t /= L.length; let d = 0; const v = [0, 0, 0]; for (const q of L) { const k = q.t - t; d += k * k; for (const i of [0, 1, 2]) v[i] += k * (q.p[i] - m[i] / L.length); } return d > 1e-9 ? v.map(x => x / d) : null; }
function vitesseMain(H) { // au lâcher le doigt traîne : on prend le meilleur élan des derniers instants
  const t = H[H.length - 1].t; let v = null, n = 0; for (const r of [0, 0.02, 0.04, 0.06]) { const q = pente(H, t - r - 0.065, t - r + 0.001); if (!q) continue; const l = Math.hypot(...q) * (1 - r * 2.2); if (l > n) { n = l; v = q; } } return v || [0, 0, 0];
}
// rotation du poignet entre deux poses, en radians par seconde
function tourne(H) { const b = H[H.length - 1], a = H.find(q => b.t - q.t < 0.075) || H[0], dt = b.t - a.t; if (dt < 0.008) return [0, 0, 0]; const p = a.q, q = b.q; let x = q[3] * -p[0] + q[0] * p[3] + q[1] * -p[2] - q[2] * -p[1], y = q[3] * -p[1] - q[0] * -p[2] + q[1] * p[3] + q[2] * -p[0], z = q[3] * -p[2] + q[0] * -p[1] - q[1] * -p[0] + q[2] * p[3], w = q[3] * p[3] + q[0] * p[0] + q[1] * p[1] + q[2] * p[2]; if (w < 0) { x = -x; y = -y; z = -z; w = -w; } const s = Math.hypot(x, y, z); if (s < 1e-5) return [0, 0, 0]; const g = Math.min(14, 2 * Math.atan2(s, w) / dt) / s * [1, 0.6, 0.35][cfg.aide]; return [x * g, y * g, z * g]; }
function regarder() { // la quille que tu regardes devient la cible de l'aide
  const c = xr.baseExperience.camera, f = c.getForwardRay().direction; versJeu(c.position, _o); versJeu(f, _d, true); let m = null, n = 0.35; for (const q of monde.q) { const x = q.x - _o.x, y = 0.09 - _o.y, z = q.z - _o.z, l = Math.hypot(x, y, z), k = Math.acos(clamp((x * _d.x + y * _d.y + z * _d.z) / l, -1, 1)) - (q === P.c ? 0.012 : 0); if (k < n) { n = k; m = q; } } if (m && m !== P.c) { P.c = m; ardoiseSale = true; }
}
function tenirAR(dt) {
  if (!aLancer()) return; for (const [i, h] of hands.entries()) if (h.ok && h.sqDown && !hands.some(o => o.tient)) { h.tient = true; mainForte = i; h.H = []; pulse(h, 0.4, 18); snd.tick(false); }
  const h = hands[mainForte].ok ? hands[mainForte] : hands[mainForte ^ 1]; if (!h.ok) return; const o = poseMain(h), now = performance.now() / 1000; main.p = o.p; main.q = o.q;
  if (!h.tient) return regarder(); h.H.push({ t: now, p: o.p, q: o.q }); if (h.H.length > 40) h.H.shift(); if (h.sq) return;
  h.tient = false; let v = vitesseMain(h.H).map(x => x * cfg.force); const l = Math.hypot(...v); if (l < 1.2 || v[2] > -0.5) { if (l > 0.7) say('Lance vers les quilles', 'et lâche dans le mouvement', 1.6); return; } if (o.p[2] < -0.85) { say('Reste derrière la ligne', '', 1.6); return; }
  v = corriger(o.p, v); pulse(h, clamp(l / 6, 0.3, 1), 40); lancer(o.p, o.q, v, tourne(h.H));
}
function rayon(h, L) { h.ray.isVisible = true; h.ray.position.copyFrom(h.ro); h.ray.scaling.y = L; Q4.FromUnitVectorsToRef(V3.UpReadOnly, _d.copyFrom(h.rd).normalize(), h.ray.rotationQuaternion); }


/*@GESTES@*/
Gestes.objet = () => main.q;

/* ---------- placement : tes pieds sur la ligne, les quilles sur ton sol ---------- */
let needPlace = 0, attenteAR = null;
function placeFront() { const c = xr.baseExperience.camera, f = c.getForwardRay().direction, l = Math.hypot(f.x, f.z) || 1; D.root.position.set(c.position.x + f.x / l * 0.28, 0, c.position.z + f.z / l * 0.28); D.root.rotation.y = Math.atan2(-f.x, -f.z); }
function place(dt) {
  const R = D.root; for (const h of hands) {
    if (!h.ok) { h.drag = null; continue; } const yaw = Math.atan2(-h.rd.x, -h.rd.z);
    if (h.sq && !h.hot && !hands.some(o => o !== h && o.drag)) { if (!h.drag) h.drag = { x: h.p.x, z: h.p.z, yaw, rx: R.position.x, rz: R.position.z, a: R.rotation.y }; const d = h.drag; let a = yaw - d.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const ox = d.rx - d.x, oz = d.rz - d.z, c = Math.cos(a), s = Math.sin(a); R.position.x = h.p.x + c * ox + s * oz; R.position.z = h.p.z - s * ox + c * oz; R.rotation.y = d.a + a; break; }
    h.drag = null; const a = R.rotation.y, fx = -Math.sin(a), fz = -Math.cos(a); if (h.side === 'left' && (h.ax || h.ay)) { R.position.x += (-fz * h.ax - fx * h.ay) * dt * 0.7; R.position.z += (fx * h.ax - fz * h.ay) * dt * 0.7; } if (h.side === 'right' && h.ax) R.rotation.y -= h.ax * dt * 0.9;
  }
}
function placed() { pulseAll(0.4, 30); garde('quilles-ar', cfg); if (attenteAR) { const f = attenteAR; attenteAR = null; f(); } else { state = 'menu'; showPanel('menu'); } poserTerrain(); }

/* ============================================================
   PANNEAUX EN AR
   ============================================================ */
const TON = { papier: '#fffdf5', encre: '#17332b', doux: '#566a61', filet: 'rgba(23,51,43,.22)', a: COUL.a, b: COUL.b }, FONT = 'Jost, Futura, system-ui, sans-serif', AFFICHE = '"Abril Fatface", Didot, Georgia, serif';
function mkPanel(name, w, h, pw, ph) {
  const t = new BABYLON.DynamicTexture(name, { width: pw, height: ph }, scene, true), m = BABYLON.MeshBuilder.CreatePlane(name, { width: w, height: h, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene), k = new BABYLON.StandardMaterial(name, scene); t.hasAlpha = true; t.anisotropicFilteringLevel = 8; k.disableLighting = true; k.emissiveColor = BABYLON.Color3.Black(); k.diffuseColor = BABYLON.Color3.Black(); k.specularColor = BABYLON.Color3.Black(); k.emissiveTexture = t; k.opacityTexture = t; k.backFaceCulling = false; k.imageProcessingConfiguration = new BABYLON.ImageProcessingConfiguration();
  const uv = m.getVerticesData('uv'), pos = m.getVerticesData('position'), nor = m.getVerticesData('normal'); for (let i = 0; i < uv.length / 2; i++) uv[i * 2] = nor[i * 3 + 2] > 0 ? pos[i * 3] / w + 0.5 : 0.5 - pos[i * 3] / w; m.setVerticesData('uv', uv); m.material = k; m.parent = D.piste; m.isVisible = false; m.isPickable = false; return { m, t, g: t.getContext(), w, h, pw, ph, btn: [], kind: '' };
}
const panel = mkPanel('panneau', 0.74, 0.58, 1200, 940), ardoise = mkPanel('ardoise', 1.10, 0.62, 1100, 620); panel.m.position.set(0, 1.38, -0.82); panel.m.alphaIndex = 50; ardoise.m.alphaIndex = 10;
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function text(g, s, x, y, size, w = 400, c = TON.encre, al = 'left', f = FONT, max) { g.font = `${w} ${size}px ${f}`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; max ? g.fillText(s, x, y, max) : g.fillText(s, x, y); }
function button(Pn, x, y, w, h, label, on, fn, strong, sub) { const g = Pn.g, id = label + x + y, hot = hands.some(q => q.hot && q.hot.id === id), plein = on || strong; rr(g, x, y, w, h, 14); g.fillStyle = plein ? (hot ? '#24584a' : TON.encre) : hot ? '#e4ebe2' : 'rgba(0,0,0,0)'; g.fill(); g.lineWidth = 3; g.strokeStyle = plein ? TON.encre : TON.filet; g.stroke(); const c = plein ? '#fff' : TON.encre; text(g, label, x + w / 2, y + h / 2 - (sub ? h * 0.15 : 0), sub ? 40 : Math.min(40, h * 0.46), plein ? 600 : 400, c, 'center', FONT, w - 20); if (sub) text(g, sub, x + w / 2, y + h * 0.74, 27, 400, plein ? '#c9dcd3' : TON.doux, 'center', FONT, w - 16); Pn.btn.push({ id, x, y, w, h, fn }); }
function bouleau(g, w, h) { g.fillStyle = '#f3eee0'; g.fillRect(0, 0, w, h); const al = graine(8); for (let i = 0; i < w * h / 520; i++) { const x = al() * w, y = al() * h, l = h * (0.10 + al() * 0.38), e = 1 + al() * h * 0.030; g.fillStyle = al() < 0.75 ? 'rgba(40,32,28,.82)' : 'rgba(150,110,80,.5)'; g.beginPath(); g.ellipse(x, y, l, e, (al() - 0.5) * 0.10, 0, 7); g.fill(); } for (let i = 0; i < 4; i++) { const x = w * (0.08 + 0.26 * i + al() * 0.08), r = h * 0.30; g.fillStyle = '#231d1a'; g.beginPath(); g.moveTo(x - r * 1.5, h * 0.62); g.quadraticCurveTo(x, h * 0.62 - r * 1.8, x + r * 1.5, h * 0.62); g.quadraticCurveTo(x, h * 0.62 - r * 0.3, x - r * 1.5, h * 0.62); g.fill(); } }
function fondP(Pn) { const g = Pn.g; Pn.btn = []; g.clearRect(0, 0, Pn.pw, Pn.ph); rr(g, 3, 3, Pn.pw - 6, Pn.ph - 6, 30); g.fillStyle = TON.papier; g.fill(); rr(g, 18, 18, Pn.pw - 36, Pn.ph - 36, 18); g.lineWidth = 3; g.strokeStyle = TON.filet; g.stroke(); }
let page = 'menu';
function dessiner() { panel.kind === 'menu' ? drawMenu() : drawPlacement(); }
function ligneOpt(k, y, h = 68, x0 = 400) { const o = OPTIONS.find(q => q.k === k), g = panel.g, ww = panel.pw - 60 - x0, n = o.v.length, bw = (ww - (n - 1) * 10) / n; text(g, k === 'trois' ? 'Trois ratés' : o.label, 60, y + h / 2, 33, 400, TON.doux, 'left', FONT, x0 - 80); o.v.forEach((v, i) => button(panel, x0 + i * (bw + 10), y, bw, h, v[1], cfg[k] === v[0], () => setOpt(k, v[0]))); }
const titreFin = () => essai() ? `50 en ${P.nb[0]} lancers` : Verdict.r ? Verdict.r.mot : P.gagnant ? NOMS()[1] + ' gagne' : 'Gagné !';
function drawMenu() {
  const Pn = panel, g = Pn.g, vif = P.phase !== 'fini' && P.phase !== 'idle' && state === 'menu', fini = P.phase === 'fini', W = Pn.pw - 120; fondP(Pn);
  if (page === 'reglages') { text(g, 'Réglages', 60, 112, 66, 400, TON.encre, 'left', AFFICHE); button(Pn, Pn.pw - 270, 74, 210, 76, 'Retour', false, () => { page = 'menu'; dessiner(); }); let y = 240; for (const k of ['aide', 'force', 'dist', 'fond', 'large', 'trois', 'gfx', 'sound']) { if (ami() && (k === 'dist' || k === 'trois')) continue; ligneOpt(k, y, 66, 460); y += 80; } if (perf.fps) text(g, `${perf.fps} images/s`, 60, Pn.ph - 34, 26, 400, TON.doux); Pn.t.update(); return; }
  text(g, fini ? titreFin() : vif ? 'Pause' : ami() ? 'À deux' : 'Quilles finlandaises', 60, 115, 78, 400, TON.encre, 'left', AFFICHE, W); let y = 240;
  if (vif || fini) { const E = essai() ? [0] : [0, 1], w = W / E.length; E.forEach(e => { rr(g, 60 + e * w, y, w - 8, 190, 24); g.fillStyle = e ? TON.b : TON.a; g.fill(); text(g, NOMS()[e], 96 + e * w, y + 95, 54, 400, '#fff', 'left', AFFICHE, w * 0.5); text(g, '' + P.s[e], 60 + e * w + w - 50, y + 102, 130, 400, '#fff', 'right', AFFICHE); }); y += 225; for (const [a, b] of bilan()) { text(g, a, 60, y + 24, 34, 400, TON.doux); text(g, b, Pn.pw - 60, y + 24, 36, 600, TON.encre, 'right'); y += 60; } }
  else if (ami()) text(g, net.nom + (amiPret ? ' est là et t’attend.' : ' est connecté.'), 60, y + 40, 40, 400, TON.doux);
  else { const M = [['solo', 'Contre un bot'], ['essai', 'Record']], w = (W - 14) / 2; M.forEach(([k, l], i) => button(Pn, 60 + i * (w + 14), y, w, 88, l, mode === k, () => { mode = k; placerGens(); dessiner(); })); y += 112; if (mode === 'solo') { const o = OPTIONS[0], bw = (W - 14) / 2; o.v.forEach((v, i) => button(Pn, 60 + (i % 2) * (bw + 14), y + (i >> 1) * 116, bw, 104, v[1], cfg.level === v[0], () => setOpt('level', v[0]), false, v[2])); y += 244; } else { text(g, 'Atteins 50 pile avec le moins de lancers possible.', 60, y + 40, 36, 400, TON.doux, 'left', FONT, W); if (cfg.record) text(g, `Ton record : ${cfg.record} lancers`, 60, y + 100, 40, 700); y += 244; } ligneOpt('dist', y); }
  const go = Pn.ph - 140; button(Pn, 60, go, 320, 100, vif ? 'Reprendre' : fini ? 'Rejouer' : 'Jouer', false, () => play(vif), true); let x = 396; for (const [l, w, f] of [...((vif || fini) && !ami() ? [['Changer', 180, () => { P.phase = 'idle'; vider(); placerGens(); dessiner(); }]] : []), ['Réglages', 190, () => { page = 'reglages'; dessiner(); }], ['Déplacer', 180, () => { state = 'placement'; poserTerrain(); showPanel('placement'); }], ...(ami() ? [[net.voix.mic ? 'Micro ouvert' : 'Micro coupé', 210, () => net.voix.toggle()]] : []), ['Quitter', 0, () => xr.baseExperience.exitXRAsync()]]) { const ww = w || Pn.pw - 60 - x; button(Pn, x, go, ww, 100, l, false, f); x += ww + 12; } Pn.t.update();
}
function drawPlacement() {
  const Pn = panel, g = Pn.g; fondP(Pn); text(g, 'Place le terrain', 60, 112, 70, 400, TON.encre, 'left', AFFICHE); text(g, 'Le cadre blanc doit tenir dans ta pièce, les quilles n’en sortent jamais.', 60, 232, 33, 400, TON.doux, 'left', FONT, Pn.pw - 120);
  const L = [['Gâchette', 'tout suit ta main'], ['Stick gauche', 'avancer, reculer, décaler'], ['Stick droit', 'tourner']]; L.forEach((l, i) => { const y = 312 + i * 66; text(g, l[0], 60, y, 36, 700); text(g, l[1], 460, y, 36, 400, TON.doux, 'left', FONT, 660); g.fillStyle = TON.filet; g.fillRect(60, y + 32, Pn.pw - 120, 2); });
  ['dist', 'fond', 'large'].forEach((k, i) => ligneOpt(k, 520 + i * 82, 68, 470)); button(Pn, 60, Pn.ph - 150, Pn.pw - 120, 112, 'C’est bien placé', false, placed, true); Pn.t.update();
}
function showPanel(k) { page = 'menu'; if (!xrOn) return; panel.kind = k; panel.m.isVisible = true; for (const h of hands) { h.hot = null; h.drag = null; } dessiner(); }
function hidePanel() { panel.kind = ''; panel.m.isVisible = false; for (const h of hands) { h.ray.isVisible = false; h.hot = null; } }
/* le menu du casque, commun aux jeux Ludaro : bouton « Menu », ou B ou Y */
const casque = MenuCasque({
  scene, mains: () => hands, tete: () => xr.baseExperience.camera, pulse, tic: () => snd.tick(false), quitter: () => xr.baseExperience.exitXRAsync(), theme: { fond: TON.papier, fond2: '#fff', texte: TON.encre, doux: TON.doux, filet: TON.filet, fort: TON.encre, surFort: '#fff', rayon: '#ffe08a', police: FONT, affiche: AFFICHE, rond: 14 }, panneau: panel.m,
  pret: () => xrOn && !needPlace && state !== 'accueil', enJeu: () => state === 'jeu', pause, auto: () => state === 'menu' && panel.kind === 'menu' && page === 'menu' && P.phase !== 'fini' && P.phase !== 'idle',
  occupee: h => !!h.drag || !!h.tient, ou: p => V3.TransformCoordinatesToRef(new V3(-0.80, 1.36, -1.05), D.root.computeWorldMatrix(true), p),
  perte: jeux => ami() && jeux ? `Tu quittes la partie et ${amiNom()} se retrouve seul.` : P.phase !== 'fini' && P.phase !== 'idle' && jeux && !ami() ? 'La partie en cours sera perdue.' : '',
  question: () => net.question(),
  menu: () => {
    const vif = P.phase !== 'fini' && P.phase !== 'idle' && state !== 'placement', seul = essai(), N = NOMS();
    return {
      titre: vif ? 'Pause' : 'Menu', fort: vif && { t: 'Reprendre', f: () => play(true) },
      infos: ami() && net.info() ? net.info() : vif ? seul ? 'Entraînement.' : `${N[0]} ${P.s[0]}, ${N[1]} ${P.s[1]}.${ami() ? ' La partie reprend quand vous êtes prêts tous les deux.' : ''}` : '',
      liste: [
        ...(vif && !ami() ? [{ t: 'Recommencer', sur: { t: 'Recommencer ?', x: 'Le score repart à zéro.', oui: 'Oui, recommencer' }, f: () => play(false) }, { t: 'Changer de partie', sur: { t: 'Changer de partie ?', x: 'La partie en cours sera perdue.', oui: 'Oui, changer' }, f: () => { P.phase = 'idle'; vider(); placerGens(); state = 'menu'; ardoiseSale = true; showPanel('menu'); } }] : []),
        ami() && { t: net.voix.mic ? 'Couper le micro' : 'Ouvrir le micro', f: () => { net.voix.toggle(); return true; } }, ...net.choix(),
        ...(state === 'placement' ? [{ t: 'Remettre devant moi', f: () => { placeFront(); poserTerrain(); } }] : state === 'menu' ? [{ t: 'Déplacer le jeu', f: () => { state = 'placement'; poserTerrain(); showPanel('placement'); } }, { t: 'Réglages', f: () => { showPanel('menu'); page = 'reglages'; dessiner(); } }] : [])]
    };
  }
});
const _inv = new BABYLON.Matrix();
function pointPanel() {
  let changed = false; panel.m.computeWorldMatrix(true).invertToRef(_inv); for (const h of hands) { const prev = h.hot; h.hot = null; let len = 0.3; if (h.ok) { V3.TransformCoordinatesToRef(h.ro, _inv, _o); V3.TransformNormalToRef(h.rd, _inv, _d); const t = -_o.z / _d.z; if (t > 0 && t < 5) { const x = (_o.x + _d.x * t) / panel.w, y = (_o.y + _d.y * t) / panel.h; if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) { len = t; const px = (x + 0.5) * panel.pw, py = (0.5 - y) * panel.ph; h.hot = panel.btn.find(b => px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h) || null; } } rayon(h, len); } else h.ray.isVisible = false; if ((prev && prev.id) !== (h.hot && h.hot.id)) { changed = true; if (h.hot) pulse(h, 0.1, 6); } }
  for (const h of hands) if (h.ok && h.hot && h.trDown) { const f = h.hot.fn; h.sqDown = h.trDown = false; h.sq = false; pulse(h, 0.35, 14); snd.tick(false); f(); return; } if (changed) dessiner();
}
/* les quilles vues de dessus, pour l'écran et pour l'ardoise */
function cadre2D(s) { // position de chaque quille dans le carré, cercles écartés pour rester lisibles
  const e = etendue(monde.q, 0), t = Math.max(0.29, e.w * 2, e.h * 2) * 1.2, k = s / t, r = Math.max(s * 0.070, QUILLE.R * k * 0.96), L = monde.q.map(c => ({ c, x: s / 2 + (c.x - e.x) * k, y: s / 2 + (c.z - e.z) * k })), m = r * 2.06; for (let n = 0; n < 40; n++) { let ok = true; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) { const a = L[i], b = L[j]; let x = b.x - a.x, y = b.y - a.y, d = Math.hypot(x, y); if (d >= m) continue; if (d < 0.01) { x = 1; y = 0; d = 1; } const q = (m - d) / 2 / d; a.x -= x * q; a.y -= y * q; b.x += x * q; b.y += y * q; ok = false; } for (const q of L) { q.x = clamp(q.x, r * 1.2, s - r * 1.2); q.y = clamp(q.y, r * 1.2, s - r * 1.2); } if (ok) break; } return { r, L };
}
function plan2D(g, x, y, s) {
  const { r, L } = cadre2D(s); g.save(); rr(g, x, y, s, s, s * 0.11); g.clip(); g.fillStyle = '#dcc49a'; g.fillRect(x, y, s, s); for (const q of L) {
    const c = q.c, a = x + q.x, b = y + q.y, touche = P.T.includes(c.num), v = P.c === c && P.phase === 'attente'; g.beginPath(); g.arc(a, b, r, 0, 7); g.fillStyle = v ? COUL.soleil : touche ? '#c9a06a' : '#fffaf0'; g.fill(); g.lineWidth = s * 0.010; g.strokeStyle = v ? '#17332b' : 'rgba(80,50,20,.55)'; g.stroke(); text(g, '' + c.num, a, b + r * 0.08, r * 1.25, 800, '#2c170b', 'center'); } g.restore();
}
function drawArdoise() {
  const g = ardoise.g, W = ardoise.pw, H = ardoise.ph; g.clearRect(0, 0, W, H); rr(g, 4, 4, W - 8, H - 8, 40); g.fillStyle = '#d8b888'; g.fill(); rr(g, 24, 24, W - 48, H - 48, 26); g.fillStyle = TON.encre; g.fill(); plan2D(g, W - 500, 60, 440);
  (essai() ? [0] : [0, 1]).forEach(e => { const y = 62 + e * 172; rr(g, 58, y, 500, 156, 24); g.fillStyle = e ? TON.b : TON.a; g.fill(); if (P.tour === e && P.phase !== 'fini') { g.lineWidth = 8; g.strokeStyle = COUL.soleil; g.stroke(); } text(g, NOMS()[e], 86, y + 52, 50, 700, '#fff', 'left', FONT, 300); text(g, '' + P.s[e], 530, y + 84, 132, 800, '#fff', 'right'); text(g, P.s[e] < 50 ? `reste ${reste(e)}` : '', 86, y + 114, 38, 400, 'rgba(255,255,255,.85)'); for (let i = 0; i < P.r[e]; i++) { g.beginPath(); g.arc(290 + i * 34, y + 114, 11, 0, 7); g.fillStyle = COUL.soleil; g.fill(); } });
  const m = msg && performance.now() < msg.until ? msg : null, t = m ? m.t : aLancer() ? 'À toi de lancer' : P.phase === 'bot' ? `À ${ami() ? amiNom() : NOMS()[1]}` : ami() && P.phase === 'idle' ? `En attente de ${amiNom()}` : ''; text(g, t, 62, 462, 62, 800, '#fff', 'left', FONT, 490); const s = m ? m.sub : aLancer() ? (P.c && cfg.aide ? `Tu regardes la ${P.c.num}` : 'Serre, balance, lâche') : ''; if (s) text(g, s, 64, 536, 40, 400, '#c9dcd3', 'left', FONT, 490); ardoise.t.update();
}

/* ============================================================
   CAMÉRA À L'ÉCRAN
   ============================================================ */
const camS = { p: new V3(), c: new V3(), vu: new V3(0, 0.3, -4), pret: false, libre: null }; let orbite = 0; const dispersees = () => etendue(monde.q).w > 0.45;
function etendue(L, m = 0.13) { let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (const c of L) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); z0 = Math.min(z0, c.z); z1 = Math.max(z1, c.z); } return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: (x1 - x0) / 2 + m, h: (z1 - z0) / 2 + m }; }
function cadrer(dt) {
  const port = portrait(), a = innerWidth / innerHeight, B = camS, z = monde.cz; if (P.phase !== 'attente') B.libre = null; let k = 4.2, f = port ? 0.86 : 0.74; const ouvrir = (e, haut) => { const d = Math.hypot(B.p.x - e.x, B.p.y, B.p.z - e.z), s = B.p.y / d; return 2 * Math.atan(Math.max(e.w / d / Math.min(a, 2), (e.h * s + 0.08) / d) * haut); };
  if (state === 'accueil' || P.phase === 'fini' || P.phase === 'idle') { orbite += CALME.matches ? 0 : dt; const w = -0.05 + Math.sin(orbite * 0.13) * 0.22; if (port) { B.p.set(Math.sin(w) * 2.2 + 0.1, 0.62, z + 1.75); B.c.set(0, -0.55, z + 0.2); f = 1.02; } else { B.p.set(Math.sin(w) * 2.2 + 0.35, 0.62, z + 1.45); B.c.set(-0.55, 0.42, z - 0.8); } k = 2.2; }
  else if (P.phase === 'vol' || P.phase === 'compte' || P.phase === 'releve') { const T = P.phase === 'compte' && P.T.length ? monde.q.filter(c => P.T.includes(c.num)) : monde.q, e = etendue(P.phase === 'vol' ? monde.q : T, 0.16), g = etendue(monde.q); void g; B.p.set(e.x + 0.35, port ? 1.45 : 1.15, e.z + (port ? 1.75 : 1.7)); B.c.set(e.x, port ? -0.02 : 0.03, e.z + (port ? 0.05 : 0)); f = clamp(ouvrir(e, port ? 1.12 : 1.25), 0.34, 0.95); k = P.phase === 'vol' ? 3.0 : 2.6; }
  else if (P.phase === 'bot') { const t = GENS[(rival() || equipe[1]).qui].taille; B.p.set(port ? -0.15 : 0.45, 1.62, port ? 3.1 : 2.15); B.c.set(port ? -0.78 : -0.35, port ? 0.86 * t : 0.98 * t, -1.6); k = 3.2; }
  else { const t = etendue(monde.q), e = P.c && t.w > 0.45 ? etendue(monde.q.filter(c => Math.hypot(c.x - P.c.x, c.z - P.c.z) < 0.42), 0.17) : t; B.p.set(e.x * 0.35, 2.15, 3.3); B.c.set(e.x, 0.04, e.z); f = clamp(ouvrir(e, port ? 1.25 : 2.1), port ? 0.24 : 0.19, 0.62); k = 4.6; if (B.libre) { B.c.set(B.libre.x, 0.04, B.libre.z); k = 16; } }
  k = CALME.matches || !B.pret ? 1 : 1 - Math.exp(-dt * k); B.pret = true; V3.LerpToRef(cam.position, B.p, k, cam.position); V3.LerpToRef(B.vu, B.c, k, B.vu); cam.fov += (f - cam.fov) * k; cam.setTarget(B.vu);
}

/* ============================================================
   FLUIDITÉ
   ============================================================ */
const perf = { q: 0, n: 0, slow: 0, t: 0, fps: 0, hz: 60, rest: 2 }, KEY = () => 'quilles-q-' + (xrOn ? 'ar' : 'ecran');
function setQuality(q) { perf.q = q; perf.rest = 2; perf.n = perf.slow = perf.t = 0; const o = [2048, 2048, 1024, 0][q]; if (setQuality.o !== o) { setQuality.o = o; D.ombrer(o); } if (xrOn) { const s = xr && xr.baseExperience.sessionManager.session, l = s && s.renderState && s.renderState.baseLayer; if (l && 'fixedFoveation' in l) l.fixedFoveation = [0.2, 0.6, 1, 1][q]; } else engine.setHardwareScalingLevel(BASE * [1, 1.15, 1.4, 1.9][q]); }
function startQuality() { let q = 0; if (cfg.gfx === 'fluide') q = 2; else if (cfg.gfx === 'auto') q = clamp(+relis(KEY()) || 0, 0, 3); if (!xrOn) perf.hz = 60; setQuality(q); }
function watch(raw) { if (raw > 0.5) return; perf.n++; perf.t += raw; if (raw > 1.35 / perf.hz) perf.slow++; if (perf.t < 1.5) return; perf.fps = Math.round(perf.n / perf.t); const bad = perf.slow / perf.n; perf.n = perf.slow = perf.t = 0; if (perf.rest > 0) { perf.rest--; return; } if (cfg.gfx === 'auto' && bad > 0.25 && perf.q < 3) { setQuality(perf.q + (perf.fps < perf.hz * 0.5 && perf.q < 2 ? 2 : 1)); garde(KEY(), perf.q); } }

/* ============================================================
   BOUCLE
   ============================================================ */
let lastT = performance.now();
function update(now) {
  const raw = (now - lastT) / 1000, dt = Math.min(0.1, Math.max(0.001, raw)); lastT = now; watch(raw);
  if (xrOn) {
    const sm = xr.baseExperience.sessionManager; if (sm.session.visibilityState === 'hidden') return; if (sm.currentFrame) { casque.avant(); readPads(sm.currentFrame, sm.referenceSpace); }
    if (needPlace && xr.baseExperience.camera.position.y > 0.3 && --needPlace === 0) { placeFront(); poserTerrain(); D.root.setEnabled(true); showPanel('placement'); }
    for (const h of hands) h.ray.isVisible = false; casque.image(); if (panel.m.isVisible && !casque.ouvert) pointPanel(); if (state === 'placement' && !casque.ouvert) { place(dt); if (hands.some(h => h.ok && h.aDown)) placed(); } else if (state === 'jeu') { if (hands.some(h => h.ok && h.bDown)) pause(); else tenirAR(dt); }
  }
  if (state === 'jeu') { P.t += dt; if (P.phase === 'bot') bot.jouer(dt); else if (P.phase === 'vol') { if (!monde.avancer(dt)) compter(); } else if (P.phase === 'compte' && P.t > P.attente) relever(); else if (P.phase === 'releve' && P.t > 0.85) apres(); if (bot.relache > 0) { bot.relache -= dt; if (bot.relache <= 0) bot.bras = false; } }
  if (!xrOn) cadrer(dt); flatUpdate(dt); vivre(dt, now); montrer(now); Gestes.envoyer(now);
  if (xrOn) { const on = state === 'jeu' || (state === 'menu' && P.phase !== 'idle'); ardoise.m.isVisible = on; ardoise.m.position.set(-monde.large - 0.10, 0.95, monde.cz + 0.25); ardoise.m.rotation.y = 0.42; if (msg && now > msg.until) { msg = null; ardoiseSale = true; } if (on && ardoiseSale) { ardoiseSale = false; drawArdoise(); } } else if (hudSale) hud();
  if (snd.ctx) { const c = scene.activeCamera; snd.listener(c.globalPosition, c.getForwardRay(1).direction, V3.UpReadOnly); }
}
function hud() {
  hudSale = false; const N = NOMS(); $('e-a').textContent = N[0]; $('e-b').textContent = N[1]; for (const [e, l] of [[0, 'a'], [1, 'b']]) { $('s-' + l).textContent = P.s[e]; $('m-' + l).textContent = P.s[e] < 50 ? `reste ${reste(e)}` : ''; $('p-' + l).innerHTML = '<u></u>'.repeat(P.r[e]); $('p-' + l).title = P.r[e] ? `${P.r[e]} raté${P.r[e] > 1 ? 's' : ''} de suite` : ''; document.querySelector('.eq.' + l).classList.toggle('tour', P.tour === e && !essai() && P.phase !== 'idle'); }
  document.querySelector('.eq.b').hidden = essai(); $('coup').hidden = !aLancer(); $('carte').hidden = P.phase === 'idle'; if (P.phase === 'idle' && ami()) { $('conseil').hidden = false; $('conseil').textContent = amiPret ? 'La partie commence…' : `En attente de ${amiNom()}, qui doit appuyer sur Jouer`; } else if (P.phase !== 'attente') $('conseil').hidden = true;
  $('c-plat').setAttribute('aria-pressed', !flat.pointe); $('c-pointe').setAttribute('aria-pressed', flat.pointe); const c = $('carte').getContext('2d'); c.clearRect(0, 0, 236, 236); plan2D(c, 0, 0, 236);
}
scene.onBeforeRenderObservable.add(() => update(performance.now()));

/* ============================================================
   SESSION AR
   ============================================================ */
async function enterAR() {
  snd.init(); $('erreur').textContent = ''; const suite = state === 'menu' && P.phase !== 'fini';
  try {
    if (!xr) {
      xr = await BABYLON.WebXRDefaultExperience.CreateAsync(scene, { disableDefaultUI: true, disableTeleportation: true, disablePointerSelection: true, disableNearInteraction: true, disableHandTracking: true, ignoreNativeCameraTransformation: true, inputOptions: { doNotLoadControllerMeshes: true, disableOnlineControllerRepository: true }, optionalFeatures: false });
      xr.baseExperience.onStateChangedObservable.add(s => {
        if (s === BABYLON.WebXRState.IN_XR) {
          xrOn = true; document.body.classList.add('xr'); scene.clearColor = new BABYLON.Color4(0, 0, 0, 0); state = 'placement'; for (const h of hands) h.tient = false; if (P.phase === 'idle' || P.phase === 'fini') monde.former(); placerGens(); D.root.setEnabled(false); needPlace = 3; lastT = performance.now(); ardoiseSale = true; snd.ambiance(0);
          const ses = xr.baseExperience.sessionManager.session, fr = ses.supportedFrameRates; if (fr && ses.updateTargetFrameRate) { const l = Array.from(fr); perf.hz = l.includes(90) ? 90 : l.includes(72) ? 72 : Math.max(...l); ses.updateTargetFrameRate(perf.hz).catch(() => { perf.hz = 72; }); } startQuality();
        } else if (s === BABYLON.WebXRState.NOT_IN_XR && xrOn) {
          xrOn = false; casque.ranger(); attenteAR = null; document.body.classList.remove('xr'); scene.clearColor = CIEL; scene.activeCamera = cam; ardoise.m.isVisible = false; hidePanel(); D.root.position.setAll(0); D.root.rotation.y = 0; D.root.setEnabled(true); startQuality(); lastT = performance.now(); camS.pret = false; hudSale = true; poserTerrain(); if (P.phase === 'idle' || P.phase === 'fini') home(ami() ? 'ligne' : 'accueil'); else { state = 'menu'; vue = 'pause'; if (ami()) { net.ici = false; net.tell({ k: 'pret', v: false }); } placerGens(); drawDom(); } snd.ambiance(state === 'accueil' ? 0 : 0.08);
        }
      });
    }
    attenteAR = () => { if (suite) serrer(); play(suite); }; await xr.baseExperience.enterXRAsync('immersive-ar', 'local-floor');
  } catch (e) { attenteAR = null; $('erreur').textContent = 'L’AR n’a pas pu démarrer. ' + (e && e.message || e); }
}

/* ============================================================
   PAGE
   ============================================================ */
let veille = null; const LIGNE_OK = !!window.RTCPeerConnection && !/claude/.test(location.hostname) && window.origin !== 'null';
async function eveil(on) { try { if (on && navigator.wakeLock && !veille) { veille = await navigator.wakeLock.request('screen'); veille.addEventListener('release', () => { veille = null; }); } else if (!on && veille) await veille.release(); } catch (e) { } }
function vider() { baton.actif = false; main.on = false; P.T = []; P.bouge = null; bot.vide(); bot.plan = null; poserTerrain(ami() ? null : terrainIci()); monde.former(); }
function play(suite) { snd.init(); snd.ambiance(xrOn ? 0 : 0.08); state = 'jeu'; hidePanel(); taire(); lastT = performance.now(); hudSale = ardoiseSale = true; for (const h of hands) h.tient = false; if (ami()) { if (!suite && P.phase !== 'fini') P.phase = 'idle'; poserTerrain(); placerGens(); if (!suite) say('En attente de ' + amiNom(), '', 2.5); pretLigne(); if (suite && P.phase === 'attente') conseiller(); } else { if (!suite) nouvelle(P.phase === 'fini' ? P.ouvre : 0); else { poserTerrain(); if (P.phase === 'attente') conseiller(); } placerGens(); } eveil(true); drawDom(); if (!xrOn) document.activeElement && document.activeElement.blur(); }
function pause() { if (state !== 'jeu') return; state = 'menu'; vue = 'pause'; flat.id = null; eveil(false); taire(); for (const h of hands) h.tient = false; if (ami()) { net.ici = false; net.tell({ k: 'pret', v: false }); if (P.phase === 'idle') { state = 'accueil'; vue = 'ligne'; } } drawDom(); if (xrOn) { if (state === 'accueil') state = 'menu'; showPanel('menu'); } }
function home(v = 'accueil') { state = 'accueil'; vue = v; P.phase = 'idle'; taire(); eveil(false); snd.ambiance(0); if (v !== 'ligne') mode = 'solo'; vider(); placerGens(); drawDom(); }
const quitter = () => { if (ami() && net.on) net.fini(true); home(); };
function bilan() { const L = []; if (essai()) { L.push(['Lancers', '' + P.nb[0]]); if (cfg.record) L.push(['Ton record', cfg.record + ' lancers' + (P.neuf ? ', nouveau !' : '')]); return L; } if (P.nb[0]) L.push(['Tes lancers', '' + P.nb[0]]); if (P.best) L.push(['Ton meilleur lancer', `${P.best} point${P.best > 1 ? 's' : ''}`]); if (P.phase === 'fini' && P.pourquoi === 'trois') L.push(['Fin de partie', 'trois ratés de suite']); return L; }
const ecran = () => vue === 'reglages' || vue === 'regles' ? vue : state === 'menu' ? 'pause' : vue;
const segment = o => `<fieldset><legend>${o.label}</legend><div>${o.v.map((v, i) => `<button type="button" id="o-${o.k}-${i}" aria-pressed="${cfg[o.k] === v[0]}">${v[1]}</button>`).join('')}</div></fieldset>`;
function drawDom() {
  const e = ecran(), fini = P.phase === 'fini', opt = k => OPTIONS.find(o => o.k === k), relie = net.on, joue = e === 'solo' || e === 'essai' || e === 'pause' || (e === 'ligne' && relie); document.body.dataset.etat = state; if (drawDom.v !== e + state) { drawDom.v = e + state; $('menu').scrollTop = 0; } for (const q of document.querySelectorAll('#menu section')) q.hidden = !q.dataset.v.split(' ').includes(e);
  $('titre').textContent = e === 'reglages' ? 'Réglages' : e === 'regles' ? 'Règles du jeu' : e === 'solo' ? 'Contre un bot' : e === 'ligne' ? 'À deux' : e === 'essai' ? 'Record' : e === 'pause' ? (fini ? titreFin() : 'Pause') : 'Quilles finlandaises';
  $('sous').textContent = e === 'accueil' ? 'Comment veux-tu jouer ?' : e === 'essai' ? 'Atteins 50 pile avec le moins de lancers possible.' + (cfg.record ? ` Ton record est de ${cfg.record}.` : '') : e === 'pause' && fini && mode === 'solo' ? (Verdict.r ? Verdict.r.sous : '') : e === 'pause' && ami() && net.cut ? 'Liaison coupée, elle revient toute seule.' : ''; $('sous').hidden = !$('sous').textContent; $('note').textContent = arOk ? 'En AR, les quilles sont posées sur ton sol.' : 'Pour jouer en AR, ouvre cette page dans un casque Quest.'; $('arriere').hidden = e === 'accueil' || e === 'pause';
  $('gens').innerHTML = opt('level').v.map((v, i) => `<button type="button" id="o-level-${i}" aria-pressed="${cfg.level === v[0]}"><b>${v[1]}</b><span>${v[2]}</span></button>`).join(''); const hote = e !== 'ligne' || (relie && net.host); $('o-partie').innerHTML = hote ? (e === 'essai' ? ['dist', 'aide'] : ['dist', 'trois']).map(k => segment(opt(k))).join('') : ''; $('options').innerHTML = OPTIONS.filter(o => !['level', 'dist', 'trois'].includes(o.k) && (!o.xr || arOk)).map(segment).join('');
  for (const o of OPTIONS) o.v.forEach((v, i) => { for (const b of document.querySelectorAll(`#o-${o.k}-${i}`)) b.onclick = () => { setOpt(o.k, v[0]); const q = $(`o-${o.k}-${i}`); q && q.focus(); }; });
  { const st = net.status, att = st === 'attente'; $('moncode').hidden = !att; $('lecode').textContent = net.code; $('creer').hidden = relie || att || !LIGNE_OK; $('creer').disabled = st === 'ouverture' || st === 'recherche'; $('rejoindre').hidden = relie || att || !LIGNE_OK; $('etatnet').textContent = !LIGNE_OK ? 'Le jeu en ligne marche depuis la page publiée du jeu, pas depuis cet aperçu.' : net.err || (relie ? (net.cut ? net.attente() : net.nom + (amiPret ? ' est là et t’attend.' : ' est connecté.' + (net.host ? '' : ' La distance se règle de son côté.'))) : { ouverture: 'Ouverture de la partie…', recherche: 'Recherche de ton ami…', attente: 'La partie commencera quand il aura rejoint.', parti: 'Ton ami est parti.' }[st] || 'Crée une partie, ou tape le code de ton ami.'); }
  { const v = net.voix, t = v.err || (v.mic ? 'Micro ouvert, couper' : 'Micro coupé, ouvrir'); $('b-micro').hidden = !net.on || (e !== 'ligne' && e !== 'pause'); $('b-micro').textContent = t; $('micro').hidden = !net.on; for (const b of [$('b-micro'), $('micro')]) b.setAttribute('aria-pressed', v.mic); $('micro').setAttribute('aria-label', v.mic ? 'Couper le micro' : 'Ouvrir le micro'); net.bandeau($('b-jeu'), e === 'ligne' || e === 'pause'); }
  $('bilan').className = essai() ? 'seul' : ''; $('n-b').parentNode.hidden = essai(); $('n-a').textContent = NOMS()[0]; $('n-b').textContent = NOMS()[1]; $('b-a').textContent = P.s[0]; $('b-b').textContent = P.s[1]; $('stats').innerHTML = bilan().map(q => `<div><dt>${q[0]}</dt><dd>${q[1]}</dd></div>`).join('');
  document.querySelector('.go').hidden = !joue; $('ar').hidden = !arOk; const l = e === 'pause' ? (fini ? 'Rejouer' : 'Reprendre') : 'Jouer'; $('ar').textContent = l + ' en AR'; $('essai').textContent = l + (arOk ? ' sur cet écran' : ''); $('essai').classList.toggle('fort', !arOk); $('changer').hidden = !window.changerJeu || e !== 'accueil'; $('regler').hidden = e === 'reglages' || e === 'regles'; $('regles').hidden = e === 'regles' || e === 'pause'; $('retour').hidden = !(e === 'pause' || (e === 'ligne' && (relie || net.status === 'attente'))); $('retour').textContent = e === 'ligne' ? 'Annuler' : 'Quitter la partie';
}
const aller = v => { avant = ['reglages', 'regles'].includes(vue) ? avant : vue; vue = v; if (['solo', 'essai'].includes(v)) { mode = v; placerGens(); } drawDom(); };
for (const k of ['solo', 'ligne', 'essai']) $('v-' + k).onclick = () => aller(k); $('regler').onclick = () => aller('reglages'); $('regles').onclick = () => aller('regles'); $('arriere').onclick = () => { if (['reglages', 'regles'].includes(vue)) vue = avant; else { if (vue === 'ligne' && (net.on || net.status)) { if (net.on) net.fini(true); net.close(); mode = 'solo'; } vue = 'accueil'; } drawDom(); };
$('b-micro').onclick = $('micro').onclick = () => { snd.init(); net.voix.toggle(); }; Id.champs($('identite'), () => net.presenter());
$('creer').onclick = () => { snd.init(); net.create(); }; $('rejoindre').onsubmit = e => { e.preventDefault(); snd.init(); const c = $('code').value.replace(/\D/g, ''); if (c.length === 6) net.join(c); else { net.err = 'Le code a six chiffres.'; drawDom(); } };
$('copier').onclick = async () => { const u = location.href.split('#')[0] + '#' + net.code; try { await navigator.clipboard.writeText(u); $('copier').textContent = 'Lien copié'; } catch (e) { $('copier').textContent = 'Copie refusée, donne le code'; } setTimeout(() => { $('copier').textContent = 'Copier le lien'; }, 2200); };
$('changer').onclick = () => { location.hash = 'palet'; location.reload(); }; $('ar').onclick = enterAR; $('essai').onclick = () => play(state === 'menu' && P.phase !== 'fini'); $('pause').onclick = pause; $('retour').onclick = quitter; const style = p => { flat.pointe = p; hudSale = true; snd.tick(p); }; $('c-plat').onclick = () => style(false); $('c-pointe').onclick = () => style(true);
$('carte').onclick = e => { if (!aLancer()) return; const b = $('carte').getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; viser(cadre2D(b.width).L.sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0].c); };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.key === 'Escape') state === 'jeu' ? pause() : state === 'menu' && P.phase !== 'fini' && play(true); }); addEventListener('resize', () => engine.resize()); document.addEventListener('visibilitychange', () => { lastT = performance.now(); if (!document.hidden && state === 'jeu') eveil(true); });
(async () => { let ok = false; try { ok = !!navigator.xr && !(/Android|iPhone/.test(navigator.userAgent) && /Mobile/.test(navigator.userAgent) && !/Oculus|Quest|Pico/i.test(navigator.userAgent)) && await navigator.xr.isSessionSupported('immersive-ar'); } catch (e) { } arOk = ok; drawDom(); })();
home(); startQuality(); engine.runRenderLoop(() => scene.render());
if (LIGNE_OK) { const g = net.arriver() || net.restore(); if (g) { mode = 'ligne'; net.set('connecte'); if (g.p && g.p.f && reprendre(g.p.f)) { P.dernier = g.p.d || null; if (P.dernier && P.dernier.n === P.n && P.tour === 0) { const l = P.dernier; lancer(l.p, l.q, l.v, l.w); } state = 'menu'; vue = 'pause'; } else vue = 'ligne'; placerGens(); drawDom(); } else if (/^#\d{6}$/.test(location.hash)) { vue = 'ligne'; $('code').value = location.hash.slice(1); drawDom(); } }
if (document.fonts) Promise.all(['400 40px "Abril Fatface"', '400 40px Jost', '600 40px Jost', '700 40px Jost', '800 40px Gabarito'].map(p => document.fonts.load(p))).then(() => { D.graver(); ardoiseSale = hudSale = true; });
$('charge').remove();
if (window.__banc) window.__j = { P, monde, cfg, D, cam, camS, bot, flat, hands, scene, engine, net, main, Gestes, enterAR, recu, equipe, play, pause, nouvelle, lancer, corriger, tirVers, viser, setOpt, panel, casque, placed, update, vider, home, get state() { return state; }, get mode() { return mode; }, set mode(v) { mode = v; }, get xrOn() { return xrOn; }, get amiPret() { return amiPret; } };

/* ============================================================
   JEU : réglages, déroulé d'une partie, adversaires, lancer à la
   manette en VR et en AR, lancer au doigt ou à la souris sans casque.
   ============================================================ */
const OPTIONS = [
  { k: 'level', label: 'Adversaire', v: [[0, 'Soizic', 'débute, et papote'], [1, 'Yann', 'pointe sagement'], [2, 'Gwenola', 'tire dès qu’elle peut'], [3, 'Fañch', 'rate rarement']], partie: true },
  { k: 'dist', label: 'Distance de la planche', v: [[3, '3 m'], [4, '4 m'], [5, '5 m, officiel']], partie: true },
  { k: 'but', label: 'Partie en', v: [[6, '6 points'], [12, '12 points']], partie: true },
  { k: 'nb', label: 'Palets chacun', v: [[4, '4'], [6, '6']], partie: true },
  { k: 'aide', label: 'Aide au lancer', v: [[2, 'Forte'], [1, 'Légère'], [0, 'Aucune']] },
  { k: 'geste', label: 'Geste à l’écran', v: [['fronde', 'Tirer et lâcher'], ['elan', 'Lancer du doigt']], ecran: true },
  { k: 'force', label: 'Force du bras', v: [[1, 'Réelle'], [1.3, 'Aidée'], [1.7, 'Petit geste']], xr: true },
  { k: 'vue', label: 'Ouverture en AR', v: [[40, 'Étroite'], [58, 'Moyenne'], [78, 'Large']], xr: true },
  { k: 'gfx', label: 'Affichage', v: [['auto', 'Auto'], ['fluide', 'Fluide'], ['beau', 'Beau']] },
  { k: 'sound', label: 'Son', v: [[true, 'Oui'], [false, 'Non']] },
];
const VERSION = +'@V@' || 1, cfg = { level: 1, dist: 4, but: 12, nb: 4, aide: 2, geste: 'fronde', force: 1.3, vue: 58, gfx: 'auto', sound: true };
const garde = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }, relis = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
{ const s = relis('palet-ar') || {}; for (const o of OPTIONS) if (o.v.some(v => v[0] === s[o.k])) cfg[o.k] = s[o.k]; }

const regle = k => mode === 'ligne' && P.regles ? P.regles[k] : cfg[k];
const $ = id => document.getElementById(id), V3 = BABYLON.Vector3, Q4 = BABYLON.Quaternion, CALME = matchMedia('(prefers-reduced-motion:reduce)');
const canvas = $('vue'), DPR = window.devicePixelRatio || 1, BASE = 1 / Math.min(matchMedia('(pointer:coarse)').matches ? 1.7 : 2, DPR);
const engine = new BABYLON.Engine(canvas, true, { alpha: true, stencil: false, audioEngine: false, xrCompatible: true }); engine.setHardwareScalingLevel(BASE);
const scene = new BABYLON.Scene(engine); scene.useRightHandedSystem = true; scene.clearColor = new BABYLON.Color4(0.62, 0.78, 0.87, 1); scene.skipPointerMovePicking = true; scene.skipFrustumClipping = false;
const cam = new BABYLON.TargetCamera('cam', new V3(1, 1.2, -2.5), scene); cam.minZ = 0.05; cam.maxZ = 900; cam.fov = 0.8;
let mode = 'solo'; const P = { s: [0, 0], n: [4, 4], tour: 0, ouvre: 0, phase: 'idle', essais: 0, mene: 0, d: null, t: 0, dq: [[], []], m: null, gagnant: -1, best: 9, carreaux: 0, moy: [], nl: 0, regles: null, photo: null, envois: [] };
const D = batir(scene), snd = new Son(), net = new Net('ludaro-palet-v1-', 'palet-table', 'palet');
// un seul personnage sur la terrasse, habillé la première fois qu'on en a besoin
const HABITUES = ['soizic', 'yann', 'gwenola', 'fanch'], venus = {};
function personnage(q) { if (venus[q]) return venus[q]; const p = venus[q] = personne(scene, q, D.mP, D.piste); p.o = D.plat('og', D.mOmbre, 1, 1); p.o.visibility = 0.75; for (const m of p.n.getChildMeshes()) { D.portent.push(m); if (D.sg) D.sg.addShadowCaster(m); m.receiveShadows = false; m.isPickable = false; } return p; }

let state = 'accueil', xrOn = false, enAR = false, xr = null, vue = 'accueil', avant = 'accueil', arOk = false, vrOk = false, ardoiseSale = true, msg = null;
const monde = new Monde(cfg.dist);
const ami = () => mode === 'ligne', amiNom = () => net.autre.nom || 'ton ami', rival = () => mode === 'solo' ? personnage(HABITUES[cfg.level]) : ami() ? personnage(net.host ? 'gwenola' : 'yann') : null; // l'ami prend la place d'un habitué

/* ---------- les palets : corps physique, objet et ombre ---------- */
const pieces = [];
function creer(t, i, e) { const d = new Disque(t, i); d.e = e; d.o = D.formePalet(t, i, e < 0); d.s = D.plat('os', D.mOmbre, 1, 1); d.an = D.plat('an', D.mAnn, 1, 1); d.x0 = 0; monde.L.push(d); pieces.push(d); return d; }
for (const e of [0, 1]) for (let i = 0; i < 6; i++) P.dq[e].push(creer(PALET, e * 6 + i, e)); P.m = creer(MAITRE, 12, -1);
const cz = () => monde.cz, valide = d => d.actif && !d.sol && monde.surPlanche(d, d.R * 0.9), ecart = d => Math.max(0, Math.hypot(d.x - P.m.x, d.z - P.m.z) - d.R - P.m.R);
function classement() { return [...P.dq[0], ...P.dq[1]].filter(d => valide(d) && d.dort).map(d => ({ d, e: d.e, l: ecart(d), c: Math.hypot(d.x - P.m.x, d.z - P.m.z) })).sort((a, b) => a.c - b.c); }
function compte() { const L = classement(); if (!L.length) return { e: -1, n: 0, L }; const e = L[0].e; let n = 0; while (n < L.length && L[n].e === e) n++; return { e, n, L }; }
const cm = l => l < 0.0025 ? 'collé au maître' : 'à ' + (l * 100).toFixed(l < 0.1 ? 1 : 0).replace('.', ',') + ' cm';
const [bqx, bqz] = D.bq;
function ranger(d) { // un palet qui attend est empilé sur la barrique
  if (d.e < 0) { d.o.position.set(bqx, 0.715 + d.H, bqz + 0.02); d.o.rotationQuaternion.set(0, 0, 0, 1); return; }
  const i = P.dq[d.e].indexOf(d); d.o.position.set(bqx + (d.e ? 0.085 : -0.055), 0.715 + d.H + (P.dq[d.e].length - 1 - i) * d.H * 2, bqz + 0.10); d.o.rotationQuaternion.set(0, Math.sin(i * 0.7), 0, Math.cos(i * 0.7));
}
let anneaux = false;
function montrer() {
  const n = mode === 'essai' ? [regle('nb'), 0] : [regle('nb'), regle('nb')]; for (const d of pieces) {
    const i = d.e < 0 ? 0 : P.dq[d.e].indexOf(d), vis = d.e < 0 || i < n[d.e]; d.o.setEnabled(vis); if (!vis) { d.s.setEnabled(false); d.an.setEnabled(false); continue; }
    if (d.tenu) { d.s.setEnabled(false); d.an.setEnabled(false); continue; } if (!d.actif) { ranger(d); d.s.setEnabled(false); d.an.setEnabled(false); continue; }
    { const k = P.decal && d === P.d && P.phase === 'vol' ? 1 - lisse(0, 0.38, P.t) : 0; d.o.position.set(d.x + (k ? P.decal[0] * k : 0), d.y + (k ? P.decal[1] * k : 0), d.z + (k ? P.decal[2] * k : 0)); } d.o.rotationQuaternion.set(d.q[0], d.q[1], d.q[2], d.q[3]);
    // l'ombre s'écarte et s'adoucit avec la hauteur : c'est elle qui dit où le palet va tomber
    const sur = Math.abs(d.x) < 0.36 && Math.abs(d.z - cz()) < 0.36, y = sur ? PLANCHE.haut : 0, h = Math.max(0, d.y - d.H - y), k = h / -SOLEIL[1], sx = d.x + SOLEIL[0] * k * 0.35, sz = d.z + SOLEIL[2] * k * 0.35, e = d.R * (2.55 + Math.min(4.5, h * 3.6)); d.s.setEnabled(true); d.s.position.set(sx, y + 0.0009, sz); d.s.scaling.set(e, 1, e * (0.4 + 0.6 * Math.max(Math.abs(d.ny), Math.min(1, h * 3))));
    const a = anneaux && anneaux.has(d); d.an.setEnabled(!!a); if (a) { const p = d.R * 2 * (1.38 + Math.sin(performance.now() / 170) * 0.05); d.an.position.set(d.x, d.y + d.H + 0.0012, d.z); d.an.scaling.set(p, 1, p); }
  }
}

/* ---------- réglages, messages ---------- */
function apply() { snd.on = cfg.sound; snd.ambiance(cfg.sound ? snd.fond : 0); garde('palet-ar', cfg); placerDecor(); }
function setOpt(k, v) { cfg[k] = v; if (k === 'dist' && P.phase !== 'idle' && state !== 'accueil' && !ami()) nouvelle(); apply(); if (k === 'gfx') startQuality(); if (k === 'level') placerGens(); drawDom(); if (panel.kind) dessiner(); ardoiseSale = true; }
function placerDecor() { monde.dist = regle('dist'); D.planche.position.z = cz(); placerGens(); }
function placerGens() { // l'adversaire est à ta gauche, un pas derrière la ligne ; à l'accueil, il attend près de la planche
  const la = rival(); for (const q in venus) { if (venus[q].direct) Gestes.lacher(venus[q]); Gestes.coiffer(venus[q], ami() && net.on && venus[q] === la ? net.autre : null); const on = venus[q] === la && (state !== 'accueil' || !ami() || net.on); venus[q].n.setEnabled(on); venus[q].o.setEnabled(on); venus[q].joue = on; } if (la) {
    const p = la; if (state === 'accueil') { p.x = portrait() ? -0.62 : 0.12; p.z = cz() - (portrait() ? 0.72 : 1.05); p.a = portrait() ? -2.9 : 3.4; } else { p.x = portrait() && !xrOn ? -0.95 : -1.22; p.z = 0.14; p.a = -0.24; } p.loin = p.x; p.n.position.set(p.x, 0, p.z); p.n.rotation.set(0, p.a, 0); const t = GENS[p.qui].taille; p.o.position.set(p.x - 0.05 * t, 0.0035, p.z - 0.03 * t); p.o.scaling.set(0.62 * t, 1, 0.56 * t); }
  D.refaireOmbres();
}
const say = (t, sub = '', d = 1.9) => { msg = { t, sub, until: performance.now() + d * 1000 }; ardoiseSale = true; const a = $('annonce'); a.textContent = t; if (sub) { const e = document.createElement('small'); e.textContent = sub; a.append(e); } a.classList.add('on'); clearTimeout(say.h); say.h = setTimeout(() => a.classList.remove('on'), d * 1000); };
const taire = () => { msg = null; $('annonce').classList.remove('on'); ardoiseSale = true; };
const nomBot = () => ami() ? net.nom : OPTIONS[0].v[cfg.level][1], NOMS = () => mode === 'duo' ? ['Rouges', 'Bleus'] : ['Toi', nomBot()], humain = e => e === 0 || !(mode === 'solo' || ami());
const REPLIQUES = [
  { bien: ['Oh ben ça alors !', 'J’ai fermé les yeux'], rate: ['Bah, c’est le vent', 'Il était lourd, celui-là'], battu: ['Une bolée, pour fêter ça ?', 'Oh, tu m’as bien eu', 'On refait, j’avais le soleil dans l’œil'], gagne: ['Moi ? J’ai gagné ?', 'Faut que je le raconte à ma mère', 'C’est la première fois, je crois'] },
  { bien: ['Posé, tranquille', 'Comme à la maison'], rate: ['Un peu court', 'La planche a bougé, non ?'], battu: ['Bien joué, rien à dire', 'Propre, ta partie', 'Je paye le cidre'], gagne: ['Une revanche ?', 'Bonne partie, merci', 'La planche était pour moi, aujourd’hui'] },
  { bien: ['Et paf !', 'Allez, du balai'], rate: ['J’ai visé trop fort', 'Tant pis, je retire'], battu: ['La prochaine, je tire tout', 'T’as eu de la chance', 'Allez, encore une, vite'], gagne: ['Trop facile !', 'Et du balai !', 'Tu veux que je recule ?'] },
  { bien: ['Quarante ans de métier', 'Le bois parle, faut l’écouter'], rate: ['Hm.', 'Le soleil dans l’œil'], battu: ['Toi, tu iras loin', 'Hm. Bien lancé', 'J’ai vu ça une fois, en 78'], gagne: ['Reviens dimanche', 'Le palet, ça ne ment pas', 'Tu lances trop vite'] },
];
const parler = (k, i, ms) => { const n = cfg.level, g = rival(); setTimeout(() => { if (mode === 'solo' && g) snd.voix(`v${n}-${k}${i}`, mondeV(g.n.position.x, 1.55, g.n.position.z)); }, ms); };
const replique = (k, p = 0.45) => { if (mode !== 'solo' || Math.random() > p) return ''; const l = REPLIQUES[cfg.level][k], i = Math.floor(Math.random() * l.length); if (p < 1) parler(k, i, 250); return `« ${l[i]} »`; };

/* ============================================================
   DÉROULÉ
   ============================================================ */
const enMain = () => P.phase === 'attente' ? P.d : null, aLancer = () => state === 'jeu' && P.phase === 'attente';
function vider() { P.decal = null; for (const d of pieces) { d.actif = false; d.dort = true; d.tenu = false; d.sol = false; } anneaux = false; }
function nouvelle(qui = 0) { Verdict.raz(); P.s = [0, 0]; P.ouvre = qui; P.nl = 0; P.envois = []; recu.clear(); attendu.clear(); P.gagnant = -1; P.mene = 0; P.best = 9; P.carreaux = 0; P.moy = []; D.raboter(); placerDecor(); ouvrirMene(); }
function ouvrirMene() {
  vider(); P.mene++; P.n = [regle('nb'), mode === 'essai' ? 0 : regle('nb')]; P.essais = 0; P.tour = P.ouvre; ardoiseSale = true; planS('jeu');
  if (mode === 'essai') { const a = () => (Math.random() - 0.5) * 0.34; P.m.poser(a(), PLANCHE.haut + P.m.H, cz() + a(), [0, 0, 0, 1]); P.tour = 0; return donner(P.dq[0][0], 'palet'); }
  donner(P.m, 'maitre');
}
// c'est au joueur du tour de lancer d
function donner(d, quoi) { P.d = d; P.quoi = quoi; P.t = 0; d.actif = false; d.sol = false; d.tenu = true; P.phase = humain(P.tour) ? 'attente' : 'bot'; bot.plan = null; flat.id = null; P.decal = null; if (ami()) { P.photo = photo(); net.garder(); } planS('jeu'); ardoiseSale = true; hudSale = true; if (P.phase === 'attente') { d.o.rotationQuaternion.set(0, 0, 0, 1); conseiller(); } }
function lancer(p, q, v, spin, w, decal) { if (ami() && humain(P.tour)) dire({ k: 'lancer', n: P.nl, p, q, v, spin, w }); P.decal = decal || null; const d = P.d; d.tenu = false; d.lancer(p, q, v, spin, w); d.x0 = p[0]; P.phase = 'vol'; P.t = 0; P.avant = P.quoi === 'palet' ? compte() : null; P.mvt = P.avant && P.avant.L.map(q2 => ({ d: q2.d, x: q2.d.x, z: q2.d.z })); P.toucheBois = false; if (P.quoi === 'palet') P.n[P.tour]--; snd.souffle(mondeV(p[0], p[1], p[2])); hudSale = true; ardoiseSale = true; $('conseil').hidden = true; planS('vol'); }
function pose() { // tout s'est arrêté
  if (ami()) { if (humain(P.tour)) dire({ k: 'etat', n: P.nl, d: figer() }); else { const a = attendu.get(P.nl); if (a) poserTout(retournerPieces(a)); else if (P.t < 14 && !net.cut) return; } P.nl++; }
  const d = P.d, e = P.tour, mien = humain(e); P.t = 0; hudSale = true; ardoiseSale = true;
  if (P.quoi === 'maitre') {
    if (valide(d)) { say('Le maître est posé', mode === 'duo' ? NOMS()[e] + ' commencent' : mien ? 'à toi de t’en approcher' : '', 1.4); P.suite = () => donner(prochain(e), 'palet'); }
    else { P.essais++; if (P.essais < 3) { say('Hors de la planche', `encore ${3 - P.essais} essai${P.essais < 2 ? 's' : ''}`, 1.4); P.suite = () => donner(P.m, 'maitre'); } else { P.essais = 0; P.tour = P.ouvre = e ^ 1; say('Trois essais ratés', (mode === 'duo' ? 'aux ' + NOMS()[P.tour].toLowerCase() : humain(P.tour) ? 'à toi' : 'à ' + nomBot()) + ' de lancer le maître', 1.8); P.suite = () => donner(P.m, 'maitre'); } }
    P.attente = 1.2; P.phase = 'suite'; return;
  }
  if (!valide(P.m)) { say('Le maître est sorti', 'mène annulée, on recommence', 2.4); P.phase = 'suite'; P.attente = 2.3; P.suite = ouvrirMene; return; }
  const c = compte(), ok = valide(d), l = ok ? ecart(d) : 9, tient = c.e === e && c.L[0] && c.L[0].d === d, chasse = P.mvt.filter(q => q.d.e !== e && !valide(q.d)).length, pousse = P.mvt.some(q => q.d.e !== e && Math.hypot(q.d.x - q.x, q.d.z - q.z) > 0.05);
  if (mien && ok) { P.best = Math.min(P.best, l); } if (mode === 'essai') P.moy.push(ok ? l : null);
  let t, s = ''; if (chasse) { t = chasse > 1 ? 'Double tir !' : 'Bien chassé !'; if (mien) P.carreaux += chasse; } else if (!ok) t = P.toucheBois ? 'Il glisse au sol' : 'À côté'; else if (l < 0.0025) t = 'Collé au maître !'; else if (l < 0.03) t = 'Superbe, ' + cm(l); else t = cm(l)[0].toUpperCase() + cm(l).slice(1);
  if (mode === 'essai') s = ok && l === P.best && P.moy.filter(q => q !== null).length > 1 ? 'ton meilleur' : ''; else if (tient && !(P.avant.e === e)) s = mode === 'duo' ? 'le point aux ' + NOMS()[e].toLowerCase() : mien ? 'tu prends le point' : replique('bien', 0.6) || nomBot() + ' prend le point'; else if (!mien) s = replique(ok && !pousse ? 'bien' : 'rate', ok ? 0.15 : 0.5);
  say(t, s, 1.7); if (!mien && ((tient && l < 0.05) || chasse)) joie(0.6);
  P.phase = 'suite'; P.attente = 1.35; P.suite = apres;
}
const prochain = e => P.dq[e][regle('nb') - P.n[e]];
function apres() {
  if (mode === 'essai') { if (P.n[0] > 0) return donner(prochain(0), 'palet'); return finMene(); }
  if (!P.n[0] && !P.n[1]) return finMene(); const c = compte(); let e; if (c.e < 0) e = P.tour ^ 1; else if (P.n[0] === regle('nb') || P.n[1] === regle('nb')) e = P.n[0] === regle('nb') ? 0 : 1; else e = c.e ^ 1; if (!P.n[e]) e ^= 1; P.tour = e; donner(prochain(e), 'palet');
}
function finMene() {
  const c = compte(); P.phase = 'compte'; P.t = 0; anneaux = new Set(c.L.slice(0, c.n).map(q => q.d)); planS('dessus');
  if (mode === 'essai') { const L = P.moy.slice(-regle('nb')), v = L.filter(q => q !== null); anneaux = new Set(c.L.slice(0, 1).map(q => q.d)); say(v.length ? 'Meilleur, ' + cm(Math.min(...v)) : 'Rien sur la planche', v.length ? `${v.length} sur ${L.length} sur la planche` : 'vise plus haut, lâche plus tôt', 2.8); P.attente = 3; P.suite = ouvrirMene; if (v.length) snd.point(2); return; }
  if (c.e < 0) { say('Mène blanche', 'aucun palet sur la planche', 2.4); P.attente = 2.5; P.suite = ouvrirMene; return; }
  P.s[c.e] += c.n; Verdict.suivre(P.s[0], P.s[1]); P.ouvre = c.e; for (const q of c.L) if (humain(q.e)) P.best = Math.min(P.best, q.l); const adv = c.L.find(q => q.e !== c.e), N = NOMS()[c.e]; snd.point(c.n); if (c.e && mode !== 'duo') joie(1); say(`${c.n} point${c.n > 1 ? 's' : ''} ${mode === 'duo' ? 'aux ' + N.toLowerCase() : c.e ? 'pour ' + N : 'pour toi'}`, `${N} ${cm(c.L[0].l)}` + (adv ? `, ${NOMS()[c.e ^ 1]} ${cm(adv.l)}` : ''), 3); hudSale = true; ardoiseSale = true; P.attente = 3.1;
  P.suite = P.s[c.e] >= regle('but') ? () => finir(c.e) : ouvrirMene;
}
const DEHORS = [{ normal: [[['dehors-bravo', 1]], [['dehors-bravo', 0.9, 0.93], ['dehors-bravo', 0.6, 1.08]]] }, { normal: [[['dehors-oh', 1]], [['dehors-bravo', 0.6]]] }];
function finir(e) { P.phase = 'fini'; P.ouvreSuite = e ^ 1; if (ami()) { net.ici = false; net.oublier(); } P.gagnant = e; const g = mode === 'duo' || !e; snd.final(g); Fete.lancer({ jeu: 'palet', gagne: g, son: cfg.sound, xr: xrOn, scene, devant: 0.75, taille: 0.3 }); const X = REPLIQUES[cfg.level][g ? 'battu' : 'gagne'], R = Verdict.rendre({ d: g ? 0 : 1, moi: P.s[0], lui: P.s[1], dits: { normal: X }, sansDit: mode !== 'solo' }); setTimeout(() => { if (snd.ok) Verdict.salle(Verdict.par(snd, () => snd.out, 0.8), DEHORS); }, 700); if (mode === 'solo' && R.dit === X[0]) parler(g ? 'battu' : 'gagne', 0, 2600); if (!g) joie(1.4); state = 'menu'; vue = 'pause'; planS('dessus'); taire(); drawDom(); if (xrOn) showPanel('menu'); }

/* ============================================================
   EN LIGNE : on échange des lancers numérotés. Les deux appareils
   refont le même vol, puis celui qui a lancé donne l'arrivée exacte.
   Chacun se voit en rouge : les camps sont retournés à la réception.
   ============================================================ */
const recu = new Map(), attendu = new Map(); let amiPret = false; net.ici = false;
const nb = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : 0, liste = (L, n, a, b) => Array.isArray(L) && L.length === n && L.every(Number.isFinite) ? L.map(v => clamp(v, a, b)) : null;
const figer = () => pieces.map(d => [d.x, d.y, d.z, ...d.q, d.actif ? (d.sol ? 2 : 1) : 0]), rang = i => i === 12 ? 12 : i < 6 ? i + 6 : i - 6, retournerPieces = L => L.map((_, i) => L[rang(i)]);
const bonnes = L => { const d = Array.isArray(L) && L.length === 13 && L.map(l => liste(l, 8, -40, 40)); return d && !d.includes(null) ? d : null; };
function poserTout(L) { pieces.forEach((d, i) => { const l = L[i]; if (!l[7]) { d.actif = false; d.dort = true; return; } const n = Math.hypot(l[3], l[4], l[5], l[6]) || 1; d.poser(l[0], l[1], l[2], [l[3] / n, l[4] / n, l[5] / n, l[6] / n]); d.sol = l[7] > 1; }); }
const bonnesRegles = q => ({ dist: [3, 4, 5].includes(q && q.dist) ? q.dist : 4, but: [6, 12].includes(q && q.but) ? q.but : 12, nb: [4, 6].includes(q && q.nb) ? q.nb : 4 });
function dire(m) { P.envois.push(m); if (P.envois.length > 24) P.envois.shift(); net.tell(m); }
const photo = () => ({ nl: P.nl, tour: P.tour, ouvre: P.ouvre, quoi: P.quoi, s: P.s.slice(), n: P.n.slice(), essais: P.essais, mene: P.mene, regles: P.regles, d: figer() });
const retourner = f => ({ ...f, tour: f.tour ^ 1, ouvre: f.ouvre ^ 1, s: [f.s[1], f.s[0]], n: [f.n[1], f.n[0]], d: retournerPieces(f.d) });
function reprendre(f) { // repartir d'une photo de la partie
  const d = bonnes(f && f.d), s = liste(f && f.s, 2, 0, 99), n = liste(f && f.n, 2, 0, 6); if (!d || !s || !n) return false; P.regles = bonnesRegles(f.regles); P.s = s; P.n = n; P.nl = nb(f.nl, 0, 1e6); P.tour = f.tour ? 1 : 0; P.ouvre = f.ouvre ? 1 : 0; P.essais = nb(f.essais, 0, 3); P.mene = nb(f.mene, 0, 999); P.gagnant = -1; anneaux = false; placerDecor(); vider(); poserTout(d);
  donner(f.quoi === 'maitre' ? P.m : prochain(P.tour), f.quoi === 'maitre' ? 'maitre' : 'palet'); return true;
}
function pretLigne() { net.ici = true; net.tell({ k: 'pret', v: true }); departLigne(); }
function departLigne() { if (!net.host || !net.on || !net.ici || !amiPret || state !== 'jeu' || !['idle', 'fini'].includes(P.phase)) return; const qui = P.phase === 'fini' ? P.ouvreSuite : 0, regles = { dist: cfg.dist, but: cfg.but, nb: cfg.nb }; net.tell({ k: 'partie', qui: qui ^ 1, regles }); commencer(qui, regles); }
function commencer(qui, regles) { P.regles = bonnesRegles(regles); taire(); nouvelle(qui); placerGens(); say(qui ? net.nom + ' commence' : 'À toi de commencer', 'le maître part en premier', 1.8); }
net.sauve = () => ['idle', 'fini'].includes(P.phase) || !ami() ? null : { f: P.photo, e: P.envois };
net.dit = m => {
  if (m.k === '_connecte') { mode = 'ligne'; amiPret = false; net.ici = false; P.phase = 'idle'; P.regles = null; vider(); snd.tick(true); if (state === 'accueil') vue = 'ligne'; placerDecor(); drawDom(); if (panel.kind) dessiner(); }
  else if (m.k === '_identite') { placerGens(); hudSale = ardoiseSale = true; if (panel.kind) dessiner(); }
  else if (m.k === '_coupe') { amiPret = false; if (state === 'jeu') say('Liaison coupée', 'on garde la partie, elle revient toute seule', 3); hudSale = ardoiseSale = true; drawDom(); }
  else if (m.k === '_retour') { if (net.ici) net.tell({ k: 'pret', v: true }); for (const e of P.envois) net.tell(e); if (net.host && !['idle', 'fini'].includes(P.phase) && P.photo) net.tell({ k: 'photo', f: retourner(P.photo) }); if (state === 'jeu') say('Liaison revenue', '', 1.4); drawDom(); }
  else if (m.k === '_parti') { if (state !== 'accueil' && ami()) { P.phase = 'idle'; if (xrOn) { state = 'menu'; mode = 'solo'; vider(); placerDecor(); say('Ton ami est parti', '', 3); showPanel('menu'); } else home('ligne'); } drawDom(); }
  else if (m.k === 'pret') { amiPret = !!m.v; if (!amiPret && state === 'jeu') say(net.nom + ' est en pause', '', 2); departLigne(); hudSale = ardoiseSale = true; drawDom(); }
  else if (m.k === 'partie' && !net.host) { if (state === 'jeu') commencer(m.qui ? 1 : 0, m.regles); }
  else if (m.k === 'lancer') { const l = { n: nb(m.n, 0, 1e6), p: liste(m.p, 3, -6, 6), q: liste(m.q, 4, -1, 1), v: liste(m.v, 3, -15, 15), w: liste(m.w, 3, -40, 40), spin: nb(m.spin, -60, 60) }; if (l.p && l.q && l.v && l.w && l.n >= P.nl) recu.set(l.n, l); }
  else if (m.k === 'etat') { const d = bonnes(m.d), n = nb(m.n, 0, 1e6); if (d && n >= P.nl) attendu.set(n, d); }
  else if (m.k === 'photo' && !net.host) { if (m.f && (P.phase === 'idle' || (nb(m.f.nl, 0, 1e6) > P.nl && !recu.has(P.nl) && P.phase !== 'vol'))) { mode = 'ligne'; if (reprendre(m.f)) placerGens(); } }
};
net.sortir = () => xrOn ? xr.baseExperience.exitXRAsync() : null;
net.change = () => { drawDom(); if (panel.kind) dessiner(); };

/* ---------- l'adversaire vit : il te regarde, suit le palet, respire, lève les bras ---------- */
function joie(k) { const p = rival(); if (p && !p.direct && !CALME.matches && p.joue) p.saut = 0.6 + 0.7 * k; }
function vivre(dt, now) {
  const reg = monde.calme ? null : P.d, p = rival(); let suivi = false; if (p && p.n.isEnabled() && p.joue && ami() && p.chef) { Gestes.parler(p, dt); suivi = Gestes.suivre(p, dt); } if (p && p.n.isEnabled() && !suivi) {
    p.t += dt; let y = 0; if (p.saut > 0) { p.saut -= dt; y = Math.abs(Math.sin(p.saut * 8)) * 0.045; } p.n.position.y = y; const lev = p.saut > 0 ? 2.5 : 0, joue = bot.bras;
    if (!CALME.matches) p.n.rotation.z = Math.sin(p.t * 0.7) * 0.008; if (!joue) p.n.rotation.x += (0 - p.n.rotation.x) * (1 - Math.exp(-dt * 5)); const attend = P.phase === 'attente' || state !== 'jeu', vx = reg ? reg.x : attend ? 0 : 0, vz = reg ? reg.z : attend ? 0.3 : cz(), vy = reg ? reg.y : attend ? 1.6 : 0.1, dx = vx - p.x, dz = vz - p.z, haut = 1.36 * GENS[p.qui].taille; let a = Math.atan2(-dx, -dz) - p.a; a = Math.atan2(Math.sin(a), Math.cos(a)); const k = 1 - Math.exp(-dt * 4.5); p.tete.rotation.y += (clamp(a, -1.05, 1.05) - p.tete.rotation.y) * k; p.tete.rotation.x += (clamp(Math.atan2(vy - haut, Math.hypot(dx, dz)), -0.38, 0.25) - p.tete.rotation.x) * k; p.tete.rotation.z = Math.sin(p.t * 0.43) * 0.025;
    if (!joue) for (const [i, b] of p.bras.entries()) b.rotation.x += ((lev || Math.sin(p.t * 0.9 + i * 3) * 0.04) - b.rotation.x) * (1 - Math.exp(-dt * 9));
  }
  const t = now / 1000; { for (const [i, v] of D.voiliers.entries()) { v.position.y = -1.6 + Math.sin(t * 0.8 + i * 2) * 0.06; v.rotation.z = Math.sin(t * 0.6 + i) * 0.03; } const b = D.mMer.bumpTexture; b.uOffset = t * 0.006; b.vOffset = t * 0.011; D.tEc.uOffset = Math.sin(t * 0.35) * 0.05; D.tEc.vOffset = 0.05 * Math.sin(t * 0.8); D.flotter(t); const a = t * 0.17; D.vole.position.set(Math.cos(a) * 9 + 2, 6 + Math.sin(a * 2.3) * 0.8, -19 + Math.sin(a) * 6); D.vole.rotation.y = -a + Math.PI; const f = Math.sin(t * 5) * 0.42 * (Math.sin(t * 0.7) > -0.2 ? 1 : 0.1); D.ailes[0].rotation.z = -f; D.ailes[1].rotation.z = f; if ((cri -= dt) < 0) { cri = 14 + Math.random() * 22; if (state !== 'accueil') snd.mouette(mondeV(D.vole.position.x, 6, D.vole.position.z)); } }
}
let cri = 9;

/* ---------- l'adversaire ---------- */
const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += Math.random(); return (s - 3) / 0.7071; }; // écart type 1
const FORCE = [{ x: 0.125, z: 0.20, tir: 0.05 }, { x: 0.075, z: 0.115, tir: 0.22 }, { x: 0.055, z: 0.080, tir: 0.75 }, { x: 0.028, z: 0.042, tir: 0.50 }];
const labo = new Monde(4), cobaye = new Disque(PALET); labo.L.push(cobaye);
function arret(t, p, q, v, spin) { // où finirait ce lancer sur une planche vide
  labo.dist = regle('dist'); Object.assign(cobaye, { R: t.R, H: t.H, M: t.M, Ia: t.Ia, It: t.It }); cobaye.lancer(p, q, v, spin); let n = 0; while (labo.pas(PAS) && n++ < 6000); return cobaye;
}
const bot = {
  plan: null, bras: false, t: 0,
  penche: a => -0.16 * lisse(-1, 0.7, a) + 0.05 * lisse(-0.2, -1, a), // le corps accompagne le bras
  main(p, a) { const g = GENS[p.qui], t = g.taille, c = Math.cos(p.a), s = Math.sin(p.a), L = 0.485 * t, X = (BRAS.x * g.large + 0.055) * t, Y0 = BRAS.y * t - L * Math.cos(a), Z0 = -L * Math.sin(a) - 0.02, f = this.penche(a), Y = Y0 * Math.cos(f) - Z0 * Math.sin(f), Z = Y0 * Math.sin(f) + Z0 * Math.cos(f); return [p.x + X * c + Z * s, Y, p.z - X * s + Z * c]; },
  preparer() {
    const p = rival(), F = FORCE[cfg.level], p0 = this.main(p, 0.62), c = P.quoi === 'palet' ? compte() : null, mieux = c && c.e === 0 ? c.L[0] : null; let tir = false, cx, cZ, ang = 50;
    if (P.quoi === 'maitre') { cx = gauss() * 0.07; cZ = cz() + gauss() * 0.07; } else if (mieux && mieux.l < 0.075 && Math.random() < F.tir) { tir = true; ang = 20; cx = mieux.d.x; cZ = mieux.d.z + 0.045; } else { cx = P.m.x + (Math.random() - 0.5) * 0.03; cZ = P.m.z + 0.045 + Math.random() * 0.02; }
    const q = assiette(tir ? 0.02 : 0.12, Math.random() * 6), A = ang * Math.PI / 180; let tx = cx, tz = cZ, v = viserLob(p0, [tx, PLANCHE.haut + 0.006, tz], A); if (!tir) for (let i = 0; i < 2; i++) { const r = arret(P.d, p0, q, v, 11); if (r.sol) break; tx += clamp(cx - r.x, -0.12, 0.12); tz += clamp(cZ - r.z, -0.12, 0.12); v = viserLob(p0, [tx, PLANCHE.haut + 0.006, tz], A); }
    const e = (P.quoi === 'maitre' ? 0.8 : tir ? 0.55 : 1) * (regle('dist') / 4); v = viserLob(p0, [tx + gauss() * F.x * e, PLANCHE.haut + 0.006, tz + gauss() * F.z * e], A); this.plan = { q, v, p0, tir }; this.t = 0;
  },
  jouer(dt) {
    const p = rival(), b = p.bras[1];
    if (ami()) { // le lancer vient de l'ami : en direct s'il est en AR, sinon le personnage le mime
      const l = recu.get(P.nl), u = Gestes.elan;
      if (p.direct) { const [m, q] = Gestes.tenu(p); P.d.o.position.set(...m); if (q) P.d.o.rotationQuaternion.set(...q); const w = l || this.plan; if (w) { this.plan = null; recu.delete(P.nl); lancer(w.p, w.q, w.v, w.spin, w.w, m.map((x, i) => x - w.p[i])); } return; }
      if (!this.plan) { this.bras = true; b.rotation.x += (0.55 * u - b.rotation.x) * (1 - Math.exp(-dt * 14)); p.n.rotation.x = this.penche(b.rotation.x); const m = this.main(p, b.rotation.x); P.d.o.position.set(...m); if (!l) return; recu.delete(P.nl); this.plan = l; this.t = 0; }
    } else if (!this.plan) this.preparer(); this.t += dt; this.bras = true; const t = this.t, S = (a, b2, x) => lisse(a, b2, x); let a = 0; const t0 = 0.75, t1 = 1.35, t2 = 1.62;
    if (t < t0) a = 0.55 * S(0, t0, t); else if (t < t1) a = 0.55 - 1.55 * S(t0, t1, t); else a = -1.0 + 2.6 * Math.min(1, ((t - t1) / (t2 - t1 + 0.12)) ** 1.35); b.rotation.x = a; p.n.rotation.x = this.penche(a); p.bras[0].rotation.x = -a * 0.25; const m = this.main(p, a); P.d.o.position.set(...m); const q = assiette(0.10); P.d.o.rotationQuaternion.set(q[0], q[1], q[2], q[3]);
    if (t > t1 && a >= 0.62) { const w = this.plan; this.plan = null; this.relache = 0.5; if (ami()) lancer(w.p, w.q, w.v, w.spin, w.w, [m[0] - w.p[0], m[1] - w.p[1], m[2] - w.p[2]]); else lancer(w.p0, w.q, w.v, 11, [0, 0, 0]); }
  },
};

/* ============================================================
   CHOCS : son, vibration, marque dans le bois
   ============================================================ */
let dernierChoc = 0; const mondeV = (x, y, z) => V3.TransformCoordinates(new V3(x, y, z), D.root.getWorldMatrix());
monde.choc = c => { const n = performance.now(), fort = c.v; if (c.mat === 'bois') P.toucheBois = true; if (n - dernierChoc < 28 && fort < (monde.vf || 0)) return; if (n - dernierChoc >= 28) monde.vf = 0; if (fort <= monde.vf) return; monde.vf = fort; dernierChoc = n; const v = mondeV(c.x, c.y, c.z); snd[c.mat](v, fort); if (c.mat === 'bois' && fort > 1.2) D.marquer(c.x, c.z - cz(), fort); if (fort > 0.8) { pulseAll(clamp(fort / 7, 0.08, 0.7), 26); vibre(Math.min(26, fort * 4)); } };
const vibre = ms => { if (!xrOn && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } };

/* ---------- l'aide : elle ramène un lancer vers la cible, sans le faire à ta place ---------- */
const cible = () => P.quoi === 'maitre' ? [0, cz()] : [P.m.x, P.m.z];
function corriger(p, v) {
  const y = PLANCHE.haut + 0.006, r = chute(p, v, y), a = [0, 0.38, 0.66][cfg.aide], vh = Math.hypot(v[0], v[2]); if (!r || !a || vh < 0.4 || v[2] > -0.3) return v; const A = clamp(Math.atan2(v[1], vh), 0.10, 1.25), c = cible(), gl = 0.11 * lisse(0.95, 0.35, A), ex = r.x - c[0], ez = r.z - (c[1] + gl), e = Math.hypot(ex, ez), k = 1 - a * Math.exp(-((e / 1.15) ** 2)); return viserLob(p, [c[0] + ex * k, y, c[1] + gl + ez * k], A) || v;
}

/* ============================================================
   SANS CASQUE : tirer vers le bas et lâcher, ou lancer du doigt
   ============================================================ */
let lancesTel = relis('palet-lances') ? 1 : 0;
const flat = { id: null, x: 0, y: 0, dx: 0, dy: 0, t: 0, h: [], tir: false }, points = Array.from({ length: 26 }, () => { const m = BABYLON.MeshBuilder.CreateSphere('pt', { diameter: 0.022, segments: 6 }, scene); m.material = points0(); m.parent = D.piste; m.isPickable = false; m.setEnabled(false); return m; }), mire = D.plat('mire', D.mMire, 0.12, 0.12);
function points0() { return points0.m || (points0.m = D.lum('pts', '#fffaf0', 1)); }
{ const m = D.lum('cerne', '#13284a', 1); m.sideOrientation = BABYLON.Material.ClockWiseSideOrientation; for (const p of points) { const c = BABYLON.MeshBuilder.CreateSphere('cerne', { diameter: 0.034, segments: 6, sideOrientation: BABYLON.Mesh.BACKSIDE }, scene); m.sideOrientation = null; c.material = m; c.parent = p; c.isPickable = false; } } // points clairs cernés de marine, lisibles sur la pierre comme sur le ciel
const portrait = () => innerWidth < innerHeight, main0 = () => portrait() ? [0.0, 0.85, -0.30] : [0.12, 1.10, -0.40], cloche = () => (portrait() ? 42 : 50) * Math.PI / 180, glisse = () => portrait() && !flat.tir ? 0.10 : 0.04;
const tirer0 = () => clamp(Math.min(innerHeight * 0.30, 300), 120, 300);
function visee() { // du geste à l'endroit visé, avec le bras qui balance
  const L = tirer0(), u = clamp(flat.dy / L, 0, 1.25), t = flat.t, b = [0.055, 0.036, 0.024][cfg.aide] * (regle('dist') / 4) * Math.min(1, t * 1.2); return { u, x: -flat.dx / L * 0.62 + Math.sin(t * 1.9) * b, z: cz() + 0.68 + glisse() - (u - 0.22) / 0.78 * 1.30 + Math.cos(t * 1.45) * b * 1.25 };
}
function tirFronde() { const { x, z } = visee(), p = [P.d.o.position.x, P.d.o.position.y, P.d.o.position.z], A = flat.tir ? 0.3665 : cloche(); return { p, v: viserLob(p, [x, PLANCHE.haut + 0.006, z], A) }; }
canvas.addEventListener('pointerdown', e => {
  if (xrOn || state !== 'jeu') return; if (P.phase === 'suite' || P.phase === 'compte') { P.t = Math.max(P.t, P.attente - 0.05); return; } if (!aLancer() || flat.id !== null) return; flat.id = e.pointerId; flat.x = e.clientX; flat.y = e.clientY; flat.dx = flat.dy = flat.t = 0; flat.h = [[performance.now(), e.clientX, e.clientY]]; try { canvas.setPointerCapture(e.pointerId); } catch (_) { } vibre(8);
});
canvas.addEventListener('pointermove', e => { if (e.pointerId !== flat.id) return; flat.dx = e.clientX - flat.x; flat.dy = e.clientY - flat.y; flat.h.push([performance.now(), e.clientX, e.clientY]); if (flat.h.length > 24) flat.h.shift(); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => {
  if (e.pointerId !== flat.id) return; flat.id = null; if (!aLancer() || n !== 'pointerup') return;
  if (cfg.geste === 'elan') {
    lancesTel++; const t = performance.now(), H = flat.h.filter(q => t - q[0] < 110); if (H.length < 2) return conseiller(); const a = H[0], b = H[H.length - 1], dt = Math.max(0.012, (b[0] - a[0]) / 1000), vy = (a[2] - b[2]) / dt / innerHeight, vx = (b[1] - a[1]) / dt / innerHeight; if (vy < 0.35) return conseiller('Glisse ton doigt vers le haut, d’un coup sec');
    const c = cible(), k = 1 - [0, 0.38, 0.66][cfg.aide], p = main0(), ez = -Math.log(vy / 1.9) * -0.85, ex = vx / vy * regle('dist') * 0.55, A = flat.tir ? 0.3665 : cloche(); return lancer(p, assiette(flat.tir ? 0.02 : 0.12), viserLob(p, [c[0] + ex * k, PLANCHE.haut + 0.006, c[1] + glisse() - ez * k], A), 11, [0, 0, 0]);
  }
  if (flat.dy < tirer0() * 0.16) return conseiller(); const { p, v } = tirFronde(); if (v) { lancesTel++; garde('palet-lances', 1); } if (v) lancer(p, assiette(flat.tir ? 0.02 : 0.12), v, 11, [0, 0, 0]);
});
function conseiller(t) { if (xrOn) return; const f = $('conseil'); f.textContent = t || (cfg.geste === 'elan' ? 'Glisse ton doigt vers le haut et lâche' : P.quoi === 'maitre' ? 'Lance le maître : tire vers le bas, lâche' : 'Tire vers le bas, puis lâche'); f.hidden = !t && P.mene > 1 && mode !== 'essai'; }
function flatUpdate(dt) {
  const gd = aLancer() && !xrOn && flat.id === null && !lancesTel && P.t > 0.8; if (gd !== flatUpdate.g) { flatUpdate.g = gd; $('guide').hidden = !gd; }
  const on = aLancer() && !xrOn; let n = 0; mire.setEnabled(false); if (on) {
    const m = main0(), o = P.d.o, tient = flat.id !== null; if (tient) flat.t += dt; const u = tient && cfg.geste === 'fronde' ? visee().u : 0, k = 1 - Math.exp(-dt * 16), now = performance.now() / 1000; let hy = m[1] - u * 0.10, hx = m[0]; if (tient && cfg.geste === 'elan') { hy = m[1] + clamp(-flat.dy / innerHeight, -0.2, 0.3) * 0.5; hx = m[0] + clamp(flat.dx / innerHeight, -0.3, 0.3) * 0.5; }
    o.position.x += (hx - o.position.x) * k; o.position.y += (hy + (tient ? 0 : Math.sin(now * 2) * 0.004) - o.position.y) * k; o.position.z += (m[2] + u * 0.22 - o.position.z) * k; const q = assiette(0.32 - u * 0.2); o.rotationQuaternion.set(q[0], q[1], q[2], q[3]);
    if (tient && cfg.geste === 'fronde' && flat.dy > tirer0() * 0.16) { const { p, v } = tirFronde(); if (v) { const r = chute(p, v, PLANCHE.haut + 0.006), part = [0.30, 0.62, 1][cfg.aide]; n = Math.round(points.length * part); for (let i = 0; i < n; i++) { const t = r.t * (i + 1) / points.length; points[i].setEnabled(true); points[i].position.set(p[0] + v[0] * t, p[1] + v[1] * t - GRAV / 2 * t * t, p[2] + v[2] * t); points[i].scaling.setAll(0.55 + 0.6 * i / points.length); } if (cfg.aide === 2) { const n0 = performance.now(); if (n0 - (mire.t0 || 0) > 90) { mire.t0 = n0; const a = arret(P.d, p, assiette(flat.tir ? 0.02 : 0.12), v, 11); mire.a = a.sol ? null : [a.x, a.z]; } if (mire.a) { mire.setEnabled(true); const g = 1 - Math.exp(-dt * 14); mire.position.set(mire.position.x + (mire.a[0] - mire.position.x) * g, PLANCHE.haut + 0.0022, mire.position.z + (mire.a[1] - mire.position.z) * g); } } } }
  } for (let i = n; i < points.length; i++) if (points[i].isEnabled()) points[i].setEnabled(false);
}

/* ============================================================
   MANETTES : le palet suit la main, la vitesse au lâcher fait tout
   ============================================================ */
const mkHand = side => ({ side, src: null, ok: false, p: new V3(), ro: new V3(), rd: new V3(), rq: new Q4(), sq: false, tr: false, b4: false, b5: false, ax: 0, ay: 0, ray: null, hot: null, drag: null, H: [], tient: false });
const hands = [mkHand('left'), mkHand('right')], mRay = D.lum('rayon', '#ffe08a', 0.6); let mainForte = 1;
for (const h of hands) { h.ray = BABYLON.MeshBuilder.CreateCylinder('rayon', { height: 1, diameterTop: 0.0012, diameterBottom: 0.004, tessellation: 8 }, scene); h.ray.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, 0.5, 0)); h.ray.material = mRay; h.ray.isVisible = false; h.ray.isPickable = false; h.ray.rotationQuaternion = new Q4(); }
function pulse(h, a, ms) { const g = h.src && h.src.gamepad, act = g && g.hapticActuators && g.hapticActuators[0]; if (act && act.pulse) try { act.pulse(clamp(a, 0, 1), ms); } catch (e) { } }
function pulseAll(a, ms) { if (xrOn) for (const h of hands) pulse(h, a, ms); }
function readPads(frame, ref) {
  for (const h of hands) { h.ok = false; h.src = null; }
  for (const src of frame.session.inputSources) {
    if (src.handedness === 'none' || src.hand || !src.gripSpace) continue; const h = hands[src.handedness === 'left' ? 0 : 1], sq0 = h.sq, tr0 = h.tr, a = frame.getPose(src.targetRaySpace, ref), g = frame.getPose(src.gripSpace, ref); h.src = src; if (!a || !g) continue; h.ok = true;
    const p = a.transform.position, m = a.transform.matrix, o = a.transform.orientation, k = g.transform.position; h.ro.set(p.x, p.y, p.z); h.rd.set(-m[8], -m[9], -m[10]); h.rq.set(o.x, o.y, o.z, o.w); h.p.set(k.x, k.y, k.z);
    const b = src.gamepad ? src.gamepad.buttons : [], val = i => b[i] ? b[i].value || +b[i].pressed : 0, dn = i => !!(b[i] && b[i].pressed), v = Math.max(val(1), val(0)); h.sq = sq0 ? v > 0.40 : v > 0.55; h.tr = val(0) > 0.5; h.aDown = dn(4) && !h.b4; h.b4 = dn(4); h.bDown = dn(5) && !h.b5; h.b5 = dn(5); const x = src.gamepad ? src.gamepad.axes : []; h.ax = Math.abs(x[2] || 0) > 0.15 ? x[2] : 0; h.ay = Math.abs(x[3] || 0) > 0.15 ? x[3] : 0; h.sqDown = h.sq && !sq0; h.trDown = h.tr && !tr0;
  }
  for (const h of hands) if (!h.ok) h.sq = h.tr = h.sqDown = h.trDown = h.aDown = h.bDown = false;
}
function versJeu(p, o, dir) { const r = D.root, a = r.rotation.y, c = Math.cos(a), s = Math.sin(a), dx = dir ? p.x : p.x - r.position.x, dz = dir ? p.z : p.z - r.position.z; o.set(c * dx - s * dz, dir ? p.y : p.y - r.position.y, s * dx + c * dz); return o; }
const _o = new V3(), _d = new V3(), _q = new Q4(), DEVANT = new V3(0, -0.012, -0.075);
// pose du palet dans la main, dans le repère du jeu
function poseMain(h) { h.rq.toRotationMatrix(BABYLON.TmpVectors.Matrix[0]); const c = V3.TransformNormal(DEVANT, BABYLON.TmpVectors.Matrix[0]).addInPlace(h.ro); versJeu(c, _o); const a = D.root.rotation.y; new Q4(0, Math.sin(-a / 2), 0, Math.cos(-a / 2)).multiplyToRef(h.rq, _q); return { p: [_o.x, _o.y, _o.z], q: [_q.x, _q.y, _q.z, _q.w] }; }
// droite des moindres carrés sur les positions récentes : [vitesse x, y, z]
function pente(H, a, b) { let L = H.filter(q => q.t >= a && q.t <= b); if (L.length < 3) L = H.filter(q => q.t >= a - 0.16 && q.t <= b).slice(-3); if (L.length < 3) return null; /* image lente : on élargit */ let t = 0; const m = [0, 0, 0]; for (const q of L) { t += q.t; for (const i of [0, 1, 2]) m[i] += q.p[i]; } t /= L.length; let d = 0; const v = [0, 0, 0]; for (const q of L) { const k = q.t - t; d += k * k; for (const i of [0, 1, 2]) v[i] += k * (q.p[i] - m[i] / L.length); } return d > 1e-9 ? v.map(x => x / d) : null; }
function vitesseMain(H) { // au lâcher le doigt traîne : on prend le meilleur élan des derniers instants
  const t = H[H.length - 1].t; let v = null, n = 0; for (const r of [0, 0.02, 0.04, 0.06]) { const q = pente(H, t - r - 0.065, t - r + 0.001); if (!q) continue; const l = Math.hypot(...q) * (1 - r * 2.2); if (l > n) { n = l; v = q; } } return v || [0, 0, 0];
}
function tenirAR(dt) {
  if (!aLancer()) return; for (const [i, h] of hands.entries()) if (h.ok && h.sqDown && !hands.some(o => o.tient)) { h.tient = true; mainForte = i; h.H = []; pulse(h, 0.4, 18); snd.tick(false); }
  const h = hands[mainForte].ok ? hands[mainForte] : hands[mainForte ^ 1]; if (!h.ok) return; const d = P.d, o = poseMain(h), now = performance.now() / 1000; d.o.position.set(...o.p); d.o.rotationQuaternion.set(...o.q);
  if (!h.tient) return; h.H.push({ t: now, p: o.p, q: o.q }); if (h.H.length > 40) h.H.shift(); if (h.sq) return;
  h.tient = false; let v = vitesseMain(h.H).map(x => x * cfg.force); const l = Math.hypot(...v); if (l < 1.4 || v[2] > -0.6) { if (l > 0.7) say('Lance vers la planche', 'et lâche dans le mouvement', 1.6); return; } if (o.p[2] < -0.95) { say('Reste derrière la ligne', '', 1.6); return; }
  v = corriger(o.p, v); const a = clamp(l / 6, 0.3, 1); pulse(h, a, 40); // le palet part bien à plat, tourné comme la main l'a tourné
  const q = o.q, ny = 1 - 2 * (q[0] * q[0] + q[2] * q[2]), yaw = 2 * Math.atan2(q[1], q[3]), nx = 2 * (q[0] * q[1] - q[3] * q[2]), nz = 2 * (q[1] * q[2] + q[3] * q[0]), k = [1, 0.5, 0.22][cfg.aide], s = ny < 0 ? -1 : 1; lancer(o.p, assiette(clamp(nz * s, -0.7, 0.7) * k + 0.12 * (1 - k), yaw, clamp(-nx * s, -0.7, 0.7) * k), v, 11 * (mainForte ? 1 : -1), [0, 0, 0]);
}
function rayon(h, L) { h.ray.isVisible = true; h.ray.position.copyFrom(h.ro); h.ray.scaling.y = L; Q4.FromUnitVectorsToRef(V3.UpReadOnly, _d.copyFrom(h.rd).normalize(), h.ray.rotationQuaternion); }

/*@GESTES@*/
Gestes.objet = () => { const q = P.d.o.rotationQuaternion; return [q.x, q.y, q.z, q.w]; };

/* ---------- tes pieds sur la ligne, la planche là où tu regardes ---------- */
let needPlace = 0, attenteAR = null;
function placeFront() { const c = xr.baseExperience.camera, f = c.getForwardRay().direction, l = Math.hypot(f.x, f.z) || 1; D.root.position.set(c.position.x + f.x / l * 0.28, 0, c.position.z + f.z / l * 0.28); D.root.rotation.y = Math.atan2(-f.x, -f.z); D.ouvrir.place(D.root); D.refaireOmbres(); }

/* ---------- en VR, tes mains : le pouce dessus, l'index dessous, comme on tient un palet ---------- */
let mainsVR = null;
function faireMains() {
  const m = D.mP.clone('main-joueur'); m.roughness = 0.62; mainsVR = [-1, 1].map(s => {
    const T = new Tas(), pc = '#dda584', o = (x, y, z) => [x * s, y, z]; T.grille(10, 16, (u, v) => { const a = v * 6.28318, z = 0.070 - u * 0.096, k = [0.62, 0.70, 0.80, 0.92, 1, 1.02, 1.02, 1, 0.94, 0.78, 0.30][Math.round(u * 10)]; return o(0.022 + Math.cos(a) * 0.0165 * (0.75 + 0.25 * k) - 0.004 * u, -0.036 + 0.006 * u + Math.sin(a) * 0.041 * k, z); }, null, pc, { ferme: true });
    const doigt = (P, r) => { let q = P; for (let j = 0; j < 2; j++) q = [q[0], ...q.flatMap((p, i) => i + 1 < q.length ? [p.map((v, n) => v * 0.75 + q[i + 1][n] * 0.25), p.map((v, n) => v * 0.25 + q[i + 1][n] * 0.75)] : []), q[q.length - 1]]; T.corde(q.map(p => o(...p)), [r, r * 0.84], pc, 10); T.boule(...o(...P[P.length - 1]), r * 0.86, pc, { n: 6, N: 10 }); };
    doigt([[0.018, -0.006, 0.034], [0.006, 0.008, 0.004], [0.003, 0.006, -0.034], [0.001, 0.001, -0.062]], 0.0105); doigt([[0.022, -0.010, -0.012], [0.024, -0.016, -0.046], [0.013, -0.024, -0.070], [0.000, -0.025, -0.080]], 0.0092); [[-0.031, 0.0094, 0], [-0.049, 0.0090, 0.004], [-0.065, 0.0080, 0.010]].forEach(([y, r, d]) => doigt([[0.022, y, -0.010 + d], [0.021, y - 0.002, -0.044 + d], [0.000, y - 0.003, -0.052 + d], [-0.013, y - 0.002, -0.030 + d], [-0.008, y, -0.012 + d]], r));
    T.grille(72, 20, (u, v) => { const a = v * 6.28318, z = 0.060 + u * 0.24, r = 0.034 + 0.012 * u + (u < 0.05 ? 0.002 : 0) + 0.0012 * Math.sin(u * 40 + a * 2); return o(0.022 + 0.010 * u + Math.cos(a) * r, -0.036 - 0.055 * u + Math.sin(a) * r * 1.08, z); }, null, (p, n, u) => u < 0.10 ? '#f3eee0' && lin3('#f3eee0') : (u * 9) % 1 < 0.42 ? lin3('#1b2c52') : lin3('#f3eee0'), { ferme: true }); const f = o(0.032, -0.091, 0.300); T.tour([[0, 0], [0.047, 0.0005]], f[0], f[1], f[2], '#26211e', 14); const q = T.fini(scene, 'main-joueur', m, null); q.isPickable = false; q.rotationQuaternion = new Q4(); q.setEnabled(false); return q; });
}
function montrerMains() { if (!mainsVR) return; hands.forEach((h, i) => { const m = mainsVR[i], on = xrOn && !enAR && h.ok; if (m.isEnabled() !== on) m.setEnabled(on); if (on) { m.position.copyFrom(h.ro); m.rotationQuaternion.copyFrom(h.rq); } }); }

/* ============================================================
   PANNEAUX DANS LE CASQUE
   ============================================================ */
const TON = { papier: '#fbf8ee', encre: '#13284a', doux: '#51617c', filet: 'rgba(19,40,74,.22)', rouge: '#d63f2a', bleu: '#1d5fa6' }, FONT = 'Jost, Futura, system-ui, sans-serif', AFFICHE = '"Abril Fatface", Didot, Georgia, serif';
function mkPanel(name, w, h, pw, ph) {
  const t = new BABYLON.DynamicTexture(name, { width: pw, height: ph }, scene, true), m = BABYLON.MeshBuilder.CreatePlane(name, { width: w, height: h, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene), k = new BABYLON.StandardMaterial(name, scene); t.hasAlpha = true; t.anisotropicFilteringLevel = 8; k.disableLighting = true; k.emissiveColor = BABYLON.Color3.Black(); k.diffuseColor = BABYLON.Color3.Black(); k.specularColor = BABYLON.Color3.Black(); k.emissiveTexture = t; k.opacityTexture = t; k.backFaceCulling = false; k.imageProcessingConfiguration = new BABYLON.ImageProcessingConfiguration();
  const uv = m.getVerticesData('uv'), pos = m.getVerticesData('position'), nor = m.getVerticesData('normal'); for (let i = 0; i < uv.length / 2; i++) uv[i * 2] = nor[i * 3 + 2] > 0 ? pos[i * 3] / w + 0.5 : 0.5 - pos[i * 3] / w; m.setVerticesData('uv', uv); m.material = k; m.parent = D.piste; m.isVisible = false; m.isPickable = false; return { m, t, g: t.getContext(), w, h, pw, ph, btn: [], kind: '' };
}
const panel = mkPanel('panneau', 0.74, 0.58, 1200, 940), ardoise = mkPanel('ardoise', 1.10, 0.62, 1100, 620); panel.m.position.set(0, 1.38, -0.82);
const chevalet = (() => { const T = new Tas(), c = '#8a5f34'; for (const s of [-1, 1]) { T.corde([[s * 0.47, 0, 0.0], [s * 0.30, 1.42, -0.055]], 0.016, c, 8); } T.corde([[0, 0, -0.42], [0, 1.38, -0.055]], 0.015, c, 8); T.boite(1.0, 0.030, 0.05, 0, 0.635, 0.012, 0, c, 1, { b: 0.005 }); const m = T.fini(scene, 'chevalet', D.mP, D.piste); m.isPickable = false; m.setEnabled(false); D.portent.push(m); return m; })(); panel.m.alphaIndex = 50; ardoise.m.alphaIndex = 10;
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function text(g, s, x, y, size, w = 400, c = TON.encre, al = 'left', f = FONT, max) { g.font = `${w} ${size}px ${f}`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; max ? g.fillText(s, x, y, max) : g.fillText(s, x, y); }
function button(Pn, x, y, w, h, label, on, fn, strong, sub) { const g = Pn.g, id = label + x + y, hot = hands.some(q => q.hot && q.hot.id === id), plein = on || strong; rr(g, x, y, w, h, 14); g.fillStyle = plein ? (hot ? '#234577' : TON.encre) : hot ? '#e3e7ea' : 'rgba(0,0,0,0)'; g.fill(); g.lineWidth = 3; g.strokeStyle = plein ? TON.encre : TON.filet; g.stroke(); const c = plein ? '#fff' : TON.encre; text(g, label, x + w / 2, y + h / 2 - (sub ? h * 0.15 : 0), sub ? 40 : Math.min(40, h * 0.46), plein ? 600 : 400, c, 'center', FONT, w - 20); if (sub) text(g, sub, x + w / 2, y + h * 0.74, 27, 400, plein ? '#c9d6e8' : TON.doux, 'center', FONT, w - 16); Pn.btn.push({ id, x, y, w, h, fn }); }
function fondP(Pn) { const g = Pn.g; Pn.btn = []; g.clearRect(0, 0, Pn.pw, Pn.ph); rr(g, 3, 3, Pn.pw - 6, Pn.ph - 6, 30); g.fillStyle = TON.papier; g.fill(); rr(g, 18, 18, Pn.pw - 36, Pn.ph - 36, 18); g.lineWidth = 3; g.strokeStyle = TON.filet; g.stroke(); }
let page = 'menu';
function dessiner() { drawMenu(); }
function ligneOpt(k, y, h = 68, x0 = 400) { const o = OPTIONS.find(q => q.k === k), g = panel.g, ww = panel.pw - 60 - x0, n = o.v.length, bw = (ww - (n - 1) * 10) / n; text(g, o.label, 60, y + h / 2, 33, 400, TON.doux, 'left', FONT, x0 - 80); o.v.forEach((v, i) => button(panel, x0 + i * (bw + 10), y, bw, h, v[1], cfg[k] === v[0], () => setOpt(k, v[0]))); }
function drawMenu() {
  const Pn = panel, g = Pn.g, vif = P.phase !== 'fini' && P.phase !== 'idle' && state === 'menu', fini = P.phase === 'fini', W = Pn.pw - 120; fondP(Pn);
  if (page === 'reglages') { text(g, 'Réglages', 60, 112, 66, 400, TON.encre, 'left', AFFICHE); button(Pn, Pn.pw - 270, 74, 210, 76, 'Retour', false, () => { page = 'menu'; dessiner(); }); let y = 232; const L = [...(enAR ? ['vue'] : []), 'aide', 'force', 'dist', 'nb', 'but', 'gfx', 'sound'], pas = enAR ? 80 : 90; for (const k of L) { if (ami() && !net.host && ['dist', 'nb', 'but'].includes(k)) continue; ligneOpt(k, y, pas - 14, 440); y += pas; } if (perf.fps) text(g, `${perf.fps} images/s`, 60, Pn.ph - 34, 26, 400, TON.doux); Pn.t.update(); return; }
  text(g, fini ? (mode === 'duo' ? `Les ${NOMS()[P.gagnant].toLowerCase()} gagnent !` : Verdict.r ? Verdict.r.mot : P.gagnant ? nomBot() + ' gagne' : 'Gagné !') : vif ? 'Pause' : ami() ? 'À deux' : 'Palet breton', 60, 115, 78, 400, TON.encre, 'left', AFFICHE, W); let y = 240;
  if (vif || fini) { if (mode !== 'essai') { const w = W / 2; [0, 1].forEach(e => { rr(g, 60 + e * w, y, w - 8, 190, 14); g.fillStyle = e ? TON.bleu : TON.rouge; g.fill(); text(g, NOMS()[e], 96 + e * w, y + 95, 56, 400, '#fff', 'left', AFFICHE); text(g, '' + P.s[e], 60 + e * w + w - 50, y + 100, 130, 400, '#fff', 'right', AFFICHE); }); y += 225; } for (const [a, b] of bilan()) { text(g, a, 60, y + 24, 34, 400, TON.doux); text(g, b, Pn.pw - 60, y + 24, 36, 600, TON.encre, 'right'); y += 60; } }
  else if (ami()) text(g, net.nom + (amiPret ? ' est là et t’attend.' : ' est connecté.'), 60, y + 40, 40, 400, TON.doux);
  else { const M = [['solo', 'Contre un bot'], ['duo', 'Même endroit'], ['essai', 'Entraînement']], w = (W - 20) / 3; M.forEach(([k, l], i) => button(Pn, 60 + i * (w + 10), y, w, 88, l, mode === k, () => { mode = k; placerGens(); dessiner(); })); y += 112; if (mode === 'solo') { const o = OPTIONS[0], bw = (W - 14) / 2; o.v.forEach((v, i) => button(Pn, 60 + (i % 2) * (bw + 14), y + (i >> 1) * 116, bw, 104, v[1], cfg.level === v[0], () => setOpt('level', v[0]), false, v[2])); y += 244; } ligneOpt('dist', y); y += 84; if (mode !== 'essai') ligneOpt('but', y); }
  const go = Pn.ph - 140; button(Pn, 60, go, 300, 100, vif ? 'Reprendre' : fini ? 'Revanche' : 'Jouer', false, () => play(vif), true); let x = 372; for (const [l, w, f] of [...((vif || fini) && !ami() ? [['Changer', 180, () => { P.phase = 'idle'; vider(); placerGens(); dessiner(); }]] : []), ['Réglages', 190, () => { page = 'reglages'; dessiner(); }], ['Recentrer', 200, () => { placeFront(); placerDecor(); }], ...(ami() ? [[net.voix.mic ? 'Micro ouvert' : 'Micro coupé', 210, () => net.voix.toggle()]] : []), ['Quitter', 0, () => xr.baseExperience.exitXRAsync()]]) { const ww = w || Pn.pw - 60 - x; button(Pn, x, go, ww, 100, l, false, f); x += ww + 12; } Pn.t.update();
}
function showPanel(k) { page = 'menu'; if (!xrOn) return; panel.kind = k; panel.m.isVisible = true; for (const h of hands) { h.hot = null; h.drag = null; } dessiner(); }
function hidePanel() { panel.kind = ''; panel.m.isVisible = false; for (const h of hands) { h.ray.isVisible = false; h.hot = null; } }
/* le menu du casque, commun aux jeux Ludaro : bouton « Menu », ou B ou Y */
const casque = MenuCasque({
  scene, mains: () => hands, tete: () => xr.baseExperience.camera, pulse, tic: () => snd.tick(false), quitter: () => xr.baseExperience.exitXRAsync(), theme: { fond: TON.papier, fond2: '#fff', texte: TON.encre, doux: TON.doux, filet: TON.filet, fort: TON.encre, surFort: '#fff', rayon: '#ffe08a', police: FONT, affiche: AFFICHE, rond: 14 }, panneau: panel.m, sortie: () => enAR ? 'Quitter l’AR' : 'Quitter la VR',
  pret: () => xrOn && !needPlace && state !== 'accueil', enJeu: () => state === 'jeu', pause, auto: () => state === 'menu' && panel.kind === 'menu' && page === 'menu' && P.phase !== 'fini' && P.phase !== 'idle',
  occupee: h => !!h.drag || !!h.tient, ou: p => V3.TransformCoordinatesToRef(new V3(-0.80, 1.36, -1.05), D.root.computeWorldMatrix(true), p),
  perte: jeux => ami() && jeux ? `Tu quittes la partie et ${amiNom()} se retrouve seul.` : P.phase !== 'fini' && P.phase !== 'idle' && jeux && !ami() ? 'La partie en cours sera perdue.' : '',
  question: () => net.question(),
  menu: () => {
    const vif = P.phase !== 'fini' && P.phase !== 'idle' && state !== 'placement', seul = mode === 'essai', N = NOMS();
    return {
      titre: vif ? 'Pause' : 'Menu', fort: vif && { t: 'Reprendre', f: () => play(true) },
      infos: ami() && net.info() ? net.info() : vif ? seul ? 'Entraînement.' : `${N[0]} ${P.s[0]}, ${N[1]} ${P.s[1]}.${ami() ? ' La partie reprend quand vous êtes prêts tous les deux.' : ''}` : '',
      liste: [
        ...(vif && !ami() ? [{ t: 'Recommencer', sur: { t: 'Recommencer ?', x: 'Le score repart à zéro.', oui: 'Oui, recommencer' }, f: () => play(false) }, { t: 'Changer de partie', sur: { t: 'Changer de partie ?', x: 'La partie en cours sera perdue.', oui: 'Oui, changer' }, f: () => { P.phase = 'idle'; vider(); placerGens(); state = 'menu'; ardoiseSale = true; showPanel('menu'); } }] : []),
        ami() && { t: net.voix.mic ? 'Couper le micro' : 'Ouvrir le micro', f: () => { net.voix.toggle(); return true; } }, ...net.choix(),
        ...(state === 'menu' ? [{ t: 'Me recentrer', f: () => { placeFront(); placerDecor(); return true; } }, { t: 'Réglages', f: () => { showPanel('menu'); page = 'reglages'; dessiner(); } }] : [])]
    };
  }
});
const _inv = new BABYLON.Matrix();
function pointPanel() {
  let changed = false; panel.m.computeWorldMatrix(true).invertToRef(_inv); for (const h of hands) { const prev = h.hot; h.hot = null; let len = 0.3; if (h.ok) { V3.TransformCoordinatesToRef(h.ro, _inv, _o); V3.TransformNormalToRef(h.rd, _inv, _d); const t = -_o.z / _d.z; if (t > 0 && t < 5) { const x = (_o.x + _d.x * t) / panel.w, y = (_o.y + _d.y * t) / panel.h; if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) { len = t; const px = (x + 0.5) * panel.pw, py = (0.5 - y) * panel.ph; h.hot = panel.btn.find(b => px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h) || null; } } rayon(h, len); } else h.ray.isVisible = false; if ((prev && prev.id) !== (h.hot && h.hot.id)) { changed = true; if (h.hot) pulse(h, 0.1, 6); } }
  for (const h of hands) if (h.ok && h.hot && h.trDown) { const f = h.hot.fn; h.sqDown = h.trDown = false; h.sq = false; pulse(h, 0.35, 14); snd.tick(false); f(); return; } if (changed) dessiner();
}
/* la planche vue de dessus, pour l'écran et pour l'ardoise */
function plan2D(g, x, y, s) {
  g.save(); rr(g, x, y, s, s, s * 0.05); g.clip(); g.fillStyle = '#e8cb99'; g.fillRect(x, y, s, s); g.strokeStyle = 'rgba(110,70,30,.35)'; g.lineWidth = s * 0.006; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(x, y + s * i / 5); g.lineTo(x + s, y + s * i / 5); g.stroke(); }
  const k = s / PLANCHE.cote, c = P.phase === 'idle' ? { L: [] } : compte(), pt = d => [x + s / 2 + d.x * k, y + s / 2 + (d.z - cz()) * k]; if (P.m.actif && c.L.length) { const [a, b] = pt(P.m); g.strokeStyle = 'rgba(19,40,74,.5)'; g.lineWidth = s * 0.008; g.setLineDash([s * 0.02, s * 0.02]); g.beginPath(); g.arc(a, b, c.L[0].c * k, 0, 7); g.stroke(); g.setLineDash([]); }
  for (const d of pieces) if (d.actif && !d.sol) { const [a, b] = pt(d); g.beginPath(); g.arc(a, b, d.R * k * (d.e < 0 ? 1.0 : 1.06), 0, 7); g.fillStyle = d.e < 0 ? '#e0ad45' : d.e ? TON.bleu : TON.rouge; g.fill(); g.lineWidth = s * 0.011; g.strokeStyle = d.e < 0 ? '#6b4308' : c.L[0] && c.L[0].d === d ? '#ffe08a' : 'rgba(255,255,255,.75)'; g.stroke(); } g.restore();
}
function drawArdoise() {
  const g = ardoise.g, W = ardoise.pw, H = ardoise.ph; g.clearRect(0, 0, W, H); rr(g, 4, 4, W - 8, H - 8, 26); g.fillStyle = '#8a5f34'; g.fill(); rr(g, 24, 24, W - 48, H - 48, 14); g.fillStyle = '#232a2e'; g.fill(); plan2D(g, W - 500, 60, 440);
  if (mode === 'essai') { const v = P.moy.filter(q => q !== null); text(g, 'Entraînement', 62, 110, 62, 400, '#fff', 'left', AFFICHE, 480); text(g, 'Meilleur', 62, 230, 44, 400, '#c9d2d4'); text(g, v.length ? cm(Math.min(...v)).replace('collé au maître', 'collé') : '', 62, 300, 78, 400, '#ffe08a', 'left', AFFICHE, 480); }
  else [0, 1].forEach(e => { const y = 70 + e * 170; rr(g, 58, y, 500, 150, 14); g.fillStyle = e ? TON.bleu : TON.rouge; g.fill(); if (P.tour === e && P.phase !== 'compte') { g.lineWidth = 7; g.strokeStyle = '#ffe08a'; g.stroke(); } text(g, NOMS()[e], 86, y + 50, 56, 400, '#fff', 'left', AFFICHE, 300); text(g, '' + P.s[e], 530, y + 80, 130, 400, '#fff', 'right', AFFICHE); for (let i = 0; i < regle('nb'); i++) { g.beginPath(); g.arc(100 + i * 42, y + 112, 14, 0, 7); g.fillStyle = i < P.n[e] ? '#fff' : 'rgba(255,255,255,.25)'; g.fill(); } });
  const m = msg && performance.now() < msg.until ? msg : null; text(g, m ? m.t : aLancer() ? (P.quoi === 'maitre' ? 'Lance le maître' : 'À toi de lancer') : P.phase === 'bot' ? 'À ' + (ami() ? amiNom() : nomBot()) : ami() && P.phase === 'idle' ? 'En attente de ' + amiNom() : '', 62, 468, 70, 400, '#fff', 'left', AFFICHE, 490); const s = m ? m.sub : aLancer() ? 'Serre la gâchette, balance, lâche' : ''; if (s) text(g, s, 64, 540, 40, 400, '#c9d2d4', 'left', FONT, 490); ardoise.t.update();
}

/* ============================================================
   CAMÉRA À L'ÉCRAN
   ============================================================ */
const camS = { p: new V3(), c: new V3(), vu: new V3(0, 0.3, -4), plan: 'accueil', k: 4, f: 0.8 }; let orbite = 0;
function planS(p) { camS.plan = p; }
function cadrer(dt) {
  const port = portrait(), a = innerWidth / innerHeight, B = camS, z = cz(); let k = 4.2, f = port ? 0.86 : 0.74; const loin = l => { const d = Math.atan(Math.tan(f / 2) * a); return Math.max(0.75, l / Math.tan(Math.min(d, f / 2) * 0.86)); }; if (port && state !== 'accueil' && P.phase !== 'fini' && (B.plan === 'dessus' || P.phase === 'suite')) f = 0.52;
  if (state === 'accueil' || P.phase === 'fini') { orbite += CALME.matches ? 0 : dt; const w = 0.42 + Math.sin(orbite * 0.13) * 0.30, d = port ? 4.7 : 2.6; B.p.set(Math.sin(w) * d + 0.2, port ? 1.30 : 1.0, z + Math.cos(w) * d); B.c.set(port ? -0.30 : -0.75, port ? -0.38 : 0.55, z - 0.4); k = 2.2; }
  else if (B.plan === 'vol' && P.d) { const d = P.d, t = clamp(P.t / 0.75, 0, 1), L = loin(0.44); if (port) { f = 0.56; const l = 0.42 / Math.tan(Math.atan(Math.tan(0.28) * a) * 0.90); B.p.set(0.10, 0.40 + 0.24 * l, z + l * 0.97); B.c.set(d.x * 0.2, 0.50 + (1 - t) * 0.35, z); } else { B.p.set(0.12, 0.55 + 0.30 * L, z + 0.2 + L * 0.92); B.c.set(d.x * 0.25, 0.16 + (1 - t) * 0.6, z); } k = 3.4; }
  else if (B.plan === 'dessus') { const L = loin(0.40); B.p.set(0.0, L * 0.98, z + L * 0.42); B.c.set(0, 0, z - (port ? 0.16 : 0.04)); k = 3; }
  else if (P.phase === 'bot') { B.p.set(port ? -0.15 : 0.45, 1.62, port ? 3.1 : 2.15); B.c.set(port ? -0.62 : -0.40, port ? 0.86 : 0.98, -1.6); k = 3.2; }
  else { const R = 2.55; B.p.set(0, 1.60, port ? R : 0.78); B.c.set(0, port ? 1.60 - 0.130 * (R - z) : 0.46, z); k = 4.6; f = port ? [0, 0, 0, 0.47, 0.41, 0.37][regle('dist')] * clamp(0.5 / a, 0.9, 1.12) : [0, 0, 0, 0.62, 0.53, 0.48][regle('dist')]; }
  if (P.phase === 'suite' && P.t < P.attente - 0.15 && B.plan === 'vol') { const d = P.d, bon = valide(d) && valide(P.m), x = bon ? (d.x + P.m.x) / 2 : 0, w = bon ? (d.z + P.m.z) / 2 : z, L = loin(bon ? clamp(Math.hypot(d.x - P.m.x, d.z - P.m.z) / 2 + 0.13, 0.17, 0.42) : 0.42); B.p.set(x * 0.8 + 0.05, L * 0.62, w + L * 0.80); B.c.set(x, port ? 0.10 : 0.02, w); k = 4.4; }
  k = CALME.matches || !camS.pret ? 1 : 1 - Math.exp(-dt * k); camS.pret = true; V3.LerpToRef(cam.position, B.p, k, cam.position); V3.LerpToRef(B.vu, B.c, k, B.vu); cam.fov += (f - cam.fov) * k; cam.setTarget(B.vu);
}

/* ============================================================
   FLUIDITÉ
   ============================================================ */
const perf = { q: 0, n: 0, slow: 0, t: 0, fps: 0, hz: 60, rest: 2 }, KEY = () => 'palet-q-' + (xrOn ? enAR ? 'ar2' : 'vr' : 'ecran');
function setQuality(q) { perf.q = q; perf.rest = 2; perf.n = perf.slow = perf.t = 0; const o = [2048, 2048, 1024, 0][q]; if (setQuality.o !== o) { setQuality.o = o; D.ombrer(o); } if (xrOn) { const s = xr && xr.baseExperience.sessionManager.session, l = s && s.renderState && s.renderState.baseLayer; if (l && 'fixedFoveation' in l) l.fixedFoveation = [0, 0.4, 0.8, 1][q]; } else engine.setHardwareScalingLevel(BASE * [1, 1.15, 1.4, 1.9][q]); }
function startQuality() { let q = 0; if (cfg.gfx === 'fluide') q = 2; else if (cfg.gfx === 'auto') q = clamp(+relis(KEY()) || 0, 0, 3); if (!xrOn) perf.hz = 60; setQuality(q); }
function watch(raw) { if (raw > 0.5) return; perf.n++; perf.t += raw; if (raw > 1.35 / perf.hz) perf.slow++; if (perf.t < 1.5) return; perf.fps = Math.round(perf.n / perf.t); const bad = perf.slow / perf.n; perf.n = perf.slow = perf.t = 0; if (perf.rest > 0) { perf.rest--; return; } if (cfg.gfx === 'auto' && bad > 0.25 && perf.q < 3) { setQuality(perf.q + (perf.fps < perf.hz * 0.5 && perf.q < 2 ? 2 : 1)); garde(KEY(), perf.q); } }

/* ============================================================
   BOUCLE
   ============================================================ */
let lastT = performance.now(), hudSale = true;
function update(now) {
  const raw = (now - lastT) / 1000, dt = Math.min(0.1, Math.max(0.001, raw)); lastT = now; watch(raw);
  if (xrOn) {
    const sm = xr.baseExperience.sessionManager; if (sm.session.visibilityState === 'hidden') return; if (sm.currentFrame) { casque.avant(); readPads(sm.currentFrame, sm.referenceSpace); }
    if (needPlace && xr.baseExperience.camera.position.y > 0.3 && --needPlace === 0) { placeFront(); placerDecor(); D.root.setEnabled(true); D.ouvrir.a = 0; if (attenteAR) { const f = attenteAR; attenteAR = null; f(); } }
    for (const h of hands) h.ray.isVisible = false; casque.image(); if (panel.m.isVisible && !casque.ouvert) pointPanel(); if (state === 'jeu') { if (hands.some(h => h.ok && h.bDown)) pause(); else tenirAR(dt); }
    if (enAR) D.ouvrir.avancer(dt, cfg.vue); montrerMains();
  }
  if (state === 'jeu') { P.t += dt; const v = monde.avancer(dt); if (P.phase === 'bot') { if (P.t > 0.35) bot.jouer(dt); } else if (P.phase === 'vol') { if (P.t > 7) for (const d of pieces) d.dort = true; if (!v || monde.calme) pose(); } else if ((P.phase === 'suite' || P.phase === 'compte') && P.t > P.attente) { const f = P.suite; P.phase = 'entre'; f(); } if (bot.relache > 0) { bot.relache -= dt; if (bot.relache <= 0) bot.bras = false; } }
  D.suivreOmbres(dt); flatUpdate(dt); vivre(dt, now); montrer(); Gestes.envoyer(now);
  if (xrOn) { const on = state === 'jeu' || (state === 'menu' && P.phase !== 'idle'); ardoise.m.isVisible = on; chevalet.setEnabled(on); ardoise.m.position.set(-1.35, 0.98, cz() + 0.05); chevalet.position.set(-1.35, 0, cz() + 0.05); ardoise.m.rotation.y = chevalet.rotation.y = 0.29; if (msg && now > msg.until) { msg = null; ardoiseSale = true; } if (on && ardoiseSale) { ardoiseSale = false; drawArdoise(); } }
  else { cadrer(dt); if (hudSale) hud(); }
  if (snd.ctx) { const c = scene.activeCamera; snd.listener(c.globalPosition, c.getForwardRay(1).direction, V3.UpReadOnly); }
}
function hud() {
  hudSale = false; const N = NOMS(), pts = e => Array.from({ length: regle('nb') }, (_, i) => `<u${i < P.n[e] ? '' : ' class="v"'}></u>`).join(''); $('e-a').textContent = mode === 'essai' ? 'Palets' : N[0]; $('e-b').textContent = N[1]; $('s-a').textContent = mode === 'essai' ? '' : P.s[0]; $('s-b').textContent = P.s[1]; $('p-a').innerHTML = pts(0); $('p-b').innerHTML = pts(1); document.querySelector('.eq.b').hidden = mode === 'essai'; document.querySelector('.eq.a').classList.toggle('tour', P.tour === 0 && mode !== 'essai'); document.querySelector('.eq.b').classList.toggle('tour', P.tour === 1); $('coup').hidden = !(aLancer() && P.quoi === 'palet'); $('carte').hidden = !P.m.actif; if (P.phase === 'idle' && ami()) { $('conseil').hidden = false; $('conseil').textContent = amiPret ? 'La partie commence…' : `En attente de ${amiNom()}, qui doit appuyer sur Jouer`; } else if (P.phase !== 'attente') $('conseil').hidden = true;
  $('c-lob').setAttribute('aria-pressed', !flat.tir); $('c-tir').setAttribute('aria-pressed', flat.tir); const c = $('carte').getContext('2d'); c.clearRect(0, 0, 236, 236); plan2D(c, 0, 0, 236);
}
scene.onBeforeRenderObservable.add(() => update(performance.now()));

/* ============================================================
   SESSION VR OU AR
   ============================================================ */
async function enterXR(ar) {
  snd.init(); $('erreur').textContent = ''; const reprise = state === 'menu' && P.phase !== 'fini', nette = clamp(+relis('palet-q-' + (ar ? 'ar2' : 'vr')) || 0, 0, 3) < 2 && cfg.gfx !== 'fluide' ? 1.2 : 1;
  try {
    if (!xr) {
      xr = await BABYLON.WebXRDefaultExperience.CreateAsync(scene, { disableDefaultUI: true, disableTeleportation: true, disablePointerSelection: true, disableNearInteraction: true, disableHandTracking: true, ignoreNativeCameraTransformation: true, inputOptions: { doNotLoadControllerMeshes: true, disableOnlineControllerRepository: true }, optionalFeatures: false, outputCanvasOptions: { canvasOptions: { antialias: true, depth: true, stencil: false, alpha: true, framebufferScaleFactor: nette } } });
      xr.baseExperience.onStateChangedObservable.add(s => {
        if (s === BABYLON.WebXRState.IN_XR) {
          xrOn = true; document.body.classList.add('xr'); scene.clearColor = enAR ? new BABYLON.Color4(0, 0, 0, 0) : new BABYLON.Color4(0.62, 0.78, 0.87, 1); state = 'menu'; if (!enAR && !mainsVR) faireMains(); for (const h of hands) h.tient = false; D.root.setEnabled(false); needPlace = 10; lastT = performance.now(); ardoiseSale = true; xr.baseExperience.camera.maxZ = 900; snd.ambiance(0); const rs = xr.baseExperience.sessionManager.referenceSpace; if (rs && rs.addEventListener) rs.addEventListener('reset', () => { needPlace = Math.max(needPlace, 2); });
          const ses = xr.baseExperience.sessionManager.session, fr = ses.supportedFrameRates; if (fr && ses.updateTargetFrameRate) { const l = Array.from(fr); perf.hz = l.includes(72) ? 72 : Math.min(...l.filter(q => q >= 60).concat(120)); if (!l.includes(perf.hz)) perf.hz = l[0]; ses.updateTargetFrameRate(perf.hz).catch(() => { perf.hz = 72; }); } startQuality();
        } else if (s === BABYLON.WebXRState.NOT_IN_XR && xrOn) {
          xrOn = enAR = false; casque.ranger(); D.ouvrir.actif(false); montrerMains(); chevalet.setEnabled(false); attenteAR = null; document.body.classList.remove('xr'); scene.clearColor = new BABYLON.Color4(0.62, 0.78, 0.87, 1); scene.activeCamera = cam; ardoise.m.isVisible = false; hidePanel(); D.root.position.setAll(0); D.root.rotation.y = 0; D.root.setEnabled(true); startQuality(); lastT = performance.now(); camS.pret = false; hudSale = true; if (P.phase === 'idle' || P.phase === 'fini') home(ami() ? 'ligne' : 'accueil'); else { state = 'menu'; vue = 'pause'; if (ami()) { net.ici = false; net.tell({ k: 'pret', v: false }); } placerDecor(); drawDom(); } snd.ambiance(state === 'accueil' ? 0 : 0.10);
        }
      });
    }
    if (xr.renderTarget && xr.renderTarget._options && xr.renderTarget._options.canvasOptions) xr.renderTarget._options.canvasOptions.framebufferScaleFactor = nette; enAR = ar; D.ouvrir.actif(ar); attenteAR = () => play(reprise); await xr.baseExperience.enterXRAsync(ar ? 'immersive-ar' : 'immersive-vr', 'local-floor');
  } catch (e) { attenteAR = null; if (!xrOn) { enAR = false; D.ouvrir.actif(false); } $('erreur').textContent = (ar ? 'L’AR' : 'La VR') + ' n’a pas pu démarrer : ' + (e && e.message || e); }
}

/* ============================================================
   PAGE
   ============================================================ */
let veille = null; const LIGNE_OK = !!window.RTCPeerConnection && !/claude/.test(location.hostname) && window.origin !== 'null';
async function eveil(on) { try { if (on && navigator.wakeLock && !veille) { veille = await navigator.wakeLock.request('screen'); veille.addEventListener('release', () => { veille = null; }); } else if (!on && veille) await veille.release(); } catch (e) { } }
function play(resume) { snd.init(); snd.ambiance(xrOn && !enAR ? 0.16 : 0.10); state = 'jeu'; hidePanel(); taire(); lastT = performance.now(); hudSale = true; ardoiseSale = true; for (const h of hands) h.tient = false; if (ami()) { if (!resume && P.phase !== 'fini') P.phase = 'idle'; placerDecor(); if (!resume) say('En attente de ' + amiNom(), '', 2.5); pretLigne(); if (resume && P.phase === 'attente') conseiller(); } else if (!resume) nouvelle(); else { placerDecor(); if (P.phase === 'attente') conseiller(); } eveil(true); drawDom(); if (!xrOn) document.activeElement && document.activeElement.blur(); }
function pause() { if (state !== 'jeu') return; state = 'menu'; vue = 'pause'; flat.id = null; eveil(false); taire(); for (const h of hands) h.tient = false; if (ami()) { net.ici = false; net.tell({ k: 'pret', v: false }); if (P.phase === 'idle') { state = 'accueil'; vue = 'ligne'; } } drawDom(); if (xrOn) { if (state === 'accueil') state = 'menu'; showPanel('menu'); } }
function home(v = 'accueil') { state = 'accueil'; vue = v; P.phase = 'idle'; taire(); eveil(false); snd.ambiance(0); vitrine(); if (v === 'ligne') mode = 'ligne'; placerDecor(); drawDom(); }
const quitter = () => { if (ami() && net.on) net.fini(true); home(); };
function vitrine() { vider(); mode = 'solo'; const z = cz(), y = PLANCHE.haut + PALET.H; P.m.poser(0.03, PLANCHE.haut + MAITRE.H, z - 0.02); [[0, 0, 0.09, 0.02, 0.4], [0, 1, -0.05, 0.10, 1.2], [1, 0, -0.04, -0.07, 2], [1, 1, 0.19, -0.13, 0.2], [0, 2, -0.21, 0.05, 2.6], [1, 2, 0.12, 0.20, 1]].forEach(([e, i, x, dz, a]) => P.dq[e][i].poser(x, y, z + dz, [0, Math.sin(a), 0, Math.cos(a)])); }
function bilan() { const L = []; if (mode === 'essai') { const v = P.moy.filter(q => q !== null); if (P.moy.length) L.push(['Sur la planche', `${v.length} sur ${P.moy.length}`]); if (v.length) L.push(['Distance moyenne', (v.reduce((a, b) => a + b, 0) / v.length * 100).toFixed(1).replace('.', ',') + ' cm'], ['Ton meilleur', cm(P.best)]); return L; } if (P.mene) L.push([P.phase === 'fini' ? 'Mènes jouées' : 'Mène', '' + P.mene]); if (P.best < 9) L.push([mode === 'duo' ? 'Meilleur palet' : 'Ton meilleur palet', cm(P.best)]); if (P.carreaux) L.push(['Palets chassés', '' + P.carreaux]); return L; }
const ecran = () => vue === 'reglages' || vue === 'regles' ? vue : state === 'menu' ? 'pause' : vue;
const segment = o => `<fieldset><legend>${o.label}</legend><div>${o.v.map((v, i) => `<button type="button" id="o-${o.k}-${i}" aria-pressed="${cfg[o.k] === v[0]}">${v[1]}</button>`).join('')}</div></fieldset>`;
function drawDom() {
  const e = ecran(), fini = P.phase === 'fini', opt = k => OPTIONS.find(o => o.k === k), relie = net.on, joue = ['solo', 'duo', 'essai', 'pause'].includes(e) || (e === 'ligne' && relie); document.body.dataset.etat = state; if (drawDom.v !== e + state) { drawDom.v = e + state; $('menu').scrollTop = 0; } for (const q of document.querySelectorAll('#menu section')) q.hidden = !q.dataset.v.split(' ').includes(e);
  $('titre').textContent = e === 'reglages' ? 'Réglages' : e === 'regles' ? 'Règles du jeu' : e === 'solo' ? 'Contre un bot' : e === 'duo' ? 'Même écran' : e === 'ligne' ? 'À deux' : e === 'essai' ? 'Entraînement' : e === 'pause' ? (fini ? (mode === 'duo' ? `Les ${NOMS()[P.gagnant].toLowerCase()} gagnent !` : Verdict.r ? Verdict.r.mot : P.gagnant ? nomBot() + ' gagne' : 'Gagné !') : 'Pause') : 'Palet breton';
  $('sous').textContent = e === 'accueil' ? 'Comment veux-tu jouer ?' : e === 'duo' ? 'Sur le même appareil, on se passe le palet.' : e === 'essai' ? 'Le maître est posé, tu lances sans compter.' : e === 'pause' && fini && mode === 'solo' ? (Verdict.r ? Verdict.r.sous : '') : e === 'pause' && ami() && net.cut ? 'Liaison coupée, elle revient toute seule.' : ''; $('sous').hidden = !$('sous').textContent; $('note').textContent = vrOk ? 'En VR, tu joues sur une terrasse face à la mer d’Iroise.' : 'Pour jouer en VR ou en AR, ouvre cette page dans un casque Quest.'; $('arriere').hidden = e === 'accueil' || e === 'pause';
  $('gens').innerHTML = opt('level').v.map((v, i) => `<button type="button" id="o-level-${i}" aria-pressed="${cfg.level === v[0]}"><b>${v[1]}</b><span>${v[2]}</span></button>`).join(''); $('o-partie').innerHTML = e === 'ligne' && !(relie && net.host) ? '' : (e === 'essai' ? ['dist', 'aide'] : ['dist', 'but']).map(k => segment(opt(k))).join(''); $('options').innerHTML = OPTIONS.filter(o => !['level', 'dist', 'but'].includes(o.k) && (!o.xr || (o.k === 'vue' ? arOk : arOk || vrOk))).map(segment).join('');
  for (const o of OPTIONS) o.v.forEach((v, i) => { for (const b of document.querySelectorAll(`#o-${o.k}-${i}`)) b.onclick = () => { setOpt(o.k, v[0]); const q = $(`o-${o.k}-${i}`); q && q.focus(); }; });
  { const st = net.status, att = st === 'attente'; $('moncode').hidden = !att; $('lecode').textContent = net.code; $('creer').hidden = relie || att || !LIGNE_OK; $('creer').disabled = st === 'ouverture' || st === 'recherche'; $('rejoindre').hidden = relie || att || !LIGNE_OK; $('etatnet').textContent = !LIGNE_OK ? 'Le jeu en ligne marche depuis la page publiée du jeu, pas depuis cet aperçu.' : net.err || (relie ? (net.cut ? net.attente() : net.nom + (amiPret ? ' est là et t’attend.' : ' est connecté.' + (net.host ? '' : ' La distance se règle de son côté.'))) : { ouverture: 'Ouverture de la partie…', recherche: 'Recherche de ton ami…', attente: 'La partie commencera quand il aura rejoint.', parti: 'Ton ami est parti.' }[st] || 'Crée une partie, ou tape le code de ton ami.');
    const v = net.voix, t = v.err || (v.mic ? 'Micro ouvert, couper' : 'Micro coupé, ouvrir'); $('b-micro').hidden = !relie || (e !== 'ligne' && e !== 'pause'); $('b-micro').textContent = t; $('micro').hidden = !relie; for (const b of [$('b-micro'), $('micro')]) b.setAttribute('aria-pressed', v.mic); $('micro').setAttribute('aria-label', v.mic ? 'Couper le micro' : 'Ouvrir le micro'); net.bandeau($('b-jeu'), e === 'ligne' || e === 'pause'); }
  $('bilan').hidden = mode === 'essai'; $('n-a').textContent = NOMS()[0]; $('n-b').textContent = NOMS()[1]; $('b-a').textContent = P.s[0]; $('b-b').textContent = P.s[1]; $('stats').innerHTML = bilan().map(q => `<div><dt>${q[0]}</dt><dd>${q[1]}</dd></div>`).join('');
  document.querySelector('.go').hidden = !joue; $('ar').hidden = !arOk; $('vr').hidden = !vrOk; const casque = arOk || vrOk, l = e === 'pause' ? (fini ? 'Revanche' : 'Reprendre') : 'Jouer'; $('vr').textContent = l + ' en VR'; $('ar').textContent = l + ' en AR'; $('ar').classList.toggle('fort', !vrOk); $('essai').textContent = casque ? l + ' sur cet écran' : l; $('essai').classList.toggle('fort', !casque); $('changer').hidden = !window.changerJeu || e !== 'accueil'; $('regler').hidden = e === 'reglages' || e === 'regles'; $('regles').hidden = e === 'regles' || e === 'pause'; $('retour').hidden = !(e === 'pause' || (e === 'ligne' && (relie || net.status === 'attente'))); $('retour').textContent = e === 'ligne' ? 'Annuler' : 'Quitter la partie';
}
const aller = v => { avant = ['reglages', 'regles'].includes(vue) ? avant : vue; vue = v; if (['solo', 'duo', 'essai'].includes(v)) mode = v; drawDom(); };
for (const k of ['solo', 'duo', 'ligne', 'essai']) $('v-' + k).onclick = () => aller(k); $('regler').onclick = () => aller('reglages'); $('regles').onclick = () => aller('regles'); $('arriere').onclick = () => { if (['reglages', 'regles'].includes(vue)) vue = avant; else { if (vue === 'ligne' && (net.on || net.status)) { if (net.on) net.fini(true); net.close(); mode = 'solo'; vitrine(); placerDecor(); } vue = 'accueil'; } drawDom(); };
$('b-micro').onclick = $('micro').onclick = () => { snd.init(); net.voix.toggle(); }; Id.champs($('identite'), () => net.presenter());
$('creer').onclick = () => { snd.init(); net.create(); }; $('rejoindre').onsubmit = e => { e.preventDefault(); snd.init(); const c = $('code').value.replace(/\D/g, ''); if (c.length === 6) net.join(c); else { net.err = 'Le code a six chiffres.'; drawDom(); } };
$('copier').onclick = async () => { const u = location.href.split('#')[0] + '#palet-' + net.code; try { await navigator.clipboard.writeText(u); $('copier').textContent = 'Lien copié'; } catch (e) { $('copier').textContent = 'Copie refusée, donne le code'; } setTimeout(() => { $('copier').textContent = 'Copier le lien'; }, 2200); };
$('changer').onclick = () => { location.hash = 'quilles'; location.reload(); }; $('ar').onclick = () => enterXR(true); $('vr').onclick = () => enterXR(false); $('essai').onclick = () => play(state === 'menu' && P.phase !== 'fini'); $('pause').onclick = pause; $('retour').onclick = quitter; $('c-lob').onclick = () => { flat.tir = false; hudSale = true; }; $('c-tir').onclick = () => { flat.tir = true; hudSale = true; };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.key === 'Escape') state === 'jeu' ? pause() : state === 'menu' && P.phase !== 'fini' && play(true); }); let port0 = innerWidth < innerHeight; addEventListener('resize', () => { engine.resize(); if (portrait() !== port0) { port0 = portrait(); placerGens(); } }); document.addEventListener('visibilitychange', () => { lastT = performance.now(); if (!document.hidden && state === 'jeu') eveil(true); });
(async () => { const tel = /Android/.test(navigator.userAgent) && /Mobile/.test(navigator.userAgent) && !/Oculus|Quest|Pico/i.test(navigator.userAgent), va = async m => { try { return !!navigator.xr && !tel && await navigator.xr.isSessionSupported(m); } catch (e) { return false; } }; vrOk = await va('immersive-vr'); arOk = await va('immersive-ar'); drawDom(); })(); // un téléphone n'a pas de manettes : il joue au doigt
home(); startQuality(); engine.runRenderLoop(() => scene.render());
if (LIGNE_OK) { const g = net.arriver() || net.restore(); if (g) { mode = 'ligne'; net.set('connecte'); if (g.p && g.p.f && reprendre(g.p.f)) { P.envois = Array.isArray(g.p.e) ? g.p.e : []; const l = P.envois.find(q => q.k === 'lancer' && q.n === P.nl); if (l && P.tour === 0) { P.envois = P.envois.filter(q => q.n < P.nl); lancer(l.p, l.q, l.v, l.spin, l.w); } state = 'menu'; vue = 'pause'; } else vue = 'ligne'; placerDecor(); drawDom(); } else if (/^#palet-\d{6}$/.test(location.hash)) { vue = 'ligne'; $('code').value = location.hash.slice(7); drawDom(); } }
if (document.fonts) Promise.all([document.fonts.load('40px "Abril Fatface"'), document.fonts.load('40px Jost'), document.fonts.load('600 40px Jost')]).then(() => { D.graver(); ardoiseSale = true; hudSale = true; });
$('charge').remove();
if (window.__banc) window.__j = { P, monde, cfg, pieces, D, cam, camS, bot, flat, hands, scene, engine, play, nouvelle, compte, lancer, corriger, vitesseMain, arret, lancerBot: () => bot.preparer(), get state() { return state; }, get mode() { return mode; }, set mode(v) { mode = v; }, net, rival, venus, Gestes, fn: { viserLob, assiette }, recu, attendu, pause, home, enterXR, get amiPret() { return amiPret; }, get xrOn() { return xrOn; }, setOpt, panel, casque, placeFront, joie, setQuality, get mains() { return mainsVR; }, update, FORCE, main0, classement };

/* ============================================================
   À DEUX EN LIGNE : liaison directe entre navigateurs (WebRTC).
   PeerJS ne sert qu'à se trouver avec un code à six chiffres.
   Deux canaux : un sûr pour ce qui compte, un rapide pour les gestes.
   La voix et l'identité passent aussi par ici.
   ============================================================ */
const PEER_LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', GARDE = 180000;
/* à augmenter seulement quand les messages échangés changent : deux pages de même PROTO jouent ensemble */
const PROTO = 1;

/* Trop de codes faux : on attend 5 minutes, puis 10, 20… une heure au plus. Le compte est commun aux jeux du site. */
const ESSAIS = {
  MAX: 5, FENETRE: 6e5, PAUSE: 3e5, PLAFOND: 36e5, cle: 'ludaro-essais', mem: null,
  lire() {
    let e = this.mem; const now = Date.now(); try { e = JSON.parse(localStorage.getItem(this.cle) || 'null') || e; } catch (x) { } e = e || {};
    const fin = Math.min(+e.fin || 0, now + this.PLAFOND);
    return { t: (Array.isArray(e.t) ? e.t : []).filter(x => x <= now && now - x < this.FENETRE), fin, n: now - fin < 864e5 ? Math.min(+e.n || 0, 9) : 0 };
  },
  noter(e) { this.mem = e; try { localStorage.setItem(this.cle, JSON.stringify(e)); } catch (x) { } },
  attente() { return Math.max(0, this.lire().fin - Date.now()); },
  faux() { // rend le nombre d'essais qui restent
    const e = this.lire(); e.t.push(Date.now()); const reste = this.MAX - e.t.length;
    if (reste <= 0) { e.fin = Date.now() + Math.min(this.PLAFOND, this.PAUSE * 2 ** e.n); e.n++; e.t = []; }
    this.noter(e); return Math.max(0, reste);
  },
  bon() { this.noter({ t: [], fin: 0, n: 0 }); },
  mot() { const m = Math.ceil(this.attente() / 60000); return `Trop de codes faux. Réessaie dans ${m} minute${m > 1 ? 's' : ''}.`; }
};
const JETON = /^[a-z0-9]{16,60}$/, tirage = n => { const a = crypto.getRandomValues(new Uint32Array(n)); return Array.from(a); };

class Net {
  constructor(prefixe, cle, jeu) { // prefixe : la salle du jeu ; cle : où garder la partie si la page se recharge ; jeu : son nom dans JEUX (session.js)
    this.jeu = jeu; this.prop = this.vieux = null; this.depart = this.trajet = false; this.mot = ''; this.sortir = () => { }; this.prefixe = prefixe; this.cle = cle; this.on = this.host = false; this.status = ''; this.code = ''; this.err = ''; this.jeton = ''; this.cut = 0; this.last = 0; this.lat = 0.03; this.autre = Id.inconnu(); this.geste = null; this.gesteT = 0; this.change = () => { }; this.dit = () => { }; this.sauve = () => null;
    this.voix = new Voice(this); this.voix.onChange = () => this.change();
  }
  get nom() { return this.autre.nom || 'Ton ami'; }
  /* le code ne sert qu'à la première rencontre ; ensuite, on se retrouve à une adresse secrète */
  get adresse() { return this.jeton && (this.on || !this.host) ? 'ludaro-s-' + this.jeton : this.prefixe + this.code; }
  presenter() { this.tell(Id.dire()); }
  lib() { return window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = PEER_LIB; s.integrity = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu'; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => no(new Error('lib')); document.head.append(s); }); }
  set(st) { this.status = st; this.change(); }
  async open(id) {
    await this.lib(); return new Promise((ok, no) => {
      const p = new Peer(id, window.PEER_OPT || {}), t = setTimeout(() => { p.destroy(); no(new Error('delai')); }, 12000); this.peer = p;
      p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); no(e); if (this.peer === p && this.fail) this.fail(e); });
      p.on('disconnected', () => { if (this.peer === p && !p.destroyed) setTimeout(() => { try { if (p.disconnected && !p.destroyed) p.reconnect(); } catch (e) { } }, 800); });
      p.on('connection', c => this.arrive(c));
    });
  }
  async create() {
    this.close(true); this.host = true; this.jeton = tirage(4).map(x => x.toString(36)).join(''); this.set('ouverture');
    for (let k = 0; k < 4; k++) { const code = String(tirage(1)[0] % 1e6).padStart(6, '0'); try { await this.open(this.prefixe + code); this.code = code; this.set('attente'); return; } catch (e) { if (this.peer) this.peer.destroy(); if (e.type !== 'unavailable-id') return this.error(e); } } this.error(new Error('code'));
  }
  arrive(c) { const m = c.metadata || {}; if (!this.host) return c.close(); if (!(m.j && m.j === this.jeton) && (this.on || this.conn)) { c.on('open', () => { c.send({ k: 'complet' }); setTimeout(() => c.close(), 400); }); return; } this.link(c); }
  async join(code) {
    if (ESSAIS.attente()) return this.error(new Error('pause'));
    this.close(true); this.host = false; this.code = code; this.jeton = ''; this.set('recherche');
    try { const p = await this.open(undefined); this.fail = e => { if (!this.on) this.error(e); }; this.link(p.connect(this.prefixe + code, { reliable: true, serialization: 'json', metadata: { v: VERSION, p: PROTO } })); this.timer = setTimeout(() => { if (!this.on) this.error(new Error('direct')); }, 15000); } catch (e) { this.error(e); }
  }
  error(e) {
    const m = { complet: 'Cette partie est déjà complète.', direct: 'La liaison directe n’aboutit pas. Essayez sur le même Wi-Fi.', version: 'Vos deux pages n’ont pas la même version du jeu. Rechargez-les toutes les deux, puis recommencez.' }[e && e.message];
    const reste = e && e.type === 'peer-unavailable' ? ESSAIS.faux() : -1;
    this.close(true); this.err = e && e.message === 'pause' || reste === 0 ? ESSAIS.mot() : reste > 0 ? `Aucune partie avec ce code. Vérifie les chiffres, et que ton ami a bien sa page ouverte.${reste < 3 ? ` Encore ${reste} essai${reste > 1 ? 's' : ''}.` : ''}` : m || 'Service de mise en relation injoignable. Réessaie dans un instant.'; this.set('erreur');
  }
  link(c) {
    const av = this.conn; this.conn = c; if (av && av !== c) try { av.close(); } catch (e) { } const mien = () => this.conn === c;
    c.on('open', () => { if (!mien()) return; this.rapide(c, mien); if (!this.host) return; if (+(c.metadata || {}).p !== PROTO) { c.send({ k: 'version' }); setTimeout(() => c.close(), 500); this.conn = null; this.err = 'Ton ami a une autre version du jeu. Rechargez vos deux pages.'; return this.change(); } c.send({ k: 'bonjour', v: VERSION, p: PROTO, j: this.jeton }); this.pret(); });
    c.on('data', m => { if (!mien() || !m || typeof m !== 'object') return; this.last = performance.now(); if (m.k === 'bonjour' && !this.host) { if (+m.p !== PROTO || !JETON.test(m.j)) return this.error(new Error('version')); ESSAIS.bon(); this.jeton = m.j; this.pret(); } else if (m.k === 'version' || m.k === 'complet') this.error(new Error(m.k)); else if (m.k === 'adieu') this.fini(); else if (m.k === 'jeu') this.session(m); else if (m.k === 'vie') { if (Number.isFinite(m.t)) this.tell({ k: 'echo', t: m.t }); } else if (m.k === 'echo') { const l = (performance.now() - m.t) / 2000; if (l >= 0 && l < 2) this.lat += (l - this.lat) * (l < this.lat ? 0.6 : 0.2); } else if (m.k === 'mic' || m.k === 'rtc') this.voix.signal(m); else if (m.k === 'moi') { this.autre = Id.propre(m); this.dit({ k: '_identite' }); this.change(); } else if (this.on) this.dit(m); });
    c.on('close', () => { if (mien()) this.on ? this.drop() : (this.conn = null); }); c.on('error', () => { if (mien() && this.on) this.drop(); });
  }
  pret() { const encore = this.on; this.trajet = false; if (encore && this.vieux) { this.vieux.destroy(); this.vieux = null; } if (!encore && this.host) setTimeout(() => this.fermerCode(), 1200); clearTimeout(this.timer); this.fail = null; this.cut = 0; this.err = ''; this.on = true; this.last = this.tick = performance.now(); clearInterval(this.beat); this.beat = setInterval(() => this.pulse(), 1000); this.seq = 0; this.rseq = -1; this.geste = null; this.set('connecte'); this.presenter(); if (encore) this.voix.back(); this.tell({ k: 'vie', t: this.last }); this.dit({ k: encore ? '_retour' : '_connecte' }); }
  /* ton ami est entré : le code est retiré, plus personne ne peut l'essayer */
  async fermerCode() {
    if (!this.on || this.depart || this.vieux || !this.peer) return; const v = this.vieux = this.peer;
    try { await this.open(this.adresse); } catch (e) { if (this.peer && this.peer !== v) this.peer.destroy(); } v.disconnect();
  }
  /* coupures : la partie est gardée trois minutes */
  pulse() { const now = performance.now(), dormi = now - this.tick > 3500; this.tick = now; if (this.cut) return this.retry(now); if (dormi) this.last = Math.max(this.last, now - 3000); this.tell({ k: 'vie', t: now }); this.garder(); if (now - this.last > 6000) this.drop(); }
  drop() { if (!this.on || this.cut || this.depart) return; this.prop = null; if (this.vieux) { this.vieux.destroy(); if (this.peer === this.vieux) this.peer = null; this.vieux = null; } const c = this.conn; this.conn = null; if (c) try { c.close(); } catch (e) { } this.cut = this.tick = performance.now(); this.next = 0; this.fail = null; this.f = null; this.geste = null; this.voix.cut(); this.dit({ k: '_coupe' }); this.change(); }
  async retry(now) {
    if (now - this.cut > GARDE) return this.fini(); if (now < this.next || this.busy) return; this.next = now + 4500; this.busy = true;
    try { let p = this.peer; if (!p || p.destroyed) p = await this.open(this.host ? this.adresse : undefined); if (this.cut && !this.host) this.link(p.connect(this.adresse, { reliable: true, serialization: 'json', metadata: { v: VERSION, p: PROTO, j: this.jeton } })); } catch (e) { if (this.peer) this.peer.destroy(); } finally { this.busy = false; }
  }
  garder() { if (!this.depart) try { sessionStorage.setItem(this.cle, JSON.stringify({ v: VERSION, code: this.code, host: this.host, j: this.jeton, t: Date.now(), p: this.sauve() })); } catch (e) { } }
  oublier() { try { sessionStorage.removeItem(this.cle); } catch (e) { } }
  restore() { // page rechargée en pleine partie : rend ce qui était gardé, ou rien
    let r; try { r = JSON.parse(sessionStorage.getItem(this.cle) || 'null'); } catch (e) { } this.oublier(); if (!r || r.v !== VERSION || !JETON.test(r.j) || !(Date.now() - r.t < GARDE)) return null;
    this.host = !!r.host; this.code = String(r.code); this.renouer(r.j); return r;
  }
  renouer(j) { this.jeton = j; this.on = true; this.status = 'connecte'; this.cut = this.tick = performance.now(); this.next = this.cut + 600; this.beat = setInterval(() => this.pulse(), 1000); }
  fini(dire) { if (!this.on) return; if (dire) this.tell({ k: 'adieu' }); this.close(true); this.set('parti'); this.dit({ k: '_parti' }); }
  close(muet) { clearInterval(this.beat); this.prop = null; this.trajet = false; const w = this.vieux; this.vieux = null; if (w) setTimeout(() => w.destroy(), 250); this.voix.quit(); this.f = null; this.geste = null; this.autre = Id.inconnu(); clearTimeout(this.timer); this.on = false; this.cut = 0; this.fail = null; this.err = ''; this.oublier(); const c = this.conn, p = this.peer; this.conn = this.peer = null; setTimeout(() => { if (c) try { c.close(); } catch (e) { } if (p) p.destroy(); }, 250); this.code = ''; if (!muet) this.set(''); }
  tell(m) { if (this.on && this.conn && this.conn.open) this.conn.send(m); }
  /* gestes : seule la dernière position compte, un paquet perdu n'est pas renvoyé */
  rapide(c, mien) { const f = this.f = c.peerConnection.createDataChannel('direct', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); f.binaryType = 'arraybuffer'; f.onmessage = e => { if (!mien() || !(e.data instanceof ArrayBuffer) || e.data.byteLength < 8 || e.data.byteLength > 400 || e.data.byteLength % 4) return; const p = new Float32Array(e.data); if (!p.every(Number.isFinite) || p[0] <= this.rseq) return; this.rseq = p[0]; this.geste = p; this.gesteT = this.last = performance.now(); }; }
  montrer(L) { const f = this.f; if (!this.on || !f || f.readyState !== 'open' || f.bufferedAmount > 20000) return; const p = new Float32Array(L.length + 1); p[0] = ++this.seq; p.set(L, 1); try { f.send(p.buffer); } catch (e) { } }
  get frais() { return !!(this.on && !this.cut && this.geste && performance.now() - this.gesteT < 1500); }
}

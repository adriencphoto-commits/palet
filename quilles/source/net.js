/* ============================================================
   À DEUX EN LIGNE : liaison directe entre navigateurs (WebRTC).
   PeerJS ne sert qu'à se trouver avec un code à quatre lettres.
   On n'envoie que les lancers : la physique donne le même résultat
   des deux côtés. Celui qui lance envoie aussi l'arrivée, par sûreté.
   ============================================================ */
const PEER_LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', GARDE = 180000, PREFIXE = 'ludaro-quilles-v1-', ABC = 'BCDFGHJKLMNPQRSTVWXZ';

class Net {
  constructor() { this.on = this.host = false; this.status = ''; this.code = ''; this.err = ''; this.jeton = ''; this.cut = 0; this.last = 0; this.change = () => { }; this.dit = () => { }; this.sauve = () => null; }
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
    this.close(true); this.host = true; this.jeton = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); this.set('ouverture');
    for (let k = 0; k < 4; k++) { const code = Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join(''); try { await this.open(PREFIXE + code); this.code = code; this.set('attente'); return; } catch (e) { if (this.peer) this.peer.destroy(); if (e.type !== 'unavailable-id') return this.error(e); } } this.error(new Error('code'));
  }
  arrive(c) { const m = c.metadata || {}; if (!this.host) return c.close(); if (!(m.j && m.j === this.jeton) && (this.on || this.conn)) { c.on('open', () => { c.send({ k: 'complet' }); setTimeout(() => c.close(), 400); }); return; } this.link(c); }
  async join(code) {
    this.close(true); this.host = false; this.code = code; this.jeton = ''; this.set('recherche');
    try { const p = await this.open(undefined); this.fail = e => { if (!this.on) this.error(e); }; this.link(p.connect(PREFIXE + code, { reliable: true, serialization: 'json', metadata: { v: VERSION } })); this.timer = setTimeout(() => { if (!this.on) this.error(new Error('direct')); }, 15000); } catch (e) { this.error(e); }
  }
  error(e) {
    const m = { complet: 'Cette partie est déjà complète.', direct: 'La liaison directe n’aboutit pas. Essayez sur le même Wi-Fi.', version: 'Vos deux pages n’ont pas la même version du jeu. Rechargez-les toutes les deux, puis recommencez.' }[e && e.message];
    this.close(true); this.err = e && e.type === 'peer-unavailable' ? 'Aucune partie avec ce code. Vérifie les lettres, et que ton ami a bien sa page ouverte.' : m || 'Service de mise en relation injoignable. Réessaie dans un instant.'; this.set('erreur');
  }
  link(c) {
    const av = this.conn; this.conn = c; if (av && av !== c) try { av.close(); } catch (e) { } const mien = () => this.conn === c;
    c.on('open', () => { if (!mien() || !this.host) return; if (+(c.metadata || {}).v !== VERSION) { c.send({ k: 'version' }); setTimeout(() => c.close(), 500); this.conn = null; this.err = 'Ton ami a une autre version du jeu. Rechargez vos deux pages.'; return this.change(); } c.send({ k: 'bonjour', v: VERSION, j: this.jeton }); this.pret(); });
    c.on('data', m => { if (!mien() || !m || typeof m !== 'object') return; this.last = performance.now(); if (m.k === 'bonjour' && !this.host) { if (+m.v !== VERSION) return this.error(new Error('version')); this.jeton = String(m.j || ''); this.pret(); } else if (m.k === 'version' || m.k === 'complet') this.error(new Error(m.k)); else if (m.k === 'adieu') this.fini(); else if (m.k !== 'vie' && this.on) this.dit(m); });
    c.on('close', () => { if (mien()) this.on ? this.drop() : (this.conn = null); }); c.on('error', () => { if (mien() && this.on) this.drop(); });
  }
  pret() { const encore = this.on; clearTimeout(this.timer); this.fail = null; this.cut = 0; this.err = ''; this.on = true; this.last = this.tick = performance.now(); clearInterval(this.beat); this.beat = setInterval(() => this.pulse(), 1000); this.set('connecte'); this.dit({ k: encore ? '_retour' : '_connecte' }); }
  /* coupures : la partie est gardée trois minutes */
  pulse() { const now = performance.now(), dormi = now - this.tick > 3500; this.tick = now; if (this.cut) return this.retry(now); if (dormi) this.last = Math.max(this.last, now - 3000); this.tell({ k: 'vie' }); this.garder(); if (now - this.last > 6000) this.drop(); }
  drop() { if (!this.on || this.cut) return; const c = this.conn; this.conn = null; if (c) try { c.close(); } catch (e) { } this.cut = this.tick = performance.now(); this.next = 0; this.fail = null; this.dit({ k: '_coupe' }); this.change(); }
  async retry(now) {
    if (now - this.cut > GARDE) return this.fini(); if (now < this.next || this.busy) return; this.next = now + 4500; this.busy = true;
    try { let p = this.peer; if (!p || p.destroyed) p = await this.open(this.host ? PREFIXE + this.code : undefined); if (this.cut && !this.host) this.link(p.connect(PREFIXE + this.code, { reliable: true, serialization: 'json', metadata: { v: VERSION, j: this.jeton } })); } catch (e) { if (this.peer) this.peer.destroy(); } finally { this.busy = false; }
  }
  garder() { try { sessionStorage.setItem('quilles-table', JSON.stringify({ v: VERSION, code: this.code, host: this.host, j: this.jeton, t: Date.now(), p: this.sauve() })); } catch (e) { } }
  oublier() { try { sessionStorage.removeItem('quilles-table'); } catch (e) { } }
  restore() { // page rechargée en pleine partie : rend ce qui était gardé, ou rien
    let r; try { r = JSON.parse(sessionStorage.getItem('quilles-table') || 'null'); } catch (e) { } this.oublier(); if (!r || r.v !== VERSION || !/^[A-Z]{4}$/.test(r.code) || !(Date.now() - r.t < GARDE)) return null;
    this.host = !!r.host; this.code = r.code; this.jeton = String(r.j); this.on = true; this.status = 'connecte'; this.cut = this.tick = performance.now(); this.next = this.cut + 600; this.beat = setInterval(() => this.pulse(), 1000); return r;
  }
  fini(dire) { if (!this.on) return; if (dire) this.tell({ k: 'adieu' }); this.close(true); this.set('parti'); this.dit({ k: '_parti' }); }
  close(muet) { clearInterval(this.beat); clearTimeout(this.timer); this.on = false; this.cut = 0; this.fail = null; this.err = ''; this.oublier(); const c = this.conn, p = this.peer; this.conn = this.peer = null; setTimeout(() => { if (c) try { c.close(); } catch (e) { } if (p) p.destroy(); }, 250); this.code = ''; if (!muet) this.set(''); }
  tell(m) { if (this.on && this.conn && this.conn.open) this.conn.send(m); }
}

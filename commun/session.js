/* ============================================================
   LA SESSION : changer de jeu à deux sans retaper de code.
   L'un propose, l'autre accepte, les deux pages s'ouvrent sur le nouveau jeu
   et se retrouvent avec un jeton neuf, tiré au hasard, gardé dans l'onglet.
   Seuls les jeux de cette liste existent : l'autre appareil envoie un nom, jamais une adresse.
   ============================================================ */
const JEUX = {
  palet: { nom: 'Palet breton', a: 'au palet breton', page: 'palet' },
  quilles: { nom: 'Quilles finlandaises', a: 'aux quilles', page: 'palet' }
};
const BILLET = 'ludaro-session';
Object.assign(Net.prototype, {
  /* ---------- se mettre d'accord ---------- */
  autresJeux() { return Object.keys(JEUX).filter(k => k !== this.jeu); },
  dispo() { return this.on && !this.cut && !this.depart; },
  proposer(j) {
    if (!this.dispo() || !Object.hasOwn(JEUX, j) || j === this.jeu) return; const p = this.prop;
    if (p && !p.moi && p.jeu === j) return this.repondre(true);
    this.prop = { jeu: j, moi: true }; this.annoncer('propose', j);
  },
  annuler() { const p = this.prop; if (!p || !p.moi || p.va) return; this.prop = null; this.annoncer('non', p.jeu); },
  repondre(oui) {
    const p = this.prop; if (!p || p.moi || p.oui) return;
    if (!oui) { this.prop = null; return this.annoncer('non', p.jeu); }
    p.oui = true; if (this.host) this.decider(p); else this.annoncer('oui', p.jeu);
  },
  annoncer(e, j, t) { this.tell({ k: 'jeu', e, j, t }); this.change(); },
  noter(s) { this.mot = s; clearTimeout(this.motT); this.motT = setTimeout(() => { this.mot = ''; this.change(); }, 4000); },
  session(m) {
    const p = this.prop, j = typeof m.j === 'string' && Object.hasOwn(JEUX, m.j) && m.j !== this.jeu ? m.j : null; if (!j || this.depart) return; const meme = p && p.jeu === j;
    if (m.e === 'propose') {
      if (p && p.va) return; if (meme && p.moi) { if (this.host) this.decider(p); else { p.oui = true; this.annoncer('oui', j); } return; }
      if (p && p.moi && this.host) return; this.prop = { jeu: j, moi: false };
    } else if (m.e === 'non' && meme && !p.va) { this.prop = null; if (p.moi) this.noter(this.nom + ' préfère continuer.'); }
    else if (m.e === 'oui' && meme && p.moi && this.host) this.decider(p);
    else if (m.e === 'va' && meme && (p.moi || p.oui) && !this.host && JETON.test(m.t)) { this.tell({ k: 'jeu', e: 'ok', j }); setTimeout(() => this.partir(j, m.t), 250); }
    else if (m.e === 'ok' && meme && p.va) this.partir(j, p.va);
    this.change();
  },
  /* l'hôte tire le jeton, et ne part qu'une fois l'autre prévenu */
  decider(p) { if (p.va) return; p.va = tirage(4).map(x => x.toString(36).padStart(7, '0')).join(''); this.annoncer('va', p.jeu, p.va); setTimeout(() => { if (this.prop === p && !this.depart) { this.prop = null; this.noter('Le changement n’a pas abouti. Réessaie.'); this.change(); } }, 5000); },

  /* ---------- le trajet ---------- */
  async partir(j, t) {
    if (this.depart) return; this.depart = true; clearInterval(this.beat); this.oublier(); this.change();
    try { sessionStorage.setItem(BILLET, JSON.stringify({ jeu: j, host: this.host, j: t, t: Date.now(), a: this.autre })); } catch (e) { this.depart = false; return this.fini(true); }
    this.voix.quit(); await Promise.race([Promise.resolve().then(() => this.sortir()).catch(() => { }), new Promise(ok => setTimeout(ok, 2500))]);
    const u = new URL('../' + JEUX[j].page + '/', location.href); u.hash = j; if (u.pathname === location.pathname) { history.replaceState(null, '', u); location.reload(); } else location.replace(u);
  },
  /* à l'ouverture de la page : on arrive avec un ami, ou pas */
  arriver() {
    let b; try { b = JSON.parse(sessionStorage.getItem(BILLET) || 'null'); sessionStorage.removeItem(BILLET); } catch (e) { } if (!b || b.jeu !== this.jeu || !JETON.test(b.j) || !(Date.now() - b.t < GARDE)) return null;
    this.oublier(); this.host = !!b.host; this.autre = Id.propre(b.a || {}); this.renouer(b.j); this.trajet = true; if (!this.host) this.next += 900; return {};
  },
  attente() { return this.trajet ? 'On retrouve ' + (this.autre.nom || 'ton ami') + '…' : 'Liaison coupée, elle revient toute seule.'; },

  /* ---------- ce qui s'affiche ---------- */
  question() { // pour le menu du casque : toujours le même objet tant que la proposition tient
    const p = this.prop; if (!p || p.moi || p.oui) return null;
    return p.q || (p.q = { t: 'Changer de jeu ?', x: `${this.nom} propose de passer ${JEUX[p.jeu].a}.${this.sauve() ? ' La partie en cours s’arrête.' : ''}`, oui: 'D’accord', non: 'Non merci', f: () => this.repondre(true), g: () => this.repondre(false) });
  },
  choix() { // les lignes du menu du casque
    if (!this.dispo()) return []; const p = this.prop; if (p && p.moi && !p.va) return [{ t: 'Annuler la proposition', f: () => { this.annuler(); return true; } }];
    return p ? [] : this.autresJeux().map(j => ({ t: 'Passer ' + JEUX[j].a, f: () => { this.proposer(j); return true; } }));
  },
  info() { const p = this.prop; return this.depart || p && (p.va || p.oui) ? 'On change de jeu…' : p && p.moi ? `Proposé à ${this.nom}, on attend sa réponse.` : this.mot; },
  bandeau(btn, visible) { // sur l'écran : un bouton dans le menu, et la question en haut
    let b = this.el; if (!b) { const s = document.createElement('style'); s.textContent = '#b-jeu{width:100%;margin-top:12px}#session{position:fixed;z-index:60;top:calc(12px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(430px,calc(100vw - 24px));box-sizing:border-box;padding:16px 18px;border-radius:14px;background:#fffdf6;color:#14223f;font:500 18px/1.35 Jost,Gabarito,system-ui,sans-serif;box-shadow:0 8px 30px rgba(10,25,45,.4);text-align:center}#session[hidden]{display:none}#session p{margin:0;overflow-wrap:anywhere}#session div{display:flex;gap:10px;margin-top:12px}#session div:empty{display:none}#session button{all:unset;box-sizing:border-box;cursor:pointer;flex:1;min-height:48px;padding:0 12px;border:1.5px solid rgba(20,34,63,.4);border-radius:12px;font-weight:600;text-align:center}#session button.fort{background:#14223f;color:#fff;border-color:#14223f}#session button:focus-visible{outline:3px solid #d2691e;outline-offset:2px}body.xr #session{display:none}'; document.head.append(s); b = this.el = document.createElement('div'); b.id = 'session'; b.setAttribute('role', 'status'); b.hidden = true; document.body.append(b); }
    const q = this.question(), t = q ? q.x : this.info(), p = this.prop, cle = t + '|' + !!q; b.hidden = !t;
    if (b.cle !== cle) { b.cle = cle; const e = document.createElement('p'), d = document.createElement('div'), mettre = (x, f, fort) => { const k = document.createElement('button'); k.type = 'button'; k.textContent = x; k.onclick = f; if (fort) k.className = 'fort'; d.append(k); }; e.textContent = t; if (q) { mettre(q.non, q.g); mettre(q.oui, q.f, 1); } else if (p && p.moi && !p.va && !p.oui) mettre('Annuler', () => this.annuler()); b.replaceChildren(e, d); }
    const j = this.autresJeux()[0]; btn.hidden = !(visible && this.dispo() && !p); btn.textContent = 'Passer ' + JEUX[j].a + ' ensemble'; btn.onclick = () => this.proposer(j);
  }
});

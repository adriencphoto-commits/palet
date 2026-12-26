/* ============================================================
   L'AMI EN CHAIR ET EN BOIS : le personnage prend la place, la tête
   et les mains de l'ami. Commun au palet et aux quilles.
   Paquet : [1] mode (2 en AR, 1 à l'écran), [2] élan au doigt,
   [3] main qui tient, [4..10] tête, [11..18] et [19..26] mains.
   ============================================================ */
const Gestes = {
  t: 0, B0: new V3(0, -1, 0), v: new V3(), w: new V3(), q: new Q4(), r: new Q4(), out: new V3(),
  envoyer(now) {
    if (!net.on || net.cut || now - this.t < 26) return; this.t = now; const L = new Array(26).fill(0), y = -D.root.rotation.y / 2, tour = new Q4(0, Math.sin(y), 0, Math.cos(y));
    const pose = (p, q, o) => { versJeu(p, this.v); tour.multiplyToRef(q, this.q); [this.v.x, this.v.y, this.v.z, this.q.x, this.q.y, this.q.z, this.q.w].forEach((x, i) => { L[o + i] = x; }); };
    if (xrOn && state !== 'placement' && !needPlace) { const c = xr.baseExperience.camera; L[0] = 2; pose(c.position, c.rotationQuaternion, 3); hands.forEach((h, i) => { if (h.ok) { L[10 + i * 8] = 1; pose(h.p, h.rq, 11 + i * 8); } }); if (aLancer()) { const i = hands[mainForte].ok ? mainForte : mainForte ^ 1; L[2] = 1 + i; this.objet().forEach((x, n) => { L[14 + i * 8 + n] = x; }); } }
    else { L[0] = 1; L[1] = flat.id !== null && aLancer() ? clamp(flat.dy / tirer0(), 0, 1.25) : 0; } net.montrer(L);
  },
  get vif() { return net.frais && net.geste[1] === 2; }, get elan() { return net.frais && net.geste[1] === 1 ? clamp(net.geste[2], 0, 1.25) : 0; },
  /* le personnage suit la tête et les deux mains ; faux si l'ami joue à l'écran */
  suivre(p, dt) {
    if (!this.vif) { if (p.direct) this.lacher(p); return false; } const g = net.geste, k = 1 - Math.exp(-dt * 20), T = GENS[p.qui].taille, hx = clamp(g[4], -1.5, 1.5), hy = clamp(g[5], 0.3, 2.3), hz = clamp(g[6], -1.5, 2.5), f = (o, x, y, z, v) => { const [a, b, c, d] = [g[o], g[o + 1], g[o + 2], g[o + 3]], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); return v.set(x + d * tx + b * tz - c * ty, y + d * ty + c * tx - a * tz, z + d * tz + a * ty - b * tx); };
    if (!p.direct) { p.direct = true; p.x0 = p.x; p.z0 = p.z; p.a0 = p.a; }
    const r = Math.hypot(g[7], g[8], g[9], g[10]); if (r < 0.9 || r > 1.1) return true; f(7, 0, 0, -1, this.v); const lacet = Math.atan2(-this.v.x, -this.v.z), haut = Math.asin(clamp(this.v.y, -1, 1)); f(7, 1, 0, 0, this.w); const roulis = Math.asin(clamp(this.w.y, -1, 1));
    // il reste un pas à ta gauche, là où tu le vois ; le corps ne tourne que quand la tête l'entraîne
    p.x += ((p.loin || -0.95) + clamp(hx, -0.55, 0.55) - p.x) * k; p.z += (hz - 0.12 - p.z) * k; let e = lacet - p.a; e = Math.atan2(Math.sin(e), Math.cos(e)); if (Math.abs(e) > 0.45) p.a += (e - Math.sign(e) * 0.45) * (1 - Math.exp(-dt * 6)); p.n.position.set(p.x, 0, p.z); p.n.rotation.y = p.a; p.n.rotation.x = p.n.rotation.z = 0; p.o.position.set(p.x - 0.06 * T, 0.0035, p.z - 0.03 * T);
    e = Math.atan2(Math.sin(lacet - p.a), Math.cos(lacet - p.a)); const R = p.tete.rotation; R.y += (clamp(e, -1.3, 1.3) - R.y) * k; R.x += (clamp(haut, -0.9, 0.7) - R.x) * k; R.z += (clamp(roulis, -0.5, 0.5) - R.z) * k;
    const c = Math.cos(p.a), s = Math.sin(p.a); p.main = p.main || [new V3(), new V3()];
    for (const i of [0, 1]) { const b = p.bras[i], sg = i ? 1 : -1, o = 11 + i * 8; b.rotationQuaternion = b.rotationQuaternion || Q4.RotationYawPitchRoll(0, 0, sg * 0.15); let l = 1;
      if (g[o]) { const ex = sg * 0.19, ez = 0.07, dx = clamp(g[o + 1], -3, 3) - (hx + ex * c + ez * s), dy = clamp(g[o + 2], -1, 3) - (hy - 0.25), dz = clamp(g[o + 3], -3, 3) - (hz - ex * s + ez * c), n = Math.hypot(dx, dy, dz) || 1; l = clamp(n / 0.62, 0.78, 1); this.w.set((c * dx - s * dz) / n, dy / n, (s * dx + c * dz) / n); Q4.FromUnitVectorsToRef(this.B0, this.w, this.r); } else Q4.RotationYawPitchRollToRef(0, 0, sg * 0.15, this.r);
      Q4.SlerpToRef(b.rotationQuaternion, this.r, 1 - Math.exp(-dt * 26), b.rotationQuaternion); b.scaling.y += (l - b.scaling.y) * k; this.B0.rotateByQuaternionToRef(b.rotationQuaternion, this.w); const q = b.position, L = 0.47 * b.scaling.y, X = (q.x + this.w.x * L) * T, Y = (q.y + this.w.y * L) * T, Z = (q.z + this.w.z * L) * T; p.main[i].set(p.x + X * c + Z * s, Y, p.z - X * s + Z * c); }
    return true;
  },
  lacher(p) { p.direct = false; p.x = p.x0; p.z = p.z0; p.a = p.a0; p.n.position.set(p.x, 0, p.z); p.n.rotation.y = p.a; p.tete.rotation.z = 0; for (const b of p.bras) { b.rotationQuaternion = null; b.scaling.y = 1; } const T = GENS[p.qui].taille; p.o.position.set(p.x - 0.06 * T, 0.0035, p.z - 0.03 * T); },
  /* ce que tient sa main, dans le repère du jeu : [position, orientation] */
  tenu(p) { const g = net.geste, i = g[3] === 1 ? 0 : 1, m = p.main[i], o = 15 + i * 8; return [[m.x, m.y - 0.02, m.z], g[11 + i * 8] ? [g[o], g[o + 1], g[o + 2], g[o + 3]] : null]; },
  /* le couvre-chef, le prénom et la voix ; q vaut null quand ce personnage n'est pas l'ami */
  coiffer(p, q) {
    if (!q && !p.chef) return; if (!p.chef) { const mk = (n, c, r) => { const m = new BABYLON.PBRMaterial(n, scene); m.albedoColor = BABYLON.Color3.FromHexString(c).toLinearSpace(); m.metallic = 0; m.roughness = r; return m; }; p.chef = Id.chapeaux(scene, p.tete, mk); p.chef.n.scaling.setAll(1.16); p.chef.n.position.set(0, 0.128 + 0.012, 0.004 - 0.07 * 1.16); p.plaque = Id.plaque(scene, p.n, FONT, 1.5); p.siens = p.tete.getChildMeshes(true).filter(m => ['couvre-chef', 'coiffe'].includes(m.name)); }
    p.chef.n.setEnabled(!!q); for (const m of p.siens) m.setEnabled(!q); if (q) p.chef.mettre(q); p.plaque.ecrire(q); if (!q) p.plaque.placer(false);
  },
  parler(p, dt) { const v = Id.lueur.suivre(net.voix.niveau(), dt); Id.lueur.teindre(p.chef.tissu, net.autre); p.tete.scaling.y = p.tete.scaling.x * (1 + v * 0.055 * (0.6 + 0.4 * Math.sin(performance.now() / 45))); p.plaque.placer(true, 0, 1.74, 0); if (D.monde.isEnabled() && performance.now() - (p.omT || 0) > 180 && Math.hypot(p.x - (p.omX || 0), p.z - (p.omZ || 0)) > 0.05) { p.omT = performance.now(); p.omX = p.x; p.omZ = p.z; D.refaireOmbres(); } },
};

/* ============================================================
   SONS : tout est synthétisé, placé là où ça se passe.
   ============================================================ */
class Son {
  constructor() { this.on = true; this.fond = 0; }
  init() {
    if (this.ctx) { this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(); this.charger(); document.addEventListener('visibilitychange', () => { this.dort = document.hidden; document.hidden ? c.suspend() : c.resume(); });
    this.out = c.createDynamicsCompressor(); this.out.connect(c.destination); const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // le lac et le vent dans les bouleaux
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = this.mer = c.createGain(), m = c.createGain(), l = c.createOscillator(), k = c.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 380; m.gain.value = 0.6; l.frequency.value = 0.11; k.gain.value = 0.35; l.connect(k).connect(m.gain); g.gain.value = 0; s.connect(f).connect(m).connect(g).connect(this.out); s.start(); l.start();
  }
  /* sons enregistrés du dossier sons/ (créés avec ElevenLabs) ; si un fichier manque, le son synthétisé joue à sa place */
  charger() { this.e = {}; for (const n of ['lac', 'quille', 'hourra', 'quilles-gagne', 'quilles-gagne2', 'quilles-gagne3', 'quilles-perdu', 'quilles-perdu2', 'dehors-bravo', 'dehors-oh']) fetch('sons/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => b && this.ctx.decodeAudioData(b)).then(b => { if (b) { this.e[n] = b; if (this.charge) this.charge(n); } }).catch(() => { }); }
  jouer(n, o, g = 1, r = 1) { const b = this.e[n], c = this.ctx; if (!b) return false; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = r; a.gain.value = g; s.connect(a).connect(o); s.start(); return true; }
  boucle(n) { const c = this.ctx, s = c.createBufferSource(), a = c.createGain(); s.buffer = this.e[n]; s.loop = true; a.gain.value = 0; s.connect(a).connect(this.out); s.start(); return a.gain; }
  charge(n) { if (n === 'lac') { this.tapis = this.boucle(n); this.ambiance(this.fond); } }
  get ok() { return this.ctx && this.on; }
  ambiance(v) { this.fond = v; if (!this.mer) return; const t = this.ctx.currentTime, k = this.on ? v : 0; this.mer.gain.setTargetAtTime(this.tapis ? 0 : k, t, 0.7); if (this.tapis) this.tapis.setTargetAtTime(k * 1.6, t, 0.7); }
  lieu(v) { const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.refDistance = 1.6; p.rolloffFactor = 0.6; if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); p.connect(this.out); setTimeout(() => p.disconnect(), 4000); return p; }
  listener(p, f, u) { if (!this.ctx) return; if (this.dort) { this.dort = false; this.ctx.resume(); } const l = this.ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
  tone(dst, f, dur, g, type = 'sine', f1, delay = 0) { const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.002); a.gain.exponentialRampToValueAtTime(1e-4, t + dur); o.connect(a).connect(dst); o.start(t); o.stop(t + dur + 0.02); }
  burst(dst, f, q, dur, g, delay = 0) { const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.0015); a.gain.exponentialRampToValueAtTime(1e-4, t + dur); s.connect(b).connect(a).connect(dst); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02); }
  // le bouleau sec : deux partiels de lame, un claquement, un souffle de bois
  bois(v, f) { if (!this.ok) return; const p = this.lieu(v), g = Math.min(1, 0.12 + f / 4), r = 0.88 + Math.random() * 0.26; if (this.jouer('quille', p, 0.9 * g, r)) return; this.tone(p, 760 * r, 0.085, 0.75 * g, 'sine', 720 * r); this.tone(p, 1980 * r, 0.045, 0.40 * g, 'sine', 1900 * r); this.tone(p, 3350 * r, 0.022, 0.20 * g); this.burst(p, 2600 * r, 0.9, 0.016, 1.0 * g); this.burst(p, 900 * r, 1.2, 0.04, 0.5 * g); }
  sol(v, f) { if (!this.ok) return; const p = this.lieu(v), g = Math.min(1, 0.08 + f / 5), r = 0.92 + Math.random() * 0.16; this.tone(p, 235 * r, 0.10, 0.7 * g, 'triangle', 130 * r); this.burst(p, 620 * r, 0.8, 0.05, 0.9 * g); this.tone(p, 700 * r, 0.04, 0.25 * g); }
  souffle(v) { if (this.ok) this.burst(this.lieu(v), 900, 0.8, 0.22, 0.16); }
  coucou(v) { if (!this.ok) return; const p = this.lieu(v); for (let i = 0; i < 3; i++) { this.tone(p, 698, 0.16, 0.055, 'sine', 690, i * 1.05); this.tone(p, 554, 0.26, 0.05, 'sine', 546, i * 1.05 + 0.27); } }
  bravo(v, n = 26) { if (!this.ok) return; const p = this.lieu(v); if (this.jouer('hourra', p, n > 30 ? 1.6 : 1, 0.97 + Math.random() * 0.06)) return; for (let i = 0; i < n; i++) this.burst(p, 1100 + Math.random() * 900, 1.3, 0.03, 0.20 * (1 - i / n * 0.7), i * 0.045 + Math.random() * 0.05); }
  tick(hi) { if (this.ok) this.tone(this.out, hi ? 1180 : 820, 0.05, 0.06, 'triangle'); }
  point(n) { if (this.ok) for (let i = 0; i < Math.min(n, 6); i++) this.tone(this.out, [523, 587, 659, 784, 880, 1047][i], 0.22, 0.12, 'triangle', 0, i * 0.12); }
  final(g) { if (this.ok && !this.jouer(Verdict.musique(this, g ? 'quilles-gagne' : 'quilles-perdu'), this.out, 0.8)) (g ? [392, 494, 587, 784, 587, 784] : [392, 349, 311, 262]).forEach((f, i) => this.tone(this.out, f, 0.4, 0.13, 'triangle', 0, i * 0.13)); }
}

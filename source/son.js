/* ============================================================
   SONS : tout est synthétisé, placé là où ça se passe.
   ============================================================ */
class Son {
  constructor() { this.on = true; this.fond = 0; }
  init() {
    if (this.ctx) { this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(); this.charger(); document.addEventListener('visibilitychange', () => { this.dort = document.hidden; document.hidden ? c.suspend() : c.resume(); });
    this.out = c.createDynamicsCompressor(); this.out.connect(c.destination); const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // la mer : un bruit filtré qui va et vient
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = this.mer = c.createGain(), m = c.createGain(), l = c.createOscillator(), k = c.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 520; m.gain.value = 0.6; l.frequency.value = 0.11; k.gain.value = 0.35; l.connect(k).connect(m.gain); g.gain.value = 0; s.connect(f).connect(m).connect(g).connect(this.out); s.start(); l.start();
  }
  /* sons enregistrés du dossier sons/ (créés avec ElevenLabs) ; si un fichier manque, le son synthétisé joue à sa place */
  charger() { this.e = {}; for (const n of ['mer', 'bois', 'fonte', 'palet-gagne', 'palet-gagne2', 'palet-gagne3', 'palet-perdu', 'palet-perdu2', 'dehors-bravo', 'dehors-oh', 'v0-bien0', 'v0-bien1', 'v0-rate0', 'v0-rate1', 'v0-battu0', 'v0-gagne0', 'v1-bien0', 'v1-bien1', 'v1-rate0', 'v1-rate1', 'v1-battu0', 'v1-gagne0', 'v2-bien0', 'v2-bien1', 'v2-rate0', 'v2-rate1', 'v2-battu0', 'v2-gagne0', 'v3-bien0', 'v3-bien1', 'v3-rate0', 'v3-rate1', 'v3-battu0', 'v3-gagne0']) fetch('sons/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => b && this.ctx.decodeAudioData(b)).then(b => { if (b) { this.e[n] = b; if (this.charge) this.charge(n); } }).catch(() => { }); }
  jouer(n, o, g = 1, r = 1) { const b = this.e[n], c = this.ctx; if (!b) return false; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = r; a.gain.value = g; s.connect(a).connect(o); s.start(); return true; }
  boucle(n) { const c = this.ctx, s = c.createBufferSource(), a = c.createGain(); s.buffer = this.e[n]; s.loop = true; a.gain.value = 0; s.connect(a).connect(this.out); s.start(); return a.gain; }
  charge(n) { if (n === 'mer') { this.tapis = this.boucle(n); this.ambiance(this.fond); } }
  get ok() { return this.ctx && this.on; }
  ambiance(v) { this.fond = v; if (!this.mer) return; const t = this.ctx.currentTime, k = this.on ? v : 0; this.mer.gain.setTargetAtTime(this.tapis ? 0 : k, t, 0.7); if (this.tapis) this.tapis.setTargetAtTime(k * 1.6, t, 0.7); }
  lieu(v) { const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.refDistance = 1.6; p.rolloffFactor = 0.6; if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); p.connect(this.out); setTimeout(() => p.disconnect(), 4000); return p; }
  listener(p, f, u) { if (!this.ctx) return; if (this.dort) { this.dort = false; this.ctx.resume(); } const l = this.ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
  tone(dst, f, dur, g, type = 'sine', f1, delay = 0) { const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.002); a.gain.exponentialRampToValueAtTime(1e-4, t + dur); o.connect(a).connect(dst); o.start(t); o.stop(t + dur + 0.02); }
  burst(dst, f, q, dur, g, delay = 0) { const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.0015); a.gain.exponentialRampToValueAtTime(1e-4, t + dur); s.connect(b).connect(a).connect(dst); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02); }
  // la fonte qui s'écrase dans le peuplier : un coup sourd, un « clac », un peu de métal
  bois(v, f) { if (!this.ok) return; const p = this.lieu(v), g = Math.min(1, f / 5), r = 0.94 + Math.random() * 0.12; if (this.jouer('bois', p, 1.1 * g, r)) return; this.tone(p, 175 * r, 0.13, 1.1 * g, 'triangle', 82 * r); this.tone(p, 410 * r, 0.05, 0.5 * g, 'triangle', 260); this.burst(p, 1700 * r, 0.7, 0.035, 1.5 * g); this.burst(p, 420, 0.8, 0.07, 0.9 * g); this.tinte(p, 0.10 * g, r, 0.16); }
  tinte(p, g, r, d) { for (const [f, a, k] of [[3140, 1, 1], [4870, 0.6, 0.7], [7420, 0.35, 0.45], [2210, 0.5, 0.8]]) this.tone(p, f * r, d * k, g * a); }
  fonte(v, f) { if (!this.ok) return; const p = this.lieu(v), g = Math.min(1, 0.15 + f / 3), r = 0.95 + Math.random() * 0.1; if (this.jouer('fonte', p, 0.9 * g, r)) return; this.burst(p, 4200, 1.2, 0.018, 1.1 * g); this.tinte(p, 0.34 * g, r, 0.42); }
  sol(v, f) { if (!this.ok) return; const p = this.lieu(v), g = Math.min(1, 0.1 + f / 4), r = 0.94 + Math.random() * 0.12; this.burst(p, 2900, 1.1, 0.022, 1.0 * g); this.tinte(p, 0.26 * g, r * 1.12, 0.55); this.tone(p, 330, 0.04, 0.3 * g, 'triangle', 200); }
  voix(n, v) { if (this.ok && !(this.parle > this.ctx.currentTime) && this.e[n] && this.jouer(n, this.lieu(v), 1.5)) this.parle = this.ctx.currentTime + this.e[n].duration; }
  souffle(v) { if (this.ok) this.burst(this.lieu(v), 900, 0.8, 0.22, 0.16); }
  mouette(v) { if (!this.ok) return; const p = this.lieu(v); for (let i = 0; i < 4; i++) this.tone(p, 1250 - i * 40, 0.20, 0.05 - i * 0.009, 'triangle', 860, i * 0.27); }
  tick(hi) { if (this.ok) this.tone(this.out, hi ? 1180 : 820, 0.05, 0.06, 'triangle'); }
  point(n) { if (this.ok) for (let i = 0; i < Math.min(n, 6); i++) this.tone(this.out, [523, 587, 659, 784, 880, 1047][i], 0.22, 0.12, 'triangle', 0, i * 0.12); }
  final(g) { if (this.ok && !this.jouer(Verdict.musique(this, g ? 'palet-gagne' : 'palet-perdu'), this.out, 0.8)) (g ? [392, 494, 587, 784, 587, 784] : [392, 349, 311, 262]).forEach((f, i) => this.tone(this.out, f, 0.4, 0.13, 'triangle', 0, i * 0.13)); }
}

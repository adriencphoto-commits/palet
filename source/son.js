/* ============================================================
   SONS : tout est synthétisé, placé là où ça se passe.
   ============================================================ */
class Son {
  constructor() { this.on = true; this.fond = 0; }
  init() {
    if (this.ctx) { this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A();
    this.out = c.createDynamicsCompressor(); this.out.connect(c.destination); const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // la mer : un bruit filtré qui va et vient
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = this.mer = c.createGain(), m = c.createGain(), l = c.createOscillator(), k = c.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 520; m.gain.value = 0.6; l.frequency.value = 0.11; k.gain.value = 0.35; l.connect(k).connect(m.gain); g.gain.value = 0; s.connect(f).connect(m).connect(g).connect(this.out); s.start(); l.start();
  }
  get ok() { return this.ctx && this.on; }
  ambiance(v) { this.fond = v; if (this.mer) this.mer.gain.setTargetAtTime(this.on ? v : 0, this.ctx.currentTime, 0.7); }
  lieu(v) { const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.refDistance = 1.6; p.rolloffFactor = 0.6; if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); p.connect(this.out); setTimeout(() => p.disconnect(), 4000); return p; }
  listener(p, f, u) { if (!this.ctx) return; const l = this.ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
  tone(dst, f, dur, g, type = 'sine', f1, delay = 0) { const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.002); a.gain.exponentialRampToValueAtTime(1e-4, t + dur); o.connect(a).connect(dst); o.start(t); o.stop(t + dur + 0.02); }
  burst(dst, f, q, dur, g, delay = 0) { const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.0015); a.gain.exponentialRampToValueAtTime(1e-4, t + dur); s.connect(b).connect(a).connect(dst); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02); }
  // la fonte qui s'écrase dans le peuplier : un coup sourd, un « clac », un peu de métal
  bois(v, f) { if (!this.ok) return; const p = this.lieu(v), g = Math.min(1, f / 5), r = 0.94 + Math.random() * 0.12; this.tone(p, 175 * r, 0.13, 1.1 * g, 'triangle', 82 * r); this.tone(p, 410 * r, 0.05, 0.5 * g, 'triangle', 260); this.burst(p, 1700 * r, 0.7, 0.035, 1.5 * g); this.burst(p, 420, 0.8, 0.07, 0.9 * g); this.tinte(p, 0.10 * g, r, 0.16); }
  tinte(p, g, r, d) { for (const [f, a, k] of [[3140, 1, 1], [4870, 0.6, 0.7], [7420, 0.35, 0.45], [2210, 0.5, 0.8]]) this.tone(p, f * r, d * k, g * a); }
  fonte(v, f) { if (!this.ok) return; const p = this.lieu(v), g = Math.min(1, 0.15 + f / 3), r = 0.95 + Math.random() * 0.1; this.burst(p, 4200, 1.2, 0.018, 1.1 * g); this.tinte(p, 0.34 * g, r, 0.42); }
  sol(v, f) { if (!this.ok) return; const p = this.lieu(v), g = Math.min(1, 0.1 + f / 4), r = 0.94 + Math.random() * 0.12; this.burst(p, 2900, 1.1, 0.022, 1.0 * g); this.tinte(p, 0.26 * g, r * 1.12, 0.55); this.tone(p, 330, 0.04, 0.3 * g, 'triangle', 200); }
  souffle(v) { if (this.ok) this.burst(this.lieu(v), 900, 0.8, 0.22, 0.16); }
  porte(v) { if (!this.ok) return; const p = this.lieu(v); this.burst(p, 240, 1, 0.25, 0.9); this.tone(p, 120, 0.2, 0.5, 'triangle', 70); for (let i = 0; i < 9; i++) this.tone(p, 330 + Math.sin(i * 1.3) * 70, 0.12, 0.035, 'sawtooth', 390 + i * 12, 0.25 + i * 0.12); this.burst(p, 180, 1, 0.3, 0.7, 1.45); }
  mouette(v) { if (!this.ok) return; const p = this.lieu(v); for (let i = 0; i < 4; i++) this.tone(p, 1250 - i * 40, 0.20, 0.05 - i * 0.009, 'triangle', 860, i * 0.27); }
  bravo(v, n = 26) { if (!this.ok) return; const p = this.lieu(v); for (let i = 0; i < n; i++) this.burst(p, 1100 + Math.random() * 900, 1.3, 0.03, 0.20 * (1 - i / n * 0.7), i * 0.045 + Math.random() * 0.05); }
  tick(hi) { if (this.ok) this.tone(this.out, hi ? 1180 : 820, 0.05, 0.06, 'triangle'); }
  point(n) { if (this.ok) for (let i = 0; i < Math.min(n, 6); i++) this.tone(this.out, [523, 587, 659, 784, 880, 1047][i], 0.22, 0.12, 'triangle', 0, i * 0.12); }
  final(g) { if (this.ok) (g ? [392, 494, 587, 784, 587, 784] : [392, 349, 311, 262]).forEach((f, i) => this.tone(this.out, f, 0.4, 0.13, 'triangle', 0, i * 0.13)); }
}

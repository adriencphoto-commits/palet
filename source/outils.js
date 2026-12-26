/* ============================================================
   OUTILS : géométrie par matière, hasard reproductible, ombre
   ambiante précalculée (un caractère par sommet, voir cuire.py).
   ============================================================ */
const AO = /*@AO@*/{}/*@@*/, B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', CODE = []; for (let i = 0; i < 64; i++) CODE[B64.charCodeAt(i)] = i;
const graine = n => { let s = n * 7919 % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const lin3 = h => Array.isArray(h) ? h : lin3.m[h] || (lin3.m[h] = lin(h)); lin3.m = {};
const mele = (a, b, t) => { a = lin3(a); b = lin3(b); return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t); }, teinte = (a, k) => lin3(a).map(v => v * k);
// bruit en volume, même valeur à chaque ouverture
const hach = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function bruit3(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), m = (p, q, t) => p + (q - p) * t, H = (i, j, k) => hach(X + i, Y + j, Z + k); return m(m(m(H(0, 0, 0), H(1, 0, 0), a), m(H(0, 1, 0), H(1, 1, 0), a), b), m(m(H(0, 0, 1), H(1, 0, 1), a), m(H(0, 1, 1), H(1, 1, 1), a), b), c); }
const fbm3 = (x, y, z) => bruit3(x, y, z) * 0.55 + bruit3(x * 2.1, y * 2.1, z * 2.1) * 0.29 + bruit3(x * 4.3, y * 4.3, z * 4.3) * 0.16;

class Tas {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  get l() { return this.p.length / 3; }
  som(p, n, u, c) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u[0], u[1]); this.c.push(c[0], c[1], c[2], 1); }
  tri(a, b, c) { this.i.push(a, b, c); }
  // quadrilatère ; vers : de quel côté il regarde ; k : teintes des quatre coins
  quad(a, b, c, d, uv, col = '#ffffff', vers, k) {
    const o = this.l, C = lin3(col), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1, s = vers && n[0] * vers[0] + n[1] * vers[1] + n[2] * vers[2] < 0 ? -1 : 1; n = n.map(q => q / l * s);
    [a, b, c, d].forEach((q, j) => this.som(q, n, uv ? uv[j] : [0, 0], k ? C.map(w => w * k[j]) : C)); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // grande surface découpée : f(s, t) rend la teinte, pour casser la répétition des motifs
  nappe(a, b, d, nu, nv, uv, col, vers) { const o = this.l, u = [0, 1, 2].map(i => b[i] - a[i]), v = [0, 1, 2].map(i => d[i] - a[i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n), s = n[0] * vers[0] + n[1] * vers[1] + n[2] * vers[2] < 0 ? -1 : 1; n = n.map(q => q / l * s); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const S = i / nu, T = j / nv, p = [0, 1, 2].map(k => a[k] + u[k] * S + v[k] * T); this.som(p, n, uv(p), col(p)); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = o + j * (nu + 1) + i, r = q + nu + 1; this.i.push(q, q + 1, r, q + 1, r + 1, r); } }
  // bloc aux arêtes adoucies : posé en y, centré en x et z. b : chanfrein, e : taille du motif, g : gauchi
  boite(w, h, d, x, y, z, a = 0, col = '#ffffff', e = 1, o = {}) {
    const c = Math.cos(a), s = Math.sin(a), b = Math.min(o.b === undefined ? 0.007 : o.b, w * 0.3, h * 0.3, d * 0.3), R = o.g ? graine(Math.round((x * 31 + y * 57 + z * 83) * 100) % 9973 + 11) : null, k = o.penche || 0, ck = Math.cos(k), sk = Math.sin(k), C = lin3(col), J = Array.from({ length: 8 }, () => R ? [(R() - 0.5) * o.g, (R() - 0.5) * o.g, (R() - 0.5) * o.g] : [0, 0, 0]);
    const D = [w / 2, h / 2, d / 2], T = q => { const Y = q[1] * ck - q[2] * sk + h / 2, Z = q[1] * sk + q[2] * ck; return [x + c * q[0] + s * Z, y + Y, z - s * q[0] + c * Z]; }, N = q => { const Y = q[1] * ck - q[2] * sk, Z = q[1] * sk + q[2] * ck; return [c * q[0] + s * Z, Y, -s * q[0] + c * Z]; }, id = {}, h1 = hach(Math.round(x * 97), Math.round(y * 89), Math.round(z * 83)), h2 = o.cale ? 0 : hach(Math.round(z * 97), Math.round(x * 89), 5);
    for (let f = 0; f < 3; f++) for (const S of [-1, 1]) { const g = (f + 1) % 3, m = (f + 2) % 3, nn = [0, 0, 0]; nn[f] = S; const o0 = this.l; for (const [A, B] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0], sg = [0, 0, 0]; sg[f] = S; sg[g] = A; sg[m] = B; const j = J[(sg[0] > 0) + 2 * (sg[1] > 0) + 4 * (sg[2] > 0)]; q[f] = S * D[f] + j[f]; q[g] = A * (D[g] - b) + j[g]; q[m] = B * (D[m] - b) + j[m]; const uu = f === 0 ? [q[2], q[1]] : f === 1 ? [q[0], q[2]] : [q[0], q[1]], t = [h1 + uu[0] / e, (o.cale ? 0.5 : h2) + uu[1] / e]; id[sg.join() + f] = this.l; this.som(T(q), N(nn), o.v ? [t[1], t[0]] : t, C); } this.i.push(o0, o0 + 1, o0 + 2, o0, o0 + 2, o0 + 3); }
    if (b) { const G = (a1, a2, a3, f) => id[[a1, a2, a3].join() + f]; for (const p of [-1, 1]) for (const q of [-1, 1]) { const E = [[G(-1, p, q, 1), G(1, p, q, 1), G(1, p, q, 2), G(-1, p, q, 2)], [G(p, -1, q, 0), G(p, 1, q, 0), G(p, 1, q, 2), G(p, -1, q, 2)], [G(p, q, -1, 0), G(p, q, 1, 0), G(p, q, 1, 1), G(p, q, -1, 1)]]; for (const [A, B, Cc, Dd] of E) this.i.push(A, B, Cc, A, Cc, Dd); for (const r of [-1, 1]) this.i.push(G(p, q, r, 0), G(p, q, r, 1), G(p, q, r, 2)); } }
  }
  // révolution : profil [rayon, hauteur, couleur?]
  tour(P, x, y, z, col = '#ffffff', N = 16, o = {}) {
    const c = Math.cos(o.rz || 0), s = Math.sin(o.rz || 0), sx = o.sx || 1, sz = o.sz || 1; let C = lin3(col);
    for (let k = 0; k + 1 < P.length; k++) { const a = P[k], b = P[k + 1]; if (a[2]) C = lin3(a[2]); const ny0 = -(b[0] - a[0]), nr0 = b[1] - a[1], l = Math.hypot(ny0, nr0) || 1, o0 = this.l; if (l < 1e-6) continue;
      const lis = (i, j) => { if (o.vif || j < 0 || j + 1 >= P.length) return null; const A = P[j], B = P[j + 1], r = B[1] - A[1], y1 = -(B[0] - A[0]), m = Math.hypot(r, y1) || 1; return [r / m, y1 / m]; }, N0 = [nr0 / l, ny0 / l], mix = m => m && m[0] * N0[0] + m[1] * N0[1] > 0.6 ? [(m[0] + N0[0]) / 2, (m[1] + N0[1]) / 2] : N0, na = mix(lis(k, k - 1)), nb = mix(lis(k, k + 1));
      for (let j = 0; j <= N; j++) { const t = j / N * 6.28318, ct = Math.cos(t), st = Math.sin(t); for (const [q, n] of [[a, na], [b, nb]]) { const X = ct * q[0] * sx, Y = q[1], Z = st * q[0] * sz; let nx = ct * n[0] / sx, ny = n[1], nz = st * n[0] / sz; const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m; this.som([x + X * c - Y * s, y + X * s + Y * c, z + Z], [nx * c - ny * s, nx * s + ny * c, nz], [j / N * (o.ur || 1), q[1] * (o.uy || 1)], C); } }
      for (let j = 0; j < N; j++) { const q = o0 + j * 2; this.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  }
  boule(x, y, z, r, col, o = {}) { const n = o.n || 6, P = []; for (let k = 0; k <= n; k++) { const a = -Math.PI / 2 + k / n * Math.PI; P.push([Math.max(0, Math.cos(a)) * r, Math.sin(a) * r * (o.ay || 1)]); } this.tour(P, x, y, z, col, o.N || n + 3, o); }
  // corde ou branche ; r : rayon ou [début, fin]
  corde(P, r, col, N = 6) { // anneaux partagés d'un segment à l'autre : pas de fente dans les courbes
    const L = P.length, C = lin3(col), R = k => Array.isArray(r) ? r[0] + (r[1] - r[0]) * k / (L - 1) : r, nm = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, ouvre = Math.hypot(...P[0].map((v, i) => v - P[L - 1][i])) > 1e-6; let S = null, d = 0; const o = this.l;
    for (let k = 0; k < L; k++) { const a = P[k ? k - 1 : ouvre ? 0 : L - 2], b = P[k + 1 < L ? k + 1 : ouvre ? k : 1], T = nm(b.map((v, i) => v - a[i])); if (k) d += Math.hypot(...P[k].map((v, i) => v - P[k - 1][i])); if (!S) { const U = Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; S = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]]; } const t = S[0] * T[0] + S[1] * T[1] + S[2] * T[2]; S = nm(S.map((v, i) => v - T[i] * t)); const U = [S[1] * T[2] - S[2] * T[1], S[2] * T[0] - S[0] * T[2], S[0] * T[1] - S[1] * T[0]]; for (let j = 0; j <= N; j++) { const g = j / N * 6.28318, c = Math.cos(g), z = Math.sin(g), n = [0, 1, 2].map(i => S[i] * c + U[i] * z); this.som(P[k].map((v, i) => v + n[i] * R(k)), n, [j / N, d], C); } }
    for (let k = 0; k + 1 < L; k++) for (let j = 0; j < N; j++) { const a = o + k * (N + 1) + j, b = a + N + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  // grille quelconque : f(i, j) rend un point, normales calculées ; dehors : point intérieur ou null
  grille(M, N, f, uv, col, o = {}) {
    const P = [], o0 = this.l, at = (i, j) => P[i * (N + 1) + j]; for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) P.push(f(i / M, j / N));
    const cr = (i, j) => { const w = o.ferme, a = at(i, w ? (j + 1) % N : Math.min(N, j + 1)), b = at(i, w ? (j - 1 + N) % N : Math.max(0, j - 1)), c = at(Math.min(M, i + 1), j), d = at(Math.max(0, i - 1), j), u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); return l > 1e-12 ? n.map(q => q / l) : null; };
    let s = o.sens || 0; if (!s) { let t = 0; const m = Math.round(M / 2); const g = [0, 1, 2].map(k => { let q = 0; for (let j = 0; j < N; j++) q += at(m, j)[k]; return q / N; }); for (let j = 0; j < N; j++) { const n = cr(m, j), p = at(m, j); if (n) t += n[0] * (p[0] - g[0]) + n[1] * (p[1] - g[1]) + n[2] * (p[2] - g[2]); } s = t < 0 ? -1 : 1; }
    for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) { const p = at(i, j), n = cr(i, j) || cr(clamp(i, 1, M - 1), j) || [0, 1, 0]; const N1 = n.map(q => q * s); this.som(p, N1, uv ? uv(i / M, j / N, p) : [j / N, i / M], typeof col === 'function' ? col(p, N1, i / M, j / N) : lin3(col || '#ffffff')); }
    for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = o0 + i * (N + 1) + j, b = a + N + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  // rocher : sphère bosselée ; col(p, n) rend la teinte
  roc(x, y, z, R, sd, col, o = {}) { const M = o.M || 9, N = o.N || 14, f = o.f || 1.1, A = o.a || 0.55; this.grille(M, N, (s, t) => { const e = -Math.PI / 2 + s * Math.PI, a = t * 6.283185, d = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], k = 1 - A / 2 + A * fbm3(d[0] * f + sd * 7.3, d[1] * f + 3, d[2] * f + sd * 3.1), fe = o.fente ? o.fente * (1 - lisse(0, 0.09, Math.abs(bruit3(d[0] * 2.3 + sd, d[1] * 3.4, d[2] * 2.3) - 0.5))) : 0, q = o.plat ? Math.min(1, o.plat / Math.max(1e-3, d[1] * k)) : 1; const K = k - fe; return [x + d[0] * K * R[0], y + d[1] * K * R[1] * (d[1] > 0 ? q : 1), z + d[2] * K * R[2]]; }, (s, t, p) => [(p[0] + p[2]) * 0.9, p[1] * 0.9 + (p[0] - p[2]) * 0.3], col, { ferme: true }); }
  fini(scene, nom, mat, parent) {
    const a = AO[nom]; if (a && a.length === this.l) for (let i = 0; i < a.length; i++) { const v = CODE[a.charCodeAt(i)] / 63, k = 0.10 + 0.90 * v; this.c[i * 4] *= Math.min(1, k * 1.02); this.c[i * 4 + 1] *= k; this.c[i * 4 + 2] *= Math.min(1, k * 1.0 + 0.02); }
    if (window.__cuire) window.__cuire.push({ nom, p: this.p, n: this.n, i: this.i }); const m = maille(scene, nom, this.p, this.i, this.n, this.u, this.c); m.material = mat; m.parent = parent || null; return m;
  }
}

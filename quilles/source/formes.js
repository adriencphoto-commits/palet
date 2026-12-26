/* ============================================================
   FORMES ET TEXTURES : l'atelier commun avec Échecs AR.
   ============================================================ */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function makeCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function texFrom(scene, name, w, h, draw) {
  const t = new BABYLON.DynamicTexture(name, { width: w, height: h }, scene, true);
  draw(t.getContext(), w, h); t.update(); t.anisotropicFilteringLevel = 8; return t;
}
/* Bruit lissé et raccordable, pour le bois. */
function noiseGrid(n) { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = Math.random(); return (x, y, px, py) => { const X = Math.floor(x), Y = Math.floor(y); let a = x - X, b = y - Y; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (i, j) => g[(j % py + py) % py * n + (i % px + px) % px]; return (q(X, Y) * (1 - a) + q(X + 1, Y) * a) * (1 - b) + (q(X, Y + 1) * (1 - a) + q(X + 1, Y + 1) * a) * b; }; } // périodes px, py
const lisse = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

function veines(w, h, A, B, o) { // bois : fibres le long de x
  return makeCanvas(w, h, g => {
    const im = g.createImageData(w, h), d = im.data, n = noiseGrid(256), F = o.fil || 200;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h, onde = n(u * 3, v * 5, 3, 5) * o.onde + n(u * 9, v * 11, 9, 11) * 0.28;
      let t = 0.5 + 0.5 * Math.sin((v * o.cernes + onde) * 6.2832); t = 0.34 + 0.30 * t * t * o.force; t += (n(u * 14, v * F, 14, F) - 0.5) * 0.46 + (n(u * 2, v * 3, 2, 3) - 0.5) * 0.3; if (n(u * 30, v * 250, 30, 250) > 0.88) t -= 0.18 * o.pores;
      t = clamp(t, 0, 1); const q = (y * w + x) * 4; for (let k = 0; k < 3; k++) d[q + k] = A[k] + (B[k] - A[k]) * t; d[q + 3] = 255;
    } g.putImageData(im, 0, 0);
  });
}
// oriente chaque triangle d'après les normales données
function maille(scene, nom, pos, ind, nor, uv, col) {
  for (let i = 0; i < ind.length; i += 3) {
    const a = ind[i] * 3, b = ind[i + 1] * 3, c = ind[i + 2] * 3, ux = pos[a] - pos[b], uy = pos[a + 1] - pos[b + 1], uz = pos[a + 2] - pos[b + 2], vx = pos[c] - pos[b], vy = pos[c + 1] - pos[b + 1], vz = pos[c + 2] - pos[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * (nor[a] + nor[b] + nor[c]) + y * (nor[a + 1] + nor[b + 1] + nor[c + 1]) + z * (nor[a + 2] + nor[b + 2] + nor[c + 2]) < 0) { const t = ind[i]; ind[i] = ind[i + 2]; ind[i + 2] = t; }
  }
  const m = new BABYLON.Mesh(nom, scene), v = new BABYLON.VertexData(); v.positions = pos; v.indices = ind; v.normals = nor; v.uvs = uv || new Array(pos.length / 3 * 2).fill(0); if (col) v.colors = col; v.applyToMesh(m); m.isPickable = false; return m;
}
const lin = h => { const c = BABYLON.Color3.FromHexString(h).toLinearSpace(); return [c.r, c.g, c.b]; };
/* Tournage : sections lissées [rayon, hauteur], arête vive entre deux sections.
   Les creux du profil sont assombris, comme la patine d'une vraie pièce. */
const alleger = (L, e) => { if (L.length < 3) return L; const a = L[0], b = L[L.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; let m = 0, k = 0; for (let i = 1; i + 1 < L.length; i++) { const d = Math.abs((L[i][0] - a[0]) * dy - (L[i][1] - a[1]) * dx) / l; if (d > m) { m = d; k = i; } } return m > e ? [...alleger(L.slice(0, k + 1), e).slice(0, -1), ...alleger(L.slice(k), e)] : [a, b]; };
function tourner(scene, nom, sections, o = {}) {
  const N = o.tour || 30, pas = o.pas || 4, pos = [], nor = [], uv = [], col = [], ind = [], pts = [], k = o.k || 0.001; let haut = 0;
  for (const s of sections) { const L = [], P = s.map(q => [q[0] * k, q[1] * k]), c = s.find(q => q[2]), teinte = c && c[2]; if (s.length < 3 || o.droit) L.push(...P); else for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; for (let t = 0; t < pas; t++) { const x = t / pas; L.push([0, 1].map(q => 0.5 * (2 * b[q] + (d[q] - a[q]) * x + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * x * x + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * x * x * x))); } if (i + 2 === P.length) L.push(d); }
    const V = o.plie ? L : alleger(L, 0.000035), av = pts.length && pts[pts.length - 1].L; if (av && !o.troue) { const f = av[av.length - 1], g = V[0]; if (Math.hypot(f[0] - g[0], f[1] - g[1]) > 2e-5) pts.push({ L: [f, g], teinte: pts[pts.length - 1].teinte }); } pts.push({ L: V, teinte }); }
  const plat = pts.flatMap(q => q.L), creux = (r, y) => { let m = 0; for (const q of plat) { const d = Math.abs(q[1] - y); if (d < 0.004) m = Math.max(m, (q[0] - r) * (1 - d / 0.004)); } return 1 - clamp(m * 190, 0, 0.55); };
  for (const { L, teinte } of pts) {
    const o0 = pos.length / 3, T = teinte ? lin(teinte) : [1, 1, 1];
    L.forEach((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)]; let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; haut += Math.hypot(b[0] - a[0], b[1] - a[1]) / 2; const A = o.patine === 0 ? 1 : creux(q[0], q[1]);
      for (let j = 0; j <= N; j++) { const t = j / N * 6.283185, c = Math.cos(t), s = Math.sin(t); let r = Math.max(0, q[0]), y = q[1]; if (o.plie) [r, y] = o.plie(r, y, t); pos.push(c * r, y, s * r); nor.push(c * nx, ny, s * nx); uv.push(haut * 5.5, j / N); col.push(T[0] * A, T[1] * A, T[2] * A, 1); } });
    for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j < N; j++) { const a = o0 + i * (N + 1) + j, b = a + N + 1; ind.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  return maille(scene, nom, pos, ind, nor, uv, col);
}
/* Plaque à coins ronds : profil [retrait, hauteur] par sections, dessus plat. */
function plaque(scene, nom, w, d, rc, sections, o = {}) {
  const pos = [], nor = [], uv = [], ind = [], C = [], n = 8, U = o.uv || ((x, y, z, nx, ny) => Math.abs(ny) > 0.7 ? [x / 0.6, z / 0.6] : [(x + z) / 0.6, y / 0.6]);
  for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2, sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1; C.push([sx * (w / 2 - rc), sz * (d / 2 - rc), Math.cos(a), Math.sin(a)]); }
  const R = C.length, pt = (c, e, y) => [c[0] + c[2] * (rc - e), y, c[1] + c[3] * (rc - e)];
  for (const s of sections) { const o0 = pos.length / 3; s.forEach((q, i) => { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)]; let nx = b[1] - a[1], ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; for (const c of [...C, C[0]]) { const p = pt(c, q[0], q[1]); pos.push(...p); nor.push(c[2] * nx, ny, c[3] * nx); uv.push(...U(p[0], p[1], p[2], nx, ny)); } }); for (let i = 0; i + 1 < s.length; i++) for (let j = 0; j < R; j++) { const a = o0 + i * (R + 1) + j, b = a + R + 1; ind.push(a, b, a + 1, a + 1, b, b + 1); } }
  const cap = (q, ny) => { const o0 = pos.length / 3; pos.push(0, q[1], 0); nor.push(0, ny, 0); uv.push(...U(0, q[1], 0, 0, ny)); for (const c of [...C, C[0]]) { const p = pt(c, q[0], q[1]); pos.push(...p); nor.push(0, ny, 0); uv.push(...U(p[0], p[1], p[2], 0, ny)); } for (let j = 0; j < R; j++) ind.push(o0, o0 + 1 + j, o0 + 2 + j); };
  const L = sections[sections.length - 1]; if (!o.sansDessus) cap(L[L.length - 1], 1); if (o.dessous) cap(sections[0][0], -1); return maille(scene, nom, pos, ind, nor, uv);
}
// tige à section ovale le long d'une courbe : [x, y, z, rayon, aplati]
function tige(scene, nom, P, tour = 12) {
  const L = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; for (let t = 0; t < 6; t++) { const x = t / 6; L.push(b.map((_, q) => 0.5 * (2 * b[q] + (d[q] - a[q]) * x + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * x * x + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * x * x * x))); } } L.push(P[P.length - 1]);
  const pos = [], nor = [], ind = [], B = BABYLON.Vector3; L.forEach((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], T = new B(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), S = B.Cross(T, Math.abs(T.x) > 0.9 ? B.Up() : B.Right()).normalize(), U = B.Cross(S, T); for (let j = 0; j <= tour; j++) { const t = j / tour * 6.283185, c = Math.cos(t), s = Math.sin(t) * (q[4] || 1), n = S.scale(c).add(U.scale(s)); pos.push(q[0] + n.x * q[3], q[1] + n.y * q[3], q[2] + n.z * q[3]); const m = n.normalize(); nor.push(m.x, m.y, m.z); } });
  for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j < tour; j++) { const a = i * (tour + 1) + j, b = a + tour + 1; ind.push(a, b, a + 1, a + 1, b, b + 1); } return maille(scene, nom, pos, ind, nor);
}


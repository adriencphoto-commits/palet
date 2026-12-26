/* ============================================================
   PHYSIQUE DES QUILLES : cylindres de bouleau, taillés en biseau.
   Repère : la ligne de lancer est en z = 0, les quilles vers -z,
   y = 0 au sol. Mètres, kilos, secondes. Aucun lien avec l'affichage.

   Tout est écrit avec + - * / et Math.sqrt, jamais sin, cos ni hypot :
   le même lancer donne exactement le même résultat sur deux appareils.
   C'est ce qui permet le jeu en ligne sans rien envoyer d'autre que le lancer.
   ============================================================ */
const QUILLE = { R: 0.0295, haut: 0.150, court: 0.091, M: 0.26 };   // grand côté, petit côté du biseau à 45°
const BATON = { R: 0.0295, L: 0.225, M: 0.42 };
const GRAV = 9.81, PAS = 1 / 600, C60 = 0.5, S60 = 0.8660254037844386, RAC = 0.7071067811865476;
// formation officielle, vue du lanceur : [numéro, colonne, rang], du plus proche au plus loin
const FORMATION = [[1, -0.5, 0], [2, 0.5, 0], [3, -1, 1], [10, 0, 1], [4, 1, 1], [5, -1.5, 2], [11, -0.5, 2], [12, 0.5, 2], [6, 1.5, 2], [7, -1, 3], [9, 0, 3], [8, 1, 3]];
const lg = (x, y, z) => Math.sqrt(x * x + y * y + z * z), borne = (v, a, b) => v < a ? a : v > b ? b : v;

class Corps {
  constructor(num) { // num : 1 à 12, ou 0 pour le bâton
    const q = num > 0; this.num = num; this.quille = q; this.R = q ? QUILLE.R : BATON.R; this.M = q ? QUILLE.M : BATON.M; const L = q ? (QUILLE.haut + QUILLE.court) / 2 : BATON.L;
    this.bas = q ? 0.061 : L / 2; this.top = q ? L - 0.061 : L / 2; this.portee = q ? 0.0942 : 0.1165;
    this.iM = 1 / this.M; this.iA = 1 / (0.5 * this.M * this.R * this.R); this.iT = 1 / (this.M * (3 * this.R * this.R + L * L) / 12);
    this.x = this.y = this.z = 0; this.q = [0, 0, 0, 1]; this.vx = this.vy = this.vz = this.wx = this.wy = this.wz = 0; this.nx = 0; this.ny = 1; this.nz = 0; this.zx = 0; this.zy = 0; this.zz = 1; this.actif = false; this.dort = true; this.repos = 0; this.pose = false;
  }
  axes() { const [x, y, z, w] = this.q; this.nx = 2 * (x * y - w * z); this.ny = 1 - 2 * (x * x + z * z); this.nz = 2 * (y * z + w * x); this.zx = 2 * (x * z + w * y); this.zy = 2 * (y * z - w * x); this.zz = 1 - 2 * (x * x + y * y); }
  poser(x, y, z, q) { this.x = x; this.y = y; this.z = z; this.q = q ? q.slice() : [0, 0, 0, 1]; this.vx = this.vy = this.vz = this.wx = this.wy = this.wz = 0; this.axes(); this.actif = true; this.dort = true; this.repos = 0; }
  debout(x, z) { this.poser(x, this.bas, z); }
  lancer(p, q, v, w) { this.poser(p[0], p[1], p[2], q); this.vx = v[0]; this.vy = v[1]; this.vz = v[2]; this.wx = w[0]; this.wy = w[1]; this.wz = w[2]; this.dort = false; }
  // hauteur du bout du haut dans une direction donnée (le biseau monte vers l'arrière)
  cime(ex, ey, ez) { return this.quille ? this.top - (ex * this.zx + ey * this.zy + ez * this.zz) * this.R : this.top; }
  tourner(dt) { const [x, y, z, w] = this.q, a = this.wx * dt / 2, b = this.wy * dt / 2, c = this.wz * dt / 2; const X = x + a * w + b * z - c * y, Y = y + b * w + c * x - a * z, Z = z + c * w + a * y - b * x, W = w - a * x - b * y - c * z, l = 1 / Math.sqrt(X * X + Y * Y + Z * Z + W * W); this.q[0] = X * l; this.q[1] = Y * l; this.q[2] = Z * l; this.q[3] = W * l; this.axes(); }
  // tombée : couchée au sol pour de bon, ni appuyée ni debout
  get couchee() { return this.ny < 0.45 && this.y < this.R + 0.011; }
  get droite() { return this.ny > 0.985; }
}

class Monde {
  constructor(dist) { this.dist = dist; this.large = 1.6; this.fond = 2.0; this.L = []; this.K = []; this.nk = 0; this.reste = 0; this.t = 0; this.choc = null; this.q = []; this.b = new Corps(0); this.L.push(this.b); for (let i = 1; i <= 12; i++) { const c = new Corps(i); this.q.push(c); this.L.push(c); } }
  get cz() { return -(this.dist + 0.10); } // milieu de la formation, au départ
  former() { const p = QUILLE.R * 2 + 0.0004; for (const [n, c, r] of FORMATION) this.q[n - 1].debout(c * p, -this.dist - r * p * S60); this.b.actif = false; this.b.dort = true; }

  contact(a, b, px, py, pz, nx, ny, nz, e, mat) { // normale vers a ; b vaut null pour le sol
    const k = this.K[this.nk] || (this.K[this.nk] = {}); this.nk++; k.a = a; k.b = b; k.mat = mat; k.nx = nx; k.ny = ny; k.nz = nz; k.e = e; k.rx = px - a.x; k.ry = py - a.y; k.rz = pz - a.z; k.px = px; k.py = py; k.pz = pz; if (b) { k.sx = px - b.x; k.sy = py - b.y; k.sz = pz - b.z; } k.jn = 0; k.tx = k.ty = k.tz = 0;
    this.vit(k); const vn = this.ux * nx + this.uy * ny + this.uz * nz; k.vn = vn; k.reb = vn < -0.35 ? -vn * (mat ? 0.40 : 0.24) : 0; k.mn = 1 / this.inv(k, nx, ny, nz);
  }
  vit(k) { const a = k.a, b = k.b; let x = a.vx + a.wy * k.rz - a.wz * k.ry, y = a.vy + a.wz * k.rx - a.wx * k.rz, z = a.vz + a.wx * k.ry - a.wy * k.rx; if (b) { x -= b.vx + b.wy * k.sz - b.wz * k.sy; y -= b.vy + b.wz * k.sx - b.wx * k.sz; z -= b.vz + b.wx * k.sy - b.wy * k.sx; } this.ux = x; this.uy = y; this.uz = z; }
  inv1(d, rx, ry, rz, x, y, z) { if (d.dort) return 0; const cx = ry * z - rz * y, cy = rz * x - rx * z, cz = rx * y - ry * x, n = cx * d.nx + cy * d.ny + cz * d.nz; return d.iM + (cx * cx + cy * cy + cz * cz) * d.iT + n * n * (d.iA - d.iT); }
  inv(k, x, y, z) { return this.inv1(k.a, k.rx, k.ry, k.rz, x, y, z) + (k.b ? this.inv1(k.b, k.sx, k.sy, k.sz, x, y, z) : 0) + 1e-9; }
  pousser1(d, rx, ry, rz, x, y, z) { if (d.dort) return; d.vx += x * d.iM; d.vy += y * d.iM; d.vz += z * d.iM; const cx = ry * z - rz * y, cy = rz * x - rx * z, cz = rx * y - ry * x, n = (cx * d.nx + cy * d.ny + cz * d.nz) * (d.iA - d.iT); d.wx += cx * d.iT + d.nx * n; d.wy += cy * d.iT + d.ny * n; d.wz += cz * d.iT + d.nz * n; }
  pousser(k, x, y, z) { this.pousser1(k.a, k.rx, k.ry, k.rz, x, y, z); if (k.b) this.pousser1(k.b, k.sx, k.sy, k.sz, -x, -y, -z); }

  /* ---------- le sol : les deux bords du cylindre ---------- */
  sol(d) {
    if (d.y > d.portee) return; let ex = d.ny * d.nx, ey = d.ny * d.ny - 1, ez = d.ny * d.nz, l = lg(ex, ey, ez); if (l < 0.004) { ex = d.zx; ey = d.zy; ez = d.zz; l = 1; } ex /= l; ey /= l; ez /= l; // la direction qui descend le plus
    const fx = d.ny * ez - d.nz * ey, fy = d.nz * ex - d.nx * ez, fz = d.nx * ey - d.ny * ex;
    for (let i = 0; i < 6; i++) { const c = i === 0 ? 1 : i === 3 ? -1 : i === 1 || i === 5 ? C60 : -C60, s = i === 0 || i === 3 ? 0 : i < 3 ? S60 : -S60, x = ex * c + fx * s, y = ey * c + fy * s, z = ez * c + fz * s; let h = -d.bas; for (let j = 0; j < 2; j++) { const Y = d.y + y * d.R + d.ny * h; if (Y < 0) this.contact(d, null, d.x + x * d.R + d.nx * h, Y, d.z + z * d.R + d.nz * h, 0, 1, 0, -Y, 0); h = d.cime(x, y, z); } }
  }
  /* ---------- deux cylindres ---------- */
  dans(p, d, X, Y, Z, s) { // le point (X, Y, Z) de p est-il dans d ? s : signe de la normale
    const ux = X - d.x, uy = Y - d.y, uz = Z - d.z, ax = ux * d.nx + uy * d.ny + uz * d.nz, ox = ux - ax * d.nx, oy = uy - ax * d.ny, oz = uz - ax * d.nz, ro = lg(ox, oy, oz), pr = d.R - ro; if (pr <= 0 || ax <= -d.bas) return;
    const r = ro || 1, tp = d.quille ? d.top - (ox * d.zx + oy * d.zy + oz * d.zz) : d.top; if (ax >= tp) return; const pb = ax + d.bas, pt = d.quille ? (tp - ax) * RAC : tp - ax, a = s > 0 ? p : d, b = s > 0 ? d : p;
    if (pr <= pb && pr <= pt) { if (ro > 1e-6) this.contact(a, b, X, Y, Z, ox / r * s, oy / r * s, oz / r * s, pr, 1); } else if (pb < pt) this.contact(a, b, X, Y, Z, -d.nx * s, -d.ny * s, -d.nz * s, pb, 1);
    else if (d.quille) this.contact(a, b, X, Y, Z, (d.nx + d.zx) * RAC * s, (d.ny + d.zy) * RAC * s, (d.nz + d.zz) * RAC * s, pt, 1); else this.contact(a, b, X, Y, Z, d.nx * s, d.ny * s, d.nz * s, pt, 1);
  }
  bords(p, d, s) {
    for (let j = 0; j < 2; j++) {
      let h = j ? p.top : -p.bas; let cx = p.x + p.nx * h, cy = p.y + p.ny * h, cz = p.z + p.nz * h; const t = borne((cx - d.x) * d.nx + (cy - d.y) * d.ny + (cz - d.z) * d.nz, -d.bas, d.top); let ex = d.x + d.nx * t - cx, ey = d.y + d.ny * t - cy, ez = d.z + d.nz * t - cz; if (lg(ex, ey, ez) > p.R + d.R + 0.03) continue; const k = ex * p.nx + ey * p.ny + ez * p.nz; ex -= k * p.nx; ey -= k * p.ny; ez -= k * p.nz; let l = lg(ex, ey, ez); if (l < 1e-5) { ex = p.zx; ey = p.zy; ez = p.zz; l = 1; } ex /= l; ey /= l; ez /= l;
      const fx = p.ny * ez - p.nz * ey, fy = p.nz * ex - p.nx * ez, fz = p.nx * ey - p.ny * ex; this.dans(p, d, cx, cy, cz, s);
      for (let i = 0; i < 4; i++) { const c = i === 0 ? 1 : i === 3 ? -1 : C60, n = i === 1 ? S60 : i === 2 ? -S60 : 0, x = ex * c + fx * n, y = ey * c + fy * n, z = ez * c + fz * n; if (j) h = p.cime(x, y, z); this.dans(p, d, p.x + p.nx * h + x * p.R, p.y + p.ny * h + y * p.R, p.z + p.nz * h + z * p.R, s); }
    }
  }
  paire(a, b) {
    const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z, P = a.portee + b.portee, D2 = dx * dx + dy * dy + dz * dz; if (D2 > P * P) return;
    const c = a.nx * b.nx + a.ny * b.ny + a.nz * b.nz, da = dx * a.nx + dy * a.ny + dz * a.nz, db = dx * b.nx + dy * b.ny + dz * b.nz, som = a.R + b.R, det = 1 - c * c;
    if (det < 0.02) { // côte à côte : deux appuis, en bas et en haut de la partie commune
      let vx = dx - db * b.nx, vy = dy - db * b.ny, vz = dz - db * b.nz; const l = lg(vx, vy, vz); if (l >= som + 0.004) return; if (l > 1e-5) { vx /= l; vy /= l; vz /= l; const s = c < 0 ? -1 : 1, ta = a.cime(-vx, -vy, -vz), tb = b.cime(vx, vy, vz), A0 = db + (s > 0 ? -a.bas : -ta), A1 = db + (s > 0 ? ta : a.bas), lo = A0 > -b.bas ? A0 : -b.bas, hi = A1 < tb ? A1 : tb; if (hi > lo + 0.002) { for (let j = 0; j < 2; j++) { const t = j ? hi : lo, u = (t - db) * s, X = b.x + b.nx * t, Y = b.y + b.ny * t, Z = b.z + b.nz * t, wx = a.x + a.nx * u - X, wy = a.y + a.ny * u - Y, wz = a.z + a.nz * u - Z, m = lg(wx, wy, wz); if (m < som && m > 1e-5) this.contact(a, b, X + wx / m * (b.R - (som - m) / 2), Y + wy / m * (b.R - (som - m) / 2), Z + wz / m * (b.R - (som - m) / 2), wx / m, wy / m, wz / m, som - m, 1); } return; } }
    } else { // croisés : les deux points les plus proches des axes
      const sa = (c * db - da) / det, sb = (db - c * da) / det; if (sa > -a.bas && sb > -b.bas) { const wx = dx + a.nx * sa - b.nx * sb, wy = dy + a.ny * sa - b.ny * sb, wz = dz + a.nz * sa - b.nz * sb, m = lg(wx, wy, wz); if (m >= som) return; if (m > 1e-5) { const X = wx / m, Y = wy / m, Z = wz / m; if (sa < a.cime(-X, -Y, -Z) && sb < b.cime(X, Y, Z)) { const r = b.R - (som - m) / 2; this.contact(a, b, b.x + b.nx * sb + X * r, b.y + b.ny * sb + Y * r, b.z + b.nz * sb + Z * r, X, Y, Z, som - m, 1); return; } } }
    }
    this.bords(a, b, 1); this.bords(b, a, -1);
  }

  /* ---------- un pas ---------- */
  pas() {
    const L = this.L, dt = PAS, n = L.length, tard = this.t > 3.5 ? 4 : 1; this.nk = 0; let vif = false;
    for (const d of L) { if (!d.actif || d.dort) continue; vif = true; d.vy -= GRAV * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.tourner(dt); this.murs(d); }
    if (!vif) return false;
    // une quille penchée ne dort plus si ce qui la porte s'en va
    for (let i = 0; i < n; i++) { const a = L[i]; if (!a.actif || a.dort) continue; const va = a.vx * a.vx + a.vy * a.vy + a.vz * a.vz; if (va < 0.0025) continue; for (let j = 0; j < n; j++) { const b = L[j]; if (!b.actif || !b.dort || b.ny > 0.985 || b.couchee) continue; const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z; if (x * x + y * y + z * z < 0.05) { b.dort = false; b.repos = 0; } } }
    for (let i = 0; i < n; i++) { const a = L[i]; if (!a.actif) continue; for (let j = i + 1; j < n; j++) { const b = L[j]; if (!b.actif || (a.dort && b.dort)) continue; const n0 = this.nk; this.paire(a, b); if (this.nk > n0 && (a.dort || b.dort)) { let fort = false; const w = a.dort ? b : a, s = a.dort ? a : b; if (lg(w.vx, w.vy, w.vz) + lg(w.wx, w.wy, w.wz) * 0.05 > 0.05) fort = true; if (fort) { s.dort = false; s.repos = 0; this.nk = n0; this.paire(a, b); } } } }
    for (const d of L) if (d.actif && !d.dort) this.sol(d);
    const K = this.K, nk = this.nk; for (const d of L) d.pose = false; for (let i = 0; i < nk; i++) { const k = K[i]; k.a.pose = true; if (k.b) k.b.pose = true; if (k.vn < -0.30 && this.choc) this.choc(k); }
    for (let it = 0; it < 9; it++) for (let i = 0; i < nk; i++) {
      const k = K[i]; this.vit(k); const vn = this.ux * k.nx + this.uy * k.ny + this.uz * k.nz, c = (k.e - 0.0003) * 45, but = k.reb > c ? k.reb : c < 0.5 ? c : 0.5; const j0 = k.jn; let j1 = j0 + (but - vn) * k.mn; if (j1 < 0) j1 = 0; k.jn = j1; const dj = j1 - j0; if (dj !== 0) this.pousser(k, k.nx * dj, k.ny * dj, k.nz * dj);
      this.vit(k); let x = this.ux, y = this.uy, z = this.uz; const w = x * k.nx + y * k.ny + z * k.nz; x -= w * k.nx; y -= w * k.ny; z -= w * k.nz; const g = lg(x, y, z); if (g < 1e-6) continue; const m = 1 / this.inv(k, x / g, y / g, z / g); let tx = k.tx - x * m, ty = k.ty - y * m, tz = k.tz - z * m; const max = (k.mat ? 0.34 : 0.45) * k.jn, l = lg(tx, ty, tz); if (l > max) { const f = max / l; tx *= f; ty *= f; tz *= f; } this.pousser(k, tx - k.tx, ty - k.ty, tz - k.tz); k.tx = tx; k.ty = ty; k.tz = tz;
    }
    for (const d of L) {
      if (!d.actif || d.dort) continue; const v = lg(d.vx, d.vy, d.vz), w = lg(d.wx, d.wy, d.wz);
      if (d.pose) { const cou = d.ny < 0.5 && d.ny > -0.5, f = 1 - dt * (cou ? 3.4 : 1.2) * tard; d.wx *= f; d.wy *= f; d.wz *= f; if (cou && d.y < d.R + 0.01) { const g = 1 - dt * 1.6 * tard; d.vx *= g; d.vz *= g; } }
      if (d.pose && v < 0.030 && w < 0.55) { d.repos += dt; if (d.repos > 0.18) { d.dort = true; d.vx = d.vy = d.vz = d.wx = d.wy = d.wz = 0; } } else d.repos = 0;
    }
    this.t += dt; if (this.t > 9) for (const d of L) if (!d.dort) { d.dort = true; d.vx = d.vy = d.vz = d.wx = d.wy = d.wz = 0; }
    return true;
  }
  // les bords du terrain amortissent : dans un salon, rien ne traverse les murs
  murs(d) {
    const W = this.large - 0.08, zf = -(this.dist + this.fond) + 0.08; if (d.x > W && d.vx > 0) { d.x = W; d.vx *= -0.28; } else if (d.x < -W && d.vx < 0) { d.x = -W; d.vx *= -0.28; } if (d.z < zf && d.vz < 0) { d.z = zf; d.vz *= -0.28; } else if (d.quille && d.z > -0.7 && d.vz > 0) { d.z = -0.7; d.vz *= -0.28; }
  }
  lancer(p, q, v, w) { this.b.lancer(p, q, v, w); this.t = 0; this.reste = 0; }
  avancer(dt) { this.reste = Math.min(this.reste + dt, 0.1); let vif = true; while (this.reste >= PAS && vif) { this.reste -= PAS; vif = this.pas(); } if (!vif) this.reste = 0; return vif; }
  finir() { let n = 0; while (this.pas() && n++ < 6000); return n; }
  get calme() { return !this.L.some(d => d.actif && !d.dort); }

  /* ---------- compter, relever ---------- */
  tombees() { return this.q.filter(d => d.actif && d.couchee).map(d => d.num); }
  // chaque quille se redresse sur son pied, là où elle s'est arrêtée. Rend [quille, x, z]
  relever() {
    const P = this.q.map(d => { if (d.droite) return { d, x: d.x, z: d.z, b: false }; const bx = d.x - d.nx * d.bas, bz = d.z - d.nz * d.bas; let l = Math.sqrt(d.nx * d.nx + d.nz * d.nz) || 1; const k = d.ny < 0.8 ? d.R : 0; return { d, x: bx - d.nx / l * k, z: bz - d.nz / l * k, b: true }; }), m = QUILLE.R * 2 + 0.0008, W = this.large - 0.10, zf = -(this.dist + this.fond) + 0.10;
    for (let n = 0; n < 200; n++) { let ok = true; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) { const a = P[i], b = P[j]; let x = b.x - a.x, z = b.z - a.z, l = Math.sqrt(x * x + z * z); if (l >= m - 1e-5) continue; ok = false; if (l < 1e-5) { x = 0; z = -1; l = 1e-5; } else { x /= l; z /= l; } const e = m - l + 1e-5, ka = a.b === b.b ? 0.5 : a.b ? 1 : 0; a.x -= x * e * ka; a.z -= z * e * ka; b.x += x * e * (1 - ka); b.z += z * e * (1 - ka); } for (const p of P) if (p.b) { p.x = borne(p.x, -W, W); p.z = borne(p.z, zf, -0.72); } if (ok) break; }
    return P.filter(p => p.b || p.x !== p.d.x || p.z !== p.d.z).map(p => [p.d, p.x, p.z]);
  }
  etat() { return this.q.map(d => [d.x, d.z]); }
  copier(o) { this.dist = o.dist; this.large = o.large; this.fond = o.fond; o.q.forEach((d, i) => { const c = this.q[i]; c.poser(d.x, d.y, d.z, d.q); c.actif = d.actif; }); this.b.actif = false; }
}

/* ---------- balistique ---------- */
// vitesse pour aller de p à la cible (x, y, z) avec un angle de montée donné
function viserLob(p, c, angle) { const dx = c[0] - p[0], dz = c[2] - p[2], d = Math.max(0.05, Math.hypot(dx, dz)), t = Math.tan(angle), h = c[1] - p[1], q = d * t - h; if (q <= 0.001) return null; const vh = Math.sqrt(GRAV * d * d / (2 * q)); return [dx / d * vh, vh * t, dz / d * vh]; }
// où et quand un lancer repasse à la hauteur y
function chute(p, v, y) { const D = v[1] * v[1] + 2 * GRAV * (p[1] - y); if (D < 0) return null; const t = (v[1] + Math.sqrt(D)) / GRAV; return { x: p[0] + v[0] * t, z: p[2] + v[2] * t, t }; }

/* ---------- les règles ---------- */
// points d'un lancer, puis le nouveau score : 50 pile gagne, au-delà on redescend à 25
const pointsDe = T => T.length === 1 ? T[0] : T.length, apresScore = (s, n) => s + n > 50 ? 25 : s + n;

if (typeof module !== 'undefined') module.exports = { QUILLE, BATON, FORMATION, Corps, Monde, viserLob, chute, pointsDe, apresScore, PAS };

/* ============================================================
   PHYSIQUE DES PALETS : disques de fonte, planche de peuplier.
   Repère : la ligne de lancer est en z = 0, la planche vers -z,
   y = 0 au sol. Mètres, kilos, secondes. Aucun lien avec l'affichage.
   ============================================================ */
const PLANCHE = { cote: 0.70, haut: 0.03 };
const PALET = { R: 0.0280, H: 0.0045, M: 0.150 }, MAITRE = { R: 0.0230, H: 0.0040, M: 0.075 }; // rayon, demi-épaisseur, masse
const GRAV = 9.81, PAS = 1 / 1800;

class Disque {
  constructor(t, nom) {
    Object.assign(this, { R: t.R, H: t.H, M: t.M, nom, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, Lx: 0, Ly: 0, Lz: 0, q: [0, 0, 0, 1], nx: 0, ny: 1, nz: 0, wx: 0, wy: 0, wz: 0, actif: false, dort: true, repos: 0, sol: false, touche: 0 });
    this.Ia = 0.5 * t.M * t.R * t.R; this.It = t.M * (3 * t.R * t.R + 4 * t.H * t.H) / 12;
  }
  // rotation : on garde le moment cinétique, la toupie tient toute seule
  omega() { const a = this.Lx * this.nx + this.Ly * this.ny + this.Lz * this.nz, k = a * (1 / this.Ia - 1 / this.It), i = 1 / this.It; this.wx = this.Lx * i + this.nx * k; this.wy = this.Ly * i + this.ny * k; this.wz = this.Lz * i + this.nz * k; }
  axe() { const [x, y, z, w] = this.q; this.nx = 2 * (x * y - w * z); this.ny = 1 - 2 * (x * x + z * z); this.nz = 2 * (y * z + w * x); }
  poser(x, y, z, q) { this.x = x; this.y = y; this.z = z; this.q = q ? q.slice() : [0, 0, 0, 1]; this.vx = this.vy = this.vz = this.Lx = this.Ly = this.Lz = 0; this.axe(); this.omega(); this.actif = true; this.dort = true; this.sol = false; this.touche = 0; this.repos = 0; }
  // q : orientation, v : vitesse, spin : tours autour de l'axe (rad/s), w : bascule
  lancer(p, q, v, spin = 0, w = [0, 0, 0]) {
    this.poser(p[0], p[1], p[2], q); this.vx = v[0]; this.vy = v[1]; this.vz = v[2]; const a = w[0] * this.nx + w[1] * this.ny + w[2] * this.nz;
    this.Lx = this.It * (w[0] - a * this.nx) + this.Ia * spin * this.nx; this.Ly = this.It * (w[1] - a * this.ny) + this.Ia * spin * this.ny; this.Lz = this.It * (w[2] - a * this.nz) + this.Ia * spin * this.nz; this.omega(); this.dort = false;
  }
  tourner(dt) {
    const [x, y, z, w] = this.q, a = this.wx * dt / 2, b = this.wy * dt / 2, c = this.wz * dt / 2; let X = x + a * w + b * z - c * y, Y = y + b * w + c * x - a * z, Z = z + c * w + a * y - b * x, W = w - a * x - b * y - c * z; const l = 1 / Math.hypot(X, Y, Z, W);
    this.q[0] = X * l; this.q[1] = Y * l; this.q[2] = Z * l; this.q[3] = W * l; this.axe(); this.omega();
  }
}

class Monde {
  constructor(dist) { this.dist = dist; this.L = []; this.t = 0; this.reste = 0; this.K = []; this.nk = 0; this.choc = null; }
  get cz() { return -(this.dist + PLANCHE.cote / 2); } // centre de la planche
  surPlanche(d, marge = 0) { const c = PLANCHE.cote / 2 + marge; return Math.abs(d.x) < c && Math.abs(d.z - this.cz) < c && d.y > PLANCHE.haut * 0.7; }

  /* un contact : point p, normale n vers a, enfoncement e, corps b ou décor */
  contact(a, b, px, py, pz, nx, ny, nz, e, mat) {
    const k = this.K[this.nk] || (this.K[this.nk] = {}); this.nk++; k.a = a; k.b = b; k.mat = mat; k.nx = nx; k.ny = ny; k.nz = nz; k.e = e; k.rx = px - a.x; k.ry = py - a.y; k.rz = pz - a.z; if (b) { k.sx = px - b.x; k.sy = py - b.y; k.sz = pz - b.z; } k.jn = 0; k.jt = 0; k.px = px; k.py = py; k.pz = pz;
    const [ux, uy, uz] = this.vit(k); k.vn = ux * nx + uy * ny + uz * nz; k.reb = k.vn < -0.30 ? -k.vn * (mat === 'bois' ? 0.10 : mat === 'sol' ? 0.24 : 0.42) : 0;
    k.mn = 1 / this.inv(k, nx, ny, nz);
  }
  vit(k) { const a = k.a, b = k.b; let x = a.vx + a.wy * k.rz - a.wz * k.ry, y = a.vy + a.wz * k.rx - a.wx * k.rz, z = a.vz + a.wx * k.ry - a.wy * k.rx; if (b) { x -= b.vx + b.wy * k.sz - b.wz * k.sy; y -= b.vy + b.wz * k.sx - b.wx * k.sz; z -= b.vz + b.wx * k.sy - b.wy * k.sx; } return [x, y, z]; }
  inv(k, x, y, z) { // masse apparente inverse dans une direction
    const f = (d, rx, ry, rz) => { const cx = ry * z - rz * y, cy = rz * x - rx * z, cz = rx * y - ry * x, n = cx * d.nx + cy * d.ny + cz * d.nz; return 1 / d.M + (cx * cx + cy * cy + cz * cz) / d.It + n * n * (1 / d.Ia - 1 / d.It); };
    return f(k.a, k.rx, k.ry, k.rz) + (k.b ? f(k.b, k.sx, k.sy, k.sz) : 0);
  }
  pousser(k, x, y, z) {
    const a = k.a, b = k.b; a.vx += x / a.M; a.vy += y / a.M; a.vz += z / a.M; a.Lx += k.ry * z - k.rz * y; a.Ly += k.rz * x - k.rx * z; a.Lz += k.rx * y - k.ry * x; a.omega();
    if (b) { b.vx -= x / b.M; b.vy -= y / b.M; b.vz -= z / b.M; b.Lx -= k.sy * z - k.sz * y; b.Ly -= k.sz * x - k.sx * z; b.Lz -= k.sx * y - k.sy * x; b.omega(); }
  }

  /* ---------- où ça touche ---------- */
  decor(d) {
    const portee = Math.sqrt(d.R * d.R + d.H * d.H); if (d.y - portee > PLANCHE.haut) return;
    // direction la plus basse du bord, stable même quand le palet est à plat
    let ex = d.ny * d.nx, ey = d.ny * d.ny - 1, ez = d.ny * d.nz, l = Math.hypot(ex, ey, ez); if (l < 0.004) { ex = 1 - d.nx * d.nx; ey = -d.nx * d.ny; ez = -d.nx * d.nz; l = Math.hypot(ex, ey, ez); } ex /= l; ey /= l; ez /= l;
    const fx = d.ny * ez - d.nz * ey, fy = d.nz * ex - d.nx * ez, fz = d.nx * ey - d.ny * ex, s = d.ny >= 0 ? -1 : 1, c0 = PLANCHE.cote / 2, zc = this.cz, dehors = Math.abs(d.x) > c0 + d.R || Math.abs(d.z - zc) > c0 + d.R;
    const essai = (X, Y, Z) => {
      if (!dehors) { const u = X, w = Z - zc, ax = c0 - Math.abs(u), az = c0 - Math.abs(w); if (ax > 0 && az > 0 && Y < PLANCHE.haut) { const h = PLANCHE.haut - Y, m = Math.min(ax, az); if (h <= m * 1.0 || h < 0.009) this.contact(d, null, X, Y, Z, 0, 1, 0, h, 'bois'); else if (ax < az) this.contact(d, null, X, Y, Z, Math.sign(u) || 1, 0, 0, ax, 'bois'); else this.contact(d, null, X, Y, Z, 0, 0, Math.sign(w) || 1, az, 'bois'); return; } }
      if (Y < 0) { this.contact(d, null, X, Y, Z, 0, 1, 0, -Y, 'sol'); d.sol = true; }
    };
    for (let i = 0; i < 6; i++) { const c = Math.cos(i * Math.PI / 3), n = Math.sin(i * Math.PI / 3), rx = (ex * c + fx * n) * d.R, ry = (ey * c + fy * n) * d.R, rz = (ez * c + fz * n) * d.R; essai(d.x + rx + d.nx * d.H * s, d.y + ry + d.ny * d.H * s, d.z + rz + d.nz * d.H * s); if (i === 0 && Math.abs(d.ny) < 0.5) essai(d.x + rx - d.nx * d.H * s, d.y + ry - d.ny * d.H * s, d.z + rz - d.nz * d.H * s); }
    // palet à cheval sur le bord : l'arête de la planche le porte
    if (!dehors && Math.abs(d.ny) > 0.3 && d.y > PLANCHE.haut * 0.4) for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
      const bord = sg * c0 + (ax ? zc : 0), e = bord - (ax ? d.z : d.x); if (Math.abs(e) >= d.R * 0.98) continue; const m = Math.sqrt(d.R * d.R - e * e) * 0.98;
      for (const g of [m, -m]) { let X = ax ? d.x + g : bord, Z = ax ? bord : d.z + g; X = clampP(X, -c0, c0); Z = clampP(Z, zc - c0, zc + c0); const Y = d.y + (s * d.H - d.nx * (X - d.x) - d.nz * (Z - d.z)) / d.ny, h = PLANCHE.haut - Y; if (h > 0 && h < 0.010 && Math.hypot(X - d.x, Y - d.y, Z - d.z) < portee) this.contact(d, null, X, Y, Z, 0, 1, 0, h, 'bois'); }
    }
  }
  paire(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, D = Math.hypot(dx, dy, dz), M = Math.hypot(a.R, a.H) + Math.hypot(b.R, b.H); if (D > M) return;
    const bord = (p, q, s) => { // points du bord de p contenus dans q ; s : signe de la normale vers a
      let ex = q.x - p.x, ey = q.y - p.y, ez = q.z - p.z; const k = ex * p.nx + ey * p.ny + ez * p.nz; ex -= k * p.nx; ey -= k * p.ny; ez -= k * p.nz; let l = Math.hypot(ex, ey, ez); if (l < 1e-5) { ex = p.ny; ey = -p.nx; ez = 0; l = Math.hypot(ex, ey, ez); if (l < 0.2) { ex = 0; ey = p.nz; ez = -p.ny; l = Math.hypot(ex, ey, ez); } l = l || 1; } ex /= l; ey /= l; ez /= l;
      const fx = p.ny * ez - p.nz * ey, fy = p.nz * ex - p.nx * ez, fz = p.nx * ey - p.ny * ex, r2 = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) , co = clampP((l * l + p.R * p.R - q.R * q.R) / (2 * Math.max(l, 1e-4) * p.R), -0.98, 0.98), A = l < 0.004 ? [0, 1.571, 3.1416, -1.571] : [0, Math.acos(co) * 0.985, -Math.acos(co) * 0.985]; void r2;
      for (const t of A) { const c = Math.cos(t), n = Math.sin(t); for (const h of [0, 1, -1]) {
        if (!h && t) continue; const X = p.x + (ex * c + fx * n) * p.R + p.nx * p.H * h, Y = p.y + (ey * c + fy * n) * p.R + p.ny * p.H * h, Z = p.z + (ez * c + fz * n) * p.R + p.nz * p.H * h;
        const ux = X - q.x, uy = Y - q.y, uz = Z - q.z, ax = ux * q.nx + uy * q.ny + uz * q.nz, ox = ux - ax * q.nx, oy = uy - ax * q.ny, oz = uz - ax * q.nz, ro = Math.hypot(ox, oy, oz), pa = q.H - Math.abs(ax), pr = q.R - ro; if (pa <= 0 || pr <= 0) continue;
        if (pa < pr) { const g = (ax < 0 ? -1 : 1) * s; this.contact(a, b, X, Y, Z, q.nx * g, q.ny * g, q.nz * g, pa, 'fonte'); } else { const g = s / (ro || 1); this.contact(a, b, X, Y, Z, ox * g, oy * g, oz * g, pr, 'fonte'); }
      } }
    }; bord(a, b, 1); bord(b, a, -1);
  }

  /* ---------- un pas ---------- */
  pas(dt) {
    const L = this.L; this.nk = 0; let vif = false;
    for (const d of L) { if (!d.actif || d.dort) continue; vif = true; d.vy -= GRAV * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.tourner(dt); }
    if (!vif) return false;
    for (const d of L) if (d.actif && !d.dort) this.decor(d);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (!a.actif || !b.actif || (a.dort && b.dort)) continue; const n0 = this.nk; this.paire(a, b); if (this.nk > n0) for (const [p, q] of [[a, b], [b, a]]) if (p.dort && Math.hypot(q.vx, q.vy, q.vz) + Math.hypot(q.wx, q.wy, q.wz) * q.R > 0.03) { p.dort = false; p.repos = 0; } }
    for (let i = 0; i < this.nk; i++) { const k = this.K[i]; if (k.vn < -0.22) this.bruit(k); }
    for (let n = 0; n < 7; n++) for (let i = 0; i < this.nk; i++) {
      const k = this.K[i]; if (k.b && k.a.dort && k.b.dort) continue; let [x, y, z] = this.vit(k); const vn = x * k.nx + y * k.ny + z * k.nz, but = Math.max(k.reb, Math.min(0.35, (k.e - 0.00012) * 60)), j0 = k.jn; k.jn = Math.max(0, j0 + (but - vn) * k.mn); const dj = k.jn - j0; if (dj) this.pousser(k, k.nx * dj, k.ny * dj, k.nz * dj);
      // frottement ; le peuplier est tendre : un choc franc mord dans le bois et retient le palet
      [x, y, z] = this.vit(k); const w = x * k.nx + y * k.ny + z * k.nz; x -= w * k.nx; y -= w * k.ny; z -= w * k.nz; const g = Math.hypot(x, y, z); if (g < 1e-6) continue; x /= g; y /= g; z /= g;
      const mord = k.mat === 'bois' && k.ny > 0.5 ? clampP((-k.vn - 0.5) / 2.2, 0, 1) * 0.30 : 0, mu = (k.mat === 'bois' ? 0.30 : k.mat === 'sol' ? 0.5 : 0.22) + mord, m = 1 / this.inv(k, x, y, z), jt = Math.min(g * m, Math.max(0, mu * k.jn - k.jt)); k.jt += jt; if (jt > 0) this.pousser(k, -x * jt, -y * jt, -z * jt);
    }
    for (const d of L) {
      if (!d.actif || d.dort) continue; const v = Math.hypot(d.vx, d.vy, d.vz), w = Math.hypot(d.wx, d.wy, d.wz); let pose = false; for (let i = 0; i < this.nk; i++) if (this.K[i].a === d || this.K[i].b === d) { pose = true; break; }
      if (pose) { const f = Math.exp(-dt * (v < 0.25 ? 9 : 2.2)); d.Lx *= f; d.Ly *= f; d.Lz *= f; d.omega(); if (v < 0.06) { const g = Math.exp(-dt * 12); d.vx *= g; d.vz *= g; } }
      if (pose && v < 0.022 && w < 0.7) { d.repos += dt; if (d.repos > 0.16) { d.dort = true; d.vx = d.vy = d.vz = d.Lx = d.Ly = d.Lz = 0; d.omega(); } } else d.repos = 0;
      if (d.y < -1 || Math.abs(d.x) > 14 || d.z < -30 || d.z > 9) { d.dort = true; d.sol = true; }
    }
    this.t += dt; return true;
  }
  bruit(k) { k.a.touche++; if (this.choc) this.choc({ x: k.px, y: k.py, z: k.pz, v: -k.vn, mat: k.mat, a: k.a, b: k.b }); }
  avancer(dt) { this.reste = Math.min(this.reste + dt, 0.12); let vif = true; while (this.reste >= PAS && vif) { this.reste -= PAS; vif = this.pas(PAS); } if (!vif) this.reste = 0; return vif; }
  get calme() { return !this.L.some(d => d.actif && !d.dort); }
}
const clampP = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- balistique ---------- */
// vitesse pour aller de p à la cible (x, y, z) avec un angle de montée donné
function viserLob(p, c, angle) { const dx = c[0] - p[0], dz = c[2] - p[2], d = Math.max(0.05, Math.hypot(dx, dz)), t = Math.tan(angle), h = c[1] - p[1], q = d * t - h; if (q <= 0.001) return null; const vh = Math.sqrt(GRAV * d * d / (2 * q)); return [dx / d * vh, vh * t, dz / d * vh]; }
// où et quand tombe un lancer, à la hauteur y
function chute(p, v, y) { const D = v[1] * v[1] + 2 * GRAV * (p[1] - y); if (D < 0) return null; const t = (v[1] + Math.sqrt(D)) / GRAV; return { x: p[0] + v[0] * t, z: p[2] + v[2] * t, t }; }
// orientation d'un palet à peine cabré vers l'avant, tourné de a sur lui-même
function assiette(cabre, a = 0, roulis = 0) { const s = Math.sin(cabre / 2), c = Math.cos(cabre / 2), t = Math.sin(a / 2), u = Math.cos(a / 2), r = Math.sin(roulis / 2), w = Math.cos(roulis / 2); const m = (A, B) => [A[3] * B[0] + A[0] * B[3] + A[1] * B[2] - A[2] * B[1], A[3] * B[1] - A[0] * B[2] + A[1] * B[3] + A[2] * B[0], A[3] * B[2] + A[0] * B[1] - A[1] * B[0] + A[2] * B[3], A[3] * B[3] - A[0] * B[0] - A[1] * B[1] - A[2] * B[2]]; return m(m([s, 0, 0, c], [0, 0, r, w]), [0, t, 0, u]); }

if (typeof module !== 'undefined') module.exports = { PLANCHE, PALET, MAITRE, Disque, Monde, viserLob, chute, assiette, PAS };

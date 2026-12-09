// Moteur physique du plateau (partagé entre la page et la simulation)
const PF = (() => {
  const W = 300, H = 500, R = 7;
  const WALL_L = 12, WALL_R = 290, LANE_X = 270, LANE_TOP = 130, LANE_T = 1.5;
  const ARC_CX = 151, ARC_CY = 140, ARC_R = 139;
  let G = 0.06, DAMP = 0.991, PULL = 0.25, CAP = 2.2;
  // Trous en entonnoir : 3, 4, 5, 4, 5 et 4 trous par rangée, symétriques autour
  // du centre du plateau (x = 141). Comme sur les vraies machines, les cartes sont
  // mélangées mais les trous sont numérotés dans l'ordre, de 1 en haut à 25 en bas.
  const FX = 141, DX = 48, ROWS = [[3, 168], [4, 212], [5, 256], [4, 300], [5, 344], [4, 388]];
  const holes = [];
  let num = 1;
  ROWS.forEach(([k, y]) => { for (let i = 0; i < k; i++) holes.push({ n: num++, x: FX + (i - (k - 1) / 2) * DX, y, r: 11 }); });
  // Plots : sur chaque rangée, entre deux trous et de part et d'autre.
  // Règle : deux obstacles se touchent ou laissent au moins 17 px (bille de 14 + marge),
  // sinon la bille se cale entre les deux (vérifié par simulation hors de la page).
  const posts = [];
  ROWS.forEach(([k, y]) => {
    if (k === 5) {
      for (let i = 0; i < 4; i++) posts.push({ x: FX + (i - 1.5) * DX, y, r: 4, k: 0.55 });
      // Butées encastrées dans les murs : leur centre est hors de portée de la bille,
      // elles la renvoient toujours vers le centre et ne peuvent pas la retenir.
      posts.push({ x: 14, y, r: 7, k: 0.5, wall: 1 }, { x: 268, y, r: 7, k: 0.5, wall: 1 });
    } else {
      const m = k === 3 ? 4 : 5;
      for (let i = 0; i < m; i++) posts.push({ x: FX + (i - (m - 1) / 2) * DX, y, r: 4, k: 0.55 });
    }
  });
  // Deux butées en caoutchouc sur l'arc : sans elles, deux billes sur trois
  // faisaient le tour de l'arc et tombaient toutes à gauche.
  [195, 230].forEach(deg => { const a = deg * Math.PI / 180; posts.push({ x: +(ARC_CX + 136 * Math.cos(a)).toFixed(1), y: +(ARC_CY + 136 * Math.sin(a)).toFixed(1), r: 7, k: 0.6, wall: 1 }); });
  const bumpers = [
    { x: 80, y: 100, r: 11, k: 0.9, kick: 1.5 },
    { x: 150, y: 76, r: 11, k: 0.9, kick: 1.5 },
    { x: 218, y: 104, r: 11, k: 0.9, kick: 1.5 },
  ];

  function newBall(power) {
    return { x: 280, y: 477, vx: 0, vy: -power, t: 0, ax: 280, ay: 477, kicks: 0, out: false, done: null };
  }

  function bounceCircle(b, o) {
    const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy), m = o.r + R;
    if (d >= m || d === 0) return null;
    const nx = dx / d, ny = dy / d;
    b.x = o.x + nx * m; b.y = o.y + ny * m;
    const vn = b.vx * nx + b.vy * ny;
    if (vn >= 0) return null;
    b.vx -= (1 + o.k) * vn * nx; b.vy -= (1 + o.k) * vn * ny;
    if (o.kick) {
      const a = (Math.random() - 0.5) * 1.2, c = Math.cos(a), s = Math.sin(a);
      b.vx += (nx * c - ny * s) * o.kick; b.vy += (nx * s + ny * c) * o.kick;
      return 'bumper';
    }
    // Un vrai choc fait dévier un peu la bille ; un simple contact au repos non
    if (vn < -0.4) { b.vx += (Math.random() - 0.5) * 0.3; return 'post'; }
    return null;
  }

  // Avance la bille d'un pas. occupied = Set des numéros déjà remplis.
  function step(b, occupied) {
    if (b.done) return null;
    let ev = null;
    const inLane = b.x > LANE_X;
    b.vy += G;
    if (!inLane) { b.vx *= DAMP; b.vy *= DAMP; }
    b.x += b.vx; b.y += b.vy;
    // Arc du haut
    if (b.y < ARC_CY) {
      const dx = b.x - ARC_CX, dy = b.y - ARC_CY, d = Math.hypot(dx, dy), m = ARC_R - R;
      if (d > m) {
        const nx = dx / d, ny = dy / d;
        b.x = ARC_CX + nx * m; b.y = ARC_CY + ny * m;
        const vn = b.vx * nx + b.vy * ny;
        if (vn > 0) { b.vx -= 1.4 * vn * nx; b.vy -= 1.4 * vn * ny; }
      }
    }
    // Murs extérieurs
    if (b.x < WALL_L + R) { b.x = WALL_L + R; b.vx = Math.abs(b.vx) * 0.6; }
    if (b.x > WALL_R - R) { b.x = WALL_R - R; b.vx = -Math.abs(b.vx) * 0.6; }
    // Paroi du couloir : un segment arrondi, la bille reste du côté où elle était
    if (b.y > LANE_TOP) {
      const m = R + LANE_T;
      if (Math.abs(b.x - LANE_X) < m) {
        if (inLane) { b.x = LANE_X + m; b.vx = Math.abs(b.vx) * 0.5; }
        else { b.x = LANE_X - m; b.vx = -Math.abs(b.vx) * 0.5; }
      }
    } else if (b.out && b.x > LANE_X - R - LANE_T) {
      // Portillon à sens unique en haut du couloir : une bille sortie n'y retombe plus
      b.x = LANE_X - R - LANE_T; b.vx = -Math.abs(b.vx) * 0.5;
    } else bounceCircle(b, { x: LANE_X, y: LANE_TOP, r: LANE_T, k: 0.5 });
    if (!b.out && b.x < LANE_X - R - LANE_T - 2) b.out = true;

    if (b.x < LANE_X) {
      for (const o of bumpers) ev = bounceCircle(b, o) || ev;
      for (const o of posts) ev = bounceCircle(b, o) || ev;
      for (const h of holes) {
        if (occupied.has(h.n)) continue;
        const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy);
        if (d < h.r + 3) {
          const pull = PULL * (1 - d / (h.r + 3));
          b.vx += dx / (d || 1) * pull; b.vy += dy / (d || 1) * pull;
          b.vx *= 0.97; b.vy *= 0.97;
          if (d < 5 && Math.hypot(b.vx, b.vy) < CAP) { b.done = { hole: h.n }; b.x = h.x; b.y = h.y; return 'hole'; }
        }
      }
      if (b.y > H - 8) { b.done = { hole: null }; return 'drain'; }
    } else if (b.y > H - 30 + R) {
      // Retombée sur le ressort : rebond, puis la bille est rendue au lanceur
      b.y = H - 30 + R; b.vy = -Math.abs(b.vy) * 0.3;
      if (Math.abs(b.vy) < 0.3 && b.t > 30) { b.done = { hole: null, lane: true }; return 'drain'; }
    }

    // Anti-blocage : si la bille a bougé de moins de 6 px en presque une seconde,
    // la machine la secoue, un peu plus fort à chaque fois.
    b.t++;
    if (b.t % 150 === 0) {
      if (Math.hypot(b.x - b.ax, b.y - b.ay) < 6) {
        b.kicks++;
        const f = 1 + b.kicks * 0.5, a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        b.vx += Math.cos(a) * f + (141 - b.x) * 0.004; b.vy += Math.sin(a) * f;
        ev = 'kick';
      } else b.kicks = 0;
      b.ax = b.x; b.ay = b.y;
    }
    // Filet de sécurité : au-delà de 25 s, la bille revient au lanceur
    if (b.t > 4500) { b.done = { hole: null, lost: true }; return 'drain'; }
    return ev;
  }

  // Vérifie la règle d'écart entre obstacles (utilisé hors de la page)
  function check() {
    const bad = [], obs = [...bumpers, ...posts], MIN = 2 * R + 3;
    for (let i = 0; i < obs.length; i++) for (let j = i + 1; j < obs.length; j++) {
      const a = obs[i], c = obs[j], gap = Math.hypot(a.x - c.x, a.y - c.y) - a.r - c.r;
      if (gap > 0 && gap < MIN) bad.push(`(${a.x},${a.y})-(${c.x},${c.y}) ${gap.toFixed(1)}`);
    }
    for (const o of obs) {
      if (o.wall) continue;
      const gl = o.x - o.r - WALL_L, gr = LANE_X - LANE_T - o.x - o.r;
      if (o.y > ARC_CY && gl > 0 && gl < MIN) bad.push(`mur gauche (${o.x},${o.y}) ${gl.toFixed(1)}`);
      if (o.y > LANE_TOP && gr > 0 && gr < MIN) bad.push(`couloir (${o.x},${o.y}) ${gr.toFixed(1)}`);
      const ga = ARC_R - Math.hypot(o.x - ARC_CX, o.y - ARC_CY) - o.r;
      if (o.y < ARC_CY && ga > 0 && ga < MIN) bad.push(`arc (${o.x},${o.y}) ${ga.toFixed(1)}`);
      for (const h of holes) if (Math.hypot(o.x - h.x, o.y - h.y) < o.r + R + 5) bad.push(`trou ${h.n} gêné par (${o.x},${o.y})`);
    }
    return bad;
  }

  const set = o => { G = o.G ?? G; DAMP = o.DAMP ?? DAMP; PULL = o.PULL ?? PULL; CAP = o.CAP ?? CAP; };
  return { set, W, H, R, WALL_L, WALL_R, LANE_X, LANE_TOP, ARC_CX, ARC_CY, ARC_R, holes, posts, bumpers, newBall, step, check };
})();
if (typeof module !== 'undefined') module.exports = PF;

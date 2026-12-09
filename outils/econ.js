// Mesures pour les règles « Miss Belgica » : capsules, retours au lanceur,
// trou du patron, quatre coins, et l'économie de la machine (gain moyen par
// crédit misé). Le joueur simulé ne fait pas glisser les lignes magiques et
// n'achète pas de bille en plus : c'est la machine « nue ».
// node outils/econ.js [parties]
const PF = require('./engine.js');
const N = +process.argv[2] || 20000;
const CARDS = [
  [[8,23,4,15,11],[19,2,13,25,6],[14,21,9,1,17],[3,12,24,7,20],[22,16,5,18,10]],
  [[13,6,20,3,24],[1,18,11,22,9],[25,7,15,12,4],[10,21,2,16,19],[17,5,23,8,14]],
];
const ODDS = [[2,8,48],[3,12,72],[4,16,96],[6,24,150],[8,32,200],[12,48,300]];
const lines = g => { const L = g.map(r => r.slice()); for (let c = 0; c < 5; c++) L.push(g.map(r => r[c])); L.push([0,1,2,3,4].map(i => g[i][i]), [0,1,2,3,4].map(i => g[i][4-i])); return L; };
const LINES = CARDS.map(lines);
const best = (ci, set) => Math.max(0, ...LINES[ci].map(l => l.filter(n => set.has(n)).length));

// une bille : où elle finit, quelles capsules elle touche, où elle retombe
function shoot(filled) {
  const b = PF.newBall(7 + Math.random() * 4 + (Math.random() - 0.5) * 0.4), caps = [];
  for (let s = 0; s < 6000 && !b.done; s++) {
    const ev = PF.step(b, filled);
    if (ev === 'bumper') {
      let k = 0, d = 1e9; PF.bumpers.forEach((o, i) => { const e = Math.hypot(o.x - b.x, o.y - b.y); if (e < d) { d = e; k = i; } });
      caps.push(k);
    }
  }
  return { hole: b.done ? b.done.hole : null, x: b.x, lane: !!(b.done && b.done.lane), caps };
}

const drainX = {}; let shots = 0, drains = 0, capHits = 0;
const capsPerGame = [], roundsHist = [0,0,0,0], patron = { hit: 0 }, corners = [0, 0];
const KS = [1, 3, 6, 10], econ = Object.fromEntries(KS.map(k => [k, { bet: 0, won: 0, wins: 0 }]));
for (let g = 0; g < N; g++) {
  const filled = new Set(), capSeq = [], drainsX = [];
  while (filled.size < 5) {
    const r = shoot(filled); shots++; capHits += r.caps.length; capSeq.push(...r.caps);
    if (r.hole == null) { drains++; if (!r.lane) { const bin = Math.floor(r.x / 20) * 20; drainX[bin] = (drainX[bin] || 0) + 1; } continue; }
    filled.add(r.hole);
  }
  capsPerGame.push(capSeq.length);
  // capsules par tours : il faut toucher les 3 avant que les deuxièmes touches comptent
  let round = 0, seen = new Set();
  for (const c of capSeq) { seen.add(c); if (seen.size === 3) { round++; seen = new Set(); if (round === 3) break; } }
  roundsHist[Math.min(round, 3)]++;
  // trou du patron : un trou tiré au hasard
  const ph = 1 + Math.floor(Math.random() * 25); if (filled.has(ph)) patron.hit++;
  // quatre coins
  CARDS.forEach((c, ci) => { if ([c[0][0], c[0][4], c[4][0], c[4][4]].every(n => filled.has(n))) corners[ci]++; });
  // économie selon le nombre de pièces
  for (const k of KS) {
    let lv = [0, 0], card2 = false;
    for (let i = 1; i < k; i++) {
      if (Math.random() < 0.33) { const r = Math.random(), up = r < 1/3 ? [0] : r < 2/3 ? [1] : [0, 1]; up.forEach(ci => { if (lv[ci] < 5) lv[ci]++; }); }
      Math.random(); // ligne magique (sans effet ici)
      if (!card2 && Math.random() < 0.12) card2 = true;
      Math.random();
    }
    let pay = 0; [0, 1].forEach(ci => { if (ci === 1 && !card2) return; const b = best(ci, filled); if (b >= 3) pay += ODDS[lv[ci]][b - 3]; });
    econ[k].bet += k; econ[k].won += pay; if (pay) econ[k].wins++;
  }
}
const pct = (a, b) => (100 * a / b).toFixed(1) + ' %';
console.log(`${N} parties, ${shots} tirs`);
console.log(`retours au lanceur : ${pct(drains, shots)} des tirs, ${(drains / N).toFixed(2)} par partie`);
console.log('où retombent les retours (x, largeur du bas 12 à 270) :');
Object.keys(drainX).map(Number).sort((a, b) => a - b).forEach(x => console.log(`  ${String(x).padStart(3)}-${x + 19} : ${pct(drainX[x], drains)}`));
capsPerGame.sort((a, b) => a - b);
console.log(`capsules touchées : ${(capHits / shots).toFixed(2)} par tir, médiane ${capsPerGame[N >> 1]} par partie`);
console.log(`tours de capsules complets (les 3 touchées) : 0 → ${pct(roundsHist[0], N)}, 1 → ${pct(roundsHist[1], N)}, 2 → ${pct(roundsHist[2], N)}, 3 → ${pct(roundsHist[3], N)}`);
console.log(`trou du patron atteint : ${pct(patron.hit, N)} des parties`);
console.log(`quatre coins : carte 1 ${pct(corners[0], N)}, carte 2 ${pct(corners[1], N)}`);
for (const k of KS) console.log(`${String(k).padStart(2)} pièce(s) : rend ${pct(econ[k].won, econ[k].bet)} de la mise, gagne ${pct(econ[k].wins, N)} des parties`);

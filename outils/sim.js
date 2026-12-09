// Simule des parties entières et compte les billes coincées.
// node sim.js <moteur.js> [parties]
const PF = require(require('path').resolve(process.argv[2]));
const GAMES = +process.argv[3] || 2000;
const STEPS_PER_SEC = 180;          // 3 pas par image à 60 i/s
const LIMIT = 30 * STEPS_PER_SEC;   // 30 s sans résultat = coincée
let shots = 0, holes = 0, drains = 0, stuck = 0, slow = 0, laneStuck = 0;
const stuckAt = {}, holeHits = {}, times = [];
for (let g = 0; g < GAMES; g++) {
  const filled = new Set();
  let n = 0;
  while (n < 5) {
    const p = Math.random();
    const b = PF.newBall(7 + p * 4 + (Math.random() - 0.5) * 0.4);
    shots++;
    let s = 0, ev = null;
    for (; s < LIMIT; s++) { ev = PF.step(b, filled); if (b.done) break; }
    if (!b.done) {
      stuck++;
      if (!b.inField) laneStuck++;
      const key = `x${Math.round(b.x / 10) * 10},y${Math.round(b.y / 10) * 10}`;
      stuckAt[key] = (stuckAt[key] || 0) + 1;
      n++; // on abandonne la bille pour avancer
      continue;
    }
    times.push(s / STEPS_PER_SEC);
    if (s > 10 * STEPS_PER_SEC) slow++;
    if (b.done.relaunch) { drains++; continue; }
    if (b.done.hole == null) { drains++; continue; }
    holes++; holeHits[b.done.hole] = (holeHits[b.done.hole] || 0) + 1; filled.add(b.done.hole); n++;
  }
}
times.sort((a, b) => a - b);
const q = f => times[Math.floor(times.length * f)].toFixed(1);
console.log(`tirs ${shots}  trous ${holes}  retours ${drains} (${(100 * drains / shots).toFixed(1)} %)`);
console.log(`COINCÉES ${stuck} (${(100 * stuck / shots).toFixed(2)} %), dont couloir ${laneStuck} ; lentes >10 s : ${slow}`);
console.log(`durée médiane ${q(.5)} s, 90 % ${q(.9)} s, 99 % ${q(.99)} s`);
console.log('lieux des coincements :', Object.entries(stuckAt).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k}:${v}`).join('  '));
const hh = Object.entries(holeHits).sort((a, b) => b[1] - a[1]);
console.log('trou le plus fréquent', hh[0], 'le moins', hh[hh.length - 1], 'trous jamais atteints', 25 - hh.length);

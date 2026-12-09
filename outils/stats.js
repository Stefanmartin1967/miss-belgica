// Statistiques détaillées : trous atteints (plateau vide), retours couloir, secousses auto, filet de sécurité
const PF = require(require('path').resolve(process.argv[2]));
const N = +process.argv[3] || 20000;
const hit = {}; let drain = 0, lane = 0, lost = 0, kickShots = 0, kicks = 0;
for (let i = 0; i < N; i++) {
  const b = PF.newBall(7 + Math.random() * 4 + (Math.random() - .5) * .4);
  let k = 0;
  while (!b.done) { if (PF.step(b, new Set()) === 'kick') k++; if (b.t > 99999) break; }
  if (k) { kickShots++; kicks += k; }
  if (b.done.lost) lost++; else if (b.done.lane) lane++; else if (b.done.hole == null) drain++; else hit[b.done.hole] = (hit[b.done.hole] || 0) + 1;
}
console.log(`retours bas ${(100*drain/N).toFixed(1)} %  couloir ${lane}  filet ${lost}  tirs secoués ${kickShots} (${kicks} secousses)`);
const rows = {}; PF.holes.forEach(h => (rows[h.y] ||= []).push(String(hit[h.n] || 0).padStart(5)));
Object.values(rows).forEach(r => console.log(r.join(' ').padStart(30 + r.length * 3)));
const v = Object.values(hit); console.log('max/min', (Math.max(...v)/Math.min(...v)).toFixed(1));

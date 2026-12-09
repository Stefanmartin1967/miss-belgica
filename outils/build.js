// Assemble la page : outils/src.html + outils/engine.js -> ../index.html
// node outils/build.js
const fs = require('fs'), path = require('path');
const here = f => path.join(__dirname, f);
const src = fs.readFileSync(here('src.html'), 'utf8');
const eng = fs.readFileSync(here('engine.js'), 'utf8')
  .replace(/\n\s*\/\/ Vérifie la règle[\s\S]*?\n  }\n/, '\n')
  .replace('newBall, step, check };', 'newBall, step };')
  .replace(/\nif \(typeof module[^\n]*\n?/, '\n');
if (!src.includes('/*ENGINE*/')) throw new Error('marqueur /*ENGINE*/ absent de src.html');
const out = path.join(__dirname, '..', 'index.html');
fs.writeFileSync(out, src.replace('/*ENGINE*/', () => eng.trim()));
console.log('index.html :', fs.statSync(out).size, 'octets');

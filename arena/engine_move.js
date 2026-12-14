// stdin: {"moves":[[c,r],...], "level":3}  → stdout: "c r"
const O = require('../docs/js/rules.js'), A = require('../docs/js/ai.js');
const d = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const b = O.board(); d.moves.forEach(([c, r], i) => { b[O.key(c, r)] = i % 2 ? 2 : 1; });
const me = d.moves.length % 2 ? 2 : 1;
const [c, r] = A.pick(b, me, d.level || 3, {});
process.stdout.write(c + ' ' + r);

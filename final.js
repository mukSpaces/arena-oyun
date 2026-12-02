const E = require('./engine'); const { ARENA, CLASSIC, playGame } = E;
const N = +process.argv[2] || 1500;
const variants = JSON.parse(process.argv[3] || '{}');
function stat(n, cfg) { const wins = new Array(n).fill(0); let r = 0, lw = 0, lk = 0, cap = 0, comeback = 0;
  for (let s = 1; s <= N; s++) { const g = playGame(n, cfg, s * 977 + n); wins[g.winner]++; r += g.round; if (g.endReason === 'cap') cap++;
    if (g.leaderAt8 >= 0) { lk++; if (g.leaderAt8 === g.winner) lw++; } }
  const ci = 1.96 * Math.sqrt((1 / n) * (1 - 1 / n) / N) * 100;
  return `n=${n} tur=${(r / N).toFixed(1)} | sıra%: ${wins.map(w => (100 * w / N).toFixed(1)).join('/')} | adil ${(100 / n).toFixed(1)}±${ci.toFixed(1)} | lider8 %${(100 * lw / lk).toFixed(0)} | cap %${(100 * cap / N).toFixed(0)}`; }
for (const [name, ov] of Object.entries({ 'VARSAYILAN': {}, ...variants })) { console.log('== ' + name); for (const n of [2, 3, 4, 6]) console.log(stat(n, { ...ARENA, ...ov })); }

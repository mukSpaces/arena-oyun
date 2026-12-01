const { ARENA, playGame } = require('./engine');
const N = 1000;
function stat(n, cfg) {
  const wins = new Array(n).fill(0); let rounds = 0, cap = 0, lw = 0, lk = 0, bust = [];
  for (let s = 1; s <= N; s++) { const g = playGame(n, cfg, s * 131 + n);
    wins[g.winner]++; rounds += g.round; if (g.endReason === 'cap') cap++;
    if (g.leaderAt8 >= 0) { lk++; if (g.leaderAt8 === g.winner) lw++; } }
  return `n=${n} tur=${(rounds/N).toFixed(1)} s1=${(100*wins[0]/N).toFixed(1)} son=${(100*wins[n-1]/N).toFixed(1)} cap%=${(100*cap/N).toFixed(0)} lider8=${lk?(100*lw/lk).toFixed(0):'-'}`;
}
const variants = {
  'final12': { finalRound: 12 },
  'final20': { finalRound: 20, roundCap: 30 },
  'final25 maint2': { finalRound: 25, roundCap: 40, maintenance: 2 },
  'final25 maint3 under75': { finalRound: 25, roundCap: 40, underdogBonus: 0.75 },
  'final30 maint4': { finalRound: 30, roundCap: 45, maintenance: 4 },
  'final30 maint0': { finalRound: 30, roundCap: 45, maintenance: 0 },
};
for (const [k, v] of Object.entries(variants)) { console.log('== ' + k); for (const n of [2, 4, 6]) console.log(stat(n, { ...ARENA, ...v })); }

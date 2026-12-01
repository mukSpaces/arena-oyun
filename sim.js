'use strict';
const { ARENA, CLASSIC, playGame } = require('./engine');

function run(name, cfg, n, N) {
  const wins = new Array(n).fill(0), rounds = [];
  let cap = 0, last = 0, leaderWins = 0, leaderKnown = 0;
  for (let s = 1; s <= N; s++) {
    const g = playGame(n, cfg, s * 7919 + n);
    wins[g.winner]++; rounds.push(g.round);
    if (g.endReason === 'cap') cap++; else last++;
    if (g.leaderAt8 >= 0) { leaderKnown++; if (g.leaderAt8 === g.winner) leaderWins++; }
  }
  rounds.sort((a, b) => a - b);
  const fair = 1 / n, se = Math.sqrt(fair * (1 - fair) / N) * 1.96;
  return {
    name, n, avgRounds: (rounds.reduce((a, b) => a + b) / N).toFixed(1), p90: rounds[Math.floor(N * 0.9)],
    seat1: (100 * wins[0] / N).toFixed(1), lastSeat: (100 * wins[n - 1] / N).toFixed(1),
    fair: (100 * fair).toFixed(1), ci: (100 * se).toFixed(1),
    capPct: (100 * cap / N).toFixed(0), leader8: leaderKnown ? (100 * leaderWins / leaderKnown).toFixed(0) : '-',
  };
}

const N = +process.argv[2] || 1500;
const variants = JSON.parse(process.argv[3] || 'null') || { 'Klasik': CLASSIC, 'Arena': ARENA };
const rows = [];
for (const n of [2, 4, 6]) for (const [name, cfg] of Object.entries(variants)) rows.push(run(name, typeof cfg === 'string' ? ARENA : cfg, n, N));
console.log('Oyun | N | ort.tur | p90 tur | 1.sıra % | son sıra % | adil % (±95%GA) | tur sınırıyla biten % | 8.turda lider kazandı %');
for (const r of rows) console.log(`${r.name} | ${r.n} | ${r.avgRounds} | ${r.p90} | ${r.seat1} | ${r.lastSeat} | ${r.fair}±${r.ci} | ${r.capPct} | ${r.leader8}`);

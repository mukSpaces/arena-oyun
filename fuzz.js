// Sunucusuz uçtan uca test: tüm oyuncular rastgele insan/bot karışımı, sahte zaman ile oynar.
const G = require('./game');
let fakeNow = Date.now(); const realNow = Date.now; Date.now = () => fakeNow;
const out = [];
for (const n of [2, 3, 4, 6]) for (let seed = 1; seed <= 15; seed++) {
  const g = G.mkGame(Array.from({ length: n }, (_, i) => 'P' + i), seed * 31 + n);
  let steps = 0, stuck = 0;
  while (!g.over && steps < 200000) {
    steps++; fakeNow += 500;
    // rastgele insan eylemleri
    const p = g.players[Math.floor(Math.random() * n)];
    if (p.alive && Math.random() < 0.3) { const types = ['roll', 'buy', 'pass', 'end', 'build', 'bid', 'propose', 'accept', 'decline'];
      const t = types[Math.floor(Math.random() * types.length)];
      const r = G.act(g, p.id, { type: t, tile: Math.floor(Math.random() * 32), amount: Math.floor(Math.random() * 200), to: Math.floor(Math.random() * n), give: [Math.floor(Math.random() * 32)], get: [Math.floor(Math.random() * 32)], giveCash: 20, getCash: 0 });
      if (r === undefined) throw new Error('act undefined'); }
    G.tick(g, i => i % 2 === 0); // tek indeksli oyuncular çevrimdışı
    for (const q of g.players) if (!Number.isFinite(q.cash)) throw new Error('NaN cash');
  }
  out.push(`${n}p seed${seed}: ${g.over ? 'bitti' : 'TAKILDI'} tur=${g.round} step=${steps} kazanan=${g.winner} (${g.endReason})`);
  if (!g.over) { console.log(out.join('\n')); console.log(g.step, g.turn, JSON.stringify(g.pending)); process.exit(1); }
}
console.log(out.slice(0, 6).join('\n') + `\n... ${out.length} oyun tamam, hepsi bitti`);

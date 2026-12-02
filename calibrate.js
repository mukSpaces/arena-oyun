// Kat bedeli kalibrasyonu: node calibrate.js (tam grup avantajı, oyuncu sayısına göre)
const E = require('./engine.js'); const N = 450; const GR = Object.keys(E.GROUPS);
function run(R0, nn) { let wins = 0, tot = 0, fl = 0; const per = {}; GR.forEach(k => per[k] = [0, 0]);
  for (let s = 1; s <= N * GR.length; s++) { const k = GR[s % GR.length]; let t0 = null;
    const g = E.playGame(nn, E.ARENA, s * 977 + 17, g => { g.roundHook = gg => { if (gg.round === R0 && t0 === null) { const p0 = gg.players[0]; let cost = 0; for (const i of E.GROUP_TILES[k]) { const o = gg.owner[i]; if (o === 0) continue; if (o >= 0) { gg.players[o].cash += E.BOARD[i].price; gg.houses += gg.level[i]; gg.level[i] = 0; } gg.owner[i] = 0; cost += E.BOARD[i].price; } p0.cash = Math.max(0, p0.cash - cost); t0 = 1; } }; });
    tot++; per[k][1]++; if (g.winner === 0) { wins++; per[k][0]++; } fl += E.GROUP_TILES[k].reduce((a, i) => a + g.level[i], 0); }
  return { avg: 100 * wins / tot, per: GR.map(k => Math.round(100 * per[k][0] / per[k][1])), fl: fl / tot }; }
console.log('Oyuncu sayısı ölçeklemesi sonrası: tam grup sahibinin kazanma % (adil) | A..F | grup katı');
for (const nn of [2, 3, 4, 5, 6]) for (const R of [5, 8, 12]) { const r = run(R, nn); console.log(`${nn} oyuncu tur ${String(R).padStart(2)} (adil %${String(Math.round(100 / nn)).padStart(2)}): %${r.avg.toFixed(0).padStart(2)} | ${r.per.join(' ')} | ${r.fl.toFixed(1)} kat | oran ${(r.avg / (100 / nn)).toFixed(2)}×`); }

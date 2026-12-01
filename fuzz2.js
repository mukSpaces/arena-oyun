const G = require('./game'); let fakeNow = Date.now(); Date.now = () => fakeNow;
for (const mode of ['hepsi bot', 'p0 çevrimdışı']) { const w = [0, 0]; 
  for (let s = 1; s <= 60; s++) { const g = G.mkGame(['A', 'B'], s * 17); let k = 0;
    while (!g.over && k++ < 100000) { fakeNow += 500; G.tick(g, i => mode === 'hepsi bot' ? false : i !== 0); }
    w[g.winner]++; }
  console.log(mode, w); }

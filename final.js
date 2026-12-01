const { ARENA, playGame } = require('./engine');
const N = 2000;
for (const n of [2,3,4,5,6]) { const wins = new Array(n).fill(0); let r=0, lw=0, lk=0, early=0;
  for (let s=1;s<=N;s++){ const g=playGame(n,ARENA,s*977+n); wins[g.winner]++; r+=g.round; if(g.leaderAt8>=0){lk++; if(g.leaderAt8===g.winner) lw++;} if(g.final===false) early++; }
  const fair=100/n, ci=1.96*Math.sqrt((1/n)*(1-1/n)/N)*100;
  console.log(`n=${n} ort.tur=${(r/N).toFixed(1)} | kazanma% sıraya göre: ${wins.map(w=>(100*w/N).toFixed(1)).join(' / ')} | adil ${fair.toFixed(1)}±${ci.toFixed(1)} | 8.tur lideri kazanır %${(100*lw/lk).toFixed(0)}`); }

'use strict';
// Arena kural motoru v0.1 — saf mantık, UI/ağ yok. Sunucu ve istemci aynı dosyayı kullanacak.

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- Tahta (32 kare) ----
const GROUPS = { A: [60, 60, 80], B: [100, 100, 120], C: [140, 140, 160], D: [180, 180, 200], E: [220, 220, 240], F: [260, 280, 300] };
const LAYOUT = ['GO', 'A0', 'A1', 'CH', 'S', 'B0', 'CH', 'B1', 'JAIL', 'B2', 'C0', 'TAX', 'C1', 'S', 'C2', 'CH',
  'PARK', 'D0', 'D1', 'CH', 'D2', 'S', 'E0', 'E1', 'GOTOJAIL', 'E2', 'TAX', 'F0', 'S', 'F1', 'CH', 'F2'];
const RENT_MULT = [0.08, 0.4, 1.1, 2.4, 3.4, 4.4]; // seviye 0..5 (5 = otel)
const r5 = x => Math.max(2, Math.round(x / 5) * 5);

function buildBoard() {
  const tiles = [];
  LAYOUT.forEach((t, i) => {
    if (/^[A-F][0-2]$/.test(t)) {
      const g = t[0], k = +t[1], price = GROUPS[g][k];
      const avg = GROUPS[g].reduce((a, b) => a + b) / 3;
      tiles.push({ i, type: 'prop', g, price, houseCost: r5(avg * 0.6), rent: RENT_MULT.map(m => r5(price * m)) });
    } else if (t === 'S') tiles.push({ i, type: 'station', price: 200, rent: [25, 50, 100, 200] });
    else tiles.push({ i, type: t.toLowerCase() });
  });
  return tiles;
}
const BOARD = buildBoard();
const GROUP_TILES = {};
BOARD.forEach(t => { if (t.type === 'prop') (GROUP_TILES[t.g] = GROUP_TILES[t.g] || []).push(t.i); });
const STATIONS = BOARD.filter(t => t.type === 'station').map(t => t.i);

// ---- Varsayılan kural seti ----
const ARENA = {
  startCash: 1000, salary: 150,
  lock: true,            // herkes 1 tur atana kadar satın alma yok
  auction: true,         // alınmayan arsa açık artırmaya gider
  jackpot: false,        // Serbest Park'ta para toplanır
  bankruptToCreditor: false,
  underdogBonus: 0.5,    // GO'dan geçen en düşük net değerli oyuncuya salary*bonus ekstra
  maintenance: 2,        // tur başı mülk başına bakım gideri
  finalRound: 28,        // Final Fazı: kiralar x2, her tur sonu en düşük net değer elenir
  finalRoundByN: { 2: 40, 3: 34, 4: 30, 5: 27, 6: 25 }, // hedef süre ~60-90 dk için oyuncu sayısına göre
  houseStock: 40,        // toplam ev seviyesi stoğu; biterse Final Fazı
  roundCap: 60,          // en yüksek net değer kazanır (emniyet sınırı)
  partial: 1.5,          // 2/3 grup kira çarpanı
  chainJail: true,
};
const CLASSIC = { ...ARENA, lock: false, auction: false, jackpot: true, bankruptToCreditor: true, underdogBonus: 0,
  maintenance: 0, finalRound: Infinity, houseStock: 32, roundCap: 400, partial: 1 };

const DECK = [
  { t: 'cash', v: 100 }, { t: 'cash', v: 60 }, { t: 'cash', v: -50 }, { t: 'cash', v: -80 },
  { t: 'go' }, { t: 'jail' }, { t: 'back3' }, { t: 'poorest', v: 120 }, { t: 'richest', v: 80 },
  { t: 'payall', v: 20 }, { t: 'collectall', v: 20 }, { t: 'cash', v: 40 },
];

const nm = p => p.name || ('Oyuncu' + (p.id + 1));
const say = (g, m) => { if (g.say) g.say(m); };

function newGame(n, cfg, seed) {
  const rand = rng(seed);
  const g = {
    cfg, rand, n, round: 1, final: false, parking: 0, open: !cfg.lock, houses: cfg.houseStock,
    owner: new Array(32).fill(-1), level: new Array(32).fill(0),
    players: [], deck: [], over: false, winner: -1, endReason: '', leaderAt8: -1,
  };
  for (let i = 0; i < n; i++) g.players.push({ id: i, cash: cfg.startCash, pos: 0, alive: true, jail: 0, lapped: false, ghost: false });
  g.deck = shuffle(DECK.slice(), rand);
  return g;
}
function shuffle(a, rand) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function netWorth(g, p) {
  let w = p.cash;
  for (const t of BOARD) if (g.owner[t.i] === p.id) w += t.price + (t.houseCost || 0) * g.level[t.i] * 0.5;
  return w;
}
function ownedBy(g, id) { return BOARD.filter(t => g.owner[t.i] === id); }
function hasGroup(g, id, grp) { return GROUP_TILES[grp].every(i => g.owner[i] === id); }
function countGroup(g, id, grp) { return GROUP_TILES[grp].filter(i => g.owner[i] === id).length; }

function rentOf(g, t) {
  const o = g.owner[t.i];
  let r;
  if (t.type === 'station') r = t.rent[STATIONS.filter(i => g.owner[i] === o).length - 1];
  else if (g.level[t.i] > 0) r = t.rent[g.level[t.i]];
  else {
    const c = countGroup(g, o, t.g);
    const size = GROUP_TILES[t.g].length;
    r = t.rent[0] * (c === size ? 2 : (c === 2 && size === 3) ? g.cfg.partial : 1);
  }
  if (g.final) r *= 2;
  return Math.round(r);
}

// borç ödeme: nakit yetmezse ev sat, sonra mülk bankaya yarı fiyata
function raise(g, p, need) {
  while (p.cash < need) {
    const withH = ownedBy(g, p.id).filter(t => g.level[t.i] > 0).sort((a, b) => g.level[b.i] - g.level[a.i]);
    if (withH.length) { const t = withH[0]; g.level[t.i]--; g.houses++; p.cash += Math.floor(t.houseCost / 2); continue; }
    const props = ownedBy(g, p.id).sort((a, b) => a.price - b.price);
    if (!props.length) return false;
    const t = props[0]; g.owner[t.i] = -1; p.cash += Math.floor(t.price / 2);
  }
  return true;
}
function bankrupt(g, p, creditor) {
  say(g, `${nm(p)} elendi`);
  p.alive = false; p.ghost = true;
  const props = ownedBy(g, p.id);
  for (const t of props) {
    if (creditor != null && g.cfg.bankruptToCreditor) g.owner[t.i] = creditor.id;
    else g.owner[t.i] = -1;
    g.houses += g.level[t.i]; g.level[t.i] = 0;
  }
  if (creditor && p.cash > 0) creditor.cash += p.cash;
  p.cash = 0;
  checkEnd(g);
}
function pay(g, p, amt, to) { // to: oyuncu ya da null (banka)
  if (p.cash < amt && !raise(g, p, amt)) {
    if (to) to.cash += Math.max(p.cash, 0);
    p.cash = 0; bankrupt(g, p, to); return false;
  }
  p.cash -= amt; if (to) to.cash += amt; return true;
}

// ---- Bot karar fonksiyonları ----
const RESERVE = 150;
function botValue(g, p, t) { // mülk için azami teklif
  let v = t.price * 0.95;
  if (t.type === 'prop') {
    const c = countGroup(g, p.id, t.g);
    if (c === 2) v = t.price * 1.6; else if (c === 1) v = t.price * 1.1;
    else if (GROUP_TILES[t.g].some(i => g.owner[i] !== -1 && g.owner[i] !== p.id)) v = t.price * 0.8;
  } else v = t.price * (0.9 + 0.1 * STATIONS.filter(i => g.owner[i] === p.id).length);
  return Math.floor(v);
}
function botBuyWants(g, p, t) {
  if (p.cash - t.price < RESERVE) {
    if (!(t.type === 'prop' && countGroup(g, p.id, t.g) === 2 && p.cash >= t.price)) return false;
  }
  return true;
}
function runAuction(g, t) {
  const bids = g.players.filter(x => x.alive).map(x => ({ p: x, b: Math.min(botValue(g, x, t), x.cash - 20) })).filter(x => x.b >= 10);
  if (!bids.length) return;
  bids.sort((a, b) => b.b - a.b || g.rand() - 0.5);
  const price = Math.max(10, Math.min(bids[0].b, (bids[1] ? bids[1].b + 10 : 10)));
  bids[0].p.cash -= price; g.owner[t.i] = bids[0].p.id;
}
function botBuild(g, p) {
  let progress = true;
  while (progress) {
    progress = false;
    for (const grp of Object.keys(GROUPS)) {
      if (!hasGroup(g, p.id, grp)) continue;
      const tiles = GROUP_TILES[grp].map(i => BOARD[i]).sort((a, b) => g.level[a.i] - g.level[b.i]);
      const t = tiles[0];
      if (g.level[t.i] >= 5 || g.houses <= 0 || p.cash - t.houseCost < RESERVE) continue;
      g.level[t.i]++; g.houses--; p.cash -= t.houseCost; progress = true;
      if (g.houses <= 0 && g.cfg.houseStock < 1e6 && g.cfg.finalRound !== Infinity) g.final = true;
    }
  }
}

// ---- Hareket ----
function moveTo(g, p, pos, passGo = true) {
  const old = p.pos; p.pos = ((pos % 32) + 32) % 32;
  if (passGo && p.pos < old || (passGo && p.pos === 0 && old !== 0)) passedGo(g, p);
}
function passedGo(g, p) {
  p.cash += g.cfg.salary; say(g, `${nm(p)} Başlangıç'tan geçti +${g.cfg.salary}₺`);
  if (!p.lapped) { p.lapped = true; if (g.players.filter(x => x.alive).every(x => x.lapped)) g.open = true; }
  if (g.cfg.underdogBonus > 0 && g.open) {
    const alive = g.players.filter(x => x.alive);
    const low = alive.reduce((m, x) => netWorth(g, x) < netWorth(g, m) ? x : m);
    if (low.id === p.id && alive.length > 2) { const b = Math.round(g.cfg.salary * g.cfg.underdogBonus); p.cash += b; say(g, `${nm(p)} geri dönüş bonusu +${b}₺`); }
  }
}
function toJail(g, p) { p.pos = 8; p.jail = 1; }

function landOn(g, p, depth = 0) {
  const t = BOARD[p.pos];
  switch (t.type) {
    case 'prop': case 'station': {
      const o = g.owner[t.i];
      if (o === -1) {
        if (!g.open) return;
        if (g.interactive) { g.pending = { type: 'buy', tile: t.i, who: p.id }; return; }
        if (botBuyWants(g, p, t)) { p.cash -= t.price; g.owner[t.i] = p.id; }
        else if (g.cfg.auction) runAuction(g, t);
      } else if (o !== p.id) { const rt = rentOf(g, t); say(g, `${nm(p)} → ${nm(g.players[o])}: kira ${rt}₺`); pay(g, p, rt, g.players[o]); }
      return;
    }
    case 'tax': { const a = 100; say(g, `${nm(p)} vergi ödedi: ${a}₺`); if (g.cfg.jackpot) g.parking += a; pay(g, p, a, null); return; }
    case 'park': if (g.cfg.jackpot && g.parking) { p.cash += g.parking; g.parking = 0; } return;
    case 'gotojail': say(g, `${nm(p)} hapse girdi`); toJail(g, p); return;
    case 'ch': {
      if (!g.deck.length) g.deck = shuffle(DECK.slice(), g.rand);
      const c = g.deck.pop(), alive = g.players.filter(x => x.alive);
      const CT = { cash: c.v >= 0 ? `+${c.v}₺ kazandı` : `${-c.v}₺ ödedi`, go: 'Başlangıç\'a gitti', jail: 'hapse girdi', back3: '3 kare geri gitti',
        poorest: `en düşük net değerli oyuncu +${c.v}₺ aldı`, richest: `en zengin oyuncu ${c.v}₺ ödedi`, payall: `herkese ${c.v}₺ ödedi`, collectall: `herkesten ${c.v}₺ aldı` };
      say(g, `Şans (${nm(p)}): ${CT[c.t]}`);
      if (c.t === 'cash') { if (c.v >= 0) p.cash += c.v; else pay(g, p, -c.v, null); }
      else if (c.t === 'go') { moveTo(g, p, 0); }
      else if (c.t === 'jail') toJail(g, p);
      else if (c.t === 'back3') { p.pos = (p.pos + 29) % 32; if (depth < 2) landOn(g, p, depth + 1); }
      else if (c.t === 'poorest') { const low = alive.reduce((m, x) => netWorth(g, x) < netWorth(g, m) ? x : m); low.cash += c.v; }
      else if (c.t === 'richest') { const hi = alive.reduce((m, x) => netWorth(g, x) > netWorth(g, m) ? x : m); pay(g, hi, c.v, null); }
      else if (c.t === 'payall') { for (const x of alive) if (x !== p && p.alive) pay(g, p, c.v, x); }
      else if (c.t === 'collectall') { for (const x of alive) if (x !== p && x.alive && p.alive) pay(g, x, c.v, p); }
      return;
    }
  }
}

function takeTurn(g, p) {
  if (g.cfg.maintenance && g.open) { const n = ownedBy(g, p.id).length; if (n && !pay(g, p, n * g.cfg.maintenance, null)) return; }
  botBuild(g, p);
  let doubles = 0;
  for (;;) {
    const d1 = 1 + Math.floor(g.rand() * 6), d2 = 1 + Math.floor(g.rand() * 6);
    const dbl = d1 === d2;
    if (p.jail) {
      if (dbl) p.jail = 0;
      else if (p.jail >= 3) { if (!pay(g, p, 50, null)) return; p.jail = 0; }
      else { p.jail++; return; }
    }
    if (dbl) doubles++; else doubles = 0;
    if (doubles === 3) { toJail(g, p); return; }
    moveTo(g, p, p.pos + d1 + d2);
    landOn(g, p);
    if (!p.alive || g.over) return;
    if (!dbl || p.jail) return;
  }
}

function checkEnd(g) {
  const alive = g.players.filter(x => x.alive);
  if (alive.length === 1 && !g.over) { g.over = true; g.winner = alive[0].id; g.endReason = 'last'; }
}

function endRound(g) {
  if (g.round === 8) { // snowball ölçümü
    const alive = g.players.filter(x => x.alive);
    g.leaderAt8 = alive.reduce((m, x) => netWorth(g, x) > netWorth(g, m) ? x : m).id;
  }
  const fr = (g.cfg.finalRoundByN && g.cfg.finalRoundByN[g.n]) || g.cfg.finalRound;
  if (!g.final && g.round >= fr) g.final = true;
  if (g.final) {
    const alive = g.players.filter(x => x.alive);
    if (alive.length > 1) {
      const low = alive.reduce((m, x) => netWorth(g, x) < netWorth(g, m) ? x : m);
      say(g, 'Final Fazı: en düşük net değer elendi');
      bankrupt(g, low, null); // elenen mülkleri bankaya döner
    }
  }
  g.round++;
  if (!g.over && g.round > g.cfg.roundCap) {
    const alive = g.players.filter(x => x.alive);
    g.winner = alive.reduce((m, x) => netWorth(g, x) > netWorth(g, m) ? x : m).id;
    g.over = true; g.endReason = 'cap';
  }
}

function playGame(n, cfg, seed) {
  const g = newGame(n, cfg, seed);
  while (!g.over) {
    for (const p of g.players) {
      if (!p.alive) continue;
      takeTurn(g, p);
      if (g.over) break;
    }
    if (!g.over) endRound(g);
  }
  return g;
}

module.exports = { ARENA, CLASSIC, BOARD, GROUPS, GROUP_TILES, STATIONS, playGame, newGame, netWorth, ownedBy, hasGroup, countGroup, rentOf,
  moveTo, landOn, pay, endRound, botValue, botBuyWants, toJail, nm, say, RESERVE };

'use strict';
// Etkileşimli oyun denetleyicisi: sıra akışı, zamanlayıcılar, açık artırma, takas, inşaat.
const E = require('./engine');
const { BOARD, GROUP_TILES } = E;

// Adana mahalleleri. Nüfusa göre fiyat: en kalabalık mahalleler en pahalı grupta (F), en az kalabalık E→A.
// Kaynaklı sıra (haber/TÜİK ADNKS): Yeşilyurt 67.491 > Toros 62.130 > Huzurevleri 60.590 > Gülbahçesi 49.397 > Yurt 44.250 > Güzelyalı 42.399 > Gürselpaşa 38.622.
// Diğer 10 mahallenin nüfus sırası DOĞRULANMADI; yaklaşık yerleşim, düzenlemek için bu listeyi değiştir.
const NAMES = ['Başlangıç', '19 Mayıs', 'Akdam', 'Şans', 'Metro', 'Tepebağ', 'Şans', 'Beyazevler', 'Hapis',
  'Sarıyakup', 'Cemalpaşa', 'Vergi', 'Reşatbey', 'Tren Garı', 'Belediye Evleri', 'Şans',
  'Serbest Park', 'Yeşilevler', 'Kurtuluş', 'Şans', 'Gürselpaşa', 'Otogar', 'Güzelyalı', 'Yurt', 'Hapse Git',
  'Gülbahçesi', 'Vergi', 'Huzurevleri', 'Havalimanı', 'Toros', 'Şans', 'Yeşilyurt'];
const COLORS = ['#e5484d', '#3b82f6', '#22a05b', '#f5a400', '#8b5cf6', '#ec6a1e'];
const AVATARS = ['🦊', '🐼', '🐯', '🐸', '🦄', '🐙'];
const T = { turn: 40000, auction: 20000, trade: 30000, botDelay: 1800 };

function mkGame(names, seed) {
  const g = E.newGame(names.length, E.ARENA, seed);
  g.interactive = true; g.logs = [];
  g.say = m => { g.logs.push(m); if (g.logs.length > 60) g.logs.shift(); };
  names.forEach((n, i) => { g.players[i].name = n; g.players[i].afk = 0; });
  g.turn = 0; g.step = 'start'; g.doubles = 0; g.lastRoll = null; g.pending = null; g.trade = null; g.lastDbl = false;
  g.finalAt = E.ARENA.finalRoundByN[names.length] || E.ARENA.finalRound;
  g.mark = Date.now();
  startTurn(g);
  return g;
}
const cur = g => g.players[g.turn];
const touch = (g, ms) => { g.deadline = Date.now() + ms; g.mark = Date.now(); };

function startTurn(g) {
  const p = cur(g);
  g.step = 'start'; g.doubles = 0; g.pending = null; g.lastDbl = false;
  g.say(`— ${p.name} sırası —`);
  touch(g, T.turn);
  if (g.cfg.maintenance && g.open) {
    const n = E.ownedBy(g, p.id).length;
    if (n) { E.pay(g, p, n * g.cfg.maintenance, null); if (!p.alive) advance(g); }
  }
}
function advance(g) {
  if (g.over) return;
  let idx = g.turn, wrapped = false;
  do { idx = (idx + 1) % g.n; if (idx <= g.turn) wrapped = true; } while (!g.players[idx].alive);
  if (wrapped) {
    E.endRound(g); if (g.over) return;
    while (!g.players[idx].alive) idx = (idx + 1) % g.n; // final elemesi bir sonraki oyuncuyu elediyse
  }
  g.turn = idx; startTurn(g);
}

function afterLand(g) {
  const p = cur(g);
  if (g.over) return;
  if (!p.alive) return advance(g);
  if (g.pending) { touch(g, g.pending.type === 'auction' ? T.auction : T.turn); return; }
  if (g.lastDbl && !p.jail && g.doubles < 3) { g.step = 'start'; g.say(`${p.name} çift attı, tekrar atıyor`); }
  else g.step = 'rolled';
  touch(g, T.turn);
}

function move(g, p, sum) {
  E.moveTo(g, p, p.pos + sum);
  E.landOn(g, p);
}

// ---- Eylemler ----
function act(g, pid, a) {
  if (g.over) return err('Oyun bitti');
  const p = g.players[pid]; if (!p || !p.alive) return err('Elenmiş oyuncu');
  p.afk = 0;
  const fn = ACTIONS[a.type]; if (!fn) return err('Bilinmeyen eylem');
  return fn(g, p, a) || { ok: true };
}
const err = m => ({ ok: false, error: m });
const myTurn = (g, p) => g.turn === p.id;

const ACTIONS = {
  roll(g, p) {
    if (!myTurn(g, p) || g.step !== 'start' || g.pending) return err('Şimdi zar atamazsın');
    const d1 = 1 + Math.floor(g.rand() * 6), d2 = 1 + Math.floor(g.rand() * 6), dbl = d1 === d2;
    g.lastRoll = [d1, d2]; g.lastDbl = dbl;
    g.say(`${p.name} attı: ${d1}+${d2}`);
    if (p.jail) {
      if (dbl) { p.jail = 0; g.lastDbl = false; g.say(`${p.name} çift atıp hapisten çıktı`); }
      else if (p.jail >= 3) { if (!E.pay(g, p, 50, null)) return afterLand(g); p.jail = 0; g.lastDbl = false; g.say(`${p.name} 50₺ ödeyip çıktı`); }
      else { p.jail++; g.step = 'rolled'; touch(g, T.turn); return; }
    } else if (dbl) {
      g.doubles++;
      if (g.doubles === 3) { E.toJail(g, p); g.say(`${p.name} üç çift: hapis`); g.lastDbl = false; g.step = 'rolled'; touch(g, T.turn); return; }
    }
    move(g, p, d1 + d2); afterLand(g);
  },
  payjail(g, p) {
    if (!myTurn(g, p) || g.step !== 'start' || !p.jail) return err('Hapiste değilsin');
    if (p.cash < 50) return err('Yetersiz nakit');
    p.cash -= 50; p.jail = 0; g.say(`${p.name} 50₺ ödeyip çıktı`);
  },
  buy(g, p) {
    const pe = g.pending; if (!pe || pe.type !== 'buy' || pe.who !== p.id) return err('Satın alma yok');
    const t = BOARD[pe.tile];
    if (p.cash < t.price) return err('Yetersiz nakit');
    p.cash -= t.price; g.owner[t.i] = p.id; g.pending = null; g.say(`${p.name} ${NAMES[t.i]} aldı (${t.price}₺)`); afterLand(g);
  },
  pass(g, p) {
    const pe = g.pending; if (!pe || pe.type !== 'buy' || pe.who !== p.id) return err('Satın alma yok');
    g.say(`${p.name} ${NAMES[pe.tile]} almadı → açık artırma`);
    g.pending = { type: 'auction', tile: pe.tile, bids: {} }; touch(g, T.auction);
  },
  bid(g, p, a) {
    const pe = g.pending; if (!pe || pe.type !== 'auction') return err('Açık artırma yok');
    const b = Math.floor(+a.amount || 0);
    if (b < 0 || b > p.cash) return err('Geçersiz teklif');
    pe.bids[p.id] = b;
    if (g.players.filter(x => x.alive).every(x => pe.bids[x.id] !== undefined)) resolveAuction(g);
  },
  end(g, p) {
    if (!myTurn(g, p) || g.step !== 'rolled' || g.pending) return err('Turu şimdi bitiremezsin');
    advance(g);
  },
  build(g, p, a) {
    if (!myTurn(g, p) || g.pending || g.step === undefined) return err('Şimdi inşa edemezsin');
    const t = BOARD[a.tile]; if (!t || t.type !== 'prop' || g.owner[t.i] !== p.id || !E.hasGroup(g, p.id, t.g)) return err('Grup tamamlanmadı');
    const lv = GROUP_TILES[t.g].map(i => g.level[i]);
    if (g.level[t.i] > Math.min(...lv) || g.level[t.i] >= 5) return err('Eşit dağıtım kuralı');
    if (g.houses <= 0) return err('Ev stoğu bitti');
    if (p.cash < t.houseCost) return err('Yetersiz nakit');
    p.cash -= t.houseCost; g.level[t.i]++; g.houses--;
    g.say(`${p.name} ${NAMES[t.i]} geliştirdi (seviye ${g.level[t.i]})`);
    if (g.houses <= 0 && !g.final) { g.final = true; g.say('Ev stoğu bitti: FİNAL FAZI başladı (kiralar x2)'); }
  },
  sell(g, p, a) {
    if (!myTurn(g, p) || g.pending) return err('Şimdi satamazsın');
    const t = BOARD[a.tile]; if (!t || t.type !== 'prop' || g.owner[t.i] !== p.id || g.level[t.i] <= 0) return err('Satılamaz');
    const lv = GROUP_TILES[t.g].map(i => g.level[i]);
    if (g.level[t.i] < Math.max(...lv)) return err('Eşit dağıtım kuralı');
    g.level[t.i]--; g.houses++; p.cash += Math.floor(t.houseCost / 2);
  },
  propose(g, p, a) {
    if (g.trade || g.pending) return err('Meşgul');
    const to = g.players[a.to]; if (!to || !to.alive || to.id === p.id) return err('Geçersiz oyuncu');
    const tr = { from: p.id, to: to.id, give: (a.give || []).map(Number), get: (a.get || []).map(Number), giveCash: Math.max(0, Math.floor(+a.giveCash || 0)), getCash: Math.max(0, Math.floor(+a.getCash || 0)) };
    const e = checkTrade(g, tr); if (e) return err(e);
    if (!tr.give.length && !tr.get.length && !tr.giveCash && !tr.getCash) return err('Boş teklif');
    g.trade = tr; g.tradeDeadline = Date.now() + T.trade; g.tradeAt = Date.now();
    g.say(`${p.name} → ${to.name}: takas teklifi`);
  },
  accept(g, p) {
    const tr = g.trade; if (!tr || tr.to !== p.id) return err('Teklif yok');
    const e = checkTrade(g, tr); if (e) { g.trade = null; return err(e); }
    const a = g.players[tr.from], b = p;
    for (const i of tr.give) g.owner[i] = b.id;
    for (const i of tr.get) g.owner[i] = a.id;
    a.cash += tr.getCash - tr.giveCash; b.cash += tr.giveCash - tr.getCash;
    g.say(`Takas: ${a.name} ↔ ${b.name} tamamlandı`); g.trade = null;
  },
  decline(g, p) {
    const tr = g.trade; if (!tr || (tr.to !== p.id && tr.from !== p.id)) return err('Teklif yok');
    g.say(`Takas reddedildi/iptal`); g.trade = null;
  },
};

function checkTrade(g, tr) {
  const a = g.players[tr.from], b = g.players[tr.to];
  for (const i of tr.give) { const t = BOARD[i]; if (!t || g.owner[i] !== a.id) return 'Verilen mülk sana ait değil'; if (t.g && GROUP_TILES[t.g].some(j => g.level[j] > 0)) return 'Gelişmiş gruptaki mülk takas edilemez'; }
  for (const i of tr.get) { const t = BOARD[i]; if (!t || g.owner[i] !== b.id) return 'İstenen mülk karşı tarafa ait değil'; if (t.g && GROUP_TILES[t.g].some(j => g.level[j] > 0)) return 'Gelişmiş gruptaki mülk takas edilemez'; }
  if (tr.giveCash > a.cash) return 'Yetersiz nakit'; if (tr.getCash > b.cash) return 'Karşı tarafın nakdi yetersiz';
  return null;
}

function resolveAuction(g) {
  const pe = g.pending, t = BOARD[pe.tile];
  const bids = Object.entries(pe.bids).map(([id, b]) => ({ id: +id, b })).filter(x => x.b > 0 && g.players[x.id].alive && x.b <= g.players[x.id].cash);
  g.pending = null;
  if (!bids.length) g.say(`${NAMES[t.i]} için teklif yok, mülk bankada kaldı`);
  else {
    bids.sort((x, y) => y.b - x.b || g.rand() - 0.5);
    const reserve = Math.floor(t.price / 2);
    const price = Math.max(Math.min(reserve, bids[0].b), Math.min(bids[0].b, (bids[1] ? bids[1].b + 10 : 0)));
    const w = g.players[bids[0].id]; w.cash -= price; g.owner[t.i] = w.id;
    g.say(`${w.name} artırmayı kazandı: ${NAMES[t.i]} (${price}₺)`);
  }
  afterLand(g);
}

// ---- Zamanlayıcı / otomatik oynama ----
function autopilot(g, p, connected) { // true ise bot gibi hamle yap
  return !connected || p.afk >= 2;
}
function tick(g, isConn) {
  if (g.over) return false;
  const now = Date.now(); let changed = false;
  const botReady = ms => now - g.mark > ms;
  if (g.trade && now > g.tradeDeadline) { g.say('Takas teklifi zaman aşımı'); g.trade = null; changed = true; }
  const p = cur(g), auto = autopilot(g, p, isConn(p.id));
  const pe = g.pending;
  if (pe && pe.type === 'auction') {
    for (const x of g.players) if (x.alive && pe.bids[x.id] === undefined && (autopilot(g, x, isConn(x.id)) ? botReady(T.botDelay) : now > g.deadline)) {
      if (!autopilot(g, x, isConn(x.id))) x.afk++;
      pe.bids[x.id] = autopilot(g, x, isConn(x.id)) ? Math.max(0, Math.min(E.botValue(g, x, BOARD[pe.tile]), x.cash - 20)) : 0; changed = true;
    }
    if (g.players.filter(x => x.alive).every(x => pe.bids[x.id] !== undefined)) { resolveAuction(g); changed = true; }
    return changed;
  }
  if (g.trade) { // bot/ayrılmış hedef teklifi kısa sürede reddeder
    const tp = g.players[g.trade.to];
    if (autopilot(g, tp, isConn(tp.id)) && now - g.tradeAt > 1500) { g.say(`${tp.name} takas teklifini reddetti`); g.trade = null; changed = true; }
    return changed;
  }
  const expired = now > g.deadline;
  if (!(auto ? botReady(T.botDelay) : expired)) return changed;
  if (!auto) p.afk++;
  if (pe && pe.type === 'buy') {
    if (auto && E.botBuyWants(g, p, BOARD[pe.tile])) act(g, p.id, { type: 'buy' }); else act(g, p.id, { type: 'pass' });
  } else if (g.step === 'start') {
    if (auto) { // basit bot: gelişim + zar
      for (const grp of Object.keys(E.GROUPS)) if (E.hasGroup(g, p.id, grp)) for (let k = 0; k < 6 && p.cash >= E.RESERVE + 100; k++) act(g, p.id, { type: 'build', tile: GROUP_TILES[grp].slice().sort((a, b) => g.level[a] - g.level[b])[0] });
    }
    act(g, p.id, { type: 'roll' });
  } else if (g.step === 'rolled') advance(g);
  return true;
}

// ---- Görünüm ----
function view(g, you, conn) {
  return {
    now: Date.now(), deadline: g.deadline, round: g.round, finalAt: g.finalAt, final: g.final, open: g.open, houses: g.houses,
    turn: g.turn, step: g.step, pending: g.pending && { ...g.pending, bids: g.pending.bids && Object.fromEntries(Object.keys(g.pending.bids).map(k => [k, true])) },
    lastRoll: g.lastRoll, over: g.over, winner: g.winner, endReason: g.endReason, trade: g.trade, tradeDeadline: g.tradeDeadline, you,
    owner: g.owner, level: g.level, log: g.logs.slice(-14),
    board: BOARD.map(t => ({ i: t.i, type: t.type, g: t.g, price: t.price, houseCost: t.houseCost, rent: t.rent, name: NAMES[t.i] })),
    players: g.players.map((p, i) => ({ id: i, name: p.name, color: COLORS[i], av: AVATARS[i], cash: p.cash, pos: p.pos, alive: p.alive, jail: p.jail, nw: Math.round(E.netWorth(g, p)), lapped: p.lapped, online: conn(i), afk: p.afk >= 2 })),
  };
}

module.exports = { mkGame, act, tick, view, COLORS, AVATARS, NAMES };

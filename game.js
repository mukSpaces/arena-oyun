'use strict';
// Etkileşimli oyun denetleyicisi: sıra akışı, zamanlayıcılar, açık artırma, takas, kredi, inşaat, bot davranışı.
const E = require('./engine');
const { BOARD, GROUP_TILES } = E;

// Adana mahalleleri. Nüfusa göre fiyat: en kalabalık mahalleler en pahalı grupta (F).
// Kaynaklı sıra (haber/TÜİK ADNKS): Yeşilyurt 67.491 > Toros 62.130 > Huzurevleri 60.590 > Gülbahçesi 49.397 > Yurt 44.250 > Güzelyalı 42.399 > Gürselpaşa 38.622.
// Diğer 10 mahallenin nüfus sırası DOĞRULANMADI; yaklaşık yerleşim, düzenlemek için bu listeyi değiştir.
const NAMES = ['Başlangıç', '19 Mayıs', 'Akdam', 'Şans', 'Metro', 'Tepebağ', 'Şans', 'Beyazevler', 'Hapis',
  'Sarıyakup', 'Cemalpaşa', 'Vergi', 'Reşatbey', 'Tren Garı', 'Belediye Evleri', 'Şans',
  'Serbest Park', 'Yeşilevler', 'Kurtuluş', 'Şans', 'Gürselpaşa', 'Otogar', 'Güzelyalı', 'Yurt', 'Hapse Git',
  'Gülbahçesi', 'Vergi', 'Huzurevleri', 'Havalimanı', 'Toros', 'Şans', 'Yeşilyurt'];
const COLORS = ['#e5484d', '#3b82f6', '#22a05b', '#f5a400', '#8b5cf6', '#ec6a1e'];
const AVATARS = ['🦊', '🐼', '🐯', '🐸', '🦄', '🐙'];
const GROUP_LABEL = {};
for (const [grp, tiles] of Object.entries(GROUP_TILES)) GROUP_LABEL[grp] = NAMES[tiles.slice().sort((a, b) => BOARD[b].price - BOARD[a].price)[0]] + ' bölgesi';

function mkGame(names, seed, overrides, botFlags) {
  const cfg = { ...E.ARENA, ...(overrides || {}) };
  cfg.finalRoundByN = overrides && overrides.finalRound ? null : cfg.finalRoundByN;
  const g = E.newGame(names.length, cfg, seed);
  g.interactive = true; g.logs = [];
  g.say = m => { g.logs.push(m); if (g.logs.length > 80) g.logs.shift(); };
  g.tileName = i => NAMES[i]; g.groupLabel = grp => GROUP_LABEL[grp];
  g.T = { turn: cfg.turnSeconds * 1000, auction: 20000, trade: 30000, botDelay: 1800 };
  names.forEach((n, i) => { g.players[i].name = n; g.players[i].afk = 0; g.players[i].isBot = !!(botFlags && botFlags[i]); g.players[i].lastProp = 0; });
  g.turn = 0; g.step = 'start'; g.doubles = 0; g.lastRoll = null; g.rollId = 0; g.pending = null; g.trade = null; g.lastDbl = false;
  g.finalAt = E.finalRoundFor(cfg, names.length);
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
  touch(g, g.T.turn);
  if (!E.startOfTurn(g, p)) advance(g);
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
  if (g.pending) { touch(g, g.pending.type === 'auction' ? g.T.auction : g.T.turn); return; }
  if (g.lastDbl && !p.jail && g.doubles < 3) { g.step = 'start'; g.say(`${p.name} çift attı, tekrar atıyor`); }
  else g.step = 'rolled';
  touch(g, g.T.turn);
}
const err = m => ({ ok: false, error: m });
const myTurn = (g, p) => g.turn === p.id;

// ---- Eylemler ----
function act(g, pid, a) {
  if (g.over) return err('Oyun bitti');
  const p = g.players[pid]; if (!p || !p.alive) return err('Elenmiş oyuncu');
  p.afk = 0;
  const fn = ACTIONS[a.type]; if (!fn) return err('Bilinmeyen eylem');
  return fn(g, p, a) || { ok: true };
}

const ACTIONS = {
  roll(g, p) {
    if (!myTurn(g, p) || g.step !== 'start' || g.pending) return err('Şimdi zar atamazsın');
    const d1 = 1 + Math.floor(g.rand() * 6), d2 = 1 + Math.floor(g.rand() * 6), dbl = d1 === d2;
    g.lastRoll = [d1, d2]; g.rollId++; g.lastDbl = dbl;
    g.say(`${p.name} attı: ${d1}+${d2}`);
    if (p.jail) {
      if (dbl) { p.jail = 0; g.lastDbl = false; g.say(`${p.name} çift atıp hapisten çıktı`); }
      else if (p.jail >= 3) { if (!E.pay(g, p, 50, null, 'jail')) return afterLand(g); p.jail = 0; g.lastDbl = false; g.say(`${p.name} 50₺ ödeyip çıktı`); }
      else { p.jail++; g.step = 'rolled'; touch(g, g.T.turn); return; }
    } else if (dbl) {
      g.doubles++;
      if (g.doubles === 3) { E.toJail(g, p); g.say(`${p.name} üç çift: hapis`); E.banner(g, '👮', `${p.name} üç çift attı: hapis`, 'warn'); g.lastDbl = false; g.step = 'rolled'; touch(g, g.T.turn); return; }
    }
    E.moveTo(g, p, p.pos + d1 + d2); E.landOn(g, p); afterLand(g);
  },
  payjail(g, p) {
    if (!myTurn(g, p) || g.step !== 'start' || !p.jail) return err('Hapiste değilsin');
    if (p.cash < 50) return err('Yetersiz nakit');
    p.cash -= 50; p.jail = 0; E.fx(g, { k: 'm', p: p.id, amt: -50, w: 'jail' }); g.say(`${p.name} 50₺ ödeyip çıktı`);
  },
  buy(g, p) {
    const pe = g.pending; if (!pe || pe.type !== 'buy' || pe.who !== p.id) return err('Satın alma yok');
    const t = BOARD[pe.tile];
    if (p.cash < t.price) return err('Yetersiz nakit — bankadan kredi alabilirsin');
    p.cash -= t.price; g.owner[t.i] = p.id; g.pending = null;
    E.fx(g, { k: 'm', p: p.id, amt: -t.price, w: 'buy' }); E.fx(g, { k: 'buy', tile: t.i, p: p.id });
    g.say(`${p.name} ${NAMES[t.i]} aldı (${t.price}₺)`); E.banner(g, '🏠', `${p.name} ${NAMES[t.i]} mahallesini aldı · ${t.price}₺`, 'ok'); afterLand(g);
  },
  pass(g, p) {
    const pe = g.pending; if (!pe || pe.type !== 'buy' || pe.who !== p.id) return err('Satın alma yok');
    g.say(`${p.name} ${NAMES[pe.tile]} almadı → açık artırma`);
    E.banner(g, '🔨', `${NAMES[pe.tile]} açık artırmada!`, 'auction');
    E.startAuction(g, BOARD[pe.tile]); touch(g, g.T.auction);
  },
  bid(g, p, a) {
    const pe = g.pending; if (!pe || pe.type !== 'auction') return err('Açık artırma yok');
    if (pe.bids[p.id] !== undefined) return err('Teklifin zaten kilitli');
    const b = Math.floor(+a.amount || 0);
    if (b < 0 || b > p.cash) return err('Geçersiz teklif (nakdin yetmiyor)');
    if (b > 0 && !E.canOwn(g, p.id, BOARD[pe.tile])) return err('Erken oyun sınırı: bu gruptan 3. mülkü alamazsın');
    pe.bids[p.id] = b;
    if (E.alive(g).every(x => pe.bids[x.id] !== undefined)) resolveAuction(g);
  },
  pick(g, p, a) { // Şans kartı hedef seçimi
    const pe = g.pending; if (!pe || pe.type !== 'pick' || pe.who !== p.id) return err('Seçim yok');
    const opt = pe.options.find(o => String(o.v) === String(a.v)); if (!opt) return err('Geçersiz seçim');
    g.pending = null; E.applyPick(g, p, E.CARD[pe.card], opt.v); afterLand(g);
  },
  end(g, p) {
    if (!myTurn(g, p) || g.step !== 'rolled' || g.pending) return err('Turu şimdi bitiremezsin');
    advance(g);
  },
  build(g, p, a) {
    if (!myTurn(g, p) || g.pending) return err('Şimdi inşa edemezsin');
    const t = BOARD[a.tile]; if (!t || t.type !== 'prop' || g.owner[t.i] !== p.id || !E.hasGroup(g, p.id, t.g)) return err('Grup tamamlanmadı');
    if (g.cfg.buildPerTurn && p.built >= g.cfg.buildPerTurn) return err(`İnşaat izni: tur başına en fazla ${g.cfg.buildPerTurn}`);
    const lv = GROUP_TILES[t.g].map(i => g.level[i]);
    if (g.level[t.i] > Math.min(...lv) || g.level[t.i] >= 5) return err('Eşit dağıtım kuralı');
    if (g.houses <= 0) return err('Ev stoğu bitti');
    const cost = E.hc(g, t);
    if (p.cash < cost) return err(`Yetersiz nakit (kat bedeli ${cost}₺)`);
    p.cash -= cost; g.level[t.i]++; g.houses--; p.built++;
    E.fx(g, { k: 'm', p: p.id, amt: -cost, w: 'build' }); E.fx(g, { k: 'b', tile: t.i });
    g.say(`${p.name} ${NAMES[t.i]} geliştirdi (seviye ${g.level[t.i]})`);
    if (g.houses <= 0 && !g.final) { g.final = true; g.say('Ev stoğu bitti: FİNAL FAZI başladı (kiralar x2)'); E.banner(g, '⏱️', 'Ev stoğu bitti: FİNAL FAZI (kiralar ×2)', 'warn'); }
  },
  sell(g, p, a) {
    if (!myTurn(g, p) || g.pending) return err('Şimdi satamazsın');
    const t = BOARD[a.tile]; if (!t || t.type !== 'prop' || g.owner[t.i] !== p.id || g.level[t.i] <= 0) return err('Satılamaz');
    const lv = GROUP_TILES[t.g].map(i => g.level[i]);
    if (g.level[t.i] < Math.max(...lv)) return err('Eşit dağıtım kuralı');
    g.level[t.i]--; g.houses++; E.gain(g, p, Math.floor(E.hc(g, t) / 2), 'sell');
  },
  loan(g, p, a) {
    if (!g.cfg.loans) return err('Kredi kapalı');
    const amt = Math.floor(+a.amount || 0);
    if (amt < 50 || amt % 50) return err('Kredi 50₺ katları');
    if (p.debt + amt > g.cfg.maxDebt) return err(`En fazla ${g.cfg.maxDebt}₺ borçlanabilirsin`);
    p.debt += amt; E.gain(g, p, amt, 'loan'); g.say(`${p.name} bankadan ${amt}₺ kredi aldı`); E.banner(g, '🏦', `${p.name} ${amt}₺ kredi aldı (faiz %${g.cfg.loanRate}/tur)`, 'warn');
  },
  repay(g, p, a) {
    const amt = Math.min(Math.floor(+a.amount || 0), p.debt, p.cash);
    if (amt <= 0) return err('Ödenecek borç/nakit yok');
    p.cash -= amt; p.debt -= amt; E.fx(g, { k: 'm', p: p.id, amt: -amt, w: 'repay' }); g.say(`${p.name} ${amt}₺ borç ödedi`);
  },
  propose(g, p, a) {
    if (g.trade || g.pending) return err('Meşgul');
    const to = g.players[a.to]; if (!to || !to.alive || to.id === p.id) return err('Geçersiz oyuncu');
    const tr = { from: p.id, to: to.id, give: (a.give || []).map(Number), get: (a.get || []).map(Number), giveCash: Math.max(0, Math.floor(+a.giveCash || 0)), getCash: Math.max(0, Math.floor(+a.getCash || 0)) };
    const e = checkTrade(g, tr); if (e) return err(e);
    if (!tr.give.length && !tr.get.length && !tr.giveCash && !tr.getCash) return err('Boş teklif');
    tr.n = { [p.id]: 1, [to.id]: 0 }; // her taraf en fazla 2 teklif hakkına sahip
    g.trade = tr; g.tradeDeadline = Date.now() + g.T.trade; g.tradeAt = Date.now();
    g.say(`${p.name} → ${to.name}: takas teklifi`); E.banner(g, '🤝', `${p.name} → ${to.name}: takas teklifi`, 'trade');
  },
  counter(g, p, a) { // teklifi alan kişi kabul etmeden güncelleyip geri yollar (her taraf en fazla 2 teklif)
    const old = g.trade; if (!old || old.to !== p.id) return err('Teklif yok');
    const used = (old.n && old.n[p.id]) || 0; if (used >= 2) return err('Teklif hakkın bitti (en fazla 2): kabul ya da reddet');
    const other = g.players[old.from];
    const tr = { from: p.id, to: other.id, give: (a.give || []).map(Number), get: (a.get || []).map(Number), giveCash: Math.max(0, Math.floor(+a.giveCash || 0)), getCash: Math.max(0, Math.floor(+a.getCash || 0)), n: { ...old.n, [p.id]: used + 1 } };
    const e = checkTrade(g, tr); if (e) return err(e);
    if (!tr.give.length && !tr.get.length && !tr.giveCash && !tr.getCash) return err('Boş teklif');
    g.trade = tr; g.tradeDeadline = Date.now() + g.T.trade; g.tradeAt = Date.now();
    g.say(`${p.name} → ${other.name}: karşı teklif (${used + 1}/2)`); E.banner(g, '🤝', `${p.name} → ${other.name}: karşı teklif (${used + 1}/2)`, 'trade');
  },
  accept(g, p) {
    const tr = g.trade; if (!tr || tr.to !== p.id) return err('Teklif yok');
    const e = checkTrade(g, tr); if (e) { g.trade = null; return err(e); }
    const a = g.players[tr.from], b = p;
    for (const i of tr.give) g.owner[i] = b.id;
    for (const i of tr.get) g.owner[i] = a.id;
    a.cash += tr.getCash - tr.giveCash; b.cash += tr.giveCash - tr.getCash;
    if (tr.giveCash) { E.fx(g, { k: 'm', p: a.id, amt: -tr.giveCash, w: 'trade' }); E.fx(g, { k: 'm', p: b.id, amt: tr.giveCash, w: 'trade' }); }
    if (tr.getCash) { E.fx(g, { k: 'm', p: b.id, amt: -tr.getCash, w: 'trade' }); E.fx(g, { k: 'm', p: a.id, amt: tr.getCash, w: 'trade' }); }
    g.say(`Takas: ${a.name} ↔ ${b.name} tamamlandı`); E.banner(g, '🤝', `Takas tamamlandı: ${a.name} ↔ ${b.name}`, 'ok'); g.trade = null;
  },
  decline(g, p) {
    const tr = g.trade; if (!tr || (tr.to !== p.id && tr.from !== p.id)) return err('Teklif yok');
    g.say('Takas reddedildi/iptal'); g.trade = null;
  },
};

function earlyViolation(g, pid, tiles) { // ilk N turda 3 arsalık gruptan 3. arsa
  if (!g.cfg.earlyRounds || g.round > g.cfg.earlyRounds) return false;
  const by = {}; for (const i of tiles) { const t = BOARD[i]; if (t.type === 'prop') by[t.g] = (by[t.g] || 0) + 1; }
  return Object.entries(by).some(([grp, k]) => GROUP_TILES[grp].length >= 3 && E.countGroup(g, pid, grp) + k > 2);
}
function checkTrade(g, tr) {
  const a = g.players[tr.from], b = g.players[tr.to];
  const built = t => t.g && GROUP_TILES[t.g].some(j => g.level[j] > 0);
  for (const i of tr.give) { const t = BOARD[i]; if (!t || !t.price || g.owner[i] !== a.id) return 'Verilen mülk sana ait değil'; if (built(t)) return 'Gelişmiş gruptaki mülk takas edilemez'; }
  for (const i of tr.get) { const t = BOARD[i]; if (!t || !t.price || g.owner[i] !== b.id) return 'İstenen mülk karşı tarafa ait değil'; if (built(t)) return 'Gelişmiş gruptaki mülk takas edilemez'; }
  if (tr.giveCash > a.cash) return 'Yetersiz nakit'; if (tr.getCash > b.cash) return 'Karşı tarafın nakdi yetersiz';
  if (earlyViolation(g, b.id, tr.give)) return 'Erken oyun sınırı: alıcı aynı gruptan 3. mülkü alamaz';
  if (earlyViolation(g, a.id, tr.get)) return 'Erken oyun sınırı: aynı gruptan 3. mülkü alamazsın';
  return null;
}

function resolveAuction(g) {
  const pe = g.pending, t = BOARD[pe.tile];
  const bids = Object.entries(pe.bids).map(([id, b]) => ({ id: +id, b })).filter(x => x.b > 0 && g.players[x.id].alive && x.b <= g.players[x.id].cash && E.canOwn(g, x.id, t));
  g.pending = null;
  if (!bids.length) { g.say(`${NAMES[t.i]} için teklif yok, mülk bankada kaldı`); E.banner(g, '🔨', `${NAMES[t.i]}: teklif yok, banka'da kaldı`); }
  else {
    bids.sort((x, y) => y.b - x.b || g.rand() - 0.5);
    const reserve = Math.floor(t.price / 2);
    const price = Math.max(Math.min(reserve, bids[0].b), Math.min(bids[0].b, (bids[1] ? bids[1].b + 10 : 0)));
    const w = g.players[bids[0].id]; w.cash -= price; g.owner[t.i] = w.id;
    E.fx(g, { k: 'm', p: w.id, amt: -price, w: 'buy' }); E.fx(g, { k: 'buy', tile: t.i, p: w.id });
    g.say(`${w.name} artırmayı kazandı: ${NAMES[t.i]} (${price}₺)`); E.banner(g, '🔨', `${w.name} artırmayı kazandı: ${NAMES[t.i]} · ${price}₺`, 'auction');
  }
  afterLand(g);
}

// ---- Bot takas zekası ----
const sumPrice = ids => ids.reduce((s, i) => s + BOARD[i].price, 0);
function completes(g, pid, tiles) { // bu mülkler eklenince tamamlanan gruplar
  const out = new Set();
  for (const i of tiles) { const t = BOARD[i]; if (t.type === 'prop' && GROUP_TILES[t.g].every(j => g.owner[j] === pid || tiles.includes(j))) out.add(t.g); }
  return [...out];
}
function tradeNet(g, pid, tr) { // pid açısından net kazanç (liste değeri)
  const mine = pid === tr.from, gets = mine ? tr.get : tr.give, gives = mine ? tr.give : tr.get, other = mine ? tr.to : tr.from;
  const cashGet = mine ? tr.getCash : tr.giveCash, cashGive = mine ? tr.giveCash : tr.getCash;
  const gv = sumPrice(gets) + completes(g, pid, gets).reduce((s, grp) => s + 0.6 * sumPrice(GROUP_TILES[grp]), 0) + 0.08 * gets.length * 100;
  const cost = sumPrice(gives) + completes(g, other, gives).reduce((s, grp) => s + 0.6 * sumPrice(GROUP_TILES[grp]), 0);
  return { net: gv + cashGet - cost - cashGive, base: cost + cashGive };
}
function botPropose(g, p) {
  if (g.round < 3 || g.round - p.lastProp < 3 || g.rand() > 0.5) return;
  for (const grp of Object.keys(E.GROUPS)) {
    const tiles = GROUP_TILES[grp], size = tiles.length, mine = tiles.filter(i => g.owner[i] === p.id);
    if (size < 2 || mine.length !== size - 1) continue;
    const need = tiles.find(i => g.owner[i] !== p.id); const o = g.owner[need];
    if (o < 0 || !g.players[o].alive || g.players[o].isBot === undefined) continue;
    const offer = Math.round(BOARD[need].price * (1.3 + 0.4 * g.cfg.botAggro) / 10) * 10;
    if (p.cash < offer + E.reserve(g)) continue;
    p.lastProp = g.round;
    const r = ACTIONS.propose(g, p, { to: o, give: [], get: [need], giveCash: offer, getCash: 0 });
    if (!r) return;
  }
}

// ---- Zamanlayıcı / otomatik oynama ----
const autopilot = (g, p, connected) => p.isBot || !connected || p.afk >= 2;
function tick(g, isConn) {
  if (g.over) return false;
  const now = Date.now(); let changed = false;
  const botReady = ms => now - g.mark > ms;
  if (g.trade && now > g.tradeDeadline) { g.say('Takas teklifi zaman aşımı'); g.trade = null; changed = true; }
  const p = cur(g), auto = autopilot(g, p, isConn(p.id));
  const pe = g.pending;
  if (pe && pe.type === 'auction') {
    for (const x of g.players) if (x.alive && pe.bids[x.id] === undefined) {
      const ap = autopilot(g, x, isConn(x.id));
      if (ap ? botReady(g.T.botDelay) : now > g.deadline) {
        if (!ap) x.afk++;
        pe.bids[x.id] = ap ? Math.max(0, Math.min(E.botValue(g, x, BOARD[pe.tile]), x.cash - 20)) : 0; changed = true;
      }
    }
    if (E.alive(g).every(x => pe.bids[x.id] !== undefined)) { resolveAuction(g); changed = true; }
    return changed;
  }
  if (pe && pe.type === 'pick') { // hedef seçimi: bot/ayrılmış oyuncu hemen, insan süre dolunca otomatik seçer
    const who = g.players[pe.who], ap = autopilot(g, who, isConn(who.id));
    if (ap ? botReady(g.T.botDelay) : now > g.deadline) {
      if (!ap) who.afk++;
      const card = E.CARD[pe.card]; g.pending = null; E.applyPick(g, who, card, E.autoChoice(g, who, card, pe.options)); afterLand(g); return true;
    }
    return changed;
  }
  if (g.trade) { // bot/ayrılmış hedef teklifi değerlendirir
    const tp = g.players[g.trade.to];
    if (autopilot(g, tp, isConn(tp.id)) && now - g.tradeAt > 1500) {
      const { net, base } = tradeNet(g, tp.id, g.trade);
      const tr = g.trade;
      if (net >= 0.08 * base && net > 0) act(g, tp.id, { type: 'accept' });
      else {
        // bot: teklif makulse eksik farkı nakit olarak isteyip karşı teklif verir (hakkı varsa)
        const from = g.players[tr.from], extra = Math.ceil((0.08 * base - net) / 10) * 10 + 10;
        const can = tp.isBot && ((tr.n && tr.n[tp.id]) || 0) < 2 && extra > 0 && extra <= 0.5 * base && from.cash >= tr.giveCash + extra;
        if (can) act(g, tp.id, { type: 'counter', give: tr.get, get: tr.give, giveCash: tr.getCash, getCash: tr.giveCash + extra });
        if (!can || g.trade === tr) { g.say(`${tp.name} takas teklifini reddetti`); g.trade = null; }
      }
      changed = true;
    }
    return changed;
  }
  const expired = now > g.deadline;
  if (!(auto ? botReady(g.T.botDelay) : expired)) return changed;
  if (!auto) p.afk++;
  if (pe && pe.type === 'buy') {
    if (auto && E.botBuyWants(g, p, BOARD[pe.tile])) act(g, p.id, { type: 'buy' }); else act(g, p.id, { type: 'pass' });
  } else if (g.step === 'start') {
    if (auto) {
      if (p.debt && p.cash > p.debt + 250) act(g, p.id, { type: 'repay', amount: Math.min(p.debt, p.cash - 200) });
      for (const grp of Object.keys(E.GROUPS)) if (E.hasGroup(g, p.id, grp)) for (let k = 0; k < 6 && p.cash >= E.reserve(g) + 100; k++) act(g, p.id, { type: 'build', tile: GROUP_TILES[grp].slice().sort((a, b) => g.level[a] - g.level[b])[0] });
      if (p.isBot && !g.trade) { botPropose(g, p); if (g.trade) return true; }
    }
    act(g, p.id, { type: 'roll' });
  } else if (g.step === 'rolled') advance(g);
  return true;
}

// ---- Görünüm ----
const PUB = ['startCash', 'salary', 'lock', 'auction', 'underdogBonus', 'underdogEvery', 'underdogAmount', 'maintenance', 'maintMode', 'wealthTaxEvery', 'wealthTaxPct', 'eventEvery', 'earlyRounds', 'buildPerTurn', 'loans', 'loanRate', 'maxDebt', 'turnSeconds', 'houseStock', 'houseCostMul'];
const untilNext = (round, every) => every ? (Math.ceil((round + 0.0001) / every) * every - round) : null;
const p0 = (g, i) => g.players[i];
function view(g, you, conn) {
  const nws = g.players.map(p => Math.round(E.netWorth(g, p)));
  const players = g.players.map((p, i) => {
    const groups = {}; for (const t of BOARD) if (g.owner[t.i] === i) { const k = t.g || 'S'; groups[k] = (groups[k] || 0) + 1; }
    const propVal = BOARD.reduce((s, t) => s + (g.owner[t.i] === i ? t.price + E.hc(g, t) * g.level[t.i] * 0.5 : 0), 0);
    return { id: i, name: p.name, color: COLORS[i], av: AVATARS[i], cash: p.cash, pos: p.pos, alive: p.alive, jail: p.jail, nw: nws[i], lapped: p.lapped,
      online: conn(i), afk: p.afk >= 2, debt: p.debt, maint: p.alive && g.open ? E.maintOf(g, p) : 0, groups, propVal: Math.round(propVal), shield: !!p0(g, i).shield, taxfree: p0(g, i).taxfree || 0 };
  });
  const v = {
    now: Date.now(), deadline: g.deadline, round: g.round, finalAt: g.finalAt, final: g.final, open: g.open, houses: g.houses,
    turn: g.turn, step: g.step, pending: g.pending && { ...g.pending, bids: g.pending.bids && Object.fromEntries(Object.keys(g.pending.bids).map(k => [k, true])) },
    lastRoll: g.lastRoll, rollId: g.rollId, over: g.over, winner: g.winner, endReason: g.endReason, trade: g.trade, tradeDeadline: g.tradeDeadline, you,
    owner: g.owner, level: g.level, log: g.logs.slice(-30), events: g.events, banner: g.banner, fx: g.fx, labels: GROUP_LABEL,
    wealthIn: untilNext(g.round, g.cfg.wealthTaxEvery), eventIn: untilNext(g.round, g.cfg.eventEvery),
    cfg: Object.fromEntries(PUB.map(k => [k, g.cfg[k]])),
    deck: { cards: E.DECK.map(c => ({ id: c.id, ic: c.ic, name: c.name, desc: c.desc })), left: g.deck.reduce((m, c) => { m[c.id] = (m[c.id] || 0) + 1; return m; }, {}), total: E.DECK.length, remaining: g.deck.length, last: g.lastCard || null },
    board: BOARD.map(t => ({ i: t.i, type: t.type, g: t.g, price: t.price, houseCost: E.hc(g, t), rent: t.rent, name: NAMES[t.i] })), players,
  };
  if (g.over) {
    const order = players.map(p => p.id).sort((a, b) => nws[b] - nws[a]);
    const top = (f) => g.stats.reduce((m, s, i) => f(s) > f(g.stats[m]) ? i : m, 0);
    const w = g.winner, ws = g.stats[w];
    v.result = { order, hist: g.hist, rank: nws, stats: g.stats.map((s, i) => ({ ...s, props: BOARD.filter(t => g.owner[t.i] === i).length })),
      comeback: ws.worst > 1 ? { p: w, worst: ws.worst } : null, topCollector: top(s => s.rentIn), topPayer: top(s => s.rentOut) };
  }
  return v;
}

module.exports = { mkGame, act, tick, view, COLORS, AVATARS, NAMES, GROUP_LABEL };

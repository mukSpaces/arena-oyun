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
  g.moveId = 0; g.move = null; g.pre = [];
  g.say = m => { g.logs.push(m); if (g.logs.length > 80) g.logs.shift(); if (m.startsWith('— ')) return; // son hamle kutusu: zar atılınca yeni kayıt başlar
    const dst = g.move && !g.move.closed ? g.move.lines : g.pre; dst.push(m); if (dst.length > 14) dst.shift(); };
  g.tileName = i => NAMES[i]; g.groupLabel = grp => GROUP_LABEL[grp];
  g.T = { turn: cfg.turnSeconds * 1000, auction: 20000, trade: 30000, botDelay: 1800, debt: 60000 };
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
  if (g.move) g.move.closed = true; // önceki oyuncunun hamlesi ekranda kalır, yeni zar atılana kadar
  g.step = 'start'; g.doubles = 0; g.pending = null; g.lastDbl = false;
  g.say(`— ${p.name} sırası —`);
  touch(g, g.T.turn);
  if (!E.startOfTurn(g, p)) { advance(g); return; }
  activateDebt(g);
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
  activateDebt(g); if (g.debt) { g.flowWait = true; return; } // borç krizi çözülünce akış kaldığı yerden devam eder
  if (g.pending) { touch(g, g.pending.type === 'auction' ? g.T.auction : g.T.turn); return; }
  if (g.lastDbl && !p.jail && g.doubles < 3) { g.step = 'start'; g.say(`${p.name} çift attı, tekrar atıyor`); }
  else g.step = 'rolled';
  touch(g, g.T.turn);
}
const err = m => ({ ok: false, error: m });
const myTurn = (g, p) => g.turn === p.id;
const canSellNow = (g, p) => g.pending ? false : (g.debt ? g.debt.who === p.id : (myTurn(g, p) && !g.trade));

// ---- Eylemler ----
function act(g, pid, a) {
  if (g.over) return err('Oyun bitti');
  const p = g.players[pid]; if (!p || !p.alive) return err('Elenmiş oyuncu');
  p.afk = 0;
  const fn = ACTIONS[a.type]; if (!fn) return err('Bilinmeyen eylem');
  if (g.debt && !DEBT_OK.has(a.type)) return err('Borç krizi sürüyor: önce borç çözülmeli');
  const out = fn(g, p, a) || { ok: true };
  settleCheck(g);
  return out;
}
const DEBT_OK = new Set(['sellprop', 'sell', 'auctionprop', 'payprop', 'loan', 'emergency', 'concede', 'bid', 'repay', 'pick']);

// ---- Borç krizi: ödenemeyen borç için oyuncuya süre ve seçenek verilir ----
function payDebt(g, d) {
  const p = g.players[d.who], to = d.to >= 0 ? g.players[d.to] : null;
  if (d.amt > 0) { p.cash -= d.amt; E.fx(g, { k: 'm', p: p.id, amt: -d.amt, w: 'rent' }); if (to && to.alive) { to.cash += d.amt; E.fx(g, { k: 'm', p: to.id, amt: d.amt, w: 'rent' }); } g.say(`✅ ${p.name} borcunu ödedi: ${d.amt}₺ (${d.info})`); }
}
function activateDebt(g) {
  if (g.debt && !g.players[g.debt.who].alive) g.debt = null;
  while (!g.debt && g.debtQ.length) {
    const d = g.debtQ.shift(), p = g.players[d.who]; if (!p.alive) continue;
    if (p.cash >= d.amt) { payDebt(g, d); continue; } // bu arada nakit yetti
    g.debt = d; d.at = Date.now(); d.deadline = d.at + g.T.debt;
    g.say(`🚨 ${p.name} borç krizinde: ${d.amt}₺ (${d.info})`); E.banner(g, '🚨', `${p.name} borç krizinde: ${d.amt}₺ · ${d.info}`, 'bad');
  }
}
function abandonDebt(g, d, reason, info) { // iflas: kalan nakit alacaklıya, mülkler bankaya (ayar), oyuncunun diğer borçları silinir
  const p = g.players[d.who], to = d.to >= 0 && g.players[d.to].alive ? g.players[d.to] : null;
  g.debt = null; g.debtQ = g.debtQ.filter(x => x.who !== d.who);
  E.bankrupt(g, p, to, reason || 'concede', info || 'İflası kendin kabul ettin.');
}
function autoSettle(g, d, allowLoan) { // bot / süresi dolan oyuncu: (yalnız bot için kredi), sonra akıllı satış; ne yapıldığı açıkça yazılır
  const p = g.players[d.who]; let short = Math.max(0, d.amt - p.cash);
  if (allowLoan && short > 0 && g.cfg.loans) { const amt = Math.ceil(short / 50) * 50; if (amt + p.debt <= g.cfg.maxDebt) { p.debt += amt; E.gain(g, p, amt, 'loan'); g.say(`🏦 ${p.name} borç için ${amt}₺ kredi aldı`); short = 0; } }
  if (p.cash < d.amt) {
    const r = E.liquidate(g, p, d.amt);
    if (r.sold.length) { g.say(`💼 ${p.name} borcunu ödemek için sattı: ${r.sold.join(', ')} (+${r.proceeds}₺)`); E.banner(g, '💼', `${p.name} borç için sattı: ${r.sold.join(', ')} (+${r.proceeds}₺)`, 'warn'); }
    if (!r.ok) { g.say(`${p.name} borcu ödeyemedi: ${d.amt}₺ → iflas`); abandonDebt(g, d, 'debt', `${d.amt}₺ ${d.info} borcunu ödeyemedin. Tüm varlıkların satıldı${r.sold.length ? ' (' + r.sold.join(', ') + ')' : ''} ama ${d.amt - p.cash}₺ eksik kaldı.`); return; }
  }
}
function settleCheck(g) { // nakit yettiyse borcu öde, sıradaki borca geç, bekleyen akışı sürdür
  for (let k = 0; k < 20; k++) {
    activateDebt(g);
    if (g.debt && g.players[g.debt.who].cash >= g.debt.amt) { payDebt(g, g.debt); g.debt = null; continue; }
    break;
  }
  if (g.over || g.debt) return;
  if (!g.players[g.turn].alive) { advance(g); return; }
  if (g.flowWait) { g.flowWait = false; afterLand(g); } else if (!g.pending && g.deadline - Date.now() < 8000) touch(g, g.T.turn);
}

const ACTIONS = {
  roll(g, p) {
    if (!myTurn(g, p) || g.step !== 'start' || g.pending) return err('Şimdi zar atamazsın');
    const d1 = 1 + Math.floor(g.rand() * 6), d2 = 1 + Math.floor(g.rand() * 6), dbl = d1 === d2;
    g.lastRoll = [d1, d2]; g.rollId++; g.lastDbl = dbl;
    g.logs.push(`${p.name} attı: ${d1}+${d2}`);
    g.move = { id: ++g.moveId, by: p.id, dice: [d1, d2], lines: g.pre.slice(), closed: false }; g.pre = [];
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
    if (b > 0 && b < Math.floor(BOARD[pe.tile].price / 2)) return err(`En az taban fiyat: ${Math.floor(BOARD[pe.tile].price / 2)}₺ (ya da pas geç)`);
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
    if (g.houses <= 0 && !g.final && g.cfg.finalPhase) { g.final = true; g.say('Ev stoğu bitti: FİNAL FAZI başladı (kiralar x2)'); E.banner(g, '⏱️', 'Ev stoğu bitti: FİNAL FAZI (kiralar ×2)', 'warn'); }
  },
  sell(g, p, a) {
    if (!canSellNow(g, p)) return err('Şimdi satamazsın (kendi sıranda ve bekleyen işlem yokken)');
    const t = BOARD[a.tile]; if (!t || t.type !== 'prop' || g.owner[t.i] !== p.id || g.level[t.i] <= 0) return err('Satılamaz');
    const lv = GROUP_TILES[t.g].map(i => g.level[i]);
    if (g.level[t.i] < Math.max(...lv)) return err('Eşit dağıtım kuralı');
    g.level[t.i]--; g.houses++; E.gain(g, p, Math.floor(E.hc(g, t) / 2), 'sell');
  },
  sellprop(g, p, a) { // mülkü bankaya yarı fiyata sat
    if (!canSellNow(g, p)) return err('Şimdi satamazsın (kendi sıranda ve bekleyen işlem yokken)');
    const t = BOARD[a.tile]; if (!t || !t.price || g.owner[t.i] !== p.id) return err('Bu mülk senin değil');
    if (g.level[t.i] > 0) return err('Önce bu mülkün katlarını sat');
    const v = Math.floor(t.price / 2); g.owner[t.i] = -1; E.gain(g, p, v, 'sell');
    g.say(`${p.name} ${NAMES[t.i]} mülkünü bankaya sattı (+${v}₺)`); E.banner(g, '🏦', `${p.name} ${NAMES[t.i]} mülkünü bankaya sattı · +${v}₺`, 'warn');
  },
  auctionprop(g, p, a) { // mülkü açık artırmaya çıkar: gelir sende, taban = liste fiyatının yarısı
    if (!canSellNow(g, p)) return err('Şimdi ihaleye çıkaramazsın (kendi sıranda ve bekleyen işlem yokken)');
    const t = BOARD[a.tile]; if (!t || !t.price || g.owner[t.i] !== p.id) return err('Bu mülk senin değil');
    if (g.level[t.i] > 0) return err('Önce bu mülkün katlarını sat');
    g.say(`${p.name} ${NAMES[t.i]} mülkünü açık artırmaya çıkardı (taban ${Math.floor(t.price / 2)}₺)`); E.banner(g, '🔨', `${p.name} ${NAMES[t.i]} satıyor · taban ${Math.floor(t.price / 2)}₺`, 'auction');
    E.startAuction(g, t, { seller: p.id }); touch(g, g.T.auction);
  },
  payprop(g, p, a) { // alacaklı oyuncuya mülkle öde: mülk liste fiyatı üzerinden borçtan düşer
    const d = g.debt; if (!d || d.who !== p.id || g.pending) return err('Şimdi mülkle ödeyemezsin');
    if (d.to < 0) return err('Mülkle ödeme yalnızca bir oyuncuya olan borçta');
    const to = g.players[d.to]; if (!to.alive) return err('Alacaklı elendi');
    const t = BOARD[a.tile]; if (!t || !t.price || g.owner[t.i] !== p.id) return err('Bu mülk senin değil');
    if (g.level[t.i] > 0) return err('Önce bu mülkün katlarını sat');
    if (!E.canOwn(g, to.id, t)) return err('Alacaklı bu mülkü şu an alamaz (erken oyun sınırı)');
    g.owner[t.i] = to.id; d.amt -= t.price;
    g.say(`🤝 ${p.name} borcuna karşılık ${NAMES[t.i]} mülkünü ${to.name} kişisine verdi (${t.price}₺ değerinde)`);
    if (d.amt < 0) { const back = Math.min(-d.amt, to.cash); to.cash -= back; p.cash += back; d.amt = 0; if (back) g.say(`${to.name} para üstü olarak ${back}₺ geri ödedi`); }
  },
  emergency(g, p) { // bir kez, borç krizinde: limit dahilinde acil kredi
    const d = g.debt; if (!d || d.who !== p.id) return err('Borç krizinde değilsin');
    if (!g.cfg.emergencyLoan) return err('Acil kredi kapalı'); if (p.usedEmergency) return err('Acil krediyi zaten kullandın');
    const need = Math.max(0, d.amt - p.cash), amt = Math.ceil(need / 10) * 10;
    if (amt > g.cfg.emergencyLoan) return err(`Eksik ${need}₺, acil kredi limiti ${g.cfg.emergencyLoan}₺: önce varlık sat`);
    p.usedEmergency = true; p.debt += amt; E.gain(g, p, amt, 'loan'); g.say(`🚑 ${p.name} acil kredi aldı: ${amt}₺`); E.banner(g, '🚑', `${p.name} acil kredi aldı: ${amt}₺ (faiz işler)`, 'warn');
  },
  concede(g, p) { // iflası kabul et
    const d = g.debt; if (!d || d.who !== p.id) return err('Borç krizinde değilsin');
    g.say(`${p.name} iflasını ilan etti`); abandonDebt(g, d, 'concede', `İflası kendin kabul ettin (borç ${d.amt}₺, ${d.info}).`);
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
  const pe = g.pending, t = BOARD[pe.tile], reserve = Math.floor(t.price / 2), seller = pe.seller !== undefined ? g.players[pe.seller] : null;
  const bids = Object.entries(pe.bids).map(([id, b]) => ({ id: +id, b })).filter(x => x.b >= reserve && x.b > 0 && g.players[x.id].alive && x.b <= g.players[x.id].cash && E.canOwn(g, x.id, t));
  g.pending = null;
  if (!bids.length) { g.say(`${NAMES[t.i]} için taban fiyatı (${reserve}₺) geçen teklif yok, ${seller ? 'mülk satıcıda kaldı' : 'mülk bankada kaldı'}`); E.banner(g, '🔨', `${NAMES[t.i]}: teklif yok, ${seller ? seller.name + ' kişisinde' : "banka'da"} kaldı`); }
  else {
    bids.sort((x, y) => y.b - x.b || g.rand() - 0.5);
    const price = Math.max(reserve, Math.min(bids[0].b, (bids[1] ? bids[1].b + 10 : 0)));
    const w = g.players[bids[0].id]; w.cash -= price; g.owner[t.i] = w.id;
    E.fx(g, { k: 'm', p: w.id, amt: -price, w: 'buy' }); E.fx(g, { k: 'buy', tile: t.i, p: w.id });
    if (seller) { E.gain(g, seller, price, 'sell'); g.say(`${w.name}, ${NAMES[t.i]} mülkünü ${seller.name} kişisinden aldı (${price}₺)`); E.banner(g, '🔨', `${w.name} ${NAMES[t.i]} mülkünü aldı · ${price}₺ → ${seller.name}`, 'auction'); }
    else { g.say(`${w.name} artırmayı kazandı: ${NAMES[t.i]} (${price}₺)`); E.banner(g, '🔨', `${w.name} artırmayı kazandı: ${NAMES[t.i]} · ${price}₺`, 'auction'); }
  }
  if (seller) { touch(g, g.T.turn); } else afterLand(g); // satıcı ihalesi akışın parçası değil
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
  settleCheck(g);
  const botReady = ms => now - g.mark > ms;
  if (g.trade && now > g.tradeDeadline) { g.say('Takas teklifi zaman aşımı'); g.trade = null; changed = true; }
  const p = cur(g), auto = autopilot(g, p, isConn(p.id));
  const pe = g.pending;
  if (pe && pe.type === 'auction') {
    for (const x of g.players) if (x.alive && pe.bids[x.id] === undefined) {
      const ap = autopilot(g, x, isConn(x.id));
      if (ap ? botReady(g.T.botDelay) : now > g.deadline) { // ihalede teklif vermemek meşru bir tercih: "uyuyor" sayılmaz
        pe.bids[x.id] = ap ? Math.max(0, Math.min(E.botValue(g, x, BOARD[pe.tile]), x.cash - 20)) : 0; changed = true;
      }
    }
    if (E.alive(g).every(x => pe.bids[x.id] !== undefined)) { resolveAuction(g); changed = true; }
    return changed;
  }
  if (g.debt) { // borç krizi: bot/ayrılmış oyuncu hemen, insan süre dolunca otomatik çözülür
    const d = g.debt, who = g.players[d.who], conn = isConn(who.id);
    if (who.isBot) { if (now - d.at > g.T.botDelay) { autoSettle(g, d, true); settleCheck(g); return true; } return changed; }
    if (!conn) { if (now - d.at > 20000) { autoSettle(g, d, false); settleCheck(g); return true; } return changed; } // ayrılmış oyuncuya 20 sn dönme fırsatı
    if (now > d.deadline) { // bağlı insan: önce uyar ve ek süre ver, sonra otomatik çöz (afk sayacı bu kararı etkilemez)
      if (!d.extended) { d.extended = true; d.deadline = now + 30000; g.say(`⏰ ${who.name}: süre doldu, 30 sn ek süre verildi`); E.banner(g, '⏰', `${who.name}: borç için süre doldu, 30 sn ek süre`, 'warn'); return true; }
      autoSettle(g, d, false); settleCheck(g); return true;
    }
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
const PUB = ['startCash', 'salary', 'lock', 'auction', 'underdogBonus', 'underdogEvery', 'underdogAmount', 'maintenance', 'maintMode', 'wealthTaxEvery', 'wealthTaxPct', 'eventEvery', 'earlyRounds', 'buildPerTurn', 'loans', 'loanRate', 'maxDebt', 'turnSeconds', 'houseStock', 'houseCostMul', 'emergencyLoan', 'finalPhase'];
const untilNext = (round, every) => every ? (Math.ceil((round + 0.0001) / every) * every - round) : null;
const p0 = (g, i) => g.players[i];
function view(g, you, conn) {
  const nws = g.players.map(p => Math.round(E.netWorth(g, p)));
  const players = g.players.map((p, i) => {
    const groups = {}; for (const t of BOARD) if (g.owner[t.i] === i) { const k = t.g || 'S'; groups[k] = (groups[k] || 0) + 1; }
    const propVal = BOARD.reduce((s, t) => s + (g.owner[t.i] === i ? t.price + E.hc(g, t) * g.level[t.i] * 0.5 : 0), 0);
    return { id: i, name: p.name, color: COLORS[i], av: AVATARS[i], cash: p.cash, pos: p.pos, alive: p.alive, jail: p.jail, nw: nws[i], lapped: p.lapped,
      online: conn(i), afk: p.afk >= 2, debt: p.debt, maint: p.alive && g.open ? E.maintOf(g, p) : 0, groups, propVal: Math.round(propVal), shield: !!p0(g, i).shield, emerg: !p0(g, i).usedEmergency, taxfree: p0(g, i).taxfree || 0 };
  });
  const v = {
    now: Date.now(), deadline: g.deadline, round: g.round, finalAt: g.finalAt, final: g.final, open: g.open, houses: g.houses,
    turn: g.turn, step: g.step, pending: g.pending && { ...g.pending, bids: g.pending.bids && Object.fromEntries(Object.keys(g.pending.bids).map(k => [k, true])) },
    lastRoll: g.lastRoll, rollId: g.rollId, over: g.over, winner: g.winner, endReason: g.endReason, trade: g.trade, tradeDeadline: g.tradeDeadline, you,
    owner: g.owner, level: g.level, log: g.logs.slice(-30), events: g.events, banner: g.banner, fx: g.fx, labels: GROUP_LABEL,
    wealthIn: untilNext(g.round, g.cfg.wealthTaxEvery), eventIn: untilNext(g.round, g.cfg.eventEvery),
    elims: g.elims.slice(-4),
    debt: g.debt && { who: g.debt.who, amt: g.debt.amt, to: g.debt.to, info: g.debt.info, at: g.debt.at, deadline: g.debt.deadline }, debtQueue: g.debtQ.length,
    move: g.move && { id: g.move.id, by: g.move.by, dice: g.move.dice, lines: g.move.lines.slice(-6), closed: g.move.closed }, pre: g.pre.slice(-3),
    elimNext: g.final && !g.over && E.alive(g).length > 1 ? E.alive(g).reduce((m, x) => nws[x.id] < nws[m.id] ? x : m).id : -1,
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

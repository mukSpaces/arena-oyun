'use strict';
// Adana-Poly kural motoru v2 — saf mantık, UI/ağ yok. Simülasyon (botlar) ve canlı oyun aynı kuralları kullanır.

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
// Kira eğrisi: kira = fiyat × seviye çarpanı × (fiyat/170)^α. α>0 ise pahalı mahalleler orantısızca daha çok kazandırır.
let RENT_ALPHA = 0.7; // simülasyonla kalibre edildi (grup bazında kazanma farkını en aza indirir)
const rentTable = price => { const k = Math.pow(price / 170, RENT_ALPHA); return RENT_MULT.map(m => r5(price * m * k)); };

function buildBoard() {
  const tiles = [];
  LAYOUT.forEach((t, i) => {
    if (/^[A-F][0-2]$/.test(t)) {
      const g = t[0], k = +t[1], price = GROUPS[g][k];
      const avg = GROUPS[g].reduce((a, b) => a + b) / 3;
      tiles.push({ i, type: 'prop', g, price, houseCost: r5(price * 0.6), rent: rentTable(price) });
    } else if (t === 'S') tiles.push({ i, type: 'station', price: 200, rent: [25, 50, 100, 200] });
    else tiles.push({ i, type: t.toLowerCase() });
  });
  return tiles;
}
const BOARD = buildBoard();
const GROUP_TILES = {};
BOARD.forEach(t => { if (t.type === 'prop') (GROUP_TILES[t.g] = GROUP_TILES[t.g] || []).push(t.i); });
function setPricing(alpha) { RENT_ALPHA = alpha; for (const t of BOARD) if (t.type === 'prop') t.rent = rentTable(t.price); }
// Kat (ev/otel) bedeli: arsa fiyatı × oda ayarı (houseCostMul). Her arsa kendi fiyatına göre öder.
const hc = (g, t) => (t.type === 'prop' ? r5(t.price * g.cfg.houseCostMul * (g.cfg.startCash / 1000) * Math.pow((g.n - 1) / 3, g.cfg.houseOppExp)) : 0); // başlangıç parası ve rakip sayısıyla ölçeklenir (kira geliri ∝ rakip sayısı)
const STATIONS = BOARD.filter(t => t.type === 'station').map(t => t.i);

// ---- Varsayılan kural seti (oda kurulurken ayarlanabilir) ----
const ARENA = {
  startCash: 1000, salary: 150,
  lock: true,              // herkes 1 tur atana kadar satın alma yok
  auction: true,           // alınmayan arsa açık artırmaya gider
  jackpot: false,
  bankruptToCreditor: false,
  underdogBonus: 0.5,      // GO'dan geçen en düşük net değerli oyuncuya salary*bonus ekstra
  underdogEvery: 4,        // her N. tur sonunda en düşük net değerliye ekstra nakit (0 = kapalı)
  underdogAmount: 60,
  maintenance: 2,          // mülk başına tur başı bakım
  maintMode: 'progressive',// 'flat' | 'progressive' (net değer ortalamanın üstündeyse artar)
  wealthTaxEvery: 5,       // her N. tur sonunda lider net değerinin %X'ini bankaya öder (0 = kapalı)
  wealthTaxPct: 6,
  eventEvery: 3,           // her N. turda bir mahalle etkinliği (0 = kapalı)
  earlyRounds: 8,          // ilk N turda aynı gruptan 3. mülk alınamaz (0 = kapalı)
  buildPerTurn: 2,         // tur başına en fazla N inşaat (inşaat izni, 0 = sınırsız)
  loans: true, loanRate: 10, maxDebt: 400, // bankadan kredi (her kendi turunun başında %loanRate faiz)
  botAggro: 0.6,           // 0 pasif … 1 çok agresif
  turnSeconds: 40,
  finalPhase: false,       // Final Fazı: kiralar ×2, her tur en düşük net değerli elenir. Kapalıysa oyun son turun sonunda biter (en yüksek net değer kazanır)
  finalRound: 28, finalRoundByN: { 2: 40, 3: 34, 4: 30, 5: 27, 6: 25 }, lengthMul: 1,
  houseStock: 40, roundCap: 80, partial: 1.5,
  houseOppExp: 1,
  emergencyLoan: 300,      // borç krizinde bir kez alınabilen acil kredi (0 = kapalı)
  houseCostMul: 1.3,       // kat bedeli = arsa fiyatı × bu değer × (başlangıç parası/1000) × (rakip sayısı/3)
};
const CLASSIC = { ...ARENA, lock: false, auction: false, jackpot: true, bankruptToCreditor: true, underdogBonus: 0, underdogEvery: 0,
  maintenance: 0, wealthTaxEvery: 0, eventEvery: 0, earlyRounds: 0, buildPerTurn: 0, loans: false,
  finalRound: Infinity, finalRoundByN: null, houseStock: 32, roundCap: 400, partial: 1, houseCostMul: 0.6 };

// ---- Şans destesi: 20 kart (kalan kartlar oyunculara açık) ----
const DECK = [
  { id: 'c80', t: 'cash', v: 80, ic: '💰', name: 'Miras', desc: '+80₺ kazanırsın' },
  { id: 'c50', t: 'cash', v: 50, ic: '🎁', name: 'Prim', desc: '+50₺ kazanırsın' },
  { id: 'm40', t: 'cash', v: -40, ic: '🧾', name: 'Trafik cezası', desc: '40₺ ödersin' },
  { id: 'm60', t: 'cash', v: -60, ic: '🔧', name: 'Tamirat', desc: '60₺ ödersin' },
  { id: 'go', t: 'go', ic: '🏁', name: "Başlangıç'a git", desc: "Başlangıç'a ilerler, maaşın %60'ını alırsın" },
  { id: 'jail', t: 'jail', ic: '👮', name: 'Hapse git', desc: 'Doğruca hapse gidersin' },
  { id: 'back3', t: 'back3', ic: '↩️', name: '3 kare geri', desc: '3 kare geri gider, indiğin kareye göre davranırsın' },
  { id: 'poorest', t: 'poorest', v: 120, ic: '📈', name: 'Yardım fonu', desc: 'En düşük net değerli oyuncu +120₺ alır' },
  { id: 'richest', t: 'richest', v: 80, ic: '🏛️', name: 'Zenginlik vergisi', desc: 'En yüksek net değerli oyuncu 80₺ öder' },
  { id: 'payall', t: 'payall', v: 20, ic: '🍢', name: 'Kebap ısmarla', desc: 'Her oyuncuya 20₺ ödersin' },
  { id: 'collectall', t: 'collectall', v: 20, ic: '🎂', name: 'Doğum günü', desc: 'Her oyuncudan 20₺ alırsın' },
  { id: 'festival', t: 'festival', ic: '🎉', name: 'Mahalle festivali', desc: 'En çok mülkün olduğu grupta 2 tur kira ×1.5 (mülkün yoksa +50₺)' },
  { id: 'renewal', t: 'renewal', pick: 'group', ic: '🏗️', name: 'Kentsel dönüşüm ihbarı', desc: 'Seçtiğin rakip grubunda 2 tur kira ×0.6' },
  { id: 'shield', t: 'shield', ic: '🛡️', name: 'Sigorta', desc: 'Bir sonraki kira ödemen yarıya iner' },
  { id: 'taxfree', t: 'taxfree', ic: '📜', name: 'Vergi affı', desc: '2 tur bakım ve faiz ödemezsin' },
  { id: 'bargain', t: 'bargain', pick: 'tile', ic: '🔨', name: 'Fırsat ihalesi', desc: 'Bankadaki bir mülk için hemen açık artırma başlatırsın' },
  { id: 'metro', t: 'metro', pick: 'station', ic: '🚇', name: 'Metro bileti', desc: 'Seçtiğin istasyona gidersin, kira ödemezsin' },
  { id: 'donate', t: 'donate', v: 60, ic: '💝', name: 'Bağış gecesi', desc: 'En zengin oyuncu en düşük net değerliye 60₺ aktarır' },
  { id: 'audit', t: 'audit', ic: '🔍', name: 'Sürpriz denetim', desc: 'En çok mülkü olan oyuncu bakım bedelini bir kez daha öder' },
  { id: 'flood', t: 'flood', pick: 'group', ic: '⛈️', name: 'Sel', desc: 'Seçtiğin grup bu tur kira getirmez' },
];
const CARD = Object.fromEntries(DECK.map(c => [c.id, c]));
const EVENTS = [
  { type: 'festival', icon: '🎉', text: 'Festival: kiralar ×1.5' },
  { type: 'roadwork', icon: '🚧', text: 'Yol çalışması: düşenler 30₺ öder' },
  { type: 'renewal', icon: '🏗️', text: 'Kentsel dönüşüm: kiralar ×0.6' },
];

const nm = p => p.name || ('Oyuncu' + (p.id + 1));
const say = (g, m) => { if (g.say) g.say(m); };
const tn = (g, i) => (g.tileName ? g.tileName(i) : 'Kare ' + i);
const glabel = (g, grp) => (g.groupLabel ? g.groupLabel(grp) : grp);
const alive = g => g.players.filter(x => x.alive);
function fx(g, o) { o.id = ++g.fxId; g.fx.push(o); if (g.fx.length > 14) g.fx.shift(); }
function banner(g, icon, text, tone) { g.banner = { id: ++g.bannerId, icon, text, tone: tone || '' }; }
function shuffle(a, rand) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const finalRoundFor = (cfg, n) => (cfg.finalRoundByN && cfg.finalRoundByN[n]) ? Math.max(3, Math.round(cfg.finalRoundByN[n] * (cfg.lengthMul || 1))) : cfg.finalRound;

function newGame(n, cfg, seed) {
  const rand = rng(seed);
  const g = {
    cfg, rand, n, round: 1, final: false, parking: 0, open: !cfg.lock, houses: cfg.houseStock,
    owner: new Array(32).fill(-1), level: new Array(32).fill(0),
    players: [], deck: [], over: false, winner: -1, endReason: '', leaderAt8: -1,
    events: [], fx: [], fxId: 0, banner: null, bannerId: 0, hist: [], stats: [], debtQ: [], debt: null, elims: [],
  };
  for (let i = 0; i < n; i++) {
    g.players.push({ id: i, cash: cfg.startCash, pos: 0, alive: true, jail: 0, lapped: false, ghost: false, debt: 0, built: 0 });
    g.stats.push({ rentIn: 0, rentOut: 0, worst: 1 });
  }
  g.deck = shuffle(DECK.slice(), rand);
  return g;
}

function netWorth(g, p) {
  let w = p.cash - (p.debt || 0);
  for (const t of BOARD) if (g.owner[t.i] === p.id) w += t.price + hc(g, t) * g.level[t.i] * 0.5;
  return w;
}
const ownedBy = (g, id) => BOARD.filter(t => g.owner[t.i] === id);
const hasGroup = (g, id, grp) => GROUP_TILES[grp].every(i => g.owner[i] === id);
const countGroup = (g, id, grp) => GROUP_TILES[grp].filter(i => g.owner[i] === id).length;
const eventsOn = (g, grp) => g.events.filter(e => e.group === grp);

// Erken oyun sınırı: ilk N turda 3 arsalık bir gruptan 3. arsayı alamazsın
function canOwn(g, pid, t) {
  if (!g.cfg.earlyRounds || g.round > g.cfg.earlyRounds || t.type !== 'prop') return true;
  return !(GROUP_TILES[t.g].length >= 3 && countGroup(g, pid, t.g) >= 2);
}

function rentOf(g, t) {
  const o = g.owner[t.i];
  let r;
  if (t.type === 'station') r = t.rent[STATIONS.filter(i => g.owner[i] === o).length - 1];
  else {
    if (g.level[t.i] > 0) r = t.rent[g.level[t.i]];
    else {
      const c = countGroup(g, o, t.g), size = GROUP_TILES[t.g].length;
      r = t.rent[0] * (c === size ? 2 : (c === 2 && size === 3) ? g.cfg.partial : 1);
    }
    for (const e of eventsOn(g, t.g)) { if (e.type === 'festival') r *= 1.5; else if (e.type === 'renewal') r *= 0.6; else if (e.type === 'flood') r = 0; }
  }
  if (g.final) r *= 2;
  return Math.round(r);
}

// Progresif bakım: mülk sayısı × baz × (net değer / ortalama), 0.5x–2.5x
function maintOf(g, p) {
  const n = ownedBy(g, p.id).length, c = g.cfg;
  if (!n || !c.maintenance) return 0;
  let m = n * c.maintenance;
  if (c.maintMode === 'progressive') {
    const al = alive(g), avg = al.reduce((s, x) => s + netWorth(g, x), 0) / al.length;
    m *= Math.min(2.5, Math.max(0.5, avg > 0 ? netWorth(g, p) / avg : 1));
  }
  return Math.round(m);
}

// borç ödeme: nakit yetmezse ev sat, sonra mülk bankaya yarı fiyata
// borç ödeme: nakit yetmezse önce katlar, sonra en ucuz mülkler bankaya yarı fiyata satılır; satılanlar listelenir
function liquidate(g, p, need) {
  const sold = []; let proceeds = 0;
  while (p.cash < need) {
    const opts = ownedBy(g, p.id).map(t => (g.level[t.i] > 0 ? { t, floor: true, v: Math.floor(hc(g, t) / 2) } : { t, floor: false, v: Math.floor(t.price / 2) }));
    if (!opts.length) break;
    const short = need - p.cash, cover = opts.filter(o => o.v >= short).sort((a, b) => a.v - b.v)[0]; // eksiği tek başına kapatan en küçük varlık
    const o = cover || opts.sort((a, b) => b.v - a.v)[0];                                           // yoksa en büyüğü sat, tekrar dene
    if (o.floor) { g.level[o.t.i]--; g.houses++; sold.push(`${tn(g, o.t.i)} katı`); } else { g.owner[o.t.i] = -1; sold.push(tn(g, o.t.i)); }
    p.cash += o.v; proceeds += o.v;
  }
  return { ok: p.cash >= need, sold, proceeds };
}
const raise = (g, p, need) => liquidate(g, p, need).ok;
function bankrupt(g, p, creditor, reason, info) {
  g.elims.push({ p: p.id, reason: reason || 'debt', info: info || '', round: g.round, props: ownedBy(g, p.id).length, cash: p.cash, debt: p.debt || 0 });
  say(g, `${nm(p)} elendi`); banner(g, '☠️', `${nm(p)} elendi`, 'bad'); fx(g, { k: 'out', p: p.id });
  p.alive = false; p.ghost = true; p.debt = 0;
  for (const t of ownedBy(g, p.id)) {
    g.owner[t.i] = (creditor && g.cfg.bankruptToCreditor) ? creditor.id : -1;
    g.houses += g.level[t.i]; g.level[t.i] = 0;
  }
  if (creditor && p.cash > 0) creditor.cash += p.cash;
  p.cash = 0;
  checkEnd(g);
}
const DEBT_WHY = { rent: 'kira', tax: 'vergi', maint: 'bakım bedeli', interest: 'kredi faizi', card: 'Şans kartı', jail: 'hapis ücreti', event: 'yol çalışması', wealth: 'servet vergisi' };
function pay(g, p, amt, to, why, info) { // to: oyuncu ya da null (banka)
  amt = Math.round(amt);
  if (amt > 0 && p.cash < amt && g.interactive) { // canlı oyun: oyuncuya ödeme/satış kararı için süre ver (borç krizi)
    g.debtQ.push({ who: p.id, amt, to: to ? to.id : -1, why, info: info || DEBT_WHY[why] || 'borç' }); return true;
  }
  if (p.cash < amt && !raise(g, p, amt)) {
    const give = Math.max(p.cash, 0);
    if (to) to.cash += give;
    if (give) { fx(g, { k: 'm', p: p.id, amt: -give, w: why }); if (to) fx(g, { k: 'm', p: to.id, amt: give, w: why }); }
    p.cash = 0; bankrupt(g, p, to, 'debt', `${amt}₺ ${why ? (DEBT_WHY[why] || why) : 'borç'} ödenemedi ve tüm varlıkların satılmasına rağmen yetmedi.`); return false;
  }
  p.cash -= amt; if (to) to.cash += amt;
  if (amt) { fx(g, { k: 'm', p: p.id, amt: -amt, w: why }); if (to) fx(g, { k: 'm', p: to.id, amt, w: why }); }
  return true;
}
const gain = (g, p, amt, why) => { p.cash += amt; fx(g, { k: 'm', p: p.id, amt, w: why }); };

// ---- Bot karar fonksiyonları ----
const reserve = g => Math.round(150 * (1 - 0.6 * g.cfg.botAggro));
const RESERVE = 150;
function botValue(g, p, t) { // mülk için azami teklif
  const a = g.cfg.botAggro; let v;
  if (t.type === 'prop') {
    const c = countGroup(g, p.id, t.g), size = GROUP_TILES[t.g].length;
    if (c === size - 1) v = t.price * (1.5 + 0.5 * a); else if (c === 1) v = t.price * (1.05 + 0.15 * a);
    else if (GROUP_TILES[t.g].some(i => g.owner[i] !== -1 && g.owner[i] !== p.id)) v = t.price * (0.7 + 0.2 * a);
    else v = t.price * (0.9 + 0.2 * a);
  } else v = t.price * (0.85 + 0.1 * STATIONS.filter(i => g.owner[i] === p.id).length + 0.15 * a);
  return Math.floor(v);
}
function botBuyWants(g, p, t) {
  if (!canOwn(g, p.id, t)) return false;
  if (p.cash - t.price < reserve(g)) {
    const size = t.type === 'prop' ? GROUP_TILES[t.g].length : 0;
    if (!(t.type === 'prop' && countGroup(g, p.id, t.g) === size - 1 && p.cash >= t.price)) return false;
  }
  return true;
}
function runAuction(g, t) { // simülasyon: bot teklifleri
  const bids = alive(g).filter(x => canOwn(g, x.id, t)).map(x => ({ p: x, b: Math.min(botValue(g, x, t), x.cash - 20) })).filter(x => x.b >= 10);
  if (!bids.length) return;
  bids.sort((a, b) => b.b - a.b || g.rand() - 0.5);
  const price = Math.max(10, Math.min(bids[0].b, (bids[1] ? bids[1].b + 10 : 10)));
  bids[0].p.cash -= price; g.owner[t.i] = bids[0].p.id;
}
function startAuction(g, t, opts) { // canlı oyun: gizli teklif (opts.seller: oyuncu kendi mülkünü satıyorsa)
  g.pending = { type: 'auction', tile: t.i, bids: {}, minBid: Math.floor(t.price / 2) };
  if (opts && opts.seller !== undefined) { g.pending.seller = opts.seller; g.pending.bids[opts.seller] = 0; }
  for (const x of alive(g)) if (!canOwn(g, x.id, t)) g.pending.bids[x.id] = 0;
}
function botBuild(g, p) {
  let progress = true;
  while (progress) {
    progress = false;
    for (const grp of Object.keys(GROUPS)) {
      if (!hasGroup(g, p.id, grp)) continue;
      if (g.cfg.buildPerTurn && p.built >= g.cfg.buildPerTurn) return;
      const t = GROUP_TILES[grp].map(i => BOARD[i]).sort((a, b) => g.level[a.i] - g.level[b.i])[0];
      const cost = hc(g, t);
      if (g.level[t.i] >= 5 || g.houses <= 0 || p.cash - cost < reserve(g)) continue;
      g.level[t.i]++; g.houses--; p.cash -= cost; p.built++; progress = true;
      fx(g, { k: 'b', tile: t.i }); fx(g, { k: 'm', p: p.id, amt: -cost, w: 'build' });
      if (g.houses <= 0 && !g.final && g.cfg.finalPhase && g.cfg.finalRound !== Infinity) { g.final = true; say(g, 'Ev stoğu bitti: FİNAL FAZI'); banner(g, '⏱️', 'Ev stoğu bitti: FİNAL FAZI (kiralar ×2)', 'warn'); }
    }
  }
}

// ---- Hareket ----
function moveTo(g, p, pos, passGo = true) {
  const old = p.pos; p.pos = ((pos % 32) + 32) % 32;
  if (passGo && (p.pos < old || (p.pos === 0 && old !== 0))) passedGo(g, p);
}
function passedGo(g, p, frac = 1) {
  const sal = Math.round(g.cfg.salary * frac); gain(g, p, sal, 'salary'); say(g, `${nm(p)} Başlangıç'tan geçti +${sal}₺`);
  if (!p.lapped) { p.lapped = true; if (alive(g).every(x => x.lapped)) { g.open = true; banner(g, '🔓', 'Herkes 1 tur attı: satın alma açıldı!', 'ok'); } }
  if (frac === 1 && g.cfg.underdogBonus > 0 && g.open) {
    const al = alive(g), low = al.reduce((m, x) => netWorth(g, x) < netWorth(g, m) ? x : m);
    if (low.id === p.id && al.length > 2) { const b = Math.round(g.cfg.salary * g.cfg.underdogBonus); gain(g, p, b, 'bonus'); say(g, `${nm(p)} geri dönüş bonusu +${b}₺`); }
  }
}
function toJail(g, p) { p.pos = 8; p.jail = 1; fx(g, { k: 'jail', p: p.id }); }

function landOn(g, p, depth = 0) {
  const t = BOARD[p.pos]; if (g.landHook) g.landHook(p, t);
  switch (t.type) {
    case 'prop': case 'station': {
      if (t.type === 'prop') { // yol çalışması etkinliği
        const rw = eventsOn(g, t.g).find(e => e.type === 'roadwork');
        if (rw) { say(g, `🚧 ${nm(p)} yol çalışmasına denk geldi: 30₺`); if (!pay(g, p, 30, null, 'event', `${tn(g, t.i)} yol çalışması`)) return; }
      }
      const o = g.owner[t.i];
      if (o === -1) {
        if (!g.open) return;
        if (!canOwn(g, p.id, t)) {
          say(g, `${nm(p)} erken oyun sınırı: ${tn(g, t.i)} alınamaz → açık artırma`);
          if (g.cfg.auction) { if (g.interactive) startAuction(g, t); else runAuction(g, t); }
          return;
        }
        if (g.interactive) { g.pending = { type: 'buy', tile: t.i, who: p.id }; return; }
        if (botBuyWants(g, p, t)) { p.cash -= t.price; g.owner[t.i] = p.id; }
        else if (g.cfg.auction) runAuction(g, t);
      } else if (o !== p.id) {
        if (p.freeRent) { say(g, `${nm(p)} metro bileti ile ${tn(g, t.i)} için kira ödemedi`); return; }
        let rt = rentOf(g, t); const ow = g.players[o];
        if (rt === 0) { say(g, `⛈️ ${tn(g, t.i)}: sel nedeniyle kira yok`); return; }
        if (p.shield) { rt = Math.ceil(rt / 2); p.shield = false; say(g, `🛡️ ${nm(p)} sigorta kullandı: kira yarıya indi`); }
        say(g, `${nm(p)} → ${nm(ow)}: ${tn(g, t.i)} kirası ${rt}₺`);
        banner(g, '💸', `${tn(g, t.i)}: ${nm(p)} → ${nm(ow)} · ${rt}₺ kira`, 'rent');
        g.stats[p.id].rentOut += rt; g.stats[o].rentIn += rt;
        pay(g, p, rt, ow, 'rent', `${tn(g, t.i)} kirası`);
      }
      return;
    }
    case 'tax': { const a = 100; say(g, `${nm(p)} vergi ödedi: ${a}₺`); if (g.cfg.jackpot) g.parking += a; pay(g, p, a, null, 'tax', 'vergi karesi'); return; }
    case 'park': if (g.cfg.jackpot && g.parking) { gain(g, p, g.parking, 'park'); g.parking = 0; } return;
    case 'gotojail': say(g, `${nm(p)} hapse girdi`); banner(g, '👮', `${nm(p)} hapse girdi`, 'warn'); toJail(g, p); return;
    case 'ch': {
      if (!g.deck.length) { g.deck = shuffle(DECK.slice(), g.rand); say(g, '🃏 Şans destesi yeniden karıştırıldı'); }
      const c = g.deck.pop(), al = alive(g); g.lastCard = { id: c.id, by: p.id };
      say(g, `Şans (${nm(p)}): ${c.ic} ${c.name} — ${c.desc}`); banner(g, c.ic, `Şans: ${nm(p)} → ${c.name}`, 'card');
      const before = g.cardHook ? g.players.map(x => netWorth(g, x)) : null;
      if (c.t === 'cash') { if (c.v >= 0) gain(g, p, c.v, 'card'); else pay(g, p, -c.v, null, 'card'); }
      else if (c.t === 'go') { moveTo(g, p, 0, false); passedGo(g, p, 0.6); }
      else if (c.t === 'jail') toJail(g, p);
      else if (c.t === 'back3') { p.pos = (p.pos + 29) % 32; if (depth < 2) landOn(g, p, depth + 1); }
      else if (c.t === 'poorest') { const low = al.reduce((m, x) => netWorth(g, x) < netWorth(g, m) ? x : m); gain(g, low, c.v, 'card'); }
      else if (c.t === 'richest') { const hi = al.reduce((m, x) => netWorth(g, x) > netWorth(g, m) ? x : m); pay(g, hi, c.v, null, 'card'); }
      else if (c.t === 'payall') { for (const x of al) if (x !== p && p.alive) pay(g, p, c.v, x, 'card'); }
      else if (c.t === 'collectall') { for (const x of al) if (x !== p && x.alive && p.alive) pay(g, x, c.v, p, 'card'); }
      else if (c.t === 'festival') {
        const gs = Object.keys(GROUPS).map(k => ({ k, n: countGroup(g, p.id, k), s: groupStake(g, p.id, k) })).filter(x => x.n > 0).sort((x, y) => y.n - x.n || y.s - x.s);
        if (!gs.length) { gain(g, p, 50, 'card'); say(g, `${nm(p)} mülkü olmadığı için +50₺ aldı`); } else setEvent(g, gs[0].k, 'festival', g.round + 1, nm(p));
      }
      else if (c.t === 'shield') { p.shield = true; }
      else if (c.t === 'taxfree') { p.taxfree = 2; }
      else if (c.t === 'donate') { const hi = al.reduce((m, x) => netWorth(g, x) > netWorth(g, m) ? x : m), lo = al.reduce((m, x) => netWorth(g, x) < netWorth(g, m) ? x : m); if (hi !== lo) pay(g, hi, c.v, lo, 'card'); }
      else if (c.t === 'audit') {
        const cnt = x => ownedBy(g, x.id).length, tg = al.slice().sort((x, y) => cnt(y) - cnt(x) || netWorth(g, y) - netWorth(g, x))[0];
        if (tg && cnt(tg)) { say(g, `🔍 ${nm(tg)} denetlendi: bakım bedelini bir kez daha ödedi`); pay(g, tg, Math.max(30, maintOf(g, tg)), null, 'tax'); } else say(g, 'Kimsenin mülkü yok: denetim boşa gitti');
      }
      else if (c.pick) { // hedef seçtiren kartlar
        const opts = cardOptions(g, p, c);
        if (!opts.length) { gain(g, p, 40, 'card'); say(g, `${nm(p)} için uygun hedef yok: +40₺`); }
        else if (g.interactive) g.pending = { type: 'pick', card: c.id, who: p.id, options: opts };
        else applyPick(g, p, c, autoChoice(g, p, c, opts));
      }
      if (g.cardHook && !g.pending) g.cardHook(c, p, before);
      return;
    }
  }
}

// ---- Hedef seçtiren Şans kartları ----
const groupStake = (g, pid, k) => GROUP_TILES[k].reduce((sum, i) => sum + (g.owner[i] === pid ? BOARD[i].price + hc(g, BOARD[i]) * g.level[i] : 0), 0);
const rivalStake = (g, pid, k) => GROUP_TILES[k].reduce((sum, i) => sum + (g.owner[i] >= 0 && g.owner[i] !== pid ? BOARD[i].price + hc(g, BOARD[i]) * g.level[i] : 0), 0);
function setEvent(g, grp, type, until, who) {
  g.events = g.events.filter(e => e.group !== grp); g.events.push({ group: grp, type, until });
  const ic = { festival: '🎉', renewal: '🏗️', flood: '⛈️', roadwork: '🚧' }[type], tx = { festival: 'Festival: kiralar ×1.5 (2 tur)', renewal: 'Kentsel dönüşüm: kiralar ×0.6 (2 tur)', flood: 'Sel: bu tur kira yok' }[type];
  say(g, `${ic} ${glabel(g, grp)}: ${tx}${who ? ' · ' + who : ''}`); banner(g, ic, `${glabel(g, grp)} — ${tx}`, 'event'); fx(g, { k: 'ev', group: grp });
}
function cardOptions(g, p, c) {
  if (c.pick === 'group') {
    const ks = Object.keys(GROUPS).filter(k => c.t === 'flood' || rivalStake(g, p.id, k) > 0);
    return ks.map(k => ({ v: k, grp: k, label: `${glabel(g, k)} · ${GROUP_TILES[k].filter(i => g.owner[i] >= 0 && g.owner[i] !== p.id).length}/${GROUP_TILES[k].length} rakip mülkü` }));
  }
  if (c.pick === 'station') return STATIONS.map(i => ({ v: i, grp: 'S', label: `${tn(g, i)} · ${g.owner[i] === -1 ? 'boş' : g.owner[i] === p.id ? 'senin' : nm(g.players[g.owner[i]])}` }));
  if (c.pick === 'tile') return g.open ? BOARD.filter(t => (t.type === 'prop' || t.type === 'station') && g.owner[t.i] === -1).map(t => ({ v: t.i, grp: t.g || 'S', label: `${tn(g, t.i)} · ${t.price}₺` })) : [];
  return [];
}
function autoChoice(g, p, c, opts) { // bot / zaman aşımı seçimi
  const score = o => {
    if (c.pick === 'group') return rivalStake(g, p.id, o.v) - 1.5 * groupStake(g, p.id, o.v);
    if (c.pick === 'station') { const ow = g.owner[o.v]; return ow === -1 && g.open ? 3 : ow === p.id ? 1 : 2; }
    const t = BOARD[o.v]; return canOwn(g, p.id, t) ? botValue(g, p, t) : -1;
  };
  return opts.slice().sort((x, y) => score(y) - score(x))[0].v;
}
function applyPick(g, p, c, v) {
  if (c.t === 'renewal') setEvent(g, v, 'renewal', g.round + 1, nm(p));
  else if (c.t === 'flood') setEvent(g, v, 'flood', g.round, nm(p));
  else if (c.t === 'metro') { p.pos = +v; p.freeRent = true; say(g, `🚇 ${nm(p)} ${tn(g, +v)} istasyonuna gitti`); landOn(g, p, 1); p.freeRent = false; }
  else if (c.t === 'bargain') { const t = BOARD[+v]; say(g, `🔨 ${nm(p)} ${tn(g, t.i)} için ihale başlattı`); banner(g, '🔨', `${tn(g, t.i)} açık artırmada!`, 'auction'); if (g.interactive) startAuction(g, t); else runAuction(g, t); }
  if (g.cardHook) g.cardHook(c, p, null);
}

// Tur başı: bakım + kredi faizi. false dönerse oyuncu elendi.
function startOfTurn(g, p) {
  p.built = 0;
  if (p.taxfree > 0) { p.taxfree--; say(g, `📜 ${nm(p)}: vergi affı, bakım ve faiz yok`); return p.alive; }
  if (g.open) { const m = maintOf(g, p); if (m && !pay(g, p, m, null, 'maint')) return false; }
  if (p.debt > 0) { const i = Math.ceil(p.debt * g.cfg.loanRate / 100); say(g, `${nm(p)} kredi faizi: ${i}₺ (borç ${p.debt}₺)`); if (!pay(g, p, i, null, 'interest')) return false; }
  return p.alive;
}

function takeTurn(g, p) { // simülasyon botu
  if (!startOfTurn(g, p)) return;
  if (p.debt && p.cash > p.debt + 250) { const r = Math.min(p.debt, p.cash - 200); p.cash -= r; p.debt -= r; }
  botBuild(g, p);
  let doubles = 0;
  for (;;) {
    const d1 = 1 + Math.floor(g.rand() * 6), d2 = 1 + Math.floor(g.rand() * 6), dbl = d1 === d2;
    if (p.jail) {
      if (dbl) p.jail = 0;
      else if (p.jail >= 3) { if (!pay(g, p, 50, null, 'jail')) return; p.jail = 0; }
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
  const al = alive(g);
  if (al.length === 1 && !g.over) { g.over = true; g.winner = al[0].id; g.endReason = 'last'; }
}

function spawnEvent(g) {
  const busy = new Set(g.events.map(e => e.group)), free = Object.keys(GROUPS).filter(x => !busy.has(x));
  if (!free.length || g.events.length >= 2) return;
  const grp = free[Math.floor(g.rand() * free.length)], ev = EVENTS[Math.floor(g.rand() * EVENTS.length)];
  g.events.push({ group: grp, type: ev.type, until: g.round + 1 });
  say(g, `${ev.icon} ${glabel(g, grp)}: ${ev.text} (2 tur)`); banner(g, ev.icon, `${glabel(g, grp)} — ${ev.text} (2 tur)`, 'event');
  fx(g, { k: 'ev', group: grp });
}

function endRound(g) {
  if (g.roundHook) g.roundHook(g);
  const al0 = alive(g);
  const nws = g.players.map(p => Math.round(netWorth(g, p)));
  g.hist.push(nws);
  { const order = al0.map(p => p.id).sort((a, b) => nws[b] - nws[a]); order.forEach((id, k) => { if (k + 1 > g.stats[id].worst) g.stats[id].worst = k + 1; }); }
  if (g.round === 8) g.leaderAt8 = al0.reduce((m, x) => netWorth(g, x) > netWorth(g, m) ? x : m).id;
  const c = g.cfg;
  if (c.wealthTaxEvery && g.round % c.wealthTaxEvery === 0 && al0.length > 2) { // servet vergisi
    const hi = al0.reduce((m, x) => netWorth(g, x) > netWorth(g, m) ? x : m), tax = Math.round(netWorth(g, hi) * c.wealthTaxPct / 100);
    if (tax > 0) { say(g, `🏛️ Servet vergisi: ${nm(hi)} %${c.wealthTaxPct} = ${tax}₺ ödedi`); banner(g, '🏛️', `Servet vergisi: ${nm(hi)} ${tax}₺ ödedi`, 'warn'); pay(g, hi, tax, null, 'wealth', `servet vergisi (%${c.wealthTaxPct})`); }
  }
  if (c.underdogEvery && g.round % c.underdogEvery === 0 && alive(g).length > 2) { // periyodik geri dönüş desteği
    const low = alive(g).reduce((m, x) => netWorth(g, x) < netWorth(g, m) ? x : m);
    gain(g, low, c.underdogAmount, 'bonus'); say(g, `📈 Destek: ${nm(low)} +${c.underdogAmount}₺ (en düşük net değer)`); banner(g, '📈', `Geri dönüş desteği: ${nm(low)} +${c.underdogAmount}₺`, 'ok');
  }
  if (c.finalPhase && !g.final && g.round >= finalRoundFor(c, g.n)) { g.final = true; say(g, 'FİNAL FAZI başladı'); banner(g, '⏱️', 'FİNAL FAZI: kiralar ×2, her tur en düşük net değer elenir', 'warn'); }
  if (g.final && !g.over) {
    const al = alive(g);
    if (al.length > 1) {
      const rank = al.map(x => ({ x, nw: Math.round(netWorth(g, x)) })).sort((a, b) => a.nw - b.nw), low = rank[0].x;
      say(g, 'Final Fazı: en düşük net değer elendi');
      bankrupt(g, low, null, 'final', `Final Fazı kuralı: her tur sonunda en düşük net değerli oyuncu elenir. Net değerin ${rank[0].nw}₺ ile en düşüktü (${rank.slice(1).map(r => nm(r.x) + ' ' + r.nw + '₺').join(', ')}). Net değer = nakit + mülkler − borçlar. Elenme iflas değildir, mülklerin bankaya döner.`);
    }
  }
  g.round++;
  if (g.final && !g.over) { const al2 = alive(g); if (al2.length > 1) { const lo = al2.reduce((m, x) => netWorth(g, x) < netWorth(g, m) ? x : m); banner(g, '☠️', `Final turu: şu an en düşük net değer ${nm(lo)} (${Math.round(netWorth(g, lo))}₺), tur sonunda elenir`, 'warn'); say(g, `☠️ Final turu: tur sonunda ${nm(lo)} elenecek (şu anki en düşük net değer)`); } }
  g.events = g.events.filter(e => e.until >= g.round);
  if (!g.over && c.eventEvery && g.round > 1 && g.round % c.eventEvery === 0) spawnEvent(g);
  { const fr = finalRoundFor(c, g.n); if (!c.finalPhase && !g.over && g.round === fr && fr <= c.roundCap) { banner(g, '🏁', `SON TUR! Bu tur sonunda oyun biter, en yüksek net değer kazanır`, 'warn'); say(g, `🏁 Son tur (${fr}): tur sonunda en yüksek net değerli oyuncu kazanır`); } }
  const capRound = c.finalPhase ? c.roundCap : Math.min(c.roundCap, finalRoundFor(c, g.n));
  if (!g.over && g.round > capRound) {
    g.winner = alive(g).reduce((m, x) => netWorth(g, x) > netWorth(g, m) ? x : m).id;
    g.over = true; g.endReason = 'cap';
  }
}

function playGame(n, cfg, seed, setup) {
  const g = newGame(n, cfg, seed); if (setup) setup(g);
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

module.exports = { ARENA, CLASSIC, BOARD, GROUPS, GROUP_TILES, STATIONS, EVENTS, playGame, newGame, netWorth, ownedBy, hasGroup, countGroup, rentOf,
  moveTo, landOn, pay, gain, fx, banner, endRound, botValue, botBuyWants, botBuild, toJail, nm, say, tn, glabel, RESERVE, reserve, canOwn, maintOf, startOfTurn, startAuction,
  finalRoundFor, alive, liquidate, bankrupt, DECK, CARD, cardOptions, autoChoice, applyPick, hc, setPricing, rentTable };

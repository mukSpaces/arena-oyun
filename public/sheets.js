'use strict';
// Alt sayfalar: mahalle detayı, oyuncu/mülk özeti, takas masası, banka, kurallar, kazanan ekranı.
let debtOpen = false, debtMin = false, debtId = null;
function closeSheet() { $('#sheet').innerHTML = ''; tradeDraft = null; debtOpen = false; }
function sheet(html, keepScroll, btn) {
  const old = keepScroll && $('#sheet > .sheet > div'), st = old ? old.scrollTop : 0, js = btn ? btn.js : 'closeSheet()';
  $('#sheet').innerHTML = `<div class="sheet" onclick="if(event.target===this)${js}"><div>${html}<button style="width:100%;margin-top:10px" onclick="${js}">${btn ? btn.label : 'Kapat'}</button></div></div>`;
  if (keepScroll) { const n = $('#sheet > .sheet > div'); if (n) n.scrollTop = st; }
}
const groupTiles = g => S.board.filter(t => t.g === g);

function tileSheet(i) {
  const t = S.board[i], o = S.owner[i], lv = S.level[i], me = S.players[S.you], isP = t.type === 'prop' || t.type === 'station';
  const evs = t.g ? S.events.filter(e => e.group === t.g) : [];
  let h = `<div style="display:flex;gap:12px;align-items:center"><div style="width:96px;flex:none">${lv ? bld(lv, 'hs-big').replace('<svg ', '<svg style="width:96px;filter:drop-shadow(0 4px 4px rgba(0,0,0,.25))" ') : `<svg viewBox="0 0 40 40" style="width:96px"><polygon points="6,28 20,35 34,28 20,21" fill="none" stroke="#b9c2d0" stroke-width="1.2" stroke-dasharray="3 2"/></svg>`}</div>
    <div style="flex:1"><h3 style="margin:0">${esc(t.name)}</h3>${t.g ? `<div class="mu"><span class="dot" style="background:${GC[t.g]}"></span> ${esc(S.labels[t.g])}</div>` : ''}
    ${isP ? `<div class="mu">Fiyat ${money(t.price)} · Sahip: ${o >= 0 ? `${S.players[o].av} ${esc(S.players[o].name)}` : 'banka'}</div>` : ''}</div></div>`;
  for (const e of evs) h += `<div class="banner event" style="margin-top:8px">${{ festival: '🎉', roadwork: '🚧', renewal: '🏗️', flood: '⛈️' }[e.type]} <span>${{ festival: 'Festival: kiralar ×1.5', roadwork: 'Yol çalışması: düşenler 30₺ öder', renewal: 'Kentsel dönüşüm: kiralar ×0.6', flood: 'Sel: bu tur kira alınmaz' }[e.type]} (${e.until - S.round + 1} tur)</span></div>`;
  if (isP) {
    h += `<table style="margin-top:8px"><tr><th>Seviye</th><th>Kira</th></tr>`;
    h += t.type === 'prop' ? t.rent.map((r, k) => `<tr ${k === lv ? 'style="color:var(--acd);font-weight:800"' : ''}><td>${['Boş arsa', '1 kat', '2 kat', '3 kat', '4 kat', 'Otel'][k]}</td><td>${money(r)}${k === 0 ? ' <span class="mu">(grup tam ×2, 2/3 ×1.5)</span>' : ''}</td></tr>`).join('') : t.rent.map((r, k) => `<tr><td>${k + 1} istasyon</td><td>${money(r)}</td></tr>`).join('');
    h += `</table>${t.type === 'prop' ? `<div class="mu" style="margin-top:4px">Kat bedeli ${money(t.houseCost)}${S.cfg.buildPerTurn ? ` · inşaat izni: tur başı ${S.cfg.buildPerTurn}` : ''}</div>` : ''}`;
    if (t.type === 'prop' && o === S.you) {
      const can = S.turn === S.you && !S.pending;
      h += `<div class="row" style="margin-top:8px"><button class="ok" ${can ? '' : 'disabled'} onclick="act({type:'build',tile:${i}}).then(()=>tileSheet(${i}))">🔨 Kat ekle (${money(t.houseCost)})</button><button ${can ? '' : 'disabled'} onclick="act({type:'sell',tile:${i}}).then(()=>tileSheet(${i}))">Kat sat</button></div>${can ? '' : '<div class="mu">İnşaat yalnızca kendi sıranda.</div>'}`;
    }
    if (o === S.you) { // mülkü bankaya sat / açık artırmaya çıkar
      const can2 = S.turn === S.you && !S.pending && !S.trade && !S.debt, v = Math.floor(t.price / 2);
      h += `<div class="row" style="margin-top:6px"><button ${can2 && !lv ? '' : 'disabled'} onclick="act({type:'sellprop',tile:${i}}).then(r=>r.ok&&closeSheet())">🏦 Bankaya sat (+${money(v)})</button><button ${can2 && !lv ? '' : 'disabled'} onclick="act({type:'auctionprop',tile:${i}}).then(r=>r.ok&&closeSheet())">🔨 Açık artırmaya çıkar (≥${money(v)})</button></div>${lv ? '<div class="mu">Mülkü satmadan önce katlarını sat.</div>' : ''}`;
    }
  } else h += `<div class="mu" style="margin-top:8px">${{ go: 'Her geçişte maaş. Geri dönüş bonusu en düşük net değerli oyuncuya.', jail: 'Çift at, 50₺ öde ya da 3 turda çık. Hapisteyken kira alırsın.', park: 'Hiçbir şey olmaz (jackpot yok).', gotojail: 'Hapse gidersin.', ch: 'Şans kartı çekersin: para, saldırı, savunma ya da fırsat. Kalan kartları 🃏 Şans düğmesinden görebilirsin.', tax: '100₺ vergi.' }[t.type] || ''}</div>`;
  sheet(h);
}

function elimSheet(e) { // elenen oyuncuya nedenini açıkça gösterir
  const label = { final: 'Final Fazı elemesi', debt: 'İflas: borç ödenemedi', concede: 'İflası kabul ettin' }[e.reason] || 'Elendin';
  sheet(`<div style="text-align:center"><div style="font-size:54px">☠️</div><h3 style="margin:0">Elendin</h3><div class="mu">${label} · tur ${e.round}</div></div>
  <div class="card" style="box-shadow:none;background:var(--card2);margin-top:10px">${esc(e.info)}</div>
  <div class="two"><div><div class="mu">Elendiğinde nakdin</div><div class="big" style="font-size:20px">${money(e.cash)}</div></div><div><div class="mu">Kalan mülk / borç</div><div class="big" style="font-size:20px">${e.props} / ${money(e.debt)}</div></div></div>
  <div class="mu" style="margin-top:8px">Oyunu izlemeye devam edebilir ya da ana menüye dönebilirsin.</div>
  <button style="width:100%;margin-top:8px" onclick="leaveGame()">Ana menü</button>`, false, { label: 'Oyunu izle', js: 'closeSheet()' });
}
function debtSheet() {
  const d = S.debt; if (!d || d.who !== S.you) return; debtOpen = true;
  const me = S.players[S.you], to = d.to >= 0 ? S.players[d.to] : null, need = Math.max(0, d.amt - me.cash), au = S.pending && S.pending.type === 'auction';
  const mine = S.board.filter(t => S.owner[t.i] === S.you), fv = t => Math.floor((t.houseCost || 0) / 2);
  const liq = mine.reduce((sum, t) => sum + Math.floor(t.price / 2) + (t.type === 'prop' ? S.level[t.i] * fv(t) : 0), 0);
  const room = Math.max(0, S.cfg.maxDebt - me.debt), canLoan = S.cfg.loans && room >= 50, canEm = S.cfg.emergencyLoan > 0 && me.emerg, loanAmt = Math.ceil(need / 50) * 50, emAmt = Math.ceil(need / 10) * 10;
  const rows = mine.map(t => { const lv = S.level[t.i], v = Math.floor(t.price / 2);
    return `<div class="pcard"><div class="band" style="background:${GC[t.g || 'S']}"></div><div style="flex:1;min-width:0"><div class="t1" style="font-size:15px">${esc(t.name)}${lv ? ` · ${lv === 5 ? 'otel' : lv + ' kat'}` : ''}</div><div class="mu">liste ${money(t.price)}</div></div>
    <div class="acts">${lv > 0 ? `<button ${au ? 'disabled' : ''} onclick="act({type:'sell',tile:${t.i}})">Kat sat +${money(fv(t))}</button>` : `<button ${au ? 'disabled' : ''} onclick="act({type:'sellprop',tile:${t.i}})">Bankaya sat +${money(v)}</button><button ${au ? 'disabled' : ''} onclick="act({type:'auctionprop',tile:${t.i}})">İhaleye çıkar (≥${money(v)})</button>${to ? `<button ${au ? 'disabled' : ''} onclick="act({type:'payprop',tile:${t.i}})">${esc(to.name)}'a ver (−${money(t.price)})</button>` : ''}`}</div></div>`; }).join('');
  sheet(`<div style="text-align:center"><div class="big" style="color:var(--bad)">🚨 BORÇ KRİZİ</div><div class="dbig">${money(d.amt)}</div><div class="mu">${esc(d.info)} → <b>${esc(to ? to.name : 'banka')}</b></div></div>
  <div class="timer"><i class="dtm"></i></div><div class="mu" style="text-align:center">Süre dolunca 30 sn ek süre verilir, sonra otomatik çözülür: <b class="dsec"></b></div>
  <div class="two" style="margin:8px 0"><div><div class="mu">Nakdin</div><div class="big" style="font-size:20px">${money(me.cash)}</div></div><div><div class="mu">Eksik</div><div class="big" style="font-size:20px;color:var(--bad)">${money(need)}</div></div></div>
  <div class="mu">Satabileceğin toplam (bankaya yarı fiyat): <b>${money(liq)}</b> ${liq + me.cash >= d.amt ? '✅ yeter' : '⚠️ tek başına yetmez'}</div>
  ${au ? `<div class="banner auction" style="margin:8px 0"><span class="ic">🔨</span><span>İhale sürüyor: ${esc(S.board[S.pending.tile].name)} · teklifler bekleniyor</span></div>` : ''}
  <h4 style="margin:12px 0 4px">Mülklerin</h4>${rows || '<div class="mu">Satacak mülkün kalmadı.</div>'}
  <h4 style="margin:12px 0 4px">Kredi</h4>
  <div class="qk">${canLoan ? `<button ${need > 0 && loanAmt <= room && !au ? '' : 'disabled'} onclick="act({type:'loan',amount:${loanAmt}})">Eksiği kredi ile kapat (+${money(loanAmt)})</button>` : '<span class="mu">Kredi kapalı ya da limit dolu</span>'}</div>
  ${S.cfg.emergencyLoan > 0 ? `<div class="qk"><button ${canEm && need > 0 && emAmt <= S.cfg.emergencyLoan && !au ? '' : 'disabled'} onclick="act({type:'emergency'})">🚑 Acil kredi (tek sefer, en fazla ${money(S.cfg.emergencyLoan)}) +${money(emAmt)}</button></div><div class="mu">${me.emerg ? 'Faiz diğer kredi gibi işler, net değerden düşülür.' : 'Acil krediyi zaten kullandın.'}</div>` : ''}
  <button class="bad" style="width:100%;margin-top:12px" onclick="if(confirm('İflası kabul etmek oyundan elenmek demek. Emin misin?'))act({type:'concede'})">🏳️ İflası kabul et</button>`, true, { label: 'Küçült (borç hâlâ sürüyor)', js: 'debtMin=true;closeSheet()' });
}
function syncDebtSheet() { // borç kriziyle karşılaşan oyuncuya ekran kendiliğinden açılır
  if (S.debt && S.debt.who === S.you) { if (debtId !== S.debt.at) { debtId = S.debt.at; debtMin = false; SFX.gong(); } if (!debtMin) debtSheet(); }
  else if (debtOpen || debtId !== null) { if (debtOpen) closeSheet(); debtOpen = false; debtId = null; debtMin = false; }
}
function playerSheet(id) {
  const p = S.players[id], mine = id === S.you, rank = [...S.players].filter(x => x.alive).sort((a, b) => b.nw - a.nw).findIndex(x => x.id === id) + 1;
  const rows = Object.keys({ A: 1, B: 1, C: 1, D: 1, E: 1, F: 1 }).map(g => { const ts = groupTiles(g), own = ts.filter(t => S.owner[t.i] === id); if (!own.length) return '';
    return `<div style="margin:8px 0"><div class="mu"><span class="dot" style="background:${GC[g]}"></span> ${esc(S.labels[g])} ${own.length === ts.length ? '<b style="color:var(--ok)">✓ grup tam</b>' : `(${own.length}/${ts.length})`}</div>${own.map(t => `<span class="chip" onclick="tileSheet(${t.i})">${esc(t.name)}${S.level[t.i] ? ' ' + (S.level[t.i] === 5 ? '🏨' : '🏠'.repeat(S.level[t.i])) : ''}</span>`).join('')}</div>`; }).join('');
  const st = S.board.filter(t => t.type === 'station' && S.owner[t.i] === id);
  sheet(`<div style="display:flex;gap:12px;align-items:center"><span class="av" style="border-color:${p.color};width:52px;height:52px;font-size:28px">${p.av}</span><div style="flex:1"><h3 style="margin:0">${esc(p.name)}${mine ? ' (sen)' : ''}</h3><div class="mu">${p.alive ? `#${rank} · 💎 ${money(p.nw)}` : 'elendi'}${p.bot ? ' · bot' : ''}</div></div></div>
  <div class="two" style="margin:10px 0"><div><div class="mu">Nakit</div><div class="big" style="font-size:20px">${money(p.cash)}</div></div><div><div class="mu">Mülk değeri</div><div class="big" style="font-size:20px">${money(p.propVal)}</div></div>
  <div><div class="mu">Borç</div><div class="big" style="font-size:20px">${money(p.debt)}</div></div><div><div class="mu">Bakım / tur</div><div class="big" style="font-size:20px">${money(p.maint)}</div></div></div>
  ${rows || ''}${st.length ? `<div style="margin:8px 0"><div class="mu">🚇 Ulaşım (${st.length}/4)</div>${st.map(t => `<span class="chip" onclick="tileSheet(${t.i})">${esc(t.name)}</span>`).join('')}</div>` : ''}${!rows && !st.length ? '<div class="mu">Henüz mülk yok.</div>' : ''}
  ${!mine && p.alive && S.players[S.you].alive ? `<button class="pri" style="width:100%;margin-top:6px" ${S.pending || S.trade ? 'disabled' : ''} onclick="tradeSheet(${id})">🤝 Takas teklif et</button>` : ''}`);
}

function bankSheet() {
  const me = S.players[S.you], c = S.cfg, room = Math.max(0, c.maxDebt - me.debt);
  sheet(`<h3>🏦 Banka</h3><div class="card" style="box-shadow:none;background:var(--card2)"><div class="mu">Borcun</div><div class="big" style="font-size:30px">${money(me.debt)}</div><div class="mu">Faiz: her kendi turunun başında %${c.loanRate} · azami borç ${money(c.maxDebt)} · kalan limit ${money(room)}</div></div>
  <b>Kredi al</b><div class="qk">${[100, 200, 300, 500].map(a => `<button ${a > room ? 'disabled' : ''} onclick="act({type:'loan',amount:${a}}).then(r=>r.ok&&bankSheet())">+${a}₺</button>`).join('')}</div>
  <b>Borç öde</b><div class="qk">${[100, 200].map(a => `<button ${me.debt && me.cash >= 1 ? '' : 'disabled'} onclick="act({type:'repay',amount:${a}}).then(r=>r.ok&&bankSheet())">−${a}₺</button>`).join('')}<button ${me.debt && me.cash ? '' : 'disabled'} onclick="act({type:'repay',amount:${me.debt}}).then(r=>r.ok&&bankSheet())">Tümünü öde</button></div>
  <div class="mu">⚠️ Faiz yüksek: ödeyemezsen mülklerin bankaya yarı fiyata satılır. Net değerden borç düşülür.</div>`);
}

// ---- pazarlık masası (takas) ----
function counterSheet() { // gelen teklifi güncelleyip geri gönder: veren/alan taraflar bu kişinin bakışına çevrilir
  const tr = S.trade; if (!tr || tr.to !== S.you) return;
  tradeDraft = { mode: 'counter', to: tr.from, give: [...tr.get], get: [...tr.give], giveCash: tr.getCash, getCash: tr.giveCash, n: (tr.n && tr.n[S.you]) || 0 };
  tradeSheet();
}
function tradeSheet(to) {
  if (to === undefined && !tradeDraft) { const others = S.players.filter(p => p.alive && p.id !== S.you);
    return sheet(`<h3>Kiminle takas?</h3>${others.map(p => `<button style="width:100%;margin:4px 0;border-left:6px solid ${p.color};display:flex;gap:10px;align-items:center" onclick="tradeSheet(${p.id})"><span style="font-size:22px">${p.av}</span>${esc(p.name)}<span class="mu" style="margin-left:auto">${Object.values(p.groups).reduce((a, b) => a + b, 0)} mülk · ${money(p.cash)}</span></button>`).join('')}`); }
  if (to !== undefined) tradeDraft = { to, give: [], get: [], giveCash: 0, getCash: 0 };
  const d = tradeDraft, other = S.players[d.to], me = S.players[S.you];
  const ok = i => { const t = S.board[i]; return !(t.g && S.board.some(x => x.g === t.g && S.level[x.i] > 0)); };
  const list = (who, key) => S.board.filter(t => (t.type === 'prop' || t.type === 'station') && S.owner[t.i] === who && ok(t.i)).map(t => `<span class="chip ${d[key].includes(t.i) ? 'on' : ''}" onclick="togg('${key}',${t.i})"><span class="dot" style="background:${GC[t.g || 'S']}"></span>${esc(t.name)} <span class="mu">${t.price}</span></span>`).join('') || '<span class="mu">Takas edilebilir mülk yok</span>';
  const cash = (k, max) => `<div class="step" style="margin:4px 0"><button style="width:44px;min-height:44px" onclick="tcash('${k}',-50,${max})">−</button><div class="num" style="font-size:26px">${money(d[k])}</div><button style="width:44px;min-height:44px" onclick="tcash('${k}',50,${max})">+</button></div>`;
  sheet(`<h3>🤝 ${d.mode === 'counter' ? `Karşı teklif (${d.n + 1}/2)` : 'Pazarlık masası'} · ${other.av} ${esc(other.name)}</h3><div class="mu" style="margin-bottom:6px">Mülk ve nakdi birlikte teklif edebilirsin. Karşı taraf kabul etmezse en fazla 2 teklif hakkı ile pazarlık sürer.</div>
  <div class="two"><div><div class="mu">SEN VERİRSİN</div>${list(S.you, 'give')}${cash('giveCash', me.cash)}</div><div><div class="mu">SEN ALIRSIN</div>${list(d.to, 'get')}${cash('getCash', other.cash)}</div></div>
  ${fairBar(tradeVal(d.get, d.getCash), tradeVal(d.give, d.giveCash))}
  <div class="mu">Liste değeri: verdiğin ${money(tradeVal(d.give, d.giveCash))} ↔ aldığın ${money(tradeVal(d.get, d.getCash))}</div>
  <button class="pri big-btn" style="margin-top:8px" onclick="sendTrade()">${d.mode === 'counter' ? 'Karşı teklifi gönder' : 'Teklifi gönder'}</button>`, true);
}
function togg(k, i) { const a = tradeDraft[k], x = a.indexOf(i); x >= 0 ? a.splice(x, 1) : a.push(i); SFX.click(); tradeSheet(); }
function tcash(k, d, max) { tradeDraft[k] = Math.max(0, Math.min(max, tradeDraft[k] + d)); SFX.click(); tradeSheet(); }
async function sendTrade() { const d = tradeDraft; const r = await api('act', { action: { type: d.mode === 'counter' ? 'counter' : 'propose', to: d.to, give: d.give, get: d.get, giveCash: d.giveCash, getCash: d.getCash } }); if (r.error) toast(r.error); else closeSheet(); }

function deckSheet() {
  const d = S.deck, last = d.last && d.cards.find(c => c.id === d.last.id), order = [...d.cards].sort((a, b) => ((d.left[b.id] || 0) - (d.left[a.id] || 0)));
  sheet(`<h3>🃏 Şans destesi</h3><div class="mu">Destede <b>${d.remaining}/${d.total}</b> kart kaldı${d.remaining === 0 ? ' · bir sonraki çekilişte yeniden karışır' : ''}. Çekilen kartlar deste bitince geri karışır, böylece kalan kartları sayabilirsin.</div>
  ${last ? `<div class="banner event" style="margin-top:8px"><span class="ic">${last.ic}</span><span>Son çekilen: ${esc(last.name)} (${esc(S.players[d.last.by].name)})</span></div>` : ''}
  ${order.map(c => { const n = d.left[c.id] || 0; return `<div class="pcard" style="opacity:${n ? 1 : .42}"><span style="font-size:26px">${c.ic}</span><div style="flex:1"><div class="t1" style="font-size:15px">${esc(c.name)}</div><div class="mu">${esc(c.desc)}</div></div><b style="font-size:13px;color:${n ? 'var(--ok)' : 'var(--mu)'}">${n ? 'destede' : 'çekildi'}</b></div>`; }).join('')}`);
}
function rulesSheet() {
  const c = S.cfg;
  sheet(`<h3>Kurallar</h3><div style="font-size:14px">
  <p>🏁 <b>Açılış turu:</b> ${c.lock ? 'herkes Başlangıç\'tan bir kez geçene kadar kimse mülk alamaz.' : 'kapalı.'}</p>
  <p>🏘 <b>Mahalleler:</b> nüfusu en kalabalık mahalleler en pahalı gruptadır. Aynı gruptan 2 arsa kirayı ×1.5, tamamı ×2 yapar ve kat eklemeni sağlar.</p>
  ${c.auction ? '<p>🔨 <b>Zorunlu açık artırma:</b> almadığın arsa gizli tekliflerle satılır (2. fiyat, taban = liste fiyatının yarısı).</p>' : ''}
  <p>🏠 <b>Kat bedeli:</b> arsanın fiyatıyla orantılıdır (×${c.houseCostMul}), başlangıç parası ve oyuncu sayısına göre ayarlanır. Kira da fiyata göre artar: pahalı mahalle orantısızca daha çok kazandırır. Hemen çok kat yapamazsın, erken tamamlanan grup avantaj sağlar.</p>
  <p>🛠 <b>Bakım:</b> mülk başı ${c.maintenance}₺/tur${c.maintMode === 'progressive' ? '; net değerin ortalamanın üstündeyse artar (0.5×–2.5×)' : ''}.</p>
  ${c.wealthTaxEvery ? `<p>🏛 <b>Servet vergisi:</b> her ${c.wealthTaxEvery} turun sonunda en yüksek net değerli oyuncu %${c.wealthTaxPct} bankaya öder.</p>` : ''}
  ${c.underdogEvery ? `<p>📈 <b>Geri dönüş:</b> Başlangıç'tan geçen en düşük net değerli +%${Math.round(c.underdogBonus * 100)} maaş alır; her ${c.underdogEvery} turda en düşük net değerliye +${c.underdogAmount}₺.</p>` : ''}
  ${c.eventEvery ? `<p>🎉 <b>Mahalle etkinlikleri:</b> her ${c.eventEvery} turda bir bölgede festival (×1.5 kira), yol çalışması (düşene 30₺) ya da kentsel dönüşüm (×0.6 kira), 2 tur sürer.</p>` : ''}
  ${c.earlyRounds ? `<p>🚫 <b>Erken oyun sınırı:</b> ilk ${c.earlyRounds} turda 3 arsalık bir gruptan 3. arsayı alamazsın (monopolü erkenden kilitlemeyi önler).</p>` : ''}
  ${c.buildPerTurn ? `<p>📜 <b>İnşaat izni:</b> turda en fazla ${c.buildPerTurn} kat ekleyebilirsin.</p>` : ''}
  ${c.loans ? `<p>🏦 <b>Kredi:</b> %${c.loanRate} faiz her kendi turunun başında, azami ${c.maxDebt}₺ borç.</p>` : ''}
  ${c.finalPhase ? '<p>⏱ <b>Final Fazı:</b> ev stoğu bitince ya da final turunda kiralar ×2, her tur sonunda en düşük net değerli elenir.</p>' : `<p>🏁 <b>Oyun sonu:</b> ${S.finalAt}. turun sonunda oyun biter; en yüksek net değerli oyuncu kazanır (ya da son kalan). Eleme ve kira artışı yok.</p>`}
  <p>❓ <b>Şans kartları:</b> 20 kartlık deste (para, saldırı, savunma, fırsat, hareket). Deste bitince yeniden karışır; kalan kartlar 🃏 düğmesinde açıktır.</p>
  <p>🚨 <b>Borç krizi:</b> ödeyemediğin bir borç çıkarsa 60 sn içinde kat/mülk satabilir (bankaya yarı fiyat ya da açık artırma), alacaklı oyuncuya mülkle ödeyebilir, kredi veya (tek sefer) acil kredi alabilir ya da iflası kabul edebilirsin. Süre dolarsa 30 sn ek süre verilir, sonra otomatik çözülür ve ne satıldığı yazılır (otomatik çözümde sana kendiliğinden kredi verilmez). Elenirsen nedeni ayrıca bir ekranda açıkça gösterilir. Final fazında tur sonunda kimin elineceği üst çubukta görünür.</p>
  <p>🤖 <b>Bot devri:</b> çıkan ya da bağlantısı kopan oyuncunun yerine hemen bot oynar; dönünce kaldığı yerden devam eder.</p></div>`);
}

// ---- kazanan ekranı ----
function confetti() { const cols = ['#f5b700', '#e5484d', '#3b82f6', '#22a05b', '#8b5cf6', '#ec6a1e']; for (let i = 0; i < 70; i++) { const e = document.createElement('div'); e.className = 'cf';
  e.style.left = Math.random() * 100 + 'vw'; e.style.background = cols[i % 6]; e.style.animationDuration = 2.6 + Math.random() * 2.4 + 's'; e.style.animationDelay = Math.random() * 1.2 + 's'; e.style.transform = `rotate(${Math.random() * 360}deg)`;
  document.body.appendChild(e); setTimeout(() => e.remove(), 7000); } }
function spark(res) {
  const H = res.hist; if (!H.length) return ''; const all = H.flat(), lo = Math.min(...all), hi = Math.max(...all, lo + 1), W = 300, HH = 90, n = H.length;
  const line = pid => H.map((r, k) => `${(n > 1 ? k * W / (n - 1) : 0).toFixed(1)},${(HH - 6 - (r[pid] - lo) / (hi - lo) * (HH - 12)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${HH}" style="width:100%;background:var(--card2);border-radius:12px">${S.players.map(p => `<polyline points="${line(p.id)}" fill="none" stroke="${p.color}" stroke-width="${p.id === S.winner ? 3 : 1.6}" stroke-linejoin="round" opacity="${p.id === S.winner ? 1 : .7}"/>`).join('')}</svg>`;
}
function showResult() {
  const r = S.result; if (!r) return; const w = S.players[S.winner], mx = Math.max(...r.order.map(i => Math.max(1, r.rank[i])));
  const st = (e, t, s) => `<div class="stat"><span class="e">${e}</span><div><div class="big">${t}</div><div class="mu">${s}</div></div></div>`;
  const cb = r.comeback;
  confetti();
  sheet(`<div class="win"><div class="trophy">🏆</div><h2 style="margin:0">${w.av} ${esc(w.name)}</h2><div class="mu">${S.endReason === 'last' ? 'Son ayakta kalan' : 'En yüksek net değer'} · Tur ${S.round}</div></div>
  <h4 style="margin:14px 0 4px">Net değer sıralaması</h4>${r.order.map((id, k) => { const p = S.players[id]; return `<div class="rb"><span style="width:20px;font-weight:800">${k + 1}</span><span class="av" style="border-color:${p.color};width:30px;height:30px;font-size:16px">${p.av}</span><div class="bar2"><i style="width:${Math.max(3, 100 * Math.max(0, r.rank[id]) / mx)}%;background:${p.color}"></i></div><b style="min-width:70px;text-align:right">${money(r.rank[id])}</b></div>`; }).join('')}
  <h4 style="margin:14px 0 4px">Oyun boyunca net değer</h4>${spark(r)}
  <h4 style="margin:14px 0 2px">İstatistikler</h4>
  ${cb ? st('📈', `En büyük geri dönüş: ${esc(S.players[cb.p].name)}`, `En kötü ${cb.worst}. sıradan birinciliğe`) : ''}
  ${st('💰', `En çok kira toplayan: ${esc(S.players[r.topCollector].name)}`, money(r.stats[r.topCollector].rentIn))}
  ${st('💸', `En çok kira ödeyen: ${esc(S.players[r.topPayer].name)}`, money(r.stats[r.topPayer].rentOut))}
  ${st('🏠', `En çok mülk: ${esc(S.players[r.stats.reduce((m, s, i) => s.props > r.stats[m].props ? i : m, 0)].name)}`, r.stats.reduce((m, s) => Math.max(m, s.props), 0) + ' mülk')}
  ${S.host === S.you ? `<button class="pri big-btn" style="margin-top:8px" onclick="rematch()">🔁 Aynı odada yeniden oyna</button>` : '<div class="mu" style="text-align:center;margin-top:8px">Oda sahibi yeniden başlatabilir</div>'}
  <button style="width:100%;margin-top:6px" onclick="leaveGame()">Ana menü</button>`);
  SFX.win();
}

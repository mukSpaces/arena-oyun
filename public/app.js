'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => Math.round(n).toLocaleString('tr-TR') + '₺';
const GC = { A: '#8d6e63', B: '#29b6f6', C: '#ec407a', D: '#ffa726', E: '#ef5350', F: '#43a047', S: '#607d8b' };
const ICON = { go: '🏁', jail: '🔒', park: '🅿️', gotojail: '👮', ch: '❓', tax: '💸', station: '🚇' };
let sess = null, S = null, es = null, tradeDraft = null, last = {}, tokEls = {}, shown = {}, animTimer = null, wasMoving = false;
let gameBuilt = false, zoom = 1, lastFx = 0, lastRoll = -1, rollAnim = -1, moveHold = 0, lastBanner = 0, lastKey = '', bidVal = 0, bidTile = -1, lockedBid = null, resultShown = false, setOpen = false;
try { sess = JSON.parse(localStorage.getItem('arena')); zoom = +localStorage.getItem('arena-zoom') || 1; } catch {}

const APP_VERSION = '2.4.0';
const api = async (path, body, ms = 20000) => {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, to = setTimeout(() => ctl && ctl.abort(), ms);
  try { const r = await fetch('/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ...(sess || {}) }), signal: ctl ? ctl.signal : undefined }); return await r.json(); }
  catch (e) { return { error: e && e.name === 'AbortError' ? 'Sunucu yanıt vermedi (uyanıyor olabilir), birkaç saniye sonra tekrar dene' : 'Sunucuya ulaşılamadı' }; }
  finally { clearTimeout(to); }
};
window.addEventListener('error', e => { try { toast('Hata: ' + (e.message || 'bilinmeyen')); } catch {} });
window.addEventListener('unhandledrejection', e => { try { toast('Hata: ' + ((e.reason && e.reason.message) || e.reason)); } catch {} });
const act = async a => { const r = await api('act', { action: a }); if (r.error) toast(r.error); return r; };
function toast(m) { const old = document.getElementById('toast'); if (old) old.remove(); const t = document.createElement('div'); t.id = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
function setHTML(sel, html) { const el = $(sel); if (el && el._h !== html) { el.innerHTML = html; el._h = html; } return el; }
const unlock = () => { SFX.unlock(); };
document.addEventListener('pointerdown', unlock, { once: true });

// ---- bağlantı / varlık ----
let gotMsg = false, sseT = null, pollT = null;
function handleState(n) { const t = document.getElementById('toast'); if (t && /açılıyor|katılınıyor/i.test(t.textContent)) t.remove(); n.off = n.now ? n.now - Date.now() : 0; const prev = S; preState(prev, n); S = n; render(); postState(prev, n); }
function stopPoll() { clearInterval(pollT); pollT = null; }
function startPoll() { // canlı bağlantı (SSE) bir proxy tarafından engelleniyorsa yoklama moduna geç
  if (pollT || !sess) return; let busyP = false;
  pollT = setInterval(async () => { if (busyP || !sess) return; busyP = true; const r = await api('state', {}, 8000); busyP = false;
    if (r.error) { if (/Oturum/.test(r.error)) { stopPoll(); localStorage.removeItem('arena'); sess = null; S = null; render(); toast('Oda bulunamadı ya da oturum kapandı'); } return; }
    $('#conn').hidden = true; handleState(r); }, 1500);
}
function connect() {
  if (es) es.close(); gotMsg = false; stopPoll(); clearTimeout(sseT); sseT = setTimeout(() => { if (!gotMsg) startPoll(); }, 4000);
  es = new EventSource(`/api/events?code=${sess.code}&token=${sess.token}`);
  es.onmessage = e => { gotMsg = true; stopPoll(); $('#conn').hidden = true; handleState(JSON.parse(e.data)); };
  es.onerror = () => { if (!pollT) $('#conn').hidden = false; if (!gotMsg) startPoll(); if (es.readyState === 2 && !pollT) { localStorage.removeItem('arena'); sess = null; S = null; render(); toast('Oda bulunamadı ya da oturum kapandı'); } };
}
setInterval(() => { if (sess && S) api('ping', {}); }, 5000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && sess) { api('ping', {}); if (!es || es.readyState === 2) connect(); } });
window.addEventListener('pageshow', () => { if (sess) { api('ping', {}); if (!es || es.readyState === 2) connect(); } });
window.addEventListener('pagehide', () => { if (sess && S) navigator.sendBeacon('/api/away', new Blob([JSON.stringify(sess)], { type: 'application/json' })); });

let busy = false;
async function home(kind) {
  if (busy) return;
  const name = ($('#nm').value || '').trim(), code = ($('#cd') || {}).value;
  if (!name) { toast('Önce adını yaz'); $('#nm').focus(); return; }
  if (kind === 'join' && !(code || '').trim()) { toast('Oda kodunu yaz'); return; }
  busy = true; document.querySelectorAll('#app button').forEach(b => { b.disabled = true; }); toast(kind === 'create' ? 'Oda açılıyor…' : 'Odaya katılınıyor…');
  const r = await api(kind, { name, code });
  busy = false; document.querySelectorAll('#app button').forEach(b => { b.disabled = false; });
  if (r.error) { toast(r.error); return; }
  sess = { code: r.code, token: r.token }; try { localStorage.setItem('arena', JSON.stringify(sess)); } catch {} connect();
}
function resume() { try { sess = JSON.parse(localStorage.getItem('arena-resume')); } catch { return; } localStorage.setItem('arena', JSON.stringify(sess)); localStorage.removeItem('arena-resume'); connect(); }
async function leaveGame() {
  if (!S) return; const lobby = S.lobby, over = S.over;
  if (!lobby && !over && !confirm('Çıkarsan yerine bot oynar. İstediğin zaman "Oyuna dön" ile geri gelebilirsin. Çıkılsın mı?')) return;
  await api('leave', {});
  if (!lobby && !over) localStorage.setItem('arena-resume', JSON.stringify(sess)); else localStorage.removeItem('arena-resume');
  localStorage.removeItem('arena'); sess = null; S = null; if (es) es.close(); closeSheet(); render();
}
const rematch = () => api('rematch', {}).then(r => { if (r.error) toast(r.error); else closeSheet(); });

// ---- ekran seçimi ----
function render() {
  const app = $('#app');
  if (!S) { resetGame(); renderHome(app); } else if (S.lobby) { resetGame(); renderLobby(app); } else { if (!gameBuilt) buildGame(); updateGame(); }
  const b = $('#boot'); if (b) { b.classList.add('out'); setTimeout(() => b.remove(), 500); }
}
function resetGame() { if (gameBuilt) { gameBuilt = false; tokEls = {}; shown = {}; lastFx = 0; lastRoll = -1; rollAnim = -1; lastBanner = 0; resultShown = false; clearInterval(animTimer); animTimer = null; } }

function renderHome(app) {
  const q = new URLSearchParams(location.search).get('k') || '', keep = ($('#nm') || {}).value || localStorage.getItem('arena-name') || '';
  let rc = ''; try { rc = JSON.parse(localStorage.getItem('arena-resume')).code; } catch {}
  app.innerHTML = `<div class="brand"><img src="/icon.svg" alt=""><div><h1>Adana-Poly</h1><div class="sub">Adana mahalleleriyle emlak yarışı. Adil sıra, garantili bitiş.</div></div></div>
  ${rc ? `<button class="pri" style="width:100%;margin-bottom:10px" onclick="resume()">↩ Oyuna dön (oda ${esc(rc)})</button>` : ''}
  <input id="nm" placeholder="Adın" maxlength="14" value="${esc(keep)}" autocomplete="off">
  <button class="pri big-btn" style="margin-top:6px" onclick="localStorage.setItem('arena-name',$('#nm').value);home('create')">Yeni oda aç</button>
  <div class="card"><b>Odaya katıl</b><input id="cd" placeholder="Oda kodu" maxlength="4" value="${esc(q)}" style="text-transform:uppercase;letter-spacing:6px;text-align:center;font-size:22px" autocapitalize="characters" autocomplete="off">
  <button style="width:100%" onclick="localStorage.setItem('arena-name',$('#nm').value);home('join')">Katıl</button></div>
  <p class="mu">2–6 oyuncu (bot eklenebilir) · ~60–90 dk · herkes bir tur atana kadar satın alma kapalı</p><p class="mu" style="text-align:center;margin-top:24px">v${APP_VERSION}</p>`;
}

// ---- lobi + oda ayarları ----
const SET_UI = [
  ['💰 Para', [['startCash', 'Başlangıç parası', '₺'], ['salary', 'Başlangıç maaşı (her turda)', '₺'], ['loanRate', 'Kredi faizi (her tur)', '%'], ['maxDebt', 'Azami kredi borcu', '₺']]],
  ['⏱ Süre', [['lengthMul', 'Oyun uzunluğu', '×'], ['turnSeconds', 'Hamle süresi', ' sn']]],
  ['⚖️ Denge', [['emergencyLoan', 'Borç krizinde acil kredi (tek sefer, 0 = kapalı)', '₺'], ['houseCostMul', 'Kat (ev/otel) bedeli: arsa fiyatı ×', '×'], ['maintenance', 'Bakım (mülk başı)', '₺'], ['wealthTaxEvery', 'Servet vergisi: kaç turda bir (0 = kapalı)', ' tur'], ['wealthTaxPct', 'Servet vergisi oranı', '%'],
    ['underdogEvery', 'Geri dönüş desteği: kaç turda bir (0 = kapalı)', ' tur'], ['underdogAmount', 'Geri dönüş desteği tutarı', '₺'], ['earlyRounds', 'Erken oyun sınırı (0 = kapalı)', ' tur'], ['buildPerTurn', 'İnşaat izni: tur başı (0 = sınırsız)', '']]],
  ['🎉 Etkinlik', [['eventEvery', 'Mahalle etkinliği: kaç turda bir (0 = kapalı)', ' tur']]],
];
const TOGGLES = [['finalPhase', 'Final fazı: oyun sonunda kiralar ×2 ve her tur en düşük net değerli oyuncu elenir (kapalıysa oyun belirlenen turun sonunda biter, en yüksek net değer kazanır)'], ['lock', 'Açılış turu: herkes 1 tur atana kadar satın alma kapalı'], ['auction', 'Zorunlu açık artırma'], ['loans', 'Bankadan kredi']];
const PRESETS = { 'Dengeli': {}, 'Hızlı': { startCash: 800, lengthMul: 0.7, turnSeconds: 25, eventEvery: 2 }, 'Zengin': { startCash: 2500, salary: 250, maxDebt: 800 }, 'Zor': { startCash: 700, maintenance: 4, wealthTaxPct: 10, loanRate: 15, earlyRounds: 10 } };
const setSetting = (k, v) => api('settings', { settings: { [k]: v } }).then(r => r.error && toast(r.error));
const preset = name => api('settings', { settings: PRESETS[name], reset: true });
function settingsHTML(host) {
  const st = S.settings, sc = S.schema;
  return `<details class="card" ${setOpen ? 'open' : ''} ontoggle="setOpen=this.open"><summary class="big">⚙️ Oyun ayarları${host ? '' : ' <span class="mu">(oda sahibi değiştirir)</span>'}</summary>
  ${host ? `<div class="preset" style="margin-top:8px">${Object.keys(PRESETS).map(n => `<button onclick="preset('${n}')">${n}</button>`).join('')}</div>` : ''}
  ${SET_UI.map(([title, fs]) => `<h4 style="margin:14px 0 2px">${title}</h4>${fs.map(([k, l, u]) => { const [lo, hi, step] = sc[k]; return `<div class="set"><label><span>${l}</span><b id="v_${k}">${st[k]}${u}</b></label>
    <input type="range" min="${lo}" max="${hi}" step="${step}" value="${st[k]}" ${host ? '' : 'disabled'} oninput="$('#v_${k}').textContent=this.value+'${u}'" onchange="setSetting('${k}',this.value)"></div>`; }).join('')}`).join('')}
  <h4 style="margin:14px 0 2px">🔧 Kurallar</h4>
  ${TOGGLES.map(([k, l]) => `<div class="tg"><span>${l}</span><button class="${st[k] ? 'on' : ''}" ${host ? '' : 'disabled'} onclick="setSetting('${k}',${!st[k]})">${st[k] ? 'Açık' : 'Kapalı'}</button></div>`).join('')}
  <div class="tg"><span>Bakım: net değere göre artar (zenginler daha çok öder)</span><button class="${st.maintMode === 'progressive' ? 'on' : ''}" ${host ? '' : 'disabled'} onclick="setSetting('maintMode','${st.maintMode === 'progressive' ? 'flat' : 'progressive'}')">${st.maintMode === 'progressive' ? 'Açık' : 'Sabit'}</button></div></details>`;
}
function renderLobby(app) {
  const host = S.host === S.you, link = location.origin + '/?k=' + S.code;
  app.innerHTML = `<h1>Oda</h1><div class="code">${S.code}</div>
  <div class="row"><button onclick="share('${link}')">Linki paylaş</button></div>
  <div class="card">${S.players.map(p => `<div class="pl"><span class="av" style="border-color:${p.color}">${p.av}</span><span style="flex:1">${esc(p.name)}${p.id === S.host ? ' 👑' : ''}${p.id === S.you ? ' (sen)' : ''}</span>${p.bot ? (host ? `<button class="ghost" style="min-height:34px;padding:4px 10px" onclick="api('removebot',{id:${p.id}})">✕ çıkar</button>` : '<span class="mu">bot</span>') : `<span class="mu">${p.online ? 'çevrimiçi' : 'çevrimdışı'}</span>`}</div>`).join('')}</div>
  ${settingsHTML(host)}
  ${host ? `<div class="row"><button ${S.players.length >= 6 ? 'disabled' : ''} onclick="api('addbot',{}).then(r=>r.error&&toast(r.error))">🤖 Bot ekle</button></div>
  <button class="pri big-btn" style="margin-top:8px" ${S.players.length < 2 ? 'disabled' : ''} onclick="api('start',{}).then(r=>r.error&&toast(r.error))">Oyunu başlat (${S.players.length}/6)</button>` : '<p class="mu" style="text-align:center">Oda sahibinin başlatması bekleniyor…</p>'}
  <button class="ghost" style="width:100%;margin-top:6px" onclick="leaveGame()">🚪 Odadan çık</button>`;
}
async function share(l) { try { if (navigator.share) await navigator.share({ title: 'Adana-Poly', text: 'Adana-Poly oyununa katıl', url: l }); else { await navigator.clipboard.writeText(l); toast('Link kopyalandı'); } } catch {} }

// ---- oyun iskeleti (bir kez kurulur, bölgeler ayrı güncellenir) ----
function buildGame() {
  $('#app').innerHTML = `<div id="top"></div><div id="banner"></div>
  <div id="bwrap"><div class="zb"><button id="zbtn" onclick="cycleZoom()"></button><button id="sbtn" onclick="toggleSnd()"></button></div><div id="bscroll"><div id="board" style="--z:${zoom}"><div id="tiles"></div><div id="mid"></div><div id="tokens"></div></div></div></div>
  <div id="actions"></div><div id="players"></div><div class="row" id="tools" style="margin-top:8px"></div><div class="card log" id="log"></div>
  <button class="ghost" style="width:100%" onclick="leaveGame()">🚪 Oyundan çık</button>`;
  gameBuilt = true; tokEls = {}; shown = {};
  if ('ResizeObserver' in window) new ResizeObserver(() => placeAll()).observe($('#board'));
  syncBtns();
}
const syncBtns = () => { $('#zbtn').textContent = zoom === 1 ? '🔍 Büyüt' : `🔍 ${zoom}× · küçült`; $('#sbtn').textContent = SFX.on ? '🔊' : '🔇'; };
function cycleZoom() { zoom = zoom >= 2.4 ? 1 : zoom === 1 ? 1.7 : 2.4; try { localStorage.setItem('arena-zoom', zoom); } catch {} $('#board').style.setProperty('--z', zoom); syncBtns(); setTimeout(() => { placeAll(); follow(true); }, 50); }
function toggleSnd() { SFX.toggle(); syncBtns(); }

const pos = i => i <= 8 ? [8, 8 - i] : i <= 16 ? [16 - i, 0] : i <= 24 ? [0, i - 16] : [i - 24, 8];
const yl = x => 30 + (x - 8) * .5, yr = x => 36 - (x - 20) * .5;
function bld(lv, cls) { // izometrik 3B bina: kat sayısı = seviye, 5 = otel
  const hotel = lv === 5, fl = hotel ? 4 : lv, fh = hotel ? 5.2 : 5.5, H = fl * fh + 1.2, roof = hotel ? '#f5b700' : '#e5484d';
  let w = '';
  for (let f = 0; f < fl; f++) { const y = f * fh;
    for (const x1 of [10.5, 15]) w += `<polygon points="${x1},${yl(x1) - y - 4.4} ${x1 + 3},${yl(x1 + 3) - y - 4.4} ${x1 + 3},${yl(x1 + 3) - y - 1.9} ${x1},${yl(x1) - y - 1.9}" fill="#6fa8ff"/>`;
    for (const x1 of [23, 27.5]) w += `<polygon points="${x1},${yr(x1) - y - 4.4} ${x1 + 3},${yr(x1 + 3) - y - 4.4} ${x1 + 3},${yr(x1 + 3) - y - 1.9} ${x1},${yr(x1) - y - 1.9}" fill="#a9ccff"/>`; }
  return `<svg class="${cls || 'hs'}" viewBox="0 0 40 40"><polygon points="8,30 20,36 20,${36 - H} 8,${30 - H}" fill="#cfd6e3"/><polygon points="20,36 32,30 32,${30 - H} 20,${36 - H}" fill="#eef1f7"/>${w}<polygon points="8,${30 - H} 20,${36 - H} 32,${30 - H} 20,${24 - H}" fill="${roof}"/>${hotel ? `<text x="20" y="${28 - H}" font-size="7" text-anchor="middle">⭐</text>` : ''}</svg>`;
}
function tileHTML(t) {
  const [r, c] = pos(t.i), o = S.owner[t.i], lv = S.level[t.i], isP = t.type === 'prop' || t.type === 'station';
  const ev = t.g && S.events.some(e => e.group === t.g), glow = o >= 0 && o === S.turn && !S.over;
  const band = t.type === 'prop' ? `<div class="bd" style="background:${GC[t.g]}"></div>` : '';
  const body = isP ? `<div class="nm ${t.name.length > 9 ? 'lg' : ''}">${t.type === 'station' ? '🚇 ' : ''}${esc(t.name)}</div><div class="pr">${t.price}</div>` : `<div class="ic">${ICON[t.type] || ''}</div>`;
  const cl = ['t', !isP ? 'corner' : '', S.players[S.turn].pos === t.i && !S.over ? 'cur' : '', glow ? 'glow' : '', ev ? 'ev' : ''].join(' ');
  return `<div class="${cl}" data-i="${t.i}" style="grid-area:${r + 1}/${c + 1};${glow ? `--g:${S.players[o].color}` : ''}" onclick="tileSheet(${t.i})">${band}${body}${lv ? bld(lv) : ''}<div class="ow" style="background:${o >= 0 ? S.players[o].color : 'transparent'}"></div></div>`;
}
function die(n, cls) { const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]; return `<div class="die ${cls}">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => `<b class="${P.includes(i) ? 'on' : ''}"></b>`).join('')}</div>`; }

function updateGame() {
  const me = S.players[S.you], cur = S.players[S.turn], mine = S.turn === S.you;
  // üst durum çubuğu
  const prog = S.final ? 1 : Math.min(1, (S.round - 1) / S.finalAt);
  const chips = [`<span class="ch">💎 Net ${money(me.nw)}</span>`, `<span class="ch">💵 ${money(me.cash)}</span>`];
  if (S.final && S.elimNext >= 0) chips.unshift(`<span class="ch warn">☠️ Tur sonunda elenecek: ${esc(S.players[S.elimNext].name)}</span>`);
  if (me.alive && me.cash < 150) chips.push(`<span class="ch warn">⚠️ Nakit az</span>`);
  if (me.debt) chips.push(`<span class="ch warn">🏦 Borç ${money(me.debt)} · faiz ${money(Math.ceil(me.debt * S.cfg.loanRate / 100))}/tur</span>`);
  chips.push(`<span class="ch">🏠 Ev stoğu ${S.houses}</span>`);
  if (S.open && me.maint) chips.push(`<span class="ch">🛠 Bakım ${money(me.maint)}/tur</span>`);
  if (S.cfg.wealthTaxEvery && S.wealthIn !== null) chips.push(`<span class="ch">🏛 Servet vergisi: ${S.wealthIn === 0 ? 'bu tur sonu' : S.wealthIn + ' tur'}</span>`);
  if (S.cfg.eventEvery && S.eventIn !== null) chips.push(`<span class="ch">🎉 Etkinlik: ${S.eventIn} tur</span>`);
  for (const e of S.events) chips.push(`<span class="ch ev">${{ festival: '🎉', roadwork: '🚧', renewal: '🏗️', flood: '⛈️' }[e.type]} ${esc(S.labels[e.group])} ${{ festival: '×1.5', roadwork: '−30₺', renewal: '×0.6', flood: 'kira yok' }[e.type]} (${e.until - S.round + 1} tur)</span>`);
  setHTML('#top', `<div style="display:flex;justify-content:space-between;align-items:baseline"><b>Tur ${S.round}</b><span class="mu">${S.final ? '<span class="badge" style="font-size:11px">FİNAL FAZI</span> kiralar ×2' : S.cfg.finalPhase ? `Final: tur ${S.finalAt} · ${Math.max(0, S.finalAt - S.round)} tur kaldı` : (S.round >= S.finalAt ? '🏁 SON TUR · tur sonunda oyun biter' : `Oyun sonu: tur ${S.finalAt} · ${S.finalAt - S.round} tur kaldı`)}</span></div><div class="trk"><i style="transform:scaleX(${prog})"></i></div><div class="chips">${chips.join('')}</div>`);
  setHTML('#banner', S.banner ? `<div class="banner ${S.banner.tone}" data-id="${S.banner.id}"><span class="ic">${S.banner.icon}</span><span>${esc(S.banner.text)}</span></div>` : '');
  setHTML('#tiles', S.board.map(tileHTML).join(''));
  const rc = S.rollId === rollAnim ? 'roll' : '';
  const mv = S.move, mp = mv && S.players[mv.by];
  const lastBox = mv ? `<div class="last" data-id="${mv.id}"><div class="lh"><span class="mu" style="font-size:3.6cqw">SON HAMLE</span><span style="color:${mp.color}">${mp.av} ${esc(mp.name)}</span><span class="dice sm">${die(mv.dice[0], rc)}${die(mv.dice[1], rc)}</span></div>
      <ul><li>📍 ${esc(mp.name)} → <b>${esc(S.board[mp.pos].name)}</b></li>${mv.lines.map(l => `<li>${fmtLog(l)}</li>`).join('')}</ul></div>` : `<div class="last"><div class="lh"><span class="mu">Henüz hamle yok</span></div></div>`;
  const preBox = (S.pre && S.pre.length && (!mv || mv.closed)) ? `<div class="pre">${S.pre.map(l => fmtLog(l)).join('<br>')}</div>` : '';
  const dnote = S.debt ? `<div class="dnote">🚨 ${esc(S.players[S.debt.who].name)} borç krizinde · ${money(S.debt.amt)}</div>` : '';
  setHTML('#mid', S.over ? `<div style="font-size:12cqw">🏆</div><div class="who">${S.players[S.winner].av} ${esc(S.players[S.winner].name)}</div><div class="mu">kazandı</div>` :
    `<div class="who"><span class="a">${cur.av}</span><span style="color:${cur.color}">${mine ? 'Senin sıran' : esc(cur.name)}</span><span class="tsec mu" style="font-size:4cqw;margin-left:4px"></span></div>
     <div class="bar"><i id="tbar"></i></div>${dnote}${lastBox}${preBox}
     ${S.open ? '' : `<div class="mu">🔒 Satın alma kapalı · ${S.players.filter(p => p.alive && p.lapped).length}/${S.players.filter(p => p.alive).length} tur attı</div>`}`);
  setHTML('#actions', actions(me, mine));
  const bn = $('#bidn'); if (bn) bn.textContent = money(bidVal);
  // oyuncu listesi: net değere göre sıralı
  const order = [...S.players].sort((a, b) => (b.alive - a.alive) || b.nw - a.nw), gsz = {}; S.board.forEach(t => { if (t.g) gsz[t.g] = (gsz[t.g] || 0) + 1; });
  setHTML('#players', order.map((p, k) => { const tot = Math.max(1, p.cash + p.propVal);
    const gd = Object.entries(p.groups).map(([g, n]) => `<span style="background:${GC[g]}">${g === 'S' ? '🚇' : ''}${n}${g !== 'S' && n === gsz[g] ? '✓' : ''}</span>`).join('');
    return `<div class="pc ${p.id === S.you ? 'me' : ''} ${p.alive ? '' : 'dead'} ${p.id === S.turn && !S.over ? 'turn' : ''}" style="--c:${p.color}" data-id="${p.id}" onclick="playerSheet(${p.id})">${p.alive ? `<span class="rk">#${k + 1}</span>` : ''}
    <span class="av" style="border-color:${p.color}">${p.av}</span><div class="mid"><div class="n">${esc(p.name)}${p.id === S.you ? ' (sen)' : ''}${p.id === S.turn && !S.over ? ' ▶' : ''}${p.jail ? ' 🔒' : ''}${p.shield ? ' 🛡️' : ''}${p.taxfree ? ' 📜' : ''}${p.bot ? ' 🤖' : !p.online ? ' 🤖<span class="mu">(ayrıldı)</span>' : p.afk ? ' 💤' : ''}${!p.alive ? ' · elendi' : ''}</div>
    <div class="mb"><i style="width:${100 * Math.max(0, p.cash) / tot}%;background:#3b82f6"></i><i style="width:${100 * p.propVal / tot}%;background:#22a05b"></i></div><div class="gd">${gd || '<span class="mu" style="background:none;color:var(--mu)">mülk yok</span>'}${p.debt ? `<span style="background:#e5484d">🏦${p.debt}</span>` : ''}</div></div>
    <div style="text-align:right"><b>${money(p.cash)}</b><div class="mu">💎 ${money(p.nw)}</div></div></div>`; }).join(''));
  setHTML('#tools', `<button onclick="playerSheet(${S.you})">🏠<br><small>Mülklerim</small></button><button onclick="tradeSheet()" ${S.pending || S.trade || !me.alive ? 'disabled' : ''}>🤝<br><small>Takas</small></button><button onclick="bankSheet()" ${S.cfg.loans ? '' : 'disabled'}>🏦<br><small>Banka</small></button><button onclick="deckSheet()">🃏<br><small>Şans ${S.deck ? S.deck.remaining + '/' + S.deck.total : ''}</small></button><button onclick="rulesSheet()">📖<br><small>Kurallar</small></button>`);
  setHTML('#log', S.log.slice(-14).reverse().map(l => `<div>${fmtLog(l)}</div>`).join(''));
  ensureTokens(); tickBar(); syncDebtSheet();
}
function fmtLog(s) {
  let h = esc(s);
  for (const p of S.players) if (p.name.length > 1) { const n = esc(p.name); h = h.split(n).join(`<b style="color:${p.color}">${n}</b>`); }
  const ic = [[/kira/, '💸'], [/artırma/, '🔨'], [/aldı|almadı/, '🏠'], [/takas/i, '🤝'], [/hapis|hapse/, '🔒'], [/Şans/, '❓'], [/vergi|Servet/, '🏛️'], [/elendi/, '☠️'], [/kredi|faiz|borç/, '🏦'], [/geliştirdi/, '🔨'], [/attı/, '🎲'], [/sırası/, '▶️'], [/Destek|bonus/, '📈'], [/ayrıldı|döndü/, '📴'], [/FİNAL/, '⏱️']].find(([r]) => r.test(s));
  return /^\p{Extended_Pictographic}/u.test(s) ? h : `${ic ? ic[1] : '•'} ${h}`;
}

// ---- eylemler paneli (pazarlık masası dahil) ----
const pcard = i => { const t = S.board[i]; return `<div class="pcard"><div class="band" style="background:${GC[t.g || 'S']}"></div><div><div class="t1" style="font-size:15px">${esc(t.name)}</div><div class="mu">${money(t.price)}</div></div></div>`; };
const tradeVal = (ps, c) => ps.reduce((s, i) => s + S.board[i].price, 0) + c;
function fairBar(vIn, vOut, incoming) { const d = vIn - vOut, tot = Math.max(vIn, vOut, 1), pct = Math.max(0, Math.min(100, 50 + 50 * d / tot)); return `<div class="fair"><i style="left:${pct}%"></i></div><div class="mu" style="text-align:center">${Math.abs(d) <= 0.15 * tot ? '⚖️ Dengeli teklif' : d > 0 ? '✅ Sana avantajlı' : (incoming ? '⚠️ Teklif sana dezavantajlı' : '⚠️ Karşı tarafa avantajlı')}</div>`; }
function actions(me, mine) {
  if (S.over) return `<button class="pri big-btn" onclick="showResult()">🏆 Sonuçları gör</button>`;
  if (!me.alive) return `<div class="card mu">Elendin — oyunu izliyorsun.</div>`;
  const pe = S.pending, tr = S.trade, tw = '<div class="timer"><i class="tm"></i></div>';
  if (S.debt && !(pe && pe.type === 'auction')) {
    const d = S.debt, dp = S.players[d.who], tn2 = d.to >= 0 ? S.players[d.to].name : 'banka';
    if (d.who === S.you) return `<div class="card" style="border:2px solid var(--bad)"><div class="big">🚨 Borç krizi: ${money(d.amt)}</div><div class="mu">${esc(d.info)} → ${esc(tn2)} · nakdin ${money(me.cash)}</div><div class="timer"><i class="dtm"></i></div><button class="pri big-btn" onclick="debtMin=false;debtSheet()">Çözüm seçeneklerini aç (<span class="dsec"></span>)</button></div>`;
    return `<div class="card" style="border:2px solid var(--bad)"><div class="big">🚨 ${dp.av} ${esc(dp.name)} borç krizinde</div><div class="mu">${money(d.amt)} · ${esc(d.info)} → ${esc(tn2)}</div><div class="timer"><i class="dtm"></i></div><div class="mu">Varlık satıyor, kredi alıyor ya da iflas ediyor… <span class="dsec"></span></div></div>`;
  }
  if (tr && tr.to === S.you) { const a = S.players[tr.from], myN = (tr.n && tr.n[S.you]) || 0;
    return `<div class="card"><div class="big">🤝 ${a.av} ${esc(a.name)} ${myN ? 'karşı teklif yolladı' : 'sana teklif yolladı'}</div><div class="mu">Teklifleşme: ${a.name} ${(tr.n && tr.n[tr.from]) || 1}/2 · sen ${myN}/2</div>${tw}<div class="two"><div><div class="mu">SEN ALIRSIN</div>${tr.give.map(pcard).join('')}${tr.giveCash ? `<div class="big" style="font-size:22px">+ ${money(tr.giveCash)}</div>` : ''}${!tr.give.length && !tr.giveCash ? '<div class="mu">—</div>' : ''}</div>
    <div><div class="mu">SEN VERİRSİN</div>${tr.get.map(pcard).join('')}${tr.getCash ? `<div class="big" style="font-size:22px">− ${money(tr.getCash)}</div>` : ''}${!tr.get.length && !tr.getCash ? '<div class="mu">—</div>' : ''}</div></div>
    ${fairBar(tradeVal(tr.give, tr.giveCash), tradeVal(tr.get, tr.getCash), true)}<div class="pbtn"><button class="ok big-btn" onclick="act({type:'accept'})">Kabul</button><button class="bad big-btn" onclick="act({type:'decline'})">Reddet</button></div>
    ${myN < 2 ? `<button style="width:100%;margin-top:6px" onclick="counterSheet()">✏️ Karşı teklif ver <span class="mu">(${myN}/2 hakkını kullandın)</span></button>` : '<div class="mu" style="margin-top:6px;text-align:center">Teklif hakkın bitti: kabul ya da reddet</div>'}</div>`; }
  if (tr) return tr.from === S.you ? `<div class="card"><div class="big">🤝 ${((tr.n && tr.n[S.you]) || 0) > 1 ? 'Karşı teklifin' : 'Teklifin'} ${esc(S.players[tr.to].name)} kişisine gitti <span class="mu">(${(tr.n && tr.n[S.you]) || 1}/2)</span></div>${tw}<div class="mu">Cevap bekleniyor…</div><button style="width:100%;margin-top:6px" onclick="act({type:'decline'})">İptal et</button></div>` : `<div class="card mu">${esc(S.players[tr.from].name)} ↔ ${esc(S.players[tr.to].name)} pazarlık yapıyor…</div>`;
  if (animating() && (pe || mine)) return `<div class="card mu" style="text-align:center">🚶 ${esc(S.players[S.turn].name)} ilerliyor…</div>`;
  if (pe && pe.type === 'pick') { // Şans kartı hedef seçimi
    const cd = S.deck.cards.find(c => c.id === pe.card);
    if (pe.who === S.you) return `<div class="card"><div class="big">${cd.ic} ${esc(cd.name)}</div><div class="mu">${esc(cd.desc)}</div>${tw}<div class="mu" style="margin:6px 0">Hedefini seç:</div>${pe.options.map(o => `<button style="width:100%;margin:4px 0;text-align:left;border-left:8px solid ${GC[o.grp] || '#ccc'}" onclick="act({type:'pick',v:'${o.v}'})">${esc(o.label)}</button>`).join('')}</div>`;
    return `<div class="card mu">${esc(S.players[pe.who].name)} ${cd.ic} ${esc(cd.name)} için hedef seçiyor…</div>`;
  }
  if (pe && pe.type === 'buy') {
    const t = S.board[pe.tile], lack = me.cash < t.price;
    if (pe.who === S.you) return `<div class="card"><div class="pcard"><div class="band" style="background:${GC[t.g || 'S']}"></div><div style="flex:1"><div class="mu">SATIN ALMA</div><div class="t1">${esc(t.name)}</div><div class="mu">Kira ${money(t.rent[0])}${t.type === 'prop' ? ' · ev ' + money(t.houseCost) : ''}</div></div><div class="big" style="font-size:26px">${money(t.price)}</div></div>${tw}
      <div class="mu">Almazsan açık artırmaya gider. Nakdin: ${money(me.cash)}</div><div class="pbtn" style="margin-top:8px"><button class="ok big-btn" ${lack ? 'disabled' : ''} onclick="act({type:'buy'})">Satın al</button><button class="big-btn" onclick="act({type:'pass'})">Geç</button></div>
      ${lack && S.cfg.loans ? `<button style="width:100%;margin-top:6px" onclick="bankSheet()">🏦 Nakit yetmiyor → kredi al</button>` : ''}</div>`;
    return `<div class="card mu">${esc(S.players[pe.who].name)} ${esc(t.name)} için karar veriyor…</div>`;
  }
  if (pe && pe.type === 'auction') {
    const t = S.board[pe.tile], done = pe.bids[S.you], elig = !(S.cfg.earlyRounds && S.round <= S.cfg.earlyRounds && t.type === 'prop' && S.players[S.you] && ownedInGroup(S.you, t.g) >= 2 && S.board.filter(x => x.g === t.g).length >= 3), rs = Math.floor(t.price / 2);
    return `<div class="card"><div class="pcard"><div class="band" style="background:${GC[t.g || 'S']}"></div><div style="flex:1"><div class="mu">🔨 ${pe.seller !== undefined ? 'MÜLK SATIŞI · satıcı ' + esc(S.players[pe.seller].name) : 'AÇIK ARTIRMA'} · gizli teklif</div><div class="t1">${esc(t.name)}</div><div class="mu">Liste ${money(t.price)} · taban ${money(rs)} · 2. fiyat kuralı</div></div><div class="big tsec" style="font-size:28px"></div></div>
    <div class="timer"><i class="tm"></i></div><div class="stack" style="margin:4px 0 8px">${S.players.filter(p => p.alive).map(p => `<span class="av" style="border-color:${p.color};opacity:${pe.bids[p.id] ? 1 : .35}" title="${esc(p.name)}">${pe.bids[p.id] ? '✓' : p.av}</span>`).join('')}<span class="mu" style="margin-left:10px;align-self:center">${S.players.filter(p => p.alive && pe.bids[p.id]).length}/${S.players.filter(p => p.alive).length} teklif verdi</span></div>
    ${pe.seller === S.you ? '<div class="mu" style="text-align:center">Mülkün satışta: teklifler bekleniyor…</div>' : !elig ? '<div class="mu">Erken oyun sınırı: bu gruptan 3. mülkü alamazsın, izliyorsun.</div>' : done ? `<div class="num">🔒 ${lockedBid !== null ? money(lockedBid) : 'Teklif verildi'}</div><div class="mu" style="text-align:center">Diğerleri bekleniyor…</div>` :
      `<div class="num" id="bidn"></div><div class="step" style="justify-content:center"><button onclick="bidAdj(-50)">−50</button><button onclick="bidAdj(-10)">−10</button><button onclick="bidAdj(10)">+10</button><button onclick="bidAdj(50)">+50</button></div>
      <div class="qk"><button onclick="setBid(${rs})">Taban</button><button onclick="setBid(${t.price})">Liste</button><button onclick="setBid(${Math.round(t.price * 1.2 / 10) * 10})">+%20</button><button onclick="setBid(${me.cash})">Tümü</button></div>
      <div class="pbtn"><button class="ok big-btn" onclick="submitBid()">Teklif ver 🔨</button><button class="big-btn" onclick="submitBid(0)">Pas</button></div>`}</div>`;
  }
  if (!mine) return `<div class="card mu" style="text-align:center">${S.players[S.turn].av} ${esc(S.players[S.turn].name)} oynuyor…</div>`;
  if (S.step === 'start') return `<div class="pbtn">${me.jail ? `<button class="big-btn" ${me.cash < 50 ? 'disabled' : ''} onclick="act({type:'payjail'})">50₺ öde, çık</button>` : ''}<button class="pri big-btn" onclick="rollNow()">🎲 ${me.jail ? 'Çift dene' : 'Zar at'}</button></div>`;
  return `<button class="pri big-btn" onclick="act({type:'end'})">Turu bitir ✓</button>`;
}
const ownedInGroup = (pid, g) => S.board.filter(t => t.g === g && S.owner[t.i] === pid).length;
function rollNow() { SFX.unlock(); act({ type: 'roll' }); }
const bidMin = () => Math.floor(S.board[S.pending.tile].price / 2);
function bidAdj(d) { bidVal = Math.max(bidMin(), Math.min(S.players[S.you].cash, bidVal + d)); $('#bidn').textContent = money(bidVal); SFX.click(); }
function setBid(v) { bidVal = Math.max(bidMin(), Math.min(S.players[S.you].cash, v)); $('#bidn').textContent = money(bidVal); SFX.click(); }
async function submitBid(v) { const amt = v === 0 ? 0 : bidVal; const r = await act({ type: 'bid', amount: amt }); if (r.ok) lockedBid = amt; }

// ---- piyon animasyonu (transform tabanlı, 60fps) ----
const tcenter = i => { const [r, c] = pos(i); return [(c + .5) * 100 / 9, (r + .5) * 100 / 9]; };
function ensureTokens() {
  const layer = $('#tokens'); if (!layer) return;
  for (const p of S.players) {
    let el = tokEls[p.id];
    if (!el) { el = tokEls[p.id] = document.createElement('div'); el.className = 'tok'; el.innerHTML = '<span class="in"></span>'; el.style.transition = 'none'; shown[p.id] = p.pos; layer.appendChild(el); placeAll(); requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = ''; })); }
    el.firstChild.textContent = p.av; el.style.setProperty('--c', p.color); el.title = p.name;
    el.classList.toggle('cur', p.id === S.turn && !S.over); el.classList.toggle('dead', !p.alive);
    if (el.parentNode !== layer) layer.appendChild(el);
  }
  placeAll(); startAnim();
}
function placeAll() {
  const b = $('#board'); if (!b || !S || !S.players) return; const W = b.clientWidth, groups = {};
  for (const p of S.players) if (p.alive && shown[p.id] !== undefined) (groups[shown[p.id]] = groups[shown[p.id]] || []).push(p.id);
  for (const [tile, ids] of Object.entries(groups)) {
    const [x, y] = tcenter(+tile), n = ids.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
    ids.forEach((id, k) => { const el = tokEls[id]; if (!el) return;
      const px = (x + (k % cols - (cols - 1) / 2) * 3.9) * W / 100, py = (y + (Math.floor(k / cols) - (rows - 1) / 2) * 4.3) * W / 100;
      el.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-50%)`; });
  }
}
const animating = () => S && S.players && S.players.some(p => p.alive && shown[p.id] !== undefined && shown[p.id] !== p.pos);
function startAnim() { if (!animTimer && animating()) animTimer = setInterval(stepAnim, 170); }
function follow(force) { if (zoom <= 1 || !S) return; const bs = $('#bscroll'), el = tokEls[S.turn]; if (!bs || !el) return; const W = $('#board').clientWidth, [x, y] = tcenter(shown[S.turn] !== undefined ? shown[S.turn] : S.players[S.turn].pos);
  bs.scrollTo({ left: x * W / 100 - bs.clientWidth / 2, top: y * W / 100 - bs.clientHeight / 2, behavior: force ? 'auto' : 'smooth' }); }
function stepAnim() {
  if (!S || !S.players) { clearInterval(animTimer); animTimer = null; return; }
  if (Date.now() < moveHold) return;
  let moved = false;
  for (const p of S.players) {
    const el = tokEls[p.id]; if (!el || shown[p.id] === p.pos) continue;
    if (!p.alive) { shown[p.id] = p.pos; continue; }
    const fwd = (p.pos - shown[p.id] + 32) % 32, back = (shown[p.id] - p.pos + 32) % 32;
    if (fwd <= 12) shown[p.id] = (shown[p.id] + 1) % 32; else if (back <= 3) shown[p.id] = (shown[p.id] + 31) % 32; else shown[p.id] = p.pos;
    moved = true; wasMoving = true;
    if (el.firstChild.animate) el.firstChild.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-35%) scale(1.3)' }, { transform: 'translateY(0) scale(1)' }], { duration: 170 });
    if (p.id === S.turn) SFX.click();
  }
  placeAll(); follow();
  if (!moved) { clearInterval(animTimer); animTimer = null; if (wasMoving) { wasMoving = false; render(); } }
}

// ---- zamanlayıcı çubukları ----
let tb;
function tickBar() {
  clearInterval(tb); let lastSec = -1;
  tb = setInterval(() => {
    if (!S || !S.deadline) return;
    const left = S.deadline - (Date.now() + S.off), total = S.pending && S.pending.type === 'auction' ? 20000 : (S.cfg.turnSeconds || 40) * 1000;
    const k = Math.max(0, Math.min(1, left / total)), sec = Math.max(0, Math.ceil(left / 1000));
    const tb1 = $('#tbar'); if (tb1) tb1.style.transform = `scaleX(${k})`;
    document.querySelectorAll('.tm').forEach(e => { e.style.transform = `scaleX(${S.trade && !S.pending ? Math.max(0, Math.min(1, (S.tradeDeadline - (Date.now() + S.off)) / 30000)) : k})`; });
    document.querySelectorAll('.tsec').forEach(e => { e.textContent = sec + ' sn'; });
    if (S.debt) { const dl = S.debt.deadline - (Date.now() + S.off); document.querySelectorAll('.dtm').forEach(e => { e.style.transform = `scaleX(${Math.max(0, Math.min(1, dl / 60000))})`; }); document.querySelectorAll('.dsec').forEach(e => { e.textContent = Math.max(0, Math.ceil(dl / 1000)) + ' sn'; }); }
    if (S.pending && S.pending.type === 'auction' && !S.pending.bids[S.you] && sec <= 5 && sec !== lastSec) { lastSec = sec; SFX.tick(); }
  }, 250);
}

// ---- durum geçişleri: ses, titreşim, efektler ----
function preState(prev, n) {
  if (!n.board) return;
  const fresh = !prev || prev.lobby || !prev.board;
  if (fresh) { lastFx = n.fx.reduce((m, f) => Math.max(m, f.id), 0); lastRoll = n.rollId; lastBanner = n.banner ? n.banner.id : 0; resultShown = n.over; bidTile = -1; }
  if (!fresh && n.rollId !== lastRoll) { lastRoll = n.rollId; rollAnim = n.rollId; SFX.dice(); moveHold = Date.now() + 800; }
  const au = n.pending && n.pending.type === 'auction';
  if (au && n.pending.tile !== bidTile) { bidTile = n.pending.tile; const me = n.players[n.you], t = n.board[bidTile]; bidVal = Math.min(me.cash, Math.round(t.price * .7 / 10) * 10); lockedBid = null; if (!fresh) SFX.gong(); }
  if (!au) bidTile = -1;
}
function postState(prev, n) {
  if (!n.board) return;
  const fresh = !prev || prev.lobby || !prev.board;
  const key = JSON.stringify([n.turn, n.step, n.pending && n.pending.type, !!n.trade]);
  const mineNow = (n.turn === n.you && n.step === 'start') || (n.pending && (n.pending.who === n.you || (n.pending.type === 'auction' && !n.pending.bids[n.you]))) || (n.trade && n.trade.to === n.you);
  if (mineNow && lastKey !== key && !fresh) { if (navigator.vibrate) navigator.vibrate([120, 60, 120]); SFX.turn(); }
  lastKey = key;
  if (fresh) return;
  const fresh_fx = n.fx.filter(f => f.id > lastFx); if (fresh_fx.length) lastFx = Math.max(...fresh_fx.map(f => f.id));
  let snd = null, mineMoney = 0, n_m = 0;
  for (const f of fresh_fx) {
    if (f.k === 'm') { n_m++; if (n_m <= 4) floatMoney(f.p, f.amt); if (f.p === n.you) mineMoney += f.amt; if (f.w === 'rent' || f.w === 'tax' || f.w === 'event') flashCard(f.p, f.amt < 0); }
    else if (f.k === 'b') { popTile(f.tile); snd = snd || 'build'; }
    else if (f.k === 'buy') { popTile(f.tile); snd = 'buy'; }
    else if (f.k === 'out') snd = 'out';
    else if (f.k === 'jail') snd = snd || 'coinDown';
  }
  if (!snd && n_m) snd = mineMoney > 0 ? 'coin' : mineMoney < 0 ? 'coinDown' : 'click';
  if (snd) SFX[snd]();
  if (prev.players && prev.players[n.you] && prev.players[n.you].alive && !n.players[n.you].alive && n.elims) { const e = n.elims.find(x => x.p === n.you); if (e) { SFX.out(); setTimeout(() => elimSheet(e), 1200); } }
  if (n.over && !resultShown) { resultShown = true; setTimeout(showResult, 1800); }
}
function floatMoney(pid, amt) {
  const card = document.querySelector(`.pc[data-id="${pid}"]`); if (!card || !amt) return; const r = card.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return; const e = document.createElement('div'); e.className = 'float'; e.textContent = (amt > 0 ? '+' : '−') + Math.abs(amt) + '₺';
  e.style.color = amt > 0 ? '#14663a' : '#c0262b'; e.style.left = (r.right - 90) + 'px'; e.style.top = (r.top + 6) + 'px'; document.body.appendChild(e); setTimeout(() => e.remove(), 1500);
}
function flashCard(pid, bad) { const c = document.querySelector(`.pc[data-id="${pid}"]`); if (!c) return; const k = bad ? 'flash-bad' : 'flash-ok'; c.classList.add(k); setTimeout(() => c.classList.remove(k), 650); }
function popTile(i) { const t = document.querySelector(`.t[data-i="${i}"]`); if (t) { t.classList.add('pop'); setTimeout(() => t.classList.remove('pop'), 700); } }

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
if (sess) connect(); else render();
setTimeout(() => { const b = $('#boot'); if (b) { b.classList.add('out'); setTimeout(() => b.remove(), 500); } }, 5000);

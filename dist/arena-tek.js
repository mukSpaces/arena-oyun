'use strict';
// Arena — tek dosya. Çalıştır: node arena-tek.js (PORT ortam değişkeni desteklenir)
global.__PUBLIC = {"/index.html":"<!doctype html>\n<html lang=\"tr\"><head><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover\">\n<meta name=\"theme-color\" content=\"#f4f6f9\"><link rel=\"manifest\" href=\"/manifest.json\"><link rel=\"icon\" href=\"/icon.svg\">\n<title>Arena</title>\n<style>\n:root{--bg:#f4f6f9;--card:#fff;--card2:#eef1f5;--tx:#1d2733;--mu:#6b7686;--ac:#f5b700;--acd:#a87500;--ok:#22a05b;--bad:#e5484d;--line:#e3e8ef;--r:14px;--sh:0 1px 3px rgba(20,30,50,.08),0 4px 14px rgba(20,30,50,.05)}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nhtml,body{margin:0;background:var(--bg);color:var(--tx);font:15px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;overscroll-behavior:none}\n#app{max-width:520px;margin:0 auto;padding:max(10px,env(safe-area-inset-top)) 10px max(18px,env(safe-area-inset-bottom))}\nh1{font-size:32px;margin:28px 0 4px;letter-spacing:1px} .sub{color:var(--mu);margin:0 0 20px}\ninput{width:100%;padding:13px;border-radius:var(--r);border:1px solid var(--line);background:#fff;color:var(--tx);font-size:16px;margin:6px 0}\nbutton{font:inherit;border:0;border-radius:var(--r);padding:13px 14px;background:var(--card);color:var(--tx);font-weight:600;min-height:46px;box-shadow:var(--sh)}\nbutton.pri{background:var(--ac);color:#1b1b1b} button.ok{background:var(--ok);color:#fff} button.bad{background:var(--bad);color:#fff} button.ghost{background:transparent;box-shadow:none;color:var(--mu)}\nbutton:disabled{opacity:.4} .row{display:flex;gap:8px;flex-wrap:wrap} .row>*{flex:1}\n.card{background:var(--card);border-radius:var(--r);padding:12px;margin:10px 0;box-shadow:var(--sh)}\n.code{font-size:44px;letter-spacing:8px;text-align:center;font-weight:800;color:var(--tx);margin:6px 0}\n.pl{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)} .pl:last-child{border:0}\n.av{width:34px;height:34px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:19px;border:3px solid;background:#fff;flex:none}\n.dot{width:12px;height:12px;border-radius:50%;flex:none;display:inline-block}\n.err{background:#fde8e8;color:#a32226;padding:10px;border-radius:var(--r);margin:8px 0}\n.mu{color:var(--mu);font-size:13px}\n#board{position:relative;display:grid;grid-template-columns:repeat(9,1fr);grid-template-rows:repeat(9,1fr);aspect-ratio:1;gap:2px;background:#dde3eb;border-radius:var(--r);padding:2px;box-shadow:var(--sh)}\n.t{position:relative;background:#fff;border-radius:4px;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;min-width:0;cursor:pointer}\n.t .bd{height:22%;min-height:4px} .t .nm{font-size:clamp(5px,1.5vw,8px);line-height:1.05;padding:1px 1px;text-align:center;overflow-wrap:break-word;color:var(--tx)}\n.t .ic{font-size:clamp(10px,3.6vw,18px);text-align:center}\n.t .ow{height:5px} .t .pips{position:absolute;top:1px;right:2px;font-size:7px;color:var(--ok);font-weight:900}\n.t.cur{box-shadow:inset 0 0 0 2px var(--ac)}\n#tokens{position:absolute;inset:0;pointer-events:none;z-index:5}\n.tok{position:absolute;width:clamp(18px,6.4vw,30px);height:clamp(18px,6.4vw,30px);transform:translate(-50%,-50%);transition:left .16s linear,top .16s linear;border-radius:50%;border:3px solid;background:#fff;display:flex;align-items:center;justify-content:center;font-size:clamp(10px,3.7vw,17px);box-shadow:0 2px 5px rgba(0,0,0,.25);line-height:1}\n.tok.cur{z-index:3;animation:pulse 1.2s infinite} .tok.dead{display:none}\n@keyframes pulse{0%,100%{box-shadow:0 2px 5px rgba(0,0,0,.25),0 0 0 0 rgba(245,183,0,.7)}50%{box-shadow:0 2px 5px rgba(0,0,0,.25),0 0 0 7px rgba(245,183,0,0)}}\n#mid{grid-area:2/2/9/9;background:linear-gradient(#fff,#f6f8fb);border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;padding:6px;overflow:hidden}\n#mid .big{font-size:clamp(15px,5vw,22px);font-weight:800} .dice{font-size:clamp(26px,9vw,44px);letter-spacing:4px;line-height:1}\n.badge{display:inline-block;padding:2px 8px;border-radius:99px;background:var(--bad);color:#fff;font-size:11px;font-weight:800}\n.bar{height:4px;background:var(--line);border-radius:4px;width:80%;overflow:hidden} .bar i{display:block;height:100%;background:var(--ac)}\n.pc{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:12px;background:var(--card);margin:6px 0;box-shadow:var(--sh)}\n.pc.me{outline:2px solid var(--ac)} .pc.dead{opacity:.45} .pc .n{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis} .pc b{font-variant-numeric:tabular-nums}\n.log{font-size:13px;color:var(--mu);max-height:150px;overflow:auto} .log div{padding:2px 0;border-bottom:1px solid var(--line)}\n.sheet{position:fixed;inset:0;background:rgba(20,30,50,.4);display:flex;align-items:flex-end;justify-content:center;z-index:10}\n.sheet>div{background:var(--card);width:100%;max-width:520px;max-height:86vh;overflow:auto;border-radius:18px 18px 0 0;padding:16px 14px max(18px,env(safe-area-inset-bottom))}\n.chip{display:inline-flex;align-items:center;gap:6px;padding:7px 10px;border-radius:99px;background:var(--card2);margin:3px;font-size:13px;border:2px solid transparent}\n.chip.on{border-color:var(--ac);background:#fff6d6}\ntable{width:100%;border-collapse:collapse;font-size:13px} td,th{padding:4px;text-align:right;border-bottom:1px solid var(--line)} td:first-child,th:first-child{text-align:left}\n#conn{position:fixed;top:0;left:0;right:0;background:var(--bad);color:#fff;text-align:center;font-size:12px;padding:3px;z-index:20}\n</style></head><body><div id=\"app\"></div><div id=\"sheet\"></div><div id=\"conn\" hidden>Bağlantı koptu, yeniden bağlanıyor…</div>\n<script>\n'use strict';\nconst $ = s => document.querySelector(s);\nconst esc = s => String(s).replace(/[&<>\"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' }[c]));\nconst GC = { A: '#8d6e63', B: '#4fc3f7', C: '#ec407a', D: '#ffa726', E: '#ef5350', F: '#43a047' };\nconst ICON = { go: '🏁', jail: '🔒', park: '🅿️', gotojail: '👮', ch: '❓', tax: '💸', station: '🚇' };\nlet sess = null, S = null, es = null, errMsg = '', tradeDraft = null, last = {}, tokEls = {}, shown = {}, animTimer = null, wasMoving = false;\ntry { sess = JSON.parse(localStorage.getItem('arena')); } catch {}\nconst api = async (path, body) => { try { const r = await fetch('/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ...(sess || {}) }) }); return await r.json(); } catch { return { error: 'Sunucuya ulaşılamadı' }; } };\nconst act = async a => { const r = await api('act', { action: a }); if (r.error) toast(r.error); return r; };\nfunction toast(m) { errMsg = m; render(); setTimeout(() => { if (errMsg === m) { errMsg = ''; render(); } }, 2500); }\n\nfunction connect() {\n  if (es) es.close();\n  es = new EventSource(`/api/events?code=${sess.code}&token=${sess.token}`);\n  es.onmessage = e => { $('#conn').hidden = true; const n = JSON.parse(e.data); n.off = n.now - Date.now(); notify(n); S = n; render(); };\n  es.onerror = () => { $('#conn').hidden = false; if (es.readyState === 2) { localStorage.removeItem('arena'); sess = null; S = null; tokEls = {}; shown = {}; errMsg = 'Oda bulunamadı ya da oturum kapandı'; render(); } };\n}\n// Varlık sinyali: sunucu 12 sn ping gelmezse oyuncuyu bota devreder, dönünce kaldığı yerden devam eder\nsetInterval(() => { if (sess && S) api('ping', {}); }, 5000);\ndocument.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && sess) { api('ping', {}); if (!es || es.readyState === 2) connect(); } });\nwindow.addEventListener('pageshow', () => { if (sess) { api('ping', {}); if (!es || es.readyState === 2) connect(); } });\nwindow.addEventListener('pagehide', () => { if (sess && S) navigator.sendBeacon('/api/away', new Blob([JSON.stringify(sess)], { type: 'application/json' })); });\n\nfunction notify(n) {\n  if (!n.board) return; const mine = (n.turn === n.you && n.step === 'start') || (n.pending && (n.pending.who === n.you || (n.pending.type === 'auction' && !n.pending.bids[n.you]))) || (n.trade && n.trade.to === n.you);\n  const key = JSON.stringify([n.turn, n.step, n.pending && n.pending.type, !!n.trade]);\n  if (mine && last.key !== key && navigator.vibrate) navigator.vibrate([120, 60, 120]); last.key = key;\n}\nasync function home(kind) {\n  const name = $('#nm').value.trim(), code = ($('#cd') || {}).value;\n  const r = await api(kind, { name, code, token: undefined }); if (r.error) { toast(r.error); return; }\n  sess = { code: r.code, token: r.token }; localStorage.setItem('arena', JSON.stringify(sess)); connect();\n}\nfunction resume() { try { sess = JSON.parse(localStorage.getItem('arena-resume')); } catch { return; } localStorage.setItem('arena', JSON.stringify(sess)); localStorage.removeItem('arena-resume'); connect(); }\nasync function leaveGame() {\n  if (!S) return; const lobby = S.lobby, over = S.over;\n  if (!lobby && !over && !confirm('Çıkarsan yerine bot oynar. İstediğin zaman \"Oyuna dön\" ile geri gelebilirsin. Çıkılsın mı?')) return;\n  await api('leave', {});\n  if (!lobby && !over) localStorage.setItem('arena-resume', JSON.stringify(sess)); else localStorage.removeItem('arena-resume');\n  localStorage.removeItem('arena'); sess = null; S = null; if (es) es.close(); tokEls = {}; shown = {}; closeSheet(); render();\n}\n\nfunction render() {\n  const app = $('#app'); if (!S) { renderHome(app); return; }\n  if (S.lobby) { renderLobby(app); return; }\n  renderGame(app);\n}\nfunction renderHome(app) {\n  const q = new URLSearchParams(location.search).get('k') || '';\n  const keep = ($('#nm') || {}).value || localStorage.getItem('arena-name') || '';\n  const rs = localStorage.getItem('arena-resume'); let rc = ''; try { rc = JSON.parse(rs).code; } catch {}\n  app.innerHTML = `<h1>🏙️ ARENA</h1><p class=\"sub\">Adana mahalleleriyle emlak yarışı. Adil sıra, garantili bitiş.</p>\n  ${errMsg ? `<div class=\"err\">${esc(errMsg)}</div>` : ''}\n  ${rc ? `<button class=\"pri\" style=\"width:100%;margin-bottom:10px\" onclick=\"resume()\">↩ Oyuna dön (oda ${esc(rc)})</button>` : ''}\n  <input id=\"nm\" placeholder=\"Adın\" maxlength=\"14\" value=\"${esc(keep)}\" autocomplete=\"off\">\n  <button class=\"pri\" style=\"width:100%;margin-top:6px\" onclick=\"localStorage.setItem('arena-name',$('#nm').value);home('create')\">Yeni oda aç</button>\n  <div class=\"card\"><b>Odaya katıl</b><input id=\"cd\" placeholder=\"Oda kodu\" maxlength=\"4\" value=\"${esc(q)}\" style=\"text-transform:uppercase;letter-spacing:6px;text-align:center;font-size:22px\" autocapitalize=\"characters\" autocomplete=\"off\">\n  <button style=\"width:100%\" onclick=\"localStorage.setItem('arena-name',$('#nm').value);home('join')\">Katıl</button></div>\n  <p class=\"mu\">2–6 oyuncu (bot eklenebilir) · ~60–90 dk · herkes bir tur atana kadar satın alma kapalı</p>`;\n}\nfunction renderLobby(app) {\n  const host = S.host === S.you, link = location.origin + '/?k=' + S.code;\n  app.innerHTML = `<h1>Oda</h1><div class=\"code\">${S.code}</div>\n  <div class=\"row\"><button onclick=\"share('${link}')\">Linki paylaş</button></div>\n  <div class=\"card\">${S.players.map(p => `<div class=\"pl\"><span class=\"av\" style=\"border-color:${p.color}\">${p.av}</span><span style=\"flex:1\">${esc(p.name)}${p.id === S.host ? ' 👑' : ''}${p.id === S.you ? ' (sen)' : ''}</span>${p.bot ? (host ? `<button class=\"ghost\" style=\"min-height:34px;padding:4px 10px\" onclick=\"api('removebot',{id:${p.id}})\">✕ çıkar</button>` : '<span class=\"mu\">bot</span>') : `<span class=\"mu\">${p.online ? 'çevrimiçi' : 'çevrimdışı'}</span>`}</div>`).join('')}</div>\n  ${host ? `<div class=\"row\"><button ${S.players.length >= 6 ? 'disabled' : ''} onclick=\"api('addbot',{}).then(r=>r.error&&toast(r.error))\">🤖 Bot ekle</button></div>\n  <button class=\"pri\" style=\"width:100%;margin-top:8px\" ${S.players.length < 2 ? 'disabled' : ''} onclick=\"api('start',{}).then(r=>r.error&&toast(r.error))\">Oyunu başlat (${S.players.length}/6)</button>` : '<p class=\"mu\" style=\"text-align:center\">Oda sahibinin başlatması bekleniyor…</p>'}\n  <button class=\"ghost\" style=\"width:100%;margin-top:6px\" onclick=\"leaveGame()\">🚪 Odadan çık</button>\n  ${errMsg ? `<div class=\"err\">${esc(errMsg)}</div>` : ''}`;\n}\nasync function share(l) { try { if (navigator.share) await navigator.share({ title: 'Arena', text: 'Arena oyununa katıl', url: l }); else { await navigator.clipboard.writeText(l); toast('Link kopyalandı'); } } catch {} }\n\nconst pos = i => i <= 8 ? [8, 8 - i] : i <= 16 ? [16 - i, 0] : i <= 24 ? [0, i - 16] : [i - 24, 8];\nfunction tileHTML(t) {\n  const [r, c] = pos(t.i), o = S.owner[t.i], lv = S.level[t.i];\n  const band = t.type === 'prop' ? `<div class=\"bd\" style=\"background:${GC[t.g]}\"></div>` : '';\n  const mid = t.type === 'prop' ? `<div class=\"nm\">${esc(t.name)}</div>` : `<div class=\"ic\">${ICON[t.type] || ''}</div><div class=\"nm\">${t.type === 'station' ? esc(t.name) : ''}</div>`;\n  return `<div class=\"t ${S.players[S.turn] && S.players[S.turn].pos === t.i && !S.over ? 'cur' : ''}\" style=\"grid-area:${r + 1}/${c + 1}\" onclick=\"tileSheet(${t.i})\">${band}${mid}${lv ? `<span class=\"pips\">${lv === 5 ? '🏨' : '■'.repeat(lv)}</span>` : ''}<div class=\"ow\" style=\"background:${o >= 0 ? S.players[o].color : 'transparent'}\"></div></div>`;\n}\nconst money = n => n.toLocaleString('tr-TR') + '₺';\nconst diceFace = n => ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][n];\n\nfunction renderGame(app) {\n  const me = S.players[S.you], cur = S.players[S.turn], mine = S.turn === S.you;\n  const top = S.over ? `<div class=\"big\">🏆 ${S.players[S.winner].av} ${esc(S.players[S.winner].name)} kazandı</div><div class=\"mu\">${S.endReason === 'last' ? 'Son ayakta kalan' : 'En yüksek net değer'}</div>`\n    : `<div class=\"mu\">Tur ${S.round}${S.final ? ' <span class=\"badge\">FİNAL FAZI</span>' : ` · final: tur ${S.finalAt}`}</div>\n       <div class=\"big\" style=\"color:${cur.color}\">${cur.av} ${mine ? 'Senin sıran' : esc(cur.name)}</div>\n       ${S.lastRoll ? `<div class=\"dice\">${diceFace(S.lastRoll[0])}${diceFace(S.lastRoll[1])}</div>` : ''}\n       <div class=\"bar\"><i id=\"tbar\" style=\"width:100%\"></i></div>\n       <div class=\"mu\">${S.open ? 'Satın alma açık' : 'Satın alma kapalı — herkes 1 tur atmalı (' + S.players.filter(p => p.alive && p.lapped).length + '/' + S.players.filter(p => p.alive).length + ')'}</div>`;\n  app.innerHTML = `${errMsg ? `<div class=\"err\">${esc(errMsg)}</div>` : ''}\n  <div id=\"board\">${S.board.map(tileHTML).join('')}<div id=\"mid\">${top}</div><div id=\"tokens\"></div></div>\n  <div id=\"actions\">${actions(me, mine)}</div>\n  <div>${S.players.map(p => `<div class=\"pc ${p.id === S.you ? 'me' : ''} ${p.alive ? '' : 'dead'}\"><span class=\"av\" style=\"border-color:${p.color}\">${p.av}</span><span class=\"n\">${esc(p.name)}${p.id === S.you ? ' (sen)' : ''}${p.id === S.turn && !S.over ? ' ▶' : ''}${p.jail ? ' 🔒' : ''}${p.bot ? ' 🤖' : !p.online ? ' 🤖<span class=\"mu\"> (ayrıldı)</span>' : p.afk ? ' 💤' : ''}${!p.alive ? ' (elendi)' : ''}</span><span class=\"mu\">${money(p.nw)}</span><b>${money(p.cash)}</b></div>`).join('')}</div>\n  <div class=\"row\" style=\"margin-top:8px\"><button onclick=\"propsSheet()\">🏠 Mülklerim</button><button onclick=\"tradeSheet()\" ${S.pending || S.trade || !me.alive ? 'disabled' : ''}>🤝 Takas</button><button onclick=\"rulesSheet()\">📖 Kurallar</button></div>\n  <div class=\"card log\">${S.log.slice().reverse().map(l => `<div>${esc(l)}</div>`).join('')}</div>\n  <button class=\"ghost\" style=\"width:100%\" onclick=\"leaveGame()\">🚪 Oyundan çık</button>`;\n  ensureTokens(); tickBar();\n}\n\n// ---- Piyon animasyonu: kare kare yürür ----\nconst tcenter = i => { const [r, c] = pos(i); return [(c + .5) * 100 / 9, (r + .5) * 100 / 9]; };\nfunction ensureTokens() {\n  const layer = $('#tokens'); if (!layer) return;\n  for (const p of S.players) {\n    let el = tokEls[p.id]; if (!el) { el = tokEls[p.id] = document.createElement('div'); el.className = 'tok'; shown[p.id] = p.pos; }\n    el.textContent = p.av; el.style.borderColor = p.color; el.title = p.name;\n    el.classList.toggle('cur', p.id === S.turn && !S.over); el.classList.toggle('dead', !p.alive);\n    layer.appendChild(el);\n  }\n  placeAll(); startAnim();\n}\nfunction placeAll() {\n  const groups = {}; for (const p of S.players) if (p.alive) (groups[shown[p.id]] = groups[shown[p.id]] || []).push(p.id);\n  for (const [tile, ids] of Object.entries(groups)) {\n    const [x, y] = tcenter(+tile), n = ids.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);\n    ids.forEach((id, k) => { const el = tokEls[id]; if (!el) return;\n      el.style.left = (x + (k % cols - (cols - 1) / 2) * 3.9) + '%'; el.style.top = (y + (Math.floor(k / cols) - (rows - 1) / 2) * 4.3) + '%'; });\n  }\n}\nconst animating = () => S && S.players && S.players.some(p => p.alive && shown[p.id] !== undefined && shown[p.id] !== p.pos);\nfunction startAnim() { if (!animTimer && animating()) animTimer = setInterval(stepAnim, 170); }\nfunction stepAnim() {\n  if (!S || !S.players) { clearInterval(animTimer); animTimer = null; return; }\n  let moved = false;\n  for (const p of S.players) {\n    const el = tokEls[p.id]; if (!el || shown[p.id] === p.pos) continue;\n    if (!p.alive) { shown[p.id] = p.pos; continue; }\n    const fwd = (p.pos - shown[p.id] + 32) % 32, back = (shown[p.id] - p.pos + 32) % 32;\n    if (fwd <= 12) shown[p.id] = (shown[p.id] + 1) % 32; else if (back <= 3) shown[p.id] = (shown[p.id] + 31) % 32; else shown[p.id] = p.pos;\n    moved = true; wasMoving = true;\n    if (el.animate) el.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.35)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 170 });\n  }\n  placeAll();\n  if (!moved) { clearInterval(animTimer); animTimer = null; if (wasMoving) { wasMoving = false; render(); } }\n}\n\nfunction actions(me, mine) {\n  if (S.over) return `<button class=\"pri\" style=\"width:100%\" onclick=\"leaveGame()\">Ana menü</button>`;\n  if (!me.alive) return `<div class=\"card mu\">Elendin — oyunu izliyorsun.</div>`;\n  const pe = S.pending, tr = S.trade;\n  if (tr && tr.to === S.you) return tradeCard(tr, true);\n  if (tr) return tr.from === S.you ? tradeCard(tr, false) : `<div class=\"card mu\">${esc(S.players[tr.from].name)} ↔ ${esc(S.players[tr.to].name)} takas görüşüyor…</div>`;\n  if (animating() && (pe || mine)) return `<div class=\"card mu\" style=\"text-align:center\">🚶 ${esc(S.players[S.turn].name)} ilerliyor…</div>`;\n  if (pe && pe.type === 'buy') {\n    const t = S.board[pe.tile];\n    if (pe.who === S.you) return `<div class=\"card\"><b>${esc(t.name)}</b> — ${money(t.price)}<div class=\"mu\">Almazsan açık artırmaya gider.</div><div class=\"row\" style=\"margin-top:8px\"><button class=\"ok\" ${me.cash < t.price ? 'disabled' : ''} onclick=\"act({type:'buy'})\">Satın al</button><button onclick=\"act({type:'pass'})\">Geç</button></div></div>`;\n    return `<div class=\"card mu\">${esc(S.players[pe.who].name)} ${esc(t.name)} için karar veriyor…</div>`;\n  }\n  if (pe && pe.type === 'auction') {\n    const t = S.board[pe.tile], done = pe.bids[S.you], sub = S.players.filter(p => p.alive && pe.bids[p.id]).length;\n    return `<div class=\"card\"><b>🔨 Açık artırma: ${esc(t.name)}</b> (liste ${money(t.price)})<div class=\"mu\">Gizli teklif, 2. fiyat kuralı, taban ${money(Math.floor(t.price / 2))}. ${sub}/${S.players.filter(p => p.alive).length} teklif verdi.</div>\n    ${done ? '<div class=\"mu\" style=\"margin-top:8px\">Teklifin kaydedildi, diğerleri bekleniyor…</div>' : `<input id=\"bid\" type=\"number\" inputmode=\"numeric\" min=\"0\" max=\"${me.cash}\" value=\"${Math.min(me.cash, Math.round(t.price * .7 / 10) * 10)}\">\n    <div class=\"row\"><button class=\"ok\" onclick=\"act({type:'bid',amount:+$('#bid').value})\">Teklif ver</button><button onclick=\"act({type:'bid',amount:0})\">Pas</button></div>`}</div>`;\n  }\n  if (!mine) return `<div class=\"card mu\" style=\"text-align:center\">${S.players[S.turn].av} ${esc(S.players[S.turn].name)} oynuyor…</div>`;\n  if (S.step === 'start') return `<div class=\"row\">${me.jail ? `<button ${me.cash < 50 ? 'disabled' : ''} onclick=\"act({type:'payjail'})\">50₺ öde, çık</button>` : ''}<button class=\"pri\" onclick=\"act({type:'roll'})\">🎲 ${me.jail ? 'Çift dene' : 'Zar at'}</button></div>`;\n  return `<button class=\"pri\" style=\"width:100%\" onclick=\"act({type:'end'})\">Turu bitir ✓</button>`;\n}\nfunction tradeCard(tr, incoming) {\n  const nm = i => S.board[i].name, a = S.players[tr.from], b = S.players[tr.to];\n  const val = (ps, c) => ps.reduce((s, i) => s + S.board[i].price, 0) + c;\n  return `<div class=\"card\"><b>🤝 Takas: ${esc(a.name)} → ${esc(b.name)}</b>\n  <div class=\"mu\">${esc(a.name)} verir: ${tr.give.map(nm).join(', ') || '—'}${tr.giveCash ? ' + ' + money(tr.giveCash) : ''}</div>\n  <div class=\"mu\">${esc(b.name)} verir: ${tr.get.map(nm).join(', ') || '—'}${tr.getCash ? ' + ' + money(tr.getCash) : ''}</div>\n  <div class=\"mu\">Liste değeri: ${money(val(tr.give, tr.giveCash))} ↔ ${money(val(tr.get, tr.getCash))}</div>\n  <div class=\"row\" style=\"margin-top:8px\">${incoming ? `<button class=\"ok\" onclick=\"act({type:'accept'})\">Kabul</button><button class=\"bad\" onclick=\"act({type:'decline'})\">Reddet</button>` : `<button onclick=\"act({type:'decline'})\">İptal et</button>`}</div></div>`;\n}\n\nfunction closeSheet() { $('#sheet').innerHTML = ''; tradeDraft = null; }\nfunction sheet(html) { $('#sheet').innerHTML = `<div class=\"sheet\" onclick=\"if(event.target===this)closeSheet()\"><div>${html}<button style=\"width:100%;margin-top:10px\" onclick=\"closeSheet()\">Kapat</button></div></div>`; }\nfunction tileSheet(i) {\n  const t = S.board[i], o = S.owner[i], lv = S.level[i];\n  let h = `<h3 style=\"margin:0 0 6px\">${esc(t.name)}</h3>`;\n  if (t.type === 'prop' || t.type === 'station') {\n    h += `<div class=\"mu\">Fiyat ${money(t.price)} · Sahip: ${o >= 0 ? `${S.players[o].av} ${esc(S.players[o].name)}` : 'banka'}</div><table><tr><th>Seviye</th><th>Kira</th></tr>`;\n    h += t.type === 'prop' ? t.rent.map((r, k) => `<tr ${k === lv ? 'style=\"color:var(--acd);font-weight:700\"' : ''}><td>${['Boş arsa', '1 ev', '2 ev', '3 ev', '4 ev', 'Otel'][k]}</td><td>${money(r)}${k === 0 ? ' (grup tamamsa ×2, 2/3 ×1.5)' : ''}</td></tr>`).join('') : t.rent.map((r, k) => `<tr><td>${k + 1} istasyon</td><td>${money(r)}</td></tr>`).join('');\n    h += `</table>${t.type === 'prop' ? `<div class=\"mu\">Ev bedeli ${money(t.houseCost)}</div>` : ''}`;\n    if (t.type === 'prop' && o === S.you && S.turn === S.you && !S.pending) h += `<div class=\"row\" style=\"margin-top:8px\"><button class=\"ok\" onclick=\"act({type:'build',tile:${i}}).then(()=>tileSheet(${i}))\">Geliştir</button><button onclick=\"act({type:'sell',tile:${i}}).then(()=>tileSheet(${i}))\">Ev sat</button></div>`;\n  } else h += `<div class=\"mu\">${{ go: 'Her geçişte maaş. Geri dönüş bonusu en düşük net değerli oyuncuya.', jail: 'Çift at, 50₺ öde ya da 3 turda çık. Hapisteyken kira alırsın.', park: 'Hiçbir şey olmaz (jackpot yok).', gotojail: 'Hapse gidersin.', ch: 'Şans kartı: bazıları geride olana yardım eder.', tax: '100₺ vergi.' }[t.type] || ''}</div>`;\n  sheet(h);\n}\nfunction propsSheet() {\n  const mine = S.board.filter(t => S.owner[t.i] === S.you), groups = {}; mine.forEach(t => (groups[t.g || 'S'] = groups[t.g || 'S'] || []).push(t));\n  sheet(`<h3 style=\"margin:0 0 6px\">Mülklerim</h3>${mine.length ? Object.entries(groups).map(([g, ts]) => `<div style=\"margin:6px 0\"><span class=\"dot\" style=\"background:${GC[g] || '#667'}\"></span> ${ts.map(t => `<span class=\"chip\" onclick=\"tileSheet(${t.i})\">${esc(t.name)}${S.level[t.i] ? ' ' + (S.level[t.i] === 5 ? '🏨' : '■'.repeat(S.level[t.i])) : ''}</span>`).join('')}</div>`).join('') : '<div class=\"mu\">Henüz mülkün yok.</div>'}\n  <div class=\"mu\">Ev stoğu: ${S.houses} · Dokunarak detay/inşaat.</div>`);\n}\nfunction tradeSheet(to) {\n  if (to === undefined && !tradeDraft) { const others = S.players.filter(p => p.alive && p.id !== S.you);\n    return sheet(`<h3 style=\"margin:0 0 6px\">Kiminle takas?</h3>${others.map(p => `<button style=\"width:100%;margin:4px 0;border-left:6px solid ${p.color}\" onclick=\"tradeSheet(${p.id})\">${p.av} ${esc(p.name)}</button>`).join('')}`); }\n  if (to !== undefined) tradeDraft = { to, give: [], get: [], giveCash: 0, getCash: 0 };\n  const d = tradeDraft, other = S.players[d.to];\n  const ok = i => { const t = S.board[i]; return !(t.g && S.board.some(x => x.g === t.g && S.level[x.i] > 0)); };\n  const list = (who, key) => S.board.filter(t => S.owner[t.i] === who && ok(t.i)).map(t => `<span class=\"chip ${d[key].includes(t.i) ? 'on' : ''}\" onclick=\"togg('${key}',${t.i})\">${t.g ? `<span class=\"dot\" style=\"background:${GC[t.g]}\"></span>` : '🚇'}${esc(t.name)} <span class=\"mu\">${t.price}</span></span>`).join('') || '<span class=\"mu\">Takas edilebilir mülk yok</span>';\n  sheet(`<h3 style=\"margin:0 0 6px\">Takas: ${other.av} ${esc(other.name)}</h3><b>Sen verirsin</b><div>${list(S.you, 'give')}</div><input type=\"number\" inputmode=\"numeric\" placeholder=\"+ nakit ver\" value=\"${d.giveCash || ''}\" oninput=\"tradeDraft.giveCash=+this.value||0;refreshTrade()\">\n  <b>Sen alırsın</b><div>${list(d.to, 'get')}</div><input type=\"number\" inputmode=\"numeric\" placeholder=\"+ nakit iste\" value=\"${d.getCash || ''}\" oninput=\"tradeDraft.getCash=+this.value||0;refreshTrade()\">\n  <div class=\"card mu\" id=\"fair\"></div><button class=\"pri\" style=\"width:100%\" onclick=\"sendTrade()\">Teklif gönder</button>`);\n  refreshTrade();\n}\nfunction togg(k, i) { const a = tradeDraft[k], x = a.indexOf(i); x >= 0 ? a.splice(x, 1) : a.push(i); tradeSheet(); }\nfunction refreshTrade() { const d = tradeDraft, val = (ps, c) => ps.reduce((s, i) => s + S.board[i].price, 0) + c, vg = val(d.give, d.giveCash), vr = val(d.get, d.getCash), diff = vr - vg;\n  $('#fair').textContent = `Liste değeri: verdiğin ${money(vg)} ↔ aldığın ${money(vr)} · ` + (Math.abs(diff) <= 0.15 * Math.max(vg, vr, 1) ? '⚖️ Dengeli' : diff > 0 ? '⚠️ Sen fazla veriyorsun' : '⚠️ Karşı taraf fazla veriyor'); }\nasync function sendTrade() { const r = await api('act', { action: { type: 'propose', ...tradeDraft } }); if (r.error) toast(r.error); else closeSheet(); }\nfunction rulesSheet() {\n  sheet(`<h3 style=\"margin:0 0 6px\">Kurallar</h3><div style=\"font-size:14px\">\n  <p>🏁 <b>Açılış turu:</b> herkes Başlangıç'tan bir kez geçene kadar kimse mülk alamaz. İlk atan avantajlı olmaz.</p>\n  <p>🏘 <b>Mahalleler:</b> nüfusu en kalabalık mahalleler en pahalı gruptadır.</p>\n  <p>🔨 <b>Zorunlu açık artırma:</b> almadığın arsa gizli tekliflerle satılır (2. fiyat, taban = liste fiyatının yarısı).</p>\n  <p>🤝 <b>Ortaklık:</b> aynı gruptan 2 arsa = kira ×1.5, tamamı = ×2 ve ev yapabilirsin.</p>\n  <p>🛠 <b>Bakım:</b> her mülk için tur başı 2₺.</p>\n  <p>📉 <b>Geri dönüş:</b> Başlangıç'tan geçen en düşük net değerli oyuncu +%50 maaş alır.</p>\n  <p>⏱ <b>Final Fazı:</b> ev stoğu bitince ya da final turunda kiralar ×2, her tur sonunda en düşük net değerli elenir.</p>\n  <p>🤖 <b>Bot devri:</b> oyundan çıkan ya da bağlantısı kopan oyuncunun yerine hemen bot oynar. Geri dönünce kaldığı yerden devam eder.</p></div>`);\n}\nlet tb;\nfunction tickBar() { clearInterval(tb); tb = setInterval(() => { const el = $('#tbar'); if (!el || !S || !S.deadline) return;\n  const left = S.deadline - (Date.now() + S.off), total = S.pending && S.pending.type === 'auction' ? 20000 : 40000;\n  el.style.width = Math.max(0, Math.min(100, 100 * left / total)) + '%'; }, 250); }\n\nif ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});\nif (sess) connect(); else render();\n</script></body></html>\n","/manifest.json":"{\"name\":\"Arena\",\"short_name\":\"Arena\",\"start_url\":\"/\",\"display\":\"standalone\",\"background_color\":\"#10141c\",\"theme_color\":\"#10141c\",\"icons\":[{\"src\":\"/icon.svg\",\"sizes\":\"any\",\"type\":\"image/svg+xml\",\"purpose\":\"any\"}]}\n","/icon.svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 100\"><rect width=\"100\" height=\"100\" rx=\"22\" fill=\"#10141c\"/><rect x=\"14\" y=\"14\" width=\"72\" height=\"72\" rx=\"8\" fill=\"none\" stroke=\"#f1c40f\" stroke-width=\"5\"/><text x=\"50\" y=\"66\" font-size=\"48\" text-anchor=\"middle\" fill=\"#f1c40f\" font-family=\"Arial\" font-weight=\"bold\">A</text></svg>\n","/sw.js":"self.addEventListener('install', e => self.skipWaiting());\nself.addEventListener('activate', e => e.waitUntil(self.clients.claim()));\nself.addEventListener('fetch', e => { if (e.request.method !== 'GET' || e.request.url.includes('/api/')) return;\n  e.respondWith(fetch(e.request).catch(() => caches.match(e.request))); });\n"};
const __M = {};
const __req = n => (n === './engine' ? __M.engine : n === './game' ? __M.game : require(n));
__M.engine = (function () { const module = { exports: {} }; const exports = module.exports; const require = __req;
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

return module.exports; })();
__M.game = (function () { const module = { exports: {} }; const exports = module.exports; const require = __req;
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

return module.exports; })();
(function () { const require = __req;
'use strict';
// Bağımlılıksız sunucu: statik dosyalar + SSE (anlık durum) + POST (eylemler). Oda durumu bellekte tutulur.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const G = require('./game');
const PORT = process.env.PORT || 3000;
const rooms = new Map();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.css': 'text/css' };
const BOTN = ['Ada', 'Can', 'Efe', 'Mira', 'Kaan', 'Deniz', 'Zeynep', 'Arda'];
const AWAY_MS = 12000; // bu süre ping gelmezse oyuncu "ayrıldı" sayılır, bot devralır

const code = () => { const A = 'ABCDEFGHJKLMNPRSTUVYZ'; let c; do { c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(''); } while (rooms.has(c)); return c; };
const tok = () => crypto.randomBytes(12).toString('hex');
const clean = s => String(s || '').replace(/[<>&"']/g, '').trim().slice(0, 14);
const here = m => !m.isBot && !m.left && Date.now() - m.seen < AWAY_MS; // gerçek oyuncu başında mı

function lobbyView(r, you) {
  return { lobby: true, code: r.code, you, host: r.members.indexOf(r.host), started: false,
    players: r.members.map((m, i) => ({ id: m.id, name: m.name, color: G.COLORS[i], av: G.AVATARS[i], bot: !!m.isBot, online: m.isBot || here(m) })) };
}
function push(r) {
  const conn = i => here(r.members[i]);
  for (const m of r.members) {
    if (!m.conns.size) continue;
    let data;
    if (r.g) { data = { ...G.view(r.g, m.id, conn), code: r.code }; data.players.forEach((p, i) => { p.bot = !!r.members[i].isBot; }); }
    else data = lobbyView(r, m.id);
    const msg = `data: ${JSON.stringify(data)}\n\n`;
    for (const res of m.conns) res.write(msg);
  }
}
function body(req) {
  return new Promise(ok => { let b = ''; req.on('data', d => { b += d; if (b.length > 1e5) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch { ok({}); } }); });
}
const json = (res, o, st = 200) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
const find = (c, t) => { const r = rooms.get(String(c || '').toUpperCase()); const m = r && t && r.members.find(x => x.token === t); return [r, m]; };
const newMember = (r, name, isBot) => ({ id: r.members.length, name, token: tok(), conns: new Set(), seen: Date.now(), left: false, isBot: !!isBot, was: true });
function comeBack(r, m) { // oyuncu döndü: bot devri biter, kaldığı yerden devam
  m.seen = Date.now(); m.left = false;
  if (r.g && r.g.players[m.id]) r.g.players[m.id].afk = 0;
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'POST') {
    const b = await body(req);
    if (u.pathname === '/api/create') {
      const name = clean(b.name); if (!name) return json(res, { error: 'İsim gerekli' }, 400);
      const r = { code: code(), members: [], g: null, last: Date.now(), host: null }; const m = newMember(r, name); r.members.push(m); r.host = m;
      rooms.set(r.code, r); return json(res, { code: r.code, token: m.token, id: 0 });
    }
    if (u.pathname === '/api/join') {
      const r = rooms.get(String(b.code || '').toUpperCase()); const name = clean(b.name);
      if (!r) return json(res, { error: 'Oda bulunamadı' }, 404);
      if (!name) return json(res, { error: 'İsim gerekli' }, 400);
      if (r.g) return json(res, { error: 'Oyun başladı' }, 400);
      if (r.members.length >= 6) return json(res, { error: 'Oda dolu (6)' }, 400);
      if (r.members.some(x => x.name.toLowerCase() === name.toLowerCase())) return json(res, { error: 'Bu isim alınmış' }, 400);
      const m = newMember(r, name); r.members.push(m); r.last = Date.now(); push(r);
      return json(res, { code: r.code, token: m.token, id: m.id });
    }
    const [r, m] = find(b.code, b.token);
    if (!r || !m) return json(res, { error: 'Oturum geçersiz' }, 401);
    r.last = Date.now();
    switch (u.pathname) {
      case '/api/ping': { const was = here(m); comeBack(r, m); if (!was) push(r); return json(res, { ok: true }); }
      case '/api/away': m.seen = 0; push(r); return json(res, { ok: true }); // sekme kapandı: hemen bota devret
      case '/api/leave': {
        if (!r.g) { // lobi: tamamen çık
          r.members.splice(r.members.indexOf(m), 1); r.members.forEach((x, i) => { x.id = i; });
          for (const c of m.conns) c.end(); m.conns.clear();
          if (!r.members.some(x => !x.isBot)) rooms.delete(r.code);
          else { if (r.host === m) r.host = r.members.find(x => !x.isBot); push(r); }
        } else { m.left = true; m.seen = 0; for (const c of m.conns) c.end(); m.conns.clear(); push(r); } // oyun: bota devret, dönebilir
        return json(res, { ok: true });
      }
      case '/api/addbot': {
        if (m !== r.host || r.g) return json(res, { error: 'Yalnızca oda sahibi, oyun başlamadan' }, 400);
        if (r.members.length >= 6) return json(res, { error: 'Oda dolu (6)' }, 400);
        const used = new Set(r.members.map(x => x.name)); const nm = 'Bot ' + (BOTN.find(n => !used.has('Bot ' + n)) || r.members.length);
        r.members.push(newMember(r, nm, true)); push(r); return json(res, { ok: true });
      }
      case '/api/removebot': {
        const t = r.members[+b.id]; if (m !== r.host || r.g || !t || !t.isBot) return json(res, { error: 'Kaldırılamaz' }, 400);
        r.members.splice(+b.id, 1); r.members.forEach((x, i) => { x.id = i; }); push(r); return json(res, { ok: true });
      }
      case '/api/start':
        if (m !== r.host || r.g || r.members.length < 2) return json(res, { error: 'Başlatılamaz (en az 2 oyuncu)' }, 400);
        r.g = G.mkGame(r.members.map(x => x.name), crypto.randomInt(1e9)); push(r); return json(res, { ok: true });
      case '/api/act': {
        if (!r.g) return json(res, { error: 'Oyun başlamadı' }, 400);
        comeBack(r, m); const out = G.act(r.g, m.id, b.action || {}); push(r); return json(res, out);
      }
    }
    return json(res, { error: 'yok' }, 404);
  }
  if (u.pathname === '/api/events') {
    const [r, m] = find(u.searchParams.get('code'), u.searchParams.get('token'));
    if (!r || !m) { res.writeHead(401); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    m.conns.add(res); comeBack(r, m); push(r);
    req.on('close', () => { m.conns.delete(res); });
    return;
  }
  const f = u.pathname === '/' ? '/index.html' : u.pathname;
  if (global.__PUBLIC) { const d = global.__PUBLIC[f]; if (d === undefined) { res.writeHead(404); return res.end('yok'); } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'text/plain', 'Cache-Control': 'no-cache' }); return res.end(d); }
  const fp = path.join(__dirname, 'public', path.normalize(f).replace(/^(\.\.[/\\])+/, ''));
  if (!fp.startsWith(path.join(__dirname, 'public'))) { res.writeHead(403); return res.end(); }
  fs.readFile(fp, (e, d) => { if (e) { res.writeHead(404); return res.end('yok'); } res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(d); });
});

setInterval(() => {
  for (const [c, r] of rooms) {
    let changed = false;
    for (const m of r.members) { // ayrılma/dönüş durumunu oyun günlüğüne yaz
      if (m.isBot) continue; const now = here(m);
      if (m.was !== now) { m.was = now; changed = true; if (r.g && !r.g.over) r.g.say(now ? `${m.name} geri döndü` : `${m.name} ayrıldı, bot devraldı`); }
    }
    if (r.g && !r.g.over) { if (G.tick(r.g, i => here(r.members[i]))) changed = true; }
    if (changed) push(r);
    const anyHuman = r.members.some(here); if (anyHuman) r.last = Date.now();
    if (Date.now() - r.last > 30 * 60e3) rooms.delete(c);
  }
}, 1000);
setInterval(() => { for (const r of rooms.values()) for (const m of r.members) for (const res of m.conns) res.write(': ping\n\n'); }, 20000);

server.listen(PORT, () => console.log('Arena sunucusu: http://localhost:' + PORT));

})();

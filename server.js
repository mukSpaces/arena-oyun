'use strict';
// Bağımlılıksız sunucu: statik dosyalar + SSE (anlık durum) + POST (eylemler). Oda durumu bellekte tutulur.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const G = require('./game');
const E = require('./engine');
const PORT = process.env.PORT || 3000;
const rooms = new Map();
const MIME = { '.png': 'image/png', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.css': 'text/css' };
const BOTN = ['Ada', 'Can', 'Efe', 'Mira', 'Kaan', 'Deniz', 'Zeynep', 'Arda'];
// Oda ayarları: [min, max, adım]. Sunucu her değeri doğrular, istemciye güvenmez.
const SCHEMA = { startCash: [500, 5000, 50], salary: [0, 500, 10], maintenance: [0, 10, 1], wealthTaxEvery: [0, 12, 1], wealthTaxPct: [0, 15, 1],
  eventEvery: [0, 8, 1], earlyRounds: [0, 15, 1], underdogEvery: [0, 10, 1], underdogAmount: [0, 300, 10], loanRate: [0, 30, 1], maxDebt: [0, 2000, 50],
  turnSeconds: [15, 120, 5], buildPerTurn: [0, 6, 1], lengthMul: [0.5, 2, 0.1], houseCostMul: [0.3, 3, 0.1], emergencyLoan: [0, 1000, 50] };
const BOOLS = ['auction', 'lock', 'loans', 'finalPhase'];
function cleanSettings(o) {
  const out = {};
  for (const [k, [lo, hi, st]] of Object.entries(SCHEMA)) if (o[k] !== undefined) { const v = +o[k]; if (Number.isFinite(v)) out[k] = +Math.min(hi, Math.max(lo, Math.round(v / st) * st)).toFixed(2); }
  for (const k of BOOLS) if (o[k] !== undefined) out[k] = !!o[k];
  if (o.maintMode === 'flat' || o.maintMode === 'progressive') out.maintMode = o.maintMode;
  return out;
}
const settingsOf = r => ({ ...Object.fromEntries([...Object.keys(SCHEMA), ...BOOLS, 'maintMode'].map(k => [k, E.ARENA[k]])), ...r.settings });
const AWAY_MS = 12000; // bu süre ping gelmezse oyuncu "ayrıldı" sayılır, bot devralır

const code = () => { const A = 'ABCDEFGHJKLMNPRSTUVYZ'; let c; do { c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(''); } while (rooms.has(c)); return c; };
const tok = () => crypto.randomBytes(12).toString('hex');
const clean = s => String(s || '').replace(/[<>&"']/g, '').trim().slice(0, 14);
const here = m => !m.isBot && !m.left && Date.now() - m.seen < AWAY_MS; // gerçek oyuncu başında mı

function lobbyView(r, you) {
  return { lobby: true, code: r.code, you, host: r.members.indexOf(r.host), started: false, settings: settingsOf(r), schema: SCHEMA,
    players: r.members.map((m, i) => ({ id: m.id, name: m.name, color: G.COLORS[i], av: G.AVATARS[i], bot: !!m.isBot, online: m.isBot || here(m) })) };
}
function payload(r, m) { // bir üyenin göreceği durum (SSE ve yoklama aynı veriyi kullanır)
  const conn = i => here(r.members[i]);
  if (!r.g) return lobbyView(r, m.id);
  const data = { ...G.view(r.g, m.id, conn), code: r.code, host: r.members.indexOf(r.host) };
  data.players.forEach((p, i) => { p.bot = !!r.members[i].isBot; });
  return data;
}
function push(r) {
  for (const m of r.members) {
    if (!m.conns.size) continue;
    const msg = `data: ${JSON.stringify(payload(r, m))}\n\n`;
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
      const r = { code: code(), members: [], g: null, last: Date.now(), host: null, settings: {} }; const m = newMember(r, name); r.members.push(m); r.host = m;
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
      case '/api/state': { const was = here(m); comeBack(r, m); if (!was) push(r); return json(res, payload(r, m)); } // SSE geçmiyorsa istemci yoklar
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
      case '/api/settings':
        if (m !== r.host || r.g) return json(res, { error: 'Yalnızca oda sahibi, oyun başlamadan' }, 400);
        if (b.reset) r.settings = {}; r.settings = { ...r.settings, ...cleanSettings(b.settings || {}) }; push(r); return json(res, { ok: true });
      case '/api/start':
        if (m !== r.host || r.g || r.members.length < 2) return json(res, { error: 'Başlatılamaz (en az 2 oyuncu)' }, 400);
        r.g = G.mkGame(r.members.map(x => x.name), crypto.randomInt(1e9), r.settings, r.members.map(x => x.isBot)); push(r); return json(res, { ok: true });
      case '/api/rematch': { // aynı odada yeniden oyna (ayrılmış oyuncular çıkarılır)
        if (m !== r.host || !r.g || !r.g.over) return json(res, { error: 'Yalnızca oyun bitince, oda sahibi' }, 400);
        r.members = r.members.filter(x => x.isBot || here(x)); r.members.forEach((x, i) => { x.id = i; x.left = false; });
        r.g = null; push(r); return json(res, { ok: true });
      }
      case '/api/act': {
        if (!r.g) return json(res, { error: 'Oyun başlamadı' }, 400);
        comeBack(r, m); const out = G.act(r.g, m.id, b.action || {}); push(r); return json(res, out);
      }
    }
    return json(res, { error: 'yok' }, 404);
  }
  if (u.pathname === '/api/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ok: true, v: '2.4.0', rooms: rooms.size })); }
  if (u.pathname === '/api/events') {
    const [r, m] = find(u.searchParams.get('code'), u.searchParams.get('token'));
    if (!r || !m) { res.writeHead(401); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    m.conns.add(res); comeBack(r, m); push(r);
    req.on('close', () => { m.conns.delete(res); });
    return;
  }
  const f = u.pathname === '/' ? '/index.html' : u.pathname;
  if (global.__PUBLIC) { let d = global.__PUBLIC[f]; if (d === undefined) { res.writeHead(404); return res.end('yok'); } const png = d && d.b64; if (png) d = Buffer.from(d.b64, 'base64'); res.writeHead(200, { 'Content-Type': png ? 'image/png' : (MIME[path.extname(f)] || 'text/plain'), 'Cache-Control': 'no-cache' }); return res.end(d); }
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

server.listen(PORT, () => console.log('Adana-Poly sunucusu: http://localhost:' + PORT));

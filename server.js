'use strict';
// Bağımlılıksız sunucu: statik dosyalar + SSE (anlık durum) + POST (eylemler). Oda durumu bellekte tutulur.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const G = require('./game');
const PORT = process.env.PORT || 3000;
const rooms = new Map();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.css': 'text/css' };

const code = () => { const A = 'ABCDEFGHJKLMNPRSTUVYZ'; let c; do { c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(''); } while (rooms.has(c)); return c; };
const tok = () => crypto.randomBytes(12).toString('hex');
const clean = s => String(s || '').replace(/[<>&"']/g, '').trim().slice(0, 14);

function lobbyView(r, you) {
  return { lobby: true, code: r.code, you, host: r.members[0].id, started: false,
    players: r.members.map((m, i) => ({ id: m.id, name: m.name, color: G.COLORS[i], online: m.conns.size > 0 })) };
}
function push(r) {
  for (const m of r.members) {
    const data = r.g ? { ...G.view(r.g, m.id, i => r.members[i].conns.size > 0), code: r.code } : lobbyView(r, m.id);
    for (const res of m.conns) res.write(`data: ${JSON.stringify(data)}\n\n`);
  }
}
function body(req) {
  return new Promise(ok => { let b = ''; req.on('data', d => { b += d; if (b.length > 1e5) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch { ok({}); } }); });
}
const json = (res, o, st = 200) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
const find = (c, t) => { const r = rooms.get(String(c || '').toUpperCase()); const m = r && r.members.find(x => x.token === t); return [r, m]; };

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'POST') {
    const b = await body(req);
    if (u.pathname === '/api/create') {
      const name = clean(b.name); if (!name) return json(res, { error: 'İsim gerekli' }, 400);
      const r = { code: code(), members: [], g: null, last: Date.now() }; const m = { id: 0, name, token: tok(), conns: new Set() };
      r.members.push(m); rooms.set(r.code, r); return json(res, { code: r.code, token: m.token, id: 0 });
    }
    if (u.pathname === '/api/join') {
      const r = rooms.get(String(b.code || '').toUpperCase()); const name = clean(b.name);
      if (!r) return json(res, { error: 'Oda bulunamadı' }, 404);
      if (!name) return json(res, { error: 'İsim gerekli' }, 400);
      if (r.g) return json(res, { error: 'Oyun başladı' }, 400);
      if (r.members.length >= 6) return json(res, { error: 'Oda dolu (6)' }, 400);
      if (r.members.some(x => x.name.toLowerCase() === name.toLowerCase())) return json(res, { error: 'Bu isim alınmış' }, 400);
      const m = { id: r.members.length, name, token: tok(), conns: new Set() }; r.members.push(m); push(r);
      return json(res, { code: r.code, token: m.token, id: m.id });
    }
    const [r, m] = find(b.code, b.token);
    if (!r || !m) return json(res, { error: 'Oturum geçersiz' }, 401);
    r.last = Date.now();
    if (u.pathname === '/api/start') {
      if (m.id !== 0 || r.g || r.members.length < 2) return json(res, { error: 'Başlatılamaz (en az 2 oyuncu)' }, 400);
      r.g = G.mkGame(r.members.map(x => x.name), crypto.randomInt(1e9)); push(r); return json(res, { ok: true });
    }
    if (u.pathname === '/api/act') {
      if (!r.g) return json(res, { error: 'Oyun başlamadı' }, 400);
      const out = G.act(r.g, m.id, b.action || {}); push(r); return json(res, out);
    }
    return json(res, { error: 'yok' }, 404);
  }
  if (u.pathname === '/api/events') {
    const [r, m] = find(u.searchParams.get('code'), u.searchParams.get('token'));
    if (!r || !m) { res.writeHead(401); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    m.conns.add(res); push(r);
    req.on('close', () => { m.conns.delete(res); push(r); });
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
    if (r.g && !r.g.over) { if (G.tick(r.g, i => r.members[i].conns.size > 0)) push(r); }
    if (Date.now() - r.last > 3 * 3600e3) { rooms.delete(c); }
  }
}, 1000);
setInterval(() => { for (const r of rooms.values()) for (const m of r.members) for (const res of m.conns) res.write(': ping\n\n'); }, 20000);

server.listen(PORT, () => console.log('Arena sunucusu: http://localhost:' + PORT));

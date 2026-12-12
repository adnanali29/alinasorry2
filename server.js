// Tiny server: serves the love-message page, records opens/plays, and an /admin dashboard.
// No dependencies. Run:  node server.js   (PORT env var optional, default 3000)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ADMIN_ID = process.env.ADMIN_ID || '1';
const ADMIN_PASS = process.env.ADMIN_PASS || '1';
const PUB = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
let db = { sessions: {} };
try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch {}
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => fs.writeFile(DB_FILE, JSON.stringify(db, null, 1), () => {}), 300);
}

const adminTokens = new Set();
function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(p => p[0]));
}
const isAdmin = req => adminTokens.has(cookies(req).adm);

function device(ua = '') {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Unknown';
  const br = /Instagram/.test(ua) ? 'Instagram' : /WhatsApp/.test(ua) ? 'WhatsApp' : /FBAN|FBAV/.test(ua) ? 'Facebook'
    : /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox/.test(ua) ? 'Firefox'
    : /Safari/.test(ua) ? 'Safari' : 'Browser';
  return `${os} · ${br}`;
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.ico': 'image/x-icon' };

function sendFile(req, res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    const type = MIME[path.extname(file)] || 'application/octet-stream';
    const range = req.headers.range;
    if (range && type === 'audio/mpeg') { // audio seeking on iPhone needs ranges
      const [s, e] = range.replace('bytes=', '').split('-');
      const start = parseInt(s, 10) || 0, end = e ? parseInt(e, 10) : st.size - 1;
      res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'Cache-Control': type.startsWith('text/html') ? 'no-store' : 'public, max-age=3600' });
    fs.createReadStream(file).pipe(res);
  });
}
function json(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); }
function body(req) {
  return new Promise(r => { let b = ''; req.on('data', c => { b += c; if (b.length > 1e5) req.destroy(); }); req.on('end', () => r(b)); });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;

  // ---------- tracking ----------
  if (p === '/api/track' && req.method === 'POST') {
    let d = {}; try { d = JSON.parse(await body(req)); } catch {}
    if (!d.sid || typeof d.sid !== 'string') return json(res, 400, {});
    const now = new Date().toISOString();
    const s = db.sessions[d.sid] ||= { id: d.sid.slice(0, 12), openedAt: now, device: device(req.headers['user-agent']),
      admin: isAdmin(req), plays: [], completed: null, watchedSeconds: 0, scene: 0, total: d.total || 0, lastSeen: now, left: null };
    s.lastSeen = now;
    s.watchedSeconds = Math.max(s.watchedSeconds, Number(d.seconds) || 0);
    s.scene = Math.max(s.scene, Number(d.scene) || 0);
    if (d.total) s.total = d.total;
    if (d.type === 'play') s.plays.push({ at: now, replay: !!d.replay });
    if (d.type === 'complete' && !s.completed) s.completed = now;
    if (d.type === 'leave') s.left = now;
    save();
    return json(res, 200, { ok: true });
  }

  // ---------- admin ----------
  if (p === '/admin' || p === '/admin/') return sendFile(req, res, path.join(PUB, 'admin.html'));
  if (p === '/api/admin/login' && req.method === 'POST') {
    let d = {}; try { d = JSON.parse(await body(req)); } catch {}
    if (String(d.id) === ADMIN_ID && String(d.pass) === ADMIN_PASS) {
      const t = crypto.randomBytes(24).toString('hex'); adminTokens.add(t);
      res.setHeader('Set-Cookie', `adm=${t}; HttpOnly; Path=/; SameSite=Lax; Max-Age=2592000`);
      return json(res, 200, { ok: true });
    }
    return json(res, 401, { ok: false });
  }
  if (p === '/api/admin/logout') { adminTokens.delete(cookies(req).adm); res.setHeader('Set-Cookie', 'adm=; Path=/; Max-Age=0'); return json(res, 200, { ok: true }); }
  if (p === '/api/admin/stats') {
    if (!isAdmin(req)) return json(res, 401, {});
    return json(res, 200, { sessions: Object.values(db.sessions).sort((a, b) => b.openedAt.localeCompare(a.openedAt)) });
  }
  if (p === '/api/admin/clear' && req.method === 'POST') {
    if (!isAdmin(req)) return json(res, 401, {});
    db = { sessions: {} }; save(); return json(res, 200, { ok: true });
  }

  // ---------- static ----------
  const file = p === '/' ? path.join(PUB, 'index.html') : path.join(PUB, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  sendFile(req, res, file);
}).listen(PORT, () => console.log(`Love page on http://localhost:${PORT}  ·  admin: http://localhost:${PORT}/admin`));

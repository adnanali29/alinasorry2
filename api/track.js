const store = require('../lib/store');
const { isAdmin, device } = require('../lib/auth');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  let d = req.body || {};
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { d = {}; } }
  if (!d.sid || typeof d.sid !== 'string') return res.status(400).json({});
  const now = new Date().toISOString();
  const s = (await store.get(d.sid)) || { id: d.sid.slice(0, 12), openedAt: now, device: device(req.headers['user-agent']),
    admin: isAdmin(req), plays: [], completed: null, watchedSeconds: 0, scene: 0, total: d.total || 0, lastSeen: now, left: null };
  s.lastSeen = now;
  s.watchedSeconds = Math.max(s.watchedSeconds, Number(d.seconds) || 0);
  s.scene = Math.max(s.scene, Number(d.scene) || 0);
  if (d.total) s.total = d.total;
  if (d.type === 'play') s.plays.push({ at: now, replay: !!d.replay });
  if (d.type === 'complete' && !s.completed) s.completed = now;
  if (d.type === 'leave') s.left = now;
  await store.set(d.sid, s);
  res.json({ ok: true });
};

const { check, loginCookie } = require('../../lib/auth');
module.exports = (req, res) => {
  let d = req.body || {}; if (typeof d === 'string') { try { d = JSON.parse(d); } catch { d = {}; } }
  if (req.method === 'POST' && check(d.id, d.pass)) { res.setHeader('Set-Cookie', loginCookie()); return res.json({ ok: true }); }
  res.status(401).json({ ok: false });
};

const store = require('../../lib/store');
const { isAdmin } = require('../../lib/auth');
module.exports = async (req, res) => {
  if (req.method !== 'POST' || !isAdmin(req)) return res.status(401).json({});
  await store.clear(); res.json({ ok: true });
};

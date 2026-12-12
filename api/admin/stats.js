const store = require('../../lib/store');
const { isAdmin } = require('../../lib/auth');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isAdmin(req)) return res.status(401).json({});
  const sessions = (await store.all()).sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  res.json({ sessions, persistent: store.persistent });
};

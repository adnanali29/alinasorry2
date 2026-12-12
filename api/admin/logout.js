module.exports = (req, res) => { res.setHeader('Set-Cookie', 'adm=; Path=/; Max-Age=0'); res.json({ ok: true }); };

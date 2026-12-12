const crypto = require('crypto');
const ID = process.env.ADMIN_ID || '1', PASS = process.env.ADMIN_PASS || '1';
const SECRET = process.env.SESSION_SECRET || ('alina-' + ID + ':' + PASS);
const token = () => crypto.createHmac('sha256', SECRET).update('admin').digest('hex');
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(p => p[0]));
exports.check = (id, pass) => String(id) === ID && String(pass) === PASS;
exports.isAdmin = req => cookies(req).adm === token();
exports.loginCookie = () => `adm=${token()}; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=2592000`;
exports.device = (ua = '') => {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Unknown';
  const br = /Instagram/.test(ua) ? 'Instagram' : /WhatsApp/.test(ua) ? 'WhatsApp' : /FBAN|FBAV/.test(ua) ? 'Facebook'
    : /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'Browser';
  return `${os} · ${br}`;
};

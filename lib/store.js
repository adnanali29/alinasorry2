// Storage for tracking. On Vercel, uses Upstash Redis (env vars added when you
// connect "Upstash for Redis" under the project's Storage tab). Falls back to memory.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const mem = globalThis.__mem || (globalThis.__mem = {});
async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(cmd) });
  return (await r.json()).result;
}
const KEY = 'alina:sessions';
exports.get = async sid => URL_ ? JSON.parse((await redis(['HGET', KEY, sid])) || 'null') : mem[sid] || null;
exports.set = async (sid, s) => URL_ ? redis(['HSET', KEY, sid, JSON.stringify(s)]) : (mem[sid] = s);
exports.all = async () => {
  if (!URL_) return Object.values(mem);
  const flat = (await redis(['HGETALL', KEY])) || [];
  const out = []; for (let i = 1; i < flat.length; i += 2) out.push(JSON.parse(flat[i])); return out;
};
exports.clear = async () => URL_ ? redis(['DEL', KEY]) : Object.keys(mem).forEach(k => delete mem[k]);
exports.persistent = !!URL_;

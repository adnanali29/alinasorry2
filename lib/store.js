// Storage for tracking.
// 1) Postgres (Neon) if DATABASE_URL / POSTGRES_URL is set in Vercel env vars
// 2) Upstash Redis if KV_REST_API_URL / UPSTASH_REDIS_REST_URL is set
// 3) otherwise in-memory (resets often on Vercel)
const PG = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const RURL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const RTOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

let impl;
if (PG) {
  const { neon } = require('@neondatabase/serverless');
  const sql = neon(PG);
  let ready;
  const init = () => ready || (ready = sql`CREATE TABLE IF NOT EXISTS alina_sessions (sid text PRIMARY KEY, data jsonb NOT NULL, updated_at timestamptz DEFAULT now())`);
  impl = {
    kind: 'postgres',
    get: async sid => { await init(); const r = await sql`SELECT data FROM alina_sessions WHERE sid = ${sid}`; return r[0] ? r[0].data : null; },
    set: async (sid, s) => { await init(); await sql`INSERT INTO alina_sessions (sid, data) VALUES (${sid}, ${JSON.stringify(s)}::jsonb)
      ON CONFLICT (sid) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`; },
    all: async () => { await init(); return (await sql`SELECT data FROM alina_sessions`).map(r => r.data); },
    clear: async () => { await init(); await sql`DELETE FROM alina_sessions`; },
  };
} else if (RURL) {
  const redis = async cmd => (await (await fetch(RURL, { method: 'POST', headers: { Authorization: `Bearer ${RTOKEN}` }, body: JSON.stringify(cmd) })).json()).result;
  const KEY = 'alina:sessions';
  impl = {
    kind: 'redis',
    get: async sid => JSON.parse((await redis(['HGET', KEY, sid])) || 'null'),
    set: (sid, s) => redis(['HSET', KEY, sid, JSON.stringify(s)]),
    all: async () => { const f = (await redis(['HGETALL', KEY])) || []; const o = []; for (let i = 1; i < f.length; i += 2) o.push(JSON.parse(f[i])); return o; },
    clear: () => redis(['DEL', KEY]),
  };
} else {
  const mem = globalThis.__mem || (globalThis.__mem = {});
  impl = { kind: 'memory', get: async sid => mem[sid] || null, set: async (sid, s) => { mem[sid] = s; }, all: async () => Object.values(mem), clear: async () => { for (const k in mem) delete mem[k]; } };
}
module.exports = { ...impl, persistent: impl.kind !== 'memory' };

// Ultrabullet aim trainer: stats sync (Cloudflare Worker with a D1 database bound as DB).
//
//   GET /v1/stats   returns the signed-in player's saved stats
//   PUT /v1/stats   saves them (JSON body, at most 400 KB)
//
// Requests carry the player's Lichess token (Authorization: Bearer ...). The Worker asks Lichess
// who the token belongs to and files the stats under that Lichess account. The token is never stored.
//
// Table: CREATE TABLE IF NOT EXISTS stats (user TEXT PRIMARY KEY, username TEXT, data TEXT NOT NULL, updated INTEGER NOT NULL);

const ORIGINS = ['https://avichess.github.io'];
const MAX_BODY = 400000;

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    const json = (body, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (new URL(req.url).pathname !== '/v1/stats') return json({ error: 'not found' }, 404);
    if (req.method !== 'GET' && req.method !== 'PUT') return json({ error: 'method not allowed' }, 405);

    // Who is this? Lichess answers for the token.
    const auth = req.headers.get('Authorization') || '';
    if (!/^Bearer [\w.\-~+/=]{8,300}$/.test(auth)) return json({ error: 'sign in with Lichess' }, 401);
    let account;
    try {
      const who = await fetch('https://lichess.org/api/account', { headers: { Authorization: auth } });
      if (who.status === 401) return json({ error: 'sign in with Lichess' }, 401);
      if (!who.ok) return json({ error: 'Lichess is unavailable' }, 502);
      account = await who.json();
    } catch (e) {
      return json({ error: 'Lichess is unavailable' }, 502);
    }
    const user = String(account.id || '').toLowerCase();
    if (!user) return json({ error: 'sign in with Lichess' }, 401);

    if (req.method === 'GET') {
      const row = await env.DB.prepare('SELECT data, updated FROM stats WHERE user = ?1').bind(user).first();
      return json({ user, data: row ? JSON.parse(row.data) : null, updated: row ? row.updated : 0 });
    }

    const body = await req.text();
    if (body.length > MAX_BODY) return json({ error: 'too large' }, 413);
    let data;
    try { data = JSON.parse(body); } catch (e) { return json({ error: 'not JSON' }, 400); }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return json({ error: 'not a stats object' }, 400);
    const updated = Date.now();
    await env.DB.prepare(
      'INSERT INTO stats (user, username, data, updated) VALUES (?1, ?2, ?3, ?4) ' +
      'ON CONFLICT(user) DO UPDATE SET username = ?2, data = ?3, updated = ?4'
    ).bind(user, String(account.username || user), JSON.stringify(data), updated).run();
    return json({ ok: true, updated });
  },
};

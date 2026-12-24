// Ultrabullet aim trainer: stats sync and shared replays (Cloudflare Worker with a D1 database bound as DB).
//
//   GET    /v1/stats         returns the signed-in player's saved stats
//   PUT    /v1/stats         saves them (JSON body, at most 400 KB)
//   POST   /v1/replays       shares a replay (JSON body, at most 1 MB); answers {id}
//   GET    /v1/replays/{id}  anyone with the link can load a shared replay
//   DELETE /v1/replays/{id}  the player who shared it deletes the link
//
// Requests that save or delete carry the player's Lichess token (Authorization: Bearer ...). The Worker asks
// Lichess who the token belongs to and files everything under that Lichess account. The token is never stored.
//
// Tables:
//   CREATE TABLE IF NOT EXISTS stats (user TEXT PRIMARY KEY, username TEXT, data TEXT NOT NULL, updated INTEGER NOT NULL);
//   CREATE TABLE IF NOT EXISTS replays (id TEXT PRIMARY KEY, user TEXT NOT NULL, username TEXT, data TEXT NOT NULL, created INTEGER NOT NULL);
//   CREATE INDEX IF NOT EXISTS replays_user ON replays (user);

const ORIGINS = ['https://avichess.github.io'];
const MAX_BODY = 400000;
const MAX_REPLAY = 1000000;
const MAX_REPLAYS_PER_PLAYER = 300;
const ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    const json = (body, status = 200, cache = 'no-store') =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': cache } });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const path = new URL(req.url).pathname;
    const one = /^\/v1\/replays\/([A-Za-z0-9]{6,16})$/.exec(path);
    if (path !== '/v1/stats' && path !== '/v1/replays' && !one) return json({ error: 'not found' }, 404);

    // A shared replay is public: no sign-in needed to watch it.
    if (one && req.method === 'GET') {
      const row = await env.DB.prepare('SELECT username, data, created FROM replays WHERE id = ?1').bind(one[1]).first();
      if (!row) return json({ error: 'not found' }, 404);
      return json({ id: one[1], username: row.username, created: row.created, data: JSON.parse(row.data) }, 200, 'public, max-age=60');
    }
    const allowed = path === '/v1/stats' ? ['GET', 'PUT'] : one ? ['DELETE'] : ['POST'];
    if (!allowed.includes(req.method)) return json({ error: 'method not allowed' }, 405);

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
    const username = String(account.username || user);

    if (one) {
      const done = await env.DB.prepare('DELETE FROM replays WHERE id = ?1 AND user = ?2').bind(one[1], user).run();
      const gone = done && done.meta ? done.meta.changes : 1;
      return gone ? json({ ok: true }) : json({ error: 'not found' }, 404);
    }

    if (path === '/v1/stats' && req.method === 'GET') {
      const row = await env.DB.prepare('SELECT data, updated FROM stats WHERE user = ?1').bind(user).first();
      return json({ user, data: row ? JSON.parse(row.data) : null, updated: row ? row.updated : 0 });
    }

    const body = await req.text();
    if (body.length > (path === '/v1/stats' ? MAX_BODY : MAX_REPLAY)) return json({ error: 'too large' }, 413);
    let data;
    try { data = JSON.parse(body); } catch (e) { return json({ error: 'not JSON' }, 400); }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return json({ error: 'not an object' }, 400);

    if (path === '/v1/replays') {
      if (data.v !== 1 || !Array.isArray(data.pt) || !Array.isArray(data.snaps)) return json({ error: 'not a replay' }, 400);
      const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM replays WHERE user = ?1').bind(user).first();
      if (count && count.n >= MAX_REPLAYS_PER_PLAYER) return json({ error: 'too many shared replays' }, 429);
      const bytes = crypto.getRandomValues(new Uint8Array(10));
      const id = Array.from(bytes, b => ID_CHARS[b % ID_CHARS.length]).join('');
      await env.DB.prepare('INSERT INTO replays (id, user, username, data, created) VALUES (?1, ?2, ?3, ?4, ?5)')
        .bind(id, user, username, JSON.stringify(data), Date.now()).run();
      return json({ id });
    }

    const updated = Date.now();
    await env.DB.prepare(
      'INSERT INTO stats (user, username, data, updated) VALUES (?1, ?2, ?3, ?4) ' +
      'ON CONFLICT(user) DO UPDATE SET username = ?2, data = ?3, updated = ?4'
    ).bind(user, username, JSON.stringify(data), updated).run();
    return json({ ok: true, updated });
  },
};

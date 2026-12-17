// HTTP API for live rooms. Used by the Vite dev server (plugin) and by server/index.js.
//   GET  /api/health                     -> { ok, lanUrls }
//   POST /api/rooms                      -> create { restaurantId, name } -> { room, you, version }
//   GET  /api/rooms/:code                -> { room, version }
//   POST /api/rooms/:code/actions        -> { action, actorId } -> { room, you, flash, version }
//   GET  /api/rooms/:code/events         -> server-sent events, one `data:` line per room update
import os from 'node:os';
import { createRoomStore } from './rooms.js';

export function lanUrls(port) {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if ((a.family === 'IPv4' || a.family === 4) && !a.internal) out.push(`http://${a.address}:${port}/`);
    }
  }
  return out;
}

const send = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

const readJson = (req) => new Promise((resolve) => {
  let raw = '';
  req.on('data', (c) => { raw += c; if (raw.length > 200_000) req.destroy(); });
  req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve(null); } });
  req.on('error', () => resolve(null));
});

export function createApi() {
  const store = createRoomStore();

  return async function handleApi(req, res, next) {
    const url = new URL(req.url, 'http://local');
    if (!url.pathname.startsWith('/api/')) return next ? next() : false;
    const parts = url.pathname.split('/').filter(Boolean); // ['api', 'rooms', CODE, 'actions']

    if (req.method === 'GET' && parts[1] === 'health') {
      return send(res, 200, { ok: true, lanUrls: lanUrls(req.socket.localPort) });
    }

    if (parts[1] === 'rooms' && parts.length === 2 && req.method === 'POST') {
      const body = await readJson(req);
      if (!body) return send(res, 400, { error: 'Bad request.' });
      const r = store.create({ restaurantId: body.restaurantId, name: body.name || '' });
      if (r.error) return send(res, 400, { error: r.error });
      return send(res, 201, { room: r.entry.room, version: r.entry.version, you: r.you });
    }

    const code = (parts[2] || '').toUpperCase();
    if (parts[1] === 'rooms' && code) {
      if (parts.length === 3 && req.method === 'GET') {
        const e = store.get(code);
        return e ? send(res, 200, { room: e.room, version: e.version }) : send(res, 404, { error: 'No room found with that code.' });
      }
      if (parts[3] === 'actions' && req.method === 'POST') {
        const body = await readJson(req);
        if (!body?.action?.type) return send(res, 400, { error: 'Bad request.' });
        const r = store.apply(code, body.action, body.actorId || null);
        if (r.error) return send(res, r.status || 400, { error: r.error });
        return send(res, 200, { room: r.entry.room, version: r.entry.version, you: r.you, flash: r.flash });
      }
      if (parts[3] === 'events' && req.method === 'GET') {
        const e = store.get(code);
        if (!e) return send(res, 404, { error: 'No room found with that code.' });
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
        const push = (entry) => res.write(`data: ${JSON.stringify({ room: entry.room, version: entry.version })}\n\n`);
        push(e);
        const unsub = store.subscribe(code, push);
        const ping = setInterval(() => res.write(': ping\n\n'), 20000);
        req.on('close', () => { clearInterval(ping); unsub(); });
        return;
      }
    }
    return send(res, 404, { error: 'Not found.' });
  };
}

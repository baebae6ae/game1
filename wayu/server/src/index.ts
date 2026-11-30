// 와유 meeting place. Walkers on the same highland see each other: where they are, how they sit, their greetings
// (읍, a wave, a nod) and a handful of fixed phrases. Nothing free-form is ever relayed: every message is checked
// field by field, numbers are clamped, phrases and greetings are small indexes, and each connection is rate-limited.
// No names, no accounts, nothing stored: a room only lives in memory while people are in it.
import { DurableObject } from 'cloudflare:workers';

const ROOM_CAP = 30;            // walkers per highland; the client moves on to the next one when it is full
const ROOMS = 20;
const PHRASES = 8, EMOTES = 3, LOOKS = 6;
const ALLOWED_ORIGINS = [/^https:\/\/baebae6ae\.github\.io$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];

type Env = { ROOM: DurableObjectNamespace<WayuRoom> };
type Peer = { id: number; robe: number; sash: number; st: number[] | null; tPos: number; tTalk: number; tGreet: number; budget: number; tBudget: number };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/') return new Response('와유 meeting place is open\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (url.pathname !== '/ws') return new Response('not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', { status: 426 });
    const origin = req.headers.get('Origin') || '';
    if (!ALLOWED_ORIGINS.some(r => r.test(origin))) return new Response('forbidden', { status: 403 });
    const n = Math.max(1, Math.min(ROOMS, parseInt(url.searchParams.get('room') || '1', 10) || 1));
    return env.ROOM.get(env.ROOM.idFromName('highland-' + n)).fetch(req);
  },
};

const num = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null;
const int = (v: unknown, n: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? (v as number) : null;

export class WayuRoom extends DurableObject<Env> {
  async fetch(req: Request): Promise<Response> {
    const live = this.ctx.getWebSockets();
    if (live.length >= ROOM_CAP) {
      // say so plainly, so the walker can try the next highland
      const p = new WebSocketPair(); p[1].accept(); p[1].send(JSON.stringify({ t: 'full' })); p[1].close(4000, 'full');
      return new Response(null, { status: 101, webSocket: p[0] });
    }
    const url = new URL(req.url);
    const robe = int(Number(url.searchParams.get('robe')), LOOKS) ?? 0, sash = int(Number(url.searchParams.get('sash')), LOOKS) ?? 0;
    const used = new Set(live.map(w => (w.deserializeAttachment() as Peer).id));
    let id = 1; while (used.has(id)) id++;
    const pair = new WebSocketPair(), [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server);
    const me: Peer = { id, robe, sash, st: null, tPos: 0, tTalk: 0, tGreet: 0, budget: 40, tBudget: Date.now() };
    server.serializeAttachment(me);
    // tell the newcomer who is already here, and everyone else that someone arrived
    const others = live.map(w => w.deserializeAttachment() as Peer).map(p => ({ id: p.id, robe: p.robe, sash: p.sash, st: p.st }));
    server.send(JSON.stringify({ t: 'welcome', id, others }));
    this.broadcast({ t: 'join', id, robe, sash }, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > 200) return;
    const me = ws.deserializeAttachment() as Peer, now = Date.now();
    // a simple token bucket: about 8 messages a second, short bursts allowed
    me.budget = Math.min(40, me.budget + (now - me.tBudget) / 125); me.tBudget = now;
    if (me.budget < 1) { ws.serializeAttachment(me); return; }
    me.budget -= 1;
    let m: any; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'p') {
      // where I am: x, y, z, heading, mode (0 walk, 1 sit, 2 boat), pastime (0..5)
      const x = num(m.x, -260, 260), y = num(m.y, -20, 80), z = num(m.z, -260, 260), yaw = num(m.yaw, -1e4, 1e4), mode = int(m.m, 3), act = int(m.a, 6);
      if (x === null || y === null || z === null || yaw === null || mode === null || act === null) return;
      if (now - me.tPos < 100) { ws.serializeAttachment(me); return; }
      me.tPos = now; me.st = [Math.round(x * 100) / 100, Math.round(y * 100) / 100, Math.round(z * 100) / 100, Math.round(yaw * 1000) / 1000, mode, act];
      ws.serializeAttachment(me);
      this.broadcast({ t: 'p', id: me.id, st: me.st }, ws);
    } else if (m.t === 'e' || m.t === 's') {
      // a greeting (e) or one of the fixed phrases (s): an index, never text; each at most once every 1.5 seconds
      const greet = m.t === 'e', k = int(m.k, greet ? EMOTES : PHRASES);
      if (k === null || now - (greet ? me.tGreet : me.tTalk) < 1500) { ws.serializeAttachment(me); return; }
      if (greet) me.tGreet = now; else me.tTalk = now; ws.serializeAttachment(me);
      this.broadcast({ t: m.t, id: me.id, k }, ws);
    }
  }

  async webSocketClose(ws: WebSocket) { this.leave(ws); }
  async webSocketError(ws: WebSocket) { this.leave(ws); }

  private leave(ws: WebSocket) {
    const me = ws.deserializeAttachment() as Peer | null;
    try { ws.close(1000, 'bye'); } catch { /* already closed */ }
    if (me) this.broadcast({ t: 'leave', id: me.id }, ws);
  }
  private broadcast(msg: object, except?: WebSocket) {
    const s = JSON.stringify(msg);
    for (const w of this.ctx.getWebSockets()) if (w !== except) { try { w.send(s); } catch { /* gone */ } }
  }
}

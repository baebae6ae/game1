// 와유 meeting place. Walkers on the same highland see each other: where they are, how they sit, their greetings
// (읍, a wave, a nod), a handful of fixed phrases and a nickname made of two words from fixed lists. Nothing
// free-form is ever relayed: every message is checked field by field, numbers are clamped, phrases, greetings and
// nickname words are small indexes, each connection is rate-limited and each address may hold only a few seats.
// No accounts. Rooms are the public highlands 1..20, or a friends' highland named by a short code shared in an
// invitation link. A friends' highland can also be watched without taking a seat: those who hold its link (while they
// walk elsewhere) hear who is there, so friends can find each other at any hour. It keeps one small thing: a list
// of who has dropped by (their nickname word numbers, type number and when; at most 40, gone after 45 days), shown
// to the friend who sent the link.
import { DurableObject } from 'cloudflare:workers';

const ROOM_CAP = 30;            // walkers per highland; the client moves on to the next one when it is full
const ROOMS = 20;
const PHRASES = 8, EMOTES = 3, LOOKS = 6, NICK_A = 16, NICK_B = 16, TYPES = 12, PER_IP = 3;
const WATCH_CAP = 60, WATCH_PER_IP = 8;      // watchers of a friends' highland (they hold no seat and send nothing)
const LOG_MAX = 40, LOG_DAYS = 45;
// traces (자취) left on a friends' highland: who (word numbers, type), at which named place, doing what, a fixed note,
// the season and hour, and whom it answers. Numbers only; at most 60 per highland and 4 per person, gone after 30 days.
const PLACES = 24, NOTES = 10, ACTS = 6, TRACE_MAX = 60, TRACE_PER = 4, TRACE_DAYS = 30;
// where the game is served: GitHub Pages, the Cloudflare Pages project (wayu.pages.dev and its preview addresses),
// the game's own domain, and local development.
const ALLOWED_ORIGINS = [/^https:\/\/(www\.)?wayuwalk\.com$/, /^https:\/\/baebae6ae\.github\.io$/, /^https:\/\/([a-z0-9-]+\.)?wayu(-[a-z0-9]+)?\.pages\.dev$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];

type Env = { ROOM: DurableObjectNamespace<WayuRoom> };
type Peer = { id: number; ip: string; robe: number; sash: number; na: number; nb: number; ty: number; st: number[] | null; tPos: number; tTalk: number; tGreet: number; budget: number; tBudget: number };
type Watcher = { w: 1; id: number; ip: string; na: number; nb: number; ty: number; tTr?: number };
type Trace = { na: number; nb: number; ty: number; pl: number; a: number; k: number; s: number; h: number; t: number; rn: number; rb: number; rt: number };
type Visit = { na: number; nb: number; ty: number; first: number; t: number };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/') return new Response('와유 meeting place is open\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (url.pathname !== '/ws') return new Response('not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', { status: 426 });
    const origin = req.headers.get('Origin') || '';
    if (!ALLOWED_ORIGINS.some(r => r.test(origin))) return new Response('forbidden', { status: 403 });
    const r = url.searchParams.get('room') || '1', friend = /^f-([a-z0-9]{4,8})$/.exec(r);
    const name = friend ? 'friends-' + friend[1] : 'highland-' + Math.max(1, Math.min(ROOMS, parseInt(r, 10) || 1));
    return env.ROOM.get(env.ROOM.idFromName(name)).fetch(req);
  },
};

const num = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null;
const int = (v: unknown, n: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? (v as number) : null;

const full = () => { const p = new WebSocketPair(); p[1].accept(); p[1].send(JSON.stringify({ t: 'full' })); p[1].close(4000, 'full'); return new Response(null, { status: 101, webSocket: p[0] }); };

export class WayuRoom extends DurableObject<Env> {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url), ip = req.headers.get('CF-Connecting-IP') || '?';
    const friends = /^f-[a-z0-9]{4,8}$/.test(url.searchParams.get('room') || '');
    const q = (k: string, n: number) => int(Number(url.searchParams.get(k)), n) ?? 0;
    const na = q('na', NICK_A), nb = q('nb', NICK_B), ty = int(Number(url.searchParams.get('ty')), TYPES) ?? -1;   // which 산수 유형 (-1: none yet)
    const visit = friends && url.searchParams.get('v') === '1', own = friends && url.searchParams.get('own') === '1';
    const pair = new WebSocketPair(), [client, server] = [pair[0], pair[1]];

    if (friends && url.searchParams.get('watch') === '1') {
      // someone holding this highland's link, walking elsewhere: they hear who is here, nothing more
      const ws = this.ctx.getWebSockets('watch');
      if (ws.length >= WATCH_CAP || ws.filter(w => (w.deserializeAttachment() as Watcher).ip === ip).length >= WATCH_PER_IP) return full();
      const used = new Set(ws.map(w => (w.deserializeAttachment() as Watcher).id));
      let id = 1001; while (used.has(id)) id++;
      this.ctx.acceptWebSocket(server, ['watch']);
      server.serializeAttachment({ w: 1, id, ip, na, nb, ty } satisfies Watcher);
      server.send(JSON.stringify({ t: 'hi', id }));
      if (visit) await this.visited(na, nb, ty);
      if (own) server.send(JSON.stringify({ t: 'log', visits: await this.log() }));
      server.send(JSON.stringify({ t: 'traces', list: await this.traces() }));
      this.here();
      return new Response(null, { status: 101, webSocket: client });
    }

    const live = this.ctx.getWebSockets('peer');
    const fromIp = live.filter(w => (w.deserializeAttachment() as Peer).ip === ip).length;
    if (live.length >= ROOM_CAP || fromIp >= PER_IP) return full();   // say so plainly, so the walker can try the next highland
    const robe = q('robe', LOOKS), sash = q('sash', LOOKS);
    const used = new Set(live.map(w => (w.deserializeAttachment() as Peer).id));
    let id = 1; while (used.has(id)) id++;
    this.ctx.acceptWebSocket(server, ['peer']);
    const me: Peer = { id, ip, robe, sash, na, nb, ty, st: null, tPos: 0, tTalk: 0, tGreet: 0, budget: 40, tBudget: Date.now() };
    server.serializeAttachment(me);
    // tell the newcomer who is already here, and everyone else that someone arrived
    const others = live.map(w => w.deserializeAttachment() as Peer).map(p => ({ id: p.id, robe: p.robe, sash: p.sash, na: p.na, nb: p.nb, ty: p.ty ?? -1, st: p.st }));
    server.send(JSON.stringify({ t: 'welcome', id, others }));
    this.broadcast({ t: 'join', id, robe, sash, na, nb, ty }, server);
    if (visit) await this.visited(na, nb, ty);
    if (own) server.send(JSON.stringify({ t: 'log', visits: await this.log() }));
    if (friends) this.here();
    return new Response(null, { status: 101, webSocket: client });
  }

  /** who is on this highland or holding its link right now, for the watchers */
  private here(gone?: WebSocket) {
    const watchers = this.ctx.getWebSockets('watch').filter(w => w !== gone); if (!watchers.length) return;
    const who = [
      ...this.ctx.getWebSockets('peer').filter(w => w !== gone).map(w => w.deserializeAttachment() as Peer).filter(Boolean).map(p => ({ id: p.id, na: p.na, nb: p.nb, ty: p.ty, w: 0 })),
      ...watchers.map(w => w.deserializeAttachment() as Watcher).filter(Boolean).map(p => ({ id: p.id, na: p.na, nb: p.nb, ty: p.ty, w: 1 })),
    ];
    const s = JSON.stringify({ t: 'here', who });
    for (const w of watchers) { try { w.send(s); } catch { /* gone */ } }
  }
  private async log(): Promise<Visit[]> {
    const cut = Date.now() - LOG_DAYS * 864e5;
    return ((await this.ctx.storage.get<Visit[]>('log')) || []).filter(v => v.t > cut);
  }
  /** remember that someone holding the link came by (written at most every ten minutes per visitor) */
  private async visited(na: number, nb: number, ty: number) {
    const now = Date.now(), log = await this.log(), old = log.find(v => v.na === na && v.nb === nb && v.ty === ty);
    if (old && now - old.t < 6e5) return;
    const next = [{ na, nb, ty, first: old ? old.first : now, t: now }, ...log.filter(v => v !== old)].slice(0, LOG_MAX);
    await this.ctx.storage.put('log', next);
  }

  private async traces(): Promise<Trace[]> {
    const cut = Date.now() - TRACE_DAYS * 864e5;
    return ((await this.ctx.storage.get<Trace[]>('traces')) || []).filter(v => v.t > cut);
  }
  /** a trace from someone holding this highland's link; their newest at a place replaces their older one there */
  private async leaveTrace(w: Watcher, m: any) {
    const pl = int(m.pl, PLACES), a = int(m.a, ACTS), s = int(m.s, 4), h = num(m.h, 0, 24);
    const k = m.k === -1 ? -1 : int(m.k, NOTES);
    const re = Array.isArray(m.re) && m.re.length === 3 && m.re[0] !== -1 ? [int(m.re[0], NICK_A), int(m.re[1], NICK_B), m.re[2] === -1 ? -1 : int(m.re[2], TYPES)] : [-1, -1, -1];
    if (pl === null || a === null || s === null || h === null || k === null || re.some(x => x === null)) return;
    const tr: Trace = { na: w.na, nb: w.nb, ty: w.ty, pl, a, k, s, h: Math.round(h * 10) / 10, t: Date.now(), rn: re[0]!, rb: re[1]!, rt: re[2]! };
    const mine = (v: Trace) => v.na === tr.na && v.nb === tr.nb && v.ty === tr.ty;
    let list = (await this.traces()).filter(v => !(mine(v) && v.pl === tr.pl));
    const own = list.filter(mine); if (own.length >= TRACE_PER) { const drop = own.sort((x, y) => x.t - y.t)[0]; list = list.filter(v => v !== drop); }
    list = [tr, ...list].slice(0, TRACE_MAX);
    await this.ctx.storage.put('traces', list);
    const msg = JSON.stringify({ t: 'trace', tr });
    for (const x of this.ctx.getWebSockets()) { try { x.send(msg); } catch { /* gone */ } }
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > 200) return;
    const me = ws.deserializeAttachment() as Peer, now = Date.now();
    if (!me) return;
    if ((me as unknown as Watcher).w) {
      // watchers only listen, except to leave a trace (at most one every three seconds)
      const w = me as unknown as Watcher;
      let m: any; try { m = JSON.parse(raw); } catch { return; }
      if (!m || m.t !== 'tr' || now - (w.tTr || 0) < 3000) return;
      w.tTr = now; ws.serializeAttachment(w);
      await this.leaveTrace(w, m);
      return;
    }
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
    const me = ws.deserializeAttachment() as (Peer & { w?: 1 }) | null;
    try { ws.close(1000, 'bye'); } catch { /* already closed */ }
    if (me && !me.w) this.broadcast({ t: 'leave', id: me.id }, ws);
    this.here(ws);
  }
  private broadcast(msg: object, except?: WebSocket) {
    const s = JSON.stringify(msg);
    for (const w of this.ctx.getWebSockets('peer')) if (w !== except) { try { w.send(s); } catch { /* gone */ } }
  }
}

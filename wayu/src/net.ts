// Walking together: other people on the same highland appear as fellow scholars. Only where they are, how they sit,
// their greetings and a few fixed phrases travel between us; no names, no free text. If the meeting place cannot be
// reached the walk simply carries on alone, trying again now and then.
import * as THREE from 'three';
import { figure, pose, Figure, PoseState, Look, Act, Mode, Emote, EMOTE_TIME, ACTS } from './walker';
import { boatMesh } from './world';
import { damp, angDiff, clamp } from './util';
import { nickName } from './types';

export const PHRASES = ['좋은 날이오', '쉬어 가시오', '꽃이 곱구려', '차 한잔 하시겠소', '달이 밝구려', '고맙소', '또 봅시다', '평안하시오'];
export const EMOTES: Emote[] = ['bow', 'wave', 'nod'];
const MODES: Mode[] = ['walk', 'sit', 'boat'];
const SERVER: string = (import.meta.env.VITE_WAYU_SERVER as string) || '';
let onFull: (() => void) | undefined;
export const whenFriendRoomFull = (f: () => void) => { onFull = f; };
export const netAvailable = !!SERVER;

type Other = { id: number; nick: string; na: number; nb: number; ty: number; tag: HTMLElement; blob: THREE.Mesh; fig: Figure; st: PoseState; to: THREE.Vector3; toYaw: number; seen: number; boat: THREE.Group | null; bubble: HTMLElement; bubbleT: number };

/** onWelcome hears, once per connection, where everyone already on this highland is (for starting near someone) */
/** nameOf gives the name a friend chose, for friends whose link I opened (names never travel through the server:
 *  the link carried it, along with the nickname words and type it is matched by) */
export function buildNet(scene: THREE.Scene, look: Look & { na: number; nb: number; ty?: number }, onCount: (n: number) => void, onWelcome?: (spots: { x: number; y: number; z: number; mode: Mode }[]) => void, nameOf?: (na: number, nb: number, ty: number) => string) {
  const others = new Map<number, Other>();
  const layer = document.getElementById('bubbles')!;
  let ws: WebSocket | null = null, want = false, room: string | number = 1, hiddenT = 0, retry = 0, retryT = 0, myId = 0, lastSend = 0, lastSent = '';
  const myBubble = bubbleEl(); let myBubbleT = 0;
  // my own label, so I know what the others see me as (whenever I am walking)
  const myTag = document.createElement('div'); myTag.className = 'nametag me'; layer.appendChild(myTag);
  const label = (na: number, nb: number, ty: number) => nameOf?.(na, nb, ty) || nickName(na, nb);

  function bubbleEl() { const b = document.createElement('div'); b.className = 'bubble'; layer.appendChild(b); return b; }
  function add(id: number, robe: number, sash: number, st: number[] | null, na = 0, nb = 0, ty = -1) {
    if (others.has(id)) return;
    const fig = figure({ robe, sash, ty: Number.isInteger(ty) ? ty : -1 }); scene.add(fig.root);
    const blob = new THREE.Mesh(blobGeo, blobMat); blob.rotation.x = -Math.PI / 2; scene.add(blob);
    const nick = label(na, nb, ty), tag = document.createElement('div'); tag.className = 'nametag'; tag.textContent = nick; layer.appendChild(tag);
    const o: Other = { id, nick, na, nb, ty, tag, blob, fig, st: { pos: new THREE.Vector3(), yaw: 0, mode: 'walk', act: 'look', vel: 0, phase: 0, sitK: 0, napK: 0, eatT: 0, emote: null, emoteT: 0 }, to: new THREE.Vector3(), toYaw: 0, seen: performance.now(), boat: null, bubble: bubbleEl(), bubbleT: 0 };
    fig.root.visible = false; others.set(id, o);
    if (st) place(o, st, true);
    onCount(others.size);
  }
  function remove(id: number) {
    const o = others.get(id); if (!o) return;
    scene.remove(o.fig.root); scene.remove(o.blob); o.tag.remove(); if (o.boat) scene.remove(o.boat); o.bubble.remove(); others.delete(id); onCount(others.size);
  }
  function place(o: Other, st: number[], snap = false) {
    const [x, y, z, yaw, m, a] = st;
    o.to.set(x, y, z); o.toYaw = yaw; o.st.mode = MODES[m] || 'walk'; o.st.act = ACTS[a] || 'look'; o.seen = performance.now();
    if (snap || !o.fig.root.visible) { o.st.pos.copy(o.to); o.st.yaw = yaw; o.fig.root.visible = true; }
  }
  function say(o: { bubble: HTMLElement }, k: number) { o.bubble.textContent = PHRASES[k] || ''; o.bubble.classList.add('on'); }

  function connect() {
    if (!SERVER || ws) return;
    const url = SERVER.replace(/^http/, 'ws').replace(/\/$/, '') + `/ws?room=${room}&robe=${look.robe}&sash=${look.sash}&na=${look.na}&nb=${look.nb}&ty=${look.ty ?? -1}`;
    let s: WebSocket; try { s = new WebSocket(url); } catch { schedule(); return; }
    ws = s;
    s.onmessage = e => {
      let m: any; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'full') { if (typeof room === 'number') room = room % 20 + 1; else { onFull?.(); room = 1; } return; }   // the close that follows reconnects (a full friends' room falls back to the public one)
      if (m.t === 'welcome') {
        myId = m.id; retry = 0; for (const o of m.others) add(o.id, o.robe, o.sash, o.st, o.na, o.nb, o.ty); lastSent = '';
        onWelcome?.(m.others.filter((o: any) => Array.isArray(o.st)).map((o: any) => ({ x: o.st[0], y: o.st[1], z: o.st[2], mode: MODES[o.st[4]] || 'walk' })));
      }
      else if (m.t === 'join') add(m.id, m.robe, m.sash, null, m.na, m.nb, m.ty);
      else if (m.t === 'leave') remove(m.id);
      else if (m.t === 'p') { const o = others.get(m.id); if (o) place(o, m.st); }
      else if (m.t === 'e') { const o = others.get(m.id); if (o) { o.st.emote = EMOTES[m.k] || 'bow'; o.st.emoteT = EMOTE_TIME; o.seen = performance.now(); } }
      else if (m.t === 's') { const o = others.get(m.id); if (o) { say(o, m.k); o.bubbleT = 4.5; o.seen = performance.now(); } }
    };
    s.onclose = () => { if (ws === s) { ws = null; for (const id of [...others.keys()]) remove(id); myId = 0; } if (want && !document.hidden) schedule(); };
    s.onerror = () => { /* onclose follows */ };
  }
  // a page left in the background lets go of its seat after a minute (saves the shared server's quota), and
  // comes back when it is looked at again
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenT = window.setTimeout(() => { if (ws) { const s = ws; ws = null; s.close(); for (const id of [...others.keys()]) remove(id); myId = 0; } }, 60000);
    else { clearTimeout(hiddenT); if (want && !ws) { retry = 0; retryT = 0; connect(); } }
  });
  function schedule() { retry++; retryT = performance.now() + Math.min(30000, 1200 * retry); }
  const send = (o: object) => { if (ws && ws.readyState === 1 && myId) ws.send(JSON.stringify(o)); };

  return {
    get connected() { return !!(ws && ws.readyState === 1 && myId); },
    get count() { return others.size; },
    get room() { return room; },
    /** move to a public highland (number) or a friends' one ('f-code'), reconnecting if connected */
    setRoom(r: string | number) { if (r === room) return; room = r; if (ws) { const s = ws; ws = null; s.close(); for (const id of [...others.keys()]) remove(id); myId = 0; onCount(0); } if (want) { retry = 0; retryT = 0; connect(); } },
    /** a new nickname is sent by reconnecting (it travels with the join) */
    renick() { if (ws) { const s = ws; ws = null; s.close(); for (const id of [...others.keys()]) remove(id); myId = 0; if (want) { retry = 0; retryT = 0; connect(); } } },
    setEnabled(v: boolean) {
      want = v && netAvailable;
      if (want) { retry = 0; retryT = 0; connect(); }
      else if (ws) { const s = ws; ws = null; s.close(); for (const id of [...others.keys()]) remove(id); myId = 0; onCount(0); }
    },
    /** names may have become known (a friend's link was opened) */
    relabel() { for (const o of others.values()) { o.nick = label(o.na, o.nb, o.ty); o.tag.textContent = o.nick; } },
    /** where the others are (for picking a free seat in a pavilion) */
    positions: () => [...others.values()].map(o => o.to),
    /** where people are sitting right now (pavilions light up for them) */
    sitters: () => [...others.values()].filter(o => o.st.mode === 'sit').map(o => o.to),
    greet(k: number) { send({ t: 'e', k }); },
    phrase(k: number) { send({ t: 's', k }); say({ bubble: myBubble }, k); myBubbleT = 4.5; },
    update(dt: number, t: number, me: { pos: THREE.Vector3; yaw: number; mode: Mode; act: Act; vel: number }, camera: THREE.Camera, w: number, h: number, showMine = false) {
      if (want && !ws && performance.now() > retryT) connect();
      // my own state: a few times a second while moving, a quiet heartbeat while still
      const now = performance.now(), msg = { t: 'p', x: +me.pos.x.toFixed(2), y: +me.pos.y.toFixed(2), z: +me.pos.z.toFixed(2), yaw: +me.yaw.toFixed(3), m: MODES.indexOf(me.mode), a: ACTS.indexOf(me.act) };
      const key = `${msg.x},${msg.z},${msg.yaw},${msg.m},${msg.a}`;
      if ((key !== lastSent && now - lastSend > 250) || now - lastSend > 4000) { send(msg); lastSend = now; lastSent = key; }
      // everyone else glides toward where they last said they were
      const v = new THREE.Vector3();
      for (const o of others.values()) {
        if (now - o.seen > 30000) { remove(o.id); continue; }
        const st = o.st, before = st.pos.clone();
        st.pos.x = damp(st.pos.x, o.to.x, 6, dt); st.pos.y = damp(st.pos.y, o.to.y, 8, dt); st.pos.z = damp(st.pos.z, o.to.z, 6, dt);
        st.yaw += angDiff(st.yaw, o.toYaw) * Math.min(1, dt * 8);
        const sp = Math.hypot(st.pos.x - before.x, st.pos.z - before.z) / Math.max(dt, 1e-3);
        st.vel = damp(st.vel, st.mode === 'walk' ? clamp(sp, 0, 5) : 0, 6, dt); st.phase += st.vel * dt * 3.1;
        st.sitK = damp(st.sitK, st.mode === 'walk' ? 0 : 1, 5, dt);
        pose(o.fig, st, dt, t);
        if (st.mode === 'boat') { if (!o.boat) { o.boat = boatMesh(); scene.add(o.boat); } o.boat.visible = true; o.boat.position.set(st.pos.x, st.pos.y - .05, st.pos.z); o.boat.rotation.y = st.yaw - Math.PI / 2; }
        else if (o.boat) o.boat.visible = false;
        o.fig.root.visible = before.distanceTo(camera.position) < 220;
        o.blob.visible = o.fig.root.visible && st.mode !== 'boat'; o.blob.position.set(st.pos.x, o.to.y + .03, st.pos.z);
        // a phrase hangs above the head for a few seconds
        o.bubbleT = Math.max(0, o.bubbleT - dt); if (!o.bubbleT) o.bubble.classList.remove('on');
        place2d(o.bubble, v.copy(st.pos).setY(st.pos.y + 2.1 - st.sitK * .5), camera, w, h);
        // the nickname, faint, only for people close by
        const dist = st.pos.distanceTo(camera.position); o.tag.classList.toggle('on', o.fig.root.visible && dist < 30 && !o.bubbleT);
        place2d(o.tag, v.copy(st.pos).setY(st.pos.y + 1.95 - st.sitK * .5), camera, w, h);
      }
      myBubbleT = Math.max(0, myBubbleT - dt); if (!myBubbleT) myBubble.classList.remove('on');
      const mine = '나 · ' + nickName(look.na, look.nb); if (myTag.textContent !== mine) myTag.textContent = mine;
      myTag.classList.toggle('on', showMine && !myBubbleT && me.mode !== 'boat');
      place2d(myTag, v.copy(me.pos).setY(me.pos.y + 1.95 - (me.mode === 'walk' ? 0 : .5)), camera, w, h);
      place2d(myBubble, v.copy(me.pos).setY(me.pos.y + 2.1 - (me.mode === 'walk' ? 0 : .5)), camera, w, h);
    },
  };
}
const pv = new THREE.Vector3();
const blobGeo = new THREE.CircleGeometry(.45, 20), blobMat = new THREE.MeshBasicMaterial({ color: 0x1b1820, transparent: true, opacity: .18, depthWrite: false });
function place2d(el: HTMLElement, at: THREE.Vector3, camera: THREE.Camera, w: number, h: number) {
  if (!el.classList.contains('on')) return;
  pv.copy(at).project(camera);
  const vis = pv.z < 1 && Math.abs(pv.x) < 1.1 && Math.abs(pv.y) < 1.1;
  el.style.visibility = vis ? 'visible' : 'hidden';
  if (vis) el.style.transform = `translate(${(pv.x * .5 + .5) * w}px,${(-pv.y * .5 + .5) * h}px) translate(-50%,-100%)`;
}
export type Net = ReturnType<typeof buildNet>;

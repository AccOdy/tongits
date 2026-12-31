/* Online rooms over public MQTT relays. Topic names and message shapes match Tongits v28,
   so web, .exe and .apk players can share a room. */
'use strict';
const PREFIX = 'revixion-tongits27/';
const BROKERS = window.TONGITS_BROKERS || [
  'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt',
  'wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://test.mosquitto.org:8081/mqtt'
];
const MAXSPEC = 10;
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const subs = {};
/* the server publishes this for us if our connection drops, even when the tab can't say goodbye */
const LOST = PREFIX + 'lost/';
const clients = [];
let rev = 0, ref = null, last = '', queue = Promise.resolve(), stopRoom = null;
let specs = [], chat = [], stops = [], sroom = '';
let sitting = ''; /* room code a spectator has asked to join */

const online = () => clients.filter(c => c.connected).length;
function netStatus() {
  const k = online();
  $('host').disabled = $('join').disabled = $('spectate').disabled = !k;
  $('net').textContent = k ? `Online ready (${k}/${BROKERS.length} servers)`
    : 'Can’t reach any online server. Check your internet. Bots still work.';
  $('net').classList.toggle('ok', k > 0);
}
function receive(topic, x, d) {
  if (!d || !(d._n > x.n)) return;
  x.n = d._n; x.v = d; x.f.forEach(f => f());
}
function connect() {
  BROKERS.forEach(url => {
    let c;
    try { c = mqtt.connect(url, { timerVariant: 'native', connectTimeout: 10000, reconnectPeriod: 3000, keepalive: 30,
      will: { topic: LOST + uid, payload: '1', qos: 1, retain: false } }); }
    catch (e) { return; }
    clients.push(c);
    c.on('error', () => {});
    c.on('connect', netStatus);
    c.on('close', () => setTimeout(netStatus, 3000));
    c.on('message', (t, b) => {
      if (t.startsWith(LOST)) { const h = beats[t.slice(LOST.length)]; if (h && !h.lost) h.lost = Date.now(); return; }
      const x = subs[t];
      if (!x) return;
      let d;
      try { d = JSON.parse(b); } catch (e) { return; }
      receive(t, x, d);
    });
  });
  setTimeout(netStatus, 11000);
}
function doc(path) {
  const t = PREFIX + path;
  let x = subs[t];
  if (!x) { x = subs[t] = { f: new Set(), n: 0 }; clients.forEach(c => c.subscribe(t, { qos: 1 })); }
  const snap = () => ({ exists: !!x.v, data: () => x.v });
  return {
    set(o) {
      const d = { ...o, _n: Math.max(x.n + 1, Date.now()) }, m = JSON.stringify(d);
      const all = clients.map(c => new Promise((ok, no) => c.publish(t, m, { qos: 1, retain: true }, e => e ? no(e) : ok())));
      setTimeout(() => receive(t, x, d), 0);
      return Promise.any(all);
    },
    get: () => new Promise(ok => {
      if (x.v) return ok(snap());
      let done = false, w;
      const fin = () => { if (done) return; done = true; x.f.delete(f); ok(snap()); };
      const f = () => { clearTimeout(w); w = setTimeout(fin, 900); };
      x.f.add(f);
      setTimeout(fin, 8000);
    }),
    onSnapshot(cb) {
      const f = () => cb(snap());
      x.f.add(f);
      if (x.v) setTimeout(f, 0);
      return () => x.f.delete(f);
    }
  };
}
const side = k => doc('rooms/' + code + '-' + k);
const saveFail = () => toast('Could not save. Check your connection.');

function send(o) {
  const r = ref, v = last = JSON.stringify({ ...o, max: maxP, spec, rules: RULES, rev: ++rev });
  queue = queue.then(() => r.set({ v })).catch(saveFail);
}
function commit() {
  if (ref) {
    const { P, stock, pile, turn, phase, over, msg, lastW, fight, res } = G;
    send({ P, stock, pile, turn, phase, over, msg, lastW, fight, res });
  }
  show();
}
function publishLobby() { send({ lobby }); show(); }
const meEntry = () => ({ id: uid, name: myName(), bot: false, w: 0 });

function takeOver() {
  if (isHost) return;
  isHost = true;
  side('j').onSnapshot(x => { if (x.exists) pend = x.data().l; });
}
const norm = t => clean(t).trim().toLowerCase();
function load(v) {
  const o = JSON.parse(v);
  if (o.closed) return goHome('The room was closed.');
  if (o.max) maxP = o.max;
  if (o.spec) spec = o.spec;
  if (o.rules) { if (o.rules.felt !== RULES.felt || !last) setFelt(o.rules.felt); RULES = o.rules; }
  if (watch && !spec.on) return goHome('The room creator turned spectators off.');
  const list = o.lobby || o.P;
  if (!watch && o.lobby && !list.some(p => p.id === uid)) {
    if (list.some(p => norm(p.name) === norm(myName()))) return goHome('That name is already in the room.');
    if (list.length >= maxP) return goHome('Players are already full.');
  }
  if (list[0] && list[0].id !== uid) isHost = false;
  last = v; rev = o.rev || 0;
  if (o.lobby) {
    lobby = o.lobby;
    social();
    if (!isHost && !watch && lobby.length < maxP && !lobby.some(p => p.id === uid)) { lobby.push(meEntry()); return publishLobby(); }
    return;
  }
  lobby = null;
  const { P, stock, pile, turn, phase, over, msg, lastW = -1, fight = null, res = null } = o;
  Object.assign(G, { P, stock, pile, turn, phase, over, msg, lastW, fight, res });
  if (watch && sitting === code && P.some(p => p.id === uid)) { watch = false; sitting = ''; }
  me = Math.max(0, P.findIndex(p => p.id === uid));
  social();
  if (fight && mine && mine.t === fight.t && fight.ans[me] == null && P[me].id === uid) { fight.ans[me] = mine.v; commit(); }
  if (!watch && P[0] && P[0].id === uid) takeOver();
}
function listen() {
  if (stopRoom) stopRoom();
  stopRoom = ref.onSnapshot(s => {
    if (!s.exists) return;
    const v = s.data().v;
    if (v !== last && (JSON.parse(v).rev || 0) >= rev) { load(v); show(); }
  });
}
function social() {
  if (sroom === code) return;
  stops.forEach(f => f()); stops = []; sroom = code; specs = []; chat = []; drawChat();
  if (!code) return;
  const since = Date.now(); /* anything in the first seconds is old history */
  stops = [
    side('s').onSnapshot(x => {
      if (!x.exists) return;
      specs = x.data().l;
      if (watch && !specs.some(p => p.id === uid)) {
        if (specs.length >= spec.max) return goHome('Spectator seats are full.');
        specs = [...specs, { id: uid, name: myName() }];
        side('s').set({ l: specs });
      }
      if (lobby) show();
    }),
    side('c').onSnapshot(x => {
      if (!x.exists) return;
      const list = x.data().l, added = newMessages(chat, list);
      chat = list; drawChat();
      if (Date.now() - since > 3000) added.slice(-3).forEach(chatPing);
    })
  ];
}
/* what was added to the end of the list (old messages drop off the front) */
function newMessages(old, list) {
  const a = old.map(m => JSON.stringify(m)), b = list.map(m => JSON.stringify(m));
  for (let k = Math.min(a.length, b.length); k > 0; k--)
    if (a.slice(-k).join() === b.slice(0, k).join()) return list.slice(k);
  return list;
}
function sendChat(text) {
  if (!text || !code) return;
  chat = [...chat, { n: myName() + (watch ? ' (watching)' : ''), t: text }].slice(-30);
  drawChat();
  chatPing(chat[chat.length - 1]);
  side('c').set({ l: chat });
}

/* ---------- create, join, leave ---------- */
function host(players, spectators) {
  if (!$('nm').value.trim()) return toast('Type your name first.');
  goHome(); idle = false; sitting = '';
  code = [...crypto.getRandomValues(new Uint8Array(6))].map(v => CODE_CHARS[v % CODE_CHARS.length]).join('');
  ref = doc('rooms/' + code); isHost = true; rev = 0; maxP = players;
  spec = { on: spectators > 0, max: spectators || MAXSPEC };
  lobby = [meEntry()];
  side('s').set({ l: [] }); listen();
  side('j').onSnapshot(x => { if (x.exists) pend = x.data().l; });
  social(); publishLobby();
}
async function join(asWatcher) {
  if (!$('nm').value.trim()) return toast('Type your name first.');
  const c = $('code').value.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(c)) return toast('Enter the 6-character code.');
  if (!online()) return toast('Not connected to the online server yet.');
  $('net').textContent = 'Looking for room…';
  const r = doc('rooms/' + c), s = await r.get();
  const o = s.exists && JSON.parse(s.data().v);
  netStatus();
  if (!o || o.closed) return toast('Room not found. Check the code.');
  const x = await doc('rooms/' + c + '-s').get();
  const watchers = x.exists ? x.data().l : [], list = o.lobby || o.P;
  const sp = o.spec || { on: true, max: MAXSPEC }, m = o.max || 5;
  if ([...list, ...watchers].some(p => p.id !== uid && norm(p.name) === norm(myName())))
    return toast('That name is already in the room. Use a different name.');
  const can = sp.on && watchers.length < sp.max, inside = list.some(p => p.id === uid);
  if (!asWatcher && !inside && list.length >= m) return fullBox(c, 'Players are already full.', can);
  if (!asWatcher && !inside && !o.lobby) return fullBox(c, 'The game already started.', can);
  if (asWatcher && !sp.on) return toast('The room creator turned spectators off.');
  if (asWatcher && !can) return toast('Spectator seats are full.');
  goHome(); idle = false; sitting = '';
  watch = asWatcher; code = c; ref = r; isHost = !asWatcher && list[0].id === uid; rev = 0; maxP = m; spec = sp;
  if (asWatcher) await side('s').set({ l: [...watchers, { id: uid, name: myName() }] });
  if (code !== c) return;
  load(s.data().v); listen(); show();
}
function beginRound() {
  if (!isHost || !lobby || lobby.length < 2) return;
  G.P = lobby; lobby = null; G.over = false; G.lastW = -1;
  start();
}
async function sit() {
  const room = code;
  if (sitting === room) return;
  sitting = room; say('Saving your seat…'); show(); /* react at once: reading the list can take seconds */
  try {
    const d = side('j'), x = await d.get(), l = x.exists ? x.data().l : [];
    if (code !== room) return;
    if (!l.some(p => p.id === uid)) l.push({ id: uid, name: myName() });
    await d.set({ l });
    say('You join at the next round.');
  } catch (e) { sitting = ''; saveFail(); }
  show();
}
function setSpectators(on, n) {
  spec = { on, max: Math.max(1, Math.min(MAXSPEC, n)) };
  if (lobby) publishLobby(); else commit();
}

/* ---------- heartbeat: notice players who left ---------- */
const beats = {};
let beatRoom = '', tickAt = Date.now();
function beat(bye) { if (code) side('p-' + uid).set({ t: Date.now(), bye: !!bye }).catch(() => {}); }
function track(id) {
  if (beats[id]) return;
  const h = beats[id] = { at: Date.now(), bye: false };
  h.off = side('p-' + id).onSnapshot(x => { if (x.exists) { h.at = Date.now(); h.bye = x.data().bye; h.lost = 0; } });
  clients.forEach(c => c.subscribe(LOST + id, { qos: 1 }));
}
/* gone: said goodbye (4s), connection dropped and no heartbeat since (10s), or silent for a minute */
const gone = id => {
  const h = beats[id];
  if (!h) return false;
  const now = Date.now();
  return now - h.at > (h.bye ? 4000 : 60000) || (h.lost > 0 && now - h.lost > 10000);
};
const forget = id => { beats[id].off(); delete beats[id]; };
setInterval(() => {
  const now = Date.now(), slept = now - tickAt > 8000;
  tickAt = now;
  if (beatRoom !== code) { Object.keys(beats).forEach(forget); beatRoom = code; }
  if (!code) return;
  beat();
  const list = lobby || G.P;
  list.forEach(p => { if (!p.bot && p.id !== uid) track(p.id); });
  if (slept || !online()) { for (const k in beats) { beats[k].at = now; beats[k].lost = 0; } return; }
  if (watch || !list.some(p => p.id === uid)) return;
  const out = list.filter(p => !p.bot && p.id !== uid && gone(p.id));
  if (!out.length) return;
  const stay = list.filter(p => !out.includes(p));
  if (stay.find(p => !p.bot).id !== uid) return;
  const who = out.map(p => p.name).join(', ');
  out.forEach(p => forget(p.id));
  takeOver(); G.fight = null; G.res = null;
  if (lobby) { lobby = stay; return publishLobby(); }
  stay.forEach(p => p.w = 0); G.lastW = -1; G.over = false;
  if (stay.length > 1) { G.P = stay; G.bonus = ' Umalis si ' + who + ', reset ang game.'; start(); }
  else { lobby = stay.map(p => ({ id: p.id, name: p.name, bot: false, w: 0 })); G.P = []; publishLobby(); toast('Umalis si ' + who + '. Naghihintay ng kalaro.'); }
}, 2000);
/* host removes spectators who left or are over the limit */
setInterval(() => {
  if (!code || !isHost || watch || !specs.length) return;
  specs.forEach(p => track(p.id));
  const list = lobby || G.P;
  const keep = specs.filter(p => !gone(p.id) && !list.some(q => q.id === p.id)).slice(0, spec.max);
  if (keep.length !== specs.length) { specs = keep; side('s').set({ l: keep }); if (lobby) show(); }
}, 3000);
/* leaving: tell the others and close an empty room */
function leaveRoom() {
  if (!code) return;
  beat(true);
  if (watch) side('s').set({ l: specs.filter(p => p.id !== uid) }).catch(() => {});
  else {
    const list = lobby || G.P;
    if (list.some(p => p.id === uid) && !list.some(p => !p.bot && p.id !== uid))
      ref.set({ v: JSON.stringify({ closed: true, rev: ++rev }) }).catch(() => {});
  }
}

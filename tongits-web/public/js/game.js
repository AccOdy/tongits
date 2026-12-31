/* Game state and rules. Ported from Tongits v28 (same rules, same saved-state shape). */
'use strict';
const R = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const S = ['♠','♥','♦','♣'];
let RULES = { joker: false, fight: true, limit: 10000, felt: 'green' };
const $ = id => document.getElementById(id);
const store = (kind, key, value) => {
  try {
    const s = kind === 'session' ? sessionStorage : localStorage;
    if (value === undefined) return s.getItem(key);
    s.setItem(key, value);
  } catch (e) { return null; }
};
const rid = () => Math.random().toString(36).slice(2);
let uid = store('session', 'tid');
if (!uid) { uid = rid(); store('session', 'tid', uid); }

const G = {
  P: [], stock: [], pile: [], turn: 0, phase: 'draw', over: false, msg: '',
  lastW: -1, fight: null, res: null, bonus: ''
};
let me = 0, code = '', isHost = true, idle = true, watch = false, busy = false, gameNo = 0;
let lobby = null, maxP = 3, spec = { on: true, max: 10 }, pend = [], numPlayers = 3;
let sel = [], groups = [], order = [], byRank = false;

const clean = t => String(t).replace(/[<>&"']/g, '');
const myName = () => clean($('nm').value).trim() || 'Player';
const pts = c => c.j ? 0 : Math.min(c.r + 1, 10);
const cardName = c => c.j ? 'Joker' : R[c.r] + S[c.s];

function isMeld(a) {
  if (a.length < 3) return false;
  const n = a.filter(c => !c.j);
  if (n.length < 2) return false;
  if (n.every(c => c.r === n[0].r)) return true;
  const r = n.map(c => c.r);
  return a.length <= 13 && n.every(c => c.s === n[0].s) && new Set(r).size === r.length && Math.max(...r) - Math.min(...r) < a.length;
}
function melds(h) {
  const out = [], wild = h.filter(c => c.j), add = m => { if (m.length > 2 && m.filter(c => !c.j).length > 1) out.push(m); };
  for (let r = 0; r < 13; r++) {
    const g = h.filter(c => !c.j && c.r === r);
    for (let w = 0; w <= wild.length; w++) add([...g, ...wild.slice(0, w)]);
    if (g.length > 3) g.forEach(x => out.push(g.filter(c => c !== x)));
  }
  for (let s = 0; s < 4; s++) for (let a = 0; a < 11; a++) {
    const run = [], w = [...wild];
    for (let r = a; r < 13; r++) {
      const c = h.find(c => !c.j && c.s === s && c.r === r) || w.shift();
      if (!c) break;
      run.push(c);
      add([...run]);
    }
  }
  return out;
}
/* lowest deadwood possible, and the melds that get there */
const bestMemo = new Map();
function best(h) {
  const key = h.map(c => c.id).sort().join();
  if (bestMemo.has(key)) return bestMemo.get(key);
  let b = { d: h.reduce((t, c) => t + pts(c), 0), l: [] };
  for (const m of melds(h)) {
    const r = best(h.filter(c => !m.includes(c)));
    if (r.d < b.d) b = { d: r.d, l: [m, ...r.l] };
  }
  if (bestMemo.size > 5000) bestMemo.clear();
  bestMemo.set(key, b);
  return b;
}
const dead = h => best(h).d;

/* ---------- round flow ---------- */
function start() {
  if (idle) return;
  if (!isHost) { G.msg = 'Only the room creator can deal.'; return show(); }
  G.fight = null; G.res = null; order = []; groups = []; sel = [];
  if (code && G.P.length) {
    const out = G.P.filter(p => p.id !== uid && wantsWatch(p.id));
    if (out.length && G.P.length - out.length + pend.length > 1) { G.P = G.P.filter(p => !out.includes(p)); G.lastW = -1; G.over = false; }
    pend = pend.filter(p => !wantsWatch(p.id));
    for (const q of pend) if (G.P.length < maxP && !G.P.some(p => p.id === q.id))
      G.P.push({ ...q, h: [], m: [], bot: false, w: 0, x: 0 });
    pend = [];
  }
  gameNo++; busy = false;
  const n = code && G.P.length ? G.P.length : numPlayers, old = G.P;
  if (n < old.length) G.lastW = -1;
  let f = Math.random() * n | 0;
  if (G.over && old.length === n) {
    let hi = -1;
    old.forEach((p, j) => { if (j !== G.lastW && dead(p.h) > hi) { hi = dead(p.h); f = j; } });
  }
  const sizes = Array.from({ length: n }, (_, i) => i === f ? 13 : 12);
  const decks = sizes.reduce((t, x) => t + x, 0) > 40 ? 2 : 1;
  const stock = [];
  for (let d = 0; d < decks; d++) for (let s = 0; s < 4; s++) for (let r = 0; r < 13; r++)
    stock.push({ r, s, id: rid().slice(0, 6) });
  if (RULES.joker) for (let k = 0; k < decks * 2; k++) stock.push({ r: -1, s: k % 2, j: 1, id: rid().slice(0, 6) });
  for (let i = stock.length - 1; i; i--) {
    const j = Math.random() * (i + 1) | 0;
    [stock[i], stock[j]] = [stock[j], stock[i]];
  }
  G.P = sizes.map((size, i) => {
    const o = old[i] || { name: i ? 'Bot ' + i : myName(), bot: !!i, id: i ? '' : uid, w: 0 };
    return { name: o.name, bot: o.bot, id: o.id, w: o.w, x: 0, h: stock.splice(0, size), m: [], hit: false };
  });
  G.stock = stock; G.pile = []; G.turn = f; G.phase = 'play'; G.over = false;
  G.msg = G.P[f].name + ' goes first.' + G.bonus; G.bonus = '';
  me = Math.max(0, G.P.findIndex(p => p.id === uid));
  commit();
}
const drop = (p, a) => { p.h = p.h.filter(c => !a.includes(c)); };
function end(w, why) {
  const P = G.P, fight = G.fight;
  G.over = true; P[w].w++; G.lastW = w; G.msg = '🏆 ' + P[w].name + ' wins ' + why + '.';
  G.res = {
    id: rid(), w, why, tg: why === 'by Tongits',
    rows: P.map((p, i) => {
      const all = [...p.h, ...p.m.flat()];
      return {
        pts: dead(p.h), houses: p.m.length, aces: all.filter(c => c.r === 0).length,
        quad: p.m.filter(m => m.length > 3 && m.every(c => c.r === m[0].r)).length,
        burn: !p.m.length, ans: fight && i !== fight.by ? fight.ans[i] : null,
        by: !!fight && i === fight.by, wins: p.w
      };
    })
  };
}
function lay(i, a) { G.P[i].m.push(a); drop(G.P[i], a); if (!G.P[i].h.length) end(i, 'by Tongits'); }
function sapaw(i, o, k, a) {
  const m = G.P[o].m[k];
  if (!isMeld([...m, ...a])) return false;
  m.push(...a);
  if (o !== i) G.P[o].hit = true;
  drop(G.P[i], a);
  if (!G.P[i].h.length) end(i, 'by Tongits');
  return true;
}
const canCall = i => RULES.fight && G.P[i].m.length > 0 && !G.P[i].hit;
function toss(i, c) {
  const P = G.P;
  drop(P[i], [c]); G.pile.push(c); P[i].hit = false;
  if (!P[i].h.length) return end(i, 'by Tongits');
  if (!G.stock.length) {
    let w = 0;
    P.forEach((p, j) => { if (dead(p.h) < dead(P[w].h)) w = j; });
    return end(w, 'on points, stock is empty');
  }
  G.turn = (i + 1) % P.length; G.phase = 'draw';
  G.msg = P[i].name + ' discarded ' + cardName(c) + '. ' + P[G.turn].name + ' to play.';
}
function bot(i) {
  if (idle || dealing || G.fight || G.over) return;
  const p = G.P[i];
  if (G.phase === 'draw' && canCall(i) && dead(p.h) <= 8) { callFight(i); return commit(); }
  const top = G.phase === 'draw' && G.pile[G.pile.length - 1];
  const take_ = top && melds([...p.h, top]).find(m => m.includes(top));
  if (take_) { G.pile.pop(); p.h.push(top); lay(i, take_); }
  else if (G.phase === 'draw') p.h.push(G.stock.pop());
  G.phase = 'play';
  let m;
  while (!G.over && (m = melds(p.h)[0])) lay(i, m);
  for (let again = true; again && !G.over;) {
    again = false;
    for (const c of p.h) for (let o = 0; o < G.P.length && !again; o++)
      for (let k = 0; k < G.P[o].m.length && !again; k++) again = sapaw(i, o, k, [c]);
  }
  if (!G.over) {
    const cost = c => dead(p.h.filter(x => x !== c));
    toss(i, p.h.reduce((a, b) => a.j || (!b.j && cost(b) < cost(a)) ? b : a));
  }
  commit();
}

/* ---------- fight ---------- */
function callFight(i) { G.fight = { by: i, ans: {}, t: Date.now() }; G.msg = G.P[i].name + ' calls a fight!'; }
function resolveFight() {
  const P = G.P, by = G.fight.by;
  let w = by;
  P.forEach((p, j) => {
    if (j !== by && G.fight.ans[j]) {
      const a = dead(p.h), b = dead(P[w].h);
      if (a < b || (a === b && w === by)) w = j;
    }
  });
  end(w, 'the fight called by ' + P[by].name);
  G.fight = null;
}
const waiting = () => G.P.map((p, j) => j).filter(j => j !== G.fight.by && G.P[j].m.length && G.fight.ans[j] == null);
let mine = null, doneFight = 0, timedFight = 0;
function referee() {
  if (!G.fight || G.over || !isHost) return;
  const t = G.fight.t;
  waiting().forEach(j => { if (G.P[j].bot) G.fight.ans[j] = dead(G.P[j].h) <= 15; });
  if (!waiting().length) {
    if (doneFight !== t) { doneFight = t; setTimeout(() => { if (G.fight && G.fight.t === t) { resolveFight(); commit(); } }, 1500); }
  } else if (timedFight !== t) {
    timedFight = t;
    setTimeout(() => { if (G.fight && G.fight.t === t) { waiting().forEach(j => G.fight.ans[j] = false); commit(); } }, RULES.limit);
  }
}

/* ---------- player actions ---------- */
const myTurn = () => !idle && !dealing && !G.over && !G.fight && !watch && G.P[me] && G.P[me].id === uid && G.turn === me;
const selCards = () => G.P[me] ? G.P[me].h.filter(c => sel.includes(c.id)) : [];
function say(t) { G.msg = t; show(); }

function draw() {
  if (!myTurn() || G.phase !== 'draw') return;
  G.P[me].h.push(G.stock.pop()); G.phase = 'play'; G.msg = G.P[me].name + ' drew a card.'; commit();
}
function takeOptions() {
  const top = G.pile[G.pile.length - 1], h = G.P[me].h;
  if (!top) return [];
  const left = m => dead(h.filter(x => !m.includes(x)));
  return melds([...h, top]).filter(m => m.includes(top)).sort((x, y) => left(x) - left(y) || y.length - x.length);
}
function take() {
  if (!myTurn() || G.phase !== 'draw' || !G.pile.length) return;
  const a = takeOptions()[0];
  if (!a) return say('Walang mabubuong bahay sa tapon na iyan.');
  G.P[me].h.push(G.pile.pop()); sel = []; G.phase = 'play'; G.msg = G.P[me].name + ' took the discard.';
  lay(me, a); commit();
}
function meld() {
  if (!myTurn() || G.phase !== 'play') return;
  const a = selCards();
  if (!isMeld(a)) return say('That is not a meld.');
  lay(me, a); sel = []; commit();
}
function hit(o, k) {
  if (!myTurn() || G.phase !== 'play' || !sel.length) return;
  if (sapaw(me, o, k, selCards())) { sel = []; commit(); } else say('Those cards do not fit that meld.');
}
function discard() {
  if (!myTurn() || G.phase !== 'play') return;
  const a = selCards();
  if (a.length !== 1) return say('Select exactly one card to dump.');
  sel = []; toss(me, a[0]); commit();
}
function fight() { if (myTurn() && G.phase === 'draw' && canCall(me)) { callFight(me); commit(); } }
function respond(v) {
  if (dealing || !G.fight) return;
  mine = { t: G.fight.t, v }; G.fight.ans[me] = v; commit();
}
function autoMeld() {
  if (idle || dealing || watch) return;
  const l = best(G.P[me].h).l;
  groups = l.map(m => m.map(c => c.id)); sel = [];
  say(l.length ? 'Melds grouped. Tap one, then Drop.' : 'No meld yet.');
}
const sameIds = (a, b) => a.length === b.length && a.every(x => b.includes(x));
function toggleGroup() {
  if (idle || dealing || !sel.length) return;
  const was = groups.some(g => sameIds(g, sel));
  groups = groups.map(g => g.filter(x => !sel.includes(x))).filter(g => g.length > 1);
  if (!was && sel.length > 1) groups.push([...sel]);
  sel = []; show();
}
function pick(id) {
  if (idle || dealing || watch) return;
  const g = groups.find(g => g.includes(id));
  if (g) sel = sameIds(sel, g) ? [] : [...g];
  else {
    sel = sel.filter(x => !groups.some(g => g.includes(x)));
    sel = sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id];
  }
  show();
}
function sortHand() { if (idle || dealing) return; byRank = !byRank; order = []; show(); }
/* keep the player's own arrangement; new cards go to the end */
function handOrder() {
  const h = G.P[me].h, ids = h.map(c => c.id);
  groups = groups.map(g => g.filter(x => ids.includes(x))).filter(g => g.length > 1);
  sel = sel.filter(x => ids.includes(x));
  if (!order.some(x => ids.includes(x)))
    order = [...h].sort((a, b) => byRank ? a.r - b.r || a.s - b.s : a.s - b.s || a.r - b.r).map(c => c.id);
  order = order.filter(x => ids.includes(x)).concat(ids.filter(x => !order.includes(x)));
  const used = new Set(groups.flat()), out = [];
  groups.forEach((g, n) => order.filter(x => g.includes(x)).forEach((id, i) => out.push({ id, g: n, first: i === 0 })));
  let first = groups.length > 0;
  order.filter(x => !used.has(x)).forEach(id => { out.push({ id, g: -1, first }); first = false; });
  return out;
}
/* which cards and melds can be used right now (green highlights) */
function hints() {
  const ids = new Set(), spots = new Set(), tip = [];
  if (!myTurn()) return { ids, spots, tip };
  const h = G.P[me].h, mark = a => a.forEach(c => ids.add(c.id));
  if (G.phase === 'play') {
    const m = melds(h);
    m.forEach(mark);
    if (m.length) tip.push('DROP');
    const sets = h.map(c => [c]);
    h.forEach((a, i) => h.slice(i + 1).forEach(b => sets.push([a, b])));
    let sp = false;
    G.P.forEach((p, o) => p.m.forEach((md, k) => sets.forEach(a => {
      if (a.length === 2 && a.some(c => isMeld([...md, c]))) return;
      if (isMeld([...md, ...a])) { mark(a); spots.add(o + ':' + k); sp = true; }
    })));
    if (sp) tip.push('SAPAW');
    tip.push('DUMP');
  } else {
    const m = takeOptions();
    if (m.length) { m.forEach(mark); tip.push('PWEDE KUNIN ANG TAPON'); }
  }
  return { ids, spots, tip };
}

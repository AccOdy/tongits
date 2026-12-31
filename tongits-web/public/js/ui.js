/* Screen drawing, touch / mouse / keyboard controls, animation and sound. */
'use strict';
let dealing = false, drag = null, noClick = 0, closedStats = null, shownStats = '', heard = null;
let revealId = null, revealAt = 0, fightKey = null, fightAt = 0, wasMine = false, pendingShow = false;
const REVEAL = 5000, SHUFFLE = 2000;
let muted = store('local', 'mute') === '1';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- sound ---------- */
let ac = null;
const buffers = {};
function audio() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    ac = new A();
    for (const [k, f] of [['t', 'sounds/tongits.mp3'], ['e', 'sounds/round-end.mp3']])
      fetch(f).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b, x => buffers[k] = x)).catch(() => {});
  }
  if (ac.state !== 'running') ac.resume();
  return ac;
}
let playing = [];
function sfx(k) {
  if (muted) return;
  const a = audio();
  if (!a) return;
  if (!buffers[k]) return void setTimeout(() => buffers[k] && sfx(k), 600);
  const s = a.createBufferSource();
  s.buffer = buffers[k]; s.connect(a.destination); s.start(); playing.push(s);
}
function hush() { playing.forEach(s => { try { s.stop(); } catch (e) {} }); playing = []; }
function beep(freq, dur) {
  if (muted || !ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.value = freq;
  g.gain.setValueAtTime(.1, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + dur);
  o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
}
const buzz = ms => { if (!muted && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); };

/* ---------- small helpers ---------- */
function toast(t) {
  const d = document.createElement('div');
  d.className = 'toast'; d.textContent = t; d.setAttribute('role', 'alert');
  $('toasts').replaceChildren(d);
  setTimeout(() => d.remove(), 4000);
}
const JOKER = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="436"><rect width="300" height="436" rx="24" fill="#fff"/><text x="150" y="240" font-size="190" text-anchor="middle">🃏</text><text x="150" y="360" font-size="56" text-anchor="middle" fill="#7c3aed">JOKER</text></svg>');
const src = c => c.j ? JOKER : `cards/${+c.s}-${+c.r}.webp`;
const img = c => `<img src="${src(c)}" alt="${cardName(c)}" draggable="false">`;
/* small cards use big text so they stay readable on phones */
const mini = c => `<span class="mini ${c.s === 1 || c.s === 2 ? 'red' : ''}" data-k="${clean(c.id)}"><b>${c.j ? '★' : R[c.r]}</b><i>${c.j ? 'JK' : S[c.s]}</i></span>`;
const overlay = (id, on) => $(id).classList.toggle('off', !on);

/* ---------- main draw ---------- */
function show() {
  if (idle) return;
  if (lobby) return renderLobby();
  if (drag && drag.on) { pendingShow = true; return; }
  if (!G.P.length) return;
  overlay('title', false); overlay('lobby', false);
  $('table').hidden = false;
  referee();
  if (G.over && G.res && revealId !== G.res.id) { revealId = G.res.id; revealAt = Date.now(); setTimeout(show, REVEAL + 30); }
  if (!G.over) { revealId = null; revealAt = 0; closedStats = null; hush(); }
  render();
  scheduleBot();
}
function scheduleBot() {
  if (!isHost || G.over || dealing || busy || !G.P[G.turn]?.bot || G.fight) return;
  busy = true;
  const g = gameNo;
  setTimeout(() => {
    if (g !== gameNo) return;
    busy = false;
    if (!G.over && G.P[G.turn]?.bot) bot(G.turn);
  }, 1300);
}
function meldsHTML(o, spots) {
  return G.P[o].m.map((m, k) =>
    `<button class="meld ${spots.has(o + ':' + k) ? 'can' : ''}" data-o="${o}" data-m="${k}" aria-label="Sapaw on ${clean(G.P[o].name)}: ${m.map(cardName).join(' ')}">${[...m].sort((a, b) => a.r - b.r || a.s - b.s).map(mini).join('')}</button>`).join('');
}
function render() {
  const P = G.P, n = P.length, inGame = P.some(p => p.id === uid), watching = !!code && !inGame;
  const my = myTurn(), drawPhase = my && G.phase === 'draw', playPhase = my && G.phase === 'play';
  const h = hints(), reveal = G.over && G.res && Date.now() < revealAt + REVEAL;
  const before = snapshotCards();

  $('room').textContent = code ? code : 'Offline';
  $('room').disabled = !code;
  $('chatbtn').hidden = !code;

  let seats = '';
  for (let k = 1; k < n; k++) {
    const j = (me + k) % n, p = P[j];
    let tag = '';
    if (G.fight && !G.over) {
      const a = G.fight.ans[j];
      tag = j === G.fight.by ? 'FIGHT!' : !p.m.length ? 'SUNOG' : a === false ? 'FOLD' : a ? 'CHALLENGE' : '…';
    } else if (G.over && !p.m.length) tag = 'SUNOG';
    seats += `<section class="seat ${G.turn === j && !G.over ? 'now' : ''}" data-p="${j}">
      <header><b>${p.bot ? '🤖 ' : ''}${clean(p.name)}</b><span>${G.over ? dead(p.h) + ' pts' : p.h.length + ' cards'} · ${p.w} won</span></header>
      ${tag ? `<em class="tag">${tag}</em>` : ''}
      <div class="fan">${G.over ? [...p.h].sort((a, b) => a.s - b.s || a.r - b.r).map(mini).join('') : '<i class="back"></i>'.repeat(Math.min(p.h.length, 13))}</div>
      <div class="melds">${meldsHTML(j, h.spots)}</div></section>`;
  }
  $('seats').innerHTML = seats;
  $('seats').dataset.n = n - 1;

  $('msg').textContent = G.over && G.res && !reveal ? G.msg : G.msg;
  const top = G.pile[G.pile.length - 1];
  $('deck').innerHTML = `<span>${G.stock.length}</span><small>DRAW</small>`;
  $('deck').classList.toggle('go', drawPhase);
  $('deck').disabled = !drawPhase;
  $('pile').innerHTML = top ? img(top) : '<small>DISCARD</small>';
  $('pile').dataset.k = top ? top.id : 'none';
  $('pile').classList.toggle('can', drawPhase && h.tip.length > 0);

  $('mine').innerHTML = inGame ? meldsHTML(me, h.spots) : meldsHTML(me, new Set());
  $('mine').dataset.empty = watching ? '' : 'Your melds (drop cards here)';

  let tip = h.tip.join(' · ');
  if (my && !tip) tip = 'Tap the deck to draw';
  $('tip').textContent = reveal ? (G.res.tg ? 'TONGITS!' : P[G.res.w].name + ' WINS!') : G.over ? '' : tip;
  $('tip').classList.toggle('win', !!reveal);

  const meP = P[me];
  $('who').innerHTML = watching
    ? `Watching <b>${clean(meP.name)}</b> · ${meP.h.length} cards`
    : `<b>${clean(meP.name)}</b><span class="score">${dead(meP.h)} pts</span><span>${meP.w} won</span>${my ? '<em>Your turn</em>' : ''}`;
  $('who').classList.toggle('now', my);

  const hand = $('hand');
  if (watching) hand.innerHTML = '';
  else hand.innerHTML = handOrder().map(o => {
    const c = meP.h.find(c => c.id === o.id);
    return `<button class="card ${o.g >= 0 ? 'grp g' + o.g % 2 : ''} ${o.first ? 'first' : ''} ${sel.includes(c.id) ? 'sel' : ''} ${h.ids.has(c.id) ? 'can' : ''}" data-k="${clean(c.id)}" aria-pressed="${sel.includes(c.id)}">${img(c)}<span class="ix ${c.s === 1 || c.s === 2 ? 'red' : ''}" aria-hidden="true">${c.j ? '★' : R[c.r]}<i>${c.j ? '' : S[c.s]}</i></span></button>`;
  }).join('');

  renderActions({ watching, my, drawPhase, playPhase, reveal });
  renderFight();
  layoutHand();
  layFelt();
  renderStats(reveal);

  if (G.over && G.res && heard !== G.res.id) { heard = G.res.id; sfx(G.res.tg ? 't' : 'e'); }
  if (my && !wasMine) { beep(600, .15); buzz(40); }
  wasMine = my;
  animate(before);
}
function btn(label, action, on, cls = '', key = '') {
  return `<button class="act ${cls}" data-a="${action}" ${on ? '' : 'disabled'}>${label}${key ? `<kbd>${key}</kbd>` : ''}</button>`;
}
function renderActions({ watching, my, drawPhase, playPhase, reveal }) {
  let a = '';
  if (watching) {
    if (G.P.length < maxP) a += btn('Join next round', 'sit', true, 'blue');
  } else {
    if (G.over) {
      if (isHost && !reveal) a += btn('Next round', 'next', true, 'green wide', 'N');
      else if (!reveal) a += '<span class="wait">Waiting for the room creator to deal…</span>';
      if (!reveal) a += btn('Results', 'results', true);
    } else if (drawPhase) {
      a += btn('Draw', 'draw', true, 'gold', 'D') + btn('Take discard', 'take', takeOptions().length > 0, 'gold', 'T');
      if (canCall(me)) a += btn('⚔ Fight', 'fight', true, 'red', 'F');
    } else {
      const s = selCards();
      a += btn('Drop', 'meld', playPhase && isMeld(s), 'gold', 'M') + btn('Dump', 'discard', playPhase && s.length === 1, 'red', 'X');
    }
    if (!G.over) {
      const grouped = groups.some(g => sameIds(g, sel));
      a += btn(grouped ? 'Ungroup' : 'Group', 'group', grouped || sel.length > 1, '', 'G')
        + btn('Auto Meld', 'auto', true, '', 'A') + btn(byRank ? 'Sort: rank' : 'Sort: suit', 'sort', true, '', 'S');
    }
  }
  $('actions').innerHTML = a;
}
function renderFight() {
  const on = !!G.fight && !G.over;
  if (!on) { fightKey = null; return overlay('fightbar', false); }
  if (fightKey !== G.fight.t) { fightKey = G.fight.t; fightAt = Date.now(); buzz([60, 40, 60]); }
  overlay('fightbar', true);
  const ask = !watch && G.P[me].id === uid && me !== G.fight.by && G.P[me].m.length && G.fight.ans[me] == null;
  $('fighttext').textContent = G.P[G.fight.by].name + ' is fighting!' + (ask ? ' Your points: ' + dead(G.P[me].h) : '');
  $('fightbtns').hidden = !ask;
  countdown();
}
function countdown() {
  if (!G.fight || G.over) return;
  const wait = G.P.some((p, j) => j !== G.fight.by && p.m.length && G.fight.ans[j] == null);
  $('count').textContent = wait ? Math.max(0, Math.ceil((fightAt + RULES.limit - Date.now()) / 1000)) : '';
}
setInterval(countdown, 200);

/* fit the whole hand on screen: overlap cards only as much as needed */
function layoutHand() {
  const hand = $('hand'), els = [...hand.children];
  const two = innerWidth < 600 && innerHeight > innerWidth && els.length > 7;
  hand.classList.toggle('two', two);
  if (!els.length) return;
  els.forEach(e => e.style.margin = '0');
  const cw = Math.ceil(els[0].getBoundingClientRect().width), W = hand.clientWidth - 10, half = Math.ceil(els.length / 2);
  for (const row of two ? [els.slice(0, half), els.slice(half)] : [els]) {
    const gap = Math.round(cw * .2), breaks = row.filter((e, i) => i && e.classList.contains('first')).length;
    const step = Math.max(12, Math.min(cw * .86, (W - cw - gap * breaks) / Math.max(1, row.length - 1)));
    row.forEach((e, i) => { if (i) e.style.marginLeft = step - cw + (e.classList.contains('first') ? gap : 0) + 'px'; });
    if (!two) continue;
    /* side margins fill the row, so the second half wraps under it */
    const used = cw + (row.length - 1) * step + gap * breaks, side = Math.floor((W - used) / 2);
    row[0].style.marginLeft = side + 'px';
    row[row.length - 1].style.marginRight = side + 'px';
  }
}

/* ---------- results ---------- */
function how() {
  const r = G.res;
  return r.tg ? 'Tongits (no cards left)' : /fight/.test(r.why) ? 'Won the fight' : /stock/.test(r.why) ? 'Fewest points when the deck ran out' : clean(r.why);
}
function renderStats(reveal) {
  const res = G.res;
  if (!G.over || !res || reveal || closedStats === res.id) { shownStats = ''; overlay('details', false); return overlay('stats', false); }
  const key = res.id + watch;
  overlay('stats', true);
  if (shownStats === key) return;
  shownStats = key;
  const P = G.P, w = res.w, seated = !watch && P[me].id === uid, won = seated && me === w;
  const lost = seated && !won;
  $('stats').classList.toggle('lose', lost);
  $('details').classList.toggle('lose', lost);
  $('stitle').textContent = won ? 'VICTORY' : lost ? 'DEFEAT' : P[w].name + ' WINS';
  $('swhy').textContent = how();
  /* winner sits in the middle */
  const seats = P.map((p, i) => i).filter(i => i !== w);
  seats.splice(Math.floor(P.length / 2), 0, w);
  $('splayers').innerHTML = seats.map((i, n) => {
    const p = P[i], r = res.rows[i], cards = (p.h.length ? p.h : p.m.flat()).slice(0, 5), mid = (cards.length - 1) / 2;
    return `<div class="p ${i === w ? 'best' : ''}" style="animation-delay:${.15 + n * .08}s">
      <div class="pfan">${cards.map((c, j) => `<img src="${src(c)}" alt="" style="rotate:${(j - mid) * 13}deg">`).join('')}</div>
      <div class="pbox">${i === w ? '<div class="badge">WINNER</div>' : ''}
        <p class="pname ${seated && i === me ? 'you' : ''}">${clean(p.name)}</p><hr>
        <div><p class="lab">POINTS</p><p class="val">${+r.pts}</p></div>
        <div><p class="lab">MELDS / WINS</p><p class="val">${+r.houses} / ${+r.wins}</p></div></div></div>`;
  }).join('');
  const rows = [['Points left', r => +r.pts], ['Melds (bahay)', r => +r.houses], ['Aces', r => +r.aces], ['Four of a kind', r => +r.quad],
    ['Burned (sunog)', r => r.burn ? 'Yes' : '-'], ['Fight', r => r.by ? 'Called' : r.ans === true ? 'Challenged' : r.ans === false ? 'Folded' : '-'],
    ['Rounds won', r => +r.wins]];
  const cls = i => i === w ? ' class="winner"' : '';
  $('dhow').textContent = P[w].name + ': ' + how();
  $('stable').innerHTML = `<tr><th></th>${P.map((p, i) => `<th${cls(i)}>${i === w ? '🏆 ' : ''}${clean(p.name)}</th>`).join('')}</tr>`
    + rows.map(([t, f]) => `<tr><th>${t}</th>${res.rows.map((r, i) => `<td${cls(i)}>${f(r)}</td>`).join('')}</tr>`).join('');
}

/* ---------- the table behind the game ---------- */
const FELTS = ['green', 'blue', 'red', 'purple', 'black'];
let felt = FELTS.includes(store('local', 'felt')) ? store('local', 'felt') : 'green';
function setFelt(name) {
  felt = name; store('local', 'felt', name);
  $('table').dataset.felt = name;
  $('feltpick').textContent = 'Table: ' + name[0].toUpperCase() + name.slice(1);
}
function layFelt() {
  const table = $('table');
  if (table.hidden) return;
  const wide = matchMedia('(min-width:1000px) and (min-height:521px)').matches;
  const side = matchMedia('(max-height:520px) and (orientation:landscape)').matches;
  const r = id => $(id).getBoundingClientRect();
  const T = table.getBoundingClientRect(), seats = r('seats'), mine = r('mine'), center = r('center');
  const top = side ? center.top - 2 : seats.top + Math.min(seats.height * .55, 60);
  const left = side ? center.left - 4 : wide ? T.width * .025 : 3;
  const width = side ? center.width + 8 : T.width - left * 2;
  const bottom = side ? r('who').bottom + 7 : mine.bottom + (wide ? 16 : 9);
  Object.assign($('felt').style, { left: left + 'px', top: top - T.top + 'px', width: width + 'px', height: bottom - top + 'px' });
  $('felt').style.setProperty('--mark', center.top + center.height / 2 - top + 'px');
}

/* ---------- waiting room, chat, dialogs ---------- */
function renderLobby() {
  overlay('title', false); overlay('lobby', true); $('table').hidden = true;
  $('lcode').textContent = code;
  $('lcount').textContent = `${lobby.length} of ${maxP} players`;
  $('lplayers').innerHTML = lobby.map((p, i) => `<li>${clean(p.name)}${i === 0 ? ' 👑' : ''}${p.id === uid ? ' (you)' : ''}</li>`).join('');
  $('lspec').textContent = spec.on ? `Spectators ${specs.length}/${spec.max}: ${specs.map(p => p.name).join(', ')}` : 'Spectators are off';
  $('go').hidden = !isHost;
  $('go').disabled = lobby.length < 2;
  $('go').textContent = lobby.length < 2 ? 'Waiting for players…' : `Start with ${lobby.length} players`;
  $('lwait').textContent = watch ? 'You are watching' : isHost ? '' : 'Waiting for the room creator…';
  specControls($('lcontrols'));
}
function specControls(box) {
  box.replaceChildren();
  if (!isHost || !code) return;
  const b = (t, f) => { const e = document.createElement('button'); e.textContent = t; e.onclick = () => { f(); specControls(box); }; box.append(e); };
  b('Spectators: ' + (spec.on ? 'ON' : 'OFF'), () => setSpectators(!spec.on, spec.max));
  if (spec.on) { b('−', () => setSpectators(true, spec.max - 1)); box.append('Max ' + spec.max); b('+', () => setSpectators(true, spec.max + 1)); }
}
let unread = 0;
function drawChat() {
  const box = $('log');
  box.innerHTML = chat.map(m => `<div><b>${clean(m.n)}:</b> ${clean(m.t)}</div>`).join('') || '<p>No messages yet.</p>';
  box.scrollTop = box.scrollHeight;
}
function openChat() {
  unread = 0; $('chatbtn').dataset.n = ''; $('bubbles').replaceChildren();
  drawChat(); overlay('chat', true);
}
/* speech bubble on whoever sent the message */
function chatPing(m) {
  if (!$('chat').classList.contains('off')) return;
  const name = String(m.n).replace(/ \(watching\)$/, ''), own = name === myName();
  if (!own) { unread++; $('chatbtn').dataset.n = unread; beep(760, .08); }
  const b = document.createElement('button'), who = document.createElement('b');
  b.className = 'bubble'; b.dataset.from = name;
  who.textContent = m.n; b.append(who, ' ' + m.t);
  b.onclick = openChat;
  [...$('bubbles').children].filter(e => e.dataset.from === name).forEach(e => e.remove());
  $('bubbles').append(b);
  placeBubble(b);
  setTimeout(() => b.remove(), 5000);
}
function placeBubble(b) {
  const name = b.dataset.from;
  let at = null;
  if (!$('stats').classList.contains('off')) at = null;
  else if (lobby) at = [...$('lplayers').children][lobby.findIndex(p => p.name === name)];
  else {
    const j = G.P.findIndex(p => p.name === name);
    if (j >= 0) at = j === me && !watch ? $('who') : document.querySelector(`.seat[data-p="${j}"] header`);
  }
  const r = at?.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight;
  if (!r || !r.width) { b.classList.add('loose'); return; } /* spectators have no seat */
  const x = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2));
  const above = at.id === 'who' || (lobby && r.top > h + 10);
  b.classList.add(above ? 'above' : 'below');
  b.style.left = x + 'px';
  b.style.top = (above ? r.top - h - 8 : r.bottom + 8) + 'px';
  b.style.setProperty('--tail', Math.max(12, Math.min(w - 12, r.left + r.width / 2 - x)) + 'px');
}
function fullBox(c, text, can) {
  $('fulltext').textContent = text + (can ? ' You can still watch.' : '');
  $('fspec').hidden = !can;
  $('fspec').onclick = () => { overlay('full', false); $('code').value = c; join(true); };
  overlay('full', true);
}
async function share() {
  if (!code) return;
  const url = location.origin + location.pathname + '?room=' + code;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Tongits', text: 'Join my Tongits room ' + code, url });
    else { await navigator.clipboard.writeText(url); toast('Invite link copied'); }
  } catch (e) { if (e.name !== 'AbortError') toast('Room code: ' + code); }
}

function goHome(text) {
  leaveRoom();
  if (stopRoom) stopRoom();
  stopRoom = ref = null; code = ''; social();
  idle = true; gameNo++; busy = false; dealing = false; lobby = null; watch = false; pend = []; sel = []; groups = []; order = []; isHost = true;
  Object.assign(G, { P: [], stock: [], pile: [], over: false, res: null, fight: null, msg: '', bonus: '' });
  seen.clear(); hush(); drag = null; $('bubbles').replaceChildren(); unread = 0; $('chatbtn').dataset.n = '';
  document.querySelectorAll('.fly').forEach(e => e.remove());
  ['lobby', 'fightbar', 'stats', 'details', 'ask', 'full', 'sets', 'chat', 'help'].forEach(i => overlay(i, false));
  $('table').hidden = true; overlay('title', true);
  if (online()) netStatus();
  if (text) toast(text);
}
function playOffline() { goHome(); idle = false; numPlayers = +$('n').value; G.lastW = -1; start(); }

/* ---------- animation ---------- */
const seen = new Map(); /* card id -> zone */
const zoneOf = e => e.closest('#hand') ? 'hand' : e.closest('.meld') ? 'meld' : e.id === 'pile' ? 'pile' : 'other';
const cardEls = () => [...document.querySelectorAll('#table [data-k]:not([data-k="none"])')];
function snapshotCards() {
  const m = new Map();
  cardEls().forEach(e => m.set(e.dataset.k, e.getBoundingClientRect()));
  return m;
}
function glide(el, from, ms) {
  const to = el.getBoundingClientRect();
  if (!from || !to.width || !el.animate) return;
  el.animate([{ translate: `${from.left + from.width / 2 - to.left - to.width / 2}px ${from.top + from.height / 2 - to.top - to.height / 2}px`, opacity: .4 }, { translate: '0 0', opacity: 1 }],
    { duration: ms, easing: 'cubic-bezier(.22,.8,.25,1)' });
}
let prevTurn = 0;
function animate(before) {
  if (dealing) return;
  const els = cardEls(), now = new Map(els.map(e => [e.dataset.k, zoneOf(e)]));
  const fresh = els.length > 0 && !G.pile.length && !G.over && ![...now.keys()].some(k => seen.has(k));
  if (fresh && !calm) deal();
  else if (!calm) {
    const actor = prevTurn === me ? $('hand') : document.querySelector(`.seat[data-p="${prevTurn}"] .fan`) || $('hand');
    els.forEach(e => {
      const k = e.dataset.k, z = now.get(k), was = seen.get(k);
      if (was === z) return;
      const from = before.get(k) || (z === 'hand' ? $('deck') : actor).getBoundingClientRect();
      glide(e, from, 450);
    });
  }
  seen.clear(); now.forEach((z, k) => seen.set(k, z));
  prevTurn = G.turn;
}
/* two-second shuffle and deal; every action is blocked until it ends */
function deal() {
  dealing = true;
  document.body.classList.add('dealing');
  const g = gameNo, mineEls = [...$('hand').children];
  mineEls.forEach(e => e.style.visibility = 'hidden');
  const targets = [];
  for (let r = 0; r < 13; r++) for (let q = 0; q < G.P.length; q++) {
    const j = (G.turn + q) % G.P.length;
    if (r >= G.P[j].h.length) continue;
    targets.push(j === me && mineEls.length ? mineEls[r] : document.querySelector(j === me ? '#who' : `.seat[data-p="${j}"] .fan`));
  }
  const FLY = 320, gap = (SHUFFLE - FLY) / Math.max(1, targets.length - 1);
  targets.forEach((t, i) => setTimeout(() => {
    if (g !== gameNo || !dealing || !t) return;
    const a = $('deck').getBoundingClientRect(), b = t.getBoundingClientRect(), f = document.createElement('div');
    f.className = 'fly back';
    Object.assign(f.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    document.body.append(f);
    f.animate([{ translate: '0 0', scale: 1 }, { translate: `${b.left + b.width / 2 - a.left - a.width / 2}px ${b.top + b.height / 2 - a.top - a.height / 2}px`, scale: .7 }],
      { duration: FLY, easing: 'ease-out' }).onfinish = () => { f.remove(); if (mineEls.includes(t)) t.style.visibility = ''; };
    if (i % 3 === 0) beep(420, .04);
  }, i * gap));
  setTimeout(() => {
    document.body.classList.remove('dealing');
    if (g !== gameNo) return;
    dealing = false; show();
  }, SHUFFLE);
}

/* ---------- controls ---------- */
const ACTIONS = { draw, take, meld, discard, fight, group: toggleGroup, auto: autoMeld, sort: sortHand, next: start, sit, results: () => { closedStats = null; shownStats = ''; show(); } };

/* drag: rearrange, group, drop a meld, sapaw, dump */
function place(id, target, x, y) {
  if (idle || dealing || watch) return;
  const g = groups.find(g => g.includes(id));
  if (g) sel = [...g];
  const ids = sel.includes(id) ? [...sel] : [id];
  const onPile = target?.closest('#pile'), meldEl = target?.closest('.meld'), onMine = target?.closest('#mine');
  if (onPile || meldEl || onMine) {
    sel = ids;
    if (!myTurn() || G.phase !== 'play') return say(myTurn() ? 'Draw first.' : 'Wait for your turn.');
    if (onPile) return discard();
    if (meldEl) return hit(+meldEl.dataset.o, +meldEl.dataset.m);
    return meld();
  }
  const others = [...$('hand').children].filter(e => !ids.includes(e.dataset.k));
  const next = others.find(e => { const r = e.getBoundingClientRect(); return y < r.top || (y <= r.bottom && x < r.left + r.width / 2); });
  const over = target?.closest('#hand .card')?.dataset.k;
  const shown = handOrder().map(o => o.id), moving = shown.filter(i => ids.includes(i));
  order = shown.filter(i => !ids.includes(i));
  order.splice(next ? order.indexOf(next.dataset.k) : order.length, 0, ...moving);
  const into = over && groups.find(g => g.includes(over) && !ids.some(i => g.includes(i)));
  const own = groups.find(g => ids.every(i => g.includes(i)));
  if (!(own && over && own.includes(over))) {
    groups = groups.map(g => g === into ? [...g, ...ids] : g.filter(i => !ids.includes(i))).filter(g => g.length > 1);
  }
  sel = []; show();
}
function dragEls(k) {
  const g = groups.find(g => g.includes(k)), ids = g || (sel.includes(k) ? sel : [k]);
  return [...$('hand').children].filter(e => ids.includes(e.dataset.k));
}
addEventListener('pointerdown', e => {
  noClick = 0;
  try { audio(); } catch (err) {}
  const c = e.target.closest('#hand .card');
  if (c && !dealing && e.isPrimary && e.button === 0) drag = { k: c.dataset.k, x: e.clientX, y: e.clientY, on: false };
});
addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 14 : 8)) return;
  drag.on = true;
  dragEls(drag.k).forEach(el => el.classList.add('drag'));
  dragEls(drag.k).forEach(el => el.style.translate = `${dx}px ${dy}px`);
});
function endDrag(e, cancel) {
  const d = drag;
  drag = null;
  if (!d || !d.on) return;
  noClick = Date.now();
  const target = cancel ? null : document.elementFromPoint(e.clientX, e.clientY);
  $('hand').querySelectorAll('.drag').forEach(el => { el.classList.remove('drag'); el.style.translate = ''; });
  if (!cancel) place(d.k, target, e.clientX, e.clientY);
  if (pendingShow || cancel) { pendingShow = false; show(); }
}
addEventListener('pointerup', e => endDrag(e, false));
addEventListener('pointercancel', e => endDrag(e, true));

document.addEventListener('click', e => {
  if (Date.now() - noClick < 300) return;
  const t = e.target.closest('button');
  if (!t || t.disabled) return;
  if (t.dataset.close) return overlay(t.dataset.close, false);
  if (t.dataset.k && t.closest('#hand')) return pick(t.dataset.k);
  if (t.classList.contains('meld')) return hit(+t.dataset.o, +t.dataset.m);
  if (t.dataset.a) return ACTIONS[t.dataset.a]();
});
$('deck').onclick = () => draw();
$('pile').onclick = () => {
  if (myTurn() && G.phase === 'draw') take();
  else if (myTurn() && sel.length === 1) discard();
};
$('off').onclick = playOffline;
$('host').onclick = () => host(+$('rn').value, +$('rs').value);
$('join').onclick = () => join(false);
$('spectate').onclick = () => join(true);
$('go').onclick = beginRound;
$('leave').onclick = () => goHome();
$('lshare').onclick = $('room').onclick = share;
$('back').onclick = () => overlay('ask', true);
$('quit').onclick = () => goHome();
$('gear').onclick = () => { $('mute').textContent = 'Sound: ' + (muted ? 'Off' : 'On'); specControls($('scontrols')); overlay('sets', true); };
$('mute').onclick = () => { muted = !muted; store('local', 'mute', muted ? '1' : ''); if (muted) hush(); $('mute').textContent = 'Sound: ' + (muted ? 'Off' : 'On'); };
$('helpbtn').onclick = $('rules').onclick = () => overlay('help', true);
$('full-screen').hidden = !document.documentElement.requestFullscreen;
$('full-screen').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
$('chatbtn').onclick = $('lchat').onclick = openChat;
$('chatform').onsubmit = e => { e.preventDefault(); sendChat($('ct').value.trim()); $('ct').value = ''; };
$('challenge').onclick = () => respond(true);
$('fold').onclick = () => respond(false);
$('sx').onclick = () => { closedStats = G.res?.id; overlay('stats', false); };
$('smore').onclick = () => overlay('details', true);
$('dclose').onclick = () => overlay('details', false);
$('feltpick').onclick = () => setFelt(FELTS[(FELTS.indexOf(felt) + 1) % FELTS.length]);
setFelt(felt);

addEventListener('keydown', e => {
  if (e.target.matches('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey || idle || lobby) return;
  if (e.key === 'Escape') { sel = []; document.querySelectorAll('.over:not(#title):not(#lobby)').forEach(o => o.classList.add('off')); return show(); }
  const a = { d: 'draw', t: 'take', m: 'meld', x: 'discard', f: 'fight', g: 'group', a: 'auto', s: 'sort', n: 'next' }[e.key.toLowerCase()];
  if (a && (a !== 'next' || (G.over && Date.now() >= revealAt + REVEAL))) ACTIONS[a]();
});

addEventListener('resize', () => { if (!idle && !lobby && !dealing) { layoutHand(); layFelt(); } });
addEventListener('pagehide', () => beat(true));
/* keep the phone screen awake during a game */
let lock = null;
setInterval(async () => {
  if (!navigator.wakeLock) return;
  try {
    if (!idle && !document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen');
    else if (idle && lock && !lock.released) await lock.release();
  } catch (e) {}
}, 3000);

/* ---------- start-up ---------- */
$('nm').value = store('local', 'pname') || '';
$('nm').oninput = () => store('local', 'pname', $('nm').value);
const invite = new URLSearchParams(location.search).get('room');
if (invite) {
  $('code').value = invite.toUpperCase().slice(0, 6);
  $('invite').hidden = false;
  $('invite').textContent = `You were invited to room ${$('code').value}. Type your name, then tap Join.`;
}
connect();

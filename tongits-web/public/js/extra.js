/* Profiles, emotes, spectator features, house rules, menus. */
'use strict';
const MALE = ['👦','👨','🧔','👨‍🦱','🤴','👴'], FEMALE = ['👧','👩','👩‍🦰','👱‍♀️','👸','👵'];
const COLORS = ['#2563eb','#db2777','#15803d','#a32533','#7c3aed','#d97706'];
const EMOTES = [['😂','Haha!'],['😭','Iyak'],['😡','Grr'],['😎','Easy'],['👍','Nice'],['🤯','Hala!'],['😴','Bagal'],['👑','GG']];
let av = store('local', 'av') || '👦|#2563eb';
let X = { room: '', info: {}, off: [], seen: {}, my: {} };
const make = (tag, props, parent) => { const e = Object.assign(document.createElement(tag), props); if (parent) parent.append(e); return e; };
const badge = v => { const [f, c] = String(v || '🙂|#4b5b6b').split('|'); return `<i class="av" style="background:${COLORS.includes(c) ? c : '#4b5b6b'}">${clean(f).slice(0, 8)}</i>`; };
const wantsWatch = id => !!X.info[id]?.next;
const nameOf = id => (lobby || G.P).concat(specs).find(p => p.id === id)?.name || 'Someone';
const publish = () => { X.my.av = av; if (code) side('u-' + uid).set(X.my).catch(() => {}); };

/* ---------- per-player channel ---------- */
function sync() {
  if (X.room !== code) {
    X.off.forEach(f => f());
    X = { room: code, info: {}, off: [], seen: {}, my: {} };
    $('ask2').classList.add('off');
    if (code) publish();
  }
  if (!code) return;
  (lobby || G.P).concat(specs).forEach(p => {
    if (!p.id || X.seen[p.id] !== undefined) return;
    X.seen[p.id] = 0;
    X.off.push(side('u-' + p.id).onSnapshot(s => {
      if (!s.exists) return;
      const d = X.info[p.id] = s.data();
      if (d.em && d.em.t !== X.seen[p.id]) { if (Date.now() - d.em.t < 8000) pop(p.id, d.em.i); X.seen[p.id] = d.em.t; }
      show();
    }));
  });
}
/* ---------- spectators ---------- */
const allowed = id => { const a = X.info[id]?.ans?.[uid]; return !!a && a.ok && a.t === X.my.req?.[id]; };
function askCheck() {
  if (!code || watch || !$('ask2').classList.contains('off')) return;
  const s = specs.find(s => { const t = X.info[s.id]?.req?.[uid]; return t && X.my.ans?.[s.id]?.t !== t; });
  if (!s) return;
  const t = X.info[s.id].req[uid];
  $('asktext').textContent = `${s.name} wants to see your cards.`;
  const reply = ok => { X.my.ans = { ...X.my.ans, [s.id]: { t, ok } }; publish(); overlay('ask2', false); };
  $('allow').onclick = () => reply(true); $('deny').onclick = () => reply(false);
  overlay('ask2', true);
}
function watcherView() {
  const hand = $('hand');
  hand.classList.toggle('spec', watch);
  if (!watch) return;
  hand.innerHTML = G.P.map(p => {
    const asked = X.my.req?.[p.id], a = X.info[p.id]?.ans?.[uid];
    const body = allowed(p.id) ? p.h.map(c => mini(c).replace(/data-k="[^"]*"/, '')).join('')
      : `<button class="act" data-view="${clean(p.id)}">${asked ? (a?.t === asked ? 'Denied. Ask again' : 'Waiting for reply…') : '👁 View cards'}</button>`;
    return `<div class="vrow"><b>${clean(p.name)}</b>${body}</div>`;
  }).join('');
}
ACTIONS.sit = async () => {
  if (sitting !== code) return sit();
  sitting = ''; say('Cancelled. You stay a spectator.');
  const d = side('j'), x = await d.get();
  d.set({ l: (x.exists ? x.data().l : []).filter(p => p.id !== uid) }).catch(saveFail);
};
ACTIONS.watchnext = () => {
  X.my.next = !X.my.next; publish();
  say(X.my.next ? 'You will watch from the next round.' : 'You will keep playing.');
};
function switchToWatch() {
  if (!code || watch || lobby || !X.my.next || !G.P.length || G.P.some(p => p.id === uid)) return;
  watch = true; sitting = ''; X.my.next = false; publish();
  side('s').set({ l: [...specs.filter(p => p.id !== uid), { id: uid, name: myName() }] });
}
/* ---------- drawing on top of the game ---------- */
function deco() {
  if (lobby) [...$('lplayers').children].forEach((li, i) => li.insertAdjacentHTML('afterbegin', badge(lobby[i].id === uid ? av : X.info[lobby[i].id]?.av)));
  else {
    document.querySelectorAll('.seat').forEach(s => { const p = G.P[s.dataset.p]; s.querySelector('header b').insertAdjacentHTML('afterbegin', badge(p.bot ? '🤖|#4b5b6b' : X.info[p.id]?.av)); });
    const p = G.P[me]; if (p) $('who').insertAdjacentHTML('afterbegin', badge(p.id === uid ? av : X.info[p.id]?.av));
  }
  $('watchers').hidden = !code || !specs.length;
  $('watchers').textContent = '👁 ' + specs.length;
  $('emobtn').hidden = !code || watch;
}
const baseShow = show;
show = function () {
  if (idle) return;
  switchToWatch(); baseShow();
  if (drag && drag.on) return;
  if (!lobby && G.P.length) {
    watcherView();
    const box = $('actions'), sitBtn = box.querySelector('[data-a=sit]');
    if (sitBtn && sitting === code) sitBtn.textContent = '✓ Joining next round (tap to cancel)';
    if (code && !watch && !isHost && spec.on) box.insertAdjacentHTML('beforeend', btn(X.my.next ? '✓ Watching next' : '👁 Watch next', 'watchnext', true));
  }
  deco();
};
document.addEventListener('click', e => {
  const v = e.target.closest('[data-view]');
  if (!v) return;
  X.my.req = { ...X.my.req, [v.dataset.view]: Date.now() }; publish(); show();
});
/* ---------- emotes ---------- */
function pop(id, i) {
  if (!EMOTES[i]) return;
  const j = G.P.findIndex(p => p.id === id);
  const at = lobby ? $('lplayers').children[lobby.findIndex(p => p.id === id)] : j === me && !watch ? $('who') : document.querySelector(`.seat[data-p="${j}"]`);
  const r = at?.getBoundingClientRect();
  const e = make('div', { className: 'emote', innerHTML: `<span>${EMOTES[i][0]}</span><small>${clean(nameOf(id))}: ${EMOTES[i][1]}</small>` }, document.body);
  e.style.left = Math.max(60, Math.min(innerWidth - 60, r ? r.left + r.width / 2 : innerWidth / 2)) + 'px';
  e.style.top = Math.max(60, r ? r.top + r.height / 2 : innerHeight / 2) + 'px';
  beep(880, .12); setTimeout(() => e.remove(), 2500);
}
/* ---------- new controls ---------- */
const nav = document.querySelector('nav');
make('button', { id: 'watchers', className: 'chip', hidden: true, title: 'Tap to stop sharing your cards' }, nav).onclick = () => {
  X.my.ans = {}; X.my.req = X.my.req || {};
  specs.forEach(s => { const t = X.info[s.id]?.req?.[uid]; if (t) X.my.ans[s.id] = { t, ok: false }; });
  publish(); toast(`Watching: ${specs.map(s => s.name).join(', ')}. Your cards are hidden from them.`);
};
const tray = make('div', { id: 'tray', className: 'off' }, document.body);
make('button', { id: 'emobtn', className: 'ic', textContent: '😀', hidden: true, ariaLabel: 'Emotes' }, nav).onclick = () => tray.classList.toggle('off');
let lastEmote = 0;
EMOTES.forEach(([f], i) => make('button', { textContent: f }, tray).onclick = () => {
  tray.classList.add('off');
  if (Date.now() - lastEmote < 2000) return;
  lastEmote = Date.now(); X.my.em = { i, t: lastEmote }; publish(); pop(uid, i);
});
const panel = (id, html) => make('div', { id, className: 'over off', innerHTML: html }, document.body);
panel('ask2', '<h2>Show your cards?</h2><p id="asktext"></p><button id="allow" class="act green">Allow</button><button id="deny" class="act red">Deny</button>');
const prof = panel('prof', '<h2>Your profile</h2><div id="mypic"></div><h3>Male</h3><div class="row" id="pm"></div><h3>Female</h3><div class="row" id="pf"></div><h3>Custom</h3><input id="pc" maxlength="4" placeholder="Any emoji" aria-label="Custom emoji"><div class="row" id="pk"></div><button class="act gold" data-close="prof">Done</button>');
const setAv = (f, c) => { const [a, b] = av.split('|'); av = (f || a) + '|' + (c || b); store('local', 'av', av); $('mypic').innerHTML = $('profbtn').innerHTML = badge(av); publish(); };
MALE.forEach(f => make('button', { className: 'pick', textContent: f }, $('pm')).onclick = () => setAv(f));
FEMALE.forEach(f => make('button', { className: 'pick', textContent: f }, $('pf')).onclick = () => setAv(f));
COLORS.forEach(c => { const b = make('button', { className: 'pick', ariaLabel: 'Color' }, $('pk')); b.style.background = c; b.onclick = () => setAv(null, c); });
$('pc').oninput = () => { const v = clean($('pc').value).replace('|', '').trim(); if (v) setAv(v); };
make('button', { id: 'profbtn', ariaLabel: 'Profile' }, document.querySelector('#title .top')).onclick = () => prof.classList.remove('off');
setAv();
/* house rules */
const sel_ = (id, label, opts) => `<label>${label}<select id="${id}">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
const rulesHTML = k => `<details><summary>House rules</summary>${sel_(k + 'j', 'Jokers (wild, 0 pts)', [[0, 'Off'], [1, 'On']])}${sel_(k + 'f', 'Fight / challenge', [[1, 'On'], [0, 'Off']])}${sel_(k + 't', 'Challenge timer', [[10000, '10s'], [5000, '5s'], [20000, '20s']])}${sel_(k + 'c', 'Table color', FELTS.map(f => [f, f]))}</details>`;
$('off').insertAdjacentHTML('beforebegin', rulesHTML('o'));
$('host').insertAdjacentHTML('beforebegin', rulesHTML('r'));
function useRules(k) { RULES = { joker: $(k + 'j').value === '1', fight: $(k + 'f').value === '1', limit: +$(k + 't').value, felt: $(k + 'c').value }; setFelt(RULES.felt); }
$('off').onclick = () => { useRules('o'); playOffline(); };
$('host').onclick = () => { useRules('r'); host(+$('rn').value, +$('rs').value); };
/* invite code: copy just the code, accept a pasted link */
make('button', { className: 'act', textContent: 'Copy code' }, $('lshare').parentElement).onclick = () =>
  navigator.clipboard.writeText(code).then(() => toast('Code copied'), () => toast('Room code: ' + code));
$('code').removeAttribute('maxlength');
$('code').oninput = () => { const v = $('code').value, m = v.match(/room=([a-z0-9]{6})/i); $('code').value = (m ? m[1] : v.trim()).toUpperCase().slice(0, 6); };
/* leave / quit menu */
make('button', { className: 'act', textContent: '⚙ Settings' }, $('ask')).onclick = () => { overlay('ask', false); $('gear').click(); };
make('button', { className: 'act', textContent: 'Quit game' }, $('ask')).onclick = () => { goHome(); window.close(); toast('You can now close this tab.'); };
/* title screen suits */
const sky = make('div', { id: 'sky', ariaHidden: 'true' }, $('title'));
for (let i = 0; i < 14; i++) make('i', { textContent: S[i % 4] }, sky).style.cssText = `left:${i * 7 + 2}%;animation-delay:-${i * 1.7 % 11}s`;
setInterval(() => { sync(); askCheck(); if (code && !idle) { $('watchers').hidden = !specs.length; $('watchers').textContent = '👁 ' + specs.length; } }, 800);

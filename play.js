'use strict';
/* global SPOKEN, GREETINGS, tongue, $, app, num, now, H, HH, Y, N, T0, T1, zoneAt, CITIES, friends, MAX, keep, go, bars, esc, hhmm, stamp, span, tonight, calm, burst, kick, sparks, put, two, people, globe, hands, all, last */
// ---------------------------------------------------------------- what a hand can do
// Where a finger makes fireworks: anywhere that does nothing else. On a TV that is all but the globe.
const free = e => !e.target.closest(app.classList.contains('quiet') ? 'canvas, #tip, #ask' : 'button, input, a, canvas, dialog, form, .at, #tip, #ask, #hint, #friends li');

// ---- a place on the globe: its time, and how long it has been or will be
const tip = $('#tip'); let chosen = null, rolled = false;
const offset = z => (Date.UTC(Y, 0, 1) - zoneAt[z]) / H;
const clockIn = (z, t) => { const d = new Date(t + offset(z) * H); return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`; };
function drawTip(t) {
  tip.hidden = !chosen; if (!chosen) return;
  const c = chosen, l = (SPOKEN[c.cc] ?? 'en').split(' ')[0], at = zoneAt[c.z], there = tonight(), kept = friends.includes(c), full = friends.length >= MAX;
  put('#tip', `${rolled ? '<p class="you">You celebrate in</p>' : ''}<b>${esc(c.n)}</b> <span>${esc(c.c)}</span><button class="x" type="button" aria-label="Close">×</button>
    ${there ? `<p>It’s <b>${clockIn(c.z, t)}</b> there</p>` : ''}<p>${t >= at ? `In ${Y} for <b>${span(t - at)}</b>` : there ? `${Y} begins in <b>${span(at - t)}</b>` : `${Y} begins there on ${stamp(at)}, your time`}</p>
    <p class="hi" lang="${l}">“${GREETINGS[l]}” <span lang="en">${tongue(l)}</span></p>
    <div><button class="watch" type="button">Watch its midnight</button>${kept || full ? '' : '<button class="keep" type="button">Keep it</button>'}</div>`);
}
hands.pick = (c, won = false) => { chosen = c; rolled = won; mark(null); if (c) $('#ask').hidden = true; drawTip(now()); };
tip.onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const c = chosen;
  if (b.className === 'keep') { friends.push(c); keep(); drawTip(now()); return; }
  globe.look(null); hands.pick(null); if (b.className === 'watch') go(zoneAt[c.z] - 5e3);
};
function visit(c) { all.close(); globe.look(c); hands.pick(c); }

// ---- the small label that follows the mouse
const tag = $('#label');
function mark(html, x, y) {
  tag.hidden = !html; if (!html) return; tag.innerHTML = html;
  const w = tag.offsetWidth, h = tag.offsetHeight; tag.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w - 8, x - w / 2))}px,${y - h - 16 < 8 ? y + 20 : y - h - 16}px)`;
}
hands.hover = (c, x, y) => mark(c && `<b>${esc(c.n)}</b> ${tonight() ? clockIn(c.z, now()).slice(4) : esc(c.c)}`, x, y);

// ---- city names turn the globe
document.addEventListener('click', e => { const s = e.target.closest?.('.at'); if (s && !app.classList.contains('quiet')) visit(CITIES[+s.dataset.i]); });

// ---- the bars: who is it, and a click watches that midnight
const barAt = e => { const r = bars.getBoundingClientRect(), v = T0 + (e.clientX - r.left - 6) / (r.width - 12) * (T1 - T0), n = N.reduce((a, b) => Math.abs(b.t - v) < Math.abs(a.t - v) ? b : a); return Math.abs(n.t - v) / (T1 - T0) * r.width < 14 ? n : null; };
let downAt = 0;
bars.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons) return; const n = barAt(e); bars.style.cursor = n ? 'pointer' : ''; mark(n && `<b>${hhmm(n.t)}</b> ${esc(n.lands.slice(0, 3).map(l => l.n).join(', '))}${n.lands.length > 3 ? ` and ${n.lands.length - 3} more` : ''}<br>${people(n.pop)} people`, e.clientX, bars.getBoundingClientRect().top + 8); });
bars.addEventListener('pointerleave', () => mark(null));
bars.addEventListener('pointerdown', e => { downAt = e.clientX; mark(null); });
bars.addEventListener('pointerup', e => { const n = Math.abs(e.clientX - downAt) < 5 && barAt(e); if (n) go(n.t - 5e3); });


// ---- the globe as a wheel: where will you celebrate?
const TOWNS = CITIES.filter(c => c.pop > 8e5);
hands.loose = v => { $('#center').hidden = !v; measured = 0; };
$('#center').onclick = () => { hands.pick(null); $('#ask').hidden = true; globe.recenter(); };
$('#spin').onclick = () => { hands.pick(null); $('#ask').hidden = true; const c = TOWNS[Math.floor(Math.random() * TOWNS.length)]; globe.roll(c, () => { hands.pick(c, true); const r = $('#globe').getBoundingClientRect(); spark(r.left + r.width / 2, r.top + r.height / 3, 1.6); }); };

// ---------------------------------------------------------------- the words are solid: sparks bounce off them, a blast throws them about, and they come back
const CELL = 6, DIGIT0 = 1000, BALL = 2000, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let grid = new Int16Array(0), cols = 0, bodies = [], digits = [], shards = [], kicked = 0, broken = 0, measured = 0;
const near = () => last && !last.over && tonight() && last.n.t - now() < 12e3 && now() < last.n.t + 2e3; // nobody touches the number then
// Every word an element of its own; punctuation stays with the word before it.
function wrap() {
  for (const s of ['#who', '#places', '#towns', '#mine', '#stat']) {
    const box = $(s); if (box.__w === box.__h) continue; box.__w = box.__h; const list = [], walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) list.push(walk.currentNode); for (const e of box.querySelectorAll('.at, .more')) e.classList.add('w');
    for (const t of list) {
      if (t.parentElement.closest('.w')) continue; const f = document.createDocumentFragment(); let first = true;
      for (const part of t.data.split(/(\s+)/)) { if (!part) continue; if (first && /^[,.;:]+$/.test(part) && t.previousSibling?.nodeType === 1) t.previousSibling.append(part); else if (part.trim()) { const w = document.createElement('span'); w.className = 'w'; w.textContent = part; f.append(w); } else f.append(part); first = false; }
      t.replaceWith(f);
    }
  }
}
const body = o => ({ x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, on: false, ...o });
// Where the digits' ink is: the line box sits lower than they do.
const ink = () => { const r = num.getBoundingClientRect(), a = app.getBoundingClientRect(), em = parseFloat(getComputedStyle(num).fontSize); return { t: r.top - a.top - .0585 * em, h: .704 * em, em }; };
function measure() {
  wrap(); measured = performance.now(); const a = app.getBoundingClientRect(); cols = Math.ceil(a.width / CELL); const rows = Math.ceil(a.height / CELL); grid = new Int16Array(cols * rows);
  const fill = (x, y, w, h, id) => { for (let r = Math.max(0, Math.round(y / CELL)); r < Math.min(rows, Math.round((y + h) / CELL)); r++) grid.fill(id, r * cols + clamp(Math.round(x / CELL), 0, cols), r * cols + clamp(Math.round((x + w) / CELL), 0, cols)); };
  bodies = [];
  for (const e of app.querySelectorAll('.w, #tools button, #spin, #center, #friends li, #friends input')) {
    if (!e.offsetWidth || getComputedStyle(e).visibility === 'hidden') continue; const b = e.__b ??= body({ e }), q = e.getBoundingClientRect();
    if (!b.on) Object.assign(b, { l: q.left - a.left, t: q.top - a.top, w: q.width, h: q.height }); bodies.push(b); fill(b.l, b.t + b.h * .2, b.w, b.h * .62, bodies.length);
  }
  const shown = !app.matches('.greeting, .writing'), g = ink();
  digits = [...num.children].map((e, i) => { const b = digits[i] ?? body({ i }), q = e.getBoundingClientRect(); if (!b.on) { b.l = q.left - a.left; b.w = q.width; } b.t = g.t; b.h = g.h; if (shown && !shards.length) { if (e.localName === 'b') { fill(b.l + b.w * .1, g.t + g.h * .17, b.w * .8, g.h * .2, DIGIT0 + i); fill(b.l + b.w * .1, g.t + g.h * .79, b.w * .8, g.h * .2, DIGIT0 + i); } else fill(b.l + b.w * .05, g.t, b.w * .9, g.h, DIGIT0 + i); } return b; });
  const q = $('#globe canvas').getBoundingClientRect(), R = q.width / 2 - 3; if (R > 20) for (let y = -R; y < R; y += CELL) { const w = Math.sqrt(R * R - y * y); fill(q.left - a.left + q.width / 2 - w, q.top - a.top + q.height / 2 + y, w * 2, CELL, BALL); }
}
const at = (x, y) => x < 0 || y < 0 || x >= cols * CELL ? 0 : grid[Math.floor(y / CELL) * cols + Math.floor(x / CELL)] || 0;
hands.bounce = (p, x, y) => {
  const id = at(p.x, p.y); if (!id || at(x, y)) return;
  if (at(p.x, y)) p.vx *= -.55; else { p.vy *= -.5; p.vx *= .92; } const b = bodies[id - 1]; if (b && !b.on) { b.on = true; b.vy += .5; b.vx += p.vx * .1; } p.x = x; p.y = y;
};
// A blast at x, y throws everything near it, the harder the closer.
function blast(x, y, s) {
  kicked = performance.now(); const R = 46 + s * 46;
  for (const b of [...bodies, ...digits]) {
    const mx = b.l + b.w / 2, my = b.t + b.h / 2, d = Math.hypot(x - clamp(x, b.l, b.l + b.w), y - clamp(y, b.t, b.t + b.h)), f = s * 7.5 / (1 + (d / R) ** 2) ** 1.4 / (1 + b.w * b.h / 14e3); if (f < .12) continue;
    const a = Math.atan2(my - y, mx - x) + (Math.random() - .5) * .9; b.vx += Math.cos(a) * f; b.vy += Math.sin(a) * f; b.vr += (Math.random() - .5) * f * 2.2; b.on = true;
  }
  for (const p of letters) { const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) + 1, f = s * 9 / (1 + (d / R) ** 2); p.vx += dx / d * f; p.vy += dy / d * f; }
}
// The number breaks: six pieces of every digit fly away from x, y, and put themselves together again. They always show the time.
function shatter(x, y, s) {
  if (shards.length || near() || app.matches('.greeting, .writing')) return false;
  const a = app.getBoundingClientRect(), n = num.getBoundingClientRect(), g = ink(), top = n.top - a.top; if (!g.h) return false;
  for (const [i, d] of [...num.children].entries()) {
    const w = d.offsetWidth, l = n.left - a.left + d.offsetLeft, u = [-.04, .3 + Math.random() * .4, 1.04], v = [-.02, .2 + Math.random() * .25, .55 + Math.random() * .25, 1.02], jit = v.map((_, r) => r % 3 ? (Math.random() - .5) * .3 : 0);
    const P = (c, r) => [(u[c] + (c === 1 ? jit[r] : 0)) * w, v[r] * g.h - .0585 * g.em];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
      const poly = [P(c, r), P(c + 1, r), P(c + 1, r + 1), P(c, r + 1)], ox = poly.reduce((m, q) => m + q[0], 0) / 4, oy = poly.reduce((m, q) => m + q[1], 0) / 4, e = num.cloneNode(false); e.removeAttribute('id'); e.removeAttribute('role'); e.className = 'shard'; e.append(d.cloneNode(true)); e.firstChild.style.transform = '';
      Object.assign(e.style, { left: l + 'px', top: top + 'px', clipPath: `polygon(${poly.map(q => q.map(z => z.toFixed(1) + 'px').join(' ')).join()})`, transformOrigin: `${ox}px ${oy}px` }); app.append(e);
      const dx = l + ox - x, dy = top + oy - y, d0 = Math.hypot(dx, dy) + 20, f = s * (3.4 + Math.random() * 3) / (1 + d0 / 900); shards.push(body({ e, i, cx: l + ox, cy: top + oy, vx: dx / d0 * f + (Math.random() - .5) * 3, vy: dy / d0 * f + (Math.random() - .5) * 3 - 1.5, vr: (Math.random() - .5) * 16 }));
    }
  }
  broken = performance.now(); app.classList.add('broken'); return true;
}
function mend() { for (const p of shards) p.e.remove(); shards = []; app.classList.remove('broken'); measured = 0; }
// Free flight first, then a pull back to its place that grows.
function fly(b, k, since, free, w, h, cx, cy) {
  const pull = since < free ? 0 : Math.min(.055, (since - free) / 700 * .055), drag = (since < free ? .985 : .84) ** k;
  b.vx = (b.vx - b.x * pull * k) * drag; b.vy = (b.vy - b.y * pull * k + (since < free ? .14 * k : 0)) * drag; b.vr = (b.vr - b.r * pull * k) * drag; b.x += b.vx * k; b.y += b.vy * k; b.r += b.vr * k;
  if (since < free) { if ((cx + b.x < 0 && b.vx < 0) || (cx + b.x > w && b.vx > 0)) b.vx *= -.7; if ((cy + b.y < 0 && b.vy < 0) || (cy + b.y > h && b.vy > 0)) b.vy *= -.7; }
  return since > free + 200 && Math.abs(b.x) + Math.abs(b.y) + Math.abs(b.r) < .5 && Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.vr) < .2;
}
const move = b => `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px) rotate(${b.r.toFixed(1)}deg)`;
function physics(t, k) {
  let busy = false; const w = app.clientWidth, since = t - kicked;
  for (const b of bodies) if (b.on) { busy = true; if (fly(b, k, since, 380, w, HH, b.l + b.w / 2, b.t + b.h / 2)) { Object.assign(b, body({})); b.e.style.transform = ''; } else b.e.style.transform = move(b); }
  digits.forEach((b, i) => { const e = num.children[i]; if (!e) return; if (b.on) { busy = true; if (fly(b, k, since, 160, w, HH, b.l, b.t)) Object.assign(b, body({})); } e.style.transform = b.on ? move(b) : ''; });
  if (shards.length) { busy = true; const age = t - broken; let home = true; for (const p of shards) { if (!fly(p, k, age, 620, w, HH, p.cx, p.cy)) home = false; p.e.style.transform = move(p); } if (home || age > 2600 || near()) mend(); }
  return busy;
}

// ---------------------------------------------------------------- fireworks by hand, each finger in its own colour
const SHADES = ['#d6246e', '#4b2bd6', '#0b7a5e', '#c2410c', '#1c1030'];
let shade = 0, rockets = [], lines = [], letters = [], lettersEnd = 0;
const fingers = new Map(), at0 = (x, y) => { const r = app.getBoundingClientRect(); return [x - r.left, y - r.top]; };
const spark = (x, y, s, c = SHADES[shade++ % 4]) => { if (sparks.length < 2600 && !calm.matches) burst(...at0(x, y), s, c); };
function letGo(f, big = 0) {
  if (f.line) { f.line.free = true; return; }
  const s = big || .8 + Math.min(1, (performance.now() - f.at) / 1300) * 2.1;
  rockets.push({ x: f.x, y: f.y, vx: (Math.random() - .5) * 1.6, to: Math.max(30, f.y - HH * (.2 + s * .17)), s, c: f.c, out: false }); kick();
}
// A burst that throws things: a strong one, or one on a digit, breaks the number.
function explode(x, y, s, c, hit = 0) {
  burst(x, y, s, c); if (hit === BALL) { const q = $('#globe canvas').getBoundingClientRect(), a = app.getBoundingClientRect(); globe.push(Math.sign(q.left - a.left + q.width / 2 - x) * -160 * s); }
  if (hit >= DIGIT0 && hit < BALL && s > 1.15) shatter(x, y, s * 1.3); blast(x, y, s);
}
// A touch on the number breaks all of it and throws every word; in the last seconds before a midnight it only shakes.
function press(e) {
  if (app.matches('.greeting, .writing')) return false; const [x, y] = at0(e.clientX, e.clientY), a = app.getBoundingClientRect(), g = ink(), r = num.getBoundingClientRect();
  if (y < g.t || y > g.t + g.h || x < r.left - a.left || x > r.right - a.left) return false;
  if (performance.now() - measured > 1000) measure(); if (near()) { blast(x, y, .8); kick(); return true; }
  const c = SHADES[shade++ % 4]; if (shatter(x, y, 3)) { burst(x, y, 2, c); burst(x, y, 1.2, '#ffffff', true); blast(x, y, 3.4); } return true;
}
app.addEventListener('pointerdown', e => {
  if (!free(e) || calm.matches || press(e)) return;
  const [x, y] = at0(e.clientX, e.clientY); fingers.set(e.pointerId, { x, y, at: performance.now(), c: SHADES[shade++ % 4] }); kick();
});
addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f) return; const [x, y] = at0(e.clientX, e.clientY);
  if (!f.line && Math.hypot(x - f.x, y - f.y) > 14) { f.line = { p: [[f.x, f.y]], c: f.c, done: 0 }; lines.push(f.line); }
  if (f.line) { const l = f.line.p.at(-1); if (Math.hypot(x - l[0], y - l[1]) > 5) f.line.p.push([x, y]); } else { f.x = x; f.y = y; }
});
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (f) letGo(f); });
app.addEventListener('contextmenu', e => { if (free(e) && fingers.size) e.preventDefault(); });
const ember = (x, y, c, v) => { const a = Math.random() * 6.283; sparks.push({ x, y, vx: Math.cos(a) * v * Math.random(), vy: Math.sin(a) * v * Math.random(), l: 1, d: .03 + Math.random() * .03, c, w: 1.2 + Math.random() }); };
hands.paint = (g, t, k) => {
  if (t - measured > 1000) measure();
  for (const f of fingers.values()) if (!f.line) { const s = Math.min(1, (t - f.at) / 1300); g.globalAlpha = .25; g.fillStyle = f.c; g.beginPath(); g.arc(f.x, f.y, 14 + s * 34 + Math.sin(t / 70) * 2, 0, 7); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(f.x, f.y, 5 + s * 9, 0, 7); g.fill(); }
  rockets = rockets.filter(r => {
    r.y -= clamp((r.y - r.to) * .07, 3.5, 13) * k; r.x += r.vx * k; ember(r.x, r.y + 6, r.c, .8); g.fillStyle = r.c; g.beginPath(); g.arc(r.x, r.y, 3.5, 0, 7); g.fill();
    // It starts inside the words under the finger, and bursts on the first ones it meets after that.
    const hit = r.then ? 0 : at(r.x, r.y); if (!hit) r.out = true; if (r.y > r.to && !(hit && r.out)) return true;
    explode(r.x, r.y, r.s, r.c, r.out ? hit : 0); r.then?.(); return false;
  });
  lines = lines.filter(l => {
    if (l.free) { for (let n = Math.max(1, Math.ceil(l.p.length / 45 * k)); n-- && l.p.length > 1;) { const [x, y] = l.p.shift(); if (++l.done % 5 === 0) { burst(x, y, .45, l.c, l.done % 20 > 0); if (l.done % 15 === 0) blast(x, y, .5); } else ember(x, y, l.c, 1.6); } }
    const p = l.p; if (p.length > 1) { g.strokeStyle = l.c; g.lineJoin = 'round'; for (const [w, a] of [[12, .2], [4, 1]]) { g.lineWidth = w; g.globalAlpha = a; g.beginPath(); g.moveTo(...p[0]); for (const q of p) g.lineTo(...q); g.stroke(); } g.globalAlpha = 1; const h = l.free ? p[0] : p.at(-1); for (let i = 0; i < 3; i++) ember(h[0], h[1], i ? l.c : '#ffffff', 2.4); }
    return !l.free || p.length > 1;
  });
  if (letters.length) {
    const slow = .84 ** k;
    for (const p of letters) { p.vx = (p.vx + (p.tx - p.x) * .035 * k) * slow; p.vy = (p.vy + (p.ty - p.y) * .035 * k) * slow; p.x += p.vx * k; p.y += p.vy * k; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.w * (.8 + .3 * Math.sin(t / 90 + p.f)), 0, 7); g.fill(); }
    if (t > lettersEnd) { for (const p of letters) sparks.push({ x: p.x, y: p.y, vx: p.vx + (Math.random() - .5) * 1.6, vy: p.vy + (Math.random() - .7) * 1.4, l: 1, d: .012 + Math.random() * .014, c: p.c, w: p.w }); letters = []; app.classList.remove('writing'); }
  }
  const busy = physics(t, k);
  return busy || fingers.size || rockets.length || lines.length || letters.length;
};


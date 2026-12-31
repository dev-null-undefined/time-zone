'use strict';
/* global $, app, now, H, HH, SH, W, Y, N, T0, T1, zoneAt, CITIES, own, keep, link, bars, esc, hhmm, span, people, and, tonight, calm, burst, kick, sparks, globe, hands, last, render, playing, stage, hello, hush, greetTimer, loud, audio, SHADES, shade, rockets, letters, lettersEnd, fingers, at0, spark, letGo, near, clockIn, mark, drawTip, shards, num, mend */
// What the Party button opens: words in the sky, toasts and two guessing games; and the notes of the night.
// ---- words in the sky, in the number's place; never in the last seconds before a midnight
let message = '', waiting = '';
function say(txt) {
  txt = [...txt.replace(/\s+/g, ' ').trim()].slice(0, 40).join(''); if (!txt || !W) return;
  if (near()) { waiting = txt; return; } waiting = '';
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), words = txt.split(' '), font = px => `900 ${px}px Hanken, system-ui, sans-serif`;
  let best = null;
  for (let rows = 1; rows <= Math.min(3, words.length); rows++) { // the split that lets the letters be largest
    g.font = font(100); const full = g.measureText(txt).width / rows, out = ['']; for (const w of words) { const l = out.at(-1), n = l ? `${l} ${w}` : w; if (l && g.measureText(n).width > full * 1.12 && out.length < rows) out.push(w); else out[out.length - 1] = n; }
    const px = Math.min(SH * .92 / out.length / 1.02, W * .98 / Math.max(...out.map(l => g.measureText(l).width)) * 100); if (!best || px > best.px) best = { px, out };
  }
  const { px, out } = best, r = stage.getBoundingClientRect(), [ox, oy] = at0(r.left, r.top); c.width = Math.ceil(W); c.height = Math.ceil(SH * 1.1); g.font = font(px); g.textBaseline = 'middle';
  out.forEach((l, i) => g.fillText(l, 2, SH / 2 + (i - (out.length - 1) / 2) * px * 1.02));
  if (calm.matches) { hush(); clearTimeout(greetTimer); hello.lang = 'en'; hello.dir = 'auto'; hello.style.fontSize = px * .9 + 'px'; hello.innerHTML = '<span></span>'; hello.firstChild.textContent = txt; app.classList.add('greeting'); greetTimer = setTimeout(hush, 5e3); return; }
  const d = g.getImageData(0, 0, c.width, c.height).data, dots = []; let step = 3; const read = () => { dots.length = 0; for (let y = 0; y < c.height; y += step) for (let x = 0; x < c.width; x += step) if (d[(y * c.width + x) * 4 + 3] > 120) dots.push([x, y]); }; read(); while (dots.length > 3600) { step += 1; read(); }
  if (!dots.length) return; // nothing to see in it
  const cx = ox + W * .5, cy = oy + SH * .5, tint = SHADES[shade++ % 4];
  app.classList.add('writing'); kick();
  // This rocket flies through everything, and the letters come out of it.
  rockets.push({ x: cx, y: HH - 20, vx: 0, to: cy, s: 1.4, c: tint, then: () => { letters = dots.map(([x, y]) => ({ x: cx, y: cy, vx: 0, vy: 0, tx: ox + x + Math.random() * step * .5, ty: oy + y + Math.random() * step * .5, c: Math.random() < .8 ? tint : '#ffffff', w: step * .6, f: Math.random() * 6 })); lettersEnd = performance.now() + 5200; } });
}
const party$ = $('#party');
$('#sayf').onsubmit = e => { e.preventDefault(); message = [...$('#sayi').value.trim()].slice(0, 40).join(''); keep(); party$.close(); say(message); };
$('#sayc').onclick = async () => { message = [...$('#sayi').value.trim()].slice(0, 40).join(''); keep(); const b = $('#sayc'); try { await navigator.clipboard.writeText(link()); b.textContent = 'Copied'; } catch { b.textContent = 'Copy it from the address bar'; } setTimeout(() => { b.textContent = 'Copy link'; }, 1800); };

// ---------------------------------------------------------------- the night as a tune: a note for every midnight that passes, low for many people
let heard = 0, noted = 0;
function pluck(n) {
  if (!loud || !audio || performance.now() - noted < 28) return; noted = performance.now();
  const t = audio.currentTime, k = Math.max(0, Math.min(14, Math.round((9.3 - Math.log10(n.pop + 1)) * 3))), o = audio.createOscillator(), g = audio.createGain();
  o.type = 'triangle'; o.frequency.value = 130.8 * 2 ** (Math.floor(k / 5) + [0, 2, 4, 7, 9][k % 5] / 12); g.gain.setValueAtTime(.26 - k * .008, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.1); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 1.15);
}

// ---------------------------------------------------------------- toasts: the guests take the midnights in turn, from the one after the deal
let guests = [], dealt = 0;
const guest = x => [...x.replace(/~/g, '').trim()].slice(0, 24).join('');
const mineT = () => own(Y);
function turns() { const from = Math.max(0, N.findIndex(n => n.t >= dealt)), to = N.findIndex(n => n.t === mineT()), end = to > from ? to : N.length - 1, len = Math.max(1, end - from + (to > from ? 0 : 1)); return guests.map((g, i) => ({ g, n: N[from + i % len] })); }
const toasts = n => turns().filter(x => x.n === n).map(x => x.g);
const and = a => a.join(', ').replace(/, ([^,]*)$/, ' and $1');
hands.who = n => { const g = toasts(n); return g.length ? ` · ${esc(and(g))}’s toast` : ''; };
hands.mine = (n, on) => {
  let h = ''; if (guests.length) { const x = turns().filter(x => x.n.t > now()).sort((a, b) => a.n.t - b.n.t)[0]; if (x && !on) h += `<br>Next toast: <b>${esc(and(toasts(x.n)))}</b>, ${esc(x.n.lands[0].n)}, ${hhmm(x.n.t)}`; }
  return h;
};
function drawToasts() { $('#toastl').innerHTML = turns().sort((a, b) => a.n.t - b.n.t).map(({ g, n }) => `<li><b>${esc(g)}</b> ${esc(n.lands[0].n)} <span>${hhmm(n.t)}</span></li>`).join(''); }
$('#toastf').onsubmit = e => { e.preventDefault(); const g = $('#toasti').value.split(',').map(guest).filter(Boolean).slice(0, 40); if (!guests.length || !dealt) dealt = N.find(n => n.t > now())?.t ?? N[0].t; guests = g; if (!g.length) dealt = 0; keep(); drawToasts(); render(); };

hands.link = p => { if (message) p.push('say=' + encodeURIComponent(message)); if (guests.length) p.push(`toast=${Math.round(dealt / 6e4)}~${guests.map(encodeURIComponent).join('~')}`); };
hands.read = q => {
  message = [...(q.get('say') ?? '')].slice(0, 40).join(''); const m = (q.get('toast') ?? '').split('~'); guests = m.slice(1).map(guest).filter(Boolean).slice(0, 40); dealt = (+m[0] || 0) * 6e4;
};

// ---------------------------------------------------------------- is it 2027 there yet?
const ask = $('#ask'); let q = null, streak = 0, most = 0;
const soonest = () => { const n = N.find(n => n.t > now()); return n ? n.t - now() : Infinity; };
function question() {
  if (!tonight() || soonest() < 16e3) { ask.hidden = true; q = null; return; }
  const big = CITIES.filter(c => c.pop > 15e5 && Math.abs(zoneAt[c.z] - now()) < 4 * H && c !== q?.c), yes = big.filter(c => zoneAt[c.z] <= now()), no = big.filter(c => zoneAt[c.z] > now()), pool = yes.length && no.length ? (Math.random() < .5 ? yes : no) : big;
  if (!pool.length) { ask.hidden = true; return; }
  q = { c: pool[Math.floor(Math.random() * pool.length)] }; hands.pick(null); globe.look(null); ask.hidden = false;
  ask.innerHTML = `<button class="x" type="button" aria-label="Close">×</button><p>${streak ? `${streak} in a row` : 'Which year is it in'}</p><b>${esc(q.c.n)}</b> <span>${esc(q.c.c)}</span><div><button type="button" data-y="0">${Y - 1}</button><button type="button" data-y="1">${Y}</button></div>`;
}
ask.onclick = e => {
  const b = e.target.closest('button'); if (!b) return; if (b.className === 'x') { ask.hidden = true; q = null; globe.look(null); return; }
  if (b.dataset.again) { streak = 0; question(); return; } if (!q || q.done) return; q.done = true;
  const is = zoneAt[q.c.z] <= now(), ok = is === (b.dataset.y === '1'); globe.look(q.c); if (ok) { streak++; most = Math.max(most, streak); const r = b.getBoundingClientRect(); spark(r.left + r.width / 2, r.top, .8 + Math.min(2, streak * .2)); }
  ask.innerHTML = `<button class="x" type="button" aria-label="Close">×</button><p>${ok ? 'Right' : 'No'}, it’s <b>${clockIn(q.c.z, now())}</b> in</p><b>${esc(q.c.n)}</b> <span>${esc(q.c.c)}</span>${ok ? '' : `<p>You got ${streak}. Most tonight: ${most}</p><div><button type="button" data-again="1">Again</button></div>`}`;
  if (ok) setTimeout(() => { if (q?.done && !ask.hidden) question(); }, 1700);
};
$('#quizb').onclick = () => { party$.close(); streak = 0; question(); };

// ---------------------------------------------------------------- guess on the strip
const GUESS = [
  { q: () => `When is half of humanity in ${Y}?`, a: () => { const all = N.reduce((a, n) => a + n.pop, 0); let s = 0; return N.find(n => (s += n.pop) * 2 >= all); }, t: n => `Half of humanity is in at ${hhmm(n.t)}, with ${esc(n.lands[0].n)}` },
  { q: () => 'Which midnight has the most people?', a: () => N.reduce((a, b) => b.pop > a.pop ? b : a), t: n => `${people(n.pop)} people at once at ${hhmm(n.t)}, with ${esc(n.lands[0].n)}` },
  { q: () => 'Which midnight has the most countries?', a: () => N.reduce((a, b) => b.lands.length > a.lands.length ? b : a), t: n => `${n.lands.length} countries at once at ${hhmm(n.t)}, with ${esc(n.lands[0].n)}` },
];
let guess = -1, bar$ = $('#hint');
function nextGuess() { guess++; if (guess >= GUESS.length) { guess = -1; bar$.hidden = true; return; } bar$.hidden = false; bar$.innerHTML = `<b>${GUESS[guess].q()}</b> Click your guess on the strip.`; app.classList.add('asking'); }
$('#guessb').onclick = () => { party$.close(); guess = -1; nextGuess(); };
function guessed(e) {
  const r = bars.getBoundingClientRect(), v = T0 + (e.clientX - r.left - 6) / (r.width - 12) * (T1 - T0), g = GUESS[guess], n = g.a(), off = Math.abs(v - n.t); app.classList.remove('asking');
  const x = r.left + 6 + (n.t - T0) / (T1 - T0) * (r.width - 12); if (off < 40 * 6e4) for (let i = 0; i < 4; i++) setTimeout(() => spark(x + (Math.random() - .5) * 120, r.top - 40 - Math.random() * 120, 1.4), i * 160); else spark(x, r.top, 1);
  globe.look(n.cities[0]); mark(null); bar$.innerHTML = `<b>${g.t(n)}.</b> ${off < 40 * 6e4 ? 'You had it!' : `You were ${span(off)} off.`} <button type="button">${guess < GUESS.length - 1 ? 'Next one' : 'Done'}</button>`;
}
bar$.onclick = e => { if (e.target.closest('button')) { globe.look(null); nextGuess(); } };
bars.addEventListener('pointerdown', e => { if (app.classList.contains('asking')) { e.stopImmediatePropagation(); guessed(e); } }, true);

// ---------------------------------------------------------------- all together, once a second
let lastT = now();
hands.midnight = (n, me) => { for (const [id, f] of fingers) { fingers.delete(id); letGo(f, 3); } if (message && n.t === me) setTimeout(() => say(message), 1600); };
// The pieces of a broken number go on showing the time; when it gets longer or shorter they give way to it.
function sync() { if (shards.at(-1).i !== num.children.length - 1) { mend(); return; } for (const p of shards) p.e.firstChild.textContent = num.children[p.i].textContent; }
hands.tick = t => {
  drawTip(t); shards.length && sync();
  if ((playing || bars.onpointermove) && Math.abs(t - lastT) < 6 * H) { const n = N.find(n => (n.t > lastT && n.t <= t) || (n.t > t && n.t <= lastT)); if (n) pluck(n); } lastT = t;
  if (!ask.hidden && !q?.done && soonest() < 13e3) { ask.hidden = true; q = null; } if (waiting && !near()) say(waiting);
};
$('#fun').onclick = () => { party$.showModal(); $('#sayi').value = message; $('#toasti').value = guests.join(', '); drawToasts(); };
party$.onclick = e => { const r = party$.getBoundingClientRect(); if (e.target.closest('.shut') || (e.target === party$ && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom))) party$.close(); };
hands.read(new URLSearchParams(location.hash.slice(1))); render(); if (message) setTimeout(() => say(message), 1500);

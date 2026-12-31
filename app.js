'use strict';
/* global NY, GREETINGS, SPOKEN, Globe */
const $ = s => document.querySelector(s), app = $('#app'), H = 3600e3;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 700px)');
const query = new URLSearchParams(location.search);
// How long one midnight stays on: a minute, or as long as its greetings take (greet() below).
const party = n => Math.max(60e3, 3e3 + n.langs.length * 2.7e3 + Math.floor(n.langs.length / 6) * 2.7e3);

// What a hand can do: play.js and party.js fill it in.
const hands = { pick() {}, hover() {}, loose() {}, alone: () => app.classList.contains('quiet') };

// ---------------------------------------------------------------- places and midnights
const CITIES = NY.cities.map(([n, c, pop, z, lon, lat]) => ({ n, c: NY.countries[c][0], cc: NY.countries[c][1], pop, z, lon, lat }));
// Every midnight of the New Year y, first to last. The offsets are fixed here (see tools/build-data.py) because
// countries change their clocks at short notice, and an older browser would put them an hour off.
function nights(y) {
  const off = NY.zones.map((z, i) => NY.later[y]?.[i] ?? z[1]), by = new Map(), spread = {};
  off.forEach((o, i) => { if (!by.has(o)) by.set(o, new Set()); by.get(o).add(i); });
  const whole = new Map();
  for (const c of CITIES) { (spread[c.c] ??= new Set()).add(off[c.z]); whole.set(c.c, (whole.get(c.c) ?? 0) + c.pop); }
  const all = [...by].map(([o, zones]) => {
    const cities = CITIES.filter(c => zones.has(c.z)), names = new Map(), langs = new Map();
    // A country with one time is named itself; one with several, by its largest city there.
    for (const c of cities) { const split = spread[c.c].size > 1, k = names.get(c.c) ?? { n: split ? c.n : c.c, pop: 0 }; k.pop += c.pop; names.set(c.c, k); }
    for (const c of cities) (SPOKEN[c.cc] ?? 'en').split(' ').forEach((l, i) => langs.set(l, (langs.get(l) ?? 0) + (c.pop + 1) / (i * 2 + 1)));
    const down = m => [...m].sort((a, b) => (b[1].pop ?? b[1]) - (a[1].pop ?? a[1]));
    // The same places as countries, each with its cities there; part: 'part' or 'most' of a country that has other times too.
    const lands = new Map();
    for (const c of [...cities].sort((a, b) => b.pop - a.pop)) { const l = lands.get(c.c) ?? { n: c.c, pop: 0, cities: [] }; l.pop += c.pop; l.cities.push(c); l.part = spread[c.c].size < 2 ? '' : l.pop * 2 < whole.get(c.c) ? 'part' : 'most'; lands.set(c.c, l); }
    return { t: Date.UTC(y, 0, 1) - o * H, cities: [...cities].sort((a, b) => b.pop - a.pop), lands: [...lands.values()].sort((a, b) => b.pop - a.pop), names: down(names).map(x => x[1].n), langs: down(langs).map(x => x[0]), pop: [...zones].reduce((a, i) => a + NY.zones[i][2], 0) };
  }).sort((a, b) => a.t - b.t);
  return { all, at: off.map(o => Date.UTC(y, 0, 1) - o * H) };
}
let Y = 0, N = [], zoneAt = [], T0 = 0, T1 = 1;
function setYear(y) { if (y === Y) return; Y = y; const n = nights(y); N = n.all; zoneAt = n.at; T0 = N[0].t - H; T1 = N.at(-1).t + H; lag = new Date(y, 0, 1).getTime() - own(y); $('#t0').textContent = stamp(T0); $('#t1').textContent = stamp(T1); }
// On 1 January (UTC) it is still that night; from the 2nd on, the next one.
const target = t => { const d = new Date(t), y = d.getUTCFullYear(); return d.getUTCMonth() === 0 && d.getUTCDate() === 1 ? y : y + 1; };

// ---------------------------------------------------------------- the clock
let shift = 0;
if (query.get('at')) { const t = Date.parse(query.get('at')); if (t) shift = t - Date.now(); }
const now = () => Date.now() + shift;
// A browser older than this year's changes has the wrong clock for a few places: NY.moved knows them.
let lag = 0;
const own = y => { const z = NY.moved?.[Intl.DateTimeFormat().resolvedOptions().timeZone], b = new Date(y, 0, 1).getTime(); return z == null ? b : zoneAt[z]; };
const hhmm = t => new Date(t + lag).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const stamp = t => `${new Date(t + lag).toLocaleDateString('en', { weekday: 'short' })} ${hhmm(t)}`;
const two = v => String(v).padStart(2, '0');
const esc = s => s.replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);
const people = p => p >= 995e6 ? (p / 1e9).toFixed(1) + ' billion' : p >= 1e6 ? Math.round(p / 1e6) + ' million' : p >= 1e4 ? Math.round(p / 1e3) + ' thousand' : String(Math.round(p / 100) * 100);
const span = ms => { const m = Math.round(ms / 60e3); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : m < 1 ? 'under a minute' : `${m} min`; };
// The first few of a list, and a button for the rest: it opens the whole list (openAll).
const some = (a, k, what = '') => (a.length <= k ? a.join(', ').replace(/, ([^,]*)$/, ' and $1') : a.slice(0, k).join(', ')) + (a.length > k ? ` <button class="more" type="button" aria-haspopup="dialog">and ${a.length - k} more${what}</button>` : '');

// ---------------------------------------------------------------- the stage: the number, or a greeting in its place
const stage = $('#stage'), num = $('#num'), hello = $('#hello'), DIGIT = .704; // DIGIT: a digit's height in Anybody, in em
let W = 0, HH = 0, SH = 0, lastNum = '';
function setNumber(txt) {
  if (txt === lastNum) return;
  const same = lastNum.replace(/\d/g, '0') === txt.replace(/\d/g, '0');
  lastNum = txt;
  num.innerHTML = [...txt].map(c => c === ':' ? '<b>:</b>' : `<i>${c}</i>`).join('');
  if (!same) fitNumber(txt);
}
// The font has a width axis: the digits get as wide as it takes to fill the stage at its full height.
function fitNumber(txt = lastNum) {
  if (!W || !txt) return;
  const d = txt.replace(/\D/g, '').length, c = txt.length - d, tall = SH / DIGIT;
  // Measured: Anybody's widest digit takes .092 + .0061 em for each percent of its width axis; .02 is air.
  const cell = Math.max(.417, Math.min(1.027, (W / tall - c * .3) / d)), size = Math.min(tall, W / (d * cell + c * .3));
  num.style.setProperty('--w', (cell - .112) / .0061 + '%');
  num.style.setProperty('--cell', cell + 'em'); num.style.setProperty('--size', size + 'px');
}
// The largest size at which the greeting fits the stage, over as many lines as its words allow.
function setHello(lang) {
  hello.lang = lang; hello.dir = /^(ar|fa|ur|he)$/.test(lang) ? 'rtl' : 'ltr'; hello.innerHTML = '<span></span>';
  const s = hello.firstChild; s.textContent = GREETINGS[lang];
  s.innerHTML = s.innerHTML.replace('ť', '<i>ť</i>'); // Hanken leaves a hole after it
  for (let px = SH * .8; px > 14; px *= .95) { hello.style.fontSize = px + 'px'; if (s.scrollWidth <= W && hello.scrollWidth <= W + 1 && s.getBoundingClientRect().height <= SH) break; }
}
// Browsers name a few languages otherwise than greetings.js does.
const mine = (navigator.languages ?? [navigator.language]).map(l => l.toLowerCase()).map(l => /^zh-(tw|hk|mo|hant)/.test(l) ? 'zh-hant' : /^zh/.test(l) ? 'zh-hans' : l.replace(/^(no|nn)\b/, 'nb').replace(/^tl\b/, 'fil'));
// The visitor's own languages first, in their order, when they are spoken there; then the rest, the most spoken first.
function greetings(n) {
  const own = mine.map(m => n.langs.find(l => l.toLowerCase() === m) ?? n.langs.find(l => l === m.split('-')[0])).filter(Boolean), seen = new Set();
  return [...own, ...n.langs].filter(l => !seen.has(GREETINGS[l]) && seen.add(GREETINGS[l]));
}
let greetTimer = 0, tongues = '';
const tongue = l => { try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(l).replace(' Bokmål', ''); } catch { return ''; } };
// The languages in which it is this greeting, as in Malay and Indonesian.
const spoken = (n, l) => n.langs.filter(x => GREETINGS[x] === GREETINGS[l]).map(tongue).filter(Boolean).join(' and ');
function greet(n) {
  hush(); const g = greetings(n); let i = 0;
  const next = () => { if (i && i % 6 === 0 && !app.classList.contains('rest')) { app.classList.add('rest'); app.classList.remove('greeting'); inTongue(''); greetTimer = setTimeout(next, 2600); return; } app.classList.remove('rest'); app.classList.remove('greeting'); greetTimer = setTimeout(() => { const l = g[i++ % g.length]; setHello(l); inTongue(spoken(n, l)); app.classList.add('greeting'); greetTimer = setTimeout(next, 2400); }, calm.matches ? 0 : 250); };
  greetTimer = setTimeout(next, 2200);
}
const inTongue = s => { tongues = s; if (last?.on) render(); };
function hush() { clearTimeout(greetTimer); tongues = ''; app.classList.remove('greeting', 'rest'); }

// ---------------------------------------------------------------- the night as a strip
const bars = $('#bars'), bx = bars.getContext('2d'), fx = $('#fx'), fc = fx.getContext('2d');
let BW = 0, BH = 0;
function drawBars(t) {
  const x = v => 6 + (v - T0) / (T1 - T0) * (BW - 12), w = Math.max(4, BW / 27 / 4 * .72), top = Math.sqrt(Math.max(...N.map(n => n.pop)));
  bx.clearRect(0, 0, BW, BH);
  for (const n of N) { const k = 5 + (BH - 14) * Math.sqrt(n.pop) / top; bx.fillStyle = t >= n.t ? '#1c1030' : '#1c103050'; bx.beginPath(); bx.roundRect(x(n.t) - w / 2, BH - k, w, k, 2); bx.fill(); }
  if (t >= T0 && t <= T1) { bx.fillStyle = '#1c1030'; bx.fillRect(x(t) - 1, 0, 2, BH); bx.beginPath(); bx.arc(x(t), 6, 6, 0, 7); bx.fill(); }
  bars.setAttribute('aria-valuenow', Math.round(Math.max(0, Math.min(1, (t - T0) / (T1 - T0))) * 100)); bars.setAttribute('aria-valuetext', stamp(t));
}
function go(t) { stop(); shift = t - Date.now(); moved(); }
function moved() { app.classList.toggle('shifted', Math.abs(shift) > 1500); last = null; hush(); render(); }
bars.addEventListener('pointerdown', e => { bars.setPointerCapture?.(e.pointerId); drag(e); bars.onpointermove = drag; });
for (const k of ['pointerup', 'pointercancel']) bars.addEventListener(k, () => { bars.onpointermove = null; });
function drag(e) { const r = bars.getBoundingClientRect(); go(T0 + Math.max(0, Math.min(1, (e.clientX - r.left - 6) / (r.width - 12))) * (T1 - T0)); }
bars.addEventListener('keydown', e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); go(now() + s * 15 * 60e3); } });
$('#live').onclick = () => { stop(); shift = 0; setYear(target(now())); moved(); };
// The whole night in 30 seconds.
let playing = 0;
function stop() { if (playing) cancelAnimationFrame(playing); playing = 0; label(); }
function play() {
  if (playing) { stop(); shift = 0; moved(); return; }
  if (!tonight()) setYear(Y - 1);
  const from = performance.now(), a = T0, b = T1;
  const step = ms => { const k = (ms - from) / 30e3; if (k >= 1) { stop(); shift = 0; setYear(target(now())); moved(); return; } shift = a + k * (b - a) - Date.now(); app.classList.add('shifted'); playing = requestAnimationFrame(step); };
  hush(); playing = requestAnimationFrame(step); label();
}
const tonight = () => now() >= T0 - 13 * H;
function label() { $('#play').textContent = playing ? 'Stop' : tonight() ? 'Play the night' : 'Replay last year'; }
$('#play').onclick = play;

// ---------------------------------------------------------------- fireworks, behind the words
let sparks = [], shells = [], burning = false;
function fireworks() {
  if (calm.matches) return;
  for (let i = 0; i < 46; i++) shells.push({ at: performance.now() + i * 210 * (.6 + Math.random() * .8), x: app.clientWidth * (.02 + Math.random() * .98), y: HH * (.06 + Math.random() * .62), s: Math.min(2.6, .9 + app.clientWidth / 900) * (.7 + Math.random() * .6) });
  kick();
}
const kick = () => { if (!burning) { burning = true; burnt = performance.now(); requestAnimationFrame(burn); } };
let burnt = 0;
function burst(x, y, s, c = Math.random() < .72 ? '#ffffff' : '#1c1030', quiet = false) {
  for (let i = 0, n = 30 + s * 26; i < n; i++) { const a = Math.random() * 6.283, v = (.5 + Math.random() ** .5 * 2.3) * s; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, d: .009 + Math.random() * .012, c, w: 1.4 + Math.random() * 1.8 }); }
  if (!quiet) boom(s); kick();
}
function burn() {
  const t = performance.now(), w = app.clientWidth, k = Math.max(.2, Math.min(3, (t - burnt) / 16.67)), slow = .972 ** k; burnt = t;
  fc.clearRect(0, 0, w, HH);
  shells = shells.filter(s => { if (s.at > t) return true; burst(s.x, s.y, s.s, s.c, s.quiet); return false; });
  fc.lineCap = 'round';
  for (const p of sparks) { const x = p.x, y = p.y; p.x += p.vx * k; p.y += p.vy * k; hands.bounce?.(p, x, y); p.vx *= slow; p.vy = p.vy * slow + .022 * k; p.l -= p.d * k; fc.globalAlpha = Math.max(0, p.l) * (p.c === '#1c1030' ? .3 : 1); fc.strokeStyle = p.c; fc.lineWidth = p.w; fc.beginPath(); fc.moveTo(p.x - p.vx * 3.4, p.y - p.vy * 3.4); fc.lineTo(p.x, p.y); fc.stroke(); }
  sparks = sparks.filter(p => p.l > 0); fc.globalAlpha = 1;
  const more = hands.paint?.(fc, t, k);
  if (sparks.length || shells.length || more) requestAnimationFrame(burn); else { burning = false; fc.clearRect(0, 0, w, HH); }
}
let audio = null, loud = false, lastBoom = 0;
function boom(size) {
  if (!loud || !audio || performance.now() - lastBoom < 90) return; lastBoom = performance.now();
  const t = audio.currentTime, len = .9, b = audio.createBuffer(1, audio.sampleRate * len, audio.sampleRate), d = b.getChannelData(0), src = audio.createBufferSource(), low = audio.createBiquadFilter(), g = audio.createGain();
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / audio.sampleRate * 7);
  low.type = 'lowpass'; low.frequency.setValueAtTime(900, t); low.frequency.exponentialRampToValueAtTime(90, t + .6); g.gain.value = .2 * Math.min(1.4, size);
  src.buffer = b; src.connect(low).connect(g).connect(audio.destination); src.start();
}
$('#sound').onclick = () => { loud = !loud; if (loud) { audio ??= new AudioContext(); audio.resume(); boom(1.2); } $('#sound').textContent = loud ? 'Sound on' : 'Sound off'; $('#sound').setAttribute('aria-pressed', loud); };

// ---------------------------------------------------------------- friends' cities, kept in the link alone: after its #, which no server is sent
const MAX = 4, plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
let friends = [];
function find(q, cc) { const k = plain(q); if (!k) return null; const c = cc ? CITIES.filter(x => x.cc === cc) : CITIES; return c.find(x => plain(x.n) === k) ?? c.find(x => plain(`${x.n}, ${x.c}`) === k) ?? (cc ? null : c.find(x => plain(x.c) === k) ?? c.find(x => plain(x.n).startsWith(k))) ?? null; }
function read() {
  friends = []; hands.read?.(new URLSearchParams(location.hash.slice(1)));
  for (const w of (new URLSearchParams(location.hash.slice(1)).get('with') ?? '').split('~').slice(0, MAX)) { const m = w.match(/^(.*)-([A-Z]{2})$/), c = m ? find(m[1], m[2]) : find(w); if (c && !friends.includes(c)) friends.push(c); }
}
read();
addEventListener('hashchange', () => { read(); drawFriends(now(), true); });
function link() { const u = new URL(location.href); u.search = ''; const p = friends.length ? ['with=' + friends.map(c => encodeURIComponent(c.n) + (c.cc ? '-' + c.cc : '')).join('~')] : []; hands.link?.(p); u.hash = p.join('&'); return u.href; }
function keep() { try { history.replaceState(null, '', link()); } catch { /* a framed copy has no address of its own */ } drawFriends(now(), true); }
function drawFriends(t, force) {
  const h = friends.map((c, i) => { const at = zoneAt[c.z]; return `<li><b class="at" data-i="${CITIES.indexOf(c)}">${esc(c.n)}</b><span><em>${t >= at ? `in ${Y} since ` : 'at '}</em>${hhmm(at)}</span><button type="button" data-i="${i}" aria-label="Remove ${esc(c.n)}">×</button></li>`; }).join(''), ul = $('#friends ul');
  if (force || ul.__h !== h) { ul.__h = h; ul.innerHTML = h; } $('#friends').classList.toggle('full', friends.length >= MAX);
}
$('#friends ul').onclick = e => { const b = e.target.closest('button'); if (b) { friends.splice(+b.dataset.i, 1); keep(); } };
$('#friends form').onsubmit = e => { e.preventDefault(); const i = $('#friends input'), c = find(i.value); $('#miss').textContent = c || !i.value.trim() ? '' : 'I don’t know that city. Try a larger one nearby.'; if (c) { if (!friends.includes(c)) friends.push(c); i.value = ''; keep(); } };
$('#cities').innerHTML = [...CITIES].sort((a, b) => b.pop - a.pop).slice(0, 500).map(c => `<option value="${esc(`${c.n}, ${c.c}`)}">`).join('');
$('#copy').onclick = async () => { const b = $('#copy'); try { await navigator.clipboard.writeText(link()); b.textContent = 'Copied'; } catch { b.textContent = 'Copy it from the address bar'; } setTimeout(() => { b.textContent = 'Copy link'; }, 1800); };

// ---------------------------------------------------------------- TV mode: no controls, full screen, the screen stays on
let awake = null;
async function tv(on) {
  app.classList.toggle('quiet', on);
  try { if (on) { await document.documentElement.requestFullscreen?.(); awake = await navigator.wakeLock?.request('screen'); } else { awake?.release(); awake = null; if (document.fullscreenElement) await document.exitFullscreen(); } } catch { /* not allowed here: the controls hide all the same */ }
}
$('#tv').onclick = e => { e.stopPropagation(); tv(true); };
$('#leave').onclick = () => tv(false);
let seen = 0;
for (const k of ['pointermove', 'pointerdown']) document.addEventListener(k, () => { if (!app.classList.contains('quiet')) return; app.classList.add('seen'); clearTimeout(seen); seen = setTimeout(() => app.classList.remove('seen'), 2500); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && app.classList.contains('quiet')) tv(false); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && app.classList.contains('quiet')) tv(false); });
document.addEventListener('visibilitychange', async () => { if (!document.hidden && app.classList.contains('quiet')) try { awake = await navigator.wakeLock?.request('screen'); } catch { /* fine without */ } });

// ---------------------------------------------------------------- every country and city of one midnight
const all = $('#all');
function drawAll() {
  if (!all.open || !last) return;
  const { n, on, over } = last, many = (k, one, more) => `${k} ${k === 1 ? one : more}`;
  put('#allwho', on || over ? `In ${Y} since ${hhmm(n.t)}` : `In ${Y} at ${hhmm(n.t)}`);
  put('#allsum', `${many(n.lands.length, 'country', 'countries')} and the ${many(n.cities.length, 'larger city', 'larger cities')} there · ${people(n.pop)} people`);
  put('#all ul', n.lands.map(l => `<li><b>${esc(l.n)}</b>${l.part ? ` <em>${l.part} of it</em>` : ''}<p>${l.cities.map(c => `<span class="at" data-i="${CITIES.indexOf(c)}">${esc(c.n)}</span>`).join(', ')}</p></li>`).join(''));
}
$('#text').onclick = e => { if (e.target.closest('.more') && !app.classList.contains('quiet')) { all.showModal(); drawAll(); all.scrollTop = 0; } };
$('#shut').onclick = () => all.close();
all.onclick = e => { if (e.target === all) { const r = all.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) all.close(); } };

// ---------------------------------------------------------------- the page, once a second and at every change
const COLOURS = ['#ffc24d', '#ff9e6b', '#f9a3b4', '#8fd9c8', '#f3e08f', '#a9c4ff'];
const put = (s, h) => { const e = $(s); if (e.__h !== h) { e.__h = h; e.innerHTML = h; } };
let last = null, second = 0;
const globe = Globe($('#globe'), calm, CITIES, hands);
function render() {
  if (!playing) setYear(target(now()));
  const t = now(), first = N[0], me = own(Y);
  let i = N.findIndex(n => t < n.t + party(n)); const over = i < 0; if (over) i = N.length - 1;
  const n = N[i], on = !over && t >= n.t, soon = tonight(), left = Math.ceil((n.t - t) / 1000);
  if (on && !(last?.n === n && last.on) && !playing && !bars.onpointermove) { fireworks(); greet(n); hands.midnight?.(n, me); }
  if (last?.on && !on) hush();
  last = { n, on, over };
  if (over) { put('#who', `All ${N.length} midnights are done`); setNumber(String(Y)); put('#places', `Everybody is in ${Y}`); put('#towns', ''); put('#mine', ''); }
  else if (!soon) {
    const d = Math.floor((first.t - t) / 864e5), s = Math.floor((first.t - t) / 1000) % 86400;
    put('#who', d ? `Days until the first midnight of ${Y}` : `The first midnight of ${Y} is in`); setNumber(d ? String(d) : `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`);
    put('#places', `${esc(first.lands[0].n)} is first`); put('#towns', esc(first.lands[0].cities.map(c => c.n).join(', '))); put('#mine', d ? `and <b>${Math.floor(s / 3600)} h ${two(Math.floor(s / 60) % 60)} min ${two(s % 60)} s</b>` : '');
  } else {
    put('#who', on ? (phone.matches && tongues ? `In ${tongues}` : 'Happy New Year' + (tongues && ` in ${tongues}`)) + (hands.who?.(n) ?? '') : `Next to enter ${Y}, in`); put('#places', some(n.lands.map(l => (l.part === 'part' ? '<small>part of</small> ' : '') + esc(l.n)), phone.matches ? 2 : 3)); put('#towns', some(n.cities.map(c => `<span class="at" data-i="${CITIES.indexOf(c)}">${esc(c.n)}</span>`), phone.matches ? 3 : 5, ' cities'));
    setNumber(on ? String(Y) : left <= 10 ? String(left) : left < 3600 ? `${two(Math.floor(left / 60))}:${two(left % 60)}` : `${Math.floor(left / 3600)}:${two(Math.floor(left / 60) % 60)}:${two(left % 60)}`);
    put('#mine', (on && n.t === me ? 'This midnight is yours' : t < me ? `Your midnight in <b>${span(me - t)}</b>` : `Your midnight was <b>${span(t - me)}</b> ago`) + (hands.mine?.(n, on) ?? ''));
  }
  const done = N.filter(x => x.t <= t), pop = done.reduce((a, x) => a + x.pop, 0);
  put('#stat', !soon ? `${N.length} midnights, from ${esc(first.names[0])} to ${esc(N.at(-1).names[0])}` : done.length ? `<b>${people(pop)} people</b> are in ${Y} · ${done.length} of ${N.length} midnights` : `Nobody is in ${Y} yet`);
  drawBars(soon ? t : T0 - 1); drawFriends(t); label();
  const bg = COLOURS[(soon ? i : 0) % COLOURS.length]; if (app.__bg !== bg) { app.__bg = bg; document.documentElement.style.setProperty('--bg', bg); $('meta[name=theme-color]').content = bg; }
  globe.show({ t: soon ? t : T0 - 1, at: zoneAt, n, on, over, friends, bg });
  drawAll(); hands.tick?.(t);
  document.title = !soon || over ? `New Year ${Y}` : on ? `Happy New Year, ${n.names[0]}` : `${lastNum} · ${n.names[0]}`;
}
function size() {
  const r = Math.min(2, devicePixelRatio || 1); W = stage.clientWidth; HH = app.clientHeight; if (!W) return;
  SH = Math.round(phone.matches ? Math.min(HH * (HH < 720 ? .165 : .19), W * .42) : Math.min(HH * .40, W * .36)); app.style.setProperty('--stage', SH + 'px');
  BW = bars.clientWidth; BH = bars.clientHeight; bars.width = BW * r; bars.height = BH * r; bx.setTransform(r, 0, 0, r, 0, 0);
  fx.width = app.clientWidth * r; fx.height = HH * r; fc.setTransform(r, 0, 0, r, 0, 0);
  globe.size(r); fitNumber(); if (hello.lang && app.classList.contains('greeting')) setHello(hello.lang); render();
}
setYear(target(now()));
new ResizeObserver(size).observe(app); size(); if (shift) app.classList.add('shifted');
document.fonts?.ready.then(size);
(function loop() { requestAnimationFrame(loop); const s = Math.floor(now() / 1000); if (s !== second) { second = s; render(); } })();
// A tab in the background gets no frames: its title still counts.
setInterval(() => { if (document.hidden) render(); }, 1000);

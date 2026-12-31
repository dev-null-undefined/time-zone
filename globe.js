'use strict';
/* global NY */
// The globe beside the number: solid where it is the New Year, white where it begins next. It turns to the next
// midnight by itself, and to wherever it is dragged. Drawn by hand, so the page needs no map library.
// eslint-disable-next-line no-unused-vars
// cities can be touched: on.hover(city, x, y) and on.pick(city) say which one, or null. on.loose(yes) says that it was turned away by hand, unless on.alone().
function Globe(box, calm, cities, on) {
  let R0 = 0;
  const page = box.closest('#app'), canvas = box.querySelector('canvas'), g = canvas.getContext('2d'), RAD = Math.PI / 180, INK = [28, 16, 48];
  const vec = (lon, lat) => { const c = Math.cos(lat * RAD); return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)]; };
  // A ring as points on the unit sphere: its steps added up, and long edges cut so that they follow the curve.
  function ring(r) {
    const pts = []; let x = 0, y = 0, out = [];
    for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; pts.push([x / 10, y / 10]); }
    pts.forEach(([a, b], i) => { const [c, d] = pts[(i + 1) % pts.length], k = Math.ceil(Math.max(Math.abs(c - a), Math.abs(d - b)) / 3) || 1; for (let j = 0; j < k; j++) out.push(...vec(a + (c - a) * j / k, b + (d - b) * j / k)); });
    return Float32Array.from(out);
  }
  const lands = [...NY.shapes, NY.empty].map(rs => rs.map(ring)), EMPTY = NY.shapes.length;
  // The same rings flat, in tenths of a degree, to tell on which clock a touched place is.
  const flat = NY.shapes.map(rs => rs.map(r => { let x = 0, y = 0; return r.map((v, i) => i % 2 ? (y += v) : (x += v)); }));
  const spots = cities.map(c => vec(c.lon, c.lat));
  const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`;
  let R = 0, D = 1, cam = null, aim = [15, 20], s = null, dirty = true, held = 0, from = null, before = 0, since = 0, fading = 0;
  let zoom = 1, spin = [0, 0], picked = null, hover = null, moved = 0, trail = [], pinch = 0, loose = false;
  const fingers = new Map();

  // Where the people of this midnight are, on average.
  function middle(n) {
    let v = [0, 0, 0];
    for (const c of n.cities) { const p = vec(c.lon, c.lat), w = Math.sqrt(c.pop + 1); v = v.map((x, i) => x + p[i] * w); }
    return [Math.atan2(v[1], v[0]) / RAD, Math.max(-28, Math.min(34, Math.atan2(v[2], Math.hypot(v[0], v[1])) / RAD))];
  }
  function draw(ms) {
    const [lon, lat] = cam, f = vec(lon, lat), e = [-Math.sin(lon * RAD), Math.cos(lon * RAD), 0], u = [-Math.sin(lat * RAD) * Math.cos(lon * RAD), -Math.sin(lat * RAD) * Math.sin(lon * RAD), Math.cos(lat * RAD)];
    const bg = getComputedStyle(page).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number), sea = mix(bg, INK, .13), M = R0 + 3;
    g.clearRect(0, 0, 2 * M, 2 * M); g.save(); g.translate(M, M);
    g.beginPath(); g.arc(0, 0, R0, 0, 7); g.fillStyle = sea; g.fill(); g.clip();
    g.lineWidth = .8; g.lineJoin = 'round'; g.strokeStyle = sea;
    lands.forEach((rs, z) => {
      const next = !s.over && s.at[z] === s.n.t; let any = false; g.beginPath();
      for (const r of rs) {
        let seen = false;
        for (let i = 0; i < r.length && !seen; i += 3) seen = r[i] * f[0] + r[i + 1] * f[1] + r[i + 2] * f[2] > 0;
        if (!seen) continue; any = true;
        for (let i = 0; i < r.length; i += 3) {
          let x = r[i] * e[0] + r[i + 1] * e[1], y = r[i] * u[0] + r[i + 1] * u[1] + r[i + 2] * u[2];
          // What lies behind is drawn along the edge, just outside of it.
          if (r[i] * f[0] + r[i + 1] * f[1] + r[i + 2] * f[2] < 0) { const k = 1.02 / (Math.hypot(x, y) || 1); x *= k; y *= k; }
          if (i) g.lineTo(x * R, -y * R); else g.moveTo(x * R, -y * R);
        }
        g.closePath();
      }
      if (!any) return;
      g.fillStyle = z === EMPTY ? mix(bg, INK, .24) : next ? '#fff' : s.t >= s.at[z] ? mix(bg, INK, 1) : mix(bg, INK, .4); g.fill('evenodd'); if (z !== EMPTY) g.stroke();
    });
    const dot = (c, r, ripple) => {
      const p = vec(c.lon, c.lat); if (p[0] * f[0] + p[1] * f[1] + p[2] * f[2] < .03) return;
      const x = (p[0] * e[0] + p[1] * e[1]) * R, y = -(p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) * R;
      if (ripple != null) { g.globalAlpha = 1 - ripple; g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, 3 + ripple * R * .2, 0, 7); g.stroke(); g.globalAlpha = 1; return; }
      const small = Math.max(.55, Math.min(1, R / 130));
      g.beginPath(); g.arc(x, y, r * small, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.2 * small; g.strokeStyle = mix(INK, INK, 0); g.stroke();
    };
    if (!s.over) {
      if (rippling()) s.n.cities.slice(0, 7).forEach((c, i) => { const k = ((ms - since) / 1900 + i * .23) % 1; dot(c, 0, k); });
      // Islands too small for a shape are seen by their dot alone.
      const lone = s.n.cities.length < 6 ? 2.6 : 0;
      for (const c of s.n.cities) dot(c, 1.3 + lone + Math.min(1.9, Math.sqrt(c.pop / 1e6) * .5));
    }
    for (const c of [hover, picked]) if (c) { dot(c, 6); dot(c, 0, .35); }
    for (const c of s.friends) { dot(c, 5); const p = vec(c.lon, c.lat); if (p[0] * f[0] + p[1] * f[1] + p[2] * f[2] > .03) { g.beginPath(); g.arc((p[0] * e[0] + p[1] * e[1]) * R, -(p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) * R, 2, 0, 7); g.fillStyle = mix(INK, INK, 0); g.fill(); } }
    g.restore();
    g.beginPath(); g.arc(M, M, R0, 0, 7); g.lineWidth = 2; g.strokeStyle = mix(INK, INK, 0); g.stroke();
  }
  const rippling = () => s.on && !calm.matches;
  function frame(ms) {
    requestAnimationFrame(frame);
    if (!s || !R) return;
    const dt = Math.min(.1, (ms - before) / 1000); before = ms;
    if (!from && (Math.abs(spin[0]) > 2 || Math.abs(spin[1]) > 2)) {
      cam = [cam[0] + spin[0] * dt, Math.max(-75, Math.min(75, cam[1] + spin[1] * dt))]; spin = spin.map(v => v * Math.exp(-dt * .55)); dirty = true; rest();
    } else if (!from && (picked || (!loose && ms > held))) {
      const to = picked ? [picked.lon, Math.max(-60, Math.min(66, picked.lat))] : aim;
      if (!picked && zoom > 1) { zoom = Math.max(1, zoom * Math.exp(-dt * 1.6) - .002); R = R0 * zoom; dirty = true; }
      const d = ((to[0] - cam[0]) % 360 + 540) % 360 - 180, h = to[1] - cam[1];
      if (Math.abs(d) + Math.abs(h) > .05) { const k = calm.matches ? 1 : 1 - Math.exp(-dt * 2.4); cam = [cam[0] + d * k, cam[1] + h * k]; dirty = true; }
    }
    // The page's colour fades into the next one, and the globe's with it.
    if (dirty || rippling() || ms < fading) { dirty = false; draw(ms); }
  }
  // ---- by hand: turn, flick, zoom, touch a place
  const rest = () => { held = performance.now() + 6000; };
  // Turned by hand it stays where it is left: until recenter(), or the next midnight. On a TV it goes back by itself.
  const free = v => { v = v && !on.alone(); if (v === loose) return; loose = v; on.loose(v); };
  function place(e) {
    const q = canvas.getBoundingClientRect(), x = (e.clientX - q.left - q.width / 2) / R, y = -(e.clientY - q.top - q.height / 2) / R, h = x * x + y * y;
    if (h > 1 || Math.hypot(x, y) * R > R0) return null;
    const [lon, lat] = cam, d = Math.sqrt(1 - h), f = vec(lon, lat), e1 = [-Math.sin(lon * RAD), Math.cos(lon * RAD), 0], u = [-Math.sin(lat * RAD) * Math.cos(lon * RAD), -Math.sin(lat * RAD) * Math.sin(lon * RAD), Math.cos(lat * RAD)];
    const p = f.map((v, i) => v * d + e1[i] * x + u[i] * y), a = Math.atan2(p[1], p[0]) / RAD * 10, b = Math.asin(p[2]) / RAD * 10;
    const z = flat.findIndex(rs => { let o = false; for (const r of rs) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > b !== r[j + 1] > b && a < (r[j] - r[i]) * (b - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) o = !o; return o; });
    // The nearest city on the touched land's own clock; at sea only one right under the finger.
    let best = null, near = z < 0 ? Math.cos(Math.min(.12, 26 / R)) : -1;
    spots.forEach((v, i) => { const k = v[0] * p[0] + v[1] * p[1] + v[2] * p[2]; if (k > near && (z < 0 || cities[i].z === z)) { near = k; best = cities[i]; } });
    return best;
  }
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const setZoom = z => { zoom = Math.max(1, Math.min(4, z)); R = R0 * zoom; dirty = true; rest(); };
  canvas.addEventListener('pointerdown', e => {
    if (!cam) return; canvas.setPointerCapture?.(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); spin = [0, 0]; trail = [];
    if (fingers.size === 2) { pinch = spread() / zoom; from = null; moved = 99; } else { from = [e.clientX, e.clientY, ...cam]; moved = 0; }
    if (hover) { hover = null; on.hover(null); }
  });
  canvas.addEventListener('pointermove', e => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2 && pinch) { setZoom(spread() / pinch); free(true); return; }
    if (from) {
      const k = 57 / R; moved = Math.max(moved, Math.hypot(e.clientX - from[0], e.clientY - from[1])); if (moved < 5) return; free(true);
      if (picked) { picked = null; on.pick(null); }
      cam = [from[2] - (e.clientX - from[0]) * k, Math.max(-75, Math.min(75, from[3] + (e.clientY - from[1]) * k))]; dirty = true; trail.push([performance.now(), ...cam]); if (trail.length > 6) trail.shift(); return;
    }
    if (e.pointerType === 'mouse' && cam) { const c = place(e); if (c !== hover) { hover = c; dirty = true; canvas.style.cursor = c ? 'pointer' : ''; } on.hover(c, e.clientX, e.clientY); }
  });
  canvas.addEventListener('pointerleave', () => { if (hover) { hover = null; dirty = true; on.hover(null); } });
  for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, e => {
    fingers.delete(e.pointerId); if (pinch && fingers.size < 2) pinch = 0; if (!from) { rest(); return; } from = null; rest();
    if (k === 'pointerup' && moved < 5) { const c = place(e); look(c); on.pick(c); return; }
    const a = trail[0], b = trail.at(-1), dt = b && (b[0] - a[0]) / 1000;
    if (!calm.matches && dt > .01 && performance.now() - b[0] < 60) spin = [Math.max(-1400, Math.min(1400, (b[1] - a[1]) / dt)), (b[2] - a[2]) / dt];
  });
  canvas.addEventListener('wheel', e => { if (!cam) return; e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * .0018)); free(true); }, { passive: false });
  // Turns to a city and stays there until told otherwise.
  function look(c) { picked = c; if (c) { held = 0; spin = [0, 0]; } dirty = true; }
  requestAnimationFrame(frame);
  // Whirls, and comes to rest on c.
  function roll(c, done) { picked = null; held = performance.now() + 9e3; if (calm.matches) { look(c); done(); return; } spin = [900, 0]; setTimeout(() => { look(c); setTimeout(done, 900); }, 1500); }
  // A knock from outside, in degrees a second.
  const push = v => { if (!cam || picked) return; spin = [Math.max(-900, Math.min(900, spin[0] + v)), spin[1]]; rest(); };
  function recenter() { free(false); picked = null; spin = [0, 0]; held = 0; dirty = true; }
  return {
    look, roll, push, recenter,
    show(now) { if (s?.n !== now.n) { aim = middle(now.n); if (s) free(false); } if (now.on && !s?.on) since = performance.now(); if (s?.bg !== now.bg) fading = performance.now() + 1400; s = now; cam ??= [...aim]; dirty = true; },
    size(ratio) {
      const d = Math.floor(Math.min(box.clientWidth, box.clientHeight)); D = ratio; R0 = d < 80 ? 0 : d / 2 - 3; R = R0 * zoom; canvas.hidden = !R0;
      canvas.width = canvas.height = d * D; canvas.style.cssText = `width:${d}px;height:${d}px;left:${(box.clientWidth - d) / 2}px;top:${(box.clientHeight - d) / 2}px`; g.setTransform(D, 0, 0, D, 0, 0); dirty = true;
    },
  };
}

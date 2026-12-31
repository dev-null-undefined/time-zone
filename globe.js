'use strict';
/* global NY */
// The globe beside the number: solid where it is the New Year, white where it begins next. It turns to the next
// midnight by itself, and to wherever it is dragged. Drawn by hand, so the page needs no map library.
// eslint-disable-next-line no-unused-vars
function Globe(box, calm) {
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
  const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`;
  let R = 0, D = 1, cam = null, aim = [15, 20], s = null, dirty = true, held = 0, from = null, before = 0, since = 0, fading = 0;

  // Where the people of this midnight are, on average.
  function middle(n) {
    let v = [0, 0, 0];
    for (const c of n.cities) { const p = vec(c.lon, c.lat), w = Math.sqrt(c.pop + 1); v = v.map((x, i) => x + p[i] * w); }
    return [Math.atan2(v[1], v[0]) / RAD, Math.max(-28, Math.min(34, Math.atan2(v[2], Math.hypot(v[0], v[1])) / RAD))];
  }
  function draw(ms) {
    const [lon, lat] = cam, f = vec(lon, lat), e = [-Math.sin(lon * RAD), Math.cos(lon * RAD), 0], u = [-Math.sin(lat * RAD) * Math.cos(lon * RAD), -Math.sin(lat * RAD) * Math.sin(lon * RAD), Math.cos(lat * RAD)];
    const bg = getComputedStyle(page).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number), sea = mix(bg, INK, .13), M = R + 3;
    g.clearRect(0, 0, 2 * M, 2 * M); g.save(); g.translate(M, M);
    g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = sea; g.fill(); g.clip();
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
    for (const c of s.friends) { dot(c, 5); const p = vec(c.lon, c.lat); if (p[0] * f[0] + p[1] * f[1] + p[2] * f[2] > .03) { g.beginPath(); g.arc((p[0] * e[0] + p[1] * e[1]) * R, -(p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) * R, 2, 0, 7); g.fillStyle = mix(INK, INK, 0); g.fill(); } }
    g.restore();
    g.beginPath(); g.arc(M, M, R, 0, 7); g.lineWidth = 2; g.strokeStyle = mix(INK, INK, 0); g.stroke();
  }
  const rippling = () => s.on && !calm.matches;
  function frame(ms) {
    requestAnimationFrame(frame);
    if (!s || !R) return;
    const dt = Math.min(.1, (ms - before) / 1000); before = ms;
    if (!from && ms > held) {
      const d = ((aim[0] - cam[0]) % 360 + 540) % 360 - 180, h = aim[1] - cam[1];
      if (Math.abs(d) + Math.abs(h) > .05) { const k = calm.matches ? 1 : 1 - Math.exp(-dt * 2.4); cam = [cam[0] + d * k, cam[1] + h * k]; dirty = true; }
    }
    // The page's colour fades into the next one, and the globe's with it.
    if (dirty || rippling() || ms < fading) { dirty = false; draw(ms); }
  }
  canvas.addEventListener('pointerdown', e => { if (!cam) return; canvas.setPointerCapture?.(e.pointerId); from = [e.clientX, e.clientY, ...cam]; });
  canvas.addEventListener('pointermove', e => { if (!from) return; const k = 57 / R; cam = [from[2] - (e.clientX - from[0]) * k, Math.max(-75, Math.min(75, from[3] + (e.clientY - from[1]) * k))]; dirty = true; });
  for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, () => { from = null; held = performance.now() + 6000; });
  requestAnimationFrame(frame);
  return {
    show(now) { if (s?.n !== now.n) aim = middle(now.n); if (now.on && !s?.on) since = performance.now(); if (s?.bg !== now.bg) fading = performance.now() + 1400; s = now; cam ??= [...aim]; dirty = true; },
    size(ratio) {
      const d = Math.floor(Math.min(box.clientWidth, box.clientHeight)); D = ratio; R = d < 80 ? 0 : d / 2 - 3; canvas.hidden = !R;
      canvas.width = canvas.height = d * D; canvas.style.cssText = `width:${d}px;height:${d}px;left:${(box.clientWidth - d) / 2}px;top:${(box.clientHeight - d) / 2}px`; g.setTransform(D, 0, 0, D, 0, 0); dirty = true;
    },
  };
}

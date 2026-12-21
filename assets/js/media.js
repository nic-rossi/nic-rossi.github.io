/* Everything that moves by itself: robot clips, the walking figure and the looping path.
   Things run only while they are on screen, and stay still for people who ask for less motion.
   Add data-on="hover" to run something only while its box is pointed at. */
const Motion = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, canHover = matchMedia('(hover: hover)').matches;
  let off = calm, within = null; const all = [];
  const sync = m => { const go = m.seen && m.want && (!off || m.force) && (!within || within.contains(m.el)); if (go !== m.on) { m.on = go; (go ? m.start : m.stop)(); } };
  const eye = new IntersectionObserver(list => list.forEach(e => { const m = e.target.mover; m.seen = e.isIntersecting; sync(m); }), { threshold: .2 });
  const add = (el, start, stop) => {
    const wait = el.dataset.on === 'hover' && canHover, m = el.mover = { el, start, stop, seen: false, on: false, want: !wait, force: false };
    if (wait) {
      const box = el.closest('a, button, summary, .box'), set = v => () => { m.want = v; sync(m); };
      box.addEventListener('pointerenter', set(true)); box.addEventListener('pointerleave', set(false));
      box.addEventListener('focusin', set(true)); box.addEventListener('focusout', set(false));
    }
    all.push(m); eye.observe(el); return m;
  };

  /* Clips. A clip with a button can be paused on its own. */
  document.querySelectorAll('.film').forEach(box => {
    const v = box.querySelector('video'), b = box.querySelector('button');
    const m = add(box, () => v.play().catch(() => {}), () => v.pause());
    if (!b) return;
    const say = () => { b.textContent = v.paused ? 'Play' : 'Pause'; }; b.hidden = false; say();
    v.addEventListener('play', say); v.addEventListener('pause', say);
    b.addEventListener('click', () => { m.want = m.force = v.paused; sync(m); });
  });

  /* Walking figure. The hip, knee and ankle angles are ten-person averages from gait-data.js; the arms and head are drawn. */
  if (window.GAIT) {
    const L = 100, FLOOR = 212, RAD = Math.PI / 180, STRIDE = 228.4, SECONDS = 1.9, walking = new Set();
    const at = (row, x) => { x = ((x % 100) + 100) % 100; const i = Math.floor(x), f = x - i; return row[i] * (1 - f) + row[i + 1] * f; };
    const p = (...q) => 'M' + q.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join('L');
    const leg = (side, x) => {
      const d = GAIT[side].none, h = at(d.hip, x), k = at(d.knee, x), a = at(d.ankle, x), th = h * RAD, sh = (h - k) * RAD, ft = (h - k + a) * RAD;
      const knee = [L * Math.sin(th), L * Math.cos(th)], ank = [knee[0] + L * Math.sin(sh), knee[1] + L * Math.cos(sh)];
      const on = (u, v) => [ank[0] + u * Math.cos(ft) + v * Math.sin(ft), ank[1] - u * Math.sin(ft) + v * Math.cos(ft)], heel = on(-7, 5), toe = on(35, 6);
      return { h, th: p([0, 0], knee), sh: p(knee, ank), ft: p(heel, toe), low: Math.max(heel[1], toe[1]) + 11 };
    };
    const arm = s => { const u = (-.85 * s + 4) * RAD, e = (24 + Math.max(0, -.55 * s)) * RAD, a = [8 + 64 * Math.sin(u), -106 + 64 * Math.cos(u)]; return p([8, -106], a, [a[0] + 60 * Math.sin(u + e), a[1] + 60 * Math.cos(u + e)]); };
    let last = 0, looping = false;
    const frame = now => {
      const dt = Math.min(50, now - last) / 1000; last = now;
      walking.forEach(w => { w.t = (w.t + dt / SECONDS * 100) % 100; w.gone = (w.gone + dt / SECONDS * STRIDE) % (38.07 * 60); w.draw(); });
      if (walking.size) requestAnimationFrame(frame); else looping = false;
    };
    document.querySelectorAll('svg.walker').forEach(svg => {
      const $ = s => svg.querySelector(s), body = $('.body'), nl = $('.nl'), fl = $('.fl'), floor = $('.floor'), na = svg.querySelectorAll('.na .ar'), fa = $('.fa .ar');
      const put = (g, l) => { g.querySelector('.th').setAttribute('d', l.th); g.querySelector('.sh').setAttribute('d', l.sh); g.querySelector('.ft').setAttribute('d', l.ft); };
      const w = { t: 8, gone: 0, draw() {
        const n = leg('right', w.t), f = leg('left', w.t + 50);
        body.setAttribute('transform', `translate(0 ${(FLOOR - Math.max(n.low, f.low)).toFixed(1)})`); put(nl, n); put(fl, f);
        const near = arm(f.h); na.forEach(a => a.setAttribute('d', near)); fa.setAttribute('d', arm(n.h));
        floor.setAttribute('stroke-dashoffset', w.gone.toFixed(1)); svg.closest('[data-floor]')?.style.setProperty('--gone', -w.gone * svg.clientHeight / 416 + 'px');
      } };
      add(svg, () => { walking.add(w); if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(frame); } }, () => walking.delete(w));
    });
  }

  /* The Rössler system, solved in the page: a dot runs along a path that never repeats. */
  document.querySelectorAll('.orbit[data-live]').forEach(el => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), P = []; let x = 1, y = 1, z = 0; const h = .02;
    const f = (x, y, z) => [-y - z, x + .2 * y, .2 + z * (x - 5.7)];
    for (let i = 0; i < 15000; i++) {
      const a = f(x, y, z), b = f(x + h / 2 * a[0], y + h / 2 * a[1], z + h / 2 * a[2]), d = f(x + h / 2 * b[0], y + h / 2 * b[1], z + h / 2 * b[2]), e = f(x + h * d[0], y + h * d[1], z + h * d[2]);
      x += h / 6 * (a[0] + 2 * b[0] + 2 * d[0] + e[0]); y += h / 6 * (a[1] + 2 * b[1] + 2 * d[1] + e[1]); z += h / 6 * (a[2] + 2 * b[2] + 2 * d[2] + e[2]);
      if (i > 3000 && i % 3 === 0) P.push([x, -y - .38 * z]);
    }
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, H = Math.max(...ys) - y0;
    let back, s = 1, ox = 0, oy = 0, i = 400, run = false, w = 0;
    const X = p => ox + (p[0] - x0) * s, Y = p => oy + (p[1] - y0) * s;
    const line = (ctx, a, b) => { ctx.beginPath(); for (let k = a; k <= b; k++) ctx.lineTo(X(P[k]), Y(P[k])); ctx.stroke(); };
    const draw = () => {
      const css = getComputedStyle(el), r = Math.max(4, c.width / 70);
      g.clearRect(0, 0, c.width, c.height); g.drawImage(back, 0, 0); g.strokeStyle = g.fillStyle = css.getPropertyValue('--p-mark') || css.color; g.lineWidth = r * .9; g.lineCap = g.lineJoin = 'round';
      line(g, Math.max(0, i - 90), i); g.beginPath(); g.arc(X(P[i]), Y(P[i]), r * 1.5, 0, 7); g.fill();
    };
    const size = () => {
      const k = Math.min(2, devicePixelRatio || 1); if (!el.clientWidth || el.clientWidth === w) return; w = el.clientWidth;
      c.width = el.clientWidth * k; c.height = el.clientHeight * k; s = Math.min(c.width / W, c.height / H) * .92; ox = (c.width - W * s) / 2; oy = (c.height - H * s) / 2;
      back = document.createElement('canvas'); back.width = c.width; back.height = c.height; const b = back.getContext('2d'); b.strokeStyle = getComputedStyle(el).getPropertyValue('--p-ink') || '#000'; b.globalAlpha = .5; b.lineWidth = Math.max(1, k * .8); line(b, 0, P.length - 1); draw();
    };
    el.append(c); el.classList.add('live'); new ResizeObserver(size).observe(el); size();
    const step = () => { if (!run) return; i = i + 2 < P.length ? i + 2 : 100; draw(); requestAnimationFrame(step); };
    add(el, () => { run = true; requestAnimationFrame(step); }, () => { run = false; });
  });

  /* One button that stops everything */
  const stop = document.querySelector('#motion');
  if (stop) { const say = () => { const t = off ? 'Play motion' : 'Pause motion'; if (stop.firstElementChild) { stop.ariaLabel = stop.title = t; stop.classList.toggle('off', off); } else stop.textContent = t; }; say(); stop.hidden = false; stop.addEventListener('click', () => { off = !off; all.forEach(m => { m.force = false; sync(m); }); say(); }); }
  return { calm, only(el) { within = el || null; all.forEach(sync); } };
})();

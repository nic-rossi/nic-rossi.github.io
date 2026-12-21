/* Charts for the project pages. Each one fills an element with data-plot="name" and redraws when its width changes. */
{
  const plot = (name, draw) => document.querySelectorAll(`[data-plot="${name}"]`).forEach(el => {
    let width = 0;
    const go = force => { const w = Math.round(el.clientWidth); if (w && (force === true || w !== width)) { width = w; el.innerHTML = draw(w, el); } };
    const size = new ResizeObserver(() => go()); size.observe(el); go(); el.redraw = () => go(true);
  });
  const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${body}</svg>`;
  const path = (pts, attrs) => `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('')}" fill="none" stroke-linejoin="round" ${attrs}/>`;
  const text = (x, y, s, attrs = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" ${attrs}>${s}</text>`;
  const rule = (x1, y1, x2, y2, attrs = 'stroke="var(--rule)"') => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" ${attrs}/>`;

  /* ---- gait ---- */
  if (window.GAIT) {
    const names = { none: 'no brace', knee: 'knee brace', ankle: 'ankle brace' };
    const ends = (x0, w, h) => w - x0 < 170 ? text((x0 + w) / 2, h - 4, 'one stride', 'text-anchor="middle"') : text(x0, h - 4, 'foot lands') + text(w, h - 4, 'lands again', 'text-anchor="end"');
    // Ten ankle curves per condition
    plot('ankles', (w, el) => {
      const c = el.dataset.c, h = el.dataset.tall ? Math.max(180, Math.min(280, w * 1.4)) : Math.max(180, Math.min(260, w * .8)), y = v => h - 28 - (v + 18) / 42 * (h - 36), x = i => i / 50 * w;
      return svg(w, h, rule(0, y(0), w, y(0)) +
        GAIT_ANKLE[c].map(r => path(r.map((v, i) => [x(i), y(v)]), `stroke="var(${c === 'none' ? '--ink' : '--mark'})" stroke-width="1.8" opacity=".62"`)).join('') + ends(0, w, h),
        `Ankle angle over one stride for ten people, ${names[c]}`);
    });
    // One joint, unbraced against braced
    plot('compare', (w, el) => {
      const j = el.dataset.joint, c = document.querySelector('[data-compare] [aria-pressed=true]')?.dataset.c || 'knee';
      const a = GAIT.right.none[j], b = GAIT.right[c][j], [lo, hi] = { hip: [-16, 38], knee: [-4, 76], ankle: [-14, 20] }[j];
      const x0 = 24, h = Math.max(200, Math.min(270, w * .8)), y = v => h - 28 - (v - lo) / (hi - lo) * (h - 58), x = i => x0 + i / 100 * (w - x0);
      const gap = a.map((v, i) => Math.abs(v - b[i])), k = gap.indexOf(Math.max(...gap)), low = Math.max(y(a[k]), y(b[k]));
      const area = a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('') + b.map((v, i) => [x(i), y(v)]).reverse().map(p => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('') + 'Z';
      return svg(w, h, `<path d="${area}" fill="var(--mark)" opacity=".16"/>` + rule(x0, y(0), w, y(0)) + text(x0 - 6, y(0) + 5, '0°', 'text-anchor="end"') +
        path(a.map((v, i) => [x(i), y(v)]), 'stroke="var(--ink)" stroke-width="2"') + path(b.map((v, i) => [x(i), y(v)]), 'stroke="var(--mark)" stroke-width="3.5"') +
        rule(x(k), 20, x(k), low, 'stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 3"') +
        text(Math.max(x0 + 34, Math.min(w - 34, x(k))), 14, `${Math.round(gap[k])}° apart`, 'class="k" text-anchor="middle"') + ends(x0, w, h),
        `${j} angle over one stride: no brace against ${names[c]}, up to ${Math.round(gap[k])} degrees apart`);
    });
    document.querySelectorAll('[data-compare] button').forEach(b => b.addEventListener('click', () => {
      b.parentElement.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b));
      document.querySelectorAll('[data-plot=compare]').forEach(e => e.redraw());
    }));
  }

  /* ---- robot: scan deskewing (simulated) ---- */
  {
    // Walls and two boxes in meters; the robot turns in place while the beam sweeps once in SWEEP seconds.
    const SWEEP = .1, BEAMS = 220, ME = [1.55, 1.35], EDGE = .34;
    const wall = [[0, 0], [4.2, 0], [4.2, 2.7], [0, 2.7]], boxes = [[[2.75, 1.65], [3.35, 1.65], [3.35, 2.2], [2.75, 2.2]], [[.5, .35], [.95, .35], [.95, .8], [.5, .8]]];
    const edges = [wall, ...boxes].flatMap(p => p.map((a, i) => [a, p[(i + 1) % p.length]]));
    const cast = (o, th) => {
      const dx = Math.cos(th), dy = Math.sin(th); let best = 9;
      for (const [a, b] of edges) {
        const ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
        const s = ((a[0] - o[0]) * ey - (a[1] - o[1]) * ex) / den, u = ((a[0] - o[0]) * dy - (a[1] - o[1]) * dx) / den;
        if (s > 0 && u >= 0 && u <= 1 && s < best) best = s;
      }
      return best;
    };
    const scan = (rate, fixed) => Array.from({ length: BEAMS }, (_, i) => {
      const beam = i / BEAMS * 2 * Math.PI, turned = -rate * SWEEP * i / BEAMS;     // how far the robot has turned (clockwise) when this beam fires
      const r = cast(ME, beam + turned), th = beam + (fixed ? turned : 0);
      return [ME[0] + r * Math.cos(th), ME[1] + r * Math.sin(th)];
    });
    plot('scan', (w, el) => {
      const s = w / (4.2 + 2 * EDGE), h = (2.7 + 2 * EDGE) * s, X = v => (v + EDGE) * s, Y = v => h - (v + EDGE) * s;
      const rate = (+(document.querySelector('#rate')?.value ?? 140)) * Math.PI / 180;
      const fixed = el.dataset.fixed ? el.dataset.fixed === 'yes' : document.querySelector('[data-scan] [aria-pressed=true]')?.dataset.f === 'yes';
      const poly = p => `<path d="${p.map((q, i) => (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('')}Z" fill="none" stroke="var(--wall)" stroke-width="${w > 420 ? 6 : 4}"/>`;
      const r = Math.max(1.9, w / 230), R = Math.max(9, w / 46);
      return svg(w, h, [wall, ...boxes].map(poly).join('') +
        scan(rate, fixed).map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="${r.toFixed(1)}" fill="var(${fixed ? '--mark' : '--ink'})"/>`).join('') +
        `<circle cx="${X(ME[0]).toFixed(1)}" cy="${Y(ME[1]).toFixed(1)}" r="${R.toFixed(1)}" fill="var(--ink)"/>` + rule(X(ME[0]), Y(ME[1]), X(ME[0]) + R, Y(ME[1]), `stroke="var(--paper)" stroke-width="${(R / 4).toFixed(1)}"`),
        fixed ? 'Simulated scan after correction: the points sit on the walls' : 'Simulated scan before correction: the points drift off the walls');
    });
    const redraw = () => document.querySelectorAll('[data-plot=scan]').forEach(e => e.redraw());
    const rate = document.querySelector('#rate'), out = document.querySelector('#rate-out');
    rate?.addEventListener('input', () => { out.textContent = `${rate.value}° per second`; redraw(); });
    document.querySelectorAll('[data-scan] button').forEach(b => b.addEventListener('click', () => {
      b.parentElement.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b)); redraw();
    }));
  }

  /* ---- robot: measured speed after a 0.5 m/s command ---- */
  if (window.STEP) plot('step', w => {
    const h = Math.max(240, Math.min(340, w * .56)), x = t => 34 + (t + .2) / 4.2 * (w - 36), y = v => h - 34 - v / .6 * (h - 48);
    const line = (k, attrs) => path(STEP[k].map((v, i) => [x(-.2 + i * .05), y(v)]), attrs);
    return svg(w, h, [0, .1, .2, .3, .4, .5].map(v => rule(34, y(v), w, y(v)) + text(28, y(v) + 5, v.toFixed(1), 'text-anchor="end"')).join('') + [0, 1, 2, 3, 4].map(t => text(x(t), h - 12, t + ' s', `text-anchor="${t === 4 ? 'end' : 'middle'}"`)).join('') +
      line('ff', 'stroke="var(--ghost)" stroke-width="3"') + line('pid', 'stroke="var(--ink)" stroke-width="2"') + line('both', 'stroke="var(--mark)" stroke-width="4"') +
      rule(x(0), y(.5), x(4), y(.5), 'stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 4"') +
      text(x(1.2), y(.5) - 10, 'both together', 'class="k"') + text(x(4), y(.355), 'feedforward only', 'text-anchor="end"') + text(x(.62), y(.3), 'PID only', 'class="k"') + text(34, 12, 'm/s'),
      'Speed after a half meter per second command. Feedforward alone settles near 0.42, PID alone is still climbing at 0.46 after four seconds, and both together hold 0.5');
  });

  /* ---- arm: hand-measured camera position, predicted against measured pixels ---- */
  plot('reproject', w => {
    const pts = [[457, 528, 480, 546], [815, 528, 841, 542], [447, 355, 470, 374], [825, 355, 845, 366]];
    const x0 = 400, x1 = 900, y0 = 300, y1 = 585, s = w / (x1 - x0), h = (y1 - y0) * s, X = v => (v - x0) * s, Y = v => (v - y0) * s;
    return svg(w, h, `<rect width="${w}" height="${h.toFixed(1)}" fill="var(--wash)"/>` + pts.map(([a, b, c, d]) => {
      const th = Math.atan2(d - b, c - a), hx = X(c), hy = Y(d), q = 9;
      return `<circle cx="${X(a).toFixed(1)}" cy="${Y(b).toFixed(1)}" r="6" fill="none" stroke="var(--ink)" stroke-width="2"/>` + rule(X(a), Y(b), hx, hy, 'stroke="var(--mark)" stroke-width="3"') +
        `<path d="M${hx.toFixed(1)} ${hy.toFixed(1)}l${(-q * Math.cos(th - .5)).toFixed(1)} ${(-q * Math.sin(th - .5)).toFixed(1)}M${hx.toFixed(1)} ${hy.toFixed(1)}l${(-q * Math.cos(th + .5)).toFixed(1)} ${(-q * Math.sin(th + .5)).toFixed(1)}" stroke="var(--mark)" stroke-width="3" fill="none" stroke-linecap="round"/>` +
        text(X(a), Y(b) - 14, `${Math.round(Math.hypot(c - a, d - b))} px`, 'class="k" text-anchor="middle"');
    }).join(''), 'Four board points: each measured position is about 28 pixels down and to the right of the predicted one');
  });

  /* ---- fairvue: match score curve ---- */
  plot('score', w => {
    const T = .3, R = 1.1, f = g => g < -2 ? Math.max(40, 100 + 15 * (g + 2)) : g <= 0 ? 100 : g <= T ? 100 - 40 * g / T : g <= R ? 55 - 15 * (g - T) / (R - T) : 39 * Math.exp(-(g - R) / (.8 * (R - T)));
    const h = Math.max(220, Math.min(330, w * .52)), lo = -4.4, hi = 3, x = g => 34 + (g - lo) / (hi - lo) * (w - 34), y = v => h - 34 - v / 100 * (h - 74);
    const seg = (a, b) => { const p = []; for (let g = a; g <= b + 1e-9; g += .02) p.push([x(g), y(f(Math.min(g, b)))]); return p; };
    const band = (a, b, s, on) => `<rect x="${x(a).toFixed(1)}" y="22" width="${(x(b) - x(a) - 2).toFixed(1)}" height="${(h - 56).toFixed(1)}" fill="var(${on ? '--mark' : '--wash'})" ${on ? 'opacity=".14"' : ''}/>` + text((x(a) + x(b)) / 2, 14, s, 'class="k" text-anchor="middle"');
    const small = w < 520;
    return svg(w, h, band(lo, -2, small ? 'Too strong' : 'Overqualified') + band(-2, T, 'Target', 1) + band(T, R, small ? 'W-O' : 'Walk-on') + band(R, hi, 'Reach') +
      [0, 50, 100].map(v => rule(34, y(v), w, y(v)) + text(28, y(v) + 5, v, 'text-anchor="end"')).join('') +
      path(seg(lo, T), 'stroke="var(--mark)" stroke-width="4"') + path(seg(T + .001, hi), 'stroke="var(--mark)" stroke-width="4"') +
      rule(x(0), y(100), x(0), h - 30, 'stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 4"') +
      text(x(0), h - 10, 'typical recruit', 'class="k" text-anchor="middle"') + text(34, h - 10, small ? 'better' : 'golfer is better') + text(w, h - 10, small ? 'worse' : 'golfer is worse', 'text-anchor="end"'),
      'Match score by how far a golfer is from the typical recruit: 100 at or just above, falling to 60 at the edge of target, then walk-on and reach');
  });

  /* ---- high jump: pick a training number ---- */
  if (window.JUMP) {
    const pick = document.querySelector('#metric');
    plot('jump', w => {
      const fit = JUMP.fits.find(f => f.k === (pick?.value || 'tj')), P = JUMP.points[fit.k];
      const xs = P.map(p => p[0]), lo = Math.min(...xs), hi = Math.max(...xs), pad = (hi - lo) * .04, h = Math.max(270, Math.min(400, w * .68));
      const x = v => 44 + (v - lo + pad) / (hi - lo + 2 * pad) * (w - 52), y = v => h - 44 - (v - 1.68) / (2.3 - 1.68) * (h - 60);
      const step = [.05, .1, .5, 1, 2, 5, 10, 20, 25, 50].find(s => (hi - lo) / s <= (w < 480 ? 5 : 8)), ticks = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) ticks.push(+v.toFixed(2));
      return svg(w, h, [1.7, 1.8, 1.9, 2, 2.1, 2.2].map(v => rule(44, y(v), w, y(v)) + text(38, y(v) + 5, v.toFixed(1), 'text-anchor="end"')).join('') +
        ticks.map(v => text(x(v), h - 22, v, 'text-anchor="middle"')).join('') +
        P.map(p => `<circle cx="${x(p[0]).toFixed(1)}" cy="${y(p[1]).toFixed(1)}" r="4.5" fill="var(--ink)" opacity=".42"/>`).join('') +
        path([[x(lo), y(fit.b0 + fit.b1 * lo)], [x(hi), y(fit.b0 + fit.b1 * hi)]], 'stroke="var(--mark)" stroke-width="4"') +
        text(w, h - 2, `${fit.name} (${fit.unit})`, 'class="k" text-anchor="end"') + text(0, 10, 'High jump best (m)', 'class="k"'),
        `High jump best against ${fit.name.toLowerCase()} for ${fit.n} men`);
    });
    const say = () => { const f = JUMP.fits.find(f => f.k === pick.value); document.querySelector('#metric-out').textContent = `Explains ${Math.round(f.r2 * 100)}% of the variation, ${f.n} men`; };
    if (pick) { pick.innerHTML = JUMP.fits.filter(f => f.k !== 'dead').map(f => `<option value="${f.k}">${f.name}</option>`).join(''); say(); pick.addEventListener('change', () => { say(); document.querySelectorAll('[data-plot=jump]').forEach(e => e.redraw()); }); document.querySelectorAll('[data-plot=jump]').forEach(e => e.redraw()); }
  }

  /* ---- march madness: efficiency margin by finish ---- */
  if (window.BRACKET) plot('bracket', (w, el) => {
    const names = { R68: 'First Four', R64: 'First round', R32: 'Second round', S16: 'Sweet 16', E8: 'Elite 8', F4: 'Final Four', '2ND': 'Runner-up', Champions: 'Champion' };
    const small = el.dataset.small, row = small ? 25 : 40, left = 104, h = BRACKET.length * row + (small ? 4 : 30), x = v => left + (v + 16) / 56 * (w - left - 6);
    return svg(w, h, (small ? '' : [-10, 0, 10, 20, 30].map(v => rule(x(v), 0, x(v), h - 26) + text(x(v), h - 6, (v > 0 ? '+' : '') + v, 'text-anchor="middle"')).join('')) +
      BRACKET.map((r, i) => { const y = i * row + row / 2; return text(left - 12, y + 5, names[r.k], 'class="k" text-anchor="end"') +
        r.v.map(v => `<line x1="${x(v).toFixed(1)}" x2="${x(v).toFixed(1)}" y1="${y - row * .26}" y2="${y + row * .26}" stroke="var(--ink)" stroke-width="1.5" opacity=".28"/>`).join('') +
        `<circle cx="${x(r.mean).toFixed(1)}" cy="${y}" r="${small ? 6 : 8}" fill="var(--mark)"/>` + (small ? '' : text(x(r.mean) + 14, y + 5, '+' + r.mean.toFixed(0), 'class="k" paint-order="stroke" stroke="var(--paper)" stroke-width="5"')); }).join(''),
      'Efficiency margin of tournament teams by how far they went; the average rises from 4 for First Four teams to 31 for champions');
  });

  /* ---- modeling: S&P 500 spread ---- */
  if (window.SPREAD) plot('spread', w => {
    const h = Math.max(240, Math.min(340, w * .5)), x = k => 40 + k / 100 * (w - 48), y = v => h - 34 - v / 10.5 * (h - 50), c = SPREAD[0];
    return svg(w, h, [0, 2.5, 5, 7.5, 10].map(v => rule(40, y(v), w, y(v)) + text(34, y(v) + 5, v + '%', 'text-anchor="end"')).join('') + [1, 25, 50, 75, 100].map(k => text(x(k), h - 12, k, `text-anchor="${k === 100 ? 'end' : 'middle'}"`)).join('') +
      path(Array.from({ length: 100 }, (_, i) => [x(i + 1), y(c * Math.sqrt(i + 1))]), 'stroke="var(--mark)" stroke-width="4"') +
      SPREAD.map((v, i) => i % 4 === 0 || i === 99 ? `<circle cx="${x(i + 1).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4" fill="var(--ink)"/>` : '').join('') +
      [['line: one-day spread × √days', 'class="k"'], ['dots: S&amp;P 500, 1950 to 2015', '']].map(([t, k], i) => w < 440 ? text(w, y(1.9 - i * 1.15), t, k + ' text-anchor="end"') : text(x(56), y(c * Math.sqrt(56)) + 30 + i * 20, t, k)).join(''),
      'Spread of S&P 500 returns grows with the square root of the number of days');
  });
}

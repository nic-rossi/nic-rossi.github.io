/* The walking figure on the home page.
   Joint angles are the ten-person averages in gait-data.js. Segment lengths use standard body proportions,
   and the hips sit at whatever height puts the lowest foot on the belt. */
{
  const box = document.querySelector('.walk');
  if (box && window.GAIT) {
    const $ = s => box.querySelector(s);
    const L = 190, HIP_X = 316, FLOOR = 548, RAD = Math.PI / 180;
    const BELT = 434;          // belt travel per stride, so the planted foot doesn't slide
    const SECONDS = 2.3;       // one stride on screen (slowed down)
    const LOOK = {
      none:  { joint: 'knee',  title: 'Knee bend through one stride',  read: '68° at its peak' },
      knee:  { joint: 'knee',  title: 'Knee bend through one stride',  read: '26° at its peak, down from 68°' },
      ankle: { joint: 'ankle', title: 'Ankle angle through one stride', read: '5° of travel, down from 25°' }
    };
    let cond = 'none', from = 'none', mix = 1, t = 4, visible = true, last = 0;
    let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;

    const value = (row, x) => { x = ((x % 100) + 100) % 100; const i = Math.floor(x), f = x - i; return row[i] * (1 - f) + row[i + 1] * f; };
    const angles = (leg, c, x) => { const d = GAIT[leg][c]; return [value(d.hip, x), value(d.knee, x), value(d.ankle, x)]; };
    const blend = (leg, x) => { const a = angles(leg, cond, x); if (mix >= 1) return a; const b = angles(leg, from, x); return a.map((v, i) => b[i] + (v - b[i]) * mix); };

    // Forward kinematics: hip, knee and ankle angles to ankle position and the lowest point of the shoe.
    function foot([h, k, a]) {
      const th = h * RAD, sh = (h - k) * RAD, ft = (h - k + a) * RAD;
      const x = L * Math.sin(th) + L * Math.sin(sh), y = L * Math.cos(th) + L * Math.cos(sh);
      const low = Math.max(...[[-34, 30], [62, 30], [92, 27]].map(([u, v]) => y - u * Math.sin(ft) + v * Math.cos(ft)));
      return { x, y, low };
    }
    const place = (id, [h, k, a]) => {
      $(`#${id}-thigh`).setAttribute('transform', `rotate(${-h})`);
      $(`#${id}-shank`).setAttribute('transform', `translate(0 ${L}) rotate(${k})`);
      $(`#${id}-foot`).setAttribute('transform', `translate(0 ${L}) rotate(${-a})`);
    };
    const hipY = (near, far) => FLOOR - Math.max(foot(near).low, foot(far).low);

    function trace(c) {
      let d = '';
      for (let x = 0; x <= 100; x += 2) {
        const n = angles('right', c, x), f = foot(n), y = hipY(n, angles('left', c, x + 50));
        d += `${x ? 'L' : 'M'}${(HIP_X + f.x).toFixed(1)} ${(y + f.y).toFixed(1)}`;
      }
      return d + 'Z';
    }
    const scale = { knee: [-8, 74], ankle: [-14, 20] };
    const line = (row, j) => row.map((v, i) => `${i ? 'L' : 'M'}${i} ${(100 - (v - scale[j][0]) / (scale[j][1] - scale[j][0]) * 100).toFixed(1)}`).join('');

    function draw() {
      const near = blend('right', t), far = blend('left', t + 50), y = hipY(near, far);
      $('#body').setAttribute('transform', `translate(${HIP_X} ${y.toFixed(1)})`);
      place('near', near); place('far', far);
      $('#belt').setAttribute('stroke-dashoffset', (t / 100 * BELT).toFixed(1));
      const j = LOOK[cond].joint, v = value(GAIT.right[cond][j], t), dot = $('.curve i');
      dot.style.left = t + '%';
      dot.style.top = 100 - (v - scale[j][0]) / (scale[j][1] - scale[j][0]) * 100 + '%';
    }
    function choose(c) {
      from = cond; cond = c; mix = playing ? 0 : 1;
      box.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c));
      $('#knee-brace-t').style.display = $('#knee-brace-s').style.display = c === 'knee' ? '' : 'none';
      $('#ankle-brace-s').style.display = $('#ankle-brace-f').style.display = c === 'ankle' ? '' : 'none';
      const k = LOOK[c];
      $('#strip-title').textContent = k.title; $('#strip-read').textContent = k.read;
      $('#line-now').setAttribute('d', line(GAIT.right[c][k.joint], k.joint));
      $('#line-was').setAttribute('d', c === 'none' ? '' : line(GAIT.right.none[k.joint], k.joint));
      $('#path-now').setAttribute('d', trace(c)); $('#path-was').setAttribute('d', c === 'none' ? '' : trace('none'));
      draw();
    }
    const scrub = $('#stride'), play = $('#play');
    const label = () => { play.textContent = playing ? 'Pause' : 'Play'; };
    function frame(now) {
      const dt = Math.min(50, now - last) / 1000; last = now;
      if (playing && visible) {
        t = (t + dt / SECONDS * 100) % 100; if (mix < 1) mix = Math.min(1, mix + dt * 2);
        scrub.value = t; draw();
      }
      requestAnimationFrame(frame);
    }
    box.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => choose(b.dataset.c)));
    play.addEventListener('click', () => { playing = !playing; mix = 1; label(); });
    scrub.addEventListener('input', () => { playing = false; mix = 1; t = Math.min(99.9, +scrub.value); label(); draw(); });
    const watch = new IntersectionObserver(e => { visible = e[0].isIntersecting; });
    watch.observe(box);
    choose('none'); label(); requestAnimationFrame(frame);
  }
}

/* Opens and closes a project and keeps the address in step, so nic-rossi.github.io/#robot links straight to one.
   show(id, was) changes the page. from(id) is the small box and to(id) the opened one; the browser animates between them. */
const Open = ({ ids, show, from, to }) => {
  let now = null, pushed = 0;
  const run = (id, move = true) => {
    if (id === now) return;
    const was = now, a = was ? to(was) : from(id), b = id ? to(id) : from(was); now = id;
    if (!move || Motion.calm || !document.startViewTransition || document.hidden) { show(id, was); return; }
    if (a) a.style.viewTransitionName = 'open';
    const t = document.startViewTransition(() => { if (a) a.style.viewTransitionName = ''; show(id, was); if (b) b.style.viewTransitionName = 'open'; });
    const done = () => { if (b) b.style.viewTransitionName = ''; }; t.finished.then(done, done);
  };
  const read = () => { const h = location.hash.slice(1); return ids.includes(h) ? h : null; };
  const go = id => {
    if (id === now) return;
    try {
      if (id) { history[now ? 'replaceState' : 'pushState'](null, '', '#' + id); if (!now) pushed++; }
      else if (pushed) { pushed--; history.back(); }
      else history.replaceState(null, '', location.pathname + location.search);
    } catch { /* the address can't change here; the page still can */ }
    run(id);
  };
  addEventListener('popstate', () => { const id = read(); if (!id) pushed = 0; run(id); });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = a.getAttribute('href').slice(1); if (ids.includes(id)) { e.preventDefault(); go(id); }
  });
  run(read(), false);
  return { go, get now() { return now; } };
};

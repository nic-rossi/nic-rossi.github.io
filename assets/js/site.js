{
  const ids = [...document.querySelectorAll('.pop')].map(d => d.id), $ = id => document.getElementById(id);
  const o = Open({
    ids, from: id => document.querySelector(`a[href="#${id}"]`), to: $,
    show(id, was) {
      const page = document.documentElement;
      if (was) $(was).close(); else { page.style.paddingRight = innerWidth - page.clientWidth + 'px'; page.style.overflow = 'hidden'; }    // hold the page still behind the pop-up
      if (id) { $(id).showModal(); $(id).scrollTop = 0; } else page.style.paddingRight = page.style.overflow = '';
      Motion.only(id && $(id));                                                            // nothing plays behind an open pop-up
    }
  });
  document.querySelectorAll('.pop').forEach(d => {
    d.addEventListener('cancel', e => { e.preventDefault(); o.go(null); });              // Esc
    d.addEventListener('click', e => { if (e.target === d) o.go(null); });               // a click outside
    d.addEventListener('keydown', e => {
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      const i = ids.indexOf(d.id); if (e.key === 'ArrowRight') o.go(ids[(i + 1) % ids.length]); if (e.key === 'ArrowLeft') o.go(ids.at(i - 1));
    });
    d.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => o.go(b.dataset.go || null)));
  });
  document.querySelectorAll('[data-copy]').forEach(b => {                                 // copies the email address
    b.hidden = false; b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren(b.previousElementSibling); b.textContent = 'Selected'; }
      setTimeout(() => { b.textContent = 'Copy'; }, 2000);
    });
  });
}

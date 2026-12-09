/* Universe PC — subtle editorial motion, scroll progress, reveal & parallax. */
(() => {
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;

  /* 1. Top reading progress bar */
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.prepend(bar);

  /* 2. Header scrolled state + reading progress + gentle hero parallax */
  const header = document.querySelector('.site-header');
  const parallaxImgs = reduced || !finePointer
    ? []
    : Array.from(document.querySelectorAll('.hero-frame img, .editorial-hero-figure img'));

  let ticking = false;
  function onScrollFrame() {
    ticking = false;
    const y = window.scrollY || window.pageYOffset || 0;
    if (header) header.classList.toggle('is-scrolled', y > 10);

    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docH > 40 ? Math.min(1, Math.max(0, y / docH)) : 0;
    bar.style.transform = `scaleX(${progress.toFixed(4)})`;
    bar.classList.toggle('is-active', progress > 0.005);

    if (parallaxImgs.length) {
      const vh = window.innerHeight || 800;
      for (const img of parallaxImgs) {
        const box = img.parentElement;
        if (!box) continue;
        const rect = box.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > vh) continue;
        const ratio = ((rect.top + rect.height * 0.5) / vh - 0.5);
        const shift = Math.max(-14, Math.min(14, ratio * -22));
        img.style.setProperty('--py', `${shift.toFixed(1)}px`);
      }
    }
  }

  function scheduleScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(onScrollFrame);
    }
  }
  window.addEventListener('scroll', scheduleScroll, { passive: true });
  window.addEventListener('resize', scheduleScroll, { passive: true });
  onScrollFrame();

  /* 3. Smooth image fade-in */
  document.querySelectorAll('.photo img, .editorial-hero-figure img, .guide-thumb img').forEach((img) => {
    if (img.complete && img.naturalWidth > 0) {
      img.classList.add('is-loaded');
    } else {
      img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
      img.addEventListener('error', () => img.classList.add('is-loaded'), { once: true });
    }
  });

  /* 4. Subtle pointer sheen on interactive cards (desktop only) */
  if (!reduced && finePointer) {
    const glowCards = document.querySelectorAll('.show-card, .editorial-grid .card, .guide-preview');
    glowCards.forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        card.style.setProperty('--mx', `${x.toFixed(1)}%`);
        card.style.setProperty('--my', `${y.toFixed(1)}%`);
      }, { passive: true });
    });
  }

  /* 5. Scroll-reveal animations (respects prefers-reduced-motion and language switches) */
  if (reduced || typeof IntersectionObserver === 'undefined') return;

  const revealTargets = document.querySelectorAll(
    '.show-card, .guide-preview, .timeline li, .editorial-hero-figure, ' +
    '.editorial .table-scroll, .editorial .callout, .editorial-grid .card, .svc'
  );

  // Assign gentle stagger index per parent container
  const parentCounts = new WeakMap();
  revealTargets.forEach((el) => {
    const parent = el.parentElement || document.body;
    const idx = parentCounts.get(parent) || 0;
    parentCounts.set(parent, idx + 1);
    el.classList.add('reveal');
    el.style.setProperty('--stagger', `${Math.min(idx, 5) * 55}ms`);
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.05, rootMargin: '0px 0px -24px 0px' }
  );

  function observeVisibleTargets() {
    const vh = window.innerHeight || 800;
    revealTargets.forEach((el) => {
      if (el.classList.contains('is-visible')) return;
      if (el.offsetParent === null) return; // inside [hidden] lang block or view
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.96) {
        el.classList.add('is-visible');
        observer.unobserve(el);
      } else {
        observer.observe(el);
      }
    });
  }

  // Trigger after initial paint so above-the-fold hero animates cleanly
  window.requestAnimationFrame(() => {
    observeVisibleTargets();
  });

  // Re-evaluate when switching language or SPA route
  document.addEventListener('click', (e) => {
    if (e.target.closest('#lang-switch, [data-route], .nav a')) {
      window.setTimeout(observeVisibleTargets, 40);
    }
  });
  window.addEventListener('hashchange', () => window.setTimeout(observeVisibleTargets, 60));
})();

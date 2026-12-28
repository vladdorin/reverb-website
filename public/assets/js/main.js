// Reverb Music Academy - meniu mobil, header la scroll, animații, galerii foto
(function () {
  document.documentElement.classList.remove('no-js');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Header: opac după puțin scroll, se ascunde la coborâre și reapare la urcare ----------
  const header = document.querySelector('.site-header');
  let lastY = window.scrollY;
  const onScroll = () => {
    if (!header) return;
    const y = window.scrollY;
    header.classList.toggle('is-solid', y > 40);
    if (Math.abs(y - lastY) > 6) {
      header.classList.toggle('is-hidden', y > lastY && y > 400);
      lastY = y;
    }
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // ---------- Meniu mobil ----------
  const toggle = document.querySelector('.nav-toggle');
  if (toggle && header) {
    const setOpen = (open) => {
      header.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Închide meniul' : 'Deschide meniul');
    };
    toggle.addEventListener('click', () => setOpen(!header.classList.contains('is-open')));
    document.addEventListener('keydown', (e) => e.key === 'Escape' && setOpen(false));
    header.querySelectorAll('.nav a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  }

  // ---------- Elementele apar pe rând când intră în ecran ----------
  const reveals = document.querySelectorAll('.reveal');
  reveals.forEach((el) => {
    const siblings = Array.from(el.parentElement.children).filter((s) => s.classList.contains('reveal'));
    const i = siblings.indexOf(el);
    if (i > 0) el.style.transitionDelay = Math.min(i * 90, 450) + 'ms';
  });
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const el = entry.target;
          el.classList.add('is-visible');
          io.unobserve(el);
          // după apariție, efectele de hover nu mai trebuie să aștepte
          setTimeout(() => { el.style.transitionDelay = ''; }, 1600);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-visible'));
  }

  // ---------- Lumina care urmărește mouse-ul pe carduri ----------
  document.querySelectorAll('[data-spotlight]').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', e.clientX - r.left + 'px');
      card.style.setProperty('--my', e.clientY - r.top + 'px');
    });
  });

  // Anul curent în footer
  document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));

  // ---------- Galeria orizontală: săgeți, tragere cu mouse-ul, bara de progres ----------
  document.querySelectorAll('[data-strip]').forEach((strip) => {
    const track = strip.querySelector('.strip__track');
    const section = strip.closest('section');
    const prev = section.querySelector('[data-strip-prev]');
    const next = section.querySelector('[data-strip-next]');
    const bar = section.querySelector('.strip__progress span');

    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      const p = max > 0 ? track.scrollLeft / max : 1;
      const visible = track.clientWidth / track.scrollWidth;
      if (bar) bar.style.transform = `scaleX(${Math.min(1, visible + p * (1 - visible))})`;
      if (prev) prev.disabled = track.scrollLeft < 8;
      if (next) next.disabled = track.scrollLeft > max - 8;
    };
    const page = (dir) => track.scrollBy({ left: dir * track.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' });
    prev && prev.addEventListener('click', () => page(-1));
    next && next.addEventListener('click', () => page(1));
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();

    // Tragere cu mouse-ul (pe telefon merge oricum cu degetul)
    let down = false, startX = 0, startLeft = 0, moved = false;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
    });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 5) { moved = true; track.classList.add('is-dragging'); }
      if (moved) track.scrollLeft = startLeft - dx;
    });
    window.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      if (moved) {
        track.classList.remove('is-dragging');
        // după tragere, aliniem la cea mai apropiată poză
        const items = Array.from(track.children);
        const pad = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
        const target = items.reduce((best, it) =>
          Math.abs(it.offsetLeft - pad - track.scrollLeft) < Math.abs(best.offsetLeft - pad - track.scrollLeft) ? it : best, items[0]);
        track.scrollTo({ left: target.offsetLeft - pad, behavior: 'smooth' });
      }
    });
    // un click la finalul unei trageri nu deschide poza
    track.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  });

  // ---------- Lightbox pentru galerii ----------
  const links = Array.from(document.querySelectorAll('.gallery a, .strip__item'));
  if (!links.length) return;

  const box = document.createElement('div');
  box.className = 'lightbox';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Galerie foto');
  box.innerHTML =
    '<img alt="">' +
    '<button class="lightbox__close" type="button" aria-label="Închide">×</button>' +
    '<button class="lightbox__prev" type="button" aria-label="Poza anterioară">‹</button>' +
    '<button class="lightbox__next" type="button" aria-label="Poza următoare">›</button>' +
    '<div class="lightbox__count" aria-live="polite"></div>';
  document.body.appendChild(box);

  const img = box.querySelector('img');
  const count = box.querySelector('.lightbox__count');
  let index = 0;
  let lastFocus = null;

  const show = (i) => {
    index = (i + links.length) % links.length;
    img.src = links[index].href;
    img.alt = links[index].querySelector('img').alt;
    count.textContent = (index + 1) + ' / ' + links.length;
  };
  const open = (i) => {
    lastFocus = document.activeElement;
    show(i);
    box.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    box.querySelector('.lightbox__close').focus();
  };
  const close = () => {
    box.classList.remove('is-open');
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  };

  links.forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); open(i); }));
  box.querySelector('.lightbox__close').addEventListener('click', close);
  box.querySelector('.lightbox__prev').addEventListener('click', () => show(index - 1));
  box.querySelector('.lightbox__next').addEventListener('click', () => show(index + 1));
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  document.addEventListener('keydown', (e) => {
    if (!box.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });

  // Swipe pe telefon
  let touchX = null;
  box.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    touchX = null;
  });
})();

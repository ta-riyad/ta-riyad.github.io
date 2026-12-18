/* motion.js — Interaction layer (Theme toggle, Copy Email toast, Cert Filters, Gliding Nav, 3D Tilt, Lightbox) */
(function () {
  'use strict';

  var NAV_COLLAPSE = 1000;
  var root = document.documentElement;
  root.classList.add('js');

  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var hasIO = 'IntersectionObserver' in window;
  var collapsed = window.matchMedia('(max-width: ' + NAV_COLLAPSE + 'px)');
  var nav = document.querySelector('.navbar');

  /* ---------- Theme Toggle (Light / Dark) ---------- */
  var themeBtn = document.getElementById('themeToggle');
  var savedTheme = localStorage.getItem('portfolio-theme');
  if (savedTheme) {
    root.setAttribute('data-theme', savedTheme);
  } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
    root.setAttribute('data-theme', 'dark');
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      localStorage.setItem('portfolio-theme', next);
    });
  }

  /* ---------- Copy Email + Toast ---------- */
  var toast = document.getElementById('toast');
  var toastTimer = 0;
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('is-on'); }, 2400);
  }
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          showToast('Copied: ' + text);
        });
      } else {
        showToast('Email: ' + text);
      }
    });
  });

  /* ---------- Certificate Category Filter ---------- */
  var filterBtns = document.querySelectorAll('.filter-btn');
  var certGroups = document.querySelectorAll('.cert-group');
  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-filter');
      filterBtns.forEach(function (b) {
        var active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      certGroups.forEach(function (group) {
        var show = target === 'all' || group.getAttribute('data-cat') === target;
        group.classList.toggle('is-hidden', !show);
      });
    });
  });

  /* ---------- Eased Anchor Scrolling ---------- */
  var spyLocked = false;
  var navSelect = null;
  var scrollRaf = 0;
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function cancelScroll() { if (scrollRaf) { cancelAnimationFrame(scrollRaf); scrollRaf = 0; } }
  function stopScroll() { cancelScroll(); spyLocked = false; }
  ['wheel', 'touchstart', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, stopScroll, { passive: true });
  });

  function scrollToY(y, done) {
    cancelScroll();
    var max = root.scrollHeight - window.innerHeight;
    y = Math.max(0, Math.min(y, max));
    var y0 = window.scrollY, d = y - y0;
    if (calm || Math.abs(d) < 2) { window.scrollTo(0, y); if (done) done(); return; }
    var dur = Math.min(1000, Math.max(420, Math.abs(d) * 0.38));
    var t0 = performance.now();
    (function step(now) {
      var p = Math.min((now - t0) / dur, 1);
      window.scrollTo(0, y0 + d * easeInOut(p));
      if (p < 1) scrollRaf = requestAnimationFrame(step);
      else { scrollRaf = 0; if (done) done(); }
    })(t0);
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var id = a.getAttribute('href').slice(1);
    var target = id ? document.getElementById(id) : null;
    if (!target && id) return;
    e.preventDefault();
    if (navSelect) navSelect(id);
    var offset = nav ? nav.offsetHeight + 8 : 76;
    var y = id && id !== 'top' ? target.getBoundingClientRect().top + window.scrollY - offset : 0;
    scrollToY(y, function () {
      spyLocked = false;
      if (history.replaceState) history.replaceState(null, '', id && id !== 'top' ? '#' + id : window.location.pathname + window.location.search);
    });
  });

  /* ---------- Split Headings & Scroll Reveal ---------- */
  document.querySelectorAll('[data-split]').forEach(function (el) {
    if (el.children.length) return;
    var words = el.textContent.trim().split(/\s+/);
    if (!words[0]) return;
    el.setAttribute('aria-label', words.join(' '));
    el.textContent = '';
    words.forEach(function (word, i) {
      var mask = document.createElement('span');
      mask.className = 'w';
      mask.setAttribute('aria-hidden', 'true');
      var inner = document.createElement('span');
      inner.style.setProperty('--wi', i);
      inner.textContent = word;
      mask.appendChild(inner);
      el.appendChild(mask);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
    });
  });

  var reveals = document.querySelectorAll('[data-reveal], [data-split]');
  if (calm || !hasIO) {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
    reveals.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Navbar State & Back-to-Top ---------- */
  var toTop = document.querySelector('.back-to-top');
  var hasScrollTimeline = window.CSS && CSS.supports && CSS.supports('animation-timeline', 'scroll()');
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var y = window.scrollY;
      if (nav) nav.classList.toggle('is-stuck', y > 12);
      if (toTop) toTop.classList.toggle('is-on', y > window.innerHeight * 0.6);
      if (nav && !hasScrollTimeline) {
        var max = root.scrollHeight - window.innerHeight;
        nav.style.setProperty('--progress', max > 0 ? (y / max).toFixed(4) : 0);
      }
      ticking = false;
    });
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Gliding Nav Pill + Scroll-Spy ---------- */
  var navList = document.querySelector('.nav-links');
  var navItems = navList ? Array.prototype.slice.call(navList.querySelectorAll('a')) : [];
  var toggle = document.querySelector('.nav-toggle');

  function setCurrent(link) {
    navItems.forEach(function (a) { a.removeAttribute('aria-current'); });
    if (link) link.setAttribute('aria-current', 'page');
  }

  if (navList && navItems.length) {
    var pill = document.createElement('span');
    pill.className = 'nav-indicator';
    pill.setAttribute('aria-hidden', 'true');
    navList.appendChild(pill);
    var current = null;

    var moveTo = function (link) {
      navItems.forEach(function (a) { a.classList.toggle('is-lit', a === link); });
      if (!link) { pill.classList.remove('is-on'); return; }
      var appearing = !pill.classList.contains('is-on');
      if (appearing) pill.style.transition = 'opacity 300ms ease';
      pill.style.setProperty('--x', link.offsetLeft + 'px');
      pill.style.setProperty('--y', link.offsetTop + 'px');
      pill.style.setProperty('--w', link.offsetWidth + 'px');
      pill.style.setProperty('--h', link.offsetHeight + 'px');
      pill.classList.add('is-on');
      if (appearing) {
        void pill.offsetWidth;
        requestAnimationFrame(function () { pill.style.transition = ''; });
      }
    };

    var byId = {};
    navItems.forEach(function (a) { byId[(a.getAttribute('href') || '').replace(/^#/, '')] = a; });

    navSelect = function (id) {
      if (id && id !== 'top' && !byId[id]) return;
      spyLocked = true;
      var link = byId[id] || null;
      if (link !== current) { current = link; setCurrent(link); moveTo(link); }
    };

    window.addEventListener('resize', function () { moveTo(current); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { moveTo(current); });

    if (fine) {
      navItems.forEach(function (link) { link.addEventListener('pointerenter', function () { moveTo(link); }); });
      navList.addEventListener('pointerleave', function () { moveTo(current); });
    }

    var spyTargets = Object.keys(byId).map(function (id) {
      var el = id === 'top' ? document.getElementById('hero') : document.getElementById(id);
      return el ? { el: el, link: byId[id] } : null;
    }).filter(Boolean);

    var spyQueued = false;
    var spyUpdate = function () {
      spyQueued = false;
      if (spyLocked) return;
      var line = window.innerHeight * 0.4, match = null;
      for (var i = 0; i < spyTargets.length; i++) {
        var r = spyTargets[i].el.getBoundingClientRect();
        if (r.top <= line && r.bottom > line) { match = spyTargets[i].link; break; }
      }
      if (!match && spyTargets.length && window.scrollY + window.innerHeight >= root.scrollHeight - 2) {
        match = spyTargets[spyTargets.length - 1].link;
      }
      if (match === current) return;
      current = match;
      setCurrent(current);
      moveTo(current);
    };
    window.addEventListener('scroll', function () {
      if (spyQueued) return;
      spyQueued = true;
      requestAnimationFrame(spyUpdate);
    }, { passive: true });
    spyUpdate();
  }

  /* ---------- Mobile Menu ---------- */
  if (toggle && navList) {
    var setMenu = function (open) {
      navList.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
    };
    toggle.addEventListener('click', function () { setMenu(!navList.classList.contains('open')); });
    navList.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && navList.classList.contains('open')) { setMenu(false); toggle.focus(); }
    });
    if (collapsed.addEventListener) collapsed.addEventListener('change', function () { setMenu(false); });
  }

  /* ---------- Pointer Spotlight & 3D Portrait Tilt ---------- */
  if (fine && !calm) {
    document.querySelectorAll('.card').forEach(function (card) {
      var queued = false, ev = null;
      card.addEventListener('pointermove', function (e) {
        ev = e;
        if (queued) return;
        queued = true;
        requestAnimationFrame(function () {
          var r = card.getBoundingClientRect();
          card.style.setProperty('--mx', (ev.clientX - r.left).toFixed(0) + 'px');
          card.style.setProperty('--my', (ev.clientY - r.top).toFixed(0) + 'px');
          queued = false;
        });
      });
    });

    var portrait = document.querySelector('.hero-image');
    var tilt = portrait && portrait.querySelector('.tilt');
    if (tilt) {
      var pq = false, pe = null;
      portrait.addEventListener('pointermove', function (e) {
        pe = e;
        if (pq) return;
        pq = true;
        requestAnimationFrame(function () {
          var r = portrait.getBoundingClientRect();
          var px = (pe.clientX - r.left) / r.width, py = (pe.clientY - r.top) / r.height;
          tilt.classList.add('is-tracking');
          tilt.style.setProperty('--ry', ((px - 0.5) * 11).toFixed(2) + 'deg');
          tilt.style.setProperty('--rx', ((0.5 - py) * 9).toFixed(2) + 'deg');
          tilt.style.setProperty('--sc', '1.02');
          tilt.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
          tilt.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
          pq = false;
        });
      });
      portrait.addEventListener('pointerleave', function () {
        tilt.classList.remove('is-tracking');
        tilt.style.setProperty('--ry', '0deg');
        tilt.style.setProperty('--rx', '0deg');
        tilt.style.setProperty('--sc', '1');
      });
    }
  }

  /* ---------- Stat Count-Up ---------- */
  function countUp(el) {
    var raw = el.getAttribute('data-count');
    var end = parseFloat(raw);
    if (isNaN(end)) return;
    if (calm) { el.textContent = end; return; }
    var t0 = performance.now();
    (function step(now) {
      var p = Math.min((now - t0) / 1100, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4)));
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  var counters = document.querySelectorAll('[data-count]');
  if (hasIO && !calm) {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        countUp(entry.target);
        co.unobserve(entry.target);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { co.observe(el); });
  }

  /* ---------- Gallery & Lightbox ---------- */
  var items = Array.prototype.slice.call(document.querySelectorAll('.gallery-item'));
  items.forEach(function (item) {
    var img = item.querySelector('img'), wrap = item.querySelector('.image-wrapper');
    if (!img || !wrap) return;
    var broken = function () { wrap.classList.add('is-broken'); wrap.setAttribute('data-alt', img.alt || 'Image unavailable'); };
    img.addEventListener('error', broken);
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) broken();
  });

  var lb = document.getElementById('lightbox');
  if (lb && items.length) {
    var lbImg = document.getElementById('lb-img');
    var lbCap = document.getElementById('lb-caption');
    var lbClose = lb.querySelector('.lb-close');
    var index = 0, opener = null;

    var fill = function (i, swap) {
      index = (i + items.length) % items.length;
      var img = items[index].querySelector('img');
      var cap = items[index].querySelector('figcaption');
      var apply = function () {
        lbImg.src = img.currentSrc || img.src;
        lbImg.alt = img.alt;
        lbCap.textContent = cap ? cap.textContent : '';
        lbImg.classList.remove('is-swapping');
      };
      if (swap && !calm) { lbImg.classList.add('is-swapping'); setTimeout(apply, 160); } else apply();
    };
    var openLb = function (i, from) {
      opener = from;
      fill(i, false);
      lb.hidden = false;
      requestAnimationFrame(function () { lb.classList.add('is-open'); });
      document.body.style.overflow = 'hidden';
      lbClose.focus();
    };
    var closeLb = function () {
      lb.classList.remove('is-open');
      setTimeout(function () { lb.hidden = true; lbImg.removeAttribute('src'); }, calm ? 0 : 250);
      document.body.style.overflow = '';
      if (opener) opener.focus();
    };

    items.forEach(function (item, i) {
      var btn = item.querySelector('.image-wrapper');
      if (btn) btn.addEventListener('click', function () { if (!btn.classList.contains('is-broken')) openLb(i, btn); });
    });
    lbClose.addEventListener('click', closeLb);
    lb.querySelector('.lb-prev').addEventListener('click', function () { fill(index - 1, true); });
    lb.querySelector('.lb-next').addEventListener('click', function () { fill(index + 1, true); });
    lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });

    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') closeLb();
      if (e.key === 'ArrowLeft') fill(index - 1, true);
      if (e.key === 'ArrowRight') fill(index + 1, true);
    });
  }
})();

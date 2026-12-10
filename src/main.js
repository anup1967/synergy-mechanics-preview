/* Synergy Mechanics site script. No dependencies. The site works without it:
   the menu is a plain list and the form posts to the same endpoint. */
/* Search ranking shared by the header search, the search page and the product finder.
   Words must match the start of a word (so "rc" finds RC-40, not "reinforced"); title matches
   outrank keyword and description matches; matches inside a word count only for 4+ letters and
   are dropped when better matches exist. */
var smRank = (function () {
  function norm(t) { return String(t || '').toLowerCase().replace(/[\u2122\u00ae]/g, ''); }
  function words(t) { return norm(t).split(/[^a-z0-9]+/).filter(Boolean); }
  function toks(t) { var w = words(t), out = w.slice(); for (var i = 0; i < w.length - 1; i++) out.push(w[i] + w[i + 1]); return out; }
  function best(q, list, exact, prefix) { var s = 0; for (var i = 0; i < list.length; i++) { if (list[i] === q) return exact; if (!s && list[i].indexOf(q) === 0) s = prefix; } return s; }
  function score(query, f) {
    var qw = words(query); if (!qw.length) return null;
    var T = toks(f.t), K = toks(f.k), D = toks(f.d), all = norm(f.t + ' ' + f.k + ' ' + f.d), total = 0, weak = false, inTitle = true;
    for (var i = 0; i < qw.length; i++) {
      var w = qw[i], s = best(w, T, 100, 70);
      if (!s) { inTitle = false; s = best(w, D, 50, 40); }
      if (!s) s = best(w, K, 40, 30);
      if (!s && w.length >= 4 && all.indexOf(w) > -1) { s = 6; weak = true; }
      if (!s) return null;
      total += s;
    }
    var qt = qw.join(''), tt = words(f.t).join('');
    if (tt.indexOf(qt) === 0) total += 60; else if (tt.indexOf(qt) > -1) total += 25;
    if (f.product) total += 15;
    return { s: total, weak: weak, title: inTitle };
  }
  /* items: array; get(item) -> {t, k, d, product}. Returns [{x, s}] best first. */
  return function (query, items, get) {
    var r = [];
    items.forEach(function (x, i) { var m = score(query, get(x)); if (m) r.push({ x: x, s: m.s, weak: m.weak, title: m.title, i: i }); });
    if (r.some(function (m) { return !m.weak; })) r = r.filter(function (m) { return !m.weak; });
    return r.sort(function (a, b) { return b.s - a.s || a.i - b.i; });
  };
})();

(function () {
  'use strict';
  var root = document.documentElement;

  /* Mobile menu */
  var toggle = document.querySelector('[data-nav-toggle]');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    var small = window.matchMedia('(max-width: 1000px)');
    var sync = function () {
      if (small.matches) {
        nav.hidden = toggle.getAttribute('aria-expanded') !== 'true';
      } else {
        nav.hidden = false;
        toggle.setAttribute('aria-expanded', 'false');
      }
    };
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', open ? 'false' : 'true');
      sync();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        toggle.setAttribute('aria-expanded', 'false');
        sync();
        toggle.focus();
      }
    });
    small.addEventListener('change', sync);
    sync();
  }


  /* Solutions mega-menu.
     Desktop: opens after a short hover intent (120 ms) and closes after a grace period, so a
     diagonal move from the menu bar to the panel does not close it. Hovering a section switches
     the panel after the same delay, cancelled as soon as the pointer reaches the panel. Hovering
     or focusing a product shows its preview. Keyboard: Enter/Space or ArrowDown opens, arrows
     move within and between columns, Esc closes and returns focus.
     Small screens: the chevron opens the menu and each section opens as an accordion. */
  var mmLi = document.querySelector('[data-has-sub]');
  var mm = document.querySelector('[data-mm]');
  if (mmLi && mm) {
    var INTENT = 120, GRACE = 260;
    var wide = window.matchMedia('(min-width: 1001px)');
    var subBtn = mmLi.querySelector('.sub-toggle');
    var topLink = mmLi.querySelector(':scope > a');
    var secLinks = [].slice.call(mm.querySelectorAll('.mm-sec'));
    var panels = [].slice.call(mm.querySelectorAll('.mm-panel'));
    var pv = mm.querySelector('.mm-preview');
    var pvImg = pv && pv.querySelector('img');
    var pvTitle = pv && pv.querySelector('.mm-pv-title');
    var pvLine = pv && pv.querySelector('.mm-pv-line');
    var openT = 0, closeT = 0, secT = 0, preloaded = false;
    var isOpen = function () { return mmLi.classList.contains('is-open'); };
    var preload = function () {
      if (preloaded) return; preloaded = true;
      mm.querySelectorAll('[data-pv-img]').forEach(function (a) { var im = new Image(); im.decoding = 'async'; im.src = a.getAttribute('data-pv-img'); });
    };
    var setOpen = function (open) {
      clearTimeout(openT); clearTimeout(closeT);
      if (open === isOpen()) return;
      if (open) preload();
      mmLi.classList.toggle('is-open', open);
      if (subBtn) subBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    var showPreview = function (a) {
      if (!pv) return;
      if (!a) { pv.classList.add('is-empty'); return; }
      pv.classList.remove('is-empty');
      mm.querySelectorAll('.mm-item.is-hl').forEach(function (x) { x.classList.remove('is-hl'); });
      a.classList.add('is-hl');
      var src = a.getAttribute('data-pv-img');
      pvTitle.textContent = a.textContent;
      pvLine.textContent = a.getAttribute('data-pv-line') || '';
      if (pvImg.getAttribute('src') !== src) {
        pv.classList.add('is-swapping');
        var next = new Image();
        next.onload = next.onerror = function () { pvImg.src = src; requestAnimationFrame(function () { pv.classList.remove('is-swapping'); }); };
        next.src = src;
      }
    };
    var activate = function (id) {
      clearTimeout(secT);
      secLinks.forEach(function (l) { var on = l.getAttribute('data-sec') === id; l.classList.toggle('is-active', on); if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
      panels.forEach(function (p) {
        var on = p.getAttribute('data-panel') === id;
        p.classList.toggle('is-active', on);
        if (wide.matches) { if (on) p.removeAttribute('inert'); else p.setAttribute('inert', ''); }
      });
      var panel = panels.filter(function (p) { return p.getAttribute('data-panel') === id; })[0];
      showPreview(panel && panel.querySelector('.mm-item'));
    };
    var layoutMode = function () {
      panels.forEach(function (p) {
        p.hidden = false;
        if (wide.matches) { if (p.classList.contains('is-active')) p.removeAttribute('inert'); else p.setAttribute('inert', ''); }
        else p.removeAttribute('inert');
      });
      if (!wide.matches) setOpen(false);
    };
    layoutMode();
    wide.addEventListener('change', layoutMode);

    // Hover intent on the menu-bar item
    mmLi.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'mouse' || !wide.matches) return;
      clearTimeout(closeT);
      if (!isOpen()) openT = setTimeout(function () { setOpen(true); }, INTENT);
    });
    mmLi.addEventListener('pointerleave', function (e) {
      if (e.pointerType !== 'mouse' || !wide.matches) return;
      clearTimeout(openT);
      closeT = setTimeout(function () { setOpen(false); }, GRACE);
    });
    // Section switching with the same intent delay; reaching the panel cancels a pending switch
    secLinks.forEach(function (l) {
      l.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse' || !wide.matches) return;
        clearTimeout(secT);
        secT = setTimeout(function () { activate(l.getAttribute('data-sec')); }, INTENT);
      });
      l.addEventListener('focus', function () { if (wide.matches) activate(l.getAttribute('data-sec')); });
    });
    mm.querySelectorAll('.mm-panels, .mm-preview').forEach(function (z) { z.addEventListener('pointerenter', function () { clearTimeout(secT); }); });
    mm.querySelectorAll('.mm-item').forEach(function (a) {
      a.addEventListener('pointerenter', function () { if (wide.matches) showPreview(a); });
      a.addEventListener('focus', function () { if (wide.matches) showPreview(a); });
    });
    // Warm the thumbnails once the page is idle
    (window.requestIdleCallback || function (f) { setTimeout(f, 1500); })(preload);

    // Chevron button: tap or keyboard
    if (subBtn) subBtn.addEventListener('click', function () {
      var open = !isOpen(); setOpen(open);
      if (open && wide.matches) { var a = mm.querySelector('.mm-sec.is-active'); if (a) a.focus(); }
    });
    if (topLink) topLink.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && wide.matches) { e.preventDefault(); setOpen(true); var a = mm.querySelector('.mm-sec.is-active'); if (a) a.focus(); }
    });
    // Keyboard inside the menu
    mm.addEventListener('keydown', function (e) {
      if (!wide.matches) return;
      var t = e.target, list, i;
      if (t.classList.contains('mm-sec')) {
        i = secLinks.indexOf(t);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); secLinks[(i + (e.key === 'ArrowDown' ? 1 : secLinks.length - 1)) % secLinks.length].focus(); }
        else if (e.key === 'ArrowRight') { var f = mm.querySelector('.mm-panel.is-active a'); if (f) { e.preventDefault(); f.focus(); } }
      } else if (t.closest('.mm-panel')) {
        list = [].slice.call(t.closest('.mm-panel').querySelectorAll('a'));
        i = list.indexOf(t);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length].focus(); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); var s = mm.querySelector('.mm-sec.is-active'); if (s) s.focus(); }
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) { setOpen(false); (wide.matches && topLink ? topLink : subBtn).focus(); }
    });
    // Close when focus or a click leaves the menu
    mmLi.addEventListener('focusout', function (e) { if (wide.matches && !mmLi.contains(e.relatedTarget)) setOpen(false); });
    document.addEventListener('click', function (e) { if (!mmLi.contains(e.target)) setOpen(false); });

    // Small screens: each section opens as an accordion
    mm.querySelectorAll('.mm-acc').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = document.getElementById(b.getAttribute('aria-controls'));
        var open = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (p) p.classList.toggle('is-exp', open);
      });
    });
  }

  /* Scroll reveal: elements fade up once as they enter view */
  var reveals = document.querySelectorAll('[data-reveal]');
  if (reveals.length) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in-view'); io.unobserve(en.target); } });
      }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
      reveals.forEach(function (el) { io.observe(el); });
    } else { reveals.forEach(function (el) { el.classList.add('in-view'); }); }
  }


  /* Live atom logo: pause SMIL electrons with the motion control and for reduced motion */
  var atoms = document.querySelectorAll('svg.atom');
  function syncAtoms() {
    var stop = paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    atoms.forEach(function (a) { try { stop ? a.pauseAnimations() : a.unpauseAnimations(); } catch (e) {} });
  }

  /* Product finder: search plus category chips; all products stay visible without JS */
  var tools = document.querySelector('[data-finder-tools]');
  var tiles = Array.prototype.slice.call(document.querySelectorAll('[data-ptiles] .ptile'));
  if (tools && tiles.length) {
    tools.hidden = false;
    var q = tools.querySelector('[data-finder-q]');
    var chips = Array.prototype.slice.call(tools.querySelectorAll('button.chip'));
    var empty = document.querySelector('[data-finder-empty]');
    var cat = 'all';
    var groups = Array.prototype.slice.call(document.querySelectorAll('[data-range]'));
    var groupParent = groups.length ? groups[0].parentNode : null;
    var origTiles = tiles.map(function (t) { return { el: t, ul: t.parentNode }; });
    var fields = tiles.map(function (t) {
      var h = t.querySelector('h3'), br = t.querySelector('.ptile-brand'), ld = t.querySelector('.ptile-body > p:not(.ptile-brand)');
      return { t: h ? h.textContent : '', k: (br ? br.textContent + ' ' : '') + (t.getAttribute('data-kw') || ''), d: ld ? ld.textContent : '', product: true };
    });
    var apply = function () {
      var term = q.value.trim(), shown = 0;
      var inCat = function (t) { return cat === 'all' || t.getAttribute('data-cat') === cat; };
      if (!term) {
        origTiles.forEach(function (o) { o.ul.appendChild(o.el); o.el.hidden = !inCat(o.el); if (!o.el.hidden) shown++; });
        groups.forEach(function (g) { groupParent.appendChild(g); });
      } else {
        var ranked = smRank(term, tiles.map(function (t, i) { return i; }), function (i) { return fields[i]; }).filter(function (m) { return inCat(tiles[m.x]); });
        var best = {};
        tiles.forEach(function (t) { t.hidden = true; });
        ranked.forEach(function (m) {
          var t = tiles[m.x]; t.hidden = false; t.parentNode.appendChild(t); shown++;
          var g = t.closest('[data-range]'); if (g && !(g.getAttribute('data-range') in best)) best[g.getAttribute('data-range')] = m.s;
        });
        /* the range holding the best match moves to the top */
        groups.slice().sort(function (a, b) { return (best[b.getAttribute('data-range')] || 0) - (best[a.getAttribute('data-range')] || 0); })
          .forEach(function (g) { groupParent.appendChild(g); });
      }
      if (empty) empty.hidden = shown > 0;
      groups.forEach(function (g) { g.hidden = !g.querySelector('.ptile:not([hidden])'); });
    };
    var setCat = function (c) {
      cat = c;
      chips.forEach(function (b) { var on = b.getAttribute('data-cat') === c; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      apply();
    };
    chips.forEach(function (b) { b.addEventListener('click', function () { setCat(b.getAttribute('data-cat')); }); });
    q.addEventListener('input', apply);
    document.querySelectorAll('[data-quick]').forEach(function (a) {
      a.addEventListener('click', function () { q.value = ''; setCat(a.getAttribute('data-quick')); });
    });
  }

  /* Product guide: three questions, then suggested products. Without JS it stays hidden and the full list is shown. */
  (function () {
    var root = document.querySelector('[data-guide]');
    if (!root) return;
    var dataEl = root.querySelector('[data-guide-data]');
    var data; try { data = JSON.parse(dataEl.textContent); } catch (e) { return; }
    root.hidden = false;
    var steps = Array.prototype.slice.call(root.querySelectorAll('.guide-step'));
    var dots = Array.prototype.slice.call(root.querySelectorAll('.guide-dots li'));
    var back = root.querySelector('[data-guide-back]');
    var count = root.querySelector('[data-guide-count]');
    var result = root.querySelector('[data-guide-result]');
    var form = root.querySelector('.guide-form');
    var nav = root.querySelector('.guide-nav');
    var cards = Array.prototype.slice.call(root.querySelectorAll('.gcard'));
    var list = root.querySelector('.gcards');
    var answers = {}; var cur = 0;
    function show(i, focus) {
      cur = i;
      steps.forEach(function (s, k) { s.hidden = k !== i; });
      dots.forEach(function (d, k) { d.classList.toggle('is-on', k <= i); });
      back.hidden = i === 0;
      count.textContent = 'Question ' + (i + 1) + ' of ' + steps.length;
      form.hidden = false; nav.hidden = false; result.hidden = true;
      if (focus) { var lg = steps[i].querySelector('legend'); if (lg) lg.focus({ preventScroll: true }); }
    }
    function finish() {
      var score = {};
      data.questions.forEach(function (qid) {
        var w = (data.weights[qid] || {})[answers[qid]] || {};
        Object.keys(w).forEach(function (slug) { score[slug] = (score[slug] || 0) + w[slug]; });
      });
      var ranked = Object.keys(score).filter(function (s) { return score[s] > 0; }).sort(function (a, b) { return score[b] - score[a]; });
      var top = ranked.length ? score[ranked[0]] : 0;
      var picks = ranked.filter(function (s) { return score[s] >= top * 0.5; }).slice(0, 3);
      cards.forEach(function (c) { c.hidden = true; });
      picks.forEach(function (slug) {
        var c = root.querySelector('.gcard[data-slug="' + slug + '"]'); if (!c) return;
        var why = (data.why[slug] || {}); var text = why[answers.need] || why['default'] || '';
        c.querySelector('[data-why]').textContent = text;
        var ul = c.querySelector('[data-extra]'); ul.innerHTML = '';
        var ex = (data.extra[slug] || {});
        ['clean', 'duty'].forEach(function (qid) {
          var line = (ex[qid] || {})[answers[qid]];
          if (line) { var li = document.createElement('li'); li.textContent = line; ul.appendChild(li); }
        });
        c.hidden = false; list.appendChild(c);
      });
      form.hidden = true; nav.hidden = true; result.hidden = false;
      dots.forEach(function (d) { d.classList.add('is-on'); });
      result.focus({ preventScroll: true });
    }
    form.addEventListener('change', function (e) {
      var t = e.target; if (!t || t.type !== 'radio') return;
      answers[t.name] = t.value;
      setTimeout(function () { if (cur < steps.length - 1) show(cur + 1, true); else finish(); }, 180);
    });
    back.addEventListener('click', function () { if (cur > 0) show(cur - 1, true); });
    root.querySelector('[data-guide-restart]').addEventListener('click', function () {
      answers = {}; form.reset(); show(0, true);
    });
  })();

  /* Background footage: loads and plays near the viewport. Phones get a lighter upright version.
     Reduced-motion visitors start paused and can press "Play animation". If playback is blocked,
     the still frame drifts slowly instead, so the section never looks broken. */
  (function () {
    var vids = document.querySelectorAll('[data-bg-video]');
    if (!vids.length) return;
    var conn = navigator.connection || {};
    var portrait = window.matchMedia('(max-width: 760px) and (orientation: portrait)');
    var small = window.matchMedia('(max-width: 1100px)');
    /* Network tiers: very slow or Data Saver = still frame only; weak = light 30 fps version.
       Browsers without the Network Information API (Safari) are covered by the stall check below. */
    function netTier() {
      var et = conn.effectiveType || '';
      if (conn.saveData || /^(slow-2g|2g)$/.test(et)) return 'none';
      if (et === '3g' || (conn.downlink && conn.downlink < 2.5)) return 'lite';
      return 'full';
    }
    function liteSrc(v) { return portrait.matches ? v.dataset.srcLite : (v.dataset.srcLiteL || v.dataset.srcLite); }
    function pick(v) {
      var d = v.dataset;
      if (netTier() === 'lite' && liteSrc(v)) return liteSrc(v);
      if (portrait.matches && d.srcP) return d.srcP;
      var px = window.innerWidth * (window.devicePixelRatio || 1);
      if ((small.matches || px <= 1100) && d.srcSm) return d.srcSm;
      return d.src;
    }
    function fail(v) { if (v.parentNode) v.parentNode.classList.add('no-video'); }
    function ready(v) { v.classList.add('is-ready'); if (v.parentNode) { v.parentNode.classList.remove('no-video'); v.parentNode.classList.add('has-video'); } }
    /* If the first frame has not arrived in a few seconds, drop to the light version; if that
       also stalls, keep the still frame (it drifts slowly, so the section never looks broken). */
    function watch(v) {
      clearTimeout(v._t);
      v._t = setTimeout(function () {
        if (v.classList.contains('is-ready') || root.getAttribute('data-motion') === 'paused') return;
        var lite = liteSrc(v);
        if (lite && v.getAttribute('src') !== lite) {
          v.setAttribute('src', lite); v.load(); play(v); watch(v);
        } else { fail(v); }
      }, v.getAttribute('src') === liteSrc(v) ? 12000 : 3000);
    }
    function load(v) {
      if (v.getAttribute('src')) return;
      if (netTier() === 'none') { fail(v); return; }
      v.setAttribute('src', pick(v));
      v.preload = 'auto';
      v.load();
      watch(v);
    }
    function play(v) {
      var p = v.play();
      if (p && p.then) p.then(null, function () { fail(v); });
    }
    vids.forEach(function (v) {
      v.muted = true; v.defaultMuted = true; v.setAttribute('playsinline', '');
      v.addEventListener('error', function () { fail(v); });
      v.addEventListener('playing', function () {
        if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback(function () { ready(v); }); else ready(v);
      });
    });
    var visible = [];
    function sync(v) {
      var on = visible.indexOf(v) >= 0 && root.getAttribute('data-motion') !== 'paused';
      if (on) { load(v); if (v.getAttribute('src')) play(v); } else if (v.getAttribute('src')) { v.pause(); }
    }
    if (!('IntersectionObserver' in window)) { vids.forEach(function (v) { visible.push(v); sync(v); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var k = visible.indexOf(e.target);
        if (e.isIntersecting && k < 0) visible.push(e.target);
        if (!e.isIntersecting && k >= 0) visible.splice(k, 1);
        sync(e.target);
      });
    }, { rootMargin: '300px 0px' });
    vids.forEach(function (v) { io.observe(v); });
    new MutationObserver(function () { vids.forEach(sync); }).observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    /* some phones pause video when the tab is hidden; resume on return */
    document.addEventListener('visibilitychange', function () { if (!document.hidden) vids.forEach(sync); });
  })();

  /* Quick-contact bar on phones: appears after the first screen, hides near the footer */
  (function () {
    var bar = document.querySelector('.mbar');
    if (!bar) return;
    var ticking = false, footerSeen = false;
    var foot = document.querySelector('.site-footer, .cta');
    if (foot && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { footerSeen = e.isIntersecting; update(); }); }).observe(document.querySelector('.site-footer'));
    }
    function update() {
      ticking = false;
      var y = window.scrollY || window.pageYOffset, h = document.documentElement.scrollHeight - window.innerHeight;
      var on = y > Math.max(500, window.innerHeight * 0.7) && !footerSeen && y < h - 120;
      bar.classList.toggle('is-on', on);
      document.body.classList.toggle('has-mbar', true);
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; window.requestAnimationFrame(update); } }, { passive: true });
    update();
  })();

  /* Count-up numbers when they scroll into view */
  var counters = document.querySelectorAll('[data-count]');
  if (counters.length && 'IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        co.unobserve(en.target);
        var el = en.target, end = parseInt(el.getAttribute('data-count'), 10), t0 = null, dur = 1400;
        function step(ts) {
          if (t0 === null) t0 = ts;
          var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(end * e);
          if (p < 1) requestAnimationFrame(step);
        }
        el.textContent = '0';
        requestAnimationFrame(step);
      });
    }, { threshold: 0.4 });
    counters.forEach(function (el) { co.observe(el); });
  }

  /* Pause or resume all animation on the page */
  var buttons = document.querySelectorAll('[data-motion-toggle]');
  var paused = false;
  try {
    var stored = sessionStorage.getItem('sm-motion');
    paused = stored ? stored === 'paused' : window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) { paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function applyMotion() {
    if (paused) root.setAttribute('data-motion', 'paused'); else root.removeAttribute('data-motion');
    buttons.forEach(function (b) {
      b.textContent = paused ? 'Play animation' : 'Pause animation';
      b.setAttribute('aria-pressed', paused ? 'true' : 'false');
    });
  }
  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      paused = !paused;
      try { sessionStorage.setItem('sm-motion', paused ? 'paused' : 'playing'); } catch (e) {}
      applyMotion();
      syncAtoms();
    });
  });
  applyMotion();
  syncAtoms();

  /* Product reveal: one card opens at a time and resets as soon as the pointer leaves. */
  var productCards = document.querySelectorAll('.solution-card');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!reduceMotion.matches) {
    function resetCard(card) {
      card.classList.remove('is-open');
      card.style.removeProperty('--tilt-x');
      card.style.removeProperty('--tilt-y');
    }

    function closeProductCards(except) {
      productCards.forEach(function (item) {
        if (item !== except) resetCard(item);
      });
    }

    productCards.forEach(function (card) {
      var object = card.querySelector('.solution-product-object');
      var stage = card.querySelector('.solution-card-stage');
      if (!object || !stage) return;

      card.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'touch') return;
        closeProductCards(card);
        card.classList.add('is-open');
      });
      card.addEventListener('pointermove', function (e) {
        if (!card.classList.contains('is-open') || e.pointerType === 'touch') return;
        var rect = stage.getBoundingClientRect();
        var x = ((e.clientX - rect.left) / rect.width - .5) * 2;
        var y = ((e.clientY - rect.top) / rect.height - .5) * 2;
        card.style.setProperty('--tilt-y', (Math.max(-1, Math.min(1, x)) * 2).toFixed(1) + 'deg');
        card.style.setProperty('--tilt-x', (Math.max(-1, Math.min(1, y)) * -1.5).toFixed(1) + 'deg');
      });
      card.addEventListener('pointerleave', function () { resetCard(card); });
      card.addEventListener('pointercancel', function () { resetCard(card); });
      card.addEventListener('focusin', function () {
        closeProductCards(card);
        card.classList.add('is-open');
      });
      card.addEventListener('focusout', function (e) {
        if (!card.contains(e.relatedTarget)) resetCard(card);
      });
    });
  }

  /* Gentle cursor tilt for illustrative product cutouts (never implies hidden product details). */
  if (!reduceMotion.matches && window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('[data-tilt-view]').forEach(function (stage) {
      var image = stage.querySelector('img');
      if (!image) return;
      stage.addEventListener('pointermove', function (event) {
        var rect = stage.getBoundingClientRect();
        var x = (event.clientX - rect.left) / rect.width - .5;
        var y = (event.clientY - rect.top) / rect.height - .5;
        image.style.setProperty('--tilt-x', (-y * 5).toFixed(2) + 'deg');
        image.style.setProperty('--tilt-y', (x * 7).toFixed(2) + 'deg');
      });
      stage.addEventListener('pointerleave', function () {
        image.style.removeProperty('--tilt-x');
        image.style.removeProperty('--tilt-y');
      });
    });
  }

  /* Contact form */
  var form = document.getElementById('inquiry-form');
  if (!form) return;
  var started = Date.now();
  var statusOk = document.getElementById('form-ok');
  var statusErr = document.getElementById('form-error');
  var submitBtn = form.querySelector('[type="submit"]');
  var fallback = form.getAttribute('data-fallback') || '';

  var wanted = new URLSearchParams(window.location.search).get('product');
  var select = form.elements['interest'];
  if (wanted && select) {
    for (var i = 0; i < select.options.length; i++) {
      if (select.options[i].value === wanted) { select.value = wanted; break; }
    }
  }

  var topic = new URLSearchParams(window.location.search).get('topic');
  var msgField = form.elements['message'];
  if (topic === 'datasheet' && msgField && !msgField.value) {
    var label = select && select.selectedIndex > 0 ? select.options[select.selectedIndex].text : 'the product';
    msgField.value = 'Please send me the datasheet and any available documents for ' + label + '.';
  }

  function setError(field, message) {
    var id = field.id + '-error';
    var box = document.getElementById(id);
    if (message) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', id);
      box.textContent = message;
      box.hidden = false;
    } else {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
      box.textContent = '';
      box.hidden = true;
    }
  }

  function validate() {
    var first = null;
    var rules = [
      ['name', function (v) { return v.trim() ? '' : 'Enter your name.'; }],
      ['email', function (v) {
        if (!v.trim()) return 'Enter your email address.';
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter an email address like name@company.com.';
      }],
      ['message', function (v) { return v.trim().length >= 10 ? '' : 'Tell us a little about what you need (at least a sentence).'; }]
    ];
    var fileIn = form.elements['attachment'];
    if (fileIn) rules.push(['attachment', function () {
      var f = fileIn.files && fileIn.files[0];
      if (!f) return '';
      if (f.size > 10 * 1024 * 1024) return 'The image is larger than 10 MB. Send a smaller one, or email it to us.';
      return /\.(png|jpe?g|webp)$/i.test(f.name) ? '' : 'Attach an image: JPG, PNG or WebP.';
    }]);
    rules.forEach(function (r) {
      var f = form.elements[r[0]];
      if (!f) return;
      var msg = r[1](f.value);
      setError(f, msg);
      if (msg && !first) first = f;
    });
    return first;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    statusErr.hidden = true;
    var bad = validate();
    if (bad) { bad.focus(); return; }

    var data = {
      name: form.elements['name'].value.trim(),
      company: form.elements['company'].value.trim(),
      email: form.elements['email'].value.trim(),
      phone: form.elements['phone'].value.trim(),
      interest: form.elements['interest'].value,
      message: form.elements['message'].value.trim(),
      products: window.SMEnq ? window.SMEnq.get() : [],
      hp: form.elements['hp_field'].value,
      elapsed: Date.now() - started
    };
    ['application', 'fluid', 'quantity'].forEach(function (k) { if (form.elements[k]) data[k] = form.elements[k].value.trim(); });
    var ts = form.querySelector('[name="cf-turnstile-response"]');
    if (ts) data.turnstile = ts.value;

    submitBtn.disabled = true;
    var label = submitBtn.textContent;
    submitBtn.textContent = 'Sending';

    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 20000);

    var fileEl = form.elements['attachment'];
    var file = fileEl && fileEl.files && fileEl.files[0];
    (file ? new Promise(function (resolve, reject) {
      var rd = new FileReader();
      rd.onload = function () { var u = String(rd.result); data.attachment = { name: file.name, type: file.type || '', data: u.slice(u.indexOf(',') + 1) }; resolve(); };
      rd.onerror = function () { reject(new Error('The attached file could not be read.')); };
      rd.readAsDataURL(file);
    }) : Promise.resolve())
    .then(function () { return fetch(form.getAttribute('action'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
      signal: ctl.signal
    }); })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) { return { res: res, body: body }; });
      })
      .then(function (r) {
        if (r.res.ok && r.body && r.body.ok === true) {
          if (window.SMEnq) window.SMEnq.clear();
          form.hidden = true;
          statusOk.hidden = false;
          statusOk.focus();
        } else {
          throw new Error((r.body && r.body.error) || 'failed');
        }
      })
      .catch(function (err) {
        var msg = err && err.message && err.message !== 'failed' && err.name !== 'AbortError' && err.name !== 'TypeError' ? err.message + ' ' : '';
        statusErr.querySelector('p').textContent = msg + 'Your enquiry was not sent. Please try again, or contact us directly: ' + fallback;
        statusErr.hidden = false;
        statusErr.focus();
      })
      .then(function () {
        clearTimeout(timer);
        submitBtn.disabled = false;
        submitBtn.textContent = label;
      });
  });
})();

(function () {
  /* Pause the diagram, ribbon and particle animations while they are off screen, so scrolling stays smooth */
  if (!('IntersectionObserver' in window)) return;
  var targets = document.querySelectorAll('svg.art, svg.path-ribbon');
  if (!targets.length) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var svg = e.target;
      svg.classList.toggle('is-paused', !e.isIntersecting);
      try { if (e.isIntersecting) { svg.unpauseAnimations(); } else { svg.pauseAnimations(); } } catch (err) { /* SMIL not available */ }
    });
  }, { rootMargin: '120px 0px' });
  Array.prototype.forEach.call(targets, function (t) { io.observe(t); });
})();

(function () {
  /* Header condenses once the page is scrolled */
  var hdr = document.querySelector('.site-header');
  if (!hdr) return;
  /* Two thresholds (hysteresis). The header shrinks by about 30px; with one threshold that shrink pulled
     scrollY back under it and the class flipped on every frame, which made the header flicker. */
  var ticking = false, scrolled = false;
  function on() {
    var y = window.scrollY || window.pageYOffset;
    if (!scrolled && y > 96) { scrolled = true; hdr.classList.add('is-scrolled'); }
    else if (scrolled && y < 12) { scrolled = false; hdr.classList.remove('is-scrolled'); }
    ticking = false;
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(on); } }, { passive: true });
  on();
})();

/* Enquiry list: tick several products, send one enquiry. Kept in localStorage when allowed. */
(function () {
  'use strict';
  var KEY = 'sm-enquiry';
  var mem = [];
  var titles = {};
  var box = document.getElementById('enquiry-list');
  if (box) { try { titles = JSON.parse(box.getAttribute('data-titles') || '{}'); } catch (e) { titles = {}; } }
  else {
    var meta = document.querySelector('meta[name="sm-products"]');
    if (meta) { try { titles = JSON.parse(meta.getAttribute('content') || '{}'); } catch (e) { titles = {}; } }
  }

  function read() {
    try {
      var raw = window.localStorage.getItem(KEY);
      var list = raw ? JSON.parse(raw) : mem;
      return Array.isArray(list) ? list.filter(function (s) { return !Object.keys(titles).length || titles[s]; }) : [];
    } catch (e) { return mem.slice(); }
  }
  function write(list) {
    mem = list.slice();
    try { window.localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* storage blocked: keep in memory */ }
    render();
  }
  var api = {
    get: read,
    has: function (s) { return read().indexOf(s) > -1; },
    toggle: function (s) { var l = read(); var i = l.indexOf(s); if (i > -1) l.splice(i, 1); else l.push(s); write(l); },
    remove: function (s) { write(read().filter(function (x) { return x !== s; })); },
    clear: function () { write([]); }
  };
  window.SMEnq = api;

  var pill = document.createElement('a');
  pill.className = 'enq-pill';
  pill.href = '/contact/#enquiry-list';
  pill.hidden = true;
  pill.innerHTML = '<span class="enq-pill-text">Enquiry list</span><span class="enq-pill-count" aria-hidden="true">0</span>';
  var live = document.createElement('span');
  live.className = 'sr-only';
  live.setAttribute('role', 'status');
  if (!/^\/contact\/?$/.test(location.pathname)) { document.body.appendChild(pill); document.body.appendChild(live); }

  function render() {
    var list = read();
    document.querySelectorAll('[data-enq-add]').forEach(function (b) {
      var on = list.indexOf(b.getAttribute('data-enq-add')) > -1;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.classList.toggle('is-on', on);
      var lab = b.querySelector('.enq-label');
      var plus = b.querySelector('.enq-plus');
      if (lab) lab.textContent = on ? 'In your enquiry' : 'Add to enquiry';
      if (plus) plus.textContent = on ? '✓' : '+';
    });
    pill.hidden = list.length === 0;
    pill.querySelector('.enq-pill-count').textContent = String(list.length);
    pill.setAttribute('aria-label', 'Enquiry list, ' + list.length + (list.length === 1 ? ' product' : ' products'));
    if (box) {
      var ul = box.querySelector('[data-enq-items]');
      ul.innerHTML = '';
      list.forEach(function (s) {
        var li = document.createElement('li');
        var t = document.createElement('span');
        t.textContent = titles[s] || s;
        var rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'enq-remove';
        rm.setAttribute('data-enq-remove', s);
        rm.setAttribute('aria-label', 'Remove ' + (titles[s] || s) + ' from the enquiry');
        rm.textContent = 'Remove';
        li.appendChild(t); li.appendChild(rm); ul.appendChild(li);
      });
      box.hidden = list.length === 0;
    }
  }

  document.addEventListener('click', function (e) {
    var add = e.target.closest && e.target.closest('[data-enq-add]');
    if (add) {
      var slug = add.getAttribute('data-enq-add');
      api.toggle(slug);
      live.textContent = (titles[slug] || 'Product') + (api.has(slug) ? ' added to your enquiry list.' : ' removed from your enquiry list.');
      return;
    }
    var rm = e.target.closest && e.target.closest('[data-enq-remove]');
    if (rm) { api.remove(rm.getAttribute('data-enq-remove')); var f = document.getElementById('f-message'); if (f && !read().length) f.focus(); return; }
    if (e.target.closest && e.target.closest('[data-enq-clear]')) api.clear();
  });
  window.addEventListener('storage', function (e) { if (e.key === KEY) render(); });
  render();
})();

/* Brochure request: shows the download only after the enquiry was accepted */
(function () {
  'use strict';
  var form = document.getElementById('brochure-form');
  if (!form) return;
  var started = Date.now();
  var ok = document.getElementById('brochure-ok');
  var err = document.getElementById('brochure-error');
  var btn = form.querySelector('[type="submit"]');
  var fallback = form.getAttribute('data-fallback') || '';

  function fieldError(field, msg) {
    var box = document.getElementById(field.id + '-error');
    if (msg) { field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', box.id); box.textContent = msg; box.hidden = false; }
    else { field.removeAttribute('aria-invalid'); field.removeAttribute('aria-describedby'); box.textContent = ''; box.hidden = true; }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    err.hidden = true;
    var n = form.elements['name'], m = form.elements['email'];
    var bad = null;
    fieldError(n, n.value.trim() ? '' : 'Enter your name.');
    var mailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.value.trim());
    fieldError(m, mailOk ? '' : (m.value.trim() ? 'Enter an email address like name@company.com.' : 'Enter your email address.'));
    bad = !n.value.trim() ? n : (!mailOk ? m : null);
    if (bad) { bad.focus(); return; }

    var data = {
      name: n.value.trim(), company: form.elements['company'].value.trim(), email: m.value.trim(),
      phone: form.elements['phone'].value.trim(), interest: 'brochure', brochure: true,
      message: 'Brochure request from the Downloads page.',
      hp: form.elements['hp_field'].value, elapsed: Date.now() - started
    };
    btn.disabled = true;
    var label = btn.textContent;
    btn.textContent = 'Sending';
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 20000);
    fetch(form.getAttribute('action'), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data), signal: ctl.signal })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (b) { return { res: res, body: b }; }); })
      .then(function (r) {
        if (!(r.res.ok && r.body && r.body.ok === true)) throw new Error((r.body && r.body.error) || 'failed');
        form.hidden = true;
        var ready = !!r.body.downloadUrl;
        var link = ok.querySelector('[data-brochure-link]');
        ok.querySelector('[data-brochure-ready]').hidden = !ready;
        ok.querySelector('[data-brochure-queued]').hidden = ready;
        if (ready) link.href = r.body.downloadUrl;
        ok.hidden = false;
        ok.focus();
      })
      .catch(function (x) {
        var msg = x && x.message && x.message !== 'failed' && x.name !== 'AbortError' && x.name !== 'TypeError' ? x.message + ' ' : '';
        err.querySelector('p').textContent = msg + 'Your request was not sent. Please try again, or contact us directly: ' + fallback;
        err.hidden = false;
        err.focus();
      })
      .then(function () { clearTimeout(timer); btn.disabled = false; btn.textContent = label; });
  });
})();

/* Downloads: filter document cards by type */
(function () {
  'use strict';
  var chips = document.querySelectorAll('[data-doc-cat]');
  if (!chips.length) return;
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      var cat = c.getAttribute('data-doc-cat');
      chips.forEach(function (x) { var on = x === c; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      document.querySelectorAll('[data-doc-type]').forEach(function (card) {
        card.hidden = cat !== 'All' && card.getAttribute('data-doc-type') !== cat;
      });
    });
  });
})();

/* Site search: header panel with live results, and the /search/ page. Uses /search-index.json, loaded on first use. */
(function () {
  var idx = null, loading = null;
  function load() {
    if (idx) return Promise.resolve(idx);
    if (!loading) loading = fetch('/search-index.json').then(function (r) { return r.json(); }).then(function (d) { idx = d; return d; });
    return loading;
  }
  /* Order: products named by the search, then pages named by it, then products that mention it.
     Pages that only mention the words are shown only when nothing else matches. */
  function find(q) {
    var r = smRank(q, idx, function (e) { return { t: e.t, k: e.k, d: e.d, product: e.g === 'Product' }; });
    var isP = function (m) { return m.x.g === 'Product'; };
    var tProds = r.filter(function (m) { return isP(m) && m.title; }), tPages = r.filter(function (m) { return !isP(m) && m.title; });
    var bProds = r.filter(function (m) { return isP(m) && !m.title; });
    if (tProds.length || tPages.length || bProds.length) r = tProds.concat(tPages, bProds);
    return r.map(function (m) { return m.x; });
  }
  function item(e) {
    var li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('b'), sm = document.createElement('small');
    a.href = e.u; b.textContent = e.t; sm.textContent = e.g + (e.d ? ' · ' + e.d : '');
    a.appendChild(b); a.appendChild(sm); li.appendChild(a); return li;
  }
  // header
  var box = document.querySelector('[data-search]');
  if (box) {
    var toggle = box.querySelector('[data-search-toggle]'), panel = box.querySelector('.hsearch-panel');
    var input = box.querySelector('[data-search-q]'), list = box.querySelector('[data-search-results]'), status = box.querySelector('[data-search-status]');
    function open(on) {
      panel.hidden = !on; toggle.setAttribute('aria-expanded', on ? 'true' : 'false'); box.classList.toggle('is-open', on);
      if (on) { load(); input.focus(); } else { list.innerHTML = ''; }
    }
    toggle.addEventListener('click', function (e) { e.preventDefault(); open(panel.hidden); });
    input.addEventListener('input', function () {
      var q = input.value.trim();
      if (q.length < 2) { list.innerHTML = ''; status.textContent = ''; return; }
      load().then(function () {
        var r = find(q).slice(0, 7); list.innerHTML = '';
        r.forEach(function (e) { list.appendChild(item(e)); });
        status.textContent = r.length ? r.length + ' results' : 'No results';
        if (!r.length) { var li = document.createElement('li'); li.className = 'hsearch-none'; li.textContent = 'No matches. Press Enter to search all pages.'; list.appendChild(li); }
      });
    });
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { open(false); toggle.focus(); } });
    document.addEventListener('click', function (e) { if (!panel.hidden && !box.contains(e.target)) open(false); });
  }
  // search page
  var pg = document.querySelector('[data-search-page]');
  if (pg) {
    var q = new URLSearchParams(location.search).get('q') || '';
    var inp = pg.querySelector('input'); inp.value = q;
    var out = document.querySelector('[data-search-list]'), count = document.querySelector('[data-search-count]');
    if (q) load().then(function () {
      var r = find(q);
      count.textContent = r.length ? r.length + ' result' + (r.length === 1 ? '' : 's') + ' for “' + q + '”' : 'No results for “' + q + '”. Try a product name or a material, such as silicone or PFA.';
      r.forEach(function (e) { out.appendChild(item(e)); });
    }).catch(function () { count.textContent = 'Search is not available right now.'; });
  }
})();

/* Garba video: nothing loads until the visitor presses play; the video opens in a dialog with sound.
   Three versions (1080p, 720p, 480p): phones and weak connections start smaller, and if playback
   stalls the player steps down to the next version and carries on from the same moment. */
(function () {
  var btn = document.querySelector('[data-video-open]'), dlg = document.querySelector('[data-video-modal]');
  if (!btn || !dlg) return;
  var video = dlg.querySelector('video'), closeBtn = dlg.querySelector('[data-video-close]');
  var status = dlg.querySelector('.vmodal-status'), msg = dlg.querySelector('.vmsg');
  var canDialog = typeof dlg.showModal === 'function';
  var tiers = [btn.getAttribute('data-video-open'), btn.getAttribute('data-video-720'), btn.getAttribute('data-video-480')].filter(Boolean);
  var tier = 0, stallT = 0, started = false;
  function startTier() {
    var c = navigator.connection || {}, et = c.effectiveType || '';
    if (c.saveData || /^(slow-2g|2g|3g)$/.test(et) || (c.downlink && c.downlink < 2)) return tiers.length - 1;
    var px = Math.max(window.innerWidth, window.innerHeight) * (window.devicePixelRatio || 1);
    if (window.innerWidth <= 900 || px < 1700 || (c.downlink && c.downlink < 6)) return Math.min(1, tiers.length - 1);
    return 0;
  }
  function setStatus(state, text) {
    dlg.classList.toggle('is-buffering', state === 'buffering');
    dlg.classList.toggle('is-error', state === 'error');
    msg.textContent = text || '';
  }
  function use(k, at) {
    tier = k; video.src = tiers[k];
    if (at) video.addEventListener('loadedmetadata', function f() { video.removeEventListener('loadedmetadata', f); try { video.currentTime = at; } catch (e) {} });
    var p = video.play(); if (p && p.catch) p.catch(function () {});
  }
  function stepDown() {
    if (tier < tiers.length - 1) { use(tier + 1, video.currentTime || 0); armStall(); return true; }
    return false;
  }
  var waitSince = 0;
  function armStall() {
    clearTimeout(stallT);
    if (!waitSince) waitSince = Date.now();
    stallT = setTimeout(function () {
      if (!dlg.hasAttribute('open') || (!video.paused && video.readyState >= 3)) return;
      if (stepDown()) return;
      if (Date.now() - waitSince < 25000) { setStatus('buffering', 'Slow connection. The video is still loading…'); armStall(); }
      else setStatus('error', 'The video is taking a long time to load. Check your connection, or try again.');
    }, started ? 6000 : 4000);
  }
  video.addEventListener('waiting', function () { if (dlg.hasAttribute('open')) { setStatus('buffering'); armStall(); } });
  video.addEventListener('playing', function () { started = true; waitSince = 0; clearTimeout(stallT); setStatus(''); });
  video.addEventListener('canplay', function () { if (!video.paused) setStatus(''); });
  video.addEventListener('error', function () { if (dlg.hasAttribute('open') && video.getAttribute('src') && !stepDown()) setStatus('error', 'The video could not load. Check your connection, or try again.'); });
  status.addEventListener('click', function () { if (dlg.classList.contains('is-error')) { waitSince = 0; setStatus('buffering'); use(tiers.length - 1, video.currentTime || 0); armStall(); } });
  function open() {
    started = false; waitSince = 0; setStatus('buffering');
    if (canDialog) dlg.showModal(); else { dlg.setAttribute('open', ''); dlg.classList.add('is-fallback'); }
    document.documentElement.classList.add('modal-open');
    closeBtn.focus();
    use(startTier()); armStall();
  }
  function close() {
    clearTimeout(stallT); setStatus('');
    video.pause(); video.currentTime = 0; video.removeAttribute('src'); video.load();
    if (canDialog && dlg.open) dlg.close(); else { dlg.removeAttribute('open'); dlg.classList.remove('is-fallback'); }
    document.documentElement.classList.remove('modal-open');
    btn.focus();
  }
  btn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dlg.hasAttribute('open')) close(); });
})();

(function () {
  /* Solutions page: sticky section nav, tubing cross-section steps, flow-path hotspots, tubing sketch, hero parallax */
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hdr = document.querySelector('.site-header');
  function setHdr() { if (hdr) root.style.setProperty('--hdr', Math.round(hdr.getBoundingClientRect().height) + 'px'); }
  setHdr();
  if (hdr && 'ResizeObserver' in window) new ResizeObserver(setHdr).observe(hdr);

  var nav = document.querySelector('[data-s2-nav]');
  if (nav) {
    var links = Array.prototype.slice.call(nav.querySelectorAll('[data-s2-link]'));
    var targets = links.map(function (a) { return document.getElementById(a.getAttribute('data-s2-link')); });
    var bar = nav.querySelector('[data-s2-bar]');
    var first = targets[0], ticking = false;
    function update() {
      ticking = false;
      var y = window.scrollY + (hdr ? hdr.offsetHeight : 0) + nav.offsetHeight + 40;
      var on = -1;
      targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top + window.scrollY <= y) on = i; });
      links.forEach(function (a, i) { a.classList.toggle('is-on', i === on); if (i === on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      if (bar && first) {
        var start = first.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.3;
        var end = document.documentElement.scrollHeight - window.innerHeight;
        var p = Math.min(1, Math.max(0, (window.scrollY - start) / Math.max(1, end - start)));
        bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      }
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  var stage = document.querySelector('[data-tube-stage]');
  if (stage) {
    /* The tube plays every step in order, even when the page is scrolled quickly:
       the scroll position sets the target step, and the stage walks to it one step at a time. */
    var steps = Array.prototype.slice.call(document.querySelectorAll('[data-tube-step]'));
    var shown = 1, target = 1, timer = null, last = 0;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    function dwell() { return reduce.matches ? 80 : 450; }   /* minimum time each step stays on screen */
    function walk() {
      timer = null;
      if (shown === target) { stage.classList.remove('is-catching'); return; }
      shown += target > shown ? 1 : -1;
      last = Date.now();
      stage.classList.toggle('is-catching', shown !== target);
      stage.setAttribute('data-step', String(shown));
      schedule();
    }
    function schedule() {
      if (timer || shown === target) { if (shown === target) stage.classList.remove('is-catching'); return; }
      if (Math.abs(target - shown) > 1) stage.classList.add('is-catching');
      timer = setTimeout(walk, Math.max(0, last + dwell() - Date.now()));
    }
    function pick() {
      var line = window.innerHeight * (window.matchMedia('(max-width: 900px)').matches ? 0.62 : 0.5);
      var n = 1;
      steps.forEach(function (s, i) { if (s.getBoundingClientRect().top <= line) n = i + 1; });
      if (n !== target) {
        target = n;
        steps.forEach(function (s, i) { s.classList.toggle('is-on', i + 1 === n); });
        schedule();
      }
    }
    var tick = false;
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(function () { tick = false; pick(); }); } }, { passive: true });
    window.addEventListener('resize', pick);
    stage.setAttribute('data-step', '1');
    if (steps[0]) steps[0].classList.add('is-on');
    pick();
  }

  var flow = document.querySelector('[data-flow-root]');
  if (flow) {
    var dots = Array.prototype.slice.call(flow.querySelectorAll('[data-flow]'));
    dots.forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-flow');
        dots.forEach(function (d) { d.setAttribute('aria-pressed', d === b ? 'true' : 'false'); });
        flow.querySelectorAll('[data-flow-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-flow-panel') !== id; });
        flow.querySelectorAll('[data-fl-num]').forEach(function (g) { g.classList.toggle('is-on', g.getAttribute('data-fl-num') === id); });
      });
    });
    var first = flow.querySelector('[data-fl-num]'); if (first) first.classList.add('is-on');
  }

  var bld = document.querySelector('[data-builder]');
  if (bld) {
    var draw = bld.querySelector('[data-bld-draw]'), sum = bld.querySelector('[data-bld-sum]');
    var inp = {}; bld.querySelectorAll('[data-bld]').forEach(function (i) { inp[i.getAttribute('data-bld')] = i; });
    var out = {}; bld.querySelectorAll('[data-bld-out]').forEach(function (o) { out[o.getAttribute('data-bld-out')] = o; });
    var NS = 'http://www.w3.org/2000/svg';
    function el(tag, attrs, text) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); if (text) n.textContent = text; draw.appendChild(n); return n; }
    function fmt(v) { return (Math.round(v * 10) / 10).toString(); }
    function state() {
      var id = +inp.id.value, wall = +inp.wall.value, len = +inp.len.value, od = id + 2 * wall;
      return { id: id, wall: wall, len: len, od: od, ok: od <= 35 && od >= 5 };
    }
    function render() {
      var s = state();
      out.id.textContent = fmt(s.id) + ' mm'; out.wall.textContent = fmt(s.wall) + ' mm'; out.len.textContent = fmt(s.len) + ' m';
      while (draw.firstChild) draw.removeChild(draw.firstChild);
      var k = 210 / 37, R = s.od / 2 * k, r = s.id / 2 * k, cx = 120, cy = 124;
      el('circle', { cx: cx, cy: cy, r: R, fill: '#cfe3ea' });
      el('circle', { cx: cx, cy: cy, r: r, fill: '#0b2236', stroke: '#22c1c4', 'stroke-width': 2 });
      el('line', { x1: cx - r, y1: cy, x2: cx + r, y2: cy, stroke: '#fff', 'stroke-width': 1.2 });
      el('text', { x: cx, y: Math.max(14, cy - R - 10), 'text-anchor': 'middle', fill: '#22c1c4' }, 'ID ' + fmt(s.id) + ' mm');
      el('text', { x: cx, y: Math.min(256, cy + R + 22), 'text-anchor': 'middle', fill: '#e0c58f' }, 'OD ' + fmt(s.od) + ' mm');
      var L = 120 + Math.min(1, s.len / 30) * 140, top = cy - R * 0.5, h = R;
      el('rect', { x: 250, y: top, width: L, height: h, rx: 4, fill: '#cfe3ea', opacity: .9 });
      el('rect', { x: 250, y: cy - r * 0.5, width: L, height: r, fill: '#16405f', opacity: .55 });
      el('line', { x1: 250, y1: top + h + 18, x2: 250 + L, y2: top + h + 18, stroke: '#22c1c4', 'stroke-width': 1.2 });
      el('text', { x: 250 + L / 2, y: top + h + 36, 'text-anchor': 'middle', fill: '#22c1c4' }, 'Cut length ' + fmt(s.len) + ' m');
      el('text', { x: 250, y: top - 10 }, 'Wall ' + fmt(s.wall) + ' mm');
      sum.innerHTML = 'Tubing <b>' + fmt(s.id) + ' mm ID × ' + fmt(s.od) + ' mm OD</b>, wall ' + fmt(s.wall) + ' mm, cut to ' + fmt(s.len) + ' m.' +
        (s.ok ? '' : ' <span class="bld-warn">This is outside our standard 5 to 35 mm outside diameter; ask us about it.</span>');
    }
    Object.keys(inp).forEach(function (k) { inp[k].addEventListener('input', render); });
    render();
    var use = bld.querySelector('[data-bld-use]');
    if (use) use.addEventListener('click', function () {
      var f = document.getElementById('inquiry-form'); if (!f) return;
      var s = state(), m = f.elements['message'], sel = f.elements['interest'];
      var line = 'Custom SynSil tubing: ' + fmt(s.id) + ' mm ID, ' + fmt(s.wall) + ' mm wall (' + fmt(s.od) + ' mm OD), cut length ' + fmt(s.len) + ' m.';
      if (m && m.value.indexOf(line) === -1) m.value = (m.value ? m.value.replace(/\s+$/, '') + '\n' : '') + line + '\n';
      if (sel && !sel.value) sel.value = 'custom';
    });
  }

  var arts = Array.prototype.slice.call(document.querySelectorAll('[data-par]'));
  if (arts.length) {
    var pt = false;
    function par() {
      pt = false;
      if (reduce.matches || root.getAttribute('data-motion') === 'paused') { arts.forEach(function (a) { a.style.transform = ''; }); return; }
      var y = window.scrollY; if (y > window.innerHeight * 1.2) return;
      arts.forEach(function (a) { a.style.transform = 'translate3d(0,' + (y * parseFloat(a.getAttribute('data-par'))).toFixed(1) + 'px,0)'; });
    }
    window.addEventListener('scroll', function () { if (!pt) { pt = true; requestAnimationFrame(par); } }, { passive: true });
  }
})();

/* Fluid path: translucent tube with flowing fluid, bubbles and chevrons; nodes open a glass product card */
(function () {
  var root = document.querySelector('[data-fp]');
  if (!root || !window.HTMLCanvasElement) return;
  var track = root.querySelector('.fp-track'), canvas = root.querySelector('.fp-canvas'), ctx = canvas.getContext('2d');
  if (!ctx) return;
  var links = [].slice.call(root.querySelectorAll('.fp-link')), steps = links.map(function (a) { return a.parentNode; });
  var pop = root.querySelector('.fp-pop'), items = [].slice.call(root.querySelectorAll('.fp-item'));
  var html = document.documentElement;
  var mqMob = window.matchMedia('(max-width: 720px)'), mqRed = window.matchMedia('(prefers-reduced-motion: reduce)');
  var still = function () { return mqRed.matches || html.getAttribute('data-motion') === 'paused'; };
  var stat = document.createElement('canvas'), sx = stat.getContext('2d'), tmp = document.createElement('canvas'), tx = tmp.getContext('2d');
  var dpr = 1, W = 0, H = 0, X = [], Y = [], NX = [], NY = [], TX = [], TY = [], N = 0, STEP = 1.5, L = 0, nodeS = [], nodeC = [], nodeR = 30, tw = 34, wi = 22, mob = false;
  var sel = 0, lit = 0, litFrom = 0, litTo = 0, litT0 = -1, LIT_MS = 1200, parts = [], phase = 0, rot = 0, clock = 0, last = 0, running = false, inView = false, raf = 0, built = false;
  var pumpI = steps.findIndex ? steps.findIndex(function (li) { return li.getAttribute('data-art') === 'pump'; }) : 1;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function centres() {
    return links.map(function (a) { var n = a.querySelector('.fp-node'); return [n.offsetLeft + n.offsetWidth / 2, n.offsetTop + n.offsetHeight / 2]; });
  }
  /* centripetal Catmull-Rom through the key points, then resampled at an even arc step */
  function spline(pts) {
    var out = [], i, t, n = pts.length;
    function tj(ti, a, b) { var d = Math.hypot(b[0] - a[0], b[1] - a[1]); return ti + Math.sqrt(d || 1e-3); }
    for (i = 0; i < n - 1; i++) {
      var p0 = pts[i - 1] || [2 * pts[i][0] - pts[i + 1][0], 2 * pts[i][1] - pts[i + 1][1]], p1 = pts[i], p2 = pts[i + 1];
      var p3 = pts[i + 2] || [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
      var t0 = 0, t1 = tj(t0, p0, p1), t2 = tj(t1, p1, p2), t3 = tj(t2, p2, p3);
      var segs = Math.max(8, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2));
      for (var k = 0; k < segs; k++) {
        t = t1 + (t2 - t1) * k / segs;
        var pt = [0, 0];
        for (var c = 0; c < 2; c++) {
          var a1 = (t1 - t) / (t1 - t0) * p0[c] + (t - t0) / (t1 - t0) * p1[c];
          var a2 = (t2 - t) / (t2 - t1) * p1[c] + (t - t1) / (t2 - t1) * p2[c];
          var a3 = (t3 - t) / (t3 - t2) * p2[c] + (t - t2) / (t3 - t2) * p3[c];
          var b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2;
          var b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3;
          pt[c] = (t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2;
        }
        out.push(pt);
      }
    }
    out.push(pts[n - 1]);
    /* resample */
    X = []; Y = []; var acc = 0, target = 0, j;
    X.push(out[0][0]); Y.push(out[0][1]);
    for (j = 1; j < out.length; j++) {
      var dx = out[j][0] - out[j - 1][0], dy = out[j][1] - out[j - 1][1], d = Math.hypot(dx, dy);
      while (acc + d >= target + STEP) { target += STEP; var f = (target - acc) / d; X.push(out[j - 1][0] + dx * f); Y.push(out[j - 1][1] + dy * f); }
      acc += d;
    }
    N = X.length; L = (N - 1) * STEP; TX = []; TY = []; NX = []; NY = [];
    var lx = -0.42, ly = -0.91;
    for (j = 0; j < N; j++) {
      var a = Math.max(0, j - 2), b = Math.min(N - 1, j + 2), ex = X[b] - X[a], ey = Y[b] - Y[a], m = Math.hypot(ex, ey) || 1;
      ex /= m; ey /= m; TX.push(ex); TY.push(ey);
      var nx = -ey, ny = ex; if (nx * lx + ny * ly < 0) { nx = -nx; ny = -ny; }
      NX.push(nx); NY.push(ny);
    }
  }
  function along(g, off, from, to) {
    from = clamp(Math.round(from), 0, N - 1); to = clamp(Math.round(to), 0, N - 1);
    g.beginPath(); g.moveTo(X[from] + NX[from] * off, Y[from] + NY[from] * off);
    for (var i = from + 1; i <= to; i++) g.lineTo(X[i] + NX[i] * off, Y[i] + NY[i] * off);
  }
  function stroke(g, off, w, style, from, to) {
    along(g, off, from == null ? 0 : from, to == null ? N - 1 : to);
    g.lineWidth = w; g.strokeStyle = style; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
  }
  function ring(outer, inner, style) {
    tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, tmp.width, tmp.height); tx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tx.globalCompositeOperation = 'source-over'; stroke(tx, 0, outer, style);
    tx.globalCompositeOperation = 'destination-out'; stroke(tx, 0, inner, '#000');
    tx.globalCompositeOperation = 'source-over';
    sx.setTransform(1, 0, 0, 1, 0, 0); sx.drawImage(tmp, 0, 0); sx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function paintStatic() {
    sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, stat.width, stat.height); sx.setTransform(dpr, 0, 0, dpr, 0, 0);
    /* soft cast shadow (drawn off-canvas so only the shadow lands) */
    sx.save(); sx.shadowColor = 'rgba(0,8,18,.6)'; sx.shadowBlur = 16 * dpr; sx.shadowOffsetX = 4000 * dpr + (mob ? 7 : 0) * dpr; sx.shadowOffsetY = (mob ? 4 : 13) * dpr;
    sx.translate(-4000, 0); stroke(sx, 0, tw * .92, 'rgba(0,8,18,.9)'); sx.restore();
    /* fluid core: concentric strokes give a rounded cross-section that follows the bends */
    stroke(sx, 0, wi, 'rgba(6,52,98,.62)');
    stroke(sx, 0, wi * .8, 'rgba(14,104,164,.42)');
    stroke(sx, 0, wi * .56, 'rgba(36,160,206,.34)');
    stroke(sx, 0, wi * .3, 'rgba(120,218,238,.26)');
    stroke(sx, wi * .24, 1.1, 'rgba(255,255,255,.32)');
    /* silicone wall: milky band, crisp outer rims, a faint inner bore line */
    ring(tw, wi, 'rgba(214,240,250,.17)');
    ring(tw, tw - 3.2, 'rgba(226,249,255,.6)');
    ring(wi + 1.8, wi, 'rgba(226,249,255,.3)');
    /* light: a sharp specular line on the lit side, a soft sheen and a cool caustic underneath */
    sx.save(); sx.shadowColor = 'rgba(255,255,255,.9)'; sx.shadowBlur = 5 * dpr; stroke(sx, tw * .4, Math.max(1.4, tw * .065), 'rgba(255,255,255,.82)'); sx.restore();
    stroke(sx, tw * .22, tw * .2, 'rgba(255,255,255,.07)');
    stroke(sx, -tw * .38, 1.2, 'rgba(127,224,225,.5)');
  }
  function seed() {
    parts = []; var count = Math.round(L / (mob ? 12 : 14));
    for (var i = 0; i < count; i++) {
      var big = Math.random() < .42, u = (Math.random() * 2 - 1); u = Math.sign(u) * Math.pow(Math.abs(u), .8);
      parts.push({ s: Math.random() * L, u: u, r: big ? (mob ? 1.2 : 1.5) + Math.pow(Math.random(), 2) * (mob ? 1.8 : 2.4) : .55 + Math.random() * .6, b: big, k: .82 + Math.random() * .36, w: 1 + Math.random() * 2, p: Math.random() * 6.3 });
    }
  }
  function build() {
    var w = track.clientWidth, h = track.clientHeight; if (!w || !h) return;
    mob = mqMob.matches; dpr = Math.min(window.devicePixelRatio || 1, 2); W = w; H = h;
    [canvas, stat, tmp].forEach(function (c) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); });
    tw = parseFloat(getComputedStyle(root).getPropertyValue('--tube')) || 34; wi = tw * .64;
    nodeC = centres(); nodeR = links[0].querySelector('.fp-node').offsetWidth / 2;
    var pts = [], A = mob ? 7 : Math.min(24, nodeR * .62), i, sgn = 1;
    if (!mob) {
      var y0 = nodeC[0][1];
      pts.push([-30, y0]); pts.push([nodeC[0][0] * .5, y0 - A * .8]);
      for (i = 0; i < nodeC.length; i++) {
        pts.push(nodeC[i]);
        if (i < nodeC.length - 1) { pts.push([(nodeC[i][0] + nodeC[i + 1][0]) / 2, (nodeC[i][1] + nodeC[i + 1][1]) / 2 + A * sgn]); sgn = -sgn; }
      }
      var xe = nodeC[nodeC.length - 1][0]; pts.push([(xe + w) / 2, y0 + A * sgn * .8]); pts.push([w + 30, y0]);
    } else {
      var x0 = nodeC[0][0];
      pts.push([x0, -20]);
      for (i = 0; i < nodeC.length; i++) {
        pts.push(nodeC[i]);
        if (i < nodeC.length - 1) { pts.push([x0 + A * sgn, (nodeC[i][1] + nodeC[i + 1][1]) / 2]); sgn = -sgn; }
      }
      pts.push([x0, h + 20]);
    }
    var oldL = L;
    spline(pts);
    nodeS = nodeC.map(function (c) { var best = 0, bd = 1e9; for (var j = 0; j < N; j++) { var d = (X[j] - c[0]) * (X[j] - c[0]) + (Y[j] - c[1]) * (Y[j] - c[1]); if (d < bd) { bd = d; best = j; } } return best * STEP; });
    if (!built || Math.abs(oldL - L) > 40) seed(); else parts.forEach(function (p) { p.s = p.s / (oldL || L) * L; });
    if (litT0 < 0) { lit = litTo = built ? nodeS[sel] : lit; } else { litTo = nodeS[sel]; }
    built = true;
    paintStatic(); draw();
  }
  function idx(s) { return clamp(Math.round(s / STEP), 0, N - 1); }
  function pumpDrive() { return .5 + .5 * Math.pow(.5 + .5 * Math.sin(clock * 5.2), 1.6); }
  function draw() {
    if (!N) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(stat, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var i, fadeE = mob ? 20 : 50;
    /* the fluid that has reached the selected step glows */
    if (lit > 1) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.save(); ctx.shadowColor = 'rgba(34,193,196,.9)'; ctx.shadowBlur = 14 * dpr; stroke(ctx, 0, wi * .7, 'rgba(34,193,196,.2)', 0, idx(lit)); ctx.restore();
      stroke(ctx, 0, wi * .34, 'rgba(160,240,245,.2)', 0, idx(lit));
      ctx.globalCompositeOperation = 'source-over';
    }
    /* laminar streaks: centre lane faster than the lanes near the wall */
    ctx.globalCompositeOperation = 'lighter';
    var lanes = [[-.5, .62, [10, 38]], [0, 1, [22, 44]], [.5, .62, [12, 40]]];
    for (i = 0; i < lanes.length; i++) {
      ctx.setLineDash(lanes[i][2]); ctx.lineDashOffset = -phase * lanes[i][1];
      stroke(ctx, lanes[i][0] * wi * .5, i === 1 ? 1.8 : 1.1, i === 1 ? 'rgba(220,252,255,.24)' : 'rgba(200,245,255,.16)');
    }
    ctx.setLineDash([]); ctx.globalCompositeOperation = 'source-over';
    /* direction chevrons */
    var gap = mob ? 70 : 96, a = wi * .17, off = (phase * .55) % gap;
    ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var s = off; s < L; s += gap) {
      var near = false; for (i = 0; i < nodeS.length; i++) if (Math.abs(s - nodeS[i]) < nodeR + 10) near = true;
      if (near) continue;
      var k = idx(s), al = clamp(Math.min(s, L - s) / fadeE, 0, 1) * (s < lit ? .62 : .34);
      ctx.save(); ctx.translate(X[k], Y[k]); ctx.rotate(Math.atan2(TY[k], TX[k]));
      ctx.strokeStyle = 'rgba(255,255,255,' + al.toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(-a * .9, -a * 1.15); ctx.lineTo(a * .5, 0); ctx.lineTo(-a * .9, a * 1.15); ctx.stroke();
      ctx.restore();
    }
    /* bubbles and suspended particles */
    for (i = 0; i < parts.length; i++) {
      var p = parts[i], j = idx(p.s), room = wi * .5 - p.r - 1.2, lat = p.u * room + Math.sin(clock * p.w + p.p) * .7;
      var x = X[j] + NX[j] * lat, y = Y[j] + NY[j] * lat, fa = clamp(Math.min(p.s, L - p.s) / fadeE, 0, 1);
      if (fa <= 0) continue;
      if (p.b) {
        ctx.globalAlpha = fa;
        ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.2832); ctx.fillStyle = 'rgba(225,250,255,.12)'; ctx.fill();
        ctx.lineWidth = .8; ctx.strokeStyle = 'rgba(235,252,255,.78)'; ctx.stroke();
        ctx.beginPath(); ctx.arc(x - p.r * .36, y - p.r * .36, Math.max(.45, p.r * .3), 0, 6.2832); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill();
      } else {
        ctx.globalAlpha = fa * .6; ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.2832); ctx.fillStyle = '#c4f4fa'; ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    /* peristaltic rollers turning round the pump step */
    if (pumpI >= 0 && nodeC[pumpI]) {
      var c = nodeC[pumpI], R = nodeR + (mob ? 8 : 11), rr = mob ? 4 : 5.2;
      ctx.beginPath(); ctx.arc(c[0], c[1], R, 0, 6.2832); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(201,238,240,.22)'; ctx.stroke();
      for (i = 0; i < 3; i++) {
        var ang = rot + i * 2.0944, rx = c[0] + Math.cos(ang) * R, ry = c[1] + Math.sin(ang) * R;
        var gr = ctx.createRadialGradient(rx - rr * .35, ry - rr * .4, rr * .1, rx, ry, rr);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(.45, '#cfdbe3'); gr.addColorStop(1, '#5d7182');
        ctx.beginPath(); ctx.arc(rx, ry, rr, 0, 6.2832); ctx.fillStyle = gr; ctx.fill();
        ctx.lineWidth = .8; ctx.strokeStyle = 'rgba(8,24,40,.6)'; ctx.stroke();
      }
    }
    /* travelling pulse head */
    if (litT0 >= 0) {
      var h = idx(lit), hx = X[h], hy = Y[h], rg = ctx.createRadialGradient(hx, hy, 0, hx, hy, wi * 1.9);
      rg.addColorStop(0, 'rgba(255,255,255,.95)'); rg.addColorStop(.25, 'rgba(160,245,250,.7)'); rg.addColorStop(1, 'rgba(34,193,196,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(hx, hy, wi * 1.9, 0, 6.2832); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    }
  }
  function tick(now) {
    if (!running) return;
    var dt = Math.min(.05, (now - (last || now)) / 1000); last = now; clock += dt;
    var drive = pumpDrive(), v = mob ? 40 : 54;
    phase += dt * v * drive; rot += dt * 2.4 * drive;
    for (var i = 0; i < parts.length; i++) { var p = parts[i]; p.s += dt * v * drive * p.k * (1.08 - .78 * p.u * p.u); if (p.s > L) p.s -= L; }
    if (litT0 >= 0) {
      var t = clamp((now - litT0) / LIT_MS, 0, 1), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      lit = litFrom + (litTo - litFrom) * e; if (t >= 1) { litT0 = -1; lit = litTo; }
    }
    draw();
    raf = requestAnimationFrame(tick);
  }
  function sync() {
    var go = inView && !document.hidden && !still() && built;
    if (go && !running) { running = true; last = 0; raf = requestAnimationFrame(tick); }
    else if (!go && running) { running = false; cancelAnimationFrame(raf); }
    if (!go && built) { if (litT0 >= 0) { litT0 = -1; lit = litTo; } draw(); }
  }
  function place() {
    if (mqMob.matches) {
      if (pop.parentNode !== steps[sel]) steps[sel].appendChild(pop);
      pop.style.removeProperty('--cx'); pop.style.removeProperty('--sx');
      return;
    }
    if (pop.parentNode !== root) root.appendChild(pop);
    var n = links[sel].querySelector('.fp-node'), x = n.offsetLeft + n.offsetWidth / 2, pw = pop.offsetWidth, rw = root.clientWidth;
    var cx = clamp(x - pw / 2, 0, Math.max(0, rw - pw));
    pop.style.setProperty('--cx', cx + 'px'); pop.style.setProperty('--sx', clamp(x - cx, 28, pw - 28) + 'px');
  }
  function select(i, pulse) {
    sel = i;
    steps.forEach(function (li, k) { li.classList.toggle('is-on', k === i); links[k].setAttribute('aria-expanded', k === i ? 'true' : 'false'); });
    items.forEach(function (it, k) {
      var on = k === i, cta = it.querySelector('.fp-cta');
      it.classList.toggle('is-on', on);
      if (on) { it.removeAttribute('aria-hidden'); cta.removeAttribute('tabindex'); } else { it.setAttribute('aria-hidden', 'true'); cta.setAttribute('tabindex', '-1'); }
    });
    place();
    if (mqMob.matches) build();
    litFrom = lit; litTo = nodeS[i] || 0;
    if (pulse && running) litT0 = performance.now(); else { litT0 = -1; lit = litTo; draw(); }
  }
  links.forEach(function (a, i) {
    a.setAttribute('aria-controls', 'fp-item-' + i); a.setAttribute('aria-expanded', 'false');
    a.addEventListener('click', function (e) {
      if (sel === i && steps[i].classList.contains('is-on')) return;
      e.preventDefault(); select(i, true);
    });
    a.addEventListener('keydown', function (e) {
      var k = e.key, j = -1;
      if (k === 'ArrowRight' || k === 'ArrowDown') j = Math.min(links.length - 1, i + 1);
      else if (k === 'ArrowLeft' || k === 'ArrowUp') j = Math.max(0, i - 1);
      else if (k === 'Home') j = 0; else if (k === 'End') j = links.length - 1;
      if (j < 0) return;
      e.preventDefault(); links[j].focus(); select(j, true);
    });
  });
  var firstView = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      inView = en[0].isIntersecting; sync();
      if (inView && firstView) { firstView = false; lit = 0; select(sel, true); }
    }, { rootMargin: '80px 0px' }).observe(root);
  } else { inView = true; }
  document.addEventListener('visibilitychange', sync);
  new MutationObserver(sync).observe(html, { attributes: true, attributeFilter: ['data-motion'] });
  if (mqRed.addEventListener) mqRed.addEventListener('change', sync);
  var rq = 0, relayout = function () { cancelAnimationFrame(rq); rq = requestAnimationFrame(function () { place(); build(); }); };
  if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(track); else window.addEventListener('resize', relayout);
  if (mqMob.addEventListener) mqMob.addEventListener('change', relayout);
  steps[0].classList.add('is-on'); links[0].setAttribute('aria-expanded', 'true');
  place(); build(); sync();
})();

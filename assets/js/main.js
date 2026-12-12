/* Samuele Macauda — animazioni e interazioni del sito (nessuna libreria esterna) */
(() => {
  'use strict';
  const d = document;
  const root = d.documentElement;
  const body = d.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, c = d) => c.querySelector(s);
  const $$ = (s, c = d) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const store = {
    get: (k, s = sessionStorage) => { try { return s.getItem(k); } catch (e) { return null; } },
    set: (k, v, s = sessionStorage) => { try { s.setItem(k, v); } catch (e) { /* niente */ } },
    del: (k, s = sessionStorage) => { try { s.removeItem(k); } catch (e) { /* niente */ } },
  };

  /* ---------- Testo diviso in lettere ---------- */
  const splits = $$('[data-split]');
  splits.forEach((el) => {
    el.setAttribute('aria-label', $$('.split-line', el).map((l) => l.textContent.trim()).join(' '));
    $$('.split-line', el).forEach((line) => {
      const text = line.textContent;
      line.textContent = '';
      line.setAttribute('aria-hidden', 'true');
      let i = 0;
      for (const ch of text) {
        const s = d.createElement('span');
        s.className = 'split-char';
        s.style.setProperty('--i', i++);
        s.textContent = ch === ' ' ? ' ' : ch;
        line.appendChild(s);
      }
    });
  });

  /* titoli giganti: se una riga non entra nella colonna, il carattere si riduce */
  const fitHeadings = () => {
    splits.forEach((el) => {
      el.style.fontSize = '';
      const lines = $$('.split-line', el);
      if (!el.clientWidth || !lines.length) return;
      const ratio = Math.max(...lines.map((l) => l.scrollWidth / (l.clientWidth || 1)));
      if (ratio > 1) el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) / ratio * 0.97).toFixed(1) + 'px';
    });
  };
  fitHeadings();
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitHeadings);
  let fitTimer;
  addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitHeadings, 120); });

  /* ---------- Parole che si accendono scorrendo ---------- */
  const wordBlocks = $$('[data-words]').map((el) => {
    el.classList.add('words');
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = d.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(d.createTextNode(part)); return; }
            const w = d.createElement('span'); w.className = 'w'; w.textContent = part; frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return { el, words: $$('.w', el) };
  });

  /* ---------- Loader e passaggio tra pagine ---------- */
  const loader = $('.loader');
  const curtain = $('.page-curtain');
  let startDelay = 0;
  if (loader && !root.classList.contains('no-loader') && !reduce) {
    startDelay = 1250;
    body.classList.add('is-locked');
    setTimeout(() => {
      loader.classList.add('is-done');
      body.classList.remove('is-locked');
      store.set('sm-visto', '1');
    }, 1150);
    setTimeout(() => loader.remove(), 2400);
  } else if (loader) {
    loader.remove();
    store.set('sm-visto', '1');
  }
  if (curtain && root.classList.contains('in-transizione')) {
    curtain.classList.add('is-entering');
    root.classList.remove('in-transizione');
    store.del('sm-transizione');
    startDelay = Math.max(startDelay, 350);
    setTimeout(() => curtain.classList.remove('is-entering'), 1000);
  }
  d.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || !curtain || reduce) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === '_blank' || a.hasAttribute('download') || a.hasAttribute('data-lightbox')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.protocol.indexOf('http') !== 0) return;
    if (url.pathname === location.pathname && url.hash) return;
    e.preventDefault();
    store.set('sm-transizione', '1');
    curtain.classList.remove('is-entering');
    curtain.classList.add('is-leaving');
    setTimeout(() => { location.href = url.href; }, 620);
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted && curtain) { curtain.classList.remove('is-leaving', 'is-entering'); store.del('sm-transizione'); }
  });

  /* ---------- Comparsa degli elementi ---------- */
  const reveal = (el) => {
    el.classList.add('is-in');
    if (el.hasAttribute('data-split')) {
      // a lettere arrivate il riquadro che le nascondeva non ritaglia più (corsivo, puntini, accenti)
      setTimeout(() => el.classList.add('is-done'), reduce ? 0 : 1500 + el.querySelectorAll('.split-char').length * 28);
    }
  };
  const startReveals = () => {
    const targets = $$('[data-reveal], .reveal-img, .rule, [data-split]');
    if (!('IntersectionObserver' in window) || reduce) { targets.forEach(reveal); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { reveal(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    targets.forEach((t) => io.observe(t));
  };
  setTimeout(startReveals, startDelay);

  /* ---------- Header e menu ---------- */
  const header = $('.site-header');
  const burger = $('.burger');
  let lastY = scrollY;
  const setMenu = (open) => {
    body.classList.toggle('menu-open', open);
    body.classList.toggle('is-locked', open);
    if (burger) {
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Chiudi il menu' : 'Apri il menu');
    }
    const menu = $('#menu-mobile');
    if (menu) menu.toggleAttribute('inert', !open);
  };
  if (burger) {
    $('#menu-mobile') && $('#menu-mobile').setAttribute('inert', '');
    burger.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains('menu-open')) { setMenu(false); burger.focus(); } });
  }

  /* ---------- Scorrimento: header, parallasse, sezione orizzontale, parole ---------- */
  const parallax = reduce ? [] : $$('[data-parallax]');
  const hs = $('.hscroll');
  let hsTrack, hsBar, hsDist = 0, hsActive = false;
  const setupH = () => {
    if (!hs) return;
    hsTrack = $('.hscroll__track', hs);
    hsBar = $('.hscroll__progress', hs);
    hsActive = !reduce && innerWidth > 900;
    hs.classList.toggle('is-native', !hsActive);
    if (!hsActive) { hs.style.height = ''; hsTrack.style.transform = ''; return; }
    hsDist = Math.max(0, hsTrack.scrollWidth - innerWidth);
    hs.style.height = (innerHeight + hsDist) + 'px';
  };
  const onScroll = () => {
    const y = scrollY;
    const vh = innerHeight;
    if (header) {
      header.classList.toggle('is-scrolled', y > 20);
      if (!body.classList.contains('menu-open')) header.classList.toggle('is-hidden', y > lastY && y > 320);
    }
    lastY = y;
    parallax.forEach((el) => {
      const r = el.parentElement.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      const speed = parseFloat(el.dataset.parallax) || 0.1;
      el.style.transform = `translate3d(0, ${((r.top + r.height / 2 - vh / 2) * -speed).toFixed(1)}px, 0)`;
    });
    if (hsActive) {
      const r = hs.getBoundingClientRect();
      const p = clamp(-r.top / (hs.offsetHeight - vh || 1), 0, 1);
      hsTrack.style.transform = `translate3d(${(-p * hsDist).toFixed(1)}px, 0, 0)`;
      if (hsBar) hsBar.style.setProperty('--p', p.toFixed(3));
    }
    wordBlocks.forEach(({ el, words }) => {
      const r = el.getBoundingClientRect();
      const p = reduce ? 1 : clamp((vh * 0.85 - r.top) / (r.height + vh * 0.3), 0, 1);
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle('on', i < n));
    });
  };
  let ticking = false;
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); }
  }, { passive: true });
  addEventListener('resize', () => { setupH(); onScroll(); });
  addEventListener('load', () => { setupH(); onScroll(); });
  setupH();
  onScroll();

  /* ---------- Cursore "mirino" ----------
     Quattro angoli come il punto di messa a fuoco di una fotocamera: seguono il mouse
     e, sopra foto e link, si allargano e "mettono a fuoco" l'elemento.
     Dietro il movimento resta una scia di pixel; al clic l'otturatore si chiude
     e compaiono per un attimo delle righe di interferenza. */
  if (fine && !reduce) {
    root.classList.add('has-cursor');
    const cv = d.createElement('canvas');
    cv.className = 'cursor-fx';
    cv.setAttribute('aria-hidden', 'true');
    body.appendChild(cv);
    const ctx = cv.getContext('2d');
    const ACC = '214,219,226', FG = '242,239,233';
    const GRID = 10;
    let W = 0, H = 0;
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      wake();
    };
    let mx = -200, my = -200, lx = mx, ly = my, seen = false, down = false;
    let target = null, label = '', lock = 0, last = 0, raf = 0;
    const box = { x: mx, y: my, w: 28, h: 28 };
    const pixels = [], glitch = [];
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

    addEventListener('mousemove', (e) => {
      mx = e.clientX; my = e.clientY;
      if (!seen) { seen = true; lx = mx; ly = my; box.x = mx - 14; box.y = my - 14; }
      const dx = mx - lx, dy = my - ly;
      const n = Math.min(5, Math.floor(Math.hypot(dx, dy) / 16));
      for (let i = 0; i < n; i++) {
        const t = Math.random();
        pixels.push({
          x: Math.round((lx + dx * t + (Math.random() - 0.5) * 22) / GRID) * GRID,
          y: Math.round((ly + dy * t + (Math.random() - 0.5) * 22) / GRID) * GRID,
          s: GRID - 2 - Math.floor(Math.random() * 4),
          life: 0, max: 420 + Math.random() * 520, acc: Math.random() < 0.3,
        });
      }
      if (pixels.length > 140) pixels.splice(0, pixels.length - 140);
      lx = mx; ly = my;
      wake();
    }, { passive: true });
    d.addEventListener('mousedown', () => {
      down = true;
      for (let i = 0; i < 8; i++) {
        glitch.push({ x: mx + (Math.random() - 0.5) * 90, y: my + (Math.random() - 0.5) * 70, w: 24 + Math.random() * 150, h: Math.random() < 0.3 ? 2 : 1, life: 0, max: 180 + Math.random() * 220, acc: Math.random() < 0.5 });
      }
      wake();
    });
    d.addEventListener('mouseup', () => { down = false; wake(); });
    d.documentElement.addEventListener('mouseleave', () => { seen = false; wake(); });
    d.addEventListener('mouseover', (e) => {
      const v = e.target.closest('[data-cursor]');
      const l = v || e.target.closest('a, button, label, [role="button"], input, textarea');
      if (l !== target) lock = 0;
      target = l;
      label = v ? v.dataset.cursor : '';
      wake();
    });
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', resize);
    resize();

    const corners = (x, y, w, h, len, color, lw) => {
      ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath();
      ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
      ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len);
      ctx.moveTo(x + w, y + h - len); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - len, y + h);
      ctx.moveTo(x + len, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - len);
      ctx.stroke();
    };

    function frame(now) {
      const dt = Math.min(48, now - last); last = now;
      ctx.clearRect(0, 0, W, H);

      // scia di pixel
      for (let i = pixels.length - 1; i >= 0; i--) {
        const p = pixels[i]; p.life += dt;
        const k = p.life / p.max;
        if (k >= 1) { pixels.splice(i, 1); continue; }
        const s = p.s * (1 - k * 0.7);
        ctx.fillStyle = `rgba(${p.acc ? ACC : FG},${((1 - k) * (p.acc ? 0.85 : 0.28)).toFixed(3)})`;
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      }
      // righe di interferenza (clic)
      for (let i = glitch.length - 1; i >= 0; i--) {
        const g = glitch[i]; g.life += dt;
        const k = g.life / g.max;
        if (k >= 1) { glitch.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(${g.acc ? ACC : FG},${((1 - k) * 0.9).toFixed(3)})`;
        ctx.fillRect(g.x - g.w / 2 + Math.sin(now / 18 + i) * 6, g.y, g.w * (1 - k * 0.5), g.h);
      }

      // mirino
      let tx, ty, tw, th;
      const on = target && target.isConnected && seen;
      if (on) {
        const r = target.getBoundingClientRect();
        const pad = label ? 10 : 7;
        tx = r.left - pad; ty = r.top - pad; tw = r.width + pad * 2; th = r.height + pad * 2;
        lock = Math.min(1, lock + dt / 260);
      } else {
        const s = down ? 16 : 30;
        tx = mx - s / 2; ty = my - s / 2; tw = s; th = s;
      }
      if (on && down) { tx += 6; ty += 6; tw -= 12; th -= 12; }
      const ease = 1 - Math.pow(0.78, dt / 16.7);
      box.x += (tx - box.x) * ease; box.y += (ty - box.y) * ease;
      box.w += (tw - box.w) * ease; box.h += (th - box.h) * ease;
      const moving = Math.abs(tx - box.x) + Math.abs(ty - box.y) + Math.abs(tw - box.w) + Math.abs(th - box.h) > 0.4;

      if (seen) {
        const big = box.w > 60;
        const len = big ? Math.min(26, box.w / 4, box.h / 4) : Math.min(9, box.w / 3);
        corners(box.x, box.y, box.w, box.h, len, on && label ? `rgba(${ACC},1)` : `rgba(${FG},0.9)`, big ? 1.5 : 1.25);
        // croce di mira sul punto esatto del mouse
        ctx.strokeStyle = `rgba(${ACC},1)`; ctx.lineWidth = 1; ctx.beginPath();
        ctx.moveTo(mx - 5, my); ctx.lineTo(mx + 5, my); ctx.moveTo(mx, my - 5); ctx.lineTo(mx, my + 5);
        ctx.stroke();
        // etichetta e spia di messa a fuoco
        if (on && label && lock > 0.2) {
          const a = Math.min(1, (lock - 0.2) / 0.5);
          ctx.font = '700 11px Epilogue, system-ui, sans-serif';
          const txt = label.toUpperCase();
          const tw2 = ctx.measureText(txt).width + 14;
          ctx.fillStyle = `rgba(${ACC},${a})`;
          ctx.fillRect(box.x, box.y - 24, tw2, 18);
          ctx.fillStyle = `rgba(10,10,11,${a})`;
          ctx.fillText(txt, box.x + 7, box.y - 11);
          if (Math.floor(now / 420) % 2) { ctx.fillStyle = `rgba(${ACC},${a})`; ctx.fillRect(box.x + box.w - 14, box.y + 8, 6, 6); }
        }
      }
      raf = (pixels.length || glitch.length || moving || (on && label)) ? requestAnimationFrame(frame) : 0;
    }
  }

  /* ---------- Bottoni "magnetici" ---------- */
  if (fine && !reduce) {
    $$('[data-magnetic]').forEach((el) => {
      const k = parseFloat(el.dataset.magnetic) || 0.3;
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * k}px, ${(e.clientY - r.top - r.height / 2) * k}px)`;
      });
      el.addEventListener('mouseleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------- Video della home che segue il mouse ---------- */
  const frame = $('.hero__frame');
  if (frame && fine && !reduce) {
    const hero = $('.hero');
    hero.addEventListener('mousemove', (e) => {
      const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
      frame.style.transform = `rotate(3deg) rotateY(${(x * 14).toFixed(2)}deg) rotateX(${(-y * 12).toFixed(2)}deg)`;
    });
    hero.addEventListener('mouseleave', () => { frame.style.transform = ''; });
  }
  $$('video[data-autoplay]').forEach((v) => {
    if (reduce) { v.removeAttribute('autoplay'); v.pause(); return; }
    const p = v.play(); if (p) p.catch(() => {});
  });

  /* ---------- Immagini che si alternano (data-rotate = millisecondi) ---------- */
  const rotators = $$('[data-rotate]');
  rotators.forEach((r) => {
    const imgs = $$(':scope > img', r);
    if (imgs.length < 2) return;
    let k = 0, t = null;
    const ms = parseInt(r.dataset.rotate, 10) || 2000;
    const step = () => { imgs[k].classList.remove('is-on'); k = (k + 1) % imgs.length; imgs[k].classList.add('is-on'); };
    r._rot = { start: () => { if (!t && !reduce) t = setInterval(step, ms); }, stop: () => { clearInterval(t); t = null; } };
  });
  const autoRot = rotators.filter((r) => r._rot && !r.hasAttribute('data-manual'));
  if ('IntersectionObserver' in window) {
    const rio = new IntersectionObserver((ents) => ents.forEach((en) => en.target._rot[en.isIntersecting ? 'start' : 'stop']()), { threshold: 0.2 });
    autoRot.forEach((r) => rio.observe(r));
  } else autoRot.forEach((r) => r._rot.start());

  /* ---------- Riquadro della home che sfoglia i lavori ---------- */
  const fb = $('.flipbook');
  if (fb) {
    const pages = $$('.flip-page', fb);
    const bars = $$('.flip-bars i', fb);
    const ms = parseInt(fb.dataset.flip, 10) || 2800;
    fb.style.setProperty('--flip', ms + 'ms');
    let i = 0, timer = null, visible = true, hover = false;
    const paint = () => {
      pages.forEach((p, k) => { p.classList.toggle('is-on', k === i); p.classList.toggle('is-next', k === (i + 1) % pages.length); });
      bars.forEach((b) => b.classList.remove('on'));
      void fb.offsetWidth; // fa ripartire la barra
      bars.forEach((b, k) => { b.classList.toggle('done', k < i); b.classList.toggle('on', k === i); });
    };
    const schedule = () => { clearTimeout(timer); timer = (visible && !hover && !reduce) ? setTimeout(next, ms) : null; };
    function next() {
      const cur = pages[i];
      i = (i + 1) % pages.length;
      const nx = pages[i];
      cur.classList.add('is-turning');
      nx.classList.add('is-arrived');
      setTimeout(() => { cur.classList.remove('is-turning'); nx.classList.remove('is-arrived'); }, 1050);
      paint();
      schedule();
    }
    paint();
    fb.addEventListener('mouseenter', () => { hover = true; fb.classList.add('is-paused'); clearTimeout(timer); });
    fb.addEventListener('mouseleave', () => { hover = false; fb.classList.remove('is-paused'); paint(); schedule(); });
    if ('IntersectionObserver' in window) new IntersectionObserver((en) => { visible = en[0].isIntersecting; schedule(); }).observe(fb);
    else schedule();
  }

  /* ---------- Servizi: immagine che segue il mouse ---------- */
  const preview = $('.hover-preview');
  if (preview && fine) {
    const list = $('.services-list');
    const groups = $$('.hp-group', preview);
    let px = 0, py = 0, tx = 0, ty = 0, on = false;
    list.addEventListener('mousemove', (e) => { tx = e.clientX; ty = e.clientY; });
    $$('.service-row', list).forEach((row, i) => {
      row.addEventListener('mouseenter', () => {
        groups.forEach((g, j) => { g.classList.toggle('is-shown', i === j); if (g._rot) g._rot[i === j ? 'start' : 'stop'](); });
        preview.classList.add('is-on'); on = true;
      });
    });
    list.addEventListener('mouseleave', () => { preview.classList.remove('is-on'); on = false; groups.forEach((g) => g._rot && g._rot.stop()); });
    const loop = () => {
      px += (tx - px) * 0.14; py += (ty - py) * 0.14;
      if (on || preview.classList.contains('is-on')) preview.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) rotate(${clamp((tx - px) * 0.06, -10, 10).toFixed(2)}deg)`;
      requestAnimationFrame(loop);
    };
    loop();
  }

  /* ---------- Filtri del portfolio ---------- */
  const filters = $$('.filter');
  const grid = $('.grid[data-filterable]');
  if (filters.length && grid) {
    const cards = $$('.card', grid);
    const apply = (cat, push) => {
      filters.forEach((f) => f.setAttribute('aria-pressed', String(f.dataset.filter === cat)));
      cards.forEach((c) => c.classList.add('is-hiding'));
      setTimeout(() => {
        grid.classList.toggle('is-filtered', cat !== 'tutti');
        let k = 0;
        cards.forEach((c) => {
          const show = cat === 'tutti' || c.dataset.cat === cat;
          c.classList.toggle('is-hidden', !show);
          if (show) { const delay = (k++) * 45; setTimeout(() => c.classList.remove('is-hiding'), 30 + delay); }
        });
      }, reduce ? 0 : 280);
      if (push) history.replaceState(null, '', cat === 'tutti' ? location.pathname : '#' + cat);
    };
    filters.forEach((f) => f.addEventListener('click', () => apply(f.dataset.filter, true)));
    const h = location.hash.slice(1);
    if (h && filters.some((f) => f.dataset.filter === h)) apply(h, false);
  }

  /* ---------- Video al passaggio (lavori 3D) ---------- */
  $$('[data-hover-video]').forEach((card) => {
    const v = $('video', card);
    if (!v) return;
    card.addEventListener('mouseenter', () => { const p = v.play(); if (p) p.catch(() => {}); });
    card.addEventListener('mouseleave', () => { v.pause(); v.currentTime = 0; });
  });

  /* ---------- Ingrandimento immagini (lightbox) ---------- */
  const lbLinks = $$('[data-lightbox]');
  if (lbLinks.length) {
    const lb = d.createElement('div');
    lb.className = 'lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', 'Galleria immagini');
    lb.innerHTML = `
      <div class="lightbox__top"><span class="lightbox__count" aria-live="polite"></span><button class="lb-btn lightbox__close" type="button" aria-label="Chiudi">✕</button></div>
      <div class="lightbox__stage">
        <button class="lb-btn lightbox__prev" type="button" aria-label="Immagine precedente">←</button>
        <img class="lightbox__img" alt="">
        <button class="lb-btn lightbox__next" type="button" aria-label="Immagine successiva">→</button>
      </div>
      <div class="lightbox__bottom"><p class="lightbox__caption"></p></div>`;
    lb.setAttribute('inert', '');
    body.appendChild(lb);
    const img = $('.lightbox__img', lb), count = $('.lightbox__count', lb), cap = $('.lightbox__caption', lb);
    let items = [], idx = 0, lastFocus = null;
    const show = (i) => {
      idx = (i + items.length) % items.length;
      const it = items[idx];
      img.classList.add('is-loading');
      const pre = new Image();
      pre.onload = () => { img.src = it.href; img.alt = it.alt; img.classList.remove('is-loading'); };
      pre.src = it.href;
      count.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
      cap.innerHTML = '';
      cap.append(it.caption || '');
      if (it.sub) { const s = d.createElement('small'); s.textContent = it.sub; cap.appendChild(s); }
      [1, -1].forEach((k) => { const n = items[(idx + k + items.length) % items.length]; if (n) new Image().src = n.href; });
      $$('.lightbox__prev, .lightbox__next', lb).forEach((b) => { b.hidden = items.length < 2; });
    };
    const open = (link) => {
      const g = link.dataset.lightbox;
      const group = lbLinks.filter((l) => l.dataset.lightbox === g && !l.closest('.is-hidden'));
      items = group.map((l) => ({ href: l.getAttribute('href'), caption: l.dataset.caption, sub: l.dataset.sub, alt: ($('img', l) || {}).alt || '' }));
      lastFocus = d.activeElement;
      show(group.indexOf(link));
      lb.removeAttribute('inert');
      lb.classList.add('is-open');
      body.classList.add('is-locked');
      setTimeout(() => $('.lightbox__close', lb).focus(), 60);
    };
    const close = () => {
      lb.classList.remove('is-open');
      lb.setAttribute('inert', '');
      body.classList.remove('is-locked');
      if (lastFocus) lastFocus.focus();
    };
    lbLinks.forEach((l) => l.addEventListener('click', (e) => { e.preventDefault(); open(l); }));
    $('.lightbox__close', lb).addEventListener('click', close);
    $('.lightbox__prev', lb).addEventListener('click', () => show(idx - 1));
    $('.lightbox__next', lb).addEventListener('click', () => show(idx + 1));
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target.classList.contains('lightbox__stage')) close(); });
    d.addEventListener('keydown', (e) => {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(idx - 1);
      else if (e.key === 'ArrowRight') show(idx + 1);
      else if (e.key === 'Tab') {
        const f = $$('button:not([hidden])', lb);
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && d.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    let sx = null;
    const stage = $('.lightbox__stage', lb);
    stage.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    stage.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx; sx = null;
      if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
    });
  }

  /* ---------- Copia email ---------- */
  $$('[data-copy]').forEach((b) => {
    b.addEventListener('click', async () => {
      const t = b.dataset.copy;
      try { await navigator.clipboard.writeText(t); } catch (e) {
        const ta = d.createElement('textarea'); ta.value = t; body.appendChild(ta); ta.select(); d.execCommand('copy'); ta.remove();
      }
      const old = b.textContent;
      b.textContent = 'Copiata!'; b.classList.add('is-done');
      setTimeout(() => { b.textContent = old; b.classList.remove('is-done'); }, 1800);
    });
  });

  /* ---------- Modulo che prepara la mail ---------- */
  const form = $('form[data-mailto]');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const nome = (fd.get('nome') || '').toString().trim();
      const tipo = fd.getAll('tipo').join(', ');
      const msg = (fd.get('messaggio') || '').toString().trim();
      const subject = 'Richiesta dal sito' + (tipo ? ' – ' + tipo : '');
      const text = `Ciao Samuele,\n\n${msg || '...'}\n\n${tipo ? 'Mi serve: ' + tipo + '\n' : ''}${nome ? '\n' + nome : ''}`;
      location.href = `mailto:${form.dataset.mailto}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
    });
  }

  /* ---------- Cookie e Google Analytics (solo col consenso) ---------- */
  const ga = body.dataset.ga;
  const banner = $('.consent');
  const loadGA = () => {
    if (!ga || window.gtag) return;
    const s = d.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ga;
    d.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', ga, { anonymize_ip: true });
  };
  const consent = store.get('sm-consenso', localStorage);
  if (consent === 'si') loadGA();
  if (banner) {
    const openBanner = () => { banner.removeAttribute('inert'); banner.classList.add('is-open'); };
    const closeBanner = () => { banner.classList.remove('is-open'); banner.setAttribute('inert', ''); };
    banner.setAttribute('inert', '');
    if (!consent && ga) setTimeout(openBanner, startDelay + 900);
    $$('[data-consent]', banner).forEach((b) => b.addEventListener('click', () => {
      const v = b.dataset.consent;
      store.set('sm-consenso', v, localStorage);
      closeBanner();
      if (v === 'si') loadGA();
      else if (window.gtag) location.reload();
    }));
    $$('[data-cookie-prefs]').forEach((b) => b.addEventListener('click', openBanner));
  }

  /* ---------- Varie ---------- */
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  $$('[data-top]').forEach((b) => b.addEventListener('click', () => scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })));
})();

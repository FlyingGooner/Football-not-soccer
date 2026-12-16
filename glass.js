// glass.js – Design v6 (Liquid Glass, mönster från Instagram på iOS), 2026-12-16. Gemensam fil från template; ändra bara i template/ och kopiera ut oförändrad.
// Vanligt skript, inga beroenden, ändrar aldrig appens data. Laddas efter motion.js. Ersätter polish.js (M3 Design v5).
// - Egna linjeikoner i menyraden (kontur, fylld på vald flik). Emojin ligger kvar som dold text, så textContent och tester är oförändrade.
//   Flik med data-icon="namn" använder det namnet; annars översätts emojin via MAP. Okända tecken (t.ex. Footballs klubbmärke) rörs inte.
// - Linsen bakom vald flik glider med fjäder. Menyraden krymper när man rullar nedåt och växer tillbaka uppåt eller vid tryck.
// - Toppraden får glas när innehållet rullar under den (html.g-scrolled).
// - Sheets: dialoger stängs genom att dra nedåt (skickar 'cancel' som Esc, så att appens Bakåt-logik gäller).
// - Dra nedåt för att uppdatera: bara om appen satt html[data-ptr]; skickar händelsen 'glass:refresh' på document.
// - Dubbeltryck på [data-dbl]: hjärta som poppar och händelsen 'glass:dbltap' (detail = elementet).
// - Utseende → Glas av: html[data-glass="off"] läses från <prefix>.glass (prefix från boot-guard.js data-prefix).
// Allt rörligt stängs av vid "minska rörelse" och under automatiska tester (navigator.webdriver), om inte self.M3_FORCE.
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const root = document.documentElement;
  const mq = self.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => (mq && mq.matches) || (navigator.webdriver && !self.M3_FORCE);

  // Glas av/på (inställning per app). Prefixet hämtas från startskyddets data-prefix.
  const pfx = (document.querySelector('script[data-prefix]') || {}).dataset?.prefix || '';
  const GKEY = pfx ? pfx + '.glass' : '';
  function readGlass() { try { return GKEY ? localStorage.getItem(GKEY) : null; } catch { return null; } }
  function applyGlass() { if (readGlass() === 'off') root.dataset.glass = 'off'; else delete root.dataset.glass; }
  applyGlass();
  self.Glass = {
    get on() { return readGlass() !== 'off'; },
    set(on) { try { if (GKEY) { if (on) localStorage.removeItem(GKEY); else localStorage.setItem(GKEY, 'off'); } } catch { /* blockerad lagring: bara den här gången */ } if (on) delete root.dataset.glass; else root.dataset.glass = 'off'; },
    heart, icon: (n) => svg(n),
  };

  // Linjeikoner, 24 × 24, linje 1,6 px. [kontur, fylld (valfri)]. Egna former (inga SF Symbols eller Material Symbols).
  const C = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  function gear() {   // kugghjul: 8 kuggar, räknas ut en gång
    let d = '';
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 - Math.PI / 16, r = i % 2 ? 7.2 : 9.6;
      const a2 = a + Math.PI / 8; const p = (an, rr) => `${(12 + rr * Math.cos(an)).toFixed(2)} ${(12 + rr * Math.sin(an)).toFixed(2)}`;
      d += (i ? 'L' : 'M') + p(a, r) + 'L' + p(a2, r); }
    return d + 'Z';
  }
  const G = gear();
  const ICONS = {
    cal: ['M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2ZM4.5 9.5h15M8.5 3v3M15.5 3v3', 'M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v3h-15ZM8.5 3v3M15.5 3v3M4.5 11h15v7.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2Z'],
    month: ['M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2ZM4.5 9.5h15M8.5 3v3M15.5 3v3M8 13h.01M12 13h.01M16 13h.01M8 16.5h.01M12 16.5h.01', 'M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v3h-15ZM4.5 11h15v7.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2Z'],
    bars: ['M5 20v-7M12 20V5M19 20v-10', 'M3.5 20h3v-8h-3ZM10.5 20h3V4h-3ZM17.5 20h3V9h-3Z'],
    trend: ['M3.5 17 9.5 11l4 4 7-7.5M15 7.5h5.5V13'],
    gear: [G + C(12, 12, 3), G],
    clip: ['M8.5 4.5h-2a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-13a2 2 0 0 0-2-2h-2M8.5 3.5h7v3h-7ZM8.5 11h7M8.5 15h5', 'M8.5 4.5h-2a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-13a2 2 0 0 0-2-2h-2v3h-7Z'],
    archive: ['M3.5 4.5h17v4h-17ZM5 8.5v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-10M10 12.5h4', 'M3.5 4.5h17v4h-17ZM5 10h14v8.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z'],
    ball: [C(12, 12, 8.5) + 'M12 8.2l3.2 2.3-1.2 3.8h-4l-1.2-3.8ZM12 8.2V3.5M15.2 10.5l4.4-1.4M14 14.3l2.7 3.8M10 14.3l-2.7 3.8M8.8 10.5 4.4 9.1'],
    star: ['M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8Z', 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8Z'],
    search: ['M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.3 15.3 20 20'],
    heart: ['M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z', 'M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z'],
    list: ['M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01'],
    cart: ['M3 4h2.5l2.2 11h10.6L20.5 7.5H6.4M9.5 20h.01M17 20h.01', 'M3 4h2.5l.6 3h14.4l-2.2 8H7.7ZM9.5 20h.01M17 20h.01'],
    history: ['M4 12a8 8 0 1 0 2.3-5.6M4 4v3.5h3.5M12 8v4.5l3 2'],
    bolt: ['M13.5 3 5.5 13.5H12L10.5 21l8-10.5H12Z', 'M13.5 3 5.5 13.5H12L10.5 21l8-10.5H12Z'],
    map: ['M9 4.5 3.5 6.5v13L9 17.5l6 2 5.5-2v-13l-5.5 2ZM9 4.5v13M15 6.5v13', 'M9 4.5 3.5 6.5v13L9 17.5ZM15 6.5 20.5 4.5v13L15 19.5ZM10.5 5l3 1v13l-3-1Z'],
    home: ['M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19Z', 'M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19Z'],
    plus: ['M12 5v14M5 12h14'],
    user: [C(12, 8.5, 4) + 'M4.5 20.5a7.5 7.5 0 0 1 15 0', C(12, 8.5, 4) + 'M4.5 20.5a7.5 7.5 0 0 1 15 0Z'],
    prev: ['M14.5 5.5 8 12l6.5 6.5'],
    next: ['M9.5 5.5 16 12l-6.5 6.5'],
  };
  const MAP = { '📅': 'cal', '📆': 'cal', '🗓': 'month', '📊': 'bars', '📈': 'trend', '⚙': 'gear', '📋': 'clip', '🗄': 'archive', '⚽': 'ball', '⭐': 'star', '☆': 'heart', '📝': 'list', '🛒': 'cart', '🕘': 'history', '⚡': 'bolt', '🗺': 'map', '🏠': 'home', '👤': 'user' };

  function svg(name) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false'); s.setAttribute('class', 'g-ico');
    const set = ICONS[name] || ICONS.list;
    set.forEach((d, i) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); if (set.length > 1) p.setAttribute('class', i ? 'g-f' : 'g-o'); s.appendChild(p); });
    return s;
  }
  // A15 (2026-12-16): förstoringsglas i sökfälten. Läggs före fältet (fältet flyttas inte, så fokus och text står kvar).
  function searchIcons() {
    document.querySelectorAll('.g-empty-ico[data-icon]:not(.g-done)').forEach((e) => { if (ICONS[e.dataset.icon]) { e.replaceChildren(svg(e.dataset.icon)); } e.classList.add('g-done'); });   // B37: linjeikon i tomma lägen
    document.querySelectorAll('input[type="search"]').forEach((i) => {
      if (i.__gs || !i.parentElement) return; i.__gs = true;
      if (/^(inline-)?(flex|grid)/.test(getComputedStyle(i.parentElement).display)) return;   // i en rad: ingen plats för markören
      const s = document.createElement('span'); s.className = 'g-sico'; s.setAttribute('aria-hidden', 'true'); s.appendChild(svg('search'));
      i.before(s);
    });
  }
  // A8 (2026-12-16): när vyns stora rubrik rullat in under toppraden visas den liten och centrerad där (som iOS).
  let ttlBar = null, ttlEl = null;
  function smallTitle() {
    const bar = ttlBar && ttlBar.isConnected ? ttlBar : (ttlBar = document.querySelector('.topbar')); if (!bar) return;
    const t = Array.from(document.querySelectorAll('.view-title')).find((e) => e.offsetParent);
    const show = !!t && t.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom - 4;
    if (show) {
      if (!ttlEl || !ttlEl.isConnected) { ttlEl = document.createElement('span'); ttlEl.className = 'g-ttl'; ttlEl.setAttribute('aria-hidden', 'true'); ttlEl.setAttribute('data-no-tr', ''); bar.appendChild(ttlEl); }
      if (ttlEl.textContent !== t.textContent) {
        ttlEl.textContent = t.textContent; ttlEl.classList.remove('g-ttl-left');
        // Krockar den centrerade rubriken med något till höger (t.ex. Powers elområde): till vänster, där appnamnet stod.
        const r = ttlEl.getBoundingClientRect(), x0 = innerWidth / 2 - r.width / 2 - 8, x1 = innerWidth / 2 + r.width / 2 + 8;
        const hit = Array.from(bar.querySelectorAll('button, a, [role="status"], .top-r > *, .updated, .status')).some((e) => { if (e === ttlEl || e.closest('.brand')) return false; const b = e.getBoundingClientRect(); return b.width > 0 && b.left < x1 && b.right > x0; });
        if (hit) ttlEl.classList.add('g-ttl-left');
      }
    }
    root.classList.toggle('g-ttl-on', show);
  }
  const NAV = '.tabbar, #nav';
  const tabs = () => Array.from(document.querySelectorAll('.tabbar .tab, .tabbar > a, .tabbar > button, #nav > button, #nav > a'));
  function icons() {
    tabs().forEach((t) => {
      const sp = t.querySelector('.pill') || t.querySelector(':scope > span:first-child');
      if (!sp || sp.querySelector('.g-ico, img')) return;   // klubbmärke (Footballs favorit) rörs inte
      const name = t.dataset.icon || sp.dataset.icon || MAP[(sp.textContent || '').replace(/️/g, '').trim()];
      if (!name || !ICONS[name]) return;
      sp.classList.add('g-has-ico'); sp.appendChild(svg(name));
    });
  }
  const ARROW = { '◀': 'prev', '‹': 'prev', '❮': 'prev', '▶': 'next', '›': 'next', '❯': 'next' };
  function arrows() {
    document.querySelectorAll('main button, .monthbar button, .day-nav button').forEach((b) => {
      if (b.children.length) return; const name = ARROW[(b.textContent || '').trim()]; if (!name) return;
      b.classList.add('g-has-ico', 'g-arrow'); b.appendChild(svg(name));
    });
  }

  // Linsen bakom vald flik.
  let lensRaf = 0;
  function lens(instant) {
    const nav = document.querySelector(NAV); if (!nav) return;
    let l = nav.querySelector(':scope > .g-lens');
    if (!l) { l = document.createElement('span'); l.className = 'g-lens'; l.setAttribute('aria-hidden', 'true'); nav.prepend(l); instant = true; }
    const on = tabs().find((t) => t.classList.contains('on') || t.classList.contains('active') || t.getAttribute('aria-current') === 'page');
    if (!on || on.hidden) { l.style.opacity = '0'; return; }
    const nr = nav.getBoundingClientRect(), r = on.getBoundingClientRect();   // läs först, skriv sedan
    const fol = instant === 'follow'; if (fol) l.style.transition = 'none'; else if (instant || still()) root.classList.add('g-lens-still');
    const x = r.left - nr.left - nav.clientLeft, moved = l.__x != null && Math.abs(x - l.__x) > 2;
    l.style.opacity = '1'; l.style.width = r.width + 'px'; l.style.transform = `translateX(${x}px)`;
    l.style.top = (r.top - nr.top - nav.clientTop) + 'px'; l.style.height = r.height + 'px'; l.style.bottom = 'auto';   // höjden följer fliken (krympt läge)
    if (moved && !instant && !still()) {   // runda 1–2: linsen töjs, ikonen studsar
      l.classList.remove('g-stretch'); requestAnimationFrame(() => l.classList.add('g-stretch'));
      const ico = on.querySelector('.g-ico'); if (ico) { ico.classList.remove('g-pop'); requestAnimationFrame(() => ico.classList.add('g-pop')); }
    }
    l.__x = x;
    if (!fol && (instant || still())) { cancelAnimationFrame(lensRaf); lensRaf = requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('g-lens-still'))); }
  }

  // Runda 12: glidande platta i segmentväljare (.res-tog, .seg-group, .segmented).
  const SEG = '.res-tog, .seg-group, .segmented';
  function segs(instant) {
    document.querySelectorAll(SEG).forEach((g) => {
      if (g.hidden || !g.offsetParent) return;
      const on = g.querySelector(':scope > button.on, :scope > button[aria-pressed="true"]');
      let pl = g.querySelector(':scope > .g-seg-plate');
      if (!on) { if (pl) pl.remove(); return; }
      if (!pl) { pl = document.createElement('span'); pl.className = 'g-seg-plate'; pl.setAttribute('aria-hidden', 'true'); g.prepend(pl); instant = true; }
      const gr = g.getBoundingClientRect(), r = on.getBoundingClientRect();
      if (instant || still()) root.classList.add('g-lens-still');
      pl.style.width = r.width + 'px'; pl.style.transform = `translateX(${r.left - gr.left - g.clientLeft}px)`;
      if (instant || still()) requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('g-lens-still')));
    });
  }

  // Skroll: glas på toppraden; menyraden krymper i takt med skrollet nedåt och växer i takt uppåt.
  let lastY = 0, ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = Math.max(0, scrollY), dy = y - lastY;
      root.classList.toggle('g-scrolled', y > 4); smallTitle();
      if (!still() && !document.querySelector('dialog[open]')) {
        // 2026-12-16: menyn krymper i takt med skrollet (RANGE px nedåt = helt krympt) och växer lika mycket uppåt.
        // Nära toppen är den alltid hel (taket (y - TOP) / RANGE). Studs förbi botten (iOS) räknas inte.
        const max = document.documentElement.scrollHeight - innerHeight;
        if (y <= max) { const np = Math.max(0, Math.min(1, prog + dy / RANGE, (y - TOP) / RANGE)); setP(np, Math.abs(np - prog) > 0.34); }   // stort hopp (t.ex. till toppen vid flikbyte): glid
        clearTimeout(snapT); snapT = setTimeout(snap, 140);
      }
      lastY = y;
    });
  }
  const RANGE = 90, TOP = 40;
  let prog = 0, snapT = 0;
  function setP(p, animate) {
    p = Math.max(0, Math.min(1, p));
    if (p === prog && !animate) return;
    prog = p; root.classList.toggle('g-pdrag', !animate);
    root.style.setProperty('--g-p', String(Math.round(p * 1000) / 1000));
    root.classList.toggle('g-min', p > 0.999);
    if (animate) follow(520); else lens('follow');
  }
  // Släppt mitt emellan: glid till närmaste läge.
  function snap() { if (prog > 0 && prog < 1) setP(prog > 0.5 ? 1 : 0, true); else { root.classList.remove('g-pdrag'); if (performance.now() > followEnd) follow(0); } }   // en pågående glidning avbryts inte
  function setMin(v) { clearTimeout(snapT); setP(v ? 1 : 0, true); }
  // 2026-12-16: under storleksbytet följer linsen fliken varje bildruta (inga hopp), sedan vanlig fjäder igen.
  let followRaf = 0, followEnd = 0;
  function follow(ms) {
    cancelAnimationFrame(followRaf); const end = followEnd = performance.now() + ms;
    const nav = document.querySelector(NAV), l = nav && nav.querySelector(':scope > .g-lens');
    const step = (t) => { lens('follow'); if (t < end) followRaf = requestAnimationFrame(step); else if (l) requestAnimationFrame(() => { l.style.transition = ''; }); };
    followRaf = requestAnimationFrame(step);
  }

  // Sheets: dra nedåt i övre delen (eller när innehållet är högst upp) stänger.
  function sheetDrag() {
    let d = null, y0 = 0, dy = 0, t0 = 0;
    document.addEventListener('pointerdown', (e) => {
      const dlg = e.target.closest && e.target.closest('dialog[open]');
      if (!dlg || dlg.classList.contains('g-center') || e.pointerType === 'mouse' && e.button) return;
      if (e.target.closest('input, textarea, select, [contenteditable], button, a')) return;
      const top = dlg.getBoundingClientRect().top;
      if (e.clientY - top > 56 && dlg.scrollTop > 0) return;
      d = dlg; y0 = e.clientY; dy = 0; t0 = performance.now();
    }, { passive: true });
    document.addEventListener('pointermove', (e) => {
      if (!d) return; const raw = e.clientY - y0; dy = Math.max(0, raw);
      const up = raw < 0 ? -Math.sqrt(-raw) * 1.5 : 0;   // runda 8: motstånd uppåt
      if (dy > 4 || up < -1) { d.classList.add('g-drag'); d.style.transform = `translateY(${dy || up}px)`; d.style.setProperty('--g-drag', String(Math.min(1, dy / Math.max(200, d.offsetHeight)))); }
    }, { passive: true });
    const end = () => {
      if (!d) return; const dlg = d, v = dy / Math.max(1, performance.now() - t0); d = null;
      dlg.classList.remove('g-drag'); dlg.style.removeProperty('--g-drag');
      if (dy > 110 || (dy > 40 && v > .6)) {   // spöket (motion.js) kopierar läget och glider vidare nedåt därifrån
        const ev = new Event('cancel', { cancelable: true });
        if (dlg.dispatchEvent(ev)) dlg.close();
        requestAnimationFrame(() => { dlg.style.transform = ''; });
      } else { dlg.classList.add('g-snap'); dlg.style.transform = ''; setTimeout(() => dlg.classList.remove('g-snap'), 400); }
    };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  }

  // Runda 10: toasten kan svepas bort uppåt (döljs som appens egen timer gör: hidden).
  function toastSwipe() {
    let t = null, y0 = 0, dy = 0;
    document.addEventListener('pointerdown', (e) => { const sb = e.target.closest && e.target.closest('#snackbar'); if (!sb || e.target.closest('button')) return; t = sb; y0 = e.clientY; dy = 0; }, { passive: true });
    document.addEventListener('pointermove', (e) => { if (!t) return; dy = Math.min(0, e.clientY - y0); if (dy < -3) { t.classList.add('g-drag'); t.style.translate = `0 ${dy}px`; t.style.opacity = String(Math.max(0, 1 + dy / 80)); } }, { passive: true });
    const end = () => { if (!t) return; const sb = t; t = null; sb.classList.remove('g-drag'); sb.style.translate = ''; sb.style.opacity = ''; if (dy < -30) sb.hidden = true; };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  }
  // Runda 3: cirkelrader som dyker upp första gången tonar in en i taget.
  const seenStories = new WeakSet();
  function storiesIn() {
    if (still()) return;
    document.querySelectorAll('.g-stories').forEach((r) => { if (seenStories.has(r)) return; seenStories.add(r); if (r.offsetParent !== null && !seenThisStart(r)) r.classList.add('g-in'); });
  }
  const shownRows = new Set();
  function seenThisStart(r) { const k = r.id || r.className; if (shownRows.has(k)) return true; shownRows.add(k); return false; }   // bara första gången per rad och start (ingen lagring)

  // Dra nedåt för att uppdatera (bara appar med html[data-ptr]).
  function pullToRefresh() {
    let y0 = null, pull = 0, ind = null;
    const ok = (e) => root.dataset.ptr != null && scrollY <= 0 && !document.querySelector('dialog[open]') && !(e.target.closest && e.target.closest('input, textarea, select, .no-swipe, nav'));
    document.addEventListener('touchstart', (e) => { y0 = ok(e) && e.touches.length === 1 ? e.touches[0].clientY : null; pull = 0; }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (y0 == null) return; pull = Math.max(0, e.touches[0].clientY - y0);
      if (pull < 8) return;
      if (!ind) { ind = document.createElement('div'); ind.className = 'g-ptr'; ind.setAttribute('aria-hidden', 'true'); document.body.appendChild(ind); }
      const p = Math.min(1, pull / 90);
      ind.style.opacity = String(p); ind.style.transform = `translateY(${p * 24 - 20}px) scale(${.6 + p * .4})`; ind.style.setProperty('--g-rot', p * 300 + 'deg');
      ind.classList.toggle('g-ready', pull >= 90);   // runda 17
    }, { passive: true });
    document.addEventListener('touchend', () => {
      if (y0 == null || !ind) { y0 = null; return; }
      const go = pull >= 90, el = ind; y0 = null; ind = null;
      if (go) { el.classList.add('g-spin'); document.dispatchEvent(new CustomEvent('glass:refresh')); setTimeout(() => el.remove(), 900); }
      else el.remove();
    });
  }

  // Dubbeltryck: hjärta + händelse.
  function heart(x, y) {
    if (still()) return;
    const h = document.createElement('div'); h.className = 'g-heart'; h.style.left = x + 'px'; h.style.top = y + 'px';
    const s = svg('heart'); s.removeAttribute('class'); h.appendChild(s); document.body.appendChild(h);
    setTimeout(() => h.remove(), 900);
  }
  function doubleTap() {
    let last = 0, lastEl = null;
    document.addEventListener('pointerup', (e) => {
      const t = e.target.closest && e.target.closest('[data-dbl]'); if (!t) { lastEl = null; return; }
      const now = performance.now();
      if (t === lastEl && now - last < 320) { lastEl = null; heart(e.clientX, e.clientY); t.dispatchEvent(new CustomEvent('glass:dbltap', { bubbles: true, detail: t })); return; }
      lastEl = t; last = now;
    });
  }

  function start() {
    icons(); arrows();
    // Effektivisering (2026-12-16): linsen och segmentplattan mäts efter första ritningen. Förut tvingade mätningen fram en hel
    // layout innan sidan hade målats (35–55 ms vid start med 4× strypt CPU).
    requestAnimationFrame(() => setTimeout(() => { lens(true); segs(true); onScroll(); }, 0));
    new MutationObserver(() => { arrows(); storiesIn(); searchIcons(); smallTitle(); }).observe(document.body, { childList: true, subtree: true });
    searchIcons();
    new MutationObserver((list) => { if (list.some((m) => m.target.closest && m.target.closest(SEG))) segs(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-pressed', 'hidden'] });
    // Runda 18: menyraden glider undan när ett fält får fokus (tangentbordet), tillbaka när fokus lämnar.
    const KB = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]), textarea, select, [contenteditable="true"]';
    document.addEventListener('focusin', (e) => { if (e.target.matches && e.target.matches(KB) && !e.target.closest('dialog')) root.classList.add('g-kbd'); });
    document.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (!(a && a.matches && a.matches(KB))) root.classList.remove('g-kbd'); }, 60));   // direkt (före nästa bild), så att tecknet aldrig blinkar fram
    const nav = document.querySelector(NAV);
    if (nav) {
      new MutationObserver(() => { icons(); lens(); }).observe(nav, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-current', 'hidden'] });
      // Runda 4: tryck på vald flik igen rullar mjukt till toppen (som iOS).
      let wasOn = false;
      nav.addEventListener('pointerdown', (e) => { const t = e.target.closest && e.target.closest('a, button'); wasOn = !!t && (t.classList.contains('on') || t.classList.contains('active') || t.getAttribute('aria-current') === 'page'); }, { passive: true });
      nav.addEventListener('click', () => { const was = wasOn; wasOn = false; if (root.classList.contains('g-min')) { setMin(false); return; } if (was && scrollY > 0) scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' }); });
    }
    addEventListener('resize', () => { lens(true); segs(true); });
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('storage', (e) => { if (e.key === GKEY) applyGlass(); });
    sheetDrag(); pullToRefresh(); doubleTap(); toastSwipe(); storiesIn();
  }
  if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', start); else start();
})();

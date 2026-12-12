// polish.js – Design v4 (2026-12-12), gemensam fil från template. Ändra bara i template/ och kopiera ut oförändrad.
// Vanligt skript, inga beroenden, ändrar aldrig appens data. Laddas efter motion.js.
// - Menyraden: egna linjeikoner (SVG, ritas med createElementNS) i stället för emojier. Emojin ligger kvar som text
//   (dold med font-size 0), så textContent och tester är oförändrade. Okända tecken (t.ex. Footballs ☆/klubbmärke) rörs inte.
// - Den valda flikens markering glider till nästa flik med en fjäder (en tillfällig bild ovanpå, tas bort efteråt).
// - Ikonen i den nyss valda fliken studsar in.
// Allt rörligt stängs av vid "minska rörelse" och under automatiska tester (navigator.webdriver).
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const mq = self.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => !!(mq && mq.matches) || (navigator.webdriver && !self.M3_FORCE);
  const lin = (s) => { try { return CSS.supports('transition-timing-function', s) ? s : null; } catch (e) { return null; } };
  const SPRING = lin('linear(0, 0.07, 0.223, 0.399, 0.565, 0.705, 0.813, 0.893, 0.947, 0.981, 1.001, 1.011, 1.015, 1.015, 1.013, 1.01, 1.008, 1.005, 1.004, 1.002, 1.001, 1.001, 1, 1, 1)') || 'cubic-bezier(.2, 0, 0, 1)';
  const BOUNCE = lin('linear(0, 0.043, 0.15, 0.291, 0.444, 0.593, 0.727, 0.84, 0.929, 0.995, 1.041, 1.068, 1.081, 1.083, 1.078, 1.068, 1.056, 1.043, 1.031, 1.02, 1.011, 1.004, 0.999, 0.996, 0.994, 0.993, 0.993, 0.994, 0.995, 0.996, 0.997, 0.998, 1)') || 'cubic-bezier(.34, 1.4, .64, 1)';

  // ---------- Ikoner (24 × 24, linje 1,75) ----------
  const P = (d) => ['path', { d }];
  const C = (cx, cy, r) => ['circle', { cx, cy, r }];
  const R = (x, y, w, h, rx) => ['rect', { x, y, width: w, height: h, rx }];
  const f = (n) => +n.toFixed(2);
  const pt = (r, deg, cx = 12, cy = 12) => { const a = (deg - 90) * Math.PI / 180; return f(cx + r * Math.cos(a)) + ' ' + f(cy + r * Math.sin(a)); };
  function gear() { let d = ''; for (let k = 0; k < 8; k++) { const c = k * 45; d += (k ? 'L' : 'M') + pt(7.4, c - 15) + 'L' + pt(10, c - 8) + 'L' + pt(10, c + 8) + 'L' + pt(7.4, c + 15); } return [P(d + 'Z'), C(12, 12, 3)]; }
  function star() { let d = ''; for (let k = 0; k < 10; k++) d += (k ? 'L' : 'M') + pt(k % 2 ? 4.3 : 9.6, k * 36, 12, 12.8); return [P(d + 'Z')]; }
  function ball() { let pent = '', spokes = ''; for (let k = 0; k < 5; k++) { pent += (k ? 'L' : 'M') + pt(3.6, k * 72); spokes += 'M' + pt(3.6, k * 72) + 'L' + pt(9.6, k * 72); } return [C(12, 12, 9.6), P(pent + 'Z'), P(spokes)]; }
  const ICONS = {
    cal: [R(3.5, 4.5, 17, 16, 3.5), P('M8 2.75v3.5M16 2.75v3.5M3.5 9.75h17'), P('M8 14h.01M12 14h.01M16 14h.01')],
    month: [R(3.5, 4.5, 17, 16, 3.5), P('M8 2.75v3.5M16 2.75v3.5M3.5 9.75h17'), P('M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01')],
    bars: [P('M5 20V13M10 20V6M15 20v-9M20 20V9')],
    trend: [P('M3.5 3.5v13.5a3 3 0 0 0 3 3h14'), P('m7.5 14.5 4-4.5 3 3 5-6'), P('M15.5 7h4v4')],
    gear: gear(),
    clip: [R(8.5, 2.75, 7, 4, 1.5), P('M15.5 4.75h1.5a2.5 2.5 0 0 1 2.5 2.5v11.5a2.5 2.5 0 0 1-2.5 2.5H7a2.5 2.5 0 0 1-2.5-2.5V7.25A2.5 2.5 0 0 1 7 4.75h1.5'), P('m9 14 2 2 4-4.5')],
    archive: [R(2.75, 3.75, 18.5, 5, 1.75), P('M4.5 8.75v9.5a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5v-9.5M10 12.75h4')],
    ball: ball(),
    star: star(),
    list: [P('M9 6.5h11M9 12h11M9 17.5h11'), P('M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01')],
    cart: [C(9, 20, 1.25), C(18, 20, 1.25), P('M2.5 3h2.2l2.4 11.1a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 1.95-1.55L21.2 7.5H5.6')],
    history: [P('M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5'), P('M3.5 3.75V8.5h4.75'), P('M12 7.5V12l3.25 2')],
    bolt: [P('M13.5 2.5 4.5 13.5h7l-1 8 9-11h-7z')],
    heart: [P('M12 20.25s-8.25-4.75-8.25-10.6A4.4 4.4 0 0 1 12 7.1a4.4 4.4 0 0 1 8.25 2.55c0 5.85-8.25 10.6-8.25 10.6z')],
    prev: [P('m14.5 5.5-6.5 6.5 6.5 6.5')],
    next: [P('m9.5 5.5 6.5 6.5-6.5 6.5')],
    map: [P('M9 4 3.5 6.25v13.5L9 17.5l6 2.5 5.5-2.25V4.25L15 6.5z'), P('M9 4v13.5M15 6.5V20')],
  };
  const SOLID = new Set(['star', 'bolt', 'heart']);   // fylls i när fliken är vald
  const MAP = { '📅': 'cal', '📆': 'cal', '🗓': 'month', '📊': 'bars', '📈': 'trend', '⚙': 'gear', '📋': 'clip', '🗄': 'archive', '⚽': 'ball', '⭐': 'star', '☆': 'heart', '📝': 'list', '🛒': 'cart', '🕘': 'history', '⚡': 'bolt', '🗺': 'map' };

  function svg(name) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    s.setAttribute('class', 'pol-ico' + (SOLID.has(name) ? ' pol-solid' : ''));
    for (const [tag, at] of ICONS[name]) { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); s.appendChild(e); }
    return s;
  }
  const tabs = () => Array.from(document.querySelectorAll('.tabbar .tab, .tabbar > a, .tabbar > button, #nav > button, #nav > a'));
  function icons() {
    tabs().forEach((t) => {
      const sp = t.querySelector('.pill') || t.querySelector(':scope > span:first-child');
      if (!sp || sp.querySelector('.pol-ico, img')) return;   // klubbmärke (Footballs favorit) rörs inte
      const name = MAP[(sp.textContent || '').replace(/️/g, '').trim()];
      if (!name) return;
      sp.classList.add('pol-has-ico'); sp.appendChild(svg(name));
    });
  }

  // Bläddringspilar (◀ ▶ ‹ ›) i vyerna: tunna vinklar. Tecknet ligger kvar som dold text (motion.js läser riktningen ur det).
  const ARROW = { '◀': 'prev', '‹': 'prev', '❮': 'prev', '▶': 'next', '›': 'next', '❯': 'next' };
  function arrows() {
    document.querySelectorAll('main button, .monthbar button, .day-nav button').forEach((b) => {
      if (b.children.length) return; const name = ARROW[(b.textContent || '').trim()]; if (!name) return;
      b.classList.add('pol-has-ico', 'pol-arrow'); b.appendChild(svg(name));
    });
  }

  // ---------- Glidande markering i menyraden ----------
  const isOn = (t) => t.classList.contains('on') || t.classList.contains('active') || t.getAttribute('aria-current') === 'page' || t.getAttribute('aria-selected') === 'true';
  const clear = (c) => c === 'rgba(0, 0, 0, 0)' || c === 'transparent';
  // Den del av fliken som bär markeringen: pillret om det har bakgrund, annars hela fliken (Budget buddy).
  function holder(t) { const p = t.querySelector('.pill') || t.querySelector(':scope > span:first-child'); if (p && !clear(getComputedStyle(p).backgroundColor)) return p; if (!clear(getComputedStyle(t).backgroundColor)) return t; return null; }
  let last = null;   // { tab, el, rect, bg, radius }
  function remember() {
    const t = tabs().find(isOn); if (!t) { last = null; return; }
    const h = holder(t); if (!h) { last = { tab: t }; return; }
    const cs = getComputedStyle(h); last = { tab: t, el: h, isTab: h === t, rect: h.getBoundingClientRect(), bg: cs.backgroundColor, radius: cs.borderRadius };
  }
  function slide() {
    const t = tabs().find(isOn); if (!last || !last.el) { setTimeout(remember, 300); return; }
    if (!t || t === last.tab) return;   // egna klasser (pol-ind-hide) och omritningar utan flikbyte
    const from = last; last = { tab: t, el: null };
    if (still()) { setTimeout(remember, 300); return; }
    const ico = t.querySelector('.pol-ico'); if (ico) ico.animate([{ scale: '.72' }, { scale: '1' }], { duration: 520, easing: BOUNCE });
    if (!from.rect || !from.rect.width) { setTimeout(remember, 300); return; }
    const nav = t.parentElement, h = from.isTab ? t : (t.querySelector('.pill') || t.querySelector(':scope > span:first-child')); if (!nav || !h) { setTimeout(remember, 300); return; }
    const nr = h.getBoundingClientRect(), br = nav.getBoundingClientRect(); if (!nr.width) { setTimeout(remember, 300); return; }
    const g = document.createElement('div'); g.className = 'pol-ind'; g.setAttribute('aria-hidden', 'true');
    Object.assign(g.style, { left: (nr.left - br.left) + 'px', top: (nr.top - br.top) + 'px', width: nr.width + 'px', height: nr.height + 'px', background: from.bg, borderRadius: from.radius });
    nav.insertBefore(g, nav.firstChild);
    h.classList.add('pol-ind-hide'); from.el.classList.add('pol-ind-hide');
    const dx = from.rect.left - nr.left, dy = from.rect.top - nr.top, sx = from.rect.width / nr.width;
    const a = g.animate([
      { translate: dx + 'px ' + dy + 'px', scale: sx + ' 1' },
      { translate: (dx * .35) + 'px ' + dy * .35 + 'px', scale: (1 + Math.min(.6, Math.abs(dx) / nr.width * .22)) + ' .86', offset: .38 },   // sträcks i farten, som en droppe
      { translate: '0 0', scale: '1 1' },
    ], { duration: 560, easing: SPRING });
    let ended = false;
    const done = () => { if (ended) return; ended = true;
      // Byt utan övertoning: appens egen färgövergång på pillret skulle annars blinka fram efter bilden.
      [h, from.el].forEach((e) => { e.classList.add('pol-ind-snap'); e.classList.remove('pol-ind-hide'); });
      void h.offsetWidth; g.remove();
      requestAnimationFrame(() => { [h, from.el].forEach((e) => e.classList.remove('pol-ind-snap')); remember(); }); };
    a.onfinish = done; a.oncancel = done; setTimeout(done, 900);
  }

  // ---------- Tryck: knappar ger efter och fjädrar tillbaka ----------
  // Bara riktiga knappar (inte rader/kort: de har CSS i polish.css och mäts av motion.js).
  const PRESS = 'button, .btn, a.chip, summary, input[type="button"], input[type="submit"]';
  function press(e) {
    if (still() || e.button > 0) return;
    const b = e.target.closest && e.target.closest(PRESS);
    if (!b || b.disabled || b.closest('.tabbar, #nav') || b.matches('[role="button"], li, .card')) return;
    const r = b.getBoundingClientRect(); if (!r.width || r.width > 420 || r.height > 120) return;
    const s = r.width > 240 ? .975 : .94;
    if (b.__pol) b.__pol.cancel();
    b.__pol = b.animate([{ scale: '1' }, { scale: String(s) }], { duration: 140, easing: 'cubic-bezier(.2, 0, 0, 1)', fill: 'forwards' });
    const up = () => { removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true);
      if (!b.isConnected) return; const a = b.__pol; const cur = a ? getComputedStyle(b).scale : '1'; if (a) a.cancel();
      b.__pol = b.animate([{ scale: cur === 'none' ? '1' : cur }, { scale: '1' }], { duration: 560, easing: BOUNCE }); b.__pol.onfinish = () => { b.__pol = null; }; };
    addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  }

  function start() {
    addEventListener('pointerdown', press, true);
    icons(); arrows();
    new MutationObserver(arrows).observe(document.body, { childList: true, subtree: true });   // direkt (före nästa bild), så att tecknet aldrig blinkar fram
    setTimeout(remember, 400);   // efter appens första rendering och pillrets färgövergång
    const nav = document.querySelector('.tabbar, #nav'); if (!nav) return;
    new MutationObserver(() => requestAnimationFrame(slide)).observe(nav, { attributes: true, subtree: true, attributeFilter: ['class', 'aria-current', 'aria-selected'] });
    addEventListener('resize', () => requestAnimationFrame(remember));
    // Appar som byter språk eller ritar om menyraden: sätt tillbaka ikonerna.
    new MutationObserver(() => icons()).observe(nav, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

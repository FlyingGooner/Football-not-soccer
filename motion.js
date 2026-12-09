// motion.js – Material 3-rörelser för alla appar, gemensam fil från template (2026-12-09). Ändra bara i template/ och kopiera ut oförändrad.
// Vanligt skript, inga beroenden, ändrar aldrig appens data. Rör inte appens DOM utom tillfälliga klasser; spöken och ripple är bilder ovanpå.
// - Flikbyte: shared axis (fram/bak efter flikens plats). Stort byte i vyn: fade through.
// - Små ändringar: rader som flyttas glider dit (FLIP), nya glider in, borttagna fälls ihop (spöke), tal räknas upp.
// - Dialoger växer ut från knappen och tonar bort när de stängs; snackbar glider ner. Ripple vid tryck. Diagram växer fram.
// Allt stängs av vid "minska rörelse". Under automatiska tester (navigator.webdriver) hoppas spöken och uppräkning över,
// så att räkningar och texter alltid är exakta direkt; self.M3_FORCE = true slår på dem ändå.
(function () {
  'use strict';
  const mq = self.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => !!(mq && mq.matches);
  const exact = () => navigator.webdriver && !self.M3_FORCE;
  const ROWS = 'li, tr, .card';
  const NUM = /^(-?\d{1,3}(?:[   ]\d{3})+|-?\d+)(\s?[^\d\s]{0,6})$/;
  let main = null, snap = null, pending = null, busy = false, lastPt = null;

  const path = (el) => { const p = []; while (el && el !== main) { const par = el.parentElement; if (!par) return null; p.push(Array.prototype.indexOf.call(par.children, el)); el = par; } return el === main ? p.reverse().join('.') : null; };
  const txt = (el) => (el ? el.textContent || '' : '').replace(/\s+/g, ' ').trim().slice(0, 160);
  // Kort känns igen på id eller rubrik (texten inuti ändras när en rad läggs till); rader på id eller text.
  const sigOf = (el) => el.tagName + '|' + (el.dataset.id || el.id || (el.classList.contains('card') ? 'card:' + el.className + ':' + txt(el.querySelector('h1, h2, h3, summary')) : txt(el)));
  const rows = () => Array.from(main.querySelectorAll(ROWS)).slice(0, 400).filter((r) => !r.classList.contains('m3-ghost'));
  const keyed = (list) => { const n = new Map(); return list.map((el) => { const s = sigOf(el); const k = s + '#' + (n.get(s) || 0); n.set(s, (n.get(s) || 0) + 1); return k; }); };
  const nums = () => { const m = new Map(); main.querySelectorAll('*').forEach((el) => { if (el.children.length || !el.textContent) return; const t = el.textContent.trim(); if (t.length < 16 && NUM.test(t)) m.set(path(el), t); }); return m; };
  const toInt = (t) => parseInt(t.match(NUM)[1].replace(/[   ]/g, ''), 10);

  function take() {
    if (!main || reduced()) return;
    const rs = rows(), ks = keyed(rs);
    snap = { t: performance.now(), rows: new Map(rs.map((r, i) => [ks[i], { el: r, rect: r.getBoundingClientRect(), parentPath: path(r.parentElement) }])), nums: nums(), dlgs: new Map() };
    document.querySelectorAll('dialog[open]').forEach((d) => snap.dlgs.set(d, d.getBoundingClientRect()));
  }
  const navButtons = () => Array.from(document.querySelectorAll('.tabbar button, #nav button, .tabbar a, #nav a'));
  const activeIdx = (bs) => bs.findIndex((b) => b.classList.contains('active') || b.classList.contains('on') || b.getAttribute('aria-current') || b.getAttribute('aria-selected') === 'true');

  function cls(el, c, ms) { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); setTimeout(() => el.classList.remove(c), ms); }

  function growCharts() {
    main.querySelectorAll('svg').forEach((s) => {
      const r = s.getBoundingClientRect(); if (r.width < 80 || r.height < 40) return;
      const bars = s.querySelectorAll('rect');
      if (bars.length >= 3) bars.forEach((b, i) => { if (b.getBBox && b.getBBox().height > 1) { b.style.animationDelay = Math.min(i * 12, 240) + 'ms'; cls(b, 'm3-bar', 800); } });
      else if (s.querySelector('path, polyline')) cls(s, 'm3-reveal', 700);
    });
    main.querySelectorAll('[style*="width"]').forEach((el) => { if (/%$/.test(el.style.width) && !el.children.length && el.offsetHeight <= 24) cls(el, 'm3-barx', 600); });
    main.querySelectorAll('.fab').forEach((f) => cls(f, 'm3-pop', 400));
  }

  function rowGhost(o) {
    const par = o.parentPath == null ? null : byPath(o.parentPath);
    if (!par) return;
    const g = o.el; g.classList.add('m3-ghost', 'm3-ghost-row'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
    g.style.position = 'absolute'; g.style.width = o.rect.width + 'px'; g.style.height = o.rect.height + 'px';
    par.appendChild(g);
    const now = g.getBoundingClientRect();
    g.style.translate = (o.rect.left - now.left) + 'px ' + (o.rect.top - now.top) + 'px';
    setTimeout(() => g.remove(), 260);
  }
  function byPath(p) { let el = main; if (p) for (const i of p.split('.')) { el = el && el.children[+i]; } return el; }

  function countUp(el, from, to, text) {
    const m = text.match(NUM), sep = (m[1].match(/[   ]/) || [' '])[0], suf = m[2] || '', t0 = performance.now();
    const fmt = (n) => { const s = String(Math.abs(n)); const g = Math.abs(to) >= 1000 || Math.abs(from) >= 1000 ? (m[1].match(/[   ]/) ? s.replace(/\B(?=(\d{3})+(?!\d))/g, sep) : s) : s; return (n < 0 ? '-' : '') + g + suf; };
    const step = (now) => { if (!el.isConnected || el.textContent !== cur) return; const k = Math.min(1, (now - t0) / 450), e = 1 - Math.pow(1 - k, 3); if (k >= 1) { el.textContent = text; return; } cur = fmt(Math.round(from + (to - from) * e)); el.textContent = cur; requestAnimationFrame(step); };
    let cur = el.textContent; requestAnimationFrame(step);
  }

  function onMutate() {
    if (busy || !main) return;
    const p = pending, s = snap; pending = null; snap = null;
    if (reduced() || !p || performance.now() - p.t > 800) return;
    busy = true;
    try {
      if (p.kind === 'tab') { main.classList.remove('m3-fwd', 'm3-back', 'm3-fade'); void main.offsetWidth; main.classList.add(p.dir); setTimeout(() => main.classList.remove(p.dir), 450); growCharts(); return; }
      if (!s) return;
      const rs = rows(), ks = keyed(rs), seen = new Set(ks);
      const added = rs.filter((r, i) => !s.rows.has(ks[i]));
      const gone = Array.from(s.rows).filter(([k]) => !seen.has(k)).map(([, o]) => o);
      if (added.length > 4 && added.length > rs.length / 2) { cls(main, 'm3-fade', 350); growCharts(); return; }
      const done = new Map();
      rs.forEach((r, i) => {
        const o = s.rows.get(ks[i]); if (!o) return;
        const n = r.getBoundingClientRect();
        let dx = o.rect.left - n.left, dy = o.rect.top - n.top;
        let a = r.parentElement; while (a && a !== main && !done.has(a)) a = a.parentElement;
        if (a && done.has(a)) { dx -= done.get(a)[0]; dy -= done.get(a)[1]; }
        done.set(r, [o.rect.left - n.left, o.rect.top - n.top]);
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        if (Math.abs(dy) > innerHeight) return;
        r.animate([{ translate: dx + 'px ' + dy + 'px' }, { translate: '0 0' }], { duration: 300, easing: 'cubic-bezier(.2,0,0,1)' });
      });
      if (added.length <= 4) added.forEach((r) => cls(r, 'm3-enter', 400));
      if (!exact()) {
        if (gone.length <= 4) gone.forEach(rowGhost);
        const now = nums();
        now.forEach((t, k) => { const old = s.nums.get(k); if (old == null || old === t) return; const a = toInt(old), b = toInt(t); if (a === b || Math.abs(b - a) < 2) return; const el = byPath(k); if (el) countUp(el, a, b, t); });
      }
    } finally { obs.takeRecords(); busy = false; }
  }
  const obs = new MutationObserver(onMutate);

  function ripple(e) {
    if (reduced() || e.button > 0) return;
    const t = e.target.closest && e.target.closest('button, .btn, .chip, .seg, [role="button"], [role="tab"], summary, a[href], li[tabindex], label.row');
    if (!t || t.disabled || t.getAttribute('aria-disabled') === 'true') return;
    const r = t.getBoundingClientRect(); if (r.width < 8 || r.height < 8) return;
    const cs = getComputedStyle(t), host = t.closest('dialog[open]') || document.body;
    const box = document.createElement('div'); box.className = 'm3-rip'; box.setAttribute('aria-hidden', 'true');
    Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: cs.borderRadius, color: cs.color });
    const d = Math.hypot(Math.max(e.clientX - r.left, r.right - e.clientX), Math.max(e.clientY - r.top, r.bottom - e.clientY)) * 2;
    const i = document.createElement('i'); Object.assign(i.style, { width: d + 'px', height: d + 'px', left: (e.clientX - r.left - d / 2) + 'px', top: (e.clientY - r.top - d / 2) + 'px' });
    box.appendChild(i); host.appendChild(box);
    const end = () => { removeEventListener('pointerup', end, true); removeEventListener('pointercancel', end, true); setTimeout(() => { box.classList.add('out'); setTimeout(() => box.remove(), 260); }, 120); };
    addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true);
    setTimeout(() => box.isConnected && end(), 1500);
  }

  function dlgGhost(d, rect) {
    if (reduced() || exact() || !rect || !rect.width) return;
    const g = d.cloneNode(true); g.classList.add('m3-ghost', 'm3-ghost-dlg'); g.classList.remove('m3-grow'); g.inert = true; g.setAttribute('aria-hidden', 'true');
    g.removeAttribute('open');
    Object.assign(g.style, { position: 'fixed', left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px', maxHeight: 'none', right: 'auto', bottom: 'auto', margin: '0', display: 'block' });
    const sc = document.createElement('div'); sc.className = 'm3-scrim'; sc.setAttribute('aria-hidden', 'true');
    document.body.append(sc, g); g.setAttribute('open', '');
    setTimeout(() => { g.remove(); sc.remove(); }, 230);
  }
  function snackGhost(sb) {
    if (reduced() || exact()) return;
    const r = sb.__m3rect; if (!r || !r.width) return;
    const g = sb.cloneNode(true); g.hidden = false; g.classList.add('m3-ghost', 'm3-ghost-snack'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
    Object.assign(g.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', right: 'auto', bottom: 'auto', transform: 'none' });
    document.body.appendChild(g); setTimeout(() => g.remove(), 200);
  }

  function start() {
    main = document.querySelector('main'); if (!main) return;
    obs.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });   // hidden: appar som byter flik genom att dölja sektioner (Budget buddy)
    addEventListener('pointerdown', (e) => { lastPt = [e.clientX, e.clientY]; ripple(e); take(); }, true);
    addEventListener('click', (e) => {
      const bs = navButtons(), b = e.target.closest && e.target.closest('.tabbar button, #nav button, .tabbar a, #nav a');
      if (b && bs.includes(b)) { const a = activeIdx(bs), n = bs.indexOf(b); if (a !== n) { pending = { t: performance.now(), kind: 'tab', dir: a < 0 ? 'm3-fade' : (n > a ? 'm3-fwd' : 'm3-back') }; return; } }
      take(); pending = { t: performance.now(), kind: 'flip' };
    }, true);
    addEventListener('change', (e) => {
      take(); pending = { t: performance.now(), kind: 'flip' };
      const t = e.target; if (t.type === 'checkbox' && t.checked && !reduced()) { const p = path(t); requestAnimationFrame(() => { const el = (p && byPath(p)) || t; if (el && el.type === 'checkbox') cls(el, 'm3-tick', 350); }); }
    }, true);
    addEventListener('keydown', (e) => { if (e.key === 'Escape') take(); if (e.key === 'Enter') { take(); pending = { t: performance.now(), kind: 'flip' }; } }, true);
    addEventListener('popstate', () => { take(); pending = { t: performance.now(), kind: 'flip' }; }, true);
    document.addEventListener('close', (e) => { const d = e.target; if (d.tagName === 'DIALOG' && !d.classList.contains('m3-ghost')) dlgGhost(d, snap && snap.dlgs.get(d) || d.__m3rect); }, true);
    // Dialog öppnas: väx från platsen man tryckte på. Snackbar: kom ihåg platsen för att kunna glida bort.
    new MutationObserver((list) => {
      for (const m of list) {
        const el = m.target;
        if (el.tagName === 'DIALOG' && el.open && !el.classList.contains('m3-ghost') && !reduced()) {
          setTimeout(() => { if (el.open) el.__m3rect = el.getBoundingClientRect(); }, 460);
          requestAnimationFrame(() => { const r = el.getBoundingClientRect();
            if (lastPt && r.width) { el.style.transformOrigin = Math.max(0, Math.min(r.width, lastPt[0] - r.left)) + 'px ' + Math.max(0, Math.min(r.height, lastPt[1] - r.top)) + 'px'; cls(el, 'm3-grow', 450); } });
        }
        if (el.id === 'snackbar' && m.attributeName === 'hidden') { if (!el.hidden) requestAnimationFrame(() => { el.__m3rect = el.getBoundingClientRect(); }); else snackGhost(el); }
      }
    }).observe(document.body, { attributes: true, attributeFilter: ['open', 'hidden'], subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

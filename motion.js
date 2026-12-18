// motion.js – Material 3-rörelser för alla appar, gemensam fil från template (2026-12-09). Ändra bara i template/ och kopiera ut oförändrad.
// Vanligt skript, inga beroenden, ändrar aldrig appens data. Rör inte appens DOM utom tillfälliga klasser; spöken är bilder ovanpå.
// - Flikbyte: shared axis (fram/bak efter flikens plats). Stort byte i vyn: fade through.
// - Små ändringar: rader som flyttas glider dit (FLIP), nya glider in, borttagna fälls ihop (spöke), tal räknas upp.
// - Dialoger växer ut från knappen och tonar bort när de stängs; snackbar glider ner. Diagram växer fram.
// Ingen ripple (borttagen 2026-12-09: en ljus platta vid tryck såg billig ut); knapparna har appens formbyte vid tryck.
// Allt stängs av vid "minska rörelse". Under automatiska tester (navigator.webdriver) hoppas spöken och uppräkning över,
// så att räkningar och texter alltid är exakta direkt; self.M3_FORCE = true slår på dem ändå.
(function () {
  'use strict';
  const mq = self.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => !!(mq && mq.matches);
  const exact = () => navigator.webdriver && !self.M3_FORCE;
  const ROWS = 'li, tr, .card, details, [role="button"], [aria-expanded] + *, h2, h3, h4, .sub-h';   // rubriker glider med raderna
  const BARS = 'svg rect, [style*="width"], [style*="height"]';
  const SEL = '.on, .active, [aria-pressed="true"], [aria-checked="true"], [aria-selected="true"]';
  const NUM = /^(-?\d{1,3}(?:[   ]\d{3})+|-?\d+)(\s?[^\d\s]{0,6})$/;
  let chartUntil = 0, fadeUntil = 0, grown = new WeakSet(), snapXY = [0, 0], main = null, snap = null, pending = null, busy = false, lastPt = null;

  const path = (el) => { const p = []; while (el && el !== main) { const par = el.parentElement; if (!par) return null; p.push(Array.prototype.indexOf.call(par.children, el)); el = par; } return el === main ? p.reverse().join('.') : null; };
  const txt = (el) => (el ? el.textContent || '' : '').replace(/\s+/g, ' ').trim().slice(0, 160);
  // Kort känns igen på id eller rubrik (texten inuti ändras när en rad läggs till); rader på id eller text.
  const leaf = (el) => { while (el && el.firstElementChild) el = el.firstElementChild; return el; };   // kortets första text, t.ex. "Lunch"
  const sigOf = (el) => el.tagName + '|' + (el.dataset.id || el.id || (el.classList.contains('card') ? 'card:' + (el.classList[1] || '') + ':' + txt(leaf(el)).slice(0, 40).replace(/[\d\s.,:%+−-]+/g, '#') : txt(el)));
  // 2026-12-10: kort på samma plats och av samma sort (t.ex. Frukost som blir klar och byter text) räknas som samma kort.
  const posKey = (el) => el.parentElement ? (el.classList.contains('card') ? el.classList[1] || 'card' : el.classList[0] || el.tagName) + '|' + path(el.parentElement) + '>' + Array.prototype.indexOf.call(el.parentElement.children, el) : null;
  // 2026-12-10: även det som ligger bredvid korten (t.ex. en förklaring under) glider med när ett kort ändrar höjd.
  const rows = () => { const set = new Set(main.querySelectorAll(ROWS)); main.querySelectorAll('.card').forEach((c) => { const pa = c.parentElement; if (pa) Array.from(pa.children).forEach((k) => { if (!set.has(k) && getComputedStyle(k).position === 'static') set.add(k); }); });
    return Array.from(set).sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1)).slice(0, 400).filter((r) => !r.classList.contains('m3-ghost')); };   // 2026-12-11: dokumentordning – föräldern före barnet, annars gled barnet dubbelt så långt
  const keyed = (list) => { const n = new Map(); return list.map((el) => { const s = sigOf(el); const k = s + '#' + (n.get(s) || 0); n.set(s, (n.get(s) || 0) + 1); return k; }); };
  const nums = () => { const m = new Map(); main.querySelectorAll('*').forEach((el) => { if (el.children.length || !el.textContent) return; const t = el.textContent.trim(); if (t.length < 16 && NUM.test(t)) m.set(path(el), t); }); return m; };
  const toInt = (t) => parseInt(t.match(NUM)[1].replace(/[   ]/g, ''), 10);

  // Ett diagrams avtryck: staplarnas läge och höjd. Samma avtryck före och efter = samma diagram.
  const chartSig = (s) => Array.from(s.querySelectorAll('rect')).map((r) => (r.getAttribute('x') || '') + ',' + (r.getAttribute('y') || '') + ',' + (r.getAttribute('height') || '')).join(';');
  const groupSig = (list) => list.map((b) => b.style.height).join(';');
  function chartSigs() { const set = new Set(); main.querySelectorAll('svg').forEach((s) => set.add(chartSig(s))); htmlGroups().forEach((l) => set.add(groupSig(l))); return set; }
  function htmlGroups(late) {
    const hb = Array.from(main.querySelectorAll('[style*="height"]')).filter((b) => /%$/.test(b.style.height) && !b.children.length && !(late && grown.has(b)) && !b.closest('.m3-ghost'));
    const groups = new Map(); hb.forEach((b) => { const g = b.closest('.strip, [role="img"]') || (b.parentElement && b.parentElement.parentElement); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(b); });
    return Array.from(groups.values());
  }
  let keep = null;   // avtryck från före ändringen; null = allt får växa
  function take() {
    if (!main || reduced()) return;
    const rs = rows();
    // D75 (2026-12-16): långa listor mäts inte rad för rad – mätningen kostar mer än glidningen ger. Men vyernas lägen sparas ändå,
    // annars fick ett vybyte från en lång lista (Footballs tabell → lag, och Bakåt) ingen övergång alls (2026-12-16 kväll).
    const light = rs.length > 150, ks = light ? [] : keyed(rs);
    const os = light ? [] : rs.map((r) => ({ el: r, rect: r.getBoundingClientRect(), parentPath: path(r.parentElement), parentCls: r.parentElement ? r.parentElement.className : null }));
    snap = { light, y: scrollY, x: scrollX, t: performance.now(), byEl: new Map(os.map((o) => [o.el, o])), rows: new Map(os.map((o, i) => [ks[i], o])), byPos: new Map(os.map((o, i) => [posKey(o.el), [ks[i], o]])), nums: nums(), dlgs: new Map() };
    document.querySelectorAll('dialog[open]').forEach((d) => snap.dlgs.set(d, dlgRect(d)));
    snap.kids = shown(); snap.tab = activeIdx(navButtons());   // 2026-12-16: vald flik – byter Bakåt flik är det alltid ett vybyte
    snap.charts = chartSigs();   // 2026-12-12: diagram som redan syns växer inte om när något annat ändras (Power buddy: Imorgon fälldes ut och Idag växte igen)
    snap.boxes = new Map(); Array.from(main.children).forEach((k) => { snap.boxes.set(k, k.getBoundingClientRect()); Array.from(k.children).forEach((c) => snap.boxes.set(c, c.getBoundingClientRect())); });   // för utgående vy (viewOut)
    snap.sel = new Set(Array.from(main.querySelectorAll(SEL)).map(path));
    snap.bars = new Map(); main.querySelectorAll(BARS).forEach((b) => { const r = b.getBoundingClientRect(); if (r.width || r.height) snap.bars.set(path(b), [r.width, r.height]); });
  }
  // 2026-12-11: vilka av mains barn som syns – appar som byter vy genom att dölja sektioner (Football, Budget buddy).
  // 2026-12-11 kväll: samma element som döljs eller visas – inte klassnamn (Power buddy byter klass på kortet vid omritning och hela vyn gled).
  const shown = () => new Map(Array.from(main.children).map((k) => [k, k.hidden]));
  const swapped = (old) => Array.from(main.children).some((k) => old.has(k) && old.get(k) !== k.hidden);
  const navButtons = () => Array.from(document.querySelectorAll('.tabbar button, #nav button, .tabbar a, #nav a'));
  const activeIdx = (bs) => bs.findIndex((b) => b.classList.contains('active') || b.classList.contains('on') || b.getAttribute('aria-current') || b.getAttribute('aria-selected') === 'true');

  // 2026-12-16 (snabbare): tvinga omberäkning (offsetWidth) bara när klassen redan sitter och animeringen måste börja om –
  // förut en hel layout per element, varvat med läsningar (layout thrashing, ca 80 ms per flikbyte på en långsam telefon).
  function cls(el, c, ms) { if (el.classList.contains(c)) { el.classList.remove(c); void el.offsetWidth; } el.classList.add(c); el.__m3 = { c, t: performance.now(), ms, d: parseFloat(el.style.animationDelay) || 0 }; setTimeout(() => el.classList.remove(c), ms); }
  // 2026-12-12: appen ritar om samma vy medan den tonar in (t.ex. Power buddy när priserna kommit): det nya elementet fortsätter
  // det gamlas animering där den var (negativ fördröjning) i stället för att börja om från osynligt – det var blinket.
  const carried = new WeakSet();
  function carry(list) {
    const rem = [], add = [];
    list.forEach((m) => { m.removedNodes.forEach((n) => { if (n.nodeType === 1 && !n.classList.contains('m3-ghost')) rem.push(n); }); m.addedNodes.forEach((n) => { if (n.nodeType === 1 && n.isConnected) add.push(n); }); });
    if (!rem.length || !add.length) return;
    const now = performance.now(), used = new Set();
    add.forEach((n) => {
      const g = rem.find((r) => !used.has(r) && r.tagName === n.tagName && r.className.toString().replace(/\bm3-\S+/g, '').trim() === n.className.toString().replace(/\bm3-\S+/g, '').trim());
      if (!g) return; used.add(g);
      const walk = (a, b) => {
        carried.add(b); if (b.tagName === 'svg' || b.tagName === 'SVG') grown.add(b);
        const m = a.__m3;
        if (m && now - m.t < m.ms) { const left = m.ms - (now - m.t); b.classList.add(m.c); b.style.animationDelay = (m.d - (now - m.t)) + 'ms'; b.__m3 = { c: m.c, t: m.t, ms: m.ms, d: m.d };
          if (a.style.transformOrigin) b.style.transformOrigin = a.style.transformOrigin;
          setTimeout(() => { b.classList.remove(m.c); b.style.animationDelay = ''; }, left); }
        else if (b.style && /%$/.test(b.style.height || '')) grown.add(b);   // HTML-stapel som redan vuxit: växer inte om
        const ak = a.children, bk = b.children;
        for (let i = 0; i < bk.length; i++) { const x = ak[i], y = bk[i]; if (x && x.tagName === y.tagName) walk(x, y); else { carried.add(y); y.querySelectorAll('*').forEach((z) => carried.add(z)); } }
      };
      walk(g, n);
    });
  }

  // Ny vy: hela vyn glider (shared axis), korten tonar in ett i taget uppifrån (bara de som syns).
  function viewIn(dir, origin) {
    fadeUntil = performance.now() + 1500;
    // Barnen glider, inte main: en transform på main gör att fasta knappar (FAB) och klistrade rader hoppar under animeringen.
    const kids = Array.from(main.children).filter((k) => !k.hidden && k.offsetParent !== null || getComputedStyle(k).position === 'fixed');
    // Läs först (läge och position för alla), skriv sedan – annars räknas layouten om för varje element.
    const info = kids.map((k) => [k, getComputedStyle(k).position, origin ? k.getBoundingClientRect() : null]);
    info.forEach(([k, pos, r]) => {
      if (pos === 'fixed' || pos === 'sticky') { cls(k, 'm3-fade', 450); return; }
      if (origin) { k.style.transformOrigin = '50% ' + Math.round(origin.top + origin.height / 2 - r.top) + 'px'; cls(k, 'm3-expand', 450); setTimeout(() => { k.style.transformOrigin = ''; }, 460); return; }
      cls(k, dir, 450);
    });
    if (origin) return growCharts();
    if (dir === 'm3-through') { growCharts(); pillIn(); return; }   // en enda rörelse för hela vyn, inga kort som kommer var för sig
    let i = 0; const stag = [];
    for (const c of main.querySelectorAll('.card, section > h2, .view > *')) {
      if (stag.length >= 8) break;
      if (c.closest('[hidden]') || kids.includes(c)) continue;   // 2026-12-10: ett element som redan glider får ingen andra animering (blinkade och skakade)
      const r = c.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0 || !r.height) continue;   // 2026-12-10: bara kort som syns
      stag.push(c);
    }
    stag.forEach((c) => {
      c.style.animationDelay = (i++ * 30) + 'ms'; cls(c, 'm3-stagger', 400 + i * 30);
      setTimeout(() => { c.style.animationDelay = ''; }, 420 + i * 35);
    });
    growCharts(); pillIn();
  }
  // Menyradens markering växer ut från mitten (M3 active indicator).
  function pillIn() {
    requestAnimationFrame(() => {
      const bs = navButtons(), b = bs[activeIdx(bs)]; if (!b) return;
      const pill = b.querySelector('.pill, :scope > span:first-child');
      if (pill) cls(pill, 'm3-pill', 450);
      main.querySelectorAll('.fab, [class*="fab"]').forEach((f) => { if (getComputedStyle(f).position === 'fixed') cls(f, 'm3-pop', 400); });
    });
  }
  // 2026-12-12: utgående vy. Appen byter vyn på en gång, så den gamla försvann en bildruta innan den nya tonat in (tom skärm = blink).
  // Den gamla vyns delar ligger nu kvar som bilder där de var och tonar ut åt motsatt håll medan den nya kommer in.
  function viewOut(list, s, dir) {
    // 2026-12-18: tonar inget gammalt bort (inga spöken) väntar den nya vyn inte 90 ms – annars blinkar en tom skärm.
    const now = () => main.querySelectorAll('.m3-fwd, .m3-back, .m3-through, .m3-expand, .m3-pg-fwd, .m3-pg-back').forEach((k) => { k.style.animationDelay = '0ms'; setTimeout(() => { k.style.animationDelay = ''; }, 500); });
    if (!s || !s.boxes || exact()) return now();
    const olds = [];
    list.forEach((m) => m.removedNodes.forEach((n) => { if (n.nodeType === 1 && s.boxes.has(n) && m.target.isConnected) olds.push([n, s.boxes.get(n), m.target]); }));
    s.boxes.forEach((r, k) => { if (k.isConnected && k.parentElement === main && k.hidden && s.kids && s.kids.get(k) === false) olds.push([k.cloneNode(true), r, main, true]); });   // vyer som döljs (Football, Budget buddy)
    const dx = dir === 'm3-fwd' ? -24 : dir === 'm3-back' ? 24 : 0, thr = dir === 'm3-through';
    const vis = olds.filter(([, r]) => r.width && r.height && r.bottom > 0 && r.top < innerHeight).slice(0, 12);
    if (!vis.length) return now();
    vis.forEach(([n, r, par, kept]) => {
      const g = n; g.hidden = false; g.classList.add('m3-ghost'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
      // 2026-12-12: en kopia av en vy som bara döljs behåller sina id (en kort stund): appens regler som #lista .rad gäller då även
      // spöket, som annars tappade sin stil och såg trasigt ut medan det tonade bort. Originalet ligger före i dokumentet,
      // så getElementById hittar fortfarande det. Borttagna noder (det enda exemplaret) får aldrig behålla sina id.
      if (!kept) { g.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id')); if (g.id) g.removeAttribute('id'); }
      Object.assign(g.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', boxSizing: 'border-box', zIndex: '1', pointerEvents: 'none', animation: 'none' });
      par.appendChild(g);   // samma förälder: appens regler (t.ex. #app .card) gäller fortfarande
      // 2026-12-12: alltid 90 ms (fade through): gammalt och nytt syns aldrig samtidigt förskjutna (dubbelbild = ryckigt).
      const a = g.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: (dx / 3) + 'px 0' }], { duration: 90, easing: 'linear', fill: 'forwards' });
      a.onfinish = () => g.remove(); setTimeout(() => g.remove(), 400);
    });
  }
  // Vyns delar: barnen till main (eller till dess enda barn, några nivåer ner), med sin text.
  function parts() {
    let box = main; for (let i = 0; i < 3; i++) { const k = Array.from(box.children).filter((c) => !c.hidden); if (k.length !== 1) break; box = k[0]; }
    return Array.from(box.children).filter((c) => !c.hidden).map((c) => [c, (c.textContent || '').replace(/\s+/g, ' ').trim()]);
  }
  function growCharts(late) {
    if (!late) chartUntil = performance.now() + 1500;
    // 2026-12-16 (snabbare): först alla mätningar (storlek, getBBox, höjd), sedan alla klasser och fördröjningar – förut
    // räknades layouten om för varje diagram och varje stapel.
    const plan = [];
    main.querySelectorAll('svg').forEach((s) => {
      const r = s.getBoundingClientRect(); if (r.width < 80 || r.height < 40 || (late && grown.has(s)) || s.closest('.m3-ghost')) return; grown.add(s);
      if (keep && keep.has(chartSig(s))) return;
      // Staplar (helst rect.bar): växer upp från nederkanten i en våg från vänster till höger. Bakgrunder och tryckytor rörs inte.
      let bars = Array.from(s.querySelectorAll('rect.bar')); const marked = bars.length > 0;
      if (!marked) { const all = Array.from(s.querySelectorAll('rect')), H = s.getBBox ? s.getBBox().height : 0;
        bars = all.filter((b) => { if (/\b(hit|band|bg)\b/.test(b.getAttribute('class') || '') || !b.getBBox) return false; const h = b.getBBox().height; return h > 1 && h < H * 0.98; }); }
      plan.push([s, bars, marked, !!s.querySelector('path, polyline')]);
    });
    const barx = late ? [] : Array.from(main.querySelectorAll('[style*="width"]')).filter((el) => /%$/.test(el.style.width) && !el.children.length && el.offsetHeight <= 24);
    plan.forEach(([s, bars, marked, line]) => {
      const n = bars.length;
      if (n >= (marked ? 1 : 2)) bars.forEach((b, i) => { if (n >= 3) b.style.animationDelay = Math.round(i / n * 260) + 'ms'; cls(b, 'm3-bar', 900); if (n >= 3) setTimeout(() => { b.style.animationDelay = ''; if (!b.getAttribute('style')) b.removeAttribute('style'); }, 900); });
      else if (line) cls(s, 'm3-reveal', 700);
    });
    // HTML-staplar (höjd i %, t.ex. Power buddys månad): samma våg uppåt, grupperade per diagram.
    htmlGroups(late).forEach((list) => { if (list.length < 3) return; if (keep && keep.has(groupSig(list))) { list.forEach((b) => grown.add(b)); return; } const n = list.length; list.forEach((b, i) => { grown.add(b); b.style.transformOrigin = '50% 100%'; b.style.animationDelay = Math.round(i / n * 260) + 'ms'; cls(b, 'm3-bar', 900); setTimeout(() => { b.style.animationDelay = ''; }, 900); }); });
    if (late) return;
    barx.forEach((el) => cls(el, 'm3-barx', 600));
    main.querySelectorAll('.fab').forEach((f) => cls(f, 'm3-pop', 400));
  }

  function rowGhost(o) {
    if (o.el.isConnected) return;   // 2026-12-11: finns kvar (bara ny text) – annars flyttades och raderades ett levande element (Football: #hint-team försvann)
    const par = o.parentPath == null ? null : byPath(o.parentPath);
    if (!par || (o.parentCls != null && par.className !== o.parentCls)) return;   // 2026-12-10: föräldern byttes (t.ex. kortet fälldes ihop): inget spöke
    const g = o.el; g.classList.add('m3-ghost', 'm3-ghost-row'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
    g.style.position = 'absolute'; g.style.width = o.rect.width + 'px'; g.style.height = o.rect.height + 'px';
    par.appendChild(g);
    const now = g.getBoundingClientRect();
    g.style.translate = (o.rect.left + (snapXY[0] - scrollX) - now.left) + 'px ' + (o.rect.top + (snapXY[1] - scrollY) - now.top) + 'px';
    setTimeout(() => g.remove(), 260);
  }
  // Kortet blev lägre och byttes ut: det gamla kortet ligger kvar ovanpå och klipps nerifrån upp till den nya höjden.
  function cardShrink(o, r, d) {
    const par = r.parentElement; if (!par || exact()) return;
    const g = o.el, rad = getComputedStyle(r).borderRadius; g.classList.add('m3-ghost'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
    Object.assign(g.style, { position: 'absolute', width: o.rect.width + 'px', height: o.rect.height + 'px', margin: '0', zIndex: '1', pointerEvents: 'none' });
    g.querySelectorAll('[class*="m3-"]').forEach((c) => { c.getAnimations && c.getAnimations().forEach((a) => a.cancel()); });
    par.insertBefore(g, r);
    const now = g.getBoundingClientRect(), nr = r.getBoundingClientRect();
    g.style.translate = (nr.left - now.left) + 'px ' + (nr.top - now.top) + 'px';
    // 2026-12-12: det gamla tonar bort snabbt medan det klipps – det nya syns direkt under (förut stod det gamla kvar hela tiden och det nya poppade upp sist: segt).
    const a = g.animate([{ clipPath: `inset(0 0 0 0 round ${rad})`, opacity: 1 }, { opacity: 0, offset: .55 }, { clipPath: `inset(0 0 ${d}px 0 round ${rad})`, opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' });
    a.onfinish = () => g.remove(); setTimeout(() => g.remove(), 2000);
  }
  function byPath(p) { let el = main; if (p) for (const i of p.split('.')) { el = el && el.children[+i]; } return el; }

  function countUp(el, from, to, text) {
    const m = text.match(NUM), sep = (m[1].match(/[   ]/) || [' '])[0], suf = m[2] || '', t0 = performance.now();
    const fmt = (n) => { const s = String(Math.abs(n)); const g = Math.abs(to) >= 1000 || Math.abs(from) >= 1000 ? (m[1].match(/[   ]/) ? s.replace(/\B(?=(\d{3})+(?!\d))/g, sep) : s) : s; return (n < 0 ? '-' : '') + g + suf; };
    const step = (now) => { if (!el.isConnected || el.textContent !== cur) return; const k = Math.min(1, (now - t0) / 450), e = 1 - Math.pow(1 - k, 3); if (k >= 1) { el.textContent = text; obs.takeRecords(); return; } cur = fmt(Math.round(from + (to - from) * e)); el.textContent = cur; obs.takeRecords(); requestAnimationFrame(step); };   // 2026-12-11: egen text är ingen ändring i appen (startade om glidningarna varje bildruta)
    let cur = el.textContent; requestAnimationFrame(step);
  }

  function onMutate(list) {
    if (busy || !main) return;
    // Diagram som ritas strax efter ett vybyte (data som läses in efteråt, t.ex. Power buddys månad) växer också fram.
    if (!pending && performance.now() < chartUntil && !reduced()) {
      busy = true;
      try {
        carry(list || []);
        growCharts(true);
        // Innehåll som kommer strax efter vybytet (t.ex. en tabell från cachen) tonar in i stället för att poppa upp.
        // 2026-12-16 (snabbare): läs alla höjder först, sätt klasserna sedan (förut en layout per ny rad – ca 80 ms för en tabell).
        if (performance.now() < fadeUntil) { const add = []; (list || []).forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1 && !carried.has(n) && !n.closest('.m3-fade, .m3-fwd, .m3-back, .m3-stagger')) add.push(n); }));
          add.filter((n) => n.offsetHeight > 40).forEach((n) => cls(n, 'm3-fade', 400)); }
      } finally { obs.takeRecords(); busy = false; }
      return;
    }
    const p = pending, s = snap; pending = null; snap = null; keep = p && p.kind !== 'chart' && s && s.charts || null;
    if (reduced() || !p || performance.now() - p.t > 800) return;
    busy = true;
    try {
      if (p.kind === 'tab') { viewIn('m3-through'); viewOut(list || [], s, 'm3-through'); return; }   // 2026-12-12: fade through (M3 för menyraden)   // viewOut efter: spökena ska inte få vyns animering
      if (p.kind === 'chart') { grown = new WeakSet(); growCharts(); return; }
      if (p.kind === 'page') {   // bara delarna som ändrats glider; rubriker som är kvar står still
        if (s && s.kids && swapped(s.kids)) { viewIn(p.dir); viewOut(list || [], s, p.dir); return; }   // 2026-12-16: pilen bytte hela vyn (t.ex. ← på Footballs lagsida): vyövergång
        const now = parts(); let n = 0;
        // Från den första delen som ändrats och nedåt glider allt tillsammans (annars rör sig halva vyn och resten hoppar).
        let from = now.findIndex(([, t]) => !p.parts.some(([, o]) => o === t));
        if (from >= 0) now.slice(from).map(([el]) => [el, getComputedStyle(el).position]).forEach(([el, pos]) => { if (pos === 'fixed' || pos === 'sticky') return; cls(el, p.dir === 'm3-fwd' ? 'm3-pg-fwd' : 'm3-pg-back', 450); n++; });
        if (!n) viewIn(p.dir); else growCharts();
        viewOut(list || [], s, p.dir);   // 2026-12-12: det gamla innehållet glider ut medan det nya glider in (doppet till 55 % syntes som blink)
        return;
      }
      if (!s) return;
      if (p.from === 'pop' && s.tab >= 0 && activeIdx(navButtons()) !== s.tab) { viewIn('m3-back'); viewOut(list || [], s, 'm3-back'); return; }   // Bakåt till en annan flik (även med få rader, t.ex. Task buddy)
      if (s.kids && swapped(s.kids)) { viewIn(p.from === 'pop' ? 'm3-back' : 'm3-fwd'); viewOut(list || [], s, p.from === 'pop' ? 'm3-back' : 'm3-fwd'); return; }   // en annan sektion visas = ny vy
      if (s.light) return;   // lång lista: ingen radglidning (D75)
      const rs = rows(), ks = keyed(rs), seen = new Set(ks);
      // Saknas en match på text: samma plats och sort (byPos). Den gamla nyckeln räknas då inte som borta.
      rs.forEach((r, i) => { if ((s.byEl && s.byEl.has(r)) || s.rows.has(ks[i])) return; const pk = posKey(r), hit = pk && s.byPos && s.byPos.get(pk); if (hit && !seen.has(hit[0])) { seen.add(hit[0]); s.rows.set(ks[i], hit[1]); } });
      const added = rs.filter((r, i) => !(s.byEl && s.byEl.has(r)) && !s.rows.has(ks[i]));
      const gone = Array.from(s.rows).filter(([k]) => !seen.has(k)).map(([, o]) => o);
      if (!p.toggle && ((added.length > 4 && added.length > rs.length / 2) || (gone.length >= 2 && gone.length >= s.rows.size / 2 && added.length >= rs.length / 2))) { viewIn(p.from === 'pop' ? 'm3-back' : 'm3-fwd', p.origin); viewOut(list || [], s, p.origin ? 'm3-fade' : p.from === 'pop' ? 'm3-back' : 'm3-fwd'); return; }   // stort byte = ny vy (från en rad: växer ut från raden)
      const done = new Map(), matched = new Set(rs.filter((r, i) => (s.byEl && s.byEl.has(r)) || s.rows.has(ks[i])));
      const left = new Map();   // pågående glidningar avbryts före mätningen; kvarvarande tid sparas
      rs.forEach((r) => r.getAnimations().forEach((a) => { if (a.playState === 'running' && a.effect && a.effect.getKeyframes().some((k) => k.translate)) { left.set(r, Math.max(120, Math.round(300 * (1 - (a.effect.getComputedTiming().progress || 0))))); a.cancel(); } }));
      const nr = rs.map((r) => r.getBoundingClientRect());   // mät allt först: en startad glidning flyttar barnens mätvärden
      rs.forEach((r, i) => {
        const o = (s.byEl && s.byEl.get(r)) || s.rows.get(ks[i]); if (!o) return;   // samma element först, annars samma text
        const up = r.parentElement && r.parentElement.closest(ROWS);
        if (up && main.contains(up) && !done.has(up)) return;   // inre rad vars förälder inte glider (ny eller okänd): följer med föräldern
        const n = nr[i];
        const ox = o.rect.left + s.x - scrollX, oy = o.rect.top + s.y - scrollY;   // sidans koordinater: appen kan ha skrollat
        let dx = ox - n.left, dy = oy - n.top;
        let a = r.parentElement; while (a && a !== main && !done.has(a)) a = a.parentElement;
        if (a && done.has(a)) { dx -= done.get(a)[0]; dy -= done.get(a)[1]; }
        done.set(r, [ox - n.left, oy - n.top]);
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        if (Math.abs(dy) > innerHeight) return;
        // 2026-12-10: glider raden redan (omritning mitt i en glidning): fortsätt därifrån på den tid som är kvar, ingen ny fartökning.
        const rest = left.get(r), dur = rest || 300, ease = rest ? 'cubic-bezier(0,0,.2,1)' : 'cubic-bezier(.2,0,0,1)';
        r.animate([{ translate: dx + 'px ' + dy + 'px' }, { translate: '0 0' }], { duration: dur, easing: ease });
      });
      if (added.length <= 4) added.forEach((r) => cls(r, 'm3-enter', 400));
      // Kort som växer: visa den nya delen med en klippning som öppnas (inga omflöden), nytt innehåll tonar in.
      rs.forEach((r, i) => {
        const o = s.rows.get(ks[i]); if (!o || !(r.classList.contains('card') || r.tagName === 'DETAILS')) return;
        const h = r.getBoundingClientRect().height, d = h - o.rect.height;
        if (d <= -8 && o.el !== r && !o.el.isConnected) { cardShrink(o, r, -d); return; }   // 2026-12-10: ihopfällning = utfällning baklänges
        if (d < 8) return;
        const rad = getComputedStyle(r).borderRadius;
        r.animate([{ clipPath: `inset(0 0 ${d}px 0 round ${rad})` }, { clipPath: `inset(0 0 0 0 round ${rad})` }], { duration: 320, easing: 'cubic-bezier(.2,0,0,1)' });
        Array.from(r.querySelectorAll('*')).filter((c) => { if (!c.offsetParent || c.parentElement.closest('.m3-soft')) return false; const row = c.closest(ROWS); if (row && row !== r && matched.has(row)) return false; return c.getBoundingClientRect().top - r.getBoundingClientRect().top >= o.rect.height - 4; }).slice(0, 12).forEach((c) => cls(c, 'm3-soft', 360));   // rader som bara flyttat hit tonar inte
      });
      // Staplar och mätare som ändrats glider från det gamla värdet (skalning från vänster/nederkant).
      main.querySelectorAll(BARS).forEach((b) => {
        const o = s.bars && s.bars.get(path(b)); if (!o) return; const r = b.getBoundingClientRect();
        const sx = r.width > 1 && Math.abs(r.width - o[0]) > 1 && Math.abs(r.height - o[1]) < 1 ? o[0] / r.width : 1;
        const sy = r.height > 1 && Math.abs(r.height - o[1]) > 1 && Math.abs(r.width - o[0]) < 1 ? o[1] / r.height : 1;
        if (sx === 1 && sy === 1) return;
        b.style.transformBox = 'fill-box'; b.style.transformOrigin = sy !== 1 ? '50% 100%' : '0 50%';
        b.animate([{ scale: sx + ' ' + sy }, { scale: '1 1' }], { duration: 500, easing: 'cubic-bezier(.2,0,0,1)' });
      });
      // Nyss valt (chip, knapp i grupp, flik i vyn): liten studs.
      if (s.sel) main.querySelectorAll(SEL).forEach((el) => { if (!s.sel.has(path(el))) cls(el, 'm3-sel', 380); });
      if (!exact()) {
        snapXY = [s.x, s.y];
        if (gone.length <= 4) gone.filter((o) => !o.el.classList.contains('card') && o.rect.height < 140).forEach(rowGhost);
        const now = nums();   // 2026-12-10: orimligt hopp (tecken eller >3×) = annat tal, ingen uppräkning
        now.forEach((t, k) => { const old = s.nums.get(k); if (old == null || old === t) return; const a = toInt(old), b = toInt(t); if (a === b || Math.abs(b - a) < 2) return; if ((a < 0) !== (b < 0) || Math.max(Math.abs(a), Math.abs(b)) > 3 * Math.max(1, Math.min(Math.abs(a), Math.abs(b)))) return; const el = byPath(k); if (el) countUp(el, a, b, t); });
      }
    } finally { obs.takeRecords(); busy = false; keep = null; }
    if (p.kind === 'flip') follow(p.t);
  }
  // 2026-12-10: appar som ritar om en gång till strax efter trycket (t.ex. avbockad vara som flyttas till Klara):
  // ögonblicksbild varje bildruta i upp till 800 ms, så att även den omritningen glider i stället för att blinka.
  function follow(t0) {
    const tick = () => { if (pending && pending.t !== t0) return; if (performance.now() - t0 > 800) { if (pending && pending.follow) { pending = null; snap = null; } return; }
      take(); pending = { t: t0, kind: 'flip', follow: true }; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  const obs = new MutationObserver(onMutate);

  // 2026-12-09: dialogens plats utan transform (mätt mitt i uppväxten blev spöket fel placerat)
  function dlgRect(d) { return { left: d.offsetLeft, top: d.offsetTop, width: d.offsetWidth, height: d.offsetHeight }; }
  function dlgGhost(d, rect) {
    if (reduced() || exact() || !rect || !rect.width) return;
    const g = d.cloneNode(true); g.classList.add('m3-ghost', 'm3-ghost-dlg'); g.classList.remove('m3-grow'); g.inert = true; g.setAttribute('aria-hidden', 'true');
    g.removeAttribute('open');
    Object.assign(g.style, { position: 'fixed', left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px', maxHeight: 'none', right: 'auto', bottom: 'auto', margin: '0', display: 'block' });
    const sc = document.createElement('div'); sc.className = 'm3-scrim'; sc.setAttribute('aria-hidden', 'true');
    document.body.append(sc, g); g.setAttribute('open', '');
    setTimeout(() => { g.remove(); sc.remove(); }, 360);   // 2026-12-16: efter utglidningen (340 ms)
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
    obs.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] });   // open (2026-12-10): utfällning glider samma bildruta (toggle kom en bild för sent och raderna blinkade); hidden: appar som byter flik genom att dölja sektioner (Budget buddy)
    addEventListener('pointerdown', (e) => { lastPt = [e.clientX, e.clientY]; take(); }, true);
    addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('[data-m3="none"]')) { pending = null; snap = null; return; }   // 2026-12-12: appen animerar själv (t.ex. Footballs Enkel/Hel/Form)
      const bs = navButtons(), b = e.target.closest && e.target.closest('.tabbar button, #nav button, .tabbar a, #nav a');
      if (b && bs.includes(b)) { const a = activeIdx(bs), n = bs.indexOf(b); if (a !== n) { pending = { t: performance.now(), kind: 'tab', dir: a < 0 ? 'm3-fade' : (n > a ? 'm3-fwd' : 'm3-back') }; return; } }
      // Växlare utanför vyn (t.ex. 15m/60m i toppen): diagrammet växer fram på nytt (2026-12-10).
      const tg = e.target.closest && e.target.closest('[role="group"] button, [aria-pressed], .topbar button');   // 2026-12-16: även knappar i toppraden (Powers elområde): tomt kort i två bildrutor annars
      if (tg && !main.contains(tg) && !tg.closest('.tabbar, #nav, dialog')) { pending = { t: performance.now(), kind: 'chart' }; return; }
      // 2026-12-11: flikar inne i en vy (.seg/role=tab, t.ex. Senaste · Varor · Rätter): sidledsglidning efter flikens plats (innehållet byts, radglidning syntes inte).
      const sg = e.target.closest && e.target.closest('.seg, [role="tab"]');
      if (sg && main.contains(sg) && sg.parentElement) {
        const grp = Array.from(sg.parentElement.children).filter((x) => x.matches('.seg, [role="tab"]')), n = grp.indexOf(sg);
        const a = grp.findIndex((x) => x.classList.contains('on') || x.getAttribute('aria-pressed') === 'true' || x.getAttribute('aria-selected') === 'true');
        if (grp.length >= 2 && a >= 0 && a !== n) { take(); pending = { t: performance.now(), kind: 'page', dir: n > a ? 'm3-fwd' : 'm3-back', parts: parts() }; return; }
      }
      // Pilknappar (föregående/nästa dag, vecka, månad): sidledsglidning åt rätt håll i stället för rad-animeringar.
      const pg = e.target.closest && e.target.closest('button, a');
      if (pg && main.contains(pg)) {
        const lab = (pg.getAttribute('aria-label') || pg.title || '') + ' ' + pg.textContent.trim();
        const md = pg.dataset.m3Dir;   // 2026-12-16: knappen anger själv riktningen (t.ex. "Idag" från en annan dag), fwd eller back
        if (md === 'fwd' || md === 'back') { take(); pending = { t: performance.now(), kind: 'page', dir: md === 'fwd' ? 'm3-fwd' : 'm3-back', parts: parts() }; return; }
        const tx = pg.textContent.trim(), back = /föreg|förra|tidigare|dagen före|prev|previous|earlier|day before/i.test(lab) || /^[◀‹←❮<]$/.test(tx), fwd = /nästa|senare|dagen efter|next|later|day after/i.test(lab) || /^[▶›→❯>]$/.test(tx);
        if (back !== fwd && lab.length < 40) { take(); pending = { t: performance.now(), kind: 'page', dir: fwd ? 'm3-fwd' : 'm3-back', parts: parts() }; return; }   // take: svep klickar knappen utan pointerdown
      }
      const row = e.target.closest && e.target.closest(ROWS + ', .case-row, [class*="-row"]');
      take(); pending = { t: performance.now(), kind: 'flip', origin: row && main.contains(row) ? row.getBoundingClientRect() : null, toggle: !!(e.target.closest && e.target.closest('[aria-expanded], summary')) };   // 2026-12-12: utfällning är aldrig en ny vy
    }, true);
    addEventListener('change', (e) => {
      take(); pending = { t: performance.now(), kind: 'flip' };
      const t = e.target; if (t.type === 'checkbox' && t.checked && !reduced()) { const p = path(t); requestAnimationFrame(() => { const el = (p && byPath(p)) || t; if (el && el.type === 'checkbox') cls(el, 'm3-tick', 350); }); }
    }, true);
    // Skrivning i ett sökfält som filtrerar en lista: raderna som är kvar glider ihop.
    addEventListener('input', (e) => { const t = e.target; if (t.matches && t.matches('input[type=search], input:not([type]), input[type=text]') && main.contains(t)) { take(); pending = { t: performance.now(), kind: 'flip', typing: true }; } }, true);
    addEventListener('keydown', (e) => { if (e.key === 'Escape') take(); if (e.key === 'Enter') { take(); pending = { t: performance.now(), kind: 'flip' }; } }, true);
    // Utfällning (<details>) ändrar inte innehållet: kör samma rad-glidning direkt, så raderna under inte hoppar.
    // 2026-12-11: sköts nu av observatören (attributet open) samma bildruta; toggle-händelsen kom efteråt och glidningen startade en gång till (blink i Shopping buddys Statistik).
    document.addEventListener('close', (e) => { const d = e.target; if (d.classList) d.classList.remove('m3-grow'); if (d.tagName === 'DIALOG' && !d.classList.contains('m3-ghost')) dlgGhost(d, snap && snap.dlgs.get(d) || d.__m3rect); }, true);
    // Dialog öppnas: väx från platsen man tryckte på. Snackbar: kom ihåg platsen för att kunna glida bort.
    new MutationObserver((list) => {
      for (const m of list) {
        const el = m.target;
        if (el.tagName === 'DIALOG' && el.open && !el.classList.contains('m3-ghost') && !reduced()) {
          setTimeout(() => { if (el.open) el.__m3rect = dlgRect(el); }, 60);
          // Direkt (före första bilden), annars syns appens egen animering först och dialogen hoppar.
          { const r = el.getBoundingClientRect();
            if (lastPt && r.width) { el.style.transformOrigin = Math.max(0, Math.min(r.width, lastPt[0] - r.left)) + 'px ' + Math.max(0, Math.min(r.height, lastPt[1] - r.top)) + 'px'; el.classList.add('m3-grow'); } }   // kvar tills rutan stängs: tas klassen bort byts animeringen och appens egen startar om
        }
        if (el.id === 'snackbar' && m.attributeName === 'hidden') { if (!el.hidden) requestAnimationFrame(() => { el.__m3rect = el.getBoundingClientRect(); }); else snackGhost(el); }
      }
    }).observe(document.body, { attributes: true, attributeFilter: ['open', 'hidden'], subtree: true });
  }
  // Bakåt: registreras direkt när skriptet laddas (före appens egna skript), så att ögonblicksbilden tas innan appen byter vy.
  // 2026-12-16: förut registrerades den i start() – efter appens popstate-hanterare – och Bakåt fick då ingen övergång alls.
  addEventListener('popstate', () => { take(); pending = { t: performance.now(), kind: 'flip', from: 'pop' }; }, true);
  if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', start); else start();
})();

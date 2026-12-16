// Football, not soccer – appens egna rörelser (2026-12-12). Vanligt skript, laddas efter app.js och före vyerna.
// Det gemensamma (flikbyte, rader som glider, dialoger) sköts av motion.js/polish.js från template; här bara det som
// bara finns i den här appen: matchsidan (växer ut från matchen, flikar som glider, staplar), svep mellan dagar och ligor,
// innehåll som kommer efter "Laddar…", tabellrader som byter plats under live och mål.
// Ändrar aldrig data eller text; allt är tillfälliga animeringar (Web Animations) och bilder som tas bort efteråt.
// Avstängt vid "minska rörelse" och under automatiska tester (navigator.webdriver), som motion.js; self.M3_FORCE slår på.
'use strict';
const fx = (() => {
  const mq = self.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  const off = () => !!(mq && mq.matches) || (navigator.webdriver && !self.M3_FORCE) || !Element.prototype.animate;
  const EMPH = 'cubic-bezier(.05, .7, .1, 1)', ACC = 'cubic-bezier(.3, 0, .8, .15)', STD = 'cubic-bezier(.2, 0, 0, 1)';
  let pt = null;   // senaste tryckets plats och element (matchsidan växer ut därifrån)
  addEventListener('pointerdown', (e) => { pt = { x: e.clientX, y: e.clientY, el: e.target }; }, true);
  const visible = (n) => { if (!n || !n.isConnected || !n.getClientRects().length) return false; const r = n.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.height > 0; };
  const anim = (n, kf, o) => { try { return n.animate(kf, o); } catch { return null; } };

  // Innehåll glider in från sidan (dir 1 = framåt/höger, -1 = bakåt).
  function slideIn(nodes, dir, dist = 28) {
    if (off()) return;
    [].concat(nodes).filter(visible).forEach((n) => anim(n, [{ opacity: 0, translate: `${dir * dist}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 320, easing: EMPH }));
  }
  // En bild av elementet ligger kvar där det var och spelar keyframes (t.ex. tonar ut); originalet kan bytas direkt.
  // Bilden läggs bredvid originalet (appens CSS gäller) men med fast plats, så att inget annat flyttar sig.
  function ghost(n, kf, o = {}) {
    if (off() || !visible(n)) return null;
    const r = n.getBoundingClientRect(), g = n.cloneNode(true), cs = getComputedStyle(n);
    g.classList.add('m3-ghost', 'fx-ghost'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
    g.removeAttribute('id'); g.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
    Object.assign(g.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px',
      margin: '0', boxSizing: 'border-box', pointerEvents: 'none', zIndex: o.z || '5', animation: 'none', transformOrigin: o.origin || cs.transformOrigin });
    (o.parent || n.parentElement || document.body).appendChild(g);
    if (o.scrollTop) g.scrollTop = o.scrollTop;
    const a = anim(g, kf, { duration: o.ms || 180, easing: o.ease || ACC, fill: 'forwards' });
    const rm = () => g.remove();
    if (a) a.onfinish = rm;
    setTimeout(rm, (o.ms || 180) + 200);
    return g;
  }
  // Gammalt innehåll glider ut åt motsatt håll medan det nya glider in (som pilarna i Matcher).
  function swap(n, dir, change) {
    const g = !off() && visible(n) ? ghost(n, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `${-dir * 24}px 0` }], { ms: 150 }) : null;
    change();
    if (g) slideIn(n, dir);
  }
  // Barn som tonar upp ett i taget (bara de som syns, högst max).
  function stagger(nodes, o = {}) {
    if (off()) return;
    let i = 0;
    Array.from(nodes).forEach((n) => {
      if (i >= (o.max || 10) || !visible(n)) return;
      anim(n, [{ opacity: 0, translate: `0 ${o.dy == null ? 10 : o.dy}px` }, { opacity: 1, translate: '0 0' }], { duration: o.ms || 360, delay: (i++) * (o.step || 35), easing: EMPH, fill: 'backwards' });
    });
  }
  // Rader som bytt plats (t.ex. tabellen under pågående match) glider dit: plats före och efter ändringen, nyckel per rad.
  function flip(rows, keyOf, change) {
    if (off()) { change(); return; }
    const before = new Map();
    Array.from(rows()).forEach((r) => { const k = keyOf(r); if (k && visible(r)) before.set(k, r.getBoundingClientRect().top); });
    change();
    Array.from(rows()).forEach((r) => {
      const k = keyOf(r), y = before.get(k); if (y == null) return;
      const dy = y - r.getBoundingClientRect().top;
      if (Math.abs(dy) < 2 || Math.abs(dy) > innerHeight) return;
      anim(r, [{ translate: `0 ${dy}px` }, { translate: '0 0' }], { duration: 520, easing: STD });
    });
  }
  // Tryckets ursprung: närmaste matchkort/rad under fingret (för matchsidan som växer ut därifrån).
  function origin(sel) {
    if (!pt || !pt.el || !pt.el.isConnected) return null;
    const n = pt.el.closest && pt.el.closest(sel);
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return r.width && r.height ? { top: r.top, left: r.left, right: r.right, bottom: r.bottom } : null;
  }
  // Övergång från "Laddar…" till innehåll: korten tonar upp ett i taget (en gång, inte vid varje omritning).
  function loaded(box, isLoading, kids) {
    const was = box.__fxLoading;
    box.__fxLoading = isLoading;
    if (!was || isLoading) return;
    // 2026-12-12: få delar (ligakort) tonar upp ett i taget; många (tabellens rader) tonar in tillsammans – förut kom de 8 första
    // var för sig och resten direkt, så det blev tomma glapp mitt i tabellen.
    const k = Array.from(kids ? box.querySelectorAll(kids) : box.children);
    if (k.length <= 8) stagger(k, { max: 8 });
    else anim(box, [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 320, easing: EMPH });
  }
  // motion.js räknar lagnamnen (role=button) som egna rader, men inte raden för en kommande match (den går inte att trycka på):
  // när raderna gled (t.ex. en match fälldes ihop) for namnen iväg ensamma och tid och märken stod kvar. Glidningen flyttas här
  // till hela matchraden innan något hunnit ritas (observatören skapas efter motion.js och körs därför direkt efter den).
  // 2026-12-16 (snabbare): motion.js skapar radglidningar bara strax efter något användaren gör (tryck, ändring, Enter, Bakåt –
  // och följer upp i högst 800 ms). document.getAnimations() tvingar fram en stilberäkning, så den körs bara i det fönstret;
  // start, liveuppdateringar och data som laddas hoppar över den helt.
  let lastInput = -1e9;
  ['pointerdown', 'click', 'change', 'input', 'keydown', 'popstate'].forEach((t) => addEventListener(t, () => { lastInput = performance.now(); }, true));
  function adopt() {
    if (!document.getAnimations || performance.now() - lastInput > 1200 || !document.querySelector('main .tlink')) return;
    const rows = new Map();
    document.getAnimations().forEach((a) => {
      const t = a.effect && a.effect.target;
      if (!t || a.animationName != null || !t.classList || !t.classList.contains('tlink') || a.playState !== 'running' || (a.currentTime || 0) > 40) return;
      const row = t.closest('.lm, li, tr'); if (!row || row === t) return;
      if (row.getAnimations().some((x) => x.animationName == null && x.playState === 'running')) return;   // raden glider själv: allt som vanligt
      const kf = a.effect.getKeyframes(); if (!kf.some((k) => k.translate)) return;
      a.cancel();
      if (!rows.has(row)) rows.set(row, [kf.map((k) => ({ translate: k.translate, offset: k.offset })), a.effect.getTiming()]);
    });
    rows.forEach(([kf, tm], row) => anim(row, kf, { duration: tm.duration, easing: tm.easing, delay: tm.delay }));
  }
  const start = () => { const m = document.querySelector('main'); if (m) new MutationObserver(adopt).observe(m, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] }); };
  if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', start); else start();
  // 2026-12-16: utfällning i en lista (formen i Tabell): innehållet öppnas uppifrån och ned i samma takt som raderna under glider
  // (flip, 520 ms), och stängs på samma sätt – förut poppade det upp direkt medan raderna gled, och försvann direkt (hackigt).
  function reveal(n) {
    if (off() || !visible(n)) return;
    anim(n, [{ clipPath: 'inset(0 0 100% 0)', opacity: 0 }, { clipPath: 'inset(0 0 0 0)', opacity: 1 }], { duration: 520, easing: STD });
  }
  function collapse(n) {
    return ghost(n, [{ clipPath: 'inset(0 0 0 0)', opacity: 1 }, { clipPath: 'inset(0 0 60% 0)', opacity: 0 }], { ms: 200, ease: STD, z: '0' });   // snabbt: raderna under ska inte glida över den
  }
  return { off, slideIn, ghost, swap, stagger, flip, origin, loaded, anim, reveal, collapse, EMPH, ACC, STD };
})();

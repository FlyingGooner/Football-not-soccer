// Football, not soccer – Matchsida (2026-12-09, som FotMob). Vanligt skript (delar globalt scope med app.js).
// Öppnas med "Matchsida ›" under en utfälld match. Ett lager ovanpå vyn: ett steg i historiken, Bakåt eller ← stänger.
// Innehåll ur summary (samma anrop som statistiken): händelser, statistik, startelvor och kommentarer om källan har dem.
'use strict';
let mp = null;   // { m, tab } när matchsidan är öppen
const mpEl = el('div', { id: 'match-page', class: 'mpage', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Matchsida', hidden: true });
document.body.append(mpEl);

let mpFrom = null;   // matchkortet/raden sidan växte ut från (ihopfällningen går tillbaka dit)
function openMatch(m) {
  if (!m) return;
  const was = !!mp;
  if (!mp) history.pushState({ fns: 1, match: 1 }, '', '#match');
  // 2026-12-12: alltid Kommentarer när man öppnar en match (Händelser före avspark, då finns bara den), oavsett vad man valde förra gången.
  mp = { m, tab: m.state === 'pre' ? 'ev' : 'com' };
  mpEl.scrollTo(0, 0);
  renderMatch();
  if (!was) mpOpenFx();
}
// Bakåt/← : historiken tar bort steget, popstate (main.js) anropar closeMatch().
function closeMatch() {
  // 2026-12-12: sidan krymper tillbaka mot matchen den öppnades från (eller glider undan åt höger) medan vyn under syns.
  if (mp && !mpEl.hidden && !fx.off()) {
    const o = mpFrom, inset = o ? `inset(${Math.max(0, o.top)}px ${Math.max(0, innerWidth - o.right)}px ${Math.max(0, innerHeight - o.bottom)}px ${Math.max(0, o.left)}px round 16px)` : null;
    fx.ghost(mpEl, o ? [{ clipPath: 'inset(0 0 0 0 round 0px)', opacity: 1 }, { opacity: 1, offset: .45 }, { clipPath: inset, opacity: 0 }]
      : [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '40px 0' }], { ms: o ? 300 : 200, ease: o ? fx.STD : fx.ACC, z: '61', parent: document.body, scrollTop: mpEl.scrollTop });
  }
  mp = null; mpFrom = null; renderMatch();
}
// Öppning (2026-12-12): sidan växer ut från matchkortet man tryckte på (container transform), innehållet tonar upp efter.
function mpOpenFx() {
  if (fx.off()) return;
  const o = mpFrom = fx.origin('.spot, .lm, li, .hero, .card');
  if (o) fx.anim(mpEl, [{ clipPath: `inset(${Math.max(0, o.top)}px ${Math.max(0, innerWidth - o.right)}px ${Math.max(0, innerHeight - o.bottom)}px ${Math.max(0, o.left)}px round 16px)` },
    { clipPath: 'inset(0 0 0 0 round 0px)' }], { duration: 420, easing: fx.EMPH });
  else fx.anim(mpEl, [{ opacity: 0, translate: '32px 0' }, { opacity: 1, translate: '0 0' }], { duration: 340, easing: fx.EMPH });
  fx.stagger([mpEl.querySelector('.mp-hero'), mpEl.querySelector('.mp-tabs'), mpEl.querySelector('.mp-body')], { step: 50, dy: 14, ms: 420 });
  mpBodyFx(0);
}
// Fliken byts: markeringen glider från den förra fliken, innehållet glider in från det hållet man går.
// dragged = hur långt innehållet redan dragits med fingret (svep), då fortsätter det därifrån.
function mpTab(id, dragged) {
  if (!mp) return;
  mp.auto = false;
  if (mp.tab === id) return;
  const tabs = [...mpEl.querySelectorAll('.mp-tab')], from = tabs.find((t) => t.classList.contains('on'));
  const old = from ? from.getBoundingClientRect() : null, ids = tabs.map((t) => t.dataset.tab), dir = ids.indexOf(id) < ids.indexOf(mp.tab) ? -1 : 1;
  const body = mpEl.querySelector('.mp-body'), h0 = body ? body.getBoundingClientRect().height : 0;
  // 2026-12-12 (ryckigt förut): rutan står kvar och byter höjd mjukt, bara innehållet byts. Svep: innehållet glider vidare åt fingrets håll.
  if (body && dragged) { const g = fx.ghost(body, [{ opacity: Math.max(.5, 1 - Math.abs(dragged) / innerWidth), translate: `${dragged}px 0` }, { opacity: 0, translate: `${dragged - dir * 80}px 0` }], { ms: 160, ease: 'linear' });
    if (g) g.style.background = 'transparent'; body.style.translate = ''; body.style.opacity = ''; }
  mp.tab = id; renderMatch();
  const to = mpEl.querySelector('.mp-tab.on'), bar = mpEl.querySelector('.mp-tabs');
  if (to && bar && (to.offsetLeft < bar.scrollLeft || to.offsetLeft + to.offsetWidth > bar.scrollLeft + bar.clientWidth))   // vald flik alltid synlig
    bar.scrollTo({ left: to.offsetLeft - (bar.clientWidth - to.offsetWidth) / 2, behavior: fx.off() ? 'auto' : 'smooth' });
  if (fx.off()) return;
  if (old && to && bar) {   // en tillfällig markering glider (fjäder) från den gamla fliken till den nya; fliken själv får sin färg när den är framme
    const b = bar.getBoundingClientRect(), n = to.getBoundingClientRect(), ind = el('span', { class: 'mp-ind', 'aria-hidden': 'true' });
    Object.assign(ind.style, { left: (n.left - b.left + bar.scrollLeft) + 'px', top: (n.top - b.top) + 'px', width: n.width + 'px', height: n.height + 'px' });
    bar.prepend(ind); to.classList.add('fx-ind');
    const a = fx.anim(ind, [{ translate: `${old.left - n.left}px 0`, scale: `${old.width / n.width} 1` }, { translate: '0 0', scale: '1 1' }], { duration: 380, easing: fx.EMPH });
    const done = () => { ind.remove(); to.classList.remove('fx-ind'); };
    if (a) a.onfinish = done; setTimeout(done, 600);
  }
  mpBodyIn(h0, dir);
}
// Ny flik eller data som kommit: rutan går mjukt till sin nya höjd och innehållet tonar in (kort glid från det håll man går).
function mpBodyIn(h0, dir = 0) {
  const b = mpEl.querySelector('.mp-body');
  if (!b || fx.off()) return;
  const h1 = b.getBoundingClientRect().height;
  if (h0 && Math.abs(h1 - h0) > 2) { b.style.overflow = 'hidden'; const a = fx.anim(b, [{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 280, easing: fx.STD });
    const done = () => { b.style.overflow = ''; }; if (a) a.onfinish = done; else done(); }
  [...b.children].forEach((c) => fx.anim(c, [{ opacity: 0, translate: `${dir * 16}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 240, delay: 40, easing: fx.STD, fill: 'backwards' }));
}
// Svep mellan flikarna (2026-12-12): innehållet följer fingret; släpps det tillräckligt långt byts fliken åt det hållet,
// annars fjädrar det tillbaka. Vid första/sista fliken gör det motstånd. Vertikalt drag rullar sidan som vanligt.
(function mpSwipe() {
  let t0 = null, dx = 0, axis = null;
  const body = () => mpEl.querySelector('.mp-body'), ids = () => [...mpEl.querySelectorAll('.mp-tab')].map((t) => t.dataset.tab);
  mpEl.addEventListener('touchstart', (e) => {
    t0 = mp && e.touches.length === 1 && !e.target.closest('.mp-tabs, .mp-bar, input, textarea, select') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    dx = 0; axis = null;
  }, { passive: true });
  mpEl.addEventListener('touchmove', (e) => {
    if (!t0 || !mp) return;
    const x = e.touches[0].clientX - t0.x, y = e.touches[0].clientY - t0.y;
    if (!axis) { if (Math.abs(x) < 10 && Math.abs(y) < 10) return; axis = Math.abs(x) > 1.2 * Math.abs(y) ? 'x' : 'y'; }
    if (axis !== 'x') return;
    const list = ids(), i = list.indexOf(mp.tab), edge = (x > 0 && i <= 0) || (x < 0 && i >= list.length - 1);
    dx = edge ? x / 4 : x;
    const b = body();
    if (b && !fx.off()) { b.style.translate = `${dx}px 0`; b.style.opacity = String(1 - Math.min(.5, Math.abs(dx) / innerWidth)); }
  }, { passive: true });
  const end = () => {
    if (!t0) return;
    t0 = null;
    const b = body(), list = ids(), dir = dx < 0 ? 1 : -1, next = mp && axis === 'x' ? list[list.indexOf(mp.tab) + dir] : null;
    if (next && Math.abs(dx) >= Math.min(70, innerWidth * .18)) { mpTab(next, fx.off() ? 0 : dx); return; }
    if (b && dx) {   // tillbaka på plats
      b.style.translate = ''; b.style.opacity = '';
      fx.anim(b, [{ translate: `${dx}px 0`, opacity: 1 - Math.min(.5, Math.abs(dx) / innerWidth) }, { translate: '0 0', opacity: 1 }], { duration: 260, easing: fx.EMPH });
    }
    dx = 0;
  };
  mpEl.addEventListener('touchend', end, { passive: true });
  mpEl.addEventListener('touchcancel', end, { passive: true });
})();
// Innehållet i fliken: händelser och startelvor tonar upp rad för rad, statistikens staplar växer ut från mitten.
function mpBodyFx(delay) {
  if (fx.off()) return;
  const body = mpEl.querySelector('.mp-body'); if (!body) return;
  fx.stagger(body.querySelectorAll('.mp-ev, .det-row, .det-xi, .mp-com > li'), { max: 12, step: 30, dy: 8, ms: 340 });
  body.querySelectorAll('.det-bar').forEach((b, i) => fx.anim(b, [{ scale: '0 1' }, { scale: '1 1' }],
    { duration: 620, delay: delay + 80 + Math.min(i, 16) * 25, easing: fx.EMPH, fill: 'backwards' }));
}
let mpShown = { id: null, tab: null, body: null, score: null };   // vad som visades förra gången (omritning under live ska inte animera om)

// Senaste versionen av matchen (live-uppdateringar) ur ligornas och lagens data.
function freshMatch(m) {
  const all = [...pickerLeagues(layout).flatMap((id) => L(id).league || []), ...((teamData() || {}).matches || []),
    ...teams.follow.flatMap((t) => (teamData(t) || {}).matches || [])];
  return all.find((x) => x.id === m.id) || m;
}

function mpEvents(m, d, quiet = false) {
  const evs = d && d.events && d.events.length ? d.events : (matchEvents(m) || []);
  if (!evs.length && quiet) return null;
  if (!evs.length) return el('p', { class: 'muted small mp-empty', text: m.state === 'pre' ? 'Matchen har inte börjat.' : 'Inga händelser än.' });
  return el('ol', { class: 'mp-evs' }, [...evs].reverse().map((e) => {
    if (MP_PERIOD[e.kind]) return el('li', { class: `mp-ev mp-per k-${e.kind}` }, el('span', { text: MP_PERIOD[e.kind] }));   // avdelare: Avspark, Halvtid …
    const away = e.teamId === m.away.id;
    const varTxt = e.kind === 'var' || e.kind === 'varp' ? (e.kind === 'varp' ? 'VAR-granskning' : VO_LABEL[e.vo] || 'VAR-beslut') : null;   // 2026-12-12: utfallet i stället för ett namn
    const who = el('div', { class: 'mp-who' }, varTxt ? el('span', { class: 'mp-vo' + (e.vo ? ' vo-' + e.vo : ''), text: varTxt }) : null,
      varTxt && (!e.name || e.name === '?') ? null : el('span', { 'data-no-tr': '', text: (varTxt ? ' ' : '') + e.name }),
      e.pen ? el('span', { class: 'muted', text: ' (str.)' }) : null, e.og ? el('span', { class: 'muted', text: ' (sj.)' }) : null,
      e.kind === 'sub' && e.other ? el('span', { class: 'muted small mp-out', 'data-no-tr': '', text: '↓ ' + e.other }) : null);
    return el('li', { class: `mp-ev ${away ? 'a' : 'h'} k-${e.kind}` },
      el('span', { class: 'mp-min', text: e.min }), el('span', { class: 'mp-ic', 'aria-hidden': 'true', text: mpIcon(evs, e) }), who);
  }));
}
const MP_PERIOD = { ko: 'Avspark', ht: 'Halvtid', sh: 'Andra halvlek', ft: 'Slutsignal' };
// VAR-utfall (2026-12-12), ur store.js varOutcome().
const VO_LABEL = { goal: 'Mål godkänt', nogoal: 'Mål bortdömt', pen: 'Straff', nopen: 'Ingen straff', red: 'Rött kort', nored: 'Inget rött kort' };
// Ikon per händelse; rött efter ett gult för samma spelare = andra gula (🟨🟥).
function mpIcon(evs, e) {
  if (e.kind === 'red' && evs.some((x) => x !== e && x.kind === 'yellow' && x.name === e.name && x.teamId === e.teamId && evs.indexOf(x) < evs.indexOf(e))) return '🟨🟥';
  return { goal: '⚽', yellow: '🟨', red: '🟥', sub: '🔁', penmiss: '❌', var: '📺', varp: '📺' }[e.kind] || '';
}
function mpCommentary(d) {
  if (!d || !d.commentary.length) return el('p', { class: 'muted small mp-empty', text: 'Inga kommentarer än.' });
  // 2026-12-12: mål, kort, straff, byten, VAR och halvlekar får en ikon; mål och röda kort syns extra tydligt.
  return el('ol', { class: 'mp-com' }, d.commentary.map((c) => el('li', { class: c.kind ? `k-${c.kind}` : null },
    c.min || COM_ICON[c.kind] ? el('b', { class: 'mp-min' }, c.min || null, COM_ICON[c.kind] ? el('span', { class: 'mp-cic', 'aria-hidden': 'true', text: COM_ICON[c.kind] }) : null,
      c.kind === 'varp' ? el('span', { class: 'mp-vo vo-p', text: 'VAR-granskning' }) : c.kind === 'var' ? el('span', { class: 'mp-vo' + (c.vo ? ' vo-' + c.vo : ''), text: VO_LABEL[c.vo] || 'VAR-beslut' }) : null) : null,
    el('p', { 'data-no-tr': '', text: c.text }))));
}

function renderMatch() {
  document.documentElement.classList.toggle('mp-open', !!mp);
  mpEl.hidden = !mp;
  if (!mp) { fill(mpEl); return; }
  const m = mp.m = freshMatch(mp.m), d0 = new Date(m.date);
  const has = details.get(m.id);
  if (m.state !== 'pre' && !detailsLoading.has(m.id) && (!has || (m.state === 'in' && Date.now() - has.ts > CONFIG.detailsLiveMs))) fetchDetails(m, () => { if (mp && mp.m.id === m.id) renderMatch(); });
  if (m.state === 'post' && matchEvents(m) === undefined) fetchGoals(m, () => { if (mp) renderMatch(); });
  const d = has && has.d;
  const { hs, as, cls } = sides(m);
  const mid = m.state === 'pre'
    ? el('div', { class: 'mp-mid' }, el('span', { class: 'mp-time', text: fmtTime.format(d0) }), el('span', { class: 'small muted', text: fmtDate.format(d0) }))
    : el('div', { class: 'mp-mid' }, el('span', { class: 'mp-score', text: scoreText(m.homeScore, m.awayScore) }),
      m.state === 'in' ? liveEl('live', m, true) : null);   // sekunder bara här. 2026-12-12: inget "Slut" – utan tid är det tydligt att matchen är spelad
  // 2026-12-12: tryck på ett lag → lagets sida (matchsidan stängs först, Bakåt därifrån går till vyn under).
  const toTeam = (t) => { const open = () => openTeam(t, m.leagueId); addEventListener('popstate', () => setTimeout(open, 0), { once: true }); history.back(); };
  const side = (t, c) => el('div', { class: `mp-side${c} tap`, role: 'button', tabindex: 0, 'aria-label': `Visa ${t.name}`,
    on: { click: () => toTeam(t), keydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toTeam(t); } } } },
    logo(t.logo), el('span', { class: 'mp-name', 'data-no-tr': '', text: t.name }));
  const goalsOf = ((d && d.events && d.events.length ? d.events : matchEvents(m)) || []).filter((e) => e.kind === 'goal' && (e.teamId === m.home.id || e.teamId === m.away.id));
  // 2026-12-13: en rad per målskytt med alla minuter ("Mateta 35', 59'"), straff (str) och självmål (sm); namnet kortas med …, minuterna aldrig.
  // Efternamnet (som FotMob): allt utom första ordet – "Jean-Philippe Mateta" → Mateta, "Virgil van Dijk" → van Dijk. Hela namnet under Händelser.
  const surname = (n) => { const w = String(n).trim().split(/\s+/); return w.length > 1 ? w.slice(1).join(' ') : String(n); };   // "A. Skytt" → Skytt
  const scorers = (id) => {
    const by = new Map();
    ((d && d.events && d.events.length ? d.events : matchEvents(m)) || []).filter((e) => e.kind === 'goal' && e.teamId === id)
      .forEach((e) => { if (!by.has(e.name)) by.set(e.name, []); by.get(e.name).push(e); });
    return el('div', { class: 'mp-sc' }, [...by].map(([name, gs]) => el('div', { class: 'mp-sr' }, el('span', { class: 'mp-sn', 'data-no-tr': '', title: name, text: surname(name) }),
      el('span', { class: 'mp-sm' }, gs.map((e, i) => [i ? ', ' : '', e.min, e.pen ? el('span', { class: 'mp-sx', text: ' (str)' }) : null, e.og ? el('span', { class: 'mp-sx', text: ' (sm)' }) : null])))));
  };
  // 2026-12-12: Kommentarer längst till vänster (den flik som oftast öppnas först i en pågående match).
  // Fast ordning: Kommentarer, Statistik, Startelvor. 2026-12-12: fliken Händelser borttagen – händelserna är ett eget kort under statistiken.
  // Före avspark finns ingen flikrad, bara nedräkningen ('ev' internt).
  const tabs = m.state === 'pre' ? [['ev', 'Händelser']] : [['com', 'Kommentarer'], ['stats', 'Statistik'], ['xi', 'Startelvor']];
  const autoPicked = false;
  if (!tabs.some(([id]) => id === mp.tab)) mp.tab = tabs[0][0];
  let body, waiting = false;
  if (m.state !== 'pre' && (mp.tab !== 'ev' || mp.auto) && (!has || (!d && detailsLoading.has(m.id)))) { body = el('p', { class: 'muted small mp-empty', text: 'Hämtar…' }); waiting = true; }
  else if (mp.tab === 'stats') {   // två kort: statistiken, sedan händelserna (mål, kort, byten, halvlekar) om det finns några
    const evs = mpEvents(m, d, true);
    body = el('div', { class: 'mp-cards' }, el('section', { class: 'mp-card' }, d ? statsPanel(d) : el('p', { class: 'muted small mp-empty', text: 'Ingen statistik tillgänglig.' })),
      evs ? el('section', { class: 'mp-card' }, el('h3', { class: 'mp-ch', text: 'Händelser' }), evs) : null);
  }
  else if (mp.tab === 'xi') body = d ? xiPanel(d, m) : el('p', { class: 'muted small mp-empty', text: 'Ingen laguppställning tillgänglig.' });
  else if (mp.tab === 'com') body = mpCommentary(d);
  else body = m.state === 'pre'
    ? el('div', { class: 'mp-empty' }, el('p', { class: 'muted small', text: 'Laguppställningar och statistik visas när matchen har börjat.' }),
      el('p', { class: 'countdown', 'data-kickoff': m.date, text: countdown(d0 - Date.now()) }))
    : mpEvents(m, d);
  const ob = mpEl.querySelector('.mp-body'), mpH0 = ob ? ob.getBoundingClientRect().height : 0, sl = (mpEl.querySelector('.mp-tabs') || {}).scrollLeft || 0;   // höjd och flikradens läge före omritningen
  fill(mpEl,
    el('div', { class: 'mp-bar' },
      el('button', { type: 'button', class: 'icon-btn mp-back', 'aria-label': 'Tillbaka', text: '←', on: { click: () => history.back() } }),
      el('span', { class: 'mp-league muted small', 'data-no-tr': '', text: m.league || '' })),
    el('div', { class: 'mp-hero' },
      el('div', { class: 'mp-main' }, side(m.home, ` h${cls(hs, as)}`), mid, side(m.away, cls(as, hs))),
      // 2026-12-12: pågående VAR-granskning syns under ställningen (bara live).
      m.state === 'in' && d && d.varNow ? el('div', { class: 'mp-varnow', role: 'status' }, el('span', { 'aria-hidden': 'true', text: '📺' }), el('span', { text: 'VAR-granskning pågår' })) : null,
      !goalsOf.length ? null : el('div', { class: 'mp-scs' }, scorers(m.home.id), el('span', { class: 'mp-ball', 'aria-hidden': 'true', text: '⚽' }), scorers(m.away.id))),
    tabs.length < 2 ? null : el('div', { class: 'mp-tabs', role: 'tablist' }, tabs.map(([id, label]) => el('button', { type: 'button', role: 'tab', class: 'mp-tab' + (mp.tab === id ? ' on' : ''),
      'aria-selected': String(mp.tab === id), 'data-tab': id, text: label, on: { click: () => mpTab(id) } }))),
    el('div', { class: 'mp-body' + (mp.tab === 'stats' && !waiting ? ' multi' : '') }, body));
  if (sl && mpEl.querySelector('.mp-tabs')) mpEl.querySelector('.mp-tabs').scrollLeft = sl;   // flikraden hoppar inte tillbaka till början
  // 2026-12-12: data som kommer efter "Hämtar…" tonar in; ett nytt mål i pågående match lyser i rutan och siffrorna studsar.
  const kind = waiting ? 'wait' : 'data', score = scoreText(m.homeScore, m.awayScore);
  const same = mpShown.id === m.id && mpShown.tab === mp.tab;
  if ((same && mpShown.body === 'wait' && kind === 'data') || (autoPicked && mpShown.id === m.id)) mpBodyIn(mpH0, 0);
  if (autoPicked) { const bar = mpEl.querySelector('.mp-tabs'), on = mpEl.querySelector('.mp-tab.on'); if (bar && on) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; }
  if (mpShown.id === m.id && m.state === 'in' && mpShown.score && mpShown.score !== score && !fx.off()) { const h = mpEl.querySelector('.mp-hero'); h.classList.add('goal'); h.addEventListener('animationend', (e) => { if (e.animationName === 'fns-goal-ring') h.classList.remove('goal'); }); }
  mpShown = { id: m.id, tab: mp.tab, body: kind, score };
}

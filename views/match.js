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
  mp = { m, tab: mp ? mp.tab : 'ev' };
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
function mpTab(id) {
  if (!mp || mp.tab === id) return;
  const tabs = [...mpEl.querySelectorAll('.mp-tab')], from = tabs.find((t) => t.classList.contains('on'));
  const old = from ? from.getBoundingClientRect() : null, ids = tabs.map((t) => t.dataset.tab), dir = ids.indexOf(id) < ids.indexOf(mp.tab) ? -1 : 1;
  const body = mpEl.querySelector('.mp-body');
  if (body) fx.ghost(body, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `${-dir * 24}px 0` }], { ms: 140 });
  mp.tab = id; renderMatch();
  if (fx.off()) return;
  const to = mpEl.querySelector('.mp-tab.on'), bar = mpEl.querySelector('.mp-tabs');
  if (old && to && bar) {   // en tillfällig markering glider (fjäder) från den gamla fliken till den nya; fliken själv får sin färg när den är framme
    const b = bar.getBoundingClientRect(), n = to.getBoundingClientRect(), ind = el('span', { class: 'mp-ind', 'aria-hidden': 'true' });
    Object.assign(ind.style, { left: (n.left - b.left + bar.scrollLeft) + 'px', top: (n.top - b.top) + 'px', width: n.width + 'px', height: n.height + 'px' });
    bar.prepend(ind); to.classList.add('fx-ind');
    const a = fx.anim(ind, [{ translate: `${old.left - n.left}px 0`, scale: `${old.width / n.width} 1` }, { translate: '0 0', scale: '1 1' }], { duration: 380, easing: fx.EMPH });
    const done = () => { ind.remove(); to.classList.remove('fx-ind'); };
    if (a) a.onfinish = done; setTimeout(done, 600);
  }
  fx.slideIn(mpEl.querySelector('.mp-body'), dir, 32);
  mpBodyFx(60);
}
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

function mpEvents(m, d) {
  const evs = d && d.events && d.events.length ? d.events : (matchEvents(m) || []);
  if (!evs.length) return el('p', { class: 'muted small mp-empty', text: m.state === 'pre' ? 'Matchen har inte börjat.' : 'Inga mål eller kort.' });
  return el('ol', { class: 'mp-evs' }, [...evs].reverse().map((e) => {
    const away = e.teamId === m.away.id;
    const who = el('div', { class: 'mp-who' }, el('span', { 'data-no-tr': '', text: e.name }),
      e.pen ? el('span', { class: 'muted', text: ' (str.)' }) : null, e.og ? el('span', { class: 'muted', text: ' (sj.)' }) : null,
      e.kind === 'sub' && e.other ? el('span', { class: 'muted small mp-out', 'data-no-tr': '', text: '↓ ' + e.other }) : null);
    return el('li', { class: `mp-ev ${away ? 'a' : 'h'} k-${e.kind}` },
      el('span', { class: 'mp-min', text: e.min }), el('span', { class: 'mp-ic', 'aria-hidden': 'true', text: mpIcon(evs, e) }), who);
  }));
}
// Ikon per händelse; rött efter ett gult för samma spelare = andra gula (🟨🟥).
function mpIcon(evs, e) {
  if (e.kind === 'red' && evs.some((x) => x !== e && x.kind === 'yellow' && x.name === e.name && x.teamId === e.teamId && evs.indexOf(x) < evs.indexOf(e))) return '🟨🟥';
  return { goal: '⚽', yellow: '🟨', red: '🟥', sub: '🔁' }[e.kind] || '';
}
function mpCommentary(d) {
  return el('ol', { class: 'mp-com' }, d.commentary.map((c) => el('li', {},
    c.min ? el('b', { class: 'mp-min', text: c.min }) : null, el('p', { 'data-no-tr': '', text: c.text }))));
}

function renderMatch() {
  document.documentElement.classList.toggle('mp-open', !!mp);
  mpEl.hidden = !mp;
  if (!mp) { fill(mpEl); return; }
  const m = mp.m = freshMatch(mp.m), d0 = new Date(m.date);
  const has = details.get(m.id);
  if (m.state !== 'pre' && !detailsLoading.has(m.id) && (!has || (m.state === 'in' && Date.now() - has.ts > CONFIG.sameUrlMs))) fetchDetails(m, () => { if (mp && mp.m.id === m.id) renderMatch(); });
  if (m.state === 'post' && matchEvents(m) === undefined) fetchGoals(m, () => { if (mp) renderMatch(); });
  const d = has && has.d;
  const { hs, as, cls } = sides(m);
  const mid = m.state === 'pre'
    ? el('div', { class: 'mp-mid' }, el('span', { class: 'mp-time', text: fmtTime.format(d0) }), el('span', { class: 'small muted', text: fmtDate.format(d0) }))
    : el('div', { class: 'mp-mid' }, el('span', { class: 'mp-score', text: scoreText(m.homeScore, m.awayScore) }),
      m.state === 'in' ? liveEl('live', m) : el('span', { class: 'small muted', text: 'Slut' }));
  const side = (t, c) => el('div', { class: `mp-side${c}` }, logo(t.logo), el('span', { class: 'mp-name', 'data-no-tr': '', text: t.name }));
  const goalsOf = ((d && d.events && d.events.length ? d.events : matchEvents(m)) || []).filter((e) => e.kind === 'goal' && (e.teamId === m.home.id || e.teamId === m.away.id));
  const scorers = (id) => el('div', { class: 'mp-sc' }, ((d && d.events && d.events.length ? d.events : matchEvents(m)) || [])
    .filter((e) => e.kind === 'goal' && e.teamId === id).map((e) => el('div', {}, el('span', { 'data-no-tr': '', text: e.name }), ` ${e.min}`)));
  const tabs = [['ev', 'Händelser'], ...(m.state === 'pre' ? [] : [['stats', 'Statistik'], ['xi', 'Startelvor']]), ...(d && d.commentary.length ? [['com', 'Kommentarer']] : [])];
  if (!tabs.some(([id]) => id === mp.tab)) mp.tab = 'ev';
  let body, waiting = false;
  if (m.state !== 'pre' && mp.tab !== 'ev' && (!has || (!d && detailsLoading.has(m.id)))) { body = el('p', { class: 'muted small mp-empty', text: 'Hämtar…' }); waiting = true; }
  else if (mp.tab === 'stats') body = d ? statsPanel(d) : el('p', { class: 'muted small mp-empty', text: 'Ingen statistik tillgänglig.' });
  else if (mp.tab === 'xi') body = d ? xiPanel(d, m) : el('p', { class: 'muted small mp-empty', text: 'Ingen laguppställning tillgänglig.' });
  else if (mp.tab === 'com') body = mpCommentary(d);
  else body = m.state === 'pre'
    ? el('div', { class: 'mp-empty' }, el('p', { class: 'muted small', text: 'Laguppställningar och statistik visas när matchen har börjat.' }),
      el('p', { class: 'countdown', 'data-kickoff': m.date, text: countdown(d0 - Date.now()) }),
      el('button', { type: 'button', class: 'link ics-btn', text: '📅 Lägg i kalendern', on: { click: () => saveIcs(m) } }))
    : mpEvents(m, d);
  fill(mpEl,
    el('div', { class: 'mp-bar' },
      el('button', { type: 'button', class: 'icon-btn mp-back', 'aria-label': 'Tillbaka', text: '←', on: { click: () => history.back() } }),
      el('span', { class: 'mp-league muted small', 'data-no-tr': '', text: m.league || '' })),
    el('div', { class: 'mp-hero' },
      el('div', { class: 'mp-main' }, side(m.home, ` h${cls(hs, as)}`), mid, side(m.away, cls(as, hs))),
      !goalsOf.length ? null : el('div', { class: 'mp-scs' }, scorers(m.home.id), el('span', { class: 'mp-ball', 'aria-hidden': 'true', text: '⚽' }), scorers(m.away.id))),
    el('div', { class: 'mp-tabs', role: 'tablist' }, tabs.map(([id, label]) => el('button', { type: 'button', role: 'tab', class: 'mp-tab' + (mp.tab === id ? ' on' : ''),
      'aria-selected': String(mp.tab === id), 'data-tab': id, text: label, on: { click: () => mpTab(id) } }))),
    el('div', { class: 'mp-body' }, body));
  // 2026-12-12: data som kommer efter "Hämtar…" tonar in; ett nytt mål i pågående match lyser i rutan och siffrorna studsar.
  const kind = waiting ? 'wait' : 'data', score = scoreText(m.homeScore, m.awayScore);
  const same = mpShown.id === m.id && mpShown.tab === mp.tab;
  if (same && mpShown.body === 'wait' && kind === 'data') mpBodyFx(0);
  if (mpShown.id === m.id && m.state === 'in' && mpShown.score && mpShown.score !== score && !fx.off()) { const h = mpEl.querySelector('.mp-hero'); h.classList.add('goal'); h.addEventListener('animationend', (e) => { if (e.animationName === 'fns-goal-ring') h.classList.remove('goal'); }); }
  mpShown = { id: m.id, tab: mp.tab, body: kind, score };
}

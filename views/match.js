// Football, not soccer – Matchsida (2026-12-09, som FotMob). Vanligt skript (delar globalt scope med app.js).
// Öppnas med "Matchsida ›" under en utfälld match. Ett lager ovanpå vyn: ett steg i historiken, Bakåt eller ← stänger.
// Innehåll ur summary (samma anrop som statistiken): händelser, statistik, startelvor och kommentarer om källan har dem.
'use strict';
let mp = null;   // { m, tab } när matchsidan är öppen
const mpEl = el('div', { id: 'match-page', class: 'mpage', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Matchsida', hidden: true });
document.body.append(mpEl);

function openMatch(m) {
  if (!m) return;
  if (!mp) history.pushState({ fns: 1, match: 1 }, '', '#match');
  mp = { m, tab: mp ? mp.tab : 'ev' };
  mpEl.scrollTo(0, 0);
  renderMatch();
}
// Bakåt/← : historiken tar bort steget, popstate (main.js) anropar closeMatch().
function closeMatch() { mp = null; renderMatch(); }

// Senaste versionen av matchen (live-uppdateringar) ur ligornas och lagens data.
function freshMatch(m) {
  const all = [...pickerLeagues(layout).flatMap((id) => L(id).league || []), ...((teamData() || {}).matches || []),
    ...teams.follow.flatMap((t) => (teamData(t) || {}).matches || [])];
  return all.find((x) => x.id === m.id) || m;
}

function mpEvents(m, d) {
  const evs = d && d.events && d.events.length ? d.events : (matchEvents(m) || []);
  if (!evs.length) return el('p', { class: 'muted small mp-empty', text: m.state === 'pre' ? 'Matchen har inte börjat.' : 'Inga mål eller kort.' });
  const icon = { goal: '⚽', yellow: '🟨', red: '🟥', sub: '🔁' };
  return el('ol', { class: 'mp-evs' }, [...evs].reverse().map((e) => {
    const away = e.teamId === m.away.id;
    const who = el('div', { class: 'mp-who' }, el('span', { 'data-no-tr': '', text: e.name }),
      e.pen ? el('span', { class: 'muted', text: ' (str.)' }) : null, e.og ? el('span', { class: 'muted', text: ' (sj.)' }) : null,
      e.kind === 'sub' && e.other ? el('span', { class: 'muted small mp-out', 'data-no-tr': '', text: '↓ ' + e.other }) : null);
    return el('li', { class: `mp-ev ${away ? 'a' : 'h'} k-${e.kind}` },
      el('span', { class: 'mp-min', text: e.min }), el('span', { class: 'mp-ic', 'aria-hidden': 'true', text: icon[e.kind] || '' }), who);
  }));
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
      m.state === 'in' ? el('span', { class: 'live', text: liveText(m) }) : el('span', { class: 'small muted', text: 'Slut' }));
  const side = (t, c) => el('div', { class: `mp-side${c}` }, logo(t.logo), el('span', { class: 'mp-name', 'data-no-tr': '', text: t.name }));
  const goalsOf = ((d && d.events && d.events.length ? d.events : matchEvents(m)) || []).filter((e) => e.kind === 'goal' && (e.teamId === m.home.id || e.teamId === m.away.id));
  const scorers = (id) => el('div', { class: 'mp-sc' }, ((d && d.events && d.events.length ? d.events : matchEvents(m)) || [])
    .filter((e) => e.kind === 'goal' && e.teamId === id).map((e) => el('div', {}, el('span', { 'data-no-tr': '', text: e.name }), ` ${e.min}`)));
  const tabs = [['ev', 'Händelser'], ...(m.state === 'pre' ? [] : [['stats', 'Statistik'], ['xi', 'Startelvor']]), ...(d && d.commentary.length ? [['com', 'Kommentarer']] : [])];
  if (!tabs.some(([id]) => id === mp.tab)) mp.tab = 'ev';
  let body;
  if (m.state !== 'pre' && mp.tab !== 'ev' && (!has || (!d && detailsLoading.has(m.id)))) body = el('p', { class: 'muted small mp-empty', text: 'Hämtar…' });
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
      'aria-selected': String(mp.tab === id), text: label, on: { click: () => { mp.tab = id; renderMatch(); } } }))),
    el('div', { class: 'mp-body' }, body));
}

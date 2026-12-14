// Football, not soccer – Lag (alla följda lag) och lagväljaren. Vanligt skript (delar globalt scope med app.js).
'use strict';
let lagFilter = null;          // a team id shown alone (märkesraden, session only)

// Följer (2026-12-12, omgjord – "bara det man behöver"): ett kort per lag med
//   1) märke, namn och tabellplacering (tryck → lagsidan),
//   2) Senast och Nästa (eller Pågår) sida vid sida, 2026-12-14 (tryck → matchsidan).
// Borttaget: märkesraden med Alla, rutan Pågår nu (matchen syns i lagets kort), formrutorna och listorna som fälldes ut – allt finns på lagsidan.
// Ordning: pågående först, sedan efter nästa avspark.
// 2026-12-14 ("använd ytan bättre"): Senast och Nästa sida vid sida – bara motståndaren (laget står i rubriken), H/B,
// resultatet ur lagets perspektiv (grönt/rött) eller tiden stort, dag och tävling under. Hela rutan → matchsidan.
function folMini(m, t, cap) {
  const d = new Date(m.date), home = isHomeFor(m, t.id), opp = home ? m.away : m.home;
  const us = home ? m.homeScore : m.awayScore, them = home ? m.awayScore : m.homeScore;
  const big = m.state === 'pre' ? el('span', { class: 'fm-big', text: fmtTime.format(d) })
    : el('span', { class: `fm-big res-${m.state === 'post' ? resultOf(m, t.id) || 'D' : 'live'}`, text: scoreText(us, them) });
  const sub = m.state === 'in' ? liveEl('live', m) : el('span', { class: 'fm-sub', text: `${dayLabel(d)} · ${compShort(m)}` });
  return tappable(el('div', { class: 'fm' + (m.state === 'in' ? ' is-live' : '') },
    el('span', { class: 'fm-cap', text: cap }),
    el('span', { class: 'fm-opp' }, logo(opp.logo), teamName(opp, m.leagueId), el('span', { class: 'fm-hb', text: home ? 'H' : 'B' })),
    big, sub), m);
}
let folFormOpen = null;   // lag-id vars formmatcher är utfällda (ett i taget)
function folForm(t, ms) {
  const fm = (ms || []).filter((m) => m.state === 'post' && m.leagueId === t.leagueId && resultOf(m, t.id)).slice(-5), open = folFormOpen === String(t.id) && fm.length > 0;
  return { btn: fm.length ? formBtn(fm.map((m) => resultOf(m, t.id)), open, () => { folFormOpen = open ? null : String(t.id); renderFollowed(); }) : null,
    list: open ? el('div', { class: 'fol-fx' }, formList(fm, t.id)) : null };
}
function renderFollowed() {
  const has = teams.follow.length > 0;
  $('lag-empty').hidden = has;
  $('lag-body').hidden = !has;
  if (!has) return;
  const now = Date.now();
  const data = teams.follow.map((t) => {
    const ms = (teamData(t) || {}).matches, list = ms || [];
    const live = list.find((m) => m.state === 'in'), up = list.find((m) => m.state === 'pre');
    const next = live || up;
    const last = list.filter((m) => m.state === 'post').sort((a, b) => new Date(a.date) - new Date(b.date)).pop() || null;   // 2026-12-14: senast spelade
    return { t, ms, next, last, key: live ? -1 : up ? new Date(up.date) - now : Infinity };
  }).sort((a, b) => a.key - b.key);
  // Tabellplacering i lagets liga ("1:a · PL"), om tabellen finns i cachen.
  const ord = (n) => `${n}:${[1, 2].includes(n % 10) && ![11, 12].includes(n % 100) ? 'a' : 'e'}`;
  const rankOf = (t) => { const r = (L(t.leagueId).table || []).find((x) => String(x.id) === String(t.id)); return r && r.rank ? `${ord(r.rank)} · ${(leagueById(t.leagueId) || {}).short || ''}` : null; };
  fill($('lag-cards'), data.map(({ t, ms, next, last }) => el('section', { class: 'card lag fol', 'data-team': t.id },
    // 2026-12-12: formen som prickar i rubriken (som tabellen och lagsidan); tryck på prickarna fäller ut matcherna i kortet, resten av raden öppnar lagsidan.
    el('div', { class: 'lag-open fol-h', role: 'button', tabindex: 0, 'aria-label': `Visa ${t.name}`, on: { click: () => openTeam(t, t.leagueId), keydown: (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openTeam(t, t.leagueId); } } } },
      logo(t.logo), el('span', { class: 'fol-n', 'data-no-tr': '', text: t.name }), folForm(t, ms).btn, rankOf(t) ? el('span', { class: 'fol-rk', text: rankOf(t) }) : null, el('span', { class: 'chv', 'aria-hidden': 'true' })),
    folForm(t, ms).list,
    !ms ? el('p', { class: 'muted small fol-msg', text: navigator.onLine ? 'Laddar…' : 'Offline – ingen sparad data' })
      : el('div', { class: 'fm-row' }, last ? folMini(last, t, 'Senast') : el('div', { class: 'fm fm-none' }, el('span', { class: 'fm-cap', text: 'Senast' }), el('span', { class: 'fm-sub', text: 'Ingen spelad match' })),
        next ? folMini(next, t, next.state === 'in' ? 'Pågår' : 'Nästa') : el('div', { class: 'fm fm-none' }, el('span', { class: 'fm-cap', text: 'Nästa' }), el('span', { class: 'fm-sub', text: 'Ingen inplanerad match' }))))),
  teams.follow.length < TEAM_MAX ? el('button', { type: 'button', class: 'btn text fol-add', 'data-open-pick': '', text: '+ Följ fler lag', on: { click: openPicker } }) : null);
}

// ---------- Lagväljaren: domestic leagues, collapsed; teams from the league's table ----------
const pickOpen = new Set(), pickLoading = new Set();
function pickRow(r, lid) {
  const on = isFollowed(r.id);
  return el('li', { class: 'row', 'data-team': r.id }, logo(r.logo), teamName(r, lid, 'row-name'),
    el('button', { type: 'button', class: 'icon-btn sm pk-fol', 'aria-pressed': String(on), 'aria-label': `${on ? 'Sluta följa' : 'Följ'} ${r.name}`, text: on ? '✓' : '+', on: { click: () => toggleFollow(r, lid) } }));
}
function renderTeamPicker() {
  if (view !== 'pick') return;
  $('pick-count').textContent = `${teams.follow.length} av ${TEAM_MAX} följda`;
  fill($('pick-list'), LEAGUES.filter((l) => l.kind === 'league').map((l) => {
    const open = pickOpen.has(l.id), rows = cache.leagues[l.id] && cache.leagues[l.id].table;
    const head = el('button', { type: 'button', class: 'pick-l', 'aria-expanded': String(open), 'data-pick-league': l.id, on: { click: () => togglePickLeague(l.id) } },
      el('span', { text: l.name }), el('span', { class: 'chv', 'aria-hidden': 'true' }));
    const body = !open ? null : rows && rows.length
      ? el('ul', { class: 'rows' }, [...rows].sort((a, b) => a.name.localeCompare(b.name, 'sv')).map((r) => pickRow(r, l.id)))
      : pickLoading.has(l.id) ? el('p', { class: 'muted small', text: 'Hämtar…' })
        : [el('p', { class: 'muted small', text: 'Kunde inte hämta lagen.' }),   // 2026-11-23: försök igen utan att fälla ihop
          el('button', { type: 'button', class: 'btn text', text: 'Försök igen', on: { click: () => { pickOpen.delete(l.id); togglePickLeague(l.id); } } })];
    return el('section', { class: 'card pick-sec' }, head, body);
  }));
}
// Cached table first, else one request when the league is expanded.
async function togglePickLeague(id) {
  if (pickOpen.has(id)) { pickOpen.delete(id); renderTeamPicker(); return; }
  pickOpen.add(id);
  const e = L(id);
  if (!e.table) {
    pickLoading.add(id); renderTeamPicker();
    try { e.table = await fetchTable(id); e.updatedAt.table = Date.now(); saveCache(); } catch { /* shown as "Kunde inte hämta lagen." */ }
    pickLoading.delete(id);
  }
  renderTeamPicker();
}

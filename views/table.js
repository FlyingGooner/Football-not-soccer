// Football, not soccer – Tabell. Vanligt skript (delar globalt scope med app.js), laddas i ordningen i index.html.
'use strict';
// ---------- Rendering: league picker and today row ----------
function renderPickers() {
  const shown = pickerLeagues(layout).map(leagueById);
  // Full width always; with two leagues there is room for the full names.
  const full = shown.length <= 2;
  // Matcher: a dropdown (the chosen league shows, tap opens all). Tabell: buttons in full width.
  document.querySelectorAll('.league-picker').forEach((p) => {
    const menu = !!p.closest('.mbar');
    p.classList.toggle('dd', menu); p.classList.toggle('open', menu && leagueMenuOpen);
    fill(p, shown.map((l) => el('button', { type: 'button', 'aria-pressed': String(l.id === league), 'data-league': l.id,
      text: menu || full ? l.name : l.short, on: { click: (e) => {
        if (!menu) { setLeague(l.id); return; }
        e.stopPropagation();
        leagueMenuOpen = l.id === league && !leagueMenuOpen;
        if (l.id === league) renderPickers(); else setLeague(l.id);
      } } })));
  });
  // 2026-11-22: prickar under ligan i Matcher och Tabell – visar att man kan svepa mellan ligorna (en prick per liga, tryck = byt).
  for (const dots of document.querySelectorAll('.league-dots')) {
    dots.hidden = shown.length < 2;
    fill(dots, shown.map((l) => el('button', { type: 'button', class: 'ldot' + (l.id === league ? ' on' : ''), 'aria-label': l.name, 'aria-current': l.id === league ? 'true' : null,
      on: { click: () => { if (l.id !== league) setLeague(l.id); } } })));
  }
}
let leagueMenuOpen = false;
document.addEventListener('click', () => { if (leagueMenuOpen) { leagueMenuOpen = false; renderPickers(); } });

// ---------- Rendering: table ----------
const fmtGD = (n) => (n == null ? '–' : n > 0 ? `+${n}` : String(n));
function tableRow(r, lid, rows, pickable) {
  const v = (x) => (x == null ? '–' : String(x));
  const z = zoneOf(lid, r.rank, rows);
  const followed = teams.follow.find((t) => t.id === r.id);
  const tr = el('tr', { class: [z ? z.cls : '', followed ? 'me' : ''].join(' ').trim() || null },
    el('td', { class: 'pos', text: v(r.rank) }),
    el('td', { class: 'team' }, el('span', { class: 'tname' }, logo(r.logo), el('span', { text: r.name }), r.live ? el('span', { class: 'live-dot', 'aria-label': 'Spelar nu', title: 'Spelar nu' }) : null,
      followed ? el('span', { class: 'fstar', 'aria-label': 'Följer', text: '★' }) : null, miniForm(formOf(r.id, L(lid).league)))),   // formkurva (2026-12-11)   // stjärna i stället för färg (2026-11-21)
    el('td', { text: v(r.played) }),
    el('td', { class: 'wdl', text: v(r.w) }), el('td', { class: 'wdl', text: v(r.d) }), el('td', { class: 'wdl', text: v(r.l) }),
    el('td', { text: fmtGD(r.gd) }), el('td', { class: 'pts', text: v(r.pts) }));
  // The team's own colour (strict #rrggbb) via CSSOM – never a style attribute.
  const tc = followed && color(followed.color || r.color || cache.colors[r.id]);
  if (tc) tr.style.setProperty('--tc', tc);
  if (pickable) {
    tr.tabIndex = 0;
    tr.setAttribute('role', 'button');
    tr.setAttribute('aria-label', `Visa ${r.name}`);
    tr.dataset.team = r.id;
    tr.addEventListener('click', () => tapTeam(r, lid));
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapTeam(r, lid); } });
  }
  return tr;
}
// Tap a row: open the team under Favorit (follow it there).
const tapTeam = (r, lid) => openTeam(r, lid);
const tableHead = () => el('thead', null, el('tr', null,
  el('th', { text: '#' }), el('th', { class: 'team', text: 'Lag' }), el('th', { text: 'M' }),
  el('th', { class: 'wdl', text: 'V' }), el('th', { class: 'wdl', text: 'O' }), el('th', { class: 'wdl', text: 'F' }),
  el('th', { text: 'MS' }), el('th', { text: 'P' })));
// Förklaring (2026-12-02): zonerna som små rader (ton + kant, som i tabellen), pricken = spelar nu, stjärnan = följer.
const tableLegend = (lid, live, star) => el('div', { class: 'legend' },
  leagueById(lid).zones.map((z) => el('span', null, el('i', { class: 'lz ' + z.cls }), z.label)),
  live ? el('span', null, el('span', { class: 'live-dot lg-dot' }), 'Spelar nu') : null,
  star ? el('span', null, el('span', { class: 'fstar lg-star', text: '★' }), 'Följer') : null,
  el('span', { class: 'lg-tap', text: 'Tryck på ett lag för att visa det' }));
const fullTable = (rows, lid) => el('table', { class: 'full' }, tableHead(), el('tbody', { class: 'pick' }, rows.map((r) => tableRow(r, lid, rows.length, true))));
const noTable = () => el('p', { class: 'muted pad-x', text: 'Ingen tabell tillgänglig.' });
function renderTable() {
  const rows = liveTable(L(league).table, L(league).league);   // pågående matcher räknas in (2026-11-29)
  const isLive = Array.isArray(rows) && rows.some((r) => r.live);
  $('table-title').textContent = leagueById(league).name + (isLive ? ' · live' : '');
  const box = $('table-full'), same = box.__fxLeague === league && !box.__fxLoading;   // samma liga igen (t.ex. live): raderna glider till sina nya platser
  box.__fxLeague = league;
  if (!rows || !rows.length) { fill(box, noTable()); fx.loaded(box, true); return; }
  const draw = () => renderTableRows(rows, isLive);
  if (same) fx.flip(() => box.querySelectorAll('tr[data-team]'), (r) => r.dataset.team, draw); else draw();
  fx.loaded(box, false, 'tr, h3, .legend');
}
function renderTableRows(rows, isLive) {
  // Group tables (World Cup, Euro …): one table per group with its name, no zones.
  const groups = [...new Set(rows.map((r) => r.group).filter(Boolean))];
  if (groups.length) { fill($('table-full'), groups.map((g) => [el('h3', { class: 'grp', text: g }), fullTable(rows.filter((r) => r.group === g), league)])); return; }
  fill($('table-full'), [fullTable(rows, league), tableLegend(league, isLive, rows.some((r) => teams.follow.some((t) => t.id === r.id)))]);
}

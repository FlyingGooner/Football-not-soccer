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
    fill(dots, shown.map((l) => el('button', { type: 'button', class: 'ldot' + (l.id === league ? ' on' : ''), 'data-league': l.id, 'aria-label': l.name, 'aria-current': l.id === league ? 'true' : null,
      on: { click: () => { if (l.id !== league) setLeague(l.id); } } })));
  }
}
// Ligalistan i Tabell (2026-12-12, som FotMob): tryck på ligans namn → alla ligor, de man följer överst. Valet byter tabell
// (även till en liga man inte följer; den hämtas då som vald liga). Stängs vid val, tryck utanför, Esc och vybyte.
function renderLgMenu() {
  const menu = $('lg-menu'), fol = pickerLeagues(layout), rest = LEAGUES.map((l) => l.id).filter((id) => !fol.includes(id));
  const item = (id) => { const l = leagueById(id); return el('button', { type: 'button', role: 'option', class: 'lg-it', 'data-league': id, 'aria-selected': String(id === league),
    text: l.name, on: { click: (e) => { e.stopPropagation(); lgMenu(false); setLeague(id); } } }); };
  fill(menu, el('div', { class: 'lg-sec lg-fol' }, el('p', { class: 'lg-h', text: 'Följer' }), fol.map(item)),
    rest.length ? el('div', { class: 'lg-sec lg-rest' }, el('p', { class: 'lg-h', text: 'Fler ligor' }), rest.map(item)) : null);
}
function lgMenu(open) {
  const menu = $('lg-menu'), btn = $('table-lg');
  if (open) renderLgMenu();
  menu.hidden = !open; btn.setAttribute('aria-expanded', String(open));
  if (open && !fx.off()) fx.anim(menu, [{ opacity: 0, transform: 'scale(.96) translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: fx.STD });
  if (open) { const on = menu.querySelector('[aria-selected="true"]'); if (on) on.focus({ preventScroll: true }); }
}
$('table-lg').addEventListener('click', (e) => { e.stopPropagation(); lgMenu($('lg-menu').hidden); });
document.addEventListener('click', (e) => { if (!$('lg-menu').hidden && !e.target.closest('#lg-menu')) lgMenu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('lg-menu').hidden) lgMenu(false); });
// Svep i Tabell (2026-12-12): byter läge Enkel ↔ Hel; tabellen tonar över.
function swipeTview(dir) {
  const ids = TVIEWS.map(([id]) => id), next = ids[ids.indexOf(tview) + dir];
  if (next) setTview(next);
}
let leagueMenuOpen = false;
document.addEventListener('click', () => { if (leagueMenuOpen) { leagueMenuOpen = false; renderPickers(); } });

// ---------- Rendering: table ----------
const fmtGD = (n) => (n == null ? '–' : n > 0 ? `+${n}` : String(n));
// Tabellen (2026-12-12, efter FotMob): två lägen – Enkel (form som prickar, M, MS, P) och Hel (M V O F +/− MS P).
// Vita rader utan ton; zonen syns bara som en färgad kant till vänster. Pågående match: ställningen i en bubbla (Kort)
// eller en prick (Hel), grön = laget leder, grå = oavgjort, röd = laget ligger under. Valt läge sparas i fns.tview.v1.
const TVIEWS = [['short', 'Enkel'], ['full', 'Hel']];   // 2026-12-12: Form är prickar i Enkel, ingen egen vy (sparat 'form' → Enkel)
let tview = (() => { try { const v = localStorage.getItem('fns.tview.v1'); return TVIEWS.some(([id]) => id === v) ? v : 'short'; } catch { return 'short'; } })();
// 2026-12-12: byte av läge är lugnt – tabellen står kvar och tonar bara över, med en liten knuff åt det håll man går (inget spöke, ingen glidning av hela tabellen).
function setTview(v) {
  if (v === tview) return;
  const ids = TVIEWS.map(([id]) => id), dir = Math.sign(ids.indexOf(v) - ids.indexOf(tview));
  tview = v; try { localStorage.setItem('fns.tview.v1', v); } catch { /* bara i minnet */ }
  renderTable();
  // 2026-12-13: bara statistiken byts – den nya glider in från sidan (Hel från höger, Enkel från vänster) och tonar in,
  // kolumn för kolumn; placering, märke och namn står still. Tabellen klipps under tiden så att inget sticker ut över kortet.
  const t = $('table-full');
  if (!t || fx.off()) return;
  const cells = [], heads = t.querySelectorAll('thead th:not(.pos):not(.team):not(.live-h)');
  t.querySelectorAll('tbody tr:not(.fexp)').forEach((tr) => Array.from(tr.children).slice(2).forEach((c, i) => cells.push([c, i])));
  heads.forEach((c, i) => cells.push([c, i]));
  t.querySelectorAll('.live-sc').forEach((c) => cells.push([c, 0]));
  t.style.overflowX = 'clip';
  cells.forEach(([c, i]) => fx.anim(c, [{ opacity: 0, translate: `${dir * 28}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 260, delay: (dir > 0 ? i : 6 - i) * 14, easing: 'cubic-bezier(.05,.7,.1,1)', fill: 'backwards' }));
  setTimeout(() => { t.style.overflowX = ''; }, 400);
}
const liveMatchOf = (r, lid) => (L(lid).league || []).find((x) => x && x.state === 'in' && (String(x.home.id) === String(r.id) || String(x.away.id) === String(r.id)));
function liveRes(m, id) { const home = String(m.home.id) === String(id), own = home ? m.homeScore : m.awayScore, opp = home ? m.awayScore : m.homeScore; return own > opp ? 'w' : own < opp ? 'l' : 'd'; }
function liveScore(r, lid, dot) {
  const m = liveMatchOf(r, lid);
  if (!m) return null;
  const open = (e) => { e.stopPropagation(); e.preventDefault(); openMatch(m); };
  return el('span', { class: `live-sc ${liveRes(m, r.id)}${dot ? ' dot' : ''}`, role: 'button', tabindex: 0, 'data-no-tr': '', 'aria-label': `${m.home.name} ${scoreText(m.homeScore, m.awayScore)} ${m.away.name}`,
    text: dot ? '' : scoreText(m.homeScore, m.awayScore), on: { click: open, keydown: (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); } } });
}
// Form i Enkel (2026-12-12): de fem senaste ligamatcherna som små prickar, äldst till vänster; grön vinst, grå oavgjort, röd förlust.
// Tryck på prickarna (2026-12-12): matcherna fälls ut under raden (senaste först); tryck på en match = matchsidan. Ett lag i taget.
let formOpen = null;
function tblForm(rs, id) {
  const open = formOpen === String(id);
  return formBtn(rs, open, () => {
    const box = $('table-full'), was = box.querySelector('tr.fexp > td > *');
    if (was) fx.collapse(was);   // den gamla listan stängs mjukt (som en bild ovanpå) medan raderna glider upp
    formOpen = open ? null : String(id); renderTable();
    const now = box.querySelector('tr.fexp > td > *');
    if (now) fx.reveal(now);
  });
}
const formRows = (r, lid, cols) => el('tr', { class: 'fexp' }, el('td', { colspan: cols }, formList(formMatches(r.id, L(lid).league), r.id)));
function tableRow(r, lid, rows, pickable) {
  const v = (x) => (x == null ? '–' : String(x));
  const z = zoneOf(lid, r.rank, rows);
  const followed = teams.follow.find((t) => t.id === r.id);
  const name = el('span', { class: 'tname' }, logo(r.logo), el('span', { class: 'tn', text: r.name }),
    followed ? el('span', { class: 'fstar', 'aria-label': 'Följer', text: '★' }) : null,
    r.live ? liveScore(r, lid, tview === 'full') : null);
  const cells = tview === 'full'
      ? [el('td', { text: v(r.played) }), el('td', { text: v(r.w) }), el('td', { text: v(r.d) }), el('td', { text: v(r.l) }),
        el('td', { class: 'gfa', text: r.gf == null || r.ga == null ? '–' : `${r.gf}-${r.ga}` }), el('td', { text: fmtGD(r.gd) }), el('td', { class: 'pts', text: v(r.pts) })]
      : [el('td', { class: 'fcell' }, tblForm(formOf(r.id, L(lid).league), r.id)), el('td', { text: v(r.played) }), el('td', { text: fmtGD(r.gd) }), el('td', { class: 'pts', text: v(r.pts) })];
  const tr = el('tr', { class: [z ? z.cls : '', followed ? 'me' : ''].join(' ').trim() || null },
    el('td', { class: 'pos', text: v(r.rank) }), el('td', { class: 'team' }, name), ...cells);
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
const tableHead = (live) => el('thead', null, el('tr', null,
  live ? el('th', { colspan: 2, class: 'live-h' }, el('span', { class: 'live-h-dot', 'aria-hidden': 'true' }), 'Live')
    : [el('th', { class: 'pos', text: '#' }), el('th', { class: 'team', text: 'Lag' })],
  (tview === 'full' ? ['M', 'V', 'O', 'F', '+/−', 'MS', 'P'] : ['Form', 'M', 'MS', 'P']).map((t) => el('th', { class: t === '+/−' ? 'gfa' : t === 'Form' ? 'fcell' : null, text: t }))));
// Förklaring: bara zonerna (färgad kant) och stjärnan = följer.
const tableLegend = (lid, live, star) => el('div', { class: 'legend' },
  leagueById(lid).zones.map((z) => el('span', null, el('i', { class: 'lz ' + z.cls }), z.label)),
  star ? el('span', null, el('span', { class: 'fstar lg-star', text: '★' }), 'Följer') : null,
  el('span', { class: 'lg-tap', text: 'Tryck på ett lag för att visa det' }));
const fullTable = (rows, lid, live) => el('table', { class: `full tv-${tview}` }, tableHead(live), el('tbody', { class: 'pick' }, rows.map((r) => [tableRow(r, lid, rows.length, true), tview === 'short' && formOpen === String(r.id) ? formRows(r, lid, 6) : null])));
const tviewSeg = () => el('div', { class: 'seg tview', role: 'group', 'aria-label': 'Tabelläge', 'data-m3': 'none' },
  TVIEWS.map(([id, label]) => el('button', { type: 'button', 'aria-pressed': String(tview === id), 'data-tview': id, text: label, on: { click: () => setTview(id) } })));
const noTable = () => el('p', { class: 'muted pad-x', text: 'Ingen tabell tillgänglig.' });
function renderTable() {
  const rows = liveTable(L(league).table, L(league).league);   // pågående matcher räknas in (2026-11-29)
  const isLive = Array.isArray(rows) && rows.some((r) => r.live);
  $('table-title').textContent = leagueById(league).name;
  if (view !== 'table' && !$('lg-menu').hidden) lgMenu(false);   // 2026-12-12: "Live" står i tabellens rubrikrad (som FotMob)
  fill($('tview-slot'), tviewSeg());   // läget på samma rad som ligans namn (2026-12-12, sparar plats)
  const box = $('table-full'), same = box.__fxLeague === league && !box.__fxLoading;   // samma liga igen (t.ex. live): raderna glider till sina nya platser
  if (box.__fxLeague !== league) formOpen = null;
  box.__fxLeague = league;
  // 2026-12-16: medan ligan hämtas visas skelettrader, inte "Ingen tabell tillgänglig" (blinkade vid byte av liga).
  if (!rows || !rows.length) { fill(box, (leagueTimer || busy) && navigator.onLine ? skel(6) : noTable()); fx.loaded(box, true); return; }
  const draw = () => renderTableRows(rows, isLive);
  if (same) fx.flip(() => box.querySelectorAll('tr[data-team]'), (r) => r.dataset.team, draw); else draw();
  fx.loaded(box, false, 'tr, h3, .legend');
}
function renderTableRows(rows, isLive) {
  // Group tables (World Cup, Euro …): one table per group with its name, no zones.
  const groups = [...new Set(rows.map((r) => r.group).filter(Boolean))];
  if (groups.length) { fill($('table-full'), groups.map((g) => [el('h3', { class: 'grp', text: g }), fullTable(rows.filter((r) => r.group === g), league, isLive && rows.some((r) => r.group === g && r.live))])); return; }
  fill($('table-full'), [fullTable(rows, league, isLive), tableLegend(league, isLive, rows.some((r) => teams.follow.some((t) => t.id === r.id)))]);
}

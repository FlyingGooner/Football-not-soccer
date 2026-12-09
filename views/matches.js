// Football, not soccer – Matcher (listor, flikar, Visa fler, svep). Vanligt skript (delar globalt scope med app.js).
'use strict';
function formDots(matches, t = team) {
  const pl = (matches || []).filter((m) => m.state === 'post' && m.leagueId === t.leagueId).slice(-5);
  if (!pl.length) return null;
  return el('div', { class: 'form' }, el('span', { class: 'small muted', text: 'Form' }), pl.map((m) => {
    const r = resultOf(m, t.id);
    return r ? el('span', { class: `dot ${r}`, title: `${opponent(m, t.id).name} ${scoreText(m.homeScore, m.awayScore)}`, text: RESULT_SHORT[r] }) : null;
  }));
}

// ---------- Rendering: matches ----------
function eventsView(m, goalsOnly) {
  const evs = m.events && goalsOnly ? m.events.filter((e) => e.kind === 'goal') : m.events;
  if (!evs) return el('div', { class: 'evs muted small', text: 'Ingen matchinfo tillgänglig.' });
  if (!evs.length) return el('div', { class: 'evs muted small', text: goalsOnly ? 'Inga mål.' : 'Inga mål eller kort.' });
  const icon = (e, i) => (e.kind === 'goal' ? '⚽ ' : e.kind === 'yellow' ? '🟨 '
    : evs.some((x, j) => j < i && x.kind === 'yellow' && x.name === e.name && x.teamId === e.teamId) ? '🟨🟥 ' : '🟥 ');   // second yellow
  // Hemma: minut, ikon, namn mot vänsterkanten. Borta speglat mot högerkanten: namn, ikon, minut (2026-11-21).
  const line = (e, away) => {
    const name = [el('span', { text: e.name }), e.pen ? el('span', { class: 'muted', text: ' (str.)' }) : null, e.og ? el('span', { class: 'muted', text: ' (sj.)' }) : null];
    const ic = el('span', { class: 'i', text: icon(e, evs.indexOf(e)).trim() }), min = el('span', { class: 'm', text: e.min });
    return el('div', { class: 'ev' }, ...(away ? [...name, ic, min] : [min, ic, ...name]));
  };
  const col = (id, cls) => el('div', { class: cls }, evs.filter((e) => e.teamId === id).map((e) => line(e, cls === 'a')));
  return el('div', { class: 'evs' }, col(m.home.id, 'h'), col(m.away.id, 'a'));
}
const openMatches = new Set();   // expanded match rows (session only)
// A live or played match that expands its events on tap: live = goals and cards, played = goals only.
// Goals missing (team schedule) → fetched once via summary ("Hämtar…"). Returns [row, box]; box is a `tag`.
function expandable(row, m, tag = 'div') {
  if (m.state === 'pre') return [row];
  const box = el(tag, { class: 'lmx' });
  const sync = () => {
    const open = openMatches.has(m.id);
    row.setAttribute('aria-expanded', String(open));
    if (!open) { fill(box); return; }
    const evs = matchEvents(m);
    if (evs === undefined) { fill(box, el('div', { class: 'evs muted small', text: 'Hämtar…' })); fetchGoals(m, () => { if (box.isConnected) sync(); }); return; }
    fill(box, eventsView({ ...m, events: evs }, m.state === 'post'), detailsView(m, sync));
  };
  const toggle = () => { if (openMatches.has(m.id)) openMatches.delete(m.id); else openMatches.add(m.id); sync(); };
  row.classList.add('tap'); row.setAttribute('role', 'button'); row.tabIndex = 0;
  row.addEventListener('click', toggle);
  row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  sync();
  return [row, box];
}
// Matchdetaljer (2026-12-08): knappen 📊 hämtar statistik och startelvor (ett anrop); visas under målen.
const openDetails = new Set();
function detailsView(m, sync) {
  const has = details.get(m.id), open = openDetails.has(m.id);
  const btn = el('button', { type: 'button', class: 'link det-btn', 'aria-expanded': String(open), text: open ? 'Dölj' : '📊 Statistik och laguppställning' });
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (open) { openDetails.delete(m.id); sync(); return; }
    openDetails.add(m.id);
    if (!has || (m.state === 'in' && Date.now() - has.ts > CONFIG.sameUrlMs)) { fetchDetails(m, sync); }
    sync();
  });
  if (!open) return el('div', { class: 'det' }, btn);
  if (!has || detailsLoading.has(m.id)) return el('div', { class: 'det' }, btn, el('p', { class: 'muted small', text: 'Hämtar…' }));
  const d = has.d;
  if (!d || (!d.stats.length && !d.home && !d.away)) return el('div', { class: 'det' }, btn, el('p', { class: 'muted small', text: 'Ingen statistik tillgänglig.' }));
  // Snyggare detaljer (2026-12-09): staplar per nyckeltal, nollrader dolda, flikar Statistik/Startelvor, lagmärke över elvorna.
  const tabOf = detailTab.get(m.id) || (d.stats.length ? 'stats' : 'xi');
  const tabBtn = (id, label) => el('button', { type: 'button', class: 'det-tab' + (tabOf === id ? ' on' : ''), 'aria-pressed': String(tabOf === id), text: label,
    on: { click: (e) => { e.stopPropagation(); detailTab.set(m.id, id); sync(); } } });
  const rows = d.stats.filter(([label, h, a]) => h + a > 0 || label.startsWith('Bollinnehav'));
  const statRow = ([label, h, a]) => {
    const t = h + a, hp = t ? Math.round(100 * h / t) : 50;
    const bar = (cls, w, lead) => { const b = el('span', { class: `det-bar ${cls}${lead ? ' lead' : ''}` }); b.style.width = w + '%'; return b; };
    return el('div', { class: 'det-row' },
      el('div', { class: 'det-top' }, el('span', { class: 'num' + (h > a ? ' lead' : ''), text: String(h) }), el('span', { class: 'det-l', text: label }), el('span', { class: 'num' + (a > h ? ' lead' : ''), text: String(a) })),
      el('div', { class: 'det-bars' }, el('span', { class: 'det-half h' }, bar('h', t ? 100 * h / Math.max(h, a) : 0, h > a)), el('span', { class: 'det-half a' }, bar('a', t ? 100 * a / Math.max(h, a) : 0, a > h))),
      );
  };
  const xi = (t, side) => el('div', { class: 'det-xi' },
    el('div', { class: 'det-team' }, logo(side.logo), el('span', { class: 'det-tn' }, teamName(side, m.leagueId)), t && t.formation ? el('span', { class: 'det-f muted', text: t.formation }) : null),
    t ? el('ol', {}, t.xi.map((p) => el('li', {}, el('span', { class: 'det-no', text: p.no }), el('span', { 'data-no-tr': '', text: p.name })))) : el('p', { class: 'muted small', text: '–' }));
  const hasXi = !!(d.home || d.away);
  const panelStats = rows.length ? el('div', { class: 'det-stats', hidden: tabOf !== 'stats' }, rows.map(statRow)) : null;
  const panelXi = hasXi ? el('div', { class: 'det-xis', hidden: tabOf !== 'xi' }, xi(d.home, m.home), xi(d.away, m.away)) : null;
  return el('div', { class: 'det open' }, btn,
    rows.length && hasXi ? el('div', { class: 'det-tabs' }, tabBtn('stats', 'Statistik'), tabBtn('xi', 'Startelvor')) : null,
    panelStats, panelXi);
}
const detailTab = new Map();   // match id → 'stats' | 'xi' (session only)
// Leader/winner's side ' win', loser's ' lose'; a draw or no score stays neutral (hero and Matcher rows).
function sides(m) {
  const hs = Number(m.homeScore), as = Number(m.awayScore), scored = m.state !== 'pre' && Number.isFinite(hs) && Number.isFinite(as);
  return { hs, as, scored, cls: (a, b) => (!scored || a === b ? '' : a > b ? ' win' : ' lose') };
}
function matchHero(m, kind) {
  const d = new Date(m.date);
  let mid;
  if (m.state === 'pre') mid = el('div', { class: 'mid' }, el('span', { class: 'time', text: fmtTime.format(d) }), el('span', { class: 'small muted', text: fmtDate.format(d) }));
  else {
    const r = resultOf(m);
    mid = el('div', { class: 'mid' }, el('span', { class: 'score', text: scoreText(m.homeScore, m.awayScore) }),
      m.state === 'in' ? el('span', { class: 'live', text: liveText(m) }) : (r ? el('span', { class: `badge ${r}`, text: RESULT_LONG[r] }) : null));
  }
  const { hs, as, cls } = sides(m);
  const side = (t, c) => el('div', { class: `side${c}` }, logo(t.logo), teamName(t, m.leagueId));
  return el('div', { class: 'hero' },
    el('div', { class: 'match-main' }, side(m.home, ` h${cls(hs, as)}`), mid, side(m.away, cls(as, hs))),
    el('div', { class: 'meta' }, `${m.league} · ${isHomeFor(m) ? 'Hemma' : 'Borta'}`, m.state !== 'pre' ? ` · ${fmtDate.format(d)}` : null,
      m.state === 'pre' && kind === 'next' ? el('span', { class: 'countdown', 'data-kickoff': m.date, text: countdown(d - Date.now()) }) : null),
    m.state === 'pre' && kind === 'next' ? el('button', { type: 'button', class: 'link ics-btn', text: '📅 Lägg i kalendern', on: { click: (e) => { e.stopPropagation(); saveIcs(m); } } }) : null);
}
// Kalenderfil (2026-12-08): matchen som .ics, skapad i appen; telefonen öppnar den i kalendern.
function saveIcs(m) {
  const text = matchIcs(m, Date.now(), m.league || '');
  if (!text) return;
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
  a.href = url; a.download = `match-${m.id}.ics`; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const COMP_SHORT = { 'uefa.europa': 'EL', 'uefa.europa.conf': 'ECL' };
const compShort = (m) => { const c = compById(m.leagueId); return (c && c.short) || COMP_SHORT[m.leagueId] || m.league; };
function teamMatchList(list, past, id = favId()) {
  if (!list.length) return null;
  return el('ul', { class: 'mlist' }, list.map((m) => {
    const d = new Date(m.date), o = opponent(m, id), r = resultOf(m, id), home = isHomeFor(m, id);
    const comp = compShort(m);
    return expandable(el('li', { class: past && r === 'W' ? 'win' : past && r === 'L' ? 'lose' : past && r === 'D' ? 'draw' : null },
      el('span', { class: 'd', text: past ? fmtShort.format(d) : `${fmtShort.format(d)} ${fmtTime.format(d)}` }),
      el('span', { class: 'o' }, teamName(o, m.leagueId), ` (${home ? 'H' : 'B'})`),
      el('span', { class: 'c', text: comp }),
      past ? el('span', { class: 'r' }, `${scoreText(home ? m.homeScore : m.awayScore, home ? m.awayScore : m.homeScore)} `, r ? el('span', { class: `badge ${r}`, text: RESULT_SHORT[r] }) : null)
        : el('span', { class: 'r' })), m, 'li');
  }));
}
function dayLabel(date) {
  const key = fmtDayKey.format(date), d = 864e5;
  if (key === fmtDayKey.format(Date.now())) return 'Idag';
  if (key === fmtDayKey.format(Date.now() + d)) return 'I morgon';
  if (key === fmtDayKey.format(Date.now() - d)) return 'I går';
  return fmtDate.format(date);
}
// Live time: "45'+3" (added time), "67'", "HT" at half time.
function liveText(m) {
  if (/^(HT|half ?time)$/i.test(m.detail || '') || /^HT$/i.test(m.clock || '')) return 'HT';
  const c = (m.clock || '').replace(/'\+(\d+)'?$/, "'+$1");
  return c || 'LIVE';   // 2026-11-21: bara tiden, röd bakgrund visar att det är live
}
// One match as a card row (Matcher): time or score in the middle, the leader's side tinted.
function matchRow(m) {
  const { hs, as, scored, cls } = sides(m);
  const mid = m.state === 'pre' ? el('span', { class: 's', text: fmtTime.format(m.date) })
    : el('span', { class: 's' }, el('span', { class: 'sc', text: scoreText(m.homeScore, m.awayScore) }),
      m.state === 'in' ? el('span', { class: 'live', text: liveText(m) }) : el('span', { class: 'end', text: 'Slut' }));
  // Eget kort per match (2026-11-21): grått tills någon leder, då grön ton och grön kant på ledarens sida.
  const lead = !scored ? '' : hs !== as ? (hs > as ? ' lead lead-h' : ' lead lead-a') : ' lead-d';   // lika: neutral blå (2026-11-29)
  const row = el('div', { class: 'lm mc' + lead, 'data-match': m.id },
    el('span', { class: `t h${cls(hs, as)}` }, teamName(m.home, m.leagueId), logo(m.home.logo)), mid,
    el('span', { class: `t${cls(as, hs)}` }, logo(m.away.logo), teamName(m.away, m.leagueId)));
  return expandable(row, m);
}
// ---------- Matcher (2026-12-01): en dag i taget, dagens matcher under varje liga man visar; svep byter dag ----------
let extra = { next: 0, past: 0 };   // Lag/Favorit: rows added with Visa fler (reset by go())
let dayOff = 0;                     // days from today (session only)
const DAY_MAX = 14;                 // ±14 days: always inside the fetched months (previous, current, next)
const dayAt = (off) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + off); return d; };
const sameDay = (m, key) => fmtDayKey.format(m.date) === key;
const dayLeagues = () => pickerLeagues(layout);
function setDay(off) {
  off = Math.max(-DAY_MAX, Math.min(DAY_MAX, off));
  if (off === dayOff) return;
  dayOff = off; openMatches.clear();
  renderLeagueMatches(); scrollTo(0, 0);
}
function renderLeagueMatches() {
  const ids = dayLeagues(), d = dayAt(dayOff), key = fmtDayKey.format(d);
  const nav = (dir) => el('button', { type: 'button', class: 'btn text dnav', 'aria-label': dir < 0 ? 'Föregående dag' : 'Nästa dag',
    disabled: Math.abs(dayOff + dir) > DAY_MAX, text: dir < 0 ? '‹' : '›', on: { click: () => setDay(dayOff + dir) } });
  const rel = dayOff === 0 ? 'Idag' : dayOff === 1 ? 'I morgon' : dayOff === -1 ? 'I går' : null;
  fill($('day-bar'), nav(-1),
    el('button', { type: 'button', class: 'dtitle', 'aria-label': 'Till idag', on: { click: () => setDay(0) } },
      el('span', { class: 'dmain', text: rel || fmtDate.format(d) }), rel ? el('span', { class: 'dsub muted', text: fmtDate.format(d) }) : null),
    nav(1));
  const loading = ids.some((id) => !L(id).league);
  // Favoritlagets nästa match (2026-12-08): eget matchkort överst under rubriken Följer.
  const fav = (() => {
    if (!team) return null;
    const nx = ((teamData() || {}).matches || []).filter((m) => m.state !== 'post').sort((a, b) => (a.date < b.date ? -1 : 1))[0];
    if (!nx) return null;   // 2026-12-09: alltid överst, även när matchen är samma dag (syns då också under sin liga)
    const noDate = nx.state === 'in' || sameDay(nx, key);
    return el('section', { class: 'dleague dfav' },
      el('h3', { class: 'dl-h' }, el('span', { 'aria-hidden': 'true', text: '⭐ ' }), el('span', { text: 'Följer' }),
        noDate ? null : el('span', { text: ` · ${fmtDate.format(new Date(nx.date))}` })),
      matchRow(nx));
  })();
  const secs = [fav, ...ids.map((id) => {
    const ms = (L(id).league || []).filter((m) => sameDay(m, key));
    if (!ms.length) return null;
    return el('section', { class: 'dleague' }, el('h3', { class: 'dl-h', text: leagueById(id).name }), ms.map(matchRow));
  })].filter(Boolean);
  if (secs.length > (fav ? 1 : 0)) { fill($('match-list'), secs); return; }
  if (fav) { fill($('match-list'), fav, el('p', { class: 'dempty muted', text: loading ? 'Laddar…' : 'Inga matcher den här dagen.' })); return; }
  if (loading) { fill($('match-list'), el('p', { class: 'muted', text: 'Laddar…' })); return; }
  fill($('match-list'), el('p', { class: 'dempty muted', text: 'Inga matcher den här dagen.' }));
}

// Tabell: swipe → next/previous league in the picker.
function swipeLeague(dir) {
  const ids = pickerLeagues(layout), next = ids[ids.indexOf(league) + dir];
  if (next) setLeague(next);
}
function onSwipe(node, fn, ok = () => true) {
  let t0 = null;
  node.addEventListener('touchstart', (e) => { const t = e.touches[0]; t0 = e.touches.length === 1 && ok(e) ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
  node.addEventListener('touchend', (e) => {
    if (!t0) return;
    const t = e.changedTouches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y;
    t0 = null;
    if (Math.abs(dx) >= 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) fn(dx < 0 ? 1 : -1);
  }, { passive: true });
}
// Whole screen between the top bar and the menu (not on the league buttons, which may scroll sideways).
// 2026-12-01: svep i Matcher = byt dag, i Tabell = byt liga.
onSwipe(document, (dir) => { if (view === 'matches') setDay(dayOff + dir); else if (view === 'table') swipeLeague(dir); },
  (e) => !e.target.closest('header, nav, .league-picker, dialog, input, textarea, select'));



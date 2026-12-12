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

// Formkurva (2026-12-11): lagets senaste fem spelade matcher i en lista, äldst först → ['W','D','L'…].
function formOf(id, matches) {
  return (matches || []).filter((m) => m.state === 'post' && (String(m.home.id) === String(id) || String(m.away.id) === String(id)))
    .sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-5).map((m) => resultOf(m, id)).filter(Boolean);
}
const miniForm = (rs) => (rs.length ? el('span', { class: 'mform', 'aria-label': 'Form ' + rs.map((r) => RESULT_SHORT[r]).join(' ') }, rs.map((r) => el('i', { class: 'mf ' + r }))) : null);
// Målanimering (2026-12-11): ställningen per pågående match sedan förra ritningen; ökar den blinkar raden och siffran tickar.
const goalSeen = new Map();
function goalFlash(node, m) {
  if (m.state !== 'in') { goalSeen.delete(m.id); return; }
  const n = (Number(m.homeScore) || 0) + (Number(m.awayScore) || 0), was = goalSeen.get(m.id);
  goalSeen.set(m.id, n);
  if (was == null || n <= was || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  node.classList.add('goal');
  node.addEventListener('animationend', (e) => { if (e.animationName === 'fns-goal') node.classList.remove('goal'); });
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
    fill(box, eventsView({ ...m, events: evs }, m.state === 'post'),
      el('button', { type: 'button', class: 'link det-btn', text: 'Matchsida ›', on: { click: (e) => { e.stopPropagation(); openMatch(m); } } }));
  };
  const toggle = () => {
    // 2026-12-12: ihopfällning – det utfällda tonar ut och krymper mot raden (bilden ligger kvar medan raderna under glider upp).
    if (openMatches.has(m.id) && box.firstChild) fx.ghost(box, [{ opacity: 1, scale: '1 1' }, { opacity: 0, scale: '1 .85' }], { ms: 130, origin: 'top center' });
    if (openMatches.has(m.id)) openMatches.delete(m.id); else openMatches.add(m.id); sync();
    if (openMatches.has(m.id) && !matchMedia('(prefers-reduced-motion: reduce)').matches) { box.classList.remove('lmx-in'); void box.offsetWidth; box.classList.add('lmx-in'); } };   // 2026-12-11: kortet växer fram, bara vid tryck (inte vid omritning)
  row.classList.add('tap'); row.setAttribute('role', 'button'); row.tabIndex = 0;
  row.addEventListener('click', toggle);
  row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  sync();
  return [row, box];
}
// Statistik som staplar (nollrader dolda) och startelvor med lagmärke – används på matchsidan.
function statsPanel(d) {
  const rows = d.stats.filter(([label, h, a]) => h + a > 0 || label.startsWith('Bollinnehav'));
  if (!rows.length) return el('p', { class: 'muted small mp-empty', text: 'Ingen statistik tillgänglig.' });
  return el('div', { class: 'det-stats' }, rows.map(([label, h, a]) => {
    const mx = Math.max(h, a);
    const bar = (w, lead) => { const b = el('span', { class: 'det-bar' + (lead ? ' lead' : '') }); b.style.width = (mx ? 100 * w / mx : 0) + '%'; return b; };
    return el('div', { class: 'det-row' },
      el('div', { class: 'det-top' }, el('span', { class: 'num' + (h > a ? ' lead' : ''), text: String(h) }), el('span', { class: 'det-l', text: label }), el('span', { class: 'num' + (a > h ? ' lead' : ''), text: String(a) })),
      el('div', { class: 'det-bars' }, el('span', { class: 'det-half h' }, bar(h, h > a)), el('span', { class: 'det-half a' }, bar(a, a > h))));
  }));
}
function xiPanel(d, m) {
  if (!d.home && !d.away) return el('p', { class: 'muted small mp-empty', text: 'Ingen laguppställning tillgänglig.' });
  const xi = (t, side) => el('div', { class: 'det-xi' },
    el('div', { class: 'det-team' }, logo(side.logo), el('span', { class: 'det-tn', 'data-no-tr': '', text: side.name }), t && t.formation ? el('span', { class: 'det-f muted', text: t.formation }) : null),
    t ? el('ol', {}, t.xi.map((p) => el('li', {}, el('span', { class: 'det-no', text: p.no }), el('span', { 'data-no-tr': '', text: p.name })))) : el('p', { class: 'muted small', text: '–' }));
  return el('div', { class: 'det-xis' }, xi(d.home, m.home), xi(d.away, m.away));
}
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
      m.state === 'in' ? liveEl('live', m) : (r ? el('span', { class: `badge ${r}`, text: RESULT_LONG[r] }) : null));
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
  const t = liveClock(m);
  if (t) return t;
  const c = (m.clock || '').replace(/'\+(\d+)'?$/, "'+$1");
  return c || 'LIVE';   // 2026-11-21: bara tiden, röd bakgrund visar att det är live
}
// Live-tiden som element som tickar varje sekund (bara texten byts, ingen omritning).
const liveEls = new Map();
let liveTick = null;
function liveEl(cls, m) {
  const e = el('span', { class: cls, text: liveText(m) });
  if (liveClock(m)) {
    liveEls.set(e, m);
    if (!liveTick) liveTick = setInterval(() => {
      for (const [x, mm] of liveEls) { if (!x.isConnected) liveEls.delete(x); else if (!document.hidden) { const t = liveText(mm); if (x.textContent !== t) x.textContent = t; } }
      if (!liveEls.size) { clearInterval(liveTick); liveTick = null; }
    }, 1000);
  }
  return e;
}
// Ställningen som text, utan markering av vem som leder (2026-12-12).
const scoreEl = (m, cls) => el('span', { class: cls, text: scoreText(m.homeScore, m.awayScore) });
// One match as a card row (Matcher): time or score in the middle, the leader's side tinted.
function matchRow(m) {
  const { hs, as, scored, cls } = sides(m);
  const mid = m.state === 'pre' ? el('span', { class: 's', text: fmtTime.format(m.date) })
    : el('span', { class: 's' }, scoreEl(m, 'sc'),
      m.state === 'in' ? liveEl('live', m) : el('span', { class: 'end', text: 'Slut' }));
  // Eget kort per match (2026-11-21): grått tills någon leder, då grön ton och grön kant på ledarens sida.
  const lead = !scored ? '' : hs !== as ? (hs > as ? ' lead lead-h' : ' lead lead-a') : ' lead-d';   // lika: neutral blå (2026-11-29)
  const row = el('div', { class: 'lm mc' + lead, 'data-match': m.id },
    el('span', { class: `t h${cls(hs, as)}` }, teamName(m.home, m.leagueId), logo(m.home.logo)), mid,
    el('span', { class: `t${cls(as, hs)}` }, logo(m.away.logo), teamName(m.away, m.leagueId)));
  goalFlash(row, m);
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
  // Följda lags nästa match (2026-12-08 bara favoriten; 2026-12-11 alla följda lag): eget kort överst under rubriken Följer.
  // 2026-12-11: i tidsordning under en datumrubrik per dag; laget man följer står med ★ och fet stil (annars såg det ut som att man följde båda).
  const fav = (() => {
    const list = [team, ...teams.follow].filter(Boolean), ids = new Set(list.map((t) => String(t.id))), seen = new Set();
    const nxs = list.map((t) => ((teamData(t) || {}).matches || []).filter((m) => m.state !== 'post').sort((a, b) => (a.date < b.date ? -1 : 1))[0])
      .filter((m) => m && !seen.has(m.id) && seen.add(m.id)).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (!nxs.length) return null;   // 2026-12-09: alltid överst, även när matchen är samma dag (syns då också under sin liga)
    const today = fmtDayKey.format(dayAt(0)), tomorrow = fmtDayKey.format(dayAt(1));
    // 2026-12-12: kortet är detsamma på alla dagar – "I morgon" lästes som dagen efter den visade. Datum alltid; Idag/I morgon bara på dagens sida. Pågående: ingen rubrik (kortet och raden säger det själva).
    const dayName = (m) => { const k = fmtDayKey.format(m.date), dt = fmtDate.format(new Date(m.date)); if (m.state === 'in') return ''; if (dayOff !== 0) return dt; return k === today ? `Idag · ${dt}` : k === tomorrow ? `I morgon · ${dt}` : dt; };
    const mark = (out, m) => { const row = [].concat(out)[0]; [[m.home, 0], [m.away, 1]].forEach(([t, i]) => { if (!ids.has(String(t.id))) return; const side = row.querySelectorAll('.t')[i], nm = side && side.querySelector('.tlink'); if (!nm) return;
      side.classList.add('fol'); side.insertBefore(el('span', { class: 'fstar fol-star', 'aria-label': 'Följer', text: '★' }), nm); }); return out; };
    let last = dayName(nxs[0]); const kids = [last ? el('p', { class: 'dfav-d muted small', text: last }) : null, spotCard(nxs[0], ids)];   // datum även över det stora kortet   // 2026-12-11: Mina lag först – närmaste matchen som stort kort, resten som rader
    nxs.slice(1).forEach((m) => { const d = dayName(m); if (d && d !== last) { kids.push(el('p', { class: 'dfav-d muted small', text: d })); last = d; } kids.push(mark(matchRow(m), m)); });
    return el('section', { class: 'dleague dfav' },
      el('h3', { class: 'dl-h' }, el('span', { 'aria-hidden': 'true', text: '⭐ ' }), el('span', { text: 'Följer' })), kids);
  })();
  const secs = [fav, ...ids.map((id) => {
    const ms = (L(id).league || []).filter((m) => sameDay(m, key));
    if (!ms.length) return null;
    return el('section', { class: 'dleague', 'data-lg': id }, el('h3', { class: 'dl-h', text: leagueById(id).name }), ms.map(matchRow));   // data-lg: ligans färg (styles.css, 2026-12-12)
  })].filter(Boolean);
  const box = $('match-list'), done = (l) => fx.loaded(box, l, '.dleague, .dempty');   // 2026-12-12: korten tonar upp när datan kommit
  if (secs.length > (fav ? 1 : 0)) { fill(box, secs); done(false); return; }
  if (fav) { fill(box, fav, el('p', { class: 'dempty muted', text: loading ? 'Laddar…' : 'Inga matcher den här dagen.' })); done(loading); return; }
  if (loading) { fill(box, el('p', { class: 'muted fx-loading', text: 'Laddar…' }), el('div', { 'aria-hidden': 'true' }, [0, 1].map(() => [el('div', { class: 'fx-skel h' }), el('div', { class: 'fx-skel' }), el('div', { class: 'fx-skel' })]))); done(true); return; }   // skelett som skimrar
  fill(box, el('p', { class: 'dempty muted', text: 'Inga matcher den här dagen.' })); done(false);
}

// Mina lag först (2026-12-11): stort kort med lagmärken, nedräkning eller live-ställning och form för följda lag. Tryck = matchsidan.
function spotCard(m, ids) {
  const { hs, as, cls } = sides(m), d = new Date(m.date), live = m.state === 'in';
  const lg = L(m.leagueId) || {}, all = [...(lg.league || []), ...(((teamData(m.home) || {}).matches) || []), ...(((teamData(m.away) || {}).matches) || [])];
  const uniq = [...new Map(all.map((x) => [x.id, x])).values()];
  const side = (t, c) => el('div', { class: 'sp-side' + c + (ids.has(String(t.id)) ? ' fol' : '') }, logo(t.logo),
    el('span', { class: 'sp-name' }, ids.has(String(t.id)) ? el('span', { class: 'fstar', 'aria-hidden': 'true', text: '★ ' }) : null, teamName(t, m.leagueId)), miniForm(formOf(t.id, uniq)));
  const mid = m.state === 'pre'
    ? el('div', { class: 'sp-mid' }, el('span', { class: 'sp-time', text: fmtTime.format(d) }), el('span', { class: 'sp-cd', 'data-kickoff': m.date, text: countdown(d - Date.now()) }))
    : el('div', { class: 'sp-mid' }, scoreEl(m, 'sp-score'),
      live ? liveEl('sp-live', m) : el('span', { class: 'sp-cd', text: 'Slut' }));
  const card = el('div', { class: 'spot' + (live ? ' is-live' : ''), role: 'button', tabindex: 0, 'aria-label': `${m.home.name} mot ${m.away.name}, öppna matchen`,
    on: { click: () => openMatch(m), keydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMatch(m); } } } },
    el('div', { class: 'sp-top' }, el('span', { text: compShort(m) }), el('span', { text: live ? 'Pågår' : m.state === 'pre' ? '' : fmtDate.format(d) })),
    el('div', { class: 'sp-main' }, side(m.home, cls(hs, as)), mid, side(m.away, cls(as, hs))));
  goalFlash(card, m);
  return card;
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
// 2026-12-12: svep i Matcher trycker på dagpilen, så att dagen glider åt rätt håll precis som med pilarna.
onSwipe(document, (dir) => {
  if (view === 'matches') { const b = document.querySelectorAll('#day-bar .dnav')[dir > 0 ? 1 : 0]; if (b && !b.disabled) b.click(); else setDay(dayOff + dir); }
  else if (view === 'table') swipeLeague(dir);
},
  (e) => !e.target.closest('header, nav, .league-picker, dialog, input, textarea, select'));



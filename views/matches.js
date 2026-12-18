// Football, not soccer – Matcher (listor, flikar, Visa fler, svep). Vanligt skript (delar globalt scope med app.js).
'use strict';
// Formkurva (2026-12-11): lagets senaste fem spelade matcher i en lista, äldst först → ['W','D','L'…].
const formMatches = (id, matches) => (matches || []).filter((m) => m.state === 'post' && (String(m.home.id) === String(id) || String(m.away.id) === String(id)))
  .sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-5).filter((m) => resultOf(m, id));
function formOf(id, matches) { return formMatches(id, matches).map((m) => resultOf(m, id)); }
// Formens matcher som lista (2026-12-12, tabellen och lagsidan): senaste först – resultat, ställning, H/B, motståndare, datum; tryck = matchsidan.
const formList = (ms, id) => el('div', { class: 'fx-list' }, ms.slice().reverse().map((m) => {
  const o = opponent(m, id), home = isHomeFor(m, id), res = resultOf(m, id);
  return tappable(el('div', { class: 'fx' },
    el('span', { class: `fl-r ${res}`, 'aria-label': RESULT_LONG[res], text: RESULT_SHORT[res] }),
    el('span', { class: 'fx-sc', text: scoreText(home ? m.homeScore : m.awayScore, home ? m.awayScore : m.homeScore) }),
    el('span', { class: 'fx-o' }, el('span', { class: 'fx-hb', text: home ? 'H' : 'B', title: home ? 'Hemma' : 'Borta' }), logo(o.logo), el('span', { class: 'fx-on', 'data-no-tr': '', text: o.name })),
    el('span', { class: 'fx-d', text: fmtShort.format(new Date(m.date)) })), m);
}));
// Prickarna som knapp (tabellen och lagsidan): tryck fäller ut/ihop matcherna.
function formBtn(rs, open, tog) {
  if (!rs.length) return el('span', { class: 'fdots', role: 'img', 'aria-label': 'Ingen form' });
  const t = (e) => { e.stopPropagation(); e.preventDefault(); tog(); };
  return el('button', { type: 'button', class: 'fdots fbtn', 'aria-expanded': String(open), 'aria-label': 'Form ' + rs.map((x) => RESULT_SHORT[x]).join(' ') + ' – visa matcherna',
    on: { click: t, keydown: (e) => { if (e.key === 'Enter' || e.key === ' ') t(e); } } }, rs.map((x) => el('i', { class: 'fd ' + x })));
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
// Tryck på en match öppnar matchsidan direkt (2026-12-12, som FotMob) – även kommande matcher (nedräkning).
// Den utfällda vyn med mål och kort under raden är borttagen; allt det finns på matchsidan.
// Lagnamnen i en rad som öppnar matchen blir vanlig text (inte egna knappar), så att hela raden går till matchsidan.
function plainNames(row) {
  row.querySelectorAll('.tlink').forEach((n) => { n.classList.add('plain'); n.removeAttribute('role'); n.removeAttribute('tabindex'); n.removeAttribute('aria-label'); });
  return row;
}
function tappable(row, m) {
  const open = () => openMatch(m);
  row.classList.add('tap'); row.setAttribute('role', 'button'); row.tabIndex = 0;
  plainNames(row);
  row.addEventListener('click', open);
  row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  return row;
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
  // 2026-12-12: utbytta i elvan får 🔄 + minut; Byten (minut, ↑ in, ↓ ut) mellan elvan och avbytarna; inbytta först bland avbytarna.
  const subs = (d.events || []).filter((e) => e.kind === 'sub'), num = (x) => parseInt(x, 10) || 999;
  const row = (p, bench) => el('li', { class: ((p.out ? 'p-out' : '') + (p.in ? ' p-in' : '')).trim() || null }, el('span', { class: 'det-no', text: p.no }), el('span', { class: 'det-pn', 'data-no-tr': '', text: p.name }),
    p.out && !bench ? el('span', { class: 'det-sub out', text: `🔄 ${(subs.find((x) => x.other === p.name) || {}).min || ''}`.trim() }) : null);
  const swaps = (t) => t.bench.filter((p) => p.in).map((p) => { const e = subs.find((x) => x.name === p.name); return { min: e ? e.min : '', in: p.name, out: e ? e.other : '' }; }).sort((a, b) => num(a.min) - num(b.min));
  const swapRow = (s) => el('li', { class: 'det-swap' }, el('span', { class: 'det-min', text: s.min }),
    el('span', { class: 'det-sw', 'data-no-tr': '' }, el('span', { class: 'det-in', text: `↑ ${s.in}` }), s.out ? el('span', { class: 'det-out', text: `↓ ${s.out}` }) : null));
  const xi = (t, side) => { const sw = t && t.bench ? swaps(t) : [];
    return el('div', { class: 'det-xi' },
    el('div', { class: 'det-team' }, logo(side.logo), el('span', { class: 'det-tn', 'data-no-tr': '', text: side.name }), t && t.formation ? el('span', { class: 'det-f muted', text: t.formation }) : null),
    t ? el('ol', {}, t.xi.map((p) => row(p))) : el('p', { class: 'muted small', text: '–' }),
    sw.length ? [el('p', { class: 'det-bh', text: 'Byten' }), el('ul', { class: 'det-swaps' }, sw.map(swapRow))] : null,
    t && t.bench && t.bench.length ? [el('p', { class: 'det-bh', text: 'Avbytare' }), el('ol', { class: 'det-bench' }, [...t.bench.filter((p) => p.in), ...t.bench.filter((p) => !p.in)].map((p) => row(p, true)))] : null); };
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
      m.state === 'pre' && kind === 'next' ? el('span', { class: 'countdown', 'data-kickoff': m.date, text: countdown(d - Date.now()) }) : null));
}
const COMP_SHORT = { 'uefa.europa': 'EL', 'uefa.europa.conf': 'ECL' };
const compShort = (m) => { const c = compById(m.leagueId); return (c && c.short) || COMP_SHORT[m.leagueId] || m.league; };
function teamMatchList(list, past, id = favId()) {
  if (!list.length) return null;
  return el('ul', { class: 'mlist' }, list.map((m) => {
    const d = new Date(m.date), o = opponent(m, id), r = resultOf(m, id), home = isHomeFor(m, id);
    const comp = compShort(m);
    return tappable(el('li', { class: past && r === 'W' ? 'win' : past && r === 'L' ? 'lose' : past && r === 'D' ? 'draw' : null },
      el('span', { class: 'd', text: past ? fmtShort.format(d) : `${fmtShort.format(d)} ${fmtTime.format(d)}` }),
      el('span', { class: 'o' }, teamName(o, m.leagueId), ` (${home ? 'H' : 'B'})`),
      el('span', { class: 'c', text: comp }),
      past ? el('span', { class: 'r' }, `${scoreText(home ? m.homeScore : m.awayScore, home ? m.awayScore : m.homeScore)} `, r ? el('span', { class: `badge ${r}`, text: RESULT_SHORT[r] }) : null)
        : el('span', { class: 'r' })), m);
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
// secs: med sekunder ("42:03", bara matchsidan). Annars minuten som påbörjats ("43'"), 2026-12-12: listorna utan sekunder.
function liveText(m, secs = false) {
  if (/^(HT|half ?time)$/i.test(m.detail || '') || /^HT$/i.test(m.clock || '')) return 'HT';
  const t = liveClock(m);
  if (t && !secs) { const x = t.match(/^(\d+):\d\d$/); return x ? `${Number(x[1]) + 1}'` : t; }
  if (t) return t;
  const c = (m.clock || '').replace(/'\+(\d+)'?$/, "'+$1");
  return c || 'LIVE';   // 2026-11-21: bara tiden, röd bakgrund visar att det är live
}
// Live-tiden som element som tickar varje sekund (bara texten byts, ingen omritning).
const liveEls = new Map();
let liveTick = null;
function liveEl(cls, m, secs = false) {
  const e = el('span', { class: cls, text: liveText(m, secs) });
  if (liveClock(m)) {
    liveEls.set(e, [m, secs]);
    if (!liveTick) liveTick = setInterval(() => {
      for (const [x, [mm, sx]] of liveEls) { if (!x.isConnected) liveEls.delete(x); else if (!document.hidden) { const t = liveText(mm, sx); if (x.textContent !== t) x.textContent = t; } }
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
  // 2026-12-13: minuten under ställningen i mitten (förut egen kolumn till vänster – tilläggstid tog plats från namnen).
  // Alla rader har samma höjd, med eller utan minut (styles.css).
  const mid = m.state === 'pre' ? el('span', { class: 's', text: fmtTime.format(m.date) })
    : el('span', { class: 's' }, scoreEl(m, 'sc'), m.state === 'in' ? liveEl('live', m) : null);   // 2026-12-12: inget "Slut"
  // Eget kort per match (2026-11-21): grått tills någon leder, då grön ton och grön kant på ledarens sida.
  const lead = !scored ? '' : hs !== as ? (hs > as ? ' lead lead-h' : ' lead lead-a') : ' lead-d';   // lika: neutral blå (2026-11-29)
  const row = el('div', { class: 'lm mc' + lead, 'data-match': m.id },
    el('span', { class: `t h${cls(hs, as)}` }, teamName(m.home, m.leagueId), logo(m.home.logo)), mid,
    el('span', { class: `t${cls(as, hs)}` }, logo(m.away.logo), teamName(m.away, m.leagueId)));
  goalFlash(row, m);
  return tappable(row, m);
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
  dayOff = off;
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
  // 2026-12-12: rutan Följer överst är borttagen – lagens nästa match finns under Följer. Lagen man följer står i fet stil i ligornas rader.
  const fol = new Set(teams.follow.map((t) => String(t.id)));
  const row = (m) => { const out = matchRow(m), r = [].concat(out)[0], sides = r.querySelectorAll('.t');
    [m.home, m.away].forEach((t, i) => { if (fol.has(String(t.id)) && sides[i]) sides[i].classList.add('fol'); }); return out; };
  const secs = [...ids.map((id) => {
    const ms = (L(id).league || []).filter((m) => sameDay(m, key));
    if (!ms.length) return null;
    // 2026-12-12 (som FotMob): tryck på ligans rubrik → ligans tabell (Tabell har ingen egen ligaväljare längre).
    const toTable = () => { setLeague(id); go('table'); };
    return el('section', { class: 'dleague', 'data-lg': id }, el('h3', { class: 'dl-h tap', role: 'button', tabindex: 0,
      on: { click: toTable, keydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toTable(); } } } },
      el('span', { class: 'dl-n', text: leagueById(id).name }), el('span', { class: 'chv', 'aria-hidden': 'true' })), ms.map(row));   // data-lg: ligans färg (styles.css, 2026-12-12)
  })].filter(Boolean);
  const box = $('match-list'), done = (l) => fx.loaded(box, l, '.dleague, .dempty');   // 2026-12-12: korten tonar upp när datan kommit
  if (secs.length) { fill(box, secs); done(false); return; }
  if (loading && dayFail) {   // 2026-12-18: inget sparat och hämtningen misslyckades – fel med Försök igen, inte skelett för evigt
    fill(box, el('div', { class: 'dempty' }, el('p', { class: 'error', text: navigator.onLine ? 'Kunde inte hämta data. Kontrollera nätet och försök igen.' : 'Offline – ingen sparad data' }),
      el('button', { type: 'button', class: 'btn tonal', text: 'Försök igen', on: { click: () => { dayFail = false; render(); refresh(); } } }))); done(true); return;
  }
  if (loading) { fill(box, el('p', { class: 'sr-only', role: 'status', text: 'Laddar…' }), el('div', { 'aria-hidden': 'true' }, [0, 1].map(() => [el('div', { class: 'fx-skel h' }), el('div', { class: 'fx-skel' }), el('div', { class: 'fx-skel' })]))); done(true); return; }   // skelett som skimrar
  // 2026-12-16 (SPEC Tomt läge): tom dag → knapp till närmaste dag med match i de valda ligorna, framåt i första hand
  // (när matcherna drar igång igen), annars bakåt. Bara inom de dagar som pilarna når (DAY_MAX).
  const keys = new Set(ids.flatMap((id) => (L(id).league || []).map((m) => fmtDayKey.format(m.date))));
  const find = (dir) => { for (let o = dayOff + dir; Math.abs(o) <= DAY_MAX; o += dir) if (keys.has(fmtDayKey.format(dayAt(o)))) return o; return null; };
  const fwd = find(1), to = fwd ?? find(-1);
  fill(box, el('p', { class: 'dempty muted', text: 'Inga matcher den här dagen.' }),
    to == null ? null : el('div', { class: 'dnext' }, el('button', { type: 'button', class: 'btn tonal', on: { click: () => setDay(to) } },
      `${fwd != null ? 'Nästa matchdag' : 'Föregående matchdag'} · ${fmtDate.format(dayAt(to))}`)));
  done(false);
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
// 2026-12-01: svep i Matcher = byt dag, i Tabell = byt liga (2026-12-12: byt läge Enkel/Hel/Form).
// 2026-12-12: svep i Matcher trycker på dagpilen, så att dagen glider åt rätt håll precis som med pilarna.
// 2026-12-12: aldrig när matchsidan är eller nyss var öppen (t.ex. telefonens Bakåt-svep från kanten stänger den mitt i draget),
// och inte från skärmens kanter där telefonen har sina egna svep.
let lastPop = 0;
addEventListener('popstate', () => { lastPop = Date.now(); });
onSwipe(document, (dir) => {
  if (mp || Date.now() - lastPop < 1000) return;
  if (view === 'matches') { const b = document.querySelectorAll('#day-bar .dnav')[dir > 0 ? 1 : 0]; if (b && !b.disabled) b.click(); else setDay(dayOff + dir); }
  else if (view === 'table') { if ($('lg-menu').hidden) swipeTview(dir); }   // 2026-12-12: svep = byt läge, ligan väljs i listan
},
  (e) => !mp && e.touches[0].clientX > 24 && e.touches[0].clientX < innerWidth - 24 && Date.now() - lastPop > 1000 && !e.target.closest('header, nav, .league-picker, .lg-menu, dialog, #match-page, input, textarea, select'));



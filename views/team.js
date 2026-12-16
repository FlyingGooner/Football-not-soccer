// Football, not soccer – Lagsidan: ett lags nästa och senaste match (laget man tryckt på; inget favoritlag sedan 2026-12-12). Vanligt skript (delar globalt scope med app.js).
'use strict';
function renderTeam() {
  $('teambar').hidden = !team;
  for (const id of ['next', 'last']) $('arr-fav').querySelector(`[data-card="${id}"]`).hidden = !team;
  const c = team && (team.color || (teamData() && teamData().color));
  const st = document.documentElement.style, th = teamTheme(c, teamData() && teamData().color2);   // strict #rrggbb only
  if (th) { st.setProperty('--sel', color(c)); st.setProperty('--tc-l', th.light); st.setProperty('--tc-l-on', th.lightInk); st.setProperty('--tc-d', th.dark); st.setProperty('--tc-d-on', th.darkInk); for (const [k, x] of [['--tc2-l', th.stripeLight], ['--tc2-d', th.stripeDark]]) x ? st.setProperty(k, x) : st.removeProperty(k); }
  else for (const k of ['--sel', '--tc-l', '--tc-l-on', '--tc-d', '--tc-d-on', '--tc2-l', '--tc2-d']) st.removeProperty(k);
  if (!team) { $('team-form-list').hidden = true; return; }
  fill($('teambar-logo'), logo(team.logo));
  $('teambar-name').textContent = team.name;
  $('teambar-back').hidden = !peek;   // ← only for a team opened from somewhere (not the favourite)
  const on = isFollowed(team.id), ob = $('teambar-fol');
  fill(ob, el('span', { class: 'lb', text: on ? 'Följer' : 'Följ' })); ob.setAttribute('aria-pressed', String(on));   // en knapp (2026-12-12): fylld = Följ, kontur = Följer
  ob.setAttribute('aria-label', `${on ? 'Sluta följa' : 'Följ'} ${team.name}`);
  const td = teamData();
  const loading = () => (navigator.onLine ? skel(1) : el('span', { class: 'muted', text: 'Offline – ingen sparad data' }));   // 2026-11-23: inte "Laddar…" för alltid
  if (!td) { fill($('team-next'), loading()); fill($('team-last'), loading()); fill($('team-next-list')); fill($('team-last-list')); }
  else {
    const upcoming = td.matches.filter((m) => m.state !== 'post'), past = td.matches.filter((m) => m.state === 'post').reverse();
    $('team-next-title').textContent = upcoming[0] && upcoming[0].state === 'in' ? 'Pågår nu' : 'Nästa match';
    fill($('team-next'), upcoming[0] ? tappable(matchHero(upcoming[0], 'next'), upcoming[0]) : el('p', { class: 'muted', text: 'Ingen inplanerad match.' }));
    fill($('team-next-list'), teamList(upcoming.slice(1), false, CONFIG.upcomingCount));
    fill($('team-last'), past[0] ? tappable(matchHero(past[0], 'last'), past[0]) : el('p', { class: 'muted', text: 'Inga spelade matcher.' }));
    fill($('team-last-list'), teamList(past.slice(1), true, CONFIG.recentCount));
  }
  // Form in the team bar (no placing, no table here; that is under Tabell).
  // 2026-12-12: formen som prickar (som i tabellen); tryck fäller ut matcherna under lagraden.
  const fm = td ? td.matches.filter((m) => m.state === 'post' && m.leagueId === team.leagueId && resultOf(m, team.id)).slice(-5) : [];
  if (!fm.length) teamFormOpen = false;
  fill($('team-form'), fm.length ? formBtn(fm.map((m) => resultOf(m, team.id)), teamFormOpen, () => { const fl0 = $('team-form-list').firstElementChild; if (teamFormOpen && fl0) fx.collapse(fl0); teamFormOpen = !teamFormOpen; renderTeam(); if (teamFormOpen) { const n = $('team-form-list').firstElementChild; if (n) fx.reveal(n); } }) : null);
  const fl = $('team-form-list'); fl.hidden = !teamFormOpen; fill(fl, teamFormOpen ? formList(fm, team.id) : null);
}
// Compact list under Nästa/Senaste match: first `n` rows, Visa fler expands the rest (session only).
const teamOpen = { next: false, last: false };
let teamFormOpen = false;   // formens matcher utfällda under lagraden
function teamList(list, past, n) {
  const key = past ? 'last' : 'next', open = teamOpen[key];
  if (!list.length) return null;
  return [teamMatchList(open ? list : list.slice(0, n), past),
    list.length > n ? el('button', { type: 'button', class: 'btn text more-btn', 'data-more': key, text: open ? 'Visa färre' : `Visa fler (${list.length - n})`,
      on: { click: () => { teamOpen[key] = !open; renderTeam(); } } }) : null];
}

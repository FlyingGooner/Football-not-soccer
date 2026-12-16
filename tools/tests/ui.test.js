// UI tests in dist/football-not-soccer.html with a fake ESPN (ui-before.js). Run: tools\test.ps1 football-not-soccer
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src https://site.api.espn.com; img-src 'self' https://a.espncdn.com; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'";
const click = (s) => { const n = typeof s === 'string' ? T.$(s) : s; T.ok(n, `saknas: ${s}`); n.click(); };
const tab = (v) => click(`#tabbar [data-view="${v}"]`);
const settle = () => T.until(() => !busy && !again && !leagueTimer, 'refresh blev inte klar');
const tableRows = () => [...document.querySelectorAll('#table-full tbody tr')];
const pickLeague = (id) => { if (T.$('#lg-menu').hidden) click('#table-lg'); click(`#lg-menu [data-league="${id}"]`); };   // Tabell: listan under ligans namn (2026-12-12)
const heads = () => [...document.querySelectorAll('#match-list .dl-h')].map((n) => n.textContent);
// Swipe handled on document (bubbles), only clearly horizontal.
const swipe = (node, x0, x1, y1 = 100) => {
  const t = (x, y) => new Touch({ identifier: 1, target: node, clientX: x, clientY: y });
  node.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(x0, 100)], changedTouches: [t(x0, 100)] }));
  node.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t(x1, y1)] }));
};

// The test file (dist) gets a rewritten CSP from build-single.ps1 (inline code), so only the network directives are compared.
T.test('säkerhet: CSP-nätverk bara ESPN, no-referrer', () => {
  const d = (csp) => Object.fromEntries(csp.split(';').map((s) => s.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
  const want = d(CSP), got = d(T.$('meta[http-equiv="Content-Security-Policy"]').content);
  T.eq(got['connect-src'], want['connect-src']);
  T.eq(got['img-src'].filter((v) => v !== 'data:'), want['img-src']);
  T.eq(got['default-src'], ["'none'"]);
  T.eq(T.$('meta[name="referrer"]').content, 'no-referrer');
});
T.test('struktur: rubrik med version, meny nertill med fyra flikar', () => {
  T.eq(T.$('.brand').textContent, 'Football, not soccer');
  T.ok(T.$('#version').textContent.startsWith('v'), 'version');
  T.eq([...document.querySelectorAll('#tabbar .tab')].map((t) => t.textContent), ['⚽Matcher', '📋Tabell', '⭐Följer', '⚙️Inst.']);
});
T.test('första start: Matcher idag, matcherna under varje liga, pågående med minut', async () => {
  await settle();
  T.eq(view, 'matches');
  T.ok(!T.$('#view-matches').hidden && T.$('#view-table').hidden, 'bara Matcher syns');
  T.eq(T.$('#tabbar .tab.on').dataset.view, 'matches');
  T.eq(T.$('#day-bar .dmain').textContent, 'Idag');
  T.eq(heads(), ['Premier League', 'LaLiga', 'Serie A', 'Champions League'], 'ligorna i väljarens ordning');
  T.eq(T.$('#match-list .live').textContent, "67'", 'live med minut');
  T.ok(!T.$('#view-matches .league-picker'), 'ingen ligaväljare i Matcher');
});
T.test('Matcher: svep byter dag, lodrätt svep ignoreras, ‹ › och tryck på fliken = idag', async () => {
  T.ok(!T.$('#card-matches h2'), 'ingen rubrik Matcher');
  swipe(T.$('#card-matches'), 300, 100, 400);
  T.eq(dayOff, 0, 'lodrätt svep ignoreras');
  swipe(T.$('#card-matches'), 300, 100);
  T.eq(T.$('#day-bar .dmain').textContent, 'I morgon');
  T.ok(!T.$('#match-list .live'), 'ingen live i morgon');
  swipe(T.$('#card-matches'), 100, 300); swipe(T.$('#card-matches'), 100, 300);
  T.eq(T.$('#day-bar .dmain').textContent, 'I går');
  T.ok(!T.$('#match-list .end') && ![...document.querySelectorAll('#match-list .lm')].some((r) => r.textContent.includes('Slut')), 'spelade utan Slut');
  for (let i = 0; i < 20; i++) click('#day-bar .dnav:first-child');
  T.eq(dayOff, -DAY_MAX, 'högst två veckor bakåt');
  T.ok(T.$('#day-bar .dnav:first-child').disabled, '‹ avstängd');
  tab('matches');
  T.eq(dayOff, 0, 'tryck på Matcher = idag');
});
T.test('cache: ingen ny hämtning av tabell eller intervall vid flikbyte', async () => {
  tab('table');
  await settle();
  const before = __calls.length;
  tab('matches');
  await settle();
  tab('table');
  await settle();
  const urls = __calls.slice(before).map((c) => c.url);
  T.ok(!urls.some((u) => u.includes('standings')), 'tabellen hämtas inte igen: ' + urls.join());
  T.ok(urls.every((u) => !u.includes('dates=')), 'bara dagens scoreboard (pågående match)');
  tab('matches');
  await settle();
});
T.test('säkerhet: bara ESPN:s API, utan cookies och referer, med tidsgräns', () => {
  T.ok(__calls.length > 0, 'inga anrop');
  for (const c of __calls) {
    T.ok(c.url.startsWith('https://site.api.espn.com/apis/'), 'fel värd: ' + c.url);
    T.eq([c.opts.credentials, c.opts.cache, c.opts.referrerPolicy], ['omit', 'no-store', 'no-referrer']);
    T.ok(c.opts.signal instanceof AbortSignal, 'tidsgräns saknas: ' + c.url);
  }
});
T.test('säkerhet: klubbmärken från annan värd visas inte', () => {
  T.eq(document.querySelectorAll('img:not(.shot)').length, 0, 'bara manualens bilder');
  T.ok(document.querySelectorAll('.ph').length > 0, 'platshållare');
});
T.test('ligor: följda överst i listan, VM väljs under Inställningar och visar grupper, svep byter läge', async () => {
  const picker = () => { click('#table-lg'); const r = [...document.querySelectorAll('#lg-menu .lg-fol [data-league]')].map((b) => b.dataset.league); click('#table-lg'); return r; };
  T.eq(picker(), ['eng.1', 'esp.1', 'ita.1', 'uefa.champions']);
  click('#table-lg');
  T.ok(!T.$('#lg-menu').hidden && T.$('#table-lg').getAttribute('aria-expanded') === 'true', 'listan öppen');
  T.ok(T.$('#lg-menu .lg-rest [data-league="ger.1"]'), 'fler ligor under');
  document.body.click();
  T.ok(T.$('#lg-menu').hidden, 'tryck utanför stänger');
  tab('settings');
  click(T.$('.lay-list[data-view="leagues"] [aria-label="Följ VM"]'));
  T.eq(JSON.parse(localStorage.getItem('fns.layout.v1')).leagues.hidden.includes('fifa.world'), false);
  tab('table');
  await settle();
  T.eq(picker(), ['eng.1', 'esp.1', 'ita.1', 'uefa.champions', 'fifa.world']);
  pickLeague('fifa.world');
  await settle();
  T.eq([...document.querySelectorAll('#table-full .grp')].map((h) => h.textContent), ['Group A', 'Group B']);
  T.eq(document.querySelectorAll('#table-full tbody tr').length, 8);
  const card = T.$('#view-table'), tv = () => T.$('#tview-slot [aria-pressed="true"]').dataset.tview;
  T.eq(tv(), 'short');
  swipe(card, 300, 100);
  T.eq([league, tv()], ['fifa.world', 'full'], 'svep vänster → Hel, samma liga');
  swipe(card, 300, 100);
  T.eq(tv(), 'full', 'stannar vid Hel (Form är prickar i Enkel)');
  T.eq(document.querySelectorAll('#tview-slot button').length, 2, 'två lägen');
  swipe(card, 100, 300); swipe(card, 100, 300);
  T.eq(tv(), 'short');
  pickLeague('ger.1');   // en liga man inte följer
  await settle();
  T.eq([league, T.$('#table-title').textContent], ['ger.1', 'Bundesliga']);
  tab('settings');
  click('[data-reset="leagues"]');
  T.eq(league, 'eng.1', 'dold liga → första synliga');
  await settle();
  T.eq(picker(), ['eng.1', 'esp.1', 'ita.1', 'uefa.champions']);
});
T.test('Tabell: hela tabellen med zoner', async () => {
  tab('table');
  await settle();
  T.eq(location.hash, '#table');
  T.ok(/^Premier League( · live)?$/.test(T.$('#table-title').textContent), T.$('#table-title').textContent);
  T.eq(tableRows().length, 20);
  T.ok(tableRows()[0].classList.contains('zone-cl') && tableRows()[19].classList.contains('zone-rel'), 'zoner');
  const fb = T.$('#table-full .fbtn');
  T.ok(fb, 'formprickar i Enkel');
  fb.click(); T.eq(document.querySelectorAll('#table-full tr.fexp').length, 1, 'tryck på formen fäller ut matcherna');
  T.ok(T.$('#table-full tr.fexp .fx.tap'), 'matcherna går att trycka på');
  T.$('#table-full .fbtn[aria-expanded="true"]').click(); T.eq(document.querySelectorAll('#table-full tr.fexp').length, 0, 'tryck igen fäller ihop');
});
T.test('ligaväljare: LaLiga sparas och visas på båda flikarna', async () => {
  pickLeague('esp.1');
  await settle();
  T.ok(/^LaLiga( · live)?$/.test(T.$('#table-title').textContent), T.$('#table-title').textContent);
  T.eq(localStorage.getItem('fns.league.v1'), '"esp.1"');
  T.ok(!T.$('.league-picker'), 'ingen ligaväljare');
  tab('matches'); await settle();
  click(T.$('#match-list .dleague[data-lg="ita.1"] .dl-h'));
  await settle();
  T.eq([view, league], ['table', 'ita.1'], 'ligans rubrik i Matcher öppnar dess tabell');
  pickLeague('esp.1'); await settle();
  tab('matches');
  await settle();
});
T.test('säkerhet: data från källan renderas som text, aldrig HTML', () => {
  T.ok(T.$('#table-full').textContent.includes('<img src=x onerror=alert(1)>'), 'namnet visas som text');
  T.eq(document.querySelectorAll('img[src="x"]').length, 0);
});
const follows = () => (JSON.parse(localStorage.getItem('fns.teams.v1')) || { follow: [] }).follow.map((t) => t.id);
const realRows = (sel) => document.querySelectorAll(`${sel} li:not(.lmx)`).length;
T.test('utan lag: Lag tom, Välj lag öppnar lagväljaren, ← tillbaka; ingen Favorit-flik (2026-12-12)', () => {
  T.ok(!T.$('#tabbar [data-view="fav"]') && !T.$('#team-empty') && !T.$('#teambar-fav'), 'inget favoritlag');
  tab('team');
  T.ok(!T.$('#lag-empty').hidden, 'tom lagvy');
  click('#lag-empty [data-open-pick]');
  T.eq(view, 'pick');
  T.eq(document.querySelectorAll('#pick-list .pick-l').length, LEAGUES.filter((l) => l.kind === 'league').length, 'bara ligor');
  click('#pick-back');
  T.eq(view, 'team');
});
T.test('Tabell: tryck visar lagsidan, Följ följer där, egen färg', async () => {
  tab('table');
  await settle();
  click(tableRows()[1]);
  T.eq(view, 'fav');
  T.eq(T.$('#teambar-name').textContent, 'Esp 2');
  T.eq(follows(), [], 'tryck följer inte');
  T.eq(T.$('#tabbar .on').dataset.view, 'table', 'Tabell förblir markerad');
  history.back();
  await T.until(() => view === 'table', 'Bakåt → Tabell');
  click(tableRows()[1]);
  T.ok(!T.$('#teambar-back').hidden, '← syns');
  click('#teambar-back');
  await T.until(() => view === 'table', '← → Tabell');
  click(tableRows()[1]);
  T.eq(view, 'fav');
  click('#teambar-fol');
  T.eq(follows(), ['202']);
  T.eq(T.$('#teambar-fol').textContent, 'Följer');
  click('#teambar-fol');
  T.eq(follows(), [], '✓ slutar följa, laget visas kvar');
  T.eq(T.$('#teambar-name').textContent, 'Esp 2');
  click('#teambar-fol');
  tab('table');
  await settle();
  T.ok(tableRows()[1].classList.contains('me') && tableRows()[1].style.getPropertyValue('--tc') === '#3366cc', 'markerad med lagets färg');
  click(tableRows()[2]); click('#teambar-fol');
  T.eq(follows(), ['202', '203']);
  tab('matches'); await settle();
  T.ok(!T.$('#match-list .dfav'), 'ingen ruta Följer överst (2026-12-12, finns under Följer)');
  const fol = [...document.querySelectorAll('#match-list .t.fol')].map((n) => n.textContent.trim());
  T.ok(fol.includes('Esp 2') && fol.includes('Esp 3') && fol.length === 2, 'lagen man följer i fet stil i ligans rader: ' + fol);
  tab('table');
});
T.test('lagväljaren: liga fälls ut, + följer, högst 8, ingen favoritknapp', async () => {
  tab('team');
  click('#lag-cards .fol-add');
  T.eq(view, 'pick');
  click('[data-pick-league="eng.1"]');
  await T.until(() => T.$('#pick-list [data-team="101"]'), 'lagen i PL');
  const btn = (id, c) => T.$(`#pick-list [data-team="${id}"] .${c}`);
  T.ok(!T.$('#pick-list .pk-fav'), 'ingen ☆');
  click(btn('101', 'pk-fol')); click(btn('102', 'pk-fol'));
  T.eq(follows(), ['202', '203', '101', '102']);
  for (const id of ['103', '104', '105', '106']) click(btn(id, 'pk-fol'));
  T.eq(follows().length, 8);
  click(btn('107', 'pk-fol'));
  T.eq(follows().length, 8, 'det 9:e följs inte');
  T.ok(T.$('#snack-text').textContent.includes('högst 8'), T.$('#snack-text').textContent);
  click(btn('106', 'pk-fol'));
  T.eq(follows().length, 7);
  T.eq(T.$('#pick-count').textContent, '7 av 8 följda');
});
T.test('Lagsidan: laget, form, listor; tryck på spelad match → matchsidan med mål via summary', async () => {
  tab('team');
  await settle();
  const ff = T.$('#lag-cards [data-team="102"] .fol-h .fbtn');
  T.ok(ff, 'formen i Följer-kortet');
  ff.click(); T.eq(view, 'team', 'tryck på prickarna öppnar inte lagsidan'); T.eq(document.querySelectorAll('#lag-cards [data-team="102"] .fol-fx .fx').length, 5, 'matcherna fälls ut i kortet');
  T.$('#lag-cards [data-team="102"] .fol-h .fbtn').click(); T.ok(!T.$('#lag-cards .fol-fx'), 'fälls ihop');
  click('#lag-cards [data-team="102"] .lag-open');
  T.eq(view, 'fav');
  T.eq(T.$('#teambar-name').textContent, 'Eng 2');
  T.eq(document.querySelectorAll('#team-form .fd').length, 5, 'formen som prickar');
  T.$('#team-form .fbtn').click(); T.eq(document.querySelectorAll('#team-form-list .fx.tap').length, 5, 'tryck på prickarna visar matcherna');
  T.$('#team-form .fbtn').click(); T.ok(T.$('#team-form-list').hidden, 'tryck igen fäller ihop');
  T.eq(realRows('#team-last-list'), 3);
  T.ok(!T.$('#view-fav table') && !T.$('#team-last .evs, #team-last .lmx'), 'ingen tabell, ingen utfälld vy');
  const m = T.$('#team-last .hero');
  click(m);   // 2026-12-12: direkt till matchsidan (som FotMob)
  T.ok(!T.$('#match-page').hidden && location.hash === '#match', 'matchsidan öppen, ett steg');
  await T.until(() => T.$('#match-page .mp-tab[data-tab="stats"]'), 'flikarna'); click('#match-page .mp-tab[data-tab="stats"]');   // händelserna: kort under statistiken
  await T.until(() => (T.$('#match-page .mp-evs') || {}).textContent?.includes('S. Summary'), 'mål från summary');
  T.ok(__calls.some((c) => /\/eng\.1\/summary\?event=\d+$/.test(c.url)), 'summary-anrop');
  T.eq(Object.keys(JSON.parse(localStorage.getItem('fns.goals.v1'))).length, 1);
  history.back(); await T.until(() => T.$('#match-page').hidden, 'Bakåt stänger');
});
T.test('Matchsida: tryck på matchen öppnar sidan, flikar, Bakåt stänger (2026-12-09)', async () => {
  const n = __calls.length, tabs = () => document.querySelectorAll('#match-page .mp-tab');
  click('#team-last .hero');
  T.ok(!T.$('#match-page').hidden && location.hash === '#match', 'sidan öppen, ett steg');
  T.eq([...tabs()].map((t) => t.dataset.tab), ['com', 'stats', 'xi'], 'Kommentarer, Statistik, Startelvor – ingen flik Händelser (2026-12-12)');
  T.eq(T.$('#match-page .mp-tab.on').dataset.tab, 'com', 'alltid Kommentarer först (2026-12-12)');
  tabs()[1].click();
  await T.until(() => T.$('#match-page .det-stats'), 'statistik');
  T.ok(T.$('#match-page .det-stats').textContent.includes('Bollinnehav'), 'bollinnehav');
  T.eq(document.querySelectorAll('#match-page .mp-card').length, 2, 'två kort: statistik och händelser');
  T.ok(T.$('#match-page .mp-card:last-child .mp-ev'), 'händelserna i andra kortet');
  T.ok(!T.$('#match-page .mp-varnow'), 'ingen VAR-banner i en spelad match');
  T.eq((T.$('#match-page .mp-ev.k-var .mp-vo') || {}).textContent, 'Mål bortdömt', 'VAR-utfallet i händelserna');
  tabs()[2].click();
  T.eq(document.querySelectorAll('#match-page .det-xi > ol:not(.det-bench) li').length, 22, 'två elvor');
  T.eq(document.querySelectorAll('#match-page .det-bench li').length, 4, 'avbytare under varje elva (2026-12-12)');
  T.eq((T.$('#match-page .det-xi > ol:not(.det-bench) li.p-out .det-sub.out') || {}).textContent, "🔄 67'", 'utbytt i elvan: 🔄 + minut');
  T.eq(document.querySelectorAll('#match-page .det-swap').length, 2, 'Byten mellan elvan och avbytarna');
  T.eq(T.$('#match-page .det-swap').textContent, "67'↑ Inbytt↓ Spelare 10", 'byte: minut, in, ut');
  T.ok(T.$('#match-page .det-swaps').nextElementSibling.classList.contains('det-bh'), 'Byten före Avbytare');
  T.eq(T.$('#match-page .det-bench li').classList.contains('p-in'), true, 'inbytta först');
  // Svep (2026-12-12): höger → förra fliken, vänster vid sista fliken stannar, kort drag byter inte.
  const sw = (x0, x1) => { const b = T.$('#match-page .mp-body'), t = (x) => new Touch({ identifier: 1, target: b, clientX: x, clientY: 300 });
    b.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(x0)] }));
    for (let i = 1; i <= 4; i++) b.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, touches: [t(x0 + (x1 - x0) * i / 4)] }));
    b.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [t(x1)] }));
    return T.$('#match-page .mp-tab.on').dataset.tab; };
  T.eq([sw(300, 40), sw(40, 300), sw(200, 230), sw(40, 300)], ['xi', 'stats', 'stats', 'com'], 'svep byter flik');
  T.ok(!T.$('#match-page').hidden, 'svep stänger inte sidan');
  T.ok(__calls.length <= n + 1, 'högst ett anrop');
  history.back(); await T.until(() => T.$('#match-page').hidden, 'Bakåt stänger');
  T.eq(view, 'fav', 'kvar på lagsidan');
  click('#team-last .hero');   // samma match igen: Kommentarer, inte fliken man lämnade (2026-12-12)
  T.eq(T.$('#match-page .mp-tab.on').dataset.tab, 'com', 'öppnas igen på Kommentarer');
  history.back(); await T.until(() => T.$('#match-page').hidden, 'Bakåt stänger igen');
});
T.test('Följer (2026-12-12): ett rent kort per lag – rubrik, nästa match, senaste resultat; pågående först', async () => {
  tab('team');
  await settle();
  const cards = () => [...document.querySelectorAll('#lag-cards .card.lag')].map((c) => c.dataset.team);
  T.eq(cards().length, 7);
  T.ok(!T.$('#lag-chips') && !T.$('#lag-live'), 'ingen märkesrad, ingen ruta Pågår nu');
  const first = T.$('#lag-cards .card.lag');
  T.ok(first.querySelector('.fn.is-live .live'), 'pågående match först, med live-tid');
  T.ok([...document.querySelectorAll('#lag-cards .card.lag')].every((c) => c.querySelector('.fn-list, .fol-msg')), 'nästa match eller en rad i varje kort');
  T.ok(!T.$('#lag-cards .fl'), 'ingen Senast-rad (finns i formen)');
  T.ok([...first.querySelectorAll('.fn-list > .fn')].length === 2 && first.querySelector('.fn-list .fn-sc[class*="res-"]'), 'senast spelade och nästa match under varandra (2026-12-14)');
  T.ok(!T.$('#lag-cards .fn-cap, #lag-cards .fm-cap'), 'inga rubriker ovanför matcherna');
  click(T.$('#lag-cards .fn.is-live'));
  T.ok(!T.$('#match-page').hidden, 'nästa match → matchsidan');
  await T.until(() => T.$('#match-page .mp-varnow'), 'pågående match: VAR-granskning pågår under ställningen (2026-12-12)');
  history.back(); await T.until(() => T.$('#match-page').hidden, 'stängd');
  click('#lag-cards [data-team="202"] .lag-open');
  T.eq(view, 'fav');
  T.eq(T.$('#teambar-name').textContent, 'Esp 2', 'lagnamnet öppnar lagets vy');
  T.eq(T.$('#teambar-fol').textContent, 'Följer');
  tab('team');
});
T.test('Inst.: följda lag, ✕ slutar följa och tar bort cachen', () => {
  tab('settings');
  T.eq(T.$('#hint-team').textContent, '7 lag · 4 ligor');
  T.eq(T.$('#hint-follow').textContent, '7 av 8');
  T.ok(!T.$('#follow-list .rfav'), 'ingen ★');
  click(document.querySelectorAll('#follow-list .rdel')[0]);
  T.eq(follows().length, 6);
  T.ok(!(follows().includes('202')), 'Esp 2 följs inte');
  T.ok(!('202' in JSON.parse(localStorage.getItem('fns.cache.v4')).teams), 'cachen borttagen');
  T.ok(T.$('#foot').textContent.includes('v' + self.APP_VERSION), 'version i foten');
});
T.test('fliken sparas och appen öppnas på den', () => {
  T.eq(localStorage.getItem('fns.tab.v1'), '"settings"');
});
T.test('Bakåt går igenom flikarna man besökt', async () => {
  tab('matches'); tab('table'); tab('team');
  history.back();
  await T.until(() => view === 'table', 'Bakåt → Tabell');
  history.back();
  await T.until(() => view === 'matches', 'Bakåt → Matcher');
  tab('settings');
});
T.test('CL: lag får sin inhemska liga', async () => {
  tab('table');
  await settle();
  pickLeague('uefa.champions');
  await settle();
  T.ok(/^Champions League( · live)?$/.test(T.$('#table-title').textContent), T.$('#table-title').textContent);
  click(tableRows()[3]);   // Ita 1 → lagsidan, Följ
  click('#teambar-fol');
  await T.until(() => (JSON.parse(localStorage.getItem('fns.teams.v1')).follow.find((t) => t.id === '301') || {}).leagueId === 'ita.1', 'inhemsk liga hittades inte');
});
T.test('Matcher: tryck på spelad, pågående och kommande match öppnar matchsidan; ingen utfälld vy (2026-12-12)', async () => {
  tab('matches');
  await settle();
  for (const [off, sel] of [[-1, '.dleague .lm.tap'], [0, '.live'], [0, '.dleague .lm:not(:has(.sc))']]) {
    setDay(off);
    const row = T.$('#match-list ' + sel).closest('.lm');
    T.ok(row && row.getAttribute('role') === 'button', 'tryckbar rad ' + sel);
    click(row);
    T.ok(!T.$('#match-page').hidden, 'matchsidan öppen ' + sel);
    T.ok(!T.$('#match-list .evs, #match-list .lmx'), 'ingen utfälld vy');
    history.back(); await T.until(() => T.$('#match-page').hidden, 'stängd ' + sel);
  }
  setDay(0);
});
T.test('matchsidan: andra gula visas 🟨🟥, live-tid med tilläggstid och HT', () => {
  const evs = [{ kind: 'yellow', min: "20'", name: 'X', teamId: '1' }, { kind: 'red', min: "70'", name: 'X', teamId: '1' }, { kind: 'red', min: "80'", name: 'Y', teamId: '2' }];
  T.eq(evs.map((e) => mpIcon(evs, e)), ['🟨', '🟨🟥', '🟥']);
  T.eq(liveText({ clock: "45'+3'", detail: '' }), "45'+3");
  T.eq(liveText({ clock: "45'", detail: 'HT' }), 'HT');
  const lm = { id: 'lt1', state: 'in', period: 2, secs: 2523, at: Date.now(), clock: "42'" };   // 42:03 spelat
  T.eq([liveText(lm), liveText(lm, true)], ["43'", '42:03'], 'listorna utan sekunder, matchsidan med (2026-12-12)');
});
T.test('export: bara inställningar, ingen matchdata', () => {
  const t = exportText(settings(), '2026-11-11');
  T.ok(!t.includes('matches') && !t.includes('homeScore'), 'ingen matchdata');
  T.eq(JSON.parse(t).data.teams.follow.length, 7);   // 6 kvar + Ita 1
});
T.test('import: dialog, ersätt och ångra', async () => {
  tab('settings');
  const text = JSON.stringify({ app: 'football-not-soccer', format: 1, exported: '2026-11-01', data: { league: 'eng.1', teams: { favorite: '105', follow: [{ id: '105', name: 'Eng 5', leagueId: 'eng.1' }] } } });
  T.$('#import-text').value = text;
  click('#import-btn');
  await T.until(() => T.$('#import-dialog').open, 'importdialog');
  T.ok(T.$('#imp-sum').textContent.includes('1 följda lag') && !T.$('#imp-sum').textContent.includes('Favorit'), T.$('#imp-sum').textContent);
  click('#imp-ok');
  T.$('#import-dialog').close();
  T.eq(T.$('#hint-team').textContent, '1 lag · 4 ligor');
  click('#snack-action');   // Ångra
  T.ok(follows().includes('301'), 'återställt');
});
T.test('offline: sparad data och felmeddelande, aldrig blank skärm', async () => {
  tab('table');
  await settle();
  __fail = true; recentUrls.clear();   // otherwise the answer from under a minute ago is reused
  refresh();
  await settle();
  T.ok(T.$('#status').classList.contains('error'), 'statusraden visar fel');
  T.ok(tableRows().length > 0, 'sparad tabell visas');
  __fail = false;
});
T.test('radera all data: alla fns.*-nycklar, andra appars nycklar kvar', () => {
  tab('settings');
  localStorage.setItem('bb.data', '1');
  click('#reset');
  click('#cd-ok');
  T.$('#confirm-dialog').close();
  T.eq(Object.keys(localStorage).filter((k) => k.startsWith('fns.')), []);
  T.eq(localStorage.getItem('bb.data'), '1');
  T.eq(T.$('#hint-team').textContent, 'Inga lag · 4 ligor');
});
T.test('kortordning: flytta och dölja kort, sparas och återställs', async () => {
  tab('settings');
  T.ok(!T.$('.lay-list[data-view="matches"]'), 'Matcher har bara ett kort, ingen lista');
  const list = () => [...document.querySelectorAll('.lay-list[data-view="fav"] li .row-name')].map((n) => n.textContent);
  T.eq(list(), ['Nästa match', 'Senaste match']);
  click(T.$('.lay-list[data-view="fav"] [aria-label="Flytta upp Senaste match"]'));
  T.eq(list(), ['Senaste match', 'Nästa match']);
  click(T.$('.lay-list[data-view="fav"] [aria-label="Dölj Nästa match"]'));
  T.eq(JSON.parse(localStorage.getItem('fns.layout.v1')).fav, { order: ['last', 'next'], hidden: ['next'] });
  T.eq(T.$('#hint-layout').textContent, 'Egen');
  T.eq([...T.$('#arr-fav').children].map((n) => n.dataset.card), ['last', 'next']);
  click('[data-reset="fav"]');
  T.eq(localStorage.getItem('fns.layout.v1'), null);
  T.eq([...T.$('#arr-fav').children].map((n) => n.dataset.card), ['next', 'last']);
});
T.test('lagnamn i matchrad öppnar matchsidan; laget på matchsidan öppnar lagets vy (2026-12-12)', async () => {
  tab('matches');
  await settle();
  const n = T.$('#view-matches .lm .tlink');
  T.ok(n && n.classList.contains('plain') && !n.getAttribute('role'), 'namnet är text i raden');
  const name = n.textContent;
  click(n);
  T.ok(!T.$('#match-page').hidden, 'matchsidan öppnades');
  const side = [...document.querySelectorAll('#match-page .mp-side')].find((x) => x.textContent.includes(name));
  T.ok(side && side.getAttribute('role') === 'button', 'laget är tryckbart');
  click(side);
  await T.until(() => T.$('#match-page').hidden && view === 'fav', 'lagets vy');
  T.eq(T.$('#teambar-name').textContent, name);
  tab('matches');
});
T.test('Matcher utan matcher en dag: kort rad och knapp till nästa matchdag', () => {
  const ids = pickerLeagues(layout), saved = ids.map((id) => L(id).league);
  ids.forEach((id) => { L(id).league = L(id).league.filter((m) => new Date(m.date) - Date.now() > 2 * 864e5); });
  renderLeagueMatches();
  T.eq(T.$('#match-list .dempty').textContent, 'Inga matcher den här dagen.');
  // 2026-12-16: knapp till nästa dag med matcher (slipper bläddra)
  const nb = T.$('#match-list .dnext button');
  T.ok(nb && /^Nästa matchdag · .+$/.test(nb.textContent), 'knapp: när matcherna drar igång igen (SPEC Tomt läge)');
  click(nb);
  T.ok(T.$('#match-list .lm') && !T.$('#match-list .dempty'), 'knappen → dagen med matcher');
  ids.forEach((id) => { L(id).league = saved[ids.indexOf(id)].filter((m) => new Date(m.date) - Date.now() < -2 * 864e5); }); setDay(0); renderLeagueMatches();
  T.ok(/^Föregående matchdag · /.test(T.$('#match-list .dnext button')?.textContent || ''), 'inga kommande: knapp till föregående matchdag');
  ids.forEach((id) => { L(id).league = []; }); renderLeagueMatches();
  T.ok(!T.$('#match-list .dnext'), 'inga matcher alls: ingen knapp');
  ids.forEach((id, i) => { L(id).league = saved[i]; });
  setDay(0);
});
T.test('anrop: alla ligor i väljaren per månad, inga lagscheman', async () => {
  const lg = cache.leagues;
  for (const id of Object.keys(lg)) delete lg[id];
  const before = __calls.length;
  tab('table'); tab('matches');
  await settle();
  const urls = __calls.slice(before).map((c) => c.url);
  T.ok(!urls.some((u) => /\/teams\//.test(u)), 'inga lagscheman: ' + urls.join());
  T.ok(urls.every((u) => !u.includes('dates=') || /dates=\d{6}$/.test(u)), 'bara månader');
  T.ok(['eng.1', 'esp.1', 'ita.1', 'uefa.champions'].every((id) => L(id).range && L(id).league.length), 'alla fyra ligorna');
  T.ok(heads().includes('Champions League'), 'CL: dagens matcher');
});
T.test('anrop: snabbt ligabyte hämtar bara sista ligan, samma URL högst en gång per minut', async () => {
  tab('table');
  await settle();
  const before = __calls.length;
  pickLeague('eng.1'); pickLeague('esp.1'); pickLeague('ita.1');
  await settle();
  const urls = __calls.slice(before).map((c) => c.url);
  T.ok(!urls.some((u) => u.includes('/esp.1/')), 'passerad liga hämtas inte: ' + urls.join());
  T.eq(new Set(urls).size, urls.length, 'ingen URL två gånger');
});
T.test('Lag: all-schema (2 anrop), vänskapsmatcher bort, live var 20:e sekund', async () => {
  T.eq(CONFIG.livePollMs, 20000);
  T.ok(!/Uppdaterad/.test(T.$('#status').textContent), 'tiden står inte bredvid namnet: ' + T.$('#status').textContent);   // 2026-12-16: flyttad till Inställningar
  T.ok(/^Senast uppdaterad (\S.* )?\d{2}[:.]\d{2}/.test(T.$('#foot-upd').textContent), 'tiden längst ner i Inställningar: ' + T.$('#foot-upd').textContent);
  const urls = __calls.map((c) => c.url).filter((u) => u.includes('/teams/'));
  T.ok(urls.length > 0 && urls.every((u) => /soccer\/all\/teams\/\d+\/schedule/.test(u) || /soccer\/[a-z.]+\/teams\/\d+$/.test(u)), urls.join());
  T.ok(Object.values(cache.teams).every((t) => t.matches.every((m) => m.leagueId !== 'club.friendly' && m.id !== '1')), 'vänskapsmatch borttagen');
});

T.test('vyn spränger inte bredden', () => {
  tab('matches');
  T.eq(getComputedStyle(T.$('#view-matches')).gridTemplateColumns.split(' ').length, 1);
});

T.test('Lösenordsgenerator: fyller båda fälten, Kopiera bara för genererat lösenord (U5)', async () => {
  const $id = (id) => document.getElementById(id);
  const done = Backup.askPassword('export');
  T.ok($id('pw-copy').disabled && $id('pw-user').autocomplete === 'username', 'Kopiera avstängd före generering');
  $id('pw-gen').click();
  const pwd = $id('pw-1').value;
  T.ok(/^([A-Za-z2-9]{4}-){3}[A-Za-z2-9]{4}$/.test(pwd) && pwd === $id('pw-2').value && $id('pw-show').checked, 'båda fälten ifyllda och synliga');
  T.ok(!$id('pw-preview').hidden && !$id('pw-copy').hidden && !$id('pw-copy').disabled, 'förhandsvisning och Kopiera');
  $id('pw-1').value += 'x'; $id('pw-1').dispatchEvent(new Event('input'));
  T.ok($id('pw-copy').disabled, 'Kopiera av när lösenordet ändras för hand');
  $id('pw-cancel').click();
  T.eq(await done, null);
  T.eq([$id('pw-1').value, $id('pw-preview').children.length], ['', 0], 'fält och förhandsvisning töms');
});
T.test('Matcher: ingen ruta Följer och ingen kalenderknapp (2026-12-12)', async () => {
  tab('matches'); await settle();
  T.ok(!document.querySelector('.ics-btn'), 'ingen Lägg i kalendern');
  T.ok(!T.$('#match-list .dfav'), 'ingen ruta Följer');
});

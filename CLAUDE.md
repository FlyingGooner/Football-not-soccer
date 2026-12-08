# Football, not soccer

Mobil-först PWA. Spec: `docs/SPEC.md` (läs bara berört avsnitt). Arbetsflöde, säkerhet och artifact: `../CLAUDE.md`. Standard: `../STANDARD.md`. Stil: `../STIL.md`.

## Projektets regler
- Publicering: GitHub Pages byggs från `main`. Ändringar gjorda härifrån (Claude Code) committas och pushas direkt till `main`, med höjd version, så att de syns i appen.
- Grenar: arbeta lokalt direkt på `main`. Skapa eller pusha aldrig `ccr-`-grenar eller andra arbetsgrenar, även om sessionen föreslår det.
- Svar till användaren efter en ändring: skriv alltid den nya versionen sist (t.ex. "Version: 0.2.18").
- Nätverksundantag U6 (`../.claude/agents/granskning.md`): bara ESPN:s öppna API `https://site.api.espn.com` och klubbmärken från `https://a.espncdn.com`. URL:er bara via `espnUrl()` i `store.js`, liga-id bara ur `LEAGUES`/`EUROPE`. All API-data tolkas och valideras i `store.js` innan den används. Inga anrop i bakgrunden: bara vid start, när appen visas igen, vid byte av liga/lag och under pågående match.
- Data bara i `localStorage`, nycklar `fns.*`; cache-prefix `fns-`. Backup-fil enligt U5 (`backup.js`, delad – ändra bara `template/backup.js`), bara inställningar, aldrig matchdata. Undantag (2026-12-08): `sessionStorage` bara för startskyddets flagga `fns.bootfix` (`boot-guard.js`, gemensam fil från template, ingen data).
- Inga beroenden, inget byggsteg; vanliga skript (inga moduler, delar globalt scope) i ordningen `version.js`, `backup.js`, `store.js`, `app.js` (kärna, hämtning, tillstånd), en fil per vy i `views/` (läs bara den vy som ändras), sist `main.js` (render, navigering, uppdatering, backup, start). Ny vyfil → `<script>` i `index.html` före `main.js` och i `ASSETS`. `CONFIG` överst i `app.js`. Rendering med `textContent`/`el()`, aldrig HTML. Aldrig blank skärm vid fel.
- Språk (2026-11-15): källtexten i koden är svenska; `i18n.js` (samma fil i alla appar, vanligt skript, laddas först) översätter allt som ritas med ordlistan i `i18n-en.js` (nyckel = svensk text, mönster för texter med tal). Ny text i UI → lägg till den i `i18n-en.js`. Valt språk i `fns.lang`, väljs i välkomstrutan och under Inställningar → Allmänt → Språk.
- UI på svenska (källa) och engelska, det heter fotboll, aldrig "soccer". Kod och variabelnamn på engelska. Nyckelfärg `#4c8c2b` gräsgrön (inte PL:s `#37003C`; inga varumärken, typsnitt eller logotyper från ligorna – klubbmärken från källan är ok).
- Ny fil som appen behöver → `ASSETS` i `sw.js`. Version bara i `version.js` (sätts av `release.ps1`). Relativa sökvägar.
- Tester: `tools/tests/` – `unit.test.js` (store.js), `ui.test.js` mot fejkad ESPN i `ui-before.js`. Testerna får aldrig använda nätet.
- Manualen: `docs/MANUAL.md` och Hjälp-kortet (`card-help`) har samma text – ändra båda; likaså `docs/MANUAL.en.md` och `card-help-en`.
- HTML-fil (2026-11-15): `Football-not-soccer.html` = hela appen i en fil (länken Ladda ner (HTML) under Inställningar). Byggs av `tools/build-single.mjs` (Node, samma regler som `build-single.ps1`). Ingen GitHub Action (avstängd 2026-12-08, som i Shopping buddy) – bygg om den själv i varje commit: `node tools/build-single.mjs --out Football-not-soccer.html`.
- Gemensamma filer från `template/` (kopieras oförändrade, ändra bara där): `apps.js` (Alla mina appar, `self.appsRows(repo)`), `boot-guard.js` (startskydd, `data-prefix`), `tools/build-single.mjs`. Tester i alla appar på en gång: `node template/tools/test-all.mjs --ui` från mappen ovanför apparna (enhet, node:test, i18n-check, säkerhet, UI).

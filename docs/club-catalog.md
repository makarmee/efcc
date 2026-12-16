# Club crest catalog

EFCC uses the existing Team tab, team registry, and Big Time-derived crest slot for imported club artwork. Club and National team remain separate search modes and share one saved selection. Search matches club names, country or association names and codes, and verified aliases. It ignores accents and case, ranks exact matches before prefixes and substrings, and uses club name, country and ID to break ties. The selector shows up to five suggestions with an empty query and up to five ranked results from the full catalog during search. Thumbnails use native lazy loading. The preview and PNG renderer load the selected crest from the same origin and contain it in the 100 × 100 slot without adding a background or border.

## Inventory

The pinned tree contains **4,765 SVGs** across 229 source groups. The importer produced **4,245 club entries** across 107 country and territory groups. The 520 exclusions comprise 509 national, federation, or competition marks, two other known non-club or fictional marks, eight SVGs with unsupported or unsafe markup or references, and one alternate Bayern crest. The source contains zero byte-identical SVG files. No additional ambiguous country-and-name pair required exclusion in this revision. The full report lists every source path and groups the imported counts by country. [Import report and country coverage](../assets/club-crests/import-report.json)

The SVGs occupy **174,027,152 bytes (166.0 MiB)**. The complete evaluation pack occupies 176,745,052 bytes. The browser-facing catalog is 319,120 bytes as JSON, or 111,833 bytes with gzip. [Pack measurements and checksums](../build/phase-13.2/club-pack-verification.json)

## Reproduce the import

Use Python 3.10 or later. Download the pinned GitHub source ZIP or check out the pinned commit in a separate upstream Git directory. Keep the input outside the tracked EFCC source, for example under `build/`.

```powershell
$crestCommit = '5ab11fed47427b3003f4b276554491fe683387b1'
New-Item -ItemType Directory -Force build | Out-Null
curl.exe -fL "https://codeload.github.com/JoseArroyave/football-logos/zip/$crestCommit" -o build/football-logos.zip
python scripts/import-club-crests.py build/football-logos.zip
python tests/club-import.test.py
pnpm dev --hostname 127.0.0.1
```

The importer checks the ZIP commit comment or the clean Git checkout's HEAD. It reads `logos/<country>/<club>.svg`, validates structured XML, refuses active or external content, and requires positive intrinsic dimensions or a valid viewBox. When the root lacks intrinsic dimensions, it derives them from the viewBox. The SVG body remains byte-for-byte as supplied. This workspace acquired every SVG, the README and the license through direct requests at the pinned Git revision and checked their Git blob hashes against the complete upstream tree before import. The importer keeps the upstream README and MIT notice alongside its outputs. [Pinned source tree](https://github.com/JoseArroyave/football-logos/tree/5ab11fed47427b3003f4b276554491fe683387b1) · [Upstream license](https://github.com/JoseArroyave/football-logos/blob/5ab11fed47427b3003f4b276554491fe683387b1/LICENSE)

The compact catalog records each club ID, source-derived name, country key, and any verified aliases. The editor loads and indexes it when someone opens club search or restores a saved card that uses an imported club. National team search uses the national catalog already available in the editor. The stable ID derives from the country and canonical club name, so the same name in different countries can coexist and a file's artwork can change without changing its ID. Where the same normalized name and country identify different SVGs, the importer records the conflict and omits both unless the source mapping establishes the identity. Exact duplicates across distinct identities are recorded because clubs can legitimately share artwork. The importer tracks verified aliases and the alternate Bayern artwork in its explicit identity table. [AC Milan name and crest history](https://www.acmilan.com/en/club/ac-milan-logo) · [FIFA Inter Milan profile](https://www.fifa.com/en/tournaments/mens/club-world-cup/usa-2025/articles/inter-milan-club-profile-history-players-qualified) · [FIFA Bayern München profile](https://www.fifa.com/en/articles/uefa-clubs-fifa-club-world-cup)

| Output | Contents |
| --- | --- |
| `assets/club-crests/catalog.json` | Country dictionary and compact rows with club ID, display name, country key, and optional verified aliases |
| `assets/club-crests/assets/` | Validated SVGs indexed by stable club ID |
| `assets/club-crests/import-report.json` | Pinned provenance, original file path, source and output SHA-256, dimensions, individual exclusions, exact duplicate groups, and counts by country or territory |
| `assets/club-crests/LICENSE` and `README.md` | Original upstream notices and description |

To review a newer revision, update the importer's pinned commit after reviewing the source and its notice. Re-import, compare the reports and stable IDs, and verify changed names or ambiguous entries against a reliable source before accepting them. Restart a running editor after replacing the catalog so its server cache reopens the new files. Keep the old workspace pack until any renamed source entries are reconciled with saved club IDs.

## Build and release packaging

Development and production use the bundled pack by default. The static `/assets/clubs/catalog` route serves the compact catalog. The `/assets/clubs/local/[file]` route serves individual crests by stable ID. The editor requests crest files for visible results and the selected club. The production build includes the catalog and traces the SVGs and upstream notice for the crest route.

Set `EFCC_LOCAL_CLUBS=0` both at build and at start for a fixtures-only deployment. Omit `assets/club-crests/` from artifacts distributed before clearance. The crest route returns HTTP 404 in fixtures-only mode, and the selector continues to offer national flags and fictional club fixtures. A project saved with a real club needs the pack to resolve its club ID. The persistence recovery state protects the record when that ID is unavailable.

The upstream MIT notice covers the repository's software and documentation. The rights to the underlying club artwork remain unresolved and the crests are for local development and evaluation. Review [release readiness](release-readiness.md) before any proposed publication.

## Phase 13.2 verification

Headless Edge tested all 14 named representative clubs plus searches covering Brazil, Japan, Ghana and Australia. It verified country, accent and alias matching, the result limit, keyboard navigation, a 390 px viewport, and flag-to-crest changes with undo, redo and IndexedDB reload. It also simulated a missing crest, confirmed export reported the unavailable artwork, and recovered with the existing Retry team artwork action. The test observed zero crest requests at editor startup and zero external runtime requests. [Desktop selector](../build/phase-13.2/production-final/club-selector-desktop.png) · [Mobile selector](../build/phase-13.2/production-final/club-selector-mobile.png) · [Edge log](../build/phase-13.2/production-final/editor-regression.log)

Real Madrid, Arsenal, Juventus and Al Nassr represented the four card types in Edge. Their 12 exports at 1×, 2× and 3× matched preview pixels at both production canvas heights. Each crest kept its transparency, centered proportions, and border-free slot. Firefox 162 independently matched the six Manchester City exports at both heights and restored the club and portrait after a browser-process restart. The original 168 asset hashes and all imported output hashes matched. Black or dark crests can have low contrast against dark card artwork. An exact match to each club's eFootball crest version remains unverified. [Four-card sample](../build/phase-13.2/sample-cards.png) · [Firefox log](../build/phase-13.2/firefox.log) · [Original assets](../build/phase-13.2/asset-preservation.json)

Edge measured 550 search calls over exact, partial, country, alias, blank, and no-result queries. Median search time was 0.9 ms and p95 was 3.1 ms. At simulated 4× CPU slowdown, the median was 4.5 ms and p95 was 7.9 ms. These figures cover registry search on the Windows QA host.

| Startup measurement | Default production | Local evaluation |
| --- | ---: | ---: |
| Document transfer, median of three cache-disabled loads | 14,674 B | 129,730 B |
| JavaScript resource transfer, range | 341,232–343,401 B | 343,401 B |
| Time until the editor and local persistence were ready, range | 1.59–3.80 s | 1.43–3.20 s |

The evaluation catalog added about 112 KiB to the document transfer. Startup times varied across three loads on the same Windows host and are descriptive. The default build returned HTTP 404 for the local crest route and offered seven fictional clubs. [Default measurements](../build/phase-13.2/production-baseline/metrics.json) · [Evaluation measurements](../build/phase-13.2/production-final/metrics.json)

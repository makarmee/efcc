# EFCC team assets

## Current coverage

The main editor offers **34 real football association flag choices**, three national fixtures and seven club fixtures. Phase 13.1.2 supersedes the square requirement. The active assets use the selected original proportions from country-flags commit `c09927e63705529bbf59ca6684cd9b23225dddad`, with 11 distinct ratios. The original 640 × 480 and 512 × 512 flag-icons files preserve their paths, hashes and MIT notice. [Pinned SVGs](https://github.com/hampusborgos/country-flags/tree/c09927e63705529bbf59ca6684cd9b23225dddad/svg) · [Source rights statement](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/README.md) · [Source and rights manifest](team-asset-sources.json)

| Region | National choices |
| --- | --- |
| Africa | Côte d'Ivoire, Egypt, Morocco, Senegal |
| Asia | Afghanistan, China PR, Japan, Korea Republic |
| Europe | Belgium, Croatia, Denmark, England, France, Germany, Italy, Netherlands, Northern Ireland, Norway, Portugal, Republic of Ireland, Scotland, Spain, Sweden, Switzerland, Wales |
| North America | Canada, Mexico, United States |
| South America | Argentina, Brazil, Colombia, Uruguay |
| Oceania | Australia, New Zealand |

The region labels follow the source country index. Football confederations use their own membership categories. Phase 13.2 adds real club searches to the local evaluation editor. The default production catalog continues to offer the fictional clubs. Public redistribution of the real crests remains unresolved. [Local club catalog](club-catalog.md) · [Source and rights manifest](team-asset-sources.json) · [FIFA Member Associations (2026/12)](https://inside.fifa.com/about-fifa/associations)

## Source review

The review checked the candidate sources in December 2026. Publication dates appear when a source supplies one. Other dates identify the review month.

| Source | Availability, coverage, quality, and maintenance | Rights and local use |
| --- | --- | --- |
| JoseArroyave/football-logos | The public repository advertises more than 4,700 football team SVGs. Country directories contain club-named files. The README describes an automated feed from public APIs. The repository shows commit history and no published releases. The available documentation gives no file-level provenance manifest, transparent-background guarantee, or uniform artwork quality standard. Inspect each source file before any use. [Football Logos README (2026/12)](https://github.com/JoseArroyave/football-logos/blob/main/README.md) · [Catalog directories (2026/12)](https://github.com/JoseArroyave/football-logos/tree/main/logos) · [Repository (2026/12)](https://github.com/JoseArroyave/football-logos) · [Releases (2026/12)](https://github.com/JoseArroyave/football-logos/releases) | The repository carries MIT terms for its software and documentation. The MIT notice accompanies redistribution of covered material. The README describes third-party inputs, and the review found no per-crest grant from the rights holders. Use the directory as a lookup aid. Obtain cleared files and permissions from the rights holders before bundling crests. [Repository license (2026)](https://github.com/JoseArroyave/football-logos/blob/main/LICENSE) · [Football Logos README (2026/12)](https://github.com/JoseArroyave/football-logos/blob/main/README.md) |
| FootyLogos | The public index covers club and national-team marks, competitions, federations, and historical versions. The August rights page lists 3,868 current records. Search and record pages support team or competition names, country, and contextual metadata. Primary transparent PNGs are generally 1500 × 1500. SVG is available where the index has a verified vector source. Packs list the edition and included teams. The service accepts updates and corrections. Use an EFCC ID for filenames because the cited material gives no stable file naming contract. [Rights statement (2026/08)](https://www.footylogos.com/logo-usage-right) · [Logo archive (2026/12)](https://www.footylogos.com/logos) · [Pack documentation (2026/12)](https://www.footylogos.com/packs) · [Corrections (2026/12)](https://www.footylogos.com/contribute) | Downloads carry no copyright or trademark grant for a mark. FootyLogos asks for source credit and a reference link when practical. A credit identifies the database source. Use the index to find the official source and identify the desired crest version. [Rights statement (2026/08), attribution and FAQ](https://www.footylogos.com/logo-usage-right) |
| lipis/flag-icons | The public project lists more than 270 country, region, and organization flags. It offers 4:3 and square SVG variants. The JSON index gives names, codes, and asset paths. Some codes are outside ISO 3166-1, such as `gb-eng`. The release history documents fixes to colors and geometry. Inspect the selected vector for proportions, background, and transparency. A rectangular flag usually fills its bounds. [Flag index (2026/12)](https://flagicons.lipis.dev/) · [Country metadata (2026/12)](https://github.com/lipis/flag-icons/blob/main/country.json) · [Changelog (2026/12)](https://github.com/lipis/flag-icons/blob/main/CHANGELOG.md) · [Release 7.6.0 (2026/12)](https://github.com/lipis/flag-icons/releases/tag/v7.6.0) | MIT terms permit redistribution of covered project material with its copyright and permission notices. Review the depicted flag, its intended use, and applicable rules separately. Select and pin approved SVGs for local storage. The collection covers flags. Source federation or national-team crests from the relevant rights holder. [Flag-icons license (2026/12)](https://github.com/lipis/flag-icons/blob/main/LICENSE) · [WIPO Article 6ter (2026/12)](https://www.wipo.int/en/web/article-6ter/legal_texts/article_6ter) |

## Production recommendation

For club and federation crests, obtain an approved file and written permission from the organization or another authorized licensor. Use FootyLogos for provenance research and crest versions. Use the GitHub directory as a coverage aid. Its observed HEAD was `5ab11fed47427b3003f4b276554491fe683387b1`. The review established no approval to ship third-party club marks. FootyLogos coverage and rights information came from indexed first-party text and existing source notes because the live rights page could not be opened in the research tool. Acquisition from FootyLogos was omitted. [FootyLogos rights statement (2026/08)](https://www.footylogos.com/logo-usage-right) · [GitHub repository (2026/12)](https://github.com/JoseArroyave/football-logos) · [WIPO Trademarks (2026/12)](https://www.wipo.int/en/web/trademarks)

For flags, start with a pinned revision of flag-icons. Retain the MIT notices for approved files. Article 6ter addresses specified uses of state flags and emblems as trademarks or trademark elements. Review the intended use under the laws of each distribution market. [Flag-icons license (2026/12)](https://github.com/lipis/flag-icons/blob/main/LICENSE) · [WIPO Article 6ter (2026/12), paragraph 1](https://www.wipo.int/en/web/article-6ter/legal_texts/article_6ter)

The four UK association mappings are explicit. England uses `eng` → `gb-eng.svg`, Northern Ireland uses `nir` → `gb-nir.svg`, Scotland uses `sco` → `gb-sct.svg`, and Wales uses `wal` → `gb-wls.svg`. Their catalog entries omit ISO alpha-2. Northern Ireland uses the upstream Ulster Banner sporting variant, which the selector identifies by name. Afghanistan uses the upstream Afghan tricolour, which the selector also identifies by name. This represents the chosen artwork variant. The release review should confirm these choices for the intended audience. [FIFA Member Associations (2026/12)](https://inside.fifa.com/about-fifa/associations) · [Flag-icons country metadata (2026/12)](https://github.com/lipis/flag-icons/blob/main/country.json) · [UK Parliament on the Ulster Banner (1993/05)](https://hansard.parliament.uk/Commons/1993-05-13/debates/f8dbb0e2-e55f-4b51-988d-3ff5e403d756/NorthernIrelandFlag) · [Afghanistan flag representations (2026/12)](https://flags.hksapientia.org/flags/afghanistan)

## Catalog and development files

[The catalog schema](../src/domain/cards/team-catalog.mts) accepts a serializable list of team entries. A national entry can register an active `nativeAsset` alongside its original `asset` and archived `squareAsset`. The selector, preview, Lab and export share the same resolver and prefer `nativeAsset`, falling back to `asset` for fixtures. Clubs keep a single crest asset. Existing team IDs are stable and saved cards reopen with the active flag without a migration.

Use a stable lowercase ID made of letters, digits, and hyphen- or underscore-separated segments. Imported national IDs are `nation-<football-association-code>`, such as `nation-arg` and `nation-nir`. The club importer derives its initial ID from the country and source name. The selector shows country or association context when names repeat. Projects store the selected kind and ID. Review any source rename against existing IDs before updating the catalog. [Club ID generation](club-catalog.md)

[The development catalog](../src/domain/cards/fixtures/development-teams.mts) includes seven fictional clubs and three fictional national teams. It covers accented names, aliases, similar names, two clubs named Harbor United, and varied image proportions. The original SVGs are under `public/assets/clubs/fixtures/` and `public/assets/flags/fixtures/`. [The combined catalog](../src/domain/cards/production-teams.mts) keeps these IDs alongside the imported flags under `public/assets/flags/production/`. Version 1 IndexedDB projects resolve the exact previous kind and ID. Existing fixture selections stay on their fixtures. Search, mode changes, failed lookups and unchanged selections leave history untouched. Selecting, replacing and clearing a team use the existing undoable project changes. [Project persistence](project-persistence.md)

[The registry](../src/domain/cards/team-registry.mts) builds ID lookups and normalized search fields when the editor store starts. Search matches names, aliases, and association names or codes. It ignores case, accents, and extra whitespace. Exact matches precede prefix and partial matches. Ties use normalized names, associations, and stable IDs. The selector renders six results at first and can reveal six more at a time. Thumbnails load as rendered results approach the viewport.

The schema checks local paths and kinds. File availability is a separate check. A missing catalog entry fails project validation. For an unavailable file, Live Preview shows the missing artwork and offers **Retry team artwork**. Export waits for the actual selected image and fails if it cannot decode it. Team images share in-flight loading with export and leave the decoded-image cache when the preview stops observing that path. Thumbnails use native image loading. The canvas renderer still uses the template's configured team slot, contain fitting, rotation and layer order. Images are served from the application's local origin in editing and export. Full offline application startup is outside this implementation. [Export behavior](card-export.md)

## Production import workflow

1. Record the rights holder, official source and asset version, rights evidence, territory, permitted uses, and required attribution for each file.
2. Review permission to bundle the local asset and distribute generated cards. Keep the license or written approval with the provenance record.
3. Review a pinned set of files offline. Retain original colors and proportions. Confirm that the artwork matches the association or club record.
4. Validate SVG with an XML parser that disables DTDs and external entities. Use a static SVG allowlist. Reject scripts, event handlers, animation, foreign content, and external references in markup or CSS. Allow internal fragments only when reviewed. If a safe SVG cannot be confirmed, obtain an approved transparent PNG or use a reviewed offline rasterization process.
5. Save approved files under `public/assets/clubs/` or `public/assets/flags/` with stable filenames. Retain all required license notices. Map the file to a stable EFCC ID.
6. Validate the catalog and asset existence. Check dimensions, transparency, and Canvas pixel access in the browser before release.

The [static verifier](../scripts/verify-team-flags.ps1) uses a DTD-disabled XML parser and a static allowlist. Verify `production/` with the default setting, `production-square/` with `-AspectRatio 1x1`, and `production-native/` with `-AspectRatio native`. Each active SVG adds explicit intrinsic dimensions proportional to its viewBox. The manifest records absent source width and height attributes, local dimensions, ratios, viewBoxes, decoded artwork bounds and source and local digests. The 34 active SVGs decoded with full artwork bounds and zero fully transparent pixels. The Wales SVG had two partially transparent outer edge pixels. [Source and rights manifest](team-asset-sources.json)

To replace a flag, preserve the association ID and verify the native proportions, dimensions, bounds, and approved source before copying it. Keep the legacy files registered separately. Update the matching manifest entry with the revision, dimensions, digests and rights information. Retain notices and compare preview with the PNG export. The renderer contain-fits the image and draws a 1.5 logical px default stroke over its edge. The outer stroke bounds coincide with the fitted rectangle.

## Active native proportions

Ratios use width:height. Where an association has multiple variants, these are the proportions of the pinned source artwork used by EFCC. Northern Ireland retains the Ulster Banner sporting variant.

| Flag | Ratio | SVG source |
| --- | ---: | --- |
| Afghanistan | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/af.svg) |
| Argentina | 8:5 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/ar.svg) |
| Australia | 2:1 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/au.svg) |
| Belgium | 15:13 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/be.svg) |
| Brazil | 10:7 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/br.svg) |
| Canada | 2:1 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/ca.svg) |
| Switzerland | 1:1 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/ch.svg) |
| Côte d'Ivoire | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/ci.svg) |
| China PR | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/cn.svg) |
| Colombia | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/co.svg) |
| Germany | 5:3 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/de.svg) |
| Denmark | 37:28 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/dk.svg) |
| Egypt | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/eg.svg) |
| Spain | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/es.svg) |
| France | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/fr.svg) |
| England | 5:3 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/gb-eng.svg) |
| Northern Ireland | 2:1 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/gb-nir.svg) |
| Scotland | 5:3 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/gb-sct.svg) |
| Wales | 5:3 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/gb-wls.svg) |
| Croatia | 2:1 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/hr.svg) |
| Republic of Ireland | 2:1 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/ie.svg) |
| Italy | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/it.svg) |
| Japan | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/jp.svg) |
| Korea Republic | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/kr.svg) |
| Morocco | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/ma.svg) |
| Mexico | 7:4 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/mx.svg) |
| Netherlands | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/nl.svg) |
| Norway | 11:8 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/no.svg) |
| New Zealand | 2:1 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/nz.svg) |
| Portugal | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/pt.svg) |
| Sweden | 8:5 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/se.svg) |
| Senegal | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/sn.svg) |
| United States | 19:10 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/us.svg) |
| Uruguay | 3:2 | [Pinned SVG](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/svg/uy.svg) |

## Source register

- [flag-icons, 2026/12] Panayiotis Lipiridis and contributors. *Flag-icons v7.8.0*. [Release and repository](https://github.com/lipis/flag-icons/releases/tag/v7.8.0)
- [Football Logos, 2026/12] Jose Arroyave. *Football Logos Repository*. [README and repository license](https://github.com/JoseArroyave/football-logos)
- [FootyLogos, 2026/08] FootyLogos. *Football logo usage and rights*. [Rights statement](https://www.footylogos.com/logo-usage-right)
- [Member Associations, 2026/12] FIFA. *Member Associations*. [Association directory](https://inside.fifa.com/about-fifa/associations)
- [Article 6ter, 2026/12] WIPO. *Article 6ter of the Paris Convention*. [Treaty text](https://www.wipo.int/en/web/article-6ter/legal_texts/article_6ter)

## Local club crest evaluation

The Phase 13.2 Team tab loads imported club crests from the pinned Football Logos repository when the local evaluation pack is available. The asset report records individual SVG paths and hashes, exclusions and duplicate groups. Imported crests use the existing contained crest slot. National flags and fictional club fixtures keep their IDs and local files. [Catalog, import and evaluation instructions](club-catalog.md)

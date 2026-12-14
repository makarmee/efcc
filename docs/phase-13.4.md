# EFCC Phase 13.4 verification

## Team selector scrolling

Edge reproduced the reported desktop jump with a real click on each mode label. The native visually hidden radio was absolutely positioned against the document body. Its layout position extended beyond the independently scrolling sidebar. The browser scrolled the document to bring that focus target into view, carrying the sidebar and preview above the viewport. The sidebar and results list kept their own scroll offsets, and the selected team stayed in the project.

The mode labels and fieldset now establish local positioning for the radio and legend. This keeps native focus, arrow-key navigation, and the sidebar’s overflow behavior. The result list still resets when the mode changes.

| Edge scenario at 1440 × 900 | Document movement before | Document movement after |
| --- | ---: | ---: |
| Club to National before selecting a team | +585 px | 0 px |
| National to Club before selecting a team | +585 px | 0 px |
| Club to National with Arsenal selected | +679 px | 0 px |
| National to Club with Brazil selected | +679 px | 0 px |

The fixed desktop document measured 900 px at a 900 px viewport. The preview and sidebar had zero movement. Edge also verified both directions at 390 × 844, with and without selections, and exercised native radio navigation. Firefox verified both desktop directions with and without selections. [Before measurements](../build/phase-13.4/scroll-before.json) · [Isolated fix measurements](../build/phase-13.4/scroll-anchored.json) · [Final Edge results](../build/phase-13.4/edge-results.json) · [Firefox results](../build/phase-13.4/firefox-results.json)

## Catalog and assets

The real catalog has 220 local SVG choices. It covers all 193 UN member states, Palestine and Vatican City / Holy See, England, Scotland, Wales and Northern Ireland, 18 other territorial associations, and three separately represented football associations. These entries cover all 211 FIFA member associations. The 34 previous flag IDs and SVGs retain their active paths and hashes. Three national fixtures remain available alongside the real choices. [Per-entry classifications and SHA-256](team-asset-sources.json) · [Full coverage and sources](team-assets.md) · [UN membership](https://ask.un.org/faq/14345) · [UN observers](https://www.un.org/en/model-united-nations/un-glance) · [FIFA membership](https://inside.fifa.com/associations)

Four new files use the pinned flag-icons v7.8.0 variants whose proportions agree with the native reference. Another 182 use the pinned country-flags native SVGs. The manifest records original and local digests, viewBoxes, source links, licensing statements, and decoded bounds. The original MIT notice stays with the assets. The native source reports a public-domain basis for its artwork. Intended use and redistribution still require separate review. [Flag-icons MIT notice](https://github.com/lipis/flag-icons/blob/02abcfbeab8f666ff7ba9080adcfb799f56f66a8/LICENSE) · [Native source rights statement](https://github.com/hampusborgos/country-flags/blob/c09927e63705529bbf59ca6684cd9b23225dddad/README.md) · [Local notice](../public/assets/flags/production-world/NOTICE.txt)

The rectangular additions all decode across their full bounds. Nepal retains its transparent cutout. Its flush white border follows the pennants at the same 1.5 logical px thickness as the rectangular flags. Both share the centered 88 × 88 team slot. [SVG audit](../build/phase-13.4/raster-audit.json)

The selected variants include the existing Afghan tricolour and Northern Ireland sporting Ulster Banner. New Caledonia uses the French tricolour, Tahiti the French Polynesia flag, and Taiwan its flag with Chinese Taipei as a search alias. Alternate flags, non-FIFA territories outside the 195-state coverage, and federation crests were excluded from the expansion. [Country and variant notes](team-assets.md)

## Screenshots and exports

- [Desktop national selector](../build/phase-13.4/national-selector-desktop.png)
- [Mobile national selector](../build/phase-13.4/national-selector-mobile.png)
- [Expanded national results page](../build/phase-13.4/national-selector-page.png)
- Representative 2× exports. [Epic · Iran](../build/phase-13.4/exports/ir-2x.png) · [Highlight · Nepal](../build/phase-13.4/exports/np-2x.png) · [Show Time · United Kingdom](../build/phase-13.4/exports/gb-2x.png) · [Big Time · Vatican City](../build/phase-13.4/exports/va-2x.png)

Edge selected and rendered Afghanistan, Iran, Brazil, Argentina, Japan, Switzerland, Nepal, Qatar, the United States, the United Kingdom, England, Scotland, Wales, Northern Ireland, Palestine, and Vatican City. Its 24 PNGs matched the preview pixel for pixel. Those include every requested flag at 1× and one flag per card type at 1×, 2×, and 3×. Firefox 162.0 also matched the four sample cards at all three scales. The Edge restore check reloaded a saved national selection with its portrait and project fields. Legacy IDs and history are also covered by the Node tests. [Edge results](../build/phase-13.4/edge-results.json) · [Firefox results](../build/phase-13.4/firefox-results.json)

## Performance

The national gallery renders six rows initially and caps each result page at 24. Flag thumbnails use lazy loading, and the selected card flag loads separately. The measured resource entries show that flag requests went to the editor’s own origin. Startup and search timings describe a local headless Edge run and include browser and dev-server scheduling. [Raw measurements](../build/phase-13.4/edge-results.json)

| Measurement | Observed |
| --- | ---: |
| Flag requests at blank editor startup | 0 |
| Desktop navigation transfer and time until the editor was observed ready | 140,051 bytes and 4.72 s |
| First national results | 6 rows, 2 completed SVG transfers totaling 4,880 bytes at the sampling point |
| Maximum national rows on a page | 24 |
| Input to observed Qatar result | 57.4 ms desktop, 107.6 ms mobile |
| Added SVG files on disk | 2,215,051 bytes |

## Verification

| Check | Result |
| --- | --- |
| `pnpm test` | 181 passed |
| Python club importer | 3 passed |
| TypeScript, lint, production build, and whitespace check | Passed |
| Static flag validator | 288 SVGs across current and archived folders, with 10 unsafe samples rejected per run |
| Edge and Firefox | Scroll stability and preview-to-export matching passed |

The browser verification used headless Windows browsers and emulated mobile widths in Edge. Timing is specific to the local machine and test conditions. Public-release decisions still include flag usage, artwork and font rights, and clearance for the local crest pack. This phase stayed local. [Release readiness](release-readiness.md)

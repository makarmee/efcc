# EFCC v1.1 performance audit

## Editor startup follow-up

This pass repeated the editor measurement on local production builds in headless Edge. Each build had three cold-browser runs at 390 × 844 CSS pixels and device pixel ratio 2, with 150 ms latency, 1.6 Mb/s download, 0.75 Mb/s upload, and 4× CPU slowdown. The profiler polled for a canvas inside the interactive editor every 375 ms. Canvas times are first observations and include the polling interval. Transfer and estimated TBT use the same network-quiet window as the original audit.

| Metric | Before | After |
| --- | ---: | ---: |
| Canvas ready, median | 23.18 s | 9.33 s |
| Canvas ready, individual runs | 23.18, 21.97, 27.67 s | 9.61, 9.33, 9.17 s |
| Total transfer, median | 3.86 MB | 1.64 MB |
| Estimated TBT, median | 1,326 ms | 1,068 ms |
| Estimated TBT, individual runs | 1,788, 1,326, 288 ms | 1,221, 1,068, 873 ms |
| FCP / LCP, medians | 0.86 / 0.87 s | 0.92 / 0.96 s |
| Requests | 35–36 | 30–31 |

In the first baseline run, gallery images started before one second, the main Konva chunk transferred from 4.04 to 5.07 seconds, and the selected background and frame started together at 5.17 seconds. The background took until 22.19 seconds and the two originals transferred 3.13 MB. The editor's Home link also prefetched Home resources. Long tasks clustered around initial script work and artwork completion. The trace does not isolate each task by code path, and the TBT spread supports a lower sample median with considerable variation.

The workspace now waits for saved-project restoration, then starts selected artwork and any required card fonts in parallel with the canvas module. Gallery thumbnails wait for the selected artwork or direct gallery interaction. The Home link no longer prefetches. The optimized pair started together at 3.23 seconds in the first run and transferred 0.96 MB, with the background ready at 8.83 seconds.

Eighteen large assets have content-hashed 640-pixel-wide WebP previews. WebP encoding is lossless at that size. Source dimensions still determine the frame fit and clipping. When the displayed card needs more pixels, the editor loads the original and keeps the smaller preview visible during the upgrade. Small and archived artwork continue to use their existing files. Export continues to render the original assets. To regenerate the derivatives after changing source artwork, run `node scripts/generate-preview-artwork.mjs`.

The production build and 39 targeted tests passed. All 18 derivatives decoded to the expected resized RGB pixels wherever alpha was visible, with exact alpha at every pixel. In Firefox, the default mobile preview and the original-based composition measured 32.8 dB PSNR with mean absolute alpha error of 0.003 on a 0–255 scale. Firefox also loaded the originals at higher zoom, switched templates, restored the saved template and portrait after reload, and produced a 960 × 1360 PNG. That PNG matched the original-art reference pixel for pixel.

Large display sizes and high zoom can still require multi-megabyte originals. The smaller preview files add 6.97 MB to the deployment artifact, served individually as needed. Physical-device timing and broader browser performance remain open.

## Original audit

The audit compared local Next.js production builds in headless Microsoft Edge through the Chrome DevTools Protocol. Each build had two cold-browser runs per route at a 390 × 844 CSS-pixel viewport and device pixel ratio 2. The profile used 150 ms latency, 1.6 Mb/s download, 0.75 Mb/s upload, and 4× CPU slowdown. Browser caching was disabled. The development server, production CDN, and physical phones were outside the measurements.

The profiler collected Chrome's paint timings and cumulative layout shift, then waited for completed requests and 1.8 seconds of network quiet. It summed the portion of long tasks above 50 ms from FCP through the end of the recording as a TBT estimate. Lighthouse was unavailable. Transferred bytes come from DevTools' network totals, including headers. The JavaScript body sizes come from Resource Timing after decompression.

## Findings and changes

- The editor fetched 8.80 MB of image data at startup. Gallery tiles used original artwork files. Gallery tiles now request responsive images from the optimizer at low priority. The preview and PNG export still use the original assets. The preview prioritizes selected artwork and allows more time for large files on slow links.
- The complete club catalog was embedded in the editor document. The editor now gets the compact catalog from a static route on the first club search or when restoring a saved card that needs an imported club. Local saves retain the same record format and stable team IDs. Only selected or visible crests are requested.
- The advanced image editor was in the initial editor bundle. Its code now loads when the dialog opens. The canvas still loads through its existing dynamic boundary. Preview scene calculations reuse their results across unrelated updates.
- Home and Help now render optimized image markup from the server. Their images preserve responsive sources, and Help links to the original PNGs. The center hero card is preloaded. Side cards and Help images use lazy loading. Public navigation avoids speculative route requests. The public pages remain static, and Poppins retains its self-hosted, metric-adjusted fallback.
- AI assets remain absent from normal startup. The background removal worker starts when the user requests removal. Model fetch and WebGPU adapter detection can overlap. Model and runtime files have a one-day cache lifetime. The worker reuses its inference session until idle, cancellation, or failure.

## Before and after

Times and transfer figures are medians. Request counts show the observed range. Sizes use decimal units.

| Metric | Home before | Home after | Editor before | Editor after |
| --- | ---: | ---: | ---: | ---: |
| FCP | 0.93 s | 1.05 s | 1.18 s | 1.10 s |
| LCP | 1.24 s | 1.76 s | 38.38 s | 1.10 s |
| TBT estimate | 187 ms | 208 ms | 596 ms | 731 ms |
| CLS | 0 | 0 | 0 | 0 |
| JavaScript transfer | 157.0 kB | 150.7 kB | 380.2 kB | 360.8 kB |
| JavaScript decoded | 496.6 kB | 481.9 kB | 1,194.4 kB | 1,137.4 kB |
| Total transfer | 311.1 kB | 297.3 kB | 9.39 MB | 3.86 MB |
| Requests | 22–23 | 19–20 | 33 | 35 |

The editor transferred 59% less data. Image transfer fell from 8.80 MB to 3.40 MB, and the compressed editor document fell from 139.4 kB to 27.9 kB. The baseline preview hit an artwork load error in both runs. In the optimized runs, the canvas appeared at approximately 23.7 and 24.8 seconds. The two editor LCP values measure different visible content. The successful runs also include canvas work that the baseline skipped.

Home transferred 4.4% less data and requested one fewer JavaScript chunk. Home FCP, LCP, and the TBT estimate were slower in these two samples. Editor TBT was variable, with optimized runs of 592 and 870 ms. The timing results apply to this local profile. Broader browser and device timing remains unmeasured.

## Functional verification

The production build passed, along with 34 targeted tests for the gallery, team registry, and persistence. A separate unthrottled Firefox run confirmed that the club catalog and image editor code were deferred. It searched for Inter, applied an AI mask, reloaded the saved club and mask from IndexedDB, and produced a 960 × 1360 PNG. Two successful WASM runs shared one worker and one model load. WebGPU hardware inference was outside this run.

## Remaining costs

Selected backgrounds and frames still use the original artwork. A slow connection can therefore show the editor shell long before the canvas is ready. LCP reflects the browser's largest eligible content, which does not measure a Konva canvas completing. Restoring an imported club on a cold cache requires the compact catalog, and the first AI request still needs the model and runtime. These runs used a local origin, and timings can vary across devices and hosts.

## Modified files

| Area | Files |
| --- | --- |
| Public pages | `src/app/(site)/page.tsx`, `src/app/(site)/help/page.tsx`, `src/components/layout/site-header.tsx` |
| Editor | `src/app/editor/page.tsx`, `src/components/editor/asset-thumbnail.tsx`, `editor-session.tsx`, `editor-sidebar.tsx`, `load-club-catalog.ts`, `team-selector.tsx` |
| Preview | `src/components/preview/card-canvas.tsx`, `preview-workspace.tsx`, `rendering-assets.mts` |
| Catalog and restoration | `src/app/local-club-files.mts`, `src/app/assets/clubs/catalog/route.ts`, `src/domain/cards/local-club-catalog.mts`, `team-registry.mts`, `src/domain/persistence/auto-save.mts`, `tests/project-persistence.test.mts` |
| Caching and AI | `next.config.mjs`, `public/ai/background-removal-worker.mjs` |
| Documentation | `docs/club-catalog.md`, `docs/image-editor.md`, `docs/testing-and-optimization.md`, `docs/performance-v1.1.md` |

# EFCC release readiness

**Public release remains blocked.** The repository still records unresolved artwork, font, branding, and club crest clearance. Hosting and privacy review also remain open. See the [open issues and release checklist](#open-issues-and-release-checklist).

## v1.1 manual verification

Use the production build locally before approving the release. See the [README commands](../README.md#verify) and [release notes](../CHANGELOG.md). The checks below are the final manual pass. Earlier sections record the evidence for their own phases.

- Open all seven pages. Check desktop and mobile navigation, Light and Dark modes, Help previews and their full-size PNG links, and the credits and policy links.
- Upload still PNG, JPEG, and WebP portraits. Check AI Background Removal, brush refinements, rectangular Crop, all three Bottom Cut shapes, Bottom Fade, and Flip Horizontal. Exercise Undo, Redo, Cancel, and Apply. Check the visible bounds and Reset Transformation.
- Reopen an existing v1.0 project on the same origin and browser profile. Reload after applying v1.1 edits. Compare the preview with a downloaded PNG at each supported scale.
- Check the model, runtime, and WASM responses on the intended host. Review WebGPU and WASM on target browsers. Keep the evaluation origin out of indexing while approvals are open. For a fixtures-only release candidate, confirm that both the club catalog and individual crest routes return 404.
- Include the optimized preview artwork and the full-size originals behind the Help screenshots in the asset clearance review. Confirm the canonical URLs, social image, sitemap, and robots directives with the final deployment settings.

## v1.1 image editor integration

The developer ran the TypeScript checks, lint, automated tests, production build, and manual image-editor checks before this focused review. The review checked mask composition, edit history, record compatibility, export, and AI asset handling.

The image editor now combines masks before downsampling to prevent erased colors from leaking into the draft preview. An active bottom-effect drag now blocks Apply and local history until the drag finishes or cancels.

EFCC v1.1 retains the v1.0 IndexedDB store and record versions. It reads earlier PNG assets and image settings. The local U²-Netp and ONNX Runtime Web files have bundled license notices. The browser worker prefers WebGPU and falls back to WASM. See [Image editor](image-editor.md) and [Project persistence](project-persistence.md).

The final host must serve the local `/ai/` assets with the application. Check the worker, model, and WASM responses on the deployment origin. WebGPU hardware coverage and peak memory on low-memory devices remain open.

The current Home and Help pages show examples with real players, and Help shows a real club crest. Include both sets of assets in the release rights review.

## Phase 13.5 public website

The Phase 13.5 homepage and public information pages used original presentation artwork and editor screenshots with fictional assets. That build kept the restricted crest pack disabled and asked crawlers to avoid indexing and following links. Before deployment, clear or replace evaluation card artwork and fonts, check national flag use, and remove any uncleared publicly reachable files from the release package. Complete legal review of Privacy and Terms and record the host, its logging practices, and the launch domain before enabling public indexing. Evaluate privacy controls before activating any future analytics or advertising. [Phase 13.5 verification](phase-13.5.md)

## Phase 13.4 local verification

The team browser keeps the preview and sidebar steady when switching modes. The 220 real flags cover all 193 UN members, both observer states, and 25 separately represented football associations. National images load from local SVGs and preserve their source proportions. Release review still covers the depicted flags and variants, the intended distribution markets, and the real crest pack. [Phase 13.4 verification](phase-13.4.md) · [Artwork provenance and notices](team-assets.md)

## Phase 13.3 local verification

The current galleries contain 28 templates across all four card types and nine frame files. The four Epic and Big Time choices are shared. Existing template and frame records remain resolvable. The SHA-256 baseline covers the supplied artwork, archived rendering assets, fixtures and flags. [Inventory, screenshots, and verification](phase-13.3.md)

## Phase 13 verification

- [x] The editor opened all four supported card types. All 19 supplied templates and four frame IDs rendered in the development Lab. Stable identifiers and recorded asset hashes were preserved.
- [x] Production Edge downloaded PNGs for all four types. Epic and Big Time matched preview pixels at 1×, 2× and 3× for both production ratios. The prototype remained available.
- [x] The original malformed PNG regression was rejected on both Edge upload paths. Transparent input still uploaded. Firefox verified the default transparent input, persistence and reload path.
- [x] Automation covered 75 history edits, conflict and replacement cases, IndexedDB retry and revision behavior, invalid records and immutable export snapshots.
- [x] The default production Lab returned HTTP 404. Development calibration left the main project and saved record intact and kept guides and references out of exported pixels.
- [x] All 162 tests, typecheck, lint, production build and diff whitespace check passed. The registry audit returned zero advisories at the time of the check.
- [x] No critical technical defect was confirmed in the exercised scope.

## Open issues and release checklist

| Severity | Open issue | Evidence and impact | Next action |
| --- | --- | --- | --- |
| High | Card artwork and font redistribution | The local intake contains no verified rights grant for public hosting or distribution of affected output. Individual files under `public/` can be retrieved directly from the host. | Obtain written clearance for each relevant artwork and font use, or replace affected assets with approved material before a public release. |
| High | Embedded branding and the SRS logo exclusion | The booster plaques have stylized emblems, and several current and archived backgrounds contain wordmarks or event branding. The SRS logo exclusion remains unresolved. | Have the owner identify the marks against the rule and approve compatible alternate artwork where required. |
| High | Third-party club artwork | Phase 13.2 integrates real club crests. The upstream MIT notice leaves the rights to underlying artwork unresolved. Repository builds include the bundled pack by default. | Obtain permission for the intended artwork use or distribute a fixtures-only build. Review SRS FR-031, FR-036, and AC-009 again before release. |
| Medium | Provisional artwork and other card families | Phase 13.1.3 measured the five supplied Show Time and Big Time references and calibrated typography and team placement. The comparisons use synthetic portraits and the supplied frame. Epic and Highlight typography, final frame pairing, portrait fidelity, and exact team artwork remain provisional. | Obtain appropriate Epic and Highlight references and approved imagery for further visual calibration. Keep existing project IDs and transforms. |
| Medium | Physical devices and browser breadth | Edge and Firefox coverage is confined to the documented Windows runs. Chrome, Safari, physical touch, virtual keyboards and OS Web Share targets were unavailable. | Run the export, touch, file picker, viewport, and native share checks on desktop Chrome, macOS Safari, Android Chrome and iOS Safari. |
| Medium | Accessibility coverage | Keyboard and sampled contrast passed where exercised. Screen reader announcements, full focus obscuration, browser zoom and contrast/target coverage are incomplete. | Run the full WCAG 2.2 AA review and manual VoiceOver/NVDA checks on representative editor flows. |
| Medium | Browser-side PNG compatibility and resource limits | Shared raster checks resolve the specific decoder discrepancy. Older browser engines without the inflater cannot accept uploads. Unused final IDAT padding is rejected. Ancillary decoding and actual process memory peaks remain unmeasured. | Benchmark near-limit files on lower-memory devices and cover metadata/color-profile edge cases. Evaluate a bounded validator for any specifically supported older engines if required. |
| Medium | Abrupt termination and storage failures | Unit tests covered quota and access failure. Browser reload, Firefox process restart and a live two-tab conflict/replacement worked. Abrupt termination can lose uncommitted edits. OS restart during an active save remains open. | Run real profiles through interrupted transactions and quota. Verify that the last committed revision and recovery messaging survive. |
| Low | National flag permissions and usage | The 220 SVGs have recorded source assignments, including the native Nepal flag. Flag and emblem presentation in the intended release markets still requires review. | Keep the upstream notices and review intended display context and applicable flag use before publishing. |
| Low | Historical Turbopack `instant` errors | The symptoms were recorded historically and did not recur in the main development and production QA runs. | Keep framework settings enabled. Capture the nested cause, reproduction and build identity if the error recurs. |
| Low | Performance attribution | Startup samples had different machine load. Script transfer grew 510 B in the observed first capture. Heavy supplied-card process memory and export timings lack a clean comparison. | Repeat on an idle host and a constrained mobile device with fixed projects before optimizing. |

[Production artwork review](production-assets.md) · [Flag and club provenance](team-assets.md) · [Template visual status](template-calibration.md)

For a fixtures-only release, set `EFCC_LOCAL_CLUBS=0` at build and start and omit `assets/club-crests/` from the distributed artifact. Verify that the crest route returns HTTP 404 and the editor lists fictional club fixtures. [Crest packaging and verification](club-catalog.md)

The Phase 13.3 intake classifies the byte-identical Ballon d’Or background as Big Time based on its new supplied filename. World Class files are absent from the new intake. Phase 13.3 ends with local verification and documentation.

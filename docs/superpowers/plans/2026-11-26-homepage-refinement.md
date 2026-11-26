# Macintosh homepage refinement implementation plan

**Goal**  Make the photographs easier to see, keep the Desk Notes reading path coherent and let visitors share a published roll or scan.

**Architecture**  Keep the Finder's persistent 512 × 342 desktop and the existing film catalog as the sources of window state and archive identity. Use query parameters that work on GitHub Pages, and publish a static preview image taken from the running app.

**Tech stack**  React, TypeScript, Vite, CSS, Playwright and the existing film and preservation scripts.

## Photography

- [x] In `src/film/FilmArchive.tsx` and `film.css`, give each exposure a larger image area, lower the scan label's weight and keep sprocket holes on both edges of every row. Show the roll title and actual photograph count in the directory. Render notes only when recorded.
- [x] In `FilmViewer.tsx`, derive the footer from the current scan's recorded metadata. Verify both the empty and long-caption cases.
- [x] Resolve roll and photo query parameters against the loaded catalog. Update the address on navigation, provide copyable roll and photo links and return to the corresponding strip on close. Test valid, stale and refreshed links.

## Finder and reading

- [x] Refine menus, focus indicators, scrollbars and the two application icons in `src/finder/`. Provide a first-visit cue inside the CRT and a visible label for the zoom control on hover/focus.
- [x] In `src/apps/` and `src/content/`, open the published short note in the Finder, preserve its independent reading address, and connect the article's Home link to the current homepage. Keep the templates available at their existing addresses. Verify preserved source bytes and the public navigation separately.
- [x] Add the Macintosh project and organize the existing research subjects. Keep undocumented field notes, dates and personal memories empty.

## Verification

- [x] Run `npm run build`, `npm run film:test` and `npm run verify:preservation`; build the demo catalog for the multi-roll browser checks.
- [x] Run the Finder, film and music browser checks against local production builds. Inspect desktop and mobile renders, capture the Photography screen for sharing, and confirm the public preview asset appears in the final build.

The production catalog contains one roll, 39 scans and 156 validated derivatives. All 40 Photography browser checks, 26 Finder checks and 10 music checks passed. Reading navigation passed at 1440 and 390 CSS pixels. The film pipeline and reading pages passed 19 data and content tests. The preservation check passed 63 original-file hash comparisons and nine reading-route and stylesheet comparisons.

Screenshots of the [desktop contact sheet](../../qa/homepage-refinement/photography-1440.png), [mobile contact sheet](../../qa/homepage-refinement/photography-390.png), [color viewer](../../qa/homepage-refinement/color-viewer.png) and [reading page](../../qa/homepage-refinement/desk-notes.png) are from the local production build.

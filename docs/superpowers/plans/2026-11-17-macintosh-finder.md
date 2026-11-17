# Macintosh Finder Implementation Plan

> **For agentic workers:** Use the available collaboration agents for bounded implementation and independent review. Track steps with checkboxes.

**Goal:** Continue after the user's explicit Phase 1 approval, delivering a clean machine-only homepage with an operable System 1-inspired Finder and preserved personal content.

**Architecture:** Preserve the accepted SVG shell. One FinderDesktop React tree owns window/selection/menu state and remains mounted while a shared CRT wrapper changes between hardware and focus presentation. Finder coordinates remain 512×342; pointer movement is divided by measured scale. All app data comes from the preserved old site.

**Tech Stack:** Existing React/TypeScript/Vite, original SVG pixel icons, CSS, Playwright against installed Chrome. No added runtime dependency.

## Chunk 1 — desktop, content, integration

- [x] Record Phase 1 acceptance from user: “可以，不错，继续”. Keep work on the existing redesign branch.
- [x] Implement `src/finder/FinderDesktop.tsx`, `src/finder/finder.css`, and window state helpers if needed. Disk named Macintosh, Trash, File/Edit/View/Special menus; double-click/Enter open, single touch open, activation/close/drag with bounds; unsupported menu actions disabled.
- [x] Implement `src/content/siteContent.ts`, `src/apps/PersonalContent.tsx`, `src/finder/PixelIcon.tsx`. Migrate exact biography, research statement, interests, contact links, portrait, QR codes and blog references. Empty Projects/Photography must not invent work; clearly represent empty folders/available note.
- [x] Replace `src/App.tsx` presentation with one centered machine; remove all visible exterior text, captions, inspection links and header/footer. Keep icon-only focus/back control with accessible labels and keyboard Escape.
- [x] Extend CRTViewport and MacintoshHardware to accept children and focus presentation. Maintain one Finder instance, preserve windows/scroll/selection across mode changes, isolate historical interface from modern focus control. Leave review.html as a separate evidence page.
- [x] Make the existing `?open=` links open appropriate actual Finder content. Preserve original archive paths and SHA checks.

## Chunk 2 — verify and deliver

- [x] Test real desktop/laptop/mobile browsers, scale-correct drag and clamping, z-order/close/reopen, menu actions, keyboard/touch opening, focus-return state/scroll, Escape and resizing. Capture screenshots of machine and focused desktop.
- [x] Run build + preservation verification; inspect zero console errors and screen containment. Independently review implementation and screenshots.
- [x] Update licenses, docs and provenance for newly drawn icons; commit local changes. User approval authorized continuation but does not authorize public deployment, so no merge/push/publish.

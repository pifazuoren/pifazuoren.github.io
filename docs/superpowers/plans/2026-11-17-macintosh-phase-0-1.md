# Macintosh 128K Phase 0–1 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Preserve the personal website and Git history, deliver an independently drawn, accurately proportioned 1984 Macintosh 128K shell with an empty CRT, then stop for human appearance approval.

**Architecture:** An isolated full-history checkout on `redesign/macintosh-128k-2d`. Vite + React + TypeScript render an original SVG shell and a separate clipped DOM CRT test surface, both using a single geometry contract. Original files remain available byte-for-byte as an archive; no Finder, ROM, emulator, 3D runtime, deployment, or GE97 code.

**Tech Stack:** Vite, React, TypeScript, SVG, CSS; real Chromium browser screenshots and DOM measurements.

---

## Chunk 1: Preserve, calibrate, draw, verify

### Task 1: Establish the preserved baseline

- [x] Read the complete user spec at `docs/Macintosh_128K_2D_Finder_Codex_Plan.md`.
- [x] Discover downloaded folder lacks `.git`; fully clone the confirmed GitHub repository into this independent checkout. All 15 downloaded files match remote HEAD byte-for-byte.
- [x] Create branch `redesign/macintosh-128k-2d` and local rollback tag `archive/pre-macintosh-128k-2d-2026-11-17` at `720083ec8c703c7b6b3bb90101974a982a3b298a` (16 commits).
- [x] Inventory old files, actual content, links, SEO, and resource licenses into `docs/audit/`; hash preservation checks before and after build.
- [x] Archive the exact old index and assets under `public/legacy/`; preserve blog URLs at root in built output using a deterministic copy script. Do not run the broken old blog generator.

### Task 2: Establish evidence and geometry

- [x] Inspect all required reference URLs; compare 2–3 original machines. Reproduce only photos with verified reuse license in `docs/references/`, record author/title/source/license/changes in `THIRD_PARTY_NOTICES.md`.
- [x] Record geometry and uncertainties in `docs/PHASE_1_REVIEW.md`. Use body width/height = 9.6/13.6; native CRT content 512×342. Distinguish CRT glass opening from active raster.
- [x] Do not adopt Wacintosh assets or third-party fonts/icons. Rainbow badge is a small original historical depiction; Apple trademark rights are not granted by drawing it ourselves.

### Task 3: Implement only Phase 1

- [x] Create `package.json`, `tsconfig.json`, `vite.config.ts` with `base: '/'`, a new `index.html`, `src/main.tsx`, `src/App.tsx`, `src/styles.css`.
- [x] Create `src/hardware/geometry.ts`, `src/components/MacintoshHardware.tsx`, `src/components/CRTViewport.tsx`, `public/hardware/macintosh-128k.svg`. Generate the SVG from the same coordinate constants if needed, so DOM and asset cannot drift.
- [x] Draw tapered, tall beige-gray case; restrained bevels; recessed curved CRT surround; large chin; right disk slot; small left rainbow badge; base seam. Avoid invented front ventilation, slider, oversized nameplate, or external raised handle.
- [x] Render neutral gray screen or static calibration grid only. Limit page controls to appearance review, grid visibility, reference comparison, and original-site link. No desktop menus, folders, windows, focus mode, or personal-content apps.
- [x] Keep responsive sizing isotropic and CRT clipping pointer-transparent where applicable; no horizontal overflow at 390px. No external runtime resources or animations.

### Task 4: Validate and stop

- [x] Run `npm run build` (TypeScript + Vite + archive copying), check dependency licenses, and inspect bundle for prohibited runtime dependencies.
- [x] Start local preview and verify real browser at 1440×900, 1280×800, 390×844. Save full uncropped screenshots to `docs/qa/` and record UA, viewport, DPR, body/CRT bounds, console/network errors.
- [x] Compare original photo against SVG in a review sheet with attribution; state measured differences and camera/perspective uncertainty honestly.
- [x] Independently review source and screenshots; fix concrete visual/layout failures; repeat only changed checks.
- [x] Verify original hashes, historic ancestor, correct `/` asset paths, clean git diff; commit changes on the redesign branch without push/merge/deploy.
- [x] Deliver local preview, SVG, comparison, three screenshots, audit and rollback instructions. **Stop at Phase 1 pending user appearance acceptance.**

## Execution note

The user already authorized implementation of Phase 0–1. No additional plan approval is needed. The full-history clone provides isolation; no extra worktree is useful. Subagents perform bounded content audit and independent review using the available collaboration tools. These are the available equivalents of the skill's named execution workflow.

## Final gate

- [ ] User accepts the hardware appearance (pending; never inferred from automated checks).

Implementation and all requested automated checks complete. No Phase 2 work started. See `docs/PHASE_1_REVIEW.md` and `docs/qa/browser-report.json`.

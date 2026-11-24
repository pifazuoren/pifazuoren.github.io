# Sources, rights, and dependencies — Phase 0–1

Reviewed 2026-11-17. This document distinguishes visual reference from reusable code/assets. No general permission is inferred from a publicly accessible site.

## Original reconstruction

`public/hardware/macintosh-128k.svg` is newly drawn for this project by `scripts/draw-hardware.mjs`. Geometry follows Apple specifications and observations documented in `docs/references/research.md`. No GE97 code/style/art, third-party 3D mesh, system icon, ROM, or scanned texture was copied. The small rainbow badge is an original vector interpretation of the historical Apple trademark. Apple and Macintosh names and logo rights remain with Apple; the project implies no affiliation or endorsement, and grants no trademark rights.

## Photos reproduced in the review page

- **Computer macintosh 128k, 1984 (all about Apple onlus)**, Sailko, 2016. [Source](https://commons.wikimedia.org/wiki/File:Computer_macintosh_128k,_1984_(all_about_Apple_onlus).jpg), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Files: `docs/references/macintosh-128k-sailko.jpg`, `public/references/macintosh-128k-sailko.jpg`. Retrieved from the credited iFixit article CDN. Unmodified stored image. Review page uses a labeled SVG viewport crop to compare the front panel at approximately equal displayed height; full uncropped image is available in its expandable source section. No endorsement implied.
- **Macintosh 128k computer, January 1984**, Bernard Gotfryd / Library of Congress; TIFF conversion and restoration by Cart, existing crop by Pittigrilli. [Source and rights statement](https://commons.wikimedia.org/wiki/File:Macintosh_128k_computer,_January_1984,_by_Bernard_Gotfryd_-_(cropped_to_remove_individual).jpg). Commons marks it public domain based on the Library of Congress collection statement “no known copyright restrictions.” Files: `docs/references/macintosh-128k-1984-gotfryd.jpg`, `public/references/macintosh-128k-1984-gotfryd.jpg`. Source derivative downloaded unchanged. Review page has a labeled body crop (SVG viewport only, no perspective correction) and an expandable complete-image view. The displayed Macintosh program is part of the historical photo, not incorporated into this site's CRT.

## Research-only asset and sources

- **Macintosh 128K fronte**, Marco Mioli / All About Apple Museum. [Source](https://commons.wikimedia.org/wiki/File:Macintosh_128K_fronte.jpg), [CC BY-SA 2.5 Italy](https://creativecommons.org/licenses/by-sa/2.5/it/deed.en), VRT ticket #2010010310012264. `docs/references/macintosh-128k-marco-mioli.jpg` is unchanged, including its watermark; not served in the application. Museum logo rights are separate. Any derivative of this photograph must comply with its share-alike terms.
- [Westport Tech Museum](https://www.westporttechmuseum.com/products/apple-compact-macintosh-line-1984-1995): viewed exhibit photo, no reuse grant established; not bundled. Site discloses AI background edits on some photos.
- [Centre for Computing History CH16643](https://www.computinghistory.org.uk/det/16643/Apple-Macintosh-128K/): viewed front/rear specimen images and physical specifications; photos not bundled, no open license established.
- [Apple technical specifications](https://support.apple.com/en-hk/112190): factual dimension reference. The Notes field confirms 512×342 despite an inconsistent generic video-table row.
- [GE97](https://ge97.com/macintosh/): read user-visible interaction description and rights statement, which says its artwork/code were created for GE97. No code/art/style copied. UI browser connection was unavailable; interactive behavior was not tested. No Finder implemented in Phase 1.
- [Infinite Mac System 1.0](https://infinitemac.org/1984-01-24-system-1.0): reference URL checked; JavaScript-dependent service, no ROM/software downloaded or embedded. No emulator used.
- [Wacintosh](https://github.com/treyvinje/wacintosh): optional repository examined. Root MIT license does not independently establish provenance of each model/material. No assets or code used; no runtime 3D.

## Preserved old site

The user authorized preservation of their site. The complete original 15 files are retained byte-for-byte under `public/legacy/`, including three user-supplied images and existing inline art. No repository-wide license or complete third-party provenance was present. Their rights are not reclassified by this refactor. The new shell does not reuse old inline icons, Apple paths, external fonts, or old CSS.

Legacy HTML references IBM Plex Mono, Instrument Sans, Silkscreen and VT323 through Google Fonts; all are distributed under SIL OFL by upstream projects, but the original archive did not include the license text. Preserving old HTML is distinct from bundling those font files: none are copied or loaded in the new app. Audit inventory records the exact remote CSS URL. Before future self-hosting, obtain each font's actual OFL/copyright file. New pages use only the operating system's installed fonts.

Individual upstream font license sources (checked 2026-11-17):
- [IBM Plex Mono OFL](https://github.com/google/fonts/blob/main/ofl/ibmplexmono/OFL.txt)
- [Instrument Sans OFL](https://github.com/google/fonts/blob/main/ofl/instrumentsans/OFL.txt)
- [Silkscreen OFL](https://github.com/google/fonts/blob/main/ofl/silkscreen/OFL.txt)
- [VT323 OFL](https://github.com/google/fonts/blob/main/ofl/vt323/OFL.txt)

## Software

React / React DOM: MIT. Vite and its React plugin: MIT. TypeScript: Apache-2.0. Type packages: MIT. Playwright: Apache-2.0 (development verification only). Exact installed versions and transitive licenses are recorded in `docs/audit/dependency-licenses.md`; full notice text is retained in dependency LICENSE files and `package-lock.json` fixes the resolved tree. No Finder state library is needed for Phase 1.

Complete runtime license/copyright text is distributed in `public/licenses/runtime.txt`, copied to `dist/licenses/runtime.txt` by Vite.

## Independently implemented Finder (Phase 2–3)

The user accepted the hardware on 2026-11-17 and authorized continuation. `src/finder/` is a new DOM implementation, not an emulator or an import of GE97/system1.css. `PixelIcon.tsx` contains independently drawn 32×32 monochrome geometric disk/folder/document/trash/apple icons. Apple logo/trademark rights remain with Apple Inc.; no affiliation is implied. The interface uses locally installed system fonts; no original Chicago font, Apple ROM, system executable, third-party icon pack, or GE97 artwork is distributed.

Personal text, original image files and linked blog pages come from the audited user-provided website. Empty projects/photos collections remain empty. Original content is retained under `public/legacy` and remains subject to its original rights.

## Film Archive

The photo viewer uses Yet Another React Lightbox 3.33.1 and its Zoom plugin (MIT). Its full installed license accompanies both builds in `/licenses/runtime.txt`. Local conversion uses sharp 0.34.5 (Apache-2.0) and image-q 4.0.0 (MIT); the dependency inventory records their transitive packages and licenses. These image tools run in Node.

The tide studies in `dev/film-source/` are original geometric illustrations drawn for development, using no photographic material. They are built only for the isolated local demo. Personal film rolls are published from user-supplied scans selected in the private source manifest.

## Film-stock packaging

The color packaging thumbnails were imported from the user's separate film-covers collection for this personal website. They retain the supplied artwork, logotypes and colors. The initial 38 JPEGs came without an upstream creator, download URL or redistribution license. The website ships an attribution and rights record at `/licenses/film-stock-covers.txt`. Per-file source names, fingerprints and any filename corrections are recorded in `docs/film-covers/source-audit.json`.

## Music — Gymnopedie No. 1

`public/audio/gymnopedie-no-1.mp3` is **Gymnopedie No. 1**, original composition by **Erik Satie**, arrangement and performance by **Kevin MacLeod** ([incompetech.com](https://incompetech.com/)), ISRC **USUAN1100787**. This exact recording was downloaded from the [Wikimedia Commons original MP3](https://upload.wikimedia.org/wikipedia/commons/2/2a/Gymnopedie_No._1_%28ISRC_USUAN1100787%29.mp3). Its [file description](https://commons.wikimedia.org/wiki/File:Gymnopedie_No._1_(ISRC_USUAN1100787).mp3), [permanent reviewed revision 1086677051](https://commons.wikimedia.org/w/index.php?title=File:Gymnopedie_No._1_(ISRC_USUAN1100787).mp3&oldid=1086677051), explicitly licenses it under [Creative Commons Attribution 3.0 Unported](https://creativecommons.org/licenses/by/3.0/) ([legal code](https://creativecommons.org/licenses/by/3.0/legalcode)). Reviewed and downloaded 2026-11-25. The [creator's current track page](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100787) now lists CC BY 4.0; this site's copy is the separately documented Commons CC BY 3.0 version.

Attribution: “Gymnopedie No. 1” by Kevin MacLeod (incompetech.com), licensed under Creative Commons Attribution 3.0 Unported. Original composition by Erik Satie. No endorsement of this website is implied. The public attribution, source, license and changes notice is served at `/audio/credits.html`.

Changes: filename only. The downloaded audio and embedded metadata are retained byte-for-byte, with no trimming, transcoding or remixing. `ffprobe` measured **187.089 seconds** (3:07.089), MP3, 44,100 Hz, stereo, 7,487,656 bytes; full-file decoding with `ffmpeg -v error -xerror` succeeded. SHA-1 **a875a337f165f8dbfe3600ba3076b9d186f3c523** matches the Commons file record. SHA-256: **8cba6bb3da51066ad39520ec218a327bb6222d8fb32bc52f28a1e90b67756f70**.

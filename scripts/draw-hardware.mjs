// Original 2D drawing: CRT path/viewBox shared with DOM; body/bezel bounds document the hand-drawn paths.
// No GE97 paths, model, texture, style sheet, or other third-party artwork.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const g = JSON.parse(await readFile(new URL('../src/hardware/geometry.json', import.meta.url), 'utf8'));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${g.viewBox.width} ${g.viewBox.height}" fill="none" role="img" aria-labelledby="title desc">
<title id="title">1984 Macintosh 128K — original front elevation</title>
<desc id="desc">M0001 case, recessed CRT aperture, 400K disk drive, rainbow Apple badge, recessed base and keyboard connector. Body 480 by 680. Transparent CRT opening; active raster 512 by 342.</desc>
<defs>
 <linearGradient id="plastic" x1="45" y1="24" x2="484" y2="631" gradientUnits="userSpaceOnUse"><stop stop-color="#cfcbbc"/><stop offset=".38" stop-color="#c9c5b6"/><stop offset="1" stop-color="#bbb7a7"/></linearGradient>
 <linearGradient id="edge" x1="25" y1="40" x2="499" y2="580" gradientUnits="userSpaceOnUse"><stop stop-color="#e4e0d1"/><stop offset=".12" stop-color="#d7d2c1"/><stop offset=".55" stop-color="#c6c0ad"/><stop offset="1" stop-color="#9c9684"/></linearGradient>
 <linearGradient id="top" x1="0" y1="18" x2="0" y2="56" gradientUnits="userSpaceOnUse"><stop stop-color="#dcd8ca"/><stop offset=".35" stop-color="#e0dcce"/><stop offset="1" stop-color="#c9c5b6"/></linearGradient>
 <linearGradient id="base" x1="0" y1="617" x2="0" y2="698" gradientUnits="userSpaceOnUse"><stop stop-color="#716c5e"/><stop offset=".2" stop-color="#a19c8b"/><stop offset=".65" stop-color="#b6b09e"/><stop offset="1" stop-color="#a39c89"/></linearGradient>
 <linearGradient id="recess-top" x1="0" y1="78" x2="0" y2="116" gradientUnits="userSpaceOnUse"><stop stop-color="#8d8775"/><stop offset="1" stop-color="#57564c"/></linearGradient>
 <linearGradient id="recess-left" x1="59" y1="0" x2="88" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#9d9785"/><stop offset="1" stop-color="#767362"/></linearGradient>
 <linearGradient id="recess-right" x1="433" y1="0" x2="461" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#a39e8c"/><stop offset="1" stop-color="#ded9c8"/></linearGradient>
 <linearGradient id="recess-bottom" x1="0" y1="363" x2="0" y2="393" gradientUnits="userSpaceOnUse"><stop stop-color="#b1ac98"/><stop offset=".72" stop-color="#ded9c6"/><stop offset="1" stop-color="#d2cdba"/></linearGradient>
 <linearGradient id="slot-lower" x1="0" y1="491" x2="0" y2="515" gradientUnits="userSpaceOnUse"><stop stop-color="#b4ad98"/><stop offset=".7" stop-color="#ddd7c4"/><stop offset="1" stop-color="#c8c2ae"/></linearGradient>
 <radialGradient id="floor"><stop stop-color="#211e18" stop-opacity=".25"/><stop offset=".6" stop-color="#211e18" stop-opacity=".09"/><stop offset="1" stop-color="#211e18" stop-opacity="0"/></radialGradient>
 <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".86" numOctaves="3" seed="14" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".11"/></feComponentTransfer><feBlend in="SourceGraphic" mode="soft-light"/></filter>
 <mask id="crt-hole"><rect width="520" height="730" fill="white"/><path d="${g.glassPath}" fill="black"/></mask>
 <clipPath id="badge"><path d="M12 10 C8 6 3 9 3 15 C3 20 7 27 10 27 C12 27 12 25.5 14 25.5 C16 25.5 17 27 19 26.8 C22 26 25 21 25.6 18.7 C20.1 17.4 19.9 12.8 24.8 10.2 C22 7 18.8 7.1 16.4 8.3 C14 9.6 13.3 9.7 12 10 Z M14 7.8 C13.8 3.9 16.6 1 20.4 1 C20.9 4.2 17.6 7.6 14 7.8 Z"/></clipPath>
</defs>
<ellipse cx="260" cy="705" rx="253" ry="23" fill="url(#floor)"/>
<path d="M50 679 H120 V698 H53 Q48 698 48 693 Z M395 679 H465 V693 Q465 698 460 698 H395 Z" fill="#625f54"/>
<g mask="url(#crt-hole)">
 <path d="M35 592 H485 V680 Q485 698 469 698 H51 Q35 698 35 682 Z" fill="url(#base)" stroke="#97917f" stroke-width=".8"/>
 <path d="M39 637 H481" stroke="#d0cab7" stroke-opacity=".2"/>
 <!-- Ventilation is on the recessed underside, not the front fascia. -->
 <g stroke="#504d41" stroke-width="3" opacity=".64">${Array.from({length:47}, (_,i)=>`<path d="M${55+i*8.7} 623 v8"/>`).join('')}</g>
 <!-- Recessed RJ11 keyboard connector. -->
 <path d="M391 649 Q391 645 396 645 H453 Q458 645 458 650 V679 H391 Z" fill="#918b79"/>
 <path d="M393 650 H451 V678 H393 Z" fill="#b9b29f"/>
 <path d="M427 650 H449 V674 H427 Z" fill="#49483e"/>
 <path d="M432 654 H445 V663 H448 V670 H429 V663 H432 Z" fill="#252b27"/>
 <g stroke="#9c9b80" stroke-width="1">${[434,437,440,443].map(x=>`<path d="M${x} 654 v8"/>`).join('')}</g>
 <g stroke="#88816d" stroke-width=".7" opacity=".65"><path d="M400 660 h15 v8 h-15 z M402 662 h11 M402 664 h11 M402 666 h11 M405 668 v2 h5 v-2"/></g>
 <!-- Front shell: 480-wide envelope and restrained molded edge. -->
 <path id="body-outline" d="M41 18 H479 Q500 18 500 40 L497 596 Q497 622 477 625 H44 Q23 623 23 602 L20 42 Q20 18 41 18 Z" fill="url(#edge)" stroke="#a6a18e" stroke-width=".8"/>
 <path d="M41 19 H479 Q495 20 498 37 L485 53 Q482 46 472 46 H49 Q39 46 35 54 L23 38 Q25 21 41 19 Z" fill="url(#top)"/>
 <path d="M49 46 H472 Q484 46 485 59 L484 583 Q484 596 471 598 H49 Q36 598 36 584 L35 60 Q35 46 49 46 Z" fill="url(#plastic)"/>
 <path d="M36 58 V582 Q36 597 50 598" stroke="#ede8d9" stroke-opacity=".36" stroke-width="1.5"/>
 <path d="M472 46 Q484 47 485 60 V581" stroke="#9e9987" stroke-opacity=".36"/>
 <path d="M45 622 H477" stroke="#716d60" stroke-opacity=".55"/>
 <!-- Four distinct sloping CRT planes, no CSS frame. -->
 <path d="M65 78 H454 Q460 78 460 85 V385 Q460 392 454 392 H66 Q60 392 60 386 V85 Q60 78 65 78 Z" fill="#928d7b"/>
 <path d="M65 79 H454 L435 109 Q260 98 85 109 L61 84 Q61 80 65 79 Z" fill="url(#recess-top)"/>
 <path d="M61 84 L85 109 L86 361 L65 391 Q60 391 60 385 Z" fill="url(#recess-left)"/>
 <path d="M454 79 Q460 79 460 85 V385 Q460 390 455 392 L434 361 L435 109 Z" fill="url(#recess-right)"/>
 <path d="M65 391 L86 361 Q260 370 434 361 L455 392 Z" fill="url(#recess-bottom)"/>
 <path d="M66 78 H453" stroke="#b6b09c" stroke-width="1"/><path d="M65 392 H454" stroke="#e3ddc9" stroke-width="1.1"/>
 <path d="${g.glassPath}" stroke="#343830" stroke-width="4"/>
 <!-- Stepped disk slot, right thumb pocket and manual-eject pinhole. -->
 <path d="M252 480 H388 V472 Q388 469 393 469 H454 Q460 469 460 475 V514 Q460 518 455 518 H394 Q388 518 388 512 V506 H252 Q248 506 248 501 V485 Q248 480 252 480 Z" fill="#a7a08b"/>
 <path d="M251 482 H391 V472 H455 L450 479 H399 V488 H258 Z" fill="#89816c"/>
 <path d="M258 488 H450 V501 H258 Z" fill="#282b26"/><path d="M261 489 H446 V493 H261 Z" fill="#111812"/>
 <path d="M259 497 H394 L399 502 H449 L456 514 H393 V505 H251 Z" fill="url(#slot-lower)"/>
 <path d="M399 479 H449 V488 H399 Z" fill="#bcb5a0"/><path d="M398 501 H447 V507 H398 Z" fill="#6c6c54"/><path d="M398 501 H447" stroke="#bab79a" stroke-width="1.3"/>
 <circle cx="454" cy="503" r="1.65" fill="#504d40"/><path d="M454 501.3 a1.7 1.7 0 0 1 1.7 1.7" stroke="#d7d0bb" stroke-width=".7"/>
 <!-- Original vector interpretation of the small historical Apple trademark. -->
 <rect x="69" y="528" width="32" height="33" rx="3" fill="#948e7b"/><rect x="70.4" y="529.5" width="30.2" height="31.7" rx="2.5" fill="#c5c0af" stroke="#ddd7c4" stroke-width=".7"/>
 <g transform="translate(71 530)" clip-path="url(#badge)"><path fill="#63a35b" d="M0 0h30v11H0z"/><path fill="#e0bb4d" d="M0 11h30v3.3H0z"/><path fill="#d9923e" d="M0 14.3h30v3.3H0z"/><path fill="#b85445" d="M0 17.6h30v3.3H0z"/><path fill="#925a88" d="M0 20.9h30v3.3H0z"/><path fill="#4c88a1" d="M0 24.2h30v5H0z"/></g>
 <path d="M36 60 V582 Q36 598 49 598 H471 Q484 596 484 583 V60 Q484 46 472 46 H49 Q35 46 36 60 Z" filter="url(#grain)" opacity=".26" fill="#bdb8a4" style="mix-blend-mode:soft-light"/>
</g>
</svg>`;
await mkdir(new URL('../public/hardware/', import.meta.url), {recursive:true});
await writeFile(new URL('../public/hardware/macintosh-128k.svg', import.meta.url), svg);
console.log('Original SVG generated from shared geometry; CRT opening is transparent.');

import { useState } from 'react';
import { MacintoshHardware } from './components/MacintoshHardware';
export default function App() {
  const [grid, setGrid] = useState(false);
  return <>
    <a className="skip-link" href="#machine">跳到机身</a>
    <header className="page-header">
      <a className="identity" href="/legacy/index.html" aria-label="孙翌，查看原站"><span className="identity-mark">SY</span><span>孙翌<span className="identity-sub">PERSONAL ARCHIVE</span></span></a>
      <a className="archive-link" href="/legacy/index.html">原站资料 <span aria-hidden="true">↗</span></a>
    </header>
    <main><section className="exhibit" aria-labelledby="exhibit-title">
      <div className="exhibit-copy"><p className="eyebrow">JANUARY 24, 1984</p><h1 id="exhibit-title">Macintosh <span>128K</span><span className="title-period">.</span></h1><p className="intro">一切，从一台小小的 Macintosh 开始。</p></div>
      <figure className="hardware-figure" id="machine"><MacintoshHardware grid={grid}/><figcaption><span>APPLE MACINTOSH</span><span>M0001 · 1984</span></figcaption></figure>
      <div className="review-controls"><button type="button" onClick={() => setGrid(!grid)} aria-pressed={grid}><span className="grid-icon" aria-hidden="true">▦</span>{grid ? '隐藏校准网格' : '显示校准网格'}</button><a href="/review.html">实物照片对照 <span aria-hidden="true">↗</span></a></div>
    </section></main>
    <footer className="page-footer"><span className="phase-label"><i aria-hidden="true"/>外观样机 · 等待验收</span><span className="footer-note">此刻，先让时间停在 1984。</span></footer>
  </>;
}

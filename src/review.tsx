import { createRoot } from 'react-dom/client';
import { MacintoshHardware } from './components/MacintoshHardware';
import './styles.css';
import './review.css';
const sailko = 'https://commons.wikimedia.org/wiki/File:Computer_macintosh_128k,_1984_(all_about_Apple_onlus).jpg';
const gotfryd = 'https://commons.wikimedia.org/wiki/File:Macintosh_128k_computer,_January_1984,_by_Bernard_Gotfryd_-_(cropped_to_remove_individual).jpg';
createRoot(document.getElementById('review-root')!).render(<main className="reference-review">
  <header><a href="/">← 返回机身</a><span>PHASE 1 / APPEARANCE REVIEW</span></header>
  <p className="eyebrow">1984 MACINTOSH · M0001</p><h1>先看实物，再看重建。</h1>
  <p className="review-lede">机身等高裁剪对照：比较前面板、屏框、软驱与基座。照片保留原透视，不拉伸、不校正。</p>
  <div className="comparison">
    <figure><div className="photo-stage"><svg viewBox="1030 36 1170 1575" role="img" aria-label="Gotfryd 原机机身等高裁剪，底座部分被键盘遮挡"><image href="/references/macintosh-128k-1984-gotfryd.jpg" width="2530" height="2106"/></svg></div><figcaption><b>01 / 1984 原始年代实拍</b><span>Bernard Gotfryd / Library of Congress</span><a href={gotfryd}>来源与权利声明 ↗</a><small>LOC: no known copyright restrictions。Cart 修复、Pittigrilli 裁剪；此处仅裁剪机身、等比显示；底座部分被键盘遮挡。</small></figcaption></figure>
    <figure><div className="drawing-stage"><MacintoshHardware grid/></div><figcaption><b>02 / 本次独立 SVG 重建</b><span>机身 480 × 680 · 有效光栅 512 × 342</span><a href="/hardware/macintosh-128k.svg">查看透明开孔 SVG ↗</a><small>静态网格仅用于检查比例。没有操作系统、菜单或可拖动窗口。</small></figcaption></figure>
    <figure><div className="photo-stage"><svg viewBox="310 86 1285 1386" role="img" aria-label="Sailko 原机前板等高裁剪，俯拍透视明显"><image href="/references/macintosh-128k-sailko.jpg" width="2312" height="2132"/></svg></div><figcaption><b>03 / 塑料与 CRT 局部参照</b><span>Sailko / Wikimedia Commons</span><a href={sailko}>原图 ↗</a><small><a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>，此处裁剪前板并等比缩放；俯拍明显，不能直接以投影宽高定物理尺寸。</small></figcaption></figure>
  </div>
  <details className="source-photos"><summary>展开完整参考照片与拍摄上下文</summary><div><img src="/references/macintosh-128k-1984-gotfryd.jpg" alt="Gotfryd 完整来源照片，包含原机、键盘和鼠标"/><img src="/references/macintosh-128k-sailko.jpg" alt="Sailko 完整来源照片，包含原机、键盘和鼠标"/></div><p>完整来源文件保持原样；署名、来源与许可同上。裁剪预览只是页面中的显示窗口。</p></details>
  <div className="observations"><section><h2>已校准的外形</h2><p>高窄机身、四侧塑料深斜面、宽下巴、右侧阶梯形软驱开口、左下小彩虹徽标，以及带键盘接口的后缩底座。</p></section><section><h2>仍有的偏差</h2><p>照片中的镜头透视、表面老化与展厅反光未照搬。SVG 的细颗粒与玻璃曲面反射经过简化；局部坐标来自照片估计，并非原厂工程图。</p></section><section><h2>验收边界</h2><p>只完成机身和灰屏。请先判断轮廓、屏框、软驱与色泽；外观确认后才进入 Finder 开发。</p></section></div>
  <footer><span>参考规格：<a href="https://support.apple.com/en-hk/112190">Apple Technical Specifications ↗</a></span><span>Apple / Macintosh 及彩虹徽标属于 Apple 的商标；本页不表示官方关联。</span></footer>
</main>);

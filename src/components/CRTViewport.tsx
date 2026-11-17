import { hardware, percentX, percentY } from '../hardware/geometry';
/** Phase 1: a real DOM surface, no OS or simulated controls. */
export function CRTViewport({ grid = false }: { grid?: boolean }) {
  const { raster } = hardware;
  return <div className="crt-assembly" aria-label={grid ? 'CRT 静态校准网格，512 × 342' : 'CRT 空白灰屏'}>
    <div className="crt-glass" />
    <div className={`crt-raster${grid ? ' crt-raster--grid' : ''}`} data-testid="crt-raster"
      style={{ left: percentX(raster.x), top: percentY(raster.y), width: percentX(raster.width), height: percentY(raster.height) }}>
      {grid && <svg viewBox="0 0 512 342" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
        <defs><pattern id="calibration-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="currentColor" strokeWidth=".65"/></pattern></defs>
        <rect width="512" height="342" fill="url(#calibration-grid)"/>
        <rect x="1" y="1" width="510" height="340" rx="5" fill="none" stroke="currentColor"/>
        <circle cx="256" cy="171" r="94" fill="none" stroke="currentColor" strokeWidth="1"/>
        <path d="M240 171h32M256 155v32" stroke="currentColor"/>
        <text x="256" y="291" textAnchor="middle" fill="currentColor" fontFamily="monospace" fontSize="12">512 × 342</text>
      </svg>}
    </div>
    <div className="crt-light" aria-hidden="true" />
  </div>;
}

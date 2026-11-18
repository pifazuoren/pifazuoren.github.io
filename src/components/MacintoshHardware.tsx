import { useId } from 'react';
import type { ReactNode, Ref } from 'react';
import { CRTViewport } from './CRTViewport';
import { hardware } from '../hardware/geometry';
import type { MacintoshView } from '../hardware/geometry';
export function MacintoshHardware({ grid = false, view = 'overview', children, ref }: {
  grid?: boolean; view?: MacintoshView; children?: ReactNode; ref?: Ref<HTMLDivElement>;
}) {
  const clipId = `crt-${useId().replaceAll(':', '')}`;
  const { width, height } = hardware.viewBox;
  const cx = hardware.glass.x + hardware.glass.width / 2;
  const cy = hardware.glass.y + hardware.glass.height / 2;
  // A ~1px underlap avoids a pale seam from two independently antialiased edges.
  // The SVG aperture above is the exact final visible cut; content stays in raster bounds.
  const glassTransform = `scale(${1 / width} ${1 / height}) translate(${cx} ${cy}) scale(1.008) translate(${-cx} ${-cy})`;
  return <div ref={ref} className="macintosh" data-testid="macintosh" style={{ aspectRatio: `${width} / ${height}` }}>
    <svg className="geometry-defs" width="0" height="0" aria-hidden="true"><defs>
      <clipPath id={clipId} clipPathUnits="objectBoundingBox"><path d={hardware.glassPath} transform={glassTransform}/></clipPath>
    </defs></svg>
    <div className="crt-mask" style={{ clipPath: `url(#${clipId})` }}><CRTViewport grid={grid} view={view}>{children}</CRTViewport></div>
    <img className="hardware-shell" src="/hardware/macintosh-128k.svg" width={width} height={height}
      alt="1984 Macintosh 128K 正面机身：米灰色外壳、深斜面 CRT、右侧软驱、左下彩虹徽标及后缩底座" draggable="false"/>
  </div>;
}

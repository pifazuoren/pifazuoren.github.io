export type PixelIconKind = 'disk' | 'folder' | 'document' | 'trash' | 'apple';

type Props = { kind: PixelIconKind; size?: number };

// Original geometric pixel drawings created for this site. No paths were
// copied from the legacy page, GE97, ROM resources, or third-party icon packs.
// The small apple silhouette identifies the historical computer/menu only;
// Apple remains an Apple Inc. trademark, with no affiliation implied.
export function PixelIcon({ kind, size = 32 }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {kind === 'disk' && (
        <>
          <path d="M5 2H25V4H27V29H5Z" fill="#fff" />
          <path d="M5 2H25V4H27V29H5Z" stroke="currentColor" strokeWidth="2" />
          <path d="M9 3V13H23V3M10 28V19H23V28" stroke="currentColor" strokeWidth="2" />
          <path d="M17 5H21V11H17Z" fill="currentColor" />
          <path d="M12 22H21M12 25H21" stroke="currentColor" strokeWidth="1" />
        </>
      )}
      {kind === 'folder' && (
        <>
          <path d="M2 8H13L16 11H29V27H2Z" fill="#fff" />
          <path d="M2 8H13L16 11H29V27H2ZM2 13H29" stroke="currentColor" strokeWidth="2" />
          <path d="M5 24H26" stroke="currentColor" strokeWidth="1" />
        </>
      )}
      {kind === 'document' && (
        <>
          <path d="M7 2H20L26 8V29H7Z" fill="#fff" />
          <path d="M7 2H20L26 8V29H7ZM20 2V8H26" stroke="currentColor" strokeWidth="2" />
          <path d="M11 12H22M11 16H22M11 20H22M11 24H19" stroke="currentColor" strokeWidth="1" />
        </>
      )}
      {kind === 'trash' && (
        <>
          <path d="M8 10H25L23 29H10Z" fill="#fff" />
          <path d="M8 10H25L23 29H10ZM6 6H27V10H6ZM12 3H21V6H12Z" stroke="currentColor" strokeWidth="2" />
          <path d="M12 13L13 26M16 13V26M21 13L20 26" stroke="currentColor" strokeWidth="1" />
        </>
      )}
      {kind === 'apple' && (
        <>
          <path d="M16 8V5H18V3H22V5H20V7H18V8ZM8 9H13V10H17V9H23V11H25V13H22V15H21V18H23V20H26V22H24V25H22V28H18V27H14V28H10V26H8V23H6V19H5V14H6V11H8Z" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

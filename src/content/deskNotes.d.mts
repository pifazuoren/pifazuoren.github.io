export interface DeskNote {
  slug: string;
  title: string;
  date: string;
  kind: 'note' | 'template';
  excerpt: string;
  href: string;
  file: string;
}
export const deskNotes: DeskNote[];
export const publishedNotes: DeskNote[];
export function noteBodyFromLegacy(html: string): string;

import { noteBodyFromLegacy, publishedNotes } from './deskNotes.mjs';

// The original HTML stays untouched. The same extractor supplies static reading pages.
const originals = import.meta.glob<string>('../../blog/*.html', { query: '?raw', import: 'default', eager: true });
export const noteDocuments = publishedNotes.map(note => ({ ...note, body: noteBodyFromLegacy(originals[`../../${note.file}`]) }));

import { publishedNotes } from './deskNotes.mjs';

export type ContentId =
  | 'about'
  | 'research'
  | 'projects'
  | 'photography'
  | 'contact'
  | 'notes'
  | 'wechat'
  | 'rednote';

export const contentTitles: Record<ContentId, string> = {
  about: 'About Me',
  research: 'Research',
  projects: 'Projects',
  photography: 'Photography',
  contact: 'Contact',
  notes: 'Desk Notes',
  wechat: 'WeChat',
  rednote: 'Rednote',
};

export const contentItems: Array<{ id: ContentId; title: string; kind: 'folder' | 'document' }> = [
  { id: 'about', title: contentTitles.about, kind: 'document' },
  { id: 'research', title: contentTitles.research, kind: 'document' },
  { id: 'projects', title: contentTitles.projects, kind: 'folder' },
  { id: 'photography', title: contentTitles.photography, kind: 'folder' },
  { id: 'contact', title: contentTitles.contact, kind: 'folder' },
  { id: 'notes', title: contentTitles.notes, kind: 'folder' },
];

// Transcribed from the preserved homepage. Keep dated claims unchanged until
// the owner supplies an update; do not infer a new academic year or biography.
export const siteContent = {
  name: '孙翌',
  about: [
    'I come from Pudong, Shanghai.',
    'I am a fourth-year undergraduate in the School of Computer Science and Artificial Intelligence at Shanghai University of Finance and Economics. After graduation, I will begin a master’s program in the same school.',
    'I am currently in a bit of a dilemma about the future, and I am still exploring what kind of path I want to take next.',
  ],
  research: 'I am currently researching social simulation with large language models (LLMs). I also study how LLMs can act as routers, choosing which model should handle a given query.',
  researchQuestions: [
    'How can large language models be used in social simulation?',
    'How can a router choose which model should handle a given query?',
  ],
  projects: [{
    title: 'A Macintosh for a personal archive',
    kind: 'This website · In use',
    description: 'A personal homepage inside a 1984 Macintosh 128K: a static SVG enclosure around a working, System 1-style desktop.',
    approach: 'The design keeps personal material inside the screen. Film photography uses a monochrome contact sheet in the Finder and a separate full-color viewer for the photographs.',
    features: ['Independent SVG hardware and DOM Finder, with no runtime 3D or emulator.', 'Movable windows, keyboard navigation, close-up and focus views.', 'A film archive, short notes, and preserved original pages and links.'],
    href: 'https://github.com/pifazuoren/pifazuoren.github.io',
    images: [
      { src: '/projects/macintosh-128k-phase-1.png', alt: 'Actual Phase 1 browser screenshot of the Macintosh enclosure before the Finder was added', caption: 'Phase 1 · the enclosure, before Finder', width: 1440, height: 900 },
      { src: '/share/macintosh-film-archive.jpg', alt: 'Current Macintosh homepage with its Photography window open', caption: 'Now · a home for photographs and notes', width: 1200, height: 630 },
    ],
  }],
  interests: 'My hobbies include film photography and collecting medals from various countries.',
  portrait: {
    src: '/legacy/TouXiang.png',
    alt: 'Portrait illustration for 孙翌',
    width: 284,
    height: 320,
  },
  github: 'https://github.com/pifazuoren',
  email: 'lalegebo@gmail.com',
  archive: '/blog.html',
  archiveReference: 'https://aritang.github.io/archives/',
  qr: {
    wechat: {
      src: '/legacy/wechat.jpg',
      alt: 'WeChat QR code image for the display name 披发左衽',
      width: 1083,
      height: 1461,
    },
    rednote: {
      src: '/legacy/rednote.jpg',
      alt: 'Rednote profile and QR code image for the display name 披发左衽',
      width: 1011,
      height: 1629,
    },
  },
  notes: publishedNotes,
} as const;

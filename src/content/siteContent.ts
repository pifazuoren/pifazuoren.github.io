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
  interests: 'My hobbies include film photography and collecting medals from various countries.',
  portrait: {
    src: '/legacy/TouXiang.png',
    alt: 'Portrait illustration for 孙翌',
    width: 284,
    height: 320,
  },
  github: 'https://github.com/pifazuoren',
  email: 'lalegebo@gmail.com',
  archive: '/legacy/blog.html',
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
  notes: [
    {
      title: 'Desk Notes Opens',
      date: '2026-03-21',
      kind: 'note',
      href: '/legacy/blog/2026-03-21-desk-notes-opens.html',
      excerpt: 'A short opener explaining what belongs in this archive and why it lives separately from the homepage.',
    },
    {
      title: 'Photo Roll Template',
      date: '2026-03-21',
      kind: 'template',
      href: '/legacy/blog/2026-03-21-photo-roll-template.html',
      excerpt: 'A starter format for image-led entries: a few photos, a short caption trail, and one compact reflection.',
    },
    {
      title: 'Short Thought Template',
      date: '2026-03-20',
      kind: 'template',
      href: '/legacy/blog/2026-03-20-short-thought-template.html',
      excerpt: 'A text-first entry pattern for quick fragments, unfinished ideas, or one-day mood logs.',
    },
  ],
} as const;

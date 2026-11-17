# 旧站内容与资源审计（Phase 0）

审计日期：2026-11-17。来源：`/Users/pifazuoren/Desktop/life/pifazuoren.github.io-main`。共 15 个文件；该目录为无 `.git` 的下载副本。原文件未改动。

## 核心发现

- 旧首页以大量内联 CSS 绘制 `.machine__shell`、`.screen-well`、`.screen-frame`、`.machine__drive`、`.machine__lower`，不应继续打补丁。仅用原始内容与资源做迁移输入。
- 旧桌面只是 5 个折叠面板：About Me、Research、Interests、Contact、Desk Notes；菜单栏 `Finder / File / Edit / View / Desktop / Profile` 是 aria-hidden 静态文字，没有窗口拖动、文件系统或菜单操作。
- 首页约 54rem 最大宽度，screen-frame 的 1.42:1 并非 512:342 的逻辑比例；机身尺寸随内容与断点变化，不是历史尺寸约束。
- 仅有三张本地位图：头像、WeChat 二维码、Rednote 二维码。没有真实摄影作品文件、研究论文条目、项目名称/成果或简历文件。后续不得由模板臆造这些信息。
- blog.html 下有 3 篇已生成 HTML，2 篇明确是模板。`blog/posts/` Markdown 源目录不存在，生成器目前无法按 README 直接运行。保留生成 HTML，后续修复另行处理。
- 根目录与 blog/ 下的 desk-notes.css 内容完全相同；两份均保存，当前实际 HTML 使用 blog/ 下版本。

## 需要迁移的真实资料（保持原文字面，不推断更新）

| 字段 | 原文 / 路径 | 后续目标 |
|---|---|---|
| 姓名 | 孙翌 | About Me + 文档 title |
| 出身 | I come from Pudong, Shanghai. | About Me |
| 教育 | I am a third-year undergraduate student in the School of Computer Science and Artificial Intelligence at Shanghai University of Finance and Economics. | About Me；年级时效未知，不能自动改成新年级 |
| 自述 | I am currently in a bit of a dilemma about the future, and I am still exploring what kind of path I want to take next. | About Me |
| 研究 | I am currently researching social simulation with large language models (LLMs). | Research |
| 兴趣 | My hobbies include film photography and collecting medals from various countries. | About Me / Photography 说明 |
| GitHub | https://github.com/pifazuoren | Contact |
| Email | mailto:lalegebo@gmail.com | Contact |
| 头像 | TouXiang.png；alt: Portrait illustration for 孙翌 | About Me |
| 微信 | wechat.jpg；显示名 披发左衽 | Contact |
| 小红书 | rednote.jpg；显示名 披发左衽 | Contact |
| 博客 | blog.html + blog/*.html | 保留原 URL / Desk Notes |

## 本地资源与 SHA256

完整机器可读清单见 `legacy-inventory.json`；字节级校验见 `legacy-sha256.txt`。

| 路径 | 字节 | SHA256 |
|---|---:|---|
| `README.md` | 22 | `c3b31317fa4815e52e7f8189d1bfbea41311e3034d446916e93840944449c8ea` |
| `TouXiang.png` | 175601 | `0871363065780961d8f0a333d054c3cb9596f2f48c26c3fe5f360b4e6681cb53` |
| `blog/2026-03-20-short-thought-template.html` | 2557 | `d67dab6cdee655999be3c93fba83e499b9a6a92f058ea8d9079e73abba5f564e` |
| `blog/2026-03-21-desk-notes-opens.html` | 2692 | `79c187c4c5a36cf6469e8fac862bb1b46ea5e63512aed03d29f27ff9d87e2059` |
| `blog/2026-03-21-photo-roll-template.html` | 2886 | `f0dd7ca6443d347a30fc779133998577fe6f09695d32a20064fb558b7384a30a` |
| `blog/README.md` | 1360 | `12c5e50b9306cb581aa46ca82a10f84dd2a9bbfa9660f8868b5795c9f61b7fc3` |
| `blog/desk-notes.css` | 9387 | `4918a8e0ef987e00f17d66200fb3c756f8bad100448392e69c2bd8d1617c7836` |
| `blog/generate-blog.mjs` | 16453 | `db82c3194b9593b0901d1d9cf9d129f63746fb322569033eed0c6deebe496631` |
| `blog/post-template.md` | 586 | `833be11ab539092d7fb2956aea6a4d969808519b0430c10b9b406c88b76b45bb` |
| `blog/test.txt` | 1 | `01ba4719c80b6fe911b091a7c05124b64eeece964e09c058ef8f9805daca546b` |
| `blog.html` | 4508 | `18fdbf88133d252961e89d38f0ab20cc3fb37e6192c32f6b987ee15411c9198d` |
| `desk-notes.css` | 9387 | `4918a8e0ef987e00f17d66200fb3c756f8bad100448392e69c2bd8d1617c7836` |
| `index.html` | 78652 | `a96644178cdcd6ed627b0ab6b0da11d069eb2664ee768f5f9b6bdb8f3cfd8600` |
| `rednote.jpg` | 218998 | `7733bdecc01d8d058954bd78ddf92fa2ce6cd6d775c375b49ea4917b26e7aab2` |
| `wechat.jpg` | 210595 | `321bbaba7b2c43741954dde97434305b89ff69b45f076310bc6ba1a3104f6701` |

## 所有外部地址（从全部文本源码提取，去重）

- `https://fonts.googleapis.com`
  - 出处：`blog/2026-03-20-short-thought-template.html:9`, `blog/2026-03-21-desk-notes-opens.html:9`, `blog/2026-03-21-photo-roll-template.html:9`, `blog/generate-blog.mjs:12`, `blog.html:9`, `index.html:11`
- `https://fonts.gstatic.com`
  - 出处：`blog/2026-03-20-short-thought-template.html:10`, `blog/2026-03-21-desk-notes-opens.html:10`, `blog/2026-03-21-photo-roll-template.html:10`, `blog/generate-blog.mjs:13`, `blog.html:10`, `index.html:12`
- `https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600;700&family=Silkscreen:wght@400;700&family=VT323&display=swap`
  - 出处：`blog/2026-03-20-short-thought-template.html:12`, `blog/2026-03-21-desk-notes-opens.html:12`, `blog/2026-03-21-photo-roll-template.html:12`, `blog/generate-blog.mjs:15`, `blog.html:12`, `index.html:17`
- `https://aritang.github.io/archives/`
  - 出处：`blog/generate-blog.mjs:387`, `blog.html:47`
- `https://github.com/pifazuoren`
  - 出处：`index.html:2022`
- `mailto:lalegebo@gmail.com`
  - 出处：`index.html:2041`

## 每页 SEO、链接与正文

首页有 `<title>孙翌</title>`、description、viewport、lang=en；姓名 h1 标明 zh-Hans。无 canonical、OpenGraph、Twitter card、robots.txt、sitemap.xml 或 JSON-LD。应保留已存在的 title 与 description。博客页面 lang=zh-CN，但正文为英语；保留现有事实，后续可按内容调整。

### blog/2026-03-20-short-thought-template.html

- Title: `Short Thought Template`
- Language: `zh-CN`
- Meta: `{"line": 4, "charset": "UTF-8"}`
- Meta: `{"line": 5, "name": "viewport", "content": "width=device-width, initial-scale=1, viewport-fit=cover"}`
- Meta: `{"line": 7, "name": "description", "content": "Short Thought Template — Desk Notes entry."}`

链接（包括站内锚点/图标引用和资源）：

| 行 | 标签/属性 | 原 URL | 文本 / accessible label |
|---:|---|---|---|
| 9 | link/href | `https://fonts.googleapis.com` |  |
| 10 | link/href | `https://fonts.gstatic.com` |  |
| 11 | link/href | `https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600;700&family=Silkscreen:wght@400;700&family=VT323&display=swap` |  |
| 15 | link/href | `./desk-notes.css` |  |
| 18 | a/href | `#content` | Skip to content |
| 23 | a/href | `../index.html` | Home |
| 24 | a/href | `../blog.html` | Archive |
| 25 | a/href | `./2026-03-21-desk-notes-opens.html` | Latest |
| 32 | a/href | `../blog.html` | Back to archive |
| 57 | a/href | `../blog.html` | Open archive |
| 58 | a/href | `./2026-03-21-desk-notes-opens.html` | Read opening entry |

完整可读文字（按源码顺序，不含 CSS/JS/SVG）：

- L6: Short Thought Template
- L18: Skip to content
- L21: Desk Notes
- L23: Home
- L24: Archive
- L25: Latest
- L32: Back to archive
- L33: Template
- L34: Short Thought Template
- L36: 2026-03-20
- L37: text
- L38: template
- L40: This is the small-entry format: one idea, one day, a few lines. No need to force completeness.
- L43: Some entries can stay unfinished on purpose. A notebook is allowed to contain fragments. In fact, the archive becomes more believable when not every piece arrives polished.
- L44: If a thought later grows into something longer, it can become a separate entry. But the short version should still be allowed to remain here, in its original shape.
- L47: Starter Prompt
- L50: Where was I today?
- L51: What small thing stayed in my mind?
- L52: Did I photograph it, or only notice it?
- L57: Open archive
- L58: Read opening entry
### blog/2026-03-21-desk-notes-opens.html

- Title: `Desk Notes Opens`
- Language: `zh-CN`
- Meta: `{"line": 4, "charset": "UTF-8"}`
- Meta: `{"line": 5, "name": "viewport", "content": "width=device-width, initial-scale=1, viewport-fit=cover"}`
- Meta: `{"line": 7, "name": "description", "content": "Desk Notes Opens — Desk Notes entry."}`

链接（包括站内锚点/图标引用和资源）：

| 行 | 标签/属性 | 原 URL | 文本 / accessible label |
|---:|---|---|---|
| 9 | link/href | `https://fonts.googleapis.com` |  |
| 10 | link/href | `https://fonts.gstatic.com` |  |
| 11 | link/href | `https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600;700&family=Silkscreen:wght@400;700&family=VT323&display=swap` |  |
| 15 | link/href | `./desk-notes.css` |  |
| 18 | a/href | `#content` | Skip to content |
| 23 | a/href | `../index.html` | Home |
| 24 | a/href | `../blog.html` | Archive |
| 25 | a/href | `./2026-03-21-desk-notes-opens.html` | Latest |
| 26 | a/href | `./2026-03-21-photo-roll-template.html` | Next |
| 33 | a/href | `../blog.html` | Back to archive |
| 55 | a/href | `../blog.html` | Open archive |
| 56 | a/href | `./2026-03-21-photo-roll-template.html` | Open photo template |

完整可读文字（按源码顺序，不含 CSS/JS/SVG）：

- L6: Desk Notes Opens
- L18: Skip to content
- L21: Desk Notes
- L23: Home
- L24: Archive
- L25: Latest
- L26: Next
- L33: Back to archive
- L34: Opening Entry
- L35: Desk Notes Opens
- L37: 2026-03-21
- L38: note
- L39: archive
- L41: This is the first page in the archive. The homepage stays compact and stable; small daily material moves here instead.
- L44: The idea is simple: anything that changes often should live outside the introduction page. Short thoughts, one-day moods, loose observations, and little photo trails fit better in a running archive than in a static profile.
- L45: This page is intentionally plain. It should feel easy to update, easy to scan later, and calm enough that even tiny entries still look cared for.
- L49: Filing Rule
- L51: One post can be just a paragraph and one image. It does not need to become a full essay to deserve a place here.
- L55: Open archive
- L56: Open photo template
### blog/2026-03-21-photo-roll-template.html

- Title: `Photo Roll Template`
- Language: `zh-CN`
- Meta: `{"line": 4, "charset": "UTF-8"}`
- Meta: `{"line": 5, "name": "viewport", "content": "width=device-width, initial-scale=1, viewport-fit=cover"}`
- Meta: `{"line": 7, "name": "description", "content": "Photo Roll Template — Desk Notes entry."}`

链接（包括站内锚点/图标引用和资源）：

| 行 | 标签/属性 | 原 URL | 文本 / accessible label |
|---:|---|---|---|
| 9 | link/href | `https://fonts.googleapis.com` |  |
| 10 | link/href | `https://fonts.gstatic.com` |  |
| 11 | link/href | `https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600;700&family=Silkscreen:wght@400;700&family=VT323&display=swap` |  |
| 15 | link/href | `./desk-notes.css` |  |
| 18 | a/href | `#content` | Skip to content |
| 23 | a/href | `../index.html` | Home |
| 24 | a/href | `../blog.html` | Archive |
| 25 | a/href | `./2026-03-21-desk-notes-opens.html` | Latest |
| 26 | a/href | `./2026-03-20-short-thought-template.html` | Next |
| 33 | a/href | `../blog.html` | Back to archive |
| 63 | a/href | `../blog.html` | Open archive |
| 64 | a/href | `./2026-03-20-short-thought-template.html` | Open short-thought template |

完整可读文字（按源码顺序，不含 CSS/JS/SVG）：

- L6: Photo Roll Template
- L18: Skip to content
- L21: Desk Notes
- L23: Home
- L24: Archive
- L25: Latest
- L26: Next
- L33: Back to archive
- L34: Template
- L35: Photo Roll Template
- L37: 2026-03-21
- L38: photo
- L39: template
- L41: Use this format when one day produces a few images and only a little text. Replace the placeholder frames with real photos and keep the captions short.
- L45: Drop photo 01 here
- L46: A short caption, place, or one-line note.
- L49: Drop photo 02 here
- L50: Another image, another small memory.
- L54: A good photo entry does not need much. Usually one paragraph below the image set is enough: what happened, what stuck, or why the light felt different that day.
- L57: Good Constraint
- L59: Keep it to one day, one mood, one small sequence of frames. The archive stays more readable when entries remain compact.
- L63: Open archive
- L64: Open short-thought template
### blog.html

- Title: `Desk Notes Archive`
- Language: `zh-CN`
- Meta: `{"line": 4, "charset": "UTF-8"}`
- Meta: `{"line": 5, "name": "viewport", "content": "width=device-width, initial-scale=1, viewport-fit=cover"}`
- Meta: `{"line": 7, "name": "description", "content": "Desk Notes archive for short daily fragments, photos, and personal notes."}`

链接（包括站内锚点/图标引用和资源）：

| 行 | 标签/属性 | 原 URL | 文本 / accessible label |
|---:|---|---|---|
| 9 | link/href | `https://fonts.googleapis.com` |  |
| 10 | link/href | `https://fonts.gstatic.com` |  |
| 11 | link/href | `https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600;700&family=Silkscreen:wght@400;700&family=VT323&display=swap` |  |
| 15 | link/href | `./blog/desk-notes.css` |  |
| 18 | a/href | `#content` | Skip to content |
| 23 | a/href | `./index.html` | Home |
| 24 | a/href | `./blog.html` | Archive |
| 25 | a/href | `./blog/2026-03-21-desk-notes-opens.html` | Latest |
| 47 | a/href | `https://aritang.github.io/archives/` | this reference |
| 63 | a/href | `./blog/2026-03-21-desk-notes-opens.html` | 03-21 Desk Notes Opens A short opener explaining what belongs in this archive and why it lives separately from the homepage. note |
| 73 | a/href | `./blog/2026-03-21-photo-roll-template.html` | 03-21 Photo Roll Template A starter format for image-led entries: a few photos, a short caption trail, and one compact reflection. photo |
| 83 | a/href | `./blog/2026-03-20-short-thought-template.html` | 03-20 Short Thought Template A text-first entry pattern for quick fragments, unfinished ideas, or one-day mood logs. text |

完整可读文字（按源码顺序，不含 CSS/JS/SVG）：

- L6: Desk Notes Archive
- L18: Skip to content
- L21: Desk Notes Archive
- L23: Home
- L24: Archive
- L25: Latest
- L32: Fragments / Photos / Notes
- L33: Desk Notes
- L34: A running archive for small daily entries, loose observations, and photo-led notes. The homepage stays compact; the changing material lives here.
- L40: 2026 archive
- L41: March
- L42: 3 entries
- L45: Inspired by the calm archive rhythm of
- L47: this reference
- L47: , but translated into the warmer paper-and-hardware language of the current site.
- L53: 2026
- L54: 3 entries
- L58: March
- L59: 3 posts
- L64: 03-21
- L66: Desk Notes Opens
- L67: A short opener explaining what belongs in this archive and why it lives separately from the homepage.
- L69: note
- L74: 03-21
- L76: Photo Roll Template
- L77: A starter format for image-led entries: a few photos, a short caption trail, and one compact reflection.
- L79: photo
- L84: 03-20
- L86: Short Thought Template
- L87: A text-first entry pattern for quick fragments, unfinished ideas, or one-day mood logs.
- L89: text
### index.html

- Title: `孙翌`
- Language: `en`
- Meta: `{"line": 4, "charset": "UTF-8"}`
- Meta: `{"line": 5, "name": "viewport", "content": "width=device-width, initial-scale=1.0"}`
- Meta: `{"line": 7, "name": "description", "content": "A personal page for 孙翌, featuring background, research, interests, and QR-code contact panels."}`

链接（包括站内锚点/图标引用和资源）：

| 行 | 标签/属性 | 原 URL | 文本 / accessible label |
|---:|---|---|---|
| 11 | link/href | `https://fonts.googleapis.com` |  |
| 12 | link/href | `https://fonts.gstatic.com` |  |
| 13 | link/href | `./wechat.jpg` |  |
| 14 | link/href | `./rednote.jpg` |  |
| 15 | link/href | `./TouXiang.png` |  |
| 16 | link/href | `https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600;700&family=Silkscreen:wght@400;700&family=VT323&display=swap` |  |
| 1643 | a/href | `#content` | Skip to content |
| 1866 | use/href | `#pixel-icon-finder` |  |
| 1893 | use/href | `#pixel-icon-mac` |  |
| 1922 | img/src | `./TouXiang.png` |  |
| 1949 | use/href | `#pixel-icon-doc` |  |
| 1979 | use/href | `#pixel-icon-toolbox` |  |
| 2009 | use/href | `#pixel-icon-contact` |  |
| 2020 | a/href | `https://github.com/pifazuoren` | GitHub github.com/pifazuoren Open |
| 2030 | use/href | `#pixel-icon-github` |  |
| 2039 | a/href | `mailto:lalegebo@gmail.com` | Email lalegebo@gmail.com Mail |
| 2047 | use/href | `#pixel-icon-mail` |  |
| 2072 | use/href | `#pixel-icon-wechat` |  |
| 2087 | a/href | `./wechat.jpg` | Open a larger WeChat QR code image |
| 2094 | img/src | `./wechat.jpg` |  |
| 2120 | use/href | `#pixel-icon-note` |  |
| 2135 | a/href | `./rednote.jpg` | Open a larger Rednote QR code image |
| 2142 | img/src | `./rednote.jpg` |  |
| 2174 | use/href | `#pixel-icon-note` |  |
| 2189 | a/href | `./blog.html` | Archive Open |
| 2197 | use/href | `#pixel-icon-doc` |  |
| 2217 | use/href | `#classic-apple` |  |

完整可读文字（按源码顺序，不含 CSS/JS/SVG）：

- L6: 孙翌
- L1643: Skip to content
- L1869: Finder
- L1870: File
- L1871: Edit
- L1872: View
- L1875: Desktop
- L1876: Profile
- L1896: About Me
- L1905: 孙翌
- L1908: I come from Pudong, Shanghai.
- L1909: I am a third-year undergraduate student in the School of Computer Science and Artificial Intelligence at Shanghai University of Finance and Economics.
- L1914: I am currently in a bit of a dilemma about the future, and I am still exploring what kind of path I want to take next.
- L1952: Research
- L1958: I am currently researching social simulation with large language models (LLMs).
- L1982: Interests
- L1988: My hobbies include film photography and collecting medals from various countries.
- L2012: Contact
- L2033: GitHub
- L2035: github.com/pifazuoren
- L2036: Open
- L2050: Email
- L2052: lalegebo@gmail.com
- L2053: Mail
- L2057: QR Contact
- L2075: WeChat
- L2077: QR Contact
- L2123: Rednote
- L2125: QR Contact
- L2177: Desk Notes
- L2200: Archive
- L2202: Open

## 许可与依赖边界

| 资源 | 已知状态 | Phase 0 / 1 处理 |
|---|---|---|
| 旧站 HTML/CSS/JS、3 张用户已有图片 | 目录中没有 LICENSE / attribution；作为用户要求保留的既有资料保存，不能声称可对外开源再授权 | 保留原文件与 hash；新机身不复制旧 CSS |
| Google Fonts：IBM Plex Mono、Instrument Sans、Silkscreen、VT323 | 旧站远程引用 Google Fonts，无 vendored 字体文件和许可文本；此审计未逐字体联网核对版本 | 新 Phase 1 使用系统字体即可，避免新引入；若后续自托管需逐字体记录官方许可 |
| 内联 pixel-icon-* 和 classic-apple 路径 | 旧站未写明图标/Apple path 来源，Apple 标志为其商标 | 不把现有未说明路径宣称原创；新硬件标记需单独 provenance，品牌只作历史设备识别 |
| aritang.github.io/archives/ | 博客正文注明视觉节奏参考；没有源码/素材复用许可记录 | 保留说明和原链接；不据此复制代码 |
| JS/CSS 第三方库 | 无包管理器、无外部 JS library、无运行时 3D；仅浏览器原生代码 | React/Vite/TS 的新依赖许可另在重构目录记录 |
| GE97 | 旧副本没有 GE97 URL 或授权信息 | 仅交互观察；不能从旧站无记录推定其源码/美术可复用 |

## 迁移与回滚建议

1. 先在真正 Git 仓库建独立分支并记录基线 commit；不要把这个无历史副本 git init 充当历史。
2. 将此副本全部 15 文件按原始字节保留；index.html 若将来替换，应在 legacy/ 保存可运行副本并维护路径。
3. Phase 1 只交付机身与静态灰屏/网格；此资料清单并不授权实现 Finder、内容应用或部署。
4. 原有 `?open=about,research,interests,contact,blog,notes,wechat,rednote` URL 行为已记录，后续迁移时决定兼容映射。
5. 所有本地 href/src 均存在或是 inline SVG/内容锚点；完整列表为 JSON 中 pages[].links。未联网验证外部目标当前可用性。

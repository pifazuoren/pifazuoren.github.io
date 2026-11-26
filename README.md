# 孙翌 · Macintosh 128K 个人主页

1984 Macintosh 128K 正面 SVG 机身，搭配独立实现的 System 1 风格 DOM Finder。用户已确认机身外观；主页仅显示电脑和无文字的放大图标，所有个人内容放在屏幕内。

## 本地运行

需要 Node 20.19+ 或 22.12+。

```sh
npm ci
npm run dev
```

- 主页：<http://127.0.0.1:5173/>
- 独立 512×342 Finder 开发页面：<http://127.0.0.1:5173/dev/finder>（开发/本地预览路径，不是 GitHub Pages 已发布路由）
- 原机照片对照：<http://127.0.0.1:5173/review.html>
- 完整原站：<http://127.0.0.1:5173/legacy/index.html>

## 操作

- 打开首页先看到整台 Macintosh。单击软盘（触屏轻点，键盘按 Enter）会打开六项资料，同时将机身和 CRT 拉近。启用系统「减少动态效果」时直接显示近景。
- Photography 按卷整理个人扫描。Projects 展示本站的机身和摄影档案设计。Desk Notes 在原窗口中打开短文，每篇文章另有可分享的独立阅读页。
- 在 Finder 的 Special 菜单点 Play Gymnopédie No. 1，可以听萨蒂《第一号裸体舞曲》。首次点播放才加载音乐，同一菜单可暂停或继续。翻阅照片、切换窗口和缩放机身时，曲目持续播放。[录音署名与许可](public/audio/credits.html)
- 拖动标题栏、点击窗口激活置顶、点左上角小框关闭。标题栏聚焦后可用方向键移动，Shift 加速。
- 近景支持滚轮、触控板或手指上下滑动：向下浏览软驱和底座，向上回到 CRT。指针或手指位于长文上时优先滚动文章。
- 在近景点右上角 × 或按 Esc 回到整机。整机右下角和近景右上角的四向箭头均可进入专注模式。窗口状态、位置、选中项与阅读进度在切换时保留。
- 菜单支持方向键与 Esc；未实现的历史命令为禁用状态。View 的图标/按名称视图只在 Macintosh 窗口活动时可用。
- 旧 `?open=about,research,interests,contact,blog,notes,wechat,rednote` 参数直接打开新 Finder 内对应内容。

## 胶卷档案

Macintosh → Photography 打开 Film Archive。左栏按卷显示真实彩色胶片包装，点选后右栏展示卷资料、带齿孔的黑白底片索引与手记。点任意一帧可在 CRT 外观看原色图、缩放与翻页，Esc 回到点入的位置。正式目录为空时，左侧可浏览包装型号，页面标明零卷、零照片。

默认的大格索引可切换为 Compact 紧凑索引。卷标题旁的链接图标复制整卷地址（窄屏时在工具栏张数旁），原色看图器右上角的链接图标复制当前照片地址。复制的链接按卷和照片的固定 ID 定位，改名和重新排序后仍可使用。

正式预览使用 `npm run build` 和 `npm run preview`，端口 4173。另开演示预览可运行 `npm run film:demo` 和 `npm run film:demo:preview`，端口 4174。两份构建使用同一个 Finder，演示卷来自 13 张原创插画。

- [新增一卷照片](docs/FILM_ARCHIVE.md)
- [导入胶片包装、型号匹配与来源](docs/film-covers/README.md)
- [Photography 视觉验收与运行截图](docs/FILM_DESIGN_REVIEW.md)
- [P0 源码核查与验证](docs/FILM_ARCHIVE_REVIEW.md)

## 验证

```sh
node scripts/dependency-licenses.mjs
npm run build
npm run verify:preservation
npm run preview
node scripts/finder-qa.mjs
node scripts/music-qa.mjs
node --test scripts/reading-pages.test.mjs
node scripts/reading-qa.mjs
```

浏览器脚本使用本机 Google Chrome；可通过 `CHROME_PATH` 指定 Chromium 可执行文件、`QA_URL` 指定预览地址。默认预览端口 4173，不自动下载浏览器。当前交互验收产物在 `docs/qa/finder/`；`docs/qa/` 顶层保存 Phase 1 历史截图。旧 `scripts/browser-qa.mjs` 用于 Phase 1 提交的校准页，不适用于已删除外部文字/网格按钮的新首页。

## 实现

- `public/hardware/macintosh-128k.svg` / `scripts/draw-hardware.mjs`：已通过人工外观验收的独立 SVG，无运行时 3D。
- `src/hardware/geometry.json`：机身、玻璃路径与光栅装配坐标。机身 480×680，宽高 9.6/13.6；有效光栅逻辑 512×342。
- `MacintoshHardware` / `CRTViewport`：同一装配坐标、ResizeObserver 等比缩放；放大模式保留同一 Finder 子树。
- `src/finder/`：原创单色图标、菜单、图标打开及有边界的窗口状态。鼠标位移换算为逻辑坐标。
- `src/content/` / `src/apps/`：原站真实资料、原图与外链。
- `useReadingProgress`：手机放大采用可读字号，布局变化后保留长文阅读进度。

## 原站与历史

原下载文件夹没有 `.git`，因此完整克隆 `https://github.com/pifazuoren/pifazuoren.github.io.git`，保留全部 16 个原有提交。下载副本的 15 个文件与远程基线逐字节相同，证据在 `docs/audit/local-vs-remote.json`；原下载目录未改动。

- 分支：`redesign/macintosh-128k-2d`
- 原站基线：`720083ec8c703c7b6b3bb90101974a982a3b298a`
- 原站回滚标签：`archive/pre-macintosh-128k-2d-2026-11-17`
- 已验收机身提交：`f7df579`
- 完整原文件：`public/legacy/`，全部 SHA256 保留。
- `/blog.html` 和现有文章地址使用新版阅读样式，Home 回到 Macintosh 主页。构建将原始文件逐字节保存在 `/legacy/original/`，旧主页仍可通过 `/legacy/index.html` 访问。

在这台 Mac 上，双击项目根目录的 **发布主页.command** 即可发布当前已提交的版本。首次运行会通过 Homebrew 安装 GitHub CLI（如尚未安装），并提示在浏览器中授权仓库账号。脚本将当前提交快进推送到 GitHub 的 `main`，配置 Pages 来源，等待部署成功后打开 <https://pifazuoren.github.io/>。

之后每次推送到 `main`，GitHub Actions 都会按锁文件安装依赖、构建并校验旧站文件，然后发布 `dist/`。在 GitHub 的 Actions → Deploy GitHub Pages 也可以重新发布。构建采用根路径 `base: '/'`，并保留原站图片、博客与许可文件。Photography 发布优化后的包装图和已选为公开的胶片派生图；原始胶片扫描保存在本地。

工作区保存后可用 `git switch main` 查看原站；回到当前实现用 `git switch redesign/macintosh-128k-2d`。机身历史版可在 `f7df579` 查看，不需要重写历史或 force-push。

## 来源与审计

- `docs/PHASE_2_3_REVIEW.md`：当前交付与浏览器验收。
- `docs/PHASE_1_REVIEW.md`：历史机身外观验收记录。
- `docs/audit/LEGACY_AUDIT.md`、`legacy-inventory.json`：原始资料、全外链与字节清单。
- `docs/references/research.md`：原机照片与尺寸依据。
- `THIRD_PARTY_NOTICES.md`、`public/licenses/runtime.txt`：素材、商标、字体与软件许可。

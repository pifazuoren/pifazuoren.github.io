# Film Archive P0 验收

核查与测试日期为 2026-11-24。本地分支 `redesign/macintosh-128k-2d`，起始提交 `5ce495a`。开始改动时工作树干净，原构建和旧站 SHA256 检查均通过。[源码接入清单](superpowers/plans/2026-11-24-film-archive.md)

## 本次改动

| 位置 | 职责 |
| --- | --- |
| `src/finder/FinderDesktop.tsx`、`src/App.tsx`、`src/apps/PersonalContent.tsx` | 从既有 Photography 窗口加载相册，沿用已有的图标、菜单和窗口状态，将机身视图传给观片台生命周期。 |
| `src/film/FilmArchive.tsx`、`presentation.ts`、`film.css` | 正式空态、软盘目录、点阵封面、卷手记与选片网格。按稳定 ID 追踪入口，保存 Finder 正文的滚动位置。界面文案沿用现有个人内容的英文。 |
| `src/film/FilmViewer.tsx` | 单个 YARL 3.33.1 + Zoom 实例用 body portal 显示原色图。只预载紧邻照片，滚动说明独立，有限翻页；关闭后同卷复位，窗口关闭或切换机身视图也会清理弹层。 |
| `src/film/catalog.ts`、`scripts/film/schema.mjs` | 依据构建模式验证正式与演示数据、日期、ID 及资源路径。同一套字段规则用于浏览器、导入与构建校验。 |
| `scripts/film-import.mjs`、`scripts/film-validate.mjs`、`scripts/film/` | sharp 0.34.5 旋正、转换至 sRGB、等比生成 WebP。image-q 4.0.0 将专用缩略图映射到黑白色盘并作 Atkinson 抖动。导入在私有临时目录先校验，写图片后替换公开清单。 |
| `dev/film-source/`、`public/film/catalog.json`、`vite.config.ts` | 正式目录当前为零卷。独立演示含 2 卷、13 张插画、50 个派生文件。两个构建共享界面，各自只复制对应资源。 |
| `package.json`、锁文件、`scripts/preserve-legacy.mjs`、许可清单 | 增加导入、校验、测试及演示命令。只有看图组件随 Photography 延迟加载；两个处理库仅在 Node 使用。两份预览都保留旧 URL 与运行时许可。 |
| `scripts/film-qa.mjs`、`scripts/finder-qa.mjs` | 真实 Chrome 验收相册，现有 Finder 回归支持将新输出指定到临时目录，历史证据可继续查阅。 |

## 数据、构建和旧站

| 实际执行 | 结果 |
| --- | --- |
| `npm run film:test` | Node 共 9 项通过，覆盖 D01–D08。使用真实编码的测试图，包含 EXIF 方向 6、解码后的黑白两色、保留彩色、实际响应式宽度、混合草稿、同名文件、越界路径、坏图、撤片、文本编辑缓存和极窄画幅。 |
| `npm run film:demo`（重复运行） | 正式与演示导入使用相同图像程序。第二次复用全部 13 张，写入 0 张新派生图，清单内容相同。 |
| `npm run build`、`npm run verify:preservation` | 类型检查、正式清单校验、生产构建通过。15 个存档文件和 13 个旧 URL 共 56 项字节比对通过。 |
| 在独立临时目录执行 `npm ci`、`npm run build`、`npm run verify:preservation` | 去掉 private-film、dev、缓存和 node_modules 后从锁文件重新安装，正式构建与全部 56 项比对通过。本机使用 Node 25.8.2；现有 Pages 工作流设定为 Node 22。 |
| `node scripts/dependency-licenses.mjs` | 从包及锁文件生成许可记录，四个浏览器运行时依赖的完整许可随站点分发。 |
| `FINDER_QA_OUT=/tmp/macintosh-film-p0-finder node scripts/finder-qa.mjs` | 真实 Chrome 158，25 项 Finder 回归通过，覆盖磁盘、菜单、拖动、旧查询、触屏、缩放和原有阅读位置。历史证据目录保持可查。 |

## 浏览器验收

在两份 Vite 构建预览同时运行时执行 `node scripts/film-qa.mjs`。正式页直接读取空清单；演示页直接读取独立清单与 50 个图像文件。Chrome 158.0.8127.37 通过 32 项检查，留下 24 张截图，无预期外的失败请求或阻断控制台错误。以下宽度均检查了正式与演示的整机、近景、专注三种模式。

| 浏览器尺寸 | 实际截图 |
| --- | --- |
| 1440 × 900 | [正式空态](qa/film/production-1440-overview.png) · [卷目录](qa/film/catalog-1440.png) · [选片索引](qa/film/demo-1440-focus.png) · [原色观片](qa/film/viewer-1440.png) |
| 390 × 844 | [近景选片](qa/film/demo-390-close-up.png) · [观片台](qa/film/viewer-390.png) · [触屏缩放和平移](qa/film/mobile-zoom-pan.png) |
| 320 × 640 | [整机](qa/film/demo-320-overview.png) · [首屏选片](qa/film/demo-320-focus.png) · [观片台](qa/film/viewer-320.png) |

- A01–A04。从原软盘进入 Photography、打开一卷、点画面、翻页，关闭后回到原卷、原滚动位置和最初的缩略图焦点。检查首末张和单张卷的禁用状态。Escape 只关闭最上层观片台。
- A05–A07。检查其他窗口与菜单快捷键、标题栏拖动、触屏滑动、放大及平移、下一张恢复适配。模拟外部关闭所属窗口及切换显示模式，检查焦点、背景失活与滚动锁清理。重新打开窗口会取得最新清单，已撤卷时返回目录。
- A08–A09。在 Chrome 中解码并对比彩色与点阵像素、核对图像的实际尺寸与路径，确认原色画面在 CRT 之外。抽查横幅、竖幅、全景、长说明独立滚动、窄屏实际触控高度，以及未滚动时第一张缩略图的可见区域。
- A10。真实空态可打开和关闭。对清单、缩略图与彩色图请求分别注入失败，验证占位、重试、关闭与刷新后撤卷的恢复路径。预期注入的错误和其他网络错误分开记录。

[完整浏览器报告](qa/film/browser-report.json) · [中段选片](qa/film/contact-sheet-midroll.png) · [竖幅](qa/film/orientation-outer-buoy.png) · [全景](qa/film/orientation-across-the-inlet.png) · [缺图重试](qa/film/color-failure-390.png)

## 验证边界

正式站点的 Photography 能打开空目录。所有含画面的示例和浏览器验证使用标记清楚的原创插画或受控测试图。首卷真实扫描的肤色、颗粒、曝光和 ICC 转换观感需与用户认可的源文件对照。桌面及手机宽度均在本机 Chrome 中测量，移动触控使用浏览器设备模拟。线上发布需由本次版本的发布操作触发。

[如何新增一卷照片](FILM_ARCHIVE.md)

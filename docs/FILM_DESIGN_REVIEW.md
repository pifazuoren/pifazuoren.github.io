# Photography · Macintosh Film Archive 视觉验收

2026 年 11 月 25 日，在现有 Finder 的 Photography 窗口内完成。打开整机、点 Macintosh 进入近景、再打开 Photography 即可体验。

[本机正式目录](http://127.0.0.1:4173/?open=photography) · [本机演示卷](http://127.0.0.1:4174/?open=photography)

## 实际运行截图

![Chrome 内的 Photography 近景，左侧为真实包装，右侧为两行底片和横线手记](qa/film-design/reference-close-up-frame.png)

桌面近景来自 1440 × 1086 的 Chrome 窗口，图中截取了 CRT 和周围机身。可打开 [完整未裁切截图](qa/film-design/reference-close-up-full-1440x1086.png)。画面取自隔离的演示构建，包含两卷原创插画。正式目录有 38 款包装，等待第一卷个人扫描。

| 浏览器 viewport | 可查看的状态 |
| --- | --- |
| 1440 × 900 | [正式包装目录](qa/film-design/production-1440-close-up.png) · [演示卷近景](qa/film-design/demo-1440-close-up.png) · [专注模式](qa/film-design/demo-1440-focus.png) · [原色大图](qa/film-design/viewer-1440.png) |
| 390 × 844 | [包装选择](qa/film-design/production-stock-entry-390.png) · [底片近景](qa/film-design/demo-390-close-up.png) · [大图](qa/film-design/viewer-390.png) |
| 320 × 640 | [包装选择](qa/film-design/production-stock-entry-320.png) · [点选后的底片](qa/film-design/mobile-after-touch-320.png) · [大图](qa/film-design/viewer-320.png) |

## 与参考图的对照

- 左栏占布局宽度的 34%。胶卷包装整图等比缩放，选中行反白。左栏和详情栏各自使用带方形箭头和点阵滑轨的滚动条。手机窄屏用工具栏的文件夹按钮在列表和详情间切换。
- 右侧标题线下依次显示型号、已知的标称曝光数和拍摄日期。工具栏右上角单独显示本卷公开照片数。示例卷 #024 有 12 张公开插画，标称 36 张；源记录没有拍摄日期，日期栏随之省略。
- 本页截图记录了初版整版上下打孔的样式。现版 Contact Sheet 按行显示独立底片，每行各有上下两排齿孔，末行在最后一张照片处收尾。桌面演示卷呈两行六格。帧号取自源记录，保留跳号及 `12A` 等编号，缺号显示横线。独立生成的黑白点阵 PNG 使用亮度加权和 Atkinson 误差扩散，小尺寸按比例平滑采样以保留轮廓。
- 切换胶卷时，详情与手记读取当前记录。文档图标、横线和中英文多行正文共同组成 Notes。实际对照近景后压紧标题、帧号与下方间距，首屏可以完整读到手记首行。[手记阅读状态](qa/film-design/close-up-notes-reading.png)
- 原色观片台挂载在 CRT 外。点击、键盘翻页、触屏滑动及缩放复用现有查看器。关闭后将焦点交回最初打开的那一格，恢复该卷与左右栏的位置。手机选卷也检查了实际手指点击的命中区域。

## 本地素材与匹配

原目录有 38 张 720 × 720 JPEG。38 款型号全部识别，原始字节通过 SHA256 对照。已生成 38 张最长边 384 像素的 sRGB WebP，从 2,669,527 字节降为 417,088 字节。路径写入静态映射，普通构建读取仓库内的派生图。

| 目录 | 胶卷 | 匹配封面 | 公开画面 |
| --- | --- | --- | ---: |
| 正式 | 尚无个人拍摄记录 | 包装库可单独浏览 | 0 |
| 演示 | #024 Tide studies | Kodak Gold 200 | 12 |
| 演示 | #027 A sail in the inlet | Fujifilm Pro 400H | 1 |

未识别素材、缺失封面和歧义匹配均为 0。其余 36 款已有封面，目前没有卷记录引用。`cinestill-400t.jpg` 图内印有 **CineStill 400D**，映射按包装文字登记。原目录未附上游下载地址或再分发许可，仓库记录了用户提供这一来源、图内标记与权利状况。[逐图来源、尺寸与指纹](film-covers/source-audit.json) · [按卷匹配及未引用型号](film-covers/usage-report.json) · [随站声明](../public/licenses/film-stock-covers.txt)

## 验证结果

| 检查 | 结果 |
| --- | --- |
| 正式与演示构建 | `npm run build` 和 `npm run film:demo` 通过，演示构建含 13 张原创插画。另在没有原始封面目录、私有扫描和演示目录的临时副本完成正式构建。 |
| 图片及数据 | `npm run film:test` 通过 14 项。38 张生产 WebP 和 38 张本地 JPEG 的指纹与逐图审计一致。 |
| Photography | Chrome 158 的 38 项检查通过，覆盖三种 viewport 下正式版及演示版的整机、近景、专注视图。逐图检查封面请求、型号、路径及尺寸，检查缩略图黑白像素、原色画面、横竖幅、全景、手势、键盘、失败重试及两栏滚动。 |
| 位置恢复 | 独立长列表测试里，打开大图前左栏和右栏分别滚动了 216 和 106 个逻辑像素。翻页再关闭后分别回到 216 和 106，焦点回到入口帧。 |
| Finder 与原站 | Finder 的 25 项检查通过。15 个原站文件及 13 个旧 URL 通过 56 次字节比对。 |

设备宽度与触摸事件在真实 Chrome 中模拟。彩色与黑白对照目前使用演示插画。个人扫描的显色效果须等第一卷真实素材导入后才能比对。[Photography 浏览器报告](qa/film-design/browser-report.json) · [Finder 回归报告](qa/film-design/finder-regression.json)

## 修改文件清单

| 用途 | 文件 |
| --- | --- |
| 胶卷列表、底片、Notes 与观片台 | `src/film/FilmArchive.tsx`、`src/film/FilmViewer.tsx`、`src/film/film.css`、`src/film/catalog.ts`、`src/film/presentation.ts` |
| 窗口尺寸、滚动和阅读位置 | `src/finder/FinderDesktop.tsx`、`src/finder/finder.css`、`src/finder/windowState.ts`、`src/hooks/useReadingProgress.ts` |
| 运行时封面查询与资源 | `src/film/stockCovers.ts`、`src/film/stock-covers.generated.json`、`public/film-stock-covers/*.webp`（38 个确切文件名列在逐图来源报告的 `output.path` 中） |
| 封面导入与校验 | `scripts/film-covers-import.mjs`、`scripts/film-covers-validate.mjs`、`scripts/film-covers-report.mjs`；`scripts/film-covers/` 下的 `definitions.mjs`、`discovery.mjs`、`match.mjs`、`match.d.mts`、`pipeline.mjs`、`visual-review.json`、`film-covers.test.mjs` |
| 照片导入与浏览器验收 | `scripts/film-import.mjs`、`scripts/film/images.mjs`、`scripts/film/schema.mjs`、`scripts/film/film.test.mjs`、`scripts/film-qa.mjs`、`dev/film-source/rolls.json`、`package.json` |
| 维护、许可与验收记录 | `README.md`、`THIRD_PARTY_NOTICES.md`、`public/licenses/film-stock-covers.txt`、`docs/FILM_ARCHIVE.md`、本文件、`docs/film-covers/{README.md,source-audit.json,usage-report.json}`、`docs/qa/film-design/` 下的截图和报告 |

## 新增封面

1. 将来源明确的单张 JPEG、PNG 或 WebP 放入仓库旁的 `film-covers/`。例如 `ilford-hp5-400.jpg`。如有来源或授权说明，一同保存。
2. 在仓库根目录运行 `npm run film:covers:import`，查看 `docs/film-covers/usage-report.json`。常规品牌及型号通过文件名识别，需要纠错或补别名时编辑 `scripts/film-covers/definitions.mjs` 后重新导入。
3. 为胶卷记录填写 `film.stock`。同款胶片的每次拍摄使用独立卷 ID，并分别保存卷号、手记和照片。运行 `npm run film:import` 会自动刷新引用报告。
4. 运行 `npm run build`，检查正式预览。提交更新的 WebP、映射、来源审计及引用报告，随原有 Pages 流程发布。[详细封面导入说明](film-covers/README.md) · [添加个人扫描](FILM_ARCHIVE.md)

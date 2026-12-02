# 如何新增一卷照片

在项目根目录运行以下命令。首次安装用 `npm ci`，与现有主页共用 Node 环境。发布后访客从 Macintosh → Photography 进入胶卷目录。

## 1. 准备本地扫描

默认编辑文件是 `private-film/rolls.json`。将扫描放到同目录的子文件夹，例如 `private-film/scans/first-roll/scan-001.tif`。原文件只读。整个 `private-film/` 和图片缓存 `.cache/film/` 由 Git 忽略。也可把原片与清单保存在仓库外，导入时使用 `npm run film:import -- --source "/实际路径/rolls.json"`。扫描路径相对清单，不可指向上级目录或通过符号链接越界。

最小源清单如下。将示例标题和 alt 改成这卷的内容，并将 file 对准自己的文件。

```json
{
  "schemaVersion": 1,
  "rolls": [{
    "id": "first-roll",
    "title": "第一卷",
    "publication": "published",
    "provenance": "user-film",
    "photos": [{
      "id": "first-roll-01",
      "order": 10,
      "file": "scans/first-roll/scan-001.tif",
      "publication": "published",
      "alt": "填写这张照片中实际可见的内容"
    }]
  }]
}
```

## 2. 填写资料、选片和排序

- 可给每个卷条目加 `"archiveNo":"024"`。相同型号可以拍多卷，每次使用独立的卷 ID 与档案编号。实际发生的拍摄日期写入 `shootingPeriod`。
- 例如 `"film":{"stock":"Kodak Gold 200","exposures":36}`。stock 在包装库中查找，exposures 表示标称张数；右上角的照片数从公开选片计算。未知的张数或日期留空。没有对应包装时，列表显示通用胶卷图标。
- 新的包装图与胶片扫描分开维护，见[封面导入与映射](film-covers/README.md)。

- 给卷与照片命名稳定的 ID，只用字母、数字、下划线和连字符，以字母或数字开头，最多 80 字符。照片 ID 在所有卷中唯一。日后改卷名或顺序，保留已有 ID。
- 每卷的 `photos` 中用不同的非负整数 `order` 排序，例如 10、20、30。真实底片帧号填字符串 `"frameNo": "12A"`，保留前导零和跳号。来源扫描文件的序号另填可选字符串 `"scanNo": "0038"`，不把扫描序号当作真实底片帧号，也不从文件名自动推断。两者都有时优先显示 Frame；只有 scanNo 时底片格显示 `S0038`，悬停提示、可访问名称与原色大图显示 `Scan 0038`。两者都缺省时底片格显示横线，大图仍显示 `Photo n` 浏览序号。
- 可在卷上填 `camera`、`lens`、`places`（字符串数组）、`note`（完整手记），以及 `"film": {"stock":"胶片名称","boxIso":400,"exposureIndex":200}`。盒标感光度和实际曝光指数按已知信息各自填写；缺省的项目在界面隐藏。
- 卷上可写 `"shootingPeriod": {"start":{"value":"2026-10","precision":"month"},"end":{"value":"2026-11","precision":"month"}}`，或只填 `{"label":"十月底到十一月初"}`。年、月、日的日期精度分别用 year、month、day。照片上的 `shotAt` 为拍摄日期，`scannedAt` 只作本地扫描记录，两者格式相同。可在照片上填 `title` 和 `caption`。
- 用户标注的冲扫日期填在卷级 `labDate`，例如 `"labDate":"2026-11-03"`；年份未知时用 `"labDate":"11-03"`，不补猜年份。只接受有效的 `YYYY-MM-DD` 或 `MM-DD`（未知年份可填 `02-29`），按原值公开显示为“冲扫 …”。它独立于拍摄日期和照片级 `scannedAt`；后者仍不公开。
- 卷和照片都标记 `published` 才会公开。暂存用 `draft`。某卷没有公开照片时自动从目录排除。卷上可写 `"coverPhotoId": "first-roll-01"` 选择一张本卷公开照片作为卷的代表照片，默认采用顺序中的第一张。
- 以上可选信息一概按实填写。公开清单只输出允许的字段，原始路径、扫描时间、草稿文字和扫描图像的 EXIF／GPS 不随网页图发布。

## 3. 导入、预览、发布

```sh
npm run film:import
npm run film:validate
npm run build
npm run verify:preservation
npm run preview
```

打开 [正式预览](http://127.0.0.1:4173/?open=photography)，检查包装型号、帧号、方向、色彩、手记与照片说明。导入生成 `public/film/catalog.json` 与 `public/film/generated/`。导入同时刷新 `docs/film-covers/usage-report.json`。确认后将公开清单、派生图和引用报告的变化一并提交，使用已有 Pages 发布流程。在这台 Mac 可双击仓库根的「发布主页.command」发布已提交版本。GitHub Actions 仅校验和构建公开结果。

改文字或顺序后重新导入。缓存按源图内容、转换参数和编码器版本工作；相同输入复用图片。换片时覆盖本地扫描或修改 file，保留对应的照片 ID，然后重新导入。撤片时将其设为 draft 或从清单移除；如该片为封面，先移除或更新 coverPhotoId。重新导入会清理不再引用的模块派生图，保留原始扫描、无关资料和 Git 历史。过去提交或别人已经保存的副本仍可取得旧文件。

## 4. 遇到问题

- **缺图、坏图、重复 ID 或顺序、无效日期、封面指向草稿**。按错误里的卷 ID、照片 ID 和字段更正源清单再导入。输入与图像处理失败时上一份有效清单保留。
- **方向或颜色异常**。导入按 EXIF 方向旋正，输出嵌有 sRGB ICC 的 WebP 和另行生成的固定黑白点阵 PNG。检查扫描文件中的方向标签和色彩配置；标签或色彩空间错误时，保留原始扫描，另存正确的输入文件后重新导入。真实扫描请以校色后的原图对照抽查。
- **发布校验报告多余文件**。检查 `public/film/`，把误放的原片、私人清单等移回私有目录。校验器报告意外文件，用户可自行确认归属后处理。
- **上次导入意外中断**。先确认没有正在运行的导入进程，再按报错移除对应空的 `import.lock` 目录；重新运行相同命令。可重建的缓存位于 `.cache/film/`。
- **批量或特殊扫描**。每个文件对应一张画面。多页 TIFF 或动图先在本地导出所选单帧。建议使用有正确方向与 ICC 描述的 TIFF、JPEG 或 PNG。

## 5. 无真实照片时预览完整流程

```sh
npm run film:demo
npm run film:demo:preview
```

打开 [演示预览](http://127.0.0.1:4174/?open=photography)。两卷都标记为演示插画，无个人拍摄资料。示例源与生成程序在 `dev/film-source/`，转换结果在 `dev/film-public/`，演示构建写入 `dist-film-demo/`。当前 Pages 只上传正式的 `dist/`。

数据回归运行 `npm run film:test`。在正式和演示预览都运行时，`npm run film:qa` 会启动本机 Chrome 并将截图和报告写入 `docs/qa/film-design/`。若 Chrome 装在其他位置，可设置 `CHROME_PATH`。

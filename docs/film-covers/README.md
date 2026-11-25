# 胶片包装封面素材

用户提供 `film-covers/` 并授权用于本个人主页。原目录只读，未复制原始 JPEG 到仓库；正式资源仅包含优化后的包装图。这些图用于识别胶片类型，不代表用户拍摄过每款胶片，也不作为摄影作品。

## 已核查来源与权利

- 原目录共 38 个 JPEG，全部 720×720、sRGB、附 ICC；总计 2,669,527 字节。
- 已实际查看全部 38 张图的带文件名接触表。初始视觉核查 hash 固定记录在 `scripts/film-covers/visual-review.json`；后续换图不会沿用“已看过”的标记。
- 未附 README、LICENSE、原始下载地址或作者授权文件；未发现仅限本地、不得分发等附带条件。EXIF/IPTC 为 Photoshop 版本与日期，不能作为许可证明。
- 使用依据是用户本次提供素材并授权接入其网站；这里没有将素材宣布为公有领域、开源素材，或授予其他用途的再分发许可。品牌、商标和包装图的权利仍由相应权利人持有。
- Crystal 系列可见 `BY YUE FILMS` 字样，记录为图内观察信息，未据此断定上游著作权人。
- `cinestill-400t.jpg` 图内明确写 **400D**：映射纠正为 `CineStill 400D`，未把不存在于本图的 `400T` 加为别名。
- 原图以及所有派生图的 SHA256、尺寸、字节、元数据摘要和处理版本保存在 `source-audit.json`。原始文件的元数据和字节均不修改。

新增 README／许可／来源附档会自动记录文件名、SHA256 和完整正文，不要求维护人工许可 hash。明确写出的仅限本地、禁止分发条件会排除适用图片：目录内的说明覆盖该目录及子目录；`图片.jpg.license.txt`（也支持 `rights`／`notice`）只约束同名图片；嵌入元数据中的条件只约束该图片。其他可用图片仍正常导入，排除原因列入报告。普通来源说明不会阻止导入；文字检测仅识别明确限制，不能替代对复杂许可条款的阅读。

## 文件与命令

```text
../film-covers/                        用户提供的只读原素材（仓库之外）
scripts/film-covers/definitions.mjs    人工校正、准确别名、初始排序及来源政策
scripts/film-covers/discovery.mjs      递归发现、文件名识别、重复与限制范围检查
scripts/film-covers/match.mjs          前端与导入共用的精确别名标准化
src/film/stock-covers.generated.json   生成的封面映射，不含本机绝对路径
src/film/stockCovers.ts                UI 查询 API
public/film-stock-covers/*.webp        独立包装资源，不混入摄影照片目录
docs/film-covers/source-audit.json     来源、权利现状和处理证据
docs/film-covers/usage-report.json     缺失、歧义、重复、限制及按卷引用清单
```

```bash
node scripts/film-covers-import.mjs
node scripts/film-covers-import.mjs --source /absolute/path/to/film-covers
FILM_COVERS_SOURCE=/absolute/path/to/film-covers node scripts/film-covers-import.mjs
node scripts/film-covers-validate.mjs
node scripts/film-covers-report.mjs
node --test scripts/film-covers/film-covers.test.mjs
```

默认读取仓库旁边的 `../film-covers/`；可用 `--source` 或 `FILM_COVERS_SOURCE` 指定其他目录，相对环境变量路径以仓库为基准。普通构建、封面校验和引用报告刷新不需要访问原目录。仅需重新导入封面时运行第一条；文件没有变化时复用已生成资源，图片和清单不作无意义重写。源文件更新、处理参数或 Sharp/libvips 版本变化会改变派生文件名；导入成功后只删除本模块命名且不再引用的旧 WebP，不删除其他网站资源。

转换采用 autoOrient、整图等比缩小至最长边 384、禁止放大、sRGB ICC、WebP quality 88。清除 EXIF／XMP／IPTC，不裁切包装、不添加艺术滤镜。初始 38 张输出共 417,088 字节，比源图减少约 84.4%。

## 查询与维护

```ts
import { getFilmStockCover, filmStockCovers } from './stockCovers';
getFilmStockCover('Kodak Gold 200');
// { src, alt, stock }，src 已带站点 BASE_URL
getFilmStockCover('Unknown film');
// undefined，UI 使用通用包装占位，不猜测品牌
```

`filmStockCovers` 为可用包装目录：Gold 200、Portra 400、Ektar 100、Pro 400H、800T、Fomapan 400 优先排在前六（仅列出仍有可用素材的型号），其余人工条目按定义顺序，自动识别条目按名称排序。输入采用 NFKC、大小写与分隔符标准化，然后只匹配完整型号或明确别名；不会用 `400` 这样的 ISO 数字、子串或近似名称猜一张包装图。

导入器递归读取 `.jpg`、`.jpeg`、`.png`、`.webp`。新增 `ilford-hp5-400.png`、`adox-cms-20-ii.jpg` 或 `ilford/fp4-125.webp` 这样的明确品牌—型号文件名可直接加入目录后重新导入，不需要逐条扩充初始 38 款清单；未知品牌要求明确的品牌—型号—ISO 结构，并标记为文件名推断、未经独立核实。识别依据仅是用户提供的名称，不生成不存在的包装、拍摄经历或上游许可。隐藏文件、非图片和符号链接不导入；普通说明文本另外记录。

人工 `definitions.mjs` 优先，保留 CineStill 400D 等纠错与中文／旧称别名；可继续添加人工条目处理不适合自动识别的名称。`scan-001.jpg`、只有品牌加 ISO、无法明确识别的文件会跳过并说明原因。指向同一型号的字节相同文件只导入一份；内容不同的同型号图全部列为冲突，不任意选择。处理时移走不用的副本，或为实际不同的型号补准确命名／人工定义。人工配置本身的重复 ID、别名歧义仍作为配置错误报告。

移走某张原图后重新导入，会从可用库中移除对应封面及旧派生文件；人工清单中缺少的文件列入 `missingSourceFiles`，其他图片继续导入。全部移走也会生成合法的空库；查询未知或已移除型号返回 `undefined`，界面使用默认图标，构建不会因空库失败。源目录不存在、图片损坏等读取／解码错误仍保留上次输出并报错，避免把暂时不可读误判为用户删除素材。

`usage-report.json` 同时检查正式和独立示例清单的 `film.stock`。正式胶卷和演示卷的导入命令均自动刷新引用关系。`matchedRolls` 逐卷列出目录类型、卷 ID、胶片型号和封面 ID。若只需重新生成报告，运行 `node scripts/film-covers-report.mjs`，无需访问原图。`unusedByRollMetadata` 仅表示未被已归档胶卷引用；包装目录本身可以展示这些封面。示例卷使用 Gold 200 和 Pro 400H。对于源记录只给出片号的 5294，保留型号原文，按明确的片号别名匹配库中的 Crystal 100D / 5294 包装。每次导入后的引用数量见报告。

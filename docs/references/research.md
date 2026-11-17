# Macintosh 128K 实物与许可研究

核查日期：2026-11-17。范围：Phase 0–1 机身外观；未研究或复制 GE97 的实现代码，未引入模型、ROM 或系统美术。

## 实际看过的参考图

| 来源 | 实物视角与用途 | 许可与使用决定 |
| --- | --- | --- |
| [iFixit 引用的 Sailko 原图](https://commons.wikimedia.org/wiki/File:Computer_macintosh_128k,_1984_(all_about_Apple_onlus).jpg) | 2016 年展览实拍，较正面但明显俯拍，顶部可见。用于圆角、CRT 四面斜坡、软驱局部及塑料高光。不能直接以投影宽高推断机身物理比例。 | Sailko，CC BY 3.0；署名、链接并注明改变。原图已经由主执行者获取。 |
| [Westport Tech Museum](https://www.westporttechmuseum.com/products/apple-compact-macintosh-line-1984-1995) | 查看了展厅原照 `Macintosh_e4e46d82-8644-4628-8b0e-067d3c687b18.jpg`：右侧的 128K 位于 ImageWriter 上方，左侧另有一台较晚的紧凑 Mac。用于排除“前面板通风栅”混型，确认小徽标及软驱位置。 | 页面未声明照片开放许可；只观察，不复制进仓库或网站。页面说明部分实物照片用 Gemini 换纯灰背景，新主图文件也含 `Gemini_Generated_Image`；不能把它当作未处理的几何证据。 |
| [Centre for Computing History，CH16643](https://www.computinghistory.org.uk/det/16643/Apple-Macintosh-128K/) | 实际查看前图 `product-91463.jpg` 与后图 `product-106436.jpg`。前图是较强的左前方俯拍：机壳侧面有厚度，CRT 下斜面亮，基座向后缩。后图确认提手是顶部凹入结构、通风口位于背上部，不是正面悬起的把手。 | 未查到照片开放许可；只观察，不复制进仓库或网站。文字载明 13.6×9.6×10.9 英寸、512×342、M0001/M0001P。 |
| [Bernard Gotfryd，January 1984](https://commons.wikimedia.org/wiki/File:Macintosh_128k_computer,_January_1984,_by_Bernard_Gotfryd_-_(cropped_to_remove_individual).jpg) | 原始年代照片，近正面、轻微俯视；现代扫描修复并裁掉人物。可清楚辨认后缩基座、右下键盘接口、玻璃与有效光栅的区别。优先用于对照表。 | Commons 标记 Public Domain，依据美国国会图书馆 Bernard Gotfryd collection 的 “no known copyright restrictions”。摄影 Bernard Gotfryd；TIFF 转 JPG 及修复 Cart；现有裁剪 Pittigrilli。本仓库文件未再改动。 |
| [Marco Mioli / All About Apple，Macintosh 128K fronte](https://commons.wikimedia.org/wiki/File:Macintosh_128K_fronte.jpg) | 左前方近正面实拍，仅 374×429 像素；可确认基座和键盘插孔、前框的平面转折。运行的系统画面不用于本项目，也不能证明出厂 System 1 外观。 | CC BY-SA 2.5 Italy；Commons 有 VRT 票据 #2010010310012264。照片完整保存用于研究。它有 All About Apple 水印；页面说明博物馆 logo 自身权利另行保留，不从图中提取或复用 logo，不推荐作为生产页面资源。 |

观察用的 Westport、Computing History 图片只缓存于系统临时目录；不属于交付仓库和网站内容。

另检查 [Museums Victoria HT 13385](https://collections.museumsvictoria.com.au/items/1223787)，页面明确主图 CC BY 4.0，可作为未来额外图源；本次图片下载返回 403，因此未将其计入实际视觉比较。该馆实测 247×300×346 mm，与 Apple 标称尺寸存在小差异；不据此覆盖用户指定的标称宽高约束。

## 比例校准建议

机身外包络先使用 [Apple 官方标称](https://support.apple.com/en-hk/112190)：宽高 = 9.6/13.6 = 0.705882。官方旧表格存在 `512×384` 一行，但同页 Notes 明确 `512×342`，且 CH16643 也支持后者；本项目逻辑屏幕采用 512×342。

下表是对 Gotfryd 照片**目测约束范围**，不是物理测绘结果。坐标原点在机身（包括后缩基座）外包络左上角，宽高各归一化为 1；透视、扫描与被键盘遮挡的底部使数值不确定，预计局部误差约 2–4 个百分点。用于发现严重移位，不建议给坐标强加毫米级精度。

| 部位 | 照片归一化范围 | 设计含义 |
| --- | --- | --- |
| 外 CRT 塑料凹框 | x ≈ .09–.92；y ≈ .09–.55 | 左右边框相对窄，上方保留塑料额头。凹框不是均匀黑边。 |
| CRT 玻璃 | x ≈ .12–.88；y ≈ .11–.53 | 宽约机身的四分之三；曲面玻璃四角比塑料开孔圆。 |
| 有效光栅 | 在玻璃内，四周有暗边 | 512×342 是有效显示区域；不可将全部玻璃硬压成这一比例。 |
| 软驱整体开槽 | x ≈ .47–.91；y ≈ .65–.72 | 开口右端更高、有较大的手指/弹出区域，最右小针孔；没有大号装饰滑块。 |
| 小彩虹徽标中心 | x ≈ .12；y ≈ .75 | 徽标小而低，嵌在方形浅凹位；没有 Macintosh 文本。 |
| 主前板下沿 | y ≈ .86–.88 | 前板下沿有窄倒角，下方基座向后缩；不能把机身画成平板矩形。 |
| 键盘接口中心 | x ≈ .83；y ≈ .93 | 位于后缩基座右侧；即使不画键盘，也可保留小暗开孔。 |

Sailko 图可确认四侧斜坡有方向性：上/侧面较暗，下斜面较亮；Gotfryd 的光线不同，说明不能把某张照片的绝对颜色当作 1984 原塑料的唯一标准。两张图均显示宽大下巴、窄高外轮廓和小徽标。照片中的变黄、展厅色温和老化强度不同；独立 SVG 选米灰色是合理的重建判断，应在验收中明示。

## 本次新增参考资产

1. `macintosh-128k-1984-gotfryd.jpg`：2530×2106；原图未修改。SHA-256 `21cb2df1030bec1161b7d29300e8217f4f9bd144f52a8b5f543f50f7396a1fe8`。建议署名：**Macintosh, January 1984 — Bernard Gotfryd / Library of Congress; restored by Cart, crop by Pittigrilli; no known copyright restrictions.** 如果验收页裁剪或标注，额外说明本项目的裁剪/标注。
2. `macintosh-128k-marco-mioli.jpg`：374×429；未修改。SHA-256 `4525d442ea4229927a6f762ee2597591e5f196d321a352fc79099fa0206ee702`。署名：**Marco Mioli / All About Apple Museum, CC BY-SA 2.5 Italy**；[许可](https://creativecommons.org/licenses/by-sa/2.5/it/deed.en)。保留完整水印，仅研究使用，不把水印作为站点 logo。后续如制作照片派生图，照片派生部分须保持相同或兼容许可。

## 实施计划独立审查

审查 `docs/superpowers/plans/2026-11-17-macintosh-phase-0-1.md`：范围、隔离分支、旧站保全、3 视口截图及人工关卡均覆盖要求，可以执行。

实施时应落实三个细节：

- 外包络标称比值与照片投影比值必须分开报告；不要为了追随俯拍图而横向拉宽。
- 区分玻璃开孔、有效显示矩形与塑料凹框。单一坐标契约可以同时记录三者，不必把三者强制成相同矩形。
- 基座不是简单的薄底线；Gotfryd 1984 照片的后缩基座及键盘接口有辨识价值。正视角无需画出无法看见的顶部提手或背部进气口。

这是外观审查建议，不是 Phase 1 人工验收通过；最终是否继续由用户确认。

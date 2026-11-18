# Clean homepage + Finder continuation

用户在 Phase 1 交付后明确反馈：“可以，不错，继续，可以把文字都删掉，我要一个干净的主页”。本轮将该要求落实为机身外无可见文字，个人资料保留于 CRT 内的 Finder。机身 SVG、生成源和几何配置与已验收提交 `f7df579` 保持相同。

## 已实现

- 首页只显示机身及无文字的放大图标，移除标题、说明、页眉页脚、标注、校准按钮和验收链接。
- 单棵、512×342 逻辑坐标的 DOM Finder：Macintosh 软盘、Trash、原创黑白图标、Apple/File/Edit/View/Special 菜单。
- 鼠标双击、键盘 Enter 与触摸单击打开；标题栏拖动/方向键移动；激活置顶、关闭及重新打开；窗口完整限制在屏幕边界内。
- 新窗口聚焦、关闭后回到可见窗口/桌面图标；取消过期的异步焦点请求，防止快速关开时后窗抢焦点。
- 机身和 Focus 模式保留同一桌面、窗口与内容节点，Esc 返回；手机 Focus 正文实际显示至少约12 CSS px，切换时恢复阅读进度。
- About、Research、Interests、联系方式/二维码、Desk Notes 的真实原文、图片及外链。Projects 0 items；Photography 0 photos，不把模板充作作品。
- 原 `?open=` 内容参数与 blog→notes 别名兼容；原站归档与原博客/图片 URL 继续保留。
- 不支持的历史命令原生禁用。桌面图标固定排布，因此 Clean Up 禁用；View 在活动软盘窗口内切换图标/名称列表。

## 浏览器验收

当前测试脚本：`scripts/finder-qa.mjs`。浏览器结果和截图：`docs/qa/finder/`。最终执行结果见 `browser-report.json`。

2026-11-18（Asia/Shanghai）最终检查通过：Chrome 157.0.8103.79 的 25 项交互检查全部通过（含软盘近景切换、原生纵向滚动和文章滚动），3 种视口均无控制台错误或失败资源；生产构建通过；56 项 SHA256 原站保留检查通过。手机 Notes 的底部和中段阅读位置均完成放大→机身→放大往返检查。截图尺寸与 SHA256 记录在 `docs/qa/finder/screenshots.json`。

打开首页显示整机。单击 Macintosh 后出现六项资料，整个前面板以 CRT 为中心平滑拉近。近景可用滚轮或手指滑到底座，再滑回屏幕。长文优先滚动窗口内容。按 Esc 或点 × 可返回整机，系统选择减少动态效果时立即切换。

浏览器检查覆盖 1440×900、1280×800、390×844 视口；机器/放大截图；实际窗口操作、菜单与键盘、缩放拖动及四边约束；焦点、同节点/状态/阅读保留；触摸开关窗口；旧参数；无控制台错误或失败资源。Mobile 是真实 Chromium 的触屏视口模拟，不是 iOS Safari 实机认证。

无声、无闪烁，尊重减少动态效果。系统外壳/内容使用真实 DOM，未使用 canvas 截图、iframe、ROM、GE97 源码或运行时3D。

## 保存与发布边界

`npm run build` 构建，`npm run verify:preservation` 核对全部旧资源。软件依赖未新增，完整 MIT notice 继续随 `dist/licenses/runtime.txt` 分发。原创像素图标的来源和 Apple 商标说明已加入 `THIRD_PARTY_NOTICES.md`。

工作仍位于独立重构分支；没有 push、merge 或部署。线上站点尚未替换。

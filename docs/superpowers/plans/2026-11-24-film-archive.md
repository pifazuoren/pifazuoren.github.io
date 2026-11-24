# Macintosh Film Archive P0 实施记录

目标是在原有 Photography 窗口浏览胶卷，关闭原色照片后回到点入的位置。正式资料使用用户选择公开的胶片扫描。基线提交为 `5ce495a`，已通过 `npm run build` 与 56 项旧站 SHA256 比对。

| 源码核查 | 接入与验证顺序 |
| --- | --- |
| `src/content/siteContent.ts` 注册 photography。FinderDesktop 根据同一 ID 处理图标、列表和旧链接。PersonalContent 原先显示 0 photos。 | 用 FilmArchive 替换原正文，用正式空清单验证原入口。 |
| `windowState.ts` 管理窗口位置、可见性和层级，FinderDesktop 保留已关闭窗口的 DOM。标题栏处理指针捕获，窗口正文负责滚动。 | 以稳定卷和照片 ID 维护一次会话。恢复实际正文滚动和最初按钮焦点。 |
| `App.tsx` 切换整机、近景、专注并在 window 冒泡阶段处理 Escape。CRTViewport 等比缩放，MacintoshHardware 使用 SVG 裁切。没有现成的全局模态层。 | 把原色观片台直接挂在 body 下，使背景失活，验证按键、触屏、窗口关闭与三种模式。 |
| `public/` 含机身、旧站头像及二维码、历史照片，没有可归入正式胶卷的扫描。根站点 base 为 /。 | 由本地源清单生成公开派生图与清单。演示输入、输出和构建分别隔离，使用同一导入流程。 |
| npm、React 19、TypeScript、Vite 7，Pages 工作流用 Node 22 上传 dist。已有 Finder Playwright 和旧站校验脚本。 | 在正式与演示构建上跑数据校验、Chrome 交互、三种宽度及 Finder 回归。交付维护说明和验收记录。 |

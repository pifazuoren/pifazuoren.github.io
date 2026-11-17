# 孙翌 · Macintosh 128K 主页重构

当前只完成 **Phase 0–1：旧站保全、独立 2D 机身与空白 CRT**。必须先人工验收外观；Finder、个人内容窗口、Focus View 和上线不在本次交付范围。

## 本地运行

需要 Node 20.19+ 或 22.12+。

```sh
npm ci
npm run dev
```

- 机身：<http://127.0.0.1:5173/>
- 实物对照：<http://127.0.0.1:5173/review.html>
- 完整原站：<http://127.0.0.1:5173/legacy/index.html>

```sh
npm run build
npm run verify:preservation
npm run preview
node scripts/browser-qa.mjs
```

浏览器验收脚本使用本机 Google Chrome；可用 `CHROME_PATH` 指定另一个 Chromium 可执行文件、`QA_URL` 指定预览地址。输出在 `docs/qa/`，默认预览端口 4173。项目不自动下载浏览器。

## 机身资产

- `public/hardware/macintosh-128k.svg`：带透明玻璃开孔的原创新 SVG。
- `scripts/draw-hardware.mjs`：可编辑的独立矢量绘制源。构建时重新生成资产。
- `src/hardware/geometry.json`：统一 viewBox、共享玻璃裁剪路径、有效光栅装配尺寸；body/bezel 等 bounds 同时用于测量说明，手绘外壳路径仍在绘制脚本内。
- `MacintoshHardware` / `CRTViewport`：同一 viewBox 等比装配 SVG 与真实 DOM 灰屏，未创建 Finder。
- 机身外包络 480×680，对应宽高 9.6/13.6；有效光栅 340×227.109375，对应逻辑 512×342。

## 旧站与 Git 历史

原下载目录没有 `.git`，因此完整克隆 `https://github.com/pifazuoren/pifazuoren.github.io.git`，保留全部 16 个原有提交。下载副本的 15 个文件与远程基线逐字节相同，证据见 `docs/audit/local-vs-remote.json`。原下载目录未改动。

- 工作分支：`redesign/macintosh-128k-2d`
- 原始基线：`720083ec8c703c7b6b3bb90101974a982a3b298a`
- 本地回滚标签：`archive/pre-macintosh-128k-2d-2026-11-17`
- 完整原文件：`public/legacy/`，含原首页、博客、图片、外链、CSS 及生成脚本，全部 SHA-256 保留。
- 构建产物也保留原 `/blog.html`、`/blog/*`、`/TouXiang.png`、`/wechat.jpg`、`/rednote.jpg` 和 CSS URL。原首页可通过 `/legacy/index.html` 访问；原 `?open=about,research,...` 书签自动转到归档并保留查询参数。

若只需要查看旧版本，可先确保工作区已保存，再 `git switch main`。回到重构用 `git switch redesign/macintosh-128k-2d`。不要 force-push；本次没有 push、合并或部署。`main` 和回滚标签保留基线，不需要重写任何历史。

## GitHub Pages 路径

Vite `base: '/'`，匹配 `pifazuoren.github.io` 用户主页根路径；多页入口包含机身与对照页。`npm run build` 输出 `dist/` 并复制旧资源。最终部署应通过 GitHub Actions 构建并上传该目录。本阶段未添加自动发布 workflow，防止未经外观验收提前替换线上主页。

## 验收与许可

- `docs/PHASE_1_REVIEW.md`：外观偏差、实测结果与停止关卡。
- `docs/audit/LEGACY_AUDIT.md`：旧站真实资料、外链和迁移清单。
- `docs/references/research.md`：已观察实物、来源可信度及照片几何校准。
- `THIRD_PARTY_NOTICES.md`：照片/商标/旧资源/依赖的使用边界。

新站无运行时 3D、第三方字体请求、ROM、iframe 或旧 CSS 机身。旧站资料只保全，不据时间推断新年级，也不虚构论文、项目或摄影作品。

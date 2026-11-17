# pifazuoren.github.io 重构计划：高保真 1984 Macintosh 128K + 可交互 Finder

> **本文件供 Codex 在原仓库中执行。** 本次最终选定的是 **高保真 2D**，不是 3D 网站。目标是：主页外观看起来接近 1984 年实体 Macintosh 128K，屏幕能像 GE97 一样真正操作。

## 0. 任务边界与不可妥协的原则

1. **从头重构前端表现层，但保留原仓库 Git 历史、个人内容、图片、外链及可用的 SEO 信息。** 在单独分支工作，切勿直接删除原页面或强制推送。
2. **不要构建运行时 3D。** 不需要 Three.js、React Three Fiber、GLB 查看器、拖拽旋转电脑，亦不要套旧站 CSS 机身补丁。
3. **不复制 GE97 网站的未获授权源码、图像和样式。** 参考交互体验，自行实现。其网站说明复刻代码和美术是为 GE97 制作，不能据此推断可复用许可。
4. 外观历史标准是 **1984 Macintosh 128K（M0001），System 1 风格**。不要混入 Macintosh Plus、System 7、Windows 95、现代 macOS 交通灯按钮、Dock 或现代拟物窗口。
5. **优先确保外观准确，再实现功能。** 不要为了把更多内容塞进小屏幕而将机身横向拉宽。
6. 视觉来源、模型资产、像素图标、字体和第三方库需要记录来源并逐个确认许可；保留应有 attribution。

## 1. 参考资料（必须主动查看）

- 原机正面和键盘外观：<https://www.ifixit.com/News/111805/how-the-personal-computer-took-over-the-world>
- 另一张原机参考：<https://www.westporttechmuseum.com/products/apple-compact-macintosh-line-1984-1995>
- 原机实物与尺寸资料：<https://www.computinghistory.org.uk/det/16643/Apple-Macintosh-128K/>
- Apple 官方 128K 技术规格：<https://support.apple.com/en-hk/112190>
- GE97 的独立网页式交互参考：<https://ge97.com/macintosh/>
- 可参考原始 System 1 操作体验：<https://infinitemac.org/1984-01-24-system-1.0>
- 可选择性研究 Wacintosh 的 3D 机身素材：<https://github.com/treyvinje/wacintosh>，**只在确认单个素材的使用许可后，才允许将正面静态渲染导出成 2D 资产**；不要把其运行时 3D 引入新站。

**校准信息：** 机身物理尺寸为约高 13.6、宽 9.6、深 10.9 英寸；正面宽高约为 **0.706:1**，原生屏幕 512×342 像素、1-bit 黑白、9 英寸 CRT。尺寸数字是建模约束，不代表每个前面板像素坐标可由这个比值直接计算；应综合正面实物照片校准。

注意：**1984 年原机没有内置硬盘**。Finder 桌面的启动磁盘应表现为 Macintosh 软盘/启动盘，不要默认叫 `Macintosh HD`。1984 年原机前面板也不宜添加 GE97 的大号“Macintosh”文字或任意滑块装饰。

## 2. 目标界面与交互流程

### 默认：机身模式（Hero / Hardware View）
- 页面主体是一台具有完整前面板、机壳厚度暗示、底座的 **正面朝向** Macintosh 128K。
- 可选单独的键盘与单键鼠标插画，但不能抢占机身视觉焦点。
- CRT **内部是真实可操作的 Finder**，而非视频、截图或 iframe 截图。
- Finder 内的图标、窗口、菜单、交互完全限制在 CRT 有效区域，不溢出到机身塑料面板。
- 机身外可有简洁的网页说明和“Expand Screen / 放大屏幕”按钮，但不要放到仿造的 1984 系统菜单内。

### 放大：Finder 专注模式（Focus View）
- 点击 CRT 或明确的“放大屏幕”按钮，进入占据大部分可用视口的 Finder 桌面。
- **两个模式复用同一套 Finder 状态**：打开的窗口、当前文件夹和阅读位置不应无故重置。
- 提供明显的返回机身按钮、键盘 Esc 返回与触屏关闭控件。
- 这种放大仅是现代网页浏览辅助功能，视觉上仍保持 System 1 风格。

### Finder 基本交互
- 经典菜单栏：Apple 标志、File、Edit、View、Special，并反映当前活动窗口/程序。
- 文件夹、磁盘、文档图标：双击打开；触屏使用双击触摸或清晰的单击打开替代交互。
- 窗口：拖拽标题栏、激活置顶、关闭、有限范围内移动；所有窗口限制在桌面边界中，不能丢失在屏幕外。
- 可用的目录/应用包括 About Me、Research、Projects、Photography、Contact；图片、链接与文本都来自旧站的实际内容，不能凭空写论文或项目。
- 可做小彩蛋（启动动画、Happy Mac、简单音效），但默认无声并尊重减少动态效果设置。
- 没有实际功能的菜单项要禁用或从菜单移除，不能假装可操作。

## 3. 机身视觉方案（最重要的验收环节）

**推荐优先方案：细致绘制的 SVG 前面板 + 分离的 DOM Finder 层。**

- `hardware/macintosh-128k.svg` 或 React SVG 组件负责 **完整外壳轮廓**：米灰色塑料、立体转折的内凹 CRT 框、四周适度倒角、软驱入口及弹出按钮、左下角彩虹 Apple 徽标、机身底座/阴影、顶部提手或进气区的细节。
- SVG 采用统一 `viewBox` 坐标系；CRT 开孔定义清晰的 screen bounds / mask，便于 DOM 精确覆盖。
- **不要**把整台 Mac 当成多个纯 CSS 大方块相互叠加；不允许任意加粗边框来伪装 CRT。
- 以真实正面/略微正前视角照片定标，至少对照 2–3 个真实机器参考图。尤其注意机器偏高且窄、屏幕四边的塑料深斜面、宽大下巴、软驱位于右下、小彩虹徽标位于左下。
- 仅用很浅的高光/阴影表达 2.5D 机壳，避免过于现代的奶油色 UI 或卡通阴影。
- **备选**：若 SVG 的实物感明显不够，可预渲染一张高清前视机身插画/已获许可 3D 模型的正面图，制作带透明屏幕开孔的 WebP/PNG，仍将真正的 Finder DOM 放进开孔里。运行时依然只用 2D。不要直接贴没有许可的第三方摄影图片。
- 不要硬写 GE97 近似宽高为机身尺寸：视觉验收应以原版 Macintosh 128K 为准。

### 屏幕视口与坐标
- 独立 `FinderDesktop` 的逻辑分辨率为 `512 × 342`，菜单栏、桌面、图标和窗口均在此坐标体系内部布局。
- 主机身使用统一等比缩放；屏幕装配坐标根据同一 SVG/viewBox 系统定义，**不要**由不同 CSS 百分比散落在十几个文件中。
- DOM 的真实可交互区域需要与 CRT 内框准确贴合，做好 `overflow: hidden`、边缘裁剪和屏幕圆角；CRT 扫描线/暗角强度要低，不能妨碍阅读和鼠标事件。
- 在较小实际机身展示尺寸上，不应为了增加阅读空间挤扁设备。改由 Focus View 提供舒适浏览。

## 4. 技术架构

推荐：**Vite + React + TypeScript + CSS/SVG**，部署 GitHub Pages。可以使用 Zustand 管理 Finder 的少量全局窗口状态；也可以用 React Context / reducer，按实际复杂度决定。

**禁止引入**：Three.js、@react-three/fiber、游戏引擎、jQuery UI、整个 GE97 原站代码、真实 Macintosh ROM（无需模拟器）。

建议目录（可据现有仓库情况调整）：

```text
src/
  App.tsx
  components/
    MacintoshHardware.tsx       # 实体 128K 机身，SVG / 静态机身底图
    CRTViewport.tsx            # Finder 与机身屏幕的位置、裁剪、缩放
    FinderDesktop.tsx          # 桌面与全局菜单
    DesktopIcon.tsx
    ClassicWindow.tsx
    FinderMenuBar.tsx
    FocusMode.tsx
  apps/
    AboutMe.tsx
    Research.tsx
    Projects.tsx
    Photography.tsx
    Contact.tsx
  content/
    siteContent.ts             # 从旧站迁移的信息、链接、元数据
  hooks/
    useDesktopWindows.ts
    useScreenScale.ts
  styles/
    hardware.css
    system1.css
    responsive.css
public/
  hardware/
    macintosh-128k.svg
  icons/
  photography/
```

### 交互实现注意事项
- 真实的 HTML/React 元素应接收点击，不能用画到 `<canvas>` 的截图代替。
- 如果内部 Finder 使用 512×342 逻辑坐标并通过 CSS `transform: scale(s)` 显示，Pointer Events 的拖拽位移需换算到 **逻辑坐标**，例如 `logicalDx = clientDx / s`；设置与测试 scale / pointer capture / resize。
- 原位和专注模式共用一份窗口状态，不能重复挂载两棵互不通信的 Finder 树导致状态丢失。
- 当前激活窗口显示在最上层；拖拽范围需被约束，关闭按钮在手机触屏也应可操作。
- 支持浏览器缩放、动态 viewport、高 DPI；响应式不能靠单纯缩小文本到不可读。
- 适配 `prefers-reduced-motion`；不要启用强闪烁效果。

## 5. 开发阶段与“先验收外观”的硬性关卡

### Phase 0：旧站审计和安全迁移
1. 先记录现有 index、资产、内容与所有外链；列出迁移清单。
2. 新建独立分支，例如 `redesign/macintosh-128k-2d`；确保旧版本可回滚。
3. 调研参考图、审查可复用美术资产版权；提交 `THIRD_PARTY_NOTICES.md`（必要时）。
4. 安装并配置 React + TypeScript + Vite，检查 GitHub Pages 的根路径部署方案。

### Phase 1：**仅完成机身与空屏幕**（必须停下进行人工外观验收）
1. 绘制正面 Macintosh 128K 外壳、CRT、软驱、徽标、底座。
2. 通过实物照片比较宽高比、机身细节和阴影。原机的机身宽高约 0.706。
3. 增加基础响应式布局；确保机身不会在移动端变形。
4. CRT 内只放静态测试网格或灰色屏幕，不急着开发 Finder。
5. **真实浏览器截图**：至少提供 Desktop 1440×900、Laptop 1280×800、Mobile 390×844。对照原机照片提供简短偏差清单。
6. **Phase 1 截止后停止，不要自动进行 Phase 2。** 如果用户不满意外观，先继续调机身。

### Phase 2：独立实现 Finder
1. 单独在 `/dev/finder` 或组件 Playground 测试 512×342 桌面。
2. 实现 Apple/File/Edit/View/Special 菜单、软盘磁盘图标、Trash、文件夹、窗口管理。
3. 为 About/Research/Projects/Photography/Contact 做真实内容窗口并迁移旧站内容。
4. 鼠标、触控、键盘交互自测。

### Phase 3：CRT 融合与放大模式
1. Finder 精确嵌入 CRT 开孔；检验文字、图标、事件坐标与裁剪边界。
2. 实现 Focus View 模式切换，共享窗口状态。
3. 缩放、窗口拖拽、打开链接在各尺寸浏览器下都正常。
4. 若性能吃紧，优先减少阴影、滤镜和动画，而不是降低可读性。

### Phase 4：上线准备
1. Playwright 或同级浏览器自动化，覆盖核心交互和关键 viewport。
2. 键盘导航、可访问名称、无动画偏好、文字对比度；检查无 console errors。
3. GitHub Actions 构建并部署到 `pifazuoren.github.io` 用户主页的根路径 `base: '/'`；先在分支/预览环境验证，获准后再合并。
4. 提供实际演示、截图、部署说明和回滚方法。

## 6. 最终验收标准（Definition of Done）

- [ ] 机身正面明显窄而高，轮廓与真实 1984 Macintosh 128K 参考图匹配，不像一台宽屏显示器。
- [ ] 前面板有正确位置与比例的 CRT、右下软驱、左下彩虹 Apple 标志、凹槽、塑料质感和底座。
- [ ] 手机和桌面不会改变机身宽高比例，也不会让 CRT 脱离机壳。
- [ ] 512×342 Finder 逻辑桌面能打开真实内容，并可拖动、关闭和切换窗口。
- [ ] 在机身模式与专注模式之间切换时内容和窗口状态保留。
- [ ] 所有内容、链接和图片来自旧站/用户素材，未编造个人履历或科研成果。
- [ ] 没有 Three.js、3D runtime、侵权复制的 GE97 代码或无授权模型资源。
- [ ] GitHub Pages 正常上线、部署路径正确、旧站可回滚。

## 7. 直接复制给 Codex 的启动指令

> 请完整阅读本仓库的 `Macintosh_128K_2D_Finder_Codex_Plan.md`。按此文档重构我的个人主页：视觉必须忠于 **1984 Macintosh 128K 原机**，交互参考 GE97，但不是复制 GE97 源码。**不要使用运行时 3D，不要继续修改旧版 CSS 机身。** 先执行 Phase 0 和 Phase 1：审计旧站与资源许可，建立独立重构分支，交付高保真的 SVG/静态机身及正确比例的 CRT 开孔，给出实物照片对比和 3 种 viewport 的真实浏览器截图。**Phase 1 验收之前停止，不要开发 Finder**。待我确认机身外观后再继续实现可操作的 System 1 风格 Finder 和个人主页内容。保留原站资料、外链及 Git 历史。

---

说明：本方案采用“历史外观准确 + 现代网页交互”的混合方式，并不声称是 Apple System 1 原始软件的仿真器。

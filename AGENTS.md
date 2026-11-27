# AGENTS.md

给在这个仓库里工作的 AI Agent 的施工规则。**先读 `DESIGN.md`（长什么样），再读本文件（怎么建）。**

## 0. 一句话

这是一个**零依赖、纯静态、状态只在内存**的品牌场景站：4 个页面共用同一套 renderer 和同一份品牌数据，视觉遵守 `DESIGN.md`，交互与状态边界遵守本文件。

## 1. 开工前必读

| 顺序 | 文件 | 读它做什么 |
|---|---|---|
| 1 | `DESIGN.md` | 配色、字阶、圆角、组件、禁忌 |
| 2 | `shared/brand.js` | 品牌、布局 token、中英双语文案（唯一文案来源） |
| 3 | `shared/renderer.js` | 首屏结构与素材（唯一渲染器） |
| 4 | `shared/app.js` | 内存状态与全部动作 |
| 5 | `shared/scene.css` | token 与布局；组件样式只在这里 |

不要凭记忆改色值、字号或列宽——一律回文件核对。

## 2. 改动的边界

**可以改**

- 文案、视觉细节、状态逻辑、可访问性、窄屏重排。
- 在 `DESIGN.md` 已定义的 token 范围内新增组件样式。

**不许改（除非需求明确要求，并同步更新 `DESIGN.md` 与检查脚本）**

- `.tasko-body` 列宽 `32% / 14.5% / 14.5% / 35%`、行高 `13.6cqw / 11.8cqw`、间隙 `1.15cqw`、格子圆角 `1.65cqw`。
- 六周月份的 `[data-weeks="6"]` 增高规则。
- 品牌对象 `REFERENCE_BRANDS.tasko` 与 `preview.brand` 的同一引用关系。
- variants 三件套：`cover` / `demo` / `scene`。
- 4 页共用 `ReferenceStyleScene`（`index.html`、`demo.html`、`style-scenes/bento-grid/`、`en/style-scenes/bento-grid/`）。

## 3. 视觉规则（摘要，细节看 `DESIGN.md`）

1. 只用 token：`--canvas / --surface-1..3 / --card / --code`，`--ink / --ink-soft / --muted / --dim`，`--accent`，`--line / --line-strong`。
2. 一屏可见绿 ≤ 4 处；绿只用于勾选、完成、今天的小点、焦点。
3. 字重只有 400 / 600；圆角只取 2 / 6 / 8 / 10 / 14 / 22 / 24 / 50%。
4. 主按钮是黑（深色模式自动反转），不做彩色按钮、不做胶囊主按钮。
5. 卡片 = 1px 描边 + 极轻阴影；禁止彩色投影、玻璃拟态、发光。
6. 深色模式必须与浅色同步维护：`@media (prefers-color-scheme: dark)` 与 `[data-theme="dark"]` 两处都要给全。

## 4. 状态与数据

- 所有状态放在 `app.js` 的 `state` 对象里，**只在当前页面内存**。
- 禁止 `localStorage`、`sessionStorage`、`document.cookie`、IndexedDB、Service Worker。
- 刷新、工具栏「重载 / 重置」、场景 ↔ 工作台切换，都必须回到初始状态。
- 「清空 / 重置」只撤销本次操作，文案里不得暗示已保存到别处。
- 不伪装真实注册、登录、支付、邮件、AI 或云同步；登录弹层必须说明这是本地演示身份。

## 5. 交互与可访问性

- 每个控件都有可访问名称：按钮用可见文字或 `aria-label`，输入用 `<label>`（可 `sr-only`）。
- 键盘可达：Tab 顺序自然，日历支持方向键（跨月要真实换月），Esc 关闭弹层。
- 弹层用原生 `<dialog showModal>`，打开时焦点进第一个字段，关闭后焦点回到触发元素。
- 校验：`aria-invalid` + `role="alert"` 文案；结果通过 `aria-live` 播报。
- 焦点环 `2px` 可见，不允许 `outline: none`。
- 触控目标 ≥ 44px（`@media (pointer: coarse)`）。
- 尊重 `prefers-reduced-motion`，关闭所有过渡与位移。

## 6. 响应式

- `960px`：两列，主介绍与日历并排。
- `600px`：主块跨全宽；任务与笔记保留两列配对；工具栏取消 sticky。
- `380px`：日历压缩内边距、日格保持 40px。
- 不整体缩小桌面页；字号有下限；不允许横向滚动。

## 7. 依赖与资源

- 零依赖、零构建、零外链：不新增 `package.json`、`node_modules`、CDN 字体、外部图片。
- 插画用内联 SVG；图标用字符或内联 SVG。
- 新增页面必须继承同一套 `shared/*`，不允许复制一份样式分叉。

## 8. 验收（改完必须跑）

```bash
node tools/check.mjs          # 静态：文件/brand/布局 token/无存储/链接/双语/结构/HTTP
python3 tools/ui-check.py     # 动态：Playwright 跑交互、状态复原、断点、对比度口径
```

- 两者全过才算完成；有失败项必须在交付说明里写明哪一项没过、为什么。
- 改动涉及视觉时，同步更新 `docs/screenshots/` 下的验收截图。
- 报告里只写**实际跑过的检查**；不要把手写要求写成“已通过”。未验证的项（真实屏幕阅读器、axe、Safari/Firefox、设备触控）要单列“待验”。

## 9. 交付

- 改完列出修改文件与检查结果。
- 行为或状态边界有变化时，同步更新 `README.md` 与相关文案（中英双语键数必须一致）。
- 不要提交截图之外的临时文件、`/tmp` 脚本、调试用的 `probe*.py`。

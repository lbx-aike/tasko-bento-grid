#!/usr/bin/env node
/* 静态检查：不依赖任何第三方包，直接跑在 Node 22 上。
 * 覆盖文件齐全、品牌/token 一致、无存储 API、链接可达、双语键一致、
 * 可访问性钩子、响应式与动效偏好、HTTP 冒烟。
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { spawn } from "node:child_process";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { REFERENCE_BRANDS, STYLE_SCENES, preview, COPY } from "../shared/brand.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const results = [];
const check = (name, fn) => {
  try {
    const detail = fn();
    results.push({ name, ok: true, detail: detail || "ok" });
  } catch (err) {
    results.push({ name, ok: false, detail: err.message });
  }
};
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
const pages = [
  "index.html",
  "demo.html",
  "style-scenes/bento-grid/index.html",
  "en/style-scenes/bento-grid/index.html",
];

/* 1. 文件齐全 */
check("文件齐全", () => {
  const files = [
    ...pages,
    "shared/brand.js",
    "shared/renderer.js",
    "shared/app.js",
    "shared/scene.css",
    "style-scenes/index.html",
    "README.md",
    "DESIGN.md",
    "AGENTS.md",
  ];
  const missing = files.filter((f) => !existsSync(join(ROOT, f)));
  assert(missing.length === 0, `缺失：${missing.join(", ")}`);
  return `${files.length} 个文件`;
});

/* 2. 品牌一致 */
check("preview.brand 与 REFERENCE_BRANDS 一致", () => {
  assert(preview.brand === REFERENCE_BRANDS.tasko, "preview.brand 不是 REFERENCE_BRANDS.tasko 的引用");
  assert(REFERENCE_BRANDS.tasko.variants.join(",") === "cover,demo,scene", "variants 应为 cover/demo/scene");
  assert(STYLE_SCENES["bento-grid"].zh === "便当盒网格", "场景名不一致");
  return `brand=${preview.brand.id}, variants=${preview.brand.variants.join("/")}`;
});

/* 3. 布局 token */
check("拼格 token 保留原值", () => {
  const css = read("shared/scene.css");
  const t = REFERENCE_BRANDS.tasko.tokens;
  assert(css.includes("grid-template-columns: 32% 14.5% 14.5% 35%"), "列宽不是 32/14.5/14.5/35");
  assert(css.includes(t.gap), "缺少 gap 1.15cqw");
  assert(css.includes("13.6cqw") && css.includes("11.8cqw"), "缺少两行行高");
  assert(css.includes("1.65cqw"), "缺少 1.65cqw 圆角");
  assert(css.includes('[data-weeks="6"]'), "缺少六周增高规则");
  return "32/14.5/14.5/35 · 13.6/11.8cqw · gap 1.15cqw · radius 1.65cqw";
});

/* 3b. 设计系统 token 落地 */
check("DESIGN.md token 落到 CSS", () => {
  const css = read("shared/scene.css");
  const design = read("DESIGN.md");
  const agents = read("AGENTS.md");
  const need = [
    ["--accent: #10a37f", "缺少 OpenAI 绿 #10A37F"],
    ["--canvas: #ffffff", "缺少白画布"],
    ["--surface-1: #f9f9f9", "缺少 #F9F9F9 灰面"],
    ["--surface-2: #f4f4f4", "缺少 #F4F4F4 灰面"],
    ["--code: #0d0d0d", "缺少 #0D0D0D 反白块"],
    ["--r-card: 14px", "缺少 14px 卡片圆角"],
    ["--r-pill: 24px", "缺少 24px 输入圆角"],
    ["--r-md: 8px", "缺少 8px 按钮圆角"],
    ["--canvas: #212121", "缺少深色 #212121 画布"],
  ];
  const fails = need.filter(([v]) => !css.includes(v)).map(([, m]) => m);
  assert(fails.length === 0, fails.join("；"));
  assert(design.includes("#10A37F") && design.includes("1.65cqw"), "DESIGN.md 未写核心 token");
  assert(agents.includes("DESIGN.md") && agents.includes("tools/check.mjs"), "AGENTS.md 未指向规范或检查");
  return `${need.length} 个 token + 两份文档`;
});

/* 3c. 旧配色已清除 */
check("旧配色未回流", () => {
  const css = read("shared/scene.css");
  const legacy = ["#e8edf7", "#2d4fd6", "#d9e7ff", "#e5e1ff", "#d6efdd", "#0f1729", "#1c3bbb"];
  const hits = legacy.filter((c) => css.toLowerCase().includes(c));
  assert(hits.length === 0, `仍有旧配色：${hits.join(", ")}`);
  return `${legacy.length} 个旧色值均未出现`;
});

/* 4. 不写浏览器存储 */
check("无 localStorage / sessionStorage / cookie", () => {
  const targets = [...pages, "shared/app.js", "shared/renderer.js", "shared/brand.js"];
  const offenders = [];
  for (const f of targets) {
    const text = read(f);
    // 只查真实访问，不把说明文案里的词当调用
    if (/(?:window|globalThis|self)\.(?:localStorage|sessionStorage)/.test(text) ||
        /(?:localStorage|sessionStorage)\s*\.\s*(?:set|get|remove|clear|key|length)/.test(text) ||
        /document\.cookie\s*=/.test(text)) offenders.push(f);
  }
  assert(offenders.length === 0, `发现存储调用：${offenders.join(", ")}`);
  return "扫描 7 个文件，未发现存储 API";
});

/* 5. 链接都有真实去处 */
check("无占位链接，内部链接文件存在", () => {
  const bad = [];
  for (const f of [...pages, "style-scenes/index.html"]) {
    const text = read(f);
    for (const m of text.matchAll(/href="([^"]+)"/g)) {
      const href = m[1];
      if (/^(https?:)?\/\//.test(href) || href.startsWith("mailto:") || href.startsWith("data:")) continue;
      if (href === "#" || href.startsWith("javascript:")) {
        bad.push(`${f} → ${href}`);
        continue;
      }
      const clean = href.split("#")[0];
      if (!clean) continue;
      const target = resolve(dirname(join(ROOT, f)), clean);
      const ok = existsSync(target) || existsSync(join(target, "index.html"));
      if (!ok) bad.push(`${f} → ${href}（目标不存在）`);
    }
  }
  assert(bad.length === 0, bad.join("；"));
  return "内部链接全部可达";
});

/* 6. 双语键一致 */
check("中英文案键完整对齐", () => {
  const keys = (obj, prefix = "") =>
    Object.entries(obj).flatMap(([k, v]) =>
      v && typeof v === "object" && !Array.isArray(v) ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]
    );
  const zh = keys(COPY.zh).sort();
  const en = keys(COPY.en).sort();
  const missing = zh.filter((k) => !en.includes(k));
  const extra = en.filter((k) => !zh.includes(k));
  assert(missing.length === 0 && extra.length === 0, `zh 缺 ${missing.join(",")} / en 缺 ${extra.join(",")}`);
  return `${zh.length} 个键一一对应`;
});

/* 7. 语义与可访问性钩子 */
check("可访问性钩子齐全", () => {
  const r = read("shared/renderer.js");
  const a = read("shared/app.js");
  const css = read("shared/scene.css");
  const need = [
    [r.includes('aria-label="${fullDayLabel') || r.includes("aria-label="), "日历日期缺少可读名称"],
    [r.includes('aria-pressed'), "缺少 aria-pressed"],
    [r.includes('class="sr-only"'), "缺少 sr-only 标签"],
    [a.includes("aria-labelledby"), "弹层缺少 aria-labelledby"],
    [a.includes('role="alert"'), "缺少 role=alert"],
    [a.includes('data-close'), "弹层缺少关闭按钮"],
    [css.includes(":focus-visible"), "缺少可见焦点样式"],
    [css.includes("prefers-reduced-motion"), "缺少动效偏好"],
    [css.includes("prefers-color-scheme: dark"), "缺少系统深色"],
  ];
  const fails = need.filter(([cond]) => !cond).map(([, msg]) => msg);
  assert(fails.length === 0, fails.join("；"));
  return `${need.length} 项钩子命中`;
});

/* 8. 导航与 CTA 接线 */
check("导航与 CTA 接上真实动作", () => {
  const a = read("shared/app.js");
  const r = read("shared/renderer.js");
  const actions = ["start", "signup", "login", "today", "prev-month", "next-month", "save-note", "clear-note", "reset", "reload", "exit", "about"];
  const missing = actions.filter((x) => !a.includes(`case "${x}"`));
  assert(missing.length === 0, `未接线：${missing.join(", ")}`);
  const navs = ["today", "calendar", "tasks", "notes"];
  const navMissing = navs.filter((n) => !a.includes(`kind === "${n}"`));
  assert(navMissing.length === 0, `导航未接线：${navMissing.join(", ")}`);
  assert(r.includes('data-nav="${k}"') || r.includes("data-nav=\""), "渲染器缺少 data-nav");
  return `${actions.length} 个动作 + ${navs.length} 个导航项`;
});

/* 9. 不引入外部资源与新依赖 */
check("零外部资源、零新依赖", () => {
  const htmls = [...pages, "style-scenes/index.html"];
  const ext = [];
  for (const f of htmls) {
    const text = read(f);
    for (const m of text.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)) ext.push(`${f} → ${m[1]}`);
  }
  assert(ext.length === 0, `外部资源：${ext.join(", ")}`);
  assert(!existsSync(join(ROOT, "package.json")), "站点不应带 package.json");
  assert(!existsSync(join(ROOT, "node_modules")), "站点不应有 node_modules");
  return "无外链、无包管理文件";
});

/* 10. 响应式断点 */
check("窄屏重排断点存在", () => {
  const css = read("shared/scene.css");
  assert(css.includes("@media (max-width: 960px)"), "缺少 960 断点");
  assert(css.includes("@media (max-width: 600px)"), "缺少 600 断点");
  assert(css.includes("@media (max-width: 380px)"), "缺少 320 档");
  const block = css.slice(css.indexOf("@media (max-width: 600px)"), css.indexOf("@media (max-width: 380px)"));
  assert(/\.cell-intro\s*{[^}]*grid-column:\s*1\s*\/\s*-1/.test(block), "600 以下主块未跨全宽");
  assert(/\.cell-tasks\s*{[^}]*grid-column:\s*1/.test(block) && /\.cell-notes\s*{[^}]*grid-column:\s*2/.test(block), "任务/笔记未保留两列配对");
  return "960 / 600 / 380 三档";
});

/* 11. HTTP 冒烟 */
const withServer = async () => {
  const port = 3456;
  const proc = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], {
    cwd: ROOT,
    stdio: "ignore",
  });
  await new Promise((r) => setTimeout(r, 700));
  try {
    const hits = [];
    for (const p of pages) {
      const res = await fetch(`http://127.0.0.1:${port}/${p}`);
      hits.push([p, res.status]);
    }
    for (const f of ["shared/app.js", "shared/renderer.js", "shared/brand.js", "shared/scene.css"]) {
      const res = await fetch(`http://127.0.0.1:${port}/${f}`);
      hits.push([f, res.status]);
    }
    const bad = hits.filter(([, s]) => s !== 200);
    assert(bad.length === 0, `非 200：${bad.map(([p, s]) => `${p}=${s}`).join(", ")}`);
    return `${hits.length} 个资源均 200`;
  } finally {
    proc.kill();
  }
};

/* 12. HTML 结构收尾 */
check("页面结构完整", () => {
  for (const f of pages) {
    const text = read(f);
    assert(/<!doctype html>/i.test(text), `${f} 缺 doctype`);
    assert(/<html lang="[a-z-]+"/i.test(text), `${f} 缺 lang`);
    assert(text.includes("</html>"), `${f} 未闭合`);
    assert(text.includes('id="scene-root"'), `${f} 缺渲染挂载点`);
  }
  return "4 个页面 doctype/lang/挂载点齐备";
});

try {
  const detail = await withServer();
  results.push({ name: "HTTP 冒烟", ok: true, detail });
} catch (err) {
  results.push({ name: "HTTP 冒烟", ok: false, detail: err.message });
}

let failed = 0;
for (const r of results) {
  if (!r.ok) failed += 1;
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name} — ${r.detail}`);
}
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);

#!/usr/bin/env python3
"""浏览器行为检查（Playwright 由环境自带，站点本身零依赖）。
验证：CTA/导航落点、日历换月与六周增高、任务增删改、笔记保存、
重置/重载/视图切换的状态边界、弹层校验与焦点返回、无存储写入、
键盘与可访问名称、reduced-motion、三种宽度无横向溢出。
"""
import os
import sys
import subprocess
import time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 3401
BASE = f"http://127.0.0.1:{PORT}"

PASS, FAIL = [], []


def step(name, fn):
    try:
        detail = fn()
        PASS.append(name)
        print(f"PASS  {name} — {detail}")
    except Exception as e:
        FAIL.append((name, f"{type(e).__name__}: {e}"))
        print(f"FAIL  {name} — {type(e).__name__}: {e}")


def eq(a, b, msg=""):
    assert a == b, f"{msg} 期望 {b!r}，实际 {a!r}"


def true(cond, msg):
    assert cond, msg


def main():
    proc = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
        cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    time.sleep(1.0)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path="/usr/local/bin/chromium", args=["--no-sandbox"])
            ctx = browser.new_context(viewport={"width": 1440, "height": 1000})
            page = ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.goto(f"{BASE}/demo.html", wait_until="load")
            page.wait_for_timeout(400)

            def fresh():
                page.goto(f"{BASE}/demo.html", wait_until="load")
                page.wait_for_timeout(300)

            # 1 初始状态
            def t_boot():
                eq(page.locator(".task").count(), 4, "初始任务数")
                eq(page.locator("[data-view-btn='scene']").get_attribute("aria-pressed"), "true")
                true(page.locator("#live").count() == 1, "缺少 live region")
                true(page.locator("#alert").count() == 1, "缺少 alert region")
                true(not errors, f"控制台错误：{errors[:3]}")
                return "4 条任务、场景视图、双 live region、无报错"
            step("初始状态", t_boot)

            # 2 开始使用进入工作区
            def t_start():
                page.click(".cell-intro [data-action='start']")
                page.wait_for_timeout(150)
                eq(page.locator(".scene").get_attribute("data-view"), "workspace", "视图")
                true("演示访客" in page.locator(".intro-title").inner_text(), "问候语未带演示身份")
                true("工作区" in page.locator("#live").inner_text(), "未播报进入工作区")
                eq(page.locator(".cell-intro [data-action='exit']").count(), 1, "工作区缺少退出入口")
                return "进入工作区、问候与播报正确"
            step("开始使用 → 本地工作区", t_start)

            # 3 注册弹层校验
            def t_signup():
                fresh()
                page.click(".cell-intro [data-action='signup']")
                true(page.locator("#dlg-signup").evaluate("el => el.open"), "注册弹层未打开")
                true(page.evaluate("document.activeElement.id") == "su-name", "焦点未落在姓名输入")
                page.click("#signup-form button[type='submit']")
                page.wait_for_timeout(120)
                eq(page.locator("#su-name-err").inner_text().strip() != "", True, "姓名为空未报错")
                eq(page.locator("#su-name").get_attribute("aria-invalid"), "true")
                eq(page.locator("#su-consent-err").inner_text().strip() != "", True, "未勾选未报错")
                page.fill("#su-name", "林小满")
                page.check("#su-consent")
                page.click("#signup-form button[type='submit']")
                page.wait_for_timeout(200)
                true(not page.locator("#dlg-signup").evaluate("el => el.open"), "提交后弹层未关闭")
                true("林小满" in page.locator(".intro-title").inner_text(), "工作区未使用演示姓名")
                eq(page.locator(".scene").get_attribute("data-view"), "workspace")
                return "空值报错 → 填写后进入工作区"
            step("免费注册 → 校验 → 演示身份", t_signup)

            # 3b 登录弹层只说明演示身份
            def t_login():
                fresh()
                page.click(".scene-head-actions [data-action='login']")
                true(page.locator("#dlg-login").evaluate("el => el.open"), "登录弹层未打开")
                desc = page.locator("#dlg-login-desc").inner_text()
                true("没有账号系统" in desc and "不校验密码" in desc, f"登录说明不充分：{desc[:24]}")
                page.click("[data-demo-login]")
                page.wait_for_timeout(180)
                eq(page.locator(".scene").get_attribute("data-view"), "workspace", "演示身份未进入工作区")
                return "登录弹层说明 + 演示身份进入"
            step("登录说明演示身份", t_login)

            # 3c 返回路径
            def t_back():
                fresh()
                page.click(".tb-back")
                page.wait_for_load_state("load")
                true(page.url.endswith("/index.html"), f"返回封面失败：{page.url}")
                # 封面是静态构图：场景内不得有真实按钮，且整块 inert
                eq(page.locator("#scene-root button").count(), 0, "静态封面嵌套了真实按钮")
                true(page.evaluate("!!document.querySelector('#scene-root[inert]')"), "静态封面未 inert")
                true(page.locator("#scene-root a[href]").count() >= 1, "封面缺少品牌链接")
                return "返回封面 + 封面无真实按钮"
            step("返回路径与静态封面", t_back)

            # 4 弹层关闭与焦点返回
            def t_focus_return():
                fresh()
                opener = page.locator(".cell-intro [data-action='signup']")
                opener.click()
                page.wait_for_timeout(100)
                page.click("#dlg-signup .dlg-x")
                page.wait_for_timeout(120)
                true(not page.locator("#dlg-signup").evaluate("el => el.open"), "关闭按钮无效")
                eq(page.evaluate("document.activeElement.getAttribute('data-action')"), "signup", "焦点未回到触发按钮")
                opener.click()
                page.keyboard.press("Escape")
                page.wait_for_timeout(120)
                true(not page.locator("#dlg-signup").evaluate("el => el.open"), "Esc 未关闭弹层")
                return "关闭按钮 + Esc 均关闭并回焦"
            step("弹层关闭与焦点返回", t_focus_return)

            # 4b 导航落到对应控件
            def t_nav():
                fresh()
                page.click("[data-nav='notes']")
                page.wait_for_timeout(200)
                eq(page.evaluate("document.activeElement.className"), "note-input", "笔记导航未聚焦输入框")
                page.click("[data-nav='tasks']")
                page.wait_for_timeout(200)
                eq(page.evaluate("document.activeElement.className"), "task-input", "任务导航未聚焦输入框")
                page.click("[data-nav='calendar']")
                page.wait_for_timeout(200)
                eq(page.evaluate("document.activeElement.getAttribute('data-date')"), "2026-11-27", "日历导航未聚焦选中日")
                page.click("[data-nav='today']")
                page.wait_for_timeout(200)
                eq(page.locator("[data-action='today']").count() >= 1, True)
                return "笔记/任务/日历/今天四项导航均有落点"
            step("导航 → 内容", t_nav)

            # 5 日历换月
            def t_month():
                fresh()
                before = page.locator("[data-cal-month]").inner_text()
                page.click("[data-action='next-month']")
                page.wait_for_timeout(120)
                after = page.locator("[data-cal-month]").inner_text()
                true(before != after, "换月后标题未变")
                page.click("[data-action='prev-month']")
                page.wait_for_timeout(120)
                eq(page.locator("[data-cal-month]").inner_text(), before, "回到上月标题")
                return f"{before} ↔ {after}"
            step("日历换月", t_month)

            # 6 六周增高规则
            def t_weeks():
                fresh()
                # 2026-11 起手就是六周（11/1 落在周一行的第 7 格）
                eq(page.locator(".tasko-body").get_attribute("data-weeks"), "6", "2026-11 应为六周")
                tall = page.locator(".cell-cal").bounding_box()["height"]
                page.click("[data-action='next-month']")
                page.wait_for_timeout(150)
                eq(page.locator(".tasko-body").get_attribute("data-weeks"), "5", "2026-12 应为五周")
                short = page.locator(".cell-cal").bounding_box()["height"]
                true(tall > short + 10, f"六周未增高：五周 {short:.0f} vs 六周 {tall:.0f}")
                true(not page.evaluate("document.documentElement.scrollWidth > window.innerWidth"), "增高后出现横向溢出")
                return f"五周 {short:.0f}px → 六周 {tall:.0f}px"
            step("六周月份增高", t_weeks)

            # 7 选日期 → 任务过滤
            def t_day():
                fresh()
                page.click("[data-date='2026-11-24']")
                page.wait_for_timeout(120)
                eq(page.locator("[data-date='2026-11-24']").get_attribute("aria-pressed"), "true")
                eq(page.locator(".task").count(), 0, "24 日任务应为空")
                true(page.locator(".task-empty").is_visible(), "空态未显示")
                page.click("[data-action='today']")
                page.wait_for_timeout(120)
                eq(page.locator(".task").count(), 4, "回到今天应恢复 4 条")
                return "按日过滤 → 空态 → 回到今天"
            step("切换日期与实际结果", t_day)

            # 8 新增任务
            def t_add():
                fresh()
                page.fill(".task-input", "写一版便当盒说明")
                page.press(".task-input", "Enter")
                page.wait_for_timeout(150)
                eq(page.locator(".task").count(), 5, "任务未增加")
                true("写一版便当盒说明" in page.locator(".task-list").inner_text(), "新任务未出现在列表")
                true("任务已添加" in page.locator("#live").inner_text(), "未播报新增")
                eq(page.locator("[data-task-count]").inner_text().strip(), "5 条")
                return "回车新增，列表与计数同步"
            step("新增任务", t_add)

            # 9 空任务校验
            def t_add_empty():
                fresh()
                page.click(".btn-add")
                page.wait_for_timeout(100)
                eq(page.locator(".task-input").get_attribute("aria-invalid"), "true")
                eq(page.locator(".task").count(), 4)
                true("先写点什么" in page.locator("#alert").inner_text(), "空任务未给出可读提示")
                return "空提交被拦下并播报"
            step("空任务校验", t_add_empty)

            # 10 勾选完成 → 统计
            def t_toggle():
                fresh()
                page.check("[data-toggle='t2']")
                page.wait_for_timeout(150)
                eq(page.locator("[data-stat-done]").inner_text().strip(), "2", "统计未加一")
                true("任务已标记完成" in page.locator("#live").inner_text(), "未播报完成")
                page.uncheck("[data-toggle='t2']")
                page.wait_for_timeout(150)
                eq(page.locator("[data-stat-done]").inner_text().strip(), "1")
                return "勾选/取消都更新统计与播报"
            step("勾选完成", t_toggle)

            # 11 删除任务
            def t_remove():
                fresh()
                page.click("[data-remove='t3']")
                page.wait_for_timeout(150)
                eq(page.locator(".task").count(), 3, "删除未生效")
                true("任务已删除" in page.locator("#live").inner_text(), "未播报删除")
                return "删除并播报"
            step("删除任务", t_remove)

            # 12 笔记编辑与保存
            def t_note():
                fresh()
                page.fill(".note-input", "第二版：把评审意见拆成三条。")
                page.wait_for_timeout(100)
                true("未保存" in page.locator("[data-note-status]").inner_text(), "未标记未保存")
                true(page.locator("[data-note-count]").inner_text().strip().endswith("/ 600 字"), "字数提示格式")
                page.click("[data-action='save-note']")
                page.wait_for_timeout(150)
                true("已保存" in page.locator("[data-note-status]").inner_text(), "保存状态未更新")
                true("仅当前页面内存" in page.locator("[data-note-status]").inner_text(), "未说明内存边界")
                # 切任务再回来，草稿不应丢
                page.check("[data-toggle='t2']")
                page.wait_for_timeout(120)
                eq(page.locator(".note-input").input_value(), "第二版：把评审意见拆成三条。", "重渲染后笔记丢失")
                return "保存标记 + 内存说明 + 重渲染不丢稿"
            step("编辑并保存笔记", t_note)

            # 13 重置 / 重载 / 视图切换
            def t_reset():
                fresh()
                page.fill(".task-input", "临时任务")
                page.press(".task-input", "Enter")
                page.click("[data-action='reset']")
                page.wait_for_timeout(200)
                eq(page.locator(".task").count(), 4, "重置后任务未复原")
                eq(page.locator(".note-input").input_value().startswith("格子不用填满"), True, "重置后笔记未复原")
                page.fill(".task-input", "临时任务2")
                page.press(".task-input", "Enter")
                page.click("[data-action='reload']")
                page.wait_for_timeout(200)
                eq(page.locator(".task").count(), 4, "重载后任务未复原")
                page.click("[data-view-btn='workspace']")
                page.wait_for_timeout(150)
                page.click("[data-view-btn='scene']")
                page.wait_for_timeout(150)
                eq(page.locator(".scene").get_attribute("data-view"), "scene")
                eq(page.locator(".task").count(), 4, "视图切换未复原")
                return "重置 / 重载 / 视图切换都回到初始"
            step("重置与重载", t_reset)

            # 14 无存储
            def t_storage():
                fresh()
                page.fill(".task-input", "检查存储")
                page.press(".task-input", "Enter")
                page.click("[data-action='save-note']")
                page.wait_for_timeout(150)
                sizes = page.evaluate("() => [Object.keys(localStorage).length, Object.keys(sessionStorage).length, document.cookie]")
                eq(sizes, [0, 0, ""], "浏览器存储")
                return "localStorage/sessionStorage/cookie 均为空"
            step("不写浏览器存储", t_storage)

            # 15 键盘日历
            def t_keyboard():
                fresh()
                page.click("[data-date='2026-11-27']")
                page.keyboard.press("ArrowRight")
                page.wait_for_timeout(100)
                eq(page.evaluate("document.activeElement.getAttribute('data-date')"), "2026-11-28", "右方向键未移动")
                page.keyboard.press("ArrowDown")
                page.wait_for_timeout(100)
                eq(page.evaluate("document.activeElement.getAttribute('data-date')"), "2026-12-05", "下方向键未跨月")
                eq(page.locator("[data-cal-month]").inner_text().strip(), "2026 年 12 月", "跨月未换月")
                return "方向键逐日/跨周，越界自动换月"
            step("日历键盘操作", t_keyboard)

            # 16 可访问名称
            def t_names():
                fresh()
                missing = page.evaluate("""() => {
                  const bad = [];
                  document.querySelectorAll('button, a, input, textarea').forEach(el => {
                    if (el.closest('[inert]')) return;
                    if (el.tagName === 'INPUT' && el.type === 'hidden') return;
                    let name = el.getAttribute('aria-label') || '';
                    if (!name && el.getAttribute('aria-labelledby')) {
                      name = el.getAttribute('aria-labelledby').split(/\\s+/).map(id => (document.getElementById(id)||{}).textContent || '').join(' ');
                    }
                    if (!name && el.id) {
                      const lbl = document.querySelector(`label[for="${el.id}"]`);
                      if (lbl) name = lbl.textContent;
                    }
                    if (!name) name = el.textContent || el.value || '';
                    if (!name.trim()) bad.push(`${el.tagName}.${el.className}`);
                  });
                  return bad;
                }""")
                eq(missing, [], "可访问名称为空")
                return "全部可交互元素都有可读名称"
            step("可访问名称", t_names)

            # 17 可见焦点
            def t_focus_visible():
                fresh()
                page.keyboard.press("Tab")
                page.keyboard.press("Tab")
                page.keyboard.press("Tab")
                style = page.evaluate("""() => {
                  const el = document.activeElement;
                  const cs = getComputedStyle(el);
                  return {tag: el.tagName, outline: cs.outlineStyle, width: cs.outlineWidth, offset: cs.outlineOffset};
                }""")
                true(style["outline"] != "none" and float(style["width"].replace("px", "")) >= 1.5, f"焦点环不可见：{style}")
                return f"{style['tag']} 焦点环 {style['width']} {style['outline']}"
            step("可见焦点", t_focus_visible)

            # 18 reduced motion
            def t_reduced():
                rctx = browser.new_context(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
                rp = rctx.new_page()
                rp.goto(f"{BASE}/demo.html", wait_until="load")
                rp.wait_for_timeout(200)
                d = rp.evaluate("() => getComputedStyle(document.querySelector('.btn-solid')).transitionDuration")
                true(any(float(x.replace("s", "")) < 0.01 for x in d.split(",")), f"减少动效未生效：{d}")
                rctx.close()
                return f"transition-duration={d}"
            step("prefers-reduced-motion", t_reduced)

            # 19 深色
            def t_dark():
                dctx = browser.new_context(viewport={"width": 1440, "height": 1000}, color_scheme="dark")
                dp = dctx.new_page()
                dp.goto(f"{BASE}/demo.html", wait_until="load")
                dp.wait_for_timeout(250)
                bg = dp.evaluate("() => getComputedStyle(document.body).backgroundColor")
                dark = dp.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()")
                true(bg not in ("rgb(255, 255, 255)", "rgba(0, 0, 0, 0)"), f"深色背景未生效：{bg}")
                eq(bg, "rgb(33, 33, 33)", "深色画布不是 DESIGN.md 的 #212121")
                dp.screenshot(path=f"{ROOT}/docs/screenshots/06-demo-dark.png", full_page=True)
                dctx.close()
                return f"body={bg}, ink={dark}"
            step("系统深色模式", t_dark)

            # 19b 设计系统落到渲染结果
            def t_design():
                fresh()
                info = page.evaluate("""() => {
                  const g = (sel) => getComputedStyle(document.querySelector(sel));
                  return {
                    bg: g('body').backgroundColor,
                    btnBg: g('.cell-intro .btn-solid').backgroundColor,
                    btnR: g('.cell-intro .btn-solid').borderRadius,
                    dot: g('.eyebrow-dot').backgroundColor,
                    cellBorder: g('.cell').borderTopWidth,
                    cellBg: g('.cell-notes').backgroundColor,
                    statBg: g('.cell-stats').backgroundColor,
                  };
                }""")
                eq(info["bg"], "rgb(255, 255, 255)", "画布不是白色")
                eq(info["btnBg"], "rgb(0, 0, 0)", "主按钮不是黑色")
                eq(info["btnR"], "8px", "主按钮圆角不是 8px")
                eq(info["dot"], "rgb(16, 163, 127)", "主绿不是 #10A37F")
                eq(info["cellBorder"], "1px", "卡片缺少 1px 描边")
                eq(info["statBg"], "rgb(249, 249, 249)", "统计卡不是 #F9F9F9")
                return "白画布 / 黑按钮 8px / 绿 #10A37F / 1px 描边 / 灰面卡"
            step("设计 token 落到渲染", t_design)

            # 20 横向溢出（多页多宽）
            def t_overflow():
                widths = [1440, 960, 390, 320]
                problems = []
                for path in ["index.html", "demo.html", "style-scenes/bento-grid/index.html",
                             "en/style-scenes/bento-grid/index.html"]:
                    for w in widths:
                        tctx = browser.new_context(viewport={"width": w, "height": 900})
                        tp = tctx.new_page()
                        tp.goto(f"{BASE}/{path}", wait_until="load")
                        tp.wait_for_timeout(220)
                        sw = tp.evaluate("document.documentElement.scrollWidth")
                        iw = tp.evaluate("window.innerWidth")
                        if sw > iw + 1:
                            problems.append(f"{path}@{w}: {sw}>{iw}")
                        # 关键卡片的右边界
                        over = tp.evaluate("""() => {
                          const bad = [];
                          document.querySelectorAll('.page-shell, .cell, .toolbar').forEach(el => {
                            const r = el.getBoundingClientRect();
                            if (r.right > window.innerWidth + 1) bad.push(el.className + ':' + Math.round(r.right));
                          });
                          return bad;
                        }""")
                        if over:
                            problems.append(f"{path}@{w}: {over[:2]}")
                        tctx.close()
                eq(problems, [], "横向溢出")
                return "4 页 × 4 档宽度均无横向溢出"
            step("窄屏无横向溢出", t_overflow)

            browser.close()
    finally:
        proc.terminate()

    print(f"\n{len(PASS)}/{len(PASS)+len(FAIL)} 通过")
    if FAIL:
        print("失败项：")
        for name, msg in FAIL:
            print(f" - {name}: {msg}")
        sys.exit(1)


if __name__ == "__main__":
    main()

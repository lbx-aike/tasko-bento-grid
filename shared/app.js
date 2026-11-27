/* Tasko 便当盒工作台：内存状态 + 交互。
 * 状态只存在模块内的 state 对象，不写 localStorage / sessionStorage；
 * 刷新＝重来，工具栏重载/重置与视图切换都会回到初始状态。
 */
import { COPY, REFERENCE_BRANDS, STYLE_SCENES, preview } from "./brand.js";
import { ReferenceStyleScene, fullDayLabel } from "./renderer.js";

const BRAND = REFERENCE_BRANDS.tasko;
const SCENE = STYLE_SCENES["bento-grid"];
const pad2 = (n) => String(n).padStart(2, "0");

const now = new Date();
const TODAY = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

const SEED = {
  zh: {
    tasks: [
      { title: "整理 Q4 指标口径", time: "09:30", done: true },
      { title: "给设计评审留一版草稿", time: "11:00", done: false },
      { title: "把周报塞进第三格", time: "16:20", done: false },
      { title: "回看昨天的笔记", time: "20:00", done: false },
    ],
    notes: "格子不用填满，留白也算一种安排。\n\n明天：把评审纪要拆成三条任务。",
  },
  en: {
    tasks: [
      { title: "Align Q4 metric definitions", time: "09:30", done: true },
      { title: "Draft for the design review", time: "11:00", done: false },
      { title: "Fit the weekly report into box three", time: "16:20", done: false },
      { title: "Reread yesterday's notes", time: "20:00", done: false },
    ],
    notes: "Boxes don't all need filling — the gap is part of the layout.\n\nTomorrow: split the review notes into three tasks.",
  },
};

const pad = pad2;

function buildGrid(y, m, selected, todayIso) {
  const first = new Date(y, m, 1);
  const offset = (first.getDay() + 6) % 7; // 周一为一周起点
  const days = new Date(y, m + 1, 0).getDate();
  const weeks = Math.ceil((offset + days) / 7);
  const cells = [];
  for (let i = 0; i < weeks * 7; i += 1) {
    const d = i - offset + 1;
    if (d < 1 || d > days) {
      cells.push(null);
    } else {
      const iso = `${y}-${pad(m + 1)}-${pad(d)}`;
      cells.push({ d, iso, isToday: iso === todayIso, isSelected: iso === selected });
    }
  }
  return { weeks, days: cells };
}

export function createApp({ locale = "zh", mode = "live", chrome = "demo", home = "./index.html" } = {}) {
  const c = COPY[locale];
  const root = document.getElementById("scene-root");
  const stage = document.getElementById("scene-stage");
  const liveEl = document.getElementById("live");
  const alertEl = document.getElementById("alert");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 允许 ?theme=dark / light 直接落到某个配色，便于分享与截图；
  // 不写存储，刷新后回到系统偏好。
  const forced = new URLSearchParams(location.search).get("theme");
  if (forced === "dark" || forced === "light") document.documentElement.setAttribute("data-theme", forced);

  let seq = 1;
  let state;

  const seed = SEED[locale];

  function freshState() {
    const d = new Date();
    return {
      view: "scene",
      identity: null,
      month: { y: d.getFullYear(), m: d.getMonth() },
      selected: TODAY,
      tasks: seed.tasks.map((t, i) => ({ id: `t${i + 1}`, date: TODAY, ...t })),
      notes: seed.notes,
      noteDraft: seed.notes,
      noteSaved: seed.notes,
      noteStatus: null,
    };
  }

  function derive() {
    state.todayIso = TODAY;
    state.grid = buildGrid(state.month.y, state.month.m, state.selected, TODAY);
    state.visibleTasks = state.tasks
      .filter((t) => t.date === state.selected)
      .sort((a, b) => Number(a.done) - Number(b.done) || a.time.localeCompare(b.time));
  }

  const scene = new ReferenceStyleScene({ locale, mode, home, variant: chrome === "cover" ? "cover" : chrome === "scene" ? "scene" : "demo" });

  function render() {
    derive();
    const focusKey = focusDescriptor();
    root.innerHTML = scene.render(state);
    applyChromeState();
    restoreFocus(focusKey);
  }

  function focusDescriptor() {
    const el = document.activeElement;
    if (!el || !root.contains(el)) return null;
    const keys = ["data-nav", "data-action", "data-date", "data-toggle", "data-remove"];
    for (const k of keys) {
      if (el.hasAttribute(k)) return { sel: `[${k}="${el.getAttribute(k)}"]`, id: el.id || null };
    }
    if (el.id) return { sel: `#${el.id}`, id: el.id };
    if (el.classList.contains("note-input")) return { sel: ".note-input", id: null };
    if (el.classList.contains("task-input")) return { sel: ".task-input", id: null };
    return null;
  }

  function restoreFocus(desc) {
    if (!desc) return;
    if (document.querySelector("dialog[open]")) return;
    const el = root.querySelector(desc.sel) || (desc.id ? root.querySelector(`#${desc.id}`) : null);
    if (el && typeof el.focus === "function") el.focus({ preventScroll: true });
  }

  function say(msg) {
    if (!liveEl || !msg) return;
    liveEl.textContent = "";
    window.setTimeout(() => {
      liveEl.textContent = msg;
    }, 30);
  }

  function alertMsg(msg) {
    if (!alertEl) return;
    alertEl.textContent = "";
    window.setTimeout(() => {
      alertEl.textContent = msg;
    }, 30);
  }

  function applyChromeState() {
    // 工具栏的 aria 状态与视图切换按钮
    document.querySelectorAll("[data-view-btn]").forEach((btn) => {
      const on = btn.getAttribute("data-view-btn") === state.view;
      btn.setAttribute("aria-pressed", String(on));
      btn.classList.toggle("is-on", on);
    });
    const modeLabel = document.querySelector("[data-mode-label]");
    if (modeLabel) modeLabel.textContent = state.view === "workspace" ? c.toolbar.viewWork : c.toolbar.viewScene;
    if (stage) stage.setAttribute("data-weeks", String(state.grid.weeks));
  }

  function resetData() {
    const keepIdentity = state.identity;
    const view = state.view;
    state = freshState();
    state.identity = keepIdentity;
    state.view = view;
  }

  function resetAll({ announce } = {}) {
    state = freshState();
    render();
    if (announce) say(announce);
  }

  function enterWorkspace(identity) {
    state.identity = identity;
    resetData();
    state.view = "workspace";
    state.identity = identity;
    render();
  }

  function monthLabelLong(y, m) {
    return locale === "en"
      ? `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m]} ${y}`
      : `${y} 年 ${m + 1} 月`;
  }

  function shiftMonth(delta) {
    const d = new Date(state.month.y, state.month.m + delta, 1);
    state.month = { y: d.getFullYear(), m: d.getMonth() };
    const daysIn = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const day = Math.min(Number(state.selected.slice(-2)), daysIn);
    state.selected = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(day)}`;
    render();
    say(`${monthLabelLong(d.getFullYear(), d.getMonth())} · ${fullDayLabel(state.selected, locale)}`);
  }

  function selectDate(iso) {
    state.selected = iso;
    const y = Number(iso.slice(0, 4));
    const m = Number(iso.slice(5, 7)) - 1;
    if (y !== state.month.y || m !== state.month.m) state.month = { y, m };
    render();
    say(fullDayLabel(iso, locale));
  }

  function addTask(title) {
    const clean = title.trim().slice(0, 48);
    if (!clean) {
      const input = root.querySelector(".task-input");
      if (input) {
        input.setAttribute("aria-invalid", "true");
        input.focus();
      }
      alertMsg(c.tasks.required);
      return;
    }
    const time = `${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`;
    state.tasks.push({ id: `t${Date.now()}${seq++}`, title: clean, time, date: state.selected, done: false });
    render();
    const input = root.querySelector(".task-input");
    if (input) {
      input.value = "";
      input.removeAttribute("aria-invalid");
      input.focus();
    }
    say(`${c.live.taskAdded} ${clean}`);
  }

  function toggleTask(id) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    t.done = !t.done;
    render();
    say(`${t.done ? c.live.taskDone : c.live.taskUndone} ${t.title}`);
    const box = root.querySelector(`[data-toggle="${id}"]`);
    if (box) box.focus({ preventScroll: true });
  }

  function removeTask(id) {
    const t = state.tasks.find((x) => x.id === id);
    state.tasks = state.tasks.filter((x) => x.id !== id);
    render();
    say(`${c.live.taskRemoved} ${t ? t.title : ""}`.trim());
  }

  function saveNote() {
    const ta = root.querySelector(".note-input");
    const text = ta ? ta.value : state.noteDraft;
    state.notes = text;
    state.noteDraft = text;
    state.noteSaved = text;
    state.noteStatus = "saved";
    render();
    say(c.live.saved);
  }

  function clearNote() {
    state.notes = "";
    state.noteDraft = "";
    state.noteStatus = "dirty";
    render();
    const ta = root.querySelector(".note-input");
    if (ta) ta.focus();
    say(locale === "en" ? "Note cleared locally; not saved yet." : "笔记已在本地清空，尚未保存。");
  }

  /* ---------------- 弹层 ---------------- */

  function dialogsHTML() {
    return `
      <dialog class="dlg" id="dlg-signup" aria-labelledby="dlg-signup-title" aria-describedby="dlg-signup-desc">
        <form class="dlg-form" id="signup-form" novalidate>
          <header class="dlg-head">
            <h2 id="dlg-signup-title">${c.dialog.signupTitle}</h2>
            <button class="dlg-x" type="button" data-close aria-label="${c.dialog.close}"><span aria-hidden="true">×</span></button>
          </header>
          <p class="dlg-desc" id="dlg-signup-desc">${c.dialog.signupDesc}</p>
          <div class="field">
            <label class="field-label" for="su-name">${c.dialog.nameLabel}</label>
            <input class="field-input" id="su-name" name="name" type="text" autocomplete="off" maxlength="12" data-autofocus
              aria-describedby="su-name-err" placeholder="${c.dialog.namePlaceholder}">
            <p class="field-err" id="su-name-err" role="alert"></p>
          </div>
          <div class="field">
            <label class="field-label" for="su-email">${c.dialog.emailLabel}</label>
            <input class="field-input" id="su-email" name="email" type="email" autocomplete="off"
              aria-describedby="su-email-err" placeholder="${c.dialog.emailPlaceholder}">
            <p class="field-err" id="su-email-err" role="alert"></p>
          </div>
          <div class="field field-check">
            <input class="field-box" id="su-consent" name="consent" type="checkbox" aria-describedby="su-consent-err">
            <label class="field-checklabel" for="su-consent">${c.dialog.consent}</label>
            <p class="field-err" id="su-consent-err" role="alert"></p>
          </div>
          <footer class="dlg-foot">
            <button class="btn btn-quiet" type="button" data-close>${c.dialog.cancel}</button>
            <button class="btn btn-solid" type="submit">${c.dialog.submit}</button>
          </footer>
        </form>
      </dialog>

      <dialog class="dlg" id="dlg-login" aria-labelledby="dlg-login-title" aria-describedby="dlg-login-desc">
        <div class="dlg-body">
          <header class="dlg-head">
            <h2 id="dlg-login-title">${c.dialog.loginTitle}</h2>
            <button class="dlg-x" type="button" data-close aria-label="${c.dialog.close}"><span aria-hidden="true">×</span></button>
          </header>
          <p class="dlg-desc" id="dlg-login-desc">${c.dialog.loginDesc}</p>
          <footer class="dlg-foot">
            <button class="btn btn-quiet" type="button" data-close>${c.dialog.cancel}</button>
            <button class="btn btn-solid" type="button" data-demo-login>${c.dialog.loginDemo}</button>
          </footer>
        </div>
      </dialog>

      <dialog class="dlg" id="dlg-state" aria-labelledby="dlg-state-title" aria-describedby="dlg-state-desc">
        <div class="dlg-body">
          <header class="dlg-head">
            <h2 id="dlg-state-title">${c.dialog.stateTitle}</h2>
            <button class="dlg-x" type="button" data-close aria-label="${c.dialog.close}"><span aria-hidden="true">×</span></button>
          </header>
          <p class="dlg-desc" id="dlg-state-desc">${c.dialog.stateDesc}</p>
          <p class="dlg-hint">${c.dialog.closeHint}</p>
          <footer class="dlg-foot">
            <button class="btn btn-solid" type="button" data-close>${c.dialog.close}</button>
          </footer>
        </div>
      </dialog>`;
  }

  let opener = null;

  function openDialog(id) {
    const dlg = document.getElementById(id);
    if (!dlg) return;
    opener = document.activeElement;
    dlg.showModal();
    const first = dlg.querySelector("[data-autofocus]") || dlg.querySelector("input, textarea, button:not(.dlg-x)");
    if (first) first.focus();
  }

  function closeDialog(dlg) {
    if (!dlg || !dlg.open) return;
    dlg.close();
    if (opener && typeof opener.focus === "function" && document.contains(opener)) {
      opener.focus({ preventScroll: true });
    }
    opener = null;
  }

  function validateSignup(form) {
    const name = form.elements.name;
    const email = form.elements.email;
    const consent = form.elements.consent;
    const errName = document.getElementById("su-name-err");
    const errEmail = document.getElementById("su-email-err");
    const errConsent = document.getElementById("su-consent-err");
    let firstBad = null;

    const nameOk = name.value.trim().length >= 1 && name.value.trim().length <= 12;
    errName.textContent = nameOk ? "" : c.dialog.nameError;
    name.setAttribute("aria-invalid", String(!nameOk));
    if (!nameOk) firstBad = firstBad || name;

    const emailOk = !email.value.trim() || /^\S+@\S+\.\S+$/.test(email.value.trim());
    errEmail.textContent = emailOk ? "" : c.dialog.emailError;
    email.setAttribute("aria-invalid", String(!emailOk));
    if (!emailOk) firstBad = firstBad || email;

    errConsent.textContent = consent.checked ? "" : c.dialog.consentError;
    consent.setAttribute("aria-invalid", String(!consent.checked));
    if (!consent.checked) firstBad = firstBad || consent;

    if (firstBad) {
      firstBad.focus();
      alertMsg(locale === "en" ? "Please fix the highlighted fields." : "请先修正标出的字段。");
      return null;
    }
    return { name: name.value.trim(), email: email.value.trim() || null, demo: true };
  }

  /* ---------------- 事件 ---------------- */

  function onAction(action, el) {
    switch (action) {
      case "start":
        if (state.view === "workspace") {
          state.view = "scene";
          resetData();
          render();
          say(c.live.mode);
        } else {
          enterWorkspace(null);
          say(c.live.signedIn);
        }
        break;
      case "exit":
        state.view = "scene";
        resetData();
        render();
        say(c.live.mode);
        break;
      case "signup":
        openDialog("dlg-signup");
        break;
      case "login":
        openDialog("dlg-login");
        break;
      case "about":
        openDialog("dlg-state");
        break;
      case "prev-month":
        shiftMonth(-1);
        break;
      case "next-month":
        shiftMonth(1);
        break;
      case "today": {
        const d = new Date();
        state.month = { y: d.getFullYear(), m: d.getMonth() };
        state.selected = TODAY;
        render();
        const btn = root.querySelector(`[data-date="${TODAY}"]`);
        if (btn) btn.focus({ preventScroll: true });
        say(c.live.navToday);
        break;
      }
      case "save-note":
        saveNote();
        break;
      case "clear-note":
        clearNote();
        break;
      case "reset":
        resetAll({ announce: c.live.reset });
        document.getElementById("scene-root").scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
        break;
      case "reload":
        resetAll({ announce: c.live.reload });
        break;
      case "theme":
        toggleTheme();
        break;
      case "view-scene":
      case "view-work":
        if ((action === "view-scene" ? "scene" : "workspace") !== state.view) {
          if (action === "view-work") enterWorkspace(state.identity);
          else {
            state.view = "scene";
            resetData();
            render();
          }
          say(c.live.mode);
        }
        break;
      default:
        break;
    }
  }

  function onDelegatedClick(e) {
    const closeBtn = e.target.closest("[data-close]");
    if (closeBtn) {
      closeDialog(closeBtn.closest("dialog"));
      return;
    }
    const demoLogin = e.target.closest("[data-demo-login]");
    if (demoLogin) {
      closeDialog(demoLogin.closest("dialog"));
      enterWorkspace(null);
      say(c.live.signedIn);
      return;
    }
    const actionEl = e.target.closest("[data-action]");
    if (actionEl) {
      onAction(actionEl.getAttribute("data-action"), actionEl);
      return;
    }
    const navEl = e.target.closest("[data-nav]");
    if (navEl) {
      const kind = navEl.getAttribute("data-nav");
      document.querySelectorAll(".nav-item").forEach((n) => n.classList.toggle("is-on", n === navEl));
      if (kind === "today") onAction("today");
      if (kind === "calendar") {
        root.querySelector(".cell-cal").scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
        const sel = root.querySelector('.cal-day[aria-pressed="true"]') || root.querySelector(".cal-day:not(.is-void)");
        if (sel) sel.focus({ preventScroll: true });
        say(c.calendar.selected);
      }
      if (kind === "tasks") {
        root.querySelector(".cell-tasks").scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
        const input = root.querySelector(".task-input");
        if (input) input.focus({ preventScroll: true });
      }
      if (kind === "notes") {
        root.querySelector(".cell-notes").scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
        const ta = root.querySelector(".note-input");
        if (ta) ta.focus({ preventScroll: true });
      }
      return;
    }
    const day = e.target.closest("[data-date]");
    if (day) {
      selectDate(day.getAttribute("data-date"));
      return;
    }
    const remove = e.target.closest("[data-remove]");
    if (remove) {
      removeTask(remove.getAttribute("data-remove"));
    }
  }

  function onDelegatedChange(e) {
    const toggle = e.target.closest("[data-toggle]");
    if (toggle) toggleTask(toggle.getAttribute("data-toggle"));
  }

  function onDelegatedInput(e) {
    if (e.target.matches(".note-input")) {
      state.noteDraft = e.target.value;
      state.noteStatus = e.target.value === state.noteSaved ? null : "dirty";
      const count = root.querySelector("[data-note-count]");
      if (count) count.textContent = `${e.target.value.length} / 600 ${c.notes.chars}`;
      const status = root.querySelector("[data-note-status]");
      if (status) status.textContent = state.noteStatus === "dirty" ? c.notes.unsaved : "";
    }
    if (e.target.matches(".task-input")) {
      e.target.removeAttribute("aria-invalid");
    }
  }

  function onDelegatedSubmit(e) {
    if (e.target.matches("[data-task-form]")) {
      e.preventDefault();
      const input = e.target.querySelector(".task-input");
      addTask(input ? input.value : "");
      return;
    }
    if (e.target.id === "signup-form") {
      e.preventDefault();
      const who = validateSignup(e.target);
      if (!who) return;
      closeDialog(e.target.closest("dialog"));
      e.target.reset();
      enterWorkspace(who);
      say(c.live.signedIn);
    }
  }

  function onKeydown(e) {
    // 日历方向键
    const grid = e.target.closest("[data-cal-grid]");
    if (grid) {
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
      if (!step) return;
      const iso = e.target.getAttribute("data-date");
      if (!iso) return;
      e.preventDefault();
      const d = new Date(`${iso}T00:00:00`);
      d.setDate(d.getDate() + step);
      const nextIso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      state.month = { y: d.getFullYear(), m: d.getMonth() };
      state.selected = nextIso;
      render();
      const next = root.querySelector(`[data-date="${nextIso}"]`);
      if (next) next.focus({ preventScroll: true });
      say(fullDayLabel(nextIso, locale));
      return;
    }
    if (e.key === "Escape") {
      const dlg = document.querySelector("dialog[open]");
      if (dlg) closeDialog(dlg);
    }
  }

  function toggleTheme() {
    const html = document.documentElement;
    const current = html.getAttribute("data-theme") ||
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    const btn = document.querySelector('[data-action="theme"]');
    if (btn) {
      btn.setAttribute("aria-pressed", String(next === "dark"));
      btn.classList.toggle("is-on", next === "dark");
    }
    say(c.live.theme);
  }

  /* ---------------- 启动 ---------------- */

  state = freshState();
  derive();

  // 静态封面：只画图，不挂交互
  if (mode === "static") {
    root.innerHTML = scene.render(state);
    applyChromeState();
    root.querySelectorAll("button, input, textarea, select, a").forEach((el) => el.setAttribute("tabindex", "-1"));
    root.setAttribute("inert", "");
    // 封面页仍可切换深浅色，但不承载任何工作区操作
    document.addEventListener("click", (e) => {
      const themeBtn = e.target.closest('[data-action="theme"]');
      if (themeBtn) toggleTheme();
    });
    return;
  }

  document.body.insertAdjacentHTML("beforeend", dialogsHTML());
  render();

  document.addEventListener("click", onDelegatedClick);
  document.addEventListener("change", onDelegatedChange);
  document.addEventListener("input", onDelegatedInput);
  document.addEventListener("submit", onDelegatedSubmit);
  document.addEventListener("keydown", onKeydown);

  window.__tasko = {
    get state() {
      return state;
    },
    preview,
    brand: BRAND,
    scene: SCENE,
    reset: () => resetAll({ announce: c.live.reset }),
  };

  return { render, state: () => state };
}

export default createApp;

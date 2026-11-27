/* ReferenceStyleScene —— 首屏结构与素材的唯一渲染器。
 * 静态封面、详情演示、/style-scenes/bento-grid/ 与英文路由都用它出图，
 * 差异只有 mode（static / live）与 view（scene / workspace）。
 */
import { COPY, REFERENCE_BRANDS, STYLE_SCENES } from "./brand.js";

const BRAND = REFERENCE_BRANDS.tasko;
const SCENE = STYLE_SCENES["bento-grid"];

const snowPuzzle = `
<svg class="art-svg" viewBox="0 0 400 154" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="tky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0d0d0d"/>
      <stop offset="0.58" stop-color="#1f1f1f"/>
      <stop offset="1" stop-color="#4a4a4a"/>
    </linearGradient>
    <linearGradient id="snw" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#cfcfcf"/>
    </linearGradient>
    <linearGradient id="pnk" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#4d4d4d"/>
      <stop offset="1" stop-color="#1c1c1c"/>
    </linearGradient>
    <linearGradient id="far" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3d3d3d"/>
      <stop offset="1" stop-color="#262626"/>
    </linearGradient>
  </defs>
  <rect width="400" height="154" fill="url(#tky)"/>
  <circle cx="332" cy="36" r="15" fill="#ffffff" opacity="0.95"/>
  <circle cx="332" cy="36" r="24" fill="#ffffff" opacity="0.1"/>
  <circle cx="60" cy="30" r="1.6" fill="#d9d9d9" opacity="0.75"/>
  <circle cx="96" cy="18" r="1.1" fill="#d9d9d9" opacity="0.55"/>
  <circle cx="146" cy="40" r="1.3" fill="#d9d9d9" opacity="0.5"/>
  <circle cx="252" cy="20" r="1.2" fill="#d9d9d9" opacity="0.45"/>
  <path d="M-16 154 L70 68 L118 110 L158 82 L236 154 Z" fill="url(#far)" opacity="0.85"/>
  <path d="M68 154 L196 18 L312 154 Z" fill="url(#pnk)"/>
  <path d="M196 18 L168 74 l9 5 l8 -7 l9 9 l8 -6 l8 7 l8 -5 l9 8 l8 -7 L228 74 Z" fill="url(#snw)"/>
  <path d="M56 154 C104 128 146 144 172 126 C206 144 240 132 272 154 Z" fill="#d9d9d9" opacity="0.85"/>
  <path d="M0 96 H130 a14 14 0 1 1 28 0 H400" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="2.4"/>
  <path d="M0 96 H130 a14 14 0 1 1 28 0 H400" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="1.1"/>
  <path d="M252 0 V44 a14 14 0 1 0 0 28 V154" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="2.4"/>
  <path d="M252 0 V44 a14 14 0 1 0 0 28 V154" fill="none" stroke="rgba(255,255,255,0.46)" stroke-width="1.1"/>
</svg>`;

function ring(pct) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.min(1, Math.max(0, pct)));
  return `<svg class="ring" viewBox="0 0 56 56" aria-hidden="true" focusable="false">
    <circle cx="28" cy="28" r="${r}" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="5"/>
    <circle class="ring-fill" cx="28" cy="28" r="${r}" fill="none" stroke="currentColor" stroke-width="5"
      stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"
      transform="rotate(-90 28 28)"/>
  </svg>`;
}

const pad2 = (n) => String(n).padStart(2, "0");

function monthLabel(y, m, locale) {
  return locale === "en"
    ? `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m]} ${y}`
    : `${y} 年 ${m + 1} 月`;
}

function weekdays(locale) {
  return locale === "en"
    ? ["M", "T", "W", "T", "F", "S", "S"]
    : ["一", "二", "三", "四", "五", "六", "日"];
}

function fullDayLabel(iso, locale) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const wd = (date.getUTCDay() + 6) % 7;
  if (locale === "en") {
    const names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    return `${names[wd]}, ${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1]} ${d}, ${y}`;
  }
  return `${y} 年 ${m} 月 ${d} 日，周${["一", "二", "三", "四", "五", "六", "日"][wd]}`;
}

function taskRow(t, c, live) {
  const inner = `<span class="task-title">${t.title}</span><span class="task-time">${t.time}</span>`;
  if (!live) {
    return `<li class="task${t.done ? " is-done" : ""}" aria-hidden="true">
      <span class="task-check is-static${t.done ? " is-on" : ""}"></span>
      <span class="task-label">${inner}</span>
    </li>`;
  }
  return `<li class="task${t.done ? " is-done" : ""}" data-id="${t.id}">
    <input class="task-check" type="checkbox" id="task-${t.id}" data-toggle="${t.id}" ${t.done ? "checked" : ""}>
    <label class="task-label" for="task-${t.id}">${inner}<span class="sr-only">${c.tasks.doneLabel}</span></label>
    <button class="task-remove" type="button" data-remove="${t.id}" aria-label="${c.tasks.remove}：${t.title}">
      <span aria-hidden="true">×</span>
    </button>
  </li>`;
}

export class ReferenceStyleScene {
  constructor({ locale = "zh", mode = "live", home = "./index.html", variant = "demo" } = {}) {
    this.locale = locale === "en" ? "en" : "zh";
    this.mode = mode === "static" ? "static" : "live";
    this.home = home;
    this.variant = variant;
    this.c = COPY[this.locale];
  }

  /** 纯视图：把当前 state 画成首屏。 */
  render(state) {
    const c = this.c;
    const live = this.mode === "live";
    const work = state.view === "workspace";
    const monthName = monthLabel(state.month.y, state.month.m, this.locale);
    const weeks = state.grid.weeks;

    const act = (kind, label, cls = "btn btn-ghost", attr = "") =>
      live
        ? `<button class="${cls}" type="button" data-action="${kind}" ${attr}>${label}</button>`
        : `<span class="${cls} is-static" aria-hidden="true">${label}</span>`;

    const list = state.visibleTasks || state.tasks;
    const doneCount = list.filter((t) => t.done).length;
    const total = list.length;
    const pct = total ? doneCount / total : 0;

    return `
<div class="scene" data-mode="${this.mode}" data-view="${state.view}" data-variant="${this.variant}" data-locale="${this.locale}">
  <header class="scene-head">
    <a class="brand" href="${this.home}">
      <span class="brand-mark" aria-hidden="true">${BRAND.mark}</span>
      <span class="brand-name">${BRAND.name}</span>
      <span class="brand-sub">${c.brandSub}</span>
    </a>
    <nav class="scene-nav" aria-label="${c.navLabel}">
      ${Object.entries(c.nav)
        .map(([k, v], i) =>
          live
            ? `<button class="nav-item${i === 0 ? " is-on" : ""}" type="button" data-nav="${k}">${v}</button>`
            : `<span class="nav-item${i === 0 ? " is-on" : ""}" aria-hidden="true">${v}</span>`
        )
        .join("")}
    </nav>
    <div class="scene-head-actions">
      ${live ? `<button class="btn btn-quiet" type="button" data-action="login">${c.login}</button>` : `<span class="btn btn-quiet is-static" aria-hidden="true">${c.login}</span>`}
      ${act("start", work ? c.workspace.exit : c.start, "btn btn-solid")}
    </div>
  </header>

  <div class="tasko-body" id="scene-main" tabindex="-1" data-weeks="${weeks}">
    <section class="cell cell-intro" data-cell="intro" aria-labelledby="intro-title">
      <div class="intro-top">
        <span class="eyebrow"><i class="eyebrow-dot" aria-hidden="true"></i>${work ? c.workspace.eyebrow : c.intro.eyebrow}</span>
        <span class="stamp" aria-hidden="true">${this.locale === "en" ? "BENTO 04" : "便当盒 04"}</span>
      </div>
      <h1 class="intro-title" id="intro-title">${
        work
          ? `${c.workspace.greet}，<span class="intro-name">${state.identity ? state.identity.name : c.workspace.name}</span>`
          : c.intro.line
      }</h1>
      <p class="intro-lede">${work ? c.workspace.lede : c.intro.lede}</p>
      <div class="intro-actions">
        ${work ? act("exit", c.workspace.exit, "btn btn-solid") : act("start", c.start, "btn btn-solid")}
        ${work ? act("about", c.dialog.stateTitle, "btn btn-ghost") : act("signup", c.signup, "btn btn-ghost btn-underline")}
      </div>
      <div class="intro-foot">
        <span class="intro-meta">${c.intro.meta}</span>
        <span class="intro-grid-note" aria-hidden="true">${this.locale === "en" ? "9 boxes · 6 types · 0 sync" : "9 格 · 6 类 · 0 同步"}</span>
      </div>
    </section>

    <section class="cell cell-cal" data-cell="calendar" aria-labelledby="cal-title">
      <div class="cal-head">
        <div>
          <span class="cell-label" id="cal-title">${c.calendar.label}</span>
          <div class="cal-month" data-cal-month>${monthName}</div>
        </div>
        <div class="cal-nav">
          ${
            live
              ? `<button class="icon-btn" type="button" data-action="prev-month" aria-label="${c.calendar.prev}"><span aria-hidden="true">‹</span></button>
                 <button class="icon-btn" type="button" data-action="next-month" aria-label="${c.calendar.next}"><span aria-hidden="true">›</span></button>`
              : `<span class="icon-btn is-static" aria-hidden="true">‹</span><span class="icon-btn is-static" aria-hidden="true">›</span>`
          }
        </div>
      </div>
      <div class="cal-week" aria-hidden="true">${weekdays(this.locale).map((w) => `<span>${w}</span>`).join("")}</div>
      <div class="cal-grid" data-cal-grid data-weeks="${weeks}" role="group" aria-label="${monthName}">${state.grid.days
        .map((d) => {
          if (!d) return `<span class="cal-day is-void" aria-hidden="true"></span>`;
          const sel = d.iso === state.selected;
          return live
            ? `<button class="cal-day${sel ? " is-sel" : ""}${d.isToday ? " is-today" : ""}" type="button" data-date="${d.iso}"
                 aria-label="${fullDayLabel(d.iso, this.locale)}" aria-pressed="${sel}" ${d.isToday ? 'aria-current="date"' : ""}>
                 <span class="cal-num">${d.d}</span>${d.isToday ? '<i class="cal-now" aria-hidden="true"></i>' : ""}
               </button>`
            : `<span class="cal-day${sel ? " is-sel" : ""}${d.isToday ? " is-today" : ""}" aria-hidden="true"><span class="cal-num">${d.d}</span>${d.isToday ? '<i class="cal-now"></i>' : ""}</span>`;
        })
        .join("")}</div>
      <div class="cal-foot">
        <span class="cal-picked" data-cal-picked>${fullDayLabel(state.selected, this.locale)}</span>
        <span class="cal-count" data-cal-count>${(state.visibleTasks || []).length} ${this.locale === "en" ? "items" : "条"}</span>
        ${live ? `<button class="link-btn" type="button" data-action="today">${c.calendar.today}</button>` : `<span class="link-btn is-static" aria-hidden="true">${c.calendar.today}</span>`}
      </div>
    </section>

    <aside class="cell cell-stats" data-cell="stats" aria-labelledby="stats-title">
      <span class="cell-label" id="stats-title">${c.stats.label}</span>
      <div class="stat-main">
        <div class="stat-figure">
          <span class="stat-done" data-stat-done>${doneCount}</span>
          <span class="stat-total"><b>/</b>${total}</span>
        </div>
        <div class="stat-ring" data-stat-ring>${ring(pct)}</div>
      </div>
      <div class="stat-progress">
        <div class="stat-bar" aria-hidden="true"><i style="width:${(pct * 100).toFixed(1)}%"></i></div>
        <span class="stat-rest" data-stat-note>${total - doneCount > 0 ? (this.locale === "en" ? `${total - doneCount} left` : `还剩 ${total - doneCount} 条`) : (this.locale === "en" ? "all done" : "已清空")}</span>
      </div>
      <div class="stat-sub">
        <div class="stat-line"><span>${c.stats.streak}</span><b>6</b><span>${c.stats.streakUnit}</span></div>
        <div class="stat-line"><span>${c.stats.focus}</span><b>62</b><span>${c.stats.focusUnit}</span></div>
      </div>
    </aside>

    <figure class="cell cell-art" data-cell="art" aria-labelledby="art-cap">
      ${snowPuzzle}
      <figcaption id="art-cap" class="art-cap">
        <span class="art-thumb" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16"><path d="M4 6h6a3 3 0 1 0 0-4v12h6a3 3 0 1 1 0 4v-4h4v-6" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>
        </span>
        <span>${c.art.caption}</span>
        <em>${c.art.note}</em>
      </figcaption>
    </figure>

    <section class="cell cell-tasks" data-cell="tasks" aria-labelledby="tasks-title">
      <header class="cell-head">
        <h2 class="cell-title" id="tasks-title" tabindex="-1">${c.tasks.label}</h2>
        <span class="pill" data-task-count>${total} ${c.tasks.count}</span>
      </header>
      ${
        live
          ? `<form class="task-form" data-task-form novalidate>
               <label class="sr-only" for="task-input">${c.tasks.addLabel}</label>
               <input id="task-input" class="task-input" type="text" name="title" placeholder="${c.tasks.placeholder}" autocomplete="off" maxlength="48" aria-describedby="task-hint">
               <button class="btn btn-add" type="submit">${c.tasks.add}</button>
               <p class="sr-only" id="task-hint">${c.tasks.placeholder}</p>
             </form>`
          : `<div class="task-form is-static" aria-hidden="true"><span class="task-input is-static">${c.tasks.placeholder}</span><span class="btn btn-add is-static">${c.tasks.add}</span></div>`
      }
      <ul class="task-list" data-task-list>
        ${list.map((t) => taskRow(t, c, live)).join("")}
      </ul>
      <p class="task-empty" data-task-empty ${total ? "hidden" : ""}>${c.tasks.empty}</p>
    </section>

    <section class="cell cell-notes" data-cell="notes" aria-labelledby="notes-title">
      <header class="cell-head">
        <h2 class="cell-title" id="notes-title" tabindex="-1">${c.notes.label}</h2>
        <span class="note-status" data-note-status>${state.noteStatus === "dirty" ? c.notes.unsaved : state.noteStatus === "saved" ? c.notes.saved : ""}</span>
      </header>
      ${
        live
          ? `<label class="sr-only" for="note-input">${c.notes.label}</label>
             <textarea class="note-input" id="note-input" data-note maxlength="600" placeholder="${c.notes.placeholder}" aria-describedby="note-count">${state.noteDraft ?? state.notes}</textarea>`
          : `<div class="note-input is-static" aria-hidden="true">${state.notes}</div>`
      }
      <footer class="note-foot">
        <span class="note-count" id="note-count" data-note-count>${state.notes.length} / 600 ${c.notes.chars}</span>
        <span class="note-btns">
          ${
            live
              ? `<button class="btn btn-quiet btn-sm" type="button" data-action="clear-note">${c.notes.clear}</button>
                 <button class="btn btn-solid btn-sm" type="button" data-action="save-note">${c.notes.save}</button>`
              : `<span class="btn btn-quiet btn-sm is-static" aria-hidden="true">${c.notes.clear}</span><span class="btn btn-solid btn-sm is-static" aria-hidden="true">${c.notes.save}</span>`
          }
        </span>
      </footer>
    </section>
  </div>
</div>`;
  }
}

export { BRAND, SCENE, fullDayLabel, monthLabel, pad2, ring, snowPuzzle, weekdays };

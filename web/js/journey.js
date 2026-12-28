// One shader: its code in three forms, and the whole GPU running it.
import { h, $, choice, menu, slider, number } from "./dom.js";
import { EXAMPLES } from "../data/examples.js";
import { COUNTED } from "../data/counted.js";
import { lang, t } from "./lang.js";
import { PARAMS, START_GLSL, lesson as lessonOf } from "./lessons.js";
import { parse } from "./isa.js";
import { follow } from "./gpu.js";
import { setupOf } from "./inputs.js";
import { fit } from "./model.js";
import { quiz } from "./quiz.js";
import { compare } from "./compare.js";
import { leave, watch } from "./watch.js";
import { service, ask } from "./api.js";

/** The examples that are in view at once. */
const FIRST = ["axpy", "chase", "branch"];
export const steps = () => [["compile", t("Code", "代码")], ["execute", t("Run", "运行")]];
const saved = (() => { try { return JSON.parse(localStorage.getItem("inside-780m")) ?? {}; } catch { return {}; } })();
const state = { name: "axpy", lanes: 32, own: null, draft: saved.draft ?? START_GLSL, params: null };
let form, program;

function load() {
  const forms = state.name === "own" ? state.own : EXAMPLES[state.name];
  state.missing = !forms; // nobody has compiled it yet
  form = forms?.[state.lanes] ?? forms?.["32"] ?? EXAMPLES.axpy["32"];
  state.lanes = form.lanes;
  program = parse(form.isa);
  state.params = fresh();
}
/** The settings of the Run step at the start. */
const fresh = () => ({ groups: 512, slots: 16, level: "L2", pattern: undefined, trips: state.name === "poly" ? 16 : 4, place: [0, 0, 0], time: undefined, asked: false, ...PARAMS[state.name] });
/** What stands after the slash in the address: the example, and its wave size if that is 64. */
const address = (to) => `${to}/${state.name}${state.lanes === 64 ? "-64" : ""}`;
/** The state of the Run step, so that a link leads to the same moment: only what is not as at the start. */
function moment() {
  const { groups, slots, level, pattern, trips, place, time } = state.params, first = fresh(), list = [];
  if (groups !== first.groups) list.push(`groups=${groups}`);
  if (slots !== 16) list.push(`slots=${slots}`);
  if (level !== first.level) list.push(`data=${level}`);
  if (pattern !== first.pattern) list.push(`x=${pattern}`);
  if (trips !== first.trips) list.push(`trips=${trips}`);
  const moved = time !== undefined && time !== state.params.opening;
  if (state.params.asked) list.push(`wave=${place.join(".")}`);
  if (moved) list.push(`cycle=${Math.round(time)}`);
  return list.length ? `?${list.join("&")}` : "";
}
/** Where a step is. The Run step comes with its state, so that going to the code and back changes nothing. */
const link = (id) => `#${address(id)}${id === "execute" && !state.missing ? moment() : ""}`;
/** Writes the state into the address, and into the way from the code to the run. */
export function remember() {
  document.querySelectorAll("a[data-step]").forEach((a) => a.setAttribute("href", link(a.dataset.step)));
  try { history.replaceState(null, "", link(step)); } catch { /* a frame may forbid it, then the address just stays shorter */ }
}
function recall(text) {
  const asked = new URLSearchParams(text), params = state.params, whole = (key, low, high) => { const n = Math.round(+asked.get(key)); return asked.has(key) && n >= low && n <= high ? n : undefined; };
  const place = (asked.get("wave") ?? "").split(".").map(Number), first = fresh(), known = place.length === 3 && place.every((n, i) => Number.isInteger(n) && n >= 0 && n < [6, 4, 16][i]);
  Object.assign(params, { groups: whole("groups", 1, 1024) ?? first.groups, slots: whole("slots", 1, 16) ?? 16, trips: whole("trips", 1, 32) ?? first.trips, level: ["L0", "GL1", "L2", "DRAM"].includes(asked.get("data")) ? asked.get("data") : first.level, time: whole("cycle", 0, 1e7),
    pattern: ["mixed", "blocks", "same"].includes(asked.get("x")) ? asked.get("x") : first.pattern, place: known ? place : first.place, asked: known });
}
export function openAddress(place, to) {
  const [where, asked] = (place ?? "").split("?"), [name, lanes = "32"] = where.split("-");
  if (!(name in PARAMS || name === "own")) return;
  if (!form || name !== state.name || +lanes !== state.lanes) { state.name = name; state.lanes = +lanes === 64 ? 64 : 32; load(); }
  if (to === "execute") recall(asked ?? "");
}
const pick = (name) => { state.name = name; load(); location.hash = address(step); };
const lesson = () => (state.name === "own" ? undefined : lessonOf(state.name));
const section = (title, ...rest) => h("section", {}, h("h3", { text: title }), ...rest);

/* Code */
let lookUp = () => {}, sought = null;
export const onLookUp = (open) => { lookUp = open; };
/** Shows this example with waves of 32, and in the Code step the first line for which `test(form, line)` holds. */
export const seek = (name, test) => { state.name = name; state.lanes = 32; load(); sought = test; };

/** Where you write your own shader. Only the local service can compile it. `changed`: called when the text is no longer what was compiled. */
function editor(changed = () => {}) {
  if (!service) return h("p", { class: "note", text: t("Compiling your own code needs the local service: run server/serve.py of the project and open the address it prints. The examples above work without it.", "编译自己的代码需要在电脑上打开本地服务：运行项目里的 server/serve.py，再打开它给出的地址。上面的例子不需要它。") });
  const text = h("textarea", { id: "glsl", spellcheck: "false", "aria-label": t("GLSL source", "GLSL 源码") }), error = h("pre", { class: "error", role: "alert" });
  text.value = state.draft;
  text.addEventListener("input", () => { state.draft = text.value; if (state.own) { state.own = null; load(); changed(); } try { localStorage.setItem("inside-780m", JSON.stringify({ draft: state.draft })); } catch { /* private window */ } });
  const go = h("button", { type: "button", class: "main", text: t("Compile", "编译") });
  go.addEventListener("click", async () => {
    const glsl = text.value;
    go.disabled = text.readOnly = true; go.textContent = t("Compiling", "正在编译"); error.textContent = "";
    try {
      const forms = {};
      for (const lanes of [32, 64]) {
        try { forms[lanes] = await ask("compile", { glsl, lanes }); }
        catch (problem) { if (lanes === 32) throw problem; } // cooperative matrices exist only with 32 lanes
      }
      if (state.draft === glsl) { // not replaced by a copy of an example in the meantime
        state.own = forms;
        if (state.name === "own") { load(); if (!$("view-journey").hidden) render(); }
      }
    } catch (problem) { error.textContent = problem.message; }
    text.readOnly = false;
    go.disabled = false; go.textContent = t("Compile", "编译");
  });
  return h("div", {}, text, h("div", { class: "row" }, go, h("span", { class: "small", text: t("Storage buffers and push constants work, images do not.", "支持 storage buffer 和 push constant，不支持图像。") })), error);
}
function compile() {
  const own = state.name === "own";
  if (state.missing) return editor();
  const { stats } = form, panes = compare(form, program, lookUp);
  if (sought) panes.find(sought);
  sought = null;
  const rest = h("div", {}, panes,
    h("p", { class: "small", text: t(`${stats.vgprs} vector registers per wave, ${number(stats.lds)} B of shared memory per workgroup, ${stats.spilled || "no"} registers spilled to memory. ${form.driver} for gfx1103, optimized twice: by glslc -O, then fully by the driver.`, `每个波次 ${stats.vgprs} 个向量寄存器，每个工作组 ${number(stats.lds)} B 共享内存，${stats.spilled ? `${stats.spilled} 个寄存器放不下、存到了内存` : "没有寄存器被挤到内存"}。${form.driver}，目标 gfx1103，优化了两次：先是 glslc -O，再由驱动做完整优化。`) }),
    !own && service ? h("button", { type: "button", text: t("Edit a copy", "拿它来改"), onclick: () => { state.draft = form.glsl; state.own = null; pick("own"); } }) : "",
    own ? "" : quiz(state.name));
  return h("div", {}, own ? editor(() => { rest.remove(); $("onward").replaceChildren(); }) : h("p", { class: "lead", text: (state.lanes === 64 && lesson().see64) || lesson().see }), rest);
}

/* Run */
const execute = () => (state.missing ? editor() : h("div", {}, watch(state.name, form, program, state.params, remember, [checked(), service ? live() : ""]), quiz("execute")));

function live() {
  const usable = service?.run;
  if (!usable) return h("p", { class: "note", text: t(`This service can only compile, no 780M is connected. ${service.why?.[lang] ?? ""}`, `这个服务只能编译，还没有接上 780M。${service.why?.[lang] ?? ""}`) });
  const out = h("div", {}), groups = slider("run-groups", t("Workgroups", "工作组"), { min: 1, max: 1024, value: 1024 }, () => {});
  const go = h("button", { type: "button", class: "main", text: t("Run on the 780M", "在 780M 上运行") });
  go.addEventListener("click", async () => {
    go.disabled = true; go.textContent = t("Running", "正在运行");
    try {
      const wanted = +groups.querySelector("input").value;
      const got = await ask("run", { glsl: form.glsl, lanes: state.lanes, groups: wanted });
      const plan = fit({ vgprs: form.stats.vgprs, lds: form.stats.lds, local: form.local.reduce((a, b) => a * b, 1), lanes: state.lanes, groups: wanted });
      out.replaceChildren(
        h("div", { class: "totals" }, [[`${(got.median_ns / 1000).toFixed(1)} µs`, t("for one dispatch, median", "一个 dispatch，中位数")], [got.clock_mhz ? `${(got.clock_mhz / 1000).toFixed(2)} GHz` : t("Unknown", "未知"), t("clock during the run", "运行时的时钟")], [plan.rounds, t("rounds until all groups have run", "轮，才能放完所有工作组")]]
          .map(([value, text]) => h("div", {}, h("b", { text: value }), h("span", { text })))),
        h("p", { class: "verdict", text: got.matches === false ? t("The results differ from those of the CPU. Check that the shader is right before looking at its speed.", "结果和 CPU 上算的不一样，先查 shader 对不对，再看快慢。") : got.matches ? t("The first 16 results match those of the CPU.", "前 16 个结果和 CPU 上算的一样。") : t("The results were not checked: lavapipe on the CPU cannot do cooperative matrices of this size.", "结果没有核对：CPU 上的 lavapipe 不能算这种尺寸的 cooperative matrix。") }),
        h("p", { class: "small", text: t(`${got.device}, ${got.driver}, ${got.samples} samples, 5 % to 95 %: ${(got.p5_ns / 1000).toFixed(1)} to ${(got.p95_ns / 1000).toFixed(1)} µs. `, `${got.device}，${got.driver}，${got.samples} 次采样，5 % 到 95 % 是 ${(got.p5_ns / 1000).toFixed(1)} 到 ${(got.p95_ns / 1000).toFixed(1)} µs。`) + (got.clock_mhz && got.clock_mhz < 2600 ? t("The clock did not reach 2.8 GHz, so this time is too long.", "时钟没有升到 2.8 GHz，这个时间偏长。") : "") }));
    } catch (problem) { out.replaceChildren(h("pre", { class: "error", role: "alert", text: problem.message })); }
    go.disabled = false; go.textContent = t("Run on the 780M", "在 780M 上运行");
  });
  const tally = h("button", { type: "button", text: t("Read the counters", "数 counter") });
  tally.addEventListener("click", async () => {
    tally.disabled = true;
    try {
      const wanted = +groups.querySelector("input").value, got = await ask("counters", { glsl: form.glsl, lanes: state.lanes, groups: wanted });
      const known = Object.fromEntries(expected(wanted).map(([, ours, name]) => [name, ours]));
      out.replaceChildren(h("p", { text: t("The large number is what the hardware counted, the small one what the machine code predicts.", "左边是硬件数的，右边是由机器码推算的。") }),
        h("dl", { class: "counts" }, Object.entries(got.counters).map(([name, value]) => h("div", {}, h("dt", { text: name }), h("dd", {}, number(value), known[name] === undefined ? "" : h("small", { text: t(`  predicted ${number(known[name])}`, `  推算 ${number(known[name])}`) }))))),
        h("p", { class: "small", text: t("The clock is fixed at 938 MHz, so do not use these times as usual times. 0 bytes written does not mean that nothing was written: small amounts stay in L2 for a while. VALU Busy underrates matrix multiplies.", "时钟固定在 938 MHz，时间不能当成平时的时间。写内存显示 0 不等于没有写：少量数据会先留在 L2。VALU Busy 会低估矩阵乘。") }));
    } catch (problem) { out.replaceChildren(h("pre", { class: "error", role: "alert", text: problem.message })); }
    tally.disabled = false;
  });
  return section(t("Run it now", "现在跑一次"), groups, h("div", { class: "row" }, go, service.counters ? tally : ""), out);
}

/** What this many workgroups should add to each counter: [its name here, the number, its name in the capture]. */
function expected(groups) {
  // Only in escape do groups differ. Of the others one group is enough.
  const some = state.name === "escape" ? groups : 1, threads = form.local.reduce((a, b) => a * b, 1);
  const { waves } = follow(program.code, { lanes: state.lanes, threads, groups: some, setup: setupOf(state.name, threads, some, "mixed"), trips: state.params.trips });
  const times = new Float64Array(program.code.length);
  for (const { steps } of waves) for (const at of steps) times[at] += groups / some;
  const sum = (test) => program.code.reduce((all, one, at) => all + (test(one) ? times[at] : 0), 0);
  return [[t("Waves", "波次"), waves.length * (groups / some), "Waves"], [t("Vector instructions", "向量指令"), sum((one) => one.unit === "valu"), "VALU Instructions"], [t("Scalar instructions", "标量指令"), sum((one) => one.unit === "salu"), "SALU Instructions"], [t("Shared memory instructions", "共享内存指令"), sum((one) => one.unit === "lds"), "LDS Instructions"], [t("Load instructions", "读内存的指令"), sum((one) => one.unit === "vmem" && one.load), "VMEM Load Instructions"], [t("Store instructions", "写内存的指令"), sum((one) => one.unit === "vmem" && one.store), "VMEM Store Instructions"]];
}

/** The counters of a real dispatch next to what the machine code says. */
function checked() {
  const counted = state.lanes === 32 && COUNTED[state.name];
  if (!counted) return "";
  const rows = expected(1024), waves = rows[0][1] / 1024, vector = rows[1][1] / rows[0][1];
  return section(t("Counters: predicted and real", "counter：推算的和真机的"), h("p", { text: t(`Whenever a wave executes an instruction, its counter goes up by 1. 1024 workgroups × ${waves} waves × ${vector} vector instructions = ${number(rows[1][1])}. Captured on 2026-12-27.`, `每个波次执行一条指令，对应的计数器就加 1。1024 个工作组 × ${waves} 个波次 × ${vector} 条向量指令 = ${number(rows[1][1])}。2026-12-27 抓取。`) }),
    h("div", { class: "scroll" }, h("table", { class: "plain" }, h("thead", {}, h("tr", {}, ["", t("Predicted", "推算"), t("Real 780M", "真机")].map((text) => h("th", { scope: "col", text })))),
      h("tbody", {}, rows.map(([name, ours, counter]) => h("tr", {}, h("th", { scope: "row", text: name }), h("td", { text: number(ours) }), h("td", { text: number(counted[counter]) })))))));
}

const VIEWS = { compile, execute };
let step = "compile";
export function render(next = step) {
  const STEPS = steps();
  step = next;
  leave();
  if (!form) load();
  $("view-journey").dataset.step = step;
  // Three to begin with, the others in a menu.
  const named = Object.keys(PARAMS).map((name) => [name, lessonOf(name).name]), first = named.filter(([name]) => FIRST.includes(name)), others = named.filter(([name]) => !FIRST.includes(name));
  const inMenu = others.some(([name]) => name === state.name), more = menu("more", t("More examples", "更多例子"), [["", t("More examples", "更多例子")], ...others], inMenu ? state.name : "", (name) => { if (name) pick(name); });
  more.classList.toggle("chosen", inMenu);
  $("shader").replaceChildren(h("div", { class: "examples" }, choice(t("Example", "例子"), [...first, ...(service || state.name === "own" ? [["own", t("Your own", "自己写")]] : [])], state.name, pick), more),
    choice(t("Wave size", "波次宽度"), EXAMPLES[state.name]?.["64"] || state.own?.["64"] ? [[32, "32"], [64, "64"]] : [[32, "32"]], state.lanes, (lanes) => { const { groups, slots, level, pattern, trips } = state.params; state.lanes = lanes; load(); Object.assign(state.params, { groups, slots, level, pattern, trips }); location.hash = link(step); }));
  $("step-title").replaceChildren(...(state.name === "own" ? [t("Write your own shader", "自己写一个 shader")] : [lesson().title, h("small", { text: `${state.name}.comp` })]));
  $("steps").replaceChildren(...STEPS.map(([id, text]) => h("a", { "data-step": id, text, "aria-current": id === step ? "step" : undefined })));
  $("step").replaceChildren(VIEWS[step]());
  $("onward").replaceChildren(step === "compile" && !state.missing ? h("a", { class: "main", "data-step": "execute", text: t("Run it on the whole GPU", "放到整块 GPU 上运行") }) : "");
  remember();
}

// One shader from its source to the counters, in five steps.
import { h, s, $, choice, slider, quiz, number, still } from "./dom.js";
import { EXAMPLES } from "../data/examples.js";
import { RECORDED } from "../data/recorded.js";
import { COUNTED } from "../data/counted.js";
import { LESSONS, START_GLSL } from "./lessons.js";
import { UNITS, parse, explain, path } from "./isa.js";
import { CHIP, fit, floors } from "./model.js";
import { scene } from "./scene.js";
import { service, ask } from "./api.js";

export const STEPS = [["write", "写"], ["compile", "编译"], ["dispatch", "派发"], ["execute", "执行"], ["count", "数一数"]];
const saved = (() => { try { return JSON.parse(localStorage.getItem("inside-780m")) ?? {}; } catch { return {}; } })();
const state = { name: "axpy", lanes: 32, groups: 1024, own: null, draft: saved.draft ?? START_GLSL, last: null, params: null, ran: null };
let form, program;

function load() {
  const forms = state.name === "own" ? state.own : EXAMPLES[state.name];
  form = forms?.[state.lanes] ?? forms?.["32"] ?? EXAMPLES.axpy["32"];
  state.lanes = form.lanes;
  program = parse(form.isa);
  state.params = { waves: 4, level: "L2", trips: state.name === "poly" ? 16 : 4, ...LESSONS[state.name]?.params };
  state.last = state.ran = null;
}
const pick = (name) => { state.name = name; load(); render(); };
const lesson = () => LESSONS[state.name];
const section = (title, ...rest) => h("section", {}, h("h3", { text: title }), ...rest);
const wavesPerGroup = () => Math.ceil(form.local.reduce((a, b) => a * b, 1) / state.lanes);

/* Write */
function write() {
  const own = state.name === "own", editor = h("textarea", { id: "glsl", spellcheck: "false", "aria-label": "GLSL 源码", readonly: !own });
  editor.value = own ? state.draft : form.glsl;
  editor.addEventListener("input", () => { state.draft = editor.value; try { localStorage.setItem("inside-780m", JSON.stringify({ draft: state.draft })); } catch { /* private window */ } });
  const error = h("pre", { class: "error", role: "alert" });
  const go = h("button", { type: "button", class: "main", text: "编译" });
  go.addEventListener("click", async () => {
    go.disabled = true; go.textContent = "正在编译"; error.textContent = "";
    try {
      const forms = {};
      for (const lanes of [32, 64]) {
        try { forms[lanes] = await ask("compile", { glsl: editor.value, lanes }); }
        catch (problem) { if (lanes === 32) throw problem; } // cooperative matrices exist only with 32 lanes
      }
      state.own = forms; load(); location.hash = "compile";
    } catch (problem) { error.textContent = problem.message; }
    go.disabled = false; go.textContent = "编译";
  });
  const threads = form.local.reduce((a, b) => a * b, 1), shown = Math.min(threads, 256);
  const pack = h("div", { class: "threads" }, Array.from({ length: Math.ceil(shown / state.lanes) }, (_, wave) =>
    h("div", {}, h("span", { text: `波次 ${wave}` }), h("div", {}, Array.from({ length: Math.min(state.lanes, shown - wave * state.lanes) }, () => h("i"))))));
  return h("div", { class: "two" },
    h("div", {}, editor, own ? h("div", { class: "row" }, service ? go : "", h("button", { type: "button", text: "换回开头的例子", onclick: () => { state.draft = START_GLSL; render(); } })) : "", error,
      own && !service ? h("p", { class: "note", text: "编译自己的代码需要在电脑上打开本地服务：在仓库目录运行 python3 server/serve.py，再打开它给出的地址。没有服务时，可以用上面 7 个已经编译好的例子。" }) : "",
      own ? h("p", { class: "small", text: "支持 storage buffer 和 push constant，不支持图像。" }) : h("button", { type: "button", text: "拿它来改", onclick: () => { state.draft = form.glsl; pick("own"); } })),
    h("div", {}, lesson() ? section("看什么", h("p", { text: (state.lanes === 64 && lesson().see64) || lesson().see })) : "",
      section(`你写的是 1 个线程，硬件一次跑 ${state.lanes} 个`,
        h("p", { text: `一个工作组有 ${threads} 个线程，每 ${state.lanes} 个捆成一个波次，共 ${wavesPerGroup()} 个波次。同一个波次的线程一起执行同一条指令。` }), pack),
      lesson() ? quiz(lesson().quiz) : ""));
}

/* Compile */
function compile() {
  const words = h("p", { class: "now", role: "status" });
  const mix = {};
  for (const one of program.code) mix[one.unit] = (mix[one.unit] ?? 0) + 1;
  const choose = (line, one) => {
    isa.querySelector(".here")?.classList.remove("here");
    line.classList.add("here");
    words.replaceChildren(h("b", { text: `${UNITS[one.unit].name}：` }), explain(one));
  };
  const isa = h("ol", { class: "isa" }, program.code.map((one) => {
    const line = h("li", { class: `u-${one.unit}${one.matrix ? " matrix" : ""}` },
      h("button", { type: "button", onclick: () => choose(line, one) }, h("code", { text: one.text })));
    line.addEventListener("mouseenter", () => choose(line, one));
    return line;
  }));
  const { stats } = form;
  const most = program.code.findIndex((one) => one.matrix || one.unit === "vmem");
  choose(isa.children[Math.max(0, most)], program.code[Math.max(0, most)]);
  return h("div", {},
    h("div", { class: "three" },
      h("div", {}, h("h3", { text: "GLSL，你写的" }), h("pre", { text: form.glsl })),
      h("div", {}, h("h3", { text: "SPIR-V，交给驱动的" }), h("pre", { text: form.spirv })),
      h("div", {}, h("h3", { text: "RDNA3 机器码，真正执行的" }), h("div", { class: "dark" }, isa))),
    h("div", { class: "dark" }, words),
    h("div", { class: "mix", "aria-label": "指令的组成" }, Object.entries(mix).map(([unit, n]) => h("span", { class: `u-${unit}`, style: `flex:${n}` }, h("b", { text: n }), ` ${UNITS[unit].name}`))),
    h("div", { class: "totals" }, [[stats.vgprs, "个向量寄存器，每个波次"], [`${number(stats.lds)} B`, "共享内存，每个工作组"], [stats.spilled ? `${stats.spilled} 个` : "没有", "寄存器放不下、存到内存的（spill）"]]
      .map(([value, text]) => h("div", {}, h("b", { text: value }), h("span", { text })))),
    h("p", { class: "small", text: `编译器：${form.driver}，目标设为 780M（gfx1103）。真机上的驱动是 26.3.3，机器码可能有几条不同。` }));
}

/* Dispatch */
function dispatch() {
  const threads = form.local.reduce((a, b) => a * b, 1);
  const from = () => ({ vgprs: form.stats.vgprs, lds: form.stats.lds, local: threads, lanes: state.lanes, groups: state.groups });
  let now = from(), round = 0, timer = 0;
  const cells = [], picture = s("svg", { viewBox: "0 0 960 320", class: "scene", role: "img", "aria-label": "每个 WGP 上放了哪些工作组" });
  for (let wgp = 0; wgp < 6; ++wgp) {
    const x = 10 + (wgp % 3) * 318, y = wgp < 3 ? 8 : 166;
    picture.append(s("rect", { x, y, width: 306, height: 148, rx: 8, class: "cell" }), s("text", { x: x + 12, y: y + 24, "font-size": 17, class: "strong", text: `WGP ${wgp}` }));
    cells.push(Array.from({ length: 4 }, (_, simd) => Array.from({ length: 16 }, (_, slot) => {
      const cell = s("rect", { x: x + 12 + simd * 73 + (slot % 4) * 16, y: y + 38 + Math.floor(slot / 4) * 25, width: 14, height: 21, rx: 2, class: "lane" });
      picture.append(cell);
      return cell;
    })));
  }
  const head = h("p", { class: "now", role: "status" }), totals = h("div", { class: "totals" }), why = h("p", { class: "verdict" });
  const tones = ["#ffd035", "#ff8f5a", "#7f9bff", "#3fc9ae", "#f4efe2", "#e0604c", "#c9a2ff", "#a8d08d"];
  const draw = () => {
    const plan = fit(now);
    round = Math.min(round, Math.max(0, plan.rounds - 1));
    const here = !plan.atOnce ? 0 : round === plan.rounds - 1 ? plan.last : plan.atOnce;
    cells.forEach((simds, wgp) => {
      simds.forEach((slots) => slots.forEach((cell, slot) => { cell.style.fill = ""; cell.classList.toggle("shut", slot >= plan.perSimd); }));
      const groups = Math.floor(here / 6) + (wgp < here % 6 ? 1 : 0);
      for (let wave = 0; wave < groups * plan.wavesPerGroup; ++wave) {
        const cell = simds[wave % 4][Math.floor(wave / 4)];
        if (cell) cell.style.fill = tones[Math.floor(wave / plan.wavesPerGroup) % tones.length];
      }
    });
    if (!plan.atOnce) {
      head.textContent = "一个工作组都放不下：它要的寄存器或共享内存比一个 WGP 还多。"; totals.replaceChildren(); why.textContent = ""; return;
    }
    head.replaceChildren(h("b", { text: `第 ${round + 1} 轮，共 ${plan.rounds} 轮：` }), `这一轮有 ${here} 个工作组，最多放 ${plan.atOnce} 个。挨着的同色格子属于同一个工作组。`);
    totals.replaceChildren(...[[plan.perSimd, "个波次，每个 SIMD 放得下"], [plan.perWgp, "个工作组，每个 WGP 放得下"], [`${(plan.empty * 100).toFixed(0)} %`, "的位置，全程平均空着"]]
      .map(([value, text]) => h("div", {}, h("b", { text: value }), h("span", { text }))));
    why.textContent = { registers: "先用完的是寄存器。减少同时存活的变量，就能多放波次。", shared: "先用完的是共享内存。", slots: "先用完的是波次位，这是最好的情况。", groups: "碰到了每个 WGP 32 组的上限。把工作组做大一点。" }[plan.limit];
  };
  const play = () => {
    clearInterval(timer); round = 0; draw();
    timer = setInterval(() => { if (!picture.isConnected || round >= fit(now).rounds - 1) return clearInterval(timer); ++round; draw(); }, still() ? 0 : Math.max(60, Math.min(700, 5000 / fit(now).rounds)));
  };
  const change = (key, scale = 1) => (value) => { now[key] = value * scale; clearInterval(timer); draw(); if (key === "groups") state.groups = value; };
  const sliders = {
    groups: slider("groups", "工作组总数", { min: 1, max: 2048, value: now.groups }, change("groups")),
    vgprs: slider("vgprs", "每个波次的寄存器", { min: 8, max: 256, step: 8, value: now.vgprs }, change("vgprs")),
    lds: slider("lds", "每组的共享内存", { min: 0, max: 64, value: Math.ceil(now.lds / 1024), format: (n) => `${n} KiB` }, change("lds", 1024)),
    waves: slider("group-waves", "每组的波次", { min: 1, max: 32, value: wavesPerGroup(), format: (n) => `${n} 个` }, (n) => change("local")(n * now.lanes)),
  };
  const set = (next) => {
    now = next; sliders.groups.set(now.groups); sliders.vgprs.set(now.vgprs); sliders.lds.set(Math.ceil(now.lds / 1024)); sliders.waves.set(Math.ceil(now.local / now.lanes)); play();
  };
  const llama = h("p", { class: "note", hidden: true });
  const fact = (show) => {
    llama.hidden = !show;
    llama.textContent = "真机核对过：这个线性层抓到的录像里，前五轮各启动 12 组，第六轮启动 4 组，一共 1496 µs。把寄存器从 208 降到 160，看看轮数怎样变。";
  };
  draw();
  return h("div", {},
    h("div", { class: "row" }, h("button", { type: "button", class: "main", text: "一轮一轮放", onclick: play }),
      h("button", { type: "button", text: "这个 shader", onclick: () => { fact(false); set(from()); } }),
      h("button", { type: "button", text: "Llama 的 4 位线性层", onclick: () => { fact(true); set({ vgprs: 208, lds: 37 * 1024, local: 256, lanes: 32, groups: 64 }); } })),
    h("div", { class: "controls" }, Object.values(sliders)),
    h("div", { class: "dark" }, h("div", { class: "scroll" }, picture), head), llama, totals, why,
    quiz({ ask: "GPU 一轮放得下 12 组，现在有 16 组。时间大约是 12 组的几倍？", options: ["1.3 倍", "2 倍"], right: 1,
      why: "剩下的 4 组要单独再跑一轮，这一轮里三分之二的 GPU 空着。Llama 里就有这样的层。" }),
    h("p", { class: "small", text: "图上假设一轮全部结束才放下一轮。真实的派发器是一组结束就补一组，各组时间差不多时，看起来就是一轮一轮的。" }));
}

/* Execute */
const execute = () => scene(form, program, state.params, (run) => { state.last = run; });

/* Count */
const bar = (name, share, tone, note) => h("div", { class: "bar" }, h("span", { text: name }), h("div", {}, h("i", { style: `width:${Math.min(100, share * 100)}%;background:${tone}` })), h("b", { text: note ?? `${(share * 100).toFixed(0)} %` }));

function recorded() {
  const panel = h("div", {});
  const show = (i) => {
    const one = RECORDED[i], bytes = one.read + one.write;
    const least = floors({ matrix: one.matrix, valu: one.valu, bytes, cycles: one.cycles });
    const vector = one.matrix ? least.vector : one.valuBusy / 100;
    const verdict = least.memory > 1.1 ? "平时的时钟下，搬完这些字节的时间比算完还长，所以它在等内存。指令再少也没有用，只能少搬数据。"
      : one.matrix ? "内存只占三成，不是瓶颈。矩阵乘和其他向量指令加起来约七成，其余时间波次在等，或者位置空着。"
      : "向量单元一直在忙，平时搬数据的时间也差不多一样长：两边都到了头，要快就得既少算、又少搬。";
    const pipe = [["L0", one.hit[0]], ["GL1", one.hit[1]], ["L2", one.hit[2]]];
    panel.replaceChildren(
      h("div", { class: "dark pipe" }, pipe.map(([name, hit]) => h("div", {}, h("b", { text: name }), h("div", { class: "tank" }, h("i", { style: `height:${hit}%` })), h("span", { text: `命中 ${Math.round(hit)} %` }))),
        h("div", { class: "wide" }, h("b", { text: "内存" }), h("strong", { text: `${(one.read / 1e6).toFixed(0)} MB` }), h("span", { text: "读" }), h("strong", { text: `${(one.write / 1e6).toFixed(0)} MB` }), h("span", { text: "写" }))),
      h("p", { class: "verdict", text: verdict }),
      h("h4", { text: "时间下限占实际时间的多少" }),
      one.matrix ? bar("矩阵乘", least.matrix, "var(--orange)") : "", bar("向量指令", vector, "var(--hot)"), bar("内存，平时的时钟", least.memory, "var(--blue)"),
      h("h4", { text: "硬件数出来的数，每个 dispatch" }),
      h("dl", { class: "counts" }, [["波次", one.waves], ["向量指令", one.valu], ["标量指令", one.salu], ["共享内存指令", one.lds], ["读内存的指令", one.load], ["写内存的指令", one.store], ["GPU 忙的周期", one.cycles], ["这样的 dispatch", one.count]]
        .map(([name, value]) => h("div", {}, h("dt", { text: name }), h("dd", { text: number(value) })))),
      one.matrix ? h("p", { class: "note", text: `计数器 VALU Busy 说向量单元只忙了 ${one.valuBusy} %。不能信：它把一条矩阵乘算 1 个周期，实际占 34 个。` }) : "");
  };
  show(0);
  return section("真机录下来的 counter", h("p", { text: "Llama 3.2 1B 读入 2048 个 token，在这台 780M 上录的。换一个 shader，看瓶颈怎样变。" }),
    choice("shader", RECORDED.map((one, i) => [i, one.title]), 0, show), panel,
    h("p", { class: "small", text: "2026-12-23，Mesa 26.3.3，时钟固定在 938 MHz。内存一行按平时的 2.8 GHz 折算，超过 100 % 表示在等内存。" }));
}

function live() {
  const usable = service?.run;
  if (!usable) return h("p", { class: "note", text: service ? `这个服务只能编译，还没有接上 780M。${service.why ?? ""}` : "想看这个 shader 在真机上的时间，要从本地服务打开这一页，见仓库的 README。" });
  const out = h("div", {}), groups = slider("run-groups", "工作组", { min: 1, max: 4096, value: 1024 }, () => {});
  const go = h("button", { type: "button", class: "main", text: "在 780M 上运行" });
  go.addEventListener("click", async () => {
    go.disabled = true; go.textContent = "正在运行";
    try {
      const wanted = +groups.querySelector("input").value;
      const got = state.ran = await ask("run", { glsl: form.glsl, lanes: state.lanes, groups: wanted });
      const plan = fit({ vgprs: form.stats.vgprs, lds: form.stats.lds, local: form.local.reduce((a, b) => a * b, 1), lanes: state.lanes, groups: wanted });
      out.replaceChildren(
        h("div", { class: "totals" }, [[`${(got.median_ns / 1000).toFixed(1)} µs`, "一个 dispatch，中位数"], [got.clock_mhz ? `${(got.clock_mhz / 1000).toFixed(2)} GHz` : "未知", "运行时的时钟"], [plan.rounds, "轮，按派发那一步的算法"]]
          .map(([value, text]) => h("div", {}, h("b", { text: value }), h("span", { text })))),
        h("p", { class: "verdict", text: got.matches === false ? "结果和 CPU 上算的不一样，先查 shader 对不对，再看快慢。" : got.matches ? "前 16 个结果和 CPU 上算的一样。" : "结果没有核对：CPU 上的 lavapipe 不能算这种尺寸的 cooperative matrix。" }),
        h("p", { class: "small", text: `${got.device}，${got.driver}，${got.samples} 次采样，5 % 到 95 % 是 ${(got.p5_ns / 1000).toFixed(1)} 到 ${(got.p95_ns / 1000).toFixed(1)} µs。` + (got.clock_mhz && got.clock_mhz < 2600 ? "时钟没有升到 2.8 GHz，这个时间偏长。" : "") }));
    } catch (problem) { out.replaceChildren(h("pre", { class: "error", role: "alert", text: problem.message })); }
    go.disabled = false; go.textContent = "在 780M 上运行";
  });
  const tally = h("button", { type: "button", text: "数 counter" });
  tally.addEventListener("click", async () => {
    tally.disabled = true;
    try {
      const wanted = +groups.querySelector("input").value, got = await ask("counters", { glsl: form.glsl, lanes: state.lanes, groups: wanted });
      const waves = wanted * wavesPerGroup(), known = Object.fromEntries(expected().map(([, each, name]) => [name, each * waves]));
      out.replaceChildren(h("p", { text: "左边是硬件数的，右边是由机器码推算的。" }),
        h("dl", { class: "counts" }, Object.entries(got.counters).map(([name, value]) => h("div", {}, h("dt", { text: name }), h("dd", {}, number(value), known[name] === undefined ? "" : h("small", { text: `  推算 ${number(known[name])}` }))))),
        h("p", { class: "small", text: "时钟固定在 938 MHz，时间不能当成平时的时间。写内存显示 0 不等于没有写：少量数据会先留在 L2。VALU Busy 会低估矩阵乘。" }));
    } catch (problem) { out.replaceChildren(h("pre", { class: "error", role: "alert", text: problem.message })); }
    tally.disabled = false;
  });
  return h("div", {}, groups, h("div", { class: "row" }, go, service.counters ? tally : ""), out);
}

/** What one wave should add to each counter. */
function expected() {
  const order = path(program.code, state.params.trips).map((at) => program.code[at]);
  const sum = (test) => order.filter(test).length;
  return [["波次", 1, "Waves"], ["向量指令", sum((one) => one.unit === "valu"), "VALU Instructions"], ["标量指令", sum((one) => one.unit === "salu"), "SALU Instructions"], ["共享内存指令", sum((one) => one.unit === "lds"), "LDS Instructions"], ["读内存的指令", sum((one) => one.unit === "vmem" && one.load), "VMEM Load Instructions"], ["写内存的指令", sum((one) => one.unit === "vmem" && one.store), "VMEM Store Instructions"]];
}

/** The counters of a real dispatch next to what the machine code says. */
function checked() {
  const counted = state.lanes === 32 && COUNTED[state.name];
  if (!counted) return "";
  const waves = 1024 * wavesPerGroup();
  const rows = expected().map(([name, each, counter]) => ({ name, hardware: counted[counter], ours: each * waves }));
  return section("真机数过一次", h("p", { text: "1024 个工作组，2026-12-27 在 780M 上抓取。" }),
    h("dl", { class: "counts" }, rows.map(({ name, hardware, ours }) => h("div", {}, h("dt", { text: name }), h("dd", {}, number(hardware), h("small", { text: hardware === ours ? "  和推算一样" : `  推算 ${number(ours)}` }))))));
}

function count() {
  const rows = expected(), waves = state.groups * wavesPerGroup();
  return h("div", { class: "two" },
    h("div", {}, section(`你的 shader：${state.groups} 个工作组应该数出多少`,
      h("p", { text: "counter 不神秘：每个波次执行一条指令，对应的计数器就加 1。所以大部分数可以先自己算出来，再和硬件对。对不上的地方，就是值得查的地方。" }),
      h("dl", { class: "counts" }, rows.map(([name, each]) => h("div", {}, h("dt", { text: name }), h("dd", {}, number(each * waves), each !== 1 || name !== "波次" ? h("small", { text: ` = ${waves} × ${each}` }) : "")))),
      h("p", { class: "small", text: `由机器码推算。每组 ${wavesPerGroup()} 个波次${program.code.some((one) => one.branch && one.target <= one.at) ? `，循环按 ${state.params.trips} 圈算` : ""}。` })),
      checked(), section("在真机上跑一次", live()),
      quiz({ ask: "同一个 dispatch 单独跑一次，比连续跑一千次慢一倍多。先怀疑什么？", options: ["缓存没有预热", "时钟没有升上来", "驱动在编译"], right: 1,
        why: "780M 空闲时是 0.8 GHz，要连续忙约 0.13 秒才升到 2.8 GHz。" })),
    recorded());
}

const VIEWS = { write, compile, dispatch, execute, count };
let step = "write";
export function render(next = step) {
  step = next;
  if (!form) load();
  const names = [...Object.entries(LESSONS).map(([name, one]) => [name, one.title.split("：")[0]]), ["own", "自己写"]];
  $("shader").replaceChildren(choice("例子", names, state.name, pick),
    choice("波次宽度", EXAMPLES[state.name]?.["64"] || state.own?.["64"] ? [[32, "32"], [64, "64"]] : [[32, "32"]], state.lanes, (lanes) => { state.lanes = lanes; load(); render(); }));
  $("step-title").textContent = state.name === "own" ? "自己写一个 shader" : lesson().title;
  $("steps").replaceChildren(...STEPS.map(([id, text]) => h("a", { href: `#${id}`, text, "aria-current": id === step ? "step" : undefined })));
  $("step").replaceChildren(VIEWS[step]());
  const at = STEPS.findIndex(([id]) => id === step), after = STEPS[at + 1];
  $("onward").replaceChildren(at ? h("a", { href: `#${STEPS[at - 1][0]}`, text: `上一步：${STEPS[at - 1][1]}` }) : h("span"), after ? h("a", { class: "main", href: `#${after[0]}`, text: `下一步：${after[1]}` }) : h("a", { class: "main", href: "#labs", text: "去做实验" }));
}

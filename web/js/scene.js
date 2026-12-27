// Plays a simulated run: 16 waves on one SIMD, its units, and the way to the memory. Below it the time of every wave.
import { h, s, choice, slider, still, number, KINDS } from "./dom.js";
import { simulate, CHIP } from "./model.js";
import { UNITS, explain } from "./isa.js";

const LEVELS = ["L0", "GL1", "L2", "DRAM"];
const text = (x, y, words, size, cls = "", anchor = "start") => s("text", { x, y, "font-size": size, class: cls, "text-anchor": anchor, text: words });
const rect = (x, y, w, t, cls, r = 5) => s("rect", { x, y, width: w, height: t, rx: r, class: cls });
const colour = (kind) => KINDS[kind][1];

/** The state of a wave at a time: a part of its life, or nothing. */
const during = (wave, time) => wave.parts.find((part) => part.from <= time && time < part.to);

export function scene(form, program, params, changed) {
  const { code } = program, lanes = form.lanes;
  const perGroup = Math.ceil(form.local.reduce((a, b) => a * b, 1) / lanes);
  const loops = code.some((one) => one.branch && one.target <= one.at);
  let run, time = 0, playing = false, chosen = 0, last = 0;

  // The drawing.
  const slots = Array.from({ length: 16 }, (_, i) => {
    const x = 14 + Math.floor(i / 8) * 134, y = 52 + (i % 8) * 34;
    const cell = rect(x, y, 128, 29, "cell"), words = text(x + 8, y + 19.5, "", 13, "state");
    return { cell, words, node: s("g", { class: "wave", onclick: () => { chosen = i < params.waves ? i : chosen; draw(); } }, cell, words) };
  });
  const lights = Array.from({ length: 32 }, (_, i) => rect(320 + (i % 8) * 22, 74 + Math.floor(i / 8) * 17, 18, 13, "lane", 2));
  const unitAt = { salu: [320, 172], smem: [412, 172], lds: [320, 236], vmem: [412, 236] };
  const units = Object.fromEntries(Object.entries(unitAt).map(([name, [x, y]]) => [name, rect(x, y, 84, 50, "unit")]));
  const where = { L0: 580, GL1: 684, L2: 788, DRAM: 892 };
  const caches = Object.fromEntries(LEVELS.map((name) => [name, rect(where[name], 74, 88, 212, `level ${name}`)]));
  const names = { L0: "L0", GL1: "GL1", L2: "L2", DRAM: "内存" };
  const flights = s("g");
  const picture = s("svg", { viewBox: "0 0 1000 332", class: "scene", role: "img", "aria-label": "一个 SIMD 正在执行的样子" },
    text(14, 36, "16 个波次位", 16, "strong"), slots.map(({ node }) => node),
    text(320, 36, "执行单元", 16, "strong"), text(320, 64, `向量单元，32 条通道`, 13), lights,
    Object.entries(unitAt).flatMap(([name, [x, y]]) => [units[name], text(x + 42, y + 30, UNITS[name].name, 13, `on-${name}`, "middle")]),
    text(580, 36, "数据在哪一级", 16, "strong"),
    LEVELS.flatMap((name) => [caches[name], text(where[name] + 44, 98, names[name], 17, "strong", "middle"), text(where[name] + 44, 274, `${CHIP.wait[name]} 周期`, 13, "strong", "middle")]),
    s("path", { d: "M498 261H560V180H578", class: "wire" }), flights);

  const chart = h("canvas", { class: "chart", role: "img", "aria-label": "每个波次的时间线" });
  const head = h("i", { class: "head" });
  const stage = h("div", { class: "stage" }, chart, head);
  const list = h("ol", { class: "isa", "aria-label": "机器码" }, code.map((one, i) =>
    h("li", { class: `u-${one.unit}${one.matrix ? " matrix" : ""}`, onclick: () => jump(i) }, h("code", { text: one.text }))));
  const now = h("p", { class: "now", role: "status" });
  const totals = h("div", { class: "totals" });
  const verdict = h("p", { class: "verdict" });
  const play = h("button", { type: "button", class: "main", text: "播放", onclick: () => toggle() });
  const scrub = h("input", { id: "scrub", type: "range", min: 0, max: 1000, "aria-label": "时间" });
  scrub.value = 0;
  scrub.addEventListener("input", () => { toggle(false); time = (scrub.value / 1000) * run.cycles; draw(); });
  let speed = 1;

  const paint = () => {
    const ratio = devicePixelRatio || 1, width = stage.clientWidth, row = 15, height = params.waves * row + 40;
    if (!width) return;
    chart.width = width * ratio; chart.height = height * ratio;
    chart.style.height = `${height}px`;
    const pen = chart.getContext("2d"), left = 34, scale = (width - left) / run.cycles;
    pen.scale(ratio, ratio);
    pen.font = "13px sans-serif"; pen.textBaseline = "middle";
    run.waves.forEach((wave, i) => {
      pen.fillStyle = "#cfc8b4"; pen.fillText(`W${i}`, 0, i * row + 7);
      for (const { from, to, kind } of wave.parts) { pen.fillStyle = colour(kind); pen.fillRect(left + from * scale, i * row, Math.max(0.6, (to - from) * scale), row - 3); }
    });
    const y = params.waves * row + 8;
    pen.fillStyle = "#cfc8b4"; pen.fillText("算", 0, y + 10);
    pen.fillStyle = "#2b2925"; pen.fillRect(left, y, width - left, 20);
    for (const { unit, from, to, at } of run.work) if (unit === "valu") { pen.fillStyle = code[at].matrix ? "#ff8f5a" : "#ffd035"; pen.fillRect(left + from * scale, y, Math.max(0.6, (to - from) * scale), 20); }
  };

  const draw = () => {
    const share = run.cycles ? time / run.cycles : 0;
    scrub.value = share * 1000;
    head.style.left = `calc(34px + (100% - 34px) * ${share})`;
    slots.forEach(({ cell, words, node }, i) => {
      const wave = run.waves[i], part = wave && during(wave, time);
      node.classList.toggle("off", !wave);
      node.classList.toggle("picked", i === chosen && !!wave);
      cell.style.fill = part ? colour(part.kind) : "";
      node.classList.toggle("light", !!part && ["valu", "salu", "smem", "issue", "lds", "vmem"].includes(part.kind));
      words.textContent = !wave ? "空着" : part ? `W${i} ${KINDS[part.kind][0].replace("（向量）", "").slice(0, 8)}` : `W${i} 完成`;
    });
    const busy = Object.fromEntries(run.work.filter((one) => one.from <= time && time < one.to).map((one) => [one.unit, one]));
    const doing = busy.valu && code[busy.valu.at];
    lights.forEach((light, i) => {
      const on = doing && (doing.lanes === "all" || (doing.lanes === "if") === (i % 2 === 0));
      light.style.fill = on ? (doing.matrix ? "#ff8f5a" : "#ffd035") : "";
    });
    for (const name in units) units[name].style.fill = busy[name] ? colour(name) : "";
    for (const name in unitAt) picture.querySelector(`.on-${name}`).classList.toggle("dark", !!busy[name]);
    const level = where[params.level] + 44;
    flights.replaceChildren(...run.work.filter((one) => one.unit === "vmem" && one.from <= time && time < one.back).slice(0, 80).map((one) => {
      const done = (time - one.from) / (one.back - one.from), store = code[one.at].store;
      const away = store ? done : 1 - Math.abs(2 * done - 1);
      return s("circle", { cx: 560 + (level - 560) * away, cy: 118 + (one.wave % 16) * 9, r: 6, fill: store ? "#ff8f5a" : "#ffffff" });
    }));
    const wave = run.waves[chosen], part = during(wave, time), here = part?.at ?? code.length - 1;
    list.querySelector(".here")?.classList.remove("here");
    const line = list.children[here];
    line.classList.add("here");
    if (line.offsetTop < list.scrollTop + 40 || line.offsetTop > list.scrollTop + list.clientHeight - 60) list.scrollTop = line.offsetTop - list.clientHeight / 2;
    now.replaceChildren(h("b", { text: `第 ${number(time)} 个周期，波次 W${chosen}：` }), part ? `${KINDS[part.kind][0]}。${explain(code[here])}` : "这个波次已经做完了。");
  };

  const tick = (stamp) => {
    if (!playing || !picture.isConnected) { playing = false; return; }
    time += ((stamp - last) / 1000) * (run.cycles / 14) * speed;
    last = stamp;
    if (time >= run.cycles) { time = run.cycles; toggle(false); }
    draw();
    if (playing) requestAnimationFrame(tick);
  };
  const toggle = (on = !playing) => {
    if (on && time >= run.cycles) time = 0;
    playing = on; play.textContent = on ? "暂停" : "播放"; last = performance.now();
    if (on) requestAnimationFrame(tick);
  };
  const step = (way) => {
    toggle(false);
    const parts = run.waves[chosen].parts, starts = [...new Set(parts.map((part) => part.from))];
    time = (way > 0 ? starts.find((from) => from > time) : starts.findLast((from) => from < Math.floor(time))) ?? (way > 0 ? run.cycles : 0);
    draw();
  };
  const jump = (at) => { toggle(false); time = run.waves[chosen].parts.find((part) => part.at === at)?.from ?? time; draw(); };

  const renew = () => {
    run = simulate(code, { ...params, lanes, perGroup });
    chosen = Math.min(chosen, params.waves - 1); time = Math.min(time, run.cycles);
    const use = run.busy.valu / run.cycles;
    totals.replaceChildren(...[[number(run.cycles), "个周期做完"], [`${(Math.min(1, use) * 100).toFixed(0)} %`, "向量单元在忙"], [number(run.cycles / params.waves), "个周期，平均每个波次"]]
      .map(([value, words]) => h("div", {}, h("b", { text: value }), h("span", { text: words }))));
    const life = Object.values(run.reasons).reduce((a, b) => a + b, 0), biggest = Object.entries(run.reasons).filter(([kind]) => ["memory", "shared", "barrier", "result", "unit"].includes(kind)).sort((a, b) => b[1] - a[1])[0];
    const narrow = params.level === "DRAM" && run.bytes / run.cycles > 0.8 * (CHIP.dram / CHIP.clock / CHIP.simds);
    verdict.textContent = use > 0.7 ? "向量单元快满了。再加波次没有用，只能少算。"
      : narrow ? "内存带宽满了。再加波次没有用，只能少搬字节。"
      : `波次的时间里，${((biggest[1] / life) * 100).toFixed(0)} % 是“${KINDS[biggest[0]][0]}”。` + (params.waves < 16 ? "再加几个波次，看空当能不能填上。" : "波次位已经用完，要快只能减少等待。");
    paint(); draw(); changed(run);
  };

  const node = h("div", { class: "play" },
    h("div", { class: "controls" },
      slider("waves", "SIMD 上的波次", { min: 1, max: 16, value: params.waves, format: (n) => `${n} 个` }, (n) => { params.waves = n; renew(); }),
      choice("数据在", LEVELS.map((name) => [name, names[name]]), params.level, (level) => { params.level = level; renew(); }),
      loops ? slider("trips", "循环圈数", { min: 1, max: 32, value: params.trips, format: (n) => `${n} 圈` }, (n) => { params.trips = n; renew(); }) : ""),
    h("div", { class: "dark" }, h("div", { class: "scroll" }, picture),
      h("div", { class: "transport" }, h("button", { type: "button", text: "上一步", onclick: () => step(-1) }), play, h("button", { type: "button", text: "下一步", onclick: () => step(1) }),
        scrub, choice("速度", [[0.25, "慢"], [1, "中"], [4, "快"]], 1, (value) => { speed = value; })), now,
      h("div", { class: "columns" }, list, h("div", {}, stage,
        h("p", { class: "key" }, ["valu", "lds", "vmem", "memory", "shared", "barrier", "result", "unit"].map((kind) => h("span", {}, h("i", { style: `background:${colour(kind)}` }), KINDS[kind][0])))))),
    totals, verdict,
    h("p", { class: "small", text: "这是教学用的模型，不是真机录像。等待和占用的周期数是在 780M 上实测的；它假设 24 个 SIMD 做同样的事，数据全部来自选定的一级，相邻通道读相邻的地址，每个 if 都走进去。" }));
  new ResizeObserver(() => run && paint()).observe(stage);
  requestAnimationFrame(() => { renew(); if (!still()) { time = 0; } });
  run = simulate(code, { ...params, lanes, perGroup });
  return node;
}

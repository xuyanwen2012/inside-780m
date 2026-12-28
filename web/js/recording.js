// What really happened: a thread trace of the example, taken on a Radeon 780M, next to the model.
import { h, hint, KINDS, number } from "./dom.js";
import { t } from "./lang.js";
import { setupOf } from "./inputs.js";
import { follow, latest, play } from "./gpu.js";
import { explain } from "./isa.js";
import { coloured } from "./code.js";

const LOAD = { axpy: () => import("../data/traces/axpy.js"), poly: () => import("../data/traces/poly.js"), chase: () => import("../data/traces/chase.js"), together: () => import("../data/traces/together.js"), share: () => import("../data/traces/share.js"), branch: () => import("../data/traces/branch.js"), matmul: () => import("../data/traces/matmul.js"), odd: () => import("../data/traces/odd.js"), escape: () => import("../data/traces/escape.js") };
const STATES = { idle: ["launch", () => KINDS.launch.name()], issuing: ["valu", () => t("issuing instructions", "在发指令")], waiting: ["memory", () => t("waiting, mostly for data", "在等，多半是等数据")], stalled: ["unit", () => t("unit busy, queueing", "单元正忙，排队")], store: ["store", () => KINDS.store.name()] };
/** The trace numbers the SIMDs so that 0 and 2 share a CU. On this page 0 and 1 do. */
export const simdOf = (simd) => (simd % 2) * 2 + (simd >> 1);
/** How many waves are on the GPU, in `pieces` equal parts of `cycles`. */
export function filled(waves, cycles, pieces) {
  const step = cycles / pieces, list = new Float64Array(pieces);
  for (const [from, to] of waves) for (let i = Math.floor(from / step); i < pieces && i * step < to; ++i) list[i] += (Math.min(to, (i + 1) * step) - Math.max(from, i * step)) / step;
  return list;
}
/**
 * Where the time of a wave went, as the mean of the waves recorded in detail: `start` cycles until its first instruction,
 * `each` cycles between the instruction before and this one, all rounds of a loop added up, `times` how often it was issued,
 * and `end` cycles from the last one until the slot is free.
 */
export function costs(detail, count) {
  const each = new Array(count).fill(0), times = new Array(count).fill(0), share = 1 / detail.length;
  let start = 0, end = 0;
  for (const { from, to, steps } of detail) {
    start += (steps[0][0] - from) * share; end += (to - steps.at(-1)[0]) * share;
    steps.forEach(([cycle, at], i) => { times[at] += share; if (i) each[at] += (cycle - steps[i - 1][0]) * share; });
  }
  return { start, each, times, end };
}
const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

function pencil(canvas, height) {
  const width = canvas.clientWidth, ratio = devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); canvas.style.height = `${height}px`;
  const pen = canvas.getContext("2d");
  pen.scale(ratio, ratio); pen.font = "12px sans-serif"; pen.textBaseline = "middle";
  return [pen, width];
}

export function recording(name, form, code) {
  if (!LOAD[name]) return "";
  const box = h("section", { class: "recording" });
  if (form.lanes !== 32) { box.append(h("p", { text: t("This example was recorded with waves of 32. Switch the wave size to see it.", "这个例子是用 32 宽的波次录的。把波次宽度换成 32 就能看到。") })); return box; }
  LOAD[name]().then(({ default: trace }) => fill(trace)).catch(() => box.append(h("p", { text: t("The recording could not be loaded.", "录像没有读出来。") })));

  function fill(trace) {
    const groups = 512, threads = form.local.reduce((a, b) => a * b, 1), clock = trace.clock_mhz * 1e6;
    const waves = trace.waves.map(([from, to, wgp, simd, slot]) => ({ from, to, wgp, simd: simdOf(simd), slot }));
    const model = play(code, follow(code, { lanes: 32, threads, groups, setup: setupOf(name, threads, groups, "mixed") }).waves, { lanes: 32, threads, level: "DRAM", vgprs: form.stats.vgprs, lds: form.stats.lds, clock, keep: true });
    const wide = Math.max(trace.cycles, model.cycles), PIECES = 300;
    const real = filled(trace.waves, wide, PIECES), ours = filled(model.waves.map(({ start, end }) => [start, end]), wide, PIECES);
    const places = Array.from({ length: 384 }, () => []);
    for (const wave of waves) places[(wave.wgp * 4 + wave.simd) * 16 + wave.slot].push(wave);
    const detail = trace.detail.waves.map(({ wave, parts, steps }) => {
      const last = steps.at(-1)[0] + 1, end = waves[wave].to;
      const mine = parts.map(([from, to, state]) => ({ from, to: Math.min(to, last), state })).filter(({ from, to }) => to > from);
      return { ...waves[wave], parts: end > last ? [...mine, { from: last, to: end, state: "store" }] : mine, steps };
    });
    const seen = [trace.detail.wgp, simdOf(trace.detail.simd)];
    let time = Math.round(trace.cycles * 0.3), slot = 0, span = 1000;

    const strip = h("canvas", { class: "overview", tabindex: 0, role: "slider", "aria-label": t("Time in the recording", "录像里的时间"), "aria-valuemin": 0, "aria-valuemax": trace.cycles });
    const map = h("canvas", { class: "map", role: "img", "aria-label": t("Which wave slots were taken", "哪些波次位上有波次") });
    const rows = h("canvas", { class: "gantt", role: "img", "aria-label": t("The waves of the SIMD that was recorded in detail", "录得最细的那个 SIMD 上的波次") });
    const say = h("p", { class: "now", role: "status" });
    const LEFT = 34, ROW = 17;

    const draw = () => {
      if (!strip.clientWidth) return;
      time = Math.max(0, Math.min(trace.cycles, time));
      strip.setAttribute("aria-valuenow", Math.round(time)); strip.setAttribute("aria-valuetext", t(`cycle ${Math.round(time)}`, `第 ${Math.round(time)} 个周期`));
      const [pen, width] = pencil(strip, 90), y = (n) => 86 - (n / 384) * 80;
      pen.fillStyle = "#2b2925"; pen.fillRect(0, 0, width, 90);
      pen.fillStyle = "#ffd035"; real.forEach((n, i) => pen.fillRect((i / PIECES) * width, y(n), width / PIECES + 0.6, 90 - y(n)));
      pen.strokeStyle = "#7f9bff"; pen.lineWidth = 3; pen.beginPath(); ours.forEach((n, i) => pen.lineTo(((i + 0.5) / PIECES) * width, y(n))); pen.stroke();
      pen.fillStyle = "#fff"; pen.fillRect((time / wide) * width - 1, 0, 3, 90);

      // 24 SIMDs of 16 slots, drawn as 6 WGPs.
      const across = map.clientWidth > 560 ? 6 : 3, one = map.clientWidth / across, cell = Math.min(11, (one - 26) / 16), high = 4 * cell + 34, [ink] = pencil(map, high * (6 / across));
      let on = 0;
      for (let wgp = 0; wgp < 6; ++wgp) {
        const x = (wgp % across) * one, top = Math.floor(wgp / across) * high;
        ink.fillStyle = "#cfc8b4"; ink.fillText(`WGP ${wgp}`, x, top + 8);
        for (let simd = 0; simd < 4; ++simd) for (let n = 0; n < 16; ++n) {
          const wave = latest(places[(wgp * 4 + simd) * 16 + n], time, "from"), live = wave && time < wave.to, here = wgp === seen[0] && simd === seen[1];
          if (live) ++on;
          const exact = live && here ? detail.find((other) => other.slot === n && other.from <= time && time < other.to) : null, state = exact && latest(exact.parts, time, "from")?.state;
          ink.fillStyle = state ? KINDS[STATES[state][0]].colour : live ? "#b5a56b" : "#3a362e";
          ink.fillRect(x + simd * (4 * cell + 5) + (n % 4) * cell, top + 20 + Math.floor(n / 4) * cell, cell - 1.5, cell - 1.5);
        }
        if (wgp === seen[0]) { ink.strokeStyle = "#fff"; ink.lineWidth = 1.5; ink.strokeRect(x + seen[1] * (4 * cell + 5) - 2, top + 18, 4 * cell + 2.5, 4 * cell + 2.5); }
      }

      const [brush, room] = pencil(rows, 16 * ROW), from = time - span * 0.35, scale = (room - LEFT) / span, at = (cycle) => LEFT + (cycle - from) * scale;
      brush.save(); brush.beginPath(); brush.rect(LEFT, 0, room - LEFT, 16 * ROW); brush.clip();
      for (let n = 0; n < 16; ++n) {
        brush.fillStyle = "#2b2925"; brush.fillRect(Math.max(LEFT, at(0)), n * ROW, at(trace.cycles) - Math.max(LEFT, at(0)), ROW - 3);
        // Waves of this SIMD that were not kept in detail.
        brush.fillStyle = "#6f684f"; for (const wave of places[(seen[0] * 4 + seen[1]) * 16 + n]) brush.fillRect(at(wave.from), n * ROW, (wave.to - wave.from) * scale, ROW - 3);
      }
      for (const wave of detail) {
        if (wave.to < from || wave.from > from + span) continue;
        for (const part of wave.parts) { brush.fillStyle = KINDS[STATES[part.state][0]].colour; brush.fillRect(at(part.from), wave.slot * ROW, Math.max(0.7, (part.to - part.from) * scale), ROW - 3); }
        if (scale > 0.5) { brush.fillStyle = "#161512"; for (const [cycle] of wave.steps) brush.fillRect(at(cycle), wave.slot * ROW + 9, 1, 5); }
        brush.fillStyle = "#fff"; brush.fillRect(at(wave.from) - 1, wave.slot * ROW, 2, ROW - 3);
      }
      brush.fillStyle = "#fff"; brush.fillRect(at(time) - 1, 0, 2, 16 * ROW); brush.restore();
      for (let n = 0; n < 16; ++n) { brush.fillStyle = n === slot ? "#ffd035" : "#cfc8b4"; brush.fillText(`${n === slot ? "▸" : ""}${n}`, n === slot ? 0 : 10, n * ROW + 7); }

      const mine = detail.find((wave) => wave.slot === slot && wave.from <= time && time < wave.to), step = mine?.steps.findLast(([cycle]) => cycle <= time), state = mine && latest(mine.parts, time, "from")?.state;
      say.replaceChildren(h("b", { text: t(`Cycle ${number(time)}, ${on} of 384 slots taken. `, `第 ${number(time)} 个周期，384 个波次位用了 ${on} 个。`) }), mine ? t(`Slot ${slot}: ${STATES[state][1]()}${step ? ". Last instruction: " : "."}`, `波次位 ${slot}：${STATES[state][1]()}${step ? "。上一条指令：" : "。"}`) : t(`Nothing recorded in slot ${slot} now.`, `波次位 ${slot} 现在没有录到指令。`), mine && step ? h("code", { text: code[step[1]].text }) : "");
    };
    // Every wave of the dispatch at once: a line for each slot, time from left to right.
    const whole = h("canvas", { class: "whole", role: "img", "aria-label": t("Every wave of the dispatch: its slot from top to bottom, time from left to right", "这次 dispatch 的每个波次：上下是波次位，左右是时间") });
    const topOf = (simd) => simd * 18 + (simd >> 2) * 6, HIGH = topOf(23) + 16;
    const drawWhole = () => {
      if (!whole.clientWidth) return;
      const [pen, width] = pencil(whole, HIGH), scale = width / trace.cycles;
      places.forEach((mine, place) => {
        const y = topOf(place >> 4) + (place % 16);
        pen.fillStyle = "#2b2925"; pen.fillRect(0, y, width, 1);
        [...mine].sort((a, b) => a.from - b.from).forEach((wave, i) => { pen.fillStyle = i % 2 ? "#c79a1c" : "#ffd035"; pen.fillRect(wave.from * scale, y, Math.max(0.6, (wave.to - wave.from) * scale), 1); });
      });
    };
    const under = (event) => {
      const area = whole.getBoundingClientRect(), y = event.clientY - area.top, cycle = ((event.clientX - area.left) / area.width) * trace.cycles;
      const simd = Array.from({ length: 24 }, (_, i) => i).find((i) => y >= topOf(i) && y < topOf(i) + 16);
      return simd === undefined ? null : { simd, slot: Math.floor(y - topOf(simd)), cycle };
    };
    hint(whole, (event) => {
      const here = under(event);
      if (!here) return "";
      const wave = places[here.simd * 16 + here.slot].find(({ from, to }) => from <= here.cycle && here.cycle < to), where = t(`WGP ${here.simd >> 2}, SIMD ${here.simd % 4}, slot ${here.slot}`, `WGP ${here.simd >> 2}，SIMD ${here.simd % 4}，波次位 ${here.slot}`);
      return `${where}\n${wave ? t(`a wave from cycle ${number(wave.from)} to ${number(wave.to)}: ${number(wave.to - wave.from)} cycles`, `一个波次，第 ${number(wave.from)} 到 ${number(wave.to)} 个周期：共 ${number(wave.to - wave.from)} 个`) : t("empty", "空着")}`;
    });
    whole.addEventListener("click", (event) => { const here = under(event); if (here) go(here.cycle); });

    // Which instruction the time of a wave goes to.
    const cost = costs(detail, code.length), longest = Math.max(cost.start, cost.end, ...cost.each);
    const kindOf = (one) => (one.waits || one.barrier ? "memory" : one.unit === "valu" ? "valu" : "issue");
    const bar = (what, value, kind, times = 0) => h("li", {}, h("code", {}, what), h("div", {}, h("i", { style: `width:${(value / longest) * 100}%;background:${KINDS[kind].colour}` })), h("b", { text: value < 0.05 ? "–" : value.toFixed(value < 10 ? 1 : 0) }), h("small", { text: times > 1.05 ? `× ${times.toFixed(1)}` : "" }));
    const list = h("ol", { class: "costs" }, bar(t("until the first instruction", "到第一条指令"), cost.start, "launch"),
      code.map((one, at) => { if (!cost.times[at]) return ""; const line = bar(coloured("rdna3", one.text, one.unit), cost.each[at], kindOf(one), cost.times[at]); hint(line, () => explain(one)); return line; }),
      bar(t("until its slot is free", "到让出波次位"), cost.end, "store"));
    const go = (cycle) => { time = cycle; draw(); };
    const seek = (event) => { const area = strip.getBoundingClientRect(); go(((event.clientX - area.left) / area.width) * wide); };
    strip.addEventListener("pointerdown", (event) => { strip.setPointerCapture(event.pointerId); seek(event); });
    strip.addEventListener("pointermove", (event) => { if (event.buttons) seek(event); });
    strip.addEventListener("keydown", (event) => { const way = { ArrowLeft: -1, ArrowRight: 1, PageUp: -100, PageDown: 100 }[event.key]; if (way) { event.preventDefault(); go(Math.floor(time) + way); } });
    let start = null;
    rows.addEventListener("pointerdown", (event) => { rows.setPointerCapture(event.pointerId); start = { x: event.clientX, time, moved: false }; });
    rows.addEventListener("pointermove", (event) => { if (!start || (!start.moved && Math.abs(event.clientX - start.x) < 5)) return; start.moved = true; go(start.time - ((event.clientX - start.x) / (rows.clientWidth - LEFT)) * span); });
    rows.addEventListener("pointercancel", () => { start = null; });
    rows.addEventListener("pointerup", (event) => {
      if (start && !start.moved) { const area = rows.getBoundingClientRect(), x = event.clientX - area.left - LEFT; slot = Math.max(0, Math.min(15, Math.floor((event.clientY - area.top) / ROW))); go(x > 0 ? time - span * 0.35 + (x / (area.width - LEFT)) * span : time); }
      start = null;
    });

    const off = model.cycles / trace.cycles - 1, percent = `${Math.abs(off * 100).toFixed(0)} %`;
    const most = (list) => Math.round(Math.max(...list)), row = (what, a, b) => h("tr", {}, h("th", { scope: "row", text: what }), h("td", { text: number(a) }), h("td", { text: number(b) }));
    box.append(
      h("p", { text: t("A thread trace of the third of five equal dispatches: 512 workgroups, waves of 32. Drag either picture. The model was run again under the same conditions (512 workgroups, 938 MHz, loads from DRAM, stores kept in L2), so its cycles differ from those of the bench above.", "五次相同的 dispatch 里第三次的线程跟踪：512 个工作组，波次宽 32。两张图都可以拖动。模型用同样的条件又算了一遍（512 个工作组、938 MHz、从内存读、写的留在 L2），所以这里的周期数和上面工作台的不同。") }),
      h("div", { class: "dark" }, strip,
        h("p", { class: "key" }, h("span", {}, h("i", { style: "background:#ffd035" }), t("waves on the GPU, recorded", "GPU 上的波次，录到的")), h("span", {}, h("i", { style: "background:#7f9bff;height:3px;vertical-align:middle" }), t("the model, same clock, loads from DRAM", "模型，同样的时钟，从内存读"))),
        map, say, rows,
        h("p", { class: "key" }, [["valu", t("issuing instructions", "在发指令")], ["unit", t("starting up or queueing", "刚开始，或在排队")], ["memory", t("waiting for data or for stores to finish", "等数据，或等写内存完成")]].map(([kind, words]) => h("span", {}, h("i", { style: `background:${KINDS[kind].colour}` }), words))),
        h("p", { class: "small light", text: t(`WGP ${seen[0]}, SIMD ${seen[1]} (white frame). The hardware records single instructions on one SIMD only, elsewhere just the start and end of each wave. Dark ticks are instructions. Click a row to read them.`, `WGP ${seen[0]}，SIMD ${seen[1]}（白框）。硬件只在一个 SIMD 上录下每条指令，别处只有每个波次的开始和结束。深色小竖线是一条条指令，点一行就能读到。`) })),
      h("div", { class: "scroll" }, h("table", { class: "plain" }, h("thead", {}, h("tr", {}, ["", t("Recorded", "录到的"), t("Model", "模型")].map((text) => h("th", { scope: "col", text })))),
        h("tbody", {}, row(t("Cycles of the dispatch", "整个 dispatch 的周期"), trace.cycles, model.cycles), row(t("Cycles of a typical wave", "一个典型波次的周期"), median(waves.map(({ from, to }) => to - from)), median(model.waves.map(({ start, end }) => end - start))), row(t("Most waves at once", "同时最多几个波次"), most(real), most(ours))))),
      h("p", {}, h("b", { text: off < 0 ? t(`The model is ${percent} too fast. `, `模型快了 ${percent}。`) : t(`The model is ${percent} too slow. `, `模型慢了 ${percent}。`) }),
        Math.abs(off) <= 0.16 ? t("That is close enough to trust its picture.", "这么近，它画的过程可以信。") : t("Read its times here with care. Reads scattered over many cache lines take longer than the model says, and we do not know exactly why yet.", "这里的时间要小心看。分散在很多缓存行上的读取，比模型算的要慢，确切原因我们还不知道。")),
      h("details", { class: "more" }, h("summary", { text: t("All waves of the dispatch in one picture", "一张图看完整个 dispatch 的所有波次") }),
        h("div", { class: "dark" }, h("p", { text: t("Question: when did every wave run, and where? Each thin line is one of the 384 slots, 16 to a SIMD, 4 SIMDs to a WGP. The two shades only separate one wave from the next in the same slot. Click to go to that moment in the pictures above.", "问题：每个波次在什么时候、什么地方跑？每条细线是 384 个波次位中的一个，16 个是一个 SIMD，4 个 SIMD 是一个 WGP。两种深浅只是为了分清同一个位置上的前后两个波次。点一下，上面的图就跳到那个时刻。") }), whole)),
      h("details", { class: "more" }, h("summary", { text: t("Which instruction the time goes to", "时间花在哪条指令上") }),
        h("div", { class: "dark" }, h("p", { text: t(`Question: which instruction is a wave held up at? The number is how many cycles passed between the instruction before and this one, with all rounds of a loop added up, as the mean of the ${detail.length} waves recorded in detail. × says how often a wave issued it. A large number at s_waitcnt means that what it waits for was slow.`, `问题：波次卡在哪条指令上？数字是上一条指令到这一条之间过了多少个周期，循环的各圈加在一起，取录得最细的 ${detail.length} 个波次的平均。× 表示一个波次发了几次。s_waitcnt 的数字大，说明它等的东西慢。`) }), list)),
      h("p", { class: "small", text: t(`The clock was held at ${trace.clock_mhz} MHz, about a third of the usual, so memory looks faster in cycles than it normally is. A trace does not say to which workgroup a wave belongs, or which lanes were on. After the last instruction of a wave we assume that it waits for its stores. Mesa 26.3.3, ${"2026-12-27"}.`, `时钟固定在 ${trace.clock_mhz} MHz，约为平时的三分之一，所以按周期算，内存显得比平时快。线程跟踪不记录波次属于哪个工作组，也不记录开着哪些通道。一个波次最后一条指令之后的时间，我们推断是在等写内存完成。Mesa 26.3.3，${"2026-12-27"}。`) + (name === "branch" ? t(" Recorded with an offset of 1024 instead of 65536 in the else. No other instruction differs.", " 录制时 else 里的偏移是 1024，不是 65536，其他指令完全一样。") : "") }));
    new ResizeObserver(draw).observe(strip);
    new ResizeObserver(drawWhole).observe(whole); // also when it is opened
  }
  return box;
}

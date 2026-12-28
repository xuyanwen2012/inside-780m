// The Run step: the whole GPU while it runs a dispatch. Workgroups, 384 wave slots, 768 lanes, and one wave in detail.
import { h, s, choice, hint, menu, slider, still, tabs, number, KINDS } from "./dom.js";
import { t } from "./lang.js";
import { CHIP } from "./model.js";
import { UNITS, explain } from "./isa.js";
import { coloured } from "./code.js";
import { assemble, asFloat, halfToFloat, ones, runGroup } from "./emulate.js";
import { PATTERNS, setupOf } from "./inputs.js";
import { recording } from "./recording.js";
import { lesson } from "./lessons.js";
import { BUCKETS, during, follow, latest, measure, play, stepAt } from "./gpu.js";

const LEVELS = ["L0", "GL1", "L2", "DRAM"];
const EMPTY = "#2b2925", OFF = "#7c2f25";
const colour = (kind) => KINDS[kind].colour;
const between = (low, value, high) => Math.max(low, Math.min(high, value));
/** A mixture of the empty colour and another, for lanes that were busy for a part of the time shown. */
const mix = (from, to, share) => `rgb(${[1, 3, 5].map((i) => { const a = parseInt(from.slice(i, i + 2), 16), b = parseInt(to.slice(i, i + 2), 16); return Math.round(a + (b - a) * share); }).join()})`;
const shadesOf = (to) => Array.from({ length: 17 }, (_, i) => mix(EMPTY, to, i / 16));
const YELLOW = shadesOf("#ffd035"), ORANGE = shadesOf("#ff8f5a"), RED = shadesOf(OFF);

function shown(bits, kind) {
  if (kind === "h") return `${+halfToFloat(bits & 0xffff).toPrecision(2)}, ${+halfToFloat(bits >>> 16).toPrecision(2)}`;
  if (kind !== "f") return bits > 99999 ? (bits > 0xffff0000 ? String(bits | 0) : `${(bits / 1000).toFixed(0)}k`) : String(bits);
  const value = asFloat(bits), size = Math.abs(value);
  return size && (size < 0.001 || size >= 1e5) ? value.toExponential(0) : String(+value.toPrecision(3));
}
/** Paints a canvas in CSS pixels, sharp on every screen. */
function pencil(canvas, width, height) {
  const ratio = devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  canvas.style.height = `${height}px`;
  const pen = canvas.getContext("2d");
  pen.scale(ratio, ratio);
  pen.font = "12px sans-serif"; pen.textBaseline = "middle";
  return pen;
}

/** The run that others are compared with, kept while the page is open. */
let pinned = null;
/** Examples whose real times the model misses by far, so that it gives no advice. */
const UNSURE = ["chase"];
/** Stops the run on the page: its playback, its timers and what it listens to. */
export let leave = () => {};
/** Wide enough to have everything side by side, so that the whole GPU, the code and the registers are in view together. */
const BENCH = matchMedia("(min-width:1100px)");

/** `params`: {groups, slots, level, pattern, trips, place: [wgp, simd, slot], time, asked, half}. `asked`: one wave is shown from close up. It is kept, so that coming back finds everything as it was. `changed`: called when something in it is new. `extra`: more to show next to the recording. */
export function watch(name, form, program, params, changed = () => {}, extra = []) {
  leave();
  const { code } = program, lanes = form.lanes, threads = form.local.reduce((a, b) => a * b, 1);
  const patterns = PATTERNS[name]?.(), loops = code.some((one) => one.branch && one.target <= one.at);
  const newSetup = () => setupOf(name, threads, params.groups, params.pattern);
  let run, facts, traces, setup, time = 0, playing = false, last = 0, speed = 1, span = 400, half = lanes === 64 ? params.half ?? 0 : 0, records = {}, moments = [];
  let opened = false;
  let taken = 0; // slots with a wave at this moment
  let places = []; // for each of the 384 slots, its waves in the order of time
  let vectors = []; // for each SIMD, its vector instructions in the order of time

  /* The picture of the GPU: one drawing for each WGP. */
  const slots = [], lights = [];
  const paint = (node, fill) => { if (node.fill !== fill) node.setAttribute("fill", (node.fill = fill)); };
  const wgps = Array.from({ length: CHIP.wgps }, (_, wgp) => {
    const drawing = s("svg", { viewBox: "0 0 300 142", role: "group", "aria-label": `WGP ${wgp}` });
    for (let simd = 0; simd < 4; ++simd) {
      const x = 4 + simd * 75, mine = [], own = [];
      for (let slot = 0; slot < 16; ++slot) {
        const cell = s("rect", { x: x + (slot % 4) * 17, y: 20 + Math.floor(slot / 4) * 16, width: 15, height: 14, rx: 2.5, class: "slot", onclick: () => choose([wgp, simd, slot]) });
        mine.push(cell);
      }
      for (let lane = 0; lane < 32; ++lane) own.push(s("rect", { x: x + (lane % 8) * 8.45, y: 92 + Math.floor(lane / 8) * 11.5, width: 7, height: 10, rx: 1 }));
      slots.push(mine); lights.push(own);
      drawing.append(s("rect", { x: x - 4, y: 1, width: 75, height: 140, rx: 6, class: "frame" }), s("text", { x: x + 33, y: 14, "text-anchor": "middle", text: `SIMD ${simd}` }), ...mine, ...own);
    }
    return h("div", { class: "wgp" }, h("h4", {}, `WGP ${wgp}`, h("small")), drawing);
  });
  const counts = h("p", { class: "tally" });
  const picture = name === "escape" ? h("canvas", { class: "result", width: 128, height: 128, role: "img", "aria-label": t("The picture the shader draws", "这个 shader 画的图") }) : null;

  const about = (wave, when) => {
    const part = during(wave, when), at = part && code[part.at];
    return `${t(`Workgroup ${wave.group}, wave ${wave.inGroup}`, `工作组 ${wave.group}，波次 ${wave.inGroup}`)}\n${part ? KINDS[part.kind].name() : ""}${part && part.to - part.from > 1 ? t(`, cycles ${number(part.from)} to ${number(part.to)}`, `，第 ${number(part.from)} 到 ${number(part.to)} 个周期`) : ""}${at ? `\n${at.text}` : ""}`;
  };
  slots.forEach((mine, simd) => mine.forEach((cell, slot) => hint(cell, () => {
    const wave = latest(places[simd * 16 + slot], time, "start"), here_ = `WGP ${simd >> 2}, SIMD ${simd & 3}, ${t("slot", "波次位")} ${slot}`;
    return wave && time < wave.end ? `${here_}\n${about(wave, time)}` : `${here_}\n${t("empty", "空着")}`;
  })));

  /* The whole run, to drag along. */
  const overview = h("canvas", { class: "overview" }), here = h("i", { class: "head" });
  const strip = h("div", { class: "strip", role: "slider", tabindex: 0, "aria-label": t("Time", "时间"), "aria-valuemin": 0 }, overview, here);
  const clock = h("p", { class: "clock", role: "status" }), jumps = h("div", { class: "moments" }), story = h("p", { class: "story" });

  /* One SIMD and one wave. */
  const gantt = h("canvas", { class: "gantt", role: "img", "aria-label": t("What each wave slot of this SIMD does over time", "这个 SIMD 上每个波次位随时间在做什么") });
  const simdName = h("h3"), route = h("p", { class: "route" });
  const nowText = h("p", { class: "now" });
  const source = h("ol", { class: "source" }, form.glsl.trimEnd().split("\n").map((line, i) => h("li", {}, h("i", { text: i + 1 }), h("code", {}, coloured("glsl", line)))));
  const list = h("ol", { class: "isa", "aria-label": t("Machine code", "机器码") }, code.map((one, i) =>
    h("li", { class: `u-${one.unit}${one.matrix ? " matrix" : ""}` }, h("button", { type: "button", onclick: () => jumpTo(i) }, h("code", { text: one.text })))));
  const table = h("div", { class: "scroll lanes" });
  const halves = lanes === 64 ? choice(t("Lanes", "通道"), [[0, "0–31"], [1, "32–63"]], half, (value) => { half = params.half = value; drawTable(); }) : "";
  const totals = h("div", { class: "totals" }), where = h("div", { class: "where" }), verdict = h("p", { class: "verdict" });

  [...list.children].forEach((row, at) => hint(row, () => `${explain(code[at])}\n${t("Click: go to the next time this wave runs it.", "点一下，跳到这个波次下一次执行它的时候。")}`));

  const simdOf = () => params.place[0] * 4 + params.place[1];
  const listAt = (wgp, simd, slot) => places[(wgp * 4 + simd) * 16 + slot];
  const waveNow = () => { const mine = listAt(...params.place); return latest(mine, time, "start") ?? mine[0]; };
  /** Picks a slot. One that never gets a wave is no use, so the nearest that does is taken. */
  function choose(place) { params.place = place; if (!listAt(...place).length) params.place = [place[0], place[1], 0]; if (!listAt(...params.place).length) params.place = [0, 0, 0]; params.asked ? draw() : closeUp(true); }
  /** One wave beside the GPU, or the GPU alone. */
  function closeUp(on) {
    params.asked = on; node.classList.toggle("near", on); drawOverview(); draw();
    if (on && !BENCH.matches) node.scrollIntoView();
    (on ? back : look).focus({ preventScroll: true });
  }
  const goTo = (when) => { toggle(false); time = between(0, when, run.cycles); draw(); };
  const jumpTo = (at) => { const wave = waveNow(), step = stepAt(wave, time); let next = wave.steps.indexOf(at, step + 1); if (next < 0) next = wave.steps.indexOf(at); if (next >= 0) goTo(wave.times[next]); };
  const step = (way) => {
    const wave = waveNow(), at = stepAt(wave, time), mine = listAt(...params.place), next = at + way;
    if (time < wave.start) return goTo(wave.times[0]);
    if (next < 0) { const before = mine[mine.indexOf(wave) - 1]; return goTo(before ? before.times.at(-1) : 0); }
    if (next >= wave.steps.length) { const after = mine[mine.indexOf(wave) + 1]; return goTo(after ? after.times[0] : run.cycles); }
    goTo(way < 0 && time > wave.times[at] ? wave.times[at] : wave.times[next]);
  };

  /* Drawing */
  const drawGpu = () => {
    const window_ = playing ? Math.max(1, (run.cycles / 1500) * speed * 2) : 1, begin = Math.floor(time);
    for (let simd = 0; simd < CHIP.simds; ++simd) {
      const [cw, cs, cslot] = params.place, { group, id: chosen } = waveNow();
      slots[simd].forEach((cell, slot) => {
        const wave = latest(places[simd * 16 + slot], time, "start"), part = wave && time < wave.end ? during(wave, time) : undefined;
        cell.classList.toggle("shut", slot >= run.perSimd);
        cell.classList.toggle("picked", simd === cw * 4 + cs && slot === cslot);
        cell.classList.toggle("kin", !!part && wave.group === group && wave.id !== chosen);
        const fill = slot >= run.perSimd ? "none" : part ? colour(part.kind) : EMPTY;
        paint(cell, fill);
      });
      // How busy each lane was in the window that this picture stands for.
      const on = new Float32Array(32), off = new Float32Array(32);
      let matrix = false;
      const mine = vectors[simd], end = begin + window_;
      let i = mine.indexOf(latest(mine, begin, "from"));
      for (i = Math.max(0, i); i < mine.length && mine[i].from < end; ++i) {
        const one = mine[i], wave = run.waves[one.wave], all = code[one.at];
        if (one.to <= begin) continue;
        matrix ||= !!all.matrix;
        for (let cycle = Math.max(begin, one.from); cycle < Math.min(end, one.to); ++cycle) {
          const gone = cycle - one.from, bits = lanes === 64 && gone >= (one.to - one.from) / 2 ? wave.high[one.step] : wave.low[one.step];
          for (let lane = 0; lane < 32; ++lane) {
            if (all.matrix || ((bits >>> lane) & 1 && (!all.trans || lane >> 3 === gone % 4))) ++on[lane];
            else if (!((bits >>> lane) & 1)) ++off[lane];
          }
        }
      }
      lights[simd].forEach((light, lane) => paint(light, on[lane] >= off[lane] ? (matrix ? ORANGE : YELLOW)[Math.round(Math.min(1, on[lane] / window_) * 16)] : RED[Math.round(Math.min(1, off[lane] / window_) * 16)]));
    }
    taken = 0;
    wgps.forEach((one, wgp) => {
      let waves = 0;
      for (let i = wgp * 64; i < wgp * 64 + 64; ++i) { const wave = latest(places[i], time, "start"); if (wave && time < wave.end) ++waves; }
      taken += waves;
      one.querySelector("small").textContent = t(`${waves} wave${waves === 1 ? "" : "s"}`, `${waves} 个波次`);
      one.classList.toggle("picked", wgp === params.place[0]);
    });
  };
  let ranges = [];
  const drawQueue = () => {
    const state = [0, 0, 0];
    for (const [from, to] of ranges) ++state[time < from ? 0 : time < to ? 1 : 2];
    const [waiting_, on, done] = state.map(number);
    counts.textContent = t(`Workgroups: ${waiting_} waiting, ${on} on the GPU, ${done} done`, `工作组：${waiting_} 个在排队，${on} 个在 GPU 上，${done} 个做完了`);
    if (picture) {
      const ink = picture.getContext("2d"), image = ink.createImageData(128, 128), rounds = setup.buffers[0].words;
      for (const wave of run.waves) {
        if (wave.group >= 256) break;
        const sent = wave.stored <= time, live = !sent && time >= wave.start, left = (wave.group & 15) * 8, top = (wave.group >> 4) * 8;
        for (let l = 0; l < lanes; ++l) {
          const me = wave.inGroup * lanes + l, at = ((top + (me >> 3)) * 128 + left + (me & 7)) * 4, n = rounds[at / 4];
          const [r, g, b] = sent ? (n >= 32 ? [22, 21, 18] : [60 + n * 6, 70 + n * 4.5, 140 - n * 3]) : live ? [255, 208, 53] : [58, 54, 46];
          image.data.set([r, g, b, 255], at);
        }
      }
      ink.putImageData(image, 0, 0);
    }
  };
  const drawOverview = () => { // only when the run or the width changes
    const width = strip.clientWidth, height = BENCH.matches ? 46 : 74;
    if (!width) return;
    const pen = pencil(overview, width, height), most = CHIP.simds * CHIP.slots;
    pen.fillStyle = "#2b2925"; pen.fillRect(0, 0, width, height);
    pen.fillStyle = "#ffd035";
    for (let i = 0; i < BUCKETS; ++i) { const tall = (facts.over.working[i] / 768) * (height - 4); pen.fillRect((i / BUCKETS) * width, height - tall, width / BUCKETS + 0.6, tall); }
    if (pinned && pinned.over !== facts.over.working) { // the lanes of the run to compare with, on the same scale of time
      pen.strokeStyle = "#ff8f5a"; pen.lineWidth = 2; pen.beginPath();
      for (let i = 0; i < BUCKETS; ++i) { const x = ((i + 0.5) / BUCKETS) * width * (pinned.cycles / run.cycles); if (x > width) break; pen.lineTo(x, height - (pinned.over[i] / 768) * (height - 4)); }
      pen.stroke();
    }
    pen.strokeStyle = "#ffffff"; pen.lineWidth = 1.8; pen.beginPath();
    for (let i = 0; i < BUCKETS; ++i) pen.lineTo(((i + 0.5) / BUCKETS) * width, height - 2 - (facts.over.waves[i] / most) * (height - 6));
    pen.stroke();
  };
  /** On a wide screen the rows share what is left below the GPU, so that all 16 slots stay in view. */
  const rowHeight = () => {
    const room = gantt.closest(".gpu");
    return BENCH.matches && room ? between(6, Math.floor((room.getBoundingClientRect().bottom - gantt.getBoundingClientRect().top - room.scrollTop - 30) / run.perSimd), 17) : 17;
  };
  const drawGantt = () => {
    const width = gantt.clientWidth, row = rowHeight(), left = 34, strip32 = BENCH.matches ? 20 : 32, gap = row > 10 ? 3 : 1, height = run.perSimd * row + strip32 + 8;
    if (!width) return;
    const pen = pencil(gantt, width, height), from = time - span * 0.35, scale = (width - left) / span, simd = simdOf(), x = (at) => left + (at - from) * scale;
    pen.save(); pen.beginPath(); pen.rect(left, 0, width - left, height); pen.clip();
    for (let slot = 0; slot < run.perSimd; ++slot) {
      pen.fillStyle = EMPTY; pen.fillRect(Math.max(left, x(0)), slot * row, Math.min(width, x(run.cycles)) - Math.max(left, x(0)), row - gap);
      for (const wave of places[simd * 16 + slot]) {
        if (wave.start > from + span) break;
        if (wave.end < from) continue;
        for (const { from: a, to: b, kind } of wave.parts) if (b > from && a < from + span) { pen.fillStyle = colour(kind); pen.fillRect(x(a), slot * row, Math.max(0.7, (b - a) * scale), row - gap); }
        pen.fillStyle = "#fff"; pen.fillRect(x(wave.start) - 1, slot * row, 2, row - gap);
      }
    }
    // The vector unit: as tall as the number of lanes that are on.
    const top = run.perSimd * row + 6;
    if (row < 11) pen.font = "9px sans-serif";
    pen.fillStyle = EMPTY; pen.fillRect(Math.max(left, x(0)), top, Math.min(width, x(run.cycles)) - Math.max(left, x(0)), strip32);
    for (const one of vectors[simd]) if (one.to > from && one.from < from + span) {
      const wide = Math.max(0.7, (one.to - one.from) * scale), tall = (strip32 * one.on) / lanes;
      pen.fillStyle = OFF; pen.fillRect(x(one.from), top, wide, strip32 - tall);
      pen.fillStyle = code[one.at].matrix ? "#ff8f5a" : "#ffd035"; pen.fillRect(x(one.from), top + strip32 - tall, wide, tall);
    }
    pen.fillStyle = "#fff"; pen.fillRect(x(time) - 1, 0, 2, height);
    pen.restore();
    const chosen = params.place[2];
    for (let slot = 0; slot < run.perSimd; ++slot) {
      const mine = slot === chosen;
      if (row < 11 && !mine && (slot % 2 || Math.abs(slot - chosen) < 2)) continue; // no room for every number
      pen.fillStyle = mine ? "#ffd035" : "#cfc8b4"; pen.fillText(`${mine ? "▸" : ""}${slot}`, mine ? 0 : 10, slot * row + row / 2 - (row > 10 ? 1 : 0));
    }
    pen.fillStyle = "#cfc8b4"; pen.fillText(t("lanes", "通道"), 0, top + strip32 / 2);
  };

  /** The registers of the chosen wave, from running its workgroup once more and writing everything down. */
  const recordOf = (wave) => {
    if (!traces.exact) return null;
    const assembled = assemble(code);
    return (records[wave.group] ??= runGroup(code, assembled, { lanes, threads, group: wave.group, setup: newSetup(), record: true }))[wave.inGroup].writes;
  };
  const overflow = () => table.classList.toggle("wide", table.scrollWidth > table.clientWidth + 1);
  let cells = null, shownWave = -1, shownHalf = -1;
  const drawTable = () => {
    const wave = waveNow(), at = time < wave.start ? -1 : stepAt(wave, time), writes = recordOf(wave), offset = half * 32;
    const used = writes ? [...new Set(writes.map((one) => one.register))].sort((a, b) => a - b) : [];
    if (!cells || shownWave !== wave.id || shownHalf !== half) {
      shownWave = wave.id; shownHalf = half;
      // One row for each lane, one column for each register.
      const columns = [[t("thread", "线程"), t("gl_GlobalInvocationID.x", "gl_GlobalInvocationID.x")], ["EXEC", t("On or off", "开着还是关着")], ...used.map((register) => [`v${register}`, ""])];
      const rows = Array.from({ length: 32 }, () => columns.map(() => h("td")));
      cells = [null, ...columns.map((_, i) => rows.map((row) => row[i]))];
      cells[1].forEach((cell, lane) => { const me = wave.inGroup * lanes + lane + offset; cell.textContent = me < threads ? wave.group * threads + me : "–"; });
      table.replaceChildren(h("table", {}, h("thead", {}, h("tr", {}, h("th", { scope: "col", text: t("lane", "通道") }), columns.map(([label, title]) => h("th", { scope: "col", text: label, title })))),
        h("tbody", {}, rows.map((row, lane) => h("tr", {}, h("th", { scope: "row", text: lane + offset }), row)))));
      overflow();
    }
    const now = Math.max(0, at), bits = half ? wave.high[now] : wave.low[now], begin = half ? wave.high[0] : wave.low[0], one = code[wave.steps[now]];
    const live = at >= 0 && time < wave.end, works = live && one.unit in UNITS && ["valu", "vmem", "lds"].includes(one.unit) && time < wave.times[now] + 1.5;
    cells[2].forEach((cell, lane) => {
      const there = (begin >>> lane) & 1, on = (bits >>> lane) & 1;
      cell.textContent = there ? (on ? "1" : "0") : "";
      cell.className = !there ? "none" : on ? (works ? "work" : "on") : "off";
    });
    used.forEach((register, i) => {
      const mine = writes.filter((write) => write.register === register && write.step <= at), write = mine.at(-1), old = mine.at(-2);
      const late = write && write.step >= 0 && time < wave.back[write.step], fresh = write && write.step === at && at >= 0;
      cells[3 + i].forEach((cell, lane) => {
        const there = (begin >>> lane) & 1, was = (write?.step >= 0 ? (half ? wave.high : wave.low)[write.step] : begin), changed_ = (was >>> lane) & 1;
        cell.textContent = !write || !there ? "" : late && changed_ ? "…" : shown((late ? old ?? write : write).values[lane + offset], (late && !changed_ && old ? old : write).kind);
        cell.className = !there ? "none" : late && changed_ ? "late" : fresh && changed_ ? "fresh" : (bits >>> lane) & 1 ? "" : "off";
      });
    });
  };
  const drawWave = () => {
    const [wgp, simd, slot] = params.place, wave = waveNow(), part = during(wave, time), at = stepAt(wave, time), one = code[wave.steps[Math.max(0, part ? wave.steps.indexOf(part.at, Math.max(0, at)) : at)]] ?? code[wave.steps[Math.max(0, at)]];
    const first = wave.group * threads + wave.inGroup * lanes, end = Math.min(first + lanes, (wave.group + 1) * threads) - 1;
    simdName.textContent = t(`Slots of WGP ${wgp}, SIMD ${simd}`, `WGP ${wgp}，SIMD ${simd} 的波次位`);
    route.textContent = t(`Workgroup ${wave.group}, wave ${wave.inGroup}, threads ${first} to ${end}. In slot ${slot} of WGP ${wgp}, SIMD ${simd}.`, `工作组 ${wave.group}，波次 ${wave.inGroup}，线程 ${first} 到 ${end}。在 WGP ${wgp}，SIMD ${simd} 的波次位 ${slot}。`);
    const on = at >= 0 ? ones(wave.low[at]) + (lanes === 64 ? ones(wave.high[at]) : 0) : 0, there = ones(wave.low[0]) + (lanes === 64 ? ones(wave.high[0]) : 0);
    nowText.replaceChildren(h("b", { text: time < wave.start ? t("Not started yet. ", "还没开始。") : time >= wave.end ? t("This wave is done. ", "这个波次做完了。") : `${KINDS[part?.kind ?? "issue"].name()}${t(". ", "。")}` }),
      time < wave.start ? t(`The dispatcher places it in cycle ${number(wave.start)}.`, `派发器在第 ${number(wave.start)} 个周期把它放上来。`) : time >= wave.end ? t("Its slot waits for the next one.", "它的位置在等下一个波次。") : part?.kind === "launch" ? t("The dispatcher has placed it. The first instruction follows after 58 cycles.", "派发器已经把它放上来，58 个周期后执行第一条指令。") : `${explain(one)} ${t(`${on} of ${lanes} lanes are on`, `${lanes} 条通道开着 ${on} 条`)}${there < lanes ? t(`, ${lanes - there} have no thread`, `，${lanes - there} 条没有线程`) : ""}${t(".", "。")}`);
    const line_ = list.children[one.at];
    list.querySelector(".here")?.classList.remove("here");
    if (time >= wave.start && time < wave.end) line_.classList.add("here");
    if (line_.offsetTop < list.scrollTop + 30 || line_.offsetTop > list.scrollTop + list.clientHeight - 50) list.scrollTop = line_.offsetTop - list.clientHeight / 2;
    const from = new Set((form.origins?.[one.at]?.from ?? []).map((n) => form.lines[n]));
    [...source.children].forEach((row, i) => row.classList.toggle("here", from.has(i + 1) && time >= wave.start && time < wave.end));
    const mark = source.querySelector(".here");
    if (mark && (mark.offsetTop < source.scrollTop || mark.offsetTop > source.scrollTop + source.clientHeight - 24)) source.scrollTop = mark.offsetTop - source.clientHeight / 2;
    drawTable();
  };
  let telling = 0;
  const draw = () => {
    params.time = time;
    if (!playing) { clearTimeout(telling); telling = setTimeout(() => { if (strip.clientWidth && !playing) changed(); }, 300); }
    const share = time / run.cycles;
    here.style.left = `${share * 100}%`;
    strip.setAttribute("aria-valuenow", Math.round(time)); strip.setAttribute("aria-valuetext", t(`cycle ${Math.round(time)}`, `第 ${Math.round(time)} 个周期`));
    drawGpu();
    const working = Math.round(vectors.reduce((sum, mine) => { const one = latest(mine, time, "from"); return sum + (one && time < one.to ? (one.on * 32) / (code[one.at].matrix ? lanes : 32 * (one.to - one.from)) : 0); }, 0));
    clock.replaceChildren(h("b", { text: t(`Model cycle ${number(time)}`, `模型第 ${number(time)} 个周期`) }), t(` of ${number(run.cycles)}`, `，共 ${number(run.cycles)} 个`), h("span", {}, h("i", { class: "line" }), t(`${number(taken)} of 384 slots taken`, `384 个波次位用了 ${number(taken)} 个`), h("i"), t(`${number(working)} of 768 lanes working`, `768 条通道有 ${number(working)} 条在算`)));
    const moment = moments.findLast(({ at }) => at <= time + 0.5);
    for (const one of moments) one.button?.setAttribute("aria-pressed", String(one === moment));
    story.textContent = moment?.text ?? "";
    drawQueue(); drawGantt(); drawWave();
  };

  /* Time */
  const pace = () => (speed === 0 ? 12 : (run.cycles / 25) * speed); // cycles for each second
  const tick = (stamp) => {
    if (!playing || !strip.isConnected) { playing = false; return; }
    time = Math.min(run.cycles, time + (Math.min(100, stamp - last) / 1000) * pace());
    last = stamp;
    if (time >= run.cycles) return toggle(false);
    draw();
    requestAnimationFrame(tick);
  };
  const playButton = h("button", { type: "button", class: "main", text: t("Play", "播放"), onclick: () => toggle() });
  const toggle = (on = !playing) => {
    if (on && (time >= run.cycles || time === params.opening)) time = 0;
    const paused = playing && !on;
    playing = on; playButton.textContent = on ? t("Pause", "暂停") : t("Play", "播放"); last = performance.now();
    if (on) requestAnimationFrame(tick); else if (paused) draw(); // which also saves the moment
  };
  const drag = (node, move, press) => {
    let start = null;
    node.addEventListener("pointerdown", (event) => { node.setPointerCapture(event.pointerId); toggle(false); start = { x: event.clientX, time, moved: false }; press?.(event); });
    node.addEventListener("pointermove", (event) => { if (!start) return; if (Math.abs(event.clientX - start.x) > 4) start.moved = true; if (start.moved || press) move(event, start); });
    node.addEventListener("pointerup", (event) => { if (start && !start.moved) node.dispatchEvent(new CustomEvent("tap", { detail: event })); start = null; });
    node.addEventListener("pointercancel", () => { start = null; });
  };
  const seek = (event) => { const box = strip.getBoundingClientRect(); goTo(((event.clientX - box.left) / box.width) * run.cycles); };
  drag(strip, seek, seek);
  const keys = (event) => {
    const on = event.target;
    if (event.defaultPrevented || !strip.clientWidth || event.ctrlKey || event.metaKey || event.altKey || on.closest?.("input, select, textarea, [role=tab], [role=slider]:not(.strip)") || (event.key === " " && on.closest?.("button, a, summary"))) return;
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key], up = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (way && !params.asked) goTo(time + (way * run.cycles) / 100);
    else if (way) event.shiftKey ? goTo(Math.floor(time) + way) : step(way);
    else if (event.key === " ") toggle();
    else if (event.key === "Home" && on === strip) goTo(0);
    else if (event.key === "End" && on === strip) goTo(run.cycles);
    else if (up && params.asked && BENCH.matches && scrollY < 200) { const [wgp, simd] = params.place; for (let slot = params.place[2] + up; slot >= 0 && slot < run.perSimd; slot += up) if (listAt(wgp, simd, slot).length) { choose([wgp, simd, slot]); break; } }
    else return;
    event.preventDefault();
  };
  addEventListener("keydown", keys);
  drag(gantt, (event, start) => goTo(start.time - ((event.clientX - start.x) / (gantt.clientWidth - 34)) * span));
  hint(gantt, (event) => {
    const box = gantt.getBoundingClientRect(), slot = Math.floor((event.clientY - box.top) / rowHeight()), when = time - span * 0.35 + ((event.clientX - box.left - 34) / (box.width - 34)) * span;
    const wave = slot < run.perSimd && event.clientX - box.left > 34 && latest(places[simdOf() * 16 + slot], when, "start");
    return wave && when < wave.end ? about(wave, when) : "";
  });
  gantt.addEventListener("tap", ({ detail }) => { // a wave and a moment
    const box = gantt.getBoundingClientRect(), slot = Math.floor((detail.clientY - box.top) / rowHeight()), when = time - span * 0.35 + ((detail.clientX - box.left - 34) / (box.width - 34)) * span;
    if (slot < run.perSimd) { params.place = [params.place[0], params.place[1], slot]; if (!listAt(...params.place).length) params.place[2] = 0; }
    goTo(detail.clientX - box.left > 34 ? when : time);
  });

  const findMoments = () => {
    const starts = run.waves.map((wave) => wave.start), first = Math.min(...ranges.map(([, to]) => to)), lastStart = Math.max(...starts), room = run.perSimd * CHIP.simds;
    const full = run.waves.filter((wave) => wave.start < first).length, back = Math.min(...run.flights.filter((one) => !one.store).map((one) => one.to));
    const cut = run.vector.find((one) => one.on < Math.min(lanes, threads - run.waves[one.wave].inGroup * lanes) && !code[one.at].matrix), most = Math.max(...facts.over.waves);
    const fullAt = Math.max(...run.waves.filter((wave) => wave.start < first).map((wave) => wave.start));
    let tail = BUCKETS - 1; while (tail > 0 && facts.over.waves[tail] < most * 0.15) --tail;
    const found = [
      // The start and the tail need no button: they are the two ends of the strip.
      { at: 0, quiet: true, name: t("Start", "开始"), text: (run.placing > run.waves.length ? t("The dispatcher places one wave every 4 cycles. ", "派发器每 4 个周期放一个波次。") : t("The dispatcher places one wave in each cycle. ", "派发器每个周期放一个波次。")) + t("Workgroups go round the six WGPs, so that all of them get something to do.", "工作组轮流分给六个 WGP，让每个都有事做。") },
      full >= room * 0.98 && run.waves.length > full ? { at: fullAt, name: t("All slots taken", "位置放满"), text: t(`${full} waves are on the GPU and no slot is free. The other workgroups have to wait in the queue.`, `GPU 上有 ${full} 个波次，没有空位了。其余的工作组只能排队。`) } : null,
      Number.isFinite(back) ? { at: back, name: t("First data arrives", "第一份数据到了"), text: t("Until now nearly every wave was waiting. From here on, waves whose data has come can compute, and the SIMD picks among them.", "在这之前，几乎每个波次都在等。从现在起，数据到了的波次可以算，SIMD 在它们中间挑。") } : null,
      cut ? { at: cut.from, wave: cut.wave, name: t("Lanes switch off", "有通道关掉了"), text: t("From here on, some lanes of a wave are off. The instruction takes as long as before, so their share of the work is lost.", "从这里开始，波次里有的通道关掉了。指令花的时间不变，这些通道的份额就浪费了。") } : null,
      { at: first, name: t("First group done", "第一组做完"), text: run.waves.length > full ? t("A workgroup is complete. Its slots are free, and the next workgroup in the queue takes them.", "一个工作组全部做完，位置空出来，队列里的下一组马上补上。") : t("A workgroup is complete. The queue is already empty, so its slots stay empty.", "一个工作组全部做完。队列早就空了，所以位置就空着。") },
      { at: lastStart, name: t("Queue empty", "队列空了"), text: t("The last workgroup has been placed. From now on every slot that becomes free stays empty.", "最后一个工作组也放上去了。从现在起，空出来的位置不会再有人补。") },
      { at: Math.min(run.cycles, ((tail + 1) / BUCKETS) * run.cycles), quiet: true, name: t("The tail", "收尾"), text: t("Only a few waves are left. The dispatch is over when the slowest one is, and most of the GPU has nothing to do.", "只剩几个波次。最慢的那个做完，dispatch 才算结束，而大半个 GPU 已经没事做了。") },
    ].filter(Boolean).filter(({ at }) => at < run.cycles);
    moments = [...found].sort((a, b) => a.at - b.at);
    jumps.replaceChildren(...moments.filter((one) => !one.quiet).map((one) => (one.button = h("button", { type: "button", text: one.name, onclick: () => { if (one.wave !== undefined) { const wave = run.waves[one.wave]; params.place = [wave.wgp, wave.simd, wave.slot]; } goTo(Math.ceil(one.at)); } }))));
  };
  const summary = () => {
    const { share, full, reasons } = facts, percent = (value) => `${(value * 100).toFixed(value && value < 0.095 ? 1 : 0)} %`;
    totals.replaceChildren(...[[number(run.cycles), t(`cycles, ${(run.cycles / 2800).toFixed(2)} µs at 2.8 GHz`, `个周期，2.8 GHz 下 ${(run.cycles / 2800).toFixed(2)} µs`)], [percent(share.working), t("of all lane-cycles computed something", "的通道周期真的在算")], [percent(full.slots), t("of the wave slots were taken on average", "的波次位平均被占用")]]
      .map(([value, words]) => h("div", {}, h("b", { text: value }), h("span", { text: words }))));
    const pieces = [["working", t("working", "在算"), "#ffd035"], ["off", t("switched off by a branch or loop", "被分支或循环关掉"), "#b8483a"], ["absent", t("no thread on the lane", "通道上没有线程"), "#8f8a7c"], ["narrow", t("waiting behind the narrow special function unit", "排在窄的特殊函数单元后面"), "#c9a2ff"], ["idle", t("vector unit had nothing to issue", "向量单元没有指令可发"), "light-dark(#d9d4c6,#3a362e)"]].filter(([key]) => share[key] > 0.0005);
    where.replaceChildren(h("h4", { text: t("Where the 768 lanes spent their time", "768 条通道的时间花在哪里") }), h("div", { class: "split", role: "img", "aria-label": pieces.map(([key, words]) => `${words} ${percent(share[key])}`).join(", ") }, pieces.map(([key, , tone]) => h("i", { style: `flex:${share[key]};background:${tone}` }))),
      h("p", { class: "key" }, pieces.map(([key, words, tone]) => h("span", {}, h("i", { style: `background:${tone}` }), `${percent(share[key])} ${words}`))));
    const units = [["valu", t("the vector units", "向量单元")], ["vmem", t("the load/store units", "取数单元")], ["lds", t("shared memory", "共享内存")], ["dram", t("the DRAM bandwidth", "内存带宽")], ["launch", t("the dispatcher", "派发器")]].sort((a, b) => full[b[0]] - full[a[0]]), [top, topName] = units[0];
    const wait = Object.entries(reasons).filter(([kind]) => ["memory", "shared", "barrier", "result", "unit", "store"].includes(kind)).sort((a, b) => b[1] - a[1])[0];
    const advice = { valu: t("Only less arithmetic makes it faster, or keeping more lanes on.", "要更快只能少算，或者让更多通道开着。"), vmem: t("Fewer or wider loads and stores make it faster.", "要更快，就少发几条读写，或者每条搬得更宽。"), lds: t("Fewer accesses to shared memory make it faster.", "要更快，就少访问共享内存。"), launch: t(`It starts one wave ${run.placing > run.waves.length ? "every 4 cycles" : "per cycle"}, and these waves are done so soon that the slots never fill up. Fewer, longer waves make better use of the GPU.`, `它每${run.placing > run.waves.length ? " 4 个" : "个"}周期才放一个波次，而这些波次很快就做完，位置一直放不满。波次少一些、长一些，GPU 才用得满。`), dram: t("Only moving fewer bytes makes it faster. Adding waves does not.", "要更快只能少搬字节，加波次没有用。") }[top];
    if (UNSURE.includes(name)) verdict.textContent = t("The model is not accurate for this example. Use it to see what a wave does, not to tune the shader.", "这个例子上模型不准。可以用它看波次在做什么，不要照它来优化。");
    else verdict.textContent = full[top] > 0.6 ? t(`The limit is ${topName}, busy ${percent(full[top])} of the time. ${advice}`, `瓶颈是${topName}，${percent(full[top])} 的时间在忙。${advice}`)
      : full.slots < 0.45 && run.groups * run.perGroup < CHIP.simds * run.perSimd ? t("The GPU is not full: there are fewer waves than slots. Add workgroups.", "GPU 没有放满：波次比位置少。多加些工作组试试。")
      : run.perSimd < Math.min(CHIP.slots, run.plan.perSimd) ? t(`No unit is full. Waves spend ${percent(wait[1])} of their time ${KINDS[wait[0]].name()}. Allow more waves on each SIMD and see whether they fill the gaps.`, `没有哪个单元是满的。波次有 ${percent(wait[1])} 的时间在“${KINDS[wait[0]].name()}”。让每个 SIMD 多放几个波次，看能不能填上空当。`)
      : t(`No unit is full. Waves spend ${percent(wait[1])} of their time ${KINDS[wait[0]].name()}, and there are not enough of them to fill the gaps.`, `没有哪个单元是满的。波次有 ${percent(wait[1])} 的时间在“${KINDS[wait[0]].name()}”，数量又不够填上空当。`);
  };

  const versus = h("p", { class: "versus-run", role: "status" }), pin = h("button", { type: "button" });
  const pinnedName = () => { const { name, lanes, groups, level, perSimd } = pinned; return `${name === "own" ? t("your own", "自己写的") : lesson(name).name}, ${lanes}, ${t(`${groups} groups`, `${groups} 组`)}, ${level === "DRAM" ? t("DRAM", "内存") : level}, ${t(`${perSimd} waves`, `${perSimd} 波次`)}`; };
  const drawPinned = () => {
    pin.textContent = pinned ? t("Stop comparing", "不比了") : t("Compare with this run", "拿这次来比");
    pin.title = pinned ? "" : t("Keeps this run as A. Then change a setting, the wave size or the example.", "把这次记作 A。然后改一个设置、波次宽度，或者换一个例子。");
    if (!pinned) return versus.replaceChildren();
    const change = (a, b) => { const by = Math.round((b / a - 1) * 100); return by ? t(`${Math.abs(by)} % ${by > 0 ? "more" : "fewer"}`, `${by > 0 ? "多" : "少"} ${Math.abs(by)} %`) : t("the same", "一样"); };
    versus.replaceChildren(h("i"), h("b", { text: `A: ${pinnedName()}. ` }), pinned.over === facts.over.working ? t("Now change something.", "现在改点什么。") : t(`A ${number(pinned.cycles)} cycles, now ${number(run.cycles)}: ${change(pinned.cycles, run.cycles)}. Lanes working: ${Math.round(pinned.working * 100)} %, now ${Math.round(facts.share.working * 100)} %.`, `A 用 ${number(pinned.cycles)} 个周期，现在 ${number(run.cycles)}：${change(pinned.cycles, run.cycles)}。在算的通道：${Math.round(pinned.working * 100)} %，现在 ${Math.round(facts.share.working * 100)} %。`));
  };
  pin.addEventListener("click", () => {
    pinned = pinned ? null : { name, lanes, groups: run.groups, level: params.level, perSimd: run.perSimd, cycles: run.cycles, working: facts.share.working, over: facts.over.working };
    drawPinned(); drawOverview();
  });

  const renew = () => {
    const share = run ? time / run.cycles : 0;
    setup = newSetup(); records = {}; cells = null;
    traces = follow(code, { lanes, threads, groups: params.groups, setup, trips: params.trips });
    run = play(code, traces.waves, { lanes, threads, level: params.level, slots: params.slots, vgprs: form.stats.vgprs, lds: form.stats.lds });
    if (!run) return false;
    facts = measure(run, threads);
    places = Array.from({ length: 384 }, () => []); vectors = Array.from({ length: 24 }, () => []);
    for (const wave of [...run.waves].sort((a, b) => a.start - b.start)) places[(wave.wgp * 4 + wave.simd) * 16 + wave.slot].push(wave);
    for (const one of run.vector) { const wave = run.waves[one.wave]; vectors[wave.wgp * 4 + wave.simd].push(one); }
    ranges = Array.from({ length: run.groups }, (_, group) => { const mine = run.waves.slice(group * run.perGroup, (group + 1) * run.perGroup); return [Math.min(...mine.map((one) => one.start)), Math.max(...mine.map((one) => one.end))]; });
    if (picture) for (const wave of run.waves) wave.stored = wave.times[wave.steps.findLastIndex((at) => code[at].store)];
    if (!listAt(...params.place)?.length) params.place = [0, 0, 0];
    if (!opened) { // Begin where there is something to see: when the GPU has just filled up.
      const most = Math.max(...facts.over.waves);
      params.opening = Math.round((facts.over.waves.findIndex((n) => n >= most * 0.97) / BUCKETS) * run.cycles);
      // If the shader has something special, show that instead, at the time nearest to it.
      const near = (list) => list.reduce((best, one) => (Math.abs(one.from - params.opening) < Math.abs(best.from - params.opening) ? one : best), list[0]);
      const special = near(run.waves.flatMap((wave) => wave.parts.filter(({ kind }) => kind === "barrier").map(({ from }) => ({ from, wave: wave.id }))))
        ?? near(run.vector.filter((one) => code[one.at].matrix)) ?? near(run.vector.filter(({ on }) => on && on <= lanes / 2));
      if (special) { const wave = run.waves[special.wave]; params.opening = Math.ceil(special.from); special.place = [wave.wgp, wave.simd, wave.slot]; }
      params.home = special?.place ?? [0, 0, Math.max(0, places.slice(0, 16).findIndex((mine) => { const wave = latest(mine, params.opening, "start"); return wave && ["valu", "result", "unit"].includes(during(wave, params.opening)?.kind); }))]; // a wave that is computing
      if (!params.asked) params.place = params.home;
    }
    time = params.time !== undefined ? Math.min(params.time, run.cycles) : opened ? share * run.cycles : params.opening;
    strip.setAttribute("aria-valuemax", Math.round(run.cycles));
    opened = true;
    findMoments(); summary(); drawPinned();
    return true;
  };
  const again = () => { toggle(false); const share = time / run.cycles; params.time = undefined;
    const { group, inGroup } = waveNow(); renew(); drawSetup();
    const same = run.waves[group * run.perGroup + inGroup]; if (same) params.place = [same.wgp, same.simd, same.slot]; // the wave stays chosen, wherever it is now
    time = share * run.cycles; drawOverview(); draw(); };
  let waiting = 0; // sliders ask for many runs, only the last one counts
  const soon = () => { clearTimeout(waiting); waiting = setTimeout(again, 120); };

  // Four colours for what a wave does. The text about the chosen wave has the exact reason.
  const legend = h("p", { class: "key" }, [["valu", t("computing", "在算")], ["salu", t("another instruction", "发别的指令")], ["result", t("waiting for its own result, starting or queueing", "等自己的结果、刚开始或在排队")], ["memory", t("waiting for data, stores or a barrier", "等数据、写内存或 barrier")]].map(([kind, words]) => h("span", {}, h("i", { style: `background:${colour(kind)}` }), words)));
  if (!renew()) return h("p", { class: "note", text: t("Not even one workgroup fits on a WGP, so it cannot run.", "一个 WGP 连一个工作组都放不下，所以跑不了。") });

  const recorded = recording(name, form, code);
  const setup_ = h("summary"), drawSetup = () => { setup_.textContent = t(`Change the run: ${run.groups} workgroups, ${run.perSimd} waves per SIMD, ${params.level}`, `改设置：${run.groups} 个工作组，每个 SIMD ${run.perSimd} 个波次，${params.level === "DRAM" ? "内存" : params.level}`); };
  const help = h("details", { class: "keys" }, h("summary", { text: "?", "aria-label": t("Keys and what is real", "快捷键，以及哪些是真的") }), h("div", {}, h("dl", {}, [[t("Space", "空格"), t("play or pause", "播放或暂停")], ["← →", t("previous or next instruction of this wave", "这个波次的上一条、下一条指令")], ["Shift ← →", t("one cycle back or on", "后退、前进一个周期")], ["↑ ↓", t("another wave of this SIMD, near the top of a wide page", "换这个 SIMD 上的另一个波次（宽屏，页面在顶部时）")], ["/", t("search the reference", "搜索速查")]].map(([key, what]) => h("div", {}, h("dt", { text: key }), h("dd", { text: what })))),
    h("p", { text: traces.exact
      ? t("Real: the machine code, the numbers in the lanes and which lanes are on, because the page executes the code. Waits and unit widths were measured on a 780M. A model: how waves are placed and picked, and that all data comes from one level.", "真的：机器码、通道里的数、哪些通道开着，因为页面真的执行了这段代码。等待和各单元的宽度是在 780M 上实测的。模型：波次怎样放、怎样挑，以及所有数据都来自同一级。")
      : t("Real: the machine code. Waits and unit widths were measured on a 780M. A model: everything else. It assumes that every if is entered and that all data comes from one level, and it has no numbers, because it does not know your buffers.", "真的：机器码。等待和各单元的宽度是在 780M 上实测的。其余是模型：假设每个 if 都走进去，所有数据都来自同一级。这里没有数值，因为页面不知道你的 buffer 里有什么。") })));
  drawSetup();
  const look = h("button", { type: "button", class: "main", text: t("Look at one wave", "看一个波次"), onclick: () => closeUp(true) }), back = h("button", { type: "button", class: "of-wave", text: t("‹ Whole GPU", "‹ 只看整块 GPU"), onclick: () => closeUp(false) });
  const bar = h("div", { class: "timebar" },
    h("div", { class: "transport" }, back, playButton,
      h("button", { type: "button", class: "of-wave", text: t("‹ Step", "‹ 上一条"), onclick: () => step(-1) }), h("button", { type: "button", class: "of-wave", text: t("Step ›", "下一条 ›"), onclick: () => step(1) }),
      menu("speed", t("Speed", "速度"), [[0, t("Very slow", "很慢")], [0.3, t("Slow", "慢")], [1, t("Normal", "中")], [3, t("Fast", "快")]], 1, (value) => { speed = value; }),
      h("details", { class: "setup" }, setup_, h("div", {},
        slider("run-size", t("Workgroups", "工作组"), { min: 1, max: 1024, value: params.groups }, (n) => { params.groups = n; soon(); }),
        slider("slots", t("Waves per SIMD", "每个 SIMD 的波次"), { min: 1, max: 16, value: params.slots }, (n) => { params.slots = Math.max(n, Math.ceil(run.perGroup / 2)); soon(); }),
        menu("level", t("All data comes from", "数据都来自"), LEVELS.map((one) => [one, one === "DRAM" ? t("DRAM", "内存") : one]), params.level, (level) => { params.level = level; again(); }),
        patterns ? menu("pattern", t("Values in x", "x 里的数"), patterns, params.pattern, (pattern) => { params.pattern = pattern; again(); }) : "",
        loops && !traces.exact ? slider("trips", t("Loop rounds", "循环圈数"), { min: 1, max: 32, value: params.trips }, (n) => { params.trips = n; soon(); }) : "", pin)),
      help,
      clock),
    strip);
  const node = h("div", { class: `watch${params.asked ? " near" : ""}` },
    h("div", { class: "dark stagegpu" },
      bar,
      h("div", { class: "result-line" }, verdict, versus),
      h("div", { class: "telling" }, jumps, story),
      h("div", { class: "bench" },
        h("section", { class: "gpu" },
          h("div", { class: picture ? "floor" : "" },
            picture ? h("div", { class: "side" }, h("h3", { text: t("The result", "结果") }), picture) : "",
            h("div", {}, h("div", { class: "row between" }, h("h3", { text: t("The whole GPU", "整块 GPU") }), counts),
              h("div", { class: "of-gpu guide" }, h("p", { text: t("Six WGPs with four SIMDs each. The 16 large cells of a SIMD are its places for waves, and the colour says what the wave does. The 32 small cells are its lanes, yellow when they compute.", "6 个 WGP，每个有 4 个 SIMD。一个 SIMD 的 16 个大格是波次的位置，颜色是这个波次在做什么。32 个小格是它的通道，在算的是黄色。") }), look),
              legend, h("div", { class: "wgps" }, wgps),
              h("div", { class: "row between sub" }, simdName, choice(t("Cycles shown", "显示的周期数"), [[60, t("60 cycles", "60 个周期")], [400, t("400 cycles", "400 个周期")]], span, (value) => { span = value; drawGantt(); })), gantt))),
        h("section", { class: "one" }, h("h3", { text: t("One wave", "一个波次") }), route, nowText, list, source),
        h("section", { class: "values" }, h("div", { class: "row between" }, h("h3", { text: t(`Its ${lanes} lanes`, `它的 ${lanes} 条通道`) }), halves),
          h("p", { class: "cells-key", text: `${t("… not back yet, red: switched off", "… 还没到，红：关掉了")}${threads % lanes ? t(", striped: no thread", "，斜纹：没有线程") : ""}` }), table))),
    recorded || extra.some(Boolean) ? tabs(t("More about this run", "这次运行的更多内容"), [
      [t("Where the time went", "时间花在哪里"), totals, where],
      [t("On a real 780M", "真机上"), recorded, extra]]) : [totals, where]);
  node.addEventListener("pointerdown", (event) => node.querySelectorAll("details[open]:not(.more)").forEach((box) => { if (!box.contains(event.target)) box.open = false; }));
  const sizes = [new ResizeObserver(() => {
    if (!strip.clientWidth) return;
    bar.style.setProperty("--above", `${6 - playButton.offsetTop}px`); // on a phone what is above Play scrolls away
    overflow(); drawOverview(); draw();
  }), new ResizeObserver(() => { if (BENCH.matches && gantt.clientWidth) drawGantt(); })];
  sizes[0].observe(strip);
  sizes[1].observe(gantt.closest(".gpu")); // The text above can take a second line, which leaves less room for the rows.
  leave = () => { playing = false; clearTimeout(telling); clearTimeout(waiting); removeEventListener("keydown", keys); sizes.forEach((one) => one.disconnect()); leave = () => {}; };
  return node;
}

// The map of the chip: one drawing that holds everything, and a camera that moves over it.
import { h, s, $, still } from "./dom.js";
import { quiz } from "./quiz.js";
import { t } from "./lang.js";
import { about as aboutKind } from "./parts.js";
import { CHIP } from "./model.js";

const W = 1200, H = 700;
const WGP = { w: 232, h: 318 };
const at = (wgp) => [196 + (wgp % 3) * 244, wgp < 3 ? 24 : 358];
const box = (x, y, w, h_, cls, r = 6) => s("rect", { x, y, width: w, height: h_, rx: r, class: cls });
const label = (x, y, text, size, cls = "", anchor = "middle") =>
  s("text", { x, y, "font-size": size, "text-anchor": anchor, class: cls, text });

let show = null, camera = [0, 0, W, H], moving = 0;
const frames = {}; // part id -> the rectangle to look at

function part(id, kind, title, rect, ...children) {
  frames[id] = rect;
  return s("g", { class: `part ${kind}`, id: `part-${id}`, "data-part": id, role: "button", tabindex: -1, "aria-label": title }, children);
}

function simd(wgp, cu, n, x, y) {
  const id = `${wgp}-${cu}-${n}`, slots = [], lanes = [];
  for (let i = 0; i < 16; ++i) slots.push(box(x + 4 + (i % 4) * 11, y + 26 + Math.floor(i / 4) * 9, 9, 7, "slot", 1.5));
  for (let i = 0; i < 32; ++i) lanes.push(box(x + 4 + (i % 8) * 5.4, y + 92 + Math.floor(i / 8) * 8, 4.2, 6, "lane", 1));
  return part(`simd-${id}`, "simd", `SIMD ${n}`, [x - 60, y - 17, 172, 181],
    box(x, y, 50, 150, "body"), label(x + 25, y + 11, `SIMD ${n}`, 8, "strong"),
    part(`slots-${id}`, "slots", t("Wave slots", "波次位"), [x - 60, y - 17, 172, 181], box(x + 2, y + 15, 46, 48, "hit"), label(x + 25, y + 22, t("16 wave slots", "16 个波次位"), 5, "fine"), slots),
    box(x + 4, y + 67, 42, 9, "registers", 1.5), label(x + 25, y + 73.5, t("1024 registers", "1024 个寄存器"), 4.6, "fine dark"),
    part(`lanes-${id}`, "lanes", t("Vector unit", "向量单元"), [x - 60, y - 17, 172, 181], box(x + 2, y + 80, 46, 46, "hit"), label(x + 25, y + 88, t("32 lanes", "32 条通道"), 5, "fine"), lanes),
    box(x + 4, y + 130, 42, 14, "scalar", 1.5), label(x + 25, y + 139, t("scalar unit", "标量单元"), 5, "fine dark"));
}

function wgpOf(n) {
  const [x, y] = at(n);
  const cus = [0, 1].map((cu) => {
    const left = x + 8 + cu * 110;
    return part(`cu-${n}-${cu}`, "cu", `CU ${cu}`, [left - 134, y + 28, 374, 218],
      box(left, y + 34, 106, 206, "body"), label(left + 53, y + 45, `CU ${cu}`, 9, "strong mid"),
      simd(n, cu, 0, left + 2, y + 50), simd(n, cu, 1, left + 54, y + 50),
      part(`L0-${n}-${cu}`, "cache", t("L0 cache", "L0 缓存"), [left - 134, y + 28, 374, 218], box(left + 3, y + 204, 100, 32, "body c0"), label(left + 53, y + 224, "L0  32 KiB", 11, "mid")));
  });
  return part(`wgp-${n}`, "wgp", `WGP ${n}`, [x - 50, y - 6, WGP.w + 100, WGP.h + 12],
    box(x, y, WGP.w, WGP.h, "body", 8), label(x + 12, y + 24, `WGP ${n}`, 20, "strong", "start"),
    cus,
    part(`lds-${n}`, "lds", t("Shared memory", "共享内存"), [x - 50, y - 6, WGP.w + 100, WGP.h + 12],
      box(x + 8, y + 246, 216, 62, "body"), label(x + 116, y + 284, t("Shared mem 128 KiB", "共享内存 128 KiB"), 20, "strong dark")));
}

function build() {
  const slices = [0, 1, 2, 3].map((n) => [box(1018, 60 + n * 154, 74, 146, "slice"), label(1055, 138 + n * 154, "512", 18, "dark"), label(1055, 158 + n * 154, "KiB", 15, "dark")]);
  const sticks = [0, 1, 2, 3].map((n) => [box(1122, 60 + n * 102, 62, 94, "stick"), label(1153, 112 + n * 102, t(`Ch ${n}`, `通道 ${n}`), 15, "dark")]);
  const wires = [0, 1].map((half) => {
    const y = half ? 517 : 183;
    return s("path", { class: "wire", d: `M172 ${y}H196 M916 ${y}H934 M996 ${y}H1012 M1098 ${half ? 400 : 200}H1118` });
  });
  return [
    box(0, 0, 1106, H, "die", 18), wires,
    part("front", "front", t("Command processor and dispatcher", "命令处理器和派发器"), [-200, 0, 700, 420], box(20, 24, 152, 652, "body", 8),
      [t("Command", "命令"), t("processor", "处理器")].map((text, i) => label(96, 150 + i * 32, text, t(24, 26), "strong")),
      label(96, 222, t("reads commands", "读驱动的命令"), 16), s("path", { class: "wire", d: "M96 246V330 M86 318L96 332L106 318" }),
      [t("Workgroup", "工作组"), t("dispatcher", "派发器")].map((text, i) => label(96, 376 + i * 32, text, t(24, 26), "strong")), label(96, 448, t("whole groups only", "放得下整组才放"), 16)),
    [0, 1, 2, 3, 4, 5].map(wgpOf),
    [0, 1].map((half) => {
      const y = half ? 358 : 24;
      return part(`GL1-${half}`, "cache", t("GL1 cache", "GL1 缓存"), [750, y - 20, 450, 358], box(934, y, 62, 318, "body c1", 8),
        label(965, y + 146, "GL1", 22, "strong"), label(965, y + 172, "256", 18), label(965, y + 192, "KiB", 15));
    }),
    part("L2", "cache", t("L2 cache", "L2 缓存"), [750, 0, 450, 700], box(1012, 24, 86, 652, "body c2", 8), label(1055, 48, "L2", 22, "strong dark"), slices),
    part("dram", "dram", t("DRAM", "内存"), [750, 0, 450, 700], box(1118, 24, 70, 446, "body", 8), label(1153, 48, t("DRAM", "内存"), 20, "strong dark"), sticks),
    part("cpu", "cpu", "CPU", [850, 350, 350, 350], box(1118, 496, 70, 180, "body", 8), label(1153, 572, "CPU", 22, "strong"),
      [t("shares", "和 GPU"), t("DRAM", "共用内存")].map((text, i) => label(1153, 598 + i * 20, text, 14))),
    s("g", { id: "racers" }),
  ];
}

const kindOf = (id) => id.split("-")[0];
const placeOf = (id) => id.split("-").slice(1);
function trail(id) {
  const kind = kindOf(id), [n, cu, k] = placeOf(id), steps = [["chip", "780M"]];
  if (["wgp", "cu", "simd", "slots", "lanes", "lds", "L0"].includes(kind)) steps.push([`wgp-${n}`, `WGP ${n}`]);
  if (["cu", "simd", "slots", "lanes", "L0"].includes(kind)) steps.push([`cu-${n}-${cu}`, `CU ${cu}`]);
  if (["simd", "slots", "lanes"].includes(kind)) steps.push([`simd-${n}-${cu}-${k}`, `SIMD ${k}`]);
  if (!["chip", "wgp", "cu", "simd"].includes(kind)) steps.push([id, aboutKind(kind).name]);
  return steps;
}

function look(target) {
  const from = camera, start = performance.now(), id = ++moving, map = $("map");
  const frame = (now) => {
    if (id !== moving) return;
    const done = still() ? 1 : Math.min(1, (now - start) / 550), ease = 1 - (1 - done) ** 3;
    camera = from.map((value, i) => value + (target[i] - value) * ease);
    map.setAttribute("viewBox", camera.join(" "));
    if (done < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

const go = (id) => { location.hash = id === "chip" ? "chip" : `chip/${id}`; };
function select(id) {
  show = id;
  const kind = kindOf(id), about = aboutKind(kind);
  document.querySelectorAll("#map .chosen").forEach((node) => node.classList.remove("chosen"));
  $(`part-${id}`)?.classList.add("chosen");
  // The keyboard goes through what is directly inside, or next to a part that has nothing inside.
  const depth = (node) => { let n = 0; for (let up = node; (up = up.parentNode.closest("[data-part]")); ) ++n; return n; };
  const parts = [...document.querySelectorAll("#map [data-part]")], me = $(`part-${id}`), inner = parts.filter((node) => (me ? me.contains(node) && node !== me && depth(node) === depth(me) + 1 : depth(node) === 0));
  const around = inner.length ? inner : parts.filter((node) => node.parentNode === me.parentNode);
  parts.forEach((node) => node.setAttribute("tabindex", around.includes(node) || node === me ? 0 : -1));
  const inside = ["cu", "simd", "slots", "lanes", "L0"].includes(kind);
  $("map").dataset.zoom = kind === "simd" || kind === "slots" || kind === "lanes" ? "simd" : inside ? "cu" : ["wgp", "lds"].includes(kind) ? "wgp" : "chip";
  look(["chip", "front", "GL1", "L2", "dram", "cpu"].includes(kind) ? [0, 0, W, H] : frames[id]);
  const pane = $("map").parentNode; // on a phone the map is wider than the screen
  if (kind !== "chip") pane.scrollLeft = ["L2", "dram", "cpu", "GL1"].includes(kind) ? pane.scrollWidth : kind === "front" ? 0 : (pane.scrollWidth - pane.clientWidth) / 2;
  $("trail").replaceChildren(...trail(id).map(([to, text], i, all) =>
    i < all.length - 1 ? h("button", { type: "button", text, onclick: () => go(to) }) : h("b", { text })));
  $("about").replaceChildren(
    h("h2", { text: about.name }), h("p", { class: "like", text: about.like }),
    h("p", { text: about.text }),
    h("dl", {}, about.facts.map(([value, text]) => h("div", {}, h("dt", { text: value }), h("dd", { text })))),
    h("p", { class: "tip" }, about.tip, about.go ? h("a", { href: `#${about.go[0]}`, text: about.go[1] }) : ""),
    quiz(kind));
}
/** The address of the first part of a kind, for example the first SIMD. */
export const partOf = (kind) => (kind === "chip" ? "chip" : `chip/${document.querySelector(`#map [data-part^="${kind}"]`).dataset.part}`);
export const showPart = (id) => { const wanted = id && $(`part-${id}`) ? id : "chip"; if (wanted !== show) select(wanted); };

// The race: one read from each level leaves the same SIMD at the same moment.
const paths = () => [
  [t("Shared memory", "共享内存"), CHIP.ldsWait, [[893, 150], [893, 300]], "#3fc9ae"],
  ["L0", CHIP.wait.L0, [[870, 150], [870, 244]], "#cdd8ff"],
  ["GL1", CHIP.wait.GL1, [[900, 130], [965, 130]], "#a9baff"],
  ["L2", CHIP.wait.L2, [[900, 100], [1055, 100]], "#7f9bff"],
  [t("DRAM", "内存"), CHIP.wait.DRAM, [[900, 78], [1153, 78]], "#ff8f5a"],
];
let race = 0;
function run() {
  select("chip");
  const pane = $("map").parentNode;
  pane.scrollLeft = pane.scrollWidth;
  $("trail").scrollIntoView({ block: "start" });
  const RACE = paths(), id = ++race, rows = $("race"), start = performance.now(), slow = still() ? 0.001 : 9; // ms for one cycle
  const dots = RACE.map(([, , , colour]) => s("circle", { r: 9, fill: colour, class: "racer" }));
  const tags = RACE.map(([, , [, b]], i) => s("text", { x: b[0] - (i ? 14 : -14), y: b[1] + (i === 1 ? 22 : -12), "font-size": 19, "text-anchor": i ? "end" : "start", class: "strong tag" }));
  $("racers").replaceChildren(...RACE.map(([, , [a, b], colour]) => s("path", { d: `M${a}L${b}`, stroke: colour, class: "track" })), ...dots, ...tags);
  const bars = RACE.map(([name, , , colour]) => {
    const bar = h("i", { style: `background:${colour}` }), value = h("b", { text: "0" });
    return { bar, value, row: h("div", { class: "bar" }, h("span", { text: name }), h("div", {}, bar), value) };
  });
  rows.replaceChildren(...bars.map(({ row }) => row));
  const frame = (now) => {
    if (id !== race) return;
    const cycle = (now - start) / slow;
    RACE.forEach(([, wait, [a, b]], i) => {
      const done = Math.min(1, cycle / wait), away = 1 - Math.abs(2 * done - 1);
      dots[i].setAttribute("cx", a[0] + (b[0] - a[0]) * away);
      dots[i].setAttribute("cy", a[1] + (b[1] - a[1]) * away);
      bars[i].bar.style.width = `${(Math.min(cycle, wait) / CHIP.wait.DRAM) * 100}%`;
      bars[i].value.textContent = `${Math.round(Math.min(cycle, wait))}${done === 1 ? t(" cycles, back", " 个周期，到了") : ""}`;
      tags[i].textContent = done === 1 ? wait : "";
    });
    if (cycle < CHIP.wait.DRAM) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export function start() {
  const map = $("map");
  redraw();
  const pick = (event) => {
    const chain = [];
    for (let node = event.target.closest("[data-part]"); node; node = node.parentNode.closest("[data-part]")) chain.unshift(node.dataset.part);
    if (!chain.length) return go("chip");
    // One step deeper than what is shown, so that a click on the whole chip opens a WGP and not a tiny lane.
    const known = trail(show).map(([id]) => id), depth = chain.findLastIndex((id) => known.includes(id));
    go(chain[Math.min(depth + 1, chain.length - 1)]);
  };
  map.addEventListener("click", pick);
  map.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); const id = event.target.dataset.part ?? "chip"; go(id); requestAnimationFrame(() => $(`part-${id}`)?.focus()); }
    if (event.key === "Escape") { const id = trail(show).at(-2)?.[0] ?? "chip"; go(id); requestAnimationFrame(() => ($(`part-${id}`) ?? map.querySelector("[tabindex='0']")).focus()); }
  });
  $("run-race").addEventListener("click", run);
}
/** Draws the map again, in the language of now, where it was. */
export function redraw() {
  ++race;
  $("map").replaceChildren(...build().flat(9));
  $("race").replaceChildren(h("p", { class: "mut", text: t("Press Go and watch the map above.", "按“出发”，看上面的芯片图。") }));
  select(show ?? "chip");
}

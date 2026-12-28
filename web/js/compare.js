// GLSL, SPIR-V and machine code side by side. Pointing at a line lights up what it became and what it came from.
import { h, s } from "./dom.js";
import { t } from "./lang.js";
import { UNITS, explain } from "./isa.js";
import { coloured, entryOf, said } from "./code.js";

const HUES = ["#ffd035", "#7f9bff", "#ff8f5a", "#3fc9ae", "#c9a2ff", "#a8d08d", "#ff9db0", "#6fd3ff"];
/** Wide enough for the lines between the panes. */
const WIRED = matchMedia("(min-width:1001px)");
let open = false; // the declarations of SPIR-V

/** `lookUp(form, name)` opens the reference. */
export function compare(form, program, lookUp) {
  const glsl = form.glsl.replace(/\n$/, "").split("\n"), spirv = form.spirv.split("\n").filter((line) => line.trim()).map((line) => line.trim());
  const lineOf = form.lines ?? [], origins = form.origins ?? [];
  const body = spirv.findIndex((line) => / = OpFunction /.test(line));
  const from = (at) => origins[at]?.from ?? [];
  const linesOf = (at) => [...new Set(from(at).map((n) => lineOf[n]).filter(Boolean))];

  // Every line of GLSL that does something has its own colour, which its SPIR-V and its machine code share.
  const busy = [...new Set(lineOf.slice(body).filter(Boolean))].sort((a, b) => a - b);
  const hue = (line) => (busy.includes(line) ? HUES[busy.indexOf(line) % HUES.length] : "");

  const rows = { glsl: [], spirv: [], rdna3: [] };
  const row = (kind, at, line, content, number) => {
    const node = h("li", { style: hue(line) ? `--hue:${hue(line)}` : undefined },
      h("button", { type: "button", "aria-pressed": "false" }, number ? h("i", { text: number }) : "", h("code", {}, content)));
    node.addEventListener("mouseenter", () => { if (!pinned) show(kind, at); });
    node.firstChild.addEventListener("focus", () => { if (!pinned) show(kind, at); });
    node.addEventListener("click", () => {
      const same = pinned && pinned[0] === kind && pinned[1] === at;
      pinned = same ? null : [kind, at];
      show(kind, at);
    });
    rows[kind][at] = node;
    return node;
  };
  let pinned = null;

  const left = h("ol", {}, glsl.map((line, i) => row("glsl", i + 1, i + 1, line ? coloured("glsl", line) : " ", i + 1)));
  const fold = h("button", { type: "button", class: "fold" });
  const middle = h("ol", {});
  const lineUp = () => {
    fold.textContent = open ? t("Hide the declarations", "收起声明") : t(`Show ${body} lines of declarations`, `展开 ${body} 行声明`);
    fold.setAttribute("aria-expanded", String(open));
    middle.replaceChildren(...rows.spirv.filter((_, i) => open || i >= body));
  };
  spirv.forEach((line, i) => row("spirv", i, lineOf[i], coloured("spirv", line)));
  fold.addEventListener("click", () => { open = !open; lineUp(); draw(); });

  let at = 0;
  const right = h("ol", {}, form.isa.split("\n").filter((line) => line.trim()).map((line) => {
    if (/^BB\d+:/.test(line)) return h("li", { class: "mark" }, coloured("rdna3", line));
    const one = program.code[at];
    return row("rdna3", at++, linesOf(one.at)[0], coloured("rdna3", one.text, one.matrix ? "matrix" : one.unit));
  }));

  /* What belongs together */
  const words = h("p", { class: "now", role: "status" });
  let chosen = null;
  const machine = (test) => program.code.map((one) => one.at).filter((i) => from(i).some(test));
  function related(kind, i) {
    if (kind === "glsl") {
      const its = lineOf.map((line, n) => (line === i ? n : -1)).filter((n) => n >= 0);
      return { glsl: [i], spirv: its, rdna3: machine((n) => lineOf[n] === i) };
    }
    if (kind === "spirv") return { glsl: lineOf[i] ? [lineOf[i]] : [], spirv: [i], rdna3: machine((n) => n === i) };
    return { glsl: linesOf(i), spirv: from(i), rdna3: [i] };
  }
  const link = (kind, entry) => (entry ? h("button", { type: "button", class: "link", text: t("Look it up", "查速查表"), onclick: () => lookUp(kind, entry[0]) }) : "");
  function sentence(kind, i, its) {
    const spirvCount = its.spirv.length, asmCount = its.rdna3.length;
    if (kind === "glsl") {
      if (!spirvCount) return [h("b", { text: t(`Line ${i}: `, `第 ${i} 行：`) }), t("nothing to execute here.", "这一行没有要执行的东西。")];
      const inside = its.spirv.some((n) => n >= body);
      return [h("b", { text: t(`Line ${i}: `, `第 ${i} 行：`) }), inside
        ? t(`${spirvCount} SPIR-V instruction${spirvCount > 1 ? "s" : ""}, ${asmCount} machine instruction${asmCount === 1 ? "" : "s"}.`, `${spirvCount} 条 SPIR-V，${asmCount} 条机器指令。`) + (WIRED.matches ? t(" A dashed line leads to what the compiler added, such as waits.", "虚线连着的，是编译器为它加的，例如等待。") : "")
        : t("a declaration. It is among the declarations of SPIR-V and makes no machine code by itself.", "这是声明，在 SPIR-V 的声明里，本身不产生机器码。")];
    }
    if (kind === "spirv") {
      const entry = entryOf("spirv", spirv[i]);
      return [h("b", { text: `${entry?.[0] ?? "SPIR-V"}: ` }), entry ? said(entry) : "", i >= body && !asmCount && origins.length ? t(" It has no machine instruction of its own: the compiler merged it into another one or did not need it.", " 它没有自己的机器指令：编译器把它并进了别的指令，或者用不着。") : "", " ", link("spirv", entry)];
    }
    const one = program.code[i], entry = entryOf("rdna3", one.text);
    return [h("b", { text: t(`${UNITS[one.unit].name}: `, `${UNITS[one.unit].name}：`) }), explain(one),
      origins.length && !origins[i]?.sure && spirvCount ? t(" You did not write this. The compiler added it for the instruction it is linked to.", " 这不是你写的，是编译器为连着的那条指令加的。") : "", " ", link("rdna3", entry)];
  }
  function show(kind, i) {
    const its = related(kind, i);
    chosen = { kind, i, its };
    for (const [name, list] of Object.entries(rows)) list.forEach((node, n) => {
      node.classList.toggle("lit", its[name].includes(n));
      node.classList.toggle("main", name === kind && n === i);
      node.firstChild.setAttribute("aria-pressed", String(Boolean(pinned) && name === kind && n === i));
    });
    fold.classList.toggle("lit", !open && its.spirv.some((n) => n < body));
    box.classList.toggle("pinned", Boolean(pinned));
    words.replaceChildren(...sentence(kind, i, its));
    for (const [name, pane] of Object.entries(panes)) {
      const first = its[name].map((n) => rows[name][n]).find((node) => node?.isConnected);
      if ((name !== kind || !shown) && first) reveal(pane, first);
    }
    draw();
  }
  /** Scrolls only inside the pane, never the page. */
  function reveal(pane, node) {
    const a = pane.getBoundingClientRect(), b = node.getBoundingClientRect();
    if (b.top < a.top) pane.scrollTop += b.top - a.top - 20;
    else if (b.bottom > a.bottom) pane.scrollTop += b.bottom - a.bottom + 20;
  }

  /* The lines between the panes */
  const wires = s("svg", { class: "wires", "aria-hidden": "true" });
  function draw() {
    if (!chosen || !box.isConnected) return;
    const frame = board.getBoundingClientRect(), { its } = chosen;
    if (!WIRED.matches) return wires.replaceChildren();
    const place = (name, n) => {
      const node = rows[name][n]?.isConnected ? rows[name][n] : name === "spirv" && !open && n < body ? fold : null;
      if (!node) return null;
      const box = node.getBoundingClientRect(), pane = panes[name].getBoundingClientRect(), y = Math.min(pane.bottom, Math.max(pane.top, box.top + box.height / 2));
      return { y: y - frame.top, left: pane.left - frame.left, right: pane.right - frame.left };
    };
    const seen = new Set();
    const wire = (a, b, colour, sure) => {
      if (!a || !b) return "";
      const key = [a.y, a.right, b.y].map(Math.round).join();
      if (seen.has(key)) return "";
      seen.add(key);
      const x = (a.right + b.left) / 2;
      return s("path", { d: `M${a.right} ${a.y}C${x} ${a.y} ${x} ${b.y} ${b.left} ${b.y}`, style: `stroke:${colour || "#efede6"}`, class: sure ? "" : "added" });
    };
    wires.replaceChildren(
      ...its.spirv.filter((n) => its.glsl.includes(lineOf[n])).map((n) => wire(place("glsl", lineOf[n]), place("spirv", n), hue(lineOf[n]), true)),
      ...its.rdna3.flatMap((i) => from(i).filter((n) => its.spirv.includes(n)).map((n) => wire(place("spirv", n), place("rdna3", i), hue(lineOf[n]), origins[i].sure))));
  }

  const panes = { glsl: h("div", { class: "pane" }, left), spirv: h("div", { class: "pane" }, fold, middle), rdna3: h("div", { class: "pane" }, right) };
  const board = h("div", { class: "board3" },
    h("h3", { text: t("GLSL, what you write", "GLSL，你写的") }), h("h3", { text: t("SPIR-V, what the driver gets", "SPIR-V，交给驱动的") }, h("small", { text: "glslc -O" })), h("h3", { text: t("RDNA3, what runs", "RDNA3，真正执行的") }, h("small", { text: t("RADV, fully optimized", "RADV，完整优化") })),
    panes.glsl, panes.spirv, panes.rdna3, wires);
  const box = h("div", { class: "compare" }, h("div", { class: "words" }, words, h("p", { class: "hint", text: t("Point at any line. Click to keep it, click again to let go.", "指着任何一行看。点一下固定，再点一下松开。") })), board);
  box.addEventListener("keydown", (event) => { if (event.key === "Escape") { pinned = null; show(chosen.kind, chosen.i); } });
  for (const pane of Object.values(panes)) pane.addEventListener("scroll", draw, { passive: true });
  let shown = false; // Only what is on the page can be scrolled to.
  new ResizeObserver(() => { if (shown) return draw(); show(chosen.kind, chosen.i); shown = true; }).observe(board);
  lineUp();

  const most = program.code.find((one) => one.matrix) ?? program.code.find((one) => one.unit === "vmem") ?? program.code[0];
  const first = linesOf(most.at)[0];
  if (first) show("glsl", first); else show("rdna3", most.at);
  /** Points at the first line that uses an entry of the reference. */
  box.find = (test) => {
    for (const [name, list] of [["glsl", glsl], ["spirv", spirv], ["rdna3", program.code.map((one) => one.text)]]) {
      const n = list.findIndex((line, i) => test(name, line) && !(name === "spirv" && i < body && !open && (open = true, lineUp(), false)));
      if (n >= 0) { pinned = [name, name === "glsl" ? n + 1 : n]; show(...pinned); return true; }
    }
    return false;
  };
  return box;
}

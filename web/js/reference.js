// The Reference page: GLSL, SPIR-V and RDNA3 in one list that can be searched, each entry with what it becomes.
import { h, $ } from "./dom.js";
import { t } from "./lang.js";
import { ENTRIES } from "./entries.js";
import { EXAMPLES } from "../data/examples.js";
import { coloured, covers } from "./code.js";
import { parse } from "./isa.js";

export const FORMS = { glsl: "GLSL", spirv: "SPIR-V", rdna3: "RDNA3" };
const state = { form: "all", words: "" };
const LIST = Object.entries(ENTRIES).flatMap(([form, groups]) => groups.flatMap(([group, entries]) =>
  entries.map(([name, code, en, zh, more]) => ({ form, group, name, code, en, zh, more, text: [name, code, en, zh, ...group, ...more, FORMS[form]].join(" ").toLowerCase() }))));
// Backwards: what an entry comes from.
const sources = (one) => LIST.filter((other) => other.form !== "rdna3" && other.more.includes(one.name) && NEXT[other.form] === one.form);
const NEXT = { glsl: "spirv", spirv: "rdna3" };

/** Does this line of an example use the entry? */
export function uses(one, form, line) {
  if (form !== one.form) return false;
  if (form === "rdna3") return covers(one.name, line.trim().split(/\s/)[0]);
  if (form === "spirv") return (line.match(/\w+/g) ?? []).some((word) => covers(one.name, word));
  const name = one.name.replace("()", "");
  return !/^\s*(\/\/|#)/.test(line) && /^\w+$/.test(name) && new RegExp(`\\b${name}\\b`).test(line);
}
const examplesOf = (one) => Object.entries(EXAMPLES).filter(([, forms]) => forms["32"][{ glsl: "glsl", spirv: "spirv", rdna3: "isa" }[one.form]].split("\n").some((line) => uses(one, one.form, line))).map(([name]) => name);
const unitOf = (code) => { const [one] = parse(code).code; return one.matrix ? "matrix" : one.unit; };

/** Opens the page with this in the search box. */
export function search(form, words) { state.form = form; state.words = words; }

/** `openExample(name, entry)` shows where an example uses an entry. */
export function drawReference(openExample) {
  const list = h("div", { class: "entries" }), count = h("p", { class: "small", role: "status" });
  const input = h("input", { type: "search", id: "look", placeholder: t("fma, barrier, v_wmma, load…", "fma、barrier、v_wmma、读取……"), autocomplete: "off", spellcheck: "false", value: state.words });
  const jump = (form, name) => { search(form, name); input.value = name; choose(); draw(); scrollTo(0, 0); };
  const chips = Object.entries({ all: t("All", "全部"), ...FORMS }).map(([form, text]) => h("button", { type: "button", "data-form": form, text, onclick: () => { state.form = form; choose(); draw(); } }));
  const choose = () => chips.forEach((chip) => chip.setAttribute("aria-pressed", String(chip.dataset.form === state.form)));
  const names = (label, form, its) => (its.length ? h("p", { class: "leads" }, h("span", { text: label }), its.map((name) => h("button", { type: "button", class: "link", text: name, onclick: () => jump(form, name) }))) : "");
  const card = (one) => {
    const real = one.form !== "rdna3" || /^[vsdb][a-z]*_/.test(one.name), its = examplesOf(one), cost = one.form === "rdna3" && one.more.length ? t(...one.more) : "";
    return h("li", {}, h("div", {}, h("h4", {}, h("code", { text: one.name })), h("p", { text: t(one.en, one.zh) }), cost ? h("p", { class: "cost", text: t(`Cost: ${cost}`, `代价：${cost}`) }) : ""),
      h("div", {}, h("pre", {}, h("code", {}, coloured(one.form, one.code, one.form === "rdna3" && real && one.name[0] !== "_" ? unitOf(one.code) : ""))),
        one.form in NEXT ? names(t("Usually becomes", "通常变成"), NEXT[one.form], one.more) : "", names(t("Comes from", "来自"), one.form === "rdna3" ? "spirv" : "glsl", one.form === "glsl" ? [] : sources(one).map((other) => other.name)),
        its.length ? h("p", { class: "leads" }, h("span", { text: t("See it in", "例子") }), its.map((name) => h("button", { type: "button", class: "link", text: name, onclick: () => openExample(name, one) }))) : ""));
  };
  const draw = () => {
    const words = state.words.toLowerCase().split(/\s+/).filter(Boolean);
    const found = LIST.filter((one) => (state.form === "all" || one.form === state.form) && words.every((word) => one.text.includes(word.replace(/\*$/, ""))));
    const exact = found.filter((one) => words.length && one.name.toLowerCase() === state.words.toLowerCase());
    const groups = new Map(exact.length ? [[t("Exact match", "完全一致"), exact]] : []);
    for (const one of found) if (!exact.includes(one)) {
      const title = `${FORMS[one.form]}: ${t(...one.group)}`;
      groups.set(title, [...(groups.get(title) ?? []), one]);
    }
    count.textContent = t(`${found.length} of ${LIST.length} entries`, `${LIST.length} 条里的 ${found.length} 条`);
    list.replaceChildren(...[...groups].map(([title, its]) => h("section", {}, h("h3", { text: title }), h("ul", {}, its.map(card)))),
      found.length ? "" : h("p", { text: t("Nothing found. Try a shorter word, for example load or cmp.", "没有找到。换个短一点的词试试，例如 load 或 cmp。") }));
  };
  input.addEventListener("input", () => { state.words = input.value.trim(); draw(); });
  choose(); draw();
  $("reference-here").replaceChildren(h("h1", { text: t("Reference", "速查") }),
    h("p", { text: t("The GLSL, SPIR-V and RDNA3 that you meet in compute shaders, and what becomes what. It is a selection, not the whole language.", "计算着色器里常见的 GLSL、SPIR-V 和 RDNA3，以及谁会变成谁。这是挑选过的，不是全部。") }),
    h("div", { class: "finder" }, h("label", { for: "look", text: t("Search", "搜索") }), input, h("div", { class: "choice", role: "group", "aria-label": t("Language", "哪一种") }, h("div", {}, chips))),
    count, list,
    h("p", { class: "small", text: t("“Becomes” was checked by compiling with RADV for the 780M. A different surrounding can give different instructions. Costs of multiply-adds, matrix multiplies and memory were measured, the others are those that the LLVM compiler assumes.", "“变成”一栏用 RADV 为 780M 实际编译核对过，换个上下文可能得到别的指令。乘加、矩阵乘和内存的代价是实测的，其余是 LLVM 编译器采用的数。") }));
}

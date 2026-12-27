// Small helpers for the page. Text always goes in as text, never as markup.
import { t } from "./lang.js";

const SVG = "http://www.w3.org/2000/svg";

function fill(node, props, children) {
  for (const [name, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === false) continue;
    if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else if (name === "text") node.textContent = value;
    else if (name === "value") node.value = value;
    else node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children.flat(9).filter((child) => child !== undefined && child !== null && child !== false));
  return node;
}
export const h = (tag, props, ...children) => fill(document.createElement(tag), props, children);
export const s = (tag, props, ...children) => fill(document.createElementNS(SVG, tag), props, children);
export const $ = (id) => document.getElementById(id);

/** A group of buttons of which one is chosen. */
export function choice(label, options, chosen, change) {
  const box = h("div", { class: "choice", role: "group", "aria-label": label }, h("span", { text: label }));
  const buttons = options.map(([value, text]) =>
    h("button", { type: "button", text, onclick: () => { show(value); change(value); } }));
  const show = (value) => buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(options[i][0] === value)));
  box.append(h("div", {}, buttons));
  show(chosen);
  box.show = show;
  return box;
}

export function slider(id, label, { min, max, step = 1, value, format = String }, change) {
  const out = h("output", { for: id, text: format(value) });
  const input = h("input", { id, type: "range", min, max, step });
  input.value = value;
  input.addEventListener("input", () => { out.textContent = format(+input.value); change(+input.value); });
  const box = h("label", { class: "slider", for: id }, h("span", { text: label }), out, input);
  box.set = (next) => { input.value = next; out.textContent = format(+input.value); };
  return box;
}

/** Guess first, then read why. */
export function quiz({ ask, options, right, why }) {
  const reply = h("p", { class: "why", role: "status" });
  const buttons = options.map((text, i) =>
    h("button", { type: "button", text, onclick: () => {
      buttons.forEach((button, k) => { button.dataset.is = k === right ? "right" : k === i ? "wrong" : ""; });
      reply.textContent = (i === right ? t("Right. ", "对。") : t(`No, the answer is “${options[right]}”. `, `不对，是“${options[right]}”。`)) + why;
    } }));
  return h("section", { class: "quiz" }, h("h3", { text: t("Take a guess first", "先猜一猜") }), h("p", { text: ask }), h("div", {}, buttons), reply);
}

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const number = (value) => Math.round(value).toLocaleString("en-US");
/** What a wave can be doing: its name, a short one for the small boxes, and its colour. */
export const KINDS = {
  valu: { name: () => t("computing (vector)", "在算（向量）"), short: () => t("vector", "在算"), colour: "#ffd035" },
  salu: { name: () => t("scalar", "标量"), short: () => t("scalar", "标量"), colour: "#f4efe2" },
  smem: { name: () => t("scalar", "标量"), short: () => t("scalar", "标量"), colour: "#f4efe2" },
  issue: { name: () => t("scalar", "标量"), short: () => t("scalar", "标量"), colour: "#f4efe2" },
  lds: { name: () => t("sending to shared memory", "发共享内存"), short: () => t("shared mem", "发共享内存"), colour: "#3fc9ae" },
  vmem: { name: () => t("sending a load or store", "发读写"), short: () => t("load/store", "发读写"), colour: "#7f9bff" },
  memory: { name: () => t("waiting for memory", "等内存数据"), short: () => t("wait: memory", "等内存数据"), colour: "#34457f" },
  shared: { name: () => t("waiting for shared memory or descriptors", "等共享内存或描述符"), short: () => t("wait: shared", "等共享内存"), colour: "#1f5f54" },
  barrier: { name: () => t("waiting at a barrier", "等 barrier"), short: () => t("wait: barrier", "等 barrier"), colour: "#e0604c" },
  result: { name: () => t("waiting for its own last result", "等自己上一条的结果"), short: () => t("wait: result", "等上一条"), colour: "#7a6a34" },
  unit: { name: () => t("unit busy, queueing", "单元正忙，排队"), short: () => t("wait: unit", "单元正忙"), colour: "#6b665a" },
};

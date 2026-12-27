// Small helpers for the page. Text always goes in as text, never as markup.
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
      reply.textContent = (i === right ? "对。" : `不对，是“${options[right]}”。`) + why;
    } }));
  return h("section", { class: "quiz" }, h("h3", { text: "先猜一猜" }), h("p", { text: ask }), h("div", {}, buttons), reply);
}

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const number = (value) => Math.round(value).toLocaleString("en-US");
export const KINDS = {
  valu: ["在算（向量）", "#ffd035"], salu: ["标量", "#f4efe2"], smem: ["标量", "#f4efe2"], issue: ["标量", "#f4efe2"],
  lds: ["发共享内存", "#3fc9ae"], vmem: ["发读写", "#7f9bff"],
  memory: ["等内存数据", "#34457f"], shared: ["等共享内存或描述符", "#1f5f54"], barrier: ["等 barrier", "#e0604c"],
  result: ["等自己上一条的结果", "#7a6a34"], unit: ["单元正忙，排队", "#6b665a"],
};

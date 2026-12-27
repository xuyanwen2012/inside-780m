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

/** One of several, in a small menu. */
export function menu(id, label, options, chosen, change) {
  const list = h("select", { id }, options.map(([value, text]) => h("option", { value: String(value), text })));
  list.value = String(chosen);
  list.addEventListener("change", () => change(options[list.selectedIndex][0]));
  return h("label", { class: "menu", for: id }, h("span", { text: label }), list);
}

/** Explains what the mouse is on. `about` gives the text for a pointer event, or nothing. */
export function hint(node, about) {
  const box = document.querySelector(".hover") ?? document.body.appendChild(h("div", { class: "hover", hidden: true }));
  const hide = () => { box.hidden = true; };
  node.addEventListener("pointermove", (event) => {
    const text = event.pointerType === "mouse" && !event.buttons && about(event);
    if (!text) return hide();
    box.hidden = false; box.textContent = text;
    const { width, height } = box.getBoundingClientRect(), above = event.clientY > innerHeight - height - 30;
    box.style.left = `${Math.max(6, Math.min(event.clientX + 14, innerWidth - width - 6))}px`;
    box.style.top = `${above ? event.clientY - height - 12 : event.clientY + 18}px`;
  });
  node.addEventListener("pointerleave", hide); node.addEventListener("pointerdown", hide);
}

/** Tabs: [name, content]. A tab that is opened for the first time may still have to draw, so `shown` is called. */
export function tabs(label, pages, shown) {
  const show = (at) => { buttons.forEach((button, i) => { button.setAttribute("aria-selected", String(i === at)); button.tabIndex = i === at ? 0 : -1; panels[i].hidden = i !== at; }); shown?.(at); };
  const buttons = pages.map(([name], i) => h("button", { type: "button", role: "tab", text: name, onclick: () => show(i), onkeydown: (event) => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (way) { event.stopPropagation(); const next = (i + way + pages.length) % pages.length; show(next); buttons[next].focus(); }
  } }));
  const panels = pages.map(([name, ...content]) => h("div", { role: "tabpanel", "aria-label": name }, content));
  show(0);
  return h("div", { class: "tabs" }, h("div", { role: "tablist", "aria-label": label }, buttons), panels);
}

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const number = (value) => Math.round(value).toLocaleString("en-US");
/** What a wave can be doing: its name, a short one for the small boxes, and its colour. */
export const KINDS = {
  launch: { name: () => t("starting up", "刚放上来，还没开始"), short: () => t("starting", "刚开始"), colour: "#8a5a83" },
  store: { name: () => t("waiting for stores to finish", "算完了，等写内存完成"), short: () => t("wait: stores", "等写完"), colour: "#4d6fd6" },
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

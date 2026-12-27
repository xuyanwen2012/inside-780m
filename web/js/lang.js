// The page speaks English and Chinese. Every text is asked for when it is drawn, so a switch only draws again.
const KEY = "inside-780m-language";
const asked = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("lang");
const kept = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
export let lang = [asked, kept].find((one) => one === "en" || one === "zh") ?? "en";

export const t = (en, zh) => (lang === "zh" ? zh : en);
export function speak(next) {
  lang = next;
  try { localStorage.setItem(KEY, next); } catch { /* private window */ }
}

/** The texts of index.html: English in the document, Chinese in data-zh, and the same for aria-label in data-zh-label. */
export function translate() {
  document.documentElement.lang = t("en", "zh-CN");
  document.title = t("Inside the Radeon 780M", "看懂 Radeon 780M");
  for (const node of document.querySelectorAll("[data-zh]")) {
    node.dataset.en ??= node.textContent;
    node.textContent = t(node.dataset.en, node.dataset.zh);
  }
  for (const node of document.querySelectorAll("[data-zh-label]")) {
    node.dataset.enLabel ??= node.getAttribute("aria-label");
    node.setAttribute("aria-label", t(node.dataset.enLabel, node.dataset.zhLabel));
  }
}

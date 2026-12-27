import { $ } from "./dom.js";
import { start } from "./chip.js";
import { STEPS, render } from "./journey.js";
import { labs } from "./labs.js";
import { connect } from "./api.js";

const steps = STEPS.map(([id]) => id);
let known = false;
function route() {
  const name = location.hash.slice(1) || "chip";
  const view = steps.includes(name) ? "journey" : name === "labs" ? "labs" : "chip";
  for (const id of ["chip", "journey", "labs"]) $(`view-${id}`).hidden = id !== view;
  document.querySelectorAll("header nav a").forEach((link) => (link.dataset.view === view ? link.setAttribute("aria-current", "page") : link.removeAttribute("aria-current")));
  if (view === "journey") render(name);
  if (view === "labs" && !$("labs-here").children.length) $("labs-here").append(...labs());
  if (known) scrollTo(0, 0);
  known = true;
}
start();
route();
addEventListener("hashchange", route);
connect().then((service) => { if (service && steps.includes(location.hash.slice(1))) route(); });

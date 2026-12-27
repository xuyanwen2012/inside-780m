import { $ } from "./dom.js";
import { redraw, start } from "./chip.js";
import { steps, render } from "./journey.js";
import { labs } from "./labs.js";
import { connect } from "./api.js";
import { lang, speak, translate } from "./lang.js";

const isStep = (name) => steps().some(([id]) => id === name);
const here = () => location.hash.slice(1) || "chip";
let known = false;
function route() {
  const name = here();
  const view = isStep(name) ? "journey" : name === "labs" ? "labs" : "chip";
  for (const id of ["chip", "journey", "labs"]) $(`view-${id}`).hidden = id !== view;
  document.querySelectorAll("header nav a").forEach((link) => (link.dataset.view === view ? link.setAttribute("aria-current", "page") : link.removeAttribute("aria-current")));
  if (view === "journey") render(name);
  if (view === "labs" && !$("labs-here").children.length) $("labs-here").append(...labs());
  if (known) scrollTo(0, 0);
  known = true;
}

/** Everything again in the language of now, without leaving the place. */
function retell() {
  translate();
  document.querySelectorAll("#language button").forEach((button) => button.setAttribute("aria-pressed", String(button.value === lang)));
  redraw();
  $("labs-here").replaceChildren();
  known = false;
  route();
}
for (const button of document.querySelectorAll("#language button")) button.addEventListener("click", () => { speak(button.value); retell(); });
start();
retell();
addEventListener("hashchange", route);
connect().then((service) => { if (service && isStep(here())) route(); });

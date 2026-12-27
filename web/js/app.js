import { $ } from "./dom.js";
import { openPart, redraw, start } from "./chip.js";
import { steps, render, openExample, onLookUp, seek } from "./journey.js";
import { drawQuiz } from "./quiz.js";
import { PARAMS } from "./lessons.js";
import { drawReference, search, uses } from "./reference.js";
import { labs } from "./labs.js";
import { connect } from "./api.js";
import { lang, speak, translate } from "./lang.js";

const isStep = (name) => steps().some(([id]) => id === name);
const here = () => location.hash.slice(1) || "chip";
let known = false, target = null;
/** From a question to the place that explains it. */
function goTo(topic) {
  if (topic in PARAMS) openExample(topic);
  const isLab = ["channels", "roof", "clock"].includes(topic), isPart = !isLab && !isStep(topic) && !(topic in PARAMS);
  if (isPart) openPart(topic);
  target = isLab ? topic : null;
  location.hash = isPart ? "chip" : isLab ? "labs" : isStep(topic) ? topic : "write";
}
function route() {
  const name = here();
  const view = isStep(name) ? "journey" : ["labs", "quiz", "reference"].includes(name) ? name : "chip";
  for (const id of ["chip", "journey", "labs", "quiz", "reference"]) $(`view-${id}`).hidden = id !== view;
  document.querySelectorAll("header nav a").forEach((link) => (link.dataset.view === view ? link.setAttribute("aria-current", "page") : link.removeAttribute("aria-current")));
  if (view === "journey") render(name);
  if (view === "labs" && !$("labs-here").children.length) $("labs-here").append(...labs());
  if (view === "reference") drawReference((name, entry) => { seek(name, (form, line) => uses(entry, form, line)); location.hash = "compile"; });
  if (view === "quiz") drawQuiz(goTo);
  if (known) scrollTo(0, 0);
  if (target) document.querySelector(`[data-topic=${target}]`)?.closest(".lab").scrollIntoView();
  target = null;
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
onLookUp((form, name) => { search(form, name); location.hash = "reference"; });
start();
retell();
addEventListener("hashchange", route);
connect().then((service) => { if (service && isStep(here())) route(); });

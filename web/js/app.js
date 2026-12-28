import { $ } from "./dom.js";
import { partOf, redraw, showPart, start } from "./chip.js";
import { drawBasics } from "./basics.js";
import { steps, render, openAddress, onLookUp, remember, seek } from "./journey.js";
import { leave } from "./watch.js";
import { drawQuiz } from "./quiz.js";
import { PARAMS } from "./lessons.js";
import { drawReference, search, uses } from "./reference.js";
import { labs } from "./labs.js";
import { connect } from "./api.js";
import { lang, speak, translate } from "./lang.js";

// From anywhere: / leads to the search.
addEventListener("keydown", (event) => {
  if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.("input, select, textarea")) return;
  event.preventDefault(); location.hash = "reference"; requestAnimationFrame(() => setTimeout(() => document.querySelector("#reference-here input[type=search]")?.focus()));
});

const isStep = (name) => steps().some(([id]) => id === name);
/** The address: a page and, after a slash, a place on it, for example #chip/wgp-0, #execute/poly-64 or #basics/exec. */
const here = () => (location.hash.slice(1) || "basics").split("/");
const VIEWS = ["chip", "basics", "journey", "labs", "quiz", "reference"];
let known = "";
/** Where pages went that have been merged into others, so that old links still work. */
const MOVED = { write: (place) => `compile/${place ?? "axpy"}`, count: (place) => `execute/${place ?? "axpy"}`, dispatch: () => "labs/room" };
/** The experiment that explains a topic of the questions. */
const LAB = { channels: "channels", roof: "roof", clock: "clock", dispatch: "room", count: "llama" };
/** Questions that another place explains better than the one for their topic. */
const PLACE = { "axpy-0": "execute/axpy", "escape-0": "execute/escape", "count-0": "labs/clock", "count-1": "execute/share" };
/** From a question to the place that explains it. */
function goTo(id) {
  const [topic] = id.split("-");
  location.hash = PLACE[id] ?? (LAB[topic] ? `labs/${LAB[topic]}` : topic in PARAMS ? `compile/${topic}` : isStep(topic) ? topic : partOf(topic));
}
function route() {
  const [name, place] = here();
  leave();
  if (MOVED[name]) return location.replace(`#${MOVED[name](place)}`);
  const view = isStep(name) ? "journey" : VIEWS.includes(name) ? name : "basics";
  for (const id of VIEWS) $(`view-${id}`).hidden = id !== view;
  document.querySelectorAll("header nav a").forEach((link) => (link.dataset.view === view ? link.setAttribute("aria-current", "page") : link.removeAttribute("aria-current")));
  if (view === "chip") showPart(place);
  if (view === "basics" && !$("basics-here").children.length) drawBasics();
  if (view === "journey") { openAddress(place, name); render(name); }
  if (view === "labs") $("labs-here").replaceChildren(...labs(place));
  if (view === "reference") drawReference((name, entry) => { seek(name, (form, line) => uses(entry, form, line)); location.hash = "compile"; });
  if (view === "quiz") drawQuiz(goTo);
  if (known && known !== name) scrollTo(0, 0);
  if (view === "basics" && place) $(`basics-${place}`)?.scrollIntoView();
  known = name;
}

/** Everything again in the language of now, without leaving the place. */
function retell() {
  if (isStep(known)) remember(); // the moment that is shown now
  translate();
  document.querySelectorAll("#language button").forEach((button) => button.setAttribute("aria-pressed", String(button.value === lang)));
  redraw();
  $("basics-here").replaceChildren();
  known = "";
  route();
}
for (const button of document.querySelectorAll("#language button")) button.addEventListener("click", () => { speak(button.value); retell(); });
onLookUp((form, name) => { search(form, name); location.hash = "reference"; });
start();
retell();
addEventListener("hashchange", route);
connect().then((service) => { if (service && isStep(here()[0])) route(); });

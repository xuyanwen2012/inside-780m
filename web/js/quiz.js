// The questions: a few next to what they are about, and all of them on the Quiz page. Both share the answers.
import { h, $ } from "./dom.js";
import { t } from "./lang.js";
import { QUESTIONS } from "./questions.js";
import { about } from "./parts.js";
import { PARAMS, lesson } from "./lessons.js";

const KEY = "inside-780m-answers";
const topicName = {
  compile: () => t("Compiling", "编译"), dispatch: () => t("Dispatching", "派发"), execute: () => t("Running", "运行"), count: () => t("Counting", "计数"),
  channels: () => t("Memory channels", "内存通道"), roof: () => t("Memory or arithmetic", "内存还是计算"), clock: () => t("Clock", "时钟"),
};
const isExample = (topic) => topic in PARAMS;
const nameOf = (topic) => topicName[topic]?.() ?? (isExample(topic) ? lesson(topic).name : about(topic).name);
const groups = () => [
  [t("Start with these ten", "先做这十道"), []],
  [t("The chip", "芯片"), ["chip", "front", "wgp", "cu", "simd", "slots", "lanes", "lds"]],
  [t("Caches and memory", "缓存和内存"), ["L0", "GL1", "L2", "dram", "cpu", "channels"]],
  [t("The 9 example shaders", "9 个例子"), Object.keys(PARAMS)],
  [t("From source to counters", "从源码到 counter"), ["compile", "dispatch", "execute", "count"]],
  [t("Limits", "上限"), ["roof", "clock"]],
];
const idsOf = (topic) => QUESTIONS[topic].map((_, i) => `${topic}-${i}`);
// The order: ten questions that need only the Basics page, then everything by topic.
const FIRST = ["slots-0", "chip-1", "front-1", "front-2", "execute-0", "escape-0", "odd-0", "dispatch-0", "execute-1", "cu-1"];
const REST = groups().flatMap(([, topics]) => topics).flatMap(idsOf).filter((id) => !FIRST.includes(id));
const ALL = [...FIRST, ...REST];
const find = (id) => { const [topic, i] = id.split("-"); return { topic, ...QUESTIONS[topic][i] }; };

/** Question id -> the answer given. */
const answers = (() => {
  try {
    const kept = Object.entries(JSON.parse(localStorage.getItem(KEY)) ?? {});
    return Object.fromEntries(kept.filter(([id, given]) => ALL.includes(id) && given in find(id).en[1]));
  } catch { return {}; }
})();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(answers)); } catch { /* private window */ } };
const isRight = (id) => answers[id] === find(id).right;

/** One question. Calls `answered` once an option is picked. After that every option can be opened to read why it is right or wrong. */
function card(id, answered = () => {}) {
  const { right, en, zh } = find(id), [ask, options] = t(en, zh), opened = new Set();
  const reply = h("div", { class: "why", role: "status" });
  const reason = (i) => h("p", {}, h("b", { text: i === right ? t(`"${options[i][0]}" is right. `, `“${options[i][0]}”是对的。`) : t(`"${options[i][0]}" is wrong. `, `“${options[i][0]}”不对。`) }), options[i][1]);
  const show = (i) => {
    const first = !opened.size;
    opened.add(i).add(right);
    buttons.forEach((button, k) => {
      button.dataset.is = k === right ? "right" : k === answers[id] ? "wrong" : opened.has(k) ? "seen" : "";
      button.setAttribute("aria-pressed", String(k === i));
    });
    reply.replaceChildren(reason(i), first && i !== right ? reason(right) : "",
      opened.size < options.length ? h("p", { class: "more", text: opened.size > 1 ? t("Click the remaining answers to see why they are wrong.", "再点剩下的选项，看看它们错在哪里。") : t("Now click the other answers to see why they are wrong.", "再点其他选项，看看它们错在哪里。") }) : "");
  };
  const buttons = options.map(([text], i) => h("button", { type: "button", text, onclick: () => {
    if (id in answers) return show(i);
    answers[id] = i; // only the first pick counts
    keep(); show(i); answered();
  } }));
  if (id in answers) show(answers[id]);
  return [h("p", { class: "ask", text: ask }), h("div", { class: "options" }, buttons), reply];
}

/** The questions about one topic, one after the other. */
export function quiz(topic) {
  const ids = idsOf(topic), body = h("div", {}), title = h("h3", { tabindex: -1 });
  let at = Math.max(0, ids.findIndex((id) => !(id in answers)));
  const draw = () => {
    title.textContent = t(`Take a guess: ${at + 1} of ${ids.length}`, `猜一猜：第 ${at + 1} 题，共 ${ids.length} 题`);
    const go = (step, text) => h("button", { type: "button", text, onclick: () => { at += step; draw(); title.focus({ preventScroll: true }); } });
    body.replaceChildren(...card(ids[at]), h("div", { class: "turn" },
      at ? go(-1, t("Back", "上一题")) : "", at < ids.length - 1 ? go(1, t("Next question", "下一题")) : h("a", { href: "#quiz", text: t("All questions", "全部题目") })));
  };
  draw();
  return h("section", { class: "quiz", "data-topic": topic }, title, body);
}

/** The Quiz page. `open(id)` goes to where the page explains a question. */
let now = null, unfolded = false;
export function drawQuiz(open) {
  const title = h("h2", { tabindex: -1 }), body = h("div", {}), turn = h("div", { class: "turn" }), board = h("section", { class: "board" });
  const go = (id) => { now = id; ask(); title.focus({ preventScroll: true }); if (title.getBoundingClientRect().top < 0) title.scrollIntoView(); };
  const forget = (ids) => { ids.forEach((id) => delete answers[id]); keep(); go(ids[0]); };
  const said = { right: () => t("right", "答对"), wrong: () => t("wrong", "答错"), "": () => t("not answered", "没有回答") };
  const cell = (id) => {
    const n = ALL.indexOf(id) + 1, name = nameOf(find(id).topic), is = id in answers ? (isRight(id) ? "right" : "wrong") : "";
    return h("button", { type: "button", text: n, title: name, "data-is": is, "aria-current": id === now ? "true" : undefined, onclick: () => go(id),
      "aria-label": t(`Question ${n}, ${name}, ${said[is]()}`, `第 ${n} 题，${name}，${said[is]()}`) });
  };
  const ask = () => {
    title.textContent = nameOf(find(now).topic);
    body.replaceChildren(...card(now, tally));
    tally();
  };
  const tally = () => {
    const done = ALL.filter((id) => id in answers), wrong = done.filter((id) => !isRight(id)), left = ALL.length - done.length;
    const at = ALL.indexOf(now), next = [...ALL.slice(at + 1), ...ALL.slice(0, at)].find((id) => !(id in answers));
    turn.replaceChildren(
      next ? h("button", { type: "button", class: now in answers ? "main" : "", text: now in answers ? t("Next question", "下一题") : t("Skip", "跳过"), onclick: () => go(next) }) : "",
      now in answers ? h("button", { type: "button", class: "link", text: t("See it on the page", "去看讲它的地方"), onclick: () => open(now) }) : "");
    board.replaceChildren(
      h("p", { class: "score" }, h("b", { text: `${done.length - wrong.length} / ${done.length}` }), h("span", { text: left ? t(`right so far, ${left} of ${ALL.length} questions left`, `目前答对的题数。共 ${ALL.length} 题，还剩 ${left} 题`) : t("right, and no questions left", "答对的题数，全部答完了") })),
      h("details", { open: unfolded, ontoggle: (event) => { unfolded = event.target.open; } }, h("summary", { text: t(`Pick one of the ${ALL.length} questions`, `从 ${ALL.length} 道题里挑一道`) }), ...groups().map(([name, topics]) => h("div", {}, h("h3", { text: name }), h("div", { class: "cells" }, (topics.length ? topics.flatMap(idsOf).filter((id) => !FIRST.includes(id)) : FIRST).map(cell))))),
      h("div", { class: "turn" },
        wrong.length ? h("button", { type: "button", text: t(`Try again what was wrong (${wrong.length})`, `重做答错的题（${wrong.length}）`), onclick: () => forget(wrong) }) : "",
        done.length ? h("button", { type: "button", text: t("Start over", "从头再来"), onclick: () => forget(ALL) }) : ""),
      h("p", { class: "small", text: t("Answers you give next to the chip or a shader count here too.", "在芯片或 shader 旁边答的题，这里也算。") }));
  };
  now ??= ALL.find((id) => !(id in answers)) ?? ALL[0];
  ask();
  $("quiz-here").replaceChildren(h("h1", { text: t("How well do you know this GPU?", "你有多懂这块 GPU？") }),
    h("div", { class: "examine" }, h("section", { class: "quiz" }, title, body, turn), board));
}

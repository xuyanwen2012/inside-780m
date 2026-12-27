// Colours for GLSL, SPIR-V and RDNA3 machine code, and the way from a piece of code to its entry in the reference.
import { h } from "./dom.js";
import { t } from "./lang.js";
import { ENTRIES } from "./entries.js";

const TOKENS = {
  glsl: [
    ["note", /\/\/.*/], ["pre", /^\s*#.*/],
    ["key", /\b(layout|in|out|inout|uniform|buffer|shared|readonly|writeonly|coherent|const|if|else|for|while|do|return|break|continue|struct|void)\b/],
    ["type", /\b(float|int|uint|bool|half|float16_t|u?int(?:8|16|64)_t|[iu]?vec[234]|f16vec[234]|coopmat)\b/],
    ["name", /\bgl_\w+/], ["op", /\b[a-zA-Z_]\w*(?=\()/], ["number", /\b\d[\w.]*/],
  ],
  spirv: [["op", /\bOp\w+/], ["string", /"[^"]*"/], ["name", /%\w+/], ["number", /\b\d+\b/]],
  rdna3: [["label", /\bBB\d+/], ["v", /\bv(?:\d+|\[[\d:]+\])/], ["s", /\b(?:s(?:\d+|\[[\d:]+\])|exec\w*|vcc\w*|m0|scc|null)\b/], ["number", /-?\b(?:0x[\da-f]+|\d[\d.]*)\b/]],
};

/** A line of code as coloured pieces. */
export function coloured(form, line, unit) {
  const parts = [];
  let rest = line;
  if (form === "rdna3") { // the name of the instruction in the colour of its unit
    const [op] = line.match(/^\S*/);
    parts.push(h("span", { class: `t-unit u-${unit}`, text: op }));
    rest = line.slice(op.length);
  }
  while (rest) {
    let best = null;
    for (const [kind, pattern] of TOKENS[form]) {
      const found = rest.match(pattern);
      if (found?.[0] && (!best || found.index < best.at)) best = { kind, at: found.index, text: found[0] };
    }
    if (!best) break;
    parts.push(rest.slice(0, best.at), h("span", { class: `t-${best.kind}`, text: best.text }));
    rest = rest.slice(best.at + best.text.length);
  }
  return [...parts, rest];
}

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Does this name of an entry, which may end in *, stand for the word? */
export const covers = (name, word) => new RegExp(`^${escaped(name.replace(/\*$/, ""))}${name.endsWith("*") ? ".*" : "(_e32|_e64|_dpp)?"}$`).test(word);

const all = Object.fromEntries(Object.entries(ENTRIES).map(([form, groups]) => [form, groups.flatMap(([, entries]) => entries)]));
/** The entry of the reference for a line of SPIR-V or machine code. */
export function entryOf(form, line) {
  const word = form === "rdna3" ? line.trim().split(/\s/)[0] : line.match(/OpExtInst %\S+ %\S+ (\w+)/)?.[1] ?? line.match(/\bOp\w+/)?.[0] ?? "";
  // The exact name comes first, the longest pattern next.
  const fitting = all[form].filter(([name]) => covers(name, word));
  return fitting.sort((a, b) => a[0].endsWith("*") - b[0].endsWith("*") || b[0].length - a[0].length)[0];
}
export const said = (entry) => t(entry[2], entry[3]);

import assert from "node:assert/strict";
import test from "node:test";
import { COUNTED } from "../web/data/counted.js";
import { readFileSync } from "node:fs";
import { PARTS as PARTS_EN } from "../web/js/parts.en.js";
import { PARTS as PARTS_ZH } from "../web/js/parts.zh.js";
import { WORDS as WORDS_EN } from "../web/js/lessons.en.js";
import { WORDS as WORDS_ZH } from "../web/js/lessons.zh.js";
import { QUESTIONS } from "../web/js/questions.js";
import { ENTRIES } from "../web/js/entries.js";
import { covers, entryOf } from "../web/js/code.js";
import { PARAMS } from "../web/js/lessons.js";
import { EXAMPLES } from "../web/data/examples.js";
import { parse, explain, path } from "../web/js/isa.js";
import { CHIP, DRAM_SHARE, channel, fit, floors, simulate } from "../web/js/model.js";

const near = (value, wanted, share, what) =>
  assert.ok(Math.abs(value / wanted - 1) <= share, `${what}: ${value} is not within ${share * 100} % of ${wanted}`);
const chain = (line, copies) => parse("BB0:\n" + `\t${line}\n`.repeat(copies) + "\ts_endpgm").code;
/** Cycles of one copy, like tools/gpu-counters/cycles.py of radeon-780m: the difference of 16 and 64 copies. */
const cost = (line, waves, lanes = 32) =>
  (simulate(chain(line, 64), { waves, lanes }).cycles - simulate(chain(line, 16), { waves, lanes }).cycles) / 48 / waves;

test("the model gives the cycles that cycles.py measured", () => {
  near(cost("v_fmac_f32_e32 v2, v0, v1", 1), 5, 0.02, "multiply-add, one wave");
  near(cost("v_fmac_f32_e32 v2, v0, v1", 4), 1.3, 0.06, "multiply-add, 4 waves");
  near(cost("v_fmac_f32_e32 v2, v0, v1", 4, 64), 2.1, 0.06, "multiply-add, 4 waves of 64");
  near(cost("v_wmma_f32_16x16x16_f16 v[24:31], v[8:15], v[16:23], v[24:31]", 1), 35, 0.01, "WMMA, one wave");
  near(cost("v_wmma_f32_16x16x16_f16 v[24:31], v[8:15], v[16:23], v[24:31]", 4), 34, 0.01, "WMMA, 4 waves");
});

test("a chain of loads takes one wait each", () => {
  const chase = parse(EXAMPLES.chase["32"].isa).code, together = parse(EXAMPLES.together["32"].isa).code;
  for (const level of ["L0", "GL1", "L2", "DRAM"]) {
    const slow = simulate(chase, { waves: 1, level }).cycles, fast = simulate(together, { waves: 1, level }).cycles;
    assert.ok(slow > 4 * CHIP.wait[level] && slow < 4 * CHIP.wait[level] + 200, `${level}: ${slow}`);
    assert.ok(fast < slow && (level !== "L0" || fast < 230), `${level}: ${fast}`);
  }
});

test("memory never gives more than its share", () => {
  const axpy = parse(EXAMPLES.axpy["32"].isa).code;
  const run = simulate(axpy, { waves: 16, level: "DRAM" });
  assert.equal(run.bytes, 16 * 3 * 128);
  assert.ok(run.bytes / run.cycles <= DRAM_SHARE * 1.001);
  near(DRAM_SHARE * CHIP.simds * CHIP.clock, 86.5e9, 1e-9, "all SIMDs together");
});

test("every example ends, and its time parts add up", () => {
  for (const [name, forms] of Object.entries(EXAMPLES))
    for (const [lanes, form] of Object.entries(forms)) {
      const { code } = parse(form.isa);
      // Mesa pads loops with an s_nop after it has counted.
      assert.ok(code.length - form.stats.instructions in [0, 1], `${name}: instructions`);
      for (const one of code) assert.ok(explain(one), `no words for ${one.text}`);
      for (const waves of [1, 5, 16]) {
        const run = simulate(code, { waves, lanes: +lanes, trips: 16 });
        for (const wave of run.waves) {
          assert.ok(wave.end > 0, `${name} wave ${wave.id} never ends`);
          assert.equal(wave.parts.reduce((sum, part) => sum + part.to - part.from, 0), wave.end, `${name}: a gap`);
        }
      }
    }
});

test("a loop runs as often as told", () => {
  const { code } = parse(EXAMPLES.poly["32"].isa);
  assert.equal(path(code, 16).filter((at) => /^v_fmaak/.test(code[at].op)).length, 64);
});

test("the Llama layer of performance.md: 12 groups at once, six rounds", () => {
  const llama = { vgprs: 208, lds: 37 * 1024, local: 256, lanes: 32 };
  const big = fit({ ...llama, groups: 64 });
  assert.deepEqual([big.perSimd, big.perWgp, big.atOnce, big.rounds, big.last], [4, 2, 12, 6, 4]);
  near(big.empty, 0.11, 0.02, "empty places");
  assert.equal(fit({ ...llama, groups: 16 }).rounds, 2);
  assert.equal(fit({ ...llama, vgprs: 160, groups: 64 }).rounds, 4);
});

test("the tables of hardware.md", () => {
  for (const [vgprs, perSimd] of [[64, 16], [96, 10], [128, 8], [160, 6], [208, 4], [256, 4]])
    assert.equal(fit({ vgprs, lds: 0, local: 32, lanes: 32, groups: 1 }).perSimd, perSimd);
  for (const [KiB, groups] of [[4, 32], [8, 16], [16, 8], [32, 4], [37, 3], [64, 2]])
    assert.equal(fit({ vgprs: 16, lds: KiB * 1024, local: 32, lanes: 32, groups: 1 }).perWgp, groups);
});

test("floors agree with performance.md", () => {
  const dispatch = floors({ matrix: 524288, valu: 524288 + 3507712, bytes: 0, cycles: 1.5e-3 * 938e6 });
  near(dispatch.matrix, 0.53, 0.01, "matrix");
  near(dispatch.vector, 0.1, 0.05, "other vector instructions");
  near(floors({ matrix: 0, valu: 1, bytes: 190.46e6 + 268.73e6, cycles: 6.65e6 }).memory, (2.27 * 85) / 86.5, 0.01, "softmax, there with 85 GB/s");
});

test("a stride of 1024 stays on one channel", () => {
  const used = (stride) => new Set(Array.from({ length: 16 }, (_, i) => channel(i * stride))).size;
  assert.deepEqual([256, 512, 1024, 8192, 8448].map(used), [4, 2, 1, 1, 4]);
});

test("the hardware counted what the machine code says", () => {
  for (const [name, counted] of Object.entries(COUNTED)) {
    const { code } = parse(EXAMPLES[name]["32"].isa);
    const waves = (test) => 2048 * code.filter(test).length;
    assert.equal(waves((one) => one.unit === "valu"), counted["VALU Instructions"], name);
    assert.equal(waves((one) => one.unit === "salu"), counted["SALU Instructions"], name);
    assert.equal(waves((one) => one.unit === "lds"), counted["LDS Instructions"], name);
    assert.equal(waves((one) => one.unit === "vmem" && one.load), counted["VMEM Load Instructions"], name);
    assert.equal(waves((one) => one.unit === "vmem" && one.store), counted["VMEM Store Instructions"], name);
  }
});

test("both languages say the same things", () => {
  const shape = (one) => Array.isArray(one) ? one.map(shape) : typeof one === "object" ? Object.fromEntries(Object.entries(one).map(([key, value]) => [key, shape(value)])) : typeof one === "number" ? one : typeof one;
  assert.deepEqual(shape(PARTS_EN), shape(PARTS_ZH));
  assert.deepEqual(shape(WORDS_EN), shape(WORDS_ZH));
  assert.deepEqual(Object.keys(PARAMS), Object.keys(WORDS_EN));
  assert.doesNotMatch(JSON.stringify([PARTS_EN, WORDS_EN]), /\p{Script=Han}/u);
});

test("every part, example and step has questions, the same in both languages", () => {
  const steps = ["compile", "dispatch", "execute", "count", "channels", "roof", "clock"];
  assert.deepEqual(Object.keys(QUESTIONS).sort(), [...Object.keys(PARTS_EN), ...Object.keys(PARAMS), ...steps].sort());
  for (const [topic, list] of Object.entries(QUESTIONS)) {
    assert.ok(list.length >= 2, topic);
    for (const { right, en, zh } of list) {
      assert.deepEqual([en.length, zh.length, zh[1].length], [2, 2, en[1].length], en[0]);
      assert.ok(right in en[1], en[0]);
      for (const options of [en[1], zh[1]]) {
        assert.equal(new Set(options.map(([text]) => text)).size, options.length, en[0]);
        assert.ok(options.every((one) => one.length === 2 && one[1].length > 5), `every answer of "${en[0]}" says why`);
        assert.equal(new Set(options.map(([, why]) => why)).size, options.length, en[0]);
      }
      assert.doesNotMatch(JSON.stringify(en), /\p{Script=Han}/u);
    }
  }
});

test("the answers that can be computed", () => {
  const answer = (topic, start) => { const one = QUESTIONS[topic].find(({ en }) => en[0].startsWith(start)); return one.en[1][one.right][0]; };
  const perSimd = (vgprs, lanes = 32) => fit({ vgprs, lds: 0, local: lanes, lanes, groups: 1 }).perSimd;
  assert.equal(answer("chip", "With 32"), (CHIP.simds * CHIP.slots * 32).toLocaleString("en-US"));
  assert.equal(answer("wgp", "Each group uses 37"), String(fit({ vgprs: 16, lds: 37 * 1024, local: 32, lanes: 32, groups: 1 }).perWgp));
  assert.equal(answer("wgp", "A group has 256"), String(fit({ vgprs: 128, lds: 0, local: 256, lanes: 32, groups: 1 }).perWgp));
  assert.equal(answer("wgp", "Each group uses only"), String(fit({ vgprs: 16, lds: 1024, local: 32, lanes: 32, groups: 1 }).perWgp));
  assert.equal(answer("simd", "A wave uses 96"), String(perSimd(96)));
  assert.equal(answer("simd", "A shader needs 64"), String(perSimd(64, 64)));
  assert.equal(answer("slots", "Each wave uses 256"), String(perSimd(256)));
  assert.equal(answer("dispatch", "The Llama layer"), String(fit({ vgprs: 160, lds: 37 * 1024, local: 256, lanes: 32, groups: 64 }).rounds));
  assert.equal(answer("dram", "A softmax"), `${((459e6 / CHIP.dram) * 1e3).toFixed(1)} ms`);
  assert.equal(answer("dram", "Only 512"), `About ${((512 * CHIP.clock) / CHIP.wait.DRAM / 1e9).toFixed(1)} GB/s`);
  assert.equal(answer("roof", "A kernel does 100"), `${((100 * CHIP.dram) / 1e12).toFixed(1)} T/s`);
  assert.equal(answer("matmul", "You want"), ((128 * 8192 * 2048) / 4096).toLocaleString("en-US"));
  const used = (stride) => new Set(Array.from({ length: 16 }, (_, i) => channel(i * stride))).size;
  assert.equal(answer("channels", "Layers are 8448"), String(used(8448)));
  assert.equal(answer("count", "1024 groups"), (1024 * 2 * 11).toLocaleString("en-US"));
});

test("every instruction knows where it comes from", () => {
  for (const [name, forms] of Object.entries(EXAMPLES))
    for (const { glsl, spirv, isa, lines, origins } of Object.values(forms)) {
      const code = parse(isa).code, text = spirv.split("\n").filter((line) => line.trim());
      assert.deepEqual([lines.length, origins.length], [text.length, code.length], name);
      assert.ok(lines.every((line) => line >= 0 && line <= glsl.split("\n").length), name);
      assert.ok(origins.every(({ from }) => from.every((n) => n in text)), name);
      // What does the work was linked by the driver itself. Two exchanges between lanes in a wave of 64 are the exception.
      const open = code.filter((one, i) => ["valu", "vmem", "lds"].includes(one.unit) && !origins[i].sure && !/^v_mov|permute|permlane|cndmask/.test(one.op));
      assert.deepEqual(open.map((one) => one.text), [], name);
      // A load of a buffer comes from a load in SPIR-V, a store from a store.
      code.forEach((one, i) => { if (one.unit === "vmem") for (const n of origins[i].from) assert.match(text[n], one.load ? /Load/ : /Store/, `${name}: ${one.text}`); });
    }
});

test("the reference covers the examples, and its links lead somewhere", () => {
  const names = Object.fromEntries(Object.entries(ENTRIES).map(([form, groups]) => [form, groups.flatMap(([, entries]) => entries.map(([name]) => name))]));
  for (const [form, list] of Object.entries(names)) assert.equal(new Set(list).size, list.length, form);
  for (const [form, next] of [["glsl", "spirv"], ["spirv", "rdna3"]])
    for (const [, entries] of ENTRIES[form]) for (const [name, , , , becomes] of entries) for (const one of becomes) assert.ok(names[next].includes(one), `${name} leads to ${one}`);
  for (const forms of Object.values(EXAMPLES))
    for (const { spirv, isa } of Object.values(forms)) {
      for (const line of spirv.split("\n").filter((one) => one.trim())) assert.ok(entryOf("spirv", line), line);
      for (const { text } of parse(isa).code) assert.ok(entryOf("rdna3", text), text);
    }
  assert.ok(covers("v_cmp*", "v_cmpx_lt_f32_e32") && covers("v_add_f32", "v_add_f32_e32") && !covers("s_waitcnt", "s_waitcnt_depctr"));
  for (const groups of Object.values(ENTRIES))
    for (const [title, entries] of groups) {
      assert.doesNotMatch(title[0], /\p{Script=Han}/u);
      for (const [name, code, en] of entries) assert.doesNotMatch(name + code + en, /\p{Script=Han}/u);
    }
});

test("the examples are the shaders of this repository", () => {
  for (const [name, forms] of Object.entries(EXAMPLES))
    for (const form of Object.values(forms)) assert.equal(form.glsl, readFileSync(new URL(`../shaders/${name}.comp`, import.meta.url), "utf8"));
});

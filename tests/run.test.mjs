import assert from "node:assert/strict";
import test from "node:test";
import { EXAMPLES } from "../web/data/examples.js";
import { COUNTED } from "../web/data/counted.js";
import { TIMED } from "../web/data/timed.js";
import { asFloat, assemble, floatToHalf, halfToFloat, ones, runGroup } from "../web/js/emulate.js";
import { during, follow, measure, play, stepAt } from "../web/js/gpu.js";
import { PATTERNS, setupOf } from "../web/js/inputs.js";
import { explain, parse } from "../web/js/isa.js";
import { CHIP } from "../web/js/model.js";
import { costs } from "../web/js/recording.js";

const near = (value, wanted, share, what) => assert.ok(Math.abs(value / wanted - 1) <= share, `${what}: ${value} is not within ${share * 100} % of ${wanted}`);
const forms = Object.entries(EXAMPLES).flatMap(([name, both]) => Object.values(both).map((form) => ({ name, form, code: parse(form.isa).code, lanes: form.lanes, threads: form.local[0] })));
const each = (work) => { for (const one of forms) work(one, `${one.name}, wave ${one.lanes}`); };
const GROUPS = 48;
const traced = ({ name, code, lanes, threads }, groups = GROUPS, pattern = undefined) => { const setup = setupOf(name, threads, groups, pattern); return { setup, ...follow(code, { lanes, threads, groups, setup }) }; };
const run = (one, options = {}, groups = GROUPS) => play(one.code, traced(one, groups).waves, { lanes: one.lanes, threads: one.threads, vgprs: one.form.stats.vgprs, lds: one.form.stats.lds, ...options });

/** What the GLSL of each example should write, computed here in the plain way. */
const fround = Math.fround;
const WANTED = {
  axpy: ([x, y]) => (i) => 2 * x[i] + y[i], odd: ([x, y]) => (i) => 2 * x[i] + y[i],
  poly: ([x]) => (i) => { let s = 0.5; for (let k = 0; k < 16; ++k) for (const c of [0.25, 0.125, 0.75, 0.375]) s = fround(s * x[i] + c); return s; },
  chase: ([next]) => (i) => next[next[next[next[i]]]],
  together: ([x], n) => (i) => x[i] ^ x[i + n] ^ x[i + 2 * n] ^ x[i + 3 * n],
  share: ([x]) => (i) => { const first = i - (i % 64), me = i % 64; return x[i] + x[first + ((me + 1) & 63)] + x[first + ((me + 32) & 63)]; },
  branch: ([x], n) => (i) => (i < n ? (x[i] > 1 ? Math.sqrt(x[i]) * Math.sin(x[i]) : 0) : i >= 65536 && x[i - 65536] <= 1 ? x[i - 65536] ** 2 + 1 : 0),
  matmul: ([a, b]) => (i) => { const group = i >> 8, row = (i >> 4) & 15, column = i & 15; let sum = 0; for (let k = 0; k < 16; ++k) sum += a[group * 256 + row * 16 + k] * b[group * 256 + column * 16 + k]; return sum; },
  escape: () => (i) => { const px = i % 128, py = i >> 7; if ((py >> 3) * 16 + (px >> 3) >= GROUPS) return 0; const cx = fround(px * fround(0.0235) - 2.25), cy = fround(py * fround(0.0235) - 1.5); let x = 0, y = 0, n = 0; while (n < 32) { const xx = fround(x * x), yy = fround(y * y); if (fround(xx + yy) > 4) break; y = fround(fround(2 * fround(x * y)) + cy); x = fround(fround(xx - yy) + cx); ++n; } return n; },
};
const plain = ({ words, kind }) => kind === "h" ? Array.from(words).flatMap((word) => [halfToFloat(word & 0xffff), halfToFloat(word >>> 16)]) : Array.from(words, kind === "f" ? asFloat : Number);

test("executing the machine code gives what the GLSL says", () => each((one, what) => {
  const n = GROUPS * one.threads, before = setupOf(one.name, one.threads, GROUPS).buffers.map(plain), { setup, exact } = traced(one);
  assert.ok(exact, `${what}: an instruction is not known`);
  const wanted = WANTED[one.name](before, n), got = plain(setup.buffers.at(-1));
  let wrong = 0;
  got.forEach((value, i) => { if (Math.abs(value - wanted(i)) > 1e-4 * Math.max(1, Math.abs(value))) ++wrong; });
  // A pixel at the very edge of the set may take another number of rounds, because fused arithmetic rounds differently.
  assert.ok(wrong <= (one.name === "escape" ? got.length / 100 : 0), `${what}: ${wrong} of ${got.length} are wrong`);
}));

test("the hardware counted as many instructions as this executes", () => {
  for (const [name, counted] of Object.entries(COUNTED)) {
    const one = forms.find((other) => other.name === name && other.lanes === 32), { waves } = traced(one, 4);
    const sum = (test) => waves.reduce((all, { steps }) => all + steps.filter((at) => test(one.code[at])).length, 0) * 256;
    assert.deepEqual([sum((i) => i.unit === "valu"), sum((i) => i.unit === "salu"), sum((i) => i.unit === "lds"), sum((i) => i.unit === "vmem" && i.load), sum((i) => i.unit === "vmem" && i.store)],
      ["VALU", "SALU", "LDS", "VMEM Load", "VMEM Store"].map((key) => counted[`${key} Instructions`]), name);
  }
});

test("waits and minimum", () => {
  const code = parse("\tv_min_f32_e32 v1, 1.0, v0\n\ts_waitcnt_vscnt null, 0\n\ts_endpgm").code;
  assert.deepEqual(code[1].waits, { vscnt: 0 });
  const [wave] = runGroup(code, assemble(code), { lanes: 32, threads: 32, group: 0, setup: { user: [], buffers: [] }, record: true });
  assert.ok(wave.writes.filter(({ register, step }) => register === 1 && step >= 0).every(({ values }) => values.every((bits) => !Number.isNaN(asFloat(bits)))));
});

test("lanes: without a thread, switched off, and one after the other", () => {
  const odd = traced(forms.find((one) => one.name === "odd" && one.lanes === 32), 2).waves;
  assert.deepEqual(odd.map(({ low }) => ones(low[0])), [32, 16, 32, 16]);
  const branch = forms.find((one) => one.name === "branch" && one.lanes === 32);
  const on = (pattern) => { const [wave] = traced(branch, 1, pattern).waves; return wave.low.filter((_, i) => /sqrt|v_fma_/.test(branch.code[wave.steps[i]].op)).map(ones); };
  assert.equal(on("mixed").reduce((a, b) => a + b), 32); // the two sides share the lanes
  assert.deepEqual([on("mixed").length, on("same")], [2, [32]]);
  assert.deepEqual(PATTERNS.branch().map(([key]) => key), ["mixed", "blocks", "same"]);
  const escape = forms.find((one) => one.name === "escape" && one.lanes === 32), counts = traced(escape, 32).waves.map(({ low, steps }) => low.filter((_, i) => escape.code[steps[i]].op === "v_cmp_lt_f32_e32").map(ones));
  assert.ok(counts.every((list) => list.every((n, i) => !i || n <= list[i - 1])), "a lane came back");
  assert.ok(counts.some((list) => list.at(-1) < 32));
});

test("every wave has a place, no slot holds two, and its time has no gaps", () => each((one, what) => {
  for (const options of [{ level: "L2" }, { level: "DRAM", slots: 2 }]) {
    const { waves, cycles, perSimd } = run(one, options), taken = {};
    for (const wave of waves) {
      assert.equal(wave.parts.reduce((sum, part) => sum + part.to - part.from, 0), wave.end - wave.start, `${what}: a gap`);
      assert.ok(wave.end <= cycles && wave.slot < perSimd, what);
      assert.ok(wave.times.every((time, i) => time < wave.back[i] && (!i || time > wave.times[i - 1])), what);
      assert.equal(stepAt(wave, wave.end), wave.steps.length - 1);
      assert.equal(during(wave, wave.start).from, wave.start);
      (taken[[wave.wgp, wave.simd, wave.slot]] ??= []).push(wave);
    }
    for (const mine of Object.values(taken)) mine.sort((a, b) => a.start - b.start).forEach((wave, i) => assert.ok(!i || wave.start >= mine[i - 1].end, `${what}: two in one slot`));
  }
}));

test("the dispatcher does what thread traces showed", () => {
  const share = run(forms.find((one) => one.name === "share" && one.lanes === 32), {}, 256), odd = run(forms.find((one) => one.name === "odd" && one.lanes === 32), {}, 256);
  assert.deepEqual(share.waves.slice(0, 4).map(({ start, wgp, simd }) => [start, wgp, simd]), [[0, 0, 0], [1, 0, 1], [2, 1, 0], [3, 1, 1]]); // with shared memory
  assert.deepEqual(odd.waves.slice(0, 4).map(({ start }) => start), [0, 1, 2, 3]); // and without
  assert.deepEqual(share.waves.slice(12, 14).map(({ wgp, simd }) => [wgp, simd]), [[0, 2], [0, 3]]); // the second round takes the other CU
  for (const { waves } of [share, odd]) for (let i = 0; i < waves.length; i += 2) assert.deepEqual([waves[i].wgp, waves[i].simd >> 1], [waves[i + 1].wgp, waves[i + 1].simd >> 1], "a group on two CUs");
  const one = parse("\tv_mov_b32_e32 v1, v0\n\ts_endpgm").code, single = play(one, follow(one, { lanes: 32, threads: 32, groups: 24 }).waves, { lanes: 32, threads: 32 });
  assert.deepEqual(single.waves.slice(0, 4).map(({ start }) => start), [0, 4, 8, 12]); // groups of a single wave
  assert.deepEqual(single.waves.slice(0, 4).map(({ wgp, simd }) => [wgp, simd]), [[0, 0], [0, 1], [1, 0], [1, 1]]);
  // Shared memory: as many groups at once on a CU as fit into its 64 KiB.
  for (const [lds, groups] of [[8192, 8], [12288, 5], [20480, 3], [32768, 2], [37888, 1]]) {
    const slow = parse("\tv_mov_b32_e32 v1, v0\n" + "\tv_fmac_f32_e32 v2, v2, v1\n".repeat(400) + "\ts_endpgm").code, { waves } = play(slow, follow(slow, { lanes: 32, threads: 64, groups: 120 }).waves, { lanes: 32, threads: 64, lds });
    const at = waves.filter((wave) => wave.wgp === 0 && wave.simd === 0 && wave.start <= 300 && wave.end > 300).length;
    assert.equal(at, groups, `${lds} bytes`);
  }
});

test("lanes and time add up", () => each((one, what) => {
  const played = run(one, { level: "DRAM" }), { share, over, full } = measure(played, one.threads);
  near(Object.values(share).reduce((a, b) => a + b), 1, 1e-9, what);
  near(over.working.reduce((a, b) => a + b) / over.working.length / 768, share.working, 1e-6, what);
  assert.ok(Object.values(share).every((value) => value >= -1e-9) && full.dram <= 1.001 && full.valu <= 1, what);
  assert.ok(one.name !== "odd" || share.absent > 0, what);
}));

test("with data in DRAM the model takes about as long as the hardware", () => {
  for (const [name, lanes, off] of [["axpy", 32, 0.05], ["odd", 64, 0.1], ["poly", 64, 0.1], ["share", 32, 0.1], ["together", 32, 0.05], ["matmul", 32, 0.06]]) {
    const one = forms.find((other) => other.name === name && other.lanes === lanes);
    near(run(one, { level: "DRAM" }, 1024).cycles / 2.799, TIMED[name][lanes][1024], off, `${name}, wave ${lanes}`);
  }
});

test("the model stays close to the thread traces", async () => {
  // chase is not close, and the page says so.
  for (const name of ["axpy", "poly", "together", "share", "branch", "odd", "escape", "matmul"]) {
    const { default: trace } = await import(`../web/data/traces/${name}.js`), one = forms.find((other) => other.name === name && other.lanes === 32);
    near(run(one, { level: "DRAM", clock: trace.clock_mhz * 1e6, keep: true }, 512).cycles, trace.cycles, 0.1, name);
  }
});

test("the traces fit the examples", async () => {
  for (const one of forms.filter(({ lanes }) => lanes === 32)) {
    const { default: trace } = await import(`../web/data/traces/${one.name}.js`), slots = {};
    assert.equal(trace.waves.length, 512 * Math.ceil(one.threads / 32), one.name);
    for (const [from, to, wgp, simd, slot] of trace.waves) { assert.ok(from < to && to <= trace.cycles && wgp < 6 && simd < 4 && slot < 16, one.name); (slots[[wgp, simd, slot]] ??= []).push([from, to]); }
    for (const list of Object.values(slots)) list.sort((a, b) => a[0] - b[0]).forEach(([from], i) => assert.ok(!i || from >= list[i - 1][1], `${one.name}: two waves in one slot`));
    for (const { steps } of trace.detail.waves) assert.ok(steps.every(([, at]) => at < one.code.length) && one.code[steps.at(-1)[1]].op === "s_endpgm", one.name);
  }
});

const chain = (line, copies) => parse(`\t${line}\n`.repeat(copies) + "\ts_endpgm").code;
/** Cycles of one copy, like tools/gpu-counters/cycles.py of radeon-780m: the difference of 16 and 64 copies on one SIMD. */
const cost = (line, waves, lanes = 32) => {
  const time = (copies) => { const code = chain(line, copies); return play(code, follow(code, { lanes, threads: lanes, groups: waves }).waves, { lanes, threads: lanes, simds: 1, slots: waves }).cycles; };
  return (time(256) - time(64)) / 192 / waves;
};
test("the model gives the cycles that cycles.py measured", () => {
  near(cost("v_fmac_f32_e32 v2, v0, v1", 1), 5, 0.02, "multiply-add, one wave");
  near(cost("v_fmac_f32_e32 v2, v0, v1", 4), 1.3, 0.06, "multiply-add, 4 waves");
  near(cost("v_fmac_f32_e32 v2, v0, v1", 4, 64), 2.1, 0.06, "multiply-add, 4 waves of 64");
  near(cost("v_wmma_f32_16x16x16_f16 v[24:31], v[8:15], v[16:23], v[24:31]", 1), 35, 0.01, "WMMA, one wave");
  near(cost("v_wmma_f32_16x16x16_f16 v[24:31], v[8:15], v[16:23], v[24:31]", 4), 34, 0.01, "WMMA, 4 waves");
});

test("a chain of loads takes one wait each", () => {
  for (const level of ["L0", "GL1", "L2", "DRAM"]) {
    const [slow, fast] = ["chase", "together"].map((name) => { const one = forms.find((other) => other.name === name && other.lanes === 32); return run(one, { level }, 1).waves[0].end; });
    assert.ok(slow > 4 * CHIP.wait[level] && slow < 4 * CHIP.wait[level] + 400, `${level}: ${slow}`);
    assert.ok(fast < slow, `${level}: ${fast}`);
  }
});

test("writing everything down gives the same run", () => each((one, what) => {
  const setup = () => setupOf(one.name, one.threads, 4), program = assemble(one.code), options = { lanes: one.lanes, threads: one.threads, group: 3 };
  const quiet = runGroup(one.code, program, { ...options, setup: setup() }), loud = runGroup(one.code, program, { ...options, setup: setup(), record: true });
  assert.deepEqual(loud.map(({ steps }) => steps), quiet.map(({ steps }) => steps), what);
  assert.ok(loud.every(({ writes }) => writes.length > 1), what);
}));

test("16-bit numbers", () => { for (const value of [0, 1, 2, 0.5, -3, 1.25, 100]) assert.equal(halfToFloat(floatToHalf(value)), value); });
test("the costs of the instructions add up to the life of a wave", async () => {
  for (const one of forms.filter(({ lanes }) => lanes === 32)) {
    const { default: trace } = await import(`../web/data/traces/${one.name}.js`), detail = trace.detail.waves.map(({ wave, steps }) => ({ from: trace.waves[wave][0], to: trace.waves[wave][1], steps }));
    const { start, each, times, end } = costs(detail, one.code.length);
    near(start + end + each.reduce((a, b) => a + b, 0), detail.reduce((sum, { from, to }) => sum + to - from, 0) / detail.length, 1e-9, one.name);
    assert.ok(start > 0 && end >= 0 && each.every((value) => value >= 0) && Math.abs(times.at(-1) - 1) < 1e-9, one.name); // every wave comes to s_endpgm once
  }
});
test("what switches lanes off and on again says so, and leaving a loop belongs to its condition", () => {
  const words = (name, op) => explain(forms.find((one) => one.name === name && one.lanes === 32).code.find(({ text }) => text.startsWith(op)));
  assert.match(words("escape", "s_mov_b32 exec_lo"), /all lanes on/); assert.match(words("escape", "s_or_b32"), /done/); assert.match(words("branch", "s_and_not1_b32 exec_lo"), /Swaps/);
  for (const { form, code } of forms.filter(({ name }) => name === "escape")) { const spirv = form.spirv.split("\n").filter((line) => line.trim()); for (const one of code) if (/saveexec|wrexec|^s_or_b/.test(one.op)) assert.match(spirv[form.origins[one.at].from[0]], /OpBranchConditional/, one.text); }
});

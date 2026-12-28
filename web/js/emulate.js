// Really executes the machine code of the examples, lane by lane: registers, EXEC, shared memory and buffers.
// It knows the instructions that the examples use, not all of RDNA3. Pure functions, tested by tests/run.test.mjs.
const EXEC = 126, VCC = 106, NULL = 124;
const NAMES = { exec: EXEC, exec_lo: EXEC, exec_hi: EXEC + 1, vcc: VCC, vcc_lo: VCC, vcc_hi: VCC + 1, m0: 125, null: NULL };
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
export const asFloat = (bits) => { u32[0] = bits; return f32[0]; };
export const asBits = (value) => { f32[0] = value; return u32[0]; };
export function halfToFloat(bits) {
  const sign = bits & 0x8000 ? -1 : 1, power = (bits >> 10) & 31, rest = bits & 1023;
  return sign * (power === 31 ? (rest ? NaN : Infinity) : power ? 2 ** (power - 15) * (1 + rest / 1024) : 2 ** -14 * (rest / 1024));
}
export function floatToHalf(value) { // for the small whole numbers that go into the matrices
  if (!value) return 0;
  const power = Math.floor(Math.log2(Math.abs(value)));
  return (value < 0 ? 0x8000 : 0) | ((power + 15) << 10) | Math.round((Math.abs(value) / 2 ** power - 1) * 1024);
}
export const ones = (n) => { n -= (n >>> 1) & 0x55555555; n = (n & 0x33333333) + ((n >>> 2) & 0x33333333); return Math.imul((n + (n >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };

function operand(text) {
  let word = text.trim(), minus = false, abs = false;
  const named = word.match(/^(-?)(\|?)([vs])(?:(\d+)|\[(\d+):(\d+)\])\|?$/);
  if (named) {
    const first = +(named[4] ?? named[5]);
    return { kind: named[3], at: first, count: named[6] ? named[6] - first + 1 : 1, minus: !!named[1], abs: !!named[2] };
  }
  if (word in NAMES) return { kind: "s", at: NAMES[word], count: /_|m0|null/.test(word) ? 1 : 2, minus, abs };
  if (/^-?\d+\.\d*(e[-+]?\d+)?$/.test(word)) return { kind: "c", bits: asBits(+word), float: true };
  if (/^-?(0x[\da-f]+|\d+)$/i.test(word)) return { kind: "c", bits: (word[0] === "-" ? -Number(word.slice(1)) : Number(word)) >>> 0 };
  return { kind: "?", word };
}

// What one lane computes. a, b, c: the bits of the sources; the f versions get and give numbers.
const FLOAT = {
  v_add_f32: (a, b) => a + b, v_sub_f32: (a, b) => a - b, v_subrev_f32: (a, b) => b - a, v_mul_f32: (a, b) => a * b,
  v_max_f32: (a, b) => Math.max(a, b), v_min_f32: (a, b) => Math.min(a, b), v_fma_f32: (a, b, c) => a * b + c, v_mad_f32: (a, b, c) => a * b + c,
  v_fmaak_f32: (a, k, c) => a * k + c, v_fmamk_f32: (a, k, c) => a * k + c, v_fmac_f32: (a, b, c, d) => a * b + d,
  v_sqrt_f32: Math.sqrt, v_rcp_f32: (a) => 1 / a, v_sin_f32: (a) => Math.sin(2 * Math.PI * a), v_cos_f32: (a) => Math.cos(2 * Math.PI * a),
};
const WHOLE = {
  v_mov_b32: (a) => a, v_not_b32: (a) => ~a, v_add_nc_u32: (a, b) => a + b, v_add_u32: (a, b) => a + b, v_sub_nc_u32: (a, b) => a - b,
  v_and_b32: (a, b) => a & b, v_or_b32: (a, b) => a | b, v_xor_b32: (a, b) => a ^ b, v_xor3_b32: (a, b, c) => a ^ b ^ c, v_or3_b32: (a, b, c) => a | b | c,
  v_add3_u32: (a, b, c) => a + b + c, v_lshlrev_b32: (a, b) => b << (a & 31), v_lshrrev_b32: (a, b) => b >>> (a & 31),
  v_lshl_add_u32: (a, b, c) => (a << (b & 31)) + c, v_add_lshl_u32: (a, b, c) => (a + b) << (c & 31), v_lshl_or_b32: (a, b, c) => (a << (b & 31)) | c, v_and_or_b32: (a, b, c) => (a & b) | c,
  v_bfi_b32: (a, b, c) => (a & b) | (~a & c), v_bfe_u32: (a, b, c) => (a >>> (b & 31)) & ((2 ** (c & 31)) - 1), v_mul_lo_u32: Math.imul, v_mul_u32_u24: (a, b) => Math.imul(a & 0xffffff, b & 0xffffff),
};
const COMPARE = { lt: (a, b) => a < b, le: (a, b) => a <= b, gt: (a, b) => a > b, ge: (a, b) => a >= b, eq: (a, b) => a === b, ne: (a, b) => a !== b, lg: (a, b) => a !== b, nlt: (a, b) => !(a < b), nle: (a, b) => !(a <= b), ngt: (a, b) => !(a > b), nge: (a, b) => !(a >= b), neq: (a, b) => !(a === b) };
const SCALAR = {
  s_mov: (a) => a, s_movk: (a) => a, s_not: (a) => ~a, s_and: (a, b) => a & b, s_or: (a, b) => a | b, s_xor: (a, b) => a ^ b, s_and_not1: (a, b) => a & ~b, s_or_not1: (a, b) => a | ~b,
  s_add: (a, b) => a + b, s_sub: (a, b) => a - b, s_mul: Math.imul, s_lshl: (a, b) => a << (b & 31), s_lshr: (a, b) => a >>> (b & 31),
  s_lshl1_add: (a, b) => (a << 1) + b, s_lshl2_add: (a, b) => (a << 2) + b, s_lshl3_add: (a, b) => (a << 3) + b, s_lshl4_add: (a, b) => (a << 4) + b,
};
const setsScc = (name) => !/^s_(mov|movk|mul|cselect)$/.test(name);

class Unknown extends Error {}
const PASS = () => {};

/** Turns one half of an instruction into a function of a wave: it does the work and returns where a jump goes, or nothing. */
function build(one, op, rest, kindOf) {
  const name = op.replace(/_(e32|e64|dpp)$/, "");
  const [plain, ...flags] = rest.split(/\s+(?=offen|offset:|glc|dlc|slc|idxen|op_sel|neg_|mul:|div:|clamp)/);
  const args = plain ? plain.split(/,\s*/).map(operand) : [];
  const offset = +(flags.find((flag) => flag.startsWith("offset:"))?.slice(7) ?? 0);
  if (flags.some((flag) => /op_sel|neg_|idxen|clamp/.test(flag))) throw new Unknown(one.text);
  const scale = flags.includes("mul:2") ? 2 : flags.includes("mul:4") ? 4 : flags.includes("div:2") ? 0.5 : 1;
  const [to, a, b, c] = args;
  const lane = (w, arg, l, k = 0) => (arg.kind === "v" ? w.v[(arg.at + k) * w.lanes + l] : arg.kind === "s" ? w.s[arg.at + k] : arg.bits);
  const number = (w, arg, l) => { let value = asFloat(lane(w, arg, l)); if (arg.abs) value = Math.abs(value); return arg.minus ? -value : value; };
  const each = (w, work) => { for (let l = 0; l < w.lanes; ++l) if ((w.s[EXEC + (l >> 5)] >>> (l & 31)) & 1) work(l); };
  const put = (w, arg, get, kind) => { // all sources are read before anything is written
    const fresh = [];
    each(w, (l) => fresh.push(l, get(l)));
    return () => { for (let i = 0; i < fresh.length; i += 2) w.v[arg.at * w.lanes + fresh[i]] = fresh[i + 1]; w.kinds[arg.at] = kind; w.wrote.push(arg.at); };
  };
  const mask = (w, arg, k) => (arg.kind === "s" ? w.s[arg.at + k] : arg.bits);

  if (/^s_(endpgm|waitcnt|wait|delay_alu|clause|nop|sendmsg|set_inst|inst_prefetch|barrier|sleep)/.test(op)) return PASS;
  if (!one.branch && args.some(({ kind }) => kind === "?")) throw new Unknown(one.text);
  if (/^v_dual_/.test(op)) return build(one, op.replace("v_dual_", "v_"), rest, kindOf);
  if (name === "v_mov_b32") return (w) => put(w, to, (l) => lane(w, a, l), a.kind === "v" ? w.kinds[a.at] : a.float ? "f" : "u");
  if (name in FLOAT) return (w) => put(w, to, (l) => asBits(scale * FLOAT[name](number(w, a, l), b && number(w, b, l), c && number(w, c, l), name === "v_fmac_f32" ? asFloat(lane(w, to, l)) : 0)), "f");
  if (name in WHOLE) return (w) => put(w, to, (l) => WHOLE[name](lane(w, a, l), b && lane(w, b, l), c && lane(w, c, l)) >>> 0, "u");
  if (name === "v_cvt_f32_u32") return (w) => put(w, to, (l) => asBits(lane(w, a, l) >>> 0), "f");
  if (name === "v_cndmask_b32") return (w) => put(w, to, (l) => ((mask(w, c ?? { kind: "s", at: VCC }, l >> 5) >>> (l & 31)) & 1 ? lane(w, b, l) : lane(w, a, l)), w.kinds[(b.kind === "v" ? b : a).at] ?? "u");
  if (/^v_mbcnt_(lo|hi)_u32_b32$/.test(name)) {
    const high = name.includes("_hi_");
    return (w) => put(w, to, (l) => {
      const below = high ? (l < 32 ? 0 : 2 ** (l - 32) - 1) : l >= 32 ? 0xffffffff : 2 ** l - 1;
      return ones(lane(w, a, l) & below) + lane(w, b, l);
    }, "u");
  }
  if (name === "v_permlane64_b32") return (w) => put(w, to, (l) => lane(w, a, (l + 32) % 64), w.kinds[a.at]);
  if (name === "v_wmma_f32_16x16x16_f16") return (w) => { // lane i holds row i of A and column i of B; the result is stored row by row
    const half = (arg, l, k) => halfToFloat((w.v[(arg.at + (k >> 1)) * w.lanes + l] >>> (16 * (k & 1))) & 0xffff);
    const fresh = [];
    for (let row = 0; row < 16; ++row) for (let column = 0; column < 16; ++column) {
      let sum = 0;
      for (let k = 0; k < 16; ++k) sum += half(a, row, k) * half(b, column, k);
      fresh.push((to.at + (row >> 1)) * w.lanes + (row & 1) * 16 + column, asBits(sum));
    }
    return () => { for (let i = 0; i < fresh.length; i += 2) w.v[fresh[i]] = fresh[i + 1]; for (let k = 0; k < 8; ++k) { w.kinds[to.at + k] = "f"; w.wrote.push(to.at + k); } };
  };
  const compare = name.match(/^v_cmp(x?)_(\w+?)_([fui])\d+$/);
  if (compare) {
    const [left, right] = compare[1] ? [to, a] : [a, b], test = COMPARE[compare[2]], read = compare[3] === "f" ? number : compare[3] === "i" ? (w, arg, l) => lane(w, arg, l) | 0 : lane;
    if (!test) throw new Unknown(one.text);
    return (w) => {
      const bits = [0, 0];
      each(w, (l) => { if (test(read(w, left, l), read(w, right, l))) bits[l >> 5] |= 1 << (l & 31); });
      const where = compare[1] ? EXEC : to.at;
      return () => { w.s[where] = bits[0]; if (w.lanes === 64) w.s[where + 1] = bits[1]; };
    };
  }
  const memory = name.match(/^buffer_(load|store)_b(\d+)$/);
  if (memory) {
    const [data, address, where] = args, words = memory[2] / 32;
    if (memory[1] === "load") return (w) => {
      const from = w.buffers[w.s[where.at]], different = new Set();
      each(w, (l) => different.add(lane(w, address, l)));
      w.moved = different.size * words * 4;
      const jobs = Array.from({ length: words }, (_, k) => put(w, { at: data.at + k }, (l) => from.words[(lane(w, address, l) + offset + 4 * k) >>> 2] ?? 0, from.kind));
      return () => jobs.forEach((job) => job());
    };
    return (w) => {
      const into = w.buffers[w.s[where.at]];
      w.moved = 0;
      each(w, (l) => { w.moved += words * 4; for (let k = 0; k < words; ++k) { const at = (lane(w, address, l) + offset + 4 * k) >>> 2; if (at < into.words.length) into.words[at] = lane(w, data, l, k); } });
    };
  }
  if (name === "ds_store_b32") return (w) => { each(w, (l) => { w.shared[(lane(w, to, l) + offset) >>> 2] = lane(w, a, l); }); w.shared.kind = w.kinds[a.at]; };
  if (name === "ds_load_b32") return (w) => put(w, to, (l) => w.shared[(lane(w, a, l) + offset) >>> 2], w.shared.kind);
  if (name === "ds_bpermute_b32") return (w) => put(w, to, (l) => { // within each 32 lanes
    const from = (l & 32) + ((lane(w, a, l) >>> 2) & 31);
    return (w.s[EXEC + (from >> 5)] >>> (from & 31)) & 1 ? lane(w, b, from) : 0;
  }, w.kinds[b.at]);

  const load = name.match(/^s_load_b(\d+)$/);
  if (load) { const first = (b.at === NULL ? 0 : b.bits) / 4; return (w) => { for (let k = 0; k < load[1] / 32; ++k) w.s[to.at + k] = (first + k) % 4 ? 0 : (first + k) / 4; }; }
  if (/^s_c?branch/.test(name)) {
    const jump = { s_branch: () => true, s_cbranch_scc0: (w) => !w.scc, s_cbranch_scc1: (w) => w.scc, s_cbranch_execz: (w) => !(w.s[EXEC] | w.s[EXEC + 1]), s_cbranch_execnz: (w) => !!(w.s[EXEC] | w.s[EXEC + 1]), s_cbranch_vccz: (w) => !(w.s[VCC] | w.s[VCC + 1]), s_cbranch_vccnz: (w) => !!(w.s[VCC] | w.s[VCC + 1]) }[name];
    if (!jump) throw new Unknown(one.text);
    return (w) => { if (jump(w)) w.next = one.target; };
  }
  const bits = (w, arg, k) => (arg.kind === "s" ? w.s[arg.at + k] : k && !(arg.bits >>> 31) ? 0 : k ? 0xffffffff : arg.bits);
  const test = name.match(/^s_cmpk?_(\w+)_([ui])32$/);
  if (test) return (w) => { const [x, y] = [bits(w, to, 0), bits(w, a, 0)]; w.scc = test[2] === "i" ? COMPARE[test[1]](x | 0, y | 0) : COMPARE[test[1]](x, y); };
  const wide = /64$/.test(name) ? 2 : 1, stem = name.replace(/_(nc_)?[buif](32|64)$/, "");
  if (/^s_mulk_i32$|^s_addk_i32$/.test(name)) return (w) => { w.s[to.at] = /mulk/.test(name) ? Math.imul(w.s[to.at], a.bits) : w.s[to.at] + a.bits; };
  if (stem === "s_cselect") return (w) => { for (let k = 0; k < wide; ++k) w.s[to.at + k] = bits(w, w.scc ? a : b, k); };
  const masked = stem.match(/^s_(and|or|xor|and_not1|or_not1)_(save|wr)exec$/);
  if (masked) return (w) => { // saveexec keeps the old EXEC, wrexec the new one
    const work = SCALAR[`s_${masked[1]}`], old = [w.s[EXEC], w.s[EXEC + 1]], from = [bits(w, a, 0), bits(w, a, 1)];
    for (let k = 0; k < wide; ++k) { w.s[EXEC + k] = work(from[k], old[k]); w.s[to.at + k] = masked[2] === "save" ? old[k] : w.s[EXEC + k]; }
    w.scc = !!(w.s[EXEC] | w.s[EXEC + 1]);
  };
  if (stem in SCALAR) return (w) => {
    const fresh = Array.from({ length: wide }, (_, k) => SCALAR[stem](bits(w, a, k), b && bits(w, b, k)) >>> 0);
    fresh.forEach((value, k) => { w.s[to.at + k] = value; });
    if (setsScc(stem)) w.scc = fresh.some(Boolean);
  };
  throw new Unknown(one.text);
}

/** The whole program as functions, or null if it has an instruction that is not known here. */
export function assemble(code) {
  try {
    return code.map((one) => {
      const halves = one.text.split("::").map((half) => half.trim().match(/^(\S+)\s*(.*)$/)).map(([, op, rest]) => build(one, op, rest));
      return (w) => { const after = halves.map((half) => half(w)); for (const finish of after) finish?.(); };
    });
  } catch (problem) { if (problem instanceof Unknown) return null; throw problem; }
}

/** Where the first registers of a program are: the driver puts the descriptors first, then `user`, then the group. */
const firstRegister = (code) => +(code.find((one) => /^s_load/.test(one.op))?.text.match(/, s\[(\d+):\d+\]/)?.[1] ?? 0);

/**
 * Runs workgroup `group`. `setup`: {buffers: [{words, kind}], user: numbers after the descriptors}.
 * Returns for each wave which instructions it executed (`steps`), with which lanes (`low`, `high`), and how many bytes of
 * the buffers each one moved (`bytes`: lanes that load from the same address share one copy).
 * With `record`, each step also says which registers it wrote: {step, register, kind, values}.
 */
export function runGroup(code, program, { lanes, threads, group, setup, record = false }) {
  const shared = new Uint32Array(8192), first = firstRegister(code);
  const waves = Array.from({ length: Math.ceil(threads / lanes) }, (_, n) => {
    const w = { lanes, v: new Uint32Array(64 * lanes), s: new Uint32Array(128), scc: false, at: 0, next: 0, kinds: [], wrote: [], shared, buffers: setup.buffers, steps: [], low: [], high: [], bytes: [], moved: 0, writes: [], done: false };
    const here = Math.min(lanes, threads - n * lanes);
    w.s[EXEC] = here >= 32 ? 0xffffffff : 2 ** here - 1;
    w.s[EXEC + 1] = here > 32 ? (here >= 64 ? 0xffffffff : 2 ** (here - 32) - 1) : 0;
    for (let l = 0; l < here; ++l) w.v[l] = n * lanes + l;
    w.kinds[0] = "u";
    [0, ...setup.user, group].forEach((value, i) => { w.s[first + i] = value; });
    if (record) w.writes.push({ step: -1, register: 0, kind: "u", values: w.v.slice(0, lanes) });
    return w;
  });
  const go = (w) => {
    while (w.steps.length < 100000) {
      const one = code[w.at], step = w.steps.length;
      w.steps.push(w.at); w.low.push(w.s[EXEC]); w.high.push(w.s[EXEC + 1]);
      w.next = w.at + 1; w.wrote.length = w.moved = 0;
      program[w.at](w);
      w.bytes.push(w.moved);
      if (record) for (const register of new Set(w.wrote)) w.writes.push({ step, register, kind: w.kinds[register], values: w.v.slice(register * lanes, (register + 1) * lanes) });
      w.at = w.next;
      if (one.unit === "end") { w.done = true; return; }
      if (one.barrier) return;
    }
    throw new Error("The shader does not end");
  };
  while (waves.some((w) => !w.done)) for (const w of waves) if (!w.done) go(w);
  return waves;
}

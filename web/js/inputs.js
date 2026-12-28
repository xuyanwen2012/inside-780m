// What goes into the buffers of the examples in the Execute step, so that the numbers in the lanes are easy to follow.
import { asBits, floatToHalf } from "./emulate.js";
import { t } from "./lang.js";

const floats = (n, value) => ({ kind: "f", words: Uint32Array.from({ length: n }, (_, i) => asBits(value(i))) });
const whole = (n, value) => ({ kind: "u", words: Uint32Array.from({ length: n }, (_, i) => value(i)) });
const empty = (n, kind) => ({ kind, words: new Uint32Array(n) });
/** The same mixture every time, spread over 0 to 1. */
const mixed = (i) => { let n = Math.imul(i + 1, 0x9e3779b1); n ^= n >>> 15; n = Math.imul(n, 0x85ebca77); return ((n ^ (n >>> 13)) >>> 0) / 2 ** 32; };
const matrices = (n, value) => ({ kind: "h", words: Uint32Array.from({ length: n * 128 }, (_, i) => floatToHalf(value((i >> 3) & 15, (i & 7) * 2)) | (floatToHalf(value((i >> 3) & 15, (i & 7) * 2 + 1)) << 16)) });

/** The inputs to choose from, for examples where they change what the lanes do. */
export const PATTERNS = {
  branch: () => [["mixed", t("mixed at random", "随机混在一起")], ["blocks", t("neighbours agree", "相邻的一样")], ["same", t("all the same", "全都一样")]],
};
const branches = { mixed: (i) => (mixed(i) < 0.5 ? 2 + (i % 5) : 0.5), blocks: (i) => ((i >> 5) & 1 ? 2 + (i % 5) : 0.5), same: (i) => 2 + (i % 5) };

const MAKE = {
  axpy: (n) => ({ user: [asBits(2)], buffers: [floats(n, (i) => i), floats(n, () => 1)] }),
  poly: (n) => ({ user: [], buffers: [floats(n, (i) => (i % 8) / 8), empty(n, "f")] }),
  chase: (n) => ({ user: [], buffers: [whole(n, (i) => Math.floor(mixed(i) * n)), empty(n, "u")] }),
  together: (n, groups) => ({ user: [groups, 1, 1], buffers: [whole(4 * n, (i) => Math.floor(mixed(i) * 256)), empty(n, "u")] }),
  share: (n) => ({ user: [], buffers: [floats(n, (i) => i % 64), empty(n, "f")] }),
  branch: (n, groups, pattern) => ({ user: [], buffers: [floats(n, branches[pattern] ?? branches.mixed), empty(n + 65536, "f")] }),
  matmul: (n, groups) => ({ user: [], buffers: [matrices(groups, (row, column) => (row + column) % 3), matrices(groups, (column, row) => (row === column ? 2 : 0) + (row === 0 ? 1 : 0)), empty(groups * 256, "f")] }),
  odd: (n) => ({ user: [asBits(2)], buffers: [floats(n, (i) => i), floats(n, () => 1)] }),
  escape: (n) => ({ user: [], buffers: [empty(Math.max(n, 128 * 128), "u")] }),
};
export const setupOf = (name, threads, groups, pattern) => MAKE[name]?.(threads * groups, groups, pattern);

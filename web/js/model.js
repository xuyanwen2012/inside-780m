// The numbers of the Radeon 780M, and what follows from them alone. Pure functions, tested by tests/model.test.mjs.

/** Measured on the 780M at 2.8 GHz unless a comment says otherwise. Sources: SOURCES.md. */
export const CHIP = {
  wgps: 6, simds: 24, slots: 16, lanes: 32, clock: 2.8e9, captureClock: 0.938e9,
  vgprs: 1024, ldsPerWgp: 128 * 1024, groupsPerWgp: 32,
  wait: { L0: 98, GL1: 152, L2: 242, DRAM: 553 },
  smemWait: 42, ldsWait: 50,
  valuWait: 5, matrixWait: 35, matrixBusy: 34,
  dram: 86.5e9, matrixPeak: 16.1e12,
};

/**
 * How many workgroups fit at once, and what stops more. With our driver a workgroup stays on one CU, which has 2 SIMDs and
 * half of the shared memory of the WGP: that is what thread traces show.
 */
export function fit({ vgprs, lds, local, lanes, groups }) {
  const wavesPerGroup = Math.ceil(local / lanes);
  const [file, block] = lanes === 64 ? [512, 8] : [1024, 16];
  const perSimd = Math.min(CHIP.slots, Math.floor(file / Math.max(block, Math.ceil(vgprs / block) * block)));
  const ldsKiB = Math.ceil(lds / 1024);
  const limits = {
    registers: 2 * Math.floor((2 * perSimd) / wavesPerGroup),
    shared: ldsKiB ? 2 * Math.floor(64 / ldsKiB) : Infinity,
    groups: CHIP.groupsPerWgp,
  };
  const perWgp = Math.min(...Object.values(limits));
  const atOnce = perWgp * CHIP.wgps;
  const rounds = atOnce ? Math.ceil(groups / atOnce) : Infinity;
  const last = atOnce ? groups - (rounds - 1) * atOnce : 0;
  let limit = limits.registers === perWgp ? (perSimd === CHIP.slots ? "slots" : "registers") : "";
  if (limits.shared === perWgp && limit !== "registers") limit = "shared";
  return { wavesPerGroup, perSimd, limits, perWgp, atOnce, rounds, last, limit: limit || "groups",
    empty: rounds === Infinity ? 0 : 1 - groups / (rounds * atOnce) };
}

/** The least cycles a dispatch needs, from its counters. performance.md, section 3. */
export function floors({ matrix, valu, bytes, cycles, wide = 1 }) {
  const matrixCycles = (matrix * CHIP.matrixBusy) / CHIP.simds;
  const vectorCycles = ((valu - matrix) * wide) / CHIP.simds;
  return {
    matrix: matrixCycles / cycles,
    vector: vectorCycles / cycles,
    memory: bytes / CHIP.dram / (cycles / 2.799e9), // at ordinary clocks, where memory is relatively slower
  };
}

/** Which of the four memory channels an address belongs to: bits 8 and 9. */
export const channel = (address) => (address >> 8) & 3;

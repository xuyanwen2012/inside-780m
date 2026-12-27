// The numbers of the Radeon 780M and a small model of one of its SIMDs. Pure functions, tested by tests/model.test.mjs.
import { path } from "./isa.js";

/** Measured on the 780M at 2.8 GHz unless a comment says otherwise. Sources: SOURCES.md. */
export const CHIP = {
  wgps: 6, simds: 24, slots: 16, lanes: 32, clock: 2.8e9, captureClock: 0.938e9,
  vgprs: 1024, ldsPerWgp: 128 * 1024, groupsPerWgp: 32,
  wait: { L0: 98, GL1: 152, L2: 242, DRAM: 553 },
  smemWait: 42, ldsWait: 50,
  valuWait: 5, matrixWait: 35, matrixBusy: 34,
  dram: 86.5e9, matrixPeak: 16.1e12,
};
// Bytes that one SIMD gets in a cycle if all 24 ask for the same: its share of the memory, of the load unit
// (3.8 cycles for 64 lanes of 4 bytes) and of shared memory (32 lanes a cycle for two SIMDs, AMD's manual).
export const DRAM_SHARE = CHIP.dram / CHIP.clock / CHIP.simds;
const LOAD_SHARE = 256 / 3.8 / 2, LDS_SHARE = 64;

/** How many workgroups fit at once, and what stops more. */
export function fit({ vgprs, lds, local, lanes, groups }) {
  const wavesPerGroup = Math.ceil(local / lanes);
  const [file, block] = lanes === 64 ? [512, 8] : [1024, 16];
  const perSimd = Math.min(CHIP.slots, Math.floor(file / Math.max(block, Math.ceil(vgprs / block) * block)));
  const ldsKiB = Math.ceil(lds / 1024);
  const limits = {
    registers: Math.floor((4 * perSimd) / wavesPerGroup),
    shared: ldsKiB ? Math.floor(128 / ldsKiB) : Infinity,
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

/**
 * Plays the machine code on one SIMD, cycle by cycle.
 * It is a teaching model: data always comes from the level `level`, all SIMDs do the same work, each lane reads
 * next to its neighbour, every loop runs `trips` times. The waits and widths are the measured ones.
 */
export function simulate(code, { waves, lanes = 32, level = "L2", trips = 4, perGroup = 2 }) {
  const order = path(code, trips);
  const wide = lanes / 32;
  const free = { valu: 0, salu: 0, lds: 0, vmem: 0, smem: 0 };
  let memory = 0, bytes = 0;
  const busy = { valu: 0, salu: 0, lds: 0, vmem: 0, smem: 0 };
  const work = [], counts = { valu: 0, matrix: 0, salu: 0, smem: 0, lds: 0, load: 0, store: 0 };
  const all = Array.from({ length: waves }, (_, id) => ({
    id, step: 0, next: 0, ready: {}, vm: [], lgkm: [], end: 0, parts: [], group: Math.floor(id / perGroup), arrived: -1,
  }));
  const say = (wave, from, to, kind, at) => {
    const last = wave.parts.at(-1);
    if (last && last.kind === kind && last.at === at && last.to === from) last.to = to;
    else if (to > from) wave.parts.push({ from, to, kind, at });
  };

  let now = 0;
  for (; now < 200000; ) {
    const issued = new Set();
    let soonest = Infinity, moved = false;
    const blocked = [];
    // Whoever has waited longest for a turn comes first.
    for (const wave of [...all].sort((a, b) => a.next - b.next || a.id - b.id)) {
      if (wave.step >= order.length) continue;
      const one = code[order[wave.step]];
      if (wave.next > now) { soonest = Math.min(soonest, wave.next); continue; }
      let until = now, why = "";
      const hold = (time, reason) => { if (time > until) { until = time; why = reason; } };
      if (one.barrier) {
        if (wave.arrived < 0) wave.arrived = now;
        const mates = all.filter((other) => other.group === wave.group);
        if (mates.every((other) => other.step > wave.step || (other.step === wave.step && other.arrived >= 0))) hold(0, "");
        else { blocked.push([wave, "barrier", one.at]); continue; }
      }
      for (const [counter, left] of Object.entries(one.waits ?? {})) {
        const list = counter === "vmcnt" ? wave.vm : counter === "lgkmcnt" ? wave.lgkm : [];
        const open = list.filter((time) => time > now).sort((a, b) => b - a);
        if (open.length > left) hold(open[left], counter === "vmcnt" ? "memory" : "shared");
      }
      for (const register of [...one.reads, ...one.writes]) hold(wave.ready[register] ?? 0, "result");
      if (one.unit in free) {
        if (free[one.unit] > now) hold(Math.ceil(free[one.unit]), "unit");
        else if (issued.has(one.unit) && until <= now) hold(now + 1, "unit");
      }
      if (until > now) { blocked.push([wave, why, one.at]); soonest = Math.min(soonest, until); continue; }

      // Issue it.
      moved = true;
      let takes = 1, back = 0;
      if (one.unit in free) {
        issued.add(one.unit);
        const size = lanes * (one.words ?? 1) * 4;
        if (one.unit === "valu") {
          takes = one.matrix ? CHIP.matrixBusy : (one.trans ? 4 : 1) * wide;
          const wait = one.matrix ? CHIP.matrixWait : takes + 4;
          for (const register of one.writes) wave.ready[register] = now + wait;
          ++counts.valu;
          if (one.matrix) ++counts.matrix;
        } else if (one.unit === "salu") {
          for (const register of one.writes) wave.ready[register] = now + 1;
          ++counts.salu;
        } else if (one.unit === "smem") {
          wave.lgkm.push((back = now + CHIP.smemWait));
          ++counts.smem;
        } else if (one.unit === "lds") {
          takes = size / LDS_SHARE;
          wave.lgkm.push((back = now + CHIP.ldsWait + takes - 2));
          ++counts.lds;
        } else {
          takes = size / LOAD_SHARE;
          let start = now;
          if (level === "DRAM") {
            start = Math.max(now, memory);
            memory = start + size / DRAM_SHARE;
            bytes += size;
          }
          back = Math.round(start + CHIP.wait[level]);
          if (one.load) wave.vm.push(back);
          ++counts[one.load ? "load" : "store"];
        }
        free[one.unit] = Math.max(now, free[one.unit]) + takes;
        busy[one.unit] += takes;
        work.push({ unit: one.unit, from: now, to: now + takes, back, wave: wave.id, at: one.at });
      }
      say(wave, now, now + 1, one.unit in free ? one.unit : "issue", one.at);
      wave.next = now + 1;
      wave.arrived = -1;
      if (++wave.step >= order.length) wave.end = now + 1;
      soonest = Math.min(soonest, now + 1);
    }
    if (all.every((wave) => wave.step >= order.length)) break;
    const until = moved ? now + 1 : soonest;
    for (const [wave, why, at] of blocked) say(wave, now, until, why, at);
    if (until === Infinity) break;
    now = until;
  }
  // The run is over when the last wave has ended and its stores have reached the memory.
  const cycles = Math.max(Math.ceil(memory), ...all.map((wave) => wave.end));
  const reasons = {};
  for (const wave of all) for (const { from, to, kind } of wave.parts) reasons[kind] = (reasons[kind] ?? 0) + to - from;
  return { waves: all, work, cycles, busy, counts, bytes, reasons, use: Math.min(1, busy.valu / cycles) };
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

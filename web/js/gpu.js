// The whole GPU at work, cycle by cycle: the dispatcher places workgroups, 24 SIMDs pick waves, units and memory are shared.
// It is a model: which instruction runs and with which lanes comes from executing the code (emulate.js), the waits and
// widths were measured, and all data comes from one level. Pure functions, tested by tests/run.test.mjs.
import { CHIP, fit } from "./model.js";
import { assemble, ones, runGroup } from "./emulate.js";
import { path } from "./isa.js";

const DRAM_CYCLE = CHIP.dram / CHIP.clock; // bytes a cycle for the whole GPU
const LOAD_CYCLE = 256 / 3.8; // bytes a cycle for the load unit of a CU: 3.8 cycles for 64 lanes of 4 bytes
const LDS_CYCLE = 128; // bytes a cycle for the two SIMDs of a CU
// Seen in the thread traces of the examples (web/data/traces), in cycles from one instruction to the next of the same wave:
const START = 58; // from the launch of a wave to its first instruction
const TO_MEMORY = 17; // a vector result until it can be the address or data of a load or store
const TO_SCALAR = 17; // a comparison of the vector unit until the scalar unit can read it
const FROM_SCALAR = 9; // a scalar result until a scalar load can use it, and EXEC until the next instruction
const AFTER_LOAD = 7; // a load or store until the next vector instruction
const JUMP = 10; // a jump that is taken
const STORED = 232; // a wave keeps its slot until its stores are done
// The waits in CHIP were measured as a chain, where each round also computes an address.
const CHAIN = TO_MEMORY + 1;
export const BUCKETS = 600;

/** Which instructions every wave executes, and with which lanes. `setup`: see runGroup. Without it every if is entered. */
export function follow(code, { lanes, threads, groups, setup, trips = 4 }) {
  const program = setup && assemble(code), perGroup = Math.ceil(threads / lanes), waves = [];
  const same = program ? null : path(code, trips);
  for (let group = 0; group < groups; ++group) {
    if (program) { waves.push(...runGroup(code, program, { lanes, threads, group, setup }).map(({ steps, low, high, bytes }) => ({ steps, low, high, bytes }))); continue; }
    for (let n = 0; n < perGroup; ++n) {
      const here = Math.min(lanes, threads - n * lanes), low = here >= 32 ? 0xffffffff : 2 ** here - 1, high = here > 32 ? (here >= 64 ? 0xffffffff : 2 ** (here - 32) - 1) : 0;
      waves.push({ steps: same, low: same.map(() => low), high: same.map(() => high) });
    }
  }
  return { waves, exact: !!program, perGroup };
}

/**
 * `keep`: stores stay in L2 and go to DRAM after the last wave, as in the recordings, whose data is smaller than L2.
 * `slots`: how many waves a SIMD may hold. `simds`: on which SIMDs waves may be placed, to look at one alone.
 * Every wave gets its place, its start and end, `times` (when each step was issued), `back` (when its result was there)
 * and `parts` (what it was doing).
 */
export function play(code, traces, { lanes, threads, level = "L2", slots = CHIP.slots, vgprs = 16, lds = 0, simds = CHIP.simds, clock = CHIP.clock, keep = false }) {
  const dramCycle = CHIP.dram / clock;
  const perGroup = Math.ceil(threads / lanes), groups = traces.length / perGroup, wide = lanes / 32;
  const plan = fit({ vgprs, lds, local: threads, lanes, groups });
  const perSimd = Math.min(slots, plan.perSimd), perCu = plan.limits.shared / 2;
  const places = Array.from({ length: simds }, (_, i) => ({ wgp: Math.floor(i / 4), simd: i % 4, waves: [], free: Array.from({ length: perSimd }, (_, n) => n), wake: Infinity, valu: 0, salu: 0 }));
  const cus = Array.from({ length: Math.ceil(simds / 2) }, (_, i) => ({ groups: 0, simds: places.slice(2 * i, 2 * i + 2), smem: 0, lds: 0, vmem: 0 }));
  if (perGroup > perSimd * cus[0].simds.length || !perCu) return null;
  // Seen in thread traces: groups go round the WGPs, one to each, or two if they have a single wave. The next round takes
  // the other CU. A wave starts every cycle, or every 4 cycles if groups have a single wave. The place of
  // a group is taken again 38 cycles after its last wave has ended.
  const each = perGroup === 1 ? 2 : 1, half = Math.ceil(cus.length / 2);
  const round = [0, 1].flatMap((cu) => Array.from({ length: half * each }, (_, i) => cus[2 * Math.floor(i / each) + cu])).filter(Boolean);
  const pace = perGroup > 1 ? 1 : 4, refill = 38, leaving = [];
  const waves = traces.map((trace, id) => ({ id, group: Math.floor(id / perGroup), inGroup: id % perGroup, ...trace, times: new Uint32Array(trace.steps.length), back: new Uint32Array(trace.steps.length), parts: [], step: 0, next: 0, ready: {}, toMemory: {}, toScalar: {}, vector: 0, stored: 0, vm: [], lgkm: [], arrived: -1, start: -1, end: -1 }));
  const vector = [], flights = [], alive = new Int32Array(groups).fill(perGroup);
  const busy = { valu: 0, salu: 0, lds: 0, vmem: 0, smem: 0 };
  let placed = 0, turn = 0, launch = 0, memory = 0, finished = 0, last = 0, bytes = 0, placing = 0;

  const say = (wave, from, to, kind, at) => {
    const before = wave.parts.at(-1);
    if (before && before.kind === kind && before.at === at && before.to === from) before.to = to;
    else if (to > from) wave.parts.push({ from, to, kind, at });
  };
  /** From now on the wave is held up by `why`, or by nothing. The time before gets its reason. */
  const stuck = (wave, now, why, at) => {
    if (why && wave.held?.why === why && wave.held.at === at) return;
    if (wave.held) say(wave, wave.held.since, now, wave.held.why, wave.held.at);
    wave.held = why ? { why, at, since: now } : null;
  };
  /** The dispatcher: whole groups only, and all waves of a group on the two SIMDs of one CU. */
  const place = (now) => {
    while (leaving.length && leaving[0].at <= now) {
      const { cu, group } = leaving.shift();
      --cu.groups;
      for (const wave of waves.slice(group * perGroup, (group + 1) * perGroup)) places[wave.wgp * 4 + wave.simd].free.push(wave.slot);
    }
    while (placed < groups && launch <= now) {
      const next = round.findIndex((_, i) => hasRoom(round[(turn + i) % round.length]));
      if (next < 0) return;
      const home = round[(turn + next) % round.length];
      turn = (turn + next + 1) % round.length;
      ++home.groups;
      for (let n = 0; n < perGroup; ++n) {
        const simd = home.simds.reduce((best, one) => (one.free.length > best.free.length ? one : best));
        const wave = waves[placed * perGroup + n], start = now + n * pace;
        Object.assign(wave, { wgp: simd.wgp, simd: simd.simd, slot: simd.free.sort((a, b) => a - b).shift(), start, next: start + START });
        say(wave, start, start + START, "launch");
        simd.waves.push(wave);
        simd.wake = Math.min(simd.wake, start + START);
      }
      ++placed;
      placing += perGroup * pace;
      launch = now + perGroup * pace;
    }
  };
  const hasRoom = (cu) => cu.groups < perCu && cu.simds.reduce((sum, one) => sum + one.free.length, 0) >= perGroup;

  const work = (here, now) => {
    const home = cus[here.wgp * 2 + (here.simd >> 1)], issued = new Set();
    let soonest = Infinity, moved = false;
    const freeAt = (unit) => (unit in home ? home[unit] : here[unit]);
    // Whoever has waited longest for a turn comes first.
    here.waves.sort((a, b) => a.next - b.next || a.id - b.id);
    for (const wave of [...here.waves]) {
      if (wave.next > now) { soonest = Math.min(soonest, wave.next); continue; }
      const one = code[wave.steps[wave.step]], isUnit = one.unit in busy;
      let until = now, why = "";
      const hold = (time, reason) => { if (time > until) { until = time; why = reason; } };
      if (one.barrier) {
        if (wave.arrived < 0) wave.arrived = now;
        const mates = waves.slice(wave.group * perGroup, (wave.group + 1) * perGroup);
        if (!mates.every((other) => other.step > wave.step || (other.step === wave.step && other.arrived >= 0))) { stuck(wave, now, "barrier", one.at); continue; }
        for (const other of mates) if (other !== wave) { const its = places[other.wgp * 4 + other.simd]; its.wake = Math.min(its.wake, now + 1); }
      }
      for (const [counter, left] of Object.entries(one.waits ?? {})) {
        const list = counter === "vmcnt" ? wave.vm : counter === "lgkmcnt" ? wave.lgkm : counter === "vscnt" ? [wave.stored] : [];
        const open = list.filter((time) => time > now).sort((a, b) => b - a);
        if (open.length > left) hold(open[left], counter === "vmcnt" ? "memory" : counter === "vscnt" ? "store" : "shared");
      }
      const slow = one.unit === "vmem" || one.unit === "lds" ? wave.toMemory : one.unit === "salu" || one.unit === "smem" ? wave.toScalar : null;
      if (one.branch && /exec|vcc/.test(one.op)) hold(wave.toScalar[one.op.match(/exec|vcc/)[0]] ?? 0, "result");
      for (const register of one.reads) hold(Math.max(wave.ready[register] ?? 0, slow?.[register] ?? 0), "result");
      if (one.unit === "valu") hold(wave.vector, "unit");
      for (const register of one.writes) hold(wave.ready[register] ?? 0, "result");
      if (isUnit) {
        if (freeAt(one.unit) > now) hold(Math.ceil(freeAt(one.unit)), "unit");
        else if (issued.has(one.unit) && until <= now) hold(now + 1, "unit");
      }
      if (until > now) { stuck(wave, now, why, one.at); soonest = Math.min(soonest, until); continue; }

      // Issue it.
      moved = true;
      stuck(wave, now);
      const step = wave.step, on = ones(wave.low[step]) + (lanes === 64 ? ones(wave.high[step]) : 0);
      wave.times[step] = now;
      wave.back[step] = now + 1;
      if (isUnit) {
        issued.add(one.unit);
        const size = lanes * (one.words ?? 1) * 4;
        let takes = 1;
        if (one.unit === "valu") {
          takes = one.matrix ? CHIP.matrixBusy : (one.trans ? 4 : 1) * wide;
          for (const register of one.writes) wave.ready[register] = wave.back[step] = now + (one.matrix ? CHIP.matrixWait : takes + 4);
          for (const register of one.writes) wave.toMemory[register] = now + takes + TO_MEMORY - 1, wave.toScalar[register] = now + TO_SCALAR;
          here.valu = now + takes;
          vector.push({ from: now, to: now + takes, wave: wave.id, step, at: one.at, on: one.matrix ? lanes : on });
        } else if (one.unit === "salu") {
          for (const register of one.writes) { wave.ready[register] = now + 1; wave.toMemory[register] = 0; wave.toScalar[register] = 0; }
          if (code[wave.steps[step + 1]]?.unit === "smem") for (const register of one.writes) wave.toScalar[register] = now + FROM_SCALAR;
          here.salu = now + 1;
        } else if (one.unit === "smem") {
          wave.lgkm.push((wave.back[step] = now + CHIP.smemWait - FROM_SCALAR - 1));
          home.smem = now + 1;
        } else if (one.unit === "lds") {
          takes = size / LDS_CYCLE;
          wave.lgkm.push((wave.back[step] = Math.ceil(now + CHIP.ldsWait - CHAIN + takes - 1)));
          home.lds = Math.max(now, home.lds) + takes;
        } else {
          takes = size / LOAD_CYCLE;
          home.vmem = Math.max(now, home.vmem) + takes;
          let leave = now;
          const moves = wave.bytes ? wave.bytes[step] : on * (one.words ?? 1) * 4;
          if (level === "DRAM" && !(keep && one.store)) { leave = Math.max(now, memory); memory = leave + moves / dramCycle; bytes += moves; }
          const back = (wave.back[step] = Math.round(leave + (one.load ? CHIP.wait[level] - CHAIN : STORED)));
          wave.vector = now + AFTER_LOAD;
          if (one.store) wave.stored = Math.max(wave.stored, back);
          if (one.load) wave.vm.push(back);
          if (moves) flights.push({ from: now, to: back, bytes: moves, store: one.store, wave: wave.id });
          last = Math.max(last, Math.ceil(memory));
        }
        busy[one.unit] += takes;
      }
      say(wave, now, now + 1, isUnit ? one.unit : "issue", one.at);
      wave.next = now + (one.branch && wave.steps[step + 1] !== one.at + 1 ? JUMP : /exec/.test(one.op + one.rest.split(",")[0]) && one.unit === "salu" && !one.branch ? FROM_SCALAR : 1);
      say(wave, now + 1, wave.next, "result", one.at);
      wave.arrived = -1;
      if (++wave.step >= wave.steps.length) {
        wave.end = Math.max(now + 1, wave.stored);
        say(wave, now + 1, wave.end, "store", one.at);
        ++finished;
        last = Math.max(last, wave.end);
        here.waves.splice(here.waves.indexOf(wave), 1);
        if (!--alive[wave.group]) { const mates = waves.slice(wave.group * perGroup, (wave.group + 1) * perGroup); leaving.push({ at: Math.max(...mates.map((other) => other.end)) + refill, cu: home, group: wave.group }); leaving.sort((a, b) => a.at - b.at); }
      } else soonest = Math.min(soonest, wave.next);
    }
    // Look again after a cycle if anything moved, because a unit or a barrier may have opened.
    here.wake = moved && here.waves.length ? now + 1 : soonest;
  };

  for (let now = 0; finished < waves.length && now < 5e6; ) {
    place(now);
    for (const one of places) if (one.wake <= now) work(one, now);
    let next = Infinity;
    if (placed < groups) next = Math.min(launch > now ? launch : Infinity, leaving[0]?.at ?? Infinity);
    for (const one of places) next = Math.min(next, one.wake);
    if (next === Infinity) break;
    now = Math.max(next, now + 1);
  }
  return { waves, vector, flights, cycles: last, busy, bytes, placing, perGroup, perSimd, groups, lanes, simds, level, plan };
}

/** Where the lane-cycles went, how full each unit was, and the same over time in `BUCKETS` pieces. */
export function measure(run, threads) {
  const { cycles, lanes, simds } = run, all = 32 * simds * cycles, step = cycles / BUCKETS;
  const lost = { working: 0, off: 0, absent: 0, narrow: 0 };
  const over = { working: new Float64Array(BUCKETS), waves: new Float64Array(BUCKETS) };
  const spread = (list, from, to, amount) => { // `amount` a cycle between two times, as an average for each bucket
    for (let i = Math.floor(from / step); i < BUCKETS && i * step < to; ++i) list[i] += (amount * (Math.min(to, (i + 1) * step) - Math.max(from, i * step))) / step;
  };
  for (const { from, to, wave, on, at } of run.vector) {
    const here = Math.min(lanes, threads - run.waves[wave].inGroup * lanes), matrix = to - from === CHIP.matrixBusy;
    const room = 32 * (to - from), used = matrix ? room : on, wide = matrix ? room : lanes;
    lost.working += used; lost.absent += matrix ? 0 : lanes - here; lost.off += matrix ? 0 : here - on; lost.narrow += room - wide;
    spread(over.working, from, to, used / (to - from));
  }
  for (const { start, end } of run.waves) spread(over.waves, start, end, 1);
  const share = Object.fromEntries(Object.entries(lost).map(([name, value]) => [name, value / all]));
  share.idle = 1 - share.working - share.off - share.absent - share.narrow;
  const reasons = {};
  let life = 0;
  for (const wave of run.waves) { life += wave.end - wave.start; for (const { from, to, kind } of wave.parts) reasons[kind] = (reasons[kind] ?? 0) + to - from; }
  for (const kind in reasons) reasons[kind] /= life;
  return { share, over, reasons, life, full: {
    valu: run.busy.valu / (cycles * simds), vmem: run.busy.vmem / ((cycles * simds) / 2), lds: run.busy.lds / ((cycles * simds) / 2), dram: run.bytes / (cycles * DRAM_CYCLE),
    slots: life / (cycles * simds * CHIP.slots), launch: run.placing / cycles,
  } };
}

/** The last of the sorted `list` that begins at or before `time`, by its `key`. */
export function latest(list, time, key) {
  let low = 0, high = list.length;
  while (low < high) { const middle = (low + high) >> 1; if (list[middle][key] <= time) low = middle + 1; else high = middle; }
  return list[low - 1];
}
/** What a wave is doing at a time, or nothing. */
export const during = (wave, time) => { const part = latest(wave.parts, time, "from"); return part && time < part.to ? part : undefined; };
/** The step a wave has issued last at a time, -1 before the first. */
export function stepAt(wave, time) {
  let low = 0, high = wave.times.length;
  while (low < high) { const middle = (low + high) >> 1; if (wave.times[middle] <= time) low = middle + 1; else high = middle; }
  return low - 1;
}

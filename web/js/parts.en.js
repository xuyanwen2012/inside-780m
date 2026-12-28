// What the page says about each part of the chip. Where the numbers come from: SOURCES.md. Same shape as parts.zh.js.
export const PARTS = {
  chip: {
    name: "The whole GPU", like: "Comparable to 6 NVIDIA SMs",
    facts: [["768", "lanes, up to that many threads compute in a cycle"], ["384", "waves of 32 threads can be on it at once"], ["2.8 GHz", "clock under steady load"]],
    text: "Your threads run in bundles of 32, called waves, one thread to a lane. A GPU does not shorten the wait of one thread. It keeps many threads around and fills the wait with work from others. Every block here serves that idea.",
    tip: "Click any block to zoom in. If words like lane and wave are new to you, start here: ", go: ["basics", "Basics"],
  },
  front: {
    name: "Command processor and dispatcher", like: "Like a CPU's instruction fetch plus the OS scheduler",
    facts: [["1 + 4", "queues: 1 for graphics and compute, 4 for compute only. All share the same 6 WGPs"], ["Whole", "a workgroup waits in line until there is room for all its waves"]],
    text: "The command processor reads what to do: the commands that the driver wrote, such as dispatching 512 workgroups. The dispatcher decides where: it places the workgroups one by one on a WGP with room. From then on the SIMDs do the work.",
    tip: "Every dispatch costs time here before anything is computed. With many tiny ones, the SIMDs are done quickly and then wait for the next. Merge them if you can.",
  },
  wgp: {
    name: "WGP", like: "Workgroup processor. Comparable to one NVIDIA SM",
    facts: [["2", "CUs, 4 SIMDs in total"], ["128 KiB", "of shared memory for all 4 SIMDs"], ["64", "wave slots"]],
    text: "A pair of CUs. The hardware could spread a workgroup over both, but our driver keeps each workgroup on one CU. So the 128 KiB are really two halves, and a group can use only one of them.",
    tip: "There are 6 WGPs. If the number of workgroups is not a multiple of what fits at once, some WGPs are empty in the last round.",
  },
  cu: {
    name: "CU", like: "Compute unit. Half an SM",
    facts: [["2", "SIMDs"], ["32 KiB", "L0 cache of its own"], ["32", "banks of shared memory"]],
    text: "Two SIMDs share one load/store unit, one L0 cache and 64 KiB of shared memory. All waves of a workgroup live on the same CU, which is why they can exchange data.",
    tip: "When waves of the same CU read neighbouring data, only the first has to fetch it from outside.",
  },
  simd: {
    name: "SIMD", like: "One vector unit with its registers. Comparable to a sub-core of an SM",
    facts: [["32", "lanes run one instruction together"], ["16", "waves take turns on it"], ["1024", "vector registers, 128 KiB"]],
    text: "This is where the arithmetic happens. In each cycle one of its 16 waves may issue a vector instruction, while others issue a scalar instruction or a load. When a wave waits for data, another computes.",
    tip: "The more registers a wave uses, the fewer waves fit: 16 waves with up to 64 registers, 8 with 128, only 4 with 208.",
  },
  slots: {
    name: "Wave slots", like: "Like CPU hyper-threading, but 16 ways",
    facts: [["16", "for each SIMD"], ["0", "cycles to switch between waves"]],
    text: "Each slot holds a wave that has not finished, with its program counter and registers kept on the chip. Nothing has to be saved, so switching to another wave is free.",
    tip: "See it: under Change the run, allow only 1 wave on each SIMD, then 16, and watch the lanes light up. ", go: ["execute/poly", "Run poly"],
  },
  lanes: {
    name: "Vector unit", like: "32 CUDA cores",
    facts: [["32", "lanes"], ["5", "cycles until the next instruction can use the result"], ["34", "cycles for a matrix multiply"]],
    text: "One instruction, and 32 lanes each work on their own data. Lanes whose if is false are switched off, but still take up the time.",
    tip: "A wave of 64 threads usually has to pass through here twice.",
  },
  lds: {
    name: "Shared memory (LDS)", like: "CUDA shared memory",
    facts: [["2 × 64 KiB", "per WGP, one half for each CU"], ["About 50", "cycles for a read"], ["4.1 TB/s", "whole GPU reading, measured"]],
    text: "Storage that the program manages itself, so there are no misses. GLSL shared variables live here.",
    tip: "It is split into banks, a new one every 4 bytes. If the addresses of 32 lanes differ by multiples of 128 bytes, they all queue at one bank and wait 31 cycles longer.",
  },
  L0: {
    name: "L0 cache", like: "NVIDIA's L1",
    facts: [["32 KiB", "per CU"], ["98", "cycles for a read"], ["128 bytes", "per line"]],
    text: "The first place a vector load looks. GPU caches mainly save bandwidth, they do not remove the wait: even a hit takes 98 cycles.",
    tip: "The L0 caches of different CUs do not see each other. Data written by another workgroup is only guaranteed to be visible after a barrier.",
  },
  GL1: {
    name: "GL1 cache", like: "NVIDIA has no such level",
    facts: [["256 KiB", "shared by 3 WGPs"], ["152", "cycles for a read"], ["Read only", "writes go straight to L2"]],
    text: "Sits between L0 and L2 and absorbs some of the repeated reads before they reach L2.",
    tip: "Each half of the GPU has its own, so data used by both halves is kept twice.",
  },
  L2: {
    name: "L2 cache", like: "Last-level cache of the whole GPU",
    facts: [["2 MiB", "shared by the whole GPU"], ["242", "cycles for a read"], ["4", "slices of 512 KiB"]],
    text: "Beyond it there is only DRAM. This integrated GPU has no Infinity Cache like the discrete cards. Here all WGPs see the same value.",
    tip: "RADV, our driver: for a buffer barrier it writes back and invalidates the entire L2. Reading 1 MiB afterwards takes 25 µs. For an image with an image barrier it takes only 1.3 µs, but such a barrier does not cover buffers.",
  },
  dram: {
    name: "DRAM", like: "The VRAM of a discrete card, but shared with the CPU",
    facts: [["86.5 GB/s", "best measured, 89.6 in theory"], ["553", "cycles for a read, about 0.2 µs"], ["4", "channels"]],
    text: "DDR5-5600, 128 bits wide, shared with the CPU. This is the scarcest resource of the 780M.",
    tip: "With the matrix units at full speed, every byte read from DRAM has to feed about 190 operations, or they wait for memory.",
  },
  cpu: {
    name: "CPU", like: "The Ryzen 9 7940HS on the same chip",
    facts: [["Same", "memory modules"], ["60 W", "power limit shared by both"]],
    text: "CPU and GPU compete for the same memory bandwidth and power. Keep the CPU idle while measuring the GPU, or every run gives a different result.",
    tip: "Data does not have to be copied over PCIe. That is the advantage of an integrated GPU.",
  },
};

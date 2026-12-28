// What the page says about each part of the chip. Where the numbers come from: SOURCES.md. Same shape as parts.zh.js.
export const PARTS = {
  chip: {
    name: "The whole GPU", like: "Comparable to 6 NVIDIA SMs",
    facts: [["768", "lanes. In each cycle up to 768 threads compute"], ["12,288", "threads can be on it at once, as 384 waves of 32"], ["2.8 GHz", "clock while it is kept busy"]],
    text: "A read from memory takes hundreds of cycles, and a GPU does not make that shorter. Instead it keeps far more threads than it can compute at once. While some wait for data, others use the lanes. The threads travel in bundles of 32, called waves.",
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
    facts: [["2", "CUs with 2 SIMDs each"], ["2 × 64 KiB", "shared memory, one half for each CU"], ["64", "places for waves, 16 on each SIMD"]],
    text: "The block that the GPU is made of: it is copied 6 times. Each has its own SIMDs and shared memory, so the WGPs work independently. A workgroup runs on one of them from beginning to end, and with our driver even on one of its two CUs.",
    tip: "Since a workgroup stays on one CU, it cannot use more than 64 KiB of shared memory, although the WGP has 128.",
  },
  cu: {
    name: "CU", like: "Compute unit. Half an SM",
    facts: [["2", "SIMDs that do the arithmetic"], ["64 KiB", "shared memory for the workgroups on this CU"], ["32 KiB", "L0 cache for reads from buffers and images"]],
    text: "Two SIMDs and what they share: the unit that sends loads and stores, the L0 cache and the shared memory. All waves of a workgroup are on the same CU. That is why they can pass data to each other through shared memory.",
    tip: "The two SIMDs also share the unit for loads and stores. If all waves send loads all the time, they queue there, even when the data is in L0.",
  },
  simd: {
    name: "SIMD", like: "One vector unit with its registers. Comparable to a sub-core of an SM",
    facts: [["16", "waves can be on it at once"], ["1", "of them gets the vector unit in each cycle"], ["1024", "vector registers for all its waves, 128 KiB"]],
    text: "This is where the arithmetic happens. In each cycle the SIMD looks for a wave whose next vector instruction is ready, and runs it for all 32 lanes. In the same cycle, other waves can issue a load or a scalar instruction. A wave stays on its SIMD until it ends.",
    tip: "All waves share the 1024 registers. With up to 64 registers per wave there is room for 16 waves, with 128 for 8, with 208 only for 4. Fewer waves means fewer that can fill the waits.",
  },
  slots: {
    name: "Wave slots", like: "Like CPU hyper-threading, but 16 ways",
    facts: [["16", "slots on each SIMD, one wave in each"], ["0", "cycles lost when another wave takes over"]],
    text: "A wave gets a slot when it starts and keeps it until it ends, also while it waits. The slot remembers how far the wave has come, and its registers stay on the chip. When a CPU switches threads, it has to save the registers first. Here nothing is saved, the SIMD just picks another slot.",
    tip: "See it: under Change the run, allow only 1 wave on each SIMD, then 16, and watch the lanes light up. ", go: ["execute/poly", "Run “Much arithmetic”"],
  },
  lanes: {
    name: "Vector unit", like: "32 CUDA cores",
    facts: [["32", "lanes, one for each thread of the wave"], ["5", "cycles until the wave can use the result of a multiply-add"], ["34", "cycles that one 16 × 16 × 16 matrix multiply keeps the unit busy"]],
    text: "One instruction makes all 32 lanes do the same operation, each on the numbers of its own thread. The lanes cannot go different ways. If only some threads take an if, the wave still walks through it, with the other lanes switched off.",
    tip: "A lane that is switched off costs as much time as one that computes. So put threads that take the same path into the same wave where you can.",
  },
  lds: {
    name: "Shared memory (LDS)", like: "CUDA shared memory",
    facts: [["64 KiB", "for each CU, 2 × 64 KiB on a WGP"], ["About 50", "cycles until a read is back"], ["4.1 TB/s", "measured with all CUs reading together"]],
    text: "Fast memory for the threads of one workgroup. In GLSL you declare it with the word shared. It is not a cache: nothing gets there by itself, the shader copies it in, and it is gone when the workgroup ends.",
    tip: "It has 32 banks for each CU, and each bank serves one lane per cycle. Neighbouring numbers lie in different banks. But if lane i reads box[32 * i], all 32 lanes hit the same bank and are served one after the other.",
  },
  L0: {
    name: "L0 cache", like: "NVIDIA's L1",
    facts: [["32 KiB", "for each CU"], ["98", "cycles until a read is back, if the data is here"], ["128 bytes", "in a line: a miss always brings a whole line, 32 floats"]],
    text: "The first place where a read from a buffer or an image looks. Even when the data is here, the wave waits 98 cycles, far longer than for a hit in a CPU's L1. The main gain is another one: data found here uses none of the bandwidth of the caches behind it.",
    tip: "Each CU has its own L0, and they do not know of each other. If another workgroup wrote the data, you need a barrier to be sure that you do not read an old copy.",
  },
  GL1: {
    name: "GL1 cache", like: "NVIDIA has no such level",
    facts: [["256 KiB", "shared by 3 WGPs, half of the GPU"], ["152", "cycles until a read is back from here"], ["Read only", "writes go straight on to L2"]],
    text: "The GPU has two halves with 3 WGPs each, and each half has a GL1. If the WGPs of a half read the same data, for example the same weights, L2 is usually asked only once and GL1 serves the rest.",
    tip: "There is nothing to set here. Data that both halves read is simply kept twice.",
  },
  L2: {
    name: "L2 cache", like: "The last cache before DRAM",
    facts: [["2 MiB", "shared by the whole GPU"], ["242", "cycles until a read is back from here"], ["4 × 512 KiB", "slices, one for each memory channel"]],
    text: "The only cache that all 6 WGPs share. What one WGP has written to L2, the others can read here without going to DRAM. Larger graphics cards have another cache behind it, the Infinity Cache. The 780M has none.",
    tip: "If a dispatch reads what the one before wrote, a barrier goes between them. For a buffer barrier our driver, RADV, writes back and empties the entire L2, and reading 1 MiB afterwards takes 25 µs. With data in an image and an image barrier it takes 1.3 µs.",
  },
  dram: {
    name: "DRAM", like: "The VRAM of a discrete card, but shared with the CPU",
    facts: [["86.5 GB/s", "best measured, 89.6 in theory"], ["553", "cycles until a read is back, about 0.2 µs"], ["4", "memory channels, a new one every 256 bytes"]],
    text: "The ordinary DDR5-5600 of the computer. The 780M has no memory of its own. A discrete card has its own and much faster one, so on the 780M it is often the bandwidth that decides how fast a shader can be.",
    tip: "At full speed the matrix units do about 190 operations in the time in which DRAM delivers one byte. A matrix shader that does fewer with each byte waits for memory. Read less, or use what you have read more often.",
  },
  cpu: {
    name: "CPU", like: "The Ryzen 9 7940HS on the same chip",
    facts: [["The same", "memory modules and bandwidth as the GPU"], ["60 W", "power limit for both together"]],
    text: "CPU and GPU are on one chip and share memory and power. The advantage: they can work on the same data, without copying it over PCIe. The price: what one of them uses, the other does not have.",
    tip: "When you measure the GPU, keep the CPU idle. Otherwise it takes a part of the bandwidth that differs from run to run.",
  },
};

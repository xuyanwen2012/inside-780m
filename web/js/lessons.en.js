// The words about each example shader. Same shape as lessons.zh.js.
export const WORDS = {
  axpy: {
    title: "axpy: the simplest one",
    see: "Two loads, one multiply-add, one store. Only one instruction computes, the rest moves data.",
    quiz: { ask: "All data comes from DRAM. If you go from 4 waves to 16, does the vector unit get busy?", options: ["Yes, more than half the time", "Hardly"], right: 1,
      why: "Memory bandwidth is the limit. However many waves there are, data arrives at 86.5 GB/s. Try the slider in the Execute step." },
  },
  poly: {
    title: "poly: load once, compute 64 times",
    see: "The loop runs 16 times with 4 multiply-adds each, and each one needs the result of the one before.",
    quiz: { ask: "The data is in L2. With only 1 wave, how busy is the vector unit?", options: ["About 10 %", "About 50 %", "Nearly 100 %"], right: 0,
      why: "A multiply-add needs 5 cycles to deliver, and the next one has to wait. Other waves can fill these gaps, so more waves keep it busier." },
  },
  chase: {
    title: "chase: each load tells where to load next",
    see: "The machine code has 4 s_waitcnt vmcnt(0). Every load stops the wave for a full round trip.",
    quiz: { ask: "The data is in L2, 242 cycles away. How long do 4 loads take?", options: ["About 250 cycles", "About 1000 cycles"], right: 1,
      why: "The next address is inside the data that the last load brings back, so it cannot be sent early. The trips happen one after another." },
  },
  together: {
    title: "together: also 4 loads, but sent at once",
    see: "Four buffer_load go out back to back and share a single wait.",
    quiz: { ask: "The data is in L2 and there is 1 wave. How much faster than chase is it?", options: ["Not at all", "1.3×", "More than 3×"], right: 2,
      why: "The same number of loads, but 1 round trip instead of 4. On the real GPU with 1024 groups it is only 1.8× faster (16 µs against 28 µs), because other waves already fill part of the wait." },
  },
  share: {
    title: "share: shared memory and a barrier",
    see: "Write to shared memory, wait at s_barrier until the whole group has arrived, then read what the neighbours wrote.",
    see64: "A wave of 64 is the whole workgroup, so there is nobody to wait for. The compiler dropped the shared memory and the barrier, and lets lanes exchange data directly with ds_bpermute and v_permlane64.",
    quiz: { ask: "64 threads per group, 32 threads per wave. How many waves does the barrier wait for?", options: ["1", "2", "Those of all workgroups"], right: 1,
      why: "barrier() only covers its own workgroup, which has 2 waves here. Across workgroups you need a pipeline barrier in the application." },
  },
  branch: {
    title: "branch: both if and else are executed",
    see: "v_cmpx switches off the lanes that fail the condition, the wave runs the if side, then swaps lanes and runs the else side.",
    quiz: { ask: "Half the threads of a wave take the if, half the else. How long does it take?", options: ["As long as the longer side", "Both sides added up"], right: 1,
      why: "A wave issues one instruction at a time, so the two sides run one after the other. Lanes that are switched off do nothing, but still take the time." },
  },
  matmul: {
    title: "matmul: 4096 multiply-adds in one instruction",
    see: "The cooperative matrix becomes one v_wmma instruction, surrounded by many more loads and stores.",
    quiz: { ask: "What matters most to keep the matrix unit busy?", options: ["Load once, multiply many times", "Add more loads"], right: 0,
      why: "This example does 4 loads and 8 stores for a single multiply. Real kernels keep data in registers and shared memory and reuse it." },
  },
};

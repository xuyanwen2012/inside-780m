// The words about each example shader. Same shape as lessons.zh.js.
export const WORDS = {
  axpy: {
    name: "Simplest",
    title: "The simplest one",
    see: "Each thread computes y[i] = a × x[i] + y[i]. A group of 64 threads runs as two waves of 32. Each wave does two loads, one multiply-add and one store for all its threads at once.",
    see64: "Each thread computes y[i] = a × x[i] + y[i]. A group of 64 threads runs as one wave of 64, which does two loads, one multiply-add and one store for all of them at once.",
  },
  poly: {
    name: "Much arithmetic",
    title: "Load once, compute 64 times",
    see: "The loop runs 16 times with 4 multiply-adds each, and each one needs the result of the one before.",
  },
  chase: {
    name: "Always waiting",
    title: "Each load tells where to load next",
    see: "The machine code has 4 s_waitcnt vmcnt(0). Every load stops the wave for a full round trip.",
  },
  together: {
    name: "Loads sent together",
    title: "Also 4 loads, but sent at once",
    see: "Four buffer_load go out back to back so that their waits overlap: together they take about as long as one.",
  },
  share: {
    name: "Shared memory",
    title: "Shared memory and a barrier",
    see: "Write to shared memory, wait at s_barrier until the whole group has arrived, then read what the neighbours wrote.",
    see64: "A wave of 64 is the whole workgroup, so there is nobody to wait for. The compiler dropped the shared memory and the barrier, and lets lanes exchange data directly with ds_bpermute and v_permlane64.",
  },
  branch: {
    name: "Branch",
    title: "Both if and else are executed",
    see: "v_cmpx switches off the lanes that fail the condition, the wave runs the if side, then swaps lanes and runs the else side.",
  },
  matmul: {
    name: "Matrix multiply",
    title: "4096 multiply-adds in one instruction",
    see: "The cooperative matrix becomes one v_wmma instruction, surrounded by many more loads and stores.",
  },
  odd: {
    name: "Empty lanes",
    title: "48 threads do not fill the lanes",
    see: "The code is axpy, only the group has 48 threads. It takes 2 waves of 32, and the second one has 16 lanes without a thread. They cost the same time as working lanes.",
    see64: "A single wave of 64 carries the 48 threads, and 16 of its lanes have none.",
  },
  escape: {
    name: "Loops of different length",
    title: "Every lane leaves the loop when it is done",
    see: "Each thread computes one pixel of a Mandelbrot set. Lanes that are done switch off, but the wave goes round until its slowest lane is done. Watch the lanes go out in the Run step.",
  },
};

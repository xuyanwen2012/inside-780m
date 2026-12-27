// The example shaders: what each one is there to teach.
export const LESSONS = {
  axpy: {
    title: "axpy：最简单的一个", params: { level: "DRAM", waves: 4 },
    see: "两次读、一次乘加、一次写。算的部分只有一条指令，其余都在搬数据。",
    quiz: { ask: "数据都在内存里时，把波次从 4 个加到 16 个，向量单元会忙起来吗？", options: ["会，忙到一半以上", "几乎不会"], right: 1,
      why: "瓶颈是内存带宽。波次再多，数据也只能按 86.5 GB/s 送来。到“执行”那一步拖动滑块看看。" },
  },
  poly: {
    title: "poly：读一次，算 64 次", params: { level: "L2", waves: 8 },
    see: "循环 16 圈，每圈 4 条乘加，每条都要用上一条的结果。",
    quiz: { ask: "数据在 L2。只放 1 个波次，向量单元大约忙多少时间？", options: ["约 10 %", "约 50 %", "接近 100 %"], right: 0,
      why: "一条乘加要 5 个周期才出结果，下一条只能等。别的波次可以填满这些空当，所以波次越多越忙。" },
  },
  chase: {
    title: "chase：读到了才知道下一次读哪里", params: { level: "L2", waves: 1 },
    see: "机器码里有 4 个 s_waitcnt vmcnt(0)，每次读取都要停下来等一趟。",
    quiz: { ask: "数据在 L2，一趟 242 个周期。4 次读取要等多久？", options: ["约 250 个周期", "约 1000 个周期"], right: 1,
      why: "地址在上一次读回来的数据里，没法提前发出，只能一趟一趟等。" },
  },
  together: {
    title: "together：同样读 4 次，一起发", params: { level: "L2", waves: 1 },
    see: "4 条 buffer_load 连着发出去，只等一趟。",
    quiz: { ask: "数据在 L2，只有 1 个波次。和 chase 相比，它大约快几倍？", options: ["一样快", "快 1.3 倍", "快 3 倍多"], right: 2,
      why: "读取的次数一样，等待的趟数从 4 变成 1。真机上派发 1024 组时只快 1.8 倍（28 µs 对 16 µs），因为别的波次已经填上了一部分等待。" },
  },
  share: {
    title: "share：共享内存和 barrier", params: { level: "L2", waves: 4 },
    see: "先把数据写进共享内存，再用 s_barrier 等全组到齐，然后读邻居写的值。",
    see64: "一个 64 宽的波次正好是整个工作组，不用等别人。所以编译器去掉了共享内存和 barrier，改用 ds_bpermute 和 v_permlane64 在通道之间直接交换数据。",
    quiz: { ask: "每组 64 个线程，一个波次 32 个线程。barrier 要等几个波次？", options: ["1 个", "2 个", "所有工作组"], right: 1,
      why: "barrier() 只管同一个工作组，这里是 2 个波次。跨工作组要用驱动里的 pipeline barrier。" },
  },
  branch: {
    title: "branch：if 和 else 都要走", params: { level: "L0", waves: 2 },
    see: "v_cmpx 关掉不满足条件的通道，走完 if，再换另一边走 else。",
    quiz: { ask: "一个波次里一半线程走 if，一半走 else。时间是多少？", options: ["两边取长的", "两边相加"], right: 1,
      why: "一个波次一次只能发一条指令，所以两边依次走。关掉的通道空着，也占时间。" },
  },
  matmul: {
    title: "matmul：一条指令算 4096 次乘加", params: { level: "L2", waves: 8 },
    see: "cooperative matrix 编译成一条 v_wmma 指令，前后的读写比它自己多得多。",
    quiz: { ask: "想让矩阵乘单元一直忙，最该做什么？", options: ["读一次数据，多做几次矩阵乘", "多加几次读取"], right: 0,
      why: "这个例子读 4 次、写 8 次，才乘 1 次。真实的核会把数据留在寄存器和共享内存里反复用。" },
  },
};

export const START_GLSL = `#version 460
layout(local_size_x = 64) in;
layout(binding = 0) readonly buffer X { float x[]; };
layout(binding = 1) buffer Y { float y[]; };

void main() {
  uint i = gl_GlobalInvocationID.x;
  y[i] = x[i] * x[i];
}
`;

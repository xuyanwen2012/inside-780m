// The words about each example shader. Same shape as lessons.en.js.
export const WORDS = {
  axpy: {
    title: "axpy：最简单的一个",
    see: "两次读、一次乘加、一次写。算的部分只有一条指令，其余都在搬数据。",
  },
  poly: {
    title: "poly：读一次，算 64 次",
    see: "循环 16 圈，每圈 4 条乘加，每条都要用上一条的结果。",
  },
  chase: {
    title: "chase：读到了才知道下一次读哪里",
    see: "机器码里有 4 个 s_waitcnt vmcnt(0)，每次读取都要停下来等一趟。",
  },
  together: {
    title: "together：同样读 4 次，一起发",
    see: "4 条 buffer_load 连着发出去，只等一趟。",
  },
  share: {
    title: "share：共享内存和 barrier",
    see: "先把数据写进共享内存，再用 s_barrier 等全组到齐，然后读邻居写的值。",
    see64: "一个 64 宽的波次正好是整个工作组，不用等别人。所以编译器去掉了共享内存和 barrier，改用 ds_bpermute 和 v_permlane64 在通道之间直接交换数据。",
  },
  branch: {
    title: "branch：if 和 else 都要走",
    see: "v_cmpx 关掉不满足条件的通道，走完 if，再换另一边走 else。",
  },
  matmul: {
    title: "matmul：一条指令算 4096 次乘加",
    see: "cooperative matrix 编译成一条 v_wmma 指令，前后的读写比它自己多得多。",
  },
};

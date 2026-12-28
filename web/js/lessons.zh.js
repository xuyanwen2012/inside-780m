// The words about each example shader. Same shape as lessons.en.js.
export const WORDS = {
  axpy: {
    name: "最简单的",
    title: "最简单的一个",
    see: "每个线程算 y[i] = a × x[i] + y[i]。一组 64 个线程，分成两个 32 宽的波次。每个波次为它的所有线程一起做两次读、一次乘加、一次写。",
    see64: "每个线程算 y[i] = a × x[i] + y[i]。一组 64 个线程，正好是一个 64 宽的波次，它为所有线程一起做两次读、一次乘加、一次写。",
  },
  poly: {
    name: "算得多",
    title: "读一次，算 64 次",
    see: "循环 16 圈，每圈 4 条乘加，每条都要用上一条的结果。",
  },
  chase: {
    name: "一直在等",
    title: "读到了才知道下一次读哪里",
    see: "机器码里有 4 个 s_waitcnt vmcnt(0)，每次读取都要停下来等一趟。",
  },
  together: {
    name: "一起读",
    title: "同样读 4 次，一起发",
    see: "4 条 buffer_load 连着发出去，等待叠在一起，总共只相当于等一趟。",
  },
  share: {
    name: "共享内存",
    title: "共享内存和 barrier",
    see: "先把数据写进共享内存，再用 s_barrier 等全组到齐，然后读邻居写的值。",
    see64: "一个 64 宽的波次正好是整个工作组，不用等别人。所以编译器去掉了共享内存和 barrier，改用 ds_bpermute 和 v_permlane64 在通道之间直接交换数据。",
  },
  branch: {
    name: "分支",
    title: "if 和 else 都要走",
    see: "v_cmpx 关掉不满足条件的通道，走完 if，再换另一边走 else。",
  },
  matmul: {
    name: "矩阵乘",
    title: "一条指令算 4096 次乘加",
    see: "cooperative matrix 编译成一条 v_wmma 指令，前后的读写比它自己多得多。",
  },
  odd: {
    name: "通道坐不满",
    title: "48 个线程坐不满通道",
    see: "代码就是 axpy，只是每组有 48 个线程。要两个 32 宽的波次，第二个波次有 16 条通道没有线程。它们和在算的通道花一样多的时间。",
    see64: "一个 64 宽的波次装下 48 个线程，还有 16 条通道没有线程。",
  },
  escape: {
    name: "循环长短不一",
    title: "每条通道算完就离开循环",
    see: "每个线程算 Mandelbrot 图的一个像素。算完的通道就关掉，但整个波次要一直转到最慢的那条通道算完。到“运行”那一步，看通道一条一条灭掉。",
  },
};

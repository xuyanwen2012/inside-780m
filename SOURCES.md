# 数据出处

没有写明仓库的路径都在 radeon-780m 里，那是一个没有公开的仓库。其中的工具和教程公开在 [radeon-780m-tools](https://github.com/xuyanwen2012/radeon-780m-tools)。

| 数据 | 出处 |
|---|---|
| WGP、SIMD、波次位、寄存器、共享内存、缓存大小 | `docs/hardware.md` |
| 等待：L0 98、GL1 152、L2 242、内存 553 个周期；标量 42；共享内存 50 | `docs/hardware.md`，`records/2026-12-24-780m-latency` |
| 向量指令 5 个周期；矩阵乘等 35、占用 34 个周期 | `docs/rdna3.md`，由 `tools/gpu-counters/cycles.py` 测出 |
| 内存最多读 86.5 GB/s | igpu-roofline 的 2026-09-26 那次测量的 `report/TUNING.md`，每次读 16 字节。radeon-780m 的 `docs/performance.md` 写的是 85 |
| 内存通道由地址第 8、9 位决定 | `records/2026-12-24-780m-memory-channels` |
| Llama 3.2 1B 的 counter | `records/2026-12-23-780m-counters/results/llama-1b/counters.csv` |
| 矩阵乘峰值 16.1 T/s | Mesa 26.3.3 上的实测，比纸面推算的 16.2 T/s（`docs/performance.md`）略低 |
| 速查里的指令和代价 | `docs/rdna3.md`、`docs/spirv-isa.md`；乘加、矩阵乘和内存是实测，其余是 LLVM 的模型 |
| 例子的机器码 | Mesa 26.3.3 的 RADV，编译给 780M。别的版本可能不同：25.2.8 编译的 `share` 多读一次共享内存 |
| axpy 和 share 的 counter | 2026-12-27 在 780M 上用 `tests/jobs/*.json` 和 `capture.py --counters` 抓取，938 MHz |
| 9 个例子的真机时间（`web/data/timed.js`） | 2026-12-27 在 780M 上测的中位数，Mesa 26.3.3，2799 MHz，512 和 1024 个工作组 |
| 派发规则：工作组待在一个 CU 里、轮流分给 6 个 WGP、每个周期放一个波次（单波次的组是 4 个）、位置 38 个周期后再用 | 从 200 多份已有的线程跟踪和下一行的录像里归纳出来的 |
| 9 个例子的线程跟踪（`web/data/traces/`），以及 `web/js/gpu.js` 开头那几个指令间隔 | 2026-12-27 在 780M 上用 `capture.py` 抓取，938 MHz，512 个工作组，波次宽 32，由 `server/recording.py` 转换。和跟踪比较时，模型让写入留在 L2：dispatch 之间的间隔随写入量变长（128 KiB 约 1950 个周期，512 KiB 约 4100），说明至少一部分写入在波次结束后才到内存 |
| branch 的机器码、时间和线程跟踪 | 都是用 `y[i + 1024]` 编译和录制的。它在 1024 个以上的线程时会让两个线程写同一个位置，所以 2026-12-28 改成 `y[i + 65536]`。`examples.js` 里的机器码只改了这一个常数（`0x1000` 变成 `0x40000`）；用 Mesa 25.2.8 编译前后两版，也只有这一处不同。时间和跟踪没有重录 |

`server/compile_only.cpp` 和 `shaders/matmul.comp` 也来自 radeon-780m。

# 数据出处

没有写明仓库的路径都在私有仓库 [radeon-780m](https://github.com/xuyanwen2012/radeon-780m) 里。

| 数据 | 出处 |
|---|---|
| WGP、SIMD、波次位、寄存器、共享内存、缓存大小 | `docs/hardware.md` |
| 等待：L0 98、GL1 152、L2 242、内存 553 个周期；标量 42；共享内存 50 | `docs/hardware.md`，`records/2026-12-24-780m-latency` |
| 向量指令 5 个周期；矩阵乘等 35、占用 34 个周期 | `docs/rdna3.md`，由 `tools/gpu-counters/cycles.py` 测出 |
| 内存最多读 86.5 GB/s | igpu-roofline 的 `results/fleet-fast-20260926/rocky-ryzen/780m/report/TUNING.md`，每次读 16 字节。radeon-780m 的 `docs/performance.md` 写的是 85 |
| 内存通道由地址第 8、9 位决定 | `records/2026-12-24-780m-memory-channels` |
| Llama 3.2 1B 的 counter | `records/2026-12-23-780m-counters/results/llama-1b/counters.csv` |
| 矩阵乘峰值 16.1 T/s | Mesa 26.3.3 上的实测，比纸面推算的 16.2 T/s（`docs/performance.md`）略低 |
| 例子的机器码 | Mesa 25.2.8 的 RADV，`RADV_FORCE_FAMILY=phoenix`。别的版本生成的机器码可能不同 |

`server/compile_only.cpp` 和 `shaders/matmul.comp` 也来自 radeon-780m。

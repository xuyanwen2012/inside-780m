# 看懂 Radeon 780M

页面有英文和中文，右上角切换，默认英文。文字在 `web/js/*.en.js` 和 `*.zh.js`，题目在 `web/js/questions.js`，零散的写成 `t("English", "中文")`。

一个可以点的教学页面，讲清楚 Radeon 780M（RDNA3，`gfx1103`）里面有什么，以及一个计算着色器从源码到结果经过了什么。

| 页面 | 内容 |
|---|---|
| 芯片 | 整块 GPU 的结构图，点一块就放大：WGP、CU、SIMD、寄存器、共享内存、各级缓存。可以让五次读取同时出发，看谁先回来 |
| 跟一个 shader 走 | 写 → 编译 → 派发 → 执行 → 数一数。有 7 个例子，也可以自己写 GLSL |
| 做实验 | 内存通道、算力和内存的上限、时钟 |
| 速查 | 151 条 GLSL、SPIR-V 和 RDNA3，可以搜索，写明谁会变成谁，在哪个例子里能看到 |
| 测验 | 79 道题，每个选项都写了为什么对或者为什么错。同样的题也出现在各个部件、例子和步骤旁边。答案记在浏览器里，可以重做答错的 |

## 打开

```bash
server/serve.py                      # 页面和编译器
server/serve.py --gpu rocky-ryzen    # 还能在那台机器的 780M 上运行
```

然后打开 <http://localhost:7800>。编译需要 `glslc`、`spirv-dis`、`g++`、Vulkan 头文件和 Mesa 的 RADV 驱动，不需要 AMD 显卡。运行还需要 lavapipe。

第一次在真机上运行之前，把运行程序装过去（只编译，不使用 GPU）：

```bash
server/install_host.sh rocky-ryzen
```

## 在真机上运行时会发生什么

1. shader 先在 CPU 上跑一次。5 秒内不结束就拒绝，不送到 GPU。用了 cooperative matrix 的 shader 是例外，lavapipe 不能算 16×16×16 的尺寸：它们不能有循环，结果也不核对。
2. 那台机器去拿 gpu-lab 锁。锁被别人拿着就马上返回，不等待，也不打断。
3. 预热 0.3 秒，测 1 秒，返回时间、时钟和前 16 个结果，并和 CPU 的结果比较。

“数 counter” 用的是 gpu-guard 的 `capture.py --counters`，要先由人打开守护。启动服务时用 `--peer` 给出守护认识的这台电脑的地址，否则不能数。

`server/try_examples.py rocky-ryzen` 把 7 个例子各跑一次，并核对结果。

## 哪些是真的，哪些是模型

- 机器码是真的，由 RADV 为 780M 生成。
- 源码、SPIR-V 和机器码之间的连线来自驱动自己的调试信息（`server/origins.py`）。虚线是推断的：编译器自己加的等待、提示和复制，连到它们所服务的那条指令。
- 等待周期、带宽和 Llama 的 counter 是在 780M 上测的，出处见 [SOURCES.md](SOURCES.md)。
- **执行动画是模型**，不是硬件跟踪。它用真的机器码和测过的周期数推演一个 SIMD，假设所有数据都来自同一级缓存。

## 目录

| 目录 | 内容 |
|---|---|
| `web/` | 页面，没有依赖。`js/model.js` 是模型，`js/isa.js` 读机器码 |
| `shaders/` | 例子的 GLSL |
| `server/serve.py` | 本地服务，只接受本机访问 |
| `server/host.py` | 在有 780M 的机器上运行 |
| `server/build_examples.py` | 重新编译例子，生成 `web/data/examples.js` |
| `server/check_reference.py` | 实际编译一遍，核对速查里“谁会变成谁” |
| `server/build_recorded.py` | 从 radeon-780m 取出 Llama 的 counter，生成 `web/data/recorded.js` |

## 测试

```bash
node --test tests/*.test.mjs           # 模型和测量值对不对得上
python3 -m unittest tests/test_service.py   # 服务，用 CPU 代替 780M
```

# Inside the Radeon 780M

**<https://xuyanwen2012.github.io/inside-780m/>** · [中文说明](README.zh-CN.md)

An interactive explainer of an RDNA3 integrated GPU (`gfx1103`), for people who know how a CPU works. It shows the parts of the
chip, and follows a compute shader from GLSL to machine code and through every wave and lane. The page is in English and Chinese.

![The chip page: a map of the Radeon 780M with its WGPs, caches and memory channels](docs/screenshot.png)

| Page | What is there |
|---|---|
| Basics | 12 short sections for people new to GPUs: the two kinds of ALU, registers, EXEC, caches, shared memory. The CPU on the left, this GPU on the right, with a small figure to play with |
| The chip | A map of the whole GPU. Click a block to zoom in: WGP, CU, SIMD, registers, shared memory, caches |
| Follow a shader | 9 examples. First GLSL, SPIR-V and machine code side by side. Then the run: the whole GPU, and for each wave its code, registers and timeline |
| Experiments | How many workgroups fit at once, memory channels, the limits of compute and memory, clocks, counters of Llama |
| Reference | 26 terms and 165 entries of GLSL, SPIR-V and RDNA3, with search |
| Quiz | 87 questions. Every option says why it is right or wrong |

## Run it yourself

The page has no dependencies. The local server adds a compiler, so that you can write your own GLSL:

```bash
server/serve.py                      # the page and the compiler
server/serve.py --gpu my-780m        # can also run shaders on the 780M of that machine
```

Then open <http://localhost:7800>. Compiling needs `glslc`, `spirv-dis`, `g++`, the Vulkan headers and Mesa's RADV driver, but no
AMD GPU. Running also needs lavapipe.

Before the first run on a real GPU, copy the runner there. This only compiles and does not use the GPU:

```bash
server/install_host.sh my-780m
```

A shader first runs on the CPU, and is refused if it does not end within 5 seconds. Shaders with cooperative matrices are the
exception, because lavapipe cannot run them: they may not have loops, and their result is not checked. Runs on the GPU use our
lock, gpu-lab, and counters need our guard, gpu-guard. Neither is public. The [Chinese README](README.zh-CN.md) has the details.

## What is real and what is a model

- **The machine code is real.** RADV generated it for the 780M. The lines between source, SPIR-V and machine code come from the
  driver's debug information; dashed lines are inferred.
- **Values and lane states are real.** `web/js/emulate.js` executes the machine code, and its results match the GLSL. It says so
  when it does not know an instruction.
- **The time in a run is a model** (`web/js/gpu.js`), not a hardware trace. Against measured times, 6 of the 9 examples are
  within 7 %. The others are too fast: `branch` by 16 %, `escape` by 31 % and `chase` by 46 %.
- **The recordings are real.** Each example has one thread trace from a 780M at 938 MHz.
- Wait cycles, bandwidth and the counters of Llama were measured on a 780M. [SOURCES.md](SOURCES.md) says where each number comes
  from (in Chinese).

## Folders

| Folder | Content |
|---|---|
| `web/` | The page. A push to `main` publishes it |
| `shaders/` | GLSL of the examples |
| `server/` | The local server, and the scripts that build the data of the page |
| `tests/` | Tests |

## Tests

```bash
node --test tests/*.test.mjs                # does the model match the measurements
python3 -m unittest tests/test_service.py   # the server, with the CPU in place of a 780M
```

## License

[MIT](LICENSE). AMD and Radeon are trademarks of Advanced Micro Devices, Inc. This project is not affiliated with AMD.

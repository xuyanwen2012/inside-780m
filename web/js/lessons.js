// The example shaders: how each one starts in the Execute step, and the words about it.
import { t } from "./lang.js";
import { WORDS as EN } from "./lessons.en.js";
import { WORDS as ZH } from "./lessons.zh.js";

export const PARAMS = {
  axpy: { level: "DRAM", groups: 256 },
  poly: { level: "L2", groups: 512 },
  chase: { level: "L2", groups: 256 },
  together: { level: "L2", groups: 256 },
  share: { level: "L2", groups: 512 },
  branch: { level: "L0", groups: 256, pattern: "mixed" },
  matmul: { level: "L2", groups: 256 },
  odd: { level: "L2", groups: 256 },
  escape: { level: "L2", groups: 256 },
};
export const lesson = (name) => t(EN, ZH)[name];

export const START_GLSL = `#version 460
layout(local_size_x = 64) in;
layout(binding = 0) readonly buffer X { float x[]; };
layout(binding = 1) buffer Y { float y[]; };

void main() {
  uint i = gl_GlobalInvocationID.x;
  y[i] = x[i] * x[i];
}
`;

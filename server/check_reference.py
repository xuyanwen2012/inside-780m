#!/usr/bin/env python3
"""Checks web/js/entries.js with real compilations: does GLSL become this SPIR-V, and does that become this machine code?"""

import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from toolchain import translate

ROOT = Path(__file__).resolve().parent.parent
HEAD = """#version 460
#extension GL_KHR_shader_subgroup_arithmetic : require
#extension GL_KHR_shader_subgroup_shuffle : require
#extension GL_KHR_shader_subgroup_ballot : require
#extension GL_EXT_shader_explicit_arithmetic_types_float16 : require
layout(local_size_x = 64) in;
layout(binding = 0) readonly buffer X { float x[]; };
layout(binding = 1) coherent buffer Y { float y[]; };
layout(binding = 2) buffer Z { uint total; uint z[]; };
layout(push_constant) uniform P { float p; };
shared float box[64];
void main() {
  uint i = gl_GlobalInvocationID.x, j = gl_LocalInvocationID.x;
  float a = x[i], b = x[i + 64], c = x[i + 128];
  %s
}
"""
# GLSL entry -> statements that use it. The others are in one of the example shaders.
USES = {
    "gl_LocalInvocationID": "y[j] = a;",
    "gl_WorkGroupID": "y[gl_WorkGroupID.x] = a;",
    "gl_SubgroupInvocationID": "y[gl_SubgroupInvocationID] = a;",
    "coherent": "memoryBarrierBuffer(); barrier(); z[i] = uint(y[i + 7]);",
    "float16_t": "float16_t h = float16_t(a); y[i] = float(h * h * h);",
    "a + b, a * b": "y[i] = a * b; y[i + 9] = b + c;",
    "exp2, log2": "y[i] = exp2(a);",
    "1.0 / a": "y[i] = 1.0 / a;",
    "min, max": "y[i] = max(a, b);",
    "dot": "y[i] = dot(vec3(a, b, c), vec3(b, c, a));",
    "a & b, a << 2": "z[i] = (z[i] & 63u) << 2;",
    "unpackHalf2x16": "vec2 v = unpackHalf2x16(z[i]); y[i] = sqrt(v.x) * sqrt(v.y);",
    "c ? a : b": "y[i] = a > 1.0 ? b : c;",
    "memoryBarrierBuffer()": "y[i] = a; memoryBarrierBuffer(); barrier(); y[i + 1] = y[i + 2];",
    "atomicAdd": "z[i] = atomicAdd(total, z[i]);",
    "subgroupAdd": "y[i] = subgroupAdd(a);",
    "subgroupBroadcastFirst": "y[i] = subgroupBroadcastFirst(a);",
    "subgroupShuffle": "y[i] = subgroupShuffle(a, z[i]);",
    "a - b": "y[i] = a - b;",
    "integers": "z[i] = z[i] * z[i + 1] + 5u;",
}


def fits(name: str, text: str) -> bool:
    ending = r"[\w.]*" if name.endswith("*") else r"(_e32|_e64|_dpp)?"
    return re.search(rf"(?<!\w){re.escape(name.rstrip('*'))}{ending}(?!\w)", text) is not None


def main() -> None:
    code = "import(process.argv[1]).then((m) => console.log(JSON.stringify(m.ENTRIES)))"
    done = subprocess.run(["node", "-e", code, ROOT / "web/js/entries.js"], check=True, capture_output=True, text=True)
    entries = {form: [one for _, some in groups for one in some] for form, groups in json.loads(done.stdout).items()}
    sources = {name: HEAD % body for name, body in USES.items()}
    sources |= {path.stem: path.read_text() for path in (ROOT / "shaders").glob("*.comp")}
    with ThreadPoolExecutor(4) as pool:
        made = dict(zip(sources, pool.map(translate, sources.values())))
    wrong = []
    for name, _, _, _, becomes in entries["glsl"]:
        its = [made[name]] if name in USES else list(made.values())
        wrong += [f"{name}: no {one}" for one in becomes if not any(fits(one, shader["spirv"]) for shader in its)]
    linked = set()  # (line of SPIR-V, machine instruction) of all shaders, as the driver links them
    for shader in made.values():
        spirv = [line for line in shader["spirv"].splitlines() if line.strip()]
        asm = [line.strip() for line in shader["isa"].splitlines() if line.startswith("\t")]
        linked |= {(spirv[number], text) for text, one in zip(asm, shader["origins"]) for number in one["from"]}
        linked |= {("OpReturn", "s_endpgm"), *((op, text) for op in ("OpMemoryBarrier", "OpGroupNonUniformFAdd") for text in asm if op in shader["spirv"])}
    for name, _, _, _, becomes in entries["spirv"]:
        wrong += [f"{name}: no {one}" for one in becomes if not any(fits(name, a) and fits(one, b) for a, b in linked)]
    print(len(made), "shaders,", sum(len(one[4]) for form in ("glsl", "spirv") for one in entries[form]), "links checked")
    sys.exit("\n".join(wrong) or None)


if __name__ == "__main__":
    main()

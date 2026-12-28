"""From GLSL to the machine code of the Radeon 780M. Needs no GPU: Mesa's compiler is told that it has one."""

from __future__ import annotations

import os
import re
import subprocess
import tempfile
from pathlib import Path

import origins

HERE = Path(__file__).resolve().parent
BUILD = Path(os.environ.get("INSIDE780M_BUILD", Path.home() / ".cache/inside-780m"))
STATS = {
    "VGPRs": "vgprs",
    "LDS size": "lds",
    "Scratch size": "scratch",
    "Instructions": "instructions",
    "Code size": "code",
    "Spilled VGPRs": "spilled",
}


class ToolError(Exception):
    """Something that the person who wrote the shader should read, in English and in Chinese."""

    def __init__(self, english: str, chinese: str = "") -> None:
        super().__init__(english)
        self.chinese = chinese or english


def driver() -> Path:
    """The newest RADV: one built for profiling if there is any, else that of the system."""
    if chosen := os.environ.get("INSIDE780M_ICD"):
        return Path(chosen)
    own = sorted((Path.home() / "tools").glob("mesa-*/share/vulkan/icd.d/radeon_icd*.json"))
    system = sorted(Path("/usr/share/vulkan/icd.d").glob("radeon_icd*.json"))
    if not own + system:
        raise ToolError("There is no RADV driver here (radeon_icd.json)", "没有找到 RADV 驱动（radeon_icd.json）")
    return (own or system)[-1]


def build(name: str) -> Path:
    """The program made of server/NAME.cpp, compiled again if the source is newer."""
    source, program = HERE / f"{name}.cpp", BUILD / name
    if not program.exists() or program.stat().st_mtime < source.stat().st_mtime:
        BUILD.mkdir(parents=True, exist_ok=True)
        subprocess.run(["g++", "-std=c++20", "-O2", "-Wall", "-o", program, source, "-l:libvulkan.so.1"], check=True, timeout=120)
    return program


def bare(glsl: str) -> str:
    """The source as the compiler reads it: lines joined at a backslash, and without comments."""
    joined = re.sub(r"\\[ \t]*(\r\n|\n|\r)", "", glsl)
    return re.sub(r"//[^\n\r]*|/\*.*?\*/", " ", joined, flags=re.DOTALL)


def spirv(glsl: str, folder: Path, debug: bool = False) -> Path:
    """With `debug`, the same code that also says which line of GLSL it comes from."""
    source, code = folder / "shader.comp", folder / ("debug.spv" if debug else "shader.spv")
    source.write_text(glsl)
    # No #include: it could read any file of this machine.
    if re.search(r"#\s*include", bare(glsl)):
        raise ToolError("#include does not work here", "这里不能用 #include")
    done = subprocess.run(
        ["glslc", "--target-env=vulkan1.3", "-O", *["-g"][: int(debug)], source, "-o", code], capture_output=True, text=True, timeout=20
    )
    if done.returncode:
        raise ToolError(done.stderr.replace(str(source), "shader.comp").strip())
    return code


def reflect(glsl: str, folder: Path) -> dict:
    """Workgroup size, storage buffers and push constants, read from SPIR-V that still has its names.

    Not with spirv-cross: older versions do not know cooperative matrices.
    """
    code = folder / "named.spv"
    source = folder / "shader.comp"
    subprocess.run(["glslc", "--target-env=vulkan1.3", "-O0", source, "-o", code], check=True, capture_output=True, timeout=20)
    text = disassembled(code)
    size = re.search(r"OpExecutionMode %\S+ LocalSize (\d+) (\d+) (\d+)", text)
    if not size:
        raise ToolError(
            "Write the size of the workgroup as numbers, not as specialization constants",
            "每组的线程数要直接写成数字，不能用 specialization constant",
        )
    names = dict(re.findall(r'OpName (%\S+) "(.*?)"', text))
    members = {(type_, int(at)): name for type_, at, name in re.findall(r'OpMemberName (%\S+) (\d+) "(.*?)"', text)}
    binding = dict(re.findall(r"OpDecorate (%\S+) Binding (\d+)", text))
    descriptor_set = dict(re.findall(r"OpDecorate (%\S+) DescriptorSet (\d+)", text))
    pointers = {one: (where, to) for one, where, to in re.findall(r"(%\S+) = OpTypePointer (\w+) (%\S+)", text)}
    structs = {one: inside.split() for one, inside in re.findall(r"(%\S+) = OpTypeStruct(.*)", text)}
    arrays = dict(re.findall(r"(%\S+) = OpType(?:Runtime)?Array (%\S+)", text))
    scalars = {one: {"Float": "float", "Int": "uint"}[kind] for one, kind in re.findall(r"(%\S+) = OpType(Float|Int) ", text)}
    scalars |= {one: scalars[of] + n for one, of, n in re.findall(r"(%\S+) = OpTypeVector (%\S+) (\d)", text) if of in scalars}
    buffers, push = [], []
    for variable, pointer, where in re.findall(r"(%\S+) = OpVariable (%\S+) (\w+)", text):
        to = pointers[pointer][1]
        if where == "PushConstant":
            push = [{"name": members.get((to, at), "?"), "type": scalars.get(one, "?")} for at, one in enumerate(structs[to])]
        elif where == "StorageBuffer":
            if descriptor_set.get(variable, "0") != "0" or to not in structs:
                raise ToolError(
                    "Storage buffers have to be in set = 0 and cannot be arrays of buffers",
                    "storage buffer 要放在 set = 0，而且不能是数组",
                )
            last = structs[to][-1]
            name = names.get(variable) or members.get((to, len(structs[to]) - 1), "?")
            buffers.append(
                {"binding": int(binding[variable]), "name": name, "type": scalars.get(arrays.get(last, last), "?")}
            )
        elif where in ("Uniform", "UniformConstant"):
            raise ToolError(
                "Only storage buffers and push constants work here, no images and no uniform buffers",
                "目前只支持 storage buffer 和 push constant，不支持图像和 uniform buffer",
            )
    return {
        "local": [int(one) for one in size.groups()],
        "buffers": sorted(buffers, key=lambda one: one["binding"]),
        "push": push,
        "matrix": "OpCapability CooperativeMatrixKHR" in text,
        "loops": "OpLoopMerge" in text,
    }


def disassembled(code: Path) -> str:
    return subprocess.run(
        ["spirv-dis", "--no-color", "--no-header", code], check=True, capture_output=True, text=True, timeout=20
    ).stdout


def compiler_output(code: Path, lanes: int, bindings: list[int], more: dict) -> str:
    """What the driver prints while it compiles the shader. `more`: environment variables."""
    icd = driver()
    shim = icd.parents[3] / "lib64/libamdgpu_noop_drm_shim.so"
    env = {name: value for name, value in os.environ.items() if not name.startswith(("RADV_", "VK_", "ACO_"))} | {
        "VK_DRIVER_FILES": str(icd),
        # A Mesa built with the DRM shim pretends to have the device, any other one can be told so.
        **({"LD_PRELOAD": str(shim), "AMDGPU_GPU_ID": "phoenix"} if shim.exists() else {"RADV_FORCE_FAMILY": "phoenix"}),
        "MESA_SHADER_CACHE_DISABLE": "true",
        **more,
    }
    names = ",".join(f"0.{binding}.7.1" for binding in bindings) or "-"
    done = subprocess.run(
        [build("compile_only"), code, str(lanes), names, "-"], env=env, capture_output=True, text=True, timeout=60
    )
    text = done.stderr + done.stdout
    if done.returncode or "disasm:" not in text:
        raise ToolError("The driver made no machine code:\n" + text[-1500:], "驱动没有编译出机器码：\n" + text[-1500:])
    return text


def machine_code(text: str) -> tuple[str, dict, str]:
    """The disassembly, the statistics and the version of the driver."""
    lines = text.split("disasm:", 1)[1].split("*** SHADER STATS ***")[0].splitlines()
    isa = [line.split(";")[0].rstrip() for line in lines if re.match(r"\s+[a-z]|BB\d+:", line)]
    stats = {short: int(re.search(rf"^{name}: (\d+)", text, re.MULTILINE)[1]) for name, short in STATS.items()}
    version = re.search(r"driver: (.*)", text)
    return "\n".join(isa), stats, version[1] if version else ""


def translate(glsl: str, lanes: int = 32) -> dict:
    """All forms of a shader, and which part of one comes from which part of the other (see origins.py)."""
    with tempfile.TemporaryDirectory() as folder:
        code = spirv(glsl, Path(folder))
        about = reflect(glsl, Path(folder))
        bindings = [one["binding"] for one in about["buffers"]]
        text = disassembled(code)
        output = compiler_output(code, lanes, bindings, {"RADV_DEBUG": "cs,ir,asm,shaderstats"})
        isa, stats, version = machine_code(output)
        named = spirv(glsl, Path(folder), debug=True)
        marked = compiler_output(named, lanes, bindings, origins.MARKED)
        links = origins.links(glsl, text, named.read_bytes(), isa, output, marked)
    return {"glsl": glsl, "lanes": lanes, "spirv": text, "isa": isa, "stats": stats, "driver": version, **links, **about}

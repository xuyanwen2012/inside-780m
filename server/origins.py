"""Which line of GLSL and which SPIR-V instruction each machine instruction comes from.

RADV can print its last form before the machine code (ACO's IR) with the SPIR-V instruction that each part comes from.
But the scheduler of the compiler moves instructions away from these marks, so the marks are read from a second run without
the scheduler, and that run makes other machine code. Both runs give the same number (%12) to the same value, which leads from the marks to the real code.
"""

from __future__ import annotations

import re
import struct
from dataclasses import dataclass
from difflib import SequenceMatcher

MARKED = {"RADV_DEBUG": "cs,ir,asm,nirdebuginfo", "ACO_DEBUG": "nosched"}  # for a shader compiled with glslc -g

MARK = re.compile(r"\s*//\s*(?:0x([0-9a-f]+)\s)?.*:\d+:\d+\s*$")
OP_LINE = 8
# OpSource, OpSourceExtension, OpName, OpMemberName, OpString, OpLine, OpNoLine, OpModuleProcessed: gone without -g.
ONLY_DEBUG = {3, 4, 5, 6, 7, OP_LINE, 317, 330}
OLD_NAMES = [("dwordx16", "b512"), ("dwordx8", "b256"), ("dwordx4", "b128"), ("dwordx3", "b96"), ("dwordx2", "b64"),
             ("dword", "b32"), ("ds_write", "ds_store"), ("ds_read", "ds_load"), ("andn2", "and_not1"), ("_nc_", "_")]  # fmt: skip


@dataclass
class Step:
    """An instruction of the IR."""

    op: str
    ids: tuple[str, ...]  # the values that it makes, or those that it uses if it makes none
    registers: frozenset[str]
    mark: int | None  # position of the SPIR-V instruction in the file

    @property
    def key(self) -> tuple:
        return self.op, self.ids


def spirv_lines(code: bytes) -> tuple[dict[int, int], list[int]]:
    """For SPIR-V with debug information: position in the file -> number of the instruction, and the GLSL line of every
    instruction (0: none). Instructions that only exist for debugging are not counted."""
    words = struct.unpack(f"<{len(code) // 4}I", code)
    numbers, lines, at, line = {}, [], 5, 0
    while at < len(words):
        op, size = words[at] & 0xFFFF, words[at] >> 16
        if op == OP_LINE:
            line = words[at + 2]
        elif op not in ONLY_DEBUG:
            numbers[4 * at] = len(lines)
            lines.append(line)
            if op in (248, 249, 250, 253, 56):  # a label, a branch, a return, the end of a function: the next one is new
                line = 0
        at += size
    return numbers, lines


def registers(text: str) -> frozenset[str]:
    found = set()
    for kind, one, first, last in re.findall(r"\b([vs])(?:(\d+)\b|\[(\d+)(?:[-:](\d+))?\])", text):
        start = int(one or first)
        found |= {f"{kind}{i}" for i in range(start, int(last or start) + 1)}
    return frozenset(found)


def steps(text: str) -> list[Step]:
    """The IR that ACO prints after it has given out the registers."""
    found, mark = [], None
    for line in text.split("After RA:", 1)[1].split("disasm:", 1)[0].splitlines():
        if here := MARK.match(line):
            mark = int(here[1], 16) if here[1] else None
        elif line.startswith("\t"):
            made, equal, used = line.strip().partition(" = ")
            if not equal:
                made, used = "", made
            op = used.split()[0]
            values = re.sub(r"\b[vs]\d+: ", " ", f"{made} {used[len(op):]}")
            found.append(Step(op, tuple(re.findall(r"%\d+", made or used)), registers(values), mark))
    return found


def modern(op: str) -> str:
    """One name for what the IR and the disassembler call differently."""
    for old, new in OLD_NAMES:
        op = op.replace(old, new)
    return re.sub(r"_e(32|64)$", "", op).replace("v_dual_", "v_").replace("v_cmpx_", "v_cmp_")


def alike(asm: str, step: Step) -> float:
    """How well a machine instruction fits a step of the IR. 0: not at all."""
    op, _, rest = asm.partition(" ")
    if step.op.startswith("p_"):
        return 2.0 if (op, step.op) == ("s_barrier", "p_barrier") else 0.0
    mine, its = registers(rest), step.registers
    if op.split("_")[0] != step.op.split("_")[0] or not mine & its:
        return 0.0
    name = SequenceMatcher(None, modern(op), modern(step.op)).ratio()
    overlap = len(mine & its) / len(mine | its)
    return name + overlap if name >= 0.75 and overlap >= 0.5 else 0.0


def links(glsl: str, spirv: str, code: bytes, isa: str, scheduled: str, unscheduled: str) -> dict:
    """lines:   the line of GLSL that every SPIR-V instruction comes from, 0 for none
    origins: for every machine instruction {"from": numbers of its SPIR-V instructions, "sure": the driver says so. If
             not, the compiler added it for the sake of these instructions}

    `code` is the shader with debug information, `spirv` the text of the one without it.
    """
    numbers, lines = spirv_lines(code)
    written = [line for line in spirv.splitlines() if line.strip()]
    if len(written) != len(lines):
        return {"lines": [], "origins": []}
    for number, line in declared(glsl, written).items():
        lines[number] = line
    marks = {step.key: step.mark for step in steps(unscheduled) if step.mark is not None}
    todo = [step for step in steps(scheduled) if step.key in marks]
    asm = [line.strip() for line in isa.splitlines() if line.startswith("\t")]
    found: list[dict] = []
    for text in asm:
        its = []
        for half in text.split(" :: "):
            best = max(todo, key=lambda step: alike(half, step), default=None)  # the first one of equals
            if best and alike(half, best):
                todo.remove(best)
                if (number := numbers.get(marks[best.key])) is not None:
                    its.append(number)
        found.append({"from": sorted(set(its)), "sure": bool(its)})
    whole = [one if one["from"] else {"from": helps(at, asm, found, written), "sure": False} for at, one in enumerate(found)]
    return {"lines": lines, "origins": whole}


def declared(glsl: str, spirv: list[str]) -> dict[int, int]:
    """Number of the SPIR-V instruction -> GLSL line for the declarations, for which glslc writes no line."""
    found: dict[int, int] = {}
    for at, line in enumerate(glsl.splitlines(), 1):
        patterns = []
        if here := re.search(r"\bbinding\s*=\s*(\d+)", line):
            names = [one[1] for text in spirv if (one := re.search(rf"OpDecorate (%\S+) Binding {here[1]}$", text))]
            patterns = [rf"^\s*{re.escape(name)} = OpVariable|OpDecorate {re.escape(name)} " for name in names]
        elif "local_size_" in line:
            patterns = [r"OpExecutionMode .* LocalSize "]
        elif "push_constant" in line:
            patterns = [r"= OpVariable .* PushConstant$"]
        elif re.match(r"\s*shared\b", line):
            patterns = [r"= OpVariable .* Workgroup$"]
        elif "GL_KHR_cooperative_matrix" in line:
            patterns = [r"OpCapability CooperativeMatrix", r"OpExtension .*cooperative_matrix"]
        found |= {number: at for pattern in patterns for number, text in enumerate(spirv) if re.search(pattern, text)}
    return found


def helps(at: int, asm: list[str], found: list[dict], spirv: list[str]) -> list[int]:
    """For an instruction that the compiler added: those of the instruction that it is there for."""
    op, _, rest = asm[at].partition(" ")
    known = [i for i, one in enumerate(found) if one["from"]]
    after, before = [i for i in known if i > at], [i for i in known if i < at]
    if op == "s_endpgm":
        return [number for number, line in enumerate(spirv) if line.strip() == "OpReturn"]
    if op in ("s_sendmsg", "s_nop"):
        return []
    # Leaving a loop: lanes that met the condition are collected and switched off. A mask of -1 has nothing to do with a branch.
    leaves = ("saveexec" in op or "wrexec" in op) and not rest.endswith("-1") or op.startswith("s_or_b") and "vcc" in rest.partition(",")[2]
    if "branch" in op or "exec" in rest.split(",")[0] or leaves:  # the branch that uses the last comparison
        compared = [i for i in before if "cmp" in asm[i]]
        if not compared:
            return []
        its = found[compared[-1]]["from"]
        names = [spirv[number].split(" = ")[0].strip() for number in its]
        branches = [i for i, line in enumerate(spirv) for name in names if f"OpBranchConditional {name} " in line]
        return branches or its
    if not op.startswith(("s_wait", "s_delay", "s_clause")):  # for the first one that reads the result
        target = registers(rest.split(",")[0])
        after = [i for i in after if target & registers(asm[i].split(",", 1)[-1])] or after
    return found[after[0]]["from"] if after else []

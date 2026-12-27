#!/usr/bin/env python3
"""Turns a thread trace of the 780M (.rgp) into the data that the page plays: where and when every wave ran.

    recording.py FILE.rgp OUT.js [--dispatch N] [--lanes 32] [--clock 938] [--detail 48] [--tools ~/Desktop/radeon-780m/tools/gpu-counters]

Reading and decoding is done by rgp_report.py in --tools, and by AMD's trace decoder. The result:

    lanes, clock_mhz, cycles                     of the dispatch; every time below is in cycles from its first wave
    waves   [start, end, wgp, simd, slot]        wgp 0 to 2 are in the first shader array, 3 to 5 in the second
    detail  {wgp, simd, waves: [{wave, parts, steps}]}
        A trace records instructions on one SIMD only. wave: index into waves.
        parts   [from, to, state]                issuing, waiting, stalled or idle
        steps   [cycle, instruction]             when it was issued, and its number in the shader as Mesa prints it,
                                         from 0: equal instructions in a row count once

Without --dispatch it takes the dispatch with the most waves. A trace knows neither the workgroup of a wave nor which
lanes were on. The times hold for the clock of the capture. A trace of a few µs tells the clock only roughly, and short
code may not show how many lanes it is for: --clock and --lanes give what is known.
"""

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from itertools import accumulate, pairwise
from pathlib import Path

ARRAYS = 128  # the decoder numbers the WGPs of the second shader array from here
TOOLS = Path.home() / "Desktop/radeon-780m/tools/gpu-counters"
WAVE32 = re.compile(r"\b(vcc_lo|exec_lo)\b|saveexec_b32")
WAVE64 = re.compile(r"\b(vcc|exec)\b|saveexec_b64")


def lived(records) -> dict[int, list[tuple[int, ...]]]:
    """Per dispatch the waves as start, end, cu, simd, slot, in the order of their start."""
    running, found = {}, defaultdict(list)
    for event in records.occupancy:
        slot = event.cu, event.simd, event.wave_id
        if event.start:
            running[slot] = event
        elif begun := running.pop(slot, None):
            found[begun.dispatch_id].append((begun.time, event.time, *slot))
    return {dispatch: sorted(waves) for dispatch, waves in found.items()}


def lanes_of(texts: list[str]) -> int | None:
    narrow, wide = (sum(bool(kind.search(text)) for text in texts) for kind in (WAVE32, WAVE64))
    return None if narrow == wide else 32 if narrow > wide else 64


def parts_of(wave, origin: int, states: dict[int, str]) -> list[list]:
    """The timeline of a wave. Neighbours in the same state are joined."""
    parts, now = [], wave.begin_time - origin
    for piece in wave.timeline:
        state, until = states.get(piece.type, "idle"), now + piece.duration
        if parts and parts[-1][2] == state:
            parts[-1][1] = until
        elif piece.duration:
            parts.append([now, until, state])
        now = until
    return parts


def recording(report, trace: bytes, wanted: int | None, most: int) -> dict:
    capture = report.read(trace)
    isa = report.Isa(capture, "gfx1103")
    decoded = [(records, lived(records)) for records in report.decode(capture, isa, report.DECODER)]
    choice = [(len(waves), records, dispatch, waves) for records, every in decoded for dispatch, waves in every.items() if wanted in (None, dispatch)]
    if not choice:
        sys.exit("no such dispatch in this trace")
    _, records, number, waves = max(choice, key=lambda one: one[0])
    about = next(one for one in records.dispatches if one.dispatch_id == number)
    shader = isa.shader.get(about.entry_point.address)
    if shader is None:
        sys.exit("the trace does not hold the code of this dispatch")
    code = sorted(address for address, index in isa.shader.items() if index == shader)
    # Mesa prints equal instructions in a row, such as three s_nop, only once, and the page numbers them as printed.
    printed = accumulate((isa.at[one] != isa.at[before] for before, one in pairwise(code)), initial=0)
    place = dict(zip(code, printed, strict=True))
    ticks, origin = records.realtime, waves[0][0]
    clock = (ticks[-1].shader_clock - ticks[0].shader_clock) / (ticks[-1].realtime_clock - ticks[0].realtime_clock)

    ours = [wave for wave in records.waves if wave.instructions and wave.instructions[0].pc.address in place]
    # A detailed wave does not name its shader array. The start of the wave tells which one it is.
    begun = {(cu, simd, slot, start): at for at, (start, _, cu, simd, slot) in enumerate(waves)}
    arrays = Counter(array for wave in ours for array in (0, ARRAYS) if (wave.cu + array, wave.simd, wave.wave_id, wave.begin_time) in begun)
    array = arrays.most_common(1)[0][0] if arrays else 0
    known = [(at, wave) for wave in ours if (at := begun.get((wave.cu + array, wave.simd, wave.wave_id, wave.begin_time))) is not None]
    known.sort(key=lambda one: one[0])

    def wgp(cu: int) -> int:
        return cu % ARRAYS + 3 * (cu // ARRAYS)

    result = {
        "lanes": lanes_of([isa.at[address][0] for address in code]),
        "clock_mhz": round(clock * 100),
        "cycles": max(end for _, end, *_ in waves) - origin,
        "waves": [[start - origin, end - origin, wgp(cu), simd, slot] for start, end, cu, simd, slot in waves],
    }
    if known:
        first = known[0][1]
        result["detail"] = {
            "wgp": wgp(first.cu + array),
            "simd": first.simd,
            "waves": [
                {
                    "wave": at,
                    "parts": parts_of(wave, origin, report.STATES),
                    "steps": [[one.time + one.stall - origin, place[one.pc.address]] for one in wave.instructions if one.pc.address in place],
                }
                for at, wave in known[:most]
            ],
        }
    print(f"dispatch {number}: {len(waves)} waves, {len(known)} of them recorded in detail", file=sys.stderr)
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("rgp", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--dispatch", type=int)
    parser.add_argument("--lanes", type=int, choices=(32, 64), help="if the code does not show it")
    parser.add_argument("--clock", type=int, metavar="MHZ", help="that was held during the capture")
    parser.add_argument("--detail", type=int, default=48, metavar="N", help="keep the first N waves in detail")
    parser.add_argument("--tools", type=Path, default=TOOLS)
    args = parser.parse_args()
    sys.path.insert(0, str(args.tools))
    import rgp_report  # ty: ignore[unresolved-import]

    result = recording(rgp_report, args.rgp.read_bytes(), args.dispatch, args.detail)
    result["lanes"] = result["lanes"] or args.lanes or sys.exit("give --lanes: the code does not show it")
    result["clock_mhz"] = args.clock or result["clock_mhz"]
    args.out.write_text(f"export default {json.dumps(result, separators=(',', ':'))};\n")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Picks real dispatches of Llama 3.2 1B out of the counters recorded in radeon-780m: web/data/recorded.js.

    build_recorded.py ~/Desktop/radeon-780m
"""

import csv
import json
import sys
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).resolve().parent.parent
TABLE = "records/2026-12-23-780m-counters/results/llama-1b/counters.csv"
# start of the shader's name, workgroups, title, matrix instructions of one dispatch (from the shape: m x n x k / 4096)
WANTED = [
    ("sarc_linear_q4gsw", "64,16,1", {"en": "4-bit linear layer, 2048 → 8192", "zh": "4 位线性层，2048 → 8192"}, 2048 * 8192 * 2048 // 4096),
    ("sarc_sdpa_attn_weights_softmax", "1,2048,32", {"en": "Softmax of the attention", "zh": "attention 的 softmax"}, 0),
    ("view_texture", "256,256,1", {"en": "Reshaping a tensor (view)", "zh": "改变张量的形状（view）"}, 0),
    ("binary_mul", "256,256,1", {"en": "Multiplying two tensors element by element", "zh": "两个张量逐个相乘"}, 0),
]


def main() -> None:
    with (Path(sys.argv[1]) / TABLE).open(newline="") as file:
        rows = list(csv.DictReader(file))
    found = []
    for start, groups, title, matrix in WANTED:
        same = [row for row in rows if row["shader"].startswith(start) and f"{row['x']},{row['y']},{row['z']}" == groups]
        value = {name: mean(float(row[name]) for row in same) for name in list(same[0])[6:]}
        found.append(
            {
                "title": title,
                "groups": groups.replace(",", " × "),
                "count": len(same),
                "matrix": matrix,
                "cycles": round(value["GPU active cycles"]),
                "waves": round(value["Waves"]),
                "valu": round(value["VALU Instructions"]),
                "salu": round(value["SALU Instructions"]),
                "lds": round(value["LDS Instructions"]),
                "load": round(value["VMEM Load Instructions"]),
                "store": round(value["VMEM Store Instructions"]),
                "valuBusy": round(value["VALU Busy (%)"], 1),
                "read": round(value["VRAM read size (bytes)"]),
                "write": round(value["VRAM write size (bytes)"]),
                "hit": [round(value[f"{level} cache hit ratio (%)"], 1) for level in ("L0", "L1", "L2")],
            }
        )
    (ROOT / "web/data/recorded.js").write_text(
        "// Made by server/build_recorded.py. Do not edit.\n"
        "// Radeon 780M, 938 MHz, Mesa 26.3.3, 2026-12-23, see SOURCES.md\n"
        f"export const RECORDED = {json.dumps(found, ensure_ascii=False, indent=1)};\n"
    )


if __name__ == "__main__":
    main()

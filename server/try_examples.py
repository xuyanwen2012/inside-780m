#!/usr/bin/env python3
"""Runs every example once on the real GPU and prints what came back, one line of JSON each.

    try_examples.py rocky-ryzen    or: try_examples.py local

Takes the gpu-lab lock for each run, like the service, and stops at the first refusal or failure.
"""

import json
import struct
import sys
import time

from serve import ROOT, work
from toolchain import ToolError

# Row 0 of the first matrix times each column of the second, both filled with 0, 1/4 ... 2 again and again.
PRODUCT = [sum(k % 9 * ((16 * j + k) % 9) for k in range(16)) / 16 for j in range(16)]


def main() -> None:
    for source in sorted((ROOT / "shaders").glob("*.comp")):
        start = time.monotonic()
        try:
            result = work("run", {"glsl": source.read_text(), "lanes": 32, "groups": 1024}, sys.argv[1], "")
        except ToolError as problem:
            sys.exit(f"{source.stem}: {problem}")
        buffers = result.pop("buffers")
        if source.stem == "matmul":  # the CPU cannot do it, but the product of what the runner puts in is known
            found = [struct.unpack("f", struct.pack("I", word))[0] for word in buffers[2]["words"]]
            result["matches"] = found == PRODUCT
        print(json.dumps({"shader": source.stem, "seconds": round(time.monotonic() - start, 1)} | result), flush=True)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Runs every example once on the real GPU and prints what came back, one line of JSON each.

    try_examples.py rocky-ryzen    or: try_examples.py local

Takes the gpu-lab lock for each run, like the service, and stops at the first refusal or failure.
"""

import json
import sys
import time

from serve import ROOT, work
from toolchain import ToolError


def main() -> None:
    for source in sorted((ROOT / "shaders").glob("*.comp")):
        start = time.monotonic()
        try:
            result = work("run", {"glsl": source.read_text(), "lanes": 32, "groups": 1024}, sys.argv[1], "")
        except ToolError as problem:
            sys.exit(f"{source.stem}: {problem}")
        result.pop("buffers")
        print(json.dumps({"shader": source.stem, "seconds": round(time.monotonic() - start, 1)} | result), flush=True)


if __name__ == "__main__":
    main()

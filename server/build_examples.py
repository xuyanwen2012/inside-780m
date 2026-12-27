#!/usr/bin/env python3
"""Compiles shaders/*.comp for the page, so that it also works without the service: web/data/examples.js."""

import json
from pathlib import Path

from toolchain import translate

ROOT = Path(__file__).resolve().parent.parent


def write(found: dict) -> None:
    rows = ",\n".join(f" {json.dumps(name)}: {json.dumps(forms, ensure_ascii=False)}" for name, forms in found.items())
    (ROOT / "web/data/examples.js").write_text(
        f"// Made by server/build_examples.py. Do not edit.\nexport const EXAMPLES = {{\n{rows}\n}};\n"
    )


def main() -> None:
    found = {}
    for source in sorted((ROOT / "shaders").glob("*.comp")):
        glsl = source.read_text()
        found[source.stem] = {str(lanes): translate(glsl, lanes) for lanes in (32, 64) if source.stem != "matmul" or lanes == 32}
    write(found)
    for name, forms in found.items():
        print(name, {lanes: form["stats"] for lanes, form in forms.items()}, forms["32"]["driver"])


if __name__ == "__main__":
    main()

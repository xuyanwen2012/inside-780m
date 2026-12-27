#!/usr/bin/env python3
"""Runs on the machine that has the Radeon 780M. Reads one job as JSON from stdin, prints the answer as JSON.

Every job holds the gpu-lab lock of this GPU. If somebody else holds it, the job is refused at once: nothing waits
in line here, and nothing of others is disturbed. Counters go through capture.py of gpu-guard, which takes the same
lock itself and refuses to work while the guard is not armed.
"""

import base64
import csv
import fcntl
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
LOCK = Path.home() / ".cache/gpu-lab/lock-00000000-c400-0000-0000-000000000000"  # as in capture.py
CAPTURE = Path("/usr/local/libexec/gpu-guard/capture.py")
MESA = Path.home() / "tools/mesa-26.3.3-profiling/share/vulkan/icd.d/radeon_icd.x86_64.json"

# Messages are in English and in Chinese.
BUSY = [
    "The 780M is in use by another task, which was not disturbed. Try again when it is done.",
    "780M 正在被别的任务使用。等它结束再试，这里没有打断它。",
]
NO_GUARD = [
    "The guard is not armed, so no counters can be read. Run sudo systemctl start gpu-guard on this machine, then try again.",
    "守护没有打开，所以不能数 counter。请在这台机器上运行 sudo systemctl start gpu-guard，再试一次。",
]


def answer(**what: object) -> None:
    print(json.dumps(what, ensure_ascii=False))
    sys.exit()


def last_lines(text: str) -> str:
    return "\n".join(text.strip().splitlines()[-6:])


def main() -> None:
    job = json.load(sys.stdin)
    with tempfile.TemporaryDirectory() as folder:
        code = Path(folder, "shader.spv")
        code.write_bytes(base64.b64decode(job["spirv"]))
        command = [os.environ.get("INSIDE780M_RUNNER", str(HERE / "runner")), str(code), *map(str, job["arguments"])]
        if job["what"] == "counters":
            if not CAPTURE.exists():
                answer(error=["There is no capture.py on this machine", "这台机器上没有 capture.py"])
            out = Path(folder, "out")
            peer = ["--peer", job["peer"]] if job.get("peer") else []
            done = subprocess.run(
                [CAPTURE, *peer, "--out", out, "--counters", "--", *command], capture_output=True, text=True, timeout=120
            )
            table = out / "counters.csv"
            if done.returncode or not table.exists():
                text = last_lines(done.stderr + done.stdout)
                if "gpu-lab lock" in text:
                    answer(error=BUSY)
                if "guard" in text:
                    answer(error=[one + "\n" + text for one in NO_GUARD])
                answer(error=[text])
            with table.open(newline="") as file:
                row = list(csv.DictReader(file))[0]
            skip = ("submission", "dispatch", "shader", "x", "y", "z")
            answer(counters={name: float(value) for name, value in row.items() if name not in skip and value != "nan"})
        LOCK.parent.mkdir(parents=True, exist_ok=True)
        with LOCK.open("a") as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                answer(error=BUSY)
            env = os.environ | ({"VK_DRIVER_FILES": str(MESA)} if MESA.exists() else {})
            done = subprocess.run(command, env=env, capture_output=True, text=True, timeout=60)
        if done.returncode:
            answer(error=[f"{one}\n{last_lines(done.stderr)}" for one in ("The run failed:", "运行失败：")])
        print(done.stdout)


if __name__ == "__main__":
    main()

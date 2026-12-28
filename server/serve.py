#!/usr/bin/env python3
"""The page together with a compiler and, if there is one, a real Radeon 780M.

    serve.py                      the page and the compiler
    serve.py --gpu rocky-ryzen    and runs shaders there, over ssh; see install_host.sh
    serve.py --gpu local          and runs shaders on this machine

Only this computer can reach it. Before a shader goes to the GPU it runs on the CPU with Mesa's lavapipe: one that never
ends is stopped there, where it does no harm, and its results are what the GPU's are compared with. Lavapipe has no
cooperative matrices of 16x16x16: shaders with them may not have loops, and nobody checks their results.
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import struct
import subprocess
import sys
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock

import toolchain
from toolchain import ToolError, translate

ROOT = Path(__file__).resolve().parent.parent
LARGEST = 256 * 2**20
WHY_NOT = {"en": "Start it with --gpu HOST to run shaders.", "zh": "启动时加上 --gpu 主机名 就能运行。"}
one_at_a_time = Lock()


def arguments(about: dict, lanes: int, groups: int, seconds: float) -> list[str]:
    """What the runner needs to know: their size and what to put in.

    There is room for 4 numbers for each thread, or 8 if they are not whole numbers. A shader with cooperative matrices
    gets 16-bit floats in its uvec buffers: that is how such shaders usually load their matrices.
    """
    threads = groups * about["local"][0] * about["local"][1] * about["local"][2]
    buffers = []
    for one in about["buffers"]:
        size = 4 * int(one["type"][-1]) if one["type"][-1:] in "234" and one["type"] else 4
        packed = about["matrix"] and one["type"].startswith("uint") and size > 4
        kind = "f" if one["type"].startswith("float") else "h" if packed else "u" if one["type"] == "uint" else "z"
        bytes_ = min(LARGEST, max(2**20, (8 if kind == "f" else 4) * threads * size))
        buffers.append(f"{one['binding']}.{bytes_}.{kind}")
    push = ["2.0" if one["type"].startswith("float") else "2" for one in about["push"]]
    return [str(lanes), f"{groups},1,1", ",".join(buffers) or "-", ",".join(push) or "-", str(seconds)]


def on_the_cpu(code: Path, args: list[str]) -> dict:
    found = sorted(Path("/usr/share/vulkan/icd.d").glob("lvp_icd*.json"))
    if not found:
        raise ToolError(
            "Lavapipe is missing (lvp_icd.json). Without it nobody can check on the CPU that the shader ends, so it was not"
            " sent to the GPU.",
            "缺少 lavapipe（lvp_icd.json）。没有它就不能先在 CPU 上确认 shader 会结束，所以不送到 GPU。",
        )
    env = {name: value for name, value in os.environ.items() if not name.startswith(("RADV_", "VK_"))}
    try:
        done = subprocess.run(
            [toolchain.build("runner"), code, *args[:-1], "0"],
            env=env | {"VK_DRIVER_FILES": str(found[0])},
            capture_output=True, text=True, timeout=10,
        )
        endless = "vkWaitForFences" in done.stderr  # the runner itself waits for 5 seconds
    except subprocess.TimeoutExpired:
        endless = True
    if endless:
        raise ToolError(
            "It was still running on the CPU after 5 seconds. It may be an endless loop, so it was not sent to the GPU.",
            "在 CPU 上跑了 5 秒还没结束，可能有死循环，所以没有送到 GPU。",
        )
    if done.returncode:
        raise ToolError(
            "The trial run on the CPU failed, so it was not sent to the GPU:\n" + done.stderr[-800:],
            "先在 CPU 上试跑时失败了，所以没有送到 GPU：\n" + done.stderr[-800:],
        )
    return json.loads(done.stdout)


def same(cpu: dict, gpu: dict, about: dict) -> bool:
    """Whether both wrote the same first words, up to rounding."""
    types = {one["binding"]: one["type"] for one in about["buffers"]}
    for left, right in zip(cpu["buffers"], gpu["buffers"], strict=True):
        for a, b in zip(left["words"], right["words"], strict=True):
            if a == b:
                continue
            if not types[left["binding"]].startswith("float"):
                return False
            x, y = (struct.unpack("f", struct.pack("I", word))[0] for word in (a, b))
            if not abs(x - y) <= 1e-3 * max(1.0, abs(x)):
                return False
    return True


def work(what: str, job: dict, gpu: str, peer: str) -> dict:
    """One dispatch on the GPU: its time, or its counters."""
    groups, lanes = int(job["groups"]), int(job["lanes"])
    if not 1 <= groups <= 4096:
        raise ToolError("Choose 1 to 4096 workgroups", "工作组要在 1 到 4096 之间")
    if what == "counters" and not peer:
        raise ToolError(
            "Counters need the guard, and the guard has to know this computer: start the service with --peer ADDRESS",
            "数 counter 要守护，守护要知道这台电脑的地址：启动时加上 --peer 地址",
        )
    with tempfile.TemporaryDirectory() as folder:
        code = toolchain.spirv(job["glsl"], Path(folder))
        about = toolchain.reflect(job["glsl"], Path(folder))
        args = arguments(about, lanes, groups, 1.0 if what == "run" else 0)
        if about["matrix"] and about["loops"]:
            raise ToolError(
                "Lavapipe on the CPU cannot do cooperative matrices of this size, so nobody can check that the loop ends, and"
                " the shader was not sent to the GPU. Please unroll the loop.",
                "CPU 上的 lavapipe 不能算这种尺寸的 cooperative matrix，没法先确认循环会结束，所以没有送到 GPU。请把循环展开。",
            )
        cpu = None if about["matrix"] else on_the_cpu(code, args)
        order = {"what": what, "spirv": base64.b64encode(code.read_bytes()).decode(), "arguments": args, "peer": peer}
    host = Path(__file__).with_name("host.py")
    if gpu == "local":
        where, env = [sys.executable, host], os.environ | {"INSIDE780M_RUNNER": str(toolchain.build("runner"))}
    else:
        where, env = ["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=5", gpu, "python3 inside-780m-host/host.py"], None
    done = subprocess.run(where, env=env, input=json.dumps(order), capture_output=True, text=True, timeout=180)
    if done.returncode:
        raise ToolError(
            f"Could not reach {gpu}, or something failed there:\n" + done.stderr[-800:],
            f"没有连上 {gpu}，或者那边出错：\n" + done.stderr[-800:],
        )
    result = json.loads(done.stdout)
    if "error" in result:
        raise ToolError(*result["error"])
    if what == "run":
        result["matches"] = same(cpu, result, about) if cpu else None
    return result


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args: object, options: argparse.Namespace, **more: object) -> None:
        self.options = options
        super().__init__(*args, directory=str(ROOT / "web"), **more)

    def reply(self, status: int, what: dict) -> None:
        text = json.dumps(what, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(text)))
        self.end_headers()
        self.wfile.write(text)

    def refuse(self, status: int, english: str, chinese: str) -> None:
        self.reply(status, {"error": chinese if self.headers.get("X-Language") == "zh" else english})

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def known_host(self) -> bool:
        """Only names of this computer: another site must not reach the service through a name of its own."""
        return self.headers.get("Host", "").rsplit(":", 1)[0] in ("localhost", "127.0.0.1")

    def do_GET(self) -> None:
        if not self.known_host():
            return self.refuse(403, "Open this page as localhost", "只能用 localhost 打开")
        if self.path == "/api/status":
            gpu = self.options.gpu
            return self.reply(200, {"compile": True, "run": gpu, "counters": bool(gpu),
                                    "why": WHY_NOT if not gpu else None})
        return super().do_GET()

    def do_POST(self) -> None:
        # A page of another site cannot send this header without asking first, and nobody answers it.
        if not self.known_host() or self.headers.get("X-Inside-780M") != "1":
            return self.refuse(403, "This request does not come from the page", "这个请求不是从本页发出的")
        length = self.headers.get("Content-Length", "")
        if not (length.isascii() and length.isdigit()):
            return self.refuse(411, "The length of the request is missing", "请求没有写明长度")
        size = int(length)
        if size > 100_000:
            return self.refuse(413, "The source is too long", "源码太长")
        what = self.path.removeprefix("/api/")
        try:
            job = json.loads(self.rfile.read(size))
            if job["lanes"] not in (32, 64):
                raise ToolError("A wave has 32 or 64 lanes", "波次宽度只能是 32 或 64")
            if what == "compile":
                return self.reply(200, translate(job["glsl"], job["lanes"]))
            if what in ("run", "counters") and self.options.gpu:
                if not one_at_a_time.acquire(blocking=False):
                    raise ToolError("The last run has not finished yet", "上一次运行还没结束")
                try:
                    return self.reply(200, work(what, job, self.options.gpu, self.options.peer))
                finally:
                    one_at_a_time.release()
            return self.refuse(404, "No 780M is connected to this service", "这个服务没有接上 780M")
        except ToolError as problem:
            return self.refuse(422, str(problem), problem.chinese)
        except (KeyError, TypeError, ValueError) as problem:
            return self.refuse(400, f"The request is incomplete: {problem!r}", f"请求不完整：{problem!r}")
        except subprocess.TimeoutExpired:
            return self.refuse(504, "It took too long", "超时了")
        except (OSError, subprocess.CalledProcessError) as problem:
            return self.refuse(500, f"A tool did not run: {problem}", f"工具没有运行起来：{problem}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--gpu", metavar="HOST", help="ssh name of the machine with the 780M, or local")
    parser.add_argument("--peer", default="", metavar="ADDRESS", help="this computer as the guard knows it, for counters")
    parser.add_argument("--port", type=int, default=7800)
    options = parser.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", options.port), partial(Handler, options=options))
    print(f"Open http://localhost:{options.port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

"""The service with a CPU in place of the Radeon 780M. Needs glslc, spirv-dis, g++, Mesa's RADV and lavapipe."""

import fcntl
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = 7899
LAVAPIPE = next(Path("/usr/share/vulkan/icd.d").glob("lvp_icd*.json"), None)


@unittest.skipUnless(LAVAPIPE, "no lavapipe")
class Service(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.home = tempfile.TemporaryDirectory()
        env = os.environ | {"HOME": cls.home.name, "VK_DRIVER_FILES": str(LAVAPIPE)}
        cls.service = subprocess.Popen(
            [sys.executable, ROOT / "server/serve.py", "--gpu", "local", "--port", str(PORT)], env=env, stdout=subprocess.PIPE
        )
        cls.service.stdout.readline()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.service.terminate()
        cls.service.wait()
        cls.service.stdout.close()
        cls.home.cleanup()

    def ask(self, what: str, headers: dict | None = None, **job: object) -> tuple[int, dict]:
        request = urllib.request.Request(
            f"http://127.0.0.1:{PORT}/api/{what}", json.dumps({"lanes": 32, "groups": 64} | job).encode(),
            {"X-Inside-780M": "1"} if headers is None else headers,
        )
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        try:
            with opener.open(request, timeout=90) as reply:
                return reply.status, json.load(reply)
        except urllib.error.HTTPError as problem:
            with problem:
                return problem.code, json.load(problem)

    def test_every_example_runs_and_gives_the_same_twice(self) -> None:
        for source in sorted((ROOT / "shaders").glob("*.comp")):
            with self.subTest(source.stem):
                status, answer = self.ask("run", glsl=source.read_text())
                self.assertEqual(status, 200, answer)
                self.assertIs(answer["matches"], None if source.stem == "matmul" else True)
                self.assertGreater(answer["median_ns"], 0)

    def test_the_results_are_right(self) -> None:
        import struct

        _, answer = self.ask("run", glsl=(ROOT / "shaders/axpy.comp").read_text())
        found = [struct.unpack("f", struct.pack("I", word))[0] for word in answer["buffers"][1]["words"]]
        for i, value in enumerate(found):
            self.assertAlmostEqual(value, 3 * (i % 201) / 100, places=5)

    def test_matrices_are_not_claimed_to_be_checked(self) -> None:
        glsl = (ROOT / "shaders/matmul.comp").read_text()
        status, answer = self.ask("run", glsl=glsl.replace("void main() {", "void main() { for (uint i = 0; i < c.length(); ++i) c[i] = 1;"))
        self.assertEqual(status, 422, answer)
        self.assertIn("unroll the loop", answer["error"])

    def test_compile_errors_come_back(self) -> None:
        status, answer = self.ask("compile", glsl="#version 460\nvoid main() { nonsense; }")
        self.assertEqual(status, 422)
        self.assertIn("nonsense", answer["error"])
        for trick in ('#include "F"', '#inc\\\nlude "F"', '/* */ #include "F"', '#/**/include "F"', '#/*\n*/ include <F>', '// /*\n#include "F"\n// */'):
            status, answer = self.ask("compile", glsl="#version 460\n" + trick.replace("F", "/etc/hostname") + "\nvoid main(){}")
            self.assertEqual((status, "#include" in answer["error"]), (422, True), trick)

    def test_machine_code_knows_its_source(self) -> None:
        status, answer = self.ask("compile", glsl=(ROOT / "shaders/axpy.comp").read_text())
        self.assertEqual(status, 200)
        asm = [line.strip() for line in answer["isa"].splitlines() if line.startswith("\t")]
        spirv = [line for line in answer["spirv"].splitlines() if line.strip()]
        self.assertEqual((len(answer["origins"]), len(answer["lines"])), (len(asm), len(spirv)))
        store = answer["origins"][next(at for at, line in enumerate(asm) if line.startswith("buffer_store"))]
        self.assertTrue(store["sure"])
        self.assertIn("OpStore", spirv[store["from"][0]])
        self.assertIn("y[i] =", answer["glsl"].splitlines()[answer["lines"][store["from"][0]] - 1])

    def test_errors_follow_the_language_of_the_page(self) -> None:
        for language, words in (("en", "#include does not work"), ("zh", "不能用 #include")):
            headers = {"X-Inside-780M": "1", "X-Language": language}
            self.assertIn(words, self.ask("compile", headers, glsl='#include "a"')[1]["error"])

    def test_a_shader_that_never_ends_stays_away_from_the_gpu(self) -> None:
        start = time.monotonic()
        status, answer = self.ask("run", groups=1, glsl="""#version 460
            layout(local_size_x = 1) in;
            layout(binding = 0) volatile buffer X { uint x[]; };
            void main() { while (x[0] != 12345u) { x[1] += 1; } }""")
        self.assertEqual(status, 422, answer)
        self.assertIn("endless loop", answer["error"])
        self.assertLess(time.monotonic() - start, 30)

    def test_the_lock_of_others_is_respected(self) -> None:
        lock = Path(self.home.name, ".cache/gpu-lab/lock-00000000-c400-0000-0000-000000000000")
        lock.parent.mkdir(parents=True, exist_ok=True)
        with lock.open("a") as file:
            fcntl.flock(file, fcntl.LOCK_EX)
            status, answer = self.ask("run", glsl=(ROOT / "shaders/axpy.comp").read_text())
        self.assertEqual(status, 422)
        self.assertIn("another task", answer["error"])

    def test_other_sites_are_refused(self) -> None:
        glsl = (ROOT / "shaders/axpy.comp").read_text()
        self.assertEqual(self.ask("compile", {}, glsl=glsl)[0], 403)
        self.assertEqual(self.ask("compile", {"X-Inside-780M": "1", "Host": "evil.example"}, glsl=glsl)[0], 403)


if __name__ == "__main__":
    unittest.main()

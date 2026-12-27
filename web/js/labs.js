// Three experiments with numbers that were measured on the 780M.
import { h, s, choice, slider, quiz } from "./dom.js";
import { t } from "./lang.js";
import { CHIP, channel } from "./model.js";

const lab = (title, intro, ...rest) => h("section", { class: "lab" }, h("h2", { text: title }), h("p", { text: intro }), ...rest);

function channels() {
  let width = 32, height = 32;
  const picture = s("svg", { viewBox: "0 0 900 300", class: "scene", role: "img", "aria-label": t("Which memory channel each of 16 layers lands on", "16 层分别落在哪条内存通道") });
  const words = h("p", { class: "now", role: "status" }), result = h("div", { class: "totals" });
  const tones = ["#ffd035", "#ff8f5a", "#7f9bff", "#3fc9ae"];
  const draw = () => {
    const row = Math.ceil((width * 8) / 256) * 256, stride = row * height;
    const layers = Array.from({ length: 16 }, (_, z) => channel(z * stride)), used = new Set(layers).size;
    picture.replaceChildren(
      ...layers.map((n, z) => s("g", {}, s("rect", { x: 20 + z * 54, y: 16, width: 46, height: 46, rx: 5, style: `fill:${tones[n]}` }), s("text", { x: 43 + z * 54, y: 45, "text-anchor": "middle", "font-size": 16, class: "dark strong", text: `z ${z}` }))),
      ...layers.map((n, z) => s("path", { d: `M${43 + z * 54} 64C${43 + z * 54} 130 ${132 + n * 212} 120 ${132 + n * 212} 186`, class: "wire", style: `stroke:${tones[n]}` })),
      ...tones.map((tone, n) => s("g", {}, s("rect", { x: 36 + n * 212, y: 188, width: 192, height: 96, rx: 8, class: "cell", style: layers.includes(n) ? `stroke:${tone};stroke-width:3` : "" }),
        s("text", { x: 132 + n * 212, y: 226, "text-anchor": "middle", "font-size": 19, class: "strong", text: t(`Channel ${n}`, `通道 ${n}`) }), s("text", { x: 132 + n * 212, y: 256, "text-anchor": "middle", "font-size": 16, text: t(`${layers.filter((one) => one === n).length} layers`, `${layers.filter((one) => one === n).length} 层`) }))));
    words.replaceChildren(h("b", { text: t(`Neighbouring layers are ${stride} bytes apart: `, `相邻两层相隔 ${stride} 字节：`) }), stride % 1024 === 0 ? t("a multiple of 1024, so all layers crowd onto one channel.", "是 1024 的倍数，所有层挤在同一条通道上。") : used === 2 ? t("an odd multiple of 512, so only two channels are used.", "是 512 的奇数倍，只用到两条通道。") : t("an odd multiple of 256, so the four channels take turns.", "是 256 的奇数倍，四条通道轮流用。"));
    result.replaceChildren(...[[`${used * 20} GB/s`, t("read speed when walking along the depth", "沿深度走，读内存的速度")], [`${used} / 4`, t("channels at work", "条通道在工作")], [`${used * 512} KiB`, t("of L2 that can be used", "用得上的 L2")]].map(([value, text]) => h("div", {}, h("b", { text: value }), h("span", { text }))));
  };
  const box = lab(t("One more row, four times the memory speed", "多分配一行，内存快四倍"), t("A linear 3D image with 8 bytes per texel (RGBA16F) and rows padded to 256 bytes. A shader walks along the depth. Which memory channel a layer lands on depends only on bits 8 and 9 of its address. Try changing the height from 32 to 33.", "一张线性排列的三维图像，每个像素 8 字节（RGBA16F），每行补齐到 256 字节。shader 沿深度方向走，每一层落在哪条内存通道，只看地址的第 8 和第 9 位。把高度从 32 改成 33 试试。"),
    h("div", { class: "controls" }, choice(t("Width", "宽度"), [[32, "32"], [64, "64"], [128, "128"]], width, (n) => { width = n; draw(); }), slider("height", t("Height (rows allocated)", "高度（分配的行数）"), { min: 28, max: 40, value: height, format: (n) => t(`${n} rows`, `${n} 行`) }, (n) => { height = n; draw(); })),
    h("div", { class: "dark" }, h("div", { class: "scroll" }, picture), words), result);
  draw();
  return box;
}

function roof() {
  const picture = s("svg", { viewBox: "0 0 900 360", class: "scene", role: "img", "aria-label": t("Roofline: operations per byte and the highest speed", "Roofline：每字节的运算次数和最高速度") });
  const words = h("p", { class: "now", role: "status" });
  let ops = 100, cpu = 0;
  const x = (n) => 70 + (Math.log10(n) / 4) * 800, y = (n) => 310 - (Math.log10(n / 1e10) / 3.6) * 280;
  const draw = () => {
    const band = CHIP.dram - cpu * 1e9, best = (n) => Math.min(CHIP.matrixPeak, n * band), knee = CHIP.matrixPeak / band, line = (b) => `M${x(1)} ${y(b)}L${x(CHIP.matrixPeak / b)} ${y(CHIP.matrixPeak)}L${x(1e4)} ${y(CHIP.matrixPeak)}`;
    picture.replaceChildren(
      ...[1, 10, 100, 1000, 10000].map((n) => s("g", {}, s("path", { d: `M${x(n)} 20V310`, class: "grid" }), s("text", { x: x(n), y: 334, "text-anchor": "middle", "font-size": 15, text: n.toLocaleString("en-US") }))),
      s("text", { x: 470, y: 355, "text-anchor": "middle", "font-size": 15, text: t("Operations for each byte moved from or to DRAM", "每从内存读写 1 字节，做多少次运算") }),
      cpu ? s("path", { d: line(CHIP.dram), class: "ghost" }) : "", s("path", { d: line(band), class: "roof" }),
      s("text", { x: 862, y: y(CHIP.matrixPeak) - 10, "text-anchor": "end", "font-size": 16, class: "strong", text: t("Matrix multiply limit 16.1 T/s", "矩阵乘上限 16.1 T/s") }),
      s("text", { x: x(3), y: y(3 * band) - 14, "font-size": 16, class: "strong", transform: `rotate(-${(Math.atan2(y(band) - y(10 * band), x(10) - x(1)) * 180) / Math.PI} ${x(3)} ${y(3 * band) - 14})`, text: t(`DRAM ${+(band / 1e9).toFixed(1)} GB/s`, `内存 ${+(band / 1e9).toFixed(1)} GB/s`) }),
      s("path", { d: `M${x(ops)} 310V${y(best(ops))}`, class: "drop" }), s("circle", { cx: x(ops), cy: y(best(ops)), r: 10, fill: ops < knee ? "#7f9bff" : "#ff8f5a" }));
    words.replaceChildren(h("b", { text: t(`At most ${(best(ops) / 1e12).toFixed(1)} T/s, `, `最快 ${(best(ops) / 1e12).toFixed(1)} T/s，`) }), ops < knee ? t(`limited by memory. The matrix units only stop waiting above ${Math.round(knee)} operations per byte.`, `受内存限制。每字节要做 ${Math.round(knee)} 次以上，矩阵单元才不用等。`) : t("limited by the matrix units, with memory to spare.", "受矩阵乘限制，内存有富余。"));
  };
  const box = lab(t("When memory is the limit", "什么时候卡在内存"), t("Two lines enclose the speed a shader can reach: the slope is memory, the flat part is matrix multiply. Drag the slider to find the knee. Then let the CPU take some of the bandwidth and see where the knee goes.", "两条线围住了一个 shader 能到的最高速度：斜线是内存，平线是矩阵乘。拖动滑块，找到拐点；再让 CPU 抢走一部分带宽，看拐点往哪边移。"),
    h("div", { class: "controls" }, slider("ops", t("Operations per byte", "每字节的运算"), { min: 0, max: 4, step: 0.02, value: 2, format: (n) => t(`${Math.round(10 ** n)}`, `${Math.round(10 ** n)} 次`) }, (n) => { ops = 10 ** n; draw(); }), slider("cpu", t("Bandwidth taken by the CPU", "CPU 用掉的带宽"), { min: 0, max: 50, value: 0, format: (n) => `${n} GB/s` }, (n) => { cpu = n; draw(); })),
    h("div", { class: "dark" }, h("div", { class: "scroll" }, picture), words),
    h("p", { class: "small", text: t("Matrix multiply: 16.1 T/s, measured again on 2026-12-27 with Mesa 26.3.3. DRAM: 86.5 GB/s, the highest read speed measured.", "矩阵乘 16.1 T/s 是 2026-12-27 用 Mesa 26.3.3 重测的上限，内存 86.5 GB/s 是实测最大读速度。") }));
  draw();
  return box;
}

function clock() {
  const measured = [[37, 0.9], [43, 1.3], [50, 2.65], [53, 2.8]];
  const rows = h("div", {}, measured.map(([busy, ghz]) => h("div", { class: "bar" }, h("span", { text: t(`${busy} % busy`, `忙 ${busy} %`) }), h("div", {}, h("i", { style: `width:${(ghz / 2.8) * 100}%;background:var(--hot)` })), h("b", { text: `${ghz} GHz` }))));
  return lab(t("An idle GPU keeps its clock low", "GPU 不够忙，时钟就上不去"), t("The same shader, with a pause after every submission. The longer the pause, the less busy the GPU, and the lower its clock.", "同一个 shader，每次提交后停一会儿再交下一个。停得越久，GPU 忙的比例越低，时钟也越低。"),
    rows, quiz({ ask: t("Your benchmark runs 1 ms on the GPU, then 2 ms on the CPU, over and over. Can you trust the GPU times?", "你的测试每次只跑 1 ms，然后让 CPU 处理 2 ms。测出来的 GPU 时间可信吗？"), options: [t("Yes, the timestamps are the GPU's own", "可信，时间戳是 GPU 自己的"), t("No, they come out too long", "不可信，会偏长")], right: 1,
      why: t("The GPU is busy for a third of the time, so its clock stays near 0.9 GHz and everything takes about three times as long as it should. Submit without pauses until the GPU is more than 53 % busy, then measure.", "GPU 只忙了三分之一，时钟停在 0.9 GHz 左右，时间大约是真实速度的三倍。连续提交，让 GPU 忙过 53 %，再看结果。") }),
    h("p", { class: "small", text: t("Measured on this machine on 2026-12-23.", "2026-12-23 在这台机器上实测。") }));
}

export const labs = () => [channels(), roof(), clock()];

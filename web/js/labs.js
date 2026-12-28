// Experiments with numbers that were measured on the 780M. One is shown at a time.
import { h, s, choice, slider, still } from "./dom.js";
import { quiz } from "./quiz.js";
import { lang, t } from "./lang.js";
import { RECORDED } from "../data/recorded.js";
import { CHIP, channel, fit, floors } from "./model.js";

const lab = (title, intro, ...rest) => h("section", { class: "lab" }, h("h2", { text: title }), h("p", { text: intro }), ...rest);

/** What the reader has set. It stays when the page is drawn again, for example in the other language. */
const kept = { room: { vgprs: 208, lds: 37 * 1024, local: 256, lanes: 32, groups: 64 }, channels: { width: 32, height: 32 }, roof: { ops: 2, cpu: 0 }, shader: 0 }; // first a 4-bit linear layer of Llama

function room() {
  const now = kept.room;
  let round = 0, timer = 0;
  const cells = [], picture = s("svg", { viewBox: "0 0 960 340", class: "scene", role: "img", "aria-label": t("Which workgroups are on each WGP", "每个 WGP 上放了哪些工作组") });
  for (let wgp = 0; wgp < 6; ++wgp) {
    const x = 10 + (wgp % 3) * 318, y = wgp < 3 ? 8 : 174;
    picture.append(s("rect", { x, y, width: 306, height: 156, rx: 8, class: "cell" }), s("text", { x: x + 12, y: y + 20, "font-size": 16, class: "strong", text: `WGP ${wgp}` }),
      ...[0, 1].map((cu) => s("g", {}, s("rect", { x: x + 6 + cu * 148, y: y + 28, width: 146, height: 122, rx: 6, class: "box" }), s("text", { x: x + 79 + cu * 148, y: y + 20, "text-anchor": "middle", "font-size": 13, text: cu ? "CU 1" : "" }))));
    cells.push(Array.from({ length: 4 }, (_, simd) => Array.from({ length: 16 }, (_, slot) => {
      const cell = s("rect", { x: x + 12 + simd * 71 + (simd >> 1) * 6 + (slot % 4) * 16, y: y + 48 + Math.floor(slot / 4) * 25, width: 14, height: 21, rx: 2, class: "lane" });
      if (!slot) picture.append(s("text", { x: x + 43 + simd * 71 + (simd >> 1) * 6, y: y + 43, "text-anchor": "middle", "font-size": 12, text: `SIMD ${simd}` }));
      picture.append(cell);
      return cell;
    })));
  }
  const head = h("p", { class: "now", role: "status" }), totals = h("div", { class: "totals" }), why = h("p", { class: "verdict" });
  const draw = () => {
    const plan = fit(now);
    round = Math.min(round, Math.max(0, plan.rounds - 1));
    const here = !plan.atOnce ? 0 : round === plan.rounds - 1 ? plan.last : plan.atOnce;
    cells.forEach((simds, wgp) => {
      simds.forEach((slots) => slots.forEach((cell, slot) => { cell.style.fill = ""; cell.classList.toggle("shut", slot >= plan.perSimd); }));
      for (let cu = 0; cu < 2; ++cu) { // round the WGPs, first to one CU of each, then to the other
        const home = cu * 6 + wgp, groups = Math.floor(here / 12) + (home < here % 12 ? 1 : 0);
        for (let wave = 0; wave < groups * plan.wavesPerGroup; ++wave) {
          const cell = simds[cu * 2 + (wave % 2)][Math.floor(wave / 2)];
          if (cell) cell.style.fill = "#ffd035";
        }
      }
    });
    if (!plan.atOnce) {
      head.textContent = t("Not even one workgroup fits: it wants more registers or shared memory than a CU has.", "一个工作组都放不下：它要的寄存器或共享内存比一个 CU 还多。"); totals.replaceChildren(); why.textContent = ""; return;
    }
    head.replaceChildren(h("b", { text: t(`Round ${round + 1} of ${plan.rounds}: `, `第 ${round + 1} 轮，共 ${plan.rounds} 轮：`) }), t(`${here} workgroups, with room for ${plan.atOnce}. A box is a CU, a cell the place of a wave.`, `这一轮有 ${here} 个工作组，最多放 ${plan.atOnce} 个。一个框是一个 CU，一格是一个波次的位置。`));
    totals.replaceChildren(...[[plan.perSimd, t("waves fit on a SIMD", "个波次，每个 SIMD 放得下")], [plan.perWgp, t("workgroups fit on a WGP", "个工作组，每个 WGP 放得下")], [`${(plan.empty * 100).toFixed(0)} %`, t("of these places stay empty on average", "的可用位置，全程平均空着")]]
      .map(([value, text]) => h("div", {}, h("b", { text: value }), h("span", { text }))));
    // Would the most drastic saving let another group on? If not even both do, only the slots are left as the limit.
    const helps = (change) => fit({ ...now, ...change }).atOnce > plan.atOnce, fewer = helps({ vgprs: 8 }), less = helps({ lds: 0 });
    why.textContent = !helps({ vgprs: 8, lds: 0 }) ? t("Wave slots run out first, which is the best case.", "先用完的是波次位，这是最好的情况。")
      : fewer ? t("Registers run out first. With fewer variables alive at the same time, more waves fit.", "先用完的是寄存器。减少同时存活的变量，就能多放波次。")
      : less ? t("Shared memory runs out first.", "先用完的是共享内存。")
      : t("Registers and shared memory run out together. Only using less of both lets more groups on.", "寄存器和共享内存同时用完。两样都少用，才能多放工作组。");
  };
  const play = () => {
    clearInterval(timer); round = 0; draw();
    timer = setInterval(() => { if (!picture.getClientRects().length || round >= fit(now).rounds - 1) return clearInterval(timer); ++round; draw(); }, still() ? 0 : Math.max(60, Math.min(700, 5000 / fit(now).rounds)));
  };
  const change = (key, scale = 1) => (value) => { now[key] = value * scale; clearInterval(timer); draw(); };
  const sliders = {
    groups: slider("groups", t("Workgroups", "工作组总数"), { min: 1, max: 1024, value: now.groups }, change("groups")),
    vgprs: slider("vgprs", t("Registers per wave", "每个波次的寄存器"), { min: 8, max: 256, step: 8, value: now.vgprs }, change("vgprs")),
    lds: slider("lds", t("Shared memory per group", "每组的共享内存"), { min: 0, max: 64, value: now.lds / 1024, format: (n) => `${n} KiB` }, change("lds", 1024)),
    waves: slider("group-waves", t("Waves per group", "每组的波次"), { min: 1, max: 32, value: now.local / now.lanes, format: (n) => t(`${n}`, `${n} 个`) }, (n) => change("local")(n * now.lanes)),
  };
  const box = lab(t("What fits on the GPU at once", "GPU 上一次放得下多少"), t("A 4-bit linear layer of Llama: 64 workgroups, but only 12 fit at a time. In a capture on the hardware, five rounds start 12 groups each and the sixth starts 4, with most of the GPU empty. Try to get more groups on at once.", "Llama 的一个 4 位线性层：64 个工作组，一次只放得下 12 个。真机抓到的录像里，前五轮各启动 12 组，第六轮只启动 4 组，大半个 GPU 空着。试着让更多的组同时上去。"),
    h("div", { class: "controls" }, Object.values(sliders)),
    h("div", { class: "dark" }, h("div", { class: "scroll" }, picture), head, h("button", { type: "button", class: "main", text: t("Play the rounds", "一轮一轮放"), onclick: play })), totals, why,
    h("p", { class: "small", text: t("The picture assumes that a round ends completely before the next begins. The real dispatcher refills group by group.", "图上假设一轮全部结束才放下一轮。真实的派发器是一组结束就补一组。") }), quiz("dispatch"));
  draw();
  return box;
}

function channels() {
  const now = kept.channels;
  const picture = s("svg", { viewBox: "0 0 900 300", class: "scene", role: "img", "aria-label": t("Which memory channel each of 16 layers lands on", "16 层分别落在哪条内存通道") });
  const words = h("p", { class: "now", role: "status" }), result = h("div", { class: "totals" });
  const tones = ["#ffd035", "#ff8f5a", "#7f9bff", "#3fc9ae"];
  const draw = () => {
    const row = Math.ceil((now.width * 8) / 256) * 256, stride = row * now.height;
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
    h("div", { class: "controls" }, choice(t("Width", "宽度"), [[32, "32"], [64, "64"], [128, "128"]], now.width, (n) => { now.width = n; draw(); }), slider("height", t("Height (rows allocated)", "高度（分配的行数）"), { min: 28, max: 40, value: now.height, format: (n) => t(`${n} rows`, `${n} 行`) }, (n) => { now.height = n; draw(); })),
    h("div", { class: "dark" }, h("div", { class: "scroll" }, picture), words), result, quiz("channels"));
  draw();
  return box;
}

function roof() {
  const picture = s("svg", { viewBox: "0 0 900 360", class: "scene", role: "img", "aria-label": t("Roofline: operations per byte and the highest speed", "Roofline：每字节的运算次数和最高速度") });
  const words = h("p", { class: "now", role: "status" });
  const now = kept.roof;
  const x = (n) => 70 + (Math.log10(n) / 4) * 800, y = (n) => 310 - (Math.log10(n / 1e10) / 3.6) * 280;
  const draw = () => {
    const ops = 10 ** now.ops, { cpu } = now, band = CHIP.dram - cpu * 1e9, best = (n) => Math.min(CHIP.matrixPeak, n * band), knee = CHIP.matrixPeak / band, line = (b) => `M${x(1)} ${y(b)}L${x(CHIP.matrixPeak / b)} ${y(CHIP.matrixPeak)}L${x(1e4)} ${y(CHIP.matrixPeak)}`;
    picture.replaceChildren(
      ...[0.1, 1, 10].map((n) => s("g", {}, s("path", { d: `M70 ${y(n * 1e12)}H870`, class: "grid" }), s("text", { x: 60, y: y(n * 1e12) + 5, "text-anchor": "end", "font-size": 15, text: n }))),
      s("text", { x: 8, y: 14, "font-size": 15, text: t("Trillion operations per second, a multiply-add counts as 2. Both axes: each step is × 10", "每秒多少万亿次运算，一次乘加算 2 次。两个轴都是每格 × 10") }),
      ...[1, 10, 100, 1000, 10000].map((n) => s("g", {}, s("path", { d: `M${x(n)} 30V310`, class: "grid" }), s("text", { x: x(n), y: 334, "text-anchor": "middle", "font-size": 15, text: n.toLocaleString("en-US") }))),
      s("text", { x: 470, y: 355, "text-anchor": "middle", "font-size": 15, text: t("Operations for each byte moved from or to DRAM", "每从内存读写 1 字节，做多少次运算") }),
      cpu ? s("path", { d: line(CHIP.dram), class: "ghost" }) : "", s("path", { d: line(band), class: "roof" }),
      s("text", { x: 862, y: y(CHIP.matrixPeak) - 10, "text-anchor": "end", "font-size": 16, class: "strong", text: t("Matrix multiply limit 16.1 T/s", "矩阵乘上限 16.1 T/s") }),
      s("text", { x: x(3), y: y(3 * band) - 14, "font-size": 16, class: "strong", transform: `rotate(-${(Math.atan2(y(band) - y(10 * band), x(10) - x(1)) * 180) / Math.PI} ${x(3)} ${y(3 * band) - 14})`, text: t(`DRAM ${+(band / 1e9).toFixed(1)} GB/s`, `内存 ${+(band / 1e9).toFixed(1)} GB/s`) }),
      s("path", { d: `M${x(ops)} 310V${y(best(ops))}`, class: "drop" }), s("circle", { cx: x(ops), cy: y(best(ops)), r: 10, fill: ops < knee ? "#7f9bff" : "#ff8f5a" }));
    words.replaceChildren(h("b", { text: t(`At most ${(best(ops) / 1e12).toFixed(1)} T/s, `, `最快 ${(best(ops) / 1e12).toFixed(1)} T/s，`) }), ops < knee ? t(`limited by memory. The matrix units only stop waiting above ${Math.round(knee)} operations per byte.`, `受内存限制。每字节要做 ${Math.round(knee)} 次以上，矩阵单元才不用等。`) : t("limited by the matrix units, with memory to spare.", "受矩阵乘限制，内存有富余。"));
  };
  const box = lab(t("When memory is the limit", "什么时候卡在内存"), t("Two lines enclose the speed a shader can reach: the slope is memory, the flat part is matrix multiply. Drag the slider to find the knee. Then let the CPU take some of the bandwidth and see where the knee goes.", "两条线围住了一个 shader 能到的最高速度：斜线是内存，平线是矩阵乘。拖动滑块，找到拐点；再让 CPU 抢走一部分带宽，看拐点往哪边移。"),
    h("div", { class: "controls" }, slider("ops", t("Operations per byte", "每字节的运算"), { min: 0, max: 4, step: 0.02, value: now.ops, format: (n) => t(`${Math.round(10 ** n)}`, `${Math.round(10 ** n)} 次`) }, (n) => { now.ops = n; draw(); }), slider("cpu", t("Bandwidth taken by the CPU", "CPU 用掉的带宽"), { min: 0, max: 50, value: now.cpu, format: (n) => `${n} GB/s` }, (n) => { now.cpu = n; draw(); })),
    h("div", { class: "dark" }, h("div", { class: "scroll" }, picture), words),
    h("p", { class: "small", text: t("Matrix multiply: 16.1 T/s, measured again on 2026-12-27 with Mesa 26.3.3. DRAM: 86.5 GB/s, the highest read speed measured.", "矩阵乘 16.1 T/s 是 2026-12-27 用 Mesa 26.3.3 重测的上限，内存 86.5 GB/s 是实测最大读速度。") }), quiz("roof"));
  draw();
  return box;
}

function clock() {
  const measured = [[37, 0.9], [43, 1.3], [50, 2.65], [53, 2.8]];
  const rows = h("div", {}, measured.map(([busy, ghz]) => h("div", { class: "bar" }, h("span", { text: t(`${busy} % busy`, `忙 ${busy} %`) }), h("div", {}, h("i", { style: `width:${(ghz / 2.8) * 100}%;background:var(--hot)` })), h("b", { text: `${ghz} GHz` }))));
  return lab(t("An idle GPU keeps its clock low", "GPU 不够忙，时钟就上不去"), t("The same shader, with a pause after every submission. The longer the pause, the less busy the GPU, and the lower its clock.", "同一个 shader，每次提交后停一会儿再交下一个。停得越久，GPU 忙的比例越低，时钟也越低。"),
    rows, quiz("clock"),
    h("p", { class: "small", text: t("Measured on this machine on 2026-12-23.", "2026-12-23 在这台机器上实测。") }));
}

const bar = (name, share, tone, note) => h("div", { class: "bar" }, h("span", { text: name }), h("div", {}, h("i", { style: `width:${Math.min(100, share * 100)}%;background:${tone}` })), h("b", { text: note ?? `${(share * 100).toFixed(0)} %` }));

function counters() {
  const panel = h("div", {});
  const show = (i) => {
    const one = RECORDED[(kept.shader = i)], bytes = one.read + one.write;
    const least = floors({ matrix: one.matrix, valu: one.valu, bytes, cycles: one.cycles });
    const vector = one.matrix ? least.vector : one.valuBusy / 100;
    const verdict = least.memory > 1.1 ? t("At the usual clock, moving these bytes takes longer than the arithmetic, so it waits for memory. Fewer instructions will not help, only moving less data will.", "平时的时钟下，搬完这些字节的时间比算完还长，所以它在等内存。指令再少也没有用，只能少搬数据。")
      : one.matrix ? t("Memory needs only three tenths of the time, so it is not the limit. Matrix multiplies and other vector instructions take about seven tenths. For the rest, waves wait or slots are empty.", "内存只占三成，不是瓶颈。矩阵乘和其他向量指令加起来约七成，其余时间波次在等，或者位置空着。")
      : t("The vector unit is always busy, and moving the data takes about as long. Both are at their limit, so going faster means computing less and also moving less.", "向量单元一直在忙，平时搬数据的时间也差不多一样长：两边都到了头，要快就得既少算、又少搬。");
    const pipe = [["L0", one.hit[0]], ["GL1", one.hit[1]], ["L2", one.hit[2]]];
    panel.replaceChildren(
      h("div", { class: "dark pipe" }, pipe.map(([name, hit]) => h("div", {}, h("b", { text: name }), h("div", { class: "tank" }, h("i", { style: `height:${hit}%` })), h("span", { text: t(`${Math.round(hit)} % hits`, `命中 ${Math.round(hit)} %`) }))),
        h("div", { class: "wide" }, h("b", { text: t("DRAM", "内存") }), h("strong", { text: `${(one.read / 1e6).toFixed(0)} MB` }), h("span", { text: t("read", "读") }), h("strong", { text: `${(one.write / 1e6).toFixed(0)} MB` }), h("span", { text: t("written", "写") }))),
      h("p", { class: "verdict", text: verdict }),
      h("h4", { text: t("Shortest possible time as a share of the real time", "时间下限占实际时间的多少") }),
      one.matrix ? bar(t("Matrix multiply", "矩阵乘"), least.matrix, "var(--orange)") : "", bar(t("Vector instructions", "向量指令"), vector, "var(--hot)"), bar(t("DRAM, usual clock", "内存，平时的时钟"), least.memory, "var(--blue)"),
      one.matrix ? h("p", { class: "note", text: t(`The counter VALU Busy claims that the vector unit was busy for only ${one.valuBusy} % of the time. Do not trust it: it counts a matrix multiply as 1 cycle, but it takes 34.`, `计数器 VALU Busy 说向量单元只忙了 ${one.valuBusy} %。不能信：它把一条矩阵乘算 1 个周期，实际占 34 个。`) }) : "");
  };
  show(kept.shader);
  return lab(t("What limits a real model", "真实的模型卡在哪里"), t("Llama 3.2 1B reading 2048 tokens, counted by the hardware of a 780M. Pick another shader and see how the bottleneck changes.", "Llama 3.2 1B 读入 2048 个 token，由 780M 的硬件计数。换一个 shader，看瓶颈怎样变。"),
    choice("shader", RECORDED.map((one, i) => [i, one.title[lang]]), kept.shader, show), panel,
    h("p", { class: "small", text: t("2026-12-23, Mesa 26.3.3, clock fixed at 938 MHz. The DRAM bar is converted to the usual 2.8 GHz. Above 100 % means waiting for memory.", "2026-12-23，Mesa 26.3.3，时钟固定在 938 MHz。内存一行按平时的 2.8 GHz 折算，超过 100 % 表示在等内存。") }), quiz("count"));
}

const LABS = [["room", () => t("What fits", "放得下多少"), room], ["channels", () => t("Memory channels", "内存通道"), channels], ["roof", () => t("Memory or arithmetic", "内存还是计算"), roof], ["clock", () => t("Clock", "时钟"), clock], ["llama", () => t("A real model", "真实的模型"), counters]];
/** One experiment, and the way to the others. */
export function labs(name) {
  const [id, , show] = LABS.find(([one]) => one === name) ?? LABS[0];
  return [h("nav", { class: "picks", "aria-label": t("Experiments", "实验") }, LABS.map(([one, title]) => h("a", { href: `#labs/${one}`, text: title(), "aria-current": one === id ? "page" : undefined }))), show()];
}

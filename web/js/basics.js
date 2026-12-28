// The Basics page: the parts of a GPU for somebody who has taken a course on computer architecture, always next to the CPU.
import { h, s, $, choice, slider, number, still } from "./dom.js";
import { t } from "./lang.js";
import { CHIP, fit } from "./model.js";
import { TERMS } from "./terms.js";
import { coloured } from "./code.js";
import { parse } from "./isa.js";

const code = (form, ...lines) => h("pre", {}, h("code", {}, lines.flatMap((line, i) => { const one = form === "rdna3" && parse(line).code[0]; return [i ? "\n" : "", ...coloured(form, line, one ? (one.matrix ? "matrix" : one.unit) : "")]; })));
const note = (...rest) => h("p", { class: "now", role: "status" }, ...rest);
const lamps = (n, lit = () => true) => h("div", { class: "lamps" }, Array.from({ length: n }, (_, i) => h("i", { class: lit(i) ? "lit" : "" })));

/* 1. The bargain */
function bargain() {
  const compute = 40, wait = CHIP.wait.L2, rows = h("div", { class: "turns" }), words = note();
  const draw = (n) => {
    const span = 2 * (compute + wait), round = Math.max(compute + wait, n * compute);
    // Each wave as if it had been running for a while: it computes, waits for its data, and queues if the unit is still busy.
    const piece = (from, long, name) => { const a = Math.max(0, from), b = Math.min(span, from + long); return b > a ? h("i", { class: name, style: `left:${(a / span) * 100}%;width:${((b - a) / span) * 100}%` }) : ""; };
    const turns = (i) => [-1, 0, 1, 2].map((k) => piece(i * compute + k * round, compute));
    const waits = (i) => [-1, 0, 1, 2].map((k) => piece(i * compute + k * round + compute, wait, "wait"));
    const all = Array.from({ length: n }, (_, i) => i);
    rows.replaceChildren(...all.map((i) => h("div", {}, h("span", { text: t(`Wave ${i}`, `波次 ${i}`) }), h("div", {}, waits(i), turns(i)))),
      h("div", { class: "unit" }, h("span", { text: t("The unit", "计算单元") }), h("div", {}, all.map(turns))));
    const busy = Math.min(1, (n * compute) / (compute + wait)), percent = Math.round(busy * 100);
    words.replaceChildren(h("b", { text: t(`The unit computes ${percent} % of the time. `, `计算单元有 ${percent} % 的时间在算。`) }), n === 1 ? t("While wave 0 waits for its data, nobody else is there to compute. Now add waves.", "波次 0 等数据的时候，没有别人可以算。把滑块往右拖，多放几个波次。")
      : busy < 1 ? t(`Each wave still waits ${wait} cycles, no less than before. But now others compute in the meantime.`, `每个波次还是要等 ${wait} 个周期，一点没有变短。但它等的时候，别的波次在算。`) : t(`There are no gaps left. The data of a wave is back after ${wait} cycles, but the unit is still busy with the others, so it queues for another ${round - compute - wait}. More waves do not make it faster.`, `已经没有空当了。一个波次的数据 ${wait} 个周期就回来了，但计算单元还在算别人的，它要再排 ${round - compute - wait} 个周期的队。再加波次不会更快。`));
  };
  draw(1);
  return h("div", { class: "dark" }, h("p", { text: t(`A wave is 32 threads that run together. It repeats: wait for data, ${wait} cycles from the L2 cache, then compute with it, here for ${compute} cycles. The picture starts when the first data of wave 0 have just arrived.`, `一个波次是一起跑的 32 个线程。它不断重复：等数据，从 L2 缓存拿要 ${wait} 个周期；再用它来算，这里假设算 ${compute} 个周期。图从波次 0 的第一份数据刚到时开始画。`) }),
    slider("turns", t("Waves that share one compute unit", "几个波次共用一个计算单元"), { min: 1, max: 12, value: 1 }, draw),
    h("p", { class: "key" }, [["#ffd035", t(`computing, ${compute} cycles`, `在算，${compute} 个周期`)], ["#34457f", t(`waiting for the next value, ${wait} cycles`, `在等下一个数据，${wait} 个周期`)], ["#77714f", t("data is back, queueing", "数据到了，在排队")], ["#262420", t("the unit has nothing to do", "计算单元空着")]].map(([colour, text]) => h("span", {}, h("i", { style: `background:${colour}` }), text)), h("span", { text: t("Time runs from left to right", "从左到右是时间") })),
    rows, words);
}

/* 2. Thread, wave, lane, workgroup */
function finder() {
  const words = note(), groups = h("div", { class: "groups" });
  const cells = [];
  for (let group = 0; group < 4; ++group) groups.append(h("div", {}, h("b", { text: t(`Workgroup ${group}`, `工作组 ${group}`) }), [0, 1].map((wave) => {
    const row = h("div", { class: "lamps" }, Array.from({ length: 32 }, (_, lane) => { const id = group * 64 + wave * 32 + lane, cell = h("i", { onclick: () => { pick.set(id); show(id); } }); cells.push(cell); return cell; }));
    return h("div", { class: "waverow" }, h("span", { text: t(`wave ${wave}`, `波次 ${wave}`) }), row);
  })));
  const show = (id) => {
    const group = id >> 6, wave = (id >> 5) & 1, lane = id & 31;
    cells.forEach((cell, i) => { cell.className = i === id ? "me" : i >> 5 === id >> 5 ? "lit" : i >> 6 === id >> 6 ? "half" : ""; });
    words.replaceChildren(h("b", { text: t(`Thread ${id} `, `线程 ${id} `) }), t(`= group ${group}, thread ${id & 63} in it, which is lane ${lane} of wave ${wave}. It executes every instruction together with the 31 yellow ones, and may share data with all of its group.`, `= 工作组 ${group} 里的第 ${id & 63} 个线程，也就是波次 ${wave} 的第 ${lane} 条通道。它和 31 个黄色的线程一起执行每条指令，能和整个工作组交换数据。`));
  };
  const pick = slider("which", t("gl_GlobalInvocationID.x", "gl_GlobalInvocationID.x"), { min: 0, max: 255, value: 77 }, show);
  show(77);
  return h("div", { class: "dark" }, h("p", { text: t("Which threads belong together? Each small block is one thread. Here a workgroup has 64 (local_size_x = 64), which makes two waves of 32. Pick a thread: it turns white, its wave yellow, the rest of its workgroup dark yellow.", "哪些线程是一伙的？每个小格是一个线程。这里一个工作组有 64 个线程（local_size_x = 64），分成两个 32 宽的波次。选一个线程：它变白，同一个波次的变黄，同一个工作组里其余的变暗黄。") }), pick, groups, words);
}

/* 3. Two kinds of ALU */
function alus() {
  const jobs = [
    [t("a * x[i] + y[i]", "a * x[i] + y[i]"), "v_fmac_f32_e32 v2, s3, v1", true, t("Every lane has its own x[i] and y[i], so 32 different results are needed. a is the same for all and comes from a scalar register.", "每条通道的 x[i] 和 y[i] 都不一样，所以要算 32 个不同的结果。a 对大家都一样，从标量寄存器来。")],
    [t("k + 1, the loop counter", "k + 1，循环计数"), "s_add_u32 s2, s2, 1", false, t("All lanes are in the same round of the loop. Computing it 32 times would waste 31 of them.", "所有通道都在循环的同一圈。算 32 遍就浪费了 31 遍。")],
    [t("i * 4, the address of x[i]", "i * 4，x[i] 的地址"), "v_lshlrev_b32_e32 v0, 2, v0", true, t("i differs from lane to lane, so the address does too.", "i 每条通道都不同，地址也就不同。")],
    [t("Where is buffer x?", "buffer x 在哪里？"), "s_load_b128 s[4:7], s[0:1], null", false, t("One buffer for everybody: the scalar side loads its descriptor once, through a small cache of its own.", "大家用的是同一个 buffer。标量这边读一次描述符就够，走的是自己的小缓存。")],
    [t("if (x > 1.0)", "if (x > 1.0)"), "v_cmpx_lt_f32_e32 1.0, v1", true, t("The comparison is made by the vector unit, and its 32 answers of one bit go to EXEC, a scalar register. The jump after it is scalar again.", "比较由向量单元来做，32 个答案各占一位，写进标量寄存器 EXEC。后面的跳转又是标量的。")],
  ];
  const box = h("div", {});
  const show = (i) => { const [, text, vector, why] = jobs[i];
    box.replaceChildren(code("rdna3", text), h("div", { class: "pair" }, h("div", {}, h("h4", { text: t("Vector unit (VALU)", "向量单元（VALU）") }), lamps(32, () => vector)), h("div", {}, h("h4", { text: t("Scalar unit (SALU)", "标量单元（SALU）") }), lamps(1, () => !vector))), note(h("b", { text: vector ? t("32 results. ", "32 个结果。") : t("1 result. ", "1 个结果。") }), why)); };
  show(0);
  return h("div", { class: "dark" }, h("p", { text: t("Each block is one result that is computed. Pick a piece of a shader and see which side lights up.", "每个小格是算出来的一个结果。选一段 shader 里的代码，看哪一边亮起来。") }), choice(t("Work", "要做的事"), jobs.map(([name], i) => [i, name]), 0, show), box);
}

/* 4. Registers */
function registers() {
  const box = h("div", {});
  const show = (n) => {
    const { perSimd } = fit({ vgprs: n, lds: 0, local: 32, lanes: 32, groups: 1 }), left = 1024 - perSimd * n;
    // The waves that keep the unit busy in the first chapter.
    const needed = Math.floor((40 + CHIP.wait.L2) / 40), busy = Math.round((perSimd * 4000) / (40 + CHIP.wait.L2));
    box.replaceChildren(h("div", { class: "file" }, Array.from({ length: perSimd }, (_, i) => h("i", { style: `width:${(n / 1024) * 100}%` }, String(i)))),
      note(h("b", { text: t(`${perSimd} waves fit. `, `放得下 ${perSimd} 个波次。`) }), left === 0 ? "" : perSimd === 16 ? t(`A SIMD has only 16 slots for waves, so ${left} registers stay unused. `, `一个 SIMD 只有 16 个波次位，所以还有 ${left} 个寄存器用不上。`) : t(`The ${left} registers left are too few for another one. `, `剩下 ${left} 个寄存器，不够再放一个。`),
        perSimd >= needed ? t(`The example of chapter 1 needs ${needed} waves to keep the unit busy: there are enough.`, `第 1 节的例子要 ${needed} 个波次才能让计算单元不空着：够了。`) : t(`The example of chapter 1 needs ${needed} waves to keep the unit busy. With ${perSimd} it computes only ${busy} % of the time.`, `第 1 节的例子要 ${needed} 个波次才能让计算单元不空着。只有 ${perSimd} 个时，它只有 ${busy} % 的时间在算。`)));
  };
  show(96);
  return h("div", { class: "dark" }, h("p", { text: t("The bar is all the vector registers of one SIMD, 1024 of them. Each block is one wave with its number, as wide as the registers it takes. ", "整条是一个 SIMD 的全部向量寄存器，共 1024 个。每一格是一个波次，写着它的编号，占多少寄存器就有多宽。") }),
    slider("file", t("Vector registers per wave", "每个波次的向量寄存器"), { min: 16, max: 256, step: 16, value: 96 }, show),
    h("p", { class: "key" }, [["#ffd035", t("taken by a wave", "被一个波次占着")], ["#3a362e", t("unused", "没用上")]].map(([colour, text]) => h("span", {}, h("i", { style: `background:${colour}` }), text))), box);
}

/* 5. What a SIMD does in a cycle */
function cycles() {
  // v: vector, s: scalar, m: load. After a load the wave needs its data before it can go on.
  const START = ["vsmv", "vsvv", "svmv", "mvsv"], AWAY = 3, LAST = 9;
  const KIND = {
    v: [t("vector", "向量"), "#ffd035", t("Vector unit", "向量单元")],
    s: [t("scalar", "标量"), "#f4efe2", t("Scalar unit", "标量单元")],
    m: [t("load", "读内存"), "#7f9bff", t("Load unit", "读写单元")],
  };
  let waves, cycle, log;
  const box = h("div", { class: "queues" }), units = h("div", { class: "units" }), words = note(), press = h("button", { type: "button", class: "main", onclick: next });
  /** Which wave gets each unit in the coming cycle. The upper wave goes first. */
  const plan = () => {
    const taken = {};
    waves.forEach(({ queue, ready }, i) => { if (queue.length && ready <= cycle + 1) taken[queue[0]] ??= i; });
    return taken;
  };
  const block = (kind, name) => h("i", { style: `background:${KIND[kind][1]}`, class: name, text: KIND[kind][0] });
  function draw() {
    const taken = plan(), done = cycle === LAST;
    box.replaceChildren(...waves.map(({ queue, ready }, i) => {
      const kind = queue[0], goes = taken[kind] === i && ready <= cycle + 1, left = ready - cycle - 1;
      const why = !kind ? t("finished", "做完了") : goes ? t("goes next", "这次能发") : left > 0 ? t(`waits for its data, ${left} more`, `等数据，还要 ${left} 个周期`) : t(`${KIND[kind][2].toLowerCase()} is taken by wave ${taken[kind]}`, `${KIND[kind][2]}这次给了波次 ${taken[kind]}`);
      return h("div", {}, h("span", { text: t(`Wave ${i}`, `波次 ${i}`) }), h("div", {}, queue.map((one, k) => block(one, k ? "later" : goes ? "goes" : "held"))), h("em", { class: goes ? "goes" : "", text: why }));
    }));
    units.replaceChildren(h("div", {}, h("span", { text: t("Cycle", "周期") }), Array.from({ length: LAST }, (_, c) => h("b", { class: c + 1 === cycle ? "latest" : "", text: c + 1 }))),
      ...Object.entries(KIND).map(([kind, [, colour, name]]) => h("div", {}, h("span", { text: name }), log.map((sent, c) => h("i", kind in sent ? { style: `background:${colour}`, class: c + 1 === cycle ? "latest" : "", text: sent[kind], title: t(`Wave ${sent[kind]}`, `波次 ${sent[kind]}`) } : {})), Array.from({ length: LAST - cycle }, () => h("i", { class: "ahead" })))));
    const sent = Object.keys(log.at(-1) ?? {}).length;
    words.replaceChildren(h("b", { text: cycle ? t(`Cycle ${cycle}: ${sent} sent. `, `第 ${cycle} 个周期：发了 ${sent} 条。`) : t("Nothing sent yet. ", "还没有开始。") }),
      done ? t("All 16 instructions are out after 9 cycles. The vector unit had work in each of them, although every wave had to wait at some point.", "9 个周期发完了 16 条指令。每个波次都等过，向量单元却一个周期也没有空着。") : t("Above, the framed instructions go next.", "上面带白框的指令，下一个周期发出去。"));
    press.textContent = done ? t("Again", "重来") : t("Next cycle", "下一个周期");
  }
  const reset = () => { waves = START.map((queue) => ({ queue: [...queue], ready: 0 })); cycle = 0; log = []; draw(); };
  function next() {
    if (cycle === LAST) return reset();
    const taken = plan(), from = [...box.querySelectorAll("i.goes")].map((one) => one.getBoundingClientRect());
    ++cycle; log.push(taken);
    // In the order of the waves, as the framed blocks are.
    const order = Object.entries(taken).sort((a, b) => a[1] - b[1]).map(([kind]) => kind);
    for (const [kind, i] of Object.entries(taken)) { waves[i].queue.shift(); if (kind === "m") waves[i].ready = cycle + 1 + AWAY; }
    draw();
    if (still()) return;
    order.forEach((kind, k) => {
      const cell = units.children[1 + Object.keys(KIND).indexOf(kind)].children[cycle], to = cell.getBoundingClientRect();
      cell.animate([{ transform: `translate(${from[k].left - to.left}px, ${from[k].top - to.top}px)` }, { transform: "none" }], { duration: 600, easing: "ease-in-out" });
    });
  }
  reset();
  const step = (en, zh) => h("h4", { text: t(en, zh) });
  return h("div", { class: "dark" }, h("p", { text: t("Each unit takes one instruction per cycle. Press the button and follow where the framed instructions go.", "每种单元每个周期只收一条指令。按按钮，看带白框的指令飞到哪里。") }),
    step("Waves, with the instructions they still have to do", "波次，和它们还没发的指令"), box,
    h("div", { class: "row" }, press), step("Units, with the number of the wave they worked for", "单元，格子里是它为哪个波次干活"), units, words,
    h("p", { class: "small light", text: t(`After a load the wave waits for its data. Here that takes ${AWAY} cycles, in reality hundreds.`, `发出读内存以后，波次要等数据回来。这里只画 ${AWAY} 个周期，实际是几百个。`) }));
}

/* 7. EXEC */
function mask() {
  let on = Array.from({ length: 32 }, (_, i) => i % 3 !== 0);
  const box = h("div", {}), words = note();
  const draw = () => {
    const yes = on.filter(Boolean).length, sides = [[t("if side, 10 instructions", "if 那边，10 条指令"), (i) => on[i], yes], [t("else side, 10 instructions", "else 那边，10 条指令"), (i) => !on[i], 32 - yes]];
    box.replaceChildren(...sides.map(([name, lit, n]) => h("div", { class: "waverow wide" }, h("span", { text: name }), n ? h("div", { class: "lamps" }, on.map((_, i) => h("i", { class: lit(i) ? "lit" : "off", onclick: () => { on[i] = !on[i]; draw(); } }))) : h("em", { text: t("skipped, no lane wants it", "跳过，没有通道要走") }))));
    const paid = (yes ? 10 : 0) + (yes < 32 ? 10 : 0);
    words.replaceChildren(h("b", { text: t(`${paid} instructions, ${Math.round((320 / (paid * 32)) * 100)} % of the lanes used. `, `${paid} 条指令，通道用了 ${Math.round((320 / (paid * 32)) * 100)} %。`) }), paid === 10 ? t("All agree, so the other side costs nothing.", "大家意见一致，另一边不花时间。") : t("One lane that differs is enough to pay for both sides.", "只要有一条通道不同，两边的时间都要付。"));
  };
  const set = (make) => { on = on.map((_, i) => make(i)); draw(); };
  draw();
  return h("div", { class: "dark" }, h("p", { text: t("Each row is one side of the if, each block one of the 32 lanes. Yellow lanes compute, red ones are switched off but the time passes for them too. Click a lane to change its condition.", "每一行是 if 的一边，每个小格是 32 条通道里的一条。黄色的在算，红色的关着，但时间照样花掉。点一条通道，可以改变它的条件。") }), box, words, h("div", { class: "row" }, [[t("Mixed", "混在一起"), (i) => i % 3 !== 0], [t("Only one differs", "只有一条不同"), (i) => i !== 9], [t("All agree", "全都一致"), () => true]].map(([text, make]) => h("button", { type: "button", text, onclick: () => set(make) }))));
}

/* 8. The way to memory */
const ladder = () => h("div", { class: "dark" }, h("p", { text: t("How long until a value can be used? The longer the bar, the longer the wait after asking. From top to bottom the data are farther away.", "从要一个数到能用它，要等多久？横条越长，等得越久。从上到下，数据离得越来越远。") }), [[t("Next vector instruction", "下一条向量指令"), CHIP.valuWait, "#ffd035", t("in the wave", "波次自己")], [t("Shared memory", "共享内存"), CHIP.ldsWait, "#3fc9ae", "64 KiB / CU"], ["L0", CHIP.wait.L0, "#cdd8ff", "32 KiB / CU"], ["GL1", CHIP.wait.GL1, "#a9baff", t("256 KiB / 3 WGPs", "256 KiB / 3 个 WGP")], ["L2", CHIP.wait.L2, "#7f9bff", "2 MiB"], [t("DRAM", "内存"), CHIP.wait.DRAM, "#ff8f5a", t("shared with the CPU", "和 CPU 共用")]]
  .map(([name, wait, tone, size]) => h("div", { class: "bar" }, h("span", {}, name, h("small", { text: size })), h("div", {}, h("i", { style: `width:${(wait / CHIP.wait.DRAM) * 100}%;background:${tone}` })), h("b", { text: t(`${wait} cycles`, `${wait} 个周期`) }))));

/* 9. Banks */
function banks() {
  const MOST = 8, box = h("div", { class: "banks" }), words = note();
  const draw = (step) => {
    const lines = Array.from({ length: 32 }, () => []);
    for (let thread = 0; thread < 32; ++thread) lines[(thread * step) % 32].push(thread);
    const worst = Math.max(...lines.map((line) => line.length)), used = lines.filter((line) => line.length).length;
    const row = (name, cells) => h("div", {}, h("span", { text: name }), h("div", {}, cells));
    box.replaceChildren(row(t("Bank", "存储体"), lines.map((_, bank) => h("b", { text: bank }))),
      ...Array.from({ length: Math.min(worst, MOST) }, (_, cycle) => row(t(`Cycle ${cycle + 1}`, `周期 ${cycle + 1}`), lines.map((line, bank) => cycle in line ? h("i", { class: "gives", title: t(`Bank ${bank} gives thread ${line[cycle]} its number`, `存储体 ${bank} 给线程 ${line[cycle]} 一个数`), text: line[cycle] }) : h("i")))),
      worst > MOST ? h("p", { text: t(`… and so on until cycle ${worst}`, `……这样一直到第 ${worst} 个周期`) }) : "");
    words.replaceChildren(h("b", { text: worst === 1 ? t("1 cycle. ", "1 个周期。") : t(`${worst} cycles. `, `${worst} 个周期。`) }), worst === 1 ? t("Every thread asks another bank, so all get their number at once.", "每个线程找的存储体都不同，所以大家同时拿到。") : used === 1 ? t("All 32 threads ask bank 0 and get their numbers one after another. The other 31 banks have nothing to do.", "32 个线程都找 0 号存储体，只能一个一个地拿。其他 31 个没有事做。") : t(`Only ${used} banks are asked, each by ${worst} threads that have to queue.`, `只有 ${used} 个存储体有人找，每个有 ${worst} 个线程在排队。`));
  };
  draw(1);
  return h("div", { class: "dark" }, h("p", { text: t("Think of 32 drawers, called banks. Each gives one number per cycle. a[0] is in drawer 0, a[1] in drawer 1, and a[32] in drawer 0 again. A yellow block is a thread that gets its number. Fewer rows are better.", "想成 32 个抽屉，正式名字叫存储体。每个抽屉每个周期只给一个数。a[0] 在 0 号，a[1] 在 1 号，a[32] 又回到 0 号。黄色的格子是拿到数的线程，行数越少越好。") }),
    choice(t("Thread i reads", "线程 i 读"), [1, 2, 8, 32, 33].map((step) => [step, step === 1 ? "a[i]" : `a[${step} * i]`]), 1, draw), box, words);
}

const table = (head, rows) => h("div", { class: "scroll" }, h("table", { class: "plain" }, h("thead", {}, h("tr", {}, head.map((text) => h("th", { scope: "col", text })))), h("tbody", {}, rows.map(([first, ...rest]) => h("tr", {}, h("th", { scope: "row", text: first }), rest.map((text) => h("td", { text })))))));

// [id, title, the one thing to remember, what a CPU core does instead, figure]. The first part is the thread to follow, the rest can wait.
const chapters = () => [
  ["bargain", t("Why a GPU looks the way it does", "GPU 为什么长成这样"),
    t("Data takes hundreds of cycles to arrive. A GPU does not make the wait shorter. It lets others compute in the meantime.", "拿数据要等几百个周期。GPU 不缩短等待，而是让别人在这段时间里计算。"),
    t("makes the wait itself shorter, with large caches, branch prediction and out-of-order execution.", "想办法让等待变短：大缓存、分支预测、乱序执行。"),
    bargain],
  ["words", t("Thread, wave, lane, workgroup", "线程、波次、通道、工作组"),
    t("You write the program of one thread. The hardware ties 32 of them together (64 is possible too) and runs them as one wave.", "你写的是一个线程的程序。硬件把 32 个线程捆在一起跑（也可以是 64 个），叫一个波次。"),
    t("runs each thread on its own.", "每个线程单独跑。"),
    finder],
  ["alus", t("Two kinds of ALU: vector and scalar", "两种 ALU：向量和标量"),
    t("What differs from thread to thread goes to the vector unit, 32 results at once. What is the same for all goes to the scalar unit, once. The compiler decides.", "每个线程不一样的值，由向量单元一次算 32 个。大家都一样的值，由标量单元算一次。由编译器决定。"),
    t("computes one value at a time, unless you ask for AVX.", "平时一次算一个数，除非你特意用 AVX。"),
    alus],
  ["registers", t("Registers decide how many waves fit", "寄存器决定放得下几个波次"),
    t("A register holds values, it does not compute. A vector register has room for 32 numbers, one for each thread. A wave takes as many registers as the shader needs at its most crowded moment.", "寄存器只存数，不会算。一个向量寄存器存 32 个数，每个线程一个。shader 最挤的那一刻要几个，波次就从头到尾占几个。"),
    t("saves the registers to memory when it changes threads. A GPU never does, so changing waves costs nothing.", "换线程时要把寄存器存进内存。GPU 从不这样做，所以换波次不花时间。"),
    registers],
  ["cycle", t("Who computes in this cycle", "这个周期轮到谁算"),
    t("The compiler decides which unit an instruction needs. The hardware decides in every cycle which wave may send its next one.", "一条指令去哪种单元，编译时就定了。每个周期轮到哪个波次，由硬件来选。"),
    t("takes several instructions per cycle from the same thread.", "每个周期从同一个线程里取出好几条指令。"),
    cycles],
  ["waits", t("Where a wave stops and waits", "波次在哪里停下来等"),
    t("A load does not stop the wave. The compiler puts an s_waitcnt in front of the first instruction that needs the data, and there it stops.", "读取本身不会让波次停下。编译器在第一条要用数据的指令前面放一条 s_waitcnt，波次停在那里。"),
    t("finds out by itself which instructions have to wait.", "由硬件自己找出哪些指令要等。"),
    () => h("div", { class: "dark" }, code("rdna3", "buffer_load_b32 v1, v0, s[8:11], 0 offen", "buffer_load_b32 v2, v0, s[12:15], 0 offen", "s_waitcnt vmcnt(0)", "v_fmac_f32_e32 v2, s3, v1"), note(t("Two loads leave one right after the other. The wave stops at s_waitcnt until both are back, then it multiplies and adds. Two loads, but only one wait.", "两条读取紧挨着发出去。波次停在 s_waitcnt，两个都回来了才做乘加。读了两次，只等一次。")))],
  ["memory", t("Caches: for bandwidth, not for speed", "缓存：为了省带宽，不是为了快"),
    t("What was read once stays in the caches for a while, and the hardware takes care of that. Even the nearest one is slow, but what it holds need not come from DRAM again.", "读过的数据会在缓存里留一阵，这由硬件自动管。最近的缓存也不快，但它里面有的，就不用再从内存搬一次。"),
    t("has an L1 that answers within a few cycles.", "L1 几个周期就有回答。"),
    ladder],
  ["exec", t("Branches: both sides cost time", "分支：两边都要花时间"),
    t("The 32 lanes of a wave cannot part. If they disagree at an if, the wave goes through both sides, and those who do not take part are switched off.", "一个波次的 32 条通道不能分开走。在 if 处意见不一致，波次就把两边都走一遍，不参加的通道先关掉。"),
    t("lets each thread jump where it wants, and guesses the way in advance.", "让每个线程各走各的，还会提前猜往哪走。"),
    mask],
  ["lds", t("Shared memory: read neighbours", "共享内存：挨着读最快"),
    t("You fill shared memory yourself, for the threads of one workgroup. It is fastest when neighbouring threads read neighbouring numbers.", "共享内存由你自己放数据进去，给同一个工作组用。相邻的线程读相邻的数，就是最快的。"),
    t("has nothing like it.", "没有对应的东西。"),
    banks],
  ["tree", t("How it is put together", "怎样拼在一起"),
    t("6 WGPs × 2 CUs × 2 SIMDs × 32 lanes = 768 lanes. With 16 slots on each SIMD there is room for 384 waves.", "6 个 WGP × 2 个 CU × 2 个 SIMD × 32 条通道 = 768 条通道。每个 SIMD 有 16 个波次位，一共放得下 384 个波次。"),
    t("runs 2 threads. The Ryzen on the same chip has 8 of these cores.", "跑 2 个线程。同一颗芯片上的 Ryzen 有 8 个这样的核。"),
    () => table([t("AMD says", "AMD 的叫法"), t("NVIDIA says", "NVIDIA 的叫法"), t("Vulkan says", "Vulkan 的叫法"), t("Think of", "可以想成")], [
      ["WGP", "SM (streaming multiprocessor)", "–", t("a pair of cores with a scratchpad", "一对核，带一块暂存器")], ["CU", t("half an SM", "半个 SM"), "–", t("a core", "一个核")], ["SIMD", t("sub-core, partition", "sub-core，分区"), "–", t("a very wide vector unit with 16-way hyper-threading", "很宽的向量单元，带 16 路超线程")],
      [t("wave", "wave（波次）"), "warp", "subgroup", t("a hardware thread", "一个硬件线程")], [t("lane", "lane（通道）"), t("CUDA core, lane", "CUDA core，lane"), "subgroup invocation", t("one element of a vector register", "向量寄存器里的一个元素")], [t("workgroup", "workgroup（工作组）"), "thread block", "workgroup", t("threads that share a scratchpad", "共用一块暂存器的线程")],
      ["LDS", "shared memory", "shared", t("a scratchpad", "暂存器")], ["VGPR / SGPR", "register / uniform register", "–", t("vector / scalar register", "向量寄存器 / 标量寄存器")]])],
  ["dispatcher", t("Who hands out the work", "活由谁来分"),
    t("The dispatcher puts whole workgroups wherever there is room. A wave stays in its place until it ends.", "派发器哪里有空，就把整个工作组放到哪里。波次在自己的位置上一直待到结束。"),
    t("gets its threads from the operating system, which may move them at any time.", "由操作系统分给它线程，随时还可以搬走。"),
    () => h("p", {}, h("a", { class: "main", href: "#labs/room", text: t("See what fits at once", "去看一次放得下多少") }))],
  ["special", t("Three special cases of the vector unit", "向量单元的三个特例"),
    t("An ordinary vector instruction takes the unit for one cycle. These three are different.", "一条普通的向量指令占单元一个周期。这三种不一样。"),
    t("has separate units for division, vectors and, on newer chips, matrices.", "除法、向量各有单元，较新的芯片还有矩阵单元。"),
    () => table([t("What", "是什么"), t("How fast", "多快"), t("Good to know", "要知道的")], [
      [t("Dual issue, v_dual_…", "双发射，v_dual_…"), t("2 instructions per cycle", "每周期 2 条"), t("Only in waves of 32, and only for pairs the compiler finds.", "只有 32 宽的波次可以，要编译器配得出对。")],
      [t("Special functions: sqrt, sin, 1/x", "特殊函数：sqrt、sin、1/x"), t("4 cycles for 32 lanes", "32 条通道要 4 个周期"), t("Their unit has only 8 lanes.", "它们的单元只有 8 条通道。")],
      [t("Matrix multiply, v_wmma_…", "矩阵乘，v_wmma_…"), t("4096 multiply-adds in 34 cycles", "34 个周期做 4096 次乘加"), t("120 per cycle, against 32 for ordinary multiply-adds. In Vulkan: cooperative matrices.", "平均每周期 120 次，普通乘加是 32 次。在 Vulkan 里叫 cooperative matrix。")]])],
];
const MAIN = 7;

export function drawBasics() {
  const all = chapters();
  const list = (from, to) => h("ol", { start: from + 1 }, all.slice(from, to).map(([id, title]) => h("li", {}, h("a", { href: `#basics/${id}`, text: title }))));
  const chapter = ([id, title, gist, cpu, figure], i) => {
    const terms = TERMS.filter(([where]) => where === id);
    return h("section", { class: "chapter", id: `basics-${id}` }, h("h2", {}, h("span", { text: i + 1 }), title), h("p", { class: "gist", text: gist }), h("p", { class: "cpu" }, h("b", { text: t("A CPU core ", "CPU 的一个核：") }), cpu), figure(),
      terms.length ? h("details", { class: "terms" }, h("summary", { text: t("Words: ", "词汇：") + terms.map(([, en, zh]) => t(en, zh)).join(t(", ", "、")) }), h("dl", {}, terms.map(([, en, zh, , enText, zhText]) => h("div", {}, h("dt", { text: t(en, zh) }), h("dd", { text: t(enText, zhText) }))))) : "");
  };
  const main = t("The main thread", "主线"), later = t("Details for later", "细节，以后再看");
  $("basics-here").replaceChildren(
    h("h1", { text: t("How a GPU works, if you know a CPU", "懂 CPU 的人，怎样看懂 GPU") }),
    h("p", { class: "lead", text: t("The example is the Radeon 780M. Waiting for data takes long, so it keeps many waves of threads at hand. Registers decide how many fit, and the hardware picks one in every cycle.", "以 Radeon 780M 为例。等数据很久，所以 GPU 手上放着很多波次，也就是一捆捆的线程。放得下几个，看寄存器。每个周期轮到谁，由硬件来选。") }),
    h("nav", { class: "contents", "aria-label": t("Chapters", "小节") }, h("div", {}, h("h3", { text: main }), list(0, MAIN)), h("div", {}, h("h3", { text: later }), list(MAIN))),
    ...all.slice(0, MAIN).map(chapter), h("h2", { class: "part", text: later }), ...all.slice(MAIN).map((one, i) => chapter(one, i + MAIN)),
    h("section", { class: "chapter" }, h("h2", { text: t("Now watch it all at work", "现在看它们一起干活") }), h("p", { text: t("The best next step is to watch a shader run: 512 workgroups on the whole GPU, down to the number in each lane.", "下一步最值得看的是一个 shader 的运行：512 个工作组跑在整块 GPU 上，一直看到每条通道里的数。") }),
      h("div", { class: "row" }, h("a", { class: "main", href: "#execute/escape", text: t("Watch lanes go out one by one", "看通道一条一条灭掉") }), h("a", { class: "main plainer", href: "#chip", text: t("Look at the chip", "去看芯片") }), h("a", { class: "main plainer", href: "#quiz", text: t("Test yourself", "做测验") }))));
}

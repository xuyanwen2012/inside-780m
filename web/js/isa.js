// Reads the machine code of RDNA3 as Mesa prints it: which unit runs each instruction, and what it does.

import { t } from "./lang.js";

export const UNITS = {
  valu: { get name() { return t("Vector unit", "向量单元"); } },
  salu: { get name() { return t("Scalar unit", "标量单元"); } },
  lds: { get name() { return t("Shared mem", "共享内存"); } },
  vmem: { get name() { return t("Load/store", "取数单元"); } },
  smem: { get name() { return t("Scalar cache", "标量缓存"); } },
  wait: { get name() { return t("Wait", "等待"); } },
  hint: { get name() { return t("Hint", "提示"); } },
  end: { get name() { return t("End", "结束"); } },
};

function registers(text) {
  const found = [];
  for (const [, kind, one, from, to] of text.matchAll(/\b([vs])(?:(\d+)|\[(\d+):(\d+)\])/g))
    for (let i = +(one ?? from); i <= +(one ?? to); ++i) found.push(kind + i);
  for (const [name] of text.matchAll(/\b(vcc|exec|m0)/g)) found.push(name);
  return found;
}

const words = (op) => {
  const size = op.match(/_b(\d+)$/) ?? op.match(/_[uif](8|16|32)$/);
  return size ? Math.max(1, size[1] / 32) : 1;
};

/** What the unit has to do: {unit, matrix, trans, load, store, bytes}. */
function classify(op) {
  if (op === "s_endpgm") return { unit: "end" };
  if (op === "s_barrier") return { unit: "wait", barrier: true };
  if (/^s_wait/.test(op)) return { unit: "wait" };
  if (/^s_(delay_alu|clause|nop|sendmsg|inst_prefetch|set_inst|code_end|ttrace|sleep)/.test(op)) return { unit: "hint" };
  if (/^s_c?branch/.test(op)) return { unit: "salu", branch: true };
  if (/^s_(buffer_)?load/.test(op)) return { unit: "smem", load: true };
  if (/^s_/.test(op)) return { unit: "salu" };
  if (/^v_wmma/.test(op)) return { unit: "valu", matrix: true };
  if (/^v_(rcp|rsq|sqrt|exp|log|sin|cos)/.test(op)) return { unit: "valu", trans: true };
  if (/^v_/.test(op)) return { unit: "valu" };
  if (/^ds_/.test(op)) return { unit: "lds", load: !/store/.test(op), store: /store/.test(op), words: words(op) };
  if (/^(buffer|image|global|flat|scratch|tbuffer)_/.test(op)) {
    const store = /store/.test(op);
    return { unit: "vmem", load: !store, store, words: /^image/.test(op) ? 2 : words(op) };
  }
  return { unit: "salu" };
}

export function parse(text) {
  const code = [], labels = {};
  for (const line of text.split("\n")) {
    const label = line.match(/^(BB\d+):/);
    if (label) { labels[label[1]] = code.length; continue; }
    const found = line.trim().match(/^(\S+)\s*(.*)$/);
    if (!found) continue;
    const [, op, rest] = found;
    const about = classify(op);
    const halves = `${op} ${rest}`.split("::").map((half) => half.trim().replace(/^\S+\s*/, ""));
    const reads = [], writes = [];
    for (const half of halves) {
      const operands = half.split(/,\s*/);
      const keeps = /fmac|dot2c|wmma/.test(op); // the target is also a source
      const targets = about.store || /^(s_cmp|s_bitcmp)/.test(op) ? 0 : /^v_cmpx/.test(op) ? 0 : 1;
      if (about.unit === "wait" || about.unit === "hint" || about.branch) continue;
      operands.slice(0, targets).forEach((one) => writes.push(...registers(one)));
      operands.slice(keeps ? 0 : targets).forEach((one) => reads.push(...registers(one)));
    }
    if (/^v_cmpx/.test(op) || /saveexec/.test(op)) writes.push("exec");
    code.push({ at: code.length, op, rest, text: `${op} ${rest}`.trim(), reads, writes, ...about });
  }
  for (const one of code) if (one.branch) one.target = labels[one.rest.trim()] ?? one.at + 1;
  // Which waits stand for memory, and how many operations may stay under way.
  for (const one of code) {
    const waits = {};
    for (const [, counter, left] of one.text.matchAll(/(vmcnt|lgkmcnt|vscnt|expcnt)\((\d+)\)/g)) waits[counter] = +left;
    if (/^s_waitcnt_vscnt/.test(one.op)) waits.vscnt = Number(one.rest.split(",").at(-1));
    if (Object.keys(waits).length) one.waits = waits;
  }
  return { code, labels };
}

/** How often each instruction runs in one wave, if every loop goes round `trips` times and every if is entered. */
export function path(code, trips) {
  const order = [], rounds = {};
  for (let at = 0; at < code.length && order.length < 20000; ) {
    const one = code[at];
    order.push(at);
    if (one.unit === "end") break;
    if (one.branch && one.target <= at) {
      rounds[at] = (rounds[at] ?? 0) + 1;
      if (rounds[at] < trips) { at = one.target; continue; }
      rounds[at] = 0;
    } else if (one.op === "s_branch") { at = one.target; continue; }
    ++at;
  }
  return order;
}

// The first pattern that fits: what it does, in English and in Chinese.
const RULES = [
  [/^s_endpgm/, "This wave is done and gives its slot to the next one.", "这个波次做完了，把位置让给下一个波次。"],
  [/^s_sendmsg/, "Gives back the vector registers early. The stores before it are still on their way, but the registers are not needed any more.", "提前归还向量寄存器。后面的写内存还没完成，但寄存器已经用不到了。"],
  [/^s_barrier/, "Waits until all waves of the workgroup get here. This is barrier() in GLSL.", "等同一个工作组的所有波次都走到这里。GLSL 里的 barrier()。"],
  [/^s_waitcnt_depctr/, "Waits for hardware dependencies that the usual wait counters do not cover.", "等普通计数器管不到的硬件依赖。"],
  [/^s_waitcnt_vscnt/, "Waits until the stores before it are done.", "等前面的写内存完成。"],
  [/^s_waitcnt/, (one) => {
    const { vmcnt, lgkmcnt } = one.waits ?? {};
    const left = (n) => (n ? `, except for the last ${n},` : "");
    if (vmcnt !== undefined) return `Stop: wait until the loads before it${left(vmcnt)} have come back. Meanwhile the hardware gives this SIMD to other waves.`;
    if (lgkmcnt !== undefined) return `Stop: wait until the shared memory accesses and scalar loads${left(lgkmcnt)} have come back.`;
    return "Stop: wait until the operations before it are done.";
  }, (one) => {
    const { vmcnt, lgkmcnt } = one.waits ?? {};
    const left = (n) => (n ? `，允许还有 ${n} 次没回来` : "全部回来");
    if (vmcnt !== undefined) return `站住：等前面的读内存${left(vmcnt)}。这段时间，硬件会让别的波次用这个 SIMD。`;
    if (lgkmcnt !== undefined) return `站住：等共享内存或标量读取${left(lgkmcnt)}。`;
    return "站住：等前面的操作完成。";
  }],
  [/^s_delay_alu/, "A hint from the compiler: the next instruction needs an earlier result, so better issue other waves first. Without it the result would still be right.", "编译器的提示：后面那条指令要等前面的结果，先去发别的波次更划算。没有它也不会算错。"],
  [/^s_clause/, "A hint: issue the next loads or stores back to back, with no other wave in between.", "提示：后面几条读写要连着发，不要被别的波次插进来。"],
  [/^s_set_inst_prefetch/, "Tells the hardware how far ahead to fetch code, here for the loop that follows or has just ended.", "告诉硬件提前取多少代码，这里是为了后面或刚结束的循环。"],
  [/^s_and_not1_wrexec/, "Takes the lanes that are done out of the loop: EXEC now holds only those that still have work. SCC says whether any is left.", "让算完的通道离开循环：EXEC 里只剩还有活的通道。SCC 表示还剩不剩。"],
  [/^s_nop/, "Does nothing for a cycle.", "空一拍。"],
  [/^s_load/, "The scalar unit loads descriptors: where a buffer is and how large. Once for the whole wave is enough.", "用标量单元读描述符：buffer 在哪里、有多大。整个波次读一份就够。"],
  [/^s_buffer_load/, "Loads a value that the whole wave shares, through the scalar cache.", "从 buffer 读一个整个波次共用的值，走标量缓存。"],
  [/^s_cbranch_execz/, "Skips the next part if no lane is switched on.", "如果一条通道都没有打开，就跳过下面这一段。"],
  [/^s_cbranch/, (one) => (one.target <= one.at ? "The loop is not finished: jump back for another round." : "Jumps ahead if the condition holds."), (one) => (one.target <= one.at ? "循环还没完，跳回去再来一圈。" : "按条件跳到后面。")],
  [/^s_branch/, "Jumps always.", "直接跳走。"],
  [/^s_mov_b\d+ exec\S* -1$/, "Switches all lanes on again.", "把所有通道重新打开。"],
  [/^s_(mov|or)_b\d+ exec/, "Switches lanes on again, from a list that was kept earlier.", "按之前记下的名单，把通道重新打开。"],
  [/^s_or_b\d+ (\S+), vcc\S*, \1$/, "Adds the lanes that have just met the condition to the list of those that are done.", "把刚满足条件的通道加进“已经做完”的名单。"],
  [/^s_(and_not1|andn2|xor).*exec/, "Swaps sides: switches off the lanes of the if and switches on those of the else.", "换边：关掉走 if 的通道，打开走 else 的通道。"],
  [/saveexec/, "Remembers which lanes are on, then changes which ones are.", "记下现在开着哪些通道，再改变开着的通道。"],
  [/^s_cmp/, "Compares two scalars and leaves the answer in SCC for the jump that follows.", "比较两个标量，结果放进 SCC，给后面的跳转用。"],
  [/^s_mov/, "Copies a scalar.", "复制一个标量。"],
  [/^s_/, "Scalar arithmetic: done once for the whole wave, for example addresses and loop counters.", "标量运算：整个波次只算一次，例如地址和循环次数。"],
  [/^v_wmma/, "One instruction for a whole 16×16×16 matrix multiply, 4096 multiply-adds. It occupies the vector unit for 34 cycles, during which this SIMD can do no other vector work.", "一条指令算完 16×16×16 的矩阵乘，也就是 4096 次乘加。它占住向量单元 34 个周期，这期间同一个 SIMD 算不了别的向量指令。"],
  [/^v_cmpx/, "Each lane compares for itself, and lanes that fail are switched off (it writes EXEC).", "每条通道各自比较，不满足条件的通道直接关掉（改写 EXEC）。"],
  [/^v_cmp/, "Each lane compares for itself. The result is 1 bit per lane.", "每条通道各自比较，结果每条通道 1 位。"],
  [/^v_cndmask/, "Each lane picks one of two values by its own condition, so no jump is needed.", "每条通道按自己的条件二选一。这样就不用跳转。"],
  [/^v_(sqrt|rsq|rcp|exp|log|sin|cos)/, "A special function. This unit has only 8 lanes, so it is 4 times slower than a multiply-add.", "特殊函数。这个单元只有 8 条通道，所以比乘加慢 4 倍。"],
  [/^v_dual/, "Dual issue: two vector instructions paired up and issued in one cycle.", "双发射：两条向量指令配成一对，一个周期一起发。"],
  [/^v_(fma|mad|mac|fmac|fmaak|fmamk)/, "Multiply-add: a × b + c in every lane.", "乘加：a × b + c，每条通道一起算。"],
  [/^v_dot/, "A dot product, then an addition.", "点积，再累加。"],
  [/^v_lshl_add|^v_add_lshl|^v_lshlrev|^v_mad_u32/, "Whole numbers: a shift or a multiplication, some with an addition. Mostly for thread numbers and addresses.", "整数运算：移位或相乘，有的再加一个数。多用来算线程编号和地址。"],
  [/^v_mbcnt/, "Finds out which lane of the wave this is.", "算出自己是波次里的第几条通道。"],
  [/^v_permlane64/, "Swaps the values of the first 32 lanes and the last 32.", "把前 32 条通道和后 32 条通道的值对调。"],
  [/^v_(add|sub|mul|max|min|and|or|xor|xor3|add3)/, "Ordinary vector arithmetic, all lanes at once.", "普通向量运算，每条通道一起算。"],
  [/^v_mov/, "Puts a value into a vector register.", "把一个值放进向量寄存器。"],
  [/^v_/, "Vector arithmetic, all lanes at once.", "向量运算，每条通道一起算。"],
  [/^ds_bpermute/, "Lanes exchange data directly. It uses the wiring of the shared memory unit, but not its storage.", "通道之间直接交换数据，不经过共享内存里的存储。借用的是共享内存单元的线路。"],
  [/^ds_store/, "Every lane writes a number to shared memory.", "每条通道往共享内存写一个数。"],
  [/^ds_load/, "Every lane reads a number from shared memory. It arrives about 50 cycles later.", "每条通道从共享内存读一个数。约 50 个周期后回来。"],
  [/^ds_/, "Works on shared memory.", "共享内存操作。"],
  [/^(buffer|global|tbuffer)_load/, (one) => `Every lane loads ${one.words * 4} bytes. The request looks in L0 first, then GL1, L2 and DRAM. The wave sends it and moves on without waiting.`, (one) => `每条通道读 ${one.words * 4} 字节。请求先查 L0，没有再去 GL1、L2、内存。发出去就走，不停下来等。`],
  [/^(buffer|global|tbuffer)_store/, (one) => `Every lane stores ${one.words * 4} bytes, straight to L2. The wave sends it and moves on.`, (one) => `每条通道写 ${one.words * 4} 字节，直接送到 L2。发出去就走。`],
  [/atomic/, "An atomic operation. It happens in L2, so all WGPs see the same value.", "原子操作，在 L2 里做，所以所有 WGP 看到同一个值。"],
  [/^image/, "Reads or writes an image.", "读写图像。"],
];

export function explain(one) {
  const [, en, zh] = RULES.find(([pattern]) => pattern.test(one.text)) ?? [null, "", ""], text = t(en, zh);
  return typeof text === "function" ? text(one) : text;
}

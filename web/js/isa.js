// Reads the machine code of RDNA3 as Mesa prints it: which unit runs each instruction, and what it does.

export const UNITS = {
  valu: { name: "向量单元", short: "VALU" },
  salu: { name: "标量单元", short: "SALU" },
  lds: { name: "共享内存", short: "LDS" },
  vmem: { name: "取数单元", short: "VMEM" },
  smem: { name: "标量缓存", short: "SMEM" },
  wait: { name: "等待", short: "等" },
  hint: { name: "给硬件的提示", short: "提示" },
  end: { name: "结束", short: "完" },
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
  // Which lanes are switched on: all, those of the if, or those of the else.
  let lanes = "all";
  for (const one of code) {
    one.lanes = lanes;
    if (/^v_cmpx|s_and_saveexec/.test(one.op)) lanes = "if";
    else if (/^s_(and_not1|andn2|xor|or_saveexec)/.test(one.op) && /exec/.test(one.rest)) lanes = "else";
    else if (/^s_(mov|or)_b/.test(one.op) && /^exec/.test(one.rest)) lanes = "all";
  }
  // Which waits stand for memory, and how many operations may stay under way.
  for (const one of code) {
    const waits = {};
    for (const [, counter, left] of one.text.matchAll(/(vmcnt|lgkmcnt|vscnt|expcnt)\((\d+)\)/g)) waits[counter] = +left;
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

const RULES = [
  [/^s_endpgm/, "这个波次做完了，把位置让给下一个波次。"],
  [/^s_sendmsg/, "提前归还向量寄存器。后面的写内存还没完成，但寄存器已经用不到了。"],
  [/^s_barrier/, "等同一个工作组的所有波次都走到这里。GLSL 里的 barrier()。"],
  [/^s_waitcnt_depctr/, "等前面的特殊函数写完结果。"],
  [/^s_waitcnt_vscnt/, "等前面的写内存完成。"],
  [/^s_waitcnt/, (one) => {
    const { vmcnt, lgkmcnt } = one.waits ?? {};
    const left = (n) => (n ? `，允许还有 ${n} 次没回来` : "全部回来");
    if (vmcnt !== undefined) return `站住：等前面的读内存${left(vmcnt)}。这段时间，硬件会让别的波次用这个 SIMD。`;
    if (lgkmcnt !== undefined) return `站住：等共享内存或标量读取${left(lgkmcnt)}。`;
    return "站住：等前面的操作完成。";
  }],
  [/^s_delay_alu/, "编译器的提示：后面那条指令要等前面的结果，先去发别的波次更划算。没有它也不会算错。"],
  [/^s_clause/, "提示：后面几条读写要连着发，不要被别的波次插进来。"],
  [/^s_nop/, "空一拍。"],
  [/^s_load/, "用标量单元读描述符：buffer 在哪里、有多大。整个波次读一份就够。"],
  [/^s_buffer_load/, "从 buffer 读一个整个波次共用的值，走标量缓存。"],
  [/^s_cbranch_execz/, "如果一条通道都没有打开，就跳过下面这一段。"],
  [/^s_cbranch/, (one) => (one.target <= one.at ? "循环还没完，跳回去再来一圈。" : "按条件跳到后面。")],
  [/^s_branch/, "直接跳走。"],
  [/^s_(and_not1|andn2|xor).*exec/, "换边：关掉走 if 的通道，打开走 else 的通道。"],
  [/saveexec/, "记下现在开着哪些通道，再关掉不满足条件的。"],
  [/^s_cmp/, "比较两个标量，结果放进 SCC，给后面的跳转用。"],
  [/^s_mov/, "复制一个标量。"],
  [/^s_/, "标量运算：整个波次只算一次，例如地址和循环次数。"],
  [/^v_wmma/, "一条指令算完 16×16×16 的矩阵乘，也就是 4096 次乘加。它占住向量单元 34 个周期，这期间同一个 SIMD 算不了别的向量指令。"],
  [/^v_cmpx/, "每条通道各自比较，不满足条件的通道直接关掉（改写 EXEC）。"],
  [/^v_cmp/, "每条通道各自比较，结果每条通道 1 位。"],
  [/^v_cndmask/, "每条通道按自己的条件二选一。这样就不用跳转。"],
  [/^v_(sqrt|rsq|rcp|exp|log|sin|cos)/, "特殊函数。这个单元只有 8 条通道，所以比乘加慢 4 倍。"],
  [/^v_dual/, "双发射：两条向量指令配成一对，一个周期一起发。"],
  [/^v_(fma|mad|mac|fmac|fmaak|fmamk)/, "乘加：a × b + c，32 条通道一起算。"],
  [/^v_dot/, "点积，再累加。"],
  [/^v_lshl_add|^v_add_lshl|^v_lshlrev|^v_mad_u32/, "算地址：下标乘以每个元素的字节数，再加偏移。"],
  [/^v_mbcnt/, "算出自己是波次里的第几条通道。"],
  [/^v_(add|sub|mul|max|min|and|or|xor|xor3|add3)/, "普通向量运算，32 条通道一起算。"],
  [/^v_mov/, "把一个值放进向量寄存器。"],
  [/^v_/, "向量运算，32 条通道一起算。"],
  [/^ds_bpermute/, "通道之间直接交换数据，不经过共享内存里的存储。借用的是共享内存单元的线路。"],
  [/^v_permlane64/, "把前 32 条通道和后 32 条通道的值对调。"],
  [/^ds_store/, "每条通道往共享内存写一个数。"],
  [/^ds_load/, "每条通道从共享内存读一个数。约 50 个周期后回来。"],
  [/^ds_/, "共享内存操作。"],
  [/^(buffer|global|tbuffer)_load/, (one) => `每条通道读 ${one.words * 4} 字节。请求先查 L0，没有再去 GL1、L2、内存。发出去就走，不停下来等。`],
  [/^(buffer|global|tbuffer)_store/, (one) => `每条通道写 ${one.words * 4} 字节，直接送到 L2。发出去就走。`],
  [/atomic/, "原子操作，在 L2 里做，所以所有 WGP 看到同一个值。"],
  [/^image/, "读写图像。"],
];

export function explain(one) {
  const rule = RULES.find(([pattern]) => pattern.test(one.text));
  return typeof rule?.[1] === "function" ? rule[1](one) : rule?.[1] ?? "";
}

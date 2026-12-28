// Every question of the page, by what it is about. `right` is the index of the right answer. In both languages: what is
// asked, and the answers to choose from, each with the reason why it is right or wrong.
// The numbers come from the same places as those of the page, see SOURCES.md.
export const QUESTIONS = {
  chip: [
    { right: 0,
      en: ["3 MiB of vector registers, or the L2 cache: which is larger?", [
        ["Registers", "L2 is only 2 MiB. The registers of every wave stay on the chip, so switching waves saves and loads nothing. The price is a register file this large."],
        ["L2", "L2 has 2 MiB. Every SIMD has 128 KiB of vector registers, and 24 of them make 3 MiB."],
        ["Same size", "They are close but not equal: 3 MiB against 2 MiB."],
      ]],
      zh: ["3 MiB 的向量寄存器和 L2 缓存，哪个大？", [
        ["寄存器大", "L2 只有 2 MiB。所有波次的寄存器一直留在片上，换波次时不用存取，代价就是寄存器要这么大。"],
        ["L2 大", "L2 只有 2 MiB。每个 SIMD 有 128 KiB 向量寄存器，24 个加起来是 3 MiB。"],
        ["一样大", "接近，但不相等：3 MiB 对 2 MiB。"],
      ]] },
    { right: 1,
      en: ["With 32 threads per wave, how many threads can be on the GPU at once?", [
        ["768", "768 is the number of lanes, so the threads that can compute in the same cycle. Each SIMD holds up to 16 waves and picks one of them."],
        ["12,288", "384 waves of 32 threads. Only 768 lanes compute in a given cycle. The other threads are there to take over while someone waits."],
        ["98,304", "That would take 128 waves on each SIMD. There are only 16 slots."],
      ]],
      zh: ["每个波次 32 个线程时，GPU 上最多同时有多少个线程？", [
        ["768", "768 是通道数，也就是同一个周期里能算的线程。每个 SIMD 上最多放着 16 个波次，每次挑一个来算。"],
        ["12,288", "384 个波次，每个 32 个线程。每个周期只有 768 条通道在算，其余的线程在旁边，等有人要等待时接上。"],
        ["98,304", "那样每个 SIMD 要放 128 个波次，可是只有 16 个位置。"],
      ]] },
    { right: 0,
      en: ["What is the scarcest resource of the 780M in most large workloads?", [
        ["Memory bandwidth", "16.1 T operations per second against 86.5 GB/s: each byte has to feed about 190 operations. A discrete card has its own, much faster memory."],
        ["The number of lanes", "768 lanes can do far more arithmetic than memory can feed. In large workloads they often wait for data."],
        ["The size of the registers", "3 MiB of registers is a lot, more than L2. They can limit how many waves fit, but that is a matter of the shader, and it can be fixed there."],
      ]],
      zh: ["大程序在 780M 上，最紧的资源通常是什么？", [
        ["内存带宽", "每秒 16.1 万亿次运算，对每秒 86.5 GB：每个字节要供约 190 次运算。独立显卡有自己的、快得多的显存。"],
        ["通道的数量", "768 条通道能做的运算，远远超过内存供得上的数据。大程序里它们常常在等数据。"],
        ["寄存器的大小", "3 MiB 寄存器很多，比 L2 还大。它会限制放得下几个波次，但那取决于 shader 怎么写，改 shader 就能解决。"],
      ]] },
  ],
  front: [
    { right: 0,
      en: ["Why not place half a workgroup first?", [
        ["It would deadlock", "Waves of a group wait for each other at barrier(). The first half would hold its slots while waiting for the second half, which is waiting for slots."],
        ["Addresses would be wrong", "Every thread knows its own number, wherever and whenever it starts. Addresses do not depend on the other half."],
        ["Just to keep it simple", "It is not a matter of taste. With barrier() in the shader, half a group could wait forever."],
      ]],
      zh: ["为什么不能先放半个工作组？", [
        ["会死锁", "组里的波次会在 barrier() 互相等。先放上去的一半占着位置等另一半，另一半又在等位置。"],
        ["会算错地址", "每个线程都知道自己的编号，和什么时候、在哪里开始无关。地址不受另一半影响。"],
        ["只是为了简单", "这不是图省事。shader 里有 barrier() 时，半个组可能永远等下去。"],
      ]] },
    { right: 2,
      en: ["local_size is 64 and you call vkCmdDispatch(8, 8, 1). How many threads run?", [
        ["64", "64 is the number of workgroups, or of threads in one group. You need both, multiplied."],
        ["128", "128 adds the 64 groups and the 64 threads. Every group has 64 threads of its own, so multiply."],
        ["4096", "8 × 8 × 1 = 64 workgroups with 64 threads each."],
      ]],
      zh: ["local_size 是 64，调用 vkCmdDispatch(8, 8, 1)。一共跑多少个线程？", [
        ["64", "64 是工作组的个数，也是一个组里的线程数。两个要相乘。"],
        ["128", "128 是把 64 个组和 64 个线程相加。每个组都有自己的 64 个线程，所以要乘。"],
        ["4096", "8 × 8 × 1 = 64 个工作组，每组 64 个线程。"],
      ]] },
    { right: 0,
      en: ["Which of these can be spread over several WGPs?", [
        ["A dispatch", "A dispatch is split into workgroups, and each of them stays on one WGP. A wave even stays on one SIMD."],
        ["A workgroup", "Its threads share one piece of shared memory, which lies in one WGP. So the whole group has to be there."],
        ["A wave", "A wave executes one instruction for all its threads at once. It lives in one slot of one SIMD until it ends."],
      ]],
      zh: ["下面哪一个可以分散到几个 WGP 上？", [
        ["一个 dispatch", "dispatch 拆成工作组，每个工作组只待在一个 WGP 上。一个波次更是只待在一个 SIMD 上。"],
        ["一个工作组", "它的线程共用一块共享内存，而这块内存在一个 WGP 里，所以整个组都得在那里。"],
        ["一个波次", "一个波次的所有线程一起执行同一条指令。它从头到尾都待在一个 SIMD 的一个位置上。"],
      ]] },
  ],
  wgp: [
    { right: 2,
      en: ["Each group uses 37 KiB of shared memory. How many groups fit on a WGP?", [
        ["4", "4 groups need 4 × 37 = 148 KiB, but there are only 128."],
        ["3", "128 ÷ 37 = 3.5 looks right, but our driver keeps a group on one CU, and a CU has 64 KiB of the 128. Two groups of 37 do not fit into 64."],
        ["2", "One on each CU: 64 ÷ 37 = 1.7, and only whole groups fit. The 27 KiB left on each CU stay unused. Up to 32 KiB per group, 4 would fit."],
      ]],
      zh: ["每组用 37 KiB 共享内存，一个 WGP 最多放几组？", [
        ["4 组", "4 组要 4 × 37 = 148 KiB，可是只有 128 KiB。"],
        ["3 组", "128 ÷ 37 = 3.5，看着对，但我们的驱动让一个组只待在一个 CU 上，而一个 CU 只有 128 KiB 里的 64 KiB。64 里放不下两个 37。"],
        ["2 组", "每个 CU 一组：64 ÷ 37 = 1.7，只能放整组。每个 CU 剩下的 27 KiB 空着。每组不超过 32 KiB 的话，就放得下 4 组。"],
      ]] },
    { right: 1,
      en: ["A group has 256 threads in waves of 32, and each wave uses 128 registers. How many groups fit on a WGP?", [
        ["2", "2 groups are 16 waves, only 4 on each SIMD. The registers are enough for 8."],
        ["4", "A SIMD fits 1024 ÷ 128 = 8 waves, so a CU fits 16. A group has 256 ÷ 32 = 8 waves, so 2 groups on each CU, 4 in all."],
        ["8", "8 groups are 64 waves, 16 on each SIMD. That works up to 64 registers per wave, not with 128."],
      ]],
      zh: ["一组 256 个线程，每个波次 32 个线程、用 128 个寄存器。一个 WGP 放得下几组？", [
        ["2 组", "2 组是 16 个波次，每个 SIMD 才 4 个。寄存器够放 8 个。"],
        ["4 组", "每个 SIMD 放 1024 ÷ 128 = 8 个波次，一个 CU 放 16 个。一组有 256 ÷ 32 = 8 个波次，所以每个 CU 放 2 组，一共 4 组。"],
        ["8 组", "8 组是 64 个波次，每个 SIMD 16 个。每个波次最多用 64 个寄存器才行，128 个放不下。"],
      ]] },
    { right: 1,
      en: ["Each group has only 1 wave, few registers and no shared memory. How many groups fit on a WGP?", [
        ["16", "16 is the number of wave slots of one SIMD. A WGP has 4 SIMDs."],
        ["64", "4 SIMDs with 16 slots each. Nothing else is in the way: in our recording of a matrix multiply, 64 groups were on a WGP at once."],
        ["128", "That is one group for each KiB of shared memory, which these groups do not use. There are not even that many wave slots."],
      ]],
      zh: ["每组只有 1 个波次，寄存器用得少，也不用共享内存。一个 WGP 最多放几组？", [
        ["16 组", "16 是一个 SIMD 的波次位数，而一个 WGP 有 4 个 SIMD。"],
        ["64 组", "4 个 SIMD，每个 16 个波次位。没有别的限制：在矩阵乘的录像里，一个 WGP 上同时有 64 组。"],
        ["128 组", "这是按每 KiB 共享内存放一组算的，可这些组不用共享内存。波次位都没有这么多。"],
      ]] },
  ],
  cu: [
    { right: 1,
      en: ["Two waves of one group run on the two SIMDs of a CU. Through what do they usually exchange data?", [
        ["Vector registers", "A wave can only reach its own registers. To pass a value on, it has to store it somewhere both can read."],
        ["Shared memory", "Both SIMDs reach the 64 KiB of their CU, and a value is back after about 50 cycles. They could also use a buffer and their common L0, but a read from there takes 98 cycles."],
        ["The wave slots", "A slot keeps the program counter and the state of one wave. Other waves cannot read it."],
      ]],
      zh: ["同一组的两个波次在一个 CU 的两个 SIMD 上。它们通常靠什么交换数据？", [
        ["向量寄存器", "波次只碰得到自己的寄存器。要把值交给别人，得先写到两边都读得到的地方。"],
        ["共享内存", "两个 SIMD 都够得着自己 CU 的 64 KiB，约 50 个周期就读回来。也可以走 buffer 和共用的 L0，但从那里读要 98 个周期。"],
        ["波次位", "波次位里放的是一个波次的程序计数器和状态，别的波次读不到。"],
      ]] },
    { right: 1,
      en: ["Both CUs of a WGP keep reading the same 16 KiB table. How many copies are in L0 caches?", [
        ["1", "One copy would need one L0 for the whole WGP. The caches belong to the CUs."],
        ["2", "One per CU. The two SIMDs inside a CU share a copy."],
        ["4", "4 would be one per SIMD. The two SIMDs of a CU share their L0."],
      ]],
      zh: ["一个 WGP 的两个 CU 都反复读同一张 16 KiB 的表。L0 里有几份？", [
        ["1 份", "只有一份的话，整个 WGP 得共用一个 L0。可是 L0 是每个 CU 一个。"],
        ["2 份", "每个 CU 一份。同一个 CU 里的两个 SIMD 共用一份。"],
        ["4 份", "4 份是每个 SIMD 一份。同一个 CU 的两个 SIMD 共用一个 L0。"],
      ]] },
  ],
  simd: [
    { right: 2,
      en: ["For how many cycles does one 16×16×16 matrix multiply occupy a SIMD?", [
        ["1", "It is one instruction, but not one cycle of work. The compiler tool llvm-mca makes the same mistake."],
        ["16", "16 comes from dividing by 256. That number counts the multiply and the add as two operations, so it is 128 multiply-adds per cycle."],
        ["34", "4096 multiply-adds at 128 per cycle take 32 cycles. That is what AMD's calculator says. We measured 34."],
      ]],
      zh: ["一条 16×16×16 的矩阵乘指令，占住一个 SIMD 多少个周期？", [
        ["1 个", "它是一条指令，但不是一个周期的工作量。编译器工具 llvm-mca 也犯同样的错。"],
        ["16 个", "16 是除以 256 得来的。256 把乘和加算成两次运算，换成乘加是每周期 128 次。"],
        ["34 个", "4096 次乘加，每周期做 128 次，要 32 个周期。AMD 的计算器就是这么写的，实测是 34 个。"],
      ]] },
    { right: 1,
      en: ["A wave uses 96 registers. How many such waves fit on a SIMD?", [
        ["8", "8 waves use 768 registers. The other 256 are enough for 2 more."],
        ["10", "1024 ÷ 96 = 10.7, rounded down."],
        ["16", "16 waves would need 1536 registers. A SIMD has 1024 here. The larger RX 7900 XTX does have 1536."],
      ]],
      zh: ["一个波次用 96 个寄存器。一个 SIMD 放得下几个这样的波次？", [
        ["8 个", "8 个波次用 768 个寄存器，剩下的 256 个还够放 2 个。"],
        ["10 个", "1024 ÷ 96 = 10.7，向下取整。"],
        ["16 个", "16 个波次要 1536 个寄存器，这里每个 SIMD 只有 1024 个。更大的 RX 7900 XTX 才有 1536 个。"],
      ]] },
    { right: 1,
      en: ["A shader needs 64 registers. You switch from waves of 32 to waves of 64. How many waves fit on a SIMD now?", [
        ["16", "That was right for waves of 32. Now each wave needs twice the space."],
        ["8", "Each register now holds 64 numbers and takes twice the space, so 8 instead of 16. The number of threads stays the same."],
        ["4", "The space per wave doubles, it does not grow fourfold. 4 would be right with 128 registers."],
      ]],
      zh: ["一个 shader 用 64 个寄存器。波次从 32 宽改成 64 宽，一个 SIMD 现在放得下几个波次？", [
        ["16 个", "这是 32 宽时的答案。现在每个波次占的位置是两倍。"],
        ["8 个", "每个寄存器要存 64 个数，占两倍的位置，所以从 16 个变成 8 个。线程总数没有变。"],
        ["4 个", "每个波次占的位置是两倍，不是四倍。用 128 个寄存器时才是 4 个。"],
      ]] },
    { right: 0,
      en: ["In one cycle, wave A issues a vector instruction. What can wave B on the same SIMD do in that cycle?", [
        ["Issue a load", "A SIMD can issue different kinds of instructions from different waves in the same cycle, but only one wave gets the vector unit."],
        ["Issue another vector instruction", "There is one vector unit per SIMD, and wave A has it in this cycle. Wave B gets its turn in a later one."],
        ["Nothing", "Only the vector unit is taken. Loads, shared memory and scalar instructions have their own way out."],
      ]],
      zh: ["某个周期里，波次 A 发了一条向量指令。同一个 SIMD 上的波次 B 在这个周期能做什么？", [
        ["发一条读取", "一个 SIMD 每个周期可以替不同的波次发不同种类的指令，但向量单元只给一个波次用。"],
        ["也发一条向量指令", "每个 SIMD 只有一个向量单元，这个周期归波次 A。波次 B 要等后面的周期。"],
        ["什么都不能做", "被占的只有向量单元。读写内存、共享内存和标量指令走别的路。"],
      ]] },
  ],
  slots: [
    { right: 0,
      en: ["A wave starts to wait for DRAM. What has to be saved before another wave can run?", [
        ["Nothing", "Everything stays on the chip. A CPU has to save its registers when it switches threads, a SIMD simply picks another slot."],
        ["Its registers", "They stay where they are. That is what the large register file is for, and why each wave has its own part of it."],
        ["Its program counter", "Every slot keeps its own program counter, for as long as the wave lives."],
      ]],
      zh: ["一个波次开始等内存。换别的波次来算之前，要保存什么？", [
        ["什么都不用", "全都留在片上。CPU 切换线程要保存寄存器，SIMD 只是换一个位置来挑。"],
        ["它的寄存器", "寄存器留在原地。寄存器堆做得这么大、每个波次各有一份，就是为了这个。"],
        ["它的程序计数器", "每个波次位都存着自己的程序计数器，直到波次结束。"],
      ]] },
    { right: 1,
      en: ["Each wave uses 256 registers. How many of the 16 slots can be used?", [
        ["2", "2 would mean 512 registers per wave. 256 is the most a wave can have."],
        ["4", "1024 ÷ 256 = 4. The other 12 slots stay empty, so there are few waves to fill the waits."],
        ["16", "16 waves with 256 registers would need 4096. For all 16 slots, a wave may use at most 64."],
      ]],
      zh: ["每个波次用 256 个寄存器。16 个波次位用得上几个？", [
        ["2 个", "2 个意味着每个波次 512 个寄存器。一个波次最多只能用 256 个。"],
        ["4 个", "1024 ÷ 256 = 4。其余 12 个空着，能填补等待的波次就很少。"],
        ["16 个", "16 个波次各用 256 个，要 4096 个寄存器。想用满 16 个位置，每个波次最多用 64 个。"],
      ]] },
  ],
  lanes: [
    { right: 2,
      en: ["One wave runs a long chain of multiply-adds, each using the last result. It is alone on the SIMD. How much of the peak does it reach?", [
        ["All of it", "All of it would need a new instruction every cycle. In a chain, the next one is not ready yet."],
        ["Half", "Half would mean that a result is ready after 2 cycles. It takes 5."],
        ["One fifth", "The result takes 5 cycles, so only every fifth cycle issues an instruction. More waves, or independent chains, fill the gaps."],
      ]],
      zh: ["一个波次在算一长串乘加，每条都用上一条的结果。SIMD 上只有它一个。能达到峰值的多少？", [
        ["全部", "要达到全部，每个周期都得发一条。可是在一串依赖里，下一条还没准备好。"],
        ["一半", "一半意味着结果 2 个周期就能用，实际要 5 个。"],
        ["五分之一", "结果要 5 个周期才出来，所以每 5 个周期才发得出一条。多放几个波次，或者拆成几串互不依赖的计算，就能填上空当。"],
      ]] },
    { right: 2,
      en: ["Inside an if there is expensive code, and only 1 of the 32 lanes needs it. How much time does the wave save?", [
        ["31/32", "That would be true if lanes could run on their own. All 32 follow the same instructions, and the idle ones just write nothing."],
        ["Half", "The time does not depend on how many lanes are active. 1 lane costs as much as 32."],
        ["None", "As long as one lane takes the branch, the whole wave walks through it."],
      ]],
      zh: ["if 里有一段很贵的代码，32 条通道里只有 1 条需要它。整个波次省了多少时间？", [
        ["31/32", "如果每条通道能各走各的，才会这样。32 条通道跟着同一串指令走，不需要的只是不写结果。"],
        ["一半", "时间和有几条通道在干活无关。1 条和 32 条一样贵。"],
        ["一点没省", "只要有一条通道要走这一段，整个波次都要走完。"],
      ]] },
    { right: 1,
      en: ["How much slower is issuing sqrt than issuing a multiply-add?", [
        ["The same", "A multiply-add is computed by 32 lanes at once. The unit for square roots has only 8."],
        ["4 times", "Square roots, reciprocals, sines and the like use a separate unit with only 8 lanes, so 32 lanes take 4 cycles."],
        ["32 times", "32 times would mean one lane after the other. The unit does 8 at a time."],
      ]],
      zh: ["发一条 sqrt 比发一条乘加慢多少？", [
        ["一样快", "乘加是 32 条通道一起算的，算开方的单元只有 8 条。"],
        ["4 倍", "开方、倒数、三角函数走另一个只有 8 条通道的单元，32 条通道要 4 个周期。"],
        ["32 倍", "慢 32 倍意味着一条一条算。这个单元一次算 8 条。"],
      ]] },
  ],
  lds: [
    { right: 1,
      en: ["How many times the bandwidth of DRAM does shared memory have?", [
        ["5×", "5× would be about 430 GB/s. That is far too little for memory that serves 32 lanes in each CU, every cycle."],
        ["50×", "4.1 TB/s against 86.5 GB/s. When tiling, moving data that is used again and again into shared memory pays off."],
        ["500×", "500× would be about 43 TB/s. Even with 32 numbers of 4 bytes per CU and cycle, only about 4.3 TB/s are possible."],
      ]],
      zh: ["共享内存的带宽大约是内存的几倍？", [
        ["5 倍", "5 倍只有约 430 GB/s。每个 CU 每周期能供 32 条通道，远不止这些。"],
        ["50 倍", "4.1 TB/s 对 86.5 GB/s。所以分块时，把反复用的数据先搬进共享内存很划算。"],
        ["500 倍", "500 倍是约 43 TB/s。按每个 CU 每周期 32 个 4 字节的数算，最多也只有约 4.3 TB/s。"],
      ]] },
    { right: 0,
      en: ["32 lanes read box[i], box[i + 1], box[i + 2] and so on. Do they get in each other's way?", [
        ["No", "A new bank starts every 4 bytes, so 32 neighbouring numbers lie in 32 different banks."],
        ["Yes, they all hit one bank", "That happens when the addresses are a multiple of 128 bytes apart. Here they are 4 bytes apart."],
      ]],
      zh: ["32 条通道分别读 box[i]、box[i + 1]、box[i + 2]……它们会互相挡路吗？", [
        ["不会", "每 4 字节换一个存储体，相邻的 32 个数正好在 32 个不同的存储体里。"],
        ["会，都落在一个存储体", "地址相差 128 字节的倍数才会这样。这里只差 4 字节。"],
      ]] },
    { right: 2,
      en: ["32 lanes read a column of a matrix whose rows are 128 bytes long. What happens?", [
        ["As fast as a row", "In a row, neighbours are 4 bytes apart and use 32 banks. In this column they all use the same one."],
        ["Twice as slow", "Twice as slow would be 2 lanes per bank. Here all 32 want the same bank."],
        ["All of them queue at one bank", "128 bytes is 32 banks of 4 bytes, so every row starts at the same bank again. The 32 reads take turns, one per cycle. A row length that is not a multiple of 128 bytes avoids it."],
      ]],
      zh: ["32 条通道去读矩阵的一列，每行正好 128 字节。会怎样？", [
        ["和读一行一样快", "同一行里，相邻的数差 4 字节，用到 32 个存储体。这一列却全用同一个。"],
        ["慢一倍", "慢一倍是每个存储体有 2 条通道。这里 32 条全要同一个。"],
        ["全挤在一个存储体", "128 字节正好是 32 个存储体、每个 4 字节，所以每一行都从同一个存储体开始。32 次读取只能轮流来，每个周期一次。让每行不是 128 字节的倍数就能避开。"],
      ]] },
  ],
  L0: [
    { right: 2,
      en: ["The data is already in L0. How long does a load take?", [
        ["1 cycle", "Not even a multiply-add is that fast: its result takes 5 cycles."],
        ["About 5 cycles", "5 cycles is the wait for a multiply-add, or roughly for the L1 cache of a CPU. A GPU cache is built for many requests, not for a short wait."],
        ["About 98 cycles", "On a CPU an L1 hit takes a few cycles. Here even the nearest cache takes about 98. The GPU hides this by running other waves."],
      ]],
      zh: ["数据已经在 L0 里。读一次要多久？", [
        ["1 个周期", "连乘加都没有这么快：它的结果也要 5 个周期。"],
        ["约 5 个周期", "5 个周期是等一条乘加的时间，也差不多是 CPU 的 L1。GPU 的缓存为大量请求设计，不求等得短。"],
        ["约 98 个周期", "CPU 的 L1 命中只要几个周期，这里最近的缓存也要约 98 个。GPU 靠运行别的波次把它藏起来。"],
      ]] },
    { right: 1,
      en: ["Another thread of your group has just written a buffer element. What do you need before you read it?", [
        ["barrier() is enough", "It makes the waves meet, but a store may still be on its way, and your L0 may hold the old value."],
        ["A coherent buffer, memoryBarrierBuffer() and barrier()", "barrier() only waits until the waves arrive, not until their stores are done. And without coherent your load may find old data in L0."],
        ["Nothing, the caches take care of it", "The L0 caches of different CUs are not kept equal by the hardware. You have to say when it matters."],
      ]],
      zh: ["同组的另一个线程刚写了 buffer 里的一个元素。你要读它，需要什么？", [
        ["barrier() 就够了", "它只让波次会合。写入可能还在路上，你的 L0 里也可能还是旧值。"],
        ["coherent 的 buffer，加 memoryBarrierBuffer() 和 barrier()", "barrier() 只等波次都走到这里，不等它们的写入完成。而且没有 coherent 的话，你可能从 L0 里读到旧数据。"],
        ["什么都不用，缓存会处理", "硬件不会让不同 CU 的 L0 保持一致，需要时你得自己写明。"],
      ]] },
  ],
  GL1: [
    { right: 2,
      en: ["Your shader stores a value. Which cache takes it?", [
        ["L0", "L0 belongs to one CU. If the value stopped there, the other CUs would never see it."],
        ["GL1", "GL1 only holds data for reading. Stores go past it."],
        ["L2", "GL1 is read only. Stores and atomics are completed in L2, where every WGP sees them."],
      ]],
      zh: ["shader 写了一个值。哪一级缓存收下它？", [
        ["L0", "L0 只属于一个 CU。值要是停在那里，别的 CU 就永远看不到。"],
        ["GL1", "GL1 只存供读取的数据，写入会绕过它。"],
        ["L2", "GL1 只读。写入和原子操作都在 L2 完成，所有 WGP 都看得到。"],
      ]] },
    { right: 1,
      en: ["All WGPs read the same 400 KiB table again and again. The two GL1 caches have 512 KiB together. Does the table fit?", [
        ["Yes, 400 is less than 512", "This adds up two caches that do not help each other. A WGP only asks the GL1 of its own half, and there the table meets 256 KiB."],
        ["No", "Each half of the GPU only uses its own 256 KiB. The caches do not add up when everybody reads the same data."],
      ]],
      zh: ["所有 WGP 反复读同一张 400 KiB 的表。两个 GL1 一共 512 KiB，表放得下吗？", [
        ["放得下，400 小于 512", "这是把两个帮不上对方的缓存加在一起。每个 WGP 只问自己那一半的 GL1，那里只有 256 KiB。"],
        ["放不下", "每半块 GPU 只用得上自己那 256 KiB。大家读同样的数据时，容量不能相加。"],
      ]] },
  ],
  L2: [
    { right: 1,
      en: ["A shader keeps re-reading 3 MiB of data. Where does most of it come from?", [
        ["L2", "Only up to 2 MiB. Going through 3 MiB in order, each line is pushed out before it is needed again."],
        ["DRAM", "3 MiB does not fit into the 2 MiB L2, so later data pushes out the earlier data."],
      ]],
      zh: ["一个 shader 反复读 3 MiB 的数据，大多从哪里来？", [
        ["L2", "不超过 2 MiB 才行。按顺序走完 3 MiB，每一行在下次用到之前就被挤出去了。"],
        ["内存", "3 MiB 装不进 2 MiB 的 L2，前面的数据会被后面的挤掉。"],
      ]] },
    { right: 1,
      en: ["A dispatch reads the 1 MiB that the dispatch before it wrote. Once the data is in a buffer with a buffer barrier, once in an image with an image barrier. Which read is faster?", [
        ["The buffer", "The driver uses the barrier to write back and empty the whole L2. Then all of the 1 MiB has to come from DRAM."],
        ["The image", "With RADV a buffer barrier empties L2, so the data comes back from DRAM: 25 µs against 1.3 µs. This is how the driver behaves today, not a law of the hardware. An image barrier does not help a buffer: it covers only its image."],
        ["They are the same", "They should be, but the driver treats them differently, and that makes a factor of about 19 here."],
      ]],
      zh: ["一个 dispatch 读上一个刚写的 1 MiB。一次数据放在 buffer 里，用 buffer barrier；一次放在 image 里，用 image barrier。哪一种读得更快？", [
        ["buffer", "驱动遇到 buffer barrier会把整个 L2 写回并清空，1 MiB 全都要从内存再读。"],
        ["image", "RADV 遇到 buffer barrier 会清空 L2，数据要从内存再读回来：25 µs 对 1.3 µs。这是现在的驱动的做法，不是硬件的规定。image barrier 救不了 buffer：它只管自己的 image。"],
        ["一样", "按理应该一样，但驱动的处理不同，在这里差了约 19 倍。"],
      ]] },
    { right: 0,
      en: ["Every access is a multiple of 1024 bytes away from the last. How much of L2 can they use?", [
        ["512 KiB", "L2 has 4 slices, chosen by bits 8 and 9 of the address. With such a stride these bits never change, so only one slice is used."],
        ["1 MiB", "1 MiB would need two slices. You get that with an odd multiple of 512 bytes."],
        ["2 MiB", "For all 2 MiB, the accesses have to change bits 8 and 9 of the address. A multiple of 1024 leaves both alone."],
      ]],
      zh: ["每次读写都和上一次相隔 1024 字节的倍数。用得上多少 L2？", [
        ["512 KiB", "L2 分 4 片，由地址的第 8、9 位选。这样走，这两位永远不变，只用得上一片。"],
        ["1 MiB", "1 MiB 要用到两片。相隔 512 字节的奇数倍时才是这样。"],
        ["2 MiB", "要用满 2 MiB，地址的第 8、9 位都得变化。1024 的倍数碰不到这两位。"],
      ]] },
  ],
  dram: [
    { right: 0,
      en: ["The weights take 4 GB and are read once per token. How many tokens per second at most?", [
        ["About 22", "86.5 ÷ 4 ≈ 22, no matter how fast the arithmetic is. This is the main problem of running large models on an integrated GPU."],
        ["About 85", "85 is about the bandwidth in GB/s. Each token needs 4 GB of it, so divide by 4."],
        ["About 200", "200 tokens × 4 GB would be 800 GB/s, more than 9 times what this memory can do."],
      ]],
      zh: ["权重有 4 GB，每生成一个 token 要读一遍，每秒最多几个 token？", [
        ["约 22 个", "86.5 ÷ 4 ≈ 22。和算得多快没有关系，这就是核显跑大模型的主要矛盾。"],
        ["约 85 个", "85 差不多是每秒的 GB 数。每个 token 要读 4 GB，还得除以 4。"],
        ["约 200 个", "200 个 token × 4 GB 是 800 GB/s，是这组内存的 9 倍多。"],
      ]] },
    { right: 1,
      en: ["A softmax moves 459 MB. What is the shortest time it can take?", [
        ["0.5 ms", "That would need about 900 GB/s, ten times this memory."],
        ["5.3 ms", "459 MB ÷ 86.5 GB/s = 5.3 ms, whatever the arithmetic costs. Work this out before you optimize any instruction."],
        ["53 ms", "That would be only 8.7 GB/s. It can take that long if something is wrong, but the question is about the shortest time."],
      ]],
      zh: ["一个 softmax 要搬 459 MB。最快要多久？", [
        ["0.5 ms", "那要约 900 GB/s，是这组内存的十倍。"],
        ["5.3 ms", "459 MB ÷ 86.5 GB/s = 5.3 ms，和计算多少无关。优化指令之前先算这一步。"],
        ["53 ms", "那只有 8.7 GB/s。出了问题可能真要这么久，但这里问的是最短时间。"],
      ]] },
    { right: 2,
      en: ["Generating tokens is limited by memory. The weights go from 16 bits to 4 bits. How much faster can it get at most?", [
        ["Not at all", "It would be true if arithmetic were the limit. Here the time goes into reading weights, and there are fewer bytes of them."],
        ["2×", "2× would be the step from 16 to 8 bits. From 16 to 4 there are 4 times fewer bytes."],
        ["4×", "A quarter of the bytes per token, so up to 4 times as many tokens per second, as long as memory stays the limit."],
      ]],
      zh: ["生成 token 受内存限制。权重从 16 位换成 4 位，最多能快多少？", [
        ["不会变快", "如果瓶颈是计算，才会这样。这里时间花在读权重上，而权重的字节变少了。"],
        ["2 倍", "2 倍是从 16 位到 8 位。从 16 位到 4 位，字节少到四分之一。"],
        ["4 倍", "每个 token 只读四分之一的字节，所以最多快 4 倍，前提是瓶颈仍然是内存。"],
      ]] },
    { right: 0,
      en: ["Only 512 bytes are ever on their way from DRAM at the same time. What read speed do you get?", [
        ["About 2.6 GB/s", "Speed is bytes on the way divided by the wait: 512 bytes ÷ 0.2 µs. Full speed needs about 24 KiB on the way, that is, many waves with loads outstanding."],
        ["About 20 GB/s", "For 20 GB/s, about 4 KiB have to be on the way all the time: 20 GB/s × 0.2 µs."],
        ["86.5 GB/s", "That is the limit when enough requests overlap. With 512 bytes, the memory is idle most of the time."],
      ]],
      zh: ["同一时刻只有 512 字节正从内存过来。读取速度是多少？", [
        ["约 2.6 GB/s", "速度 = 在路上的字节 ÷ 等待时间：512 字节 ÷ 0.2 µs。要跑满，路上得有约 24 KiB，也就是很多波次同时有读取没回来。"],
        ["约 20 GB/s", "要 20 GB/s，路上得一直有约 4 KiB：20 GB/s × 0.2 µs。"],
        ["86.5 GB/s", "这是有足够多请求叠在一起时的上限。只有 512 字节时，内存大部分时间闲着。"],
      ]] },
  ],
  cpu: [
    { right: 2,
      en: ["Your GPU benchmark gives different results while something compiles on the CPU. Why?", [
        ["The GPU loses lanes to the CPU", "The lanes belong to the GPU alone. The CPU has its own cores."],
        ["The timestamps are wrong", "They are right. The GPU really does take longer, because data arrives more slowly or the clock drops."],
        ["Both share DRAM bandwidth and power", "The same memory modules and the same 60 W serve both. Keep the CPU idle while you measure."],
      ]],
      zh: ["CPU 上在编译东西时，GPU 测试的结果忽快忽慢。为什么？", [
        ["CPU 占走了 GPU 的通道", "通道只属于 GPU，CPU 有自己的核心。"],
        ["时间戳不准", "时间戳没有错。GPU 真的变慢了，因为数据来得慢，或者时钟降了。"],
        ["两边共用内存带宽和功耗", "同一组内存条、同一个 60 W 供着两边。测量时让 CPU 空闲。"],
      ]] },
    { right: 0,
      en: ["The CPU has just filled a buffer. What does the 780M need before it can read it that a discrete card does?", [
        ["Less: no copy over PCIe", "Both processors use the same DRAM. You still need the right synchronization, but the bytes can stay where they are."],
        ["More: a copy into VRAM", "There is no VRAM of its own. The driver reports memory heaps for the GPU, but they lie in the same DRAM."],
        ["The same", "A discrete card usually copies the data over PCIe into its own memory first. This step can be left out here."],
      ]],
      zh: ["CPU 刚填好一个 buffer。和独立显卡比，780M 要读它，准备工作更多还是更少？", [
        ["更少：不用经过 PCIe 复制", "两边用的是同一组内存。同步仍然要做对，但数据可以留在原地。"],
        ["更多：要复制到显存", "它没有自己的显存。驱动会报告给 GPU 用的内存堆，但它们也在同一组内存条上。"],
        ["一样", "独立显卡通常要先经过 PCIe 把数据复制到自己的显存。这里可以省掉这一步。"],
      ]] },
  ],
  axpy: [
    { right: 1,
      en: ["All data comes from DRAM. If you go from 4 waves to 16, does the vector unit get busy?", [
        ["Yes, more than half the time", "More waves only help while there is bandwidth left. This shader needs 12 bytes for each multiply-add, so memory is full long before the lanes are."],
        ["Hardly", "Memory bandwidth is the limit. However many waves there are, data arrives at 86.5 GB/s. In the Run step, try fewer and more waves under Change the run."],
      ]],
      zh: ["数据都在内存里时，把波次从 4 个加到 16 个，向量单元会忙起来吗？", [
        ["会，忙到一半以上", "还有带宽剩下时，多放波次才有用。这个 shader 每次乘加要 12 字节，通道还远没有忙起来，内存就已经满了。"],
        ["几乎不会", "瓶颈是内存带宽。波次再多，数据也只能按 86.5 GB/s 送来。到“运行”那一步，在“改设置”里增减波次看看。"],
      ]] },
    { right: 2,
      en: ["y[i] = a * x[i] + y[i]: how many bytes does it move for each element?", [
        ["4", "4 is just one of the three numbers. x, y and the new y all travel."],
        ["8", "8 are the two loads. The store of the result needs bandwidth too."],
        ["12", "It reads x and y, 4 bytes each, and writes y, 4 bytes. That is 12 bytes for one multiply-add."],
      ]],
      zh: ["y[i] = a * x[i] + y[i] 每个元素要搬多少字节？", [
        ["4", "4 只是三个数里的一个。x、y 和新的 y 都要搬。"],
        ["8", "8 是两次读取。写结果也要占带宽。"],
        ["12", "读 x 和 y 各 4 字节，再写 y 4 字节。一次乘加要搬 12 字节。"],
      ]] },
    { right: 1,
      en: ["You make the multiply-add of y[i] = a * x[i] + y[i] twice as fast. What happens to its time on large arrays?", [
        ["It halves", "It would halve if the time were spent computing. Here the lanes wait for data, and the data does not come any sooner."],
        ["Hardly anything", "The vector unit is already idle most of the time. Only moving fewer bytes helps, for example 16-bit floats."],
      ]],
      zh: ["把 y[i] = a * x[i] + y[i] 里的乘加变快一倍。数组很大时，总时间会怎样？", [
        ["减半", "时间花在计算上才会减半。这里通道在等数据，而数据不会来得更早。"],
        ["几乎不变", "向量单元本来就大部分时间空着。只有少搬字节才有用，例如换成 16 位浮点数。"],
      ]] },
  ],
  poly: [
    { right: 0,
      en: ["The data is in L2. With only 1 wave, how busy is the vector unit?", [
        ["About 10 %", "A multiply-add needs 5 cycles to deliver, and the next one has to wait. Other waves can fill these gaps, so more waves keep it busier."],
        ["About 50 %", "50 % would need a result after 2 cycles. It takes 5, and that caps a single chain at 20 %, before the wait for the load."],
        ["Nearly 100 %", "Only with enough waves to fill the gaps. One wave waits after every multiply-add."],
      ]],
      zh: ["数据在 L2。只放 1 个波次，向量单元大约忙多少时间？", [
        ["约 10 %", "一条乘加要 5 个周期才出结果，下一条只能等。别的波次可以填满这些空当，所以波次越多越忙。"],
        ["约 50 %", "50 % 要求结果 2 个周期就能用。实际要 5 个，一串计算最多 20 %，还没算上等读取的时间。"],
        ["接近 100 %", "波次够多、能填满空当时才行。只有一个波次时，每条乘加之后都要等。"],
      ]] },
    { right: 1,
      en: ["A shader loads one number and computes with it 64 times. What helps a single wave of it most?", [
        ["A larger cache", "It loads one number and then computes for a long time. The cache is hardly used."],
        ["Splitting the work into independent chains", "The next multiply-add waits 5 cycles for the last one. With several independent chains, there is always another one that can be issued."],
        ["Fewer registers", "Fewer registers make room for more waves. That does not speed up a wave that is alone."],
      ]],
      zh: ["一个 shader 读一个数，用它算 64 次。只有一个波次时，什么最能让它变快？", [
        ["更大的缓存", "它读一个数，然后算很久，几乎用不到缓存。"],
        ["拆成几串互不依赖的计算", "下一条乘加要等上一条 5 个周期。有几串互不依赖的计算时，总有另一串可以发。"],
        ["少用寄存器", "少用寄存器是为了放更多波次。只有一个波次时，它不会因此变快。"],
      ]] },
    { right: 0,
      en: ["A shader does 128 operations and moves 8 bytes per element. With the data in DRAM and many waves, what is the limit?", [
        ["Memory", "That is 16 operations per byte. Even at only 4.3 T/s of plain FP32 multiply-adds, the vector units would need about 50 per byte to be the limit."],
        ["The vector unit", "At 16 operations per byte, 86.5 GB/s feed only 1.4 T/s. The vector units could do 4.3."],
      ]],
      zh: ["一个 shader 每个元素做 128 次运算，搬 8 字节。数据在内存里、波次很多时，瓶颈是什么？", [
        ["内存", "每字节只有 16 次运算。就算只按普通 FP32 乘加的 4.3 T/s 算，也要每字节约 50 次，向量单元才会成为瓶颈。"],
        ["向量单元", "每字节 16 次运算，86.5 GB/s 只供得上 1.4 T/s，而向量单元能做 4.3 T/s。"],
      ]] },
  ],
  chase: [
    { right: 1,
      en: ["The data is in L2, 242 cycles away. How long do 4 loads take?", [
        ["About 250 cycles", "That is the time of 4 loads sent together. Here each one has to wait for the address."],
        ["About 1000 cycles", "The next address is inside the data that the last load brings back, so it cannot be sent early. The trips happen one after another."],
      ]],
      zh: ["数据在 L2，一趟 242 个周期。4 次读取要等多久？", [
        ["约 250 个周期", "这是 4 次读取一起发出的时间。这里每一次都得先等地址。"],
        ["约 1000 个周期", "地址在上一次读回来的数据里，没法提前发出，只能一趟一趟等。"],
      ]] },
    { right: 1,
      en: ["Why do people use a pointer chase like this as a benchmark?", [
        ["It measures bandwidth", "For bandwidth you need many loads on the way at once. A chase has only one per thread."],
        ["It measures the wait of a single load", "No load can overlap with the next one of the same thread, so the time per step is the latency itself."],
        ["It measures the clock", "The clock is read from the driver or worked out from a chain of arithmetic. A chase to DRAM hardly depends on the GPU clock."],
      ]],
      zh: ["为什么大家用这种“指针追逐”当测试？", [
        ["它测带宽", "测带宽要让很多读取同时在路上。指针追逐里每个线程只有一个。"],
        ["它测一次读取要等多久", "同一个线程的读取没法重叠，所以每一步的时间就是等待本身。"],
        ["它测时钟", "时钟要从驱动读，或者用一串计算来推。到内存的指针追逐和 GPU 时钟关系不大。"],
      ]] },
    { right: 0,
      en: ["Each load has to wait for the one before. You run 16 waves instead of 1. What gets better?", [
        ["The total work per second", "Every wave still waits for its four trips. But the waits of 16 waves overlap, so more gets done in the same time."],
        ["The time of each wave", "Each wave has the same four trips one after the other. Company does not shorten them."],
        ["Both", "Only the total gets better. A single wave takes as long as before, or a bit longer."],
      ]],
      zh: ["每次读取都要等上一次的结果。从 1 个波次加到 16 个，什么变好了？", [
        ["每秒完成的总量", "每个波次照样要等四趟，但 16 个波次的等待叠在一起，同样的时间里做完的更多。"],
        ["每个波次的时间", "每个波次还是要一趟接一趟走四次，别的波次来了也不会缩短。"],
        ["两样都变好", "变好的只有总量。单个波次和以前一样久，或者还久一点。"],
      ]] },
  ],
  together: [
    { right: 2,
      en: ["The data is in L2 and there is 1 workgroup. How much less does a wave wait if it sends its 4 loads at once, instead of each after the one before?", [
        ["The same", "The number of loads is the same, but the waits overlap instead of adding up."],
        ["1.3 times less", "1.3 times would mean that most of the waits still add up. With one wave, 4 trips turn into about 1."],
        ["About 4 times less", "The same number of loads, but 1 round trip instead of 4. The whole dispatch is only about 2.2× faster, because starting and storing take as long as before. On the real GPU with 1024 groups it is only 1.8× faster (16 µs against 28 µs), because other waves already fill part of the wait."],
      ]],
      zh: ["数据在 L2，只有 1 个工作组。4 次读取一起发，和等上一次回来再发相比，一个波次等的时间少多少？", [
        ["一样快", "读取的次数一样，但等待叠在一起，不再一次次相加。"],
        ["是它的 1/1.3", "1.3 倍意味着大部分等待还是相加的。只有一个波次时，4 趟变成约 1 趟。"],
        ["大约是它的 1/4", "读取的次数一样，等待的趟数从 4 变成 1。整个 dispatch 只快约 2.2 倍，因为启动和写结果花的时间没有变。真机上派发 1024 组时只快 1.8 倍（28 µs 对 16 µs），因为别的波次已经填上了一部分等待。"],
      ]] },
    { right: 0,
      en: ["On an idle GPU, a wave sends 8 loads at once instead of 1. How much longer does it wait?", [
        ["About 20 %", "The trips overlap almost completely. That is why loads should be sent early and together."],
        ["About 4 times", "That would be a queue of 8 loads that hardly overlap. The caches accept new requests while older ones are still on the way."],
        ["8 times", "8 times is what you get if each load waits for the one before."],
      ]],
      zh: ["GPU 不忙时，一个波次一次发 8 个读取，而不是 1 个。要多等多久？", [
        ["约 20 %", "这些来回几乎完全叠在一起。所以读取要早发、一起发。"],
        ["约 4 倍", "那意味着 8 次读取几乎不重叠。旧的请求还在路上时，缓存就能接新的。"],
        ["8 倍", "8 倍是每次都等上一次回来的结果。"],
      ]] },
    { right: 1,
      en: ["Which source code keeps the loads apart, so that they cannot be sent together?", [
        ["a = x[i]; b = x[i + 1];", "Both addresses follow from i, which is known from the start. The loads can go out back to back."],
        ["a = x[i]; b = x[a];", "In the second one, the address of b is only known when a has arrived. The other two can go out back to back."],
        ["a = x[i]; b = y[i];", "Two different buffers, but both addresses are known at once. That is no obstacle."],
      ]],
      zh: ["哪一种写法让两次读取没法一起发？", [
        ["a = x[i]; b = x[i + 1];", "两个地址都由 i 算出，一开始就知道，可以连着发。"],
        ["a = x[i]; b = x[a];", "第二种里，b 的地址要等 a 回来才知道。另外两种都可以连着发。"],
        ["a = x[i]; b = y[i];", "虽然是两个 buffer，但两个地址都马上知道，没有妨碍。"],
      ]] },
  ],
  share: [
    { right: 1,
      en: ["64 threads per group, 32 threads per wave. How many waves does the barrier wait for?", [
        ["1", "1 wave holds only 32 of the 64 threads. The other 32 have to arrive too."],
        ["2", "barrier() only covers its own workgroup, which has 2 waves here. Across workgroups you need a pipeline barrier in the application."],
        ["Those of all workgroups", "barrier() knows nothing about other groups. They may not even have started."],
      ]],
      zh: ["每组 64 个线程，一个波次 32 个线程。barrier 要等几个波次？", [
        ["1 个", "1 个波次只有 64 个线程里的 32 个，另外 32 个也得走到。"],
        ["2 个", "barrier() 只管同一个工作组，这里是 2 个波次。跨工作组要用驱动里的 pipeline barrier。"],
        ["所有工作组", "barrier() 不管别的组，它们甚至可能还没开始。"],
      ]] },
    { right: 1,
      en: ["Switch this example to a wave size of 64 and look at the machine code. The barrier is gone. Why is that right?", [
        ["The driver ignores barriers", "It keeps them where they are needed: with waves of 32, s_barrier is there."],
        ["One wave is the whole group", "There is no other wave to wait for. With 64 threads per group, waves of 32 need the barrier and waves of 64 do not."],
        ["L2 keeps the data in order", "L2 has no part in this. The exchange happens between the lanes of one wave."],
      ]],
      zh: ["把这个例子切到 64 宽的波次，看机器码：barrier 不见了。为什么这样是对的？", [
        ["驱动不管 barrier", "需要的地方它会留着：32 宽的波次里就有 s_barrier。"],
        ["一个波次就是整个工作组", "没有别的波次要等。每组 64 个线程时，32 宽的波次需要 barrier，64 宽的不需要。"],
        ["L2 会保证顺序", "这和 L2 无关，数据是在同一个波次的通道之间交换的。"],
      ]] },
    { right: 0,
      en: ["One wave of the group is much slower than the others. What do the others do at barrier()?", [
        ["They wait and keep their slots", "They hold their registers and slots while doing nothing. Give every wave the same amount of work, and meet less often."],
        ["They finish and leave", "Nobody may pass until all have arrived. That is the whole point of a barrier."],
        ["They take over some of its work", "There is no such thing on this GPU: a wave keeps its threads from start to end."],
      ]],
      zh: ["组里有一个波次比别的慢得多。别的波次在 barrier() 那里做什么？", [
        ["占着位置等", "它们占着寄存器和波次位，却什么也不做。让每个波次的工作一样多，会合的次数少一点。"],
        ["先做完离开", "没有全部到齐，谁也不能过去。barrier 就是这个意思。"],
        ["帮它分担工作", "这块 GPU 没有这种事：一个波次从头到尾都是自己的那些线程。"],
      ]] },
  ],
  branch: [
    { right: 1,
      en: ["Half the threads of a wave take the if, half the else. How long does it take?", [
        ["As long as the longer side", "That would need both sides to run at the same time. A wave has only one stream of instructions."],
        ["Both sides added up", "A wave issues one instruction at a time, so the two sides run one after the other. Lanes that are switched off do nothing, but still take the time."],
      ]],
      zh: ["一个波次里一半线程走 if，一半走 else。时间是多少？", [
        ["两边取长的", "那要两边同时进行。可是一个波次只有一条指令流。"],
        ["两边相加", "一个波次一次只能发一条指令，所以两边依次走。关掉的通道空着，也占时间。"],
      ]] },
    { right: 0,
      en: ["All 32 threads of a wave take the if. What happens to the else?", [
        ["It is skipped", "s_cbranch_execz jumps over a side that no lane needs. Only a wave whose threads disagree pays for both."],
        ["It runs with all lanes off", "It could, but there is a jump that checks whether any lane is left. If none is, it leaves the side out."],
      ]],
      zh: ["一个波次的 32 个线程全都走 if。else 怎么办？", [
        ["跳过", "没有通道需要的那一边，s_cbranch_execz 会跳过去。只有线程意见不一致的波次才两边都付。"],
        ["关掉所有通道再走一遍", "本来可以，但那里有一条跳转，先看还有没有通道需要。一条都没有就跳过去。"],
      ]] },
    { right: 1,
      en: ["You only want to choose between two values that are already computed. What is cheapest?", [
        ["if and else", "It works, but it can cost jumps and changes to the lane mask. The compiler often turns a simple if into a select anyway."],
        ["condition ? a : b", "It becomes a single v_cndmask, where each lane picks its value. No jump, and no lanes to switch off."],
        ["Two dispatches", "Every dispatch has to be started and synchronized. That is far more expensive than one instruction."],
      ]],
      zh: ["只是想在两个已经算好的值里选一个。怎样写最便宜？", [
        ["if 和 else", "能用，但可能多出跳转，还要改通道的开关。简单的 if，编译器也常常自己改成选择。"],
        ["条件 ? a : b", "它变成一条 v_cndmask，每条通道自己挑。没有跳转，也不用关通道。"],
        ["两个 dispatch", "每个 dispatch 都要启动和同步，比一条指令贵得多。"],
      ]] },
  ],
  matmul: [
    { right: 0,
      en: ["What matters most to keep the matrix unit busy?", [
        ["Load once, multiply many times", "This example does 4 loads and 8 stores for a single multiply. Real kernels keep data in registers and shared memory and reuse it."],
        ["Add more loads", "More loads make it worse: the unit already waits for data. What counts is multiplications per load."],
      ]],
      zh: ["想让矩阵乘单元一直忙，最该做什么？", [
        ["读一次数据，多做几次矩阵乘", "这个例子读 4 次、写 8 次，才乘 1 次。真实的核会把数据留在寄存器和共享内存里反复用。"],
        ["多加几次读取", "多读只会更糟：单元本来就在等数据。要紧的是每次读取能换来多少次乘法。"],
      ]] },
    { right: 1,
      en: ["A SIMD is busy with a matrix multiply. What can other waves on it do meanwhile?", [
        ["Their own multiply-adds", "Multiply-adds need the same vector unit, and it is taken."],
        ["Loads and shared memory accesses", "The vector unit is taken for 34 cycles, the other units are free. Good kernels fetch the next data in that time."],
        ["Nothing", "Only the vector unit is taken. The units for memory and shared memory go on."],
      ]],
      zh: ["一个 SIMD 正在算矩阵乘。这期间上面别的波次能做什么？", [
        ["算自己的乘加", "乘加用的也是这个向量单元，它正被占着。"],
        ["读内存、读写共享内存", "向量单元被占住 34 个周期，别的单元空着。好的核会趁这时去取下一批数据。"],
        ["什么都不能", "被占的只有向量单元，读写内存和共享内存的单元照常工作。"],
      ]] },
    { right: 2,
      en: ["You want to multiply 128 × 2048 by 2048 × 8192. How many v_wmma does that take?", [
        ["8,192", "8,192 instructions do 34 million multiply-adds. You need 128 × 8192 × 2048, which is 2.1 billion."],
        ["32,768", "32,768 instructions do 134 million multiply-adds, a sixteenth of the 2.1 billion you need."],
        ["524,288", "128 × 8192 × 2048 ÷ 4096. Times 34 cycles, divided by 24 SIMDs, that is at least 742,741 cycles."],
      ]],
      zh: ["要算 128 × 2048 乘以 2048 × 8192。需要多少条 v_wmma？", [
        ["8,192", "8,192 条只做 3,400 万次乘加。需要的是 128 × 8192 × 2048，约 21 亿次。"],
        ["32,768", "32,768 条做 1.34 亿次乘加，只有所需 21 亿次的十六分之一。"],
        ["524,288", "128 × 8192 × 2048 ÷ 4096。乘 34 个周期，除以 24 个 SIMD，至少要 742,741 个周期。"],
      ]] },
  ],
  odd: [
    { right: 2,
      en: ["48 threads per group, waves of 32. How many of the lanes that the group occupies have a thread?", [
        ["All of them", "That would need a multiple of 32 threads. The second wave has only 16 threads left for its 32 lanes."],
        ["Half", "Half is right for the second wave alone: 16 of 32. The first one is full."],
        ["Three quarters", "48 of 64. The group takes two waves, and 16 lanes of the second one stay empty from start to end."],
      ]],
      zh: ["每组 48 个线程，波次宽 32。这个组占用的通道里，有多少条上面有线程？", [
        ["全部", "那得是 32 的倍数。第二个波次的 32 条通道只分到剩下的 16 个线程。"],
        ["一半", "只看第二个波次才是一半：32 条里有 16 条。第一个波次是满的。"],
        ["四分之三", "64 条里的 48 条。这个组占两个波次，第二个波次有 16 条通道从头到尾都空着。"],
      ]] },
    { right: 0,
      en: ["Can the empty lanes of the second wave take threads of the next workgroup?", [
        ["No", "A wave belongs to one workgroup. Its threads share a barrier and shared memory, so the hardware never mixes groups in a wave. Choose a group size that is a multiple of the wave size."],
        ["Yes, the dispatcher fills them up", "The dispatcher places whole workgroups, and each one starts with new waves."],
      ]],
      zh: ["第二个波次空着的通道，能不能让下一个工作组的线程来坐？", [
        ["不能", "一个波次只属于一个工作组。组里的线程共用 barrier 和共享内存，所以硬件不会把两个组放进一个波次。每组的线程数要用波次宽度的倍数。"],
        ["能，派发器会补满", "派发器一次放一整个工作组，每个组都从新的波次开始。"],
      ]] },
  ],
  escape: [
    { right: 1,
      en: ["In a wave, 31 pixels leave the loop after 2 rounds and one after 32. How many rounds does the wave go?", [
        ["About 3", "That is the average of the lanes. The wave does not go by the average."],
        ["32", "The wave goes round until no lane is left in the loop. 31 lanes sit switched off for 30 rounds."],
        ["94", "94 would add up all lanes. They run side by side, so rounds are not added."],
      ]],
      zh: ["一个波次里，31 个像素转 2 圈就离开循环，还有一个要转 32 圈。这个波次转几圈？", [
        ["约 3 圈", "这是各条通道的平均数。波次不按平均数走。"],
        ["32 圈", "要转到没有通道留在循环里为止。31 条通道关着陪了 30 圈。"],
        ["94 圈", "94 是把所有通道的圈数加起来。它们是并排跑的，不会相加。"],
      ]] },
    { right: 0,
      en: ["The threads of a wave compute 8 × 4 neighbouring pixels instead of pixels spread over the picture. Why is that good?", [
        ["Neighbours need a similar number of rounds", "Then the lanes leave the loop at about the same time and few of them wait switched off. Work that is alike belongs into the same wave."],
        ["The loop itself becomes shorter", "Every pixel needs as many rounds as before. Only who shares a wave with whom has changed."],
        ["It makes no difference", "It does as soon as lanes differ. Spread out, nearly every wave would have one pixel that goes all 32 rounds."],
      ]],
      zh: ["一个波次的线程算的是相邻的 8 × 4 个像素，而不是散在整张图上的像素。为什么这样好？", [
        ["相邻的像素圈数差不多", "于是各条通道差不多同时离开循环，关着等的就少。相似的工作要放进同一个波次。"],
        ["循环本身变短了", "每个像素要转的圈数没有变，变的只是谁和谁在一个波次里。"],
        ["没有区别", "只要通道之间不一样，就有区别。散开的话，几乎每个波次里都会有一个要转满 32 圈的像素。"],
      ]] },
    { right: 1,
      en: ["With waves of 32, which instruction switches off the lanes that are done?", [
        ["s_cbranch_scc1", "A branch moves the whole wave. It jumps back as long as any lane still has work."],
        ["s_and_not1_wrexec_b32", "It removes the lanes that are done from EXEC and keeps the new mask. If any lane is left, SCC is 1 and the branch after it goes round again."],
        ["v_cmp_lt_f32", "It only finds out which lanes are done, one bit for each. Nothing is switched off until EXEC is written."],
      ]],
      zh: ["波次宽 32 时，哪条指令把算完的通道关掉？", [
        ["s_cbranch_scc1", "跳转带着整个波次走。只要还有通道没算完，它就跳回去。"],
        ["s_and_not1_wrexec_b32", "它把算完的通道从 EXEC 里去掉，并留下新的掩码。只要还剩通道，SCC 就是 1，后面的跳转就再转一圈。"],
        ["v_cmp_lt_f32", "它只是查出哪些通道算完了，每条通道 1 位。写了 EXEC 才会真的关掉。"],
      ]] },
  ],
  compile: [
    { right: 2,
      en: ["Where can you see how fast a shader will be?", [
        ["In the GLSL", "GLSL shows what is computed, not how. One line can become one instruction or twenty."],
        ["In the SPIR-V", "It is a portable form for any vendor. Registers and waits are only decided when the driver compiles it."],
        ["In the machine code", "SPIR-V has no registers and no waits. Those only appear when the driver compiles it for this GPU."],
      ]],
      zh: ["从哪里看得出一个 shader 快不快？", [
        ["GLSL", "GLSL 说的是算什么，不是怎么算。一行可能变成一条指令，也可能是二十条。"],
        ["SPIR-V", "它是给所有厂商通用的形式。寄存器和等待要到驱动编译时才定下来。"],
        ["机器码", "SPIR-V 里没有寄存器，也没有等待。要等驱动为这块 GPU 编译以后才有。"],
      ]] },
    { right: 1,
      en: ["What does s_waitcnt vmcnt(1) mean?", [
        ["Wait for 1 cycle", "The number is not a time. s_waitcnt lasts as long as the loads take, be it 0 or 500 cycles."],
        ["Go on when at most 1 load is still out", "The number says how many may still be missing. vmcnt(0) waits for all of them."],
        ["Wait for the first load only", "That fits only if there were 2 loads. With 8 on the way, it waits until 7 are back."],
      ]],
      zh: ["s_waitcnt vmcnt(1) 是什么意思？", [
        ["等 1 个周期", "这个数不是时间。读取要多久，s_waitcnt 就等多久，可能是 0，也可能是 500 个周期。"],
        ["最多还剩 1 次读取没回来，就继续", "这个数是最多允许还剩几个。vmcnt(0) 要等全部回来。"],
        ["只等第一次读取", "只有正好 2 次读取时才对。路上有 8 次的话，它要等 7 次回来。"],
      ]] },
    { right: 0,
      en: ["You update Mesa and nothing else. Can your shader get faster or slower?", [
        ["Yes, the machine code can change", "The driver compiles again. That is why results should always name the driver version."],
        ["No, the SPIR-V is the same", "The SPIR-V is the same, but it is not what runs. The driver turns it into machine code, and that part is new."],
      ]],
      zh: ["只更新了 Mesa，别的都没动。shader 会变快或变慢吗？", [
        ["会，机器码可能变了", "驱动会重新编译。所以测量结果一定要写明驱动版本。"],
        ["不会，SPIR-V 没有变", "SPIR-V 确实一样，但真正运行的不是它。驱动把它变成机器码，而这一步换了新版本。"],
      ]] },
    { right: 1,
      en: ["A trace shows most of the time at s_waitcnt vmcnt(0). What should you change?", [
        ["Remove that line", "Then the shader would compute with registers that are not filled yet, and get wrong results."],
        ["The loads before it", "The wait only shows where the wave stopped. Load less, hit the caches more often, or send the loads earlier."],
      ]],
      zh: ["trace 里大部分时间停在 s_waitcnt vmcnt(0)。该改什么？", [
        ["去掉这一行", "那样 shader 会拿还没填好的寄存器去算，结果是错的。"],
        ["它前面的读取", "它只说明波次停在哪里。要少读一些、多命中缓存，或者早点发出读取。"],
      ]] },
  ],
  dispatch: [
    { right: 1,
      en: ["12 groups fit on the GPU at once and there are 16. How many times as long as 12 groups do they take?", [
        ["1.3×", "16 ÷ 12 = 1.33 would be right if work could be spread evenly. Groups come whole, so 4 of them occupy a round."],
        ["2×", "The other 4 groups need a round of their own, in which two thirds of the GPU are empty. Llama has layers like this."],
      ]],
      zh: ["GPU 一轮放得下 12 组，现在有 16 组。时间大约是 12 组的几倍？", [
        ["1.3 倍", "16 ÷ 12 = 1.33，要工作能平均摊开才对。组不能拆，剩下 4 组也要占一轮。"],
        ["2 倍", "剩下的 4 组要单独再跑一轮，这一轮里三分之二的 GPU 空着。Llama 里就有这样的层。"],
      ]] },
    { right: 2,
      en: ["The Llama layer uses 208 registers per wave and 37 KiB per group, and needs 6 rounds. Now it uses 160 registers. How many rounds?", [
        ["3", "3 rounds need room for 22 groups at once. There is room for 12."],
        ["4", "By registers alone, 3 groups would fit on a WGP. But a group stays on one CU, and the 64 KiB there hold only one group of 37 KiB."],
        ["6", "Shared memory still lets only one group on each CU, so 12 at once, as before. It takes both: at most 32 KiB and at most 128 registers. Try it with the sliders."],
      ]],
      zh: ["Llama 那一层每个波次用 208 个寄存器，每组 37 KiB，要 6 轮。寄存器降到 160 以后，要几轮？", [
        ["3 轮", "3 轮要同时放得下 22 组，实际放得下 12 组。"],
        ["4 轮", "只看寄存器，每个 WGP 放得下 3 组。但一个组只待在一个 CU 上，那里的 64 KiB 只放得下一个 37 KiB 的组。"],
        ["6 轮", "共享内存仍然只让每个 CU 放一组，同时还是 12 组。两样都要减：每组不超过 32 KiB，每个波次不超过 128 个寄存器。用滑块试试。"],
      ]] },
    { right: 1,
      en: ["You bring that layer down to 32 KiB of shared memory per group, but it keeps 208 registers per wave. What changes?", [
        ["Twice as many groups fit", "The memory now has room for two groups on a CU. But with 208 registers a SIMD fits 4 waves, and one group of 8 waves fills both SIMDs."],
        ["Nothing", "The smaller limit counts, and now that is the registers. Find out everything that runs out before you save anything."],
      ]],
      zh: ["把那一层的共享内存降到每组 32 KiB，寄存器还是每个波次 208 个。会怎样？", [
        ["放得下两倍的组", "共享内存现在够每个 CU 放两组。但用 208 个寄存器时，每个 SIMD 只放 4 个波次，一组 8 个波次就占满了两个 SIMD。"],
        ["没有变化", "起作用的是小的那个上限，现在是寄存器。省之前先看清楚有哪些会用完。"],
      ]] },
    { right: 2,
      en: ["12 groups would fit, but the dispatch has only 4. How much of the room is empty?", [
        ["None", "That would be a full round. 4 groups fill only 4 of 12 places."],
        ["A third", "A third is what is used. The question is what is empty."],
        ["Two thirds", "4 of 12. Such a layer took 259 µs, about as long as a full round of 250 µs."],
      ]],
      zh: ["放得下 12 组，dispatch 却只有 4 组。空着多少位置？", [
        ["没有", "那是坐满的一轮。4 组只坐了 12 个位置里的 4 个。"],
        ["三分之一", "三分之一是用上的，这里问的是空着的。"],
        ["三分之二", "12 组的位置只坐了 4 组。这样的一层实测 259 µs，和坐满的一轮 250 µs 差不多久。"],
      ]] },
  ],
  execute: [
    { right: 1,
      en: ["A wave of 32 has 1 lane left in a loop. What does an instruction in the loop cost now, compared with 32 lanes on?", [
        ["A 32nd of the time", "The other 31 lanes cannot do anything else meanwhile. They belong to this wave until it ends."],
        ["The same time", "The vector unit issues one instruction for the wave, no matter how many lanes are on. 31 of 32 lanes compute nothing."],
        ["32 times as much", "One instruction stays one instruction. The time is the same, only less comes out of it."],
      ]],
      zh: ["一个 32 宽的波次，循环里只剩 1 条通道。这时循环里的一条指令，和 32 条通道全开时比，要多久？", [
        ["三十二分之一的时间", "其他 31 条通道这时也做不了别的事。直到波次结束，它们都属于这个波次。"],
        ["一样久", "不管开着几条通道，向量单元都是为这个波次发一条指令。32 条里有 31 条什么也没算。"],
        ["32 倍", "一条指令还是一条指令。时间一样，只是算出来的东西少了。"],
      ]] },
    { right: 0,
      en: ["All 384 wave slots are taken. Does that mean that the GPU is busy?", [
        ["No", "The waves may all be waiting for memory. Taken slots only say that there is something to choose from. Look at how many lanes are working."],
        ["Yes", "Slots hold waves, they do not compute. If every load waits for the one before, hundreds of waves are resident and only a few percent of the lanes do anything."],
      ]],
      zh: ["384 个波次位全占满了。GPU 是不是就很忙？", [
        ["不一定", "这些波次可能全在等内存。位置占满，只说明有波次可以挑。要看有多少条通道在算。"],
        ["是", "波次位只是放着波次，不会计算。如果每次读取都要等上一次，GPU 上放着几百个波次，却只有百分之几的通道在做事。"],
      ]] },
    { right: 1,
      en: ["A dispatch is nearly done, and one last wave needs 2000 more cycles. What do the other 23 SIMDs do?", [
        ["They help the last wave", "A wave cannot be split or moved. It stays in its slot until it ends."],
        ["Nothing, unless another dispatch may run at the same time", "The dispatch ends with its slowest wave. Work of similar size in every group, or a dispatch without a barrier in between, keeps the rest busy."],
      ]],
      zh: ["一个 dispatch 快做完了，最后一个波次还要 2000 个周期。其他 23 个 SIMD 在做什么？", [
        ["帮最后那个波次算", "波次不能拆开，也不能搬家。它在自己的位置上待到结束。"],
        ["没事做，除非允许别的 dispatch 同时跑", "最慢的波次做完，dispatch 才结束。让每组的工作量差不多，或者中间不放 barrier、让下一个 dispatch 接上，其他部分才有事做。"],
      ]] },
    { right: 1,
      en: ["The vector unit is busy 95 % of the time. What makes the shader faster?", [
        ["More waves", "More waves fill the time in which the unit has nothing to do. Here that is only 5 %."],
        ["Less arithmetic", "There are no gaps left that more waves could fill."],
      ]],
      zh: ["向量单元 95 % 的时间都在忙。怎样才能更快？", [
        ["多放几个波次", "多放波次是为了填满单元没事做的时间，这里只剩 5 %。"],
        ["少算一点", "已经没有空当可以让更多的波次去填。"],
      ]] },
    { right: 0,
      en: ["Each wave spends most of its time waiting for L2, and the vector unit is 10 % busy. What do you try first?", [
        ["More waves at once", "Their waits overlap. If registers keep more waves from fitting, reduce the registers."],
        ["Fewer waves at once", "With fewer waves there is even less to do while one waits. It can help when waves push each other's data out of the cache, but that is not the first guess here."],
      ]],
      zh: ["每个波次大部分时间在等 L2，向量单元只忙 10 %。先试什么？", [
        ["同时放更多波次", "它们的等待可以叠在一起。如果是寄存器让更多波次放不下，就先减少寄存器。"],
        ["同时放更少波次", "波次更少，等的时候就更没事做。如果波次互相把数据挤出缓存，减少波次可能有用，但这里不该先猜它。"],
      ]] },
  ],
  count: [
    { right: 1,
      en: ["A dispatch that runs once takes more than twice as long as in a row of a thousand. What do you suspect first?", [
        ["Cold caches", "They cost something the first time. But the low clock slows down everything, by up to 3.5 times."],
        ["A low clock", "An idle 780M runs at 0.8 GHz. It takes about 0.13 seconds of steady work to reach 2.8 GHz."],
        ["The driver is compiling", "That happens when the pipeline is created, before the dispatch. GPU timestamps do not contain it."],
      ]],
      zh: ["同一个 dispatch 单独跑一次，比连续跑一千次慢一倍多。先怀疑什么？", [
        ["缓存没有预热", "缓存没预热确实要多花一点。但时钟低会让所有计算都变慢，最多慢 3.5 倍。"],
        ["时钟没有升上来", "780M 空闲时是 0.8 GHz，要连续忙约 0.13 秒才升到 2.8 GHz。"],
        ["驱动在编译", "编译在创建 pipeline 时就做完了，在 dispatch 之前。GPU 时间戳里没有它。"],
      ]] },
    { right: 1,
      en: ["1024 groups with 2 waves each run 11 vector instructions per wave. What will the counter say?", [
        ["11,264", "11,264 = 1024 × 11 forgets that each group has 2 waves."],
        ["22,528", "1024 × 2 × 11. The counter goes up once per wave, not once per lane."],
        ["720,896", "That is 22,528 × 32, so it counts lanes. The counter counts instructions, however many lanes take part."],
      ]],
      zh: ["1024 组，每组 2 个波次，每个波次 11 条向量指令。计数器会是多少？", [
        ["11,264", "11,264 = 1024 × 11，忘了每组有 2 个波次。"],
        ["22,528", "1024 × 2 × 11。计数器每个波次加 1，不是每条通道加 1。"],
        ["720,896", "这是 22,528 × 32，数的是通道。计数器数的是指令，不管有几条通道参加。"],
      ]] },
    { right: 0,
      en: ["A shader takes 4 % of the total time. How much can you gain by making it perfect?", [
        ["At most 4 %", "Even if it took no time at all, 96 % would remain. Start with the shader whose share and distance from its limit are large."],
        ["It depends on the shader", "It decides how hard it is to improve, not how much there is to gain. The share sets the limit."],
      ]],
      zh: ["一个 shader 占总时间的 4 %。把它做到完美，最多能省多少？", [
        ["最多 4 %", "就算它完全不花时间，还剩 96 %。先改占比大、离下限又远的那个。"],
        ["要看是什么 shader", "它决定好不好改，不决定最多能省多少。上限由占比决定。"],
      ]] },
    { right: 1,
      en: ["Your measurement is faster than the shortest possible time. What now?", [
        ["Celebrate", "A shortest possible time cannot be beaten. If it seems so, one of the two numbers is wrong."],
        ["Look for a mistake", "Either the compiler removed work whose result nobody uses, or the formula is wrong. Look at the machine code."],
      ]],
      zh: ["测出来的时间比理论下限还短。怎么办？", [
        ["庆祝", "理论下限是不可能超过的。看上去超过了，就说明两个数里有一个错了。"],
        ["找哪里错了", "要么编译器删掉了没人用的计算，要么公式用错了。去看机器码。"],
      ]] },
    { right: 0,
      en: ["Counters are captured at 938 MHz, a third of the usual clock. DRAM stays almost as fast. How does a shader that is limited by memory look in the capture?", [
        ["Better than it really is", "The arithmetic gets three times slower and the memory hardly does, so memory looks harmless. Convert to the usual clock before you judge."],
        ["Worse than it really is", "It would look worse if memory slowed down more than arithmetic. It is the other way round."],
        ["The same", "Only if everything slowed down equally. Here arithmetic takes three times as long, and memory hardly any longer."],
      ]],
      zh: ["抓 counter 时时钟固定在 938 MHz，是平时的三分之一，内存却差不多一样快。受内存限制的 shader 在抓取里看起来怎样？", [
        ["比实际好", "计算慢了三倍，内存几乎没变，所以内存看上去不是问题。先换算到平时的时钟再判断。"],
        ["比实际差", "内存比计算慢得更多，才会看起来更差。实际正好相反。"],
        ["一样", "所有东西一起慢同样多，才会一样。这里计算慢了三倍，内存几乎没变。"],
      ]] },
  ],
  channels: [
    { right: 2,
      en: ["Layers are 8448 bytes apart, which is 33 × 256. How many channels does a walk along the depth use?", [
        ["1", "1 channel is what a multiple of 1024 gives, for example 8192. This one extra row of 256 bytes makes the difference."],
        ["2", "2 channels need an odd multiple of 512. 8448 ÷ 512 is 16.5."],
        ["4", "An odd multiple of 256 changes both address bits in turn, so all four channels work."],
      ]],
      zh: ["相邻两层相隔 8448 字节，也就是 33 × 256。沿深度走会用到几条通道？", [
        ["1 条", "1024 的倍数才只用 1 条，例如 8192。多出来的这一行 256 字节改变了结果。"],
        ["2 条", "用到 2 条要相隔 512 的奇数倍，而 8448 ÷ 512 是 16.5。"],
        ["4 条", "256 的奇数倍会让地址的那两位轮流变化，四条通道都在工作。"],
      ]] },
    { right: 1,
      en: ["Reads that all land on one channel run at 20 GB/s. What about two channels?", [
        ["20 GB/s", "That is the speed of a single channel. The second one brings its own."],
        ["40 GB/s", "Each channel adds about 20 GB/s. Two channels happen with an odd multiple of 512 bytes."],
        ["80 GB/s", "80 GB/s need all four channels."],
      ]],
      zh: ["全落在一条通道上时，读取是 20 GB/s。用到两条呢？", [
        ["20 GB/s", "这是一条通道的速度，第二条会再加上自己的那份。"],
        ["40 GB/s", "每条通道约 20 GB/s。相隔 512 字节的奇数倍时，正好用到两条。"],
        ["80 GB/s", "80 GB/s 要四条通道一起工作。"],
      ]] },
  ],
  roof: [
    { right: 1,
      en: ["A kernel does 100 matrix operations per byte. How fast can it be at most?", [
        ["1.6 T/s", "1.6 T/s would be the limit at about 19 operations per byte."],
        ["8.7 T/s", "100 × 86.5 GB/s = 8.65 T/s, below the 16.1 of the matrix units. Memory is the limit."],
        ["16.1 T/s", "Memory would have to deliver 161 GB/s for that. Only above 186 operations per byte can the matrix units reach their peak."],
      ]],
      zh: ["一个 kernel 每字节做 100 次矩阵运算。最快能到多少？", [
        ["1.6 T/s", "每字节约 19 次运算时，上限才是 1.6 T/s。"],
        ["8.7 T/s", "100 × 86.5 GB/s = 8.65 T/s，不到矩阵单元的 16.1。瓶颈是内存。"],
        ["16.1 T/s", "那要内存每秒送来 161 GB。每字节超过 186 次运算，矩阵单元才到得了峰值。"],
      ]] },
    { right: 2,
      en: ["The CPU takes half of the bandwidth. Where does the knee go?", [
        ["To the left", "It would go left with more bandwidth: then fewer operations per byte are enough."],
        ["It stays", "The knee is matrix speed divided by bandwidth. If one of them changes, so does the knee."],
        ["To the right, twice as far", "With half the bytes, each byte has to feed twice as many operations: about 370 instead of 186."],
      ]],
      zh: ["CPU 占走一半带宽。拐点会到哪里？", [
        ["往左", "带宽变多时才往左：每字节不用那么多运算就够了。"],
        ["不动", "拐点等于矩阵速度除以带宽。其中一个变了，拐点就会动。"],
        ["往右，变成两倍", "字节少了一半，每个字节就要供两倍的运算：从约 186 变成约 370。"],
      ]] },
    { right: 0,
      en: ["A kernel sits at 300 operations per byte and reaches 8 T/s. What should you look at?", [
        ["Why the matrix units wait", "It is to the right of the knee, so memory allows 16.1 T/s. The other half is lost inside: empty slots, barriers, shared memory."],
        ["How to move fewer bytes", "For 8 T/s at 300 operations per byte, memory delivers only 27 GB/s. It could do three times that."],
      ]],
      zh: ["一个 kernel 每字节 300 次运算，实际 8 T/s。该看什么？", [
        ["矩阵单元为什么在等", "它在拐点右边，内存允许它到 16.1 T/s。另外一半丢在内部：空着的位置、barrier、共享内存。"],
        ["怎样少搬字节", "每字节 300 次运算、8 T/s 时，内存每秒只送 27 GB。它还能送三倍。"],
      ]] },
  ],
  clock: [
    { right: 1,
      en: ["Your benchmark runs 1 ms on the GPU, then 2 ms on the CPU, over and over. Can you trust the GPU times?", [
        ["Yes, the timestamps are the GPU's own", "They are the GPU's own, and they measure correctly. But what they measure is a GPU at a low clock."],
        ["No, they come out too long", "The GPU is busy for a third of the time, so its clock stays near 0.9 GHz and everything takes about three times as long as it should. Submit without pauses until the GPU is more than 53 % busy, then measure."],
      ]],
      zh: ["你的测试每次只跑 1 ms，然后让 CPU 处理 2 ms。测出来的 GPU 时间可信吗？", [
        ["可信，时间戳是 GPU 自己的", "时间戳确实是 GPU 自己的，也没有量错。但量到的是低时钟下的 GPU。"],
        ["不可信，会偏长", "GPU 只忙了三分之一，时钟停在 0.9 GHz 左右，时间大约是真实速度的三倍。连续提交，让 GPU 忙过 53 %，再看结果。"],
      ]] },
    { right: 1,
      en: ["How long does the GPU have to work before its clock is up?", [
        ["About 1 µs", "A clock follows the load of the last fractions of a second. A few dispatches are not enough."],
        ["About 0.13 s", "So warm up before measuring, and look at the clock while you do."],
        ["About 10 s", "10 s would be safe, but far more than needed."],
      ]],
      zh: ["GPU 要连续工作多久，时钟才升上来？", [
        ["约 1 µs", "时钟跟着最近零点几秒的负载走，几个 dispatch 不够。"],
        ["约 0.13 秒", "所以测量之前先预热，测的时候也看着时钟。"],
        ["约 10 秒", "等 10 秒也行，但远远超过需要。"],
      ]] },
  ],
};

/**
 * co_showcase/js/data.js
 * 集中管理所有實測數據、專案文案、模擬器腳本、手繪圖冊與 5 幕動態劇場腳本。
 * 所有數據皆核對自工作區真實 JSON 與驗證紀錄（零捏造、無個人隱私資訊）。
 */

window.CO_DATA = {
  /* ---------------- HERO 右側裝置預覽階段 ---------------- */
  heroPreviews: [
    {
      id: 'hardware',
      label: '硬體架構',
      windowTitle: 'HardwareSimulator — CPU.hdl & ALU.hdl',
      statusText: 'SIMULATION READY',
      badgeTitle: 'HDL VERIFICATION',
      badgeValue: '27 / 27 PASS · 0 DIFF',
      eyebrow: 'CH 1–5 · NAND → ALU → RAM16K → CPU',
      headline: '單一 Mux16 同步扇出，67 行完成 16-bit 處理器',
      lines: [
        { k: 'CHIP ALU', v: 'Mux16(a=fOut, b=notFOut, sel=no, out=out, out[15]=ng, out[0..7]=low8, out[8..15]=high8);', accent: true },
        { k: 'CHIP CPU', v: 'And(a=isC, b=jumpCondition, out=loadPC);  // 閘控防止 A 指令誤跳' },
        { k: 'VERIFY  ', v: 'Projects 1–3: 27/27 PASS · CPU.out: 97 lines 0 diff · Mult/Fill: 2/2 PASS', ok: true },
      ],
    },
    {
      id: 'eda',
      label: 'IC EDA',
      windowTitle: 'report_flow.mjs & verify_equiv.mjs — STA / PnR',
      statusText: '80,000 VECTORS OK',
      badgeTitle: 'CROSS-NETLIST',
      badgeValue: '0 ERRORS · 45.1 MHz',
      eyebrow: 'WK 8 · OPEN-SOURCE FPGA / ASIC SYNTHESIS',
      headline: '相同邏輯、不同網表拓撲：ASIC 時脈領先官方 +29.6%',
      lines: [
        { k: 'CPU ASIC', v: '1,205 cells · 2,708.2 µm² (-6.3%) · 22.19 ns → 45.1 MHz (+29.6%)', accent: true },
        { k: 'ALU ASIC', v: '  499 cells · 1,027.2 µm² (-12.6%) · 14.83 ns → 67.4 MHz (+42.5%)' },
        { k: 'EQUIV   ', v: 'seed=20261029 · 4 designs × 20,000 random vectors · lut=0 asic=0', ok: true },
      ],
    },
    {
      id: 'toolchain',
      label: '三層工具鏈',
      windowTitle: 'jackc → VMTranslator → assembler.py',
      statusText: '36 / 36 PASS',
      badgeTitle: 'GOLDEN VM DIFF',
      badgeValue: '35 / 35 ZERO DIFF',
      eyebrow: 'CH 6–11 · JACK → VM → ASM → 16-BIT HACK',
      headline: '零外部依賴全鏈路翻譯，內建雙模 Web 與桌面 GUI',
      lines: [
        { k: 'JACK    ', v: 'let x = a + b;   // Typed AST + 雙層符號表 + temp 0 保護巢狀陣列' },
        { k: 'VM → ASM', v: 'add → @SP; AM=M-1; D=M; A=A-1; M=D+M  // R14 保護 0 參數 return', accent: true },
        { k: 'BINARY  ', v: '1111 0000 1000 1000  (a=1 comp=000010 dest=001 jump=000)', ok: true },
      ],
    },
    {
      id: 'os',
      label: 'Hack OS',
      windowTitle: 'Sys.init() — Hack OS 10-Chapter Architecture',
      statusText: '10 CHAPTERS READY',
      badgeTitle: 'OS MONOGRAPH',
      badgeValue: '3,983 LINES · 8 CLASSES',
      eyebrow: 'CH 12 · FLAT DESIGN / LIBRARY OS',
      headline: '在只有加減法的 16-bit 硬體上，以演算法撐起完整系統',
      lines: [
        { k: 'MATH    ', v: 'twoToThe[0..15] 位元遮罩表 · O(log N) Shift-and-Add 乘除與開根號', accent: true },
        { k: 'MEMORY  ', v: '32K RAM 五段定址地圖 · First-Fit Free List 配置與 O(1) 回收' },
        { k: 'NEXT    ', v: 'Milestone: 依十章規格補齊 8 個 .jack 檔並全鏈路跑起 Pong', ok: true },
      ],
    },
  ],

  /* ---------------- 區塊二：01 / WHY 四大工程支柱 ---------------- */
  pillars: [
    {
      num: '01',
      title: '從 NAND 建構硬體身體',
      body: '不借任何現成元件，從單一反及閘出發，一路堆疊 15 組組合邏輯、18 運算 ALU、階層式 RAM16K，最終串聯出具備 Memory-Mapped I/O 的 16-bit Hack 電腦。',
      badge: '27 / 27 HDL PASS · CPU 97 行 0 差異',
      tone: 'blue',
    },
    {
      num: '02',
      title: '送進 EDA 面對物理現實',
      body: '走出純功能模擬，撰寫自動化 Node.js 腳本把自製 HDL 送入開源 FPGA/ASIC 合成、模擬退火佈局與靜態時序分析，量化看見 16-bit 漣波進位鏈如何決定時脈上限。',
      badge: '45.1 MHz ASIC · 80,000 向量 0 錯誤',
      tone: 'orange',
    },
    {
      num: '03',
      title: '打造三層零誤差翻譯機',
      body: '以零第三方依賴實作雙向組譯器、雙模 VM 轉譯器與遞迴下降 Jack 編譯器，處理 R14 保護返回位址、巢狀陣列 THAT 衝突與零殘檔寫出等實務防呆。',
      badge: '36 / 36 測試 · Golden VM 35 / 35',
      tone: 'green',
    },
    {
      num: '04',
      title: '用 OS 演算法補齊硬體極限',
      body: '在缺乏乘除硬體、MMU 與 GPU 的精簡機器上，完成逾 3,980 行繁體中文十章專書，推導 8 大 OS 類別演算法、32K 記憶體地圖與現代作業系統對照。',
      badge: '10 章專書 · 3,983 行系統導讀',
      tone: 'blue',
    },
  ],

  /* ---------------- 區塊三：模擬器真實腳本與數據 ---------------- */
  simulators: {
    /* Row 1: HardwareSimulator (ALU.tst) */
    aluSteps: [
      { label: 'out = 0',     x: '0000000000000000', y: '1111111111111111', ctrl: '1 0 1 0 1 0', out: '0000000000000000', zr: 1, ng: 0 },
      { label: 'out = 1',     x: '0000000000000000', y: '1111111111111111', ctrl: '1 1 1 1 1 1', out: '0000000000000001', zr: 0, ng: 0 },
      { label: 'out = -1',    x: '0000000000000000', y: '1111111111111111', ctrl: '1 1 1 0 1 0', out: '1111111111111111', zr: 0, ng: 1 },
      { label: 'out = x + y', x: '0000000000010001', y: '0000000000000011', ctrl: '0 0 0 0 1 0', out: '0000000000010100', zr: 0, ng: 0 },
      { label: 'out = x - y', x: '0000000000010001', y: '0000000000000011', ctrl: '0 1 0 0 1 1', out: '0000000000001110', zr: 0, ng: 0 },
      { label: 'out = y - x', x: '0000000000010001', y: '0000000000000011', ctrl: '0 0 0 1 1 1', out: '1111111111110010', zr: 0, ng: 1 },
      { label: 'out = x & y', x: '0000000000010001', y: '0000000000000011', ctrl: '0 0 0 0 0 0', out: '0000000000000001', zr: 0, ng: 0 },
      { label: 'out = x | y', x: '0000000000010001', y: '0000000000000011', ctrl: '0 1 0 1 0 1', out: '0000000000010011', zr: 0, ng: 0 },
    ],

    /* Row 2: CPUEmulator + Fill.asm MMIO */
    cpuFrames: [
      { line: 12, inst: '@KBD        // 讀取 RAM[24576]', pc: 12, a: 24576, d: 65,    outM: '0x0000', writeM: 0, fillCount: 0 },
      { line: 28, inst: '@SCREEN     // 初始化 pointer=16384', pc: 28, a: 16384, d: -1,    outM: '0xFFFF', writeM: 1, fillCount: 8 },
      { line: 45, inst: 'A=M; M=D    // 寫入 0x4000..0x47FF', pc: 45, a: 18432, d: -1,    outM: '0xFFFF', writeM: 1, fillCount: 16 },
      { line: 64, inst: 'A=M; M=D    // 寫入 0x4800..0x4FFF', pc: 64, a: 20480, d: -1,    outM: '0xFFFF', writeM: 1, fillCount: 24 },
      { line: 81, inst: 'A=M; M=D    // 寫入 0x5000..0x57FF', pc: 81, a: 22528, d: -1,    outM: '0xFFFF', writeM: 1, fillCount: 32 },
      { line: 97, inst: 'CPU.out 97 行 0 差異 · Fill PASS',    pc: 97, a: 24575, d: 0,     outM: '0xFFFF', writeM: 0, fillCount: 40 },
    ],

    /* Row 2: Hand-drawn Sketches Lightbox (copied into co_showcase/assets/images/) */
    sketches: [
      {
        src: 'assets/images/cpu-circuit.jpg',
        title: 'Hack CPU 完整資料與控制路徑手繪圖',
        tag: 'CPU.hdl 藍圖',
        desc: '標註指令解碼 I15、A/D Register 寫入條件、writeM = I15·I3，以及防止 A 指令誤跳的 PC 跳躍閘控邏輯。',
      },
      {
        src: 'assets/images/alu-circuit.jpg',
        title: 'Hack ALU 五段運算與單 Mux16 扇出手繪圖',
        tag: 'ALU.hdl 藍圖',
        desc: '呈現 zx/nx、zy/ny 前處理、AND/ADD 並行計算，以及最後一級直接同步分出 out、ng、low8 與 high8 判斷 zr。',
      },
      {
        src: 'assets/images/alu-proof.jpg',
        title: 'ALU 減法運算二補數代數推導（x - y）',
        tag: '代數推導',
        desc: '推導控制位元 010011 如何透過二補數性質 !x = -x - 1，僅用加法器與反相器完成 !(!x + y) = x - y。',
      },
      {
        src: 'assets/images/demorgan-proof.jpg',
        title: '迪摩根定律真值表推導',
        tag: '邏輯基礎',
        desc: '驗證 !(A + B) = A\'·B\' 與 !(A·B) = A\' + B\'，作為全 NAND 閘化與組合邏輯化簡的理論起點。',
      },
    ],

    /* Row 3: IC EDA Real Metrics (from metrics_my_designs.json & metrics_builtin_corpus.json) */
    edaDesigns: {
      CPU: {
        name: 'CPU.hdl',
        rawNand: '2,589 → 2,208',
        dffs: 48,
        outputs: 47,
        vectors: 20000,
        fpga: { self: 26.1, ref: 22.0, max: 90, delta: '+18.6%', critSelf: '38.30 ns', critRef: '45.55 ns', unit: 'MHz' },
        asic: { self: 45.1, ref: 34.8, max: 90, delta: '+29.6%', critSelf: '22.19 ns', critRef: '28.75 ns', unit: 'MHz' },
        area: { self: '2,708.2 µm²', ref: '2,891.6 µm²', delta: '-6.3%' },
        insight: '關鍵路徑卡在 Add16 16-bit 漣波進位鏈；自製版本在 FPGA 與 ASIC 時脈皆領先官方語料。',
      },
      ALU: {
        name: 'ALU.hdl',
        rawNand: '1,279 → 1,183',
        dffs: 0,
        outputs: 18,
        vectors: 20000,
        fpga: { self: 32.8, ref: 30.0, max: 90, delta: '+9.3%',  critSelf: '30.45 ns', critRef: '33.35 ns', unit: 'MHz' },
        asic: { self: 67.4, ref: 47.3, max: 90, delta: '+42.5%', critSelf: '14.83 ns', critRef: '21.16 ns', unit: 'MHz' },
        area: { self: '1,027.2 µm²', ref: '1,175.4 µm²', delta: '-12.6%' },
        insight: '原始閘數僅差 1 顆（1,279 vs 1,278），但單 Mux16 直接扇出改寫映射拓撲，ASIC 提速 42.5%。',
      },
      Inc16: {
        name: 'Inc16.hdl',
        rawNand: '385 → 276',
        dffs: 0,
        outputs: 16,
        vectors: 20000,
        fpga: { self: 46.0, ref: 23.0, max: 90, delta: '+100.0%', critSelf: '21.75 ns', critRef: '43.50 ns', unit: 'MHz' },
        asic: { self: 84.0, ref: 81.0, max: 90, delta: '+3.7%',   critSelf: '11.90 ns', critRef: '12.35 ns', unit: 'MHz' },
        area: { self: '325.0 µm²', ref: '319.2 µm²', delta: '+1.8%' },
        insight: '印證「面積小不等於跑得快」：官方優化閘數更少（224 vs 276），但邏輯級數更深使 FPGA Fmax 減半。',
      },
    },

    /* Row 4: Toolchain Pipeline Runner */
    pipelineStages: [
      {
        stage: '01 · JACK',
        tool: 'jackc/parser.py → Typed AST',
        note: '巢狀陣列 a[b[i]] = c[j] 以 temp 0 暫存，保護 THAT 不被右側覆寫',
        code: [
          'let x = a + b;',
          'let arr[idx] = x;',
        ],
      },
      {
        stage: '02 · HACK VM',
        tool: 'jackc/compiler.py → .vm (Golden 35/35 0 diff)',
        note: '雙層符號表解析區域偏移量，先算 index 再 push base 與官方逐字對齊',
        code: [
          'push local 0   // a',
          'push local 1   // b',
          'add',
          'pop  local 2   // x',
        ],
      },
      {
        stage: '03 · HACK ASM',
        tool: 'code_writer.py (Local Python / Static JS 雙模)',
        note: 'return 優先將 *(endFrame-5) 備份至 R14，避開 0 參數函式覆寫返回位址',
        code: [
          '@SP',
          'AM=M-1         // SP--, 取出 b',
          'D=M            // D = b',
          'A=A-1          // 指向堆疊頂端 a',
          'M=D+M          // RAM[SP-1] = a + b',
        ],
      },
      {
        stage: '04 · 16-BIT HACK',
        tool: 'assembler.py (Two-Pass · 有錯絕不寫檔)',
        note: 'unittest 36/36 PASS · XML 7/7 · Golden VM 35/35 零差異',
        code: [
          '0000000000000000  // @SP',
          '1111110010101000  // AM=M-1',
          '1111110000010000  // D=M',
          '1110110010100000  // A=A-1',
          '1111000010001000  // M=D+M (writeM=1)',
        ],
      },
    ],

    /* Row 5: Hack OS Sys.init 8-Class Console */
    osClasses: [
      {
        name: 'Memory',
        order: '01',
        chapter: 'Ch 03 · 595 行',
        status: 'HEAP 2048..16383 READY',
        title: '零基址 peek/poke 與 First-Fit Free List',
        detail: '利用 Jack 陣列無邊界檢查特性將整個 32K RAM 映射成零基址陣列實現 peek/poke；動態配置採 First-Fit 串列管理，回收僅需 O(1) 頭插法歸還。',
        formula: 'RAM[0..255] Static | [256..2047] Stack | [2048..16383] Heap | [16384..24575] Screen',
      },
      {
        name: 'Math',
        order: '02',
        chapter: 'Ch 02 · 572 行',
        status: 'twoToThe[0..15] INIT',
        title: '無乘除硬體的 O(N) 位元演算法',
        detail: '預建 twoToThe[0..15] 靜態表（善用 bit 15 溢位為 -32768 正好構成符號位遮罩），以 Shift-and-Add 乘法、遞迴倍增除法與位元二分開根號取代天真連加連減。',
        formula: 'multiply: O(16) bit-shift · divide: 2*q + remainder · sqrt: binary search [7..0]',
      },
      {
        name: 'Screen',
        order: '03',
        chapter: 'Ch 04 · 圖形引擎',
        status: 'MMIO 0x4000 MAP OK',
        title: '512×256 單色畫布與無除法增量畫線',
        detail: '直接對記憶體映射區 RAM[16384..24575] 執行位元遮罩繪點，水平線以整字組 16-bit 批次加速，斜線以增量誤差步進避免昂貴的乘法與除法。',
        formula: 'addr = 16384 + (32 * y) + (x / 16) · bit = x % 16',
      },
      {
        name: 'Output',
        order: '04',
        chapter: 'Ch 05 · 終端機輸出',
        status: '23×64 CHAR GRID OK',
        title: '11×8 點陣字型與文字游標狀態機',
        detail: '將 ASCII 字元編碼為 11×8 點陣陣列寫入 Screen 記憶體，維護 23 列 × 64 行終端機游標位置、自動換行、倒退清除與整數輸出。',
        formula: 'Font: 11px × 8px bitmap · Viewport: 23 rows × 64 cols',
      },
      {
        name: 'Keyboard',
        order: '05',
        chapter: 'Ch 06 · 輸入輪詢',
        status: 'MMIO 0x6000 POLL OK',
        title: '記憶體映射掃描碼輪詢與按鍵去彈跳',
        detail: '持續輪詢唯讀位址 RAM[24576] 偵測鍵盤掃描碼，透過「等待按下 → 紀錄鍵值 → 等待放開」三階段迴圈實現 readChar 與 readLine。',
        formula: 'keyPressed() => Memory.peek(24576)',
      },
      {
        name: 'String',
        order: '06',
        chapter: 'Ch 07 · 字串與轉換',
        status: 'INT PARSE / -32768 OK',
        title: '遞迴 setInt 與 -32768 二補數溢位特判',
        detail: '16-bit 有號整數最小值 -32768 取負號仍會溢位為 -32768，必須在 setInt 中進行專門邊界特判，才能安全轉換全部 65,536 個整數值。',
        formula: 'if (val == -32768) => handle "-32768" literal directly',
      },
      {
        name: 'Array',
        order: '07',
        chapter: 'Ch 07 · 動態陣列',
        status: 'FUNC ALLOC CONTRACT',
        title: 'Array.new 為何必須是 function 而非 constructor',
        detail: 'Array 沒有固定欄位（field count = 0），若宣告為 constructor 會誘發編譯器自動產生 Memory.alloc(0)；改用 function 直接回傳 Memory.alloc(size) 位址。',
        formula: 'function Array new(int size) { return Memory.alloc(size); }',
      },
      {
        name: 'Sys',
        order: '08',
        chapter: 'Ch 08–10 · 開機契約',
        status: 'CALL Main.main() -> HALT',
        title: '四層開機鏈與現代 OS 設計對照',
        detail: '承接 Hardware Reset → VM Bootstrap (SP=256) → Sys.init() 依序喚醒 8 大模組並交棒 Main.main()；第 10 章並對照 MMU、Ring 0/3 等 10 項現代 OS 機制。',
        formula: 'Reset -> SP=256 -> Sys.init -> Main.main() -> Sys.halt()',
      },
    ],
  },

  /* ---------------- 區塊四：03 / FILM 五幕動態敘事劇場 ---------------- */
  filmScenes: [
    {
      id: 'act-1',
      num: '01',
      short: '抽象階梯',
      title: '抽象的階梯：用介面契約馴服複雜度',
      caption: '每一層只向上暴露乾淨的輸入輸出規格，讓數千顆邏輯閘化作可安心疊加的積木。',
      durationMs: 7000,
      kind: 'ladder',
      tiers: [
        { name: 'NAND',   sub: '物理原語',     contract: 'out = !(a & b)',             scale: '1 Primitive Gate' },
        { name: 'ALU',    sub: '18 運算核心',  contract: '6-bit ctrl → out, zr, ng',   scale: '1,183 Opt NAND' },
        { name: 'RAM16K', sub: '循序記憶體',   contract: 'addr[14], load → out(t)',    scale: '4 × RAM4K' },
        { name: 'CPU',    sub: '儲存程式引擎', contract: 'inst[16], inM → outM, pc',   scale: '2,208 NAND · 48 DFF' },
      ],
    },
    {
      id: 'act-2',
      num: '02',
      short: '矽晶片現實',
      title: '矽晶片的現實：邏輯深度決定時脈天花板',
      caption: 'EDA 實體合成揭開物理真相：CPU 與 ALU 時脈上限全受制於 16-bit 漣波進位鏈，且網表寫法直接改寫 PPA。',
      durationMs: 8000,
      kind: 'eda',
      bars: [
        { label: 'CPU · FPGA（LUT4 退火中位數）', self: 26.1, ref: 22.0, max: 75, delta: '+18.6%', note: '38.30 ns vs 45.55 ns' },
        { label: 'CPU · ASIC（標準元件佈局）',   self: 45.1, ref: 34.8, max: 75, delta: '+29.6%', note: '面積 2,708.2 µm² (-6.3%)' },
        { label: 'ALU · ASIC（單 Mux16 扇出）',  self: 67.4, ref: 47.3, max: 75, delta: '+42.5%', note: '面積 1,027.2 µm² (-12.6%)' },
      ],
      footnote: '跨網表等效性驗證：4 設計 × 20,000 隨機向量 = 80,000 次比對，0 錯誤。',
    },
    {
      id: 'act-3',
      num: '03',
      short: '翻譯藝術',
      title: '翻譯的藝術：一行程式碼的四段降維旅程',
      caption: '高階語句歷經編譯器、虛擬機與組譯器層層轉化，最終化為直接驅動 CPU 接腳的 16 個電壓位元。',
      durationMs: 8000,
      kind: 'translate',
      chain: [
        { tag: 'JACK', code: 'let x = a + b;' },
        { tag: 'VM',   code: 'push local 0 · push local 1 · add · pop local 2' },
        { tag: 'ASM',  code: '@SP · AM=M-1 · D=M · A=A-1 · M=D+M' },
      ],
      word: {
        label: 'M=D+M → 1111 0000 1000 1000',
        bits: [
          { b: '111',    k: 'C-op', d: 'C 指令' },
          { b: '1',      k: 'a',    d: '取 RAM[A]' },
          { b: '000010', k: 'comp', d: 'ALU D+M' },
          { b: '001',    k: 'dest', d: 'writeM=1' },
          { b: '000',    k: 'jump', d: '無跳躍' },
        ],
      },
    },
    {
      id: 'act-4',
      num: '04',
      short: '軟硬體權衡',
      title: '軟硬體的權衡：精簡矽面積，演算法補能力',
      caption: 'Hack 硬體只留下加減與邏輯運算，將複雜的乘除、記憶體配置與幾何繪圖交給作業系統演算法完成。',
      durationMs: 8000,
      kind: 'tradeoff',
      hw: [
        'ALU 僅支援 18 種基本加減與位元邏輯',
        '無硬體乘法器、除法器、MMU 與 GPU',
        'I/O 全採記憶體映射（Screen 0x4000 / KBD 0x6000）',
      ],
      sw: [
        'Math：預建 twoToThe[0..15] 以 O(log N) 位移完成乘除開根號',
        'Memory：以 First-Fit Free List 管理 2048..16383 Heap 空間',
        'Screen / Output：無除法增量畫線與 11×8 點陣字型渲染',
      ],
    },
    {
      id: 'act-5',
      num: '05',
      short: '貫穿頓悟',
      title: '貫穿的頓悟',
      caption: '走完從單一邏輯閘到作業系統架構的完整旅程後，最深刻的一句結論。',
      durationMs: 6500,
      kind: 'epiphany',
      quote: '底層沒有黑魔法，只是層層封裝。',
      subquote: '只要把簡單規則一層層切乾淨、守住每一道介面契約，就能從一顆 NAND 邏輯閘，親手造出整台 16-bit 電腦與系統工具鏈。',
      tags: ['NAND → ALU → CPU', 'FPGA / ASIC STA', 'ASM → VM → JACK → OS'],
    },
  ],
};

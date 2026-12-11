# 第 3 章：王牌一——第 8 週 IC EDA 實體合成與驗證實驗

## 1. 一句話先搞懂這關在幹嘛

前面你在 Nand2Tetris 模擬器跑出「Comparison ended successfully」，只是證明邏輯沒錯；這一關是把你親手寫的 `And`、`Inc16`、`ALU`、`CPU` **丟進真實晶片設計的縮小版 EDA 管線，量測它們變成實體 FPGA 與 ASIC 電路後「佔多大面積、線有多長、最高能跑幾 MHz」，還寫程式證明合成器沒把你的電路改壞**。

這是你期末報告的**第一張王牌**——多數同學只停在功能模擬，但你做了**量化 PPA 對照實驗**和**跨網表等效性驗證**。

---

## 2. 檔案地圖與資料流

所有真實腳本與實驗數據都在 [`報告/`](../報告) 下：

- [`報告/data/report_flow.mjs`](../報告/data/report_flow.mjs)：批次執行 ①～⑦ 完整 EDA 管線（FPGA 退火連跑 **5 次取中位數** + ASIC 支線），輸出 JSON
- [`報告/data/verify_equiv.mjs`](../報告/data/verify_equiv.mjs)：固定隨機種子 `20261029`，切開 DFF 灌入 **20,000 組隨機向量**，比對展平 NAND / FPGA LUT4 / ASIC 標準元件三種網表
- [`報告/data/metrics_my_designs.json`](../報告/data/metrics_my_designs.json)：你親手寫的 `ALU`、`CPU`、`Inc16`、`And` 實測 PPA 數據
- [`報告/data/metrics_builtin_corpus.json`](../報告/data/metrics_builtin_corpus.json)：官方標準解答（對照組）跑完全相同管線的 PPA 數據
- [`報告/data/equivalence_my_designs.json`](../報告/data/equivalence_my_designs.json)：等效性驗證報告（4 個設計 × 20,000 向量，**LUT 與 ASIC 錯誤數全為 0**）
- [`報告/README.md`](../報告/README.md) + [`報告/figures/`](../報告/figures)（`fig1`～`fig9`）：方法反思與各階段截圖

```mermaid
flowchart TD
    HDL["你的 HDL（01/, 02/, 03/, 05/）\nvs 官方對照組"] --> S1["① RTL 展開（elab）\n解析階層與匯流排"]
    S1 --> S2["② 展平網表（flattenChip）\n全拆成位元級 NAND + DFF"]
    S2 --> S3["③ 技術無關最佳化（optimizeGates）\n常數傳播 + 雙重否定消去"]

    S3 --> FPGA_MAP["④a FPGA 映射（MicroSyn）\n貪婪覆蓋成 4-輸入查表 LUT4"]
    FPGA_MAP --> FPGA_PR["⑤a 模擬退火佈局（SA × 5 次取中位數）\n⑥a A* 迷宮繞線 → ⑦a STA"]

    S3 --> ASIC_MAP["④b ASIC 映射（AsicSyn）\n對應 INV / NAND2 / AOI21 / MUX2 / DFF"]
    ASIC_MAP --> ASIC_PR["⑤b 標準列佈局（Row-based）\n⑥b 繞線 → ⑦b STA"]

    S2 -. "參考基準" .-> EQ["verify_equiv.mjs\n切開 DFF × 20,000 隨機向量"]
    FPGA_MAP -. "待測 LUT4" .-> EQ
    ASIC_MAP -. "待測 ASIC" .-> EQ
```

---

## 3. 直接看你自己的程式碼

### 片段一：`report_flow.mjs`——為什麼要自己寫腳本跑 5 次取中位數？

摘自 [`報告/data/report_flow.mjs`](../報告/data/report_flow.mjs)（第 33–60 行）：

```javascript
const RUNS = 5;
for (const top of tops) {
  const e = elab(lib, top);
  const syn = new MicroSyn();

  // ① 展平 → 位元級 NAND/DFF 網表 ；② 技術無關最佳化
  const flat = syn.flattenChip(e, e.chips[e.names[top]]);
  const opt = syn.optimizeGates(flat);
  const rawGates = flat.gates.filter((g) => g.type === 'NAND').length;
  const optGates = opt.gates.filter((g) => g.type === 'NAND').length;

  // ③ LUT4 技術映射
  const lutNet = syn.synthesize(e, top);
  ...
  // ④⑤⑥ 佈局 / 繞線 / STA（退火有隨機性 → 跑 5 次）
  const fpgaRuns = [];
  for (let i = 0; i < RUNS; i++) {
    const r = new MicroPnR().run(lutNet);
    fpgaRuns.push({
      grid: `${r.grid.width}x${r.grid.height}`,
      wire: r.stats.totalWireLength,
      critNs: Number(r.stats.criticalPathNs),
      fmax: Number(r.stats.fmaxMHz),
    });
  }

  // ASIC 支線：標準元件映射 + row-based 佈局 + STA
  const asicNet = new AsicSyn().map(opt, top);
  const asic = new AsicPnR().run(asicNet);

  const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
```

- **這幾行在幹嘛**：把 `hack-computer` 網頁按鈕背後的 `elab`、`MicroSyn`、`MicroPnR`、`AsicSyn`、`AsicPnR` 模組直接拉進 Node.js 做成批次實驗。
- **為什麼非跑 5 次取中位數不可**：因為 FPGA 佈局用的是**模擬退火（Simulated Annealing, SA）**——它會隨機交換元件位置來降低半週長線長（HPWL），每次跑出來的線長都會有大約 ±1% 的隨機波動。如果在網頁上只截一次圖，剛好抽到運氣最好或最差的那次會不客觀；跑 5 次取 `median` 才能拿到可重現、可比較的實驗數據。

---

### 片段二：`verify_equiv.mjs`——把 48 顆 DFF 切開做跨網表等效驗證

摘自 [`報告/data/verify_equiv.mjs`](../報告/data/verify_equiv.mjs)（第 27–28、86–103 行）：

```javascript
// 固定種子 → 結果可重現
let seed = 20261029;
const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000;
...
  const qNets = lutNet.dffs.map((d) => d.out);

  let badLut = 0, badAsic = 0, firstBad = null;
  for (let t = 0; t < N; t++) {
    const vec = flat.primaryInputs.map(() => (rand() < 0.5 ? 0 : 1));
    const q = new Map(qNets.map((n) => [n, rand() < 0.5 ? 0 : 1]));
    const ref = evalFlat(flat, vec, q);
    const a = evalLut(lutNet, vec, q);
    const b = evalAsic(asicNet, vec, q);
    let bad = false;
    for (const n of lutNet.outputs) {
      if (n === '0' || n === '1') continue;
      const r = ref.get(n);
      if (a.get(n) !== r) { badLut++; bad = true; }
      if (b.get(n) !== r) { badAsic++; bad = true; }
    }
    if (bad && firstBad === null) firstBad = t;
  }
```

- **這幾行在幹嘛**：對每個設計生成 20,000 組隨機輸入，同時丟進「展平原始 NAND 網表（參考）」、「FPGA LUT4 網表」、「ASIC 標準元件網表」，逐一比對每一個輸出位元是不是一模一樣。
- **最精妙的一招——切開 DFF**：`CPU` 裡面有 **48 顆 `DFF`**（`ARegister` 16 顆 + `DRegister` 16 顆 + `PC` 16 顆），它們是有狀態的循序元件，沒辦法直接當純組合邏輯算。你的做法是把這 48 顆 DFF 的輸出線 `qNets` **切開當作額外的虛擬輸入（Pseudo-Primary Inputs）**，一起隨機給 `0/1` 狀態，驗證「在任意暫存器狀態＋任意指令輸入下，三種網表算出的輸出和次態完全一致」！

---

### 片段三：直接看你的真實 JSON 數據表（`metrics_my_designs.json` vs `metrics_builtin_corpus.json`）

| 設計 | 版本 | 原始 NAND | 最佳化 NAND | FPGA LUT4 | FPGA Fmax (MHz) | ASIC 元件數 | ASIC 面積 ($\mu m^2$) | ASIC 關鍵路徑 (ns) | ASIC Fmax (MHz) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **ALU** | **你的設計** | 1,279 | 1,183 | 209 | **32.8** | **499** | **1,027.2** | **14.83** | **67.4** |
| **ALU** | 官方對照組 | 1,278 | 1,174 | **177** | 30.0 | 594 | 1,175.4 | 21.16 | 47.3 |
| **CPU** | **你的設計** | **2,589** | 2,208 | 372 | **26.1** | **1,205** | **2,708.2** | **22.19** | **45.1** |
| **CPU** | 官方對照組 | 2,632 | 2,176 | **344** | 22.0 | 1,348 | 2,891.6 | 28.75 | 34.8 |
| **Inc16** | **你的設計** | 385 | 276 | **44** | **46.0** | **153** | 325.0 | **11.90** | **84.0** |
| **Inc16** | 官方對照組 | 384 | **224** | 60 | 23.0 | 174 | **319.2** | 12.35 | 81.0 |
| **And** | **你的設計** | 2 | 2 | 1 | 689.7 | 2 | 3.0 | 0.30 | 3,311.3 |

---

## 4. 這關最容易被問倒的 3 個核心觀念／踩坑點（老師必考三題！）

### 核心題 1：為什麼你的 `ALU` 原始 NAND 只比官方多 1 顆（1,279 vs 1,278），合成出來的結果卻整個大逆轉？
先看數據反差有多驚人：
- **FPGA LUT 數**：官方較少（177 vs 209，差了 18%），但你的 FPGA Fmax 反而較快（32.8 vs 30.0 MHz）。
- **ASIC 後端**：你的面積更小（1,027.2 vs 1,175.4 $\mu m^2$）、元件更少（499 vs 594，特別是 `INV` 少了 61 顆、`AOI21` 少了 16 顆）、線長更短（16,034 vs 22,737 $\mu m$），**ASIC Fmax 更從 47.3 MHz 大幅反超到 67.4 MHz（快了 42.5%）**！

**真正原因（直接講透，老師會刮目相看）**：
1. 技術映射（Techmap）是一個 **NP-hard 最佳化問題**，這個教學 EDA 工具用的是**貪婪覆蓋演算法（Greedy Covering）**——它會依照網表展開後的**拓撲順序**，一路吃進相鄰的邏輯閘打包成 LUT4 或標準元件（`INV`、`NAND2`、`AOI21`、`MUX2`）。
2. 你跟官方的 `ALU.hdl` 邏輯功能 100% 等價，但**內部元件宣告順序與輸出別名寫法不同**（加上你在第 1 章的 `Or8Way.hdl` 用了平衡二元樹），改變了 DAG（有向無環圖）的拓撲結構與節點編號順序。
3. 結果貪婪演算法在「先切哪塊邏輯錐」上做出了不同選擇：你的網表對 ASIC 標準元件映射更友善（大幅減少了冗餘的 `INV` 反相器與多餘級數，關鍵路徑從 21.16 ns 降到 14.83 ns），在 FPGA 上雖然多用了幾顆 LUT4，但單條路徑穿過的 LUT 級數反而更淺（30.45 ns vs 33.35 ns）！
4. **結論**：寫 HDL 不是寫軟體——**程式碼結構與階層寫法，即使功能一模一樣，也會直接牽動實體晶片的 PPA（Power, Performance, Area）**！

### 核心題 2：為什麼 `Inc16` 官方最佳化後 NAND 閘更少（224 vs 276），FPGA Fmax 卻直接砍半（23.0 MHz vs 46.0 MHz）？
看這組數字最打臉「閘數少就跑得快」的直覺：
- 官方 `Inc16` 最佳化完只剩 **224 顆 NAND**（比你少 52 顆），但映射後竟變成 **60 顆 LUT4**、關鍵路徑拉長到 **43.5 ns**，Fmax 掉到 **23.0 MHz**！
- 你的 `Inc16` 雖然留有 **276 顆 NAND**，卻壓縮成 **44 顆 LUT4**、關鍵路徑只有 **21.75 ns**，Fmax **整整翻倍到 46.0 MHz**！

**背後的物理原理**：
- 決定晶片最高時脈 $F_{\max} = \frac{1}{T_{\text{crit}}}$ 的**不是總閘數，而是最長那一條路徑的邏輯深度（Logic Depth）**！
- `Inc16` 的本質是一條 **16-bit 漣波進位鏈（Ripple-Carry Chain）**，從 bit 0 一路傳到 bit 15。每過 1 顆 FPGA LUT4 都要付約 **1.2 ns** 的固定查表過路費。
- 你的寫法讓 LUT4 映射器把相鄰位元的進位邏輯更有效地合併進同一顆 4-輸入查表（44 顆 LUT，關鍵路徑約穿過 18 級 LUT ≈ 21.75 ns）；而官方版雖然閘數化簡得較多，卻在打包 LUT4 時切得更碎，讓進位訊號被迫多穿過將近一倍的 LUT 層數（約 36 級 ≈ 43.5 ns），頻率就直接腰斬！這也證明了計算機結構的核心名言：**「面積小 ≠ 跑得快，關鍵路徑深度才是時脈上限的天花板」**。

### 核心題 3：`verify_equiv.mjs` 跑 20,000 組隨機向量全對，能代表「100% 數學證明絕對正確」嗎？
**絕對不能這樣誇口！主動點出它的原理與極限，反而會讓老師覺得你非常專業：**
- **它的原理（隨機模擬等效檢查）**：把 48 顆 DFF 切開當虛擬輸入後，你的 `CPU` 共有 $33\text{（主輸入）} + 48\text{（DFF 狀態）} = 81$ 個輸入位元。每跑一組隨機向量，就是在 $2^{81}$ 種可能輸入裡抽樣檢查 1 個點，確認 `flat`、`lutNet`、`asicNet` 的 47 個輸出位元全相同。
- **它的極限（為什麼不是 Formal Verification）**：
  1. $2^{81} \approx 2.4 \times 10^{24}$，20,000 組隨機抽樣對「抓出系統性映射 bug」非常有效（只要某種閘映射寫錯，幾乎幾十組內就會炸出錯誤），但它**無法保證覆蓋極罕見的單點角落案例（Corner Case）**。
  2. 另外，把 DFF 切開驗證的是「組合邏輯與次態函數等價」，並不包含時序違規（Setup/Hold Time）或真實矽晶片的寄生電容效應。
  3. **業界怎麼做到 100% 證明**：必須用**形式驗證（Formal Equivalence Checking）**，把兩個網表的輸出做 `XOR` 組成 Miter 電路，再丟給 **SAT Solver 或 BDD（二元決策圖）** 證明「不存在任何一組輸入能讓輸出不同」。

*(加碼小提醒：別忘了 `report_flow.mjs` 的模型延遲與面積是教學簡化參數，例如 LUT 1.2 ns、INV 1 $\mu m^2$、DFF 8 $\mu m^2$，且不含 SRAM 巨集如 `RAM16K`／`Screen`，因此數值用於**相對 PPA 比較**而非真實 Tape-out 規格。)*

---

## 5. 上台 30 秒口語講法

> 「第 8 週我把自製的 `ALU`、`CPU` 跟 `Inc16` 送進開源 EDA 管線，並自己寫了 Node.js 腳本對比官方解答、把隨機退火跑 5 次取中位數。最震撼的發現有兩個：第一，就算功能 100% 相同、原始閘數只差 1 顆，因為 HDL 寫法順序改變了**貪婪映射**的切割方式，我的 `ALU` 在 ASIC 面積和頻率都反超官方；第二，在 `Inc16` 裡官方閘數更少但 FPGA 頻率反而砍半，這親眼印證了決定時脈的是**關鍵路徑的邏輯深度**而不是總面積。最後我把 CPU 的 48 顆 DFF 切開跑 **20,000 組隨機向量等效驗證**，確認三種網表輸出零誤差，同時也清楚它與業界 SAT 形式驗證的差別。」

**必抓 3 個關鍵字**：`貪婪映射改變 PPA`、`關鍵路徑邏輯深度（漣波進位）`、`切開 DFF 做跨網表等效驗證`

---

[⬅ 上一章：機器語言與 Hack Computer](./ch02_machine_and_cpu_ch4_to_ch5.md) ｜ [🏠 回到總目錄](./README.md) ｜ [下一章：雙向組譯器 ➡](./ch04_assembler_ch6.md)

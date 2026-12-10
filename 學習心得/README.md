<div align="center">

# From NAND to Compiler & OS

**115 學期《計算機結構》全棧實作紀錄 —— 從單一 `NAND` 閘到處理器、IC EDA 合成、組譯器、虛擬機、編譯器與作業系統設計**

[![Language](https://img.shields.io/badge/Language-HDL%20%7C%20Python%20%7C%20JS-1f6feb?style=flat-square)](#快速開始與目錄導覽)
[![Dependencies](https://img.shields.io/badge/Dependencies-Zero%20External%20Libs-2da44e?style=flat-square)](#介面與呈現方式實驗)
[![EDA Verified](https://img.shields.io/badge/EDA%20Equiv-80%2C000%20Vectors%20%7C%200%20Errors-8250df?style=flat-square)](#亮點實驗ic-eda-合成與-ppa-量化對比)
[![Jack Compiler](https://img.shields.io/badge/Jack%20Compiler-36%2F36%20PASS%20%7C%200%20Golden%20Diffs-2da44e?style=flat-square)](#硬核實作細節與避坑筆記)
[![OS Guide](https://img.shields.io/badge/Hack%20OS%20Guide-3%2C900%2B%20Lines-d29922?style=flat-square)](#五層抽象架構與專案全貌)

</div>

<br />

| 硬體與 EDA 合成 | 跨網表等效性驗證 | Jack 編譯器驗證 | 工程化介面實驗 |
| :---: | :---: | :---: | :---: |
| **45.1 MHz**（自製 CPU ASIC）<br /><sub>勝過官方對照組 **+29.6%**（ALU **+42.5%**）</sub> | **80,000 次**隨機向量<br /><sub>4 設計 × 20K 向量｜NAND / LUT4 / ASIC **0 錯誤**</sub> | **36 / 36 PASS**<br /><sub>XML **7/7**｜Golden VM **35/35 零差異**</sub> | **5 種呈現形式**<br /><sub>批次腳本 / 單檔 HTML / 雙模 Web / GUI / 專書</sub> |

---

這是我 115 學期在金門大學資工系修《計算機結構》的完整實作倉庫（作者：**邱祺峰**，學號 `111410543`）。專案以 **Nand2Tetris** 為骨幹，從最底層的 `NAND` 邏輯閘一路往上寫到 16-bit CPU、組合語言、組譯器、VM 轉譯器、高階語言編譯器與 OS 架構導讀，並在期中把親手寫的 HDL 送進開源 IC EDA 工具跑完合成、佈局繞線與時序分析。

這份 `README` 同時寫給兩群人看：給未來的自己當索引，忘記哪一層怎麼接時能直接翻回來；也給教授、面試官或路過的開發者快速檢視整套軟硬體的實作深度、實測數據與待補缺口。

---

## 五層抽象架構與專案全貌

<p align="center"><img src="./assets/architecture.svg" alt="Nand2Tetris Full-Stack Architecture" width="100%" /></p>

> **Hack 電腦與現代電腦的邊界**  
> 整套架構依序拆成五層：`Gates` → `Register + Memory + ALU` → `Machine: CPU + Memory + IO` → `VM: Virtual Machine` → `OS + Compiler`。與現代電腦相比，這台 16-bit Hack 機器**沒有硬碟（Disk）、沒有檔案系統、沒有 MMU 與特權模式（Ring 0/3）**；所有 I/O 皆採 **Memory-Mapped**——寫入 `RAM[16384..24575]` 直接操作 512×256 螢幕像素，讀取 `RAM[24576]` 即為鍵盤掃描碼。拿掉這些複雜度後，從閘電路到編譯器的整條鏈路才能在一學期內全部實作完畢。

### 各層實作與驗證總覽

| 層級 | 週次／章節 | Repo 路徑 | 核心檔案與實作規模 | 實測驗證狀態 |
|---|---|---|---|---|
| **L1 Gates** | W3｜Ch 1 | [`01/`](../01) | 15 個組合邏輯閘 `.hdl`（純 `NAND` 向上堆疊） | `.out` vs `.cmp`：**15 / 15 PASS** |
| **L2 Reg + Mem + ALU** | W3–4｜Ch 2–3 | [`02/`](../02)、[`03/`](../03) | 5 個算術晶片（含 18 運算 `ALU.hdl`）＋ 7 個循序／RAM 晶片 | `.out` vs `.cmp`：**12 / 12 PASS**（`PC.hdl` 待補） |
| **L3 Machine** | W5–7｜Ch 4–5 | [`04/`](../04)、[`作業(圖片)/`](../作業%28圖片%29)、[`05/`](../05) | `Mult.asm`、`Fill.asm`；4 張手繪電路；`Memory`/`CPU`/`Computer.hdl` | `Mult`/`FillAutomatic` **2/2 PASS**；`CPU.out` 97 行 **0 差異** |
| **L3 延伸｜IC EDA** | W8｜實體設計 | [`報告/`](../報告) | `report_flow.mjs`、`verify_equiv.mjs`、9 張圖表、HTML/PDF 報告 | 5 次退火中位數定量＋**80,000 次**等效性驗證 **0 錯誤** |
| **L4 Assembler** | W10｜Ch 6 | [`06/assembler/`](../06/assembler) | `assembler.py`（516 行 CLI）＋ `index.html`（2,697 行單檔工作台） | 支援 ASM ↔ HACK 雙向轉換、官方範例與逐行 Diff |
| **L4 VM** | W11｜Ch 7–8 | [`08/vmtranslator/`](../08/vmtranslator) | Python 核心（637 行）＋ `web_demo.py` ＋ 純 JS `web/translator.js` | 完整 Ch 7/8 指令集、Bootstrap 與靜態跨檔隔離 |
| **L5 Compiler** | W12｜Ch 10–11 | [`jack-compiler/`](../jack-compiler) | `jackc/`（12 模組，2,070 行，含 `gui.py`）＋ `tests/` | **36 / 36 測試 PASS**；XML **7/7**、Golden VM **35/35 零差異** |
| **L5 OS** | W13｜Ch 12 | [`os-book/`](../os-book) | 主手冊 ＋ `chapters/ch01`～`ch10`（逾 3,900 行／約 241 KB） | 完整覆蓋 8 大 OS 類別演算法與現代 OS 對照（實作待補） |

---

## 介面與呈現方式實驗

寫這批系統軟體作業時，看懂規格後核心邏輯大多很快就能落地，單純讓終端機印出 `PASS` 其實沒有什麼特別的感覺；真正讓我反覆停下來想的，反而是**「這個底層工具該用什麼介面呈現，才不會交完作業就再也沒人想打開」**。

因此這學期從第 8 週開始，我刻意在每個階段換一種交付與互動形式，當作對工具呈現方式的實驗：

| 階段 | 對象工具 | 採用的呈現方式 | 設計目的與實際落地內容 |
|---|---|---|---|
| **第 8 週** | IC EDA 實驗（[`報告/`](../報告)） | **自動化批次腳本 ＋ 量化圖表報告** | 擺脫單次 GUI 截圖的主觀誤差，用 Node.js 腳本自動跑 5 次退火取中位數與 20K 隨機向量驗證，產出 JSON 與 HTML/PDF 正式報告。 |
| **第 10 週** | Hack 組譯器（[`06/assembler/`](../06/assembler)） | **2,697 行單檔離線 HTML 工作台** | 零安裝、不起伺服器，雙擊 [`index.html`](../06/assembler/index.html) 即可雙向轉換 ASM ↔ HACK、用色塊拆解 16-bit 指令欄位、查符號表並與官方 `.hack` 逐行 Diff。 |
| **第 11 週** | VM 轉譯器（[`08/vmtranslator/`](../08/vmtranslator)） | **本機 Python / 靜態 JS 雙模 Web Demo** | 本機執行 [`web_demo.py`](../08/vmtranslator/web_demo.py) 走 Python 後端（`LOCAL / Python 3`）；丟上 GitHub Pages 無後端時透過 `/api/health` 自動降級為純前端逐字移植版 [`translator.js`](../08/vmtranslator/web/translator.js)（`STATIC / Browser JS`）。 |
| **第 12 週** | Jack 編譯器（[`jack-compiler/`](../jack-compiler)） | **標準庫 `tkinter` 桌面 GUI** | 在 CLI 之外以零外部依賴的 `tkinter` 包裝 [`gui.py`](../jack-compiler/jackc/gui.py)（415 行），Windows 雙擊 `JackCompiler-GUI.bat` 即可批次選檔、同時輸出 `.vm`/`.xml`/`T.xml` 並預覽。 |
| **第 13 週** | Hack 作業系統（[`os-book/`](../os-book)） | **結構化繁中技術專書（10 章）** | 動手寫 Project 12 前先將 8 大 OS 類別拆成逾 3,900 行導讀文件，把記憶體地圖、演算法推導、實作陷阱與現代 OS 對照一次寫透。 |

---

## 亮點實驗：IC EDA 合成與 PPA 量化對比

第 8 週我把自製的 `And.hdl`、`Inc16.hdl`、`ALU.hdl`、`CPU.hdl` 送進開源工具 `hack-computer` 與 `veryl2chip IDE`，完整跑完 **① RTL 展開 → ② 邏輯網表 → ③ 技術無關最佳化 → ④ LUT4 / 標準元件映射 → ⑤ 模擬退火佈局 → ⑥ A* 迷宮繞線 → ⑦ 靜態時序分析（STA）**，並抓取工具內建的 Nand2Tetris 官方標準解答當作對照組（FPGA 退火皆跑 5 次取中位數）：

| 電路 | 版本 | Raw → Opt NAND | LUT4 / DFF | FPGA 關鍵路徑 | FPGA $F_{\max}$ | ASIC 元件數 | ASIC 面積 ($\mu\text{m}^2$) | ASIC 關鍵路徑 | ASIC $F_{\max}$ |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **`Inc16`** | 自製 | 385 → 276 | 44 / 0 | 21.75 ns | **46.0 MHz** `(+100.0%)` | 153 | 325.0 | 11.90 ns | **84.0 MHz** `(+3.7%)` |
| **`Inc16`** | 官方 | 384 → 224 | 60 / 0 | 43.50 ns | 23.0 MHz | 174 | 319.2 | 12.35 ns | 81.0 MHz |
| **`ALU`** | 自製 | 1,279 → 1,183 | 209 / 0 | 30.45 ns | **32.8 MHz** `(+9.3%)` | 499 | **1,027.2** `(-12.6%)` | 14.83 ns | **67.4 MHz** `(+42.5%)` |
| **`ALU`** | 官方 | 1,278 → 1,174 | 177 / 0 | 33.35 ns | 30.0 MHz | 594 | 1,175.4 | 21.16 ns | 47.3 MHz |
| **`CPU`** | 自製 | 2,589 → 2,208 | 372 / 48 | 38.30 ns | **26.1 MHz** `(+18.6%)` | 1,205 | **2,708.2** `(-6.3%)` | 22.19 ns | **45.1 MHz** `(+29.6%)` |
| **`CPU`** | 官方 | 2,632 → 2,176 | 344 / 48 | 45.55 ns | 22.0 MHz | 1,348 | 2,891.6 | 28.75 ns | 34.8 MHz |

**核心發現：**
- **寫法順序直接改寫 PPA**：自製 `ALU.hdl` 與官方解答原始閘數只差 1 顆（1,279 vs. 1,278），但我在最後一級直接從單一 `Mux16` 同步扇出 `out` / `ng` / `low8` / `high8`（少一層輸出別名），改變了貪婪 LUT 覆蓋與標準元件映射順序，結果 ASIC 面積省了 **12.6%**、時脈快了 **42.5%**。
- **面積小不等於跑得快**：`ALU`（30.45 ns ≈ 25 級 LUT4）與 `CPU`（38.30 ns）的關鍵路徑幾乎全卡在 `Add16` 的 **16-bit 漣波進位鏈（Ripple-Carry Chain）**；官方 `Inc16` 雖然最佳化後閘數更少（224 vs. 276），但邏輯級數較深導致 FPGA $F_{\max}$ 直接砍半。
- **等效性驗證零錯誤**：[`verify_equiv.mjs`](../報告/data/verify_equiv.mjs) 以固定種子 `20261029` 將 `CPU` 的 48 顆 DFF 切開為虛擬輸入，對 4 個電路各灌 20,000 組隨機向量（共 **80,000 次**），比對展平 NAND、LUT4 與 ASIC 網表輸出，錯誤數全為 **0**。

<details>
<summary>展開：EDA 腳本設計與教學延遲模型說明</summary>

- [`報告/data/report_flow.mjs`](../報告/data/report_flow.mjs) 直接匯入 `hack-computer` 的 `elab`、`MicroSyn`、`MicroPnR`、`AsicSyn`、`AsicPnR`，透過 `DIRS` 載入個人 `01`/`02`/`03`/`05` HDL 庫，重複 5 次模擬退火後輸出中位數至 JSON（見 [`metrics_my_designs.json`](../報告/data/metrics_my_designs.json) 與 [`metrics_builtin_corpus.json`](../報告/data/metrics_builtin_corpus.json)）。
- [`報告/data/verify_equiv.mjs`](../報告/data/verify_equiv.mjs) 手寫 `evalFlat()`（含 alias root 追蹤與拓撲佇列）、`evalLut()`（`(l.init >> idx) & 1` 真值表查表）與 `evalAsic()`，輸出 [`equivalence_my_designs.json`](../報告/data/equivalence_my_designs.json)。
- 工具採用教學用簡化模型（FPGA 每級 LUT 固定 1.2 ns；ASIC 標準元件 `INV`/`NAND2`/`AOI21`/`MUX2` 延遲 0.08–0.20 ns、每顆 `DFF` 佔 8 µm²），數值用於相對比較與觀察架構差異，非真實 SKY130 下線規格。

</details>

---

## 硬核實作細節與避坑筆記

底下挑出四個從實際原始碼整理出來的關鍵設計與踩坑點：

<details>
<summary>1. 硬體層（<code>CPU.hdl</code> & <code>ALU.hdl</code>）：防止 A 指令殘值誤觸跳躍與單 Mux 扇出</summary>

- **A 指令誤跳陷阱**：Hack 規格中 `instruction[0..2]` 是跳躍位元，但對 A 指令（`instruction[15] == 0`）來說這三個位元其實是位址常數的一部分。`CPU.hdl` 必須先算出 `pos = !(zr | ng)` 與條件結果 `jumpCondition`，最後再用 `And(a=isC, b=jumpCondition, out=loadPC)` 閘控 `PC`，否則跳躍位址低位剛好碰上條件時會直接亂跳。
- **`ALU.hdl` 單 `Mux16` 輸出扇出**：
  ```hdl
  Mux16(a=fOut, b=notFOut, sel=no, out=out, out[15]=ng, out[0..7]=low8, out[8..15]=high8);
  ```
  直接把 `ng` 與高低 8-bit 拆給兩顆 `Or8Way` 判斷 `zr`，省掉多餘的中間節點，也意外在 EDA 合成實驗中帶來更好的 ASIC PPA。

</details>

<details>
<summary>2. 組譯器（<code>06/assembler/assembler.py</code>）：跨兩遍收集錯誤、有錯絕不寫檔與別名容錯</summary>

- **零殘檔保證**：`assemble()` 在 Pass 1 收集 `(LABEL)` 與驗證預定義符號不可重定義，Pass 2 檢查常數不超過 `0x7FFF` 與 RAM 變數上限；兩遍中發生的所有異常都封裝成帶原始行號與原始碼的 `AsmError`，最後依行號排序一次印出，**只要有錯誤就直接回傳 exit code `1` 且不寫出 `.hack` 檔案**。
- **使用體驗細節**：`dest_bits()` 逐字解析 `A`/`D`/`M` 不受字母順序影響；`COMP_ALIASES` 容許 `A+D`、`M+D`、`1+D` 等交換律寫法；`main()` 支援 `utf-8-sig`（防 Windows BOM 炸掉第一行）並在忘記加 `-d` 就直接餵 `.hack` 檔時主動攔截提示。

</details>

<details>
<summary>3. VM 轉譯器（<code>08/vmtranslator/code_writer.py</code> & <code>web_demo.py</code>）：0 參數 <code>return</code> 陷阱與雙模防呆</summary>

- **為何 `return` 必須先把 `retAddr` 存到 `R14`**：當被呼叫函式有 **0 個參數**時，`ARG` 指向的記憶體位址與 `endFrame - 5`（存放回傳位址的格子）是**同一格**。如果先寫入回傳值 `*ARG = pop()`，就會把自己的回傳位址覆蓋掉。因此 `write_return()` 嚴格先將 `LCL` 存進 `R13`，立刻把 `*(R13 - 5)` 備份到 `R14`，之後才覆寫 `*ARG` 並還原 `THAT`/`THIS`/`ARG`/`LCL`。
- **Web Demo 工程防呆**：`web_demo.py` 以 `ThreadingHTTPServer` 運作，限制單次請求上限 `12 MB`、原始碼上限 `4 MB`，以 `_safe_vm_name()` 過濾路徑穿越字元、用 `casefold()` 拒絕大小寫衝突重複檔名，所有翻譯皆在隔離的 `tempfile.TemporaryDirectory` 中執行。

</details>

<details>
<summary>4. Jack 編譯器（<code>jack-compiler/jackc/</code>）：巢狀陣列賦值保護、字串轉義分流與 Stub 容錯</summary>

- **巢狀陣列寫入不互踩 `THAT`**：面對 `a[b[i]] = c[j]` 這類巢狀陣列運算，`compiler.py` 的 `_compile_let()` 先計算左側目標位址留在堆疊上，等右側運算式算完後才執行 `pop temp 0` → `pop pointer 1` → `push temp 0` → `pop that 0`，避免右側運算修改 `pointer 1`（`THAT`）把左側位址蓋掉；且維持「先算 index 再 push base」的順序，讓產出的 `.vm` 與官方編譯器逐字一致。
- **Tokenizer 保留轉義、Compiler 再解碼**：`tokenizer.py` 刻意不解碼 `\n`、`\t` 等反斜線轉義，確保 Project 10 的 `*T.xml` / `*.xml` 與官方參考檔 100% 吻合，再由 `compiler.py` 的 `_decode_string()` 負責還原字元碼。
- **OS Stub 容錯**：`_always_returns()` 檢查控制流，若函式尚未寫 `return`（例如 Project 12 官方空 stub）會自動補上預設回傳值，讓尚未實作完成的 OS 骨架也能順利通過編譯。

</details>

---

## 快速開始與目錄導覽

> **環境需求**：Python 3.10+（零第三方套件依賴）；IC EDA 腳本另需 Node.js 20+ 與 [`ccc-js/hack-computer`](https://github.com/ccc-js/hack-computer)。

```bash
# 1. Hack Assembler / Disassembler（Project 6）
python 06/assembler/assembler.py 06/add/Add.asm --symbols
python 06/assembler/assembler.py -d 06/add/Add.hack
# 或直接用瀏覽器雙擊開啟：06/assembler/index.html

# 2. Hack VM Translator（Project 7 & 8）
python 08/vmtranslator/VMTranslator.py 08/FunctionCalls/FibonacciElement
python 08/vmtranslator/web_demo.py           # 啟動本機 Web Demo（http://127.0.0.1:8000）

# 3. Jack Compiler（Project 10 & 11）
cd jack-compiler
python -m jackc ../11/Pong --out ../build/Pong
python -m jackc ../10/ArrayTest --xml --tokens
python -m jackc.gui                          # 啟動 tkinter 桌面 GUI（或雙擊 JackCompiler-GUI.bat）
python -m unittest discover -s tests -t . -v # 執行全部 36 項自動化測試（不需 Java）

# 4. 重現 IC EDA 合成與 20,000 向量等效性驗證
git clone --depth 1 https://github.com/ccc-js/hack-computer.git
cd hack-computer
node ../報告/data/report_flow.mjs ALU CPU Inc16 And
node ../報告/data/verify_equiv.mjs ALU CPU Inc16 And
```

<details>
<summary>展開：Repo 完整目錄結構</summary>

```text
_co2/
├── 01/ ~ 03/            # Ch 1-3：15 邏輯閘、ALU、Bit / Register / RAM8 ~ RAM16K（27/27 PASS）
├── 04/                  # Ch 4：Hack 組合語言（Mult.asm、Fill.asm）
├── 05/                  # Ch 5：Memory.hdl、CPU.hdl、Computer.hdl
├── 作業(圖片)/           # 第 6 週：手繪 ALU / CPU 電路圖與迪摩根定律推導
├── 報告/                 # 第 8 週：IC EDA 實驗報告（HTML/PDF）、9 張圖表、data/ 腳本與 JSON
├── 06/assembler/        # Ch 6：Hack 組譯／反組譯器 CLI（assembler.py）與單檔工作台（index.html）
├── 07/, 08/vmtranslator/# Ch 7-8：VM 轉譯器核心、本機／純靜態雙模 Web Demo
├── jack-compiler/       # Ch 10-11：Jack 編譯器 jackc/、tkinter GUI、36 項自動化測試與 Golden VM
├── os-book/             # Ch 12：Hack OS 10 章深度繁中技術導讀（README + chapters/ch01~ch10）
├── 12/                  # Ch 12：Project 12 測試程式與 8 個 OS .jack stub
├── 期中作業/             # 第 3-8 週期中驗收檢核表
└── 學習心得/             # 學期學習脈絡整理
```

</details>

---

## 這學期的真實反思

**底層沒有黑魔法，只是層層封裝。**  
以前都知道電腦底層是 0 跟 1，但那只停留在口號層面。這學期從 `NAND` 一顆一顆接成 `Mux`、`Add16`、`ALU`、`RAM16K`、`CPU`，再把組譯器、VM、編譯器疊上去後，最直接的感受是：**電腦底層的道理其實很好懂**。每一層要解的問題都很明確，沒有什麼神秘的地方，真正撐起現代軟體世界的是「把簡單規則一層層切乾淨、做好介面契約」這件事。

**最花心思的不是演算法，而是介面與呈現。**  
寫組譯器、VM 轉譯器、編譯器時，看完題目規格通常很快就知道資料結構跟演算法怎麼寫，所以單純跑過測資、看到終端機跳 `PASS` 其實沒什麼強烈的成就感。真正卡住我、花最多時間反覆重做的，反而是**「怎麼把這些工具呈現出來」**——如果只是吃檔案吐檔案的 CLI script，寫完交差大概就不會再碰了。所以我刻意在每一週換不同形式去試：量化腳本、離線單檔 HTML、前後端雙模網頁、桌面 GUI 到結構化技術文件。核心邏輯不難，但要把離線可用性、錯誤回饋與操作直覺都做順，才是這學期真正花掉最多精力、也最讓我反覆推敲的部分。

---

## Roadmap / 待補清單

- [x] **L1–L3 硬體層核心實作**：完成 Ch 1–5 邏輯閘、`ALU`、階層 RAM、組合語言與 Hack `CPU`/`Memory`/`Computer`
- [x] **IC EDA 合成與驗證**：完成自製 vs. 官方 PPA 量化對比與 80,000 次跨網表隨機向量等效性驗證（0 錯誤）
- [x] **L4–L5 工具鏈開發**：完成 Hack 組譯器（CLI + 單檔 Web）、VM 轉譯器（CLI + 雙模 Web）、Jack 編譯器（CLI + GUI + 36 測試）
- [x] **Hack OS 架構文件**：完成 `os-book/` 10 章逾 3,900 行繁中技術導讀
- [ ] **補齊 Project 12 程式碼實作**：依 `os-book/` 的設計實際寫完 [`12/`](../12) 底下的 8 個 OS `.jack` 檔（目前仍為官方空 stub）
- [ ] **端對端全鏈路跑通 `Pong`**：用自己的 8 個 OS `.jack` 搭配 `Pong`，完整走過 `jackc` → `VMTranslator.py` → `assembler.py`，在 `CPUEmulator` 上長時間執行驗證不觸發 `ERR6`
- [ ] **補齊零星硬體與測試紀錄**：補寫 [`03/a/PC.hdl`](../03/a/PC.hdl)（第 4 週作業未納入），並補存 [`05/`](../05) 的 `Memory.out` 與 `ComputerAdd`/`Max`/`Rect.out`
- [ ] **文件與匯出檔同步**：修正 [`報告/README.md`](../報告/README.md) 內指向 `IC_EDA_實驗報告.md` 的連結，並確認 `IC_EDA_實驗報告.pdf` 與已修正姓名的 HTML 版本一致

# 計算機結構（115 學期）— From NAND to Compiler & OS

這是我 115 學期修《計算機結構》的完整紀錄，以 **Nand2Tetris** 為骨幹，從最底層的 `NAND` 邏輯閘開始，一路疊到 16-bit CPU、組合語言、組譯器、虛擬機、高階語言編譯器，最後停在作業系統架構整理。

寫這份 `README` 有兩個目的：一是留給以後的自己看，忘記某層怎麼接的時候能快速翻回來；二是讓路過的人不用翻遍資料夾，也能直接看懂這個 repo 做了什麼、驗證到哪裡、還有哪些坑沒補。

- **作者**：邱祺峰（學號 `111410543`）
- **進度**：硬體層（Ch 1–5）、IC EDA 合成實驗、軟體工具鏈（Ch 6–8, 10–11）、OS 技術導讀（Ch 12）皆已完成；OS 實際程式碼與端對端 `Pong` 整合待補。

---

## 五層抽象架構與專案全貌

課堂上我把整台電腦拆成五層來看。由下往上每一層只依賴前一層的介面，沒有跳級，也沒有黑魔法：

```mermaid
flowchart BT
    L1["Layer 1｜Gates<br/>15 個基本與 16-bit 組合邏輯閘（純 NAND 堆疊）"]
    L2["Layer 2｜Register + Memory + ALU<br/>加法器、18 運算 ALU、Bit / Register / RAM8 ~ RAM16K"]
    L3["Layer 3｜Machine: CPU + Memory + IO<br/>CPU 指令解碼、Memory-Mapped Screen/KBD、Hack 組合語言 + IC EDA 實體合成"]
    L4["Layer 4｜VM: Virtual Machine<br/>Hack Assembler (ASM ↔ Binary) + Stack-based VM Translator (VM → ASM)"]
    L5["Layer 5｜OS + Compiler<br/>Jack Compiler (Jack → XML / VM) + Hack OS 8 大類別架構導讀"]

    L1 --> L2 --> L3 --> L4 --> L5
```

> **Hack 電腦與現代電腦的邊界**  
> 這五層做出來的是一台極簡的 16-bit 電腦：沒有硬碟（Disk）、沒有檔案系統、沒有 MMU 或特權層級（Ring 0/3）。I/O 全部走 **Memory-Mapped**——寫入 `RAM[16384..24575]` 直接改螢幕像素，讀 `RAM[24576]` 就是讀鍵盤。也因為把這些複雜度都拿掉了，整套系統才塞得進一學期裡。

### 各階段實作、位置與驗證結果

| 層級 | 對應內容 | 路徑 | 實作規模 | 實際驗證結果 |
|---|---|---|---|---|
| **L1 Gates** | Ch 1 組合邏輯閘 | [`01/`](../01) | 15 個 `.hdl` | `.out` vs `.cmp` **15 / 15 PASS** |
| **L2 Reg + Mem + ALU** | Ch 2 算術、`ALU`、Ch 3 循序與 RAM | [`02/`](../02), [`03/`](../03) | 5 個算術 + 7 個循序 `.hdl`（不含 `PC`） | `.out` vs `.cmp` **12 / 12 PASS** |
| **L3 Machine** | Ch 4 組合語言、手繪電路、Ch 5 電腦架構 | [`04/`](../04), [`作業(圖片)/`](../作業%28圖片%29), [`05/`](../05) | `Mult.asm`、`Fill.asm`；`Memory`/`CPU`/`Computer.hdl` | `Mult`/`FillAutomatic` 通過；`CPU.out` 97 行對比 `CPU.cmp` **0 差異** |
| **L3 延伸｜IC EDA** | RTL → FPGA / ASIC 合成、佈局繞線、STA | [`報告/`](../報告) | 2 支 Node.js 腳本、9 張圖、HTML/PDF 報告 | 4 設計 × **20,000 組隨機向量**跨網表驗證 **0 錯誤** |
| **L4 Assembler** | Ch 6 Hack 組譯器／反組譯器 | [`06/assembler/`](../06/assembler) | `assembler.py`（516 行）+ 單檔 `index.html`（2,697 行） | ASM ↔ HACK 雙向轉換、官方範例驗證 |
| **L4 VM** | Ch 7 & 8 VM 轉譯器 | [`08/vmtranslator/`](../08/vmtranslator) | Python 核心（637 行）+ 雙模 Web Demo | 涵蓋完整 Ch 7/8 指令集、支援靜態部署 |
| **L5 Compiler** | Ch 10 & 11 Jack 編譯器 | [`jack-compiler/`](../jack-compiler) | `jackc/`（12 模組，2,070 行）+ `tkinter` GUI + 測試 | **36 / 36 測試 PASS**；XML 7/7、Golden VM 35/35 **0 差異** |
| **L5 OS** | Ch 12 Hack OS 深度導讀 | [`os-book/`](../os-book) | 主手冊 + 10 章技術文件（>3,900 行，約 241 KB） | 完整覆蓋 8 大 OS 類別設計與測試策略（實作待補） |

---

## 各層重點與「呈現方式」實驗

除了讓功能過官方測資，這學期我在不同階段刻意換了五種不同的交付與呈現形式，看哪一種最能讓底層工具被直接操作、而不只是黑底白字的作業：

### 1. 硬體與 IC EDA：把大一的 HDL 送進合成器（[`報告/`](../報告)）
把親手寫的 `And`、`Inc16`、`ALU`、`CPU` 丟進開源工具 `hack-computer` 與 `veryl2chip IDE`，實際跑完 **RTL 展開 → 最佳化 → 技術映射 → 模擬退火佈局 → A* 繞線 → STA**。因為模擬退火有隨機性，另外寫了 [`report_flow.mjs`](../報告/data/report_flow.mjs) 連跑 5 次取中位數，也寫了 [`verify_equiv.mjs`](../報告/data/verify_equiv.mjs)（固定種子 `20261029`）對 4 個電路各灌 20,000 組隨機向量，確認 NAND / LUT4 / ASIC 三套網表輸出完全一致。

<details>
<summary>展開：自製 HDL vs. 官方標準解答 PPA 實測數據</summary>

| 電路 | 版本 | Raw → Opt NAND | LUT4 | DFF | FPGA 關鍵路徑 / Fmax | ASIC 元件數 / 面積 | ASIC Fmax |
|---|---|---:|---:|---:|---|---|---:|
| **Inc16** | 自製 | 385 → 276 | 44 | 0 | 21.75 ns / **46.0 MHz** | 153 / 325.0 µm² | **84.0 MHz** |
| **Inc16** | 官方 | 384 → 224 | 60 | 0 | 43.50 ns / 23.0 MHz | 174 / 319.2 µm² | 81.0 MHz |
| **ALU** | 自製 | 1,279 → 1,183 | 209 | 0 | 30.45 ns / **32.8 MHz** | 499 / **1,027.2 µm²** | **67.4 MHz** |
| **ALU** | 官方 | 1,278 → 1,174 | 177 | 0 | 33.35 ns / 30.0 MHz | 594 / 1,175.4 µm² | 47.3 MHz |
| **CPU** | 自製 | 2,589 → 2,208 | 372 | 48 | 38.30 ns / **26.1 MHz** | 1,205 / **2,708.2 µm²** | **45.1 MHz** |
| **CPU** | 官方 | 2,632 → 2,176 | 344 | 48 | 45.55 ns / 22.0 MHz | 1,348 / 2,891.6 µm² | 34.8 MHz |

- 同一份規格的 `ALU.hdl`，原始閘數只差 1 顆，但因為我直接從單一 `Mux16` 扇出 `out` / `ng` / `low8` / `high8`（少一層中間別名），改變了貪婪 LUT 覆蓋順序，最後反而跑出比官方對照組更快的時脈與更小的 ASIC 面積。
- 關鍵路徑全部卡在 `Add16` 的 16-bit 漣波進位鏈，也直接印證了「面積小不等於跑得快，邏輯深度才是瓶頸」。

</details>

### 2. Hack 組譯器：單檔離線網頁工作台（[`06/assembler/`](../06/assembler)）
- **呈現實驗**：把 HTML / CSS / JS 全塞進單一 [`index.html`](../06/assembler/index.html)（2,697 行），不裝套件、不起伺服器，雙擊打開就能即時做 **ASM ↔ HACK 雙向轉換**、看 C-instruction 位元色塊拆解（`111 / a / cccccc / ddd / jjj`）、查符號表，以及貼上官方 `.hack` 逐行比對差異。
- **CLI 版本**：[`assembler.py`](../06/assembler/assembler.py)（516 行，零第三方依賴），支援兩遍組譯、反組譯（`-d`）、交換律別名（如 `A+D`、`M+D`），會把整份檔案的錯誤收集完按行號印出，有錯時絕不寫出殘缺檔案。

### 3. Hack VM 轉譯器：本機／純靜態雙模 Web Demo（[`08/vmtranslator/`](../08/vmtranslator)）
- **呈現實驗**：做了一套能自動切換後端的網頁介面——本機跑 [`web_demo.py`](../08/vmtranslator/web_demo.py) 時走 Python 核心（顯示 `LOCAL / Python 3`）；丟到 GitHub Pages 沒有 Python 後端時，前端探測 `/api/health` 失敗就會無縫切換成純 JS 移植版 [`web/translator.js`](../08/vmtranslator/web/translator.js)（顯示 `STATIC / Browser JS`），兩邊輸出逐字相同。
- **實作細節**：[`code_writer.py`](../08/vmtranslator/code_writer.py) 支援 Ch 7/8 全部指令、偵測 `Sys.vm` 自動加 Bootstrap（`SP=256; call Sys.init 0`）、跨檔案 `static` 隔離（`Filename.index`），`return` 時先將回傳位址備份到 `R14` 才覆寫 `*ARG`，避免 0 參數函式踩到自己的回傳位址。

### 4. Jack 編譯器：CLI + 桌面 GUI + 四層自動化測試（[`jack-compiler/`](../jack-compiler)）
- **呈現實驗**：除了標準 CLI（`python -m jackc`），用 Python 內建 `tkinter` 補了一個免指令的桌面視窗 [`gui.py`](../jack-compiler/jackc/gui.py)（415 行），Windows 雙擊 [`JackCompiler-GUI.bat`](../jack-compiler/JackCompiler-GUI.bat) 就能選檔案或整個資料夾，同時勾選輸出 `.vm`、`.xml`、`T.xml` 並即時預覽。
- **架構與測試**：前端 `tokenizer.py` → 遞迴下降 `parser.py` → Typed `ast.py` 同時服務 Project 10 的 XML 與 Project 11 的 VM 輸出。測試包含單元測試、Project 10 XML 逐字比對（7/7）、官方 `JackCompiler.bat` 的 Golden VM 逐字比對（35/35，**0 差異**），以及自己寫的小型解譯器 [`tests/vm_runtime.py`](../jack-compiler/tests/vm_runtime.py) 跑煙霧測試，共 **36 / 36 PASS**。

### 5. Hack OS：先把整套設計寫成 10 章導讀（[`os-book/`](../os-book)）
- **呈現實驗**：在動手填 Project 12 程式碼之前，先以「主速查手冊 + 10 篇分章節」的方式把 `Math`、`Memory`、`Screen`、`Output`、`Keyboard`、`String`、`Array`、`Sys` 拆開寫完（合計逾 3,900 行、約 241 KB），包含演算法複雜度、32K RAM 地圖、實作陷阱（例如 `Array.new` 必須寫成 `function` 而非 `constructor`、`String.setInt` 的 `-32768` 溢位特判），最後一章再把 Hack OS（Flat Library OS）拿來跟現代分層式作業系統對照。

<details>
<summary>展開：各工具常用執行指令速查（在 Repo 根目錄執行）</summary>

```bash
# 1. Hack Assembler（Project 6）
python 06/assembler/assembler.py 06/add/Add.asm --symbols
python 06/assembler/assembler.py -d 06/add/Add.hack

# 2. VM Translator（Project 7 & 8）
python 08/vmtranslator/VMTranslator.py 08/FunctionCalls/FibonacciElement
python 08/vmtranslator/web_demo.py           # 本機啟動 Web Demo（預設 port 8000）

# 3. Jack Compiler（Project 10 & 11）
cd jack-compiler
python -m jackc ../11/Pong --out ../build/Pong
python -m jackc ../10/ArrayTest --xml --tokens
python -m jackc.gui                          # 啟動 tkinter 桌面 GUI
python -m unittest discover -s tests -t . -v # 執行 36 項自動化測試

# 4. IC EDA 量化與 20,000 向量等效性驗證（需先 clone ccc-js/hack-computer）
cd hack-computer
node ../報告/data/report_flow.mjs ALU CPU Inc16 And
node ../報告/data/verify_equiv.mjs ALU CPU Inc16 And
```

</details>

---

## 這學期的真實反思

**1. 電腦底層其實沒那麼神秘**  
以前雖然知道電腦底層是 0 跟 1，但那一直只是一句背起來的常識。實際從 `NAND` 一顆一顆接成 `Mux`、`Add16`、`ALU`、`RAM16K`、`CPU`，再往上寫組譯器、VM、編譯器，才真正有感：整台電腦的底層道理其實相當好懂。每一層做的事都很單純，沒有什麼高深的黑魔法，威力純粹來自把簡單規則一層層封裝起來、讓上一層不用再管下一層的細節。

**2. 真正花心思的不是演算法，而是「怎麼呈現」**  
寫這些軟體工具（組譯器、VM 轉譯器、編譯器）時，看懂題目規格之後，核心邏輯大多很快就知道怎麼下手。也因為這樣，單純把測資跑過、看到終端機印出 `PASS` 的時候，老實說沒什麼強烈的成就感。

真正讓我停下來反覆想的，反而是**「這個東西要怎麼給人用、怎麼呈現才看得懂」**。同樣是把 `.asm` 轉成 `.hack` 或把 `.vm` 轉成 `.asm`，如果只是一支吃檔案吐檔案的 script，交完作業大概就不會再打開了。所以我這學期刻意在不同週換了幾種方式試水溫：把 EDA 數據做成可重現的批次腳本與量化報告、組譯器包成免安裝的單檔 HTML、VM 轉譯器做成本機與 GitHub Pages 通吃的雙模網頁、編譯器補上桌面 GUI，OS 則先寫成結構化文件。核心功能不難寫，但要把介面、錯誤回饋、離線可用性跟可讀性都顧到，反而才是整學期最花時間也最有意思的部分。

---

## 目前進度與待補清單（TODO）

這份 repo 目前還在整理收尾，以下是還沒補完的項目，列在這裡提醒自己：

- [ ] **補齊 Project 12 作業系統實作**：依 [`os-book/`](../os-book) 的設計實際完成 [`12/`](../12) 底下的 8 個 OS `.jack` 檔（目前還是官方空 stub）。
- [ ] **全鏈路端對端實測 `Pong`**：把自製的 8 個 OS `.jack` + `Pong` 丟進自己的 `jackc` → `VMTranslator.py` → `assembler.py`，在 `CPUEmulator` 上從頭到尾跑起來，確認長時間遊玩不觸發 `ERR6`。
- [ ] **補齊零星硬體與測試紀錄**：補寫 [`03/a/PC.hdl`](../03/a/PC.hdl)（第 4 週作業未納入，目前為空模板），以及補存 [`05/`](../05) 的 `Memory.out` 與 `Computer*.out`。
- [ ] **補齊 Repo 雜項**：修正 [`報告/README.md`](../報告/README.md) 內指向 `IC_EDA_實驗報告.md` 的連結，並確認 [`報告/IC_EDA_實驗報告.pdf`](../報告/IC_EDA_實驗報告.pdf) 與修正姓名後的 HTML 版本同步。

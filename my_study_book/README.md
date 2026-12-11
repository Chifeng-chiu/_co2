<div align="center">

# 計算機結構期末口試實戰手冊

**讀懂你自己從單一 `NAND` 閘蓋到 CPU、IC EDA、組譯器、VM、Jack 編譯器與 Hack OS 的整台電腦**

[![Chapters](https://img.shields.io/badge/Chapters-8%20Chapters%20%2B%20Playbook-1f6feb?style=flat-square)](#全書章節目錄建議閱讀順序)
[![Hardware](https://img.shields.io/badge/HDL%20Chips-30%20Implemented-2da44e?style=flat-square)](#誠實邊界清單防上台自爆必看)
[![EDA](https://img.shields.io/badge/EDA%20Equiv-80%2C000%20Vectors%20%7C%200%20Errors-8250df?style=flat-square)](./ch03_ic_eda_experiment.md)
[![Compiler](https://img.shields.io/badge/Jack%20Compiler-36%2F36%20PASS%20%7C%2035%20Golden%20VM-2da44e?style=flat-square)](./ch06_jack_compiler_ch10_to_ch11.md)
[![Defense](https://img.shields.io/badge/Oral%20Defense-End--to--End%20Trace%20%2B%2015%20QA-d29922?style=flat-square)](./ch08_oral_defense_playbook.md)

</div>

<br />

| 硬體與 EDA 王牌 | 軟體工具鏈王牌 | 頂層 OS 思維 | 上台防禦準備 |
| :---: | :---: | :---: | :---: |
| **30 個 `.hdl` + 45.1 MHz**<br /><sub>自製 ALU ASIC 面積省 **12.6%**、快 **+42.5%**</sub> | **36 / 36 PASS**<br /><sub>強型別 AST 雙後端｜Golden VM **35/35 零差異**</sub> | **10 章 OS 導讀**<br /><sub>8 大類別依賴、無乘除演算法與 `-32768` 特判</sub> | **1 條龍 + 15 題 QA**<br /><sub>`let x = a + b;` 真實貫穿至矽晶片時序</sub> |

---

這本手冊不是給外人看的官方簡報，而是寫給你自己的**「一對一助教兼口試陪練電子書」**。它直接對應這個 `_co2` 倉庫裡你親手寫的每一份 `.hdl`、`.asm`、`.py`、`.js`、`.mjs` 與手繪推導圖，一頁一頁講透：**這段程式在解決什麼問題？為什麼非這樣寫不可？如果不這樣寫會發生什麼災難？**

---

## 全學期總地圖：從 `*.jack` 一路跑進實體矽晶片

很多同學上台一緊張，會把「編譯器、VM、組譯器、CPU、EDA」講成五個不相干的作業。其實你這學期只做了一件事——**把一條人類看得懂的 `*.jack` 程式碼，一路降維成 16-bit 二進位電壓訊號，餵進你自己接出來的 [`CPU.hdl`](../05/CPU.hdl)，最後再把這顆 CPU 送進 EDA 工具做合成、佈局與繞線**。

```mermaid
flowchart TD
    subgraph SW["軟體工具鏈（高階語言 → 機器碼）"]
        OS["os-book/\nHack OS 十章導讀\n（Ch12 系統服務與演算法設計）"]
        JACK["*.jack 高階原始碼"]
        JCC["jack-compiler/jackc/\n你的 Jack 編譯器（Ch10–11）"]
        XML["*.xml / *T.xml\n語法樹與詞法檢查"]
        VM["*.vm 堆疊虛擬機中間碼"]
        VMT["08/vmtranslator/\n你的雙模 VM 轉譯器（Ch7–8）"]
        ASM["*.asm Hack 組合語言\n（含 04/ 手寫 Mult 與 Fill）"]
        ASMR["06/assembler/\n你的雙向組譯器（Ch6）"]
        HACK["*.hack 16-bit 機器碼（0 與 1）"]

        OS -. "提供 Math/Memory/Screen 等合約" .-> JACK
        JACK --> JCC
        JCC --> XML
        JCC --> VM
        VM --> VMT
        VMT --> ASM
        ASM --> ASMR
        ASMR --> HACK
    end

    subgraph HW["硬體架構（機器碼 → 電路執行）"]
        ROM["ROM32K（指令記憶體）"]
        CPU["05/CPU.hdl\n解碼 16-bit 指令 + 呼叫 ALU / A / D / PC"]
        MEM["05/Memory.hdl\nRAM16K + Screen + Keyboard"]
        FOUND["01/ ～ 03/\nNand → 15 邏輯閘 → Add16/ALU → Bit/RAM16K"]
        HAND["作業(圖片)/ + 05/ 手繪圖\n手繪迪摩根、ALU 與 CPU 控制式"]

        HACK --> ROM
        ROM --> CPU
        CPU <--> MEM
        FOUND --> CPU
        FOUND --> MEM
        HAND -. "推導設計藍圖" .-> CPU
    end

    subgraph EDA["實體設計與驗證（RTL → 矽晶片）"]
        FLOW["報告/data/report_flow.mjs\n展平 → 最佳化 → LUT4/ASIC 映射 → SA 佈局 → A* 繞線 → STA"]
        EQ["報告/data/verify_equiv.mjs\n切開 48 顆 DFF × 20,000 隨機向量等效驗證"]
        JSON["報告/data/*.json\n你的設計 vs 官方對照組 PPA 數據"]

        CPU --> FLOW
        FOUND --> FLOW
        FLOW --> JSON
        FLOW --> EQ
        EQ --> JSON
    end
```

---

## 全書章節目錄（建議閱讀順序）

| 章節 | 手冊連結 | 對應 `_co2` 倉庫目錄 | 核心焦點 | 建議閱讀 |
| :---: |---|---|---|---|
| **Ch 1** | [ch01_hardware_ch1_to_ch3.md](./ch01_hardware_ch1_to_ch3.md) | [`01/`](../01)、[`02/`](../02)、[`03/`](../03) | 單一 `Nand` 疊出 15 閘、`Or8Way` 平衡樹、`ALU` 6 控制位、`RAM16K` 階層定址 ＋ `PC` 原理急救包 | 10 分鐘 |
| **Ch 2** | [ch02_machine_and_cpu_ch4_to_ch5.md](./ch02_machine_and_cpu_ch4_to_ch5.md) | [`04/`](../04)、[`05/`](../05)、[`作業(圖片)/`](../作業%28圖片%29) | `Mult`/`Fill`、4 張手繪推導對照、`Memory.hdl` 區段切割與 `CPU.hdl` `isC` 防誤跳 | 15 分鐘 |
| **Ch 3** | [ch03_ic_eda_experiment.md](./ch03_ic_eda_experiment.md) | [`報告/`](../報告)、[`報告/data/`](../報告/data) | **王牌一**：EDA 7 步驟、`ALU` ASIC 反超、`Inc16` 進位鏈深度、切開 48 DFF × 20K 向量驗證 | 15 分鐘 |
| **Ch 4** | [ch04_assembler_ch6.md](./ch04_assembler_ch6.md) | [`06/assembler/`](../06/assembler) | Two-Pass 前向跳躍解法、`RAM[16]` 變數配置、雙向反組譯與防殘檔錯誤檢查 | 10 分鐘 |
| **Ch 5** | [ch05_vm_translator_ch7_to_ch8.md](./ch05_vm_translator_ch7_to_ch8.md) | [`08/vmtranslator/`](../08/vmtranslator) | 8 區段映射、Stack Frame、Bootstrap 條件、跨檔 `static` 隔離與 `R14` 救命細節 | 15 分鐘 |
| **Ch 6** | [ch06_jack_compiler_ch10_to_ch11.md](./ch06_jack_compiler_ch10_to_ch11.md) | [`jack-compiler/`](../jack-compiler) | **王牌二**：獨立強型別 AST 雙後端、`method` 隱式 `this`、`temp 0` 防陣列互踩、四層 36/36 測試 | 15 分鐘 |
| **Ch 7** | [ch07_os_guide_ch12.md](./ch07_os_guide_ch12.md) | [`os-book/`](../os-book)、[`12/`](../12) | Hack OS 十章精華濃縮：無乘除演算法、First-Fit Heap、`Array.new`、`-32768` 與 Pong 路線圖 | 10 分鐘 |
| **Ch 8** | [ch08_oral_defense_playbook.md](./ch08_oral_defense_playbook.md) | 全倉庫貫穿 | **口試防禦手冊**：`let x = a + b;` 真實一條龍貫穿輸出 ＋ 老師必考 15 題高難度 QA | 20 分鐘 |

---

## 副檔名白話速查表（遇到任何檔名都不卡詞）

| 副檔名 | 全名／定位 | 白話一句話 | 在本倉庫的角色 |
|---|---|---|---|
| `.hdl` | Hardware Description Language | **電路的「接線藍圖」**，描述晶片腳位與內部子晶片接線（非循序執行的軟體） | [`01/`](../01)–[`03/`](../03)、[`05/`](../05) 硬體設計 |
| `.tst` | Test Script | **自動化「考卷」**，指定輸入訊號與時脈 `tick/tock` | 官方硬體與 CPU 測試腳本 |
| `.out` | Simulation Output | **模擬器跑完考卷交出來的「你的答案卷」** | 本機執行 `.tst` 產生的實際輸出 |
| `.cmp` | Compare File | **官方給的「標準答案卷」**，`.out` 與 `.cmp` 逐字一致才算 PASS | 驗證每個 `.hdl` 與 `.asm` |
| `.asm` | Hack Assembly | **人類看得懂的組合語言**（如 `@2`、`D=M+1`、`0;JMP`） | [`04/`](../04) 手寫程式與 VM 轉譯器輸出 |
| `.hack` | Hack Machine Code | **CPU 唯一真正讀得懂的 16-bit 二進位碼**（每行 16 個 `0`/`1`） | [`assembler.py`](../06/assembler/assembler.py) 輸出，直接載入 `ROM32K` |
| `.vm` | Virtual Machine Code | **跨平台的堆疊虛擬機中間碼**（`push`/`pop`/`add`/`call`） | `jackc` 輸出、`VMTranslator.py` 輸入 |
| `.jack` | Jack High-Level Language | **類精簡 Java 的物件導向高階語言**（`class`/`method`/`while`） | `jackc` 輸入與 [`12/`](../12) OS 規格檔 |
| `.xml` | Extensible Markup Language | **檢查編譯器前端有沒有拆對的結構檔**（`*T.xml` 詞法流、`*.xml` 語法樹） | Project 10 語法分析驗證格式 |
| `.mjs` | ECMAScript Module (JS) | **Node.js 現代模組腳本**（支援 `import ... from`） | [`report_flow.mjs`](../報告/data/report_flow.mjs)、[`verify_equiv.mjs`](../報告/data/verify_equiv.mjs) |

---

## 誠實邊界清單（防上台自爆必看）

> 上台口試最怕的不是「有地方還沒補完」，而是**不小心把官方空模板或外部工具講成自己寫的**。展開下方清單把界線一次記清楚：

<details open>
<summary><strong>A. 你親手實作／撰寫的核心成果（大方講、用力講！）</strong></summary>

- **硬體設計（30 個已完成 `.hdl`）**：
  - [`01/`](../01) 全部 15 個組合邏輯閘（`Not` ～ `DMux8Way`）
  - [`02/`](../02) 全部 5 個算術晶片（`HalfAdder`、`FullAdder`、`Add16`、`Inc16`、`ALU`）
  - [`03/`](../03) 7 個循序與記憶體晶片（`Bit`、`Register`、`RAM8`、`RAM64`、`RAM512`、`RAM4K`、`RAM16K`）
  - [`05/`](../05) 全部 3 個頂層架構晶片（`Memory`、`CPU`、`Computer`）
- **機器語言與手繪推導**：
  - [`04/mult/Mult.asm`](../04/mult/Mult.asm)、[`04/fill/Fill.asm`](../04/fill/Fill.asm)
  - [`作業(圖片)/`](../作業%28圖片%29) 與 [`05/`](../05) 的手繪迪摩根、ALU 與 Hack CPU 控制推導圖
- **IC EDA 實驗自動化與報告**：
  - [`報告/data/report_flow.mjs`](../報告/data/report_flow.mjs)、[`verify_equiv.mjs`](../報告/data/verify_equiv.mjs)、三份 JSON 量化數據、[`報告/README.md`](../報告/README.md) 與圖表報告
- **軟體工具鏈（三大主力專案）**：
  - [`06/assembler/`](../06/assembler)：`assembler.py` + `index.html` 單檔工作台
  - [`08/vmtranslator/`](../08/vmtranslator)：`VMTranslator.py`、`parser.py`、`code_writer.py`、`web_demo.py`、`web/translator.js`
  - [`jack-compiler/`](../jack-compiler)：`jackc/` 全部模組 + `tests/`（含自寫 `vm_runtime.py` 與 36 項自動化測試）
- **Hack OS 深度導讀**：
  - [`os-book/`](../os-book)：全 10 章繁體中文技術專書與教材勘誤整理

</details>

<details>
<summary><strong>B. 官方空模板 stub、測資與外部工具（千萬不要說成自己寫的！）</strong></summary>

- **[`03/a/PC.hdl`](../03/a/PC.hdl)**：打開裡面只有 `//// Replace this comment with your code.` —— 因為第 4 週作業範圍明定不含 PC；`CPU.hdl` 呼叫的是模擬器／工具庫的內建 `PC`。（[第 1 章](./ch01_hardware_ch1_to_ch3.md) 已補齊 `PC` 優先權原理防抽考！）
- **[`12/*.jack`](../12)（8 個 OS 檔）**：目前是官方空方法骨架（stub），尚未填入實作；但已在 [`os-book/`](../os-book) 完成十章設計，且 `jackc` 已支援容錯編譯這 8 個 stub。
- **[`06/`](../06)、[`07/`](../07)、[`08/`](../08)、[`09/`](../09)、[`10/`](../10)、[`11/`](../11) 裡的官方 `.asm` / `.vm` / `.jack` / `.xml` / `.tst` / `.cmp` 與 `tests/golden/vm/`**：官方測資與標準基準檔，用於驗證你的工具鏈。
- **EDA 引擎本體（`hack-computer`、`veryl2chip`）**：開源工具函式庫；你做的是寫批次腳本、設計對照實驗、執行 80,000 次跨網表等效性驗證並分析 PPA 瓶頸。
- **本機參考資料（外部課程參考倉庫 `co/`）**：不屬於個人實作，報告時完全不混談。

</details>

---

<div align="center">

[開始閱讀第 1 章：從 NAND 到 ALU 與 RAM16K ➡](./ch01_hardware_ch1_to_ch3.md) ｜ [直奔第 8 章：上台口試防禦手冊 🎯](./ch08_oral_defense_playbook.md)

</div>

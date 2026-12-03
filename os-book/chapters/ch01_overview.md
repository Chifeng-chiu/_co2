# 第 1 章：Jack OS 全景與設計哲學

> 「作業系統不是魔法，而是一組**被反覆呼叫的函式**，加上一份**關於誰擁有哪塊記憶體的默契**。」
> —— 本書對 Hack OS 的一句話定義

---

## 1.1 為什麼一台 16-bit 玩具電腦也需要「作業系統」？

在 Nand2Tetris 的旅程中，我們從 NAND 閘開始，一路往上蓋出 ALU、CPU、組譯器、VM Translator 與 Jack 編譯器。到了 Project 12，我們手上已經有一門**高階語言**（Jack）與一台**能執行 VM Code 的機器**，但這門語言仍然「什麼都不能做」：

- 它沒有 `+` 以外的乘法，沒有 `sqrt`。
- 它沒有字串（Jack 的 `String` 只是「指向一個 `Array` 的別名」）。
- 它不能畫圖、不能讀鍵盤。
- 它甚至不知道自己有多少記憶體可用。

換句話說，**語言本身只提供語法與最基本的語意，其餘全部要由一組函式庫補上**。這組函式庫，就是 Hack 平台的作業系統（Operating System）。

這裡要先建立一個關鍵心智模型：

> **Hack OS 不是「核心（Kernel）」，而是一套「標準函式庫 + 執行環境（Runtime）」的合體。**

它不像 Linux 那樣擁有特權指令、中斷向量、頁表；它**與使用者程式跑在同一個 CPU 模式、同一塊記憶體空間**。這種「平權」設計正是理解全書的起點，也是第 10 章要回頭批判的重點。

---

## 1.2 軟體階層全景：從抽象概念到硬體

Nand2Tetris 最著名的貢獻，就是把「抽象」與「實作」之間的每一層縫合處都攤開來看。下圖是第 12 章所處的位置：

```
┌──────────────────────────────────────────────────────────────┐
│  抽象概念 (Idea)                                              │
│  「我要算直角三角形的斜邊」「我要在螢幕上畫一個圓」            │
└───────────────────────────┬──────────────────────────────────┘
                            │  人意圖 → 形式化
┌───────────────────────────▼──────────────────────────────────┐
│  高階語言 + OS (Jack / Project 12)      ← ★ 本章所在樓層      │
│  Main.hypot、Math.sqrt、Output.printInt、Keyboard.readInt     │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  Jack 語言語法（class / method / function / constructor）│  │
│  │  Jack OS 函式庫（Math, Memory, Screen, Output, ...）      │  │
│  └────────────────────────────────────────────────────────┘  │
└───────────────────────────┬──────────────────────────────────┘
                            │  編譯器 (Compiler, Project 10–11)
┌───────────────────────────▼──────────────────────────────────┐
│  VM Code（中間碼）                                            │
│  push / pop / add / call Math.multiply / goto / if-goto      │
└───────────────────────────┬──────────────────────────────────┘
                            │  VM Translator (Project 7–8)
┌───────────────────────────▼──────────────────────────────────┐
│  組合語言 (Hack Assembly)                                     │
│  @SP; M=M-1; A=M; D=M; ...                                   │
└───────────────────────────┬──────────────────────────────────┘
                            │  Assembler (Project 6)
┌───────────────────────────▼──────────────────────────────────┐
│  機器語言 (16-bit Binary)                                     │
│  1110110000010000 ...                                        │
└───────────────────────────┬──────────────────────────────────┘
                            │  載入 ROM
┌───────────────────────────▼──────────────────────────────────┐
│  Hack 硬體（CPU / RAM / Screen / Keyboard）                   │
└──────────────────────────────────────────────────────────────┘
```

**這張圖最重要的訊息是：OS 位在「編譯器之上」。**

也就是說，當你寫 `do Math.multiply(3, 4)` 時，編譯器並不會把它展開成某種神奇的機器指令，而是**編譯成一條 `call Math.multiply 2` 的 VM 命令**，最後變成一個**真正的函式呼叫**——和你自己寫的 `Main.foo` 沒有本質差別。

> 💡 **觀念釐清**：Hack OS 的函式**沒有**「系統呼叫（system call）」的特權通道。它們就是普通的 Jack 函式，只是「大家約定好要存在、而且要行為正確」而已。這和現代 OS 的 `int 0x80` / `syscall` 是完全不同的世界。

---

## 1.3 從 `Main.hypot` 拆解：一行程式碼背後藏了多少 OS？

來看課本第 12 章的經典範例——計算直角三角形斜邊：

```
// Main.jack
class Main {
    function int hypot(int a, int b) {
        return Math.sqrt(a * a + b * b);
    }

    function void main() {
        var int a, b, c;
        do Output.printString("Enter two sides: ");
        let a = Keyboard.readInt("a = ");
        let b = Keyboard.readInt("b = ");
        let c = Main.hypot(a, b);
        do Output.printString("Hypotenuse = ");
        do Output.printInt(c);
        do Output.println();
        return;
    }
}
```

這段不到 15 行的程式，直接動用了 **3 個 OS 類別、6 個 OS 函式**（`Output`、`Keyboard`、`Math`）；若把內部實作牽動的 `String`、`Array`、`Screen` 也算進來，幾乎整個 OS 都被呼叫了一遍：

| 原始碼片段 | 呼叫的 OS 服務 | 底層真正發生的事 |
|---|---|---|
| `Output.printString(...)` | `Output.printString` → `Output.printChar` | 逐一取出字元 → 查 `charMaps` → 對每個 bit `Screen.drawPixel` |
| `Keyboard.readInt("")` | `Keyboard.readLine` → `Keyboard.readChar` | 輪詢 `RAM[24576]`，等待按鍵、等待放開、回顯字元 |
| `a * a` | 編譯器展開為 `Math.multiply` | 16 次 Shift-and-Add 迴圈 |
| `Math.sqrt(...)` | `Math.sqrt` | 位元二分搜尋，最多 8 次迭代 |
| `Output.printInt` 內部 | `String.setInt` → `String.new` / `Array.new` | 整數轉字串（遞迴除法）→ `printString` |
| `Output.println()` | `Output.println` → `printChar(128)` | 換行控制字元 → 游標歸零 + 換列 |
| `String.new` / `Array.new` | `Memory.alloc` | 在 Heap 上切出一塊區塊 |

換句話說：

> **一個「看起來很普通」的 Jack 程式，其實 90% 的執行時間都跑在 OS 裡面。**

這也解釋了為何 Project 12 的測試如此重要——你的 OS 若有 bug，**所有**應用程式都會跟著壞，而且錯誤訊息往往出現在離 bug 很遠的地方（例如 `Math.divide` 寫錯，導致 `Output.printInt` 印出亂碼）。

### 1.3.1 隱藏的呼叫鏈：`printInt(123)` 到底跑了什麼？

以 `Output.printInt(123)` 為例，展開後的呼叫樹如下：

```
Output.printInt(123)
└─ String.setInt(str, 123)          // 整數 → 字串
   ├─ Math.divide(123, 10) = 12    // 取商
   ├─ Math.multiply(12, 10) = 120  // 算餘數 123-120 = 3
   ├─ String.setCharAt(...)        // 寫入 '3'
   └─ 遞迴處理 12 → '1','2'
└─ Output.printString(str)
   └─ Output.printChar('1') → Screen.drawPixel × N
   └─ Output.printChar('2') → Screen.drawPixel × N
   └─ Output.printChar('3') → Screen.drawPixel × N
```

你可以看到：**一個 `printInt` 就同時壓到了 `String`、`Math`、`Output`、`Screen` 四個類別**。這正是為什麼第 9 章會強調「一次只實作一個類別、其餘用內建」——否則你會在除錯時被這種跨類別的依賴鏈淹沒。

---

## 1.4 功能邊界表：OS 到底該做什麼、不該做什麼？

Jack OS 的 8 個類別，可以依「服務性質」分成兩大類：

### (A) 語言擴充（Language Extension）

這些是「語言本來就該有、但為了讓編譯器簡單而外推給 OS」的功能：

| 類別 | 提供的語言能力 | 若沒有它 |
|---|---|---|
| `Math` | 乘法、除法、平方根、絕對值、min/max | Jack 連 `a*b` 都不能寫 |
| `String` | 字串物件、字元存取、整數字串互轉 | 只能操作 `Array of char`，沒有 `length()` |
| `Array` | 動態陣列建立與釋放 | `Array.new` 無法配置記憶體 |
| `Output` | 文字輸出、游標控制 | 無法印出任何東西 |
| `Screen` | 像素、線、圓、矩形 | 無法繪圖 |

### (B) 系統服務（System Services）

這些是「作業系統本體」的職責：

| 類別 | 提供的系統能力 | 對應現代 OS 概念 |
|---|---|---|
| `Memory` | Heap 配置 / 回收、peek / poke | `malloc` / `free`、`/dev/mem` |
| `Keyboard` | 鍵盤驅動、字元輸入 | 中斷驅動的 input subsystem |
| `Sys` | 開機初始化、停機、延遲、錯誤 | `init` process、`panic()`、`nanosleep` |

### (C) Jack OS **刻意省略**的現代 OS 功能

這是考試與面試最愛問的「比較題」。請務必記住這張表：

| 現代 OS 功能 | Hack OS 的狀態 | 為什麼省略 |
|---|---|---|
| **File System** | ❌ 完全沒有 | Hack 沒有磁碟；RAM 一關機就消失 |
| **UI / Shell / Windowing** | ❌ 沒有 | 只有 `Output` 的文字終端機抽象 |
| **Multi-tasking / Scheduling** | ❌ 沒有 | CPU 一次只跑一個程式，無 timer interrupt |
| **Multi-processing / Protection** | ❌ 沒有 | 無特權模式、無 MMU、無位址空間隔離 |
| **Networking / IPC** | ❌ 沒有 | 硬體上沒有網路介面 |
| **Security / Authentication** | ❌ 沒有 | 沒有使用者概念，程式碼與 OS 平權 |
| **Virtual Memory / Paging** | ❌ 沒有 | 只有 32K 實體 RAM，線性定址 |
| **Device Drivers（廣義）** | ⚠️ 僅 Keyboard / Screen | 這兩個是唯一有「硬體映射」的裝置 |

> ⚠️ **教材勘誤／常見誤解**：課本說 Hack OS 是「a collection of functions」，**不要**把它想成「迷你 Linux」。它沒有 kernel mode、沒有 system call table、沒有 interrupt handler。把 `Sys.init` 想成「C 語言的 `crt0.o` 啟動碼」會更精確。

---

## 1.5 8 大核心類別鳥瞰圖

下圖把 8 個類別依照「依賴方向」排列。箭頭代表「A 呼叫 B」：

```
                         ┌─────────────┐
                         │    Sys      │  ← 開機協調者
                         │ init/halt/  │
                         │ wait/error  │
                         └──────┬──────┘
                                │ 依序初始化
        ┌───────────┬───────────┼───────────┬───────────┐
        ▼           ▼           ▼           ▼           ▼
   ┌──────────┐┌──────────┐┌──────────┐┌──────────┐┌──────────┐
   │ Memory   ││  Math    ││ Screen   ││ Output   ││ Keyboard │
   │ alloc/   ││ multiply ││ drawPixel││ printChar││ readChar │
   │ deAlloc  ││ divide   ││ drawLine ││ printInt ││ readLine │
   │ peek/poke││ sqrt     ││drawCircle││ println  ││ readInt  │
   └────┬─────┘└────┬─────┘└────┬─────┘└────┬─────┘└────┬─────┘
        │           │           │           │           │
        │           │           │           ▼           │
        │           │           │      ┌──────────┐     │
        │           │           │      │  String  │     │
        │           │           │      │ charAt   │     │
        │           │           │      │ intValue │     │
        │           │           │      └────┬─────┘     │
        │           │           │           │           │
        │           │           │           ▼           │
        │           │           │      ┌──────────┐     │
        └───────────┴───────────┴─────▶│  Array   │◀────┘
                                       │ new      │
                                       │ dispose  │
                                       └──────────┘
```

**依賴關係的解讀**：

1. `Array` 站在最底層，因為 `Array.new` 直接呼叫 `Memory.alloc`。
2. `String` 內部用 `Array` 儲存字元，所以依賴 `Array`。
3. `Output` 依賴 `String`（`printInt` 需要 `setInt`）與 `Screen`（畫字）。
4. `Screen` 只依賴 `Memory.poke`，是「最乾淨」的繪圖層。
5. `Keyboard` 依賴 `Output`（回顯字元）與 `String`（`readLine` 累積字元）。
6. `Sys` 是唯一「呼叫所有人」的類別，負責初始化順序。
7. `Math` 幾乎不依賴任何人（只用 `Memory.alloc` 存 `twoToThe` 陣列），是最好獨立測試的類別。

> 💡 **實作順序建議**（詳見第 9 章）：`Math` → `Array` → `Memory` → `String` → `Screen` → `Output` → `Keyboard` → `Sys`。這個順序剛好是「依賴由少到多」，每完成一個就可以用內建 OS 補齊其餘，逐步替換。

---

## 1.6 設計哲學：三個貫穿全書的核心思想

### 哲學一：**「用最笨的硬體，做最聰明的事」**

Hack CPU 只有 `+`、`-`、`&`、`|`、`!` 五種運算（還有移位？沒有，Hack 沒有 shift 指令！）。OS 卻要提供 `*`、`/`、`sqrt`、`drawCircle`。

這代表每一個 OS 函式都是**演算法設計的練習**：

- 乘法 → Shift-and-Add（用 `+` 與自我相加模擬左移）
- 除法 → 遞迴倍增（用比較與相減）
- 平方根 → 位元二分搜尋（用平方反函式）
- 畫線 → Bresenham 式加減法（用 `diff` 累加取代除法）
- 畫圓 → 畢氏定理 + `Math.sqrt`（或查表）

> **這正是本章書名「在加減法硬體上打造高效算術引擎」的由來。**

### 哲學二：**「OS 是契約（Contract），不是程式」**

Hack OS 的每一個類別，本質上都是一份**介面契約**：

```
契約：任何叫做 Math.multiply(x, y) 的函式，
      對所有 16-bit 有號整數 x, y，
      必須回傳 (x * y) mod 2^16 的正確二補數表示。
```

只要你的實作滿足這份契約，**內部怎麼寫都無所謂**。這解釋了為何 Project 12 可以「一次只換一個類別」——因為測試是針對契約（行為），不是針對實作。

### 哲學三：**「記憶體就是陣列，陣列就是記憶體」**

Jack 是**弱型別（weakly typed）**語言：沒有真正的型別檢查，`Array` 只是一個「指向某個記憶體位址的變數」。因此你可以：

```
static Array ram;
function void init() {
    let ram = 0;        // 把「位址 0」當成陣列起始
    ...
}
function int peek(int address) {
    return ram[address];   // 直接讀 RAM[address]
}
```

這種「**把整個 RAM 當成一個大陣列**」的技巧，是第 3 章 `Memory` 類別的核心，也是 Hack OS 最「酷」的設計之一。

---

## 1.7 全書導覽：十章如何串成一條線

| 章 | 主題 | 核心問題 | 關鍵演算法 |
|---|---|---|---|
| 1 | 全景與哲學 | OS 在哪一層？做什麼？ | （無） |
| 2 | `Math` | 只有加法，怎麼乘除開根號？ | Shift-and-Add、遞迴倍增、位元二分搜尋 |
| 3 | `Memory` | 32K RAM 怎麼分配？ | Free List、First-Fit、`peek`/`poke` |
| 4 | `Screen` | 512×256 像素怎麼定址？ | 位元映射、Bresenham 畫線、畢氏畫圓 |
| 5 | `Output` | 文字怎麼變成像素？ | 11×8 字型、`charMaps`、游標狀態機 |
| 6 | `Keyboard` | 按鍵怎麼讀？ | 記憶體映射輪詢、去彈跳、`readLine` 狀態機 |
| 7 | `String`/`Array` | 字串與陣列的 ADT | 整數字串互轉、`function` vs `constructor` |
| 8 | `Sys` | 開機四層契約 | `Sys.init` 初始化順序、`halt` 無窮迴圈 |
| 9 | 實戰 | 怎麼一個一個測試？ | 反編譯策略、雙模擬器流程 |
| 10 | 終章 | Hack OS 缺什麼？ | 複雜度分析、特權模式、GPU 演進 |

---

## 1.8 本章小結

1. **Hack OS = 標準函式庫 + 執行環境**，不是核心；它與使用者程式平權。
2. 它位在**編譯器之上**，所有 OS 呼叫最後都變成普通的 `call` VM 命令。
3. 8 個類別分成「語言擴充」（Math/String/Array/Output/Screen）與「系統服務」（Memory/Keyboard/Sys）兩類。
4. 它刻意省略 File System、Multi-tasking、Protection、Networking、Security 等現代 OS 功能。
5. 三大哲學：**用笨硬體做聰明事**、**OS 是契約**、**記憶體就是陣列**。
6. 依賴關係決定實作順序：`Math` → `Array` → `Memory` → `String` → `Screen` → `Output` → `Keyboard` → `Sys`。

> 下一章，我們從最獨立、也最考驗演算法功力的 `Math` 類別開始，看看如何在「只有加減法」的 CPU 上，打造出完整的 16-bit 算術引擎。

---

[⬅ 回到目錄](../README.md) ｜ [下一章：Math ➡](ch02_math.md)

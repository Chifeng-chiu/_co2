# 第 7 章：頂層思維——第 13 週 Hack OS 十章導讀精華（Ch12）

## 1. 一句話先搞懂這關在幹嘛

就算你造好了 CPU、組譯器、VM 跟 Jack 編譯器，這台電腦還是連「算乘法、開記憶體、畫一條線、印字、讀鍵盤」都做不到；**Hack OS 就是站在編譯器之上的 8 個標準函式庫類別，用純演算法把最笨的 16-bit 加法器硬體，包裝成應用程式（像 `Pong`）可以直接呼叫的完整作業環境**。

> 📌 **誠實邊界先講清楚**：目前 [`12/*.jack`](../12) 還是官方空模板 stub；你在第 13 週完成的是 [`os-book/`](../os-book) 這套**十章完整技術導讀**，把 8 大類別的演算法、複雜度、記憶體陷阱與官方教材勘誤全部研究透徹，為最後把 Project 12 補齊並跑起 `Pong` 做好完整藍圖。

---

## 2. 檔案地圖與資料流

你的技術導讀放在 [`os-book/`](../os-book)（主總覽 [`README.md`](../os-book/README.md) + `chapters/ch01` ～ `ch10`）：

- [`ch01_overview.md`](../os-book/chapters/ch01_overview.md)：Hack OS 定位（**Library OS**，不是特權核心）、8 類職責與刻意省略的現代 OS 功能
- [`ch02_math.md`](../os-book/chapters/ch02_math.md)：無乘除／無移位硬體上的 `multiply`、`divide`、`sqrt`
- [`ch03_memory.md`](../os-book/chapters/ch03_memory.md)：32K RAM 地圖、`let ram = 0` 弱型別技巧、First-Fit Free List 與碎片化
- [`ch04_screen.md`](../os-book/chapters/ch04_screen.md)：`512×256` 記憶體映射、LSB 在左、`drawPixel` 勘誤與無除法增量 `drawLine`
- [`ch05_output.md`](../os-book/chapters/ch05_output.md) & [`ch06_keyboard.md`](../os-book/chapters/ch06_keyboard.md)：`23×64` 文字終端機（11×8 點陣字型）與 `RAM[24576]` 輪詢去彈跳
- [`ch07_string_array.md`](../os-book/chapters/ch07_string_array.md)：`String` ADT（`-32768` 溢位陷阱）與 `Array.new` 為何必須是 `function`
- [`ch08_sys.md`](../os-book/chapters/ch08_sys.md)：開機四層契約（Hardware → VM → OS → Jack）與 `Sys.init` 嚴格啟動順序
- [`ch09_project_guide.md`](../os-book/chapters/ch09_project_guide.md) & [`ch10_perspective.md`](../os-book/chapters/ch10_perspective.md)：「一次只換一顆螺絲」測試法、除錯對照表與現代 OS / GPU 對比

```mermaid
flowchart TD
    BOOT["Hardware Reset (PC=0)\n→ VM Bootstrap (SP=256, call Sys.init)"] --> SYS["Sys.init() 嚴格啟動順序"]
    SYS --> M1["1. Memory.init()\n建立 Heap Free List（必排第一！）"]
    M1 --> M2["2. Math.init()\n預建 twoToThe[0..15]（需 Array.new）"]
    M2 --> M3["3. Screen.init()\n設定 screen=16384 與預設色"]
    M3 --> M4["4. Output.init()\n建立 127 字型表（需 Array.new + Screen）"]
    M4 --> M5["5. Keyboard.init()\n綁定 RAM[24576]"]
    M5 --> APP["6. Main.main()\n執行使用者程式（如 Pong）"]
    APP --> HALT["7. Sys.halt()\nwhile (true) 安全停機"]

    ARR["Array（底層：直接包 Memory.alloc/deAlloc）"] -. "支援" .-> STR["String（buffer + maxLength + length）"]
    STR -. "支援 printInt / readLine" .-> M4
    STR -. "支援" .-> M5
```

---

## 3. 直接看你自己在 [`os-book/`](../os-book) 整理出的關鍵設計程式碼

這幾段都是你導讀裡最精華、口試時最容易被問到的演算法與陷阱寫法：

### 片段一：`Math`——無乘法器、無移位指令，怎麼用 $O(N)$ 算出乘、除、開根號？

摘自 [`os-book/chapters/ch02_math.md`](../os-book/chapters/ch02_math.md)：

```jack
// 1. Shift-and-Add 乘法：自己加自己模擬左移，二補數負數自動成立！
while (j < 16) {
    if (bit(y, j) = 1) { let sum = sum + shiftedX; }
    let shiftedX = shiftedX + shiftedX;   // 等價於 shiftedX << 1
    let j = j + 1;
}

// 2. 遞迴倍增除法：兩道守衛缺一不可！
if (y > x)     { return 0; }      // 終止條件
if (y > 16383) { return 1; }      // ★ 防止 y + y 超過 32767 溢位成負數！
let q = divide(x, y + y);
if ((x - (q + q) * y) < y) { return q + q; }
else                       { return q + q + 1; }

// 3. 位元二分搜尋開根號：從 j=7 (128) 往下試，square > 0 是防溢位哨兵！
while (j >= 0) {
    let candidate = y + twoToThe[j];
    let square = multiply(candidate, candidate);
    if ((square <= x) & (square > 0)) { let y = candidate; }
    let j = j - 1;
}
```

- **口試必講亮點**：
  - `multiply` 不用分正負號，因為在 $\bmod 2^{16}$ 的二補數算術下，逐位累加 $x \cdot 2^j$ 天然得出正確的低 16 位乘積！
  - `divide` 如果沒加 `y > 16383` 守衛，算 `32767 / 20000` 時 `y + y = 40000` 會溢位變負數 `-25536`，被誤判進負數分支！
  - `sqrt` 如果沒加 `square > 0`，當 `candidate = 182` 以上時平方超過 `32767` 會溢位變成負數，導致 `square <= x` 誤判為真！

---

### 片段二：`Memory`——`let ram = 0` 弱型別魔法與 First-Fit Heap

摘自 [`os-book/chapters/ch03_memory.md`](../os-book/chapters/ch03_memory.md)：

```jack
static Array ram;
static Array heap;
static int freeList;

function void init() {
    let ram = 0;           // ★ Jack 無型別檢查，把整個 32K RAM 變成一個陣列！
    let heap = 2048;       // Heap 區間：RAM[2048..16383]
    let freeList = 2048;
    let heap[0] = 0;       // next = 0
    let heap[1] = 14334;   // size = 16384 - 2048 - 2 (扣掉 2-word header)
    return;
}
function int peek(int address) { return ram[address]; }
function void poke(int address, int value) { let ram[address] = value; return; }
```

- **這幾行在幹嘛**：Jack 沒有指標，卻利用編譯器把 `arr[i]` 編譯成 `*(arr + i)` 且**不做型別檢查**的特性，把整數 `0` 直接指定給 `Array` 變數 `ram`，瞬間打通 `peek`/`poke`！
- **Heap 運作精要**：每個空區塊前 2 個 word 是標頭（`[next, size]`）。`alloc(size)` 用 **First-Fit** 找第一個 `blockSize >= size` 的區塊，剩餘 ≥ 2 格才切割，否則整塊給出避免畸形碎片；`deAlloc(obj)` 直接把 `obj - 2` 插回 `freeList` 前端（$O(1)$ 但不合併會累積外部碎片，且因無 MMU 與 moving GC 無法做碎片整理搬移）。

---

### 片段三：`Screen.drawLine`——無除法增量畫線與 `drawPixel` 必避勘誤

摘自 [`os-book/chapters/ch04_screen.md`](../os-book/chapters/ch04_screen.md)：

- **像素定址公式**：`RAM[16384 + 32 * y + x / 16]`，位元位置是 `x & 15`，而且 **bit 0（LSB）在最左邊**（搞反字會變鏡像！）。
- **官方投影片大勘誤**：官方 `drawPixel` 虛擬碼漏加基底 `16384`，直接 `poke(address, val)` 會寫爆低位址的 Stack 和 Heap！
- **無除法畫線（Bresenham 精神）**：本來每步要比較斜率 $\frac{b}{a} < \frac{dy}{dx}$，交叉相乘移項成 `diff = a*dy - b*dx > 0`，再進一步轉成**增量更新**——往 x 走一步就 `diff += dy`，往 y 走一步就 `diff -= dx`，全程只有加減法，完全不需要昂貴的 `Math.divide`！

---

### 片段四：`Array.new` 與 `String.setInt` 的兩個超經典口試陷阱

摘自 [`os-book/chapters/ch07_string_array.md`](../os-book/chapters/ch07_string_array.md)：

1. **為什麼 `Array.new(int size)` 絕對必須是 `function`，不能是 `constructor`？**
   - 回想上一章你寫的 `jackc/compiler.py`！編譯器看到 `constructor` 會自動插一段 `push constant field_count → call Memory.alloc 1 → pop pointer 0`！
   - 但 `Array` **沒有任何 `field`**（`field_count = 0`），如果你寫成 `constructor`，編譯器會幫你 `Memory.alloc(0)`，回傳一個 0 格的空殼，你寫 `arr[0]` 瞬間越界寫壞別人的資料！
   - 寫成 `function Array new(int size)` 才不會觸發自動配置，能直接 `return Memory.alloc(size);`；而 `dispose()` 仍是 `method`，呼叫 `arr.dispose()` 時編譯器自動把 `arr` 放進 `this`，裡面 `do Memory.deAlloc(this);` 剛好回收同一塊記憶體！
2. **為什麼 `String.setInt(-32768)` 會把整台電腦遞迴到當機？**
   - 一般負數做法是印出 `'-'` 後遞迴呼叫 `setInt(-j)`。
   - 但在 16-bit 二補數裡，範圍是 `-32768 ～ +32767` 不對稱：**`-(-32768)` 溢位後還是 `-32768`**！於是 `setInt(-32768)` → 印 `'-'` → 又呼叫 `setInt(-32768)` → **無窮遞迴直到 Stack Overflow**！
   - 解法：開頭加特判 `if (j = -32768)` 直接依序輸出字元 `'-'`, `'3'`, `'2'`, `'7'`, `'6'`, `'8'`！

---

## 4. 這關最容易被問倒的 3 個核心觀念／踩坑點

### 踩坑點 1：Hack OS 跟 Linux / Windows 最本質的架構差別是什麼？
- **Hack OS 是 Library OS（扁平設計）**：OS 位於**編譯器之上**，跟使用者程式跑在同一個 CPU 模式、同一塊 32K RAM 裡；`Math.multiply` 不是特權 `syscall`，只是一條普通的 `call` 指令。任何程式都能直接 `Memory.poke(0, ...)` 毀掉整個系統。
- **現代 OS 是階層式核心（Ring 0 / Ring 3）**：靠硬體提供 **MMU（虛擬記憶體與隔離）、特權指令（`syscall` 陷入核心）、計時器與外部中斷（搶佔式多工排程）**，才能保護核心並同時跑多個行程。

### 踩坑點 2：為什麼 `Sys.init()` 裡面 `Memory.init()` 一定要排在第一個？
因為後面的 `Math.init()` 要 `Array.new(16)` 建次方表、`Output.init()` 要 `Array.new(127)` 建點陣字型表，通通都依賴 `Memory.alloc()`。如果 `Memory.init()` 還沒把 `freeList = 2048` 建起來，後面的 `init()` 全部會直接爆出 `ERR6`（Heap 耗盡）。

### 踩坑點 3：上台怎麼正面、專業地回應「你還沒實作 [`12/*.jack`](../12)」？
**千萬不要心虛敷衍，這樣講反而展現你的工程成熟度：**
- 「我目前先完成了第 12 章 OS 的十章完整架構與演算法設計導讀（包含把每個演算法的邊界溢位、官方教材勘誤跟相依順序都整理完），同時也已經讓我的 `jackc` 編譯器能相容編譯 Project 12 的 8 個官方 stub。下一步我已經規劃好『**一次只換一顆螺絲**』的整合路線：照依賴順序 `Math → Array → Memory → String → Screen → Output → Keyboard → Sys` 逐一實作並用 VM Emulator 內建 OS 交叉驗證，最後把整套 8 個 OS 類別連同 `Pong` 一起過我自己的 `jackc → VMTranslator → assembler`，在 Hack CPU 上跑起一場不爆 `ERR6` 的真實 Pong 遊戲！」

---

## 5. 上台 30 秒口語講法

> 「第 13 週我把 Hack OS 拆成十章深度導讀，核心領悟是 Hack OS 其實是跟使用者程式平權的 **Library OS**，靠演算法去補硬體的不足——像用 Shift-and-Add 與遞迴倍增補齊乘除法、用 `let ram = 0` 弱型別技巧打造 **First-Fit Free List**、用無除法增量法畫線，並且特別抓出 `Array.new` 必須是 `function`、以及 `String.setInt(-32768)` 因二補數不對稱會無窮遞迴等經典陷阱。下一步我就會照整理好的依賴順序逐一實作 8 個 OS 類別，在自己造的整條軟硬體堆疊上跑起 Pong。」

**必抓 3 個關鍵字**：`Library OS（無特權平權設計）`、`First-Fit Free List 與演算法補硬體`、`Array.new 為 function／-32768 溢位特判`

---

[⬅ 上一章：Jack 語言編譯器](./ch06_jack_compiler_ch10_to_ch11.md) ｜ [🏠 回到總目錄](./README.md) ｜ [下一章：上台口試防禦手冊 ➡](./ch08_oral_defense_playbook.md)

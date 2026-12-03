# 《Nand2Tetris 第 12 章：作業系統》深度導讀

> 從 NAND 閘到作業系統——用 8 個 Jack 類別，打造一個能開機、能繪圖、能讀鍵盤的迷你 OS。

---

## 這是什麼？

本書是 **Nand2Tetris（*The Elements of Computing Systems*, 2nd Edition）第 12 章《Operating System》** 的完整繁體中文技術導讀。它不只教你「怎麼寫完 Project 12」，更帶你理解：

- **Theory**：每個演算法的時間複雜度、數學推導與硬體限制。
- **Practice**：Jack 語言的特性、實作技巧、防呆細節與常見陷阱。
- **Perspective**：Hack OS 與現代作業系統的對照，看見「缺少什麼」與「為什麼缺少」。

全書採「**主 README + 分章節文件**」架構，共 10 章，每章皆含 ASCII 架構圖、完整 API 簽章、Jack 程式碼與逐行解說。

---

## 軟體階層全景圖

```
┌──────────────────────────────────────────────────────────────┐
│  抽象概念 (Idea)                                              │
│  「算斜邊」「畫一個圓」「讀一行字」                            │
└───────────────────────────┬──────────────────────────────────┘
                            │
┌───────────────────────────▼──────────────────────────────────┐
│  高階語言 + OS（Jack / Project 12）  ← ★ 本書所在樓層          │
│  Main.hypot、Math.sqrt、Output.printInt、Keyboard.readInt     │
└───────────────────────────┬──────────────────────────────────┘
                            │  編譯器 (Compiler)
┌───────────────────────────▼──────────────────────────────────┐
│  VM Code（push / pop / call / goto ...）                      │
└───────────────────────────┬──────────────────────────────────┘
                            │  VM Translator
┌───────────────────────────▼──────────────────────────────────┐
│  組合語言（@SP; M=M-1; A=M; D=M; ...）                        │
└───────────────────────────┬──────────────────────────────────┘
                            │  Assembler
┌───────────────────────────▼──────────────────────────────────┐
│  機器語言（16-bit Binary）                                    │
└───────────────────────────┬──────────────────────────────────┘
                            │  載入 ROM
┌───────────────────────────▼──────────────────────────────────┐
│  Hack 硬體（CPU / RAM / Screen / Keyboard）                   │
└──────────────────────────────────────────────────────────────┘
```

**關鍵訊息**：Hack OS 位在**編譯器之上**。`do Math.multiply(3,4)` 不是特權指令，而是編譯成一條普通的 `call Math.multiply 2` VM 命令，最後變成一個真正的函式呼叫。

---

## 8 大類別鳥瞰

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

---

## 完整章節目錄

| 章 | 標題 | 核心問題 | 連結 |
|---|---|---|---|
| 1 | Jack OS 全景與設計哲學 | OS 在哪一層？做什麼？ | [ch01_overview.md](chapters/ch01_overview.md) |
| 2 | `Math` — 在加減法硬體上打造高效算術引擎 | 只有加法，怎麼乘除開根號？ | [ch02_math.md](chapters/ch02_math.md) |
| 3 | `Memory` — 直接操控 RAM 與動態 Heap 管理 | 32K RAM 怎麼分配？ | [ch03_memory.md](chapters/ch03_memory.md) |
| 4 | `Screen` — 向量圖形與 512×256 畫布渲染 | 像素怎麼定址？線與圓怎麼畫？ | [ch04_screen.md](chapters/ch04_screen.md) |
| 5 | `Output` — 23×64 文字終端機與點陣字型 | 文字怎麼變成像素？ | [ch05_output.md](chapters/ch05_output.md) |
| 6 | `Keyboard` — 硬體輪詢與互動輸入 | 按鍵怎麼讀？ | [ch06_keyboard.md](chapters/ch06_keyboard.md) |
| 7 | `String` 與 `Array` — 抽象資料型別與型別轉換 | ADT 怎麼設計？ | [ch07_string_array.md](chapters/ch07_string_array.md) |
| 8 | `Sys` — 開機引導與四層系統契約 | 開機流程是什麼？ | [ch08_sys.md](chapters/ch08_sys.md) |
| 9 | Project 12 實戰開發與測試指南 | 怎麼一個一個測試？ | [ch09_project_guide.md](chapters/ch09_project_guide.md) |
| 10 | 終章視角 — 從 Hack OS 看見現代作業系統 | Hack OS 缺什麼？ | [ch10_perspective.md](chapters/ch10_perspective.md) |

---

## 8 大類別 API 速查總表

### 1. `Math`

```
class Math {
    function void init()
    function int  abs(int x)
    function int  multiply(int x, int y)
    function int  divide(int x, int y)
    function int  min(int a, int b)
    function int  max(int a, int b)
    function int  sqrt(int x)
}
```

| 函式 | 說明 | 複雜度（N=16） |
|---|---|---|
| `init()` | 建立 `twoToThe[0..15]` 靜態陣列 | $O(1)$ |
| `abs(x)` | 絕對值（`abs(-32768)` 仍為負） | $O(1)$ |
| `multiply(x,y)` | Shift-and-Add，二補數自動處理 | 16 次加法 |
| `divide(x,y)` | 遞迴倍增；`y=0` → `ERR3` | $O(\log x)$ 層 |
| `min(a,b)` / `max(a,b)` | 條件判斷 | $O(1)$ |
| `sqrt(x)` | 位元二分搜尋，`j=7..0` | 8 次迭代 |

---

### 2. `Memory`

```
class Memory {
    function void init()
    function int  peek(int address)
    function void poke(int address, int value)
    function int  alloc(int size)
    function void deAlloc(int object)
}
```

| 函式 | 說明 | 複雜度 |
|---|---|---|
| `init()` | `ram=0`、`heap=2048`、`freeList=2048` | $O(1)$ |
| `peek(addr)` | 回傳 `RAM[addr]` | $O(1)$ |
| `poke(addr,val)` | 寫入 `RAM[addr]` | $O(1)$ |
| `alloc(size)` | First-Fit 切割 free list；失敗 → `ERR6` | $O(k)$ |
| `deAlloc(obj)` | 把區塊插回 free list 前端 | $O(1)$ |

---

### 3. `Screen`

```
class Screen {
    function void init()
    function void clearScreen()
    function void setColor(boolean b)
    function void drawPixel(int x, int y)
    function void drawLine(int x1, int y1, int x2, int y2)
    function void drawRectangle(int x1, int y1, int x2, int y2)
    function void drawCircle(int x, int y, int r)
}
```

| 函式 | 說明 | 複雜度 |
|---|---|---|
| `init()` | `screen=16384`、`color=false` | $O(1)$ |
| `clearScreen()` | 8192 words 清零 | $O(512 \times 256)$ |
| `setColor(b)` | `true`=黑、`false`=白 | $O(1)$ |
| `drawPixel(x,y)` | `addr=32*y+x/16`、bit `x%16` | $O(1)$ |
| `drawLine(...)` | 增量法 `diff += dy` / `diff -= dx` | $O(\max(dx,dy))$ |
| `drawRectangle(...)` | 實心矩形（逐列 `drawLine`） | $O(W \times H)$ |
| `drawCircle(x,y,r)` | 每列 `sqrt(r²-dy²)`；`r ≤ 181` | $O(r^2)$ |

---

### 4. `Output`

```
class Output {
    function void init()
    function void moveCursor(int i, int j)
    function void printChar(char c)
    function void printString(String s)
    function void printInt(int i)
    function void println()
    function void backSpace()
}
```

| 函式 | 說明 | 複雜度 |
|---|---|---|
| `init()` | 建立 `charMaps[0..126]`、游標歸零 | $O(127 \times 11)$ |
| `moveCursor(i,j)` | 設定 `cursorRow` / `cursorCol` | $O(1)$ |
| `printChar(c)` | 11×8 點陣逐 bit 繪製；`c=128` 換行、`129` 退格 | $O(88)$ |
| `printString(s)` | 逐字元輸出 | $O(n)$ |
| `printInt(i)` | `String.setInt` + `printString` | $O(\log i)$ |
| `println()` | 游標歸零 + 換列 | $O(1)$ |
| `backSpace()` | 游標退回 + 白色方塊擦除 | $O(88)$ |

---

### 5. `Keyboard`

```
class Keyboard {
    function void init()
    function char keyPressed()
    function char readChar()
    function String readLine(String message)
    function int  readInt(String message)
}
```

| 函式 | 說明 | 阻塞？ |
|---|---|---|
| `init()` | `keyboard=24576` | 否 |
| `keyPressed()` | 回傳 `RAM[24576]`（無按鍵為 0） | 否 |
| `readChar()` | 顯示游標 → 等待按下 → 等待放開 → 回顯 | **是** |
| `readLine(msg)` | 讀一行，處理 newline / backspace | **是** |
| `readInt(msg)` | 解析整數（含負號，遇非數字停止） | **是** |

---

### 6. `String`

```
class String {
    constructor String new(int maxLength)
    method void dispose()
    method int  length()
    method char charAt(int j)
    method void setCharAt(int j, char c)
    method String appendChar(char c)
    method void eraseLastChar()
    method int  intValue()
    method void setInt(int j)
    function char newLine()
    function char backSpace()
    function char doubleQuote()
}
```

| 成員 | 說明 |
|---|---|
| `new(maxLength)` | 配置物件 + `Array.new(maxLength)` 緩衝區 |
| `length()` | 目前長度（$O(1)$） |
| `charAt(j)` | 讀第 `j` 個字元（無邊界檢查） |
| `setCharAt(j,c)` | 寫第 `j` 個字元（無邊界檢查） |
| `appendChar(c)` | 附加字元；滿了安靜忽略 |
| `eraseLastChar()` | 長度減一（不清資料） |
| `intValue()` | 字串 → 整數，遇非數字停止 |
| `setInt(j)` | 整數 → 字串（遞迴）；`-32768` 需特判 |
| `newLine()` | 回傳 128 |
| `backSpace()` | 回傳 129 |
| `doubleQuote()` | 回傳 34（`"`） |

---

### 7. `Array`

```
class Array {
    function Array new(int size)
    method void dispose()
}
```

| 成員 | 說明 |
|---|---|
| `new(size)` | **必須是 `function`**，直接 `return Memory.alloc(size)` |
| `dispose()` | `do Memory.deAlloc(this)` |

> ⚠️ **關鍵**：若把 `new` 寫成 `constructor`，編譯器會自動 `Memory.alloc(0)`（因為 `Array` 沒有 field），回傳的 `this` 不是你要的 `size` 字區塊。

---

### 8. `Sys`

```
class Sys {
    function void init()
    function void halt()
    function void wait(int duration)
    function void error(int errorCode)
}
```

| 函式 | 說明 |
|---|---|
| `init()` | `Memory → Math → Screen → Output → Keyboard → Main.main → halt` |
| `halt()` | `while (true) { }` 無窮迴圈 |
| `wait(duration)` | 硬體相依的空迴圈延遲（約毫秒） |
| `error(code)` | 印出 `ERR<code>` 後 `halt()` |

---

## 快速測試指南

### 流程 A：VM Emulator（開發階段，最快）

```
你的 .jack + 測試 Main.jack
        │
        ▼  JackCompiler
      .vm 檔
        │
        ▼  VM Emulator（內建 OS 補齊其餘 7 類）
      執行
```

**步驟**：

1. 把要測的類別（例如 `Math.jack`）與測試程式放同一個資料夾。
2. 執行 `JackCompiler` 編譯整個資料夾。
3. 用 VM Emulator 開啟資料夾並執行。
4. 缺少的 OS 類別由**內建 OS** 自動補上。

> ⚠️ 確認你的 `.vm` 真的被載入，否則內建 OS 會「假裝」測試通過。

---

### 流程 B：CPU Emulator（交件前，最完整）

```
你的 8 個 .vm + tools/os/*.vm（其餘 7 個）
        │
        ▼  VMTranslator（整個資料夾）
     單一 .asm
        │
        ▼  CPU Emulator（無內建 OS）
      執行
```

**步驟**：

1. 編譯你的類別與測試程式。
2. 從 `tools/os/` 複製其餘 7 個 `.vm`。
3. 用 `VMTranslator` 把整個資料夾轉成一個 `.asm`。
4. 用 CPU Emulator 載入 `.asm` 執行。

---

### 測試分組

| 組別 | 類別 | 方法 |
|---|---|---|
| **腳本自動比對** | `Math`、`Memory`、`Array` | `.tst` + `.cmp`，把結果寫到 `RAM[8000]` 比對 |
| **互動／視覺** | `Screen`、`Output`、`String`、`Keyboard`、`Sys` | 手動觀察圖形、字型、按鍵、開機 |

---

### 終極整合：用你的 OS 跑 `Pong`

1. 複製 `projects/11/Pong/`。
2. 加入你的 8 個 OS `.jack`。
3. `JackCompiler` → `VMTranslator` → `.asm`。
4. CPU Emulator 載入並玩一場。
5. 確認：球會動、擋板可控制、分數正確、玩 5 分鐘不出現 `ERR6`。

---

## 開發順序建議

```
Math → Array → Memory → String → Screen → Output → Keyboard → Sys
 ↑       ↑        ↑         ↑        ↑        ↑         ↑        ↑
最獨立  依賴    依賴 Array  依賴    依賴     依賴      依賴     依賴
        Memory  Memory     Array   Memory   String    Output   全部
```

**原則**：一次只換一個類別，其餘用內建 OS。把除錯範圍從「數千行」縮小到「數百行」。

---

## 常見錯誤速查

| 症狀 | 可能原因 | 章節 |
|---|---|---|
| 畫面全黑 | `Screen.init` 沒設 `screen=16384` | [ch04](chapters/ch04_screen.md) |
| 印字沒反應 | `drawPixel` 少了 `16384` | [ch04](chapters/ch04_screen.md) |
| 字是鏡像 | bit 方向搞反（bit 0 應在左） | [ch04](chapters/ch04_screen.md) |
| 印 `-32768` 當掉 | `String.setInt` 無窮遞迴 | [ch07](chapters/ch07_string_array.md) |
| `ERR5` | `alloc` 收到負大小 | [ch03](chapters/ch03_memory.md) |
| `ERR6` | Heap 耗盡 / `deAlloc` 沒回收 | [ch03](chapters/ch03_memory.md) |
| 按住鍵連發 | `readChar` 沒等放開 | [ch06](chapters/ch06_keyboard.md) |
| 退格退兩格 | `readChar` 與 `readLine` 都處理 backspace | [ch06](chapters/ch06_keyboard.md) |
| 記憶體重疊 | `heap[b-2048]` 寫成 `heap[b]` | [ch03](chapters/ch03_memory.md) |
| 除法結果錯 | 連減法條件 `rem <= x` 應為 `rem >= y` | [ch02](chapters/ch02_math.md) |
| `Pong` 跑久凍結 | `Memory.deAlloc` 不做事（簡易版） | [ch09](chapters/ch09_project_guide.md) |

---

## 本書的寫作慣例

- **語言**：繁體中文（台灣技術用語），關鍵專有名詞保留英文。
- **程式碼**：Jack 語法，區塊用 `{}`，註解用 `//`。
- **複雜度**：若無特別註明，$N$ 指「字寬」（Hack 為 16）。
- **警示框**：`> ⚠️ **實作陷阱／教材勘誤**` 表示容易出錯或官方教材有筆誤的地方。
- **補充框**：`> 💡` 表示延伸觀念或設計巧思。

---

## 參考資料

- Noam Nisan & Shimon Schocken, *The Elements of Computing Systems: Building a Modern Computer from First Principles*, 2nd Edition, MIT Press.
- [Nand2Tetris 官方網站](https://www.nand2tetris.org/)
- [Nand2Tetris 官方課程（Coursera）](https://www.coursera.org/learn/build-a-computer)
- Remzi H. Arpaci-Dusseau & Andrea C. Arpaci-Dusseau, *Operating Systems: Three Easy Pieces*.

---

## 授權與貢獻

本書為教學用途的技術導讀，程式碼範例可自由用於學習與作業。若發現錯誤或有改進建議，歡迎開 issue 或 PR。

> 「作業系統不是魔法，而是一連串被明確定義的契約與被仔細實作的演算法。」
>
> —— 本書第 10 章

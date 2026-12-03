# 第 8 章：`Sys` — 開機引導與四層系統契約

> 「開機不是『按下電源』這麼簡單，而是**四份契約（contract）依序被履行**的過程。」
> —— 本章核心觀察

---

## 8.1 什麼是 Bootstrapping？

**Bootstrapping（引導）** 指的是「**用一個已經能跑的極小程式，把更大的系統載入並啟動**」。這個詞來自「pull oneself up by one's bootstraps」（拉著自己的鞋帶把自己提起來），暗示一種看似矛盾的自我啟動。

在 Hack 平台上，開機流程是**硬體與軟體之間的四層接力**：

```
   ┌─────────────────────────────────────────────────────────────┐
   │ 第 1 層：Hardware Contract（硬體契約）                        │
   │    Reset → PC = 0 → 執行 ROM[0]                              │
   ├─────────────────────────────────────────────────────────────┤
   │ 第 2 層：VM Contract（VM 契約）                               │
   │    ROM[0] 的啟動碼：SP = 256、call Sys.init                   │
   ├─────────────────────────────────────────────────────────────┤
   │ 第 3 層：OS Contract（OS 契約）                               │
   │    Sys.init()：Memory → Math → Screen → Output → Keyboard     │
   │                 → Main.main() → Sys.halt()                    │
   ├─────────────────────────────────────────────────────────────┤
   │ 第 4 層：Jack Contract（應用程式契約）                        │
   │    Main.main() 開始執行使用者程式                             │
   └─────────────────────────────────────────────────────────────┘
```

每一層都**只依賴上一層的承諾**，不需要知道更底層的細節。這就是抽象的力量。

---

## 8.2 第 1 層：Hardware Contract

### 8.2.1 Reset 的行為

Hack CPU 的 reset 行為極簡：

1. **PC（Program Counter）設為 0**。
2. 從 **ROM[0]** 開始取指令。
3. RAM 的內容**不保證初始化**（可能是垃圾值）。

```
   電源開啟 / Reset
        │
        ▼
   ┌──────────┐
   │  PC = 0  │
   └────┬─────┘
        │
        ▼
   ┌──────────────────────┐
   │  fetch ROM[0]        │
   │  execute             │
   │  fetch ROM[1]        │
   │  ...                 │
   └──────────────────────┘
```

**硬體只保證一件事**：ROM[0] 會被執行。其餘（RAM 初值、暫存器初值）都是未定義的。所以啟動碼**不能假設任何 RAM 內容**。

### 8.2.2 記憶體映射的硬體承諾

硬體還承諾了兩個記憶體映射：

| 位址 | 裝置 | 行為 |
|---|---|---|
| `16384–24575` | Screen | 寫入的 bit 會顯示在螢幕上 |
| `24576` | Keyboard | 按下鍵時硬體寫入字元碼，放開歸零 |

這兩個承諾是 `Screen` 與 `Keyboard` 類別能運作的基礎。**軟體不需要「驅動程式」去初始化這些裝置**——硬體已經把它們映射好了。

---

## 8.3 第 2 層：VM Contract

### 8.3.1 啟動碼：`SP = 256` 與 `call Sys.init`

VM Translator 在編譯整個程式時，會在**最前面**插入一段「啟動碼（bootstrap code）」：

```
// 啟動碼（Hack Assembly）
@256
D=A
@SP
M=D          // SP = 256
call Sys.init 0
```

對應的 VM Code 是：

```
// Bootstrap
// SP = 256
call Sys.init 0
```

這段機器碼被載入 **ROM[0]**，所以 reset 後立刻執行。

### 8.3.2 為何 `SP = 256`？

因為 RAM 的配置是：

```
   0–255    ：static 區（R0–R15、靜態變數）
   256–2047 ：stack 區
```

`SP`（Stack Pointer）指向「下一個可用的堆疊位置」。初始化為 256，代表**堆疊從 256 開始往上長**：

```
   RAM
   ┌────────────┐ 0
   │  static    │
   ├────────────┤ 255
   │            │ 256 ← SP（初始）
   │   stack    │
   │     ↓      │
   │   成長方向  │
   ├────────────┤ 2047
   │   heap     │ 2048
   └────────────┘
```

**為何不是 0？** 因為 0–255 要留給 static 變數。若 `SP = 0`，堆疊會覆寫 R0–R15，CPU 的暫存器與程式狀態立刻損毀。

> ⚠️ **實作陷阱**：`SP = 256` 是**VM 契約**，不是 OS 契約。它由 VM Translator 的 bootstrap 碼設定，**不是** `Sys.init` 的工作。如果你在 `Sys.init` 裡才設 `SP`，那就太晚了——`call Sys.init` 本身就需要堆疊來存返回位址。

### 8.3.3 `call Sys.init 0` 的細節

`call` 命令會：

1. 把返回位址（ROM 中 `call` 的下一條指令）推上堆疊。
2. 把 `LCL`、`ARG`、`THIS`、`THAT` 等 segment pointer 保存。
3. 設定 `ARG = SP - 5 - 0`（0 個參數）。
4. 跳躍到 `Sys.init`。

所以 `Sys.init` 是一個**普通的 VM 函式**，它「被呼叫」時，堆疊上已經有返回位址。這意味著 `Sys.init` **理論上可以 return**——但我們不會讓它 return，因為接下來要進入 `halt()` 的無窮迴圈。

---

## 8.4 第 3 層：OS Contract — `Sys.init()`

### 8.4.1 完整實作

```
class Sys {
    function void init() {
        do Memory.init();       // 1. 建立 heap 與 free list
        do Math.init();         // 2. 建立 twoToThe 陣列
        do Screen.init();       // 3. 設定螢幕基底與顏色
        do Output.init();       // 4. 建立字型表與游標
        do Keyboard.init();     // 5. 設定鍵盤映射

        do Main.main();         // 6. 進入使用者程式

        do Sys.halt();          // 7. 程式結束 → 停機
        return;
    }
}
```

### 8.4.2 初始化順序的依賴關係

**這個順序不能亂排。** 下圖顯示每個 `init()` 依賴誰：

```
   Memory.init()
      │  建立 freeList（Heap 才能被配置）
      ▼
   Math.init()
      │  需要 Array.new(16) → Memory.alloc
      ▼
   Screen.init()
      │  設定 screen = 16384、color = false
      ▼
   Output.init()
      │  需要 Array.new(127) → Memory.alloc
      │  需要 Screen 已就緒（之後畫字用）
      ▼
   Keyboard.init()
      │  設定 keyboard = 24576
      ▼
   Main.main()
      │  使用者程式，可能呼叫上述所有服務
      ▼
   Sys.halt()
```

**逐一解釋「為何不能提前」**：

| 類別 | 若提前會發生什麼 |
|---|---|
| `Math.init` 在 `Memory.init` 前 | `Array.new(16)` 時 `freeList = 0`，`alloc` 找不到區塊 → `ERR6` |
| `Output.init` 在 `Memory.init` 前 | `Array.new(127)` 失敗 → `ERR6`，且 `charMaps` 為垃圾 |
| `Output.init` 在 `Screen.init` 前 | `charMaps` 建好了，但之後 `printChar` 的 `Screen.drawPixel` 沒有正確的 `screen` 基底 |
| `Keyboard.init` 在 `Output.init` 前 | `readChar` 回顯時 `Output` 尚未就緒 → 亂碼 |
| `Main.main` 在任何 `init` 前 | 使用者程式呼叫 `Output.printString` → `charMaps = 0` → crash |

> ⚠️ **實作陷阱**：`Screen.init()` 只設定 `screen = 16384` 與 `color = false`，**不負責清除畫面**。若你要一開始就有乾淨的白畫面，必須在 `Screen.init()` 裡呼叫 `clearScreen()`，或在 `Main.main()` 開頭自己清。官方 `Screen.init` 通常不清屏（因為 `clearScreen` 很慢），所以**畫面可能殘留上一次執行的像素**。

### 8.4.3 為何 `Sys.init` 不直接 `return`？

`Sys.init` 被 bootstrap 的 `call` 呼叫，堆疊上有返回位址。若它 `return`，會回到 ROM 中 `call` 的下一條指令。但那條指令之後**沒有定義任何程式碼**（bootstrap 只有 `SP=256` 與 `call`），所以會執行到垃圾指令，行為未定義。

因此 `Sys.init` 在 `Main.main()` 返回後**必須**呼叫 `Sys.halt()`，用無窮迴圈把 CPU 卡住。

```
   若沒有 halt：
   Sys.init → Main.main → return → 回到 bootstrap 下一行 → ??? → 當機

   有 halt：
   Sys.init → Main.main → return → Sys.halt → while(true) → 安全停機
```

---

## 8.5 第 4 層：Jack Contract — `Main.main()`

### 8.5.1 `Main.main` 的簽章

```
class Main {
    function void main() {
        // 使用者程式從這裡開始
        return;
    }
}
```

**注意**：

- `main` 是 **`function`**，不是 `method` 或 `constructor`。
- 它是 `void`，沒有回傳值。
- 它**沒有參數**（Jack 的程式入口不接收命令列參數）。

### 8.5.2 應用程式契約

對 Jack 程式設計師而言，契約是：

1. 你寫一個 `Main` 類別，裡面有一個 `function void main()`。
2. 程式從 `main` 的第一行開始執行。
3. `main` 返回後，OS 會呼叫 `Sys.halt()`，程式停止。
4. 你不能「回傳結束碼」給 OS（沒有 `exit(code)` 的概念）。

```
   ┌──────────────────────────────────────┐
   │  你的 Jack 程式                       │
   │  class Main {                        │
   │      function void main() {          │
   │          do Output.printString("Hi");│
   │          return;                     │
   │      }                               │
   │  }                                   │
   └──────────────────┬───────────────────┘
                      │ 編譯 → VM → ASM
                      ▼
   ┌──────────────────────────────────────┐
   │  ROM[0]：bootstrap（SP=256, call）    │
   │  ROM[n]：Sys.init                    │
   │  ROM[m]：Main.main                   │
   └──────────────────────────────────────┘
```

---

## 8.6 `Sys.halt()`：安全的無窮迴圈

```
function void halt() {
    while (true) {
        // 什麼都不做，CPU 卡在這裡
    }
    return;
}
```

`while (true)` 會編譯成：

```
(Sys.halt)
  ...
  goto Sys.halt$WHILE_TRUE
```

CPU 會一直執行 `goto`，PC 在同一個小範圍內跳躍。**這是「停機」的正確做法**：不是關電源，而是讓 CPU 進入一個可預測的閒置狀態。

> 💡 **為何不用 `return`？** 因為沒有「作業系統」可以接收返回值。Hack 沒有行程（process）概念，程式的結束就是「讓 CPU 停住」。若你真的想「關機」，只能切斷電源（模擬器沒有這個功能）。

> ⚠️ **實作陷阱**：有些學生會寫 `while (false) { }` 或 `return;` 當作 halt。前者會直接跳過迴圈，程式繼續執行到記憶體中的垃圾指令；後者會返回 `Sys.init`，再回到 bootstrap 的未定義區域。**必須用 `while (true)`**。

---

## 8.7 `Sys.wait(duration)`：硬體相依的延遲

### 8.7.1 實作

```
function void wait(int duration) {
    var int i, j;
    let i = 0;
    while (i < duration) {
        let j = 0;
        while (j < 200) {
            let j = j + 1;
        }
        let i = i + 1;
    }
    return;
}
```

### 8.7.2 原理：用空轉消耗時間

Hack 沒有計時器（timer）、沒有 `sleep` 系統呼叫、沒有 CPU 頻率中斷。唯一能「延遲」的方法就是**執行一個已知長度的空迴圈**。

- 外層 `i` 跑 `duration` 次，每次代表「大約 1 毫秒」。
- 內層 `j` 跑 200 次，用來「校準」1 毫秒的長度。

```
   wait(3) 的時間軸（概念）
   ┌─────────┬─────────┬─────────┐
   │ 1 ms    │ 1 ms    │ 1 ms    │
   │ j=0..199│ j=0..199│ j=0..199│
   └─────────┴─────────┴─────────┘
   總延遲 ≈ 3 ms
```

### 8.7.3 為何是「硬體相依」？

內層的 200 次迭代，是根據**特定 CPU 頻率**與**特定編譯器產生的指令數**校準出來的。若你：

- 換一台更快的 CPU → 200 次迴圈跑得更快 → 延遲變短。
- 換一個編譯器（產生更多/更少指令）→ 延遲改變。
- 在 CPU Emulator 的不同速度設定下 → 延遲改變。

所以 `wait(1000)` **不保證**是 1 秒。它只是「大約 1 秒」的近似值。

> ⚠️ **教材勘誤／實作提醒**：官方 `Sys.wait` 的內層迴圈次數可能因版本而異（有些是 200，有些是 300 或 500）。**不要假設固定的毫秒數**。若你要精確計時，必須用外部時鐘（Hack 沒有）或校準實驗。

### 8.7.4 為何不用 `Math.multiply` 算迴圈次數？

因為 `wait` 可能在 `Math.init()` 之前被呼叫（例如 `Memory.init` 失敗時）。`Sys.wait` 必須**只依賴最基本的語言結構**（賦值、比較、加法），不能依賴任何 OS 服務。這也是為什麼它用最笨的雙層迴圈。

---

## 8.8 `Sys.error(errorCode)`：優雅的死亡

### 8.8.1 實作

```
function void error(int errorCode) {
    do Output.printString("ERR");
    do Output.printInt(errorCode);
    do Sys.halt();
    return;
}
```

行為：

1. 印出 `"ERR"`。
2. 印出錯誤碼（例如 `3`）。
3. 停機。

畫面會顯示：

```
   ERR3
```

### 8.8.2 錯誤碼的約定

Hack OS 沒有統一的錯誤碼標準，但常見的約定是：

| 錯誤碼 | 意義 | 出處 |
|---|---|---|
| `1` | `Sys.wait` 參數為負 | 自訂 |
| `2` | `Array.new` 大小為負 | 第 7 章 |
| `3` | 除以零 | 第 2 章 `Math.divide` |
| `4` | `Math.sqrt` 參數為負 | 第 2 章 |
| `5` | `Memory.alloc` 大小為負 | 第 3 章 |
| `6` | Heap 耗盡（`alloc` 找不到區塊） | 第 3 章 |
| `7` | `Screen.drawCircle` 半徑過大 | 第 4 章 |

> 💡 **設計建議**：在你的實作中，**固定一組錯誤碼並寫進 README**。這樣測試失敗時，畫面上的 `ERR6` 就能立刻告訴你是「Heap 耗盡」而不是「除以零」。

### 8.8.3 為何 `error` 可能本身失敗？

`Sys.error` 依賴 `Output.printString` 與 `Output.printInt`，而這兩個函式又依賴：

- `Output.charMaps`（需要 `Output.init`）
- `String.setInt`（需要 `Math.divide`、`Math.multiply`）
- `Screen.drawPixel`（需要 `Screen.init`）

如果錯誤發生在**初始化早期**（例如 `Memory.init` 就失敗），`Output` 可能還沒就緒，`error` 會印出亂碼或直接 crash。

**改善方案**：提供一個「最低限度」的錯誤輸出，直接用 `Screen.drawPixel` 畫出錯誤碼的點陣，不依賴 `Output`。但這超出課本範圍，屬於進階擴充。

```
   初始化失敗的三種情境：
   ┌─────────────────────────────────────────────┐
   │ Memory.init 失敗 → error 可能印不出來        │
   │ Output.init 失敗 → error 可能印不出來        │
   │ Main.main 失敗   → error 正常運作            │
   └─────────────────────────────────────────────┘
```

---

## 8.9 完整開機流程圖

把四層契約串起來，完整的開機時序如下：

```
   時間
    │
    │  ┌──────────────────────────────────────────────┐
    │  │ 1. 硬體 Reset                                 │
    │  │    PC ← 0                                     │
    │  └──────────────────┬───────────────────────────┘
    │                     ▼
    │  ┌──────────────────────────────────────────────┐
    │  │ 2. ROM[0]：bootstrap                          │
    │  │    @256; D=A; @SP; M=D     （SP = 256）       │
    │  │    call Sys.init 0                            │
    │  └──────────────────┬───────────────────────────┘
    │                     ▼
    │  ┌──────────────────────────────────────────────┐
    │  │ 3. Sys.init()                                 │
    │  │    ├─ Memory.init()    → freeList = 2048      │
    │  │    ├─ Math.init()      → twoToThe[0..15]      │
    │  │    ├─ Screen.init()    → screen = 16384       │
    │  │    ├─ Output.init()    → charMaps[0..126]     │
    │  │    └─ Keyboard.init()  → keyboard = 24576     │
    │  └──────────────────┬───────────────────────────┘
    │                     ▼
    │  ┌──────────────────────────────────────────────┐
    │  │ 4. Main.main()                                │
    │  │    使用者程式執行                              │
    │  └──────────────────┬───────────────────────────┘
    │                     ▼
    │  ┌──────────────────────────────────────────────┐
    │  │ 5. Sys.halt()                                 │
    │  │    while (true) { }   ← CPU 停在這裡          │
    │  └──────────────────────────────────────────────┘
    ▼
   停機
```

---

## 8.10 測試策略

`Sys` 是**整合測試的入口**。測試重點：

1. **最小可運行系統**：只實作 `Sys.init` + `Sys.halt`，`Main.main` 印一個字，確認能開機、能停機。
2. **初始化順序**：故意把 `Memory.init` 移到最後，確認會出現 `ERR6`（證明依賴關係）。
3. **`wait` 粗略計時**：呼叫 `wait(1000)`，用手錶感覺是否接近 1 秒（不會精確）。
4. **`error` 輸出**：呼叫 `Sys.error(42)`，確認畫面顯示 `ERR42` 且停機。
5. **`halt` 不會返回**：在 `Main.main` 返回後，確認程式沒有繼續執行（畫面靜止）。

> ⚠️ **測試陷阱**：在 CPU Emulator 中，`Sys.halt` 的 `while(true)` 會讓模擬器「看起來當掉」（PC 一直跳）。這**不是** bug，而是正常的停機行為。若你要確認程式真的結束，請看 PC 是否停在 `Sys.halt` 的範圍內，而不是看模擬器是否關閉。

---

## 8.11 本章小結

1. **Bootstrapping 四層契約**：Hardware（ROM[0]）→ VM（SP=256, call Sys.init）→ OS（初始化 + Main）→ Jack（Main.main）。
2. **`SP = 256`** 是 VM 契約，由 bootstrap 設定，不是 `Sys.init` 的工作。
3. **初始化順序不可亂**：`Memory → Math → Screen → Output → Keyboard → Main`，因為每個 `init` 都依賴前面的服務。
4. **`Sys.init` 不能 return**：必須在 `Main.main` 後呼叫 `halt()`，否則會執行到未定義的 ROM。
5. **`halt()` 用 `while (true)`**，不是 `return`、不是 `while (false)`。
6. **`wait(duration)` 是硬體相依的空迴圈**，不保證精確毫秒。
7. **`error(code)`** 印出 `ERR<code>` 後停機；但若初始化早期失敗，它本身可能也失效。

> 下一章，我們進入實戰——如何用「各個擊破」的策略，一次只實作一個類別，並用 VM Emulator 與 CPU Emulator 雙重驗證。

---

[⬅ 上一章：String / Array](ch07_string_array.md) ｜ [回到目錄](../README.md) ｜ [下一章：Project 12 實戰 ➡](ch09_project_guide.md)

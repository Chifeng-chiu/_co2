# 第 6 章：`Keyboard` — 硬體輪詢與互動輸入

> 「鍵盤不是一個『事件串流』，而是**一個 16-bit 的記憶體格子**。你按下鍵，硬體把字元碼寫進去；你放開，它歸零。」
> —— 本章核心觀察

---

## 6.1 記憶體映射 I/O：一個 word 的鍵盤

### 6.1.1 硬體契約

Hack 的鍵盤不是中斷驅動（interrupt-driven）的裝置，而是**記憶體映射 I/O（Memory-Mapped I/O）**：

```
   鍵盤硬體                           CPU / RAM
   ┌──────────┐                    ┌──────────────────┐
   │  按鍵矩陣  │ ── 按下時寫入 ──▶ │ RAM[24576]       │
   │  (keypad) │                    │  = 字元碼 (32–)   │
   └──────────┘ ◀── 放開時清零 ──  │  = 0（無按鍵）    │
                                   └──────────────────┘
```

- **按下**某鍵：硬體把該鍵的 **ASCII / Hack 字元碼**寫入 `RAM[24576]`。
- **放開**：硬體把 `RAM[24576]` 設回 `0`。
- **同時按多鍵**：只有「最後按下的那個」會被記錄（沒有佇列、沒有組合鍵）。
- **沒有修飾鍵**：Shift、Ctrl、Alt 不存在。大寫字母要靠 Caps Lock 或硬體映射。

```
   RAM[24576] 的行為
   ┌─────────────────────────────────────────────┐
   │  時間 ──────────────────────────────────▶   │
   │                                             │
   │  按 'A'   按住   放開   按 'B'   放開        │
   │   ┌──┐   ┌──┐   ┌──┐   ┌──┐   ┌──┐         │
   │   │65│   │65│   │ 0│   │66│   │ 0│         │
   │   └──┘   └──┘   └──┘   └──┘   └──┘         │
   │                                             │
   │  注意：按住不放時，值一直是 65（不會自動重複）│
   └─────────────────────────────────────────────┘
```

### 6.1.2 為何用「輪詢（Polling）」而不是「中斷」？

| 面向 | 輪詢（Hack） | 中斷（現代 OS） |
|---|---|---|
| 機制 | CPU 主動讀 `RAM[24576]` | 硬體發 IRQ，CPU 跳 ISR |
| CPU 使用率 | 等待時 **100% 忙等** | 等待時可休眠 |
| 即時性 | 取決於輪詢頻率 | 硬體保證 |
| 實作複雜度 | 極簡（一個 `peek`） | 需 IDT、ISR、context switch |
| 適用場景 | 單一程式、玩具 OS | 多工、多裝置 |

Hack 沒有中斷向量表、沒有計時器、沒有特權模式，所以**只能用輪詢**。這也意味著：當 `Keyboard.readChar()` 在等待按鍵時，整個 CPU 都在那個 `while` 迴圈裡空轉，其他事都做不了。

> ⚠️ **教材勘誤／常見誤解**：`RAM[24576]` 不是「鍵盤緩衝區」，它只有**一個 word**。如果你按鍵按得太快（在 `readChar` 讀取之前就放開），那個字元就會**永久遺失**。這和現代 OS 的鍵盤佇列（keyboard buffer）完全不同。

---

## 6.2 `Keyboard` 類別的完整 API

```
class Keyboard {
    function void init()
    function char keyPressed()
    function char readChar()
    function String readLine(String message)
    function int readInt(String message)
}
```

| 函式 | 功能 | 阻塞？ | 複雜度 |
|---|---|---|---|
| `init()` | 設定 `keyboard = 24576` | 否 | $O(1)$ |
| `keyPressed()` | 回傳目前按鍵碼（無則 0） | 否 | $O(1)$ |
| `readChar()` | 等待並讀取一個字元 | **是** | 取決於使用者 |
| `readLine(msg)` | 讀一整行（Enter 結束） | **是** | $O(n)$ |
| `readInt(msg)` | 讀一整數（含負號） | **是** | $O(n)$ |

**四層依賴關係**：

```
   readInt(message)
      │  解析字串 → 整數
      ▼
   readLine(message)
      │  迴圈讀字元、處理 newline / backspace
      ▼
   readChar()
      │  等待按下、等待放開、回顯
      ▼
   keyPressed()
      │  讀 RAM[24576]
      ▼
   Memory.peek(24576)
```

---

## 6.3 `init()` 與 `keyPressed()`

```
class Keyboard {
    static Array keyboard;

    function void init() {
        let keyboard = 24576;      // 鍵盤映射位址
        return;
    }

    function char keyPressed() {
        return keyboard[0];        // 等價於 Memory.peek(24576)
    }
}
```

`keyboard = 24576` 讓 `keyboard[0]` 直接映射到 `RAM[24576]`。這和第 3 章的 `ram = 0`、第 4 章的 `screen = 16384` 是同一招。

> 💡 **為何回傳 `char` 而不是 `int`？** Jack 的 `char` 只是 `int` 的別名（16-bit），回傳 `char` 只是為了語意清晰。你可以把它當成 `int` 來比較、加減。

---

## 6.4 `readChar()`：等待、去彈跳、回顯

### 6.4.1 狀態機

```
                    ┌─────────────────┐
                    │  顯示游標        │
                    │  (底線 '_')      │
                    └────────┬────────┘
                             │
                             ▼
              ┌──────────────────────────┐
              │ 輪詢 keyPressed()         │
              │ c = 0 ?                  │
              └──────┬────────────┬──────┘
                     │ 是          │ 否（按下了）
                     └──────┐      ▼
                            │  ┌─────────────────┐
                            │  │ 記錄字元碼 c     │
                            │  └────────┬────────┘
                            │           ▼
                            │  ┌──────────────────────────┐
                            │  │ 等待放開：keyPressed()=0? │
                            │  └──────┬────────────┬──────┘
                            │         │ 否          │ 是
                            │         └──────┐      ▼
                            │                │  ┌──────────────┐
                            └────────────────┼─▶│ 擦除游標      │
                                             │  └──────┬───────┘
                                             │         ▼
                                             │  ┌──────────────┐
                                             │  │ 回顯 c（若可印）│
                                             │  └──────┬───────┘
                                             │         ▼
                                             │      return c
```

### 6.4.2 實作

```
function char readChar() {
    var char c;

    // 1) 顯示游標（用底線 '_' 模擬）
    do Output.printChar(95);          // 95 = '_'

    // 2) 等待按下
    let c = 0;
    while (c = 0) {
        let c = Keyboard.keyPressed();
    }

    // 3) 等待放開（消除連發）
    while (~(Keyboard.keyPressed() = 0)) {
        // busy wait
    }

    // 4) 擦除游標
    do Output.backSpace();

    // 5) 回顯（只回顯可列印字元）
    if ((c >= 32) & (c <= 126)) {
        do Output.printChar(c);
    }

    return c;
}
```

### 6.4.3 為何要「等待放開」？

因為 `RAM[24576]` 在按住期間**不會歸零**。如果你只等「按下」就返回，下一次呼叫 `readChar` 會立刻看到同一個字元，造成**連發（key repeat）**：

```
   沒有等待放開：
   readChar() → 讀到 'A' → 返回
   readChar() → RAM[24576] 仍是 'A' → 立刻返回 'A'
   readChar() → 仍是 'A' → 立刻返回 'A'
   ...（直到你放開，可能已經印出 10 個 'A'）

   有等待放開：
   readChar() → 讀到 'A' → 等 RAM[24576]=0 → 返回
   readChar() → 等你按下一個鍵
```

> ⚠️ **副作用**：等待放開的代價是「**無法偵測長按**」。如果你要做「按住方向鍵連續移動」的遊戲，不能直接用 `readChar`，而要自己寫一個「不等待放開」的輪詢迴圈，並用計時器控制重複頻率。`Pong` 的鍵盤控制就是這樣做的。

### 6.4.4 游標的模擬

Hack 的 `Output` 沒有「閃爍游標」的概念。這裡用底線 `_`（ASCII 95）當作游標：

1. `printChar(95)` 在目前位置畫一條底線，並把游標推進一格。
2. 等待按鍵。
3. `backSpace()` 把游標退回並擦掉底線。
4. `printChar(c)` 印出真正的字元。

視覺效果像是「游標閃了一下，然後變成你按的字」。這不是真正的閃爍，但足以提供「系統正在等待輸入」的回饋。

```
   時間 ──────────────────────────────────────▶

   printChar('_')   backSpace()   printChar('A')
   ┌──┐             ┌──┐          ┌──┐
   │_ │    等待      │  │          │A │
   └──┘             └──┘          └──┘
   col k            col k         col k
```

> ⚠️ **實作陷阱**：若你按的是 `newline`（128），步驟 5 不會回顯，但 `readLine` 會負責呼叫 `println()`。若你按的是 `backspace`（129），`readChar` 不會回顯，`readLine` 會負責擦除上一個字。**不要在 `readChar` 裡處理 `backspace`**，否則會變成「退兩格」。

---

## 6.5 `readLine(message)`：一整行的輸入

### 6.5.1 演算法

```
function String readLine(String message) {
    var String s;
    var char c;

    // 1) 印出提示訊息
    do Output.printString(message);

    // 2) 建立空字串（最大長度 80）
    let s = String.new(80);

    // 3) 讀第一個字元
    let c = Keyboard.readChar();

    // 4) 直到按下 Enter（128）
    while (~(c = 128)) {
        if (c = 129) {
            // backspace：刪掉最後一個字
            if (s.length() > 0) {
                do s.eraseLastChar();
                do Output.backSpace();
            }
        } else {
            // 一般字元：附加到字串（已由 readChar 回顯）
            if (s.length() < 80) {
                do s.appendChar(c);
            }
        }
        let c = Keyboard.readChar();
    }

    // 5) 換行
    do Output.println();
    return s;
}
```

### 6.5.2 狀態機

```
   ┌──────────────┐
   │ printString  │
   │ (message)    │
   └──────┬───────┘
          ▼
   ┌──────────────┐
   │ s = new(80)  │
   └──────┬───────┘
          ▼
   ┌──────────────┐        c = 128
   │ readChar()   │──────────────────────▶ println() → return s
   └──────┬───────┘
          │ c ≠ 128
          ▼
   ┌──────────────┐  c = 129   ┌─────────────────────┐
   │ c = 129 ?    │───────────▶│ length > 0 ?        │
   └──────┬───────┘            │  eraseLastChar()    │
          │ 否                  │  Output.backSpace() │
          ▼                     └──────────┬──────────┘
   ┌──────────────┐                        │
   │ appendChar(c)│◀───────────────────────┘
   └──────┬───────┘
          ▼
   ┌──────────────┐
   │ readChar()   │──┐
   └──────────────┘  │
          ▲          │
          └──────────┘
```

### 6.5.3 為何 backspace 要「同步」處理？

`readLine` 的 backspace 涉及**兩個狀態**：

1. **字串內容**：`s.eraseLastChar()` 把最後一個字元移除。
2. **螢幕畫面**：`Output.backSpace()` 把游標退回並擦掉那個字。

**兩者必須同步**，否則會出現：

```
   只做 eraseLastChar，不做 Output.backSpace：
   螢幕： "AB"      ← 畫面還留著 B
   字串： "A"       ← 但資料只剩 A
   → 使用者以為輸入了 "AB"，程式卻收到 "A"

   只做 Output.backSpace，不做 eraseLastChar：
   螢幕： "A"       ← 畫面擦掉了 B
   字串： "AB"      ← 但資料還有 B
   → 使用者以為輸入了 "A"，程式卻收到 "AB"
```

> ⚠️ **實作陷阱**：`eraseLastChar()` 在字串為空時會發生什麼？官方 `String.eraseLastChar` 通常**不做防呆**，直接 `length--`。若 `length = 0`，會變成 `-1`，之後 `charAt` 讀到垃圾。**必須先檢查 `s.length() > 0`**，這也是 `readLine` 的關鍵防呆。

### 6.5.4 最大長度 80 的選擇

`String.new(80)` 配置 80 個字元的空間。為何是 80？

- 終端機寬度是 64 個字元，80 略大於一行，足以容納「超過一行但不算太長」的輸入。
- 若使用者輸入超過 80 個字元，`appendChar` 會失敗（或覆寫），所以我們加 `if (s.length() < 80)` 防呆。
- 80 是傳統終端機的標準寬度（IBM PC 的 80 欄），也是一個「夠用又不浪費」的數字。

---

## 6.6 `readInt(message)`：字串 → 整數

### 6.6.1 實作（直接解析）

```
function int readInt(String message) {
    var String s;
    var int i, n, sign, digit;
    var boolean done;

    // 1) 讀一整行
    let s = Keyboard.readLine(message);

    // 2) 處理負號（用巢狀 if 避免 Jack 的 & 非短路求值）
    let i = 0;
    let sign = 1;
    if (s.length() > 0) {
        if (s.charAt(0) = 45) {                    // 45 = '-'
            let sign = -1;
            let i = 1;
        }
    }

    // 3) 逐位解析，遇到非數字就停止
    let n = 0;
    let done = false;
    while ((i < s.length()) & (~done)) {
        let digit = s.charAt(i) - 48;              // '0' = 48
        if ((digit < 0) | (digit > 9)) {
            let done = true;                       // 非數字 → 停止
        } else {
            let n = n * 10 + digit;
            let i = i + 1;
        }
    }
    return sign * n;
}
```

### 6.6.2 解析追蹤：`"-123abc"`

| 步驟 | i | 字元 | digit | 動作 | n |
|---|---|---|---|---|---|
| 初始化 | 0 | `-` | — | sign=-1, i=1 | 0 |
| 1 | 1 | `1` | 1 | n=0*10+1 | 1 |
| 2 | 2 | `2` | 2 | n=1*10+2 | 12 |
| 3 | 3 | `3` | 3 | n=12*10+3 | 123 |
| 4 | 4 | `a` | 49 | 非數字 → done | 123 |
| 結果 | | | | `-123` | |

「讀到第一個非數字就停」是 C 的 `atoi` 行為。這意味著 `"12x34"` 會被解析成 `12`，而不是錯誤。若你要更嚴格的驗證，必須額外檢查「是否所有字元都是數字」。

### 6.6.3 溢位問題

`n = n * 10 + digit` 在 16-bit 有號整數下會溢位。例如輸入 `"40000"`：

$$
40000 \bmod 65536 = 40000 \quad(\text{但超過 } 32767)
$$

若解讀為有號，會變成 `40000 - 65536 = -25536`。**這是 Hack 的先天限制**：`readInt` 只能正確解析 $-32768 \sim 32767$ 的整數。若你需要更大的數，必須用 `Array` 自訂大數型別。

> ⚠️ **邊界案例**：`"-32768"` 是合法的，因為 `sign = -1`、`n = 32768`（在無號解讀下是 32768，但有號是 -32768），最後 `sign * n` 的結果仍是 `-32768`（二補數乘法）。但 `"32768"` 會變成 `-32768`，這是溢位，不是正確的 32768。

### 6.6.4 另一種寫法：委派給 `String.intValue()`

若 `String` 類別已實作 `intValue()`，`readInt` 可以簡化成：

```
function int readInt(String message) {
    var String s;
    let s = Keyboard.readLine(message);
    return s.intValue();
}
```

兩者語意相同（都向零截斷、都遇到非數字停止）。直接解析的版本適合「`String` 還沒實作」的階段（見第 9 章的「各個擊破」策略）。

---

## 6.7 測試策略

`Keyboard` 屬於**互動組**，無法用 `.cmp` 自動比對（除非你模擬按鍵）。測試重點：

1. **`keyPressed` 基本讀取**：按下 `A`，確認回傳 65；放開，確認回傳 0。
2. **`readChar` 去彈跳**：按住 `A` 不放，確認只回顯一個 `A`。
3. **`readLine` 正常輸入**：輸入 `"hello"` + Enter，確認回傳 `"hello"` 且畫面換行。
4. **`readLine` backspace**：輸入 `"abc"`、退格兩次、輸入 `"d"` + Enter，確認回傳 `"ad"`。
5. **`readLine` 空字串**：直接按 Enter，確認回傳長度 0 的字串（不是 crash）。
6. **`readInt` 負數**：輸入 `"-42"`，確認回傳 `-42`。
7. **`readInt` 非數字**：輸入 `"12abc"`，確認回傳 `12`。

> ⚠️ **測試陷阱**：在 CPU Emulator 中，鍵盤輸入需要**先點擊螢幕讓它取得焦點**，否則按鍵不會寫入 `RAM[24576]`。另外，Emulator 的鍵盤映射可能與實體鍵盤不同（例如方向鍵的碼），請查閱 `Keyboard.tst` 或官方文件。

---

## 6.8 本章小結

1. Hack 鍵盤是**記憶體映射 I/O**：`RAM[24576]` 存目前按鍵碼，放開歸零。
2. 它是**單一 word**，沒有佇列、沒有中斷、沒有修飾鍵；按太快會遺失字元。
3. `keyPressed()` 就是 `Memory.peek(24576)`，用 `keyboard = 24576` 的陣列技巧。
4. `readChar()` 四步驟：**顯示游標 → 等待按下 → 等待放開 → 擦除游標並回顯**。
5. 「等待放開」是消除連發的關鍵，但也讓你無法偵測長按。
6. `readLine()` 必須**同步**處理 `eraseLastChar()` 與 `Output.backSpace()`，且要先檢查 `length > 0`。
7. `readInt()` 用 `sign` 處理負號，遇到非數字停止；受限於 16-bit，只能正確解析 $-32768 \sim 32767$。

> 下一章，我們把「字串」與「陣列」這兩個抽象資料型別（ADT）拆開來看——特別是 `Array.new` 為何**必須是 `function` 而不是 `constructor`**，這是 Jack 語言最精妙的陷阱之一。

---

[⬅ 上一章：Output](ch05_output.md) ｜ [回到目錄](../README.md) ｜ [下一章：String / Array ➡](ch07_string_array.md)

# 第 7 章：`String` 與 `Array` — 抽象資料型別與型別轉換

> 「Jack 沒有 `String` 這個型別，只有『一個指向 `Array` 的變數，加上我們約定好的操作方法』。」
> —— 本章核心觀察

---

## 7.1 抽象資料型別（ADT）的本質

在 Jack 中，`String` 與 `Array` 都是**抽象資料型別（Abstract Data Type, ADT）**：它們不是語言內建的型別，而是用 `class` 包裝起來的「資料 + 操作」。

| ADT | 內部資料 | 對外操作 |
|---|---|---|
| `String` | `buffer`（Array）、`maxLength`、`length` | `charAt`、`setCharAt`、`appendChar`、`eraseLastChar`、`intValue`、`setInt` |
| `Array` | 無（就是一塊連續記憶體） | `new`、`dispose`、`arr[i]`（語言語法） |

**關鍵洞見**：Jack 的 `String` **不是以 `\0` 結尾**的 C 字串，而是「**長度 + 容量 + 緩衝區**」的三件套。這讓 `length()` 是 $O(1)$，但也意味著你必須自己維護長度，不能依賴結尾哨兵。

---

## 7.2 `String` 類別的完整 API

```
class String {
    // ---- 建構與釋放 ----
    constructor String new(int maxLength)
    method void dispose()

    // ---- 查詢 ----
    method int  length()
    method char charAt(int j)

    // ---- 修改 ----
    method void setCharAt(int j, char c)
    method String appendChar(char c)
    method void eraseLastChar()

    // ---- 型別轉換 ----
    method int  intValue()
    method void setInt(int j)

    // ---- 靜態常數 ----
    function char newLine()
    function char backSpace()
    function char doubleQuote()
}
```

---

## 7.3 `String` 的記憶體佈局

### 7.3.1 物件與緩衝區是兩塊獨立的記憶體

```
   String 物件（3 words）              buffer 陣列（maxLength words）
   ┌──────────────┐                  ┌────┬────┬────┬─────┬────┐
   │ buffer    ───┼─────────────────▶│'H' │'e' │'l' │'l'  │'o' │ ...
   ├──────────────┤                  └────┴────┴────┴─────┴────┘
   │ maxLength=80 │                   index 0  1  2  3  4
   ├──────────────┤
   │ length=5     │                  （未使用的格子可能是垃圾值，
   └──────────────┘                    但 length=5 保證只讀前 5 個）
        ↑
      this
```

- `buffer`：指向 `Array.new(maxLength)` 的回傳值（一塊連續記憶體）。
- `maxLength`：**容量**，建立後不變。
- `length`：**目前長度**，隨著 `appendChar` / `eraseLastChar` 增減。

**為何要分 `maxLength` 與 `length`？**

| 概念 | 意義 | 類比 |
|---|---|---|
| `maxLength` | 最多能裝幾個字元（容量） | 陣列的 `length` |
| `length` | 目前裝了幾個字元（內容長度） | C 字串的 `strlen()` |

如果只有 `maxLength`，你就無法區分「容量 80 的空字串」與「容量 80 的 80 字元字串」。

> ⚠️ **常見錯誤**：把 `maxLength` 當成 `length()` 回傳。`String.new(80)` 的 `length()` 是 **0**，不是 80。`maxLength` 只用於 `appendChar` 的邊界檢查。

### 7.3.2 `String.new`：建構子

```
class String {
    field Array buffer;
    field int maxLength;
    field int length;

    constructor String new(int maxLen) {
        let buffer = Array.new(maxLen);      // 配置緩衝區
        let maxLength = maxLen;              // 記錄容量（field 與參數不同名，避免遮蔽）
        let length = 0;                      // 目前長度為 0
        return this;
    }
}
```

`constructor` 的語意：

1. 編譯器自動呼叫 `Memory.alloc(3)`（因為 `String` 有 3 個 field），配置物件本身。
2. 把 `this` 指向這塊記憶體。
3. 執行建構子本體。
4. `return this` 回傳物件指標。

所以一個 `String.new(80)` 實際上配置了**兩塊**記憶體：

```
   Memory.alloc(3)   → String 物件（3 words）
   Array.new(80)     → buffer（80 words）
   ─────────────────────────────────────────
   總共 83 words（外加兩塊各自的 2-word header）
```

### 7.3.3 `dispose`：釋放兩塊記憶體

```
method void dispose() {
    do buffer.dispose();        // 先釋放緩衝區
    do Memory.deAlloc(this);    // 再釋放物件本身
    return;
}
```

**順序很重要**：必須先釋放 `buffer`，再釋放 `this`。因為 `this` 被回收後，`buffer` 這個欄位就讀不到了（雖然記憶體內容還在，但語意上已失效）。

> ⚠️ **實作陷阱**：`dispose` 不會把 `buffer` 設為 0，也不會防止「重複 dispose（double free）」。若你對同一個 `String` 呼叫兩次 `dispose`，`Memory.deAlloc` 會把同一塊記憶體插入 free list 兩次，造成**free list 成環**——之後的 `alloc` 可能回傳重疊的區塊，導致資料莫名被覆寫。這是 Hack OS 沒有 GC 的代價。

---

## 7.4 基本操作

### 7.4.1 `length()` 與 `charAt(j)`

```
method int length() {
    return length;
}

method char charAt(int j) {
    return buffer[j];
}
```

`length()` 是 $O(1)$（直接回傳欄位）。`charAt` 也是 $O(1)$（陣列索引）。

> ⚠️ **沒有邊界檢查**：`charAt(100)` 會直接讀 `buffer[100]`，即使 `length` 只有 5。這會讀到緩衝區外的垃圾值（或別的物件）。使用前請自行確認 `0 ≤ j < length()`。

### 7.4.2 `setCharAt(j, c)`

```
method void setCharAt(int j, char c) {
    let buffer[j] = c;
    return;
}
```

同樣沒有邊界檢查。若 `j >= maxLength`，會寫到緩衝區外，可能覆寫其他物件的標頭或資料——**這是 Hack OS 最危險的未定義行為之一**。

### 7.4.3 `appendChar(c)`

```
method String appendChar(char c) {
    if (length < maxLength) {
        let buffer[length] = c;
        let length = length + 1;
    }
    return this;
}
```

- 若還有空間，寫入並遞增 `length`。
- 若已滿，**安靜地忽略**（不 crash、不報錯）。
- 回傳 `this`，方便取用；但 **Jack 不支援「對回傳值再呼叫方法」的鏈式語法**，所以不能寫 `s.appendChar('A').appendChar('B')`，必須分成兩行：

```
do s.appendChar(65);
do s.appendChar(66);
```

```
   appendChar('C') 前：        appendChar('C') 後：
   ┌───┬───┬───┬───┐          ┌───┬───┬───┬───┐
   │ A │ B │   │   │          │ A │ B │ C │   │
   └───┴───┴───┴───┘          └───┴───┴───┴───┘
   length=2                    length=3
```

> 💡 **為何不報錯？** Jack 沒有例外機制（exception），也沒有回傳錯誤碼的慣例。`appendChar` 選擇「安靜失敗」，因為在終端機輸入的場景中，超過最大長度通常不是致命錯誤，忽略即可。但這也意味著**你永遠不會知道字串被截斷了**。

### 7.4.4 `eraseLastChar()`

```
method void eraseLastChar() {
    if (length > 0) {
        let length = length - 1;
    }
    return;
}
```

**注意**：這裡**沒有清除 `buffer[length]` 的內容**，只是把 `length` 減一。被「刪除」的字元仍然留在記憶體裡，只是不再被視為字串的一部分。

```
   eraseLastChar() 前：        eraseLastChar() 後：
   ┌───┬───┬───┬───┐          ┌───┬───┬───┬───┐
   │ A │ B │ C │   │          │ A │ B │ C │   │  ← 'C' 還在，但 length=2
   └───┴───┴───┴───┘          └───┴───┴───┴───┘
   length=3                    length=2
                               ↑
                          buffer[2] 仍是 'C'（幽靈字元）
```

> ⚠️ **實作陷阱**：`eraseLastChar` 的防呆 `if (length > 0)` **不是官方標準實作**。官方版本可能直接 `let length = length - 1;`，若對空字串呼叫，`length` 會變成 `-1`，之後 `charAt` 或 `intValue` 會讀到負索引（在 Jack 中會變成超大正數），導致崩潰。**強烈建議加上這個防呆**。

---

## 7.5 靜態常數：`newLine()`、`backSpace()`、`doubleQuote()`

```
function char newLine() {
    return 128;
}

function char backSpace() {
    return 129;
}

function char doubleQuote() {
    return 34;
}
```

| 函式 | 回傳 | 用途 |
|---|---|---|
| `newLine()` | 128 | 換行控制碼（`Output.printChar` 會攔截） |
| `backSpace()` | 129 | 退格控制碼 |
| `doubleQuote()` | 34 (`"`) | 因為 Jack 字串常數用雙引號包住，若字串內容需要雙引號，必須用這個函式產生 |

**為何需要 `doubleQuote()`？** Jack 沒有跳脫字元（escape sequence）。你不能寫 `"He said \"hi\""`，因為 `\"` 不是合法的跳脫。所以要把雙引號放進字串，只能：

```
do s.appendChar(String.doubleQuote());
```

這是 Jack 語言的一個小缺陷，也是 `String.doubleQuote()` 存在的唯一理由。

---

## 7.6 字串 → 整數：`intValue()`

### 7.6.1 實作

```
method int intValue() {
    var int i, value, sign, digit;
    var boolean done;

    let i = 0;
    let value = 0;
    let sign = 1;

    // 1) 處理負號（用巢狀 if 避免 Jack 的 & 非短路求值）
    if (length > 0) {
        if (buffer[0] = 45) {                // 45 = '-'
            let sign = -1;
            let i = 1;
        }
    }

    // 2) 逐位解析
    let done = false;
    while ((i < length) & (~done)) {
        let digit = buffer[i] - 48;          // '0' = 48
        if ((digit < 0) | (digit > 9)) {
            let done = true;                 // 非數字 → 停止
        } else {
            let value = value * 10 + digit;
            let i = i + 1;
        }
    }

    return sign * value;
}
```

### 7.6.2 為何「遇到非數字就停」？

這是 `atoi` 的傳統行為：

| 輸入 | `intValue()` |
|---|---|
| `"123"` | 123 |
| `"-45"` | -45 |
| `"12abc"` | 12 |
| `"abc"` | 0 |
| `""` | 0 |
| `"-"` | 0 |
| `" 42"` | 0（空格不是數字，立刻停） |

**注意 `" 42"` 的結果是 0**，不是 42。因為 `buffer[0]` 是空格（32），`digit = 32 - 48 = -16`，非數字 → 立刻停止，`value` 保持 0。若你要允許前導空白，必須先跳過空白。

### 7.6.3 溢位

`value = value * 10 + digit` 在 16-bit 有號整數下會溢位。例如 `"40000"`：

$$
40000 \bmod 65536 = 40000 \equiv -25536 \pmod{2^{16}}
$$

所以 `intValue()` 對 `"40000"` 回傳 `-25536`。這是 Hack 的先天限制，不是 bug。

---

## 7.7 整數 → 字串：`setInt(j)` 的遞迴之美

### 7.7.1 遞迴想法

要把整數 `123` 轉成字串 `"123"`，最直覺的是「不斷除以 10，取餘數」。但 Jack 的 `Math.divide` 是整數除法（向零截斷），所以：

$$
123 \div 10 = 12, \qquad 123 - 12 \times 10 = 3
$$

我們可以先遞迴處理 `12`（得到 `"12"`），再補上 `3`（得到 `"123"`）。這就是**遞迴版 int2String**：

```
method void setInt(int j) {
    var int q, r;

    if (j < 0) {
        // 負數：先印 '-', 再處理正數部分
        do appendChar(45);
        do setInt(-j);
    } else {
        if (j < 10) {
            // 基底：個位數
            do appendChar(j + 48);
        } else {
            // 遞迴：先處理高位，再處理個位
            let q = j / 10;
            let r = j - q * 10;
            do setInt(q);
            do appendChar(r + 48);
        }
    }
    return;
}
```

> ⚠️ **實作陷阱**：`setInt` 是**附加（append）**到目前字串尾端，不會先清空。若你對一個已有內容的 `String` 呼叫 `setInt`，結果會是「舊內容 + 新數字」。`Output.printInt` 每次都 `String.new(6)` 建立空字串，所以沒問題；但如果你重複使用同一個 `String`，必須先自己想辦法把 `length` 歸零（例如 `eraseLastChar` 迴圈，或重新 `new`）。

### 7.7.2 執行追蹤：`setInt(123)`

```
setInt(123)
│  j >= 10
│  q = 12, r = 3
│  setInt(12)
│  │  j >= 10
│  │  q = 1, r = 2
│  │  setInt(1)
│  │  │  j < 10 → appendChar('1')
│  │  appendChar('2')
│  appendChar('3')
└─ 結果："123"
```

```
   遞迴深度 = 數字的位數
   123 → 12 → 1
    ↑     ↑    ↑
  第3層  第2層 第1層（基底）
```

### 7.7.3 為何先遞迴、再 append？

因為我們要**由高位到低位**輸出。若先 append 再遞迴，會變成 `"321"`（低位先出）。遞迴的作用是「**把高位留到最後才 append**」：

```
   呼叫順序：setInt(123) → setInt(12) → setInt(1)
   返回順序：setInt(1) → setInt(12) → setInt(123)
   每次返回時 append 一個數字：
             '1'        '2'         '3'
   結果：      "1"   →    "12"   →   "123"
```

### 7.7.4 【避雷】`-32768` 的無窮遞迴

考慮 `setInt(-32768)`：

```
j = -32768 < 0
→ appendChar('-')
→ setInt(-(-32768))
→ setInt(-32768)        ← 又回到原點！
→ 無窮遞迴 → stack overflow
```

因為在 16-bit 二補數中，`-(-32768) = -32768`（正數 32768 無法表示）。這是二補數的**不對稱性**。

**修正方案**：特殊處理 `-32768`：

```
method void setInt(int j) {
    var int q, r;

    if (j = -32768) {
        // 直接輸出 "-32768"，避開 -j 的溢位
        do appendChar(45);   // '-'
        do appendChar(51);   // '3'
        do appendChar(50);   // '2'
        do appendChar(55);   // '7'
        do appendChar(54);   // '6'
        do appendChar(56);   // '8'
    } else {
        if (j < 0) {
            do appendChar(45);
            do setInt(-j);
        } else {
            if (j < 10) {
                do appendChar(j + 48);
            } else {
                let q = j / 10;
                let r = j - q * 10;
                do setInt(q);
                do appendChar(r + 48);
            }
        }
    }
    return;
}
```

> ⚠️ **教材勘誤／實作陷阱**：官方 `String.jack` 的 `setInt` 通常**沒有**處理 `-32768`。在測試 `Output.printInt(-32768)` 時，會造成無窮遞迴、堆疊爆掉。這不是你的錯，而是課本範例的邊界漏洞。若你要交作業，建議加上這個防呆，並在報告中註明。

### 7.7.5 另一種寫法：迭代版

若你不喜歡遞迴（怕 stack overflow），也可以用迭代 + 反轉：

```
method void setInt(int j) {
    var int q, r, i, len;
    var Array tmp;

    if (j < 0) { do appendChar(45); let j = -j; }

    if (j = 0) {
        do appendChar(48);
    } else {
        let tmp = Array.new(6);
        let len = 0;
        while (j > 0) {
            let q = j / 10;
            let r = j - q * 10;
            let tmp[len] = r + 48;
            let len = len + 1;
            let j = q;
        }
        // 反向輸出
        let i = len - 1;
        while (i >= 0) {
            do appendChar(tmp[i]);
            let i = i - 1;
        }
        do tmp.dispose();
    }
    return;
}
```

迭代版的好處是**不會遞迴爆堆疊**，但需要額外配置一個暫存陣列，且要記得 `dispose`。

---

## 7.8 `Array` 類別：為何 `new` 必須是 `function`？

### 7.8.1 官方 API

```
class Array {
    function Array new(int size)
    method void dispose()
}
```

**注意：`new` 是 `function`，不是 `constructor`。** 這是本章最重要的觀念。

### 7.8.2 `constructor` 的隱藏行為

在 Jack 中，`constructor` 編譯後會**自動**做兩件事：

1. 呼叫 `Memory.alloc(n)`，其中 `n` 是該類別的 **field 數量**。
2. 把 `this` 指向這塊記憶體。

換句話說，`constructor` 的語意是「**配置一個物件，大小等於它的欄位總數**」。

對 `String` 來說，這很合理：`String` 有 3 個 field，所以 `Memory.alloc(3)`。

但對 `Array` 來說，這**完全不合理**：`Array` 沒有 field（它就是一個裸的記憶體區塊），若用 `constructor`，編譯器會：

```
Memory.alloc(0)     ← 配置 0 個 word（或 2-word header 的空區塊）
this = 該位址
```

然後你若要配置 `size` 個字，還得**額外**呼叫 `Memory.alloc(size)`。但 constructor 的 `return this` 會回傳那個「0-field 物件」，而不是你額外配置的區塊。

```
   若 Array.new 是 constructor：
   ┌─────────────────────────────────────────────┐
   │ 編譯器自動：Memory.alloc(0) → this           │
   │ 你的程式：Memory.alloc(size) → block         │
   │ return this;   ← 回傳的是 0-field 物件！      │
   └─────────────────────────────────────────────┘
   結果：arr 指向一個大小為 0 的區塊，arr[0] 就溢位了
```

### 7.8.3 正確寫法：`function` + 直接回傳 `Memory.alloc`

```
class Array {
    function Array new(int size) {
        if (size < 0) {
            do Sys.error(2);      // 負數大小：ERR2
        }
        return Memory.alloc(size); // 直接回傳一塊 size 字的記憶體
    }

    method void dispose() {
        do Memory.deAlloc(this);
        return;
    }
}
```

`function` **不會**自動配置物件，所以 `return Memory.alloc(size)` 回傳的就是那塊 `size` 字的區塊。編譯器不會插入任何額外的 `Memory.alloc`。

```
   正確的 function 版本：
   ┌─────────────────────────────────────────────┐
   │ 你的程式：Memory.alloc(size) → block         │
   │ return block;   ← 回傳真正的資料區           │
   └─────────────────────────────────────────────┘
   結果：arr 指向 size 字的區塊，arr[0..size-1] 合法
```

### 7.8.4 視覺化對比

```
   constructor 版本（錯誤）                  function 版本（正確）
   ┌──────────────────────┐                ┌──────────────────────┐
   │ 自動 alloc(0)         │                │                      │
   │ ┌────┬────┐          │                │  Memory.alloc(size)  │
   │ │next│size│ 0 words  │                │ ┌────┬────┬─────┐    │
   │ └────┴────┘          │                │ │next│size│ ... │    │
   │   ↑ this              │                │ └────┴────┴─────┘    │
   │                      │                │   ↑ 回傳資料區        │
   │ 額外 alloc(size)      │                │                      │
   │ ┌────┬────┬─────┐    │                │ arr[0..size-1] 合法   │
   │ │next│size│ ... │    │                │                      │
   │ └────┴────┴─────┘    │                └──────────────────────┘
   │   ↑ 但沒有回傳這個！   │
   └──────────────────────┘
```

### 7.8.5 `dispose()`：`this` 就是資料區起點

```
method void dispose() {
    do Memory.deAlloc(this);
    return;
}
```

當你呼叫 `arr.dispose()` 時，編譯器會：

1. 把 `arr` 的值（資料區起點）放進 `this`（pointer 0）。
2. 呼叫 `Array.dispose`。
3. `Memory.deAlloc(this)` 讀取 `this - 2` 的 header，把區塊接回 free list。

因為 `Array.new` 回傳的就是 `Memory.alloc(size)` 的資料區起點，所以 `this` 剛好是 `deAlloc` 期望的參數。**這是 `function` 與 `method` 完美搭配的設計**。

> ⚠️ **實作陷阱**：`dispose` 是 `method`，不是 `function`。因為它需要 `this`（被釋放的陣列）。若你寫成 `function void dispose(Array arr)`，呼叫時要傳參數，語意較差，且不符合 Jack 的 `arr.dispose()` 慣例。

---

## 7.9 `String` 與 `Array` 的關係圖

```
   ┌─────────────────────────────────────────────────────┐
   │  String 物件                                         │
   │  ┌──────────┬───────────┬────────┐                  │
   │  │ buffer ──┼──▶ Array  │ maxLen │  length            │
   │  └──────────┴───────────┴────────┘                  │
   │       │                                              │
   │       ▼                                              │
   │  ┌────┬────┬────┬────┬────┐                          │
   │  │ 'H'│ 'e'│ 'l'│ 'l'│ 'o'│  ← Array 的資料區         │
   │  └────┴────┴────┴────┴────┘                          │
   │   ↑                                                  │
   │  Memory.alloc(maxLength) 回傳的指標                   │
   └─────────────────────────────────────────────────────┘

   String.new(80)
     ├─ Memory.alloc(3)     → String 物件（buffer, maxLength, length）
     └─ Array.new(80)
          └─ Memory.alloc(80) → buffer 資料區

   String.dispose()
     ├─ buffer.dispose()
     │    └─ Memory.deAlloc(buffer)
     └─ Memory.deAlloc(this)
```

---

## 7.10 測試策略

`String` 與 `Array` 屬於**腳本自動比對組**（無互動、無畫面）。測試重點：

| 測試 | 期望 |
|---|---|
| `String.new(5).length()` | 0 |
| `appendChar('A')` 五次 | `length() = 5`、`charAt(0..4)` 正確 |
| 第六次 `appendChar` | 被忽略，`length()` 仍 5 |
| `eraseLastChar()` | `length()` 減一 |
| `intValue("123")` | 123 |
| `intValue("-45")` | -45 |
| `setInt(123)` | `"123"` |
| `setInt(-45)` | `"-45"` |
| `setInt(-32768)` | `"-32768"`（需特殊處理） |
| `Array.new(0)` | 不 crash |
| `Array.new(-1)` | 觸發 `ERR2` |

> ⚠️ **測試陷阱**：`String.new(0)` 會呼叫 `Array.new(0)`，再呼叫 `Memory.alloc(0)`。若你的 `Memory.alloc` 對 `size=0` 沒有防呆，可能回傳一個「大小為 0」的區塊，之後 `appendChar` 會立刻寫到區塊外。建議在 `appendChar` 檢查 `length < maxLength`（本節已做），並在 `Array.new` 對 `size < 0` 報錯。

---

## 7.11 本章小結

1. Jack 的 `String` 是「**buffer + maxLength + length**」三件套，**不是** `\0` 結尾的 C 字串。
2. `maxLength` 是容量（不變），`length()` 是目前長度（會變）。
3. `appendChar` 滿了會**安靜忽略**；`eraseLastChar` 只減 `length`，不清資料。
4. `intValue()` 遇到非數字停止；`setInt()` 用**遞迴**由高位到低位輸出。
5. **`-32768` 會讓 `setInt` 無窮遞迴**，必須特殊處理。
6. **`Array.new` 必須是 `function`**，因為 `constructor` 會自動 `Memory.alloc(field 數量)`，對「無 field 的 Array」而言是錯的。
7. `Array.dispose` 是 `method`，`Memory.deAlloc(this)` 的 `this` 正好是資料區起點。
8. `String.dispose` 要先釋放 `buffer`，再釋放 `this`。

> 下一章，我們把所有類別串起來——看 `Sys.init()` 如何依照嚴格的順序初始化整個 OS，以及 Hack 開機的四層契約。

---

[⬅ 上一章：Keyboard](ch06_keyboard.md) ｜ [回到目錄](../README.md) ｜ [下一章：Sys ➡](ch08_sys.md)

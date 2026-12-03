# 第 5 章：`Output` — 23×64 文字終端機與點陣字型

> 「字元不是字元，而是 **11×8 個像素的開關組合**；終端機不是終端機，而是一張**會換行的網格紙**。」
> —— 本章核心觀察

---

## 5.1 雙重螢幕抽象：像素網格 vs. 文字網格

`Screen` 給我們的是 512×256 的**像素座標系**；`Output` 則在其上疊了一層 **23 列 × 64 欄**的文字網格。

```
   像素座標系（Screen）
   (0,0)                                            (511,0)
     ┌──────────────────────────────────────────────────┐
     │                                                  │
     │   每個字元佔 8×11 像素                             │
     │   ┌──────┐                                       │
     │   │ A    │  ← 8 wide, 11 tall                    │
     │   └──────┘                                       │
     │                                                  │
     └──────────────────────────────────────────────────┘
   (0,255)                                       (511,255)

   文字座標系（Output）
   col=0   1   2                             63
   row=0 ┌───┬───┬───┬─────────────────────┬───┐
         │ A │ B │ C │       ...           │   │
   row=1 ├───┼───┼───┼─────────────────────┼───┤
         │   │   │   │                     │   │
         │   │   │   │                     │   │
   row=22├───┼───┼───┼─────────────────────┼───┤
         └───┴───┴───┴─────────────────────┴───┘
```

**換算關係**：

$$
\text{pixel}_x = \text{col} \times 8, \qquad
\text{pixel}_y = \text{row} \times 11
$$

- 64 欄 × 8 像素 = 512 像素（剛好填滿寬度）
- 23 列 × 11 像素 = 253 像素（剩下 3 像素留白）

**為何是 23 列而不是 256/11 ≈ 23.27？** 因為 23 是**向下取整**，寧可底部留 3 像素空白，也不要讓最後一列被切掉。

```
   256 = 23 × 11 + 3
         └─────┬─────┘ └┬┘
            23 列      3 像素留白
```

> ⚠️ **座標原點**：`Output` 的 `(0,0)` 是**左上角**，`row` 向下遞增、`col` 向右遞增。這和 `Screen` 一致，但和數學座標（y 向上）相反。在 `printChar` 計算 `y = row * 11` 時，不要加負號。

---

## 5.2 Hack 字元集：Unicode 的一個小子集

Hack 的 `char` 是 16-bit 整數，但 `Output` 只支援**一個固定的字元集**。這個字集大致對應 ASCII 可列印字元，加上一組**控制碼**：

| 範圍 | 字元 | 說明 |
|---|---|---|
| `32–126` | 空白、`!` 到 `~` | 可列印 ASCII（95 個字元） |
| `128` | `newLine` | 換行 |
| `129` | `backSpace` | 退格 |
| `130–133` | 方向鍵 | up / down / left / right（依實作順序） |
| `134` | `home` | 游標移到左上 |
| `135` | `end` | 游標移到行尾 |
| `136` | `pageUp` | 上一頁 |
| `137` | `pageDown` | 下一頁 |
| `138` | `insert` | 插入 |
| `139` | `delete` | 刪除 |
| `140` | `esc` | 逃脫 |
| `141–152` | `F1–F12` | 功能鍵 |

```
   ASCII 可列印區（32–126）
   32 33 34 35 ... 65 66 67 ... 97 98 99 ... 126
   SP  !  "  #     A  B  C     a  b  c      ~

   控制碼（128–152）
   128      129       130 131 132 133   134  135  136  137  138  139  140   141..152
   newline  backspace  ↑   ↓   ←   →    home end  pgup pgdn ins  del  esc   F1..F12
```

> 💡 **為何從 128 開始？** 因為 0–127 剛好是 ASCII 的範圍，128 以上在標準 ASCII 中是「擴充字元」，Hack 把它們重新定義為控制碼。這樣 `Output.printChar(128)` 就等於「換行」，不需要額外的 `println` 旗標。

> ⚠️ **教材勘誤／實作差異**：不同版本的 `Output.jack` 對方向鍵的**順序**可能不同（有些是 left/right/up/down，有些是 up/down/left/right）。官方投影片只給出「130–133 是方向鍵」，沒有強制順序。**測試時請以你使用的 `Keyboard.jack` 與 `Output.jack` 為準**，不要假設固定順序。

---

## 5.3 Hack Font：11×8 字框的設計

### 5.3.1 字框規格

每個字元固定佔 **8 像素寬 × 11 像素高**，但**實際筆畫只佔左上角的 6×9**，其餘是留白：

```
   ┌────────────────┐  ← 8 columns
   │██████          │  row 0
   │█    █          │  row 1
   │█    █          │  row 2
   │██████          │  row 3
   │█    █          │  row 4
   │█    █          │  row 5
   │█    █          │  row 6
   │                │  row 7
   │                │  row 8
   │                │  row 9   ← 下伸筆畫（g, j, p, q, y）
   │                │  row 10  ← 底部字距
   └────────────────┘
    ↑    ↑
   6 px  2 px 右側留白（字距）
```

- **右側 2 行（columns 6–7）空白**：作為相鄰字元之間的間距。
- **底部 1 列（row 10）空白**：作為行與行之間的垂直間距。
- **row 9**：保留給**下伸筆畫**（descender），例如 `g`、`j`、`p`、`q`、`y` 的尾巴，以及 `Q` 的下方斜線。

這種設計的好處是：**每個字元都是等寬（monospaced）**，所以 `col * 8` 的定位永遠正確，不需要查表計算字寬。代價是 `i`、`l` 這種窄字元會顯得鬆散，但對終端機來說，**對齊比美觀重要**。

### 5.3.2 為什麼是 11 而不是 10？

若字高是 10，23 列 × 10 = 230，會剩 26 像素，浪費太多。若字高是 12，23 × 12 = 276 > 256，放不下 23 列。11 是「23 列能塞進 256 像素」的最大整數：

$$
\left\lfloor \frac{256}{11} \right\rfloor = 23, \qquad 23 \times 11 = 253 \le 256
$$

而 8 像素寬則是因為 **512 / 64 = 8**，剛好對齊 word 邊界（每個 word 16 像素 = 2 個字元），這讓 `drawPixel` 的 `x/16` 計算非常高效。

```
   一個 word（16 bits）恰好容納 2 個字元
   ┌────────────────┬────────────────┐
   │   字元 col 2k   │   字元 col 2k+1 │
   │  8 px          │  8 px          │
   └────────────────┴────────────────┘
   bit 15 ...... bit 8  bit 7 ...... bit 0
```

---

## 5.4 `charMaps`：127 個字元的點陣表

### 5.4.1 資料結構

```
class Output {
    static Array charMaps;   // charMaps[c] = 長度 11 的 Array（每個元素是 8-bit 橫列）
    static int cursorRow;
    static int cursorCol;

    function void init() {
        let charMaps = Array.new(127);
        let cursorRow = 0;
        let cursorCol = 0;

        // index 0：不可列印字元用的黑色方塊
        do Output.create(0, 63,63,63,63,63,63,63,63,63,63,63);

        // 空白
        do Output.create(32, 0,0,0,0,0,0,0,0,0,0,0);

        // 'A'
        do Output.create(65, 12,30,51,51,63,51,51,0,0,0,0);

        // 'B'
        do Output.create(66, 62,51,51,62,51,51,62,0,0,0,0);

        // ... 其餘 92 個可列印字元
        return;
    }
}
```

### 5.4.2 `Output.create`：把 11 個整數包成一個 Array

```
function void create(int index, int a, int b, int c, int d, int e,
                     int f, int g, int h, int i, int j, int k) {
    var Array map;
    let map = Array.new(11);
    let map[0]  = a;
    let map[1]  = b;
    let map[2]  = c;
    let map[3]  = d;
    let map[4]  = e;
    let map[5]  = f;
    let map[6]  = g;
    let map[7]  = h;
    let map[8]  = i;
    let map[9]  = j;
    let map[10] = k;
    let charMaps[index] = map;
    return;
}
```

每個參數是一個 **8-bit 的橫列點陣**，bit 0 是**最左邊**的像素（與 `Screen` 一致），bit 7 是最右邊。

### 5.4.3 解碼 'A'：`12, 30, 51, 51, 63, 51, 51, 0, 0, 0, 0`

把每個數字轉成 8-bit 二進位，並把 `1` 畫成 `█`、`0` 畫成空白：

```
   12 = 0000 1100  →  ··██····
   30 = 0001 1110  →  .████···
   51 = 0011 0011  →  ██..██··
   51 = 0011 0011  →  ██..██··
   63 = 0011 1111  →  ██████··
   51 = 0011 0011  →  ██..██··
   51 = 0011 0011  →  ██..██··
    0 = 0000 0000  →  ········
    0 = 0000 0000  →  ········
    0 = 0000 0000  →  ········
    0 = 0000 0000  →  ········

   組合後（bit 0 在左）：
      ··██····
      .████···
      ██..██··
      ██..██··
      ██████··
      ██..██··
      ██..██··
      ········
      ········
      ········
      ········
```

注意 bit 0 在左邊：`12 = 0000 1100` 的兩個 `1` 在 bit 2、bit 3，所以畫在左起第 3、4 個位置。若你習慣「MSB 在左」，會把 `A` 畫成鏡像——這是本章最常見的視覺 bug。

### 5.4.4 為何 index 0 是「黑色方塊」？

`charMaps` 的長度是 127（index 0–126），但可列印字元只有 32–126。index 0–31 是控制碼（不可列印）。當 `printChar` 收到一個**沒有字型**的字元（例如 `\t`、`\0`，或超出範圍的控制碼）時，會退而求其次，畫出 index 0 的「黑色方塊」：

```
   charMaps[0] = 63,63,63,63,63,63,63,63,63,63,63
   → 6×11 的黑方塊（字型實際寬 6 px，右側留 2 px 間距）
```

> 💡 **設計巧思**：把 index 0 設為「黑色方塊」而不是「空白」，是為了**讓錯誤可見**。如果不可列印字元默默變成空白，你會在除錯時以為「程式沒印東西」；畫成黑方塊，你立刻就知道「這裡有一個不認識的字元」。

---

## 5.5 游標：`cursorRow` 與 `cursorCol`

`Output` 維護兩個靜態變數：

```
static int cursorRow;   // 0..22
static int cursorCol;   // 0..63
```

`moveCursor(i, j)` 直接設定這兩個值：

```
function void moveCursor(int i, int j) {
    let cursorRow = i;
    let cursorCol = j;
    return;
}
```

> ⚠️ **防呆**：`moveCursor` **不做邊界檢查**。若傳入 `row = 100`，之後 `printChar` 會計算 `y = 100 * 11 = 1100`，`drawPixel` 的邊界檢查會擋掉（不畫），但游標仍會繼續推進，造成「看不見的字」。使用前請自行確認 `0 ≤ i ≤ 22`、`0 ≤ j ≤ 63`。

> 💡 **與官方版本的差異**：官方的 `moveCursor` 會順便把目標格塗成空白（直接畫 8×11 的白點，**不**呼叫 `printChar`，否則游標會多前進一格）。本書的版本只移動游標，保留目標格原內容；若你要「移動即清除」，請自行補上這段覆蓋邏輯，或改用 `Sys.error` 擋掉非法座標。

---

## 5.6 `printChar(c)`：一個字元 = 88 個像素

### 5.6.1 完整實作

```
function void printChar(char c) {
    var int x, y, i, j, map, mask;
    var Array cm;

    // ---- 控制字元 ----
    if (c = 128) { do Output.println(); return; }
    if (c = 129) { do Output.backSpace(); return; }

    // ---- 非可列印字元 → 黑方塊 ----
    if ((c < 32) | (c > 126)) {
        let c = 0;
    }

    // ---- 取出該字元的 11 列點陣 ----
    let cm = charMaps[c];               // Jack 不支援 charMaps[c][i]，必須先取一維

    // ---- 計算像素起點 ----
    let x = cursorCol * 8;
    let y = cursorRow * 11;

    // ---- 逐列繪製 ----
    let i = 0;
    while (i < 11) {
        let map = cm[i];                // 第 i 列的 8-bit 點陣
        let mask = 1;
        let j = 0;
        while (j < 8) {
            if ((map & mask) <> 0) {
                do Screen.setColor(true);       // 1 → 黑
            } else {
                do Screen.setColor(false);      // 0 → 白（覆蓋舊內容）
            }
            do Screen.drawPixel(x + j, y + i);
            let mask = mask + mask;
            let j = j + 1;
        }
        let i = i + 1;
    }

    do Screen.setColor(true);   // 還原文字預設顏色

    // ---- 推進游標 ----
    let cursorCol = cursorCol + 1;
    if (cursorCol > 63) {
        let cursorCol = 0;
        let cursorRow = cursorRow + 1;
    }
    return;
}
```

### 5.6.2 逐行解說

**(1) 控制字元優先處理**

`128`（newline）與 `129`（backspace）不是「畫一個字」，而是「改變游標狀態」。必須在繪製之前攔截。

**(2) 非可列印 → index 0**

把 `c` 設為 0，指向那個黑色方塊。這是一個「優雅的降級」：不 crash、不靜默，而是畫出可見的錯誤標記。

**(3) 像素起點**

`x = cursorCol * 8`、`y = cursorRow * 11`。這裡的乘法會呼叫 `Math.multiply`，但 `cursorCol` 最多 63，成本可接受。

**(4) 雙層迴圈：11 列 × 8 行**

- 外層 `i`：字元的第 `i` 列（0–10）。
- `cm = charMaps[c]`：先取出該字元的 11 列陣列（Jack 不支援二維語法 `charMaps[c][i]`）。
- `map = cm[i]`：取出該列的 8-bit 點陣。
- 內層 `j`：該列的第 `j` 個 bit（0–7）。
- `mask = 1` 開始，每輪 `mask = mask + mask`，等價於左移。
- 若 `(map & mask) <> 0`，就在 `(x+j, y+i)` 畫一個黑點；否則畫**白點**，把該位置舊的內容蓋掉。**只畫黑點是錯的**：在既有文字上重印時，白像素不會被清除，畫面會留下殘影。

**(5) 游標推進與換行**

`cursorCol++`。若超過 63，歸零並 `cursorRow++`。這實現了「自動換行（word wrap）」。

> ⚠️ **邊界**：當 `cursorRow` 超過 22 時，`printChar` **不會自動捲動（scroll）**。後續的字元會畫在 `y ≥ 253` 的位置，被 `drawPixel` 的邊界檢查擋掉，等於「消失在畫面外」。若你要做終端機，必須自己實作 `scroll()`：把 `RAM[16384+32*11 .. ]` 整塊往上搬 11 列，再把最後一列清空。這是 `Output` 最常見的擴充需求。

### 5.6.3 視覺化：印出 'A' 的 88 個像素

```
   cursorCol=0, cursorRow=0
   x=0, y=0

   i=0: map=12   → 畫 (2,0), (3,0)
   i=1: map=30   → 畫 (1,1), (2,1), (3,1), (4,1)
   i=2: map=51   → 畫 (0,2), (1,2), (4,2), (5,2)
   ...
   i=10: map=0   → 不畫

   結果（每個 █ 是一個 drawPixel）：
   (0,0) ┌────────┐
         │  ██    │
         │ ████   │
         │██  ██  │
         │██  ██  │
         │██████  │
         │██  ██  │
         │██  ██  │
         │        │
         │        │
         │        │
         └────────┘
```

---

## 5.7 `printString(s)`：逐字元輸出

```
function void printString(String s) {
    var int i;
    let i = 0;
    while (i < s.length()) {
        do Output.printChar(s.charAt(i));
        let i = i + 1;
    }
    return;
}
```

`s.length()` 回傳目前長度，`s.charAt(i)` 回傳第 `i` 個字元。這裡假設 `String` 類別已正確實作（見第 7 章）。

> ⚠️ **效率陷阱**：`s.length()` 在每次迴圈都會被呼叫。若 `String.length()` 只是回傳一個欄位，成本很低；但若你的實作是「走到陣列尾端數 `0`」，每次呼叫都是 $O(n)$，整個 `printString` 會變成 $O(n^2)$。**建議 `String` 快取長度**（見第 7 章）。

---

## 5.8 `printInt(i)`：整數 → 字串 → 螢幕

```
function void printInt(int i) {
    var String s;
    let s = String.new(6);      // -32768 最多 6 個字元
    do s.setInt(i);
    do Output.printString(s);
    do s.dispose();
    return;
}
```

`String.setInt` 會把整數轉成字串（含負號），底層用到 `Math.divide` 與 `Math.multiply`。`String.new(6)` 配置一塊足夠的暫存字串，印完後 `dispose()` 回收。

**為何是 6？** 16-bit 有號整數最小是 `-32768`，共 6 個字元（`-`、`3`、`2`、`7`、`6`、`8`）。`String.new(6)` 的 `maxLength` 是 6，剛好夠用。

> 💡 **記憶體提醒**：每次 `printInt` 都會 `String.new` + `dispose`。若你的 `Memory.deAlloc` 不做事（簡易版），連續 `printInt` 會快速耗盡 Heap。這是第 3 章「真實版 Free List」的重要性所在。

---

## 5.9 `println()` 與 `backSpace()`

### 5.9.1 `println()`

```
function void println() {
    let cursorCol = 0;
    let cursorRow = cursorRow + 1;
    return;
}
```

換行 = 游標歸零 + 換到下一列。**注意：這不會清除該列既有的像素**。如果你在已寫過字的列上換行，舊字會留在畫面上。若要「乾淨的新行」，必須自己用空白覆蓋。

### 5.9.2 `backSpace()`

```
function void backSpace() {
    // 1) 游標往回一格
    if (cursorCol > 0) {
        let cursorCol = cursorCol - 1;
    } else {
        if (cursorRow > 0) {
            let cursorRow = cursorRow - 1;
            let cursorCol = 63;
        }
    }

    // 2) 用白色方塊蓋掉該位置的字
    do Output.eraseChar(cursorCol, cursorRow);
    return;
}

function void eraseChar(int col, int row) {
    var int x, y, i, j;
    let x = col * 8;
    let y = row * 11;
    do Screen.setColor(false);          // 白色
    let i = 0;
    while (i < 11) {
        let j = 0;
        while (j < 8) {
            do Screen.drawPixel(x + j, y + i);
            let j = j + 1;
        }
        let i = i + 1;
    }
    do Screen.setColor(true);           // 還原為黑色
    return;
}
```

> ⚠️ **實作陷阱**：`backSpace` 必須**先移動游標、再擦除**。如果你先擦除、再移動，會擦到「目前游標位置」的字（也就是下一個要寫的位置），而不是「上一個字」。這是 `readLine` 除錯時最常見的錯位來源。

> ⚠️ **顏色副作用**：`eraseChar` 會把 `Screen` 的顏色暫時設為白色，結束後設回黑色。若使用者原本用 `setColor(false)` 畫圖，這個「設回黑色」會破壞他的狀態。嚴謹的做法是讓 `Screen` 提供 `getColor()`，但官方 API 沒有。這是 Hack OS 的設計缺陷之一。

---

## 5.10 完整 API 與複雜度

| 函式 | 功能 | 複雜度 |
|---|---|---|
| `init()` | 建立 `charMaps`、游標歸零 | $O(127 \times 11)$ |
| `moveCursor(i,j)` | 設定游標 | $O(1)$ |
| `printChar(c)` | 印一個字元（最多 88 像素） | $O(88)$ = $O(1)$ |
| `printString(s)` | 印字串 | $O(n)$ |
| `printInt(i)` | 印整數 | $O(\log i)$（除法） |
| `println()` | 換行 | $O(1)$ |
| `backSpace()` | 退格並擦除 | $O(88)$ |

---

## 5.11 測試策略

`Output` 屬於**互動／視覺組**。測試重點：

1. **印出全部可列印字元**：
   ```
   var int c;
   let c = 32;
   while (c <= 126) {
       do Output.printChar(c);
       let c = c + 1;
   }
   ```
   確認每個字元都長得像它應該長的樣子（尤其是 `A`、`B`、`0`、`g`、`Q`）。
2. **換行與自動換行**：印 70 個 `X`，確認第 65 個會跳到下一列。
3. **backSpace**：印 `"ABC"`，退格兩次，再印 `"Z"`，確認結果是 `"AZ"`。
4. **printInt 邊界**：`0`、`-1`、`32767`、`-32768`。
5. **moveCursor**：把游標移到 `(22, 63)` 印字，確認不 crash（但可能看不見）。

> ⚠️ **測試陷阱**：`Screen.clearScreen()` 會把畫面塗白，但**不會重設游標**。若你在測試之間呼叫 `clearScreen`，記得也要 `Output.moveCursor(0,0)`，否則下一個字會印在舊位置。

---

## 5.12 本章小結

1. `Output` 在像素螢幕上疊了一層 **23 列 × 64 欄**的文字網格；`pixel = (col×8, row×11)`。
2. Hack 字元集：**32–126 可列印**、**128 newline**、**129 backspace**、**130–152 控制鍵**。
3. 字型是 **8×11 字框**，實際筆畫 6×9，右側 2 欄與底部 1 列留白，row 9 給下伸筆畫。
4. `charMaps` 長度 127，index 0 是**黑色方塊**，讓不可列印字元「可見地錯誤」。
5. `Output.create(index, a..k)` 把 11 個 8-bit 橫列包成一個 `Array`。
6. `printChar` 用雙層迴圈把 88 個 bit 逐一 `drawPixel`；**bit 0 在左**。
7. `backSpace` 必須**先移游標、再擦除**；`eraseChar` 會暫時把顏色設為白色。
8. `Output` **不支援捲動**，`cursorRow > 22` 的字會消失，需要自行擴充 `scroll()`。

> 下一章，我們從「輸出」轉向「輸入」——看 `Keyboard` 類別如何輪詢 `RAM[24576]`，並用四層函式（`keyPressed` → `readChar` → `readLine` → `readInt`）打造完整的互動輸入。

---

[⬅ 上一章：Screen](ch04_screen.md) ｜ [回到目錄](../README.md) ｜ [下一章：Keyboard ➡](ch06_keyboard.md)

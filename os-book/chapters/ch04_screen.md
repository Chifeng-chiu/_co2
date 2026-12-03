# 第 4 章：`Screen` — 向量圖形與 512×256 畫布渲染

> 「螢幕不是一個『畫布』，而是 **8192 個 16-bit 字組**，每個 bit 都是一顆像素。」
> —— 本章核心觀察

---

## 4.1 向量圖 vs. 點陣圖：兩種截然不同的世界

在動手寫 `drawPixel` 之前，先釐清一個常見的觀念混淆：**向量圖（Vector Graphics）** 與 **點陣圖（Bitmap Graphics）** 是兩種「描述圖形」的方式，而 Hack 的 Screen 記憶體是**點陣圖的儲存格式**。

| 面向 | 向量圖 | 點陣圖 |
|---|---|---|
| 資料表示 | 線段、圓、多邊形的**數學描述** | 每個像素的**顏色值** |
| 儲存空間 | 與解析度無關（只存指令） | 與解析度成正比（$W \times H$ bits） |
| 縮放 | 重新計算即可，**不失真** | 放大會鋸齒、模糊 |
| 渲染成本 | 每次顯示都要重新光柵化 | 直接複製記憶體，極快 |
| Hack 的選擇 | ❌ 不支援 | ✅ 8192 words = 512×256 bits |

**Hack 的螢幕沒有「向量」的概念**。`drawLine`、`drawCircle` 這些函式看起來像在畫向量圖，但實際上它們只是**把數學曲線離散化成像素**，然後寫進點陣圖記憶體。換句話說：

> **`Screen` 類別是「軟體光柵化器（software rasterizer）」**：它把線段與圓的數學描述，即時轉成點陣圖的 bit。

這也解釋了為何 `drawCircle` 的效能取決於 `Math.sqrt`，而 `drawLine` 必須用加減法避免除法——因為它們都是**逐像素**的工作。

```
   向量描述                          點陣圖儲存
   ┌──────────────┐                ┌──────────────────────┐
   │ line(0,0,511,│   rasterize    │ 01010101 00110011 ...│
   │      255)    │ ─────────────▶ │ 00110011 11001100 ...│
   │ circle(256,  │                │ ...                  │
   │   128, 50)   │                │ 8192 words           │
   └──────────────┘                └──────────────────────┘
        數學                              記憶體
```

---

## 4.2 Hack 螢幕的記憶體映射

### 4.2.1 基本規格

| 項目 | 數值 |
|---|---|
| 解析度 | 512 × 256 像素 |
| 色彩 | 單色（1 bit / pixel） |
| 記憶體區間 | `RAM[16384]` ～ `RAM[24575]` |
| 總字數 | 8192 words（= 16 KB） |
| 每 word 像素數 | 16 |
| 每列字數 | 512 / 16 = 32 words |
| 總列數 | 256 |

### 4.2.2 定址公式：`address = 32 * y + x / 16`

給定像素座標 `(x, y)`，它落在哪一個 word？

1. 第 `y` 列從 `RAM[16384 + 32*y]` 開始（每列 32 words）。
2. 在該列中，第 `x` 個像素位於第 `x / 16` 個 word（每 word 16 像素）。
3. 所以相對於螢幕基底的偏移是 `32*y + x/16`。

```
   螢幕點陣圖（每個格子 = 1 word = 16 像素）

   y=0   ┌────┬────┬────┬────┬─────┬────┐
         │ w0 │ w1 │ w2 │... │ w30 │w31 │   ← 32 words
   y=1   ├────┼────┼────┼────┼─────┼────┤
         │ w32│ w33│... │    │     │    │
   y=2   ├────┼────┼────┼────┼─────┼────┤
         │ ...│    │    │    │     │    │
         └────┴────┴────┴────┴─────┴────┘
          x=0  x=16 x=32          x=496

   像素 (x, y) 的 word 偏移 = 32*y + x/16
   像素 (x, y) 的 bit 位置 = x % 16
   絕對位址 = 16384 + 32*y + x/16
```

### 4.2.3 位元方向：bit 0 是**最左邊**的像素

在 Hack 的規格中，一個 word 內的 16 個像素，**bit 0（LSB）對應最左邊的像素**，bit 15 對應最右邊。也就是：

```
   word 的位元：  b15 b14 b13 ... b2 b1 b0
   對應像素 x：   +15 +14 +13 ... +2 +1 +0
                 最右 ──────────────▶ 最左
```

> ⚠️ **常見混淆**：許多平台的點陣圖是「MSB 在左」，但 Hack 是「LSB 在左」。如果你把 `mask` 寫成 `1 << (15 - (x % 16))`，圖形會**左右鏡像**。官方 Screen.jack 用 `Math.twoToThe[x & 15]`，就是取 LSB 起算的位元。

### 4.2.4 螢幕的「兩個座標系」

| 座標系 | 原點 | x 方向 | y 方向 | 用途 |
|---|---|---|---|---|
| 像素座標 | 左上角 `(0,0)` | 向右 | **向下** | `Screen` API |
| 文字網格 | 左上角 `(0,0)` | 向右（64 欄） | 向下（23 列） | `Output` API |

**注意：Hack 的 y 軸是向下的**。這和數學課的直角座標系（y 向上）相反。`drawLine` 的斜率推導必須把這件事放在心上——不過只要我們用「絕對差值 + 方向步進」的寫法，就不需要改變公式。

---

## 4.3 `Screen` 類別的完整 API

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

| 函式 | 功能 | 複雜度 |
|---|---|---|
| `init()` | 設定 `screen = 16384`、預設顏色 | $O(1)$ |
| `clearScreen()` | 把 8192 words 全部清零 | $O(512 \times 256)$ |
| `setColor(b)` | `true` = 黑（bit 1）、`false` = 白（bit 0） | $O(1)$ |
| `drawPixel(x,y)` | 設定 / 清除單一像素 | $O(1)$ |
| `drawLine(...)` | 畫任意方向的線段 | $O(\max(dx, dy))$ |
| `drawRectangle(...)` | 畫**實心**矩形 | $O(W \times H)$ |
| `drawCircle(x,y,r)` | 畫圓周（非實心） | $O(r)$ 條水平線 × 線長 |

> 💡 **顏色語意**：Hack 是單色螢幕，`setColor(true)` 代表「畫黑」（把 bit 設為 1），`setColor(false)` 代表「畫白」（把 bit 設為 0）。`Screen.init()` 預設為 `false`（白），所以一開始畫面是全白。

---

## 4.4 `init()` 與 `clearScreen()`

```
class Screen {
    static Array screen;
    static boolean color;

    function void init() {
        let screen = 16384;     // 螢幕基底位址
        let color = false;      // 預設畫白色（清除）
        return;
    }

    function void clearScreen() {
        var int i;
        let i = 0;
        while (i < 8192) {
            let screen[i] = 0;  // 等價於 Memory.poke(16384 + i, 0)
            let i = i + 1;
        }
        return;
    }
}
```

這裡再次用到第 3 章的技巧：`screen = 16384` 讓 `screen[i]` 直接映射到 `RAM[16384 + i]`。`clearScreen` 把 8192 個 word 清零，等於把整個畫面塗白。

> ⚠️ **效能提醒**：`clearScreen` 是 8192 次寫入。對 CPU Emulator 來說，這大約是數萬個指令週期，會讓畫面「停頓一瞬」。若你在遊戲迴圈裡每幀都呼叫 `clearScreen`，`Pong` 的動畫會變得遲鈍。實務上可以只清除「有變動的區域」。

---

## 4.5 `drawPixel(x, y)`：一切的基礎

### 4.5.1 完整實作

```
function void drawPixel(int x, int y) {
    var int address, mask, i;

    // 邊界檢查：超出畫布就什麼都不做
    if ((x < 0) | (x > 511) | (y < 0) | (y > 255)) {
        return;
    }

    // 1) 計算 word 偏移
    let address = 32 * y + x / 16;

    // 2) 計算 bit mask（bit 0 在左）
    let i = 0;
    let mask = 1;
    while (i < (x & 15)) {
        let mask = mask + mask;     // mask = 2^(x%16)
        let i = i + 1;
    }

    // 3) 依顏色設定或清除該 bit
    if (color) {
        do Memory.poke(16384 + address,
                       Memory.peek(16384 + address) | mask);
    } else {
        do Memory.poke(16384 + address,
                       Memory.peek(16384 + address) & (~mask));
    }
    return;
}
```

### 4.5.2 逐行解說

**(1) 邊界檢查**

`drawLine` 與 `drawCircle` 在計算過程中，座標可能暫時超出畫布（例如圓的左右端點）。`drawPixel` 必須**安靜地忽略**越界請求，而不是讓 `Memory.poke` 寫到螢幕以外的區域。

> ⚠️ **為何不用 `&` 而用 `|`？** 在 Jack 中，`&` 與 `|` 是**非短路**（non-short-circuit）運算子，兩邊都會求值。這裡無所謂，因為只是整數比較。但若你寫 `if ((x >= 0) & (x < 512) & ...)`，語意是對的；若寫成 `and`（Jack 沒有 `and` 關鍵字，只有 `&`），編譯器會報錯。**Jack 沒有 `&&` / `||`**，只有 `&` / `|`。

**(2) 定址**

`32 * y` 會呼叫 `Math.multiply(32, y)`——雖然只是一個常數乘法，但仍是 16 次加法的成本。若效能吃緊，可以把 `32 * y` 改成「左移 5 位」（`y + y + ...` 五次），但可讀性較差。官方實作直接用 `*`。

**(3) 位元遮罩**

`x & 15` 等價於 `x % 16`（因為 16 是 2 的冪）。用 `&` 比 `%` 快，且不需要 `Math.divide`。然後用迴圈把 `1` 左移 `x%16` 次。這一步最多 15 次迭代。

**進階優化**：若 `Math` 類別的 `twoToThe` 陣列可存取，可直接 `mask = Math.twoToThe[x & 15]`。但由於 Jack 的跨類別靜態變數不可直接存取，實務上會在 `Screen.init()` 自建一個 `masks` 陣列：

```
static Array masks;
function void init() {
    let screen = 16384;
    let color = false;
    let masks = Array.new(16);
    let masks[0] = 1;
    let masks[1] = 2;
    ...
    let masks[15] = -32768;   // 32768 溢位後的位元模式
}
```

**(4) 讀-改-寫（Read-Modify-Write）**

設定一個 bit 時，**不能**直接 `poke(address, mask)`，因為那會把同一個 word 裡其他 15 個像素全部清掉。必須先 `peek` 出原值，用 `|` 設 bit（或用 `& ~mask` 清 bit），再 `poke` 回去。這是點陣圖繪圖的標準模式。

### 4.5.3 【必含勘誤】少加的 `16384`

> ⚠️ **教材勘誤（極重要）**：官方投影片的 `drawPixel` 虛擬碼，最後一行常寫成
> ```
> do Memory.poke(address, value)
> ```
> **這是錯的！** `address` 只是「相對於螢幕基底的偏移」（0–8191），不是絕對位址。若直接 `poke(address, value)`，你會把像素寫進 `RAM[0]`～`RAM[8191]`，也就是 **static 區、stack、heap**，造成：
> - 覆寫 R0–R15 與靜態變數 → 程式邏輯錯亂
> - 覆寫 stack → 函式返回位址被破壞 → 整個 VM 崩潰
> - 覆寫 heap → free list 斷裂 → 之後的 `alloc` 全部失敗
>
> **正確寫法必須加上螢幕基底位址**：
> ```
> do Memory.poke(16384 + address, value)
> ```
> 或使用 `screen[address]`（其中 `screen = 16384`）。這個 bug 的症狀是「畫面完全沒反應，但程式莫名奇妙 crash」——因為你根本沒寫到螢幕。

### 4.5.4 視覺化：設定 pixel (5, 2)

```
   x=5, y=2
   address = 32*2 + 5/16 = 64 + 0 = 64
   bit     = 5 % 16 = 5
   mask    = 0000 0000 0010 0000  (bit 5)
   絕對位址 = 16384 + 64 = 16448

   RAM[16448] 修改前： 0000 0000 0000 0000
   OR mask        ： 0000 0000 0010 0000
   RAM[16448] 修改後： 0000 0000 0010 0000
                        ↑
                   第 5 個 bit（從左數第 6 個像素）
```

---

## 4.6 `drawLine`：用加減法取代除法

### 4.6.1 問題：斜率需要除法

給定兩點 $(x_1, y_1)$、$(x_2, y_2)$，理論上直線方程式是：

$$
y = y_1 + \frac{dy}{dx}(x - x_1), \quad dy = y_2 - y_1,\ dx = x_2 - x_1
$$

對每個 `x` 計算 `y` 需要**除法**（或浮點數），而 Hack 的 `Math.divide` 很貴（遞迴倍增 + 乘法）。我們需要一個**只用加減法**的演算法。

### 4.6.2 核心洞見：比較斜率，而不是計算斜率

我們不需要知道「`y` 是多少」，只需要知道「**下一步該不該往右上走**」。

考慮第一象限、斜率 $\le 1$ 的情況（$dx \ge dy \ge 0$）。我們從左端點往右走，每走一步 `x`，`y` 只有兩種選擇：

- **水平**：`y` 不變
- **對角**：`y` 加 1

判斷依據是「目前累積的斜率」是否小於目標斜率：

$$
\frac{b}{a} < \frac{dy}{dx}
\quad\Longleftrightarrow\quad
a \cdot dy - b \cdot dx > 0
$$

其中 `a` 是目前走過的 x 步數、`b` 是目前走過的 y 步數。定義：

```
diff = a * dy - b * dx
```

- 若 `diff > 0`：目前的 y 落後目標 → **往右上走**（`b++`，`diff -= dx`）
- 每走一步 x：`a++`，`diff += dy`

**整個過程只有加法、減法與比較，沒有除法、沒有乘法（乘積在初始化後化為增量）。**

### 4.6.3 推導：從 `a*dy - b*dx` 到增量更新

初始時 `a = 0, b = 0`，所以 `diff = 0`。

每當 `a` 增加 1：

$$
\Delta \text{diff} = (a+1)dy - b\,dx - (a\,dy - b\,dx) = dy
$$

每當 `b` 增加 1：

$$
\Delta \text{diff} = a\,dy - (b+1)dx - (a\,dy - b\,dx) = -dx
$$

所以我們**不需要真的算 `a*dy - b*dx`**，只要在每次步進時 `diff += dy` 或 `diff -= dx` 即可。這就是書名「只用加減法」的由來。

```
        目標斜率 dy/dx
             │
   y ▲       │      ╱
     │       │    ╱        目前斜率 b/a 較小
     │       │  ╱          → diff = a*dy - b*dx > 0
     │       │╱            → 往右上走（b++）
     │       ●
     │      ╱  ← 目前位置 (a, b)
     │    ╱
     └───┴──────────────▶ x
```

### 4.6.4 完整實作：處理四個方向

官方課本要求「從東北方向出發」，也就是先只考慮 $x$ 遞增、$y$ 遞增、$dx \ge dy$ 的情況，再用**座標轉換**推廣到其他方向。實作上有兩種策略：

1. **交換端點 + 反射**：把線段翻轉到第一象限，畫完再翻回去（需要額外的座標映射）。
2. **絕對差值 + 步進方向**：用 `|dx|`、`|dy|` 與 `stepx = ±1`、`stepy = ±1`，直接處理所有象限。

第二種寫法更簡潔，也更容易防呆。以下為完整實作：

```
function void drawLine(int x1, int y1, int x2, int y2) {
    var int dx, dy, stepx, stepy;
    var int a, b, diff;

    // ---- 特例：水平線 ----
    if (y1 = y2) {
        if (x1 > x2) { let a = x1; let x1 = x2; let x2 = a; }
        let a = x1;
        while (a <= x2) {
            do Screen.drawPixel(a, y1);
            let a = a + 1;
        }
        return;
    }

    // ---- 特例：垂直線 ----
    if (x1 = x2) {
        if (y1 > y2) { let a = y1; let y1 = y2; let y2 = a; }
        let a = y1;
        while (a <= y2) {
            do Screen.drawPixel(x1, a);
            let a = a + 1;
        }
        return;
    }

    // ---- 一般情況 ----
    let dx = x2 - x1;
    let dy = y2 - y1;

    if (dx < 0) { let stepx = -1; let dx = -dx; }
    else        { let stepx = 1; }

    if (dy < 0) { let stepy = -1; let dy = -dy; }
    else        { let stepy = 1; }

    let a = 0;
    let b = 0;
    let diff = 0;

    if (dx >= dy) {
        // 斜率 <= 1：以 x 為主軸
        while (a <= dx) {
            do Screen.drawPixel(x1 + a * stepx, y1 + b * stepy);
            if (diff > 0) {
                let b = b + 1;
                let diff = diff - dx;
            }
            let a = a + 1;
            let diff = diff + dy;
        }
    } else {
        // 斜率 > 1：以 y 為主軸（交換 x/y 的角色）
        while (a <= dy) {
            do Screen.drawPixel(x1 + b * stepx, y1 + a * stepy);
            if (diff > 0) {
                let b = b + 1;
                let diff = diff - dy;
            }
            let a = a + 1;
            let diff = diff + dx;
        }
    }
    return;
}
```

### 4.6.5 執行追蹤：`drawLine(0, 0, 5, 2)`

`dx = 5, dy = 2, stepx = 1, stepy = 1`，`dx >= dy`，走 x 主軸。

| 迭代 | a | b | diff（進入時） | 畫點 | diff > 0? | 動作 | diff（離開時） |
|---|---|---|---|---|---|---|---|
| 1 | 0 | 0 | 0 | (0,0) | 否 | — | 0+2=2 |
| 2 | 1 | 0 | 2 | (1,0) | 是 | b=1, diff=2-5=-3 | -3+2=-1 |
| 3 | 2 | 1 | -1 | (2,1) | 否 | — | -1+2=1 |
| 4 | 3 | 1 | 1 | (3,1) | 是 | b=2, diff=1-5=-4 | -4+2=-2 |
| 5 | 4 | 2 | -2 | (4,2) | 否 | — | -2+2=0 |
| 6 | 5 | 2 | 0 | (5,2) | 否 | — | 0+2=2 |

畫出的點：`(0,0), (1,0), (2,1), (3,1), (4,2), (5,2)`。與理想直線 $y = 0.4x$ 的偏差在 0.5 像素內。✅

```
   y ▲
   2 │           ●───●
   1 │     ●───●
   0 │ ●───●
     └─┬─┬─┬─┬─┬─┬─▶ x
       0 1 2 3 4 5
```

### 4.6.6 為何要獨立處理水平線與垂直線？

1. **垂直線**：若走 `dx >= dy` 分支且 `dx = 0`，迴圈只會執行一次（`a <= 0`），只畫一個點。因為此時 `dy > dx` 應該走另一分支，但 `dx=0` 且 `dy=0` 的特例（單點）也要小心。獨立處理最安全。
2. **水平線**：`dy = 0`，`diff` 永遠為 0，理論上一般分支也能正確畫出，但 `stepy` 的計算與 `0` 的比較會多餘；獨立處理可省掉每次迭代的判斷。
3. **效能**：遊戲中的大量線段是水平或垂直（例如 `Pong` 的邊框、`drawRectangle` 的邊），特例化可顯著加速。

### 4.6.7 複雜度

迭代次數 = `max(dx, dy) + 1`。每次迭代常數時間（1 次 `drawPixel` + 幾次加減法）。所以 `drawLine` 是 $O(\max(|dx|, |dy|))$，與線長成正比，無法更快（因為每個像素都得寫）。

---

## 4.7 `drawCircle(x, y, r)`：畢氏定理 + 水平線

### 4.7.1 原理

圓的方程式：

$$
(X - x)^2 + (Y - y)^2 = r^2
$$

對每一個垂直偏移 `dy`（從 `-r` 到 `r`），水平偏移是：

$$
dx = \sqrt{r^2 - dy^2}
$$

所以我們可以在 `y + dy` 這一列，從 `x - dx` 畫一條水平線到 `x + dx`。

```
        dy = -r          ●
                        ╱ ╲
        dy = -r/2     ╱     ╲
                     ╱       ╲
        dy = 0      ●─────────●   ← 最寬，長度 2r
                     ╲       ╱
        dy = +r/2     ╲     ╱
                        ╲ ╱
        dy = +r          ●
```

### 4.7.2 實作

```
function void drawCircle(int x, int y, int r) {
    var int dy, dx;

    if (r > 181) {
        do Sys.error(7);     // 半徑過大：r^2 會溢位
    }

    let dy = -r;
    while (dy <= r) {
        let dx = Math.sqrt(r * r - dy * dy);
        do Screen.drawLine(x - dx, y + dy, x + dx, y + dy);
        let dy = dy + 1;
    }
    return;
}
```

### 4.7.3 為何 `r ≤ 181`？

`Math.sqrt` 的參數必須是**非負且不溢位**的 16-bit 有號整數。計算 `r * r` 時：

$$
r^2 \le 32767 \quad\Longrightarrow\quad r \le \lfloor\sqrt{32767}\rfloor = 181
$$

- `181² = 32761` ✅ 安全
- `182² = 33124` ❌ 溢位成 `33124 - 65536 = -32412`（負數）
- 若 `r = 182`，`r*r - dy*dy` 可能是負數，`Math.sqrt` 會回傳 0（或錯誤），畫出來的圓會嚴重變形。

> ⚠️ **實作陷阱**：即使 `r ≤ 181`，`r*r - dy*dy` 在 `dy` 接近 `r` 時會很小（例如 `r=181, dy=181` → 0），這是合法的。但若你的 `Math.sqrt` 沒有處理 `x=0`（回傳 0），這裡會出錯。請確認 `sqrt(0) = 0`。

### 4.7.4 複雜度

共 `2r + 1` 條水平線，每條線長最多 `2r + 1`。總像素數約 $\pi r^2$，所以 `drawCircle` 是 $O(r^2)$——這是無法避免的，因為圓周本身就包含 $O(r)$ 條線、每條 $O(r)$ 像素。若只要畫**圓周**（非實心），總像素數其實是 $O(r)$（每條水平線只畫端點），但我們的 `drawLine` 會把整條線填滿，所以實際上是**實心圓**。

> 💡 **延伸**：課本的 `drawCircle` 畫的是**實心圓**（因為用 `drawLine` 填滿每一列）。若要畫空心圓，應改用 `drawPixel(x-dx, y+dy)` 與 `drawPixel(x+dx, y+dy)` 兩點，複雜度降為 $O(r)$。

---

## 4.8 `drawRectangle`：其實就是很多條水平線

```
function void drawRectangle(int x1, int y1, int x2, int y2) {
    var int y;
    let y = y1;
    while (y <= y2) {
        do Screen.drawLine(x1, y, x2, y);
        let y = y + 1;
    }
    return;
}
```

這是**實心矩形**（filled rectangle）。若只要畫邊框，可以改成畫四條線：

```
do Screen.drawLine(x1, y1, x2, y1);   // 上
do Screen.drawLine(x1, y2, x2, y2);   // 下
do Screen.drawLine(x1, y1, x1, y2);   // 左
do Screen.drawLine(x2, y1, x2, y2);   // 右
```

> ⚠️ **參數順序**：`drawRectangle(x1, y1, x2, y2)` 假設 `x1 ≤ x2`、`y1 ≤ y2`。若傳入反向座標，`while (y <= y2)` 不會執行，結果是「什麼都沒畫」。使用前請先正規化。

---

## 4.9 測試策略

`Screen` 屬於**互動／視覺組**，無法用 `.cmp` 自動比對（除非你把螢幕記憶體 dump 出來比對）。常見做法：

1. **手動視覺檢查**：寫一個 `Main.jack` 畫出已知圖形（例如邊框、對角線、圓），執行程式後用眼睛確認。
2. **記憶體 dump 比對**：用 `.tst` 腳本把 `RAM[16384..24575]` 輸出成檔案，與期望的點陣圖比對。這需要你事先算出每個 word 的值，難度較高。
3. **邊界測試**：畫 `(0,0)`、`(511,255)`、`(-1,0)`、`(512,0)`，確認越界不 crash。

**必測圖形**：

| 測試 | 預期 |
|---|---|
| `drawLine(0,0,511,0)` | 第一列全黑 |
| `drawLine(0,0,0,255)` | 第一行全黑 |
| `drawLine(0,0,511,255)` | 對角線 |
| `drawLine(511,0,0,255)` | 反對角線 |
| `drawCircle(256,128,50)` | 置中實心圓 |
| `drawCircle(256,128,181)` | 最大圓（幾乎填滿） |
| `drawRectangle(0,0,511,255)` | 全螢幕黑 |

> ⚠️ **測試陷阱**：`drawLine(0,0,511,255)` 的 `dx=511`、`dy=255`。雖然 `dx*dy = 130305` 看起來會溢位，但我們的增量法**從不計算這個乘積**。`diff` 的範圍被限制在 $(-dx,\ dy]$：每步 `diff += dy` 後最多是 `dy`，若 `diff > 0` 則 `diff -= dx` 會把它拉回 `≤ 0`，所以永遠不會累積到 16-bit 溢位。這正是增量法相對「直接算 `a*dy - b*dx`」的另一個優點。

---

## 4.10 本章小結

1. Hack 螢幕是 **512×256 單色點陣圖**，佔 `RAM[16384..24575]`，每 word 16 像素。
2. 定址公式：`address = 32*y + x/16`，bit 位置 `x % 16`，**bit 0 在左**。
3. **必記勘誤**：`poke` 必須寫 `16384 + address`，否則會覆寫 static/stack/heap 導致崩潰。
4. `drawPixel` 用 read-modify-write（`peek` → `|`/`&~` → `poke`），不能直接覆寫整個 word。
5. `drawLine` 用 `diff = a*dy - b*dx` 的增量法，只靠 `diff += dy` / `diff -= dx`，$O(\max(dx,dy))$。
6. `drawCircle` 對每個 `dy` 用 `sqrt(r² - dy²)` 畫水平線；**`r ≤ 181`** 以避免 `r²` 溢位。
7. 水平線、垂直線要特例處理，避免分支退化與邊界錯誤。

> 下一章，我們把「像素」組織成「文字」——看 `Output` 類別如何用 11×8 的點陣字型，把一個字元變成 88 個像素，並管理 23×64 的文字終端機。

---

[⬅ 上一章：Memory](ch03_memory.md) ｜ [回到目錄](../README.md) ｜ [下一章：Output ➡](ch05_output.md)

# 第 1 章：地基——從單一 NAND 到 ALU 與 RAM16K（Ch1–Ch3）

## 1. 一句話先搞懂這關在幹嘛

這一關就是**「用最原始的電子開關（`Nand`）和 1 位元記憶細胞（`DFF`），親手造出電腦的計算引擎（`ALU`）和記憶體大樓（`RAM16K`）」**。

沒有這一關，你的電腦連「把兩個數字加起來」跟「記住一個數字到下個時脈」都做不到——後面所有的組譯器、編譯器、作業系統全部無處可跑。

---

## 2. 檔案地圖與資料流

你親手完成了 **27 個 `.hdl` 晶片**（外加說明 1 個故意留空的 `PC.hdl`）：

- **第 1 章組合邏輯（15 個）**：[`01/`](../01)
  - 基礎閘：[`Not.hdl`](../01/Not.hdl)、[`And.hdl`](../01/And.hdl)、[`Or.hdl`](../01/Or.hdl)、[`Xor.hdl`](../01/Xor.hdl)、[`Mux.hdl`](../01/Mux.hdl)、[`DMux.hdl`](../01/DMux.hdl)
  - 16 位元匯流排版：[`Not16.hdl`](../01/Not16.hdl)、[`And16.hdl`](../01/And16.hdl)、[`Or16.hdl`](../01/Or16.hdl)、[`Mux16.hdl`](../01/Mux16.hdl)
  - 多路控制與歸約：[`Or8Way.hdl`](../01/Or8Way.hdl)、[`Mux4Way16.hdl`](../01/Mux4Way16.hdl)、[`Mux8Way16.hdl`](../01/Mux8Way16.hdl)、[`DMux4Way.hdl`](../01/DMux4Way.hdl)、[`DMux8Way.hdl`](../01/DMux8Way.hdl)
- **第 2 章算術電路（5 個）**：[`02/`](../02)
  - [`HalfAdder.hdl`](../02/HalfAdder.hdl)、[`FullAdder.hdl`](../02/FullAdder.hdl)、[`Add16.hdl`](../02/Add16.hdl)、[`Inc16.hdl`](../02/Inc16.hdl)、[`ALU.hdl`](../02/ALU.hdl)
- **第 3 章循序與記憶體（7 個完成 + 1 個空模板）**：[`03/`](../03)
  - [`03/a/Bit.hdl`](../03/a/Bit.hdl)、[`03/a/Register.hdl`](../03/a/Register.hdl)、[`03/a/RAM8.hdl`](../03/a/RAM8.hdl)、[`03/a/RAM64.hdl`](../03/a/RAM64.hdl)
  - [`03/b/RAM512.hdl`](../03/b/RAM512.hdl)、[`03/b/RAM4K.hdl`](../03/b/RAM4K.hdl)、[`03/b/RAM16K.hdl`](../03/b/RAM16K.hdl)
  - ⚠️ [`03/a/PC.hdl`](../03/a/PC.hdl)：**官方空模板 stub**（第 4 週作業範圍明定不含 PC）

```mermaid
flowchart LR
    subgraph C1["Ch1 組合邏輯（無記憶、看現在輸入）"]
        NAND["Nand（唯一原生閘）"] --> NOT["Not / And / Or / Xor"]
        NOT --> MUX["Mux / DMux / 16-bit 匯流排"]
        MUX --> WAY["Or8Way（平衡二元樹）\nMux4/8Way16 / DMux4/8Way"]
    end

    subgraph C2["Ch2 算術電路（二補數計算）"]
        NOT --> HA["HalfAdder"]
        HA --> FA["FullAdder"]
        FA --> ADD16["Add16（16-bit 漣波進位）"]
        ADD16 --> INC16["Inc16（重用 Add16）"]
        ADD16 --> ALU["ALU（6 控制位 + zr/ng）"]
        WAY --> ALU
    end

    subgraph C3["Ch3 循序邏輯（有時脈、能記憶）"]
        DFF["DFF（原生 1-bit 時脈鎖存）"] --> BIT["Bit（Mux + DFF 回授）"]
        BIT --> REG["Register（16 顆 Bit）"]
        REG --> RAM8["RAM8（3-bit 位址）"]
        RAM8 --> RAM64["RAM64（高3選樓、低3選房）"]
        RAM64 --> RAM512["RAM512 → RAM4K → RAM16K"]
        WAY --> RAM8
        WAY --> RAM64
        WAY --> RAM512
    end
```

---

## 3. 直接看你自己的程式碼

### 片段一：`Or8Way.hdl`——你下意識寫出的「平衡二元樹」優化

摘自 [`01/Or8Way.hdl`](../01/Or8Way.hdl)：

```hdl
CHIP Or8Way {
    IN in[8];
    OUT out;

    PARTS:
    // 第一層：相鄰的兩兩做 OR，產生 4 個中間結果
    Or(a=in[0], b=in[1], out=or01);
    Or(a=in[2], b=in[3], out=or23);
    Or(a=in[4], b=in[5], out=or45);
    Or(a=in[6], b=in[7], out=or67);
    
    // 第二層：把上一層的結果再兩兩做 OR，剩 2 個
    Or(a=or01, b=or23, out=or0123);
    Or(a=or45, b=or67, out=or4567);
    
    // 最終決賽：把最後兩個結果 OR 起來，就得到最終輸出囉！
    Or(a=or0123, b=or4567, out=out);
}
```

- **這幾行在幹嘛**：只要 8 條輸入線有任一條是 `1`，輸出就是 `1`。你沒有寫成「`in[0]` 跟 `in[1]` 比完，再一個一個串到 `in[7]`」的單淘汰長蛇陣，而是畫成**錦標賽樹狀圖（4 → 2 → 1）**。
- **為什麼這樣寫超值錢**：雖然總共都用了 **7 顆 `Or` 閘**，但訊號最長要穿過的關卡數（**邏輯深度 / Logic Depth**）從 **7 層降到 3 層**！這顆 `Or8Way` 之後會被直接接在 `ALU` 判斷 `zr`（是否為零）的尾端，樹狀結構能直接縮短關鍵路徑（Critical Path）的傳播延遲。

---

### 片段二：`ALU.hdl`——只用 6 條控制線變出 18 種運算的魔術

摘自 [`02/ALU.hdl`](../02/ALU.hdl)：

```hdl
    // 1. 處理 x 路線 (zx, nx)
    Mux16(a=x, b=false, sel=zx, out=x1);
    Not16(in=x1, out=notx1);
    Mux16(a=x1, b=notx1, sel=nx, out=x2);

    // 2. 處理 y 路線 (zy, ny)
    Mux16(a=y, b=false, sel=zy, out=y1);
    Not16(in=y1, out=noty1);
    Mux16(a=y1, b=noty1, sel=ny, out=y2);

    // 3. 核心運算 (f)
    And16(a=x2, b=y2, out=xAndy);
    Add16(a=x2, b=y2, out=xAddy);
    Mux16(a=xAndy, b=xAddy, sel=f, out=fOut);

    // 4. 處理輸出 (no) 與判定負數 (ng)
    Not16(in=fOut, out=notFOut);
    Mux16(a=fOut, b=notFOut, sel=no, out=out, out[15]=ng, out[0..7]=low8, out[8..15]=high8);

    // 5. 判零 (zr)
    Or8Way(in=low8, out=orLow);
    Or8Way(in=high8, out=orHigh);
    Or(a=orLow, b=orHigh, out=notZr);
    Not(in=notZr, out=zr);
```

- **這幾行在幹嘛**：把 Hack ALU 拆成五條超乾淨的流水線：
  1. **前處理 `x`、`y`**：`zx`/`zy` 決定要不要把輸入清空成 `0`（`false`）；`nx`/`ny` 決定要不要逐位反相。
  2. **雙引擎並算再挑結果**：`And16` 跟 `Add16` **同時**在算，最後用 `Mux16(..., sel=f)` 決定要哪一個結果。硬體跟軟體最大的差別就在這——硬體沒有 `if` 跳過不算，而是**兩條路都算好、最後再用多工器選一條輸出**。
  3. **輸出分接（Fan-out）技巧**：看第 4 步那行 `Mux16(..., out=out, out[15]=ng, out[0..7]=low8, out[8..15]=high8);`！因為 Hack HDL 規定**晶片自己的 `OUT` 腳位不能再被內部拿去當輸入**，所以你不能寫 `Not(in=out[15], ...)`，必須在同一個輸出腳位上同時拉出內部線 `low8`、`high8` 與最高位元 `out[15]=ng`。
  4. **判負與判零**：二補數中負數的最高位（bit 15）一定是 `1`，所以 `ng` 根本不用電路、直接接線即可；`zr` 則是把低 8 位與高 8 位各丟一顆 `Or8Way` 再 `Or` 起來（只要有任何一位是 `1` 就是非零），最後加一顆 `Not` 翻成「全為零才是 `1`」。

---

### 片段三：`Bit.hdl`——怎麼讓沒有記憶的邏輯閘「記住東西」？

摘自 [`03/a/Bit.hdl`](../03/a/Bit.hdl)：

```hdl
CHIP Bit {
    IN in, load;
    OUT out;

    PARTS:
    Mux(a=dffOut, b=in, sel=load, out=muxOut);
    DFF(in=muxOut, out=out, out=dffOut);
}
```

- **這幾行在幹嘛**：光有一顆 `DFF`（Data Flip-Flop）是不夠的，因為 `DFF` 每個時脈週期都會無條件把輸入吃進去蓋掉舊值（`out(t) = in(t-1)`）。你想要的是「**只有 `load=1` 才更新，否則死守舊值**」。
- **為什麼非這樣寫不可**：你在 `DFF` 前面加了一顆 `Mux`，把 `DFF` 自己的輸出 `dffOut` **拉回** `Mux` 的 `a` 腳位（**回授迴路 / Feedback Loop**）：
  - `load = 0` → `Mux` 選舊值 `dffOut` 餵回 `DFF` → 下個週期值保持不變。
  - `load = 1` → `Mux` 選新值 `in` 餵進 `DFF` → 下個週期更新成新值。
- **如果不這樣寫會怎樣**：如果忘了這條回授線，暫存器每過 1 個時脈資料就消失，整台電腦完全沒辦法保存變數。

---

### 片段四：`RAM64.hdl` 與 `RAM16K.hdl`——郵遞區號式的階層定址

摘自 [`03/a/RAM64.hdl`](../03/a/RAM64.hdl)：

```hdl
    // 第一步：用高 3 位元 (address[3..5]) 決定要把 load 訊號送到哪一棟 RAM8 大樓
    DMux8Way(in=load, sel=address[3..5], a=load0, b=load1, c=load2, d=load3, e=load4, f=load5, g=load6, h=load7);

    // 第二步：8 棟 RAM8 大樓，把低 3 位元 (address[0..2]) 傳給大樓找對應房間
    RAM8(in=in, load=load0, address=address[0..2], out=out0);
    ...
    RAM8(in=in, load=load7, address=address[0..2], out=out7);

    // 第三步：用同樣的高 3 位元 (address[3..5])，把選中大樓的資料送出來
    Mux8Way16(a=out0, b=out1, c=out2, d=out3, e=out4, f=out5, g=out6, h=out7, sel=address[3..5], out=out);
```

- **這幾行在幹嘛**：像寄信寫郵遞區號一樣，把 6-bit 位址切成兩段：
  - **高位 `address[3..5]`（3 bits = 8 種）**：負責「選哪一棟 `RAM8` 大樓」。寫入時靠 `DMux8Way` **只讓被選中的那一棟收到 `load=1`**（其餘 7 棟收到 `0`，防誤寫）；讀出時靠 `Mux8Way16` 只接通那一棟的輸出。
  - **低位 `address[0..2]`（3 bits = 8 種）**：直接廣播給 8 棟大樓，進到目標大樓後選「哪一間 `Register` 房間」。
- **往上擴充完全同一個套路**：`RAM512`（9-bit：`[6..8]` 選 8 棟 `RAM64`）→ `RAM4K`（12-bit：`[9..11]` 選 8 棟 `RAM512`）→ 到 **`RAM16K.hdl`** 要注意！`16K = 4 × 4K`，所以位址只有 **14 bits**，你用的是 **`DMux4Way` + 4 顆 `RAM4K` + `Mux4Way16`**，高位切的是 `address[12..13]`（2 bits），低位是 `address[0..11]`（12 bits）！

---

## 4. 這關最容易被問倒的 3 個核心觀念／踩坑點

### 踩坑點 1：為什麼沒有減法器，ALU 靠 `zx/nx/zy/ny/f/no` 就能算出 `x - y`？
這正是你在 [`作業(圖片)/ALU習題.jpg`](../作業%28圖片%29/ALU習題.jpg) 親手推導過的題目！
在二補數系統裡，一個數取反相（逐位 NOT）滿足恆等式：
$$\bar{x} = -x - 1$$
當控制訊號設為 `zx=0, nx=1, zy=0, ny=0, f=1, no=1` 時：
1. `x` 取反相變成 $\bar{x} = -x - 1$，`y` 維持不變。
2. `f=1` 做加法：$\bar{x} + y = -x - 1 + y$。
3. `no=1` 把結果再取反相：$\overline{\bar{x} + y} = -(-x - 1 + y) - 1 = x + 1 - y - 1 = x - y$！
同理，利用迪摩根定律（你手繪的 [`作業(圖片)/迪摩根定律.jpg`](../作業%28圖片%29/迪摩根定律.jpg)），設定 `nx=1, ny=1, f=0, no=1` 時算出 $\overline{\bar{x} \cdot \bar{y}} = x \mid y$，連 `Or` 閘都不用另外擺進 ALU！

### 踩坑點 2：`Inc16.hdl` 直接重用 `Add16` 會埋下什麼伏筆？
打開你的 [`02/Inc16.hdl`](../02/Inc16.hdl)，你寫的是：
```hdl
Add16(a = in, b[0] = true, b[1..15] = false, out = out);
```
這樣寫在功能測試上 100% 正確、而且只需一行超簡潔！但因為 `Add16` 裡面串了 15 顆 `FullAdder`（每顆由兩個 `HalfAdder` + 一個 `Or` 組成），進位必須從 bit 0 像骨牌一樣一路傳到 bit 15（**漣波進位 / Ripple-Carry**）。第 3 章我們跑 EDA 合成時，這個寫法會跟官方解答產生非常有趣的 PPA 對比！

### 踩坑點 3（防老師抽考急救包）：`PC.hdl` 為什麼是空的？如果現在要你講出 `PC` 的原理怎麼答？
- **先誠實交代邊界**：第 4 週課堂範圍明定為「第 3 章（不含 PC）」，所以 [`03/a/PC.hdl`](../03/a/PC.hdl) 是官方空模板，第 7 週 [`05/CPU.hdl`](../05/CPU.hdl) 是呼叫內建 `PC`。
- **立刻展現你懂原理**：`PC`（Program Counter）其實就是「**一顆 16-bit `Register` ＋ 一顆 `Inc16` ＋ 三顆串起來的 `Mux16`**」，核心考點是**優先權順序（`reset > load > inc > keep`）**！
  - 因為最後一關的 `Mux16` 擁有最高話語權，所以串接順序要**由低優先權往高優先權排**：
    1. 最裡面先選要不要 `+1`：`Mux16(a=regOut, b=incOut, sel=inc, out=afterInc)`
    2. 再選要不要跳躍載入 `in`：`Mux16(a=afterInc, b=in, sel=load, out=afterLoad)`
    3. 最外層（最高優先權）選要不要歸零：`Mux16(a=afterLoad, b=false, sel=reset, out=nextPC)`
    4. 最後塞進永遠 `load=true` 的 `Register(in=nextPC, load=true, out=out, out=regOut)`！
  - 你只要把這個「**最後一顆 Mux 權力最大，所以 `reset` 擺最後**」講出來，老師絕對點頭！

---

## 5. 上台 30 秒口語講法

> 「硬體地基這三章，我只用最底層的 `Nand` 跟 `DFF` 一路蓋到 `ALU` 跟 `RAM16K`。像在寫 `Or8Way` 時我用了三層的**平衡二元樹**把延遲從 7 層壓到 3 層；在 `ALU` 裡用 6 條控制線搭配**二補數反相恆等式**，只靠加法跟 AND 就能做出加減與 OR 共 18 種運算；而在記憶體部分，我用 `Mux + DFF` 做回授鎖存，再透過高位 `DMux`、低位廣播的**階層定址**把 16-bit 暫存器一路疊成 `RAM16K`。」

**必抓 3 個關鍵字**：`平衡二元樹（邏輯深度）`、`二補數 6 控制位`、`階層定址（高位選模組、低位選暫存器）`

---

[🏠 回到總目錄](./README.md) ｜ [下一章：機器語言、手繪推導與 Hack Computer ➡](./ch02_machine_and_cpu_ch4_to_ch5.md)

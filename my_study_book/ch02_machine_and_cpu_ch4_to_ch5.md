# 第 2 章：身體成型——機器語言、手繪推導與 Hack Computer（Ch4–Ch5）

## 1. 一句話先搞懂這關在幹嘛

這一關把前面做出來的零件（`ALU`、`Register`、`RAM16K`）**真正接成一台能讀程式、能算乘法、能看懂鍵盤、能畫螢幕的完整電腦（`Computer.hdl`）**。

如果說第 1 章是在造引擎跟油箱，這一關就是畫出整台車的線路藍圖（第 6 週手繪推導）、組裝出方向盤跟油門（`CPU.hdl` 與 `Memory.hdl`），並且親自開著它跑完兩支低階組合語言測試程式（`Mult.asm`、`Fill.asm`）。

---

## 2. 檔案地圖與資料流

- **第 4 章機器語言（2 個手寫 `.asm`）**：[`04/`](../04)
  - [`04/mult/Mult.asm`](../04/mult/Mult.asm)：用重複加法算出 `R2 = R0 × R1`
  - [`04/fill/Fill.asm`](../04/fill/Fill.asm)：輪詢 `KBD (RAM[24576])`，有按鍵塗黑、沒按鍵塗白整個螢幕（8,192 words）
- **第 6 週手繪電路與公式推導**：[`作業(圖片)/`](../作業%28圖片%29) 與 [`05/`](../05)
  - [`迪摩根定律.jpg`](../作業%28圖片%29/迪摩根定律.jpg)、[`ALU電路圖.jpg`](../作業%28圖片%29/ALU電路圖.jpg)、[`ALU習題.jpg`](../作業%28圖片%29/ALU習題.jpg)、[`05/846405874_2094841488066284_1739689786206131867_n.jpg`](../05/846405874_2094841488066284_1739689786206131867_n.jpg)（Hack CPU 完整手繪控制圖）
- **第 5 章計算機架構（3 個核心 `.hdl`）**：[`05/`](../05)
  - [`05/Memory.hdl`](../05/Memory.hdl)：統一 15-bit 位址空間（`RAM16K` + `Screen` + `Keyboard`）
  - [`05/CPU.hdl`](../05/CPU.hdl)：解碼 16-bit A/C 指令、驅動 `A`/`D`/`ALU`/`PC`
  - [`05/Computer.hdl`](../05/Computer.hdl)：把 `ROM32K`、`CPU`、`Memory` 三大塊接成完整哈佛架構電腦

```mermaid
flowchart LR
    ROM["ROM32K\n（存放 .hack 指令）"] -- "instruction[16]" --> CPU["CPU.hdl\n（解碼 + ALU + A/D + PC）"]
    CPU -- "pc[15]（下一條指令位址）" --> ROM
    CPU -- "outM[16], writeM, addressM[15]" --> MEM["Memory.hdl\naddress[13..14] 分流"]
    MEM -- "inM[16]（讀出的資料）" --> CPU

    subgraph MMIO["Memory.hdl 內部 15-bit 位址切割"]
        RAM["00 / 01 → RAM16K\n0 ～ 16383"]
        SCR["10 → Screen\n16384 ～ 24575"]
        KBD["11 → Keyboard\n24576"]
    end
    MEM --- MMIO
```

---

## 3. 直接看你自己的程式碼

### 片段一：`Mult.asm`——為什麼一定要先歸零 `R2` 並複製 `R1` 到 `i`？

摘自 [`04/mult/Mult.asm`](../04/mult/Mult.asm)：

```asm
@2
M=0          // 先把 R2 歸零

@1
D=M
@i
M=D          // 把 R1 複製到計數器變數 i

(LOOP)
@i
D=M
@END
D;JEQ        // i == 0 時跳出（先檢查！所以 0×N 也不會多加一次）

@0
D=M
@2
M=M+D        // R2 = R2 + R0

@i
M=M-1        // i = i - 1

@LOOP
0;JMP
```

- **這幾行在幹嘛**：Hack ALU 沒有乘法指令，你用迴圈把 `R0` 累加 `R1` 次放進 `R2`。
- **為什麼非這樣寫不可（如果不這樣寫會發生什麼災難）**：
  1. **開頭 `@2 / M=0`**：官方測資 `Mult.tst` 故意在執行前把 `R2` 設成 `-1`！如果你沒先歸零，算出來全部會少 1。
  2. **複製 `R1` 到 `@i` 而不是直接扣 `R1`**：`Mult.tst` 規定運算過程**不能破壞原本的輸入 `R0`、`R1`**，如果你直接 `M=M-1` 扣 `R1`，就算 `R2` 算對了也會被測資抓包失敗。
  3. **先判斷 `D;JEQ` 再加（前測式迴圈）**：這樣遇到 `R1 = 0` 時會直接跳 `@END`，結果正確維持 `0`。

---

### 片段二：`Fill.asm`——雙層迴圈與「指標間接定址（`A=M`）」

摘自 [`04/fill/Fill.asm`](../04/fill/Fill.asm)：

```asm
(LOOP)
    @KBD
    D=M
    @BLACK
    D;JGT       // 如果有按鍵 (RAM[24576] > 0)，跳到 BLACK
...
(FILL_START)
    @COLOR
    M=D         // 存顏色：0 (全白) 或 -1 (1111111111111111 全黑)

    @SCREEN     // 16384
    D=A
    @pointer
    M=D         // pointer = 16384

    @8192       // 512*256 / 16 = 8192 個 word
    D=A
    @count
    M=D

(DRAW_LOOP)
    @count
    D=M
    @LOOP
    D;JEQ       // 8192 格畫完，回到外層重新監聽鍵盤

    @COLOR
    D=M
    @pointer
    A=M         // ★ 關鍵：把 pointer 裡面「存的位址」載入 A 暫存器！
    M=D         // 寫入 RAM[pointer] = COLOR

    @pointer
    M=M+1
    @count
    M=M-1
    @DRAW_LOOP
    0;JMP
```

- **這幾行在幹嘛**：外層 `(LOOP)` 不斷輪詢記憶體映射的鍵盤位址 `@KBD`（24576），決定這次要塗 `0`（白）還是 `-1`（二補數 16 個 1 = 全黑）；內層 `(DRAW_LOOP)` 從 `16384` 開始連續寫 8,192 個 word。
- **最容易考倒的 3 行（`@pointer` → `A=M` → `M=D`）**：這就是組合語言裡的**指標解參考（`*pointer = color`）**！
  - `@pointer` 時，`M` 指的是變數 `pointer` 自己所在的格子（例如 `RAM[17]`）。
  - 執行 `A=M` 之後，`A` 變成 `16384`（螢幕起點），下一行的 `M=D` 才會真正寫到 `RAM[16384]`！如果少了 `A=M`，你只會把顏色一直覆寫進變數 `pointer` 自己，螢幕完全不會動。

---

### 片段三：`Memory.hdl`——用最高 2 個 bit 完美切開 RAM、螢幕與鍵盤

摘自 [`05/Memory.hdl`](../05/Memory.hdl)：

```hdl
CHIP Memory {
    IN in[16], load, address[15];
    OUT out[16];

    PARTS:
    DMux4Way(in=load, sel=address[13..14], a=loadram1, b=loadram2, c=loadscreen, d=loadkbd);
    Or(a=loadram1, b=loadram2, out=loadram);
    
    RAM16K(in=in, load=loadram, address=address[0..13], out=ramout);
    Screen(in=in, load=loadscreen, address=address[0..12], out=screenout);
    Keyboard(out=kbdout);
    
    Mux4Way16(a=ramout, b=ramout, c=screenout, d=kbdout, sel=address[13..14], out=out);
}
```

- **這幾行在幹嘛**：Hack 的位址空間是 15 bits（`0..32767`），看最高兩位 `address[13..14]` 的二進位值就秒懂你的設計：
  - **`00`（`0..8191`）與 `01`（`8192..16383`）**：都是 `RAM16K`！所以你用 `Or(a=loadram1, b=loadram2, out=loadram)` 合併寫入訊號，讀出時 `Mux4Way16` 的 `a`、`b` 都接 `ramout`。
  - **`10`（`16384..24575`）**：剛好 8,192 個 word，全部對應 `Screen`（低 13 位 `address[0..12]` 剛好定址 8K）！
  - **`11`（`24576` 起）**：對應唯讀的 `Keyboard`（所以 `loadkbd` 故意不接，因為鍵盤不能被軟體寫入）。
- **為什麼設計得這麼剛好**：這不是巧合，而是電腦架構裡經典的 **Memory-Mapped I/O（記憶體映射 I/O）** —— 硬體故意把螢幕擺在 $2^{14} = 16384$、鍵盤擺在 $2^{14}+2^{13} = 24576$，讓你只用一顆 `DMux4Way` 跟一顆 `Mux4Way16` 就能完成位址解碼，連比較器都省了！

---

### 片段四：`CPU.hdl`——整顆處理器最關鍵的防呆控制邏輯

摘自 [`05/CPU.hdl`](../05/CPU.hdl)：

```hdl
    Not(in=instruction[15], out=isA);
    Not(in=isA, out=isC);

    And(a=isC, b=instruction[5], out=ALUtoA);
    Mux16(a=instruction, b=outALU, sel=ALUtoA, out=inA);
    
    Or(a=isA, b=ALUtoA, out=loadA);
    ARegister(in=inA, load=loadA, out=outA, out[0..14]=addressM);

    Mux16(a=outA, b=inM, sel=instruction[12], out=inAM);

    And(a=isC, b=instruction[4], out=loadD);
    DRegister(in=outALU, load=loadD, out=outD);

    ALU(x=outD, y=inAM, zx=instruction[11], nx=instruction[10], zy=instruction[9],
        ny=instruction[8], f=instruction[7], no=instruction[6],
        out=outALU, out=outM, zr=zr, ng=ng);

    And(a=isC, b=instruction[3], out=writeM);

    // 跳躍條件判斷
    Or(a=zr, b=ng, out=zrOrNg);
    Not(in=zrOrNg, out=pos);
    And(a=instruction[0], b=pos, out=jgt);
    And(a=instruction[1], b=zr, out=jeq);
    And(a=instruction[2], b=ng, out=jlt);
    Or(a=jgt, b=jeq, out=jge);
    Or(a=jge, b=jlt, out=jumpCondition);

    And(a=isC, b=jumpCondition, out=loadPC);
    PC(in=outA, load=loadPC, inc=true, reset=reset, out[0..14]=pc);
```

- **這幾行在幹嘛**：C-指令的 16 個 bit 結構是 `1 1 1 a c1 c2 c3 c4 c5 c6 d1 d2 d3 j1 j2 j3`（對應 `instruction[15..0]`）：
  - `instruction[15]` 決定是 A-指令（`0`）還是 C-指令（`1`）。
  - `instruction[12]`（`a` 位元）決定 ALU 的 `y` 輸入要吃 `outA` 還是 `inM`。
  - `instruction[11..6]` 直接對應 ALU 的 6 條控制線 `zx, nx, zy, ny, f, no`。
  - `instruction[5..3]`（`d1, d2, d3`）決定 ALU 結果要寫入 `A`、`D`、`M` 哪幾個目的地。
  - `instruction[2..0]`（`j1, j2, j3`）分別比對 `<0 (ng)`、`=0 (zr)`、`>0 (pos)`，只要任一成立就準備跳躍。
- **如果不加 `And(a=isC, ...)` 會發生什麼災難？**
  - 這是全 CPU 最大的地雷！想像你執行一條 A-指令 `@7`（二進位 `0000000000000111`）：它的最後三個 bit 剛好是 `111`（在 C-指令裡代表無條件跳躍 `JMP`）！
  - 如果你沒把 `writeM`、`loadD`、`ALUtoA`、`loadPC` 全部跟 `isC` 做 `And` 閘鎖住，那執行 `@7` 時 CPU 會把位址的 bit 當成控制訊號，**當場亂寫記憶體、亂蓋 D 暫存器、甚至瞬間亂跳躍飛走**！

---

## 4. 這關最容易被問倒的 3 個核心觀念／踩坑點

### 踩坑點 1：對照你手繪的 CPU 圖（[`05/846405874_..._n.jpg`](../05/846405874_2094841488066284_1739689786206131867_n.jpg)）和實際 [`CPU.hdl`](../05/CPU.hdl) 的微小差異
這是一個超加分的細節！你手繪圖上標的控制式幾乎跟 `CPU.hdl` 一模一樣（`A` 的 load 寫 $I_{15}' + (I_{15}\cdot I_5)$、`D` 寫 $I_{15}\cdot I_4$、`writeM` 寫 $I_{15}\cdot I_3$、`PC` 寫 $I_{15}\cdot(I_2\cdot ng + I_1\cdot zr + I_0\cdot \overline{zr}\cdot \overline{ng})$），只有兩顆 `Mux16` 的 `sel` 有一點差別：
1. **A 暫存器前方的 `Mux16`**：手繪圖寫 `sel = I15`，而 `CPU.hdl` 寫 `sel = ALUtoA (isC & instruction[5])`。兩者都對！因為只有在 `isA=1`（`I15=0`）或 `isC & d1=1` 時 `loadA` 才會打開，其他時候 `A` 根本不載入，`Mux` 選什麼無所謂。
2. **`outA` vs `inM` 的 `Mux16`**：手繪圖寫 `I15 & I12`，`CPU.hdl` 精簡成直接接 `sel = instruction[12]`——因為當 `isA=1` 時，`writeM`、`loadD`、`ALUtoA`、`loadPC` 全部被 `isC=0` 鎖死了，ALU 算出來的東西不會影響任何狀態，直接接 `instruction[12]` 還能省一顆 `And` 閘！

### 踩坑點 2：為什麼 `Computer.hdl` 是「哈佛架構（Harvard Architecture）」而不是馮紐曼架構？
打開你的 `Computer.hdl`，它只有 3 行零件：`ROM32K`、`CPU`、`Memory`。
- 指令存在獨立的 **`ROM32K`**（唯讀、走 `pc` 和 `instruction` 匯流排）；資料存在獨立的 **`Memory`**（讀寫、走 `addressM`、`inM`、`outM` 匯流排）。
- 好處是**同一個時脈週期可以同時抓下一條指令、又讀寫資料記憶體**，沒有「指令跟資料搶同一條記憶體匯流排」的馮紐曼瓶頸，所以 Hack CPU 能做到**單週期（Single-Cycle）每條指令 1 個 clock 完成**！

### 踩坑點 3：為什麼 `CPU.hdl` 裡 `outM` 跟 `writeM` 是組合邏輯，但 `addressM` 和 `pc` 是循序邏輯？
- `outM` 直接連到 `ALU` 輸出、`writeM` 直接連到 `And(isC, instruction[3])`，都是組合邏輯，所以**當下這個週期**就會送到 `Memory` 的 `in` 跟 `load` 腳位，等這個週期的時脈邊緣（`tock`）一到，`Memory` 才會真正寫入。
- 而 `addressM` 是 `ARegister` 的輸出、`pc` 是 `PC` 的輸出，它們裡頭有 `DFF`，所以當指令改寫了 `A` 或觸發跳躍時，**新值要到下一個時脈週期才會生效**——這樣才不會在同一個週期內把正在讀寫的位址或正在執行的指令突然切掉！

---

## 5. 上台 30 秒口語講法

> 「第 4 到第 5 章我把硬體正式組裝成一台完整的 Hack 電腦。我先用組合語言寫了乘法 `Mult` 和鍵盤填色 `Fill`，體會沒有乘法器跟直接操作 `RAM[24576]` 記憶體映射 I/O 的運作方式；接著先手繪推導控制公式，再寫出 `Memory`、`CPU` 和 `Computer`。裡面最核心的防呆是用最高位元 `isC` 去 `And` 鎖住所有的寫入與跳躍訊號，避免 A-指令的位址被誤判成控制位，最後用 `ROM` 跟 `Memory` 分離的哈佛架構跑過官方所有硬體測試。」

**必抓 3 個關鍵字**：`記憶體映射 I/O（address[13..14]）`、`isC 防誤寫與誤跳躍`、`哈佛架構（ROM 與 Memory 分離）`

---

[⬅ 上一章：地基 Ch1–3](./ch01_hardware_ch1_to_ch3.md) ｜ [🏠 回到總目錄](./README.md) ｜ [下一章：IC EDA 實驗 ➡](./ch03_ic_eda_experiment.md)

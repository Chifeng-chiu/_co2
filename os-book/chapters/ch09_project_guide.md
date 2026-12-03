# 第 9 章：Project 12 實戰開發與測試指南

> 「不要一次寫完 8 個類別。**一次只換一顆螺絲，其餘的先用原廠零件。**」
> —— 本章核心策略

---

## 9.1 專案結構：你會拿到什麼、要交什麼

### 9.1.1 官方專案資料夾

```
   projects/12/
   ├── Math.jack          ← 你要實作
   ├── Memory.jack        ← 你要實作
   ├── Array.jack         ← 你要實作
   ├── String.jack        ← 你要實作
   ├── Screen.jack        ← 你要實作
   ├── Output.jack        ← 你要實作
   ├── Keyboard.jack      ← 你要實作
   ├── Sys.jack           ← 你要實作
   ├── MathTest.jack      ← 官方測試程式（不用改）
   ├── MemoryTest.jack
   ├── ArrayTest.jack
   ├── StringTest.jack
   ├── ScreenTest.jack
   ├── OutputTest.jack
   ├── KeyboardTest.jack
   └── SysTest.jack
```

### 9.1.2 工具鏈

| 工具 | 用途 | 位置 |
|---|---|---|
| **JackCompiler** | `.jack` → `.vm` | `tools/JackCompiler.bat`（或 `.sh`） |
| **VMTranslator** | `.vm` → `.asm` | `tools/VMTranslator.bat` |
| **VM Emulator** | 執行 `.vm`，**內建 OS** | `tools/VMEmulator.bat` |
| **CPU Emulator** | 執行 `.asm`，**無內建 OS** | `tools/CPUEmulator.bat` |
| **OS 參考實作** | 其餘 7 個類別的 `.vm` | `tools/os/*.vm` |

---

## 9.2 核心策略：各個擊破（Divide and Conquer）

### 9.2.1 為何不能「一次寫完 8 個」？

想像你一次寫完 8 個類別，然後執行 `Pong`，結果畫面一片黑。請問 bug 在哪裡？

- `Screen.drawPixel` 位址算錯？
- `Output.printChar` 字型表建錯？
- `Memory.alloc` 回傳重疊區塊？
- `Math.multiply` 溢位？
- `Sys.init` 順序錯？
- `String.setInt` 遞迴爆掉？

**8 個類別、數千行程式碼，任何一個錯都會讓畫面全黑。** 這就是「整合除錯」的噩夢。

### 9.2.2 「一次只換一顆螺絲」

Project 12 的官方設計允許你**一次只替換一個類別**，其餘 7 個用**內建 OS**（VM Emulator 自帶）或**官方編譯好的 `.vm`**（CPU Emulator 用）。因為：

> **OS 是一份「介面契約」，只要你的類別簽章與行為符合契約，內部怎麼寫都無所謂。**

所以測試 `Math` 時，你只需要：

```
   你的 Math.vm  +  內建的 Memory / Screen / Output / String / Array / Keyboard / Sys
```

其餘 7 個類別由 VM Emulator 的內建 OS 提供。這樣一來，**bug 一定在你的 `Math` 裡**，除錯範圍從「數千行」縮小到「數百行」。

```
   ┌─────────────────────────────────────────────────────┐
   │  測試 Math 時的載入組合                               │
   │                                                     │
   │  ┌─────────────┐   ┌─────────────────────────────┐  │
   │  │ 你的 Math    │ + │ 內建：Memory, Array, String │  │
   │  │  .vm        │   │ Screen, Output, Keyboard,   │  │
   │  │             │   │ Sys                          │  │
   │  └─────────────┘   └─────────────────────────────┘  │
   │         ↑                                           │
   │   唯一可能出錯的地方                                  │
   └─────────────────────────────────────────────────────┘
```

### 9.2.3 開發順序：從「依賴最少」到「依賴最多」

還記得第 1 章的依賴圖嗎？建議順序是：

```
   Math → Array → Memory → String → Screen → Output → Keyboard → Sys
    ↑       ↑        ↑         ↑        ↑        ↑         ↑        ↑
   最獨立  依賴   依賴 Array  依賴    依賴     依賴      依賴      依賴
          Memory  Memory     Array   Memory   String    Output   全部
```

| 順序 | 類別 | 為何此時做 | 測試方式 |
|---|---|---|---|
| 1 | `Math` | 只依賴 `Array.new`（可用內建） | 腳本比對 |
| 2 | `Array` | 只依賴 `Memory.alloc`（可用內建） | 腳本比對 |
| 3 | `Memory` | 核心，但可用內建 `Math` 輔助 | 腳本比對 |
| 4 | `String` | 依賴 `Array`、`Math`（都已自製或內建） | 腳本比對 |
| 5 | `Screen` | 依賴 `Memory`、`Math` | 視覺檢查 |
| 6 | `Output` | 依賴 `Screen`、`String` | 視覺檢查 |
| 7 | `Keyboard` | 依賴 `Output`、`String` | 互動檢查 |
| 8 | `Sys` | 依賴全部 | 整合測試 |

**這個順序不是唯一的。** 你也可以先做 `Memory`（因為它是核心），但 `Memory` 的測試需要 `Math` 輔助（算位址），所以先做 `Math` 會比較順。

> 💡 **給 impatient 的人**：如果你想快點看到畫面，可以先做 `Screen`（用內建 `Math`、`Memory`），畫一條線，獲得成就感，再回頭補 `Math`。**順序自由，但一次只換一個。**

---

## 9.3 雙重測試工作流

### 9.3.1 流程 A：VM Emulator（快速迭代）

**適用時機**：開發階段、單類別測試。

```
   ┌──────────────┐     ┌──────────────┐     ┌──────────────────┐
   │ 你的 .jack   │ ──▶ │ JackCompiler │ ──▶ │ .vm 檔            │
   │ + 測試 Main  │     │              │     │ (你的 + Main)     │
   └──────────────┘     └──────────────┘     └────────┬─────────┘
                                                       │
                                                       ▼
                                              ┌──────────────────┐
                                              │ VM Emulator      │
                                              │ （內建 OS 補齊）  │
                                              └──────────────────┘
```

**步驟**：

1. 把你的 `Math.jack` 與測試用的 `MathTest.jack`（或自寫的 `Main.jack`）放在**同一個資料夾**。
2. 執行 `JackCompiler` 編譯整個資料夾 → 產生 `Math.vm`、`MathTest.vm`。
3. 用 VM Emulator 開啟該資料夾。
4. 執行程式。**缺少的 7 個 OS 類別會由 VM Emulator 的內建 OS 自動補上。**

```
   projects/12/test_math/
   ├── Math.jack        ← 你的實作
   ├── MathTest.jack    ← 測試程式（含 Main.main）
   ├── Math.vm          ← 編譯產物
   └── MathTest.vm      ← 編譯產物
```

> ⚠️ **關鍵陷阱：內建 OS 會「遮蓋」你的 bug**。如果你把類別命名錯（例如 `Maths.jack`），或 `Math.vm` 沒有被載入，VM Emulator 會**安靜地使用內建 Math**，測試照樣通過——但你的程式其實沒被測到。**請確認載入清單中有你的 `.vm`，且函式呼叫真的跳到你的程式碼**（可在 VM Emulator 中單步追蹤）。

### 9.3.2 流程 B：CPU Emulator（完整驗證）

**適用時機**：交件前、整合測試。

```
   ┌──────────────┐     ┌──────────────┐     ┌──────────────────┐
   │ 你的 8 個    │ ──▶ │ JackCompiler │ ──▶ │ 8 個 .vm          │
   │ .jack        │     │              │     │                  │
   └──────────────┘     └──────────────┘     └────────┬─────────┘
                                                       │
                     ┌──────────────────┐              │
                     │ tools/os/*.vm    │──────────────┤
                     │ （其餘 7 個參考） │              │
                     └──────────────────┘              │
                                                       ▼
                                              ┌──────────────────┐
                                              │ VMTranslator     │
                                              │ （整個資料夾）    │
                                              └────────┬─────────┘
                                                       │
                                                       ▼
                                              ┌──────────────────┐
                                              │ 單一 .asm        │
                                              └────────┬─────────┘
                                                       │
                                                       ▼
                                              ┌──────────────────┐
                                              │ CPU Emulator     │
                                              │ （無內建 OS）     │
                                              └──────────────────┘
```

**步驟**：

1. 把你要測的類別（例如 `Math.jack`）編譯成 `Math.vm`。
2. 從 `tools/os/` 複製其餘 7 個 `.vm`（`Memory.vm`、`Array.vm`、`String.vm`、`Screen.vm`、`Output.vm`、`Keyboard.vm`、`Sys.vm`）到同一個資料夾。
3. 把測試程式的 `.vm` 也放進去。
4. 執行 `VMTranslator` 指向**整個資料夾**，產生一個 `.asm`。
5. 用 CPU Emulator 載入 `.asm`，執行。

**為何要這樣做？** 因為 CPU Emulator 只認機器碼，**沒有內建 OS**。所有 `call Math.multiply` 都必須在 `.asm` 裡有對應的函式實作，否則會跳到位址 0 或垃圾。

> ⚠️ **陷阱：`.vm` 檔名與類別名必須一致**。VM Translator 會把 `Math.vm` 裡的 `function Math.multiply 2` 翻譯成 `Math.multiply` 標籤。若檔名是 `math.vm`（小寫），或類別名拼錯，連結會失敗。**Jack 是大小寫敏感的。**

### 9.3.3 兩種流程的比較

| 面向 | VM Emulator | CPU Emulator |
|---|---|---|
| 速度 | 快（高階 VM 指令） | 慢（機器碼逐條） |
| 內建 OS | ✅ 有 | ❌ 沒有 |
| 除錯資訊 | VM 層級（函式名、變數） | 機器碼層級（暫存器、PC） |
| 適用 | 單類別開發 | 整合驗證 |
| 風險 | 內建 OS 可能遮蓋 bug | 必須補齊所有 `.vm` |

**建議工作流**：**先用 VM Emulator 把每個類別測到綠燈，最後再用 CPU Emulator 跑一次完整整合。** 不要一開始就用 CPU Emulator，否則你會花大量時間在「補 `.vm` 檔」與「看機器碼」上。

---

## 9.4 測試分組：互動組 vs. 腳本組

8 個類別可以依「測試方式」分成兩組：

### 9.4.1 腳本自動比對組：`Math`、`Memory`、`Array`

這三個類別**沒有畫面、沒有互動**，最適合用 `.tst` + `.cmp` 自動比對。

**測試腳本結構**（以 `Math` 為例）：

```
// MathTest.tst（概念示意）
load MathTest.asm,
output-file MathTest.out,
compare-to MathTest.cmp,
output-list RAM[8000]%D2.6.2;

// 初始化
set RAM[8000] 0;

repeat 1000 {
    // 從 ROM 讀取測試案例、執行、把結果寫到 RAM[8000]
    // （實際語法依官方 .tst 為準）
    output;
}
```

**運作原理**：

1. 測試程式（`MathTest.jack`）把每個測試的**結果**寫到固定的 RAM 位址（例如 `RAM[8000]`）。
2. `.tst` 腳本在每個測試後執行 `output;`，把 `RAM[8000]` 的值印到 `.out`。
3. `.cmp` 檔包含期望值。
4. 模擬器自動比對 `.out` 與 `.cmp`，顯示 `Comparison failure` 或 `Success`。

```
   ┌──────────────┐     ┌──────────────┐     ┌──────────────┐
   │ MathTest.jack│ ──▶ │ 寫入 RAM[8000]│ ──▶ │ .tst output  │
   └──────────────┘     └──────────────┘     └──────┬───────┘
                                                     │
                                          ┌──────────▼──────────┐
                                          │ 比對 .cmp            │
                                          │ ✅ Success / ❌ Fail │
                                          └─────────────────────┘
```

> ⚠️ **陷阱：測試程式的 RAM 位址是固定的**。官方測試通常用 `RAM[8000]` 以後的區域。若你的 `Memory.alloc` 把 Heap 一路推到 `8000` 以上，測試結果會被覆寫。**測試 `Memory` 時，請確認 Heap 沒有越界到測試區。**

### 9.4.2 互動／視覺組：`Screen`、`Output`、`String`、`Keyboard`、`Sys`

這些類別**有畫面或需要使用者輸入**，難以用 `.cmp` 自動比對（除非你把螢幕記憶體 dump 出來）。

| 類別 | 測試方式 | 觀察重點 |
|---|---|---|
| `Screen` | 手動視覺 | 線是否直、圓是否圓、邊界是否正確 |
| `Output` | 手動視覺 | 字型是否正確、換行、退格 |
| `String` | **混合**：字串內容可用 `.cmp`，但 `printString` 需視覺 | `intValue` / `setInt` 可用腳本 |
| `Keyboard` | 手動互動 | 按鍵是否回顯、退格是否正確 |
| `Sys` | 整合 | 開機是否成功、halt 是否停住 |

> 💡 **`String` 是「半腳本組」**：`intValue`、`setInt`、`charAt` 這些純資料操作可以寫測試程式把結果寫到 RAM 比對；但 `Output.printString` 的視覺效果只能人工檢查。**建議先測資料操作，再測視覺。**

### 9.4.3 視覺測試的技巧：畫「已知圖形」

不要隨便畫一條線就說「看起來對」。請畫**有明確幾何性質**的圖形：

```
   1. 邊框：drawRectangle(0,0,511,255)
      → 應該剛好貼齊四邊，不能超出或留白

   2. 對角線：drawLine(0,0,511,255)
      → 應該從左上角連到右下角，斜率 1

   3. 圓：drawCircle(256,128,100)
      → 應該置中、左右對稱、上下對稱

   4. 棋盤格：用巢狀迴圈畫 8×8 方格
      → 檢查 drawPixel 的 x/y 定址是否正確
```

```
   ┌─────────────────────────────────────┐
   │  █████████████████████████████████  │  ← 邊框
   │  █                               █  │
   │  █          ╱                    █  │  ← 對角線
   │  █        ╱                      █  │
   │  █      ╱                        █  │
   │  █    ╱                          █  │
   │  █  ╱                            █  │
   │  █████████████████████████████████  │
   └─────────────────────────────────────┘
```

---

## 9.5 除錯症狀對照表

這張表是本章最有價值的部分。**看到症狀，先查對應的類別**：

| 症狀 | 可能原因 | 檢查點 |
|---|---|---|
| 畫面全黑 | `Sys.init` 沒跑完 / `Screen.init` 沒設基底 | `screen` 是否為 16384 |
| 畫面全白，印字沒反應 | `drawPixel` 少了 `16384` | `Memory.poke(16384+addr)` |
| 字是鏡像的 | bit 方向搞反（MSB vs LSB） | `mask = 2^(x%16)`，bit 0 在左 |
| 字重疊、位置錯亂 | `cursorCol/Row` 沒更新 / 換行錯 | `printChar` 的游標推進 |
| 印整數出現亂碼 | `setInt` 遞迴錯 / `divide` 錯 | `Math.divide` 的商 |
| 印 `-32768` 當掉 | `setInt` 無窮遞迴 | 特殊處理 `-32768` |
| `ERR5` | 負的配置大小 | `Memory.alloc` 的 `size < 0` 檢查 |
| `ERR6` | Heap 耗盡 | `alloc` 的 free list / `deAlloc` 是否回收 |
| `ERR3` | 除以零 | `divide` 的 `y=0` 檢查 |
| 程式莫名 crash | `drawPixel` 寫到低位址 | `16384 + address` |
| 鍵盤沒反應 | 沒聚焦 / `keyboard` 位址錯 | `RAM[24576]` |
| 按住鍵連發 | `readChar` 沒等放開 | 等待 `keyPressed()=0` |
| 退格退兩格 | `readChar` 與 `readLine` 都處理 backspace | 只在一處處理 |
| 記憶體重疊 | `alloc` 切割錯 / header 索引錯 | `heap[b-2048]` vs `heap[b]` |
| `Pong` 跑不動 | 某個 OS 類別效能太差 | 先測 `Math`、`Memory` |

---

## 9.6 終極整合測試：把 OS 放進 `Pong`

當 8 個類別都通過單獨測試後，最後一步是**用你的 OS 跑一個真實應用程式**。

### 9.6.1 步驟

1. 複製 `projects/11/Pong/` 到一個新資料夾（例如 `projects/12/Pong_mine/`）。
2. 把 `Pong` 的 `.jack` 檔（`Main.jack`、`Ball.jack`、`Bat.jack`、`PongGame.jack`）與你的 8 個 OS `.jack` 放在一起。
3. 用 `JackCompiler` 編譯整個資料夾 → 產生所有 `.vm`。
4. 用 `VMTranslator` 把整個資料夾轉成一個 `.asm`。
5. 用 CPU Emulator 載入 `.asm`，執行。
6. 玩一場 `Pong`：
   - 球會動嗎？
   - 擋板會隨鍵盤移動嗎？
   - 分數會正確顯示嗎？
   - 碰撞偵測正確嗎？

```
   ┌─────────────────────────────────────────────┐
   │  Pong_mine/                                 │
   │  ├── Main.jack        ← Pong 的入口          │
   │  ├── Ball.jack        ← 球                   │
   │  ├── Bat.jack         ← 擋板                 │
   │  ├── PongGame.jack    ← 遊戲邏輯             │
   │  ├── Math.jack        ← 你的 OS              │
   │  ├── Memory.jack      ← 你的 OS              │
   │  ├── Array.jack       ← 你的 OS              │
   │  ├── String.jack      ← 你的 OS              │
   │  ├── Screen.jack      ← 你的 OS              │
   │  ├── Output.jack      ← 你的 OS              │
   │  ├── Keyboard.jack    ← 你的 OS              │
   │  └── Sys.jack         ← 你的 OS              │
   └─────────────────────────────────────────────┘
```

### 9.6.2 為何 `Pong` 是最嚴苛的測試？

因為 `Pong` 同時壓到**所有 OS 類別**：

| `Pong` 的功能 | 用到的 OS 服務 |
|---|---|
| 畫球、擋板、邊界 | `Screen.drawRectangle`、`drawCircle` |
| 顯示分數 | `Output.printInt`、`String.setInt` |
| 鍵盤控制 | `Keyboard.keyPressed` |
| 碰撞偵測 | `Math.abs`、`Math.multiply` |
| 遊戲迴圈延遲 | `Sys.wait` |
| 物件配置（球、擋板） | `Memory.alloc`、`Array.new` |
| 程式啟動 | `Sys.init`、`Main.main` |

**只要有一個類別有 bug，`Pong` 就會表現異常**——而且症狀往往很明顯（球穿牆、分數亂碼、鍵盤沒反應）。這比任何 `.cmp` 測試都更能暴露整合問題。

> ⚠️ **陷阱：`Pong` 的記憶體用量**。`Pong` 會不斷 `new` 球與擋板物件，若你的 `Memory.deAlloc` 不做事（簡易版），Heap 會在幾秒內耗盡，遊戲突然凍結。**這是測試 `deAlloc` 的最佳時機**：玩久一點，看會不會 `ERR6`。

### 9.6.3 整合測試檢查清單

```
   □ 開機成功，畫面出現 Pong 的初始畫面
   □ 球會移動，且不會穿牆
   □ 擋板可以用鍵盤上下移動
   □ 球撞到擋板會反彈
   □ 分數會增加，且數字正確
   □ 玩 5 分鐘不會 ERR6（記憶體沒漏）
   □ 程式結束後 CPU 停在 halt（不會亂跑）
```

---

## 9.7 常見的「假成功」陷阱

### 9.7.1 內建 OS 遮蓋你的實作

**症狀**：測試通過，但交件後助教說「你根本沒實作」。

**原因**：VM Emulator 載入了內建 OS，而你的 `.vm` 因為檔名錯、類別名錯、或沒被編譯，**根本沒被呼叫**。

**檢查方法**：

1. 在 VM Emulator 的載入清單中，確認你的 `.vm` 有出現。
2. 在函式開頭加一個「明顯的副作用」（例如畫一個紅點），確認執行時有出現。
3. 故意在函式裡寫一個錯誤（例如 `return 999`），確認測試**失敗**——如果測試還是過，代表你的函式沒被呼叫。

> 💡 **「反向測試」**：先故意讓實作錯誤，確認測試會抓到；再把實作改對。這能證明「測試真的在測你的程式」。

### 9.7.2 測試程式自己寫錯

**症狀**：`.cmp` 一直失敗，但你確定理論是對的。

**原因**：測試程式（`Main.jack`）的參數順序錯、期望值算錯、或把 `RAM[8000]` 寫到別的位址。

**檢查方法**：

1. 先用**已知正確的內建 OS** 跑一次測試程式，確認 `.cmp` 會過。
2. 再把內建 OS 換成你的，看是否失敗。
3. 若連內建都失敗，代表**測試程式本身有問題**，不是你的 OS。

### 9.7.3 只看「畫面有東西」就以為成功

**症狀**：畫面有字，但字是錯的；或圓看起來像橢圓。

**原因**：`drawPixel` 的座標計算有小錯（例如 `x/16` 寫成 `x%16`），但整體輪廓還看得出來。

**檢查方法**：畫**對稱圖形**與**已知座標的點**：

```
   drawPixel(0,0)    → 左上角第一顆
   drawPixel(511,0)  → 右上角最後一顆
   drawPixel(0,255)  → 左下角第一顆
   drawPixel(511,255)→ 右下角最後一顆
```

若這四個點有任何一個不對，定址公式就有問題。

---

## 9.8 開發時程建議

| 階段 | 時間 | 目標 |
|---|---|---|
| 第 1 天 | 2–3 小時 | `Math`（乘法、除法、sqrt）+ 腳本測試 |
| 第 2 天 | 2–3 小時 | `Array`、`Memory`（free list）+ 腳本測試 |
| 第 3 天 | 2–4 小時 | `String`（含 `setInt` 邊界）+ 腳本測試 |
| 第 4 天 | 2–3 小時 | `Screen`（pixel、line、circle）+ 視覺測試 |
| 第 5 天 | 2–3 小時 | `Output`（字型、游標）+ 視覺測試 |
| 第 6 天 | 1–2 小時 | `Keyboard`（readChar、readLine、readInt） |
| 第 7 天 | 1 小時 | `Sys`（初始化順序）+ 整合 |
| 第 8 天 | 2–3 小時 | `Pong` 整合、除錯、交件 |

**總計約 15–20 小時**。若你卡在某個類別超過 3 小時，**先跳過，用內建 OS 繼續前進**，之後再回頭——這就是「各個擊破」的精髓。

---

## 9.9 本章小結

1. **一次只換一個類別**，其餘用內建 OS 或官方 `.vm`，把除錯範圍縮到最小。
2. 開發順序：`Math → Array → Memory → String → Screen → Output → Keyboard → Sys`（依賴由少到多）。
3. **VM Emulator 流程**：你的 `.jack` + 測試 `Main` 同資料夾 → 編譯 → 執行，內建 OS 補齊其餘 7 類。
4. **CPU Emulator 流程**：補齊 `tools/os/*.vm` → 編譯 → VM Translator → `.asm` → 執行。
5. 測試分兩組：**腳本組**（`Math`、`Memory`、`Array`）用 `.tst`/`.cmp`；**視覺組**（`Screen`、`Output`、`String`、`Keyboard`、`Sys`）用眼睛與互動。
6. **反向測試**：故意寫錯，確認測試會失敗，證明測試真的在測你的程式。
7. **終極整合**：把 8 個自製 `.vm` 放進 `Pong`，玩 5 分鐘，確認沒有 `ERR6`。

> 下一章，我們把視角拉到最高——從 Hack OS 的「扁平設計」，看見現代作業系統的特權模式、多工、檔案系統與 GPU 加速。

---

[⬅ 上一章：Sys](ch08_sys.md) ｜ [回到目錄](../README.md) ｜ [下一章：終章視角 ➡](ch10_perspective.md)

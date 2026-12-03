# 第 3 章：`Memory` — 直接操控 RAM 與動態 Heap 管理

> 「在 Hack 上，記憶體不是抽象的位址空間，而是**一個看得見、摸得到的 32K 陣列**。」
> —— 本章核心觀察

---

## 3.1 Hack RAM 的完整地圖

Hack 電腦有 32K 個 16-bit 字組（word），位址 `0` 到 `32767`。這塊 RAM 被**硬性約定**切成五個區域：

```
位址      大小      區域名稱              用途
────────────────────────────────────────────────────────────────
    0  ┌────────┐
       │        │
       │ 0–255  │  Static / Pointers     R0–R15、靜態變數、OS 指標
       │        │  （編譯器配置 static 變數於此）
  255  ├────────┤
       │        │
       │256–2047│  Stack                 VM 的堆疊（SP 從 256 往上長）
       │        │  共 1792 words
 2047  ├────────┤
       │        │
       │2048–   │  Heap                 動態配置區（malloc 的來源）
       │16383   │  共 14336 words
16383  ├────────┤
       │        │
       │16384–  │  Screen               512×256 單色像素（8KB = 8192 words）
       │24575   │  每 word 16 像素
24575  ├────────┤
       │ 24576  │  Keyboard             單一 word：按鍵碼
24576  ├────────┤
       │        │
       │24577–  │  Unused               未使用（可擴充）
       │32767   │
32767  └────────┘
```

```
        RAM 視覺化（每個格子是一個 16-bit word）
   ┌────┬────┬────┬────┬─────┬─────┬─────┬─────┬─────┬─────┐
   │ R0 │ R1 │ R2 │... │Stack│Stack│...  │Heap │Heap │ ... │
   │    │    │    │    │ base│     │     │ base│     │     │
   └────┴────┴────┴────┴─────┴─────┴─────┴─────┴─────┴─────┘
   0    1    2        256        2047  2048        16383
   └──── 0–255 ────┘ └── 256–2047 ──┘ └──── 2048–16383 ────┘
```

**三個關鍵常數**（本書會反覆出現）：

| 常數 | 值 | 意義 |
|---|---|---|
| `HEAP_BASE` | `2048` | Heap 起始位址 |
| `HEAP_SIZE` | `14336` | Heap 總字數（`16384 - 2048`） |
| `SCREEN_BASE` | `16384` | 螢幕基底位址 |
| `KBD_ADDR` | `24576` | 鍵盤映射位址 |

> ⚠️ **為何 Stack 從 256 開始？** 因為位址 `0–255` 保留給 R0–R15 與**靜態變數**。VM Translator 會把 `static` 變數配置在 `16 + n` 之類的位置（依實作），而 `SP`（Stack Pointer）初始值固定是 `256`。這個「256」是 VM 契約的一部分，寫死在 `ROM[0]` 的啟動碼裡（見第 8 章）。

---

## 3.2 `Memory` 類別的完整 API

```
class Memory {
    function void init()
    function int  peek(int address)
    function void poke(int address, int value)
    function int  alloc(int size)
    function void deAlloc(int object)
}
```

| 函式 | 功能 | 複雜度 |
|---|---|---|
| `init()` | 初始化 `ram`、`heap`、`freeList` | $O(1)$ |
| `peek(addr)` | 讀取 `RAM[addr]` | $O(1)$ |
| `poke(addr, val)` | 寫入 `RAM[addr]` | $O(1)$ |
| `alloc(size)` | 從 Heap 配置 `size` 個字 | $O(k)$，$k$ = free list 長度 |
| `deAlloc(obj)` | 回收區塊 | $O(1)$ |

---

## 3.3 最酷的 Hack：把整個 RAM 當成一個陣列

### 3.3.1 問題：Jack 沒有指標

在 C 裡，我們可以寫 `*(int*)0x4000 = 42` 直接寫入記憶體。但 Jack **沒有指標型別**，也沒有 `Memory.poke` 這種「特權指令」。那 `peek`/`poke` 要怎麼實作？

答案藏在 Jack 的**弱型別（weakly typed）**特性裡。

### 3.3.2 Jack 的陣列其實只是「基底位址 + 偏移」

在 Jack 中，`arr[i]` 會被編譯器展開成：

```
push arr        // 把 arr 的值（一個位址）推上堆疊
push i
add             // arr + i
pop pointer 1   // 設定 THAT = arr + i
push that 0     // 讀取 *(arr + i)
```

換句話說，**`arr` 本身只是一個整數**，代表陣列的起始位址。編譯器不會檢查 `arr` 是否真的指向合法記憶體。

### 3.3.3 魔法：`let ram = 0;`

```
class Memory {
    static Array ram;
    static Array heap;
    static int freeList;

    function void init() {
        let ram  = 0;        // ★ 把「位址 0」當成陣列基底
        let heap = 2048;     // ★ 把「位址 2048」當成 Heap 陣列基底
        let freeList = 2048;
        ...
    }

    function int peek(int address) {
        return ram[address];       // 等價於 RAM[address]
    }

    function void poke(int address, int value) {
        let ram[address] = value;  // 等價於 RAM[address] = value
    }
}
```

因為 `ram = 0`，所以 `ram[address]` 展開後就是 `*(0 + address)`，也就是**絕對位址 `address`**。整個 32K RAM 瞬間變成一個巨大的 Jack 陣列。

同樣地，`heap = 2048` 讓 `heap[k]` 等價於 `RAM[2048 + k]`。這正是下一節免費串列（Free List）的實作基礎。

```
        ram = 0                          heap = 2048
   ┌──────────────┐                 ┌──────────────┐
   │ ram[0]   → 0 │                 │ heap[0]→2048 │
   │ ram[1]   → 1 │                 │ heap[1]→2049 │
   │ ...          │                 │ ...          │
   │ram[2048]→2048│  ◀── 同一個位置 ──▶  │ heap[0]→2048 │
   │ ...          │                 │ ...          │
   │ ram[32767]   │                 │ heap[14335]  │
   └──────────────┘                 └──────────────┘
        ↑                                  ↑
   絕對定址（absolute）              相對定址（relative to 2048）
```

> ⚠️ **實作陷阱（極重要）**：`ram[address]` 與 `heap[k]` 是**兩套不同的索引系統**。
> - `ram[address]`：`address` 是**絕對位址**（0–32767）。
> - `heap[k]`：`k` 是**相對於 2048 的偏移**（0–14335）。
>
> 兩者的換算關係是：
> ```
> heap[k]  ≡  ram[2048 + k]
> ram[a]   ≡  heap[a - 2048]     （當 a ≥ 2048）
> ```
> 如果你在 `alloc` 裡想讀「區塊 `block` 的 next 欄位」，正確寫法是 `heap[block - 2048]`，**不是** `heap[block]`（那會讀到 `RAM[block + 2048]`，完全錯位）。這個 bug 非常隱蔽，因為它不會崩潰，只會讀到垃圾值，導致 free list 神祕地斷裂。

### 3.3.4 為何 `let ram = 0;` 不會被編譯器擋下來？

因為 Jack 的編譯器**不做型別檢查**。`ram` 宣告為 `Array`，但 `0` 是 `int` 常數。在 Jack 的語意裡，`Array` 只是一種「慣例上的標記」，編譯器照樣把它當成一個 16-bit 值編譯。這在現代語言會被拒絕（C# 的 `unsafe`、Rust 的 `transmute` 都要明示），但在 Hack 上，這是**官方認可的技巧**。

> 💡 **延伸思考**：這種「用位址整數假裝陣列」的做法，本質上就是 C 的指標算術。Jack 沒有指標語法，卻保留了指標的語意——這正是「弱型別」的雙面刃：方便，但容易寫出無法除錯的程式。

---

## 3.4 Heap 管理：從「假的」到「真的」

### 3.4.1 簡易版：只推動指標，`deAlloc` 不做事

Project 12 的第一個里程碑，通常是一個「會配置、不會回收」的版本：

```
class Memory {
    static Array heap;
    static int freeList;

    function void init() {
        let heap = 2048;
        let freeList = 2048;
        return;
    }

    function int alloc(int size) {
        var int block;
        let block = freeList;
        let freeList = freeList + size;   // 一直往後推
        return block;
    }

    function void deAlloc(int object) {
        return;                            // 什麼都不做
    }
}
```

```
   配置前:  freeList
             ↓
   ┌────┬────┬────┬────┬────┬────┬────┐
   │    │    │    │    │    │    │    │
   └────┴────┴────┴────┴────┴────┴────┘
   2048

   alloc(3) 後:
             freeList
                  ↓
   ┌────┬────┬────┬────┬────┬────┬────┐
   │ ▓  │ ▓  │ ▓  │    │    │    │    │
   └────┴────┴────┴────┴────┴────┴────┘
   2048         ↑
             回傳 2048（資料起點）

   alloc(2) 後:
                       freeList
                            ↓
   ┌────┬────┬────┬────┬────┬────┬────┐
   │ ▓  │ ▓  │ ▓  │ ▓  │ ▓  │    │    │
   └────┴────┴────┴────┴────┴────┴────┘
```

**問題**：`deAlloc` 不做事，所以 Heap 只會越來越少。對 `Pong` 這種會反覆產生 `String` 物件的程式，很快就會耗盡 14336 個字。這只能拿來跑「一次性」的測試。

### 3.4.2 真實版：鏈結串列 Free List

真正的 Heap 管理需要記錄「哪些區塊是空的」。Hack OS 採用最經典的 **Free List（空閒串列）**：把每一個空閒區塊的**前兩個 word** 當作標頭（header）：

```
       一個空閒區塊的結構（base = 區塊起始位址）
       ┌─────────────────────────────────────────┐
       │  base+0 : next   → 下一個空閒區塊的位址   │  ← 2-word overhead
       │  base+1 : size   → 本區塊可用的字數       │
       ├─────────────────────────────────────────┤
       │  base+2 : data[0]                       │
       │  base+3 : data[1]                       │
       │  ...                                    │
       │  base+1+size : data[size-1]             │
       └─────────────────────────────────────────┘
```

- `next = 0` 代表「這是串列的最後一塊」。
- `size` 是**資料區**的字數，**不含** 2 個標頭字。

初始化時，整個 Heap 就是一個巨大的空閒區塊：

```
    init():
    heap[0] = 0;          // next = 0（沒有下一塊）
    heap[1] = 14334;      // size = 16384 - 2048 - 2 = 14334
    freeList = 2048;
```

```
   freeList = 2048
        ↓
   ┌──────────┬──────────┬──────────────────────────────┐
   │ next = 0 │ size =   │                              │
   │          │ 14334    │      14334 words 空閒         │
   └──────────┴──────────┴──────────────────────────────┘
   2048       2049       2050                       16383
```

### 3.4.3 Free List 的視覺化

假設經過幾次配置與回收後，Heap 裡有三個空閒區塊 A、B、C：

```
   freeList
      ↓
   ┌─────────┐    ┌─────────┐    ┌─────────┐
   │ A: next ├───▶│ B: next ├───▶│ C: next │───▶ 0
   │    size │    │    size │    │    size │
   ├─────────┤    ├─────────┤    ├─────────┤
   │  free   │    │  free   │    │  free   │
   │  space  │    │  space  │    │  space  │
   └─────────┘    └─────────┘    └─────────┘
   低位址 ───────────────────────────────▶ 高位址
```

**注意**：Free List 是**單向**的，而且**不保證位址遞增**。`deAlloc` 通常把區塊插在串列**前端**，所以串列順序反映的是「回收順序」，不是「位址順序」。這一點對 First-Fit / Best-Fit 的行為有重大影響。

---

## 3.5 `alloc(size)`：切割區塊

### 3.5.1 演算法

```
function int alloc(int size) {
    var int block, prev, blockSize, data, remainder;

    if (size < 0) {
        do Sys.error(5);                      // 負大小：ERR5
    }

    let block = freeList;
    let prev = 0;

    while (block <> 0) {
        let blockSize = heap[block - 2048 + 1];   // 讀 size 欄位

        if (blockSize >= size) {                  // 至少裝得下（含剛好裝滿）
            let data = block + 2;                 // 回傳資料區起點

            if (blockSize - size >= 2) {          // 剩餘夠放新標頭 → 切割
                let remainder = block + size + 2;

                // 1) 把這塊的 size 改成「已配置大小」
                let heap[block - 2048 + 1] = size;

                // 2) 在後面建立剩餘的空閒區塊
                let heap[remainder - 2048]     = heap[block - 2048];       // 繼承 next
                let heap[remainder - 2048 + 1] = blockSize - size - 2;     // 剩餘大小

                // 3) 把前一個節點（或 freeList）接到剩餘區塊
                if (prev = 0) {
                    let freeList = remainder;
                } else {
                    let heap[prev - 2048] = remainder;
                }
            } else {
                // 剩不到 2 個字，放不下新標頭 → 整塊給出去（最多浪費 1 字）
                let heap[block - 2048 + 1] = blockSize;
                if (prev = 0) {
                    let freeList = heap[block - 2048];
                } else {
                    let heap[prev - 2048] = heap[block - 2048];
                }
            }
            return data;
        }
        let prev = block;
        let block = heap[block - 2048];           // 前進到下一塊
    }

    do Sys.error(6);     // Heap 耗盡：ERR6
    return 0;
}
```

### 3.5.2 切割前後對比

假設 free list 只有一塊，`size = 100`，要求配置 `alloc(20)`：

```
   切割前：
   freeList = 2048
        ↓
   ┌──────────┬──────────┬─────────────────────────────────────┐
   │ next = 0 │ size=100 │         100 words 空閒               │
   └──────────┴──────────┴─────────────────────────────────────┘
   2048       2049       2050                                 2149

   切割後（配置 20 words）：
   freeList = 2070
        ↓
   ┌──────────┬──────────┬────────────┬──────────┬──────────┬──────────────┐
   │ (舊 header，已配置區) │  data[0..19] │ next=0   │ size=78  │  78 words    │
   │ next=??  │ size=20  │            │          │          │              │
   └──────────┴──────────┴────────────┴──────────┴──────────┴──────────────┘
   2048       2049       2050        2069 2070      2071      2072        2149
   └──────── 已配置（回傳 2050）────────┘ └──────── 剩餘空閒區塊 ────────┘

   算術檢查：
     配置區總長 = size + 2 = 22 words（2048..2069）
     剩餘起點   = 2048 + 20 + 2 = 2070
     剩餘大小   = 100 - 20 - 2 = 78  ✅
```

### 3.5.3 First-Fit vs. Best-Fit

| 策略 | 做法 | 優點 | 缺點 |
|---|---|---|---|
| **First-Fit** | 從 `freeList` 頭開始，找到**第一個**夠大的區塊就切 | $O(1)$ 期望、實作簡單、速度快 | 低位址容易碎片化 |
| **Best-Fit** | 掃完整條串列，選**最小但夠大**的區塊 | 碎片較少、空間利用率高 | 每次都 $O(k)$，且留下許多「剛好不能用」的小洞 |
| **Next-Fit** | 從上次配置點繼續找（環狀） | 分散碎片 | 實作較複雜 |

課本採用 **First-Fit**（找到就 return），因為：

1. Hack 的 Heap 只有 14KB，串列通常很短。
2. First-Fit 的平均效能最好（研究顯示約 90% 的請求在第一塊就成功）。
3. Best-Fit 反而容易產生大量「碎片化的小洞」，對之後的大請求不利。

```
   First-Fit：看到 A 夠大就切，不管 B 是否更合適
   ┌─────┬─────┬─────┬─────┐
   │ A ✓ │ B ✓ │ C   │ D   │   → 切 A
   │ 50  │ 200 │ 30  │ 10  │
   └─────┴─────┴─────┴─────┘

   Best-Fit：掃完，選「夠大且最小」的 B
   ┌─────┬─────┬─────┬─────┐
   │ A   │ B ✓ │ C   │ D   │   → 切 B（200）
   │ 50  │ 55  │ 30  │ 10  │
   └─────┴─────┴─────┴─────┘
```

### 3.5.4 索引陷阱再強調

這是 Project 12 最常見的 bug 來源。請把這張表貼在螢幕旁：

| 你想要 | 錯誤寫法 | 正確寫法 | 為什麼 |
|---|---|---|---|
| 讀區塊 `b` 的 next | `heap[b]` | `heap[b - 2048]` | `heap` 基底是 2048 |
| 讀區塊 `b` 的 size | `heap[b + 1]` | `heap[b - 2048 + 1]` | 同上 |
| 用絕對位址讀 | `heap[a]` | `ram[a]` | `ram` 基底是 0 |
| 從資料指標 `obj` 找 header | `heap[obj - 2]` | `ram[obj - 2]` | `obj` 是絕對位址 |

> ⚠️ **實作陷阱**：如果你混用 `ram` 與 `heap`，程式**不會編譯錯誤**，只會在執行時讀到錯位的資料。症狀通常是「free list 走一走跳到 0」或「alloc 回傳荒謬的位址」。建議**全程只用 `ram[]` 做絕對定址**，或**全程只用 `heap[]` 並記得減 2048**，不要混著寫。

### 3.5.5 邊界：剛好裝滿與「剩不到一個標頭」

這裡有兩個常被忽略的邊界：

1. **剛好裝滿（`blockSize = size`）**：若你把條件寫成 `blockSize >= size + 2`，這塊明明夠用，卻會被判定為「不夠大」而跳過，最後錯誤地回報 `ERR6`。**正確做法是先檢查 `blockSize >= size`**，再決定要不要切割。
2. **剩餘空間放不下新標頭（`0 < blockSize - size < 2`）**：切割需要 2 個字放 `next` 與 `size`，若只剩 1 個字，硬切會產生畸形區塊。此時應把**整塊**配置出去（最多浪費 1 個資料字），而不是切出一個無法使用的碎片。

上面 `alloc` 的 `if (blockSize - size >= 2)` 就是同時處理這兩個邊界：夠大就配置，剩餘 ≥ 2 才切，否則整塊給出。

---

## 3.6 `deAlloc(object)`：回收與碎片化

### 3.6.1 最簡單的回收：插到串列前端

```
function void deAlloc(int object) {
    // object 是「資料區起點」，標頭在 object-2 / object-1
    let ram[object - 2] = freeList;   // 新區塊的 next = 舊串列頭
    let freeList = object - 2;        // freeList 指向新區塊的標頭
    return;
}
```

```
   回收前：
   freeList = 2048
        ↓
   ┌──────────┬──────────┐
   │ next=0   │ size=... │
   └──────────┴──────────┘

   deAlloc(3000) 後（假設 3000 是某個資料起點）：
   freeList = 2998
        ↓
   ┌──────────┬──────────┐    ┌──────────┬──────────┐
   │ next=2048│ size=... │───▶│ next=0   │ size=... │
   └──────────┴──────────┘    └──────────┴──────────┘
   2998       2999            2048       2049
```

**關鍵觀察**：`deAlloc` 不需要知道 `size`，因為區塊的 `size` 欄位在 `alloc` 時就已經寫好，回收時原封不動保留。這就是為什麼 `alloc` 一定要把 header 的 `size` 設成「已配置大小」——否則 `deAlloc` 之後這塊記憶體的大小就錯了。

> ⚠️ **實作陷阱**：`deAlloc` 傳入的是 `object`（資料起點），不是區塊起點。所以標頭是 `object - 2`（next）與 `object - 1`（size）。如果你寫成 `object`，會把使用者的第一筆資料覆蓋掉。

### 3.6.2 碎片化（Fragmentation）

Free List 最大的敵人是**外部碎片（external fragmentation）**：

```
   配置 A(10), B(20), C(10)，然後釋放 A 和 C：

   ┌────┬────┬────┬────┬────┬────┐
   │ A  │ B  │ C  │    │    │    │
   │free│used│free│    │    │    │
   │ 10 │ 20 │ 10 │        空閒     │
   └────┴────┴────┴────┴────┴────┘
     ↑         ↑
   空洞      空洞

   現在要求 alloc(25)：
   A(10) 不夠、C(10) 不夠 → 雖然總空閒有 10+10+... 但「不連續」
   → 配置失敗（即使總量足夠）
```

這就是為什麼**總空閒量 ≠ 可配置量**。Hack 沒有 MMU，無法用分頁（paging）把不連續的實體頁映射成連續的虛擬位址，所以只能靠**合併（coalescing）**或**碎片整理（defragmentation）**。

### 3.6.3 合併（Coalescing）：把相鄰空洞黏起來

標準的 `deAlloc` 只把區塊插到前端，**不做合併**。這會讓碎片越來越嚴重。改善做法是：回收時檢查「前一個」與「後一個」實體區塊是否也是空的，若是就合併。

```
   合併前：
   ┌────┬────┬────┐
   │free│free│free│   三塊相鄰空洞
   │ 10 │ 20 │ 30 │
   └────┴────┴────┘

   合併後：
   ┌──────────────┐
   │     free     │   一塊 60 words 的空洞
   │      60      │
   └──────────────┘
```

代價是：`deAlloc` 從 $O(1)$ 變成 $O(k)$（要掃串列找鄰居），而且需要知道「實體相鄰」的區塊位址，而不只是串列順序。

### 3.6.4 碎片整理（Defragmentation）：把資料搬在一起

另一種思路是**定期壓縮**：把所有已配置的區塊往低位址搬，讓空閒空間集中到高位址。

```
   整理前：
   ┌────┬────┬────┬────┬────┐
   │ A  │free│ B  │free│ C  │
   └────┴────┴────┴────┴────┘

   整理後：
   ┌────┬────┬────┬─────────┐
   │ A  │ B  │ C  │  大空洞  │
   └────┴────┴────┴─────────┘
```

**問題**：搬動資料會讓所有指向該區塊的**指標失效**。在 C 裡這幾乎不可能安全做到（除非有 handle/間接指標）；在 Jack 裡更慘，因為 `String`、`Array` 內部都直接存絕對位址。所以 Hack OS **不做** defragmentation，這是它的設計限制。

> 💡 **延伸思考**：現代 JVM / .NET 的 GC 能做到壓縮式回收，是因為它們**掌控所有物件參考**（可更新指標），而且有 **handle table** 或 **moving GC** 的機制。Hack OS 沒有這種基礎設施，所以只能忍受碎片。

---

## 3.7 初始化順序：為何 `Memory.init()` 必須最早？

`Sys.init()` 的初始化順序是（詳見第 8 章）：

```
Memory.init() → Math.init() → Screen.init() → Output.init() → Keyboard.init() → Main.main()
```

為什麼 `Memory` 一定要最先？

因為**其他所有類別的 `init()` 都會呼叫 `Array.new()` 或 `Memory.alloc()`**：

| 類別 | `init()` 裡的配置 |
|---|---|
| `Math.init()` | `Array.new(16)` 存 `twoToThe` |
| `Screen.init()` | 無（但之後繪圖會用 `Memory.poke`） |
| `Output.init()` | `Array.new(127)` 存 `charMaps` 指標 |
| `Keyboard.init()` | 無 |
| `String.new()` | `Array.new(maxLength)` |

如果 `Memory.init()` 沒先跑，`freeList` 還是 0，`alloc` 會立刻走到 `while (block <> 0)` 之外，觸發 `Sys.error(6)`（Heap 耗盡）——但此時 `Sys` 還沒初始化，可能連錯誤訊息都印不出來，直接死當。

```
   ┌──────────────────────────────────────────────┐
   │  Sys.init() 的正確順序                        │
   │                                              │
   │  1. Memory.init()  ← 建立 freeList            │
   │  2. Math.init()    ← 需要 Array.new(16)       │
   │  3. Screen.init()  ← 設定顏色狀態              │
   │  4. Output.init()  ← 需要 Array.new(127)      │
   │  5. Keyboard.init()← 無配置                    │
   │  6. Main.main()    ← 使用者程式               │
   └──────────────────────────────────────────────┘
```

---

## 3.8 測試策略

`Memory` 屬於**腳本自動比對組**，因為它沒有互動、沒有畫面。典型的測試方式是：

1. 寫一個 `Main.jack`，依序呼叫 `Memory.alloc` / `deAlloc`，把回傳位址與 header 內容 `poke` 到已知的 RAM 位址（例如 `RAM[8000]`）。
2. 用 `.tst` 腳本讀取 `RAM[8000]`，與 `.cmp` 期望檔比對。

**必測案例**：

| 案例 | 檢查點 |
|---|---|
| `alloc(-1)` | 是否觸發 `ERR5`（負大小） |
| `alloc(0)` | 是否回傳合法位址（不 crash） |
| 連續 `alloc` 直到耗盡 | 是否觸發 `ERR6` |
| `alloc` 後 `deAlloc` 再 `alloc` | 是否重用同一塊 |
| 切割後的 header | `size` 是否正確、`next` 是否正確 |
| 邊界 `size = 14334` | 是否成功配置整個 Heap |

> ⚠️ **測試陷阱**：官方測試腳本可能會**直接讀取 RAM 的絕對位址**來驗證 header。請確認你的 `heap` 基底是 2048，且 header 偏移正確（`block` 與 `block+1`），否則測試會以「數值不符」失敗，而不是崩潰——這會讓你誤以為是演算法錯，其實只是索引偏移。

---

## 3.9 本章小結

1. Hack RAM 分五區：`0–255`（static）、`256–2047`（stack）、`2048–16383`（heap）、`16384–24575`（screen）、`24576`（keyboard）。
2. **`let ram = 0;`** 利用 Jack 弱型別，把整個 RAM 變成陣列；`heap = 2048` 則是相對定址。
3. Heap 每個區塊有 **2-word overhead**：`next` 與 `size`；`size` **不含**標頭。
4. `alloc` 用 **First-Fit**：先檢查 `blockSize >= size`，剩餘 ≥ 2 才切割；切割後剩餘區塊繼承 `next`。
5. `deAlloc` 把區塊插到 free list 前端，**不合併**，因此會有碎片。
6. **索引陷阱**：`heap[b]` ≠ `ram[b]`；`heap[b]` = `ram[2048 + b]`。
7. `Memory.init()` 必須最先執行，因為其他類別的 `init()` 都要配置記憶體。

> 下一章，我們把視角從「記憶體」轉向「像素」——看 `Screen` 類別如何用一個 16-bit word 控制 16 個像素，並用純加減法畫出直線與圓。

---

[⬅ 上一章：Math](ch02_math.md) ｜ [回到目錄](../README.md) ｜ [下一章：Screen ➡](ch04_screen.md)

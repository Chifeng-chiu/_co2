# 第 5 章：翻譯第二關——第 11 週雙模 VM 轉譯器（Ch7–Ch8）

## 1. 一句話先搞懂這關在幹嘛

如果直接把高階語言 Jack 一步翻成 Hack 組合語言，編譯器會複雜到爆炸，而且換一顆 CPU 整套編譯器都要重寫；**VM 轉譯器（VM Translator）把「抽象的堆疊虛擬機指令（`.vm`）」翻譯成「真實 Hack 組合語言（`.asm`）**，幫你把「物件與函式呼叫的世界」跟「暫存器與記憶體指標的世界」漂亮地切開。

沒有這一關，你的 Jack 編譯器產出的 `.vm` 檔就只能在官方 VM Emulator 裡跑，永遠進不了你自己組的 Hack CPU。

---

## 2. 檔案地圖與資料流

你的專案位於 [`08/vmtranslator/`](../08/vmtranslator)（⚠️ 再次提醒：本機作業資料夾裡的外部課程參考庫 `co/` **不是**你寫的檔案！）：

- [`08/vmtranslator/VMTranslator.py`](../08/vmtranslator/VMTranslator.py)：CLI 進入點，自動辨識「單一 `.vm` 檔（無 Bootstrap）」或「整個資料夾專案（偵測到 `Sys.vm` 才自動加 Bootstrap）」
- [`08/vmtranslator/parser.py`](../08/vmtranslator/parser.py)：詞法與指令分類器，支援全部 9 種 VM 指令型別（`C_ARITHMETIC` ～ `C_CALL`）
- [`08/vmtranslator/code_writer.py`](../08/vmtranslator/code_writer.py)：核心翻譯引擎，負責 8 種記憶體區段、比較跳躍、函式呼叫 Stack Frame 與 `return` 現場還原
- [`08/vmtranslator/web_demo.py`](../08/vmtranslator/web_demo.py) + [`08/vmtranslator/web/translator.js`](../08/vmtranslator/web/translator.js)：雙引擎網頁示範——既有 Python 本地伺服器，又把 `parser.py` + `code_writer.py` **逐行移植成純前端 JS 版**，產出與 Python **位元組完全一致**的 `.asm`
- 本機另有自動化單元測試 `test_translator.py.py`（驗證單檔／多檔、`static` 隔離、scoped label、以及 `R14` 儲存順序）

```mermaid
flowchart TD
    IN["輸入來源\n單一 .vm 檔 或 專案資料夾"] --> CHECK{"是資料夾 且 含 Sys.vm？"}
    CHECK -- "是（多檔專案）" --> BOOT["寫入 Bootstrap\nSP = 256; call Sys.init 0"]
    CHECK -- "否（單檔 / 無 Sys.vm）" --> LOOP
    BOOT --> LOOP["逐檔切換 set_file_name(stem)\n確保 static 變成 FileName.index"]
    LOOP --> PARSE["Parser 逐行拆解 9 種 VM 指令"]
    PARSE --> CW["CodeWriter 展開成 Hack Assembly"]
    CW --> ASM["單一合併 .asm 輸出檔"]
```

---

## 3. 直接看你自己的程式碼

### 片段一：`VMTranslator.py`——什麼時候該加 Bootstrap、什麼時候絕對不能加？

摘自 [`08/vmtranslator/VMTranslator.py`](../08/vmtranslator/VMTranslator.py)（第 65–96 行）：

```python
    if os.path.isfile(source):
        vm_files = [source]
        output_file = os.path.splitext(source)[0] + ".asm"
        bootstrap = False
    elif os.path.isdir(source):
        vm_files = get_vm_files(source)
        directory_name = os.path.basename(source)
        output_file = os.path.join(source, directory_name + ".asm")
        bootstrap = any(
            os.path.basename(vm_file).lower() == "sys.vm" for vm_file in vm_files
        )
    ...
    writer = CodeWriter(output_file)
    try:
        if bootstrap:
            writer.write_init()

        for vm_file in vm_files:
            base_name = os.path.splitext(os.path.basename(vm_file))[0]
            writer.set_file_name(base_name)
            translate_commands(Parser(vm_file), writer)
    finally:
        writer.close()
```

- **這幾行在幹嘛**：
  - 單檔測資（像第 7 章的 `SimpleAdd.vm`、`BasicTest.vm` 或第 8 章的 `SimpleFunction.vm`）是由測試腳本 `.tst` 手動幫你設好 `SP`、`LCL`、`ARG`，裡面**根本沒有 `Sys.init`**！如果硬插 Bootstrap，組譯器會找不到 `Sys.init` 或直接跳錯。
  - 只有當輸入是**資料夾且包含 `Sys.vm`**（例如 `FibonacciElement`、`NestedCall`、`StaticsTest` 或完整 Jack 程式）時，才呼叫 `writer.write_init()` 寫入 `@256 / D=A / @SP / M=D` + `call Sys.init 0`。
  - 每切一個 `.vm` 檔就呼叫 `writer.set_file_name(base_name)`，把 `static 0` 翻成 `@Class1.0`、`@Class2.0`，徹底避免跨檔案靜態變數互踩（而且還順手把 `_current_function` 重設成空字串）。

---

### 片段二：`code_writer.py` 的 `_write_pop()`——為什麼 `local/argument/this/that` 一定要借 `R13`？

摘自 [`08/vmtranslator/code_writer.py`](../08/vmtranslator/code_writer.py)（第 199–215 行）：

```python
        if segment in self._SEGMENT_POINTERS:
            base = self._SEGMENT_POINTERS[segment]
            self._write(
                "@" + str(index),
                "D=A",
                "@" + base,
                "D=D+M",    # D = 目標位址 (base + index)
                "@R13",
                "M=D",      # ★ 先把目標位址存進 R13！
                "@SP",
                "AM=M-1",   # SP-- 且 A 指向剛彈出的值
                "D=M",      # D = 要寫入的值
                "@R13",
                "A=M",      # 把目標位址取回 A
                "M=D",      # *target = D
            )
            return
```

- **這幾行在幹嘛**：執行像 `pop local 2` 時，你要同時知道「目標位址 `LCL + 2`」跟「堆疊頂端彈出來的值」，但 Hack CPU 只有一顆 `D` 暫存器跟一顆 `A` 暫存器，**沒辦法同時抱著「位址」跟「資料」去操作記憶體**！
- **為什麼非借 `R13` 不可**：先算出目標位址存進轉譯器專用暫存 `R13`，騰出 `A` 和 `D` 去堆疊把值 `pop` 進 `D`，再把 `R13` 載回 `A` 寫入 `M=D`。另外你還善用了 `AM=M-1` 這種**雙目的地 C-指令**，一個時脈就把 `SP` 減 1 同時更新 `A` 指標，省下多餘指令！

---

### 片段三：`code_writer.py` 的 `write_call()` 與 Stack Frame 佈局

摘自 [`08/vmtranslator/code_writer.py`](../08/vmtranslator/code_writer.py)（第 291–340 行）：

```python
    def write_call(self, function_name, n_args):
        return_label = self._new_return_label()   # 例如 Main.calc$ret.0

        # 1. Push 返回位址
        self._write("@" + return_label, "D=A", "@SP", "A=M", "M=D", "@SP", "M=M+1")

        # 2. 保存呼叫者的 4 個區段指標：LCL, ARG, THIS, THAT
        for register in ("LCL", "ARG", "THIS", "THAT"):
            self._write("@" + register, "D=M", "@SP", "A=M", "M=D", "@SP", "M=M+1")

        # 3. 重新定位被呼叫者的 ARG = SP - 5 - nArgs，LCL = SP
        self._write(
            "@SP", "D=M", "@5", "D=D-A", "@" + str(n_args), "D=D-A",
            "@ARG", "M=D",
            "@SP", "D=M", "@LCL", "M=D",
        )

        # 4. 跳進目標函式，並在後面放返回標籤
        self._write("@" + function_name, "0;JMP", "(" + return_label + ")")
```

這段程式碼在 RAM 裡建立的 **Stack Frame（堆疊框架）** 長這樣（口試時畫給老師看秒殺全場）：

```text
低位址  │  arg 0          │  ← 新的 ARG 指這裡（= 新 SP - 5 - nArgs）
        │  ...            │
        │  arg (nArgs-1)  │
        ├─────────────────┤
        │  retAddr        │  ← endFrame - 5（★ 0 參數時，這裡跟 ARG 重疊！）
        │  saved LCL      │  ← endFrame - 4
        │  saved ARG      │  ← endFrame - 3
        │  saved THIS     │  ← endFrame - 2
        │  saved THAT     │  ← endFrame - 1
        ├─────────────────┤
        │  local 0        │  ← 新的 LCL（也是 return 時的 endFrame）
        │  ...            │
高位址  │  working stack  │  ← SP 往上長
```

---

### 片段四（全章最高能救命細節）：`write_return()` 為什麼一定要先把 `retAddr` 存進 `R14`？

摘自 [`08/vmtranslator/code_writer.py`](../08/vmtranslator/code_writer.py)（第 342–399 行）：

```python
    def write_return(self):
        # R13 = endFrame = LCL
        self._write("@LCL", "D=M", "@R13", "M=D")

        # R14 = return address = *(endFrame - 5)
        # ★ 必須在覆寫 *ARG 之前先救出來！
        self._write("@5", "A=D-A", "D=M", "@R14", "M=D")

        # *ARG = pop()（把回傳值放回呼叫者期待的堆疊頂）
        self._write("@SP", "AM=M-1", "D=M", "@ARG", "A=M", "M=D")

        # SP = ARG + 1
        self._write("@ARG", "D=M", "@SP", "M=D+1")

        # 依序還原 THAT (endFrame-1), THIS (-2), ARG (-3), LCL (-4)
        for offset, register in ((1, "THAT"), (2, "THIS"), (3, "ARG"), (4, "LCL")):
            self._write("@R13", "D=M", "@" + str(offset), "A=D-A", "D=M", "@" + register, "M=D")

        # 跳回剛剛救出來的返回位址
        self._write("@R14", "A=M", "0;JMP")
```

- **如果不先把 `retAddr` 存進 `R14` 會發生什麼災難？**
  - 假設今天呼叫一個 **0 個參數的函式**（例如 `call Foo.bar 0`）！
  - 看上面的 Stack Frame 公式：`ARG = SP - 5 - 0 = endFrame - 5`！
  - 也就是說：**當 `nArgs == 0` 時，`ARG` 指著的那一格，跟存放 `retAddr` 的那一格是完全同一個 RAM 位址！**
  - 接下來 `return` 要執行 `*ARG = pop()`（把函式回傳值寫進 `RAM[ARG]`）。如果你等到最後才去讀 `*(endFrame - 5)`，那格早就被你的**回傳值**（比如 `42` 或 `0`）蓋掉了！下一行 `0;JMP` 就會直接跳去 `ROM[42]` 或 `ROM[0]`，整台電腦瞬間死當！
  - 你甚至在 `test_translator.py.py` 第 116 行專門寫了一條自動化斷言 `self.assertLess(ret_section.index("@R14"), ret_section.index("@ARG"))` 來死守這個順序——這點上台講出來絕對大加分！

---

## 4. 這關最容易被問倒的 3 個核心觀念／踩坑點

### 踩坑點 1：8 種 VM 記憶體區段各映射到 Hack RAM 哪裡？
背這張對照表，老師抽考任何一個區段都不會愣住：

| VM 區段 | 實作方式（對應 `code_writer.py`） | 用途 |
|---|---|---|
| `constant` | 虛擬區段，`@index / D=A`（**不可 `pop`**） | 整數常數 |
| `local` / `argument` / `this` / `that` | 透過 `LCL`、`ARG`、`THIS`、`THAT`（`RAM[1..4]`）**間接定址** `*(base + index)` | 區域變數、參數、物件欄位、陣列元素 |
| `temp` | **直接定址** `RAM[5 + index]`（`index` 限 `0..7` → `RAM[5..12]`） | 編譯器暫存（如陣列指派、`do` 丟棄回傳值） |
| `pointer` | **直接改寫指標本體**：`0` → `THIS (RAM[3])`、`1` → `THAT (RAM[4])` | 切換目前操作哪個物件／陣列 |
| `static` | 轉成組語符號 `@{FileName}.{index}`，由組譯器配在 `RAM[16..255]` | 類別靜態變數（跨檔隔離） |

### 踩坑點 2：為什麼比較指令（`eq`/`gt`/`lt`）跟一般算術不一樣，而且 `true` 是 `-1` 不是 `1`？
1. **為什麼要產生遞增標籤 `COMP_TRUE_1`、`COMP_END_1`**：Hack ALU 只能靠條件跳躍（`D;JEQ`/`JGT`/`JLT`）決定分支，不能直接把比較結果寫成數值；每出現一次比較都要遞增 `_comparison_counter`，否則整份 `.asm` 會撞標籤。
2. **為什麼 `true` 是 `-1`（`1111111111111111`）而不是 `1`**：因為 VM 的 `not`（`M=!M`）是**逐位元反相（Bitwise NOT）**！如果 `true = 1`（`0000...0001`），做完 `not` 會變成 `-2`（`1111...1110`），在 `if-goto` 檢查 `D;JNE`（非零就跳）時還是被當成真，布林邏輯會全爛掉！只有 `true = -1`（全 1）跟 `false = 0`（全 0）互為逐位反相，才能讓 `not` 同時服務位元運算跟布林反相。

### 踩坑點 3：為什麼 `label` 必須加上函式名稱前綴（`{func}${label}`），`return` 標籤還要加序號？
- **函式作用域隔離**：在 Jack 編譯器裡，每個函式都會從 `IF_TRUE0`、`WHILE_EXP0` 重新編號！如果兩個不同函式都出現 `label LOOP`，沒加前綴的話組譯器 Pass 1 會報「重複標籤」。加上 `Main.calc$LOOP` 後，每個函式的內部跳躍標籤互不干擾。
- **同一函式多次呼叫**：像你在測試裡寫的 `Main.calc` 連續呼叫兩次 `helper`，如果返回標籤沒有計數器，就會撞名；你用 `_new_return_label()` 產出 `Main.calc$ret.0`、`Main.calc$ret.1`，保證每次 `call` 都精準回到呼叫點的下一行。

---

## 5. 上台 30 秒口語講法

> 「第 11 週我實作了支援單檔跟多檔專案的雙模 VM 轉譯器，而且同時做了 Python CLI 跟產出位元組完全一致的瀏覽器純 JS 版。它在架構上把高階編譯器跟底層 CPU 解耦，把 8 種虛擬記憶體區段分別映射到間接指標、`RAM[5..12]` 跟檔名隔離的 `static` 符號。最關鍵的防呆有兩個：第一是只對含 `Sys.vm` 的多檔專案插入 `Bootstrap`，第二是 `return` 時**先把返回位址從 `endFrame-5` 存進 `R14`**，防止 0 參數函式寫回傳值時把自己的返回點覆蓋掉。」

**必抓 3 個關鍵字**：`8 種記憶體區段映射`、`Stack Frame 與 R14 防 0 參數覆寫`、`Bootstrap 條件與跨檔 static 隔離`

---

[⬅ 上一章：雙向組譯器](./ch04_assembler_ch6.md) ｜ [🏠 回到總目錄](./README.md) ｜ [下一章：Jack 語言編譯器 ➡](./ch06_jack_compiler_ch10_to_ch11.md)

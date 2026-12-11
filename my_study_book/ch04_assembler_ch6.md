# 第 4 章：翻譯第一關——第 10 週雙向組譯器（Ch6）

## 1. 一句話先搞懂這關在幹嘛

CPU 只認得 16 個 `0` 和 `1` 排成的機器碼（`.hack`），人類寫程式時卻想用 `@LOOP`、`@sum`、`D=D+M;JGT` 這種文字（`.asm`）；**組譯器（Assembler）就是站在軟體最底層的「查表翻譯官」，負責把人類看得懂的助記符跟符號名稱，精準翻成 16-bit 二進位碼（還能反向拆解回來除錯）**。

沒有這一關，後面就算你寫得出 VM 轉譯器和 Jack 編譯器，產出來的 `.asm` 也進不去 `ROM32K` 執行。

---

## 2. 檔案地圖與資料流

你的組譯器專案放在 [`06/assembler/`](../06/assembler)，同一套核心邏輯做了「命令列工具」跟「零相依單檔互動網頁」雙介面：

- [`06/assembler/assembler.py`](../06/assembler/assembler.py)：Python 雙向組譯／反組譯 CLI（支援 `-o`、`--symbols`、`-d / --disassemble`）
- [`06/assembler/index.html`](../06/assembler/index.html)：純前端單檔工作台（內嵌完全對等的 JS Two-Pass 引擎，提供即時雙向轉換、16-bit 位元色彩拆解表、三欄符號表檢視器，以及貼上官方 `.hack` 逐行比對的 Diff 工具）
- [`06/assembler/README.md`](../06/assembler/README.md)：使用說明與驗證記錄

```mermaid
flowchart LR
    ASM["*.asm 原始碼\n（含註解、標籤、變數）"] --> P1["Pass 1：掃描標籤\n遇到 (LABEL) 記下當下 ROM 位址\n※ 標籤不佔 ROM 行號！"]
    P1 --> SYM["符號表 symbols\n1. 預定義：R0..R15, SP..THAT, SCREEN, KBD\n2. 標籤：ROM 位址\n3. 變數：RAM[16] 起配"]
    P1 --> P2["Pass 2：逐行產出 16-bit 碼\nA-指令 → 0 + 15-bit 位址\nC-指令 → 111 + a + cccccc + ddd + jjj"]
    SYM --> P2
    P2 --> ERR{"errors 是否為空？"}
    ERR -- "有錯" --> STOP["印出原始行號錯誤\n拒絕寫檔（exit 1 防殘檔）"]
    ERR -- "0 錯誤" --> HACK["*.hack（16-bit 機器碼）"]
    HACK -. "反組譯 -d" .-> DIS["disassemble()\n切開 3+7+3+3 bit 查反向表\n還原無符號 .asm"]
```

---

## 3. 直接看你自己的程式碼

### 片段一：`assemble()` 的 Two-Pass 核心——為什麼絕對不能只掃一次？

摘自 [`06/assembler/assembler.py`](../06/assembler/assembler.py)（第 241–334 行精簡）：

```python
def assemble(text: str) -> AsmResult:
    symbols: dict[str, int] = dict(PREDEFINED)
    labels: dict[str, int] = {}
    variables: dict[str, int] = {}
    errors: list[AsmError] = []
    instructions: list[tuple[int, str, int]] = []  # (line_no, code, rom_address)
    rom = 0

    # ---- First pass: collect labels, keep line numbers -------------------
    for line_no, raw in enumerate(text.splitlines(), start=1):
        code = strip_comment(raw).strip()
        if not code:
            continue

        if code.startswith("("):
            ... # 檢查括號、合法字元、不可覆寫 PREDEFINED、不可重複定義
            labels[name] = rom
            symbols[name] = rom
            continue  # ★ 標籤不佔 ROM，所以 rom 不加 1！

        instructions.append((line_no, code, rom))
        rom += 1

    # ---- Second pass: variables and machine code ------------------------
    ram = 16
    words: list[str] = []
    for line_no, code, _rom_address in instructions:
        if code.startswith("@"):
            value = code[1:].strip()
            if DECIMAL_RE.fullmatch(value):
                address = int(value)
                ...
            else:
                if value in symbols:
                    address = symbols[value]
                else:
                    address = ram
                    ram += 1
                    symbols[value] = address
                    variables[value] = address
            words.append("0" + format(address, "015b"))
        else:
            dest, comp, jump = parse_c_instruction(code)
            words.append("111" + comp_bits(comp) + dest_bits(dest) + jump_bits(jump))
```

- **這幾行在幹嘛**：
  - **Pass 1（收標籤、算 ROM 位址）**：把註解跟空行清掉，每看到一行真正指令就 `rom += 1` 並連同**原始行號 `line_no`** 一起收進 `instructions`；看到 `(END)` 這種標籤時，把當下的 `rom` 寫進 `symbols`，然後直接 `continue`（**不佔 ROM 空間**）。
  - **Pass 2（配變數、翻二進位）**：只針對真實指令翻譯。遇到 `@value` 時先看是不是純數字，不是的話就查 `symbols`——查得到就是預定義符號或 Pass 1 收好的標籤；查不到才代表它是一個**新變數**，從 `ram = 16` 開始配位址並遞增。
- **如果不拆成 Two-Pass 會發生什麼災難？**
  - 看看你自己寫的 `Mult.asm` 第 22 行：`@END` 出現在第 22 行，但 `(END)` 標籤定義在第 36 行（這叫做**前向跳躍 / Forward Reference**）！
  - 如果只掃一次（One-Pass），讀到第 22 行 `@END` 時，組譯器根本不知道第 36 行有個 `(END)` 標籤，會**誤把 `END` 當成一個新變數配成 `RAM[16]`**，結果跳躍時 CPU 直接跳去 ROM 位址 16 亂執行！

---

### 片段二：`dest_bits()` 與 `COMP_ALIASES`——工程上體貼使用者的寬容設計

摘自 [`06/assembler/assembler.py`](../06/assembler/assembler.py)（第 83–93、178–195 行）：

```python
COMP_ALIASES: dict[str, str] = {
    "A+D": "D+A", "M+D": "D+M",
    "A&D": "D&A", "M&D": "D&M",
    "A|D": "D|A", "M|D": "D|M",
    "1+D": "D+1", "1+A": "A+1", "1+M": "M+1",
}

def dest_bits(dest: str | None) -> str:
    if dest is None:
        return "000"
    key = dest.strip()
    if not key or key.lower() == "null":
        return "000"
    a = d = m = 0
    for char in key.upper():
        if char == "A": a = 1
        elif char == "D": d = 1
        elif char == "M": m = 1
        else: raise ValueError(f'invalid dest "{dest}"')
    return f"{a}{d}{m}"
```

- **這幾行在幹嘛**：
  - `COMP_ALIASES` 讓可交換運算（像是 `A+D` 和 `D+A`）都能正確對應到同一組 ALU 控制位，不會只因為人寫順手就報錯。
  - `dest_bits` 沒有死板查表，而是用三個獨立旗標 `a, d, m` 對應硬體 `d1, d2, d3`（剛好就是 `CPU.hdl` 的 `instruction[5], instruction[4], instruction[3]`！），所以不管寫 `MD` 或 `DM`、`AMD` 或 `DAM` 都能準確翻出 `011` / `111`。

---

### 片段三：`disassemble()` 與「防殘檔（Atomic-like Error Guard）」

摘自 [`06/assembler/assembler.py`](../06/assembler/assembler.py)（第 358–390、477–495 行）：

```python
# disassemble 核心：用切片反向查表
if bits[0] == "0":
    output.append(f"@{int(bits, 2)}")
    continue
if bits[:3] != "111":
    errors.append(AsmError(line_no, "invalid instruction: must start with 0 (A) or 111 (C)", raw.strip()))
    continue
comp_code = bits[3:10]
dest_code = bits[10:13]
jump_code = bits[13:16]
...
# main() 的防殘檔檢查：有任何錯誤絕不開輸出檔
if errors:
    for error in errors:
        print(error.format(), file=sys.stderr)
    print(f"\n{len(errors)} error(s). No output file was written.", file=sys.stderr)
    return 1
```

- **這幾行在幹嘛**：
  1. **防殘檔機制**：你的 `assemble()` 遇到錯行時不會立刻中斷，而是把所有錯誤都收集完、連同**原始檔行號**一起列出來（方便一次修完），最後在 `main()` 確認 `if errors:` 就直接 `return 1`，**完全不建立或覆蓋 `.hack` 檔**，避免工具鏈下游把壞掉的半成品拿去跑。
  2. **雙向反組譯**：反組譯把 16-bit 切成 `bits[0]`（判 A/C）或 `bits[:3] + bits[3:10] + bits[10:13] + bits[13:16]`，查 `COMP_REVERSE` / `DEST_REVERSE` / `JUMP_REVERSE` 還原助記符。

---

## 4. 這關最容易被問倒的 3 個核心觀念／踩坑點

### 踩坑點 1：為什麼新變數是從 `RAM[16]` 開始配，而不是從 `RAM[0]`？
因為 `PREDEFINED` 已經把 `RAM[0]`～`RAM[15]` 保留給 16 個虛擬暫存器 `R0`～`R15`（同時 `RAM[0..4]` 也兼任 VM 的 `SP`、`LCL`、`ARG`、`THIS`、`THAT` 指標，`RAM[5..12]` 給 `temp`，`RAM[13..15]` 給轉譯器暫存）。如果變數從 `RAM[0]` 配起，一寫變數就把 `SP` 跟 `R0` 覆寫爆炸了！而 `RAM[16]`～`RAM[255]` 正好就是 Hack 規格劃給靜態與組語變數的 240 格空間。

### 踩坑點 2：為什麼 `.asm → .hack → .asm` 反組譯之後，原本的 `(LOOP)` 跟 `@sum` 都不見了？
因為組譯是一個**不可逆的資訊壓縮（Lossy Translation）**：
- `(LOOP)` 這種虛擬標籤根本不會寫進 `.hack` 檔案裡；
- `@sum` 變成 `0000000000010000`（也就是 `@16`）後，機器碼裡**只剩數字 `16`**，完全分不出它原本是常數 `16`、變數 `sum`、還是指向 ROM 第 16 行的標籤！
- 所以反組譯還原出來的指令在功能上 100% 等價（丟回組譯器會產出完全一樣的 `.hack`），但人類取的符號名稱已經消失，這也是為什麼你的網頁版 `index.html` 在 `hack2asm` 模式下刻意提示「反組譯模式不建立符號表」。

### 踩坑點 3：為什麼 A-指令的數值上限是 `32767`（`0x7FFF`）而不是 `65535`？
因為 A-指令的最高位（bit 15）被固定拿去當 **Opcode `0`**（用來跟 C-指令的 `1` 區分），真正留給常數／位址的只有 **15 個 bit**（$0 \sim 2^{15}-1 = 32767$）。所以你在 `assembler.py` 第 302 行特別檢查了 `if address > 0x7FFF: raise ValueError(...)`。那如果真的想把 `-1` 或負數放進暫存器怎麼辦？靠 C-指令 `D=-1`，或先載入正數再做 `D=-A` / `D=!A`！

---

## 5. 上台 30 秒口語講法

> 「第 10 週我做了一套雙向組譯器，同時有 Python CLI 跟純前端單檔網頁版。核心採用 **Two-Pass 架構**：Pass 1 先掃完所有不佔 ROM 的 `(LABEL)` 並記錄原始行號，解決**前向跳躍**問題；Pass 2 再查表把 A/C 指令翻成 16-bit 二進位，未見過的符號依序從 **`RAM[16]`** 配變數，而且只要有任何語法錯就拒絕輸出、防止產生殘檔。另外也實作了反向切片的反組譯器和網頁版位元拆解比對工具，方便直接驗證官方的 `Add`、`Max`、`Rect` 跟 `Pong`。」

**必抓 3 個關鍵字**：`Two-Pass（解決前向跳躍）`、`符號表與 RAM[16]`、`防殘檔錯誤檢查／不可逆反組譯`

---

[⬅ 上一章：IC EDA 實驗](./ch03_ic_eda_experiment.md) ｜ [🏠 回到總目錄](./README.md) ｜ [下一章：雙模 VM 轉譯器 ➡](./ch05_vm_translator_ch7_to_ch8.md)

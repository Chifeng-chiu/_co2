# 第 6 章：王牌二——第 12 週 Jack 語言編譯器（Ch10–Ch11）

## 1. 一句話先搞懂這關在幹嘛

前面你已經把底層硬體、組譯器跟 VM 轉譯器都打通了，但沒人想手寫幾萬行 `push/pop`；**`jackc` 編譯器就是整套軟體堆疊的「大腦」，負責把人類寫的物件導向 Jack 程式（`class`、`constructor`、`method`、`while`、陣列、字串），翻譯成精準的 Hack VM 碼（同時也能輸出 Project 10 的詞法與語法樹 XML）**。

這是你期末報告的**第二張王牌**：你不只是照課本寫完「邊 parse 邊硬吐字串」的單次編譯器，而是自己設計了**強型別 AST 架構、雙後端輸出、自寫 VM 直譯器 + 四層 36 個自動化測試全過，且與官方編譯器的 35 份 Golden VM 基準檔逐字零差異**！

---

## 2. 檔案地圖與資料流

整個套件放在 [`jack-compiler/`](../jack-compiler)：

- **編譯器核心（[`jack-compiler/jackc/`](../jack-compiler/jackc)）**：
  - [`tokenizer.py`](../jack-compiler/jackc/tokenizer.py)：詞法掃描器（處理 `//` 與 `/* ... */` 註解、5 種 `TokenKind`、精確追蹤 `line`/`column`、保留字串跳脫字元給 XML 再交給後端解碼）
  - [`ast.py`](../jack-compiler/jackc/ast.py)：強型別抽象語法樹（`ClassDef`、`SubroutineDef`、`LetStmt`、`IfStmt`、`WhileStmt`、`ArrayRef`、`Call` 等 dataclass 節點）
  - [`parser.py`](../jack-compiler/jackc/parser.py)：遞迴下降語法分析器（Recursive Descent Parser），把 `list[Token]` 組成 `ast.ClassDef`
  - [`xml_writer.py`](../jack-compiler/jackc/xml_writer.py)：Project 10 後端，把 `Token` 與 `ast.ClassDef` 序列化成 `*T.xml` 和 `*.xml`
  - [`symbol_table.py`](../jack-compiler/jackc/symbol_table.py)：雙層作用域符號表（Class 層 `static`/`field` ＋ Subroutine 層 `arg`/`var`）
  - [`compiler.py`](../jack-compiler/jackc/compiler.py) + [`vm_writer.py`](../jack-compiler/jackc/vm_writer.py)：Project 11 後端，走訪 AST 產生標準 Hack VM 碼
  - [`cli.py`](../jack-compiler/jackc/cli.py) / [`gui.py`](../jack-compiler/jackc/gui.py) / [`errors.py`](../jack-compiler/jackc/errors.py)：命令列介面、圖形介面與帶行列號的 `JackError`
- **四層自動化測試（[`jack-compiler/tests/`](../jack-compiler/tests)）**：
  - [`test_tokenizer.py`](../jack-compiler/tests/test_tokenizer.py)（詞法單元測試）、[`test_xml.py`](../jack-compiler/tests/test_xml.py)（比對 Project 10 官方 XML）、[`test_vm.py`](../jack-compiler/tests/test_vm.py)（**35+ 份 Golden VM 零差異比對** + 特性測試 + Project 12 空 stub 相容測試）、[`test_runtime.py`](../jack-compiler/tests/test_runtime.py) + [`vm_runtime.py`](../jack-compiler/tests/vm_runtime.py)（**自寫輕量 VM 直譯器**直接執行編譯結果驗證算出的數值）、[`test_cli.py`](../jack-compiler/tests/test_cli.py)（CLI 端對端測試）

```mermaid
flowchart LR
    SRC["*.jack 原始碼"] --> TOK["tokenizer.py\n切出 Token 串流\n（含行列號）"]
    TOK --> XMLT["xml_writer.tokens_to_xml\n輸出 *T.xml"]
    TOK --> PARSE["parser.py\n遞迴下降分析"]
    PARSE --> AST["ast.py\n強型別 AST（ClassDef）"]
    AST --> XMLP["xml_writer.class_to_xml\n輸出 *.xml（Ch10）"]
    AST --> COMP["compiler.py + symbol_table.py\n走訪 AST + 雙層作用域查表"]
    COMP --> VMW["vm_writer.py\n輸出 *.vm（Ch11）"]
    VMW --> TEST["四層自動化驗證\nGolden VM 35/35 零差異\n+ 自寫 vm_runtime.py 實跑"]
```

---

## 3. 直接看你自己的程式碼

### 片段一：為什麼要多寫一層獨立的 `ast.py`，而不是像課本建議邊 Parse 邊印 VM？

摘自 [`jack-compiler/jackc/cli.py`](../jack-compiler/jackc/cli.py)（第 47–55 行）與 [`ast.py`](../jack-compiler/jackc/ast.py)：

```python
def _process(source: Path, mode: str) -> str:
    text = source.read_text(encoding="utf-8-sig")
    tokens = tokenize(text, filename=str(source))
    if mode == "tokens":
        return tokens_to_xml(tokens)
    class_def = Parser(tokens, filename=str(source)).parse()
    if mode == "xml":
        return class_to_xml(class_def)
    return Compiler(class_def).compile()
```

- **這幾行在幹嘛**：`Parser` 只專心把語法檢查好、交出一棵乾淨的 `ast.ClassDef` 樹；後面的 `xml_writer`（交 Ch10 XML）跟 `Compiler`（交 Ch11 VM）都只吃這同一棵 AST！
- **為什麼這樣設計比課本直接混寫高明得多**：
  1. **關注點分離（Separation of Concerns）**：語法解析跟程式碼產生完全解耦，改 VM 輸出邏輯不會弄壞 Parser，也不會把符號表跟語法規則攪成一團麵線。
  2. **一棵樹驗證兩個後端**：既然 `class_to_xml(class_def)` 能完整重建並通過 Project 10 全部官方 XML 比對，就間接證明你的 AST 沒有丟失任何語意結構；`Compiler` 直接走訪強型別的 dataclass（如 `isinstance(term, ast.ArrayRef)`），程式碼極度乾淨好讀。
  3. **可擴展性**：未來想加型別檢查、常數折疊最佳化，甚至換成其他目標後端，只要在 AST 上加一個 Pass 就行，完全不用動 Tokenizer 跟 Parser。

---

### 片段二：`compiler.py` 的 `_compile_subroutine()`——`constructor`、`method`、`function` 三者底層差在哪？

摘自 [`jack-compiler/jackc/compiler.py`](../jack-compiler/jackc/compiler.py)（第 95–138 行）：

```python
    def _compile_subroutine(self, subroutine: ast.SubroutineDef) -> None:
        self.current_subroutine = subroutine
        self.if_counter = 0
        self.while_counter = 0
        self.symbols.start_subroutine()

        if subroutine.kind == "method":
            # ★ method 的 argument 0 固定是隱式的 this 接收者物件！
            self.symbols.define("this", self.class_def.name, "arg")

        for param in subroutine.params:
            self.symbols.define(param.name, param.type, "arg")
        for var_dec in subroutine.vars:
            for name in var_dec.names:
                self.symbols.define(name, var_dec.type, "var")

        n_locals = self.symbols.count("var")
        self.writer.write_function(f"{self.class_def.name}.{subroutine.name}", n_locals)

        if subroutine.kind == "method":
            self.writer.write_push("argument", 0)
            self.writer.write_pop("pointer", 0)    # THIS = arg 0
        elif subroutine.kind == "constructor":
            field_count = self.symbols.count("field")
            self.writer.write_push("constant", field_count)
            self.writer.write_call("Memory.alloc", 1)
            self.writer.write_pop("pointer", 0)    # THIS = 新配置出的記憶體起點
        ...
        # 容錯設計：若缺少 return（例如 Project 12 空 OS stub），自動補上合法結尾
        if not _always_returns(subroutine.body):
            if subroutine.kind == "constructor":
                self.writer.write_push("pointer", 0)
            else:
                self.writer.write_push("constant", 0)
            self.writer.write_return()
```

- **一張表秒懂三種副程式（老師必考物件導向底層原理）**：
  - **`function`（靜態函式）**：跟物件實例無關，沒有 `this`，參數從 `arg 0` 開始排，呼叫時傳 `n` 個參數。
  - **`method`（物件方法）**：必須知道「現在是在操作哪一顆物件」，所以編譯器偷偷在符號表最前面塞進 `this` 佔掉 **`argument 0`**（原本第一個參數順延成 `argument 1`！），進函式第一件事就是 `push argument 0 / pop pointer 0` 把 `THIS` 錨定到該物件，這樣後面存取 `field` 就能直接用 `this 0`、`this 1`！而呼叫端（`_compile_call`）也必須先把物件本身推上堆疊、再呼叫 `Class.method (n+1)`。
  - **`constructor`（建構子）**：呼叫時物件還沒生出來，所以它不用傳 `this`，而是由編譯器自己數出這個 class 有幾個 `field`，自動插一段 `push constant field_count → call Memory.alloc 1 → pop pointer 0` 向 OS 要記憶體並錨定 `THIS`，最後 `return this` 回傳 `pointer 0`！

---

### 片段三（全章最容易被問倒的陷阱）：巢狀陣列指派 `_compile_let()` 為什麼一定要用 `temp 0`？

摘自 [`jack-compiler/jackc/compiler.py`](../jack-compiler/jackc/compiler.py)（第 175–182 行）：

```python
        # let arr[index] = value;
        self._compile_expression(statement.index)
        self.writer.write_push(segment, symbol.index)
        self.writer.write_arithmetic("add")       # 堆疊頂現在是「左邊目標位址 arr + index」
        self._compile_expression(statement.value) # ★ 算右邊！這裡面可能也會存取別的陣列！
        self.writer.write_pop("temp", 0)          # 先把算好的右邊結果暫存到 temp 0
        self.writer.write_pop("pointer", 1)       # 現在才把左邊目標位址塞進 THAT！
        self.writer.write_push("temp", 0)         # 把結果推回堆疊
        self.writer.write_pop("that", 0)          # 寫入 *(arr + index)
```

- **如果不這樣寫會發生什麼災難？**
  - 假設程式寫了一句巢狀陣列指派：`let a[i] = b[j];`（官方測資 [`11/ComplexArrays/Main.jack`](../11/ComplexArrays/Main.jack) 裡面滿滿都是這種魔鬼測資，甚至還有 `let a[b[a[3]]] = ...`！）。
  - 如果你偷懶先算出 `a + i` 就急著 `pop pointer 1` 把 `THAT` 設成 `&a[i]`，接著才去算右邊的 `b[j]`——看你自己的 `_compile_term`（第 278–283 行）：讀 `b[j]` 的時候也會執行 `pop pointer 1` + `push that 0`！
  - 結果 **`THAT` 會當場被 `b + j` 蓋掉**！等右邊算完要 `pop that 0` 時，數值根本沒寫進 `a[i]`，反而寫進 `b[j]` 把別人的陣列毀掉！
  - **你的解法完美防互踩**：左邊目標位址先乖乖**留在堆疊上**（堆疊不怕巢狀！），等右邊整個算完之後，再靠 `temp 0` 暫存右值，把堆疊上的左邊目標位址彈進 `pointer 1`，最後才 `pop that 0`——不管陣列包幾層都絕對不互踩！

---

### 片段四：`symbol_table.py` 的雙層作用域與遮蔽規則

摘自 [`jack-compiler/jackc/symbol_table.py`](../jack-compiler/jackc/symbol_table.py)（第 15–37 行）：

```python
class SymbolTable:
    def __init__(self) -> None:
        self.class_symbols: dict[str, Symbol] = {}
        self.subroutine_symbols: dict[str, Symbol] = {}

    def start_subroutine(self) -> None:
        self.subroutine_symbols.clear()
    ...
    def lookup(self, name: str) -> Symbol | None:
        return self.subroutine_symbols.get(name) or self.class_symbols.get(name)
```

- **這幾行在幹嘛**：每次進入新函式只清空 `subroutine_symbols`（`arg` / `var`），保留整個類別共用的 `class_symbols`（`static` / `field`）。查找變數時永遠**先查區域 `subroutine_symbols`，找不到才退回去查 `class_symbols`**——這一行就實現了高階語言的**區域變數遮蔽（Shadowing）**規則。

---

## 4. 這關最容易被問倒的 3 個核心觀念／踩坑點

### 踩坑點 1：Jack 的 `2 + 3 * 4` 為什麼算出來是 `20` 而不是 `14`？
看你的 `parser.py`（第 290–299 行 `parse_expression`）和 `tests/test_runtime.py`（第 77–92 行）：
- Nand2Tetris 故意規定 **Jack 語言沒有運算子優先權（No Operator Precedence）**，同層運算一律由左到右循序求值（`2 + 3 * 4` = `(2 + 3) * 4 = 20`），想先乘除必須自己加括號 `2 + (3 * 4)`！
- 所以你的 `parse_expression` 只需寫成 `term (op term)*` 就能用極簡的 **LL(1)/LL(2) 遞迴下降**搞定；其中在 `parse_term` 看到 `IDENTIFIER` 時，需要往後偷看一個符號（`[` 是陣列、`(` 或 `.` 是函式呼叫、其餘是一般變數），這就是編譯原理上講的 **1-token lookahead（LL(2) 決策）**。

### 踩坑點 2：`do foo();` 編譯後為什麼一定要多吐一行 `pop temp 0`？
在 Hack VM 的呼叫契約裡，**每一個函式（就算是 `void`！）都必須在結束時往堆疊推一個回傳值**（`return;` 會編譯成 `push constant 0` + `return`）。
因此當呼叫端寫 `do Output.printInt(x);`（丟棄回傳值的語句）時，你的 `_compile_statement` 第 151–152 行一定要接著吐一句 **`pop temp 0`** 把那個沒人要的 `0` 清掉！如果忘了清，迴圈裡每呼叫一次 `do` 堆疊就多長一格，不用幾百圈整個 Stack（只有 1,792 格）就 **Stack Overflow 撞進 Heap** 爆掉！

### 踩坑點 3：你的「四層自動化測試」到底測了哪四層？為什麼還要自己寫 `vm_runtime.py`？
老師一定會好奇你怎麼驗證編譯器沒 bug，這四層由淺入深講出來超級有說服力：
1. **第 1 層 — 詞法與語法單元測試（`test_tokenizer.py`、`test_xml.py`）**：驗證各種邊界（註解、整數上限 32767、跨行字串報錯、行列號精準定位）並逐字比對 Project 10 官方 `*.xml` / `*T.xml`。
2. **第 2 層 — 跨編譯器 Golden VM 比對（`test_vm.py`）**：拿專案 9、11、12 共 **35 份以上**真實 Jack 程式（包含整個 `Pong`、`Square`、`ComplexArrays`、`Average`），把你的 `jackc` 輸出跟官方 Java `JackCompiler` 產出的 Golden VM 檔做**逐字元比對，零差異通過**！
3. **第 3 層 — 自寫 VM 直譯器實跑驗證（`tests/vm_runtime.py` + `test_runtime.py`）**：光比對文字還不夠放心，你還自己寫了一個 227 行的輕量 `VMRuntime` 直譯器，把 `jackc` 編譯出來的 VM 碼**直接跑起來**，確認 1+2+...+10 真的算出 `55`、函式傳參算出 `42`、`2+3*4` 算出 `20`、`2+(3*4)` 算出 `14`。
4. **第 4 層 — CLI 端對端與 OS Stub 相容性（`test_cli.py` + `test_vm.py`）**：驗證命令行參數、`--stdout`、錯誤回傳碼 1，以及對 Project 12 8 個空 OS stub 的友善容錯編譯。

---

## 5. 上台 30 秒口語講法

> 「第 12 週的 Jack 編譯器是我最完整的一包軟體工程。我沒有邊 parse 邊硬拼字串，而是先用遞迴下降建出**強型別 AST**，同一棵樹就能同時驅動 Ch10 的 XML 和 Ch11 的 VM 兩套後端。裡面最關鍵的細節包含用雙層符號表處理 `method` 的隱式 `this`（塞在 `arg 0`）、`do` 語句用 `pop temp 0` 防堆疊洩漏，以及**巢狀陣列指派用 `temp 0` 延後設定 `pointer 1 (THAT)` 防互踩**。最後我建了四層自動化測試，不只跟官方編譯器的 **35 份 Golden VM 零差異**，還自己寫了輕量 VM 直譯器直接把編譯結果跑起來驗算。」

**必抓 3 個關鍵字**：`獨立強型別 AST 驅動雙後端`、`method 隱式 this 與 constructor alloc`、`temp 0 防巢狀陣列踩壞 THAT`

---

[⬅ 上一章：雙模 VM 轉譯器](./ch05_vm_translator_ch7_to_ch8.md) ｜ [🏠 回到總目錄](./README.md) ｜ [下一章：Hack OS 十章精華 ➡](./ch07_os_guide_ch12.md)

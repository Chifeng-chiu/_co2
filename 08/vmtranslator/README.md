# Nand2Tetris VM Translator（Chapter 7 & 8）

以 Python 3 標準函式庫實作的 Nand2Tetris VM 翻譯器，外加一個可直接部署到 GitHub Pages 的網頁版 Demo。

> 線上 Demo：<https://chifeng-chiu.github.io/_co2/08/vmtranslator/web/>

## 檔案結構

| 檔案 | 說明 |
| --- | --- |
| `VMTranslator.py` | 命令列入口，處理單檔／資料夾輸入與 Bootstrap 判斷 |
| `parser.py` | VM 指令解析器 |
| `code_writer.py` | Hack Assembly 產生器 |
| `web_demo.py` | 本機網頁伺服器（Python 後端翻譯） |
| `web/index.html` | 網頁介面 |
| `web/style.css` | 樣式 |
| `web/app.js` | 前端互動邏輯 |
| `web/translator.js` | 翻譯器的純 JavaScript 版本（GitHub Pages 用） |
| `start_web_demo.bat` | Windows 雙擊啟動批次檔 |
| `test_translator.py.py` | 單元測試（Parser、CodeWriter、CLI、Web Demo API） |
| `screenshots/` | 網頁版 Demo 與終端機測試結果截圖 |

## 命令列使用

```text
python VMTranslator.py <來源檔案或資料夾>
```

- 單一 `.vm` 檔：輸出同名 `.asm`，不加入 Bootstrap
- 資料夾：翻譯其中所有 `.vm` 檔，輸出 `<資料夾名>.asm`
- 資料夾內含 `Sys.vm` 時自動加入 Bootstrap（呼叫 `Sys.init`）

範例：

```text
python VMTranslator.py 08\FunctionCalls\FibonacciElement
```

## 網頁 Demo（本機）

```text
python web_demo.py
```

開啟 `http://127.0.0.1:8000`。若該埠被占用會自動改用下一個埠。

也可以直接雙擊 `start_web_demo.bat`。

## 網頁 Demo（GitHub Pages）

GitHub Pages 只能放靜態檔案，因此網頁版把翻譯器移植成 `web/translator.js`，在瀏覽器端完成翻譯，輸出與 Python 版逐字相同。

部署方式有兩種，`web/` 整個資料夾就是可直接託管的靜態網站：

**A. Deploy from a branch（最簡單，不需 workflow）**

1. 將專案推到 GitHub
2. **Settings → Pages → Build and deployment → Source** 選 **Deploy from a branch**
3. 選擇分支與資料夾（`/` 或 `/docs`）
4. 網址為 `https://<帳號>.github.io/<repo>/<web 所在路徑>/`

**B. GitHub Actions**

1. 在 repo 根目錄加入 workflow，把 `web/` 上傳為 Pages artifact
2. **Settings → Pages → Source** 選 **GitHub Actions**

> 網頁會自動偵測環境：有本機 Python 後端時顯示 `LOCAL / Python 3`，靜態託管時顯示 `STATIC / Browser JS`。

## 畫面截圖與測試結果

### 網頁版 Demo

啟動 `python web_demo.py` 後（右上角顯示 `LOCAL / Python 3`）：

- **初始畫面**

![網頁版 Demo 初始畫面](screenshots/web-demo-home.png)

- **載入範例（翻譯前）**：按下「載入範例」會自動切換為「資料夾專案」模式，加入 `Main.vm` 與 `Sys.vm`。

![網頁版 Demo 載入範例（翻譯前）](screenshots/web-demo-loaded.png)

- **翻譯完成（翻譯後）**：偵測到 `Sys.vm` 自動啟用 `BOOTSTRAP`，產生 `Demo.asm`（共 189 行）並提供複製與下載。

![網頁版 Demo 翻譯完成（翻譯後）](screenshots/web-demo-translated.png)

### 單元測試

`test_translator.py.py` 包含 8 項單元測試，請直接執行：

```text
python test_translator.py.py -v
```

![單元測試結果](screenshots/test-unit.png)

### Chapter 7 & 8 官方測試案例驗證

在本機使用課程教材 repo（`co/nand2tetris/08/`，已於 `.gitignore` 排除）中的全部 11 個官方測資，搭配驗證腳本以 `VMTranslator.py` 與 `web/translator.js` 翻譯後，透過 `co/nand2tetris/_web_eda16` 的 16-bit Hack 組譯器與 CPU 模擬器執行各 `.tst` 並比對 `.cmp`（其中 `NestedCall`、`FibonacciElement`、`StaticsTest` 以資料夾專案模式翻譯並包含 Bootstrap）。

| 章節 | 測試案例 | 模式 | ROM 指令數 | 週期數 | Python / JS 輸出 | 結果 |
| --- | --- | --- | ---: | ---: | --- | --- |
| Ch.7 | `SimpleAdd` | `single` | 19 | 60 | MATCH | PASS |
| Ch.7 | `StackTest` | `single` | 322 | 1000 | MATCH | PASS |
| Ch.7 | `BasicTest` | `single` | 208 | 600 | MATCH | PASS |
| Ch.7 | `PointerTest` | `single` | 111 | 450 | MATCH | PASS |
| Ch.7 | `StaticTest` | `single` | 67 | 200 | MATCH | PASS |
| Ch.8 | `BasicLoop` | `single` | 115 | 600 | MATCH | PASS |
| Ch.8 | `FibonacciSeries` | `single` | 201 | 1100 | MATCH | PASS |
| Ch.8 | `SimpleFunction` | `single` | 118 | 300 | MATCH | PASS |
| Ch.8 | `NestedCall` | `project` | 516 | 4000 | MATCH | PASS |
| Ch.8 | `FibonacciElement` | `project` | 407 | 6000 | MATCH | PASS |
| Ch.8 | `StaticsTest` | `project` | 601 | 2500 | MATCH | PASS |

![Ch.7 與 Ch.8 官方測試案例驗證結果](screenshots/test-ch78.png)

## 支援的指令

- 算術：`add` `sub` `neg` `eq` `gt` `lt` `and` `or` `not`
- 記憶體：`push` / `pop`，區段包含 `constant` `local` `argument` `this` `that` `temp` `pointer` `static`
- 流程：`label` `goto` `if-goto`（標籤以函式名稱為範圍）
- 函式：`function` `call` `return`
- 多檔案專案的 `static` 符號以檔名區分

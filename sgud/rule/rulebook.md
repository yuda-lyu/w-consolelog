# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`,本檔只留索引.

## 索引

| 條 | 規則 | 測試 |
|---|---|---|
| R1 | 各種值由誰顯示、版面 | `unit-WConsolelog`〈各種值之顯示〉 |
| R2 | 字串與函數原始碼為文字 | 同檔〈字串與函數原始碼為文字〉 |
| R3 | 只寫入自己新增之元素 | 同檔〈只寫入自己新增之元素〉 |
| R4 | 各參數互不影響,不拋錯 | 同檔〈各參數互不影響〉 |
| R5 | 已有 body 時於呼叫返回前輸出 | 同檔〈輸出之時機: 已有body〉 |
| R6 | 尚未有 body 時等待,次序不變,一次都不遺失 | 同檔〈輸出之時機: 尚未有body〉 |
| R7 | 一個參數之顯示量上限 | 同檔〈一個參數之顯示量上限〉 |
| R8 | README 之範例與依賴敘述 | `unit-readme` |
| R9 | 測試之載入方式與假 DOM | `test/tools/logKit.mjs`、`test/tools/fakeDom.mjs` |

盤點指令皆於套件根執行.

## R1 值之顯示與版面

1. 數字、字串、布林值、函數、`BigInt` 由本套件以單一元素顯示(`getType` 判定,類別為 `wjv-json-<型別>`);其餘(物件、陣列、`null`、`undefined`、`Symbol`)交由 `w-jsonview-tree` 顯示,全部展開.
2. `-0` 顯示 `-0`,`BigInt` 帶 `n`,與瀏覽器主控台相同.只及於直接作為參數者;樹狀內之值依 `w-jsonview-tree`.
3. 版面為固定之行內樣式:一行之內距與分隔線、逗號之間距、各參數並排.改動前後以 `outerHTML` 對照.
4. 樹狀內之顯示(`Date`、`Map` 等為 `{0}`、繼承屬性照列、稀疏陣列只列有值者)屬 `w-jsonview-tree` 之規則(該套件帳本 R5),不在本套件另行轉換.

- 盤點:`git grep -nE "getType\(|jv\(" -- src/*.mjs`,3 處:`getType` 之宣告與唯一呼叫,`jv` 之唯一呼叫(已套).

## R2 文字節點

寫入內容一律用 `textContent`,不以字串指派 HTML.字串與函數原始碼另設 `white-space: pre-wrap`,保留換行、tab 與連續空白;其餘型別不設.

- 盤點:`git grep -nE "innerHTML|outerHTML|insertAdjacentHTML|document\.write" -- src/*.mjs`,0 處;`git grep -nE "textContent|innerText" -- src/*.mjs`,2 處(`showText` 與逗號).

## R3 元素之取得

新增之元素以 `document.createElement` 建立並直接持有,不給 `id`,不以選擇器尋找:頁面或同頁之另一份本套件可能有相同之 `id`.

- 盤點:`git grep -nE "querySelector|getElementById|\.id\b|'id'" -- src/*.mjs`,0 處.

## R4 各參數互不影響

1. 每個參數各自以 `try` 包住(`logItem`),含型別判定與轉文字.失敗者該格顯示固定文字「無法顯示」,不含原因,不拋至呼叫端或全域.
2. 循環參照視為無法顯示,不以標記取代該處,與 `w-jsonview-tree` 之拋錯一致.同一物件於多處重複出現而非自己包含自己者,照常顯示.

- 盤點:`git grep -nE "catch|throw " -- src/*.mjs`,2 處:`logItem` 之 `catch`,`limitData` 之循環參照.

## R5 已有 body

1. 於呼叫返回前完成輸出,顯示呼叫當下之內容.不用計時器.
2. 先把該行放入 `body` 才顯示各參數:讀取參數時(例如 getter 內)再呼叫本套件者,其行排在後面,與呼叫次序相同.
3. 不自動刪除舊的行,不提供清除之函數:屬除錯輸出,保留幾行由使用端決定(README〈輸出時機〉).

- 盤點:`git grep -nE "setTimeout|setInterval|requestAnimationFrame" -- src/*.mjs`,0 處.

## R6 尚未有 body

1. 每次呼叫先放入 `queue`,有 `body` 才由 `flush` 依序輸出,故等待中者一定先於其後之呼叫.
2. 解析中(`readyState` 為 `loading`)等 `DOMContentLoaded`,使各行位於頁面內容之後;`body` 一出現就輸出者會排在頁面內容之前,故不採.解析完成而沒有 `body` 者(例如被移除)以 `MutationObserver` 等待.不輪詢.
3. 等待中者保留原物件,不複製:顯示輸出當時之內容(README〈輸出時機〉).
4. `document` 須先於 `queue` 讀取:沒有 `document` 之環境於此拋錯,不累積.

- 盤點:`git grep -nE "addEventListener|MutationObserver" -- src/*.mjs`,2 處,皆在 `waitBody`,觸發後即移除.

## R7 一個參數之顯示量上限

1. 至多 10000 個節點(`MAX_NODES`;物件、陣列與每個值各為一個).`w-jsonview-tree` 一次建立全部節點,多處共用同一物件之資料展開後可達指數量級.
2. 由上層往下層逐一放入(先廣後深),使上層先完整;放不下之物件或陣列整個以固定文字「內容過大,未展開」代替,不列出部分子項,使列出之數量恆為實際數量.其後放得下者仍照常放入.
3. 每個值只讀取一次(可能為 getter),放不下者不讀取其值.故交給 `w-jsonview-tree` 者為本套件建立之副本.
4. 副本須與原資料有相同之鍵與次序:以 `for..in` 走訪(與 `w-jsonview-tree` 同),物件之副本沒有原型(`__proto__` 為一般之鍵).沒有鍵之物件(`Date`、`Map` 等)原樣交出,`w-jsonview-tree` 日後改變其顯示時即隨之改變.
5. 本條為暫行作法.`w-jsonview-tree` 提供層數、數量上限或展開時才建立子節點之選項後,改用該選項並移除 `limitData`.

- 盤點:`git grep -nE "MAX_NODES|TEXT_TOO_LARGE" -- src/*.mjs`,6 處(宣告 2、註解 1、使用 3);`git grep -nE "item\.src\[|for \(let .* in " -- src/*.mjs`,2 處(走訪與讀值各一).

## R8 README

1. README 內呼叫本套件之程式碼區塊,由 `unit-readme` 逐段實跑.增刪範例時,同步該檔第 1 案之區塊數.
2. 安裝一節所列之依賴須與 `package.json` 之 `dependencies` 相同.

## R9 測試之載入方式與假 DOM

1. `w-jsonview-tree` 之原始碼首行匯入 css 而 Node.js 不認得,測試一律經 `test/tools/logKit.mjs` 載入(以 `registerHooks` 將 css 換為空模組).
2. 本套件之依賴沒有瀏覽器或 jsdom,故用自備之假 DOM;其 HTML 解析用 `parse5`(由 `w-package-tools` 帶入),使以字串寫入 HTML 之寫法有與瀏覽器相同之結果.
3. 假 DOM 沒有樣式計算與排版.改動版面、輸出時機或樹狀之呼叫方式時,另以建置產物於真瀏覽器確認:新舊產物對同一批輸入之 `outerHTML` 相同、換行與空白之顯示、檔頭呼叫而解析被外部 `script` 擋住時之次序、20 層共用參照於 1 秒內完成.
4. 測拿掉上限之情形時,夾具須在讀取次數過多時拋錯,不讓它真的展開(記憶體會用盡).

## 破壞性變更紀錄

見 README〈Breaking changes〉.

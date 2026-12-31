# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`,本檔只留索引.

## 索引

| 條 | 規則 | 測試 |
|---|---|---|
| R1 | 各種值由誰顯示、版面 | `unit-WConsolelog`〈各種值之顯示〉 |
| R2 | 字串與函數原始碼為文字 | 同檔〈字串與函數原始碼為文字〉 |
| R3 | 只寫入自己新增之元素 | 同檔〈只寫入自己新增之元素〉 |
| R4 | 各參數互不影響,不拋錯;循環參照與讀取失敗只及於該處 | 同檔〈各參數互不影響〉 |
| R5 | 已有 body 時於呼叫返回前輸出 | 同檔〈輸出之時機: 已有body〉 |
| R6 | 尚未有 body 或輸出途中被移除時等待,次序不變,一次都不遺失;同一時間至多一個等待 | 同檔〈輸出之時機: 尚未有body〉 |
| R7 | 樹狀之呼叫方式與一個參數之展開上限(含行為表) | 同檔〈一個參數之顯示量上限〉 |
| R8 | README 之範例與依賴敘述 | `unit-readme` |
| R9 | 測試之載入方式與假 DOM | `test/tools/logKit.mjs`、`test/tools/fakeDom.mjs` |

盤點指令皆於套件根執行.

## R1 值之顯示與版面

1. 數字、字串、布林值、函數、`BigInt` 由本套件以單一元素顯示(`getType` 判定,類別為 `wjv-json-<型別>`);其餘(物件、陣列、`null`、`undefined`、`Symbol`)交由 `w-jsonview-tree` 顯示,呼叫方式見 R7.
2. `-0` 顯示 `-0`,`BigInt` 帶 `n`,與瀏覽器主控台相同.樹狀內之值由 `w-jsonview-tree` 顯示,寫法相同.
3. 版面為固定之行內樣式:一行之內距與分隔線、逗號之間距、各參數並排.改動前後以 `outerHTML` 對照.
4. 樹狀內之顯示(`Map`、`Set` 之筆數與內容、`Date`、`RegExp`、`Error` 之文字、循環參照與讀取失敗之標記、繼承屬性照列、稀疏陣列只列有值者)屬 `w-jsonview-tree` 之規則(該套件帳本 R1、R5、R9),不在本套件另行轉換.該套件改變時由〈各種值之顯示〉之對應案轉紅,須同步 README〈顯示規則〉.

- 盤點:`git grep -nE "getType\(|jv\(" -- src/*.mjs`,3 處:`getType` 之宣告與唯一呼叫,`jv` 之唯一呼叫(已套).

## R2 文字節點

寫入內容一律用 `textContent`,不以字串指派 HTML.字串與函數原始碼另設 `white-space: pre-wrap`,保留換行、tab 與連續空白;其餘型別不設.

- 盤點:`git grep -nE "innerHTML|outerHTML|insertAdjacentHTML|document\.write" -- src/*.mjs`,0 處;`git grep -nE "textContent|innerText" -- src/*.mjs`,2 處(`showText` 與逗號).

## R3 元素之取得

新增之元素以 `document.createElement` 建立並直接持有,不給 `id`,不以選擇器尋找:頁面或同頁之另一份本套件可能有相同之 `id`.

- 盤點:`git grep -nE "querySelector|getElementById|\.id\b|'id'" -- src/*.mjs`,0 處.

## R4 各參數互不影響

1. 每個參數各自以 `try` 包住(`logItem`),含型別判定與轉文字.失敗者該格顯示固定文字「無法顯示」,不含原因,不拋至呼叫端或全域.
2. 循環參照與讀取時拋錯之屬性由 `w-jsonview-tree` 於該處標示(`[Circular]`、`[Unreadable]`),不使整個參數失敗.同一物件於多處重複出現而非自己包含自己者,照常顯示.
3. 故會顯示「無法顯示」者只有判定型別或轉文字時即拋錯之參數,例如 `toString` 拋錯之函數、已撤銷之 `Proxy`.

- 盤點:`git grep -nE "catch|throw " -- src/*.mjs`,1 處:`logItem` 之 `catch`.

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
5. `flush` 每輸出一筆之前先判 `document.body` 仍在,不在者停止並續等:讀取參數時(例如 getter 內)可能移除 `body`.先判才自 `queue` 取出,尚未輸出者一筆都不遺失,次序不變,輸出途中再呼叫本套件者亦同.
6. 同一時間至多一個等待(`waiting`);`queue` 已空者不掛監聽、不掛觀察器.等待途中 `queue` 已由其後之呼叫清空者,觀察器於下一次觸發時移除;其間又有新的等待者則沿用之.

- 盤點:`git grep -nE "addEventListener|MutationObserver" -- src/*.mjs`,2 處,皆在 `waitBody`,觸發後即移除;`git grep -nE "waitBody\(\)|waiting" -- src/*.mjs`,7 處:宣告 2、呼叫 2(`flush` 之末、`consolelog`)、`waiting` 之判定、設定與重設各 1.

## R7 一個參數之顯示量上限

1. 由 `w-jsonview-tree` 顯示者(R1 第 1 點),一律以 `{ expanded: true, lazy: true, maxNodes: MAX_NODES }` 直接交入原資料:不建立副本,不另行走訪、計數或判定循環參照.`MAX_NODES` 為 10000(物件、陣列與每個值各為一個節點).多處共用同一物件之資料展開後可達指數量級,故須設上限.
2. 每個值只讀取一次(可能為 getter);沒有建立之節點,其值不讀取.
3. 行為如下表,每列皆有測試:

| 情形 | 行為 |
|---|---|
| 10000 個節點以內 | 全部展開 |
| 逾 10000 個節點 | 自上層起展開至上限,放不下者為收合之列並照常顯示數量,點選即展開(只建立其下一層,不受上限限制);其後放得下者仍照常展開 |
| `Map`、`Set` | 顯示 `Map {筆數}`、`Set {筆數}` 及其內容,計入上限 |
| `Date`、`RegExp`、`Error` 為參數或在樹狀內 | 依 `w-jsonview-tree` 之顯示規則 |
| 樹狀內之 `-0`、`BigInt`、字串之換行與連續空白 | `-0`、帶 `n`、照原樣 |
| 循環參照 | 該處顯示 `[Circular]`,其餘照常 |
| 讀取某屬性時拋錯 | 該處顯示 `[Unreadable]`,其餘照常 |
| 巢狀達數千層 | 不因層數而失敗,同「10000 個節點以內」與「逾 10000 個節點」兩列(`w-jsonview-tree` 帳本 R9 第 7 點:`lazy` 為 `true` 時不以遞迴建立).不另設層數上限:資料看得到,且不必先走訪一次(2027-01-01 裁定) |
| 已顯示之後才修改該物件 | 已建立之列不受影響;收合而未建立者於展開時才讀取,顯示修改後之內容 |

- 盤點:`git grep -nE "MAX_NODES|jv\(" -- src/*.mjs`,2 處(宣告與唯一之呼叫);`git grep -nE "for \(let .* in |Object\.(keys|entries|values)" -- src/*.mjs`,0 處.

## R8 README

1. README 內呼叫本套件之程式碼區塊,由 `unit-readme` 逐段實跑.增刪範例時,同步該檔第 1 案之區塊數.
2. 安裝一節所列之依賴須與 `package.json` 之 `dependencies` 相同.

## R9 測試之載入方式與假 DOM

1. `w-jsonview-tree` 之原始碼首行匯入 css 而 Node.js 不認得,測試一律經 `test/tools/logKit.mjs` 載入(以 `registerHooks` 將 css 換為空模組).
2. 本套件之依賴沒有瀏覽器或 jsdom,故用自備之假 DOM;其 HTML 解析用 `parse5`(由 `w-package-tools` 帶入),使以字串寫入 HTML 之寫法有與瀏覽器相同之結果.
3. 假 DOM 沒有樣式計算與排版.改動版面、輸出時機或樹狀之呼叫方式時,另以建置產物於真瀏覽器確認:新舊產物對同一批輸入之 `outerHTML` 相同、換行與空白之顯示、檔頭呼叫而解析被外部 `script` 擋住時之次序、20 層共用參照、兩萬項之 `Map`、10 萬節點之物件、含自己之物件各於 1 秒內顯示並可點選展開.
4. 測拿掉上限之情形時,夾具須在讀取次數過多時拋錯,不讓它真的展開(記憶體會用盡).假文件另以元素數為限,一案內逾 1 萬列之顯示至多一次.
5. 等待與佇列為模組層狀態,各案收尾以 `drain` 使等待中者全部輸出,一案失敗時不連帶影響其後之案.

## 破壞性變更紀錄

見 README〈Breaking changes〉.

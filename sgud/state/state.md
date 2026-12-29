# 狀態

本檔記已開發功能之最新狀態(只記現況;過程見 `sgud/exp/experience.md`).規則見 `sgud/rule/rulebook.md`.

## 功能現況

| 功能 | 狀態 | 規則 | 測試檔 |
|---|---|---|---|
| 各種值之顯示與版面;`-0` 與 `BigInt` 之寫法 | 完成(寫法為晚於 1.0.42) | R1 | `unit-WConsolelog` |
| 字串與函數原始碼為文字,保留換行與空白 | 完成(晚於 1.0.42) | R2 | `unit-WConsolelog` |
| 只寫入自己新增之元素,不給 `id` | 完成(晚於 1.0.42) | R3 | `unit-WConsolelog` |
| 無法顯示之參數以固定文字表示,其餘照常 | 完成(晚於 1.0.42) | R4 | `unit-WConsolelog` |
| 已有 `body` 時於呼叫返回前輸出 | 完成(晚於 1.0.42) | R5 | `unit-WConsolelog` |
| 尚未有 `body` 時等待,依呼叫次序輸出 | 完成(晚於 1.0.42) | R6 | `unit-WConsolelog` |
| 一個參數至多顯示 10000 個節點 | 暫行(晚於 1.0.42):待 `w-jsonview-tree` 提供選項後改用 | R7 | `unit-WConsolelog` |
| README 範例可照抄執行,依賴敘述與 `package.json` 相同 | 完成(依賴敘述為晚於 1.0.42) | R8 | `unit-readme` |

## 已知缺口與待辦

- 樹狀內之下列顯示屬 `w-jsonview-tree`,以其 1.0.61 實跑仍在:`Date`、`Map`、`Set`、`RegExp`、`Error` 為 `{0}`;`-0` 顯示 `0`、`BigInt` 不帶 `n`;字串之換行與連續空白併為一個空白;繼承屬性照列、稀疏陣列只列有值者.前者與末者為該套件帳本 R5 所載刻意不做.
- `w-jsonview-tree` 沒有限制層數、數量或延後建立子節點之選項,故 R7 為暫行作法.
- 刻意不做:不自動刪除舊的行(R5 第 3 點);循環參照不以標記顯示(R4 第 2 點).
- 沒有真瀏覽器之測試檔;改動版面、輸出時機或樹狀之呼叫方式時,依 R9 第 3 點人工確認.

## 最近一輪:co1780(2026-12-29)

- 依四件外審之發現改寫輸出流程,新增 R1～R9 與 `unit-WConsolelog`、`unit-readme`,刪除恆真之 `all`.
- 驗證:全套 `npm test` 48 passing、0 failing(`w-jsonview-tree` 1.0.61);改前改後之建置產物於無頭瀏覽器對拍 308 案,除 `id` 與 `white-space` 外 HTML 與截圖皆相同;20 層共用參照於 0.1 秒內完成,含排版於 0.3 秒內.
- 對 `w-jsonview-tree` 之提案見 `sgud/feedback/feedback.md` #1～#4.

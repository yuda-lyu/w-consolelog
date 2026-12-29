# w-consolelog
A console.log for browser.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-consolelog.svg?style=flat)](https://npmjs.org/package/w-consolelog) 
[![npm download](https://img.shields.io/npm/dt/w-consolelog.svg)](https://npmjs.org/package/w-consolelog) 
[![npm download](https://img.shields.io/npm/dm/w-consolelog.svg)](https://npmjs.org/package/w-consolelog) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-consolelog.svg)](https://www.jsdelivr.com/package/npm/w-consolelog)

## 定位
以類似console.log之方式把資料顯示於網頁,物件以樹狀展開

## 何時用 / 不適用
- 適用:裝置或環境看不到開發者工具時,把資料(含物件與陣列之樹狀展開)直接顯示於網頁
- 適用:示範或除錯頁面要逐行列出資料內容
- 不適用:Node.js端之日誌輸出請用`w-syslog`
- 不適用:要在自己的版面嵌入JSON樹狀檢視或表格,請用`w-jsonview-tree`、`w-jsonview-table`
- 不適用:以HTML標記排版之內容(字串一律以文字顯示,標記不會被解析)

## API 一覽
<!-- wpt:api:start -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| consolelog | args | 前端通過body元素展示console.log的數據，可包含Json樹狀物件資料 |

<!-- wpt:api:end -->

## Example
To view some examples for more understanding, visit examples:
> **small data:** [ex-small.html](https://yuda-lyu.github.io/w-consolelog/examples/ex-small.html) [[source code](https://github.com/yuda-lyu/w-consolelog/blob/master/docs/examples/ex-small.html)]

> **large data:** [ex-large.html](https://yuda-lyu.github.io/w-consolelog/examples/ex-large.html) [[source code](https://github.com/yuda-lyu/w-consolelog/blob/master/docs/examples/ex-large.html)]

## Installation

### Using npm(ES6 module):
> **Note:** w-consolelog depends on `lodash-es` and `w-jsonview-tree`. They are installed by npm, and are already included in the UMD file.
```alias
npm i w-consolelog
```
By import:
```alias
import log from 'w-consolelog'

let data={a1:123,a2:123.456,s1:'123',s2:'xyz',b1:true,f1:function(){},c1:[1.2,3.4,'5.6',false,function(){}],d1:{cid:'WK2WHS',name:'peter',unique:false,fun:function(){}}}

log(123,'abc123',true,false,function(){})
log(123,'abc123',data,true,false,function(){})
```

### In a browser(UMD module):

Add script for w-consolelog.
```alias
<script src="https://yuda-lyu.github.io/w-consolelog/dist/w-consolelog.umd.js"></script>
```

Directly use:
```alias
let log=window['w-consolelog']

let data={a1:123,a2:123.456,s1:'123',s2:'xyz',b1:true,f1:function(){},c1:[1.2,3.4,'5.6',false,function(){}],d1:{cid:'WK2WHS',name:'peter',unique:false,fun:function(){}}}

log(123,'abc123',true,false,function(){})
log(123,'abc123',data,true,false,function(){})
```

## 用法

瀏覽器範例,取自`examples/ex-small.html`(每次呼叫於`body`末尾新增一行):

```alias
<script src="https://yuda-lyu.github.io/w-consolelog/dist/w-consolelog.umd.js"></script>
<script>
    let log = window['w-consolelog']
    let data1 = { a1: 123, a2: 123.456, s1: '123', b1: true, c1: [1.2, 3.4, '5.6', false] }
    log(123, 'abc123', true, false, function(){})
    log(data1, 123, 'abc123')
</script>
```

### 顯示規則
- 字串與函數原始碼以文字顯示,HTML標記不解析,換行、tab與連續空白照原樣顯示.
- 數字、布林值以文字顯示;`-0`顯示`-0`,`BigInt`帶`n`(例如`10n`).
- 物件、陣列與其餘之值由`w-jsonview-tree`顯示,預先全部展開,規則見該套件之README.其中之`-0`顯示`0`、`BigInt`不帶`n`、字串之換行與連續空白併為一個空白;`Date`、`Map`、`Set`、`RegExp`、`Error`顯示為沒有內容之`{0}`,請先轉成字串、陣列或一般物件再傳入.
- 無法顯示之參數顯示固定文字`無法顯示`,不拋錯,同一次呼叫之其餘參數與其後之呼叫照常顯示.含循環參照、巢狀達數千層、讀取其屬性時拋錯者屬此.
- 一個參數至多顯示10000個節點(物件、陣列與每個值各為一個).由上層往下層逐一放入,放不下之物件或陣列顯示固定文字`內容過大,未展開`;要看其內容時,另以該部分呼叫.

### 輸出時機
- 已有`body`時,於呼叫返回前完成,顯示呼叫當下之內容,其後修改該物件不影響已顯示者.
- 尚未有`body`時(例如於`head`內之`script`呼叫),待頁面解析完成(`DOMContentLoaded`)後才依呼叫次序輸出,顯示輸出當時之內容:呼叫後、輸出前修改該物件者,顯示修改後之內容.其間若於`body`出現後再次呼叫,等待中者先輸出.
- 不會自動刪除舊的行.長時間高頻呼叫時頁面之元素會持續增加,須自行清除,例如移除`body`內之舊行.清除後不會再冒出先前已輸出之行;尚未有`body`而等待中者不在此限,仍會輸出.

## Breaking changes

### 晚於 1.0.42

| 情形 | 改前 | 改後 | 使用端該怎麼改 |
| --- | --- | --- | --- |
| 字串含HTML標記 | 標記被解析 | 照原樣顯示為文字 | 以標記排版者改為自行建立元素;以`<br>`換行者改用`\n` |
| 函數原始碼含`<` | 其後之文字可能不見 | 顯示完整之原始碼 | 不必改 |
| 字串與函數原始碼含換行、tab或連續空白 | 併為一個空白 | 照原樣顯示(`white-space: pre-wrap`) | 要併為一個空白者先自行取代 |
| 已有`body`時之輸出時機 | 呼叫約1毫秒後才輸出,顯示當時之內容 | 呼叫返回前完成,顯示呼叫當下之內容 | 不必等待;依賴呼叫後之修改會顯示者,改為修改後才呼叫 |
| 於`body`內之`script`呼叫 | 該行可能排在其後之頁面內容之後 | 該行位於該`script`之後 | 要排在頁面內容之後者,於`DOMContentLoaded`後才呼叫 |
| 呼叫時尚未有`body` | 約1毫秒後仍沒有`body`時拋出`TypeError`,該次內容不見 | 頁面解析完成後依呼叫次序輸出 | 不必改 |
| 參數無法顯示(循環參照等) | 於計時器內拋錯,該參數與其後之參數空白 | 該參數顯示`無法顯示`,其餘照常 | 以全域之`error`事件偵測者,改為自行檢查資料 |
| 一個參數逾10000個節點 | 全部顯示,量大時頁面停止回應 | 放不下之物件與陣列顯示`內容過大,未展開` | 要看完整內容者分成數次呼叫 |
| `-0`與`BigInt`為參數 | 顯示`0`、不帶`n`且有縮排 | 顯示`-0`、帶`n`且位置同數字 | 不必改 |
| 新增之元素之`id` | 有`id-1`、`id-2`等;頁面已有相同之`id`時會改到原有元素 | 沒有`id` | 以該`id`取元素者,改取`body`末尾新增之元素 |
| 沒有`document`之環境(例如Node.js) | 於計時器內拋錯,呼叫端接不到 | 呼叫時即拋錯 | 該環境不要呼叫 |

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-consolelog/global.html).

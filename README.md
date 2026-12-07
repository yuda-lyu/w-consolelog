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
- 不適用:顯示來源不可信之字串(字串以`innerHTML`寫入,其中之HTML標記會被解析)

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
> **Note:** w-consolelog is not dependent on any package.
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

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-consolelog/global.html).

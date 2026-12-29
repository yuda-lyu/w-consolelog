import jv from 'w-jsonview-tree/src/WJsonviewTree.mjs'
import map from 'lodash-es/map.js'
import each from 'lodash-es/each.js'
import isArray from 'lodash-es/isArray.js'
import isNumber from 'lodash-es/isNumber.js'
import isString from 'lodash-es/isString.js'
import isBoolean from 'lodash-es/isBoolean.js'
import isFunction from 'lodash-es/isFunction.js'
import isObjectLike from 'lodash-es/isObjectLike.js'


let MAX_NODES = 10000 //一個參數至多顯示之節點數
let TEXT_FAILED = '無法顯示'
let TEXT_TOO_LARGE = '內容過大,未展開'


let queue = [] //待輸出之各次呼叫, 於body出現前累積


//addDiv, 於line內新增元素並回傳, 不給id而直接持有元素: 頁面或另一份本套件可能已有相同之id
function addDiv(line, style) {
    let ele = document.createElement('div')
    ele.setAttribute('style', style)
    line.appendChild(ele)
    return ele
}


//getType, 單一值之型別, 其餘(物件、陣列、null等由樹狀顯示者)為空字串
function getType(data) {
    if (isNumber(data)) {
        return 'number'
    }
    if (isString(data)) {
        return 'string'
    }
    if (isBoolean(data)) {
        return 'boolean'
    }
    if (isFunction(data)) {
        return 'function'
    }
    if (typeof data === 'bigint') {
        return 'bigint'
    }
    return ''
}


//getText, 單一值之文字, -0與BigInt之寫法同瀏覽器主控台
function getText(data, type) {
    if (Object.is(data, -0)) {
        return '-0'
    }
    if (type === 'bigint') {
        return `${data}n`
    }
    return String(data)
}


//showText, 以文字節點顯示, 不解析其中之HTML
function showText(ele, text) {
    ele.style.margin = '4px 0px'
    ele.textContent = text
}


//hasAncestor, 某物件是否為其上層之一
function hasAncestor(item) {
    let p = item.parent
    while (p !== null && p.src !== item.src) {
        p = p.parent
    }
    return p !== null
}


//limitData, 產生供樹狀顯示之副本, 節點數以MAX_NODES為限, 含循環參照時拋錯
//  w-jsonview-tree一次建立全部節點, 而多處共用同一物件之資料展開後可達指數量級, 故須先設限
//  由上層往下層逐一放入, 放不下之物件與陣列以固定文字代替; 每個值只讀取一次(可能為getter), 放不下者不讀取其值
function limitData(data) {
    let out = {}
    let n = 1 //已放入之節點數
    let items = [{ src: data, parent: null, box: out, key: 'data' }]
    for (let item of items) { //處理途中加入之下層亦會走訪

        //check
        if (hasAncestor(item)) {
            throw new Error('invalid data: must not contain circular references')
        }

        //keys, 超過可放入之數量即停
        let keys = []
        for (let key in item.src) {
            keys.push(key)
            if (n + keys.length > MAX_NODES) {
                break
            }
        }
        if (n + keys.length > MAX_NODES) {
            item.box[item.key] = TEXT_TOO_LARGE
            continue
        }
        n += keys.length

        //沒有鍵者(例如Date、Map、null)原樣交出, 其顯示由w-jsonview-tree決定
        if (keys.length === 0) {
            item.box[item.key] = item.src
            continue
        }

        //box, 物件之副本沒有原型, 使'__proto__'亦為一般之鍵
        let box = isArray(item.src) ? [] : Object.create(null)
        item.box[item.key] = box
        each(keys, (key) => {
            let value = item.src[key]
            box[key] = value
            if (isObjectLike(value)) {
                items.push({ src: value, parent: item, box, key })
            }
        })

    }
    return out.data
}


//logItem, 顯示一個參數, 失敗時顯示固定文字而不拋錯, 使其餘參數與其後之呼叫照常
function logItem(ele, data) {
    try {
        let type = getType(data)
        if (type === '') {
            jv(limitData(data), ele, { expanded: true })
            return
        }
        showText(ele, getText(data, type))
        if (type === 'string' || type === 'function') {
            ele.style.whiteSpace = 'pre-wrap' //保留換行與連續空白
        }
        ele.className = `wjv-json-${type}`
    }
    catch (err) {
        showText(ele, TEXT_FAILED)
    }
}


//logItems, 於body末尾新增一行
function logItems(args) {

    //line
    let line = document.createElement('div')
    line.className = 'CompCssDJsonViewTree'
    line.setAttribute('style', 'padding:5px 0px; border-bottom:1px solid #ddd;')

    //eles, 各參數之元素, 其間以逗號分隔
    let eles = map(args, (arg, i) => {
        if (i > 0) {
            addDiv(line, 'display:inline-block; vertical-align:top; padding-right:10px; margin:4px 0px;').textContent = ','
        }
        return addDiv(line, 'display:inline-block; vertical-align:top;')
    })

    //先放入該行才顯示各參數: 讀取參數時(例如getter內)若再呼叫本套件, 其行須排在本行之後
    document.body.appendChild(line)
    each(eles, (ele, i) => {
        logItem(ele, args[i])
    })

}


//flush, 依呼叫次序輸出
function flush() {
    while (queue.length > 0) {
        let args = queue.shift() //先取出才輸出: 輸出時可能再呼叫本套件
        logItems(args)
    }
}


//waitBody, 等到body出現才輸出
function waitBody() {

    //解析中: 於解析完成時輸出, 使各行位於頁面內容之後
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            if (document.body) {
                flush()
            }
            else {
                waitBody()
            }
        }, { once: true })
        return
    }

    //已解析完成而沒有body(例如被移除): 於body加入時輸出
    let ob = new MutationObserver(() => {
        if (document.body) {
            ob.disconnect()
            flush()
        }
    })
    ob.observe(document, { childList: true, subtree: true })

}


/**
 * 前端通過body元素展示console.log的數據，可包含Json樹狀物件資料
 *
 * 每次呼叫於body末尾新增一行，於返回前完成，顯示呼叫當下之內容。body尚未建立時(例如於head內之script呼叫)，待頁面解析完成後依呼叫次序輸出，顯示輸出當時之內容
 *
 * 無法顯示之參數(例如含循環參照)顯示固定文字，不拋錯，其餘參數照常顯示。一個參數至多顯示10000個節點，放不下之物件與陣列以固定文字代替
 *
 * @export
 * @param {*} args 輸入任意數據, 可輸入多組數據
 */
function consolelog(...args) {

    //hasBody, 先於queue讀取: 沒有document之環境於此拋錯, 不累積
    let hasBody = Boolean(document.body)

    queue.push(args)
    if (hasBody) {
        flush()
    }
    else if (queue.length === 1) {
        waitBody()
    }

}


export default consolelog

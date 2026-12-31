import jv from 'w-jsonview-tree/src/WJsonviewTree.mjs'
import map from 'lodash-es/map.js'
import each from 'lodash-es/each.js'
import isNumber from 'lodash-es/isNumber.js'
import isString from 'lodash-es/isString.js'
import isBoolean from 'lodash-es/isBoolean.js'
import isFunction from 'lodash-es/isFunction.js'


let MAX_NODES = 10000 //一個參數於呼叫當下至多展開之節點數
let TEXT_FAILED = '無法顯示'


let queue = [] //待輸出之各次呼叫, 於body出現前累積
let waiting = false //是否已在等待body, 同一時間至多一個等待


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


//logItem, 顯示一個參數, 失敗時顯示固定文字而不拋錯, 使其餘參數與其後之呼叫照常
function logItem(ele, data) {
    try {
        let type = getType(data)
        if (type === '') {
            jv(data, ele, { expanded: true, lazy: true, maxNodes: MAX_NODES }) //逾上限者為收合之列, 點選展開時才讀取其值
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


//flush, 依呼叫次序輸出, 沒有body時(含輸出途中被移除)停止並等待
function flush() {
    while (queue.length > 0 && document.body) {
        let args = queue.shift() //先取出才輸出: 輸出時可能再呼叫本套件
        logItems(args)
    }
    if (queue.length > 0) {
        waitBody()
    }
}


//waitBody, 等到body出現才輸出
function waitBody() {

    //check
    if (waiting) {
        return
    }
    waiting = true

    //end, 結束等待並輸出
    let end = () => {
        waiting = false
        flush()
    }

    //解析中: 於解析完成時輸出, 使各行位於頁面內容之後
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', end, { once: true })
        return
    }

    //已解析完成而沒有body(例如被移除): 於body加入時輸出, 其間已由其後之呼叫全部輸出者不再等待
    let ob = new MutationObserver(() => {
        if (document.body || queue.length === 0) {
            ob.disconnect()
            end()
        }
    })
    ob.observe(document, { childList: true, subtree: true })

}


/**
 * 前端通過body元素展示console.log的數據，可包含Json樹狀物件資料
 *
 * 每次呼叫於body末尾新增一行，於返回前完成，顯示呼叫當下之內容。body尚未建立時(例如於head內之script呼叫)，待頁面解析完成後依呼叫次序輸出，顯示輸出當時之內容
 *
 * 物件與陣列自上層起展開至10000個節點，其餘為收合之列，點選展開時才讀取並顯示當時之內容。循環參照與讀取時拋錯之屬性於該處標示，無法顯示之參數顯示固定文字，皆不拋錯，其餘照常顯示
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
    else {
        waitBody()
    }

}


export default consolelog

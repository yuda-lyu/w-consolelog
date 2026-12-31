//logKit, 於Node.js載入本套件之原始碼並讀出畫面各行
//  w-jsonview-tree之原始碼首行匯入css, Node.js不認得此副檔名, 故以載入掛鉤換成空模組; document換成假DOM
import { registerHooks } from 'module'
import { createDocument, toHtml } from './fakeDom.mjs'


registerHooks({
    load(url, context, nextLoad) {
        if (url.endsWith('.css')) {
            return { format: 'module', source: '', shortCircuit: true }
        }
        return nextLoad(url, context)
    },
})


//匯入須在掛鉤就緒之後
let { default: consolelog } = await import('../../src/WConsolelog.mjs')


//loadAgain, 另載入一份本套件: 網址不同者為不同之模組, 各有自己之狀態
let loadAgain = async (name) => {
    let { default: log } = await import(`../../src/WConsolelog.mjs?copy=${name}`)
    return log
}


//useDocument, 換成新的假文件並回傳, opt見createDocument
let useDocument = (opt) => {
    globalThis.document = createDocument(opt)
    globalThis.MutationObserver = document.MutationObserver
    return document
}


//settle, 等待已排入之計時器與微任務執行完: 供斷言[其後不再有輸出], 以及使延後輸出之寫法亦有機會輸出
let settle = () => new Promise((resolve) => setTimeout(resolve, 5))


//drain, 使等待body者全部輸出並結束等待: 等待與佇列為模組層狀態, 供各案收尾
let drain = async () => {
    if (!document.body) {
        document.addBody()
    }
    document.parsed()
    document.body.appendChild(document.createElement('p'))
    await settle()
}


//lines, body內由本套件新增之各行
let lines = () => document.body.children.filter((v) => v.className === 'CompCssDJsonViewTree' && (v.getAttribute('style') || '').includes('border-bottom'))


//cells, 一行內各參數之元素(其間為逗號)
let cells = (line) => line.children.filter((v, i) => i % 2 === 0)


//rows, 樹狀顯示之各列, 依縮排層數於前方加空白; 'v'展開, '>'收合, '-'不可展開, 各欄以'|'分隔; hide為true者略去隱藏之列
let rows = (cell, hide = false) => {
    return cell.children.filter((v) => !(hide && v.hidden)).map((line) => {
        let icon = line.querySelector('.wicon')
        let mark = '-'
        if (icon) {
            mark = icon.classList.contains('w-caret-down') ? 'v' : '>'
        }
        let depth = Number.parseInt(line.style.marginLeft || '0', 10) / 24
        return '  '.repeat(depth) + [mark, ...line.children.slice(1).map((v) => v.textContent)].join('|')
    })
}


//toggle, 點選樹狀顯示之第i列之圖示, 展開或收合該列
let toggle = (cell, i) => {
    cell.children[i].querySelector('.wjv-caret-icon').click()
}


//read, 一格之內容: 單一值為其文字, 樹狀顯示為各列之陣列
let read = (cell) => cell.className === 'CompCssDJsonViewTree' ? rows(cell) : cell.textContent


//screen, 畫面各行之內容
let screen = () => lines().map((line) => cells(line).map(read))


export {
    consolelog,
    loadAgain,
    useDocument,
    settle,
    drain,
    lines,
    cells,
    rows,
    toggle,
    screen,
    toHtml
}

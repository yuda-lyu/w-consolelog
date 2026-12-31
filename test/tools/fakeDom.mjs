//fakeDom, 供單元測試使用之最小假DOM, 只提供本套件與w-jsonview-tree用到之介面
//  HTML字串以parse5解析(由w-package-tools帶入), 使以字串寫入HTML之寫法有與瀏覽器相同之結果
//比真實瀏覽器少者: 樣式之計算與排版、行內樣式之正規化(只重排為'鍵: 值;')、事件之擷取階段、選擇器(只支援body、#id與.類別)、after只收DocumentFragment、移除節點時不通知觀察者
import { parseFragment } from 'parse5'


//parseStyle, 把style屬性文字解析為有序之鍵值
let parseStyle = (s) => {
    let kv = new Map()
    for (let v of String(s || '').split(';')) {
        let i = v.indexOf(':')
        if (i > 0) {
            kv.set(v.slice(0, i).trim(), v.slice(i + 1).trim())
        }
    }
    return kv
}


//genStyle, 產生元素之style物件, 指派後以瀏覽器之格式寫回style屬性
let genStyle = (el) => {
    let toKey = (k) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
    return new Proxy({}, {
        get: (t, k) => parseStyle(el.attrs.style).get(toKey(k)) || '',
        set: (t, k, v) => {
            let kv = parseStyle(el.attrs.style)
            kv.set(toKey(k), String(v))
            el.attrs.style = [...kv].map(([a, b]) => `${a}: ${b};`).join(' ')
            return true
        },
    })
}


class El {

    constructor(tag, doc) {
        this.nodeType = 1
        this.tagName = String(tag).toUpperCase()
        this.ownerDocument = doc
        this.parentNode = null
        this.nodes = [] //子節點, 元素為El, 文字為字串
        this.attrs = {}
        this.listeners = {}
    }

    get children() {
        return this.nodes.filter((v) => v instanceof El)
    }

    get className() {
        return this.attrs.class || ''
    }

    set className(v) {
        this.attrs.class = String(v)
    }

    get hidden() {
        return Object.hasOwn(this.attrs, 'hidden')
    }

    set hidden(v) {
        if (v) {
            this.attrs.hidden = ''
        }
        else {
            delete this.attrs.hidden
        }
    }

    get style() {
        return genStyle(this)
    }

    get classList() {
        let read = () => this.className.split(/\s+/).filter(Boolean)
        let write = (cs) => {
            this.className = cs.join(' ')
        }
        return {
            add: (c) => write([...new Set([...read(), c])]),
            remove: (c) => write(read().filter((v) => v !== c)),
            replace: (from, to) => write(read().map((v) => v === from ? to : v)),
            contains: (c) => read().includes(c),
        }
    }

    get textContent() {
        return this.nodes.map((v) => v instanceof El ? v.textContent : v).join('')
    }

    set textContent(v) {
        this.children.forEach((el) => {
            el.parentNode = null
        })
        this.nodes = v === '' ? [] : [String(v)]
    }

    get innerText() {
        return this.textContent
    }

    set innerText(v) {
        this.textContent = v
    }

    get innerHTML() {
        throw new Error('fakeDom: innerHTML can not be read, use toHtml')
    }

    set innerHTML(v) {
        this.textContent = ''
        this.insertAdjacentHTML('beforeend', String(v))
    }

    insertAdjacentHTML(position, html) {
        if (position !== 'beforeend') {
            throw new Error('fakeDom: insertAdjacentHTML supports beforeend only')
        }
        let build = (parent, node) => {
            if (node.nodeName === '#text') {
                parent.nodes.push(node.value)
                return
            }
            let el = new El(node.nodeName, this.ownerDocument)
            for (let attr of node.attrs || []) {
                el.attrs[attr.name] = attr.value
            }
            (node.childNodes || []).forEach((v) => build(el, v))
            parent.appendChild(el)
        }
        parseFragment(html).childNodes.forEach((v) => build(this, v))
    }

    appendChild(el) {
        el.remove()
        el.parentNode = this
        this.nodes.push(el)
        this.ownerDocument.notify(this)
        return el
    }

    after(box) {
        if (box.nodeType !== 11) {
            throw new Error('fakeDom: after supports a document fragment only')
        }
        let parent = this.parentNode
        if (parent === null) {
            return
        }
        box.nodes.forEach((el) => {
            el.parentNode = parent
        })
        parent.nodes = parent.nodes.toSpliced(parent.nodes.indexOf(this) + 1, 0, ...box.nodes)
        box.nodes = []
        this.ownerDocument.notify(parent)
    }

    remove() {
        if (this.parentNode) {
            this.parentNode.nodes = this.parentNode.nodes.filter((v) => v !== this)
            this.parentNode = null
        }
    }

    setAttribute(k, v) {
        this.attrs[k] = String(v)
    }

    getAttribute(k) {
        return Object.hasOwn(this.attrs, k) ? this.attrs[k] : null
    }

    contains(el) {
        while (el && el !== this) {
            el = el.parentNode
        }
        return Boolean(el)
    }

    getClientRects() {
        return [{ height: 20 }]
    }

    addEventListener(name, fun) {
        this.listeners[name] = [...(this.listeners[name] || []), fun]
    }

    click() {
        let e = { type: 'click', target: this }
        for (let el = this; el; el = el.parentNode) {
            (el.listeners.click || []).forEach((fun) => fun(e))
        }
    }

    querySelectorAll(sel) {
        let match = (el) => {
            if (sel[0] === '.') {
                return el.classList.contains(sel.slice(1))
            }
            if (sel[0] === '#') {
                return el.attrs.id === sel.slice(1)
            }
            return el.tagName === sel.toUpperCase()
        }
        return this.children.flatMap((el) => [...(match(el) ? [el] : []), ...el.querySelectorAll(sel)])
    }

    querySelector(sel) {
        return this.querySelectorAll(sel)[0] || null
    }

}


//toHtml, 輸出元素之HTML, 屬性依設定之先後, 供比對整段結構
let toHtml = (el) => {
    let esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    let tag = el.tagName.toLowerCase()
    let attrs = Object.entries(el.attrs).map(([k, v]) => ` ${k}="${v}"`).join('')
    return `<${tag}${attrs}>${el.nodes.map((v) => v instanceof El ? toHtml(v) : esc(v)).join('')}</${tag}>`
}


/**
 * 產生一份假文件
 *
 * @param {Object} [opt={}] 輸入設定物件
 * @param {String} [opt.readyState='complete'] 輸入載入狀態, 'loading'為解析中
 * @param {Boolean} [opt.body=true] 輸入是否已有body
 * @return {Object} 回傳假文件, 另有供測試操作之addBody(加入body)、parsed(解析完成並觸發DOMContentLoaded)、MutationObserver
 */
function createDocument({ readyState = 'complete', body = true } = {}) {
    let observers = new Set()
    let listeners = []

    //create, 元素數有上限: 不終止之迴圈以拋錯現形, 不致用盡記憶體
    let count = 0
    let create = (tag) => {
        count += 1
        if (count > 100000) {
            throw new Error('fakeDom: too many elements')
        }
        return new El(tag, doc)
    }

    let doc = {
        readyState,

        get body() {
            return doc.documentElement.children.find((v) => v.tagName === 'BODY') || null
        },

        createElement(tag) {
            return create(tag)
        },

        createElementNS(ns, tag) {
            return create(tag)
        },

        createDocumentFragment() {
            let box = create('#document-fragment')
            box.nodeType = 11
            return box
        },

        querySelector(sel) {
            return doc.documentElement.querySelector(sel)
        },

        addEventListener(name, fun, { once = false } = {}) {
            listeners.push({ name, fun, once })
        },

        //notify, 某元素之子節點有增加, 通知觀察者(同瀏覽器於微任務呼叫)
        notify(parent) {
            if (!doc.documentElement.contains(parent)) {
                return
            }
            for (let ob of observers) {
                if (ob.subtree) { //觀察對象為文件, 未含subtree者只看得到documentElement之增減
                    queueMicrotask(() => {
                        if (observers.has(ob)) {
                            ob.fun([], ob)
                        }
                    })
                }
            }
        },

        //addBody, 加入body並回傳
        addBody() {
            return doc.documentElement.appendChild(new El('body', doc))
        },

        //parsed, 解析完成: 觸發DOMContentLoaded
        parsed() {
            doc.readyState = 'interactive'
            let funs = listeners.filter((v) => v.name === 'DOMContentLoaded')
            listeners = listeners.filter((v) => !(funs.includes(v) && v.once))
            funs.forEach((v) => v.fun({ type: 'DOMContentLoaded' }))
        },

        //countWaits, 尚在等待之監聽與觀察數
        countWaits() {
            return listeners.length + observers.size
        },

        MutationObserver: class {

            constructor(fun) {
                this.fun = fun
            }

            observe(target, { childList = false, subtree = false } = {}) {
                if (target !== doc || !childList) {
                    throw new TypeError('fakeDom: observe supports the document with childList only')
                }
                this.subtree = subtree
                observers.add(this)
            }

            disconnect() {
                observers.delete(this)
            }

        },
    }

    doc.documentElement = new El('html', doc)
    doc.documentElement.appendChild(new El('head', doc))
    if (body) {
        doc.addBody()
    }

    return doc
}


export {
    createDocument,
    toHtml
}

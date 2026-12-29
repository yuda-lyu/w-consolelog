import assert from 'assert/strict'
import { consolelog, loadAgain, useDocument, settle, lines, cells, rows, screen, toHtml } from './tools/logKit.mjs'


//畫面之讀法見tools/logKit.mjs: 單一值之格為其文字, 樹狀顯示之格為各列('v'展開、'>'收合、'-'不可展開, 縮排為層數)
//各案之編號(R1～R7)見sgud/rule/rulebook.md


let TEXT_FAILED = '無法顯示'
let TEXT_TOO_LARGE = '內容過大,未展開'


//現行版面: 分隔線、間距、逗號
let STYLE_LINE = 'padding:5px 0px; border-bottom:1px solid #ddd;'
let STYLE_COMMA = 'display:inline-block; vertical-align:top; padding-right:10px; margin:4px 0px;'
let STYLE_ITEM = 'display: inline-block; vertical-align: top; margin: 4px 0px;'


//產生含循環參照之物件, 未給者為只有一個值之物件: 值多者在巢狀不深時即達顯示量上限, 不會因超出呼叫堆疊而被發現
let genCircular = (o = { x: 1 }) => {
    o.self = o
    return o
}


//產生k層之巢狀物件
let genDeep = (k) => {
    let v = 1
    for (let i = 0; i < k; i++) {
        v = { a: v }
    }
    return v
}


//產生k層之共用參照: 每層之兩個鍵指向同一個下層, 沒有循環, 全部展開為2的k次方量級
//  讀取逾2萬次即拋錯: 沒有上限時不致用盡記憶體
let genShared = (k) => {
    let n = 0
    let read = (v) => {
        n += 1
        if (n > 20000) {
            throw new Error('too many reads')
        }
        return v
    }
    let v = { v: 1 }
    for (let i = 0; i < k; i++) {
        let sub = v
        v = {
            get a() {
                return read(sub)
            },
            get b() {
                return read(sub)
            },
        }
    }
    return v
}


describe('WConsolelog', function() {

    beforeEach(function() {
        useDocument()
    })

    describe('各種值之顯示(R1)', function() {

        it('should add a line of values separated by commas', async function() {
            let f = () => 1
            consolelog(123, true, false, f)
            await settle()
            assert.equal(lines().length, 1)
            assert.equal(toHtml(lines()[0]), [
                `<div class="CompCssDJsonViewTree" style="${STYLE_LINE}">`,
                `<div style="${STYLE_ITEM}" class="wjv-json-number">123</div>`,
                `<div style="${STYLE_COMMA}">,</div>`,
                `<div style="${STYLE_ITEM}" class="wjv-json-boolean">true</div>`,
                `<div style="${STYLE_COMMA}">,</div>`,
                `<div style="${STYLE_ITEM}" class="wjv-json-boolean">false</div>`,
                `<div style="${STYLE_COMMA}">,</div>`,
                `<div style="${STYLE_ITEM} white-space: pre-wrap;" class="wjv-json-function">() =&gt; 1</div>`,
                `</div>`,
            ].join(''))
        })

        it('should show objects and arrays as expanded trees', async function() {
            consolelog({ a: 1, b: { c: 'x' } }, [true, []])
            await settle()
            assert.deepEqual(screen(), [[
                ['v|object|{2}', '  -|a|:|1', '  v|b|{1}', '    -|c|:|x'],
                ['v|array|[2]', '  -|0|:|true', '  v|1|[0]'],
            ]])
            assert.equal(cells(lines()[0])[0].getAttribute('style'), 'display:inline-block; vertical-align:top;')
        })

        it('should show null in an object and in an array', async function() {
            consolelog({ a: null }, [null])
            await settle()
            assert.deepEqual(screen(), [[
                ['v|object|{1}', '  -|a|:|null'],
                ['v|array|[1]', '  -|0|:|null'],
            ]])
        })

        it('should show null, undefined and a symbol as single values', async function() {
            consolelog(null, undefined, Symbol('s'))
            await settle()
            assert.deepEqual(screen(), [[['-|null'], ['-|undefined'], ['-|Symbol(s)']]])
        })

        it('should show negative zero as -0 and a BigInt with the suffix n', async function() {
            consolelog(-0, 0, 10n, NaN, -1.5)
            await settle()
            assert.deepEqual(screen(), [['-0', '0', '10n', 'NaN', '-1.5']])
            assert.equal(toHtml(cells(lines()[0])[2]), `<div style="${STYLE_ITEM}" class="wjv-json-bigint">10n</div>`)
        })

        //README〈顯示規則〉所載屬w-jsonview-tree者; 該套件改變時本案轉紅, 須同步README
        it('should leave the content of trees to w-jsonview-tree', async function() {
            consolelog(new Date(0), new Map([['k', 1]]), new Set([1]), /x/, new Error('e'))
            consolelog([-0, 5n, Symbol('s')], [1, , 3], Object.create({ inherited: 1 }, { own: { value: 2, enumerable: true } })) // eslint-disable-line no-sparse-arrays
            await settle()
            assert.deepEqual(screen(), [
                [['v|object|{0}'], ['v|object|{0}'], ['v|object|{0}'], ['v|object|{0}'], ['v|object|{0}']],
                [
                    ['v|array|[3]', '  -|0|:|0', '  -|1|:|5', '  -|2|:|Symbol(s)'],
                    ['v|array|[2]', '  -|0|:|1', '  -|2|:|3'],
                    ['v|object|{2}', '  -|own|:|2', '  -|inherited|:|1'],
                ],
            ])
        })

        it('should show the text of number, string and boolean objects', async function() {
            consolelog(new Number(5), new String('ab'), new Boolean(false)) // eslint-disable-line no-new-wrappers
            await settle()
            assert.deepEqual(screen(), [['5', 'ab', 'false']])
        })

        it('should add an empty line when there is no argument', async function() {
            assert.equal(consolelog(), undefined)
            await settle()
            assert.equal(toHtml(document.body), `<body><div class="CompCssDJsonViewTree" style="${STYLE_LINE}"></div></body>`)
        })

        it('should add lines after the existing content of the page', async function() {
            document.body.appendChild(document.createElement('p'))
            consolelog(1)
            consolelog(2)
            await settle()
            assert.deepEqual(document.body.children.map((v) => v.tagName), ['P', 'DIV', 'DIV'])
            assert.deepEqual(screen(), [['1'], ['2']])
        })

    })

    describe('字串與函數原始碼為文字(R2)', function() {

        it('should show HTML in a string as text', async function() {
            let s = '<b>x</b> a<b &amp; <img src="x">'
            consolelog(s)
            await settle()
            assert.deepEqual(screen(), [[s]])
            assert.equal(cells(lines()[0])[0].children.length, 0)
        })

        it('should show the whole source of a function which contains HTML or a less-than sign', async function() {
            let f = new Function('a', 'b', `return a<b ? '<i>1</i>' : 2`) // eslint-disable-line no-new-func
            consolelog(f)
            await settle()
            assert.deepEqual(screen(), [[String(f)]])
            assert.equal(cells(lines()[0])[0].children.length, 0)
        })

        it('should keep line breaks, tabs and spaces of strings and functions only', async function() {
            let s = '  a\r\nb\tc   d '
            consolelog(s, () => 1, 1, true, 1n)
            await settle()
            assert.equal(screen()[0][0], s)
            assert.deepEqual(cells(lines()[0]).map((v) => v.style.whiteSpace), ['pre-wrap', 'pre-wrap', '', '', ''])
            assert.equal(toHtml(cells(lines()[0])[0]), `<div style="${STYLE_ITEM} white-space: pre-wrap;" class="wjv-json-string">${s}</div>`)
        })

    })

    describe('只寫入自己新增之元素(R3)', function() {

        it('should not change existing elements of the page whatever their ids are', async function() {
            for (let i = 1; i <= 200; i++) {
                let el = document.createElement('p')
                el.setAttribute('id', `id-${i}`)
                el.textContent = `原有${i}`
                document.body.appendChild(el)
            }
            consolelog('新資料', { a: 1 })
            await settle()
            let olds = document.body.children.slice(0, 200)
            assert.equal(olds.filter((v, i) => toHtml(v) === `<p id="id-${i + 1}">原有${i + 1}</p>`).length, 200)
            assert.deepEqual(screen(), [['新資料', ['v|object|{1}', '  -|a|:|1']]])
        })

        it('should show the lines of two copies of this package separately', async function() {
            let logA = await loadAgain('a')
            let logB = await loadAgain('b')
            assert.ok(logA !== logB, 'two copies are loaded')
            logA('first', { a: 1 })
            await settle()
            logB('second')
            await settle()
            assert.deepEqual(screen(), [['first', ['v|object|{1}', '  -|a|:|1']], ['second']])
        })

        it('should not give an id to any element', async function() {
            consolelog(1, 'a', { a: [1] })
            await settle()
            let html = toHtml(document.body)
            assert.ok(html.includes('wjv-json-number'))
            assert.equal(html.includes(' id='), false)
        })

    })

    describe('各參數互不影響(R4)', function() {

        //各種無法顯示之值
        let revoked = Proxy.revocable({}, {})
        revoked.revoke()
        let badText = () => 1
        badText.toString = () => {
            throw new Error('toString')
        }
        let kpBad = {
            'an object with a circular reference': genCircular(),
            'an indirect circular reference': { list: [genCircular()] },
            'a circular reference among many values': genCircular(new Array(500).fill(7)),
            'nesting beyond the call stack': genDeep(20000),
            'a getter which throws': {
                get a() {
                    throw new Error('getter')
                }
            },
            'a revoked proxy': revoked.proxy,
            'a function whose toString throws': badText,
        }

        Object.entries(kpBad).forEach(([name, bad]) => {
            it(`should show a fixed text for ${name}, and show the other arguments and later calls`, async function() {
                consolelog('前', bad, { ok: 1 })
                consolelog('下一行')
                await settle()
                let r = screen()
                assert.equal(r.length, 2)
                assert.equal(r[0].length, 3)
                assert.equal(r[0][0], '前')
                assert.ok(r[0][1] === TEXT_FAILED, 'the fixed text')
                assert.deepEqual(r[0][2], ['v|object|{1}', '  -|ok|:|1'])
                assert.deepEqual(r[1], ['下一行'])
                assert.equal(toHtml(cells(lines()[0])[1]), `<div style="${STYLE_ITEM}">${TEXT_FAILED}</div>`)
            })
        })

        it('should show an object which appears more than once without being circular', async function() {
            let o = { v: 1 }
            consolelog({ a: o, b: [o, o] })
            await settle()
            assert.deepEqual(screen(), [[[
                'v|object|{2}',
                '  v|a|{1}',
                '    -|v|:|1',
                '  v|b|[2]',
                '    v|0|{1}',
                '      -|v|:|1',
                '    v|1|{1}',
                '      -|v|:|1',
            ]]])
        })

    })

    describe('輸出之時機: 已有body(R5)', function() {

        it('should add the line before returning', function() {
            consolelog('a')
            assert.deepEqual(screen(), [['a']])
        })

        it('should show the content at the time of the call', async function() {
            let o = { v: 0 }
            for (let i = 0; i < 3; i++) {
                o.v = i
                consolelog(o)
            }
            o.v = 9
            await settle()
            assert.deepEqual(screen().map((r) => r[0][1]), ['  -|v|:|0', '  -|v|:|1', '  -|v|:|2'])
        })

        it('should not add the line again after the page is cleared', async function() {
            consolelog('old')
            document.body.textContent = ''
            await settle()
            assert.equal(document.body.children.length, 0)
        })

        it('should put the line of a call made while showing another after it', async function() {
            consolelog({
                get a() {
                    consolelog('內')
                    return 1
                }
            }, '外')
            await settle()
            assert.deepEqual(screen(), [[['v|object|{1}', '  -|a|:|1'], '外'], ['內']])
        })

    })

    describe('輸出之時機: 尚未有body(R6)', function() {

        it('should add the lines in order when the page is parsed', async function() {
            useDocument({ readyState: 'loading', body: false })
            consolelog(1)
            consolelog(2, 'a')
            consolelog(3)
            await settle()

            //解析至body而未完成: 其後之內容尚未加入, 不先輸出
            document.addBody()
            await settle()
            assert.equal(lines().length, 0)

            document.body.appendChild(document.createElement('p'))
            document.parsed()
            assert.deepEqual(document.body.children.map((v) => v.tagName), ['P', 'DIV', 'DIV', 'DIV'])
            assert.deepEqual(screen(), [['1'], ['2', 'a'], ['3']])
            assert.equal(document.countWaits(), 0)
        })

        it('should add the waiting lines first when a call is made after body appears', async function() {
            useDocument({ readyState: 'loading', body: false })
            consolelog(1)
            consolelog(2)
            document.addBody()
            consolelog(3)
            assert.deepEqual(screen(), [['1'], ['2'], ['3']])
            document.parsed()
            await settle()
            assert.deepEqual(screen(), [['1'], ['2'], ['3']])
        })

        it('should wait for body when the page is parsed without it', async function() {
            useDocument({ readyState: 'loading', body: false })
            consolelog(1)
            document.parsed()
            consolelog(2)
            await settle()
            document.addBody()
            await settle()
            assert.deepEqual(screen(), [['1'], ['2']])
            assert.equal(document.countWaits(), 0)
        })

        it('should wait for body when it is removed after the page is parsed', async function() {
            document.body.remove()
            consolelog(1)
            consolelog(2)

            //body以外之變動
            document.documentElement.children[0].appendChild(document.createElement('meta'))
            await settle()

            document.addBody()
            await settle()
            assert.deepEqual(screen(), [['1'], ['2']])
            assert.equal(document.countWaits(), 0)

            document.body.appendChild(document.createElement('p'))
            await settle()
            assert.deepEqual(screen(), [['1'], ['2']])
        })

        it('should wait again when body is removed again', async function() {
            for (let i = 1; i <= 2; i++) {
                document.body.remove()
                consolelog(i)
                await settle()
                document.addBody()
                await settle()
                assert.deepEqual(screen(), [[`${i}`]])
            }
        })

        it('should show the content at the time of output for a waiting call', function() {
            useDocument({ readyState: 'loading', body: false })
            let o = { v: 1 }
            consolelog(o)
            o.v = 2
            document.addBody()
            document.parsed()
            assert.deepEqual(screen(), [[['v|object|{1}', '  -|v|:|2']]])
        })

        it('should show a fixed text for a waiting argument which can not be shown', function() {
            useDocument({ readyState: 'loading', body: false })
            consolelog('前', genCircular(), '後')
            consolelog('下一行')
            document.addBody()
            document.parsed()
            assert.deepEqual(screen(), [['前', TEXT_FAILED, '後'], ['下一行']])
        })

    })

    describe('一個參數之顯示量上限(R7)', function() {

        //以計次斷言, 不比對上萬列之陣列: 不同時產生差異文字會用掉大量記憶體
        let count = (rs, text) => rs.filter((v) => v.includes(text)).length

        it('should show 10000 nodes, and a fixed text for an argument with one more', async function() {
            consolelog(new Array(9999).fill(7), new Array(10000).fill(7), 'a')
            await settle()
            let [r1, r2, r3] = screen()[0]
            assert.equal(r1.length, 10000)
            assert.equal(r1[0], 'v|array|[9999]')
            assert.equal(count(r1, ':|7'), 9999)
            assert.ok(r2.length === 1, 'only one row')
            assert.equal(r2[0], `-|${TEXT_TOO_LARGE}`)
            assert.equal(r3, 'a')
        })

        it('should count nodes for each argument separately', async function() {
            let a = new Array(6000).fill(7)
            consolelog(a, a)
            await settle()
            assert.deepEqual(screen()[0].map((r) => r.length), [6001, 6001])
        })

        it('should stop looking through the keys once they are too many', async function() {
            let n = 0
            let src = new Proxy(new Array(30000).fill(7), {
                getOwnPropertyDescriptor: (o, k) => {
                    n += 1
                    return Reflect.getOwnPropertyDescriptor(o, k)
                },
            })
            consolelog(src)
            await settle()
            assert.deepEqual(screen(), [[[`-|${TEXT_TOO_LARGE}`]]])
            assert.ok(n >= 10000 && n < 10010, `keys: ${n}`)
        })

        it('should show objects shared at 20 levels from the top to the limit, and the rows can be collapsed and expanded', async function() {
            consolelog(genShared(20))
            await settle()
            let cell = cells(lines()[0])[0]
            let r = rows(cell)
            assert.ok(r.length > 5000 && r.length <= 10000, `rows: ${r.length}`)

            //上層12層皆完整, 其下放不下者為固定文字
            for (let depth = 1; depth <= 12; depth++) {
                assert.equal(r.filter((v) => /^ */.exec(v)[0].length === depth * 2).length, 2 ** depth)
            }
            assert.ok(count(r, TEXT_TOO_LARGE) > 0)
            assert.equal(count(r, '{0}'), 0)

            //收合頂層後只剩一列, 再展開; 其下一層亦可收合
            let click = (i) => cell.children[i].querySelector('.wjv-caret-icon').click()
            click(0)
            assert.equal(rows(cell, true).length, 1)
            click(0)
            assert.equal(rows(cell, true).length, r.length)
            click(1)
            assert.ok(rows(cell, true).length < r.length)
            assert.equal(rows(cell, true)[1], '  >|a|{2}')
        })

        it('should show upper levels first, and what still fits after an oversized part', async function() {
            consolelog({ a: { a1: { a2: new Array(6000).fill(7) } }, b: new Array(9000).fill(8), c: 1, d: [{ e: 2 }] })
            await settle()
            let r = screen()[0][0]
            assert.equal(r.length, 9009) //頂層1、其鍵4、a1、a2、b之9000、d之1、e
            assert.equal(r[0], 'v|object|{4}')
            assert.equal(r[1], '  v|a|{1}')
            assert.equal(r[2], '    v|a1|{1}')
            assert.equal(r[3], `      -|a2|:|${TEXT_TOO_LARGE}`)
            assert.equal(r[4], '  v|b|[9000]')
            assert.equal(count(r, ':|8'), 9000)
            assert.deepEqual(r.slice(-4), ['  -|c|:|1', '  v|d|[1]', '    v|0|{1}', '      -|e|:|2'])
        })

        it('should read each value once, and not read the values of the omitted part', async function() {
            let reads = { shown: 0, omitted: 0 }
            let shown = {
                get v() {
                    reads.shown += 1
                    return { n: reads.shown }
                }
            }
            let omitted = {}
            for (let i = 0; i < 100; i++) {
                Object.defineProperty(omitted, `k${i}`, {
                    enumerable: true,
                    get: () => {
                        reads.omitted += 1
                        return 1
                    }
                })
            }
            consolelog({ list: new Array(9950).fill(7), shown, omitted })
            await settle()
            let r = screen()[0][0]
            assert.deepEqual(reads, { shown: 1, omitted: 0 })
            assert.deepEqual(r.slice(-4), ['  v|shown|{1}', '    v|v|{1}', '      -|n|:|1', `  -|omitted|:|${TEXT_TOO_LARGE}`])
        })

        //原物件交給w-jsonview-tree時會再被走訪一次, 副本則不會
        it('should hand an object without keys to w-jsonview-tree as it is', async function() {
            let n = 0
            let o = new Proxy(new Date(0), {
                ownKeys: (o) => {
                    n += 1
                    return Reflect.ownKeys(o)
                },
            })
            consolelog({ o })
            await settle()
            assert.deepEqual(screen(), [[['v|object|{1}', '  v|o|{0}']]])
            assert.equal(n, 2)
        })

        it('should keep the keys and their order as they are', async function() {
            let o = JSON.parse('{ "z": 1, "10": 2, "9": 3, "__proto__": { "x": 4 }, "constructor": 5, "length": 6 }')
            let a = [1, 2]
            a.name = 'n'
            consolelog(o, a)
            await settle()
            assert.deepEqual(screen(), [[
                ['v|object|{6}', '  -|9|:|3', '  -|10|:|2', '  -|z|:|1', '  v|__proto__|{1}', '    -|x|:|4', '  -|constructor|:|5', '  -|length|:|6'],
                ['v|array|[3]', '  -|0|:|1', '  -|1|:|2', '  -|name|:|n'],
            ]])
        })

        it('should not change the data', async function() {
            let o = { a: [1, { b: 2 }], c: new Array(10000).fill(7) }
            let s = JSON.stringify(o)
            consolelog(Object.freeze(o))
            await settle()
            assert.equal(screen()[0][0].at(-1), `  -|c|:|${TEXT_TOO_LARGE}`)
            assert.ok(JSON.stringify(o) === s, 'the data is the same')
        })

    })

})

import assert from 'assert/strict'
import { consolelog, loadAgain, useDocument, settle, drain, lines, cells, rows, toggle, screen, toHtml } from './tools/logKit.mjs'


//畫面之讀法見tools/logKit.mjs: 單一值之格為其文字, 樹狀顯示之格為各列('v'展開、'>'收合、'-'不可展開, 縮排為層數)
//各案之編號(R1～R7)見sgud/rule/rulebook.md


let TEXT_FAILED = '無法顯示'


//現行版面: 分隔線、間距、逗號
let STYLE_LINE = 'padding:5px 0px; border-bottom:1px solid #ddd;'
let STYLE_COMMA = 'display:inline-block; vertical-align:top; padding-right:10px; margin:4px 0px;'
let STYLE_ITEM = 'display: inline-block; vertical-align: top; margin: 4px 0px;'


//產生toString拋錯之函數: 直接作為參數時無法顯示
let genBadText = () => {
    let f = () => 1
    f.toString = () => {
        throw new Error('toString')
    }
    return f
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

    //使等待中者全部輸出, 前一案失敗時不影響其後之案
    afterEach(async function() {
        await drain()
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
            consolelog(new Date(0), new Map([['k', 1]]), new Set(['x']), /x/g, new TypeError('e'))
            consolelog([-0, 5n, Symbol('s'), 'a\n  b'], [1, , 3], Object.create({ inherited: 1 }, { own: { value: 2, enumerable: true } })) // eslint-disable-line no-sparse-arrays
            consolelog({ d: new Date(NaN), m: new Map(), s: new Set([[1]]), r: /y/, e: new Error('') })
            await settle()
            assert.deepEqual(screen(), [
                [
                    ['-|1970-01-01T00:00:00.000Z'],
                    ['v|Map|{1}', '  v|0|[2]', '    -|0|:|k', '    -|1|:|1'],
                    ['v|Set|{1}', '  -|0|:|x'],
                    ['-|/x/g'],
                    ['-|TypeError: e'],
                ],
                [
                    ['v|array|[4]', '  -|0|:|-0', '  -|1|:|5n', '  -|2|:|Symbol(s)', '  -|3|:|a\n  b'],
                    ['v|array|[2]', '  -|0|:|1', '  -|2|:|3'],
                    ['v|object|{2}', '  -|own|:|2', '  -|inherited|:|1'],
                ],
                [[
                    'v|object|{5}',
                    '  -|d|:|Invalid Date',
                    '  v|m|Map|{0}',
                    '  v|s|Set|{1}',
                    '    v|0|[1]',
                    '      -|0|:|1',
                    '  -|r|:|/y/',
                    '  -|e|:|Error',
                ]],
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
        let kpBad = {
            'a revoked proxy': revoked.proxy,
            'a function whose toString throws': genBadText(),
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

        it('should mark a circular reference at its place, and show the rest', async function() {
            let o = { x: 1, y: { z: 2 } }
            o.self = o
            o.y.up = o
            let m = new Map()
            m.set('m', m)
            let list = [o]
            consolelog('前', o, { list }, m, '後')
            await settle()
            assert.deepEqual(screen(), [[
                '前',
                ['v|object|{3}', '  -|x|:|1', '  v|y|{2}', '    -|z|:|2', '    -|up|:|[Circular]', '  -|self|:|[Circular]'],
                [
                    'v|object|{1}',
                    '  v|list|[1]',
                    '    v|0|{3}',
                    '      -|x|:|1',
                    '      v|y|{2}',
                    '        -|z|:|2',
                    '        -|up|:|[Circular]',
                    '      -|self|:|[Circular]',
                ],
                ['v|Map|{1}', '  v|0|[2]', '    -|0|:|m', '    -|1|:|[Circular]'],
                '後',
            ]])
        })

        it('should mark a value which can not be read at its place, and show the rest', async function() {
            consolelog('前', {
                a: 1,
                get b() {
                    throw new Error('getter')
                },
                c: revoked.proxy,
                d: genBadText(),
                e: { f: 2 },
            }, '後')
            await settle()
            assert.deepEqual(screen(), [[
                '前',
                ['v|object|{5}', '  -|a|:|1', '  -|b|:|[Unreadable]', '  -|c|:|[Unreadable]', '  -|d|:|[Unreadable]', '  v|e|{1}', '    -|f|:|2'],
                '後',
            ]])
        })

        //整機忙碌時牆鐘時間會偏長: 逾1秒者以同時所量之同節點數而不巢狀之資料作對照, 為其40倍以內亦可(實測10～24倍), 至多量5次
        it('should finish within one second for data nested 10000 levels, and show the other arguments and later calls', async function() {
            let run = (v) => {
                useDocument()
                let t = performance.now()
                consolelog('前', v, { ok: 1 })
                return performance.now() - t
            }
            let rs = []
            let ok = false
            for (let i = 0; i < 5 && !ok; i++) {
                let base = run(new Array(9999).fill(1))
                let ms = run(genDeep(10000))
                ok = ms < 1000 || ms < base * 40
                rs.push(`${Math.round(ms)} ms, base ${Math.round(base)} ms`)
            }
            consolelog('下一行')
            await settle()
            assert.ok(ok, rs.join('; '))
            let r = screen()
            assert.equal(r.length, 2)
            assert.equal(r[0].length, 3)
            assert.equal(r[0][0], '前')
            assert.equal(r[0][1].length, 10000) //不因層數而不顯示, 自上層起展開至上限
            assert.deepEqual(r[0][2], ['v|object|{1}', '  -|ok|:|1'])
            assert.deepEqual(r[1], ['下一行'])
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

        it('should show the content at the time of expanding for a part which has not been built', async function() {
            let list = new Array(10000).fill(7)
            let o = { v: 1, list }
            consolelog(o)
            o.v = 2
            list.length = 2
            list[0] = { w: 8 }
            await settle()
            let cell = cells(lines()[0])[0]
            assert.deepEqual(rows(cell), ['v|object|{2}', '  -|v|:|1', '  >|list|[10000]'])
            toggle(cell, 2)
            list[1] = 9
            assert.deepEqual(rows(cell), ['v|object|{2}', '  -|v|:|1', '  v|list|[2]', '    >|0|{1}', '    -|1|:|7'])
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
            assert.equal(document.countWaits(), 1)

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
            assert.equal(document.countWaits(), 1)

            //body以外之變動
            document.documentElement.children[0].appendChild(document.createElement('meta'))
            await settle()
            assert.equal(document.countWaits(), 1)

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
            consolelog('前', genBadText(), '後')
            consolelog('下一行')
            document.addBody()
            document.parsed()
            assert.deepEqual(screen(), [['前', TEXT_FAILED, '後'], ['下一行']])
        })

        //genRemover, 產生讀取其值時移除body之物件, fun於移除後呼叫
        let genRemover = (fun = () => {}) => {
            return {
                get a() {
                    document.body.remove()
                    fun()
                    return 1
                }
            }
        }
        let REMOVER = ['v|object|{1}', '  -|a|:|1']

        //兩種等待方式: 解析中、解析完成而沒有body
        let kpWait = {
            'while the page is being parsed': {
                begin: () => useDocument({ readyState: 'loading', body: false }),
                end: () => {
                    let body = document.addBody()
                    document.parsed()
                    return body
                },
            },
            'after the page is parsed': {
                begin: () => useDocument({ body: false }),
                end: () => document.addBody(),
            },
        }

        Object.entries(kpWait).forEach(([name, { begin, end }]) => {

            it(`should keep the lines not yet added when body is removed by one of the calls made ${name}`, async function() {
                begin()
                consolelog('一')
                consolelog(genRemover())
                consolelog('三')
                consolelog('四')
                let body = end()
                await settle()
                assert.ok(document.body === null, 'body is removed')
                assert.equal(document.countWaits(), 1)
                assert.equal(body.children.length, 2)
                assert.deepEqual(rows(cells(body.children[1])[0]), REMOVER)

                document.addBody()
                await settle()
                assert.deepEqual(screen(), [['三'], ['四']])
                assert.equal(document.countWaits(), 0)
            })

            //只剩一次呼叫時亦須等待
            it(`should keep the last line when body is removed by the call before it made ${name}`, async function() {
                begin()
                consolelog(genRemover())
                consolelog('二')
                end()
                await settle()
                assert.ok(document.body === null, 'body is removed')
                assert.equal(document.countWaits(), 1)

                document.addBody()
                await settle()
                assert.deepEqual(screen(), [['二']])
                assert.equal(document.countWaits(), 0)
            })

            it(`should keep a line of a call made while adding the lines of the calls made ${name}`, async function() {
                begin()
                consolelog({
                    get a() {
                        consolelog('內')
                        return 1
                    }
                })
                consolelog(genRemover(() => consolelog('移除後')))
                consolelog('三')
                let body = end()
                await settle()
                assert.ok(document.body === null, 'body is removed')
                assert.equal(document.countWaits(), 1)
                assert.equal(body.children.length, 2)
                assert.deepEqual(rows(cells(body.children[1])[0]), REMOVER)

                document.addBody()
                consolelog('最後')
                assert.deepEqual(screen(), [['三'], ['內'], ['移除後'], ['最後']])
            })

        })

        it('should go on with the lines when body is replaced by a call which is waiting', async function() {
            useDocument({ readyState: 'loading', body: false })
            consolelog(genRemover(() => document.addBody()))
            consolelog('二')
            document.addBody()
            document.parsed()
            assert.deepEqual(screen(), [['二']])
            assert.equal(document.countWaits(), 0)
        })

        it('should add the line of a call made after the call being shown has removed body', async function() {
            let body = document.body
            consolelog(genRemover(() => consolelog('內')), '外')
            assert.deepEqual(cells(body.children[0]).map((v) => v.children.length > 0 ? v.children.length : v.textContent), [2, '外'])
            assert.equal(document.countWaits(), 1)
            document.addBody()
            await settle()
            assert.deepEqual(screen(), [['內']])
            assert.equal(document.countWaits(), 0)
        })

        it('should not wait for body when nothing is left at the end of parsing', async function() {
            useDocument({ readyState: 'loading', body: false })
            consolelog(1)
            document.addBody()
            consolelog(2)
            assert.deepEqual(screen(), [['1'], ['2']])
            document.body.remove()
            document.parsed()
            assert.equal(document.countWaits(), 0)

            //其後之呼叫仍會等待
            consolelog(3)
            assert.equal(document.countWaits(), 1)
            document.addBody()
            await settle()
            assert.deepEqual(screen(), [['3']])
        })

        it('should stop waiting at the next change of the page once nothing is left', async function() {
            document.body.remove()
            consolelog(1)
            document.addBody()
            consolelog(2)
            assert.deepEqual(screen(), [['1'], ['2']])
            document.body.remove()
            await settle()
            assert.equal(document.countWaits(), 0)

            //其後之呼叫仍會等待
            consolelog(3)
            assert.equal(document.countWaits(), 1)
            document.addBody()
            await settle()
            assert.deepEqual(screen(), [['3']])
        })

        it('should wait only once when a call is made before the former waiting ends', async function() {
            document.body.remove()
            consolelog(1)
            document.addBody()
            consolelog(2)
            document.body.remove()
            consolelog(3)
            consolelog(4)
            assert.equal(document.countWaits(), 1)
            await settle()
            assert.equal(document.countWaits(), 1)
            document.addBody()
            await settle()
            assert.deepEqual(screen(), [['3'], ['4']])
            assert.equal(document.countWaits(), 0)
        })

        it('should throw where there is no document, and not add the line afterwards', async function() {
            let doc = globalThis.document
            delete globalThis.document
            try {
                assert.throws(() => consolelog('沒有document'), ReferenceError)
            }
            finally {
                globalThis.document = doc
            }
            consolelog('有document')
            await settle()
            assert.deepEqual(screen(), [['有document']])
        })

    })

    describe('一個參數之顯示量上限(R7)', function() {

        //以計次斷言, 不比對上萬列之陣列: 不同時產生差異文字會用掉大量記憶體
        let count = (rs, text) => rs.filter((v) => v.includes(text)).length

        it('should expand 10000 nodes, and collapse an argument with one more', async function() {
            consolelog(new Array(9999).fill(7), new Array(10000).fill(7), 'a')
            await settle()
            let [r1, r2, r3] = screen()[0]
            assert.equal(r1.length, 10000)
            assert.equal(r1[0], 'v|array|[9999]')
            assert.equal(count(r1, ':|7'), 9999)
            assert.ok(r2.length === 1, 'only one row')
            assert.equal(r2[0], '>|array|[10000]')
            assert.equal(r3, 'a')
        })

        //點選不受上限限制; 收合後只剩一列
        it('should show all children of a collapsed row when it is expanded, even beyond the limit', async function() {
            consolelog(new Array(10000).fill(7))
            await settle()
            let cell = cells(lines()[0])[0]
            toggle(cell, 0)
            let r = rows(cell, true)
            assert.equal(r.length, 10001)
            assert.equal(r[0], 'v|array|[10000]')
            assert.equal(count(r, ':|7'), 10000)
            toggle(cell, 0)
            assert.equal(rows(cell, true).length, 1)
        })

        //Map之每一筆為3個節點: 該筆、鍵、值
        let genSet = (n) => new Set(Array.from({ length: n }, (v, i) => i))
        let genMap = (n) => new Map(Array.from({ length: n }, (v, i) => [`k${i}`, i]))
        let kpList = {
            'a Set of 9999 values': [genSet(9999), 10000, 'v|Set|{9999}', 0],
            'a Set of 10000 values': [genSet(10000), 1, '>|Set|{10000}', 1],
            'a Map of 3333 entries': [genMap(3333), 10000, 'v|Map|{3333}', 0],
            'a Map of 3334 entries': [genMap(3334), 9999, 'v|Map|{3334}', 2],
            'a Map of 10000 entries': [genMap(10000), 1, '>|Map|{10000}', 1],
        }
        Object.entries(kpList).forEach(([name, [data, size, first, collapsed]]) => {
            it(`should count the content as nodes for ${name}`, async function() {
                consolelog(data)
                await settle()
                let r = screen()[0][0]
                assert.deepEqual([r.length, r[0], count(r, '>|')], [size, first, collapsed])
            })
        })

        it('should show the content of a large Map when it is expanded', async function() {
            consolelog(genMap(10000))
            await settle()
            let cell = cells(lines()[0])[0]
            toggle(cell, 0)
            toggle(cell, 1)
            let r = rows(cell, true)
            assert.equal(r.length, 10003)
            assert.deepEqual(r.slice(0, 5), ['v|Map|{10000}', '  v|0|[2]', '    -|0|:|k0', '    -|1|:|0', '  >|1|[2]'])
        })

        it('should count nodes for each argument separately', async function() {
            let a = new Array(6000).fill(7)
            consolelog(a, a)
            await settle()
            assert.deepEqual(screen()[0].map((r) => r.length), [6001, 6001])
        })

        it('should show objects shared at 20 levels from the top to the limit, and the rows can be collapsed and expanded', async function() {
            consolelog(genShared(20))
            await settle()
            let cell = cells(lines()[0])[0]
            let r = rows(cell)
            assert.ok(r.length > 5000 && r.length <= 10000, `rows: ${r.length}`)

            //上層12層皆完整, 其下放不下者為收合之列並顯示數量
            for (let depth = 1; depth <= 12; depth++) {
                assert.equal(r.filter((v) => /^ */.exec(v)[0].length === depth * 2).length, 2 ** depth)
            }
            assert.ok(count(r, '>|') > 0)
            assert.equal(count(r, '>|'), count(r, '{2}') - (r.length - 1) / 2)
            assert.equal(count(r, '{0}'), 0)

            //點選收合之列只展開其下一層
            let i = r.findIndex((v) => v.includes('>|'))
            toggle(cell, i)
            let r2 = rows(cell, true)
            assert.equal(r2.length, r.length + 2)
            assert.deepEqual(r2.slice(i, i + 3).map((v) => v.trim()), ['v|a|{2}', '>|a|{2}', '>|b|{2}'])
            toggle(cell, i)
            assert.equal(rows(cell, true).length, r.length)

            //收合頂層後只剩一列, 再展開; 其下一層亦可收合
            toggle(cell, 0)
            assert.equal(rows(cell, true).length, 1)
            toggle(cell, 0)
            assert.equal(rows(cell, true).length, r.length)
            toggle(cell, 1)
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
            assert.equal(r[3], '      >|a2|[6000]')
            assert.equal(r[4], '  v|b|[9000]')
            assert.equal(count(r, ':|8'), 9000)
            assert.deepEqual(r.slice(-4), ['  -|c|:|1', '  v|d|[1]', '    v|0|{1}', '      -|e|:|2'])
        })

        it('should read each value once, and read the values of a collapsed part only when it is expanded', async function() {
            let reads = { shown: 0, collapsed: 0 }
            let shown = {
                get v() {
                    reads.shown += 1
                    return { n: reads.shown }
                }
            }
            let collapsed = {}
            for (let i = 0; i < 100; i++) {
                Object.defineProperty(collapsed, `k${i}`, {
                    enumerable: true,
                    get: () => {
                        reads.collapsed += 1
                        return 1
                    }
                })
            }
            consolelog({ list: new Array(9950).fill(7), shown, collapsed })
            await settle()
            let cell = cells(lines()[0])[0]
            let r = rows(cell)
            assert.deepEqual(reads, { shown: 1, collapsed: 0 })
            assert.deepEqual(r.slice(-4), ['  v|shown|{1}', '    v|v|{1}', '      -|n|:|1', '  >|collapsed|{100}'])

            //展開時各讀取一次, 收合再展開不重讀
            for (let i = 0; i < 3; i++) {
                toggle(cell, r.length - 1)
                assert.deepEqual(reads, { shown: 1, collapsed: 100 })
            }
            assert.equal(rows(cell, true).length, r.length + 100)
        })

        it('should hand over the data itself whatever is in it', async function() {
            class A {

                constructor() {
                    this.d = new Date(0)
                    this.m = new Map([[1, /x/]])
                }

            }
            consolelog({ o: new A() })
            await settle()
            assert.deepEqual(screen(), [[[
                'v|object|{1}',
                '  v|o|{2}',
                '    -|d|:|1970-01-01T00:00:00.000Z',
                '    v|m|Map|{1}',
                '      v|0|[2]',
                '        -|0|:|1',
                '        -|1|:|/x/',
            ]]])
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

        //陣列之自有鍵'__proto__', 其值為單一值、物件、逾上限之陣列
        let kpProto = {
            'a single value': [123, ['  -|__proto__|:|123']],
            'an object': [{ x: 4 }, ['  v|__proto__|{1}', '    -|x|:|4']],
            'an array over the limit': [new Array(15000).fill(7), ['  >|__proto__|[15000]']],
        }
        Object.entries(kpProto).forEach(([name, [value, expected]]) => {
            it(`should list the key __proto__ of an array whose value is ${name}`, async function() {
                let a = [1, 2]
                Object.defineProperty(a, '__proto__', { value, enumerable: true })
                consolelog(a)
                await settle()
                let r = screen()[0][0]
                assert.equal(r.length, 3 + expected.length)
                assert.deepEqual(r, ['v|array|[3]', '  -|0|:|1', '  -|1|:|2', ...expected])
            })
        })

        it('should not change the data', async function() {
            let o = { a: [1, { b: 2 }], c: new Array(10000).fill(7) }
            let s = JSON.stringify(o)
            consolelog(Object.freeze(o))
            await settle()
            assert.equal(screen()[0][0].at(-1), '  >|c|[10000]')
            assert.ok(JSON.stringify(o) === s, 'the data is the same')
        })

    })

})

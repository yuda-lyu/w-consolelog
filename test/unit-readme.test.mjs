import assert from 'assert/strict'
import fs from 'fs'
import { consolelog, useDocument, settle, screen } from './tools/logKit.mjs'


//取README內全部呼叫本套件之程式碼區塊, 逐段實跑(R8)
let readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
let blocks = [...readme.matchAll(/```alias\n([\s\S]*?)```/g)].map((m) => m[1]).filter((c) => /\blog\(/.test(c))
let pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))


//toCode, 去除匯入列與script標籤, 只留可執行之程式碼
let toCode = (block) => {
    return block
        .replace(/^import log from 'w-consolelog'$/m, '')
        .replace(/^<script src=.*$/m, '')
        .replace(/^<\/?script>$/gm, '')
}


describe('README', function() {

    beforeEach(function() {
        useDocument()
    })

    it('should have three examples: npm, browser and usage', function() {
        assert.equal(blocks.length, 3)
        assert.ok(blocks[0].includes(`import log from 'w-consolelog'`))
        assert.ok(blocks[1].includes(`window['w-consolelog']`))
        assert.ok(blocks[2].includes('<script>'))
    })

    //各範例之兩行輸出, 各格以單一值之文字或樹狀之首列表示
    let FUN = 'function(){}'
    let expected = [
        [['123', 'abc123', 'true', 'false', FUN], ['123', 'abc123', 'v|object|{8}', 'true', 'false', FUN]],
        [['123', 'abc123', 'true', 'false', FUN], ['123', 'abc123', 'v|object|{8}', 'true', 'false', FUN]],
        [['123', 'abc123', 'true', 'false', FUN], ['v|object|{5}', '123', 'abc123']],
    ]

    blocks.forEach((block, i) => {
        it(`should add two lines by example ${i + 1}`, async function() {
            let isImport = block.includes('import log')
            let run = isImport ? new Function('log', toCode(block)) : new Function('window', toCode(block)) // eslint-disable-line no-new-func
            run(isImport ? consolelog : { 'w-consolelog': consolelog })
            await settle()
            assert.deepEqual(screen().map((line) => line.map((v) => Array.isArray(v) ? v[0] : v)), expected[i])
        })
    })

    it('should name the packages which this package depends on', function() {
        let note = readme.split('\n').find((v) => v.startsWith('> **Note:**'))
        let names = [...note.matchAll(/`([^`]+)`/g)].map((m) => m[1])
        assert.deepEqual(names, Object.keys(pkg.dependencies))
    })

})

import { readFileSync } from 'node:fs'
const src = readFileSync('./src/core.js','utf8')
// 找穿模循环的结构
const i = src.indexOf('for (let i = 0; i < boxes.length; i += 1)')
console.log(src.slice(i, i + 200))
console.log('...')
// 找 issues.push({ code: 'clash' 出现的次数和位置
let idx = -1, n = 0
while ((idx = src.indexOf("code: 'clash'", idx+1)) !== -1) { n++; console.log('clash 出现 @', idx, ' 行号约', src.slice(0,idx).split('\n').length) }
console.log('clash 定义处数量:', n)

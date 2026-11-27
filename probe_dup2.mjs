import { inspectBoard } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const r = inspectBoard(board)
// 全局：所有 code 的重复情况
const byCode = {}
for (const i of r.issues) {
  byCode[i.code] = byCode[i.code] || { total: 0, pairs: new Set() }
  byCode[i.code].total++
  byCode[i.code].pairs.add((i.parts||[]).slice().sort().join('|'))
}
for (const [code, v] of Object.entries(byCode)) console.log(code.padEnd(8), 'total', String(v.total).padStart(3), '唯一对', String(v.pairs.size).padStart(3), v.total > v.pairs.size ? `  ← 重复 ${v.total - v.pairs.size}` : '')
// 看重复的那两条是不是一模一样
const clash = r.issues.filter(i=>i.code==='clash')
const p29 = clash.filter(c=>c.parts.slice().sort().join('|')==='p29|p37')
console.log('\n同一对的两条:'); p29.forEach(c=>console.log('  depth=',c.depth,' msg=',c.message,' level=',c.level))

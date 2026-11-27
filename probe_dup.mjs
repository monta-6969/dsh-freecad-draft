import { inspectBoard } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const r = inspectBoard(board)
const clash = r.issues.filter(i=>i.code==='clash')
// 同一对零件是否被报了多次？
const seen = new Map()
for (const c of clash) { const k = c.parts.slice().sort().join('|'); seen.set(k, (seen.get(k)||0)+1) }
const dup = [...seen.entries()].filter(([k,v])=>v>1)
console.log('clash 总数', clash.length, ' 唯一零件对', seen.size, ' 重复的零件对', dup.length)
console.log('重复样例:'); dup.slice(0,6).forEach(([k,v])=>console.log('  ',k,'×',v))
// 检查是不是零件 id 重复
const ids = board.parts.map(p=>p.id)
const dupIds = ids.filter((id,i)=>ids.indexOf(id)!==i)
console.log('\n板里重复的零件 id:', dupIds.length, dupIds.slice(0,5))

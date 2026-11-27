import { inspectBoard } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const r = inspectBoard(board)
const clash = r.issues.filter(i => i.code === 'clash')
console.log('=== 前 6 条穿模 ===')
for (const c of clash.slice(0, 6)) console.log(' ', c.message)
console.log('\n=== 穿模深度分布 ===')
const depths = clash.map(c => { const m = /穿模约 ([\d.]+)/.exec(c.message); return m ? Number(m[1]) : 0 })
const buckets = {}
for (const d of depths) { const k = d < 1 ? '<1mm' : d < 5 ? '1-5mm' : d < 20 ? '5-20mm' : '>20mm'; buckets[k] = (buckets[k]||0)+1 }
console.log(JSON.stringify(buckets))
console.log('最深', Math.max(...depths), 'mm  最浅', Math.min(...depths), 'mm')

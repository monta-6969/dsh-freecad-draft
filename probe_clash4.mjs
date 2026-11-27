import { inspectBoard } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const byId = new Map(board.parts.map(p=>[p.id,p]))
const r = inspectBoard(board)
const clash = r.issues.filter(i=>i.code==='clash')
// 按「两边形状对」统计剩下的
const pairs = {}
for (const c of clash) { const a=byId.get(c.parts[0]),b=byId.get(c.parts[1]); const k=[a.shape,b.shape].sort().join(' × '); pairs[k]=(pairs[k]||0)+1 }
console.log('=== 剩余穿模的形状对 top 14 ===')
Object.entries(pairs).sort((x,y)=>y[1]-x[1]).slice(0,14).forEach(([k,v])=>console.log('  ',String(v).padStart(3),k))
console.log('\n=== 随机 12 条消息 ===')
const step = Math.max(1, Math.floor(clash.length/12))
for (let i=0;i<clash.length;i+=step) console.log('  ', clash[i].message)

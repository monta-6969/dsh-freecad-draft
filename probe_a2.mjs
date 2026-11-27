import { inspectBoard } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const byId = new Map(board.parts.map(p=>[p.id,p]))
const r = inspectBoard(board)
const clash = r.issues.filter(i=>i.code==='clash')
const pairs={}
for (const c of clash){const a=byId.get(c.parts[0]),b=byId.get(c.parts[1]);const k=[a.shape,b.shape].sort().join(' × ');pairs[k]=(pairs[k]||0)+1}
console.log('剩余 clash 形状对:'); Object.entries(pairs).sort((x,y)=>y[1]-x[1]).slice(0,10).forEach(([k,v])=>console.log('  ',String(v).padStart(3),k))
console.log('\n剩余 clash 前 14 条:')
clash.slice(0,14).forEach(c=>console.log('  ',c.message))
console.log('\n=== 归为 fitlike 的样例（确认没判错）===')
r.issues.filter(i=>i.code==='fitlike').slice(0,8).forEach(c=>console.log('  ',c.message))

import { inspectBoard, roundOf } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const byId = new Map(board.parts.map(p => [p.id, p]))
const r = inspectBoard(board)
const clash = r.issues.filter(i => i.code === 'clash')
// other 里：两边都是回转件吗？
let shapes = {}
for (const c of clash) {
  const a = byId.get(c.parts[0]), b = byId.get(c.parts[1])
  const A = roundOf(a), B = roundOf(b)
  let key
  if (A && B) key = '两边都是回转件'
  else if (!A && !B) key = '都不是回转件'
  else key = '一个回转一个不是'
  shapes[key] = (shapes[key]||0)+1
}
console.log('=== 按是否回转件 ==='); console.log(JSON.stringify(shapes, null, 1))
// 看形状对
const pairs = {}
for (const c of clash) {
  const a = byId.get(c.parts[0]), b = byId.get(c.parts[1])
  const k = [a.shape, b.shape].sort().join(' × ')
  pairs[k] = (pairs[k]||0)+1
}
console.log('\n=== 形状对 top 12 ===')
Object.entries(pairs).sort((x,y)=>y[1]-x[1]).slice(0,12).forEach(([k,v])=>console.log(' ', k, v))

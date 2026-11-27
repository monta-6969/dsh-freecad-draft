import { inspectBoard, obbOf, roundOf } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const byId = new Map(board.parts.map(p => [p.id, p]))
const r = inspectBoard(board)
const clash = r.issues.filter(i => i.code === 'clash')
const dot3 = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const projR = (box, ax) => box.h[0]*Math.abs(dot3(ax,box.a[0])) + box.h[1]*Math.abs(dot3(ax,box.a[1])) + box.h[2]*Math.abs(dot3(ax,box.a[2]))
const crossNorm = (u,v) => { const c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]; const n=Math.hypot(...c); return n<1e-9?null:c.map(x=>x/n) }
function nestInfo(a, b) {
  const A = obbOf(a), B = obbOf(b)
  const axes = [...A.a, ...B.a]
  for (const u of A.a) for (const v of B.a) { const c = crossNorm(u,v); if (c) axes.push(c) }
  const d = [B.c[0]-A.c[0], B.c[1]-A.c[1], B.c[2]-A.c[2]]
  let aInB = true, bInA = true
  for (const ax of axes) {
    const ra = projR(A,ax), rb = projR(B,ax), dist = Math.abs(dot3(ax,d))
    if (!(ra + dist <= rb + 1e-6)) aInB = false
    if (!(rb + dist <= ra + 1e-6)) bInA = false
    if (!aInB && !bInA) return null
  }
  return aInB ? 'aInB' : 'bInA'
}
// 外件的内孔够不够大？
function holeOf(p) {
  if (p.hole) return p.hole
  const f = (p.features||[]).find(x => x.kind === 'bore' || x.kind === 'tap')
  return f ? f.dia : 0
}
const stats = { shaftThroughBore: 0, buriedNoBore: 0, boreTooSmall: 0 }
const samples = { buriedNoBore: [], boreTooSmall: [] }
for (const c of clash) {
  const a = byId.get(c.parts[0]), b = byId.get(c.parts[1])
  const kind = nestInfo(a,b)
  if (!kind) continue
  const outer = kind === 'aInB' ? b : a
  const inner = kind === 'aInB' ? a : b
  const hole = holeOf(outer)
  const innerDia = Math.min(...(inner.extent||[1])) || 0
  if (hole >= innerDia * 0.9) stats.shaftThroughBore++
  else if (hole === 0) { stats.buriedNoBore++; if(samples.buriedNoBore.length<8) samples.buriedNoBore.push(`${c.message}  (外件 ${outer.shape} 无孔)`) }
  else { stats.boreTooSmall++; if(samples.boreTooSmall.length<8) samples.boreTooSmall.push(`${c.message} (孔 ⌀${hole} < 穿入 ⌀${innerDia.toFixed(0)})`) }
}
console.log('=== 完全嵌套的 80 条再细分 ===')
console.log(JSON.stringify(stats, null, 1))
console.log('\n--- 埋在里面但外件没孔（真该报）---'); samples.buriedNoBore.forEach(s=>console.log('  ',s))
console.log('\n--- 孔太小 ---'); samples.boreTooSmall.forEach(s=>console.log('  ',s))

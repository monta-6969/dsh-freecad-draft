import { inspectBoard, obbOf, obbPenetration, roundOf } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const byId = new Map(board.parts.map(p => [p.id, p]))
const r = inspectBoard(board)
const clash = r.issues.filter(i => i.code === 'clash')

const dot3 = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const projR = (box, ax) => box.h[0]*Math.abs(dot3(ax,box.a[0])) + box.h[1]*Math.abs(dot3(ax,box.a[1])) + box.h[2]*Math.abs(dot3(ax,box.a[2]))
const crossNorm = (u,v) => { const c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]; const n=Math.hypot(...c); return n<1e-9?null:c.map(x=>x/n) }

// 完全嵌套：对每根分离轴，较窄的那个盒子的投影区间完全落在另一个里面
function fullyNested(a, b) {
  const A = obbOf(a), B = obbOf(b)
  const axes = [...A.a, ...B.a]
  for (const u of A.a) for (const v of B.a) { const c = crossNorm(u,v); if (c) axes.push(c) }
  const d = [B.c[0]-A.c[0], B.c[1]-A.c[1], B.c[2]-A.c[2]]
  const centre = dot3 ? 0 : 0
  for (const ax of axes) {
    const ra = projR(A,ax), rb = projR(B,ax)
    const dist = Math.abs(dot3(ax,d))
    // A 在 B 里面：ra + dist <= rb ；B 在 A 里面：rb + dist <= ra
    const aInB = ra + dist <= rb + 1e-6
    const bInA = rb + dist <= ra + 1e-6
    if (!aInB && !bInA) return false   // 有某根轴上两边是「交叠」而不是「吞没」
  }
  return true
}

let nested = 0, realClash = 0
const nestedSamples = [], realSamples = []
for (const c of clash) {
  const a = byId.get(c.parts[0]), b = byId.get(c.parts[1])
  if (fullyNested(a, b)) { nested++; if (nestedSamples.length<12) nestedSamples.push(c.message) }
  else { realClash++; if (realSamples.length<12) realSamples.push(c.message) }
}
console.log('=== 用「完全嵌套」判据重新分类 ===')
console.log('完全吞没（套装）:', nested)
console.log('边界交叠（真撞）:', realClash)
console.log('\n--- 被吞没的样例 ---'); nestedSamples.forEach(s=>console.log('  ',s))
console.log('\n--- 真撞的样例 ---'); realSamples.forEach(s=>console.log('  ',s))

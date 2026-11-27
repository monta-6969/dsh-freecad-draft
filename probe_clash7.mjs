import { inspectBoard, obbOf } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const byId = new Map(board.parts.map(p=>[p.id,p]))
const r = inspectBoard(board)
const clash = r.issues.filter(i=>i.code==='clash')
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
// 一个点是否在 OBB 内
function pointInOBB(pt, box) {
  const d=[pt[0]-box.c[0],pt[1]-box.c[1],pt[2]-box.c[2]]
  for (let k=0;k<3;k++) if (Math.abs(dot3(d,box.a[k])) > box.h[k]) return false
  return true
}
// 用 8 个角点 + 中心的分布判断：一件有多大比例落在另一件里
function buriedFraction(inner, outer) {
  const Bi = obbOf(inner), Bo = obbOf(outer)
  const pts=[[0,0,0]]
  for (const sx of [-1,1]) for (const sy of [-1,1]) for (const sz of [-1,1]) {
    const l=[Bi.h[0]*sx, Bi.h[1]*sy, Bi.h[2]*sz]
    pts.push([l[0]*Bi.a[0][0]+l[1]*Bi.a[1][0]+l[2]*Bi.a[2][0],
              l[0]*Bi.a[0][1]+l[1]*Bi.a[1][1]+l[2]*Bi.a[2][1],
              l[0]*Bi.a[0][2]+l[1]*Bi.a[1][2]+l[2]*Bi.a[2][2]])
  }
  let inside=0
  for (const p of pts) if (pointInOBB([Bi.c[0]+p[0],Bi.c[1]+p[1],Bi.c[2]+p[2]], Bo)) inside++
  return inside/pts.length
}
let mostlyBuried=0, lapped=0
const lappedSamples=[], buriedSamples=[]
for (const c of clash) {
  const a=byId.get(c.parts[0]), b=byId.get(c.parts[1])
  const fa=buriedFraction(a,b), fb=buriedFraction(b,a)
  const m=Math.max(fa,fb)
  if (m >= 0.85) { mostlyBuried++; if(buriedSamples.length<8) buriedSamples.push(`${c.message}  (${(m*100).toFixed(0)}% 陷入)`) }
  else { lapped++; if(lappedSamples.length<8) lappedSamples.push(`${c.message}  (最多 ${(m*100).toFixed(0)}%)`) }
}
console.log('一件 >=85% 落在另一件里（整体陷入）:', mostlyBuried)
console.log('互有出入（搭接/叠放）:', lapped)
console.log('\n--- 整体陷入 ---'); buriedSamples.forEach(s=>console.log('  ',s))
console.log('\n--- 搭接 ---'); lappedSamples.forEach(s=>console.log('  ',s))

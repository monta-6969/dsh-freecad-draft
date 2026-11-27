import { inspectBoard, axisOfPart } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const byId = new Map(board.parts.map(p=>[p.id,p]))
const r = inspectBoard(board)
const clash = r.issues.filter(i=>i.code==='clash')
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
let coaxial=0, nonCoax=0
const coaxSamples=[], nonSamples=[]
for (const c of clash) {
  const a=byId.get(c.parts[0]), b=byId.get(c.parts[1])
  const A=axisOfPart(a), B=axisOfPart(b)
  const d=[b.at[0]-a.at[0],b.at[1]-a.at[1],b.at[2]-a.at[2]]
  const al=dot3(d,A), perp=Math.hypot(d[0]-A[0]*al,d[1]-A[1]*al,d[2]-A[2]*al)
  if (Math.abs(dot3(A,B))>0.995 && perp < 2) { coaxial++; if(coaxSamples.length<8) coaxSamples.push(c.message) }
  else { nonCoax++; if(nonSamples.length<10) nonSamples.push(c.message) }
}
console.log('剩余穿模里：同轴 =', coaxial, ' 非同轴 =', nonCoax)
console.log('\n--- 同轴样例（多半是配合，不是撞）---'); coaxSamples.forEach(s=>console.log('  ',s))
console.log('\n--- 非同轴样例（可能是真撞）---'); nonSamples.forEach(s=>console.log('  ',s))

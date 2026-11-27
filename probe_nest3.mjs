import { obbOf, obbPenetration } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const byId = new Map(board.parts.map(p => [p.id, p]))
const dot3 = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const projR = (box, ax) => box.h[0]*Math.abs(dot3(ax,box.a[0])) + box.h[1]*Math.abs(dot3(ax,box.a[1])) + box.h[2]*Math.abs(dot3(ax,box.a[2]))
const crossNorm = (u,v) => { const c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]; const n=Math.hypot(...c); return n<1e-9?null:c.map(x=>x/n) }
function nestDetail(a,b){
  const A=obbOf(a),B=obbOf(b); const axes=[...A.a,...B.a]
  for(const u of A.a)for(const v of B.a){const c=crossNorm(u,v);if(c)axes.push(c)}
  const d=[B.c[0]-A.c[0],B.c[1]-A.c[1],B.c[2]-A.c[2]]
  let aInB=true,bInA=true,fails=[]
  for(const ax of axes){
    const ra=projR(A,ax),rb=projR(B,ax),dist=Math.abs(dot3(ax,d))
    if(!(ra+dist<=rb+1e-6))aInB=false
    if(!(rb+dist<=ra+1e-6))bInA=false
    if(!aInB&&!bInA)return {nested:false,axisCount:axes.length}
  }
  return {nested:aInB||bInA,which:aInB?'aInB':'bInA'}
}
// 拿两条本该是「嵌套」的看看为什么没被判成
const pairs = [['上刀轮','上进料套管'],['上进料盘 B','上进料套管'],['上内支臂','上内轴承座']]
for (const [x,y] of pairs) {
  let a = byId.get(x), b = byId.get(y)
  if (!a) a = board.parts.find(p => p.label === x)
  if (!b) b = board.parts.find(p => p.label === y)
  if (!a || !b) { console.log(x, y, '找不到'); continue }
  const A = obbOf(a), B = obbOf(b)
  console.log(`\n${x} ↔ ${y}`)
  console.log('  a.h(半尺寸)', A.h.map(v=>v.toFixed(1)).join(' × '), ' b.h', B.h.map(v=>v.toFixed(1)).join(' × '))
  console.log('  嵌套?', JSON.stringify(nestDetail(a,b)))
}

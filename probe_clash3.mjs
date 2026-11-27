import { inspectBoard, obbOf, roundOf } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const byId = new Map(board.parts.map(p => [p.id, p]))
const r = inspectBoard(board)
const clash = r.issues.filter(i => i.code === 'clash')
const dot3 = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const projR = (box, ax) => box.h[0]*Math.abs(dot3(ax,box.a[0])) + box.h[1]*Math.abs(dot3(ax,box.a[1])) + box.h[2]*Math.abs(dot3(ax,box.a[2]))
const crossNorm = (u,v) => { const c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]; const n=Math.hypot(...c); return n<1e-9?null:c.map(x=>x/n) }
function fullyNested(a, b) {
  const A = obbOf(a), B = obbOf(b)
  const axes = [...A.a, ...B.a]
  for (const u of A.a) for (const v of B.a) { const c = crossNorm(u,v); if (c) axes.push(c) }
  const d = [B.c[0]-A.c[0], B.c[1]-A.c[1], B.c[2]-A.c[2]]
  for (const ax of axes) {
    const ra = projR(A,ax), rb = projR(B,ax), dist = Math.abs(dot3(ax,d))
    if (!(ra + dist <= rb + 1e-6 || rb + dist <= ra + 1e-6)) return false
  }
  return true
}
// 剩下的 262：按「两个件的轴是否平行/垂直/任意」分，并按穿深分
const rest = clash.filter(c => !fullyNested(byId.get(c.parts[0]), byId.get(c.parts[1])))
console.log('剩余', rest.length)
const byRel = {}, byDepth = {}
for (const c of rest) {
  const a = byId.get(c.parts[0]), b = byId.get(c.parts[1])
  const A = roundOf(a), B = roundOf(b)
  let rel = '非回转件'
  if (A && B) { const d = Math.abs(dot3(A.axis,B.axis)); rel = d>0.999?'平行轴':(d<0.02?'垂直轴':'任意轴') }
  else if (A || B) rel = '一回转一平板'
  byRel[rel] = (byRel[rel]||0)+1
  const m = /穿模约 ([\d.]+)/.exec(c.message); const dep = m?Number(m[1]):0
  const k = dep<2?'<2mm':dep<10?'2-10mm':'>=10mm'
  byDepth[k] = (byDepth[k]||0)+1
}
console.log('按轴关系:', JSON.stringify(byRel))
console.log('按深浅:', JSON.stringify(byDepth))
// 穿深最大的前 10
console.log('\n最深的 10 条:')
rest.map(c=>{const m=/穿模约 ([\d.]+)/.exec(c.message);return [m?Number(m[1]):0,c.message]})
 .sort((x,y)=>y[0]-x[0]).slice(0,10).forEach(([d,msg])=>console.log('  ',d.toFixed(1),msg))

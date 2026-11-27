import { inspectBoard } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const byId = new Map(board.parts.map(p=>[p.id,p]))
const r = inspectBoard(board)
const clash = r.issues.filter(i=>i.code==='clash')
// 关键问题：这些穿模对里，有多少「一件的大部分体积在另一件外面」？
// 搭接 = 两件主体都在外面，只在一处相接；吞没 = 一件整体在另一件里面
const A = (p) => p.extent
const overlapRatio = (a,b) => {
  const ha=[a.extent[0]/2,a.extent[1]/2,a.extent[2]/2], hb=[b.extent[0]/2,b.extent[1]/2,b.extent[2]/2]
  const d=[b.at[0]-a.at[0],b.at[1]-a.at[1],b.at[2]-a.at[2]]
  const ov=[0,1,2].map(k=>Math.max(0, Math.min(ha[k],hb[k]+Math.abs(d[k])) - Math.max(-ha[k],-hb[k]+Math.abs(d[k]))))
  const volA = 8*ha[0]*ha[1]*ha[2], volOv = ov[0]*ov[1]*ov[2]
  return volA>0 ? volOv/volA : 0
}
// 统计：穿入量 / 双方体积的比值
let deep=0, shallow=0
const deepSamples=[], shallowSamples=[]
for (const c of clash) {
  const a=byId.get(c.parts[0]), b=byId.get(c.parts[1])
  const m=/穿模约 ([\d.]+)/.exec(c.message); const depth=m?Number(m[1]):0
  // 穿深相对「较小件的厚度」的比例
  const thin = Math.min(Math.min(...a.extent), Math.min(...b.extent))
  const ratio = thin>0 ? depth/thin : 0
  if (ratio > 0.8) { deep++; if(deepSamples.length<10) deepSamples.push(`${c.message}  (穿深 ${depth} vs 最薄件 ${thin.toFixed(0)} = ${(ratio*100).toFixed(0)}%)`) }
  else shallow++
}
console.log('穿深 >= 最薄件的 80%（可疑：整体陷入）:', deep)
console.log('穿深 <  最薄件的 80%（多半是搭接/叠放）:', shallow)
console.log('\n--- 深穿的样例 ---'); deepSamples.forEach(s=>console.log('  ',s))

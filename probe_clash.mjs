import { inspectBoard, roundOf, obbOf } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const byId = new Map(board.parts.map(p => [p.id, p]))
const r = inspectBoard(board)
const clash = r.issues.filter(i => i.code === 'clash')

// 分类：每一条穿模按几何关系归类
const bucket = { coaxialNested: 0, coaxialNotNested: 0, perpendicularBore: 0, other: 0 }
const samples = { coaxialNested: [], other: [] }
const axisOf = (p) => roundOf(p) ? roundOf(p).axis : null
for (const c of clash) {
  const a = byId.get(c.parts[0]), b = byId.get(c.parts[1])
  const A = axisOf(a), B = axisOf(b)
  if (!A || !B) { bucket.other++; if (samples.other.length<8) samples.other.push(c.message); continue }
  const dot = Math.abs(A[0]*B[0]+A[1]*B[1]+A[2]*B[2])
  // 径向距离（到对方轴的垂距）
  const dx = [b.at[0]-a.at[0], b.at[1]-a.at[1], b.at[2]-a.at[2]]
  const along = dx[0]*A[0]+dx[1]*A[1]+dx[2]*A[2]
  const perp = Math.hypot(dx[0]-A[0]*along, dx[1]-A[1]*along, dx[2]-A[2]*along)
  if (dot > 0.999) {
    if (perp < 0.5) {
      // 同轴且径向重合：一件外径小于另一件外径 -> 可能是套装
      const ra = Math.min(...(a.dims||[1])), rb = Math.min(...(b.dims||[1]))
      bucket.coaxialNested++
      if (samples.coaxialNested.length < 10) samples.coaxialNested.push(`${c.message}   [径向${perp.toFixed(2)}]`)
    } else bucket.coaxialNotNested++
  } else bucket.perpendicularBore++
}
console.log('=== 归类 ==='); console.log(JSON.stringify(bucket, null, 1))
console.log('\n=== 同轴重合的样例 ==='); for (const s of samples.coaxialNested) console.log(' ', s)
console.log('\n=== 其它样例 ==='); for (const s of samples.other) console.log(' ', s)

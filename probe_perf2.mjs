import { compileBoard, buildFrame, inspectBoard, poseBoard, anglesAt, createAnimation } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const compiled = compileBoard(board)
const size = { width: 900, height: 640, dpr: 1 }
const anim = createAnimation(board, { duration: 2 })
const time = (label, fn, n = 8) => {
  fn()
  const t0 = process.hrtime.bigint()
  for (let i = 0; i < n; i++) fn()
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / n
  console.log(label.padEnd(26), ms.toFixed(2) + ' ms', '→', (1000/ms).toFixed(0) + ' fps')
  return ms
}
const settle = time('buildFrame settle', () => buildFrame(compiled, {yaw:35,pitch:24}, 1, size, 'settle', {css:'#f7f8fa'}))
const motion = time('buildFrame motion', () => buildFrame(compiled, {yaw:35,pitch:24}, 1, size, 'motion', {css:'#f7f8fa'}))
console.log('motion 里画了', motion.items, '个图元 / settle', settle.items, '个 =', (motion.items/settle.items*100).toFixed(0)+'%')
console.log('--- 检查器的 342 条穿模都是什么 ---')
const r = inspectBoard(board)
const clash = r.issues.filter(i => i.code === 'clash')
console.log('总穿模', clash.length)
const byId = new Map(board.parts.map(p => [p.id, p]))
// 看看是不是大量「同轴件被判穿模」
import { roundOf } from './src/core.js'
let coaxial = 0
for (const c of clash.slice(0, 400)) {
  const a = byId.get(c.parts[0]), b = byId.get(c.parts[1])
  if (!a || !b) continue
  const A = roundOf(a), B = roundOf(b)
  if (A && B && Math.abs(A.axis[0]*B.axis[0]+A.axis[1]*B.axis[1]+A.axis[2]*B.axis[2]) > 0.999) {
    const d = [b.at[0]-a.at[0], b.at[1]-a.at[1], b.at[2]-a.at[2]]
    const perp = Math.hypot(d[0]-A.axis[0]*(d[0]*A.axis[0]+d[1]*A.axis[1]+d[2]*A.axis[2]), d[1]-A.axis[1]*(d[0]*A.axis[0]+d[1]*A.axis[1]+d[2]*A.axis[2]), d[2]-A.axis[2]*(d[0]*A.axis[0]+d[1]*A.axis[1]+d[2]*A.axis[2]))
    if (perp < 1) coaxial++
  }
}
console.log('其中同轴（转轴重合）的:', coaxial, '/', clash.length)

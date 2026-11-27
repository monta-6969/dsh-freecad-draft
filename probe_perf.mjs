import { compileBoard, projectBoard, poseBoard, createAnimation, anglesAt, advance, inspectBoard, inferDrive } from './src/core.js'
import { readFileSync } from 'node:fs'
const file = 'C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A单位（展开）.draftboard'
let board
try { board = JSON.parse(readFileSync(file, 'utf8')) } catch { board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8')) }
const time = (label, fn, n = 5) => {
  fn()
  const t0 = process.hrtime.bigint()
  for (let i = 0; i < n; i++) fn()
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / n
  console.log(label.padEnd(28), ms.toFixed(2) + ' ms')
  return ms
}
const compiled = compileBoard(board)
console.log('零件', board.parts.length, '顶点', compiled.parts.reduce((s,p)=>s+p.verts.length,0))
time('compileBoard', () => compileBoard(board), 3)
time('inspectBoard', () => inspectBoard(board), 3)
time('inferDrive', () => inferDrive(board), 3)
const anim = createAnimation(board, { duration: 2 })
time('poseBoard(一帧)', () => poseBoard(compiled, anglesAt(anim)), 20)
time('projectBoard settle', () => projectBoard(compiled, { yaw: 35, pitch: 24 }, 1, {width:900,height:640,dpr:1}, 'settle'), 10)
time('projectBoard motion', () => projectBoard(compiled, { yaw: 35, pitch: 24 }, 1, {width:900,height:640,dpr:1}, 'motion'), 10)

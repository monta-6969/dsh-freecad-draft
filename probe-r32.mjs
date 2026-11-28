import { readFileSync } from 'node:fs'
import * as core from './src/core.js'

const DIR = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de'
const board = JSON.parse(readFileSync(`${DIR}/current.json`, 'utf8'))
const byId = new Map(board.parts.map((p) => [p.id, p]))

const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const crossNorm = (a, b) => {
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const n = Math.hypot(...c)
  return n < 1e-9 ? null : c.map((v) => v / n)
}

const worm = byId.get('p68')
const A = core.roundOf(worm)
console.log('蜗杆 p68 轴', A.axis.map((v) => +v.toFixed(2)), '分度半径', A.pitch)
console.log('')
console.log('候选       距离    want    |差|   判据(max(1.2, 10%))')
for (const id of ['p64', 'p49', 'p66', 'p53', 'p65', 'p51', 'p67', 'p55']) {
  const g = byId.get(id)
  const B = core.roundOf(g)
  if (!B) { console.log(' ', id, '无 roundOf'); continue }
  const dot = Math.abs(dot3(A.axis, B.axis))
  const cross = crossNorm(A.axis, B.axis)
  const d = [g.at[0] - worm.at[0], g.at[1] - worm.at[1], g.at[2] - worm.at[2]]
  const distance = Math.abs(dot3(d, cross))
  const want = A.pitch + B.pitch
  const tol = Math.max(1.2, want * 0.1)
  const ok = dot <= 0.08 && Math.abs(distance - want) <= tol
  console.log(` ${id.padEnd(4)} ${g.shape.padEnd(6)} ${distance.toFixed(2).padStart(7)} ${want.toFixed(1).padStart(6)} ${Math.abs(distance - want).toFixed(2).padStart(6)}  ${tol.toFixed(2).padStart(5)}  ${ok ? '✔ 成副' : '✘'}`)
}

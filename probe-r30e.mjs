import { readFileSync } from 'node:fs'
import * as core from './src/core.js'

const DIR = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de'
const board = JSON.parse(readFileSync(`${DIR}/current.json`, 'utf8'))
const byId = new Map(board.parts.map((p) => [p.id, p]))

// For a 90° bevel pair with equal pitch radii r, mounted on intersecting shafts,
// the two pitch cones are tangent. In the OBB model each gear is a cylinder of
// radius r and width b; two such cylinders on perpendicular axes overlap unless
// their centers are >= r apart along the shared perpendicular.
const pairs = [
  ['p49', 'p50'], ['p51', 'p52'], ['p53', 'p54'], ['p55', 'p56'],
  ['p50', 'p65'], ['p52', 'p66'], ['p54', 'p67'], ['p56', 'p64'],
  ['p49', 'p65'], ['p51', 'p66'], ['p53', 'p67'], ['p55', 'p64'],
]
console.log('pair            shapes            axes(|dot|)  centreDist  sumRadii  verdict')
for (const [a, b] of pairs) {
  const A = byId.get(a), B = byId.get(b)
  const ax = core.axisOfPart(A), bx = core.axisOfPart(B)
  const dot = Math.abs(ax[0] * bx[0] + ax[1] * bx[1] + ax[2] * bx[2])
  const d = Math.hypot(B.at[0] - A.at[0], B.at[1] - A.at[1], B.at[2] - A.at[2])
  const sumR = A.extent[0] / 2 + B.extent[0] / 2
  const shared = d < sumR ? 'OVERLAP' : 'clear'
  console.log(
    `${a}/${b}  ${(A.shape + '+' + B.shape).padEnd(17)} ${dot.toFixed(3).padEnd(11)} ${d.toFixed(2).padStart(8)}  ${sumR.toFixed(2).padStart(8)}  ${shared}  labels: ${A.label} × ${B.label}`,
  )
}

console.log('')
console.log('=== 每件的轴承/支撑：角轴由谁定位？ ===')
for (const id of ['p45', 'p46', 'p47', 'p48']) {
  const p = byId.get(id)
  console.log(` ${id} ${p.label} at=${JSON.stringify(p.at)} len=${p.dims[1]} -> spans ${(p.at[0] - p.dims[1] / 2).toFixed(0)}..${(p.at[0] + p.dims[1] / 2).toFixed(0)} along X`)
}

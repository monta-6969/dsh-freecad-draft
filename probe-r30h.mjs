import { readFileSync } from 'node:fs'
import * as core from './src/core.js'

const DIR = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de'
const board = JSON.parse(readFileSync(`${DIR}/current.json`, 'utf8'))
const byId = new Map(board.parts.map((p) => [p.id, p]))

const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

for (const [ia, ib] of [['p49', 'p50'], ['p51', 'p52'], ['p50', 'p65'], ['p49', 'p65']]) {
  const a = byId.get(ia), b = byId.get(ib)
  if (a.shape !== 'bevel' || b.shape !== 'bevel') {
    console.log(`${ia}/${ib}: shapes ${a.shape}+${b.shape} -> 守卫只认 bevel+bevel，跳过`)
    continue
  }
  const A = core.axisOfPart(a), B = core.axisOfPart(b)
  const rA = (a.dims && a.dims[0] ? a.dims[0] : a.extent[0]) / 2
  const rB = (b.dims && b.dims[0] ? b.dims[0] : b.extent[0]) / 2
  const width = Math.max(a.extent[2] || 0, b.extent[2] || 0)
  const u = [a.at[0] - b.at[0], a.at[1] - b.at[1], a.at[2] - b.at[2]]
  const bb = dot3(A, B)
  const den = 1 - bb * bb
  const dd = dot3(u, A)
  const ee = dot3(u, B)
  let gap = Infinity
  if (den > 1e-6) {
    const t = (bb * ee - dd) / den
    const s = (ee - bb * dd) / den
    const pa = [a.at[0] + A[0] * t, a.at[1] + A[1] * t, a.at[2] + A[2] * t]
    const pb = [b.at[0] + B[0] * s, b.at[1] + B[1] * s, b.at[2] + B[2] * s]
    gap = Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2])
  }
  const want = Math.hypot(rA, rB)
  const centre = Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1], b.at[2] - a.at[2])
  console.log(`${ia}/${ib} rA=${rA} rB=${rB} width=${width} gap=${gap.toFixed(3)} want=${want.toFixed(3)} centre=${centre.toFixed(3)} |want-centre|=${Math.abs(want-centre).toFixed(3)} limit=${(width*0.6).toFixed(3)} => ${gap<=0.5 && Math.abs(want-centre)<=width*0.6 ? 'FIT' : 'CLASH'}`)
}

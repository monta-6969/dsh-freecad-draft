import * as core from './src/core.js'

const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

function info(pa, pb) {
  const r = core.normalize({ parts: [pa, pb], links: [] })
  const [a, b] = r.board.parts
  const A = core.axisOfPart(a), B = core.axisOfPart(b)
  const u = [a.at[0] - b.at[0], a.at[1] - b.at[1], a.at[2] - b.at[2]]
  const bb = dot3(A, B), den = 1 - bb * bb
  let gap = Infinity, reachA = Infinity, reachB = Infinity
  if (den > 1e-4) {
    const dd = dot3(u, A), ee = dot3(u, B)
    const t = (bb * ee - dd) / den, s = (ee - bb * dd) / den
    const p = [a.at[0] + A[0] * t, a.at[1] + A[1] * t, a.at[2] + A[2] * t]
    const q = [b.at[0] + B[0] * s, b.at[1] + B[1] * s, b.at[2] + B[2] * s]
    gap = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
    reachA = Math.hypot(a.at[0] - p[0], a.at[1] - p[1], a.at[2] - p[2])
    reachB = Math.hypot(b.at[0] - q[0], b.at[1] - q[1], b.at[2] - q[2])
  }
  const limA = Math.max(a.extent[0], a.extent[2]) * 1.5 + 2
  const limB = Math.max(b.extent[0], b.extent[2]) * 1.5 + 2
  const rep = core.inspectBoard(r.board)
  return {
    den, gap, reachA, reachB, limA, limB,
    clash: rep.issues.filter((i) => i.code === 'clash').length,
    fit: rep.issues.filter((i) => i.code === 'fitlike').length,
    pen: core.obbPenetration(a, b),
  }
}

// Sweep: two bevels on perpendicular axes, offset along the perpendicular (Z)
// so the solids overlap but the axis lines stay skew.
console.log('skew sweep (Z offset), discs 40x20, both at x,y=0')
for (const z of [0, 2, 4, 6, 8, 10, 12, 15, 20]) {
  const i = info(
    { id: 'a', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 0, 0], rot: [90, 0, 0] },
    { id: 'b', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 0, z], rot: [0, 90, 0] },
  )
  console.log(` z=${String(z).padEnd(3)} pen=${String(i.pen).padEnd(19)} gap=${i.gap.toExponential(2)} clash=${i.clash} fit=${i.fit}`)
}

console.log('')
console.log('reach sweep: axes intersect far away — move b along its own axis (X)')
for (const y of [60, 90, 120, 150]) {
  const i = info(
    { id: 'a', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 0, 0], rot: [90, 0, 0] },
    { id: 'b', shape: 'bevel', dims: [200, 20], teeth: 24, hole: 10, at: [0, y, 0], rot: [0, 90, 0] },
  )
  console.log(` y=${String(y).padEnd(4)} pen=${String(i.pen).padEnd(19)} gap=${i.gap.toExponential(2)} reachA=${i.reachA.toFixed(1)}(lim ${i.limA.toFixed(0)}) reachB=${i.reachB.toFixed(1)}(lim ${i.limB.toFixed(0)}) clash=${i.clash} fit=${i.fit}`)
}

import * as core from './src/core.js'

function probe(name, parts, links = []) {
  const r = core.normalize({ parts, links })
  const rep = core.inspectBoard(r.board)
  console.log(`--- ${name} ---`)
  console.log(`   clash=${rep.counts.clash} fitlike=${rep.counts.fitlike} bore=${rep.counts.bore} mesh=${rep.counts.mesh}`)
  for (const i of rep.issues) console.log(`      ${i.code}: ${i.message}`)
  const fams = rep.families || []
  for (const f of fams) console.log(`      family ${f.count}x ${f.a.shape}×${f.b.shape} suggest=${!!f.suggest} why=${JSON.stringify(f.why)}`)
  return rep
}

// Two parallel-axis gears in mesh, tooth-tip touching: centre distance = (d1+d2)/2
probe('平行轴齿轮啮合（m=2, z1=20, z2=30 → d=40/60, 中心距 50）', [
  { id: 'g1', shape: 'gear', dims: [40, 14], teeth: 20, at: [0, 0, 0], rot: [0, 0, 0], features: [{ kind: 'bore', dia: 12 }] },
  { id: 'g2', shape: 'gear', dims: [60, 14], teeth: 30, at: [50, 0, 0], rot: [0, 0, 0], features: [{ kind: 'bore', dia: 12 }] },
], [{ a: 'g1', b: 'g2', kind: 'mesh', mech: true }])

// Same but shaft distance slightly less (real mesh: pitch circles tangent)
probe('平行轴齿轮啮合，中心距 = 节圆半径和', [
  { id: 'g1', shape: 'gear', dims: [40, 14], teeth: 20, at: [0, 0, 0], features: [{ kind: 'bore', dia: 12 }] },
  { id: 'g2', shape: 'gear', dims: [60, 14], teeth: 30, at: [50, 0, 0], features: [{ kind: 'bore', dia: 12 }] },
])

// 90° bevel pair (miter), apex at origin
probe('正交锥齿轮副（miter，同分度圆 ⌀40）', [
  { id: 'b1', shape: 'bevel', dims: [40, 10], teeth: 24, hole: 15, at: [0, -28.28, 0], rot: [90, 0, 0] },
  { id: 'b2', shape: 'bevel', dims: [40, 10], teeth: 24, hole: 15, at: [28.28, 0, 0], rot: [0, 90, 0] },
])

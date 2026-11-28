import * as core from './src/core.js'

function probe(name, pa, pb, expect) {
  const r = core.normalize({ parts: [pa, pb], links: [] })
  const [a, b] = r.board.parts
  const reb = core.inspectBoard(r.board)
  const clash = reb.issues.filter((i) => i.code === 'clash')
  const fit = reb.issues.filter((i) => i.code === 'fitlike')
  const ok = expect === 'clash' ? clash.length > 0 : fit.length > 0
  const pen = core.obbPenetration(a, b)
  console.log(`${ok ? 'OK ' : '!! '} ${name.padEnd(38)} axisA=[${core.axisOfPart(a).map((v) => +v.toFixed(1))}] axisB=[${core.axisOfPart(b).map((v) => +v.toFixed(1))}] pen=${String(pen).padEnd(19)} clash=${clash.length} fit=${fit.length}`)
  return { clash, fit, pen, a, b }
}

// TRUE skew: axis A along Y through origin; axis B along X but at z = 6 (offset perpendicular
// to both A and B => the two axis lines genuinely do not meet).
probe('真交错：错开 6mm（Z 向）', 
  { id: 'a', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 0, 0], rot: [90, 0, 0] },
  { id: 'b', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 0, 6], rot: [0, 90, 0] }, 'clash')

probe('真交错：错开 4mm（Z 向）',
  { id: 'a', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 0, 0], rot: [90, 0, 0] },
  { id: 'b', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 0, 4], rot: [0, 90, 0] }, 'clash')

// real board's bevel pair, for reference
probe('真板子 p49/p50（应交配合）',
  { id: 'a', shape: 'bevel', dims: [40, 6.4], teeth: 24, hole: 15, at: [0, -52.2, 69], rot: [90, 0, 0] },
  { id: 'b', shape: 'bevel', dims: [40, 6.4], teeth: 24, hole: 20, at: [16.8, -69, 69], rot: [0, 90, 0] }, 'fit')

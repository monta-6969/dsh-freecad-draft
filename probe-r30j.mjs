import * as core from './src/core.js'

function probe(name, parts, expect) {
  const r = core.normalize({ parts, links: [] })
  const reb = core.inspectBoard(r.board)
  const clash = reb.issues.filter((i) => i.code === 'clash')
  const fit = reb.issues.filter((i) => i.code === 'fitlike')
  const pen = core.obbPenetration(r.board.parts[0], r.board.parts[1])
  const ok = expect === 'clash' ? clash.length > 0 : fit.length > 0
  console.log(`${ok ? 'OK ' : '!! '} ${name.padEnd(40)} pen=${String(pen).padEnd(20)} clash=${clash.length} fitlike=${fit.length}`)
  for (const i of [...clash, ...fit]) console.log(`       ${i.code}: ${i.message}`)
  return { clash, fit, pen }
}

// staggered (skew) perpendicular axes: axis A along Y, axis B along X but offset along Y
// so the two axis LINES do not intersect, yet the two solids overlap.
probe('交错轴（斜错 22mm，仍在体积内）', [
  { id: 'a', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 0, 0], rot: [90, 0, 0] },
  { id: 'b', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 18, 0], rot: [0, 90, 0] },
], 'clash')

probe('交错轴（斜错 10mm）', [
  { id: 'a', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 0, 0], rot: [90, 0, 0] },
  { id: 'b', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 10, 0], rot: [0, 90, 0] },
], 'clash')

import * as core from './src/core.js'

function probe(name, parts, expect) {
  const r = core.normalize({ parts, links: [] })
  const reb = core.inspectBoard(r.board)
  const clash = reb.issues.filter((i) => i.code === 'clash')
  const fit = reb.issues.filter((i) => i.code === 'fitlike')
  const pen = core.obbPenetration(r.board.parts[0], r.board.parts[1])
  const ok = expect === 'clash' ? clash.length > 0 : fit.length > 0
  console.log(`${ok ? 'OK ' : '!! '} ${name.padEnd(42)} pen=${String(pen).padEnd(20)} clash=${clash.length} fitlike=${fit.length}`)
  for (const i of clash) console.log(`       clash: ${i.message}`)
  for (const i of fit) console.log(`       fit:   ${i.message}`)
  return { clash, fit, pen }
}

// A pair of bevels that MUST overlap for the test to mean anything.
// Put them close enough that OBBs intersect, then vary the axis relationship.

// 1. 平行轴、同轴重合 -> den = 0，守卫不该认
probe('平行轴（同轴重叠）', [
  { id: 'a', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 0, 0], rot: [90, 0, 0] },
  { id: 'b', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 5, 0], rot: [90, 0, 0] },
], 'clash')

// 2. 平行轴、并排 -> den = 0
probe('平行轴（并排 10mm 重叠）', [
  { id: 'a', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 0, 0], rot: [90, 0, 0] },
  { id: 'b', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [30, 0, 0], rot: [90, 0, 0] },
], 'clash')

// 3. 交错轴：两轴垂直但不相交（错开 100mm），两件在中间撞上
probe('交错轴（垂直但错开 100mm）', [
  { id: 'a', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 0, 0], rot: [90, 0, 0] },
  { id: 'b', shape: 'bevel', dims: [40, 20], teeth: 24, hole: 10, at: [0, 100, 0], rot: [0, 90, 0] },
], 'clash')

// 4. 正例：真正相交轴的 miter 对
probe('正例：相交轴 miter（顶点重合）', [
  { id: 'a', shape: 'bevel', dims: [40, 8], teeth: 24, hole: 10, at: [0, -23, 0], rot: [90, 0, 0] },
  { id: 'b', shape: 'bevel', dims: [40, 8], teeth: 24, hole: 10, at: [23, 0, 0], rot: [0, 90, 0] },
], 'fit')

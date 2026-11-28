const oldCore = await import('./core-old.js')

function probe(name, parts, links = []) {
  const r = oldCore.normalize({ parts, links })
  const rep = oldCore.inspectBoard(r.board)
  console.log(`--- ${name} (OLD core) ---`)
  console.log(`  counts clash=${rep.counts.clash} bore=${rep.counts.bore} fitlike=${rep.counts.fitlike} buried=${rep.counts.buried}`)
  for (const i of rep.issues) console.log(`   ${i.code}: ${i.message}`)
  return rep
}

probe('A: perpendicular shaft through disc rim (non-overlapping, my test)', [
  { id: 'disc', shape: 'bevel', dims: [40, 8], teeth: 24, hole: 15, at: [0, 0, 0], rot: [0, 90, 0] },
  { id: 'axis', shape: 'cylinder', dims: [20, 265], at: [62.5, 0, 0], rot: [90, 0, 0] },
])

probe('B: real pair moved to overlap (matches real board)', [
  { id: 'p49', label: '上刀锥齿盘', shape: 'bevel', dims: [40, 27.3], teeth: 24, hole: 15, at: [0, -52.2, 69], rot: [90, 0, 0] },
  { id: 'p45', label: '角轴 A', shape: 'cylinder', dims: [20, 265], at: [12, -69, 69], rot: [90, 0, 0] },
])

probe('C: gear + perpendicular rod overlapping', [
  { id: 'g', shape: 'gear', dims: [60, 12], teeth: 30, hole: 15, at: [0, 0, 0], rot: [0, 0, 0] },
  { id: 'rod', shape: 'cylinder', dims: [20, 200], at: [20, 0, 0], rot: [90, 0, 0] },
])

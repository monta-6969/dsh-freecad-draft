const core = await import('./src/core.js')

function probe(name, parts) {
  const r = core.normalize({ parts, links: [] })
  const rep = core.inspectBoard(r.board)
  const bore = rep.issues.filter((i) => i.code === 'bore')
  const clash = rep.issues.filter((i) => i.code === 'clash')
  console.log(`--- ${name} ---`)
  const ps = r.board.parts
  for (const p of ps) {
    console.log(`   ${p.id}: axis=[${core.axisOfPart(p).map((v) => +v.toFixed(3))}] ext=${JSON.stringify(p.extent.map((v) => +v.toFixed(1)))}`)
  }
  console.log(`   pen=${core.obbPenetration(ps[0], ps[1])}  => clash=${clash.length} bore=${bore.length}`)
  for (const i of rep.issues) console.log(`      ${i.code}: ${i.message}`)
  return { clash: clash.length, bore: bore.length, pen: core.obbPenetration(ps[0], ps[1]), parts: ps }
}

// E: shaft tilted 30° from disc axis, both centred. dot should be ~0.866.
const e = probe('E: 30° tilt, coaxial-ish, passes perp gate', [
  { id: 'disc', shape: 'bevel', dims: [40, 27.3], teeth: 24, hole: 15, at: [0, 0, 0], rot: [90, 0, 0] },
  { id: 'shaft', shape: 'cylinder', dims: [20, 265], at: [0, 0, 0], rot: [60, 0, 0] },
])
if (e.parts) {
  const A = core.axisOfPart(e.parts[0]), B = core.axisOfPart(e.parts[1])
  console.log('   dot =', Math.abs(A[0]*B[0]+A[1]*B[1]+A[2]*B[2]).toFixed(4))
}

// F: collinear axes but offset sideways 30mm (shaft misses the bore)
const f = probe('F: collinear but offset 30mm', [
  { id: 'disc', shape: 'bevel', dims: [80, 20], teeth: 40, hole: 15, at: [0, 0, 0], rot: [90, 0, 0] },
  { id: 'shaft', shape: 'cylinder', dims: [20, 265], at: [30, 0, 0], rot: [90, 0, 0] },
])
if (f.parts) {
  const A = core.axisOfPart(f.parts[0]), B = core.axisOfPart(f.parts[1])
  console.log('   dot =', Math.abs(A[0]*B[0]+A[1]*B[1]+A[2]*B[2]).toFixed(4))
}

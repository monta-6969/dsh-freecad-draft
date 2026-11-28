import * as core from './src/core.js'

function run(name, spec) {
  const r = core.normalize(spec)
  const rep = core.inspectBoard(r.board)
  console.log(`--- ${name} ---`)
  console.log(`   counts fasten=${rep.counts.fasten} fit=${rep.counts.fit} clash=${rep.counts.clash} bore=${rep.counts.bore} errors=${rep.counts.errors}`)
  for (const i of rep.issues) console.log(`   ${i.code}(${i.level}): ${i.message}`)
  if (r.warnings && r.warnings.length) console.log('   warnings:', r.warnings.slice(0, 4))
  return { board: r.board, rep }
}

// 1. plate with a tapped hole and NO screw
run('板上有 M6 螺孔，没装螺钉', {
  parts: [
    { id: 'plate', shape: 'box', dims: [100, 80, 10], at: [0, 0, 0], features: [{ kind: 'tap', spec: 'M6', at: [0, 0] }] },
  ],
})

// 2. plate with tapped hole AND a matching screw
run('板上有 M6 螺孔，装了一颗 M6', {
  parts: [
    { id: 'plate', shape: 'box', dims: [100, 80, 10], at: [0, 0, 0], features: [{ kind: 'tap', spec: 'M6', at: [0, 0] }] },
    { id: 'bolt1', shape: 'bolt', spec: 'M6', dims: [6, 20, 6], at: [0, 0, 10] },
  ],
})

// 3. screw into a plain bore (not tapped)
run('M6 拧进 ⌀14 的通孔（拧不住）', {
  parts: [
    { id: 'plate', shape: 'box', dims: [100, 80, 10], at: [0, 0, 0], features: [{ kind: 'bore', dia: 14, at: [0, 0] }] },
    { id: 'bolt1', shape: 'bolt', spec: 'M6', dims: [6, 20, 6], at: [0, 0, 10] },
  ],
})

// 4. bolt + nut + washer set
run('M6 螺栓 + M6 螺母 + M6 垫圈（配套）', {
  parts: [
    { id: 'plate', shape: 'box', dims: [100, 80, 10], at: [0, 0, 0], features: [{ kind: 'bore', dia: 6.6, at: [0, 0] }] },
    { id: 'b', shape: 'bolt', spec: 'M6', dims: [6, 30, 6], at: [0, 0, 0] },
    { id: 'n', shape: 'nut', spec: 'M6', at: [0, 0, -18] },
    { id: 'w', shape: 'washer', spec: 'M6', at: [0, 0, -14] },
  ],
})

// 5. M6 bolt + M8 nut (mismatch)
run('M6 螺栓配 M8 螺母', {
  parts: [
    { id: 'b', shape: 'bolt', spec: 'M6', dims: [6, 30, 6], at: [0, 0, 0] },
    { id: 'n', shape: 'nut', spec: 'M8', at: [0, 0, -18] },
  ],
})

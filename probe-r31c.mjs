import * as core from './src/core.js'

// ---- 1. does place:{on:"host/hole"} even work? ----
function run(name, spec) {
  const r = core.normalize(spec)
  const rep = core.inspectBoard(r.board)
  console.log(`--- ${name} ---`)
  console.log(`   fasten=${rep.counts.fasten} fit=${rep.counts.fit} clash=${rep.counts.clash} errors=${rep.counts.errors}`)
  for (const i of rep.issues) console.log(`   ${i.code}(${i.level}): ${i.message}`)
  for (const p of r.board.parts) console.log(`   part ${p.id} ${p.shape} at=${JSON.stringify(p.at)} placedInHole=${JSON.stringify(p.placedInHole)}`)
  return { board: r.board, rep, warnings: r.warnings }
}

run('M6 用 place 插进 ⌀14 孔', {
  parts: [
    { id: 'plate', shape: 'box', dims: [100, 80, 10], at: [0, 0, 0], features: [{ kind: 'bore', dia: 14, at: [0, 0], id: 'h0' }] },
    { id: 'b', shape: 'bolt', spec: 'M6', dims: [6, 30, 6], place: { on: 'plate/h0' } },
  ],
})

console.log('')
run('M6 用 place 插进 ⌀6.4 孔（配合正确）', {
  parts: [
    { id: 'plate', shape: 'box', dims: [100, 80, 10], at: [0, 0, 0], features: [{ kind: 'bore', dia: 6.4, at: [0, 0], id: 'h0' }] },
    { id: 'b', shape: 'bolt', spec: 'M6', dims: [6, 30, 6], place: { on: 'plate/h0' } },
  ],
})

console.log('')
run('M6 只用 at 摆在 ⌀14 孔里（没写 place）', {
  parts: [
    { id: 'plate', shape: 'box', dims: [100, 80, 10], at: [0, 0, 0], features: [{ kind: 'bore', dia: 14, at: [0, 0], id: 'h0' }] },
    { id: 'b', shape: 'bolt', spec: 'M6', dims: [6, 30, 6], at: [0, 0, 20] },
  ],
})

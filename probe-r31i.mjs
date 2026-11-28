import * as core from './src/core.js'

// 完整装配点位：基板开两个通孔 + 一个螺孔，装上 M6 螺钉 + 垫圈 + 螺母。
// 这一套以前从来没在真板子上跑通过（板上的「螺钉」都是 cylinder）。
const spec = {
  parts: [
    { id: 'base', label: '基板', shape: 'plate', dims: [120, 80, 10], at: [0, 0, 0],
      features: [
        { kind: 'bore', dia: 6.6, at: [-30, 0], id: 'h1' },
        { kind: 'bore', dia: 6.6, at: [30, 0], id: 'h2' },
        { kind: 'tap', spec: 'M6', at: [0, 0], id: 'h3' },
      ] },
    { id: 'b1', label: '螺栓 1', shape: 'bolt', spec: 'M6', dims: [6, 30, 6], place: { on: 'base/h1' } },
    { id: 'w1', label: '垫圈 1', shape: 'washer', spec: 'M6', at: [-30, 0, -12] },
    { id: 'n1', label: '螺母 1', shape: 'nut', spec: 'M6', at: [-30, 0, -16] },
    { id: 'b2', label: '螺栓 2', shape: 'bolt', spec: 'M6', dims: [6, 16, 6], place: { on: 'base/h3' } },
  ],
}

const r = core.normalize(spec)
console.log('warnings:', r.warnings)
const rep = core.inspectBoard(r.board)
console.log('counts', JSON.stringify(rep.counts))
console.log('')
for (const i of rep.issues) console.log(` ${i.code}(${i.level}): ${i.message}`)
console.log('')
console.log('=== 各件最终位置 ===')
for (const p of r.board.parts) {
  console.log(` ${p.id.padEnd(5)} ${p.label.padEnd(8)} ${p.shape.padEnd(7)} at=${JSON.stringify(p.at)} placedInHole=${JSON.stringify(p.placedInHole)} dims=${JSON.stringify(p.dims)}`)
}
console.log('')
console.log('=== 评估（自评流水线怎么看这块板） ===')
const { assess, assessText } = await import('./src/assess.js')
const a = assess(r.board)
console.log(assessText(a))

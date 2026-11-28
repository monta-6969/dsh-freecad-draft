import { assess } from './src/assess.js'
import * as core from './src/core.js'

const deck = [
  { id: 'post1', shape: 'box', dims: [10, 10, 100], at: [-40, 0, 0] },
  { id: 'post2', shape: 'box', dims: [10, 10, 100], at: [40, 0, 0] },
  { id: 'deck', shape: 'plate', dims: [120, 60, 4], at: [0, 0, 60] },
]
const lonely = [
  { id: 'base', shape: 'box', dims: [20, 20, 4], at: [0, 0, 0] },
  { id: 'far1', shape: 'box', dims: [20, 20, 20], at: [200, 0, 0] },
  { id: 'far2', shape: 'box', dims: [20, 20, 20], at: [400, 0, 0] },
]

for (const [name, parts] of [['悬空台面', deck], ['孤立底座', lonely]]) {
  const r = core.normalize({ parts })
  const a = assess(r.board)
  console.log(`${name}: stage=${a.stage.key} next="${a.next}"`)
  console.log('   reasons:', JSON.stringify(a.reasons))
  console.log('   loose:', r.board.parts.filter((p) => !p.place && !p.insert && !p.mount && !p.placedOn).map((p) => p.id).join(','))
  console.log('')
}

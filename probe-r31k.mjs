import { assess } from './src/assess.js'
import * as core from './src/core.js'

function nextOf(parts) {
  const r = core.normalize({ parts })
  const a = assess(r.board)
  return { stage: a.stage.key, next: a.next, reasons: a.reasons }
}

// G3: 悬空台面 + 两根立柱。台面在 z=60，盖住两根立柱的投影。
// 正确的答案：地基是立柱（在最低处），台面悬空 → 该点名台面。
// 如果去掉「必须在最低处」闸门，台面（盖住 2 件）会当选地基 → 该点名立柱。
const g3 = nextOf([
  { id: 'post1', label: '立柱 1', shape: 'box', dims: [10, 10, 100], at: [-40, 0, 0] },
  { id: 'post2', label: '立柱 2', shape: 'box', dims: [10, 10, 100], at: [40, 0, 0] },
  { id: 'deck', label: '台面', shape: 'plate', dims: [120, 60, 4], at: [0, 0, 60] },
])
console.log('G3 悬空台面:', g3.stage, '|', g3.next)

// G4: 一个底座但不盖住任何东西（零件都在它外面）。
// 正确：地基只能是「盖住别人」的那件；没有就返回 null → 仍然点名第一件。
const g4 = nextOf([
  { id: 'base', label: '底板', shape: 'box', dims: [20, 20, 4], at: [0, 0, 0] },
  { id: 'far1', label: '远处的件 1', shape: 'box', dims: [20, 20, 20], at: [200, 0, 0] },
  { id: 'far2', label: '远处的件 2', shape: 'box', dims: [20, 20, 20], at: [400, 0, 0] },
])
console.log('G4 底座不盖别人:', g4.stage, '|', g4.next)

// G5: 大底板盖住 3 件 vs 小托板盖住 1 件，两块都在最低处。
// 正确：选盖得多的（大底板）。反过来会选小托板。
const g5 = nextOf([
  { id: 'bigBase', label: '大底板', shape: 'plate', dims: [200, 200, 6], at: [0, 0, 0] },
  { id: 'smallPad', label: '小托板', shape: 'plate', dims: [30, 30, 6], at: [0, 0, 0] },
  { id: 'a', label: '件 A', shape: 'box', dims: [10, 10, 10], at: [-60, 0, 20] },
  { id: 'b', label: '件 B', shape: 'box', dims: [10, 10, 10], at: [0, 0, 20] },
  { id: 'c', label: '件 C', shape: 'box', dims: [10, 10, 10], at: [60, 0, 20] },
])
console.log('G5 大底板 vs 小托板:', g5.stage, '|', g5.next)

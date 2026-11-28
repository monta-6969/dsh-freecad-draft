import * as core from './src/core.js'

const toLf = (s) => s.replace(/\r\n/g, '\n')

// 手工推演 groundOf 在 G3 / G4 变异下的行为，不跑整个测试套件。
function groundOf(parts, { dropFloor, dropCovered }) {
  if (!Array.isArray(parts) || parts.length < 2) return null
  const boxes = parts.map((part) => {
    const at = part.at || [0, 0, 0]
    const ext = part.extent || [0, 0, 0]
    return {
      part,
      min: [at[0] - ext[0] / 2, at[1] - ext[1] / 2, at[2] - ext[2] / 2],
      max: [at[0] + ext[0] / 2, at[1] + ext[1] / 2, at[2] + ext[2] / 2],
    }
  })
  const lowest = Math.min(...boxes.map((b) => b.min[2]))
  const spread = Math.max(...boxes.map((b) => b.max[2])) - lowest
  const floorTol = Math.max(2, spread * 0.25)
  let best = null
  for (const box of boxes) {
    if (!dropFloor && box.min[2] > lowest + floorTol) continue
    let covered = 0
    for (const other of boxes) {
      if (other === box) continue
      const ox = Math.min(box.max[0], other.max[0]) - Math.max(box.min[0], other.min[0])
      const oy = Math.min(box.max[1], other.max[1]) - Math.max(box.min[1], other.min[1])
      if (ox > 0 && oy > 0) covered += 1
    }
    if (!dropCovered && covered === 0) continue
    if (!best || covered > best.covered) best = { part: box.part, id: box.part.id, covered }
  }
  return best ? best.part : null
}

function norm(parts) {
  return core.normalize({ parts }).board.parts
}

const cases = {
  '悬空台面': [
    { id: 'post1', shape: 'box', dims: [10, 10, 100], at: [-40, 0, 0] },
    { id: 'post2', shape: 'box', dims: [10, 10, 100], at: [40, 0, 0] },
    { id: 'deck', shape: 'plate', dims: [120, 60, 4], at: [0, 0, 60] },
  ],
  '孤立底座': [
    { id: 'base', shape: 'box', dims: [20, 20, 4], at: [0, 0, 0] },
    { id: 'far1', shape: 'box', dims: [20, 20, 20], at: [200, 0, 0] },
    { id: 'far2', shape: 'box', dims: [20, 20, 20], at: [400, 0, 0] },
  ],
}

for (const [name, parts] of Object.entries(cases)) {
  const ps = norm(parts)
  const base = groundOf(ps, {})
  const g3 = groundOf(ps, { dropFloor: true })
  const g4 = groundOf(ps, { dropCovered: true })
  console.log(`${name}:`)
  console.log(`   正常      -> ${base ? base.id : 'null'}`)
  console.log(`   G3(去floor) -> ${g3 ? g3.id : 'null'}  ${g3?.id === base?.id ? '(相同 => 等价变异)' : '(不同)'}`)
  console.log(`   G4(去cover) -> ${g4 ? g4.id : 'null'}  ${g4?.id === base?.id ? '(相同 => 等价变异)' : '(不同)'}`)
}

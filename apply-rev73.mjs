import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import * as core from './src/core.js'
import { assess, assessText } from './src/assess.js'
import { renderBoard } from './src/host.js'

const DIR = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de'
const path = `${DIR}/current.json`
// 从**干净的 rev72** 重来，避免上一版把 b1 写坏之后残留
const src = `${DIR}/current.backup-rev72-2026-11-28T19-25-27-432Z.json`
const board = JSON.parse(readFileSync(src, 'utf8'))
console.log('从 rev', board.rev, '开始，parts', board.parts.length)

const byId = new Map(board.parts.map((p) => [p.id, p]))
const before = core.inspectBoard(core.normalize(JSON.parse(JSON.stringify(board))).board)
console.log('起点 counts', JSON.stringify(before.counts))

// ---- 唯一改动：那 4 条连在轴承座上的 belt 指向真正的分动轮 ----
const map = { p100: 'p101', p102: 'p103', p104: 'p105', p106: 'p107' }
let changed = 0
for (const l of board.links) {
  if (l.kind !== 'belt') continue
  const a = byId.get(l.a), b = byId.get(l.b)
  if (!a || !b) continue
  if (a.shape !== 'bearing' && b.shape !== 'bearing') continue
  if (map[l.a] !== undefined) l.a = map[l.a]
  if (map[l.b] !== undefined) l.b = map[l.b]
  changed += 1
}
console.log('改了', changed, '条 belt')

const next = core.normalize(board)
next.board.rev = board.rev + 1
next.board.updatedAt = new Date().toISOString()
const nb = next.board
const rep = core.inspectBoard(nb)
console.log('改后 counts', JSON.stringify(rep.counts))

// 差分
const keyOf = (i) => `${i.code}|${(i.parts || []).slice().sort().join('<')}`
const setOf = (b) => { const m = new Map(); for (const i of core.inspectBoard(b).issues) m.set(keyOf(i), i); return m }
const A = setOf(before.__board || core.normalize(JSON.parse(JSON.stringify(JSON.parse(readFileSync(src, 'utf8'))))).board)
const B = setOf(nb)
console.log('')
console.log('新增:')
for (const [k, v] of B) if (!A.has(k)) console.log('  +', v.code, v.message)
console.log('消失:')
for (const [k, v] of A) if (!B.has(k)) console.log('  -', v.code, v.message)

writeFileSync(path, JSON.stringify(nb, null, 2), 'utf8')
console.log('')
console.log('写入 rev', nb.rev)

const after = JSON.parse(readFileSync(path, 'utf8'))
console.log('最终 counts', JSON.stringify(core.inspectBoard(after).counts))
console.log(assessText(assess(after)))
const shot = await renderBoard(after)
writeFileSync('board-r32.png', shot.png)
console.log('render', shot.png.length, 'bytes')

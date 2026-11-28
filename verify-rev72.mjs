import { readFileSync } from 'node:fs'
import * as core from './src/core.js'
import { renderBoard } from './src/host.js'

const DIR = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de'
const board = JSON.parse(readFileSync(`${DIR}/current.json`, 'utf8'))
console.log('rev', board.rev, 'parts', board.parts.length)

// ---- idempotency: feed the solved parts back through normalize ----
const again = core.normalize(JSON.parse(JSON.stringify(board)))
const posOf = (b) => JSON.stringify(b.parts.map((p) => [p.id, p.at.map((v) => +v.toFixed(6))]))
const same = posOf(again.board) === posOf(board)
console.log('幂等（位置）:', same ? 'OK' : 'MISMATCH')
const r1 = core.inspectBoard(board).counts
const r2 = core.inspectBoard(again.board).counts
console.log('幂等（计数）:', JSON.stringify(r1) === JSON.stringify(r2) ? 'OK' : 'MISMATCH ' + JSON.stringify(r2))

// ---- compile ----
const t0 = Date.now()
const compiled = core.compileBoard(board)
console.log(`compileBoard: ${compiled.parts.length} 件 / ${Date.now() - t0} ms`)

// ---- render ----
const shot = await renderBoard(board)
console.log(`renderBoard: ${shot.png.length} bytes, ${shot.width}x${shot.height}`)
const { writeFileSync } = await import('node:fs')
writeFileSync('board-rev72.png', shot.png)
console.log('-> board-rev72.png')

// ---- bevel pair analysis ----
console.log('')
console.log('=== 锥齿轮对之间到底有没有声明的传动副？ ===')
const links = board.links || []
console.log('links:', links.length, JSON.stringify(links.map((l) => `${l.a}-${l.b}:${l.kind}`)))
const bevelIds = board.parts.filter((p) => p.shape === 'bevel').map((p) => p.id)
const rep = core.inspectBoard(board)
for (const i of rep.issues) {
  if (i.code !== 'clash') continue
  if (!i.parts.some((p) => bevelIds.includes(p))) continue
  const declared = links.some((l) => i.parts.includes(l.a) && i.parts.includes(l.b))
  console.log(`  ${declared ? '[已声明]' : '[未声明]'} ${i.message}`)
}

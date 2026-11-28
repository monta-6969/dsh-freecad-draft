import { readFileSync } from 'node:fs'
import * as core from './src/core.js'

const DIR = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de'
const board = JSON.parse(readFileSync(`${DIR}/current.json`, 'utf8'))
const byId = new Map(board.parts.map((p) => [p.id, p]))

const mechs = core.mechsOf(board)
console.log('mechs:', mechs.length)
for (const m of mechs) {
  const a = byId.get(m.a), b = byId.get(m.b)
  console.log(` ${m.kind.padEnd(8)}${m.auto ? '(auto)' : ''} ${m.a}(${a.label}) <-> ${m.b}(${b.label})`)
}

const rep = core.inspectBoard(board)
console.log('')
console.log('counts', JSON.stringify(rep.counts))
console.log('')
console.log('=== 新增的带/链报错 ===')
for (const i of rep.issues) {
  if (i.code === 'fit' && /绕不上去/.test(i.message)) console.log(' ', i.message)
}

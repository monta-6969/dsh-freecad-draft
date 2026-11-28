import { readFileSync } from 'node:fs'
import * as core from './src/core.js'

const DIR = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de'
const before = JSON.parse(readFileSync(`${DIR}/current.backup-rev72-2026-11-28T19-25-27-432Z.json`, 'utf8'))
const after = JSON.parse(readFileSync(`${DIR}/current.json`, 'utf8'))

const keyOf = (i) => `${i.code}|${(i.parts || []).slice().sort().join('<')}`
const setOf = (b) => {
  const rep = core.inspectBoard(b)
  const m = new Map()
  for (const i of rep.issues) m.set(keyOf(i), i)
  return m
}
const A = setOf(before)
const B = setOf(after)

console.log('=== 新增的 issue ===')
for (const [k, v] of B) if (!A.has(k)) console.log(` + ${v.code}: ${v.message}`)
console.log('')
console.log('=== 消失的 issue ===')
for (const [k, v] of A) if (!B.has(k)) console.log(` - ${v.code}: ${v.message}`)

console.log('')
console.log('=== mechs 对比 ===')
const ma = core.mechsOf(before).map((m) => `${m.kind}|${[m.a, m.b].sort().join('-')}`).sort()
const mb = core.mechsOf(after).map((m) => `${m.kind}|${[m.a, m.b].sort().join('-')}`).sort()
console.log('before', ma.length, 'after', mb.length)
for (const x of mb) if (!ma.includes(x)) console.log(' +', x)
for (const x of ma) if (!mb.includes(x)) console.log(' -', x)

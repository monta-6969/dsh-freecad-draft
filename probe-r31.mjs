import { readFileSync } from 'node:fs'
import * as core from './src/core.js'

const DIR = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de'
const board = JSON.parse(readFileSync(`${DIR}/current.json`, 'utf8'))
const byId = new Map(board.parts.map((p) => [p.id, p]))

console.log('=== 名为「螺钉」的零件到底是什么 ===')
for (const p of board.parts) {
  if (!/螺钉|螺栓|螺丝|螺母|垫圈|销/.test(p.label)) continue
  console.log(` ${p.id.padEnd(4)} ${p.label.padEnd(16)} shape=${p.shape.padEnd(9)} dims=${JSON.stringify(p.dims)} ext=${JSON.stringify(p.extent)} at=${JSON.stringify(p.at)} rot=${JSON.stringify(p.rot)}`)
}

console.log('')
console.log('=== 哪些件身上有 tap（螺孔）特征？ ===')
let taps = 0
for (const p of board.parts) {
  for (const f of p.features || []) {
    if (f.kind === 'tap') { taps++; console.log(` ${p.id} ${p.label}: tap ${JSON.stringify(f)}`) }
  }
}
console.log('tap 总数', taps)

console.log('')
console.log('=== 哪些件身上有 bore 特征？ ===')
let bores = 0
for (const p of board.parts) {
  for (const f of p.features || []) {
    if (f.kind === 'bore') bores++
  }
}
console.log('bore 特征总数', bores)

console.log('')
console.log('=== 结构件 yoke / bracket 有几个？ ===')
console.log('yoke:', board.parts.filter((p) => p.shape === 'yoke').length)
console.log('bracket:', board.parts.filter((p) => p.shape === 'bracket').length)

console.log('')
console.log('=== 侧板等 h 系列是不是该有螺孔 ===')
for (const id of ['h1', 'h2', 'h3', 'h4', 'h5']) {
  const p = byId.get(id)
  console.log(` ${p.id} ${p.label} shape=${p.shape} dims=${JSON.stringify(p.dims)} features=${JSON.stringify(p.features)}`)
}

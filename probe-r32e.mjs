import * as core from './src/core.js'

// 第 31 轮加的词表把「上夹盘 内」认成了 bolt。
// 「夹盘」= 卡盘（chuck），是车床上夹持工件的圆盘，不是螺栓。
const labels = ['上夹盘 内', '上夹盘 外', '夹盘', '卡盘', '三爪卡盘', '压盘', '法兰盘', '托盘', '磨盘', '刻度盘']
for (const l of labels) {
  console.log(` ${l.padEnd(10)} -> ${JSON.stringify(core.guessShape({ label: l }))}`)
}

console.log('')
console.log('=== 原板子上这批件的形状 ===')
import { readFileSync } from 'node:fs'
const b = JSON.parse(readFileSync('C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de/current.backup-rev72-2026-11-28T19-25-27-432Z.json', 'utf8'))
for (const p of b.parts) {
  if (/夹盘/.test(p.label)) console.log(` ${p.id} ${p.label} shape=${p.shape} dims=${JSON.stringify(p.dims)}`)
}

import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import * as core from './src/core.js'

const DIR = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de'
const path = `${DIR}/current.json`
const raw = readFileSync(path, 'utf8')
const board = JSON.parse(raw)

// ---- 1. 备份 --------------------------------------------------------------
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const backup = `${DIR}/current.backup-rev${board.rev}-${stamp}.json`
copyFileSync(path, backup)
console.log('备份 ->', backup)

// ---- 2. 修锥齿轮厚度 --------------------------------------------------------
// cone dims = [底径, 顶径, 高]；换成 bevel 时齿宽要取**第三个**（高），不是第二个。
// 第 29 轮把 27.3（顶径）当成了齿宽，锥齿轮厚了四倍，撞到相邻工位的蜗轮和套管。
const bevels = board.parts.filter((p) => p.shape === 'bevel')
console.log('锥齿轮:', bevels.map((p) => `${p.id} ${JSON.stringify(p.dims)}`).join('  '))
for (const p of bevels) {
  const oldThick = p.dims[1]
  p.dims = [p.dims[0], 6.4]
  delete p.extent // 让 normalize 重算
  console.log(`  ${p.id} ${p.label}: 齿宽 ${oldThick} -> 6.4`)
}

// ---- 3. 重新规范化 + 检查 ---------------------------------------------------
const norm = core.normalize(board)
if (norm.warnings && norm.warnings.length) {
  console.log('normalize 警告:', norm.warnings.slice(0, 5))
}
const next = norm.board
next.rev = board.rev + 1
next.updatedAt = new Date().toISOString()

const rep = core.inspectBoard(next)
console.log('')
console.log('counts', JSON.stringify(rep.counts))
console.log('families', rep.families.length, 'suggest', rep.families.filter((f) => f.suggest).length)

// bevel 相关的 clash 还剩几处？
const bevelIds = new Set(bevels.map((p) => p.id))
const bx = rep.issues.filter((i) => i.code === 'clash' && i.parts.some((p) => bevelIds.has(p)))
console.log('锥齿轮相关 clash:', bx.length)
for (const i of bx.slice(0, 12)) console.log('  ', i.message)

writeFileSync(path, JSON.stringify(next, null, 2), 'utf8')
console.log('')
console.log('写入 rev', next.rev)

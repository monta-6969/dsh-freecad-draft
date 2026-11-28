import { readFileSync, writeFileSync } from 'node:fs'
import * as core from './src/core.js'

const DIR = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de'
const orig = JSON.parse(readFileSync(`${DIR}/current.backup-rev72-2026-11-28T19-25-27-432Z.json`, 'utf8'))

// 用新 core 重新 normalize 原始 rev72，看 b1 是否还变成 bolt
const r = core.normalize(JSON.parse(JSON.stringify(orig)))
const b1 = r.board.parts.find((p) => p.id === 'b1')
console.log('b1 shape:', b1.shape, 'dims:', JSON.stringify(b1.dims), 'ext:', JSON.stringify(b1.extent.map((v) => +v.toFixed(1))))

// desc 提到齿轮仍然该认出齿轮（不能被误伤）
const gearDesc = core.normalize({ parts: [{ id: 'g', shape: 'cylinder', dims: [100, 16], desc: '这是斜齿轮，主动轮' }] })
console.log('desc 里写斜齿轮 ->', gearDesc.board.parts[0].shape)

// desc 提到螺钉但 label 是盘 -> 不该变 bolt
const plate = core.normalize({ parts: [{ id: 'p', shape: 'cylinder', dims: [34, 7], label: '上夹盘 内', desc: '用 6× M4×12 沉头螺钉固定' }] })
console.log('label=夹盘 desc=螺钉 ->', plate.board.parts[0].shape)

// label 自己就是螺钉 -> 该变 bolt
const screw = core.normalize({ parts: [{ id: 's', shape: 'cylinder', dims: [6, 20], label: 'M6 螺钉' }] })
console.log('label=M6 螺钉 ->', screw.board.parts[0].shape)

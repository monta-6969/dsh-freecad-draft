import { compileBoard, inspectBoard, poseBoard } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const r = inspectBoard(board)
console.log('issues 顺序（前 8）:')
for (const i of r.issues.slice(0, 8)) console.log(' ', i.code.padEnd(6), (i.message||'').slice(0, 42))
console.log('\n=== 检查器会不会随姿态变化？===')
const before = inspectBoard(board).counts.clash
// 把刀轮转 90°，真机上刀尖早撞上门架了
const posed = JSON.parse(JSON.stringify(board))
const compiled = compileBoard(posed)
poseBoard(compiled, { '上刀轮': Math.PI/2 })
// inspectBoard 只吃 board（存盘数据），再调一次看有没有变化
const after = inspectBoard(posed).counts.clash
console.log('转之前穿模', before, '转之后', after, '→', before === after ? '不变（检查器看不见运动）' : '会变')

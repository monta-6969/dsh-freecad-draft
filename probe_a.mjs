import { inspectBoard } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const r = inspectBoard(board)
console.log('counts', JSON.stringify(r.counts, null, 1))
console.log('\n=== 前 12 条（应该先是断链，不是穿模）===')
for (const i of r.issues.slice(0, 12)) console.log(' ', (i.level||'').padEnd(6), i.code.padEnd(7), (i.message||'').slice(0, 46))

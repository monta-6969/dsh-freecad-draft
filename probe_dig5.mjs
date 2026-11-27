import { digestText } from './src/host.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
for (const line of digestText(board).split('\n')) if (/检查|待细化|配合|运转/.test(line)) console.log(line)

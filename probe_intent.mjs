import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
// 这块板声明了多少关系？164 件、几条 links、几个 insert？
const links = board.links || []
const inserts = board.parts.filter(p => p.insert)
const placed = board.parts.filter(p => p.place)
console.log('零件', board.parts.length)
console.log('links', links.length, JSON.stringify(links.slice(0,3)))
console.log('声明了 insert 的', inserts.length)
console.log('声明了 place 的', placed.length)
console.log('有 role 的', board.parts.filter(p=>p.role).length)
console.log('有 features 的', board.parts.filter(p=>(p.features||[]).length).length)
console.log('\n也就是说：', board.parts.length, '件里只有', inserts.length + placed.length, '件声明了「我怎么装的」')

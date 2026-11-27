import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
const find = (l) => board.parts.find(p => p.label === l || p.id === l)
for (const l of ['上刀轮','上进料套管','上内支臂','上内轴承座','竹管 Ø40','入口导套']) {
  const p = find(l)
  if (!p) { console.log(l, '找不到'); continue }
  console.log(l.padEnd(12), 'shape=' + String(p.shape).padEnd(10), 'dims=' + JSON.stringify(p.dims), 'hole=' + (p.hole||0), 'extent=' + (p.extent||[]).map(v=>v.toFixed(1)).join('×'))
}

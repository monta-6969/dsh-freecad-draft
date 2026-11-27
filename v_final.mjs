import { simulate, createAnimation, frameAt, simulateText } from './src/core.js'
import { readFileSync } from 'node:fs'
const board = JSON.parse(readFileSync('C:\\Users\\mota\\Desktop\\工程自动化\\竹序\\R10\\drafts\\竹管四刀正交分瓣机-·-A角传动单元（展开）.draftboard', 'utf8'))
for (const load of [0.1, 0.6, 4, 20]) {
  const sim = simulate(board, { duration: 2, load })
  console.log(`阻力 ${String(load).padStart(4)} N·m → 稳态 ${String(sim.result.rpm).padStart(8)} rpm`, sim.result.stalled ? '堵转' : '')
}
const anim = createAnimation(board, { duration: 1 })
const f = frameAt(anim, 0.016)
console.log('\n动画：会动', f.moving.length, '件  没动', f.still.length, '件  平移', f.sliding.length, '件')

import * as core from './src/core.js'

// 真板子上那 5 颗「螺钉」是 cylinder，不是 bolt。
// 后果：整套 fasten 检查从来没被真跑过（板上 tap=0、fastener=0）。
// 走一遍「把板子交给模型看，它该能照着改成 bolt」的路径。

const board = {
  parts: [
    { id: 'p1', label: '侧板', shape: 'box', dims: [340, 2, 276], at: [0, 0, 0], features: [] },
    { id: 'h11', label: '侧板螺钉（代表）', shape: 'cylinder', dims: [8, 6], at: [-40, -142, 118], rot: [90, 0, 0] },
  ],
}
const rep = core.inspectBoard(core.normalize(board).board)
console.log('counts', JSON.stringify(rep.counts))
console.log('issues:')
for (const i of rep.issues) console.log(`  ${i.code}: ${i.message}`)

console.log('')
console.log('=== 检查器对「名字是螺钉、形状是圆柱」说了什么？ ===')
console.log('（对照：cone 写成齿轮那条已经有专门检查）')
const rep2 = core.inspectBoard(core.normalize({
  parts: [{ id: 'h11', label: '侧板螺钉', shape: 'cylinder', dims: [8, 6], at: [0, 0, 0] }],
}).board)
for (const i of rep2.issues) console.log(`  ${i.code}: ${i.message}`)
console.log('  (无输出 = 一句都不说)')

console.log('')
console.log('=== 如果它真是 bolt 呢？ ===')
const rep3 = core.inspectBoard(core.normalize({
  parts: [{ id: 'h11', label: '侧板螺钉', shape: 'bolt', spec: 'M6', dims: [6, 12, 6], at: [0, 0, 0] }],
}).board)
console.log('counts', JSON.stringify(rep3.counts))
for (const i of rep3.issues) console.log(`  ${i.code}: ${i.message}`)

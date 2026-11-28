import * as core from './src/core.js'

// 从圆柱 [外径, 长] 升格成 bolt 时，dims 的顺序是 [大径, 杆长, 头高]。
// 「侧板螺钉 dims:[8,6]」原本是「⌀8 × 6 长的圆柱」，升格后变成 [8,6,0]
// = M8 × 6 长，头高按 0.7d 补 → 这其实**是对的**：⌀8 的螺钉就是 M8。
// 看看它现在完整长什么样：
const r = core.normalize({ parts: [{ id: 'h11', label: '侧板螺钉（代表）', dims: [8, 6], at: [0, 0, 0] }] })
const p = r.board.parts[0]
console.log('shape:', p.shape, 'dims:', JSON.stringify(p.dims), 'extent:', JSON.stringify(p.extent))
console.log('warnings:', r.warnings)
console.log('dimsText:', core.dimsText(p))

console.log('')
console.log('=== spec 会不会覆盖掉用户给的直径？ ===')
for (const spec of [undefined, 'M6', 'M8']) {
  const rr = core.normalize({ parts: [{ id: 'x', label: '螺钉', spec, dims: [8, 6, 0], at: [0, 0, 0] }] })
  const pp = rr.board.parts[0]
  console.log(` spec=${String(spec).padEnd(6)} -> dims=${JSON.stringify(pp.dims)} ext=${JSON.stringify(pp.extent)}`)
}

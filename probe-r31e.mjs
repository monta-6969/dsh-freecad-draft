import * as core from './src/core.js'

const cases = [
  { name: '只写 label「侧板螺钉」不给 shape', spec: { label: '侧板螺钉', dims: [8, 6] } },
  { name: 'label「M6 螺栓」不给 shape', spec: { label: 'M6 螺栓', dims: [6, 30, 6], spec: 'M6' } },
  { name: 'label「螺母」不给 shape', spec: { label: '螺母', spec: 'M6' } },
  { name: 'label「平垫圈」不给 shape', spec: { label: '平垫圈', spec: 'M6' } },
  { name: 'label「叉架」不给 shape', spec: { label: '叉架', dims: [40, 50, 12] } },
  { name: 'label「角码」不给 shape', spec: { label: '角码', dims: [30, 30, 4] } },
  { name: 'label「销」不给 shape', spec: { label: '销', dims: [8, 40] } },
]

for (const c of cases) {
  const r = core.normalize({ parts: [{ id: 'x', at: [0, 0, 0], ...c.spec }] })
  if (!r.board || !r.board.parts.length) {
    console.log(` ${c.name.padEnd(30)} -> 失败: ${JSON.stringify(r.errors || r)}`)
    continue
  }
  const p = r.board.parts[0]
  console.log(` ${c.name.padEnd(30)} -> shape=${p.shape.padEnd(9)} dims=${JSON.stringify(p.dims)}  warn=${(r.warnings || []).length}`)
}

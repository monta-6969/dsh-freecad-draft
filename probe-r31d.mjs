import * as core from './src/core.js'

function stats(spec) {
  const r = core.normalize(spec)
  const c = core.compileBoard(r.board)
  let tris = 0
  for (const p of c.parts) tris += (p.faces || []).length
  return { tris, verts: c.parts.reduce((s, p) => s + (p.verts || []).length, 0) }
}

console.log('=== 显示模式：原理 vs 真实 ===')
for (const shape of ['bolt', 'nut', 'screw']) {
  const row = []
  for (const detail of ['principle', 'real']) {
    const spec = shape === 'bolt'
      ? { id: 'x', shape, spec: 'M10', dims: [10, 30, 10], at: [0, 0, 0], detail }
      : shape === 'nut'
        ? { id: 'x', shape, spec: 'M10', at: [0, 0, 0], detail }
        : { id: 'x', shape, dims: [20, 100], at: [0, 0, 0], detail }
    const s = stats({ parts: [spec] })
    row.push(`${detail}: tris=${String(s.tris).padStart(6)} verts=${String(s.verts).padStart(6)}`)
  }
  console.log(` ${shape.padEnd(6)} ${row.join('   ')}`)
}

console.log('')
console.log('=== 带螺纹孔的板 ===')
for (const detail of ['principle', 'real']) {
  const s = stats({ parts: [{ id: 'p', shape: 'box', dims: [100, 80, 20], at: [0, 0, 0], detail, features: [{ kind: 'tap', spec: 'M10', at: [0, 0] }] }] })
  console.log(` box+tap detail=${detail.padEnd(10)} tris=${String(s.tris).padStart(6)}`)
}

console.log('')
console.log('=== 不带 tap 的板（对照） ===')
for (const detail of ['principle', 'real']) {
  const s = stats({ parts: [{ id: 'p', shape: 'box', dims: [100, 80, 20], at: [0, 0, 0], detail, features: [{ kind: 'bore', dia: 10, at: [0, 0] }] }] })
  console.log(` box+bore detail=${detail.padEnd(9)} tris=${String(s.tris).padStart(6)}`)
}

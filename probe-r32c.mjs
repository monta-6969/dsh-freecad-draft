import { inspectBoard, mechsOf, normalize } from './src/core.js'

// W2: 去掉「两轴必须垂直」那条闸门后，任意齿轮对都成副。
// 需要一个**平行轴**的齿轮对：垂直闸门挡住它，去掉闸门就放过。
const parallel = normalize({
  parts: [
    { id: 'w', label: '蜗杆', shape: 'worm', dims: [14, 180], at: [30, 62, 44], rot: [0, 90, 0] },
    // 与蜗杆**同轴**的齿轮：dot = 1，垂直闸门必须挡住
    { id: 'sameAxis', label: '同轴齿轮', shape: 'gear', dims: [40, 6.4], teeth: 24, at: [0, 62, 44], rot: [0, 90, 0] },
  ],
  links: [],
})
console.log('W2 同轴齿轮: worm mechs =', mechsOf(parallel.board).filter((m) => m.kind === 'worm').length, '(应为 0)')

// W5: SPINNING 表里去掉 gear 后，用齿轮当带轮就该报错。
const gearBelt = normalize({
  parts: [
    { id: 'g1', label: '齿轮 1', shape: 'gear', dims: [60, 14], teeth: 30, at: [-55, 62, 44], rot: [0, 90, 0] },
    { id: 'g2', label: '齿轮 2', shape: 'gear', dims: [60, 14], teeth: 30, at: [55, 62, 44], rot: [0, 90, 0] },
  ],
  links: [{ a: 'g1', b: 'g2', kind: 'belt', mech: true }],
})
const bad = inspectBoard(gearBelt.board).issues.filter((i) => /绕不上去/.test(i.message))
console.log('W5 齿轮挂带: 报错条数 =', bad.length, '(应为 0)')

for (const s of ['gear', 'helical', 'herringbone', 'sprocket', 'pulley', 'ratchet', 'geneva', 'bevel', 'worm', 'screw']) {
  const r = normalize({
    parts: [
      { id: 'a', shape: s, dims: s === 'worm' || s === 'screw' ? [20, 100] : [60, 14], at: [-55, 62, 44], rot: [0, 90, 0] },
      { id: 'b', shape: s, dims: s === 'worm' || s === 'screw' ? [20, 100] : [60, 14], at: [55, 62, 44], rot: [0, 90, 0] },
    ],
    links: [{ a: 'a', b: 'b', kind: 'belt', mech: true }],
  })
  const n = inspectBoard(r.board).issues.filter((i) => /绕不上去/.test(i.message)).length
  console.log(`  ${s.padEnd(11)} 挂带 -> ${n} 条报错 ${n === 0 ? '(应可通过)' : '(应报错)'}`)
}

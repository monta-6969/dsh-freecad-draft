import * as core from './src/core.js'
import { assess, assessText, stageOf } from './src/assess.js'

function check(name, spec) {
  const r = core.normalize(spec)
  const a = assess(r.board)
  console.log(`--- ${name} ---`)
  console.log('  stage:', a.stage.key, '| headline:', a.headline)
  console.log('  next:', a.next)
  console.log('')
}

// 1. 只有一块基板 —— 它是基准，不该被指责「没装在哪」
check('只有一块基板', {
  parts: [{ id: 'base', label: '基板', shape: 'plate', dims: [120, 80, 10], at: [0, 0, 0] }],
})

// 2. 基板 + 两件装上去的东西
check('基板 + 两个贴上去的件', {
  parts: [
    { id: 'base', label: '基板', shape: 'plate', dims: [120, 80, 10], at: [0, 0, 0] },
    { id: 'a', label: '支架 A', shape: 'bracket', dims: [30, 30, 4], at: [-20, 0, 15] },
    { id: 'b', label: '支架 B', shape: 'bracket', dims: [30, 30, 4], at: [20, 0, 15] },
  ],
})

// 3. 完整紧固件组
check('基板 + 4 颗螺钉', {
  parts: [
    { id: 'base', label: '基板', shape: 'plate', dims: [120, 80, 10], at: [0, 0, 0],
      features: [0, 1, 2, 3].map((i) => ({ kind: 'bore', dia: 6.6, at: [-45 + i * 30, 0], id: `h${i}` })) },
    ...[0, 1, 2, 3].map((i) => ({ id: `b${i}`, label: `螺栓 ${i}`, shape: 'bolt', spec: 'M6', dims: [6, 20, 6], place: { on: `base/h${i}` } })),
  ],
})

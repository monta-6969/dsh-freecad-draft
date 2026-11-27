import { normalize, createAnimation, simulate } from './src/core.js'
// 1. spin 能不能写算式（跟着 params 走）
const r = normalize({
  params: { n0: 1500 },
  parts: [{ id: 'g', shape: 'gear', dims: [40,14], teeth: 20, at: [0,0,0], spin: 'n0' }],
  links: [],
})
console.log('spin 写算式 ->', r.ok ? 'spin=' + JSON.stringify(r.board.parts[0].spin) : 'ERR ' + JSON.stringify(r.error))
// 2. 改 params 之后 spin 会不会跟着变
const r2 = normalize({ ...r.board, params: { n0: 3000 } })
console.log('改 params 后 spin =', JSON.stringify(r2.board.parts[0].spin))
// 3. rack 会不会动
const rack = normalize({
  parts: [
    { id: 'g', shape: 'gear', dims: [80,14], teeth: 40, at: [0,0,0], spin: 60 },
    { id: 'r', shape: 'rack', dims: [200,20,20], at: [50,0,0] },
  ],
  links: [{ a: 'g', b: 'r', kind: 'rack', mech: true }],
})
const anim = createAnimation(rack.board, { duration: 1 })
console.log('rack 在动画里吗 =', anim.omega.has('r'), ' omega 件数 =', anim.omega.size)
const sim = simulate(rack.board, { duration: 1 })
console.log('sim.speeds 里有 rack 吗 =', sim.speeds.some(s => s.id === 'r'))

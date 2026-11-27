import { normalize, createAnimation, anglesAt, advance, inspectBoard, roundOf } from './src/core.js'
// 凸轮/槽轮：真实机构是「转一圈、停一会、再走一段」的间歇运动
const r = normalize({
  parts: [
    { id: 'cam', shape: 'cam', dims: [80, 20], at: [0,0,0], spin: 60 },
    { id: 'gen', shape: 'geneva', dims: [100, 10], at: [150,0,0] },
  ],
  links: [{ a: 'cam', b: 'gen', kind: 'mesh', mech: true }],
})
const anim = createAnimation(r.board, { duration: 1 })
console.log('omega 件数', anim.omega.size, '已识别:', [...anim.omega.keys()].join(','))
const a0 = anglesAt(anim); advance(anim, 0.5); const a1 = anglesAt(anim); advance(anim, 0.5); const a2 = anglesAt(anim)
for (const id of anim.omega.keys()) {
  const d1 = (a1[id]-a0[id]).toFixed(4), d2 = (a2[id]-a1[id]).toFixed(4)
  console.log(` ${id}: 第一段转 ${d1} 第二段转 ${d2} -> ${d1===d2 ? '匀速（没有间歇）' : '有变速'}`)
}

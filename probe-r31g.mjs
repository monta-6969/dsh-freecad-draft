import * as core from './src/core.js'

// MORPH_MAP 是从上往下第一个命中生效。
// 「丝杠螺母」被 ['齿轮箱|...|丝杠螺母|...', ''] 挡住 → 变成 ''
// 但「丝杠」会先命中 ['丝杠|螺杆', 'screw'] 吗？看顺序：那条在前面。
const labelTests = [
  '丝杠螺母', '蜗杆轴', '齿轮箱', '轴承座', '连杆销', '轴承盖',
  'M6 螺栓', '六角螺母', '平垫圈', '开槽螺钉', '叉架', '角码', '轴销',
]

for (const label of labelTests) {
  const g = core.guessShape({ label })
  console.log(` ${label.padEnd(12)} -> ${JSON.stringify(g)}`)
}

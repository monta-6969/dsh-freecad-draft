import { normalize, inspectBoard } from './src/core.js'
const t = (name, spec) => {
  const r = normalize(spec)
  const rep = inspectBoard(r.board)
  console.log(name.padEnd(22), 'clash=', rep.counts.clash, ' fitlike=', rep.counts.fitlike||0, ' buried=', rep.counts.buried||0, ' bore=', rep.counts.bore)
  return rep
}
for (const shape of ['gear','pulley','sprocket','bearing']) {
  t(shape+' 套轴', { parts: [
    { id:'shaft', shape:'rod', dims:[20,200], at:[0,0,0] },
    { id:'p', shape, dims:[100,26], at:[0,0,0], features:[{kind:'bore',dia:22}] },
  ]})
}
t('平板通孔', { parts:[
  { id:'base', shape:'plate', dims:[120,80,20], at:[0,0,10], features:[{kind:'bore',dia:26}] },
  { id:'pin', shape:'rod', dims:[20,200], at:[0,0,10] },
]})
t('轴太粗(该报)', { parts:[
  { id:'base', shape:'plate', dims:[120,80,20], at:[0,0,10], features:[{kind:'bore',dia:10}] },
  { id:'pin', shape:'rod', dims:[26,200], at:[0,0,10] },
]})
t('轴偏心(该报)', { parts:[
  { id:'base', shape:'plate', dims:[120,80,20], at:[0,0,10], features:[{kind:'bore',dia:26}] },
  { id:'pin', shape:'rod', dims:[20,200], at:[40,0,10] },
]})

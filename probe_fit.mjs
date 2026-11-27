import { normalize, inspectBoard } from './src/core.js'
const r = normalize({ parts: [
  { id:'shaft', shape:'rod', dims:[20,200], at:[0,0,0] },
  { id:'gear', shape:'gear', dims:[100,26], teeth:20, at:[0,0,0], features:[{kind:'bore',dia:22}] },
  { id:'arm', shape:'box', dims:[40,40,60], at:[200,0,0] },
  { id:'seat', shape:'box', dims:[60,60,32], at:[200,0,30.5] },
]})
const rep = inspectBoard(r.board)
console.log('counts', JSON.stringify(rep.counts))
rep.issues.forEach(i=>console.log(' ', i.code, i.message))

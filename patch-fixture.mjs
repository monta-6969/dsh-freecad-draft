import fs from "node:fs"
const CORE = "src/test.mjs"
let src = fs.readFileSync(CORE, "utf8")
const oldBlock = `      { id: 'worm', shape: 'worm', dims: [14, 120], at: [0, 0, 0], spin: 1500 },
      { id: 'wheel', shape: 'gear', dims: [50, 12], teeth: 50, at: [32, 0, 0], rot: [0, 90, 0] },`
const newBlock = `      { id: 'worm', shape: 'worm', dims: [14, 180], at: [0, 0, 0], rot: [0, 90, 0], spin: 1500 },
      { id: 'wheel', shape: 'gear', dims: [50, 12], teeth: 50, at: [0, 0, 32], rot: [90, 0, 0] },`
const oldCrlf = oldBlock.replace(/\n/g, "\r\n")
const newCrlf = newBlock.replace(/\n/g, "\r\n")
if (!src.includes(oldCrlf)) { console.log("找不到 CRLF 片段，试 LF"); if (!src.includes(oldBlock)) { console.log("都找不到"); process.exit(1) } src = src.replace(oldBlock, newBlock) }
else src = src.replace(oldCrlf, newCrlf)
fs.writeFileSync(CORE, src, "utf8")
console.log("patched")

import { readFileSync } from 'node:fs'
import * as core from './src/core.js'

const DIR = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de'
const board = JSON.parse(readFileSync(`${DIR}/current.json`, 'utf8'))
const byId = new Map(board.parts.map((p) => [p.id, p]))
const show = (p) => `${p.id} ${p.label} ext=${JSON.stringify(p.extent.map((v) => +v.toFixed(1)))} at=${JSON.stringify(p.at.map((v) => +v.toFixed(1)))} rot=${JSON.stringify(p.rot)} axis=[${core.axisOfPart(p).map((v) => +v.toFixed(2))}]`

const A = byId.get('p49'), B = byId.get('p50')
console.log('上刀锥齿盘:', show(A))
console.log('A 角锥齿轮:', show(B))
console.log('')
// pitch radii
const rA = A.dims[0] / 2, rB = B.dims[0] / 2
console.log(`分度圆半径: ${rA} / ${rB}`)
console.log(`中心距: ${Math.hypot(B.at[0]-A.at[0], B.at[1]-A.at[1], B.at[2]-A.at[2]).toFixed(2)}`)
console.log(`理想 90° 锥齿对中心距 = sqrt(rA²+rB²) = ${Math.hypot(rA, rB).toFixed(2)}`)
console.log('')
console.log('=== 它们的轴线交点在哪？ ===')
const axA = core.axisOfPart(A), axB = core.axisOfPart(B)
// line A: A.at + t*axA ; line B: B.at + s*axB  -> closest points
const d = [B.at[0]-A.at[0], B.at[1]-A.at[1], B.at[2]-A.at[2]]
const b = axA[0]*axB[0]+axA[1]*axB[1]+axA[2]*axB[2]
const dd = axA[0]*d[0]+axA[1]*d[1]+axA[2]*d[2]
const e = axB[0]*d[0]+axB[1]*d[1]+axB[2]*d[2]
const den = 1 - b*b
const t = (dd - b*e) / den
const s = (b*dd - e) / den
const pa = [A.at[0]+axA[0]*t, A.at[1]+axA[1]*t, A.at[2]+axA[2]*t]
const pb = [B.at[0]+axB[0]*s, B.at[1]+axB[1]*s, B.at[2]+axB[2]*s]
console.log(` 轴A 最近点 t=${t.toFixed(2)} -> [${pa.map(v=>v.toFixed(2))}]`)
console.log(` 轴B 最近点 s=${s.toFixed(2)} -> [${pb.map(v=>v.toFixed(2))}]`)
console.log(` 两轴线间距 = ${Math.hypot(pa[0]-pb[0],pa[1]-pb[1],pa[2]-pb[2]).toFixed(2)}  (相交轴应为 0)`)

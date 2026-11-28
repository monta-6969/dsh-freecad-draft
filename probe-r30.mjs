import { readFileSync } from 'node:fs'
const core = await import('./src/core.js')

const path = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de/current.json'
const raw = JSON.parse(readFileSync(path, 'utf8'))

const trial = (thick) => {
  const b = JSON.parse(JSON.stringify(raw))
  for (const p of b.parts) if (p.shape === 'bevel') { p.dims = [40, thick]; delete p.extent }
  const norm = core.normalize(b)
  const rep = core.inspectBoard(norm.board)
  return { c: rep.counts, rep }
}
console.log('thickness sweep (bevel dims = [40, t])')
for (const t of [5, 6.4, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 27.3]) {
  const { c } = trial(t)
  console.log(`  t=${String(t).padEnd(5)} clash=${String(c.clash).padEnd(4)} fitlike=${String(c.fitlike).padEnd(4)} fit=${c.fit} mesh=${c.mesh} bore=${c.bore} errors=${c.errors}`)
}
console.log('')
console.log('=== with t=6.4 (the original cone height), what are the bevel-related clashes? ===')
const { rep } = trial(6.4)
const bevel = new Set(['p49', 'p50', 'p51', 'p52', 'p53', 'p54', 'p55', 'p56'])
for (const i of rep.issues) {
  if (i.code !== 'clash') continue
  if (i.parts.some((p) => bevel.has(p))) console.log('  ', i.message)
}

import { readFileSync } from 'node:fs'
import * as core from './src/core.js'

const DIR = 'C:/Users/mota/.dsh/draft/boards/session-955caf9a-a638-4354-99c9-1252a8ccc1de'
const load = (f) => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8'))

const files = {
  'rev70 原版 (cone 6.4mm)': 'current.backup-rev70-2026-11-28T18-27-11-282Z.json',
  'rev71 上轮 (bevel 27.3mm 错厚度)': 'current.backup-rev71-2026-11-28T18-47-44-006Z.json',
  'rev72 本轮 (bevel 6.4mm)': 'current.json',
}

for (const [name, file] of Object.entries(files)) {
  const b = load(file)
  const rep = core.inspectBoard(b)
  const c = rep.counts
  console.log(`${name.padEnd(34)} rev=${String(b.rev).padEnd(3)} clash=${String(c.clash).padEnd(4)} bore=${String(c.bore).padEnd(3)} buried=${c.buried} fitlike=${String(c.fitlike).padEnd(4)} fit=${c.fit} mesh=${c.mesh} errors=${c.errors}`)
}

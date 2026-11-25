#!/usr/bin/env node
/**
 * 生成两个产物（都别手改）：
 *   core.js   → client.js 里 __CORE 标记区（浏览器兜底渲染）
 *   core.js   → worker.js（渲染 Worker：投影 + 绘制）
 *
 *   node build.mjs          # 写入
 *   node build.mjs --check  # 只校验，不一致退出码 1
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const corePath = path.join(here, 'core.js')
const clientPath = path.join(here, 'client.js')
const workerPath = path.join(here, 'worker.js')

const START = '    // __CORE_START__ 以下整段由 node build.mjs 从 core.js 生成，不要手改'
const END = '    // __CORE_END__'
const PLAIN_START = '// __PLAIN_CORE_START__'
const PLAIN_END = '// __PLAIN_CORE_END__'

/** 去掉 ESM 语法，好拼进普通脚本作用域。 */
function plain(source) {
  return source
    .replace(/^import [^\n]*from [^\n]*$/gm, '')
    .replace(/^import [^\n]*$/gm, '')
    .replace(/^export (?=(?:async )?function |const |let |class )/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd()
}

function indent(text, pad) {
  return text
    .split('\n')
    .map((line) => (line.length ? pad + line : line))
    .join('\n')
}

function buildClient(core) {
  const client = readFileSync(clientPath, 'utf8')
  const start = client.indexOf(START)
  const end = client.indexOf(END)
  if (start === -1 || end === -1 || end < start) throw new Error('client.js 缺少 __CORE 标记')
  return client.slice(0, start + START.length) + '\n' + indent(plain(core), '    ') + '\n' + client.slice(end)
}

/** 渲染 Worker 的入口：投影 + 绘制 + 命中测试，主线程只发消息。 */
const WORKER_ENTRY = "// 渲染 Worker：投影和绘制都在这里跑，主线程只发消息、不碰像素。\n// 这一段由 build.mjs 追加到 core.js 之后（同一作用域，直接调用）。\nconst workerState = {\n  baseCtx: null,\n  hoverCtx: null,\n  width: 1,\n  height: 1,\n  dpr: 1,\n  camera: { yaw: 35, pitch: 24 },\n  zoom: 1,\n  quality: 'settle',\n  background: { css: '#f7f8fa', dark: false },\n  compiled: null,\n  frame: null,\n  hover: -1,\n  scheduled: false,\n  lastMs: 0,\n}\n\nfunction applyCanvasSize(canvas, width, height) {\n  if (!canvas) return\n  if (canvas.width !== width || canvas.height !== height) {\n    canvas.width = width\n    canvas.height = height\n  }\n}\n\nfunction workerPaint() {\n  workerState.scheduled = false\n  const state = workerState\n  if (!state.baseCtx || !state.compiled) return\n  const started = Date.now()\n  const frame = buildFrame(\n    state.compiled,\n    state.camera,\n    state.zoom,\n    { width: state.width, height: state.height, dpr: state.dpr },\n    state.quality,\n    state.background,\n  )\n  state.frame = frame\n  const deviceWidth = Math.round(frame.width * frame.dpr)\n  const deviceHeight = Math.round(frame.height * frame.dpr)\n  applyCanvasSize(state.baseCtx.canvas, deviceWidth, deviceHeight)\n  applyCanvasSize(state.hoverCtx && state.hoverCtx.canvas, deviceWidth, deviceHeight)\n  paintFrame(state.baseCtx, frame)\n  paintHover(state.hoverCtx, frame, state.hover)\n  state.lastMs = Date.now() - started\n}\n\nfunction workerSchedule() {\n  if (workerState.scheduled) return\n  workerState.scheduled = true\n  // 合并同一批消息：拖动时会连发好几条 view，只画最后一帧。\n  setTimeout(workerPaint, 0)\n}\n\nself.onmessage = (event) => {\n  const state = workerState\n  const msg = event.data || {}\n  switch (msg.type) {\n    case 'boot': {\n      state.baseCtx = msg.base ? msg.base.getContext('2d') : null\n      state.hoverCtx = msg.hover ? msg.hover.getContext('2d') : null\n      if (msg.camera) state.camera = msg.camera\n      if (msg.zoom) state.zoom = msg.zoom\n      if (msg.background) state.background = msg.background\n      if (msg.width) state.width = msg.width\n      if (msg.height) state.height = msg.height\n      if (msg.dpr) state.dpr = msg.dpr\n      if (msg.board) state.compiled = compileBoard(msg.board)\n      workerSchedule()\n      self.postMessage({ type: 'ready' })\n      break\n    }\n    case 'board': {\n      state.compiled = msg.board ? compileBoard(msg.board) : null\n      state.hover = -1\n      workerSchedule()\n      break\n    }\n    case 'view': {\n      if (msg.camera) state.camera = msg.camera\n      if (typeof msg.zoom === 'number') state.zoom = msg.zoom\n      if (msg.quality) state.quality = msg.quality\n      if (msg.background) state.background = msg.background\n      if (msg.width) state.width = msg.width\n      if (msg.height) state.height = msg.height\n      if (msg.dpr) state.dpr = msg.dpr\n      workerSchedule()\n      break\n    }\n    case 'probe': {\n      if (!state.frame) break\n      const part = hitAt(state.frame, msg.x, msg.y)\n      if (part !== state.hover) {\n        state.hover = part\n        paintHover(state.hoverCtx, state.frame, part)\n        self.postMessage({ type: 'hover', part })\n      }\n      break\n    }\n    case 'leave': {\n      if (state.hover !== -1) {\n        state.hover = -1\n        if (state.frame) paintHover(state.hoverCtx, state.frame, -1)\n        self.postMessage({ type: 'hover', part: -1 })\n      }\n      break\n    }\n    case 'stats': {\n      self.postMessage({ type: 'stats', ms: state.lastMs, items: state.frame ? state.frame.items : 0 })\n      break\n    }\n    default:\n      break\n  }\n}\n\nself.postMessage({ type: 'boot-ok' })\n"

function buildWorker(core) {
  return `/* 由 node build.mjs 生成，不要手改：投影 + 绘制全在 Worker 里跑，主线程只发消息。 */
'use strict'
${plain(core)}

${WORKER_ENTRY}`
}

const core = readFileSync(corePath, 'utf8')
const nextClient = buildClient(core)
const nextWorker = buildWorker(core)

if (process.argv.includes('--check')) {
  if (readFileSync(clientPath, 'utf8') !== nextClient) {
    console.error('client.js 与 core.js 不一致；运行 node build.mjs')
    process.exit(1)
  }
  if (readFileSync(workerPath, 'utf8') !== nextWorker) {
    console.error('worker.js 与 core.js 不一致；运行 node build.mjs')
    process.exit(1)
  }
  console.log('client.js / worker.js 与 core.js 一致')
  process.exit(0)
}

writeFileSync(clientPath, nextClient)
writeFileSync(workerPath, nextWorker)
console.log(`已生成 client.js 与 worker.js（core.js ${(core.length / 1024).toFixed(1)} KB）`)

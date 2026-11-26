/**
 * 全部测试：node --test test.mjs
 * 按模块分段，每段一个块作用域，互不干扰。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import vm from 'node:vm'
import { applyEdits, compileBoard, linkReport, normalize, VIEWS, mechsOf, shapeText, summarize, buildScene, projectBoard, roleCounts, roleKey, DEFAULT_ROLE, ROLES, alphaOf, dimsText, sanitizeColor } from './core.js'
import { renderBoard, renderView, digestText, encodePng, listBoards, adoptLegacyBoard, boardDirFor } from './host.js'
import { readFileSync, writeFileSync, mkdirSync, statSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

// ---- assembly -------------------------------------------
{
function ok(input) {
  const result = normalize(input)
  assert.equal(result.ok, true, result.ok ? '' : JSON.stringify(result.error))
  return result.board
}

function centroid(indices, verts) {
  const sum = [0, 0, 0]
  for (const index of indices) {
    sum[0] += verts[index][0]
    sum[1] += verts[index][1]
    sum[2] += verts[index][2]
  }
  return [sum[0] / indices.length, sum[1] / indices.length, sum[2] / indices.length]
}

// ---------------------------------------------------------------------------
// 详细形状：孔 / 凸台 / 槽
// ---------------------------------------------------------------------------

test('a bore cuts a hole ring through both faces and adds an inward wall', () => {
  const board = ok({
    parts: [{ shape: 'plate', dims: [80, 50, 10], at: [0, 0, 0], features: [{ kind: 'bore', dia: 12 }] }],
  })
  const part = board.parts[0]
  assert.equal(part.features.length, 1)
  assert.equal(part.features[0].through, true)

  const compiled = compileBoard(board)
  const faces = compiled.parts[0].faces
  const holed = faces.filter((face) => face.holes && face.holes.length)
  assert.equal(holed.length, 2, '顶面和底面都该被挖穿')

  // 内壁：法线必须指向轴心（否则看起来像个鼓包）
  const wall = faces.find((face) => {
    const c = centroid(face.indices, compiled.parts[0].verts)
    const radius = Math.hypot(c[0], c[1])
    return radius > 4 && radius < 8 && Math.abs(c[2]) < 4
  })
  assert.ok(wall, '应该有一圈内壁')
  const c = centroid(wall.indices, compiled.parts[0].verts)
  const radial = [c[0] / Math.hypot(c[0], c[1]), c[1] / Math.hypot(c[0], c[1]), 0]
  const dot = wall.normal[0] * radial[0] + wall.normal[1] * radial[1]
  assert.ok(dot < -0.5, `内壁法线应朝轴心，实际 ${dot}`)
})

test('a blind bore keeps the bottom face solid', () => {
  const board = ok({
    parts: [{ shape: 'plate', dims: [80, 50, 12], features: [{ kind: 'bore', dia: 10, depth: 5 }] }],
  })
  const compiled = compileBoard(board)
  const holed = compiled.parts[0].faces.filter((face) => face.holes && face.holes.length)
  assert.equal(holed.length, 1, '只有顶面开孔')
  assert.equal(board.parts[0].features[0].through, false)
})

test('a boss grows out of the top face and a boss bore becomes a port', () => {
  const board = ok({
    parts: [
      {
        shape: 'plate',
        dims: [80, 60, 8],
        features: [{ id: 'm', kind: 'boss', dia: 18, height: 10, bore: 8, at: [20, 10] }],
      },
    ],
  })
  const part = board.parts[0]
  assert.equal(part.features.length, 2, '凸台 + 它派生出来的孔')
  const boss = part.features.find((feature) => feature.kind === 'boss')
  assert.equal(boss.bore, 8)
  assert.equal(part.hole, undefined, '通孔是特征，不是整件的内孔')
  const ports = part.ports
  assert.equal(ports.length, 1, '凸台上的孔只有一个接合面（凸台顶）')
  assert.equal(ports[0].dia, 8)
  assert.equal(ports[0].p[2], 4 + 10, '凸台端口在凸台顶面')
})

test('a slot is a rectangular pocket with a floor', () => {
  const board = ok({ parts: [{ shape: 'plate', dims: [80, 60, 10], features: [{ kind: 'slot', size: [30, 10], depth: 4 }] }] })
  const compiled = compileBoard(board)
  const holed = compiled.parts[0].faces.filter((face) => face.holes && face.holes.length)
  assert.equal(holed.length, 1)
  assert.equal(holed[0].holes[0].length, 4, '槽口是四边形的孔环')
})

test('features degrade instead of failing when they do not fit', () => {
  const result = normalize({
    parts: [{ shape: 'plate', dims: [20, 20, 5], features: [{ kind: 'bore', dia: 40 }, { kind: 'slot', size: [0.5, 0.5] }] }],
  })
  assert.equal(result.ok, true)
  assert.equal(result.board.parts[0].features.length, 0)
  assert.ok(result.warnings.length >= 2)
})

test('a missing bore diameter is a field-level error', () => {
  const result = normalize({ parts: [{ shape: 'plate', dims: [40, 40, 5], features: [{ kind: 'bore' }] }] })
  assert.equal(result.ok, false)
  assert.equal(result.error.field, 'parts[0].features[0].dia')
})

// ---------------------------------------------------------------------------
// 镶套
// ---------------------------------------------------------------------------

test('a sleeve lands concentric with the host bore and gets longer than the host', () => {
  const board = ok({
    parts: [
      { id: 'p1', shape: 'plate', dims: [90, 60, 10], at: [0, 0, 5], features: [{ kind: 'bore', dia: 8, at: [10, 0] }] },
      { id: 'p1s', shape: 'sleeve', dims: [16, 6], color: 'orange', features: [{ kind: 'bore', dia: 8 }], insert: { host: 'p1' } },
    ],
  })
  const sleeve = board.parts[1]
  assert.equal(sleeve.hole, 8)
  assert.equal(sleeve.shape, 'sleeve')
  assert.deepEqual(sleeve.at, [0, 0, 5], '与宿主同心')
  assert.ok(sleeve.dims[1] >= 11.5, `衬套至少要盖过宿主厚度，实际 ${sleeve.dims[1]}`)

  const report = linkReport(board)
  assert.equal(report.links.length, 1, '镶套自动算一处压配接头')
  assert.equal(report.links[0].kind, 'press')
  assert.equal(report.links[0].a, 'p1/f0')
  assert.equal(board.level, 2)
})

test('a sleeve without an insert host is rejected with a readable message', () => {
  const result = normalize({ parts: [{ shape: 'plate', dims: [40, 40, 5] }, { shape: 'sleeve', dims: [16, 20], insert: { host: 'nope' } }] })
  assert.equal(result.ok, false)
  assert.match(result.error.message, /nope/)
})

// ---------------------------------------------------------------------------
// 连接点 / 接头
// ---------------------------------------------------------------------------

const stacked = (patch) => ({
  parts: [
    {
      id: 'p1',
      shape: 'plate',
      dims: [80, 50, 10],
      at: [0, 0, 5],
      features: [{ kind: 'bore', dia: 10 }],
      ...(patch && patch.p1 ? patch.p1 : {}),
    },
    {
      id: 'p2',
      shape: 'plate',
      dims: [30, 30, 6],
      at: [0, 0, 13],
      features: [{ kind: 'bore', dia: 10 }],
      ...(patch && patch.p2 ? patch.p2 : {}),
    },
  ],
})

test('coaxial close ports are linked automatically', () => {
  const board = ok(stacked())
  const report = linkReport(board)
  assert.equal(report.links.length, 1)
  assert.equal(report.links[0].auto, true)
  assert.equal(report.open.length, 0)
  assert.equal(board.level, 1, '自动认出来的贴合不抬等级：写了 links 才算装配')
})

test('a rotated part breaks the link and shows up as 未接', () => {
  const board = ok(stacked({ p2: { rot: [0, 90, 0] } }))
  const report = linkReport(board)
  assert.equal(report.links.length, 0)
  assert.equal(report.open.length, 2)
  assert.equal(report.open[0].nearest.aligned, false)
})

test('an explicit link wins over distance', () => {
  const board = ok({
    parts: [
      { id: 'p1', shape: 'plate', dims: [50, 50, 6], at: [0, 0, 3], features: [{ kind: 'bore', dia: 8 }] },
      { id: 'p2', shape: 'plate', dims: [50, 50, 6], at: [200, 0, 3], features: [{ kind: 'bore', dia: 8 }] },
    ],
    links: [{ a: 'p1/f0', b: 'p2/f0', kind: 'bolt' }],
  })
  const report = linkReport(board)
  assert.equal(report.links.length, 1)
  assert.equal(report.links[0].auto, false)
  assert.equal(report.links[0].kind, 'bolt')
  assert.ok(report.links[0].gap > 100)
  assert.equal(board.level, 2, '写进 links 就是装配层')
})

test('a link to a missing part is an error, a link to a gone port is dropped', () => {
  const bad = normalize({
    parts: [{ id: 'p1', shape: 'plate', dims: [40, 40, 5], features: [{ kind: 'bore', dia: 6 }] }],
    links: [{ a: 'p1/f0', b: 'p9/f0' }],
  })
  assert.equal(bad.ok, false)
  assert.match(bad.error.message, /p9/)

  const dropped = normalize({
    parts: [{ id: 'p1', shape: 'plate', dims: [40, 40, 5], features: [{ kind: 'bore', dia: 6 }] }],
    links: [{ a: 'p1/f0', b: 'p1/f9' }],
  })
  assert.equal(dropped.ok, true)
  assert.equal(dropped.board.links.length, 0)
  assert.ok(dropped.warnings.some((line) => line.includes('f9')))
})

// ---------------------------------------------------------------------------
// 增量编辑
// ---------------------------------------------------------------------------

test('applyEdits adds, patches, replaces and removes without losing the rest', () => {
  const first = applyEdits(null, { title: '夹爪', parts: [{ shape: 'plate', dims: [80, 50, 10] }, { shape: 'box', dims: [10, 10, 10], color: 'red' }] })
  assert.equal(first.ok, true)
  assert.deepEqual(first.spec.parts.map((part) => part.id), ['p1', 'p2'])

  const patched = applyEdits({ ...first.spec }, { parts: [{ id: 'p1', features: [{ kind: 'bore', dia: 8 }] }] })
  assert.equal(patched.ok, true)
  assert.deepEqual(patched.spec.parts[0].dims, [80, 50, 10], 'patch 不动没提到的字段')
  assert.equal(patched.spec.parts[0].features.length, 1)
  assert.equal(patched.spec.parts[1].color, 'red', '没提到的零件原样保留')

  const again = applyEdits({ ...patched.spec }, { parts: [{ id: 'p1', features: [{ kind: 'slot', size: [20, 6] }] }] })
  assert.equal(again.spec.parts[0].features.length, 2, 'features 是追加')

  const replaced = applyEdits({ ...again.spec }, { parts: [{ id: 'p2', op: 'replace', shape: 'cylinder', dims: [20, 30] }] })
  assert.equal(replaced.spec.parts[1].shape, 'cylinder')
  assert.equal(replaced.spec.parts[1].id, 'p2')

  const removed = applyEdits({ ...replaced.spec }, { parts: [{ id: 'p1', op: 'remove' }] })
  assert.deepEqual(removed.spec.parts.map((part) => part.id), ['p2'])
})

test('applyEdits refuses a duplicate id and an unknown patch target', () => {
  const base = { parts: [{ id: 'p1', shape: 'box', dims: [10, 10, 10] }] }
  const duplicate = applyEdits(base, { parts: [{ id: 'p1', op: 'add', shape: 'box', dims: [1, 1, 1] }] })
  assert.equal(duplicate.ok, false)
  assert.match(duplicate.error.message, /已存在/)

  const missing = applyEdits(base, { parts: [{ id: 'p7', op: 'patch', color: 'red' }] })
  assert.equal(missing.ok, false)
  assert.match(missing.error.message, /p7/)
})

test('reset throws the old board away', () => {
  const base = { parts: [{ id: 'p1', shape: 'box', dims: [10, 10, 10], features: [{ kind: 'bore', dia: 4 }] }] }
  const fresh = applyEdits(base, { reset: true, parts: [{ shape: 'sphere', dims: [20] }] })
  assert.equal(fresh.ok, true)
  assert.equal(fresh.spec.parts.length, 1)
  assert.equal(fresh.spec.parts[0].shape, 'sphere')
})

// ---------------------------------------------------------------------------
// 等级与摘要
// ---------------------------------------------------------------------------

test('the detail ladder is derived, not declared', () => {
  assert.equal(ok({ parts: [{ shape: 'box', dims: [10, 10, 10] }] }).level, 0)
  assert.equal(ok({ parts: [{ shape: 'plate', dims: [40, 40, 5], features: [{ kind: 'bore', dia: 6 }] }] }).level, 1)
  assert.equal(ok(stacked()).level, 1, '只有自动贴合，还没声明装配')
  assert.equal(ok({ ...stacked(), links: [{ a: 'p1/f0', b: 'p2/f0' }] }).level, 2)
  assert.equal(ok({ parts: [{ shape: 'rod', dims: [8, 40] }] }).level, 0, '柱端端口不算加细')
})

test('digest names the level, the joints and the open ports', () => {
  const board = ok({ ...stacked({ p2: { rot: [0, 90, 0] } }), rev: 3, title: '叠板' })
  const text = digestText(board)
  assert.match(text, /L1 构造|L2 装配/)
  assert.match(text, /1 p1 p1|1 p1/)
  assert.match(text, /孔1/)
  assert.match(text, /未接：p1\/f0/)
})

// ---------------------------------------------------------------------------
// 真的能看见孔（像素级）
// ---------------------------------------------------------------------------

function pixelAt(rgba, width, x, y) {
  const offset = (y * width + x) * 4
  return [rgba[offset], rgba[offset + 1], rgba[offset + 2]]
}

test('a bore lets the background show through in the render', () => {
  const board = ok({
    view: 'top',
    parts: [{ shape: 'plate', dims: [80, 50, 10], color: 'gray', confidence: 1, features: [{ kind: 'bore', dia: 30 }] }],
  })
  const out = renderBoard(board, { width: 400, height: 300, camera: VIEWS.top, background: '#f7f8fa', padding: 0.05 })
  // 孔心会被「未接端口」的十字注释压住，所以取孔内偏离中心的一点。
  const center = pixelAt(out.rgba, out.width, 245, 150)
  const side = pixelAt(out.rgba, out.width, 70, 150)
  const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 12
  assert.ok(near(center, [247, 248, 250]), `孔心应该是背景色，实际 ${center}`)
  assert.ok(!near(side, [247, 248, 250]), `孔外应该是零件色，实际 ${side}`)
})
}

// ---- bundle ---------------------------------------------
{
const root = path.dirname(fileURLToPath(import.meta.url))
const read = (relative) => readFileSync(path.join(root, relative), 'utf8')

test('manifest exposes both halves and the tools subpath', () => {
  const manifest = JSON.parse(readFileSync(path.join(root, '..', 'package.json'), 'utf8'))
  assert.equal(manifest.name, '@local/dsh-freecad-draft')
  assert.equal(manifest.type, 'module')
  assert.equal(manifest.exports['.'], './src/index.js')
  assert.equal(manifest.exports['./tools.js'], './src/tools.js')
  assert.equal(manifest.exports['./client'], './src/client.js')
  assert.equal(manifest.dsh.bundle.patch, './src/cordis.patch.yml')
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-sidebar-right'))
  for (const file of ['src']) {
    assert.ok(manifest.files.includes(file), `files must ship ${file}`)
  }
})

test('the patch declares exactly one bare-name row plus the preset', () => {
  const patch = read('cordis.patch.yml')
  const bareRows = patch.split('\n').filter((line) => /^\s*name:\s*'@local\/dsh-freecad-draft'\s*$/.test(line))
  assert.equal(bareRows.length, 1, 'client modules only load from a single bare-name row')
  assert.match(patch, /id: preset-freecad-draft/)
  assert.match(patch, /id: freecad-draft/)
  assert.match(patch, /name: freecad 草稿/)
  assert.match(patch, /name: '@local\/dsh-freecad-draft\/tools\.js'/)
  assert.match(patch, /name: '@deepseek-ai\/dsh-persona'/)
  assert.match(patch, /name: '@deepseek-ai\/dsh-tool-fs'/)
})


test('icon is a small valid svg', () => {
  const icon = statSync(path.join(root, 'icon.svg'))
  assert.ok(icon.size < 256 * 1024)
  const text = read('icon.svg')
  assert.match(text, /^<svg[\s>]/)
  assert.match(text, /viewBox="0 0 64 64"/)
})

test('host halves export apply and index does not register tools', async () => {
  const index = await import('./index.js')
  assert.equal(typeof index.apply, 'function')
  assert.deepEqual(index.inject, ['webServer'])
  const tools = await import('./tools.js')
  assert.equal(typeof tools.apply, 'function')
  assert.ok(existsSync(path.join(root, 'core.js')))
})
}

// ---- client ---------------------------------------------
{
const root = path.dirname(fileURLToPath(import.meta.url))
const source = readFileSync(path.join(root, 'client.js'), 'utf8')

let definition = null
globalThis.window = { __ModuleLoader__: { load: (value) => { definition = value } } }
new Function(source)()

const React = {
  createElement: (...args) => ({ args }),
  useState: (value) => [value, () => {}],
  useEffect: () => {},
  useMemo: (factory) => factory(),
  useRef: (value) => ({ current: value }),
}

function mountCtx(options = {}) {
  const slots = []
  const tabTypes = []
  const opened = []
  const messages = []
  const services = {
    sidebarRightTabs: {
      register: (entry) => {
        tabTypes.push(entry)
        return () => {}
      },
    },
    sidebarRight: {
      openTab: (kind) => opened.push(kind),
      openResource: () => {},
    },
    ...(options.services || {}),
  }
  const original = console.error
  console.error = (...args) => messages.push(args.join(' '))
  return {
    slots,
    tabTypes,
    opened,
    messages,
    restore: () => {
      console.error = original
    },
    ctx: {
      get: (name) => services[name],
      slots: {
        inject: (owner, install) => install(),
        register: (registration) => {
          slots.push(registration)
          return () => {}
        },
      },
      effect: (callback) => {
        const dispose = callback()
        return typeof dispose === 'function' ? dispose : () => {}
      },
    },
  }
}

test('client bundle registers under its package id', () => {
  assert.ok(definition, 'window.__ModuleLoader__.load was not called')
  assert.equal(definition.id, '@local/dsh-freecad-draft')
  assert.equal(typeof definition.factory, 'function')
})

test('画板住在右栏：注册一个页面型标签，正文挂在 sidebar.right.pane.tab', () => {
  const module = definition.factory((name) => (name === 'react' ? React : undefined))
  assert.deepEqual(module.inject, ['slots'])

  const harness = mountCtx()
  try {
    module.apply(harness.ctx)
  } finally {
    harness.restore()
  }

  assert.deepEqual(
    harness.messages.filter((line) => line.includes('失败')),
    [],
    '不该有任何注册失败',
  )

  const type = harness.tabTypes.find((entry) => entry.id === '@local/dsh-freecad-draft/board-tab')
  assert.ok(type, '要登记右栏标签类型')
  assert.equal(type.kind, 'freecad-draft')
  assert.equal(type.patterns, undefined, '页面型不带 patterns，按 kind 打开')
  assert.equal(type.title({}), 'freecad 草稿')

  const body = harness.slots.find((slot) => slot.name === 'sidebar.right.pane.tab')
  assert.ok(body, '正文要挂到右栏标签座位')
  assert.equal(body.key, '@local/dsh-freecad-draft/board-tab')

  // 右栏可用时不再挂浮动窗口，只留那个不渲染东西的自动打开器。
  const overlay = harness.slots.filter((slot) => slot.name === 'shell.overlay').map((slot) => slot.id)
  assert.deepEqual(overlay, ['draft-autowatch'])
})

test('右栏服务不在时不抢座位：浮窗改成要用时才挂', () => {
  const module = definition.factory((name) => (name === 'react' ? React : undefined))
  const harness = mountCtx({ services: { sidebarRightTabs: undefined, sidebarRight: undefined } })
  try {
    module.apply(harness.ctx)
  } finally {
    harness.restore()
  }
  const overlay = harness.slots.filter((slot) => slot.name === 'shell.overlay').map((slot) => slot.id)
  assert.deepEqual(overlay, ['draft-autowatch'], '浮窗是退路，不能一开始就挂')
  assert.ok(source.includes('ensureWindow'), '退路要懒挂')
})

test('.draftboard 通过 documentPreviews + 文档预览座位交给 DSH 预览', () => {
  const registrations = []
  const module = definition.factory((name) => (name === 'react' ? React : undefined))
  const harness = mountCtx({
    services: {
      documentPreviews: {
        register: (entry) => {
          registrations.push(entry)
          return () => {}
        },
      },
    },
  })
  try {
    module.apply(harness.ctx)
  } finally {
    harness.restore()
  }

  const registered = registrations.find((entry) => entry.id === '@local/dsh-freecad-draft/board')
  assert.ok(registered, '要登记 .draftboard 的渲染器')
  assert.deepEqual(registered.extensions, ['.draftboard'])
  assert.equal(registered.loading, 'bytes-complete')

  const body = harness.slots.find((slot) => slot.name === 'sidebar.right.tab.document')
  assert.ok(body, '画板要挂到文档预览的正文座位上')
  assert.equal(body.key, '@local/dsh-freecad-draft/board')
})

test('a failing slot does not stop the other mounts', () => {
  const module = definition.factory((name) => (name === 'react' ? React : undefined))
  const harness = mountCtx()
  const mounted = []
  let calls = 0
  const ctx = {
    ...harness.ctx,
    slots: {
      inject: (owner, install) => {
        calls += 1
        // 第一个座位（自动打开器）失败，后面的右栏正文与文件预览仍要挂上。
        if (calls === 1) throw new Error('boom')
        install()
      },
      register: (registration) => {
        mounted.push(registration.id || registration.key)
        return () => {}
      },
    },
  }
  try {
    assert.doesNotThrow(() => module.apply(ctx))
  } finally {
    harness.restore()
  }
  assert.ok(mounted.includes('@local/dsh-freecad-draft/board-tab'), '右栏正文仍要注册')
})

test('预览这条路不引用任何不存在的右栏服务', () => {
  assert.ok(source.includes("get('sidebarRightTabs')"), '右栏服务要经 get 探测')
  assert.ok(source.includes('documentPreviews'), '要经 documentPreviews 登记私有格式')
  assert.ok(source.includes('sidebar.right.tab.document'), '正文座位是文档预览的扩展点')
  assert.ok(source.includes('sidebar.right.pane.tab'), '右栏标签正文座位')
})
}

// ---- mech -----------------------------------------------
{
function build(spec) {
  const result = normalize(spec)
  assert.equal(result.ok, true, result.ok ? '' : JSON.stringify(result.error))
  return result
}

test('齿轮按齿数长出齿顶圆，默认齿数跟直径走', () => {
  const { board } = build({ parts: [{ id: 'g1', shape: 'gear', dims: [120, 14] }] })
  const gear = board.parts[0]
  assert.equal(gear.shape, 'gear')
  assert.ok(gear.teeth >= 6)
  const module = 120 / gear.teeth
  // 齿顶圆 = 分度圆 + 2m
  assert.ok(Math.abs(gear.extent[0] - (120 + 2 * module)) < 1e-6)
  assert.match(shapeText(gear), /直齿轮/)
  assert.match(shapeText(gear), new RegExp(`z${gear.teeth}`))
})

test('描述即形状：label 写「齿轮」的圆柱自动变成齿轮', () => {
  const result = build({
    parts: [{ id: 'g1', label: '主动齿轮', shape: 'cylinder', dims: [120, 16] }],
  })
  assert.equal(result.board.parts[0].shape, 'gear')
  assert.ok(result.warnings.some((line) => line.includes('gear')))
})

test('描述升格不碰「齿轮箱」「轴承座」这类壳体', () => {
  const result = build({
    parts: [
      { id: 'h1', label: '齿轮箱', shape: 'box', dims: [120, 90, 70] },
      { id: 'h2', label: '轴承座', shape: 'box', dims: [40, 40, 40] },
    ],
  })
  assert.equal(result.board.parts[0].shape, 'box')
  assert.equal(result.board.parts[1].shape, 'box')
})

test('带传动：写 kind:"belt" 就自动绕出闭合的带', () => {
  const result = build({
    parts: [
      { id: 'p1', shape: 'pulley', dims: [80, 26], at: [0, 0, 0] },
      { id: 'p2', shape: 'pulley', dims: [160, 26], at: [230, 0, 0] },
    ],
    links: [{ a: 'p1', b: 'p2', kind: 'belt' }],
  })
  const mechs = mechsOf(result.board)
  assert.equal(mechs.length, 1)
  assert.equal(mechs[0].kind, 'belt')
  const compiled = compileBoard(result.board)
  assert.equal(compiled.overlays.length, 1)
  const overlay = compiled.overlays[0]
  assert.ok(overlay.faces.length > 40, '带子要有足够的面')
  // 带子应该是闭合环：每条边的两个顶点都被用到
  const used = new Set()
  for (const face of overlay.faces) for (const index of face.indices) used.add(index)
  assert.equal(used.size, overlay.verts.length)
  assert.match(digestText(result.board), /传动：带 p1→p2 中心距230 i 2/)
})

test('交叉带也能画，摘要里标明交叉', () => {
  const result = build({
    parts: [
      { id: 'p1', shape: 'pulley', dims: [80, 26], at: [0, 0, 0] },
      { id: 'p2', shape: 'pulley', dims: [160, 26], at: [230, 0, 0] },
    ],
    links: [{ a: 'p1', b: 'p2', kind: 'belt', crossed: true }],
  })
  const compiled = compileBoard(result.board)
  assert.equal(compiled.overlays.length, 1)
  assert.match(digestText(result.board), /交叉/)
})

test('分度圆刚好相切的两个齿轮自动认成啮合', () => {
  const result = build({
    parts: [
      { id: 'g1', shape: 'gear', dims: [120, 14], teeth: 20, at: [0, 0, 0] },
      { id: 'g2', shape: 'gear', dims: [180, 14], teeth: 30, at: [150, 0, 0] },
    ],
  })
  const mechs = mechsOf(result.board)
  assert.equal(mechs.length, 1)
  assert.equal(mechs[0].kind, 'mesh')
  assert.equal(mechs[0].auto, true)
  const compiled = compileBoard(result.board)
  assert.equal(compiled.circles.length, 4)
  assert.match(digestText(result.board), /i 1\.5/)
})

test('啮合时从动轮错开半齿，齿不再一头撞一头', () => {
  const gear = (driverX) => [
    { id: 'g1', shape: 'gear', dims: [120, 14], teeth: 20, at: [driverX, 0, 0] },
    { id: 'g2', shape: 'gear', dims: [180, 14], teeth: 30, at: [150, 0, 0] },
  ]
  // 分度圆相切（150 = 60 + 90）→ 认成啮合；把主动轮挪开 → 不啮合，从动轮保持原相位。
  const meshed = compileBoard(normalize({ parts: gear(0) }).board)
  const apart = compileBoard(normalize({ parts: gear(600) }).board)
  const a = apart.parts[1].verts[0]
  const b = meshed.parts[1].verts[0]
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 1e-6, '相位应改变顶点位置')
})

test('齿条与连杆有自己的连接点', () => {
  const result = build({
    parts: [
      { id: 'r1', shape: 'rack', dims: [200, 24, 20], teeth: 16 },
      { id: 'l1', shape: 'link', dims: [120, 18, 8] },
    ],
  })
  const rack = result.board.parts[0]
  const link = result.board.parts[1]
  assert.deepEqual(rack.ports.map((port) => port.id), ['x0', 'x1'])
  assert.deepEqual(link.ports.map((port) => port.id), ['a', 'b'])
  assert.equal(link.ports[0].p[0], -60)
  assert.equal(link.ports[1].p[0], 60)
})

test('每种机构形状都能编译并渲染出 PNG', () => {
  const shapes = [
    { id: 'a', shape: 'gear', dims: [120, 14], teeth: 24 },
    { id: 'b', shape: 'sprocket', dims: [100, 12], teeth: 15 },
    { id: 'c', shape: 'pulley', dims: [80, 26] },
    { id: 'd', shape: 'worm', dims: [34, 120], starts: 2 },
    { id: 'e', shape: 'screw', dims: [24, 160] },
    { id: 'f', shape: 'ratchet', dims: [90, 10], teeth: 12 },
    { id: 'g', shape: 'geneva', dims: [80, 10], slots: 4 },
    { id: 'h', shape: 'cam', dims: [80, 20, 12] },
    { id: 'i', shape: 'rack', dims: [200, 24, 20], teeth: 16 },
    { id: 'j', shape: 'link', dims: [120, 18, 8] },
    { id: 'k', shape: 'spring', dims: [26, 90, 5] },
    { id: 'l', shape: 'bearing', dims: [52, 20, 14] },
  ]
  for (const part of shapes) {
    const result = normalize({ parts: [part] })
    assert.equal(result.ok, true, `${part.shape} normalize`)
    const board = result.board
    const compiled = compileBoard(board)
    assert.ok(compiled.parts[0].faces.length > 4, `${part.shape} 应该有面`)
    const png = renderBoard(board, { width: 240, height: 200 }).png
    assert.ok(png.length > 200, `${part.shape} 应该渲染出图`)
  }
})

test('摘要与描述：desc 会出现在零件行里', () => {
  const result = build({
    parts: [
      {
        id: 'g1',
        shape: 'gear',
        dims: [120, 14],
        teeth: 20,
        label: '主动齿轮',
        desc: '电机轴上的小齿轮',
      },
    ],
  })
  const text = digestText(result.board)
  assert.match(text, /直齿轮 分度⌀120 z20/)
  assert.match(text, /「电机轴上的小齿轮」/)
})

test('传动副写错 id 只警告，不整次失败', () => {
  const result = build({
    parts: [{ id: 'p1', shape: 'pulley', dims: [80, 26] }],
    links: [{ a: 'p1', b: 'p9', kind: 'belt' }],
  })
  assert.equal(result.board.links.length, 0)
  assert.ok(result.warnings.some((line) => line.includes('p9')))
})
}

// ---- parity ---------------------------------------------
{
const root = path.dirname(fileURLToPath(import.meta.url))

test('client.js carries the generated scene core', async () => {
  const source = readFileSync(path.join(root, 'client.js'), 'utf8')
  assert.match(source, /__CORE_START__/)
  assert.match(source, /function compileBoard\(/)
  assert.doesNotMatch(source, /^export /m)
})

test('build.mjs --check agrees with the shipped file', async () => {
  const { spawnSync } = await import('node:child_process')
  const result = spawnSync(process.execPath, ['build.mjs', '--check'], {
    cwd: root,
    encoding: 'utf8',
  })
  assert.equal(result.status, 0, result.stdout || result.stderr)
})
}

// ---- project --------------------------------------------
{
function boardOf(parts) {
  const result = normalize({ parts })
  assert.equal(result.ok, true)
  return result.board
}

test('a box projects to six faces and twelve feature edges', () => {
  const board = boardOf([{ shape: 'box', dims: [40, 20, 10] }])
  const compiled = compileBoard(board)
  assert.equal(compiled.parts[0].faces.length, 6)
  assert.equal(compiled.parts[0].edges.length, 12)

  const scene = projectBoard(compiled, VIEWS.iso)
  const fills = scene.draw.filter((item) => item.kind === 'fill')
  const edges = scene.draw.filter((item) => item.kind === 'edge')
  assert.equal(fills.length, 6)
  assert.equal(edges.length, 12)
})

test('depth sort draws far faces before near ones', () => {
  const board = boardOf([{ shape: 'box', dims: [10, 10, 10] }])
  const scene = buildScene(board, VIEWS.iso)
  for (let index = 1; index < scene.draw.length; index += 1) {
    assert.ok(scene.draw[index].d >= scene.draw[index - 1].d - 1e-9)
  }
})

test('a sphere has no crease edges but keeps silhouette edges', () => {
  const board = boardOf([{ shape: 'sphere', dims: [40] }])
  const compiled = compileBoard(board)
  const edges = compiled.parts[0].edges
  assert.ok(edges.length > 40, 'sphere mesh must keep every edge for silhouette testing')
  const scene = projectBoard(compiled, VIEWS.iso)
  const drawn = scene.draw.filter((item) => item.kind === 'edge')
  assert.ok(drawn.length > 8, 'silhouette ring should be drawn')
  assert.ok(drawn.length < edges.length, 'only the silhouette, not every mesh edge')
})

test('bbox covers the whole model in every view', () => {
  const board = boardOf([
    { shape: 'box', dims: [80, 40, 20] },
    { shape: 'cylinder', dims: [30, 60], at: [120, 0, 30] },
  ])
  for (const camera of Object.values(VIEWS)) {
    const scene = projectBoard(compileBoard(board), camera)
    assert.ok(scene.bbox.maxX > scene.bbox.minX)
    assert.ok(scene.bbox.maxY > scene.bbox.minY)
  }
})

test('rotating a part changes its projected footprint', () => {
  const straight = boardOf([{ shape: 'plate', dims: [80, 10, 6], at: [0, 0, 0] }])
  const turned = boardOf([{ shape: 'plate', dims: [80, 10, 6], at: [0, 0, 0], rot: [0, 0, 90] }])
  const a = projectBoard(compileBoard(straight), VIEWS.top).bbox
  const b = projectBoard(compileBoard(turned), VIEWS.top).bbox
  const widthA = a.maxX - a.minX
  const widthB = b.maxX - b.minX
  const heightA = a.maxY - a.minY
  const heightB = b.maxY - b.minY
  assert.ok(Math.abs(widthA - heightB) < 0.2, 'turning 90° swaps the footprint')
  assert.ok(Math.abs(heightA - widthB) < 0.5)
})

test('low confidence parts are dashed', () => {
  const board = boardOf([{ shape: 'box', dims: [40, 40, 40], confidence: 0.2 }])
  const compiled = compileBoard(board)
  assert.equal(compiled.parts[0].dashed, true)
  const scene = projectBoard(compiled, VIEWS.iso)
  const edges = scene.draw.filter((item) => item.kind === 'edge')
  // 每条边被切成若干短段，所以数量明显多于 12
  assert.ok(edges.length > 12)
})
}

// ---- raster ---------------------------------------------
{
function boardOf(parts) {
  const result = normalize({ parts })
  assert.equal(result.ok, true)
  return result.board
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index += 1) {
    let value = index
    for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    table[index] = value >>> 0
  }
  return table
})()

function crc32(bytes) {
  let crc = 0xffffffff
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function readChunks(png) {
  assert.deepEqual(png.subarray(0, 8), PNG_SIGNATURE)
  const chunks = []
  let offset = 8
  while (offset < png.length) {
    const length = png.readUInt32BE(offset)
    const type = png.toString('ascii', offset + 4, offset + 8)
    const data = png.subarray(offset + 8, offset + 8 + length)
    const stored = png.readUInt32BE(offset + 8 + length)
    chunks.push({ type, data, stored, actual: crc32(png.subarray(offset + 4, offset + 8 + length)) })
    offset += 12 + length
  }
  return chunks
}

test('PNG has a valid header, dimensions and chunk CRCs', () => {
  const board = boardOf([{ shape: 'box', dims: [30, 20, 10] }])
  const { png } = renderBoard(board, { width: 320, height: 240 })
  const chunks = readChunks(png)
  assert.equal(chunks[0].type, 'IHDR')
  assert.equal(chunks[0].data.readUInt32BE(0), 320)
  assert.equal(chunks[0].data.readUInt32BE(4), 240)
  assert.equal(chunks[0].data[8], 8)
  assert.equal(chunks[0].data[9], 6)
  assert.equal(chunks.at(-1).type, 'IEND')
  for (const chunk of chunks) assert.equal(chunk.stored, chunk.actual, `bad CRC in ${chunk.type}`)
})

test('the same board renders to identical bytes', () => {
  const board = boardOf([
    { shape: 'box', dims: [30, 20, 10] },
    { shape: 'cylinder', dims: [20, 40], color: 'blue', confidence: 0.3 },
  ])
  const first = renderBoard(board, { width: 360, height: 270 }).png
  const second = renderBoard(board, { width: 360, height: 270 }).png
  assert.ok(first.equals(second))
})

test('an empty board still produces a valid blank PNG', () => {
  const { png } = renderBoard({ parts: [] }, { width: 160, height: 120 })
  const chunks = readChunks(png)
  assert.equal(chunks[0].type, 'IHDR')
  assert.equal(chunks.at(-1).type, 'IEND')
})

test('encodePng round-trips the given size', () => {
  const rgba = new Uint8Array(4 * 4 * 4).fill(200)
  const png = encodePng(4, 4, rgba)
  const chunks = readChunks(png)
  assert.equal(chunks[0].data.readUInt32BE(0), 4)
  assert.equal(chunks[0].data.readUInt32BE(4), 4)
})
}

// ---- roles ----------------------------------------------
{
test('roleKey 认英文键、中文别名和口语', () => {
  assert.equal(roleKey('shell'), 'shell')
  assert.equal(roleKey('drive'), 'drive')
  assert.equal(roleKey('机壳'), 'shell')
  assert.equal(roleKey('外壳'), 'shell')
  assert.equal(roleKey('执行机构'), 'act')
  assert.equal(roleKey('切刀'), 'act')
  assert.equal(roleKey('固定支架'), 'fix')
  assert.equal(roleKey('齿轮'), 'drive')
  assert.equal(roleKey(''), '')
  assert.equal(roleKey(undefined), '')
  assert.equal(roleKey('随便什么'), '')
})

test('不给 role 时按形状猜：齿轮算传动，箱体算固定', () => {
  const result = normalize({
    parts: [
      { id: 'p1', shape: 'gear', dims: [40, 12], teeth: 20 },
      { id: 'p2', shape: 'box', dims: [80, 60, 40] },
    ],
  })
  assert.equal(result.ok, true)
  assert.equal(result.board.parts[0].role, 'drive')
  assert.equal(result.board.parts[1].role, DEFAULT_ROLE)
  assert.equal(result.board.parts[0].roleLabel, ROLES.drive.label)
})

test('认不出的 role 降级成固定件并给出提醒', () => {
  const result = normalize({ parts: [{ id: 'p1', shape: 'box', dims: [10, 10, 10], role: '???' }] })
  assert.equal(result.ok, true)
  assert.equal(result.board.parts[0].role, DEFAULT_ROLE)
  assert.ok(result.warnings.some((line) => line.includes('role')))
})

test('roleCounts 逐层计数，缺字段的按固定件算', () => {
  const counts = roleCounts([
    { role: 'shell' },
    { role: 'drive' },
    { role: 'drive' },
    { role: '执行机构' },
    {},
  ])
  assert.deepEqual(counts, { shell: 1, fix: 1, drive: 2, act: 1 })
})

test('隐藏一层：几何被跳过，但零件下标不变', () => {
  const result = normalize({
    parts: [
      { id: 'c1', shape: 'box', dims: [200, 160, 90], role: 'shell' },
      { id: 'g1', shape: 'gear', dims: [40, 12], teeth: 20, at: [0, 0, 80] },
      { id: 'g2', shape: 'gear', dims: [30, 12], teeth: 15, at: [35, 0, 80] },
    ],
  })
  assert.equal(result.ok, true)
  const parts = result.board.parts
  const full = compileBoard({ parts, links: [] })
  assert.ok(full.parts[0].faces.length > 0)

  const flagged = parts.map((part, index) => (index === 0 ? { ...part, hidden: true } : part))
  const cut = compileBoard({ parts: flagged, links: [] })
  assert.equal(cut.parts.length, full.parts.length, '零件数量不变，下标才对得上')
  assert.equal(cut.parts[0].faces.length, 0, '隐藏件不该留几何')
  assert.equal(cut.parts[0].hidden, true)
  assert.ok(cut.parts[1].faces.length > 0, '其他层照常画')
  assert.equal(cut.parts[1].id, parts[1].id, '可见件还在原来的下标上')
})
}

// ---- scene ----------------------------------------------
{
test('alphaOf maps confidence onto 10%–80%', () => {
  assert.equal(alphaOf(0), 0.1)
  assert.equal(alphaOf(1), 0.8)
  assert.equal(alphaOf(0.5), 0.45)
  assert.equal(alphaOf(-3), 0.1)
  assert.equal(alphaOf(9), 0.8)
  assert.equal(alphaOf(undefined), 0.45)
})

test('sanitizeColor accepts names, short and long hex', () => {
  assert.equal(sanitizeColor('orange'), '#e08a2e')
  assert.equal(sanitizeColor('#abc'), '#aabbcc')
  assert.equal(sanitizeColor('#A1B2C3'), '#a1b2c3')
  assert.equal(sanitizeColor('nope'), undefined)
  assert.equal(sanitizeColor(12), undefined)
})

test('normalize fills defaults and reports warnings', () => {
  const result = normalize({ title: ' t ', parts: [{ shape: 'box' }, { shape: 'sphere', dims: [30, 40] }] })
  assert.equal(result.ok, true)
  assert.equal(result.board.title, 't')
  assert.equal(result.board.parts[0].dims.length, 3)
  assert.deepEqual(result.board.parts[0].dims, [40, 40, 40])
  assert.equal(result.board.parts[1].dims.length, 1)
  assert.ok(result.warnings.length >= 2)
  assert.equal(result.board.warnings, result.warnings)
})

test('normalize rejects unknown shapes with a field path', () => {
  const result = normalize({ parts: [{ shape: 'banana', dims: [1] }] })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'DRAFT_INVALID')
  assert.equal(result.error.field, 'parts[0].shape')
  assert.match(result.error.message, /box/)
})

test('normalize rejects empty part lists but has no part-count ceiling', () => {
  assert.equal(normalize({ parts: [] }).ok, false)
  assert.equal(normalize({}).ok, false)
  // 件数不设上限：30 件、300 件都该原样通过（只有明显的失控输入才撞安全闸）。
  const many = Array.from({ length: 300 }, (_, index) => ({
    id: `p${index + 1}`,
    shape: 'box',
    dims: [1, 1, 1],
  }))
  const result = normalize({ parts: many })
  assert.equal(result.ok, true)
  assert.equal(result.board.parts.length, 300)
})

test('auto layout puts parts on the ground without overlapping', () => {
  const result = normalize({
    parts: [
      { shape: 'box', dims: [40, 20, 10] },
      { shape: 'box', dims: [20, 20, 20] },
      { shape: 'cylinder', dims: [30, 50] },
    ],
  })
  assert.equal(result.ok, true)
  const parts = result.board.parts
  for (const part of parts) {
    assert.equal(part.auto, true)
    assert.equal(part.at[2], part.extent[2] / 2)
  }
  for (let index = 1; index < parts.length; index += 1) {
    const left = parts[index - 1]
    const right = parts[index]
    const leftEdge = left.at[0] + left.extent[0] / 2
    const rightEdge = right.at[0] - right.extent[0] / 2
    assert.ok(rightEdge > leftEdge, 'auto parts must not overlap')
  }
})

test('explicit at is kept and does not get the auto flag', () => {
  const result = normalize({ parts: [{ shape: 'box', dims: [10, 10, 10], at: [5, 6, 7] }] })
  assert.deepEqual(result.board.parts[0].at, [5, 6, 7])
  assert.equal(result.board.parts[0].auto, undefined)
})

test('summarize counts low confidence parts', () => {
  const result = normalize({
    parts: [
      { shape: 'box', dims: [10, 10, 10], confidence: 0.9 },
      { shape: 'box', dims: [10, 10, 10], confidence: 0.3 },
    ],
  })
  const summary = summarize(result.board)
  assert.equal(summary.count, 2)
  assert.equal(summary.average, 0.6)
  assert.equal(summary.low.length, 1)
})

test('dimsText formats each shape', () => {
  const result = normalize({
    parts: [
      { shape: 'box', dims: [90, 60, 8] },
      { shape: 'cylinder', dims: [40, 56] },
      { shape: 'sphere', dims: [20] },
    ],
  })
  assert.equal(dimsText(result.board.parts[0]), '90×60×8')
  assert.equal(dimsText(result.board.parts[1]), '⌀40×56')
  assert.equal(dimsText(result.board.parts[2]), '⌀20')
})

test('view falls back to iso and warns', () => {
  const result = normalize({ view: 'weird', parts: [{ shape: 'box', dims: [1, 1, 1] }] })
  assert.equal(result.board.view, 'iso')
  assert.ok(result.warnings.some((line) => line.includes('view')))
})

test('.draftboard 往返：写出的文件能被预览端读回同一块板', async () => {
  const { compileBoard } = await import('./core.js')
  const { draftFileText } = await import('./host.js')
  const source = normalize({
    title: '往返',
    parts: [
      { id: 'p1', shape: 'plate', dims: [80, 60, 10], features: [{ id: 'f0', kind: 'bore', dia: 14, at: [0, 0] }] },
      { id: 'p2', shape: 'cylinder', dims: [20, 40], at: [0, 0, 30] },
    ],
    links: [{ a: 'p1/f0', b: 'p2/end', kind: 'press' }],
  })
  assert.equal(source.ok, true)
  source.board.rev = 3
  const text = draftFileText(source.board)
  const spec = JSON.parse(text)
  assert.equal(spec.format, 'dsh-draft/1')
  assert.equal(spec.rev, 3)

  // 预览端就是这两步：normalize 再 compileBoard。
  const reread = normalize(spec, { maxParts: 0 })
  assert.equal(reread.ok, true)
  const compiled = compileBoard(reread.board)
  assert.equal(compiled.parts.length, 2)
  assert.equal(reread.board.links.length, source.board.links.length, '接头声明要原样保留')
})
}

// ---- tools ----------------------------------------------
{
const home = mkdtempSync(path.join(tmpdir(), 'draft-board-test-'))
process.env.DSH_HOME = home
// 交付文件写在会话工作区里，测试里给它一个临时目录。
const workspace = mkdtempSync(path.join(tmpdir(), 'draft-board-ws-'))

const { apply } = await import('./tools.js')
// 一个对话一块板：这段测试都假装自己在会话 sess-1 里。
const boardDir = path.join(home, 'draft', 'boards', 'sess-1')

const tools = new Map()
const images = []
const attachments = {
  async saveImage(input) {
    images.push(input)
    return { attachmentId: `att-${images.length}`, mediaType: 'image/png', bytes: input.data.length, width: 720, height: 540 }
  },
}

const ctx = {
  tools: {
    register(definition) {
      tools.set(definition.name, definition)
      return () => {}
    },
  },
  get(name) {
    if (name === 'attachments') return attachments
    if (name === 'workingDirectory') {
      return {
        async ensure() {
          return workspace
        },
      }
    }
    return undefined
  },
  effect(callback) {
    const dispose = callback()
    return typeof dispose === 'function' ? dispose : () => {}
  },
}

apply(ctx, { inlineImages: 'changed' })

const draft = tools.get('draft')
const peek = tools.get('draft_peek')
const exec = { agent: { id: 'sess-1' } }

const sample = {
  title: '两指夹爪',
  note: '电机未定',
  parts: [
    { id: 'p1', label: '底板', shape: 'plate', dims: [110, 70, 10], color: 'gray', confidence: 0.9 },
    { id: 'p2', label: '左指', shape: 'box', dims: [12, 50, 14], color: 'orange', confidence: 0.6 },
    { id: 'p3', label: '电机', shape: 'cylinder', dims: [42, 56], color: 'blue', confidence: 0.3 },
  ],
}

test('draft registers both tools with model-facing schemas', () => {
  assert.ok(draft)
  assert.ok(peek)
  assert.equal(draft.parameters.required[0], 'parts')
  assert.deepEqual(draft.parameters.properties.parts.items.properties.shape.enum.includes('capsule'), true)
  assert.equal(draft.output.schema.type, 'object')
})

test('first draft writes the board, digest and render', async () => {
  const value = await draft.execute(sample, { agent: { id: 'sess-1' } })
  assert.equal(value.ok, true)
  assert.equal(value.rev, 1)
  assert.equal(value.count, 3)
  assert.equal(value.average, 0.6)
  assert.equal(value.low.length, 1)

  const dir = boardDir
  assert.ok(existsSync(path.join(dir, 'current.json')))
  assert.ok(existsSync(path.join(dir, 'digest.md')))
  assert.ok(existsSync(path.join(dir, 'render', 'rev-1.png')))
  assert.ok(existsSync(path.join(dir, 'history', 'rev-1.json')))

  const stored = JSON.parse(readFileSync(path.join(dir, 'current.json'), 'utf8'))
  assert.equal(stored.rev, 1)
  assert.equal(stored.sessionId, 'sess-1')
  assert.equal(stored.parts.length, 3)

  assert.match(value.digest, /DRAFT「两指夹爪」 rev 1/)
  assert.match(value.digest, /左指 · box · 12×50×14/)
  assert.match(value.digest, /未定：电机 30%/)
})

test('render content is text plus an image', async () => {
  const value = await draft.execute(sample, { agent: { id: 'sess-1' } })
  const blocks = draft.output.render(sample, value)
  assert.equal(blocks[0].type, 'text')
  assert.match(blocks[0].text, /rev 2/)
  assert.equal(value.rev, 2)
})

test('inlineImages=changed attaches a picture only when pixels change', async () => {
  images.length = 0
  const same = await draft.execute(sample, exec)
  assert.equal(same.rev, 3)
  assert.equal(images.length, 0, 'identical board must not re-attach the same image')
  assert.equal(same.changed, false)
  // 图没变时不能返回 image:undefined —— undefined 不是 lossless JSON，
  // 宿主会把这个工具调用判成 INVALID_TOOL_OUTPUT（实测踩过）。
  assert.ok(!('image' in same), '没有图时不要带 image 这个键')
  assert.deepEqual(JSON.parse(JSON.stringify(same)), same, '返回值必须能无损过 JSON')

  const changed = await draft.execute(
    { ...sample, parts: [...sample.parts, { label: '夹爪', shape: 'box', dims: [30, 20, 16], color: 'teal' }] },
    exec,
  )
  assert.equal(changed.rev, 4)
  assert.equal(images.length, 1)
  assert.ok(changed.image && changed.image.attachmentId)
  const blocks = draft.output.render({}, changed)
  assert.equal(blocks.at(-1).type, 'image')
})

test('invalid shape returns a readable error and does not bump the revision', async () => {
  const before = JSON.parse(readFileSync(path.join(boardDir, 'current.json'), 'utf8')).rev
  const value = await draft.execute({ parts: [{ id: 'p1', shape: 'banana', dims: [1] }] }, exec)
  assert.equal(value.ok, false)
  assert.equal(value.error.code, 'DRAFT_INVALID')
  assert.match(value.error.field, /parts\[0\]\.shape/)
  const blocks = draft.output.render({}, value)
  assert.match(blocks[0].text, /草稿没有更新/)
  const after = JSON.parse(readFileSync(path.join(boardDir, 'current.json'), 'utf8')).rev
  assert.equal(after, before)
})

test('dimension mismatch degrades with warnings instead of failing', async () => {
  const value = await draft.execute({ parts: [{ id: 'p1', shape: 'sphere', dims: [20, 40] }] }, exec)
  assert.equal(value.ok, true)
  assert.ok(value.warnings.some((line) => line.includes('dims')))
})

test('peek reads without changing the revision', async () => {
  const before = JSON.parse(readFileSync(path.join(boardDir, 'current.json'), 'utf8')).rev
  const value = await peek.execute({}, exec)
  assert.equal(value.ok, true)
  assert.equal(value.rev, before)
  const after = JSON.parse(readFileSync(path.join(boardDir, 'current.json'), 'utf8')).rev
  assert.equal(after, before)
  const withImage = await peek.execute({ show_image: true }, exec)
  assert.ok(withImage.image && withImage.image.attachmentId)
})

test('history keeps more than one revision', async () => {
  const history = readdirSync(path.join(boardDir, 'history')).filter((name) => name.endsWith('.json'))
  assert.ok(history.length >= 3)
})

test('a second pass only refines what it names, and the board climbs the ladder', async () => {
  const first = await draft.execute(
    {
      reset: true,
      title: '线性滑台',
      parts: [
        { id: 'base', label: '底板', shape: 'plate', dims: [120, 80, 10], color: 'gray' },
        { id: 'rail', label: '导轨', shape: 'box', dims: [90, 20, 12], color: 'blue', at: [0, 0, 16] },
      ],
    },
    exec,
  )
  assert.equal(first.ok, true)
  assert.equal(first.level, 0, 'L0：只有形状')
  assert.equal(first.count, 2)

  const refined = await draft.execute(
    {
      parts: [
        {
          id: 'base',
          features: [
            { kind: 'bore', dia: 10, at: [40, 0] },
            { kind: 'bore', dia: 10, at: [-40, 0] },
          ],
        },
        {
          id: 'bush',
          label: '衬套',
          shape: 'sleeve',
          dims: [16, 14],
          color: 'orange',
          features: [{ kind: 'bore', dia: 10 }],
          insert: { host: 'base' },
        },
      ],
    },
    exec,
  )
  assert.equal(refined.ok, true)
  assert.equal(refined.count, 3, '第三件是新加的，前两件原样留着')
  assert.equal(refined.level, 2)
  assert.equal(refined.ports, 3)
  assert.equal(refined.connected, 2, '衬套自动压进 base/f0')
  assert.equal(refined.open, 1, 'base 的另一个孔还没接')
  assert.match(refined.digest, /base/)
  assert.match(refined.digest, /镶 base\/f0/)
  assert.match(refined.digest, /未接：/)

  const stored = JSON.parse(readFileSync(path.join(boardDir, 'current.json'), 'utf8'))
  assert.equal(stored.parts.find((part) => part.id === 'base').dims[0], 120, 'patch 没动没提到的尺寸')
  assert.equal(stored.parts.find((part) => part.id === 'rail').shape, 'box', '没提到的零件原样保留')

  const past = await peek.execute({ rev: first.rev }, exec)
  assert.match(past.digest, /L0 构想/, '历史版本仍然是当初那一版')
})

test('removing the last part is refused with a hint about reset', async () => {
  const value = await draft.execute({ parts: [{ id: 'base', op: 'remove' }, { id: 'bush', op: 'remove' }, { id: 'rail', op: 'remove' }] }, exec)
  assert.equal(value.ok, false)
  assert.match(value.error.message, /reset/)
})

const mech = tools.get('draft_mech')

test('draft_mech 列出常用机构、画法与传动比', async () => {
  assert.ok(mech, '目录工具要注册')
  const all = await mech.execute({}, exec)
  assert.equal(all.ok, true)
  assert.match(all.text, /带传动/)
  assert.match(all.text, /凸轮机构/)
  assert.match(all.text, /i = d2\/d1/)
  assert.match(all.text, /齿轮→gear/)
  assert.match(all.text, /kind:"belt"/)

  const one = await mech.execute({ name: '带传动' }, exec)
  assert.match(one.text, /机构：带传动/)
  assert.match(one.text, /交叉带/)
  assert.doesNotMatch(one.text, /棘轮机构/)

  const none = await mech.execute({ name: '不存在的东西' }, exec)
  assert.match(none.text, /没有叫/)
})

test('schema 暴露机构字段与传动副', () => {
  const part = draft.parameters.properties.parts.items.properties
  assert.ok(part.desc, 'desc 描述字段')
  assert.ok(part.teeth, '齿数字段')
  assert.ok(part.starts && part.slots, '头数与槽数')
  assert.ok(part.shape.enum.includes('gear'))
  assert.ok(part.shape.enum.includes('bearing'))
  const link = draft.parameters.properties.links.items.properties
  assert.ok(link.kind.enum.includes('belt'))
  assert.ok(link.kind.enum.includes('chain'))
  assert.ok(link.crossed, '交叉带开关')
})

test('一带两轮：draft 写出带子并给出传动比', async () => {
  const value = await draft.execute(
    {
      reset: true,
      title: '带传动试画',
      parts: [
        { id: 'p1', label: '小带轮', shape: 'pulley', dims: [80, 26], color: 'teal' },
        { id: 'p2', label: '大带轮', shape: 'pulley', dims: [160, 26], color: 'teal', at: [230, 0, 0] },
        { id: 'g1', label: '主动齿轮', shape: 'cylinder', dims: [120, 14], color: 'yellow', at: [0, 200, 0] },
      ],
      links: [{ a: 'p1', b: 'p2', kind: 'belt' }],
    },
    exec,
  )
  assert.equal(value.ok, true)
  assert.equal(value.mechs, 1)
  assert.match(value.digest, /传动：带 小带轮→大带轮/)
  assert.match(value.digest, /i 2/)
  assert.match(value.digest, /直齿轮/)
  assert.match(value.digest, /描述里写了/)

  const stored = JSON.parse(readFileSync(path.join(boardDir, 'current.json'), 'utf8'))
  assert.equal(stored.parts.find((part) => part.id === 'g1').shape, 'gear', '描述把圆柱升格成齿轮')
})

test('draft 把整块板写成 .draftboard，并给出可直接交付的绝对路径', async () => {
  const value = await draft.execute(
    {
      reset: true,
      title: '文件交付',
      parts: [
        { id: 'p1', label: '底座', shape: 'plate', dims: [80, 60, 8], color: 'gray' },
        { id: 'p2', label: '立板', shape: 'box', dims: [60, 6, 40], color: 'blue', at: [0, 0, 24] },
      ],
    },
    { agent: { id: 'sess-file' } },
  )
  assert.equal(value.ok, true)
  assert.ok(value.file, '要给文件路径')
  assert.ok(value.file.endsWith('.draftboard'), '私有格式后缀')
  assert.ok(existsSync(value.file), '文件要真的落盘')
  assert.match(value.digest, /文件：/, '摘要里要有文件行')

  const parsed = JSON.parse(readFileSync(value.file, 'utf8'))
  assert.equal(parsed.format, 'dsh-draft/1')
  assert.equal(parsed.parts.length, value.count)
  assert.equal(parsed.title, '文件交付')

  // 第二版原地覆盖同一个文件，不再新开一个。
  const next = await draft.execute({ parts: [{ id: 'p1', confidence: 0.5 }] }, { agent: { id: 'sess-file' } })
  assert.equal(next.ok, true)
  assert.equal(next.file, value.file, '同一块板只该有一个交付文件')
  const reread = JSON.parse(readFileSync(next.file, 'utf8'))
  assert.equal(reread.rev, next.rev)
})

test('draft_peek 按视角现算渲染图：换视角、藏层都不动板', async () => {
  // 这块板要四层都有，才试得出「藏掉任意类型机构」。
  await draft.execute(
    {
      reset: true,
      title: '分层板',
      parts: [
        { id: 'case', label: '机壳', shape: 'box', dims: [200, 160, 120], role: 'shell' },
        { id: 'base', label: '底座', shape: 'plate', dims: [180, 140, 12], at: [0, 0, -66], role: 'fix' },
        { id: 'gear', label: '齿轮', shape: 'gear', dims: [80, 10], teeth: 20, at: [0, 0, 6], role: 'drive' },
        { id: 'blade', label: '刀盘', shape: 'plate', dims: [60, 4, 60], at: [0, 60, 6], role: 'act' },
      ],
    },
    exec,
  )
  const before = JSON.parse(readFileSync(path.join(boardDir, 'current.json'), 'utf8')).rev

  // 换视角：图和默认那张不一样，且摘要里说得出是哪个视角。
  images.length = 0
  const front = await peek.execute({ show_image: true, view: 'front' }, exec)
  assert.equal(front.ok, true)
  assert.ok(front.image && front.image.attachmentId)
  assert.match(front.view, /正视/, '返回里要说清看的是哪个视角')
  assert.deepEqual(front.hidden, [], '没指定就不藏层')

  const iso = await peek.execute({ show_image: true, view: 'iso' }, exec)
  assert.notDeepEqual(
    Array.from(images[0].data),
    Array.from(images[1].data),
    '正视与等轴必须是两张不同的图，不能都复用手边那张缓存',
  )

  // 藏层：只看执行机构，返回里列出藏了谁。
  images.length = 0
  const actOnly = await peek.execute({ show_image: true, view: 'iso', show: ['act'] }, exec)
  assert.equal(actOnly.ok, true)
  assert.deepEqual(actOnly.hidden, ['壳', '固定机构', '传动'], 'show:["act"] ⇒ 其余三层都藏')

  // 藏了层的图必须真的少掉几何，而不是复用手边那张缓存。
  const plain = await peek.execute({ show_image: true, view: 'iso' }, exec)
  assert.notDeepEqual(Array.from(images[0].data), Array.from(images[1].data), '藏了层的图应当与全量图不同')

  // hide 也可以直接点名要藏哪几层；四层全藏也不能把渲染搞崩。
  const noShell = await peek.execute({ show_image: true, view: 'iso', hide: ['shell'] }, exec)
  assert.deepEqual(noShell.hidden, ['壳'])
  const nothing = await peek.execute({ show_image: true, view: 'iso', show: [] }, exec)
  assert.equal(nothing.ok, true, 'show:[] 不表示「全藏」，只是不额外收窄')

  // 自定义视角 yaw/pitch 也认。
  const custom = await peek.execute({ show_image: true, view: 'custom', yaw: 30, pitch: 15 }, exec)
  assert.equal(custom.ok, true)
  assert.match(custom.view, /yaw 30°/)

  // 不动板：版本号与存储都没变。
  const after = JSON.parse(readFileSync(path.join(boardDir, 'current.json'), 'utf8')).rev
  assert.equal(after, before, 'peek 出图不能改版本')
  assert.equal(plain.rev, before)
})

test('四层全藏起来也能出一张空图，不会把渲染搞崩', async () => {
  const board = JSON.parse(readFileSync(path.join(boardDir, 'current.json'), 'utf8'))
  const hidden = new Set(['shell', 'fix', 'drive', 'act'])
  const rendered = renderView(board, { view: 'iso', hidden, width: 240 })
  assert.ok(rendered.png.length > 0)
  assert.deepEqual(rendered.hidden.sort(), ['act', 'drive', 'fix', 'shell'])
  // 空图也得是张合法 PNG（有头有尾）。
  assert.deepEqual(Array.from(rendered.png.subarray(0, 8)), [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
})

test('子代理的草稿落到树根那块板，并记下是谁画的', async () => {
  // 假装是子代理树：rootOf 把这一队人归到同一个根会话。根自己 rootOf 到自己。
  const rootId = 'sess-tree-root'
  const tree = {
    roots: new Map([
      [rootId, rootId],
      ['sess-child-a', rootId],
      ['sess-child-b', rootId],
    ]),
    names: new Map([
      ['sess-child-a', 'reviewer'],
      ['sess-child-b', 'reviewer/checker'],
    ]),
    rootOf(agent) {
      const id = this.roots.get(agent.id)
      if (!id) throw new Error('not a managed subagent')
      return { id }
    },
    namesOf(agent) {
      const name = this.names.get(agent.id)
      return name ? { self: name } : { self: agent.id }
    },
  }
  const ctx2 = {
    ...ctx,
    get(name) {
      if (name === 'subagents') return tree
      return ctx.get(name)
    },
  }
  const tools2 = new Map()
  const scoped = { ...ctx2, tools: { register(definition) { tools2.set(definition.name, definition); return () => {} } } }
  apply(scoped, { inlineImages: 'never' })
  const draft2 = tools2.get('draft')
  const peek2 = tools2.get('draft_peek')

  const rootDir = path.join(home, 'draft', 'boards', rootId)

  // 主代理先画一笔。
  const first = await draft2.execute(
    { title: '协作板', parts: [{ id: 'base', label: '底板', shape: 'plate', dims: [80, 60, 8] }] },
    { agent: { id: rootId } },
  )
  assert.equal(first.ok, true)
  assert.ok(existsSync(path.join(rootDir, 'current.json')))

  // 子代理再加一件：应当落在同一块板上，而不是自己开着新板。
  const child = await draft2.execute(
    { parts: [{ id: 'blade', label: '刀盘', shape: 'gear', dims: [120, 2], teeth: 24, role: 'act' }] },
    { agent: { id: 'sess-child-a' } },
  )
  assert.equal(child.ok, true)
  assert.equal(child.count, 2, '子代理的零件加在主代理那块板上')
  assert.ok(!existsSync(path.join(home, 'draft', 'boards', 'sess-child-a', 'current.json')), '不该另开一块板')

  // 板里记下作者，摘要里读得出来。
  const stored = JSON.parse(readFileSync(path.join(rootDir, 'current.json'), 'utf8'))
  assert.equal(stored.sessionId, rootId, '板属于这棵树的根会话')
  assert.ok(Array.isArray(stored.contributors))
  assert.equal(stored.contributors.length, 1)
  assert.equal(stored.contributors[0].sessionId, 'sess-child-a')
  assert.equal(stored.contributors[0].name, 'reviewer')
  assert.match(child.digest, /作者：reviewer（子代理）/, '摘要要说清是谁画的')

  // 第二个子代理再画：两个作者都记着，不互相覆盖。
  await draft2.execute(
    { parts: [{ id: 'shaft', label: '刀轴', shape: 'rod', dims: [15, 125], role: 'drive' }] },
    { agent: { id: 'sess-child-b' } },
  )
  const multi = JSON.parse(readFileSync(path.join(rootDir, 'current.json'), 'utf8'))
  assert.deepEqual(multi.contributors.map((entry) => entry.name).sort(), ['reviewer', 'reviewer/checker'])

  // 主代理 peek：读得到整队人的进度，也知道作者是谁。
  const seen = await peek2.execute({}, { agent: { id: rootId } })
  assert.equal(seen.ok, true)
  assert.equal(seen.count, 3)
  assert.match(seen.digest, /刀盘/)
  assert.match(seen.digest, /子代理/)

  // 主代理自己后续再画，不会把自己写进 contributors。
  await draft2.execute({ parts: [{ id: 'base', note: 'x' }] }, { agent: { id: rootId } })
  const again = JSON.parse(readFileSync(path.join(rootDir, 'current.json'), 'utf8'))
  assert.equal(again.contributors.length, 2, '只有子代理算作者')
  assert.ok(!again.contributors.some((entry) => entry.sessionId === rootId))
})

test('子代理各自一块板时代留下的孤儿板会被并回宿主对话（不混零件）', async () => {
  const treeRoot = 'sess-adopt-root'
  const childA = 'sess-adopt-child-a'
  const childB = 'sess-adopt-child-b'
  const tree = {
    rootOf(agent) {
      const map = { [treeRoot]: treeRoot, [childA]: treeRoot, [childB]: treeRoot }
      const id = map[agent.id]
      if (!id) throw new Error('not managed')
      return { id }
    },
    namesOf(agent) {
      return { self: agent.id === childA ? 'designer' : agent.id }
    },
  }
  // sessionQuery.traceSession：把子代理会话追到宿主根。
  const query = {
    async traceSession(sessionId) {
      const isChild = sessionId === childA || sessionId === childB
      return {
        complete: true,
        root: { header: { id: isChild ? treeRoot : sessionId } },
      }
    },
  }
  const tools3 = new Map()
  const scoped = {
    ...ctx,
    get(name) {
      if (name === 'subagents') return tree
      if (name === 'sessionQuery') return query
      return ctx.get(name)
    },
    tools: { register(definition) { tools3.set(definition.name, definition); return () => {} } },
  }
  apply(scoped, { inlineImages: 'never' })
  const draft3 = tools3.get('draft')
  const peek3 = tools3.get('draft_peek')
  const boardsRow = path.join(home, 'draft', 'boards')

  // 造两间孤儿房：宿主那块板不存在，子代理那块有 2 件。
  // 板上的件必须是 normalize 过的（真实落盘的板都带 extent / alpha 这些派生字段）。
  const orphanA = path.join(boardsRow, childA)
  mkdirSync(path.join(orphanA, 'history'), { recursive: true })
  mkdirSync(path.join(orphanA, 'render'), { recursive: true })
  const orphanBoard = normalize({
    title: '子代理的板',
    parts: [
      { id: 'x1', label: '刀盘', shape: 'gear', dims: [120, 2], teeth: 24, at: [0, 0, 0], color: 'blue', confidence: 0.5, role: 'act' },
      { id: 'x2', label: '刀轴', shape: 'rod', dims: [15, 125], at: [0, 0, 10], color: 'gray', confidence: 0.5, role: 'drive' },
    ],
  })
  assert.equal(orphanBoard.ok, true)
  writeFileSync(
    path.join(orphanA, 'current.json'),
    JSON.stringify({ ...orphanBoard.board, schema: 'draft-board/1', rev: 2, sessionId: childA }),
  )
  writeFileSync(path.join(orphanA, 'history', 'rev-2.json'), '{}')

  // 第一次调用就会触发 adopt。
  const seen = await peek3.execute({}, { agent: { id: treeRoot } })
  assert.equal(seen.ok, true)
  assert.equal(seen.count, 2, '孤儿板的零件要出现在宿主那块板上')
  assert.match(seen.digest, /子代理的板/)
  assert.ok(existsSync(path.join(boardsRow, treeRoot, 'current.json')), '并到树根那块板上')
  assert.ok(existsSync(path.join(boardsRow, treeRoot, 'history', 'rev-2.json')), '历史也一起搬')

  const moved = JSON.parse(readFileSync(path.join(boardsRow, treeRoot, 'current.json'), 'utf8'))
  assert.equal(moved.sessionId, treeRoot)
  assert.deepEqual(moved.contributors.map((entry) => entry.sessionId), [childA], '谁画的要跟着搬')
  assert.match(seen.digest, /作者：/, '摘要里也要有作者这一行')

  // 宿主已经动过笔之后再出现孤儿板：不合并零件，只留一条线索。
  const orphanB = path.join(boardsRow, childB)
  mkdirSync(orphanB, { recursive: true })
  const orphanBoardB = normalize({
    title: '另一块孤儿板',
    parts: [{ id: 'y1', label: '别人的件', shape: 'box', dims: [10, 10, 10] }],
  })
  assert.equal(orphanBoardB.ok, true)
  writeFileSync(
    path.join(orphanB, 'current.json'),
    JSON.stringify({ ...orphanBoardB.board, schema: 'draft-board/1', rev: 5, sessionId: childB }),
  )
  const after = await draft3.execute({ parts: [{ id: 'z1', label: '新件', shape: 'box', dims: [12, 12, 12], role: 'fix' }] }, { agent: { id: treeRoot } })
  assert.equal(after.ok, true)
  assert.ok(!after.digest.includes('别人的件'), '已经有东西的板不能被别人的零件混进来')
  assert.equal(after.count, 3, '只在原来 2 件上加 1 件')
})

test('一个对话一块板：另一段对话写自己那份，互不覆盖', async () => {
  const other = await draft.execute(
    { title: '另一份', parts: [{ id: 'q1', label: '块', shape: 'box', dims: [10, 10, 10] }] },
    { agent: { id: 'sess-2' } },
  )
  assert.equal(other.ok, true)
  assert.equal(other.rev, 1, '新对话从 rev 1 开始，不接着别人的版本号')
  assert.ok(existsSync(path.join(home, 'draft', 'boards', 'sess-2', 'current.json')), '另一间房里有文件')

  const mine = JSON.parse(readFileSync(path.join(boardDir, 'current.json'), 'utf8'))
  assert.equal(mine.sessionId, 'sess-1', '我这块板的身份没被覆盖')
  assert.notEqual(mine.title, '另一份')

  const peekOther = await peek.execute({ rev: 0 }, { agent: { id: 'sess-1' } })
  assert.equal(peekOther.ok, true)
  assert.doesNotMatch(peekOther.digest, /另一份/, 'peek 只看自己这个会话的板')
})

test('listBoards 按更新时间倒序列出所有对话的草稿', async () => {
  const boards = await listBoards(path.join(home, 'draft'))
  // sess-tree-root / sess-adopt-root 是前面用例里那两棵子代理树的板：
  // 子代理画的都算在宿主那一块上。
  // sess-adopt-child-b 是「宿主板上已经有东西」的那块孤儿板——按设计原地不动。
  assert.deepEqual(
    boards.map((entry) => entry.key).sort(),
    ['sess-1', 'sess-2', 'sess-adopt-child-b', 'sess-adopt-root', 'sess-file', 'sess-tree-root'],
    '每段对话一份',
  )
  assert.ok(!boards.some((entry) => entry.key === 'sess-adopt-child-a'), '并走的孤儿板不该再出现')
  assert.ok(
    boards.some((entry) => entry.key === 'sess-adopt-child-b'),
    '宿主板上已有内容时，孤儿板原地不动（宁可不搬，也不能混零件）',
  )
  const mine = boards.find((entry) => entry.key === 'sess-1')
  assert.ok(mine.count >= 2)
  assert.ok(mine.rev >= 1)
  assert.ok(mine.updatedAt, '摘要里带时间')

  // 归属信息要跟着走，右栏才标得出「谁画的」。
  const tree = boards.find((entry) => entry.key === 'sess-tree-root')
  assert.ok(Array.isArray(tree.contributors))
  assert.deepEqual(tree.contributors.map((entry) => entry.name).sort(), ['reviewer', 'reviewer/checker'])
  assert.deepEqual(mine.contributors, [], '主代理自己画的板没有作者')
})

test('旧布局迁移：根下 current.json 搬进 boards/<会话键>/', async () => {
  const legacy = mkdtempSync(path.join(tmpdir(), 'draft-legacy-'))
  mkdirSync(path.join(legacy, 'history'), { recursive: true })
  writeFileSync(
    path.join(legacy, 'current.json'),
    JSON.stringify(
      {
        schema: 'draft-board/1',
        rev: 3,
        title: '旧板',
        parts: [{ id: 'a', label: '块', shape: 'box', dims: [10, 10, 10], at: [0, 0, 0], color: 'gray', confidence: 0.5 }],
        links: [],
        sessionId: 'sess-old',
      },
      null,
      2,
    ),
  )
  const dir = await adoptLegacyBoard(legacy)
  assert.equal(dir, boardDirFor(legacy, 'sess-old'), '搬到它的会话那间房')
  assert.ok(existsSync(path.join(dir, 'current.json')))
  assert.ok(existsSync(path.join(dir, 'history')))
  assert.ok(!existsSync(path.join(legacy, 'current.json')), '旧文件搬走')
  assert.equal(await adoptLegacyBoard(legacy), null, '搬完再调就是空操作')
  rmSync(legacy, { recursive: true, force: true })
})

test('cleanup', () => {
  rmSync(home, { recursive: true, force: true })
  if (workspace) rmSync(workspace, { recursive: true, force: true })
})
}

// ---- client 渲染冒烟 -------------------------------------
// 客户端半边的组件从来不跑测试，一个写错的变量就能让整块面板变成空白（真踩过：预览里引用了
// 面板局部的 hiddenRoles）。这里用最简 React 桩把注册出来的组件真渲染一次，至少挡住这一类。
{
const clientSource = readFileSync(new URL('./client.js', import.meta.url), 'utf8')

function makeReactStub() {
  const noop = () => {}
  class Component {
    constructor(props) {
      this.props = props
      this.state = {}
    }
    setState() {}
  }
  return {
    Component,
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) {
      return { type, props: { ...(props || {}), children: children.length <= 1 ? children[0] : children } }
    },
    useState(initial) {
      return [typeof initial === 'function' ? initial() : initial, noop]
    },
    useReducer(reducer, initial) {
      return [initial, noop]
    },
    useMemo(run) {
      return run()
    },
    useCallback(fn) {
      return fn
    },
    useRef(value) {
      return { current: value }
    },
    // 面板靠 useEffect 起身拉状态：桩里必须真跑一遍，否则这个用例等于没测。
    useEffect(run) {
      if (typeof run === 'function') run()
    },
    useLayoutEffect() {},
    useSyncExternalStore(subscribe, getSnapshot) {
      return getSnapshot()
    },
    memo(component) {
      return component
    },
    forwardRef(render) {
      return render
    },
    createPortal(node) {
      return node
    },
  }
}

/** 顶一层：函数组件直接调用，类组件 new 出来 render，普通元素原样记下来。 */
function mount(node) {
  if (node === null || node === undefined || typeof node !== 'object') return node
  if (Array.isArray(node)) return node.map((item) => mount(item))
  if (typeof node.type === 'function') {
    const proto = node.type.prototype
    if (proto && typeof proto.render === 'function') {
      const instance = new node.type(node.props)
      instance.props = node.props
      instance.state = instance.state || {}
      return mount(instance.render())
    }
    return mount(node.type(node.props))
  }
  return { type: node.type, props: { ...node.props, children: mount(node.props.children) } }
}

function flatten(node, out = []) {
  if (!node) return out
  if (Array.isArray(node)) {
    for (const item of node) flatten(item, out)
    return out
  }
  if (typeof node !== 'object') return out
  out.push(node)
  flatten(node.props && node.props.children, out)
  return out
}

function classesOf(tree) {
  return flatten(tree)
    .map((element) => (element.props && element.props.className) || '')
    .filter(Boolean)
}

function textsOf(tree) {
  return flatten(tree)
    .filter((element) => typeof element.props?.children === 'string')
    .map((element) => element.props.children)
    .join(' ')
}

const memory = new Map()
const fakeWindow = {
  localStorage: {
    getItem(key) {
      return memory.has(key) ? memory.get(key) : null
    },
    setItem(key, value) {
      memory.set(key, String(value))
    },
    removeItem(key) {
      memory.delete(key)
    },
  },
  devicePixelRatio: 1,
  getComputedStyle() {
    return { backgroundColor: 'rgb(247, 248, 250)' }
  },
  requestAnimationFrame() {
    return 1
  },
  cancelAnimationFrame() {},
}
fakeWindow.__ModuleLoader__ = {
  load(definition) {
    fakeWindow.definition = definition
  },
}

const sandbox = {
  window: fakeWindow,
  console,
  TextDecoder,
  TextEncoder,
  Uint8Array,
  ArrayBuffer,
  atob,
  btoa,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  // 面板自己会 fetch 状态、订阅 SSE；测试按需喂它，不用真起服务。
  fetch: async () => {
    throw new Error('test fetch not armed')
  },
  __sources: [],
  EventSource: class {
    constructor(url) {
      this.url = url
      this.listeners = new Map()
      sandbox.__sources.push(this)
    }
    addEventListener(type, listener) {
      this.listeners.set(type, listener)
    }
    close() {}
  },
}
vm.createContext(sandbox)
vm.runInContext(clientSource, sandbox, { filename: 'client.js' })

const definition = fakeWindow.definition
const react = makeReactStub()
const exported = definition.factory((name) => {
  if (name === 'react') return react
  throw new Error(`意外的 require：${name}`)
})

const registrations = new Map()
const previews = []
const tabTypes = []
const ctx = {
  effect(callback) {
    const result = callback()
    return typeof result === 'function' ? result : () => {}
  },
  get(name) {
    if (name === 'sidebarRightTabs') {
      return {
        register(spec) {
          tabTypes.push(spec)
          return () => {}
        },
      }
    }
    if (name === 'sidebarRight') return { openTab() {} }
    if (name === 'documentPreviews') {
      return {
        register(spec) {
          previews.push(spec)
          return () => {}
        },
      }
    }
    return undefined
  },
  slots: {
    inject(name, callback) {
      callback()
      return () => {}
    },
    register(spec, component) {
      registrations.set(`${spec.name}|${spec.key === undefined ? spec.id : spec.key}`, component)
      return () => {}
    },
  },
}

const smallBoard = {
  format: 'dsh-draft/1',
  rev: 3,
  title: '冒烟板',
  parts: [{ id: 'p1', label: '块', shape: 'box', dims: [40, 30, 20], at: [0, 10, 0], color: 'blue', confidence: 0.6 }],
  links: [],
}
const boardJson = JSON.stringify(smallBoard)
const boardBytes = new Uint8Array(new TextEncoder().encode(boardJson))
const boardBase64 = Buffer.from(boardJson, 'utf8').toString('base64')

test('client 半边能在简化的 React 上装配起来并登记两个座位', () => {
  assert.equal(definition.id, '@local/dsh-freecad-draft')
  assert.doesNotThrow(() => exported.apply(ctx))
  assert.equal(tabTypes.length, 1, '右栏标签类型')
  assert.equal(tabTypes[0].title(), 'freecad 草稿')
  assert.equal(previews.length, 1, '文档预览登记')
  assert.equal(Array.from(previews[0].extensions).join(','), '.draftboard')
})

test('文件预览正文三种 content 形态都渲染得出来（含 base64）', () => {
  const Preview = registrations.get('sidebar.right.tab.document|@local/dsh-freecad-draft/board')
  assert.ok(Preview, '预览正文登记到了 sidebar.right.tab.document')

  const shapes = [
    ['bytes/Uint8Array', { kind: 'bytes', data: boardBytes }],
    ['bytes/base64', { kind: 'bytes', data: boardBase64 }],
    ['text', { kind: 'text', text: boardJson }],
    ['text-pages', { kind: 'text', pages: [{ offset: 1, text: boardJson }] }],
  ]
  for (const [name, content] of shapes) {
    const tree = mount(react.createElement(Preview, { content }))
    const classes = classesOf(tree)
    assert.ok(classes.includes('draftb-filebar'), `${name}：要画出文件条`)
    assert.match(textsOf(tree), /冒烟板/, `${name}：标题要出来`)
    assert.ok(!classes.includes('draftb-err'), `${name}：不该落到错误框`)
  }
})

test('右栏标签正文渲染得出来，空内容也不会抛', () => {
  const Panel = registrations.get('sidebar.right.pane.tab|@local/dsh-freecad-draft/board-tab')
  assert.ok(Panel, '标签正文登记到了 sidebar.right.pane.tab')
  const tree = mount(
    react.createElement(Panel, { useTabInfo: () => ({ tab: { actions: { close() {} } } }) }),
  )
  assert.ok(classesOf(tree).includes('draftb-head'), '标签页要画出头部')
})

test('右栏下拉框标出子代理的署名：谁的草稿一眼分得清', async () => {
  const Panel = registrations.get('sidebar.right.pane.tab|@local/dsh-freecad-draft/board-tab')
  assert.ok(Panel)

  // 顶一层真 fetch：让面板拿回两块板，其中一块是子代理画的。
  const state = {
    ok: true,
    rev: 4,
    board: 'sess-tree-root',
    title: '协作板',
    view: 'iso',
    level: 1,
    count: 3,
    average: 0.5,
    parts: [],
    links: [],
    revs: [],
    digest: 'DRAFT「协作板」 rev 4',
    boards: [
      {
        key: 'sess-tree-root',
        sessionId: 'sess-tree-root',
        title: '协作板',
        rev: 4,
        count: 3,
        conversation: '四瓣机设计',
        updatedAt: new Date().toISOString(),
        contributors: [
          { sessionId: 'sess-child-a', name: 'reviewer' },
          { sessionId: 'sess-child-b', name: 'reviewer/checker' },
        ],
      },
      {
        key: 'sess-other',
        sessionId: 'sess-other',
        title: '另一块',
        rev: 2,
        count: 5,
        conversation: '另一段对话',
        updatedAt: new Date().toISOString(),
        contributors: [],
      },
    ],
  }
  const realFetch = sandbox.fetch
  sandbox.fetch = async () => {
    sandbox.__fetched = true
    return { ok: true, json: async () => state }
  }
  try {
    // store 是模块级的，前面那些用例已经把它「启动」过了；这里走 SSE 那条路重新拉一次，
    // 顺便验证面板确实是靠 SSE 的 rev 事件刷新的。
    for (const source of sandbox.__sources) {
      const listener = source.listeners.get('rev')
      if (listener) listener({})
    }
    for (let attempt = 0; attempt < 100; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 10))
      if (sandbox.__fetched) break
    }
    assert.ok(sandbox.__fetched, 'SSE 的 rev 事件应当触发一次 state 拉取')
    // 再等一拍让 publish 落地。
    await new Promise((resolve) => setTimeout(resolve, 20))

    const tree = mount(
      react.createElement(Panel, { useTabInfo: () => ({ tab: { actions: { close() {} } } }) }),
    )
    const text = textsOf(tree)
    assert.match(text, /四瓣机设计/, '对话名要出现在下拉框里')
    assert.match(text, /子代理 reviewer、reviewer\/checker/, '要标出是谁画进去的')
    assert.match(text, /另一段对话/, '别的对话也列着')
    assert.doesNotMatch(text, /另一段对话 · 子代理/, '自己画的板不该带子代理署名')
  } finally {
    sandbox.fetch = realFetch
    sandbox.__fetched = false
  }
})

test('预览遇到坏文件时给一行字，而不是整块空白', () => {
  const Preview = registrations.get('sidebar.right.tab.document|@local/dsh-freecad-draft/board')
  const tree = mount(react.createElement(Preview, { content: { kind: 'bytes', data: new Uint8Array([1, 2, 3, 4]) } }))
  const classes = classesOf(tree)
  assert.ok(classes.includes('draftb-err'), '读不懂的文件要显示错误框')
})
}

// ---- worker ---------------------------------------------
{
const code = readFileSync(new URL('./worker.js', import.meta.url), 'utf8')

function makeContext(log) {
  const ctx = {
    canvas: { width: 0, height: 0 },
    globalAlpha: 1,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineJoin: 'miter',
    lineCap: 'butt',
    setTransform: (...args) => log.push(['setTransform', ...args]),
    clearRect: (...args) => log.push(['clearRect', ...args]),
    fillRect: (...args) => log.push(['fillRect', ...args]),
    beginPath: () => log.push(['beginPath']),
    moveTo: (...args) => log.push(['moveTo', ...args]),
    lineTo: (...args) => log.push(['lineTo', ...args]),
    closePath: () => log.push(['closePath']),
    fill: (...args) => log.push(['fill', ...args]),
    stroke: () => log.push(['stroke']),
  }
  return ctx
}

function bootWorker() {
  const log = []
  const outbox = []
  const base = makeContext(log)
  const hover = makeContext(log)
  const self = {
    onmessage: null,
    postMessage: (message) => outbox.push(message),
  }
  const sandbox = vm.createContext({ self, setTimeout, console })
  vm.runInContext(code, sandbox, { filename: 'worker.js' })
  const send = (message) => {
    self.onmessage({ data: message })
  }
  return { send, outbox, log, base, hover }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 10))

const BOARD = {
  title: '测试板',
  view: 'iso',
  parts: [
    { id: 'a', shape: 'box', dims: [40, 30, 20], color: '钢蓝', confidence: 0.7 },
    { id: 'b', shape: 'cylinder', dims: [20, 20, 40], at: [30, 0, 12], color: '铸铁', confidence: 0.5 },
  ],
}

test('worker 能被加载并回报 boot-ok', () => {
  const worker = bootWorker()
  assert.equal(worker.outbox.length, 1)
  assert.equal(worker.outbox[0].type, 'boot-ok')
})

test('boot 之后画出一块板：有底色、有面、有线条', async () => {
  const worker = bootWorker()
  worker.send({
    type: 'boot',
    base: { getContext: () => worker.base },
    hover: { getContext: () => worker.hover },
    width: 420,
    height: 320,
    dpr: 2,
    camera: { yaw: 35, pitch: 24 },
    zoom: 1,
    board: BOARD,
  })
  await flush()
  const kinds = new Set(worker.log.map((entry) => entry[0]))
  assert.ok(kinds.has('fillRect'), '应该铺了背景')
  assert.ok(kinds.has('fill'), '应该有填充面')
  assert.ok(kinds.has('stroke'), '应该有特征边')
  assert.ok(worker.base.canvas.width >= 800, '设备像素宽要按 dpr 放大')
  assert.ok(worker.outbox.some((message) => message.type === 'ready'))
})

test('view 消息换视角后重画，且不重建几何', async () => {
  const worker = bootWorker()
  worker.send({
    type: 'boot',
    base: { getContext: () => worker.base },
    hover: { getContext: () => worker.hover },
    width: 400,
    height: 300,
    dpr: 1,
    camera: { yaw: 35, pitch: 24 },
    zoom: 1,
    board: BOARD,
  })
  await flush()
  const first = worker.log.length
  worker.send({ type: 'view', camera: { yaw: 120, pitch: 40 }, zoom: 1.4, quality: 'motion' })
  await flush()
  assert.ok(worker.log.length > first, '换视角应该再画一遍')
})

test('probe 命中零件后回报 hover，再 probe 空白处回报 -1', async () => {
  const worker = bootWorker()
  worker.send({
    type: 'boot',
    base: { getContext: () => worker.base },
    hover: { getContext: () => worker.hover },
    width: 400,
    height: 300,
    dpr: 1,
    camera: { yaw: 35, pitch: 24 },
    zoom: 1,
    board: BOARD,
  })
  await flush()
  worker.send({ type: 'probe', x: 200, y: 150 })
  await flush()
  const hit = worker.outbox.filter((message) => message.type === 'hover').pop()
  assert.ok(hit, 'probe 要有回报')
  assert.ok(hit.part >= 0, `中心应该压在零件上，实际 ${hit.part}`)
  worker.send({ type: 'probe', x: 2, y: 2 })
  await flush()
  const miss = worker.outbox.filter((message) => message.type === 'hover').pop()
  assert.equal(miss.part, -1)
})

test('leave 清掉悬停层', async () => {
  const worker = bootWorker()
  worker.send({
    type: 'boot',
    base: { getContext: () => worker.base },
    hover: { getContext: () => worker.hover },
    width: 400,
    height: 300,
    dpr: 1,
    camera: { yaw: 35, pitch: 24 },
    zoom: 1,
    board: BOARD,
  })
  await flush()
  worker.send({ type: 'probe', x: 200, y: 150 })
  await flush()
  const before = worker.log.filter((entry) => entry[0] === 'clearRect').length
  worker.send({ type: 'leave' })
  await flush()
  const after = worker.log.filter((entry) => entry[0] === 'clearRect').length
  assert.ok(after > before, 'leave 要把悬停层清掉')
  assert.equal(worker.outbox.filter((message) => message.type === 'hover').pop().part, -1)
})
}

# dsh-freecad 草稿

一句话描述零件，它真的长成那个样子：写「齿轮」就长齿、写「斜齿轮」就扭出螺旋面、写「带传动」两轮之间就出现带子、写「凸轮」就有了轮廓。
右栏实时预览，件数没有上限，一版一版往细里做；每版写出一个 `.draftboard` 文件，对话末尾点开就是同一块可转可缩的草稿。

一个独立的 DSH 插件包，只在一个预设里生效：**freecad 草稿**。别的会话工具面完全不变。

顶层只有三样：`package.json`、`README.md`、`src/`。

## 四个工具

| 工具 | 干什么 |
|---|---|
| `draft` | 摆零件 / 改零件：`shape` + `dims` + `color` + `confidence` + `role`，可带 `features`（孔 / 螺孔 / 凸台 / 槽）、`ports`、`insert`（镶套）、`place`（贴面落位）、`links`（传动副）、`params`（参数表）。带已有 id 就是增量改。 |
| `draft_peek` | 只读看一眼当前这版：摘要 + 预览图，不改版本号。给 `view`（iso/front/side/top 或 custom + yaw/pitch）换视角，给 `hide` / `show` 指定这张图上藏起哪几层。 |
| `draft_check` | 只读检查装得对不对：穿模、摆放角度、传动的两轴不平行、该贴的没贴住。逐条给原因和改法。 |
| `draft_mech` | 机构目录：怎么写直齿/斜齿/人字/锥齿轮、带、链、凸轮、槽轮、丝杠、轴承、轴套、螺孔……以及传动比公式。 |

零件分四层：`shell` 壳 / `fix` 固定机构 / `drive` 传动 / `act` 执行机构。画板底部按层分组，点一下就能隐藏某一层。

一个对话一块板：右栏那行下拉框列出所有画过草稿的对话，挑一个就看那一块；默认跟着最新一版走，挑了之后钉住，点「跟随」回到最新。

多智能体协作时，子代理画的每一笔都落到**这棵子代理树的根会话**那块板上，摘要里
「作者：」标出是谁画的，下拉框里也会标「子代理 reviewer」——主代理 `draft_peek` 读得到
整队人的进度，用户右栏看到的也是同一块板。旧版「子代理各占一块板」留下的孤儿板会在下次
调用时并回宿主（宿主板上已有内容就不动，宁可不搬也不混零件）。

## 位置是算出来的，不是猜的

```js
// 立柱立在底板正中，轴承垫在立柱顶上——坐标一路推出来
{ id: 'base', shape: 'plate', dims: [120, 80, 10], at: [0, 0, 5] },
{ id: 'post', shape: 'cylinder', dims: [20, 40], place: { on: 'base/top' } },
{ id: 'brg',  shape: 'bearing',  dims: [52, 25, 15], place: { on: 'post/top' } },
```

`place.on` 写「宿主id/面」（top / bottom / left / right / front / back），两面的中心自动对齐，
朝向也自动转成互相贴住（自己给了 `rot` 就不转）。面内挪用 `place.at: [u, v]`，留缝用 `place.gap`。
「装进孔里」是 `insert`，「垫在面上」是 `place`——两件事，别混。

写的是**约束，不是坐标**：存盘里那个 `at` 只是这一版算出来的结果，下一版会按约束重算。
所以宿主挪了、转了、加厚了，贴在它上面的件自己跟过去；中间件加厚，上面整串一起抬。
镶套的长度也是算的——宿主改薄，轴不会还留着一根长钉。

## 转速与转向

传动比不只写在摘要里。给主动件写一个 `spin`，全链的转速和转向就都是算出来的：

```js
params: { m: 3, z1: 20, z2: 60 },
parts: [
  { id: 'motor', shape: 'gear', teeth: 'z1', dims: ['m*z1', 14], spin: 1440 },
  { id: 'big',   shape: 'gear', teeth: 'z2', dims: ['m*z2', 14] },
],
links: [{ a: 'motor', b: 'big', kind: 'mesh' }],
```

摘要里就多一行「转速：电机齿轮 1440rpm → 大齿轮 480rpm 反」。改 `spin`、改齿数、挪主动件，
下一版整条链重算——和位置一样，转速也是约束不是快照。

| 传动副 | 从动件转速 | 转向 |
|---|---|---|
| 啮合（外） | `n·z₁/z₂` | 反向 |
| 啮合（内） | `n·z₁/z₂` | 同向 |
| 开口带 | `n·d₁/d₂` | 同向 |
| 交叉带 | `n·d₁/d₂` | **反向** |
| 链 | `n·z₁/z₂` | 同向 |
| 蜗杆 | `n·头数/z₂` | `hand:"left"` 换向 |
| 齿条 | 不转，`v = πdn/60` mm/s | — |

一个件被两条路带动、算出来的转速不一样，检查会报「传动对不上」——那多半是齿数配错了，
或者同一对零件被声明了两次不同关系。串联本身不会误报。

## 尺寸可以参数化

```js
params: { m: 2, z1: 20, z2: 40, d1: 'm*z1' },
parts: [
  { id: 'g1', shape: 'gear', teeth: 'z1', dims: ['d1', 16] },
  { id: 'g2', shape: 'gear', teeth: 'z2', dims: ['m*z2', 16], at: ['(m*(z1+z2))/2', 0, 0] },
]
```

改一个 `m`，两个齿轮的直径和中心距一起变。算式只认数字、参数名、`+ - * /` 和括号，
**用递归下降解析，不碰 `eval`**（输入来自模型，能执行代码的工具等于一条 shell）。
上一版记着「这里原本是算式」，所以隔一版改 `params` 仍然生效。

齿轮也可以只写 `module` + `teeth`，分度圆直径 `d = m·z` 自己算。

## 固定点位（螺丝孔示意）

```js
{ id: 'base', shape: 'plate', dims: [180, 60, 10],
  features: [
    { kind: 'tap', spec: 'M6', at: [-70, 0] },                       // 底孔 = 公称 − 粗牙螺距 = 5
    { kind: 'tap', spec: 'M6', at: [0, 0], counter: 14, counterDepth: 4 }, // 带埋头沉孔
    { kind: 'tap', dia: 8, at: [70, 0] },                            // 直接给底孔
  ] }
```

`spec` 认 M3–M24 并按粗牙螺距算底孔；孔壁画一圈示意螺纹，有 `counter` 就多一级台阶。
每个螺孔都会变成可对接的端口。

## 检查

摘要里固定有一行「检查：」——穿模、角度、轴不平行、没贴住，有问题时还会直接给出前两条原因。
要逐条看就调 `draft_check`（只读）：

- **穿模**：两个没声明关系的零件包围盒穿在一起（OBB 分离轴，转 45° 也不会误报）。镶套、传动副、显式接头不算。
- **角度**：轴类零件的轴不是 0/90 的整倍数。有意斜放的加 `oblique: true` 就不再提。
- **轴不平行**：带 / 链 / 啮合要求两轴平行，差几度都报；锥齿和蜗杆本来就是交错轴，不按这条要求。
- **没贴住**：声明了 `place` / `insert`，几何上却没对上。
- **传动对不上**：同一件被两条传动链算出不同转速（过约束），或齿条被两条路给出不同速度。

## 装上

```
dsh plugin install link:C:\Users\mota\Desktop\工程自动化\插件\dsh-freecad草稿
```

装好后启用 `@local/dsh-freecad-draft`，预设「freecad 草稿」就有了四个工具和右栏预览。
数据落在 `$DSH_HOME/draft/boards/<会话>/`（`current.json`、`history/`、`render/`、`digest.md`），
根目录下旧的单板布局会在启动时自动搬进它自己的会话文件夹。

## src/ 里是什么

```
index.js            Host 半边：HTTP 路由（state / events / worker.js / board / image）+ 文件监视 + SSE
tools.js            四个工具的 schema 与行为（只在预设作用域注册）
core.js             内核：几何（形状 / 投影 / 装配 / 落位 / 检查）+ 渲染（投影到画布）。三处共用的唯一真源
host.js             Host 侧：PNG 光栅化 + 落盘 + 摘要
client.js           ← build.mjs 生成：浏览器半边（右栏标签页 + 预览）
worker.js           ← build.mjs 生成：渲染 Worker（投影 + 绘制 + 命中测试）
build.mjs           把 core.js 注入 client.js、拼出 worker.js
test.mjs            全部测试：node --test src/test.mjs
cordis.patch.yml    两行：全局画板行 + 预设行
icon.svg · locale/  插件列表里的图标、名字和一句话介绍
```

## 渲染

投影和绘制跑在 Web Worker 里，主线程只发消息、不碰像素：

- 屏幕像素级剔除：小于 `minArea` 的面、短于 `minEdge` 的线不投影不建路径；拖动时用粗档，松手补一帧全细节。
- 悬停走独立叠加层，底板缓存命中就直接跳过重绘。
- 命中测试是解析式的（点在多边形内 / 点到线段距离），不依赖 `Path2D`。
- Worker 起不来（CSP、老浏览器）会自动退回主线程，行为一致，不会白屏。

## 开发

```sh
node src/build.mjs           # 改了 src/core.js 之后必须跑：重写 client.js 与 worker.js
node src/build.mjs --check   # 只校验，不一致退出码 1
node --test src/test.mjs     # 147 个测试
```

`src/client.js` 和 `src/worker.js` 是产物，不要手改——手改会在下次 `build.mjs` 时被覆盖。

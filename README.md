# dsh-freecad 草稿

一句话描述零件，它真的长成那个样子：写「齿轮」就长齿、写「带传动」两轮之间就出现带子、写「凸轮」就有了轮廓。
右栏实时预览，件数没有上限，一版一版往细里做；每版写出一个 `.draftboard` 文件，对话末尾点开就是同一块可转可缩的草稿。

一个独立的 DSH 插件包，只在一个预设里生效：**freecad 草稿**。别的会话工具面完全不变。

顶层只有三样：`package.json`、`README.md`、`src/`。

## 三个工具

| 工具 | 干什么 |
|---|---|
| `draft` | 摆零件 / 改零件：`shape` + `dims` + `color` + `confidence` + `role`，可带 `features`（孔 / 凸台 / 槽）、`ports`、`insert`（镶套）、`links`（传动副）。带已有 id 就是增量改。 |
| `draft_peek` | 只读看一眼当前这版：摘要 + 预览图，不改版本号。给 `view`（iso/front/side/top 或 custom + yaw/pitch）换视角，给 `hide` / `show` 指定这张图上藏起哪几层。 |
| `draft_mech` | 机构目录：怎么写齿轮、带、链、凸轮、槽轮、丝杠、轴承……以及传动比公式。 |

零件分四层：`shell` 壳 / `fix` 固定机构 / `drive` 传动 / `act` 执行机构。画板底部按层分组，点一下就能隐藏某一层。

一个对话一块板：右栏那行下拉框列出所有画过草稿的对话，挑一个就看那一块；默认跟着最新一版走，挑了之后钉住，点「跟随」回到最新。

多智能体协作时，子代理画的每一笔都落到**这棵子代理树的根会话**那块板上，摘要里
「作者：」标出是谁画的，下拉框里也会标「子代理 reviewer」——主代理 `draft_peek` 读得到
整队人的进度，用户右栏看到的也是同一块板。旧版「子代理各占一块板」留下的孤儿板会在下次
调用时并回宿主（宿主板上已有内容就不动，宁可不搬也不混零件）。

## 装上

```
dsh plugin install link:C:\Users\mota\Desktop\工程自动化\插件\dsh-freecad草稿
```

装好后启用 `@local/dsh-freecad-draft`，预设「freecad 草稿」就有了三个工具和右栏预览。
数据落在 `$DSH_HOME/draft/boards/<会话>/`（`current.json`、`history/`、`render/`、`digest.md`），
根目录下旧的单板布局会在启动时自动搬进它自己的会话文件夹。

## src/ 里是什么

```
index.js            Host 半边：HTTP 路由（state / events / worker.js / board / image）+ 文件监视 + SSE
tools.js            三个工具的 schema 与行为（只在预设作用域注册）
core.js             内核：几何（形状 / 投影 / 装配）+ 渲染（投影到画布）。三处共用的唯一真源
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
node --test src/test.mjs     # 99 个测试
```

`src/client.js` 和 `src/worker.js` 是产物，不要手改——手改会在下次 `build.mjs` 时被覆盖。

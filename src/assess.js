/**
 * 自评：这一版板子走到哪一步了、卡在哪、下一步该做什么。
 *
 * 为什么要有这个东西：`draft` 的摘要本来就有「检查：」「未接：」这些行，但那些是**统计**。
 * 统计回答不了「我该先干哪件事」——一块 164 件的板子上，断链 4 条、缺孔 24 个、
 * 未接端口 168 个同时摆在面前，模型很容易去补最不重要的那一类，或者干脆从头再画一遍。
 *
 * 这里把「目标清单里那七步」做成一台状态机：
 *   设想构型 → 摆放约束 → 连接检查 → 分步细化 → 严格检查 → 现实化 → 仿真自查
 * 每一步有明确的**进入条件**和**离开条件**，当前该做哪一步由板上真实数据算出来，
 * 不是让模型自己猜。走完一步，返回值里那一行「下一步」就自动变成下一件事。
 *
 * 关键设计：**只给一件事**。列三条并列建议等于没建议。
 */
import {
  inspectBoard,
  linkReport,
  massOf,
  mechsOf,
  roleCounts,
  ROLES,
  ROLE_KEYS,
  simulate,
  spinsOf,
  SPIN_SHAPES,
} from './core.js'

/** 七步。order 同时也是优先级：数字小的先做。 */
export const STAGES = [
  {
    key: 'shape',
    label: '设想构型',
    ask: '先把东西摆出来：3–8 件、shape + dims + role，别急着加孔和接头',
  },
  {
    key: 'place',
    label: '摆放约束',
    ask: '把该贴的贴住、该套的套上、该拧进孔的拧进去：面贴面用 place:{on:"宿主/面"}，'
      + '轮子装轴上用 mount:{on:"轴id"}，螺钉/销装进孔用 place:{on:"宿主/孔id"}——都别用 at 手算坐标',
  },
  {
    key: 'connect',
    label: '连接检查',
    ask: '把该连的连上：links 写传动副，insert 写镶套',
  },
  {
    key: 'refine',
    label: '分步细化',
    ask: '给回转件补内孔、给机架补螺孔（features）',
  },
  {
    key: 'strict',
    label: '严格检查',
    ask: '把 error 清到 0：穿模、轴不平行、没贴住',
  },
  {
    key: 'realize',
    label: '现实化',
    ask: '补紧固件与结构件：bolt / nut / washer / yoke / bracket，尺寸按标准给',
  },
  {
    key: 'verify',
    label: '仿真自查',
    ask: '核一遍：动力源带起来的件数、有没有断链、转速落不落在合理区间',
  },
]

const STAGE_INDEX = new Map(STAGES.map((stage, index) => [stage.key, index]))

/**
 * 找出这块板的**基准件**：那件「托着别人、自己没人托」的东西。
 *
 * 判据完全用几何，不看名字——名字是用户随口起的（「底板」「机架」「箱体」
 * 「左侧板」都有），而零件在空间里的关系是板上真实的。
 *
 * 做法：
 *   1. 逐件算轴对齐包围盒（at ± extent/2）
 *   2. 在 X/Y 两轴上，找出「投影盖住最多别的件」的那一件——板子、机架总是最宽的那个
 *   3. 同时它得是**最矮的一批**（底面最低），否则一块薄隔板也会因为盖住别人而当选
 *
 * 找不到（比如所有件都是孤立的点）就返回 null，调用方按原来的逻辑走。
 */
function groundOf(parts) {
  if (!Array.isArray(parts) || parts.length < 2) return null
  const boxes = parts.map((part) => {
    const at = Array.isArray(part.at) ? part.at : [0, 0, 0]
    const ext = Array.isArray(part.extent) ? part.extent : [0, 0, 0]
    return {
      part,
      min: [at[0] - ext[0] / 2, at[1] - ext[1] / 2, at[2] - ext[2] / 2],
      max: [at[0] + ext[0] / 2, at[1] + ext[1] / 2, at[2] + ext[2] / 2],
    }
  })
  // 最低的那一层的底：只有落在这个高度附近的件才可能是地基
  const lowest = Math.min(...boxes.map((box) => box.min[2]))
  const spread = Math.max(...boxes.map((box) => box.max[2])) - lowest
  const floorTol = Math.max(2, spread * 0.25)
  let best = null
  for (const box of boxes) {
    // 地基通常在最低处；浮在半空的薄板不算。
    if (box.min[2] > lowest + floorTol) continue
    // 它在水平面上盖住了几件？
    let covered = 0
    for (const other of boxes) {
      if (other === box) continue
      const ox = Math.min(box.max[0], other.max[0]) - Math.max(box.min[0], other.min[0])
      const oy = Math.min(box.max[1], other.max[1]) - Math.max(box.min[1], other.min[1])
      if (ox > 0 && oy > 0) covered += 1
    }
    if (covered === 0) continue
    if (!best || covered > best.covered) best = { part: box.part, covered }
  }
  return best ? best.part : null
}

/**
 * 算当前该停在哪一步。
 *
 * 判断顺序刻意如此：**先看有没有东西**，再看装没装上，最后才看细不细。
 * 反过来（先看细节）会让空板子报「该补螺孔」——那是最没用的一句提示。
 */
export function stageOf(board, report, sim) {
  const parts = Array.isArray(board && board.parts) ? board.parts : []
  if (parts.length === 0) return STAGES[0]

  const counts = report.counts
  const hardErrors = counts.clash + counts.axis + counts.fit + counts.drive + counts.mesh
  const mechs = mechsOf(board).length
  const seeds = spinsOf(board).seeds.length
  const spinning = parts.filter((part) => SPIN_SHAPES.includes(part.shape)).length

  // 传动链的问题优先于「件数还不够」。
  // 早先这里先判 `parts.length < 3`，于是一块「两个齿轮、关系全错」的板子被报成
  // 「先把东西摆出来」——它已经摆出来了，真正的问题是那对齿轮没接上。
  // 件数少只说明板子小，不说明它停在第一步。
  if (spinning >= 2) {
    if (mechs === 0) return STAGES[2]
    // 传动副画了、动力源没写：整条链推不出转速，动画也是静的。
    // 这一条要排在「细化」前面——补再多内孔，板子照样不会转。
    if (seeds === 0) return STAGES[2]
  }

  // 「缺内孔」排在件数闸门之前：它是**具体到某一件**的可执行动作，
  // 跟板子大小无关。早先 2 件的「轴套在轮里却没孔」被报成「先把东西摆出来」，
  // 等于把唯一一条真问题盖掉了。
  //
  // 注意它**保持**在「严格检查」之前，这个顺序是有意的、不要为了让某一行字通顺去改：
  // 七步是一条流水线，进度条说「走到第 4 步」就得真的是前 3 步都做完的样子。
  // 一度试过「有 clash 就跳过细化直接进严格检查」，结果是真板子上
  // 48 处缺内孔还在、进度条却报 5/7 —— 那是在**虚报进度**，比说错一句话更糟。
  // 「怎么让 headline 和下一步一致」是 headline 那一行的责任（见下面按 stage 排序的兜底），
  // 不是靠改流水线来凑。
  if ((counts.bore || 0) > 0) return STAGES[3]

  // 空着的螺孔同理：它已经是「这颗孔该拧什么尺寸的螺钉」这么具体的事了，
  // 跟板子上有 1 件还是 100 件无关。
  if ((counts.fasten || 0) > 0) return STAGES[5]

  // 摆形状：件数太少，或者全都是没关系的自由件（第一版）
  if (parts.length < 3) return STAGES[0]

  // 摆放约束：一半以上的件还是自由漂浮，谈不上装配。
  // mount 也算「声明了装在哪」——套装件以前根本没有对应的写法，只能手写 at，
  // 于是「把齿轮装在轴上」这件事在统计里跟「随便丢在空间里」是一样的，都被算成自由件。
  const loose = parts.filter((part) => !part.place && !part.insert && !part.mount && !part.placedOn).length
  const placed = parts.length - loose
  // ⚠ 门槛**只能是 3**，不能是 4。
  //
  // 以前写的是 `parts.length >= 4`，本意是「板子太小就别谈装配了」。可 3 件的板子
  // 一样能是一个完整的小机构，而且这条门槛是**跳过整步**用的——3 个互不相干、
  // 相距 20mm 的铁块，因此一路穿到「仿真自查 100%，这版可以导出」。
  // 没有孔、没有传动、没有 spin、没有任何相对关系，却报「可以导出」。
  //
  // 装配有没有做出来，跟件数没有关系，只跟「有没有声明过谁挨着谁」有关系。
  // 3 件是「设想构型」这一步自己要求的件数下限（见 STAGES[0].ask「3–8 件」），
  // 也是唯一该用的门槛：到这儿了却全悬着，就该退回去做摆放。
  if (placed / parts.length < 0.5 && counts.fitlike === 0) {
    return STAGES[1]
  }

  // 严格检查：还有 error
  if (hardErrors > 0) return STAGES[4]

  // 现实化：装得上但没紧固件，或者画了螺孔却一颗螺钉都没装
  const fasteners = parts.filter((part) => ['bolt', 'nut', 'washer'].includes(part.shape)).length
  const frames = parts.filter((part) => ['yoke', 'bracket'].includes(part.shape)).length
  if ((counts.fasten || 0) > 0) return STAGES[5]
  if (parts.length >= 8 && fasteners === 0) return STAGES[5]
  if (parts.length >= 12 && frames === 0 && fasteners === 0) return STAGES[5]

  // 仿真自查
  return STAGES[6]
}

/**
 * 一句话自评：进度、最该做的那件事、以及为什么。
 *
 * 返回 { stage, progress, headline, next, reasons }：
 *   stage     当前步（STAGES 里的一项）
 *   progress  0–1，七步里走到第几步
 *   headline  这一版的事实评价（「能转，但四个刀轮是悬空的」这种）
 *   next      下一步那**一件**事，能直接照着做
 *   reasons   支撑判断的几条依据（给模型看为什么，不给用户看）
 */
export function assess(board) {
  const parts = Array.isArray(board && board.parts) ? board.parts : []
  const report = inspectBoard(board)
  const counts = report.counts
  const sim = parts.length ? simulate(board, { duration: 2 }) : null
  const stage = stageOf(board, report, sim)
  const index = STAGE_INDEX.get(stage.key) ?? 0
  const seeds = () => spinsOf(board).seeds.length
  const briefOpen = (target) => (target === report ? linkReport(board).open : [])

  // ---- 事实评价 -----------------------------------------------------------
  const notes = []
  const spins = spinsOf(board)
  const mechs = mechsOf(board)
  const spinning = parts.filter((part) => SPIN_SHAPES.includes(part.shape))

  if (spins.seeds.length && spinning.length) {
    const still = sim ? sim.unreached.length : spinning.length
    if (still === 0) notes.push(`动力源能带动全部 ${spinning.length} 个回转件`)
    else notes.push(`动力源只带动了 ${spinning.length - still}/${spinning.length} 个回转件，${still} 个悬空`)
  } else if (mechs.length && spinning.length) {
    // 有传动副却没有动力源：这跟「没接传动链」是两件事，别混成一句。
    // 真实板子上常见的就是这种：带/链都画了，就是没人写 spin，于是转速一个都推不出来。
    notes.push(`传动副 ${mechs.length} 处已经画好，但没写动力源（spin）——转速推不出来`)
  } else if (spinning.length >= 2) {
    notes.push(`${spinning.length} 个回转件之间还没有传动副`)
  }
  if (counts.fitlike > 0) notes.push(`${counts.fitlike} 处重叠按配合处理`)

  // ---- 兜底：还是没话说的时候，说**这块板的实情**，别说「没什么可评的」----
  //
  // 以前这里是一句 `${parts.length} 件，暂时没有可评的东西`，于是出现这种自相矛盾的输出：
  //   「进度：■■■■■■□ 现实化（6/7）· 1 件，暂时没有可评的东西
  //    下一步：1 个螺丝孔还没装螺钉：plate/f0(M6)……」
  // 同一段文字里，一边说没什么可评的，一边把下一步说得清清楚楚。
  // 「可评的东西」从来就不缺，缺的是这一行没去取。它比「下一步」还早生成，
  // 却什么也不说 —— 用户读到的第一句就是「这板子没什么好看」。
  //
  // 现在按**当前 stage**排序，而不是按严重程度：
  // 进度条说走到第几步，第一句就该说那一步的事。headline 和 next 描述同一件事，
  // 读者才不会觉得「开头说 A、下面说 B」。
  //   严格检查 → 报最多的那类 error
  //   分步细化 → 报缺内孔（哪怕同时有穿模：那说明还没轮到修穿模）
  //   现实化   → 报空螺孔 / 缺紧固件
  //   其余     → 报构成：几件、都是些什么、走到哪一步
  if (!notes.length) {
    const rank = report.issues
      .filter((issue) => issue.level === 'error')
      .reduce((acc, issue) => {
        acc[issue.code] = (acc[issue.code] || 0) + 1
        return acc
      }, {})
    const worst = Object.entries(rank).sort((a, b) => b[1] - a[1])[0]
    const JOB = { clash: '穿模', axis: '轴不平行', fit: '没贴住', drive: '传动链断开', mesh: '传动对不上', tilt: '摆放角度不正' }
    if (stage.key === 'strict' && worst) {
      notes.push(`${JOB[worst[0]] || worst[0]} ${worst[1]} 处要修`)
    } else if (stage.key === 'refine' && (counts.bore || 0) > 0) {
      notes.push(`${counts.bore} 处轮子套在轴上却没内孔`)
    } else if (stage.key === 'realize' && (counts.fasten || 0) > 0) {
      notes.push(`${counts.fasten} 处螺孔还空着（没拧螺钉）`)
    } else {
      const roles = roleCounts(parts)
      const pieces = []
      for (const key of ROLE_KEYS) {
        const count = roles[key] || 0
        if (count > 0) pieces.push(`${ROLES[key].label || key}${count}`)
      }
      const tally = pieces.length ? `（${pieces.join(' ')}）` : ''
      // 结构件与紧固件单独点一句：它们决定「这装不装得起来」，而件数统计里不显眼。
      const fasteners = parts.filter((part) => ['bolt', 'nut', 'washer'].includes(part.shape)).length
      const frames = parts.filter((part) => ['yoke', 'bracket'].includes(part.shape)).length
      const hardware = []
      if (fasteners) hardware.push(`紧固件${fasteners}`)
      if (frames) hardware.push(`结构件${frames}`)
      const extra = hardware.length ? `，${hardware.join(' ')}` : ''
      notes.push(`${parts.length} 件${tally}${extra}，走到「${stage.label}」这一步`)
    }
  }

  // ---- 关于材料 -----------------------------------------------------------
  //
  // 材料信息**只放在摘要的「材料：」那一行**，这里不再复述。
  // 第一版两处都写，于是同一段输出里连着出现两次「9 件按件名推断」，
  // 而且两处的措辞还不一样——读者会以为是两件事。
  //
  // 这里只在**一件都没写材料**的时候补一句，因为那是一个该被推动的动作
  // （补 material），而不只是一条读数；摘要那一行只描述状态，不催人。
  if (!parts.some((part) => part.material) && parts.length >= 3) {
    notes.push(`${parts.length} 件都没写材料，估重按钢算是假数`)
  }

  // ---- 该做的那一件事 -----------------------------------------------------
  const reasons = []
  let next = stage.ask

  if (stage.key === 'refine' && counts.bore > 0) {
    // 把「缺内孔」变成一句能直接执行的话：哪件、装在哪根轴上、该开多大孔
    const issues = report.issues.filter((issue) => issue.code === 'bore')
    const first = issues[0]
    if (first) {
      next = `给 ${first.parts[0]} 开内孔：${first.hint}（这类共 ${issues.length} 处）`
      reasons.push(`缺内孔 ${counts.bore} 处；这些是「轮子套在轴上却没孔」，不是撞了`)
      for (const issue of issues.slice(1, 4)) reasons.push(` · ${issue.message}`)
    }
  } else if (stage.key === 'strict') {
    const errors = report.issues.filter((issue) => issue.level === 'error')
    const first = errors[0]
    // 重复的搭接先一句话声明掉，再逐条修剩下的。
    //
    // 真板子上 121 处 error 里 32 处是 9 族「肋板焊在门架上」这种重复的焊接关系，
    // 一条 batch 就能消掉一族；以前「下一步」只报最深的那一条，模型就一处一处地写，
    // 写了 16 条 links 还没碰到剩下的 89 处真干涉。
    const suggestions = (report.families || []).filter((family) => family.suggest)
    // 「剩下的」得真的剩：被建议盖住的那几处不该再被点名逐条修。
    const coveredBy = (issue) => suggestions.some((family) => family.parts.includes(issue.parts[0]) && family.parts.includes(issue.parts[1]))
    const rest = errors.filter((issue) => !coveredBy(issue))
    if (suggestions.length && first) {
      // 只数这些族里 error 级的那几处（族里可能还夹着 fitlike）。
      const covered = errors.length - rest.length
      const nextIssue = rest[0] || first
      next = `先把 ${suggestions.length} 族重复的搭接一句话声明掉（共 ${covered} 处），照抄进 links：${JSON.stringify(suggestions[0].suggest)}`
        + `${suggestions.length > 1 ? `（其余 ${suggestions.length - 1} 族见 draft_check 的 families）` : ''}；`
        + (rest.length
          ? `声明只消掉「本来就该在一起」的，剩下的逐条修：${nextIssue.message}${nextIssue.hint ? ` —— ${nextIssue.hint}` : ''}`
          : '声明完这一步就干净了')
      reasons.push(`可一句话声明 ${suggestions.length} 族 / ${covered} 处；其余 ${rest.length} 条 error 要逐条修`)
      for (const issue of rest.slice(0, 3)) reasons.push(` · ${issue.message}`)
      for (const issue of errors.slice(0, 3)) reasons.push(` · ${issue.message}`)
    } else if (first) {
      next = `先修这条：${first.message}${first.hint ? ` —— ${first.hint}` : ''}`
      reasons.push(`还有 ${errors.length} 条 error；其余 ${report.issues.length - errors.length} 条是待细化/配合，先不管`)
      for (const issue of errors.slice(1, 4)) reasons.push(` · ${issue.message}`)
    }
  } else if (stage.key === 'connect') {
    const brief = briefOpen(report)
    if (seeds() === 0 && mechsOf(board).length > 0) {
      // 传动轴画好了、动力源没写：这是最省事也最见效的一笔。
      const driver = parts.find((part) => part.shape === 'worm') || parts.find((part) => part.shape === 'pulley') || parts.find((part) => SPIN_SHAPES.includes(part.shape))
      next = driver
        ? `给主动件 ${driver.id}${driver.label ? `（${driver.label}）` : ''} 写 spin:1440，下游每一件的转速就会按齿数/直径比推出来`
        : '给主动件写 spin:1440（rpm），下游转速按传动比推出来'
      reasons.push(`传动副 ${mechsOf(board).length} 处已经画好，但一条链都没有转速源`)
    } else if (brief.length) {
      const first = brief[0]
      next = `把 ${first.ref} 接上${first.nearest ? `（最近 ${first.nearest.ref}，${first.nearest.aligned ? '同轴' : '不同轴'}）` : ''}；这类未接端口共 ${brief.length} 处`
      reasons.push(`传动副 ${mechsOf(board).length} 处，未接端口 ${brief.length} 个`)
    }
  } else if (stage.key === 'realize') {
    if ((counts.fasten || 0) > 0) {
      const missing = report.issues.filter((issue) => issue.code === 'fasten')[0]
      next = missing
        ? `${missing.message}。${missing.hint}`
        : '补螺钉：给每个螺孔配 bolt，dims:[公称直径,夹紧厚度+旋入深度,头高]'
      reasons.push(`画了螺丝孔却没装螺钉 ${counts.fasten} 处——这是装配意义上还没装完，不是装错了`)
    } else {
      next = '补紧固件：机架上的安装点写 features:[{kind:"tap", spec:"M6", at:[x,y]}]，配 bolt/nut/washer；轴端支座用 yoke，L 形支架用 bracket'
      reasons.push('板子已经装得上，但一颗螺钉都没有——现实里这装不起来')
    }
  } else if (stage.key === 'verify' && sim) {
    if (sim.unreached.length) {
      next = `把 ${sim.unreached.slice(0, 3).join('、')} 接进传动链——它们在转的件里，但被带不动`
      reasons.push(`仿真：${sim.result.rpm} rpm 稳态，${sim.unreached.length} 件没被带起来`)
    } else if (sim.result.stalled) {
      next = '堵转：负载超过了电机能给的最大转矩，减小负载或换大电机（simulate 的 load 参数）'
      reasons.push(`仿真：堵转，稳态 0 rpm`)
    } else {
      next = '这版可以导出：draft_export 出 STEP 交给 CAD；要 SW 装配体就开着 SolidWorks 加 solidworks:true'
      reasons.push(`仿真：${sim.result.rpm} rpm 稳态，全部回转件都被带动`)
    }
  } else if (stage.key === 'place') {
    // 「自由漂浮」不只是没装，也可能是**装法写错了**：轮子套在轴上这件事，
    // 用 at 写和用 mount 写，几何上一样，可后者宿主挪了它跟着挪。
    //
    // ⚠ 基准件不算「没装」。一块板子里总有**一件是地基**——底板、机架、箱体。
    // 它没有宿主，也不该有：它是别人的宿主。以前这里一视同仁，于是
    // 「基板 + 两个支架」被报成「base（基板）还没声明装在哪」，
    // 而真正漂浮的是下面那两个支架。用户照着提示去给基板写 place，
    // 找不到任何可贴的东西，只能瞎写一条——比不说更糟。
    //
    // 判据用**几何**（谁托着别人），不用名字：名字是用户随便起的，
    // 而「这件在 −Z 方向最低、且投影盖住了别的件」是板上真实的关系。
    const looseList = parts.filter((part) => !part.place && !part.insert && !part.mount && !part.placedOn)
    const ground = groundOf(parts)
    const floating = looseList.filter((part) => part.id !== ground?.id)
    const first = floating[0]
    if (!first) {
      // 只剩地基自己「没装」——那就不是问题，什么都不用说。
      next = '这版可以往下走了：给回转件补内孔、给机架补螺孔（features）'
      reasons.push('只剩基准件没有宿主，那是它该有的样子')
    } else {
      next = `${first.id}${first.label ? `（${first.label}）` : ''} 还没声明装在哪：面贴面写 place:{on:"宿主/面"}，轮子套轴上写 mount:{on:"轴id"}`
      reasons.push(`${floating.length}/${parts.length} 件没声明装在哪（基准件 ${ground ? ground.id : '无'} 不算）`)
    }
  }

  const progress = STAGES.length <= 1 ? 1 : index / (STAGES.length - 1)
  return {
    stage,
    stageIndex: index,
    progress,
    // 「还没有能算的东西」只对**真的**没什么可说的板子成立。
    // 早先它是个无条件兜底，于是「两个齿轮、啮合关系都画好了」也会被说成什么都没有。
    // 现在兜底在 notes 里就补齐了（说构成），这里不必再有第二个兜底。
    headline: notes.join('；'),
    next,
    reasons,
  }
}

/** 自评 → 摘要里那两行（「进度」和「下一步」）。 */
export function assessText(assessment) {
  if (!assessment) return ''
  const bars = STAGES.map((stage, index) => (index <= assessment.stageIndex ? '■' : '□')).join('')
  return [
    `进度：${bars} ${assessment.stage.label}（${assessment.stageIndex + 1}/${STAGES.length}）· ${assessment.headline}`,
    `下一步：${assessment.next}`,
  ].join('\n')
}

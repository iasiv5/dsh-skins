# DSH 0.3.0-rc.2 前端 dist 漂移 14 问题定性台账

- 日期：2026-12-15
- 审计对象：`scripts/verify-upstream-hooks.mjs` 对 DSH runtime **0.3.0-rc.2** dist 报出的 14 条漂移问题
- 插件基线：@iasiv5/dsh-skins **1.5.36**（本工作树，origin/main @ 3c70284）
- 取证环境：本机（2C/3.7G，实例在役）；runtime 只读；未触碰在役实例写面

## 结论速览

| 定性 | 条数 | 编号 |
|---|---|---|
| 真断裂（皮肤选择器失活，纯视觉回归、无报错） | 3 | #4 #5 #6 |
| 守卫自身待更新（检查面/形态失配，插件运行时未断） | 10 | #1 #2 #3 #7–#12 #13 |
| 新误报面（复核无害，登记收编——本轮已修） | 1 | #14 |
| 表面漂移 / UNKNOWN | 0 | — |

**归因修正（对任务前提的重要更正）**：14 条**没有一条**是 rc.1→rc.2 引入的。rc.1 与 rc.2 的 `dsh-web-frontend` dist **字节级相同**（js/css 均 `cmp` 一致），守卫关键包的 lib 有 12 个 rc.1/rc.2 `diff -rq` 全同（primitives/dockkit/goal/conversation/layout/theme/slots/locale/connection/webserver/web-app/sidebar-right），chat 仅 .js.map/.d.ts 差异（client.js 本体相同），仅 sidebar 与 plugin-manager 的 `client.js` 有真实差异（均不在守卫检查面上）。干净单版本 store 下两版守卫输出**逐行相同**（14 条完全一致）。漂移真正源头区间是 **CI pin 基线 0.2.2-rc.1 → 0.3.0-rc.1**：pin store（0.2.2-rc.1，209 包）下守卫 `VERIFIED` exit 0（实测）。

## 上游 0.3.0 的三个结构性变化（全部 14 条的公共根因）

1. **css-modules 类名形态反转**：0.2.2-rc.1 形态 `_<local>_<hash>_<n>`（如 `._float_6nhg2_156`，local 前置、hash 居中、行号尾）；0.3.0 形态 `<HASH>_<local>`（如 `RifKSG_float`、`ve6bba_bubble`、`_7dXmda_dialog`，HASH 前置、无行号尾）。守卫全部结构正则钉的是旧形态。
2. **frontend bundle 瘦身为壳**：UserMessageBubble primitive、host dialog primitives、dockkit（float/pane）样式全部从 `dsh-web-frontend/dist/assets` 搬出。dockkit 独立成包 `dsh-client-ui-dockkit`（样式以 CSS 文本内联在其 `lib/client.js`）；其余搬进新独立包 `dsh-client-ui-primitives`。frontend dist CSS 里 `_float`/`_pane`/`_dialog`/`_bubble` 子串**零命中**。
3. **slots 模块解析架构回摆**：`dsh-client-ui-slots` 在 0.2.1-rc.2 曾编译进 frontend bundle（ADR-0011 附录 P1 的 module-map key 形态），0.3.0 **恢复独立包**（lib 完整实现 entries/inject/register），模块解析改走 ModuleLoader `require("@deepseek-ai/dsh-client-ui-slots/client")`（sidebar 包 client.js 头部实证），frontend dist 内嵌 module-map 及其 key 自然退役。

## 取证方法

三个干净单版本 store（`pnpm add @deepseek-ai/dsh-web-app@<ver> --ignore-scripts`，照 ci-install-runtime.mjs 姿势）+ 本机混合 store 对照：

| store | 版本 | 守卫结果 |
|---|---|---|
| store-pin | 0.2.2-rc.1（CI pin） | **VERIFIED exit 0**（209 包，`guard-pin.log`） |
| store-rc1 | 0.3.0-rc.1 | FAILED (14 problems)（`guard-rc1.log`） |
| store-rc2 | 0.3.0-rc.2 | FAILED (14 problems)，**与 rc.1 逐行相同**（`guard-rc2.log`） |
| 本机 `~/.local/share/dsh-runtime`（rc.1+rc.2 混合） | — | FAILED (14 problems)，问题行与单版本一致（`guard-run1.log`）；注意 frontend dist 段实际扫到的是字母序在前的 rc.1 目录 |

日志存档：本机临时审计区（gitignore，不入库），文件名 `guard-{run1,rc1,rc2,pin}.log`。

## 逐条台账

编号 = `guard-rc2.log` 行序（#1–#14）；叙述按定性分组排布（真断裂在前），编号与行序对应关系以各条「守卫原文」为准。

### #4（真断裂）overlay hook dead: `._float_<hash>`

- **守卫原文**：`overlay hook dead: "._float_<hash>" no longer in dsh-web-frontend dist CSS — the dockkit float shell class drifted, re-derive [class*="_float_"] (ADR-0007)`
- **根因**：dockkit 独立成包 `dsh-client-ui-dockkit`，悬浮窗壳样式随包走（CSS 文本内联其 lib/client.js）；类名形态 `.RifKSG_float`（HASH 前置、无行号）。frontend dist CSS `_float` 子串 0 命中。
- **对 1.5.36 的影响**：**真断裂**。皮肤 v2 selector a `[class*="_float_"]`（`src/client/skins/frost-family.js:62,71`）需要带尾下划线的 `_float_` 子串，`RifKSG_float` 不含 → 悬浮窗壳毛玻璃规则在 rc.2 上零匹配。症状 = ADR-0007 §1 原病回归：透纱皮肤下悬浮窗壳薄纱无 blur、下层文字透出。无任何报错，纯视觉回归。
- **处置建议**：守卫 6a 锚点与 frost-family 选择器**成对重推导**（ADR-0007 的 re-derivation moment）。设计注意：新形态下 `RifKSG_floatBody/_floatTitle_/_floatResize_` 等**全部**含 `_float` 子串（旧形态靠尾下划线区分壳与子件，新形态天然失去该区分），重推导不能简单放宽为 `[class*="_float"]`，需另找锚（如 dockkit 的稳定 data 属性族 `data-dockkit-*` 或壳/子件的 DOM 结构差）。置信度：高（选择器失活是字节级事实）；实机视觉复核待主人（静态判定，未做活体截图）。

### #5（真断裂，Desktop 限定）overlay hook dead: `._pane_<hash>`

- **守卫原文**：`overlay hook dead: "._pane_<hash>" no longer in dsh-web-frontend dist CSS — the dockkit pane class drifted, re-derive the ADR-0009 v7 [class*="_pane_"] rule`
- **根因**：同 #4——dockkit pane 类现为 `.RifKSG_pane`（lib/client.js 内联 CSS，`_pane_` 子串全 store 0 命中）。
- **对 1.5.36 的影响**：**真断裂，仅 Windows Desktop**。ADR-0009 v7 不透明外壳规则 `[class*="_pane_"]`（`src/client/runtime.js:159-160`，`html[data-windows-titlebar]` 门控）在 rc.2 上零匹配 → Desktop 右栏全屏（dockkit 标签宿主）面恢复透明薄壳。web 机无此面，本机不可见；主人 Windows 桌面机可复现。
- **处置建议**：与 #4 同批重推导（同包同形态）。置信度：高。

### #6（真断裂，部分兜底仍在）overlay hook dead: `._dialog_<hash>`

- **守卫原文**：`overlay hook dead: "._dialog_<hash>" no longer in dsh-web-frontend dist CSS — the host dialog class drifted, re-derive [class*="_dialog_"] (ADR-0007)`
- **根因**：host dialog primitives 搬进 `dsh-client-ui-primitives`，类名 `._7dXmda_dialog`（HASH 前置且 HASH 以下划线开头）；frontend dist CSS `_dialog` 0 命中。
- **对 1.5.36 的影响**：**真断裂，但 modal 族仍有 v1 兜底**。v2 selector b `[class*="_dialog_"]`（frost-family.js:63,72）对 `_7dXmda_dialog` 零匹配 → 非模态对话框的结构兜底失守；v1 的 `[role="dialog"][aria-modal="true"]` 语义钩子不依赖类名，modal 变体仍被覆盖（ADR-0007 v1.5.26 的非模态 role 钩子同样不受影响）。
- **处置建议**：与 #4 同批重推导。置信度：高。

### #7–#12（守卫自身待更新 ×6）whitelisted float class `_float_/_floatBody_/_floatHeader_/_floatResize_/_floatTitle_/_floatingCell_` vanished

- **守卫原文**（×6）：`whitelisted float class _<token>_ vanished from the frontend dist — update FLOAT_WHITELIST (ADR-0007 manifest)`
- **根因**：6 个 local name **一个都没消失**——全部健在 dockkit lib（`RifKSG_float/floatBody/floatHeader/floatResize/floatTitle/floatingCell`，逐个 grep 实证）。是守卫扫描正则 `\._(float[A-Za-z0-9]*)_[A-Za-z0-9]+_\d+\{` 钉死旧形态（local 前置+行号尾）对 `<HASH>_<local>` 新形态零匹配。**更新 FLOAT_WHITELIST 的 token 值救不了这 6 条——token 值没变，是形态失配**。守卫 vanish 文案建议的「update FLOAT_WHITELIST」在本案不适用。
- **对 1.5.36 的影响**：守卫侧表面（伴生报错），插件运行时无独立影响（与 #4/#5/#6 同根因，皮肤侧影响已在 #4 记）。
- **处置建议**：FLOAT_WHITELIST 检查需**重设计**而非重抄：扫描面扩到 dockkit 包内联 CSS 文本、形态改为 `<HASH>_<local>` 匹配。与 #4–#6 同批。置信度：高。
- **勘误**：协调者样本①记「三个类消失（floatResize/floatTitle/floatingCell）」，实测 **6 个全报**（float/floatBody/floatHeader 也在 vanish 名单）。

### #13（守卫自身待更新——本单重点）service API drift: slots module-map key

- **守卫原文**：`service API drift: slots service — the "@deepseek-ai/dsh-client-ui-slots" module-map key no longer exists in the dsh-web-frontend dist; the plugin client inject will fail to resolve`
- **根因（追代码链）**：
  1. **1.5.36 怎么消费 slots**：`package.json` 的 `dsh.client.inject` 数组**不含** `@deepseek-ai/dsh-client-ui-slots`（只有 runtime/connection/locale/theme/conversation/sidebar 六包）——守卫文案「in package.json dsh.client.inject」描述的是旧版机制，与 1.5.36 现实不符。运行时链路是：插件 client 返回 `inject = ["slots", "locale", "theme", "connection"]`（`lib/client.js:4031`）——这是**运行时服务名**，宿主按名把服务挂到 ctx；皮肤经 `ctx.slots.inject/register/entries` 消费（`lib/client.js:670,681,752-756,2402,2407`）。服务实现由宿主前端提供，0.2.x 时代其模块在 frontend bundle 内嵌 module-map 里以 `"@deepseek-ai/dsh-client-ui-slots"` 为 key 登记——守卫 6e 检查的就是这个 key。
  2. **rc.2 dist 里模块搬去哪了**：没删，**回摆成独立包**。`dsh-client-ui-slots@0.3.0-rc.2` 独立包在 store（lib 完整：entries/inject/register 实现俱在）；dsh-web-app 与几乎全部 client-ui-* 包的 package.json 都依赖它；模块解析实证：sidebar 包 client.js 头部 `require("@deepseek-ai/dsh-client-ui-slots/client")`（ModuleLoader 按包名 require）。frontend dist JS 里 `dsh-client-ui-slots` 子串 0 命中 = key 退役而非服务消失。
  3. **实机 inject 是否真受影响**：**否**。独立包在场 + 依赖链完整 + 服务实现完整；1.5.36 的包级 inject 本就不需要该包；实机 `/dsh-skins/config` 200、主人确认在役正常，皮肤 client 的 slots 调用链未炸——若 ctx.slots 缺失，`lib/client.js:752` 处 `ctx.slots.inject` 会在 mount 的 try 块内 throw，同块的皮肤主样式 staticCss 注入（`lib/client.js:785`）随之跳过，整张皮肤都不会上，与「在役正常」矛盾。
- **定性**：**守卫自身待更新**。6e 检查位置对 0.3.0 架构失配——历史轮回：ADR-0011（2026-10-19）P1 曾把 slots 锚点从 SERVICE_API_ANCHORS 移到 module-map（因 0.2.1-rc.2 编译进 bundle）；0.3.0 独立包化后，正确锚点应是**包级检查**（slots 独立包已安装 + register/inject/entries 实现锚点在 lib），即回到 P1 之前的形态但指向新现实。
- **处置建议**：6e 改为包级存在性 + 实现锚点检查（机械改造，非本轮范围）；ADR-0011 附录 P1 建议加注 0.3.0 回摆事实。置信度：高。

### #1（守卫自身待更新）new `*_bubble` class `ve6bba_bubble` in dsh-client-ui-primitives

- **守卫原文**：`new *_bubble class ve6bba_bubble in dsh-client-ui-primitives — new false-positive surface for [class*="_bubble"], re-review the ADR-0006 selectors`
- **根因**：UserMessageBubble primitive 整体从 frontend dist 搬进新独立包 `dsh-client-ui-primitives`；`ve6bba_bubble` 是它的 bubble 类（`.ve6bba_bubble{background:var(--dsw-specific-bubble);…}`，无 `position:fixed`）。
- **对 1.5.36 的影响**：**不是误伤面，恰是活 matcher**。皮肤 chat 钩子（`BUBBLE_HOOKS` chat 分支 = `[class*="userStack"] > [class*="_bubble"]`，`bubbleLocal="_bubble"` 无尾下划线）对 `<HASH>_bubble` 新形态正常命中——用户气泡装饰钩子在 rc.2 上经由 ve6bba_bubble **继续存活**（与 pin 基线 frontend dist 的 `_bubble_1sgyj_1` 同角色）。守卫报「false-positive surface」是因为其角色模型只扫 frontend dist CSS，primitives 的内联 CSS 文本不在扫描面。
- **处置建议**：守卫角色模型扫描面扩到 primitives（把其 lib 内联 CSS 文本按 `position:fixed` 同规则分类），ve6bba_bubble 归 message family。置信度：高。

### #2（守卫自身待更新）new `*_bubble` class `GmDIwq_bubble` in dsh-client-ui-primitives

- **守卫原文**：同 #1 措辞，token 为 `GmDIwq_bubble`。
- **根因**：primitives 的 Tooltip 组件 bubble 类，完整规则含 `position:fixed`（`.GmDIwq_bubble{z-index:100;…position:fixed…}`）。
- **对 1.5.36 的影响**：**无害**——按守卫自己的角色模型，`position:fixed` = portal tooltip，几何上不可能成为 `[class*="userStack"]` 的子元素，永不误伤；它只是不在守卫的扫描面里所以没被分类。
- **处置建议**：同 #1 的扫描面扩展，分类后归 tooltip 族。置信度：高。

### #3（守卫自身待更新）no user-bubble hook alive

- **守卫原文**：`no user-bubble hook alive: the chat module has no single *_bubble class and the frontend dist ships no non-tooltip one — the structural branch would match nothing (ADR-0006)`
- **根因**：两半都因「搬家」：chat 模块 rc.2 已 0 个 `*_bubble` 类 + 1 处 UserMessageBubble 引用（primitive shape 成立，structural premise 未红）；frontend dist JS 里 bubble token 0 命中（UserMessageBubble 搬进 primitives）→ 守卫的 `frontendMessageBubbles=[]` → HARD 检查报「would match nothing」。
- **对 1.5.36 的影响**：**假阳性**。皮肤侧活 matcher 存在（ve6bba_bubble，见 #1），用户气泡装饰实际工作。
- **处置建议**：`primitiveHookAlive` 的来源面从 frontend dist 扩到 primitives（与 #1/#2 同一改造）。置信度：高。

### #14（新误报面→复核无害，本轮已登记）new `*_frame` class selector in dsh-client-ui-primitives

- **守卫原文**：`new *_frame class selector in dsh-client-ui-primitives — new false-positive surface for the ADR-0009 [class*="_frame"] selectors, re-review them`
- **根因**：primitives 的 ImagePreview frame 类 `.pNSSLq_frame{border-radius:var(--dsw-radius…}`；primitives 为 0.3.0 新包，不在 reviewed set。
- **对 1.5.36 的影响**：**复核无害**——ADR-0009 选择器的复合锚定（规则 1 需 `:has(> [class*="_sidebarCol"])` 直接子、规则 2 只打 `_sidebarCol` 父级，`_sidebarCol` 全仓唯一）+ primitives 内 `_sidebarCol` 0 命中（grep 实证）→ `pNSSLq_frame` 永不命中。与 dsh-client-ui-attachment 的 `._frame`（ADR-0011 附录 P2，2026-10-19）完全同款先例。
- **处置建议**：登记 reviewed set——守卫注释明示此做法（「entries record the reviewed set」），**本轮已修**（见下节）。

## 本轮守卫常量更新（机械范围）

**唯一动手条目：#14**。`scripts/verify-upstream-hooks.mjs` reviewed frame set 加入 `dsh-client-ui-primitives`（Set 字面量加一行 + 一行注释），守卫注释明示该做法（「entries record the reviewed set」；P2 attachment 先例）。其余 13 条只进台账不动手：

- #4/#5/#6/#7–#12：锚点形态重推导（皮肤选择器与守卫成对），牵涉选择器重设计（`_float_` 尾下划线区分度在新形态下消失），是 ADR-0007/0009 的 re-derivation moment，非机械替换。
- #13：6e 检查位置搬迁（module-map key → 包级存在性+实现锚点），牵涉守卫段落结构。
- #1/#2/#3：角色模型扫描面扩展（primitives 内联 CSS 分类），牵涉检查逻辑。

## 验证对账

| 项 | 结果 |
|---|---|
| 修复 | 1 条（#14） |
| 修复后守卫（DSH_RUNTIME_ROOT=store-rc2） | `FAILED (13 problems)`——#14 行消失，其余 13 行与修复前逐一对应 |
| 修后剩 13 条 ↔ 台账编号 | #1 #2 #3 #4 #5 #6 #7 #8 #9 #10 #11 #12 #13 |
| `pnpm test` | **exit 0，459/459 pass、0 fail**（日志内 `TEST_EXIT=0` + `ℹ tests 459 / pass 459 / fail 0`） |
| `verify-readme-pairing` | exit 0（`README pairing OK (README.md dcd6377e, README.en.md 1ca72269)`） |
| 全量 `pnpm run check` | 未跑（check 含 verify:hooks，在 rc.2 runtime 下**必红**——13 条未修复漂移，预期行为；门禁读数：内存 1606MB/负载 0.35 通过，因预期红未跑） |

## 需要主人决定的事

> 2026-12-15 追记：第 1 条已在同日 re-derivation 批次落地（见下节）；第 2 条实机复核已完成（同日，见下节末追记）；第 3 条为归因事实记录，供 pin 时机决策引用。

1. **bump pin 建议（ADR-0011 re-derivation moment）**：单独 bump `scripts/runtime-pin.json` 到 0.3.0-rc.2 **不会让 CI 变绿**（rc.1=rc.2 dist，14→13 条照样红）——bump 必须与守卫重推导（#4–#13）及皮肤侧选择器重推导（frost-family `_float_/_dialog_` + runtime.js `_pane_`，6 处）**同批**。重推导的设计难点：新形态 `<HASH>_<local>` 下 float 壳与子件失去尾下划线区分度，需要新锚（data 属性族/DOM 结构差），hash 值本身不可钉。
2. **实机视觉复核**：#4（悬浮窗壳毛玻璃）、#5（Desktop 右栏全屏实色）为字节级静态判定，建议主人在实机留意悬浮窗透字与 Windows Desktop 右栏全屏透明两个症状面。
3. 归因表述修正的确认：任务标题「rc.2 前端 dist 漂移」按取证实为「0.2.2-rc.1→0.3.0-rc.x（rc.1=rc.2）升级漂移」，rc.1→rc.2 零贡献——若主人对 pin bump 时机有别的打算，此事实是决策输入。

## re-derivation 批次处置（2026-12-15 pin bump 同批追记）

pin `0.2.2-rc.1 → 0.3.0-rc.2` 与守卫/皮肤重推导同批落地。逐条对账（编号 = 本文逐条台账）：

- **#4（float 壳，真断裂）**：皮肤 v2 selector a `[class*="_float_"]` → `[data-dockkit-float]`（`src/client/skins/frost-family.js` light/dark 两处）。证据：0.3.0 dockkit 壳元素自带 `data-dockkit-float` 属性、与 `RifKSG_float` 类同元素渲染（lib/client.js 两处渲染点实证）；CSS 属性选择器按**精确属性名**匹配，天然不中 `data-dockkit-float-title/-resize` 等子件属性键——子件区分不靠类名子串、不存在形态反转复发面。守卫 6a 从 frontend dist CSS 形态检查改为 dockkit 包级锚检查（needle `"data-dockkit-float":` 带引号冒号，同样的精确键语义，防超串键假阳性）。
- **#5（pane，真断裂 Desktop 限定）**：皮肤 ADR-0009 v7 `[class*="_pane_"]` → `[data-dockkit-pane]`（`src/client/runtime.js` light/dark 两处）。证据：docked selected pane 渲染 `"data-dockkit-pane": pane.id` 与 `RifKSG_pane` 类同元素（lib 实证）；全屏右栏宿主一个 selected docked pane——ADR-0020 的 dockPane 规则已用同一属性锚（在役先例）。语义注记：docked 未 selected 的 pane 旧锚命中、新锚不命中（该面非本规则的目标场景）。守卫 6a-2 同 #4 改包级。
- **#6（dialog，真断裂）**：v2 selector b `[class*="_dialog_"]` **退役**而非换锚（frost-family light/dark 两行删除）。证据链：①0.3.0 宿主对话框统一经 primitives Modal 渲染、壳自带 `role="dialog"` + `aria-modal="true"`（primitives lib 渲染点 + directory-picker `Modal,{className:clsx(..._dialog)}` 实证）→ v1 语义钩子与 v1.5.26 非模态 role 钩子全覆盖，类名兜底的对象（0.2.x 时代不带 role 的宿主 dialog 类）已消失；②裸 `[class*="_dialog"]` 会**新增**命中 `dialogBody`（dsh-client-ui-plugin-market）/`dialogButton`（dsh-client-ui-settings-account）前缀族（旧形态尾下划线挡住、新形态吞进）——正是 ADR-0009 `[class*="_frame"]` 教训的翻版。守卫 6b 改钉 primitives 包的 dialog 类（`.*_dialog` 类选择器形态）与 `aria-modal` 语义存活（v1 钩子的覆盖前提）。
- **#7–#12（FLOAT_WHITELIST ×6，守卫形态失配）**：扫描面从 frontend dist CSS 扩到 dockkit 内联 CSS 文本、提取形态改 `<HASH>_<local>`（`\.[A-Za-z0-9_]*_(float[A-Za-z0-9]*)[{,:\[.]`，实测提取 6 token 全中）；6 个 token 值不变（本文 #7–#12 的结论「token 没变、形态失配」），双向对照保留（新 float* local 即红 = 未 review 的 dockkit DOM 重构信号）。
- **#13（slots 6e，本单重点）**：检查位置从 frontend dist module-map key 改**包级**（`dsh-client-ui-slots` 已安装 + `entries/inject/register` 实现锚点在 lib，通用词 scoped 到该包——section 5 同纪律）。ADR-0011 附录 P1 回摆后的正确锚，两种打包布局下都成立。
- **#1/#2/#3（bubble 角色模型，守卫扫描面）**：primitives 内联 CSS 按 `position:fixed` 同规则分类（实测 `ve6bba_bubble`→message 族、`GmDIwq_bubble`→tooltip 族）；`primitiveHookAlive` 的活 matcher 来源随之覆盖 primitives（#3 修复）；desktop structuralBubbles 同步并入 primitives tokens（desktop 布局不因新包假红）。
- **#14**：本批次无动作（reviewed set 上轮已登记）。

结果：守卫对本机 rc.2 runtime（rc.1+rc.2 混合 store，两版 dockkit/primitives lib 字节级相同）输出 `VERIFIED` exit 0——14 条全部消化（本节 + 上轮 #14 登记）。

> **实机验收追记（2026-12-15，1.5.37 发版后）**：主人升级实机到 1.5.37 后完成两面视觉复核——悬浮窗壳透字（#4）与 Windows Desktop 右栏全屏透明（#5）均正常、未复现。至此本台账 14 条全部闭环：3 条真断裂修复经实机确认，10 条守卫重推导消化，1 条 reviewed set 登记。

## 附录：关键证据命令与读数

- `cmp` rc.1/rc.2 frontend dist：js/css 均 IDENTICAL（459,556 B / css 同名同字节）。
- 14 个守卫关键包 rc.1/rc.2 `diff -rq lib`：12 包全同 + chat 仅 .map/.d.ts 差（client.js 同）+ 仅 sidebar、plugin-manager 的 client.js 有真实差异（守卫不触其面）。
- 干净 store 守卫：rc.1/rc.2 问题行 `diff` = IDENTICAL；pin（0.2.2-rc.1）= VERIFIED exit 0。
- 形态实证：`.RifKSG_float{--dsh-dockkit-float-top:…}`（dockkit lib）；`._7dXmda_dialog{`（primitives lib）；`.ve6bba_bubble{background:var(--dsw-specific-bubble);…}`（UserMessageBubble）；`.GmDIwq_bubble{…position:fixed}`（Tooltip）；`.pNSSLq_frame{`（ImagePreview）。
- slots 独立包：`dsh-client-ui-slots@0.3.0-rc.2` lib 含 entries×25/inject×6/register×4；依赖者含 dsh-web-app 全树；`lib/client.js:4031` `inject=["slots","locale","theme","connection"]`。

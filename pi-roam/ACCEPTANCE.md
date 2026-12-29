# 验收报告：Agent Team 插件（v0.2.2）

日期：2026-12-29
依据：Grok Build 文章《Reinventing the SDLC around superintelligence》（Lauren Tan, 2026-12-14）提出的 agentic SDLC 原则，以及 Trae CN AgentTeam 的功能与界面基线。

## 结论

- 主链路端到端可用：新建团队 → 团队助理派发 → 成员会话执行 → 报告回传 → 任务/产物/Flow/工作台展示 → 追问修复 → 独立复验 → 汇总。
- 用真实模型实际完成一个小型开发任务（md-outline CLI）：架构师设计、开发工程师实现、测试工程师独立验证发现符号链接路径缺陷，经追问工具返工修复（22/22 测试通过）并复验通过。
- 修复了只读审计发现的阻断问题与主要缺陷：新团队无模型校验、模型选择作用于主会话、旧团队启用办公室不可达、能力配置/规范重复创建、成员 tab 选择重置、Feed 错误提示、服务端空名校验与终态转换校验、报告产物合并等。
- 仍存在与 Trae 的设计差异和未实现能力，见「缺失与影响分析」「设计差异」。

## 一、按文章验收标准逐条核对

| # | 验收标准（源自文章） | 结论 | 证据与说明 |
|---|---|---|---|
| 1 | Spec/验收标准先于派发 | PASS | 演示任务以 `SPEC.md`（功能需求 + 验收标准 + 完成证据）为输入；团队助理先派发架构师产出 `DESIGN.md`，再派发开发与测试。任务 brief 记录目标、范围与交付物。 |
| 2 | 证据先行（evidence before fix） | PASS | 成员通过 report 工具上报 summary 与 artifacts（created/edited/deleted）；任务 tab 显示结果、产物列表与会话活动计数；产物空间与聊天文件卡片展示真实文件；复验报告列出可复现命令（`npm test`、`node src/cli.js sample.md` 等）。 |
| 3 | 并行派发与所有权可追溯 | PARTIAL | 每个任务有唯一负责人（member / memberSession）与状态；Agent Flow 按任务展示「团队助理 → 成员」链路。当前演示按设计→实现→验证串行推进；助理可并发派发多个任务，但 Flow 不展示并行时间线。 |
| 4 | 角色与规则绑定可见 | PASS | 每位成员有独立会话、角色设定、工作方法；团队规范（团队工作规范）与成员能力配置（工具箱/知识库）持久化，并由 worker 注入对应会话的 prompt（`team-toolbox-knowledge`）；侧栏与工作台展示角色。 |
| 5 | 独立验证回路 | PASS | 测试工程师（非作者）按 SPEC.md 逐条独立验证，发现「通过符号链接绝对路径调用时静默无输出」；团队助理用 send 追问工具（不新建任务）让开发工程师修复并补回归测试，再让测试工程师复验通过。复验后 3 个任务均为已完成，任务数不增加。 |
| 6 | 端到端可达的验证路径 | PASS | 验证命令写入工作目录与报告；本机独立执行 `npm test`（22/22 通过）、`node /tmp/agentteam-dev-demo/src/cli.js sample.md`（输出合法 JSON，退出码 0）、`node src/cli.js no-such-file.md`（stderr 一行，退出码 1）。 |
| 7 | 人类 review gate 绑定证据 | PARTIAL | 任务 tab 同屏显示任务说明、状态、结果、产物与成员会话；产物可点击进入所属任务。尚无显式「批准/驳回」gate 与评审留痕。 |
| 8 | 纠正下沉为持久约束 | PARTIAL | 团队规范与能力配置是持久约束，编辑后保存并进入成员 prompt；本轮已把「所有任务交付必须附可复现的验证命令与证据」写入团队规范，把角色设定补充「交付需附验证证据」。尚不支持从 review 纠正自动建议生成规则或 ablation 记录。 |
| 9 | 测量与遥测 | PARTIAL | 任务 tab 展示会话活动计数（写/改/读/命令）；任务卡片展示产物数量与时间。缺少团队级周期时间、首次验证通过率、人工介入次数等统计。 |
| 10 | 反馈到修复的闭环 | PASS | 演示中测试工程师的发现作为反馈进入对话，助理追问开发修复、测试复验并汇总，全程在同一团队空间留痕。 |
| 11 | 环境记忆持久化 | PASS | 团队、成员、任务、产物、能力配置、团队规范均存储于 Pi Roam things，刷新页面后保留；团队规范与能力配置进入后续成员 prompt。 |
| 12 | Agent Flow 审计与可重放 | PARTIAL | 任务、报告（seq、时间、状态）、产物列表持久化；Agent Flow 按任务可追溯到成员与状态。尚无完整 append-only 导出与重放。 |

## 二、实际运行的小型开发任务

- 工作目录：`/tmp/agentteam-dev-demo`（输入：`SPEC.md`、`sample.md`）。
- 流程与结果：
  1. 团队助理派发「md-outline 简要设计」给架构师 → 产出 `DESIGN.md`（约 15 KB），报告完成。
  2. 团队助理派发「md-outline 实现与自测」给开发工程师 → 产出 `package.json`、`src/parse.js`、`src/cli.js`、`test/parse.test.js`、`test/cli.test.js`、`README.md`，自测 21/21 通过。
  3. 团队助理派发「md-outline 验收独立验证」给测试工程师 → 逐条核对 SPEC.md，发现中风险：通过 `/tmp/...` 符号链接绝对路径调用时主模块判断失败、无输出。
  4. 用户要求修复并复验 → 团队助理用 send 工具追问开发工程师（未新建任务）→ 开发工程师修改 `src/cli.js`（`isMainModule()` 先 `realpathSync`）并新增 symlink 回归测试，自测 22/22 通过 → 团队助理再让测试工程师复验 → 通过。
- 独立复核（本机终端）：
  - `npm test`：tests 22，pass 22，fail 0。
  - `node /tmp/agentteam-dev-demo/src/cli.js sample.md`：输出 `{"title":"示例文档","headings":[...],"wordCount":7}`，退出码 0。
  - `node src/cli.js no-such-file.md`：stderr 输出一行错误，退出码 1。

## 三、点击录屏与截图证据

录屏（agent-browser record，含光标）：
- `/tmp/agentteam-tour-1.webm`：功能巡检——新建团队（名称、目录、模型选择、思考级别、私有）、团队室、工作台子页、模型选择器（Auto 开关与选模型）、角色编辑、工具箱与知识库增删、去聊聊预填、团队规范编辑、电脑、置顶/取消置顶、分区折叠、团队切换菜单、创建 Agent（第 7 名成员）、空态任务总览/产物空间/Agent Flow。
- `/tmp/agentteam-tour-2.webm`：向团队助理发送真实开发任务并派发给架构师。
- `/tmp/agentteam-tour-3.webm`：查看架构师/开发工程师/测试工程师任务 tab；发送追问触发返工与复验。
- `/tmp/agentteam-tour-4.webm`：任务总览（看板、状态筛选、搜索、列表视图、点击卡片）、产物空间（网格、类型筛选、搜索、点击产物）、Agent Flow（卡片、打开任务、打开成员工作台）、助理工作台（工作详情/能力配置/电脑）、刷新后持久化。

关键截图：`/tmp/tour-1-teamroom.png`、`/tmp/tour-1-ability.png`、`/tmp/tour-1-norms.png`、`/tmp/tour-1-computer.png`、`/tmp/tour-1-pin.png`、`/tmp/tour-1-brandmenu.png`、`/tmp/tour-1-addmember.png`、`/tmp/tour-2-tasktab.png`、`/tmp/tour-3-tester.png`、`/tmp/tour-3-dev.png`、`/tmp/tour-4-tasks.png`、`/tmp/tour-4-tasks-list.png`、`/tmp/tour-4-artifacts.png`、`/tmp/tour-4-flow.png`、`/tmp/tour-4-assistant-detail.png`、`/tmp/tour-4-reloaded.png`。

## 四、本轮修复清单

- 新建团队：未选择模型时禁止创建并提示「请选择模型」。
- 模型选择器：通过主会话 key 调用 `setModel`（覆盖主会话设置并同步会话默认）；Auto 清空后回落到团队 Session defaults；电脑子页显示实际生效模型。
- 旧团队办公室：修复 Office 列表为空时添加成员表单卡在加载的问题，可直接「启用成员管理」。
- 能力配置/角色/规范：仅在列表已确认缺失时才创建新 thing，加载中或只读时禁用/隐藏编辑控件，避免重复配置。
- 工作台：成员 tab 点击保留当前专员选择；任务 tab 中成员会话使用专用输入提示；发送后重置输入框高度；报告气泡显示结果标签。
- 聊天：Feed 失败/不可用显示错误提示。
- 侧栏：品牌显示团队名称并支持团队切换菜单（全部团队 / 切换团队）；置顶与 Agent 团队分区可折叠；成员行显示实时工作中状态点；图钉按钮加 `data-agent-team-pin` 与 `aria-pressed`。
- 任务总览：状态筛选补「排队中」；卡片时间按今天/昨天/日期显示；Flow 卡片标题可打开任务 tab。
- 共享 tab：空态改为明确文案「暂无共享给你的内容」。
- 服务端：成员名称/角色/职责 trim 后非空校验；终态任务禁止改回 working 或改到其他状态（同状态可重复报告）；report 产物按路径合并（保留既有产物，更新动作）；`markWorking` 仅允许 queued/working。
- 自动化属性：为页签、搜索框、视图切换、类型 chip、Flow 页签/成员/任务标题、移除按钮、停止按钮、图钉等补充 `data-agent-team-*`。

## 五、缺失与影响分析

- 通过对话让助理直接写入能力配置/规范：未实现（助理会话对配置项只有读取权限）。点击「去聊聊」会预填配置请求，助理给出建议并指引到能力配置面板修改。
- 共享功能：无共享数据模型，「共享给我」页签为空态占位。
- 文件预览：聊天文件卡片与产物卡片点击后打开所属任务 tab，不直接预览文件内容；产物卡片的「…」为装饰图标。
- 任务活动统计：任务 tab 的计数是成员会话累计值，不是单任务维度。
- 置顶状态、已打开任务 tab、工作台子标签、筛选/搜索/视图状态仅保存在内存，刷新或切换概览页后重置。
- Agent Flow 仅按任务展示流向，不支持用户绘制流程或触发器；「新建」回到会话输入框。
- 人类 review gate（批准/驳回）、团队级度量仪表盘、Flow 导出与重放未实现。

## 六、设计差异（非遗漏）

- 模型选择器显示 Pi 提供的模型与上下文窗口（如 `1M`），不显示 Trae 的价格倍率、补贴标签与锁图标；提供方标记为名称首字母。
- 资料卡底部显示真实会话连接状态，不显示 IM 连接（飞书未实现）。
- 电脑子页显示真实目录、模型 ID 与会话名称；模型 ID 为 Pi 内部标识。
- 产物空间类型筛选为「全部/文档/代码/其他」。

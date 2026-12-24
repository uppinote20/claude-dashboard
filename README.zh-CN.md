# claude-dashboard

[English](README.md) | 简体中文

![License](https://img.shields.io/github/license/uppinote20/claude-dashboard)
![Stars](https://img.shields.io/github/stars/uppinote20/claude-dashboard)

Claude Code 的综合状态栏插件 —— 统一监控 Claude、Codex、Gemini、Antigravity 和 z.ai CLI 的用量，包含上下文、速率限制、费用追踪以及模块化小部件系统。

## 演示

![Demo](demo.gif)

## 安装

**要求：** Claude Code v1.0.80+ / Node.js 18+

### 通过插件市场安装

```
/plugin marketplace add uppinote20/claude-dashboard
/plugin install claude-dashboard
/claude-dashboard:setup
```

### 手动安装

```bash
git clone https://github.com/uppinote20/claude-dashboard.git "${CLAUDE_CONFIG_DIR:-$HOME/.claude}/plugins/claude-dashboard"
/claude-dashboard:setup
```

> `/claude-dashboard:setup` 会在 `plugins/cache/claude-dashboard/claude-dashboard/` 下查找插件，
> 而手动克隆到 `plugins/claude-dashboard/` 的位置与其不匹配 —— 安装命令的 shim 查找
> 将找不到任何可复制的内容。请直接在 `settings.json` 中将 `statusLine.command` 指向您克隆的
> `dist/index.js`（例如 `node "${CLAUDE_CONFIG_DIR:-$HOME/.claude}/plugins/claude-dashboard/dist/index.js"`），
> 并注意手动安装不会自动获取版本 —— 每次发布后请执行 `git pull` 并自行更新路径。

## 显示模式

**紧凑模式（1 行）- 默认：**

![Compact](images/compact.png)

> 模型、上下文进度条、费用、速率限制 (5h/7d) 或 z.ai 用量（按提供商互斥）

**普通模式（2 行）：**

![Normal](images/normal.png)

> 添加项目信息、会话 ID、会话时长、消耗速率、待办事项进度

**详细模式（6 行）：**

![Detailed](images/detailed.png)

> 添加耗尽时间、配置计数、工具/智能体状态、缓存命中、性能徽章、token 明细、预测、预算、Codex/Gemini/Antigravity 用量

多提供商支持：安装时自动检测 z.ai/ZHIPU、Codex、Gemini、Antigravity。

## 小部件

| 类别 | 小部件 | 描述 |
|----------|--------|-------------|
| **核心** | `model` | 带 emoji 的模型名称与版本（例如 `Opus 5.5`），Opus/Sonnet/Fable 的 effort 级别（MAX/X/H/M/L），Opus 的极速模式（↯）。从 stdin 读取实时的 `effort.level` / `fast_mode`，旧版 Claude Code 回退到 `settings.json` |
| | `context` | 进度条、百分比、token 数（🟢 0-50% / 🟡 51-80% / 🔴 81-100%） |
| | `contextBar` | 仅进度条（`context` 的子小部件） |
| | `contextPercentage` | 仅百分比（`context` 的子小部件） |
| | `contextUsage` | 仅 token 计数，例如 `306K/400K`（`context` 的子小部件）。分母是百分比所依据的窗口：自 Claude Code 2.1.336 起为自动压缩窗口，关闭自动压缩时为完整窗口 |
| | `cost` | 会话费用（美元） |
| | `projectInfo` | 目录 + git 分支（可点击 OSC8 链接）+ ahead/behind（↑↓），project_dir 的子路径，工作树指示器（🌳，任何 git 链接工作树） |
| | `pullRequest` | 当前分支的开放 PR（GitLab 为 MR），以可点击链接显示评审状态：`PR #1234 ✓` 已批准 / `✗` 要求修改 / `○` 待评审 / `draft` 草稿。来自 `pr` 字段，Claude Code ≥ 2.1.145；没有开放 PR 时以及在模组窗格/条带中隐藏。不在任何预设中，用 `o` 启用 |
| **速率限制** | `rateLimit5h` | 5 小时速率限制及重置倒计时；已验证的 Ultra 账户隐藏此部件（无 5 小时限制）；API 密钥、Bedrock/Vertex/Foundry 和网关会话中同样隐藏 |
| | `rateLimit7d` | 7 天速率限制（Pro、Max 和 Ultra） |
| | `rateLimit7dSonnet` | 7 天 Sonnet 限制（仅 Max）——已弃用，约 2026-06：Anthropic 在 Sonnet 5 发布时将其合并到统一的每周桶中，因此 API 返回 `null`，此部件保持隐藏，直到/除非该字段重新出现 |
| | `rateLimit7dFable` | 7 天 Fable 限制（Max 和 Ultra） |
| | `spendLimit` | Claude apps gateway 的支出限额：百分比、网关上报后的美元金额、重置倒计时（来自 `rate_limits.spend_limit`，Claude Code ≥ 2.1.251）；其他情况下隐藏 |
| **会话** | `sessionId` | 会话 ID（短 8 位） |
| | `sessionIdFull` | 会话 ID（完整 UUID） |
| | `sessionName` | 来自 /rename 命令的会话名称 |
| | `sessionDuration` | 会话时长 |
| | `lastPrompt` | 最后一次用户提示及时间戳 |
| | `configCounts` | CLAUDE.md、AGENTS.md、规则、MCP、钩子、+Dirs |
| **活动** | `toolActivity` | 运行中/已完成的工具及其目标（例如 `Read(app.ts)`） |
| | `agentStatus` | 运行中的子智能体（包括后台运行的），附解析后的模型和启动后经过的时间，例如 `Explore(Opus): Searching codebase 2m05s`（模型来自 Agent 工具的 `model` 参数或 `CLAUDE_CODE_SUBAGENT_MODEL`） |
| | `todoProgress` | 待办事项完成率。较新的模型默认不提供待办工具（Claude Code ≥ 2.1.233），因此除非设置 `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`，否则保持隐藏 |
| **分析** | `burnRate` | 每分钟 token 消耗量，会话平均值（输入 + 缓存写入 + 输出） |
| | `cacheHit` | 缓存命中率百分比（最近一次请求） |
| | `promptCache` | 会话提示缓存健康状态：♨️ 温热，及冷却前剩余时间 / ❄️ 冷，命中率，未命中次数，例如 `♨️ 4m 91% miss 2`（来自 `prompt_cache`，Claude Code ≥ 2.1.251）。温热→冷却的切换自动发生；设置 `statusLine.refreshInterval`（例如 `60`）以在空闲时保持分钟倒计时走动 |
| | `promptCacheState` | 仅温热/冷图标 + 剩余时间，例如 `♨️ 4m`（`promptCache` 的子小部件） |
| | `promptCacheHit` | 仅会话缓存命中率，例如 `91%`（`promptCache` 的子小部件） |
| | `promptCacheMisses` | 仅未命中次数，例如 `miss 2`；为 0 时隐藏（`promptCache` 的子小部件） |
| | `promptCacheDetail` | 本次会话因缓存未命中而重新写入的 token 数，以及最近一次的可能原因，例如 `miss 45K (tools changed)`；缓存变冷后还会显示下一次请求将重新缓存的 token 数：`❄️ 120K to re-cache`。没有可显示的内容时隐藏。不在任何预设中；使用 `d` 启用 |
| | `depletionTime` | 按当前速度 5h 或 7d 限额耗尽的时间（取先到者），仅当早于重置时间时显示¹ |
| | `pace` | 5h/7d 限额相对匀速消耗的超前（⇡）或落后（⇣）程度，例如 `Pace: 5h ⇡40% 7d ⇣8%`：已用百分比减去窗口已过时间百分比（百分点）。不在任何预设中，用 `r` 启用 |
| **多 CLI** | `codexUsage` | OpenAI Codex CLI 用量（未安装时自动隐藏）² |
| | `geminiUsage` | Google Gemini CLI - 当前模型（未安装或使用已停用的个人层级时自动隐藏；不在 `detailed` 中，需用 `G` 启用）³ |
| | `geminiUsageAll` | Google Gemini CLI - 所有模型（未安装时自动隐藏）³ |
| | `antigravityUsage` | Google Antigravity CLI - 按模型系列的每周配额（未安装时自动隐藏）⁸ |
| | `antigravityUsageAll` | Google Antigravity CLI - 按模型的配额（未安装时自动隐藏）⁸ |
| | `zaiUsage` | z.ai/ZHIPU 用量（未使用 z.ai 时自动隐藏）⁴ |
| **洞察** | `tokenBreakdown` | 输入/输出/缓存写入/缓存读取 token 明细 |
| | `performance` | 综合效率徽章（缓存命中 + 输出比率） |
| | `forecast` | 基于会话速率的预计每小时费用 |
| | `budget` | 每日花费与配置的预算限额对比⁵ |
| | `tokenSpeed` | 输出 token 生成速度（tok/s），会话平均值 |
| | `tokenSpeedLast` | 仅最近一次响应的输出 token 生成速度 |
| | `todayCost` | 今日所有会话的总花费 |
| **状态** | `peakHours` | 高峰时段指示器及倒计时（基于 [PeakClaude](https://github.com/pforret/PeakClaude)）⁶ |
| | `tagStatus` | 超出匹配 git 标签的提交（默认模式 `v*`，通过 `tagPatterns` 自定义）⁷ |
| | `slashCommand` | 当前回合的活动斜杠命令（🎯），下一条纯文本消息时清除 |
| | `agentMode` | 会话智能体身份：👤 自定义智能体（通过 `/agent <name>`）或 🤖 子智能体类型 |
| | `account` | 渲染状态栏的 Claude 账户：🪪 邮箱本地部分，或来自 `accountLabels` 的别名。遵循 `CLAUDE_CONFIG_DIR`；无 OAuth 登录时隐藏 |
| **信息** | `linesChanged` | 未提交的行增减，包括未跟踪文件（+N -N） |
| | `outputStyle` | 当前输出风格（"default" 时隐藏） |
| | `version` | Claude Code 版本显示 |
| | `vimMode` | Vim 模式（NORMAL/INSERT/VISUAL/VISUAL LINE），禁用 vim 时自动隐藏 |
| | `apiDuration` | API 时间占总会话时间的百分比 |

> ¹ 分别按限额窗口至今的平均速率和最近的速率（5h 取最近 30 分钟，7d 取最近一天）计算，取先耗尽者；因此即使 `pace` 仍为 ⇣，突然的大量使用也会显示。包含其他会话的用量。最近速率需要该小部件已启用同样长的时间。窗口的前 5%（5h 为 15 分钟，7d 约 8 小时）内隐藏。
> ² 若未找到 `~/.codex/auth.json` 则自动隐藏。³ 若未找到 `~/.gemini/oauth_creds.json` 则自动隐藏 —— Gemini CLI 个人层级已于 2026-06-18 停用，改为 Antigravity CLI（企业版仍受支持）。⁴ 若未通过 `ANTHROPIC_BASE_URL` 检测到则自动隐藏。⁵ 需在配置中设置 `"dailyBudget"`。⁶ 高峰 = 工作日 5-11 AM PT；显示到下次切换的倒计时。⁷ 使用 `tagPatterns` 配置（默认 `["v*"]`）；无模式匹配可达标签时自动隐藏。⁸ 若未找到 `~/.gemini/antigravity-cli/antigravity-oauth-token` 则自动隐藏。

国际化：支持英文和韩文（自动检测或通过设置指定）。

## 配置

```bash
# 预设模式
/claude-dashboard:setup compact             # 1 行（默认）
/claude-dashboard:setup normal en pro       # 2 行，英文，Pro 方案
/claude-dashboard:setup detailed ko max     # 6 行，韩文，Max 方案

# 自定义模式：控制小部件顺序和行组成
# 格式："widget1,widget2,...|widget3,widget4,..."（| 分隔行）
/claude-dashboard:setup custom auto max "model,context,cost|projectInfo,todoProgress"
```

**方案差异：**

| 功能 | Max | Pro |
|---------|-----|-----|
| 5 小时限额 + 倒计时 | ✅ | ✅ |
| 7 天所有模型 | ✅ | ❌ |

<details>
<summary><strong>高级配置</strong></summary>

**交互模式：** 不带参数运行 `/claude-dashboard:setup`。最适合预设选择；如需完全控制小部件，请使用直接模式或直接编辑 JSON 文件。

**显示模式预设**（`zaiUsage` 和 `rateLimit*` 根据提供商互斥）：

| 模式 | 行数 | 小部件 |
|------|-------|---------|
| `compact` | 1 | model, context, cost, rateLimit5h/7d/7dSonnet, zaiUsage |
| `normal` | 2 | + projectInfo, sessionId, sessionDuration, burnRate, todoProgress |
| `detailed` | 6 | + depletionTime, configCounts, toolActivity, agentStatus, cacheHit, promptCache, performance, tokenBreakdown, forecast, budget, codexUsage, antigravityUsage, linesChanged, outputStyle, version, peakHours, lastPrompt, vimMode, apiDuration, tagStatus |

**配置文件**（`~/.claude/claude-dashboard.local.json`）：

```json
{
  "language": "auto",
  "plan": "max",
  "displayMode": "custom",
  "lines": [
    ["model", "context", "cost", "rateLimit5h"],
    ["projectInfo", "todoProgress"]
  ],
  "theme": "default",
  "separator": "pipe",
  "dailyBudget": 15,
  "disabledWidgets": [],
  "modPane": "detailed",
  "modBand": "MC$R|BDO",
  "modBandDefault": false,
  "cache": { "ttlSeconds": 60 }
}
```

或者使用预设简写进行快速配置：
```json
{
  "preset": "MC$R|BDO",
  "theme": "tokyoNight",
  "separator": "dot"
}
```

**主题：** `default`（粉彩）/ `minimal`（单色）/ `catppuccin` / `catppuccinLatte`（浅色模式）/ `dracula` / `gruvbox` / `nord` / `tokyoNight` / `solarized`

**分隔符：** `pipe`（│, 默认）/ `space` / `dot`（·）/ `arrow`（›）

**窄终端：** 比终端更宽的行会在小部件之间换到下一行，而不是被 `…` 截断。窗口较矮时，只增加 Claude Code 能显示的行数。需要会传递终端尺寸的 Claude Code 版本；设置 `"wrap": false` 可保持每行只占一行。

**预设快捷方式：** 使用单个字符快速布局 —— `"preset": "MC$R|BDO"`（M=model, C=context, $=cost, R=rateLimit5h, 等）

**预算跟踪：** 设置 `"dailyBudget": 15` 以跟踪每日支出。达到 80% 时显示 ⚠️，达到 95% 时显示 🚨。

**标签状态：** 通过 `"tagPatterns": ["v*", "release-*"]` 自定义 `tagStatus` 模式。默认为 `["v*"]`。当没有模式匹配可达标签时，该小部件会自动隐藏。

**账户标签：** `account` 小部件（`u`）显示 OAuth 邮箱的本地部分；设置 `"accountLabels": { "you@example.com": "Personal" }` 以显示别名。因为配置在 `CLAUDE_CONFIG_DIR` 账户间共享，所以以邮箱为键。不在任何预设中。

**小部件切换：** 将小部件 ID 添加到 `disabledWidgets` 中，以在任何显示模式下隐藏它们。

**Mod 布局：** `modPane`（`/claude-dashboard-pane` 窗格；未设置时，其仪表盘标签会显示用量、上下文、费用和会话的分节概览）和 `modBand`（`/claude-dashboard-band` 条带，默认 = 你的状态栏布局）接受显示模式名称（`compact` / `normal` / `detailed`）、像 `"MC$R|BDO"` 这样的预设字符串，或自定义小部件行，如 `[["model","context"],["sessionIdFull"]]`（与状态栏的 `lines` 相同）。设置 `"modBandDefault": true` 可在会话开始时启用条带。参见 [模组](#模组窗格与条带)。

**颜色图例：** 🟢 0-50% 安全 / 🟡 51-80% 警告 / 🔴 81-100% 临界

</details>

## 命令

### `/claude-dashboard:setup`

配置状态栏显示模式、语言和方案。参见 [配置](#配置)。

### `/claude-dashboard:check-usage`

一次性检查所有 AI CLI（Claude、Codex、Gemini、Antigravity、z.ai）的用量限制，并获取关于哪个 CLI 剩余容量最多的建议。

```bash
/claude-dashboard:check-usage              # 交互式彩色输出
/claude-dashboard:check-usage --json       # 用于脚本的 JSON 输出
/claude-dashboard:check-usage --lang ko    # 指定语言
```

![check-usage](images/check-usage.png)

### `/claude-dashboard:setup-alias`

添加一个 `check-ai` shell 别名，以便从终端快速检查所有 AI CLI 的用量。支持 macOS/Linux（zsh/bash）和 Windows（PowerShell）。

```bash
/claude-dashboard:setup-alias
```

设置后：
```bash
check-ai          # 美观输出
check-ai --json   # 用于脚本的 JSON 输出
```

### `/claude-dashboard:update`

修复或验证 statusLine shim。通常不需要 — 在 `/plugin update` 之后，状态栏会自动获取新版本。如果您的 hooks 已禁用或状态栏停止更新，请使用此命令。

```bash
/claude-dashboard:update
```

## 模组（窗格与条带）

claude-dashboard 同时以 Claude Code **模组**（函数钩子插件，早期预览版，已在 Claude Code 2.1.289 上测试）的形式提供。它捆绑在同一个插件内（`hooks/hooks.json` → `"modules": ["../dist/mod.js"]`），因此无需额外安装。模组仅在终端和桌面 Code 标签页中渲染（不在 VS Code 面板中，也不在 `claude -p` 中）。

| 命令 | 功能 |
|---------|--------------|
| `/claude-dashboard-pane [on\|off\|dashboard\|turns\|agents\|files\|todos\|errors\|bg]` | 在对话记录旁打开或关闭一个窗格（不带参数则切换，保留上次视图）。指定视图名会以该视图打开窗格，或就地切换已打开的窗格。默认视图 `dashboard` 使用 `modPane` 布局（默认 `detailed`）。 |
| `/claude-dashboard-band [on\|off]` | 在提示词上方绘制仪表盘，并**仅本次会话**隐藏状态栏（`settings.json` 不受影响）。布局来自 `modBand`（默认 = 你的状态栏布局）。 |

**窗格视图**（`/claude-dashboard-pane <view>`）：

窗格有一个标签栏（`1: Dash  2: Turns  3: Agents  4: Files  5: Todos  6: Errors  7: Bg`）：点击标签，或聚焦窗格（点击它或 `ctrl+x tab`）后按对应数字，或用 Tab / 方向键移动后按 Enter。Esc 返回提示词。`/claude-dashboard-pane <view>` 从提示词处以同样方式切换。

| 视图 | 显示内容 |
|------|-------|
| `dashboard` | 分块概览（用量仪表、上下文及其构成（消息、工具、MCP、记忆文件、技能等）、费用、会话；处于错误状态的其他 CLI 排除在外），或设置 `modPane` 时显示其小部件行（默认视图；每 60 秒刷新） |
| `turns` | 每行一条用户提示词，最新在前（最近 20 条）：`#N HH:MM prompt elapsed ↑in ↓out 🔧tools 🤖agents`，表头附带每轮 token 走势图。斜杠命令显示为 `/name args`，shell 输入显示为 `!cmd`；技能主体、任务通知和命令输出排除。仅显示 token，不含 $ |
| `agents` | 本次会话的子智能体（最近活跃的 20 个）：类型、真实模型、描述、耗时、工具数、当前运行工具。运行中排前，`✓` 已完成，`? stale` = 已运行但 10 分钟内无对话记录写入 |
| `files` | 本次会话中由 Edit/Write/MultiEdit/NotebookEdit 写入的文件（仅成功结果，主线程 + 子智能体）：项目相对路径、数量、来源（`main`、`+N agents`）。最多 30 条 |
| `todos` | 完整的 TodoWrite / 任务列表，含 ✓ / ▶ / ○。较新的模型默认不提供待办工具（Claude Code ≥ 2.1.233），因此除非设置 `CLAUDE_CODE_ENABLE_TODO_TOOLS=1`，否则列表为空 |
| `errors` | 失败的工具调用，最新在前（15 条）：时间、`tool(target)`、首行错误信息；🚫 表示权限拒绝和阻塞 |
| `bg` | `run_in_background` 的 Bash 任务和异步智能体，从启动到完成通知；运行中排前，若会话空闲 10 分钟且无完成通知则显示 `? stale` |

所选视图仅在本次会话中保留（新会话回到 `dashboard`）。非 dashboard 视图每 10 秒及每次会话测量时刷新。未包含：智能体团队/队友、桌面应用计划工具、每轮 $ 费用、点击跳转。

```json
{
  "modPane": "detailed",
  "modBand": "MC$R|BDO",
  "modBandDefault": true
}
```

- `modPane` / `modBand` 接受显示模式名（`compact` / `normal` / `detailed`）、预设字符串或自定义小部件行（`[["model","context"],["sessionIdFull"]]`）。未知小部件 id 被丢弃；若无剩余则使用默认值。`modBandDefault: true` 会在会话开始时启用条带。
- 交互式 `/claude-dashboard:setup` 会询问你希望如何使用模组仪表盘（仅状态栏、通过窗格预览、用条带替换、或两者兼有）并写入这些键；重跑 setup 时会保留未询问的键。
- **隐藏机制：** 条带写入一个按会话的心跳标记（`~/.cache/claude-dashboard/band-<sessionId>`），每次渲染时刷新（最多每 60 秒），180 秒后忽略。关闭时及会话结束时删除，因此若模组停止，状态栏会在 3 分钟内自行恢复。
- 主题、语言和 `disabledWidgets` 遵循你的常规配置。`cacheHit`、`tokenBreakdown` 和 `performance` 在窗格和条带中隐藏（模组 API 无按请求的缓存用量）。
- 数据来自模组 API（上下文、速率限制、以及 Claude Code 推送的费用）和未修改的渲染器 `dist/index.js`，以子进程方式运行。

## 故障排除

<details>
<summary><strong>状态栏未显示</strong></summary>

1. 检查插件是否已安装：`/plugin list`
2. 验证 `settings.json` 中是否有指向 `plugins/data/claude-dashboard-claude-dashboard/statusline.mjs` 的 `statusLine` 条目
3. 如果仍未显示，请尝试重启 Claude Code

</details>

<details>
<summary><strong>速率限制显示 ⚠️</strong></summary>

- API token 可能已过期，请重新登录 Claude Code
- 网络问题，请检查互联网连接
- API 速率受限，请等待缓存刷新（`cache.ttlSeconds`，默认 300 秒）

</details>

<details>
<summary><strong>多个账户 (CLAUDE_CONFIG_DIR)</strong></summary>

当设置 `CLAUDE_CONFIG_DIR` 时，Claude Code 会将其整个配置目录（凭据、设置和历史记录）移动。这就是两个账户并行运行的方式：

```bash
# Personal Max account, kept separate from the default ~/.claude
CLAUDE_CONFIG_DIR=~/.claude-max claude
```

状态栏遵循相同的变量，因此每个会话都会显示实际渲染它的账户。如果未设置，则像以前一样使用默认的 `~/.claude`。添加 `account` 小部件（`u`）查看会话所在的账户 — 请参阅上面的**账户标签**以获取别名。

注意：

- 该变量必须是单个目录路径，并且必须导出到会话中。
- 在 macOS 上，OAuth token 来自 Keychain，其中为所有账户保存了一个条目 — `CLAUDE_CONFIG_DIR` 分离 `settings.json` 和 `history.jsonl` 的读取，但速率限制 API 调用使用 Keychain 保存的任何 OAuth token。
- `/claude-dashboard:setup` 和 `/claude-dashboard:update` 将状态栏注册到会话的配置目录（如果设置了 `$CLAUDE_CONFIG_DIR`，则使用它，否则使用 `~/.claude`）— 每个账户运行一次。仪表盘自身的显示配置 `~/.claude/claude-dashboard.local.json` 在账户之间有意共享。

</details>

<details>
<summary><strong>错误的语言</strong></summary>

使用显式语言运行设置：

```
/claude-dashboard:setup normal ko  # Korean
/claude-dashboard:setup normal en  # English
```

</details>

<details>
<summary><strong>缓存问题</strong></summary>

API 响应缓存存储在 `~/.cache/claude-dashboard/` 中。要清除：

```bash
rm -rf ~/.cache/claude-dashboard/
```

缓存文件在 1 小时后自动清理。

</details>

## 开发

```bash
npm install && npm run build
```

详情请参阅 [CONTRIBUTING.md](CONTRIBUTING.md)。

## Star 历史

[![Star History Chart](https://star-history.dera.page/svg?repos=uppinote20/claude-dashboard&type=Date)](https://star-history.dera.page/#uppinote20/claude-dashboard&Date)

## ☕ 支持

如果这个插件对你有用，欢迎支持开发：

<div style="display: flex; gap: 20px; align-items: center;">
  <a href="https://ko-fi.com/uppinote" target="_blank">
    <img src="https://storage.ko-fi.com/cdn/kofi5.png" alt="Buy Me a Coffee at ko-fi.com" style="height:60px; width:217px;">
  </a>
  <a href="https://www.buymeacoffee.com/uppinote" target="_blank">
    <img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" style="height:60px; width:217px;">
  </a>
</div>

## 许可证

MIT

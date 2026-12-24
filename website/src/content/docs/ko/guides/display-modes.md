---
title: 디스플레이 모드
description: compact, normal, detailed 모드 설명
sidebar:
  order: 1
---

claude-dashboard는 세 가지 프리셋 디스플레이 모드와 커스텀 모드를 제공합니다. 각 모드는 이전 모드에 줄을 추가하는 방식(additive)으로 구성되어 있어, 위젯의 위치가 모드 간에 일관되게 유지됩니다.

## Compact (1줄, 기본값)

핵심 지표만 한 줄로 표시합니다.

```
/claude-dashboard:setup compact
```

**포함 위젯:** model, context, cost, rateLimit5h, rateLimit7d, rateLimit7dSonnet, rateLimit7dFable, spendLimit, zaiUsage

> `peakHours`는 detailed 모드(5줄)에서만 기본 포함됩니다. 프리셋 단축키(`p`)로 다른 모드에도 추가할 수 있습니다.

```
◆ Opus 5.5(X) │ ██░░ 80% │ $1.25 │ 5h: 42% │ 7d: 69%
```

> `rateLimit*` 위젯과 `zaiUsage` 위젯은 프로바이더에 따라 자동으로 표시됩니다 (상호 배타적).

## Normal (2줄)

Compact의 모든 위젯에 프로젝트 정보와 세션 관련 위젯을 추가합니다.

```
/claude-dashboard:setup normal
```

**1줄:** model, context, cost, rateLimit5h, rateLimit7d, rateLimit7dSonnet, rateLimit7dFable, spendLimit, zaiUsage<br/>
**2줄:** projectInfo, sessionId, sessionDuration, burnRate, todoProgress

```
◆ Opus 5.5(X) │ ██░░ 80% │ $1.25 │ 5h: 42% │ 7d: 69%
📁 project (main ↑3) │ 🔑 abc123 │ ⏱ 45m │ 🔥 5K/m │ ✓ 3/5
```

## Detailed (6줄)

모든 위젯을 포함하는 전체 대시보드입니다.

```
/claude-dashboard:setup detailed
```

**1줄:** model, context, cost, rateLimit5h, rateLimit7d, rateLimit7dSonnet, rateLimit7dFable, spendLimit, zaiUsage<br/>
**2줄:** projectInfo, sessionName, sessionId, sessionDuration, burnRate, tokenSpeed, depletionTime, todoProgress<br/>
**3줄:** configCounts, toolActivity, agentStatus, cacheHit, promptCache, performance<br/>
**4줄:** tokenBreakdown, forecast, budget, todayCost<br/>
**5줄:** codexUsage, antigravityUsage, linesChanged, outputStyle, version, peakHours<br/>
**6줄:** lastPrompt, vimMode, apiDuration, tagStatus

```
◆ Opus 5.5(X) │ ██░░ 80% │ $1.25 │ 5h: 42% │ 7d: 69%
📁 project (main ↑3) │ » feature-auth │ 🔑 abc123 │ ⏱ 45m │ 🔥 5K/m │ ⚡ 67 tok/s │ ⏳ 2h │ ✓ 3/5
CLAUDE.md: 2 │ ⚙️ Read(app.ts) (12 done) │ 🤖 Agent: 1 │ 📦 85% │ 🟢 72%
📊 In 30K · Out 8K │ 📈 ~$8/h │ 💵 $5/$15 │ 💰 오늘: $4.83
🔷 codex │ 💎 gemini │ 🪐️ antigravity │ +156 -23 │ concise │ v1.0.80 │ 비피크 (23h9m)
💬 14:32 미들웨어 인증 버그 수정해줘 │ NORMAL │ API 42% │ 🏷 v1.2.3 +5
```

## Custom (사용자 정의)

위젯의 순서와 줄 구성을 직접 제어할 수 있습니다.

```bash
/claude-dashboard:setup custom auto max "model,context,cost|projectInfo,todoProgress"
```

`|`로 줄을 구분하고, 쉼표로 위젯을 나열합니다. 사용 가능한 위젯은 [위젯](/ko/guides/widgets/) 페이지를 참고하세요.

## 언어 및 플랜 설정

모든 모드에서 언어와 플랜을 지정할 수 있습니다:

```bash
/claude-dashboard:setup compact en pro    # 영어, Pro 플랜
/claude-dashboard:setup normal ko max     # 한국어, Max 플랜
/claude-dashboard:setup detailed          # 자동 언어, 기본 Max 플랜
```

## 좁은 터미널

터미널보다 긴 줄은 다음 줄로 이어집니다. 위젯 사이에서만 나누고 위젯 안은 자르지 않습니다:

```
◆ Opus 5.6(M) │ ████░░░░░░ │ 42% │ 420K/1.0M │ $12.34 │ 5h: 62% (1h59m)
7d: 35% (2d23h)
```

Claude Code가 보여 주는 상태줄의 줄 수에는 한도가 있고, 창이 낮을수록 적습니다. 설정한 줄마다 최소 한 줄은 유지하고, 남는 줄을 위쪽부터 필요한 줄에 나눠 줍니다. 받지 못한 줄은 전처럼 끝이 `…`로 잘립니다.

상태줄에 터미널 크기를 넘겨주는 Claude Code 버전이 필요합니다. 항상 한 줄씩만 표시하려면 설정에 `"wrap": false`를 넣으세요.

## 멀티 프로바이더 지원

z.ai/ZHIPU, Codex, Gemini, Antigravity가 설치되어 있으면 자동으로 감지되어 해당 위젯이 표시됩니다. `rateLimit*` 위젯과 `zaiUsage` 위젯은 현재 프로바이더에 따라 상호 배타적으로 동작합니다.

---
title: 위젯
description: 사용 가능한 모든 위젯 목록
sidebar:
  order: 2
---

claude-dashboard는 54개의 위젯을 제공합니다. 각 위젯은 독립적으로 데이터를 가져오고 렌더링하며, 데이터를 가져올 수 없는 경우 자동으로 숨겨집니다.

## Core

| 위젯 | ID | 설명 |
|------|-----|------|
| 모델 | `model` | 모델 이름·버전과 이모지(예: `Opus 5.5`), Opus/Sonnet/Fable effort 수준(MAX/X/H/M/L), Opus 빠른 모드(↯) |
| 컨텍스트 | `context` | 프로그레스 바, 백분율, 토큰 수 (🟢 0-50% / 🟡 51-80% / 🔴 81-100%) |
| 컨텍스트 바 | `contextBar` | 프로그레스 바만 (`context`의 서브 위젯) |
| 컨텍스트 백분율 | `contextPercentage` | 백분율만 (`context`의 서브 위젯) |
| 컨텍스트 사용량 | `contextUsage` | 토큰 수만 (예: `306K/400K`, `context`의 서브 위젯). 분모는 백분율의 기준 창: Claude Code 2.1.336부터 auto-compact 창, auto-compact가 꺼져 있으면 전체 창 |
| 비용 | `cost` | 세션 비용 (USD) |
| 프로젝트 정보 | `projectInfo` | 디렉토리 + git 브랜치 (클릭 가능한 OSC8 링크) + ahead/behind (↑↓), CWD가 프로젝트 루트와 다를 때 하위 경로 표시, worktree 표시기 (🌳, `git worktree`로 만든 것 포함) |
| PR | `pullRequest` | 현재 브랜치의 열린 PR(GitLab은 MR)을 클릭 가능한 링크와 리뷰 상태로 표시: `PR #1234 ✓` 승인 / `✗` 변경 요청 / `○` 대기 / `초안`. `pr` 필드 사용, Claude Code ≥ 2.1.145. 열린 PR이 없거나 mod의 pane·band에서는 숨김. 프리셋에 없으며 `o`로 추가 |

## Rate Limits

| 위젯 | ID | 설명 |
|------|-----|------|
| 5시간 제한 | `rateLimit5h` | 5시간 사용량 및 리셋 카운트다운. 인증된 Ultra 계정은 5시간 한도가 없어 숨김. API 키·Bedrock/Vertex/Foundry·gateway 세션에서도 숨김 |
| 7일 제한 | `rateLimit7d` | 7일 사용량 (Pro/Max/Ultra) |
| 7일 Sonnet 제한 | `rateLimit7dSonnet` | 7일 Sonnet 사용량 (Max 전용) — ~2026-06 지원 중단: Sonnet 5 출시로 통합 주간 버킷에 병합, API가 null을 반환하는 동안 숨김 |
| 7일 Fable 제한 | `rateLimit7dFable` | 7일 Fable 사용량 (Max/Ultra) — API `limits[]` 배열에서만 오는 Fable 전용 주간 한도, 계정에 Fable cap이 없으면 숨김 |
| 지출 한도 | `spendLimit` | Claude apps gateway의 지출 한도: 퍼센트, 보고된 금액, 리셋 카운트다운 (`rate_limits.spend_limit`, Claude Code ≥ 2.1.251). 그 외에는 숨김 |

## Session

| 위젯 | ID | 설명 |
|------|-----|------|
| 세션 ID | `sessionId` | 세션 ID (8자 축약) |
| 세션 ID (전체) | `sessionIdFull` | 세션 ID (전체 UUID) |
| 세션명 | `sessionName` | /rename 명령의 세션 이름 |
| 세션 시간 | `sessionDuration` | 세션 지속 시간 |
| 마지막 프롬프트 | `lastPrompt` | 마지막 사용자 프롬프트와 타임스탬프 |
| 설정 카운트 | `configCounts` | CLAUDE.md, AGENTS.md, rules, MCPs, hooks, +Dirs 개수 |

## Activity

| 위젯 | ID | 설명 |
|------|-----|------|
| 도구 활동 | `toolActivity` | 실행 중/완료된 도구 및 대상 표시 (예: `Read(app.ts)`, `Bash(npm test)`) |
| 에이전트 상태 | `agentStatus` | 실행 중인 서브에이전트(백그라운드 포함), 확인 가능한 경우 모델, 시작 후 지난 시간 (예: `Explore(Opus): Searching codebase 2m05s`) |
| TODO 진행률 | `todoProgress` | TODO 완료율. 최신 모델은 할 일 도구가 기본으로 꺼져 있어(Claude Code ≥ 2.1.233) `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` 없이는 숨김 |

## Analytics

| 위젯 | ID | 설명 |
|------|-----|------|
| 번 레이트 | `burnRate` | 분당 토큰 소비량, 세션 평균 (input + cache write + output) |
| 토큰 속도 | `tokenSpeed` | 출력 토큰 생성 속도 (세션 평균) |
| 최근 응답 속도 | `tokenSpeedLast` | 가장 최근 응답 하나의 출력 토큰 생성 속도 |
| 캐시 히트율 | `cacheHit` | 캐시 히트율 백분율 (마지막 요청 기준) |
| 프롬프트 캐시 | `promptCache` | 세션 프롬프트 캐시 상태: ♨️ warm + 만료까지 남은 시간 / ❄️ cold, 히트율, 미스 횟수 (Claude Code 2.1.251 이상) |
| 프롬프트 캐시 상태 | `promptCacheState` | warm/cold 아이콘 + 남은 시간만 (`promptCache`의 서브 위젯) |
| 프롬프트 캐시 히트율 | `promptCacheHit` | 세션 캐시 히트율만 (`promptCache`의 서브 위젯) |
| 프롬프트 캐시 미스 | `promptCacheMisses` | 미스 횟수만 (`promptCache`의 서브 위젯) |
| 프롬프트 캐시 상세 | `promptCacheDetail` | 캐시 미스로 다시 쓴 토큰 수와 마지막 원인 (`miss 45K (도구 변경)`), 캐시가 식었을 때 다음 요청이 다시 캐시할 토큰 수 (`❄️ 120K 재캐시 예정`) |
| 고갈 시간 | `depletionTime` | 지금 속도로 5시간/7일 한도 중 먼저 소진되는 시점까지 남은 시간. 리셋보다 먼저 소진될 때만 표시 [1] |
| 소진 페이스 | `pace` | 5시간/7일 한도를 고르게 쓸 때보다 앞서거나(⇡) 뒤처진(⇣) 정도 (예: `페이스: 5시간 ⇡40% 7일 ⇣8%`). 사용률에서 창의 경과 비율을 뺀 값(포인트). 프리셋에 없으며 `r`로 추가 |

## Multi-CLI

| 위젯 | ID | 설명 |
|------|-----|------|
| Codex 사용량 | `codexUsage` | OpenAI Codex CLI 사용량 (미설치 시 자동 숨김)[2] |
| Gemini 사용량 | `geminiUsage` | Google Gemini CLI - 현재 모델 (미설치 시 자동 숨김, 종료된 개인 요금제도 숨김. `detailed`에는 없음)[3] |
| Gemini 전체 | `geminiUsageAll` | Google Gemini CLI - 전체 모델 (미설치 시 자동 숨김)[3] |
| Antigravity 사용량 | `antigravityUsage` | Google Antigravity CLI — 모델 패밀리별 주간 quota 그룹 (Gemini / Claude+GPT), 미설치 시 자동 숨김[4] |
| Antigravity 전체 | `antigravityUsageAll` | Google Antigravity CLI — 모델별 quota 상세, 미설치 시 자동 숨김[4] |
| z.ai 사용량 | `zaiUsage` | z.ai/ZHIPU 사용량 (z.ai 미사용 시 자동 숨김)[5] |

## Insights

| 위젯 | ID | 설명 |
|------|-----|------|
| 토큰 분석 | `tokenBreakdown` | 입력/출력/캐시 쓰기/캐시 읽기 토큰 분석 |
| 성능 배지 | `performance` | 복합 효율성 배지 (캐시 히트율 + 출력 비율) |
| 비용 예측 | `forecast` | 세션 속도 기반 시간당 예상 비용 |
| 예산 | `budget` | 일일 지출 vs 설정된 예산 한도[6] |
| 오늘의 비용 | `todayCost` | 오늘 전체 세션 누적 비용 |

## Info

| 위젯 | ID | 설명 |
|------|-----|------|
| 버전 | `version` | Claude Code 버전 표시 |
| 변경 줄 수 | `linesChanged` | 추가/삭제된 줄 수, untracked 파일 포함 (예: `+156 -23`) |
| 출력 스타일 | `outputStyle` | 현재 출력 스타일 (기본값일 때 숨김) |
| Vim 모드 | `vimMode` | Vim 모드 (NORMAL/INSERT/VISUAL/VISUAL LINE), vim 비활성화 시 숨김 |
| API 비율 | `apiDuration` | 세션 시간 중 API 대기 비율 |

## Status

| 위젯 | ID | 설명 |
|------|-----|------|
| 피크 시간 | `peakHours` | 피크 시간 표시 및 카운트다운 ([PeakClaude 기반](https://github.com/pforret/PeakClaude))[7] |
| 태그 상태 | `tagStatus` | 매칭된 git 태그로부터의 커밋 수 (기본 패턴 `v*`, `tagPatterns`로 설정) |
| 슬래시 명령 | `slashCommand` | 현재 턴을 시작한 slash command 표시 (🎯), 다음 일반 메시지에 자동 해제 |
| 에이전트 모드 | `agentMode` | 현재 세션의 에이전트 정체성: 👤 커스텀 에이전트(`/agent <name>`) 또는 🤖 서브에이전트 타입 |
| 계정 | `account` | 상태줄을 그리는 Claude 계정: 🪪 이메일 `@` 앞부분, 또는 `accountLabels`의 별칭. `CLAUDE_CONFIG_DIR`를 따르며 OAuth 로그인이 없으면 숨김 |

## 참고 사항

1. 한도 창이 시작된 뒤의 평균 속도와 최근 속도(5시간은 최근 30분, 7일은 최근 하루) 중 먼저 소진되는 쪽으로 계산합니다. 그래서 `pace`가 아직 ⇣여도 갑자기 많이 쓰면 표시됩니다. 다른 세션의 사용량도 반영합니다. 최근 속도는 위젯을 그만큼 켜 둔 뒤부터 쓸 수 있습니다. 창의 첫 5%(5시간은 15분, 7일은 약 8시간) 동안은 숨깁니다.
2. `~/.codex/auth.json`이 없으면 자동 숨김됩니다.
3. `~/.gemini/oauth_creds.json`이 없으면 자동 숨김됩니다. (Gemini CLI 개인 티어는 2026-06-18 종료, enterprise는 계속 지원)
4. `~/.gemini/antigravity-cli/antigravity-oauth-token` 파일이 없으면 자동 숨김됩니다.
5. `ANTHROPIC_BASE_URL`을 통해 z.ai가 감지되지 않으면 자동 숨김됩니다.
6. 설정 파일에 `"dailyBudget"` 값이 필요합니다.
7. 피크 = 평일 5-11 AM PT; 다음 전환까지 카운트다운을 표시합니다.

## 다국어 지원

영어와 한국어를 지원하며, 시스템 언어를 자동 감지하거나 설정 시 직접 지정할 수 있습니다.

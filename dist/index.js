#!/usr/bin/env node

// scripts/statusline.ts
import { readFile as readFile14, stat as stat15 } from "fs/promises";
import { join as join9 } from "path";
import { homedir as homedir4 } from "os";

// scripts/types.ts
var DISPLAY_PRESETS = {
  compact: [
    ["model", "context", "cost", "rateLimit5h", "rateLimit7d", "rateLimit7dSonnet", "rateLimit7dFable", "spendLimit", "zaiUsage"]
  ],
  normal: [
    ["model", "context", "cost", "rateLimit5h", "rateLimit7d", "rateLimit7dSonnet", "rateLimit7dFable", "spendLimit", "zaiUsage"],
    ["projectInfo", "sessionId", "sessionDuration", "burnRate", "todoProgress"]
  ],
  detailed: [
    ["model", "context", "cost", "rateLimit5h", "rateLimit7d", "rateLimit7dSonnet", "rateLimit7dFable", "spendLimit", "zaiUsage"],
    ["projectInfo", "sessionName", "sessionId", "sessionDuration", "burnRate", "tokenSpeed", "depletionTime", "todoProgress"],
    ["configCounts", "toolActivity", "agentStatus", "cacheHit", "promptCache", "performance"],
    ["tokenBreakdown", "forecast", "budget", "todayCost"],
    ["codexUsage", "antigravityUsage", "linesChanged", "outputStyle", "version", "peakHours"],
    ["lastPrompt", "vimMode", "apiDuration", "tagStatus"]
  ]
};
var PRESET_CHAR_MAP = {
  M: "model",
  C: "context",
  b: "contextBar",
  "%": "contextPercentage",
  "#": "contextUsage",
  $: "cost",
  R: "rateLimit5h",
  "7": "rateLimit7d",
  S: "rateLimit7dSonnet",
  f: "rateLimit7dFable",
  s: "spendLimit",
  P: "projectInfo",
  o: "pullRequest",
  I: "sessionId",
  D: "sessionDuration",
  T: "toolActivity",
  A: "agentStatus",
  O: "todoProgress",
  B: "burnRate",
  E: "depletionTime",
  r: "pace",
  H: "cacheHit",
  c: "promptCache",
  w: "promptCacheState",
  h: "promptCacheHit",
  x: "promptCacheMisses",
  d: "promptCacheDetail",
  X: "codexUsage",
  G: "geminiUsage",
  "^": "antigravityUsage",
  Z: "zaiUsage",
  K: "configCounts",
  N: "tokenBreakdown",
  F: "performance",
  W: "forecast",
  U: "budget",
  V: "version",
  L: "linesChanged",
  Y: "outputStyle",
  Q: "tokenSpeed",
  q: "tokenSpeedLast",
  J: "sessionName",
  "@": "todayCost",
  "?": "lastPrompt",
  m: "vimMode",
  a: "apiDuration",
  p: "peakHours",
  t: "tagStatus",
  "/": "slashCommand",
  g: "agentMode",
  u: "account"
};
function parsePreset(preset) {
  return preset.split("|").map(
    (line) => [...line].map((ch) => PRESET_CHAR_MAP[ch]).filter((id) => id !== void 0)
  ).filter((line) => line.length > 0);
}
var DEFAULT_CONFIG = {
  language: "auto",
  plan: "max",
  displayMode: "compact",
  cache: {
    ttlSeconds: 300
  }
};
var NEGATIVE_CACHE_SECONDS = 30;

// scripts/utils/colors.ts
var THEMES = {
  default: {
    dim: "\x1B[2m",
    bold: "\x1B[1m",
    model: "\x1B[38;5;117m",
    // pastelCyan
    folder: "\x1B[38;5;222m",
    // pastelYellow
    branch: "\x1B[38;5;218m",
    // pastelPink
    safe: "\x1B[38;5;151m",
    // pastelGreen
    warning: "\x1B[38;5;222m",
    // pastelYellow
    danger: "\x1B[38;5;210m",
    // pastelRed
    secondary: "\x1B[38;5;249m",
    // pastelGray
    accent: "\x1B[38;5;222m",
    // pastelYellow
    info: "\x1B[38;5;117m",
    // pastelCyan
    barFilled: "\x1B[32m",
    // green
    barEmpty: "\x1B[90m",
    // gray
    red: "\x1B[31m",
    green: "\x1B[32m",
    yellow: "\x1B[33m",
    blue: "\x1B[34m",
    magenta: "\x1B[35m",
    cyan: "\x1B[36m",
    white: "\x1B[37m",
    gray: "\x1B[90m"
  },
  minimal: {
    dim: "\x1B[2m",
    bold: "\x1B[1m",
    model: "\x1B[37m",
    // white
    folder: "\x1B[37m",
    // white
    branch: "\x1B[37m",
    // white
    safe: "\x1B[90m",
    // gray
    warning: "\x1B[37m",
    // white
    danger: "\x1B[1;37m",
    // bold white
    secondary: "\x1B[90m",
    // gray
    accent: "\x1B[37m",
    // white
    info: "\x1B[37m",
    // white
    barFilled: "\x1B[37m",
    // white
    barEmpty: "\x1B[90m",
    // gray
    red: "\x1B[37m",
    green: "\x1B[37m",
    yellow: "\x1B[37m",
    blue: "\x1B[37m",
    magenta: "\x1B[37m",
    cyan: "\x1B[37m",
    white: "\x1B[37m",
    gray: "\x1B[90m"
  },
  catppuccin: {
    dim: "\x1B[2m",
    bold: "\x1B[1m",
    model: "\x1B[38;2;137;180;250m",
    // #89b4fa blue
    folder: "\x1B[38;2;249;226;175m",
    // #f9e2af yellow
    branch: "\x1B[38;2;245;194;231m",
    // #f5c2e7 pink
    safe: "\x1B[38;2;166;227;161m",
    // #a6e3a1 green
    warning: "\x1B[38;2;250;179;135m",
    // #fab387 peach
    danger: "\x1B[38;2;243;139;168m",
    // #f38ba8 red
    secondary: "\x1B[38;2;127;132;156m",
    // #7f849c overlay1
    accent: "\x1B[38;2;250;179;135m",
    // #fab387 peach
    info: "\x1B[38;2;116;199;236m",
    // #74c7ec sapphire
    barFilled: "\x1B[38;2;166;227;161m",
    // #a6e3a1 green
    barEmpty: "\x1B[38;2;88;91;112m",
    // #585b70 surface2
    red: "\x1B[38;2;243;139;168m",
    green: "\x1B[38;2;166;227;161m",
    yellow: "\x1B[38;2;249;226;175m",
    blue: "\x1B[38;2;137;180;250m",
    magenta: "\x1B[38;2;203;166;247m",
    cyan: "\x1B[38;2;148;226;213m",
    white: "\x1B[38;2;205;214;244m",
    gray: "\x1B[38;2;127;132;156m"
  },
  catppuccinLatte: {
    dim: "\x1B[2m",
    bold: "\x1B[1m",
    model: "\x1B[38;2;30;102;245m",
    // #1e66f5 blue
    folder: "\x1B[38;2;223;142;29m",
    // #df8e1d yellow
    branch: "\x1B[38;2;234;118;203m",
    // #ea76cb pink
    safe: "\x1B[38;2;64;160;43m",
    // #40a02b green
    warning: "\x1B[38;2;254;100;11m",
    // #fe640b peach
    danger: "\x1B[38;2;210;15;57m",
    // #d20f39 red
    secondary: "\x1B[38;2;140;143;161m",
    // #8c8fa1 overlay1
    accent: "\x1B[38;2;254;100;11m",
    // #fe640b peach
    info: "\x1B[38;2;32;159;181m",
    // #209fb5 sapphire
    barFilled: "\x1B[38;2;64;160;43m",
    // #40a02b green
    barEmpty: "\x1B[38;2;188;192;204m",
    // #bcc0cc surface1
    red: "\x1B[38;2;210;15;57m",
    green: "\x1B[38;2;64;160;43m",
    yellow: "\x1B[38;2;223;142;29m",
    blue: "\x1B[38;2;30;102;245m",
    magenta: "\x1B[38;2;136;57;239m",
    // #8839ef mauve
    cyan: "\x1B[38;2;23;146;153m",
    // #179299 teal
    white: "\x1B[38;2;76;79;105m",
    // #4c4f69 text
    gray: "\x1B[38;2;140;143;161m"
  },
  gruvbox: {
    dim: "\x1B[2m",
    bold: "\x1B[1m",
    model: "\x1B[38;2;215;153;33m",
    // #d79921 yellow
    folder: "\x1B[38;2;250;189;47m",
    // #fabd2f bright yellow
    branch: "\x1B[38;2;211;134;155m",
    // #d3869b purple
    safe: "\x1B[38;2;184;187;38m",
    // #b8bb26 green
    warning: "\x1B[38;2;250;189;47m",
    // #fabd2f yellow
    danger: "\x1B[38;2;204;36;29m",
    // #cc241d red
    secondary: "\x1B[38;2;168;153;132m",
    // #a89984 gray
    accent: "\x1B[38;2;250;189;47m",
    // #fabd2f yellow
    info: "\x1B[38;2;131;165;152m",
    // #83a598 blue
    barFilled: "\x1B[38;2;184;187;38m",
    // #b8bb26 green
    barEmpty: "\x1B[38;2;80;73;69m",
    // #504945 dark gray
    red: "\x1B[38;2;204;36;29m",
    green: "\x1B[38;2;184;187;38m",
    yellow: "\x1B[38;2;250;189;47m",
    blue: "\x1B[38;2;131;165;152m",
    magenta: "\x1B[38;2;211;134;155m",
    cyan: "\x1B[38;2;142;192;124m",
    white: "\x1B[38;2;235;219;178m",
    gray: "\x1B[38;2;168;153;132m"
  },
  dracula: {
    dim: "\x1B[2m",
    bold: "\x1B[1m",
    model: "\x1B[38;2;189;147;249m",
    // #bd93f9 purple
    folder: "\x1B[38;2;255;184;108m",
    // #ffb86c orange
    branch: "\x1B[38;2;255;121;198m",
    // #ff79c6 pink
    safe: "\x1B[38;2;80;250;123m",
    // #50fa7b green
    warning: "\x1B[38;2;241;250;140m",
    // #f1fa8c yellow
    danger: "\x1B[38;2;255;85;85m",
    // #ff5555 red
    secondary: "\x1B[38;2;98;114;164m",
    // #6272a4 comment
    accent: "\x1B[38;2;255;184;108m",
    // #ffb86c orange
    info: "\x1B[38;2;139;233;253m",
    // #8be9fd cyan
    barFilled: "\x1B[38;2;80;250;123m",
    // #50fa7b green
    barEmpty: "\x1B[38;2;68;71;90m",
    // #44475a current line
    red: "\x1B[38;2;255;85;85m",
    green: "\x1B[38;2;80;250;123m",
    yellow: "\x1B[38;2;241;250;140m",
    blue: "\x1B[38;2;189;147;249m",
    magenta: "\x1B[38;2;255;121;198m",
    cyan: "\x1B[38;2;139;233;253m",
    white: "\x1B[38;2;248;248;242m",
    gray: "\x1B[38;2;98;114;164m"
  },
  nord: {
    dim: "\x1B[2m",
    bold: "\x1B[1m",
    model: "\x1B[38;2;136;192;208m",
    // #88c0d0 frost cyan
    folder: "\x1B[38;2;235;203;139m",
    // #ebcb8b yellow
    branch: "\x1B[38;2;180;142;173m",
    // #b48ead purple
    safe: "\x1B[38;2;163;190;140m",
    // #a3be8c green
    warning: "\x1B[38;2;235;203;139m",
    // #ebcb8b yellow
    danger: "\x1B[38;2;191;97;106m",
    // #bf616a red
    secondary: "\x1B[38;2;76;86;106m",
    // #4c566a polar night
    accent: "\x1B[38;2;208;135;112m",
    // #d08770 orange
    info: "\x1B[38;2;129;161;193m",
    // #81a1c1 frost blue
    barFilled: "\x1B[38;2;163;190;140m",
    // #a3be8c green
    barEmpty: "\x1B[38;2;67;76;94m",
    // #434c5e polar night
    red: "\x1B[38;2;191;97;106m",
    green: "\x1B[38;2;163;190;140m",
    yellow: "\x1B[38;2;235;203;139m",
    blue: "\x1B[38;2;129;161;193m",
    magenta: "\x1B[38;2;180;142;173m",
    cyan: "\x1B[38;2;136;192;208m",
    white: "\x1B[38;2;236;239;244m",
    gray: "\x1B[38;2;76;86;106m"
  },
  tokyoNight: {
    dim: "\x1B[2m",
    bold: "\x1B[1m",
    model: "\x1B[38;2;122;162;247m",
    // #7aa2f7 blue
    folder: "\x1B[38;2;224;175;104m",
    // #e0af68 yellow
    branch: "\x1B[38;2;187;154;247m",
    // #bb9af7 purple
    safe: "\x1B[38;2;158;206;106m",
    // #9ece6a green
    warning: "\x1B[38;2;224;175;104m",
    // #e0af68 yellow
    danger: "\x1B[38;2;247;118;142m",
    // #f7768e red
    secondary: "\x1B[38;2;86;95;137m",
    // #565f89 comment
    accent: "\x1B[38;2;255;158;100m",
    // #ff9e64 orange
    info: "\x1B[38;2;125;207;255m",
    // #7dcfff cyan
    barFilled: "\x1B[38;2;158;206;106m",
    // #9ece6a green
    barEmpty: "\x1B[38;2;59;66;97m",
    // #3b4261 dark
    red: "\x1B[38;2;247;118;142m",
    green: "\x1B[38;2;158;206;106m",
    yellow: "\x1B[38;2;224;175;104m",
    blue: "\x1B[38;2;122;162;247m",
    magenta: "\x1B[38;2;187;154;247m",
    cyan: "\x1B[38;2;125;207;255m",
    white: "\x1B[38;2;169;177;214m",
    gray: "\x1B[38;2;86;95;137m"
  },
  solarized: {
    dim: "\x1B[2m",
    bold: "\x1B[1m",
    model: "\x1B[38;2;38;139;210m",
    // #268bd2 blue
    folder: "\x1B[38;2;181;137;0m",
    // #b58900 yellow
    branch: "\x1B[38;2;211;54;130m",
    // #d33682 magenta
    safe: "\x1B[38;2;133;153;0m",
    // #859900 green
    warning: "\x1B[38;2;181;137;0m",
    // #b58900 yellow
    danger: "\x1B[38;2;220;50;47m",
    // #dc322f red
    secondary: "\x1B[38;2;88;110;117m",
    // #586e75 base01
    accent: "\x1B[38;2;203;75;22m",
    // #cb4b16 orange
    info: "\x1B[38;2;42;161;152m",
    // #2aa198 cyan
    barFilled: "\x1B[38;2;133;153;0m",
    // #859900 green
    barEmpty: "\x1B[38;2;7;54;66m",
    // #073642 base02
    red: "\x1B[38;2;220;50;47m",
    green: "\x1B[38;2;133;153;0m",
    yellow: "\x1B[38;2;181;137;0m",
    blue: "\x1B[38;2;38;139;210m",
    magenta: "\x1B[38;2;211;54;130m",
    cyan: "\x1B[38;2;42;161;152m",
    white: "\x1B[38;2;253;246;227m",
    gray: "\x1B[38;2;88;110;117m"
  }
};
var activeTheme = THEMES.default;
function setTheme(themeId) {
  activeTheme = THEMES[themeId ?? "default"] ?? THEMES.default;
  cachedSeparator = null;
}
function getTheme() {
  return activeTheme;
}
var RESET = "\x1B[0m";
var COLORS = {
  reset: RESET,
  dim: "\x1B[2m",
  bold: "\x1B[1m",
  red: "\x1B[31m",
  green: "\x1B[32m",
  yellow: "\x1B[33m",
  blue: "\x1B[34m",
  magenta: "\x1B[35m",
  cyan: "\x1B[36m",
  white: "\x1B[37m",
  gray: "\x1B[90m",
  brightRed: "\x1B[91m",
  brightGreen: "\x1B[92m",
  brightYellow: "\x1B[93m",
  brightCyan: "\x1B[96m",
  pastelYellow: "\x1B[38;5;222m",
  pastelCyan: "\x1B[38;5;117m",
  pastelPink: "\x1B[38;5;218m",
  pastelGreen: "\x1B[38;5;151m",
  pastelOrange: "\x1B[38;5;216m",
  pastelRed: "\x1B[38;5;210m",
  pastelGray: "\x1B[38;5;249m"
};
function getColorForPercent(percent) {
  const theme = getTheme();
  if (percent <= 50) return theme.safe;
  if (percent <= 80) return theme.warning;
  return theme.danger;
}
function colorize(text, color) {
  return `${color}${text}${RESET}`;
}
var SEPARATOR_CHARS = {
  pipe: "\u2502",
  space: " ",
  dot: "\xB7",
  arrow: "\u203A"
};
var activeSeparatorStyle = "pipe";
var cachedSeparator = null;
function setSeparatorStyle(style) {
  activeSeparatorStyle = style && style in SEPARATOR_CHARS ? style : "pipe";
  cachedSeparator = null;
}
function getSeparator() {
  if (cachedSeparator !== null) return cachedSeparator;
  const char = SEPARATOR_CHARS[activeSeparatorStyle];
  cachedSeparator = activeSeparatorStyle === "space" ? "  " : ` ${getTheme().dim}${char}${RESET} `;
  return cachedSeparator;
}

// scripts/utils/emoji.ts
var ICON = {
  warning: "\u26A0\uFE0F",
  gear: "\u2699\uFE0F",
  alarm: "\u{1F6A8}\uFE0F",
  stopwatch: "\u23F1\uFE0F",
  hourglass: "\u23F3\uFE0F",
  zap: "\u26A1\uFE0F",
  banknote: "\u{1F4B5}\uFE0F",
  moneyBag: "\u{1F4B0}\uFE0F",
  chartUp: "\u{1F4C8}\uFE0F",
  robot: "\u{1F916}\uFE0F",
  person: "\u{1F464}\uFE0F",
  folder: "\u{1F4C1}\uFE0F",
  tree: "\u{1F333}\uFE0F",
  label: "\u{1F3F7}\uFE0F",
  package: "\u{1F4E6}\uFE0F",
  chart: "\u{1F4CA}\uFE0F",
  blueDiamond: "\u{1F537}\uFE0F",
  gem: "\u{1F48E}\uFE0F",
  antigravity: "\u{1FA90}\uFE0F",
  orangeCircle: "\u{1F7E0}\uFE0F",
  greenCircle: "\u{1F7E2}\uFE0F",
  yellowCircle: "\u{1F7E1}\uFE0F",
  redCircle: "\u{1F534}\uFE0F",
  fire: "\u{1F525}\uFE0F",
  hotSprings: "\u2668\uFE0F",
  snowflake: "\u2744\uFE0F",
  speech: "\u{1F4AC}\uFE0F",
  target: "\u{1F3AF}\uFE0F",
  key: "\u{1F511}\uFE0F",
  scroll: "\u{1F4DC}\uFE0F",
  wrench: "\u{1F527}\uFE0F",
  pencil: "\u270F\uFE0F",
  clipboard: "\u{1F4CB}\uFE0F",
  noEntry: "\u{1F6AB}\uFE0F",
  idCard: "\u{1FAAA}\uFE0F"
};

// scripts/utils/api-client.ts
import { execFile as execFile2 } from "child_process";

// scripts/utils/credentials.ts
import { execFile } from "child_process";
import { readFile, stat } from "fs/promises";
import { join as join2 } from "path";

// scripts/utils/config-dir.ts
import { join } from "path";
import { homedir } from "os";
var DEFAULT_CONFIG_DIR = join(homedir(), ".claude");
var DEFAULT_CLAUDE_JSON_PATH = join(homedir(), ".claude.json");
function getClaudeConfigDir() {
  return process.env.CLAUDE_CONFIG_DIR || DEFAULT_CONFIG_DIR;
}
function getClaudeJsonPath() {
  const configDir = process.env.CLAUDE_CONFIG_DIR;
  return configDir ? join(configDir, ".claude.json") : DEFAULT_CLAUDE_JSON_PATH;
}

// scripts/utils/credentials.ts
var KEYCHAIN_CACHE_TTL_MS = 1e4;
var KEYCHAIN_BACKOFF_MS = 6e4;
var credentialsCache = null;
var keychainBackoffAt = null;
async function getCredentials() {
  try {
    if (process.platform === "darwin") {
      return await getCredentialsFromKeychain();
    }
    return await getCredentialsFromFile();
  } catch {
    return null;
  }
}
function execKeychainAsync() {
  return new Promise((resolve2, reject) => {
    execFile(
      "security",
      ["find-generic-password", "-s", "Claude Code-credentials", "-w"],
      { encoding: "utf-8", timeout: 3e3 },
      (error, stdout) => {
        if (error) reject(error);
        else resolve2(stdout.trim());
      }
    );
  });
}
async function getCredentialsFromKeychain() {
  if (keychainBackoffAt !== null && Date.now() - keychainBackoffAt < KEYCHAIN_BACKOFF_MS) {
    return await getCredentialsFromFile();
  }
  if (credentialsCache?.timestamp && Date.now() - credentialsCache.timestamp < KEYCHAIN_CACHE_TTL_MS) {
    return credentialsCache.token;
  }
  try {
    const result = await execKeychainAsync();
    const creds = JSON.parse(result);
    const token = creds?.claudeAiOauth?.accessToken ?? null;
    credentialsCache = { token, timestamp: Date.now() };
    keychainBackoffAt = null;
    return token;
  } catch {
    keychainBackoffAt = Date.now();
    return await getCredentialsFromFile();
  }
}
async function getCredentialsFromFile() {
  try {
    const credPath = join2(getClaudeConfigDir(), ".credentials.json");
    const fileStat = await stat(credPath);
    const mtime = fileStat.mtimeMs;
    if (credentialsCache?.path === credPath && credentialsCache.mtime === mtime) {
      return credentialsCache.token;
    }
    const content = await readFile(credPath, "utf-8");
    const creds = JSON.parse(content);
    const token = creds?.claudeAiOauth?.accessToken ?? null;
    credentialsCache = { token, path: credPath, mtime };
    return token;
  } catch {
    return null;
  }
}

// scripts/utils/hash.ts
import { createHash } from "crypto";
var HASH_LENGTH = 16;
function hashToken(token) {
  return createHash("sha256").update(token).digest("hex").substring(0, HASH_LENGTH);
}

// scripts/version.ts
var VERSION = "1.41.2";

// scripts/utils/debug.ts
var DEBUG = process.env.DEBUG === "claude-dashboard" || process.env.DEBUG === "1" || process.env.DEBUG === "true";
function debugLog(context, message, error) {
  if (!DEBUG) return;
  const timestamp = (/* @__PURE__ */ new Date()).toISOString();
  const prefix = `[claude-dashboard:${context}]`;
  if (error) {
    console.error(`${timestamp} ${prefix} ${message}`, error);
  } else {
    console.log(`${timestamp} ${prefix} ${message}`);
  }
}

// scripts/utils/file-cache.ts
import { randomUUID } from "crypto";
import { readFile as readFile2, rename, writeFile, mkdir, readdir, stat as stat2, unlink } from "fs/promises";
import os from "os";
import path from "path";
var FILE_CACHE_DIR = path.join(os.homedir(), ".cache", "claude-dashboard");
var STALE_CACHE_TTL_SECONDS = 3600;
var CACHE_CLEANUP_AGE_SECONDS = 3600;
var CLEANUP_INTERVAL_MS = 36e5;
var CLEANABLE_PREFIXES = [
  "cache-",
  "codex-usage-",
  "gemini-usage-",
  "antigravity-usage-",
  "antigravity-token-",
  "zai-usage-",
  "transcript-",
  "band-",
  "account-",
  "git-"
];
var lastCleanupTime = 0;
function fileCachePath(name) {
  return path.join(FILE_CACHE_DIR, name);
}
async function loadFileCache(cacheFile, ttlSeconds) {
  try {
    const raw = await readFile2(cacheFile, "utf-8");
    const entry = JSON.parse(raw);
    if (typeof entry.timestamp !== "number") return null;
    if (!("data" in entry)) return null;
    const ageSeconds = (Date.now() - entry.timestamp) / 1e3;
    if (ageSeconds < ttlSeconds) return entry;
    return null;
  } catch {
    return null;
  }
}
async function writeAtomic(file, text, mode = 384) {
  await mkdir(path.dirname(file), { recursive: true, mode: 448 });
  const partial = `${file}.${randomUUID()}.tmp`;
  await writeFile(partial, text, { mode });
  await rename(partial, file);
}
async function saveFileCache(cacheFile, data, mode) {
  try {
    await writeAtomic(cacheFile, JSON.stringify({ data, timestamp: Date.now() }), mode);
  } catch (err) {
    debugLog("file-cache", `save failed for ${cacheFile}`, err);
  }
  cleanupExpiredCache().catch(() => {
  });
}
async function cleanupExpiredCache(cacheDir = FILE_CACHE_DIR) {
  const now = Date.now();
  if (now - lastCleanupTime < CLEANUP_INTERVAL_MS) return;
  lastCleanupTime = now;
  try {
    const files = await readdir(cacheDir);
    for (const file of files) {
      const isCache = file.endsWith(".json") && CLEANABLE_PREFIXES.some((p) => file.startsWith(p));
      if (!isCache && !file.endsWith(".tmp")) continue;
      const filePath = path.join(cacheDir, file);
      try {
        const fileStat = await stat2(filePath);
        const ageSeconds = (now - fileStat.mtimeMs) / 1e3;
        if (ageSeconds > CACHE_CLEANUP_AGE_SECONDS) {
          await unlink(filePath);
        }
      } catch {
      }
    }
  } catch {
  }
}

// scripts/utils/api-client.ts
var API_URL = "https://api.anthropic.com/api/oauth/usage";
var API_TIMEOUT_MS = 5e3;
var MAX_RETRY_AFTER_MS = 1e4;
var STALE_FALLBACK_SECONDS = STALE_CACHE_TTL_SECONDS;
var usageCacheMap = /* @__PURE__ */ new Map();
var pendingRequests = /* @__PURE__ */ new Map();
var lastTokenHash = null;
function getCacheFilePath(tokenHash) {
  return fileCachePath(`cache-${tokenHash}.json`);
}
function isCacheValid(tokenHash, ttlSeconds) {
  const cache = usageCacheMap.get(tokenHash);
  if (!cache) return false;
  const ageSeconds = (Date.now() - cache.timestamp) / 1e3;
  const effectiveTtl = cache.isError ? NEGATIVE_CACHE_SECONDS : ttlSeconds;
  return ageSeconds < effectiveTtl;
}
async function fetchUsageLimits(ttlSeconds = 300) {
  const token = await getCredentials();
  if (!token) {
    if (lastTokenHash) {
      const cached = usageCacheMap.get(lastTokenHash);
      if (cached && !cached.isError) return cached.data;
      const fileCache = await loadFileCache2(lastTokenHash, STALE_FALLBACK_SECONDS);
      if (fileCache) return fileCache;
    }
    return null;
  }
  const tokenHash = hashToken(token);
  lastTokenHash = tokenHash;
  if (isCacheValid(tokenHash, ttlSeconds)) {
    const cached = usageCacheMap.get(tokenHash);
    if (cached) {
      if (cached.isError) {
        debugLog("api", "Negative cache hit, returning stale or null");
        return loadFileCache2(tokenHash, STALE_FALLBACK_SECONDS);
      }
      return cached.data;
    }
  }
  const fileCacheRaw = await loadFileCacheRaw(tokenHash, ttlSeconds);
  if (fileCacheRaw) {
    usageCacheMap.set(tokenHash, { data: fileCacheRaw.data, timestamp: fileCacheRaw.timestamp });
    return fileCacheRaw.data;
  }
  const pending = pendingRequests.get(tokenHash);
  if (pending) {
    return pending;
  }
  const requestPromise = fetchFromApi(token, tokenHash);
  pendingRequests.set(tokenHash, requestPromise);
  try {
    const result = await requestPromise;
    if (result) return result;
    const staleMemory = usageCacheMap.get(tokenHash);
    debugLog("api", `Setting negative cache for ${NEGATIVE_CACHE_SECONDS}s`);
    usageCacheMap.set(tokenHash, {
      data: null,
      timestamp: Date.now(),
      isError: true
    });
    if (staleMemory && !staleMemory.isError) return staleMemory.data;
    const staleFile = await loadFileCache2(tokenHash, STALE_FALLBACK_SECONDS);
    if (staleFile) return staleFile;
    return null;
  } finally {
    pendingRequests.delete(tokenHash);
  }
}
async function makeRequest(token) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    return await fetch(API_URL, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "User-Agent": `claude-dashboard/${VERSION}`,
        Authorization: `Bearer ${token}`,
        "anthropic-beta": "oauth-2025-04-20"
      },
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }
}
async function makeRequestViaCurl(token) {
  return new Promise((resolve2) => {
    const child = execFile2(
      "curl",
      [
        "-s",
        "-w",
        "\n%{http_code}",
        API_URL,
        "-H",
        "Accept: application/json",
        "-H",
        `User-Agent: claude-dashboard/${VERSION}`,
        "-H",
        `Authorization: Bearer ${token}`,
        "-H",
        "anthropic-beta: oauth-2025-04-20"
      ],
      { encoding: "utf-8", timeout: API_TIMEOUT_MS },
      (error, stdout) => {
        if (error) {
          debugLog("api", "curl fallback failed", error);
          resolve2(null);
          return;
        }
        try {
          const lines = stdout.trimEnd().split("\n");
          const statusCode = parseInt(lines[lines.length - 1], 10);
          const body = lines.slice(0, -1).join("\n");
          const data = JSON.parse(body);
          resolve2({ ok: statusCode >= 200 && statusCode < 300, status: statusCode, data });
        } catch {
          debugLog("api", "curl response parse failed");
          resolve2(null);
        }
      }
    );
    child.on("error", () => resolve2(null));
  });
}
async function fetchFromApi(token, tokenHash) {
  try {
    let response = await makeRequest(token);
    if (response.status === 429) {
      const retryAfterHeader = response.headers.get("retry-after");
      if (retryAfterHeader === null) {
        debugLog("api", "429 received, no retry-after header, skipping");
      } else {
        const retryAfter = parseInt(retryAfterHeader, 10);
        if (!isNaN(retryAfter) && retryAfter * 1e3 <= MAX_RETRY_AFTER_MS) {
          debugLog("api", `429 received, retrying after ${retryAfter}s`);
          await new Promise((r) => setTimeout(r, retryAfter * 1e3));
          response = await makeRequest(token);
        } else {
          debugLog("api", `429 received, retry-after ${retryAfter}s exceeds limit, skipping`);
        }
      }
    }
    if (response.status === 403) {
      debugLog("api", "403 from fetch, trying curl fallback");
      const curlResult = await makeRequestViaCurl(token);
      if (curlResult?.ok) {
        return parseAndCacheLimits(curlResult.data, tokenHash);
      }
      debugLog("api", `curl fallback ${curlResult ? `returned ${curlResult.status}` : "failed"}`);
      return null;
    }
    if (!response.ok) {
      return null;
    }
    const data = await response.json();
    return parseAndCacheLimits(data, tokenHash);
  } catch (error) {
    debugLog("api", "Request failed", error);
    return null;
  }
}
function validateLimitWindow(raw) {
  if (!raw || typeof raw !== "object") return null;
  const w = raw;
  if (typeof w.utilization !== "number") return null;
  return {
    utilization: w.utilization,
    resets_at: typeof w.resets_at === "string" ? w.resets_at : null
  };
}
function findWeeklyScopedLimit(limits, modelDisplayName) {
  if (!Array.isArray(limits)) return null;
  const entry = limits.find((raw) => {
    if (!raw || typeof raw !== "object") return false;
    const l = raw;
    return l.kind === "weekly_scoped" && l.scope?.model?.display_name === modelDisplayName;
  });
  if (!entry) return null;
  return validateLimitWindow({ utilization: entry.percent, resets_at: entry.resets_at });
}
async function parseAndCacheLimits(data, tokenHash) {
  const d = data && typeof data === "object" ? data : {};
  const limits = {
    five_hour: validateLimitWindow(d.five_hour),
    seven_day: validateLimitWindow(d.seven_day),
    seven_day_sonnet: validateLimitWindow(d.seven_day_sonnet),
    // New models expose their weekly cap only via limits[] (findWeeklyScopedLimit), not a flat field.
    seven_day_fable: findWeeklyScopedLimit(d.limits, "Fable")
  };
  usageCacheMap.set(tokenHash, { data: limits, timestamp: Date.now() });
  await saveFileCache2(tokenHash, limits);
  return limits;
}
async function loadFileCacheRaw(tokenHash, ttlSeconds) {
  return loadFileCache(getCacheFilePath(tokenHash), ttlSeconds);
}
async function loadFileCache2(tokenHash, ttlSeconds) {
  const raw = await loadFileCacheRaw(tokenHash, ttlSeconds);
  return raw?.data ?? null;
}
async function saveFileCache2(tokenHash, data) {
  await saveFileCache(getCacheFilePath(tokenHash), data);
}

// locales/en.json
var en_default = {
  model: {
    opus: "Opus",
    sonnet: "Sonnet",
    haiku: "Haiku"
  },
  labels: {
    "5h": "5h",
    "7d": "7d",
    "7d_all": "7d",
    "7d_sonnet": "7d-S",
    "7d_fable": "7d-F",
    spend: "Spend",
    codex: "Codex",
    "1m": "1m"
  },
  time: {
    days: "d",
    hours: "h",
    minutes: "m",
    seconds: "s"
  },
  errors: {
    no_context: "No context yet"
  },
  widgets: {
    tools: "Tools",
    done: "done",
    running: "running",
    agent: "Agent",
    todos: "Tasks",
    claudeMd: "CLAUDE.md",
    agentsMd: "AGENTS.md",
    addedDirs: "+Dirs",
    rules: "Rules",
    mcps: "MCP",
    hooks: "Hooks",
    burnRate: "Rate",
    cache: "Cache",
    tokenSpeedLast: "last",
    cacheMiss: "miss",
    toRecache: "to re-cache",
    cacheCauses: {
      tools_changed: "tools changed",
      system_prompt_changed: "system prompt changed",
      model_changed: "model changed",
      effort_changed: "effort changed",
      fast_mode_changed: "fast mode changed",
      ttl_expired_5m: "5m expired",
      ttl_expired_1h: "1h expired",
      likely_server_side: "server side"
    },
    toLimit: "to",
    pace: "Pace",
    draft: "draft",
    forecast: "Forecast",
    budget: "Budget",
    performance: "Perf",
    tokenBreakdown: "Tokens",
    todayCost: "Today",
    apiDuration: "API",
    peakHours: "Peak",
    offPeak: "Off-Peak"
  },
  checkUsage: {
    title: "CLI Usage Dashboard",
    recommendation: "Recommendation",
    lowestUsage: "Lowest usage",
    used: "used",
    notInstalled: "not installed",
    errorFetching: "Error fetching data",
    noData: "No usage data available"
  },
  paneViews: {
    turns: "Turns",
    agents: "Agents",
    files: "Files",
    todos: "Todos",
    errors: "Errors",
    background: "Background",
    emptyTurns: "No prompts yet",
    emptyAgents: "No subagents in this session",
    emptyFiles: "No files written yet",
    emptyTodos: "No todo list yet",
    emptyTodosHint: "Newer models need CLAUDE_CODE_ENABLE_TODO_TOOLS=1",
    emptyErrors: "No failed tools",
    emptyBackground: "No background jobs",
    noTranscript: "Transcript not available yet",
    running: "running",
    done: "done",
    stale: "stale",
    main: "main",
    agentsSuffix: "agents"
  },
  mod: {
    paneTitle: "Dashboard",
    paneOpened: "Dashboard pane opened.",
    paneClosed: "Dashboard pane closed.",
    bandOn: "Dashboard band on \u2014 statusLine hidden for this session (terminal/desktop only).",
    bandOff: "Dashboard band off \u2014 statusLine restored.",
    paneUsage: "Usage: /claude-dashboard-pane [on|off|dashboard|turns|agents|files|todos|errors|bg]",
    bandUsage: "Usage: /claude-dashboard-band [on|off]",
    renderFailed: "Dashboard render failed",
    paneViewSwitched: "Dashboard pane view:",
    tabs: {
      dashboard: "Dash",
      turns: "Turns",
      agents: "Agents",
      files: "Files",
      todos: "Todos",
      errors: "Errors",
      bg: "Bg"
    }
  },
  overview: {
    usage: "USAGE",
    context: "CONTEXT",
    cost: "COST",
    session: "SESSION",
    usageUnavailable: "Usage data unavailable"
  },
  contextParts: {
    messages: "Messages",
    prompt: "Prompt",
    tools: "Tools",
    mcp: "MCP",
    memory: "Memory",
    skills: "Skills",
    agents: "Agents",
    other: "Other"
  }
};

// locales/ko.json
var ko_default = {
  model: {
    opus: "Opus",
    sonnet: "Sonnet",
    haiku: "Haiku"
  },
  labels: {
    "5h": "5\uC2DC\uAC04",
    "7d": "7\uC77C",
    "7d_all": "7\uC77C",
    "7d_sonnet": "7\uC77C-S",
    "7d_fable": "7\uC77C-F",
    spend: "\uC9C0\uCD9C",
    codex: "Codex",
    "1m": "1\uAC1C\uC6D4"
  },
  time: {
    days: "\uC77C",
    hours: "\uC2DC\uAC04",
    minutes: "\uBD84",
    seconds: "\uCD08"
  },
  errors: {
    no_context: "\uCEE8\uD14D\uC2A4\uD2B8 \uC5C6\uC74C"
  },
  widgets: {
    tools: "\uB3C4\uAD6C",
    done: "\uC644\uB8CC",
    running: "\uC2E4\uD589\uC911",
    agent: "\uC5D0\uC774\uC804\uD2B8",
    todos: "\uD560\uC77C",
    claudeMd: "CLAUDE.md",
    agentsMd: "AGENTS.md",
    addedDirs: "+\uB514\uB809\uD1A0\uB9AC",
    rules: "\uADDC\uCE59",
    mcps: "MCP",
    hooks: "\uD6C5",
    burnRate: "\uC18C\uBAA8\uC728",
    cache: "\uCE90\uC2DC",
    tokenSpeedLast: "\uCD5C\uADFC",
    cacheMiss: "miss",
    toRecache: "\uC7AC\uCE90\uC2DC \uC608\uC815",
    cacheCauses: {
      tools_changed: "\uB3C4\uAD6C \uBCC0\uACBD",
      system_prompt_changed: "\uC2DC\uC2A4\uD15C \uD504\uB86C\uD504\uD2B8 \uBCC0\uACBD",
      model_changed: "\uBAA8\uB378 \uBCC0\uACBD",
      effort_changed: "effort \uBCC0\uACBD",
      fast_mode_changed: "fast \uBAA8\uB4DC \uBCC0\uACBD",
      ttl_expired_5m: "5\uBD84 \uB9CC\uB8CC",
      ttl_expired_1h: "1\uC2DC\uAC04 \uB9CC\uB8CC",
      likely_server_side: "\uC11C\uBC84 \uCABD"
    },
    toLimit: "\uD6C4",
    pace: "\uD398\uC774\uC2A4",
    draft: "\uCD08\uC548",
    forecast: "\uC608\uCE21",
    budget: "\uC608\uC0B0",
    performance: "\uC131\uB2A5",
    tokenBreakdown: "\uD1A0\uD070",
    todayCost: "\uC624\uB298",
    apiDuration: "API",
    peakHours: "\uD53C\uD06C",
    offPeak: "\uBE44\uD53C\uD06C"
  },
  checkUsage: {
    title: "CLI \uC0AC\uC6A9\uB7C9 \uB300\uC2DC\uBCF4\uB4DC",
    recommendation: "\uCD94\uCC9C",
    lowestUsage: "\uAC00\uC7A5 \uC5EC\uC720",
    used: "\uC0AC\uC6A9",
    notInstalled: "\uC124\uCE58\uB418\uC9C0 \uC54A\uC74C",
    errorFetching: "\uB370\uC774\uD130 \uAC00\uC838\uC624\uAE30 \uC624\uB958",
    noData: "\uC0AC\uC6A9\uB7C9 \uB370\uC774\uD130 \uC5C6\uC74C"
  },
  paneViews: {
    turns: "\uD134",
    agents: "\uC5D0\uC774\uC804\uD2B8",
    files: "\uD30C\uC77C",
    todos: "\uD560 \uC77C",
    errors: "\uC5D0\uB7EC",
    background: "\uBC31\uADF8\uB77C\uC6B4\uB4DC",
    emptyTurns: "\uC544\uC9C1 \uC785\uB825\uC774 \uC5C6\uC2B5\uB2C8\uB2E4",
    emptyAgents: "\uC774 \uC138\uC158\uC5D0 \uC11C\uBE0C\uC5D0\uC774\uC804\uD2B8\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4",
    emptyFiles: "\uC544\uC9C1 \uC218\uC815\uD55C \uD30C\uC77C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4",
    emptyTodos: "\uC544\uC9C1 \uD560 \uC77C \uBAA9\uB85D\uC774 \uC5C6\uC2B5\uB2C8\uB2E4",
    emptyTodosHint: "\uCD5C\uC2E0 \uBAA8\uB378\uC740 CLAUDE_CODE_ENABLE_TODO_TOOLS=1 \uD544\uC694",
    emptyErrors: "\uC2E4\uD328\uD55C \uB3C4\uAD6C\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4",
    emptyBackground: "\uBC31\uADF8\uB77C\uC6B4\uB4DC \uC791\uC5C5\uC774 \uC5C6\uC2B5\uB2C8\uB2E4",
    noTranscript: "\uC544\uC9C1 transcript\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4",
    running: "\uC9C4\uD589 \uC911",
    done: "\uC644\uB8CC",
    stale: "\uBA48\uCDA4",
    main: "\uBA54\uC778",
    agentsSuffix: "\uC5D0\uC774\uC804\uD2B8"
  },
  mod: {
    paneTitle: "\uB300\uC2DC\uBCF4\uB4DC",
    paneOpened: "\uB300\uC2DC\uBCF4\uB4DC \uD328\uB110\uC744 \uC5F4\uC5C8\uC2B5\uB2C8\uB2E4.",
    paneClosed: "\uB300\uC2DC\uBCF4\uB4DC \uD328\uB110\uC744 \uB2EB\uC558\uC2B5\uB2C8\uB2E4.",
    bandOn: "\uB300\uC2DC\uBCF4\uB4DC \uBC34\uB4DC \uCF1C\uC9D0 \u2014 \uC774 \uC138\uC158\uC758 statusLine\uC744 \uC228\uAE41\uB2C8\uB2E4 (\uD130\uBBF8\uB110/\uB370\uC2A4\uD06C\uD1B1 \uC804\uC6A9).",
    bandOff: "\uB300\uC2DC\uBCF4\uB4DC \uBC34\uB4DC \uAEBC\uC9D0 \u2014 statusLine\uC744 \uBCF5\uC6D0\uD588\uC2B5\uB2C8\uB2E4.",
    paneUsage: "\uC0AC\uC6A9\uBC95: /claude-dashboard-pane [on|off|dashboard|turns|agents|files|todos|errors|bg]",
    bandUsage: "\uC0AC\uC6A9\uBC95: /claude-dashboard-band [on|off]",
    renderFailed: "\uB300\uC2DC\uBCF4\uB4DC \uB80C\uB354 \uC2E4\uD328",
    paneViewSwitched: "\uB300\uC2DC\uBCF4\uB4DC \uD328\uB110 \uBCF4\uAE30:",
    tabs: {
      dashboard: "\uB300\uC2DC",
      turns: "\uD134",
      agents: "\uC5D0\uC774\uC804\uD2B8",
      files: "\uD30C\uC77C",
      todos: "\uD560 \uC77C",
      errors: "\uC5D0\uB7EC",
      bg: "\uBC31\uADF8\uB77C\uC6B4\uB4DC"
    }
  },
  overview: {
    usage: "\uC0AC\uC6A9\uB7C9",
    context: "\uCEE8\uD14D\uC2A4\uD2B8",
    cost: "\uBE44\uC6A9",
    session: "\uC138\uC158",
    usageUnavailable: "\uC0AC\uC6A9\uB7C9 \uC815\uBCF4\uB97C \uAC00\uC838\uC62C \uC218 \uC5C6\uC74C"
  },
  contextParts: {
    messages: "\uB300\uD654",
    prompt: "\uD504\uB86C\uD504\uD2B8",
    tools: "\uB3C4\uAD6C",
    mcp: "MCP",
    memory: "\uBA54\uBAA8\uB9AC",
    skills: "\uC2A4\uD0AC",
    agents: "\uC5D0\uC774\uC804\uD2B8",
    other: "\uAE30\uD0C0"
  }
};

// scripts/utils/i18n.ts
var LOCALES = {
  en: en_default,
  ko: ko_default
};
function detectSystemLanguage() {
  const lang = process.env.LANG || process.env.LC_ALL || process.env.LC_MESSAGES || "";
  if (lang.toLowerCase().startsWith("ko")) {
    return "ko";
  }
  return "en";
}
function getTranslations(config) {
  let lang;
  if (config.language === "auto") {
    lang = detectSystemLanguage();
  } else {
    lang = config.language;
  }
  return LOCALES[lang] || LOCALES.en;
}

// scripts/mod/ansi.ts
var OSC = /\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g;
var CSI = /\x1b\[([0-9;]*)([A-Za-z])/g;

// scripts/utils/claude-settings.ts
import { readFile as readFile3, stat as stat3 } from "fs/promises";
import { join as join3 } from "path";
var settingsCache = null;
async function readClaudeSettings() {
  const settingsPath = join3(getClaudeConfigDir(), "settings.json");
  try {
    const { mtimeMs } = await stat3(settingsPath);
    if (settingsCache?.path !== settingsPath || settingsCache.mtime !== mtimeMs) {
      let settings = null;
      try {
        const parsed = JSON.parse(await readFile3(settingsPath, "utf-8"));
        if (parsed && typeof parsed === "object") settings = parsed;
      } catch {
      }
      settingsCache = { path: settingsPath, mtime: mtimeMs, settings };
    }
    return settingsCache.settings;
  } catch {
    settingsCache = null;
    return null;
  }
}
function normalizeModelId(modelId) {
  return modelId.replace(/\[1m\]$/i, "").toLowerCase();
}

// scripts/utils/text-width.ts
var ZERO_WIDTH = /[\p{M}\u200b-\u200d\u2060\ufeff]/u;
var WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6\u{20000}-\u{3fffd}]|\p{Emoji_Presentation}/u;
var EMOJI_VARIATION = "\uFE0F";
function displayWidth(text) {
  let width = 0;
  let last = 0;
  for (const ch of text.replace(OSC, "").replace(CSI, "")) {
    if (ch === EMOJI_VARIATION && last === 1) {
      width += 1;
      last = 2;
    } else if (!ZERO_WIDTH.test(ch)) {
      last = WIDE.test(ch) ? 2 : 1;
      width += last;
    }
  }
  return width;
}
async function statusLineSpace(env = process.env) {
  const [columns, lines] = [Number(env.COLUMNS), Number(env.LINES)];
  if (!(columns > 0 && lines > 0)) return void 0;
  const statusLine = (await readClaudeSettings())?.statusLine;
  const padding = Number(statusLine?.padding) || 0;
  return { columns: columns - 4 - 2 * padding, rows: Math.floor(lines / 2) - 5 };
}
function breakLine(outputs, separator, columns, maxRows) {
  const rows = [];
  for (const output of outputs) {
    const joined = rows.at(-1) + separator + output;
    if (rows.length > 0 && (rows.length >= maxRows || displayWidth(joined) <= columns)) {
      rows[rows.length - 1] = joined;
    } else {
      rows.push(output);
    }
  }
  return rows;
}
function layOutLines(lines, separator, { columns, rows } = { columns: Infinity, rows: Infinity }) {
  const filled = lines.filter((outputs) => outputs.length > 0);
  let spare = rows - filled.length;
  return filled.flatMap((outputs) => {
    const broken = breakLine(outputs, separator, columns, 1 + spare);
    spare -= broken.length - 1;
    return broken;
  });
}

// scripts/utils/formatters.ts
function tokenCount(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}
function formatTokens(tokens) {
  if (tokens >= 1e6) {
    const value = tokens / 1e6;
    return value >= 10 ? `${Math.round(value)}M` : `${value.toFixed(1)}M`;
  }
  if (tokens >= 1e3) {
    const value = tokens / 1e3;
    return value >= 10 ? `${Math.round(value)}K` : `${value.toFixed(1)}K`;
  }
  return String(tokens);
}
function formatCost(cost) {
  return `$${cost.toFixed(2)}`;
}
function formatTimeRemaining(resetAt, t) {
  const reset = typeof resetAt === "string" ? new Date(resetAt) : resetAt;
  const now = /* @__PURE__ */ new Date();
  const diffMs = reset.getTime() - now.getTime();
  if (diffMs <= 0) return `0${t.time.minutes}`;
  const totalMinutes = Math.floor(diffMs / (1e3 * 60));
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const minutes = totalMinutes % 60;
  if (days > 0) {
    return `${days}${t.time.days}${hours}${t.time.hours}`;
  }
  if (hours > 0) {
    return `${hours}${t.time.hours}${minutes}${t.time.minutes}`;
  }
  return `${minutes}${t.time.minutes}`;
}
var MODEL_FAMILIES = ["Opus", "Sonnet", "Haiku", "Fable"];
var PARENTHETICAL = /\([^)]*\)/g;
var VERSION_WORD = /^\d+(\.\d+)?$/;
var ID_VERSION = "(\\d{1,2})(?:[-.](\\d{1,2}))?(?!\\d)";
var ID_PATTERNS = new Map(
  MODEL_FAMILIES.map((f) => {
    const key = f.toLowerCase();
    return [key, [new RegExp(`${key}-${ID_VERSION}`), new RegExp(`claude-${ID_VERSION}-${key}`)]];
  })
);
function parseModelName(displayName) {
  const lower = displayName.toLowerCase();
  const family = MODEL_FAMILIES.find((f) => lower.includes(f.toLowerCase()));
  if (!family) {
    const parts = displayName.split(/\s+/);
    if (parts.length > 1 && parts[0].toLowerCase() === "claude") return { family: parts[1] };
    return { family: displayName };
  }
  return { family, version: extractVersion(lower, family.toLowerCase()) };
}
function extractVersion(lower, family) {
  const word = lower.replace(PARENTHETICAL, " ").split(/\s+/).find((w) => VERSION_WORD.test(w));
  if (word) return word;
  for (const pattern of ID_PATTERNS.get(family) ?? []) {
    const match = lower.match(pattern);
    if (match) return match[2] ? `${match[1]}.${match[2]}` : match[1];
  }
  return void 0;
}
function shortenModelName(displayName) {
  return parseModelName(displayName).family;
}
function calculatePercent(current, total) {
  if (total <= 0) return 0;
  return Math.min(100, Math.round(current / total * 100));
}
function formatDuration(ms, t) {
  if (ms <= 0) return `0${t.minutes}`;
  const totalMinutes = Math.floor(ms / (1e3 * 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) {
    return `${hours}${t.hours}${minutes}${t.minutes}`;
  }
  if (hours > 0) {
    return `${hours}${t.hours}`;
  }
  return `${minutes}${t.minutes}`;
}
function truncate(str, maxLen) {
  return str.length <= maxLen ? str : str.slice(0, maxLen) + "\u2026";
}
function clampPercent(value) {
  return Math.min(100, Math.max(0, Math.round(value)));
}
function formatWindowLabel(windowSeconds, fallback, t) {
  if (typeof windowSeconds !== "number" || !Number.isFinite(windowSeconds) || windowSeconds <= 0) {
    return fallback;
  }
  const MINUTE = 60;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;
  if (windowSeconds === 5 * HOUR) return t.labels["5h"];
  if (windowSeconds === 7 * DAY) return t.labels["7d"];
  if (windowSeconds >= DAY) return `${Math.round(windowSeconds / DAY)}${t.time.days}`;
  if (windowSeconds >= HOUR) return `${Math.round(windowSeconds / HOUR)}${t.time.hours}`;
  return `${Math.max(1, Math.round(windowSeconds / MINUTE))}${t.time.minutes}`;
}
function osc8Link(url, text) {
  try {
    const { protocol, href } = new URL(url ?? "");
    if (protocol !== "https:" && protocol !== "http:") return text;
    return `\x1B]8;;${href}\x1B\\${text}\x1B]8;;\x1B\\`;
  } catch {
    return text;
  }
}
var SPARK_BARS = "\u2581\u2582\u2583\u2584\u2585\u2586\u2587\u2588";
function sparkline(values) {
  const max = Math.max(0, ...values);
  return values.map((v) => {
    if (max === 0 || !(v > 0)) return SPARK_BARS[0];
    return SPARK_BARS[Math.min(SPARK_BARS.length - 1, Math.round(v / max * (SPARK_BARS.length - 1)))];
  }).join("");
}
function formatElapsed(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1e3));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes}m${String(totalSeconds % 60).padStart(2, "0")}s`;
  return `${Math.floor(totalMinutes / 60)}h${String(totalMinutes % 60).padStart(2, "0")}m`;
}

// scripts/utils/provider.ts
function detectProvider() {
  const baseUrl = process.env.ANTHROPIC_BASE_URL || "";
  if (baseUrl.includes("api.z.ai")) {
    return "zai";
  }
  if (baseUrl.includes("bigmodel.cn")) {
    return "zhipu";
  }
  return "anthropic";
}
function isZaiProvider() {
  const provider = detectProvider();
  return provider === "zai" || provider === "zhipu";
}
var PER_REQUEST_AUTH_ENV = [
  "CLAUDE_CODE_USE_BEDROCK",
  "CLAUDE_CODE_USE_VERTEX",
  "CLAUDE_CODE_USE_FOUNDRY",
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_AUTH_TOKEN"
];
var isSet = (value) => value !== void 0 && value !== "" && value !== "0" && value !== "false";
function hasNoSubscriptionQuota(stdin) {
  const limits = stdin.rate_limits;
  if (limits?.five_hour || limits?.seven_day) return false;
  return Boolean(limits?.spend_limit) || PER_REQUEST_AUTH_ENV.some((name) => isSet(process.env[name]));
}
function shouldHideAnthropicLimits(stdin) {
  return isZaiProvider() || hasNoSubscriptionQuota(stdin);
}
function getZaiApiBaseUrl() {
  const baseUrl = process.env.ANTHROPIC_BASE_URL;
  if (!baseUrl) {
    return null;
  }
  try {
    const url = new URL(baseUrl);
    return url.origin;
  } catch {
    return null;
  }
}

// scripts/widgets/model.ts
var EFFORT_BADGE = {
  max: "MAX",
  xhigh: "X",
  high: "H",
  medium: "M",
  low: "L"
};
var EFFORT_LEVELS = new Set(Object.keys(EFFORT_BADGE));
function isEffortLevel(value) {
  return typeof value === "string" && EFFORT_LEVELS.has(value);
}
var DEFAULT_EFFORT = {
  Fable: [{ since: [5, 2], effort: "medium" }],
  Opus: [
    { since: [5, 5], effort: "medium" },
    { since: [4, 8], effort: "high" },
    { since: [4, 7], effort: "xhigh" }
  ],
  Sonnet: [{ since: [5, 5], effort: "medium" }]
};
function getDefaultEffort(modelId) {
  const { family, version } = parseModelName(modelId);
  if (!version) return "high";
  const [major, minor = 0] = version.split(".").map(Number);
  const match = DEFAULT_EFFORT[family]?.find(
    ({ since }) => major > since[0] || major === since[0] && minor >= since[1]
  );
  return match?.effort ?? "high";
}
function effortOf(perModel) {
  if (!perModel || typeof perModel !== "object") return void 0;
  const candidate = perModel.effortLevel;
  return isEffortLevel(candidate) ? candidate : void 0;
}
function resolveEffort(rawModelSettings, rawEffort, modelId, defaultEffort) {
  if (rawModelSettings && typeof rawModelSettings === "object" && modelId) {
    const entries = rawModelSettings;
    const exact = effortOf(entries[modelId]);
    if (exact) return exact;
    const wanted = normalizeModelId(modelId);
    for (const [key, perModel] of Object.entries(entries)) {
      if (normalizeModelId(key) !== wanted) continue;
      const candidate = effortOf(perModel);
      if (candidate) return candidate;
    }
  }
  return isEffortLevel(rawEffort) && defaultEffort !== "medium" ? rawEffort : defaultEffort;
}
async function getModelSettings(modelId) {
  const defaultEffort = getDefaultEffort(modelId);
  const envEffort = process.env.CLAUDE_CODE_EFFORT_LEVEL;
  const envOverride = isEffortLevel(envEffort) ? envEffort : void 0;
  const settings = await readClaudeSettings();
  return {
    effortLevel: envOverride ?? (settings ? resolveEffort(settings.modelSettings, settings.effortLevel, modelId, defaultEffort) : defaultEffort),
    fastMode: settings?.fastMode === true
  };
}
var modelWidget = {
  id: "model",
  name: "Model",
  async getData(ctx) {
    const { model, effort, fast_mode } = ctx.stdin;
    const modelId = model?.id || "";
    const liveEffort = isEffortLevel(effort?.level) ? effort.level : void 0;
    const liveFastMode = typeof fast_mode === "boolean" ? fast_mode : void 0;
    if (liveEffort !== void 0 && liveFastMode !== void 0) {
      return {
        id: modelId,
        displayName: model?.display_name || "-",
        effortLevel: liveEffort,
        fastMode: liveFastMode
      };
    }
    const settings = await getModelSettings(modelId);
    return {
      id: modelId,
      displayName: model?.display_name || "-",
      effortLevel: liveEffort ?? settings.effortLevel,
      fastMode: liveFastMode ?? settings.fastMode
    };
  },
  render(data) {
    const { family, version } = parseModelName(data.displayName);
    const name = version ? `${family} ${version}` : family;
    const icon = isZaiProvider() ? ICON.orangeCircle : "\u25C6";
    const supportsEffort = family === "Opus" || family === "Sonnet" || family === "Fable";
    const effortSuffix = supportsEffort ? `(${EFFORT_BADGE[data.effortLevel]})` : "";
    const fastIndicator = family === "Opus" && data.fastMode ? " \u21AF" : "";
    return `${getTheme().model}${icon} ${name}${effortSuffix}${fastIndicator}${RESET}`;
  }
};

// scripts/utils/progress-bar.ts
var DEFAULT_PROGRESS_BAR_CONFIG = {
  width: 10,
  filledChar: "\u2588",
  // █ (full block)
  emptyChar: "\u2591"
  // ░ (light shade)
};
function renderProgressBar(percent, config = DEFAULT_PROGRESS_BAR_CONFIG) {
  const { width, filledChar, emptyChar } = config;
  const clampedPercent = Math.max(0, Math.min(100, percent));
  const filled = Math.round(clampedPercent / 100 * width);
  const empty = width - filled;
  const bar = filledChar.repeat(filled) + emptyChar.repeat(empty);
  const color = getColorForPercent(clampedPercent);
  return `${color}${bar}${RESET}`;
}

// scripts/utils/compact-window.ts
function parseWindowSize(value) {
  let size = typeof value === "number" ? value : Number.NaN;
  const match = typeof value === "string" ? /^\s*(\d+(?:\.\d+)?)\s*([km]?)\s*$/i.exec(value) : null;
  if (match) size = Number(match[1]) * ({ k: 1e3, m: 1e6 }[match[2].toLowerCase()] ?? 1);
  return Number.isFinite(size) && size > 0 ? Math.round(size) : void 0;
}
async function getConfiguredCompactWindow(modelId) {
  const fromEnv = parseWindowSize(process.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW);
  if (fromEnv) return fromEnv;
  const settings = await readClaudeSettings();
  if (!settings) return void 0;
  const { modelSettings } = settings;
  if (modelSettings && typeof modelSettings === "object" && modelId) {
    const wanted = normalizeModelId(modelId);
    for (const [key, perModel] of Object.entries(modelSettings)) {
      if (normalizeModelId(key) !== wanted || !perModel || typeof perModel !== "object") continue;
      const size = parseWindowSize(perModel.autoCompactWindow);
      if (size) return size;
    }
  }
  return parseWindowSize(settings.autoCompactWindow);
}

// scripts/widgets/context.ts
var DEFAULT_COMPACT_WINDOWS = [4e5, 2e5];
var MIN_COMPACT_WINDOW = 1e5;
function resolveContextBasis(tokens, percent, windowSize, configuredWindow) {
  if (typeof percent !== "number" || percent <= 0 || tokens <= 0) return windowSize;
  const distance = (size) => Math.abs(tokens * 100 / size - percent);
  const fits = (size) => {
    const exact = tokens * 100 / size;
    return exact >= percent - 0.5 && exact < percent + 1;
  };
  if (configuredWindow && configuredWindow <= windowSize && fits(configuredWindow)) {
    return configuredWindow;
  }
  const matched = [windowSize, ...DEFAULT_COMPACT_WINDOWS].filter((size) => size <= windowSize && fits(size)).sort((a, b) => distance(a) - distance(b))[0];
  if (matched) return matched;
  const derived = Math.round(tokens * 100 / percent / 1e4) * 1e4;
  return derived < MIN_COMPACT_WINDOW ? windowSize : Math.min(derived, windowSize);
}
async function getContextData(ctx) {
  const { context_window, model } = ctx.stdin;
  const usage = context_window?.current_usage;
  const windowSize = context_window?.context_window_size || 2e5;
  const officialPercent = context_window?.used_percentage;
  const inputTokens = usage ? usage.input_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens : context_window?.total_input_tokens ?? 0;
  const outputTokens = usage?.output_tokens ?? 0;
  const contextSize = typeof officialPercent === "number" && officialPercent > 0 ? resolveContextBasis(
    inputTokens,
    officialPercent,
    windowSize,
    await getConfiguredCompactWindow(model?.id ?? "")
  ) : windowSize;
  const percentage = typeof officialPercent === "number" ? Math.round(officialPercent) : calculatePercent(inputTokens, contextSize);
  return {
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    contextSize,
    percentage
  };
}
function renderBar(data) {
  return renderProgressBar(data.percentage);
}
function renderPercentage(data) {
  return colorize(`${data.percentage}%`, getColorForPercent(data.percentage));
}
function renderUsage(data) {
  return `${formatTokens(data.inputTokens)}/${formatTokens(data.contextSize)}`;
}
var contextWidget = {
  id: "context",
  name: "Context",
  getData: getContextData,
  render(data) {
    return [renderBar(data), renderPercentage(data), renderUsage(data)].join(getSeparator());
  }
};
var contextBarWidget = {
  id: "contextBar",
  name: "Context (Bar)",
  getData: getContextData,
  render: renderBar
};
var contextPercentageWidget = {
  id: "contextPercentage",
  name: "Context (Percentage)",
  getData: getContextData,
  render: renderPercentage
};
var contextUsageWidget = {
  id: "contextUsage",
  name: "Context (Usage)",
  getData: getContextData,
  render: renderUsage
};

// scripts/widgets/cost.ts
var costWidget = {
  id: "cost",
  name: "Cost",
  async getData(ctx) {
    const { cost } = ctx.stdin;
    return {
      totalCostUsd: cost?.total_cost_usd ?? 0
    };
  },
  render(data) {
    return colorize(formatCost(data.totalCostUsd), getTheme().accent);
  }
};

// scripts/widgets/rate-limit.ts
function renderRateLimit(data, ctx, labelKey, detail = "") {
  if (data.isError) {
    return colorize(ICON.warning, getTheme().warning);
  }
  const { translations: t } = ctx;
  const color = getColorForPercent(data.utilization);
  const label = `${t.labels[labelKey]}: ${colorize(`${data.utilization}%`, color)}${detail && ` ${detail}`}`;
  if (!data.resetsAt) return label;
  return `${label} (${formatTimeRemaining(data.resetsAt, t)})`;
}
function getLimitData(limits, key) {
  const limit = limits?.[key];
  if (!limit) return null;
  return {
    utilization: Math.round(limit.utilization),
    resetsAt: limit.resets_at
  };
}
function hasScopedWeeklyLimits(plan) {
  return plan !== "pro";
}
var rateLimit5hWidget = {
  id: "rateLimit5h",
  name: "5h Rate Limit",
  async getData(ctx) {
    if (shouldHideAnthropicLimits(ctx.stdin)) return null;
    const { rateLimits } = ctx;
    if (!rateLimits?.five_hour && !rateLimits?.seven_day) {
      return { utilization: 0, resetsAt: null, isError: true };
    }
    return getLimitData(rateLimits, "five_hour");
  },
  render(data, ctx) {
    return renderRateLimit(data, ctx, "5h");
  }
};
var rateLimit7dWidget = {
  id: "rateLimit7d",
  name: "7d Rate Limit",
  async getData(ctx) {
    if (shouldHideAnthropicLimits(ctx.stdin)) return null;
    return getLimitData(ctx.rateLimits, "seven_day");
  },
  render(data, ctx) {
    return renderRateLimit(data, ctx, "7d_all");
  }
};
var rateLimit7dSonnetWidget = {
  id: "rateLimit7dSonnet",
  name: "7d Sonnet Rate Limit",
  async getData(ctx) {
    if (shouldHideAnthropicLimits(ctx.stdin)) return null;
    if (!hasScopedWeeklyLimits(ctx.config.plan)) return null;
    return getLimitData(ctx.rateLimits, "seven_day_sonnet");
  },
  render(data, ctx) {
    return renderRateLimit(data, ctx, "7d_sonnet");
  }
};
var rateLimit7dFableWidget = {
  id: "rateLimit7dFable",
  name: "7d Fable Rate Limit",
  async getData(ctx) {
    if (shouldHideAnthropicLimits(ctx.stdin)) return null;
    if (!hasScopedWeeklyLimits(ctx.config.plan)) return null;
    return getLimitData(ctx.rateLimits, "seven_day_fable");
  },
  render(data, ctx) {
    return renderRateLimit(data, ctx, "7d_fable");
  }
};
var spendLimitWidget = {
  id: "spendLimit",
  name: "Spend Limit",
  async getData(ctx) {
    const limit = ctx.stdin.rate_limits?.spend_limit;
    if (!limit || typeof limit.used_percentage !== "number") return null;
    const { used_usd: usedUsd, limit_usd: limitUsd, resets_at: resetsAt } = limit;
    return {
      utilization: Math.round(limit.used_percentage),
      resetsAt: resetsAt > 0 ? new Date(resetsAt * 1e3).toISOString() : null,
      ...typeof usedUsd === "number" && typeof limitUsd === "number" ? { amount: { usedUsd, limitUsd } } : {}
    };
  },
  render(data, ctx) {
    const amount = data.amount && `${formatCost(data.amount.usedUsd)}/${formatCost(data.amount.limitUsd)}`;
    return renderRateLimit(data, ctx, "spend", amount);
  }
};

// scripts/widgets/project-info.ts
import { basename, relative } from "path";

// scripts/utils/git.ts
import { execFile as execFile3 } from "child_process";
import { createReadStream } from "fs";
import { readFile as readFile4, realpath } from "fs/promises";
import { dirname, join as join4, resolve } from "path";
var GitNoAnswer = class extends Error {
};
function execGit(args, cwd, timeout, maxBuffer) {
  return new Promise((resolve2, reject) => {
    execFile3("git", ["--no-optional-locks", ...args], {
      cwd,
      encoding: "utf-8",
      timeout,
      maxBuffer
    }, (error, stdout) => {
      if (!error) resolve2(stdout);
      else reject(typeof error.code === "number" ? error : new GitNoAnswer(error.message));
    });
  });
}
var readText = (path6) => readFile4(path6, "utf-8").then((text) => text.trim(), () => null);
async function readHead(cwd) {
  if (process.env.GIT_DIR) return null;
  let dir = await realpath(cwd).catch(() => null);
  while (dir) {
    const dotGit = join4(dir, ".git");
    const head = await readText(join4(dotGit, "HEAD"));
    if (head !== null) return head;
    const target = (await readText(dotGit))?.match(/^gitdir: (.+)$/m)?.[1];
    if (target) return readText(resolve(dir, target, "HEAD"));
    const parent = dirname(dir);
    dir = parent === dir ? null : parent;
  }
  return null;
}
var DETACHED_HEAD = /^[0-9a-f]{40,64}$/;
var BRANCH_HEAD = /^ref: refs\/heads\/(?!\.)([^\x00-\x20\x7f~^:?*[\\]+)$/;
function branchFromHead(head) {
  if (head === null) return void 0;
  return DETACHED_HEAD.test(head) ? "HEAD" : head.match(BRANCH_HEAD)?.[1];
}
async function remember(file, answer) {
  const saved = await loadFileCache(file, STALE_CACHE_TTL_SECONDS / 2);
  if (saved && JSON.stringify(saved.data) === JSON.stringify(answer)) return;
  await saveFileCache(file, answer);
}
async function lastKnown(what, cwd, ask) {
  const head = await readHead(cwd);
  const file = branchFromHead(head) && fileCachePath(`git-${hashToken([cwd, head, what].join("\0"))}.json`);
  let answer = null;
  try {
    answer = await ask();
  } catch (error) {
    if (error instanceof GitNoAnswer) {
      return file ? (await loadFileCache(file, STALE_CACHE_TTL_SECONDS))?.data ?? null : null;
    }
  }
  if (file) await remember(file, answer);
  return answer;
}
var COUNT_CONCURRENCY = 16;
var LIST_MAX_BYTES = 64 * 1024 * 1024;
var BINARY_SNIFF_BYTES = 8e3;
var NEWLINE = 10;
async function countTextLines(file, signal) {
  let lines = 0;
  let sniffed = false;
  try {
    for await (const chunk of createReadStream(file, { signal })) {
      if (!sniffed) {
        if (chunk.subarray(0, BINARY_SNIFF_BYTES).includes(0)) return 0;
        sniffed = true;
      }
      for (let at = chunk.indexOf(NEWLINE); at !== -1; at = chunk.indexOf(NEWLINE, at + 1)) lines++;
    }
    return lines;
  } catch {
    return 0;
  }
}
async function countUntrackedLines(cwd, timeout) {
  const signal = AbortSignal.timeout(timeout);
  let total = 0;
  const count = async () => {
    const out = await execGit(["ls-files", "--others", "--exclude-standard", "-z"], cwd, timeout, LIST_MAX_BYTES);
    const files = out.split("\0").filter(Boolean);
    let next = 0;
    const worker = async () => {
      while (next < files.length && !signal.aborted) {
        const lines = await countTextLines(join4(cwd, files[next++]), signal);
        total += lines;
      }
    };
    await Promise.all(Array.from({ length: COUNT_CONCURRENCY }, worker));
    if (signal.aborted) throw new GitNoAnswer("timed out");
    return total;
  };
  return await lastKnown("untracked-lines", cwd, count) ?? total;
}

// scripts/widgets/project-info.ts
var GIT_CACHE_TTL_MS = 5e3;
var gitCache = null;
async function getGitBranch(cwd) {
  const branch = branchFromHead(await readHead(cwd));
  if (branch) return branch;
  try {
    const result = await execGit(["rev-parse", "--abbrev-ref", "HEAD"], cwd, 500);
    return result.trim() || void 0;
  } catch {
    return void 0;
  }
}
async function isGitDirty(cwd) {
  const dirty = await lastKnown("dirty", cwd, async () => {
    const result = await execGit(["status", "--porcelain"], cwd, 1e3);
    return result.trim().length > 0;
  });
  return dirty ?? false;
}
function getAheadBehind(cwd) {
  return lastKnown("ahead-behind", cwd, async () => {
    const result = await execGit(["rev-list", "--left-right", "--count", "@{u}...HEAD"], cwd, 500);
    const parts = result.trim().split(/\s+/);
    if (parts.length !== 2) return null;
    return {
      behind: parseInt(parts[0], 10) || 0,
      ahead: parseInt(parts[1], 10) || 0
    };
  });
}
async function getGitRemoteUrl(cwd) {
  const url = await lastKnown("remote-url", cwd, async () => {
    const result = await execGit(["remote", "get-url", "origin"], cwd, 500);
    return normalizeGitUrl(result.trim());
  });
  return url ?? void 0;
}
function normalizeGitUrl(url) {
  const sshMatch = url.match(/^(?:ssh:\/\/)?git@([^:/]+)[:/](.+?)(?:\.git)?$/);
  if (sshMatch) return `https://${sshMatch[1]}/${sshMatch[2]}`;
  const httpsMatch = url.match(/^https?:\/\/(?:[^@/]+@)?(.+?)(?:\.git)?$/);
  if (httpsMatch) return `https://${httpsMatch[1]}`;
  return null;
}
async function getGitData(cwd) {
  if (gitCache && gitCache.cwd === cwd && Date.now() - gitCache.timestamp < GIT_CACHE_TTL_MS) {
    return gitCache.data;
  }
  const [branch, dirty, ab, remoteUrl] = await Promise.all([
    getGitBranch(cwd),
    isGitDirty(cwd),
    getAheadBehind(cwd),
    getGitRemoteUrl(cwd)
  ]);
  const data = { branch, dirty, ab, remoteUrl };
  gitCache = { cwd, data, timestamp: Date.now() };
  return data;
}
var projectInfoWidget = {
  id: "projectInfo",
  name: "Project Info",
  async getData(ctx) {
    const currentDir = ctx.stdin.workspace?.current_dir;
    if (!currentDir) {
      return null;
    }
    const projectDir = ctx.stdin.workspace?.project_dir;
    const dirName = basename(projectDir || currentDir);
    const subPath = projectDir && currentDir !== projectDir && currentDir.startsWith(projectDir + "/") ? relative(projectDir, currentDir) : void 0;
    const worktreeName = ctx.stdin.worktree?.name || ctx.stdin.workspace.git_worktree || void 0;
    const { branch, dirty, ab, remoteUrl } = await getGitData(currentDir);
    let gitBranch;
    let ahead;
    let behind;
    if (branch) {
      gitBranch = dirty ? `${branch}*` : branch;
      if (ab) {
        ahead = ab.ahead;
        behind = ab.behind;
      }
    }
    return {
      dirName,
      gitBranch,
      ahead,
      behind,
      subPath,
      worktreeName,
      remoteUrl: remoteUrl && branch ? `${remoteUrl}/tree/${branch.split("/").map(encodeURIComponent).join("/")}` : void 0
    };
  },
  render(data, _ctx) {
    const theme = getTheme();
    const parts = [];
    const dirDisplay = data.subPath ? `${ICON.folder} ${data.dirName} (${data.subPath})` : `${ICON.folder} ${data.dirName}`;
    parts.push(colorize(dirDisplay, theme.folder));
    if (data.gitBranch) {
      let branchStr = data.gitBranch;
      const aheadStr = (data.ahead ?? 0) > 0 ? `\u2191${data.ahead}` : "";
      const behindStr = (data.behind ?? 0) > 0 ? `\u2193${data.behind}` : "";
      const indicators = `${aheadStr}${behindStr}`;
      if (indicators) {
        branchStr += ` ${indicators}`;
      }
      parts.push(colorize(`(${osc8Link(data.remoteUrl, branchStr)})`, theme.branch));
    }
    if (data.worktreeName) {
      const name = data.worktreeName === data.dirName ? "" : `:${data.worktreeName}`;
      parts.push(colorize(`${ICON.tree} wt${name}`, theme.info));
    }
    return parts.join(" ");
  }
};

// scripts/widgets/pull-request.ts
var STATES = /* @__PURE__ */ new Map([
  ["approved", { color: "safe", mark: () => "\u2713" }],
  ["changes_requested", { color: "danger", mark: () => "\u2717" }],
  ["pending", { color: "warning", mark: () => "\u25CB" }],
  ["draft", { color: "secondary", mark: (t) => t.widgets.draft }]
]);
var pullRequestWidget = {
  id: "pullRequest",
  name: "Pull Request",
  async getData(ctx) {
    const { pr } = ctx.stdin;
    if (!pr || !Number.isInteger(pr.number)) return null;
    return {
      label: pr.kind === "mr" ? `MR !${pr.number}` : `PR #${pr.number}`,
      url: pr.url,
      reviewState: pr.review_state
    };
  },
  render(data, ctx) {
    const theme = getTheme();
    const link = osc8Link(data.url, data.label);
    const state = STATES.get(data.reviewState);
    if (!state) return colorize(link, theme.info);
    return colorize(`${link} ${state.mark(ctx.translations)}`, theme[state.color]);
  }
};

// scripts/widgets/config-counts.ts
import { readdir as readdir2, readFile as readFile5, stat as stat4 } from "fs/promises";
import { join as join5 } from "path";
var CONFIG_CACHE_TTL_MS = 3e4;
var EMPTY_FS_COUNTS = { claudeMd: 0, agentsMd: 0, rules: 0, mcps: 0, hooks: 0 };
var configCountsCache = null;
async function countFiles(dir, pattern) {
  try {
    const files = await readdir2(dir);
    if (pattern) {
      return files.filter((f) => pattern.test(f)).length;
    }
    return files.length;
  } catch {
    return 0;
  }
}
async function fileExists(path6) {
  try {
    await stat4(path6);
    return true;
  } catch {
    return false;
  }
}
async function countClaudeMd(projectDir) {
  const [root, nested] = await Promise.all([
    fileExists(join5(projectDir, "CLAUDE.md")),
    fileExists(join5(projectDir, ".claude", "CLAUDE.md"))
  ]);
  return (root ? 1 : 0) + (nested ? 1 : 0);
}
async function countAgentsMd(projectDir) {
  const [root, agentFiles] = await Promise.all([
    fileExists(join5(projectDir, "AGENTS.md")),
    countFiles(join5(projectDir, ".claude", "agents"), /\.md$/)
  ]);
  return (root ? 1 : 0) + agentFiles;
}
async function countMcps(projectDir) {
  const homeDir = process.env.HOME || "";
  const mcpPaths = [
    { path: join5(projectDir, ".mcp.json"), key: "mcpServers" },
    { path: join5(projectDir, ".claude", "mcp.json"), key: "mcpServers" },
    // Global MCP config follows CLAUDE_CONFIG_DIR; the XDG path below does not.
    { path: getClaudeJsonPath(), key: "mcpServers" },
    { path: join5(homeDir, ".config", "claude-code", "mcp.json"), key: "mcpServers" }
  ];
  const serverNames = await Promise.all(
    mcpPaths.map(async ({ path: path6, key }) => {
      try {
        const content = await readFile5(path6, "utf-8");
        const config = JSON.parse(content);
        return Object.keys({ ...config[key], ...config.projects?.[projectDir]?.[key] });
      } catch {
        return [];
      }
    })
  );
  return new Set(serverNames.flat()).size;
}
var configCountsWidget = {
  id: "configCounts",
  name: "Config Counts",
  async getData(ctx) {
    const currentDir = ctx.stdin.workspace?.current_dir;
    if (!currentDir) {
      return null;
    }
    const launchDir = ctx.stdin.workspace?.project_dir || currentDir;
    const addedDirs = ctx.stdin.workspace?.added_dirs?.length ?? 0;
    if (configCountsCache?.projectDir === currentDir && configCountsCache.launchDir === launchDir && configCountsCache.claudeJsonPath === getClaudeJsonPath() && Date.now() - configCountsCache.timestamp < CONFIG_CACHE_TTL_MS) {
      if (!configCountsCache.data && addedDirs === 0) return null;
      const fsData2 = configCountsCache.data ?? EMPTY_FS_COUNTS;
      return { ...fsData2, addedDirs };
    }
    const claudeDir = join5(currentDir, ".claude");
    const [claudeMd, agentsMd, rules, mcps, hooks] = await Promise.all([
      countClaudeMd(currentDir),
      countAgentsMd(currentDir),
      countFiles(join5(claudeDir, "rules")),
      countMcps(launchDir),
      countFiles(join5(claudeDir, "hooks"))
    ]);
    const fsData = claudeMd === 0 && agentsMd === 0 && rules === 0 && mcps === 0 && hooks === 0 ? null : { claudeMd, agentsMd, rules, mcps, hooks };
    configCountsCache = {
      projectDir: currentDir,
      launchDir,
      claudeJsonPath: getClaudeJsonPath(),
      data: fsData,
      timestamp: Date.now()
    };
    if (!fsData && addedDirs === 0) return null;
    return { ...fsData ?? EMPTY_FS_COUNTS, addedDirs };
  },
  render(data, ctx) {
    const { translations: t } = ctx;
    const parts = [];
    if (data.claudeMd > 0) {
      parts.push(`${t.widgets.claudeMd}: ${data.claudeMd}`);
    }
    if (data.agentsMd > 0) {
      parts.push(`${t.widgets.agentsMd}: ${data.agentsMd}`);
    }
    if (data.rules > 0) {
      parts.push(`${t.widgets.rules}: ${data.rules}`);
    }
    if (data.mcps > 0) {
      parts.push(`${t.widgets.mcps}: ${data.mcps}`);
    }
    if (data.hooks > 0) {
      parts.push(`${t.widgets.hooks}: ${data.hooks}`);
    }
    if (data.addedDirs > 0) {
      parts.push(`${t.widgets.addedDirs}: ${data.addedDirs}`);
    }
    return colorize(parts.join(", "), getTheme().secondary);
  }
};

// scripts/utils/session.ts
import { readFile as readFile6, mkdir as mkdir2, open, readdir as readdir3, unlink as unlink2, stat as stat5 } from "fs/promises";
import { join as join6 } from "path";
import { homedir as homedir2 } from "os";
var SESSION_DIR = join6(homedir2(), ".cache", "claude-dashboard", "sessions");
var SESSION_MAX_AGE_SECONDS = 604800;
var CLEANUP_INTERVAL_MS2 = 36e5;
function isErrnoException(error, code) {
  return error instanceof Error && "code" in error && error.code === code;
}
var lastCleanupTime2 = 0;
var sessionCache = /* @__PURE__ */ new Map();
var pendingRequests2 = /* @__PURE__ */ new Map();
function sanitizeSessionId(sessionId) {
  return sessionId.replace(/[^a-zA-Z0-9-_]/g, "");
}
async function getSessionStartTime(sessionId) {
  const safeSessionId = sanitizeSessionId(sessionId);
  if (sessionCache.has(safeSessionId)) {
    return sessionCache.get(safeSessionId);
  }
  const pending = pendingRequests2.get(safeSessionId);
  if (pending) {
    return pending;
  }
  const promise = getOrCreateSessionStartTimeImpl(safeSessionId);
  pendingRequests2.set(safeSessionId, promise);
  try {
    return await promise;
  } finally {
    pendingRequests2.delete(safeSessionId);
  }
}
async function getOrCreateSessionStartTimeImpl(safeSessionId) {
  const sessionFile = join6(SESSION_DIR, `${safeSessionId}.json`);
  try {
    const content = await readFile6(sessionFile, "utf-8");
    const data = JSON.parse(content);
    if (typeof data.startTime !== "number") {
      debugLog("session", `Invalid session file format for ${safeSessionId}`);
      throw new Error("Invalid session file format");
    }
    sessionCache.set(safeSessionId, data.startTime);
    return data.startTime;
  } catch (error) {
    if (!isErrnoException(error, "ENOENT")) {
      debugLog("session", `Failed to read session ${safeSessionId}`, error);
    }
    const startTime = Date.now();
    try {
      await mkdir2(SESSION_DIR, { recursive: true });
      const fileHandle = await open(sessionFile, "wx");
      try {
        await fileHandle.writeFile(JSON.stringify({ startTime }), "utf-8");
      } finally {
        await fileHandle.close();
      }
      sessionCache.set(safeSessionId, startTime);
      cleanupExpiredSessions().catch(() => {
      });
      return startTime;
    } catch (writeError) {
      if (isErrnoException(writeError, "EEXIST")) {
        try {
          const content = await readFile6(sessionFile, "utf-8");
          const data = JSON.parse(content);
          if (typeof data.startTime === "number") {
            sessionCache.set(safeSessionId, data.startTime);
            return data.startTime;
          }
        } catch {
          debugLog("session", `Failed to read existing session ${safeSessionId} after EEXIST`);
        }
      }
      if (!isErrnoException(writeError, "EEXIST")) {
        debugLog("session", `Failed to persist session ${safeSessionId}`, writeError);
      }
      sessionCache.set(safeSessionId, startTime);
      return startTime;
    }
  }
}
async function getSessionElapsedMs(sessionId) {
  const startTime = await getSessionStartTime(sessionId);
  return Date.now() - startTime;
}
async function getSessionElapsedMinutes(ctx, minMinutes = 1) {
  const stdinMs = ctx.stdin.cost?.total_duration_ms;
  const elapsedMs = typeof stdinMs === "number" && stdinMs > 0 ? stdinMs : await getSessionElapsedMs(ctx.stdin.session_id || "default");
  const elapsedMinutes = elapsedMs / (1e3 * 60);
  if (elapsedMinutes < minMinutes) return null;
  return elapsedMinutes;
}
async function cleanupExpiredSessions() {
  const now = Date.now();
  if (now - lastCleanupTime2 < CLEANUP_INTERVAL_MS2) {
    return;
  }
  lastCleanupTime2 = now;
  try {
    const files = await readdir3(SESSION_DIR);
    const cutoffTime = now - SESSION_MAX_AGE_SECONDS * 1e3;
    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      try {
        const filePath = join6(SESSION_DIR, file);
        const fileStat = await stat5(filePath);
        if (fileStat.mtimeMs < cutoffTime) {
          await unlink2(filePath);
          debugLog("session", `Cleaned up expired session: ${file}`);
        }
      } catch {
      }
    }
  } catch {
  }
}

// scripts/widgets/session-duration.ts
var sessionDurationWidget = {
  id: "sessionDuration",
  name: "Session Duration",
  async getData(ctx) {
    const stdinDuration = ctx.stdin.cost?.total_duration_ms;
    if (typeof stdinDuration === "number" && stdinDuration > 0) {
      return { elapsedMs: stdinDuration };
    }
    const sessionId = ctx.stdin.session_id || "default";
    const elapsedMs = await getSessionElapsedMs(sessionId);
    return { elapsedMs };
  },
  render(data, ctx) {
    const { translations: t } = ctx;
    const duration = formatDuration(data.elapsedMs, t.time);
    return colorize(`${ICON.stopwatch} ${duration}`, getTheme().secondary);
  }
};

// scripts/utils/transcript-parser.ts
import { open as open2, readFile as readFile7, stat as stat6 } from "fs/promises";
import { basename as basename2 } from "path";
var cachedTranscript = null;
var pendingTranscripts = /* @__PURE__ */ new Map();
var SUBAGENT_TRANSCRIPT_RE = /[\\/]subagents[\\/]agent-[^\\/]+\.jsonl$/;
var HEAD_BYTES = 1024;
var PARSE_CHUNK_BYTES = 16 * 1024 * 1024;
function createParsedTranscript() {
  return {
    toolUses: /* @__PURE__ */ new Map(),
    completedToolCount: 0,
    runningToolIds: /* @__PURE__ */ new Set(),
    lastTodoWriteInput: null,
    activeAgentIds: /* @__PURE__ */ new Set(),
    completedAgentCount: 0,
    tasks: /* @__PURE__ */ new Map(),
    nextTaskId: 1,
    pendingTaskCreates: /* @__PURE__ */ new Map(),
    pendingTaskUpdates: /* @__PURE__ */ new Map(),
    activeSlashCommand: null,
    sessionOutputTokens: 0,
    sessionRequestMs: 0,
    sessionConsumedTokens: 0,
    lastRequestOutput: 0,
    lastRequestInput: 0,
    turns: [],
    turnCount: 0,
    touchedFiles: /* @__PURE__ */ new Map(),
    toolErrors: [],
    backgroundTasks: /* @__PURE__ */ new Map(),
    hasOwnRequest: false,
    closedCostUSD: 0,
    firstRequestSinceCloseAt: null
  };
}
var MAX_TURNS = 50;
var MAX_TOUCHED_FILES = 200;
var MAX_TOOL_ERRORS = 30;
var MAX_BACKGROUND_TASKS = 30;
var LINE_MAX_CHARS = 120;
var FILE_WRITE_TOOLS = {
  Edit: "file_path",
  Write: "file_path",
  MultiEdit: "file_path",
  NotebookEdit: "notebook_path"
};
var COMMAND_ARGS_RE = /<command-args>([^<]*)<\/command-args>/;
var BASH_INPUT_RE = /^<bash-input>([\s\S]*?)<\/bash-input>/;
var SYSTEM_REMINDER_RE = /<system-reminder>[\s\S]*?<\/system-reminder>/g;
function isAgentTool(name) {
  return name === "Agent" || name === "Task";
}
function toolLabel(name, target) {
  return target ? `${name}(${target})` : name;
}
function oneLine(text, max) {
  return truncate(text.replace(/\s+/g, " ").trim(), max);
}
function promptText(content) {
  if (typeof content === "string") return content;
  if (content.some((b) => b.type === "tool_result")) return null;
  return content.filter((b) => b.type === "text" && typeof b.text === "string").map((b) => b.text).join("\n");
}
function classifyText(raw) {
  const text = (raw.includes("<system-reminder>") ? raw.replace(SYSTEM_REMINDER_RE, "") : raw).trim();
  if (!text) return null;
  const cmd = text.match(SLASH_COMMAND_TAG_RE);
  if (cmd) {
    const name = cmd[1].trim();
    if (!name.startsWith("/")) return null;
    const args = text.match(COMMAND_ARGS_RE)?.[1] ?? "";
    return oneLine(`${name} ${args}`, LINE_MAX_CHARS);
  }
  const bash = text.match(BASH_INPUT_RE);
  if (bash) return oneLine(`!${bash[1]}`, LINE_MAX_CHARS);
  if (text.startsWith("<")) return null;
  return oneLine(text, LINE_MAX_CHARS);
}
function toolResultText(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((b) => b && typeof b === "object" && typeof b.text === "string" ? b.text : "").join("\n");
}
function errorMessage(text) {
  const cleaned = text.replace(/<\/?tool_use_error>/g, "").trim();
  return oneLine(cleaned.split("\n")[0] ?? "", LINE_MAX_CHARS);
}
function capMap(map, max) {
  for (const key of map.keys()) {
    if (map.size <= max) break;
    map.delete(key);
  }
}
function pushCapped(list, item, max) {
  list.push(item);
  if (list.length > max) list.splice(0, list.length - max);
}
function xmlTag(text, tag) {
  const open4 = `<${tag}>`;
  const start = text.indexOf(open4);
  if (start < 0) return void 0;
  const end = text.indexOf(`</${tag}>`, start);
  return end < 0 ? void 0 : text.slice(start + open4.length, end).trim();
}
function launchedTaskId(toolName, outcome) {
  if (isAgentTool(toolName)) return outcome.status === "async_launched" ? outcome.agentId : void 0;
  if (toolName === "Bash") return outcome.backgroundTaskId;
  if (toolName === "Monitor") return outcome.taskId;
  return void 0;
}
function isTaskNotification(text) {
  return typeof text === "string" && text.trimStart().startsWith("<task-notification>");
}
function queuedMessage(entry) {
  if (entry.type === "queue-operation") return entry.operation === "enqueue" ? entry.content : void 0;
  if (entry.type === "attachment" && entry.attachment?.type === "queued_command") return entry.attachment.prompt;
  return void 0;
}
function applyTaskNotification(existing, text, at) {
  const id = xmlTag(text, "task-id");
  if (!id) return;
  const task = existing.backgroundTasks.get(id);
  const status = xmlTag(text, "status");
  if (!task || !status) return;
  task.status = status;
  const summary = xmlTag(text, "summary");
  if (summary) task.summary = oneLine(summary, LINE_MAX_CHARS);
  task.endedAt = at;
}
var SLASH_COMMAND_TAG_RE = /<command-name>([^<]+)<\/command-name>/;
function parseJsonlContent(content) {
  const entries = [];
  for (const line of content.split("\n")) {
    if (!line) continue;
    try {
      entries.push(JSON.parse(line));
    } catch {
    }
  }
  return entries;
}
function trackCost(existing, entry, at) {
  if (entry.type === "cost-state" && typeof entry.totalCostUSD === "number") {
    existing.closedCostUSD = entry.totalCostUSD;
    existing.firstRequestSinceCloseAt = null;
  } else if (entry.type === "assistant" && !entry.forkedFrom) {
    existing.hasOwnRequest = true;
    if (Number.isFinite(at)) {
      existing.firstRequestSinceCloseAt = Math.min(existing.firstRequestSinceCloseAt ?? at, at);
    }
  }
}
function processEntries(entries, existing, sidechain = false) {
  for (const entry of entries) {
    const isMain = sidechain || !entry.isSidechain;
    const at = entry.timestamp ? Date.parse(entry.timestamp) : NaN;
    if (isMain) trackThread(existing, entry, at);
    trackCost(existing, entry, at);
    if (!existing.sessionStartTime && entry.timestamp) {
      existing.sessionStartTime = new Date(entry.timestamp).getTime();
    }
    if (entry.customTitle) {
      existing.sessionName = entry.customTitle;
    }
    if (entry.type === "assistant" && Array.isArray(entry.message?.content)) {
      for (const block of entry.message.content) {
        if (block.type === "tool_use" && block.id && block.name) {
          existing.toolUses.set(block.id, {
            name: block.name,
            timestamp: entry.timestamp,
            target: extractToolTarget(block.name, block.input),
            input: retainToolInput(block.name, block.input)
          });
          existing.runningToolIds.add(block.id);
          const turn = isMain ? existing.turns.at(-1) : void 0;
          if (turn) {
            turn.tools++;
            if (isAgentTool(block.name)) turn.agents++;
          }
          if (isAgentTool(block.name)) {
            existing.activeAgentIds.add(block.id);
          }
          if (block.name === "TaskCreate") {
            const input = block.input;
            if (input?.subject) {
              const seqId = String(existing.nextTaskId);
              existing.nextTaskId++;
              existing.pendingTaskCreates.set(block.id, {
                subject: input.subject,
                status: normalizeTaskStatus(input.status || "pending"),
                seqId
              });
            }
          } else if (block.name === "TaskUpdate") {
            const input = block.input;
            if (input?.taskId) {
              existing.pendingTaskUpdates.set(block.id, {
                taskId: input.taskId,
                status: input.status,
                subject: input.subject
              });
            }
          }
        }
      }
    }
    if (entry.type === "user" && entry.message?.content !== void 0) {
      const content = entry.message.content;
      let matchedName = null;
      let hasText = false;
      if (typeof content === "string") {
        const m = content.match(SLASH_COMMAND_TAG_RE);
        if (m) {
          const name = m[1].trim();
          if (name.startsWith("/")) {
            matchedName = name;
            hasText = true;
          }
        } else {
          const trimmed = content.trim();
          if (trimmed.length > 0 && !trimmed.startsWith("<")) {
            hasText = true;
          }
        }
      } else if (Array.isArray(content)) {
        for (const block of content) {
          if (block.type !== "text" || typeof block.text !== "string") continue;
          hasText = true;
          const m = block.text.match(SLASH_COMMAND_TAG_RE);
          if (m) {
            const name = m[1].trim();
            if (name.startsWith("/")) matchedName = name;
            break;
          }
        }
      }
      if (hasText) {
        existing.activeSlashCommand = matchedName ? {
          name: matchedName,
          startTime: entry.timestamp ? new Date(entry.timestamp).getTime() : Date.now()
        } : null;
      }
    }
    if (entry.type === "user" && Array.isArray(entry.message?.content)) {
      for (const block of entry.message.content) {
        if (block.type === "tool_result" && block.tool_use_id) {
          existing.completedToolCount++;
          existing.runningToolIds.delete(block.tool_use_id);
          if (existing.activeAgentIds.delete(block.tool_use_id)) {
            existing.completedAgentCount++;
          }
          const tool = existing.toolUses.get(block.tool_use_id);
          if (tool?.name === "TodoWrite") {
            existing.lastTodoWriteInput = tool.input;
          }
          if (isMain) trackToolResult(existing, block, tool, entry.toolUseResult, Number.isFinite(at) ? at : Date.now());
          const pendingCreate = existing.pendingTaskCreates.get(block.tool_use_id);
          if (pendingCreate) {
            existing.tasks.set(pendingCreate.seqId, {
              subject: pendingCreate.subject,
              status: pendingCreate.status
            });
            existing.pendingTaskCreates.delete(block.tool_use_id);
          }
          const pendingUpdate = existing.pendingTaskUpdates.get(block.tool_use_id);
          if (pendingUpdate) {
            const task = existing.tasks.get(pendingUpdate.taskId);
            if (task) {
              if (pendingUpdate.status) task.status = normalizeTaskStatus(pendingUpdate.status);
              if (pendingUpdate.subject) task.subject = pendingUpdate.subject;
            }
            existing.pendingTaskUpdates.delete(block.tool_use_id);
          }
          existing.toolUses.delete(block.tool_use_id);
        }
      }
    }
    accountTokens(existing, entry, isMain, at);
  }
}
function trackThread(existing, entry, at) {
  if (Number.isFinite(at)) existing.lastEntryAt = at;
  if (entry.type === "assistant") {
    const model = entry.message?.model;
    if (model && !model.startsWith("<")) existing.lastModel = model;
    existing.lastStopReason = entry.message?.stop_reason ?? void 0;
    const turn2 = existing.turns.at(-1);
    if (turn2 && Number.isFinite(at)) turn2.lastAt = at;
    return;
  }
  const noticeAt = Number.isFinite(at) ? at : Date.now();
  const queued = queuedMessage(entry);
  if (isTaskNotification(queued)) applyTaskNotification(existing, queued, noticeAt);
  if (entry.type !== "user" || entry.message?.content === void 0) return;
  const text = promptText(entry.message.content);
  const isNotification = isTaskNotification(text);
  if (isNotification) applyTaskNotification(existing, text, noticeAt);
  const prompt = text === null || isNotification || entry.isMeta ? null : classifyText(text);
  if (text === null || isNotification || prompt !== null) existing.lastStopReason = void 0;
  if (prompt === null || !Number.isFinite(at)) return;
  const turn = { at, prompt, lastAt: at, tokensIn: 0, tokensOut: 0, tools: 0, agents: 0 };
  pushCapped(existing.turns, turn, MAX_TURNS);
  existing.turnCount++;
}
function trackToolResult(existing, block, tool, toolUseResult, at) {
  if (block.is_error) {
    pushCapped(
      existing.toolErrors,
      { at, tool: tool?.name ?? "Tool", target: tool?.target, message: errorMessage(toolResultText(block.content)) },
      MAX_TOOL_ERRORS
    );
    return;
  }
  if (!tool) return;
  const pathField = FILE_WRITE_TOOLS[tool.name];
  const filePath = pathField ? tool.input?.[pathField] : void 0;
  if (typeof filePath === "string") {
    const prev = existing.touchedFiles.get(filePath);
    existing.touchedFiles.set(filePath, { edits: (prev?.edits ?? 0) + 1, lastAt: at });
    capMap(existing.touchedFiles, MAX_TOUCHED_FILES);
  }
  if (!toolUseResult || typeof toolUseResult !== "object") return;
  const outcome = toolUseResult;
  const resumed = outcome.resumedAgentId ? existing.backgroundTasks.get(outcome.resumedAgentId) : void 0;
  if (resumed) Object.assign(resumed, { status: "running", startedAt: at, endedAt: void 0, summary: void 0 });
  const id = launchedTaskId(tool.name, outcome);
  if (id) {
    const isAgent = isAgentTool(tool.name);
    const input = tool.input;
    const description = input?.description;
    existing.backgroundTasks.set(id, {
      kind: isAgent ? "agent" : tool.name === "Bash" ? "bash" : "other",
      description: typeof description === "string" ? oneLine(description, LINE_MAX_CHARS) : tool.target,
      startedAt: at,
      status: "running",
      agentType: input?.subagent_type,
      agentModel: input?.model
    });
    capMap(existing.backgroundTasks, MAX_BACKGROUND_TASKS);
  }
}
function isMeasured(outputTokens, durationMs) {
  return outputTokens > 0 && durationMs !== void 0 && durationMs > 0;
}
function accountTokens(existing, entry, isMain, t) {
  if (!isMain) return;
  if (entry.type !== "user" && entry.type !== "assistant") return;
  if (entry.type === "user") {
    if (Number.isFinite(t)) existing.lastBoundaryAt = t;
    return;
  }
  const msg = entry.message;
  const msgId = msg?.id;
  if (!msgId) return;
  if (msgId !== existing.lastRequestId) {
    existing.lastRequestId = msgId;
    existing.lastRequestOutput = 0;
    existing.lastRequestInput = 0;
    existing.lastRequestDurationMs = void 0;
    existing.lastRequestStartAt = existing.lastBoundaryAt;
  }
  const prevOut = existing.lastRequestOutput;
  const prevIn = existing.lastRequestInput;
  const prevMs = existing.lastRequestDurationMs;
  const usage = msg?.usage;
  existing.lastRequestOutput = Math.max(prevOut, tokenCount(usage?.output_tokens));
  existing.lastRequestInput = Math.max(
    prevIn,
    tokenCount(usage?.input_tokens) + tokenCount(usage?.cache_creation_input_tokens)
  );
  existing.sessionConsumedTokens += existing.lastRequestInput - prevIn + existing.lastRequestOutput - prevOut;
  const turn = existing.turns.at(-1);
  if (turn) {
    turn.tokensIn += existing.lastRequestInput - prevIn;
    turn.tokensOut += existing.lastRequestOutput - prevOut;
  }
  const start = existing.lastRequestStartAt;
  if (Number.isFinite(t) && start !== void 0 && t > start) {
    existing.lastRequestDurationMs = t - start;
  }
  if (isMeasured(prevOut, prevMs)) {
    existing.sessionOutputTokens -= prevOut;
    existing.sessionRequestMs -= prevMs;
  }
  if (isMeasured(existing.lastRequestOutput, existing.lastRequestDurationMs)) {
    existing.sessionOutputTokens += existing.lastRequestOutput;
    existing.sessionRequestMs += existing.lastRequestDurationMs;
  }
}
var STATE_SIGNATURE = `${VERSION}:${Object.keys(createParsedTranscript()).sort().join(",")}`;
function stateCachePath(transcriptPath) {
  return fileCachePath(`transcript-${hashToken(transcriptPath)}.json`);
}
function stateReplacer(_key, value) {
  if (value instanceof Map) return { __map: [...value] };
  if (value instanceof Set) return { __set: [...value] };
  return value;
}
function stateReviver(_key, value) {
  if (value && typeof value === "object") {
    const tagged = value;
    if (Array.isArray(tagged.__map)) return new Map(tagged.__map);
    if (Array.isArray(tagged.__set)) return new Set(tagged.__set);
  }
  return value;
}
async function loadPersistedState(transcriptPath) {
  try {
    const raw = await readFile7(stateCachePath(transcriptPath), "utf-8");
    const entry = JSON.parse(raw, stateReviver);
    const persisted = entry.data;
    if (persisted?.signature !== STATE_SIGNATURE || !persisted.state) return null;
    if (persisted.state.path !== transcriptPath) return null;
    return persisted.state;
  } catch {
    return null;
  }
}
async function persistState(state) {
  const payload = JSON.parse(JSON.stringify({ signature: STATE_SIGNATURE, state }, stateReplacer));
  await saveFileCache(stateCachePath(state.path), payload);
}
async function readBytes(filePath, offset, end) {
  const length = end - offset;
  if (length <= 0) return Buffer.alloc(0);
  const fd = await open2(filePath, "r");
  try {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await fd.read(buffer, 0, length, offset);
    return buffer.subarray(0, bytesRead);
  } finally {
    await fd.close();
  }
}
async function readCompleteLines(filePath, offset, limit) {
  const buffer = await readBytes(filePath, offset, limit);
  const end = buffer.lastIndexOf(10) + 1;
  const tail = buffer.subarray(end).toString("utf-8");
  if (tail.trim() && isCompleteJson(tail)) {
    return { content: buffer.toString("utf-8"), nextOffset: offset + buffer.length };
  }
  return { content: buffer.subarray(0, end).toString("utf-8"), nextOffset: offset + end };
}
function isCompleteJson(line) {
  try {
    JSON.parse(line);
    return true;
  } catch {
    return false;
  }
}
async function readHead2(filePath, parsedSize) {
  return hashToken((await readBytes(filePath, 0, Math.min(parsedSize, HEAD_BYTES))).toString("utf-8"));
}
async function isResumable(state, fileSize) {
  if (state.size > fileSize) return false;
  if (state.size === 0 || state.size === fileSize) return true;
  return state.head === await readHead2(state.path, state.size);
}
function parseTranscript(transcriptPath) {
  const pending = pendingTranscripts.get(transcriptPath);
  if (pending) return pending;
  const parse = parseTranscriptFile(transcriptPath).finally(() => pendingTranscripts.delete(transcriptPath));
  pendingTranscripts.set(transcriptPath, parse);
  return parse;
}
async function parseTranscriptFile(transcriptPath) {
  try {
    const fileSize = (await stat6(transcriptPath)).size;
    let state = cachedTranscript?.path === transcriptPath ? cachedTranscript : await loadPersistedState(transcriptPath);
    if (state && !await isResumable(state, fileSize)) state = null;
    if (!state) state = { path: transcriptPath, size: 0, head: hashToken(""), data: createParsedTranscript() };
    let limit = state.size;
    while (limit < fileSize) {
      limit = Math.min(limit + Math.max(PARSE_CHUNK_BYTES, limit - state.size), fileSize);
      const { content, nextOffset } = await readCompleteLines(transcriptPath, state.size, limit);
      if (nextOffset === state.size) continue;
      processEntries(parseJsonlContent(content), state.data, SUBAGENT_TRANSCRIPT_RE.test(transcriptPath));
      if (state.size < HEAD_BYTES) state.head = await readHead2(transcriptPath, nextOffset);
      state.size = nextOffset;
      await persistState(state);
    }
    cachedTranscript = state;
    return state.data;
  } catch (error) {
    debugLog("transcript", `Failed to parse ${transcriptPath}`, error);
    return null;
  }
}
function retainToolInput(name, input) {
  if (!input || typeof input !== "object") return void 0;
  const inp = input;
  switch (name) {
    case "Agent":
    case "Task":
      return { description: inp.description, subagent_type: inp.subagent_type, model: inp.model };
    case "TodoWrite":
      return { todos: inp.todos };
    case "Bash":
    case "Monitor":
      return typeof inp.description === "string" ? { description: inp.description } : void 0;
    case "Edit":
    case "Write":
    case "MultiEdit":
      return { file_path: inp.file_path };
    case "NotebookEdit":
      return { notebook_path: inp.notebook_path };
    default:
      return void 0;
  }
}
function extractToolTarget(name, input) {
  if (!input || typeof input !== "object") return void 0;
  const inp = input;
  switch (name) {
    case "Read":
    case "Write":
    case "Edit":
    case "MultiEdit":
      return typeof inp.file_path === "string" ? basename2(inp.file_path) : void 0;
    case "NotebookEdit":
      return typeof inp.notebook_path === "string" ? basename2(inp.notebook_path) : void 0;
    case "Glob":
    case "Grep":
      return typeof inp.pattern === "string" ? oneLine(inp.pattern, 20) : void 0;
    case "Bash":
      return typeof inp.command === "string" ? oneLine(inp.command, 25) : void 0;
    default:
      return void 0;
  }
}
function getRunningTools(transcript) {
  const running = [];
  for (const id of transcript.runningToolIds) {
    const tool = transcript.toolUses.get(id);
    if (!tool) continue;
    running.push({
      name: tool.name,
      startTime: tool.timestamp ? new Date(tool.timestamp).getTime() : Date.now(),
      target: tool.target
    });
  }
  return running;
}
function getCompletedToolCount(transcript) {
  return transcript.completedToolCount;
}
function normalizeTaskStatus(status) {
  switch (status) {
    case "not_started":
      return "pending";
    case "running":
      return "in_progress";
    case "complete":
    case "done":
      return "completed";
    default:
      return status;
  }
}
function extractTodoProgress(transcript) {
  const lastTodoWrite = transcript.lastTodoWriteInput;
  if (!lastTodoWrite || typeof lastTodoWrite !== "object") {
    return null;
  }
  const input = lastTodoWrite;
  if (!Array.isArray(input.todos)) {
    return null;
  }
  const todos = input.todos;
  const completed = todos.filter((t) => normalizeTaskStatus(t.status) === "completed").length;
  const total = todos.length;
  const current = todos.find((t) => {
    const s = normalizeTaskStatus(t.status);
    return s === "in_progress" || s === "pending";
  });
  return {
    current: current ? {
      content: current.content,
      status: normalizeTaskStatus(current.status)
    } : void 0,
    completed,
    total
  };
}
function extractTaskProgress(transcript) {
  if (transcript.tasks.size === 0) return null;
  const all = [...transcript.tasks.values()];
  const completed = all.filter((t) => t.status === "completed").length;
  const current = all.find(
    (t) => t.status === "in_progress" || t.status === "pending"
  );
  return {
    current: current ? { content: current.subject, status: current.status } : void 0,
    completed,
    total: all.length
  };
}
function extractTodoOrTaskProgress(transcript) {
  return extractTaskProgress(transcript) ?? extractTodoProgress(transcript);
}
async function getTranscript(ctx) {
  const transcriptPath = ctx.stdin.transcript_path;
  if (!transcriptPath) return null;
  return parseTranscript(transcriptPath);
}
function extractAgentStatus(transcript, stale = /* @__PURE__ */ new Set()) {
  const active = [];
  const add = (type, model, description, startedAt) => active.push({ name: type || "Agent", description, model: resolveSubagentModel(type, model), startedAt });
  for (const id of transcript.activeAgentIds) {
    const tool = transcript.toolUses.get(id);
    if (!tool) continue;
    const input = tool.input;
    add(input?.subagent_type, input?.model, input?.description, tool.timestamp ? Date.parse(tool.timestamp) : void 0);
  }
  let inBackground = 0;
  for (const [id, task] of transcript.backgroundTasks) {
    if (task.kind !== "agent" || task.status !== "running") continue;
    inBackground++;
    if (!stale.has(id)) add(task.agentType, task.agentModel, task.description, task.startedAt);
  }
  return { active, completed: transcript.completedAgentCount - inBackground };
}
var ENV_DEFAULT_SUBAGENT_TYPES = /* @__PURE__ */ new Set(["general-purpose", "claude"]);
function resolveSubagentModel(subagentType, explicitModel, env = process.env) {
  if (subagentType === "fork") return void 0;
  const envModel = env.CLAUDE_CODE_SUBAGENT_MODEL?.trim() || void 0;
  const force = env.CLAUDE_CODE_SUBAGENT_MODEL_FORCE;
  const forced = force === "1" || force === "true";
  if (forced && envModel && subagentType !== "Explore") return envModel;
  if (explicitModel?.trim()) return explicitModel.trim();
  if (envModel && subagentType && ENV_DEFAULT_SUBAGENT_TYPES.has(subagentType)) {
    return envModel;
  }
  return void 0;
}
function getActiveSlashCommand(transcript) {
  return transcript.activeSlashCommand;
}
function extractTodoList(transcript) {
  if (transcript.tasks.size > 0) {
    return [...transcript.tasks.values()].map((t) => ({ content: t.subject, status: t.status }));
  }
  const input = transcript.lastTodoWriteInput;
  if (!input || !Array.isArray(input.todos)) return [];
  return input.todos.filter((t) => typeof t.content === "string").map((t) => ({ content: t.content, status: normalizeTaskStatus(String(t.status ?? "pending")) }));
}

// scripts/widgets/tool-activity.ts
var toolActivityWidget = {
  id: "toolActivity",
  name: "Tool Activity",
  async getData(ctx) {
    const transcript = await getTranscript(ctx);
    if (!transcript) return null;
    const running = getRunningTools(transcript);
    const completed = getCompletedToolCount(transcript);
    return { running, completed };
  },
  render(data, ctx) {
    const { translations: t } = ctx;
    const theme = getTheme();
    if (data.running.length === 0) {
      return colorize(
        `${t.widgets.tools}: ${data.completed} ${t.widgets.done}`,
        theme.secondary
      );
    }
    const runningNames = data.running.slice(0, 2).map((r) => r.target ? `${r.name}(${r.target})` : r.name).join(", ");
    const more = data.running.length > 2 ? ` +${data.running.length - 2}` : "";
    return `${colorize(ICON.gear, theme.warning)} ${runningNames}${more} (${data.completed} ${t.widgets.done})`;
  }
};

// scripts/utils/subagents.ts
import { readdir as readdir4, readFile as readFile8, stat as stat7 } from "fs/promises";
import { join as join7 } from "path";
var STALE_AFTER_MS = 10 * 60 * 1e3;
function isQuiet(lastWrite2, now) {
  return now - lastWrite2 > STALE_AFTER_MS;
}
var MAX_SUBAGENTS = 20;
var META_SUFFIX = ".meta.json";
function subagentsDir(transcriptPath) {
  return join7(transcriptPath.replace(/\.jsonl$/, ""), "subagents");
}
async function lastWrite(dir, base) {
  return (await stat7(join7(dir, `${base}.jsonl`)).catch(() => null))?.mtimeMs;
}
async function staleTaskIds(transcriptPath, transcript, now = Date.now()) {
  const dir = subagentsDir(transcriptPath);
  const stale = /* @__PURE__ */ new Set();
  await Promise.all(
    [...transcript.backgroundTasks].map(async ([id, task]) => {
      if (task.status !== "running" || !isQuiet(task.startedAt, now)) return;
      const last = task.kind === "agent" ? await lastWrite(dir, `agent-${id}`) : transcript.lastEntryAt;
      if (isQuiet(last ?? task.startedAt, now)) stale.add(id);
    })
  );
  return stale;
}
async function readMeta(path6) {
  try {
    const meta = JSON.parse(await readFile8(path6, "utf-8"));
    return meta && typeof meta === "object" ? meta : null;
  } catch {
    return null;
  }
}
async function scanOne(dir, base, mtime, now) {
  const [meta, parsed] = await Promise.all([
    readMeta(join7(dir, `${base}${META_SUFFIX}`)),
    parseTranscript(join7(dir, `${base}.jsonl`))
  ]);
  if (!meta || !parsed) return null;
  let status = parsed.lastStopReason === "end_turn" ? "done" : "running";
  if (status === "running" && isQuiet(mtime, now)) status = "stale";
  const running = getRunningTools(parsed).at(-1);
  return {
    id: base.replace(/^agent-/, ""),
    type: typeof meta.agentType === "string" ? meta.agentType : "agent",
    description: typeof meta.description === "string" ? meta.description : void 0,
    model: parsed.lastModel,
    status,
    startedAt: parsed.sessionStartTime,
    lastAt: parsed.lastEntryAt ?? mtime,
    tools: parsed.completedToolCount,
    runningTool: running ? toolLabel(running.name, running.target) : void 0,
    touchedFiles: parsed.touchedFiles
  };
}
function applyNotification(agent, notified) {
  if (agent.status === "done" || !notified || notified.status === "running") return agent;
  return notified.status === "completed" ? { ...agent, status: "done" } : { ...agent, status: "failed", endStatus: notified.status };
}
var STATUS_ORDER = { running: 0, stale: 1, failed: 2, done: 3 };
async function listSubagents(transcriptPath, now = Date.now(), limit = MAX_SUBAGENTS, notifications = /* @__PURE__ */ new Map()) {
  const dir = subagentsDir(transcriptPath);
  let files;
  try {
    files = await readdir4(dir);
  } catch {
    return [];
  }
  const bases = files.filter((f) => f.endsWith(META_SUFFIX)).map((f) => f.slice(0, -META_SUFFIX.length));
  const withMtime = await Promise.all(
    bases.map(async (base) => ({ base, mtime: await lastWrite(dir, base) }))
  );
  const recent = withMtime.filter((x) => x.mtime !== void 0).sort((a, b) => b.mtime - a.mtime).slice(0, limit);
  const scanned = await Promise.all(recent.map(({ base, mtime }) => scanOne(dir, base, mtime, now)));
  return scanned.filter((a) => a !== null).map((a) => applyNotification(a, notifications.get(a.id))).sort(
    (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || (b.startedAt ?? 0) - (a.startedAt ?? 0)
  );
}

// scripts/widgets/agent-status.ts
var agentStatusWidget = {
  id: "agentStatus",
  name: "Agent Status",
  async getData(ctx) {
    const transcript = await getTranscript(ctx);
    if (!transcript) return null;
    const status = extractAgentStatus(transcript, await staleTaskIds(ctx.stdin.transcript_path, transcript));
    if (status.active.length === 0 && status.completed === 0) {
      return null;
    }
    return status;
  },
  render(data, ctx) {
    const { translations: t } = ctx;
    const theme = getTheme();
    if (data.active.length === 0) {
      return colorize(
        `${t.widgets.agent}: ${data.completed} ${t.widgets.done}`,
        theme.secondary
      );
    }
    const activeAgent = data.active[0];
    const modelSuffix = activeAgent.model ? `(${shortenModelName(activeAgent.model)})` : "";
    const label = `${activeAgent.name}${modelSuffix}`;
    const agentText = activeAgent.description ? `${label}: ${truncate(activeAgent.description, 20)}` : label;
    const elapsed = activeAgent.startedAt ? ` ${colorize(formatElapsed(Date.now() - activeAgent.startedAt), theme.secondary)}` : "";
    const more = data.active.length > 1 ? ` +${data.active.length - 1}` : "";
    return `${colorize(ICON.robot, theme.info)} ${t.widgets.agent}: ${agentText}${elapsed}${more}`;
  }
};

// scripts/widgets/todo-progress.ts
var todoProgressWidget = {
  id: "todoProgress",
  name: "Todo Progress",
  async getData(ctx) {
    const transcript = await getTranscript(ctx);
    if (!transcript) return null;
    const progress = extractTodoOrTaskProgress(transcript);
    if (!progress || progress.total === 0) return null;
    return progress;
  },
  render(data, ctx) {
    const { translations: t } = ctx;
    const theme = getTheme();
    const percent = calculatePercent(data.completed, data.total);
    const color = getColorForPercent(100 - percent);
    if (data.current) {
      const taskName = truncate(data.current.content, 15);
      return `${colorize("\u2713", theme.safe)} ${taskName} [${data.completed}/${data.total}]`;
    }
    return colorize(
      `${t.widgets.todos}: ${data.completed}/${data.total}`,
      data.completed === data.total ? theme.safe : color
    );
  }
};

// scripts/widgets/burn-rate.ts
var burnRateWidget = {
  id: "burnRate",
  name: "Burn Rate",
  async getData(ctx) {
    const transcript = await getTranscript(ctx);
    if (!transcript) return null;
    const { sessionConsumedTokens, sessionStartTime } = transcript;
    const elapsedMinutes = sessionStartTime ? (Date.now() - sessionStartTime) / 6e4 : 0;
    if (elapsedMinutes <= 0 || sessionConsumedTokens === 0) {
      return { tokensPerMinute: 0 };
    }
    const tokensPerMinute = sessionConsumedTokens / elapsedMinutes;
    return Number.isFinite(tokensPerMinute) ? { tokensPerMinute } : null;
  },
  render(data, _ctx) {
    return `${ICON.fire} ${formatTokens(Math.round(data.tokensPerMinute))}/min`;
  }
};

// scripts/utils/limit-history.ts
var MINUTE_MS = 6e4;
var LOOKBACK_MS = {
  "5h": 30 * MINUTE_MS,
  "7d": 24 * 60 * MINUTE_MS
};
var SAMPLES = 30;
var historyFile = () => fileCachePath(`limit-history-${hashToken(getClaudeJsonPath())}.json`);
function windowId(w) {
  return `${w.label}@${Math.round(w.resetsAt / MINUTE_MS)}`;
}
async function recordUsage(windows, now) {
  const history = (await loadFileCache(historyFile(), Infinity))?.data ?? {};
  let changed = false;
  for (const w of windows) {
    const id = windowId(w);
    const samples = history[id] ?? [];
    const last = samples.at(-1);
    const isDue = !last || now - last[0] >= LOOKBACK_MS[w.label] / SAMPLES && w.utilization >= last[1];
    if (!isDue) continue;
    const lastBefore = samples.findLastIndex(([at]) => at <= now - LOOKBACK_MS[w.label]);
    history[id] = [...samples.slice(Math.max(0, lastBefore)), [now, w.utilization]];
    changed = true;
  }
  if (changed) {
    const open4 = Object.entries(history).filter(([id]) => Number(id.split("@")[1]) * MINUTE_MS > now);
    await saveFileCache(historyFile(), Object.fromEntries(open4));
  }
  return windows.map((w) => recentRate(w, history[windowId(w)], now));
}
function utilizationAt(points, t) {
  const next = points.findIndex(([at]) => at >= t);
  if (next <= 0) return points[0][1];
  const [fromAt, from] = points[next - 1];
  const [toAt, to] = points[next];
  return from + (to - from) * (t - fromAt) / (toAt - fromAt);
}
function recentRate(w, samples, now) {
  const start = now - w.elapsedMs;
  const overMs = Math.min(LOOKBACK_MS[w.label], w.elapsedMs);
  const earlier = samples.filter(([at, used]) => at > start && at < now && used <= w.utilization);
  const points = [[start, 0], ...earlier, [now, w.utilization]];
  return (w.utilization - utilizationAt(points, now - overMs)) / overMs;
}

// scripts/utils/limit-window.ts
var HOUR_MS = 36e5;
var WINDOWS = [
  { key: "five_hour", label: "5h", lengthMs: 5 * HOUR_MS },
  { key: "seven_day", label: "7d", lengthMs: 7 * 24 * HOUR_MS }
];
function getWindowUsage(ctx, now) {
  if (shouldHideAnthropicLimits(ctx.stdin)) return [];
  return WINDOWS.flatMap(({ key, label, lengthMs }) => {
    const limit = ctx.rateLimits?.[key];
    if (!limit?.resets_at) return [];
    const resetsAt = Date.parse(limit.resets_at);
    const remainingMs = resetsAt - now;
    if (!(remainingMs > 0)) return [];
    const { utilization } = limit;
    const elapsedMs = Math.max(0, lengthMs - remainingMs);
    const elapsedPercent = elapsedMs / lengthMs * 100;
    return [{ label, utilization, resetsAt, elapsedMs, elapsedPercent, delta: Math.round(utilization - elapsedPercent) || 0 }];
  });
}

// scripts/widgets/depletion-time.ts
var MIN_ELAPSED_PERCENT = 5;
var depletionTimeWidget = {
  id: "depletionTime",
  name: "Depletion Time",
  async getData(ctx) {
    const now = Date.now();
    const windows = getWindowUsage(ctx, now);
    if (windows.some((w) => w.utilization >= 100)) return null;
    const recentRates = await recordUsage(windows, now);
    const estimates = windows.flatMap((w, i) => {
      if (w.elapsedPercent < MIN_ELAPSED_PERCENT) return [];
      const rate = Math.max(w.utilization / w.elapsedMs, recentRates[i]);
      const depletesAt = now + (100 - w.utilization) / rate;
      return depletesAt < w.resetsAt ? [{ limitType: w.label, depletesAt }] : [];
    }).sort((a, b) => a.depletesAt - b.depletesAt);
    return estimates[0] ?? null;
  },
  render(data, ctx) {
    const { translations: t } = ctx;
    const timeLeft = formatTimeRemaining(new Date(data.depletesAt), t);
    return colorize(`${ICON.hourglass} ~${timeLeft} ${t.widgets.toLimit} ${data.limitType}`, getTheme().warning);
  }
};

// scripts/widgets/pace.ts
var DANGER_DELTA = 10;
function renderDelta(delta) {
  const theme = getTheme();
  if (delta <= 0) return colorize(delta === 0 ? "\xB10%" : `\u21E3${-delta}%`, theme.safe);
  return colorize(`\u21E1${delta}%`, delta >= DANGER_DELTA ? theme.danger : theme.warning);
}
var paceWidget = {
  id: "pace",
  name: "Pace",
  async getData(ctx) {
    const windows = getWindowUsage(ctx, Date.now());
    return windows.length > 0 ? { windows } : null;
  },
  render(data, ctx) {
    const { translations: t } = ctx;
    const parts = data.windows.map(({ label, delta }) => `${t.labels[label]} ${renderDelta(delta)}`);
    return `${t.widgets.pace}: ${parts.join(" ")}`;
  }
};

// scripts/widgets/cache-hit.ts
var cacheHitWidget = {
  id: "cacheHit",
  name: "Cache Hit Rate",
  async getData(ctx) {
    const usage = ctx.stdin.context_window?.current_usage;
    if (!usage) {
      return { hitPercentage: 0 };
    }
    const cacheRead = usage.cache_read_input_tokens;
    const freshInput = usage.input_tokens;
    const cacheCreation = usage.cache_creation_input_tokens;
    const total = cacheRead + freshInput + cacheCreation;
    if (total === 0) {
      return { hitPercentage: 0 };
    }
    const hitPercentage = Math.min(100, Math.max(0, Math.round(cacheRead / total * 100)));
    return { hitPercentage };
  },
  render(data) {
    const color = getColorForPercent(100 - data.hitPercentage);
    return `${ICON.package} ${colorize(`${data.hitPercentage}%`, color)}`;
  }
};

// scripts/widgets/prompt-cache.ts
async function getPromptCacheData(ctx) {
  const cache = ctx.stdin.prompt_cache;
  if (!cache || cache.caching_observed === false) return null;
  const ratio = cache.hit_ratio;
  const hitPercentage = typeof ratio === "number" && Number.isFinite(ratio) ? clampPercent(ratio * 100) : void 0;
  const misses = typeof cache.misses === "number" && cache.misses > 0 ? cache.misses : 0;
  const expiresAt = typeof cache.expires_at === "number" && Number.isFinite(cache.expires_at) && cache.expires_at > 0 ? cache.expires_at * 1e3 : void 0;
  return { warm: cache.warm === true, hitPercentage, misses, expiresAt };
}
function formatWarmTimeLeft(data, t) {
  if (!data.warm || data.expiresAt === void 0) return "";
  const leftMs = data.expiresAt - Date.now();
  if (leftMs <= 0) return "";
  if (leftMs < 6e4) return `${Math.ceil(leftMs / 1e3)}${t.time.seconds}`;
  return formatTimeRemaining(new Date(data.expiresAt), t);
}
function renderState(data, ctx) {
  const icon = data.warm ? ICON.hotSprings : ICON.snowflake;
  const timeLeft = formatWarmTimeLeft(data, ctx.translations);
  return timeLeft ? `${icon} ${colorize(timeLeft, getTheme().secondary)}` : icon;
}
function renderHit(data) {
  if (data.hitPercentage === void 0) return "";
  return colorize(`${data.hitPercentage}%`, getColorForPercent(100 - data.hitPercentage));
}
function renderMisses(data, ctx) {
  if (data.misses === 0) return "";
  return colorize(`${ctx.translations.widgets.cacheMiss} ${data.misses}`, getTheme().warning);
}
var promptCacheWidget = {
  id: "promptCache",
  name: "Prompt Cache",
  getData: getPromptCacheData,
  render(data, ctx) {
    return [renderState(data, ctx), renderHit(data), renderMisses(data, ctx)].filter(Boolean).join(" ");
  }
};
var promptCacheStateWidget = {
  id: "promptCacheState",
  name: "Prompt Cache (State)",
  getData: getPromptCacheData,
  render: renderState
};
var promptCacheHitWidget = {
  id: "promptCacheHit",
  name: "Prompt Cache (Hit)",
  getData: getPromptCacheData,
  render: renderHit
};
var promptCacheMissesWidget = {
  id: "promptCacheMisses",
  name: "Prompt Cache (Misses)",
  getData: getPromptCacheData,
  render: renderMisses
};
var promptCacheDetailWidget = {
  id: "promptCacheDetail",
  name: "Prompt Cache (Detail)",
  async getData(ctx) {
    const cache = ctx.stdin.prompt_cache;
    if (!cache || cache.caching_observed === false) return null;
    const toRecache = cache.warm ? 0 : tokenCount(cache.recache_tokens_if_cold);
    const missed = tokenCount(cache.miss_recache_tokens);
    if (!toRecache && !missed) return null;
    return { toRecache, missed, causes: cache.last_miss_cause?.causes ?? [] };
  },
  render(data, ctx) {
    const t = ctx.translations.widgets;
    const parts = [];
    if (data.toRecache) {
      parts.push(`${ICON.snowflake} ${colorize(`${formatTokens(data.toRecache)} ${t.toRecache}`, getTheme().secondary)}`);
    }
    if (data.missed) {
      const causes = data.causes.map((c) => t.cacheCauses[c] ?? c.replace(/_/g, " ")).join(", ");
      parts.push(colorize(`${t.cacheMiss} ${formatTokens(data.missed)}${causes && ` (${causes})`}`, getTheme().warning));
    }
    return parts.join(" \xB7 ");
  }
};

// scripts/utils/codex-client.ts
import { readFile as readFile9, stat as stat8, writeFile as writeFile2, mkdir as mkdir3 } from "fs/promises";
import { execFile as execFile4 } from "child_process";
import os2 from "os";
import path2 from "path";
var API_TIMEOUT_MS2 = 5e3;
var CODEX_AUTH_PATH = path2.join(os2.homedir(), ".codex", "auth.json");
var CODEX_CONFIG_PATH = path2.join(os2.homedir(), ".codex", "config.toml");
var MODEL_CACHE_PATH = path2.join(FILE_CACHE_DIR, "codex-model-cache.json");
var codexCacheMap = /* @__PURE__ */ new Map();
var pendingRequests3 = /* @__PURE__ */ new Map();
var cachedAuth = null;
function isValidCodexApiResponse(data) {
  return data !== null && typeof data === "object" && "rate_limit" in data && "plan_type" in data && typeof data.rate_limit === "object" && data.rate_limit !== null;
}
async function isCodexInstalled() {
  try {
    await stat8(CODEX_AUTH_PATH);
    return true;
  } catch {
    return false;
  }
}
async function getCodexAuth() {
  try {
    const fileStat = await stat8(CODEX_AUTH_PATH);
    if (cachedAuth && cachedAuth.mtime === fileStat.mtimeMs) {
      return cachedAuth.data;
    }
    const raw = await readFile9(CODEX_AUTH_PATH, "utf-8");
    const json = JSON.parse(raw);
    const accessToken = json?.tokens?.access_token;
    const accountId = json?.tokens?.account_id;
    if (!accessToken || !accountId) {
      return null;
    }
    const data = { accessToken, accountId };
    cachedAuth = { data, mtime: fileStat.mtimeMs };
    return data;
  } catch {
    return null;
  }
}
async function getModelFromConfig() {
  try {
    const raw = await readFile9(CODEX_CONFIG_PATH, "utf-8");
    const match = raw.match(/^model\s*=\s*["']([^"']+)["']\s*(?:#.*)?$/m);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}
async function getConfigMtime() {
  try {
    const fileStat = await stat8(CODEX_CONFIG_PATH);
    return fileStat.mtimeMs;
  } catch {
    return 0;
  }
}
async function getCachedModel(currentMtime) {
  try {
    const raw = await readFile9(MODEL_CACHE_PATH, "utf-8");
    const cache = JSON.parse(raw);
    if (cache.configMtime === currentMtime && cache.model) {
      debugLog("codex", "getCachedModel: cache hit", cache.model);
      return cache.model;
    }
    debugLog("codex", "getCachedModel: cache stale");
    return null;
  } catch {
    return null;
  }
}
async function saveModelCache(model, configMtime) {
  try {
    await mkdir3(FILE_CACHE_DIR, { recursive: true });
    const cache = { model, configMtime };
    await writeFile2(MODEL_CACHE_PATH, JSON.stringify(cache), "utf-8");
    debugLog("codex", "saveModelCache: saved", model);
  } catch (err) {
    debugLog("codex", "saveModelCache: error", err);
  }
}
var modelDetectionFailedAt = null;
var MODEL_DETECTION_BACKOFF_MS = 3e5;
async function detectModelFromCodexExec() {
  if (modelDetectionFailedAt !== null && Date.now() - modelDetectionFailedAt < MODEL_DETECTION_BACKOFF_MS) {
    debugLog("codex", "detectModelFromCodexExec: skipping (backoff)");
    return null;
  }
  try {
    debugLog("codex", "detectModelFromCodexExec: running codex exec...");
    const output = await new Promise((resolve2, reject) => {
      execFile4("codex", ["exec", "1+1="], {
        encoding: "utf-8",
        timeout: 1e4
      }, (error, stdout) => {
        if (error) reject(error);
        else resolve2(stdout);
      });
    });
    const match = output.match(/^model:\s*(.+)$/m);
    if (match) {
      const model = match[1].trim();
      debugLog("codex", "detectModelFromCodexExec: detected", model);
      modelDetectionFailedAt = null;
      return model;
    }
    debugLog("codex", "detectModelFromCodexExec: no model line found");
    modelDetectionFailedAt = Date.now();
    return null;
  } catch (err) {
    debugLog("codex", "detectModelFromCodexExec: error", err);
    modelDetectionFailedAt = Date.now();
    return null;
  }
}
async function getCodexModel() {
  const configModel = await getModelFromConfig();
  if (configModel) {
    debugLog("codex", "getCodexModel: from config", configModel);
    return configModel;
  }
  const configMtime = await getConfigMtime();
  const cachedModel = await getCachedModel(configMtime);
  if (cachedModel) {
    return cachedModel;
  }
  const detectedModel = await detectModelFromCodexExec();
  if (detectedModel) {
    await saveModelCache(detectedModel, configMtime);
    return detectedModel;
  }
  return null;
}
async function fetchCodexUsage(ttlSeconds = 60) {
  const auth = await getCodexAuth();
  if (!auth) {
    return null;
  }
  const tokenHash = hashToken(auth.accessToken);
  const cacheFile = fileCachePath(`codex-usage-${tokenHash}.json`);
  const cached = codexCacheMap.get(tokenHash);
  if (cached) {
    const ageSeconds = (Date.now() - cached.timestamp) / 1e3;
    const effectiveTtl = cached.isError ? NEGATIVE_CACHE_SECONDS : ttlSeconds;
    if (ageSeconds < effectiveTtl) {
      if (cached.isError) {
        debugLog("codex", "Negative cache hit, skipping API call");
        return null;
      }
      return cached.data;
    }
  }
  const fromFile = await loadFileCache(cacheFile, ttlSeconds);
  if (fromFile) {
    debugLog("codex", "file cache hit");
    codexCacheMap.set(tokenHash, { data: fromFile.data, timestamp: fromFile.timestamp });
    return fromFile.data;
  }
  const pending = pendingRequests3.get(tokenHash);
  if (pending) {
    return pending;
  }
  const requestPromise = fetchFromCodexApi(auth, tokenHash);
  pendingRequests3.set(tokenHash, requestPromise);
  try {
    const result = await requestPromise;
    if (result) {
      await saveFileCache(cacheFile, result);
      return result;
    }
    debugLog("codex", `Setting negative cache for ${NEGATIVE_CACHE_SECONDS}s`);
    codexCacheMap.set(tokenHash, {
      data: null,
      timestamp: Date.now(),
      isError: true
    });
    if (cached && !cached.isError) {
      debugLog("codex", "Returning stale cache data");
      return cached.data;
    }
    const staleFile = await loadFileCache(cacheFile, STALE_CACHE_TTL_SECONDS);
    if (staleFile) {
      debugLog("codex", "stale file cache fallback");
      return staleFile.data;
    }
    return null;
  } finally {
    pendingRequests3.delete(tokenHash);
  }
}
async function fetchFromCodexApi(auth, tokenHash) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS2);
  try {
    debugLog("codex", "fetchFromCodexApi: starting...");
    const response = await fetch("https://chatgpt.com/backend-api/wham/usage", {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "User-Agent": `claude-dashboard/${VERSION}`,
        "Authorization": `Bearer ${auth.accessToken}`,
        "ChatGPT-Account-Id": auth.accountId
      },
      signal: controller.signal
    });
    debugLog("codex", "fetchFromCodexApi: response status", response.status);
    if (!response.ok) {
      debugLog("codex", "fetchFromCodexApi: response not ok");
      return null;
    }
    const data = await response.json();
    if (!isValidCodexApiResponse(data)) {
      debugLog("codex", "fetchFromCodexApi: invalid response structure");
      return null;
    }
    debugLog("codex", "fetchFromCodexApi: got data", data.plan_type);
    const model = await getCodexModel();
    const limits = {
      model: model ?? "unknown",
      planType: data.plan_type,
      primary: data.rate_limit.primary_window ? {
        usedPercent: data.rate_limit.primary_window.used_percent,
        resetAt: data.rate_limit.primary_window.reset_at,
        windowSeconds: data.rate_limit.primary_window.limit_window_seconds ?? null
      } : null,
      secondary: data.rate_limit.secondary_window ? {
        usedPercent: data.rate_limit.secondary_window.used_percent,
        resetAt: data.rate_limit.secondary_window.reset_at,
        windowSeconds: data.rate_limit.secondary_window.limit_window_seconds ?? null
      } : null
    };
    codexCacheMap.set(tokenHash, { data: limits, timestamp: Date.now() });
    debugLog("codex", "fetchFromCodexApi: success", limits);
    return limits;
  } catch (err) {
    debugLog("codex", "fetchFromCodexApi: error", err);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// scripts/widgets/codex-usage.ts
function formatRateLimit(label, percent, resetAt, ctx) {
  const color = getColorForPercent(percent);
  let result = `${label}: ${colorize(`${Math.round(percent)}%`, color)}`;
  if (resetAt) {
    const resetTime = formatTimeRemaining(new Date(resetAt * 1e3), ctx.translations);
    if (resetTime) {
      result += ` (${resetTime})`;
    }
  }
  return result;
}
var codexUsageWidget = {
  id: "codexUsage",
  name: "Codex Usage",
  async getData(ctx) {
    const installed = await isCodexInstalled();
    debugLog("codex", "isCodexInstalled:", installed);
    if (!installed) {
      return null;
    }
    const limits = await fetchCodexUsage(ctx.config.cache.ttlSeconds);
    debugLog("codex", "fetchCodexUsage result:", limits);
    if (!limits) {
      return {
        model: "codex",
        planType: "",
        primaryPercent: null,
        primaryResetAt: null,
        secondaryPercent: null,
        secondaryResetAt: null,
        isError: true
      };
    }
    return {
      model: limits.model,
      planType: limits.planType,
      primaryPercent: limits.primary?.usedPercent ?? null,
      primaryResetAt: limits.primary?.resetAt ?? null,
      primaryWindowSeconds: limits.primary?.windowSeconds ?? null,
      secondaryPercent: limits.secondary?.usedPercent ?? null,
      secondaryResetAt: limits.secondary?.resetAt ?? null,
      secondaryWindowSeconds: limits.secondary?.windowSeconds ?? null
    };
  },
  render(data, ctx) {
    const { translations: t } = ctx;
    const theme = getTheme();
    const parts = [];
    parts.push(`${colorize(ICON.blueDiamond, theme.info)} ${data.model}`);
    if (data.isError) {
      parts.push(colorize(ICON.warning, theme.warning));
    } else {
      if (data.primaryPercent !== null) {
        const label = formatWindowLabel(data.primaryWindowSeconds, t.labels["5h"], t);
        parts.push(formatRateLimit(label, data.primaryPercent, data.primaryResetAt, ctx));
      }
      if (data.secondaryPercent !== null) {
        const label = formatWindowLabel(data.secondaryWindowSeconds, t.labels["7d"], t);
        parts.push(formatRateLimit(label, data.secondaryPercent, data.secondaryResetAt, ctx));
      }
    }
    return parts.join(` ${colorize("\u2502", theme.dim)} `);
  }
};

// scripts/utils/gemini-client.ts
import { readFile as readFile10, writeFile as writeFile3, stat as stat9 } from "fs/promises";
import { execFile as execFile5 } from "child_process";
import os3 from "os";
import path3 from "path";
var API_TIMEOUT_MS3 = 5e3;
var GEMINI_DIR = ".gemini";
var OAUTH_CREDS_FILE = "oauth_creds.json";
var SETTINGS_FILE = "settings.json";
var KEYCHAIN_SERVICE_NAME = "gemini-cli-oauth";
var MAIN_ACCOUNT_KEY = "main-account";
var CODE_ASSIST_ENDPOINT = "https://cloudcode-pa.googleapis.com";
var CODE_ASSIST_API_VERSION = "v1internal";
var GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
var OAUTH_CLIENT_ID = "681255809395-oo8ft2oprdrnp9e3aqf6av3hmdib135j.apps.googleusercontent.com";
var OAUTH_CLIENT_SECRET = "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";
var TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1e3;
var geminiCacheMap = /* @__PURE__ */ new Map();
var pendingRequests4 = /* @__PURE__ */ new Map();
var pendingRefreshRequests = /* @__PURE__ */ new Map();
var cachedCredentials = null;
var keychainCache = null;
var KEYCHAIN_CACHE_TTL_MS2 = 1e4;
var cachedSettings = null;
var GEMINI_RETIRED = "retired";
var RETIRED_REASON = "UNSUPPORTED_CLIENT";
var RETIRED_FILE_TTL_SECONDS = 86400;
function getGeminiDir() {
  return path3.join(os3.homedir(), GEMINI_DIR);
}
async function isGeminiInstalled() {
  try {
    const keychainToken = await getTokenFromKeychain();
    if (keychainToken) {
      return true;
    }
    const oauthPath = path3.join(getGeminiDir(), OAUTH_CREDS_FILE);
    await stat9(oauthPath);
    return true;
  } catch {
    return false;
  }
}
async function getTokenFromKeychain() {
  if (os3.platform() !== "darwin") {
    return null;
  }
  if (keychainCache && Date.now() - keychainCache.timestamp < KEYCHAIN_CACHE_TTL_MS2) {
    return keychainCache.data;
  }
  try {
    const result = await new Promise((resolve2, reject) => {
      execFile5(
        "security",
        ["find-generic-password", "-s", KEYCHAIN_SERVICE_NAME, "-a", MAIN_ACCOUNT_KEY, "-w"],
        { encoding: "utf-8", timeout: 3e3 },
        (error, stdout) => {
          if (error) reject(error);
          else resolve2(stdout.trim());
        }
      );
    });
    if (!result) {
      keychainCache = { data: null, timestamp: Date.now() };
      return null;
    }
    const stored = JSON.parse(result);
    if (!stored.token?.accessToken) {
      keychainCache = { data: null, timestamp: Date.now() };
      return null;
    }
    const data = {
      accessToken: stored.token.accessToken,
      refreshToken: stored.token.refreshToken,
      expiryDate: stored.token.expiresAt
    };
    keychainCache = { data, timestamp: Date.now() };
    return data;
  } catch {
    keychainCache = { data: null, timestamp: Date.now() };
    return null;
  }
}
async function getCredentialsFromFile2() {
  try {
    const oauthPath = path3.join(getGeminiDir(), OAUTH_CREDS_FILE);
    const fileStat = await stat9(oauthPath);
    if (cachedCredentials && cachedCredentials.mtime === fileStat.mtimeMs) {
      return cachedCredentials.data;
    }
    const raw = await readFile10(oauthPath, "utf-8");
    const json = JSON.parse(raw);
    const accessToken = json?.access_token;
    if (!accessToken) {
      return null;
    }
    const data = {
      accessToken,
      refreshToken: json?.refresh_token,
      expiryDate: json?.expiry_date
    };
    cachedCredentials = { data, mtime: fileStat.mtimeMs };
    return data;
  } catch {
    return null;
  }
}
async function getGeminiCredentials() {
  const keychainCreds = await getTokenFromKeychain();
  if (keychainCreds) {
    return keychainCreds;
  }
  return getCredentialsFromFile2();
}
function tokenNeedsRefresh(credentials) {
  if (!credentials.expiryDate) {
    return false;
  }
  return credentials.expiryDate < Date.now() + TOKEN_REFRESH_BUFFER_MS;
}
async function refreshTokenInternal(credentials) {
  try {
    debugLog("gemini", "refreshTokenInternal: attempting refresh...");
    const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: credentials.refreshToken,
        client_id: OAUTH_CLIENT_ID,
        client_secret: OAUTH_CLIENT_SECRET
      }),
      signal: AbortSignal.timeout(API_TIMEOUT_MS3)
    });
    if (!response.ok) {
      debugLog("gemini", "refreshTokenInternal: failed", response.status);
      return null;
    }
    const data = await response.json();
    if (!data.access_token) {
      debugLog("gemini", "refreshTokenInternal: no access_token in response");
      return null;
    }
    const newCredentials = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || credentials.refreshToken,
      expiryDate: Date.now() + data.expires_in * 1e3
    };
    await saveCredentialsToFile(newCredentials, data);
    cachedCredentials = null;
    debugLog("gemini", "refreshTokenInternal: success, new expiry", new Date(newCredentials.expiryDate).toISOString());
    return newCredentials;
  } catch (err) {
    debugLog("gemini", "refreshTokenInternal: error", err);
    return null;
  }
}
async function refreshToken(credentials) {
  if (!credentials.refreshToken) {
    debugLog("gemini", "refreshToken: no refresh token available");
    return null;
  }
  const tokenHash = hashToken(credentials.accessToken);
  const pending = pendingRefreshRequests.get(tokenHash);
  if (pending) {
    debugLog("gemini", "refreshToken: using pending refresh request");
    return pending;
  }
  const refreshPromise = refreshTokenInternal(credentials).finally(() => {
    pendingRefreshRequests.delete(tokenHash);
  });
  pendingRefreshRequests.set(tokenHash, refreshPromise);
  return refreshPromise;
}
async function saveCredentialsToFile(credentials, rawResponse) {
  try {
    const oauthPath = path3.join(getGeminiDir(), OAUTH_CREDS_FILE);
    let existingData = {};
    try {
      const raw = await readFile10(oauthPath, "utf-8");
      existingData = JSON.parse(raw);
    } catch {
    }
    const newData = {
      ...existingData,
      access_token: credentials.accessToken,
      refresh_token: credentials.refreshToken,
      expiry_date: credentials.expiryDate,
      token_type: rawResponse.token_type || "Bearer",
      scope: rawResponse.scope || existingData.scope
    };
    await writeFile3(oauthPath, JSON.stringify(newData, null, 2), { mode: 384 });
    debugLog("gemini", "saveCredentialsToFile: saved");
  } catch (err) {
    debugLog("gemini", "saveCredentialsToFile: error", err);
  }
}
async function getValidCredentials() {
  let credentials = await getGeminiCredentials();
  if (!credentials) {
    return null;
  }
  if (tokenNeedsRefresh(credentials)) {
    debugLog("gemini", "getValidCredentials: token expired or expiring, attempting refresh");
    const refreshedCreds = await refreshToken(credentials);
    if (refreshedCreds) {
      return refreshedCreds;
    }
    debugLog("gemini", "getValidCredentials: refresh failed");
    return null;
  }
  return credentials;
}
var projectIdCacheMap = /* @__PURE__ */ new Map();
var PROJECT_ID_CACHE_TTL_MS = 5 * 60 * 1e3;
async function getGeminiSettings() {
  try {
    const settingsPath = path3.join(getGeminiDir(), SETTINGS_FILE);
    const fileStat = await stat9(settingsPath);
    if (cachedSettings && cachedSettings.mtime === fileStat.mtimeMs) {
      return cachedSettings.data;
    }
    const raw = await readFile10(settingsPath, "utf-8");
    const json = JSON.parse(raw);
    const data = {
      cloudaicompanionProject: json?.cloudaicompanionProject,
      selectedModel: json?.selectedModel || json?.model?.name,
      auth: json?.auth
    };
    cachedSettings = { data, mtime: fileStat.mtimeMs };
    return data;
  } catch {
    return null;
  }
}
async function getGeminiModel() {
  const settings = await getGeminiSettings();
  return settings?.selectedModel ?? null;
}
async function getProjectId(credentials) {
  const envProjectId = process.env["GOOGLE_CLOUD_PROJECT"] || process.env["GOOGLE_CLOUD_PROJECT_ID"];
  if (envProjectId) {
    return envProjectId;
  }
  const settings = await getGeminiSettings();
  if (settings?.cloudaicompanionProject) {
    return settings.cloudaicompanionProject;
  }
  const tokenHash = hashToken(credentials.accessToken);
  const cached = projectIdCacheMap.get(tokenHash);
  if (cached && Date.now() - cached.timestamp < PROJECT_ID_CACHE_TTL_MS) {
    return cached.data;
  }
  try {
    const url = `${CODE_ASSIST_ENDPOINT}/${CODE_ASSIST_API_VERSION}:loadCodeAssist`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "User-Agent": `claude-dashboard/${VERSION}`,
        "Authorization": `Bearer ${credentials.accessToken}`
      },
      body: JSON.stringify({
        metadata: {
          ideType: "GEMINI_CLI",
          platform: "PLATFORM_UNSPECIFIED",
          pluginType: "GEMINI"
        }
      }),
      signal: AbortSignal.timeout(API_TIMEOUT_MS3)
    });
    if (!response.ok) {
      debugLog("gemini", "loadCodeAssist: response not ok", response.status);
      return null;
    }
    const data = await response.json();
    const projectId = data?.cloudaicompanionProject;
    if (projectId) {
      projectIdCacheMap.set(tokenHash, { data: projectId, timestamp: Date.now() });
      return projectId;
    }
    if (!data?.currentTier && data?.ineligibleTiers?.some((tier) => tier.reasonCode === RETIRED_REASON)) {
      debugLog("gemini", "loadCodeAssist: account tier retired for this client");
      projectIdCacheMap.set(tokenHash, { data: GEMINI_RETIRED, timestamp: Date.now() });
      return GEMINI_RETIRED;
    }
  } catch (err) {
    debugLog("gemini", "loadCodeAssist error:", err);
  }
  return null;
}
async function fetchGeminiUsage(ttlSeconds = 60) {
  const credentials = await getValidCredentials();
  if (!credentials) {
    debugLog("gemini", "fetchGeminiUsage: no valid credentials");
    return null;
  }
  const tierFile = fileCachePath(`gemini-tier-${hashToken(credentials.refreshToken ?? credentials.accessToken)}.json`);
  if ((await loadFileCache(tierFile, RETIRED_FILE_TTL_SECONDS))?.data?.retired === true) {
    return GEMINI_RETIRED;
  }
  const projectId = await getProjectId(credentials);
  if (projectId === GEMINI_RETIRED) {
    await saveFileCache(tierFile, { retired: true });
    return GEMINI_RETIRED;
  }
  if (!projectId) {
    debugLog("gemini", "fetchGeminiUsage: no project ID found");
    return null;
  }
  const tokenHash = hashToken(credentials.accessToken);
  const cacheFile = fileCachePath(`gemini-usage-${tokenHash}.json`);
  const cached = geminiCacheMap.get(tokenHash);
  if (cached) {
    const ageSeconds = (Date.now() - cached.timestamp) / 1e3;
    const effectiveTtl = cached.isError ? NEGATIVE_CACHE_SECONDS : ttlSeconds;
    if (ageSeconds < effectiveTtl) {
      if (cached.isError) {
        debugLog("gemini", "Negative cache hit, skipping API call");
        return null;
      }
      debugLog("gemini", "fetchGeminiUsage: returning cached data");
      return cached.data;
    }
  }
  const fromFile = await loadFileCache(cacheFile, ttlSeconds);
  if (fromFile) {
    debugLog("gemini", "file cache hit");
    geminiCacheMap.set(tokenHash, { data: fromFile.data, timestamp: fromFile.timestamp });
    return fromFile.data;
  }
  const pending = pendingRequests4.get(tokenHash);
  if (pending) {
    return pending;
  }
  const requestPromise = fetchFromGeminiApi(credentials, projectId);
  pendingRequests4.set(tokenHash, requestPromise);
  try {
    const result = await requestPromise;
    if (result) {
      await saveFileCache(cacheFile, result);
      return result;
    }
    debugLog("gemini", `Setting negative cache for ${NEGATIVE_CACHE_SECONDS}s`);
    geminiCacheMap.set(tokenHash, {
      data: null,
      timestamp: Date.now(),
      isError: true
    });
    if (cached && !cached.isError) {
      debugLog("gemini", "Returning stale cache data");
      return cached.data;
    }
    const staleFile = await loadFileCache(cacheFile, STALE_CACHE_TTL_SECONDS);
    if (staleFile) {
      debugLog("gemini", "stale file cache fallback");
      return staleFile.data;
    }
    return null;
  } finally {
    pendingRequests4.delete(tokenHash);
  }
}
async function fetchFromGeminiApi(credentials, projectId) {
  try {
    debugLog("gemini", "fetchFromGeminiApi: starting...");
    const url = `${CODE_ASSIST_ENDPOINT}/${CODE_ASSIST_API_VERSION}:retrieveUserQuota`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "User-Agent": `claude-dashboard/${VERSION}`,
        "Authorization": `Bearer ${credentials.accessToken}`
      },
      body: JSON.stringify({
        project: projectId
      }),
      signal: AbortSignal.timeout(API_TIMEOUT_MS3)
    });
    debugLog("gemini", "fetchFromGeminiApi: response status", response.status);
    if (!response.ok) {
      debugLog("gemini", "fetchFromGeminiApi: response not ok");
      return null;
    }
    let data;
    try {
      data = await response.json();
    } catch {
      debugLog("gemini", "fetchFromGeminiApi: invalid JSON response");
      return null;
    }
    if (!data || typeof data !== "object") {
      debugLog("gemini", "fetchFromGeminiApi: invalid response - not an object");
      return null;
    }
    const typedData = data;
    debugLog("gemini", `fetchFromGeminiApi: got data ${typedData.buckets?.length || 0} buckets`);
    const model = await getGeminiModel();
    let primaryBucket = null;
    let currentModelBucket = null;
    if (typedData.buckets && Array.isArray(typedData.buckets)) {
      for (const bucket of typedData.buckets) {
        if (model && bucket.modelId && bucket.modelId.includes(model)) {
          currentModelBucket = bucket;
        }
        if (!primaryBucket) {
          primaryBucket = bucket;
        }
      }
    }
    const activeBucket = currentModelBucket || primaryBucket;
    const displayModel = model ?? activeBucket?.modelId ?? "unknown";
    const limits = {
      model: displayModel,
      // remainingFraction is remaining, so usage = 1 - remaining
      usedPercent: activeBucket?.remainingFraction !== void 0 ? Math.round((1 - activeBucket.remainingFraction) * 100) : null,
      resetAt: activeBucket?.resetTime ?? null,
      buckets: typedData.buckets?.map((b) => ({
        modelId: b.modelId,
        usedPercent: b.remainingFraction !== void 0 ? Math.round((1 - b.remainingFraction) * 100) : null,
        resetAt: b.resetTime ?? null
      })) ?? []
    };
    const tokenHash = hashToken(credentials.accessToken);
    geminiCacheMap.set(tokenHash, { data: limits, timestamp: Date.now() });
    debugLog("gemini", "fetchFromGeminiApi: success", limits);
    return limits;
  } catch (err) {
    debugLog("gemini", "fetchFromGeminiApi: error", err);
    return null;
  }
}

// scripts/widgets/usage-format.ts
function formatUsageWithReset(percent, resetAt, translations) {
  const result = colorize(`${Math.round(percent)}%`, getColorForPercent(percent));
  if (!resetAt) {
    return result;
  }
  const resetTime = formatTimeRemaining(new Date(resetAt), translations);
  return resetTime ? `${result} (${resetTime})` : result;
}

// scripts/widgets/gemini-usage.ts
var geminiUsageWidget = {
  id: "geminiUsage",
  name: "Gemini Usage",
  async getData(ctx) {
    const installed = await isGeminiInstalled();
    debugLog("gemini", "isGeminiInstalled:", installed);
    if (!installed) {
      return null;
    }
    const limits = await fetchGeminiUsage(ctx.config.cache.ttlSeconds);
    debugLog("gemini", "fetchGeminiUsage result:", limits);
    if (limits === GEMINI_RETIRED) return null;
    if (!limits) {
      return {
        model: "gemini",
        usedPercent: null,
        resetAt: null,
        isError: true
      };
    }
    return {
      model: limits.model,
      usedPercent: limits.usedPercent,
      resetAt: limits.resetAt
    };
  },
  render(data, ctx) {
    const theme = getTheme();
    const parts = [];
    parts.push(`${colorize(ICON.gem, theme.info)} ${data.model}`);
    if (data.isError) {
      parts.push(colorize(ICON.warning, theme.warning));
    } else if (data.usedPercent !== null) {
      parts.push(formatUsageWithReset(data.usedPercent, data.resetAt, ctx.translations));
    }
    return parts.join(` ${colorize("\u2502", theme.dim)} `);
  }
};
var geminiUsageAllWidget = {
  id: "geminiUsageAll",
  name: "Gemini Usage All",
  async getData(ctx) {
    const installed = await isGeminiInstalled();
    debugLog("gemini", "geminiUsageAll - isGeminiInstalled:", installed);
    if (!installed) {
      return null;
    }
    const limits = await fetchGeminiUsage(ctx.config.cache.ttlSeconds);
    debugLog("gemini", "geminiUsageAll - fetchGeminiUsage result:", limits);
    if (limits === GEMINI_RETIRED) return null;
    if (!limits) {
      return {
        buckets: [],
        isError: true
      };
    }
    return {
      buckets: limits.buckets.map((b) => ({
        modelId: b.modelId || "unknown",
        usedPercent: b.usedPercent,
        resetAt: b.resetAt
      }))
    };
  },
  render(data, ctx) {
    const theme = getTheme();
    if (data.isError) {
      return `${colorize(ICON.gem, theme.info)} Gemini ${colorize(ICON.warning, theme.warning)}`;
    }
    if (data.buckets.length === 0) {
      return `${colorize(ICON.gem, theme.info)} Gemini ${colorize("--", theme.secondary)}`;
    }
    const parts = data.buckets.map((bucket) => {
      const modelShort = bucket.modelId.replace("gemini-", "");
      if (bucket.usedPercent !== null) {
        return `${colorize(modelShort, theme.secondary)}: ${formatUsageWithReset(bucket.usedPercent, bucket.resetAt, ctx.translations)}`;
      }
      return `${colorize(modelShort, theme.secondary)}: ${colorize("--", theme.secondary)}`;
    });
    return `${colorize(ICON.gem, theme.info)} ${parts.join(` ${colorize("\u2502", theme.dim)} `)}`;
  }
};

// scripts/utils/antigravity-client.ts
import { readFile as readFile11, stat as stat10 } from "fs/promises";
import os4 from "os";
import path4 from "path";
var API_TIMEOUT_MS4 = 5e3;
var ANTIGRAVITY_DIR = path4.join(".gemini", "antigravity-cli");
var OAUTH_TOKEN_FILE = "antigravity-oauth-token";
var SETTINGS_FILE2 = "settings.json";
var CODE_ASSIST_ENDPOINT2 = "https://cloudcode-pa.googleapis.com";
var CODE_ASSIST_API_VERSION2 = "v1internal";
var CODE_ASSIST_METADATA = {
  ideType: "ANTIGRAVITY",
  platform: "PLATFORM_UNSPECIFIED",
  pluginType: "GEMINI"
};
var USER_AGENT = "antigravity";
var GOOGLE_TOKEN_ENDPOINT2 = "https://oauth2.googleapis.com/token";
var OAUTH_CLIENT_ID2 = "1071006060591-tmhssin2h21lcre235vtolojh4g403ep.apps.googleusercontent.com";
var OAUTH_CLIENT_SECRET2 = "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";
var TOKEN_REFRESH_BUFFER_MS2 = 5 * 60 * 1e3;
var antigravityCacheMap = /* @__PURE__ */ new Map();
var inFlightFetch = null;
var pendingRefreshRequests2 = /* @__PURE__ */ new Map();
var installedCheck = null;
var cachedCredentials2 = null;
var cachedSettings2 = null;
function getTokenPath() {
  return path4.join(os4.homedir(), ANTIGRAVITY_DIR, OAUTH_TOKEN_FILE);
}
function isAntigravityInstalled() {
  installedCheck ??= stat10(getTokenPath()).then(
    () => true,
    () => false
  );
  return installedCheck;
}
function parseExpiry(expiry) {
  if (typeof expiry !== "string") {
    return void 0;
  }
  let ms = Date.parse(expiry);
  if (Number.isNaN(ms)) {
    ms = Date.parse(expiry.replace(/\.(\d{3})\d+/, ".$1"));
  }
  return Number.isNaN(ms) ? void 0 : ms;
}
async function getCredentialsFromFile3() {
  try {
    const tokenPath = getTokenPath();
    const fileStat = await stat10(tokenPath);
    if (cachedCredentials2 && cachedCredentials2.mtime === fileStat.mtimeMs) {
      return cachedCredentials2.data;
    }
    const raw = await readFile11(tokenPath, "utf-8");
    const json = JSON.parse(raw);
    const accessToken = json?.token?.access_token;
    if (!accessToken) {
      return null;
    }
    const data = {
      accessToken,
      refreshToken: json?.token?.refresh_token,
      expiryDate: parseExpiry(json?.token?.expiry)
    };
    cachedCredentials2 = { data, mtime: fileStat.mtimeMs };
    return data;
  } catch {
    return null;
  }
}
function tokenNeedsRefresh2(credentials) {
  if (!credentials.expiryDate) {
    return false;
  }
  return credentials.expiryDate < Date.now() + TOKEN_REFRESH_BUFFER_MS2;
}
function accountKeyFor(credentials) {
  return hashToken(credentials.refreshToken ?? credentials.accessToken);
}
function refreshedTokenCachePath(accountKey) {
  return fileCachePath(`antigravity-token-${accountKey}.json`);
}
async function getCachedRefreshedCredentials(refreshTokenValue, accountKey) {
  const fromFile = await loadFileCache(
    refreshedTokenCachePath(accountKey),
    STALE_CACHE_TTL_SECONDS
  );
  if (!fromFile?.data) {
    return null;
  }
  if (fromFile.data.refreshFailedAt !== void 0 && (Date.now() - fromFile.data.refreshFailedAt) / 1e3 < NEGATIVE_CACHE_SECONDS) {
    debugLog("antigravity", "refresh backoff active, skipping refresh attempt");
    return "backoff";
  }
  if (!fromFile.data.accessToken) {
    return null;
  }
  const creds = {
    accessToken: fromFile.data.accessToken,
    refreshToken: refreshTokenValue,
    expiryDate: fromFile.data.expiryDate
  };
  return tokenNeedsRefresh2(creds) ? null : creds;
}
async function recordRefreshFailure(accountKey) {
  await saveFileCache(refreshedTokenCachePath(accountKey), {
    refreshFailedAt: Date.now()
  });
}
async function refreshTokenInternal2(refreshTokenValue, accountKey) {
  try {
    debugLog("antigravity", "refreshTokenInternal: attempting refresh...");
    const response = await fetch(GOOGLE_TOKEN_ENDPOINT2, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshTokenValue,
        client_id: OAUTH_CLIENT_ID2,
        client_secret: OAUTH_CLIENT_SECRET2
      }),
      signal: AbortSignal.timeout(API_TIMEOUT_MS4)
    });
    if (!response.ok) {
      debugLog("antigravity", "refreshTokenInternal: failed", response.status);
      return null;
    }
    const data = await response.json();
    if (!data.access_token) {
      debugLog("antigravity", "refreshTokenInternal: no access_token in response");
      return null;
    }
    const expiresInMs = typeof data.expires_in === "number" && Number.isFinite(data.expires_in) ? data.expires_in * 1e3 : 36e5;
    const newCredentials = {
      accessToken: data.access_token,
      refreshToken: refreshTokenValue,
      expiryDate: Date.now() + expiresInMs
    };
    await saveFileCache(refreshedTokenCachePath(accountKey), {
      accessToken: newCredentials.accessToken,
      expiryDate: newCredentials.expiryDate
    });
    debugLog("antigravity", "refreshTokenInternal: success");
    return newCredentials;
  } catch (err) {
    debugLog("antigravity", "refreshTokenInternal: error", err);
    return null;
  }
}
function refreshToken2(refreshTokenValue, accountKey) {
  const pending = pendingRefreshRequests2.get(accountKey);
  if (pending) {
    debugLog("antigravity", "refreshToken: using pending refresh request");
    return pending;
  }
  const refreshPromise = (async () => {
    const refreshed = await refreshTokenInternal2(refreshTokenValue, accountKey);
    if (!refreshed) {
      await recordRefreshFailure(accountKey);
    }
    return refreshed;
  })().finally(() => {
    pendingRefreshRequests2.delete(accountKey);
  });
  pendingRefreshRequests2.set(accountKey, refreshPromise);
  return refreshPromise;
}
async function getValidCredentials2(fileCreds, accountKey) {
  if (!tokenNeedsRefresh2(fileCreds)) {
    return fileCreds;
  }
  if (!fileCreds.refreshToken) {
    debugLog("antigravity", "getValidCredentials: token expired, no refresh token");
    return null;
  }
  const reused = await getCachedRefreshedCredentials(fileCreds.refreshToken, accountKey);
  if (reused === "backoff") {
    return null;
  }
  if (reused) {
    return reused;
  }
  debugLog("antigravity", "getValidCredentials: token expired, attempting refresh");
  return refreshToken2(fileCreds.refreshToken, accountKey);
}
async function getAntigravitySettings() {
  try {
    const settingsPath = path4.join(os4.homedir(), ANTIGRAVITY_DIR, SETTINGS_FILE2);
    const fileStat = await stat10(settingsPath);
    if (cachedSettings2 && cachedSettings2.mtime === fileStat.mtimeMs) {
      return cachedSettings2.data;
    }
    const raw = await readFile11(settingsPath, "utf-8");
    const json = JSON.parse(raw);
    const data = {
      model: typeof json?.model === "string" ? json.model : void 0
    };
    cachedSettings2 = { data, mtime: fileStat.mtimeMs };
    return data;
  } catch {
    return null;
  }
}
var projectMetaCacheMap = /* @__PURE__ */ new Map();
var PROJECT_META_CACHE_TTL_MS = 5 * 60 * 1e3;
var PROJECT_META_FILE_TTL_SECONDS = 86400;
async function postCodeAssist(rpc, accessToken, body) {
  return fetch(`${CODE_ASSIST_ENDPOINT2}/${CODE_ASSIST_API_VERSION2}:${rpc}`, {
    method: "POST",
    headers: {
      "Accept": "application/json",
      "Content-Type": "application/json",
      "User-Agent": USER_AGENT,
      "Authorization": `Bearer ${accessToken}`
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(API_TIMEOUT_MS4)
  });
}
async function getProjectMeta(credentials, accountKey) {
  const cacheFile = fileCachePath(`antigravity-project-${accountKey}.json`);
  const isUsable = (meta, timestamp) => meta.failedAt === void 0 || (Date.now() - timestamp) / 1e3 < NEGATIVE_CACHE_SECONDS;
  const cached = projectMetaCacheMap.get(accountKey);
  if (cached && Date.now() - cached.timestamp < PROJECT_META_CACHE_TTL_MS && isUsable(cached.data, cached.timestamp)) {
    return cached.data;
  }
  const fromFile = await loadFileCache(cacheFile, PROJECT_META_FILE_TTL_SECONDS);
  if (fromFile && isUsable(fromFile.data, fromFile.timestamp)) {
    projectMetaCacheMap.set(accountKey, { data: fromFile.data, timestamp: fromFile.timestamp });
    return fromFile.data;
  }
  const failed = async () => {
    const meta = { projectId: null, failedAt: Date.now() };
    projectMetaCacheMap.set(accountKey, { data: meta, timestamp: Date.now() });
    await saveFileCache(cacheFile, meta);
    return meta;
  };
  try {
    const response = await postCodeAssist("loadCodeAssist", credentials.accessToken, {
      metadata: CODE_ASSIST_METADATA
    });
    if (!response.ok) {
      debugLog("antigravity", "loadCodeAssist: response not ok", response.status);
      return failed();
    }
    const data = await response.json();
    const rawProject = data?.cloudaicompanionProject;
    const projectId = typeof rawProject === "string" ? rawProject : rawProject?.id ?? null;
    const meta = { projectId, planType: data?.planInfo?.planType };
    projectMetaCacheMap.set(accountKey, { data: meta, timestamp: Date.now() });
    await saveFileCache(cacheFile, meta);
    return meta;
  } catch (err) {
    debugLog("antigravity", "loadCodeAssist error:", err);
    return failed();
  }
}
function isExcludedModelId(modelId) {
  if (modelId.startsWith("chat_") || modelId.startsWith("tab_") || modelId.startsWith("rev_")) {
    return true;
  }
  return modelId.includes("image") || modelId.includes("mquery") || modelId.includes("lite");
}
function usedPercentFrom(quota) {
  const remaining = quota.remainingFraction;
  if (remaining === void 0) {
    return quota.isExhausted ? 100 : null;
  }
  const used = remaining <= 1 ? (1 - remaining) * 100 : 100 - remaining;
  return clampPercent(used);
}
function familyLabel(modelId, label) {
  const haystack = `${modelId} ${label}`.toLowerCase();
  if (haystack.includes("gemini")) {
    return "Gemini";
  }
  if (haystack.includes("claude") || haystack.includes("gpt")) {
    return "Claude+GPT";
  }
  return label;
}
function fetchAntigravityUsage(ttlSeconds = 60) {
  inFlightFetch ??= fetchAntigravityUsageInternal(ttlSeconds).finally(() => {
    inFlightFetch = null;
  });
  return inFlightFetch;
}
async function fetchAntigravityUsageInternal(ttlSeconds) {
  const fileCreds = await getCredentialsFromFile3();
  if (!fileCreds) {
    debugLog("antigravity", "fetchAntigravityUsage: no credentials file");
    return null;
  }
  const accountKey = accountKeyFor(fileCreds);
  const cacheFile = fileCachePath(`antigravity-usage-${accountKey}.json`);
  const errCacheFile = fileCachePath(`antigravity-usage-err-${accountKey}.json`);
  const cached = antigravityCacheMap.get(accountKey);
  if (cached) {
    const ageSeconds = (Date.now() - cached.timestamp) / 1e3;
    const effectiveTtl = cached.isError ? NEGATIVE_CACHE_SECONDS : ttlSeconds;
    if (ageSeconds < effectiveTtl) {
      if (cached.isError) {
        debugLog("antigravity", "Negative cache hit, skipping API call");
        return null;
      }
      debugLog("antigravity", "fetchAntigravityUsage: returning cached data");
      return cached.data;
    }
  }
  const fileEntry = await loadFileCache(cacheFile, STALE_CACHE_TTL_SECONDS);
  if (fileEntry && (Date.now() - fileEntry.timestamp) / 1e3 < ttlSeconds) {
    debugLog("antigravity", "file cache hit");
    antigravityCacheMap.set(accountKey, { data: fileEntry.data, timestamp: fileEntry.timestamp });
    return fileEntry.data;
  }
  const staleFallback = () => {
    if (cached && !cached.isError) {
      debugLog("antigravity", "Returning stale cache data");
      return cached.data;
    }
    if (fileEntry) {
      debugLog("antigravity", "stale file cache fallback");
      return fileEntry.data;
    }
    return null;
  };
  const errEntry = await loadFileCache(errCacheFile, NEGATIVE_CACHE_SECONDS);
  if (errEntry) {
    debugLog("antigravity", "cross-process negative cache hit, skipping API call");
    return staleFallback();
  }
  const credentials = await getValidCredentials2(fileCreds, accountKey);
  if (!credentials) {
    debugLog("antigravity", "fetchAntigravityUsage: no valid credentials, serving stale");
    return staleFallback();
  }
  const result = await fetchFromAntigravityApi(credentials, accountKey);
  if (result) {
    await saveFileCache(cacheFile, result);
    return result;
  }
  debugLog("antigravity", `Setting negative cache for ${NEGATIVE_CACHE_SECONDS}s`);
  antigravityCacheMap.set(accountKey, {
    data: null,
    timestamp: Date.now(),
    isError: true
  });
  await saveFileCache(errCacheFile, { failedAt: Date.now() });
  return staleFallback();
}
async function fetchFromAntigravityApi(credentials, accountKey) {
  try {
    debugLog("antigravity", "fetchFromAntigravityApi: starting...");
    const [meta, settings] = await Promise.all([
      getProjectMeta(credentials, accountKey),
      getAntigravitySettings()
    ]);
    const response = await postCodeAssist(
      "fetchAvailableModels",
      credentials.accessToken,
      meta.projectId ? { project: meta.projectId } : {}
    );
    debugLog("antigravity", "fetchAvailableModels: response status", response.status);
    if (!response.ok) {
      return null;
    }
    let data;
    try {
      data = await response.json();
    } catch {
      debugLog("antigravity", "fetchAvailableModels: invalid JSON response");
      return null;
    }
    if (!data || typeof data !== "object") {
      debugLog("antigravity", "fetchAvailableModels: invalid response - not an object");
      return null;
    }
    const models = data.models ?? {};
    const buckets = [];
    for (const [modelId, info] of Object.entries(models)) {
      if (!info.quotaInfo || isExcludedModelId(modelId)) {
        continue;
      }
      buckets.push({
        modelId,
        label: info.displayName || modelId,
        usedPercent: usedPercentFrom(info.quotaInfo),
        resetAt: info.quotaInfo.resetTime ?? null
      });
    }
    const groupMap = /* @__PURE__ */ new Map();
    for (const bucket of buckets) {
      const label = familyLabel(bucket.modelId, bucket.label);
      let group = groupMap.get(label);
      if (!group) {
        group = { label, usedPercent: null, resetAt: null };
        groupMap.set(label, group);
      }
      if (bucket.usedPercent !== null && (group.usedPercent === null || bucket.usedPercent > group.usedPercent)) {
        group.usedPercent = bucket.usedPercent;
      }
      if (bucket.resetAt && (!group.resetAt || Date.parse(bucket.resetAt) < Date.parse(group.resetAt))) {
        group.resetAt = bucket.resetAt;
      }
    }
    buckets.sort((a, b) => a.label.localeCompare(b.label));
    const limits = {
      model: settings?.model,
      planType: meta.planType,
      groups: Array.from(groupMap.values()).sort((a, b) => a.label.localeCompare(b.label)),
      buckets
    };
    antigravityCacheMap.set(accountKey, { data: limits, timestamp: Date.now() });
    debugLog("antigravity", `fetchFromAntigravityApi: success, ${buckets.length} models / ${limits.groups.length} groups`);
    return limits;
  } catch (err) {
    debugLog("antigravity", "fetchFromAntigravityApi: error", err);
    return null;
  }
}

// scripts/widgets/antigravity-usage.ts
async function getLimits(ctx) {
  const installed = await isAntigravityInstalled();
  debugLog("antigravity", "isAntigravityInstalled:", installed);
  if (!installed) {
    return "uninstalled";
  }
  const limits = await fetchAntigravityUsage(ctx.config.cache.ttlSeconds);
  debugLog("antigravity", "fetchAntigravityUsage result:", limits);
  return limits;
}
var antigravityUsageWidget = {
  id: "antigravityUsage",
  name: "Antigravity Usage",
  async getData(ctx) {
    const limits = await getLimits(ctx);
    if (limits === "uninstalled") {
      return null;
    }
    if (!limits) {
      return { groups: [], isError: true };
    }
    return { groups: limits.groups };
  },
  render(data, ctx) {
    const theme = getTheme();
    const icon = colorize(ICON.antigravity, theme.info);
    if (data.isError) {
      return `${icon} Antigravity ${colorize(ICON.warning, theme.warning)}`;
    }
    if (data.groups.length === 0) {
      return `${icon} Antigravity ${colorize("--", theme.secondary)}`;
    }
    const parts = data.groups.map((group) => {
      const label = colorize(group.label, theme.secondary);
      if (group.usedPercent !== null) {
        return `${label} ${formatUsageWithReset(group.usedPercent, group.resetAt, ctx.translations)}`;
      }
      return `${label} ${colorize("--", theme.secondary)}`;
    });
    return `${icon} ${parts.join(` ${colorize("\u2502", theme.dim)} `)}`;
  }
};
var antigravityUsageAllWidget = {
  id: "antigravityUsageAll",
  name: "Antigravity Usage All",
  async getData(ctx) {
    const limits = await getLimits(ctx);
    if (limits === "uninstalled") {
      return null;
    }
    if (!limits) {
      return { buckets: [], isError: true };
    }
    return { buckets: limits.buckets };
  },
  render(data, ctx) {
    const theme = getTheme();
    const icon = colorize(ICON.antigravity, theme.info);
    if (data.isError) {
      return `${icon} Antigravity ${colorize(ICON.warning, theme.warning)}`;
    }
    if (data.buckets.length === 0) {
      return `${icon} Antigravity ${colorize("--", theme.secondary)}`;
    }
    const parts = data.buckets.map((bucket) => {
      if (bucket.usedPercent !== null) {
        return `${colorize(bucket.label, theme.secondary)}: ${formatUsageWithReset(bucket.usedPercent, bucket.resetAt, ctx.translations)}`;
      }
      return `${colorize(bucket.label, theme.secondary)}: ${colorize("--", theme.secondary)}`;
    });
    return `${icon} ${parts.join(` ${colorize("\u2502", theme.dim)} `)}`;
  }
};

// scripts/utils/zai-api-client.ts
var API_TIMEOUT_MS5 = 5e3;
function calculateUsagePercent(currentValue, remaining) {
  const total = currentValue + remaining;
  if (total <= 0) {
    return null;
  }
  return clampPercent(currentValue / total * 100);
}
function parseUsagePercent(limit) {
  if (limit.percentage !== void 0) {
    return clampPercent(limit.percentage);
  }
  if (limit.currentValue !== void 0 && limit.remaining !== void 0) {
    return calculateUsagePercent(limit.currentValue, limit.remaining);
  }
  if (limit.currentValue !== void 0 && limit.usage !== void 0 && limit.usage > 0) {
    return clampPercent(limit.currentValue / limit.usage * 100);
  }
  return null;
}
var zaiCacheMap = /* @__PURE__ */ new Map();
var pendingRequests5 = /* @__PURE__ */ new Map();
function isZaiInstalled() {
  return isZaiProvider() && !!getZaiApiBaseUrl() && !!getZaiAuthToken();
}
function getZaiAuthToken() {
  return process.env.ANTHROPIC_AUTH_TOKEN || null;
}
async function fetchZaiUsage(ttlSeconds = 60) {
  if (!isZaiProvider()) {
    debugLog("zai", "fetchZaiUsage: not a z.ai provider");
    return null;
  }
  const baseUrl = getZaiApiBaseUrl();
  const authToken = getZaiAuthToken();
  if (!baseUrl || !authToken) {
    debugLog("zai", "fetchZaiUsage: missing base URL or auth token");
    return null;
  }
  const tokenHash = hashToken(authToken);
  const cacheKey = `${baseUrl}:${tokenHash}`;
  const cacheFile = fileCachePath(`zai-usage-${hashToken(cacheKey)}.json`);
  const cached = zaiCacheMap.get(cacheKey);
  if (cached) {
    const ageSeconds = (Date.now() - cached.timestamp) / 1e3;
    const effectiveTtl = cached.isError ? NEGATIVE_CACHE_SECONDS : ttlSeconds;
    if (ageSeconds < effectiveTtl) {
      if (cached.isError) {
        debugLog("zai", "Negative cache hit, skipping API call");
        return null;
      }
      debugLog("zai", "fetchZaiUsage: returning cached data");
      return cached.data;
    }
  }
  const fromFile = await loadFileCache(cacheFile, ttlSeconds);
  if (fromFile) {
    debugLog("zai", "file cache hit");
    zaiCacheMap.set(cacheKey, { data: fromFile.data, timestamp: fromFile.timestamp });
    return fromFile.data;
  }
  const pending = pendingRequests5.get(cacheKey);
  if (pending) {
    return pending;
  }
  const requestPromise = fetchFromZaiApi(baseUrl, authToken);
  pendingRequests5.set(cacheKey, requestPromise);
  try {
    const result = await requestPromise;
    if (result) {
      zaiCacheMap.set(cacheKey, { data: result, timestamp: Date.now() });
      await saveFileCache(cacheFile, result);
      return result;
    }
    debugLog("zai", `Setting negative cache for ${NEGATIVE_CACHE_SECONDS}s`);
    zaiCacheMap.set(cacheKey, {
      data: null,
      timestamp: Date.now(),
      isError: true
    });
    if (cached && !cached.isError) {
      debugLog("zai", "Returning stale cache data");
      return cached.data;
    }
    const staleFile = await loadFileCache(cacheFile, STALE_CACHE_TTL_SECONDS);
    if (staleFile) {
      debugLog("zai", "stale file cache fallback");
      return staleFile.data;
    }
    return null;
  } finally {
    pendingRequests5.delete(cacheKey);
  }
}
async function fetchFromZaiApi(baseUrl, authToken) {
  try {
    debugLog("zai", "fetchFromZaiApi: starting...");
    const url = `${baseUrl}/api/monitor/usage/quota/limit`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "Authorization": `Bearer ${authToken}`
      },
      signal: AbortSignal.timeout(API_TIMEOUT_MS5)
    });
    debugLog("zai", "fetchFromZaiApi: response status", response.status);
    if (!response.ok) {
      debugLog("zai", "fetchFromZaiApi: response not ok");
      return null;
    }
    let data;
    try {
      data = await response.json();
    } catch {
      debugLog("zai", "fetchFromZaiApi: invalid JSON response");
      return null;
    }
    if (!data || typeof data !== "object") {
      debugLog("zai", "fetchFromZaiApi: invalid response - not an object");
      return null;
    }
    const typedData = data;
    const limits = typedData.data?.limits;
    if (!limits || !Array.isArray(limits)) {
      debugLog("zai", "fetchFromZaiApi: no limits array");
      return null;
    }
    debugLog("zai", `fetchFromZaiApi: got ${limits.length} limits`);
    let tokensPercent = null;
    let tokensResetAt = null;
    let mcpPercent = null;
    let mcpResetAt = null;
    for (const limit of limits) {
      const resetTime = limit.nextResetTime;
      if (limit.type === "TOKENS_LIMIT") {
        tokensPercent = parseUsagePercent(limit);
        if (resetTime !== void 0) {
          tokensResetAt = resetTime;
        }
      } else if (limit.type === "TIME_LIMIT") {
        mcpPercent = parseUsagePercent(limit);
        if (resetTime !== void 0) {
          mcpResetAt = resetTime;
        }
      }
    }
    const result = {
      model: "GLM",
      tokensPercent,
      tokensResetAt,
      mcpPercent,
      mcpResetAt
    };
    debugLog("zai", "fetchFromZaiApi: success", result);
    return result;
  } catch (err) {
    debugLog("zai", "fetchFromZaiApi: error", err);
    return null;
  }
}

// scripts/widgets/zai-usage.ts
function formatPercent(percent) {
  const color = getColorForPercent(percent);
  return colorize(`${Math.round(percent)}%`, color);
}
var zaiUsageWidget = {
  id: "zaiUsage",
  name: "Z.ai Usage",
  async getData(ctx) {
    const installed = isZaiInstalled();
    debugLog("zai", "isZaiInstalled:", installed);
    if (!installed) {
      return null;
    }
    const limits = await fetchZaiUsage(ctx.config.cache.ttlSeconds);
    debugLog("zai", "fetchZaiUsage result:", limits);
    const modelName = ctx.stdin.model?.display_name || "GLM";
    if (!limits) {
      return {
        model: modelName,
        tokensPercent: null,
        tokensResetAt: null,
        mcpPercent: null,
        mcpResetAt: null,
        isError: true
      };
    }
    return {
      model: modelName,
      tokensPercent: limits.tokensPercent,
      tokensResetAt: limits.tokensResetAt,
      mcpPercent: limits.mcpPercent,
      mcpResetAt: limits.mcpResetAt
    };
  },
  render(data, ctx) {
    const { translations: t } = ctx;
    const theme = getTheme();
    const parts = [];
    parts.push(`${ICON.orangeCircle} ${data.model}`);
    if (data.isError) {
      parts.push(colorize(ICON.warning, theme.warning));
    } else {
      if (data.tokensPercent !== null) {
        let tokenPart = `${t.labels["5h"]}: ${formatPercent(data.tokensPercent)}`;
        if (data.tokensResetAt) {
          tokenPart += ` (${formatTimeRemaining(new Date(data.tokensResetAt), t)})`;
        }
        parts.push(tokenPart);
      }
      if (data.mcpPercent !== null) {
        let mcpPart = `${t.labels["1m"]}: ${formatPercent(data.mcpPercent)}`;
        if (data.mcpResetAt) {
          mcpPart += ` (${formatTimeRemaining(new Date(data.mcpResetAt), t)})`;
        }
        parts.push(mcpPart);
      }
    }
    return parts.join(` ${colorize("\u2502", theme.dim)} `);
  }
};

// scripts/widgets/session-id.ts
async function getSessionIdData(ctx) {
  const sessionId = ctx.stdin.session_id;
  if (!sessionId) return null;
  return {
    sessionId,
    shortId: sessionId.slice(0, 8)
  };
}
var sessionIdWidget = {
  id: "sessionId",
  name: "Session ID (Short)",
  getData: getSessionIdData,
  render(data) {
    return colorize(`${ICON.key} ${data.shortId}`, getTheme().secondary);
  }
};
var sessionIdFullWidget = {
  id: "sessionIdFull",
  name: "Session ID (Full)",
  getData: getSessionIdData,
  render(data) {
    return colorize(`${ICON.key} ${data.sessionId}`, getTheme().secondary);
  }
};

// scripts/widgets/token-breakdown.ts
var tokenBreakdownWidget = {
  id: "tokenBreakdown",
  name: "Token Breakdown",
  async getData(ctx) {
    const usage = ctx.stdin.context_window?.current_usage;
    if (!usage) return null;
    const { input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens } = usage;
    const total = input_tokens + output_tokens + cache_creation_input_tokens + cache_read_input_tokens;
    if (total === 0) return null;
    return {
      inputTokens: input_tokens,
      outputTokens: output_tokens,
      cacheWriteTokens: cache_creation_input_tokens,
      cacheReadTokens: cache_read_input_tokens
    };
  },
  render(data, _ctx) {
    const theme = getTheme();
    const parts = [];
    if (data.inputTokens > 0) parts.push(`${colorize("In", theme.info)} ${formatTokens(data.inputTokens)}`);
    if (data.outputTokens > 0) parts.push(`${colorize("Out", theme.accent)} ${formatTokens(data.outputTokens)}`);
    if (data.cacheWriteTokens > 0) parts.push(`${colorize("W", theme.warning)} ${formatTokens(data.cacheWriteTokens)}`);
    if (data.cacheReadTokens > 0) parts.push(`${colorize("R", theme.safe)} ${formatTokens(data.cacheReadTokens)}`);
    return `${ICON.chart} ${parts.join(colorize(" \xB7 ", theme.secondary))}`;
  }
};

// scripts/widgets/performance.ts
var GOOD_THRESHOLD = 70;
var OK_THRESHOLD = 40;
var performanceWidget = {
  id: "performance",
  name: "Performance",
  async getData(ctx) {
    const usage = ctx.stdin.context_window?.current_usage;
    if (!usage) return null;
    const totalTokens = usage.input_tokens + usage.output_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens;
    if (totalTokens === 0) return null;
    const elapsedMinutes = await getSessionElapsedMinutes(ctx, 0);
    if (elapsedMinutes === null || elapsedMinutes === 0) return null;
    const totalInput = usage.input_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens;
    const cacheHitRate = totalInput > 0 ? usage.cache_read_input_tokens / totalInput * 100 : 0;
    const outputRatio = usage.output_tokens / totalTokens * 100;
    const score = Math.min(100, Math.max(0, Math.round(cacheHitRate * 0.6 + outputRatio * 0.4)));
    return {
      score,
      cacheHitRate: Math.round(cacheHitRate),
      outputRatio: Math.round(outputRatio)
    };
  },
  render(data, _ctx) {
    const theme = getTheme();
    let badge;
    let color;
    if (data.score >= GOOD_THRESHOLD) {
      badge = ICON.greenCircle;
      color = theme.safe;
    } else if (data.score >= OK_THRESHOLD) {
      badge = ICON.yellowCircle;
      color = theme.warning;
    } else {
      badge = ICON.redCircle;
      color = theme.danger;
    }
    return `${badge} ${colorize(`${data.score}%`, color)}`;
  }
};

// scripts/widgets/forecast.ts
var forecastWidget = {
  id: "forecast",
  name: "Cost Forecast",
  async getData(ctx) {
    const totalCost = ctx.stdin.cost?.total_cost_usd ?? 0;
    if (totalCost <= 0) return null;
    const elapsedMinutes = await getSessionElapsedMinutes(ctx, 1);
    if (elapsedMinutes === null || elapsedMinutes === 0) return null;
    const costPerMinute = totalCost / elapsedMinutes;
    const hourlyCost = costPerMinute * 60;
    if (!Number.isFinite(hourlyCost) || hourlyCost < 0) return null;
    return {
      currentCost: totalCost,
      hourlyCost
    };
  },
  render(data, _ctx) {
    const theme = getTheme();
    let hourlyColor;
    if (data.hourlyCost > 10) {
      hourlyColor = theme.danger;
    } else if (data.hourlyCost > 5) {
      hourlyColor = theme.warning;
    } else {
      hourlyColor = theme.safe;
    }
    return `${ICON.chartUp} ${colorize(formatCost(data.currentCost), theme.accent)} \u2192 ${colorize(`~${formatCost(data.hourlyCost)}/h`, hourlyColor)}`;
  }
};

// scripts/utils/budget.ts
import { readFile as readFile12 } from "fs/promises";

// scripts/utils/inherited-cost.ts
import { stat as stat11 } from "fs/promises";

// scripts/mod/toggle.ts
var PANE_VIEWS = ["dashboard", "turns", "agents", "files", "todos", "errors", "bg"];
function isPaneView(value) {
  return value !== void 0 && PANE_VIEWS.includes(value);
}

// scripts/utils/render-mode.ts
var MOD_UNAVAILABLE_WIDGETS = ["cacheHit"];
var SURFACES = ["pane", "band"];
var NAMED_MODES = ["compact", "normal", "detailed"];
function resolveRenderMode(env) {
  if (env.CLAUDE_DASHBOARD_MOD !== "1") return { fromMod: false };
  if (env.CLAUDE_DASHBOARD_MOD_SETTINGS === "1") return { fromMod: true, printSettings: true };
  if (env.CLAUDE_DASHBOARD_BAND_OFF) {
    return { fromMod: true, clearSession: env.CLAUDE_DASHBOARD_BAND_OFF };
  }
  if (env.CLAUDE_DASHBOARD_BAND_SESSION) {
    return { fromMod: true, surface: "band", markSession: env.CLAUDE_DASHBOARD_BAND_SESSION };
  }
  const requested = env.CLAUDE_DASHBOARD_SURFACE;
  if (!requested || !SURFACES.includes(requested)) return { fromMod: true };
  const view = env.CLAUDE_DASHBOARD_PANE_VIEW;
  return requested === "pane" && isPaneView(view) && view !== "dashboard" ? { fromMod: true, surface: requested, paneView: view } : { fromMod: true, surface: requested };
}
function resolveModLayout(config, surface, isWidget = () => true) {
  const fallback = surface === "pane" ? { displayMode: "detailed", lines: void 0 } : {};
  return configuredLayout(surface === "pane" ? config.modPane : config.modBand, isWidget) ?? fallback;
}
function isPaneOverview(config, isWidget = () => true) {
  return configuredLayout(config.modPane, isWidget) === null;
}
function configuredLayout(value, isWidget) {
  if (typeof value === "string") {
    if (NAMED_MODES.includes(value)) {
      return { displayMode: value, lines: void 0 };
    }
    const lines = parsePreset(value);
    return lines.length > 0 ? { displayMode: "custom", lines } : null;
  }
  if (Array.isArray(value)) {
    const lines = customLines(value, isWidget);
    return lines.length > 0 ? { displayMode: "custom", lines } : null;
  }
  return null;
}
function customLines(value, isWidget) {
  return value.filter((line) => Array.isArray(line)).map(
    (line) => line.filter((id) => typeof id === "string" && isWidget(id))
  ).filter((line) => line.length > 0);
}

// scripts/utils/inherited-cost.ts
async function getInheritedCost(cost, transcriptPath) {
  if (!transcriptPath) {
    return resolveRenderMode(process.env).fromMod ? cost : 0;
  }
  const transcript = await parseTranscript(transcriptPath);
  if (!transcript) {
    return await isMissing(transcriptPath) ? cost : null;
  }
  if (!transcript.hasOwnRequest) return null;
  const midnight = (/* @__PURE__ */ new Date()).setHours(0, 0, 0, 0);
  const since = transcript.firstRequestSinceCloseAt;
  return since !== null && since < midnight ? cost : transcript.closedCostUSD;
}
async function isMissing(path6) {
  try {
    await stat11(path6);
    return false;
  } catch (error) {
    return isErrnoException(error, "ENOENT");
  }
}

// scripts/utils/budget.ts
var BUDGET_FILE = fileCachePath("budget.json");
var SAME_START_MS = 3e3;
var budgetCache = null;
var pendingRecordDaily = null;
function getToday() {
  const now = /* @__PURE__ */ new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
async function loadBudgetState() {
  const today = getToday();
  if (budgetCache && budgetCache.date === today) {
    return budgetCache;
  }
  const fresh = { date: today, dailyTotal: 0, sessions: {} };
  try {
    const content = await readFile12(BUDGET_FILE, "utf-8");
    const state = JSON.parse(content);
    if (!Number.isFinite(state.dailyTotal) || !state.sessions || typeof state.sessions !== "object") {
      return fresh;
    }
    if (state.date !== today) {
      fresh.sessions = Object.fromEntries(Object.entries(state.sessions).slice(-1e3));
      fresh.starts = Object.fromEntries(
        Object.entries(state.starts ?? {}).filter(([key]) => key in fresh.sessions)
      );
      return fresh;
    }
    budgetCache = state;
    return state;
  } catch {
    return fresh;
  }
}
async function saveBudgetState(state) {
  try {
    await writeAtomic(BUDGET_FILE, JSON.stringify(state));
    budgetCache = state;
  } catch (error) {
    debugLog("budget", "Failed to save budget state", error);
  }
}
async function recordCostAndGetDaily(stdin) {
  if (pendingRecordDaily) return pendingRecordDaily;
  pendingRecordDaily = recordCostAndGetDailyImpl(
    stdin.session_id || "default",
    stdin.cost?.total_cost_usd ?? 0,
    stdin.transcript_path,
    countStart(stdin.cost?.total_duration_ms)
  );
  try {
    return await pendingRecordDaily;
  } finally {
    pendingRecordDaily = null;
  }
}
function countStart(durationMs) {
  if (durationMs === void 0 || resolveRenderMode(process.env).fromMod) return void 0;
  return Math.round(performance.timeOrigin - durationMs);
}
function highestCount(state, keys) {
  return keys.reduce((a, b) => state.sessions[b] >= state.sessions[a] ? b : a);
}
function findCount(state, keys, sessionId, sessionCost, start) {
  const highest = highestCount(state, keys);
  if (start === void 0) return highest === keys[keys.length - 1] ? highest : null;
  const same = keys.find((key) => Math.abs((state.starts?.[key] ?? NaN) - start) < SAME_START_MS);
  if (same) return same;
  if (state.starts?.[highest] === void 0) return sessionCost >= state.sessions[highest] ? highest : null;
  return `${sessionId}@${start}`;
}
async function recordCostAndGetDailyImpl(sessionId, sessionCost, transcriptPath, start) {
  const state = await loadBudgetState();
  const keys = Object.keys(state.sessions).filter((key2) => key2 === sessionId || key2.startsWith(`${sessionId}@`));
  const isTracked = keys.length > 0;
  if (!isTracked && sessionCost <= 0) return state.dailyTotal;
  const key = isTracked ? findCount(state, keys, sessionId, sessionCost, start) : sessionId;
  if (key === null) return state.dailyTotal;
  let lastSeen = state.sessions[key];
  if (!isTracked) {
    lastSeen = await getInheritedCost(sessionCost, transcriptPath);
  } else if (lastSeen === void 0) {
    const highest = highestCount(state, keys);
    lastSeen = state.sessions[highest];
    state.sessions[highest] = Math.max(lastSeen, sessionCost);
  }
  if (lastSeen === null) return state.dailyTotal;
  const delta = Math.max(0, sessionCost - lastSeen);
  const isNewStart = start !== void 0 && state.starts?.[key] === void 0;
  if (delta === 0 && key in state.sessions && !isNewStart) return state.dailyTotal;
  state.dailyTotal += delta;
  delete state.sessions[key];
  state.sessions[key] = sessionCost;
  if (isNewStart) state.starts = { ...state.starts, [key]: start };
  saveBudgetState(state).catch(() => {
  });
  return state.dailyTotal;
}

// scripts/widgets/budget.ts
var WARNING_THRESHOLD = 0.8;
var DANGER_THRESHOLD = 0.95;
var budgetWidget = {
  id: "budget",
  name: "Budget",
  async getData(ctx) {
    const { dailyBudget } = ctx.config;
    if (!dailyBudget || dailyBudget <= 0) return null;
    const dailyTotal = await recordCostAndGetDaily(ctx.stdin);
    return {
      dailyTotal,
      dailyBudget,
      utilization: Math.min(1, dailyTotal / dailyBudget)
    };
  },
  render(data, _ctx) {
    const theme = getTheme();
    const percent = Math.round(data.utilization * 100);
    let color;
    let icon;
    if (data.utilization >= DANGER_THRESHOLD) {
      color = theme.danger;
      icon = ICON.alarm;
    } else if (data.utilization >= WARNING_THRESHOLD) {
      color = theme.warning;
      icon = ICON.warning;
    } else {
      color = theme.safe;
      icon = ICON.banknote;
    }
    return `${icon} ${colorize(`${formatCost(data.dailyTotal)}`, color)} / ${colorize(formatCost(data.dailyBudget), theme.secondary)} ${colorize(`(${percent}%)`, color)}`;
  }
};

// scripts/widgets/version.ts
var versionWidget = {
  id: "version",
  name: "Version",
  async getData(ctx) {
    const version = ctx.stdin.version;
    if (!version) return null;
    return { version };
  },
  render(data, _ctx) {
    return colorize(`v${data.version}`, getTheme().dim);
  }
};

// scripts/widgets/lines-changed.ts
var DIFF_CACHE_TTL_MS = 1e4;
var diffCache = null;
var linesChangedWidget = {
  id: "linesChanged",
  name: "Lines Changed",
  async getData(ctx) {
    const cwd = ctx.stdin.workspace?.current_dir;
    if (!cwd) return null;
    if (diffCache?.cwd === cwd && Date.now() - diffCache.timestamp < DIFF_CACHE_TTL_MS) {
      return diffCache.data;
    }
    const [diff, untracked] = await Promise.all([
      lastKnown("diff", cwd, async () => {
        const output = await execGit(["diff", "HEAD", "--shortstat"], cwd, 1e3);
        return {
          added: parseInt(output.match(/(\d+) insertion/)?.[1] ?? "0", 10),
          removed: parseInt(output.match(/(\d+) deletion/)?.[1] ?? "0", 10)
        };
      }),
      countUntrackedLines(cwd, 1e3)
    ]);
    let data = null;
    if (diff && (diff.added + untracked > 0 || diff.removed > 0)) {
      data = { added: diff.added + untracked, removed: diff.removed, untracked };
    }
    diffCache = { cwd, data, timestamp: Date.now() };
    return data;
  },
  render(data, _ctx) {
    const theme = getTheme();
    const parts = [];
    if (data.added > 0) parts.push(colorize(`+${data.added}`, theme.safe));
    if (data.removed > 0) parts.push(colorize(`-${data.removed}`, theme.danger));
    return parts.join(" ");
  }
};

// scripts/widgets/output-style.ts
var outputStyleWidget = {
  id: "outputStyle",
  name: "Output Style",
  async getData(ctx) {
    const name = ctx.stdin.output_style?.name;
    if (!name || name === "default") return null;
    return { styleName: name };
  },
  render(data, _ctx) {
    return colorize(data.styleName, getTheme().dim);
  }
};

// scripts/widgets/token-speed.ts
function toRate(outputTokens, durationMs) {
  if (outputTokens <= 0 || !durationMs || durationMs <= 0) return null;
  const tokensPerSecond = outputTokens / (durationMs / 1e3);
  return Number.isFinite(tokensPerSecond) && tokensPerSecond > 0 ? { tokensPerSecond } : null;
}
function formatRate(data) {
  return `${Math.round(data.tokensPerSecond)} tok/s`;
}
var tokenSpeedWidget = {
  id: "tokenSpeed",
  name: "Token Speed",
  async getData(ctx) {
    const transcript = await getTranscript(ctx);
    if (!transcript) return null;
    return toRate(transcript.sessionOutputTokens, transcript.sessionRequestMs);
  },
  render(data, _ctx) {
    return colorize(`${ICON.zap} ${formatRate(data)}`, getTheme().accent);
  }
};
var tokenSpeedLastWidget = {
  id: "tokenSpeedLast",
  name: "Token Speed (Last Response)",
  async getData(ctx) {
    const transcript = await getTranscript(ctx);
    if (!transcript) return null;
    return toRate(transcript.lastRequestOutput, transcript.lastRequestDurationMs);
  },
  render(data, ctx) {
    return colorize(
      `${ICON.zap} ${ctx.translations.widgets.tokenSpeedLast} ${formatRate(data)}`,
      getTheme().accent
    );
  }
};

// scripts/widgets/session-name.ts
var sessionNameWidget = {
  id: "sessionName",
  name: "Session Name",
  async getData(ctx) {
    if (ctx.stdin.session_name) return { name: ctx.stdin.session_name };
    const transcript = await getTranscript(ctx);
    if (!transcript?.sessionName) return null;
    return { name: transcript.sessionName };
  },
  render(data, _ctx) {
    return colorize(`\xBB ${truncate(data.name, 20)}`, getTheme().secondary);
  }
};

// scripts/widgets/today-cost.ts
var todayCostWidget = {
  id: "todayCost",
  name: "Today Cost",
  async getData(ctx) {
    const dailyTotal = await recordCostAndGetDaily(ctx.stdin);
    if (dailyTotal <= 0) return null;
    return { dailyTotal };
  },
  render(data, ctx) {
    const { translations: t } = ctx;
    return colorize(`${ICON.moneyBag} ${t.widgets.todayCost}: ${formatCost(data.dailyTotal)}`, getTheme().secondary);
  }
};

// scripts/utils/history-parser.ts
import { open as open3, stat as stat12 } from "fs/promises";
import { join as join8 } from "path";
var CHUNK = 16 * 1024;
function resolvePastedText(display, pastedContents) {
  if (!pastedContents) return display;
  return display.replace(
    /\[Pasted text #(\d+)[^\]]*\]/g,
    (match, id) => pastedContents[id]?.content ?? match
  );
}
var historyCache = null;
async function getLastUserPrompt(sessionId) {
  try {
    const historyPath = join8(getClaudeConfigDir(), "history.jsonl");
    const fileStat = await stat12(historyPath);
    if (historyCache && historyCache.path === historyPath && historyCache.fileSize === fileStat.size) {
      const cached = historyCache.results.get(sessionId);
      if (cached !== void 0) return cached;
    } else {
      historyCache = { path: historyPath, fileSize: fileStat.size, results: /* @__PURE__ */ new Map() };
    }
    const size = Math.min(CHUNK, fileStat.size);
    const fd = await open3(historyPath, "r");
    try {
      const buffer = Buffer.alloc(size);
      await fd.read(buffer, 0, size, fileStat.size - size);
      const lines = buffer.toString("utf-8").split("\n");
      for (let i = lines.length - 1; i >= 0; i--) {
        if (!lines[i]) continue;
        try {
          const entry = JSON.parse(lines[i]);
          if (entry.sessionId === sessionId && entry.display?.trim() && entry.timestamp) {
            const text = resolvePastedText(entry.display, entry.pastedContents);
            const result = {
              text: text.replace(/\s+/g, " ").trim(),
              timestamp: entry.timestamp
            };
            historyCache.results.set(sessionId, result);
            return result;
          }
        } catch {
        }
      }
    } finally {
      await fd.close();
    }
    historyCache.results.set(sessionId, null);
  } catch {
  }
  return null;
}

// scripts/widgets/last-prompt.ts
var lastPromptWidget = {
  id: "lastPrompt",
  name: "Last Prompt",
  async getData(ctx) {
    const sessionId = ctx.stdin.session_id;
    if (!sessionId) return null;
    return getLastUserPrompt(sessionId);
  },
  render(data, _ctx) {
    const theme = getTheme();
    const timeStr = new Date(data.timestamp).toTimeString().slice(0, 5);
    return `${ICON.speech} ${colorize(timeStr, theme.secondary)} ${truncate(data.text, 60)}`;
  }
};

// scripts/widgets/vim-mode.ts
var vimModeWidget = {
  id: "vimMode",
  name: "Vim Mode",
  async getData(ctx) {
    const mode = ctx.stdin.vim?.mode;
    if (!mode) return null;
    return { mode };
  },
  render(data, _ctx) {
    const theme = getTheme();
    const color = data.mode === "INSERT" ? theme.safe : data.mode === "NORMAL" ? theme.dim : theme.info;
    return colorize(data.mode, color);
  }
};

// scripts/widgets/api-duration.ts
var apiDurationWidget = {
  id: "apiDuration",
  name: "API Duration",
  async getData(ctx) {
    const totalMs = ctx.stdin.cost?.total_duration_ms;
    const apiMs = ctx.stdin.cost?.total_api_duration_ms;
    if (!totalMs || !apiMs || totalMs <= 0) return null;
    const percentage = Math.round(apiMs / totalMs * 100);
    return { percentage: Math.min(percentage, 100) };
  },
  render(data, ctx) {
    const theme = getTheme();
    const color = data.percentage > 70 ? theme.warning : theme.dim;
    return colorize(`${ctx.translations.widgets.apiDuration} ${data.percentage}%`, color);
  }
};

// scripts/widgets/peak-hours.ts
var PEAK_START_HOUR = 5;
var PEAK_END_HOUR = 11;
var PACIFIC_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  hourCycle: "h23",
  hour: "numeric",
  minute: "numeric",
  weekday: "short"
});
function getPacificTime() {
  const parts = PACIFIC_FORMATTER.formatToParts(/* @__PURE__ */ new Date());
  const hour = parseInt(parts.find((p) => p.type === "hour").value, 10);
  const minute = parseInt(parts.find((p) => p.type === "minute").value, 10);
  const weekday = parts.find((p) => p.type === "weekday").value;
  const dayMap = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6
  };
  return { hour, minute, dayOfWeek: dayMap[weekday] ?? 0 };
}
function isWeekday(dayOfWeek) {
  return dayOfWeek >= 1 && dayOfWeek <= 5;
}
function isPeakTime(pt) {
  return isWeekday(pt.dayOfWeek) && pt.hour >= PEAK_START_HOUR && pt.hour < PEAK_END_HOUR;
}
function getMinutesToTransition(pt) {
  const currentMinutes = pt.hour * 60 + pt.minute;
  if (isPeakTime(pt)) {
    return PEAK_END_HOUR * 60 - currentMinutes;
  }
  if (isWeekday(pt.dayOfWeek) && currentMinutes < PEAK_START_HOUR * 60) {
    return PEAK_START_HOUR * 60 - currentMinutes;
  }
  let daysUntilNextWeekday;
  if (pt.dayOfWeek === 5) {
    daysUntilNextWeekday = 3;
  } else if (pt.dayOfWeek === 6) {
    daysUntilNextWeekday = 2;
  } else if (pt.dayOfWeek === 0) {
    daysUntilNextWeekday = 1;
  } else {
    daysUntilNextWeekday = 1;
  }
  const minutesRemainingToday = 24 * 60 - currentMinutes;
  return minutesRemainingToday + (daysUntilNextWeekday - 1) * 24 * 60 + PEAK_START_HOUR * 60;
}
var peakHoursWidget = {
  id: "peakHours",
  name: "Peak Hours",
  async getData(_ctx) {
    const pt = getPacificTime();
    return {
      isPeak: isPeakTime(pt),
      minutesToTransition: getMinutesToTransition(pt)
    };
  },
  render(data, ctx) {
    const { translations: t } = ctx;
    const theme = getTheme();
    const transitionAt = new Date(Date.now() + data.minutesToTransition * 60 * 1e3);
    const countdown = formatTimeRemaining(transitionAt, t);
    if (data.isPeak) {
      const label2 = t.widgets.peakHours ?? "Peak";
      return `${colorize(label2, theme.danger)} (${countdown})`;
    }
    const label = t.widgets.offPeak ?? "Off-Peak";
    return `${colorize(label, theme.safe)} (${countdown})`;
  }
};

// scripts/widgets/tag-status.ts
var TAG_CACHE_TTL_MS = 3e4;
var tagCache = null;
function resolveTag(pattern, cwd) {
  return lastKnown(`tag ${pattern}`, cwd, async () => {
    const described = (await execGit(
      ["describe", "--tags", "--abbrev=0", "--match", pattern, "HEAD"],
      cwd,
      500
    )).trim();
    if (!described) return null;
    const countStr = (await execGit(["rev-list", "--count", `${described}..HEAD`], cwd, 500)).trim();
    const count = parseInt(countStr, 10);
    return { name: described, count: Number.isFinite(count) ? count : 0 };
  });
}
var tagStatusWidget = {
  id: "tagStatus",
  name: "Tag Status",
  async getData(ctx) {
    const cwd = ctx.stdin.workspace?.current_dir;
    if (!cwd) return null;
    const patterns = ctx.config.tagPatterns ?? ["v*"];
    if (patterns.length === 0) return null;
    const key = patterns.join("|");
    if (tagCache?.cwd === cwd && tagCache.key === key && Date.now() - tagCache.timestamp < TAG_CACHE_TTL_MS) {
      return tagCache.data;
    }
    const resolved = await Promise.all(patterns.map((p) => resolveTag(p, cwd)));
    const tags = resolved.filter(
      (r) => r !== null
    );
    const data = tags.length > 0 ? { tags } : null;
    tagCache = { cwd, key, data, timestamp: Date.now() };
    return data;
  },
  render(data, _ctx) {
    const theme = getTheme();
    const icon = colorize(ICON.label, theme.info);
    const parts = data.tags.map(({ name, count }) => {
      const nameColored = colorize(name, theme.branch);
      if (count === 0) return nameColored;
      return `${nameColored}${colorize(`+${count}`, theme.warning)}`;
    });
    return `${icon} ${parts.join(" ")}`;
  }
};

// scripts/widgets/slash-command.ts
var slashCommandWidget = {
  id: "slashCommand",
  name: "Slash Command",
  async getData(ctx) {
    const transcript = await getTranscript(ctx);
    if (!transcript) return null;
    return getActiveSlashCommand(transcript);
  },
  render(data, _ctx) {
    return `${colorize(ICON.target, getTheme().warning)} ${data.name}`;
  }
};

// scripts/widgets/agent-mode.ts
var agentModeWidget = {
  id: "agentMode",
  name: "Agent Mode",
  async getData(ctx) {
    const agentName = ctx.stdin.agent?.name?.trim();
    const agentType = ctx.stdin.agent_type?.trim();
    if (!agentName && !agentType) return null;
    return {
      agentName: agentName || void 0,
      agentType: agentType || void 0
    };
  },
  render(data) {
    const parts = [];
    if (data.agentName) parts.push(`${ICON.person} ${data.agentName}`);
    if (data.agentType) parts.push(`${ICON.robot} ${data.agentType}`);
    return parts.join(" \xB7 ");
  }
};

// scripts/widgets/account.ts
import { readFile as readFile13, stat as stat13 } from "fs/promises";
var MAX_LABEL_LENGTH = 20;
var ACCOUNT_CACHE_TTL_SECONDS = 3600;
var emailCache = null;
var isFresh = (entry, path6, mtimeMs) => entry?.path === path6 && entry.mtimeMs === mtimeMs;
async function readAccountEmail() {
  const path6 = getClaudeJsonPath();
  let mtimeMs;
  try {
    mtimeMs = (await stat13(path6)).mtimeMs;
  } catch {
    return null;
  }
  if (isFresh(emailCache, path6, mtimeMs)) return emailCache.email;
  const cacheFile = fileCachePath(`account-${hashToken(path6)}.json`);
  const cached = (await loadFileCache(cacheFile, ACCOUNT_CACHE_TTL_SECONDS))?.data;
  if (isFresh(cached, path6, mtimeMs)) {
    emailCache = cached;
    return cached.email;
  }
  let email = null;
  try {
    const value = JSON.parse(await readFile13(path6, "utf-8"))?.oauthAccount?.emailAddress;
    email = typeof value === "string" && value.trim() || null;
  } catch (error) {
    debugLog("account", `failed to read ${path6}`, error);
  }
  emailCache = { path: path6, mtimeMs, email };
  await saveFileCache(cacheFile, emailCache);
  return email;
}
function resolveAccountLabel(email, labels) {
  const wanted = email.toLowerCase();
  for (const [key, label] of Object.entries(labels ?? {})) {
    const alias = typeof label === "string" ? label.trim() : "";
    if (alias && key.trim().toLowerCase() === wanted) return alias;
  }
  return email.split("@")[0] || email;
}
var accountWidget = {
  id: "account",
  name: "Account",
  async getData(ctx) {
    const email = await readAccountEmail();
    if (!email) return null;
    return { label: resolveAccountLabel(email, ctx.config.accountLabels) };
  },
  render(data) {
    return `${ICON.idCard} ${colorize(truncate(data.label, MAX_LABEL_LENGTH), getTheme().secondary)}`;
  }
};

// scripts/widgets/index.ts
var widgetRegistry = /* @__PURE__ */ new Map([
  ["model", modelWidget],
  ["context", contextWidget],
  ["contextBar", contextBarWidget],
  ["contextPercentage", contextPercentageWidget],
  ["contextUsage", contextUsageWidget],
  ["cost", costWidget],
  ["rateLimit5h", rateLimit5hWidget],
  ["rateLimit7d", rateLimit7dWidget],
  ["rateLimit7dSonnet", rateLimit7dSonnetWidget],
  ["rateLimit7dFable", rateLimit7dFableWidget],
  ["spendLimit", spendLimitWidget],
  ["projectInfo", projectInfoWidget],
  ["pullRequest", pullRequestWidget],
  ["configCounts", configCountsWidget],
  ["sessionDuration", sessionDurationWidget],
  ["toolActivity", toolActivityWidget],
  ["agentStatus", agentStatusWidget],
  ["todoProgress", todoProgressWidget],
  ["burnRate", burnRateWidget],
  ["depletionTime", depletionTimeWidget],
  ["pace", paceWidget],
  ["cacheHit", cacheHitWidget],
  ["promptCache", promptCacheWidget],
  ["promptCacheState", promptCacheStateWidget],
  ["promptCacheHit", promptCacheHitWidget],
  ["promptCacheMisses", promptCacheMissesWidget],
  ["promptCacheDetail", promptCacheDetailWidget],
  ["codexUsage", codexUsageWidget],
  ["geminiUsage", geminiUsageWidget],
  ["geminiUsageAll", geminiUsageAllWidget],
  ["antigravityUsage", antigravityUsageWidget],
  ["antigravityUsageAll", antigravityUsageAllWidget],
  ["zaiUsage", zaiUsageWidget],
  ["sessionId", sessionIdWidget],
  ["sessionIdFull", sessionIdFullWidget],
  ["tokenBreakdown", tokenBreakdownWidget],
  ["performance", performanceWidget],
  ["forecast", forecastWidget],
  ["budget", budgetWidget],
  ["version", versionWidget],
  ["linesChanged", linesChangedWidget],
  ["outputStyle", outputStyleWidget],
  ["tokenSpeed", tokenSpeedWidget],
  ["tokenSpeedLast", tokenSpeedLastWidget],
  ["sessionName", sessionNameWidget],
  ["todayCost", todayCostWidget],
  ["lastPrompt", lastPromptWidget],
  ["vimMode", vimModeWidget],
  ["apiDuration", apiDurationWidget],
  ["peakHours", peakHoursWidget],
  ["tagStatus", tagStatusWidget],
  ["slashCommand", slashCommandWidget],
  ["agentMode", agentModeWidget],
  ["account", accountWidget]
]);
function getWidget(id) {
  return widgetRegistry.get(id);
}
function getLines(config) {
  const lines = config.displayMode === "custom" && config.lines ? config.lines : DISPLAY_PRESETS[config.displayMode] || DISPLAY_PRESETS.compact;
  const disabled = config.disabledWidgets;
  if (!disabled || disabled.length === 0) {
    return lines;
  }
  const disabledSet = new Set(disabled);
  return lines.map((line) => line.filter((id) => !disabledSet.has(id))).filter((line) => line.length > 0);
}
async function loadWidgetData(widgetId, ctx) {
  const widget = getWidget(widgetId);
  if (!widget) {
    return null;
  }
  try {
    const data = await widget.getData(ctx);
    return data ? { widget, data } : null;
  } catch (error) {
    debugLog("widget", `Widget '${widgetId}' failed`, error);
    return null;
  }
}
async function renderWidget(widgetId, ctx) {
  const loaded = await loadWidgetData(widgetId, ctx);
  return loaded ? renderLoadedWidget(widgetId, loaded, ctx) : null;
}
function renderLoadedWidget(widgetId, loaded, ctx) {
  try {
    const output = loaded.widget.render(loaded.data, ctx).replace(/\s*\n\s*/g, " ");
    return { id: widgetId, output };
  } catch (error) {
    debugLog("widget", `Widget '${widgetId}' failed`, error);
    return null;
  }
}
async function renderLine(widgetIds, ctx) {
  const results = await Promise.all(
    widgetIds.map((id) => renderWidget(id, ctx))
  );
  return results.filter((r) => r !== null && r.output.length > 0).map((r) => r.output);
}
async function formatOutput(ctx, space) {
  const lines = await Promise.all(getLines(ctx.config).map((widgetIds) => renderLine(widgetIds, ctx)));
  return layOutLines(lines, getSeparator(), space).join("\n");
}

// scripts/views/shared.ts
import { relative as relative2, isAbsolute, sep } from "path";
import { homedir as homedir3 } from "os";
function makeViewContext(ctx, transcript, now) {
  return { ctx, transcript, t: ctx.translations.paneViews, theme: getTheme(), now };
}
function isSessionIdle(v) {
  const last = v.transcript.lastEntryAt;
  return last !== void 0 && isQuiet(last, v.now);
}
function header(v, icon, title, ...extra) {
  const head = `${icon} ${v.theme.bold}${title}${RESET}`;
  return [head, ...extra.filter(Boolean)].join(colorize(" \xB7 ", v.theme.secondary));
}
function emptyView(v, icon, title, empty) {
  return [header(v, icon, title), colorize(`  ${empty}`, v.theme.secondary)];
}
function runningMarker(v, stale) {
  return stale ? colorize(`? ${v.t.stale}`, v.theme.warning) : colorize("\u25B6", v.theme.safe);
}
function dim(v, text) {
  return `${v.theme.dim}${text}${RESET}`;
}
function clock(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function modelLabel(model) {
  const { family, version } = parseModelName(model);
  return version ? `${family} ${version}` : family;
}
function displayPath(path6, base) {
  if (base && isAbsolute(path6)) {
    const rel = relative2(base, path6);
    if (rel && !rel.startsWith("..") && !isAbsolute(rel)) return rel;
  }
  const home = homedir3();
  return path6.startsWith(home + sep) ? `~${path6.slice(home.length)}` : path6;
}

// scripts/views/turns.ts
var MAX_TURN_LINES = 20;
var PROMPT_CHARS = 48;
function renderTurns(v) {
  const { transcript, t, theme, now } = v;
  const turns = transcript.turns;
  if (turns.length === 0) return emptyView(v, ICON.scroll, t.turns, t.emptyTurns);
  const recent = turns.slice(-MAX_TURN_LINES);
  const spark = colorize(sparkline(recent.map((x) => x.tokensIn + x.tokensOut)), theme.info);
  const lines = [header(v, ICON.scroll, t.turns, String(transcript.turnCount), spark)];
  const lastRunning = transcript.lastStopReason !== "end_turn" && !isSessionIdle(v);
  for (let i = recent.length - 1; i >= 0; i--) {
    const turn = recent[i];
    const isLast = i === recent.length - 1;
    const number = transcript.turnCount - (recent.length - 1 - i);
    const elapsed = formatElapsed((isLast && lastRunning ? now : turn.lastAt) - turn.at);
    const marker = isLast && lastRunning ? colorize("\u25B6", theme.accent) : " ";
    const prompt = colorize(truncate(turn.prompt, PROMPT_CHARS), isLast ? theme.accent : theme.model);
    const meta = [
      elapsed,
      `\u2191${formatTokens(turn.tokensIn)} \u2193${formatTokens(turn.tokensOut)}`,
      // turn.tools counts every call, agents included; show them in their own column only.
      turn.tools > turn.agents ? `${ICON.wrench}${turn.tools - turn.agents}` : "",
      turn.agents > 0 ? `${ICON.robot}${turn.agents}` : ""
    ].filter(Boolean).join("  ");
    lines.push(`${marker} ${colorize(`#${number} ${clock(turn.at)}`, theme.secondary)}  ${prompt}  ${colorize(meta, theme.secondary)}`);
  }
  return lines;
}

// scripts/views/agents.ts
var DESCRIPTION_CHARS = 32;
function renderAgents(v, agents) {
  const { t, theme, now } = v;
  if (agents.length === 0) return emptyView(v, ICON.robot, t.agents, t.emptyAgents);
  const running = agents.filter((a) => a.status === "running").length;
  const lines = [header(v, ICON.robot, t.agents, `${running} ${t.running}`, `${agents.length}`)];
  for (const a of agents) {
    const end = a.status === "running" ? now : a.lastAt ?? now;
    const elapsed = a.startedAt ? formatElapsed(end - a.startedAt) : "";
    const details = [
      a.model ? modelLabel(a.model) : "",
      a.description ? `"${truncate(a.description, DESCRIPTION_CHARS)}"` : "",
      elapsed,
      `${ICON.wrench}${a.tools}`
    ].filter(Boolean).join("  ");
    if (a.status === "done") {
      lines.push(dim(v, `\u2713 ${a.type}  ${details}`));
      continue;
    }
    if (a.status === "failed") {
      lines.push(`${colorize(`\u2717 ${a.endStatus ?? "failed"}`, theme.danger)} ${a.type}  ${colorize(details, theme.secondary)}`);
      continue;
    }
    const tool = a.runningTool ? `  ${colorize(a.runningTool, theme.info)}` : "";
    lines.push(`${runningMarker(v, a.status === "stale")} ${colorize(a.type, theme.model)}  ${colorize(details, theme.secondary)}${tool}`);
  }
  return lines;
}

// scripts/views/files.ts
var MAX_FILE_LINES = 30;
function collectFiles(main2, agents) {
  const rows = /* @__PURE__ */ new Map();
  const row = (path6) => {
    let r = rows.get(path6);
    if (!r) rows.set(path6, r = { path: path6, mainEdits: 0, agentEdits: 0, agentCount: 0, lastAt: 0 });
    return r;
  };
  for (const [path6, f] of main2) {
    const r = row(path6);
    r.mainEdits += f.edits;
    r.lastAt = Math.max(r.lastAt, f.lastAt);
  }
  for (const a of agents) {
    for (const [path6, f] of a.touchedFiles) {
      const r = row(path6);
      r.agentEdits += f.edits;
      r.agentCount++;
      r.lastAt = Math.max(r.lastAt, f.lastAt);
    }
  }
  return [...rows.values()].sort(
    (a, b) => b.mainEdits + b.agentEdits - (a.mainEdits + a.agentEdits) || b.lastAt - a.lastAt
  );
}
function renderFiles(v, agents) {
  const { t, theme, ctx } = v;
  const rows = collectFiles(v.transcript.touchedFiles, agents);
  if (rows.length === 0) return emptyView(v, ICON.pencil, t.files, t.emptyFiles);
  const base = ctx.stdin.workspace?.project_dir ?? ctx.stdin.workspace?.current_dir;
  const lines = [header(v, ICON.pencil, t.files, String(rows.length))];
  for (const r of rows.slice(0, MAX_FILE_LINES)) {
    const source = [
      r.mainEdits > 0 ? t.main : "",
      r.agentCount > 0 ? `${r.mainEdits > 0 ? "+" : ""}${r.agentCount} ${t.agentsSuffix}` : ""
    ].filter(Boolean).join(" ");
    const count = colorize(`\u270E${r.mainEdits + r.agentEdits}`.padEnd(4), theme.accent);
    lines.push(`${count} ${colorize(displayPath(r.path, base), theme.folder)}  ${colorize(source, theme.secondary)}`);
  }
  if (rows.length > MAX_FILE_LINES) lines.push(colorize(`  +${rows.length - MAX_FILE_LINES}`, theme.secondary));
  return lines;
}

// scripts/views/todos.ts
function renderTodos(v) {
  const { t, theme } = v;
  const items = extractTodoList(v.transcript);
  if (items.length === 0) {
    return [...emptyView(v, ICON.clipboard, t.todos, t.emptyTodos), dim(v, `  ${t.emptyTodosHint}`)];
  }
  const done = items.filter((i) => i.status === "completed").length;
  const lines = [header(v, ICON.clipboard, t.todos, `${done}/${items.length}`)];
  for (const item of items) {
    if (item.status === "completed") lines.push(dim(v, `\u2713 ${item.content}`));
    else if (item.status === "in_progress") lines.push(colorize(`\u25B6 ${item.content}`, theme.accent));
    else lines.push(`${colorize("\u25CB", theme.secondary)} ${item.content}`);
  }
  return lines;
}

// scripts/views/errors.ts
var MAX_ERROR_LINES = 15;
var MESSAGE_CHARS = 60;
var DENIED_RE = /denied|not allowed|blocked/i;
function renderErrors(v) {
  const { t, theme } = v;
  const errors = v.transcript.toolErrors;
  if (errors.length === 0) return emptyView(v, ICON.warning, t.errors, t.emptyErrors);
  const lines = [header(v, ICON.warning, t.errors, String(errors.length))];
  for (const e of errors.slice(-MAX_ERROR_LINES).reverse()) {
    const marker = DENIED_RE.test(e.message) ? ICON.noEntry : colorize("\u2717", theme.danger);
    const tool = toolLabel(e.tool, e.target);
    lines.push(
      `${marker} ${colorize(clock(e.at), theme.secondary)}  ${colorize(tool, theme.model)}  ${colorize(truncate(e.message, MESSAGE_CHARS), theme.secondary)}`
    );
  }
  return lines;
}

// scripts/views/background.ts
var DESCRIPTION_CHARS2 = 40;
var SUMMARY_CHARS = 48;
function renderBackground(v, stale) {
  const { t, theme, now } = v;
  const tasks = [...v.transcript.backgroundTasks].map(([id, task]) => ({ ...task, stale: stale.has(id) }));
  if (tasks.length === 0) return emptyView(v, ICON.hourglass, t.background, t.emptyBackground);
  tasks.sort((a, b) => Number(b.status === "running") - Number(a.status === "running") || b.startedAt - a.startedAt);
  const running = tasks.filter((x) => x.status === "running" && !x.stale).length;
  const lines = [header(v, ICON.hourglass, t.background, `${running} ${t.running}`, String(tasks.length))];
  for (const task of tasks) {
    const description = task.description ? `"${truncate(task.description, DESCRIPTION_CHARS2)}"` : "";
    const elapsed = formatElapsed((task.endedAt ?? now) - task.startedAt);
    if (task.status === "running") {
      const shown = task.stale ? "" : `  ${colorize(elapsed, theme.secondary)}`;
      lines.push(`${runningMarker(v, task.stale)} ${colorize(task.kind, theme.model)}  ${description}${shown}`);
      continue;
    }
    const summary = task.summary ? `  ${truncate(task.summary, SUMMARY_CHARS)}` : "";
    if (task.status === "completed") {
      lines.push(dim(v, `\u2713 ${task.kind}  ${description}  ${elapsed}${summary}`));
    } else {
      lines.push(`${colorize(`\u2717 ${task.status}`, theme.danger)} ${task.kind}  ${description}  ${colorize(elapsed + summary, theme.secondary)}`);
    }
  }
  return lines;
}

// scripts/views/index.ts
var MAX_FILE_AGENTS = 100;
async function renderPaneView(view, ctx, now = Date.now()) {
  const transcript = await getTranscript(ctx);
  if (!transcript) return colorize(ctx.translations.paneViews.noTranscript, getTheme().secondary);
  const v = makeViewContext(ctx, transcript, now);
  const transcriptPath = ctx.stdin.transcript_path;
  let lines;
  switch (view) {
    case "turns":
      lines = renderTurns(v);
      break;
    case "agents":
      lines = renderAgents(v, await listSubagents(transcriptPath, now, void 0, transcript.backgroundTasks));
      break;
    case "files":
      lines = renderFiles(v, await listSubagents(transcriptPath, now, MAX_FILE_AGENTS, transcript.backgroundTasks));
      break;
    case "todos":
      lines = renderTodos(v);
      break;
    case "errors":
      lines = renderErrors(v);
      break;
    case "bg":
      lines = renderBackground(v, await staleTaskIds(transcriptPath, transcript, now));
      break;
    default: {
      const unhandled = view;
      throw new Error(`unhandled pane view: ${String(unhandled)}`);
    }
  }
  return lines.join("\n");
}

// scripts/views/context-composition.ts
var PART_OF = {
  messages: "messages",
  system_prompt: "prompt",
  system_tools: "tools",
  mcp_tools: "mcp",
  mcp_instructions: "mcp",
  memory_files: "memory",
  skills: "skills",
  custom_agents: "agents"
};
var COLOR_OF = {
  messages: "cyan",
  prompt: "white",
  tools: "yellow",
  mcp: "magenta",
  memory: "green",
  skills: "blue",
  agents: "red",
  other: "gray"
};
function compositionRows(ctx, width) {
  const totals = /* @__PURE__ */ new Map();
  for (const { id = "", tokens } of ctx.stdin.context_window.breakdown ?? []) {
    const part = PART_OF[id] ?? "other";
    totals.set(part, (totals.get(part) ?? 0) + tokens);
  }
  const parts = [...totals].sort((a, b) => b[1] - a[1]);
  if (parts.length === 0) return [];
  const spare = width - (2 * parts.length - 1);
  const total = parts.reduce((sum, [, tokens]) => sum + tokens, 0);
  const shares = parts.map(([, tokens]) => Math.floor(tokens / total * spare));
  const leftOver = spare - shares.reduce((sum, n) => sum + n, 0);
  const theme = getTheme();
  const bar = parts.map(([part], i) => colorize("\u2588".repeat(1 + shares[i] + (i < leftOver ? 1 : 0)), theme[COLOR_OF[part]])).join(" ");
  const legend = parts.map(
    ([part, tokens]) => `${colorize("\u25A0", theme[COLOR_OF[part]])} ${ctx.translations.contextParts[part]} ${colorize(formatTokens(tokens), theme.secondary)}`
  );
  return [bar, ...layOutLines([legend], "  ", { columns: width, rows: Infinity })];
}

// scripts/views/overview.ts
var RULE_WIDTH = 48;
var LABEL_WIDTH = 8;
var GAUGE = { ...DEFAULT_PROGRESS_BAR_CONFIG, width: 20 };
var LIMIT_ROWS = [
  { id: "rateLimit5h", label: "5h" },
  { id: "rateLimit7d", label: "7d_all" },
  { id: "rateLimit7dSonnet", label: "7d_sonnet" },
  { id: "rateLimit7dFable", label: "7d_fable" },
  { id: "spendLimit", label: "spend" }
];
var OTHER_CLI_WIDGETS = ["codexUsage", "geminiUsage", "antigravityUsage", "zaiUsage"];
var COST_WIDGETS = ["cost", "todayCost", "forecast", "budget"];
var SESSION_LINES = [
  ["model", "sessionDuration", "promptCache"],
  ["projectInfo", "linesChanged"]
];
async function renderOverview(ctx) {
  const t = ctx.translations.overview;
  const sections = await Promise.all([
    section(t.usage, usageRows(ctx)),
    section(t.context, contextRows(ctx)),
    section(t.cost, joinedRows([COST_WIDGETS], ctx)),
    section(t.session, joinedRows(SESSION_LINES, ctx))
  ]);
  return sections.filter((s) => s.length > 0).map((s) => s.join("\n")).join("\n\n");
}
async function section(title, rows) {
  const body = await rows;
  if (body.length === 0) return [];
  const rule = "\u2500".repeat(Math.max(0, RULE_WIDTH - displayWidth(title) - 2));
  return [colorize(` ${title} ${rule}`, getTheme().secondary), ...body];
}
async function usageRows(ctx) {
  const [limits, others] = await Promise.all([
    Promise.all(LIMIT_ROWS.map((row) => widgetData(row.id, ctx))),
    Promise.all(OTHER_CLI_WIDGETS.map((id) => widgetText(id, ctx, true)))
  ]);
  if (limits[LIMIT_ROWS.findIndex((row) => row.id === "rateLimit5h")]?.isError) {
    return [colorize(`  ${ICON.warning} ${ctx.translations.overview.usageUnavailable}`, getTheme().warning)];
  }
  const rows = LIMIT_ROWS.flatMap((row, i) => {
    const data = limits[i];
    if (!data) return [];
    const reset = data.resetsAt ? `  ${formatTimeRemaining(data.resetsAt, ctx.translations)}` : "";
    return [`  ${padDisplay(ctx.translations.labels[row.label], LABEL_WIDTH)}${gauge(data.utilization)}${reset}`];
  });
  return [...rows, ...others.filter((s) => s !== null).map((s) => `  ${s}`)];
}
async function contextRows(ctx) {
  const [context, breakdown] = await Promise.all([
    widgetData("context", ctx),
    widgetText("tokenBreakdown", ctx)
  ]);
  const rows = [];
  if (context) {
    const usage = `${formatTokens(context.inputTokens)} / ${formatTokens(context.contextSize)}`;
    rows.push(`  ${gauge(context.percentage)}  ${colorize(usage, getTheme().secondary)}`);
    rows.push(...compositionRows(ctx, RULE_WIDTH - 2).map((row) => `  ${row}`));
  }
  if (breakdown) rows.push(`  ${breakdown}`);
  return rows;
}
async function joinedRows(groups, ctx) {
  const rendered = await Promise.all(groups.map((ids) => Promise.all(ids.map((id) => widgetText(id, ctx)))));
  const dot = colorize(" \xB7 ", getTheme().secondary);
  return rendered.map((texts) => texts.filter((s) => s !== null).join(dot)).filter((row) => row.length > 0).map((row) => `  ${row}`);
}
function gauge(percent) {
  const pct = `${Math.round(percent)}%`.padStart(5);
  return `${renderProgressBar(percent, GAUGE)}${colorize(pct, getColorForPercent(percent))}`;
}
var isDisabled = (id, ctx) => ctx.config.disabledWidgets?.includes(id) ?? false;
async function widgetData(id, ctx) {
  if (isDisabled(id, ctx)) return null;
  return (await loadWidgetData(id, ctx))?.data ?? null;
}
async function widgetText(id, ctx, hideErrors = false) {
  if (isDisabled(id, ctx)) return null;
  const loaded = await loadWidgetData(id, ctx);
  if (!loaded || hideErrors && loaded.data.isError) return null;
  return renderLoadedWidget(id, loaded, ctx)?.output || null;
}
function padDisplay(text, width) {
  return text + " ".repeat(Math.max(1, width - displayWidth(text)));
}

// scripts/utils/band-marker.ts
import { mkdir as mkdir4, writeFile as writeFile4, unlink as unlink3, stat as stat14 } from "fs/promises";
import path5 from "path";
var BAND_MARKER_TTL_MS = 18e4;
var SAFE_SESSION_ID = /^[A-Za-z0-9-]{1,128}$/;
function bandMarkerPath(sessionId, dir = FILE_CACHE_DIR) {
  if (!SAFE_SESSION_ID.test(sessionId)) return null;
  return path5.join(dir, `band-${sessionId}`);
}
async function markBand(sessionId, dir = FILE_CACHE_DIR) {
  const file = bandMarkerPath(sessionId, dir);
  if (!file) return;
  await mkdir4(dir, { recursive: true });
  await writeFile4(file, String(Date.now()));
}
async function clearBand(sessionId, dir = FILE_CACHE_DIR) {
  const file = bandMarkerPath(sessionId, dir);
  if (!file) return;
  try {
    await unlink3(file);
  } catch (err) {
    if (!isErrnoException(err, "ENOENT")) throw err;
  }
}
async function isBandActive(sessionId, now = Date.now(), dir = FILE_CACHE_DIR) {
  const file = bandMarkerPath(sessionId, dir);
  if (!file) return false;
  try {
    const { mtimeMs } = await stat14(file);
    return now - mtimeMs < BAND_MARKER_TTL_MS;
  } catch (err) {
    if (!isErrnoException(err, "ENOENT")) debugLog("band-marker", "stat failed", err);
    return false;
  }
}

// scripts/statusline.ts
var CONFIG_PATH = join9(homedir4(), ".claude", "claude-dashboard.local.json");
var configCache = null;
async function readStdin() {
  try {
    const chunks = [];
    for await (const chunk of process.stdin) {
      chunks.push(Buffer.from(chunk));
    }
    const content = Buffer.concat(chunks).toString("utf-8");
    return JSON.parse(content);
  } catch {
    return null;
  }
}
async function loadConfig() {
  try {
    const fileStat = await stat15(CONFIG_PATH);
    const mtime = fileStat.mtimeMs;
    if (configCache?.mtime === mtime) {
      return configCache.config;
    }
    const content = await readFile14(CONFIG_PATH, "utf-8");
    const userConfig = JSON.parse(content);
    const config = {
      ...DEFAULT_CONFIG,
      ...userConfig
    };
    if (config.preset) {
      const lines = parsePreset(config.preset);
      if (lines.length > 0) {
        config.displayMode = "custom";
        config.lines = lines;
      }
    }
    configCache = { config, mtime };
    return config;
  } catch {
    return DEFAULT_CONFIG;
  }
}
function convertStdinLimit(window) {
  return {
    utilization: window.used_percentage,
    resets_at: new Date(window.resets_at * 1e3).toISOString()
  };
}
function parseStdinRateLimits(stdin) {
  const rl = stdin.rate_limits;
  if (!rl) return null;
  return {
    five_hour: rl.five_hour ? convertStdinLimit(rl.five_hour) : null,
    seven_day: rl.seven_day ? convertStdinLimit(rl.seven_day) : null,
    seven_day_sonnet: null,
    // Not available in stdin
    seven_day_fable: null
    // Not available in stdin
  };
}
async function main() {
  let config = await loadConfig();
  setTheme(config.theme);
  setSeparatorStyle(config.separator);
  const translations = getTranslations(config);
  const stdin = await readStdin();
  if (!stdin) {
    console.log(colorize(ICON.warning, COLORS.yellow));
    return;
  }
  const renderMode = resolveRenderMode(process.env);
  if (renderMode.printSettings) {
    console.log(JSON.stringify({ bandDefault: config.modBandDefault === true }));
    return;
  }
  if (renderMode.clearSession) {
    await clearBand(renderMode.clearSession);
    return;
  }
  if (renderMode.markSession) {
    await markBand(renderMode.markSession);
  } else if (!renderMode.fromMod && stdin.session_id && await isBandActive(stdin.session_id)) {
    console.log("");
    await recordCostAndGetDaily(stdin);
    return;
  }
  const isWidget = (id) => getWidget(id) !== void 0;
  const paneOverview = renderMode.surface === "pane" && isPaneOverview(config, isWidget);
  if (renderMode.surface) {
    config = { ...config, ...resolveModLayout(config, renderMode.surface, isWidget) };
  }
  if (renderMode.fromMod) {
    config = {
      ...config,
      disabledWidgets: [...config.disabledWidgets ?? [], ...MOD_UNAVAILABLE_WIDGETS]
    };
  }
  if (renderMode.paneView) {
    console.log(await renderPaneView(renderMode.paneView, { stdin, config, translations, rateLimits: null }));
    return;
  }
  const stdinLimits = parseStdinRateLimits(stdin);
  let rateLimits;
  if (hasNoSubscriptionQuota(stdin)) {
    rateLimits = stdinLimits;
  } else if (!stdinLimits) {
    rateLimits = await fetchUsageLimits(config.cache.ttlSeconds);
  } else if (hasScopedWeeklyLimits(config.plan)) {
    const apiLimits = await fetchUsageLimits(config.cache.ttlSeconds);
    rateLimits = {
      ...stdinLimits,
      seven_day_sonnet: apiLimits?.seven_day_sonnet ?? null,
      seven_day_fable: apiLimits?.seven_day_fable ?? null
    };
  } else {
    rateLimits = stdinLimits;
  }
  const ctx = {
    stdin,
    config,
    translations,
    rateLimits
  };
  const space = renderMode.fromMod || config.wrap === false ? void 0 : await statusLineSpace();
  const output = paneOverview ? await renderOverview(ctx) : await formatOutput(ctx, space);
  console.log(output);
}
main().catch(() => {
  console.log(colorize(ICON.warning, COLORS.yellow));
});

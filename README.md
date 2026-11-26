# dsh-token-cost

> **English** — A DeepSeek Harness local plugin that shows the **monetary cost** of the tokens spent on inference, right next to the built-in token-usage pill. Real-time, per-model breakdown, and a live session total.
>
> **中文** — 一个 DeepSeek Harness 本地插件：在「Token 用量」条目旁边实时显示本次推理所花费 Token 对应的**金额**，支持按模型分别统计与总会话总金额。

---

## ⚡ Quick install / 快速安装

Pick one. The first is an **agent-ready one-liner** (run it inside a DeepSeek Harness session, or have any agent run it for you).

任选其一。第一种是**给 AI agent 用的一键安装命令**（在 DeepSeek Harness 会话中执行，或让任意 agent 代你执行）。

```text
# (A) Inside a DSH session — the plugin_manager tool / 在 DSH 会话内
plugin_manager install_bundle(git+https://github.com/qdqzy/dsh-token-cost)

# (B) CLI / 命令行
dsh plugin --profile desktop add git+https://github.com/qdqzy/dsh-token-cost
```

If you don't know your profile name, list profiles under `~/.dsh/profiles/` (each subdirectory is a profile name; the common ones are `desktop` and `web`). After install, HMR applies the change immediately; otherwise restart the session.
不知道 profile 名称时，列出 `~/.dsh/profiles/` 下的子目录（每个子目录名就是一个 profile 名，常见的是 `desktop` 和 `web`）。启用 HMR 时安装立即生效，否则重启会话。

---

## What it does / 功能

- Adds a **`≈ $0.0012`** pill in the composer stat bar, immediately after the built-in **`用量 N tok`** (token usage) pill.
- Clicking the pill opens a panel listing **per model** (`provider/model`) the input/output tokens and their cost, plus the **session total**.
- **Real-time**: the figure updates as each assistant message settles (driven by DSH's session-projection push channel — no page reload).
- Models without a configured price are shown as **未定价 / unpriced** and are excluded from the total, with a note in the panel.

- 在输入框上方的统计栏里，紧挨着内置的「用量 N tok」条目，新增一个 **`≈ $0.0012`** 金额条目。
- 点击条目弹出面板，按**模型**（`提供方/模型`）列出输入/输出 Token 数及对应费用，并给出**会话总金额**。
- **实时刷新**：每个 assistant 消息结算后自动更新（走 DSH 会话投影推送通道，无需刷新页面）。
- 未配置价格的模型显示为「未定价 / unpriced」，不计入总额，并在面板底部给出提示。

## How it works / 工作原理

This is a standard DSH **bundle** with a host face and a client face:

- **Host** `lib/index.js` registers a `tokenCost` session projection. It folds each `assistant/message` event's usage (`inputTokens` / `outputTokens` / `cacheReadTokens` / `cacheWriteTokens`) and route (`message.source.provider` / `model`) against a price table, accumulating cost per model plus a session total. The view is served to the browser through the session-projection seam.
- **Client** `lib/client.js` registers a slot into `conversation.composer.dock` (`id: "cost"`, `order: 2`, right after the `usage` entry) and reads `useProjection("tokenCost")` to render the pill and the breakdown dialog.

这是一个标准的 DSH **bundle**，包含宿主侧与客户端两侧：

- **宿主侧** `lib/index.js` 注册 `tokenCost` 会话投影：折叠每个 `assistant/message` 事件的用量（`inputTokens` / `outputTokens` / `cacheReadTokens` / `cacheWriteTokens`）与路由（`message.source.provider` / `model`），按价格表折算金额并按模型累计，视图经会话投影通道推送到浏览器。
- **客户端** `lib/client.js` 注册到 `conversation.composer.dock` 槽位（`id: "cost"`，`order: 2`，紧跟在 `usage` 之后），用 `useProjection("tokenCost")` 渲染条目与明细面板。

## Billing / 计费口径

DeepSeek bills (USD per 1M tokens, peak rates):

| Model | Input (cache miss) | Input (cache hit) | Output |
| --- | --- | --- | --- |
| `deepseek-flash` | $0.30 | $0.006 | $1.20 |
| `deepseek-v4-pro` | $1.32 | $0.044 | $3.96 |

Formula:
```
cost = (uncached input + cache write) × input price
     + cache read × cache-hit price
     + output × output price
```

Peak hours are 01:00–04:00 and 06:00–10:00 UTC, Mon–Fri (excl. Chinese public holidays); all other hours bill at half. This plugin defaults to **peak** (a conservative estimate).

DeepSeek 计费（美元 / 1M tokens，峰时价）：

| 模型 | 输入（未命中缓存） | 输入（缓存命中） | 输出 |
| --- | --- | --- | --- |
| `deepseek-flash` | $0.30 | $0.006 | $1.20 |
| `deepseek-v4-pro` | $1.32 | $0.044 | $3.96 |

公式：
```
费用 = (未缓存输入 + 缓存写入) × 输入价
     + 缓存读取 × 缓存命中价
     + 输出 × 输出价
```

峰时为周一至周五 01:00–04:00 与 06:00–10:00 UTC（不含中国法定节假日），其余时段半价。本插件默认按**峰时**估算（偏保守）。

## Configuration / 配置

Prices are configurable through the entry's `config` in the profile's `cordis.patch.yml`:

价格可通过 profile 的 `cordis.patch.yml` 中该条目的 `config` 覆盖：

```yaml
- id: token-cost
  name: 'dsh-token-cost'
  config:
    currency: USD            # optional / 可选；CNY shows ¥ (symbol only, no FX conversion)
    providers:
      deepseek-official:     # or deepseek-account / deepseek
        deepseek-flash:   { input: 0.30, cacheHit: 0.006, output: 1.20 }
        deepseek-v4-pro:  { input: 1.32, cacheHit: 0.044, output: 3.96 }
      # add any other provider/model, e.g.:
      openai:
        gpt-5: { input: 1.25, cacheHit: 0.125, output: 10.0 }
```

Prices are USD per 1M tokens. Unknown models fall back to a same-model lookup across providers; still-unmatched models render as unpriced. `currency` only changes the symbol shown (no currency conversion is performed).
价格为美元 / 1M tokens。未知模型会先按「模型名跨 provider」回退匹配；仍匹配不到则显示未定价。`currency` 只改变显示的货币符号（不做汇率换算）。

## Project layout / 项目结构

```
.
├── package.json        # bundle + dsh.client declaration, zod dependency
├── cordis.patch.yml    # inserts the token-cost entry
├── lib/
│   ├── index.js        # host face: tokenCost session projection + price table
│   └── client.js       # client face: CostPill (conversation.composer.dock slot)
└── README.md
```

## Prerequisites / 依赖

- DeepSeek Harness (any host that supports the `dsh` plugin/`plugin_manager`).
- For CLI install: `pnpm` on `PATH` (the harness's own package manager takes precedence when present).
- DeepSeek Harness（支持 `dsh` 插件 / `plugin_manager` 的任意 host）。
- CLI 安装需 `PATH` 中有 `pnpm`（存在时以 harness 自带的包管理器优先）。

## License / 许可证

[MIT](./LICENSE)

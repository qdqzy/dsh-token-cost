# dsh-token-cost

> A DeepSeek Harness local plugin that shows the **monetary cost** of the tokens spent on inference, right next to the built-in token-usage pill — real-time, with a per-model breakdown and a live session total.

🇨🇳 [中文文档](./README.zh.md)

![effect](./assets/screenshot.svg)

## ⚡ Quick install

Pick one. The first is an **agent-ready one-liner** (run it inside a DeepSeek Harness session, or have any agent run it for you).

```text
# (A) Inside a DSH session — the plugin_manager tool
plugin_manager install_bundle(git+https://github.com/qdqzy/dsh-token-cost)

# (B) CLI
dsh plugin --profile desktop add git+https://github.com/qdqzy/dsh-token-cost
```

If you don't know your profile name, list subdirectories under `~/.dsh/profiles/` (each is a profile name; the common ones are `desktop` and `web`). With HMR enabled the change applies immediately; otherwise restart the session.

## What it does

- Adds a **`≈ $0.0012`** pill in the composer stat bar, immediately after the built-in **`用量 N tok`** (token usage) pill.
- Clicking the pill opens a panel listing, **per model** (`provider/model`), the input/output tokens and their cost, plus the **session total**.
- **Real-time**: the figure updates as each assistant message settles (driven by DSH's session-projection push channel — no page reload).
- Models without a configured price are shown as **unpriced** and excluded from the total, with a note in the panel.

## How it works

A standard DSH **bundle** with a host face and a client face:

- **Host** `lib/index.js` registers a `tokenCost` session projection. It folds each `assistant/message` event's usage (`inputTokens` / `outputTokens` / `cacheReadTokens` / `cacheWriteTokens`) and route (`message.source.provider` / `model`) against a price table, accumulating cost per model plus a session total. The view is pushed to the browser through the session-projection seam.
- **Client** `lib/client.js` registers a slot into `conversation.composer.dock` (`id: "cost"`, `order: 2`, right after the `usage` entry) and reads `useProjection("tokenCost")` to render the pill and the breakdown dialog.

## Billing

DeepSeek bills (USD per 1M tokens, peak rates):

| Model | Input (cache miss) | Input (cache hit) | Output |
| --- | --- | --- | --- |
| `deepseek-flash` | $0.30 | $0.006 | $1.20 |
| `deepseek-v4-pro` | $1.32 | $0.044 | $3.96 |

```
cost = (uncached input + cache write) × input price
     + cache read × cache-hit price
     + output × output price
```

Peak hours are 01:00–04:00 and 06:00–10:00 UTC, Mon–Fri (excl. Chinese public holidays); all other hours bill at half. This plugin defaults to **peak** (a conservative estimate).

## Configuration

Prices are configurable through the entry's `config` in the profile's `cordis.patch.yml`:

```yaml
- id: token-cost
  name: 'dsh-token-cost'
  config:
    currency: USD            # optional; CNY shows ¥ (symbol only, no FX conversion)
    providers:
      deepseek-official:     # or deepseek-account / deepseek
        deepseek-flash:   { input: 0.30, cacheHit: 0.006, output: 1.20 }
        deepseek-v4-pro:  { input: 1.32, cacheHit: 0.044, output: 3.96 }
      # add any other provider/model, e.g.:
      openai:
        gpt-5: { input: 1.25, cacheHit: 0.125, output: 10.0 }
```

Prices are USD per 1M tokens. Unknown models fall back to a same-model lookup across providers; still-unmatched models render as unpriced. `currency` only changes the displayed symbol (no currency conversion).

## Project layout

```
.
├── package.json        # bundle + dsh.client declaration, zod dependency
├── cordis.patch.yml    # inserts the token-cost entry
├── lib/
│   ├── index.js        # host face: tokenCost session projection + price table
│   └── client.js       # client face: CostPill (conversation.composer.dock slot)
├── assets/
│   └── screenshot.svg  # effect mockup
└── README.md
```

## Prerequisites

- DeepSeek Harness (any host that supports the `dsh` plugin / `plugin_manager`).
- For CLI install: `pnpm` on `PATH` (the harness's own package manager takes precedence when present).

## License

[MIT](./LICENSE)

# dsh-token-cost

> 一个 DeepSeek Harness 本地插件：在「Token 用量」条目旁边实时显示本次推理所花费 Token 对应的**金额**，支持按模型分别统计与会话总金额。

🇺🇸 [English](./README.md)

![效果图](./assets/screenshot.svg)

## ⚡ 快速安装

任选其一。第一种是**给 AI agent 用的一键安装命令**（在 DeepSeek Harness 会话中执行，或让任意 agent 代你执行）。

```text
# (A) 在 DSH 会话内 — plugin_manager 工具
plugin_manager install_bundle(git+https://github.com/qdqzy/dsh-token-cost)

# (B) 命令行
dsh plugin --profile desktop add git+https://github.com/qdqzy/dsh-token-cost
```

不知道 profile 名称时，列出 `~/.dsh/profiles/` 下的子目录（每个子目录名就是一个 profile 名，常见的是 `desktop` 和 `web`）。启用 HMR 时安装立即生效，否则重启会话。

## 功能

- 在输入框上方的统计栏里，紧挨着内置的「用量 N tok」条目，新增一个 **`≈ $0.0012`** 金额条目。
- 点击条目弹出面板，按**模型**（`提供方/模型`）列出输入/输出 Token 数及对应费用，并给出**会话总金额**。
- **实时刷新**：每个 assistant 消息结算后自动更新（走 DSH 会话投影推送通道，无需刷新页面）。
- 未配置价格的模型显示为「未定价 / unpriced」，不计入总额，并在面板底部给出提示。

## 工作原理

这是一个标准的 DSH **bundle**，包含宿主侧与客户端两侧：

- **宿主侧** `lib/index.js` 注册 `tokenCost` 会话投影：折叠每个 `assistant/message` 事件的用量（`inputTokens` / `outputTokens` / `cacheReadTokens` / `cacheWriteTokens`）与路由（`message.source.provider` / `model`），按价格表折算金额并按模型累计，视图经会话投影通道推送到浏览器。
- **客户端** `lib/client.js` 注册到 `conversation.composer.dock` 槽位（`id: "cost"`，`order: 2`，紧跟在 `usage` 之后），用 `useProjection("tokenCost")` 渲染条目与明细面板。

## 计费口径

DeepSeek 计费（美元 / 1M tokens，峰时价）：

| 模型 | 输入（未命中缓存） | 输入（缓存命中） | 输出 |
| --- | --- | --- | --- |
| `deepseek-flash` | $0.30 | $0.006 | $1.20 |
| `deepseek-v4-pro` | $1.32 | $0.044 | $3.96 |

```
费用 = (未缓存输入 + 缓存写入) × 输入价
     + 缓存读取 × 缓存命中价
     + 输出 × 输出价
```

峰时为周一至周五 01:00–04:00 与 06:00–10:00 UTC（不含中国法定节假日），其余时段半价。本插件默认按**峰时**估算（偏保守）。

## 配置

价格可通过 profile 的 `cordis.patch.yml` 中该条目的 `config` 覆盖：

```yaml
- id: token-cost
  name: 'dsh-token-cost'
  config:
    currency: USD            # 可选；CNY 显示 ¥（仅改符号，不换算汇率）
    providers:
      deepseek-official:     # 或 deepseek-account / deepseek
        deepseek-flash:   { input: 0.30, cacheHit: 0.006, output: 1.20 }
        deepseek-v4-pro:  { input: 1.32, cacheHit: 0.044, output: 3.96 }
      # 自定义其它 provider / model，例如：
      openai:
        gpt-5: { input: 1.25, cacheHit: 0.125, output: 10.0 }
```

价格为美元 / 1M tokens。未知模型会先按「模型名跨 provider」回退匹配；仍匹配不到则显示未定价。`currency` 只改变显示的货币符号（不做汇率换算）。

## 项目结构

```
.
├── package.json        # bundle + dsh.client 声明，zod 依赖
├── cordis.patch.yml    # 插入 token-cost 条目
├── lib/
│   ├── index.js        # 宿主侧：tokenCost 会话投影 + 价格表
│   └── client.js       # 客户端：CostPill（conversation.composer.dock 槽位）
├── assets/
│   └── screenshot.svg  # 效果示意图
└── README.md
```

## 依赖

- DeepSeek Harness（支持 `dsh` 插件 / `plugin_manager` 的任意 host）。
- CLI 安装需 `PATH` 中有 `pnpm`（存在时以 harness 自带的包管理器优先）。

## 许可证

[MIT](./LICENSE)

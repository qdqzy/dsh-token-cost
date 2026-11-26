// dsh-token-cost — host face.
//
// Registers a `tokenCost` session projection that folds settled Assistant
// usage (input/output/cache buckets) against a per-model price table and
// publishes a per-model cost breakdown plus a session total. The value flows
// to the browser through the session-projection seam, so the client pill
// refreshes automatically as each turn settles.

import { z } from "zod";

export const name = "token-cost";
export const inject = ["sessionProjections"];

const PER_MILLION = 1_000_000;

// Default price table, USD per 1M tokens (DeepSeek peak rates).
// Off-peak is half these figures; override via plugin `config.providers`.
const DEFAULT_PRICING = {
  currency: "USD",
  providers: {
    // API-key provider ("deepseek-official") and account-platform provider
    // ("deepseek-account"); "deepseek" is kept as an alias. Any other provider
    // id resolves via the model-across-providers fallback below.
    "deepseek-official": {
      "deepseek-flash": { input: 0.30, cacheHit: 0.006, output: 1.20 },
      "deepseek-v4-pro": { input: 1.32, cacheHit: 0.044, output: 3.96 }
    },
    "deepseek-account": {
      "deepseek-flash": { input: 0.30, cacheHit: 0.006, output: 1.20 },
      "deepseek-v4-pro": { input: 1.32, cacheHit: 0.044, output: 3.96 }
    },
    deepseek: {
      "deepseek-flash": { input: 0.30, cacheHit: 0.006, output: 1.20 },
      "deepseek-v4-pro": { input: 1.32, cacheHit: 0.044, output: 3.96 }
    }
  }
};

/** Coerce an arbitrary field to a non-negative integer (token counts). */
function intVal(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0;
}

function resolvePricing(config) {
  const currency =
    typeof config?.currency === "string" && config.currency.length > 0
      ? config.currency
      : DEFAULT_PRICING.currency;
  const providers = {};
  for (const provider of Object.keys(DEFAULT_PRICING.providers)) {
    providers[provider] = { ...DEFAULT_PRICING.providers[provider] };
  }
  const overrides = config?.providers;
  if (overrides && typeof overrides === "object") {
    for (const provider of Object.keys(overrides)) {
      const models = overrides[provider];
      if (!models || typeof models !== "object") continue;
      providers[provider] ??= {};
      for (const model of Object.keys(models)) {
        const price = models[model];
        if (!price || typeof price !== "object") continue;
        const base = providers[provider][model] ?? {
          input: 0,
          cacheHit: 0,
          output: 0
        };
        providers[provider][model] = {
          input: typeof price.input === "number" ? price.input : base.input,
          cacheHit:
            typeof price.cacheHit === "number" ? price.cacheHit : base.cacheHit,
          output: typeof price.output === "number" ? price.output : base.output
        };
      }
    }
  }
  return { currency, providers };
}

/** Find a price for a route: exact provider/model, then model across providers. */
function priceFor(providers, provider, model) {
  const exact = providers[provider]?.[model];
  if (exact) return exact;
  for (const prov of Object.keys(providers)) {
    const candidate = providers[prov]?.[model];
    if (candidate) return candidate;
  }
  return null;
}

function bucketFor(providers, provider, model, usage) {
  const price = priceFor(providers, provider, model);
  const inputTokens = intVal(usage.inputTokens);
  const outputTokens = intVal(usage.outputTokens);
  const cacheReadTokens = intVal(usage.cacheReadTokens);
  const cacheWriteTokens = intVal(usage.cacheWriteTokens);
  const priced = price !== null;
  // DeepSeek bills cache-miss input (fresh + cache writes) at the input rate,
  // cache-read (hit) at the cache-hit rate, and output at the output rate.
  let cost = 0;
  if (priced) {
    cost =
      ((inputTokens + cacheWriteTokens) * price.input +
        cacheReadTokens * price.cacheHit +
        outputTokens * price.output) /
      PER_MILLION;
  }
  return {
    key: `${provider || "unknown"}\u0000${model || "unknown"}`,
    provider: provider || "unknown",
    model: model || "unknown",
    cost,
    priced,
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens
  };
}

const bucketSchema = z
  .object({
    key: z.string(),
    provider: z.string(),
    model: z.string(),
    cost: z.number(),
    priced: z.boolean(),
    inputTokens: z.number().int().nonnegative(),
    outputTokens: z.number().int().nonnegative(),
    cacheReadTokens: z.number().int().nonnegative(),
    cacheWriteTokens: z.number().int().nonnegative()
  })
  .strict();

const stateSchema = z
  .object({
    totalCost: z.number(),
    totalPriced: z.boolean(),
    byModel: z.array(bucketSchema)
  })
  .strict();

const viewBucketSchema = z
  .object({
    provider: z.string(),
    model: z.string(),
    cost: z.number(),
    priced: z.boolean(),
    inputTokens: z.number().int().nonnegative(),
    outputTokens: z.number().int().nonnegative(),
    cacheReadTokens: z.number().int().nonnegative(),
    cacheWriteTokens: z.number().int().nonnegative()
  })
  .strict();

const viewSchema = z
  .object({
    currency: z.string(),
    totalCost: z.number(),
    totalPriced: z.boolean(),
    byModel: z.array(viewBucketSchema)
  })
  .strict();

/** Round to 6 decimals to drop floating-point noise before publishing. */
function round6(value) {
  return Math.round(value * 1e6) / 1e6;
}

export function apply(ctx, config = {}) {
  const pricing = resolvePricing(config);

  const definition = {
    key: "tokenCost",
    stateVersion: 1,
    stateSchema,
    init: () => ({ totalCost: 0, totalPriced: true, byModel: [] }),
    apply: (state, event) => {
      // Settled messages carry the authoritative usage and route; attempts and
      // live chunks are ignored so each attempt is counted exactly once.
      if (event.type !== "assistant/message") return state;
      const usage = event.data?.usage;
      if (usage === undefined || usage === null || typeof usage !== "object") {
        return state;
      }
      const source = event.data?.message?.source;
      const provider = typeof source?.provider === "string" ? source.provider : "";
      const model = typeof source?.model === "string" ? source.model : "";
      const bucket = bucketFor(pricing.providers, provider, model, usage);

      const index = state.byModel.findIndex((entry) => entry.key === bucket.key);
      let byModel;
      if (index === -1) {
        byModel = [...state.byModel, bucket];
      } else {
        byModel = state.byModel.map((entry, i) => {
          if (i !== index) return entry;
          return {
            ...entry,
            cost: entry.cost + bucket.cost,
            priced: entry.priced && bucket.priced,
            inputTokens: entry.inputTokens + bucket.inputTokens,
            outputTokens: entry.outputTokens + bucket.outputTokens,
            cacheReadTokens: entry.cacheReadTokens + bucket.cacheReadTokens,
            cacheWriteTokens: entry.cacheWriteTokens + bucket.cacheWriteTokens
          };
        });
      }

      const totalCost = round6(byModel.reduce((sum, entry) => sum + entry.cost, 0));
      const totalPriced = byModel.every((entry) => entry.priced);
      return { totalCost, totalPriced, byModel };
    },
    wire: {
      viewSchema,
      view: (state) => ({
        currency: pricing.currency,
        totalCost: state.totalCost,
        totalPriced: state.totalPriced,
        byModel: state.byModel
          .map((entry) => ({
            provider: entry.provider,
            model: entry.model,
            cost: round6(entry.cost),
            priced: entry.priced,
            inputTokens: entry.inputTokens,
            outputTokens: entry.outputTokens,
            cacheReadTokens: entry.cacheReadTokens,
            cacheWriteTokens: entry.cacheWriteTokens
          }))
          .sort((a, b) => b.cost - a.cost)
      })
    }
  };

  return ctx.sessionProjections.register(definition);
}

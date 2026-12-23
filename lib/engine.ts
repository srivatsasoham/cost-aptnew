import { z } from "zod";

const money = z.number().finite().nonnegative();
const percent = z.number().min(0).max(100);
export const priceSchema = z.object({ input: money, output: money, cacheRead: money, batchDiscount: percent });
export const workloadSchema = z.object({
  requests: money, inputTokens: money, outputTokens: money,
  cachedPercent: percent, deferrablePercent: percent,
  current: priceSchema, alternative: priceSchema,
});
export type Price = z.infer<typeof priceSchema>;
export type Workload = z.infer<typeof workloadSchema>;

/** Prices are USD per million tokens. */
function monthly(w: Workload, p: Price, cached: number) {
  const input = w.requests * w.inputTokens / 1e6;
  const output = w.requests * w.outputTokens / 1e6;
  return input * (1 - cached) * p.input + input * cached * Math.min(p.cacheRead, p.input) + output * p.output;
}

/** Levers apply in order, each to what the previous one left, so nothing counts twice. */
export function optimise(raw: Workload) {
  const w = workloadSchema.parse(raw);
  const currentCost = monthly(w, w.current, 0);
  const switched = monthly(w, w.alternative, 0) < currentCost;
  const price = switched ? w.alternative : w.current;
  const afterModel = monthly(w, price, 0);
  const afterCache = monthly(w, price, w.cachedPercent / 100);
  const optimisedCost = afterCache * (1 - (w.deferrablePercent / 100) * (price.batchDiscount / 100));
  return {
    currentCost, optimisedCost, switched,
    modelSaving: currentCost - afterModel,
    cacheSaving: afterModel - afterCache,
    batchSaving: afterCache - optimisedCost,
    committedExtra: optimisedCost * 0.2,
  };
}

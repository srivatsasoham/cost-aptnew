import { describe, expect, it } from "vitest";
import { optimise, type Workload } from "../lib/engine";

// Made-up round prices: fixtures, not provider pricing.
const w: Workload = {
  requests: 1_000_000, inputTokens: 1000, outputTokens: 500, cachedPercent: 0, deferrablePercent: 0,
  current: { input: 10, output: 20, cacheRead: 1, batchDiscount: 50 },
  alternative: { input: 2, output: 4, cacheRead: 0.5, batchDiscount: 50 },
};
const same = { ...w, alternative: w.current };

describe("cost engine", () => {
  it("prices input and output separately", () => expect(optimise(w).currentCost).toBe(20_000));
  it("counts model switch savings", () => expect(optimise(w).modelSaving).toBe(16_000));
  it("never switches to a dearer model", () =>
    expect(optimise({ ...w, current: w.alternative, alternative: w.current }).modelSaving).toBe(0));
  it("discounts cached input only", () => expect(optimise({ ...same, cachedPercent: 50 }).cacheSaving).toBe(4500));
  it("discounts deferrable traffic", () => expect(optimise({ ...same, deferrablePercent: 50 }).batchSaving).toBe(5000));
  it("does not double count", () => {
    const r = optimise({ ...w, cachedPercent: 50, deferrablePercent: 50 });
    expect(r.modelSaving + r.cacheSaving + r.batchSaving).toBeCloseTo(r.currentCost - r.optimisedCost);
  });
  it("rejects invalid input", () => expect(() => optimise({ ...w, cachedPercent: 101 })).toThrow());
});

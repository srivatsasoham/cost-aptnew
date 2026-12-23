"use client";
import { useEffect, useState } from "react";
import { optimise, workloadSchema, type Workload } from "../lib/engine";

const zero = { input: 0, output: 0, cacheRead: 0, batchDiscount: 0 };
const blank: Workload = { requests: 0, inputTokens: 0, outputTokens: 0, cachedPercent: 0, deferrablePercent: 0, current: zero, alternative: zero };
const usage = [["requests", "Requests per month"], ["inputTokens", "Input tokens per request"], ["outputTokens", "Output tokens per request"], ["cachedPercent", "Repeated input prefix (%)"], ["deferrablePercent", "Can wait 24 hours (%)"]] as const;
const prices = [["input", "Input, $ per million"], ["output", "Output, $ per million"], ["cacheRead", "Cache read, $ per million"], ["batchDiscount", "Batch discount (%)"]] as const;
const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const KEY = "cost-apt:v1";

function Field({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return <label>{label}<input type="number" min="0" inputMode="decimal" value={value || ""} placeholder="0" onChange={e => onChange(Number(e.target.value))} /></label>;
}

export default function Page() {
  const [lines, setLines] = useState<Workload[]>([blank]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = workloadSchema.array().min(1).safeParse(JSON.parse(localStorage.getItem(KEY) ?? "null"));
      if (saved.success) setLines(saved.data);
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch {} }, [lines, loaded]);

  const update = (i: number, patch: Partial<Workload>) => setLines(lines.map((l, n) => n === i ? { ...l, ...patch } : l));
  const valid = lines.every(l => workloadSchema.safeParse(l).success);
  const results = valid ? lines.map(optimise) : [];
  const sum = (k: "currentCost" | "optimisedCost" | "modelSaving" | "cacheSaving" | "batchSaving" | "committedExtra") => results.reduce((t, r) => t + r[k], 0);
  const saving = sum("currentCost") - sum("optimisedCost");

  return <main>
    <h1>What is your LLM bill, and what could it be?</h1>
    <p>Enter your usage and the published prices for your current model and one cheaper option. Check that the option is good enough for the task.</p>
    {lines.map((l, i) => <div key={i}>
      <fieldset><legend>Workload {i + 1}</legend>
        {usage.map(([k, label]) => <Field key={k} label={label} value={l[k]} onChange={v => update(i, { [k]: v })} />)}
      </fieldset>
      {(["current", "alternative"] as const).map(m => <fieldset key={m}><legend>{m === "current" ? "Current model prices" : "Cheaper option prices"}</legend>
        {prices.map(([k, label]) => <Field key={k} label={label} value={l[m][k]} onChange={v => update(i, { [m]: { ...l[m], [k]: v } })} />)}
      </fieldset>)}
      {lines.length > 1 && <button onClick={() => setLines(lines.filter((_, n) => n !== i))}>Remove workload {i + 1}</button>}
    </div>)}
    <p><button onClick={() => setLines([...lines, blank])}>Add workload</button></p>
    <section aria-live="polite">
      {!valid ? <p role="alert">Use values of 0 or more, and keep percentages at 100 or less.</p> : <>
        <h2>Monthly saving</h2>
        <output>{usd(saving)}</output>
        <p>{usd(sum("currentCost"))} now, {usd(sum("optimisedCost"))} optimised. {usd(saving * 12)} a year.</p>
        <ul>
          <li>Model switch: {usd(sum("modelSaving"))}</li>
          <li>Prompt caching: {usd(sum("cacheSaving"))}</li>
          <li>Batch processing: {usd(sum("batchSaving"))}</li>
          <li>Possible extra with a 20% committed discount (not included above): {usd(sum("committedExtra"))}</li>
        </ul>
        <p>Estimate only. Cache write fees, cache expiry and limits on combining discounts are not modelled.</p>
      </>}
    </section>
  </main>;
}

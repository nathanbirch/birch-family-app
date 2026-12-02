"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { finishCeremony } from "@/lib/ceremonies/actions";
import type { PayoutResult } from "@/lib/ceremonies/payout-plan";
import { CoinAmount } from "../shop/CoinAmount";

export function CeremonyCoinPayout({ ceremonyKey, ready }: { ceremonyKey: string; ready: boolean }) {
  const [result, setResult] = useState<PayoutResult | null>(null);
  const running = useRef(false);
  const submit = useCallback(async () => {
    if (!ready || running.current) return;
    running.current = true;
    setResult(null);
    try {
      setResult(await finishCeremony({ key: ceremonyKey }));
    } catch {
      setResult({ ok: false, retryable: true, message: "Coins couldn’t be verified yet. Try again to finish safely." });
    } finally {
      running.current = false;
    }
  }, [ceremonyKey, ready]);

  // This component is mounted behind the other slides. Only a finale reached
  // after visiting every child's slide triggers an award.
  useEffect(() => {
    if (!ready || result !== null) return;
    const start = window.setTimeout(() => void submit(), 0);
    return () => window.clearTimeout(start);
  }, [ready, result, submit]);

  if (!ready) return <p className="text-sm font-semibold">Visit every child’s slide to finish the ceremony.</p>;
  if (!result) return <p role="status" className="text-sm font-semibold">Counting coins for the Shop…</p>;
  if (!result.ok) return (
    <div className="space-y-1.5 text-sm">
      <p role="status">{result.message}</p>
      {result.retryable && <button type="button" onClick={() => void submit()} className="rounded-full bg-white px-3 py-1.5 font-bold text-amber-950">Retry coins</button>}
    </div>
  );

  const sum = (values: Record<string, number>) => Object.values(values).reduce((total, amount) => total + amount, 0);
  const added = sum(result.credited);
  const existing = sum(result.existing);
  return (
    <div role="status" className="space-y-1 text-sm font-semibold">
      {added > 0 && <p className="rounded-full bg-white px-3.5 py-1.5 font-extrabold text-amber-950"><CoinAmount amount={added} /> added to the Shop</p>}
      {existing > 0 && <p><CoinAmount amount={existing} /> were already awarded.</p>}
      {result.legacyWeeks.length > 0 && existing === 0 && <p>Older ceremony: prior payouts aren’t recorded here.</p>}
      {added === 0 && existing === 0 && result.legacyWeeks.length === 0 && <p>No coins earned this time.</p>}
    </div>
  );
}

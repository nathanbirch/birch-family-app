"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { rewindFamilyNight } from "@/lib/fhe/actions";
import { PinGate } from "@/components/shop/admin/PinGate";

export function FamilyNightControls({
  weekStart, parentUnlocked, available,
}: { weekStart: string; parentUnlocked: boolean; available: boolean }) {
  const router = useRouter();
  const pending = useRef(false);
  const requestId = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [armed, setArmed] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    function refresh() {
      if (document.visibilityState === "visible" && !pending.current) router.refresh();
    }
    const interval = window.setInterval(refresh, 45_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  async function rewind() {
    if (!armed || pending.current || !available) return;
    pending.current = true;
    setBusy(true);
    setMessage("");
    try {
      requestId.current ??= crypto.randomUUID();
      const result = await rewindFamilyNight({ id: requestId.current, weekStart });
      if (result.ok) {
        requestId.current = null;
        setArmed(false);
        setMessage("Family Night rolled back one week.");
        router.refresh();
      } else {
        setMessage(result.message);
        router.refresh();
      }
    } catch {
      setMessage("Could not confirm the save. Retry to check the same rollback.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <details className="mt-3 rounded-xl border border-current/10 p-3 text-sm">
      <summary className="w-fit cursor-pointer font-semibold">Family Night settings</summary>
      {!parentUnlocked ? (
        <PinGate description="Enter the parent PIN to change the Family Night rotation." />
      ) : !available ? (
        <p className="mt-2">Try again when the rotation has synced.</p>
      ) : armed ? (
        <div className="mt-2 space-y-2">
          <p>Move everyone’s jobs back one step starting this week? Earlier weeks stay unchanged.</p>
          <button className="rounded-lg border px-3 py-2 font-semibold disabled:opacity-50"
            disabled={busy} type="button" onClick={rewind}>
            {busy ? "Saving…" : "Confirm one-week rollback"}
          </button>
          <button className="ml-2 px-2 py-2" disabled={busy} type="button" onClick={() => setArmed(false)}>Cancel</button>
        </div>
      ) : (
        <button className="mt-2 rounded-lg border px-3 py-2 font-semibold" type="button" onClick={() => setArmed(true)}>
          Roll back one week
        </button>
      )}
      <p role="status" className={message ? "mt-2" : "sr-only"}>{message}</p>
    </details>
  );
}

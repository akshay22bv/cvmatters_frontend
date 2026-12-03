"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ApiError, confirmEmergencyCheckout, readEmergencyPayEmail, type Receipt } from "@/lib/api";
import { LoadScreen } from "@/components/LoadScreen";
import { IconCheck } from "@/components/icons";

type Phase = "loading" | "done" | "pending" | "failed";

function EmergencyReturnInner() {
  const params = useSearchParams();
  const orderId = params.get("orderId") || "";
  const [phase, setPhase] = useState<Phase>("loading");
  const [message, setMessage] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  useEffect(() => {
    if (!orderId) {
      setPhase("failed");
      setMessage("Missing order id.");
      return;
    }
    const email = readEmergencyPayEmail();
    if (!email) {
      setPhase("failed");
      setMessage("Missing email for this payment. Use the same browser you paid from.");
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const result = await confirmEmergencyCheckout(orderId, email);
        if (cancelled) return;
        setReceipt(result.receipt || null);
        setPhase("done");
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 202) {
          setPhase("pending");
          setMessage(error.message || "Payment is still processing.");
          return;
        }
        setPhase("failed");
        setMessage(error instanceof Error ? error.message : "Payment could not be confirmed.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [orderId]);

  return (
    <main className="emergency-pay">
      <div className="emergency-pay-card emergency-pay-return">
        {phase === "loading" ? (
          <>
            <LoadScreen message="Confirming payment…" />
          </>
        ) : phase === "done" ? (
          <>
            <IconCheck aria-hidden />
            <h1 className="emergency-pay-title">Payment received</h1>
            {receipt ? (
              <p className="emergency-pay-lead">
                {receipt.price} · order {receipt.orderId.slice(0, 8)}…
              </p>
            ) : (
              <p className="emergency-pay-lead">Thank you — your payment was recorded.</p>
            )}
          </>
        ) : phase === "pending" ? (
          <>
            <h1 className="emergency-pay-title">Still processing</h1>
            <p className="emergency-pay-lead">{message}</p>
          </>
        ) : (
          <>
            <h1 className="emergency-pay-title">Something went wrong</h1>
            <p className="emergency-pay-lead">{message}</p>
          </>
        )}
      </div>
    </main>
  );
}

export default function EmergencyPayReturnPage() {
  return (
    <Suspense fallback={<LoadScreen message="Loading…" />}>
      <EmergencyReturnInner />
    </Suspense>
  );
}
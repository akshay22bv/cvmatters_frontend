"use client";

import { useState, type FormEvent } from "react";
import { ApiError, startEmergencyCheckout, storeEmergencyPayEmail } from "@/lib/api";
import { openCashfreeCheckout } from "@/lib/cashfree";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const AMOUNT_MIN = 100;
const AMOUNT_MAX = 10_000;

function sanitizeAmountInput(raw: string) {
  let value = raw.replace(/[^\d.]/g, "");
  const dot = value.indexOf(".");
  if (dot !== -1) {
    value = `${value.slice(0, dot + 1)}${value.slice(dot + 1).replace(/\./g, "").slice(0, 2)}`;
  }
  return value;
}

function parseAmount(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

function validateAmountRange(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const num = parseAmount(trimmed);
  if (num == null) return "Enter a valid amount.";
  if (num < AMOUNT_MIN) {
    return `Minimum amount is ₹${AMOUNT_MIN.toLocaleString("en-IN")}.`;
  }
  if (num > AMOUNT_MAX) {
    return `Maximum amount is ₹${AMOUNT_MAX.toLocaleString("en-IN")}.`;
  }
  return "";
}

/** While typing — flag over-max immediately; min is checked on blur / submit. */
function validateAmountLive(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const num = parseAmount(trimmed);
  if (num == null) return trimmed.length > 0 ? "Enter a valid amount." : "";
  if (num > AMOUNT_MAX) {
    return `Maximum amount is ₹${AMOUNT_MAX.toLocaleString("en-IN")}.`;
  }
  return "";
}

export function EmergencyPayClient() {
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [amountError, setAmountError] = useState("");
  const [field, setField] = useState<"" | "email" | "amount">("");
  const [busy, setBusy] = useState(false);
  const amountInvalid = Boolean(amountError);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setField("");
    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_RE.test(trimmed)) {
      setField("email");
      setError("Enter a valid email address.");
      return;
    }
    const rangeError = validateAmountRange(amount);
    if (rangeError) {
      setField("amount");
      setAmountError(rangeError);
      setError(rangeError);
      return;
    }
    const value = parseAmount(amount);
    if (value == null) {
      setField("amount");
      setError("Enter a valid amount.");
      return;
    }

    setBusy(true);
    try {
      const result = await startEmergencyCheckout({ email: trimmed, amount: value });
      storeEmergencyPayEmail(trimmed);
      await openCashfreeCheckout(result.payment.paymentSessionId, result.payment.cashfreeMode);
    } catch (reason) {
      if (reason instanceof ApiError) {
        setError(reason.message);
        const f = reason.field;
        if (f === "email" || f === "amount") setField(f);
      } else {
        setError(reason instanceof Error ? reason.message : "Could not start checkout.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="emergency-pay">
      <div className="emergency-pay-card">
        <p className="emergency-pay-kicker">Secure checkout</p>
        <h1 className="emergency-pay-title">Pay in INR</h1>
        <p className="emergency-pay-lead">
          Enter your email and amount. You&apos;ll finish on Cashfree with UPI, cards, or net banking.
        </p>

        <form className="emergency-pay-form" onSubmit={onSubmit} noValidate>
          <label
            className={`emergency-pay-field${field === "email" ? " is-invalid" : ""}`}
            htmlFor="emergency-email"
          >
            <span className="emergency-pay-label">Email</span>
            <input
              id="emergency-email"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              enterKeyHint="next"
              value={email}
              disabled={busy}
              aria-invalid={field === "email" || undefined}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </label>

          <label
            className={`emergency-pay-field${amountInvalid ? " is-invalid" : ""}`}
            htmlFor="emergency-amount"
          >
            <span className="emergency-pay-label">Amount</span>
            <div className="emergency-pay-amount">
              <span className="emergency-pay-currency" aria-hidden="true">
                ₹
              </span>
              <input
                id="emergency-amount"
                type="text"
                name="amount"
                inputMode="decimal"
                enterKeyHint="done"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                value={amount}
                disabled={busy}
                aria-invalid={amountInvalid || undefined}
                aria-describedby={amountInvalid ? "emergency-amount-error" : "emergency-amount-hint"}
                onChange={(e) => {
                  const next = sanitizeAmountInput(e.target.value);
                  setAmount(next);
                  const nextErr = validateAmountLive(next);
                  setAmountError(nextErr);
                  if (nextErr) setField("amount");
                  else if (field === "amount") setField("");
                  if (error && (nextErr || field === "amount")) setError("");
                }}
                onBlur={() => {
                  const nextErr = validateAmountRange(amount);
                  setAmountError(nextErr);
                  if (nextErr) setField("amount");
                }}
                placeholder="500"
              />
            </div>
            {amountError ? (
              <span id="emergency-amount-error" className="emergency-pay-field-error" role="alert">
                {amountError}
              </span>
            ) : (
              <span id="emergency-amount-hint" className="emergency-pay-hint">
                ₹{AMOUNT_MIN.toLocaleString("en-IN")} – ₹{AMOUNT_MAX.toLocaleString("en-IN")}
              </span>
            )}
          </label>

          {error && error !== amountError ? (
            <p className="emergency-pay-alert" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className="emergency-pay-submit btn-cta"
            disabled={busy || amountInvalid || !amount.trim() || Boolean(validateAmountRange(amount))}
          >
            {busy ? "Opening Cashfree…" : "Continue to Cashfree"}
          </button>
        </form>

        <p className="emergency-pay-fine">Payments are processed by Cashfree. Your card details stay on their secure page.</p>
      </div>
    </main>
  );
}
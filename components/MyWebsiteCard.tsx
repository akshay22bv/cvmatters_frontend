"use client";

import { useEffect, useState } from "react";
import { ApiError, updateHosting } from "@/lib/api";
import { publicResumePath } from "@/lib/paths";
import { siteUrl } from "@/lib/site";
import { IconCheck } from "./icons";

const SLUG_MIN = 5;
const SLUG_MAX = 24;

function cleanSlug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .slice(0, SLUG_MAX);
}

function slugProblem(slug: string) {
  const value = slug.replace(/-+$/, "");
  if (!value) return "Type the name you want after the slash.";
  if (value.length < SLUG_MIN) return `Use at least ${SLUG_MIN} characters.`;
  if (!/^[a-z]/.test(value)) return "Start with a letter.";
  return "";
}

function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z" />
    </svg>
  );
}

/**
 * "My website": the CV published at cvmatters.net/your-name. Three numbered
 * steps, a browser-style preview of the address, then Copy / Open once live.
 */
export function MyWebsiteCard({
  resumeId,
  ownerKey,
  signedIn,
  slug,
  isPublic,
  fullName,
  beforeSave,
  onSaved,
  onSignIn,
}: {
  resumeId: string | null;
  ownerKey: string;
  signedIn: boolean;
  slug: string | null;
  isPublic: boolean;
  fullName: string;
  beforeSave: () => Promise<unknown>;
  onSaved: (next: { slug: string | null; isPublic: boolean }) => void;
  onSignIn: () => void;
}) {
  const live = Boolean(isPublic && slug);
  const [draft, setDraft] = useState(() => slug || cleanSlug(fullName.trim().replace(/\s+/g, "-")));
  const [editing, setEditing] = useState(!live);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (slug) setDraft(slug);
    setEditing(!(isPublic && slug));
  }, [slug, isPublic]);

  const domain = siteUrl("/").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const shownSlug = (editing ? draft : slug) || "your-name";
  const fullUrl = siteUrl(publicResumePath(slug || ""));
  const problem = slugProblem(draft);
  const step = live ? 3 : draft && !problem ? 2 : 1;

  const save = async (next: { slug?: string | null; isPublic: boolean }) => {
    if (!resumeId) return;
    setBusy(true);
    setError("");
    try {
      await beforeSave();
      const saved = await updateHosting(resumeId, { ownerKey, ...next });
      onSaved({ slug: saved.slug ?? null, isPublic: saved.isPublic });
      if (saved.isPublic && saved.slug) setEditing(false);
    } catch (reason) {
      if (reason instanceof ApiError) setError(reason.message);
      else setError("Couldn't save that. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const publish = () => {
    setTouched(true);
    if (!signedIn) {
      onSignIn();
      return;
    }
    if (problem) return;
    void save({ slug: draft.replace(/-+$/, ""), isPublic: true });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const steps = [
    { title: "Pick your name", text: "It goes after the slash." },
    { title: "Publish", text: "Your CV becomes a web page." },
    { title: "Share the link", text: "Edits show up there by themselves." },
  ];

  return (
    <section className={live ? "mw is-live" : "mw"} aria-labelledby="mw-title">
      <header className="mw-head">
        <span className="mw-icon">
          <GlobeIcon />
        </span>
        <div className="mw-head-copy">
          <h2 id="mw-title">
            My website
            {live ? <span className="mw-live">● Live</span> : <span className="mw-free">Free</span>}
          </h2>
          <p>Turn your CV into a web page with your own link. Share one link instead of sending files.</p>
        </div>
      </header>

      <div className="mw-browser" aria-hidden="true">
        <div className="mw-browser-bar">
          <span className="mw-dots">
            <i />
            <i />
            <i />
          </span>
          <span className="mw-address">
            <span className="mw-lock">🔒</span>
            {domain}/<strong>{shownSlug}</strong>
          </span>
        </div>
        <div className="mw-browser-page">
          <span className="mw-line is-name">{fullName.trim() || "Your name"}</span>
          <span className="mw-line is-w60" />
          <span className="mw-line is-w90" />
          <span className="mw-line is-w75" />
        </div>
      </div>

      <ol className="mw-steps">
        {steps.map((item, index) => {
          const n = index + 1;
          const state = n < step || live ? "is-done" : n === step ? "is-on" : "";
          return (
            <li key={item.title} className={`mw-step ${state}`}>
              <span className="mw-step-num">{n < step || live ? <IconCheck /> : n}</span>
              <span className="mw-step-copy">
                <strong>{item.title}</strong>
                <span>{item.text}</span>
              </span>
            </li>
          );
        })}
      </ol>

      {editing ? (
        <div className="mw-form">
          <label className="mw-label" htmlFor="mw-slug">
            Your web address
          </label>
          <div className={touched && problem ? "mw-field is-bad" : "mw-field"}>
            <span className="mw-prefix">{domain}/</span>
            <input
              id="mw-slug"
              value={draft}
              placeholder="your-name"
              autoComplete="off"
              spellCheck={false}
              maxLength={SLUG_MAX}
              onChange={(event) => {
                setDraft(cleanSlug(event.target.value));
                setError("");
              }}
              onBlur={() => setTouched(true)}
              onKeyDown={(event) => {
                if (event.key === "Enter") publish();
              }}
            />
          </div>
          <p className={(touched && problem) || error ? "mw-hint is-bad" : "mw-hint"} role={error ? "alert" : undefined}>
            {error || (touched && problem) || "Letters, numbers and hyphens. For example: priya-sharma"}
          </p>
          <div className="mw-acts">
            <button type="button" className="mw-primary" disabled={busy || !resumeId} onClick={publish}>
              {busy ? "Publishing…" : signedIn ? (slug && isPublic ? "Save address" : "Publish my website") : "Sign in to publish"}
            </button>
            {live ? (
              <button type="button" className="mw-ghost" onClick={() => setEditing(false)}>
                Cancel
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="mw-form">
          <div className="mw-linkrow">
            <a className="mw-link" href={publicResumePath(slug || "")} target="_blank" rel="noreferrer">
              {domain}/<strong>{slug}</strong>
            </a>
            <button type="button" className="mw-primary is-small" onClick={copy}>
              {copied ? "Copied" : "Copy link"}
            </button>
            <a className="mw-ghost" href={publicResumePath(slug || "")} target="_blank" rel="noreferrer">
              Open
            </a>
          </div>
          <div className="mw-use">
            <span>Paste it in:</span>
            <em>LinkedIn profile</em>
            <em>Email signature</em>
            <em>Job applications</em>
            <em>Instagram or WhatsApp bio</em>
          </div>
          {error ? (
            <p className="mw-hint is-bad" role="alert">
              {error}
            </p>
          ) : null}
          <div className="mw-manage">
            <button type="button" className="mw-text" onClick={() => setEditing(true)}>
              Change address
            </button>
            <button type="button" className="mw-text is-muted" disabled={busy} onClick={() => void save({ isPublic: false })}>
              {busy ? "Saving…" : "Take website offline"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

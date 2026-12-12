"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { IconAiDots, IconCheck, IconChevronLeft, IconChevronRight, IconCreate, IconDownload, IconEye, IconMenu, IconOpenBook, IconPalette, IconRedo, IconSpinner, IconUndo, IconUser, Logo } from "./icons";
import { CV_STEPS, SECTIONS, sectionFilled, sectionTally, stepDone } from "./SideNav";
import { completeness } from "@/lib/progress";
import type { PanelId, ResumeData } from "@/lib/types";

export function CvSectionRail({
  panel,
  data,
  jobDescription = "",
  onPanel,
  examplesActive = false,
}: {
  panel: PanelId | null;
  data: ResumeData;
  jobDescription?: string;
  onPanel: (id: PanelId) => void;
  /** True on /examples — CV step icons stay neutral; examples link is highlighted. */
  examplesActive?: boolean;
}) {
  const filled = new Set(SECTIONS.filter((item) => sectionFilled(item.id, data, jobDescription)).map((item) => item.id));
  const pathname = usePathname();
  const onProfile = pathname.startsWith("/profile");
  const percent = completeness(data);
  const finishAt = SECTIONS.findIndex((item) => item.id === "job");

  const stepButton = (item: (typeof SECTIONS)[number], index: number) => {
    const on = !examplesActive && panel === item.id;
    const done = filled.has(item.id);
    return (
      <button
        key={item.id}
        type="button"
        className={`slice-rail-icon cvs-step${on ? " is-on" : ""}${done ? " is-done" : ""}`}
        aria-label={`Step ${index + 1}: ${item.title}${done ? " (done)" : ""}`}
        aria-current={on ? "step" : undefined}
        title={item.title}
        onClick={() => onPanel(item.id)}
      >
        <span className="cvs-step-ico" aria-hidden="true">
          <item.Icon />
        </span>
        <span className="cvs-step-num" aria-hidden="true">
          {done ? <IconCheck /> : index + 1}
        </span>
        <span className="cvs-step-copy">
          <strong>{item.title}</strong>
          <em>{sectionTally(item.id, data, jobDescription)}</em>
        </span>
      </button>
    );
  };

  return (
    <aside className="slice-rail cvs-rail" aria-label="CV sections">
      <div className="slice-rail-top">
        <Link href="/" className="slice-rail-logo" aria-label="CV Matters home">
          <Logo />
        </Link>
        <span className="cvs-brand">CV Matters</span>
      </div>
      <div className="cvs-progress" aria-label={`Your CV is ${percent} percent complete`}>
        <div className="cvs-progress-top">
          <span>CV progress</span>
          <strong>{percent}%</strong>
        </div>
        <div className="cvs-progress-track">
          <i style={{ width: `${Math.max(percent, 4)}%` }} />
        </div>
      </div>
      <nav className="slice-rail-nav cvs-nav">
        <p className="cvs-group">Build your CV</p>
        {SECTIONS.slice(0, finishAt).map((item, index) => stepButton(item, index))}
        <p className="cvs-group">Finish</p>
        {SECTIONS.slice(finishAt).map((item, index) => stepButton(item, finishAt + index))}
      </nav>
      <div className="slice-rail-foot">
        <Link
          href="/profile"
          className={`slice-rail-profile cvs-profile${onProfile ? " is-on" : ""}`}
          aria-label="Profile and sharing"
          title="Profile and sharing"
        >
          <IconUser />
          <span className="cvs-profile-label">Profile &amp; sharing</span>
        </Link>
      </div>
    </aside>
  );
}

export function CvMobileChrome({
  panel,
  /** When set (e.g. /examples), shown instead of the current CV section title. */
  sectionTitle,
  downloading = false,
  onPreview,
  onDownload,
  /** Opens design / template picker (palette icon). Pass from CV builder and examples. */
  onOpenDesign,
  onAskAi,
  tools,
  stepIndex = -1,
  stepCount = 0,
}: {
  panel: PanelId | null;
  /** Right side of the header (undo / redo / save state in the CV builder). Replaces the Ask AI button. */
  tools?: ReactNode;
  sectionTitle?: string;
  /** 0-based position in the phone step order; -1 hides the step bar. */
  stepIndex?: number;
  stepCount?: number;
  downloading?: boolean;
  onPreview: () => void;
  onDownload: () => void;
  onOpenDesign: () => void;
  onAskAi?: () => void;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [panel]);

  const current = SECTIONS.find((item) => item.id === panel);
  const title = sectionTitle ?? current?.title ?? "My CV";

  return (
    <>
      <header className="slice-mobile-head">
        <button type="button" className="slice-mobile-menu" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <IconMenu />
        </button>
        <Link href="/" className="slice-mobile-logo" aria-label="CV Matters home">
          <Logo />
        </Link>
        <span className="slice-mobile-title">
          {stepIndex >= 0 && stepCount > 0 ? (
            <small className="cvs-mobile-step">
              Step {stepIndex + 1} of {stepCount}
            </small>
          ) : null}
          {title}
        </span>
        {tools ? (
          <span className="slice-mobile-tools">{tools}</span>
        ) : onAskAi ? (
          <button type="button" className="slice-mobile-ai" onClick={onAskAi} aria-label="Ask AI">
            <IconAiDots size={15} />
            <span>Ask AI</span>
          </button>
        ) : null}
        {stepIndex >= 0 && stepCount > 0 ? (
          <span className="cvs-mobile-bar" aria-hidden="true">
            <i style={{ width: `${((stepIndex + 1) / stepCount) * 100}%` }} />
          </span>
        ) : null}
      </header>

      <div className={`slice-sheet${open ? " is-open" : ""}`} role="presentation">
        <button type="button" className="slice-sheet-backdrop" aria-label="Close menu" onClick={() => setOpen(false)} />
        <div className="slice-sheet-panel" role="dialog" aria-label="Navigation">
          <div className="slice-sheet-grab" aria-hidden="true" />
          <nav className="slice-sheet-nav" aria-label="Menu">
            <p className="slice-sheet-label">Resume</p>
            <div className="slice-sheet-actions">
              <button
                type="button"
                className="slice-sheet-action"
                onClick={() => {
                  setOpen(false);
                  onPreview();
                }}
              >
                <span className="slice-sheet-action-ico" aria-hidden="true">
                  <IconOpenBook />
                </span>
                Preview
              </button>
              <button
                type="button"
                className="slice-sheet-action"
                disabled={downloading}
                aria-busy={downloading || undefined}
                onClick={() => {
                  setOpen(false);
                  onDownload();
                }}
              >
                <span className="slice-sheet-action-ico" aria-hidden="true">
                  {downloading ? <IconSpinner /> : <IconDownload />}
                </span>
                {downloading ? "Wait…" : "Download"}
              </button>
              <button
                type="button"
                className="slice-sheet-action"
                onClick={() => {
                  setOpen(false);
                  onOpenDesign();
                }}
              >
                <span className="slice-sheet-action-ico" aria-hidden="true">
                  <IconPalette />
                </span>
                Template
              </button>
            </div>
            <p className="slice-sheet-label">Account</p>
            <div className="slice-sheet-actions is-account">
              <Link href="/profile" className="slice-sheet-action" onClick={() => setOpen(false)}>
                <span className="slice-sheet-action-ico" aria-hidden="true">
                  <IconUser />
                </span>
                Profile
              </Link>
              <Link href="/start" className="slice-sheet-action" onClick={() => setOpen(false)}>
                <span className="slice-sheet-action-ico" aria-hidden="true">
                  <IconCreate />
                </span>
                New CV
              </Link>
            </div>
          </nav>
        </div>
      </div>
    </>
  );
}

export function SliceContinue({
  label,
  disabled,
  busy = false,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`slice-continue${busy ? " is-busy" : ""}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={onClick}
    >
      {busy ? <IconSpinner size={16} /> : null}
      <span>{busy ? "Building…" : label}</span>
      {!busy ? (
        <span className="slice-continue-arrow" aria-hidden="true">
          <IconChevronRight />
        </span>
      ) : null}
    </button>
  );
}

/** Mobile step footer: preview + design. Each button carries a visible word, since icons alone were unclear. */
export function SliceViewCv({
  onPreview,
  onDesign,
  onAi,
  showPreview = true,
}: {
  onPreview: () => void;
  onDesign: () => void;
  /** Phones: AI assistant button beside Design. */
  onAi?: () => void;
  showPreview?: boolean;
}) {
  return (
    <div className="slice-bar-acts" role="group" aria-label="Preview and edit template">
      {showPreview ? (
        <button type="button" className="slice-round has-label" aria-label="Preview resume" onClick={onPreview}>
          <IconOpenBook />
          <span className="slice-round-label" aria-hidden="true">Preview</span>
        </button>
      ) : null}
      <button type="button" className="slice-round has-label" aria-label="Change template and design" onClick={onDesign}>
        <IconPalette />
        <span className="slice-round-label" aria-hidden="true">Design</span>
      </button>
      {onAi ? (
        <button type="button" className="slice-round has-label slice-ai" aria-label="AI assistant" onClick={onAi}>
          <IconAiDots size={16} />
          <span className="slice-round-label" aria-hidden="true">AI</span>
        </button>
      ) : null}
    </div>
  );
}

/**
 * Phones: a floating Preview button just above the bottom bar, where the thumb
 * rests. Hidden while typing so it never covers a field.
 */
export function CvPreviewFab({ onPreview }: { onPreview: () => void }) {
  return (
    <button type="button" className="cv-fab" onClick={onPreview}>
      <IconEye />
      <span>Preview</span>
    </button>
  );
}

export function SliceBack({
  className,
  disabled,
  onClick,
}: {
  className?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  const classes = ["slice-back", className].filter(Boolean).join(" ");
  return (
    <button type="button" className={classes} aria-label="Back" disabled={disabled} onClick={onClick}>
      <IconChevronLeft />
    </button>
  );
}

/**
 * Desktop top bar for the builder: logo, the four steps, undo / redo, save
 * state, Ask AI and profile. Replaces the left rail so the form gets the width.
 */
export function CvTopBar({
  stepIndex,
  data,
  jobDescription,
  published = false,
  saveState,
  canUndo,
  canRedo,
  aiOpen,
  onStep,
  onUndo,
  onRedo,
  onAskAi,
}: {
  stepIndex: number;
  data: ResumeData;
  jobDescription: string;
  published?: boolean;
  saveState: "saved" | "saving" | "error" | "idle";
  canUndo: boolean;
  canRedo: boolean;
  aiOpen: boolean;
  onStep: (index: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onAskAi: () => void;
}) {
  const pathname = usePathname();
  const onProfile = pathname.startsWith("/profile");
  const saveText =
    saveState === "saving" ? "Saving…" : saveState === "error" ? "Not saved" : saveState === "saved" ? "Saved" : "";

  return (
    <header className="cvt-bar">
      <Link href="/" className="cvt-logo" aria-label="CV Matters home">
        <Logo />
      </Link>

      <nav className="cvt-steps" aria-label="CV steps">
        {CV_STEPS.map((step, index) => {
          const on = index === stepIndex;
          const done = !on && stepDone(index, data, jobDescription, published);
          return (
            <button
              key={step.id}
              type="button"
              className={`cvt-step${on ? " is-on" : ""}${done ? " is-done" : ""}`}
              aria-current={on ? "step" : undefined}
              onClick={() => onStep(index)}
            >
              <span className="cvt-num" aria-hidden="true">
                {done ? <IconCheck /> : index + 1}
              </span>
              <span className="cvt-label">{step.title}</span>
            </button>
          );
        })}
      </nav>

      <div className="cvt-end">
        <span className="cvs-history" role="group" aria-label="Undo and redo">
          <button type="button" className="cvs-history-btn" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={onUndo}>
            <IconUndo />
          </button>
          <button type="button" className="cvs-history-btn" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={onRedo}>
            <IconRedo />
          </button>
        </span>
        {saveText ? (
          <span className={`cvs-save is-${saveState}`} role="status" aria-live="polite" title={saveText}>
            {saveText}
          </span>
        ) : null}
        <button type="button" className={`cvt-ai${aiOpen ? " is-on" : ""}`} aria-expanded={aiOpen} onClick={onAskAi}>
          <IconAiDots size={14} />
          Ask AI
        </button>
        <Link
          href="/profile"
          className={`cvt-profile${onProfile ? " is-on" : ""}`}
          aria-label="Profile and sharing"
          title="Profile and sharing"
        >
          <IconUser />
        </Link>
      </div>
    </header>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { SpacingCircles, TextSizeCircles } from "./DesignPickers";
import { FontPicks } from "./FontPicks";
import { AccentSwatches } from "./LookBar";
import { ResumeView } from "./ResumeSheet";
import { IconCheck } from "./icons";
import { TemplateStudio, type StudioHistory, type StudioPublish } from "./TemplateStudio";
import {
  TEMPLATE_IMAGE_H,
  TEMPLATE_IMAGE_W,
  TEMPLATE_SEO,
  templateImagePath,
  type TemplateSeo,
} from "@/lib/templateSeo";
import { sampleForTemplate } from "@/lib/content";
import { completeness } from "@/lib/progress";
import { templateName, type FontId, type PanelId, type ResumeData, type TemplateId } from "@/lib/types";

type Tab = "templates" | "style";
type Filter = "all" | "one" | "two" | "photo";

const FILTERS: Array<{ id: Filter; label: string; test: (item: TemplateSeo) => boolean }> = [
  { id: "all", label: "All", test: () => true },
  { id: "one", label: "One column", test: (item) => item.columns === "one" },
  { id: "two", label: "Two columns", test: (item) => item.columns === "two" },
  { id: "photo", label: "With photo", test: (item) => item.photo },
];

/**
 * Template & design, full screen like Kickresume: templates and a Customise tab
 * (colour, font, size, spacing) on the left, your CV large on the right.
 * Changes apply straight away; Back, Done or Esc returns to the editor.
 */
export function TemplateDialog({
  open,
  templateId,
  data,
  onClose,
  onTemplate,
  onFont,
  onAccent,
  onStyle,
  onData,
  onEditSection,
  publish,
  history,
}: {
  open: boolean;
  intent?: "layout" | "look";
  templateId: TemplateId;
  data: ResumeData;
  onClose: () => void;
  onTemplate: (id: TemplateId) => void;
  onFont: (id: FontId) => void;
  onAccent: (hex: string | undefined) => void;
  onStyle: (look: Pick<ResumeData, "typeSize" | "spacing" | "leading">) => void;
  /** Desktop studio: live edits made on the canvas (header, summary, section order/visibility). */
  onData?: (next: ResumeData) => void;
  /** Desktop studio: leave for the editor form of a section clicked on the canvas. */
  onEditSection?: (section: PanelId, focusId?: string) => void;
  /** Desktop studio: the Publish button and its dialog. */
  publish?: StudioPublish;
  /** Desktop studio: undo / redo in its top bar and ⌘Z. */
  history?: StudioHistory;
}) {
  const mobile = useMediaQuery("(max-width: 920px)");
  const [tab, setTab] = useState<Tab>("templates");
  const [filter, setFilter] = useState<Filter>("all");
  const currentRef = useRef<HTMLButtonElement | null>(null);
  /** Mostly empty CVs preview with sample content so the layout is visible. */
  const sparse = completeness(data) < 50;
  const [sample, setSample] = useState(sparse);
  useEffect(() => {
    if (open) setSample(completeness(data) < 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the dialog opens
  }, [open]);
  const previewData = useMemo(() => {
    if (!sample) return data;
    const base = sampleForTemplate(templateId, data.personal.title);
    return {
      ...base,
      fontId: data.fontId,
      accent: data.accent,
      typeSize: data.typeSize,
      spacing: data.spacing,
      leading: data.leading,
      personal: { ...base.personal, ...(data.personal.fullName.trim() ? { fullName: data.personal.fullName } : {}) },
    };
  }, [sample, data, templateId]);

  useEffect(() => {
    if (!open) return;
    // The desktop studio peels Esc one layer at a time itself.
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    if (mobile) window.addEventListener("keydown", key);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = previous;
    };
  }, [open, onClose, mobile]);

  // Open on the current template, scrolled into view.
  useEffect(() => {
    if (!open || tab !== "templates") return;
    const frame = requestAnimationFrame(() => currentRef.current?.scrollIntoView({ block: "nearest" }));
    return () => cancelAnimationFrame(frame);
  }, [open, tab, filter]);

  const shown = useMemo(() => {
    const test = FILTERS.find((item) => item.id === filter)?.test ?? (() => true);
    return TEMPLATE_SEO.filter(test);
  }, [filter]);

  if (!open) return null;

  if (!mobile) {
    return (
      <TemplateStudio
        templateId={templateId}
        data={data}
        previewData={previewData}
        sample={sample}
        onSample={setSample}
        onClose={onClose}
        onTemplate={onTemplate}
        onFont={onFont}
        onAccent={onAccent}
        onStyle={onStyle}
        onData={onData}
        onEditSection={onEditSection}
        publish={publish}
        history={history}
      />
    );
  }

  const counts = Object.fromEntries(FILTERS.map((item) => [item.id, TEMPLATE_SEO.filter(item.test).length])) as Record<Filter, number>;

  return (
    <div className="kt" role="dialog" aria-modal="true" aria-labelledby="kt-title">
      <header className="kt-top">
        <button type="button" className="kt-back" onClick={onClose}>
          <span aria-hidden="true">←</span> Back to editor
        </button>
        <h2 id="kt-title" className="kt-title">
          Template &amp; design
        </h2>
        <button type="button" className="kt-done" onClick={onClose}>
          Done
        </button>
      </header>

      <div className="kt-body">
        <aside className="kt-side" aria-label="Design options">
          <div className="kt-tabs" role="tablist" aria-label="Design options">
            <button
              type="button"
              role="tab"
              id="kt-tab-templates"
              aria-selected={tab === "templates"}
              aria-controls="kt-panel-templates"
              className={tab === "templates" ? "kt-tab is-on" : "kt-tab"}
              onClick={() => setTab("templates")}
            >
              Templates
            </button>
            <button
              type="button"
              role="tab"
              id="kt-tab-style"
              aria-selected={tab === "style"}
              aria-controls="kt-panel-style"
              className={tab === "style" ? "kt-tab is-on" : "kt-tab"}
              onClick={() => setTab("style")}
            >
              Customise
            </button>
          </div>

          {tab === "templates" ? (
            <div className="kt-panel" role="tabpanel" id="kt-panel-templates" aria-labelledby="kt-tab-templates">
              <div className="kt-chips" role="group" aria-label="Filter templates">
                {FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={filter === item.id ? "kt-chip is-on" : "kt-chip"}
                    aria-pressed={filter === item.id}
                    onClick={() => setFilter(item.id)}
                  >
                    {item.label} <span>{counts[item.id]}</span>
                  </button>
                ))}
              </div>

              <ul className="kt-grid" role="listbox" aria-label="Resume templates">
                {shown.map((item, index) => {
                  const current = item.id === templateId;
                  return (
                    <li key={item.id}>
                      <button
                        ref={current ? currentRef : undefined}
                        type="button"
                        role="option"
                        aria-selected={current}
                        className={current ? "kt-card is-current" : "kt-card"}
                        onClick={() => onTemplate(item.id)}
                      >
                        <span className="kt-shot">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={templateImagePath(item)}
                            alt=""
                            width={TEMPLATE_IMAGE_W}
                            height={TEMPLATE_IMAGE_H}
                            loading={index < 6 ? "eager" : "lazy"}
                            decoding="async"
                            draggable={false}
                          />
                          {current ? (
                            <span className="kt-check" aria-hidden="true">
                              <IconCheck />
                            </span>
                          ) : null}
                        </span>
                        <span className="kt-name">{item.name}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className="kt-panel kt-custom" role="tabpanel" id="kt-panel-style" aria-labelledby="kt-tab-style">
              <section className="kt-block">
                <h3>Colour</h3>
                <AccentSwatches accent={data.accent} onAccent={onAccent} className="picker-colors kt-swatches" />
              </section>
              <section className="kt-block">
                <h3>Font</h3>
                <div className="picker-fonts picker-fonts-row">
                  <FontPicks value={data.fontId} onChange={onFont} />
                </div>
              </section>
              <section className="kt-block">
                <h3>Text size</h3>
                <TextSizeCircles
                  typeSize={data.typeSize}
                  onChange={(typeSize) => onStyle({ typeSize, spacing: data.spacing, leading: data.leading })}
                />
              </section>
              <section className="kt-block">
                <h3>Spacing</h3>
                <SpacingCircles
                  spacing={data.spacing}
                  onChange={(spacing) => onStyle({ typeSize: data.typeSize, spacing, leading: data.leading })}
                />
              </section>
            </div>
          )}
        </aside>

        <section className="kt-stage" aria-label="Preview of your CV">
          <div className="kt-stage-bar">
            <span className="kt-now">
              {templateName(templateId)}
            </span>
            <div className="cvs-sample-bar kt-sample" role="group" aria-label="Preview content">
              <button type="button" className={!sample ? "is-on" : ""} aria-pressed={!sample} onClick={() => setSample(false)}>
                My content
              </button>
              <button type="button" className={sample ? "is-on" : ""} aria-pressed={sample} onClick={() => setSample(true)}>
                Sample
              </button>
            </div>
          </div>
          <div className="kt-paper">
            <ResumeView templateId={templateId} data={previewData} fitPagesInView={!mobile} />
          </div>
          {sample ? <p className="cvs-sample-note">Sample text is only for preview. Your CV is not changed.</p> : null}
        </section>
      </div>
    </div>
  );
}

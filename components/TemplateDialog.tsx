"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { TypographyStripPicker } from "./DesignPickers";
import { FontPicks } from "./FontPicks";
import { ResumeView } from "./ResumeSheet";
import { IconCheck } from "./icons";
import {
  TEMPLATE_IMAGE_H,
  TEMPLATE_IMAGE_W,
  TEMPLATE_SEO,
  templateImagePath,
  type TemplateSeo,
} from "@/lib/templateSeo";
import { templateName, type FontId, type ResumeData, type TemplateId } from "@/lib/types";

type Tab = "templates" | "style";
type Filter = "all" | "one" | "two" | "photo";

const FILTERS: Array<{ id: Filter; label: string; test: (item: TemplateSeo) => boolean }> = [
  { id: "all", label: "All", test: () => true },
  { id: "one", label: "One column", test: (item) => item.columns === "one" },
  { id: "two", label: "Two columns", test: (item) => item.columns === "two" },
  { id: "photo", label: "With photo", test: (item) => item.photo },
];

/**
 * Change design: your CV live on the left; on the right a large, filterable
 * grid of template pictures (same images as the home page) and a Style tab
 * for font, size, spacing and colour. Close via scrim, × or Esc — edits stay applied.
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
}) {
  const mobile = useMediaQuery("(max-width: 920px)");
  const [tab, setTab] = useState<Tab>("templates");
  const [filter, setFilter] = useState<Filter>("all");
  const currentRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", key);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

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

  const counts = Object.fromEntries(FILTERS.map((item) => [item.id, TEMPLATE_SEO.filter(item.test).length])) as Record<Filter, number>;

  return (
    <div className="picker" role="dialog" aria-modal="true" aria-labelledby="picker-title">
      <button type="button" className="picker-scrim" aria-label="Close" onClick={onClose} />

      <div className="picker-panel is-design is-gallery">
        <header className="picker-head">
          <div className="picker-head-copy">
            <h2 id="picker-title">Change design</h2>
            <p className="picker-head-now">
              Current template: <strong>{templateName(templateId)}</strong>
            </p>
          </div>
          <button type="button" className="sheet-x picker-x" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>

        <section className="picker-view" aria-label="Preview of your CV">
          <div className="picker-stage">
            <ResumeView templateId={templateId} data={data} fitPagesInView={!mobile} />
          </div>
        </section>

        <section className="picker-side dz-side" aria-label="Design options">
          <div className="dz-tabs" role="tablist" aria-label="Design options">
            <button
              type="button"
              role="tab"
              id="dz-tab-templates"
              aria-selected={tab === "templates"}
              aria-controls="dz-panel-templates"
              className={tab === "templates" ? "dz-tab is-on" : "dz-tab"}
              onClick={() => setTab("templates")}
            >
              Templates
            </button>
            <button
              type="button"
              role="tab"
              id="dz-tab-style"
              aria-selected={tab === "style"}
              aria-controls="dz-panel-style"
              className={tab === "style" ? "dz-tab is-on" : "dz-tab"}
              onClick={() => setTab("style")}
            >
              Font &amp; style
            </button>
          </div>

          {tab === "templates" ? (
            <div className="dz-panel" role="tabpanel" id="dz-panel-templates" aria-labelledby="dz-tab-templates">
              <div className="dz-filters" role="group" aria-label="Filter templates">
                {FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={filter === item.id ? "dz-chip is-on" : "dz-chip"}
                    aria-pressed={filter === item.id}
                    onClick={() => setFilter(item.id)}
                  >
                    {item.label}
                    <span className="dz-chip-count">{counts[item.id]}</span>
                  </button>
                ))}
              </div>

              <ul className="dz-grid" role="listbox" aria-label="Resume templates">
                {shown.map((item, index) => {
                  const current = item.id === templateId;
                  return (
                    <li key={item.id} className="dz-item">
                      <button
                        ref={current ? currentRef : undefined}
                        type="button"
                        role="option"
                        aria-selected={current}
                        className={current ? "dz-card is-current" : "dz-card"}
                        onClick={() => onTemplate(item.id)}
                      >
                        <span className="dz-shot">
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
                            <span className="dz-check" aria-hidden="true">
                              <IconCheck />
                            </span>
                          ) : (
                            <span className="dz-use" aria-hidden="true">
                              Use this template
                            </span>
                          )}
                        </span>
                        <span className="dz-name">{item.name}</span>
                        <span className="dz-meta">
                          {item.columns === "two" ? "Two columns" : "One column"}
                          {item.photo ? " · Photo" : ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className="dz-panel dz-style" role="tabpanel" id="dz-panel-style" aria-labelledby="dz-tab-style">
              <div className="picker-block" aria-label="Font">
                <p className="dz-label">Font</p>
                <div className="picker-fonts picker-fonts-row">
                  <FontPicks value={data.fontId} onChange={onFont} />
                </div>
              </div>

              <div className="picker-block" aria-label="Size, spacing and colour">
                <p className="dz-label">Text size, spacing &amp; colour</p>
                <TypographyStripPicker
                  typeSize={data.typeSize}
                  spacing={data.spacing}
                  accent={data.accent}
                  onTypeSize={(typeSize) => onStyle({ typeSize, spacing: data.spacing, leading: data.leading })}
                  onSpacing={(spacing) => onStyle({ typeSize: data.typeSize, spacing, leading: data.leading })}
                  onAccent={onAccent}
                />
              </div>
              <p className="dz-note">Changes apply to your CV straight away. Switching templates keeps everything you wrote.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

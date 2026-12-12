"use client";

import { useEffect, useRef, useState } from "react";
import { AccentSwatches } from "../LookBar";
import { IconCheck } from "../icons";
import {
  FONTS,
  FONT_SIZE,
  LINE_HEIGHT,
  SITE_COLOURS,
  SPACING,
  formatMetric,
  readMetric,
  type FontId,
  type ResumeData,
} from "@/lib/types";

type Metric = typeof FONT_SIZE;
type Look = Pick<ResumeData, "typeSize" | "spacing" | "leading">;

/** One labelled range control: title with its value, a track with − / + ends, and words under the ends. */
function Slider({
  title,
  value,
  metric,
  format,
  low,
  high,
  minus,
  plus,
  onChange,
}: {
  title: string;
  value: unknown;
  metric: Metric;
  format: (n: number) => string;
  low: string;
  high: string;
  minus?: React.ReactNode;
  plus?: React.ReactNode;
  onChange: (n: number | undefined) => void;
}) {
  const current = readMetric(metric, value);
  const fill = ((current - metric.min) / (metric.max - metric.min)) * 100;
  const step = (dir: 1 | -1) => {
    const next = Number(formatMetric(metric, Math.min(metric.max, Math.max(metric.min, current + dir * metric.step))));
    onChange(next === metric.base ? undefined : next);
  };
  return (
    <section className="ks-dz-row">
      <h4>
        {title}: <b>{format(current)}</b>
        {current !== metric.base ? (
          <button type="button" className="ks-dz-reset" onClick={() => onChange(undefined)}>
            Reset
          </button>
        ) : null}
      </h4>
      <div className="ks-dz-track">
        <button type="button" className="ks-dz-step" aria-label={`Less ${title.toLowerCase()}`} disabled={current <= metric.min} onClick={() => step(-1)}>
          {minus ?? "−"}
        </button>
        <input
          type="range"
          min={metric.min}
          max={metric.max}
          step={metric.step}
          value={current}
          aria-label={title}
          aria-valuetext={format(current)}
          style={{ "--fill": `${fill}%` } as React.CSSProperties}
          onChange={(event) => {
            const next = Number(event.target.value);
            onChange(next === metric.base ? undefined : next);
          }}
        />
        <button type="button" className="ks-dz-step" aria-label={`More ${title.toLowerCase()}`} disabled={current >= metric.max} onClick={() => step(1)}>
          {plus ?? "+"}
        </button>
      </div>
      <div className="ks-dz-ends" aria-hidden="true">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </section>
  );
}

/** A font menu where every name is set in its own face. */
function FontSelect({ value, onChange }: { value?: FontId; onChange: (id: FontId) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const current = FONTS.find((font) => font.id === (value || "sans")) ?? FONTS[0];

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    root.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div className="ks-font-select" ref={root}>
      <button type="button" className="ks-font-btn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((was) => !was)}>
        <span className={`font-${current.id}`}>{current.name}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open ? (
        <ul className="ks-font-menu" role="listbox" aria-label="Font">
          {FONTS.map((font) => (
            <li key={font.id}>
              <button
                type="button"
                role="option"
                aria-selected={font.id === current.id}
                className={font.id === current.id ? "is-on" : undefined}
                onClick={() => {
                  onChange(font.id);
                  setOpen(false);
                }}
              >
                <span className={`font-${font.id}`}>{font.name}</span>
                {font.id === current.id ? <IconCheck /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const SIZE_WORD: Record<number, string> = { 8: "Extra small", 9: "Small", 10: "Medium", 11: "Large", 12: "Extra large", 13: "Huge", 14: "Largest" };

export function DesignPanel({
  data,
  pageCount,
  onAccent,
  onFont,
  onStyle,
}: {
  data: ResumeData;
  pageCount: number;
  onAccent: (hex: string | undefined) => void;
  onFont: (id: FontId) => void;
  onStyle: (look: Look) => void;
}) {
  const look: Look = { typeSize: data.typeSize, spacing: data.spacing, leading: data.leading };
  return (
    <div className="ks-dz">
      <div className="ks-dz-group">
        <Slider
          title="Section spacing"
          value={data.spacing}
          metric={SPACING}
          format={(n) => `${n} pt`}
          low="compact"
          high="more space"
          onChange={(spacing) => onStyle({ ...look, spacing })}
        />
        <Slider
          title="Line height"
          value={data.leading}
          metric={LINE_HEIGHT}
          format={(n) => formatMetric(LINE_HEIGHT, n)}
          low="condensed"
          high="spacious"
          onChange={(leading) => onStyle({ ...look, leading })}
        />
      </div>

      <div className="ks-dz-group">
        <section className="ks-dz-row">
          <h4>Colours</h4>
          <AccentSwatches accent={data.accent} onAccent={onAccent} className="picker-colors ks-dz-swatches" />
          <label className={data.accent && !(SITE_COLOURS as readonly string[]).includes(data.accent) ? "ks-dz-custom is-on" : "ks-dz-custom"}>
            <input type="color" value={data.accent || "#0f766e"} onChange={(event) => onAccent(event.target.value)} />
            <span className="ks-dz-custom-link">Use custom colour</span>
            {data.accent ? <code>{data.accent.toUpperCase()}</code> : null}
          </label>
        </section>
      </div>

      <div className="ks-dz-group">
        <section className="ks-dz-row">
          <h4>Font style</h4>
          <FontSelect value={data.fontId} onChange={onFont} />
        </section>
        <Slider
          title="Font size"
          value={data.typeSize}
          metric={FONT_SIZE}
          format={(n) => SIZE_WORD[n] || `${n} pt`}
          low={`${FONT_SIZE.min} pt`}
          high={`${FONT_SIZE.max} pt`}
          minus={<span className="ks-dz-a is-sm">A</span>}
          plus={<span className="ks-dz-a">A</span>}
          onChange={(typeSize) => onStyle({ ...look, typeSize })}
        />
      </div>

      <p className="ks-tip">
        Your CV is <b>{pageCount} {pageCount === 1 ? "page" : "pages"}</b>.
        {pageCount > 1 ? " Smaller text or tighter spacing can bring it onto fewer pages." : " One page suits most roles."}
      </p>
    </div>
  );
}

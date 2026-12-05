"use client";

import { useEffect, useRef, useState } from "react";
import { ResumeSheet } from "./ResumeSheet";
import { MAX_SAMPLE_LEVEL, richSampleForTemplate, trimToFit, type FitBlock } from "@/lib/templateFit";
import type { TemplateId } from "@/lib/types";

/** Space kept clear above the bottom edge of the A4 page (≈ the page margin). */
const BOTTOM_CLEAR = 38;
const SETTLE_MS = 450;
const MAX_STEPS = 80;
/** A page whose content ends this far above the limit counts as underfilled. */
const UNDERFILL = 60;

declare global {
  interface Window {
    __fitDone?: boolean;
    __fitLog?: string[];
  }
}

/**
 * Renders a template with sample content trimmed to exactly one page — used
 * only to make the template pictures (`npm run template-images`). Sets
 * `window.__fitDone` once nothing runs past the bottom edge.
 */
export function FitResumeSheet({ templateId }: { templateId: TemplateId }) {
  const [level, setLevel] = useState(0);
  const [data, setData] = useState(() => richSampleForTemplate(templateId, 0));
  const [steps, setSteps] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.__fitDone = false;
    window.__fitLog ||= [];
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      await document.fonts?.ready;
      if (cancelled) return;
      const paper = rootRef.current?.querySelector<HTMLElement>(".paper");
      if (!paper) return;
      const box = paper.getBoundingClientRect();
      const limit = box.top + Math.min(box.height, 1123) - BOTTOM_CLEAR;
      const blocks: FitBlock[] = [];
      paper.querySelectorAll<HTMLElement>("*").forEach((el) => {
        if (el.children.length || el.closest(".page-no")) return;
        if (!el.textContent?.trim() && el.tagName !== "IMG") return;
        const rect = el.getBoundingClientRect();
        if (!rect.height) return;
        const holder = el.closest<HTMLElement>("[data-section]");
        const section = holder?.getAttribute("data-section") || "?";
        if (section === "details") return;
        blocks.push({ section, focus: holder?.getAttribute("data-focus") || "", top: rect.top, bottom: rect.bottom });
      });
      const next = steps < MAX_STEPS ? trimToFit(data, blocks, limit) : null;
      const lowest = blocks.reduce((max, block) => Math.max(max, block.bottom), 0);
      if (!next && steps === 0 && level < MAX_SAMPLE_LEVEL && lowest < limit - UNDERFILL) {
        // Fits with room to spare even at full sample: start again with more content.
        window.__fitLog?.push(`${templateId} level ${level + 1}`);
        setLevel(level + 1);
        setData(richSampleForTemplate(templateId, level + 1));
        return;
      }
      if (next) {
        window.__fitLog?.push(`${templateId} step ${steps + 1}`);
        setData(next);
        setSteps((count) => count + 1);
      } else {
        window.__fitDone = true;
        document.documentElement.dataset.fit = "done";
      }
    }, SETTLE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [data, steps, level, templateId]);

  return (
    <div ref={rootRef}>
      <ResumeSheet templateId={templateId} data={data} preview fill />
    </div>
  );
}

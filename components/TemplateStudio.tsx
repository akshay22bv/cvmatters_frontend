"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { DesignPanel } from "./studio/DesignPanel";
import { MyWebsiteCard } from "./MyWebsiteCard";
import { ResumeView } from "./ResumeSheet";
import { IconAiDots, IconArrowDown, IconArrowUp, IconCheck, IconDownload, IconEye, IconEyeOff, IconRedo, IconSpinner, IconUndo, IconUser, IconX, Logo } from "./icons";
import { DatePicker, DayPicker } from "./studio/DatePicker";
import { InlineEditor, type InlineEdit } from "./studio/InlineEditor";
import { SelectionTools } from "./studio/SelectionTools";
import {
  TEMPLATE_IMAGE_H,
  TEMPLATE_IMAGE_W,
  TEMPLATE_SEO,
  templateImagePath,
  type TemplateSeo,
} from "@/lib/templateSeo";
import {
  addEntry,
  addLine,
  addSkill,
  entryKind,
  fieldsFor,
  HINT_TEXTS,
  canGhost,
  hintFor,
  insertAfter,
  isListItem,
  isMultiline,
  moveEntry,
  norm,
  plain,
  readField,
  removeEntry,
  removeItem,
  shownAs,
  withHints,
  writeField,
  type FieldRef,
} from "@/lib/canvasFields";
import { backgroundBehind, boxFor, caretOffset, findSpot, spotAtPoint, textHost, typeOf, type Box, type Spot } from "@/lib/canvasDom";
import { resolveHiddenSections, resolveSectionOrder, toggleHiddenSection, type BodySectionId } from "@/lib/sectionOrder";
import { publicResumePath } from "@/lib/paths";
import { siteUrl } from "@/lib/site";
import { applyHeader, type FontId, type PanelId, type ResumeData, type TemplateId } from "@/lib/types";
import { CATALOG } from "@/lib/catalog";

export type StudioPublish = {
  resumeId: string | null;
  ownerKey: string;
  signedIn: boolean;
  slug: string | null;
  isPublic: boolean;
  beforeSave: () => Promise<unknown>;
  onSaved: (next: { slug: string | null; isPublic: boolean }) => void;
  onSignIn: () => void;
};

export type StudioHistory = { canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void };

/** The studio as the main desktop editor (not a dialog): its own app bar with AI, download and save state. */
export type StudioEmbedded = {
  saveState: "saved" | "saving" | "error" | "idle";
  aiOpen: boolean;
  onAskAi: () => void;
  downloading: boolean;
  onDownload: () => void;
  /** The finished CV on its own, full screen: no hints, toolbars or editing. Opens at the page being edited. */
  onPreview: (info: { page: number; zoom: number }) => void;
};

type Tool = "templates" | "design" | "sections";
type Filter = "all" | "one" | "two" | "photo";
type Target = { section: string; focus: string; slot: number };
type Editing = InlineEdit & { ref: FieldRef; section: string; focus: string };

const FILTERS: Array<{ id: Filter; label: string; test: (item: TemplateSeo) => boolean }> = [
  { id: "all", label: "All", test: () => true },
  { id: "one", label: "1 column", test: (item) => item.columns === "one" },
  { id: "two", label: "2 columns", test: (item) => item.columns === "two" },
  { id: "photo", label: "Photo", test: (item) => item.photo },
];

const SECTION_LABEL: Record<string, string> = {
  details: "Header",
  bio: "Summary",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  extras: "Extra section",
};

const PLACEHOLDER: Record<string, string> = {
  fullName: "Your name",
  title: "The role you are applying for",
  email: "Email",
  phone: "Phone",
  location: "City",
  pincode: "Pin code",
  linkedin: "LinkedIn",
  github: "GitHub",
  website: "Website",
  portfolio: "Portfolio",
  summary: "Why you’re a great fit for the role",
  role: "Job title",
  company: "Company name",
  bullet: "Highlight an accomplishment, using numbers if possible",
  degree: "Degree",
  school: "School or university",
  year: "Year",
  detail: "Details",
  extraTitle: "Section title",
  extraItem: "Add a line",
  skill: "Skill",
};

function placeholderFor(ref: FieldRef) {
  const hint = hintFor(ref);
  if (hint) return hint;
  if (ref.kind === "personal") return PLACEHOLDER[ref.key] || "";
  if (ref.kind === "exp" || ref.kind === "edu") return PLACEHOLDER[ref.key] || "";
  if (ref.kind === "summary") return PLACEHOLDER.summary;
  return PLACEHOLDER[ref.kind] || "";
}

const ZOOMS = [0.5, 0.67, 0.8, 1];
const PAGE_W = 794;
/** ResumeView pads its own width by 36px before fitting a page; matching it pins the scale to our zoom. */
const STAGE_PAD = 36;
/** A4 at 794px is 21cm wide: one ruler tick per centimetre. */
const RULER_CM = 21;
const TOOLS_W = 340;

function ToolIcon({ tool }: { tool: Tool }) {
  const common = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (tool === "templates") {
    return (
      <svg {...common}>
        <rect x="3.5" y="4" width="17" height="16" rx="2" />
        <path d="M3.5 9h17M9.5 9v11" />
      </svg>
    );
  }
  if (tool === "design") {
    return (
      <svg {...common}>
        <path d="M12 3.5a8.5 8.5 0 1 0 0 17V3.5Z" fill="currentColor" stroke="none" opacity="0.9" />
        <circle cx="12" cy="12" r="8.5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M8 20V5M4.5 8.5 8 5l3.5 3.5" />
      <path d="M16 4v15M12.5 15.5 16 19l3.5-3.5" />
    </svg>
  );
}

const TOOLS: Array<{ id: Tool; label: string; title: string; hint: string }> = [
  { id: "sections", label: "Rearrange", title: "Rearrange", hint: "Show, hide and reorder what goes on your CV." },
  { id: "templates", label: "Templates", title: "Templates", hint: "Switch layouts anytime. Your text stays exactly as it is." },
  { id: "design", label: "Design & Font", title: "Design & Font", hint: "Colour, typeface, text size and spacing." },
];

function Ruler({ zoom }: { zoom: number }) {
  const step = (PAGE_W * zoom) / RULER_CM;
  return (
    <div className="ks-ruler" style={{ width: PAGE_W * zoom }} aria-hidden="true">
      {Array.from({ length: RULER_CM + 1 }, (_, cm) => (
        <span key={cm} className={cm % 5 === 0 ? "ks-tick is-major" : "ks-tick"} style={{ left: cm * step }}>
          {cm % 5 === 0 ? <b>{cm}</b> : null}
        </span>
      ))}
    </div>
  );
}

const refKey = (ref: FieldRef) => JSON.stringify(ref);

/**
 * Template & design on desktop, laid out like a design canvas: an icon rail,
 * a tool flyout, and the CV on a dotted canvas you edit in place. Click any
 * text on the page to type over it; select a job or school for the entry
 * toolbar (add, reorder, dates, delete). Mobile keeps TemplateDialog's layout.
 */
export function TemplateStudio({
  templateId,
  data,
  previewData,
  sample,
  onSample,
  onClose,
  onTemplate,
  onFont,
  onAccent,
  onStyle,
  onData,
  onEditSection,
  publish,
  history,
  embedded,
}: {
  templateId: TemplateId;
  data: ResumeData;
  previewData: ResumeData;
  sample: boolean;
  onSample: (next: boolean) => void;
  onClose?: () => void;
  onTemplate: (id: TemplateId) => void;
  onFont: (id: FontId) => void;
  onAccent: (hex: string | undefined) => void;
  onStyle: (look: Pick<ResumeData, "typeSize" | "spacing" | "leading">) => void;
  onData?: (next: ResumeData) => void;
  onEditSection?: (section: PanelId, focusId?: string) => void;
  publish?: StudioPublish;
  history?: StudioHistory;
  embedded?: StudioEmbedded;
}) {
  const [tool, setTool] = useState<Tool | null>(embedded ? null : "templates");
  const [filter, setFilter] = useState<Filter>("all");
  const [zoomPick, setZoomPick] = useState<number | null>(null);
  const [fitZoom, setFitZoom] = useState(1);
  const [hover, setHover] = useState<{ box: Box; section: string; key: string } | null>(null);
  const [selected, setSelected] = useState<Target | null>(null);
  const [selBox, setSelBox] = useState<Box | null>(null);
  const [edit, setEdit] = useState<Editing | null>(null);
  /** The date picker opened from a date (or its calendar icon) on the page. */
  const [datePop, setDatePop] = useState<{ section: string; focus: string; top: number; left: number; initial: "start" | "end" } | null>(null);
  const [pending, setPending] = useState<{ ref: FieldRef; section: string; focus: string; selectAll: boolean } | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [pageCount, setPageCount] = useState(1);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [innerW, setInnerW] = useState(1000);
  /** The toolbar's real width and the part of the canvas on screen, so the toolbar never runs off an edge. */
  const [toolsW, setToolsW] = useState(TOOLS_W);
  const [view, setView] = useState({ left: 0, right: 1000, top: 0 });

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const currentRef = useRef<HTMLButtonElement | null>(null);
  const toastTimer = useRef<number | null>(null);
  const tickRef = useRef(0);
  const dataRef = useRef(data);
  dataRef.current = data;
  /** What the canvas draws: your CV with grey hints in every empty field (sample text when previewing). */
  const canvasData = useMemo(() => (sample ? previewData : applyHeader(withHints(data))), [sample, previewData, data]);
  const viewRef = useRef(canvasData);
  viewRef.current = canvasData;

  const zoom = zoomPick ?? fitZoom;
  const canEdit = Boolean(onData) && !sample;
  const fullName = data.personal.fullName.trim();
  const live = Boolean(publish?.isPublic && publish.slug);
  const liveUrl = publish?.slug ? siteUrl(publicResumePath(publish.slug)) : "";

  const onDataRef = useRef(onData);
  onDataRef.current = onData;

  const commit = useCallback(
    (next: ResumeData) => {
      dataRef.current = next;
      onData?.(next);
    },
    [onData],
  );

  const showToast = useCallback((text: string, undo?: () => void) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ text, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), 6000);
  }, []);
  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
  }, []);

  // Fit: the page fills the canvas width (Canva-style), capped at 100%.
  useLayoutEffect(() => {
    const node = canvasRef.current;
    if (!node) return;
    const measure = () => {
      // Room for the action column beside the page on both sides, so the page stays centred.
      const room = node.clientWidth - 168;
      setFitZoom(Math.max(0.5, Math.min(1, room / PAGE_W)));
      setInnerW(innerRef.current?.offsetWidth || node.clientWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  /* ── Geometry helpers ─────────────────────────────── */

  const innerRect = () => innerRef.current?.getBoundingClientRect() ?? new DOMRect();

  const toBox = useCallback((rect: DOMRect): Box => {
    const host = innerRect();
    return { top: rect.top - host.top, left: rect.left - host.left, width: rect.width, height: rect.height };
  }, []);

  const slots = () => Array.from(innerRef.current?.querySelectorAll<HTMLElement>(".ks-paper .page-stack .page-slot") ?? []);
  /** The page being edited: the selection's page, else the one filling most of the screen. */
  const currentPage = () => {
    if (selected) return selected.slot;
    const seen = canvasRef.current?.getBoundingClientRect();
    if (!seen) return 0;
    let best = 0;
    let most = -1;
    slots().forEach((node, index) => {
      const r = node.getBoundingClientRect();
      const shown = Math.min(r.bottom, seen.bottom) - Math.max(r.top, seen.top);
      if (shown > most) {
        most = shown;
        best = index;
      }
    });
    return best;
  };

  /** Elements making up a selection: every piece of the entry on one page, or the section block. */
  const partsOf = useCallback((target: { section: string; focus: string }, slotIndex?: number) => {
    const inner = innerRef.current;
    if (!inner) return [] as HTMLElement[];
    const selector = target.focus
      ? `[data-focus="${CSS.escape(target.focus)}"]`
      : `[data-section="${CSS.escape(target.section)}"]`;
    const all = Array.from(inner.querySelectorAll<HTMLElement>(`.ks-paper .page-stack ${selector}`));
    // Drop nested matches so the union is the outermost pieces.
    const outer = all.filter((el) => !all.some((other) => other !== el && other.contains(el)));
    if (slotIndex === undefined) return outer;
    const slotEls = slots();
    const inSlot = outer.filter((el) => slotEls[slotIndex]?.contains(el));
    return inSlot.length ? inSlot : outer.filter((el) => el.closest(".page-slot") === outer[0]?.closest(".page-slot"));
  }, []);

  const unionBox = useCallback(
    (els: HTMLElement[]): Box | null => {
      if (!els.length) return null;
      let top = Infinity;
      let left = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      for (const el of els) {
        const rect = el.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        top = Math.min(top, rect.top);
        left = Math.min(left, rect.left);
        right = Math.max(right, rect.right);
        bottom = Math.max(bottom, rect.bottom);
      }
      if (!Number.isFinite(top)) return null;
      return toBox(new DOMRect(left, top, right - left, bottom - top));
    },
    [toBox],
  );

  /** Which block a pointer event is over (section + entry), or null. */
  const blockAt = (el: EventTarget | null) => {
    // Icons are SVG elements, not HTML ones; a click on one still belongs to its block.
    if (!(el instanceof Element)) return null;
    const stack = el.closest(".ks-paper .page-stack");
    if (!stack) return null;
    const block = el.closest<HTMLElement>("[data-section]");
    const section = block?.getAttribute("data-section") || "";
    if (!block || !SECTION_LABEL[section]) return null;
    const holder = el.closest<HTMLElement>("[data-focus]");
    let focus = holder && block.contains(holder) ? holder.getAttribute("data-focus") || "" : block.getAttribute("data-focus") || "";
    // A section heading selects the whole section (except a custom section, whose heading is its own entry).
    const heading = el.closest("h1, h2, h3, [role='presentation']");
    if (heading && block.contains(heading) && section !== "extras" && section !== "details") focus = "";
    const slot = slots().findIndex((node) => node.contains(el));
    return { block, section, focus: entryKind(section) ? focus : "", slot: Math.max(0, slot) };
  };

  useLayoutEffect(() => {
    if (!selBox) return;
    const measure = () => {
      const inner = innerRef.current;
      const canvas = canvasRef.current;
      if (!inner || !canvas) return;
      const box = inner.getBoundingClientRect();
      const seen = canvas.getBoundingClientRect();
      setView((was) => {
        const next = { left: seen.left - box.left, right: seen.right - box.left, top: seen.top - box.top };
        return Math.abs(next.left - was.left) + Math.abs(next.right - was.right) + Math.abs(next.top - was.top) < 1 ? was : next;
      });
      const bar = inner.querySelector<HTMLElement>(".ks-tools");
      if (bar && Math.abs(bar.offsetWidth - toolsW) > 1) setToolsW(bar.offsetWidth);
    };
    measure();
    const scroller = canvasRef.current?.querySelector(".ks-scroll");
    scroller?.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      scroller?.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  });

  /* ── Inline editing ───────────────────────────────── */

  const beginEdit = useCallback(
    (ref: FieldRef, section: string, focus: string, spot: Spot, caret: number) => {
      const { style, line } = typeOf(textHost(spot));
      const box = boxFor(spot, innerRect(), isMultiline(ref), line);
      // A stray leading space is collapsed on the page; drop it so the caret matches the letters.
      const raw = readField(dataRef.current, ref);
      if (!isMultiline(ref) && raw !== raw.trimStart()) {
        const next = writeField(dataRef.current, ref, raw.trimStart());
        dataRef.current = next;
        onDataRef.current?.(next);
        caret = Math.max(-1, Math.min(caret, raw.trimStart().length));
      }
      tickRef.current += 1;
      setEdit({
        key: refKey(ref),
        ref,
        section,
        focus,
        box,
        type: typeFor(ref, style),
        bg: backgroundBehind(spot.host),
        multiline: isMultiline(ref),
        caret,
        tick: tickRef.current,
        ghost: canGhost(ref, readField(dataRef.current, ref)),
      });
    },
    [],
  );

  const rootsFor = useCallback(
    (section: string, focus: string) => {
      const els = partsOf({ section, focus });
      if (els.length) return els;
      return partsOf({ section, focus: "" });
    },
    [partsOf],
  );

  /** Start editing a field once it is on the page (new entries, Enter for a new bullet). */
  useLayoutEffect(() => {
    if (!pending) return;
    const frame = requestAnimationFrame(() => {
      const value = readField(dataRef.current, pending.ref);
      const spot = findSpot(rootsFor(pending.section, pending.focus), shownAs(pending.ref, readField(viewRef.current, pending.ref)));
      if (spot) beginEdit(pending.ref, pending.section, pending.focus, spot, pending.selectAll && value ? -1 : value.length);
      setPending(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pending, canvasData, rootsFor, beginEdit]);

  /** Keep the editor glued to its text as the page re-flows. */
  useLayoutEffect(() => {
    if (!edit) return;
    const frame = requestAnimationFrame(() => {
      const host = innerRect();
      const spot = findSpot(rootsFor(edit.section, edit.focus), shownAs(edit.ref, readField(viewRef.current, edit.ref)), { x: host.left + edit.box.left, y: host.top + edit.box.top });
      if (!spot) return;
      const { style: raw, line } = typeOf(textHost(spot));
      const box = boxFor(spot, host, edit.multiline, line);
      const style = typeFor(edit.ref, raw);
      setEdit((current) => {
        if (!current || current.key !== edit.key) return current;
        const wraps = current.multiline || box.wrap || current.box.wrap;
        const moved =
          Math.abs(current.box.top - box.top) > 0.5 ||
          Math.abs(current.box.left - box.left) > 0.5 ||
          Boolean(current.box.wrap) !== Boolean(box.wrap) ||
          (wraps && Math.abs(current.box.width - box.width) > 0.5);
        const restyled = current.type.fontSize !== style.fontSize || current.type.color !== style.color || current.type.fontFamily !== style.fontFamily;
        if (!moved && !restyled) return current;
        return { ...current, box, type: style, bg: backgroundBehind(spot.host), ghost: canGhost(current.ref, readField(dataRef.current, current.ref)) };
      });
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-measure after every page change
  }, [canvasData, templateId, zoom, edit?.key]);

  /** The upper-cased name is drawn from data; the editor shows it the same way. */
  function typeFor(ref: FieldRef, style: CSSProperties): CSSProperties {
    if (ref.kind === "personal" && ref.key === "fullName" && dataRef.current.header?.upper) return { ...style, textTransform: "uppercase" };
    return style;
  }

  const editRef = useRef<Editing | null>(null);
  editRef.current = edit;
  /** Leave the field; an emptied bullet / line / skill is removed rather than left blank. */
  const finishEdit = useCallback(() => {
    const current = editRef.current;
    if (current && isListItem(current.ref) && !readField(dataRef.current, current.ref).trim()) {
      const removed = removeItem(dataRef.current, current.ref);
      if (removed) commit(removed.data);
    }
    setEdit(null);
  }, [commit]);

  const editValue = edit ? readField(data, edit.ref) : "";

  const onEditKey = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (!edit) return;
    event.stopPropagation();
    const ref = edit.ref;
    const value = event.currentTarget.value;
    if (event.key === "Escape") {
      event.preventDefault();
      finishEdit();
      return;
    }
    if (event.key === "Enter" && !event.shiftKey) {
      if (isListItem(ref)) {
        event.preventDefault();
        const caret = event.currentTarget.selectionStart ?? value.length;
        const head = value.slice(0, caret);
        const tail = value.slice(caret);
        const split = insertAfter(writeField(dataRef.current, ref, head), ref, tail);
        if (!split) return;
        commit(split.data);
        // Keep typing on the new line right away, just under this one.
        tickRef.current += 1;
        setEdit({
          ...edit,
          key: refKey(split.ref),
          ref: split.ref,
          box: { ...edit.box, top: edit.box.top + edit.box.height + 2 },
          caret: 0,
          tick: tickRef.current,
        });
        return;
      }
      if (!edit.multiline) {
        event.preventDefault();
        finishEdit();
        return;
      }
    }
    if (event.key === "Backspace" && value === "" && isListItem(ref)) {
      event.preventDefault();
      const removed = removeItem(dataRef.current, ref);
      if (!removed) return;
      commit(removed.data);
      if (removed.prev) setPending({ ref: removed.prev, section: edit.section, focus: edit.focus, selectAll: false });
      setEdit(null);
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      const order = fieldsFor(viewRef.current, edit.section, edit.focus).filter((item) => readField(viewRef.current, item).trim());
      const at = order.findIndex((item) => refKey(item) === edit.key);
      const next = order[at + (event.shiftKey ? -1 : 1)];
      // Hop straight to the next field (no focus gap, so fast typing isn't lost).
      const spot = next ? findSpot(rootsFor(edit.section, edit.focus), shownAs(next, readField(viewRef.current, next))) : null;
      if (next && spot) beginEdit(next, edit.section, edit.focus, spot, readField(dataRef.current, next) ? -1 : 0);
      else finishEdit();
    }
  };

  /* ── Selection box ─────────────────────────────────── */

  useLayoutEffect(() => {
    if (!selected) {
      setSelBox(null);
      return;
    }
    let frame = 0;
    const sync = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setSelBox(unionBox(partsOf(selected, selected.slot)));
        setPageCount(Math.max(1, slots().length));
      });
    };
    sync();
    const inner = innerRef.current;
    const observer = new ResizeObserver(sync);
    if (inner) observer.observe(inner);
    const settle = window.setTimeout(sync, 260);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.clearTimeout(settle);
    };
  }, [selected, canvasData, templateId, zoom, partsOf, unionBox]);

  // A removed entry can't stay selected.
  useEffect(() => {
    if (!selected?.focus) return;
    const kind = entryKind(selected.section);
    if (!kind) return;
    const exists = kind === "experience" ? data.experience.some((item) => item.id === selected.focus) : kind === "education" ? data.education.some((item) => item.id === selected.focus) : (data.extras || []).some((item) => item.id === selected.focus);
    if (!exists) setSelected(null);
  }, [data, selected]);

  // Page count for the status pill.
  useEffect(() => {
    const id = window.setTimeout(() => setPageCount(Math.max(1, slots().length)), 320);
    return () => window.clearTimeout(id);
  }, [canvasData, templateId, zoom]);

  useEffect(() => {
    setHover(null);
    setDatePop(null);
  }, [templateId, zoom]);

  // Grey the hint text on the canvas without touching the template DOM (CSS Custom Highlight API).
  useEffect(() => {
    type HighlightCtor = new (...ranges: Range[]) => unknown;
    const registry = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
    const Ctor = (globalThis as unknown as { Highlight?: HighlightCtor }).Highlight;
    if (!registry || !Ctor) return;
    if (sample) {
      registry.delete("ks-hint");
      return;
    }
    const hints = [...HINT_TEXTS].sort((a, b) => b.length - a.length);
    const SEP = /[|·•,–—\-]/;
    const paint = () => {
      const stack = innerRef.current?.querySelector(".ks-paper .page-stack");
      if (!stack) return;
      const ranges: Range[] = [];
      const walker = document.createTreeWalker(stack, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
        const text = node.data;
        for (const hint of hints) {
          let from = 0;
          for (;;) {
            const at = text.indexOf(hint, from);
            if (at < 0) break;
            const before = text.slice(0, at).trimEnd();
            const after = text.slice(at + hint.length).trimStart();
            const okBefore = !before || SEP.test(before[before.length - 1]);
            const okAfter = !after || SEP.test(after[0]);
            if (okBefore && okAfter) {
              const range = document.createRange();
              range.setStart(node, at);
              range.setEnd(node, at + hint.length);
              ranges.push(range);
            }
            from = at + hint.length;
          }
        }
      }
      registry.set("ks-hint", new Ctor(...ranges));
    };
    const timers = [30, 200, 600].map((ms) => window.setTimeout(paint, ms));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [canvasData, templateId, zoom, sample]);
  useEffect(() => () => {
    (CSS as unknown as { highlights?: Map<string, unknown> }).highlights?.delete("ks-hint");
  }, []);

  useEffect(() => {
    if (tool !== "templates") return;
    const frame = requestAnimationFrame(() => currentRef.current?.scrollIntoView({ block: "nearest" }));
    return () => cancelAnimationFrame(frame);
  }, [tool, filter]);

  // Esc peels one layer at a time; Cmd/Ctrl+Z undoes outside text fields.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]");
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z" && !typing && history) {
        event.preventDefault();
        if (event.shiftKey) history.onRedo();
        else history.onUndo();
        return;
      }
      if (event.key !== "Escape") return;
      if (publishOpen) setPublishOpen(false);
      else if (datePop) setDatePop(null);
      else if (edit) setEdit(null);
      else if (selected) setSelected(null);
      else if (!embedded) onClose?.();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [publishOpen, datePop, edit, selected, onClose, history, embedded]);

  /* ── Canvas pointer ────────────────────────────────── */

  const onCanvasMove = (event: ReactMouseEvent) => {
    const hit = blockAt(event.target);
    if (!hit) {
      if (hover) setHover(null);
      return;
    }
    const key = `${hit.section}|${hit.focus}|${hit.slot}`;
    if (hover?.key === key) return;
    const box = unionBox(partsOf(hit, hit.slot));
    if (box) setHover({ box, section: hit.section, key });
  };

  /** Open the date picker under a rect on the page (canvas content coordinates). */
  const openDates = (section: string, focus: string, rect: DOMRect, initial: "start" | "end") => {
    const host = innerRect();
    const width = 300;
    const left = Math.max(8, Math.min(rect.left - host.left, host.width - width - 8));
    setEdit(null);
    setDatePop({ section, focus, top: rect.bottom - host.top + 8, left, initial });
  };

  const onCanvasClick = (event: ReactMouseEvent) => {
    const el = event.target as Element;
    if (el.closest(".ks-tools, .ks-edit, .ks-add, .ks-dp-pop")) return;
    setDatePop(null);
    const hit = blockAt(el);
    if (!hit) {
      setSelected(null);
      setEdit(null);
      return;
    }
    event.preventDefault(); // links on the page (mailto:, tel:) must not navigate
    const target: Target = { section: hit.section, focus: hit.focus, slot: hit.slot };
    const same = selected && selected.section === target.section && selected.focus === target.focus;
    if (!same) setSelected(target);

    if (!canEdit) return;
    const refs = fieldsFor(canvasData, hit.section, hit.focus);
    const candidates = refs.map((ref) => ({ key: refKey(ref), shown: shownAs(ref, readField(canvasData, ref)) })).filter((item) => item.shown.length);
    // Start from the nearest HTML element: an icon's <svg> or <path> holds no text of its own.
    const htmlTarget = el instanceof HTMLElement ? el : el.closest<HTMLElement>("*:not(svg):not(svg *)") ?? hit.block;
    const found = spotAtPoint(htmlTarget, hit.block, event.clientX, event.clientY, candidates);
    const dated = hit.section === "experience" || hit.section === "education";
    if (!found) {
      // A calendar icon, or "present", next to a date opens the date picker; another icon edits the field beside it.
      const icon = el.closest("svg");
      const row = (icon?.parentElement ?? htmlTarget) as HTMLElement;
      const rowText = norm(row.textContent || "");
      const job = hit.section === "experience" ? canvasData.experience.find((item) => item.id === hit.focus) : undefined;
      const school = hit.section === "education" ? canvasData.education.find((item) => item.id === hit.focus) : undefined;
      const dateText = job ? [job.start, job.end, job.current ? "present" : ""] : school ? [school.year] : [];
      if (dated && hit.focus && dateText.some((text) => text && rowText.toLowerCase().includes(norm(text).toLowerCase()))) {
        openDates(hit.section, hit.focus, row.getBoundingClientRect(), school || /present/i.test(norm(el.textContent || "")) ? "end" : "start");
        return;
      }
      if (icon) {
        const beside = candidates.find((item) => item.shown.some((text) => rowText.includes(text)));
        const ref = beside && refs.find((item) => refKey(item) === beside.key);
        const spot = ref && findSpot([row], shownAs(ref, readField(canvasData, ref)));
        if (ref && spot) {
          if (ref.kind === "personal" && ref.key === "dob") openDates(hit.section, "dob", row.getBoundingClientRect(), "start");
          else beginEdit(ref, hit.section, hit.focus, spot, readField(data, ref).length);
          return;
        }
      }
      setEdit(null);
      return;
    }
    const ref = refs.find((item) => refKey(item) === found.key);
    if (!ref) return;
    // Dates are picked, not typed.
    if (ref.kind === "personal" && ref.key === "dob") {
      openDates(hit.section, "dob", found.spot.range.getBoundingClientRect(), "start");
      return;
    }
    if ((ref.kind === "exp" && (ref.key === "start" || ref.key === "end")) || (ref.kind === "edu" && ref.key === "year")) {
      const rect = found.spot.range.getBoundingClientRect();
      openDates(hit.section, hit.focus, rect, ref.kind === "edu" || ref.key === "end" ? "end" : "start");
      return;
    }
    const raw = readField(data, ref);
    let caret = raw.length;
    if (!raw.trim()) caret = 0;
    else if (plain(raw) === raw) {
      const at = caretOffset(found.spot.host, event.clientX, event.clientY);
      const pre = document.createRange();
      pre.setStart(found.spot.host, 0);
      pre.setEnd(found.spot.range.startContainer, found.spot.range.startOffset);
      const offset = at - pre.toString().length;
      if (at >= 0 && offset >= 0) caret = Math.min(raw.length, offset);
    }
    beginEdit(ref, hit.section, hit.focus, found.spot, caret);
  };

  /* ── Entry actions ─────────────────────────────────── */

  const addFor = (target: Target | null): (() => void) | null => {
    if (!target || !onData) return null;
    const kind = entryKind(target.section);
    if (target.section === "skills") {
      return () => {
        const next = addSkill(dataRef.current);
        commit(next.data);
        setPending({ ref: next.ref, section: "skills", focus: "", selectAll: false });
      };
    }
    if (target.section === "extras" && target.focus) {
      return () => {
        const next = addLine(dataRef.current, "extras", target.focus);
        if (!next) return;
        commit(next.data);
        setPending({ ref: next.ref, section: "extras", focus: target.focus, selectAll: false });
      };
    }
    if (!kind) return null;
    return () => {
      const next = addEntry(dataRef.current, kind, target.focus || undefined);
      const shown = kind === "extras" ? next.data : { ...next.data, hiddenSections: resolveHiddenSections(next.data).filter((id) => id !== kind) };
      commit(shown);
      setSelected({ section: target.section, focus: next.id, slot: target.slot });
      setPending({ ref: next.first, section: target.section, focus: next.id, selectAll: false });
    };
  };

  const moveSelected = (dir: -1 | 1) => {
    const kind = selected && entryKind(selected.section);
    if (!kind || !selected?.focus) return;
    setEdit(null);
    commit(moveEntry(dataRef.current, kind, selected.focus, dir));
  };

  const deleteSelected = () => {
    const kind = selected && entryKind(selected.section);
    if (!kind || !selected?.focus) return;
    const before = dataRef.current;
    setEdit(null);
    commit(removeEntry(before, kind, selected.focus));
    setSelected(null);
    showToast(kind === "experience" ? "Role deleted" : kind === "education" ? "School deleted" : "Section deleted", () => commit(before));
  };

  /** Select a whole section on the canvas and scroll it into view. */
  const focusSection = (section: string) => {
    setEdit(null);
    const first = partsOf({ section, focus: "" })[0];
    const slot = first ? Math.max(0, slots().findIndex((node) => node.contains(first))) : 0;
    setSelected({ section, focus: "", slot });
    first?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  /* ── Side panel ────────────────────────────────────── */

  const toggleSection = (id: BodySectionId) => {
    if (!onData) return;
    const wasHidden = resolveHiddenSections(data).includes(id);
    const before = data;
    commit({ ...data, hiddenSections: toggleHiddenSection(data, id) });
    if (!wasHidden) {
      setSelected(null);
      setEdit(null);
      showToast(`${SECTION_LABEL[id]} hidden from your CV`, () => commit(before));
    }
  };

  const moveSection = (id: BodySectionId, dir: -1 | 1) => {
    if (!onData) return;
    const order = resolveSectionOrder(data);
    const from = order.indexOf(id);
    const to = from + dir;
    if (from < 0 || to < 0 || to >= order.length) return;
    const next = [...order];
    [next[from], next[to]] = [next[to], next[from]];
    commit({ ...data, sectionOrder: next });
  };

  const stepZoom = (dir: -1 | 1) => {
    const now = zoom;
    const next = dir > 0 ? ZOOMS.find((value) => value > now + 0.01) : [...ZOOMS].reverse().find((value) => value < now - 0.01);
    if (next) setZoomPick(next);
  };

  const shown = useMemo(() => {
    const test = FILTERS.find((item) => item.id === filter)?.test ?? (() => true);
    return TEMPLATE_SEO.filter(test);
  }, [filter]);
  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((item) => [item.id, TEMPLATE_SEO.filter(item.test).length])) as Record<Filter, number>,
    [],
  );

  const activeTool = TOOLS.find((item) => item.id === tool) ?? null;
  const hiddenNow = resolveHiddenSections(data);
  const order = resolveSectionOrder(data);
  const addSelected = addFor(selected);

  // Toolbar sits above the selection, centred; popovers stay inside the canvas.
  // Toolbar sits above the selection (below it when there is no room on screen above), centred on it but
  // kept inside the visible canvas; popovers under it stay on screen too.
  const visLeft = Math.max(0, view.left) + 8;
  const visRight = Math.min(innerW, view.right) - (embedded || publish ? 72 : 8);
  const toolsTop = selBox ? (selBox.top - 54 >= view.top + 4 ? selBox.top - 54 : selBox.top + selBox.height + 10) : 0;
  const toolsCenter = selBox
    ? Math.max(visLeft + toolsW / 2, Math.min(selBox.left + selBox.width / 2, visRight - toolsW / 2))
    : 0;
  const popLeft = selBox ? Math.max(visLeft, Math.min(toolsCenter - TOOLS_W / 2, visRight - TOOLS_W)) - toolsCenter : 0;

  let panel: ReactNode = null;
  if (tool === "templates") {
    panel = (
      <>
        <div className="ks-seg" role="group" aria-label="Filter templates">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={filter === item.id ? "is-on" : ""}
              aria-pressed={filter === item.id}
              aria-label={`${item.label}, ${counts[item.id]} templates`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <ul className="ks-grid" role="listbox" aria-label="Resume templates">
          {shown.map((item, index) => {
            const current = item.id === templateId;
            return (
              <li key={item.id}>
                <button
                  ref={current ? currentRef : undefined}
                  type="button"
                  role="option"
                  aria-selected={current}
                  aria-label={`${item.name}: ${item.columns === "two" ? "two columns" : "one column"}${item.photo ? ", with photo" : ""}`}
                  className={current ? "ks-card is-current" : "ks-card"}
                  onClick={() => {
                    if (current) return;
                    setEdit(null);
                    onTemplate(item.id);
                    showToast(`Switched to ${item.name}. Your content came with you.`);
                  }}
                >
                  <span className="ks-shot">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={templateImagePath(item)} alt="" width={TEMPLATE_IMAGE_W} height={TEMPLATE_IMAGE_H} loading={index < 6 ? "eager" : "lazy"} decoding="async" draggable={false} />
                    {current ? (
                      <span className="ks-check" aria-hidden="true">
                        <IconCheck />
                      </span>
                    ) : null}
                  </span>
                  <span className="ks-name">{item.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </>
    );
  } else if (tool === "design") {
    panel = <DesignPanel data={data} pageCount={pageCount} onAccent={onAccent} onFont={onFont} onStyle={onStyle} />;
  } else if (tool === "sections") {
    panel = (
      <div className="ks-stack">
        <section className="ks-block">
          <h4>On the page</h4>
          <ol className="ks-sections">
            {order.map((id, index) => {
              const hidden = hiddenNow.includes(id);
              return (
                <li key={id} className={hidden ? "is-hidden" : undefined}>
                  <span className="ks-sec-name">{SECTION_LABEL[id]}</span>
                  <span className="ks-sec-acts">
                    {onData ? (
                      <>
                        <button type="button" aria-label={`Move ${SECTION_LABEL[id]} up`} disabled={index === 0} onClick={() => moveSection(id, -1)}>
                          <IconArrowUp />
                        </button>
                        <button type="button" aria-label={`Move ${SECTION_LABEL[id]} down`} disabled={index === order.length - 1} onClick={() => moveSection(id, 1)}>
                          <IconArrowDown />
                        </button>
                        <button type="button" aria-label={hidden ? `Show ${SECTION_LABEL[id]}` : `Hide ${SECTION_LABEL[id]}`} aria-pressed={!hidden} onClick={() => toggleSection(id)}>
                          {hidden ? <IconEyeOff /> : <IconEye />}
                        </button>
                      </>
                    ) : null}
                    {!hidden ? (
                      <button type="button" className="ks-sec-edit" onClick={() => focusSection(id)}>
                        Find
                      </button>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
        {onData ? (
          <section className="ks-block">
            <h4>Add to your CV</h4>
            <div className="ks-add-row">
              <button type="button" onClick={() => addFor({ section: "experience", focus: "", slot: 0 })?.()}>+ Role</button>
              <button type="button" onClick={() => addFor({ section: "education", focus: "", slot: 0 })?.()}>+ School</button>
              <button type="button" onClick={() => addFor({ section: "skills", focus: "", slot: 0 })?.()}>+ Skill</button>
              <button type="button" onClick={() => addFor({ section: "extras", focus: "", slot: 0 })?.()}>+ Section</button>
            </div>
          </section>
        ) : null}
        <p className="ks-tip">Tip: click any text on the page to type over it. Enter adds a new bullet, Tab jumps to the next field.</p>
      </div>
    );
  }

  return (
    <div className={embedded ? "ks is-embedded" : "ks"} role={embedded ? "region" : "dialog"} aria-modal={embedded ? undefined : true} aria-labelledby="ks-title">
      <header className="ks-top">
        <div className="ks-top-start">
          {embedded ? (
            <Link href="/" className="ks-logo" aria-label="CV Matters home">
              <Logo />
            </Link>
          ) : null}
          <h2 id="ks-title" className="ks-doc">
            {fullName ? (
              <>
                {fullName}
                <span>’s CV</span>
              </>
            ) : (
              "Your draft"
            )}
          </h2>
          <span className={live ? "ks-badge is-live" : "ks-badge"}>{live ? "Live" : "Draft"}</span>
          {embedded && embedded.saveState !== "idle" ? (
            <span className={`ks-save is-${embedded.saveState}`} role="status" aria-live="polite">
              {embedded.saveState === "saving" ? "Saving…" : embedded.saveState === "error" ? "Not saved" : "Saved"}
            </span>
          ) : null}
        </div>

        <nav className="ks-tabs" aria-label="Editor tools">
          {embedded ? (
            <>
              <button type="button" className={embedded.aiOpen ? "ks-tab is-on" : "ks-tab"} aria-expanded={embedded.aiOpen} onClick={embedded.onAskAi}>
                <IconAiDots size={17} />
                <span>AI Assistant</span>
              </button>
              <span className="ks-tab-rule" aria-hidden="true" />
            </>
          ) : null}
          {TOOLS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={tool === item.id ? "ks-tab is-on" : "ks-tab"}
              aria-pressed={tool === item.id}
              aria-controls="ks-panel"
              title={item.hint}
              onClick={() => setTool((current) => (current === item.id ? null : item.id))}
            >
              <ToolIcon tool={item.id} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="ks-top-end">
          {embedded ? null : (
            <div className="ks-seg" role="group" aria-label="Preview content">
              <button type="button" className={!sample ? "is-on" : ""} aria-pressed={!sample} onClick={() => onSample(false)}>
                My content
              </button>
              <button
                type="button"
                className={sample ? "is-on" : ""}
                aria-pressed={sample}
                onClick={() => {
                  setEdit(null);
                  onSample(true);
                }}
              >
                Sample
              </button>
            </div>
          )}
          {history ? (
            <span className="ks-history" role="group" aria-label="Undo and redo">
              <button type="button" aria-label="Undo" title="Undo (⌘Z)" disabled={!history.canUndo} onClick={history.onUndo}>
                <IconUndo />
              </button>
              <button type="button" aria-label="Redo" title="Redo (⇧⌘Z)" disabled={!history.canRedo} onClick={history.onRedo}>
                <IconRedo />
              </button>
            </span>
          ) : null}
          {embedded ? (
            <Link href="/profile" className="ks-profile" aria-label="Profile and sharing" title="Profile and sharing">
              <IconUser />
            </Link>
          ) : (
            <button type="button" className="ks-done" onClick={onClose}>
              Done
            </button>
          )}
        </div>
      </header>

      <div className={tool ? "ks-body has-panel" : "ks-body"}>
        {activeTool ? (
          <aside className="ks-panel" id="ks-panel" aria-label={activeTool.title} key={activeTool.id}>
            <div className="ks-panel-head">
              <div>
                <h3>{activeTool.title}</h3>
              </div>
              <button type="button" className="ks-icon-btn" aria-label="Close panel" onClick={() => setTool(null)}>
                <IconX />
              </button>
            </div>
            <div className="ks-panel-body">{panel}</div>
          </aside>
        ) : null}

        <section className="ks-canvas" ref={canvasRef} aria-label="Your CV canvas" onMouseLeave={() => setHover(null)}>
          <div className="ks-scroll">
            <div className={canEdit ? "ks-inner can-edit" : "ks-inner"} ref={innerRef} onMouseMove={onCanvasMove} onClick={onCanvasClick}>
              <Ruler zoom={zoom} />
              <div className="ks-paper" style={{ width: PAGE_W * zoom + STAGE_PAD }}>
                <ResumeView templateId={templateId} data={canvasData} />
              </div>

              {hover && hover.key !== (selected ? `${selected.section}|${selected.focus}|${selected.slot}` : "") ? (
                <div className="ks-hover" style={hover.box} aria-hidden="true">
                  <span>{SECTION_LABEL[hover.section]}</span>
                </div>
              ) : null}

              {selected && selBox ? (
                <>
                  <div className={edit ? "ks-sel is-editing" : "ks-sel"} style={selBox} aria-hidden="true" />
                  <SelectionTools
                    key={`${selected.section}|${selected.focus}`}
                    section={selected.section}
                    focus={selected.focus}
                    data={data}
                    sample={sample}
                    canEdit={canEdit}
                    hasPhoto={Boolean(CATALOG.find((item) => item.id === templateId)?.photo)}
                    onNotice={(text) => showToast(text)}
                    style={{ top: toolsTop, left: toolsCenter }}
                    popLeft={popLeft}
                    onSample={() => onSample(false)}
                    onAdd={addSelected}
                    onMove={moveSelected}
                    onDelete={deleteSelected}
                    onData={commit}
                    onEditSection={onEditSection}
                    onHideSection={(id) => toggleSection(id)}
                    onTemplate={() => setTool("templates")}
                  />
                  {/* Adding lives in the toolbar ("+ Entry"); a floating + on the frame covered the last line of text. */}
                </>
              ) : null}

              {datePop && canEdit ? (() => {
                const job = datePop.section === "experience" ? data.experience.find((item) => item.id === datePop.focus) : undefined;
                const school = datePop.section === "education" ? data.education.find((item) => item.id === datePop.focus) : undefined;
                if (datePop.focus === "dob" && !job && !school) {
                  return (
                    <div className="ks-dp-pop" style={{ top: datePop.top, left: datePop.left }} role="dialog" aria-label="Date of birth" onMouseDown={(event) => event.stopPropagation()}>
                      <div className="ks-dp-head">
                        <strong>Date of birth</strong>
                        <button type="button" className="ks-icon-btn" aria-label="Close date of birth" onClick={() => setDatePop(null)}>
                          <IconX />
                        </button>
                      </div>
                      <DayPicker
                        value={data.personal.dob || ""}
                        onPick={(dob) => {
                          commit({ ...dataRef.current, personal: { ...dataRef.current.personal, dob } });
                          setDatePop(null);
                        }}
                      />
                    </div>
                  );
                }
                if (!job && !school) return null;
                return (
                  <div className="ks-dp-pop" style={{ top: datePop.top, left: datePop.left }} role="dialog" aria-label="Pick dates" onMouseDown={(event) => event.stopPropagation()}>
                    <div className="ks-dp-head">
                      <strong>{job ? "Dates" : "Years"}</strong>
                      <button type="button" className="ks-icon-btn" aria-label="Close dates" onClick={() => setDatePop(null)}>
                        <IconX />
                      </button>
                    </div>
                    <DatePicker
                      key={`${datePop.focus}|${datePop.initial}`}
                      initial={datePop.initial}
                      job={job ? { start: job.start, end: job.end, current: job.current } : undefined}
                      year={school?.year}
                      onJob={job ? (patch) => commit({ ...dataRef.current, experience: dataRef.current.experience.map((item) => (item.id === job.id ? { ...item, ...patch } : item)) }) : undefined}
                      onYear={school ? (next) => commit({ ...dataRef.current, education: dataRef.current.education.map((item) => (item.id === school.id ? { ...item, year: next } : item)) }) : undefined}
                    />
                  </div>
                );
              })() : null}

              {edit && canEdit ? (
                <InlineEditor
                  edit={edit}
                  value={editValue}
                  placeholder={placeholderFor(edit.ref)}
                  onChange={(next) => commit(writeField(dataRef.current, edit.ref, next))}
                  onKeyDown={onEditKey}
                  onDone={finishEdit}
                />
              ) : null}
            </div>
          </div>

          {sample ? (
            <div className="ks-hud ks-hud-start" aria-live="polite">
              <em>Sample text, preview only</em>
            </div>
          ) : null}
          {embedded || publish ? (
            <div className="ks-side" role="toolbar" aria-label="Page actions" aria-orientation="vertical">
              {embedded ? (
                <button type="button" aria-label="Preview" data-tip="Preview" onClick={() => embedded.onPreview({ page: currentPage(), zoom })}>
                  <IconEye />
                </button>
              ) : null}
              {embedded ? (
                <button
                  type="button"
                  aria-label="Download PDF"
                  data-tip={embedded.downloading ? "Building PDF…" : "Download PDF"}
                  disabled={embedded.downloading}
                  aria-busy={embedded.downloading || undefined}
                  onClick={embedded.onDownload}
                >
                  {embedded.downloading ? <IconSpinner size={18} /> : <IconDownload />}
                </button>
              ) : null}
              {publish ? (
                <button
                  type="button"
                  className={live ? "is-live" : undefined}
                  aria-label={live ? "Published: share link" : "Publish and get a link"}
                  data-tip={live ? "Published · share link" : "Publish & share link"}
                  onClick={() => setPublishOpen(true)}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" />
                    <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
                  </svg>
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="ks-hud ks-zoom" role="group" aria-label="Zoom">
            <button type="button" aria-label="Zoom out" disabled={zoom <= ZOOMS[0] + 0.01} onClick={() => stepZoom(-1)}>
              −
            </button>
            <span>{Math.round(zoom * 100)}%</span>
            <button type="button" aria-label="Zoom in" disabled={zoom >= 0.99} onClick={() => stepZoom(1)}>
              +
            </button>
            <button type="button" className={zoomPick === null ? "ks-fit is-on" : "ks-fit"} onClick={() => setZoomPick(null)}>
              Fit
            </button>
          </div>

          {toast ? (
            <div className="ks-toast" role="status">
              {toast.text}
              {toast.undo ? (
                <button
                  type="button"
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}
                >
                  Undo
                </button>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>

      {publishOpen && publish ? (
        <div className="ks-modal-wrap" onMouseDown={(event) => event.target === event.currentTarget && setPublishOpen(false)}>
          <div className="ks-modal" role="dialog" aria-modal="true" aria-labelledby="ks-pub-title">
            <div className="ks-modal-top">
              <span className="ks-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <button type="button" className="ks-icon-btn" aria-label="Close" onClick={() => setPublishOpen(false)}>
                <IconX />
              </button>
            </div>
            <h3 id="ks-pub-title" className="ks-modal-title">
              {live ? "Your CV is live" : "Publish your CV"}
            </h3>
            <p className="ks-modal-sub">One link that always shows your latest version. Share it instead of attaching a PDF.</p>
            <MyWebsiteCard
              resumeId={publish.resumeId}
              ownerKey={publish.ownerKey}
              signedIn={publish.signedIn}
              slug={publish.slug}
              isPublic={publish.isPublic}
              fullName={data.personal.fullName}
              beforeSave={publish.beforeSave}
              onSaved={publish.onSaved}
              onSignIn={publish.onSignIn}
            />
            {live && liveUrl ? (
              <a className="ks-golive" href={liveUrl} target="_blank" rel="noreferrer">
                Go to live site <span aria-hidden="true">→</span>
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

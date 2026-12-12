/**
 * DOM helpers for editing text in place on the studio canvas: find where a
 * field's text sits on the rendered page, and copy its typography so the
 * editor laid over it looks identical to the page.
 */
import type { CSSProperties } from "react";
import { norm } from "./canvasFields";

export type Box = { top: number; left: number; width: number; height: number; indent?: number; /** The page wraps this text onto several lines. */ wrap?: boolean };

export type Spot = {
  host: HTMLElement;
  range: Range;
  /** The field is all of host's text (not a piece of "Role | Company"). */
  whole: boolean;
};

function textNodes(root: Node): Text[] {
  const out: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) out.push(node as Text);
  return out;
}

/** A Range over characters [start, end) of an element's textContent. */
export function rangeOver(el: HTMLElement, start: number, end: number): Range {
  const range = document.createRange();
  let seen = 0;
  let startSet = false;
  for (const node of textNodes(el)) {
    const length = node.data.length;
    if (!startSet && start <= seen + length) {
      range.setStart(node, Math.max(0, start - seen));
      startSet = true;
    }
    if (startSet && end <= seen + length) {
      range.setEnd(node, Math.max(0, end - seen));
      return range;
    }
    seen += length;
  }
  range.selectNodeContents(el);
  return range;
}

/** Character offset of the point (x, y) inside el's textContent, or -1. */
export function caretOffset(el: HTMLElement, x: number, y: number): number {
  type CaretDoc = Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const doc = document as CaretDoc;
  let node: Node | null = null;
  let offset = 0;
  const position = doc.caretPositionFromPoint?.(x, y);
  if (position) {
    node = position.offsetNode;
    offset = position.offset;
  } else {
    const range = doc.caretRangeFromPoint?.(x, y);
    if (range) {
      node = range.startContainer;
      offset = range.startOffset;
    }
  }
  if (!node || !el.contains(node) || node.nodeType !== Node.TEXT_NODE) return -1;
  let seen = 0;
  for (const text of textNodes(el)) {
    if (text === node) return seen + offset;
    seen += text.data.length;
  }
  return -1;
}

/** Map positions in normalised text back to raw textContent (whitespace collapsed). */
function rawIndex(raw: string, normIndex: number) {
  let n = 0;
  let i = 0;
  // Skip leading whitespace (norm trims it).
  while (i < raw.length && /\s/.test(raw[i])) i++;
  for (; i < raw.length; i++) {
    if (n === normIndex) return i;
    if (/\s/.test(raw[i])) {
      while (i + 1 < raw.length && /\s/.test(raw[i + 1])) i++;
    }
    n++;
  }
  return raw.length;
}

/**
 * Field text under a click: walks up from the clicked node looking for an
 * element whose whole text is one of the values; otherwise finds the value
 * the caret sits in within the clicked element ("Senior Designer | Acme").
 */
export function spotAtPoint(
  target: HTMLElement,
  stop: HTMLElement,
  x: number,
  y: number,
  candidates: Array<{ key: string; shown: string[] }>,
): { key: string; spot: Spot } | null {
  for (let el: HTMLElement | null = target; el && stop.contains(el); el = el.parentElement) {
    const text = norm(el.textContent || "");
    if (!text) continue;
    for (const candidate of candidates) {
      if (candidate.shown.includes(text)) {
        const range = document.createRange();
        range.selectNodeContents(el);
        return { key: candidate.key, spot: { host: el, range, whole: true } };
      }
    }
    if (el === stop) break;
  }

  // Substring: find which value the caret is inside.
  const host = target;
  const raw = host.textContent || "";
  const text = norm(raw);
  const caret = caretOffset(host, x, y);
  if (caret < 0) return null;
  let best: { key: string; start: number; end: number } | null = null;
  for (const candidate of candidates) {
    for (const shown of candidate.shown) {
      let from = 0;
      for (;;) {
        const at = text.indexOf(shown, from);
        if (at < 0) break;
        const start = rawIndex(raw, at);
        const end = rawIndex(raw, at + shown.length - 1) + 1;
        if (caret >= start && caret <= end && (!best || end - start > best.end - best.start)) best = { key: candidate.key, start, end };
        from = at + 1;
      }
    }
  }
  if (!best) return null;
  return { key: best.key, spot: { host, range: rangeOver(host, best.start, best.end), whole: false } };
}

function distance(a: DOMRect, near: { x: number; y: number }) {
  return Math.hypot(a.left - near.x, a.top - near.y);
}

/** Re-find a field on the page after a re-render (typing, template switch). */
export function findSpot(roots: HTMLElement[], shown: string[], near?: { x: number; y: number }): Spot | null {
  if (!shown.length) return null;
  let bestWhole: { el: HTMLElement; size: number; d: number } | null = null;
  let bestPart: { el: HTMLElement; size: number; d: number; at: number; len: number } | null = null;
  for (const root of roots) {
    const all = [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))];
    for (const el of all) {
      const raw = el.textContent || "";
      const text = norm(raw);
      if (!text) continue;
      const rect = el.getBoundingClientRect();
      const d = near ? distance(rect, near) : 0;
      if (shown.includes(text)) {
        if (!bestWhole || text.length < bestWhole.size || (text.length === bestWhole.size && d < bestWhole.d)) bestWhole = { el, size: text.length, d };
        continue;
      }
      for (const value of shown) {
        const at = text.indexOf(value);
        if (at >= 0 && (!bestPart || text.length < bestPart.size || (text.length === bestPart.size && d < bestPart.d))) {
          bestPart = { el, size: text.length, d, at, len: value.length };
        }
      }
    }
  }
  if (bestWhole) {
    const range = document.createRange();
    range.selectNodeContents(bestWhole.el);
    return { host: bestWhole.el, range, whole: true };
  }
  if (bestPart) {
    const raw = bestPart.el.textContent || "";
    const start = rawIndex(raw, bestPart.at);
    const end = rawIndex(raw, bestPart.at + bestPart.len - 1) + 1;
    return { host: bestPart.el, range: rangeOver(bestPart.el, start, end), whole: false };
  }
  return null;
}

/** First solid background behind an element, so the editor can cover the old text. */
export function backgroundBehind(el: HTMLElement): string {
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    const bg = getComputedStyle(node).backgroundColor;
    if (bg && bg !== "transparent" && !/rgba\(.*,\s*0\)$/.test(bg)) return bg;
    if (node.classList.contains("paper")) break;
  }
  return "#ffffff";
}

function px(value: string, scale: number) {
  const n = parseFloat(value);
  return Number.isFinite(n) ? `${n * scale}px` : undefined;
}

/**
 * Typography of the page text, scaled to how big it is drawn on the canvas.
 * Everything that changes where glyphs land is copied, so the caret sits on
 * the page's own letters and lines wrap at the same words.
 */
/** How much the page is scaled on the canvas (the page-slot's transform), measured without rounding. */
export function pageScale(el: HTMLElement): number {
  const sheet = el.closest(".page-slot")?.firstElementChild as HTMLElement | null;
  const match = sheet?.style.transform.match(/scale\(([\d.]+)\)/);
  if (match) return parseFloat(match[1]) || 1;
  const rect = el.getBoundingClientRect();
  return el.offsetWidth ? rect.width / el.offsetWidth : 1;
}

/** The element that directly holds the field's first letters (a <strong> inside a row, say). */
export function textHost(spot: Spot): HTMLElement {
  const start = spot.range.startContainer;
  if (start.nodeType === Node.TEXT_NODE && start.parentElement) return start.parentElement;
  const walker = document.createTreeWalker(spot.range.commonAncestorContainer, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (spot.range.intersectsNode(node) && (node as Text).data.trim() && node.parentElement) return node.parentElement;
  }
  return spot.host;
}

export function typeOf(host: HTMLElement): { style: CSSProperties; scale: number; line: number } {
  const css = getComputedStyle(host);
  const scale = pageScale(host);
  const size = parseFloat(css.fontSize) || 14;
  const linePx = css.lineHeight === "normal" ? size * 1.2 * scale : (parseFloat(css.lineHeight) || size * 1.2) * scale;
  const line = `${linePx}px`;
  return {
    scale,
    line: linePx,
    style: {
      wordSpacing: css.wordSpacing === "normal" || css.wordSpacing === "0px" ? "normal" : px(css.wordSpacing, scale),
      fontKerning: css.fontKerning as CSSProperties["fontKerning"],
      fontFeatureSettings: css.fontFeatureSettings,
      fontVariantLigatures: css.fontVariantLigatures,
      fontStretch: css.fontStretch,
      textAlign: (css.textAlign === "start" ? "left" : css.textAlign === "end" ? "right" : css.textAlign) as CSSProperties["textAlign"],
      textRendering: css.textRendering as CSSProperties["textRendering"],
      overflowWrap: css.overflowWrap as CSSProperties["overflowWrap"],
      wordBreak: css.wordBreak as CSSProperties["wordBreak"],
      hyphens: css.hyphens as CSSProperties["hyphens"],
      fontOpticalSizing: css.fontOpticalSizing as CSSProperties["fontOpticalSizing"],
      fontVariationSettings: css.fontVariationSettings,
      fontFamily: css.fontFamily,
      fontWeight: css.fontWeight as CSSProperties["fontWeight"],
      fontStyle: css.fontStyle,
      fontSize: `${size * scale}px`,
      lineHeight: line,
      letterSpacing: css.letterSpacing === "normal" ? "normal" : px(css.letterSpacing, scale),
      textTransform: css.textTransform as CSSProperties["textTransform"],
      color: css.color,
      fontVariantNumeric: css.fontVariantNumeric,
    },
  };
}

/**
 * Where to draw the editor, in the canvas content's coordinates. Text rects
 * cover the glyphs, not the line box, so the editor starts half the leading
 * higher: its first line then lands exactly on the page's first line.
 */
/** Line boxes of the text inside a range (an element range also reports the element's own block box). */
function textRects(range: Range): DOMRect[] {
  const root = range.commonAncestorContainer;
  const out: DOMRect[] = [];
  const add = (node: Text, from: number, to: number) => {
    if (to <= from) return;
    const part = document.createRange();
    part.setStart(node, from);
    part.setEnd(node, to);
    for (const rect of part.getClientRects()) if (rect.width > 0 && rect.height > 0) out.push(rect);
  };
  if (root.nodeType === Node.TEXT_NODE) {
    add(root as Text, range.startContainer === root ? range.startOffset : 0, range.endContainer === root ? range.endOffset : (root as Text).length);
  } else {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      if (!range.intersectsNode(node)) continue;
      add(node, node === range.startContainer ? range.startOffset : 0, node === range.endContainer ? range.endOffset : node.length);
    }
  }
  // Merge pieces on the same line into one rect per line, top to bottom.
  const lines: DOMRect[] = [];
  for (const rect of out.sort((a, b) => a.top - b.top || a.left - b.left)) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.top - rect.top) < rect.height / 2) {
      const left = Math.min(last.left, rect.left);
      const right = Math.max(last.right, rect.right);
      lines[lines.length - 1] = new DOMRect(left, Math.min(last.top, rect.top), right - left, Math.max(last.height, rect.height));
    } else lines.push(rect);
  }
  return lines;
}

export function boxFor(spot: Spot, host: DOMRect, multiline: boolean, line?: number): Box {
  const lines = textRects(spot.range);
  const rects = lines.length ? lines : Array.from(spot.range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
  const whole = spot.range.getBoundingClientRect();
  const range = lines.length
    ? new DOMRect(Math.min(...lines.map((r) => r.left)), lines[0].top, Math.max(...lines.map((r) => r.right)) - Math.min(...lines.map((r) => r.left)), lines[lines.length - 1].bottom - lines[0].top)
    : whole;
  const first = rects[0] ?? range;
  const hostRect = spot.host.getBoundingClientRect();
  const lineH = line && line > 0 ? line : first.height;
  const lift = (lineH - first.height) / 2;
  void multiline;
  if (rects.length > 1) {
    // Lines wrap at the enclosing block's content edges, not at an inline span's ends.
    let block: HTMLElement = spot.host;
    while (block.parentElement && getComputedStyle(block).display.startsWith("inline")) block = block.parentElement;
    const css = getComputedStyle(block);
    const blockRect = block === spot.host ? hostRect : block.getBoundingClientRect();
    const scale = pageScale(block);
    const right = blockRect.right - ((parseFloat(css.paddingRight) || 0) + (parseFloat(css.borderRightWidth) || 0)) * scale;
    const blockLeft = blockRect.left + ((parseFloat(css.paddingLeft) || 0) + (parseFloat(css.borderLeftWidth) || 0)) * scale;
    // Centred or right-aligned text is laid out across the whole block; left-aligned text from its first letter.
    const aligned = /center|right|end/.test(css.textAlign);
    const left = aligned ? blockLeft : Math.min(first.left, ...rects.slice(1).map((rect) => rect.left));
    return {
      top: first.top - lift - host.top,
      left: left - host.left,
      width: Math.max(40, right - left),
      height: Math.max(lineH, range.height + lift * 2),
      indent: aligned ? 0 : first.left - left,
      wrap: true,
    };
  }
  return { top: first.top - lift - host.top, left: first.left - host.left, width: first.width, height: lineH };
}

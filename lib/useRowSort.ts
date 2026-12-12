"use client";

import { useRef, useState, type PointerEvent } from "react";

type Live = {
  id: string;
  pointerId: number;
  startY: number;
  started: boolean;
  ids: string[];
  mids: number[];
  from: number;
  to: number;
  step: number;
};

export type RowSortState = { id: string; dy: number; from: number; to: number; step: number };

/**
 * Drag-to-reorder for a vertical list. Rows carry `data-sort-id` inside an
 * element with `data-sort-list`. The dragged row follows the pointer and the
 * rows it passes slide out of the way, so the drop position is always visible.
 *
 * Mouse: drag from anywhere on the row (after 5px, so a plain click still
 * clicks). Touch: only from the grip, so the page can still scroll.
 */
export function useRowSort(onDrop: (ids: string[]) => void) {
  const [drag, setDrag] = useState<RowSortState | null>(null);
  const live = useRef<Live | null>(null);
  const justDragged = useRef(false);

  /** `row` is the list row: it takes pointer capture, so its move / up handlers keep firing. */
  const start = (event: PointerEvent<HTMLElement>, id: string, row: HTMLElement, fromGrip = false) => {
    if (event.button !== 0 || live.current) return;
    if (event.pointerType !== "mouse" && !fromGrip) return;
    const list = row.closest("[data-sort-list]");
    if (!list) return;
    const rows = Array.from(list.querySelectorAll<HTMLElement>("[data-sort-id]"));
    const ids = rows.map((row) => row.dataset.sortId || "");
    const from = ids.indexOf(id);
    if (from < 0) return;
    const rects = rows.map((row) => row.getBoundingClientRect());
    const neighbour = rects[from + 1] ?? rects[from - 1];
    const gap = neighbour ? Math.max(0, Math.abs(neighbour.top - rects[from].top) - rects[from].height) : 0;
    live.current = {
      id,
      pointerId: event.pointerId,
      startY: event.clientY,
      started: fromGrip,
      ids,
      mids: rects.map((rect) => rect.top + rect.height / 2),
      from,
      to: from,
      step: rects[from].height + gap,
    };
    row.setPointerCapture(event.pointerId);
    if (fromGrip) {
      event.preventDefault();
      setDrag({ id, dy: 0, from, to: from, step: live.current.step });
    }
  };

  const move = (event: PointerEvent<HTMLElement>) => {
    const state = live.current;
    if (!state || event.pointerId !== state.pointerId) return;
    const dy = event.clientY - state.startY;
    if (!state.started) {
      if (Math.abs(dy) < 5) return;
      state.started = true;
    }
    const center = state.mids[state.from] + dy;
    state.to = state.mids.filter((mid, index) => index !== state.from && mid < center).length;
    setDrag({ id: state.id, dy, from: state.from, to: state.to, step: state.step });
  };

  const end = (event: PointerEvent<HTMLElement>, cancelled = false) => {
    const state = live.current;
    if (!state || event.pointerId !== state.pointerId) return;
    live.current = null;
    if (!state.started) return;
    // The click that follows this pointerup must not open the section.
    justDragged.current = true;
    window.setTimeout(() => {
      justDragged.current = false;
    }, 0);
    setDrag(null);
    if (cancelled || state.to === state.from) return;
    const next = state.ids.filter((id) => id !== state.id);
    next.splice(state.to, 0, state.id);
    onDrop(next);
  };

  /** How far a row is shifted right now: the dragged row follows the pointer, the rows it passed make room. */
  const offset = (id: string, index: number) => {
    if (!drag) return 0;
    if (id === drag.id) return drag.dy;
    if (drag.to > drag.from && index > drag.from && index <= drag.to) return -drag.step;
    if (drag.to < drag.from && index >= drag.to && index < drag.from) return drag.step;
    return 0;
  };

  return { drag, start, move, end, offset, justDragged };
}

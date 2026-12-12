"use client";

import { useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent } from "react";
import type { Box } from "@/lib/canvasDom";

export type InlineEdit = {
  /** Stable key of the field (JSON of its FieldRef). */
  key: string;
  box: Box;
  type: CSSProperties;
  bg: string;
  multiline: boolean;
  /** Caret position to start at; -1 selects everything (starter text). */
  caret: number;
  /** Bumps when the same field is re-entered so focus and caret reset. */
  tick: number;
  /**
   * Ghost mode: the editor's own text is invisible and only its caret and
   * selection show, over the page's real text, which updates as you type.
   * Nothing on the page moves when editing starts or ends. Off for text the
   * page draws differently from what you type (bold marks, shortened links).
   */
  ghost: boolean;
};

/**
 * A borderless textarea laid exactly over the field's text on the page, in the
 * page's own font, size and line height. In ghost mode (the usual case) its
 * text is transparent, so what you see is always the template itself; when the
 * page draws the text differently, it shows its own text on the page colour.
 */
export function InlineEditor({
  edit,
  value,
  placeholder,
  onChange,
  onKeyDown,
  onDone,
}: {
  edit: InlineEdit;
  value: string;
  placeholder: string;
  onChange: (next: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onDone: () => void;
}) {
  const areaRef = useRef<HTMLTextAreaElement | null>(null);
  const mirrorRef = useRef<HTMLSpanElement | null>(null);

  // Focus and place the caret once per field.
  useLayoutEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    area.focus({ preventScroll: true });
    // Bring a field that opened off-screen (a new entry, Tab to the next field) into view.
    area.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    if (edit.caret < 0) area.select();
    else {
      const at = Math.min(edit.caret, area.value.length);
      area.setSelectionRange(at, at);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per field / tick
  }, [edit.key, edit.tick]);

  // Text the page wraps (bullets, a long name in a narrow header) wraps here at the same width.
  const wraps = Boolean(edit.box.wrap);

  // Grow with the text: width for one-line fields, height for wrapping ones.
  useLayoutEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    if (wraps) {
      area.style.height = "0px";
      area.style.height = `${Math.max(area.scrollHeight, edit.box.height)}px`;
    } else {
      const mirror = mirrorRef.current;
      const width = mirror ? mirror.offsetWidth : edit.box.width;
      area.style.width = `${Math.max(width + 3, 6)}px`;
      area.style.height = `${edit.box.height}px`;
    }
  }, [value, wraps, edit.box.width, edit.box.height, edit.type]);

  const style: CSSProperties = {
    ...edit.type,
    top: edit.box.top,
    left: edit.box.left,
    width: wraps ? edit.box.width : undefined,
    textIndent: wraps && edit.box.indent ? edit.box.indent : undefined,
    // One-line fields sit exactly on the text's left edge, so page alignment (right, centre) must not shift them.
    textAlign: wraps ? edit.type.textAlign : "left",
    background: edit.ghost ? "transparent" : edit.bg,
    caretColor: edit.type.color,
    color: edit.ghost ? "transparent" : edit.type.color,
    whiteSpace: wraps ? "pre-wrap" : "pre",
  };

  return (
    <>
      <textarea
        ref={areaRef}
        className={edit.ghost ? "ks-edit is-ghost" : "ks-edit"}
        style={style}
        value={value}
        placeholder={placeholder}
        rows={1}
        spellCheck
        aria-label={placeholder}
        onChange={(event) => onChange(edit.multiline ? event.target.value : event.target.value.replace(/\n/g, " "))}
        onKeyDown={onKeyDown}
        onBlur={onDone}
      />
      {!wraps ? (
        <span ref={mirrorRef} className="ks-edit-mirror" style={{ ...edit.type, whiteSpace: "pre" }} aria-hidden="true">
          {value || placeholder}
        </span>
      ) : null}
    </>
  );
}

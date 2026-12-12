"use client";

import { useRef, useState, type ReactNode } from "react";
import { entryCount, entryIndex, entryKind } from "@/lib/canvasFields";
import { squarePhoto } from "@/lib/photo";
import { DatePicker } from "./DatePicker";
import { isBodySectionId, resolveHiddenSections, resolveSectionOrder } from "@/lib/sectionOrder";
import { headerShows, type HeaderField, type PanelId, type PhotoShape, type ResumeData } from "@/lib/types";

const LABEL: Record<string, string> = {
  details: "Header",
  bio: "Summary",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  extras: "Section",
};

function Svg({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
const Plus = () => <Svg size={18}><path d="M12 5v14M5 12h14" /></Svg>;
const Up = () => <Svg><path d="M12 19V5M6 11l6-6 6 6" /></Svg>;
const Down = () => <Svg><path d="M12 5v14M6 13l6 6 6-6" /></Svg>;
const TextT = () => <Svg><path d="M5 7V5h14v2M12 5v14M9 19h6" /></Svg>;
const Calendar = () => (
  <Svg>
    <rect x="4" y="5.5" width="16" height="14" rx="2.2" />
    <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
  </Svg>
);
const Trash = () => (
  <Svg>
    <path d="M4.5 7h15M9.5 7V5.2c0-.7.5-1.2 1.2-1.2h2.6c.7 0 1.2.5 1.2 1.2V7M6.5 7l.8 11.4c.1 1 .9 1.6 1.8 1.6h5.8c.9 0 1.7-.7 1.8-1.6L17.5 7M10.2 10.5v6M13.8 10.5v6" />
  </Svg>
);
const Gear = () => (
  <Svg>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
  </Svg>
);
const Camera = () => (
  <Svg>
    <path d="M4 8.5c0-1 .8-1.8 1.8-1.8h2l1.3-2h5.8l1.3 2h2c1 0 1.8.8 1.8 1.8v9.2c0 1-.8 1.8-1.8 1.8H5.8c-1 0-1.8-.8-1.8-1.8Z" />
    <circle cx="12" cy="13" r="3.4" />
  </Svg>
);
const Person = () => (
  <Svg size={18}>
    <circle cx="12" cy="9" r="3.4" />
    <path d="M5.5 19.5c.9-3.3 3.4-5 6.5-5s5.6 1.7 6.5 5" />
  </Svg>
);

type Pop = "fields" | "dates" | "settings" | "photo" | null;

/** A labelled on/off switch row (Enhancv-style header settings). */
function Switch({ label, on, onChange, note }: { label: string; on: boolean; onChange: (next: boolean) => void; note?: string }) {
  return (
    <div className="ks-switch-row">
      <span className="ks-switch-label">
        {label}
        {note ? <em>{note}</em> : null}
      </span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} className={on ? "ks-switch is-on" : "ks-switch"} onClick={() => onChange(!on)}>
        <span />
      </button>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, wide }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; wide?: boolean }) {
  return (
    <label className={wide ? "ks-field is-wide" : "ks-field"}>
      <span>{label}</span>
      <input value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Lines({ label, value, onChange, hint }: { label: string; value: string[]; onChange: (v: string[]) => void; hint?: string }) {
  return (
    <label className="ks-field is-wide">
      <span>
        {label}
        {hint ? <em>{hint}</em> : null}
      </span>
      <textarea rows={4} value={value.join("\n")} onChange={(event) => onChange(event.target.value.split("\n"))} />
    </label>
  );
}

const HEADER_ROWS: Array<{ field: HeaderField; label: string; note?: string }> = [
  { field: "title", label: "Title" },
  { field: "phone", label: "Phone" },
  { field: "link", label: "Link", note: "LinkedIn" },
  { field: "extraLinks", label: "Extra links", note: "GitHub, website, portfolio" },
  { field: "email", label: "Email" },
  { field: "location", label: "Location" },
];
const HEADER_EXTRAS: Array<{ field: HeaderField; label: string }> = [
  { field: "extra", label: "Extra field" },
  { field: "dob", label: "Date of birth" },
  { field: "nationality", label: "Nationality" },
];
const SHAPES: Array<{ id: PhotoShape; label: string }> = [
  { id: "circle", label: "Circle" },
  { id: "rounded", label: "Rounded" },
  { id: "square", label: "Square" },
];

/**
 * The toolbar that floats over a selected block (Enhancv-style): header photo
 * and field switches, add an entry, reorder, dates, delete, and settings.
 */
export function SelectionTools({
  section,
  focus,
  data,
  sample,
  canEdit,
  hasPhoto,
  style,
  popLeft,
  onSample,
  onAdd,
  onMove,
  onDelete,
  onData,
  onEditSection,
  onHideSection,
  onTemplate,
  onNotice,
}: {
  section: string;
  focus: string;
  data: ResumeData;
  sample: boolean;
  canEdit: boolean;
  /** The template draws a photo in its header. */
  hasPhoto: boolean;
  style: React.CSSProperties;
  /** Popover x offset relative to the toolbar, keeping it inside the canvas. */
  popLeft: number;
  onSample: () => void;
  onAdd: (() => void) | null;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
  onData: (next: ResumeData) => void;
  onEditSection?: (section: PanelId, focusId?: string) => void;
  onHideSection?: (id: ReturnType<typeof resolveSectionOrder>[number]) => void;
  onTemplate: () => void;
  onNotice?: (text: string) => void;
}) {
  const [pop, setPop] = useState<Pop>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const toggle = (next: Pop) => setPop((current) => (current === next ? null : next));

  const kind = entryKind(section);
  const isEntry = Boolean(kind && focus);
  const isHeader = section === "details";
  const index = kind && focus ? entryIndex(data, kind, focus) : -1;
  const count = kind ? entryCount(data, kind) : 0;
  const job = section === "experience" ? data.experience.find((item) => item.id === focus) : undefined;
  const school = section === "education" ? data.education.find((item) => item.id === focus) : undefined;
  const extra = section === "extras" ? (data.extras || []).find((item) => item.id === focus) : undefined;
  const body = isBodySectionId(section) ? section : null;
  const order = resolveSectionOrder(data);
  const hidden = resolveHiddenSections(data);
  const addLabel = section === "skills" ? "Skill" : section === "extras" && focus ? "Line" : "Entry";
  const entryWord = section === "experience" ? "role" : section === "education" ? "school" : "section";

  if (sample) {
    return (
      <div className="ks-tools" style={style} role="toolbar" aria-label="Selection">
        <span className="ks-tools-tag">{LABEL[section]}</span>
        <button type="button" className="ks-tools-text" onClick={onSample}>
          Switch to my content to edit
        </button>
      </div>
    );
  }

  const setJob = (patch: Partial<ResumeData["experience"][number]>) =>
    onData({ ...data, experience: data.experience.map((item) => (item.id === focus ? { ...item, ...patch } : item)) });
  const setSchool = (patch: Partial<ResumeData["education"][number]>) =>
    onData({ ...data, education: data.education.map((item) => (item.id === focus ? { ...item, ...patch } : item)) });
  const setExtra = (patch: Partial<NonNullable<ResumeData["extras"]>[number]>) =>
    onData({ ...data, extras: (data.extras || []).map((item) => (item.id === focus ? { ...item, ...patch } : item)) });
  const setPersonal = (key: keyof ResumeData["personal"], value: string) => onData({ ...data, personal: { ...data.personal, [key]: value } });
  const setShow = (field: HeaderField, on: boolean) => onData({ ...data, header: { ...data.header, show: { ...data.header?.show, [field]: on } } });
  const moveSection = (dir: -1 | 1) => {
    if (!body) return;
    const from = order.indexOf(body);
    const to = from + dir;
    if (from < 0 || to < 0 || to >= order.length) return;
    const next = [...order];
    [next[from], next[to]] = [next[to], next[from]];
    onData({ ...data, sectionOrder: next });
  };

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const photoUrl = await squarePhoto(file);
      onData({ ...data, personal: { ...data.personal, photoUrl }, header: { ...data.header, show: { ...data.header?.show, photo: true } } });
      setPop(null);
      if (!hasPhoto) onNotice?.("Photo saved. Pick a template with a photo to show it.");
    } catch (reason) {
      onNotice?.(reason instanceof Error ? reason.message : "Could not use that photo.");
    }
  };

  let fields: ReactNode = null;
  if (isHeader) {
    fields = (
      <div className="ks-pop-grid">
        <Field wide label="Full name" value={data.personal.fullName} onChange={(v) => setPersonal("fullName", v)} />
        <Field wide label="Job title" value={data.personal.title} onChange={(v) => setPersonal("title", v)} />
        <Field label="Email" value={data.personal.email} onChange={(v) => setPersonal("email", v)} />
        <Field label="Phone" value={data.personal.phone} onChange={(v) => setPersonal("phone", v)} />
        <Field label="City" value={data.personal.location} onChange={(v) => setPersonal("location", v)} />
        <Field label="Pin code" value={data.personal.pincode} onChange={(v) => setPersonal("pincode", v)} />
        <Field label="LinkedIn" value={data.personal.linkedin} onChange={(v) => setPersonal("linkedin", v)} />
        <Field label="Website" value={data.personal.website} onChange={(v) => setPersonal("website", v)} />
        <Field label="GitHub" value={data.personal.github} onChange={(v) => setPersonal("github", v)} />
        <Field label="Portfolio" value={data.personal.portfolio} onChange={(v) => setPersonal("portfolio", v)} />
      </div>
    );
  } else if (section === "bio") {
    fields = (
      <label className="ks-field is-wide">
        <span>Summary</span>
        <textarea rows={6} value={data.summary} onChange={(event) => onData({ ...data, summary: event.target.value })} />
      </label>
    );
  } else if (job) {
    fields = (
      <div className="ks-pop-grid">
        <Field wide label="Job title" value={job.role} onChange={(role) => setJob({ role })} />
        <Field label="Company" value={job.company} onChange={(company) => setJob({ company })} />
        <Field label="Location" value={job.location} onChange={(location) => setJob({ location })} />
        <Lines label="Achievements" hint="One per line" value={job.bullets} onChange={(bullets) => setJob({ bullets })} />
      </div>
    );
  } else if (school) {
    fields = (
      <div className="ks-pop-grid">
        <Field wide label="Degree" value={school.degree} onChange={(degree) => setSchool({ degree })} />
        <Field label="School" value={school.school} onChange={(value) => setSchool({ school: value })} />
        <Field label="Year" value={school.year} placeholder="2019 or 2015 – 2019" onChange={(year) => setSchool({ year })} />
        <Field wide label="Details" value={school.detail} onChange={(detail) => setSchool({ detail })} />
      </div>
    );
  } else if (extra) {
    fields = (
      <div className="ks-pop-grid">
        <Field wide label="Section title" value={extra.title} onChange={(title) => setExtra({ title })} />
        <Lines label="Lines" hint="One per line" value={extra.items} onChange={(items) => setExtra({ items })} />
      </div>
    );
  } else if (section === "skills") {
    const group = (key: keyof ResumeData["skills"], label: string) => (
      <label className="ks-field is-wide" key={key}>
        <span>
          {label}
          <em>Comma separated</em>
        </span>
        <input
          value={data.skills[key].join(", ")}
          onChange={(event) => onData({ ...data, skills: { ...data.skills, [key]: event.target.value.split(/,\s*/) } })}
        />
      </label>
    );
    fields = (
      <div className="ks-pop-grid">
        {group("industry", "Skills")}
        {group("tools", "Tools")}
        {group("other", "Other")}
      </div>
    );
  }

  const btn = (id: Pop, label: string, icon: ReactNode) => (
    <button type="button" className={pop === id ? "is-on" : ""} aria-label={label} data-tip={label} aria-expanded={pop === id} onClick={() => toggle(id)}>
      {icon}
    </button>
  );

  const shape = data.header?.photoShape || "circle";

  return (
    <div
      className="ks-tools"
      style={style}
      role="toolbar"
      aria-label={`${LABEL[section]} tools`}
      onMouseDown={(event) => {
        // Buttons keep focus in the on-page editor; form fields in popovers still take focus.
        if (!(event.target as HTMLElement).closest("input, textarea, select, label")) event.preventDefault();
      }}
    >
      {onAdd && canEdit ? (
        <button type="button" className="ks-tools-add" onClick={onAdd}>
          <Plus />
          {addLabel}
        </button>
      ) : !isHeader ? (
        <span className="ks-tools-tag">{LABEL[section]}</span>
      ) : null}

      {isHeader && canEdit ? btn("photo", data.personal.photoUrl ? "Photo" : "Add photo", <Camera />) : null}

      {isEntry && canEdit && index >= 0 ? (
        <>
          <button type="button" aria-label={`Move ${entryWord} up`} data-tip="Move up" disabled={index <= 0} onClick={() => onMove(-1)}>
            <Up />
          </button>
          <button type="button" aria-label={`Move ${entryWord} down`} data-tip="Move down" disabled={index >= count - 1} onClick={() => onMove(1)}>
            <Down />
          </button>
        </>
      ) : null}

      {!isEntry && body && canEdit ? (
        <>
          <button type="button" aria-label="Move section up" data-tip="Move section up" disabled={order.indexOf(body) <= 0} onClick={() => moveSection(-1)}>
            <Up />
          </button>
          <button type="button" aria-label="Move section down" data-tip="Move section down" disabled={order.indexOf(body) >= order.length - 1} onClick={() => moveSection(1)}>
            <Down />
          </button>
        </>
      ) : null}

      {canEdit && fields ? btn("fields", "Edit all fields", <TextT />) : null}
      {(job || school) && canEdit ? btn("dates", "Dates", <Calendar />) : null}

      {isEntry && canEdit && index >= 0 ? (
        <button type="button" className="ks-tools-danger" aria-label={`Delete this ${entryWord}`} data-tip="Delete" onClick={onDelete}>
          <Trash />
        </button>
      ) : null}
      {!isEntry && body && canEdit ? (
        <button type="button" className="ks-tools-danger" aria-label={`Remove ${LABEL[section]} from the page`} data-tip="Remove section" onClick={() => onHideSection?.(body)}>
          <Trash />
        </button>
      ) : null}

      {btn("settings", isHeader ? "Header settings" : "Settings", <Gear />)}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          void pickPhoto(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {pop ? (
        <div
          className={pop === "settings" && isHeader ? "ks-pop is-switches" : "ks-pop"}
          style={{ left: "50%", marginLeft: popLeft }}
          role="dialog"
          aria-label={pop === "fields" ? "Edit fields" : pop === "dates" ? "Dates" : pop === "photo" ? "Photo" : "Settings"}
        >
          {pop === "fields" ? (
            <>
              <h4>{job ? "Role" : school ? "Education" : extra ? "Custom section" : isHeader ? "Your details" : LABEL[section]}</h4>
              {fields}
            </>
          ) : null}

          {pop === "dates" && job ? (
            <>
              <h4>Dates</h4>
              <DatePicker job={{ start: job.start, end: job.end, current: job.current }} onJob={(patch) => setJob(patch)} />
            </>
          ) : null}
          {pop === "dates" && school ? (
            <>
              <h4>Years</h4>
              <DatePicker year={school.year} onYear={(year) => setSchool({ year })} />
            </>
          ) : null}

          {pop === "photo" ? (
            <div className="ks-photo">
              <span className={`ks-photo-preview is-${shape}`}>
                {data.personal.photoUrl ? <img src={data.personal.photoUrl} alt="" /> : <Person />}
              </span>
              <div className="ks-photo-acts">
                <button type="button" className="ks-photo-up" onClick={() => fileRef.current?.click()}>
                  {data.personal.photoUrl ? "Upload new photo" : "Upload photo"}
                </button>
                {data.personal.photoUrl ? (
                  <button type="button" className="ks-photo-rm" onClick={() => onData({ ...data, personal: { ...data.personal, photoUrl: "" } })}>
                    Remove
                  </button>
                ) : null}
                {!hasPhoto ? <p>This template has no photo spot. Pick one under “With photo” in Templates.</p> : null}
              </div>
            </div>
          ) : null}

          {pop === "settings" && isHeader ? (
            <>
              {HEADER_ROWS.map((row) => (
                <Switch key={row.field} label={row.label} note={row.note} on={headerShows(data, row.field)} onChange={(on) => setShow(row.field, on)} />
              ))}
              <Switch label="Uppercase name" on={Boolean(data.header?.upper)} onChange={(upper) => onData({ ...data, header: { ...data.header, upper } })} />
              <Switch label="Photo" note={hasPhoto ? undefined : "Not in this template"} on={headerShows(data, "photo")} onChange={(on) => setShow("photo", on)} />
              {HEADER_EXTRAS.map((row) => (
                <Switch key={row.field} label={row.label} on={headerShows(data, row.field)} onChange={(on) => setShow(row.field, on)} />
              ))}
              <div className="ks-shape-row">
                <span>Photo style</span>
                <div className="ks-shapes" role="radiogroup" aria-label="Photo style">
                  {SHAPES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={shape === item.id}
                      aria-label={item.label}
                      title={item.label}
                      className={`ks-shape is-${item.id}${shape === item.id ? " is-on" : ""}`}
                      onClick={() => onData({ ...data, header: { ...data.header, photoShape: item.id } })}
                    >
                      <Person />
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : null}

          {pop === "settings" && !isHeader ? (
            <>
              <h4>{LABEL[section]} settings</h4>
              {extra && canEdit ? <Switch label="Bullet list" on={Boolean(extra.bullets)} onChange={(bullets) => setExtra({ bullets })} /> : null}
              {job && canEdit ? <Switch label="Currently working here" on={job.current} onChange={(current) => setJob({ current })} /> : null}
              <div className="ks-menu">
                {body && canEdit ? (
                  <>
                    <button type="button" disabled={order.indexOf(body) <= 0} onClick={() => moveSection(-1)}>
                      <Up /> Move section up
                    </button>
                    <button type="button" disabled={order.indexOf(body) >= order.length - 1} onClick={() => moveSection(1)}>
                      <Down /> Move section down
                    </button>
                    <button
                      type="button"
                      className="ks-menu-danger"
                      onClick={() => onData({ ...data, hiddenSections: hidden.includes(body) ? hidden.filter((id) => id !== body) : [...hidden, body] })}
                    >
                      <Trash /> Hide section
                    </button>
                  </>
                ) : null}
                <button type="button" onClick={onTemplate}>
                  <Gear /> Change template
                </button>
                {onEditSection ? (
                  <button type="button" onClick={() => onEditSection(section as PanelId, focus || undefined)}>
                    Open in full editor <span aria-hidden="true">→</span>
                  </button>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

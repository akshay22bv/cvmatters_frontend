"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CountrySelect, DateFields, Field, SearchSelect, SearchTags, YEARS } from "./Field";
import { joinPlace, splitPlace, useCountries } from "@/lib/countries";
import { Monogram } from "./Monogram";
import { RichEditor } from "./RichEditor";
import { StepCard } from "./StepCard";
import { Chevron, IconArrowDown, IconArrowUp, Spark, Trash } from "./icons";
import { INDUSTRY_SKILLS, OTHER_SKILLS, TOOL_SKILLS } from "@/lib/skills";
import { flatSkills, SKILL_MAX, skillTags } from "@/lib/sectionOrder";
import { newId } from "@/lib/id";
import { templateHasPhoto, type ResumeData, type TemplateId } from "@/lib/types";
import type { Errors } from "@/lib/validate";

type Improve = (key: string, kind: "summary" | "bullets" | "tailor", text: string) => Promise<string | null>;

/**
 * City stays free text; country is picked from the list (or typed on mobile).
 * Local drafts avoid re-splitting "City, partial-country" on every keystroke,
 * which was garbling both fields on mobile.
 */
function PlaceFields({
  location,
  onChange,
}: {
  location: string;
  onChange: (location: string) => void;
}) {
  const { countries } = useCountries();
  const initial = splitPlace(location, countries);
  const [city, setCity] = useState(initial.city);
  const [country, setCountry] = useState(initial.country);
  const emitted = useRef(joinPlace(initial.city, initial.country));
  const splitWith = useRef(countries.length);

  useEffect(() => {
    // Re-split once the country list arrives: before that, "Pune, Maharashtra"
    // would leave "Maharashtra" stuck in the Country field.
    const listChanged = splitWith.current !== countries.length;
    splitWith.current = countries.length;
    if (location === emitted.current && !listChanged) return;
    const next = splitPlace(location, countries);
    setCity(next.city);
    setCountry(next.country);
    emitted.current = joinPlace(next.city, next.country);
  }, [location, countries]);

  const push = (nextCity: string, nextCountry: string) => {
    setCity(nextCity);
    setCountry(nextCountry);
    const joined = joinPlace(nextCity, nextCountry);
    emitted.current = joined;
    if (joined !== location) onChange(joined);
  };

  return (
    <>
      <Field
        label="City"
        optional
        plain
        autoComplete="address-level2"
        value={city}
        placeholder="Bengaluru"
        onChange={(value) => push(value, country)}
      />
      <CountrySelect value={country} onChange={(value) => push(city, value)} />
    </>
  );
}

/** Bullets <-> the description box's markdown ("- line" per bullet). */
function bulletsToMarkdown(bullets: string[]) {
  const filled = bullets.filter((line) => line.trim());
  return filled.map((line) => `- ${line}`).join("\n");
}

function markdownToBullets(markdown: string) {
  return markdown
    .split("\n")
    .map((line) => line.replace(/^\s*[-•*]\s?/, "").trim())
    .filter(Boolean);
}

/**
 * One rich text box for a role's description, like Kickresume: a format strip
 * on top and every line is a bullet. Keeps the box's own text while typing so
 * the caret never jumps.
 */
function DescriptionEditor({
  bullets,
  aside,
  onChange,
}: {
  bullets: string[];
  aside?: ReactNode;
  onChange: (bullets: string[]) => void;
}) {
  const last = useRef<{ markdown: string; key: string } | null>(null);
  const key = bullets.filter((line) => line.trim()).join("\u0001");
  const value = last.current && last.current.key === key ? last.current.markdown : bulletsToMarkdown(bullets);
  return (
    <RichEditor
      label="Description"
      hideLabel
      listOnly
      value={value}
      placeholder="What did you do and achieve? Press Enter for a new bullet."
      aside={aside}
      onChange={(markdown) => {
        const next = markdownToBullets(markdown);
        last.current = { markdown, key: next.join("\u0001") };
        onChange(next.length ? next : [""]);
      }}
    />
  );
}

function squarePhoto(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that photo."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("That file is not a photo this browser can use."));
      image.onload = () => {
        const size = 360;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Could not prepare that photo."));
          return;
        }
        const scale = Math.max(size / image.width, size / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
        const encoded = canvas.toDataURL("image/jpeg", 0.82);
        if (encoded.length > 180000) {
          reject(new Error("That photo is too large. Try a smaller one."));
          return;
        }
        resolve(encoded);
      };
      image.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export function DetailsStep({
  data,
  templateId,
  errors = {},
  onData,
}: {
  data: ResumeData;
  templateId: TemplateId;
  errors?: Errors;
  onData: (data: ResumeData) => void;
}) {
  const personal = data.personal;
  const fileRef = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState("");
  const showPhoto = templateHasPhoto(templateId);
  const hasMore = !!(personal.pincode || personal.github || personal.website || personal.portfolio);
  const [moreOpen, setMoreOpen] = useState(hasMore);
  const set = (key: keyof ResumeData["personal"], value: string) => {
    onData({ ...data, personal: { ...personal, [key]: value } });
  };

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Choose a photo file.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setPhotoError("Choose a photo under 8 MB.");
      return;
    }
    try {
      set("photoUrl", await squarePhoto(file));
      setPhotoError("");
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "Could not use that photo.");
    }
  };

  const photoField = showPhoto ? (
    <div className="fld span-all photo-row">
      <div className="fld-top">
        <span className="fld-label">Profile photo</span>
      </div>
      <div className="photo-upload">
        <Monogram name={personal.fullName} photoUrl={personal.photoUrl} size={44} />
        <div className="photo-actions">
          <button type="button" className="ghost" onClick={() => fileRef.current?.click()}>
            {personal.photoUrl ? "Change photo" : "Upload photo"}
          </button>
          {personal.photoUrl && (
            <button
              type="button"
              className="ghost"
              onClick={() => {
                set("photoUrl", "");
                setPhotoError("");
              }}
            >
              Remove
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void choosePhoto(file);
          }}
        />
      </div>
      {photoError && <p className="fld-note is-bad">{photoError}</p>}
    </div>
  ) : null;

  return (
    <StepCard title="Contact" plain className="cvs-section">
      <div className="step-group span-all">
        {photoField}
        <div className="pair span-all">
          <Field
            label="Full name"
            error={errors.fullName}
            value={personal.fullName}
            autoComplete="name"
            placeholder="Alex Rivera"
            onChange={(value) => set("fullName", value)}
          />
          <Field
            label="Job title"
            error={errors.title}
            value={personal.title}
            placeholder="Senior Product Designer"
            onChange={(value) => set("title", value)}
          />
        </div>
        <div className="pair span-all">
          <Field label="Email" type="email" error={errors.email} value={personal.email} autoComplete="email" placeholder="you@work.com" onChange={(value) => set("email", value)} />
          <Field label="Phone" optional type="tel" value={personal.phone} autoComplete="tel" placeholder="+91 98400 22190" onChange={(value) => set("phone", value)} />
        </div>
      </div>

      <div className="step-group span-all">
        <PlaceFields location={personal.location} onChange={(value) => set("location", value)} />
        <Field
          label="LinkedIn"
          optional
          value={personal.linkedin || ""}
          placeholder="linkedin.com/in/you"
          onChange={(value) => set("linkedin", value)}
        />
        <button
          type="button"
          className="cvs-more-toggle span-all"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((was) => !was)}
        >
          {moreOpen ? "− Fewer fields" : "+ More fields (pin code, GitHub, website, portfolio)"}
        </button>
      </div>

      {moreOpen ? (
        <div className="step-group span-all cvs-more-fields">
          <Field
            label="Pin code"
            optional
            value={personal.pincode || ""}
            placeholder="560001"
            inputMode="numeric"
            onChange={(value) => set("pincode", value)}
          />
          <Field
            label="GitHub"
            optional
            value={personal.github || ""}
            placeholder="github.com/you"
            onChange={(value) => set("github", value)}
          />
          <Field
            label="Website"
            optional
            value={personal.website || ""}
            placeholder="yoursite.com"
            onChange={(value) => set("website", value)}
          />
          <Field
            label="Portfolio"
            optional
            value={personal.portfolio || ""}
            placeholder="dribbble.com/you"
            onChange={(value) => set("portfolio", value)}
          />
        </div>
      ) : null}
    </StepCard>
  );
}

/**
 * How many screens each step is split across. A step with a long form shows a
 * few fields at a time, and the footer's Next walks through them before moving
 * on to the next step.
 */
export const STEP_PAGES: Record<string, number> = {
  details: 1,
  bio: 1,
  experience: 1,
  education: 1,
  skills: 1,
};

export function BioStep({
  data,
  onData,
  onImprove,
  improving,
}: {
  data: ResumeData;
  onData: (data: ResumeData) => void;
  onImprove: Improve;
  improving: string | null;
}) {
  return (
    <StepCard title="Summary" grid={false} plain className="cvs-section">
      <div className="cvs-summary">
        <RichEditor
          label="Summary"
          hideLabel
          value={data.summary}
          placeholder="2–3 lines on who you are, your experience and what you're good at."
          onChange={(summary) => onData({ ...data, summary })}
          aside={
            <button
              type="button"
              className="ai-side"
              disabled={!data.summary.trim() || improving === "summary"}
              onClick={async () => {
                const next = await onImprove("summary", "summary", data.summary);
                if (next) onData({ ...data, summary: next });
              }}
            >
              <Spark />
              <span>{improving === "summary" ? "Improving…" : "Improve with AI"}</span>
            </button>
          }
        />
        <p className="cvs-summary-tip">Tip: keep it short. Recruiters read the first two lines.</p>
      </div>
    </StepCard>
  );
}

/**
 * One work or education entry, Kickresume style: a card whose header names the
 * entry and opens it in place. Only one entry is open at a time.
 */
function EntryCard({
  id,
  title,
  sub,
  open,
  index,
  count,
  noun,
  onToggle,
  onMove,
  onDelete,
  children,
}: {
  id: string;
  title: string;
  sub?: string;
  open: boolean;
  index: number;
  count: number;
  noun: string;
  onToggle: () => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
  children: ReactNode;
}) {
  return (
    <article className={open ? "kx-entry is-open" : "kx-entry"} data-entry={id}>
      <div className="kx-entry-head">
        <button type="button" className="kx-entry-main" aria-expanded={open} onClick={onToggle}>
          <span className="kx-entry-title">{title}</span>
          {sub ? <span className="kx-entry-sub">{sub}</span> : null}
        </button>
        <div className="kx-entry-acts">
          {count > 1 ? (
            <>
              <button
                type="button"
                className="kx-icon"
                aria-label={`Move ${noun} up`}
                title="Move up"
                disabled={index === 0}
                onClick={() => onMove(-1)}
              >
                <IconArrowUp />
              </button>
              <button
                type="button"
                className="kx-icon"
                aria-label={`Move ${noun} down`}
                title="Move down"
                disabled={index === count - 1}
                onClick={() => onMove(1)}
              >
                <IconArrowDown />
              </button>
            </>
          ) : null}
          <button
            type="button"
            className="kx-icon is-danger"
            aria-label={`Delete ${noun}`}
            title="Delete"
            onClick={onDelete}
          >
            <Trash />
          </button>
          <button
            type="button"
            className={open ? "kx-icon kx-chev is-open" : "kx-icon kx-chev"}
            aria-label={open ? "Collapse" : "Expand"}
            onClick={onToggle}
          >
            <Chevron />
          </button>
        </div>
      </div>
      {open ? <div className="kx-entry-body">{children}</div> : null}
    </article>
  );
}

/** Open the entry the preview pointed at, and any entry that has an error. */
function useEntryOpen(ids: string[], errors: Errors, focusId?: string, focusTick?: number) {
  const [openId, setOpenId] = useState<string | null>(() => ids[0] ?? null);

  useEffect(() => {
    if (!focusId) return;
    setOpenId(focusId);
    window.requestAnimationFrame(() => {
      document.querySelector(`[data-entry="${focusId}"]`)?.scrollIntoView({ block: "nearest" });
    });
  }, [focusId, focusTick]);

  const badKey = Object.keys(errors).join("|");
  useEffect(() => {
    const bad = ids.find((id) => Object.keys(errors).some((key) => key.endsWith(`:${id}`)));
    if (bad) setOpenId(bad);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the set of errors changes
  }, [badKey]);

  return [openId, setOpenId] as const;
}

function moveItem<T extends { id: string }>(list: T[], id: string, dir: -1 | 1) {
  const index = list.findIndex((item) => item.id === id);
  const next = index + dir;
  if (index < 0 || next < 0 || next >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[next]] = [copy[next], copy[index]];
  return copy;
}

export function ExperienceStep({
  data,
  onData,
  onImprove,
  improving,
  focusId,
  focusTick,
  errors = {},
}: {
  data: ResumeData;
  onData: (data: ResumeData) => void;
  onImprove: Improve;
  improving: string | null;
  focusId?: string;
  focusTick?: number;
  errors?: Errors;
}) {
  const jobs = data.experience;
  const [openId, setOpenId] = useEntryOpen(
    jobs.map((job) => job.id),
    errors,
    focusId,
    focusTick,
  );

  const update = (id: string, patch: Partial<ResumeData["experience"][number]>) => {
    onData({
      ...data,
      experience: jobs.map((job) => (job.id === id ? { ...job, ...patch } : job)),
    });
  };

  const add = () => {
    const job = {
      id: newId(),
      role: "",
      company: "",
      location: "",
      start: "",
      end: "",
      current: false,
      bullets: [""],
    };
    onData({ ...data, experience: [...jobs, job] });
    setOpenId(job.id);
  };

  return (
    <StepCard title="Experience" grid={false} plain className="resume-step cvs-section">
      <div className="kx-list">
        {jobs.map((job, index) => {
          const range = [job.start, job.current ? "Present" : job.end].filter(Boolean).join(" – ");
          const title = [job.role.trim(), job.company.trim()].filter(Boolean).join(" at ") || `Experience ${index + 1}`;
          const improveKey = `bullets:${job.id}`;
          return (
            <EntryCard
              key={job.id}
              id={job.id}
              title={title}
              sub={range}
              open={openId === job.id}
              index={index}
              count={jobs.length}
              noun="experience"
              onToggle={() => setOpenId(openId === job.id ? null : job.id)}
              onMove={(dir) => onData({ ...data, experience: moveItem(jobs, job.id, dir) })}
              onDelete={() => {
                if (openId === job.id) setOpenId(null);
                onData({
                  ...data,
                  experience: jobs.filter((item) => item.id !== job.id),
                });
              }}
            >
              <div className="form-grid">
                <Field
                  label="Job title"
                  error={errors[`role:${job.id}`]}
                  value={job.role}
                  placeholder="Product Designer"
                  onChange={(value) => update(job.id, { role: value })}
                />
                <Field
                  label="Company"
                  error={errors[`company:${job.id}`]}
                  value={job.company}
                  placeholder="Company name"
                  onChange={(value) => update(job.id, { company: value })}
                />
                <Field
                  className="span-all"
                  label="Location"
                  optional
                  value={job.location}
                  placeholder="Bengaluru, India"
                  onChange={(value) => update(job.id, { location: value })}
                />
                <DateFields
                  compact
                  start={job.start}
                  end={job.end}
                  current={job.current}
                  onStart={(start) => update(job.id, { start })}
                  onEnd={(end) => update(job.id, { end, current: false })}
                  onCurrent={(current) => update(job.id, { current, end: current ? "" : job.end })}
                />
              </div>
              <div className="kx-desc">
                <span className="block-label">Description</span>
                <DescriptionEditor
                  bullets={job.bullets}
                  onChange={(bullets) => update(job.id, { bullets })}
                  aside={
                    <button
                      type="button"
                      className="ai-side"
                      disabled={improving === improveKey || !job.bullets.some((line) => line.trim())}
                      onClick={async () => {
                        const next = await onImprove(improveKey, "bullets", job.bullets.filter(Boolean).join("\n"));
                        if (!next) return;
                        update(job.id, {
                          bullets: next
                            .split("\n")
                            .map((line) => line.replace(/^[-•*]\s*/, "").trim())
                            .filter(Boolean),
                        });
                      }}
                    >
                      <Spark />
                      <span>{improving === improveKey ? "Improving…" : "Improve with AI"}</span>
                    </button>
                  }
                />
              </div>
            </EntryCard>
          );
        })}
      </div>
      <button type="button" className="kx-add" onClick={add}>
        + Add work experience
      </button>
    </StepCard>
  );
}

export function EducationStep({
  data,
  onData,
  focusId,
  focusTick,
  errors = {},
}: {
  data: ResumeData;
  onData: (data: ResumeData) => void;
  focusId?: string;
  focusTick?: number;
  errors?: Errors;
}) {
  const list = data.education;
  const [openId, setOpenId] = useEntryOpen(
    list.map((item) => item.id),
    errors,
    focusId,
    focusTick,
  );

  const update = (id: string, patch: Partial<ResumeData["education"][number]>) => {
    onData({
      ...data,
      education: list.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  };

  const add = () => {
    const item = { id: newId(), degree: "", school: "", year: "", detail: "" };
    onData({ ...data, education: [...list, item] });
    setOpenId(item.id);
  };

  return (
    <StepCard title="Education" grid={false} plain className="resume-step cvs-section">
      <div className="kx-list">
        {list.map((item, index) => {
          const title = [item.degree.trim(), item.school.trim()].filter(Boolean).join(", ") || `Education ${index + 1}`;
          return (
            <EntryCard
              key={item.id}
              id={item.id}
              title={title}
              sub={item.year}
              open={openId === item.id}
              index={index}
              count={list.length}
              noun="education"
              onToggle={() => setOpenId(openId === item.id ? null : item.id)}
              onMove={(dir) => onData({ ...data, education: moveItem(list, item.id, dir) })}
              onDelete={() => {
                if (openId === item.id) setOpenId(null);
                onData({
                  ...data,
                  education: list.filter((entry) => entry.id !== item.id),
                });
              }}
            >
              <div className="form-grid">
                <Field
                  label="Degree or course"
                  error={errors[`degree:${item.id}`]}
                  value={item.degree}
                  placeholder="B.Des, Product Design"
                  onChange={(value) => update(item.id, { degree: value })}
                />
                <Field
                  label="School or university"
                  error={errors[`school:${item.id}`]}
                  value={item.school}
                  placeholder="University name"
                  onChange={(value) => update(item.id, { school: value })}
                />
                <SearchSelect
                  label="Year"
                  optional
                  value={item.year}
                  options={YEARS}
                  placeholder="Year"
                  allowCustom
                  onChange={(year) => update(item.id, { year })}
                />
                <Field
                  label="Notes"
                  optional
                  value={item.detail}
                  placeholder="Honours, grade or city"
                  onChange={(value) => update(item.id, { detail: value })}
                />
              </div>
            </EntryCard>
          );
        })}
      </div>
      <button type="button" className="kx-add" onClick={add}>
        + Add education
      </button>
    </StepCard>
  );
}

const SKILL_SUGGESTIONS = [
  ...new Map(
    [...INDUSTRY_SKILLS, ...TOOL_SKILLS, ...OTHER_SKILLS].map((item) => [item.toLowerCase(), item] as const),
  ).values(),
];

export function SkillsStep({ data, onData }: { data: ResumeData; onData: (data: ResumeData) => void }) {
  return (
    <StepCard title="Skills" grid={false} plain className="cvs-section cvs-skills">
      <SearchTags
        label="Skills"
        lookup="skill"
        max={SKILL_MAX}
        placeholder="Type a skill and press Enter"
        values={skillTags(data.skills)}
        suggestions={SKILL_SUGGESTIONS}
        hint={skillTags(data.skills).length >= SKILL_MAX ? `Up to ${SKILL_MAX} skills.` : undefined}
        onChange={(tags) => onData({ ...data, skills: flatSkills(tags) })}
      />
    </StepCard>
  );
}

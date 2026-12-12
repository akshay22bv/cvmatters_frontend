/**
 * Canvas editing for the template studio: which CV field a piece of on-page
 * text belongs to, how to read and write it, and entry-level operations
 * (add / move / delete jobs, schools, extra lines, bullets).
 *
 * Templates render fields in many shapes ("Role | Company", "School · 2019",
 * link labels without https://). Matching works on the text a reader sees, so
 * every template is editable without template-specific code.
 */
import { newId } from "./id";
import { parseInline, type InlineNode } from "./richtext";
import { headerShows, type ResumeData } from "./types";

export type PersonalKey = keyof ResumeData["personal"];
export type SkillGroup = keyof ResumeData["skills"];

export type FieldRef =
  | { kind: "personal"; key: PersonalKey }
  | { kind: "summary"; line: number }
  | { kind: "exp"; id: string; key: "role" | "company" | "location" | "start" | "end" }
  | { kind: "bullet"; id: string; index: number }
  | { kind: "edu"; id: string; key: "degree" | "school" | "year" | "detail" }
  | { kind: "extraTitle"; id: string }
  | { kind: "extraItem"; id: string; index: number }
  | { kind: "skill"; group: SkillGroup; index: number };

export type EntryKind = "experience" | "education" | "extras";

const PERSONAL_KEYS: PersonalKey[] = ["fullName", "title", "email", "phone", "location", "pincode", "linkedin", "github", "website", "portfolio", "dob", "nationality", "extra"];
const LINK_KEYS = new Set<PersonalKey>(["linkedin", "github", "website", "portfolio"]);
const SKILL_GROUPS: SkillGroup[] = ["industry", "tools", "other"];

/**
 * Grey hints shown on the canvas where a field is empty (Enhancv-style).
 * They exist only in the canvas copy of the data, never in saved data or PDFs.
 */
export const HINT = {
  fullName: "Your Name",
  title: "The role you are applying for?",
  phone: "Phone",
  email: "Email",
  location: "Location",
  linkedin: "LinkedIn",
  dob: "Date of Birth",
  nationality: "Nationality",
  extra: "Extra Field",
  summary: "Briefly explain why you’re a great fit for the role.",
  role: "Title",
  company: "Company Name",
  place: "Location",
  date: "Date period",
  bullet: "Highlight your accomplishments, using numbers if possible.",
  degree: "Degree and Field of Study",
  school: "School or University",
  extraTitle: "Section title",
  extraItem: "Describe what you did and the impact it had.",
  skill: "Your Skill",
};
export const HINT_TEXTS = [...new Set(Object.values(HINT))];

/** Canvas-only ids for a section that has no entries yet; the first edit turns it into a real entry. */
export const PH_EXP = "ph-experience";
export const PH_EDU = "ph-education";

/** The hint drawn for an empty field. */
export function hintFor(ref: FieldRef): string {
  switch (ref.kind) {
    case "personal":
      return (HINT as Record<string, string>)[ref.key] || "";
    case "summary":
      return HINT.summary;
    case "exp":
      return ref.key === "role" ? HINT.role : ref.key === "company" ? HINT.company : ref.key === "location" ? HINT.place : ref.key === "start" ? HINT.date : "";
    case "bullet":
      return HINT.bullet;
    case "edu":
      return ref.key === "degree" ? HINT.degree : ref.key === "school" ? HINT.school : ref.key === "year" ? HINT.date : "";
    case "extraTitle":
      return HINT.extraTitle;
    case "extraItem":
      return HINT.extraItem;
    case "skill":
      return HINT.skill;
  }
}

const or = (value: string, hint: string) => (value && value.trim() ? value : hint);

/** The data the canvas draws: every empty field filled with its grey hint. */
export function withHints(data: ResumeData): ResumeData {
  const experience = (data.experience.length ? data.experience : [{ id: PH_EXP, role: "", company: "", location: "", start: "", end: "", current: false, bullets: [] }]).map((job) => {
    const bullets = job.bullets.some((bullet) => bullet.trim()) ? job.bullets.map((bullet) => or(bullet, HINT.bullet)) : [HINT.bullet];
    return {
      ...job,
      role: or(job.role, HINT.role),
      company: or(job.company, HINT.company),
      location: or(job.location, HINT.place),
      start: job.start || job.end || job.current ? job.start : HINT.date,
      bullets,
    };
  });
  const education = (data.education.length ? data.education : [{ id: PH_EDU, degree: "", school: "", year: "", detail: "" }]).map((item) => ({
    ...item,
    degree: or(item.degree, HINT.degree),
    school: or(item.school, HINT.school),
    year: or(item.year, HINT.date),
  }));
  const allSkills = [...data.skills.industry, ...data.skills.tools, ...data.skills.other];
  const skills = allSkills.some((item) => item.trim())
    ? {
        industry: data.skills.industry.map((item) => or(item, HINT.skill)),
        tools: data.skills.tools.map((item) => or(item, HINT.skill)),
        other: data.skills.other.map((item) => or(item, HINT.skill)),
      }
    : { ...data.skills, industry: [HINT.skill] };
  const extras = (data.extras || []).map((extra) => ({
    ...extra,
    title: or(extra.title, HINT.extraTitle),
    items: extra.items.some((item) => item.trim()) ? extra.items.map((item) => or(item, HINT.extraItem)) : [HINT.extraItem],
  }));
  return {
    ...data,
    personal: {
      ...data.personal,
      fullName: or(data.personal.fullName, HINT.fullName),
      title: or(data.personal.title, HINT.title),
      phone: or(data.personal.phone, HINT.phone),
      email: or(data.personal.email, HINT.email),
      location: or(data.personal.location, HINT.location),
      linkedin: headerShows(data, "link") ? or(data.personal.linkedin, HINT.linkedin) : data.personal.linkedin,
      dob: headerShows(data, "dob") ? or(data.personal.dob || "", HINT.dob) : data.personal.dob,
      nationality: headerShows(data, "nationality") ? or(data.personal.nationality || "", HINT.nationality) : data.personal.nationality,
      extra: headerShows(data, "extra") ? or(data.personal.extra || "", HINT.extra) : data.personal.extra,
    },
    summary: or(data.summary, HINT.summary),
    experience,
    education,
    skills,
    extras,
  };
}

function flatten(nodes: InlineNode[]): string {
  return nodes.map((node) => (node.type === "text" ? node.text : flatten(node.children))).join("");
}

/** The text a reader sees for a stored value (rich-text marks removed). */
export function plain(value: string) {
  return flatten(parseInline(value || ""));
}

export function norm(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function linkLabel(value: string) {
  return value.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");
}

/** Every way this value can appear on the page. */
export function shownAs(ref: FieldRef, value: string): string[] {
  if (!value?.trim()) return [];
  let base = value;
  if (ref.kind === "summary") base = value.replace(/^- /, "");
  const out = new Set<string>([norm(plain(base))]);
  if (ref.kind === "personal" && LINK_KEYS.has(ref.key)) out.add(norm(linkLabel(value)));
  return [...out].filter(Boolean);
}

export function sameRef(a: FieldRef | null | undefined, b: FieldRef | null | undefined) {
  return Boolean(a && b && JSON.stringify(a) === JSON.stringify(b));
}

/** Fields that wrap onto several lines while typing. */
export function isMultiline(ref: FieldRef) {
  return ref.kind === "bullet" || ref.kind === "summary" || ref.kind === "extraItem" || (ref.kind === "edu" && ref.key === "detail");
}

/** Lists where Enter starts a new item and Backspace on empty removes it. */
export function isListItem(ref: FieldRef) {
  return ref.kind === "bullet" || ref.kind === "extraItem" || ref.kind === "skill";
}

export function readField(data: ResumeData, ref: FieldRef): string {
  switch (ref.kind) {
    case "personal":
      return data.personal[ref.key] || "";
    case "summary":
      return (data.summary || "").split("\n")[ref.line] ?? "";
    case "exp":
      return data.experience.find((job) => job.id === ref.id)?.[ref.key] || "";
    case "bullet":
      return data.experience.find((job) => job.id === ref.id)?.bullets[ref.index] ?? "";
    case "edu":
      return data.education.find((item) => item.id === ref.id)?.[ref.key] || "";
    case "extraTitle":
      return (data.extras || []).find((extra) => extra.id === ref.id)?.title || "";
    case "extraItem":
      return (data.extras || []).find((extra) => extra.id === ref.id)?.items[ref.index] ?? "";
    case "skill":
      return data.skills[ref.group][ref.index] ?? "";
  }
}

/** Make sure the entry a canvas-only placeholder stands for exists before writing to it. */
function ensure(data: ResumeData, ref: FieldRef): ResumeData {
  if ((ref.kind === "exp" || ref.kind === "bullet") && ref.id === PH_EXP && !data.experience.some((job) => job.id === PH_EXP)) {
    return { ...data, experience: [...data.experience, { id: PH_EXP, role: "", company: "", location: "", start: "", end: "", current: false, bullets: [] }] };
  }
  if (ref.kind === "edu" && ref.id === PH_EDU && !data.education.some((item) => item.id === PH_EDU)) {
    return { ...data, education: [...data.education, { id: PH_EDU, degree: "", school: "", year: "", detail: "" }] };
  }
  return data;
}

function setAt(list: string[], index: number, value: string) {
  const next = [...list];
  while (next.length <= index) next.push("");
  next[index] = value;
  return next;
}

export function writeField(input: ResumeData, ref: FieldRef, value: string): ResumeData {
  const data = ensure(input, ref);
  switch (ref.kind) {
    case "personal":
      return { ...data, personal: { ...data.personal, [ref.key]: value } };
    case "summary": {
      const lines = (data.summary || "").split("\n");
      const prefix = lines[ref.line]?.startsWith("- ") && !value.startsWith("- ") ? "- " : "";
      lines[ref.line] = prefix + value;
      return { ...data, summary: lines.join("\n") };
    }
    case "exp":
      return { ...data, experience: data.experience.map((job) => (job.id === ref.id ? { ...job, [ref.key]: value } : job)) };
    case "bullet":
      return {
        ...data,
        experience: data.experience.map((job) =>
          job.id === ref.id ? { ...job, bullets: setAt(job.bullets, ref.index, value) } : job,
        ),
      };
    case "edu":
      return { ...data, education: data.education.map((item) => (item.id === ref.id ? { ...item, [ref.key]: value } : item)) };
    case "extraTitle":
      return { ...data, extras: (data.extras || []).map((extra) => (extra.id === ref.id ? { ...extra, title: value } : extra)) };
    case "extraItem":
      return {
        ...data,
        extras: (data.extras || []).map((extra) =>
          extra.id === ref.id ? { ...extra, items: setAt(extra.items, ref.index, value) } : extra,
        ),
      };
    case "skill":
      return {
        ...data,
        skills: { ...data.skills, [ref.group]: setAt(data.skills[ref.group], ref.index, value) },
      };
  }
}

/** Fields that can appear inside a clicked block, in reading order. */
export function fieldsFor(data: ResumeData, section: string, focus: string): FieldRef[] {
  const refs: FieldRef[] = [];
  if (section === "details") {
    PERSONAL_KEYS.forEach((key) => refs.push({ kind: "personal", key }));
    return refs;
  }
  if (section === "bio") {
    (data.summary || "").split("\n").forEach((_, line) => refs.push({ kind: "summary", line }));
    return refs;
  }
  if (section === "experience") {
    data.experience
      .filter((job) => !focus || job.id === focus)
      .forEach((job) => {
        refs.push(
          { kind: "exp", id: job.id, key: "role" },
          { kind: "exp", id: job.id, key: "company" },
          { kind: "exp", id: job.id, key: "location" },
          { kind: "exp", id: job.id, key: "start" },
          { kind: "exp", id: job.id, key: "end" },
        );
        (job.bullets.length ? job.bullets : [""]).forEach((_, index) => refs.push({ kind: "bullet", id: job.id, index }));
      });
    return refs;
  }
  if (section === "education") {
    data.education
      .filter((item) => !focus || item.id === focus)
      .forEach((item) => (["degree", "school", "year", "detail"] as const).forEach((key) => refs.push({ kind: "edu", id: item.id, key })));
    return refs;
  }
  if (section === "skills") {
    SKILL_GROUPS.forEach((group) => data.skills[group].forEach((_, index) => refs.push({ kind: "skill", group, index })));
    if (!refs.length) refs.push({ kind: "skill", group: "industry", index: 0 });
    return refs;
  }
  if (section === "extras") {
    (data.extras || [])
      .filter((extra) => !focus || extra.id === focus)
      .forEach((extra) => {
        refs.push({ kind: "extraTitle", id: extra.id });
        (extra.items.length ? extra.items : [""]).forEach((_, index) => refs.push({ kind: "extraItem", id: extra.id, index }));
      });
  }
  return refs;
}

/* ── Entries ─────────────────────────────────────────── */

export function entryKind(section: string): EntryKind | null {
  return section === "experience" || section === "education" || section === "extras" ? section : null;
}

function listOf(data: ResumeData, kind: EntryKind): Array<{ id: string }> {
  if (kind === "experience") return data.experience;
  if (kind === "education") return data.education;
  return data.extras || [];
}

function withList(data: ResumeData, kind: EntryKind, list: Array<{ id: string }>): ResumeData {
  if (kind === "experience") return { ...data, experience: list as ResumeData["experience"] };
  if (kind === "education") return { ...data, education: list as ResumeData["education"] };
  return { ...data, extras: list as NonNullable<ResumeData["extras"]> };
}

export function entryIndex(data: ResumeData, kind: EntryKind, id: string) {
  return listOf(data, kind).findIndex((item) => item.id === id);
}

export function entryCount(data: ResumeData, kind: EntryKind) {
  return listOf(data, kind).length;
}

/** A new entry after `afterId` (or at the end), filled with starter text so it shows on the page. */
export function addEntry(data: ResumeData, kind: EntryKind, afterId?: string): { data: ResumeData; id: string; first: FieldRef } {
  const id = newId();
  const list = [...listOf(data, kind)];
  const at = afterId ? list.findIndex((item) => item.id === afterId) + 1 : list.length;
  if (kind === "experience") {
    list.splice(at || list.length, 0, { id, role: "", company: "", location: "", start: "", end: "", current: false, bullets: [""] } as ResumeData["experience"][number]);
    return { data: withList(data, kind, list), id, first: { kind: "exp", id, key: "role" } };
  }
  if (kind === "education") {
    list.splice(at || list.length, 0, { id, degree: "", school: "", year: "", detail: "" } as ResumeData["education"][number]);
    return { data: withList(data, kind, list), id, first: { kind: "edu", id, key: "degree" } };
  }
  list.splice(at || list.length, 0, { id, title: "", items: [""] } as NonNullable<ResumeData["extras"]>[number]);
  return { data: withList(data, kind, list), id, first: { kind: "extraTitle", id } };
}

export function moveEntry(data: ResumeData, kind: EntryKind, id: string, dir: -1 | 1): ResumeData {
  const list = [...listOf(data, kind)];
  const from = list.findIndex((item) => item.id === id);
  const to = from + dir;
  if (from < 0 || to < 0 || to >= list.length) return data;
  [list[from], list[to]] = [list[to], list[from]];
  return withList(data, kind, list);
}

export function removeEntry(data: ResumeData, kind: EntryKind, id: string): ResumeData {
  return withList(data, kind, listOf(data, kind).filter((item) => item.id !== id));
}

/** Insert an empty list item after `ref` (bullet, extra line or skill) and return its ref. */
export function insertAfter(data: ResumeData, ref: FieldRef, value = ""): { data: ResumeData; ref: FieldRef } | null {
  if (ref.kind === "bullet") {
    const next = {
      ...data,
      experience: data.experience.map((job) => {
        if (job.id !== ref.id) return job;
        const bullets = [...job.bullets];
        bullets.splice(ref.index + 1, 0, value);
        return { ...job, bullets };
      }),
    };
    return { data: next, ref: { ...ref, index: ref.index + 1 } };
  }
  if (ref.kind === "extraItem") {
    const next = {
      ...data,
      extras: (data.extras || []).map((extra) => {
        if (extra.id !== ref.id) return extra;
        const items = [...extra.items];
        items.splice(ref.index + 1, 0, value);
        return { ...extra, items };
      }),
    };
    return { data: next, ref: { ...ref, index: ref.index + 1 } };
  }
  if (ref.kind === "skill") {
    const items = [...data.skills[ref.group]];
    items.splice(ref.index + 1, 0, value);
    return { data: { ...data, skills: { ...data.skills, [ref.group]: items } }, ref: { ...ref, index: ref.index + 1 } };
  }
  return null;
}

/** Remove a list item and return the ref of the one before it (if any). */
export function removeItem(data: ResumeData, ref: FieldRef): { data: ResumeData; prev: FieldRef | null } | null {
  if (ref.kind === "bullet") {
    const next = {
      ...data,
      experience: data.experience.map((job) => (job.id === ref.id ? { ...job, bullets: job.bullets.filter((_, index) => index !== ref.index) } : job)),
    };
    return { data: next, prev: ref.index > 0 ? { ...ref, index: ref.index - 1 } : { kind: "exp", id: ref.id, key: "role" } };
  }
  if (ref.kind === "extraItem") {
    const next = {
      ...data,
      extras: (data.extras || []).map((extra) => (extra.id === ref.id ? { ...extra, items: extra.items.filter((_, index) => index !== ref.index) } : extra)),
    };
    return { data: next, prev: ref.index > 0 ? { ...ref, index: ref.index - 1 } : { kind: "extraTitle", id: ref.id } };
  }
  if (ref.kind === "skill") {
    const items = data.skills[ref.group].filter((_, index) => index !== ref.index);
    return { data: { ...data, skills: { ...data.skills, [ref.group]: items } }, prev: ref.index > 0 ? { ...ref, index: ref.index - 1 } : null };
  }
  return null;
}

/** Add a skill to the group that already has the most, so it lands where the template lists skills. */
export function addSkill(data: ResumeData): { data: ResumeData; ref: FieldRef } {
  const group = [...SKILL_GROUPS].sort((a, b) => data.skills[b].length - data.skills[a].length)[0] || "industry";
  const items = [...data.skills[group], ""];
  return { data: { ...data, skills: { ...data.skills, [group]: items } }, ref: { kind: "skill", group, index: items.length - 1 } };
}

/** Add a line to an extra section (or a bullet to a job). */
export function addLine(data: ResumeData, kind: "experience" | "extras", id: string): { data: ResumeData; ref: FieldRef } | null {
  if (kind === "experience") {
    const job = data.experience.find((item) => item.id === id);
    if (!job) return null;
    return insertAfter(data, { kind: "bullet", id, index: job.bullets.length - 1 }, "");
  }
  const extra = (data.extras || []).find((item) => item.id === id);
  if (!extra) return null;
  return insertAfter(data, { kind: "extraItem", id, index: extra.items.length - 1 }, "");
}

/**
 * Whether the page draws this value exactly as typed, so the inline editor can
 * stay invisible over it (caret only). Bold/italic marks, list dashes and
 * shortened links are drawn differently, so those fields show their own text.
 */
export function canGhost(ref: FieldRef, raw: string) {
  if (!raw) return true;
  if (plain(raw) !== raw) return false;
  if (/\s{2,}|^\s/.test(raw)) return false;
  if (ref.kind === "summary" && /^- /.test(raw)) return false;
  if (ref.kind === "personal" && LINK_KEYS.has(ref.key)) return linkLabel(raw) === raw;
  return true;
}

import { sampleForTemplate } from "./content";
import type { ResumeData, TemplateId } from "./types";

/**
 * Template pictures (/resume-templates/*.webp) must show one full page: no
 * section cut off at the bottom edge and no empty band under the content.
 * Every layout starts from a richer sample than it needs, and `trimToFit`
 * removes content from the bottom of whichever column runs over, a step at a
 * time, until the page is just full.
 */

const EXTRA_BULLETS: Record<string, string[]> = {
  "exp-fieldnote": ["Mentored two junior designers through their first product launches."],
  "exp-loom": ["Ran weekly design critiques with the product and engineering leads."],
};

const EXTRA_SECTIONS: NonNullable<ResumeData["extras"]> = [
  {
    id: "extra-volunteer",
    title: "Volunteering",
    items: ["Design mentor, ADPList — 2021–present", "Workshop lead, Bengaluru UX Meetup — 2019–2022"],
  },
  {
    id: "extra-courses",
    title: "Courses",
    items: ["Advanced Design Systems — Figma Config, 2023", "Service Design — IDEO U, 2021", "Data for Designers — Coursera, 2020"],
  },
];

/** Only for layouts that are still short after level 0 (roomy two-column pages). */
const LEVEL_TWO_JOB: ResumeData["experience"][number] = {
  id: "exp-elxsi",
  role: "Design Intern",
  company: "Tata Elxsi",
  location: "Bengaluru",
  start: "06/2017",
  end: "05/2018",
  current: false,
  bullets: ["Prototyped in-car infotainment screens for a European client.", "Built a reusable icon set adopted across three product teams."],
};

const LEVEL_TWO_EXTRA: NonNullable<ResumeData["extras"]>[number] = {
  id: "extra-honours",
  title: "Awards",
  items: ["Red Dot Award — Communication Design, 2022", "Kyoorius Design Award — Digital, 2019"],
};

/** How many richer sample levels exist (0 = default). */
export const MAX_SAMPLE_LEVEL = 1;

/**
 * The fullest sample a layout could show; trimmed per template to one page.
 * Level 1 adds a fourth role, an Awards section and more skills for layouts
 * that are still short at level 0.
 */
export function richSampleForTemplate(templateId: TemplateId, level = 0): ResumeData {
  const base = sampleForTemplate(templateId);
  const extras = [...(base.extras || [])];
  // Before "Links", so the trim (bottom-up) drops links first and keeps the richer sections.
  const linksAt = extras.findIndex((extra) => extra.id === "extra-links");
  const added = [...EXTRA_SECTIONS, ...(level >= 1 ? [LEVEL_TWO_EXTRA] : [])];
  extras.splice(linksAt >= 0 ? linksAt : extras.length, 0, ...added.map((extra) => ({ ...extra, items: [...extra.items] })));
  return {
    ...base,
    experience: [
      ...base.experience.map((job) => ({ ...job, bullets: [...job.bullets, ...(EXTRA_BULLETS[job.id] || [])] })),
      ...(level >= 1 ? [{ ...LEVEL_TWO_JOB, bullets: [...LEVEL_TWO_JOB.bullets] }] : []),
    ],
    skills: level >= 1 ? { ...base.skills, other: [...base.skills.other, "Workshop Facilitation", "Motion Design"] } : base.skills,
    extras,
  };
}

/** One block of the rendered page, measured against the bottom limit. */
export type FitBlock = {
  section: string;
  focus: string;
  top: number;
  bottom: number;
};

const MIN_ITEMS = 2;
const MIN_SKILLS = 5;
const MIN_BULLETS = 2;

function popSkill(data: ResumeData): ResumeData | null {
  const { industry, tools, other } = data.skills;
  if (industry.length + tools.length + other.length <= MIN_SKILLS) return null;
  if (other.length) return { ...data, skills: { ...data.skills, other: other.slice(0, -1) } };
  if (tools.length) return { ...data, skills: { ...data.skills, tools: tools.slice(0, -1) } };
  return { ...data, skills: { ...data.skills, industry: industry.slice(0, -1) } };
}

function dropExtra(data: ResumeData, id: string): ResumeData {
  return { ...data, extras: (data.extras || []).filter((extra) => extra.id !== id) };
}

/**
 * One trim step for every block that runs past `limit`. A section whose heading
 * is already below the limit goes entirely; one that only spills loses its
 * last item. Returns null when nothing more can be trimmed.
 */
export function trimToFit(data: ResumeData, blocks: FitBlock[], limit: number): ResumeData | null {
  const groups = new Map<string, { section: string; focus: string; top: number; bottom: number }>();
  for (const block of blocks) {
    const key = `${block.section}:${block.focus}`;
    const group = groups.get(key);
    if (group) {
      group.top = Math.min(group.top, block.top);
      group.bottom = Math.max(group.bottom, block.bottom);
    } else {
      groups.set(key, { ...block });
    }
  }
  const spilling = [...groups.values()].filter((group) => group.bottom > limit).sort((a, b) => b.top - a.top);
  if (!spilling.length) return null;

  let next = data;
  let changed = false;
  for (const group of spilling) {
    const whollyBelow = group.top > limit - 24;
    if (group.section === "extras") {
      const extra = (next.extras || []).find((item) => item.id === group.focus);
      if (!extra) continue;
      next = whollyBelow || extra.items.length <= MIN_ITEMS ? dropExtra(next, extra.id) : { ...next, extras: (next.extras || []).map((item) => (item.id === extra.id ? { ...item, items: item.items.slice(0, -1) } : item)) };
      changed = true;
    } else if (group.section === "skills") {
      const popped = popSkill(next);
      if (popped) {
        next = popped;
        changed = true;
      }
    } else if (group.section === "experience") {
      const job = next.experience.find((item) => item.id === group.focus);
      if (!job) continue;
      if (job.bullets.length > MIN_BULLETS && !whollyBelow) {
        next = { ...next, experience: next.experience.map((item) => (item.id === job.id ? { ...item, bullets: item.bullets.slice(0, -1) } : item)) };
        changed = true;
      } else if (next.experience.length > 2) {
        next = { ...next, experience: next.experience.filter((item) => item.id !== job.id) };
        changed = true;
      }
    } else if (group.section === "education") {
      if (next.education.length > 1) {
        const last = next.education[next.education.length - 1];
        next = { ...next, education: next.education.filter((item) => item.id !== (group.focus || last.id)) };
        changed = true;
      }
    }
  }
  // Something spills but the spilling section is already at its minimum (e.g.
  // Harbor's skill bars): give up content above it instead — the last extra,
  // then a bullet from the longest role, then the oldest school.
  if (!changed && (next.extras || []).length) {
    const extras = next.extras || [];
    next = dropExtra(next, extras[extras.length - 1].id);
    changed = true;
  }
  if (!changed) {
    const longest = [...next.experience].sort((a, b) => b.bullets.length - a.bullets.length)[0];
    if (longest && longest.bullets.length > MIN_BULLETS) {
      next = { ...next, experience: next.experience.map((item) => (item.id === longest.id ? { ...item, bullets: item.bullets.slice(0, -1) } : item)) };
      changed = true;
    } else if (next.education.length > 1) {
      next = { ...next, education: next.education.slice(0, -1) };
      changed = true;
    }
  }
  return changed ? next : null;
}

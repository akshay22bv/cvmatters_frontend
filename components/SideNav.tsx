"use client";

import type { ReactNode } from "react";
import {
  IconBio,
  IconDownload,
  IconGlobe,
  IconPage,
  IconSchool,
  IconSkills,
  IconTarget,
  IconUser,
  IconWork,
} from "./icons";
import { checkpoints, completeness } from "@/lib/progress";
import type { PanelId, ResumeData } from "@/lib/types";

export const SECTIONS: {
  id: PanelId;
  title: string;
  label: string;
  Icon: () => ReactNode;
}[] = [
  { id: "details", title: "Details", label: "Details", Icon: IconUser },
  { id: "bio", title: "Summary", label: "Summary", Icon: IconBio },
  { id: "experience", title: "Experience", label: "Work", Icon: IconWork },
  { id: "education", title: "Education", label: "School", Icon: IconSchool },
  { id: "skills", title: "Skills", label: "Skills", Icon: IconSkills },
  { id: "extras", title: "Extra sections", label: "Extra", Icon: IconPage },
  { id: "publish", title: "Publish", label: "Web", Icon: IconGlobe },
  { id: "job", title: "Job post", label: "Job", Icon: IconTarget },
  { id: "compare", title: "Download", label: "PDF", Icon: IconDownload },
];

/** Section order — used when swiping the form sideways between panels. */
export const DOCK_ORDER: PanelId[] = SECTIONS.map((item) => item.id);

/** The builder's steps, one section each. The job post is not a step. */
export const CV_STEPS: { id: string; title: string; panels: PanelId[] }[] = [
  { id: "details", title: "Details", panels: ["details"] },
  { id: "bio", title: "Summary", panels: ["bio"] },
  { id: "experience", title: "Experience", panels: ["experience"] },
  { id: "education", title: "Education", panels: ["education"] },
  { id: "skills", title: "Skills", panels: ["skills"] },
  { id: "extras", title: "Extra sections", panels: ["extras"] },
  { id: "publish", title: "Publish", panels: ["publish"] },
  { id: "compare", title: "Download", panels: ["compare"] },
];

/** Which step a section belongs to (the job post, opened by link only, counts as Download). */
export function stepIndexOf(panel: PanelId | null) {
  if (!panel) return -1;
  if (panel === "job") return CV_STEPS.length - 1;
  return CV_STEPS.findIndex((step) => step.panels.includes(panel));
}

/** A step is done when every required section in it is filled in. */
export function stepDone(index: number, data: ResumeData, jobDescription: string, published = false) {
  const step = CV_STEPS[index];
  if (!step) return false;
  if (step.id === "publish") return published;
  if (step.id === "compare") return completeness(data) >= 100;
  if (step.id === "extras") return sectionFilled("extras", data, jobDescription);
  return step.panels.every((id) => sectionFilled(id, data, jobDescription));
}

/** What a section shows under its name in the step list. */
export function sectionTally(id: PanelId, data: ResumeData, jobDescription: string) {
  const mark = checkpoints(data).find((item) => item.id === id);
  if (mark) return mark.tally === "Empty" ? "Not started" : mark.tally;
  if (id === "extras") {
    const count = (data.extras || []).filter((extra) => extra.title.trim()).length;
    return count ? `${count} ${count === 1 ? "section" : "sections"}` : "Optional";
  }
  if (id === "job") return jobDescription.trim() ? "Added" : "Optional";
  if (id === "publish") return "Optional";
  if (id === "compare") return `${completeness(data)}% ready`;
  return "";
}

export function sectionFilled(id: PanelId, data: ResumeData, jobDescription: string) {
  const mark = checkpoints(data).find((item) => item.id === id);
  if (mark) return mark.done;
  if (id === "extras") {
    return (data.extras || []).some((extra) => extra.title.trim() || extra.items.some((line) => line.trim()));
  }
  if (id === "job") return jobDescription.trim().length > 40;
  if (id === "compare") return completeness(data) >= 80;
  return false;
}


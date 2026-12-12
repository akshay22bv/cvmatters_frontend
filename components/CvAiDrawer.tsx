"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { runAiCommand } from "@/lib/api";
import type { ResumeData, TemplateId } from "@/lib/types";
import { IconAiDots, IconArrowUp, IconX, Spark } from "./icons";

type Snapshot = {
  templateId: TemplateId;
  data: ResumeData;
};

type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  error?: boolean;
  undoSnapshot?: Snapshot;
  undone?: boolean;
};

type RecCard = {
  id: string;
  tone: "blue" | "pink" | "green" | "amber";
  title: string;
  desc: string;
  prompt: string;
};

function firstNameOf(raw: string | undefined) {
  const clean = String(raw || "").trim();
  if (!clean) return "";
  const first = clean.split(/\s+/)[0] || "";
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : "";
}

function recommendationsFor(section: string): RecCard[] {
  const summaryCard: RecCard = {
    id: "summary",
    tone: "blue",
    title: "Write or sharpen summary",
    desc: "A short, clear summary from your role.",
    prompt: "Write and polish a concise summary for my CV",
  };
  const expCard: RecCard = {
    id: "experience",
    tone: "pink",
    title: "Strengthen experience bullets",
    desc: "Stronger verbs, tighter bullet points.",
    prompt: "Strengthen and polish my experience bullets",
  };
  const skillsCard: RecCard = {
    id: "skills",
    tone: "green",
    title: "Suggest relevant skills",
    desc: "Skills that match your job title.",
    prompt: "Suggest and add relevant skills for my role",
  };
  const designCard: RecCard = {
    id: "design",
    tone: "amber",
    title: "Style, color & 1-page fit",
    desc: "Colour, font and fit on one page.",
    prompt: "Change accent color to royal blue and fit resume cleanly on 1 page",
  };

  if (section === "experience") {
    return [
      { ...expCard, tone: "blue" },
      { ...summaryCard, tone: "pink" },
      skillsCard,
      designCard,
    ];
  }
  if (section === "skills") {
    return [
      { ...skillsCard, tone: "blue" },
      expCard,
      { ...summaryCard, tone: "green" },
      designCard,
    ];
  }
  if (section === "education") {
    return [
      {
        id: "edu-order",
        tone: "blue",
        title: "Highlight education first",
        desc: "Show your degree near the top.",
        prompt: "Move education above experience",
      },
      expCard,
      skillsCard,
      designCard,
    ];
  }
  if (section === "job") {
    return [
      {
        id: "tailor",
        tone: "blue",
        title: "Tailor CV to this job post",
        desc: "Match your CV to the job post.",
        prompt: "Tailor my summary and experience bullets to this job description",
      },
      skillsCard,
      expCard,
      designCard,
    ];
  }
  if (section === "extras") {
    return [
      {
        id: "add-cert",
        tone: "blue",
        title: "Add certifications section",
        desc: "List courses and certificates.",
        prompt: "Add a Certifications section to my CV",
      },
      {
        id: "add-projects",
        tone: "pink",
        title: "Add projects section",
        desc: "Show your best projects.",
        prompt: "Add a Projects section with bullet points for my top projects",
      },
      {
        id: "add-custom",
        tone: "green",
        title: "Add a custom section",
        desc: "Volunteering, publications and more.",
        prompt: "Add a new section called Volunteer experience to my CV",
      },
      designCard,
    ];
  }

  return [summaryCard, expCard, skillsCard, designCard];
}

function followupsFor(lastUserPrompt: string) {
  const lower = lastUserPrompt.toLowerCase();
  if (/\b(template|layout)\b/.test(lower)) {
    return [
      { label: "Try another template", prompt: "Change to another template" },
      { label: "Change color", prompt: "Change accent color" },
      { label: "Change font", prompt: "Change the font" },
      { label: "Fit on 1 page", prompt: "Fit resume on 1 page" },
    ];
  }
  if (/\b(color|colour|accent|font|serif|sans|align|justify|page|spacing)\b/.test(lower)) {
    return [
      { label: "Try another color", prompt: "Change accent color" },
      { label: "Try another font", prompt: "Change the font" },
      { label: "Switch template", prompt: "Change the template" },
      { label: "Reset style", prompt: "Reset style" },
    ];
  }
  if (/\b(skill)\b/.test(lower)) {
    return [
      { label: "Polish bullets", prompt: "Strengthen and polish my experience bullets" },
      { label: "Sharpen summary", prompt: "Write and polish a concise summary for my CV" },
      { label: "Switch template", prompt: "Change the template" },
      { label: "Fit on 1 page", prompt: "Fit resume on 1 page" },
    ];
  }
  return [
    { label: "Suggest skills", prompt: "Suggest and add relevant skills for my role" },
    { label: "Polish bullets", prompt: "Strengthen and polish my experience bullets" },
    { label: "Switch template", prompt: "Change the template" },
    { label: "Change color", prompt: "Change accent color" },
  ];
}

const SECTION_NAMES: Record<string, string> = {
  details: "Details",
  bio: "Summary",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  extras: "Extra sections",
  publish: "Publish",
  compare: "Download",
  job: "Job post",
};

const UNDO_PROMPT = /^\s*(?:please\s+)?(?:undo|revert|rever|roll\s*back|go\s+back)\b(?:\s+(?:the|that|this|my|last|your|all|changes?|change|edit|edits|in|on|to|cv|resume|it|please)\b)*[\s.!]*$/i;

const THINKING_STEPS = ["Thinking", "Reading your CV", "Making the changes", "Almost done"];

/** Shown in the thread while the AI request is in flight: the AI mark animates and a shimmering status label steps on. */
function AiThinking() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setStep((n) => Math.min(n + 1, THINKING_STEPS.length - 1)), 2200);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="cva-msg is-assistant is-thinking" role="status" aria-live="polite">
      <span className="cva-avatar is-loading" aria-hidden="true">
        <IconAiDots size={12} />
      </span>
      <div className="cva-bubble">
        <p className="ai-shimmer" key={step}>
          {THINKING_STEPS[step]}…
        </p>
      </div>
    </div>
  );
}

export function CvAiDrawer({
  open,
  onClose,
  userName,
  section,
  templateId,
  data,
  jobDescription,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  userName?: string;
  section: string;
  templateId: TemplateId;
  data: ResumeData;
  jobDescription: string;
  onApply: (next: { templateId: TemplateId; data: ResumeData }) => void;
}) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [showRecs, setShowRecs] = useState(true);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    // Only auto-focus on pointer-fine desktops; mobile opens cleanly without slamming the keyboard up.
    const isDesktop = typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;
    const timer = isDesktop ? window.setTimeout(() => inputRef.current?.focus(), 160) : null;
    return () => {
      window.removeEventListener("keydown", onKey);
      if (timer != null) window.clearTimeout(timer);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, busy, showRecs]);

  // Auto-grow the composer to fit its text, up to the CSS max-height (then it scrolls).
  useLayoutEffect(() => {
    const box = inputRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight}px`;
  }, [query]);

  const send = async (rawPrompt?: string) => {
    const prompt = (rawPrompt ?? query).trim();
    if (!prompt || busy) return;

    const prev: Snapshot = { templateId, data };
    const userMsg: Message = { id: `u-${Date.now()}`, role: "user", text: prompt };
    setMessages((list) => [...list, userMsg]);
    setShowRecs(false);
    setQuery("");

    // "Undo" / "revert my changes" is handled here: the server can't see earlier versions, but this thread can.
    if (UNDO_PROMPT.test(prompt)) {
      const last = [...messages].reverse().find((m) => m.undoSnapshot && !m.undone);
      if (last?.undoSnapshot) onApply(last.undoSnapshot);
      setMessages((list) => [
        ...list.map((m) => (last && m.id === last.id ? { ...m, undone: true } : m)),
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: last ? "Reverted my last change to your CV." : "There's no AI change to undo yet.",
        },
      ]);
      return;
    }

    setBusy(true);

    try {
      const result = await runAiCommand({
        prompt,
        section,
        templateId,
        data,
        jobDescription,
      });

      if (result.changed) {
        onApply({ templateId: result.templateId, data: result.data });
      }

      setMessages((list) => [
        ...list,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: result.reply || "Updated your CV.",
          undoSnapshot: result.changed ? prev : undefined,
        },
      ]);
    } catch (error) {
      setMessages((list) => [
        ...list,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          text: error instanceof Error ? error.message : "Could not run that edit right now.",
          error: true,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const undoMessage = (msgId: string) => {
    const target = messages.find((m) => m.id === msgId);
    if (!target?.undoSnapshot || target.undone) return;
    onApply(target.undoSnapshot);
    setMessages((list) => list.map((m) => (m.id === msgId ? { ...m, undone: true } : m)));
  };

  if (!open) return null;

  const firstName = firstNameOf(data.personal.fullName) || firstNameOf(userName);
  const recs = recommendationsFor(section);
  const showingHome = showRecs || messages.length === 0;

  const followups = followupsFor([...messages].reverse().find((m) => m.role === "user")?.text || "");

  return (
    <div className="cva-wrap" role="presentation">
      <button type="button" className="cva-scrim" aria-label="Close AI assistant" onClick={onClose} />
      <aside className="cva" role="dialog" aria-label="AI assistant">
        <header className="cva-head">
          <span className="cva-badge" aria-hidden="true">
            <IconAiDots size={16} />
          </span>
          <div className="cva-head-copy">
            <strong>AI assistant</strong>
            <span>Working on: {SECTION_NAMES[section] || "Your CV"}</span>
          </div>
          {!showingHome ? (
            <button type="button" className="cva-head-btn" onClick={() => setShowRecs(true)}>
              Suggestions
            </button>
          ) : null}
          <button type="button" className="cva-x" aria-label="Close AI assistant" onClick={onClose}>
            <IconX />
          </button>
        </header>

        <div className="cva-scroll" ref={scrollRef}>
          {showingHome ? (
            <div className="cva-home">
              <h2 className="cva-greet">{firstName ? `Hi ${firstName}, how can I help?` : "How can I help?"}</h2>
              <p className="cva-lead">Pick a suggestion or type what you want. I edit your CV directly, and you can undo any change.</p>
              <div className="cva-recs">
                {recs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`cva-rec is-${item.tone}`}
                    disabled={busy}
                    onClick={() => void send(item.prompt)}
                  >
                    <span className="cva-rec-icon" aria-hidden="true">
                      <Spark />
                    </span>
                    <span className="cva-rec-copy">
                      <strong>{item.title}</strong>
                      <span>{item.desc}</span>
                    </span>
                    <span className="cva-rec-go" aria-hidden="true">
                      →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="cva-thread">
              {messages.map((msg) => (
                <div key={msg.id} className={`cva-msg is-${msg.role}${msg.error ? " is-error" : ""}`}>
                  {msg.role === "assistant" ? (
                    <span className="cva-avatar" aria-hidden="true">
                      <IconAiDots size={12} />
                    </span>
                  ) : null}
                  <div className="cva-bubble">
                    <p>{msg.text}</p>
                    {msg.undoSnapshot ? (
                      <button
                        type="button"
                        className="cva-undo"
                        disabled={msg.undone}
                        onClick={() => undoMessage(msg.id)}
                      >
                        {msg.undone ? "Change undone" : "↶ Undo this change"}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}

              {busy ? <AiThinking /> : null}
            </div>
          )}
        </div>

        <footer className="cva-foot">
          {!showingHome && !busy ? (
            <div className="cva-chips" aria-label="Quick follow-ups">
              {followups.map((chip) => (
                <button key={chip.label} type="button" className="cva-chip" onClick={() => void send(chip.prompt)}>
                  {chip.label}
                </button>
              ))}
            </div>
          ) : null}
          <form
            className="cva-composer"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <textarea
              ref={inputRef}
              className="cva-input"
              rows={1}
              value={query}
              disabled={busy}
              placeholder="Ask anything, or paste a job post…"
              aria-label="Ask AI anything about your CV"
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                // Enter sends; Shift+Enter adds a line. Leave IME composition alone.
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void send();
                }
              }}
            />
            <button type="submit" className="cva-send" disabled={busy || !query.trim()} aria-label="Send">
              {busy ? <span className="ai-composer-spin" aria-hidden="true" /> : <IconArrowUp />}
            </button>
          </form>
          <p className="cva-note">AI can make mistakes. Check changes before you download.</p>
        </footer>
      </aside>
    </div>
  );
}

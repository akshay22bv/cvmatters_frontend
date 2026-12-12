"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppNav } from "./AppNav";
import { BioStep, DetailsStep, EducationStep, ExperienceStep, SkillsStep } from "./EditorSteps";
import { ExamplesBrowsePage } from "./ExamplesBrowsePage";
import { ExtrasStep } from "./ExtrasStep";
import { JobStep } from "./JobStep";
import { PlanDialog } from "./PlanDialog";
import { ProfilePage } from "./ProfilePage";
import { PublicCvPage } from "./PublicCvPage";
import { ResumeView } from "./ResumeSheet";
import { StepCard } from "./StepCard";
import { AboutPage } from "./AboutPage";
import { ContactPage } from "./ContactPage";
import { Landing, type DashIntent } from "./Landing";
import { StartPage } from "./StartPage";
import { LoadScreen } from "./LoadScreen";
import { CvAiDrawer } from "./CvAiDrawer";
import { CvMobileChrome, CvPreviewFab, CvTopBar, SliceBack, SliceContinue, SliceViewCv } from "./CvChrome";
import { CV_STEPS, stepIndexOf } from "./SideNav";
import { TemplateDialog } from "./TemplateDialog";
import { TemplateStudio } from "./TemplateStudio";
import { MyWebsiteCard } from "./MyWebsiteCard";
import { PlaceholderLabels } from "./Field";
import { useRowSort } from "@/lib/useRowSort";
import { IconAiDots, IconArrowUp, IconCheck, IconDownload, IconOpenBook, IconPalette, IconRedo, IconSpinner, IconUndo } from "./icons";
import { adjustResume, ensureResume, importResume, improveText, loadMine, loadRatings, readJobLink, updateResume } from "@/lib/api";
import { blank, resumeTextExport, sampleForTemplate } from "@/lib/content";
import { siteUrl } from "@/lib/site";
import { loginPath, panelPath, pathToView, publicResumePath } from "@/lib/paths";
import { checkpoints, completeness } from "@/lib/progress";
import { isBodySectionId, resolveSectionOrder, sectionOnCv, toggleHiddenSection, type BodySectionId } from "@/lib/sectionOrder";
import { stepErrors } from "@/lib/validate";
import { useAccount } from "@/lib/useAccount";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { downloadResumePdf, printResume } from "@/lib/pdf";
import { newId } from "@/lib/id";
import { isFontId, isTemplateId, readTemplateId, type Category, type PanelId, type RatingSummary, type ResumeData, type ResumeRecord, type TemplateId } from "@/lib/types";


type Snapshot = {
  id: string | null;
  templateId: TemplateId;
  category: Category;
  isPublic: boolean;
  slug: string | null;
  jobDescription: string;
  data: ResumeData;
  updatedAt?: string;
};

const OWNER_KEY = "cv-matters-owner";
const ACTIVE_KEY = "cv-matters-active";
const AFTER_AUTH_KEY = "cv-matters-after-auth";

function ownerKey() {
  const existing = localStorage.getItem(OWNER_KEY);
  if (existing) return existing;
  const created = newId();
  localStorage.setItem(OWNER_KEY, created);
  return created;
}

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export default function Builder() {
  const pathname = usePathname();
  const router = useRouter();
  const [search, setSearch] = useState("");
  useEffect(() => {
    setSearch(window.location.search || "");
  }, [pathname]);
  const view = pathToView(pathname, search);
  /** /start?template=mint — set by the public /templates pages' "Use this template" links. */
  const templateParam = new URLSearchParams(search).get("template") || undefined;
  const templateFromUrl = isTemplateId(templateParam) ? templateParam : undefined;
  const authReturnPath = `${pathname}${search}`;
  const goToLogin = (next?: string) => {
    router.push(loginPath(next ?? authReturnPath));
  };
  const [mode, setMode] = useState<"loading" | "start" | "ready">("loading");
  const [panel, setPanel] = useState<PanelId | null>(null);

  const goPanel = (id: PanelId) => {
    if (id !== panel) setPanel(id);
    router.push(panelPath(id), { scroll: false });
  };
  const [rating, setRating] = useState<RatingSummary | undefined>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error" | "idle">("idle");
  const [improving, setImproving] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [aiNote, setAiNote] = useState("");
  const [picked, setPicked] = useState<{ section: PanelId; focusId?: string; tick: number } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  /** From the desktop editor: which page to open at, and its zoom so the preview page is the same width. */
  const [previewInfo, setPreviewInfo] = useState<{ page: number; zoom: number } | null>(null);
  const previewBodyRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!previewOpen) {
      setPreviewInfo(null);
      return;
    }
    const page = previewInfo?.page ?? 0;
    if (!page) return;
    const frame = requestAnimationFrame(() => {
      const slot = previewBodyRef.current?.querySelectorAll<HTMLElement>(".page-slot")[page];
      slot?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [previewOpen, previewInfo]);
  useEffect(() => {
    if (!previewOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setPreviewOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [previewOpen]);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [lookIntent, setLookIntent] = useState<"layout" | "look">("layout");
  const [page, setPage] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [gate, setGate] = useState<null | "plan">(null);
  const [gateReason, setGateReason] = useState("");
  const mobileNarrow = useMediaQuery("(max-width: 860px)");
  /** Desktop edits right on the template (inline studio); phones keep the step-by-step forms. */
  const deskStudio = useMediaQuery("(min-width: 769px)");
  const phoneEditor = useMediaQuery("(max-width: 768px)");
  const [snapshot, setSnapshot] = useState<Snapshot>({
    id: null,
    templateId: "mint",
    category: "Design",
    isPublic: false,
    slug: null,
    jobDescription: "",
    data: blank,
  });

  /** Undo / redo for everything written in the editor. Typing bursts count as one step. */
  const history = useRef<{ past: ResumeData[]; future: ResumeData[]; prev: ResumeData | null; at: number; skip: boolean }>({
    past: [],
    future: [],
    prev: null,
    at: 0,
    skip: false,
  });
  const [, setHistoryTick] = useState(0);
  const [copied, setCopied] = useState<"idle" | "done" | "error">("idle");

  const owner = useRef("");
  const account = useAccount(() => owner.current);
  const afterGate = useRef<null | "download" | "print">(null);

  const live = useRef(snapshot);
  live.current = snapshot;
  const booted = useRef(false);
  const saveLock = useRef({ running: false, pending: false });
  const scrollRef = useRef<HTMLDivElement>(null);
  const swipeRef = useRef<{ x: number; y: number; locked: "x" | "y" | null } | null>(null);

  const patch = (next: Partial<Snapshot>) => {
    setSnapshot((current) => ({ ...current, ...next }));
  };

  /** Download step: drag sections into the order they print. Off-page sections keep their slots. */
  const sort = useRowSort((ids) => {
    const listed = ids.filter(isBodySectionId);
    const slots = new Set(listed);
    let next = 0;
    const order = resolveSectionOrder(live.current.data).map((id) => (slots.has(id) ? listed[next++] : id));
    patch({ data: { ...live.current.data, sectionOrder: order } });
  });

  const applyRecord = (record: ResumeRecord) => {
    booted.current = false;
    history.current = { past: [], future: [], prev: null, at: 0, skip: false };
    sessionStorage.setItem(ACTIVE_KEY, record.id);
    setSnapshot({
      id: record.id,
      templateId: readTemplateId(record.templateId),
      category: record.category,
      isPublic: record.isPublic,
      slug: record.slug || null,
      jobDescription: record.jobDescription,
      updatedAt: record.updatedAt,
      data: {
        ...blank,
        ...record.data,
        fontId: isFontId(record.data.fontId) ? record.data.fontId : "sans",
        personal: { ...blank.personal, ...record.data.personal },
      },
    });
    if (record.rating) setRating(record.rating);
  };

  const flush = async () => {
    const lock = saveLock.current;
    if (lock.running) {
      lock.pending = true;
      return;
    }
    lock.running = true;
    try {
      do {
        lock.pending = false;
        const current = live.current;
        if (!current.id || !owner.current) break;
        setSaveState("saving");
        await updateResume(current.id, {
          ownerKey: owner.current,
          templateId: readTemplateId(current.templateId),
          category: current.category,
          isPublic: current.isPublic,
          jobDescription: current.jobDescription,
          data: current.data,
        });
        setSaveState("saved");
      } while (lock.pending);
    } catch {
      setSaveState("error");
    } finally {
      lock.running = false;
    }
  };

  const signedInUserId = account.user?.id || null;

  useEffect(() => {
    let cancelled = false;
    owner.current = ownerKey();
    const active = sessionStorage.getItem(ACTIVE_KEY) || "";
    const open = (id?: string) => loadMine(owner.current, id);
    open(active || undefined)
      .catch(() => (active ? open() : Promise.reject(new Error("None"))))
      .then((record) => {
        if (cancelled || !record) return;
        applyRecord(record);
        setMode("ready");
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        const message = reason instanceof Error ? reason.message : "";
        if (message !== "None" && !message.includes("404")) {
          setError("Can't reach the server. Start it, then refresh.");
        }
        setMode("start");
      });
    return () => {
      cancelled = true;
    };
  }, [signedInUserId]);

  useEffect(() => {
    if (mode !== "ready" || !snapshot.id) return;
    if (!booted.current) {
      booted.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      void flush();
    }, 600);
    return () => window.clearTimeout(timer);
  }, [mode, snapshot]);

  useEffect(() => {
    const h = history.current;
    const data = snapshot.data;
    if (mode !== "ready" || h.prev === null) {
      h.prev = data;
      return;
    }
    if (h.prev === data) return;
    if (h.skip) {
      h.skip = false;
      h.prev = data;
      setHistoryTick((tick) => tick + 1);
      return;
    }
    const now = Date.now();
    if (now - h.at > 900) {
      h.past.push(h.prev);
      if (h.past.length > 80) h.past.shift();
    }
    h.at = now;
    h.future = [];
    h.prev = data;
    setHistoryTick((tick) => tick + 1);
  }, [mode, snapshot.data]);

  const undo = () => {
    const h = history.current;
    const previous = h.past.pop();
    if (!previous) return;
    h.future.push(live.current.data);
    h.skip = true;
    h.at = 0;
    patch({ data: previous });
  };

  const redo = () => {
    const h = history.current;
    const next = h.future.pop();
    if (!next) return;
    h.past.push(live.current.data);
    h.skip = true;
    h.at = 0;
    patch({ data: next });
  };

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(resumeTextExport(live.current.data));
      setCopied("done");
    } catch {
      setCopied("error");
    }
    window.setTimeout(() => setCopied("idle"), 2400);
  };

  useEffect(() => {
    setPage(0);
    setShowErrors(false);
  }, [panel]);

  useEffect(() => {
    setShowErrors(false);
  }, [page]);

  /** Four steps; each shows its sections together on one screen. */
  const stepIndex = stepIndexOf(panel);
  const shown: PanelId[] = panel === "job" ? ["job"] : stepIndex >= 0 ? CV_STEPS[stepIndex].panels : [];
  const lastStep = stepIndex === CV_STEPS.length - 1;
  const goStep = (index: number) => {
    const step = CV_STEPS[index];
    if (step) goPanel(step.panels[0]);
  };
  const goBack = () => {
    if (panel === "job") goPanel("compare");
    else if (stepIndex > 0) goStep(stepIndex - 1);
  };

  useEffect(() => {
    // Opening a later section of a step (e.g. clicking the summary on the page) scrolls to it.
    const node = panel ? scrollRef.current?.querySelector<HTMLElement>(`[data-panel="${panel}"]`) : null;
    if (node && shown[0] !== panel) {
      node.scrollIntoView({ block: "start" });
      return;
    }
    scrollRef.current?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scroll only when the section changes
  }, [panel, page]);

  const onSwipeStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, button, a, [contenteditable='true'], .fld-box, .rich-line")) return;
    swipeRef.current = { x: event.clientX, y: event.clientY, locked: null };
  };

  const onSwipeMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = swipeRef.current;
    if (!start || start.locked) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
    start.locked = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
  };

  const onSwipeEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start || start.locked !== "x" || stepIndex < 0) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) < 56) return;
    if (dx < 0 && stepIndex < CV_STEPS.length - 1) goStep(stepIndex + 1);
    else if (dx > 0) goBack();
  };

  useEffect(() => {
    if (pathname === "/home") router.replace("/");
  }, [pathname, router]);

  useEffect(() => {
    if (mode === "loading") return;
    if (view.kind === "start") return;
    if (view.kind === "cv" && view.section !== panel) setPanel(view.section);
  }, [mode, pathname]);

  useEffect(() => {
    if (!snapshot.id) return;
    loadRatings(snapshot.id)
      .then((next) => setRating({ average: next.average, count: next.count, mine: next.mine }))
      .catch(() => {});
  }, [snapshot.id]);

  const onImprove = async (key: string, kind: "summary" | "bullets" | "tailor", text: string) => {
    setImproving(key);
    setAiNote("");
    try {
      const result = await improveText({
        kind,
        text,
        role: live.current.data.personal.title,
        jobDescription: live.current.jobDescription,
      });
      if (result.warning) setAiNote(result.warning);
      return result.text;
    } catch {
      setAiNote("Couldn't improve that just now.");
      return null;
    } finally {
      setImproving(null);
    }
  };

  const onAdjust = async (text: string) => {
    setAdjusting(true);
    setAiNote("");
    try {
      let job = text.trim();
      if (/^https?:\/\/\S+$/i.test(job)) {
        const read = await readJobLink(job);
        job = read.text;
      }
      const current = live.current;
      const result = await adjustResume({
        summary: current.data.summary,
        experience: current.data.experience,
        role: current.data.personal.title,
        jobDescription: job,
      });
      setSnapshot((latest) => ({
        ...latest,
        jobDescription: job,
        data: { ...latest.data, summary: result.summary, experience: result.experience },
      }));
    } catch {
      setAiNote("Couldn't adjust the CV from that post.");
    } finally {
      setAdjusting(false);
    }
  };

  const destination = (intent: DashIntent): PanelId => (intent === "job" ? "job" : "details");

  const afterCreateNavigate = (intent: DashIntent) => {
    const next = destination(intent);
    setPanel(next);
    router.push(panelPath(next));
  };

  /** Write this page over the saved CV, then open the section the dashboard asked for. */
  const replaceRecord = async (
    data: ResumeData,
    intent: DashIntent,
    templateId: TemplateId,
    extra?: { jobDescription?: string; category?: Category },
  ) => {
    const category = extra?.category || "Design";
    const record = await ensureResume(owner.current, templateId, category, data);
    const saved = await updateResume(record.id, {
      ownerKey: owner.current,
      templateId,
      category,
      isPublic: record.isPublic,
      jobDescription: extra?.jobDescription ?? "",
      data,
    });
    applyRecord(saved);
    setMode("ready");
    afterCreateNavigate(intent);
  };

  const download = async () => {
    if (!account.user || !account.entitlement.canDownload) {
      afterGate.current = "download";
      setGateReason("");
      setGate("plan");
      return;
    }
    setDownloading(true);
    setPdfError("");
    try {
      await downloadResumePdf(live.current.data.personal.fullName, { entitled: true });
    } catch (error) {
      console.error("PDF export failed", error);
      setPdfError(error instanceof Error ? error.message : "Couldn't download the PDF.");
    } finally {
      setDownloading(false);
    }
  };

  const print = () => {
    if (!account.user || !account.entitlement.canDownload) {
      afterGate.current = "print";
      setGateReason("");
      setGate("plan");
      return;
    }
    setPdfError("");
    try {
      printResume(live.current.data.personal.fullName);
    } catch {
      setPdfError("Nothing to print yet.");
    }
  };

  /** Account first, then a live subscription, then the file. */
  const requestPdf = (how: "download" | "print") => {
    if (!account.user) {
      try {
        sessionStorage.setItem(AFTER_AUTH_KEY, how);
      } catch {
        /* ignore storage errors */
      }
      goToLogin(authReturnPath);
      return;
    }
    if (!account.entitlement.canDownload) {
      afterGate.current = how;
      setGateReason("");
      setGate("plan");
      return;
    }
    if (how === "print") print();
    else void download();
  };

  useEffect(() => {
    if (!account.user) return;
    let pending: string | null = null;
    try {
      pending = sessionStorage.getItem(AFTER_AUTH_KEY);
      if (pending) sessionStorage.removeItem(AFTER_AUTH_KEY);
    } catch {
      /* ignore storage errors */
    }
    if (pending !== "download" && pending !== "print") return;
    if (!account.entitlement.canDownload) return;
    if (pending === "print") print();
    else void download();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resume PDF intent after /login
  }, [account.user?.id, account.entitlement.canDownload]);

  // only shown once Continue has been pressed, so nothing turns red while typing
  const errors = showErrors ? Object.assign({}, ...shown.map((id) => stepErrors(id, page, snapshot.data))) : {};

  if (
    mode === "loading" &&
    view.kind !== "start" &&
    view.kind !== "examples" &&
    view.kind !== "public" &&
    view.kind !== "about" &&
    view.kind !== "contact" &&
    view.kind !== "begin"
  ) {
    return <LoadScreen message="Opening CV Matters…" />;
  }

  if (view.kind === "about") {
    return <AboutPage />;
  }

  if (view.kind === "contact") {
    return <ContactPage />;
  }

  if (view.kind === "public") {
    return (
      <div className="app-frame is-public">
        <PublicCvPage
          id={view.id}
          signedIn={!!account.user}
          downloading={downloading}
          downloadError={pdfError}
          onSignIn={() => goToLogin(publicResumePath(view.id))}
          onDownload={() => requestPdf("download")}
        />
        <PlanDialog
          open={gate === "plan"}
          account={account}
          reason={gateReason}
          onClose={() => setGate(null)}
          onSignIn={() => goToLogin(publicResumePath(view.id))}
          onPaid={() => {
            const wanted = afterGate.current;
            afterGate.current = null;
            if (wanted === "download") void download();
          }}
        />
      </div>
    );
  }

  const begin = async (intent: DashIntent, templateId: TemplateId, data: ResumeData, label: string) => {
    setBusy(true);
    setBusyLabel(label);
    setError("");
    try {
      await replaceRecord(data, intent, templateId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn't start that CV.");
    } finally {
      setBusy(false);
    }
  };

  const beginFromUpload = async (file: File, intent: DashIntent, templateId: TemplateId) => {
    if (file.size > 4_000_000) {
      setError("That file is larger than 4 MB.");
      return;
    }
    setBusy(true);
    setBusyLabel("Reading your CV with AI…");
    setError("");
    try {
      const encoded = await fileToBase64(file);
      const parsed = await importResume(file.name, encoded);
      const data = {
        ...structuredClone(blank),
        ...parsed.data,
        personal: { ...blank.personal, ...parsed.data.personal },
        skills: {
          industry: parsed.data.skills?.industry || [],
          tools: parsed.data.skills?.tools || [],
          other: parsed.data.skills?.other || [],
        },
        extras: parsed.data.extras || [],
      };
      await replaceRecord(data, intent, templateId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn't read that file.");
    } finally {
      setBusy(false);
    }
  };

  const beginFromLinkedin = (url: string, name: string, intent: DashIntent, templateId: TemplateId) =>
    begin(intent, templateId, { ...blank, personal: { ...blank.personal, fullName: name, linkedin: url } }, "Starting from your profile…");

  const studioPublish = {
    resumeId: snapshot.id,
    ownerKey: owner.current,
    signedIn: Boolean(account.user),
    slug: snapshot.slug,
    isPublic: snapshot.isPublic,
    beforeSave: flush,
    onSaved: ({ slug, isPublic }: { slug: string | null; isPublic: boolean }) => {
      patch({ slug, isPublic });
      live.current = { ...live.current, slug, isPublic };
    },
    onSignIn: () => goToLogin(authReturnPath),
  };
  const studioHistory = {
    canUndo: history.current.past.length > 0,
    canRedo: history.current.future.length > 0,
    onUndo: undo,
    onRedo: redo,
  };

  if (view.kind === "begin") {
    return (
      <div className="app-frame">
        <AppNav
          view={view}
          signedIn={!!account.user}
          onSignIn={() => goToLogin(authReturnPath)}
        />
        <StartPage
          intent={view.intent}
          step={view.step}
          templateId={templateFromUrl ?? snapshot.templateId}
          owned={mode === "ready"}
          busy={busy}
          busyLabel={busyLabel}
          error={error}
          onCreate={(intent, templateId) => begin(intent, templateId, structuredClone(blank), "Starting your CV…")}
          onUpload={(file, intent, templateId) => void beginFromUpload(file, intent, templateId)}
          onLinkedin={beginFromLinkedin}
          onSample={(intent, templateId) => begin(intent, templateId, sampleForTemplate(templateId), "Opening a sample CV…")}
        />
      </div>
    );
  }

  if (mode === "start" && view.kind !== "examples" && view.kind !== "profile") {
    return (
      <Landing
        busy={busy}
        busyLabel={busyLabel}
        error={error}
        signedIn={!!account.user}
        onCreate={(intent, templateId) => begin(intent, templateId, structuredClone(blank), "Starting your CV…")}
      />
    );
  }

  if (view.kind === "start") {
    const ready = mode === "ready";
    return (
      <Landing
        data={ready ? snapshot.data : undefined}
        templateId={ready ? snapshot.templateId : undefined}
        busy={busy}
        busyLabel={busyLabel}
        error={error}
        signedIn={!!account.user}
        onOpen={
          ready
            ? (intent) => {
                const next = destination(intent);
                setPanel(next);
                router.push(panelPath(next));
              }
            : undefined
        }
        onCreate={(intent, templateId) => begin(intent, templateId, structuredClone(blank), "Starting your CV…")}
      />
    );
  }

  return (
    <div className="app-frame">
      {view.kind !== "cv" && view.kind !== "examples" && view.kind !== "profile" && (
        <AppNav
          view={view}
          signedIn={!!account.user}
          onSignIn={() => goToLogin(authReturnPath)}
        />
      )}

      {view.kind === "profile" && (
        <ProfilePage
          data={snapshot.data}
          category={snapshot.category}
          isPublic={snapshot.isPublic}
          rating={rating}
          account={account}
          resumeId={snapshot.id}
          backHref={snapshot.id ? panelPath(panel || "details") : undefined}
          slug={snapshot.slug}
          ownerKey={owner.current}
          onPlans={() => {
            afterGate.current = null;
            setGateReason("");
            setGate("plan");
          }}
          onSaved={({ slug, isPublic }) => {
            patch({ slug, isPublic });
            live.current = { ...live.current, slug, isPublic };
          }}
          onUse={(record) => {
            applyRecord(record);
            router.push("/cv/details");
          }}
          onPreviewCv={(record) => {
            applyRecord(record);
            setPreviewOpen(true);
          }}
        />
      )}

      {view.kind === "examples" && (
        <ExamplesBrowsePage
          panel={panel}
          data={snapshot.data}
          jobDescription={snapshot.jobDescription}
          mineId={snapshot.id}
          category={snapshot.category}
          account={account}
          onPanel={goPanel}
          downloading={downloading}
          onDownload={() => requestPdf("download")}
          onTemplate={() => {
            setLookIntent("look");
            setTemplatesOpen(true);
          }}
        />
      )}

      {view.kind === "cv" && deskStudio && (
        <>
          <TemplateStudio
            embedded={{
              saveState,
              aiOpen,
              onAskAi: () => setAiOpen((was) => !was),
              downloading,
              onDownload: () => requestPdf("download"),
              onPreview: (info) => {
                setPreviewInfo(info);
                setPreviewOpen(true);
              },
            }}
            templateId={snapshot.templateId}
            data={snapshot.data}
            previewData={snapshot.data}
            sample={false}
            onSample={() => {}}
            onTemplate={(templateId) => {
              if (templateId === "formal" && snapshot.data.fontId !== "libre") {
                patch({ templateId, data: { ...snapshot.data, fontId: "libre" } });
                return;
              }
              patch({ templateId });
            }}
            onFont={(fontId) => patch({ data: { ...snapshot.data, fontId } })}
            onAccent={(accent) => patch({ data: { ...snapshot.data, accent } })}
            onStyle={(look) => setSnapshot((current) => ({ ...current, data: { ...current.data, ...look } }))}
            onData={(next) => setSnapshot((current) => ({ ...current, data: next }))}
            publish={studioPublish}
            history={studioHistory}
          />
          <CvAiDrawer
            open={aiOpen}
            onClose={() => setAiOpen(false)}
            userName={account.user?.name}
            section="details"
            templateId={snapshot.templateId}
            data={snapshot.data}
            jobDescription={snapshot.jobDescription}
            onApply={({ templateId, data }) => patch({ templateId, data })}
          />
        </>
      )}

      {view.kind === "cv" && phoneEditor && (
      <div className={`cv-editor-shell cvt-shell${aiOpen ? " is-ai-open" : ""}`}>
        <CvTopBar
          stepIndex={stepIndex}
          data={snapshot.data}
          jobDescription={snapshot.jobDescription}
          published={Boolean(snapshot.isPublic && snapshot.slug)}
          saveState={saveState}
          canUndo={history.current.past.length > 0}
          canRedo={history.current.future.length > 0}
          aiOpen={aiOpen}
          onStep={goStep}
          onUndo={undo}
          onRedo={redo}
          onAskAi={() => setAiOpen((was) => !was)}
        />
        <div className="layout">
        <main className="work">
          <CvMobileChrome
            panel={panel}
            downloading={downloading}
            onPreview={() => setPreviewOpen(true)}
            onDownload={() => requestPdf("download")}
            onOpenDesign={() => {
              setLookIntent("look");
              setTemplatesOpen(true);
            }}
            onAskAi={() => setAiOpen(true)}
            tools={
              stepIndex >= 0 ? (
                <>
                  <button
                    type="button"
                    className="cvs-history-btn"
                    aria-label="Undo"
                    disabled={!history.current.past.length}
                    onClick={undo}
                  >
                    <IconUndo />
                  </button>
                  <button
                    type="button"
                    className="cvs-history-btn"
                    aria-label="Redo"
                    disabled={!history.current.future.length}
                    onClick={redo}
                  >
                    <IconRedo />
                  </button>
                  {saveState === "saving" || saveState === "saved" || saveState === "error" ? (
                    <span
                      className={`cvs-save is-${saveState}`}
                      role="status"
                      aria-live="polite"
                      title={saveState === "saving" ? "Saving…" : saveState === "error" ? "Not saved" : "Saved"}
                    >
                      {saveState === "saving" ? "Saving…" : saveState === "error" ? "Not saved" : "Saved"}
                    </span>
                  ) : null}
                </>
              ) : undefined
            }
            sectionTitle={panel === "job" ? "Job post" : CV_STEPS[stepIndex]?.title}
            stepIndex={stepIndex}
            stepCount={CV_STEPS.length}
          />
          <div
            className="work-scroll"
            ref={scrollRef}
            onPointerDown={onSwipeStart}
            onPointerMove={onSwipeMove}
            onPointerUp={onSwipeEnd}
            onPointerCancel={() => {
              swipeRef.current = null;
            }}
          >
            <PlaceholderLabels.Provider value>
              <div className="work-inner fld-ph">
                {error && <p className="form-alert">{error}</p>}
                {aiNote && <p className="form-alert">{aiNote}</p>}

                {shown.includes("details") && (
                  <div data-panel="details" className="cvs-panel">
                  <DetailsStep
                    data={snapshot.data}
                    templateId={snapshot.templateId}
                    errors={errors}
                    onData={(data) => patch({ data })}
                  />
                  </div>
                )}
                {shown.includes("bio") && (
                  <div data-panel="bio" className="cvs-panel">
                    <BioStep data={snapshot.data} onData={(data) => patch({ data })} onImprove={onImprove} improving={improving} />
                  </div>
                )}
                {shown.includes("experience") && (
                  <div data-panel="experience" className="cvs-panel">
                  <ExperienceStep
                    data={snapshot.data}
                    onData={(data) => patch({ data })}
                    onImprove={onImprove}
                    improving={improving}
                    errors={errors}
                    focusId={picked?.section === "experience" ? picked.focusId : undefined}
                    focusTick={picked?.tick}
                  />
                  </div>
                )}
                {shown.includes("education") && (
                  <div data-panel="education" className="cvs-panel">
                  <EducationStep
                    data={snapshot.data}
                    onData={(data) => patch({ data })}
                    errors={errors}
                    focusId={picked?.section === "education" ? picked.focusId : undefined}
                    focusTick={picked?.tick}
                  />
                  </div>
                )}
                {shown.includes("skills") && (
                  <div data-panel="skills" className="cvs-panel">
                    <SkillsStep data={snapshot.data} onData={(data) => patch({ data })} />
                  </div>
                )}

                {shown.includes("extras") && (
                  <div data-panel="extras" className="cvs-panel">
                    <ExtrasStep data={snapshot.data} onData={(data) => patch({ data })} />
                  </div>
                )}

                {shown.includes("publish") && (
                  <div className="cvs-panel cvs-publish" data-panel="publish">
                    <header className="finish-head">
                      <h1>Publish</h1>
                    </header>
                    <MyWebsiteCard
                      resumeId={snapshot.id}
                      ownerKey={owner.current}
                      signedIn={Boolean(account.user)}
                      slug={snapshot.slug}
                      isPublic={snapshot.isPublic}
                      fullName={snapshot.data.personal.fullName}
                      beforeSave={flush}
                      onSaved={({ slug, isPublic }) => {
                        patch({ slug, isPublic });
                        live.current = { ...live.current, slug, isPublic };
                      }}
                      onSignIn={() => goToLogin(authReturnPath)}
                    />
                    <p className="cvs-publish-skip">Optional. You can skip this and publish later from here or your Profile.</p>
                  </div>
                )}

                {shown.includes("compare") && (
                  <div className="finish-panel cvs-panel" data-panel="compare">
                    <header className="finish-head">
                      <h1>Download</h1>
                    </header>

                    <div className="finish-sheet">
                      <div className="finish-meter" aria-label={`${completeness(snapshot.data)} percent complete`}>
                        <div className="finish-meter-top">
                          <strong>{completeness(snapshot.data)}%</strong>
                          <span>sections ready</span>
                        </div>
                        <div className="finish-meter-track">
                          <i style={{ width: `${completeness(snapshot.data)}%` }} />
                        </div>
                      </div>

                      <ul className={sort.drag ? "finish-checks is-sorting" : "finish-checks"} data-sort-list>
                        {(() => {
                          let sortIndex = -1;
                          return checkpoints(snapshot.data).map((mark) => {
                            const sectionId = isBodySectionId(mark.id) ? mark.id : null;
                            const onCv = sectionId ? sectionOnCv(snapshot.data, sectionId) : true;
                            if (sectionId) sortIndex += 1;
                            const shift = sectionId ? sort.offset(sectionId, sortIndex) : 0;
                            const dragging = !!sectionId && sort.drag?.id === sectionId;
                            const canMove = !!sectionId && onCv;
                            return (
                              <li
                                key={mark.id}
                                data-sort-id={sectionId || undefined}
                                className={[
                                  "finish-check-item",
                                  dragging ? "is-dragging" : "",
                                  canMove ? "is-movable" : "",
                                  sectionId && !onCv ? "is-off" : "",
                                ]
                                  .filter(Boolean)
                                  .join(" ")}
                                style={shift ? { transform: `translateY(${shift}px)` } : undefined}
                                onPointerDown={(event) => {
                                  if (!canMove || (event.target as HTMLElement).closest(".finish-check-include")) return;
                                  sort.start(event, sectionId, event.currentTarget);
                                }}
                                onPointerMove={sort.move}
                                onPointerUp={(event) => sort.end(event)}
                                onPointerCancel={(event) => sort.end(event, true)}
                              >
                                <div className={mark.done ? "finish-check is-done" : "finish-check"}>
                                  {canMove ? (
                                    <span
                                      className="finish-check-grip"
                                      role="img"
                                      aria-label={`Drag to reorder ${mark.label}`}
                                      onPointerDown={(event) => {
                                        event.stopPropagation();
                                        const row = event.currentTarget.closest("li");
                                        if (row) sort.start(event, sectionId, row, true);
                                      }}
                                    >
                                      <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true">
                                        <circle cx="2.5" cy="2.5" r="1.2" />
                                        <circle cx="7.5" cy="2.5" r="1.2" />
                                        <circle cx="2.5" cy="8" r="1.2" />
                                        <circle cx="7.5" cy="8" r="1.2" />
                                        <circle cx="2.5" cy="13.5" r="1.2" />
                                        <circle cx="7.5" cy="13.5" r="1.2" />
                                      </svg>
                                    </span>
                                  ) : (
                                    <span className="finish-check-grip is-locked" aria-hidden="true" />
                                  )}
                                  {sectionId ? (
                                    <label className="finish-check-include" onClick={(event) => event.stopPropagation()}>
                                      <input
                                        type="checkbox"
                                        checked={onCv}
                                        aria-label={`Include ${mark.label} on CV`}
                                        onChange={() =>
                                          patch({
                                            data: {
                                              ...snapshot.data,
                                              hiddenSections: toggleHiddenSection(snapshot.data, sectionId),
                                            },
                                          })
                                        }
                                      />
                                      <span aria-hidden="true" />
                                    </label>
                                  ) : (
                                    <span className="finish-check-mark" aria-hidden="true">
                                      {mark.done ? "✓" : ""}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    className="finish-check-main"
                                    onClick={() => {
                                      if (sort.justDragged.current) return;
                                      goPanel(mark.id);
                                    }}
                                  >
                                    <span className="finish-check-copy">
                                      <strong>{mark.label}</strong>
                                      <em>{onCv ? mark.tally : "Off the page"}</em>
                                    </span>
                                  </button>
                                </div>
                              </li>
                            );
                          });
                        })()}
                      </ul>

                      <button type="button" className="finish-get" disabled={downloading} aria-busy={downloading || undefined} onClick={() => requestPdf("download")}>
                        {downloading ? <IconSpinner /> : <IconDownload />}
                        {downloading ? "Building PDF…" : account.entitlement.canDownload ? "Download PDF" : "Unlock PDF"}
                      </button>

                      {pdfError ? <p className="look-bad">{pdfError}</p> : null}
                    </div>

                    <section className="cvs-more" aria-labelledby="cvs-more-title">
                      <h2 id="cvs-more-title">More options</h2>
                      <div className="cvs-more-row">
                        <div className="cvs-more-copy">
                          <strong>Copy as plain text</strong>
                          <span>For job portals and forms that ask you to paste your CV. The design is not included.</span>
                        </div>
                        <button type="button" className="cvs-more-btn" onClick={() => void copyText()}>
                          {copied === "done" ? (
                            <>
                              <IconCheck /> Copied
                            </>
                          ) : copied === "error" ? (
                            "Couldn't copy"
                          ) : (
                            "Copy text"
                          )}
                        </button>
                      </div>
                    </section>
                  </div>
                )}

                {shown.includes("job") && (
                  <JobStep
                    data={snapshot.data}
                    jobDescription={snapshot.jobDescription}
                    onJob={(jobDescription) => patch({ jobDescription })}
                    onAdjust={onAdjust}
                    adjusting={adjusting}
                  />
                )}
              </div>
            </PlaceholderLabels.Provider>
          </div>

          {stepIndex >= 0 && (
            <div className="work-bar cvt-bar-foot">
              <SliceBack className="slice-back-leading" disabled={stepIndex <= 0 && panel !== "job"} onClick={goBack} />
              <SliceViewCv
                showPreview={!mobileNarrow}
                onAi={mobileNarrow ? () => setAiOpen(true) : undefined}
                onPreview={() => setPreviewOpen(true)}
                onDesign={() => {
                  setLookIntent("look");
                  setTemplatesOpen(true);
                }}
              />
              <div className="work-bar-end">
                <SliceBack className="slice-back-trailing" disabled={stepIndex <= 0 && panel !== "job"} onClick={goBack} />
                <SliceContinue
                  label={
                    lastStep
                      ? "Download PDF"
                      : mobileNarrow
                        ? "Continue"
                        : `Next: ${CV_STEPS[stepIndex + 1]?.title ?? "Continue"}`
                  }
                  busy={lastStep && downloading}
                  onClick={async () => {
                    if (lastStep && downloading) return;
                    const found = Object.assign({}, ...shown.map((id) => stepErrors(id, page, live.current.data)));
                    if (Object.keys(found).length) {
                      setShowErrors(true);
                      window.setTimeout(() => {
                        const first = scrollRef.current?.querySelector<HTMLElement>("[aria-invalid='true'], .is-bad");
                        if (first) first.scrollIntoView({ block: "center", behavior: "smooth" });
                        else scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                      }, 60);
                      return;
                    }
                    await flush();
                    if (!lastStep) {
                      goStep(stepIndex + 1);
                      return;
                    }
                    requestPdf("download");
                  }}
                />
              </div>
            </div>
          )}
          {stepIndex >= 0 && mobileNarrow ? <CvPreviewFab onPreview={() => setPreviewOpen(true)} /> : null}
        </main>

        <aside className="look">
          <div className="look-sheet">
            <div className="look-head">
              <div className="look-actions" role="toolbar" aria-label="Resume look">
                <button
                  type="button"
                  className="look-action is-main"
                  onClick={() => {
                    setLookIntent("look");
                    setTemplatesOpen(true);
                  }}
                >
                  <IconPalette />
                  <span>Template</span>
                </button>
                <button type="button" className="look-action" onClick={() => setPreviewOpen(true)}>
                  <IconOpenBook />
                  <span>Preview</span>
                </button>
                <button type="button" className="look-action" disabled={downloading} aria-busy={downloading || undefined} onClick={() => requestPdf("download")}>
                  {downloading ? <IconSpinner /> : <IconDownload />}
                  <span>{downloading ? "Building…" : "Download"}</span>
                </button>
              </div>
            </div>
            <div className="look-paper paper-anim paper-anim-slow" key={snapshot.templateId}>
              <ResumeView
                templateId={snapshot.templateId}
                data={snapshot.data}
                hideContact={false}
                onPick={(section, focusId) => {
                  goPanel(section);
                  setPicked({ section, focusId, tick: Date.now() });
                }}
              />
            </div>
          </div>
        </aside>
      </div>

        <CvAiDrawer
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          userName={account.user?.name}
          section={panel || "details"}
          templateId={snapshot.templateId}
          data={snapshot.data}
          jobDescription={snapshot.jobDescription}
          onApply={({ templateId, data }) => patch({ templateId, data })}
        />
      </div>
      )}

      {previewOpen && (view.kind === "cv" || view.kind === "profile") && (
        <div className="preview-sheet" role="dialog" aria-label="Resume preview">
          <div className="preview-sheet-top">
            <div className="preview-sheet-top-acts">
              <button
                type="button"
                className="preview-sheet-icon preview-sheet-dl"
                aria-label={downloading ? "Building PDF" : "Download PDF"}
                aria-busy={downloading || undefined}
                disabled={downloading}
                onClick={() => requestPdf("download")}
              >
                {downloading ? <IconSpinner /> : <IconDownload />}
              </button>
              <button
                type="button"
                className="sheet-x"
                aria-label="Close preview"
                onClick={() => setPreviewOpen(false)}
              >
                ×
              </button>
            </div>
          </div>
          <div className="preview-sheet-body resume-stage-host" ref={previewBodyRef}>
            <ResumeView
              templateId={snapshot.templateId}
              data={snapshot.data}
              hideContact={false}
              fitPageHeight={!previewInfo}
              pageScale={previewInfo?.zoom}
              onPick={
                view.kind === "cv" && !deskStudio
                  ? (section, focusId) => {
                      setPreviewOpen(false);
                      goPanel(section);
                      setPicked({ section, focusId, tick: Date.now() });
                    }
                  : undefined
              }
            />
          </div>
        </div>
      )}


      <TemplateDialog
        open={templatesOpen}
        intent={lookIntent}
        templateId={snapshot.templateId}
        data={snapshot.data}
        onClose={() => setTemplatesOpen(false)}
        onTemplate={(templateId) => {
          // Classic is a serif layout — land on Libre when switching to it so the
          // page matches the dashboard sample instead of keeping a leftover sans.
          if (templateId === "formal" && snapshot.data.fontId !== "libre") {
            patch({ templateId, data: { ...snapshot.data, fontId: "libre" } });
            return;
          }
          patch({ templateId });
        }}
        onFont={(fontId) => patch({ data: { ...snapshot.data, fontId } })}
        onAccent={(accent) => patch({ data: { ...snapshot.data, accent } })}
        onStyle={(look) => setSnapshot((current) => ({ ...current, data: { ...current.data, ...look } }))}
        onData={(next) => setSnapshot((current) => ({ ...current, data: next }))}
        onEditSection={(section, focusId) => {
          setTemplatesOpen(false);
          goPanel(section);
          setPicked({ section, focusId, tick: Date.now() });
        }}
        publish={studioPublish}
        history={studioHistory}
      />

      <PlanDialog
        open={gate === "plan"}
        account={account}
        reason={gateReason}
        onClose={() => setGate(null)}
        onSignIn={() => goToLogin(authReturnPath)}
        onPaid={() => {
          const wanted = afterGate.current;
          afterGate.current = null;
          if (wanted === "print") print();
          else if (wanted === "download") void download();
        }}
      />
    </div>
  );
}

"use client";

import { useState } from "react";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const THIS_YEAR = new Date().getFullYear();

/** "03/2022", "2022", "Mar 2022" → month (1–12, or 0 for year only) and year. */
export function parseDate(value: string): { month: number; year: number } | null {
  const text = (value || "").trim();
  const numeric = text.match(/^(\d{1,2})\s*[/.-]\s*(\d{4})$/);
  if (numeric) return { month: Math.min(12, Math.max(1, Number(numeric[1]))), year: Number(numeric[2]) };
  const named = text.match(/^([A-Za-z]{3,})\.?\s+(\d{4})$/);
  if (named) {
    const index = MONTHS.findIndex((m) => named[1].toLowerCase().startsWith(m.toLowerCase()));
    if (index >= 0) return { month: index + 1, year: Number(named[2]) };
  }
  const year = text.match(/(\d{4})/);
  if (year) return { month: 0, year: Number(year[1]) };
  return null;
}

function formatDate(month: number, year: number) {
  return month ? `${String(month).padStart(2, "0")}/${year}` : String(year);
}

/** School years: "2018" or "2015 – 2019". */
function parseYears(value: string): { from: number | null; to: number | null } {
  const years = (value || "").match(/\d{4}/g)?.map(Number) || [];
  if (years.length >= 2) return { from: years[0], to: years[1] };
  if (years.length === 1) return { from: null, to: years[0] };
  return { from: null, to: null };
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === "left" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
    </svg>
  );
}

/** Year stepper above a month grid; picking a month sets the date, picking the year label keeps year only. */
function MonthGrid({ value, onPick, disabled }: { value: string; onPick: (next: string) => void; disabled?: boolean }) {
  const parsed = parseDate(value);
  const [year, setYear] = useState(parsed?.year || THIS_YEAR);
  return (
    <div className={disabled ? "ks-dp-grid is-off" : "ks-dp-grid"}>
      <div className="ks-dp-year">
        <button type="button" aria-label="Previous year" disabled={disabled} onClick={() => setYear((y) => y - 1)}>
          <Chevron dir="left" />
        </button>
        <button
          type="button"
          className={parsed && parsed.year === year && parsed.month === 0 ? "ks-dp-yearlabel is-on" : "ks-dp-yearlabel"}
          title="Use the year only"
          disabled={disabled}
          onClick={() => onPick(formatDate(0, year))}
        >
          {year}
        </button>
        <button type="button" aria-label="Next year" disabled={disabled || year >= THIS_YEAR + 6} onClick={() => setYear((y) => y + 1)}>
          <Chevron dir="right" />
        </button>
      </div>
      <div className="ks-dp-months">
        {MONTHS.map((label, index) => {
          const on = parsed?.year === year && parsed.month === index + 1;
          return (
            <button key={label} type="button" className={on ? "is-on" : ""} aria-pressed={on} disabled={disabled} onClick={() => onPick(formatDate(index + 1, year))}>
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A grid of twelve years with paging. */
function YearGrid({ value, near, onPick }: { value: number | null; near?: number | null; onPick: (next: number) => void }) {
  const [end, setEnd] = useState(() => Math.min((value || near || THIS_YEAR) + 2, THIS_YEAR + 6));
  const years = Array.from({ length: 12 }, (_, index) => end - 11 + index);
  return (
    <div className="ks-dp-grid">
      <div className="ks-dp-year">
        <button type="button" aria-label="Earlier years" onClick={() => setEnd((y) => y - 12)}>
          <Chevron dir="left" />
        </button>
        <span className="ks-dp-yearlabel is-static">
          {years[0]} – {years[11]}
        </span>
        <button type="button" aria-label="Later years" disabled={end >= THIS_YEAR + 6} onClick={() => setEnd((y) => y + 12)}>
          <Chevron dir="right" />
        </button>
      </div>
      <div className="ks-dp-months">
        {years.map((year) => (
          <button key={year} type="button" className={value === year ? "is-on" : ""} aria-pressed={value === year} onClick={() => onPick(year)}>
            {year}
          </button>
        ))}
      </div>
    </div>
  );
}

type JobDates = { start: string; end: string; current: boolean };

/**
 * Date picker for a role (from / to with "Present") or a school (start and
 * graduation year). Writes the same text the templates already print.
 */
export function DatePicker({
  job,
  year,
  initial = "start",
  onJob,
  onYear,
}: {
  job?: JobDates;
  year?: string;
  initial?: "start" | "end";
  onJob?: (patch: Partial<JobDates>) => void;
  onYear?: (next: string) => void;
}) {
  const [side, setSide] = useState<"start" | "end">(initial);

  if (job && onJob) {
    const tabs = (
      <div className="ks-dp-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={side === "start"} className={side === "start" ? "is-on" : ""} onClick={() => setSide("start")}>
          <span>From</span>
          <strong>{job.start || "—"}</strong>
        </button>
        <button type="button" role="tab" aria-selected={side === "end"} className={side === "end" ? "is-on" : ""} onClick={() => setSide("end")}>
          <span>To</span>
          <strong>{job.current ? "Present" : job.end || "—"}</strong>
        </button>
      </div>
    );
    return (
      <div className="ks-dp">
        {tabs}
        {side === "start" ? (
          <MonthGrid
            key="start"
            value={job.start}
            onPick={(start) => {
              onJob({ start });
              setSide("end");
            }}
          />
        ) : (
          <>
            <MonthGrid key="end" value={job.end} disabled={job.current} onPick={(end) => onJob({ end, current: false })} />
            <label className="ks-dp-present">
              <span>Present (I still work here)</span>
              <button type="button" role="switch" aria-checked={job.current} className={job.current ? "ks-switch is-on" : "ks-switch"} onClick={() => onJob({ current: !job.current })}>
                <span />
              </button>
            </label>
          </>
        )}
        <div className="ks-dp-foot">
          <button type="button" onClick={() => onJob(side === "start" ? { start: "" } : { end: "", current: false })}>
            Clear {side === "start" ? "start" : "end"} date
          </button>
        </div>
      </div>
    );
  }

  if (onYear) {
    const { from, to } = parseYears(year || "");
    const write = (nextFrom: number | null, nextTo: number | null) => {
      if (nextFrom && nextTo) onYear(nextFrom === nextTo ? String(nextTo) : `${Math.min(nextFrom, nextTo)} – ${Math.max(nextFrom, nextTo)}`);
      else onYear(String(nextTo || nextFrom || ""));
    };
    return (
      <div className="ks-dp">
        <div className="ks-dp-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={side === "start"} className={side === "start" ? "is-on" : ""} onClick={() => setSide("start")}>
            <span>Started</span>
            <strong>{from || "—"}</strong>
          </button>
          <button type="button" role="tab" aria-selected={side === "end"} className={side === "end" ? "is-on" : ""} onClick={() => setSide("end")}>
            <span>Finished</span>
            <strong>{to || "—"}</strong>
          </button>
        </div>
        {side === "start" ? (
          <YearGrid
            key="from"
            value={from}
            near={to}
            onPick={(next) => {
              write(next, to);
              setSide("end");
            }}
          />
        ) : (
          <YearGrid key="to" value={to} near={from} onPick={(next) => write(from, next)} />
        )}
        <div className="ks-dp-foot">
          <button type="button" onClick={() => write(side === "start" ? null : from, side === "start" ? to : null)}>
            Clear {side === "start" ? "start" : "finish"} year
          </button>
        </div>
      </div>
    );
  }
  return null;
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "12 April 1994", "12/04/1994", "1994-04-12" → day, month (1–12), year. */
export function parseDay(value: string): { day: number; month: number; year: number } | null {
  const text = (value || "").trim();
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return { year: Number(iso[1]), month: Number(iso[2]), day: Number(iso[3]) };
  const numeric = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (numeric) return { day: Number(numeric[1]), month: Number(numeric[2]), year: Number(numeric[3]) };
  const named = text.match(/^(\d{1,2})\s+([A-Za-z]{3,})\.?,?\s+(\d{4})$/);
  if (named) {
    const month = MONTHS.findIndex((m) => named[2].toLowerCase().startsWith(m.toLowerCase())) + 1;
    if (month) return { day: Number(named[1]), month, year: Number(named[3]) };
  }
  return null;
}

/**
 * A birth date: year grid → month grid → day calendar. Writes "12 April 1994".
 */
export function DayPicker({ value, onPick }: { value: string; onPick: (next: string) => void }) {
  const parsed = parseDay(value);
  const [step, setStep] = useState<"year" | "month" | "day">(parsed ? "day" : "year");
  const [year, setYear] = useState(parsed?.year || THIS_YEAR - 25);
  const [month, setMonth] = useState(parsed?.month || 1);
  const [end, setEnd] = useState(() => Math.min((parsed?.year || THIS_YEAR - 25) + 5, THIS_YEAR));

  const days = new Date(year, month, 0).getDate();
  const lead = (new Date(year, month - 1, 1).getDay() + 6) % 7; // weeks start on Monday
  const picked = parsed && parsed.year === year && parsed.month === month ? parsed.day : 0;

  return (
    <div className="ks-dp">
      <div className="ks-dp-tabs is-three" role="tablist">
        <button type="button" role="tab" aria-selected={step === "day"} className={step === "day" ? "is-on" : ""} onClick={() => setStep("day")}>
          <span>Day</span>
          <strong>{picked || "—"}</strong>
        </button>
        <button type="button" role="tab" aria-selected={step === "month"} className={step === "month" ? "is-on" : ""} onClick={() => setStep("month")}>
          <span>Month</span>
          <strong>{MONTHS[month - 1]}</strong>
        </button>
        <button type="button" role="tab" aria-selected={step === "year"} className={step === "year" ? "is-on" : ""} onClick={() => setStep("year")}>
          <span>Year</span>
          <strong>{year}</strong>
        </button>
      </div>

      {step === "year" ? (
        <div className="ks-dp-grid">
          <div className="ks-dp-year">
            <button type="button" aria-label="Earlier years" onClick={() => setEnd((y) => y - 12)}>
              <Chevron dir="left" />
            </button>
            <span className="ks-dp-yearlabel is-static">
              {end - 11} – {end}
            </span>
            <button type="button" aria-label="Later years" disabled={end >= THIS_YEAR} onClick={() => setEnd((y) => Math.min(THIS_YEAR, y + 12))}>
              <Chevron dir="right" />
            </button>
          </div>
          <div className="ks-dp-months">
            {Array.from({ length: 12 }, (_, index) => end - 11 + index).map((item) => (
              <button
                key={item}
                type="button"
                className={item === year ? "is-on" : ""}
                aria-pressed={item === year}
                onClick={() => {
                  setYear(item);
                  setStep("month");
                }}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {step === "month" ? (
        <div className="ks-dp-months">
          {MONTHS.map((label, index) => (
            <button
              key={label}
              type="button"
              className={month === index + 1 ? "is-on" : ""}
              aria-pressed={month === index + 1}
              onClick={() => {
                setMonth(index + 1);
                setStep("day");
              }}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      {step === "day" ? (
        <div className="ks-dp-days">
          {["M", "T", "W", "T", "F", "S", "S"].map((label, index) => (
            <span key={index} className="ks-dp-dow" aria-hidden="true">
              {label}
            </span>
          ))}
          {Array.from({ length: lead }, (_, index) => (
            <span key={`pad-${index}`} />
          ))}
          {Array.from({ length: days }, (_, index) => index + 1).map((day) => (
            <button
              key={day}
              type="button"
              className={day === picked ? "is-on" : ""}
              aria-pressed={day === picked}
              aria-label={`${day} ${MONTH_NAMES[month - 1]} ${year}`}
              onClick={() => onPick(`${day} ${MONTH_NAMES[month - 1]} ${year}`)}
            >
              {day}
            </button>
          ))}
        </div>
      ) : null}

      <div className="ks-dp-foot">
        <button type="button" onClick={() => onPick("")}>
          Clear date
        </button>
      </div>
    </div>
  );
}

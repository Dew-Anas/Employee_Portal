// client/src/pages/Attendance/Attendance.jsx
// WHY: Employee attendance: Clock In / Clock Out, today's sessions, and the last 7 days history.
// APIs: services/attendanceService.js (today, clock-in, clock-out, history), services/jobService.js (active job check).
// RULES: many sessions per day (lead); Clock Out is disabled while a job is In Progress (backend also blocks it).
// UI ONLY: layout, one Clock In / Clock Out button, session timeline, 7-day bars + table. Logic and API calls are unchanged.
// LAYOUT: phones = one column; desktop (lg) = clock panel on the left, today's sessions + history on the right.

import { useCallback, useEffect, useState } from "react";
import { LuChevronDown, LuLogIn, LuLogOut, LuRefreshCw, LuTriangleAlert } from "react-icons/lu";

import {
  getToday,
  clockIn,
  clockOut,
  getHistory,
} from "../../services/attendanceService";
import { getMyJobs } from "../../services/jobService";

// Format time using Sri Lanka timezone
const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  });

// Convert minutes into hours and minutes
const formatDuration = (mins = 0) =>
  `${Math.floor(mins / 60)}h ${mins % 60}m`;

// Turn "2026-11-14" into "Sat, 14 Nov".
// Noon avoids the date shifting by a day in other time zones.
const formatDay = (dateString) =>
  new Date(`${dateString}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

// Today's date as "YYYY-MM-DD" in Sri Lanka time (used to tag "Today" in history)
const todayKey = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" });

// Minutes since an ISO time (never negative)
const minutesSince = (iso, now) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));

// The last 7 calendar days (oldest first) as { key, label }, so the bars always show 7 days even when some have no records.
const lastSevenDays = (today) =>
  Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T12:00:00`);
    date.setDate(date.getDate() - (6 - index));

    return {
      key: date.toLocaleDateString("en-CA"),
      label: date.toLocaleDateString("en-GB", { weekday: "short" }),
    };
  });

// "10:37 - 21:06" for a day (first clock in to last clock out, or "Now" while a session is open)
const dayRange = (sessions = []) => {
  if (sessions.length === 0) return "—";

  const firstIn = Math.min(...sessions.map((s) => new Date(s.clockIn).getTime()));
  const open = sessions.some((s) => !s.clockOut);
  const lastOut = open
    ? null
    : Math.max(...sessions.map((s) => new Date(s.clockOut).getTime()));

  return `${formatTime(firstIn)} – ${lastOut ? formatTime(lastOut) : "Now"}`;
};

// One session line: "10:37 – 12:05" and its length
function SessionLine({ session }) {
  const open = !session.clockOut;

  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="font-mono tabular-nums text-ink">
        {formatTime(session.clockIn)} – {open ? "Now" : formatTime(session.clockOut)}
      </span>

      <span className={`font-mono text-xs tabular-nums ${open ? "text-teal" : "text-muted"}`}>
        {open ? "In progress" : formatDuration(session.workedMinutes)}
      </span>
    </div>
  );
}

function Attendance() {
  const [sessions, setSessions] = useState([]);
  const [current, setCurrent] = useState(null);
  const [totalMinutes, setTotalMinutes] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [openDay, setOpenDay] = useState(""); // history day whose sessions are expanded

  // History (last 7 days)
  const [historyDays, setHistoryDays] = useState([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);

  // True while one of my jobs is In Progress (Clock Out is blocked then).
  const [hasActiveJob, setHasActiveJob] = useState(false);

  // Ticks every 30s so the running session time stays fresh
  const [now, setNow] = useState(() => Date.now());

  // 1. Load today's attendance
  const loadToday = useCallback(async () => {
    try {
      setError("");
      setLoadFailed(false);

      const data = await getToday();

      setSessions(data.sessions || []);
      setCurrent(data.current || null);
      setTotalMinutes(data.totalMinutes || 0);
    } catch (err) {
      setLoadFailed(true);
      setError(
        err.response?.data?.message ||
          "Could not load attendance. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // 2. Load the last 7 days
  const loadHistory = useCallback(async () => {
    try {
      setHistoryError(false);

      const data = await getHistory();

      setHistoryDays(data.days || []);
      setHistoryTotal(data.totalMinutes || 0);
    } catch (err) {
      console.error("Failed to load attendance history:", err);
      setHistoryError(true);
      setHistoryDays([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  // 3. Check whether I have a job In Progress
  const loadActiveJob = useCallback(async () => {
    try {
      const jobs = await getMyJobs();
      setHasActiveJob(jobs.some((job) => job.status === "In Progress"));
    } catch (err) {
      // If jobs cannot load, leave Clock Out enabled; the backend still blocks it.
      console.error("Failed to check active job:", err);
      setHasActiveJob(false);
    }
  }, []);

  useEffect(() => {
    loadToday();
    loadHistory();
    loadActiveJob();
  }, [loadToday, loadHistory, loadActiveJob]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const retryAll = () => {
    setLoading(true);
    setHistoryLoading(true);
    loadToday();
    loadHistory();
    loadActiveJob();
  };

  // Clock In
  const handleClockIn = async () => {
    setError("");
    setBusy(true);

    try {
      await clockIn();

      await loadToday();
      await loadHistory();
    } catch (err) {
      setError(
        err.response?.data?.message || "Clock in failed. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  // Clock Out
  const handleClockOut = async () => {
    setError("");
    setBusy(true);

    try {
      await clockOut();

      await loadToday();
      await loadHistory();
    } catch (err) {
      setError(
        err.response?.data?.message || "Clock out failed. Please try again."
      );
    } finally {
      setBusy(false);
      setShowConfirm(false);
    }
  };

  const heading = (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">Attendance</h1>
        <p className="mt-1 text-sm text-muted">
          {new Date().toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "Asia/Colombo",
          })}
        </p>
      </div>
    </header>
  );

  // Loading skeleton
  if (loading) {
    return (
      <main className="min-h-screen bg-page px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-10">
        <div className="mx-auto max-w-5xl">
          {heading}
          <div className="mt-6 grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
            <div className="h-72 animate-pulse rounded-2xl bg-surface" />
            <div className="space-y-5">
              <div className="h-40 animate-pulse rounded-2xl bg-surface" />
              <div className="h-64 animate-pulse rounded-2xl bg-surface" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  // Could not load at all: show a retry card instead of a half-empty page
  if (loadFailed && sessions.length === 0 && !current) {
    return (
      <main className="min-h-screen bg-page px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-10">
        <div className="mx-auto max-w-5xl">
          {heading}
          <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center">
            <LuTriangleAlert className="mx-auto text-red-300" size={26} />
            <p className="mt-3 text-sm text-red-200">{error}</p>
            <button
              onClick={retryAll}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition hover:bg-elevated"
            >
              <LuRefreshCw size={16} />
              Try again
            </button>
          </div>
        </div>
      </main>
    );
  }

  // Attendance status
  let label = "Not clocked in";
  let hint = "Clock in to start your day.";
  let dot = "bg-muted";

  if (current) {
    label = "Clocked in";
    hint = `Since ${formatTime(current.clockIn)}`;
    dot = "bg-teal";
  } else if (sessions.length > 0) {
    label = "Clocked out";
    hint = "You can clock in again anytime.";
    dot = "bg-primary";
  }

  const runningMinutes = current ? minutesSince(current.clockIn, now) : 0;
  const today = todayKey();

  // History bars
  const totalsByDay = Object.fromEntries(historyDays.map((day) => [day.date, day.totalMinutes || 0]));
  const sevenDays = lastSevenDays(today);
  const barScale = Math.max(480, ...sevenDays.map((day) => totalsByDay[day.key] || 0));

  return (
    <main className="min-h-screen bg-page px-4 pb-28 pt-5 text-ink sm:px-6 lg:px-10 lg:pb-10">
      <div className="mx-auto max-w-5xl">
        {heading}

        {/* Error message */}
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-3 text-sm text-red-300"
          >
            {error}
          </p>
        )}

        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-6">
          {/* Left: clock panel */}
          <section className="rounded-2xl border border-line bg-surface p-5 lg:sticky lg:top-6">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                {current && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal opacity-60" />
                )}
                <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${dot}`} />
              </span>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
            </div>

            {current ? (
              <>
                <p className="mt-4 font-heading text-4xl font-bold tabular-nums tracking-tight text-ink">
                  {formatDuration(runningMinutes)}
                </p>
                <p className="mt-1 text-sm text-muted">Current session · {hint.toLowerCase()}</p>
              </>
            ) : (
              <>
                <p className="mt-4 font-heading text-2xl font-bold tracking-tight text-ink">{label}</p>
                <p className="mt-1 text-sm text-muted">{hint}</p>
              </>
            )}

            {/* One button: Clock in, or Clock out while clocked in */}
            {current ? (
              <button
                onClick={() => setShowConfirm(true)}
                disabled={busy || hasActiveJob}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-elevated py-3 text-sm font-semibold text-ink transition hover:border-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line"
              >
                <LuLogOut size={18} />
                Clock out
              </button>
            ) : (
              <button
                onClick={handleClockIn}
                disabled={busy}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <LuLogIn size={18} />
                {busy && !showConfirm ? "Please wait..." : "Clock in"}
              </button>
            )}

            {hasActiveJob && current && (
              <p className="mt-3 text-xs leading-5 text-muted">
                You have a job in progress. Complete it before clocking out.
              </p>
            )}

            <dl className="mt-5 divide-y divide-line border-t border-line text-sm">
              <div className="flex items-center justify-between py-3">
                <dt className="text-muted">Worked today</dt>
                <dd className="font-mono font-semibold tabular-nums text-ink">
                  {formatDuration(totalMinutes)}
                </dd>
              </div>
              <div className="flex items-center justify-between pt-3">
                <dt className="text-muted">Sessions today</dt>
                <dd className="font-mono font-semibold tabular-nums text-ink">{sessions.length}</dd>
              </div>
            </dl>
          </section>

          {/* Right: sessions + history */}
          <div className="min-w-0 space-y-5">
            {/* Today's sessions as a timeline */}
            <section className="rounded-2xl border border-line bg-surface p-5">
              <h2 className="font-heading text-base font-bold text-ink">Today's sessions</h2>

              {sessions.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No sessions yet. Clock in to start.</p>
              ) : (
                <ol className="relative mt-4 ml-1 border-l border-line">
                  {sessions.map((session) => {
                    const open = !session.clockOut;

                    return (
                      <li key={session._id} className="relative pb-5 pl-5 last:pb-0">
                        <span
                          className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-surface ${
                            open ? "bg-teal" : "bg-muted"
                          }`}
                          aria-hidden="true"
                        />
                        <SessionLine session={session} />
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            {/* Last 7 days */}
            <section className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-heading text-base font-bold text-ink">Last 7 days</h2>

                {!historyLoading && !historyError && (
                  <p className="font-mono text-sm tabular-nums text-muted">
                    <span className="font-semibold text-ink">{formatDuration(historyTotal)}</span> total
                  </p>
                )}
              </div>

              {historyLoading && (
                <div className="mt-4 space-y-3">
                  <div className="h-28 animate-pulse rounded-xl bg-elevated/60" />
                  <div className="h-20 animate-pulse rounded-xl bg-elevated/60" />
                </div>
              )}

              {!historyLoading && historyError && (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                  <span>Unable to load attendance history.</span>
                  <button
                    onClick={() => {
                      setHistoryLoading(true);
                      loadHistory();
                    }}
                    className="shrink-0 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-elevated"
                  >
                    Retry
                  </button>
                </div>
              )}

              {!historyLoading && !historyError && historyDays.length === 0 && (
                <p className="mt-3 text-sm text-muted">No attendance records in the last 7 days.</p>
              )}

              {!historyLoading && !historyError && historyDays.length > 0 && (
                <>
                  {/* 7 bars: worked time per day */}
                  <div className="mt-5 grid grid-cols-7 gap-2 sm:gap-3" aria-hidden="true">
                    {sevenDays.map((day) => {
                      const minutes = totalsByDay[day.key] || 0;
                      const height = minutes > 0 ? Math.max(6, Math.round((minutes / barScale) * 96)) : 2;
                      const isToday = day.key === today;

                      return (
                        <div key={day.key} className="flex flex-col items-center gap-1.5">
                          <span className="font-mono text-[10px] tabular-nums text-muted">
                            {minutes > 0 ? `${Math.floor(minutes / 60)}h` : "–"}
                          </span>
                          <div className="flex h-24 w-full items-end justify-center">
                            <div
                              className={`w-full max-w-9 rounded-t-md ${
                                isToday ? "bg-primary" : minutes > 0 ? "bg-teal/60" : "bg-elevated"
                              }`}
                              style={{ height }}
                            />
                          </div>
                          <span
                            className={`text-[11px] ${isToday ? "font-semibold text-ink" : "text-muted"}`}
                          >
                            {day.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Day table (rows open to show every session) */}
                  <div className="mt-6 border-t border-line">
                    <div className="hidden grid-cols-[130px_minmax(0,1fr)_80px_90px_20px] gap-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted sm:grid">
                      <span>Date</span>
                      <span>Hours</span>
                      <span>Sessions</span>
                      <span className="text-right">Total</span>
                      <span />
                    </div>

                    <ul className="divide-y divide-line border-t border-line">
                      {historyDays.map((day) => {
                        const isOpen = openDay === day.date;

                        return (
                          <li key={day.date}>
                            <button
                              type="button"
                              onClick={() => setOpenDay(isOpen ? "" : day.date)}
                              aria-expanded={isOpen}
                              className="grid w-full grid-cols-[minmax(0,1fr)_auto_20px] items-center gap-3 py-3 text-left transition hover:bg-elevated/40 sm:grid-cols-[130px_minmax(0,1fr)_80px_90px_20px]"
                            >
                              <span className="flex min-w-0 flex-col sm:block">
                                <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                                  {formatDay(day.date)}
                                  {day.date === today && (
                                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                                      Today
                                    </span>
                                  )}
                                </span>
                                <span className="mt-0.5 font-mono text-xs tabular-nums text-muted sm:hidden">
                                  {dayRange(day.sessions)}
                                </span>
                              </span>

                              <span className="hidden font-mono text-sm tabular-nums text-muted sm:block">
                                {dayRange(day.sessions)}
                              </span>

                              <span className="hidden text-sm text-muted sm:block">
                                {day.sessions.length}
                              </span>

                              <span className="text-right font-mono text-sm font-semibold tabular-nums text-ink">
                                {formatDuration(day.totalMinutes)}
                              </span>

                              <LuChevronDown
                                size={16}
                                className={`text-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
                              />
                            </button>

                            {isOpen && (
                              <ul className="mb-3 space-y-2 rounded-xl bg-elevated/40 px-4 py-3">
                                {day.sessions.map((session) => (
                                  <li key={session._id}>
                                    <SessionLine session={session} />
                                  </li>
                                ))}
                              </ul>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </>
              )}
            </section>
          </div>
        </div>

        {/* Clock Out confirmation modal */}
        {showConfirm && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="clockout-title"
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 px-4 pb-6 sm:items-center sm:pb-0"
          >
            <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-xl">
              <h2 id="clockout-title" className="font-heading text-lg font-semibold text-ink">
                Clock out?
              </h2>

              <p className="mt-1 text-sm text-muted">
                You will not receive new jobs until you clock in again.
              </p>

              <div className="mt-5 flex gap-3">
                <button
                  onClick={() => setShowConfirm(false)}
                  disabled={busy}
                  className="flex-1 rounded-xl border border-line py-2.5 text-sm font-medium text-ink hover:bg-elevated disabled:opacity-60"
                >
                  Cancel
                </button>

                <button
                  onClick={handleClockOut}
                  disabled={busy}
                  className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
                >
                  {busy ? "Clocking out..." : "Clock out"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default Attendance;
// client/src/pages/Dashboard/Dashboard.jsx
// Dashboard: the first screen after login. Shows what needs the employee's attention right now.
// LAYOUT: header (theme, bell, profile) -> greeting -> "Up next" focus panel + assignment list (left)
//         and attendance status + customer rating (right). Phones: one column, same order.
// DATA: GET /employee/jobs (refreshes every 60 s), GET /attendance/today (status only), GET /reviews (rating card).
// Bell is DERIVED from GET /employee/jobs: status "Assigned" with no Accept/Decline yet.
// No notifications collection (lead decision).
// UI ONLY: every API call and rule is the same as before; JobSummary / AttendanceStatus are no longer used here.

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  LuArrowRight,
  LuRefreshCw,
  LuSun,
  LuMoon,
  LuBell,
  LuX,
  LuClipboardList,
} from "react-icons/lu";

import UserAvatar from "../../components/common/UserAvatar";
import RatingSummaryCard from "../../components/ratings/RatingSummaryCard";

import { getMyJobs } from "../../services/jobService";
import { getToday } from "../../services/attendanceService";
import { isNewAssignment, getCountableJobs } from "../../utils/jobStats";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";

const REFRESH_MS = 60 * 1000;
const SEEN_KEY = "servicepro_seen_job_alerts";

// Seen alerts are only a per-device convenience, so storage errors are ignored.
const readSeen = () => {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeSeen = (ids) => {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
};

const jobId = (job) => String(job.id ?? job._id ?? job.bookingId ?? "");

const formatWhen = (value) => {
  if (!value) return "Schedule to be confirmed";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Schedule to be confirmed";
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDayPart = (value) => {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return { day: "TBC", time: "" };
  return {
    day: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
    time: d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
  };
};

const formatDuration = (mins = 0) => `${Math.floor(mins / 60)}h ${mins % 60}m`;

const formatClock = (iso) =>
  new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  });

// What the job needs from the employee right now (plain words, one colour dot)
const jobState = (job) => {
  if (job.status === "Completed") return { label: "Completed", dot: "bg-teal" };
  if (job.status === "In Progress") return { label: "In progress", dot: "bg-primary" };
  if (isNewAssignment(job)) return { label: "Awaiting your response", dot: "bg-amber-400" };
  return { label: "Accepted", dot: "bg-muted" };
};

// The single most useful thing to show first
const pickFocus = (jobs) => {
  const open = jobs.filter((j) => j.status !== "Completed");

  const newJob = open.find(isNewAssignment);
  if (newJob) return { kind: "respond", job: newJob, count: open.filter(isNewAssignment).length };

  const active = open.find((j) => j.status === "In Progress");
  if (active) return { kind: "active", job: active };

  if (open[0]) return { kind: "next", job: open[0] };

  return { kind: "clear", job: null };
};

// Attendance status for the right column (read only; Clock in / out lives on the Attendance page)
function AttendancePanel() {
  const [state, setState] = useState({ loading: true, failed: false, current: null, sessions: [], totalMinutes: 0 });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let alive = true;

    const load = () =>
      getToday()
        .then((data) => {
          if (!alive) return;
          setState({
            loading: false,
            failed: false,
            current: data.current || null,
            sessions: data.sessions || [],
            totalMinutes: data.totalMinutes || 0,
          });
        })
        .catch(() => {
          if (alive) setState((prev) => ({ ...prev, loading: false, failed: true }));
        });

    load();
    const timer = setInterval(() => {
      setNow(Date.now());
      load();
    }, 30 * 1000);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const { loading, failed, current, sessions, totalMinutes } = state;

  let label = "Not clocked in";
  let hint = "Clock in to start your day.";
  let dot = "bg-muted";

  if (current) {
    const running = Math.max(0, Math.floor((now - new Date(current.clockIn).getTime()) / 60000));
    label = "Clocked in";
    hint = `Since ${formatClock(current.clockIn)} · ${formatDuration(running)}`;
    dot = "bg-teal";
  } else if (sessions.length > 0) {
    label = "Clocked out";
    hint = `${formatDuration(totalMinutes)} worked today`;
    dot = "bg-primary";
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Attendance</p>

      {loading ? (
        <div className="mt-4 h-12 animate-pulse rounded-lg bg-elevated/60" aria-hidden="true" />
      ) : failed && !current && sessions.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Not available right now.</p>
      ) : (
        <div className="mt-3 flex items-center gap-3">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            {current && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal opacity-60" />
            )}
            <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${dot}`} />
          </span>
          <div className="min-w-0">
            <p className="font-heading text-lg font-bold leading-tight text-ink">{label}</p>
            <p className="mt-0.5 truncate text-sm text-muted">{hint}</p>
          </div>
        </div>
      )}

      <Link
        to="/attendance"
        className="mt-5 flex items-center justify-between border-t border-line pt-4 text-sm font-semibold text-primary transition hover:text-primary/80"
      >
        {current ? "Open attendance" : "Clock in"}
        <LuArrowRight size={17} />
      </Link>
    </section>
  );
}

function Dashboard() {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [seenIds, setSeenIds] = useState(readSeen);

  const bellRef = useRef(null);

  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() || "Employee";
  const firstName = user?.firstName || displayName;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  // silent = background refresh (no spinner, keeps the current list on failure)
  const loadJobs = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(false);
    }

    try {
      const data = await getMyJobs();
      setJobs(Array.isArray(data) ? data : []);
      if (silent) setError(false);
    } catch (err) {
      console.error("Dashboard jobs error:", err);
      if (!silent) setError(true);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
    const timer = setInterval(() => loadJobs(true), REFRESH_MS);
    return () => clearInterval(timer);
  }, [loadJobs]);

  // Close the bell when clicking outside it
  useEffect(() => {
    if (!notificationsOpen) return undefined;

    const onPointerDown = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [notificationsOpen]);

  const newJobs = jobs.filter(isNewAssignment);
  const unseenCount = newJobs.filter((j) => !seenIds.includes(jobId(j))).length;

  // Opening the bell marks the current alerts as seen (badge clears)
  const toggleBell = () => {
    const opening = !notificationsOpen;
    setNotificationsOpen(opening);

    if (opening && unseenCount > 0) {
      const merged = Array.from(new Set([...seenIds, ...newJobs.map(jobId)]));
      setSeenIds(merged);
      writeSeen(merged);
    }
  };

  // Numbers for the assignment section
  const countable = getCountableJobs(jobs);
  const completed = countable.filter((j) => j.status === "Completed");
  const inProgress = countable.filter((j) => j.status === "In Progress");
  const pending = countable.filter((j) => j.status !== "Completed" && j.status !== "In Progress");
  const percent = countable.length ? Math.round((completed.length / countable.length) * 100) : 0;

  const focus = pickFocus(countable);
  const openJobs = countable.filter((j) => j.status !== "Completed");
  const listJobs = (openJobs.length > 0 ? openJobs : [...completed].reverse()).slice(0, 5);
  const listTitle = openJobs.length > 0 ? "Active and upcoming" : "Recently completed";

  const subline =
    focus.kind === "respond"
      ? `${focus.count} new ${focus.count === 1 ? "job needs" : "jobs need"} your response.`
      : focus.kind === "active"
        ? "You have a job in progress."
        : focus.kind === "next"
          ? "Your next job is ready."
          : "You are all caught up.";

  const focusCopy = {
    respond: { eyebrow: "Needs your response", cta: "Review and respond" },
    active: { eyebrow: "In progress", cta: "Continue job" },
    next: { eyebrow: "Up next", cta: "Open job" },
  }[focus.kind];

  return (
    <main className="min-h-screen bg-page px-4 pb-28 pt-4 text-ink sm:px-6 sm:pt-6 lg:px-10 lg:pb-8">
      <div className="mx-auto max-w-7xl">
        {/* Top header */}
        <header className="flex min-h-14 items-center justify-between border-b border-line pb-4">
          {/* Mobile logo: desktop logo is in the sidebar */}
          <Link to="/" aria-label="ServicePro Dashboard" className="flex items-center lg:hidden">
            <img
              src={
                theme === "dark"
                  ? "/images/servicepro-logo-dark.png"
                  : "/images/servicepro-logo-light.png"
              }
              alt="ServicePro"
              className="h-7 w-auto max-w-120px object-contain"
            />
          </Link>

          <div className="hidden lg:block">
            <p className="text-sm font-semibold text-ink">Employee Workspace</p>
            <p className="mt-0.5 text-xs text-muted">Field Operations</p>
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            {/* Theme switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-muted transition hover:border-primary hover:text-primary"
            >
              {theme === "dark" ? <LuSun size={19} /> : <LuMoon size={19} />}
            </button>

            {/* Notification bell */}
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                onClick={toggleBell}
                aria-label={
                  unseenCount > 0
                    ? `Open notifications, ${unseenCount} new`
                    : "Open notifications"
                }
                aria-expanded={notificationsOpen}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-muted transition hover:border-primary hover:text-primary"
              >
                <LuBell size={19} />
                {unseenCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-page">
                    {unseenCount > 9 ? "9+" : unseenCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-12 z-50 w-[min(340px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-line bg-surface shadow-xl">
                  <div className="flex items-center justify-between border-b border-line px-4 py-3">
                    <div>
                      <h2 className="text-sm font-semibold text-ink">Notifications</h2>
                      <p className="mt-0.5 text-xs text-muted">
                        {newJobs.length > 0
                          ? `${newJobs.length} job${newJobs.length > 1 ? "s" : ""} waiting for your response`
                          : "Work updates"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      aria-label="Close notifications"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-elevated hover:text-ink"
                    >
                      <LuX size={17} />
                    </button>
                  </div>

                  {newJobs.length === 0 ? (
                    <div className="px-5 py-8 text-center">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-elevated text-muted">
                        <LuBell size={20} />
                      </div>
                      <p className="mt-3 text-sm font-semibold text-ink">You are all caught up</p>
                      <p className="mx-auto mt-1 max-w-[230px] text-xs leading-5 text-muted">
                        When Admin assigns you a new job, it will appear here.
                      </p>
                    </div>
                  ) : (
                    <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                      {newJobs.map((job) => (
                        <li key={jobId(job)}>
                          <Link
                            to={`/assignments/${jobId(job)}`}
                            onClick={() => setNotificationsOpen(false)}
                            className="flex items-start gap-3 px-4 py-3 transition hover:bg-elevated"
                          >
                            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                              <LuClipboardList size={17} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-ink">New job assigned</p>
                              <p className="mt-0.5 truncate text-xs text-ink">
                                {job.serviceName || "Service"}
                                {job.customerName ? ` · ${job.customerName}` : ""}
                              </p>
                              <p className="mt-0.5 text-[11px] text-muted">
                                {formatWhen(job.scheduledAt)} · Tap to accept or decline
                              </p>
                            </div>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Employee profile link */}
            <Link
              to="/profile"
              aria-label={`Open ${displayName}'s profile`}
              className="flex min-w-0 items-center gap-2 border-l border-line pl-3"
            >
              <UserAvatar size={36} />
              <div className="hidden min-w-0 sm:block">
                <p className="max-w-32 truncate text-sm font-semibold text-ink">{displayName}</p>
                <p className="text-[11px] text-muted">View profile</p>
              </div>
            </Link>
          </div>
        </header>

        {/* Welcome */}
        <section className="mb-7 mt-6 sm:mt-8">
          <p className="text-sm text-muted">
            {new Date().toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
          <h1 className="mt-1.5 font-heading text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {greeting}, {firstName}
          </h1>
          <p className="mt-2 text-sm text-muted">{loading ? "Checking your assignments..." : subline}</p>
        </section>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.8fr)] lg:gap-8">
          {/* Left: focus + assignments */}
          <div className="min-w-0 space-y-5">
            {loading ? (
              <div className="space-y-5" role="status" aria-label="Loading your assignments">
                <div className="h-44 animate-pulse rounded-2xl bg-surface" />
                <div className="h-72 animate-pulse rounded-2xl bg-surface" />
              </div>
            ) : error ? (
              <section className="rounded-2xl border border-line bg-surface p-8 text-center">
                <p className="text-sm font-semibold text-ink">Unable to load assignments</p>
                <p className="mt-2 text-xs text-muted">Please check your connection and try again.</p>
                <button
                  type="button"
                  onClick={() => loadJobs()}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary/90"
                >
                  <LuRefreshCw size={15} />
                  Try again
                </button>
              </section>
            ) : (
              <>
                {/* Focus panel: the one thing to do next */}
                <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
                  {focus.job ? (
                    <>
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${jobState(focus.job).dot}`} />
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                          {focusCopy.eyebrow}
                        </p>
                      </div>

                      <h2 className="mt-3 font-heading text-2xl font-bold tracking-tight text-ink">
                        {focus.job.serviceName || "Service"}
                      </h2>

                      <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                        <div className="min-w-0">
                          <dt className="text-xs text-muted">Customer</dt>
                          <dd className="truncate font-medium text-ink">{focus.job.customerName || "Customer"}</dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs text-muted">When</dt>
                          <dd className="font-medium text-ink">{formatWhen(focus.job.scheduledAt)}</dd>
                        </div>
                        {focus.job.address && (
                          <div className="min-w-0 sm:col-span-2">
                            <dt className="text-xs text-muted">Location</dt>
                            <dd className="truncate font-medium text-ink">{focus.job.address}</dd>
                          </div>
                        )}
                      </dl>

                      <Link
                        to={`/assignments/${jobId(focus.job)}`}
                        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary/90 sm:w-auto"
                      >
                        {focusCopy.cta}
                        <LuArrowRight size={17} />
                      </Link>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">All clear</p>
                      <h2 className="mt-3 font-heading text-2xl font-bold tracking-tight text-ink">
                        No jobs waiting
                      </h2>
                      <p className="mt-2 max-w-md text-sm leading-6 text-muted">
                        New assignments from Admin will appear here and in the bell above.
                      </p>
                    </>
                  )}
                </section>

                {/* Assignments */}
                <section className="rounded-2xl border border-line bg-surface">
                  <div className="flex items-center justify-between gap-3 p-5 pb-0 sm:px-7 sm:pt-6">
                    <h2 className="font-heading text-base font-bold text-ink">Assignments</h2>
                    <Link to="/assignments" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary/80">
                      View all
                      <LuArrowRight size={16} />
                    </Link>
                  </div>

                  {/* Numbers */}
                  <div className="mt-4 grid grid-cols-3 divide-x divide-line border-y border-line">
                    {[
                      { label: "Pending", value: pending.length },
                      { label: "In progress", value: inProgress.length },
                      { label: "Completed", value: completed.length },
                    ].map((item) => (
                      <div key={item.label} className="px-5 py-4 sm:px-7">
                        <p className="font-heading text-3xl font-bold tabular-nums leading-none text-ink">
                          {item.value}
                        </p>
                        <p className="mt-2 text-xs text-muted">{item.label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Progress */}
                  {countable.length > 0 && (
                    <div className="px-5 pt-5 sm:px-7">
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="text-muted">
                          {completed.length} of {countable.length} jobs completed
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-ink">{percent}%</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-elevated">
                        <div
                          className="h-full rounded-full bg-teal transition-all"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* List */}
                  <div className="mt-5 px-5 pb-2 sm:px-7">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{listTitle}</p>

                    {listJobs.length === 0 ? (
                      <p className="py-6 text-sm text-muted">No assignments yet.</p>
                    ) : (
                      <ul className="mt-1 divide-y divide-line">
                        {listJobs.map((job) => {
                          const when = formatDayPart(job.scheduledAt);
                          const state = jobState(job);

                          return (
                            <li key={jobId(job)}>
                              <Link
                                to={`/assignments/${jobId(job)}`}
                                className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3.5 transition hover:bg-elevated/50"
                              >
                                <div className="w-14 shrink-0">
                                  <p className="text-sm font-semibold text-ink">{when.day}</p>
                                  <p className="font-mono text-xs tabular-nums text-muted">{when.time}</p>
                                </div>

                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-semibold text-ink">
                                    {job.serviceName || "Service"}
                                  </p>
                                  <p className="mt-0.5 truncate text-xs text-muted">
                                    {job.customerName || "Customer"}
                                    {job.address ? ` · ${job.address}` : ""}
                                  </p>
                                </div>

                                <span className="flex shrink-0 items-center gap-2 text-xs text-muted">
                                  <span className={`h-2 w-2 rounded-full ${state.dot}`} />
                                  <span className="hidden sm:inline">{state.label}</span>
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </section>
              </>
            )}
          </div>

          {/* Right: attendance + rating */}
          <div className="min-w-0 space-y-5">
            <AttendancePanel />
            <RatingSummaryCard />
          </div>
        </div>

        {/* Desktop footer */}
        <footer className="mt-12 hidden border-t border-line pt-5 lg:block">
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs text-muted">© {new Date().getFullYear()} ServicePro</p>
            <p className="text-xs text-muted">Employee Workspace · Field Operations</p>
          </div>
        </footer>
      </div>
    </main>
  );
}

export default Dashboard;
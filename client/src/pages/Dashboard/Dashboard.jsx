// client/src/pages/Dashboard/Dashboard.jsx
// Dashboard: greeting, notification bell (new jobs assigned by admin),
// assignment overview, attendance status and the "My rating" card.
// Bell is DERIVED from GET /employee/jobs: status "Assigned" with no Accept/Decline yet.
// No notifications collection (lead decision). Refreshes every 60 seconds.

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { LuRefreshCw, LuSun, LuMoon, LuBell } from "react-icons/lu";

import JobSummary from "../../components/common/JobSummary";
import AttendanceStatus from "../../components/common/AttendanceStatus";
import UserAvatar from "../../components/common/UserAvatar";
import RatingSummaryCard from "../../components/ratings/RatingSummaryCard";

import { getMyJobs } from "../../services/jobService";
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
  if (!value) return "Time not set";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Time not set";
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const iconButton =
  "flex h-9 w-9 items-center justify-center rounded-md text-muted transition-colors " +
  "hover:bg-elevated hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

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
  const firstName = user?.firstName || "there";

  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const today = now.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  // silent = background refresh (no skeleton, keeps the current list on failure)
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

  // Close the bell on outside click or Escape
  useEffect(() => {
    if (!notificationsOpen) return undefined;

    const onPointerDown = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setNotificationsOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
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

  return (
    <main className="min-h-screen bg-page px-4 pb-28 pt-3 text-ink sm:px-6 lg:px-10 lg:pb-12">
      <div className="mx-auto max-w-6xl">
        {/* Top bar */}
        <header className="flex h-14 items-center justify-between">
          {/* Mobile logo: the desktop logo lives in the sidebar */}
          <Link to="/" aria-label="ServicePro home" className="flex items-center lg:hidden">
            <img
              src={
                theme === "dark"
                  ? "/images/servicepro-logo-dark.png"
                  : "/images/servicepro-logo-light.png"
              }
              alt="ServicePro"
              className="h-7 w-auto max-w-[120px] object-contain"
            />
          </Link>

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className={iconButton}
            >
              {theme === "dark" ? <LuSun size={18} /> : <LuMoon size={18} />}
            </button>

            {/* Notification bell */}
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                onClick={toggleBell}
                aria-label={
                  unseenCount > 0
                    ? `Notifications, ${unseenCount} unread`
                    : "Notifications"
                }
                aria-expanded={notificationsOpen}
                aria-haspopup="true"
                className={iconButton}
              >
                <LuBell size={18} />
                {unseenCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-page">
                    {unseenCount > 9 ? "9+" : unseenCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-11 z-50 w-[min(340px,calc(100vw-32px))] overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
                  <div className="border-b border-line px-4 py-3">
                    <h2 className="text-sm font-semibold">Notifications</h2>
                    {newJobs.length > 0 && (
                      <p className="mt-0.5 text-xs text-muted">
                        {newJobs.length} {newJobs.length === 1 ? "job needs" : "jobs need"} your
                        response
                      </p>
                    )}
                  </div>

                  {newJobs.length === 0 ? (
                    <p className="px-4 py-6 text-sm text-muted">
                      Nothing new. Jobs assigned by Admin will show up here.
                    </p>
                  ) : (
                    <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                      {newJobs.map((job) => (
                        <li key={jobId(job)}>
                          <Link
                            to={`/assignments/${jobId(job)}`}
                            onClick={() => setNotificationsOpen(false)}
                            className="block px-4 py-3 transition-colors hover:bg-elevated focus-visible:bg-elevated focus-visible:outline-none"
                          >
                            <p className="truncate text-sm font-medium">
                              {job.serviceName || "Service"}
                            </p>
                            {job.customerName && (
                              <p className="mt-0.5 truncate text-xs text-muted">
                                {job.customerName}
                              </p>
                            )}
                            <p className="mt-1 text-xs tabular-nums text-muted">
                              {formatWhen(job.scheduledAt)}
                            </p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Profile */}
            <Link
              to="/profile"
              aria-label={`Open ${displayName}'s profile`}
              className="ml-2 flex items-center gap-2.5 rounded-md py-1 pl-1 pr-2 transition-colors hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <UserAvatar size={32} />
              <span className="hidden max-w-36 truncate text-sm font-medium sm:block">
                {displayName}
              </span>
            </Link>
          </div>
        </header>

        {/* Greeting */}
        <section className="pb-8 pt-8 sm:pt-12">
          <p className="text-sm text-muted">{today}</p>
          <h1 className="mt-1 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            {greeting}, {firstName}
          </h1>

          {newJobs.length > 0 && (
            <p className="mt-4 text-sm text-muted">
              You have{" "}
              <Link
                to={`/assignments/${jobId(newJobs[0])}`}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {newJobs.length} new {newJobs.length === 1 ? "job" : "jobs"}
              </Link>{" "}
              waiting for accept or decline.
            </p>
          )}
        </section>

        {/* Content */}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
          {/* Assignments */}
          <section
            aria-labelledby="assignments-heading"
            className="min-w-0 rounded-lg border border-line bg-surface"
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h2 id="assignments-heading" className="text-base font-semibold">
                  Assignments
                </h2>
                <p className="mt-0.5 text-xs text-muted">Refreshes every minute</p>
              </div>

              <button
                type="button"
                onClick={() => loadJobs()}
                disabled={loading}
                aria-label="Refresh assignments"
                title="Refresh"
                className={`${iconButton} disabled:opacity-50`}
              >
                <LuRefreshCw size={16} className={loading ? "animate-spin" : ""} />
              </button>
            </div>

            <div className="p-5 sm:p-6">
              {loading ? (
                <div className="space-y-3" role="status" aria-label="Loading assignments">
                  <div className="h-16 animate-pulse rounded-md bg-elevated" />
                  <div className="h-16 animate-pulse rounded-md bg-elevated" />
                  <div className="h-16 w-2/3 animate-pulse rounded-md bg-elevated" />
                </div>
              ) : error ? (
                <div className="py-8" role="alert">
                  <p className="text-sm font-medium">Couldn't load your assignments</p>
                  <p className="mt-1 text-sm text-muted">
                    Check your internet connection, then try again.
                  </p>
                  <button
                    type="button"
                    onClick={() => loadJobs()}
                    className="mt-4 rounded-md border border-line px-3.5 py-2 text-sm font-medium transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Try again
                  </button>
                </div>
              ) : (
                <JobSummary jobs={getCountableJobs(jobs)} />
              )}
            </div>
          </section>

          {/* Attendance + rating */}
          <aside className="min-w-0 space-y-6">
            <section
              aria-labelledby="attendance-heading"
              className="rounded-lg border border-line bg-surface"
            >
              <div className="px-5 pb-1 pt-4 sm:px-6">
                <h2 id="attendance-heading" className="text-base font-semibold">
                  Attendance
                </h2>
              </div>

              <div className="px-5 pb-4 pt-3 sm:px-6">
                <AttendanceStatus />
              </div>

              <Link
                to="/attendance"
                className="block border-t border-line px-5 py-3 text-sm font-medium text-primary transition-colors hover:bg-elevated focus-visible:bg-elevated focus-visible:outline-none sm:px-6"
              >
                Open attendance
              </Link>
            </section>

            <RatingSummaryCard />
          </aside>
        </div>
      </div>
    </main>
  );
}

export default Dashboard;
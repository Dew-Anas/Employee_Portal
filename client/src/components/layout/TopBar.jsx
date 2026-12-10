// client/src/components/layout/TopBar.jsx
// WHY: The top bar of every employee page: theme switch, notification bell and profile link.
//      Rendered ONCE by EmployeeLayout (App.jsx), so Dashboard, Assignments, Attendance and Invoices all show it.
//      Hidden on /profile (the Profile page has its own header).
// BELL: DERIVED from GET /employee/jobs: status "Assigned" with no Accept/Decline yet (no notifications collection, lead decision).
//       Refreshes every 60 seconds and whenever the employee moves to another page.
// SEEN: which alerts were opened is kept in localStorage (per device only; errors are ignored).

import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { LuSun, LuMoon, LuBell, LuX, LuClipboardList } from "react-icons/lu";

import UserAvatar from "../common/UserAvatar";
import { getMyJobs } from "../../services/jobService";
import { isNewAssignment } from "../../utils/jobStats";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";

const REFRESH_MS = 60 * 1000;
const SEEN_KEY = "servicepro_seen_job_alerts";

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

function TopBar() {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const { pathname } = useLocation();

  const [jobs, setJobs] = useState([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [seenIds, setSeenIds] = useState(readSeen);

  const bellRef = useRef(null);

  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() || "Employee";

  // Quiet refresh: on page change and every 60 seconds. A failure keeps the current list.
  const loadJobs = useCallback(async () => {
    try {
      const data = await getMyJobs();
      setJobs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Top bar jobs error:", err);
    }
  }, []);

  useEffect(() => {
    loadJobs();
    const timer = setInterval(loadJobs, REFRESH_MS);
    return () => clearInterval(timer);
  }, [loadJobs, pathname]);

  // Close the bell when clicking outside it, or when a page change happens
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

  // The Profile page has its own header, so the top bar is not shown there.
  if (pathname.startsWith("/profile")) return null;

  return (
    <div className="sticky top-0 z-30 bg-page/95 px-4 pt-4 backdrop-blur sm:px-6 sm:pt-6 lg:px-10">
      <div className="mx-auto max-w-7xl">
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
              className="h-7 w-auto max-w-[120px] object-contain"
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
      </div>
    </div>
  );
}

export default TopBar;
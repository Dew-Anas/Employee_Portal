// client/src/pages/Assignments/Assignments.jsx
// The employee's job inbox. Designed phone-first: field staff use this one-handed, outdoors,
// often on a weak connection. Desktop gets the same data as a wider table-like row.
//
// Mobile decisions:
//  - "When" is the first thing on every card (field work is organised by time).
//  - Navigate / Call are one tap away on the card, no need to open the job first.
//  - Tabs stay pinned while scrolling; every tap target is at least 44px tall.
//  - The list refreshes quietly when the app returns to the foreground, and keeps showing the
//    last loaded jobs if a refresh fails (a dead zone should not blank the screen).
//
// Data: getMyJobs() (demo or real API). List rules live in utils/jobStats.js so the Dashboard
// and this page always agree (declined jobs stay in "All" for a while, never count as Pending).

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  LuMapPin,
  LuCalendarClock,
  LuChevronRight,
  LuRefreshCw,
  LuClipboardList,
  LuSearch,
  LuX,
  LuNavigation,
  LuPhone,
} from "react-icons/lu";

import { getMyJobs, USING_DEMO_DATA } from "../../services/jobService";
import {
  groupOf,
  isNewAssignment as isNew,
  isDeclined,
  getListJobs,
  getCounts,
} from "../../utils/jobStats";

const TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "inProgress", label: "In progress" },
  { key: "completed", label: "Completed" },
];

// Colour carries meaning: amber needs an answer, blue is underway, the rest is quiet.
const TONES = {
  amber: { dot: "bg-amber-400", text: "text-amber-400" },
  primary: { dot: "bg-primary", text: "text-primary" },
  teal: { dot: "bg-teal", text: "text-teal" },
  done: { dot: "bg-teal/60", text: "text-muted" },
  muted: { dot: "bg-muted/60", text: "text-muted" },
};

function getStatus(job) {
  if (job.status === "In Progress") return { label: "In progress", tone: "primary" };
  if (job.status === "Completed") return { label: "Completed", tone: "done" };
  if (job.response === "Accepted") return { label: "Accepted", tone: "teal" };
  if (job.response === "Declined") return { label: "Declined", tone: "muted" };
  return { label: "Awaiting response", tone: "amber" };
}

const isHistory = (job) => groupOf(job) === "completed" || isDeclined(job);

// Order: new -> in progress -> accepted/pending -> completed -> declined.
function rank(job) {
  if (isNew(job)) return 0;
  if (job.status === "In Progress") return 1;
  if (isDeclined(job)) return 4;
  if (job.status === "Completed") return 3;
  return 2;
}

const timeOf = (job) => {
  const t = new Date(job.scheduledAt).getTime();
  return Number.isNaN(t) ? Number.MAX_SAFE_INTEGER : t;
};

function compareJobs(a, b) {
  const byRank = rank(a) - rank(b);
  if (byRank !== 0) return byRank;
  // Upcoming work: soonest first. History: most recent first.
  return rank(a) >= 3 ? timeOf(b) - timeOf(a) : timeOf(a) - timeOf(b);
}

const timeFormat = new Intl.DateTimeFormat("en-LK", { hour: "numeric", minute: "2-digit" });
const dayFormat = new Intl.DateTimeFormat("en-LK", { month: "short", day: "numeric" });
const dayYearFormat = new Intl.DateTimeFormat("en-LK", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// "Today, 1:00 PM" / "Tomorrow, 9:00 AM" / "Dec 9, 1:00 PM"
function formatWhen(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "Schedule to be confirmed";

  const now = new Date();
  const offset = Math.round((startOfDay(date) - startOfDay(now)) / 86400000);

  let day;
  if (offset === 0) day = "Today";
  else if (offset === 1) day = "Tomorrow";
  else if (offset === -1) day = "Yesterday";
  else day = (date.getFullYear() === now.getFullYear() ? dayFormat : dayYearFormat).format(date);

  return `${day}, ${timeFormat.format(date)}`;
}

// Admin-entered addresses come with stray spaces and trailing full stops.
const cleanAddress = (value) => (value || "").trim().replace(/[\s.,;]+$/, "");

const cleanName = (value) => {
  const name = (value || "").trim();
  return name && name.toLowerCase() !== "unknown user" ? name : "Customer not provided";
};

function matchesQuery(job, query) {
  if (!query) return true;
  const haystack = [job.serviceName, job.customerName, job.bookingId, job.address]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

const mapsUrl = (address) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

const actionButton = `inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-line text-sm font-medium text-ink transition-colors hover:bg-elevated active:bg-elevated ${focusRing}`;

function SkeletonRows() {
  return (
    <ul
      className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface"
      role="status"
      aria-label="Loading assignments"
    >
      {[0, 1, 2].map((i) => (
        <li key={i} className="animate-pulse px-4 py-4">
          <div className="h-4 w-2/5 rounded bg-elevated" />
          <div className="mt-3 h-4 w-1/2 rounded bg-elevated" />
          <div className="mt-2.5 h-3.5 w-1/3 rounded bg-elevated" />
          <div className="mt-4 h-3.5 w-4/5 rounded bg-elevated" />
        </li>
      ))}
    </ul>
  );
}

function StatusLabel({ job }) {
  const status = getStatus(job);
  const tone = TONES[status.tone];

  return (
    <span className={`inline-flex items-center gap-2 text-sm font-medium ${tone.text}`}>
      <span className={`h-2 w-2 rounded-full ${tone.dot}`} aria-hidden="true" />
      {status.label}
    </span>
  );
}

function JobRow({ job }) {
  const fresh = isNew(job);
  const declined = isDeclined(job);
  const history = isHistory(job);
  const address = cleanAddress(job.address);
  const phone = (job.customerPhone || "").trim();
  const showActions = !history && (address || phone);

  return (
    <li className={`${fresh ? "bg-primary/5" : ""} ${declined ? "opacity-70" : ""}`}>
      {/* Whole card opens the job. On phones: time + status on top, then service, customer, address. */}
      <Link
        to={`/assignments/${job.id}`}
        className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5 px-4 py-4 transition-colors hover:bg-elevated active:bg-elevated focus-visible:ring-inset ${focusRing} md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.4fr)_auto] md:items-center md:gap-x-6`}
      >
        {/* Service and customer */}
        <div className="order-2 col-span-2 min-w-0 md:order-none md:col-span-1">
          <div className="flex items-center gap-2">
            <h3
              className={`truncate font-heading text-base font-semibold ${
                history ? "text-ink/70" : "text-ink"
              }`}
            >
              {job.serviceName}
            </h3>
            {fresh && (
              <span className="shrink-0 rounded bg-primary px-1.5 py-0.5 text-xs font-semibold leading-none text-white">
                New
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-sm text-muted">{cleanName(job.customerName)}</p>
        </div>

        {/* When */}
        <p className="order-1 flex items-center gap-2 text-sm font-medium text-ink md:order-none md:font-normal md:text-muted">
          <LuCalendarClock className="shrink-0 text-muted" size={16} aria-hidden="true" />
          <span className="min-w-0 truncate tabular-nums">{formatWhen(job.scheduledAt)}</span>
        </p>

        {/* Where */}
        <p className="order-3 col-span-2 flex items-start gap-2 text-sm text-muted md:order-none md:col-span-1">
          <LuMapPin className="mt-0.5 shrink-0" size={16} aria-hidden="true" />
          <span className="min-w-0 break-words">{address || "Address not provided"}</span>
        </p>

        {/* Status and reference */}
        <div className="order-1 flex items-center gap-3 md:order-none md:justify-end">
          <div className="text-right">
            <StatusLabel job={job} />
            <p className="mt-0.5 text-xs tabular-nums text-muted">
              {declined && job.respondedAt ? `Declined ${formatWhen(job.respondedAt)}` : job.bookingId}
            </p>
          </div>
          <LuChevronRight
            size={16}
            className="hidden shrink-0 text-muted transition-colors group-hover:text-ink md:block"
            aria-hidden="true"
          />
        </div>
      </Link>

      {/* Quick actions sit outside the Link so each one is its own tap target */}
      {showActions && (
        <div className="flex gap-2 px-4 pb-4">
          {address && (
            <a href={mapsUrl(address)} target="_blank" rel="noopener noreferrer" className={actionButton}>
              <LuNavigation size={16} aria-hidden="true" />
              Navigate
            </a>
          )}
          {phone && (
            <a href={`tel:${phone}`} className={actionButton}>
              <LuPhone size={16} aria-hidden="true" />
              Call customer
            </a>
          )}
        </div>
      )}
    </li>
  );
}

function Assignments() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [query, setQuery] = useState("");

  // The selected tab lives in the URL (?status=pending) so refresh and back-button keep it.
  const [params, setParams] = useSearchParams();
  const requested = params.get("status");
  const tab = TABS.some((t) => t.key === requested) ? requested : "all";
  const selectTab = (key) => setParams(key === "all" ? {} : { status: key }, { replace: true });

  // silent = refresh in the background: no skeleton, and on failure keep the jobs already on screen.
  const load = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      const data = await getMyJobs();
      setJobs(Array.isArray(data) ? data : []);
      setStale(false);
    } catch (err) {
      console.error("Assignments load error:", err);
      if (silent) setStale(true);
      else setError("We couldn't load your assignments.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Pick up newly assigned jobs when the employee switches back to the app.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") load({ silent: true });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  const listJobs = useMemo(() => getListJobs(jobs), [jobs]);
  const counts = useMemo(() => getCounts(listJobs), [listJobs]);
  const newCount = useMemo(() => listJobs.filter(isNew).length, [listJobs]);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visible = listJobs
      .filter((job) => tab === "all" || groupOf(job) === tab)
      .filter((job) => matchesQuery(job, q))
      .sort(compareJobs);

    return [
      { key: "active", title: "Needs your attention", jobs: visible.filter((j) => !isHistory(j)) },
      { key: "history", title: "History", jobs: visible.filter(isHistory) },
    ].filter((section) => section.jobs.length > 0);
  }, [listJobs, tab, query]);

  const hasResults = sections.length > 0;
  const searching = query.trim().length > 0;

  return (
    <main className="min-h-screen bg-page px-4 pb-28 pt-5 text-ink sm:px-6 lg:px-10 lg:pb-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-heading text-xl font-semibold tracking-tight sm:text-2xl">
              My Assignments
            </h1>
            <p className="mt-1 text-sm text-muted">
              {newCount > 0
                ? `${newCount} new ${newCount > 1 ? "jobs need" : "job needs"} your response`
                : "Jobs assigned to you by the admin"}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {USING_DEMO_DATA && (
              <span className="rounded-md border border-line px-2 py-1 text-xs text-muted">
                Demo data
              </span>
            )}
            <button
              type="button"
              onClick={() => load({ silent: jobs.length > 0 })}
              disabled={refreshing || loading}
              aria-label="Refresh assignments"
              className={`flex h-11 w-11 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:text-ink active:bg-elevated disabled:opacity-60 ${focusRing}`}
            >
              <LuRefreshCw size={17} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Tabs stay pinned while the list scrolls. Four equal columns fit a 320px phone:
            count on top, label below. From sm up they sit inline. */}
        <div className="sticky top-0 z-10 -mx-4 mt-5 bg-page px-4 sm:mx-0 sm:px-0">
          <div
            role="tablist"
            aria-label="Filter assignments"
            className="grid grid-cols-4 border-b border-line sm:flex"
          >
            {TABS.map((item) => {
              const active = tab === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectTab(item.key)}
                  className={`-mb-px flex min-h-[56px] flex-col-reverse items-center justify-center gap-0.5 border-b-2 px-1 py-2 transition-colors active:bg-elevated sm:min-h-[48px] sm:flex-row sm:gap-2 sm:px-4 ${focusRing} focus-visible:ring-inset ${
                    active
                      ? "border-primary text-ink"
                      : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  <span className="text-xs font-medium sm:text-sm">{item.label}</span>
                  <span
                    className={`text-base font-semibold tabular-nums sm:text-xs sm:font-normal ${
                      active ? "text-primary" : ""
                    }`}
                  >
                    {counts[item.key]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search: 16px text on phones so iOS does not zoom the page on focus */}
        {!loading && !error && listJobs.length > 0 && (
          <div className="relative mt-4 sm:max-w-sm">
            <LuSearch
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              size={17}
              aria-hidden="true"
            />
            <input
              type="search"
              inputMode="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search service, customer or booking ID"
              aria-label="Search assignments"
              className={`h-11 w-full rounded-lg border border-line bg-surface pl-10 pr-10 text-base text-ink placeholder:text-muted sm:h-10 sm:text-sm [&::-webkit-search-cancel-button]:hidden ${focusRing}`}
            />
            {searching && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className={`absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-ink sm:h-10 sm:w-10 ${focusRing}`}
              >
                <LuX size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* A failed background refresh keeps the old list and says so */}
        {stale && !error && (
          <p role="status" className="mt-4 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-amber-400">
            Couldn&rsquo;t refresh. Showing the jobs from your last update.
          </p>
        )}

        <div className="mt-5">
          {loading && <SkeletonRows />}

          {!loading && error && (
            <div className="rounded-xl border border-line bg-surface px-6 py-10 text-center">
              <p className="text-sm font-semibold">{error}</p>
              <p className="mt-1 text-sm text-muted">Check your connection, then try again.</p>
              <button
                type="button"
                onClick={() => load()}
                className={`mt-5 inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary/90 active:bg-primary/80 ${focusRing} focus-visible:ring-offset-2 focus-visible:ring-offset-page`}
              >
                <LuRefreshCw size={15} aria-hidden="true" />
                Retry
              </button>
            </div>
          )}

          {!loading && !error && !hasResults && (
            <div className="rounded-xl border border-line bg-surface px-6 py-12 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-elevated text-muted">
                <LuClipboardList size={20} aria-hidden="true" />
              </div>
              <p className="mt-4 text-sm font-semibold">
                {searching
                  ? `No results for "${query.trim()}"`
                  : listJobs.length === 0
                    ? "No assignments yet"
                    : "Nothing in this tab"}
              </p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-muted">
                {searching
                  ? "Check the spelling or search by booking ID."
                  : listJobs.length === 0
                    ? "Jobs the admin assigns to you will show up here."
                    : "Switch tabs to see your other jobs."}
              </p>
            </div>
          )}

          {!loading && !error && hasResults && (
            <div className="space-y-6">
              {sections.map((section) => (
                <section key={section.key} aria-label={section.title}>
                  {sections.length > 1 && (
                    <h2 className="mb-2 flex items-baseline gap-2 text-sm font-medium text-muted">
                      {section.title}
                      <span className="text-xs tabular-nums">{section.jobs.length}</span>
                    </h2>
                  )}
                  <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                    {section.jobs.map((job) => (
                      <JobRow key={job.id} job={job} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default Assignments;
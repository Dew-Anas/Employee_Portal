// client/src/pages/JobDetails/JobDetails.jsx
// WHY: Full job page: customer info, instructions, Accept / Decline, photos, notes, completion gate, Start / Complete.
// ROUTE: /assignments/:id  (id = Booking _id in real mode)
// FLOW: Assigned -> Accept -> Before photo -> Start Work -> In Progress -> After photo + note -> Complete Work.
// DEMO SWITCH: USING_DEMO_DATA (services/jobService.js). Demo = local state only. Real = backend API.
// APIs: jobService (job, respond, start, complete), photoService, completionService, noteService.
// UI: step tracker, status badge, sticky info column on desktop. Logic is unchanged.
// CONTACT: customer name / phone / address come from the job (server reads booking, else the service request).
//          "Open in Maps" and "Call customer" unlock after the employee accepts (one switch: contactUnlocked).
// CUSTOMER REQUEST: the customer's own description + photos (job.customerRequest), read-only.
// TASKS: the admin's instructions are tick-boxes (checklistitems). Ticking is allowed only while In Progress; admin sees the ticks.
// PRICE: job.price (quotation amount the customer agreed to). Shown before and after Accept.

import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  LuArrowLeft,
  LuCalendarClock,
  LuMapPin,
  LuPhone,
  LuUserRound,
  LuCircle,
  LuCheck,
  LuNavigation,
  LuLock,
  LuBanknote,
  LuImageOff,
} from "react-icons/lu";

import {
  getJobById,
  startJob,
  completeJob,
  respondToJob,
  USING_DEMO_DATA,
} from "../../services/jobService";
import api from "../../services/api";
import { getPhotos } from "../../services/photoService";
import { getCompletionGate } from "../../services/completionService";
import { getChecklist, updateChecklistItem } from "../../services/checklistService";

import PhotoUploader from "../../components/photos/PhotoUploader";
import NotesPanel from "../../components/notes/NotesPanel";

const formatWhen = (value) => {
  if (!value) return "Schedule to be confirmed";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Schedule to be confirmed";

  return date.toLocaleString("en-LK", { dateStyle: "full", timeStyle: "short" });
};

const formatPrice = (value) => `LKR ${Number(value).toLocaleString("en-LK")}`;

// The customer's photos are saved as "/uploads/..." on the server, so build the full address.
const assetUrl = (path) => {
  if (!path) return "";
  if (/^(https?:|data:)/i.test(path)) return path;

  let origin = window.location.origin;
  try {
    origin = new URL(api.defaults.baseURL || "", window.location.origin).origin;
  } catch {
    // keep the page origin
  }

  return `${origin}${path.startsWith("/") ? "" : "/"}${path}`;
};

// Badge text + colour (same wording as the Assignments page).
function getBadge(workStatus, response) {
  if (workStatus === "In Progress") {
    return { text: "In Progress", className: "bg-primary/15 text-primary" };
  }

  if (workStatus === "Completed") {
    return { text: "Completed", className: "bg-teal/15 text-teal" };
  }

  if (response === "Accepted") {
    return { text: "Accepted", className: "bg-teal/15 text-teal" };
  }

  if (response === "Declined") {
    return { text: "Declined", className: "bg-amber-500/15 text-amber-400" };
  }

  return { text: "Awaiting response", className: "bg-primary/15 text-primary" };
}

function Card({ title, subtitle, children, className = "" }) {
  return (
    <section className={`rounded-2xl border border-line bg-surface p-5 ${className}`}>
      {title && <h2 className="font-heading text-base font-bold">{title}</h2>}
      {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
      <div className={title ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

// One customer photo. Opens full size in a new tab; shows a calm placeholder if the file is missing.
function RequestPhoto({ path, index }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-elevated/30 text-xs text-muted">
        <LuImageOff size={18} />
        Photo unavailable
      </div>
    );
  }

  return (
    <a
      href={assetUrl(path)}
      target="_blank"
      rel="noopener noreferrer"
      className="block overflow-hidden rounded-xl border border-line bg-elevated/30"
    >
      <img
        src={assetUrl(path)}
        alt={`Customer photo ${index + 1}`}
        loading="lazy"
        onError={() => setFailed(true)}
        className="aspect-[4/3] w-full object-cover transition hover:opacity-90"
      />
    </a>
  );
}

// A big, thumb-friendly link button. Real <a> when enabled, greyed <span> when not.
// external = open in a new tab/window (maps). Phone links use tel:.
function ActionButton({ href, icon: Icon, children, disabled = false, external = false, primary = false }) {
  const base =
    "flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold transition";

  if (disabled || !href) {
    return (
      <span
        aria-disabled="true"
        className={`${base} cursor-not-allowed border border-line bg-elevated/40 text-muted opacity-60`}
      >
        <Icon size={17} />
        {children}
      </span>
    );
  }

  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`${base} ${
        primary
          ? "bg-primary text-white hover:bg-primary/90"
          : "border border-line bg-elevated text-ink hover:bg-elevated/70"
      }`}
    >
      <Icon size={17} />
      {children}
    </a>
  );
}

// The admin's work instructions as tick-boxes. Before Accept they are a plain read-only list.
// enabled = the job is accepted (real data), so the tasks are loaded from the server.
// canTick = the work is In Progress (the server enforces this too).
function InstructionList({ job, bookingId, enabled, canTick }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;

    getChecklist(bookingId)
      .then((data) => {
        if (!cancelled) setItems(data.checklist || []);
      })
      .catch((err) => {
        console.error("Failed to load tasks:", err);
        if (!cancelled) setItems([]);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, bookingId]);

  const toggle = async (item) => {
    if (!canTick || busyId) return;

    const next = item.status === "Completed" ? "Pending" : "Completed";

    setError("");
    setBusyId(item._id);
    setItems((list) => list.map((row) => (row._id === item._id ? { ...row, status: next } : row)));

    try {
      const data = await updateChecklistItem(item._id, next);
      setItems((list) => list.map((row) => (row._id === item._id ? data.checklistItem : row)));
    } catch (err) {
      console.error("Failed to update task:", err);

      // Put the old state back.
      setItems((list) => list.map((row) => (row._id === item._id ? item : row)));
      setError(err.response?.data?.message || "Unable to update this task. Please try again.");
    } finally {
      setBusyId("");
    }
  };

  const tasks = job.requestedTasks || [];
  const tickable = enabled && items && items.length > 0;
  const done = tickable ? items.filter((item) => item.status === "Completed").length : 0;

  const subtitle = !tickable
    ? "Sent by admin. Accept the job to tick tasks off."
    : canTick
      ? "Tick each task as you finish it. Admin can see your progress."
      : job.status === "Completed"
        ? "All work is finished. Tasks are locked."
        : "Start the work to tick tasks off.";

  return (
    <Card title="Work instructions" subtitle={subtitle}>
      {tasks.length === 0 && !tickable && !job.additionalRequirements && (
        <p className="text-sm text-muted">No instructions were provided for this job.</p>
      )}

      {tickable ? (
        <>
          <p className="mb-3 font-mono text-xs text-muted">
            {done} of {items.length} done
          </p>

          <ul className="space-y-2">
            {items.map((item) => {
              const checked = item.status === "Completed";

              return (
                <li key={item._id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggle(item)}
                    disabled={!canTick || busyId === item._id}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left text-sm transition ${
                      checked ? "border-teal/40 bg-teal/5" : "border-line bg-elevated/40"
                    } ${canTick ? "hover:border-primary/60" : "cursor-not-allowed opacity-70"}`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        checked ? "border-teal bg-teal text-white" : "border-line"
                      }`}
                    >
                      {checked && <LuCheck size={13} />}
                    </span>

                    <span className={checked ? "text-muted line-through" : "text-ink"}>
                      {item.title}
                      {item.essential && (
                        <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary no-underline">
                          Essential
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <div className="space-y-2">
          {tasks.map((task, index) => (
            <p
              key={index}
              className="rounded-xl border border-line bg-elevated/40 p-3 text-sm text-ink"
            >
              {task}
            </p>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {error}
        </p>
      )}

      {job.additionalRequirements && (
        <p className="mt-3 whitespace-pre-wrap rounded-xl border border-line bg-elevated/40 p-3 text-sm text-muted">
          {job.additionalRequirements}
        </p>
      )}
    </Card>
  );
}

function JobDetails() {
  const { id } = useParams();

  // TEMP-DB: In demo mode the job id is fake, so photos/notes/gate use a test booking id.
  // REAL: The route id IS the real Booking _id, so it is used directly.
  const bookingId = USING_DEMO_DATA ? "6af1aa719cc38c80aa33ee4f" : id;

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);

  // Current work status shown on the page.
  const [workStatus, setWorkStatus] = useState("Assigned");

  // Accept / Decline answer: null | "Accepted" | "Declined".
  const [response, setResponse] = useState(null);
  const [showDeclineBox, setShowDeclineBox] = useState(false);
  const [declineReason, setDeclineReason] = useState("");

  // Shared request state for Accept / Decline / Start / Complete.
  const [acting, setActing] = useState(false);
  const [actionError, setActionError] = useState("");

  // Sync the page with the loaded job.
  useEffect(() => {
    if (job) {
      setWorkStatus(job.status || "Assigned");
      setResponse(job.response || null);
    }
  }, [job]);

  // Photos.
  const [photos, setPhotos] = useState([]);
  const [photosLoading, setPhotosLoading] = useState(true);
  const [photoLoadError, setPhotoLoadError] = useState(false);

  // Completion Gate (from backend).
  const [completionGate, setCompletionGate] = useState(null);
  const [gateLoading, setGateLoading] = useState(true);
  const [gateError, setGateError] = useState(false);

  // Load the job.
  const loadJob = useCallback(async () => {
    try {
      const data = await getJobById(id);
      setJob(data);
    } catch (error) {
      console.error("Failed to load job:", error);
      setJob(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  // Load uploaded photos.
  const loadPhotos = useCallback(async () => {
    try {
      setPhotoLoadError(false);

      const data = await getPhotos(bookingId);
      setPhotos(data.photos || []);
    } catch (error) {
      console.error("Failed to load photos:", error);

      setPhotoLoadError(true);
      setPhotos([]);
    } finally {
      setPhotosLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    loadPhotos();
  }, [loadPhotos]);

  // Load completion requirements.
  const loadCompletionGate = useCallback(async () => {
    try {
      setGateLoading(true);
      setGateError(false);

      const data = await getCompletionGate(bookingId);
      setCompletionGate(data);
    } catch (error) {
      console.error("Failed to load completion gate:", error);

      setGateError(true);
      setCompletionGate(null);
    } finally {
      setGateLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    loadCompletionGate();
  }, [loadCompletionGate]);

  // Refresh photos and gate after an upload.
  const handlePhotoUploaded = async () => {
    await loadPhotos();
    await loadCompletionGate();
  };

  // Accept or Decline button.
  const handleRespond = async (answer) => {
    if (acting) return;

    // TEMP-DB: demo mode only changes local state.
    // REAL: the backend saves the answer in assignmentresponses.
    if (USING_DEMO_DATA) {
      setResponse(answer);
      setShowDeclineBox(false);
      return;
    }

    try {
      setActing(true);
      setActionError("");

      await respondToJob(id, answer, answer === "Declined" ? declineReason : "");

      setResponse(answer);
      setShowDeclineBox(false);

    } catch (error) {
      console.error("Failed to send response:", error);

      setActionError(
        error.response?.data?.message ||
          "Unable to send your response. Please try again."
      );

      // 409 = already answered earlier, so reload the real answer.
      if (error.response?.status === 409) {
        await loadJob();
      }
    } finally {
      setActing(false);
    }
  };

  // Start Work button.
  const handleStart = async () => {
    if (acting) return;

    // TEMP-DB: demo mode only changes local state.
    // REAL: the backend checks accepted, clock-in, one active job, Before photo, then changes Booking.status.
    if (USING_DEMO_DATA) {
      setWorkStatus("In Progress");
      return;
    }

    try {
      setActing(true);
      setActionError("");

      await startJob(id);
      await loadJob();
    } catch (error) {
      console.error("Failed to start work:", error);

      setActionError(
        error.response?.data?.message ||
          "Unable to start work. Please try again."
      );
    } finally {
      setActing(false);
    }
  };

  // Complete Work button.
  const handleComplete = async () => {
    if (acting) return;

    // TEMP-DB: demo mode only changes local state.
    // REAL: the backend runs the Completion Gate, then changes Booking.status.
    if (USING_DEMO_DATA) {
      setWorkStatus("Completed");
      return;
    }

    try {
      setActing(true);
      setActionError("");

      await completeJob(id);
      await loadJob();
      await loadCompletionGate();
    } catch (error) {
      console.error("Failed to complete work:", error);

      setActionError(
        error.response?.data?.message ||
          "Unable to complete work. Please try again."
      );

      // The gate may have changed, so refresh the requirement list.
      await loadCompletionGate();
    } finally {
      setActing(false);
    }
  };

  // Which photo stages exist.
  const beforeUploaded = photos.some((photo) => photo.stage === "Before");
  const inProgressUploaded = photos.some(
    (photo) => photo.stage === "In Progress"
  );
  const afterUploaded = photos.some((photo) => photo.stage === "After");

  // Photo-based progress: 0 / 50 / 100.
  const progress = afterUploaded ? 100 : inProgressUploaded ? 50 : 0;

  // TEMP-DB (demo only): local status resets on refresh, so photos decide In Progress.
  // REAL: Booking.status comes from the API, so this effect does nothing.
  useEffect(() => {
    if (
      USING_DEMO_DATA &&
      workStatus === "Assigned" &&
      (inProgressUploaded || afterUploaded)
    ) {
      setWorkStatus("In Progress");
    }
  }, [workStatus, inProgressUploaded, afterUploaded]);

  // Backend is the source of truth for completion requirements.
  const canComplete =
    workStatus === "In Progress" &&
    completionGate?.allowed === true &&
    !gateLoading &&
    !gateError &&
    !photoLoadError &&
    !acting;

  if (loading || photosLoading) {
    return (
      <main className="min-h-screen bg-page px-4 pt-10 text-center text-muted" role="status">
        <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-line border-t-primary" />
        <p className="mt-4 text-sm">Loading job...</p>
      </main>
    );
  }

  if (!job) {
    return (
      <main className="min-h-screen bg-page px-4 pt-6 text-ink">
        <div className="mx-auto max-w-2xl">
          <Link
            to="/assignments"
            className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink"
          >
            <LuArrowLeft />
            Assignments
          </Link>

          <div className="mt-6 rounded-2xl border border-line bg-surface p-8 text-center">
            <p className="text-sm font-semibold">This job was not found.</p>
            <p className="mt-1 text-xs text-muted">
              It may have been reassigned or removed by the admin.
            </p>
          </div>
        </div>
      </main>
    );
  }

  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    job.address || ""
  )}`;

  const badge = getBadge(workStatus, response);

  // Step tracker (the first step that is not done is the current one).
  const accepted = response === "Accepted" || workStatus !== "Assigned";
  const started = workStatus === "In Progress" || workStatus === "Completed";

  // Contact tools (directions + call) unlock after Accept. Set to `true` to always show them.
  const contactUnlocked = accepted;
  const phoneHref = job.customerPhone ? `tel:${job.customerPhone.replace(/\s+/g, "")}` : "";

  const steps = [
    { label: "Accept job", done: accepted },
    { label: "Before photo", done: beforeUploaded },
    { label: "Start work", done: started },
    { label: "Progress photo (50%)", done: inProgressUploaded },
    { label: "After photo", done: afterUploaded },
    { label: "Complete work", done: workStatus === "Completed" },
  ];

  const currentStep = steps.findIndex((step) => !step.done);

  return (
    <main className="min-h-screen bg-page px-4 pb-28 pt-5 text-ink sm:px-6 lg:px-10 lg:pb-10">
      <div className="mx-auto max-w-5xl">
        {/* Back navigation */}
        <Link
          to="/assignments"
          className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink"
        >
          <LuArrowLeft />
          Assignments
        </Link>

        {/* Job heading */}
        <div className="mt-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">
              {job.serviceName}
            </h1>
            {job.bookingId && (
              <p className="mt-1 font-mono text-xs text-muted">{job.bookingId}</p>
            )}
          </div>

          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${badge.className}`}
          >
            {badge.text}
          </span>
        </div>

        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Info + steps (right column on desktop, first on mobile) */}
          <aside className="min-w-0 space-y-5 lg:col-start-2 lg:row-start-1 lg:sticky lg:top-6">
            <Card title="Customer details">
              <dl className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <LuUserRound className="mt-0.5 shrink-0 text-muted" size={18} />
                  <div className="min-w-0">
                    <dt className="text-xs text-muted">Customer</dt>
                    <dd className="break-words font-medium text-ink">{job.customerName}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <LuPhone className="mt-0.5 shrink-0 text-muted" size={18} />
                  <div className="min-w-0">
                    <dt className="text-xs text-muted">Phone</dt>
                    <dd className="break-words font-medium text-ink">
                      {!contactUnlocked ? (
                        <span className="inline-flex items-center gap-1.5 font-normal text-muted">
                          <LuLock size={13} />
                          Shown after you accept
                        </span>
                      ) : (
                        job.customerPhone || (
                          <span className="font-normal text-muted">Phone not provided</span>
                        )
                      )}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <LuBanknote className="mt-0.5 shrink-0 text-muted" size={18} />
                  <div className="min-w-0">
                    <dt className="text-xs text-muted">Agreed price</dt>
                    <dd className="font-semibold text-ink">
                      {typeof job.price === "number" ? (
                        formatPrice(job.price)
                      ) : (
                        <span className="font-normal text-muted">Price not available</span>
                      )}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <LuCalendarClock className="mt-0.5 shrink-0 text-muted" size={18} />
                  <div className="min-w-0">
                    <dt className="text-xs text-muted">Scheduled</dt>
                    <dd className="font-medium text-ink">{formatWhen(job.scheduledAt)}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <LuMapPin className="mt-0.5 shrink-0 text-muted" size={18} />
                  <div className="min-w-0">
                    <dt className="text-xs text-muted">Address</dt>
                    <dd className="break-words font-medium text-ink">
                      {job.address || (
                        <span className="font-normal text-muted">Address not provided</span>
                      )}
                    </dd>
                  </div>
                </div>
              </dl>

              {/* Directions + call: the employee goes to the customer and phones if lost */}
              <div className="mt-5 grid grid-cols-2 gap-3">
                <ActionButton
                  href={job.address ? mapUrl : ""}
                  icon={LuNavigation}
                  external
                  primary
                  disabled={!contactUnlocked || !job.address}
                >
                  Open in Maps
                </ActionButton>

                <ActionButton
                  href={phoneHref}
                  icon={LuPhone}
                  disabled={!contactUnlocked || !job.customerPhone}
                >
                  Call customer
                </ActionButton>
              </div>

              {!contactUnlocked && (
                <p className="mt-3 text-xs text-muted">
                  Accept this job to open directions and call the customer.
                </p>
              )}

              {contactUnlocked && !job.address && (
                <p className="mt-3 text-xs text-muted">
                  The address has not been provided yet. Contact admin.
                </p>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-bold">Work progress</h2>
                <span className="font-mono text-sm font-semibold text-primary">
                  {progress}%
                </span>
              </div>

              <div
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-elevated"
                role="progressbar"
                aria-label="Work progress"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <ol className="mt-5 space-y-3">
                {steps.map((step, index) => {
                  const isCurrent = index === currentStep;

                  return (
                    <li key={step.label} className="flex items-center gap-3 text-sm">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs ${
                          step.done
                            ? "border-teal bg-teal text-white"
                            : isCurrent
                              ? "border-primary text-primary"
                              : "border-line text-muted"
                        }`}
                      >
                        {step.done ? <LuCheck size={13} /> : index + 1}
                      </span>

                      <span
                        className={
                          step.done
                            ? "text-ink"
                            : isCurrent
                              ? "font-semibold text-ink"
                              : "text-muted"
                        }
                      >
                        {step.label}
                      </span>

                      {isCurrent && (
                        <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                          Next
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </Card>
          </aside>

          {/* Work area */}
          <div className="min-w-0 space-y-5 lg:col-start-1 lg:row-start-1">
            {/* Customer request: what the customer asked for + their photos (read-only) */}
            <Card title="Customer request" subtitle="What the customer asked for. Read only.">
              {job.customerRequest?.description ? (
                <p className="whitespace-pre-wrap break-words rounded-xl border border-line bg-elevated/40 p-3 text-sm text-ink">
                  {job.customerRequest.description}
                </p>
              ) : (
                <p className="text-sm text-muted">The customer did not add a description.</p>
              )}

              {(job.customerRequest?.images || []).length > 0 && (
                <div className="mt-4">
                  <p className="mb-2 text-xs text-muted">Customer photos</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {job.customerRequest.images.map((path, index) => (
                      <RequestPhoto key={path} path={path} index={index} />
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {/* Work instructions: tick-boxes the admin can see */}
            <InstructionList
              job={job}
              bookingId={bookingId}
              enabled={!USING_DEMO_DATA && accepted}
              canTick={workStatus === "In Progress"}
            />

            {/* Accept / Decline (only while Assigned and not answered) */}
            {workStatus === "Assigned" && !response && (
              <Card
                title="New job assigned to you"
                subtitle="Accept this job to start work, or decline it."
                className="border-primary/40"
              >
                {!showDeclineBox && (
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => handleRespond("Accepted")}
                      disabled={acting}
                      className="flex-1 rounded-xl bg-teal py-3 font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {acting ? "Saving..." : "Accept"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDeclineBox(true);
                        setActionError("");
                      }}
                      disabled={acting}
                      className="flex-1 rounded-xl border border-line py-3 font-semibold text-ink transition hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                )}

                {showDeclineBox && (
                  <div>
                    <p className="text-sm text-muted">
                      Tell admin why (optional). Admin will be informed.
                    </p>

                    <textarea
                      value={declineReason}
                      onChange={(event) => setDeclineReason(event.target.value)}
                      maxLength={500}
                      rows={3}
                      placeholder="Example: Another job is taking longer than planned."
                      className="mt-2 w-full resize-none rounded-xl border border-line bg-elevated/40 p-3 text-sm text-ink placeholder:text-muted focus:border-primary focus:outline-none"
                    />

                    <div className="mt-1 text-right text-xs text-muted">
                      {declineReason.length}/500
                    </div>

                    <div className="mt-3 flex gap-3">
                      <button
                        type="button"
                        onClick={() => handleRespond("Declined")}
                        disabled={acting}
                        className="flex-1 rounded-xl bg-amber-500 py-3 font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {acting ? "Saving..." : "Confirm Decline"}
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowDeclineBox(false)}
                        disabled={acting}
                        className="flex-1 rounded-xl border border-line py-3 font-semibold text-ink transition hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </Card>
            )}

            {/* Declined message */}
            {workStatus === "Assigned" && response === "Declined" && (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-center text-sm text-amber-400">
                You declined this job. Admin has been informed.
              </div>
            )}

            {/* Photo loading error */}
            {photoLoadError && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                Unable to load job photos. Please refresh and try again.
              </p>
            )}

            {/* Before photo upload (only after Accept) */}
            {workStatus === "Assigned" &&
              response === "Accepted" &&
              !beforeUploaded &&
              !photoLoadError && (
                <Card title="Before photo" subtitle="Upload a Before photo to start work.">
                  <PhotoUploader
                    bookingId={bookingId}
                    stage="Before"
                    onUploaded={handlePhotoUploaded}
                  />
                </Card>
              )}

            {/* In Progress photo upload */}
            {workStatus === "In Progress" && !inProgressUploaded && (
              <Card
                title="Progress photo"
                subtitle="Upload a progress photo after completing approximately half of the work."
              >
                <PhotoUploader
                  bookingId={bookingId}
                  stage="In Progress"
                  onUploaded={handlePhotoUploaded}
                />
              </Card>
            )}

            {/* After photo upload */}
            {workStatus === "In Progress" &&
              inProgressUploaded &&
              !afterUploaded && (
                <Card
                  title="After photo"
                  subtitle="Upload an After photo when the work is fully finished."
                >
                  <PhotoUploader
                    bookingId={bookingId}
                    stage="After"
                    onUploaded={handlePhotoUploaded}
                  />
                </Card>
              )}

            {/* Start Work (only after Accept) */}
            {workStatus === "Assigned" && response === "Accepted" && (
              <button
                type="button"
                onClick={handleStart}
                disabled={!beforeUploaded || photoLoadError || acting}
                className="w-full rounded-xl bg-primary py-3.5 font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {acting ? "Starting..." : "Start Work"}
              </button>
            )}

            {/* Completion Gate status */}
            {workStatus === "In Progress" && (
              <Card title="Completion requirements">
                {gateError && (
                  <p className="text-sm text-red-400">
                    Unable to verify completion requirements. Please refresh and try
                    again.
                  </p>
                )}

                {!gateError && gateLoading && (
                  <p className="text-sm text-muted">
                    Checking completion requirements...
                  </p>
                )}

                {!gateError && !gateLoading && completionGate && (
                  <>
                    {completionGate.allowed ? (
                      <p className="text-sm text-teal">
                        All completion requirements are satisfied.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-sm text-muted">
                          Complete the following requirements:
                        </p>

                        {(completionGate.missing || []).map((item, index) => (
                          <p
                            key={index}
                            className="flex items-start gap-2 text-sm text-amber-400"
                          >
                            <LuCircle className="mt-1 shrink-0" />
                            {item}
                          </p>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </Card>
            )}

            {/* Complete Work */}
            {workStatus === "In Progress" && (
              <button
                type="button"
                onClick={handleComplete}
                disabled={!canComplete}
                className="w-full rounded-xl bg-teal py-3.5 font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {acting ? "Completing..." : "Complete Work"}
              </button>
            )}

            {/* Error from the server */}
            {actionError && (
              <p
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-center text-sm text-red-400"
              >
                {actionError}
              </p>
            )}

            {/* Work completed message */}
            {workStatus === "Completed" && (
              <div className="rounded-2xl border border-teal/30 bg-teal/10 p-4 text-center font-semibold text-teal">
                Work Completed Successfully
              </div>
            )}

            {/* Notes and incident logs */}
            <NotesPanel bookingId={bookingId} onSaved={loadCompletionGate} />
          </div>
        </div>
      </div>
    </main>
  );
}

export default JobDetails;
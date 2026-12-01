// client/src/pages/Invoices/Invoices.jsx
// WHY: List of invoices the admin issued for this employee's jobs. READ ONLY (no create / edit / pay).
// DATA: getMyInvoices() -> GET /api/invoices.
// UI: 3 filter boxes (All / Pending / Paid), cards with a status accent, skeleton loading, retry on error.
//     Layout: 1 column on phones, 2 on tablets (sm), 3 on wide screens (xl); cards are equal height.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  LuCalendar,
  LuChevronRight,
  LuReceiptText,
  LuRefreshCw,
  LuUserRound,
} from "react-icons/lu";

import { getMyInvoices } from "../../services/invoiceService";
import { formatDate, formatMoney, groupOf, statusStyle } from "../../utils/invoiceFormat";

const TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "paid", label: "Paid" },
];

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-line bg-surface p-4">
      <div className="h-3.5 w-1/3 rounded bg-elevated" />
      <div className="mt-3 h-5 w-2/3 rounded bg-elevated" />
      <div className="mt-5 h-3.5 w-1/2 rounded bg-elevated" />
      <div className="mt-2 h-3.5 w-3/4 rounded bg-elevated" />
    </div>
  );
}

function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("all");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      setInvoices(await getMyInvoices());
    } catch (err) {
      console.error("Failed to load invoices:", err);
      setError("Unable to load your invoices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(
    () => ({
      all: invoices.length,
      pending: invoices.filter((invoice) => groupOf(invoice) === "pending").length,
      paid: invoices.filter((invoice) => groupOf(invoice) === "paid").length,
    }),
    [invoices]
  );

  const outstanding = useMemo(
    () =>
      invoices
        .filter((invoice) => groupOf(invoice) === "pending")
        .reduce((sum, invoice) => sum + invoice.balanceDue, 0),
    [invoices]
  );

  const visible = tab === "all" ? invoices : invoices.filter((invoice) => groupOf(invoice) === tab);

  return (
    <main className="min-h-screen bg-page px-4 pb-28 pt-5 text-ink sm:px-6 lg:px-10 lg:pb-10">
      <div className="mx-auto max-w-7xl">
        {/* Heading */}
        <header>
          <h1 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">Invoices</h1>
          <p className="mt-1 text-sm text-muted">
            {outstanding > 0
              ? `${formatMoney(outstanding)} still to be paid by customers`
              : "Invoices issued by the admin for your jobs"}
          </p>
        </header>

        {/* Filter boxes */}
        <div
          role="tablist"
          aria-label="Filter invoices"
          className="mt-5 grid grid-cols-3 gap-2 sm:max-w-md"
        >
          {TABS.map((item) => {
            const active = tab === item.key;

            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                className={`flex flex-col items-center justify-center rounded-xl border px-1 py-3 text-center transition ${
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-line bg-surface text-muted hover:text-ink"
                }`}
              >
                <span className="font-mono text-lg font-semibold leading-none tabular-nums">
                  {counts[item.key]}
                </span>
                <span className="mt-1.5 text-[11px] font-medium leading-tight">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Loading */}
        {loading && (
          <div
            className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
            role="status"
            aria-label="Loading invoices"
          >
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="mt-5 rounded-2xl border border-line bg-surface p-8 text-center">
            <p className="text-sm font-semibold text-ink">{error}</p>
            <p className="mt-1 text-xs text-muted">Please check your connection and try again.</p>
            <button
              type="button"
              onClick={load}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary/90"
            >
              <LuRefreshCw size={15} />
              Try again
            </button>
          </div>
        )}

        {/* Empty */}
        {!loading && !error && visible.length === 0 && (
          <div className="mt-5 rounded-2xl border border-dashed border-line bg-surface/50 p-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-elevated text-muted">
              <LuReceiptText size={22} />
            </span>
            <p className="mt-4 text-sm font-semibold text-ink">
              {invoices.length === 0 ? "No invoices yet" : "Nothing in this list"}
            </p>
            <p className="mt-1 text-xs text-muted">
              {invoices.length === 0
                ? "Invoices appear here after the admin issues them for your jobs."
                : "Try another filter."}
            </p>
          </div>
        )}

        {/* Cards */}
        {!loading && !error && visible.length > 0 && (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((invoice) => {
              const style = statusStyle(invoice);

              return (
                <li key={invoice.id}>
                  <Link
                    to={`/invoices/${invoice.id}`}
                    className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface p-4 pl-5 transition hover:border-primary/50 hover:bg-elevated/40"
                  >
                    <span className={`absolute inset-y-0 left-0 w-1 ${style.accent}`} />

                    <div className="flex items-start justify-between gap-3">
                      <span className="font-mono text-xs text-muted">{invoice.invoiceNumber}</span>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${style.badge}`}
                      >
                        {style.text}
                      </span>
                    </div>

                    <h2 className="mt-2 font-heading text-base font-bold text-ink">
                      {invoice.serviceName}
                    </h2>

                    <div className="mt-3 space-y-1.5 text-sm text-muted">
                      <p className="flex items-center gap-2">
                        <LuUserRound size={15} className="shrink-0" />
                        <span className="truncate">{invoice.customerName}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <LuCalendar size={15} className="shrink-0" />
                        Issued {formatDate(invoice.issueDate)}
                      </p>
                    </div>

                    <div className="mt-auto flex items-end justify-between border-t border-line pt-4">
                      <div>
                        <p className="text-[11px] text-muted">Total</p>
                        <p className="font-mono text-lg font-semibold tabular-nums text-ink">
                          {formatMoney(invoice.totalAmount)}
                        </p>
                      </div>
                      <LuChevronRight
                        size={18}
                        className="text-muted transition group-hover:translate-x-0.5 group-hover:text-primary"
                      />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}

export default Invoices;
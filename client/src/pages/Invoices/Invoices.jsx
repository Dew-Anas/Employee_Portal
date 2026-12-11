// client/src/pages/Invoices/Invoices.jsx
// WHY: List of invoices the admin issued for this employee's jobs. READ ONLY (no create / edit / pay).
// DATA: getMyInvoices() -> GET /api/invoices.
// UI: three summary figures (Total invoiced / Collected / Outstanding), All / Pending / Paid tabs,
//     and a ledger: a table on desktop, stacked rows on phones. Same style as the Dashboard and Attendance pages.
// UI ONLY: loading, filtering and the invoice link (/invoices/:id) work exactly as before.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { LuChevronRight, LuReceiptText, LuRefreshCw } from "react-icons/lu";

import { getMyInvoices } from "../../services/invoiceService";
import { formatDate, formatMoney, groupOf } from "../../utils/invoiceFormat";

const TABS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "paid", label: "Paid" },
];

// Same column layout for the header row and every invoice row (desktop)
const COLUMNS =
  "sm:grid-cols-[130px_minmax(0,1.3fr)_minmax(0,1fr)_110px_130px_110px_16px]";

// Plain words + one coloured dot for the payment state
const stateOf = (invoice) => {
  if (invoice.paymentStatus === "paid") return { text: "Paid", dot: "bg-teal" };

  if (String(invoice.paymentStatus).includes("part")) {
    return { text: "Partly paid", dot: "bg-primary" };
  }

  return { text: "Payment pending", dot: "bg-amber-400" };
};

function SkeletonRows() {
  return (
    <div className="divide-y divide-line" role="status" aria-label="Loading invoices">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="flex animate-pulse items-center justify-between gap-4 px-5 py-4">
          <div className="w-1/2 space-y-2">
            <div className="h-3.5 w-2/3 rounded bg-elevated" />
            <div className="h-3 w-1/3 rounded bg-elevated" />
          </div>
          <div className="h-4 w-20 rounded bg-elevated" />
        </div>
      ))}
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

  // Money figures for the three numbers at the top
  const totals = useMemo(
    () => ({
      invoiced: invoices.reduce((sum, invoice) => sum + (invoice.totalAmount || 0), 0),
      collected: invoices.reduce((sum, invoice) => sum + (invoice.amountPaid || 0), 0),
      outstanding: invoices
        .filter((invoice) => groupOf(invoice) === "pending")
        .reduce((sum, invoice) => sum + (invoice.balanceDue || 0), 0),
    }),
    [invoices]
  );

  const visible = tab === "all" ? invoices : invoices.filter((invoice) => groupOf(invoice) === tab);

  return (
    <main className="min-h-screen bg-page px-4 pb-28 pt-2 text-ink sm:px-6 lg:px-10 lg:pb-10">
      <div className="mx-auto max-w-7xl">
        {/* Heading */}
        <header className="mt-4 sm:mt-6">
          <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">Invoices</h1>
          <p className="mt-1.5 text-sm text-muted">Invoices issued by the admin for your jobs.</p>
        </header>

        {/* Summary figures */}
        {!loading && !error && invoices.length > 0 && (
          <dl className="mt-6 grid grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-surface">
            {[
              { label: "Total invoiced", value: totals.invoiced },
              { label: "Collected", value: totals.collected },
              { label: "Outstanding", value: totals.outstanding },
            ].map((item) => (
              <div key={item.label} className="min-w-0 px-4 py-4 sm:px-6 sm:py-5">
                <dt className="truncate text-xs text-muted">{item.label}</dt>
                <dd className="mt-1.5 truncate font-mono text-base font-semibold tabular-nums text-ink sm:text-xl">
                  {formatMoney(item.value)}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {/* Ledger */}
        <section className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface">
          {/* Tabs */}
          <div role="tablist" aria-label="Filter invoices" className="flex gap-6 border-b border-line px-5 sm:px-6">
            {TABS.map((item) => {
              const active = tab === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.key)}
                  className={`-mb-px flex items-center gap-2 border-b-2 py-3.5 text-sm font-semibold transition ${
                    active
                      ? "border-primary text-ink"
                      : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  {item.label}
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                      active ? "bg-primary/15 text-primary" : "bg-elevated text-muted"
                    }`}
                  >
                    {counts[item.key]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Loading */}
          {loading && <SkeletonRows />}

          {/* Error */}
          {!loading && error && (
            <div className="px-6 py-12 text-center">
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
            <div className="px-6 py-14 text-center">
              <LuReceiptText className="mx-auto text-muted" size={26} />
              <p className="mt-3 text-sm font-semibold text-ink">
                {invoices.length === 0 ? "No invoices yet" : "Nothing in this list"}
              </p>
              <p className="mt-1 text-xs text-muted">
                {invoices.length === 0
                  ? "Invoices appear here after the admin issues them for your jobs."
                  : "Try another tab."}
              </p>
            </div>
          )}

          {/* Rows */}
          {!loading && !error && visible.length > 0 && (
            <>
              <div
                className={`hidden gap-4 border-b border-line px-6 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted sm:grid ${COLUMNS}`}
              >
                <span>Invoice</span>
                <span>Service</span>
                <span>Customer</span>
                <span>Issued</span>
                <span>Status</span>
                <span className="text-right">Total</span>
                <span />
              </div>

              <ul className="divide-y divide-line">
                {visible.map((invoice) => {
                  const state = stateOf(invoice);

                  return (
                    <li key={invoice.id}>
                      <Link
                        to={`/invoices/${invoice.id}`}
                        className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-4 transition hover:bg-elevated/50 sm:gap-y-0 sm:px-6 ${COLUMNS}`}
                      >
                        {/* Invoice number (desktop first column, phone second line) */}
                        <span className="order-2 font-mono text-xs text-muted sm:order-none">
                          {invoice.invoiceNumber}
                          <span className="sm:hidden"> · {formatDate(invoice.issueDate)}</span>
                        </span>

                        <span className="order-1 min-w-0 truncate text-sm font-semibold text-ink sm:order-none">
                          {invoice.serviceName}
                        </span>

                        <span className="hidden min-w-0 truncate text-sm text-muted sm:block">
                          {invoice.customerName}
                        </span>

                        <span className="hidden text-sm text-muted sm:block">
                          {formatDate(invoice.issueDate)}
                        </span>

                        <span className="order-3 flex items-center gap-2 text-xs text-muted sm:order-none sm:text-sm">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${state.dot}`} />
                          {state.text}
                        </span>

                        <span className="order-1 row-span-1 text-right font-mono text-sm font-semibold tabular-nums text-ink sm:order-none">
                          {formatMoney(invoice.totalAmount)}
                        </span>

                        <LuChevronRight size={16} className="hidden text-muted sm:block" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

export default Invoices;
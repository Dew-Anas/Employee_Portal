// client/src/pages/Invoices/InvoiceDetails.jsx
// WHY: One invoice as a professional white "paper" invoice (same format as the customer and admin portals).
//      READ ONLY: the employee cannot edit or pay. The only action is "Accept invoice" (saved in our own collection)
//      and Print.
// ROUTE: /invoices/:id  (id = invoice _id)
// DATA: getMyInvoiceById() -> GET /api/invoices/:id, acknowledgeInvoice() -> POST /api/invoices/:id/acknowledge
// PRINT: the small <style> block below prints ONLY the white sheet (portal menu and buttons are hidden).
// LOGO: /images/servicepro-logo-light.png (client/public/images).

import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  LuArrowLeft,
  LuCheck,
  LuClipboardList,
  LuClock,
  LuMail,
  LuMapPin,
  LuPhone,
  LuPrinter,
  LuRefreshCw,
} from "react-icons/lu";

import { acknowledgeInvoice, getMyInvoiceById } from "../../services/invoiceService";
import { formatDate, formatMoney } from "../../utils/invoiceFormat";

const PRINT_CSS = `
@page { size: A4; margin: 12mm; }
@media print {
  body * { visibility: hidden !important; }
  .print-sheet, .print-sheet * { visibility: visible !important; }
  .print-sheet {
    position: absolute; left: 0; top: 0; width: 100%;
    border: 0 !important; border-radius: 0 !important; box-shadow: none !important;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
}
`;

// Status pill printed on the paper.
const paperStatus = (invoice) => {
  if (invoice.paymentStatus === "paid") {
    return { text: "Paid", classes: "border-emerald-300 bg-emerald-50 text-emerald-700", Icon: LuCheck };
  }

  if (invoice.paymentStatus === "partially_paid") {
    return { text: "Partially Paid", classes: "border-amber-300 bg-amber-50 text-amber-700", Icon: LuClock };
  }

  return { text: "Payment Pending", classes: "border-amber-300 bg-amber-50 text-amber-700", Icon: LuClock };
};

function InvoiceDetails() {
  const { id } = useParams();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      setNotFound(false);
      setInvoice(await getMyInvoiceById(id));
    } catch (err) {
      console.error("Failed to load invoice:", err);

      if (err.response?.status === 404 || err.response?.status === 400) {
        setNotFound(true);
      } else {
        setError("Unable to load this invoice.");
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAccept = async () => {
    try {
      setAccepting(true);
      setAcceptError("");

      const result = await acknowledgeInvoice(id);

      setInvoice((previous) => ({
        ...previous,
        acknowledged: true,
        acknowledgedAt: result.acknowledgedAt,
      }));
    } catch (err) {
      console.error("Failed to accept invoice:", err);
      setAcceptError("Could not accept the invoice. Please try again.");
    } finally {
      setAccepting(false);
    }
  };

  const back = (
    <Link to="/invoices" className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
      <LuArrowLeft />
      Invoices
    </Link>
  );

  if (loading) {
    return (
      <main className="min-h-screen bg-page px-4 pt-10 text-center text-muted" role="status">
        <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-line border-t-primary" />
        <p className="mt-4 text-sm">Loading invoice...</p>
      </main>
    );
  }

  if (notFound || error || !invoice) {
    return (
      <main className="min-h-screen bg-page px-4 pt-6 text-ink sm:px-6">
        <div className="mx-auto max-w-2xl">
          {back}

          <div className="mt-6 rounded-2xl border border-line bg-surface p-8 text-center">
            <p className="text-sm font-semibold">
              {notFound ? "This invoice was not found." : error || "This invoice was not found."}
            </p>
            {!notFound && (
              <button
                type="button"
                onClick={load}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary/90"
              >
                <LuRefreshCw size={15} />
                Try again
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  const status = paperStatus(invoice);
  const StatusIcon = status.Icon;
  const settled = invoice.balanceDue <= 0;

  return (
    <main className="min-h-screen bg-page px-4 pb-28 pt-5 text-ink sm:px-6 lg:px-10 lg:pb-10">
      <style>{PRINT_CSS}</style>

      <div className="mx-auto max-w-4xl">
        {/* Action bar (not printed) */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {back}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-elevated"
            >
              <LuPrinter size={16} />
              Print
            </button>

            {invoice.acknowledged ? (
              <span className="inline-flex items-center gap-2 rounded-xl bg-teal/15 px-4 py-2.5 text-sm font-semibold text-teal">
                <LuCheck size={16} />
                Accepted {invoice.acknowledgedAt ? `on ${formatDate(invoice.acknowledgedAt)}` : ""}
              </span>
            ) : (
              <button
                type="button"
                onClick={handleAccept}
                disabled={accepting}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"
              >
                <LuCheck size={16} />
                {accepting ? "Saving..." : "Accept invoice"}
              </button>
            )}
          </div>
        </div>

        {acceptError && <p className="mt-3 text-sm text-red-400">{acceptError}</p>}

        {/* White invoice sheet */}
        <article className="print-sheet mt-5 overflow-hidden rounded-2xl bg-white text-slate-900 shadow-xl">
          {/* Header */}
          <header className="flex flex-col gap-6 border-b border-slate-200 p-6 sm:flex-row sm:items-start sm:justify-between sm:p-8">
            <div>
              <img
                src="/images/servicepro-logo-light.png"
                alt="ServicePro - Verified Experts"
                className="h-10 w-auto object-contain"
              />
              <div className="mt-3 space-y-0.5 text-xs leading-relaxed text-slate-500">
                <p className="font-semibold text-slate-700">ServicePro Verified Experts &amp; Management</p>
                <p>ServicePro Engineering Ltd.</p>
                <p>128 Galle Road, Colombo 03, Sri Lanka</p>
                <p>support@servicepro.com • +94 11 234 5678</p>
              </div>
            </div>

            <div className="sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                Official Tax Invoice
              </p>
              <h1 className="mt-1 break-all font-mono text-2xl font-black text-slate-900">
                {invoice.invoiceNumber || "—"}
              </h1>

              <span
                className={`mt-3 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-bold ${status.classes}`}
              >
                <StatusIcon size={13} />
                {status.text}
              </span>

              <div className="mt-3 space-y-0.5 font-mono text-xs text-slate-500">
                <p>Date Issued: {formatDate(invoice.issueDate)}</p>
                {invoice.dueDate && <p>Due Date: {formatDate(invoice.dueDate)}</p>}
                {invoice.paidAt && <p>Paid On: {formatDate(invoice.paidAt)}</p>}
              </div>
            </div>
          </header>

          {/* Billed to + service details */}
          <section className="grid gap-6 border-b border-slate-200 p-6 sm:grid-cols-2 sm:p-8">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Billed To</p>
              <p className="mt-1 text-base font-bold text-slate-900">{invoice.customerName}</p>

              <div className="mt-2 space-y-1.5 text-xs text-slate-600">
                {invoice.customerPhone && (
                  <p className="flex items-center gap-1.5">
                    <LuPhone size={13} className="shrink-0 text-slate-400" />
                    <span>{invoice.customerPhone}</span>
                  </p>
                )}
                {invoice.customerEmail && (
                  <p className="flex items-center gap-1.5">
                    <LuMail size={13} className="shrink-0 text-slate-400" />
                    <span className="break-all">{invoice.customerEmail}</span>
                  </p>
                )}
                {invoice.address && (
                  <p className="flex items-start gap-1.5">
                    <LuMapPin size={13} className="mt-0.5 shrink-0 text-slate-400" />
                    <span>{invoice.address}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="sm:text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Service Details</p>
              <p className="mt-1 text-base font-bold text-slate-900">{invoice.serviceName}</p>

              <div className="mt-2 space-y-1 font-mono text-xs text-slate-600">
                <p>Booking ID: {invoice.bookingId || "N/A"}</p>
                {invoice.quoteRef && <p>Quotation Ref: {invoice.quoteRef}</p>}
              </div>
            </div>
          </section>

          {/* Line items + totals */}
          <section className="p-6 sm:p-8">
            <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">
              Line Items &amp; Charges
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-400">
                    <th className="pb-3">Description</th>
                    <th className="pb-3 text-center">Qty</th>
                    <th className="pb-3 text-right">Unit Price</th>
                    <th className="pb-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoice.items.length > 0 ? (
                    invoice.items.map((item, index) => (
                      <tr key={index}>
                        <td className="py-3.5 pr-3 text-sm font-semibold text-slate-800">{item.description}</td>
                        <td className="py-3.5 text-center text-sm text-slate-600">{item.qty}</td>
                        <td className="py-3.5 text-right font-mono text-sm text-slate-600">
                          {formatMoney(item.unitPrice)}
                        </td>
                        <td className="py-3.5 text-right font-mono text-sm font-bold text-slate-900">
                          {formatMoney(item.total)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-3.5 pr-3 text-sm font-semibold text-slate-800">{invoice.serviceName}</td>
                      <td className="py-3.5 text-center text-sm text-slate-600">1</td>
                      <td className="py-3.5 text-right font-mono text-sm text-slate-600">
                        {formatMoney(invoice.totalAmount)}
                      </td>
                      <td className="py-3.5 text-right font-mono text-sm font-bold text-slate-900">
                        {formatMoney(invoice.totalAmount)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="ml-auto mt-8 max-w-sm space-y-2.5 rounded-2xl bg-slate-50 p-5">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono font-semibold text-slate-900">{formatMoney(invoice.subtotal)}</span>
              </div>

              {invoice.discount > 0 && (
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Discount</span>
                  <span className="font-mono font-semibold text-emerald-600">
                    -{formatMoney(invoice.discount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between text-xs text-slate-600">
                <span>Tax (VAT / GST)</span>
                <span className="font-mono font-semibold text-slate-900">{formatMoney(invoice.taxAmount)}</span>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-2.5">
                <span className="text-sm font-bold text-slate-900">Total Amount</span>
                <span className="font-mono text-lg font-black text-slate-900">
                  {formatMoney(invoice.totalAmount)}
                </span>
              </div>

              <div className="flex justify-between text-xs text-slate-600">
                <span>Amount Paid</span>
                <span className="font-mono font-bold text-emerald-600">{formatMoney(invoice.amountPaid)}</span>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">Balance Due</span>
                <span
                  className={`font-mono text-base font-black ${settled ? "text-emerald-600" : "text-red-600"}`}
                >
                  {formatMoney(invoice.balanceDue)}
                </span>
              </div>
            </div>

            {/* Payment history */}
            {invoice.payments.length > 0 && (
              <div className="mt-8 rounded-2xl border border-slate-200 p-5">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Recorded Payments
                </h3>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-400">
                        <th className="pb-2 font-bold uppercase">Payment</th>
                        <th className="pb-2 font-bold uppercase">Date</th>
                        <th className="pb-2 font-bold uppercase">Method</th>
                        <th className="pb-2 text-right font-bold uppercase">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invoice.payments.map((payment, index) => (
                        <tr key={payment.paymentNo || index}>
                          <td className="py-2.5 font-mono font-semibold text-slate-800">
                            {payment.paymentNo || `PAY-${index + 1}`}
                          </td>
                          <td className="py-2.5 text-slate-600">{formatDate(payment.date)}</td>
                          <td className="py-2.5 text-slate-700">{payment.method || "Payment"}</td>
                          <td className="py-2.5 text-right font-mono font-bold text-emerald-600">
                            {formatMoney(payment.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Terms */}
            <div className="mt-8 border-t border-slate-200 pt-6 text-xs text-slate-500">
              <p className="font-bold uppercase tracking-wider text-slate-700">Payment Terms &amp; Guarantee</p>
              <p className="mt-1 leading-relaxed">
                This invoice serves as the official receipt for certified property maintenance work completed under
                ServicePro Quality Assurance. All workmanship is covered by our 30-Day Service Guarantee.
              </p>
            </div>
          </section>
        </article>

        {/* Link back to the job (not printed) */}
        {invoice.bookingRef && (
          <Link
            to={`/assignments/${invoice.bookingRef}`}
            className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3 py-3 text-sm font-semibold text-ink transition hover:bg-elevated sm:max-w-xs"
          >
            <LuClipboardList size={17} />
            View job {invoice.bookingId}
          </Link>
        )}
      </div>
    </main>
  );
}

export default InvoiceDetails;
// client/src/pages/Invoices/InvoiceDetails.jsx
// WHY: One invoice as a professional white "paper" invoice (same format as the customer and admin portals).
//      READ ONLY: the employee cannot edit or pay. Actions: "Accept invoice" (saved in our own collection),
//      Print, and Download PDF.
// ROUTE: /invoices/:id  (id = invoice _id)
// DATA: getMyInvoiceById() -> GET /api/invoices/:id, acknowledgeInvoice() -> POST /api/invoices/:id/acknowledge,
//       getCompany() -> GET /api/company (company name / address / phone / email from the admin contact data).
// ONE PAGE: the paper is compact, and the print CSS fits it on a single A4 sheet.
// LAYOUT: the paper switches layout by ITS OWN width (container queries), not by the screen width, so the
//         PDF copy (always A4 width) looks the same on a phone and on a desktop.
// PDF: "Download PDF" draws a hidden A4-width copy of the paper (html-to-image) and saves it with jsPDF.
//      Needs:  npm install html-to-image jspdf   (loaded only when the button is pressed).
// LOGO: /images/servicepro-logo-light.png (client/public/images).

import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  LuArrowLeft,
  LuCheck,
  LuClipboardList,
  LuClock,
  LuDownload,
  LuMail,
  LuMapPin,
  LuPhone,
  LuPrinter,
  LuRefreshCw,
} from "react-icons/lu";

import { acknowledgeInvoice, getMyInvoiceById } from "../../services/invoiceService";
import { getCompany } from "../../services/companyService";
import { formatDate, formatMoney } from "../../utils/invoiceFormat";

// Printed when the admin contact data cannot be loaded.
const DEFAULT_COMPANY = {
  name: "ServicePro Verified Experts & Management",
  legalName: "ServicePro Engineering Ltd.",
  address: "Marine Drive, Colombo, Sri Lanka",
  phone: "+94 77 000 0000",
  email: "support@servicepro.com",
  website: "",
};

const PAPER_WIDTH = 794; // A4 width in CSS pixels (210 mm at 96 dpi)

const PRINT_CSS = `
@page { size: A4; margin: 10mm; }
@media print {
  body * { visibility: hidden !important; }
  .pdf-clone { display: none !important; }
  .print-sheet, .print-sheet * { visibility: visible !important; }
  .print-sheet {
    position: absolute; left: 0; top: 0; width: 100%;
    zoom: 0.94;
    border: 0 !important; border-radius: 0 !important; box-shadow: none !important;
    break-inside: avoid; page-break-inside: avoid;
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

// The white invoice sheet. `flat` removes the rounded corners and shadow (used for the PDF copy).
function InvoiceSheet({ invoice, company, flat = false, printable = false }) {
  const status = paperStatus(invoice);
  const StatusIcon = status.Icon;
  const settled = invoice.balanceDue <= 0;
  const contactLine = [company.phone, company.email].filter(Boolean).join(" • ");

  return (
    <div className="@container">
      <article
        data-paper
        className={`${printable ? "print-sheet" : "pdf-sheet"} overflow-hidden bg-white text-slate-900 ${
          flat ? "" : "rounded-2xl shadow-xl"
        }`}
      >
        {/* Header */}
        <header className="flex flex-col gap-5 border-b border-slate-200 p-5 @xl:flex-row @xl:items-start @xl:justify-between @xl:p-6">
          <div>
            <img
              src="/images/servicepro-logo-light.png"
              alt="ServicePro - Verified Experts"
              className="h-9 w-auto object-contain"
            />
            <div className="mt-2.5 space-y-0.5 text-[11px] leading-relaxed text-slate-500">
              <p className="font-semibold text-slate-700">{company.name}</p>
              {company.legalName && <p>{company.legalName}</p>}
              {company.address && <p>{company.address}</p>}
              {contactLine && <p>{contactLine}</p>}
              {company.website && <p>{company.website}</p>}
            </div>
          </div>

          <div className="@xl:text-right">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Official Tax Invoice</p>
            <h1 className="mt-1 break-all font-mono text-xl font-black text-slate-900">
              {invoice.invoiceNumber || "—"}
            </h1>

            <span
              className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-bold ${status.classes}`}
            >
              <StatusIcon size={12} />
              {status.text}
            </span>

            <div className="mt-2 space-y-0.5 font-mono text-[11px] text-slate-500">
              <p>Date Issued: {formatDate(invoice.issueDate)}</p>
              {invoice.dueDate && <p>Due Date: {formatDate(invoice.dueDate)}</p>}
              {invoice.paidAt && <p>Paid On: {formatDate(invoice.paidAt)}</p>}
            </div>
          </div>
        </header>

        {/* Billed to + service details */}
        <section className="grid gap-4 border-b border-slate-200 p-5 @xl:grid-cols-2 @xl:p-6">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Billed To</p>
            <p className="mt-0.5 text-sm font-bold text-slate-900">{invoice.customerName}</p>

            <div className="mt-1.5 space-y-1 text-[11px] text-slate-600">
              {invoice.customerPhone && (
                <p className="flex items-center gap-1.5">
                  <LuPhone size={12} className="shrink-0 text-slate-400" />
                  <span>{invoice.customerPhone}</span>
                </p>
              )}
              {invoice.customerEmail && (
                <p className="flex items-center gap-1.5">
                  <LuMail size={12} className="shrink-0 text-slate-400" />
                  <span className="break-all">{invoice.customerEmail}</span>
                </p>
              )}
              {invoice.address && (
                <p className="flex items-start gap-1.5">
                  <LuMapPin size={12} className="mt-0.5 shrink-0 text-slate-400" />
                  <span>{invoice.address}</span>
                </p>
              )}
            </div>
          </div>

          <div className="@xl:text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Service Details</p>
            <p className="mt-0.5 text-sm font-bold text-slate-900">{invoice.serviceName}</p>

            <div className="mt-1.5 space-y-1 font-mono text-[11px] text-slate-600">
              <p>Booking ID: {invoice.bookingId || "N/A"}</p>
              {invoice.quoteRef && <p>Quotation Ref: {invoice.quoteRef}</p>}
            </div>
          </div>
        </section>

        {/* Line items + totals */}
        <section className="p-5 @xl:p-6">
          <h2 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Line Items &amp; Charges
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                  <th className="pb-2">Description</th>
                  <th className="pb-2 text-center">Qty</th>
                  <th className="pb-2 text-right">Unit Price</th>
                  <th className="pb-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items.length > 0 ? (
                  invoice.items.map((item, index) => (
                    <tr key={index}>
                      <td className="py-2.5 pr-3 text-xs font-semibold text-slate-800">{item.description}</td>
                      <td className="py-2.5 text-center text-xs text-slate-600">{item.qty}</td>
                      <td className="py-2.5 text-right font-mono text-xs text-slate-600">
                        {formatMoney(item.unitPrice)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs font-bold text-slate-900">
                        {formatMoney(item.total)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="py-2.5 pr-3 text-xs font-semibold text-slate-800">{invoice.serviceName}</td>
                    <td className="py-2.5 text-center text-xs text-slate-600">1</td>
                    <td className="py-2.5 text-right font-mono text-xs text-slate-600">
                      {formatMoney(invoice.totalAmount)}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs font-bold text-slate-900">
                      {formatMoney(invoice.totalAmount)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="ml-auto mt-4 max-w-xs space-y-2 rounded-xl bg-slate-50 p-4">
            <div className="flex justify-between text-[11px] text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono font-semibold text-slate-900">{formatMoney(invoice.subtotal)}</span>
            </div>

            {invoice.discount > 0 && (
              <div className="flex justify-between text-[11px] text-slate-600">
                <span>Discount</span>
                <span className="font-mono font-semibold text-emerald-600">-{formatMoney(invoice.discount)}</span>
              </div>
            )}

            <div className="flex justify-between text-[11px] text-slate-600">
              <span>Tax (VAT / GST)</span>
              <span className="font-mono font-semibold text-slate-900">{formatMoney(invoice.taxAmount)}</span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-2">
              <span className="text-xs font-bold text-slate-900">Total Amount</span>
              <span className="font-mono text-base font-black text-slate-900">
                {formatMoney(invoice.totalAmount)}
              </span>
            </div>

            <div className="flex justify-between text-[11px] text-slate-600">
              <span>Amount Paid</span>
              <span className="font-mono font-bold text-emerald-600">{formatMoney(invoice.amountPaid)}</span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">Balance Due</span>
              <span className={`font-mono text-sm font-black ${settled ? "text-emerald-600" : "text-red-600"}`}>
                {formatMoney(invoice.balanceDue)}
              </span>
            </div>
          </div>

          {/* Payment history */}
          {invoice.payments.length > 0 && (
            <div className="mt-4 rounded-xl border border-slate-200 p-4">
              <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Recorded Payments
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400">
                      <th className="pb-1.5 font-bold uppercase">Payment</th>
                      <th className="pb-1.5 font-bold uppercase">Date</th>
                      <th className="pb-1.5 font-bold uppercase">Method</th>
                      <th className="pb-1.5 text-right font-bold uppercase">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoice.payments.map((payment, index) => (
                      <tr key={payment.paymentNo || index}>
                        <td className="py-2 font-mono font-semibold text-slate-800">
                          {payment.paymentNo || `PAY-${index + 1}`}
                        </td>
                        <td className="py-2 text-slate-600">{formatDate(payment.date)}</td>
                        <td className="py-2 text-slate-700">{payment.method || "Payment"}</td>
                        <td className="py-2 text-right font-mono font-bold text-emerald-600">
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
          <div className="mt-5 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
            <p className="font-bold uppercase tracking-wider text-slate-700">Payment Terms &amp; Guarantee</p>
            <p className="mt-1 leading-relaxed">
              This invoice serves as the official receipt for certified property maintenance work completed under
              ServicePro Quality Assurance. All workmanship is covered by our 30-Day Service Guarantee.
            </p>
          </div>
        </section>
      </article>
    </div>
  );
}

function InvoiceDetails() {
  const { id } = useParams();

  const [invoice, setInvoice] = useState(null);
  const [company, setCompany] = useState(DEFAULT_COMPANY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  const pdfRef = useRef(null);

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

  // Company details from the admin contact data. If it fails, the default details stay.
  useEffect(() => {
    let alive = true;

    getCompany()
      .then((data) => {
        if (alive && data) setCompany({ ...DEFAULT_COMPANY, ...data });
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, []);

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

  // Save the invoice as an A4 PDF (works on phones too, no print dialog needed).
  const handleDownload = async () => {
    const paper = pdfRef.current?.querySelector("[data-paper]");
    if (!paper) return;

    try {
      setDownloading(true);
      setDownloadError("");

      const [{ toPng }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);

      const image = await toPng(paper, { pixelRatio: 2, backgroundColor: "#ffffff", cacheBust: true });

      const pdf = new jsPDF({ unit: "mm", format: "a4" });
      const ratio = paper.offsetHeight / paper.offsetWidth;

      // Fit inside the A4 margins (10 mm) on ONE page.
      let width = 190;
      let height = width * ratio;

      if (height > 277) {
        height = 277;
        width = height / ratio;
      }

      pdf.addImage(image, "PNG", (210 - width) / 2, 10, width, height);
      pdf.save(`${invoice.invoiceNumber || "invoice"}.pdf`);
    } catch (err) {
      console.error("Failed to create the PDF:", err);
      setDownloadError("Could not create the PDF. Please try again.");
    } finally {
      setDownloading(false);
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

            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-elevated disabled:opacity-60"
            >
              <LuDownload size={16} />
              {downloading ? "Preparing..." : "Download PDF"}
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
        {downloadError && <p className="mt-3 text-sm text-red-400">{downloadError}</p>}

        {/* White invoice sheet (what you see and what prints) */}
        <div className="mt-5">
          <InvoiceSheet invoice={invoice} company={company} printable />
        </div>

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

      {/* Hidden A4-width copy used only to make the PDF (never visible, never printed) */}
      <div
        ref={pdfRef}
        aria-hidden="true"
        className="pdf-clone pointer-events-none fixed top-0"
        style={{ left: -10000, width: PAPER_WIDTH }}
      >
        <InvoiceSheet invoice={invoice} company={company} flat />
      </div>
    </main>
  );
}

export default InvoiceDetails;
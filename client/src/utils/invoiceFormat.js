// client/src/utils/invoiceFormat.js
// WHY: Money / date wording and the payment-status colours, shared by the Invoices list and the invoice page.

export const formatMoney = (value) => `LKR ${Number(value || 0).toLocaleString("en-LK")}`;

export const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-LK", { dateStyle: "medium" });
};

// "paid" | "pending" (unpaid or partly paid). Used by the list tabs.
export const groupOf = (invoice) => (invoice.paymentStatus === "paid" ? "paid" : "pending");

// Badge text + colours + accent colour for one invoice.
export const statusStyle = (invoice) => {
  if (invoice.paymentStatus === "paid") {
    return { text: "Paid", badge: "bg-teal/15 text-teal", accent: "bg-teal" };
  }

  if (invoice.paymentStatus.includes("partial") || invoice.paymentStatus.includes("part")) {
    return { text: "Partly paid", badge: "bg-primary/15 text-primary", accent: "bg-primary" };
  }

  return { text: "Payment pending", badge: "bg-amber-500/15 text-amber-400", accent: "bg-amber-500" };
};
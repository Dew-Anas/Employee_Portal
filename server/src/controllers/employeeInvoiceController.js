// server/src/controllers/employeeInvoiceController.js
// WHY: The employee can READ the invoices the admin issued for the employee's OWN jobs, and press "Accept invoice".
//      Nothing in the admin's `invoices` / `payments` collections is created or changed here.
// ROUTES: GET /api/invoices, GET /api/invoices/:id, POST /api/invoices/:id/acknowledge
//         (routes/employeeInvoiceRoutes.js; protect + employeeOnly)
// OWNERSHIP: invoice.booking -> Booking.employee must be the logged-in employee.
// FIELD NAMES: Dev_B's invoices use invoiceNo / total / tax / status; older ones use invoiceNumber / totalAmount /
//      taxAmount / paymentStatus. Both are read. Paid amount = sum of `payments` (like Dev_A's invoice page).
// CUSTOMER: invoice.customer, else booking.customer, else booking -> quotation -> request.customer.
// OWN COLLECTION: invoiceacknowledgments (models/InvoiceAcknowledgment.js).

const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Invoice = require("../models/Invoice");
const Payment = require("../models/Payment");
const InvoiceAcknowledgment = require("../models/InvoiceAcknowledgment");
// Loaded so populate() can find them.
require("../models/Quotation");
require("../models/ServiceRequest");
require("../models/Service");
require("../models/User");

const PERSON = "firstName lastName email phone";

const invoicePopulate = [
  { path: "customer", select: PERSON, strictPopulate: false },
  { path: "service", select: "name", strictPopulate: false },
];

const bookingPopulate = [
  { path: "customer", select: PERSON, strictPopulate: false },
  { path: "service", select: "name", strictPopulate: false },
  {
    path: "quotation",
    select: "quoteId",
    strictPopulate: false,
    populate: {
      path: "request",
      select: "customer service address",
      strictPopulate: false,
      populate: [
        { path: "customer", select: PERSON, strictPopulate: false },
        { path: "service", select: "name", strictPopulate: false },
      ],
    },
  },
];

const toNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

// First value that is a real number (so 0 is kept, undefined / null are skipped).
const firstNumber = (...values) => {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "" && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }
  return 0;
};

const round2 = (value) => Math.round(value * 100) / 100;

// "paid" | "partially_paid" | "unpaid" from either `status` (Dev_B) or `paymentStatus` (older).
const statusOf = (invoice) => {
  const key = String(invoice.status || invoice.paymentStatus || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

  if (key === "paid") return "paid";
  if (key === "partiallypaid") return "partially_paid";
  return "unpaid";
};

const toInvoiceDTO = (invoice, booking, payments = [], acknowledgment = null) => {
  const request = booking?.quotation?.request;

  const person = invoice.customer?.firstName
    ? invoice.customer
    : booking?.customer?.firstName
    ? booking.customer
    : request?.customer;

  const customerName = person
    ? `${person.firstName || ""} ${person.lastName || ""}`.trim() || "Customer"
    : "Customer";

  const items = (invoice.items || []).map((item) => {
    const qty = toNumber(item.qty ?? item.quantity, 1);
    const unitPrice =
      item.unitPrice !== undefined || item.price !== undefined
        ? toNumber(item.unitPrice ?? item.price)
        : qty > 0
        ? toNumber(item.amount) / qty
        : toNumber(item.amount);

    return {
      description: item.description || item.name || "Service charge",
      qty,
      unitPrice,
      total: round2(qty * unitPrice),
    };
  });

  const serviceName =
    invoice.service?.name ||
    booking?.service?.name ||
    request?.service?.name ||
    items[0]?.description ||
    "Service";

  const totalAmount = firstNumber(invoice.total, invoice.totalAmount, invoice.amount);
  const subtotal = firstNumber(invoice.subtotal, totalAmount);

  // Paid amount: sum of payments; else the whole total if the invoice is marked paid; else the stored value.
  let status = statusOf(invoice);
  const paymentsSum = round2(payments.reduce((sum, payment) => sum + toNumber(payment.amount), 0));

  let amountPaid;
  if (payments.length > 0) amountPaid = paymentsSum;
  else if (status === "paid") amountPaid = totalAmount;
  else amountPaid = toNumber(invoice.amountPaid);

  const balanceDue = Math.max(0, round2(totalAmount - amountPaid));

  if (payments.length > 0) {
    if (balanceDue === 0 && totalAmount > 0) status = "paid";
    else if (amountPaid > 0 && balanceDue > 0 && status === "unpaid") status = "partially_paid";
  }

  const lastPayment = payments[payments.length - 1];

  return {
    id: invoice._id.toString(),
    invoiceNumber: invoice.invoiceNo || invoice.invoiceNumber || "",
    bookingId: booking?.bookingId || "",
    bookingRef: booking?._id ? booking._id.toString() : "",
    quoteRef: booking?.quotation?.quoteId || "",
    serviceName,
    customerName,
    customerPhone: person?.phone || "",
    customerEmail: person?.email || "",
    address: booking?.address || request?.address || "",
    issueDate: invoice.issueDate || invoice.createdAt || null,
    dueDate: invoice.dueDate || null,
    items,
    subtotal,
    discount: toNumber(invoice.discount),
    taxAmount: firstNumber(invoice.tax, invoice.taxAmount),
    totalAmount,
    amountPaid,
    balanceDue,
    paymentStatus: status,
    paymentMethod: invoice.paymentMethod || lastPayment?.method || "",
    paidAt: invoice.paidAt || (status === "paid" ? lastPayment?.date || null : null),
    payments: payments.map((payment) => ({
      paymentNo: payment.paymentNo || "",
      date: payment.date || payment.createdAt || null,
      method: payment.method || "",
      referenceNo: payment.referenceNo || "",
      amount: toNumber(payment.amount),
    })),
    acknowledged: Boolean(acknowledgment),
    acknowledgedAt: acknowledgment?.acknowledgedAt || null,
  };
};

// Finds the invoice + checks it belongs to one of MY bookings. Returns null when missing or not mine
// (same answer for both, so nothing leaks).
const findMyInvoice = async (id, employeeId) => {
  const invoice = await Invoice.findById(id).populate(invoicePopulate).lean();
  if (!invoice) return null;

  const booking = await Booking.findOne({ _id: invoice.booking, employee: employeeId })
    .populate(bookingPopulate)
    .lean();
  if (!booking) return null;

  return { invoice, booking };
};

// GET /api/invoices
const getMyInvoices = async (req, res) => {
  try {
    // 1. My jobs
    const bookings = await Booking.find({ employee: req.user._id }).populate(bookingPopulate).lean();
    const bookingById = new Map(bookings.map((booking) => [booking._id.toString(), booking]));

    // 2. Invoices of those jobs (newest first)
    const invoices = await Invoice.find({ booking: { $in: bookings.map((booking) => booking._id) } })
      .populate(invoicePopulate)
      .sort({ createdAt: -1 })
      .lean();

    const invoiceIds = invoices.map((invoice) => invoice._id);

    // 3. Payments and my acknowledgments, one query each
    const payments = await Payment.find({ invoice: { $in: invoiceIds } })
      .sort({ date: 1, createdAt: 1 })
      .lean();

    const acknowledgments = await InvoiceAcknowledgment.find({
      employee: req.user._id,
      invoice: { $in: invoiceIds },
    }).lean();

    const paymentsByInvoice = new Map();
    payments.forEach((payment) => {
      const key = String(payment.invoice);
      if (!paymentsByInvoice.has(key)) paymentsByInvoice.set(key, []);
      paymentsByInvoice.get(key).push(payment);
    });

    const acknowledgmentByInvoice = new Map(
      acknowledgments.map((item) => [String(item.invoice), item])
    );

    const result = invoices.map((invoice) =>
      toInvoiceDTO(
        invoice,
        bookingById.get(String(invoice.booking)),
        paymentsByInvoice.get(String(invoice._id)) || [],
        acknowledgmentByInvoice.get(String(invoice._id)) || null
      )
    );

    return res.json({ success: true, invoices: result });
  } catch (error) {
    console.error("getMyInvoices error:", error.message);

    return res.status(500).json({ success: false, message: "Failed to load invoices" });
  }
};

// GET /api/invoices/:id
const getMyInvoiceById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid invoice id" });
    }

    const found = await findMyInvoice(id, req.user._id);

    if (!found) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    const payments = await Payment.find({ invoice: found.invoice._id })
      .sort({ date: 1, createdAt: 1 })
      .lean();

    const acknowledgment = await InvoiceAcknowledgment.findOne({
      invoice: found.invoice._id,
      employee: req.user._id,
    }).lean();

    return res.json({
      success: true,
      invoice: toInvoiceDTO(found.invoice, found.booking, payments, acknowledgment),
    });
  } catch (error) {
    console.error("getMyInvoiceById error:", error.message);

    return res.status(500).json({ success: false, message: "Failed to load invoice" });
  }
};

// POST /api/invoices/:id/acknowledge
// The employee confirms he has seen / accepted the invoice. Saved ONLY in our own collection; safe to press twice.
const acknowledgeInvoice = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid invoice id" });
    }

    const found = await findMyInvoice(id, req.user._id);

    if (!found) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    const acknowledgment = await InvoiceAcknowledgment.findOneAndUpdate(
      { invoice: found.invoice._id, employee: req.user._id },
      { $setOnInsert: { booking: found.booking._id, acknowledgedAt: new Date() } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();

    return res.json({
      success: true,
      acknowledged: true,
      acknowledgedAt: acknowledgment.acknowledgedAt,
    });
  } catch (error) {
    console.error("acknowledgeInvoice error:", error.message);

    return res.status(500).json({ success: false, message: "Failed to accept the invoice" });
  }
};

module.exports = { getMyInvoices, getMyInvoiceById, acknowledgeInvoice };
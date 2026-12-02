// server/src/utils/invoiceHelper.js
// WHY: Creates the invoice of a COMPLETED booking. Called by jobStatusController.completeJob after the job is Completed.
// RULES (same as Dev_A's admin createInvoiceForBooking):
//   - one invoice per booking: if it already exists it is returned and nothing new is created (no double invoice)
//   - only a Completed booking gets an invoice (otherwise returns null)
//   - items come from the quotation items, else one line = quotation amount (or service base price)
//   - total = quotation.amount if it is > 0, else subtotal - discount + tax; due date = 14 days
//   - invoice number = getNextId("INV", "INV")
// TEMP-DB: Copy of createInvoiceForBooking from Dev_A's server/utils/invoiceHelper.js.
// REAL: Delete this file when Dev_A's helper is merged (same file name, same exported function name).
// DIFFERENCES from Dev_A (needed for the Dev_B quotation flow): booking is read with .lean() so every saved field is
//   visible; the service name also comes from quotation -> request -> service; the fallback price also tries
//   service.basePrice.

const Invoice = require("../models/Invoice");
const Booking = require("../models/Booking");
const getNextId = require("./getNextId");
// Loaded so populate() can find them.
require("../models/Quotation");
require("../models/ServiceRequest");
require("../models/Service");

const isCompletedStatus = (status) => {
  if (!status) return false;

  const normalized = String(status).toLowerCase().replace(/[\s_-]+/g, "");
  return normalized === "completed";
};

const createInvoiceForBooking = async (bookingId) => {
  const existing = await Invoice.findOne({ booking: bookingId });

  if (existing) {
    return existing;
  }

  const booking = await Booking.findById(bookingId)
    .populate({ path: "service", strictPopulate: false })
    .populate({
      path: "quotation",
      strictPopulate: false,
      populate: {
        path: "request",
        select: "service",
        strictPopulate: false,
        populate: { path: "service", select: "name basePrice", strictPopulate: false },
      },
    })
    .lean();

  if (!booking) {
    return null;
  }

  // Invoice only after the service is completed.
  if (!isCompletedStatus(booking.status)) {
    return null;
  }

  const quote = booking.quotation;
  const serviceName = booking.service?.name || quote?.request?.service?.name || "Service charge";

  let items = [];

  if (Array.isArray(quote?.items) && quote.items.length > 0) {
    items = quote.items.map((item) => ({
      description: item.description || serviceName,
      qty: Number(item.qty || 1),
      unitPrice: Number(item.unitPrice || 0),
    }));
  } else {
    const fallbackPrice = Number(
      quote?.amount || booking.service?.basePrice || booking.service?.price || 0
    );

    items = [{ description: serviceName, qty: 1, unitPrice: fallbackPrice }];
  }

  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.qty || 1) * Number(item.unitPrice || 0),
    0
  );

  const discountPercent = Number(quote?.discountPercent || 0);
  const discount = Number(((subtotal * discountPercent) / 100).toFixed(2));
  const afterDiscount = Math.max(0, subtotal - discount);
  const taxPercent = Number(quote?.taxPercent || 0);
  const tax = Number(((afterDiscount * taxPercent) / 100).toFixed(2));

  const total =
    quote?.amount !== undefined && quote?.amount > 0
      ? Number(quote.amount)
      : Number((afterDiscount + tax).toFixed(2));

  const invoiceNo = await getNextId("INV", "INV");
  const dueDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

  return Invoice.create({
    invoiceNo,
    booking: booking._id,
    items,
    subtotal,
    discount,
    tax,
    total,
    dueDate,
    status: "Unpaid",
  });
};

module.exports = {
  createInvoiceForBooking,
  isCompletedStatus,
};
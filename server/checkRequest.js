// One-off, READ ONLY (changes nothing). Run from the server folder: node checkRequest.js BKG-2026-0026
// WHY: shows the chain booking -> quotation -> service request, so we can see why the customer photos / description do not reach the employee.
// Delete this file after use. Never `git add` it.

require("dotenv").config();
const mongoose = require("mongoose");

const bookingCode = process.argv[2] || "BKG-2026-0026";

const show = (label, doc) => {
  console.log(`\n--- ${label} ---`);
  if (!doc) return console.log("NOT FOUND");
  console.log("fields:", Object.keys(doc).join(", "));
};

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  const names = (await db.listCollections().toArray()).map((c) => c.name);
  console.log("collections:", names.join(", "));

  const booking = await db.collection("bookings").findOne({ bookingId: bookingCode });
  show("booking", booking);
  if (!booking) return process.exit(0);
  console.log("booking.quotation =", String(booking.quotation));

  const quotation = booking.quotation
    ? await db.collection("quotations").findOne({ _id: booking.quotation })
    : null;
  show("quotation", quotation);

  if (quotation) {
    console.log("quotation.request =", String(quotation.request));
    console.log("quotation.amount =", quotation.amount);
  }

  const requestId = quotation?.request;
  let request = null;
  let where = "";

  if (requestId) {
    for (const name of names.filter((n) => /request/i.test(n))) {
      request = await db.collection(name).findOne({ _id: requestId });
      if (request) {
        where = name;
        break;
      }
    }
  }

  show(`request (collection: ${where || "none"})`, request);

  if (request) {
    console.log("description =", JSON.stringify(request.description || ""));
    console.log("images =", JSON.stringify(request.images));
    console.log("photos =", JSON.stringify(request.photos));
    console.log("attachments =", JSON.stringify(request.attachments));
  }

  process.exit(0);
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
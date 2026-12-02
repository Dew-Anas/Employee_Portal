// server/src/models/ChecklistItem.js
// WHY: One task the employee ticks off for one job. It is OUR collection `checklistitems`.
// ADMIN READS THIS: Dev_B's progressService shows these rows (title, essential, status) in the admin "Service progress" drawer.
// STATUS: "Pending" | "Completed". Admin shows a tick only when status is exactly "Completed".

const mongoose = require("mongoose");

const checklistItemSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
    },

    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    essential: {
      type: Boolean,
      required: true,
      default: false,
    },

    order: {
      type: Number,
      required: true,
    },

    status: {
      type: String,
      enum: ["Pending", "Completed"],
      default: "Pending",
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: "checklistitems",
    timestamps: true,
  }
);

// One row per task per job per employee (stops duplicates if the page loads twice at once).
checklistItemSchema.index({ booking: 1, employee: 1, order: 1 }, { unique: true });

module.exports = mongoose.model("ChecklistItem", checklistItemSchema);
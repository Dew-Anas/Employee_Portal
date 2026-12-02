// server/src/controllers/checklistController.js
// WHY: The admin's work instructions (booking.tasks) become tick-boxes for the employee. Admin sees the ticks.
// ROUTES: GET /api/checklists/:bookingId and PUT /api/checklists/item/:itemId (routes/checklistRoutes.js; protect + employeeOnly)
// HOW: first time the accepted employee opens the job, one checklistitems row per booking.task is created (read from the booking, never changed there).
// RULES: rows are created only after the employee ACCEPTED the job; ticking is allowed only while the job is In Progress.
// ADMIN: Dev_B's progressService reads checklistitems (booking, title, essential, order, status, completedAt).

const mongoose = require("mongoose");

const ChecklistItem = require("../models/ChecklistItem");
const Booking = require("../models/Booking");
const AssignmentResponse = require("../models/AssignmentResponse");
const logAudit = require("../utils/logAudit");
const { canonicalStatus } = require("../utils/bookingStatus");

// Create this employee's checklist rows from the booking's tasks (only if allowed and none exist yet).
const createFromBookingTasks = async (bookingId, employeeId) => {
  // Only the assigned employee's own booking.
  const booking = await Booking.findOne({ _id: bookingId, employee: employeeId })
    .select("tasks status")
    .lean();

  if (!booking || !Array.isArray(booking.tasks) || booking.tasks.length === 0) return;

  // Rows are made only after Accept (or when the job is already running / done).
  const answer = await AssignmentResponse.findOne({ booking: bookingId, employee: employeeId }).lean();
  const status = canonicalStatus(booking.status);
  const allowed = answer?.response === "Accepted" || status === "In Progress" || status === "Completed";

  if (!allowed) return;

  const operations = booking.tasks
    .filter((task) => task && task.title)
    .map((task, index) => ({
      updateOne: {
        filter: { booking: bookingId, employee: employeeId, order: index },
        update: {
          $setOnInsert: {
            title: String(task.title).trim(),
            essential: !!task.essential,
            status: "Pending",
            completedAt: null,
          },
        },
        upsert: true,
      },
    }));

  if (operations.length === 0) return;

  try {
    await ChecklistItem.bulkWrite(operations, { ordered: false });
  } catch (err) {
    // 11000 = another request created the same rows a moment ago. That is fine.
    if (err.code !== 11000 && !String(err.message).includes("E11000")) throw err;
  }
};

// GET /api/checklists/:bookingId
const getChecklist = async (req, res) => {
  try {
    const { bookingId } = req.params;

    if (!mongoose.isValidObjectId(bookingId)) {
      return res.status(400).json({ success: false, message: "Invalid booking id" });
    }

    const find = () =>
      ChecklistItem.find({ booking: bookingId, employee: req.user._id }).sort({ order: 1 });

    let checklist = await find();

    if (checklist.length === 0) {
      await createFromBookingTasks(bookingId, req.user._id);
      checklist = await find();
    }

    return res.json({ success: true, checklist });
  } catch (err) {
    console.error("getChecklist error:", err.message);

    return res.status(500).json({ success: false, message: "Failed to load checklist" });
  }
};

// PUT /api/checklists/item/:itemId   body: { status: "Pending" | "Completed" }
const updateChecklistItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(itemId)) {
      return res.status(400).json({ success: false, message: "Invalid checklist item id" });
    }

    if (!["Pending", "Completed"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid checklist status" });
    }

    // Only this employee's own item.
    const existingItem = await ChecklistItem.findOne({ _id: itemId, employee: req.user._id });

    if (!existingItem) {
      return res.status(404).json({ success: false, message: "Checklist item not found" });
    }

    // Ticking is allowed only while the work is running.
    const booking = await Booking.findById(existingItem.booking).select("status").lean();
    const jobStatus = canonicalStatus(booking?.status);

    if (jobStatus !== "In Progress") {
      return res.status(409).json({
        success: false,
        message:
          jobStatus === "Completed"
            ? "This job is already completed."
            : "Start the work before ticking tasks.",
      });
    }

    if (existingItem.status === status) {
      return res.json({
        success: true,
        message: "Checklist already up to date",
        checklistItem: existingItem,
      });
    }

    const oldStatus = existingItem.status;

    existingItem.status = status;
    existingItem.completedAt = status === "Completed" ? new Date() : null;

    const updatedItem = await existingItem.save();

    await logAudit({
      user: req.user._id,
      module: "Checklist",
      recordId: updatedItem._id,
      action: status === "Completed" ? "Completed" : "Reopened",
      oldValue: oldStatus,
      newValue: status,
    });

    return res.json({
      success: true,
      message: "Checklist updated successfully",
      checklistItem: updatedItem,
    });
  } catch (err) {
    console.error("updateChecklistItem error:", err.message);

    return res.status(500).json({ success: false, message: "Failed to update checklist" });
  }
};

module.exports = { getChecklist, updateChecklistItem };
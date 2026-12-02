/*
WHY: Start and Complete a job = change Booking.status
(Assigned -> In Progress -> Completed).

ROUTES:
PUT /api/employee/jobs/:id/start
PUT /api/employee/jobs/:id/complete

START RULES:
- Job belongs to employee
- Job status is Assigned
- Job must be accepted first
- Employee must be clocked in
- No other job In Progress
- Before photo uploaded

COMPLETE RULES:
- Job belongs to employee
- Job status is In Progress
- Completion Gate passes (3 photos + a note)

INVOICE (lead, 1 Dec): after the job is Completed, createInvoiceForBooking (utils/invoiceHelper.js) makes the invoice
for the booking. It runs once (an existing invoice is reused, so no double invoice). If the invoice step fails, the job
STAYS Completed: the error is only logged and the response says invoiceCreated: false.
TODO(confirm): lead to confirm that an invoice failure must not undo the completion.

STATUS STYLE: status is READ in any style ("assigned", "Assigned", "in_progress"...)
and WRITTEN in the same style as the booking already has (utils/bookingStatus.js writeStatus),
because the customer screens only understand "in_progress" / "completed" (Dev_A).
TIMES: Start sets serviceStartedAt. Complete sets serviceCompletedAt and completedAt
(fields of the shared bookings collection). Also recorded in auditlogs (logAudit).
TODO(confirm): lead to confirm the final status values and these time fields.

TODO(confirm):
In Progress photo = 50% (lead).
2-Pending limit is enforced by admin assign API (Dev 2),
not here.
*/

const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Attendance = require("../models/Attendance");
const JobPhoto = require("../models/JobPhoto");
const logAudit = require("../utils/logAudit");
const AssignmentResponse = require("../models/AssignmentResponse");
const { checkCompletion } = require("./completionController");
const { canonicalStatus, statusIn, writeStatus } = require("../utils/bookingStatus");
const { createInvoiceForBooking } = require("../utils/invoiceHelper");

// PUT /api/employee/jobs/:id/start
const startJob = async (req, res) => {
  try {
    const { id } = req.params;
    const employeeId = req.user._id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job id",
      });
    }

    // The job must be mine.
    const booking = await Booking.findOne({
      _id: id,
      employee: employeeId,
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    if (canonicalStatus(booking.status) !== "Assigned") {
      return res.status(400).json({
        success: false,
        message: "Only an assigned job can be started",
      });
    }

    // Rule: the job must be accepted first.
    const accepted = await AssignmentResponse.findOne({
      booking: booking._id,
      employee: employeeId,
      response: "Accepted",
    }).select("_id");

    if (!accepted) {
      return res.status(400).json({
        success: false,
        message: "Accept this job before starting",
      });
    }

    // Rule: must be clocked in (an open attendance session has no clockOut).
    const openSession = await Attendance.findOne({
      employee: employeeId,
      clockOut: null,
    });

    if (!openSession) {
      return res.status(400).json({
        success: false,
        message: "Please clock in before starting work",
      });
    }

    // Rule: only one In Progress job at a time.
    const activeJob = await Booking.findOne({
      employee: employeeId,
      status: { $in: statusIn("In Progress") },
    });

    if (activeJob) {
      return res.status(400).json({
        success: false,
        message: "Finish your current job before starting another",
      });
    }

    // Rule: Before photo is mandatory to start.
    const beforePhoto = await JobPhoto.findOne({
      booking: booking._id,
      employee: employeeId,
      stage: "Before",
    }).select("_id");

    if (!beforePhoto) {
      return res.status(400).json({
        success: false,
        message: "Upload a Before photo to start work",
      });
    }

    // Change status only if it is still Assigned (prevents a double start).
    const updated = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        employee: employeeId,
        status: { $in: statusIn("Assigned") },
      },
      {
        status: writeStatus("In Progress", booking.status),
        serviceStartedAt: new Date(),
      },
      {
        new: true,
      }
    );

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: "Job status changed. Please refresh.",
      });
    }

    await logAudit({
      user: employeeId,
      module: "Completion",
      recordId: updated._id,
      action: "Started",
      oldValue: "Assigned",
      newValue: "In Progress",
    });

    return res.json({
      success: true,
      message: "Work started",
      status: canonicalStatus(updated.status),
    });
  } catch (error) {
    console.error("startJob error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to start work",
    });
  }
};

// PUT /api/employee/jobs/:id/complete
const completeJob = async (req, res) => {
  try {
    const { id } = req.params;
    const employeeId = req.user._id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job id",
      });
    }

    const booking = await Booking.findOne({
      _id: id,
      employee: employeeId,
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    if (canonicalStatus(booking.status) !== "In Progress") {
      return res.status(400).json({
        success: false,
        message: "Only a job in progress can be completed",
      });
    }

    // Completion Gate: the backend decides, never the UI.
    const missing = await checkCompletion(booking._id, employeeId);

    if (missing.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Completion requirements are not met",
        missing,
      });
    }

    const now = new Date();

    const updated = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        employee: employeeId,
        status: { $in: statusIn("In Progress") },
      },
      {
        status: writeStatus("Completed", booking.status),
        serviceCompletedAt: now,
        completedAt: now,
      },
      {
        new: true,
      }
    );

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: "Job status changed. Please refresh.",
      });
    }

    await logAudit({
      user: employeeId,
      module: "Completion",
      recordId: updated._id,
      action: "Completed",
      oldValue: "In Progress",
      newValue: "Completed",
    });

    // The job is Completed now. Make its invoice (once). A failure here must NOT undo the completion.
    let invoiceCreated = false;

    try {
      const invoice = await createInvoiceForBooking(updated._id);
      invoiceCreated = Boolean(invoice);

      if (!invoice) {
        console.warn("completeJob: no invoice was created for booking", updated._id.toString());
      }
    } catch (invoiceError) {
      console.error("completeJob: invoice creation failed:", invoiceError.message);
    }

    return res.json({
      success: true,
      message: "Work completed",
      status: canonicalStatus(updated.status),
      invoiceCreated,
    });
  } catch (error) {
    console.error("completeJob error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to complete work",
    });
  }
};

module.exports = {
  startJob,
  completeJob,
};
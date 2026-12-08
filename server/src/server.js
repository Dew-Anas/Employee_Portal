// server/src/server.js
// WHY: Starts the Express API and mounts every route group of the employee portal.
// INVOICES: /api/invoices is read-only (employee views the invoices the admin issued for his own jobs).
// REVIEWS: /api/reviews is read-only (employee views the customer reviews the admin approved).
// COMPANY: /api/company is read-only (company details printed on the invoice, from the admin contact data).

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const skillRoutes = require("./routes/skillRoutes");
const registrationRoutes = require("./routes/registrationRoutes");

const Attendance = require("./models/Attendance");

const attendanceRoutes = require("./routes/attendanceRoutes"); 

const jobPhotoRoutes = require("./routes/jobPhotoRoutes");

const checklistRoutes = require("./routes/checklistRoutes");

// Import employee job notes routes.
const jobNoteRoutes = require("./routes/jobNoteRoutes");

//import completion routes
const completionRoutes = require("./routes/completionRoutes");

const employeeJobRoutes = require("./routes/employeeJobRoutes");

// Read-only invoices of the logged-in employee
const employeeInvoiceRoutes = require("./routes/employeeInvoiceRoutes");

// Approved customer reviews of the logged-in employee (read only)
const employeeReviewRoutes = require("./routes/employeeReviewRoutes");

// Company details (from the admin contact data) for the invoice paper
const companyRoutes = require("./routes/companyRoutes");

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Health Check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "ServicePro API is running",
  });
});



// Authentication Routes
app.use("/api/auth", authRoutes);

//categoryRoutes
app.use("/api/categories",categoryRoutes);

// Skills for the Register page (names come from the admin's services)
app.use("/api/skills", skillRoutes);

//registration
app.use("/api/registrations", registrationRoutes);

//Attendance clock in
app.use("/api/attendance", attendanceRoutes); 



// Job Photo Upload
app.use("/api/photos", jobPhotoRoutes);


// Checklist routes for employee tasks.
app.use("/api/checklists", checklistRoutes);

// Mount employee job notes API.
app.use("/api/notes", jobNoteRoutes);

//completion routs
app.use("/api/completion", completionRoutes);

app.use("/api/employee", employeeJobRoutes);

// Invoices (read only): GET /api/invoices and GET /api/invoices/:id
app.use("/api/invoices", employeeInvoiceRoutes);

// Ratings (read only): GET /api/reviews
app.use("/api/reviews", employeeReviewRoutes);

// Company details (read only): GET /api/company
app.use("/api/company", companyRoutes);

// Server Port
const PORT = process.env.PORT || 5000;

// Connect Database and Start Server
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`ServicePro server running on port ${PORT}`);
  });
});
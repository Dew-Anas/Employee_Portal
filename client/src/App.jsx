// client/src/App.jsx
// WHY: All routes of the employee portal. Public: /login, /register. Everything else is inside ProtectedRoute + EmployeeLayout.
// INVOICES: /invoices (list) and /invoices/:id (one invoice) are READ ONLY pages.

import { BrowserRouter, Routes, Route, Outlet } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";

import Dashboard from "./pages/Dashboard/Dashboard";
import EmployeeNavigation from "./components/layout/EmployeeNavigation";
import TopBar from "./components/layout/TopBar";
import Assignments from "./pages/Jobs/Assignments";
import JobDetails from "./pages/Jobs/JobDetails";
import Login from "./pages/Auth/Login";
import ProtectedRoute from "./components/common/ProtectedRoute";
import Profile from "./pages/Profile/Profile";
import Register from "./pages/Auth/Register";
import Attendance from "./pages/Attendance/Attendance";
import Invoices from "./pages/Invoices/Invoices";
import InvoiceDetails from "./pages/Invoices/InvoiceDetails";

// Common layout for authenticated employees: top bar (theme, bell, profile) + page + navigation
function EmployeeLayout() {
  return (
    <>
      <div className="min-h-screen pb-24 lg:pb-0 lg:pl-64">
        <TopBar />
        <Outlet />
      </div>

      <EmployeeNavigation />
    </>
  );
}

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected employee routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<EmployeeLayout />}>
              <Route path="/" element={<Dashboard />} />

              <Route path="/assignments" element={<Assignments />} />
              <Route path="/assignments/:id" element={<JobDetails />} />

              <Route path="/attendance" element={<Attendance />} />

              <Route path="/invoices" element={<Invoices />} />
              <Route path="/invoices/:id" element={<InvoiceDetails />} />

              <Route path="/profile" element={<Profile />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
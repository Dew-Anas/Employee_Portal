// client/src/services/checklistService.js
// WHY: Load the job's tasks and tick / untick one. The shared Axios instance adds the employee's token.

import api from "./api";

// GET /api/checklists/:bookingId  ->  { success, checklist: [...] }
export const getChecklist = async (bookingId) => {
  const res = await api.get(`/checklists/${bookingId}`);
  return res.data;
};

// PUT /api/checklists/item/:itemId  body { status: "Pending" | "Completed" }  ->  { success, checklistItem }
export const updateChecklistItem = async (itemId, status) => {
  const res = await api.put(`/checklists/item/${itemId}`, { status });
  return res.data;
};
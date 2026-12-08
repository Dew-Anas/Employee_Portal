// client/src/services/companyService.js
// WHY: Company details (name, address, phone, email) printed on the invoice. Read only.
// API: GET /api/company -> { company } (company is null when the admin data is not found)

import api from "./api";

export const getCompany = async () => {
  const response = await api.get("/company");
  return response.data.company || null;
};
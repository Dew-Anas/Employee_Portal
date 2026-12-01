// client/src/services/invoiceService.js
// WHY: Calls for the employee's invoices. The admin creates invoices; the employee views them and can press "Accept invoice".
// APIs: GET /api/invoices, GET /api/invoices/:id, POST /api/invoices/:id/acknowledge

import api from "./api";

export const getMyInvoices = async () => {
  const response = await api.get("/invoices");
  return response.data.invoices || [];
};

export const getMyInvoiceById = async (id) => {
  const response = await api.get(`/invoices/${id}`);
  return response.data.invoice;
};

// Returns { acknowledged: true, acknowledgedAt }
export const acknowledgeInvoice = async (id) => {
  const response = await api.post(`/invoices/${id}/acknowledge`);
  return response.data;
};
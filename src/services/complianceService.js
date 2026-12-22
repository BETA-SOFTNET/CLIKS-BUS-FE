import { apiClient } from '../api/client';

/**
 * Compliance Service
 * 
 * Masters India GST Compliance integration:
 * 1. GSTIN Search & Verification (Taxpayer details, Trade Name, Legal Name, Address, Type)
 * 2. E-Invoicing IRN Generation (AckNo, AckDt, Irn, SignedQRCode)
 * 3. E-Way Bill Generation (ewayBillNo, validUpto, PDF URL)
 */
export const complianceService = {
  /**
   * Verify GSTIN and fetch official taxpayer details
   * @param {string} gstin 15-character alphanumeric GSTIN
   */
  verifyGstin: async (gstin, environment) => {
    if (!gstin || typeof gstin !== 'string' || gstin.trim().length !== 15) {
      throw new Error('Valid 15-character GSTIN is required.');
    }
    const cleanGstin = gstin.trim().toUpperCase();
    const res = await apiClient.get(`/compliance/verify-gstin/${cleanGstin}`, {
      params: environment ? { environment } : undefined
    });
    return res.data?.data || res.data || res;
  },

  /**
   * Generate IRN for an invoice
   * @param {Object} invoiceData Invoice payload
   */
  generateIRN: async (invoiceData) => {
    const res = await apiClient.post('/compliance/generate-einvoice', invoiceData);
    return res.data?.data || res.data || res;
  },

  /**
   * Generate Government E-Invoice (IRN)
   * @param {Object} invoiceData Invoice payload
   */
  generateEInvoice: async (invoiceData) => {
    const res = await apiClient.post('/compliance/generate-einvoice', invoiceData);
    return res.data?.data || res.data || res;
  },

  /**
   * Generate E-Way Bill for delivery shipment
   * @param {Object} shipmentData Shipment payload including vehicleNumber & distance
   */
  generateEWayBill: async (shipmentData) => {
    const res = await apiClient.post('/compliance/generate-ewaybill', shipmentData);
    return res.data?.data || res.data || res;
  },

  /**
   * Fetch generated E-Way Bills
   */
  getEWayBills: async () => {
    const res = await apiClient.get('/compliance/ewaybills');
    return res.data?.data || res.data?.results?.ewayBills || res.data || [];
  },

  /**
   * Fetch Delivery Challans & Shipments
   */
  getDeliveryChallans: async () => {
    const res = await apiClient.get('/compliance/challans');
    return res.data?.data || res.data?.deliveries || [];
  },

  /**
   * Create a new Delivery Challan & Dispatch Shipment
   * @param {Object} challanData
   */
  createDeliveryChallan: async (challanData) => {
    const res = await apiClient.post('/compliance/challans', challanData);
    return res.data?.data || res.data;
  },

  /**
   * Confirm Delivery Challan with OTP verification
   * @param {string|number} id Challan or delivery ID
   * @param {Object} verificationData { otp_code, ... }
   */
  confirmDeliveryChallan: async (id, verificationData) => {
    const res = await apiClient.post(`/compliance/challans/${id}/confirm`, verificationData);
    return res.data?.data || res.data;
  },

  /**
   * Fetch Delivery Drivers / Fleet Staff
   */
  getDrivers: async () => {
    const res = await apiClient.get('/compliance/drivers');
    return res.data?.data || res.data?.drivers || [];
  },

  /**
   * Add a new Delivery Driver
   * @param {Object} driverData { name, vehicle_number, mobile, vehicle_type, status }
   */
  addDriver: async (driverData) => {
    const res = await apiClient.post('/compliance/drivers', driverData);
    return res.data?.data || res.data;
  },

  /**
   * Update an existing Delivery Driver
   * @param {string|number} id
   * @param {Object} driverData
   */
  updateDriver: async (id, driverData) => {
    const res = await apiClient.put(`/compliance/drivers/${id}`, driverData);
    return res.data?.data || res.data;
  },

  /**
   * Delete a Delivery Driver
   * @param {string|number} id
   */
  deleteDriver: async (id) => {
    const res = await apiClient.delete(`/compliance/drivers/${id}`);
    return res.data;
  },

  /**
   * Phase 1: Fetch per-GSTIN e-Invoicing & e-Way Bill settings
   */
  getEinvoiceSettings: async (environment) => {
    const res = await apiClient.get('/compliance/settings', {
      params: environment ? { environment } : undefined
    });
    return res.data?.data || res.data || {};
  },

  /**
   * Phase 1: Save & Verify per-GSTIN e-Invoicing / e-Way Bill configuration
   */
  saveAndVerifyEinvoiceSettings: async (payload) => {
    const res = await apiClient.post('/compliance/settings/save-and-verify', payload);
    return res.data?.data || res.data;
  },

  /**
   * Phase 1: Delete a GSTIN compliance configuration
   */
  deleteEinvoiceSetting: async (gstin, environment) => {
    const res = await apiClient.delete(`/compliance/settings/${encodeURIComponent(gstin)}`, {
      params: environment ? { environment } : undefined
    });
    return res.data;
  },

  /**
   * Phases 3 & 4: Generate IRN with DB-backed idempotency (Sandbox/Mock only)
   */
  generateIrnIdempotent: async (docPayload) => {
    const res = await apiClient.post('/compliance/irn/generate', docPayload);
    return res.data?.data || res.data;
  },

  /**
   * Phase 4: Resolve a timed-out PENDING IRN transaction via Get IRN by Doc Details
   */
  resolvePendingIrn: async (transactionId) => {
    const res = await apiClient.post('/compliance/irn/resolve-pending', { transaction_id: transactionId });
    return res.data?.data || res.data;
  },

  /**
   * Phase 5: Cancel IRN (whole document within 24h, after cancelling linked EWB)
   */
  cancelIrn: async (transactionId, { cancel_reason = '1', cancel_remarks = 'Wrong entry' } = {}) => {
    const res = await apiClient.post(`/compliance/irn/${transactionId}/cancel`, {
      cancel_reason,
      cancel_remarks
    });
    return res.data?.data || res.data;
  },

  /**
   * Phase 6: Generate e-Way Bill by IRN
   */
  generateEwbByIrn: async (payload) => {
    const res = await apiClient.post('/compliance/ewb/generate-by-irn', payload);
    return res.data?.data || res.data;
  },

  /**
   * Phase 6: Update Part-B (Vehicle Number) of e-Way Bill
   */
  updateEwayBillPartB: async (ewayBillNo, payload) => {
    const res = await apiClient.post(`/compliance/ewb/${encodeURIComponent(ewayBillNo)}/update-part-b`, payload);
    return res.data?.data || res.data;
  },

  /**
   * Phase 6: Cancel e-Way Bill
   */
  cancelEwayBill: async (ewayBillNo, payload = {}) => {
    const res = await apiClient.post(`/compliance/ewb/${encodeURIComponent(ewayBillNo)}/cancel`, payload);
    return res.data?.data || res.data;
  },

  /**
   * Phase 7: Standalone e-Way Bill, Extended EWB, Read, Utility & Bulk APIs
   */
  generateStandaloneEwb: async (payload) => {
    const res = await apiClient.post('/compliance/ewb/generate-standalone', payload);
    return res.data?.data || res.data;
  },
  extendEwbValidity: async (ewayBillNo, payload) => {
    const res = await apiClient.post(`/compliance/ewb/${encodeURIComponent(ewayBillNo)}/extend`, payload);
    return res.data?.data || res.data;
  },
  updateTransporterId: async (ewayBillNo, payload) => {
    const res = await apiClient.post(`/compliance/ewb/${encodeURIComponent(ewayBillNo)}/update-transporter`, payload);
    return res.data?.data || res.data;
  },
  rejectEwayBill: async (payload) => {
    const res = await apiClient.post('/compliance/ewb/reject', payload);
    return res.data?.data || res.data;
  },
  queryEwayBillData: async (action, params = {}) => {
    const res = await apiClient.get('/compliance/ewb/query', { params: { action, ...params } });
    return res.data?.data || res.data;
  },
  getDistance: async (fromPincode, toPincode) => {
    const res = await apiClient.get('/compliance/distance', { params: { fromPincode, toPincode } });
    return res.data?.data || res.data;
  },
  getReturnStatus: async (userGstin, gstinList) => {
    const res = await apiClient.post('/compliance/return-status', { user_gstin: userGstin, gstin_list: gstinList });
    return res.data?.data || res.data;
  },
  syncGstin: async (gstin, userGstin) => {
    const res = await apiClient.get(`/compliance/gstin/sync/${encodeURIComponent(gstin)}`, { params: { user_gstin: userGstin || gstin } });
    return res.data?.data || res.data;
  },
  getIrnByIrn: async (irn, gstin) => {
    const res = await apiClient.get(`/compliance/irn/by-irn/${encodeURIComponent(irn)}`, { params: { gstin } });
    return res.data?.data || res.data;
  }
};

export default complianceService;


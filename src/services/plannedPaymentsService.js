import { apiClient } from '../api/client';

const getBnxToken = () => {
    try {
        return localStorage.getItem('bnx_auth_token') || undefined;
    } catch {
        return undefined;
    }
};

export const plannedPaymentsService = {
    getPayments: async (params) => await apiClient.get('/planned-payments', { params }).then(res => res.data.data || res.data),
    getPayment: async (id) => await apiClient.get(`/planned-payments/${id}`).then(res => res.data.data || res.data),
    createPayment: async (data) => await apiClient.post('/planned-payments', { ...data, bnxToken: data?.bnxToken || getBnxToken() }).then(res => res.data.data || res.data),
    updatePayment: async (id, data) => await apiClient.patch(`/planned-payments/${id}`, data).then(res => res.data.data || res.data),
    markAsPaid: async (id) => await apiClient.patch(`/planned-payments/${id}/mark-paid`, { bnxToken: getBnxToken() }).then(res => res.data.data || res.data),
    sendMail: async (id, data = {}) => await apiClient.post(`/planned-payments/${id}/send-mail`, { ...data, bnxToken: data?.bnxToken || getBnxToken() }).then(res => res.data.data || res.data),
    deletePayment: async (id) => await apiClient.delete(`/planned-payments/${id}`).then(res => res.data.data || res.data)
};

export default plannedPaymentsService;

import { apiClient } from '../api/client';

export const productsService = {
    // CRUD Operations (QueryFunctionContext safe)
    getProducts: (params) => {
        const cleanParams = params && !params.queryKey ? params : undefined;
        return apiClient.get('/products', { params: cleanParams }).then(res => {
            const raw = res.data?.data ?? res.data;
            if (Array.isArray(raw)) return raw;
            if (raw?.products && Array.isArray(raw.products)) return raw.products;
            if (raw?.rows && Array.isArray(raw.rows)) return raw.rows;
            if (raw?.items && Array.isArray(raw.items)) return raw.items;
            if (raw?.data && Array.isArray(raw.data)) return raw.data;
            return [];
        }).catch(err => {
            console.error('[Products Service Error]', err);
            return [];
        });
    },

    getProductsPaginated: (params) => {
        const cleanParams = params && !params.queryKey ? { ...params, include_meta: '1' } : { include_meta: '1' };
        return apiClient.get('/products', { params: cleanParams }).then(res => {
            const raw = res.data?.data ?? res.data;
            if (Array.isArray(raw)) {
                return { products: raw, total: raw.length, page: Number(cleanParams.page) || 1, limit: Number(cleanParams.limit) || 500, totalPages: 1, hasMore: false };
            }
            const products = Array.isArray(raw?.products) ? raw.products : (Array.isArray(raw?.rows) ? raw.rows : (Array.isArray(raw?.items) ? raw.items : []));
            return {
                products,
                total: Number(raw?.total ?? products.length) || 0,
                page: Number(raw?.page ?? cleanParams.page) || 1,
                limit: Number(raw?.limit ?? cleanParams.limit) || 500,
                totalPages: Number(raw?.totalPages) || 1,
                hasMore: Boolean(raw?.hasMore)
            };
        }).catch(err => {
            console.error('[Products Service Error]', err);
            return { products: [], total: 0, page: 1, limit: 500, totalPages: 1, hasMore: false };
        });
    },

    createProduct: (data) => apiClient.post('/products', data).then(res => res.data.data || res.data),
    backfillBarcodes: () => apiClient.post('/products/backfill-barcodes').then(res => res.data.data || res.data),

    updateProduct: (id, data) => apiClient.put(`/products/${id}`, data).then(res => res.data.data || res.data),

    deleteProduct: (id) => apiClient.delete(`/products/${id}`).then(res => res.data.data || res.data),
    bulkDeleteProducts: (ids) => apiClient.post('/products/bulk-delete', { ids }).then(res => res.data.data || res.data),

    searchProducts: (query) => apiClient.get(`/products/search?q=${query}`).then(res => res.data.data || res.data),

    // Sub resource routes
    createImage: (id, data) => apiClient.post(`/products/${id}/images`, data).then(res => res.data.data || res.data),
    getImages: (id) => apiClient.get(`/products/${id}/images`).then(res => res.data.data || res.data),
    deleteImage: (id, imageId) => apiClient.delete(`/products/${id}/images/${imageId}`).then(res => res.data.data || res.data),

    createDocument: (id, data) => apiClient.post(`/products/${id}/documents`, data).then(res => res.data.data || res.data),
    getDocuments: (id) => apiClient.get(`/products/${id}/documents`).then(res => res.data.data || res.data),

    createBarcode: (id, data) => apiClient.post(`/products/${id}/barcodes`, data).then(res => res.data.data || res.data),
    getBarcode: (id) => apiClient.get(`/products/${id}/barcodes`).then(res => res.data.data || res.data),

    createSerialNumber: (id, data) => apiClient.post(`/products/${id}/serial-numbers`, data).then(res => res.data.data || res.data),
    getSerialNumber: (id) => apiClient.get(`/products/${id}/serial-numbers`).then(res => res.data.data || res.data),

    createBatch: (id, data) => apiClient.post(`/products/${id}/batches`, data).then(res => res.data.data || res.data),
    getBatches: (id) => apiClient.get(`/products/${id}/batches`).then(res => res.data.data || res.data),

    createPricing: (id, data) => apiClient.post(`/products/${id}/pricing`, data).then(res => res.data.data || res.data),
    getPricing: (id) => apiClient.get(`/products/${id}/pricing`).then(res => res.data.data || res.data),

    getStock: (id) => apiClient.get(`/products/${id}/stock`).then(res => res.data.data || res.data),
    getStockHistory: (id) => apiClient.get(`/products/${id}/stock-history`).then(res => res.data.data || res.data),

    getPurchases: (id) => apiClient.get(`/products/${id}/purchases`).then(res => res.data.data || res.data),
    getSales: (id) => apiClient.get(`/products/${id}/sales`).then(res => res.data.data || res.data),
    getReturns: (id) => apiClient.get(`/products/${id}/returns`).then(res => res.data.data || res.data),

    getSuppliers: (id) => apiClient.get(`/products/${id}/suppliers`).then(res => res.data.data || res.data),

    createTax: (id, data) => apiClient.post(`/products/${id}/tax`, data).then(res => res.data.data || res.data),
    getTax: (id) => apiClient.get(`/products/${id}/tax`).then(res => res.data.data || res.data),

    createCategory: (idOrData, data) => {
        if (data === undefined && typeof idOrData === 'object') {
            return apiClient.post('/products/categories', idOrData).then(res => res.data.data || res.data);
        }
        return apiClient.post(`/products/${idOrData}/categories`, data).then(res => res.data.data || res.data);
    },
    getCategories: () => apiClient.get('/products/categories').then(res => res.data.data || res.data),
    updateCategory: (categoryId, data) => apiClient.put(`/products/categories/${categoryId}`, data).then(res => res.data.data || res.data),
    deleteCategory: (categoryId) => apiClient.delete(`/products/categories/${categoryId}`).then(res => res.data.data || res.data),

    getUnits: () => apiClient.get('/products/units').then(res => res.data.data || res.data),

    createWarehouse: (id, data) => apiClient.post(`/products/${id}/warehouse`, data).then(res => res.data.data || res.data),
    getWarehouse: (id) => apiClient.get(`/products/${id}/warehouse`).then(res => res.data.data || res.data),

    createNote: (id, data) => apiClient.post(`/products/${id}/notes`, data).then(res => res.data.data || res.data),
    getNotes: (id) => apiClient.get(`/products/${id}/notes`).then(res => res.data.data || res.data),

    getAnalytics: (id) => apiClient.get(`/products/${id}/analytics`).then(res => res.data.data || res.data),

    // Reports
    getStockReport: () => apiClient.get('/products/reports/stock').then(res => res.data.data || res.data),
    getSalesReport: () => apiClient.get('/products/reports/sales').then(res => res.data.data || res.data),
    getProfitReport: () => apiClient.get('/products/reports/profit').then(res => res.data.data || res.data),
    getLowStockReport: () => apiClient.get('/products/reports/low-stock').then(res => res.data.data || res.data),
    getExpiryReport: () => apiClient.get('/products/reports/expiry').then(res => res.data.data || res.data),
    getTopProductsReport: () => apiClient.get('/products/reports/top-products').then(res => res.data.data || res.data),

    // Import / Export
    importProducts: (data) => apiClient.post('/products/import', data).then(res => res.data.data || res.data),
    importProductsFile: (file, columnMap, defaults) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('columnMap', JSON.stringify(columnMap || {}));
        if (defaults) {
            formData.append('defaults', JSON.stringify(defaults));
        }
        return apiClient.post('/products/import-file', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 120000
        }).then(res => res.data.data || res.data);
    },
    getImportJobStatus: (jobId) => apiClient.get(`/products/import-jobs/${jobId}`).then(res => res.data.data || res.data),
    exportProducts: () => apiClient.get('/products/export').then(res => res.data.data || res.data),

    // Actions
    blockProduct: (id) => apiClient.post(`/products/${id}/block`).then(res => res.data.data || res.data),
    unblockProduct: (id) => apiClient.post(`/products/${id}/unblock`).then(res => res.data.data || res.data),
    splitProductStock: (data) => apiClient.post('/products/split', data).then(res => res.data.data || res.data),
    getProductSplits: () => apiClient.get('/products/splits').then(res => res.data.data || res.data),
    getSplitChildren: (id) => apiClient.get(`/products/${id}/split-children`).then(res => res.data.data || res.data),

    // Summaries & History
    getDashboardSummary: () => apiClient.get('/products/dashboard-summary').then(res => res.data.data || res.data),
    getHistory: (id) => apiClient.get(`/products/${id}/history`).then(res => res.data.data || res.data),
    getTimeline: (id) => apiClient.get(`/products/${id}/timeline`).then(res => res.data.data || res.data)
};

export default productsService;

/**
 * API Client
 * 
 * Centralized HTTP client for all API requests.
 * Provides consistent error handling, headers, and base URL configuration.
 */

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

import { config, getRegionalBaseUrl, getActiveRegionFromCookie } from '../lib/config';

const DEFAULT_HEADERS = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
};

const DEFAULT_TIMEOUT = config.api.timeout;

// ---------------------------------------------------------------------------
// Error Handling
// ---------------------------------------------------------------------------

import { ApiError, normalizeError } from './errors';

// ---------------------------------------------------------------------------
// Request Builder
// ---------------------------------------------------------------------------

let lastLoggedApiBase = null;

/**
 * Resolve active API base URL (including /api/v1) consistently for both browser and localhost.
 */
export function getApiBaseUrl() {
    const regionalUrl = getRegionalBaseUrl();
    let baseUrl = regionalUrl ? String(regionalUrl).trim() : '';
    let source = config.api.regionMap[getActiveRegionFromCookie()] ? `VITE_REGION_API_MAP (${getActiveRegionFromCookie()})` : 'VITE_API_BASE_URL';

    if (typeof window !== 'undefined') {
        const host = window.location.hostname.toLowerCase();
        if (host === 'localhost' || host === '127.0.0.1') {
            if (baseUrl && baseUrl.includes('localhost')) {
                source = 'VITE_API_BASE_URL (localhost)';
            } else {
                baseUrl = 'http://localhost:3000/api/v1';
                source = 'localhost default';
            }
        } else if (baseUrl && !baseUrl.includes('beta-softnet.com') && !baseUrl.includes('bnxmail.com')) {
            source = 'VITE_API_BASE_URL';
        } else {
            baseUrl = `${window.location.origin}/api/v1`;
            source = 'window.location.origin fallback (VITE_API_BASE_URL is empty)';
        }
    } else if (!baseUrl) {
        baseUrl = 'http://localhost:3000/api/v1';
        source = 'SSR default';
    }

    if (!baseUrl.includes('/api/v1')) {
        baseUrl = baseUrl.endsWith('/') ? `${baseUrl}api/v1` : `${baseUrl}/api/v1`;
    }

    const resolved = baseUrl.replace(/\/+$/, '');
    if (lastLoggedApiBase !== resolved && typeof console !== 'undefined') {
        lastLoggedApiBase = resolved;
        console.info(`[API Config] Active API Base URL: ${resolved} | Source: ${source} | Mode: ${config.env.mode}`);
    }

    return resolved;
}

/**
 * Build the full URL for an API request.
 */
function buildUrl(endpoint, params = null) {
    const baseUrl = `${getApiBaseUrl()}/`;

    const path = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
    const url = new URL(path, baseUrl);

    if (params) {
        // Detect and ignore React Query context objects
        const isReactQueryContext = params.queryKey && (params.signal instanceof AbortSignal || params.meta);
        
        if (!isReactQueryContext) {
            Object.entries(params).forEach(([key, value]) => {
                if (value !== undefined && value !== null) {
                    url.searchParams.append(key, String(value));
                }
            });
        }
    }

    return url.toString();
}

// In-memory active branch header (no localStorage)
let inMemoryActiveBranchId = null;

export function setActiveBranchHeader(branchId) {
    if (!branchId || branchId === 'all' || branchId === 'null' || branchId === 'undefined') {
        inMemoryActiveBranchId = null;
    } else {
        inMemoryActiveBranchId = String(branchId);
    }
}

export function getActiveBranchHeader() {
    return inMemoryActiveBranchId;
}

/**
 * Build headers for a request.
 * Merges default headers with custom headers and injects Auth token if present.
 */
function buildHeaders(customHeaders = {}) {
    const headers = {
        ...DEFAULT_HEADERS,
        ...customHeaders,
    };

    // Inject token from localStorage
    const token = localStorage.getItem('books_auth_token') || localStorage.getItem('bnx_auth_token');
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const bnxToken = localStorage.getItem('bnx_auth_token');
    if (bnxToken) {
        headers['x-bnx-token'] = bnxToken;
    }

    // Inject in-memory branch header for multi-branch scoping (no localStorage)
    if (inMemoryActiveBranchId) {
        headers['x-branch-id'] = inMemoryActiveBranchId;
    }

    return headers;
}

// ---------------------------------------------------------------------------
// Core Request Function
// ---------------------------------------------------------------------------

/**
 * Execute an API request.
 * 
 * @param {string} endpoint - API endpoint (e.g., '/users/123')
 * @param {Object} options - Request options
 * @param {string} options.method - HTTP method (GET, POST, PUT, DELETE, PATCH)
 * @param {Object} options.body - Request body (will be JSON stringified)
 * @param {Object} options.headers - Custom headers
 * @param {Object} options.params - URL query parameters
 * @param {number} options.timeout - Request timeout in milliseconds
 * @param {AbortSignal} options.signal - AbortController signal for cancellation
 * @returns {Promise<any>} - Parsed response data
 * @throws {ApiError} - Normalized error
 */
async function request(endpoint, options = {}) {
    const {
        method = 'GET',
        body = null,
        headers = {},
        params = null,
        timeout = DEFAULT_TIMEOUT,
        signal = null,
    } = options;

    const url = buildUrl(endpoint, params);
    const requestHeaders = buildHeaders(headers);
    const authHeaderVal = requestHeaders['Authorization'] || requestHeaders['authorization'] || '';
    const sentToken = authHeaderVal.startsWith('Bearer ') ? authHeaderVal.slice(7).trim() : null;

    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    if (isFormData) {
        delete requestHeaders['Content-Type'];
    }

    // Setup timeout via AbortController
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    // Merge external signal with timeout signal
    const combinedSignal = signal
        ? AbortSignal.any([signal, controller.signal])
        : controller.signal;

    const fetchOptions = {
        method,
        headers: requestHeaders,
        signal: combinedSignal,
        credentials: 'same-origin', // Include cookies for same-origin requests
    };

    // Add body for non-GET requests
    if (body && method !== 'GET') {
        fetchOptions.body = isFormData ? body : JSON.stringify(body);
    }

    let response;
    try {
        const token = localStorage.getItem('books_auth_token');
        if (token === 'mock-test-token' && !endpoint.includes('/storage') && !endpoint.includes('/ca/')) {
            console.log(`[ApiClient] Mock mode for: ${endpoint}`);
            // Return mock data for common endpoints to prevent 401s
            if (endpoint.includes('/business-plans')) return { success: true, data: [] };
            if (endpoint.includes('/profile')) return { success: true, data: { id: 'mock-id', name: 'Test User' } };
            if (endpoint.includes('/inventory')) return { success: true, data: [] };
            if (endpoint.includes('/customers')) return { success: true, data: [] };
            if (endpoint.includes('/invoices') || endpoint.includes('/billing')) return { 
                success: true, 
                data: [
                    {
                        id: 'INV-1001',
                        invoice_number: 'INV-2024-001',
                        invoice_type: 'GST',
                        client_name: 'Kumar Traders',
                        client_gstin: '29ABCDE1234F1Z5',
                        billing_address: '123 Market St, Bangalore',
                        amount: 55000,
                        discount_amount: 500,
                        tax_amount: 9900,
                        cgst_amount: 4950,
                        sgst_amount: 4950,
                        igst_amount: 0,
                        round_off: 0,
                        total_amount: 64400,
                        paid_amount: 60000,
                        pending_amount: 4400,
                        payment_mode: 'UPI',
                        payment_status: 'Partial',
                        transaction_id: 'UPI123456789',
                        status: 'Pending',
                        due_date: '2024-06-01',
                        items: [
                            { product_name: 'Laptop', quantity: 1, price: 50000, hsn_code: '8471', gst_percentage: 18, total: 59000 },
                            { product_name: 'Mouse', quantity: 1, price: 5000, hsn_code: '8471', gst_percentage: 18, total: 5900 }
                        ]
                    },
                    {
                        id: 'INV-1002',
                        invoice_number: 'INV-2024-002',
                        invoice_type: 'Retail',
                        client_name: 'Walk-in Customer',
                        client_gstin: '',
                        amount: 2500,
                        discount_amount: 0,
                        tax_amount: 0,
                        round_off: 0,
                        total_amount: 2500,
                        paid_amount: 2500,
                        pending_amount: 0,
                        payment_mode: 'Cash',
                        payment_status: 'Paid',
                        status: 'Paid',
                        due_date: '2024-05-18',
                        items: [
                            { product_name: 'Keyboard', quantity: 1, price: 2500, hsn_code: '8471', gst_percentage: 0, total: 2500 }
                        ]
                    }
                ] 
            };
            if (endpoint.includes('/ledger')) return { success: true, data: [] };
            if (endpoint.includes('/staff')) return { success: true, data: [] };
            if (endpoint.includes('/reports')) return { success: true, data: {} };
            
            // Catch-all to prevent any actual network requests hitting 401 in mock mode
            return { success: true, data: [] };
        }
        response = await fetch(url, fetchOptions);
    } catch (error) {

        clearTimeout(timeoutId);
        throw await normalizeError(error);

    }

    clearTimeout(timeoutId);

    // Handle error responses (304 is technically not 'ok' but is a success for caching)
    if (!response.ok && response.status !== 304) {
        console.error(`[API Error] ${fetchOptions.method} ${url} -> HTTP ${response.status}`);
        if (response.status === 401 && typeof window !== 'undefined') {
            const isSilentEndpoint =
                endpoint.includes('/logout') ||
                endpoint.includes('/presence/') ||
                endpoint.includes('/auth/login') ||
                endpoint.includes('/auth/sso') ||
                endpoint.includes('/auth/register');
            const activeToken = localStorage.getItem('books_auth_token');
            const isCurrentSessionToken = Boolean(sentToken && activeToken && sentToken === activeToken);
            if (!isSilentEndpoint && isCurrentSessionToken) {
                if (!window.__cliksUnauthorizedTimer) {
                    window.__cliksUnauthorizedTimer = setTimeout(() => {
                        window.__cliksUnauthorizedTimer = null;
                    }, 2000);
                    window.dispatchEvent(new CustomEvent('auth:unauthorized', { detail: { status: 401, endpoint } }));
                }
            }
        }
        throw await normalizeError(null, response);
    }

    // Handle empty responses (204 No Content)
    if (response.status === 204) {
        return null;
    }

    // Parse JSON response
    try {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
            const data = await response.json();
            if (data && typeof data === 'object') {
                if (data.status === undefined) {
                    data.status = response.status;
                }
                data.statusCode = response.status;
                data.httpStatus = response.status;
                data.ok = response.ok;
            }
            if (typeof window !== 'undefined' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(fetchOptions.method || 'GET').toUpperCase())) {
                const lowerEndpoint = String(endpoint || '').toLowerCase();
                if (
                    lowerEndpoint.includes('/products') ||
                    lowerEndpoint.includes('/expenses') ||
                    lowerEndpoint.includes('/profile') ||
                    lowerEndpoint.includes('/settings') ||
                    lowerEndpoint.includes('/split-expenses') ||
                    lowerEndpoint.includes('/people') ||
                    lowerEndpoint.includes('/storage/upload')
                ) {
                    window.dispatchEvent(new CustomEvent('cliks:storage-updated', { detail: { endpoint } }));
                }
            }
            return data;
        }
        return await response.text();
    } catch {
        throw new ApiError(
            'Failed to parse server response',
            response.status,
            'PARSE_ERROR'
        );
    }
}

// ---------------------------------------------------------------------------
// HTTP Method Shortcuts
// ---------------------------------------------------------------------------

/**
 * API Client instance with convenient HTTP method shortcuts.
 */
export const apiClient = {
    /**
     * GET request
     * @param {string} endpoint
     * @param {Object} options - { params, headers, timeout, signal }
     */
    get: (endpoint, options = {}) =>
        request(endpoint, { ...options, method: 'GET' }),

    /**
     * POST request
     * @param {string} endpoint
     * @param {Object} body - Request body
     * @param {Object} options - { headers, timeout, signal }
     */
    post: (endpoint, body = null, options = {}) =>
        request(endpoint, { ...options, method: 'POST', body }),

    /**
     * PUT request
     * @param {string} endpoint
     * @param {Object} body - Request body
     * @param {Object} options - { headers, timeout, signal }
     */
    put: (endpoint, body = null, options = {}) =>
        request(endpoint, { ...options, method: 'PUT', body }),

    /**
     * PATCH request
     * @param {string} endpoint
     * @param {Object} body - Request body
     * @param {Object} options - { headers, timeout, signal }
     */
    patch: (endpoint, body = null, options = {}) =>
        request(endpoint, { ...options, method: 'PATCH', body }),

    /**
     * DELETE request
     * @param {string} endpoint
     * @param {Object} options - { params, headers, timeout, signal }
     */
    delete: (endpoint, options = {}) =>
        request(endpoint, { ...options, method: 'DELETE' }),

    /**
     * Set in-memory active branch header (no localStorage)
     */
    setActiveBranchHeader,
};

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export default apiClient;

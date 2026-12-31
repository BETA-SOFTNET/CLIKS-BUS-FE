import { apiClient } from '../api/client';
import { getRegionPreferencesFromCookies } from '../lib/config';

/**
 * Authentication Service
 */
export const authService = {
    /**
     * SSO Login using BNX Token
     */
    ssoLogin: async (bnxToken, appType = null) => {
        const { language } = getRegionPreferencesFromCookies();
        const res = await apiClient.post('/auth/sso', {
            bnxToken,
            appType,
            language
        });
        return res?.data?.data || res?.data || res;
    },

    /**
     * Get current user profile
     */
    /**
     * Update presence status
     */
    heartbeat: async () => {
        const res = await apiClient.get('/auth/heartbeat');
        return res.data;
    }
};

export default authService;

/**
 * Refer & Earn Premium System Service
 * Manages unique referral links, wallet point balances, stage-gated rewards,
 * anti-fraud validation, point redemption options, and API integrations.
 */

import { apiClient } from '../api/client';

const STORAGE_KEYS = {
    REFERRAL_CODE: 'cliks_user_referral_code',
    WALLET: 'cliks_referral_wallet',
    REFERRALS_LIST: 'cliks_referrals_list',
    REDEMPTIONS: 'cliks_referral_redemptions'
};

// Stage Points Map
export const STAGE_REWARDS = {
    REGISTERED: { name: 'Registered', points: 0, label: 'Pending', statusKey: 'pending' },
    SETUP_COMPLETE: { name: 'Setup Complete', points: 100, label: '100 Points', statusKey: 'completed' },
    ACTIVE: { name: 'Active', points: 500, label: '500 Points', statusKey: 'completed' },
    PREMIUM: { name: 'Premium', points: 1000, label: '1,000 Bonus Points', statusKey: 'completed' }
};

// Initial Seed Data: Empty list (live data fetched from API)
const DEFAULT_REFERRALS = [];
const MOCK_NAMES = ['Apex Retailers (Sanjay Kumar)', 'Siddharth Electronics', 'Modern Bakeries & Sweets', 'Praveen Logistics Ltd'];
const isMock = (r) => MOCK_NAMES.includes(r.name) || ['ref-101', 'ref-102', 'ref-103', 'ref-104'].includes(r.id);

export const REDEMPTION_CATALOG = [
    {
        id: 'rdm-discount-50',
        title: '₹50 Subscription Discount',
        category: 'Subscription',
        cost: 500,
        desc: 'Instant ₹50 discount applied to your next billing cycle.',
        badge: 'Recommended'
    },
    {
        id: 'rdm-ext-7d',
        title: '7 Days Premium Extension',
        category: 'Extension',
        cost: 1000,
        desc: 'Add 7 full days of uninterrupted Premium Pro license.',
        badge: 'Popular'
    },
    {
        id: 'rdm-analytics',
        title: 'Business Analytics Suite',
        category: 'Feature',
        cost: 500,
        desc: 'Unlock 30 days of AI-powered sales & inventory analytics.',
        badge: 'Feature'
    },
    {
        id: 'rdm-gst-reports',
        title: 'Advanced GST Reports',
        category: 'Feature',
        cost: 400,
        desc: 'Export GSTR-1, GSTR-3B & Audit logs with 1-click.',
        badge: 'Compliance'
    },
    {
        id: 'rdm-reports-pro',
        title: 'Advanced Profit & Loss Reports',
        category: 'Feature',
        cost: 300,
        desc: 'Deep multi-branch financial reports & projections.',
        badge: 'Reports'
    },
    {
        id: 'rdm-storage-50gb',
        title: 'Additional 50GB Storage',
        category: 'Storage',
        cost: 800,
        desc: 'Expand document & invoice vault storage capacity.',
        badge: 'Storage'
    }
];

// Only a server wallet can confirm a welcome credit. Referral rows describe invitees.
function readWallet(response) {
    const wallet = response?.meta?.wallet;
    if (response?.success !== true || typeof wallet?.welcome_reward_claimed !== 'boolean') return null;
    const points = [wallet.available_points, wallet.pending_points, wallet.total_earned_points];
    return points.every(value => Number.isSafeInteger(value) && value >= 0) ? wallet : null;
}

export const referralService = {
    /**
     * Get (or lazily generate) the authenticated user's referral code + link via API.
     * GET /referrals/my-code
     */
    getMyCode: async () => {
        const res = await apiClient.get('/referrals/my-code');
        return res;
    },

    /**
     * Validate a referral code without applying it.
     * POST /referrals/validate
     */
    validate: async (code) => {
        const res = await apiClient.post('/referrals/validate', { code });
        return res;
    },

    /**
     * Apply a referral code for the newly registered user.
     * POST /referrals/apply
     */
    apply: async (code) => {
        const res = await apiClient.post('/referrals/apply', { code });
        return res;
    },

    /**
     * Fetch full referral history for the dashboard.
     * GET /referrals/history
     */
    getHistory: async () => {
        const res = await apiClient.get('/referrals/history');
        return res;
    },

    // Generate or fetch user's unique referral code from local storage / auth
    getUserReferralCode: () => {
        try {
            const userStr = localStorage.getItem('user');
            if (userStr) {
                const u = JSON.parse(userStr);
                if (u.referral_code || u.referralCode) {
                    const c = u.referral_code || u.referralCode;
                    localStorage.setItem(STORAGE_KEYS.REFERRAL_CODE, c);
                    return c;
                }
            }
        } catch {}

        let code = localStorage.getItem(STORAGE_KEYS.REFERRAL_CODE);
        if (!code) {
            code = `CLIKS-BIZ-${Math.floor(10000 + Math.random() * 90000)}X`;
            localStorage.setItem(STORAGE_KEYS.REFERRAL_CODE, code);
        }
        return code;
    },

    getReferralLink: () => {
        const code = referralService.getUserReferralCode();
        return `https://cliksbusiness.com/join?ref=${code}`;
    },

    // Get referral list (filtering out any old mock records)
    getReferralsList: () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.REFERRALS_LIST);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            const list = Array.isArray(parsed) ? parsed.filter(r => !isMock(r)) : [];
            // Dynamically display new registrations at the top
            return [...list].sort((a, b) => {
                const timeB = new Date(b.registered_at || b.joined_date || 0).getTime();
                const timeA = new Date(a.registered_at || a.joined_date || 0).getTime();
                if (timeB !== timeA) return timeB - timeA;
                return (Number(b.id) || 0) - (Number(a.id) || 0);
            });
        } catch {
            return [];
        }
    },

    // Fetch referral list from backend API (GET /api/referrals/my-referrals or GET /referrals?code=...)
    fetchReferrals: async () => {
        const code = referralService.getUserReferralCode();
        try {
            const response = await apiClient.get(`/referrals/my-referrals?code=${encodeURIComponent(code)}`)
                .catch(() => apiClient.get(`/referrals?code=${encodeURIComponent(code)}`))
                .catch(() => apiClient.get('/referrals'));
            const res = response?.data?.data || response?.data || response;

            if (Array.isArray(res)) {
                const todayStr = new Date().toISOString().slice(0, 10);
                const mapped = res.map(r => {
                    const earned = Number(r.points_earned ?? r.bonusPoints ?? r.bonus_points ?? 0);
                    const rawDate = r.joinedDate || r.joined_date || (r.createdAt || r.created_at || '').slice(0, 10) || todayStr;
                    const isToday = rawDate === todayStr;
                    return {
                        id: r.id ? (String(r.id).startsWith('ref-') ? String(r.id) : `ref-${r.id}`) : `ref-${Date.now()}`,
                        name: r.refereeName || r.referee_name || r.name || 'Friend',
                        email: r.refereeEmail || r.referee_email || r.email || '',
                        stage: (r.stage === 'Active User' || r.status === 'Active' || r.status === 'Registered (Active)') ? 'ACTIVE' : (r.stage || 'REGISTERED'),
                        status: r.status || 'Registered (Active)',
                        reward_earned: r.rewardEarned || r.reward_earned || `${earned} Points`,
                        registered_at: isToday ? `Today / ${rawDate}` : rawDate,
                        joined_date: rawDate,
                        points_earned: earned,
                        claimed_stages: ['SETUP_COMPLETE', 'ACTIVE']
                    };
                });

                // Display new registrations at the top of the tracker
                mapped.sort((a, b) => {
                    const timeB = new Date(b.registered_at || b.joined_date || 0).getTime();
                    const timeA = new Date(a.registered_at || a.joined_date || 0).getTime();
                    if (timeB !== timeA) return timeB - timeA;
                    return (Number(b.id) || 0) - (Number(a.id) || 0);
                });

                localStorage.setItem(STORAGE_KEYS.REFERRALS_LIST, JSON.stringify(mapped));
                return { referrals: mapped, wallet: readWallet(response) };
            }
        } catch (err) {
            console.warn('[ReferralService] fetchReferrals network fallback:', err.message);
        }
        return { referrals: referralService.getReferralsList(), wallet: null };
    },

    // Get Wallet Metrics (Available, Pending, Total Earned)
    getWallet: () => {
        const referrals = referralService.getReferralsList();
        
        // Calculate points dynamically from referral list
        let totalEarned = 0;
        let pendingPoints = 0;

        referrals.forEach(ref => {
            if (ref.stage === 'REGISTERED') {
                pendingPoints += 500; // Expected potential active reward
            }
            totalEarned += (ref.points_earned || 0);
        });

        // Fetch spent/redeemed points
        const redemptions = referralService.getRedemptions();
        const totalRedeemed = redemptions.reduce((sum, r) => sum + r.cost, 0);

        const availablePoints = Math.max(0, totalEarned - totalRedeemed);

        return {
            available_points: availablePoints,
            pending_points: pendingPoints,
            total_earned_points: totalEarned,
            total_redeemed_points: totalRedeemed,
            total_referrals_count: referrals.length,
            active_users_count: referrals.filter(r => r.stage === 'ACTIVE' || r.stage === 'PREMIUM').length
        };
    },

    // Get Redemptions Log
    getRedemptions: () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.REDEMPTIONS);
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    },

    // Redeem Points for rewards
    redeemPoints: (rewardId) => {
        const item = REDEMPTION_CATALOG.find(r => r.id === rewardId);
        if (!item) throw new Error('Invalid reward item selected.');

        const wallet = referralService.getWallet();
        if (wallet.available_points < item.cost) {
            throw new Error(`Insufficient Available Points. You need ${item.cost} points, but only have ${wallet.available_points} available.`);
        }

        const redemptions = referralService.getRedemptions();
        const newRecord = {
            id: `RDM-${Date.now()}`,
            reward_id: item.id,
            title: item.title,
            cost: item.cost,
            category: item.category,
            redeemed_at: new Date().toISOString()
        };

        const updated = [newRecord, ...redemptions];
        localStorage.setItem(STORAGE_KEYS.REDEMPTIONS, JSON.stringify(updated));

        return newRecord;
    },

    // Advance referral stage (Anti-Fraud: single credit per stage)
    advanceReferralStage: (referralId, targetStage) => {
        const referrals = referralService.getReferralsList();
        const refIndex = referrals.findIndex(r => r.id === referralId);

        if (refIndex === -1) return { success: false, message: 'Referral record not found.' };

        const ref = referrals[refIndex];
        const claimed = new Set(ref.claimed_stages || []);

        let addedPoints = 0;

        // Stage progression logic
        if (targetStage === 'SETUP_COMPLETE' && !claimed.has('SETUP_COMPLETE')) {
            addedPoints += 100;
            claimed.add('SETUP_COMPLETE');
        } else if (targetStage === 'ACTIVE') {
            if (!claimed.has('SETUP_COMPLETE')) {
                addedPoints += 100;
                claimed.add('SETUP_COMPLETE');
            }
            if (!claimed.has('ACTIVE')) {
                addedPoints += 500;
                claimed.add('ACTIVE');
            }
        } else if (targetStage === 'PREMIUM') {
            if (!claimed.has('SETUP_COMPLETE')) {
                addedPoints += 100;
                claimed.add('SETUP_COMPLETE');
            }
            if (!claimed.has('ACTIVE')) {
                addedPoints += 500;
                claimed.add('ACTIVE');
            }
            if (!claimed.has('PREMIUM')) {
                addedPoints += 1000;
                claimed.add('PREMIUM');
            }
        }

        ref.stage = targetStage;
        ref.points_earned = (ref.points_earned || 0) + addedPoints;
        ref.claimed_stages = Array.from(claimed);

        referrals[refIndex] = ref;
        localStorage.setItem(STORAGE_KEYS.REFERRALS_LIST, JSON.stringify(referrals));

        return {
            success: true,
            added_points: addedPoints,
            new_stage: targetStage,
            message: `Stage updated to ${targetStage}. ${addedPoints} Points credited.`
        };
    }
};

export default referralService;

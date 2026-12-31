/**
 * Application Configuration
 * Centralizes environment variable access and validation.
 */

const env = import.meta.env;

// Validate critical variables
const missingVars = [];
if (!env.VITE_API_BASE_URL) missingVars.push('VITE_API_BASE_URL');

if (missingVars.length > 0) {
    console.warn(
        `[App Config] Missing environment variables: ${missingVars.join(', ')}. ` +
        `API calls may fail. Please check your .env file.`
    );
}

const parseRegionApiMap = (raw) => {
    if (!raw || typeof raw !== 'string') return {};
    try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
        return Object.entries(parsed).reduce((acc, [key, val]) => {
            if (typeof val === 'string' && val.trim()) {
                acc[String(key).trim().toUpperCase()] = val.trim().replace(/\/+$/, '');
            }
            return acc;
        }, {});
    } catch {
        return {};
    }
};

const readCookieValue = (name) => {
    if (typeof document === 'undefined') return null;
    const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
};

const writeCookieValue = (name, value, days = 365) => {
    if (typeof document === 'undefined' || !value) return;
    const maxAge = days * 24 * 60 * 60;
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax${secure}`;
};

export const config = {
    api: {
        baseUrl: env.VITE_API_BASE_URL || '', // Fallback to empty (relative) if missing
        regionMap: parseRegionApiMap(env.VITE_REGION_API_MAP),
        timeout: 30000,
    },
    features: {
        devTools: env.VITE_ENABLE_DEV_TOOLS === 'true',
    },
    env: {
        isDev: env.DEV,
        isProd: (env.VITE_APP_ENV || env.MODE) === 'production',
        isTest: (env.VITE_APP_ENV || env.MODE) === 'test',
        mode: env.VITE_APP_ENV || env.MODE,
    }
};

export const getActiveRegionFromCookie = () => {
    const region = readCookieValue('cliks_region');
    return region ? region.trim().toUpperCase() : 'IN';
};

export const getRegionPreferencesFromCookies = () => {
    const region = getActiveRegionFromCookie();
    const country = (readCookieValue('cliks_country') || (region === 'EU' ? 'EU' : 'IN')).trim().toUpperCase();
    const language = (readCookieValue('cliks_lang') || 'en').trim().toLowerCase();
    const currency = country === 'GB' ? 'GBP' : region === 'EU' ? 'EUR' : 'INR';
    return { region, country, currency, language };
};

export const syncRegionCookiesFromAccount = ({ region, country, language } = {}) => {
    const nextRegion = typeof region === 'string' && region.trim() ? region.trim().toUpperCase() : null;
    const nextCountry = typeof country === 'string' && country.trim()
        ? country.trim().toUpperCase()
        : nextRegion === 'EU'
            ? 'EU'
            : nextRegion === 'IN'
                ? 'IN'
                : null;
    const nextLanguage = typeof language === 'string' && language.trim() ? language.trim().toLowerCase() : null;

    if (nextRegion) writeCookieValue('cliks_region', nextRegion);
    if (nextCountry) writeCookieValue('cliks_country', nextCountry);
    if (nextLanguage) writeCookieValue('cliks_lang', nextLanguage);

    if (typeof window !== 'undefined' && (nextRegion || nextCountry || nextLanguage)) {
        window.dispatchEvent(
            new CustomEvent('cliks:region-synced', {
                detail: { region: nextRegion, country: nextCountry, language: nextLanguage }
            })
        );
    }
};

export const getRegionalBaseUrl = () => {
    const activeRegion = getActiveRegionFromCookie();
    return config.api.regionMap[activeRegion] || config.api.baseUrl || '';
};

export const syncRegionCookiesFromOAuthState = (rawState) => {
    if (!rawState || typeof rawState !== 'string') return;
    try {
        const parsed = JSON.parse(rawState);
        if (parsed && typeof parsed === 'object') {
            if (typeof parsed.region === 'string' && parsed.region.trim()) {
                writeCookieValue('cliks_region', parsed.region.trim().toUpperCase());
            }
            if (typeof parsed.country === 'string' && parsed.country.trim()) {
                writeCookieValue('cliks_country', parsed.country.trim().toUpperCase());
            }
            if (typeof parsed.lang === 'string' && parsed.lang.trim()) {
                writeCookieValue('cliks_lang', parsed.lang.trim().toLowerCase());
            }
        }
    } catch {
        // Non-JSON legacy state string; ignore safely.
    }
};

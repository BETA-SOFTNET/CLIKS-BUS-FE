import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { CurrencyContext } from './CurrencyContext';
import { config } from '../lib/config';

export const SUPPORTED_COUNTRIES = [
    {
        code: 'IN',
        name: 'India',
        nativeName: 'India',
        regionGroup: 'asiaPacific',
        region: 'IN',
        flag: '🇮🇳',
        currency: { code: 'INR', symbol: '₹', locale: 'en-IN' },
        defaultLang: 'en',
        taxLabel: 'GST',
        rateFromInr: 1
    },
    {
        code: 'DE',
        name: 'Germany',
        nativeName: 'Deutschland',
        regionGroup: 'europe',
        region: 'EU',
        flag: '🇩🇪',
        currency: { code: 'EUR', symbol: '€', locale: 'de-DE' },
        defaultLang: 'de',
        taxLabel: 'MwSt / VAT',
        rateFromInr: 0.011
    },
    {
        code: 'FR',
        name: 'France',
        nativeName: 'France',
        regionGroup: 'europe',
        region: 'EU',
        flag: '🇫🇷',
        currency: { code: 'EUR', symbol: '€', locale: 'fr-FR' },
        defaultLang: 'fr',
        taxLabel: 'TVA / VAT',
        rateFromInr: 0.011
    },
    {
        code: 'NL',
        name: 'Netherlands',
        nativeName: 'Nederland',
        regionGroup: 'europe',
        region: 'EU',
        flag: '🇳🇱',
        currency: { code: 'EUR', symbol: '€', locale: 'nl-NL' },
        defaultLang: 'en',
        taxLabel: 'BTW / VAT',
        rateFromInr: 0.011
    },
    {
        code: 'ES',
        name: 'Spain',
        nativeName: 'España',
        regionGroup: 'europe',
        region: 'EU',
        flag: '🇪🇸',
        currency: { code: 'EUR', symbol: '€', locale: 'es-ES' },
        defaultLang: 'es',
        taxLabel: 'IVA / VAT',
        rateFromInr: 0.011
    },
    {
        code: 'IT',
        name: 'Italy',
        nativeName: 'Italia',
        regionGroup: 'europe',
        region: 'EU',
        flag: '🇮🇹',
        currency: { code: 'EUR', symbol: '€', locale: 'it-IT' },
        defaultLang: 'it',
        taxLabel: 'IVA / VAT',
        rateFromInr: 0.011
    },
    {
        code: 'GB',
        name: 'United Kingdom',
        nativeName: 'United Kingdom',
        regionGroup: 'europe',
        region: 'EU',
        flag: '🇬🇧',
        currency: { code: 'GBP', symbol: '£', locale: 'en-GB' },
        defaultLang: 'en',
        taxLabel: 'UK VAT',
        rateFromInr: 0.0094
    },
    {
        code: 'EU',
        name: 'Europe (International)',
        nativeName: 'Europe (English)',
        regionGroup: 'europe',
        region: 'EU',
        flag: '🇪🇺',
        currency: { code: 'EUR', symbol: '€', locale: 'en-IE' },
        defaultLang: 'en',
        taxLabel: 'EU VAT',
        rateFromInr: 0.011
    }
];

export const SUPPORTED_LANGUAGES = [
    { code: 'en', label: 'English', native: 'English' },
    { code: 'de', label: 'German', native: 'Deutsch' },
    { code: 'fr', label: 'French', native: 'Français' },
    { code: 'es', label: 'Spanish', native: 'Español' },
    { code: 'it', label: 'Italian', native: 'Italiano' }
];

const getCookie = (name) => {
    if (typeof document === 'undefined') return null;
    const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
};

const setCookie = (name, value, days = 365) => {
    if (typeof document === 'undefined') return;
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax${secure}`;
};

const detectInitialCountryCode = () => {
    if (typeof window === 'undefined') return 'IN';

    const params = new URLSearchParams(window.location.search);
    const paramCountry = (params.get('country') || '').toUpperCase();
    if (SUPPORTED_COUNTRIES.some((c) => c.code === paramCountry)) {
        return paramCountry;
    }

    const paramRegion = (params.get('region') || '').toUpperCase();
    if (paramRegion === 'EU') return 'EU';
    if (paramRegion === 'IN') return 'IN';

    const cookieCountry = (getCookie('cliks_country') || '').toUpperCase();
    if (SUPPORTED_COUNTRIES.some((c) => c.code === cookieCountry)) {
        return cookieCountry;
    }

    try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        if (tz.startsWith('Europe/')) {
            if (tz.includes('Berlin') || tz.includes('Vienna') || tz.includes('Zurich')) return 'DE';
            if (tz.includes('Paris')) return 'FR';
            if (tz.includes('Amsterdam')) return 'NL';
            if (tz.includes('Madrid')) return 'ES';
            if (tz.includes('Rome')) return 'IT';
            if (tz.includes('London')) return 'GB';
            return 'EU';
        }
        if (tz.includes('Kolkata') || tz.includes('Calcutta') || tz.includes('Asia/')) {
            return 'IN';
        }
    } catch {
        // Ignore Intl errors
    }

    const navLang = (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-IN').toLowerCase();
    if (navLang.startsWith('de')) return 'DE';
    if (navLang.startsWith('fr')) return 'FR';
    if (navLang.startsWith('es')) return 'ES';
    if (navLang.startsWith('it')) return 'IT';
    if (navLang.startsWith('nl')) return 'NL';
    if (navLang === 'en-gb') return 'GB';

    return 'IN';
};

const detectInitialLanguage = (countryCode) => {
    if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const paramLang = (params.get('lang') || '').toLowerCase();
        if (SUPPORTED_LANGUAGES.some((l) => l.code === paramLang)) {
            return paramLang;
        }
    }
    const cookieLang = (getCookie('cliks_lang') || '').toLowerCase();
    if (SUPPORTED_LANGUAGES.some((l) => l.code === cookieLang)) {
        return cookieLang;
    }
    const found = SUPPORTED_COUNTRIES.find((c) => c.code === countryCode);
    return found?.defaultLang || 'en';
};

const RegionContext = createContext(null);

const SLUG_TO_COUNTRY = {
    in: 'IN',
    eu: 'EU',
    uk: 'GB',
    gb: 'GB',
    de: 'DE',
    fr: 'FR',
    nl: 'NL',
    es: 'ES',
    it: 'IT'
};

const getSlugForCountryCode = (code) => {
    const upper = (code || 'IN').toUpperCase();
    if (upper === 'GB') return 'uk';
    return upper.toLowerCase();
};

export const RegionProvider = ({ children }) => {
    const currencyCtx = useContext(CurrencyContext);
    const [countryCode, setCountryCode] = useState(detectInitialCountryCode);
    const [language, setLanguageState] = useState(() => detectInitialLanguage(detectInitialCountryCode()));
    const [geoResolved, setGeoResolved] = useState(() => {
        if (typeof window === 'undefined') return true;
        const host = window.location.hostname.toLowerCase();
        return host === 'localhost' || host === '127.0.0.1' || Boolean(localStorage.getItem('books_auth_token'));
    });

    const activeCountry = useMemo(
        () => SUPPORTED_COUNTRIES.find((c) => c.code === countryCode) || SUPPORTED_COUNTRIES[0],
        [countryCode]
    );

    const activeLanguage = useMemo(
        () => SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0],
        [language]
    );

    useEffect(() => {
        setCookie('cliks_country', activeCountry.code);
        setCookie('cliks_region', activeCountry.region);
        setCookie('cliks_lang', activeLanguage.code);
        if (typeof document !== 'undefined') {
            document.documentElement.lang = activeLanguage.code;
        }
        if (currencyCtx?.setCurrency) {
            currencyCtx.setCurrency(activeCountry.currency);
        }
    }, [activeCountry, activeLanguage]);

    useEffect(() => {
        if (typeof window === 'undefined') return undefined;
        const onRegionSynced = (e) => {
            const detail = e?.detail || {};
            const targetCountry =
                SUPPORTED_COUNTRIES.find((c) => c.code === detail.country) ||
                SUPPORTED_COUNTRIES.find((c) => c.code === detail.region) ||
                SUPPORTED_COUNTRIES.find((c) => c.region === detail.region);
            if (targetCountry) {
                setCountryCode(targetCountry.code);
            }
            if (detail.language && SUPPORTED_LANGUAGES.some((l) => l.code === detail.language)) {
                setLanguageState(detail.language);
            }
        };
        window.addEventListener('cliks:region-synced', onRegionSynced);
        return () => window.removeEventListener('cliks:region-synced', onRegionSynced);
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return undefined;
        // Skip server GeoIP override if user already has an authenticated session token
        if (typeof localStorage !== 'undefined' && localStorage.getItem('books_auth_token')) {
            return undefined;
        }
        const host = window.location.hostname.toLowerCase();
        if (host === 'localhost' || host === '127.0.0.1') {
            return undefined;
        }
        let baseUrl = config.api.baseUrl || `${window.location.origin}/api/v1`;
        if (!baseUrl.includes('/api/v1')) {
            baseUrl = baseUrl.endsWith('/') ? `${baseUrl}api/v1` : `${baseUrl}/api/v1`;
        }
        const controller = new AbortController();
        fetch(`${baseUrl.replace(/\/+$/, '')}/auth/detect-region`, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: controller.signal
        })
            .then((res) => (res.ok ? res.json() : null))
            .then((json) => {
                const geo = json?.data || json;
                if (!geo?.region) return;
                const matched =
                    SUPPORTED_COUNTRIES.find((c) => c.code === geo.country) ||
                    SUPPORTED_COUNTRIES.find((c) => c.code === geo.region) ||
                    SUPPORTED_COUNTRIES.find((c) => c.region === geo.region);
                if (matched) {
                    setCountryCode(matched.code);
                }
                if (!getCookie('cliks_lang') && geo.defaultLang && SUPPORTED_LANGUAGES.some((l) => l.code === geo.defaultLang)) {
                    setLanguageState(geo.defaultLang);
                }
            })
            .catch(() => {
                // Keep timezone/navigator fallback if offline
            })
            .finally(() => {
                setGeoResolved(true);
            });
        return () => controller.abort();
    }, []);

    const syncDisplayCountryFromSlug = useCallback((slug) => {
        const clean = (slug || '').replace(/^\/+/, '').toLowerCase();
        const mappedCode = SLUG_TO_COUNTRY[clean];
        if (!mappedCode) return false;
        const target = SUPPORTED_COUNTRIES.find((c) => c.code === mappedCode);
        if (!target) return false;
        setCountryCode(target.code);
        return true;
    }, []);

    const selectCountry = useCallback((nextCode, autoSwitchLang = true) => {
        const target = SUPPORTED_COUNTRIES.find((c) => c.code === nextCode);
        if (!target) return;
        setCountryCode(target.code);
        if (autoSwitchLang) {
            setLanguageState(target.defaultLang);
        }
    }, []);

    const selectLanguage = useCallback((nextLang) => {
        if (SUPPORTED_LANGUAGES.some((l) => l.code === nextLang)) {
            setLanguageState(nextLang);
        }
    }, []);

    const formatRegionalAmount = useCallback(
        (inrAmount) => {
            const converted = Math.round(Number(inrAmount || 0) * activeCountry.rateFromInr);
            try {
                return new Intl.NumberFormat(activeCountry.currency.locale, {
                    style: 'currency',
                    currency: activeCountry.currency.code,
                    maximumFractionDigits: 0
                }).format(converted);
            } catch {
                return `${activeCountry.currency.symbol}${converted.toLocaleString()}`;
            }
        },
        [activeCountry]
    );

    const buildOAuthState = useCallback(
        (baseState = 'cliks-business-auth-state') =>
            `${baseState}|region:${activeCountry.region}|country:${activeCountry.code}|lang:${activeLanguage.code}`,
        [activeCountry, activeLanguage]
    );

    const value = useMemo(
        () => ({
            region: activeCountry.region, // 'IN' | 'EU'
            regionSlug: getSlugForCountryCode(activeCountry.code),
            geoResolved,
            country: activeCountry,
            countryCode: activeCountry.code,
            language: activeLanguage.code,
            languageMeta: activeLanguage,
            currency: activeCountry.currency,
            taxLabel: activeCountry.taxLabel,
            isEurope: activeCountry.region === 'EU',
            isEU: activeCountry.region === 'EU',
            selectCountry,
            selectLanguage,
            syncDisplayCountryFromSlug,
            formatRegionalAmount,
            buildOAuthState,
            countries: SUPPORTED_COUNTRIES,
            languages: SUPPORTED_LANGUAGES
        }),
        [activeCountry, activeLanguage, geoResolved, selectCountry, selectLanguage, syncDisplayCountryFromSlug, formatRegionalAmount, buildOAuthState]
    );

    return <RegionContext.Provider value={value}>{children}</RegionContext.Provider>;
};

export const useRegion = () => {
    const ctx = useContext(RegionContext);
    if (!ctx) {
        throw new Error('useRegion must be used within a RegionProvider');
    }
    return ctx;
};

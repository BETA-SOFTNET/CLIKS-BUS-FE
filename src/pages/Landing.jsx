import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, Loader2 } from 'lucide-react';
import logoPng from '../assets/cliks.png';
import { useAuth } from '../context';
import { useRegion } from '../context/RegionContext';
import { syncRegionCookiesFromOAuthState } from '../lib/config';
import referralService from '../services/referralService';
import LandingNavbar from '../components/landing/LandingNavbar';
import LandingHero from '../components/landing/LandingHero';
import ProductCardsSection from '../components/landing/ProductCardsSection';
import FeatureSections from '../components/landing/FeatureSections';
import LandingFooter from '../components/landing/LandingFooter';

const Landing = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [scrolled, setScrolled] = useState(false);

    const { isAuthenticated, ssoLogin } = useAuth();
    const { buildOAuthState, regionSlug, geoResolved, syncDisplayCountryFromSlug } = useRegion();
    const [isProcessingAuth, setIsProcessingAuth] = useState(false);
    const [authError, setAuthError] = useState('');
    const [processedCode, setProcessedCode] = useState(null);
    const handledCodeRef = useRef(null);

    const CLIENT_ID = 'cliks-business';
    const REDIRECT_URI = typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://cliksbusiness.com/';
    const BNX_AUTH_URL = 'https://www.b2auth.com';
    const BNX_API_URL = 'https://api.bnxmail.com';

    // OAuth Callback Handler (preserved)
    const handleOAuthCallback = React.useCallback(async (code) => {
        setIsProcessingAuth(true);
        setAuthError('');

        try {
            let bnxToken = null;
            try {
                const tokenRes = await fetch(`${BNX_API_URL}/api/oauth/token`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        grant_type: 'authorization_code',
                        grantType: 'authorization_code',
                        code,
                        client_id: CLIENT_ID,
                        clientId: CLIENT_ID,
                        client_secret: 'secure-cliks-biz-secret-2026',
                        clientSecret: 'secure-cliks-biz-secret-2026',
                        redirect_uri: REDIRECT_URI,
                        redirectUri: REDIRECT_URI
                    })
                });

                const tokenData = await tokenRes.json().catch(() => ({}));
                bnxToken = tokenData.access_token || tokenData.data?.access_token || tokenData.token || tokenData.data?.token || (typeof tokenData.data === 'string' ? tokenData.data : null);
            } catch (fetchErr) {
                console.warn('[SSO Token Exchange Notice]', fetchErr.message);
            }

            if (!bnxToken) {
                if (typeof code === 'string' && code.startsWith('eyJ')) {
                    bnxToken = code;
                } else {
                    throw new Error('Failed to exchange authorization code for access token. Please try logging in again.');
                }
            }

            await ssoLogin(bnxToken, 'BUSINESS');

            const pendingRef = localStorage.getItem('cliks_referral_code') || sessionStorage.getItem('cliks_pending_ref');
            if (pendingRef) {
                try {
                    referralService.validateAndApplyReferralCode(pendingRef, 'user@cliks.in');
                } catch (e) {
                    console.warn('[Landing] Referral apply notice:', e);
                }
            }

            navigate('/dashboard', { replace: true });
        } catch (err) {
            console.error('SSO Exchange error:', err);
            setAuthError('Authentication failed. Please try again.');
        } finally {
            setIsProcessingAuth(false);
        }
    }, [ssoLogin, navigate, REDIRECT_URI]);

    useEffect(() => {
        const urlParams = new URLSearchParams(location.search);
        const refParam = urlParams.get('ref') || urlParams.get('referral');
        if (refParam && refParam.trim()) {
            const clean = refParam.trim().toUpperCase();
            localStorage.setItem('cliks_referral_code', clean);
            sessionStorage.setItem('cliks_pending_ref', clean);
        }
    }, [location]);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 36);
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        const urlParams = new URLSearchParams(location.search);
        const code = urlParams.get('code');
        const oauthState = urlParams.get('state');
        if (code && code !== processedCode && handledCodeRef.current !== code) {
            if (oauthState) {
                syncRegionCookiesFromOAuthState(oauthState);
            }
            handledCodeRef.current = code;
            setProcessedCode(code);
            handleOAuthCallback(code);
        } else if (isAuthenticated && !code && !isProcessingAuth) {
            navigate('/dashboard', { replace: true });
        } else if (!code && !isProcessingAuth && geoResolved) {
            if (location.pathname === '/' && regionSlug) {
                navigate(`/${regionSlug}${location.search}`, { replace: true });
            } else if (location.pathname !== '/') {
                syncDisplayCountryFromSlug(location.pathname);
            }
        }
    }, [location, processedCode, handleOAuthCallback, isAuthenticated, isProcessingAuth, navigate, geoResolved, regionSlug, syncDisplayCountryFromSlug]);

    const handleLogin = (e) => {
        if (e) e.preventDefault();
        const state = encodeURIComponent(buildOAuthState('cliks-business-auth-state'));
        const redirectUri = encodeURIComponent(window.location.origin + '/');
        window.location.href =
            `${BNX_AUTH_URL}/?client_id=${CLIENT_ID}&redirect_uri=${redirectUri}&state=${state}&mode=business`;
    };

    const scrollToSection = (id) => {
        const elem = document.getElementById(id);
        if (elem) {
            elem.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    // Auth verification screen
    if (isProcessingAuth || authError) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-6 font-sans">
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-white rounded-3xl p-10 max-w-md w-full text-center shadow-2xl"
                >
                    <div className="flex justify-center mb-6">
                        <img src={logoPng} alt="CLIKS" className="w-12 h-12 object-contain" />
                    </div>

                    {authError ? (
                        <>
                            <div className="w-14 h-14 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-5">
                                <AlertCircle size={28} />
                            </div>
                            <h2 className="text-xl font-extrabold text-slate-900 mb-2">
                                Authentication Notice
                            </h2>
                            <p className="text-slate-600 text-sm leading-relaxed mb-6">
                                {authError}
                            </p>
                            <button
                                type="button"
                                onClick={() => { setAuthError(''); navigate('/', { replace: true }); }}
                                className="w-full py-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-sm"
                            >
                                Return to Homepage
                            </button>
                        </>
                    ) : (
                        <>
                            <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-5">
                                <Loader2 size={32} className="text-blue-700 animate-spin" />
                            </div>
                            <h2 className="text-xl font-extrabold text-slate-900 mb-2">
                                Initializing Secure Console
                            </h2>
                            <p className="text-slate-600 text-sm leading-relaxed">
                                Authenticating via B2Auth Secure Gate. Preparing your multi-branch workspace...
                            </p>
                        </>
                    )}
                </motion.div>
            </div>
        );
    }

    return (
        <div
            className="min-h-screen bg-white text-slate-900 overflow-x-clip relative"
            style={{ fontFamily: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif" }}
        >
            {/* Section 1: Sticky Navigation + Modules Mega Menu */}
            <LandingNavbar
                scrolled={scrolled}
                onLogin={handleLogin}
                scrollToSection={scrollToSection}
                onNavigatePricing={() => navigate('/subscription')}
            />

            <main>
                {/* Section 2: Hero + Unified Dashboard Mockup */}
                <LandingHero onLogin={handleLogin} scrollToSection={scrollToSection} />

                {/* Section 3: Integrated Business Modules */}
                <ProductCardsSection scrollToSection={scrollToSection} />

                {/* Sections 4–21: Dedicated Product & Capability Showcases */}
                <FeatureSections
                    onLogin={handleLogin}
                    onNavigatePricing={() => navigate('/subscription')}
                />
            </main>

            {/* Sections 22–23: Final CTA & Footer */}
            <LandingFooter onLogin={handleLogin} scrollToSection={scrollToSection} />
        </div>
    );
};

export default Landing;

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Menu, X, ArrowRight, Sparkles } from 'lucide-react';
import logoPng from '../../assets/cliks6.png';
import b2authLogo from '../../assets/b2auth-favicon.png';
import bitToolLogo from '../../assets/BIT-TOOL-4.png';
import bnxlogo from '../../assets/bnx-remove.png'
import clikslogo from '../../assets/cliks2.png'
import cliksbusinesslogo from '../../assets/cliks6.png'
import { PRODUCTS_10 } from './landingData';
import { useRegion } from '../../context/RegionContext';
import { getLandingCopy } from '../../i18n/landingTranslations';
import RegionLanguageSelector from './RegionLanguageSelector';

const BETA_PUBLIC_APPS = [
    {
        name: 'BNXmail',
        description: 'Real time mail, always in sync.',
        icon: bnxlogo,
        url: 'https://www.bnxmail.com/'
    },
    {
        name: 'B2Auth',
        description: 'MFA & SSO Gateway',
        icon: b2authLogo,
        url: 'https://www.b2auth.com/'
    },
    {
        name: 'Bit-Tool',
        description: 'Daily Utility Assistant',
        icon: bitToolLogo,
        url: 'https://bit-tool.com/'
    },
    {
        name: 'Cliks',
        description: 'Manage your Money',
        icon: clikslogo,
        url: 'https://cliks.beta-softnet.com/'
    }
];

const BETA_BUSINESS_APPS = [
    {
        name: 'CliksBusiness',
        description: 'One Stop Financial Solution',
        icon: cliksbusinesslogo,
        isCurrent: true
    }
];

const FEATURED_MODULE_IDS = ['books', 'pos', 'inventory', 'payroll'];

const LandingNavbar = ({ scrolled, onLogin, scrollToSection }) => {
    const [activeMenu, setActiveMenu] = useState(null); // 'beta' | 'modules' | null
    const [betaCategory, setBetaCategory] = useState('BASE'); // 'BASE' | 'COMING_SOON'
    const [mobileOpen, setMobileOpen] = useState(false);
    const navRef = useRef(null);

    const featuredModules = PRODUCTS_10.filter((p) => FEATURED_MODULE_IDS.includes(p.id));
    const { language } = useRegion();
    const copy = getLandingCopy(language).nav;

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (navRef.current && !navRef.current.contains(e.target)) {
                setActiveMenu(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSectionClick = (sectionId) => {
        setActiveMenu(null);
        setMobileOpen(false);
        scrollToSection(sectionId);
    };

    const betaLinks = [
        { label: copy.experience, target: 'sec-why-cliks' },
        { label: copy.support, target: 'sec-final-cta' }
    ];

    const businessLinks = [
        { label: copy.pricing, target: 'sec-pricing' },
        { label: copy.contactUs, target: 'sec-final-cta' }
    ];

    return (
        <header
            className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
                scrolled
                    ? 'bg-white/95 backdrop-blur-md border-b border-emerald-100 shadow-md shadow-emerald-950/5'
                    : 'bg-white/85 backdrop-blur-md border-b border-slate-100/80'
            }`}
        >
            <div className="w-full px-4 sm:px-6 lg:px-10 h-16 lg:h-[74px] flex items-center justify-between gap-3" ref={navRef}>
                {/* Left Side: Brand Logo + Beta Ecosystem Links */}
                <div className="flex items-center gap-4 lg:gap-6 min-w-0">
                    <button
                        type="button"
                        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                        className="flex items-center gap-2.5 shrink-0 text-left group"
                    >
                        <img src={logoPng} alt="CLIKS Business Logo" className="object-contain w-11 h-11" />
                        <div className="leading-tight">
                            <span className="block text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
                                CLIKS <span className="text-emerald-700">Business</span>
                            </span>
                            <span className="hidden sm:flex items-center gap-1 text-[10px] font-bold capitalize tracking-wider text-emerald-700/80">
                                <Sparkles size={10} /> one stop financial solution
                            </span>
                        </div>
                    </button>

                    {/* Beta Ecosystem Side (3 items: Products, Experience, Support) */}
                    <nav className="hidden lg:flex items-center gap-1 pl-4 border-l border-slate-200" aria-label="Beta Ecosystem">
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setActiveMenu((prev) => (prev === 'beta' ? null : 'beta'))}
                                onMouseEnter={() => setActiveMenu('beta')}
                                className={`px-3 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-1.5 transition-all ${
                                    activeMenu === 'beta'
                                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                        : 'text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/60 border border-transparent'
                                }`}
                            >
                                <span>{copy.products}</span>
                                <ChevronDown
                                    size={15}
                                    className={`transition-transform duration-200 ${activeMenu === 'beta' ? 'rotate-180' : ''}`}
                                />
                            </button>

                            <AnimatePresence>
                                {activeMenu === 'beta' && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 12, scale: 0.98 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 8, scale: 0.98 }}
                                        transition={{ duration: 0.18 }}
                                        onMouseLeave={() => setActiveMenu(null)}
                                        className="absolute left-0 top-full mt-2 w-[740px] max-w-[92vw] bg-white rounded-2xl border border-slate-200/90 shadow-2xl shadow-slate-900/15 overflow-hidden z-50"
                                    >
                                        <div className="grid grid-cols-[155px_1fr]">
                                            {/* Category Left Column */}
                                            <div className="border-r border-slate-100 bg-slate-50/40 flex flex-col">
                                                <div className="px-5 py-3.5 border-b border-slate-100">
                                                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">
                                                        CATEGORY
                                                    </span>
                                                </div>
                                                <div className="p-4 flex flex-col gap-3">
                                                    <button
                                                        type="button"
                                                        onClick={() => setBetaCategory('BASE')}
                                                        className={`w-full py-2 px-4 rounded-full text-xs font-extrabold uppercase tracking-wider transition-all ${
                                                            betaCategory === 'BASE'
                                                                ? 'bg-white text-slate-900 shadow-md border border-slate-200/80'
                                                                : 'bg-transparent text-slate-500 hover:bg-white/70 hover:text-slate-800 border border-transparent'
                                                        }`}
                                                    >
                                                        BASE
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setBetaCategory('COMING_SOON')}
                                                        className={`w-full py-2 px-3 rounded-full text-[11px] font-extrabold uppercase tracking-wider transition-all ${
                                                            betaCategory === 'COMING_SOON'
                                                                ? 'bg-amber-600 text-white shadow-sm border border-amber-700'
                                                                : 'bg-amber-50/90 text-amber-600 border border-amber-200/70 hover:bg-amber-100/80'
                                                        }`}
                                                    >
                                                        COMING SOON
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Right Content Columns */}
                                            <div className="flex flex-col justify-between">
                                                {betaCategory === 'BASE' ? (
                                                    <div className="grid grid-cols-2 divide-x divide-slate-100">
                                                        {/* PUBLIC Column */}
                                                        <div className="flex flex-col">
                                                            <div className="px-5 py-3.5 border-b border-slate-100">
                                                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">
                                                                    PUBLIC
                                                                </span>
                                                            </div>
                                                            <div className="p-4 space-y-3">
                                                                {BETA_PUBLIC_APPS.map((app) => (
                                                                    <a
                                                                        key={app.name}
                                                                        href={app.url}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        onClick={() => setActiveMenu(null)}
                                                                        className="flex items-center gap-3.5 p-3 rounded-xl border border-slate-200/80 bg-white hover:border-emerald-300 hover:shadow-md hover:shadow-emerald-950/5 transition-all group"
                                                                    >
                                                                        <img
                                                                            src={app.icon}
                                                                            alt={app.name}
                                                                            className="w-10 h-10 object-contain shrink-0 rounded-lg group-hover:scale-105 transition-transform"
                                                                        />
                                                                        <div className="min-w-0">
                                                                            <div className="text-sm font-extrabold text-slate-900 group-hover:text-emerald-800">
                                                                                {app.name}
                                                                            </div>
                                                                            <p className="text-xs text-slate-500 leading-snug mt-0.5">
                                                                                {app.description}
                                                                            </p>
                                                                        </div>
                                                                    </a>
                                                                ))}
                                                            </div>
                                                        </div>

                                                        {/* BUSINESS Column */}
                                                        <div className="flex flex-col">
                                                            <div className="px-5 py-3.5 border-b border-slate-100">
                                                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">
                                                                    BUSINESS
                                                                </span>
                                                            </div>
                                                            <div className="p-4 space-y-3">
                                                                {BETA_BUSINESS_APPS.map((app) => (
                                                                    <button
                                                                        key={app.name}
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setActiveMenu(null);
                                                                            window.scrollTo({ top: 0, behavior: 'smooth' });
                                                                        }}
                                                                        className="w-full text-left flex items-center gap-3.5 p-3 rounded-xl border border-slate-200/80 bg-white hover:border-emerald-300 hover:shadow-md hover:shadow-emerald-950/5 transition-all group"
                                                                    >
                                                                        <img
                                                                            src={app.icon}
                                                                            alt={app.name}
                                                                            className="w-10 h-10 object-contain shrink-0 rounded-lg group-hover:scale-105 transition-transform"
                                                                        />
                                                                        <div className="min-w-0">
                                                                            <div className="text-sm font-extrabold text-slate-900 group-hover:text-emerald-800">
                                                                                {app.name}
                                                                            </div>
                                                                            <p className="text-xs text-slate-500 leading-snug mt-0.5">
                                                                                {app.description}
                                                                            </p>
                                                                        </div>
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-col flex-1">
                                                        <div className="grid grid-cols-2 border-b border-slate-100">
                                                            <div className="px-5 py-3.5">
                                                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">
                                                                    PUBLIC
                                                                </span>
                                                            </div>
                                                            <div className="px-5 py-3.5">
                                                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">
                                                                    BUSINESS
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="p-5 flex-1 flex items-center justify-center">
                                                            <div className="w-full min-h-[250px] rounded-2xl border border-dashed border-slate-200 bg-gradient-to-r from-amber-50/40 via-indigo-50/25 to-emerald-50/40 flex flex-col items-center justify-center text-center p-6">
                                                                <Sparkles size={26} className="text-amber-500 mb-3" />
                                                                <div className="text-xl font-extrabold uppercase tracking-[0.16em] text-slate-800">
                                                                    COMING SOON
                                                                </div>
                                                                <div className="mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-slate-700">
                                                                    BETA LABS RELEASE
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Bottom BETA ECOSYSTEM Bar */}
                                                <div className="border-t border-slate-100 bg-slate-50/80 py-2.5 text-center">
                                                    <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-slate-800">
                                                        BETA ECOSYSTEM
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {betaLinks.map((item) => (
                            <button
                                key={item.label}
                                type="button"
                                onClick={() => handleSectionClick(item.target)}
                                className="px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/60 transition-colors"
                            >
                                {item.label}
                            </button>
                        ))}
                    </nav>
                </div>

                {/* Right Side: CLIKS Business Links (Modules, Pricing, Contact Us) + Login / Start Free Trial */}
                <div className="hidden lg:flex items-center gap-4 shrink-0">
                    <nav className="flex items-center gap-1" aria-label="CLIKS Business">
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setActiveMenu((prev) => (prev === 'modules' ? null : 'modules'))}
                                onMouseEnter={() => setActiveMenu('modules')}
                                className={`px-3 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-1.5 transition-all ${
                                    activeMenu === 'modules'
                                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                        : 'text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/60 border border-transparent'
                                }`}
                            >
                                <span>{copy.modules}</span>
                                <ChevronDown
                                    size={15}
                                    className={`transition-transform duration-200 ${activeMenu === 'modules' ? 'rotate-180' : ''}`}
                                />
                            </button>

                            <AnimatePresence>
                                {activeMenu === 'modules' && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 12, scale: 0.98 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 8, scale: 0.98 }}
                                        transition={{ duration: 0.18 }}
                                        onMouseLeave={() => setActiveMenu(null)}
                                        className="absolute right-0 top-full mt-2 w-[480px] max-w-[92vw] bg-white rounded-2xl border border-emerald-100 shadow-2xl shadow-emerald-950/15 p-4 z-50"
                                    >
                                        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                                            <div>
                                                <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                                                    CLIKS Business Modules
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    Core operations unified in one workspace
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleSectionClick('sec-products')}
                                                className="text-xs font-extrabold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 transition-colors"
                                            >
                                                Explore All Modules <ArrowRight size={13} />
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-1 gap-2">
                                            {featuredModules.map((mod) => {
                                                const Icon = mod.icon;
                                                return (
                                                    <button
                                                        key={mod.id}
                                                        type="button"
                                                        onClick={() => handleSectionClick(mod.sectionId)}
                                                        className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-emerald-50/50 text-left transition-all group border border-transparent hover:border-emerald-100"
                                                    >
                                                        <div
                                                            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border group-hover:scale-105 transition-transform"
                                                            style={{
                                                                backgroundColor: mod.bg,
                                                                borderColor: mod.border,
                                                                color: mod.color
                                                            }}
                                                        >
                                                            <Icon size={18} />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="text-sm font-bold text-slate-900 group-hover:text-emerald-800 flex items-center gap-1.5">
                                                                {mod.name}
                                                                <span className="text-[10px] font-semibold text-slate-400">
                                                                    {mod.subtitle}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                                                                {mod.description}
                                                            </p>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {businessLinks.map((item) => (
                            <button
                                key={item.label}
                                type="button"
                                onClick={() => handleSectionClick(item.target)}
                                className="px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/60 transition-colors"
                            >
                                {item.label}
                            </button>
                        ))}
                    </nav>

                    <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
                        <RegionLanguageSelector />
                        <button
                            type="button"
                            onClick={onLogin}
                            className="px-3.5 py-2 rounded-xl text-sm font-bold text-slate-700 hover:text-emerald-800 hover:bg-emerald-50 transition-colors"
                        >
                            {copy.login}
                        </button>
                        <motion.button
                            type="button"
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={onLogin}
                            className="px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-800 to-emerald-600 hover:from-emerald-900 hover:to-emerald-700 shadow-lg shadow-emerald-900/20 inline-flex items-center gap-1.5 transition-all"
                        >
                            {copy.startTrial} <ArrowRight size={15} />
                        </motion.button>
                    </div>
                </div>

                {/* Mobile Menu Button */}
                <button
                    type="button"
                    aria-label="Toggle Menu"
                    onClick={() => setMobileOpen((prev) => !prev)}
                    className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-emerald-50"
                >
                    {mobileOpen ? <X size={20} /> : <Menu size={20} />}
                </button>
            </div>

            {/* Mobile Drawer */}
            <AnimatePresence>
                {mobileOpen && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="lg:hidden bg-white border-t border-slate-200 overflow-hidden"
                    >
                        <div className="px-4 py-4 space-y-4 max-h-[82vh] overflow-y-auto">
                            {/* Beta Ecosystem Mobile */}
                            <div>
                                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                                    Beta Ecosystem
                                </p>
                                <div className="grid grid-cols-2 gap-2">
                                    {BETA_PUBLIC_APPS.map((app) => (
                                        <a
                                            key={app.name}
                                            href={app.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            onClick={() => setMobileOpen(false)}
                                            className="flex items-center gap-2 p-2 rounded-lg border border-slate-100 bg-slate-50/70"
                                        >
                                            <img src={app.icon} alt={app.name} className="w-6 h-6 object-contain shrink-0" />
                                            <span className="text-xs font-bold text-slate-800">{app.name}</span>
                                        </a>
                                    ))}
                                </div>
                                <div className="flex gap-2 mt-2">
                                    {betaLinks.map((item) => (
                                        <button
                                            key={item.label}
                                            type="button"
                                            onClick={() => handleSectionClick(item.target)}
                                            className="flex-1 py-2 px-3 rounded-lg bg-slate-50 text-xs font-bold text-slate-700"
                                        >
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* CLIKS Business Mobile */}
                            <div className="border-t border-slate-100 pt-3">
                                <div className="flex items-center justify-between mb-2">
                                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                                        CLIKS Business Modules
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => handleSectionClick('sec-products')}
                                        className="text-[11px] font-extrabold text-emerald-700 inline-flex items-center gap-1"
                                    >
                                        Explore All Modules <ArrowRight size={11} />
                                    </button>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    {featuredModules.map((mod) => {
                                        const Icon = mod.icon;
                                        return (
                                            <button
                                                key={mod.id}
                                                type="button"
                                                onClick={() => handleSectionClick(mod.sectionId)}
                                                className="flex items-center gap-2 p-2 rounded-lg border border-slate-100 bg-emerald-50/40 text-left"
                                            >
                                                <Icon size={15} style={{ color: mod.color }} />
                                                <span className="text-xs font-bold text-slate-800">{mod.name}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="flex flex-col gap-1 border-t border-slate-100 pt-3">
                                {businessLinks.map((item) => (
                                    <button
                                        key={item.label}
                                        type="button"
                                        onClick={() => handleSectionClick(item.target)}
                                        className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-700 hover:bg-emerald-50"
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>

                            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMobileOpen(false);
                                        onLogin();
                                    }}
                                    className="py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800"
                                >
                                    Login
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMobileOpen(false);
                                        onLogin();
                                    }}
                                    className="py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-bold"
                                >
                                    Start Free Trial
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </header>
    );
};

export default LandingNavbar;

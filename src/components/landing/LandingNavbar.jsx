import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Menu, X, ArrowRight, Sparkles } from 'lucide-react';
import logoPng from '../../assets/cliks6.png';
import { PRODUCTS_10 } from './landingData';

const LandingNavbar = ({ scrolled, onLogin, scrollToSection }) => {
    const [megaOpen, setMegaOpen] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const megaRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (megaRef.current && !megaRef.current.contains(e.target)) {
                setMegaOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleProductClick = (sectionId) => {
        setMegaOpen(false);
        setMobileOpen(false);
        scrollToSection(sectionId);
    };

    const navLinks = [
        { label: 'Features', target: 'sec-books' },
        { label: 'Solutions', target: 'sec-why-cliks' },
        { label: 'Pricing', target: 'sec-pricing' },
        { label: 'Resources', target: 'sec-reports' },
        { label: 'Contact Us', target: 'sec-final-cta' }
    ];

    return (
        <header
            className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
                scrolled
                    ? 'bg-white/95 backdrop-blur-md border-b border-emerald-100 shadow-md shadow-emerald-950/5'
                    : 'bg-white/80 backdrop-blur-md border-b border-slate-100/80'
            }`}
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 lg:h-[74px] flex items-center justify-between gap-4">
                <button
                    type="button"
                    onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                    className="flex items-center gap-2.5 shrink-0 text-left group"
                >
                    {/* <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center p-1.5 group-hover:scale-105 transition-transform">
                        <img src={logoPng} alt="CLIKS Business Logo" className="w-full h-full object-contain" />
                    </div> */}
                    <img src={logoPng} alt="CLIKS Business Logo" className="object-contain w-12 h-12" />
                    <div className="leading-tight">
                        <span className="block text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
                            CLIKS <span className="text-emerald-700">Business</span>
                        </span>
                        <span className="hidden sm:flex items-center gap-1 text-[10px] font-bold capitalize tracking-wider text-emerald-700/80">
                            <Sparkles size={10} /> one stop financial solution
                        </span>
                    </div>
                </button>

                {/* Desktop Nav */}
                <nav className="hidden lg:flex items-center gap-1" ref={megaRef}>
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setMegaOpen((prev) => !prev)}
                            onMouseEnter={() => setMegaOpen(true)}
                            className={`px-3.5 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-1.5 transition-all ${
                                megaOpen
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : 'text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/60 border border-transparent'
                            }`}
                        >
                            <span>Products</span>
                            <ChevronDown
                                size={15}
                                className={`transition-transform duration-200 ${megaOpen ? 'rotate-180' : ''}`}
                            />
                        </button>

                        <AnimatePresence>
                            {megaOpen && (
                                <motion.div
                                    initial={{ opacity: 0, y: 12, scale: 0.98 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 8, scale: 0.98 }}
                                    transition={{ duration: 0.18 }}
                                    onMouseLeave={() => setMegaOpen(false)}
                                    className="absolute left-0 top-full mt-2 w-[740px] max-w-[92vw] bg-white rounded-2xl border border-emerald-100 shadow-2xl shadow-emerald-950/15 p-5 z-50"
                                >
                                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                                        <div>
                                            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                                                CLIKS Business Ecosystem
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                10 integrated business solutions working together seamlessly
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleProductClick('sec-products')}
                                            className="text-xs font-bold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50"
                                        >
                                            View All 10 <ArrowRight size={13} />
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        {PRODUCTS_10.map((prod) => {
                                            const Icon = prod.icon;
                                            return (
                                                <button
                                                    key={prod.id}
                                                    type="button"
                                                    onClick={() => handleProductClick(prod.sectionId)}
                                                    className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-emerald-50/50 text-left transition-all group border border-transparent hover:border-emerald-100"
                                                >
                                                    <div
                                                        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border group-hover:scale-105 transition-transform"
                                                        style={{
                                                            backgroundColor: prod.bg,
                                                            borderColor: prod.border,
                                                            color: prod.color
                                                        }}
                                                    >
                                                        <Icon size={18} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="text-sm font-bold text-slate-900 group-hover:text-emerald-800 flex items-center gap-1.5">
                                                            {prod.name}
                                                            <span className="text-[10px] font-semibold text-slate-400">
                                                                {prod.subtitle.split(' ')[0]}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                                                            {prod.description}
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

                    {navLinks.map((item) => (
                        <button
                            key={item.label}
                            type="button"
                            onClick={() => scrollToSection(item.target)}
                            className="px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-emerald-800 hover:bg-emerald-50/60 transition-colors"
                        >
                            {item.label}
                        </button>
                    ))}
                </nav>

                {/* Desktop CTAs */}
                <div className="hidden lg:flex items-center gap-3 shrink-0">
                    <button
                        type="button"
                        onClick={onLogin}
                        className="px-4 py-2 rounded-xl text-sm font-bold text-slate-700 hover:text-emerald-800 hover:bg-emerald-50 transition-colors"
                    >
                        Login
                    </button>
                    <motion.button
                        type="button"
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={onLogin}
                        className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-800 to-emerald-600 hover:from-emerald-900 hover:to-emerald-700 shadow-lg shadow-emerald-900/20 inline-flex items-center gap-1.5 transition-all"
                    >
                        Start Free Trial <ArrowRight size={15} />
                    </motion.button>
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
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-2">
                                    10 Integrated Products
                                </p>
                                <div className="grid grid-cols-2 gap-2">
                                    {PRODUCTS_10.map((prod) => {
                                        const Icon = prod.icon;
                                        return (
                                            <button
                                                key={prod.id}
                                                type="button"
                                                onClick={() => handleProductClick(prod.sectionId)}
                                                className="flex items-center gap-2 p-2 rounded-lg border border-slate-100 bg-slate-50/70 text-left"
                                            >
                                                <Icon size={15} style={{ color: prod.color }} />
                                                <span className="text-xs font-bold text-slate-800">{prod.name}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="flex flex-col gap-1 border-t border-slate-100 pt-3">
                                {navLinks.map((item) => (
                                    <button
                                        key={item.label}
                                        type="button"
                                        onClick={() => {
                                            setMobileOpen(false);
                                            scrollToSection(item.target);
                                        }}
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
                                    Get Started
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

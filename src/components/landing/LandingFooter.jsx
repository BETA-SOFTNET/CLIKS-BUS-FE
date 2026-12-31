import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Mail, ShieldCheck } from 'lucide-react';
import logoPng from '../../assets/cliks6.png';
import { PRODUCTS_10 } from './landingData';
import { useRegion } from '../../context/RegionContext';
import { getLandingCopy } from '../../i18n/landingTranslations';

const LandingFooter = ({ onLogin, scrollToSection }) => {
    const { isEurope, language } = useRegion();
    const copy = getLandingCopy(language).footer;
    return (
        <>
            {/* SECTION 22 — Final CTA */}
            <section
                id="sec-final-cta"
                className="py-16 lg:py-24 bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 text-white relative overflow-hidden"
            >
                <motion.div
                    aria-hidden="true"
                    animate={{ scale: [1, 1.12, 1], opacity: [0.25, 0.4, 0.25] }}
                    transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
                    className="pointer-events-none absolute -top-20 right-0 w-[520px] h-[360px] rounded-full bg-emerald-500/25 blur-3xl"
                />
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5 }}
                    className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center"
                >
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-bold uppercase tracking-wider mb-5">
                        <ShieldCheck size={14} /> {isEurope ? copy.ctaBadgeEU : copy.ctaBadgeIN}
                    </span>
                    <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">
                        {copy.ctaTitle}
                    </h2>
                    <p className="mt-4 text-base sm:text-lg text-emerald-100/80 max-w-2xl mx-auto leading-relaxed">
                        {copy.ctaSubtitle}
                    </p>
                    <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                        <motion.button
                            type="button"
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={onLogin}
                            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm sm:text-base shadow-xl shadow-emerald-950/50 inline-flex items-center justify-center gap-2 transition-all"
                        >
                            {copy.ctaPrimary} <ArrowRight size={18} />
                        </motion.button>
                        <a
                            href="mailto:support@cliksbusiness.com?subject=CLIKS%20Business%20Sales%20Inquiry"
                            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all"
                        >
                            <Mail size={17} /> {copy.ctaSecondary}
                        </a>
                    </div>
                </motion.div>
            </section>

            {/* SECTION 23 — Footer */}
            <footer className="bg-slate-950 text-slate-300 pt-14 pb-10 border-t border-emerald-950">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-slate-800">
                        <div className="lg:col-span-4 space-y-4">
                            <div className="flex items-center gap-2.5">
                                <img src={logoPng} alt="CLIKS Business Logo" className="w-12 h-12 object-contain" />
                                <div>
                                    <span className="text-lg font-extrabold text-white block leading-tight">
                                        CLIKS Business
                                    </span>
                                    <span className="text-[11px] font-semibold text-emerald-400">
                                        All-in-One Business Ecosystem
                                    </span>
                                </div>
                            </div>
                            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-sm">
                                An all-in-one Indian business management platform combining accounting,
                                GST billing, POS, inventory, procurement, payroll, CRM, CA collaboration,
                                and marketing into one unified ecosystem.
                            </p>
                            <div className="text-xs text-slate-400 space-y-1">
                                <div>Contact: support@cliksbusiness.com</div>
                                <div>Website: cliksbusiness.com</div>
                            </div>
                        </div>

                        <div className="lg:col-span-4">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">
                                Business Modules
                            </h4>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                                {PRODUCTS_10.map((p) => (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => scrollToSection(p.sectionId)}
                                        className="text-left text-slate-400 hover:text-emerald-300 transition-colors"
                                    >
                                        CLIKS {p.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="lg:col-span-2">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">
                                Platform
                            </h4>
                            <ul className="space-y-2 text-xs">
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-books')}
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        Features
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-why-cliks')}
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        Solutions
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-pricing')}
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        Pricing
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-reports')}
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        Resources
                                    </button>
                                </li>
                            </ul>
                        </div>

                        <div className="lg:col-span-2">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">
                                Legal &amp; Access
                            </h4>
                            <ul className="space-y-2 text-xs">
                                <li>
                                    <button
                                        type="button"
                                        onClick={onLogin}
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        Login / Start Trial
                                    </button>
                                </li>
                                <li>
                                    <Link to="/privacy-policy" className="text-slate-400 hover:text-emerald-300">
                                        Privacy Policy
                                    </Link>
                                </li>
                                <li>
                                    <Link to="/terms-and-conditions" className="text-slate-400 hover:text-emerald-300">
                                        Terms and Conditions
                                    </Link>
                                </li>
                                <li>
                                    <a
                                        href="mailto:support@cliksbusiness.com"
                                        className="text-slate-400 hover:text-emerald-300"
                                    >
                                        Contact Us
                                    </a>
                                </li>
                            </ul>
                        </div>
                    </div>

                    <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
                        <span>© {new Date().getFullYear()} CLIKS Business. All rights reserved.</span>
                        <span>
                            {isEurope ? copy.builtForEU : copy.builtForIN} • Powered by{' '}
                            <a
                                href="https://beta-softnet.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-400 hover:text-blue-300 font-bold underline decoration-blue-400/50 underline-offset-4 transition-colors"
                            >
                                BETA
                            </a>
                        </span>
                    </div>
                </div>
            </footer>
        </>
    );
};

export default LandingFooter;

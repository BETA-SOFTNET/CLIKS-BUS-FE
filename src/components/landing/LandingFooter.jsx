import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, ShieldCheck } from 'lucide-react';
import logoPng from '../../assets/cliks.png';
import { PRODUCTS_10 } from './landingData';

const LandingFooter = ({ onLogin, scrollToSection }) => {
    return (
        <>
            {/* SECTION 22 — Final CTA */}
            <section
                id="sec-final-cta"
                className="py-16 lg:py-24 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white relative overflow-hidden"
            >
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-20 right-0 w-[500px] h-[350px] rounded-full bg-blue-500/20 blur-3xl"
                />
                <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-bold uppercase tracking-wider mb-5">
                        <ShieldCheck size={14} /> 10 Integrated Solutions • One Platform
                    </span>
                    <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
                        Ready to Simplify Your Entire Business?
                    </h2>
                    <p className="mt-4 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
                        Bring your accounting, inventory, procurement, payroll, POS, customer management,
                        and business operations together with CLIKS Business.
                    </p>
                    <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                        <button
                            type="button"
                            onClick={onLogin}
                            className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm sm:text-base shadow-lg shadow-blue-900/40 inline-flex items-center justify-center gap-2 transition-all"
                        >
                            Get Started <ArrowRight size={18} />
                        </button>
                        <a
                            href="mailto:support@cliksbusiness.com?subject=CLIKS%20Business%20Sales%20Inquiry"
                            className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all"
                        >
                            <Mail size={17} /> Contact Sales
                        </a>
                    </div>
                </div>
            </section>

            {/* SECTION 23 — Footer */}
            <footer className="bg-slate-950 text-slate-300 pt-14 pb-10 border-t border-slate-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-slate-800">
                        {/* Brand */}
                        <div className="lg:col-span-4 space-y-4">
                            <div className="flex items-center gap-2.5">
                                <img src={logoPng} alt="CLIKS Business Logo" className="w-9 h-9 object-contain" />
                                <div>
                                    <span className="text-lg font-extrabold text-white block leading-tight">
                                        CLIKS Business
                                    </span>
                                    <span className="text-[11px] font-semibold text-blue-400">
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

                        {/* 10 Products (2 columns) */}
                        <div className="lg:col-span-4">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">
                                10 Integrated Products
                            </h4>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                                {PRODUCTS_10.map((p) => (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => scrollToSection(p.sectionId)}
                                        className="text-left text-slate-400 hover:text-white transition-colors"
                                    >
                                        CLIKS {p.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Platform Links */}
                        <div className="lg:col-span-2">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">
                                Platform
                            </h4>
                            <ul className="space-y-2 text-xs">
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-books')}
                                        className="text-slate-400 hover:text-white"
                                    >
                                        Features
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-why-cliks')}
                                        className="text-slate-400 hover:text-white"
                                    >
                                        Solutions
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-pricing')}
                                        className="text-slate-400 hover:text-white"
                                    >
                                        Pricing
                                    </button>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('sec-reports')}
                                        className="text-slate-400 hover:text-white"
                                    >
                                        Resources
                                    </button>
                                </li>
                            </ul>
                        </div>

                        {/* Legal & Access */}
                        <div className="lg:col-span-2">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">
                                Legal &amp; Access
                            </h4>
                            <ul className="space-y-2 text-xs">
                                <li>
                                    <button
                                        type="button"
                                        onClick={onLogin}
                                        className="text-slate-400 hover:text-white"
                                    >
                                        Login / Start Trial
                                    </button>
                                </li>
                                <li>
                                    <Link to="/privacy-policy" className="text-slate-400 hover:text-white">
                                        Privacy Policy
                                    </Link>
                                </li>
                                <li>
                                    <Link to="/terms-and-conditions" className="text-slate-400 hover:text-white">
                                        Terms and Conditions
                                    </Link>
                                </li>
                                <li>
                                    <a
                                        href="mailto:support@cliksbusiness.com"
                                        className="text-slate-400 hover:text-white"
                                    >
                                        Contact Us
                                    </a>
                                </li>
                            </ul>
                        </div>
                    </div>

                    <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
                        <span>© {new Date().getFullYear()} CLIKS Business. All rights reserved.</span>
                        <span>Built for Indian Businesses • Powered by B2Auth</span>
                    </div>
                </div>
            </footer>
        </>
    );
};

export default LandingFooter;

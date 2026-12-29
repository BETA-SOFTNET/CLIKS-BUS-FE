import React from 'react';
import { motion } from 'framer-motion';
import {
    ArrowRight,
    Layers,
    Building2,
    ShieldCheck,
    BarChart3,
    CheckCircle2,
    TrendingUp,
    TrendingDown,
    Package,
    GitBranch
} from 'lucide-react';

const HERO_HIGHLIGHTS = [
    { icon: Layers, text: '10 Integrated Business Solutions' },
    { icon: CheckCircle2, text: 'Complete Business Management' },
    { icon: Building2, text: 'Multi-Branch Management' },
    { icon: ShieldCheck, text: 'GST-Ready Operations' },
    { icon: BarChart3, text: 'Smart Business Analytics' }
];

const LandingHero = ({ onLogin, scrollToSection }) => {
    return (
        <section className="relative pt-24 pb-16 lg:pt-32 lg:pb-24 overflow-hidden bg-gradient-to-b from-blue-50/70 via-white to-slate-50/60">
            {/* Subtle background decorative glows */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] h-[420px] rounded-full bg-blue-200/25 blur-3xl"
            />

            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Centered Hero Copy */}
                <motion.div
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45 }}
                    className="max-w-4xl mx-auto text-center"
                >
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold mb-6">
                        <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                        India’s Unified 10-Solution Business Management Ecosystem
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-slate-900 leading-[1.12]">
                        One Platform. Every Business Operation.{' '}
                        <span className="text-blue-700">Simplified.</span>
                    </h1>

                    <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-3xl mx-auto">
                        Manage your entire business from one powerful platform. From accounting, GST billing,
                        inventory, procurement, and payroll to customer management and marketing — CLIKS Business
                        brings everything together.
                    </p>

                    {/* Highlight Pills */}
                    <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
                        {HERO_HIGHLIGHTS.map((item) => {
                            const Icon = item.icon;
                            return (
                                <span
                                    key={item.text}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 shadow-xs"
                                >
                                    <Icon size={14} className="text-blue-700 shrink-0" />
                                    {item.text}
                                </span>
                            );
                        })}
                    </div>

                    {/* Primary CTAs */}
                    <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                        <button
                            type="button"
                            onClick={onLogin}
                            className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-sm sm:text-base shadow-lg shadow-blue-700/25 inline-flex items-center justify-center gap-2 transition-all"
                        >
                            Get Started <ArrowRight size={18} />
                        </button>
                        <button
                            type="button"
                            onClick={() => scrollToSection('sec-products')}
                            className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all"
                        >
                            Explore All Products
                        </button>
                    </div>
                </motion.div>

                {/* Hero Interactive Unified Dashboard Mockup */}
                <motion.div
                    initial={{ opacity: 0, y: 28 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.12 }}
                    className="mt-12 lg:mt-16 rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10 overflow-hidden"
                >
                    {/* Browser Chrome Bar */}
                    <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-rose-400" />
                            <span className="w-3 h-3 rounded-full bg-amber-400" />
                            <span className="w-3 h-3 rounded-full bg-emerald-400" />
                            <span className="ml-3 text-xs font-medium text-slate-300 hidden sm:inline">
                                cliksbusiness.com/dashboard — Unified Workspace
                            </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-semibold">
                            <span className="px-2.5 py-1 rounded-md bg-blue-600/30 border border-blue-400/30 text-blue-200">
                                Branch: All Showrooms
                            </span>
                            <span className="px-2.5 py-1 rounded-md bg-emerald-600/30 border border-emerald-400/30 text-emerald-200 hidden sm:inline">
                                GST-Ready
                            </span>
                        </div>
                    </div>

                    {/* Mockup Body */}
                    <div className="p-4 sm:p-6 lg:p-7 bg-slate-50/70 space-y-5">
                        {/* Top KPI Row */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-white rounded-xl border border-slate-200 p-4">
                                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                                    <span>Total Revenue</span>
                                    <TrendingUp size={15} className="text-emerald-600" />
                                </div>
                                <div className="mt-2 text-2xl font-extrabold text-slate-900">₹48,92,400</div>
                                <div className="mt-1 text-[11px] font-semibold text-emerald-700">
                                    POS + B2B Sales Invoices
                                </div>
                            </div>

                            <div className="bg-white rounded-xl border border-slate-200 p-4">
                                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                                    <span>Total Expenses</span>
                                    <TrendingDown size={15} className="text-amber-600" />
                                </div>
                                <div className="mt-2 text-2xl font-extrabold text-slate-900">₹19,34,150</div>
                                <div className="mt-1 text-[11px] font-semibold text-slate-500">
                                    Procurement, Payroll &amp; OpEx
                                </div>
                            </div>

                            <div className="bg-white rounded-xl border border-slate-200 p-4">
                                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                                    <span>Profit Overview</span>
                                    <BarChart3 size={15} className="text-blue-700" />
                                </div>
                                <div className="mt-2 text-2xl font-extrabold text-blue-700">₹29,58,250</div>
                                <div className="mt-1 text-[11px] font-semibold text-blue-600">
                                    Net Operating Margin
                                </div>
                            </div>

                            <div className="bg-white rounded-xl border border-slate-200 p-4">
                                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                                    <span>Inventory Summary</span>
                                    <Package size={15} className="text-teal-700" />
                                </div>
                                <div className="mt-2 text-2xl font-extrabold text-slate-900">2,480 SKUs</div>
                                <div className="mt-1 text-[11px] font-semibold text-teal-700">
                                    Main Showroom + Warehouse
                                </div>
                            </div>
                        </div>

                        {/* Bottom Grid: Sales Analytics + Recent Transactions + Branch Performance */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                            {/* Sales Analytics */}
                            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4">
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="text-sm font-bold text-slate-900">Sales Analytics</h3>
                                    <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                                        Monthly Trend
                                    </span>
                                </div>
                                <div className="h-36 flex items-end justify-between gap-2 pt-4">
                                    {[38, 54, 48, 68, 62, 84, 76, 95].map((h, i) => (
                                        <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                                            <div
                                                className="w-full rounded-t-md bg-gradient-to-t from-blue-700 to-blue-400 transition-all"
                                                style={{ height: `${h}%` }}
                                            />
                                            <span className="text-[10px] font-semibold text-slate-400">
                                                {['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'][i]}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Recent Transactions */}
                            <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4">
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="text-sm font-bold text-slate-900">Recent Transactions</h3>
                                    <span className="text-[11px] font-semibold text-slate-500">Live Ledger</span>
                                </div>
                                <div className="space-y-2.5 text-xs">
                                    {[
                                        { id: 'INV-1048', label: 'POS Retail Bill (UPI)', amt: '+₹4,850', ok: true },
                                        { id: 'PO-0392', label: 'Vendor Purchase Bill', amt: '-₹28,400', ok: false },
                                        { id: 'INV-1047', label: 'B2B GST Tax Invoice', amt: '+₹64,900', ok: true },
                                        { id: 'PAY-0112', label: 'Monthly Payroll Run', amt: '-₹1,45,000', ok: false }
                                    ].map((tx) => (
                                        <div
                                            key={tx.id}
                                            className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100"
                                        >
                                            <div>
                                                <div className="font-bold text-slate-800">{tx.label}</div>
                                                <div className="text-[10px] text-slate-500">{tx.id}</div>
                                            </div>
                                            <span
                                                className={`font-extrabold ${
                                                    tx.ok ? 'text-emerald-700' : 'text-slate-700'
                                                }`}
                                            >
                                                {tx.amt}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Branch Performance */}
                            <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 p-4">
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="text-sm font-bold text-slate-900">Branch Performance</h3>
                                    <GitBranch size={14} className="text-blue-700" />
                                </div>
                                <div className="space-y-3 text-xs">
                                    {[
                                        { name: 'Main Showroom', pct: 86, val: '₹24.2L' },
                                        { name: 'City Center Branch', pct: 68, val: '₹15.8L' },
                                        { name: 'Wholesale Hub', pct: 52, val: '₹8.9L' }
                                    ].map((b) => (
                                        <div key={b.name}>
                                            <div className="flex justify-between font-semibold text-slate-700 mb-1">
                                                <span>{b.name}</span>
                                                <span className="text-slate-900 font-bold">{b.val}</span>
                                            </div>
                                            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                                <div
                                                    className="h-full rounded-full bg-blue-700"
                                                    style={{ width: `${b.pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </motion.div>
            </div>
        </section>
    );
};

export default LandingHero;

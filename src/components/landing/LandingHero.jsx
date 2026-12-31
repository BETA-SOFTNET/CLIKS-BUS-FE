import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useRegion } from '../../context/RegionContext';
import { getLandingCopy } from '../../i18n/landingTranslations';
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
    GitBranch,
    Sparkles,
    Receipt
} from 'lucide-react';

const HERO_HIGHLIGHTS = [
    { icon: Layers, text: 'All-in-One Business Management' },
    { icon: CheckCircle2, text: 'Complete Business Management' },
    { icon: Building2, text: 'Multi-Branch Management' },
    { icon: ShieldCheck, text: 'GST-Ready Operations' },
    { icon: BarChart3, text: 'Smart Business Analytics' }
];

const LandingHero = ({ onLogin, scrollToSection }) => {
    const heroRef = useRef(null);
    const { isEurope, language, formatRegionalAmount } = useRegion();
    const copy = getLandingCopy(language).hero;
    const { scrollYProgress } = useScroll({
        target: heroRef,
        offset: ['start start', 'end start']
    });

    const mockupY = useTransform(scrollYProgress, [0, 1], [0, 48]);
    const mockupScale = useTransform(scrollYProgress, [0, 0.7], [1, 0.97]);
    const floatBadgeLeftY = useTransform(scrollYProgress, [0, 1], [0, -36]);
    const floatBadgeRightY = useTransform(scrollYProgress, [0, 1], [0, 32]);

    return (
        <section
            ref={heroRef}
            className="relative pt-24 pb-16 lg:pt-32 lg:pb-24 overflow-hidden bg-gradient-to-b from-emerald-50/90 via-white to-slate-50/70"
        >
            {/* Animated Ambient Emerald Glows */}
            <motion.div
                aria-hidden="true"
                animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.5, 0.35] }}
                transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[920px] h-[440px] rounded-full bg-gradient-to-r from-emerald-200/45 via-teal-200/35 to-amber-100/40 blur-3xl"
            />

            {/* Subtle Grid Pattern */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.035]"
                style={{
                    backgroundImage:
                        'radial-gradient(#064E3B 1px, transparent 1px)',
                    backgroundSize: '28px 28px'
                }}
            />

            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Centered Hero Copy */}
                <motion.div
                    initial={{ opacity: 0, y: 22 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, ease: 'easeOut' }}
                    className="max-w-4xl mx-auto text-center"
                >
                    <motion.div
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.4, delay: 0.08 }}
                        className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-950 text-emerald-100 text-xs font-bold mb-6 shadow-md shadow-emerald-950/15"
                    >
                        <Sparkles size={13} className="text-amber-300" />
                        {isEurope ? copy.badgeEU : copy.badgeIN}
                    </motion.div>

                    <h1 className="text-3xl sm:text-5xl lg:text-[3.55rem] font-black tracking-tight text-slate-900 leading-[1.1]">
                        {copy.titlePrefix}{' '}
                        <span className="bg-gradient-to-r from-emerald-800 via-emerald-600 to-teal-600 bg-clip-text text-transparent">
                            {copy.titleHighlight}
                        </span>
                    </h1>

                    <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-3xl mx-auto">
                        {isEurope ? copy.subtitleEU : copy.subtitleIN}
                    </p>

                    {/* Staggered Highlight Pills */}
                    <motion.div
                        initial="hidden"
                        animate="show"
                        variants={{
                            hidden: {},
                            show: { transition: { staggerChildren: 0.06, delayChildren: 0.15 } }
                        }}
                        className="mt-7 flex flex-wrap items-center justify-center gap-2.5"
                    >
                        {HERO_HIGHLIGHTS.map((item) => {
                            const Icon = item.icon;
                            return (
                                <motion.span
                                    key={item.text}
                                    variants={{
                                        hidden: { opacity: 0, y: 10 },
                                        show: { opacity: 1, y: 0 }
                                    }}
                                    whileHover={{ y: -2, borderColor: '#10B981' }}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-emerald-100 text-xs font-bold text-slate-700 shadow-sm transition-colors"
                                >
                                    <Icon size={14} className="text-emerald-700 shrink-0" />
                                    {item.text === 'GST-Ready Operations' ? (isEurope ? copy.taxChipEU : copy.taxChipIN) : item.text}
                                </motion.span>
                            );
                        })}
                    </motion.div>

                    {/* Primary CTAs */}
                    <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                        <motion.button
                            type="button"
                            whileHover={{ scale: 1.03, y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={onLogin}
                            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-600 hover:from-emerald-900 hover:to-emerald-700 text-white font-bold text-sm sm:text-base shadow-xl shadow-emerald-900/25 inline-flex items-center justify-center gap-2 transition-all"
                        >
                            {copy.ctaPrimary} <ArrowRight size={18} />
                        </motion.button>
                        <motion.button
                            type="button"
                            whileHover={{ scale: 1.02, y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => scrollToSection('sec-products')}
                            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-white hover:bg-emerald-50/70 text-emerald-900 border border-emerald-200 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow-sm transition-all"
                        >
                            {copy.ctaSecondary}
                        </motion.button>
                    </div>
                </motion.div>

                {/* Scroll-Parallax Unified Dashboard Mockup with Floating Cards */}
                <div className="relative mt-14 lg:mt-16">
                    {/* Floating Left Pill (Desktop) */}
                    <motion.div
                        style={{ y: floatBadgeLeftY }}
                        initial={{ opacity: 0, x: -24 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.6, delay: 0.3 }}
                        className="hidden xl:flex items-center gap-2.5 absolute -left-5 top-16 z-20 bg-white border border-emerald-200 rounded-2xl px-4 py-3 shadow-xl shadow-emerald-950/10"
                    >
                        <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                            <Receipt size={18} />
                        </div>
                        <div className="text-left">
                            <div className="text-[11px] font-bold text-slate-500">
                                {isEurope ? 'Live EU VAT Invoice' : 'Live GST Invoice'}
                            </div>
                            <div className="text-xs font-extrabold text-emerald-800">
                                {isEurope ? 'VAT & Reverse Charge' : 'CGST + SGST Auto-Split'}
                            </div>
                        </div>
                    </motion.div>

                    {/* Floating Right Pill (Desktop) */}
                    <motion.div
                        style={{ y: floatBadgeRightY }}
                        initial={{ opacity: 0, x: 24 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.6, delay: 0.35 }}
                        className="hidden xl:flex items-center gap-2.5 absolute -right-5 bottom-16 z-20 bg-slate-900 text-white border border-slate-700 rounded-2xl px-4 py-3 shadow-xl"
                    >
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                            <Building2 size={18} />
                        </div>
                        <div className="text-left">
                            <div className="text-[11px] font-semibold text-slate-400">Multi-Branch Sync</div>
                            <div className="text-xs font-extrabold text-emerald-300">Showroom + Warehouse</div>
                        </div>
                    </motion.div>

                    <motion.div
                        style={{ y: mockupY, scale: mockupScale }}
                        initial={{ opacity: 0, y: 32 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.65, delay: 0.15 }}
                        className="rounded-2xl border border-emerald-200/80 bg-white shadow-2xl shadow-emerald-950/15 overflow-hidden"
                    >
                        {/* Browser Chrome Bar */}
                        <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 text-white px-4 py-3 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-2">
                                <span className="w-3 h-3 rounded-full bg-rose-400" />
                                <span className="w-3 h-3 rounded-full bg-amber-400" />
                                <span className="w-3 h-3 rounded-full bg-emerald-400" />
                                <span className="ml-3 text-xs font-medium text-emerald-100/80 hidden sm:inline">
                                    cliksbusiness.com/dashboard — Unified Workspace
                                </span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] font-semibold">
                                <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-200">
                                    Branch: All Showrooms
                                </span>
                                <span className="px-2.5 py-1 rounded-md bg-amber-500/20 border border-amber-400/30 text-amber-200 hidden sm:inline">
                                    10 Apps Active
                                </span>
                            </div>
                        </div>

                        {/* Mockup Body */}
                        <div className="p-4 sm:p-6 lg:p-7 bg-slate-50/80 space-y-5">
                            {/* Top KPI Row */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                {[
                                    {
                                        label: copy.totalRevenue,
                                        val: formatRegionalAmount(4892400),
                                        sub: 'POS + B2B Sales Invoices',
                                        icon: TrendingUp,
                                        accent: 'text-emerald-700',
                                        bg: 'bg-emerald-50'
                                    },
                                    {
                                        label: copy.totalExpenses,
                                        val: formatRegionalAmount(1934150),
                                        sub: 'Procurement, Payroll & OpEx',
                                        icon: TrendingDown,
                                        accent: 'text-amber-700',
                                        bg: 'bg-amber-50'
                                    },
                                    {
                                        label: copy.netProfit,
                                        val: formatRegionalAmount(2958250),
                                        sub: 'Net Operating Margin',
                                        icon: BarChart3,
                                        accent: 'text-teal-700',
                                        bg: 'bg-teal-50'
                                    },
                                    {
                                        label: copy.inventoryItems,
                                        val: '2,480 SKUs',
                                        sub: 'Main Showroom + Warehouse',
                                        icon: Package,
                                        accent: 'text-emerald-800',
                                        bg: 'bg-emerald-50'
                                    }
                                ].map((kpi, idx) => {
                                    const Icon = kpi.icon;
                                    return (
                                        <motion.div
                                            key={kpi.label}
                                            initial={{ opacity: 0, y: 12 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 0.25 + idx * 0.06 }}
                                            whileHover={{ y: -3 }}
                                            className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs"
                                        >
                                            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                                                <span>{kpi.label}</span>
                                                <span className={`w-7 h-7 rounded-lg ${kpi.bg} ${kpi.accent} flex items-center justify-center`}>
                                                    <Icon size={14} />
                                                </span>
                                            </div>
                                            <div className={`mt-2 text-2xl font-black ${kpi.accent === 'text-teal-700' ? 'text-emerald-800' : 'text-slate-900'}`}>
                                                {kpi.val}
                                            </div>
                                            <div className={`mt-1 text-[11px] font-semibold ${kpi.accent}`}>{kpi.sub}</div>
                                        </motion.div>
                                    );
                                })}
                            </div>

                            {/* Bottom Grid: Animated Sales Analytics + Recent Transactions + Branch Performance */}
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                                {/* Animated Sales Analytics */}
                                <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4">
                                    <div className="flex items-center justify-between mb-3">
                                        <h3 className="text-sm font-bold text-slate-900">Sales Analytics</h3>
                                        <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                                            Live Growth
                                        </span>
                                    </div>
                                    <div className="h-36 flex items-end justify-between gap-2 pt-4">
                                        {[38, 54, 48, 68, 62, 84, 76, 95].map((h, i) => (
                                            <div key={i} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                                                <motion.div
                                                    initial={{ height: 0 }}
                                                    animate={{ height: `${h}%` }}
                                                    transition={{ duration: 0.7, delay: 0.3 + i * 0.06, ease: 'easeOut' }}
                                                    className="w-full rounded-t-md bg-gradient-to-t from-emerald-800 via-emerald-600 to-teal-400"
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
                                        <span className="text-[11px] font-semibold text-emerald-700">Live Ledger</span>
                                    </div>
                                    <div className="space-y-2 text-xs">
                                        {[
                                            { id: 'INV-1048', label: 'POS Retail Bill (UPI)', amt: '+₹4,850', ok: true },
                                            { id: 'PO-0392', label: 'Vendor Purchase Bill', amt: '-₹28,400', ok: false },
                                            { id: 'INV-1047', label: 'B2B GST Tax Invoice', amt: '+₹64,900', ok: true },
                                            { id: 'PAY-0112', label: 'Monthly Payroll Run', amt: '-₹1,45,000', ok: false }
                                        ].map((tx) => (
                                            <div
                                                key={tx.id}
                                                className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100 hover:border-emerald-200 transition-colors"
                                            >
                                                <div>
                                                    <div className="font-bold text-slate-800">{tx.label}</div>
                                                    <div className="text-[10px] text-slate-500">{tx.id}</div>
                                                </div>
                                                <span className={`font-extrabold ${tx.ok ? 'text-emerald-700' : 'text-slate-700'}`}>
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
                                        <GitBranch size={14} className="text-emerald-700" />
                                    </div>
                                    <div className="space-y-3 text-xs">
                                        {[
                                            { name: 'Main Showroom', pct: 86, val: '₹24.2L' },
                                            { name: 'City Center Branch', pct: 68, val: '₹15.8L' },
                                            { name: 'Wholesale Hub', pct: 52, val: '₹8.9L' }
                                        ].map((b, idx) => (
                                            <div key={b.name}>
                                                <div className="flex justify-between font-semibold text-slate-700 mb-1">
                                                    <span>{b.name}</span>
                                                    <span className="text-slate-900 font-bold">{b.val}</span>
                                                </div>
                                                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                                    <motion.div
                                                        initial={{ width: 0 }}
                                                        animate={{ width: `${b.pct}%` }}
                                                        transition={{ duration: 0.8, delay: 0.4 + idx * 0.1 }}
                                                        className="h-full rounded-full bg-gradient-to-r from-emerald-800 to-emerald-500"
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
            </div>
        </section>
    );
};

export default LandingHero;

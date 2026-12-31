import React, { useState, useRef } from 'react';
import { motion, AnimatePresence, useScroll, useSpring, useMotionValueEvent } from 'framer-motion';
import {
    CheckCircle2,
    LayoutDashboard,
    Receipt,
    Users,
    ShoppingBag,
    Building2,
    BarChart3,
    Shield,
    ArrowRight,
    FileText,
    Sparkles
} from 'lucide-react';
import b2authPng from '../../assets/b2auth-favicon.png';
import bitToolPng from '../../assets/BIT-TOOL-4.png';
import cliksLogoPng from '../../assets/cliks6.png';
import { useRegion } from '../../context/RegionContext';
import { getLandingCopy } from '../../i18n/landingTranslations';
import {
    PAYMENTS_TOOLS,
    SUBSCRIPTION_TIERS,
    WHY_CHOOSE_BENEFITS
} from './landingData';
import {
    MockupFrame,
    PosMockup,
    InventoryWarehouseMockup,
    BarcodeMockup,
    FinanceAuditMockup,
    PermissionsMockup
} from './DashboardMockups';
import { CardDeal } from '../ui/CardDeal';

const FeatureList = ({ items, columns = 2 }) => (
    <ul className={`grid gap-2.5 ${columns === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        {items.map((item) => (
            <li key={item} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700 font-medium">
                <CheckCircle2 size={15} className="text-emerald-700 shrink-0 mt-0.5" />
                <span>{item}</span>
            </li>
        ))}
    </ul>
);

const SectionHeader = ({ badge, title, subtitle, align = 'center' }) => (
    <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45 }}
        className={align === 'center' ? 'max-w-3xl mx-auto text-center mb-10 lg:mb-12' : 'mb-6'}
    >
        {badge && (
            <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold uppercase tracking-wider mb-3">
                {badge}
            </span>
        )}
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">
            {title}
        </h2>
        {subtitle && (
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">{subtitle}</p>
        )}
    </motion.div>
);

const BOOKS_SUITE_CARDS = [
    {
        title: 'Smart Dashboard',
        sub: 'Real-time visibility across branches & Sub-IDs',
        icon: LayoutDashboard,
        items: [
            'Real-time revenue',
            'Expenses',
            'Receivables',
            'Payables',
            'Cash and bank summary',
            'Branch-level switching',
            'Sub-ID scoped dashboards'
        ]
    },
    {
        title: 'Sales & Invoicing',
        sub: 'B2B/B2C GST billing, orders, returns & exchanges',
        icon: Receipt,
        items: [
            'GST-compliant B2B and B2C invoices',
            'Customizable invoice templates',
            'Header, footer, logo, terms, and signature',
            'Live invoice preview',
            'Draft and hold invoices',
            'PDF downloads',
            'WhatsApp and email invoice sharing',
            'Sales orders',
            'Sales returns & Credit notes',
            'Product exchanges and replacements'
        ]
    },
    {
        title: 'Customer Management',
        sub: 'Udhaar ledger, credit limits & loyalty rewards',
        icon: Users,
        items: [
            'Customer directory',
            'GSTIN and PAN validation',
            'Customer credit limits',
            'Udhaar ledger',
            'Receivable aging reports',
            'Payment reminders',
            'Customer ledger statements',
            'Loyalty points & configurable earning rules',
            'Tier multipliers',
            'Loyalty redemption during POS billing'
        ]
    },
    {
        title: 'Purchases & Suppliers',
        sub: 'End-to-end PO, ITC, debit notes & vendor sync',
        icon: ShoppingBag,
        items: [
            'Purchase orders & incoming supplier orders',
            'Connected CLIKS Business buyer/supplier sync',
            'Purchase bills & vendor invoices',
            'Input Tax Credit (ITC) & landed costs',
            'Purchase returns & debit notes',
            'Product exchange, replacement & warranty tracking',
            'Supplier directory & GSTIN',
            'Supplier ledgers & payment history'
        ]
    }
];

const BOOKS_DEAL_CARDS = BOOKS_SUITE_CARDS.map((card) => {
    const Icon = card.icon;
    return {
        label: `${card.title}: ${card.sub}`,
        content: (
            <div
                className="h-full w-full p-4 flex flex-col justify-start gap-2.5 border"
                style={{
                    backgroundColor: 'var(--deal-bg, #ffffff)',
                    color: 'var(--deal-ink, #0f172a)',
                    borderColor: 'var(--deal-border, #e2e8f0)'
                }}
            >
                <div className="flex items-center gap-3">
                    <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: 'var(--deal-chip-bg, #ecfdf5)',
                            color: 'var(--deal-accent, #047857)'
                        }}
                    >
                        <Icon size={18} />
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-sm sm:text-base lg:text-lg font-extrabold leading-tight truncate">
                            {card.title}
                        </h3>
                        <p
                            className="text-[11px] sm:text-xs truncate"
                            style={{ color: 'var(--deal-mute, #64748b)' }}
                        >
                            {card.sub}
                        </p>
                    </div>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
                    {card.items.map((item) => (
                        <li
                            key={item}
                            className="flex items-start gap-1.5 text-[11px] sm:text-xs font-medium leading-snug"
                        >
                            <CheckCircle2
                                size={13}
                                className="shrink-0 mt-0.5"
                                style={{ color: 'var(--deal-accent, #047857)' }}
                            />
                            <span className="line-clamp-2">{item}</span>
                        </li>
                    ))}
                </ul>
            </div>
        )
    };
});

const ScrollVisualCard = ({ children }) => (
    <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="w-full"
    >
        {children}
    </motion.div>
);

const StickyShowcase = ({
    id,
    bg = 'bg-white',
    reverse = false,
    badge,
    title,
    subtitle,
    textColSpan = 'lg:col-span-5',
    visualColSpan = 'lg:col-span-7',
    textContent,
    visualContent
}) => (
    <section id={id} className={`py-20 lg:py-28 ${bg} border-t border-slate-100`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
                <div
                    className={`${textColSpan} lg:sticky lg:top-24 ${
                        reverse ? 'order-1 lg:order-2' : ''
                    }`}
                >
                    <SectionHeader align="left" badge={badge} title={title} subtitle={subtitle} />
                    {textContent}
                </div>
                <div
                    className={`${visualColSpan} space-y-8 ${
                        reverse ? 'order-2 lg:order-1' : ''
                    }`}
                >
                    {visualContent}
                </div>
            </div>
        </div>
    </section>
);

const PEOPLE_PAYROLL_TABS = [
    {
        id: 'people',
        label: 'People / Staff Management',
        badge: 'HR & Sub-IDs',
        title: 'Employee Directory, Attendance & Role Access',
        description: 'Organize staff profiles, track daily attendance, and assign module-level permissions with owner-controlled Sub-IDs.',
        items: [
            'Employee directory',
            'Staff management',
            'Attendance tracking',
            'Employee roles & role-based access',
            'Staff Sub-ID management'
        ],
        previewTitle: 'Active Staff & Sub-IDs',
        previewRows: [
            { name: 'Arun K. • Store Cashier', meta: 'POS + Billing Access', status: 'Present' },
            { name: 'Priya S. • Inventory Lead', meta: 'Warehouse + Stock Access', status: 'Present' },
            { name: 'Karthik M. • Accounts', meta: 'Books + GST Read-Only', status: 'Sub-ID Active' }
        ]
    },
    {
        id: 'payroll',
        label: 'Payroll Management',
        badge: 'Salary & Payslips',
        title: 'Automated Salary Structures, Deductions & Payslips',
        description: 'Configure salary components, apply deductions cleanly, run monthly payroll batches, and generate employee payslips.',
        items: [
            'Salary structures',
            'Salary deductions',
            'Payroll processing & payroll runs',
            'Payslip generation'
        ],
        previewTitle: 'Monthly Payroll Run',
        previewRows: [
            { name: 'Basic + HRA + Allowances', meta: 'Structured Earnings', status: '₹1,84,000' },
            { name: 'Statutory & Custom Deductions', meta: 'Auto Calculated', status: '-₹12,400' },
            { name: 'Net Disbursal & Payslips', meta: 'Ready to Download', status: '₹1,71,600' }
        ]
    }
];

function PeoplePayrollInteractive() {
    const [activeTab, setActiveTab] = useState('people');
    const current = PEOPLE_PAYROLL_TABS.find((t) => t.id === activeTab) || PEOPLE_PAYROLL_TABS[0];

    return (
        <div className="bg-white rounded-3xl border border-emerald-100/90 shadow-lg shadow-emerald-950/5 p-5 sm:p-7">
            {/* Animated Pill Tab Switcher */}
            <div className="inline-flex p-1.5 rounded-2xl bg-slate-100 border border-slate-200/80 mb-6 flex-wrap gap-1">
                {PEOPLE_PAYROLL_TABS.map((tab) => {
                    const isActive = tab.id === activeTab;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`relative px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${
                                isActive ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            {isActive && (
                                <motion.span
                                    layoutId="people-payroll-pill"
                                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-600 shadow-md"
                                />
                            )}
                            <span className="relative z-10">{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            <AnimatePresence mode="wait">
                <motion.div
                    key={current.id}
                    initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                >
                    <div className="lg:col-span-6 space-y-4">
                        <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold uppercase tracking-wider">
                            {current.badge}
                        </span>
                        <h3 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
                            {current.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                            {current.description}
                        </p>
                        <FeatureList items={current.items} />
                    </div>
                    <div className="lg:col-span-6">
                        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 sm:p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                                    {current.previewTitle}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full bg-white border border-emerald-200 text-[10px] font-bold text-emerald-700">
                                    Live Preview
                                </span>
                            </div>
                            <div className="space-y-2.5">
                                {current.previewRows.map((row, idx) => (
                                    <motion.div
                                        key={row.name}
                                        initial={{ opacity: 0, x: 12 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: idx * 0.07, duration: 0.25 }}
                                        className="flex items-center justify-between gap-3 bg-white rounded-xl border border-slate-200/80 p-3 shadow-sm"
                                    >
                                        <div>
                                            <div className="text-xs sm:text-sm font-bold text-slate-900">{row.name}</div>
                                            <div className="text-[11px] text-slate-500">{row.meta}</div>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-extrabold shrink-0">
                                            {row.status}
                                        </span>
                                    </motion.div>
                                ))}
                            </div>
                        </div>
                    </div>
                </motion.div>
            </AnimatePresence>
        </div>
    );
}

function SpotlightBentoCard({ id, badge, badgeCls, glowColor, title, description, items, delay = 0 }) {
    const [mouse, setMouse] = useState({ x: 0, y: 0 });
    const [hovered, setHovered] = useState(false);

    const handleMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setMouse({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    };

    return (
        <motion.div
            id={id}
            onMouseMove={handleMove}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            initial={{ opacity: 0, y: 28, rotateX: 8, scale: 0.96 }}
            whileInView={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ y: -6, transition: { type: 'spring', stiffness: 320, damping: 22 } }}
            className="relative overflow-hidden bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 p-6 shadow-sm hover:shadow-xl hover:shadow-emerald-950/10 transition-shadow duration-300"
            style={{ transformPerspective: 900 }}
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                style={{
                    opacity: hovered ? 1 : 0,
                    background: `radial-gradient(260px circle at ${mouse.x}px ${mouse.y}px, ${glowColor}, transparent 75%)`
                }}
            />
            <div className="relative z-10">
                <span className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-bold uppercase mb-3 ${badgeCls}`}>
                    {badge}
                </span>
                <h3 className="text-xl font-extrabold text-slate-900 mb-2">{title}</h3>
                <p className="text-xs text-slate-600 mb-4 leading-relaxed">{description}</p>
                <FeatureList columns={1} items={items} />
            </div>
        </motion.div>
    );
}

const CONNECTED_TOOL_PREVIEWS = {
    'biz-cashflow': {
        tag: 'Cash in Hand & Bank Reconciliation',
        metricLabel: 'Linked Accounts',
        metricValue: 'Up to 10 Banks',
        rows: [
            { title: 'Main Operating Current A/c', sub: 'Auto-reconciled • Statement Matched', val: '+₹8,45,200', badge: 'Synced' },
            { title: 'Showroom Cash in Hand', sub: 'POS Drawer & Petty Cash', val: '₹64,500', badge: 'Live' }
        ]
    },
    'biz-gst': {
        tag: 'Automated Tax & E-Invoice Readiness',
        metricLabel: 'Filing Summaries',
        metricValue: 'GSTR-1 • 2 • 3B',
        rows: [
            { title: 'B2B & B2C Outward Supplies', sub: 'HSN/SAC Validated • Zero Mismatch', val: '₹1,42,800', badge: 'Ready' },
            { title: 'E-Invoice & E-Way Bill Queue', sub: 'IRN & QR Ready for Eligible B2B', val: '18 Invoices', badge: 'Verified' }
        ]
    },
    'biz-ledgers': {
        tag: 'Receivables, Payables & Credit Limits',
        metricLabel: 'Aging & Udhaar',
        metricValue: 'Real-Time Ledgers',
        bars: [
            { label: 'Current (0–30 Days)', pct: 68, amt: '₹4,12,000' },
            { label: 'Due (31–60 Days)', pct: 22, amt: '₹1,33,000' },
            { label: 'Overdue Reminders', pct: 10, amt: '₹60,500' }
        ]
    },
    'biz-procurement': {
        tag: 'Input Tax Credit & Supplier Sync',
        metricLabel: 'Eligible ITC',
        metricValue: '100% Tracked',
        rows: [
            { title: 'Incoming Supplier PO #409', sub: 'Connected CLIKS Business Vendor', val: '₹2,18,400', badge: 'Matched' },
            { title: 'Landed Cost & Debit Note', sub: 'Freight + Purchase Return Adjusted', val: '₹14,250', badge: 'Credited' }
        ]
    },
    'biz-payroll': {
        tag: 'Workforce Payroll & Branch Sub-IDs',
        metricLabel: 'Active Staff',
        metricValue: 'Role-Scoped',
        rows: [
            { title: 'Monthly Payroll Run', sub: 'Attendance, PF & TDS Calculated', val: '₹3,95,000', badge: 'Processed' },
            { title: 'POS & Inventory Sub-IDs', sub: 'Branch-Scoped Permissions', val: '12 Staff', badge: 'Active' }
        ]
    },
    'biz-audit': {
        tag: 'CA Collaboration & Period Locking',
        metricLabel: 'Audit Progress',
        metricValue: 'Phase 3 / 4',
        chips: ['Trial Balance', 'Profit & Loss', 'Balance Sheet', 'Period Lock', 'Document Checklist'],
        rows: [
            { title: 'FY Statutory Review', sub: 'Chartered Accountant Sign-Off Workspace', val: '94% Complete', badge: 'Locked' }
        ]
    }
};

const CONSTELLATION_POSITIONS = [
    { top: '6%', left: '6%' },                     // 0: Top-Left (People)
    { top: '2%', left: '50%', centerX: true },      // 1: Top-Center (Transaction)
    { top: '6%', right: '6%' },                    // 2: Top-Right (Segregation)
    { bottom: '6%', right: '6%' },                 // 3: Bottom-Right (Falc)
    { bottom: '2%', left: '50%', centerX: true },   // 4: Bottom-Center (Planner)
    { bottom: '6%', left: '6%' }                   // 5: Bottom-Left (Split & Collect)
];

const SPOKE_LINES = [
    { x1: '50%', y1: '50%', x2: '18%', y2: '18%' }, // 0: Top-Left
    { x1: '50%', y1: '50%', x2: '50%', y2: '14%' }, // 1: Top-Center
    { x1: '50%', y1: '50%', x2: '82%', y2: '18%' }, // 2: Top-Right
    { x1: '50%', y1: '50%', x2: '82%', y2: '82%' }, // 3: Bottom-Right
    { x1: '50%', y1: '50%', x2: '50%', y2: '86%' }, // 4: Bottom-Center
    { x1: '50%', y1: '50%', x2: '18%', y2: '82%' }  // 5: Bottom-Left
];

function ConnectedFinanceShowcase() {
    const sectionRef = useRef(null);
    const { language } = useRegion();
    const sec = getLandingCopy(language).sections || {};
    const [activeId, setActiveId] = useState(PAYMENTS_TOOLS[0].id);
    const activeIndex = Math.max(0, PAYMENTS_TOOLS.findIndex((t) => t.id === activeId));
    const activeTool = PAYMENTS_TOOLS[activeIndex] || PAYMENTS_TOOLS[0];
    const preview = CONNECTED_TOOL_PREVIEWS[activeTool.id] || CONNECTED_TOOL_PREVIEWS['biz-cashflow'];
    const ActiveIcon = activeTool.icon;

    const { scrollYProgress } = useScroll({
        target: sectionRef,
        offset: ['start start', 'end end']
    });

    const smoothProgress = useSpring(scrollYProgress, {
        stiffness: 140,
        damping: 26,
        restDelta: 0.001
    });

    useMotionValueEvent(smoothProgress, 'change', (latest) => {
        if (typeof window !== 'undefined' && window.innerWidth < 1024) return;
        const idx = Math.min(PAYMENTS_TOOLS.length - 1, Math.max(0, Math.floor(latest * PAYMENTS_TOOLS.length)));
        const nextTool = PAYMENTS_TOOLS[idx];
        if (nextTool && nextTool.id !== activeId) {
            setActiveId(nextTool.id);
        }
    });

    const handleSelectTool = (idx, toolId) => {
        setActiveId(toolId);
        if (typeof window !== 'undefined' && window.innerWidth >= 1024 && sectionRef.current) {
            const rect = sectionRef.current.getBoundingClientRect();
            const scrollable = Math.max(1, rect.height - window.innerHeight);
            const targetTop = window.scrollY + rect.top + scrollable * ((idx + 0.08) / PAYMENTS_TOOLS.length);
            window.scrollTo({ top: targetTop, behavior: 'smooth' });
        }
    };

    return (
        <section
            id="sec-payments"
            ref={sectionRef}
            className="relative bg-white text-slate-900 border-t border-slate-100 lg:h-[320svh]"
        >
            <div className="lg:sticky lg:top-0 lg:min-h-[100svh] lg:flex lg:flex-col lg:justify-center py-16 lg:py-10 overflow-hidden relative">
            {/* Paytm / PhonePe-style soft multi-color SVG gradient washes & floating perspective discs */}
            <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full"
                xmlns="http://www.w3.org/2000/svg"
            >
                <defs>
                    <radialGradient id="paytm-cyan-glow" cx="20%" cy="72%" r="48%">
                        <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.65" />
                        <stop offset="45%" stopColor="#A7F3D0" stopOpacity="0.32" />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                    </radialGradient>
                    <radialGradient id="paytm-peach-glow" cx="82%" cy="62%" r="48%">
                        <stop offset="0%" stopColor="#FED7AA" stopOpacity="0.68" />
                        <stop offset="50%" stopColor="#FDE68A" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                    </radialGradient>
                    <radialGradient id="paytm-top-mint" cx="50%" cy="10%" r="45%">
                        <stop offset="0%" stopColor="#D1FAE5" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="disc-peach" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#FDBA74" stopOpacity="0.55" />
                        <stop offset="100%" stopColor="#FED7AA" stopOpacity="0.15" />
                    </linearGradient>
                    <linearGradient id="disc-sky" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#A7F3D0" stopOpacity="0.15" />
                    </linearGradient>
                </defs>
                <rect width="100%" height="100%" fill="url(#paytm-cyan-glow)" />
                <rect width="100%" height="100%" fill="url(#paytm-peach-glow)" />
                <rect width="100%" height="100%" fill="url(#paytm-top-mint)" />
                {/* Floating perspective oval discs (Left Sky/Mint & Right Peach/Amber) */}
                <ellipse cx="9%" cy="22%" rx="26" ry="11" fill="url(#disc-sky)" />
                <ellipse cx="14%" cy="30%" rx="18" ry="8" fill="url(#disc-sky)" />
                <ellipse cx="6%" cy="36%" rx="22" ry="9" fill="url(#disc-peach)" />
                <ellipse cx="12%" cy="84%" rx="28" ry="12" fill="url(#disc-sky)" />
                <ellipse cx="90%" cy="20%" rx="28" ry="12" fill="url(#disc-peach)" />
                <ellipse cx="84%" cy="29%" rx="20" ry="8.5" fill="url(#disc-peach)" />
                <ellipse cx="93%" cy="35%" rx="22" ry="9" fill="url(#disc-sky)" />
                <ellipse cx="88%" cy="83%" rx="30" ry="12" fill="url(#disc-peach)" />
            </svg>

            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
                <motion.div
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.45 }}
                    className="max-w-5xl mx-auto text-center mb-4 lg:mb-5"
                >
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold uppercase tracking-wider mb-3">
                        {/* <Sparkles size={12} /> Payments &amp; Finance Suite */}
                    </span>
                    <h2 className="text-3xl sm:text-4xl lg:text-[42px] lg:whitespace-nowrap font-black text-slate-900 tracking-tight mt-5">
                        {sec.connectedPrefix || 'Your Business Finance,'}{' '}
                        <span className="text-emerald-700">{sec.connectedHighlight || 'Connected.'}</span>
                    </h2>
                    <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
                        {sec.connectedSubtitle ||
                            'Scroll to cycle through all six connected business finance & compliance engines orbiting one unified CLIKS Business core.'}
                    </p>
                </motion.div>

                {/* Desktop Orbital Constellation Hub */}
                <div className="hidden lg:block relative max-w-5xl mx-auto h-[540px]">
                    {/* Concentric orbital rings & animated SVG spokes */}
                    <svg className="pointer-events-none absolute inset-0 w-full h-full" aria-hidden="true">
                        <circle cx="50%" cy="50%" r="175" fill="none" stroke="rgba(16, 185, 129, 0.14)" strokeWidth="1" strokeDasharray="5 5" />
                        <circle cx="50%" cy="50%" r="265" fill="none" stroke="rgba(4, 120, 87, 0.10)" strokeWidth="1" />
                        <motion.circle
                            cx="50%"
                            cy="50%"
                            r="265"
                            fill="none"
                            stroke="#059669"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            style={{ pathLength: smoothProgress, rotate: -152, transformOrigin: '50% 50%' }}
                        />
                        {SPOKE_LINES.map((line, i) => {
                            const isSelected = i === activeIndex;
                            return (
                                <g key={i}>
                                    <line
                                        x1={line.x1}
                                        y1={line.y1}
                                        x2={line.x2}
                                        y2={line.y2}
                                        stroke={isSelected ? '#059669' : 'rgba(148, 163, 184, 0.3)'}
                                        strokeWidth={isSelected ? 2.5 : 1.25}
                                        strokeDasharray={isSelected ? 'none' : '5 5'}
                                        style={{ transition: 'stroke 0.25s ease, stroke-width 0.25s ease' }}
                                    />
                                </g>
                            );
                        })}
                    </svg>

                    {/* 6 Floating Orbital Tool Nodes */}
                    {PAYMENTS_TOOLS.map((tool, idx) => {
                        const Icon = tool.icon;
                        const isActive = tool.id === activeId;
                        const pos = CONSTELLATION_POSITIONS[idx];
                        return (
                            <div
                                key={tool.id}
                                className={`absolute z-20 ${pos.centerX ? '-translate-x-1/2' : ''}`}
                                style={{
                                    top: pos.top,
                                    bottom: pos.bottom,
                                    left: pos.left,
                                    right: pos.right
                                }}
                            >
                                <motion.button
                                    type="button"
                                    onClick={() => handleSelectTool(idx, tool.id)}
                                    onMouseEnter={() => setActiveId(tool.id)}
                                    initial={{ opacity: 0, scale: 0.85 }}
                                    whileInView={{ opacity: 1, scale: 1 }}
                                    viewport={{ once: true }}
                                    transition={{ delay: idx * 0.06, type: 'spring', stiffness: 260, damping: 20 }}
                                    whileHover={{ scale: 1.06, y: -3 }}
                                    className={`flex items-center gap-3 px-4 py-3 rounded-full border transition-all whitespace-nowrap ${
                                        isActive
                                            ? 'bg-emerald-700 text-white border-emerald-800 shadow-xl shadow-emerald-900/25'
                                            : 'bg-white/95 text-slate-800 border-slate-200 hover:border-emerald-300 shadow-md shadow-slate-900/5'
                                    }`}
                                >
                                    <span
                                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                                            isActive ? 'bg-white/20 text-white' : 'bg-emerald-50'
                                        }`}
                                        style={!isActive ? { color: tool.color } : undefined}
                                    >
                                        <Icon size={17} />
                                    </span>
                                    <div className="text-left pr-1">
                                        <div className="text-sm font-extrabold leading-tight">{tool.name}</div>
                                        <div className={`text-[10.5px] font-semibold ${isActive ? 'text-emerald-100' : 'text-slate-400'}`}>
                                            {CONNECTED_TOOL_PREVIEWS[tool.id]?.metricValue}
                                        </div>
                                    </div>
                                </motion.button>
                            </div>
                        );
                    })}

                    {/* Central Circular Connected Hub (Clean Airy Dial) */}
                    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 w-[290px] h-[290px]">
                        {/* Soft multi-color outer halo */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-4 rounded-full opacity-80 blur-xl"
                            style={{
                                background: 'linear-gradient(135deg, rgba(16,185,129,0.28), rgba(56,189,248,0.22), rgba(251,146,60,0.26))'
                            }}
                        />
                        <div className="relative w-full h-full rounded-full bg-white/95 backdrop-blur-md border-2 border-emerald-200/90 shadow-2xl shadow-emerald-950/15 flex flex-col items-center justify-center text-center px-7 py-6 overflow-hidden">
                            <AnimatePresence mode="popLayout" initial={false}>
                                <motion.div
                                    key={activeTool.id}
                                    initial={{ opacity: 0, scale: 0.92 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.92 }}
                                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                    className="w-full flex flex-col items-center space-y-2.5"
                                >
                                    <div
                                        className="w-14 h-14 rounded-2xl text-white flex items-center justify-center shadow-lg"
                                        style={{
                                            background: `linear-gradient(135deg, ${activeTool.color}, #10b981)`
                                        }}
                                    >
                                        <ActiveIcon size={26} />
                                    </div>
                                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-700">
                                        {preview.tag}
                                    </span>
                                    <h3 className="text-2xl font-black text-slate-900 leading-none tracking-tight">
                                        {activeTool.name}
                                    </h3>
                                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 max-w-[24ch]">
                                        {activeTool.description}
                                    </p>
                                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-extrabold text-emerald-800">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        {preview.metricValue}
                                    </span>
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    </div>
                </div>

                {/* Clean Horizontal Live Strip Below Constellation */}
                <div className="hidden lg:block max-w-5xl mx-auto mt-3">
                    <AnimatePresence mode="popLayout" initial={false}>
                        <motion.div
                            key={activeTool.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.2 }}
                            className="flex flex-wrap items-center justify-center gap-2.5"
                        >
                            {preview.chips &&
                                preview.chips.map((chip) => (
                                    <span
                                        key={chip}
                                        className="px-3.5 py-1.5 rounded-full bg-white/95 border border-emerald-200/80 shadow-sm text-[11px] font-bold text-slate-800 whitespace-nowrap"
                                    >
                                        {chip}
                                    </span>
                                ))}
                            {preview.bars &&
                                preview.bars.map((bar) => (
                                    <div
                                        key={bar.label}
                                        className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/95 border border-emerald-200/80 shadow-sm text-[11px] whitespace-nowrap"
                                    >
                                        <span className="font-bold text-slate-700">{bar.label}</span>
                                        <span className="font-extrabold text-emerald-700">{bar.amt}</span>
                                    </div>
                                ))}
                            {preview.rows &&
                                preview.rows.map((row) => (
                                    <div
                                        key={row.title}
                                        className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 border border-emerald-200/80 shadow-sm text-[11px] whitespace-nowrap"
                                    >
                                        <span className="font-bold text-slate-900">{row.title}</span>
                                        <span className="text-slate-400">•</span>
                                        <span className="text-slate-500">{row.sub}</span>
                                        <span className="font-extrabold text-emerald-700">{row.val}</span>
                                    </div>
                                ))}
                        </motion.div>
                    </AnimatePresence>
                </div>

                {/* Mobile / Tablet Compact Pill Switcher + Hub */}
                <div className="lg:hidden space-y-5">
                    <div className="flex flex-wrap justify-center gap-2">
                        {PAYMENTS_TOOLS.map((tool) => {
                            const Icon = tool.icon;
                            const isActive = tool.id === activeId;
                            return (
                                <button
                                    key={tool.id}
                                    type="button"
                                    onClick={() => setActiveId(tool.id)}
                                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-extrabold border transition-all ${
                                        isActive
                                            ? 'bg-emerald-700 text-white border-emerald-800 shadow-md'
                                            : 'bg-white text-slate-700 border-slate-200'
                                    }`}
                                >
                                    <Icon size={14} />
                                    <span>{tool.name}</span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="rounded-3xl bg-white border border-emerald-200 p-5 shadow-xl space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center">
                                    <ActiveIcon size={18} />
                                </div>
                                <div>
                                    <div className="text-[10px] font-extrabold uppercase text-emerald-700">{preview.tag}</div>
                                    <h3 className="text-base font-black text-slate-900">{activeTool.name}</h3>
                                </div>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-extrabold">
                                {preview.metricValue}
                            </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{activeTool.description}</p>
                        {preview.rows && (
                            <div className="space-y-2">
                                {preview.rows.map((row) => (
                                    <div key={row.title} className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2">
                                        <div>
                                            <div className="text-xs font-bold text-slate-900">{row.title}</div>
                                            <div className="text-[10px] text-slate-500">{row.sub}</div>
                                        </div>
                                        <span className="text-xs font-extrabold text-emerald-700">{row.val}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
            </div>
        </section>
    );
}

const BRANCH_DEMO_DATA = [
    {
        id: 'main',
        name: 'Main Showroom',
        prefix: 'INV-MAIN-',
        stock: '1,420 items',
        rev: '₹24.2L',
        loyalty: 'Cross-Branch Active',
        util: 84
    },
    {
        id: 'anna',
        name: 'Anna Nagar Branch',
        prefix: 'INV-AN-',
        stock: '680 items',
        rev: '₹15.8L',
        loyalty: 'Synced Points',
        util: 68
    },
    {
        id: 'wh',
        name: 'Central Warehouse',
        prefix: 'WH-01',
        stock: '3,100 items',
        rev: 'Stock Hub',
        loyalty: 'Transfer Ready',
        util: 92
    }
];

function MultiBranchAccessCenter() {
    const [selectedBranch, setSelectedBranch] = useState('main');

    return (
        <section id="sec-branches" className="relative py-20 lg:py-28 bg-white border-t border-slate-100 overflow-hidden">
            {/* Subtle architectural top-to-bottom light wash */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-emerald-50/40 to-transparent"
            />

            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
                {/* PART 1: Multi-Branch Operations — Connected Horizontal Pipeline */}
                <div>
                    <SectionHeader
                        badge="Multi-Branch Operations"
                        title={getLandingCopy(useRegion().language).sections?.branchTitle || 'One Business. Multiple Branches. Complete Control.'}
                        subtitle={
                            getLandingCopy(useRegion().language).sections?.branchSubtitle ||
                            'Operate multiple showrooms and warehouses under one centralized roof with branch-level metrics and cross-branch customer loyalty.'
                        }
                    />

                    {/* Connected 3-Node Horizontal Pipeline */}
                    <div className="relative max-w-5xl mx-auto">
                        {/* Connecting dashed line on desktop */}
                        <div
                            aria-hidden="true"
                            className="hidden md:block absolute top-14 left-[16%] right-[16%] h-0.5 border-t-2 border-dashed border-emerald-200"
                        />

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                            {BRANCH_DEMO_DATA.map((br, idx) => {
                                const isSel = br.id === selectedBranch;
                                return (
                                    <motion.button
                                        key={br.id}
                                        type="button"
                                        onClick={() => setSelectedBranch(br.id)}
                                        initial={{ opacity: 0, y: 20 }}
                                        whileInView={{ opacity: 1, y: 0 }}
                                        viewport={{ once: true, amount: 0.2 }}
                                        transition={{ delay: idx * 0.08, duration: 0.4 }}
                                        whileHover={{ y: -5 }}
                                        className={`text-center rounded-3xl p-6 border transition-all bg-white ${
                                            isSel
                                                ? 'border-emerald-500 shadow-xl shadow-emerald-950/10 ring-2 ring-emerald-500/15'
                                                : 'border-slate-200 hover:border-emerald-300 shadow-sm'
                                        }`}
                                    >
                                        <div
                                            className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center mb-4 border transition-colors ${
                                                isSel
                                                    ? 'bg-emerald-700 text-white border-emerald-800 shadow-md'
                                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            }`}
                                        >
                                            <Building2 size={21} />
                                        </div>
                                        <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-700">
                                            {br.loyalty}
                                        </div>
                                        <h3 className="text-lg font-black text-slate-900 mt-1">{br.name}</h3>
                                        <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                                            <span className="font-bold text-slate-500">{br.prefix}</span>
                                            <span className="font-bold text-slate-700">{br.stock}</span>
                                            <span className="font-extrabold text-emerald-700">{br.rev}</span>
                                        </div>
                                    </motion.button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Clean Unboxed Feature Columns */}
                    <div className="max-w-4xl mx-auto mt-10 grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-3">
                        {[
                            'Create multiple showroom branches',
                            'Branch-specific stock',
                            'Branch-specific invoice prefixes',
                            'Branch-level dashboard',
                            'Cross-branch customer loyalty',
                            'Separate warehouse management',
                            'Centralized business overview',
                            'Branch-level performance tracking'
                        ].map((item) => (
                            <div key={item} className="flex items-start gap-2 text-xs font-semibold text-slate-700">
                                <CheckCircle2 size={14} className="text-emerald-700 shrink-0 mt-0.5" />
                                <span>{item}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* PART 2: Access & Sub-IDs — Full-Width Centered Showcase */}
                <div className="pt-16 border-t border-slate-100">
                    <SectionHeader
                        badge="Access & Sub-IDs"
                        title={getLandingCopy(useRegion().language).sections?.subIdTitle || 'Give Every Team Member the Right Access.'}
                        subtitle={
                            getLandingCopy(useRegion().language).sections?.subIdSubtitle ||
                            'Create dedicated staff Sub-IDs with owner-controlled module-by-module permissions.'
                        }
                    />

                    <motion.div
                        initial={{ opacity: 0, y: 24, scale: 0.98 }}
                        whileInView={{ opacity: 1, y: 0, scale: 1 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                        className="max-w-4xl mx-auto"
                    >
                        <PermissionsMockup />
                    </motion.div>

                    <div className="max-w-4xl mx-auto mt-8 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3">
                        {[
                            'Create multiple staff Sub-IDs',
                            'Module-wise access control',
                            'Dashboard, POS & Inventory permissions',
                            'Finance, HR & Reports permissions',
                            'Owner-controlled permissions',
                            'Restricted access based on employee roles'
                        ].map((item) => (
                            <div key={item} className="flex items-start gap-2 text-xs font-semibold text-slate-700">
                                <CheckCircle2 size={14} className="text-emerald-700 shrink-0 mt-0.5" />
                                <span>{item}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}

const BILLING_MODES = [
    {
        id: 'annual',
        label: 'Flexible Subscriptions',
        note: 'Start with Trial or Free and add optional feature packs anytime.'
    },
    {
        id: 'fy',
        label: 'Indian Financial Year (Apr–Mar)',
        note: 'Align your subscription renewal cleanly to April 1st with exact day calculation.'
    },
    {
        id: 'prorata',
        label: 'Pro-Rata Mid-Cycle Upgrade',
        note: 'Upgrade mid-term and pay only the remaining-days difference between plans.'
    }
];

function PricingShowcase({ onLogin, onNavigatePricing }) {
    const [billingMode, setBillingMode] = useState('annual');
    const activeBilling = BILLING_MODES.find((b) => b.id === billingMode) || BILLING_MODES[0];

    return (
        <section id="sec-pricing" className="relative py-20 lg:py-28 bg-gradient-to-b from-white via-emerald-50/25 to-white border-t border-slate-100 overflow-hidden">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <SectionHeader
                    badge="Subscriptions & Add-ons"
                    title={getLandingCopy(useRegion().language).sections?.plansTitle || 'Flexible Plans That Grow With Your Business.'}
                    subtitle={
                        useRegion().isEU
                            ? getLandingCopy(useRegion().language).sections?.plansSubtitleEU
                            : getLandingCopy(useRegion().language).sections?.plansSubtitleIN
                    }
                />

                {/* Interactive Billing Cycle Mode Switcher */}
                <div className="flex flex-col items-center mb-10 space-y-3">
                    <div className="inline-flex flex-wrap justify-center gap-1.5 p-1.5 rounded-2xl bg-slate-100 border border-slate-200/80">
                        {BILLING_MODES.map((mode) => {
                            const isActive = mode.id === billingMode;
                            return (
                                <button
                                    key={mode.id}
                                    type="button"
                                    onClick={() => setBillingMode(mode.id)}
                                    className={`relative px-4 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                                        isActive ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    {isActive && (
                                        <motion.span
                                            layoutId="pricing-mode-pill"
                                            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                                            className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-600 shadow-sm"
                                        />
                                    )}
                                    <span className="relative z-10">{mode.label}</span>
                                </button>
                            );
                        })}
                    </div>
                    <AnimatePresence mode="popLayout" initial={false}>
                        <motion.p
                            key={activeBilling.id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.2 }}
                            className="text-xs sm:text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-1.5 rounded-full text-center"
                        >
                            {activeBilling.note}
                        </motion.p>
                    </AnimatePresence>
                </div>

                {/* 6 Tier Cards with 3D Cascade & Featured Glow */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                    {SUBSCRIPTION_TIERS.map((tier, idx) => (
                        <motion.div
                            key={tier.name}
                            initial={{ opacity: 0, y: 26, scale: 0.95 }}
                            whileInView={{ opacity: 1, y: 0, scale: 1 }}
                            viewport={{ once: true, amount: 0.15 }}
                            transition={{ delay: idx * 0.06, duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                            whileHover={{ y: -8, transition: { type: 'spring', stiffness: 320, damping: 20 } }}
                            className={`relative rounded-2xl p-5 border flex flex-col justify-between transition-shadow duration-300 ${
                                tier.highlight
                                    ? 'border-emerald-500 bg-gradient-to-b from-emerald-50/90 to-white shadow-xl shadow-emerald-950/10 ring-1 ring-emerald-400/40'
                                    : 'border-slate-200 bg-white hover:border-emerald-300 hover:shadow-lg'
                            }`}
                        >
                            <div>
                                <span
                                    className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                        tier.highlight
                                            ? 'bg-emerald-700 text-white shadow-sm'
                                            : 'bg-slate-100 text-slate-600'
                                    }`}
                                >
                                    {tier.badge}
                                </span>
                                <h3 className="mt-3 text-lg font-black text-slate-900">{tier.name}</h3>
                                <p className="mt-2 text-xs text-slate-600 leading-relaxed">{tier.tagline}</p>
                            </div>
                            <button
                                type="button"
                                onClick={onNavigatePricing || onLogin}
                                className={`mt-5 w-full py-2.5 rounded-xl text-xs font-extrabold transition-all inline-flex items-center justify-center gap-1 group ${
                                    tier.highlight
                                        ? 'bg-gradient-to-r from-emerald-800 to-emerald-600 text-white hover:from-emerald-900 hover:to-emerald-700 shadow-md shadow-emerald-900/20'
                                        : 'bg-slate-100 text-slate-800 hover:bg-emerald-50 hover:text-emerald-800'
                                }`}
                            >
                                <span>View Plan Details</span>
                                <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
                            </button>
                        </motion.div>
                    ))}
                </div>

                <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: 0.2 }}
                    className="mt-8 bg-emerald-50/70 rounded-2xl border border-emerald-200 p-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs sm:text-sm font-semibold text-emerald-950"
                >
                    <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 size={15} className="text-emerald-700" /> Flexible Subscriptions &amp; Add-on Packs
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 size={15} className="text-emerald-700" /> Pro-Rata Mid-Cycle Upgrades
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 size={15} className="text-emerald-700" /> Indian Financial Year Cycle (April–March)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <FileText size={15} className="text-emerald-700" /> Instant PDF Tax Invoice Generation
                    </span>
                </motion.div>
            </div>
        </section>
    );
}

function EcosystemAndReportsSection() {
    const [exportType, setExportType] = useState('pdf');
    const [activeApp, setActiveApp] = useState('cliks');

    return (
        <section id="sec-reports" className="relative py-20 lg:py-28 bg-gradient-to-b from-slate-50 via-white to-emerald-50/30 border-t border-slate-100 overflow-hidden">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
                {/* SECTION 19 — B2Auth Connected Identity Flow (Horizontal Architectural Strip) */}
                <motion.div
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.18 }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-3xl bg-white border border-emerald-200/80 shadow-xl shadow-emerald-950/5 p-6 sm:p-10"
                >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                        <div className="lg:col-span-6 space-y-4">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold uppercase">
                                <Shield size={13} /> Connected Ecosystem
                            </span>
                            <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                                One Secure Identity Across the CLIKS Ecosystem.
                            </h3>
                            <p className="text-sm text-slate-600 leading-relaxed">
                                Access CLIKS Business and connected CLIKS ecosystem tools like Bit-Tool through centralized B2Auth single sign-on.
                            </p>
                            <FeatureList
                                columns={1}
                                items={[
                                    'B2Auth single sign-on',
                                    'Centralized authentication & secure access management',
                                    'CLIKS ecosystem integration',
                                    'Integrated CLIKS Business and Bit-Tool authentication'
                                ]}
                            />
                        </div>

                        {/* Interactive B2Auth SSO Visual Hub */}
                        <div className="lg:col-span-6">
                            <div className="relative rounded-2xl bg-gradient-to-br from-emerald-50/70 via-white to-slate-50 border border-emerald-100 p-6 flex flex-col items-center gap-5">
                                {/* Top B2Auth Master Node */}
                                <motion.div
                                    animate={{ boxShadow: ['0 0 0 0 rgba(16,185,129,0.2)', '0 0 0 12px rgba(16,185,129,0)', '0 0 0 0 rgba(16,185,129,0)'] }}
                                    transition={{ duration: 2.6, repeat: Infinity }}
                                    className="inline-flex items-center gap-3 px-5 py-3 rounded-2xl bg-white border-2 border-emerald-500 shadow-md"
                                >
                                    <img src={b2authPng} alt="B2Auth" className="w-7 h-7 object-contain" />
                                    <div>
                                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                                            Central Identity Gate
                                        </div>
                                        <div className="text-sm font-black text-slate-900">B2Auth Single Sign-On</div>
                                    </div>
                                </motion.div>

                                {/* Animated Connector Stem */}
                                <div className="w-full max-w-xs flex items-center justify-center relative h-6">
                                    <div className="w-px h-full bg-emerald-300" />
                                    <div className="absolute bottom-0 left-1/4 right-1/4 h-0.5 border-t-2 border-dashed border-emerald-300" />
                                </div>

                                {/* Connected Apps Switcher */}
                                <div className="grid grid-cols-2 gap-4 w-full">
                                    {[
                                        { id: 'cliks', name: 'CLIKS Business', desc: 'Books, POS, Inventory & Payroll', img: cliksLogoPng },
                                        { id: 'bittool', name: 'Bit-Tool', desc: 'Daily Utility Assistant', img: bitToolPng }
                                    ].map((app) => {
                                        const isSel = activeApp === app.id;
                                        return (
                                            <button
                                                key={app.id}
                                                type="button"
                                                onClick={() => setActiveApp(app.id)}
                                                onMouseEnter={() => setActiveApp(app.id)}
                                                className={`text-left p-4 rounded-2xl border transition-all flex items-center gap-3 ${
                                                    isSel
                                                        ? 'bg-emerald-700 text-white border-emerald-800 shadow-lg'
                                                        : 'bg-white text-slate-800 border-slate-200 hover:border-emerald-300'
                                                }`}
                                            >
                                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isSel ? 'bg-white' : 'bg-slate-50 border border-slate-100'}`}>
                                                    <img src={app.img} alt={app.name} className="w-6 h-6 object-contain" />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-xs font-extrabold truncate">{app.name}</div>
                                                    <div className={`text-[10.5px] truncate ${isSel ? 'text-emerald-100' : 'text-slate-500'}`}>
                                                        {app.desc}
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </motion.div>

                {/* SECTION 20 — Reports & Analytics (Animated Bar Chart + Export Format Switcher) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                    <motion.div
                        initial={{ opacity: 0, x: -24 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.5 }}
                        className="lg:col-span-6 order-2 lg:order-1"
                    >
                        <MockupFrame title="Business Intelligence &amp; Exports" badge="CSV + PDF">
                            <div className="space-y-4">
                                {/* Format Toggle */}
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="text-xs font-extrabold text-slate-700">Live Report Preview</span>
                                    <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1">
                                        {['pdf', 'csv'].map((fmt) => (
                                            <button
                                                key={fmt}
                                                type="button"
                                                onClick={() => setExportType(fmt)}
                                                className={`px-3 py-1 rounded-lg text-[11px] font-extrabold uppercase transition-all ${
                                                    exportType === fmt
                                                        ? 'bg-emerald-700 text-white shadow-sm'
                                                        : 'text-slate-600 hover:text-slate-900'
                                                }`}
                                            >
                                                {fmt} Statement
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Animated Bar Chart */}
                                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                                    <div className="flex items-end justify-between gap-3 h-28 pt-2">
                                        {[
                                            { label: 'Sales', h: 86, val: '₹18.4L' },
                                            { label: 'Purchase', h: 62, val: '₹11.2L' },
                                            { label: 'Stock Val', h: 74, val: '₹14.6L' },
                                            { label: 'GST Tax', h: 48, val: '₹2.8L' },
                                            { label: 'Aging', h: 36, val: '₹1.9L' }
                                        ].map((bar, i) => (
                                            <div key={bar.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                                                <span className="text-[10px] font-extrabold text-emerald-700">{bar.val}</span>
                                                <motion.div
                                                    initial={{ height: 0 }}
                                                    whileInView={{ height: `${bar.h}%` }}
                                                    viewport={{ once: true }}
                                                    transition={{ duration: 0.6, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                                                    className="w-full max-w-[38px] rounded-t-lg bg-gradient-to-t from-emerald-700 to-emerald-400"
                                                />
                                                <span className="text-[10px] font-bold text-slate-500">{bar.label}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <AnimatePresence mode="popLayout" initial={false}>
                                    <motion.div
                                        key={exportType}
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -6 }}
                                        className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs"
                                    >
                                        <span className="font-bold text-emerald-900">
                                            {exportType === 'pdf'
                                                ? 'Formatted PDF Statements ready for CA & management review'
                                                : 'Clean CSV Reports ready for Excel & custom tally'}
                                        </span>
                                        <span className="font-extrabold text-emerald-700 uppercase">{exportType}</span>
                                    </motion.div>
                                </AnimatePresence>
                            </div>
                        </MockupFrame>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, x: 24 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.5 }}
                        className="lg:col-span-6 order-1 lg:order-2"
                    >
                        <SectionHeader
                            align="left"
                            badge="Reports & Analytics"
                            title={getLandingCopy(useRegion().language).sections?.reportsTitle || 'Turn Business Data Into Better Decisions.'}
                            subtitle={
                                getLandingCopy(useRegion().language).sections?.reportsSubtitle ||
                                'Centralized sales, purchase, inventory valuation, tax, and aging statements ready for CSV or PDF export.'
                            }
                        />
                        <FeatureList
                            items={[
                                'Sales & Purchase reports',
                                'Inventory valuation & Low-stock alerts',
                                'GST and tax reports',
                                'Receivables & Payables aging',
                                'Downloadable CSV reports',
                                'Downloadable PDF statements',
                                'Business analytics',
                                'Branch-level performance'
                            ]}
                        />
                    </motion.div>
                </div>
            </div>
        </section>
    );
}

function WhyChooseMarqueeSection({ onLogin }) {
    const row1 = WHY_CHOOSE_BENEFITS.slice(0, 6);
    const row2 = WHY_CHOOSE_BENEFITS.slice(6);

    return (
        <section id="sec-why-cliks" className="py-20 lg:py-28 bg-white border-t border-slate-100 overflow-hidden">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <SectionHeader
                    badge="Why CLIKS Business"
                    title={getLandingCopy(useRegion().language).sections?.whyTitle || 'Everything Connected. Nothing Complicated.'}
                    subtitle={
                        useRegion().isEU
                            ? getLandingCopy(useRegion().language).sections?.whySubtitleEU
                            : getLandingCopy(useRegion().language).sections?.whySubtitleIN
                    }
                />
            </div>

            {/* Dual-Track Opposing Infinite Marquee Ribbons */}
            <div className="space-y-4 py-4">
                <div className="flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
                    <motion.div
                        animate={{ x: ['0%', '-50%'] }}
                        transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
                        className="flex gap-4 shrink-0 pr-4"
                    >
                        {[...row1, ...row1].map((benefit, idx) => (
                            <div
                                key={`${benefit}-${idx}`}
                                className="inline-flex items-center gap-3 px-5 py-3.5 rounded-full border border-emerald-200/80 bg-emerald-50/50 shadow-sm whitespace-nowrap"
                            >
                                <span className="w-7 h-7 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0">
                                    <Sparkles size={13} />
                                </span>
                                <span className="text-sm font-extrabold text-slate-900">{benefit}</span>
                            </div>
                        ))}
                    </motion.div>
                </div>

                <div className="flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
                    <motion.div
                        animate={{ x: ['-50%', '0%'] }}
                        transition={{ duration: 32, repeat: Infinity, ease: 'linear' }}
                        className="flex gap-4 shrink-0 pr-4"
                    >
                        {[...row2, ...row2].map((benefit, idx) => (
                            <div
                                key={`${benefit}-${idx}`}
                                className="inline-flex items-center gap-3 px-5 py-3.5 rounded-full border border-slate-200 bg-white shadow-sm whitespace-nowrap"
                            >
                                <span className="w-7 h-7 rounded-full bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0">
                                    <CheckCircle2 size={14} />
                                </span>
                                <span className="text-sm font-extrabold text-slate-900">{benefit}</span>
                            </div>
                        ))}
                    </motion.div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 text-center">
                <motion.button
                    type="button"
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={onLogin}
                    className="px-8 py-4 rounded-full bg-gradient-to-r from-emerald-800 to-emerald-600 hover:from-emerald-900 hover:to-emerald-700 text-white font-extrabold text-sm inline-flex items-center gap-2 shadow-xl shadow-emerald-900/20"
                >
                    Start With CLIKS Business <ArrowRight size={16} />
                </motion.button>
            </div>
        </section>
    );
}

const FeatureSections = ({ onLogin, onNavigatePricing }) => {
    const { language, isEU, country } = useRegion();
    const sec = getLandingCopy(language).sections || {};
    const expTitle =
        country?.code === 'GB'
            ? sec.expTitleGB
            : isEU
              ? sec.expTitleEU
              : sec.expTitleIN;
    return (
        <>
            {/* SECTION 4 — Complete Books & Accounting Suite (3D CardDeal Scroll Animation) */}
            <CardDeal
                id="sec-books"
                cards={BOOKS_DEAL_CARDS}
                columns={2}
                aspect={0.36}
                radius={20}
                length={2.3}
                tint="#047857"
                tintInk="#ffffff"
                curl={95}
                headroom={0.18}
                footroom={0.04}
            >
                <div className="absolute inset-0 bg-[#022c22]" />
                <div
                    className="absolute inset-x-[-20%] bottom-0 h-[100svh]"
                    style={{
                        opacity: 'calc(0.1 + var(--form) * 0.9)',
                        translate: '0 calc((1 - var(--form)) * 18svh)'
                    }}
                >
                    <div className="absolute inset-0 bg-[radial-gradient(55%_62%_at_50%_100%,#ecfdf5_0%,#6ee7b7_16%,#10b981_32%,#047857_48%,#064e3b_66%,#022c22_84%,transparent_96%)]" />
                </div>
                <div
                    className="absolute inset-x-0 bottom-0 h-[12svh] bg-[linear-gradient(180deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.35)_55%,#fff_100%)]"
                    style={{ opacity: 'clamp(0, (var(--form) - 0.6) * 2.5, 1)' }}
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-5 pb-[6svh] text-center">
                    <div
                        className="max-w-3xl mx-auto"
                        style={{
                            opacity: 'clamp(0, 1 - (var(--p) - 0.01) * 11, 1)',
                            translate: '0 calc(clamp(0, var(--p) - 0.01, 0.1) * -60svh)',
                            filter: 'blur(calc(clamp(0, var(--p) - 0.01, 0.1) * 60px))'
                        }}
                    >
                        <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-900/70 border border-emerald-400/30 text-emerald-200 text-xs font-extrabold uppercase tracking-wider mb-4">
                            CLIKS BUSINESS Books Suite
                        </span>
                        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-[1.08]">
                            {sec.booksTitle || 'Take Complete Control of Your Business Finances.'}
                        </h2>
                        <p className="mt-4 text-sm sm:text-base text-emerald-100/80 leading-relaxed max-w-2xl mx-auto">
                            {sec.booksSubtitle ||
                                'Unified dashboard, GST-compliant invoicing, customer Udhaar & loyalty, and supplier procurement workflows.'}
                        </p>
                    </div>
                </div>
            </CardDeal>

            {/* SECTION 5 — Advanced POS Billing */}
            <StickyShowcase
                id="sec-pos"
                bg="bg-white"
                badge="CLIKS BUSINESS POS"
                title={sec.posTitle || 'Fast, Flexible & Intelligent Retail Billing.'}
                subtitle={
                    sec.posSubtitle ||
                    'Built for high-speed retail & supermarket counters with barcode/QR scanning, weighing scale integration, automatic tax, and multi-mode checkout.'
                }
                textContent={
                    <FeatureList
                        items={[
                            'Fast retail & supermarket checkout',
                            'Barcode & QR scanning + instant search',
                            'Tax-inclusive & tax-exclusive pricing',
                            'Auto CGST, SGST & IGST calculations',
                            'Weighing scale & decimal units (KG, G, L, ML)',
                            'Quick weight presets',
                            'Cash, UPI, Card, Split & Customer Udhaar',
                            'Cash drawer / money drawer support',
                            'Hold cart & multiple carts',
                            'Loyalty & store credit redemption',
                            '2-inch & 3-inch thermal receipt printing'
                        ]}
                    />
                }
                visualContent={
                    <>
                        <ScrollVisualCard>
                            <PosMockup />
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="Weighing Scale &amp; Decimal Billing" badge="KG • G • L • ML">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                                            Quick Weight Presets
                                        </div>
                                        <div className="grid grid-cols-4 gap-1.5">
                                            {['250 G', '500 G', '1 KG', '2.5 KG'].map((w) => (
                                                <span key={w} className="py-1.5 text-center rounded-lg bg-emerald-50 border border-emerald-200 font-bold text-emerald-800 text-[11px]">
                                                    {w}
                                                </span>
                                            ))}
                                        </div>
                                        <div className="text-[11px] text-slate-500">
                                            Instant weight capture with live tax-inclusive &amp; exclusive totals.
                                        </div>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
                                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                                            Multi-Cart &amp; Hold Bills
                                        </div>
                                        <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
                                            <span className="font-bold text-slate-800">Cart #1 • Walk-in</span>
                                            <span className="text-emerald-700 font-extrabold">₹1,480</span>
                                        </div>
                                        <div className="flex items-center justify-between p-2 rounded-lg bg-amber-50/70 border border-amber-200/70">
                                            <span className="font-bold text-amber-900">Cart #2 • On Hold</span>
                                            <span className="text-amber-700 font-extrabold">₹640</span>
                                        </div>
                                    </div>
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="Split Payments, Loyalty &amp; Thermal Print" badge="2&quot; &amp; 3&quot; Thermal">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
                                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                                            Accepted Tender Modes
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {['Cash', 'UPI', 'Card', 'Split', 'Udhaar', 'Store Credit'].map((mode) => (
                                                <span key={mode} className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200/70 text-emerald-800 font-bold text-[11px]">
                                                    {mode}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
                                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                                            Counter Hardware Ready
                                        </div>
                                        <div className="font-bold text-slate-900">Cash Drawer + Thermal Printer</div>
                                        <div className="text-[11px] text-slate-500">
                                            Auto CGST / SGST / IGST breakdown with loyalty points redemption at checkout.
                                        </div>
                                    </div>
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                    </>
                }
            />

            {/* SECTION 6 — Inventory & Warehouse Management */}
            <StickyShowcase
                id="sec-inventory"
                bg="bg-emerald-50/30"
                reverse
                badge="CLIKS BUSINESS Inventory"
                title={sec.invTitle || 'Complete Stock Visibility. From Products to Warehouses.'}
                subtitle={
                    sec.invSubtitle ||
                    'Manage standard items, services, combo BOMs, split products, attributes, showroom vs warehouse stock, and bulk CSV operations.'
                }
                textColSpan="lg:col-span-5"
                visualColSpan="lg:col-span-7"
                textContent={
                    <FeatureList
                        items={[
                            'Standard products, services & unlimited stock',
                            'Group / Combo BOM auto-deduction',
                            'Split products (parent roll/sheet to child yield)',
                            'Custom categories, subgroups, size & color',
                            'HSN / SAC codes, batch & expiry tracking',
                            'Perishable & warranty tracking',
                            'Separate Main Showroom & Warehouse views',
                            'Stock-in, stock-out, damaged & expired logs',
                            'Warehouse-to-showroom stock transfers',
                            'Bulk CSV import/export (Products, Customers, Suppliers, Purchases, Invoices, Staff)'
                        ]}
                    />
                }
                visualContent={
                    <>
                        <ScrollVisualCard>
                            <InventoryWarehouseMockup />
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="Combo BOM &amp; Split Product Yield" badge="Manufacturing + Cut">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
                                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                                            Split Product Engine
                                        </div>
                                        <div className="font-bold text-slate-900">Parent Roll / Sheet → Child Units</div>
                                        <p className="text-[11px] text-slate-500">
                                            Track expected vs actual yield when cutting bulk sheets or rolls into finished SKUs.
                                        </p>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
                                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                                            Group / Combo BOM
                                        </div>
                                        <div className="font-bold text-slate-900">Automatic Component Deduction</div>
                                        <p className="text-[11px] text-slate-500">
                                            Selling a bundle automatically deducts linked raw materials across stock locations.
                                        </p>
                                    </div>
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="Showroom ⇄ Warehouse Transfers &amp; CSV Sync" badge="Multi-Location">
                                <div className="grid grid-cols-3 gap-2.5 text-xs">
                                    {[
                                        { label: 'Stock Adjustments', val: 'In / Out / Damaged', tone: 'text-slate-900' },
                                        { label: 'Expiry &amp; Batch', val: 'Perishable Alerts', tone: 'text-amber-700' },
                                        { label: 'CSV Bulk Sync', val: '6 Modules Ready', tone: 'text-emerald-700' }
                                    ].map((item) => (
                                        <div key={item.label} className="bg-white rounded-xl border border-slate-200 p-3">
                                            <div className="text-[10px] font-bold uppercase text-slate-400">{item.label}</div>
                                            <div className={`text-xs font-extrabold mt-1 ${item.tone}`}>{item.val}</div>
                                        </div>
                                    ))}
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="Product Attributes, Batch &amp; Warranty Tracking" badge="SKU Intelligence">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                    <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                                        <div className="text-[10px] font-extrabold uppercase text-emerald-700">Attributes &amp; HSN</div>
                                        <div className="font-bold text-slate-900 mt-1">Categories, Size, Color &amp; SAC</div>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            Custom subgroups with clean variant filtering across POS and inventory.
                                        </p>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                                        <div className="text-[10px] font-extrabold uppercase text-amber-700">Expiry &amp; Warranty</div>
                                        <div className="font-bold text-slate-900 mt-1">Perishable &amp; Serial Coverage</div>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            Batch-wise expiry alerts and item warranty tracking from purchase to sale.
                                        </p>
                                    </div>
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                    </>
                }
            />

            {/* SECTION 7 — Barcode Studio & Bulk Printing */}
            <StickyShowcase
                id="sec-barcode"
                bg="bg-white"
                badge="Barcode Studio"
                title={sec.barcodeTitle || 'Professional Barcode Generation & Bulk Sticker Printing.'}
                subtitle={
                    sec.barcodeSubtitle ||
                    'Design individual barcode stickers with MRP, Offer Price, Discount %, and sync the exact template across bulk A4 or thermal PDF label sheets.'
                }
                textContent={
                    <div className="space-y-3.5">
                        <div className="bg-emerald-50/50 rounded-xl border border-emerald-200 p-4">
                            <h4 className="text-sm font-extrabold text-slate-900 mb-2">Individual Barcode Studio</h4>
                            <FeatureList
                                items={[
                                    'Custom sticker designer & presets',
                                    'Store header & footer',
                                    'Product name & attributes',
                                    'Original MRP, Offer price & Discount %',
                                    'Contrast-safe colors & print preview'
                                ]}
                            />
                        </div>
                        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                            <h4 className="text-sm font-extrabold text-slate-900 mb-2">Bulk Barcode Printing</h4>
                            <FeatureList
                                items={[
                                    'Multiple quantities of one or many products',
                                    'A4 sheets (24-label & 40-label layouts)',
                                    'Thermal rolls (50×25 mm, 100×50 mm, custom)',
                                    'Combined PDF generation, preview & download'
                                ]}
                            />
                        </div>
                    </div>
                }
                visualContent={
                    <>
                        <ScrollVisualCard>
                            <BarcodeMockup />
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="Bulk PDF Sheet &amp; Thermal Roll Layouts" badge="A4 + Thermal">
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                                    {[
                                        { label: 'A4 Sheet', val: '24 Labels', sub: 'Standard Grid' },
                                        { label: 'A4 Dense', val: '40 Labels', sub: 'High Volume' },
                                        { label: 'Thermal Roll', val: '50×25 mm', sub: 'Retail Tag' },
                                        { label: 'Wide Label', val: '100×50 mm', sub: 'Carton / Box' }
                                    ].map((layout) => (
                                        <div key={layout.val} className="bg-white rounded-xl border border-slate-200 p-3 text-center">
                                            <div className="text-[10px] font-bold uppercase text-slate-400">{layout.label}</div>
                                            <div className="text-sm font-extrabold text-emerald-700 mt-0.5">{layout.val}</div>
                                            <div className="text-[10px] text-slate-500 mt-0.5">{layout.sub}</div>
                                        </div>
                                    ))}
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="One-Click Template Sync Across Bulk Queues" badge="MRP + Offer %">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                    <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                                        <div className="text-[10px] font-extrabold uppercase text-emerald-700">Template Sync</div>
                                        <div className="font-bold text-slate-900 mt-1">Use Individual Design for Bulk</div>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            Apply your store header, MRP, Offer Price &amp; Discount % across hundreds of labels in one PDF.
                                        </p>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                                        <div className="text-[10px] font-extrabold uppercase text-slate-500">Multi-Product Selection</div>
                                        <div className="font-bold text-slate-900 mt-1">Custom Sticker Quantities</div>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            Mix different SKUs with per-item counts and adjustable sheet margins.
                                        </p>
                                    </div>
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                    </>
                }
            />

            {/* SECTION 8 — Procurement Management */}
            <StickyShowcase
                id="sec-procurement"
                bg="bg-slate-50"
                reverse
                badge="CLIKS BUSINESS Procurement"
                title={sec.procTitle || 'Smarter Purchasing. Better Supplier Management.'}
                subtitle={
                    sec.procSubtitle ||
                    'Streamline purchase orders, incoming supplier deliveries, vendor bills, debit notes, and tax credit tracking.'
                }
                textContent={
                    <FeatureList
                        items={[
                            'Purchase order creation & incoming order tracking',
                            'Supplier order management',
                            'Purchase bill & vendor invoice management',
                            'Purchase returns & debit notes',
                            'Supplier profiles, GSTIN & ledgers',
                            'Purchase payment history',
                            'Landed cost & Input Tax Credit tracking',
                            'Connected buyer and supplier workflows'
                        ]}
                    />
                }
                visualContent={
                    <>
                        <ScrollVisualCard>
                            <MockupFrame title="Purchases Hub — PO, Bills & ITC" badge="Vendor Sync">
                                <div className="grid grid-cols-3 gap-2.5 text-xs mb-3">
                                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                                        <div className="text-[10px] text-slate-500 font-bold">ACTIVE POs</div>
                                        <div className="text-lg font-extrabold text-slate-900 mt-1">18</div>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                                        <div className="text-[10px] text-slate-500 font-bold">CLAIMABLE ITC</div>
                                        <div className="text-lg font-extrabold text-emerald-700 mt-1">₹1,42,800</div>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                                        <div className="text-[10px] text-slate-500 font-bold">DEBIT NOTES</div>
                                        <div className="text-lg font-extrabold text-amber-700 mt-1">₹14,500</div>
                                    </div>
                                </div>
                                <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2 text-[11px]">
                                    {[
                                        { po: 'PO-8095', vendor: 'Alpha Distributors (GSTIN Verified)', status: 'Incoming Confirmed', amt: '₹84,200' },
                                        { po: 'BILL-412', vendor: 'Metro Packaging Co.', status: 'ITC Eligible', amt: '₹32,600' }
                                    ].map((row) => (
                                        <div key={row.po} className="flex items-center justify-between p-2 rounded-lg bg-slate-50">
                                            <div>
                                                <div className="font-bold text-slate-900">{row.po} • {row.vendor}</div>
                                                <div className="text-[10px] text-emerald-700 font-semibold">{row.status}</div>
                                            </div>
                                            <span className="font-extrabold text-slate-900">{row.amt}</span>
                                        </div>
                                    ))}
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="Connected Buyer &amp; Supplier Sync" badge="Real-Time PO">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                    <div className="bg-white rounded-xl border border-slate-200 p-4">
                                        <div className="text-[10px] font-extrabold uppercase text-emerald-700">Incoming Orders</div>
                                        <div className="font-bold text-slate-900 mt-1">Receive Against PO</div>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            Convert confirmed supplier shipments directly into stock &amp; purchase bills.
                                        </p>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-4">
                                        <div className="text-[10px] font-extrabold uppercase text-slate-500">Supplier Directory</div>
                                        <div className="font-bold text-slate-900 mt-1">GSTIN &amp; Payment Ledgers</div>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            Track vendor balances, payment history &amp; Input Tax Credit eligibility.
                                        </p>
                                    </div>
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="Landed Cost, Returns &amp; Debit Notes" badge="Warranty + Exchange">
                                <div className="grid grid-cols-3 gap-2.5 text-xs">
                                    {[
                                        { title: 'Landed Cost', desc: 'Freight & duty allocation' },
                                        { title: 'Debit Notes', desc: 'Purchase return adjustments' },
                                        { title: 'Replacements', desc: 'Exchange & warranty tracking' }
                                    ].map((c) => (
                                        <div key={c.title} className="bg-white rounded-xl border border-slate-200 p-3">
                                            <div className="font-extrabold text-slate-900">{c.title}</div>
                                            <div className="text-[10.5px] text-slate-500 mt-1">{c.desc}</div>
                                        </div>
                                    ))}
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                    </>
                }
            />

            {/* SECTION 9 — Expense Management */}
            <StickyShowcase
                id="sec-expense"
                bg="bg-white"
                badge="CLIKS BUSINESS Expense"
                title={expTitle || 'Track Every Expense. Understand Every Rupee.'}
                subtitle={
                    sec.expSubtitle ||
                    'Monitor operating expenses, recurring subscriptions, department budgets, and cash & bank outflows in real time.'
                }
                textContent={
                    <FeatureList
                        items={[
                            'Operating expense management',
                            'Recurring subscriptions',
                            'Department-wise spending',
                            'Expense categorization',
                            'Income and expense transaction logs',
                            'Cash and bank tracking',
                            'Budget and fund allocation',
                            'Financial planning & expense reporting',
                            'Payment tracking'
                        ]}
                    />
                }
                visualContent={
                    <>
                        <ScrollVisualCard>
                            <MockupFrame title="Expense & Budget Analytics" badge="OpEx + Recurring">
                                <div className="space-y-3 text-xs">
                                    <div className="grid grid-cols-3 gap-2.5">
                                        {[
                                            { label: 'Operating OpEx', val: '₹2,18,400', col: 'text-slate-900' },
                                            { label: 'Recurring Bills', val: '₹42,900', col: 'text-amber-700' },
                                            { label: 'Department Spend', val: '4 Active', col: 'text-emerald-700' }
                                        ].map((c) => (
                                            <div key={c.label} className="bg-white rounded-xl border border-slate-200 p-3">
                                                <div className="text-[10px] text-slate-500 font-bold">{c.label}</div>
                                                <div className={`text-base font-extrabold mt-1 ${c.col}`}>{c.val}</div>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
                                        {[
                                            { cat: 'Logistics & Freight', pct: 74, amt: '₹82,000' },
                                            { cat: 'Utilities & Store Rent', pct: 58, amt: '₹64,500' },
                                            { cat: 'Software & Subscriptions', pct: 32, amt: '₹42,900' }
                                        ].map((bar) => (
                                            <div key={bar.cat}>
                                                <div className="flex justify-between text-[11px] font-semibold mb-1">
                                                    <span className="text-slate-700">{bar.cat}</span>
                                                    <span className="text-slate-900 font-bold">{bar.amt}</span>
                                                </div>
                                                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                                    <motion.div
                                                        initial={{ width: 0 }}
                                                        whileInView={{ width: `${bar.pct}%` }}
                                                        viewport={{ once: true }}
                                                        transition={{ duration: 0.8 }}
                                                        className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400"
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="Department Budgets &amp; Fund Allocation" badge="Spend Control">
                                <div className="grid grid-cols-2 gap-3 text-xs">
                                    <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                                        <div className="text-[10px] font-extrabold uppercase text-emerald-700">Budget Buckets</div>
                                        <div className="font-bold text-slate-900 mt-1">Department-Wise Caps</div>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            Allocate funds across operations, logistics &amp; retail branches.
                                        </p>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                                        <div className="text-[10px] font-extrabold uppercase text-amber-700">Recurring Alerts</div>
                                        <div className="font-bold text-slate-900 mt-1">Rent &amp; SaaS Renewals</div>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            Never miss scheduled vendor payouts or subscription cycles.
                                        </p>
                                    </div>
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="Cash, Bank &amp; Recurring Transaction Logs" badge="Audit Trail">
                                <div className="space-y-2 text-[11px]">
                                    {[
                                        { title: 'Warehouse Electricity & Rent', mode: 'Bank Transfer • Utilities', amt: '-₹28,500' },
                                        { title: 'Cloud & POS Subscriptions', mode: 'Auto-Pay • Recurring', amt: '-₹4,999' }
                                    ].map((tx) => (
                                        <div key={tx.title} className="flex items-center justify-between bg-white rounded-xl border border-slate-200 p-3">
                                            <div>
                                                <div className="font-bold text-slate-900">{tx.title}</div>
                                                <div className="text-[10px] text-slate-500">{tx.mode}</div>
                                            </div>
                                            <span className="font-extrabold text-amber-700">{tx.amt}</span>
                                        </div>
                                    ))}
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                    </>
                }
            />

            {/* SECTION 10 — Finance, Accounting, GST & Audit */}
            <StickyShowcase
                id="sec-finance"
                bg="bg-slate-50"
                reverse
                badge="Finance, GST & Audit"
                title={isEU ? sec.finTitleEU : sec.finTitleIN}
                subtitle={isEU ? sec.finSubtitleEU : sec.finSubtitleIN}
                textColSpan="lg:col-span-5"
                visualColSpan="lg:col-span-7"
                textContent={
                    <FeatureList
                        items={[
                            'Profit and Loss Statement',
                            'Balance Sheet & Trial Balance',
                            'Chart of Accounts',
                            'Cash in Hand & Bank Accounts',
                            'Bank Statement Reconciliation',
                            'GSTR-1, GSTR-2 & GSTR-3B summaries',
                            'GSTIN autofetch verification',
                            'E-Invoice & E-Way Bill readiness',
                            'CA collaboration & auditor access',
                            'Document phase checklists & transaction locking'
                        ]}
                    />
                }
                visualContent={
                    <>
                        <ScrollVisualCard>
                            <FinanceAuditMockup />
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="GSTR-1 / 2 / 3B &amp; GSTIN Verification" badge="Tax Compliance">
                                <div className="grid grid-cols-3 gap-2.5 text-xs">
                                    {[
                                        { label: 'GSTR-1', status: 'Outward Summary' },
                                        { label: 'GSTR-2', status: 'ITC Matched' },
                                        { label: 'GSTR-3B', status: 'Tax Liability' }
                                    ].map((g) => (
                                        <div key={g.label} className="bg-white rounded-xl border border-slate-200 p-3">
                                            <div className="font-extrabold text-slate-900">{g.label}</div>
                                            <div className="text-[10.5px] font-semibold text-emerald-700 mt-1">{g.status}</div>
                                        </div>
                                    ))}
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="Cash in Hand, Bank Reconciliation &amp; Audit Lock" badge="CA Ready">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                    <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                                        <div className="text-[10px] font-extrabold uppercase text-emerald-700">Cash &amp; Bank</div>
                                        <div className="font-bold text-slate-900 mt-1">Standard Cash in Hand + 10 Banks</div>
                                        <div className="text-[11px] text-slate-500 mt-1">Statement reconciliation &amp; ledger sync.</div>
                                    </div>
                                    <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                                        <div className="text-[10px] font-extrabold uppercase text-slate-500">Audit Center</div>
                                        <div className="font-bold text-slate-900 mt-1">Phase Checklists &amp; Period Lock</div>
                                        <div className="text-[11px] text-slate-500 mt-1">Direct Chartered Accountant review access.</div>
                                    </div>
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                        <ScrollVisualCard>
                            <MockupFrame title="E-Invoice, E-Way Bill &amp; Financial Statements" badge="P&amp;L • Balance Sheet">
                                <div className="grid grid-cols-3 gap-2.5 text-xs">
                                    {[
                                        { title: 'Trial Balance', sub: 'Real-time tally' },
                                        { title: 'GSTIN Autofetch', sub: 'Instant lookup' },
                                        { title: 'E-Invoice / E-Way', sub: 'B2B readiness' }
                                    ].map((item) => (
                                        <div key={item.title} className="bg-white rounded-xl border border-slate-200 p-3">
                                            <div className="font-extrabold text-slate-900">{item.title}</div>
                                            <div className="text-[10.5px] text-emerald-700 font-semibold mt-1">{item.sub}</div>
                                        </div>
                                    ))}
                                </div>
                            </MockupFrame>
                        </ScrollVisualCard>
                    </>
                }
            />

            {/* SECTION 11, 12, 13, 14 — People & Payroll, CRM, Practice, Marketing */}
            <section id="sec-people-payroll" className="py-16 lg:py-24 bg-slate-50 border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
                    <div>
                        <SectionHeader
                            badge="People & Payroll"
                            title={sec.peopleTitle || 'Manage Your Team. Simplify Workforce Operations.'}
                            subtitle={
                                sec.peopleSubtitle ||
                                'From employee records, attendance, and staff Sub-IDs to salary structures, deductions, payroll runs, and payslips.'
                            }
                        />
                        <PeoplePayrollInteractive />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <SpotlightBentoCard
                            id="sec-crm"
                            badge="CRM & Udhaar"
                            badgeCls="bg-sky-50 text-sky-700"
                            glowColor="rgba(14, 165, 233, 0.12)"
                            title={sec.crmTitle || 'Build Better Customer Relationships.'}
                            description={
                                sec.crmSubtitle ||
                                'Complete customer profiles, credit limits, Udhaar tracking, and loyalty redemption.'
                            }
                            delay={0}
                            items={[
                                'Customer directory & profiles',
                                'GSTIN / PAN validation & credit limits',
                                'Customer ledger, Udhaar & payment history',
                                'Receivables aging & payment reminders',
                                'Customer loyalty points, redemption & offers'
                            ]}
                        />
                        <SpotlightBentoCard
                            id="sec-practice"
                            badge="Practice & CA Collaboration"
                            badgeCls="bg-emerald-50 text-emerald-800"
                            glowColor="rgba(16, 185, 129, 0.14)"
                            title={sec.caTitle || 'Better Collaboration Between Businesses and Chartered Accountants.'}
                            description={
                                sec.caSubtitle ||
                                'Structured audit workflows connecting business owners with their CAs and auditors.'
                            }
                            delay={0.08}
                            items={[
                                'Chartered Accountant & auditor collaboration',
                                'Document management workflows',
                                'Audit phase checklists',
                                'Audit progress tracking',
                                'Transaction locking & financial review support'
                            ]}
                        />
                        <SpotlightBentoCard
                            id="sec-campaigns"
                            badge="Marketing & Campaigns"
                            badgeCls="bg-orange-50 text-orange-700"
                            glowColor="rgba(249, 115, 22, 0.12)"
                            title={sec.campTitle || 'Connect With Customers. Grow Your Business.'}
                            description={
                                sec.campSubtitle ||
                                'Engage buyers with automated reminders, promotional offers, and referral incentives.'
                            }
                            delay={0.16}
                            items={[
                                'Customer promotional campaigns',
                                'WhatsApp reminders & Email reminders',
                                'Customer offers & promotional outreach',
                                'Referral rewards',
                                'Refer and Earn program'
                            ]}
                        />
                    </div>
                </div>
            </section>

            {/* SECTION 15 — Built-in Payments & Personal Finance Tools */}
            <ConnectedFinanceShowcase />

            {/* SECTION 16 & 17 — Multi-Branch & Sub-IDs */}
            <MultiBranchAccessCenter />

            {/* SECTION 18 — Subscription Plans & Add-ons */}
            <PricingShowcase onLogin={onLogin} onNavigatePricing={onNavigatePricing} />

            {/* SECTION 19 & 20 — Security / Connected Ecosystem + Reports & Analytics */}
            <EcosystemAndReportsSection />

            {/* SECTION 21 — Why Choose CLIKS Business? */}
            <WhyChooseMarqueeSection onLogin={onLogin} />
        </>
    );
};

export default FeatureSections;

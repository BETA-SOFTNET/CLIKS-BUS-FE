import React from 'react';
import { motion } from 'framer-motion';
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
import cliksLogoPng from '../../assets/cliks.png';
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

const FeatureSections = ({ onLogin, onNavigatePricing }) => {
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
                            CLIKS Books Suite
                        </span>
                        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-[1.08]">
                            Take Complete Control of Your Business Finances.
                        </h2>
                        <p className="mt-4 text-sm sm:text-base text-emerald-100/80 leading-relaxed max-w-2xl mx-auto">
                            Unified dashboard, GST-compliant invoicing, customer Udhaar & loyalty, and supplier procurement workflows.
                        </p>
                    </div>
                </div>
            </CardDeal>

            {/* SECTION 5 — Advanced POS Billing */}
            <section id="sec-pos" className="py-16 lg:py-24 bg-white border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                        <div className="lg:col-span-5">
                            <SectionHeader
                                align="left"
                                badge="CLIKS POS"
                                title="Fast, Flexible & Intelligent Retail Billing."
                                subtitle="Built for high-speed retail & supermarket counters with barcode/QR scanning, weighing scale integration, automatic GST, and multi-mode checkout."
                            />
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
                        </div>
                        <div className="lg:col-span-7">
                            <PosMockup />
                        </div>
                    </div>
                </div>
            </section>

            {/* SECTION 6 — Inventory & Warehouse Management */}
            <section id="sec-inventory" className="py-16 lg:py-24 bg-slate-50 border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                        <div className="lg:col-span-6 order-2 lg:order-1">
                            <InventoryWarehouseMockup />
                        </div>
                        <div className="lg:col-span-6 order-1 lg:order-2">
                            <SectionHeader
                                align="left"
                                badge="CLIKS Inventory"
                                title="Complete Stock Visibility. From Products to Warehouses."
                                subtitle="Manage standard items, services, combo BOMs, split products, attributes, showroom vs warehouse stock, and bulk CSV operations."
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                <div className="bg-white rounded-xl border border-slate-200 p-4">
                                    <h4 className="font-extrabold text-slate-900 mb-2">Product Catalog</h4>
                                    <FeatureList
                                        columns={1}
                                        items={[
                                            'Standard products & Services',
                                            'Group / Combo products with BOM auto-deduction',
                                            'Split products (parent roll/sheet to child yield)',
                                            'Unlimited stock products'
                                        ]}
                                    />
                                </div>
                                <div className="bg-white rounded-xl border border-slate-200 p-4">
                                    <h4 className="font-extrabold text-slate-900 mb-2">Product Attributes</h4>
                                    <FeatureList
                                        columns={1}
                                        items={[
                                            'Custom categories & subgroups',
                                            'Size & Color attributes + HSN / SAC codes',
                                            'Batch numbers, expiry & perishable tracking',
                                            'Warranty tracking'
                                        ]}
                                    />
                                </div>
                                <div className="bg-white rounded-xl border border-slate-200 p-4">
                                    <h4 className="font-extrabold text-slate-900 mb-2">Stock Management</h4>
                                    <FeatureList
                                        columns={1}
                                        items={[
                                            'Separate Main Showroom & Warehouse views',
                                            'Stock-in, stock-out, damaged & expired tracking',
                                            'Warehouse-to-showroom transfers',
                                            'Multi-location stock control'
                                        ]}
                                    />
                                </div>
                                <div className="bg-white rounded-xl border border-slate-200 p-4">
                                    <h4 className="font-extrabold text-slate-900 mb-2">Bulk Import &amp; Export</h4>
                                    <FeatureList
                                        columns={1}
                                        items={[
                                            'Product & Customer CSV import/export',
                                            'Supplier & Purchase CSV import/export',
                                            'Invoice & Staff CSV import/export'
                                        ]}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* SECTION 7 — Barcode Studio & Bulk Printing */}
            <section id="sec-barcode" className="py-16 lg:py-24 bg-white border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                        <div className="lg:col-span-5">
                            <SectionHeader
                                align="left"
                                badge="Barcode Studio"
                                title="Professional Barcode Generation & Bulk Sticker Printing."
                                subtitle="Design individual barcode stickers with MRP, Offer Price, Discount %, and sync the exact template across bulk A4 or thermal PDF label sheets."
                            />
                            <div className="space-y-4">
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
                        </div>
                        <div className="lg:col-span-7">
                            <BarcodeMockup />
                        </div>
                    </div>
                </div>
            </section>

            {/* SECTION 8 & 9 — Procurement + Expense Management */}
            <section id="sec-procurement" className="py-16 lg:py-24 bg-slate-50 border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                        <div className="lg:col-span-6">
                            <SectionHeader
                                align="left"
                                badge="CLIKS Procurement"
                                title="Smarter Purchasing. Better Supplier Management."
                                subtitle="Streamline purchase orders, incoming supplier deliveries, vendor bills, debit notes, and Input Tax Credit tracking."
                            />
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
                        </div>
                        <div className="lg:col-span-6">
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
                        </div>
                    </div>

                    <div id="sec-expense" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-8 border-t border-slate-200">
                        <div className="lg:col-span-6 order-2 lg:order-1">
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
                        </div>
                        <div className="lg:col-span-6 order-1 lg:order-2">
                            <SectionHeader
                                align="left"
                                badge="CLIKS Expense"
                                title="Track Every Expense. Understand Every Rupee."
                                subtitle="Monitor operating expenses, recurring subscriptions, department budgets, and cash & bank outflows in real time."
                            />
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
                        </div>
                    </div>
                </div>
            </section>

            {/* SECTION 10 — Finance, Accounting, GST & Audit */}
            <section id="sec-finance" className="py-16 lg:py-24 bg-white border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                        <div className="lg:col-span-6">
                            <SectionHeader
                                align="left"
                                badge="Finance, GST & Audit"
                                title="Complete Financial Control. Simplified GST Compliance."
                                subtitle="Structured financial statements, GST summaries, and CA audit workflows built for Indian businesses."
                            />
                            <div className="space-y-4">
                                <div>
                                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 mb-2">
                                        Accounting
                                    </h4>
                                    <FeatureList
                                        items={[
                                            'Profit and Loss Statement',
                                            'Balance Sheet & Trial Balance',
                                            'Chart of Accounts',
                                            'Cash in Hand & Bank Accounts',
                                            'Bank Statement Reconciliation'
                                        ]}
                                    />
                                </div>
                                <div>
                                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 mb-2">
                                        GST &amp; Tax Compliance
                                    </h4>
                                    <FeatureList
                                        items={[
                                            'GSTR-1, GSTR-2 & GSTR-3B summaries',
                                            'GSTIN autofetch verification',
                                            'E-Invoice & E-Way Bill readiness'
                                        ]}
                                    />
                                </div>
                                <div>
                                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 mb-2">
                                        Audit Center
                                    </h4>
                                    <FeatureList
                                        items={[
                                            'CA collaboration & auditor access',
                                            'Document phase checklists',
                                            'Audit completion progress & transaction locking'
                                        ]}
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="lg:col-span-6">
                            <FinanceAuditMockup />
                        </div>
                    </div>
                </div>
            </section>

            {/* SECTION 11, 12, 13, 14 — People & Payroll, CRM, Practice, Marketing */}
            <section id="sec-people-payroll" className="py-16 lg:py-24 bg-slate-50 border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
                    <div>
                        <SectionHeader
                            badge="People & Payroll"
                            title="Manage Your Team. Simplify Workforce Operations."
                            subtitle="From employee records, attendance, and staff Sub-IDs to salary structures, deductions, payroll runs, and payslips."
                        />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <motion.div
                                initial={{ opacity: 0, y: 16 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm"
                            >
                                <h3 className="text-lg font-extrabold text-slate-900 mb-3">People / Staff Management</h3>
                                <FeatureList
                                    items={[
                                        'Employee directory',
                                        'Staff management',
                                        'Attendance tracking',
                                        'Employee roles & role-based access',
                                        'Staff Sub-ID management'
                                    ]}
                                />
                            </motion.div>
                            <motion.div
                                initial={{ opacity: 0, y: 16 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: 0.08 }}
                                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm"
                            >
                                <h3 className="text-lg font-extrabold text-slate-900 mb-3">Payroll Management</h3>
                                <FeatureList
                                    items={[
                                        'Salary structures',
                                        'Salary deductions',
                                        'Payroll processing & payroll runs',
                                        'Payslip generation'
                                    ]}
                                />
                            </motion.div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <motion.div
                            id="sec-crm"
                            initial={{ opacity: 0, y: 18 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            whileHover={{ y: -4 }}
                            className="bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 p-6 shadow-sm transition-all"
                        >
                            <span className="inline-block px-2.5 py-1 rounded-md bg-sky-50 text-sky-700 text-[11px] font-bold uppercase mb-3">
                                CRM &amp; Udhaar
                            </span>
                            <h3 className="text-xl font-extrabold text-slate-900 mb-2">
                                Build Better Customer Relationships.
                            </h3>
                            <p className="text-xs text-slate-600 mb-4">
                                Complete customer profiles, credit limits, Udhaar tracking, and loyalty redemption.
                            </p>
                            <FeatureList
                                columns={1}
                                items={[
                                    'Customer directory & profiles',
                                    'GSTIN / PAN validation & credit limits',
                                    'Customer ledger, Udhaar & payment history',
                                    'Receivables aging & payment reminders',
                                    'Customer loyalty points, redemption & offers'
                                ]}
                            />
                        </motion.div>

                        <motion.div
                            id="sec-practice"
                            initial={{ opacity: 0, y: 18 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.08 }}
                            whileHover={{ y: -4 }}
                            className="bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 p-6 shadow-sm transition-all"
                        >
                            <span className="inline-block px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 text-[11px] font-bold uppercase mb-3">
                                Practice &amp; CA Collaboration
                            </span>
                            <h3 className="text-xl font-extrabold text-slate-900 mb-2">
                                Better Collaboration Between Businesses and Chartered Accountants.
                            </h3>
                            <p className="text-xs text-slate-600 mb-4">
                                Structured audit workflows connecting business owners with their CAs and auditors.
                            </p>
                            <FeatureList
                                columns={1}
                                items={[
                                    'Chartered Accountant & auditor collaboration',
                                    'Document management workflows',
                                    'Audit phase checklists',
                                    'Audit progress tracking',
                                    'Transaction locking & financial review support'
                                ]}
                            />
                        </motion.div>

                        <motion.div
                            id="sec-campaigns"
                            initial={{ opacity: 0, y: 18 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.16 }}
                            whileHover={{ y: -4 }}
                            className="bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 p-6 shadow-sm transition-all"
                        >
                            <span className="inline-block px-2.5 py-1 rounded-md bg-orange-50 text-orange-700 text-[11px] font-bold uppercase mb-3">
                                Marketing &amp; Campaigns
                            </span>
                            <h3 className="text-xl font-extrabold text-slate-900 mb-2">
                                Connect With Customers. Grow Your Business.
                            </h3>
                            <p className="text-xs text-slate-600 mb-4">
                                Engage buyers with automated reminders, promotional offers, and referral incentives.
                            </p>
                            <FeatureList
                                columns={1}
                                items={[
                                    'Customer promotional campaigns',
                                    'WhatsApp reminders & Email reminders',
                                    'Customer offers & promotional outreach',
                                    'Referral rewards',
                                    'Refer and Earn program'
                                ]}
                            />
                        </motion.div>
                    </div>
                </div>
            </section>

            {/* SECTION 15 — Built-in Payments & Personal Finance Tools */}
            <section id="sec-payments" className="py-16 lg:py-24 bg-white border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <SectionHeader
                        badge="Payments & Finance Suite"
                        title="Your Financial Life, Connected."
                        subtitle="Six connected personal and business finance utilities built right into your CLIKS Business workspace."
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {PAYMENTS_TOOLS.map((tool, idx) => {
                            const Icon = tool.icon;
                            return (
                                <motion.div
                                    key={tool.id}
                                    initial={{ opacity: 0, y: 16 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true }}
                                    transition={{ delay: idx * 0.05 }}
                                    whileHover={{ y: -4 }}
                                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 hover:bg-white hover:border-emerald-300 hover:shadow-lg transition-all"
                                >
                                    <div
                                        className="w-10 h-10 rounded-xl flex items-center justify-center mb-3 bg-white border border-slate-200"
                                        style={{ color: tool.color }}
                                    >
                                        <Icon size={19} />
                                    </div>
                                    <h3 className="text-base font-extrabold text-slate-900">{tool.name}</h3>
                                    <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                                        {tool.description}
                                    </p>
                                </motion.div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* SECTION 16 & 17 — Multi-Branch & Sub-IDs */}
            <section id="sec-branches" className="py-16 lg:py-24 bg-slate-50 border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                        <div className="lg:col-span-6">
                            <SectionHeader
                                align="left"
                                badge="Multi-Branch Operations"
                                title="One Business. Multiple Branches. Complete Control."
                                subtitle="Operate multiple showrooms and warehouses under one centralized roof with branch-level metrics and cross-branch customer loyalty."
                            />
                            <FeatureList
                                items={[
                                    'Create multiple showroom branches',
                                    'Branch-specific stock',
                                    'Branch-specific invoice prefixes',
                                    'Branch-level dashboard',
                                    'Cross-branch customer loyalty',
                                    'Separate warehouse management',
                                    'Centralized business overview',
                                    'Branch-level performance tracking'
                                ]}
                            />
                        </div>
                        <div className="lg:col-span-6">
                            <MockupFrame title="Multi-Branch Showroom Control" badge="Consolidated View">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                    {[
                                        { name: 'Main Showroom', prefix: 'INV-MAIN-', stock: '1,420 items', rev: '₹24.2L' },
                                        { name: 'Anna Nagar Branch', prefix: 'INV-AN-', stock: '680 items', rev: '₹15.8L' },
                                        { name: 'Central Warehouse', prefix: 'WH-01', stock: '3,100 items', rev: 'Stock Hub' }
                                    ].map((br) => (
                                        <div key={br.name} className="bg-white rounded-xl border border-slate-200 p-3.5">
                                            <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                                                <Building2 size={14} className="text-emerald-700" />
                                                <span className="truncate">{br.name}</span>
                                            </div>
                                            <div className="mt-2 text-[11px] text-slate-500">Prefix: {br.prefix}</div>
                                            <div className="text-[11px] text-slate-500">Stock: {br.stock}</div>
                                            <div className="mt-2 text-sm font-extrabold text-emerald-700">{br.rev}</div>
                                        </div>
                                    ))}
                                </div>
                            </MockupFrame>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center pt-8 border-t border-slate-200">
                        <div className="lg:col-span-6 order-2 lg:order-1">
                            <PermissionsMockup />
                        </div>
                        <div className="lg:col-span-6 order-1 lg:order-2">
                            <SectionHeader
                                align="left"
                                badge="Access & Sub-IDs"
                                title="Give Every Team Member the Right Access."
                                subtitle="Create dedicated staff Sub-IDs with owner-controlled module-by-module permissions."
                            />
                            <FeatureList
                                items={[
                                    'Create multiple staff Sub-IDs',
                                    'Module-wise access control',
                                    'Dashboard, POS & Inventory permissions',
                                    'Finance, HR & Reports permissions',
                                    'Owner-controlled permissions',
                                    'Restricted access based on employee roles'
                                ]}
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* SECTION 18 — Subscription Plans & Add-ons */}
            <section id="sec-pricing" className="py-16 lg:py-24 bg-white border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <SectionHeader
                        badge="Subscriptions & Add-ons"
                        title="Flexible Plans That Grow With Your Business."
                        subtitle="Choose the workspace tier that matches your business stage — with add-on packs, pro-rata mid-cycle upgrades, Indian Financial Year billing cycle (April–March), and instant PDF tax invoices."
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                        {SUBSCRIPTION_TIERS.map((tier, idx) => (
                            <motion.div
                                key={tier.name}
                                initial={{ opacity: 0, y: 16 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: idx * 0.05 }}
                                whileHover={{ y: -4 }}
                                className={`rounded-2xl p-5 border flex flex-col justify-between transition-all ${
                                    tier.highlight
                                        ? 'border-emerald-600 bg-emerald-50/50 shadow-lg shadow-emerald-950/10'
                                        : 'border-slate-200 bg-white'
                                }`}
                            >
                                <div>
                                    <span
                                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                            tier.highlight
                                                ? 'bg-emerald-700 text-white'
                                                : 'bg-slate-100 text-slate-600'
                                        }`}
                                    >
                                        {tier.badge}
                                    </span>
                                    <h3 className="mt-3 text-lg font-extrabold text-slate-900">{tier.name}</h3>
                                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">{tier.tagline}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={onNavigatePricing || onLogin}
                                    className={`mt-5 w-full py-2 rounded-xl text-xs font-bold transition-colors ${
                                        tier.highlight
                                            ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                                            : 'bg-slate-100 text-slate-800 hover:bg-emerald-50 hover:text-emerald-800'
                                    }`}
                                >
                                    View Plan Details
                                </button>
                            </motion.div>
                        ))}
                    </div>

                    <div className="mt-8 bg-emerald-50/60 rounded-2xl border border-emerald-200 p-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs sm:text-sm font-semibold text-emerald-950">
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
                    </div>
                </div>
            </section>

            {/* SECTION 19 & 20 — Security / Connected Ecosystem + Reports & Analytics */}
            <section id="sec-reports" className="py-16 lg:py-24 bg-slate-50 border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <motion.div
                        initial={{ opacity: 0, y: 18 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm flex flex-col justify-between"
                    >
                        <div>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold uppercase mb-4">
                                <Shield size={13} /> Connected Ecosystem
                            </span>
                            <h3 className="text-2xl font-extrabold text-slate-900">
                                One Secure Identity Across the CLIKS Ecosystem.
                            </h3>
                            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                                Access CLIKS Business and connected CLIKS ecosystem tools like Bit-Tool through centralized B2Auth single sign-on.
                            </p>
                            <div className="mt-5">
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
                        </div>
                        <div className="mt-6 pt-5 border-t border-slate-100 flex items-center gap-4 flex-wrap">
                            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800">
                                <img src={b2authPng} alt="B2Auth" className="w-5 h-5 object-contain" />
                                B2Auth SSO
                            </div>
                            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800">
                                <img src={cliksLogoPng} alt="CLIKS Business" className="w-5 h-5 object-contain" />
                                CLIKS Business
                            </div>
                            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800">
                                <img src={bitToolPng} alt="Bit-Tool" className="w-5 h-5 object-contain" />
                                Bit-Tool
                            </div>
                        </div>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 18 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.1 }}
                        className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm"
                    >
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-bold uppercase mb-4">
                            <BarChart3 size={13} /> Reports &amp; Analytics
                        </span>
                        <h3 className="text-2xl font-extrabold text-slate-900">
                            Turn Business Data Into Better Decisions.
                        </h3>
                        <p className="mt-2.5 text-sm text-slate-600 leading-relaxed mb-5">
                            Centralized sales, purchase, inventory valuation, tax, and aging statements ready for CSV or PDF export.
                        </p>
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
            </section>

            {/* SECTION 21 — Why Choose CLIKS Business? */}
            <section id="sec-why-cliks" className="py-16 lg:py-24 bg-white border-t border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <SectionHeader
                        badge="Why CLIKS Business"
                        title="Everything Connected. Nothing Complicated."
                        subtitle="Replace disconnected spreadsheets and separate tools with one cohesive Indian business operating system."
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {WHY_CHOOSE_BENEFITS.map((benefit, idx) => (
                            <motion.div
                                key={benefit}
                                initial={{ opacity: 0, y: 12 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: idx * 0.03 }}
                                whileHover={{ y: -2, borderColor: '#10B981' }}
                                className="flex items-center gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50/70 transition-colors"
                            >
                                <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
                                    <Sparkles size={15} />
                                </div>
                                <span className="text-sm font-bold text-slate-900">{benefit}</span>
                            </motion.div>
                        ))}
                    </div>
                    <div className="mt-10 text-center">
                        <motion.button
                            type="button"
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={onLogin}
                            className="px-8 py-3.5 rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-600 hover:from-emerald-900 hover:to-emerald-700 text-white font-bold text-sm inline-flex items-center gap-2 shadow-lg shadow-emerald-900/20"
                        >
                            Start With CLIKS Business <ArrowRight size={16} />
                        </motion.button>
                    </div>
                </div>
            </section>
        </>
    );
};

export default FeatureSections;

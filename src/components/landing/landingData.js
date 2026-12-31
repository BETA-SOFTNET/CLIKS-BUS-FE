import {
    BookOpen,
    ShoppingBag,
    Wallet,
    Package,
    Users,
    Banknote,
    UserCheck,
    Briefcase,
    Monitor,
    Megaphone,
    CreditCard,
    ArrowLeftRight,
    Target,
    Split,
    Calendar,
    Calculator
} from 'lucide-react';

export const PRODUCTS_10 = [
    {
        id: 'books',
        sectionId: 'sec-books',
        name: 'Books',
        subtitle: 'Accounting & Financial Management',
        description: 'Manage invoices, GST, expenses, cash flow, financial statements, and business accounting.',
        icon: BookOpen,
        color: '#1D4ED8',
        bg: '#EFF6FF',
        border: '#BFDBFE',
        features: [
            'GST-compliant B2B & B2C invoicing',
            'Profit & Loss, Balance Sheet & Trial Balance',
            'Cash in Hand & Bank Reconciliation',
            'Multi-branch & Sub-ID scoped dashboard'
        ]
    },
    {
        id: 'procurement',
        sectionId: 'sec-procurement',
        name: 'Procurement',
        subtitle: 'Smart Purchase Management',
        description: 'Manage purchase orders, supplier relationships, incoming stock, purchase bills, and procurement workflows.',
        icon: ShoppingBag,
        color: '#0F766E',
        bg: '#F0FDFA',
        border: '#99F6E4',
        features: [
            'Purchase orders & incoming order tracking',
            'Vendor invoices & Input Tax Credit (ITC)',
            'Landed cost & debit note returns',
            'Connected buyer & supplier sync'
        ]
    },
    {
        id: 'expense',
        sectionId: 'sec-expense',
        name: 'Expense',
        subtitle: 'Expense Management',
        description: 'Track business expenses, recurring payments, spending categories, budgets, and financial transactions.',
        icon: Wallet,
        color: '#B45309',
        bg: '#FFFBEB',
        border: '#FDE68A',
        features: [
            'Operating & department-wise spending',
            'Recurring subscription payment tracking',
            'Budget & fund allocation controls',
            'Expense categorization & audit logs'
        ]
    },
    {
        id: 'inventory',
        sectionId: 'sec-inventory',
        name: 'Inventory',
        subtitle: 'Inventory & Warehouse Management',
        description: 'Manage products, stock, variants, barcodes, warehouses, stock transfers, and inventory reports.',
        icon: Package,
        color: '#047857',
        bg: '#ECFDF5',
        border: '#A7F3D0',
        features: [
            'Group/Combo BOM & Split product yield',
            'Main showroom vs Warehouse stock',
            'Batch, expiry, warranty & HSN/SAC codes',
            'Bulk CSV import/export & barcode studio'
        ]
    },
    {
        id: 'people',
        sectionId: 'sec-people-payroll',
        name: 'People',
        subtitle: 'Employee Management',
        description: 'Manage employee information, staff records, attendance, roles, and employee access.',
        icon: Users,
        color: '#4338CA',
        bg: '#EEF2FF',
        border: '#C7D2FE',
        features: [
            'Complete employee & staff directory',
            'Daily attendance tracking',
            'Role-based staff Sub-ID creation',
            'Module-level permission control'
        ]
    },
    {
        id: 'payroll',
        sectionId: 'sec-people-payroll',
        name: 'Payroll',
        subtitle: 'Salary & Payroll Management',
        description: 'Manage salary structures, deductions, payroll processing, and employee payslips.',
        icon: Banknote,
        color: '#7C3AED',
        bg: '#F5F3FF',
        border: '#DDD6FE',
        features: [
            'Configurable salary structures',
            'Statutory & custom deductions',
            'Automated monthly payroll runs',
            'Instant employee payslip generation'
        ]
    },
    {
        id: 'crm',
        sectionId: 'sec-crm',
        name: 'CRM',
        subtitle: 'Customer Relationship Management',
        description: 'Manage customer profiles, customer ledgers, credit limits, customer relationships, and loyalty programs.',
        icon: UserCheck,
        color: '#0369A1',
        bg: '#F0F9FF',
        border: '#BAE6FD',
        features: [
            'GSTIN/PAN validated customer directory',
            'Udhaar ledger & credit limit control',
            'Receivables aging & payment reminders',
            'Loyalty points & tier multipliers'
        ]
    },
    {
        id: 'practice',
        sectionId: 'sec-practice',
        name: 'Practice',
        subtitle: 'CA & Audit Collaboration',
        description: 'Support Chartered Accountant and auditor collaboration, audit checklists, document tracking, and financial review workflows.',
        icon: Briefcase,
        color: '#1E3A8A',
        bg: '#EFF6FF',
        border: '#BFDBFE',
        features: [
            'Chartered Accountant & auditor workspace',
            'Structured audit phase checklists',
            'Client document review workflows',
            'Transaction locking & completion tracking'
        ]
    },
    {
        id: 'pos',
        sectionId: 'sec-pos',
        name: 'POS',
        subtitle: 'Point of Sale',
        description: 'Manage retail billing, barcode scanning, GST calculations, split payments, cash drawers, and thermal receipt printing.',
        icon: Monitor,
        color: '#BE123C',
        bg: '#FFF1F2',
        border: '#FECDD3',
        features: [
            'Barcode/QR scan & weighing scale support',
            'Inclusive & exclusive CGST/SGST/IGST',
            'Cash, UPI, Card, Split & Udhaar modes',
            '2-inch & 3-inch thermal receipt printing'
        ]
    },
    {
        id: 'campaigns',
        sectionId: 'sec-campaigns',
        name: 'Campaigns',
        subtitle: 'Marketing & Customer Engagement',
        description: 'Manage promotional campaigns, customer offers, WhatsApp and email reminders, and referral rewards.',
        icon: Megaphone,
        color: '#C2410C',
        bg: '#FFF7ED',
        border: '#FED7AA',
        features: [
            'Promotional customer campaigns',
            'WhatsApp & Email payment reminders',
            'Targeted customer offers',
            'Refer & Earn referral reward engine'
        ]
    }
];

export const PAYMENTS_TOOLS = [
    {
        id: 'biz-cashflow',
        name: 'Cash & Bank Hub',
        description: 'Live Cash in Hand, up to 10 bank accounts, and automated bank statement reconciliation.',
        icon: ArrowLeftRight,
        color: '#1D4ED8'
    },
    {
        id: 'biz-gst',
        name: 'Tax & E-Compliance',
        description: 'Automated GSTR-1, GSTR-2, GSTR-3B & VAT summaries with E-Invoice and E-Way Bill readiness.',
        icon: BookOpen,
        color: '#0F766E'
    },
    {
        id: 'biz-ledgers',
        name: 'Udhaar & Credit Control',
        description: 'Customer & supplier ledgers, credit limit guards, receivable aging, and payment reminders.',
        icon: Users,
        color: '#7C3AED'
    },
    {
        id: 'biz-procurement',
        name: 'ITC & Landed Cost',
        description: 'Input Tax Credit tracking, debit/credit notes, supplier PO sync, and landed cost allocation.',
        icon: ShoppingBag,
        color: '#047857'
    },
    {
        id: 'biz-payroll',
        name: 'Payroll & Sub-IDs',
        description: 'Salary structures, attendance-linked deductions, payslips, and role-scoped staff Sub-IDs.',
        icon: Banknote,
        color: '#B45309'
    },
    {
        id: 'biz-audit',
        name: 'CA & Audit Desk',
        description: 'Chartered Accountant collaboration, audit phase checklists, document locking, and Balance Sheet sign-off.',
        icon: Briefcase,
        color: '#BE123C'
    }
];

export const SUBSCRIPTION_TIERS = [
    {
        name: 'Trial',
        badge: 'Full Exploration',
        tagline: 'Experience the unified ecosystem with full workflow access.',
        highlight: false
    },
    {
        name: 'Free',
        badge: 'Starter Access',
        tagline: 'Core workspace access to get started with basic operations.',
        highlight: false
    },
    {
        name: 'Starter',
        badge: 'Small Business',
        tagline: 'Essential GST billing, inventory, and customer ledger tools.',
        highlight: false
    },
    {
        name: 'Standard',
        badge: 'Popular Choice',
        tagline: 'Multi-module billing, tax summaries, and staff Sub-ID support.',
        highlight: true
    },
    {
        name: 'Growth',
        badge: 'Scaling Teams',
        tagline: 'Expanded branch, warehouse, procurement, and audit capabilities.',
        highlight: false
    },
    {
        name: 'Elite Suite',
        badge: 'Complete Ecosystem',
        tagline: 'Full platform power for multi-branch enterprises and high volume.',
        highlight: false
    }
];

export const WHY_CHOOSE_BENEFITS = [
    'All-in-one integrated business solutions',
    'One centralized platform',
    'Complete business operations management',
    'Indian GST-oriented workflows',
    'Multi-branch support',
    'Main showroom and warehouse control',
    'Staff Sub-ID permissions',
    'CA and auditor collaboration',
    'POS and retail billing',
    'Integrated financial tools',
    'Centralized reports and analytics',
    'Flexible subscription options'
];

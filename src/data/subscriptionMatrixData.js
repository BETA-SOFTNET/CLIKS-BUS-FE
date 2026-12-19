// Cliks Business — Complete 5-Tier Subscription Feature Allocation Matrix & Add-Ons
// Tier 1: Starter (₹250/mo | ₹3,000/yr)
// Tier 2: Micro (₹583/mo | ₹6,996/yr)
// Tier 3: Standard (₹899/mo | ₹10,788/yr)
// Tier 4: Growth (₹1,499/mo | ₹17,988/yr)
// Tier 5: Elite (₹2,499/mo | ₹29,988/yr)

export const FULL_SUBSCRIPTION_MATRIX = [
    {
        category: '1. Core Subscription & Limits',
        id: 'core',
        icon: 'Layers',
        features: [
            { name: "Sub ID's Roles", starter: '❌ Locked (0)', micro: '❌ Locked', standard: "1 ID", growth: "3 ID's", elite: "5 ID's" },
            { name: "Yearly Sales Invoice Limit", starter: "5,000 /year", micro: "15,000 /year", standard: "30,000 /year", growth: "50,000 /year", elite: "1,00,000 /year" },
            { name: "Yearly Purchase Bill Limit", starter: "2,500 /year", micro: "7,500 /year", standard: "15,000 /year", growth: "25,000 /year", elite: "50,000 /year" },
            { name: "Active Stock SKUs (Products)", starter: "Yes", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" }
        ]
    },
    {
        category: '2. GST API & Compliance',
        id: 'gst',
        icon: 'FileCheck',
        features: [
            { name: "Live E-Invoicing (IRN/QR)", starter: "❌ Excluded (0/year)", micro: "❌ Excluded (0/year)", standard: "3,600 /year", growth: "7,200 /year", elite: "10,800 /year" },
            { name: "Live E-Way Bills", starter: "❌ Excluded (0/year)", micro: "❌ Excluded (0/year)", standard: "1,080 /year", growth: "1,800 /year", elite: "3,600 /year" }
        ]
    },
    {
        category: '3. Dashboard & Accounting',
        id: 'accounting',
        icon: 'BarChart3',
        features: [
            { name: "Business Overview Dashboard", starter: "Basic Overview", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Quick Action Center", starter: "Yes", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Finance - P&L & Balance Sheet", starter: "❌ Locked", micro: "P&L Only", standard: "Full Statements", growth: "Full Statements", elite: "Full + Branch Level" },
            { name: "Finance - Receivables & Payables", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Finance - Expense Breakdown", starter: "❌ Locked", micro: "Basic Groups", standard: "Full Breakdown", growth: "Full Breakdown", elite: "Sub-accounts & Cost Centers" },
            { name: "Finance - Bank Accounts", starter: "❌ Locked", micro: "1 Primary Account", standard: "3 bank accounts", growth: "5 bank accounts", elite: "10 bank accounts" },
            { name: "Finance - Cash & Bank Ledger", starter: "❌ Locked", micro: "Bank Statement CSV", standard: "Bank Rec (BRS)", growth: "BRS Rules", elite: "Multi-Bank + Auto-Rules" },
            { name: "Finance - Audit Center", starter: "❌ Locked", micro: "❌ Locked", standard: "Basic Auditor Role", growth: "Transaction Locking", elite: "Full Activity Audit Log" },
            { name: "Finance - GST Tax Summary & Day Book", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Finance - GSTR Reports (1, 2B, 3B)", starter: "❌ Locked", micro: "Offline CSV/PDF", standard: "GSTR-1 & 3B Reports", growth: "GSTR-1, 2B, 3B + IMS", elite: "Full GSTR + JSON Export" }
        ]
    },
    {
        category: '4. Purchases & Suppliers',
        id: 'purchases',
        icon: 'ShoppingBag',
        features: [
            { name: "Request Stock", starter: "❌ Locked", micro: "❌ Locked", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Purchase Orders (PO)", starter: "❌ Locked", micro: "Basic POs", standard: "Full POs", growth: "POs + Landed Cost", elite: "POs + Custom Workflows" },
            { name: "Purchase Bills & Invoice", starter: "Basic", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes + Vendor Portal" },
            { name: "Suppliers Profiles", starter: "Basic", micro: "Basic", standard: "Yes + Connected features", growth: "Yes + Connected features", elite: "Yes + Connected features" },
            { name: "Purchase Returns (Debit Notes)", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" }
        ]
    },
    {
        category: '5. Sales & Billing Center',
        id: 'sales',
        icon: 'Receipt',
        features: [
            { name: "Generate Invoice", starter: "Fixed Basic Templates", micro: "Cust. Templates", standard: "Advanced Templates", growth: "Advanced Templates", elite: "Unlimited White-label" },
            { name: "Sales Orders", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Sales Returns (Credit Notes)", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Delivery Challan", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Customer CRM Directory", starter: "Basic", micro: "Basic", standard: "Yes + Connected features", growth: "Yes + Connected features", elite: "Yes + Connected features" },
            { name: "Multi-Series Invoice Numbering", starter: "❌ Locked", micro: "Single Prefix", standard: "2 Prefixes", growth: "3 Prefixes", elite: "Unlimited Custom Series" },
            { name: "Remove Branding / White-Label", starter: "❌ Locked", micro: "❌ Locked", standard: "❌ Locked", growth: "Yes", elite: "Full White-Label" },
            { name: "Warranty Replacements", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Loyalty Points", starter: "❌ Locked", micro: "❌ Locked", standard: "Yes (Full access)", growth: "Yes (Full access)", elite: "Yes (Full access)" },
            { name: "Marketing Campaigns", starter: "❌ Locked", micro: "5 limit/day", standard: "10 limit/day", growth: "20 limit/day (Automated Triggers)", elite: "40 limit/day (Triggers & ROI Reports)" }
        ]
    },
    {
        category: '6. Products & Inventory',
        id: 'inventory',
        icon: 'Package',
        features: [
            { name: "Stock Valuation Dashboard & Stock Items", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Low Stock SKU Alerts", starter: "Yes", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Categories & Subcategories", starter: "❌ Locked", micro: "Categories only (no Subcategories)", standard: "Full access", growth: "Full access", elite: "Full access" },
            { name: "Bulk Import & Export (CSV)", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Product Master Management (HSN/Barcode)", starter: "Yes", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Warehouse Locations", starter: "❌ Locked", micro: "❌ Locked", standard: "Yes", growth: "Yes", elite: "Yes" }
        ]
    },
    {
        category: '7. POS (Point of Sale), Simple Billing & Reports',
        id: 'pos',
        icon: 'MonitorSmartphone',
        features: [
            { name: "POS Checkout Interface", starter: "❌ Locked", micro: "Basic POS Terminal", standard: "POS Terminal + Loyalty Points", growth: "Advanced POS + Basic Kiosk Mode", elite: "Advanced POS + Customizable Kiosk Mode" },
            { name: "Sold by Weight Toggle", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes + Weigh Scale Sync" },
            { name: "Hold / Clear Cart", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Payment Split (Cash/UPI/Card)", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Thermal Receipt Printing", starter: "❌ Locked", micro: "1 Format", standard: "2 Formats", growth: "Custom Layouts", elite: "Custom Layouts + Logo" },
            { name: "Simple Billing", starter: "Yes", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Barcode Generation", starter: "❌ Locked", micro: "Basic support", standard: "Yes (Full access)", growth: "Yes (Full access)", elite: "Yes (Full access)" },
            { name: "Reports Department", starter: "Monthly only (up to 3)", micro: "Monthly only (up to 5)", standard: "Custom Date Reports (8)", growth: "Yes (Full access)", elite: "Yes (Full access)" }
        ]
    },
    {
        category: '8. HR, Staff & Payroll',
        id: 'hr',
        icon: 'Users',
        features: [
            { name: "HR & Employees Database", starter: "❌ Locked", micro: "Basic (5 Staff)", standard: "Basic (10 Staff)", growth: "Advanced (25 Staff)", elite: "Elite (100 Staff)" },
            { name: "Leaves & Shift Rosters", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Staff Reimbursements", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Active Payroll", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Automated Payroll Processing", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Full Sync to Accounts" }
        ]
    },
    {
        category: '9. Payments Section',
        id: 'payments',
        icon: 'Wallet',
        features: [
            { name: "Transactions Console (Inflow & Outflow)", starter: "Unlimited (View & Basic Search)", micro: "Unlimited (View & Basic Search)", standard: "Unlimited + CSV Export", growth: "Manual RECON & PDF/Excel Export", elite: "Auto-RECON, Bulk Audit & CA Export" },
            { name: "Bank & Cash Registers", starter: "❌ Locked", micro: "❌ Locked", standard: "Cash Register + Up to 2 Banks", growth: "Cash Register + Up to 5 Bank Accounts", elite: "Cash + 10 Banks + Multi-Bank Auto-Recon" },
            { name: "People Network Contacts", starter: "No Connection Requests", micro: "No Connection Requests", standard: "Financial Groups only", growth: "Connected features with colleagues", elite: "All features" },
            { name: "Financial Groups & Requests", starter: "Up to 2 Active Groups", micro: "Up to 2 Active Groups", standard: "Up to 15 Active Groups", growth: "Unlimited Groups", elite: "Unlimited Groups" },
            { name: "Split & Collect", starter: "No Connection / 15 Splits", micro: "No Connection / 15 Splits", standard: "Unlimited Splits", growth: "Connected + Unlimited Splits", elite: "Doc Upload + Reminder Feature" },
            { name: "Financial Planner", starter: "Yes", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Financial Tools Hub & Toolkit Previews", starter: "Preview + 2 Basic Calculators", micro: "Preview + 2 Basic Calculators", standard: "All 4 Calculators + Search", growth: "Full 6-Workspace Hub", elite: "Full 6-Workspace Hub + Download Doc" },
            { name: "Fund Segregation Wallets", starter: "Up to 5 Active Wallets", micro: "Up to 5 Active Wallets", standard: "Up to 15 Wallets", growth: "Unlimited Wallets", elite: "Unlimited Wallets" }
        ]
    }
];

export const SUBSCRIPTION_ADDONS = [
    {
        id: 'extra_sub_ids',
        name: 'Extra Sub IDs',
        description: 'Add additional staff logins with custom role permissions for billing clerks, salesmen, and warehouse managers.',
        monthlyPrice: '₹119 / user / month',
        yearlyPrice: '₹1,428 / user / year',
        unitPriceMonthly: 119,
        unitPriceYearly: 1428,
        unitLabel: 'user',
        minTier: '2nd plan (Tier 2 Micro and above)',
        minTierRank: 2
    },
    {
        id: 'extra_branches',
        name: 'Extra Branches',
        description: 'Add dedicated showroom or godown locations with isolated stock tracking, local tax filing, and unique billing prefixes. Operates with independent GSTINs, purchases stock from your central hub as B2B sales (rather than simple inventory transfers), and maintains separate books.',
        monthlyPrice: '₹600 / branch / month',
        yearlyPrice: '₹7,200 / branch / year (if billed annually) + 10,000 Invoices + 1 Warehouse',
        unitPriceMonthly: 600,
        unitPriceYearly: 7200,
        unitLabel: 'branch',
        minTier: 'Last two plans (Tier 4 Growth and Tier 5 Elite)',
        minTierRank: 4
    },
    {
        id: 'cloud_storage',
        name: 'Cloud Storage',
        description: 'Expand cloud document storage to store purchase bills, vendor receipts, delivery challans, and item images.',
        monthlyPrice: '10 GB: ₹149 / mo | 25 GB: ₹349 / mo | 50 GB: ₹599 / mo',
        yearlyPrice: '10 GB: ₹1,788 / yr + usage | 25 GB: ₹4,188 / yr + usage | 50 GB: ₹7,188 / yr + usage',
        options: [
            { id: '10gb', label: '10 GB', monthly: 149, yearly: 1788 },
            { id: '25gb', label: '25 GB', monthly: 349, yearly: 4188 },
            { id: '50gb', label: '50 GB', monthly: 599, yearly: 7188 }
        ],
        unitLabel: 'pack',
        maxQty: 1,
        minTier: 'All plans',
        minTierRank: 1
    },
    {
        id: 'eway_bill_packs',
        name: 'E-Way Bill Packs',
        description: 'Top-up pack of 500 direct GST portal API credits for generating transport permits and signed e-invoices when yearly quotas are exceeded.',
        monthlyPrice: '₹299 / pack (500 APIs)',
        yearlyPrice: '₹299 / pack (500 APIs)',
        unitPriceMonthly: 299,
        unitPriceYearly: 299,
        unitLabel: 'pack',
        minTier: '3rd plan (Tier 3 Standard and above)',
        minTierRank: 3
    },
    {
        id: 'priority_support',
        name: 'Priority Support',
        description: 'Access dedicated phone hotline with under 30-minute SLA, dedicated CA account manager, and screen-share assistance.',
        monthlyPrice: '₹799 / month',
        yearlyPrice: '₹9,588 / year',
        unitPriceMonthly: 799,
        unitPriceYearly: 9588,
        unitLabel: 'plan',
        maxQty: 1,
        minTier: '3rd plan (Tier 3 Standard and above)',
        minTierRank: 3
    },
    {
        id: 'sales_einvoice_packs',
        name: 'Sales E-Invoice Packs',
        description: 'Dedicated sales E-invoice APIs to extend yearly quotas, giving instant access to higher usability of IRN generation.',
        monthlyPrice: '₹299 / pack (500 APIs)',
        yearlyPrice: '₹299 / pack (500 APIs)',
        unitPriceMonthly: 299,
        unitPriceYearly: 299,
        unitLabel: 'pack',
        minTier: '3rd plan (Tier 3 Standard and above)',
        minTierRank: 3
    },
    {
        id: 'employees',
        name: 'Employees',
        description: 'Use the Employee add-on to add more employees and manage their payroll, personal details, and IT declarations efficiently.',
        monthlyPrice: '₹60 / employee / month',
        yearlyPrice: '₹720 / employee / year',
        unitPriceMonthly: 60,
        unitPriceYearly: 720,
        unitLabel: 'employee',
        minTier: '2nd plan (Tier 2 Micro and above)',
        minTierRank: 2
    }
];

export const CLIKS_OPTIONAL_ADDONS = SUBSCRIPTION_ADDONS.map((a) => ({
    ...a,
    addon: a.name,
    desc: a.description,
    price: a.monthlyPrice,
    yearlyPrice: a.yearlyPrice,
    minTier: a.minTier
}));

export const ZOHO_CLIKS_COMPARISON = [];

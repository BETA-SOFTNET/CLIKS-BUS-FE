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
            { name: "Sub ID's Roles", starter: '❌ Locked (0)', micro: "2 ID's", standard: "5 ID's", growth: "10 ID's", elite: "20 ID's" },
            { name: "Yearly Sales Invoice Limit", starter: "5,000 /year", micro: "15,000 /year", standard: "30,000 /year", growth: "50,000 /year", elite: "1,00,000 /year" },
            { name: "Yearly Purchase Bill Limit", starter: "2,500 /year", micro: "7,500 /year", standard: "15,000 /year", growth: "25,000 /year", elite: "Unlimited" },
            { name: "Active Stock SKUs (Products)", starter: "Yes", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" }
        ]
    },
    {
        category: '2. GST API & Compliance',
        id: 'gst',
        icon: 'FileCheck',
        features: [
            { name: "Live E-Invoicing (IRN/QR)", starter: "❌ Excluded (0/day)", micro: "❌ Excluded (0/day)", standard: "Up to 10/day (300/mo)", growth: "Up to 20/day (600/mo)", elite: "Up to 30/day (900/mo)" },
            { name: "Live E-Way Bills", starter: "❌ Excluded (0/day)", micro: "❌ Excluded (0/day)", standard: "Up to 3/day (90/mo)", growth: "Up to 5/day (150/mo)", elite: "Up to 10/day (300/mo)" },
            { name: "GSTIN Validation API", starter: "❌ Excluded", micro: "1/day", standard: "2/day", growth: "3/day", elite: "5/day" }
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
            { name: "Finance - Bank Accounts", starter: "❌ Locked", micro: "1 Primary", standard: "3", growth: "5", elite: "10" },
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
            { name: "Suppliers Profiles", starter: "50", micro: "500", standard: "2,500", growth: "7,500", elite: "15,000" },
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
            { name: "Customer CRM Directory", starter: "100 Customers", micro: "1,000 Customers", standard: "5,000 Customers", growth: "15,000 Customers", elite: "Unlimited" },
            { name: "Multi-Series Invoice Numbering", starter: "❌ Locked", micro: "Single Prefix", standard: "2 Prefixes", growth: "5 Prefixes", elite: "Unlimited Custom Series" },
            { name: "Remove Branding / White-Label", starter: "❌ Locked", micro: "❌ Locked", standard: "❌ Locked", growth: "Yes", elite: "Full White-Label" },
            { name: "Warranty Replacements", starter: "❌ Locked", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Loyalty Points", starter: "❌ Locked", micro: "Basic rules", standard: "VIP Tiers", growth: "Yes (Full access)", elite: "Yes (Full Access)" },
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
            { name: "Warehouse Locations", starter: "❌ Locked", micro: "❌ Locked", standard: "1 Godown", growth: "3 Godowns", elite: "10 Godowns" }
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
            { name: "Bank & Cash Registers", starter: "❌ Locked", micro: "❌ Locked", standard: "Cash Register + Up to 2 Banks", growth: "Cash + Up to 5 Banks + Alerts", elite: "Cash + 10 Banks + Multi-Bank Auto-Recon" },
            { name: "People Network Contacts", starter: "No Connection Requests", micro: "No Connection Requests", standard: "Financial Groups only", growth: "Connected features with colleagues", elite: "All features" },
            { name: "Financial Groups & Requests", starter: "Up to 2 Active Groups", micro: "Up to 2 Active Groups", standard: "Up to 15 Active Groups", growth: "Unlimited Groups", elite: "Unlimited Groups" },
            { name: "Split & Collect", starter: "No Connection / 15 Splits", micro: "No Connection / 15 Splits", standard: "Unlimited Splits", growth: "Connected + Unlimited Splits", elite: "Doc Upload + Reminder Feature" },
            { name: "Financial Planner", starter: "Yes", micro: "Yes", standard: "Yes", growth: "Yes", elite: "Yes" },
            { name: "Financial Tools Hub & Toolkit Previews", starter: "Preview + 2 Basic Calculators", micro: "Preview + 2 Basic Calculators", standard: "All 4 Calculators + Search", growth: "Full 6-Workspace Hub", elite: "Full 6-Workspace Hub + Download Doc" },
            { name: "Fund Segregation Wallets", starter: "Up to 5 Active Wallets", micro: "Up to 5 Active Wallets", standard: "Up to 15 Wallets + Goal ETA", growth: "Unlimited Wallets", elite: "Unlimited Wallets" }
        ]
    }
];

export const SUBSCRIPTION_ADDONS = [
    {
        id: 'extra_sub_ids',
        name: 'Extra Sub IDs',
        description: 'Adds staff logins with custom role permissions for billing clerks, salesmen, and warehouse managers.',
        targetAudience: 'Growing teams needing more logins without upgrading the core plan.',
        monthlyPrice: '₹119 / user / mo',
        yearlyPrice: '₹1,428 / user / yr',
        minTier: 'Tier 2 (Micro) onwards'
    },
    {
        id: 'extra_branches_external',
        name: 'Extra Branches (External)',
        description: 'Independent GSTINs, buys stock from central hub as B2B sales (not simple transfers), and maintains separate books.',
        targetAudience: 'Franchises, partners, or sister firms with a different GSTIN.',
        monthlyPrice: '60% of subscription tier',
        yearlyPrice: '60% of subscription tier',
        minTier: 'Tier 4 & 5 (Growth & Elite)'
    },
    {
        id: 'extra_branches_internal',
        name: 'Extra Branches (Internal)',
        description: 'Showroom or godown locations with isolated stock tracking, local tax filing, and unique billing prefixes.',
        targetAudience: 'Multi-location retail chains, regional stockists, and expanding wholesalers.',
        monthlyPrice: '₹720 / branch / mo',
        yearlyPrice: '₹600 / branch / mo (billed annually)',
        minTier: 'Tier 4 & 5 (Growth & Elite)'
    },
    {
        id: 'cloud_storage',
        name: 'Cloud Storage',
        description: 'Stores purchase bills, vendor receipts, delivery challans, and item images for digital audit trails and CA compliance.',
        targetAudience: 'High-volume trading firms maintaining digital audit trails.',
        monthlyPrice: '₹149/mo (10 GB) | ₹499/mo (50 GB)',
        yearlyPrice: '₹1,788/yr (10 GB) | ₹5,988/yr (50 GB) + usage',
        minTier: 'All plans'
    },
    {
        id: 'eway_bill_packs',
        name: 'E-Way Bill Packs',
        description: 'Top-up for generating transport permits and e-invoices when the daily quota is exceeded.',
        targetAudience: 'Wholesalers, manufacturers, and interstate logistics traders.',
        monthlyPrice: '₹299 / pack (500 API credits)',
        yearlyPrice: '₹299 / pack (500 API credits)',
        minTier: 'Tier 3 (Standard) onwards'
    },
    {
        id: 'priority_support',
        name: 'Priority Support',
        description: 'Dedicated phone hotline with under 30-minute SLA, dedicated CA account manager, and screen-share assistance.',
        targetAudience: 'High-throughput retail stores and enterprise teams.',
        monthlyPrice: '₹799 / mo',
        yearlyPrice: '₹9,588 / yr',
        minTier: 'Tier 3 (Standard) onwards'
    },
    {
        id: 'sales_einvoice_packs',
        name: 'Sales E-Invoice Packs',
        description: 'Extra sales E-Invoice (IRN generation) API calls for businesses needing non-stop e-invoicing.',
        targetAudience: 'Medium-tier businesses exceeding daily IRN limits.',
        monthlyPrice: '₹299 / pack (500 API credits)',
        yearlyPrice: '₹299 / pack (500 API credits)',
        minTier: 'Tier 3 (Standard) onwards'
    },
    {
        id: 'extra_warehouses',
        name: 'Extra Warehouses',
        description: 'Adds new warehouses for dynamic storage management and detailed product allocation.',
        targetAudience: 'Large businesses needing multi-godown product allocation.',
        monthlyPrice: '₹399 / warehouse / mo',
        yearlyPrice: '₹4,788 / warehouse / yr (billed annually)',
        minTier: 'Tier 3 (Standard) onwards'
    },
    {
        id: 'extra_employees',
        name: 'Extra Employees',
        description: 'Adds employees beyond the plan default and manages their payroll, personal details, and IT declarations.',
        targetAudience: 'Growing teams needing additional staff payroll seats.',
        monthlyPrice: '₹60 / employee / mo',
        yearlyPrice: '₹720 / employee / yr',
        minTier: 'Tier 2 (Micro) onwards'
    }
];

export const CLIKS_OPTIONAL_ADDONS = SUBSCRIPTION_ADDONS.map((a) => ({
    addon: a.name,
    desc: a.description,
    audience: a.targetAudience,
    price: a.monthlyPrice,
    yearlyPrice: a.yearlyPrice,
    minTier: a.minTier
}));

export const ZOHO_CLIKS_COMPARISON = [];

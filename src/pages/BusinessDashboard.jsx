import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCurrency, useLanguage, useAuth, useBranch } from '../context';
import {
    LayoutDashboard,
    Briefcase,
    BarChart3,
    Users,
    TrendingUp,
    Package,
    ShoppingCart,
    Clock,
    Target,
    ArrowUpRight,
    Plus,
    X,
    Settings,
    UserPlus,
    FileText,
    Receipt,
    Undo2,
    Warehouse,
    Barcode,
    Wallet,
    Gift,
    Coins,
    Truck,
    Users2,
    Activity,
    Wrench,
    ShoppingBag,
    ShieldCheck,
    Calendar,
    CalendarDays,
    CheckCheck,
    SlidersHorizontal,
    ArrowUp,
    ArrowDown,
    Eye,
    EyeOff,
    RotateCcw,
    Layers,
    Search,
    ExternalLink,
    Filter,
    ChevronUp,
    ChevronDown
} from 'lucide-react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { reportsService, expensesService, purchasesService, settingsService } from '../services';
import { accountingService } from '../services/accountingService';
import '../App.css';

const DEFAULT_DASHBOARD_FEATURES = [
    {
        id: 'stats_grid',
        label: 'Financial KPI Overview',
        description: 'Total Invoices, Receivables, Payables, and Net Cash Flow metrics.',
        icon: LayoutDashboard,
        color: '#1B6B3A',
        enabled: true
    },
    {
        id: 'quick_actions',
        label: 'Quick Action Center',
        description: 'Instant one-click shortcuts to invoices, products, expenses, and key tools.',
        icon: Target,
        color: '#2563EB',
        enabled: true
    },
    {
        id: 'sales_performance',
        label: 'Sales Performance Analytics',
        description: 'Interactive monthly revenue graph with hover inspection and performance trends.',
        icon: TrendingUp,
        color: '#10B981',
        enabled: true
    },
    {
        id: 'top_products',
        label: 'Top Performing Products',
        description: 'Volume matrix and revenue drivers highlighting top sold inventory.',
        icon: Package,
        color: '#059669',
        enabled: true
    },
    {
        id: 'expense_distribution',
        label: 'Expense Distribution Breakdown',
        description: 'Categorized expenditure donut breakdown with interactive percentage legend.',
        icon: Receipt,
        color: '#EF4444',
        enabled: true
    }
];

const MASTER_SHORTCUTS = [
    // 🌟 Priority Invoicing & Point-of-Sale
    { id: 'new_invoice', label: 'New Invoice', path: '/sales/invoice?create=true', icon: Plus, color: '#10B981' },
    { id: 'sales_orders', label: 'Sales Orders', path: '/sales/orders', icon: ShoppingBag, color: '#2563EB' },
    { id: 'new_product', label: 'Add Product', path: '/inventory/products?create=true', icon: Package, color: '#059669' },
    { id: 'pos_billing', label: 'POS Billing', path: '/pos', icon: ShoppingCart, color: '#D97706' },
    { id: 'simple_billing', label: 'Simple Billing', path: '/billing/simple', icon: Receipt, color: '#10B981' },

    // 💼 Operational Expense & HR Shortcuts
    { id: 'new_expense', label: 'Add Expense', path: '/finance/expenses?create=true', icon: Receipt, color: '#EF4444' },
    { id: 'suppliers', label: 'Suppliers', path: '/purchases/suppliers?create=true', icon: Users, color: '#7C3AED' },

    // 🚀 Brand New Expansion Triggers
    { id: 'new_customer', label: 'Add Customer', path: '/sales/customers?create=true', icon: UserPlus, color: '#EC4899' },
    { id: 'new_purchase', label: 'New Purchase PO', path: '/purchases/purchases?create=true&tab=purchase-orders', icon: ShoppingCart, color: '#4338CA' },
    { id: 'staff_claim', label: 'Staff Claim', path: '/finance/expenses?claim=true', icon: FileText, color: '#BE185D' },
    { id: 'onboard_staff', label: 'Onboard Staff', path: '/hr/staff?create=true', icon: UserPlus, color: '#059669' },
    { id: 'gst_filing', label: 'GST Records', path: '/finance/gst', icon: BarChart3, color: '#F59E0B' },
    { id: 'marketing_hub', label: 'Marketing Hub', path: '/marketing', icon: Target, color: '#E11D48' },
    { id: 'ca_hub', label: 'Audit Center', path: '/finance/fintech', icon: Briefcase, color: '#004aad' },

    // 📦 Deep-linked Procurement & Returns
    { id: 'purchase_bills', label: 'Purchase Bills', path: '/purchases/purchases?tab=purchase-bills', icon: Receipt, color: '#0891B2' },
    { id: 'new_purchase_bill', label: 'New Purchase Bill', path: '/purchases/purchases?create=true&type=BILL&tab=purchase-bills', icon: Receipt, color: '#059669' },
    { id: 'purchase_returns', label: 'Purchase Returns', path: '/purchases/purchases?tab=purchase-returns', icon: Undo2, color: '#7C3AED' },
    { id: 'new_purchase_return', label: 'New Purchase Return', path: '/purchases/purchases?create=true&type=RETURN&tab=purchase-returns', icon: Undo2, color: '#DC2626' },
    { id: 'sales_returns', label: 'Sales Returns', path: '/sales/returns', icon: Undo2, color: '#EA580C' },

    // ⚙️ Inventory, Logistics & Barcoding
    { id: 'stock_management', label: 'Stock Management', path: '/inventory/stock', icon: Activity, color: '#2563EB' },
    { id: 'product_categories', label: 'Categories', path: '/inventory/categories', icon: Package, color: '#D97706' },
    { id: 'warehouse_godown', label: 'Godown/Warehouse', path: '/inventory/warehouse', icon: Warehouse, color: '#0284C7' },
    { id: 'barcode_gen', label: 'Barcode Generator', path: '/barcode', icon: Barcode, color: '#4F46E5' },

    // 💸 Payments, Ledger & Finance
    { id: 'split_collect', label: 'Split & Collect', path: '/payments/split-collect', icon: Users2, color: '#DB2777' },
    { id: 'payments_ledger', label: 'Payments Ledger', path: '/payments/transaction', icon: Coins, color: '#16A34A' },
    // { id: 'company_wallet', label: 'Wallet', path: '/payments/wallet', icon: Wallet, color: '#7C3AED' },
    { id: 'payment_people', label: 'People & Payees', path: '/payments/people', icon: Users, color: '#0284C7' },
    { id: 'payment_plan', label: 'Payment Planner', path: '/payments/plan', icon: Calendar, color: '#8B5CF6' },
    { id: 'loyalty_rewards', label: 'Loyalty Rewards', path: '/sales/loyalty', icon: Gift, color: '#EA580C' },
    { id: 'staff_payroll', label: 'Staff Payroll', path: '/hr/payroll', icon: FileText, color: '#D97706' },
    { id: 'accounting_ledger', label: 'Accounting', path: '/finance/accounting', icon: FileText, color: '#4F46E5' },
    { id: 'reports_hub', label: 'Business Reports', path: '/reports', icon: BarChart3, color: '#3B82F6' },

    // 🚚 Operations, Customization & CRM
    // { id: 'delivery_challan', label: 'Delivery Challan', path: '/sales/delivery', icon: Truck, color: '#0891B2' },
    { id: 'customization', label: 'Theme Customization', path: '/customization', icon: Wrench, color: '#475569' },
];

const BusinessDashboard = () => {
    const navigate = useNavigate();
    const { formatCurrency } = useCurrency();
    const { t } = useLanguage();
    const { user } = useAuth();
    const { activeBranchId, selectedBranchId, activeBranchName, isLocked } = useBranch();
    const isSubId = Boolean(user && (user.is_sub_id === true || user.role === 'sub_id' || user.role === 'SUB_ID'));
    
    // States for custom interactive SVGs
    const [hoveredSalesPoint, setHoveredSalesPoint] = useState(null);
    const [hoveredDonutSegment, setHoveredDonutSegment] = useState(null);
    const [dashboardPeriod, setDashboardPeriod] = useState('financial_year'); // 'today' | 'this_month' | 'financial_year' | 'all_time' | 'custom'

    // Custom Calendar Date Range states
    const todayStr = new Date().toISOString().split('T')[0];
    const firstDayOfMonthStr = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
    const [customFromDate, setCustomFromDate] = useState(firstDayOfMonthStr);
    const [customToDate, setCustomToDate] = useState(todayStr);

    // Modal states for Top Products and Expense Distribution drill-downs
    const [isTopProductsModalOpen, setIsTopProductsModalOpen] = useState(false);
    const [topProductsSearch, setTopProductsSearch] = useState('');
    const [topProductsSort, setTopProductsSort] = useState('revenue'); // 'revenue' | 'volume'

    const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
    const [selectedExpenseCategory, setSelectedExpenseCategory] = useState('All');
    const [expenseSearchQuery, setExpenseSearchQuery] = useState('');
    
    const queryClient = useQueryClient();

    // Query permanent user settings from cloud database
    const { data: userSettingsData } = useQuery({
        queryKey: ['userSettings'],
        queryFn: () => settingsService.getSettings(),
        staleTime: 5 * 60 * 1000
    });

    const [selectedShortcuts, setSelectedShortcuts] = useState(() => {
        const validIds = MASTER_SHORTCUTS.map(s => s.id);
        const saved = localStorage.getItem('cliks_dashboard_shortcuts');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) {
                    return parsed.filter(id => validIds.includes(id));
                }
            } catch(e) {}
        }
        return validIds;
    });
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalSelectedShortcuts, setModalSelectedShortcuts] = useState(selectedShortcuts);
    const [isSavingShortcuts, setIsSavingShortcuts] = useState(false);

    // Dashboard Features Customization State (Align, Reorder, Add, Remove)
    const [dashboardFeatures, setDashboardFeatures] = useState(() => {
        const saved = localStorage.getItem('cliks_dashboard_features');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    const merged = [];
                    parsed.forEach(item => {
                        const defaultItem = DEFAULT_DASHBOARD_FEATURES.find(d => d.id === (item.id || item));
                        if (defaultItem) {
                            merged.push({
                                ...defaultItem,
                                enabled: item.enabled !== undefined ? Boolean(item.enabled) : defaultItem.enabled
                            });
                        }
                    });
                    DEFAULT_DASHBOARD_FEATURES.forEach(defaultItem => {
                        if (!merged.some(m => m.id === defaultItem.id)) {
                            merged.push({ ...defaultItem, enabled: false });
                        }
                    });
                    return merged;
                }
            } catch (e) {}
        }
        return DEFAULT_DASHBOARD_FEATURES;
    });

    const [isDashboardCustomiseOpen, setIsDashboardCustomiseOpen] = useState(false);
    const [modalFeatures, setModalFeatures] = useState(dashboardFeatures);
    const [isSavingFeatures, setIsSavingFeatures] = useState(false);
    const [isSalesGraphCollapsed, setIsSalesGraphCollapsed] = useState(() => {
        try {
            return localStorage.getItem('cliks_sales_graph_collapsed') === 'true';
        } catch (e) {
            return false;
        }
    });

    // Sync shortcuts & features from database whenever settings are fetched
    useEffect(() => {
        const cloudShortcuts = userSettingsData?.data?.dashboard_shortcuts ?? 
                               userSettingsData?.dashboard_shortcuts ?? 
                               userSettingsData?.data?.dashboardShortcuts ?? 
                               userSettingsData?.dashboardShortcuts;
        const validIds = MASTER_SHORTCUTS.map(s => s.id);
        if (Array.isArray(cloudShortcuts)) {
            const filtered = cloudShortcuts.filter(id => validIds.includes(id));
            setSelectedShortcuts(filtered);
            setModalSelectedShortcuts(filtered);
            try {
                localStorage.setItem('cliks_dashboard_shortcuts', JSON.stringify(filtered));
            } catch (e) {}
        }

        const cloudFeatures = userSettingsData?.data?.dashboard_features ?? 
                              userSettingsData?.dashboard_features ??
                              userSettingsData?.data?.widgets ??
                              userSettingsData?.widgets;
        if (Array.isArray(cloudFeatures) && cloudFeatures.length > 0) {
            const merged = [];
            cloudFeatures.forEach(item => {
                const defaultItem = DEFAULT_DASHBOARD_FEATURES.find(d => d.id === (item.id || item));
                if (defaultItem) {
                    merged.push({
                        ...defaultItem,
                        enabled: item.enabled !== undefined ? Boolean(item.enabled) : defaultItem.enabled
                    });
                }
            });
            DEFAULT_DASHBOARD_FEATURES.forEach(defaultItem => {
                if (!merged.some(m => m.id === defaultItem.id)) {
                    merged.push({ ...defaultItem, enabled: false });
                }
            });
            setDashboardFeatures(merged);
            setModalFeatures(merged);
            try {
                localStorage.setItem('cliks_dashboard_features', JSON.stringify(merged.map(f => ({ id: f.id, enabled: f.enabled }))));
            } catch (e) {}
        }
    }, [userSettingsData]);

    const handleOpenModal = () => {
        setModalSelectedShortcuts([...selectedShortcuts]);
        setIsModalOpen(true);
    };

    const toggleModalShortcut = (id) => {
        setModalSelectedShortcuts(prev => {
            return prev.includes(id)
                ? prev.filter(s => s !== id)
                : [...prev, id];
        });
    };

    const allShortcutIds = MASTER_SHORTCUTS.map(s => s.id);
    const isAllModalSelected = MASTER_SHORTCUTS.length > 0 && modalSelectedShortcuts.length === MASTER_SHORTCUTS.length;

    const handleToggleSelectAllModal = () => {
        const next = isAllModalSelected ? [] : allShortcutIds;
        setModalSelectedShortcuts(next);
    };

    const handleSaveConfiguration = async () => {
        setIsSavingShortcuts(true);
        const toSave = [...modalSelectedShortcuts];
        setSelectedShortcuts(toSave);
        try {
            // Instantly save to localStorage
            localStorage.setItem('cliks_dashboard_shortcuts', JSON.stringify(toSave));
            
            // Persist permanently to backend database
            await settingsService.updateSettings({
                dashboard_shortcuts: toSave,
                dashboardShortcuts: toSave
            });
            
            // Invalidate query to refresh cached settings
            queryClient.invalidateQueries(['userSettings']);
        } catch (err) {
            console.warn('[Dashboard] Failed to save shortcuts to cloud settings:', err);
        } finally {
            setIsSavingShortcuts(false);
            setIsModalOpen(false);
        }
    };

    // Dashboard Layout Customization Handlers
    const handleOpenDashboardCustomise = () => {
        setModalFeatures([...dashboardFeatures]);
        setIsDashboardCustomiseOpen(true);
    };

    const handleToggleFeature = (id) => {
        setModalFeatures(prev => prev.map(f => f.id === id ? { ...f, enabled: !f.enabled } : f));
    };

    const handleMoveFeature = (index, direction) => {
        setModalFeatures(prev => {
            const next = [...prev];
            const targetIndex = direction === 'up' ? index - 1 : index + 1;
            if (targetIndex < 0 || targetIndex >= next.length) return prev;
            const [movedItem] = next.splice(index, 1);
            next.splice(targetIndex, 0, movedItem);
            return next;
        });
    };

    const handleResetDefaultFeatures = () => {
        setModalFeatures(DEFAULT_DASHBOARD_FEATURES.map(f => ({ ...f })));
    };

    const handleSaveDashboardFeatures = async () => {
        setIsSavingFeatures(true);
        const toSave = modalFeatures.map(f => ({ id: f.id, enabled: f.enabled }));
        setDashboardFeatures([...modalFeatures]);
        try {
            localStorage.setItem('cliks_dashboard_features', JSON.stringify(toSave));
            await settingsService.updateSettings({
                dashboard_features: toSave,
                widgets: toSave
            });
            queryClient.invalidateQueries(['userSettings']);
        } catch (err) {
            console.warn('[Dashboard] Failed to save dashboard features to cloud settings:', err);
        } finally {
            setIsSavingFeatures(false);
            setIsDashboardCustomiseOpen(false);
        }
    };

    // Analytics Queries
    const { data: dashboardSummary } = useQuery({
        queryKey: ['dashboardSummary', activeBranchId, dashboardPeriod, customFromDate, customToDate],
        queryFn: () => reportsService.getDashboardSummary({
            branch_id: activeBranchId,
            period: dashboardPeriod,
            from_date: dashboardPeriod === 'custom' ? customFromDate : undefined,
            to_date: dashboardPeriod === 'custom' ? customToDate : undefined
        }),
        retry: false
    });

    const { data: salesOverview } = useQuery({
        queryKey: ['salesOverviewDashboard', activeBranchId],
        queryFn: () => reportsService.getSalesOverview(activeBranchId),
        retry: false
    });

    const { data: topProducts } = useQuery({
        queryKey: ['topProductsDashboard', activeBranchId],
        queryFn: () => reportsService.getTopProducts(activeBranchId),
        retry: false
    });

    const { data: expensesCategoryReport } = useQuery({
        queryKey: ['expensesCategoryDashboard', activeBranchId],
        queryFn: () => expensesService.getCategoryReport(activeBranchId),
        retry: false
    });

    const { data: allExpensesData = [] } = useQuery({
        queryKey: ['allExpensesDashboard', activeBranchId],
        queryFn: () => expensesService.getExpenses(activeBranchId).catch(() => []),
        retry: false
    });

    const { data: customInvoicesData = [] } = useQuery({
        queryKey: ['customInvoicesDashboard', activeBranchId],
        queryFn: () => reportsService.getInvoices({ branch_id: activeBranchId, limit: 1000 }).then(res => Array.isArray(res) ? res : (res?.data || res?.invoices || [])).catch(() => []),
        enabled: dashboardPeriod === 'custom',
        retry: false
    });

    const { data: purchasesData } = useQuery({
        queryKey: ['purchases', activeBranchId],
        queryFn: () => purchasesService.getPurchases(activeBranchId),
        retry: false
    });

    const { data: trialBalanceData } = useQuery({
        queryKey: ['trialBalanceDashboard', activeBranchId],
        queryFn: () => accountingService.getTrialBalance(),
        retry: false
    });

    // Real dynamic financial calculations
    const rawPurchases = Array.isArray(purchasesData) 
        ? purchasesData 
        : (purchasesData?.data || purchasesData?.purchases || []);

    const purchasesAggregate = rawPurchases.reduce((acc, p) => 
        acc + (parseFloat(p.grand_total ?? p.total_amount ?? p.total ?? p.amount ?? 0) || 0), 0);

    // Read period-scoped breakdown or fall back to total
    const isCustomDateMatch = (dateVal) => {
        if (!dateVal || !customFromDate || !customToDate) return false;
        const dStr = String(dateVal).slice(0, 10);
        return dStr >= customFromDate && dStr <= customToDate;
    };

    const customSalesAggregate = dashboardPeriod === 'custom'
        ? customInvoicesData.reduce((acc, inv) => {
            const d = inv.invoice_date || inv.date || inv.created_at;
            if (!isCustomDateMatch(d)) return acc;
            return acc + (parseFloat(inv.grand_total ?? inv.total_amount ?? inv.total ?? inv.amount ?? 0) || 0);
        }, 0)
        : 0;

    const customPurchasesAggregate = dashboardPeriod === 'custom'
        ? rawPurchases.reduce((acc, p) => {
            const d = p.purchase_date || p.bill_date || p.date || p.created_at;
            if (!isCustomDateMatch(d)) return acc;
            return acc + (parseFloat(p.grand_total ?? p.total_amount ?? p.total ?? p.amount ?? 0) || 0);
        }, 0)
        : 0;

    const customExpensesAggregate = dashboardPeriod === 'custom'
        ? (Array.isArray(allExpensesData) ? allExpensesData : (allExpensesData?.data || [])).reduce((acc, e) => {
            const d = e.expense_date || e.date || e.created_at;
            if (!isCustomDateMatch(d)) return acc;
            return acc + (parseFloat(e.amount ?? e.total_amount ?? e.total ?? 0) || 0);
        }, 0)
        : 0;

    const activeBreakdown = dashboardSummary?.breakdown?.[dashboardPeriod];

    const totalPurchasesAmount = dashboardPeriod === 'custom'
        ? (activeBreakdown?.purchases && Number(activeBreakdown.purchases) > 0 ? Number(activeBreakdown.purchases) : customPurchasesAggregate)
        : (activeBreakdown?.purchases !== undefined
            ? Number(activeBreakdown.purchases)
            : ((dashboardSummary?.total_purchases !== undefined && dashboardSummary?.total_purchases !== null && !isNaN(Number(dashboardSummary.total_purchases)))
                ? Number(dashboardSummary.total_purchases)
                : (purchasesAggregate || 0)));

    const totalSalesAmount = dashboardPeriod === 'custom'
        ? (activeBreakdown?.sales && Number(activeBreakdown.sales) > 0 ? Number(activeBreakdown.sales) : customSalesAggregate)
        : (activeBreakdown?.sales !== undefined
            ? Number(activeBreakdown.sales)
            : ((dashboardSummary?.total_sales !== undefined && dashboardSummary?.total_sales !== null && !isNaN(Number(dashboardSummary.total_sales)))
                ? Number(dashboardSummary.total_sales)
                : (Number(salesOverview?.total_sales ?? salesOverview?.data?.total_sales) || 0)));

    const totalExpensesAmount = dashboardPeriod === 'custom'
        ? (activeBreakdown?.expenses && Number(activeBreakdown.expenses) > 0 ? Number(activeBreakdown.expenses) : customExpensesAggregate)
        : (activeBreakdown?.expenses !== undefined
            ? Number(activeBreakdown.expenses)
            : ((dashboardSummary?.total_expenses !== undefined && dashboardSummary?.total_expenses !== null && !isNaN(Number(dashboardSummary.total_expenses)))
                ? Number(dashboardSummary.total_expenses)
                : ((expensesCategoryReport && expensesCategoryReport.length > 0)
                    ? expensesCategoryReport.reduce((acc, e) => acc + (parseFloat(e.total_amount || e.total || 0)), 0)
                    : 0)));

    const estimatedNetProfit = totalSalesAmount - totalExpensesAmount;

    const periodLabelMap = {
        today: 'Today',
        this_month: 'This Month',
        financial_year: dashboardSummary?.fy_label || 'FY 2026-27',
        all_time: 'All Time',
        custom: customFromDate && customToDate ? `${customFromDate} to ${customToDate}` : 'Custom'
    };
    const periodKeyMap = {
        today: 'today',
        this_month: 'thisMonth',
        financial_year: 'financialYear',
        all_time: 'allTime',
        custom: 'custom'
    };
    const currentPeriodBadge = dashboardPeriod === 'custom'
        ? (customFromDate && customToDate ? `${customFromDate} to ${customToDate}` : 'Custom Range')
        : dashboardPeriod === 'financial_year' && dashboardSummary?.fy_label
            ? dashboardSummary.fy_label
            : (t ? t(periodKeyMap[dashboardPeriod] || 'financialYear', periodLabelMap[dashboardPeriod] || 'FY 2026-27') : (periodLabelMap[dashboardPeriod] || 'FY 2026-27'));

    const DONUT_COLORS = ['#1B6B3A', '#10B981', '#059669', '#34D399', '#6EE7B7', '#A7F3D0'];

    const rawExpenses = (expensesCategoryReport?.data || expensesCategoryReport || []);
    const totalExpCategorySum = rawExpenses.reduce((acc, cat) => acc + (parseFloat(cat.total_amount || cat.amount || cat.total || 0)), 0);

    const finalExpenseCategories = rawExpenses.map(cat => ({
        name: cat.category_name || cat.category || cat.name || 'Operating',
        value: parseFloat(cat.total_amount || cat.amount || cat.total || 0),
        pct: totalExpCategorySum > 0 ? ((parseFloat(cat.total_amount || cat.amount || cat.total || 0)) / totalExpCategorySum) * 100 : 0
    })).sort((a, b) => b.value - a.value);

    // Top Products list and max quantity for progress bar calculation
    const rawTopProducts = useMemo(() => {
        const list = Array.isArray(topProducts)
            ? topProducts
            : (topProducts?.data || []);
        return list;
    }, [topProducts]);

    const maxProductSoldQty = useMemo(() => {
        if (!rawTopProducts || rawTopProducts.length === 0) return 1;
        const max = Math.max(...rawTopProducts.map(p => Number(p.sold || p.total_quantity || 0)));
        return max > 0 ? max : 1;
    }, [rawTopProducts]);

    const filteredTopProducts = useMemo(() => {
        let list = [...rawTopProducts];
        if (topProductsSearch.trim()) {
            const q = topProductsSearch.toLowerCase();
            list = list.filter(p => 
                (p.name && p.name.toLowerCase().includes(q)) ||
                (p.sku && p.sku.toLowerCase().includes(q)) ||
                (p.category && p.category.toLowerCase().includes(q))
            );
        }
        if (topProductsSort === 'volume') {
            list.sort((a, b) => Number(b.sold ?? b.total_quantity ?? 0) - Number(a.sold ?? a.total_quantity ?? 0));
        } else {
            // 'revenue' default
            list.sort((a, b) => Number(b.total_sales ?? 0) - Number(a.total_sales ?? 0));
        }
        return list;
    }, [rawTopProducts, topProductsSearch, topProductsSort]);

    // Raw expenses list for the detailed drill-down modal
    const rawAllExpenses = useMemo(() => {
        return Array.isArray(allExpensesData)
            ? allExpensesData
            : (allExpensesData?.data?.expenses || allExpensesData?.expenses || allExpensesData?.data || []);
    }, [allExpensesData]);

    const filteredModalExpenses = useMemo(() => {
        let list = [...rawAllExpenses];
        if (selectedExpenseCategory && selectedExpenseCategory !== 'All') {
            list = list.filter(e => {
                const cat = e.category_name || e.category || 'Operating';
                return cat.toLowerCase() === selectedExpenseCategory.toLowerCase();
            });
        }
        if (expenseSearchQuery.trim()) {
            const q = expenseSearchQuery.toLowerCase();
            list = list.filter(e => 
                (e.expense_number && e.expense_number.toLowerCase().includes(q)) ||
                (e.payee_name && e.payee_name.toLowerCase().includes(q)) ||
                (e.description && e.description.toLowerCase().includes(q)) ||
                (e.category_name && e.category_name.toLowerCase().includes(q)) ||
                (e.payment_mode && e.payment_mode.toLowerCase().includes(q))
            );
        }
        return list;
    }, [rawAllExpenses, selectedExpenseCategory, expenseSearchQuery]);

    const stats = [
        { label: `${t ? t('salesRevenue', 'Sales Revenue') : 'Sales Revenue'} (${currentPeriodBadge})`, value: formatCurrency(totalSalesAmount), change: currentPeriodBadge, color: '#059669', icon: TrendingUp },
        { label: `${t ? t('purchases', 'Purchases') : 'Purchases'} (${currentPeriodBadge})`, value: formatCurrency(totalPurchasesAmount), change: currentPeriodBadge, color: '#2563EB', icon: ShoppingCart },
        { label: `${t ? t('expenses', 'Expenses') : 'Expenses'} (${currentPeriodBadge})`, value: formatCurrency(totalExpensesAmount), change: currentPeriodBadge, color: '#D97706', icon: Receipt },
        { label: `${t ? t('estNetProfit', 'Est. Net Profit') : 'Est. Net Profit'} (${currentPeriodBadge})`, value: formatCurrency(estimatedNetProfit), change: currentPeriodBadge, color: estimatedNetProfit >= 0 ? '#10B981' : '#DC2626', icon: ArrowUpRight },
    ];

    // Data formatters for Custom SVG Sales Graph
    const rawSalesArray = salesOverview?.monthly_sales || salesOverview?.data?.monthly_sales || [
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    ];
    
    // Fill to 12 months if short
    const salesData = [...rawSalesArray];
    while(salesData.length < 12) salesData.push(0);
    
    const monthsLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const maxSales = Math.max(...salesData, 100000);

    const svgWidth = 850;
    const svgHeight = 135;
    const paddingLeft = 40;
    const paddingRight = 15;
    const paddingTop = 10;
    const paddingBottom = 22;
    const chartWidth = svgWidth - paddingLeft - paddingRight;
    const chartHeight = svgHeight - paddingTop - paddingBottom;

    const salesPoints = salesData.map((val, idx) => {
        const x = paddingLeft + (idx / 11) * chartWidth;
        const y = paddingTop + chartHeight - (val / maxSales) * chartHeight;
        return { x, y, val, month: monthsLabels[idx] };
    });

    const linePath = salesPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    const areaPath = salesPoints.length > 0 
        ? `${linePath} L ${salesPoints[salesPoints.length - 1].x} ${paddingTop + chartHeight} L ${salesPoints[0].x} ${paddingTop + chartHeight} Z`
        : '';

    return (
        <div className="premium-container" style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box' }}>
            {/* Header */}
            <div className="dashboard-header" style={{ flexShrink: 0 }}>
                <div className="dashboard-header-title">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <h1>{t('businessOverview', 'Business Overview')}</h1>
                        {activeBranchId && (
                            <span style={{
                                padding: '4px 12px',
                                borderRadius: '999px',
                                fontSize: '12px',
                                fontWeight: '800',
                                backgroundColor: '#ECFDF5',
                                color: '#059669',
                                border: '1px solid #A7F3D0',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px'
                            }}>
                                📍 {activeBranchName} {isLocked ? '(Showroom Manager)' : ''}
                            </span>
                        )}
                    </div>
                    <p>
                        {activeBranchId
                            ? `Displaying sales, monthly trends and inventory metrics scoped strictly to ${activeBranchName}.`
                            : t('monitorPerformance', 'Monitor your enterprise performance and operations.')
                        }
                    </p>
                </div>
                <div className="dashboard-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    {/* Period Filter Pill Switcher */}
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        background: '#F1F5F9',
                        padding: '4px',
                        borderRadius: '14px',
                        border: '1px solid #E2E8F0',
                        gap: '4px'
                    }}>
                        {[
                            { id: 'today', label: 'Today', key: 'today' },
                            { id: 'this_month', label: 'This Month', key: 'thisMonth' },
                            { id: 'financial_year', label: dashboardSummary?.fy_label || 'FY 2026-27', key: 'financialYear' },
                            { id: 'all_time', label: 'All Time', key: 'allTime' },
                            { id: 'custom', label: 'Calendar', key: 'calendar', icon: Calendar }
                        ].map(p => {
                            const isSelected = dashboardPeriod === p.id;
                            const IconComponent = p.icon;
                            return (
                                <button
                                    key={p.id}
                                    onClick={() => setDashboardPeriod(p.id)}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        padding: '0.45rem 0.85rem',
                                        borderRadius: '10px',
                                        border: 'none',
                                        fontWeight: '800',
                                        fontSize: '0.78rem',
                                        cursor: 'pointer',
                                        background: isSelected ? '#1B6B3A' : 'transparent',
                                        color: isSelected ? 'white' : '#64748B',
                                        boxShadow: isSelected ? '0 2px 4px rgba(27, 107, 58, 0.2)' : 'none',
                                        transition: 'all 0.15s ease'
                                    }}
                                >
                                    {IconComponent && <IconComponent size={13} color={isSelected ? 'white' : '#64748B'} />}
                                    {p.id === 'financial_year' && dashboardSummary?.fy_label ? dashboardSummary.fy_label : (t ? t(p.key, p.label) : p.label)}
                                </button>
                            );
                        })}
                    </div>

                    {dashboardPeriod === 'custom' && (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: '#FFFFFF',
                            padding: '4px 10px',
                            borderRadius: '12px',
                            border: '1.5px solid #1B6B3A',
                            boxShadow: '0 2px 8px rgba(27, 107, 58, 0.12)'
                        }}>
                            <Calendar size={13} color="#1B6B3A" />
                            <span style={{ fontSize: '0.75rem', fontWeight: '750', color: '#475569' }}>From:</span>
                            <input
                                type="date"
                                value={customFromDate}
                                max={customToDate || todayStr}
                                onChange={(e) => setCustomFromDate(e.target.value)}
                                style={{
                                    border: '1px solid #CBD5E1',
                                    borderRadius: '6px',
                                    padding: '2px 6px',
                                    fontSize: '0.75rem',
                                    fontWeight: '700',
                                    color: '#0F172A',
                                    outline: 'none',
                                    cursor: 'pointer'
                                }}
                            />
                            <span style={{ fontSize: '0.75rem', fontWeight: '750', color: '#475569' }}>To:</span>
                            <input
                                type="date"
                                value={customToDate}
                                min={customFromDate || undefined}
                                max={todayStr}
                                onChange={(e) => setCustomToDate(e.target.value)}
                                style={{
                                    border: '1px solid #CBD5E1',
                                    borderRadius: '6px',
                                    padding: '2px 6px',
                                    fontSize: '0.75rem',
                                    fontWeight: '700',
                                    color: '#0F172A',
                                    outline: 'none',
                                    cursor: 'pointer'
                                }}
                            />
                        </div>
                    )}

                    <button
                        onClick={handleOpenDashboardCustomise}
                        style={{
                            padding: '0.65rem 1.4rem',
                            borderRadius: '12px',
                            background: '#1B6B3A',
                            color: 'white',
                            border: 'none',
                            fontWeight: '750',
                            fontSize: '0.9rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.6rem',
                            boxShadow: '0 4px 14px rgba(27, 107, 58, 0.2)',
                            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
                        }}
                        onMouseOver={(e) => {
                            e.currentTarget.style.transform = 'translateY(-2px)';
                            e.currentTarget.style.boxShadow = '0 6px 18px rgba(27, 107, 58, 0.3)';
                        }}
                        onMouseOut={(e) => {
                            e.currentTarget.style.transform = 'translateY(0)';
                            e.currentTarget.style.boxShadow = '0 4px 14px rgba(27, 107, 58, 0.2)';
                        }}
                    >
                        <SlidersHorizontal size={17} strokeWidth={2.3} /> {t('customiseDashboard', 'Customise Dashboard')}
                    </button>
                </div>
            </div>

            {/* Scrollable Dashboard Content */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: '2rem' }}>
                {dashboardFeatures.filter(f => f.enabled).length > 0 ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" style={{ boxSizing: 'border-box' }}>
                        {dashboardFeatures.filter(f => f.enabled).map(feature => {
                            switch (feature.id) {
                                case 'stats_grid':
                                    return (
                                        <div key="stats_grid" className="col-span-1 lg:col-span-12" style={{ marginBottom: '0.5rem' }}>
                                            <div className="dashboard-stats-grid">
                                                {stats.map((stat, idx) => (
                                                    <div key={idx} className="dashboard-stat-card">
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                                            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: `${stat.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color }}>
                                                                <stat.icon size={20} />
                                                            </div>
                                                            <span style={{ fontSize: '0.75rem', fontWeight: '700', color: '#059669', background: '#F0FDF4', padding: '0.25rem 0.5rem', borderRadius: '6px' }}>{stat.change}</span>
                                                        </div>
                                                        <h3 style={{ fontSize: '0.85rem', fontWeight: '600', color: '#64748B', marginBottom: '0.5rem' }}>{stat.label}</h3>
                                                        <p style={{ fontSize: '1.5rem', fontWeight: '800', color: '#1E293B' }}>{stat.value}</p>
                                                    </div>
                                                ))}
                                            </div>

                                            {/* Period Comparison Ribbon */}
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                background: 'white',
                                                borderRadius: '16px',
                                                border: '1px solid #E2E8F0',
                                                padding: '0.85rem 1.25rem',
                                                marginTop: '0.85rem',
                                                boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                                                flexWrap: 'wrap',
                                                gap: '0.75rem'
                                            }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', fontWeight: '800', color: '#0F172A' }}>
                                                    <span style={{ fontSize: '1rem' }}>⏱️</span>
                                                    <span>{t ? t('salesByTimeframe', 'Sales By Timeframe') : 'Sales By Timeframe'}:</span>
                                                    <span style={{ background: '#ECFDF5', color: '#065F46', padding: '2px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: '850', border: '1px solid #A7F3D0' }}>
                                                        {t ? t('viewing', 'Viewing') : 'Viewing'}: {currentPeriodBadge}
                                                    </span>
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.78rem', fontWeight: '750', color: '#64748B', flexWrap: 'wrap' }}>
                                                    <span>{t ? t('today', 'Today') : 'Today'}: <strong style={{ color: '#0F172A' }}>{formatCurrency(dashboardSummary?.breakdown?.today?.sales || 0)}</strong></span>
                                                    <span style={{ color: '#CBD5E1' }}>•</span>
                                                    <span>{t ? t('thisMonth', 'This Month') : 'This Month'}: <strong style={{ color: '#0F172A' }}>{formatCurrency(dashboardSummary?.breakdown?.this_month?.sales || 0)}</strong></span>
                                                    <span style={{ color: '#CBD5E1' }}>•</span>
                                                    <span>{dashboardSummary?.fy_label || (t ? t('currentFy', 'Current FY') : 'Current FY')}: <strong style={{ color: '#064E3B' }}>{formatCurrency(dashboardSummary?.breakdown?.financial_year?.sales || 0)}</strong></span>
                                                    <span style={{ color: '#CBD5E1' }}>•</span>
                                                    <span>{t ? t('allTime', 'All-Time') : 'All-Time'}: <strong style={{ color: '#0F172A' }}>{formatCurrency(dashboardSummary?.breakdown?.all_time?.sales || 0)}</strong></span>
                                                    {dashboardPeriod === 'custom' && (
                                                        <>
                                                            <span style={{ color: '#CBD5E1' }}>•</span>
                                                            <span>Custom: <strong style={{ color: '#1B6B3A' }}>{formatCurrency(dashboardSummary?.breakdown?.custom?.sales || 0)}</strong></span>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );

                                case 'quick_actions':
                                    if (isSubId) return null;
                                    return (
                                        <div key="quick_actions" className="col-span-1 lg:col-span-12" style={{ marginTop: '0.5rem', marginBottom: '0.75rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                                <h2 style={{ fontSize: '1.15rem', fontWeight: '850', color: '#1E293B', margin: 0, letterSpacing: '-0.3px' }}>
                                                    {t('quickActionCenter', 'Quick Action Center')}
                                                </h2>
                                                <button
                                                    onClick={handleOpenModal}
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        padding: '4px 12px',
                                                        borderRadius: '999px',
                                                        background: '#F0FDF4',
                                                        border: '1px solid #BBF7D0',
                                                        color: '#1B6B3A',
                                                        fontSize: '0.78rem',
                                                        fontWeight: '750',
                                                        cursor: 'pointer',
                                                        transition: 'all 0.15s ease'
                                                    }}
                                                    onMouseOver={(e) => { e.currentTarget.style.background = '#DCFCE7'; }}
                                                    onMouseOut={(e) => { e.currentTarget.style.background = '#F0FDF4'; }}
                                                >
                                                    <Plus size={13} strokeWidth={2.5} />
                                                    {t('manageShortcuts', 'Manage Shortcuts')}
                                                </button>
                                            </div>

                                            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                                                {MASTER_SHORTCUTS.filter(s => selectedShortcuts.includes(s.id)).map(shortcut => {
                                                    const Icon = shortcut.icon;
                                                    return (
                                                        <button
                                                            key={shortcut.id}
                                                            onClick={() => navigate(shortcut.path)}
                                                            style={{
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: '0.85rem',
                                                                padding: '0.75rem 1.25rem',
                                                                borderRadius: '16px',
                                                                background: 'white',
                                                                border: '1px solid #E2E8F0',
                                                                cursor: 'pointer',
                                                                boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                                                                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                                                            }}
                                                            onMouseOver={(e) => {
                                                                e.currentTarget.style.transform = 'translateY(-3px)';
                                                                e.currentTarget.style.boxShadow = '0 12px 20px -8px rgba(0,0,0,0.08)';
                                                                e.currentTarget.style.borderColor = shortcut.color;
                                                            }}
                                                            onMouseOut={(e) => {
                                                                e.currentTarget.style.transform = 'translateY(0)';
                                                                e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.04)';
                                                                e.currentTarget.style.borderColor = '#E2E8F0';
                                                            }}
                                                        >
                                                            <div style={{
                                                                width: '32px',
                                                                height: '32px',
                                                                borderRadius: '10px',
                                                                background: `${shortcut.color}12`,
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                color: shortcut.color
                                                            }}>
                                                                <Icon size={16} strokeWidth={2.5} />
                                                            </div>
                                                            <span style={{ fontWeight: '750', fontSize: '0.9rem', color: '#1E293B' }}>{t(shortcut.label)}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );

                                case 'sales_performance':
                                    return (
                                        <div key="sales_performance" className="col-span-1 lg:col-span-12" style={{ background: '#ffffff', border: '1px solid #E2E8F0', borderRadius: '20px', padding: '16px 20px', position: 'relative', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.02)' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isSalesGraphCollapsed ? 0 : '12px' }}>
                                                <div>
                                                    <h2 style={{ fontSize: '1.05rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>{t('salesPerformance', 'Sales Performance')}</h2>
                                                    <p style={{ fontSize: '0.74rem', color: '#64748B', margin: '2px 0 0 0' }}>{t('interactiveSalesGraph', 'Interactive monthly sales aggregation graph.')}</p>
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <div style={{ background: '#F0FDF4', color: '#1B6B3A', border: '1px solid #BBF7D0', padding: '2px 8px', borderRadius: '16px', fontSize: '0.7rem', fontWeight: '800' }}>
                                                        {t('liveStream', 'Live Stream')}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                             setIsSalesGraphCollapsed(prev => {
                                                                 const next = !prev;
                                                                 try { localStorage.setItem('cliks_sales_graph_collapsed', String(next)); } catch (e) {}
                                                                 return next;
                                                             });
                                                        }}
                                                        title={isSalesGraphCollapsed ? "Expand Graph" : "Minimize Graph"}
                                                        style={{
                                                             display: 'flex',
                                                             alignItems: 'center',
                                                             gap: '4px',
                                                             background: '#F8FAFC',
                                                             border: '1px solid #E2E8F0',
                                                             borderRadius: '8px',
                                                             padding: '3px 8px',
                                                             fontSize: '0.7rem',
                                                             fontWeight: '750',
                                                             color: '#475569',
                                                             cursor: 'pointer',
                                                             transition: 'all 0.15s ease'
                                                        }}
                                                        onMouseEnter={e => { e.currentTarget.style.background = '#F1F5F9'; e.currentTarget.style.color = '#0F172A'; }}
                                                        onMouseLeave={e => { e.currentTarget.style.background = '#F8FAFC'; e.currentTarget.style.color = '#475569'; }}
                                                    >
                                                        {isSalesGraphCollapsed ? (
                                                             <>
                                                                 <ChevronDown size={13} />
                                                                 <span>Expand</span>
                                                             </>
                                                        ) : (
                                                             <>
                                                                 <ChevronUp size={13} />
                                                                 <span>Minimize</span>
                                                             </>
                                                        )}
                                                    </button>
                                                </div>
                                            </div>

                                            {!isSalesGraphCollapsed && (
                                                <div style={{ position: 'relative', width: '100%', overflow: 'visible' }}>
                                                <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} width="100%" style={{ display: 'block', overflow: 'visible', height: 'auto', maxHeight: '140px' }}>
                                                    <defs>
                                                        <linearGradient id="salesAreaGradient" x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="0%" stopColor="#1B6B3A" stopOpacity="0.25" />
                                                            <stop offset="100%" stopColor="#1B6B3A" stopOpacity="0.0" />
                                                        </linearGradient>
                                                        <linearGradient id="salesLineGradient" x1="0" y1="0" x2="1" y2="0">
                                                            <stop offset="0%" stopColor="#10B981" />
                                                            <stop offset="100%" stopColor="#047857" />
                                                        </linearGradient>
                                                    </defs>

                                                    {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                                                        const y = paddingTop + ratio * chartHeight;
                                                        return (
                                                            <g key={i}>
                                                                <line 
                                                                    x1={paddingLeft} 
                                                                    y1={y} 
                                                                    x2={svgWidth - paddingRight} 
                                                                    y2={y} 
                                                                    stroke="#F1F5F9" 
                                                                    strokeWidth="1.2" 
                                                                    strokeDasharray="4 4"
                                                                />
                                                                <text 
                                                                    x={paddingLeft - 8} 
                                                                    y={y + 3} 
                                                                    textAnchor="end" 
                                                                    style={{ fontSize: '9px', fontWeight: '750', fill: '#94A3B8' }}
                                                                >
                                                                    {formatCurrency(maxSales * (1 - ratio)).split('.')[0]}
                                                                </text>
                                                            </g>
                                                        );
                                                    })}

                                                    {areaPath && (
                                                        <path d={areaPath} fill="url(#salesAreaGradient)" />
                                                    )}

                                                    {linePath && (
                                                        <path 
                                                            d={linePath} 
                                                            fill="none" 
                                                            stroke="url(#salesLineGradient)" 
                                                            strokeWidth="2.5" 
                                                            strokeLinecap="round" 
                                                            strokeLinejoin="round" 
                                                        />
                                                    )}

                                                    {salesPoints.map((p, idx) => (
                                                        <g key={idx}>
                                                            <text 
                                                                x={p.x} 
                                                                y={paddingTop + chartHeight + 14} 
                                                                textAnchor="middle" 
                                                                style={{ fontSize: '9.5px', fontWeight: '800', fill: '#64748B' }}
                                                            >
                                                                {p.month}
                                                            </text>
                                                            
                                                            <circle 
                                                                cx={p.x} 
                                                                cy={p.y} 
                                                                r={hoveredSalesPoint?.month === p.month ? "5" : "3.5"} 
                                                                fill="#ffffff" 
                                                                stroke="#1B6B3A" 
                                                                strokeWidth="2" 
                                                                style={{ cursor: 'pointer', transition: 'all 0.15s ease' }}
                                                            />
                                                            
                                                            <circle 
                                                                cx={p.x} 
                                                                cy={p.y} 
                                                                r="14" 
                                                                fill="transparent" 
                                                                style={{ cursor: 'pointer' }}
                                                                onMouseEnter={() => setHoveredSalesPoint(p)}
                                                                onMouseLeave={() => setHoveredSalesPoint(null)}
                                                            />
                                                        </g>
                                                    ))}
                                                </svg>

                                                {hoveredSalesPoint && (() => {
                                                    const isNearTop = (hoveredSalesPoint.y / svgHeight) < 0.35;
                                                    return (
                                                    <div style={{
                                                        position: 'absolute',
                                                        top: isNearTop
                                                            ? `${(hoveredSalesPoint.y / svgHeight) * 100 + 10}%`
                                                            : `${(hoveredSalesPoint.y / svgHeight) * 100 - 14}%`,
                                                        left: `${(hoveredSalesPoint.x / svgWidth) * 100}%`,
                                                        transform: isNearTop ? 'translate(-50%, 0%)' : 'translate(-50%, -100%)',
                                                        background: '#0F172A',
                                                        color: 'white',
                                                        padding: '6px 10px',
                                                        borderRadius: '8px',
                                                        fontSize: '10px',
                                                        fontWeight: '800',
                                                        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)',
                                                        whiteSpace: 'nowrap',
                                                        pointerEvents: 'none',
                                                        zIndex: 10
                                                    }}>
                                                        <div style={{ color: '#34D399', fontSize: '8.5px', textTransform: 'uppercase', marginBottom: '2px' }}>{hoveredSalesPoint.month} Sales</div>
                                                        <div>{formatCurrency(hoveredSalesPoint.val)}</div>
                                                    </div>
                                                    );
                                                })()}
                                            </div>
                                            )}
                                        </div>
                                    );

                                case 'top_products':
                                    return (
                                        <div key="top_products" className="col-span-1 lg:col-span-6" style={{ background: '#ffffff', border: '1px solid #E2E8F0', borderRadius: '24px', padding: '24px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.02)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                                                    <div>
                                                        <h2 style={{ fontSize: '1.2rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>{t ? t('topProducts', 'Top Performing Products') : 'Top Performing Products'}</h2>
                                                        <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '4px 0 0 0' }}>{t ? t('highestVolumeContributors', 'Highest volume contributors matrix.') : 'Highest volume contributors matrix.'}</p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setIsTopProductsModalOpen(true)}
                                                        style={{
                                                            fontSize: '0.72rem',
                                                            color: '#1B6B3A',
                                                            fontWeight: '800',
                                                            background: '#ECFDF5',
                                                            border: '1px solid #A7F3D0',
                                                            padding: '5px 12px',
                                                            borderRadius: '12px',
                                                            cursor: 'pointer',
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '5px',
                                                            transition: 'all 0.15s ease'
                                                        }}
                                                        onMouseEnter={e => e.currentTarget.style.background = '#D1FAE5'}
                                                        onMouseLeave={e => e.currentTarget.style.background = '#ECFDF5'}
                                                    >
                                                        <span>{t ? t('viewDetails', 'View Details') : 'View Details'} ({rawTopProducts.length})</span>
                                                        <ExternalLink size={12} />
                                                    </button>
                                                </div>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                    {rawTopProducts && rawTopProducts.length > 0 ? (
                                                        rawTopProducts.slice(0, 4).map((prod, idx) => (
                                                            <div 
                                                                key={idx} 
                                                                onClick={() => setIsTopProductsModalOpen(true)}
                                                                style={{ 
                                                                    display: 'flex', 
                                                                    alignItems: 'center', 
                                                                    gap: '1rem', 
                                                                    background: '#F8FAFC', 
                                                                    padding: '0.9rem 1.15rem', 
                                                                    borderRadius: '16px', 
                                                                    border: '1px solid #E2E8F0', 
                                                                    transition: 'all 0.2s ease',
                                                                    cursor: 'pointer'
                                                                }}
                                                                onMouseEnter={e => {
                                                                    e.currentTarget.style.background = '#F0FDF4';
                                                                    e.currentTarget.style.borderColor = '#86EFAC';
                                                                }}
                                                                onMouseLeave={e => {
                                                                    e.currentTarget.style.background = '#F8FAFC';
                                                                    e.currentTarget.style.borderColor = '#E2E8F0';
                                                                }}
                                                            >
                                                                <div style={{ width: '32px', height: '32px', borderRadius: '10px', background: '#F0FDF4', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '850', color: '#1B6B3A', fontSize: '0.85rem', border: '1px solid #DCF2E4', flexShrink: 0 }}>
                                                                    #{idx + 1}
                                                                </div>
                                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                                    <h4 style={{ fontSize: '0.88rem', fontWeight: '800', color: '#1E293B', margin: '0 0 0.15rem 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{prod.name || 'Active Item'}</h4>
                                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                                        <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: '650' }}>{t ? t('sold', 'Sold') : 'Sold'}: <strong style={{ color: '#064E3B' }}>{prod.sold || prod.total_quantity || 0} {t ? t('pcs', 'pcs') : 'pcs'}</strong></span>
                                                                        {prod.sku && <span style={{ fontSize: '0.68rem', color: '#94A3B8', fontFamily: 'monospace' }}>• {prod.sku}</span>}
                                                                    </div>
                                                                </div>
                                                                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                                                    <div style={{ fontSize: '0.92rem', fontWeight: '850', color: '#0F172A' }}>{formatCurrency(prod.total_sales || 0)}</div>
                                                                    <span style={{ fontSize: '0.65rem', color: '#10B981', fontWeight: '800', textTransform: 'uppercase' }}>{t ? t('detailsArrow', 'Details →') : 'Details →'}</span>
                                                                </div>
                                                            </div>
                                                        ))
                                                    ) : (
                                                        <div style={{ padding: '2rem 1rem', textAlign: 'center', fontSize: '0.8rem', color: '#94A3B8', border: '1px dashed #CBD5E1', borderRadius: '16px' }}>
                                                            No product sales analytics logged yet.
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );

                                case 'expense_distribution':
                                    return (
                                        <div key="expense_distribution" className="col-span-1 lg:col-span-6" style={{ background: '#ffffff', border: '1px solid #E2E8F0', borderRadius: '24px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', height: 'fit-content', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.02)' }}>
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                                                    <div>
                                                        <h2 style={{ fontSize: '1.2rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>{t ? t('expenseDistribution', 'Expense Distribution') : 'Expense Distribution'}</h2>
                                                        <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '4px 0 0 0' }}>{t ? t('expenseAllocationGrouped', 'Expense allocation grouped by categories.') : 'Expense allocation grouped by categories.'}</p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedExpenseCategory('All');
                                                            setIsExpenseModalOpen(true);
                                                        }}
                                                        style={{
                                                            fontSize: '0.72rem',
                                                            color: '#D97706',
                                                            fontWeight: '800',
                                                            background: '#FEF3C7',
                                                            border: '1px solid #FDE68A',
                                                            padding: '5px 12px',
                                                            borderRadius: '12px',
                                                            cursor: 'pointer',
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '5px',
                                                            transition: 'all 0.15s ease'
                                                        }}
                                                        onMouseEnter={e => e.currentTarget.style.background = '#FDE68A'}
                                                        onMouseLeave={e => e.currentTarget.style.background = '#FEF3C7'}
                                                    >
                                                        <span>{t ? t('inspectVouchers', 'Inspect Vouchers') : 'Inspect Vouchers'} ({rawAllExpenses.length})</span>
                                                        <ExternalLink size={12} />
                                                    </button>
                                                </div>
                                                {finalExpenseCategories.length > 0 ? (
                                                    <>
                                                        <div style={{ display: 'flex', justifyContent: 'center', position: 'relative', margin: '10px 0' }}>
                                                            <svg width="200" height="200" viewBox="0 0 200 200" style={{ transform: 'rotate(-90deg)' }}>
                                                                <circle 
                                                                    cx="100" 
                                                                    cy="100" 
                                                                    r="65" 
                                                                    fill="transparent" 
                                                                    stroke="#F1F5F9" 
                                                                    strokeWidth="16" 
                                                                />
                                                                {(() => {
                                                                    let accumulatedPercent = 0;
                                                                    const circumference = 2 * Math.PI * 65;
                                                                    return finalExpenseCategories.map((c, i) => {
                                                                        const dashLength = (c.pct / 100) * circumference;
                                                                        const offset = -((accumulatedPercent / 100) * circumference);
                                                                        accumulatedPercent += c.pct;
                                                                        const color = DONUT_COLORS[i % DONUT_COLORS.length];
                                                                        const isHovered = hoveredDonutSegment?.name === c.name;
                                                                        return (
                                                                            <circle
                                                                                key={c.name}
                                                                                cx="100"
                                                                                cy="100"
                                                                                r="65"
                                                                                fill="transparent"
                                                                                stroke={color}
                                                                                strokeWidth={isHovered ? "22" : "16"}
                                                                                strokeDasharray={`${dashLength} ${circumference}`}
                                                                                strokeDashoffset={offset}
                                                                                style={{ 
                                                                                    cursor: 'pointer', 
                                                                                    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)' 
                                                                                }}
                                                                                onClick={() => {
                                                                                    setSelectedExpenseCategory(c.name);
                                                                                    setIsExpenseModalOpen(true);
                                                                                }}
                                                                                onMouseEnter={() => setHoveredDonutSegment({ ...c, color })}
                                                                                onMouseLeave={() => setHoveredDonutSegment(null)}
                                                                            />
                                                                        );
                                                                    });
                                                                })()}
                                                            </svg>

                                                            <div style={{
                                                                position: 'absolute',
                                                                top: '50%',
                                                                left: '50%',
                                                                transform: 'translate(-50%, -50%)',
                                                                textAlign: 'center',
                                                                pointerEvents: 'none',
                                                                width: '110px'
                                                            }}>
                                                                <div style={{ 
                                                                    fontSize: '9px', 
                                                                    fontWeight: '800', 
                                                                    color: '#64748B', 
                                                                    textTransform: 'uppercase',
                                                                    letterSpacing: '0.5px'
                                                                }}>
                                                                    {hoveredDonutSegment ? hoveredDonutSegment.name : (t ? t('totalExpense', 'Total Expense') : 'Total Expense')}
                                                                </div>
                                                                <div style={{ 
                                                                    fontSize: '15px', 
                                                                    fontWeight: '900', 
                                                                    color: hoveredDonutSegment ? hoveredDonutSegment.color : '#0F172A',
                                                                    marginTop: '4px',
                                                                    lineHeight: '1.2'
                                                                }}>
                                                                    {hoveredDonutSegment 
                                                                        ? formatCurrency(hoveredDonutSegment.value)
                                                                        : formatCurrency(finalExpenseCategories.reduce((acc, c) => acc + c.value, 0))
                                                                    }
                                                                </div>
                                                                <div style={{ 
                                                                    fontSize: '10px', 
                                                                    fontWeight: '800', 
                                                                    color: '#10B981', 
                                                                    marginTop: '2px' 
                                                                }}>
                                                                    {hoveredDonutSegment 
                                                                        ? `${hoveredDonutSegment.pct.toFixed(1)}% Share`
                                                                        : '100% Volume'
                                                                    }
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                                                            {finalExpenseCategories.map((c, i) => {
                                                                const color = DONUT_COLORS[i % DONUT_COLORS.length];
                                                                const isHovered = hoveredDonutSegment?.name === c.name;
                                                                return (
                                                                    <div 
                                                                        key={c.name}
                                                                        onClick={() => {
                                                                            setSelectedExpenseCategory(c.name);
                                                                            setIsExpenseModalOpen(true);
                                                                        }}
                                                                        onMouseEnter={() => setHoveredDonutSegment({ ...c, color })}
                                                                        onMouseLeave={() => setHoveredDonutSegment(null)}
                                                                        style={{
                                                                            display: 'flex',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'space-between',
                                                                            background: isHovered ? '#F0FDF4' : '#F8FAFC',
                                                                            padding: '8px 12px',
                                                                            borderRadius: '12px',
                                                                            border: '1px solid',
                                                                            borderColor: isHovered ? '#86EFAC' : '#E2E8F0',
                                                                            cursor: 'pointer',
                                                                            transition: 'all 0.15s ease'
                                                                        }}
                                                                    >
                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                                                            <div style={{ width: '12px', height: '12px', borderRadius: '4px', backgroundColor: color, flexShrink: 0 }} />
                                                                            <span style={{ 
                                                                                fontSize: '0.82rem', 
                                                                                fontWeight: '800', 
                                                                                color: isHovered ? '#064E3B' : '#334155',
                                                                                whiteSpace: 'nowrap',
                                                                                overflow: 'hidden',
                                                                                textOverflow: 'ellipsis'
                                                                            }} title={c.name}>
                                                                                {c.name}
                                                                            </span>
                                                                        </div>
                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                                                                            <div style={{ textAlign: 'right' }}>
                                                                                <div style={{ fontSize: '0.85rem', fontWeight: '850', color: '#1E293B' }}>{formatCurrency(c.value)}</div>
                                                                                <span style={{ fontSize: '9px', fontWeight: '800', color: '#10B981' }}>{c.pct.toFixed(1)}%</span>
                                                                            </div>
                                                                            <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>→</span>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </>
                                                ) : (
                                                    <div style={{
                                                        flex: 1,
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        padding: '3.5rem 1.5rem',
                                                        border: '2px dashed #E2E8F0',
                                                        borderRadius: '20px',
                                                        background: '#F8FAFC',
                                                        textAlign: 'center',
                                                        boxSizing: 'border-box'
                                                    }}>
                                                        <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', marginBottom: '1rem' }}>
                                                            <TrendingUp size={24} />
                                                        </div>
                                                        <h3 style={{ fontSize: '0.92rem', fontWeight: '850', color: '#334155', margin: '0 0 0.5rem 0' }}>No Expense Data Logged</h3>
                                                        <p style={{ fontSize: '0.78rem', color: '#64748B', margin: 0, lineHeight: '1.4', maxWidth: '240px', fontWeight: '600' }}>
                                                            Record business expenses under Purchases or Accounting to compile your category distribution breakdown.
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );

                                default:
                                    return null;
                            }
                        })}
                    </div>
                ) : (
                    <div style={{
                        padding: '4rem 2rem',
                        textAlign: 'center',
                        background: 'white',
                        borderRadius: '24px',
                        border: '2px dashed #E2E8F0',
                        margin: '2rem 0'
                    }}>
                        <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: '#F0FDF4', color: '#1B6B3A', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem auto' }}>
                            <SlidersHorizontal size={28} />
                        </div>
                        <h3 style={{ fontSize: '1.2rem', fontWeight: '800', color: '#1E293B', marginBottom: '0.5rem' }}>No Modules Visible</h3>
                        <p style={{ fontSize: '0.85rem', color: '#64748B', maxWidth: '400px', margin: '0 auto 1.5rem auto' }}>
                            All dashboard modules are currently hidden. Customize your layout to enable KPIs, analytics, and shortcuts.
                        </p>
                        <button
                            onClick={handleOpenDashboardCustomise}
                            style={{
                                padding: '0.75rem 1.5rem',
                                borderRadius: '12px',
                                background: '#1B6B3A',
                                color: 'white',
                                border: 'none',
                                fontWeight: '750',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                boxShadow: '0 4px 12px rgba(27, 107, 58, 0.2)'
                            }}
                        >
                            <SlidersHorizontal size={16} /> Customize Dashboard
                        </button>
                    </div>
                )}
            </div>

            {/* Dashboard Layout Customization Modal Overlay */}
            {!isSubId && (
                <AnimatePresence>
                    {isDashboardCustomiseOpen && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            style={{
                                position: 'fixed',
                                top: 0,
                                left: 0,
                                width: '100vw',
                                height: '100vh',
                                background: 'rgba(15, 23, 42, 0.5)',
                                backdropFilter: 'blur(8px)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                zIndex: 9999,
                            }}
                            onClick={() => setIsDashboardCustomiseOpen(false)}
                        >
                            <motion.div
                                initial={{ scale: 0.95, opacity: 0, y: 25 }}
                                animate={{ scale: 1, opacity: 1, y: 0 }}
                                exit={{ scale: 0.95, opacity: 0, y: 25 }}
                                transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
                                style={{
                                    width: '92%',
                                    maxWidth: '560px',
                                    maxHeight: '90vh',
                                    background: 'white',
                                    borderRadius: '28px',
                                    boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.3)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    overflow: 'hidden'
                                }}
                                onClick={e => e.stopPropagation()}
                            >
                                {/* Header */}
                                <div style={{ padding: '1.75rem 2rem 1.25rem 2rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <div style={{ width: '32px', height: '32px', borderRadius: '10px', background: '#F0FDF4', color: '#1B6B3A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <SlidersHorizontal size={18} strokeWidth={2.5} />
                                            </div>
                                            <h2 style={{ fontSize: '1.35rem', fontWeight: '900', color: '#1E293B', letterSpacing: '-0.5px', margin: 0 }}>
                                                Customize Dashboard Layout
                                            </h2>
                                        </div>
                                        <p style={{ fontSize: '0.85rem', color: '#64748B', marginTop: '0.35rem', lineHeight: 1.4 }}>
                                            Align priorities, reorder sections up/down, and toggle features visible on your dashboard.
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => setIsDashboardCustomiseOpen(false)}
                                        style={{ width: '36px', height: '36px', borderRadius: '50%', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'white', cursor: 'pointer', flexShrink: 0 }}
                                    >
                                        <X size={18} color="#64748B" />
                                    </button>
                                </div>

                                {/* Active Count & Reset Defaults Toolbar */}
                                <div style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: '0.75rem 2rem',
                                    background: '#F8FAFC',
                                    borderBottom: '1px solid #F1F5F9'
                                }}>
                                    <span style={{ fontSize: '0.82rem', fontWeight: '750', color: '#475569' }}>
                                        {modalFeatures.filter(f => f.enabled).length} of {modalFeatures.length} modules active
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleResetDefaultFeatures}
                                        style={{
                                            background: '#FFFFFF',
                                            color: '#64748B',
                                            border: '1px solid #E2E8F0',
                                            borderRadius: '8px',
                                            padding: '4px 12px',
                                            fontSize: '0.8rem',
                                            fontWeight: '750',
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            transition: 'all 0.15s ease'
                                        }}
                                        onMouseOver={(e) => { e.currentTarget.style.borderColor = '#CBD5E1'; e.currentTarget.style.color = '#1E293B'; }}
                                        onMouseOut={(e) => { e.currentTarget.style.borderColor = '#E2E8F0'; e.currentTarget.style.color = '#64748B'; }}
                                    >
                                        <RotateCcw size={13} /> Reset Defaults
                                    </button>
                                </div>

                                {/* Reorderable Feature List */}
                                <div style={{
                                    flex: 1,
                                    overflowY: 'auto',
                                    padding: '1.25rem 2rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.75rem'
                                }}>
                                    {modalFeatures.map((feature, idx) => {
                                        const Icon = feature.icon;
                                        const isEnabled = feature.enabled;
                                        const isFirst = idx === 0;
                                        const isLast = idx === modalFeatures.length - 1;

                                        return (
                                            <div
                                                key={feature.id}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '12px',
                                                    padding: '0.85rem 1rem',
                                                    borderRadius: '16px',
                                                    background: isEnabled ? '#FFFFFF' : '#F8FAFC',
                                                    border: '1.5px solid',
                                                    borderColor: isEnabled ? '#E2E8F0' : '#F1F5F9',
                                                    opacity: isEnabled ? 1 : 0.65,
                                                    transition: 'all 0.2s ease',
                                                    boxShadow: isEnabled ? '0 2px 6px rgba(0,0,0,0.02)' : 'none'
                                                }}
                                            >
                                                {/* Reorder Buttons (Up / Down) & Index */}
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'center' }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleMoveFeature(idx, 'up')}
                                                        disabled={isFirst}
                                                        title="Move section up"
                                                        style={{
                                                            width: '26px',
                                                            height: '24px',
                                                            borderRadius: '6px',
                                                            border: '1px solid #E2E8F0',
                                                            background: isFirst ? '#F8FAFC' : '#FFFFFF',
                                                            color: isFirst ? '#CBD5E1' : '#475569',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            cursor: isFirst ? 'not-allowed' : 'pointer',
                                                            transition: 'all 0.15s ease'
                                                        }}
                                                        onMouseOver={(e) => { if (!isFirst) { e.currentTarget.style.borderColor = '#1B6B3A'; e.currentTarget.style.color = '#1B6B3A'; } }}
                                                        onMouseOut={(e) => { if (!isFirst) { e.currentTarget.style.borderColor = '#E2E8F0'; e.currentTarget.style.color = '#475569'; } }}
                                                    >
                                                        <ArrowUp size={13} strokeWidth={2.5} />
                                                    </button>
                                                    <span style={{ fontSize: '10px', fontWeight: '850', color: '#94A3B8', lineHeight: 1 }}>#{idx + 1}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleMoveFeature(idx, 'down')}
                                                        disabled={isLast}
                                                        title="Move section down"
                                                        style={{
                                                            width: '26px',
                                                            height: '24px',
                                                            borderRadius: '6px',
                                                            border: '1px solid #E2E8F0',
                                                            background: isLast ? '#F8FAFC' : '#FFFFFF',
                                                            color: isLast ? '#CBD5E1' : '#475569',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            cursor: isLast ? 'not-allowed' : 'pointer',
                                                            transition: 'all 0.15s ease'
                                                        }}
                                                        onMouseOver={(e) => { if (!isLast) { e.currentTarget.style.borderColor = '#1B6B3A'; e.currentTarget.style.color = '#1B6B3A'; } }}
                                                        onMouseOut={(e) => { if (!isLast) { e.currentTarget.style.borderColor = '#E2E8F0'; e.currentTarget.style.color = '#475569'; } }}
                                                    >
                                                        <ArrowDown size={13} strokeWidth={2.5} />
                                                    </button>
                                                </div>

                                                {/* Feature Icon */}
                                                <div style={{
                                                    width: '40px',
                                                    height: '40px',
                                                    borderRadius: '12px',
                                                    background: `${feature.color}15`,
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    color: feature.color,
                                                    flexShrink: 0
                                                }}>
                                                    <Icon size={20} strokeWidth={2.2} />
                                                </div>

                                                {/* Feature Info */}
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: '800', color: '#1E293B' }}>
                                                            {feature.label}
                                                        </h4>
                                                    </div>
                                                    <p style={{ margin: '3px 0 0 0', fontSize: '0.75rem', color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                        {feature.description}
                                                    </p>
                                                </div>

                                                {/* Visibility Toggle Switch */}
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleFeature(feature.id)}
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        padding: '6px 12px',
                                                        borderRadius: '999px',
                                                        border: '1px solid',
                                                        borderColor: isEnabled ? '#BBF7D0' : '#E2E8F0',
                                                        background: isEnabled ? '#F0FDF4' : '#F8FAFC',
                                                        color: isEnabled ? '#1B6B3A' : '#94A3B8',
                                                        fontSize: '0.78rem',
                                                        fontWeight: '800',
                                                        cursor: 'pointer',
                                                        flexShrink: 0,
                                                        transition: 'all 0.15s ease'
                                                    }}
                                                >
                                                    {isEnabled ? <Eye size={14} strokeWidth={2.5} /> : <EyeOff size={14} strokeWidth={2.5} />}
                                                    {isEnabled ? 'Visible' : 'Hidden'}
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Modal Footer */}
                                <div style={{
                                    padding: '1.25rem 2rem',
                                    borderTop: '1px solid #F1F5F9',
                                    display: 'flex',
                                    gap: '12px',
                                    justifyContent: 'flex-end',
                                    background: '#FFFFFF'
                                }}>
                                    <button
                                        type="button"
                                        onClick={() => setIsDashboardCustomiseOpen(false)}
                                        style={{
                                            padding: '0.8rem 1.4rem',
                                            borderRadius: '14px',
                                            border: '1px solid #E2E8F0',
                                            background: '#FFFFFF',
                                            color: '#64748B',
                                            fontWeight: '750',
                                            fontSize: '0.9rem',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleSaveDashboardFeatures}
                                        disabled={isSavingFeatures}
                                        style={{
                                            padding: '0.8rem 1.75rem',
                                            borderRadius: '14px',
                                            background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)',
                                            color: '#FFFFFF',
                                            border: 'none',
                                            fontWeight: '850',
                                            fontSize: '0.9rem',
                                            cursor: isSavingFeatures ? 'not-allowed' : 'pointer',
                                            boxShadow: '0 4px 14px rgba(27, 107, 58, 0.25)',
                                            opacity: isSavingFeatures ? 0.75 : 1,
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '8px'
                                        }}
                                    >
                                        <SlidersHorizontal size={16} />
                                        {isSavingFeatures ? 'Saving Layout...' : 'Save Layout'}
                                    </button>
                                </div>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>
            )}

            {/* Customisation Modal Overlay - Hidden for Sub-IDs */}
            {!isSubId && (
                <AnimatePresence>
                    {isModalOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            width: '100vw',
                            height: '100vh',
                            background: 'rgba(15, 23, 42, 0.4)',
                            backdropFilter: 'blur(6px)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 9999,
                        }}
                        onClick={() => setIsModalOpen(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0, y: 25 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.95, opacity: 0, y: 25 }}
                            transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
                            style={{
                                width: '90%',
                                maxWidth: '460px',
                                background: 'white',
                                borderRadius: '24px',
                                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                                padding: '2rem',
                            }}
                            onClick={e => e.stopPropagation()}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
                                <div>
                                    <h2 style={{ fontSize: '1.35rem', fontWeight: '900', color: '#1E293B', letterSpacing: '-0.5px' }}>Configure Quick Actions</h2>
                                    <p style={{ fontSize: '0.85rem', color: '#64748B', marginTop: '0.35rem', lineHeight: 1.4 }}>Pin your most frequent workflows straight to the Dashboard overview.</p>
                                </div>
                                <button
                                    onClick={() => setIsModalOpen(false)}
                                    style={{ width: '36px', height: '36px', borderRadius: '50%', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'white', cursor: 'pointer', flexShrink: 0 }}
                                >
                                    <X size={18} color="#64748B" />
                                </button>
                            </div>

                            {/* Select All / Deselect All Action Bar */}
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '0.65rem 0.95rem',
                                background: '#F8FAFC',
                                border: '1px solid #E2E8F0',
                                borderRadius: '14px',
                                marginBottom: '1.15rem'
                            }}>
                                <span style={{ fontSize: '0.82rem', fontWeight: '700', color: '#475569' }}>
                                    {modalSelectedShortcuts.length} of {MASTER_SHORTCUTS.length} shortcuts active
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <button
                                        type="button"
                                        onClick={() => setModalSelectedShortcuts(MASTER_SHORTCUTS.map(s => s.id))}
                                        style={{
                                            background: '#F0FDF4',
                                            color: '#166534',
                                            border: '1px solid #BBF7D0',
                                            borderRadius: '8px',
                                            padding: '4px 12px',
                                            fontSize: '0.8rem',
                                            fontWeight: '750',
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '5px',
                                            transition: 'all 0.15s ease'
                                        }}
                                        title="Sync and select all available module shortcuts"
                                    >
                                        <RotateCcw size={13} />
                                        Sync All
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleToggleSelectAllModal}
                                        style={{
                                            background: isAllModalSelected ? '#FEF2F2' : '#EFF6FF',
                                            color: isAllModalSelected ? '#DC2626' : '#2563EB',
                                            border: `1px solid ${isAllModalSelected ? '#FECACA' : '#BFDBFE'}`,
                                            borderRadius: '8px',
                                            padding: '4px 12px',
                                            fontSize: '0.8rem',
                                            fontWeight: '750',
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            transition: 'all 0.15s ease'
                                        }}
                                        onMouseOver={(e) => {
                                            e.currentTarget.style.opacity = '0.85';
                                        }}
                                        onMouseOut={(e) => {
                                            e.currentTarget.style.opacity = '1';
                                        }}
                                    >
                                        <CheckCheck size={14} />
                                        {isAllModalSelected ? 'Deselect All' : 'Select All'}
                                    </button>
                                </div>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: '360px', overflowY: 'auto', paddingRight: '4px', marginBottom: '1.75rem' }}>
                                {MASTER_SHORTCUTS.map(shortcut => {
                                    const Icon = shortcut.icon;
                                    const isActive = modalSelectedShortcuts.includes(shortcut.id);
                                    return (
                                        <div
                                            key={shortcut.id}
                                            onClick={() => toggleModalShortcut(shortcut.id)}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                padding: '0.9rem 1rem',
                                                borderRadius: '16px',
                                                background: isActive ? `${shortcut.color}05` : '#F8FAFC',
                                                border: '2px solid',
                                                borderColor: isActive ? shortcut.color : '#F1F5F9',
                                                cursor: 'pointer',
                                                transition: 'all 0.2s ease'
                                            }}
                                            onMouseOver={(e) => {
                                                if (!isActive) e.currentTarget.style.borderColor = '#E2E8F0';
                                            }}
                                            onMouseOut={(e) => {
                                                if (!isActive) e.currentTarget.style.borderColor = '#F1F5F9';
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                                                <div style={{
                                                    width: '38px',
                                                    height: '38px',
                                                    borderRadius: '10px',
                                                    background: isActive ? `${shortcut.color}15` : 'white',
                                                    border: isActive ? 'none' : '1px solid #E2E8F0',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    color: isActive ? shortcut.color : '#94A3B8'
                                                }}>
                                                    <Icon size={18} strokeWidth={2.5} />
                                                </div>
                                                <div>
                                                    <span style={{ fontWeight: '800', fontSize: '0.92rem', color: '#1E293B' }}>{shortcut.label}</span>
                                                </div>
                                            </div>

                                            {/* Checkbox Switch Indicator */}
                                            <div style={{
                                                width: '22px',
                                                height: '22px',
                                                borderRadius: '7px',
                                                border: '2.5px solid',
                                                borderColor: isActive ? shortcut.color : '#CBD5E1',
                                                background: isActive ? shortcut.color : 'transparent',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
                                            }}>
                                                {isActive && <Plus size={14} strokeWidth={3.5} color="white" style={{ transform: 'rotate(45deg)' }} />}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <button
                                onClick={handleSaveConfiguration}
                                disabled={isSavingShortcuts}
                                style={{
                                    width: '100%',
                                    padding: '1rem',
                                    borderRadius: '16px',
                                    background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)',
                                    color: 'white',
                                    fontWeight: '850',
                                    fontSize: '0.95rem',
                                    border: 'none',
                                    cursor: isSavingShortcuts ? 'not-allowed' : 'pointer',
                                    boxShadow: '0 10px 20px -5px rgba(27, 107, 58, 0.35)',
                                    letterSpacing: '0.2px',
                                    opacity: isSavingShortcuts ? 0.75 : 1,
                                    transition: 'all 0.15s ease'
                                }}
                            >
                                {isSavingShortcuts ? 'Saving Configuration...' : 'Save Configuration'}
                            </button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
            )}

            {/* Top Performing Products Matrix Drill-Down Modal */}
            <AnimatePresence>
                {isTopProductsModalOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            width: '100vw',
                            height: '100vh',
                            background: 'rgba(15, 23, 42, 0.45)',
                            backdropFilter: 'blur(6px)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 9999,
                            padding: '20px',
                            boxSizing: 'border-box'
                        }}
                        onClick={() => setIsTopProductsModalOpen(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0, y: 25 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.95, opacity: 0, y: 25 }}
                            transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
                            style={{
                                width: '100%',
                                maxWidth: '1050px',
                                maxHeight: '90vh',
                                background: '#FFFFFF',
                                borderRadius: '24px',
                                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                                display: 'flex',
                                flexDirection: 'column',
                                overflow: 'hidden',
                                border: '1px solid #E2E8F0'
                            }}
                            onClick={e => e.stopPropagation()}
                        >
                            {/* Modal Header */}
                            <div style={{
                                padding: '20px 28px',
                                borderBottom: '1px solid #E2E8F0',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                background: '#FAFCFD'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                    <div style={{
                                        width: '44px',
                                        height: '44px',
                                        borderRadius: '14px',
                                        background: '#ECFDF5',
                                        border: '1px solid #A7F3D0',
                                        color: '#059669',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}>
                                        <Package size={22} strokeWidth={2.5} />
                                    </div>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '900', color: '#0F172A' }}>
                                                Product Sales Performance Matrix
                                            </h2>
                                            <span style={{
                                                background: '#E0F2FE',
                                                color: '#0369A1',
                                                fontSize: '0.72rem',
                                                fontWeight: '800',
                                                padding: '2px 8px',
                                                borderRadius: '8px'
                                            }}>
                                                {currentPeriodBadge}
                                            </span>
                                        </div>
                                        <p style={{ margin: '3px 0 0 0', fontSize: '0.82rem', color: '#64748B' }}>
                                            Full ranked analytics of revenue contribution, sold units, and live inventory levels.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsTopProductsModalOpen(false)}
                                    style={{
                                        width: '36px',
                                        height: '36px',
                                        borderRadius: '50%',
                                        border: '1px solid #E2E8F0',
                                        background: '#FFFFFF',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'pointer',
                                        color: '#64748B'
                                    }}
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            {/* Modal Filter and Search Ribbon */}
                            <div style={{
                                padding: '16px 28px',
                                background: '#FFFFFF',
                                borderBottom: '1px solid #F1F5F9',
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: '12px',
                                alignItems: 'center',
                                justifyContent: 'space-between'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 320px' }}>
                                    <div style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        background: '#F8FAFC',
                                        border: '1px solid #E2E8F0',
                                        borderRadius: '12px',
                                        padding: '7px 12px',
                                        width: '100%'
                                    }}>
                                        <Search size={16} color="#94A3B8" />
                                        <input
                                            type="text"
                                            value={topProductsSearch}
                                            onChange={e => setTopProductsSearch(e.target.value)}
                                            placeholder="Search by product name, SKU code, or category..."
                                            style={{
                                                border: 'none',
                                                background: 'transparent',
                                                outline: 'none',
                                                fontSize: '0.82rem',
                                                width: '100%',
                                                color: '#1E293B'
                                            }}
                                        />
                                        {topProductsSearch && (
                                            <button
                                                type="button"
                                                onClick={() => setTopProductsSearch('')}
                                                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8' }}
                                            >
                                                <X size={14} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{ fontSize: '0.78rem', fontWeight: '750', color: '#64748B' }}>Sort:</span>
                                    <button
                                        type="button"
                                        onClick={() => setTopProductsSort('revenue')}
                                        style={{
                                            padding: '6px 14px',
                                            borderRadius: '10px',
                                            fontSize: '0.78rem',
                                            fontWeight: '800',
                                            cursor: 'pointer',
                                            border: topProductsSort === 'revenue' ? '1px solid #10B981' : '1px solid #E2E8F0',
                                            background: topProductsSort === 'revenue' ? '#ECFDF5' : '#F8FAFC',
                                            color: topProductsSort === 'revenue' ? '#064E3B' : '#64748B'
                                        }}
                                    >
                                        Revenue (High → Low)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setTopProductsSort('volume')}
                                        style={{
                                            padding: '6px 14px',
                                            borderRadius: '10px',
                                            fontSize: '0.78rem',
                                            fontWeight: '800',
                                            cursor: 'pointer',
                                            border: topProductsSort === 'volume' ? '1px solid #10B981' : '1px solid #E2E8F0',
                                            background: topProductsSort === 'volume' ? '#ECFDF5' : '#F8FAFC',
                                            color: topProductsSort === 'volume' ? '#064E3B' : '#64748B'
                                        }}
                                    >
                                        Sold Volume (Units)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsTopProductsModalOpen(false);
                                            navigate('/inventory/products');
                                        }}
                                        style={{
                                            padding: '6px 12px',
                                            borderRadius: '10px',
                                            fontSize: '0.78rem',
                                            fontWeight: '800',
                                            border: '1px solid #CBD5E1',
                                            background: '#FFFFFF',
                                            color: '#334155',
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '5px'
                                        }}
                                    >
                                        <span>Catalog</span>
                                        <ExternalLink size={12} />
                                    </button>
                                </div>
                            </div>

                            {/* Scrollable Matrix Table */}
                            <div style={{ flex: 1, overflowY: 'auto', padding: '0 28px 24px 28px' }}>
                                <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 8px', marginTop: '12px' }}>
                                    <thead>
                                        <tr style={{ color: '#64748B', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                            <th style={{ textAlign: 'left', padding: '8px 12px' }}>Rank</th>
                                            <th style={{ textAlign: 'left', padding: '8px 12px' }}>Product & Details</th>
                                            <th style={{ textAlign: 'left', padding: '8px 12px' }}>Category</th>
                                            <th style={{ textAlign: 'center', padding: '8px 12px' }}>Units Sold</th>
                                            <th style={{ textAlign: 'right', padding: '8px 12px' }}>Total Revenue</th>
                                            <th style={{ textAlign: 'right', padding: '8px 12px' }}>Avg Rate</th>
                                            <th style={{ textAlign: 'center', padding: '8px 12px' }}>Stock on Hand</th>
                                            <th style={{ textAlign: 'right', padding: '8px 12px' }}>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredTopProducts.length > 0 ? (
                                            filteredTopProducts.map((p, idx) => {
                                                const soldCount = Number(p.sold || p.total_quantity || 0);
                                                const volumePercent = Math.min(100, Math.round((soldCount / maxProductSoldQty) * 100));
                                                const stockQty = Number(p.stock_quantity ?? 0);
                                                return (
                                                    <tr
                                                        key={p.id || idx}
                                                        style={{
                                                            background: '#F8FAFC',
                                                            borderRadius: '14px',
                                                            transition: 'background 0.15s ease'
                                                        }}
                                                        onMouseEnter={e => e.currentTarget.style.background = '#F0FDF4'}
                                                        onMouseLeave={e => e.currentTarget.style.background = '#F8FAFC'}
                                                    >
                                                        <td style={{ padding: '12px', borderTopLeftRadius: '14px', borderBottomLeftRadius: '14px' }}>
                                                            <div style={{
                                                                width: '32px',
                                                                height: '32px',
                                                                borderRadius: '10px',
                                                                background: idx < 3 ? '#DCFCE7' : '#E2E8F0',
                                                                color: idx < 3 ? '#166534' : '#475569',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                fontWeight: '900',
                                                                fontSize: '0.8rem'
                                                            }}>
                                                                #{idx + 1}
                                                            </div>
                                                        </td>
                                                        <td style={{ padding: '12px' }}>
                                                            <div style={{ fontWeight: '850', color: '#0F172A', fontSize: '0.88rem' }}>
                                                                {p.name || 'Unnamed Product'}
                                                            </div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '3px' }}>
                                                                <span style={{ fontSize: '0.72rem', color: '#64748B', fontFamily: 'monospace' }}>
                                                                    SKU: {p.sku || 'N/A'}
                                                                </span>
                                                                {p.invoice_count > 0 && (
                                                                    <span style={{ fontSize: '0.68rem', color: '#059669', background: '#D1FAE5', padding: '1px 6px', borderRadius: '6px', fontWeight: '750' }}>
                                                                        {p.invoice_count} bills
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td style={{ padding: '12px' }}>
                                                            <span style={{
                                                                fontSize: '0.74rem',
                                                                fontWeight: '750',
                                                                background: '#EDE9FE',
                                                                color: '#6D28D9',
                                                                padding: '3px 8px',
                                                                borderRadius: '8px'
                                                            }}>
                                                                {p.category || 'General'}
                                                            </span>
                                                        </td>
                                                        <td style={{ padding: '12px', textAlign: 'center' }}>
                                                            <div style={{ fontWeight: '850', color: '#0F172A', fontSize: '0.88rem' }}>
                                                                {soldCount} {p.unit || 'pcs'}
                                                            </div>
                                                            <div style={{
                                                                width: '80px',
                                                                height: '5px',
                                                                background: '#E2E8F0',
                                                                borderRadius: '999px',
                                                                margin: '4px auto 0 auto',
                                                                overflow: 'hidden'
                                                            }}>
                                                                <div style={{
                                                                    width: `${volumePercent}%`,
                                                                    height: '100%',
                                                                    background: '#10B981',
                                                                    borderRadius: '999px'
                                                                }} />
                                                            </div>
                                                        </td>
                                                        <td style={{ padding: '12px', textAlign: 'right' }}>
                                                            <div style={{ fontWeight: '900', color: '#059669', fontSize: '0.92rem' }}>
                                                                {formatCurrency(p.total_sales || 0)}
                                                            </div>
                                                        </td>
                                                        <td style={{ padding: '12px', textAlign: 'right', fontSize: '0.82rem', color: '#475569', fontWeight: '750' }}>
                                                            {formatCurrency(p.avg_price || 0)}
                                                        </td>
                                                        <td style={{ padding: '12px', textAlign: 'center' }}>
                                                            <span style={{
                                                                display: 'inline-block',
                                                                padding: '3px 10px',
                                                                borderRadius: '8px',
                                                                fontSize: '0.78rem',
                                                                fontWeight: '800',
                                                                background: stockQty > 0 ? '#ECFDF5' : '#FEF2F2',
                                                                color: stockQty > 0 ? '#059669' : '#DC2626',
                                                                border: `1px solid ${stockQty > 0 ? '#A7F3D0' : '#FECACA'}`
                                                            }}>
                                                                {stockQty} {p.unit || 'pcs'}
                                                            </span>
                                                        </td>
                                                        <td style={{ padding: '12px', textAlign: 'right', borderTopRightRadius: '14px', borderBottomRightRadius: '14px' }}>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setIsTopProductsModalOpen(false);
                                                                    navigate(`/inventory/stock/${p.product_id || p.id}`);
                                                                }}
                                                                style={{
                                                                    background: '#1B6B3A',
                                                                    color: '#FFFFFF',
                                                                    border: 'none',
                                                                    padding: '5px 11px',
                                                                    borderRadius: '8px',
                                                                    fontSize: '0.72rem',
                                                                    fontWeight: '800',
                                                                    cursor: 'pointer',
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    gap: '4px',
                                                                    boxShadow: '0 2px 4px rgba(27, 107, 58, 0.2)'
                                                                }}
                                                            >
                                                                <span>Stock Log</span>
                                                                <ExternalLink size={11} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        ) : (
                                            <tr>
                                                <td colSpan={8} style={{ textAlign: 'center', padding: '40px 10px', color: '#94A3B8', fontSize: '0.85rem' }}>
                                                    No products found matching "{topProductsSearch}".
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Modal Footer */}
                            <div style={{
                                padding: '12px 28px',
                                borderTop: '1px solid #E2E8F0',
                                background: '#F8FAFC',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center'
                            }}>
                                <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: '700' }}>
                                    Showing {filteredTopProducts.length} of {rawTopProducts.length} ranked products
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: '800' }}>
                                        Total Revenue: <strong style={{ color: '#059669' }}>{formatCurrency(filteredTopProducts.reduce((acc, p) => acc + Number(p.total_sales || 0), 0))}</strong>
                                    </span>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Expense Distribution & Voucher Ledger Drill-Down Modal */}
            <AnimatePresence>
                {isExpenseModalOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            width: '100vw',
                            height: '100vh',
                            background: 'rgba(15, 23, 42, 0.45)',
                            backdropFilter: 'blur(6px)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 9999,
                            padding: '20px',
                            boxSizing: 'border-box'
                        }}
                        onClick={() => setIsExpenseModalOpen(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0, y: 25 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.95, opacity: 0, y: 25 }}
                            transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
                            style={{
                                width: '100%',
                                maxWidth: '1080px',
                                maxHeight: '90vh',
                                background: '#FFFFFF',
                                borderRadius: '24px',
                                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                                display: 'flex',
                                flexDirection: 'column',
                                overflow: 'hidden',
                                border: '1px solid #E2E8F0'
                            }}
                            onClick={e => e.stopPropagation()}
                        >
                            {/* Modal Header */}
                            <div style={{
                                padding: '20px 28px',
                                borderBottom: '1px solid #E2E8F0',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                background: '#FFFDF9'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                    <div style={{
                                        width: '44px',
                                        height: '44px',
                                        borderRadius: '14px',
                                        background: '#FEF3C7',
                                        border: '1px solid #FDE68A',
                                        color: '#D97706',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}>
                                        <Receipt size={22} strokeWidth={2.5} />
                                    </div>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '900', color: '#0F172A' }}>
                                                Expense Distribution & Voucher Ledger
                                            </h2>
                                            <span style={{
                                                background: '#FEF3C7',
                                                color: '#B45309',
                                                fontSize: '0.72rem',
                                                fontWeight: '800',
                                                padding: '2px 8px',
                                                borderRadius: '8px'
                                            }}>
                                                {currentPeriodBadge}
                                            </span>
                                        </div>
                                        <p style={{ margin: '3px 0 0 0', fontSize: '0.82rem', color: '#64748B' }}>
                                            Inspect individual vouchers, payee details, and categorized expenditure.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsExpenseModalOpen(false)}
                                    style={{
                                        width: '36px',
                                        height: '36px',
                                        borderRadius: '50%',
                                        border: '1px solid #E2E8F0',
                                        background: '#FFFFFF',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'pointer',
                                        color: '#64748B'
                                    }}
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            {/* Category Filter Pills Ribbon */}
                            <div style={{
                                padding: '12px 28px',
                                background: '#F8FAFC',
                                borderBottom: '1px solid #E2E8F0',
                                display: 'flex',
                                gap: '8px',
                                overflowX: 'auto',
                                alignItems: 'center'
                            }}>
                                <button
                                    type="button"
                                    onClick={() => setSelectedExpenseCategory('All')}
                                    style={{
                                        padding: '6px 14px',
                                        borderRadius: '999px',
                                        fontSize: '0.78rem',
                                        fontWeight: '800',
                                        cursor: 'pointer',
                                        whiteSpace: 'nowrap',
                                        border: selectedExpenseCategory === 'All' ? '1.5px solid #D97706' : '1px solid #CBD5E1',
                                        background: selectedExpenseCategory === 'All' ? '#FEF3C7' : '#FFFFFF',
                                        color: selectedExpenseCategory === 'All' ? '#92400E' : '#475569'
                                    }}
                                >
                                    All Categories ({rawAllExpenses.length})
                                </button>
                                {finalExpenseCategories.map((c, idx) => {
                                    const isSelected = selectedExpenseCategory.toLowerCase() === c.name.toLowerCase();
                                    const dotColor = DONUT_COLORS[idx % DONUT_COLORS.length];
                                    return (
                                        <button
                                            key={c.name}
                                            type="button"
                                            onClick={() => setSelectedExpenseCategory(c.name)}
                                            style={{
                                                padding: '6px 14px',
                                                borderRadius: '999px',
                                                fontSize: '0.78rem',
                                                fontWeight: '800',
                                                cursor: 'pointer',
                                                whiteSpace: 'nowrap',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '6px',
                                                border: isSelected ? '1.5px solid #1B6B3A' : '1px solid #E2E8F0',
                                                background: isSelected ? '#ECFDF5' : '#FFFFFF',
                                                color: isSelected ? '#064E3B' : '#334155'
                                            }}
                                        >
                                            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: dotColor }} />
                                            <span>{c.name}</span>
                                            <span style={{ fontSize: '0.7rem', color: '#64748B' }}>({formatCurrency(c.value)})</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Search and Action Bar */}
                            <div style={{
                                padding: '14px 28px',
                                background: '#FFFFFF',
                                borderBottom: '1px solid #F1F5F9',
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: '12px',
                                alignItems: 'center',
                                justifyContent: 'space-between'
                            }}>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    background: '#F8FAFC',
                                    border: '1px solid #E2E8F0',
                                    borderRadius: '12px',
                                    padding: '7px 12px',
                                    flex: '1 1 300px'
                                }}>
                                    <Search size={16} color="#94A3B8" />
                                    <input
                                        type="text"
                                        value={expenseSearchQuery}
                                        onChange={e => setExpenseSearchQuery(e.target.value)}
                                        placeholder="Search by voucher #, payee name, notes, or payment mode..."
                                        style={{
                                            border: 'none',
                                            background: 'transparent',
                                            outline: 'none',
                                            fontSize: '0.82rem',
                                            width: '100%',
                                            color: '#1E293B'
                                        }}
                                    />
                                    {expenseSearchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setExpenseSearchQuery('')}
                                            style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8' }}
                                        >
                                            <X size={14} />
                                        </button>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsExpenseModalOpen(false);
                                        navigate('/finance/expenses');
                                    }}
                                    style={{
                                        padding: '7px 14px',
                                        borderRadius: '10px',
                                        fontSize: '0.8rem',
                                        fontWeight: '800',
                                        border: '1px solid #D97706',
                                        background: '#FFFBEB',
                                        color: '#B45309',
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                    }}
                                >
                                    <span>Open Full Expense Manager</span>
                                    <ExternalLink size={13} />
                                </button>
                            </div>

                            {/* Scrollable Vouchers Ledger Table */}
                            <div style={{ flex: 1, overflowY: 'auto', padding: '0 28px 24px 28px' }}>
                                <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 8px', marginTop: '12px' }}>
                                    <thead>
                                        <tr style={{ color: '#64748B', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                            <th style={{ textAlign: 'left', padding: '8px 12px' }}>Voucher #</th>
                                            <th style={{ textAlign: 'left', padding: '8px 12px' }}>Date</th>
                                            <th style={{ textAlign: 'left', padding: '8px 12px' }}>Category</th>
                                            <th style={{ textAlign: 'left', padding: '8px 12px' }}>Payee / Vendor</th>
                                            <th style={{ textAlign: 'left', padding: '8px 12px' }}>Payment Mode</th>
                                            <th style={{ textAlign: 'right', padding: '8px 12px' }}>Amount</th>
                                            <th style={{ textAlign: 'left', padding: '8px 12px' }}>Description / Purpose</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredModalExpenses.length > 0 ? (
                                            filteredModalExpenses.map((e, idx) => {
                                                const voucherNum = e.expense_number || e.voucher_number || (`EXP-${e.id}`);
                                                const dateStr = e.date || e.expense_date || (e.created_at ? e.created_at.split('T')[0] : 'N/A');
                                                const catName = e.category_name || e.category || 'General';
                                                const payeeName = e.payee_name || e.vendor_name || e.party_name || 'General Outflow';
                                                const payMode = e.payment_mode || e.payment_type || 'Cash';
                                                const amountVal = parseFloat(e.amount || e.total_amount || 0);

                                                return (
                                                    <tr
                                                        key={e.id || idx}
                                                        style={{
                                                            background: '#F8FAFC',
                                                            borderRadius: '14px',
                                                            transition: 'background 0.15s ease'
                                                        }}
                                                        onMouseEnter={el => el.currentTarget.style.background = '#FFFBEB'}
                                                        onMouseLeave={el => el.currentTarget.style.background = '#F8FAFC'}
                                                    >
                                                        <td style={{ padding: '12px', borderTopLeftRadius: '14px', borderBottomLeftRadius: '14px', fontWeight: '850', color: '#1E293B', fontSize: '0.82rem', fontFamily: 'monospace' }}>
                                                            {voucherNum}
                                                        </td>
                                                        <td style={{ padding: '12px', fontSize: '0.8rem', color: '#64748B', whiteSpace: 'nowrap' }}>
                                                            {dateStr}
                                                        </td>
                                                        <td style={{ padding: '12px' }}>
                                                            <span style={{
                                                                fontSize: '0.74rem',
                                                                fontWeight: '800',
                                                                background: '#FEF3C7',
                                                                color: '#92400E',
                                                                padding: '3px 8px',
                                                                borderRadius: '8px'
                                                            }}>
                                                                {catName}
                                                            </span>
                                                        </td>
                                                        <td style={{ padding: '12px', fontWeight: '800', color: '#1E293B', fontSize: '0.85rem' }}>
                                                            {payeeName}
                                                        </td>
                                                        <td style={{ padding: '12px', fontSize: '0.78rem', color: '#475569', fontWeight: '700' }}>
                                                            {payMode}
                                                        </td>
                                                        <td style={{ padding: '12px', textAlign: 'right' }}>
                                                            <div style={{ fontWeight: '900', color: '#DC2626', fontSize: '0.92rem' }}>
                                                                {formatCurrency(amountVal)}
                                                            </div>
                                                        </td>
                                                        <td style={{ padding: '12px', fontSize: '0.78rem', color: '#64748B', maxWidth: '240px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', borderTopRightRadius: '14px', borderBottomRightRadius: '14px' }} title={e.description || e.notes || '-'}>
                                                            {e.description || e.notes || '-'}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        ) : (
                                            <tr>
                                                <td colSpan={7} style={{ textAlign: 'center', padding: '40px 10px', color: '#94A3B8', fontSize: '0.85rem' }}>
                                                    No expense vouchers found for category "{selectedExpenseCategory}" {expenseSearchQuery ? `matching "${expenseSearchQuery}"` : ''}.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Modal Footer */}
                            <div style={{
                                padding: '12px 28px',
                                borderTop: '1px solid #E2E8F0',
                                background: '#F8FAFC',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center'
                            }}>
                                <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: '700' }}>
                                    Showing {filteredModalExpenses.length} of {rawAllExpenses.length} expense vouchers
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: '800' }}>
                                        Filtered Outflow Total: <strong style={{ color: '#DC2626' }}>{formatCurrency(filteredModalExpenses.reduce((acc, e) => acc + parseFloat(e.amount || 0), 0))}</strong>
                                    </span>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default BusinessDashboard;

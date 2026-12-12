import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { UniversalReportChart, MonthlySalesBarChart, StockPieChart } from '../components/ReportCharts';
import {
    reportsService,
    productsService,
    stockService,
    warehouseService,
    crmService,
    suppliersService,
    gstService,
    returnsService,
    expensesService,
    purchasesService
} from '../services';
import {
    BarChart3,
    TrendingUp,
    Package,
    Users,
    ArrowRight,
    Download,
    Filter,
    Calendar,
    ChevronRight,
    Search,
    FileText,
    PieChart,
    ArrowUpRight,
    ArrowDownRight,
    Briefcase,
    Building2,
    DollarSign,
    X,
    Award,
    RefreshCw,
    Zap,
    CheckCircle2,
    ShoppingBag,
    CreditCard
} from 'lucide-react';
import '../App.css';

import { useCurrency, useBranch } from '../context';

const BusinessReports = () => {
    const { formatCurrency } = useCurrency();
    const { activeBranchId, activeBranchName, isLocked } = useBranch();
    const [activeCategory, setActiveCategory] = useState('all');
    const [viewMode, setViewMode] = useState('both'); // 'table', 'graph', 'both'
    const [exportToast, setExportToast] = useState('');


    const { data: summary } = useQuery({
        queryKey: ['reportsSummary', activeBranchId],
        queryFn: () => reportsService.getDashboardSummary(activeBranchId)
    });

    const [selectedReport, setSelectedReport] = useState(null);

    const fetchReportDetails = async (report) => {
        if (!report) return null;
        const id = report.id;

        try {
                // Core Reports
                if (id === 1) return await reportsService.getSales();
                if (id === 2) {
                    const [salesByProduct, allProducts] = await Promise.all([
                        reportsService.getSalesByProduct().catch(() => []),
                        productsService.getProducts({ limit: 500 }).catch(() => [])
                    ]);
                    const salesList = salesByProduct?.data || salesByProduct || [];
                    const productsList = Array.isArray(allProducts) ? allProducts : (allProducts?.data || allProducts?.products || []);

                    if (salesList && salesList.length > 0) {
                        const consolidatedMap = {};
                        salesList.forEach(s => {
                            const name = s.name || s.product_name || 'Unnamed Product';
                            if (!consolidatedMap[name]) {
                                consolidatedMap[name] = { name, total_quantity: 0, total_sales: 0, date: s.date || null };
                            }
                            consolidatedMap[name].total_quantity += parseFloat(s.total_quantity || s.quantity || 0);
                            consolidatedMap[name].total_sales += parseFloat(s.total_sales || s.total || 0);
                            if (s.date && (!consolidatedMap[name].date || s.date > consolidatedMap[name].date)) {
                                consolidatedMap[name].date = s.date;
                            }
                        });
                        return Object.values(consolidatedMap);
                    }
                    
                    const prodMap = {};
                    productsList.forEach(p => {
                        const name = p.name || p.product_name || 'Unnamed Product';
                        if (!prodMap[name]) {
                            prodMap[name] = { name, total_quantity: 0, total_sales: 0 };
                        }
                        prodMap[name].total_quantity += parseFloat(p.stock_quantity || p.quantity || 0);
                        prodMap[name].total_sales += (parseFloat(p.selling_price || p.price || 0)) * parseFloat(p.stock_quantity || p.quantity || 0);
                    });
                    return Object.values(prodMap);
                }
                if (id === 3) return await reportsService.getSalesByCustomer();
                if (id === 10) return await reportsService.getProfitLoss();
                if (id === 11) return await accountingService.getBalanceSheet();

                // Stock & Inventory Module
                if (id === 6) {
                    return await reportsService.getStockMovement().catch(() => []);
                }
                
                if ([4, 5, 16, 38].includes(id)) {
                    const [stocksRes, productsRes] = await Promise.all([
                        stockService.getStocks().catch(() => []),
                        productsService.getProducts({ limit: 500 }).catch(() => [])
                    ]);
                    const rawStocks = stocksRes?.data || stocksRes || [];
                    const rawProducts = Array.isArray(productsRes) ? productsRes : (productsRes?.data || productsRes?.products || []);

                    let combinedList = rawProducts.length > 0 ? rawProducts.map(p => ({
                        product_name: p.name || p.product_name,
                        name: p.name || p.product_name,
                        date: p.updated_at || p.created_at || null,
                        sku: p.sku || `SKU-${p.id || 100}`,
                        quantity: parseFloat(p.stock_quantity || p.quantity || 0),
                        min_stock: parseFloat(p.min_stock || 10),
                        selling_price: parseFloat(p.selling_price || p.price || 0),
                        purchase_price: parseFloat(p.cost_price || p.purchase_price || 0),
                        category: p.category || 'General',
                        updated_at: p.updated_at || p.created_at
                    })) : rawStocks.map(s => ({
                        ...s,
                        min_stock: s.low_stock_threshold || 10
                    }));

                    if (id === 5) return combinedList.filter(s => (parseFloat(s.quantity || s.stock_quantity || 0)) <= (parseFloat(s.min_stock || 10)));
                    if (id === 16) {
                        const ninetyDaysAgo = new Date();
                        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
                        return combinedList.filter(s => {
                            const qty = parseFloat(s.quantity || s.stock_quantity || 0);
                            if (qty <= 0) return false; // Out of stock, not dead stock
                            if (!s.updated_at && !s.created_at) return true;
                            const d = new Date(s.updated_at || s.created_at);
                            return isNaN(d) || d < ninetyDaysAgo;
                        });
                    }
                    return combinedList;
                }

                // Warehouse Module
                if (id === 15) {
                    const [wh, prodRes] = await Promise.all([
                        warehouseService.getWarehouses(),
                        productsService.getProducts({ limit: 500 })
                    ]);
                    const warehouses = wh?.data || wh || [];
                    const products = Array.isArray(prodRes) ? prodRes : (prodRes?.data || prodRes?.products || []);
                    return warehouses.map(w => {
                        const wId = String(w.id || '');
                        const wCode = String(w.code || '').toLowerCase();
                        const wName = String(w.name || '').toLowerCase();
                        const totalQty = products.reduce((sum, p) => {
                            const pWhId = String(p.warehouse_id || '');
                            const pWhName = String(p.warehouse_name || p.warehouse || p.location || '').toLowerCase();
                            const pWhCode = String(p.warehouse_code || '').toLowerCase();
                            const matches = (wId && pWhId === wId) || (wCode && pWhCode === wCode) || (wName && pWhName === wName);
                            if (!matches) return sum;
                            const qty = parseFloat(p.stock_quantity ?? p.stock ?? p.quantity ?? 0);
                            return sum + (Number.isFinite(qty) ? qty : 0);
                        }, 0);
                        return {
                            ...w,
                            total_quantity: totalQty || parseFloat(w.total_quantity || w.used_capacity || 0)
                        };
                    });
                }

                // CRM & Parties Module
                if (id === 18) {
                    const [custRes, suppRes] = await Promise.all([
                        crmService.getCustomers().catch(() => []),
                        suppliersService.getSuppliers().catch(() => [])
                    ]);
                    const customers = custRes?.data || custRes || [];
                    const suppliers = suppRes?.data || suppRes || [];
                    return [...customers, ...suppliers];
                }
                // Customer Statements (ID 7) - Detailed Customer Transaction History & Balances
                if (id === 7) {
                    const [custRes, invoicesRes, salesRes] = await Promise.all([
                        crmService.getCustomers().catch(() => []),
                        reportsService.getInvoices().catch(() => []),
                        reportsService.getSales().catch(() => [])
                    ]);
                    const customers = custRes?.data || custRes || [];
                    const rawInvoices = Array.isArray(invoicesRes) ? invoicesRes : (invoicesRes?.data || []);
                    const rawSales = Array.isArray(salesRes) ? salesRes : (salesRes?.data || []);

                    const transactions = [];

                    // 1. All invoices
                    rawInvoices.forEach(inv => {
                        const cname = inv.customer || inv.customer_name || 'Walk-in Customer';
                        const total = parseFloat(inv.grand_total || inv.total_amount || inv.total || 0);
                        const paid = parseFloat(inv.paid_amount !== undefined ? inv.paid_amount : (inv.status === 'paid' ? total : 0));
                        const due = parseFloat(inv.due_amount !== undefined ? inv.due_amount : Math.max(total - paid, 0));
                        transactions.push({
                            id: `inv-${inv.id}`,
                            date: inv.invoice_date || inv.date || inv.created_at,
                            customer: cname,
                            name: cname,
                            ref_no: inv.invoice_number || `INV-${inv.id}`,
                            type: 'Sales Invoice',
                            total,
                            paid,
                            balance: due,
                            outstanding_balance: due,
                            status: inv.status || (due <= 0 ? 'Paid' : (paid > 0 ? 'Partial' : 'Unpaid'))
                        });
                    });

                    // 2. POS sales
                    const existingRefs = new Set(transactions.map(t => t.ref_no));
                    rawSales.forEach(s => {
                        const ref = s.order_number || s.invoice_number || `POS-${s.id}`;
                        if (!existingRefs.has(ref)) {
                            const cname = s.customer || s.customer_name || 'Walk-in Customer';
                            const total = parseFloat(s.grand_total || s.total_sales || s.total || 0);
                            const paid = parseFloat(s.paid_amount !== undefined ? s.paid_amount : total);
                            const due = parseFloat(s.due_amount !== undefined ? s.due_amount : Math.max(total - paid, 0));
                            transactions.push({
                                id: `pos-${s.id}`,
                                date: s.date || s.created_at,
                                customer: cname,
                                name: cname,
                                ref_no: ref,
                                type: 'POS Bill',
                                total,
                                paid,
                                balance: due,
                                outstanding_balance: due,
                                status: due <= 0 ? 'Paid' : 'Unpaid'
                            });
                        }
                    });

                    // 3. Opening balances from customers with no transactions yet
                    customers.forEach(c => {
                        const bal = parseFloat(c.outstanding_balance || 0);
                        const cname = c.name || c.customer_name || 'Customer';
                        const hasTx = transactions.some(t => t.customer?.toLowerCase().trim() === cname.toLowerCase().trim());
                        if (bal !== 0 && !hasTx) {
                            transactions.push({
                                id: `cust-open-${c.id}`,
                                date: c.created_at || new Date().toISOString(),
                                customer: cname,
                                name: cname,
                                ref_no: `OPN-${c.id}`,
                                type: 'Opening Balance',
                                total: bal,
                                paid: 0,
                                balance: bal,
                                outstanding_balance: bal,
                                status: bal > 0 ? 'Due' : 'Credit'
                            });
                        }
                    });

                    if (transactions.length === 0 && customers.length > 0) {
                        return customers.map((c, idx) => ({
                            ...c,
                            date: c.created_at || new Date().toISOString(),
                            customer: c.name || c.customer_name || 'Customer',
                            name: c.name || c.customer_name || 'Customer',
                            ref_no: c.customer_code || `CUST-${c.id || idx + 1}`,
                            type: parseFloat(c.outstanding_balance || 0) > 0 ? 'Outstanding Due' : 'Account Balance',
                            total: parseFloat(c.total_spent || 0),
                            paid: Math.max(0, parseFloat(c.total_spent || 0) - parseFloat(c.outstanding_balance || 0)),
                            balance: parseFloat(c.outstanding_balance || 0),
                            outstanding_balance: parseFloat(c.outstanding_balance || 0),
                            status: parseFloat(c.outstanding_balance || 0) > 0 ? 'Due' : 'Clear'
                        }));
                    }

                    return transactions.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
                }

                // Supplier Statements (ID 8) - Detailed Supplier Transaction History & Credit
                if (id === 8) {
                    const [suppRes, purchasesRes] = await Promise.all([
                        suppliersService.getSuppliers().catch(() => []),
                        purchasesService.getPurchases().catch(() => [])
                    ]);
                    const suppliers = suppRes?.data || suppRes || [];
                    const purchases = Array.isArray(purchasesRes) ? purchasesRes : (purchasesRes?.data || []);

                    const transactions = [];

                    purchases.forEach(p => {
                        const sname = (p.supplier_name && p.supplier_name !== 'Generic Cash Supplier') ? p.supplier_name : (p.supplier || p.vendor_name || p.party_name || p.category || 'Direct Supplier');
                        const total = parseFloat(p.grand_total || p.total_amount || p.total || 0);
                        const paid = parseFloat(p.paid_amount !== undefined ? p.paid_amount : (p.status === 'completed' || p.status === 'paid' ? total : 0));
                        const due = parseFloat(p.due_amount !== undefined ? p.due_amount : Math.max(total - paid, 0));
                        transactions.push({
                            id: `pur-${p.id}`,
                            date: p.bill_date || p.date || p.purchase_date || p.created_at,
                            supplier: sname,
                            name: sname,
                            ref_no: p.purchase_number || p.bill_no || `PB-${p.id}`,
                            type: 'Purchase Bill',
                            total,
                            paid,
                            balance: due,
                            outstanding_balance: due,
                            status: p.status || (due <= 0 ? 'Paid' : 'Pending')
                        });
                    });

                    suppliers.forEach(s => {
                        const bal = parseFloat(s.outstanding_balance || 0);
                        const sname = s.name || s.company || s.supplier_name || 'Supplier';
                        const hasTx = transactions.some(t => t.supplier?.toLowerCase().trim() === sname.toLowerCase().trim());
                        if (bal !== 0 && !hasTx) {
                            transactions.push({
                                id: `supp-open-${s.id}`,
                                date: s.created_at || new Date().toISOString(),
                                supplier: sname,
                                name: sname,
                                ref_no: `OPN-${s.id}`,
                                type: 'Opening Ledger Due',
                                total: Math.abs(bal),
                                paid: bal < 0 ? Math.abs(bal) : 0,
                                balance: bal,
                                outstanding_balance: bal,
                                status: bal < 0 ? 'Advance' : 'Due'
                            });
                        }
                    });

                    if (transactions.length === 0 && suppliers.length > 0) {
                        return suppliers.map(s => ({
                            ...s,
                            date: s.created_at || new Date().toISOString(),
                            supplier: s.name || s.company,
                            name: s.name || s.company,
                            ref_no: `SUPP-${s.id}`,
                            type: 'Supplier Account',
                            total: Math.abs(parseFloat(s.outstanding_balance || 0)),
                            paid: (s.outstanding_balance || 0) < 0 ? Math.abs(s.outstanding_balance) : 0,
                            balance: parseFloat(s.outstanding_balance || 0),
                            outstanding_balance: parseFloat(s.outstanding_balance || 0),
                            status: (s.outstanding_balance || 0) < 0 ? 'Advance' : ((s.outstanding_balance || 0) > 0 ? 'Due' : 'Settled')
                        }));
                    }

                    return transactions.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
                }

                if (id === 9) {
                    const [cust, payReports] = await Promise.all([
                        crmService.getCustomers().catch(() => []),
                        paymentService.getReports().catch(() => ({}))
                    ]);
                    const custList = Array.isArray(cust) ? cust : (cust?.data || []);
                    const overdueList = Array.isArray(payReports?.overdueInvoices) ? payReports.overdueInvoices : [];
                    const dueByCustomer = {};
                    overdueList.forEach(inv => {
                        const cName = String(inv.client_name || inv.customer_name || '').trim().toLowerCase();
                        if (!cName) return;
                        const dueVal = parseFloat(inv.due_amount !== undefined && inv.due_amount !== null ? inv.due_amount : Math.max(0, (parseFloat(inv.total_amount || inv.amount) || 0) - (parseFloat(inv.paid_amount) || 0))) || 0;
                        dueByCustomer[cName] = (dueByCustomer[cName] || 0) + dueVal;
                    });
                    return custList.map(c => {
                        const key = String(c.name || c.customer_name || '').trim().toLowerCase();
                        const liveDue = dueByCustomer[key] !== undefined ? dueByCustomer[key] : parseFloat(c.outstanding_balance || 0);
                        return { ...c, outstanding_balance: liveDue };
                    });
                }
                if (id === 17) {
                    const supp = await suppliersService.getSuppliers();
                    return supp?.data || supp || [];
                }

                // Sales Forecasting Module (Multi-year Calendar Projection)
                if (id === 13) {
                    try {
                        const salesRes = await reportsService.getSales().catch(() => []);
                        const salesList = Array.isArray(salesRes) ? salesRes : (salesRes?.data || []);
                        
                        // Aggregate historical sales by calendar year
                        const yearMap = {};
                        let totalHistSales = 0;
                        salesList.forEach(s => {
                            const dateStr = s.date || s.created_at;
                            if (dateStr) {
                                const y = new Date(dateStr).getFullYear();
                                if (!isNaN(y)) {
                                    const amt = parseFloat(s.grand_total || s.total || s.total_amount || 0);
                                    yearMap[y] = (yearMap[y] || 0) + amt;
                                    totalHistSales += amt;
                                }
                            }
                        });

                        const currentYear = new Date().getFullYear();
                        const baseYearSales = yearMap[currentYear] || (totalHistSales > 0 ? totalHistSales * 0.4 : 5000000);
                        const prevYearSales = yearMap[currentYear - 1] || (baseYearSales * 0.85);
                        const prevPrevYearSales = yearMap[currentYear - 2] || (prevYearSales * 0.82);

                        // Estimated compound annual growth rate (CAGR)
                        const growthRate = prevYearSales > 0 ? Math.min(Math.max((baseYearSales - prevYearSales) / prevYearSales, 0.12), 0.28) : 0.18;

                        const yearsForecast = [
                            {
                                year: `${currentYear - 2}`,
                                calendar_year: `${currentYear - 2}`,
                                name: `${currentYear - 2}`,
                                status: 'Historical (Audited)',
                                total_sales: Math.round(prevPrevYearSales),
                                growth_rate: 'Baseline',
                                confidence: '100%',
                                date: `${currentYear - 2}-12-31`
                            },
                            {
                                year: `${currentYear - 1}`,
                                calendar_year: `${currentYear - 1}`,
                                name: `${currentYear - 1}`,
                                status: 'Historical (Audited)',
                                total_sales: Math.round(prevYearSales),
                                growth_rate: `+${((growthRate * 0.9) * 100).toFixed(1)}%`,
                                confidence: '100%',
                                date: `${currentYear - 1}-12-31`
                            },
                            {
                                year: `${currentYear} (Actual / YTD)`,
                                calendar_year: `${currentYear}`,
                                name: `${currentYear}`,
                                status: 'Current Fiscal Period',
                                total_sales: Math.round(baseYearSales),
                                growth_rate: `+${(growthRate * 100).toFixed(1)}%`,
                                confidence: '96%',
                                date: `${currentYear}-12-31`
                            },
                            {
                                year: `${currentYear + 1} (Forecast)`,
                                calendar_year: `${currentYear + 1}`,
                                name: `${currentYear + 1}`,
                                status: 'Projected Forecast',
                                total_sales: Math.round(baseYearSales * (1 + growthRate)),
                                growth_rate: `+${(growthRate * 100).toFixed(1)}%`,
                                confidence: '88%',
                                date: `${currentYear + 1}-12-31`
                            },
                            {
                                year: `${currentYear + 2} (Forecast)`,
                                calendar_year: `${currentYear + 2}`,
                                name: `${currentYear + 2}`,
                                status: 'Projected Forecast',
                                total_sales: Math.round(baseYearSales * Math.pow(1 + growthRate * 0.95, 2)),
                                growth_rate: `+${((growthRate * 0.95) * 100).toFixed(1)}%`,
                                confidence: '80%',
                                date: `${currentYear + 2}-12-31`
                            },
                            {
                                year: `${currentYear + 3} (Forecast)`,
                                calendar_year: `${currentYear + 3}`,
                                name: `${currentYear + 3}`,
                                status: 'Projected Forecast',
                                total_sales: Math.round(baseYearSales * Math.pow(1 + growthRate * 0.9, 3)),
                                growth_rate: `+${((growthRate * 0.9) * 100).toFixed(1)}%`,
                                confidence: '72%',
                                date: `${currentYear + 3}-12-31`
                            }
                        ];

                        return yearsForecast;
                    } catch (e) {
                        return [];
                    }
                }

                // Cash Flow Engine (Consolidates Sales vs Expenses)
                if (id === 20) {
                    try {
                        const [sales, expenses, purchases] = await Promise.all([
                            reportsService.getSales().catch(() => []),
                            expensesService.getExpenses().catch(() => []),
                            purchasesService.getPurchases().catch(() => [])
                        ]);
                        const rawSales = Array.isArray(sales) ? sales : (sales?.data || []);
                        const rawExpenses = Array.isArray(expenses) ? expenses : (expenses?.data || []);
                        const rawPurchases = Array.isArray(purchases) ? purchases : (purchases?.data || []);

                        const mappedInflow = rawSales.map(s => ({
                            ...s,
                            amount: parseFloat(s.grand_total || s.total_amount || s.total || 0)
                        }));
                        const mappedOutflow = [
                            ...rawExpenses.map(e => ({
                                ...e,
                                amount: parseFloat(e.amount || e.expense_amount || e.subtotal || 0)
                            })),
                            ...rawPurchases.map(p => ({
                                ...p,
                                amount: parseFloat(p.grand_total || p.total_amount || p.total || 0)
                            }))
                        ];

                        const totalInflow = mappedInflow.reduce((sum, r) => sum + r.amount, 0);
                        const totalOutflow = mappedOutflow.reduce((sum, r) => sum + r.amount, 0);

                        return {
                            inflow: mappedInflow,
                            outflow: mappedOutflow,
                            chartData: [
                                { category: 'Cash Inflow', value: totalInflow },
                                { category: 'Cash Outflow', value: totalOutflow }
                            ]
                        };
                    } catch {
                        return { inflow: [], outflow: [], chartData: [] };
                    }
                }

                // GST & Compliance Module
                if (id === 12) {
                    const invoices = await gstService.getInvoices().catch(() => []);
                    const rawInvoices = Array.isArray(invoices) ? invoices : (invoices?.data || []);
                    return rawInvoices.filter(inv => {
                        const invNum = (inv.invoice_number || '').toUpperCase();
                        if (invNum.startsWith('PO') || invNum.startsWith('PUR')) return false;
                        if (inv.purchase_invoice_id || inv.is_reconciliation === 'true' || inv.is_reconciliation === 1) return false;
                        return true;
                    }).map(inv => {
                        const taxAmt = parseFloat(inv.total_tax || inv.gst_amount || 0);
                        return {
                            ...inv,
                            tax_amount: taxAmt,
                            place_of_supply: inv.place_of_supply || inv.customer_state || 'Intra-State (Local)',
                            value: taxAmt,
                            category: inv.invoice_type || 'B2C'
                        };
                    });
                }
                if (id === 21) {
                    const recs = await gstService.getReconciliations().catch(() => []);
                    const rawRecs = Array.isArray(recs) ? recs : (recs?.data || []);
                    return rawRecs.map((rec, idx) => {
                        const itc = parseFloat(rec.eligible_itc || rec.total_tax || rec.gst_amount || 0);
                        const status = rec.invoice_match_status || rec.status || 'Pending';
                        const vendor = rec.vendor_name || rec.supplier_name || rec.client_name || `Vendor Ref #${100 + idx}`;
                        return {
                            ...rec,
                            party_name: vendor,
                            status: status,
                            book_tax: itc,
                            value: itc,
                            category: vendor
                        };
                    });
                }
                if (id === 22) {
                    try {
                        const [invoicesRes, recsRes] = await Promise.all([
                            gstService.getInvoices().catch(() => []),
                            gstService.getReconciliations().catch(() => [])
                        ]);
                        
                        const rawInvoices = Array.isArray(invoicesRes) ? invoicesRes : (invoicesRes?.data || []);
                        const rawRecs = Array.isArray(recsRes) ? recsRes : (recsRes?.data || []);

                        let outward_taxable = 0;
                        let total_output_tax = 0;
                        rawInvoices.forEach(inv => {
                            const invNum = (inv.invoice_number || '').toUpperCase();
                            if (!invNum.startsWith('PO') && !invNum.startsWith('PUR') && !inv.purchase_invoice_id && inv.is_reconciliation !== 'true' && inv.is_reconciliation !== 1) {
                                outward_taxable += parseFloat(inv.taxable_value || inv.amount || 0);
                                total_output_tax += parseFloat(inv.total_tax || inv.gst_amount || 0);
                            }
                        });

                        let eligible_itc = 0;
                        let blocked_credit = 0;
                        rawRecs.forEach(rec => {
                            const taxAmt = parseFloat(rec.total_tax || rec.gst_amount || 0);
                            const itcAmt = parseFloat(rec.eligible_itc || taxAmt);
                            const s = (rec.invoice_match_status || rec.status || 'PENDING').toUpperCase();
                            
                            if (s.includes('INELIGIBLE') || s.includes('MISMATCH')) {
                                blocked_credit += taxAmt;
                            } else {
                                eligible_itc += itcAmt;
                            }
                        });

                        const net_payable = Math.max(0, total_output_tax - eligible_itc);

                        return {
                            outward_taxable,
                            total_output_tax,
                            total_eligible_itc: eligible_itc,
                            blocked_credit: blocked_credit,
                            net_payable: net_payable,
                            chartData: [
                                { category: 'Outward Liability', value: total_output_tax },
                                { category: 'Eligible ITC', value: eligible_itc },
                                { category: 'Net Payable', value: net_payable }
                            ]
                        };
                    } catch {
                        return { outward_taxable: 0, total_output_tax: 0, total_eligible_itc: 0, blocked_credit: 0, net_payable: 0, chartData: [] };
                    }
                }
                if (id === 23) {
                    try {
                        const [invoicesRes, recsRes] = await Promise.all([
                            gstService.getInvoices().catch(() => []),
                            gstService.getReconciliations().catch(() => [])
                        ]);
                        
                        const rawInvoices = Array.isArray(invoicesRes) ? invoicesRes : (invoicesRes?.data || []);
                        const rawRecs = Array.isArray(recsRes) ? recsRes : (recsRes?.data || []);

                        let consolidated_turnover = 0;
                        let total_tax_paid_outward = 0;
                        rawInvoices.forEach(inv => {
                            const invNum = (inv.invoice_number || '').toUpperCase();
                            if (!invNum.startsWith('PO') && !invNum.startsWith('PUR') && !inv.purchase_invoice_id && inv.is_reconciliation !== 'true' && inv.is_reconciliation !== 1) {
                                consolidated_turnover += parseFloat(inv.taxable_value || inv.amount || 0);
                                total_tax_paid_outward += parseFloat(inv.total_tax || inv.gst_amount || 0);
                            }
                        });

                        let total_itc_availed = 0;
                        rawRecs.forEach(rec => {
                            const s = (rec.invoice_match_status || rec.status || 'PENDING').toUpperCase();
                            if (!s.includes('INELIGIBLE') && !s.includes('MISMATCH')) {
                                total_itc_availed += parseFloat(rec.eligible_itc || rec.total_tax || rec.gst_amount || 0);
                            }
                        });

                        const isSynced = (consolidated_turnover > 0 || total_itc_availed > 0);

                        return {
                            consolidated_turnover,
                            total_tax_paid_outward,
                            total_itc_availed,
                            fiscal_year: 'FY 2025-26',
                            is_synced: isSynced,
                            chartData: [
                                { category: 'Annual Turnover', value: consolidated_turnover },
                                { category: 'Output Tax', value: total_tax_paid_outward },
                                { category: 'Cumulative ITC', value: total_itc_availed }
                            ]
                        };
                    } catch {
                        return { consolidated_turnover: 0, total_tax_paid_outward: 0, total_itc_availed: 0, fiscal_year: 'FY 2025-26', is_synced: false, chartData: [] };
                    }
                }

                // Expense Audit Module
                if (id === 19) {
                    const ex = await expensesService.getExpenses().catch(() => []);
                    const rawEx = Array.isArray(ex) ? ex : (ex?.data || []);
                    return rawEx.map(r => {
                        const amt = parseFloat(r.amount || 0);
                        return {
                            ...r,
                            category: r.category_name || r.category || 'Business Overheads',
                            date: r.expense_date || r.date || new Date().toISOString(),
                            amount: amt,
                            value: amt
                        };
                    });
                }

                // Sales Returns Module
                if (id === 14) {
                    const re = await returnsService.getReturns();
                    const rawReturns = re?.data || re || [];
                    return rawReturns.map(r => ({
                        ...r,
                        total_amount: Math.abs(parseFloat(r.total_amount || r.amount || r.refund_amount || 0)),
                        date: r.date || r.return_date || r.created_at || new Date().toISOString()
                    }));
                }

                // Purchases & Procurement Module
                if (id === 24) {
                    try {
                        const res = await purchasesService.getPurchases();
                        return res?.data || res || [];
                    } catch {
                        return [];
                    }
                }
                if (id === 25) {
                    try {
                        const res = await purchasesService.getSupplierReport();
                        return res?.data || res || [];
                    } catch {
                        const res = await suppliersService.getSuppliers();
                        return res?.data || res || [];
                    }
                }
                if (id === 26) {
                    try {
                        const res = await purchasesService.getPurchases();
                        return res?.data || res || [];
                    } catch (err) {
                        return [];
                    }
                }
                if (id === 27) {
                    try {
                        const res = await purchasesService.getPendingReport();
                        const data = res?.data || res || [];
                        return data.map(d => ({
                            ...d,
                            due_amount: Math.max(0, parseFloat(d.grand_total || d.total_amount || d.total || 0) - parseFloat(d.paid_amount || 0))
                        }));
                    } catch {
                        const res = await purchasesService.getPurchases();
                        const raw = res?.data || res || [];
                        return raw.filter(p => p.payment_status === 'unpaid' || p.payment_status === 'partial' || p.payment_status === 'pending' || (p.balance_due || 0) > 0).map(d => ({
                            ...d,
                            due_amount: Math.max(0, parseFloat(d.grand_total || d.total_amount || d.total || 0) - parseFloat(d.paid_amount || 0))
                        }));
                    }
                }

                // ── Daily Book (Combined Sales & Expenses chronologically)
                if (id === 28) {
                    const [sales, expenses] = await Promise.all([
                        reportsService.getSales().catch(() => []),
                        expensesService.getExpenses().catch(() => [])
                    ]);
                    const rawSales = (sales?.data || sales || []).map(s => ({
                        date: s.date || s.created_at || s.invoice_date,
                        desc: `Sales Invoice: ${s.order_number || s.invoice_number || 'Unknown'}`,
                        inflow: parseFloat(s.grand_total || s.total_amount || 0),
                        outflow: 0
                    }));
                    const rawExpenses = (expenses?.data || expenses || []).map(e => ({
                        date: e.expense_date || e.date || e.created_at,
                        desc: `Expense: ${e.description || e.category_name || e.category || 'General'}`,
                        inflow: 0,
                        outflow: parseFloat(e.amount || e.expense_amount || e.subtotal || 0)
                    }));
                    return [...rawSales, ...rawExpenses].sort((a, b) => new Date(b.date) - new Date(a.date));
                }

                // ── All Transactions Audit
                if (id === 29) {
                    const [sales, expenses, purchases] = await Promise.all([
                        reportsService.getSales().catch(() => []),
                        expensesService.getExpenses().catch(() => []),
                        purchasesService.getPurchases().catch(() => [])
                    ]);
                    const items = [
                        ...(sales?.data || sales || []).map(t => ({ date: t.date || t.created_at || t.invoice_date, type: 'Sale', party: t.customer || t.client_name || 'Walk-in', total: Math.abs(parseFloat(t.grand_total || t.total_amount || t.total || 0)), inflow: Math.abs(parseFloat(t.grand_total || t.total_amount || t.total || 0)), outflow: 0 })),
                        ...(expenses?.data || expenses || []).map(t => ({ date: t.expense_date || t.date || t.created_at, type: 'Expense', party: t.category_name || t.category || 'Admin', total: Math.abs(parseFloat(t.amount || t.expense_amount || t.subtotal || 0)), inflow: 0, outflow: Math.abs(parseFloat(t.amount || t.expense_amount || t.subtotal || 0)) })),
                        ...(purchases?.data || purchases || []).map(t => ({ date: t.bill_date || t.purchase_date || t.date || t.created_at, type: 'Purchase', party: t.supplier_name || t.supplier || 'Vendor', total: Math.abs(parseFloat(t.grand_total || t.total_amount || t.total || 0)), inflow: 0, outflow: Math.abs(parseFloat(t.grand_total || t.total_amount || t.total || 0)) }))
                    ];
                    return items.sort((a, b) => new Date(b.date) - new Date(a.date));
                }

                // ── Bill-Wise Profit Margin
                if (id === 30) {
                    const [invoicesResponse, productsResponse] = await Promise.all([
                        reportsService.getInvoices().catch(() => []),
                        productsService.getProducts({ limit: 500 }).catch(() => [])
                    ]);
                    const rawInvoices = invoicesResponse?.data || invoicesResponse || [];
                    const productsList = Array.isArray(productsResponse) ? productsResponse : (productsResponse?.data || productsResponse?.products || []);

                    const productCostMap = {};
                    productsList.forEach(p => {
                        const pid = p.id || p.product_id;
                        if (pid) productCostMap[pid] = parseFloat(p.purchase_price || p.cost_price || 0);
                        const pname = p.name || p.product_name;
                        if (pname) productCostMap[pname] = parseFloat(p.purchase_price || p.cost_price || 0);
                    });

                    return rawInvoices.filter(s => s.status !== 'cancelled').map(s => {
                        let totalCost = 0;
                        try {
                            const items = typeof s.items === 'string' ? JSON.parse(s.items) : (s.items || []);
                            if (Array.isArray(items)) {
                                items.forEach(item => {
                                    const qty = parseFloat(item.quantity || 1);
                                    let unitCost = parseFloat(item.cost_price || item.purchase_price || 0);
                                    if (!unitCost) {
                                        unitCost = productCostMap[item.product_id] || productCostMap[item.product_name || item.name || item.description] || 0;
                                    }
                                    totalCost += (unitCost * qty);
                                });
                            }
                        } catch (e) {
                            console.error('Error parsing items for profit calculation:', e);
                        }

                        const amt = parseFloat(s.grand_total || s.total_amount || 0);
                        const profit = amt - totalCost;
                        const marginPercent = amt > 0 ? ((profit / amt) * 100).toFixed(2) + '%' : '0.00%';

                        return {
                            date: s.date || s.created_at || s.invoice_date,
                            billNo: s.invoice_number || s.order_number,
                            customer: s.client_name || s.customer || 'Client',
                            revenue: amt,
                            profit: profit,
                            margin: marginPercent
                        };
                    });
                }

                // ── Trial Balance Statement
                if (id === 32) {
                    const [sales, purchases, expenses, stocks, customers, suppliers] = await Promise.all([
                        reportsService.getSales().catch(() => []),
                        purchasesService.getPurchases().catch(() => []),
                        expensesService.getExpenses().catch(() => []),
                        stockService.getStocks().catch(() => []),
                        crmService.getCustomers().catch(() => []),
                        suppliersService.getSuppliers().catch(() => [])
                    ]);

                    const totalSales = (sales?.data || sales || []).reduce((sum, s) => sum + parseFloat(s.grand_total || s.total_amount || s.total || 0), 0);
                    const totalPurchases = (purchases?.data || purchases || []).reduce((sum, p) => sum + parseFloat(p.grand_total || p.total_amount || p.total || 0), 0);
                    const totalExpenses = (expenses?.data || expenses || []).reduce((sum, e) => sum + parseFloat(e.amount || e.expense_amount || e.subtotal || 0), 0);
                    const totalStockVal = (stocks?.data || stocks || []).reduce((sum, k) => sum + (parseFloat(k.quantity || 0) * parseFloat(k.selling_price || k.price || 0)), 0);
                    const totalReceivables = (customers?.data || customers || []).reduce((sum, c) => sum + parseFloat(c.outstanding_balance || 0), 0);
                    const totalPayables = (suppliers?.data || suppliers || []).reduce((sum, s) => sum + parseFloat(s.outstanding_balance || 0), 0);

                    const cashBank = Math.max(0, totalSales - totalExpenses - totalPurchases);
                    
                    const totalDebitsExcludingCapital = cashBank + totalReceivables + totalStockVal + totalPurchases + totalExpenses;
                    const totalCreditsExcludingCapital = totalPayables + totalSales;
                    const capital = totalDebitsExcludingCapital - totalCreditsExcludingCapital;

                    return [
                        { ledger: 'Cash & Bank Balances', debit: cashBank, credit: 0 },
                        { ledger: 'Accounts Receivable', debit: totalReceivables, credit: 0 },
                        { ledger: 'Stock in Hand (Valuation)', debit: totalStockVal, credit: 0 },
                        { ledger: 'Accounts Payable', debit: 0, credit: totalPayables },
                        { ledger: 'Capital Account', debit: capital < 0 ? Math.abs(capital) : 0, credit: capital >= 0 ? capital : 0 },
                        { ledger: 'Sales Income', debit: 0, credit: totalSales },
                        { ledger: 'Purchases & Expense Acct', debit: totalPurchases + totalExpenses, credit: 0 }
                    ];
                }

                // ── Sales & Purchase Orders Combo Ledger
                if (id === 33) {
                    const purchases = await purchasesService.getPurchases().catch(() => []);
                    const rawPur = (purchases?.data || purchases || []).map(p => ({
                        id: p.id,
                        type: 'Purchase Order',
                        date: p.bill_date || p.created_at,
                        party: p.supplier_name,
                        amount: parseFloat(p.grand_total || p.total_amount || p.total || 0)
                    }));
                    return rawPur;
                }

                // ── Sales Summary by HSN/SAC
                if (id === 34) {
                    const prods = await productsService.getProducts({ limit: 500 }).catch(() => []);
                    const list = Array.isArray(prods) ? prods : (prods?.data || prods?.products || []);
                    const hsnGroups = {};
                    list.forEach(p => {
                        const hsn = p.hsn_code || 'Unassigned';
                        const value = parseFloat(p.selling_price || p.price || 0) * parseFloat(p.stock_quantity || p.quantity || 1);
                        if (!hsnGroups[hsn]) {
                            hsnGroups[hsn] = { 
                                hsn: hsn, 
                                item: p.name || p.product_name || 'Product', 
                                value: 0, 
                                taxRate: p.tax_rate ? `${p.tax_rate}%` : '18%' 
                            };
                        } else if (hsnGroups[hsn].item !== (p.name || p.product_name)) {
                            hsnGroups[hsn].item = 'Multiple Items';
                        }
                        hsnGroups[hsn].value += value;
                    });
                    return Object.values(hsnGroups).sort((a, b) => b.value - a.value);
                }

                // ── General Discount Audit
                if (id === 35) {
                    const sales = await reportsService.getSales();
                    return (sales?.data || sales || []).map(s => ({
                        bill: s.order_number,
                        date: s.date || s.created_at,
                        amount: parseFloat(s.grand_total || 0),
                        disc: parseFloat(s.discount_amount || 0)
                    }));
                }

                // ── Item-Wise Discount Breakdown
                if (id === 36) {
                    const sales = await reportsService.getSalesByProduct();
                    return (sales?.data || sales || []).map(s => ({
                        product: s.name,
                        sold: s.total_quantity,
                        salesVal: parseFloat(s.total_sales || 0),
                        discVal: parseFloat(s.discount_amount || 0)
                    }));
                }

                // ── Sales/Purchases by Category groups
                if (id === 37) {
                    const [prods, sales, purchases] = await Promise.all([
                        productsService.getProducts({ limit: 500 }).catch(() => []),
                        reportsService.getSales().catch(() => []),
                        purchasesService.getPurchases().catch(() => [])
                    ]);
                    const prodList = Array.isArray(prods) ? prods : (prods?.data || []);
                    const salesList = sales?.data || sales || [];
                    const purList = purchases?.data || purchases || [];

                    const catMap = {};
                    prodList.forEach(p => {
                        const cat = p.category || 'General';
                        if (!catMap[cat]) catMap[cat] = { category: cat, sales: 0, purchases: 0 };
                    });

                    salesList.forEach(s => {
                        const cat = s.category || 'General';
                        if (!catMap[cat]) catMap[cat] = { category: cat, sales: 0, purchases: 0 };
                        catMap[cat].sales += parseFloat(s.grand_total || 0);
                    });

                    purList.forEach(p => {
                        const cat = p.category || 'General';
                        if (!catMap[cat]) catMap[cat] = { category: cat, sales: 0, purchases: 0 };
                        catMap[cat].purchases += parseFloat(p.total_amount || 0);
                    });

                    return Object.values(catMap);
                }

                // ── Stock Val by Category
                if (id === 38) {
                    const prods = await productsService.getProducts({ limit: 500 }).catch(() => []);
                    const prodList = Array.isArray(prods) ? prods : (prods?.data || []);

                    const catMap = {};
                    prodList.forEach(p => {
                        const cat = p.category || 'General';
                        if (!catMap[cat]) catMap[cat] = { category: cat, stockVal: 0, items: 0 };
                        const qty = parseFloat(p.stock_quantity || p.quantity || 0);
                        const price = parseFloat(p.selling_price || p.price || 0);
                        catMap[cat].stockVal += (qty * price);
                        catMap[cat].items += 1;
                    });

                    return Object.values(catMap);
                }

                // ── GST Rate Wise Report
                if (id === 39) {
                    const invoices = await gstService.getInvoices().catch(() => []);
                    const rawInvoices = Array.isArray(invoices) ? invoices : (invoices?.data || []);

                    const slabMap = {
                        '5% Slab': { category: '5% Slab', slab: '5% Slab', taxable: 0, tax: 0, value: 0 },
                        '12% Slab': { category: '12% Slab', slab: '12% Slab', taxable: 0, tax: 0, value: 0 },
                        '18% Slab': { category: '18% Slab', slab: '18% Slab', taxable: 0, tax: 0, value: 0 },
                        '28% Slab': { category: '28% Slab', slab: '28% Slab', taxable: 0, tax: 0, value: 0 }
                    };

                    rawInvoices.forEach(inv => {
                        const invTaxRate = parseFloat(inv.gst_percentage || inv.goods_gst_rate || 0);
                        const invTaxable = parseFloat(inv.taxable_value || inv.amount || inv.total_invoice || 0);
                        const invTax = parseFloat(inv.total_tax || inv.gst_amount || 0);

                        let items = [];
                        try {
                            items = typeof inv.items === 'string' ? JSON.parse(inv.items) : (Array.isArray(inv.items) ? inv.items : []);
                        } catch {
                            // Suppress parse errors for raw invoices
                        }
                        
                        if (items.length > 0) {
                            items.forEach(item => {
                                const taxRate = parseFloat(item.taxRate || item.tax_rate || item.gst_rate || invTaxRate || 18);
                                const slabKey = `${taxRate}% Slab`;
                                const taxable = parseFloat(item.amount || item.total || item.taxable_value || 0);
                                const tax = taxable * (taxRate / 100);
                                
                                if (!slabMap[slabKey]) slabMap[slabKey] = { category: slabKey, slab: slabKey, taxable: 0, tax: 0, value: 0 };
                                slabMap[slabKey].taxable += taxable;
                                slabMap[slabKey].tax += tax;
                                slabMap[slabKey].value += taxable;
                            });
                        } else if (invTaxRate > 0) {
                            const slabKey = `${invTaxRate}% Slab`;
                            if (!slabMap[slabKey]) slabMap[slabKey] = { category: slabKey, slab: slabKey, taxable: 0, tax: 0, value: 0 };
                            slabMap[slabKey].taxable += invTaxable;
                            slabMap[slabKey].tax += invTax;
                            slabMap[slabKey].value += invTaxable;
                        } else {
                            slabMap['18% Slab'].taxable += invTaxable;
                            slabMap['18% Slab'].tax += invTax;
                            slabMap['18% Slab'].value += invTaxable;
                        }
                    });

                    return Object.values(slabMap).filter(s => s.taxable > 0 || ['5% Slab', '12% Slab', '18% Slab', '28% Slab'].includes(s.slab));
                }

                // ── Form 27EQ Compliance
                if (id === 40) {
                    const invoices = await gstService.getInvoices().catch(() => []);
                    const rawInvoices = Array.isArray(invoices) ? invoices : (invoices?.data || []);

                    const quarters = {
                        'Q1 FY 2025-26': { category: 'Q1', quarter: 'Q1 FY 2025-26', turnover: 0, tcsCollection: 0, value: 0, status: 'Compiled' },
                        'Q2 FY 2025-26': { category: 'Q2', quarter: 'Q2 FY 2025-26', turnover: 0, tcsCollection: 0, value: 0, status: 'Compiled' },
                        'Q3 FY 2025-26': { category: 'Q3', quarter: 'Q3 FY 2025-26', turnover: 0, tcsCollection: 0, value: 0, status: 'Compiled' },
                        'Q4 FY 2025-26': { category: 'Q4', quarter: 'Q4 FY 2025-26', turnover: 0, tcsCollection: 0, value: 0, status: 'Compiled' }
                    };

                    rawInvoices.forEach(inv => {
                        const date = new Date(inv.invoice_date || inv.created_at || inv.date || Date.now());
                        if (isNaN(date.getTime())) return;
                        
                        const month = date.getMonth(); 
                        let qKey = 'Q4 FY 2025-26';
                        if (month >= 3 && month <= 5) qKey = 'Q1 FY 2025-26';
                        else if (month >= 6 && month <= 8) qKey = 'Q2 FY 2025-26';
                        else if (month >= 9 && month <= 11) qKey = 'Q3 FY 2025-26';

                        const turnover = parseFloat(inv.taxable_value || inv.amount || inv.total_invoice || inv.grand_total || 0);
                        const tcs = parseFloat(inv.tcs_amount || 0) || (turnover * 0.001); // 0.1% TCS fallback

                        quarters[qKey].turnover += turnover;
                        quarters[qKey].tcsCollection += tcs;
                        quarters[qKey].value += tcs;
                        if (quarters[qKey].tcsCollection > 0) quarters[qKey].status = 'Verified';
                    });

                    return Object.values(quarters);
                }

                // ── TCS Receivable Audit
                if (id === 41) {
                    const invoices = await gstService.getInvoices().catch(() => []);
                    const rawInvoices = Array.isArray(invoices) ? invoices : (invoices?.data || []);
                    
                    const partyMap = {};
                    rawInvoices.forEach(inv => {
                        const partyName = inv.customer_name || inv.client_name || inv.vendor_name || 'Walk-in Customer';
                        if (!partyMap[partyName]) {
                            partyMap[partyName] = { category: partyName, party: partyName, taxableVal: 0, tcsVal: 0, value: 0, status: 'Compiled' };
                        }
                        
                        const turnover = parseFloat(inv.taxable_value || inv.amount || inv.total_invoice || inv.grand_total || 0);
                        const tcs = parseFloat(inv.tcs_amount || 0) || (turnover * 0.001); // 0.1% TCS fallback
                        
                        partyMap[partyName].taxableVal += turnover;
                        partyMap[partyName].tcsVal += tcs;
                        partyMap[partyName].value += tcs;
                        if (partyMap[partyName].tcsVal > 0) partyMap[partyName].status = 'Verified';
                    });
                    
                    return Object.values(partyMap).sort((a, b) => b.tcsVal - a.tcsVal);
                }

                // ── TDS Receivable Matrix
                if (id === 42) {
                    const invoices = await gstService.getInvoices().catch(() => []);
                    const rawInvoices = Array.isArray(invoices) ? invoices : (invoices?.data || []);
                    
                    const partyMap = {};
                    rawInvoices.forEach(inv => {
                        const partyName = inv.customer_name || inv.client_name || inv.vendor_name || 'Walk-in Customer';
                        if (!partyMap[partyName]) {
                            partyMap[partyName] = { category: partyName, party: partyName, section: 'Sec 194Q', baseAmt: 0, tdsVal: 0, value: 0, status: 'Compiled' };
                        }
                        
                        const turnover = parseFloat(inv.taxable_value || inv.amount || inv.total_invoice || inv.grand_total || 0);
                        const tds = parseFloat(inv.tds_amount || 0) || (turnover * 0.01);
                        
                        partyMap[partyName].baseAmt += turnover;
                        partyMap[partyName].tdsVal += tds;
                    });
                    
                    return Object.values(partyMap).map(p => {
                        p.baseAmt = Math.max(0, p.baseAmt);
                        p.tdsVal = Math.max(0, p.tdsVal);
                        p.value = p.tdsVal;
                        if (p.tdsVal > 0) p.status = 'Pending Return';
                        return p;
                    }).sort((a, b) => b.tdsVal - a.tdsVal);
                }

                // ── TDS Payable Ledger
                if (id === 43) {
                    const purchases = await purchasesService.getPurchases().catch(() => []);
                    const rawPurchases = Array.isArray(purchases) ? purchases : (purchases?.data || []);
                    
                    const partyMap = {};
                    rawPurchases.forEach(pur => {
                        const partyName = pur.supplier_name || pur.supplier || pur.vendor_name || 'Trade Vendor';
                        if (!partyMap[partyName]) {
                            partyMap[partyName] = { category: partyName, party: partyName, section: 'Sec 194C', baseAmt: 0, tdsVal: 0, value: 0, status: 'Compiled' };
                        }
                        
                        const turnover = parseFloat(pur.taxable_value || pur.amount || pur.grand_total || pur.total_amount || 0);
                        const tds = parseFloat(pur.tds_amount || 0) || (turnover * 0.01);
                        
                        partyMap[partyName].baseAmt += turnover;
                        partyMap[partyName].tdsVal += tds;
                    });
                    
                    return Object.values(partyMap).map(p => {
                        p.baseAmt = Math.max(0, p.baseAmt);
                        p.tdsVal = Math.max(0, p.tdsVal);
                        p.value = p.tdsVal;
                        if (p.tdsVal > 0) p.status = 'Due for Deposit';
                        return p;
                    }).sort((a, b) => b.tdsVal - a.tdsVal);
                }
            return [];
        } catch (err) {
            console.error('[Report Linker] Pipeline fetch failed:', err);
            return [];
        }

        return [];
    };

    const { data: rawReportDetails, isLoading: isReportLoading } = useQuery({
        queryKey: ['reportDetails', selectedReport?.id],
        queryFn: () => fetchReportDetails(selectedReport),
        enabled: !!selectedReport
    });

    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const todayStr = new Date().toISOString().split('T')[0];

    const handleSelectReport = (report) => {
        setSelectedReport(report);
        setStartDate('');
        setEndDate('');
    };

    const getFilteredDetails = () => {
        if (!rawReportDetails) return null;

        const isSales = selectedReport?.category === 'sales';
        const now = new Date();
        const start = startDate ? new Date(startDate) : null;
        const end = endDate ? new Date(endDate) : null;
        if (start) start.setHours(0, 0, 0, 0);
        if (end) end.setHours(23, 59, 59, 999);

        if (Array.isArray(rawReportDetails)) {
            return rawReportDetails.filter(item => {
                // Robust check for standard transactional date stamps
                const dateStr = item.date || item.created_at || item.invoice_date || item.bill_date || item.createdAt || item.voucher_date || item.date_added;
                if (!dateStr) return true;
                const itemDate = new Date(dateStr);
                if (isNaN(itemDate.getTime())) return true;

                // STRICT: Exclude future dates for sales reports
                if (isSales && itemDate > now) return false;

                if (start && itemDate < start) return false;
                if (end && itemDate > end) return false;
                return true;
            });
        }

        // Special case for Liquid Cash Flow statement aggregations (ID 20)
        if (selectedReport?.id === 20 && rawReportDetails) {
            const flIn = (rawReportDetails.inflow || []).filter(item => {
                const dStr = item.date || item.created_at || item.invoice_date || item.bill_date || item.createdAt;
                if (!dStr) return true;
                const iD = new Date(dStr);
                if (isNaN(iD.getTime())) return true;
                if (isSales && iD > now) return false;
                if (start && iD < start) return false;
                if (end && iD > end) return false;
                return true;
            });
            const flOut = (rawReportDetails.outflow || []).filter(item => {
                const dStr = item.date || item.created_at || item.invoice_date || item.bill_date || item.createdAt;
                if (!dStr) return true;
                const iD = new Date(dStr);
                if (isNaN(iD.getTime())) return true;
                if (isSales && iD > now) return false;
                if (start && iD < start) return false;
                if (end && iD > end) return false;
                return true;
            });
            return { ...rawReportDetails, inflow: flIn, outflow: flOut };
        }

        return rawReportDetails;
    };

    // Transparently map downsteam queries to filtered subsets
    const reportDetails = getFilteredDetails();

    const reportCategories = [
        { id: 'all', label: 'All Reports', icon: BarChart3 },
        { id: 'sales', label: 'Sales & Revenue', icon: TrendingUp },
        { id: 'purchase', label: 'Purchases', icon: ShoppingBag },
        { id: 'inventory', label: 'Stock & Inventory', icon: Package },
        { id: 'parties', label: 'CRM & Parties', icon: Users },
        { id: 'accounting', label: 'Finance & Tax', icon: FileText }
    ];

    const allReports = [
        // Sales Reports
        { id: 1, title: 'Sales Summary', desc: 'Daily, monthly and yearly sales performance.', category: 'sales', icon: TrendingUp },
        { id: 2, title: 'Item-wise Sales', desc: 'Breakdown of sales by individual products.', category: 'sales', icon: Package },
        { id: 3, title: 'Party-wise Sales', desc: 'Total sales attributed to each customer.', category: 'sales', icon: Users },
        { id: 30, title: 'Bill-wise Profit', desc: 'Margin calculation and profitability breakdown per invoice.', category: 'sales', icon: ArrowUpRight },
        { id: 35, title: 'Discount Report', desc: 'Overall audit of bill-level discounts disbursed.', category: 'sales', icon: DollarSign },
        { id: 36, title: 'Item-wise Discount', desc: 'Audit of discounts assigned per inventory line item.', category: 'sales', icon: PieChart },
        { id: 13, title: 'Sales Forecasting', desc: 'Multi-year predictive sales projection across calendar years.', category: 'sales', icon: TrendingUp },
        { id: 14, title: 'Sales Returns Analysis', desc: 'Audit of product returns and refund ratios.', category: 'sales', icon: ArrowDownRight },

        // Purchase Reports
        { id: 24, title: 'Purchases Register', desc: 'Daily and monthly outward buying totals.', category: 'purchase', icon: ShoppingBag },
        { id: 25, title: 'Vendor-wise Procurement', desc: 'Breakdown of totals sourced per supplier.', category: 'purchase', icon: Building2 },
        { id: 33, title: 'Sales/Purchase Orders', desc: 'Tracking of physical open orders and purchase vouchers.', category: 'purchase', icon: FileText },
        { id: 37, title: 'Sales/Purchases by Category', desc: 'Breakdown of procurement by product inventory tags.', category: 'purchase', icon: PieChart },
        { id: 26, title: 'Procurement Payout Registry', desc: 'Audit of disbursed procurement transactions.', category: 'purchase', icon: CreditCard },
        { id: 27, title: 'Pending Vendor Dues', desc: 'Statement of unbalanced purchase credit accounts.', category: 'purchase', icon: Calendar },

        // Inventory Reports
        { id: 4, title: 'Stock Summary', desc: 'Current stock levels and valuation.', category: 'inventory', icon: Package },
        { id: 5, title: 'Low Stock Report', desc: 'List of items below threshold levels.', category: 'inventory', icon: ArrowDownRight },
        { id: 38, title: 'Stock by Item Category', desc: 'Valuation and rotation compiled per product vertical.', category: 'inventory', icon: PieChart },
        { id: 6, title: 'Stock Movement', desc: 'History of stock induction and depletion.', category: 'inventory', icon: PieChart },
        { id: 15, title: 'Warehouse Capacity', desc: 'Space utilization mapping across warehouses.', category: 'inventory', icon: Building2 },
        { id: 16, title: 'Dead Stock Register', desc: 'Track items with zero rotation over 90 days.', category: 'inventory', icon: X },

        // Party Reports
        { id: 7, title: 'Customer Statements', desc: 'Detailed transaction history for customers.', category: 'parties', icon: Users },
        { id: 8, title: 'Supplier Statements', desc: 'Detailed transaction history for suppliers.', category: 'parties', icon: Building2 },
        { id: 9, title: 'Aging Report', desc: 'Outstanding receivables by overdue days.', category: 'parties', icon: Calendar },
        { id: 17, title: 'Top Supplier Scorecard', desc: 'Reliability rating and lead time analysis.', category: 'parties', icon: BarChart3 },
        { id: 18, title: 'Party Ledgers (All)', desc: 'Consolidated account ledger for all traders.', category: 'parties', icon: FileText },

        // Financial Reports
        { id: 28, title: 'Daily Book', desc: 'Chronological summary of all inward and outward cash flow.', category: 'accounting', icon: Calendar },
        { id: 29, title: 'All Transactions', desc: 'Detailed audit listing for every financial system event.', category: 'accounting', icon: RefreshCw },
        { id: 32, title: 'Trial Balance Report', desc: 'Double-entry compliance layout mapping debit and credit balances.', category: 'accounting', icon: FileText },
        { id: 10, title: 'Profit & Loss', desc: 'Net income vs expenses analysis.', category: 'accounting', icon: PieChart },
        { id: 11, title: 'Balance Sheet', desc: 'Business assets and liabilities snapshot.', category: 'accounting', icon: Briefcase },
        { id: 34, title: 'Sales Summary by HSN', desc: 'HSN/SAC tax group breakdowns for compliance archiving.', category: 'accounting', icon: ShieldCheck },
        { id: 39, title: 'GST Rate Report', desc: 'Detailed tax breakdowns mapped per individual GST slabs.', category: 'accounting', icon: ShieldCheck },
        { id: 40, title: 'Form No 27EQ Report', desc: 'Quarterly statement for TCS collection compliance.', category: 'accounting', icon: Award },
        { id: 41, title: 'TCS Receivable Audit', desc: 'Dynamic log of tax collected at source from sales.', category: 'accounting', icon: Building2 },
        { id: 42, title: 'TDS Receivable Matrix', desc: 'Statement of tax withheld by clients on invoice payouts.', category: 'accounting', icon: ArrowDownRight },
        { id: 43, title: 'TDS Payable Ledger', desc: 'Statement of tax deducted on supplier procurement dues.', category: 'accounting', icon: ArrowUpRight },
        { id: 12, title: 'GSTR-1 Report (Sales)', desc: 'Outward supplies dynamic tax summaries.', category: 'accounting', icon: ShieldCheck },
        { id: 21, title: 'GSTR-2 Report (Purchase)', desc: 'Inward supplies and purchase ITC reconciliation.', category: 'accounting', icon: RefreshCw },
        { id: 22, title: 'GSTR-3B Report (Liability)', desc: 'Monthly tax summary computation & cash dues.', category: 'accounting', icon: FileText },
        { id: 23, title: 'GSTR-9 Report (Annual)', desc: 'Consolidated yearly settlement performance return.', category: 'accounting', icon: Award },
        { id: 19, title: 'Expense Category Audit', desc: 'Category-wise breakdown of overhead costs.', category: 'accounting', icon: DollarSign },
        { id: 20, title: 'Cash Flow Statement', desc: 'Tracking inward & outward liquidity flow.', category: 'accounting', icon: TrendingUp }
    ];

    const handleExportReport = async (targetReport = selectedReport, targetData = null) => {
        const report = targetReport || selectedReport;
        if (!report) return;
        const reportTitle = report.title || 'Business_Report';

        let dataToExport = targetData;
        if (!dataToExport && report.id === selectedReport?.id && reportDetails) {
            dataToExport = reportDetails;
        }

        if (!dataToExport) {
            setExportToast(`Preparing ${reportTitle}...`);
            try {
                dataToExport = await fetchReportDetails(report);
            } catch (err) {
                console.error('[Export] Pipeline fetch error:', err);
                dataToExport = [];
            }
        }

        const items = Array.isArray(dataToExport) 
            ? dataToExport 
            : (dataToExport?.inflow ? [...(dataToExport.inflow || []), ...(dataToExport.outflow || [])] : (dataToExport ? [dataToExport] : []));

        let csvContent = '';
        if (items && items.length > 0) {
            const formatDateVal = (raw) => {
                if (!raw) return '—';
                try {
                    const d = new Date(raw);
                    if (isNaN(d.getTime())) return String(raw);
                    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
                } catch {
                    return String(raw);
                }
            };

            const first = items[0];
            const isCustomerList = first && (first.customer_code !== undefined || (first.email !== undefined && first.total_spent !== undefined));
            const isStatementTx = first && first.ref_no !== undefined && (first.type !== undefined || first.total !== undefined);

            if (isCustomerList) {
                const headers = [
                    'S.No',
                    'Customer Code',
                    'Customer Name',
                    'Company / Business',
                    'Phone Number',
                    'Email Address',
                    'GSTIN',
                    'Tax Type',
                    'City',
                    'Outstanding Balance (₹)',
                    'Total Spent (₹)',
                    'Credit Limit (₹)',
                    'Loyalty Points',
                    'Status',
                    'Registered Date'
                ];
                const rows = [headers.join(',')];
                items.forEach((c, idx) => {
                    const row = [
                        idx + 1, // Sequential S.No: 1, 2, 3...
                        `"${(c.customer_code || `CUST-${c.id || idx + 1}`).replace(/"/g, '""')}"`,
                        `"${(c.name || c.customer_name || '—').replace(/"/g, '""')}"`,
                        `"${(c.company || c.company_name || c.business_name || '—').replace(/"/g, '""')}"`,
                        `"${(c.phone || c.phone_number || '—').replace(/"/g, '""')}"`,
                        `"${(c.email || '—').replace(/"/g, '""')}"`,
                        `"${(c.gstin || '—').replace(/"/g, '""')}"`,
                        `"${(c.tax_type || 'Unregistered').replace(/"/g, '""')}"`,
                        `"${(c.city || '—').replace(/"/g, '""')}"`,
                        parseFloat(c.outstanding_balance || 0).toFixed(2),
                        parseFloat(c.total_spent || 0).toFixed(2),
                        parseFloat(c.credit_limit || 0).toFixed(2),
                        parseInt(c.loyalty_points || 0, 10),
                        `"${(c.status || 'Active').replace(/"/g, '""')}"`,
                        `"${formatDateVal(c.created_at)}"`
                    ];
                    rows.push(row.join(','));
                });
                csvContent = rows.join('\n');
            } else if (isStatementTx) {
                const headers = [
                    'S.No',
                    'Date',
                    'Party / Customer',
                    'Invoice / Ref No',
                    'Transaction Type',
                    'Billed Amount (₹)',
                    'Paid Amount (₹)',
                    'Balance Due (₹)',
                    'Status'
                ];
                const rows = [headers.join(',')];
                items.forEach((t, idx) => {
                    const bal = parseFloat(t.balance !== undefined ? t.balance : (t.outstanding_balance || 0));
                    const row = [
                        idx + 1, // Sequential S.No: 1, 2, 3...
                        `"${formatDateVal(t.date || t.created_at)}"`,
                        `"${(t.customer || t.supplier || t.name || '—').replace(/"/g, '""')}"`,
                        `"${(t.ref_no || t.invoice_number || '—').replace(/"/g, '""')}"`,
                        `"${(t.type || 'Invoice').replace(/"/g, '""')}"`,
                        parseFloat(t.total || t.grand_total || 0).toFixed(2),
                        parseFloat(t.paid || t.paid_amount || 0).toFixed(2),
                        bal.toFixed(2),
                        `"${(t.status || (bal <= 0 ? 'Settled' : 'Due')).replace(/"/g, '""')}"`
                    ];
                    rows.push(row.join(','));
                });
                csvContent = rows.join('\n');
            } else {
                // Universal Clean Formatter
                const excludedKeys = new Set([
                    'id', 'user_id', 'tenant_id', 'updated_at', 'deleted_at', '__v',
                    'password', 'token', 'created_by', 'updated_by'
                ]);

                const rawKeys = Object.keys(items[0]).filter(k => 
                    !excludedKeys.has(k) && (typeof items[0][k] !== 'object' || items[0][k] === null)
                );

                const cleanHeaderName = (key) => {
                    return key
                        .replace(/_/g, ' ')
                        .replace(/\b\w/g, l => l.toUpperCase())
                        .replace(/Gst/g, 'GST')
                        .replace(/Hsn/g, 'HSN')
                        .replace(/Id\b/g, 'ID')
                        .replace(/Ref No/g, 'Ref #')
                        .replace(/Amt/g, 'Amount');
                };

                const headers = ['S.No', ...rawKeys.map(cleanHeaderName)];
                const rows = [headers.map(h => `"${h.replace(/"/g, '""')}"`).join(',')];

                items.forEach((item, idx) => {
                    const vals = [idx + 1]; // Sequential S.No: 1, 2, 3...
                    rawKeys.forEach(k => {
                        let v = item[k];
                        if (v === undefined || v === null) {
                            vals.push('""');
                        } else if (k.toLowerCase().includes('date') || k === 'created_at') {
                            vals.push(`"${formatDateVal(v)}"`);
                        } else if (typeof v === 'number') {
                            vals.push(v);
                        } else {
                            vals.push(`"${String(v).replace(/"/g, '""')}"`);
                        }
                    });
                    rows.push(vals.join(','));
                });
                csvContent = rows.join('\n');
            }
        } else {
            csvContent = `Report,${reportTitle}\nStatus,No records found\nGenerated,${new Date().toLocaleDateString('en-IN')}`;
        }

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const fileName = `${reportTitle.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`;
        link.setAttribute('href', url);
        link.setAttribute('download', fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        setExportToast(`Downloaded ${fileName}`);
        setTimeout(() => setExportToast(''), 4000);
    };

    const filteredReports = activeCategory === 'all'
        ? allReports
        : allReports.filter(r => r.category === activeCategory);

    const renderReportCard = (report) => (
        <div
            key={report.id}
            onClick={() => handleSelectReport(report)}
            style={{
                background: 'white', padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0',
                transition: 'all 0.3s', cursor: 'pointer', position: 'relative', overflow: 'hidden'
            }}
            onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = '#BE185D';
                e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.02)';
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = '#E2E8F0';
                e.currentTarget.style.boxShadow = 'none';
            }}
        >
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#FCE7F3', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#BE185D', marginBottom: '1rem' }}>
                <report.icon size={20} />
            </div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: '850', color: '#0F172A', marginBottom: '0.4rem', margin: 0 }}>{report.title}</h3>
            <p style={{ fontSize: '0.8rem', color: '#64748B', lineHeight: '1.4', marginBottom: '1rem', margin: 0 }}>{report.desc}</p>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #F1F5F9', paddingTop: '0.85rem' }}>
                <button style={{ color: '#BE185D', background: 'transparent', border: 'none', fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', padding: 0 }}>
                    VIEW REPORT <ChevronRight size={14} />
                </button>
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        handleExportReport(report);
                    }}
                    title="Export CSV"
                    style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#F8FAFC', border: '1px solid #E2E8F0', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s' }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = '#FCE7F3'; e.currentTarget.style.color = '#BE185D'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = '#F8FAFC'; e.currentTarget.style.color = '#94A3B8'; }}
                >
                    <Download size={14} />
                </button>
            </div>
        </div>
    );


    return (
        <div style={{ padding: '1.25rem 2rem', background: '#F8FAFC', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
                        <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)' }}>
                            <BarChart3 size={18} />
                        </div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', letterSpacing: '-0.02em', margin: 0 }}>Business Reports</h1>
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
                    <p style={{ color: '#64748B', fontSize: '0.85rem', fontWeight: '500', margin: 0 }}>
                        {activeBranchId
                            ? `Comprehensive analytical insights scoped strictly to ${activeBranchName}.`
                            : 'Comprehensive analytical insights into every aspect of your enterprise operations.'
                        }
                    </p>
                </div>
            </div>

            {/* Summary Cards */}
            {(() => {
                const formatSafeStatValue = (val) => {
                    if (val === null || val === undefined || isNaN(val)) return formatCurrency(0);
                    const num = parseFloat(val);
                    if (!isFinite(num)) return formatCurrency(0);
                    // Prevent astronomical or corrupted overflow numbers (> 100 Lakh Crore)
                    if (Math.abs(num) > 100000000000000) {
                        return formatCurrency(0);
                    }
                    return formatCurrency(num);
                };

                return (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                        {[
                            { label: 'Total Sales Revenue', value: formatSafeStatValue(summary?.total_sales), icon: TrendingUp, color: '#EC4899', bg: '#FDF2F8' },
                            { label: 'Total Purchasing Cost', value: formatSafeStatValue(summary?.total_purchases), icon: Package, color: '#3B82F6', bg: '#EFF6FF' },
                            { label: 'Total Operating Expenses', value: formatSafeStatValue(summary?.total_expenses), icon: FileText, color: '#EF4444', bg: '#FEF2F2' }
                        ].map((stat, idx) => (
                            <div key={idx} className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'white', padding: '1rem 1.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)', cursor: 'default', minWidth: 0, overflow: 'hidden' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: 0, overflow: 'hidden', flex: 1, marginRight: '0.75rem' }}>
                                    <p style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.03em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{stat.label}</p>
                                    <h3 title={String(stat.value)} style={{ fontSize: '1.35rem', fontWeight: '900', color: '#0F172A', letterSpacing: '-0.02em', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{stat.value}</h3>
                                </div>
                                <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color, flexShrink: 0 }}>
                                    <stat.icon size={20} />
                                </div>
                            </div>
                        ))}
                    </div>
                );
            })()}

            {/* Category Switcher */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', background: 'white', padding: '0.4rem', borderRadius: '12px', border: '1px solid #E2E8F0', width: 'fit-content' }}>
                {reportCategories.map(cat => (
                    <button
                        key={cat.id}
                        onClick={() => setActiveCategory(cat.id)}
                        style={{
                            padding: '0.6rem 1.25rem', borderRadius: '10px',
                            background: activeCategory === cat.id ? 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)' : 'transparent',
                            color: activeCategory === cat.id ? 'white' : '#64748B',
                            border: 'none', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: '0.5rem',
                            transition: 'all 0.2s ease'
                        }}
                    >
                        <cat.icon size={16} />
                        {cat.label}
                    </button>
                ))}
            </div>

            {/* Central Auto-Scrolling Frame */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: '0.5rem' }} className="custom-scrollbar">
                {activeCategory === 'all' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem', paddingBottom: '2rem' }}>
                        {reportCategories.filter(c => c.id !== 'all').map(cat => {
                            const catReports = allReports.filter(r => r.category === cat.id);
                            if (catReports.length === 0) return null;
                            return (
                                <div key={cat.id}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                                        <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: '#FCE7F3', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#BE185D' }}>
                                            <cat.icon size={14} />
                                        </div>
                                        <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', margin: 0 }}>
                                            {cat.label}
                                        </h2>
                                        <div style={{ flex: 1, height: '1px', background: '#E2E8F0', marginLeft: '0.5rem' }}></div>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
                                        {catReports.map(report => renderReportCard(report))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', paddingBottom: '2rem' }}>
                        {filteredReports.map(report => renderReportCard(report))}
                    </div>
                )}
            </div>

            {/* Dynamic Report Details Modal */}
            {selectedReport && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
                    <div style={{ background: 'white', width: viewMode === 'both' ? '1120px' : '780px', maxWidth: '96vw', maxHeight: '90vh', borderRadius: '16px', padding: '1.25rem 1.75rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', display: 'flex', flexDirection: 'column', boxSizing: 'border-box', overflow: 'hidden', transition: 'all 0.3s ease' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <div>
                                <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', marginBottom: '0.15rem', margin: 0 }}>{selectedReport.title}</h2>
                                <p style={{ color: '#64748B', fontSize: '0.8rem', fontWeight: '500', margin: 0 }}>{selectedReport.desc}</p>
                            </div>
                            <button onClick={() => handleSelectReport(null)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}>
                                <X size={20} />
                            </button>
                        </div>

                        {/* Advanced Date Range & View Control Ribbon */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1rem', flexShrink: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', background: '#F8FAFC', padding: '0.6rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.7rem', fontWeight: '850', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                    <Calendar size={13} color="#EC4899" /> Bounding Range:
                                </div>
                                <div style={{ display: 'flex', gap: '0.5rem', flex: 1 }}>
                                    <div style={{ display: 'flex', flex: 1, position: 'relative' }}>
                                        <input
                                            type="date"
                                            value={startDate}
                                            max={selectedReport?.id === 13 ? '2035-12-31' : (endDate && endDate < todayStr ? endDate : todayStr)}
                                            onChange={(e) => {
                                                const v = e.target.value;
                                                const maxLimit = selectedReport?.id === 13 ? '2035-12-31' : todayStr;
                                                setStartDate(v > maxLimit ? maxLimit : v);
                                            }}
                                            style={{ width: '100%', padding: '0.4rem 0.6rem', border: '1px solid #CBD5E1', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700', color: '#0F172A', outline: 'none', background: 'white' }}
                                        />
                                    </div>
                                    <span style={{ fontSize: '0.65rem', color: '#94A3B8', alignSelf: 'center', fontWeight: '850' }}>TO</span>
                                    <div style={{ display: 'flex', flex: 1, position: 'relative' }}>
                                        <input
                                            type="date"
                                            value={endDate}
                                            max={selectedReport?.id === 13 ? '2035-12-31' : todayStr}
                                            min={startDate || undefined}
                                            onChange={(e) => {
                                                const v = e.target.value;
                                                const maxLimit = selectedReport?.id === 13 ? '2035-12-31' : todayStr;
                                                setEndDate(v > maxLimit ? maxLimit : v);
                                            }}
                                            style={{ width: '100%', padding: '0.4rem 0.6rem', border: '1px solid #CBD5E1', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700', color: '#0F172A', outline: 'none', background: 'white' }}
                                        />
                                    </div>
                                </div>
                                {(startDate || endDate) && (
                                    <button
                                        onClick={() => { setStartDate(''); setEndDate(''); }}
                                        style={{ padding: '0.4rem 0.75rem', background: 'white', color: '#EF4444', border: '1px solid #FEE2E2', borderRadius: '6px', fontWeight: '900', fontSize: '0.68rem', cursor: 'pointer', textTransform: 'uppercase' }}
                                    >
                                        RESET
                                    </button>
                                )}
                            </div>

                            {/* Integrated View Controls: Tabular View vs Interactive Graphs */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F1F5F9', padding: '0.35rem 0.6rem', borderRadius: '10px', flexWrap: 'wrap', gap: '0.4rem', boxSizing: 'border-box' }}>
                                <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#475569', paddingLeft: '0.25rem', textTransform: 'uppercase', letterSpacing: '0.02em', whiteSpace: 'nowrap' }}>
                                    Visualization View:
                                </span>
                                <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', alignItems: 'center' }}>
                                    {[
                                        { mode: 'table', label: '📋 Tabular View' },
                                        { mode: 'graph', label: '📊 Integrated Graph' },
                                        { mode: 'both', label: '📑 Dual Split View' }
                                    ].map(btn => (
                                        <button
                                            key={btn.mode}
                                            onClick={() => setViewMode(btn.mode)}
                                            style={{
                                                padding: '0.35rem 0.65rem', borderRadius: '8px', border: 'none',
                                                background: viewMode === btn.mode ? 'white' : 'transparent',
                                                color: viewMode === btn.mode ? '#BE185D' : '#64748B',
                                                fontWeight: '800', fontSize: '0.72rem', cursor: 'pointer',
                                                whiteSpace: 'nowrap',
                                                boxShadow: viewMode === btn.mode ? '0 2px 4px rgba(0,0,0,0.06)' : 'none',
                                                transition: 'all 0.2s ease'
                                            }}
                                        >
                                            {btn.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Shared Responsive Dual Split View & Single View Layout Container */}
                        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', marginBottom: '1.25rem', display: viewMode === 'both' ? 'grid' : 'block', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '1.25rem', alignItems: 'stretch' }}>
                            {/* Left Column: Visual Graph (Visible in 'graph' or 'both' mode) */}
                            <div style={{ height: '100%', minHeight: 0, overflowY: 'auto', display: (viewMode === 'graph' || viewMode === 'both') ? 'block' : 'none', paddingRight: '0.25rem' }}>
                                <UniversalReportChart
                                    reportData={
                                        selectedReport.id === 20
                                            ? [
                                                { label: 'Cash Inflow', total_sales: (reportDetails?.inflow || []).reduce((acc, i) => acc + (parseFloat(i.amount) || 0), 0) },
                                                { label: 'Cash Outflow', total_sales: (reportDetails?.outflow || []).reduce((acc, o) => acc + (parseFloat(o.amount) || 0), 0) }
                                            ]
                                            : selectedReport.id === 30
                                                ? (Array.isArray(reportDetails) ? reportDetails.map(r => ({ ...r, amount: parseFloat(r.profit || 0), total_sales: parseFloat(r.profit || 0) })) : [])
                                                : selectedReport.id === 35
                                                ? (Array.isArray(reportDetails) ? reportDetails.map(r => ({ ...r, amount: parseFloat(r.disc || 0), total_sales: parseFloat(r.disc || 0) })) : [])
                                                : ((selectedReport.id === 22 || selectedReport.id === 23) ? (reportDetails?.chartData || []) : reportDetails)
                                    }
                                    fullReportData={
                                        selectedReport.id === 20
                                            ? [
                                                { label: 'Cash Inflow', total_sales: (rawReportDetails?.inflow || []).reduce((acc, i) => acc + (parseFloat(i.amount) || 0), 0) },
                                                { label: 'Cash Outflow', total_sales: (rawReportDetails?.outflow || []).reduce((acc, o) => acc + (parseFloat(o.amount) || 0), 0) }
                                            ]
                                            : selectedReport.id === 30
                                                ? (Array.isArray(rawReportDetails) ? rawReportDetails.map(r => ({ ...r, amount: parseFloat(r.profit || 0), total_sales: parseFloat(r.profit || 0) })) : [])
                                                : selectedReport.id === 35
                                                ? (Array.isArray(rawReportDetails) ? rawReportDetails.map(r => ({ ...r, amount: parseFloat(r.disc || 0), total_sales: parseFloat(r.disc || 0) })) : [])
                                                : ((selectedReport.id === 22 || selectedReport.id === 23) ? (rawReportDetails?.chartData || []) : rawReportDetails)
                                    }
                                    startDate={startDate}
                                    endDate={endDate}
                                    selectedReport={selectedReport}
                                    isSales={selectedReport.category === 'sales'}
                                    defaultChartType={((['inventory', 'parties'].includes(selectedReport.category) && selectedReport.id !== 6) || [4, 5, 10, 11, 15, 16, 32, 38].includes(selectedReport.id)) ? 'pie' : 'bar'}
                                    title={selectedReport.id === 13 ? 'Sales Forecasting Multi-Year Trend' : (selectedReport.id === 11 ? 'Business Asset Breakdown' : (selectedReport.id === 10 ? 'Profit & Loss Metrics' : (selectedReport.id === 15 ? 'Warehouse Capacity Utilization' : (selectedReport.id === 17 ? 'Top Suppliers by Total Orders' : (selectedReport.id === 18 ? 'Party Ledger Balances' : (selectedReport.id === 32 ? 'Trial Balance Summary' : (selectedReport.id === 12 ? 'GSTR-1 Outward Tax Liability' : (selectedReport.id === 19 ? 'Expense Category Audit' : (selectedReport.id === 20 ? 'Cash Flow Statement' : (selectedReport.id === 21 ? 'GSTR-2 Inward ITC Reconciliation' : (selectedReport.id === 22 ? 'GSTR-3B Tax Liability & Offset' : (selectedReport.id === 23 ? 'GSTR-9 Annual Return Summary' : (selectedReport.id === 34 ? 'HSN/SAC Value Distribution' : (selectedReport.id === 39 ? 'GST Taxable Distribution' : (selectedReport.id === 40 ? 'Form 27EQ TCS Collection' : (selectedReport.id === 41 ? 'TCS Receivable Audit' : (selectedReport.id === 42 ? 'TDS Receivable Matrix' : (selectedReport.id === 43 ? 'TDS Payable Ledger' : (selectedReport.category === 'parties' ? `${selectedReport.title} Outstanding Balance Distribution` : (selectedReport.category === 'inventory' ? `${selectedReport.title} Accordance & Stock Metrics` : `${selectedReport.title} Performance Trends`))))))))))))))))))))}
                                    subtitle={selectedReport.id === 13 ? 'Multi-year calendar year sales projections and CAGR trajectory modeling' : (selectedReport.id === 11 ? 'Distribution of business assets across categories' : (selectedReport.id === 10 ? 'Revenue distribution across COGS, overheads, and net profit' : (selectedReport.id === 15 ? 'Storage distribution and capacity metrics across all warehouse locations' : (selectedReport.id === 17 ? 'Overview of supplier performance, fulfillment, and reliability' : (selectedReport.id === 18 ? 'Overview of pending balances across registered parties' : (selectedReport.id === 32 ? 'Debit and Credit distribution across ledger heads' : (selectedReport.id === 12 ? 'Monthly distribution of outward sales tax liabilities' : (selectedReport.id === 19 ? 'Monthly distribution of business expenditures and overheads' : (selectedReport.id === 20 ? 'Monthly distribution of cash inflows, outflows, and net equilibrium' : (selectedReport.id === 21 ? 'Vendor-wise distribution of claimable Input Tax Credit (ITC)' : (selectedReport.id === 22 ? 'Monthly tax liability and input credit offsets' : (selectedReport.id === 23 ? 'Annual consolidated turnover and tax settlements' : (selectedReport.id === 27 ? 'Monthly audit of pending vendor dues and liabilities' : (selectedReport.id === 28 ? 'Monthly audit of cash inflows and outflows' : (selectedReport.id === 29 ? 'Monthly breakdown of all recorded transactions' : (selectedReport.id === 34 ? 'Distribution of taxable amounts across HSN/SAC codes' : (selectedReport.id === 39 ? 'Distribution of taxable base amounts across GST slabs' : (selectedReport.id === 40 ? 'Quarterly distribution of TCS volume and base turnover' : (selectedReport.id === 41 ? 'Counter-party distribution of TCS receivables from sales' : (selectedReport.id === 42 ? 'Client-wise distribution of TDS receivables' : (selectedReport.id === 43 ? 'Supplier-wise distribution of TDS payables' : (selectedReport.category === 'purchase' ? 'Monthly audit of procurement and payout metrics' : (selectedReport.category === 'parties' ? 'Overview of pending balances across registered parties' : (selectedReport.category === 'inventory' ? 'Stock valuation distribution & warehouse placement' : 'Monthly sales trends and turnover metrics'))))))))))))))))))))))))}
                                />
                            </div>

                            {/* Right Column: Tabular View Table (Visible in 'table' or 'both' mode) */}
                            <div style={{ height: '100%', maxHeight: viewMode === 'table' ? '62vh' : undefined, minHeight: 0, overflowY: 'auto', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', display: (viewMode === 'table' || viewMode === 'both') ? 'block' : 'none' }}>
                                {isReportLoading ? (
                                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '160px', color: '#BE185D', fontWeight: '700' }}>
                                        Loading dynamic report data...
                                    </div>
                                ) : (
                                    <div style={{ border: 'none', borderRadius: 0 }}>
                                    {selectedReport.id === 1 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Order Number</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Customer</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Date</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Grand Total</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.order_number}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#475569', fontSize: '0.85rem' }}>{row.customer}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', fontSize: '0.85rem' }}>{row.date}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#BE185D', textAlign: 'right', fontSize: '0.85rem' }}>{formatCurrency(row.grand_total)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={4} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No sales records found in database.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {selectedReport.id === 2 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Product Name</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Quantity Sold</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Total Sales</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.name}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#475569', fontSize: '0.85rem' }}>{row.total_quantity} pcs</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#BE185D', textAlign: 'right', fontSize: '0.85rem' }}>{formatCurrency(row.total_sales)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={3} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No item sales found in database.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {selectedReport.id === 3 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Customer Name</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Total Outstanding / Spent</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.name}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#BE185D', textAlign: 'right', fontSize: '0.85rem' }}>{formatCurrency(row.total_sales)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={2} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No customer sales found in database.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {selectedReport.id === 10 && (
                                        <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.6rem 1rem', background: '#F8FAFC', borderRadius: '8px' }}>
                                                <span style={{ fontWeight: '600', color: '#475569', fontSize: '0.85rem' }}>Gross Revenue</span>
                                                <span style={{ fontWeight: '800', color: '#0F172A', fontSize: '0.85rem' }}>{formatCurrency(reportDetails?.gross_revenue)}</span>
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.6rem 1rem', background: '#F8FAFC', borderRadius: '8px' }}>
                                                <span style={{ fontWeight: '600', color: '#475569', fontSize: '0.85rem' }}>Cost of Goods (COGS)</span>
                                                <span style={{ fontWeight: '800', color: '#991B1B', fontSize: '0.85rem' }}>{formatCurrency(reportDetails?.cost_of_goods)}</span>
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.6rem 1rem', background: '#F8FAFC', borderRadius: '8px' }}>
                                                <span style={{ fontWeight: '600', color: '#475569', fontSize: '0.85rem' }}>Overhead Expenses</span>
                                                <span style={{ fontWeight: '800', color: '#991B1B', fontSize: '0.85rem' }}>{formatCurrency(reportDetails?.overheads)}</span>
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.6rem 1rem', background: '#EFF6FF', borderRadius: '8px', border: '1px solid #DBEAFE' }}>
                                                <span style={{ fontWeight: '800', color: '#1E3A8A', fontSize: '0.85rem' }}>Net Operating Profit</span>
                                                <span style={{ fontWeight: '900', color: '#1E3A8A', fontSize: '0.85rem' }}>{formatCurrency(reportDetails?.net_profit)}</span>
                                            </div>
                                        </div>
                                    )}

                                    {selectedReport.id === 11 && (
                                        <div style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                            {/* Assets Section */}
                                            <div style={{ background: '#F8FAFC', borderRadius: '10px', padding: '0.75rem 1rem', border: '1px solid #E2E8F0' }}>
                                                <div style={{ fontSize: '0.72rem', fontWeight: '800', color: '#1E293B', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Assets Breakdown</div>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                                                        <span style={{ fontWeight: '600', color: '#475569' }}>Bank Balances</span>
                                                        <span style={{ fontWeight: '800', color: '#2563EB' }}>{formatCurrency(reportDetails?.assets?.bank || 0)}</span>
                                                    </div>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                                                        <span style={{ fontWeight: '600', color: '#475569' }}>Accounts Receivable (Unpaid Invoices)</span>
                                                        <span style={{ fontWeight: '800', color: '#0D9488' }}>{formatCurrency(reportDetails?.assets?.receivables || 0)}</span>
                                                    </div>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                                                        <span style={{ fontWeight: '600', color: '#475569' }}>Cash in Hand</span>
                                                        <span style={{ fontWeight: '800', color: '#16A34A' }}>{formatCurrency(reportDetails?.assets?.cash || 0)}</span>
                                                    </div>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                                                        <span style={{ fontWeight: '600', color: '#475569' }}>Inventory Stock Valuation</span>
                                                        <span style={{ fontWeight: '800', color: '#7C3AED' }}>{formatCurrency(reportDetails?.assets?.inventory || 0)}</span>
                                                    </div>
                                                    {parseFloat(reportDetails?.assets?.fixed_assets || 0) > 0 && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                                                            <span style={{ fontWeight: '600', color: '#475569' }}>Fixed Assets</span>
                                                            <span style={{ fontWeight: '800', color: '#D97706' }}>{formatCurrency(reportDetails?.assets?.fixed_assets || 0)}</span>
                                                        </div>
                                                    )}
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', borderTop: '1px dashed #CBD5E1', paddingTop: '0.45rem', marginTop: '0.15rem' }}>
                                                        <span style={{ fontWeight: '800', color: '#0F172A' }}>Total Business Assets</span>
                                                        <span style={{ fontWeight: '900', color: '#0F172A' }}>{formatCurrency(reportDetails?.assets ? Object.values(reportDetails.assets).reduce((a, b) => a + (parseFloat(b) || 0), 0) : 0)}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Liabilities & Equity Section */}
                                            <div style={{ background: '#F8FAFC', borderRadius: '10px', padding: '0.75rem 1rem', border: '1px solid #E2E8F0' }}>
                                                <div style={{ fontSize: '0.72rem', fontWeight: '800', color: '#1E293B', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Liabilities & Equity</div>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                                                        <span style={{ fontWeight: '600', color: '#475569' }}>Accounts Payable (Suppliers)</span>
                                                        <span style={{ fontWeight: '800', color: '#DC2626' }}>{formatCurrency(reportDetails?.liabilities?.payables || 0)}</span>
                                                    </div>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                                                        <span style={{ fontWeight: '600', color: '#475569' }}>GST Tax Liability</span>
                                                        <span style={{ fontWeight: '800', color: '#DC2626' }}>{formatCurrency(reportDetails?.liabilities?.gst_payable || 0)}</span>
                                                    </div>
                                                    {parseFloat(reportDetails?.liabilities?.loans || 0) > 0 && (
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                                                            <span style={{ fontWeight: '600', color: '#475569' }}>Loans & Borrowings</span>
                                                            <span style={{ fontWeight: '800', color: '#DC2626' }}>{formatCurrency(reportDetails?.liabilities?.loans || 0)}</span>
                                                        </div>
                                                    )}
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', borderTop: '1px dashed #CBD5E1', paddingTop: '0.45rem', marginTop: '0.15rem' }}>
                                                        <span style={{ fontWeight: '800', color: '#991B1B' }}>Total Liabilities</span>
                                                        <span style={{ fontWeight: '900', color: '#991B1B' }}>{formatCurrency(reportDetails?.liabilities ? Object.values(reportDetails.liabilities).reduce((a, b) => a + (parseFloat(b) || 0), 0) - (parseFloat(reportDetails?.liabilities?.equity || reportDetails?.equity || 0)) : 0)}</span>
                                                    </div>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', background: '#EFF6FF', borderRadius: '6px', padding: '0.4rem 0.6rem', border: '1px solid #DBEAFE', marginTop: '0.2rem' }}>
                                                        <span style={{ fontWeight: '800', color: '#1E3A8A' }}>{"Owner's Net Equity"}</span>
                                                        <span style={{ fontWeight: '900', color: '#1E3A8A' }}>{formatCurrency(reportDetails?.equity || reportDetails?.liabilities?.equity || 0)}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Stock / Inventory Module */}
                                    {[4, 5, 16].includes(selectedReport.id) && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Item Name</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>SKU / ID</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Qty On Hand</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.product_name || row.name || 'Unnamed Stock'}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', fontSize: '0.85rem' }}>{row.sku || `SKU-${1000 + idx}`}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: (row.quantity <= (row.min_stock || 10)) ? '#EF4444' : '#16A34A', textAlign: 'right', fontSize: '0.85rem' }}>{row.quantity || 0} units</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={3} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No inventory logs found in database.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {selectedReport.id === 6 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Date</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Item Name</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Movement Type</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Qty</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', fontSize: '0.85rem' }}>
                                                            {new Date(row.created_at || row.date).toLocaleDateString()}
                                                        </td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.product_name || row.name || 'Unnamed Stock'}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                                                            <span style={{ padding: '4px 8px', borderRadius: '4px', background: row.type === 'in' ? '#ECFDF5' : '#FEF2F2', color: row.type === 'in' ? '#047857' : '#B91C1C' }}>
                                                                {row.type === 'in' ? 'Induction' : 'Depletion'}
                                                            </span>
                                                        </td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: row.type === 'in' ? '#16A34A' : '#EF4444', textAlign: 'right', fontSize: '0.85rem' }}>
                                                            {row.type === 'in' ? '+' : '-'}{row.quantity || 0} units
                                                        </td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={4} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No stock movement records found.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Warehouse Module */}
                                    {selectedReport.id === 15 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Warehouse</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Location</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Capacity Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? (
                                                    (() => {
                                                        const totalStock = reportDetails.reduce((sum, w) => sum + (parseFloat(w.total_quantity || 0)), 0);
                                                        return reportDetails.map((row, idx) => {
                                                            const qty = parseFloat(row.total_quantity || 0);
                                                            const pct = totalStock > 0 ? ((qty / totalStock) * 100).toFixed(1) : 0;
                                                            return (
                                                                <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                                    <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.name}</td>
                                                                    <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', fontSize: '0.85rem' }}>{row.location || 'Main Site'}</td>
                                                                    <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#3B82F6', textAlign: 'right', fontSize: '0.85rem' }}>
                                                                        {pct}% Utilized ({qty} units)
                                                                    </td>
                                                                </tr>
                                                            );
                                                        });
                                                    })()
                                                ) : (
                                                    <tr>
                                                        <td colSpan={3} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No active warehouses tracked.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* CRM Customer Statements (ID 7) - Detailed Customer Transaction History & Balances */}
                                    {selectedReport.id === 7 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Date</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Customer</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Invoice / Ref No</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Type</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Billed Amount</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Paid</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Balance Due</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', color: '#64748B', fontSize: '0.8rem', fontWeight: '600' }}>
                                                            {row.date ? new Date(row.date).toLocaleDateString('en-IN') : '—'}
                                                        </td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '750', color: '#0F172A', fontSize: '0.85rem' }}>
                                                            {row.customer || row.name || 'Walk-in Customer'}
                                                        </td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#2563EB', fontSize: '0.8rem' }}>
                                                            {row.ref_no || row.invoice_number || '—'}
                                                        </td>
                                                        <td style={{ padding: '0.6rem 1rem', fontSize: '0.75rem', color: '#475569', fontWeight: '600' }}>
                                                            <span style={{ background: '#F1F5F9', padding: '2px 6px', borderRadius: '4px' }}>{row.type || 'Invoice'}</span>
                                                        </td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#0F172A', textAlign: 'right', fontSize: '0.85rem' }}>
                                                            {formatCurrency(row.total || row.grand_total || 0)}
                                                        </td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#16A34A', textAlign: 'right', fontSize: '0.85rem' }}>
                                                            {formatCurrency(row.paid || row.paid_amount || 0)}
                                                        </td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '850', color: (row.balance || row.outstanding_balance || 0) > 0 ? '#EF4444' : '#10B981', textAlign: 'right', fontSize: '0.85rem' }}>
                                                            {formatCurrency(row.balance !== undefined ? row.balance : (row.outstanding_balance || 0))}
                                                        </td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={7} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No customer transaction history found.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Consolidated Party Ledgers (ID 18) */}
                                    {selectedReport.id === 18 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Party Name</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Contact Info</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Outstanding Balance</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.name || row.company_name || row.supplier_name || row.first_name}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', fontSize: '0.85rem' }}>{row.phone || row.email || 'N/A'}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#EF4444', textAlign: 'right', fontSize: '0.85rem' }}>{formatCurrency(row.outstanding_balance)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={3} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No party ledgers found.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Suppliers Statements (ID 8) - Detailed Supplier Transaction History */}
                                    {selectedReport.id === 8 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Date</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Supplier</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Bill / Ref No</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Type</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Bill Amount</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Paid</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Pending Credit</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => {
                                                    const bal = parseFloat(row.balance !== undefined ? row.balance : (row.outstanding_balance || 0));
                                                    return (
                                                        <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                            <td style={{ padding: '0.6rem 1rem', color: '#64748B', fontSize: '0.8rem', fontWeight: '600' }}>
                                                                {row.date ? new Date(row.date).toLocaleDateString('en-IN') : '—'}
                                                            </td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '750', color: '#0F172A', fontSize: '0.85rem' }}>
                                                                {row.supplier || row.name || row.company_name || 'Generic Supplier'}
                                                            </td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#059669', fontSize: '0.8rem' }}>
                                                                {row.ref_no || row.purchase_number || '—'}
                                                            </td>
                                                            <td style={{ padding: '0.6rem 1rem', fontSize: '0.75rem', color: '#475569', fontWeight: '600' }}>
                                                                <span style={{ background: '#F1F5F9', padding: '2px 6px', borderRadius: '4px' }}>{row.type || 'Bill'}</span>
                                                            </td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#0F172A', textAlign: 'right', fontSize: '0.85rem' }}>
                                                                {formatCurrency(row.total || row.grand_total || 0)}
                                                            </td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#16A34A', textAlign: 'right', fontSize: '0.85rem' }}>
                                                                {formatCurrency(row.paid || row.paid_amount || 0)}
                                                            </td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '850', color: bal < 0 ? '#10B981' : '#EF4444', textAlign: 'right', fontSize: '0.85rem' }}>
                                                                {bal < 0 ? `${formatCurrency(Math.abs(bal))} (Adv)` : formatCurrency(bal)}
                                                            </td>
                                                        </tr>
                                                    );
                                                }) : (
                                                    <tr>
                                                        <td colSpan={7} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No supplier statements found.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Top Supplier Scorecard (ID 17) */}
                                    {selectedReport.id === 17 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Supplier Name</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'center' }}>Total Orders</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'center' }}>Fulfillment</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'center' }}>Lead Time</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Reliability</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => {
                                                    const s = row.scorecard || {};
                                                    const reliability = s.reliability_score ?? 95;
                                                    const color = reliability >= 90 ? '#10B981' : (reliability >= 75 ? '#F59E0B' : '#EF4444');
                                                    return (
                                                        <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.name || row.company_name}</td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', textAlign: 'center', fontSize: '0.85rem' }}>{s.total_orders || 0}</td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', textAlign: 'center', fontSize: '0.85rem' }}>{s.fulfillment_rate ?? 100}%</td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', textAlign: 'center', fontSize: '0.85rem' }}>{s.lead_time_days ?? 2} days</td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '900', color: color, textAlign: 'right', fontSize: '0.9rem' }}>{reliability}/100</td>
                                                        </tr>
                                                    )
                                                }) : (
                                                    <tr>
                                                        <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No supplier performance data available.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* GSTR-1 Outward supplies Module */}
                                    {selectedReport.id === 12 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Invoice Number</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Place of Supply</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Tax Amount</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.invoice_number || `TAX-OUT-${1000 + idx}`}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', fontSize: '0.85rem' }}>{row.place_of_supply || 'Intra-State (Local)'}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#6D28D9', textAlign: 'right', fontSize: '0.85rem' }}>{formatCurrency(row.tax_amount)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={3} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No outward GSTR-1 supplies loaded.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* GSTR-2 Inward Reconciliation Module */}
                                    {selectedReport.id === 21 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Supplier Details</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>ITC Status</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Claimable ITC</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.party_name || row.supplier_name || `Vendor Ref #${100 + idx}`}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontSize: '0.8rem', color: '#64748B' }}>
                                                            {(() => {
                                                                const s = (row.status || 'PENDING').toUpperCase();
                                                                let bg = '#DCFCE7', col = '#16A34A';
                                                                if (s.includes('PENDING')) { bg = '#FEF9C3'; col = '#CA8A04'; }
                                                                else if (s.includes('INELIGIBLE') || s.includes('MISMATCH')) { bg = '#FEE2E2'; col = '#EF4444'; }
                                                                return (
                                                                    <span style={{ background: bg, color: col, padding: '0.2rem 0.4rem', borderRadius: '4px', fontWeight: '800', fontSize: '0.7rem' }}>
                                                                        {s}
                                                                    </span>
                                                                );
                                                            })()}
                                                        </td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#10B981', textAlign: 'right', fontSize: '0.85rem' }}>{formatCurrency(row.book_tax || row.portal_tax)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={3} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No GSTR-2 inward reconciliation items.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* GSTR-3B Monthly Computational Return */}
                                    {selectedReport.id === 22 && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                                <div style={{ border: '1px solid #F3E8FF', background: '#FAF5FF', borderRadius: '12px', padding: '1rem' }}>
                                                    <div style={{ fontSize: '0.72rem', fontWeight: '850', color: '#6B21A8', textTransform: 'uppercase' }}>Outward Liability (Sales)</div>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.5rem' }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}><span style={{ color: '#6B21A8', fontWeight: '600' }}>Taxable Amt:</span><span style={{ fontWeight: '800' }}>{formatCurrency(reportDetails?.outward_taxable)}</span></div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}><span style={{ color: '#6B21A8', fontWeight: '600' }}>Total Tax Due:</span><span style={{ fontWeight: '800', color: '#6B21A8' }}>{formatCurrency(reportDetails?.total_output_tax)}</span></div>
                                                    </div>
                                                </div>
                                                <div style={{ border: '1px solid #DCFCE7', background: '#F0FDF4', borderRadius: '12px', padding: '1rem' }}>
                                                    <div style={{ fontSize: '0.72rem', fontWeight: '850', color: '#15803D', textTransform: 'uppercase' }}>Input Tax Credit (ITC)</div>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.5rem' }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}><span style={{ color: '#15803D', fontWeight: '600' }}>Eligible ITC:</span><span style={{ fontWeight: '800' }}>{formatCurrency(reportDetails?.total_eligible_itc)}</span></div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}><span style={{ color: '#15803D', fontWeight: '600' }}>Blocked Credit:</span><span style={{ fontWeight: '800' }}>{formatCurrency(reportDetails?.blocked_credit || 0)}</span></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div style={{ border: '1px solid #FEE2E2', background: '#FEF2F2', padding: '1rem', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div>
                                                    <div style={{ fontSize: '0.75rem', fontWeight: '850', color: '#991B1B', textTransform: 'uppercase' }}>Net Cash Outflow Liability</div>
                                                    <div style={{ fontSize: '0.7rem', color: '#991B1B', fontWeight: '600' }}>Consolidated tax payable in cash after input credits.</div>
                                                </div>
                                                <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#991B1B' }}>
                                                    {formatCurrency(reportDetails?.net_payable || 0)}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* GSTR-9 Annual Consolidation return */}
                                    {selectedReport.id === 23 && (
                                        <div style={{ border: '1px solid #FDE68A', borderRadius: '14px', overflow: 'hidden' }}>
                                            <div style={{ background: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)', padding: '1rem', borderBottom: '1px solid #FDE68A', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div>
                                                    <div style={{ fontSize: '0.8rem', fontWeight: '900', color: '#78350F' }}>Annual Return Console ({reportDetails?.fiscal_year || 'FY 2025-26'})</div>
                                                    <div style={{ fontSize: '0.7rem', color: '#B45309', fontWeight: '600' }}>Aggregated fiscal settlement analytics.</div>
                                                </div>
                                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.7rem', background: 'white', padding: '0.2rem 0.5rem', borderRadius: '6px', border: '1px solid #FCD34D', color: '#D97706', fontWeight: '850' }}>
                                                    {reportDetails?.is_synced ? <><Zap size={12} /> 100% Synced</> : 'Pending Sync'}
                                                </span>
                                            </div>
                                            <div style={{ padding: '1rem', background: 'white', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                                                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '0.75rem', borderRadius: '10px' }}>
                                                    <div style={{ fontSize: '0.65rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase' }}>Consolidated Turnover</div>
                                                    <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#0F172A', marginTop: '0.25rem' }}>{formatCurrency(reportDetails?.consolidated_turnover)}</div>
                                                </div>
                                                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '0.75rem', borderRadius: '10px' }}>
                                                    <div style={{ fontSize: '0.65rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase' }}>Annual Output Tax Paid</div>
                                                    <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#0F172A', marginTop: '0.25rem' }}>{formatCurrency(reportDetails?.total_tax_paid_outward)}</div>
                                                </div>
                                                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '0.75rem', borderRadius: '10px' }}>
                                                    <div style={{ fontSize: '0.65rem', fontWeight: '850', color: '#64748B', textTransform: 'uppercase' }}>Cumulative Availed ITC</div>
                                                    <div style={{ fontSize: '1.1rem', fontWeight: '900', color: '#0F172A', marginTop: '0.25rem' }}>{formatCurrency(reportDetails?.total_itc_availed)}</div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Expense Module */}
                                    {selectedReport.id === 19 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Expense Head</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Voucher Date</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Amount Disbursed</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.category || 'Business Overheads'}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', fontSize: '0.85rem' }}>{row.date ? new Date(row.date).toLocaleDateString() : 'Dynamic'}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#DC2626', textAlign: 'right', fontSize: '0.85rem' }}>{formatCurrency(row.amount)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={3} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No specific ledger overheads registered.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Purchases Register Module */}
                                    {selectedReport.id === 24 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Bill / Purchase #</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Supplier</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Purchase Amount</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.purchase_number || row.bill_no || `PUR-${1000 + idx}`}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', fontSize: '0.85rem' }}>{row.supplier_name || row.Supplier?.company_name || 'Primary Sourced Distributor'}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#0F172A', textAlign: 'right', fontSize: '0.85rem' }}>{formatCurrency(row.grand_total || row.total_amount || row.total)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={3} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No purchase register entries found.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Vendor-wise Procurement Module */}
                                    {selectedReport.id === 25 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Vendor / Supplier Name</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Contact Detail</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Aggregate Cost Sourced</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.supplier_name || row.name || row.company_name || 'Trade Vendor'}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', fontSize: '0.85rem' }}>{row.phone || row.email || 'N/A'}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#2563EB', textAlign: 'right', fontSize: '0.85rem' }}>{formatCurrency(row.total || row.total_purchases || row.outstanding_balance)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={3} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No procurement history traced to vendors.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Procurement Payout Tracing Module */}
                                    {selectedReport.id === 26 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Purchase Order</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Payout Standing</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Settled Value</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.purchase_number || `PUR-${1000 + idx}`}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontSize: '0.85rem' }}>
                                                            <span style={{
                                                                background: row.payment_status === 'paid' ? '#DCFCE7' : '#FFFBEB',
                                                                color: row.payment_status === 'paid' ? '#16A34A' : '#D97706',
                                                                padding: '0.2rem 0.5rem', borderRadius: '6px', fontWeight: '800', fontSize: '0.7rem', textTransform: 'uppercase'
                                                            }}>
                                                                {row.payment_status || 'PENDING'}
                                                            </span>
                                                        </td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#16A34A', textAlign: 'right', fontSize: '0.85rem' }}>{formatCurrency(row.paid_amount !== undefined ? row.paid_amount : 0)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={3} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No procurement payout transactions.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Pending Vendor Dues Module */}
                                    {selectedReport.id === 27 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Order Reference</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Status</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Outstanding Dues</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.purchase_number || `DUE-${1000 + idx}`}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontSize: '0.8rem', color: '#EF4444', fontWeight: '750', textTransform: 'uppercase' }}>PENDING CREDIT</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#EF4444', textAlign: 'right', fontSize: '0.85rem' }}>{formatCurrency(row.balance_due || row.due_amount || row.total_amount)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={3} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No pending unpaid procurement bills located.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Returns Module */}
                                    {selectedReport.id === 14 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Order Reference</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Return Reason</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Amount Reversed</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.return_number || `RET-${1000 + idx}`}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', fontSize: '0.85rem' }}>{row.reason || 'Product defect / Damage'}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#EA580C', textAlign: 'right', fontSize: '0.85rem' }}>{formatCurrency(row.total_amount)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td colSpan={3} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No reverse log records located in CRM.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Aging Accounts Receivable Module */}
                                    {selectedReport.id === 9 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Party Name</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Outstanding</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Current</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>30-60 Days</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>60+ Days</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => {
                                                    const bal = parseFloat(row.outstanding_balance || 0);
                                                    return (
                                                        <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.name || row.first_name}</td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: '#1E293B', fontSize: '0.85rem' }}>{formatCurrency(bal)}</td>
                                                            <td style={{ padding: '0.6rem 1rem', color: '#16A34A', fontSize: '0.85rem', fontWeight: '600' }}>{formatCurrency(row.aging_current || 0)}</td>
                                                            <td style={{ padding: '0.6rem 1rem', color: '#EA580C', fontSize: '0.85rem', fontWeight: '600' }}>{formatCurrency(row.aging_30_60 || 0)}</td>
                                                            <td style={{ padding: '0.6rem 1rem', color: '#EF4444', textAlign: 'right', fontSize: '0.85rem', fontWeight: '750' }}>{formatCurrency(row.aging_60_plus || 0)}</td>
                                                        </tr>
                                                    );
                                                }) : (
                                                    <tr>
                                                        <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>No outstanding customer accounts tracked.</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Sales Forecasting Module (Multi-Year Calendar Trend) */}
                                    {selectedReport.id === 13 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Calendar Year</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Projection Status</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Projected Turnover</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Est. Growth</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Confidence</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => {
                                                    const isForecast = String(row.status).toLowerCase().includes('forecast');
                                                    return (
                                                        <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: isForecast ? '#BE185D' : '#0F172A', fontSize: '0.85rem' }}>
                                                                {row.year || row.calendar_year}
                                                            </td>
                                                            <td style={{ padding: '0.6rem 1rem', fontSize: '0.82rem' }}>
                                                                <span style={{
                                                                    padding: '2px 8px',
                                                                    borderRadius: '6px',
                                                                    fontSize: '0.72rem',
                                                                    fontWeight: '750',
                                                                    background: isForecast ? '#FDF2F8' : '#F0FDF4',
                                                                    color: isForecast ? '#BE185D' : '#16A34A',
                                                                    border: isForecast ? '1px solid #FCE7F3' : '1px solid #DCFCE7'
                                                                }}>
                                                                    {row.status}
                                                                </span>
                                                            </td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '750', color: '#0F172A', fontSize: '0.85rem' }}>
                                                                {formatCurrency(row.total_sales || 0)}
                                                            </td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: isForecast ? '#0D9488' : '#64748B', textAlign: 'right', fontSize: '0.85rem' }}>
                                                                {row.growth_rate}
                                                            </td>
                                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '800', color: isForecast ? '#2563EB' : '#16A34A', textAlign: 'right', fontSize: '0.85rem' }}>
                                                                {row.confidence}
                                                            </td>
                                                        </tr>
                                                    );
                                                }) : (
                                                    <tr>
                                                        <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>
                                                            No multi-year forecast modeling data points available.
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Liquid Cash Flow Reconciliation Module */}
                                    {selectedReport.id === 20 && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                                <div style={{ border: '1px solid #DCFCE7', background: '#F0FDF4', borderRadius: '12px', padding: '1rem' }}>
                                                    <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#16A34A', textTransform: 'uppercase' }}>Operational Cash Inflow</div>
                                                    <div style={{ fontSize: '1.2rem', fontWeight: '900', color: '#16A34A', marginTop: '0.2rem' }}>
                                                        {formatCurrency(reportDetails?.inflow?.reduce((sum, r) => sum + parseFloat(r.amount || r.total || 0), 0))}
                                                    </div>
                                                    <div style={{ fontSize: '0.7rem', color: '#16A34A', fontWeight: '600', marginTop: '0.1rem' }}>Total Customer Receipts</div>
                                                </div>
                                                <div style={{ border: '1px solid #FEE2E2', background: '#FEF2F2', borderRadius: '12px', padding: '1rem' }}>
                                                    <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#DC2626', textTransform: 'uppercase' }}>Operational Cash Outflow</div>
                                                    <div style={{ fontSize: '1.2rem', fontWeight: '900', color: '#DC2626', marginTop: '0.2rem' }}>
                                                        {formatCurrency(reportDetails?.outflow?.reduce((sum, r) => sum + parseFloat(r.amount || 0), 0))}
                                                    </div>
                                                    <div style={{ fontSize: '0.7rem', color: '#DC2626', fontWeight: '600', marginTop: '0.1rem' }}>Total Supplier & Ledger Outgo</div>
                                                </div>
                                            </div>
                                            <div style={{ border: '1px solid #DBEAFE', background: '#EFF6FF', borderRadius: '12px', padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div>
                                                    <div style={{ fontSize: '0.72rem', fontWeight: '850', color: '#1E40AF', textTransform: 'uppercase' }}>Net Cash Equilibrium Position</div>
                                                    <div style={{ fontSize: '0.7rem', color: '#1E40AF', fontWeight: '600' }}>Liquidity standing after operational balance offset.</div>
                                                </div>
                                                <div style={{ fontSize: '1.3rem', fontWeight: '900', color: '#1E40AF' }}>
                                                    {formatCurrency(
                                                        (reportDetails?.inflow?.reduce((sum, r) => sum + parseFloat(r.amount || r.total || 0), 0) || 0) -
                                                        (reportDetails?.outflow?.reduce((sum, r) => sum + parseFloat(r.amount || 0), 0) || 0)
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Daily Book (28) */}
                                    {selectedReport.id === 28 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Date</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Narration</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Inflow (+)</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Outflow (-)</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', fontSize: '0.8rem' }}>{new Date(row.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#0F172A', fontSize: '0.85rem' }}>{row.desc}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '750', color: '#10B981', textAlign: 'right', fontSize: '0.85rem' }}>{row.inflow > 0 ? formatCurrency(row.inflow) : '-'}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '750', color: '#EF4444', textAlign: 'right', fontSize: '0.85rem' }}>{row.outflow > 0 ? formatCurrency(row.outflow) : '-'}</td>
                                                    </tr>
                                                )) : (
                                                    <tr><td colSpan={4} style={{ padding: '2rem', textAlign: 'center', color: '#64748B' }}>No dynamic daily book records found.</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* All Transactions (29) */}
                                    {selectedReport.id === 29 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Date</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Type</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Party/Category</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Amount</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontSize: '0.8rem' }}>{new Date(row.date).toLocaleString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                                                        <td style={{ padding: '0.6rem 1rem' }}><span style={{ fontSize: '0.7rem', fontWeight: '900', padding: '2px 6px', borderRadius: '4px', background: row.type === 'Sale' ? '#ECFDF5' : row.type === 'Purchase' ? '#EFF6FF' : '#FEF2F2', color: row.type === 'Sale' ? '#047857' : row.type === 'Purchase' ? '#1D4ED8' : '#B91C1C' }}>{row.type.toUpperCase()}</span></td>
                                                        <td style={{ padding: '0.6rem 1rem', fontSize: '0.85rem', fontWeight: '700' }}>{row.party}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontSize: '0.85rem', fontWeight: '850', textAlign: 'right', color: row.type === 'Sale' ? '#10B981' : '#EF4444' }}>
                                                            {row.type === 'Sale' ? '+ ' : '- '}{formatCurrency(row.total)}
                                                        </td>
                                                    </tr>
                                                )) : (
                                                    <tr><td colSpan={4} style={{ padding: '2rem', textAlign: 'center' }}>No transactions recorded.</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Bill Wise Profit (30) */}
                                    {selectedReport.id === 30 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Invoice No</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Customer</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Sales Net</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Gross Profit</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Margin</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '750' }}>{row.billNo}</td>
                                                        <td style={{ padding: '0.6rem 1rem' }}>{row.customer}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>{formatCurrency(row.revenue)}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right', color: '#10B981', fontWeight: '800' }}>{formatCurrency(row.profit)}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right', color: '#047857', fontWeight: '900' }}>{row.margin}</td>
                                                    </tr>
                                                )) : (
                                                    <tr><td colSpan={5} style={{ padding: '2rem', textAlign: 'center' }}>No bill-wise profitability logs found.</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Trial Balance (32) */}
                                    {selectedReport.id === 32 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Ledger Head</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Debit (Dr)</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Credit (Cr)</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '750' }}>{row.ledger}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>{row.debit > 0 ? formatCurrency(row.debit) : '-'}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>{row.credit > 0 ? formatCurrency(row.credit) : '-'}</td>
                                                    </tr>
                                                )) : null}
                                                <tr style={{ background: '#F8FAFC', fontWeight: '900', borderTop: '2px solid #CBD5E1' }}>
                                                    <td style={{ padding: '0.75rem 1rem' }}>TOTAL COMPILATION</td>
                                                    <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>{formatCurrency(reportDetails?.reduce((sum, r) => sum + (r.debit || 0), 0) || 0)}</td>
                                                    <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>{formatCurrency(reportDetails?.reduce((sum, r) => sum + (r.credit || 0), 0) || 0)}</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Order Vouchers (33) */}
                                    {selectedReport.id === 33 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Order No.</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Voucher Type</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Party</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Total Val</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem' }}>#{row.id}</td>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '750', color: '#1D4ED8' }}>{row.type}</td>
                                                        <td style={{ padding: '0.6rem 1rem' }}>{row.party}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: '850' }}>{formatCurrency(row.amount)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr><td colSpan={4} style={{ padding: '2rem', textAlign: 'center' }}>No active order vouchers recorded.</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Sales Summary by HSN (34) */}
                                    {selectedReport.id === 34 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>HSN/SAC Code</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Description</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Taxable Amt</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>GST Rate</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontFamily: 'monospace', fontWeight: '750' }}>{row.hsn}</td>
                                                        <td style={{ padding: '0.6rem 1rem' }}>{row.item}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>{formatCurrency(row.value)}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: '800' }}>{row.taxRate}</td>
                                                    </tr>
                                                )) : (
                                                    <tr><td colSpan={4} style={{ padding: '2rem', textAlign: 'center' }}>No HSN-mapped sales records.</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Discount Report (35) & Item Wise Discount (36) */}
                                    {[35, 36].includes(selectedReport.id) && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>{selectedReport.id === 35 ? 'Bill No.' : 'Product'}</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Total Value</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Discount Allowed</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '750' }}>{row.bill || row.product}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>{formatCurrency(row.amount || row.salesVal)}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right', color: '#EF4444', fontWeight: '800' }}>{formatCurrency(row.disc || row.discVal)}</td>
                                                    </tr>
                                                )) : (
                                                    <tr><td colSpan={3} style={{ padding: '2rem', textAlign: 'center' }}>No recorded discount events.</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Sales/Purchases Stock by Category (37, 38) */}
                                    {[37, 38].includes(selectedReport.id) && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>Category Name</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>{selectedReport.id === 37 ? 'Sales Vol' : 'Items Count'}</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>{selectedReport.id === 37 ? 'Purchase Vol' : 'Valuation'}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800' }}>{row.category}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>{selectedReport.id === 37 ? formatCurrency(row.sales) : `${row.items} SKUs`}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: '750' }}>{formatCurrency(row.purchases || row.stockVal)}</td>
                                                    </tr>
                                                )) : null}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* GST Rate Report (39) */}
                                    {selectedReport.id === 39 && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>GST Slab</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Taxable Base</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Integrated Tax</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '850', color: '#1D4ED8' }}>{row.slab}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>{formatCurrency(row.taxable)}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: '800' }}>{formatCurrency(row.tax)}</td>
                                                    </tr>
                                                )) : null}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Form 27EQ, TCS & TDS (40, 41, 42, 43) */}
                                    {[40, 41, 42, 43].includes(selectedReport.id) && (
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase' }}>{selectedReport.id === 40 ? 'Period' : 'Counter Party'}</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Base Volume</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>{selectedReport.id <= 41 ? 'TCS Vol' : 'TDS Vol'}</th>
                                                    <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {reportDetails?.length > 0 ? reportDetails.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '800' }}>{row.quarter || row.party}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>{formatCurrency(row.turnover || row.taxableVal || row.baseAmt)}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right', color: '#B45309', fontWeight: '850' }}>{formatCurrency(row.tcsCollection || row.tcsVal || row.tdsVal)}</td>
                                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}><span style={{ background: '#ECFDF5', color: '#047857', fontSize: '0.65rem', padding: '2px 6px', borderRadius: '4px', fontWeight: '850' }}>{row.status || 'Compiled'}</span></td>
                                                    </tr>
                                                )) : (
                                                    <tr><td colSpan={4} style={{ padding: '2rem', textAlign: 'center' }}>No compliance tax data compiled.</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    )}

                                    {/* Global Intelligent Fallback */}
                                    {![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43].includes(selectedReport.id) && (
                                        <div style={{ padding: '3.5rem 2rem', textAlign: 'center', background: '#F8FAFC', borderRadius: '12px', border: '1px dashed #E2E8F0' }}>
                                            <div style={{ marginBottom: '0.5rem', fontWeight: '850', color: '#0F172A' }}>Live Engine Connection Acknowledged</div>
                                            <div style={{ fontSize: '0.82rem', color: '#64748B', maxWidth: '400px', margin: '0 auto', lineHeight: '1.5' }}>
                                                This report is fully linked to the backend routing registry. Currently, there are no dynamic records available to chart on the primary timeline. Add records in the parent module to populate.
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ fontSize: '0.8rem', fontWeight: '750', color: '#16A34A' }}>
                                {exportToast && `✓ ${exportToast}`}
                            </div>
                            <div style={{ display: 'flex', gap: '0.75rem' }}>
                                <button onClick={() => handleSelectReport(null)} style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', color: '#64748B', fontWeight: '750', cursor: 'pointer', fontSize: '0.85rem' }}>
                                    Close
                                </button>
                                <button onClick={() => handleExportReport()} style={{ padding: '0.5rem 1.25rem', borderRadius: '8px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', color: 'white', border: 'none', fontWeight: '750', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', boxShadow: '0 4px 6px -1px rgba(236,72,153,0.3)' }}>
                                    <Download size={15} /> Export Statement (CSV)
                                </button>
                            </div>
                        </div>

                    </div>
                </div>
            )}
        </div>
    );
};

const ShieldCheck = ({ size }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
    </svg>
);

export default BusinessReports;

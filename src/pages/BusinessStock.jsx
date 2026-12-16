import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { applyTableFilters } from '../utils/filterUtils';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { stockService, warehouseService, productsService, posService, billingService } from '../services';
import { apiClient } from '../api/client';
import FilterableTableHead from '../components/FilterableTableHead';
import { 
    Layers, 
    Plus, 
    Search, 
    ArrowRightLeft, 
    TrendingDown, 
    TrendingUp, 
    AlertTriangle, 
    Warehouse, 
    Calendar, 
    Activity, 
    DollarSign, 
    MapPin, 
    CheckCircle2, 
    Info, 
    X, 
    FileText, 
    ChevronRight, 
    RefreshCw, 
    Sliders,
    Zap,
    Users,
    ShoppingBag,
    Eye,
    Settings
} from 'lucide-react';
import { useCurrency } from '../context';
import StockItemDetailsModal from '../components/inventory/StockItemDetailsModal';
import BatchesExpiriesTab from '../components/inventory/BatchesExpiriesTab';

const BarChartIcon = ({ size = 16 }) => (
    <span style={{ fontSize: `${size}px`, lineHeight: 1, display: 'inline-flex', alignItems: 'center' }}>📊</span>
);

const BusinessStock = () => {
    const navigate = useNavigate();
    const { formatCurrency } = useCurrency();
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState('registry');
    const [colFilters, setColFilters] = React.useState({}); // per-tab column filters
    const [searchTerm, setSearchTerm] = useState('');
    const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
    const [selectedHistoryProductId, setSelectedHistoryProductId] = useState('');
    const [selectedStock, setSelectedStock] = useState(null);

    // Selling History & Date Interval Customization
    const [dateInterval, setDateInterval] = useState('7days'); // 'today' | '7days' | '30days' | 'all' | 'custom'
    const [customStartDate, setCustomStartDate] = useState('');
    const [customEndDate, setCustomEndDate] = useState('');
    const [isCustomizeViewOpen, setIsCustomizeViewOpen] = useState(false);
    const [customerListModal, setCustomerListModal] = useState(null);
    const [savedBills, setSavedBills] = useState([]);
    const [stockStatusFilter, setStockStatusFilter] = useState('all'); // 'all' | 'in_stock' | 'low_stock' | 'out_of_stock'
    const [visibleColumns, setVisibleColumns] = useState({
        starting_quantity: true,
        current_stock: true,
        daily_sales: true,
        weekly_sales: true,
        customers: true
    });

    // Reset table column filters when user switches tabs to avoid cross-tab filtering bugs
    useEffect(() => {
        setColFilters({});
    }, [activeTab]);

    useEffect(() => {
        try {
            const local = localStorage.getItem('cliks_billing_records_v1');
            setSavedBills(local ? JSON.parse(local) : []);
        } catch {
            setSavedBills([]);
        }
    }, []);

    // Fetch Live POS Orders
    const { data: posOrders = [] } = useQuery({
        queryKey: ['pos-orders-stock'],
        queryFn: () => posService.getOrders({ limit: 500 }).catch(() => [])
    });

    // Fetch Invoices
    const { data: billingInvoices = [] } = useQuery({
        queryKey: ['billing-invoices-stock'],
        queryFn: () => billingService.getInvoices().catch(() => [])
    });

    // Fetch Live Registered Products Catalog (Inventory -> Products)
    const { data: dbProducts = [] } = useQuery({
        queryKey: ['products'],
        queryFn: () => productsService.getProducts()
    });

    // Fetch Live Stocks
    const { data: dbStocks = [] } = useQuery({
        queryKey: ['stocks'],
        queryFn: () => stockService.getStocks()
    });

    // Fetch Live Warehouses
    const { data: dbWarehouses = [] } = useQuery({
        queryKey: ['warehouses'],
        queryFn: () => warehouseService.getWarehouses()
    });

    // Fetch Warehouse Transfers Reports
    const { data: reportsData } = useQuery({
        queryKey: ['warehouseReports'],
        queryFn: () => apiClient.get('/warehouses/reports').then(res => res.data.data || res.data)
    });

    // Safe unified mapping of DB products & stock items with strict Damaged Godown exclusion
    const stocks = React.useMemo(() => {
        const list = [];
        const seenNames = new Set();
        
        const resolveWarehouseName = (wIdOrName) => {
            if (!wIdOrName) return 'Main Godown';
            const found = (dbWarehouses || []).find(w => String(w.id) === String(wIdOrName) || String(w.warehouse_id) === String(wIdOrName) || String(w.name).toLowerCase() === String(wIdOrName).toLowerCase());
            return found ? (found.name || found.warehouse_name || wIdOrName) : wIdOrName;
        };

        const safeProds = Array.isArray(dbProducts) ? dbProducts : [];
        safeProds.forEach(p => {
            if (!p) return;
            const nameKey = (p.name || '').toLowerCase().trim();
            if (nameKey) seenNames.add(nameKey);

            const warehouseName = resolveWarehouseName(p.warehouse_id || p.warehouse);
            const isDamagedGodown = String(warehouseName).toLowerCase().includes('damaged');
            const rawQty = parseFloat(p.quantity ?? p.opening_stock ?? 0) || 0;
            const damagedQty = isDamagedGodown ? rawQty : (parseFloat(p.damaged_stock ?? 0) || 0);
            const expiredQty = parseFloat(p.expired_stock ?? 0) || 0;
            const sellableQty = isDamagedGodown ? 0 : Math.max(0, rawQty - damagedQty - expiredQty);

            const isPerishableProduct = Boolean(
                p.has_expiry === true || String(p.has_expiry) === '1' || String(p.has_expiry) === 'true' ||
                p.is_perishable === true || String(p.is_perishable) === '1' || String(p.is_perishable) === 'true' ||
                (p.expiry_date && p.expiry_date !== '2029-01-10' && String(p.is_perishable) !== '0' && String(p.is_perishable) !== 'false')
            );

            list.push({
                stock_id: `STK-${p.id}`,
                id: p.id,
                product_id: p.sku || `PROD-${p.id}`,
                sku: p.sku || p.barcode || p.item_code || (p.sku || `PROD-${p.id}`),
                product_name: p.name || 'Unnamed Product',
                category: p.category || '',
                supplier_name: p.supplier_name || p.supplier || p.vendor || p.primary_vendor || 'Standard Procurement Ltd',
                opening_stock: parseFloat(p.opening_stock || p.quantity || 0),
                current_stock: rawQty,
                available_stock: sellableQty,
                damaged_stock: damagedQty,
                expired_stock: expiredQty,
                is_damaged_facility: isDamagedGodown,
                minimum_stock: parseFloat(p.min_stock || 5),
                purchase_cost: parseFloat(p.purchase_price || p.unit_price || 0),
                average_cost: parseFloat(p.purchase_price || p.unit_price || 0),
                selling_value: parseFloat(p.selling_price || (p.purchase_price * 1.2) || 0),
                warehouse_name: warehouseName,
                rack_number: p.rack_number || 'Rack A-1',
                has_expiry: isPerishableProduct,
                is_perishable: isPerishableProduct,
                batch_number: p.batch_number || '',
                manufacturing_date: isPerishableProduct ? (p.manufacturing_date || p.mfg_date || null) : null,
                expiry_date: isPerishableProduct && p.expiry_date && p.expiry_date !== '2029-01-10' ? p.expiry_date : null
            });
        });

        const safeStocks = Array.isArray(dbStocks) ? dbStocks : [];
        safeStocks.forEach(s => {
            if (!s) return;
            const nameKey = (s.name || '').toLowerCase().trim();
            if (nameKey && seenNames.has(nameKey)) return;
            if (nameKey) seenNames.add(nameKey);

            let warehouseName = 'Main Godown';
            let rackNumber = 'Rack A-1';
            if (s.location) {
                if (s.location.includes('(')) {
                    const parts = s.location.split('(');
                    warehouseName = parts[0].trim();
                    rackNumber = parts[1].replace(')', '').trim();
                } else {
                    warehouseName = s.location;
                }
            }
            const isDamagedGodown = String(warehouseName).toLowerCase().includes('damaged');
            const rawQty = parseFloat(s.quantity || 0);
            const damagedQty = isDamagedGodown ? rawQty : 0;
            const sellableQty = isDamagedGodown ? 0 : rawQty;

            const isPerishableStock = Boolean(
                s.has_expiry === true || String(s.has_expiry) === '1' || String(s.has_expiry) === 'true' ||
                s.is_perishable === true || String(s.is_perishable) === '1' || String(s.is_perishable) === 'true' ||
                (s.expiry_date && s.expiry_date !== '2029-01-10' && String(s.is_perishable) !== '0' && String(s.is_perishable) !== 'false')
            );

            list.push({
                stock_id: `STK-${s.id}`,
                id: s.id,
                product_id: s.sku || `PROD-${s.id}`,
                sku: s.sku || s.barcode || s.item_code || (s.sku || `PROD-${s.id}`),
                product_name: s.name || 'Unnamed Stock Item',
                category: s.category || '',
                supplier_name: s.supplier_name || s.supplier || s.vendor || 'Standard Procurement Ltd',
                opening_stock: parseFloat(s.opening_stock || 10),
                current_stock: rawQty,
                available_stock: sellableQty,
                damaged_stock: damagedQty,
                is_damaged_facility: isDamagedGodown,
                minimum_stock: parseFloat(s.low_stock_threshold || 5),
                purchase_cost: parseFloat(s.unit_price || 0),
                average_cost: parseFloat(s.unit_price || 0),
                selling_value: parseFloat((s.unit_price || 0) * 1.2),
                warehouse_name: warehouseName,
                rack_number: rackNumber,
                has_expiry: isPerishableStock,
                is_perishable: isPerishableStock,
                batch_number: s.batch_number || '',
                manufacturing_date: isPerishableStock ? (s.manufacturing_date || s.mfg_date || null) : null,
                expiry_date: isPerishableStock && s.expiry_date && s.expiry_date !== '2029-01-10' ? s.expiry_date : null
            });
        });

        return list;
    }, [dbProducts, dbStocks, dbWarehouses]);

    // Match sales items from POS / Billing to product inventory
    const matchesProduct = (item, product) => {
        if (!item || !product) return false;
        const prodName = (product.product_name || product.name || '').toLowerCase().trim();
        const itemName = (item.productName || item.name || item.product_name || item.description || '').toLowerCase().trim();
        if (prodName && itemName && (prodName === itemName || itemName.includes(prodName) || prodName.includes(itemName))) {
            return true;
        }
        const prodId = String(product.id || product.product_id || '').toLowerCase().trim();
        const itemId = String(item.productId || item.product_id || item.id || '').toLowerCase().trim();
        if (prodId && itemId && (prodId === itemId || itemId.includes(prodId) || prodId.includes(itemId))) {
            return true;
        }
        const prodSku = String(product.product_id || product.sku || '').toLowerCase().trim();
        const itemSku = String(item.sku || '').toLowerCase().trim();
        if (prodSku && itemSku && prodSku === itemSku) {
            return true;
        }
        return false;
    };

    // Deduplicate merged POS receipts and internal Sales Orders
    const deduplicateSalesTransactions = (salesList) => {
        if (!Array.isArray(salesList) || salesList.length === 0) return [];

        const result = [];

        salesList.forEach(tx => {
            const cust = (tx.customerName || 'Walk-in Customer').trim().toLowerCase();
            const units = parseFloat(tx.quantity || 1) || 1;
            const total = parseFloat(tx.total ?? ((tx.price || 0) * units) ?? 0).toFixed(2);
            const dateObj = tx.date ? new Date(tx.date) : null;
            const purchaseDate = (dateObj && !isNaN(dateObj.getTime()))
                ? dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                : 'N/A';

            const compositeKey = `${cust}_${units}_${total}_${purchaseDate}`;

            const txBillId = String(tx.billId || '').trim();
            const txRawId = tx.rawId !== undefined && tx.rawId !== null ? String(tx.rawId).trim() : '';
            const txOrderNum = String(tx.orderNumber || '').trim();
            const txInvNum = String(tx.invoiceNumber || '').trim();

            const existingIdx = result.findIndex(existing => {
                const exBillId = String(existing.billId || '').trim();
                const exRawId = existing.rawId !== undefined && existing.rawId !== null ? String(existing.rawId).trim() : '';
                const exOrderNum = String(existing.orderNumber || '').trim();
                const exInvNum = String(existing.invoiceNumber || '').trim();

                // 1. Direct ID / Linked ID match
                const idMatched = (
                    (txBillId && exBillId && txBillId === exBillId) ||
                    (txRawId && exRawId && txRawId === exRawId) ||
                    (txRawId && exBillId && txRawId === exBillId) ||
                    (txBillId && exRawId && txBillId === exRawId) ||
                    (txBillId && exOrderNum && txBillId === exOrderNum) ||
                    (txBillId && exInvNum && txBillId === exInvNum) ||
                    (exBillId && txOrderNum && exBillId === txOrderNum) ||
                    (exBillId && txInvNum && exBillId === txInvNum)
                );
                if (idMatched) return true;

                // If both transactions have different explicit database raw IDs, they are distinct
                if (txRawId && exRawId && txRawId !== exRawId) {
                    return false;
                }

                // 2. Composite key match: customerName + unitsPurchased + totalAmount + purchaseDate
                const exCust = (existing.customerName || 'Walk-in Customer').trim().toLowerCase();
                const exUnits = parseFloat(existing.quantity || 1) || 1;
                const exTotal = parseFloat(existing.total ?? ((existing.price || 0) * exUnits) ?? 0).toFixed(2);
                const exDateObj = existing.date ? new Date(existing.date) : null;
                const exPurchaseDate = (exDateObj && !isNaN(exDateObj.getTime()))
                    ? exDateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                    : 'N/A';
                const exComposite = `${exCust}_${exUnits}_${exTotal}_${exPurchaseDate}`;

                if (compositeKey === exComposite) {
                    // Two distinct retail POS receipts (e.g. POS-906739 and POS-414825) are distinct transactions
                    const isTxPos = txBillId.startsWith('POS-');
                    const isExPos = exBillId.startsWith('POS-');
                    if (isTxPos && isExPos && txBillId !== exBillId) {
                        return false;
                    }
                    // Two distinct numeric order IDs (e.g. 450 vs 449) are distinct transactions
                    if (!isTxPos && !isExPos && txBillId && exBillId && txBillId !== exBillId) {
                        return false;
                    }
                    // Linked duplicate POS receipt & internal Sales Order
                    return true;
                }

                return false;
            });

            if (existingIdx === -1) {
                result.push(tx);
            } else {
                // If the new one has a Retail POS receipt ID (e.g. POS-XXXXXX), keep/upgrade to it
                const existing = result[existingIdx];
                const isTxPos = txBillId.startsWith('POS-');
                const isExPos = String(existing.billId || '').startsWith('POS-');

                if (isTxPos && !isExPos) {
                    result[existingIdx] = {
                        ...existing,
                        ...tx,
                        billId: tx.billId,
                        rawId: tx.rawId || existing.rawId
                    };
                }
            }
        });

        return result;
    };

    // Unified Sales Transactions from POS Orders, Saved Billing Records, and Invoices
    const allSalesTransactions = React.useMemo(() => {
        const list = [];

        // 1. From POS Orders (/pos)
        (Array.isArray(posOrders) ? posOrders : []).forEach(order => {
            const orderId = order.invoice_number || order.order_number || order.id || order.bill_id || `ORD-${order.id}`;
            const customerName = order.client_name || order.customer_name || order.party_name || 'Walk-in Customer';
            const orderDate = order.created_at || order.order_date || order.date;
            const items = Array.isArray(order.items) ? order.items : [];

            items.forEach(item => {
                list.push({
                    source: 'POS',
                    billId: orderId,
                    rawId: order.id,
                    orderNumber: order.order_number,
                    invoiceNumber: order.invoice_number,
                    customerName: customerName,
                    date: orderDate ? new Date(orderDate) : new Date(),
                    productName: item.name || item.product_name || item.description || '',
                    productId: item.product_id || item.id || '',
                    sku: item.sku || '',
                    quantity: parseFloat(item.quantity ?? item.qty ?? 1) || 1,
                    price: parseFloat(item.price ?? item.unit_price ?? item.rate ?? 0) || 0,
                    total: parseFloat(item.total ?? (item.price * item.quantity) ?? 0) || 0
                });
            });
        });

        // 2. From Saved Billing Records (SimpleBilling / POS Billing records)
        (Array.isArray(savedBills) ? savedBills : []).forEach(bill => {
            const billId = bill.id || bill.billingOrder || 'BILL-REF';
            const customerName = bill.customerName || 'Walk-in Customer';
            const billDate = bill.date || bill.created_at;
            const products = Array.isArray(bill.products) ? bill.products : [];

            products.forEach(p => {
                list.push({
                    source: 'Billing',
                    billId: billId,
                    rawId: bill.id,
                    orderNumber: bill.billingOrder,
                    customerName: customerName,
                    date: billDate ? new Date(billDate) : new Date(),
                    productName: p.name || '',
                    productId: p.id || '',
                    sku: p.sku || '',
                    quantity: parseFloat(p.quantity || 1) || 1,
                    price: parseFloat(p.rate || p.price || 0) || 0,
                    total: parseFloat(p.total || ((p.rate || 0) * (p.quantity || 1)) || 0)
                });
            });
        });

        // 3. From Invoices
        (Array.isArray(billingInvoices) ? billingInvoices : []).forEach(inv => {
            const invId = inv.invoice_number || inv.id || 'INV-REF';
            const customerName = inv.customer_name || inv.party_name || inv.client_name || 'General Customer';
            const invDate = inv.invoice_date || inv.created_at || inv.due_date;
            const items = Array.isArray(inv.items) ? inv.items : [];

            items.forEach(item => {
                list.push({
                    source: 'Invoice',
                    billId: invId,
                    rawId: inv.id,
                    invoiceNumber: inv.invoice_number,
                    orderNumber: inv.order_number,
                    customerName: customerName,
                    date: invDate ? new Date(invDate) : new Date(),
                    productName: item.name || item.item_name || item.description || '',
                    productId: item.product_id || item.id || '',
                    sku: item.sku || '',
                    quantity: parseFloat(item.quantity || 1) || 1,
                    price: parseFloat(item.unit_price || item.rate || item.price || 0) || 0,
                    total: parseFloat(item.total_amount || item.total || 0) || 0
                });
            });
        });

        return list;
    }, [posOrders, savedBills, billingInvoices]);

    // Product Detail and Daily/Weekly Selling History Data
    const productSellingHistoryData = React.useMemo(() => {
        const now = new Date();
        const todayStr = now.toISOString().split('T')[0];
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        return stocks.map(product => {
            const rawProductSales = allSalesTransactions.filter(tx => matchesProduct(tx, product));
            const productSales = deduplicateSalesTransactions(rawProductSales);

            // Daily sales (today)
            const dailySales = productSales.filter(tx => {
                if (!tx.date) return false;
                const dt = new Date(tx.date);
                return dt.toISOString().split('T')[0] === todayStr || (now.getTime() - dt.getTime() < 24 * 60 * 60 * 1000 && dt.getDate() === now.getDate());
            });
            const dailyQty = dailySales.reduce((sum, tx) => Number(sum) + (Number(tx.quantity) || 0), 0);
            const dailyAmount = dailySales.reduce((sum, tx) => Number(sum) + (Number(tx.total) || ((Number(tx.quantity) || 0) * (Number(tx.price) || 0)) || 0), 0);

            // Weekly sales (last 7 days)
            const weeklySales = productSales.filter(tx => {
                if (!tx.date) return false;
                const dt = new Date(tx.date);
                return dt >= sevenDaysAgo && dt <= now;
            });
            const weeklyQty = weeklySales.reduce((sum, tx) => Number(sum) + (Number(tx.quantity) || 0), 0);
            const weeklyAmount = weeklySales.reduce((sum, tx) => Number(sum) + (Number(tx.total) || ((Number(tx.quantity) || 0) * (Number(tx.price) || 0)) || 0), 0);

            // Custom / Selected interval sales
            let intervalSales = productSales;
            if (dateInterval === 'today') {
                intervalSales = dailySales;
            } else if (dateInterval === '7days') {
                intervalSales = weeklySales;
            } else if (dateInterval === '30days') {
                intervalSales = productSales.filter(tx => {
                    if (!tx.date) return false;
                    const dt = new Date(tx.date);
                    return dt >= thirtyDaysAgo && dt <= now;
                });
            } else if (dateInterval === 'all') {
                intervalSales = productSales;
            } else if (dateInterval === 'custom' && (customStartDate || customEndDate)) {
                intervalSales = productSales.filter(tx => {
                    if (!tx.date) return false;
                    const dt = new Date(tx.date).getTime();
                    const start = customStartDate ? new Date(customStartDate).getTime() : 0;
                    const end = customEndDate ? new Date(customEndDate + 'T23:59:59').getTime() : Infinity;
                    return dt >= start && dt <= end;
                });
            }
            const intervalQty = intervalSales.reduce((sum, tx) => Number(sum) + (Number(tx.quantity) || 0), 0);
            const intervalAmount = intervalSales.reduce((sum, tx) => Number(sum) + (Number(tx.total) || ((Number(tx.quantity) || 0) * (Number(tx.price) || 0)) || 0), 0);

            // Unique customers who bought this item
            const uniqueCustomers = Array.from(new Set(productSales.map(tx => (tx.customerName || 'Walk-in Customer').trim())));

            return {
                ...product,
                starting_quantity: parseFloat(product.opening_stock ?? 0) || 0,
                dailyQty: Number(dailyQty) || 0,
                dailyAmount: Number(dailyAmount) || 0,
                daily_sales: `${Number(dailyQty) || 0} units ₹${Number(dailyAmount) || 0}`,
                weeklyQty: Number(weeklyQty) || 0,
                weeklyAmount: Number(weeklyAmount) || 0,
                weekly_sales: `${Number(weeklyQty) || 0} units ₹${Number(weeklyAmount) || 0}`,
                intervalQty: Number(intervalQty) || 0,
                intervalAmount: Number(intervalAmount) || 0,
                interval_sales: `${Number(intervalQty) || 0} units ₹${Number(intervalAmount) || 0}`,
                purchases: productSales,
                customerCount: uniqueCustomers.length,
                uniqueCustomers,
                customers: uniqueCustomers.join(', ') || 'Walk-in Customer'
            };
        });
    }, [stocks, allSalesTransactions, dateInterval, customStartDate, customEndDate]);

    const totalDailySoldQty = productSellingHistoryData.reduce((sum, p) => Number(sum) + (Number(p.dailyQty) || 0), 0);
    const totalDailySoldAmount = productSellingHistoryData.reduce((sum, p) => Number(sum) + (Number(p.dailyAmount) || 0), 0);
    const totalWeeklySoldQty = productSellingHistoryData.reduce((sum, p) => Number(sum) + (Number(p.weeklyQty) || 0), 0);
    const totalWeeklySoldAmount = productSellingHistoryData.reduce((sum, p) => Number(sum) + (Number(p.weeklyAmount) || 0), 0);
    const totalIntervalSoldQty = productSellingHistoryData.reduce((sum, p) => Number(sum) + (Number(p.intervalQty) || 0), 0);
    const totalIntervalSoldAmount = productSellingHistoryData.reduce((sum, p) => Number(sum) + (Number(p.intervalAmount) || 0), 0);

    const filteredSellingHistory = productSellingHistoryData.filter(item => {
        // Stock Status filter
        if (stockStatusFilter === 'in_stock' && (item.current_stock <= item.minimum_stock || item.current_stock <= 0)) return false;
        if (stockStatusFilter === 'low_stock' && (item.current_stock > item.minimum_stock || item.current_stock <= 0)) return false;
        if (stockStatusFilter === 'out_of_stock' && item.current_stock > 0) return false;

        // Search Term filter
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            const matches = (
                (item.product_name || '').toLowerCase().includes(term) ||
                (item.product_id || '').toLowerCase().includes(term) ||
                (item.warehouse_name || '').toLowerCase().includes(term) ||
                (item.customers || '').toLowerCase().includes(term) ||
                item.uniqueCustomers.some(c => c.toLowerCase().includes(term))
            );
            if (!matches) return false;
        }

        return true;
    });

    const displayedSellingHistory = filteredSellingHistory.filter(item => 
        applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})
    );

    // Set default product for history when stock loads
    useEffect(() => {
        if (!selectedHistoryProductId && stocks.length > 0) {
            const timer = setTimeout(() => {
                setSelectedHistoryProductId(stocks[0].id.toString());
            }, 0);
            return () => clearTimeout(timer);
        }
    }, [stocks, selectedHistoryProductId]);

    // Fetch stock transaction history for the selected product
    const { data: dbHistory = [] } = useQuery({
        queryKey: ['stockHistory', selectedHistoryProductId],
        queryFn: () => stockService.getStockHistory(selectedHistoryProductId),
        enabled: !!selectedHistoryProductId
    });

    const movements = dbHistory.map(h => {
        const product = stocks.find(s => s.id === h.stock_id);
        return {
            movement_id: `MOV-${h.id}`,
            movement_type: h.type || 'in',
            movement_quantity: h.quantity || 0,
            movement_reason: h.type === 'in' ? 'Stock Inward / Reconciliation' : 'Stock Outward / Dispatch',
            reference_id: `REF-STK-${h.id}`,
            performed_by: 'Inventory Operator',
            movement_date: h.created_at ? h.created_at.split('T')[0] : '2026-05-08',
            product_name: product?.product_name || 'Stock Item'
        };
    });

    // Map DB Transfers
    const dbTransfers = reportsData?.transfers || [];
    const transfers = dbTransfers.map(t => {
        const product = stocks.find(s => s.id === t.stock_id);
        const fromWh = dbWarehouses.find(w => w.id === t.from_warehouse_id);
        const toWh = dbWarehouses.find(w => w.id === t.to_warehouse_id);
        return {
            transfer_id: `TRF-${t.id}`,
            product_name: t.product_name || product?.product_name || `Stock Item #${t.stock_id}`,
            qty: t.quantity || 0,
            from_warehouse: t.from_warehouse_name || fromWh?.name || 'Main Godown',
            to_warehouse: t.to_warehouse_name || toWh?.name || 'Shop Front',
            status: t.status || 'Completed',
            transfer_date: t.created_at ? t.created_at.split('T')[0] : '2026-05-08',
            reference: `REF-TRF-${t.id}`
        };
    });

    // Dynamic batches based on live stocks with perishable / expiry verification
    const batches = stocks.map((s) => {
        const isPerishable = Boolean(s.has_expiry || s.is_perishable || (s.expiry_date && s.expiry_date !== '2029-01-10'));
        return {
            batch_number: s.batch_number || s.product_id.replace('PROD-', 'BAT-'),
            product_name: s.product_name,
            category: s.category || '',
            manufacturing_date: isPerishable ? (s.manufacturing_date || 'N/A') : 'N/A',
            expiry_date: isPerishable ? s.expiry_date : null,
            batch_quantity: s.current_stock,
            has_expiry: isPerishable,
            is_perishable: isPerishable
        };
    });

    // Form inputs for Stock Adjustments
    const [adjustmentForm, setAdjustmentForm] = useState({
        product_id: '',
        adjustment_type: 'add', // 'add' or 'reduce'
        qty: '',
        reason: '',
        warehouse_name: 'Main Godown'
    });

    // Form inputs for Warehouse Transfers
    const [transferForm, setTransferForm] = useState({
        product_id: '',
        qty: '',
        from_warehouse_id: '',
        to_warehouse_id: '',
        reference: ''
    });

    // Map registered catalog products (Inventory -> Products) & dbStocks into a unified list for Stock Transfer
    const transferProductsList = React.useMemo(() => {
        const list = [];
        const seenIds = new Set();

        const resolveWarehouseInfo = (rawWhId, rawWhName, rawLoc) => {
            const candidates = [rawWhId, rawWhName, rawLoc].filter(Boolean).map(c => String(c).trim());
            for (const cand of candidates) {
                const found = (dbWarehouses || []).find(w => 
                    String(w.id) === cand || 
                    String(w.warehouse_id) === cand || 
                    (w.code && String(w.code).toLowerCase() === cand.toLowerCase()) || 
                    (w.name && String(w.name).toLowerCase() === cand.toLowerCase())
                );
                if (found) return found;
            }
            for (const cand of candidates) {
                const foundStock = (stocks || []).find(s => 
                    String(s.id) === cand || 
                    (s.warehouse_name && String(s.warehouse_name).toLowerCase() === cand.toLowerCase())
                );
                if (foundStock && foundStock.warehouse_name) {
                    const whFromStock = (dbWarehouses || []).find(w => String(w.name).toLowerCase() === foundStock.warehouse_name.toLowerCase());
                    if (whFromStock) return whFromStock;
                    return { id: cand, name: foundStock.warehouse_name, address: foundStock.warehouse_name };
                }
            }
            if (dbWarehouses && dbWarehouses.length > 0) {
                return dbWarehouses[0];
            }
            return null;
        };

        const safeProducts = Array.isArray(dbProducts) ? dbProducts : [];
        safeProducts.forEach(p => {
            if (p && p.id != null) {
                const idKey = `prod_${p.id}`;
                if (!seenIds.has(idKey)) {
                    seenIds.add(idKey);
                    const wh = resolveWarehouseInfo(p.warehouse_id, p.warehouse_name, p.warehouse || p.location);
                    const whId = wh ? String(wh.id) : (p.warehouse_id ? String(p.warehouse_id) : '');
                    const whName = wh ? wh.name : (p.warehouse_name || p.warehouse || 'Main Godown');
                    const whAddress = wh ? [wh.address, wh.location, wh.city].filter(Boolean).join(', ') : '';

                    list.push({
                        id: p.id,
                        unique_id: idKey,
                        product_id: p.sku || `PROD-${p.id}`,
                        name: p.name || p.product_name || `Product #${p.id}`,
                        sku: p.sku || 'N/A',
                        quantity: parseFloat(p.quantity) || 0,
                        available_stock: parseFloat(p.quantity) || 0,
                        purchase_price: parseFloat(p.purchase_price || p.unit_price || p.price || 0),
                        unit: p.unit || 'PCS',
                        warehouse_id: whId,
                        warehouse_name: whName,
                        warehouse_address: whAddress,
                        rack_number: p.rack_number || '',
                        shelf_number: p.shelf_number || ''
                    });
                }
            }
        });

        const safeStocks = Array.isArray(stocks) ? stocks : [];
        safeStocks.forEach(s => {
            if (s && s.id != null) {
                const idKey = `stk_${s.id}`;
                const nameMatches = list.some(item => item.name.toLowerCase() === (s.product_name || '').toLowerCase());
                if (!nameMatches && !seenIds.has(idKey)) {
                    seenIds.add(idKey);
                    const wh = resolveWarehouseInfo(s.id, s.warehouse_name, s.location || s.warehouse);
                    const whId = wh ? String(wh.id) : '';
                    const whName = wh ? wh.name : (s.warehouse_name || 'Main Godown');
                    const whAddress = wh ? [wh.address, wh.location, wh.city].filter(Boolean).join(', ') : '';

                    list.push({
                        id: s.id,
                        unique_id: idKey,
                        product_id: s.product_id || `PROD-${s.id}`,
                        name: s.product_name || `Stock Item #${s.id}`,
                        sku: s.product_id || 'N/A',
                        quantity: parseFloat(s.available_stock) || 0,
                        available_stock: parseFloat(s.available_stock) || 0,
                        purchase_price: parseFloat(s.average_cost) || 0,
                        unit: 'PCS',
                        warehouse_id: whId,
                        warehouse_name: whName,
                        warehouse_address: whAddress,
                        rack_number: s.rack_number || '',
                        shelf_number: s.shelf_number || ''
                    });
                }
            }
        });

        return list;
    }, [dbProducts, stocks, dbWarehouses]);

    // Initialize forms when product list and warehouses are available
    useEffect(() => {
        if (transferProductsList.length > 0) {
            setAdjustmentForm(prev => {
                if (!prev.product_id) return prev;
                const exists = transferProductsList.some(p => String(p.id) === String(prev.product_id));
                if (!exists) {
                    return { ...prev, product_id: '' };
                }
                return prev;
            });
        }
    }, [transferProductsList]);

    useEffect(() => {
        if (transferProductsList.length > 0) {
            setTransferForm(prev => {
                if (!prev.product_id) return prev;
                const exists = transferProductsList.some(p => String(p.id) === String(prev.product_id));
                if (!exists) {
                    return { ...prev, product_id: '' };
                }
                return prev;
            });
        }
    }, [transferProductsList]);

    const openTransferModal = (targetProduct = null) => {
        let prod = targetProduct;
        if (!prod && transferProductsList.length > 0) {
            prod = transferProductsList[0];
        }
        let fromWhId = '';
        if (prod) {
            fromWhId = prod.warehouse_id ? String(prod.warehouse_id) : '';
            if (fromWhId && !dbWarehouses.some(w => String(w.id) === String(fromWhId))) {
                const matched = dbWarehouses.find(w => 
                    String(w.name).toLowerCase() === String(prod.warehouse_name || '').toLowerCase()
                );
                if (matched) fromWhId = String(matched.id);
            }
        }
        if (!fromWhId && dbWarehouses.length > 0) {
            fromWhId = String(dbWarehouses[0].id);
        }
        const destWh = dbWarehouses.find(w => String(w.id) !== String(fromWhId));
        const toWhId = destWh ? String(destWh.id) : (dbWarehouses[1] ? String(dbWarehouses[1].id) : '');

        setTransferForm({
            product_id: prod ? String(prod.id) : '',
            from_warehouse_id: fromWhId,
            to_warehouse_id: toWhId,
            qty: '',
            reference: ''
        });
        setIsTransferModalOpen(true);
    };

    useEffect(() => {
        if (transferProductsList.length > 0 && dbWarehouses.length > 0) {
            setTransferForm(prev => {
                if (prev.product_id && prev.from_warehouse_id) return prev;
                const firstProd = transferProductsList[0];
                let fromWhId = firstProd?.warehouse_id ? String(firstProd.warehouse_id) : '';
                if (fromWhId && !dbWarehouses.some(w => String(w.id) === String(fromWhId))) {
                    const matched = dbWarehouses.find(w => 
                        String(w.name).toLowerCase() === String(firstProd?.warehouse_name || '').toLowerCase()
                    );
                    if (matched) fromWhId = String(matched.id);
                }
                if (!fromWhId && dbWarehouses.length > 0) {
                    fromWhId = String(dbWarehouses[0].id);
                }
                const destWh = dbWarehouses.find(w => String(w.id) !== String(fromWhId));
                const toWhId = destWh ? String(destWh.id) : (dbWarehouses[1] ? String(dbWarehouses[1].id) : '');
                return {
                    ...prev,
                    product_id: prev.product_id || String(firstProd?.id || ''),
                    from_warehouse_id: prev.from_warehouse_id || fromWhId,
                    to_warehouse_id: prev.to_warehouse_id || toWhId
                };
            });
        }
    }, [transferProductsList, dbWarehouses]);

    const adjustMutation = useMutation({
        mutationFn: ({ id, delta }) => stockService.adjustQuantity(id, delta),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['stockStats'] });
            queryClient.invalidateQueries({ queryKey: ['stockHistory'] });
            alert('Stock Adjustment audited & running ledger counts revalued successfully!');
            setIsAdjustmentModalOpen(false);
        }
    });

    const transferMutation = useMutation({
        mutationFn: ({ from_warehouse_id, to_warehouse_id, stock_id, qty, reference }) => 
            warehouseService.transferStock(from_warehouse_id, {
                from_warehouse_id,
                to_warehouse_id,
                stock_id,
                quantity: qty,
                reference
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
            queryClient.invalidateQueries({ queryKey: ['warehouseReports'] });
            queryClient.invalidateQueries({ queryKey: ['warehouses'] });
            queryClient.invalidateQueries({ queryKey: ['warehouseProducts'] });
            queryClient.invalidateQueries({ queryKey: ['warehouseTransfers'] });
            alert('Stock successfully moved between warehouse logs!');
            setIsTransferModalOpen(false);
        }
    });

    const handleSaveAdjustment = (e) => {
        e.preventDefault();
        const productIdStr = String(adjustmentForm.product_id || '');
        const adjustQty = parseFloat(adjustmentForm.qty) || 0;

        if (!productIdStr) {
            alert('Please select a product from the list to adjust stock counts.');
            return;
        }

        if (adjustQty <= 0) {
            alert('Please enter a valid adjustment quantity greater than 0.');
            return;
        }

        const selectedProd = transferProductsList.find(p => String(p.id) === productIdStr);
        const currentQty = selectedProd ? (parseFloat(selectedProd.quantity) || 0) : 0;

        if (adjustmentForm.adjustment_type === 'reduce' && adjustQty > currentQty) {
            alert(`Cannot reduce stock by ${adjustQty} ${selectedProd?.unit || 'units'} because only ${currentQty} ${selectedProd?.unit || 'units'} are available for "${selectedProd?.name || 'this product'}".`);
            return;
        }

        const delta = adjustmentForm.adjustment_type === 'add' ? adjustQty : -adjustQty;
        const stockId = parseInt(productIdStr);

        if (stockId) {
            adjustMutation.mutate({ id: stockId, delta });
        }
    };

    const handleSaveTransfer = (e) => {
        e.preventDefault();
        const productIdStr = String(transferForm.product_id || '');
        const transQty = parseFloat(transferForm.qty) || 0;
        const fromWhId = String(transferForm.from_warehouse_id || '');
        const toWhId = String(transferForm.to_warehouse_id || '');

        // 0. Product Selection Validation
        if (!productIdStr) {
            alert('Please select a product from the list to initiate stock transfer.');
            return;
        }

        // 1. Warehouse Validation: From Warehouse != To Warehouse
        if (fromWhId && toWhId && fromWhId.trim().toLowerCase() === toWhId.trim().toLowerCase()) {
            alert('Source (From) and Destination (To) warehouses must be different. Please select a different destination warehouse.');
            return;
        }

        // 2. Stock Validation: Cannot transfer > available stock
        const selectedProd = transferProductsList.find(p => String(p.id) === productIdStr);
        const availableQty = selectedProd ? (parseFloat(selectedProd.quantity) || 0) : 0;

        if (transQty <= 0) {
            alert('Please enter a valid transfer quantity greater than 0.');
            return;
        }

        if (transQty > availableQty) {
            alert(`Insufficient stock! Cannot transfer ${transQty} ${selectedProd?.unit || 'units'} because only ${availableQty} ${selectedProd?.unit || 'units'} are available for "${selectedProd?.name || 'this product'}".`);
            return;
        }

        if (fromWhId && toWhId && productIdStr) {
            transferMutation.mutate({
                from_warehouse_id: fromWhId,
                to_warehouse_id: toWhId,
                stock_id: productIdStr,
                qty: transQty,
                reference: transferForm.reference?.trim() || `TRF-${Date.now().toString().slice(-6)}`
            });
        } else {
            alert('Please select both Source and Destination warehouses.');
        }
    };

    const filteredStocks = stocks.filter(st => 
        st.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        st.warehouse_name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Compute live inventory valuations
    const totalInventoryValue = stocks.reduce((sum, s) => sum + (s.current_stock * (s.average_cost || 0)), 0);
    const lowStockAlertsCount = stocks.filter(s => {
        const threshold = parseFloat(s.reorder_level ?? s.min_stock ?? s.low_stock_threshold ?? 5) || 5;
        return (parseFloat(s.current_stock) || 0) <= threshold;
    }).length;
    const activeInTransitTransfers = transfers.filter(t => t.status === 'In Transit' || t.status === 'Pending' || t.status === 'Dispatched');
    const totalInTransitQty = activeInTransitTransfers.reduce((sum, t) => sum + (parseFloat(t.qty) || 0), 0);

    return (
        <div style={{ padding: '1.25rem 2rem', background: '#F8FAFC', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
                        <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)' }}>
                            <Layers size={20} />
                        </div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', margin: 0, letterSpacing: '-0.02em' }}>Stock & Inventory Valuation</h1>
                    </div>
                    <p style={{ color: '#64748B', fontSize: '0.85rem', fontWeight: '500', margin: 0 }}>Real-time inventory engine, multi-warehouse branch transfers, batch expiries, FIFO valuation, and reorder levels.</p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button 
                        onClick={() => setIsAdjustmentModalOpen(true)}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1rem', borderRadius: '10px', background: 'white', color: '#EC4899', border: '1px solid #FCE7F3', fontWeight: '750', fontSize: '0.85rem', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}
                    >
                        <Sliders size={15} /> Adjust Stock Counts
                    </button>
                    <button 
                        onClick={() => openTransferModal()}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1rem', borderRadius: '10px', background: 'white', color: '#3B82F6', border: '1px solid #DBEAFE', fontWeight: '750', fontSize: '0.85rem', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}
                    >
                        <ArrowRightLeft size={15} /> Warehouse Transfer
                    </button>
                </div>
            </div>

            {/* Live Metrics Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.85rem', marginBottom: '1rem' }}>
                {[
                    { label: 'Total Valuation (Cost)', value: formatCurrency(Math.round(totalInventoryValue)), icon: DollarSign, color: '#EC4899', bg: '#FDF2F8' },
                    { label: 'Low Stock Alerts', value: `${lowStockAlertsCount} Items`, icon: AlertTriangle, color: '#EF4444', bg: '#FEF2F2' },
                    { label: 'Warehouses Registered', value: `${dbWarehouses.length} Active`, icon: Warehouse, color: '#3B82F6', bg: '#EFF6FF' },
                    { label: 'Dynamic In-Transit', value: `${totalInTransitQty} pcs (${activeInTransitTransfers.length} Active)`, icon: Activity, color: '#8B5CF6', bg: '#F5F3FF' }
                ].map((stat, idx) => (
                    <div key={idx} className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'white', padding: '0.85rem 1.15rem', borderRadius: '14px', border: '1px solid #E2E8F0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)', cursor: 'default' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: 0 }}>
                            <p style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.03em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{stat.label}</p>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: '#0F172A', letterSpacing: '-0.02em', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={String(stat.value)}>{stat.value}</h3>
                        </div>
                        <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color, flexShrink: 0 }}>
                            <stat.icon size={18} />
                        </div>
                    </div>
                ))}
            </div>

            {/* Tab Swappers */}
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.75rem' }}>
                {[
                    { 
                        id: 'registry', 
                        label: 'Stock Registry & Valuation', 
                        icon: Layers, 
                        gradient: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', 
                        shadowColor: 'rgba(236, 72, 153, 0.15)',
                        description: 'Shows your products, available stock, and the value/cost of your inventory.',
                        example: '50 units × ₹100 cost = ₹5,000 stock value.'
                    },
                    { 
                        id: 'warehouse', 
                        label: 'Warehouse Transfers', 
                        icon: Warehouse, 
                        gradient: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)', 
                        shadowColor: 'rgba(139, 92, 246, 0.15)',
                        description: 'Used to move products from one warehouse to another.',
                        example: 'Main Warehouse → Chennai Branch: 10 units.'
                    },
                    { 
                        id: 'batch', 
                        label: 'Batches & Expiries', 
                        icon: Calendar, 
                        gradient: 'linear-gradient(135deg, #10B981 0%, #047857 100%)', 
                        shadowColor: 'rgba(16, 185, 129, 0.15)',
                        description: 'Used for products that have batches and expiry dates, especially food, medicine, cosmetics, etc.',
                        example: 'Milk Batch B102 → Expiry: 20-08-2026.'
                    },
                    { 
                        id: 'selling_history', 
                        label: 'Product Detail & Daily Selling History', 
                        icon: BarChartIcon, 
                        gradient: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)', 
                        shadowColor: 'rgba(37, 99, 235, 0.15)',
                        description: 'Product starting quantity, current stock, daily & weekly sales breakdown, and customer purchase records.',
                        example: 'iPhone 15: Sold 3 units today (₹2,40,000) • 5 Customers.'
                    }
                ].map(tab => (
                    <button 
                        key={tab.id}
                        onClick={() => {
                            setActiveTab(tab.id);
                            setColFilters({});
                        }}
                        title={`${tab.description}\nExample: ${tab.example}`}
                        style={{ 
                            padding: '0.5rem 1rem', borderRadius: '8px', 
                            background: activeTab === tab.id ? tab.gradient : 'white', 
                            color: activeTab === tab.id ? 'white' : '#64748B',
                            border: '1px solid #E2E8F0', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: '0.4rem',
                            boxShadow: activeTab === tab.id ? `0 4px 10px ${tab.shadowColor}` : 'none'
                        }}
                    >
                        <tab.icon size={16} /> {tab.label}
                    </button>
                ))}
            </div>

            {/* Active Tab Info Description Banner */}
            {(() => {
                const tabDescriptions = {
                    registry: {
                        desc: "Shows your products, available stock, and the value/cost of your inventory.",
                        example: "50 units × ₹100 cost = ₹5,000 stock value."
                    },
                    movement: {
                        desc: "Shows the history of stock coming in and going out.\nInward = stock added/purchased. Outward = stock sold/removed.",
                        example: "Purchase +20 units, Sale −5 units."
                    },
                    warehouse: {
                        desc: "Used to move products from one warehouse to another.",
                        example: "Main Warehouse → Chennai Branch: 10 units."
                    },
                    batch: {
                        desc: "Used for products that have batches and expiry dates, especially food, medicine, cosmetics, etc.",
                        example: "Milk Batch B102 → Expiry: 20-08-2026."
                    },
                    selling_history: {
                        desc: "Track product starting stock, current stock, daily & weekly sales performance and customer purchase records.",
                        example: "iPhone 15: Sold 3 units today (₹2,40,000) • 5 Customers."
                    }
                };
                const current = tabDescriptions[activeTab];
                if (!current) return null;
                return (
                    <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '0.65rem 1rem', marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
                        <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: '500', lineHeight: 1.4 }}>
                            {current.desc.split('\n').map((line, idx) => (
                                <div key={idx}>{line}</div>
                            ))}
                        </div>
                        <div style={{ background: '#F8FAFC', border: '1px solid #F1F5F9', padding: '0.35rem 0.75rem', borderRadius: '8px', fontSize: '0.78rem', color: '#0F172A', fontWeight: '600', flexShrink: 0 }}>
                            <span style={{ color: '#64748B', fontWeight: '700' }}>Example:</span> {current.example}
                        </div>
                    </div>
                );
            })()}
            
            {/* Central Auto-Scrolling Frame */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>

            {/* Tab 1: Stock Registry */}
            {activeTab === 'registry' && (
                <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                    <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC' }}>
                        <div style={{ position: 'relative', width: '400px' }}>
                            <Search size={20} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input 
                                type="text" 
                                placeholder="Search products or locations..." 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{ width: '100%', padding: '0.85rem 1rem 0.85rem 3.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', outline: 'none' }}
                            />
                        </div>
                    </div>

                    <div style={{ overflowX: 'auto', overflowY: 'auto', maxHeight: 'calc(100vh - 280px)', minHeight: '380px', padding: '0 1rem 1rem 1rem' }}>
                        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left' }}>
                            <FilterableTableHead columns={[
        { key: 'product_name', label: 'Product Description', placeholder: 'Name' },
        { key: 'warehouse', label: 'Warehouse Location', placeholder: 'Location' },
        { key: 'current_stock', label: 'Current Stock', placeholder: 'e.g. 100' },
        { key: 'damaged', label: 'Damaged / Expired', placeholder: 'e.g. 5' },
        { key: 'avg_cost', label: 'Avg Cost', placeholder: 'e.g. 500' },
        { key: 'valuation', label: 'Total Valuation', placeholder: 'e.g. 50000' }
    ]} onFilterChange={setColFilters} />
                            <tbody>
                                {filteredStocks
                                    .map(st => ({
                                        ...st,
                                        avg_cost: st.average_cost || 0,
                                        valuation: Math.round(st.current_stock * (st.average_cost || 0))
                                    }))
                                    .filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {}))
                                    .map((st) => {
                                    const valuation = st.valuation;
                                    return (
                                        <tr 
                                            key={st.stock_id} 
                                            onClick={() => {
                                                const targetId = st.id || st.product_id || st.stock_id;
                                                navigate(`/inventory/stock/${targetId}`, { state: { stockItem: st } });
                                            }} 
                                            style={{ borderBottom: '1px solid #F8FAFC', cursor: 'pointer', transition: 'background 0.15s' }} 
                                            onMouseEnter={e => e.currentTarget.style.background='#F8FAFC'} 
                                            onMouseLeave={e => e.currentTarget.style.background='white'}
                                        >
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                <p style={{ fontWeight: '800', color: '#1E293B', fontSize: '0.95rem' }}>{st.product_name}</p>
                                                <span style={{ fontSize: '0.8rem', color: '#64748B' }}>Product ID: {st.product_id}</span>
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                    <MapPin size={14} style={{ color: st.is_damaged_facility ? '#EF4444' : '#64748B' }} />
                                                    <span style={{ fontWeight: '700', color: st.is_damaged_facility ? '#EF4444' : '#475569' }}>{st.warehouse_name} ({st.rack_number})</span>
                                                </div>
                                                {st.is_damaged_facility && (
                                                    <span style={{ fontSize: '0.68rem', background: '#FEF2F2', color: '#DC2626', padding: '2px 6px', borderRadius: '4px', fontWeight: '850', display: 'inline-block', marginTop: '2px' }}>
                                                        ⚠️ DAMAGED GODOWN (EXCLUDED FROM SELLABLE STOCK)
                                                    </span>
                                                )}
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem', fontWeight: '750', color: '#1E293B' }}>{st.current_stock} pcs</td>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                <span style={{ color: '#EF4444', fontWeight: '700' }}>{st.damaged_stock} Dmg</span> / <span style={{ color: '#B45309', fontWeight: '700' }}>{st.expired_stock || 0} Exp</span>
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem', fontWeight: '600', color: '#475569' }}>{formatCurrency(st.average_cost)}</td>
                                            <td style={{ padding: '1.5rem 2rem', fontWeight: '850', color: '#064E3B' }}>{formatCurrency(valuation)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Tab 2: Stock Movements Logs */}
            {activeTab === 'movement' && (
                <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', padding: '2.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                        <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Stock Inward / Outward running ledger</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <span style={{ fontSize: '0.85rem', fontWeight: '750', color: '#475569' }}>Select Product:</span>
                            <select 
                                value={selectedHistoryProductId} 
                                onChange={(e) => setSelectedHistoryProductId(e.target.value)} 
                                style={{ padding: '0.5rem 1rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '700', color: '#1E293B' }}
                            >
                                {stocks.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map(s => <option key={s.id} value={s.id}>{s.product_name}</option>)}
                            </select>
                        </div>
                    </div>
                    <div style={{ overflowX: 'auto', overflowY: 'auto', maxHeight: 'calc(100vh - 280px)', minHeight: '380px' }}>
                        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left' }}>
                            <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC' }}>
                                <tr style={{ borderBottom: '1px solid #E2E8F0', background: '#F8FAFC' }}>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Movement ID</th>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Date</th>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Product Description</th>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Type</th>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Qty Moved</th>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Reason / Doc ref</th>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Performed By</th>
                                </tr>
                            </thead>
                        <tbody>
                            {movements.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((move) => (
                                <tr key={move.movement_id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                    <td style={{ padding: '1rem', fontWeight: '750' }}>{move.movement_id}</td>
                                    <td style={{ padding: '1rem', color: '#64748B' }}>{move.movement_date}</td>
                                    <td style={{ padding: '1rem', fontWeight: '700' }}>{move.product_name}</td>
                                    <td style={{ padding: '1rem' }}>
                                        <span style={{ 
                                            display: 'inline-flex', padding: '0.25rem 0.5rem', borderRadius: '6px',
                                            background: move.movement_type === 'in' ? '#ECFDF5' : (move.movement_type === 'out' ? '#FEF2F2' : '#EFF6FF'),
                                            color: move.movement_type === 'in' ? '#10B981' : (move.movement_type === 'out' ? '#EF4444' : '#3B82F6'),
                                            fontSize: '0.75rem', fontWeight: '800'
                                        }}>{move.movement_type.toUpperCase()}</span>
                                    </td>
                                    <td style={{ padding: '1rem', fontWeight: '800' }}>{move.movement_quantity} pcs</td>
                                    <td style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>{move.movement_reason} ({move.reference_id})</td>
                                    <td style={{ padding: '1rem', color: '#64748B' }}>{move.performed_by}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    </div>
                </div>
            )}

            {/* Tab 3: Warehouse transfers */}
            {activeTab === 'warehouse' && (
                <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', padding: '2.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                        <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Warehouse Branch transfers</h3>
                        <button 
                            onClick={() => openTransferModal()} 
                            style={{ padding: '0.5rem 1rem', borderRadius: '10px', background: '#1B6B3A', color: 'white', border: 'none', fontWeight: '700', cursor: 'pointer' }}
                        >
                            + Transfer Stock
                        </button>
                    </div>
                    <div style={{ overflowX: 'auto', overflowY: 'auto', maxHeight: 'calc(100vh - 280px)', minHeight: '380px' }}>
                        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left' }}>
                            <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC' }}>
                                <tr style={{ borderBottom: '1px solid #E2E8F0', background: '#F8FAFC' }}>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Transfer ID</th>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Product Description</th>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>From Warehouse</th>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>To Warehouse</th>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Qty Transferred</th>
                                    <th style={{ position: 'sticky', top: 0, zIndex: 10, background: '#F8FAFC', padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Status</th>
                                </tr>
                            </thead>
                        <tbody>
                            {transfers.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((trf) => (
                                <tr key={trf.transfer_id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                    <td style={{ padding: '1rem', fontWeight: '750' }}>{trf.transfer_id}</td>
                                    <td style={{ padding: '1rem', fontWeight: '700' }}>{trf.product_name}</td>
                                    <td style={{ padding: '1rem' }}>{trf.from_warehouse}</td>
                                    <td style={{ padding: '1rem' }}>{trf.to_warehouse}</td>
                                    <td style={{ padding: '1rem', fontWeight: '800' }}>{trf.qty} pcs</td>
                                    <td style={{ padding: '1rem' }}>
                                        <span style={{ 
                                            padding: '0.25rem 0.6rem', 
                                            borderRadius: '6px', 
                                            background: trf.status === 'Completed' ? '#ECFDF5' : '#FEF3C7', 
                                            color: trf.status === 'Completed' ? '#10B981' : '#B45309', 
                                            fontWeight: '800', 
                                            fontSize: '0.75rem',
                                            border: trf.status === 'Completed' ? '1px solid #A7F3D0' : '1px solid #FDE68A'
                                        }}>
                                            {trf.status.toUpperCase()}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    </div>
                </div>
            )}

            {/* Tab 4: Batches & Expiry Dates */}
            {activeTab === 'batch' && (
                <BatchesExpiriesTab batches={batches} />
            )}

            {/* Tab: Product Detail & Daily Selling History */}
            {activeTab === 'selling_history' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {/* 3-Metric Summary Header */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem' }}>
                        <div style={{ background: 'white', padding: '1.25rem 1.5rem', borderRadius: '20px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                            <div>
                                <p style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Tracked Catalog Items</p>
                                <h3 style={{ fontSize: '1.6rem', fontWeight: '900', color: '#0F172A', margin: '0.2rem 0 0 0', letterSpacing: '-0.02em' }}>{displayedSellingHistory.length} Products</h3>
                            </div>
                            <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563EB', flexShrink: 0 }}>
                                <Layers size={22} />
                            </div>
                        </div>

                        <div style={{ background: 'white', padding: '1.25rem 1.5rem', borderRadius: '20px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                            <div>
                                <p style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                    {dateInterval === 'today' ? 'Daily Sold Volume (Today)' : `Selected Interval (${dateInterval === '7days' ? 'Last 7 Days' : dateInterval === '30days' ? 'Last 30 Days' : dateInterval === 'all' ? 'All Time' : 'Custom Period'})`}
                                </p>
                                <h3 style={{ fontSize: '1.6rem', fontWeight: '900', color: '#16A34A', margin: '0.2rem 0 0 0', letterSpacing: '-0.02em' }}>
                                    {dateInterval === 'today' ? totalDailySoldQty : totalIntervalSoldQty} Units <span style={{ fontSize: '1rem', fontWeight: '700', color: '#059669' }}>({formatCurrency(dateInterval === 'today' ? totalDailySoldAmount : totalIntervalSoldAmount)})</span>
                                </h3>
                            </div>
                            <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16A34A', flexShrink: 0 }}>
                                <TrendingUp size={22} />
                            </div>
                        </div>

                        <div style={{ background: 'white', padding: '1.25rem 1.5rem', borderRadius: '20px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                            <div>
                                <p style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Weekly Sold Volume (7 Days)</p>
                                <h3 style={{ fontSize: '1.6rem', fontWeight: '900', color: '#2563EB', margin: '0.2rem 0 0 0', letterSpacing: '-0.02em' }}>
                                    {totalWeeklySoldQty} Units <span style={{ fontSize: '1rem', fontWeight: '700', color: '#1D4ED8' }}>({formatCurrency(totalWeeklySoldAmount)})</span>
                                </h3>
                            </div>
                            <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#DBEAFE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563EB', flexShrink: 0 }}>
                                <ShoppingBag size={22} />
                            </div>
                        </div>
                    </div>

                    {/* Table Card */}
                    <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                        {/* Toolbar: Search and Customize View button */}
                        <div style={{ padding: '1.25rem 2rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC', flexWrap: 'wrap', gap: '1rem' }}>
                            <div style={{ position: 'relative', width: '380px', maxWidth: '100%' }}>
                                <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                                <input 
                                    type="text" 
                                    placeholder="Search product details or customer..." 
                                    value={searchTerm} 
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    style={{ width: '100%', padding: '0.65rem 1rem 0.65rem 2.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', background: 'white' }}
                                />
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', position: 'relative' }}>
                                <span style={{ fontSize: '0.78rem', color: '#475569', fontWeight: '700', background: '#F1F5F9', padding: '0.45rem 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                                    📅 Interval: <strong style={{ color: '#0F172A' }}>{dateInterval === 'today' ? 'Today' : dateInterval === '7days' ? 'Last 7 Days' : dateInterval === '30days' ? 'Last 30 Days' : dateInterval === 'all' ? 'All Time' : `${customStartDate || 'Start'} to ${customEndDate || 'End'}`}</strong>
                                </span>

                                {/* Customize View (⚙️) Button */}
                                <button
                                    onClick={() => setIsCustomizeViewOpen(!isCustomizeViewOpen)}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.45rem',
                                        padding: '0.55rem 1.1rem',
                                        borderRadius: '12px',
                                        background: isCustomizeViewOpen ? '#064E3B' : 'white',
                                        color: isCustomizeViewOpen ? 'white' : '#064E3B',
                                        border: '1px solid #DCF2E4',
                                        fontSize: '0.82rem',
                                        fontWeight: '800',
                                        cursor: 'pointer',
                                        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.04)',
                                        transition: 'all 0.2s ease'
                                    }}
                                >
                                    <span>⚙️</span> Customize View
                                </button>

                                {/* Customize View Popover */}
                                {isCustomizeViewOpen && (
                                    <div style={{
                                        position: 'absolute',
                                        top: 'calc(100% + 8px)',
                                        right: 0,
                                        width: '340px',
                                        background: 'white',
                                        borderRadius: '20px',
                                        border: '1px solid #CBD5E1',
                                        boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15), 0 8px 10px -6px rgba(0,0,0,0.1)',
                                        padding: '1.25rem',
                                        zIndex: 100,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '1rem'
                                    }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.6rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                <span style={{ fontSize: '1rem' }}>⚙️</span>
                                                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: '850', color: '#0F172A' }}>Customize View & Filters</h4>
                                            </div>
                                            <button onClick={() => setIsCustomizeViewOpen(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8' }}><X size={16} /></button>
                                        </div>

                                        {/* Date Interval Presets */}
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                            <label style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Time Interval</label>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.35rem' }}>
                                                {[
                                                    { id: 'today', label: 'Today' },
                                                    { id: '7days', label: '7 Days' },
                                                    { id: '30days', label: '30 Days' },
                                                    { id: 'all', label: 'All Time' },
                                                    { id: 'custom', label: 'Custom' }
                                                ].map(preset => (
                                                    <button
                                                        key={preset.id}
                                                        type="button"
                                                        onClick={() => setDateInterval(preset.id)}
                                                        style={{
                                                            padding: '0.45rem 0.3rem',
                                                            borderRadius: '8px',
                                                            border: dateInterval === preset.id ? '2px solid #2563EB' : '1px solid #E2E8F0',
                                                            background: dateInterval === preset.id ? '#EFF6FF' : 'white',
                                                            color: dateInterval === preset.id ? '#1D4ED8' : '#475569',
                                                            fontWeight: '800',
                                                            fontSize: '0.75rem',
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        {preset.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {dateInterval === 'custom' && (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', background: '#F8FAFC', padding: '0.75rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '750', color: '#475569', marginBottom: '0.2rem' }}>Start Date</label>
                                                    <input 
                                                        type="date" 
                                                        value={customStartDate} 
                                                        onChange={(e) => setCustomStartDate(e.target.value)} 
                                                        style={{ width: '100%', padding: '0.4rem 0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.78rem', background: 'white' }}
                                                    />
                                                </div>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '750', color: '#475569', marginBottom: '0.2rem' }}>End Date</label>
                                                    <input 
                                                        type="date" 
                                                        value={customEndDate} 
                                                        onChange={(e) => setCustomEndDate(e.target.value)} 
                                                        style={{ width: '100%', padding: '0.4rem 0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.78rem', background: 'white' }}
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        {/* Stock Status Filter */}
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                            <label style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Filter Stock Status</label>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.35rem' }}>
                                                {[
                                                    { id: 'all', label: 'All Items' },
                                                    { id: 'in_stock', label: 'In Stock' },
                                                    { id: 'low_stock', label: 'Low Stock' },
                                                    { id: 'out_of_stock', label: 'Out of Stock' }
                                                ].map(opt => (
                                                    <button
                                                        key={opt.id}
                                                        type="button"
                                                        onClick={() => setStockStatusFilter(opt.id)}
                                                        style={{
                                                            padding: '0.4rem',
                                                            borderRadius: '8px',
                                                            border: stockStatusFilter === opt.id ? '2px solid #064E3B' : '1px solid #E2E8F0',
                                                            background: stockStatusFilter === opt.id ? '#F0FDF4' : 'white',
                                                            color: stockStatusFilter === opt.id ? '#064E3B' : '#64748B',
                                                            fontWeight: '750',
                                                            fontSize: '0.75rem',
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        {opt.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Column Visibility Toggles */}
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                            <label style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Visible Columns</label>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', background: '#F8FAFC', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                                                {[
                                                    { key: 'starting_quantity', label: 'Starting Quantity' },
                                                    { key: 'current_stock', label: 'Current Stock' },
                                                    { key: 'daily_sales', label: 'Daily Sales (Qty / ₹)' },
                                                    { key: 'weekly_sales', label: 'Weekly Sales (Qty / ₹)' },
                                                    { key: 'customers', label: 'Customers' }
                                                ].map(col => (
                                                    <label key={col.key} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.78rem', fontWeight: '600', color: '#334155', cursor: 'pointer' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={visibleColumns[col.key]}
                                                            onChange={(e) => setVisibleColumns(prev => ({ ...prev, [col.key]: e.target.checked }))}
                                                            style={{ accentColor: '#064E3B', width: '15px', height: '15px', cursor: 'pointer' }}
                                                        />
                                                        {col.label}
                                                    </label>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Action Buttons: Reset & Apply */}
                                        <div style={{ display: 'flex', gap: '0.5rem', paddingTop: '0.2rem' }}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setDateInterval('7days');
                                                    setCustomStartDate('');
                                                    setCustomEndDate('');
                                                    setStockStatusFilter('all');
                                                    setVisibleColumns({
                                                        starting_quantity: true,
                                                        current_stock: true,
                                                        daily_sales: true,
                                                        weekly_sales: true,
                                                        customers: true
                                                    });
                                                }}
                                                style={{
                                                    flex: 1,
                                                    padding: '0.55rem',
                                                    borderRadius: '10px',
                                                    background: '#F1F5F9',
                                                    color: '#475569',
                                                    border: '1px solid #CBD5E1',
                                                    fontSize: '0.78rem',
                                                    fontWeight: '750',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                Reset Default
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setIsCustomizeViewOpen(false)}
                                                style={{
                                                    flex: 1,
                                                    padding: '0.55rem',
                                                    borderRadius: '10px',
                                                    background: '#064E3B',
                                                    color: 'white',
                                                    border: 'none',
                                                    fontSize: '0.78rem',
                                                    fontWeight: '800',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                Done
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Table */}
                        <div style={{ overflowX: 'auto', overflowY: 'auto', maxHeight: 'calc(100vh - 300px)', minHeight: '380px' }}>
                            <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left' }}>
                                <FilterableTableHead columns={[
                                    { key: 'product_name', label: 'PRODUCT DETAILS', placeholder: 'Name/SKU' },
                                    ...(visibleColumns.starting_quantity ? [{ key: 'starting_quantity', label: 'STARTING QUANTITY', placeholder: 'Qty' }] : []),
                                    ...(visibleColumns.current_stock ? [{ key: 'current_stock', label: 'CURRENT STOCK', placeholder: 'Stock' }] : []),
                                    ...(visibleColumns.daily_sales ? [{ key: 'daily_sales', label: 'DAILY SALES (QTY / ₹)', placeholder: 'Qty / ₹' }] : []),
                                    ...(visibleColumns.weekly_sales ? [{ key: 'weekly_sales', label: 'WEEKLY SALES (QTY / ₹)', placeholder: 'Qty / ₹' }] : []),
                                    ...(visibleColumns.customers ? [{ key: 'customers', label: 'CUSTOMERS', placeholder: 'Customer' }] : [])
                                ]} onFilterChange={setColFilters} />
                                <tbody>
                                    {displayedSellingHistory.map((item) => (
                                        <tr key={item.id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                            {/* 1. PRODUCT DETAILS */}
                                            <td style={{ padding: '1.25rem 1.75rem' }}>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                                    <p style={{ fontWeight: '800', color: '#0F172A', fontSize: '0.92rem', margin: 0 }}>
                                                        {item.product_name}
                                                    </p>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: '#64748B' }}>
                                                        <span>SKU: <strong style={{ color: '#475569' }}>{item.product_id}</strong></span>
                                                        <span>•</span>
                                                        <span>Rate: <strong style={{ color: '#1B6B3A' }}>{formatCurrency(item.selling_value || item.purchase_cost)}</strong></span>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* 2. STARTING QUANTITY */}
                                            {visibleColumns.starting_quantity && (
                                                <td style={{ padding: '1.25rem 1.75rem' }}>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                                                        <span style={{ fontWeight: '850', color: '#1E293B', fontSize: '0.9rem' }}>
                                                            {item.starting_quantity} Units
                                                        </span>
                                                        <span style={{ fontSize: '0.72rem', color: '#94A3B8', fontWeight: '600' }}>Initial Setup Stock</span>
                                                    </div>
                                                </td>
                                            )}

                                            {/* 3. CURRENT STOCK */}
                                            {visibleColumns.current_stock && (
                                                <td style={{ padding: '1.25rem 1.75rem' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <span style={{ fontWeight: '850', color: item.current_stock <= 0 ? '#EF4444' : item.current_stock <= item.minimum_stock ? '#F59E0B' : '#0F172A', fontSize: '0.95rem' }}>
                                                            {item.current_stock}
                                                        </span>
                                                        <span style={{
                                                            padding: '0.2rem 0.55rem',
                                                            borderRadius: '6px',
                                                            fontSize: '0.72rem',
                                                            fontWeight: '800',
                                                            background: item.current_stock <= 0 ? '#FEF2F2' : item.current_stock <= item.minimum_stock ? '#FFFBEB' : '#F0FDF4',
                                                            color: item.current_stock <= 0 ? '#EF4444' : item.current_stock <= item.minimum_stock ? '#D97706' : '#16A34A',
                                                            border: item.current_stock <= 0 ? '1px solid #FECACA' : item.current_stock <= item.minimum_stock ? '1px solid #FDE68A' : '1px solid #BBF7D0'
                                                        }}>
                                                            {item.current_stock <= 0 ? 'Out of Stock' : item.current_stock <= item.minimum_stock ? 'Low Stock' : 'In Stock'}
                                                        </span>
                                                    </div>
                                                </td>
                                            )}

                                            {/* 4. DAILY SALES (QTY / ₹) */}
                                            {visibleColumns.daily_sales && (
                                                <td style={{ padding: '1.25rem 1.75rem' }}>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                                                        <span style={{ fontWeight: '850', color: item.dailyQty > 0 ? '#16A34A' : '#64748B', fontSize: '0.9rem' }}>
                                                            {item.dailyQty} Units
                                                        </span>
                                                        <span style={{ fontSize: '0.78rem', color: item.dailyAmount > 0 ? '#15803D' : '#94A3B8', fontWeight: '700' }}>
                                                            {formatCurrency(item.dailyAmount)}
                                                        </span>
                                                    </div>
                                                </td>
                                            )}

                                            {/* 5. WEEKLY SALES (QTY / ₹) */}
                                            {visibleColumns.weekly_sales && (
                                                <td style={{ padding: '1.25rem 1.75rem' }}>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                                                        <span style={{ fontWeight: '850', color: item.weeklyQty > 0 ? '#2563EB' : '#64748B', fontSize: '0.9rem' }}>
                                                            {item.weeklyQty} Units
                                                        </span>
                                                        <span style={{ fontSize: '0.78rem', color: item.weeklyAmount > 0 ? '#1D4ED8' : '#94A3B8', fontWeight: '700' }}>
                                                            {formatCurrency(item.weeklyAmount)}
                                                        </span>
                                                    </div>
                                                </td>
                                            )}

                                            {/* 6. CUSTOMERS */}
                                            {visibleColumns.customers && (
                                                <td style={{ padding: '1.25rem 1.75rem' }}>
                                                    <button
                                                        onClick={() => setCustomerListModal({ product: item, purchases: item.purchases })}
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '0.4rem',
                                                            padding: '0.45rem 0.85rem',
                                                            borderRadius: '8px',
                                                            background: item.customerCount > 0 ? '#EFF6FF' : '#F8FAFC',
                                                            border: item.customerCount > 0 ? '1px solid #BFDBFE' : '1px solid #E2E8F0',
                                                            color: item.customerCount > 0 ? '#1D4ED8' : '#64748B',
                                                            fontSize: '0.78rem',
                                                            fontWeight: '750',
                                                            cursor: 'pointer',
                                                            transition: 'all 0.15s ease'
                                                        }}
                                                        onMouseOver={(e) => {
                                                            if (item.customerCount > 0) e.currentTarget.style.background = '#DBEAFE';
                                                        }}
                                                        onMouseOut={(e) => {
                                                            if (item.customerCount > 0) e.currentTarget.style.background = '#EFF6FF';
                                                        }}
                                                    >
                                                        <Users size={14} /> View Customers ({item.customerCount})
                                                    </button>
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                    {displayedSellingHistory.length === 0 && (
                                        <tr>
                                            <td colSpan={6} style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#94A3B8', fontWeight: '600' }}>
                                                No products found matching your search or filters.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
            </div>

            {/* Customer List Modal */}
            {customerListModal && (() => {
                const deduplicatedPurchases = deduplicateSalesTransactions(customerListModal.purchases || []);
                const uniqueCusts = new Set(deduplicatedPurchases.map(p => (p.customerName || 'Walk-in Customer').trim().toLowerCase()));
                const totalUnits = deduplicatedPurchases.reduce((s, p) => s + (parseFloat(p.quantity) || 1), 0);
                const totalRev = deduplicatedPurchases.reduce((s, p) => s + (parseFloat(p.total) || ((parseFloat(p.price) || 0) * (parseFloat(p.quantity) || 1))), 0);

                return (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                        <div style={{ background: 'white', width: '100%', maxWidth: '750px', maxHeight: '85vh', borderRadius: '28px', padding: '2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '1.25rem', overflow: 'hidden' }}>
                            {/* Header */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                                        <span style={{ fontSize: '1.25rem' }}>👥</span>
                                        <h3 style={{ fontSize: '1.3rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Customer Purchase History</h3>
                                    </div>
                                    <p style={{ color: '#64748B', fontSize: '0.85rem', margin: 0 }}>
                                        Buyers of <strong>{customerListModal.product.product_name}</strong> (SKU: {customerListModal.product.product_id})
                                    </p>
                                </div>
                                <button 
                                    onClick={() => setCustomerListModal(null)} 
                                    style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '12px', cursor: 'pointer', color: '#64748B' }}
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            {/* Quick summary strip */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', background: '#F8FAFC', padding: '0.85rem 1.25rem', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                                <div>
                                    <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: '800', textTransform: 'uppercase' }}>Total Buyers</span>
                                    <h4 style={{ margin: '0.15rem 0 0 0', fontSize: '1.1rem', fontWeight: '850', color: '#0F172A' }}>{uniqueCusts.size} Customers</h4>
                                </div>
                                <div>
                                    <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: '800', textTransform: 'uppercase' }}>Total Sold</span>
                                    <h4 style={{ margin: '0.15rem 0 0 0', fontSize: '1.1rem', fontWeight: '850', color: '#16A34A' }}>{totalUnits} Units</h4>
                                </div>
                                <div>
                                    <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: '800', textTransform: 'uppercase' }}>Gross Revenue</span>
                                    <h4 style={{ margin: '0.15rem 0 0 0', fontSize: '1.1rem', fontWeight: '850', color: '#2563EB' }}>{formatCurrency(totalRev)}</h4>
                                </div>
                            </div>

                            {/* Table of customers */}
                            <div style={{ flex: 1, overflowY: 'auto', border: '1px solid #F1F5F9', borderRadius: '16px' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                                    <thead style={{ background: '#F8FAFC', position: 'sticky', top: 0, zIndex: 1 }}>
                                        <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                                            <th style={{ padding: '0.85rem 1rem', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Customer Name</th>
                                            <th style={{ padding: '0.85rem 1rem', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Bill / Order ID</th>
                                            <th style={{ padding: '0.85rem 1rem', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Units Purchased</th>
                                            <th style={{ padding: '0.85rem 1rem', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Total Amount</th>
                                            <th style={{ padding: '0.85rem 1rem', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Purchase Date</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {deduplicatedPurchases.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} style={{ textAlign: 'center', padding: '3rem 1rem', color: '#94A3B8', fontWeight: '600' }}>
                                                    No customer purchase records found for this product yet.
                                                </td>
                                            </tr>
                                        ) : (
                                            deduplicatedPurchases.map((tx, idx) => {
                                                const formattedDate = tx.date ? new Date(tx.date).toLocaleDateString('en-IN', {
                                                    day: '2-digit',
                                                    month: 'short',
                                                    year: 'numeric'
                                                }) : 'N/A';
                                                return (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                                        <td style={{ padding: '0.85rem 1rem', fontWeight: '750', color: '#0F172A' }}>
                                                            {tx.customerName || 'Walk-in Customer'}
                                                        </td>
                                                        <td style={{ padding: '0.85rem 1rem' }}>
                                                            <span style={{ padding: '0.2rem 0.5rem', background: '#F1F5F9', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', color: '#475569' }}>
                                                                {tx.billId || 'N/A'}
                                                            </span>
                                                        </td>
                                                        <td style={{ padding: '0.85rem 1rem', fontWeight: '800', color: '#16A34A' }}>
                                                            {tx.quantity || 1} Units
                                                        </td>
                                                        <td style={{ padding: '0.85rem 1rem', fontWeight: '750', color: '#1E293B' }}>
                                                            {formatCurrency(tx.total || ((tx.price || 0) * (tx.quantity || 1)))}
                                                        </td>
                                                        <td style={{ padding: '0.85rem 1rem', color: '#64748B', fontSize: '0.8rem' }}>
                                                            {formattedDate}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Modal Footer */}
                            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '0.5rem', borderTop: '1px solid #F1F5F9' }}>
                                <button
                                    onClick={() => setCustomerListModal(null)}
                                    style={{
                                        padding: '0.65rem 1.5rem',
                                        borderRadius: '12px',
                                        background: '#1E293B',
                                        color: 'white',
                                        border: 'none',
                                        fontWeight: '800',
                                        fontSize: '0.85rem',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}
            {/* Adjust Stock Counts Modal */}
            {isAdjustmentModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '480px', maxHeight: '90vh', overflowY: 'auto', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Adjust Stock Counts</h3>
                            <button onClick={() => setIsAdjustmentModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleSaveAdjustment} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Select Product</label>
                                <select value={adjustmentForm.product_id} onChange={(e) => setAdjustmentForm({ ...adjustmentForm, product_id: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600' }}>
                                    <option value="">-- Select Product --</option>
                                    {transferProductsList.map(p => <option key={p.id} value={p.id}>{p.name} (Avail: {p.quantity} {p.unit})</option>)}
                                </select>

                                {(() => {
                                    const selectedProd = transferProductsList.find(p => String(p.id) === String(adjustmentForm.product_id));
                                    if (!selectedProd) return null;
                                    return (
                                        <div style={{ background: '#F8FAFC', borderRadius: '12px', padding: '0.75rem 1rem', marginTop: '0.5rem', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.75rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontWeight: '800', color: '#1E293B' }}>{selectedProd.name}</span>
                                                <span style={{ fontWeight: '800', color: '#064E3B', background: '#ECFDF5', padding: '0.15rem 0.5rem', borderRadius: '6px' }}>Current Stock: {selectedProd.quantity} {selectedProd.unit}</span>
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                                                <span>SKU: <strong style={{ color: '#334155' }}>{selectedProd.sku}</strong></span>
                                                <span>Unit Price: <strong style={{ color: '#334155' }}>{formatCurrency(selectedProd.purchase_price)}</strong></span>
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Adjustment Type</label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <button type="button" onClick={() => setAdjustmentForm({ ...adjustmentForm, adjustment_type: 'add' })} style={{ flex: 1, padding: '0.65rem', borderRadius: '10px', border: 'none', background: adjustmentForm.adjustment_type === 'add' ? '#10B981' : '#F1F5F9', color: adjustmentForm.adjustment_type === 'add' ? 'white' : '#475569', fontWeight: '800', cursor: 'pointer' }}>Add Stock (+)</button>
                                    <button type="button" onClick={() => setAdjustmentForm({ ...adjustmentForm, adjustment_type: 'reduce' })} style={{ flex: 1, padding: '0.65rem', borderRadius: '10px', border: 'none', background: adjustmentForm.adjustment_type === 'reduce' ? '#EF4444' : '#F1F5F9', color: adjustmentForm.adjustment_type === 'reduce' ? 'white' : '#475569', fontWeight: '800', cursor: 'pointer' }}>Reduce Stock (-)</button>
                                </div>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Adjustment Qty</label>
                                <input required type="number" min="1" value={adjustmentForm.qty} 
                                    placeholder="e.g. 10"
                                    onKeyDown={(e) => {
                                        if (['e', 'E', '+', '-'].includes(e.key)) {
                                            e.preventDefault();
                                        }
                                    }}
                                    onChange={(e) => {
                                        let val = e.target.value.replace(/^0+/, ''); // prevent leading zero
                                        setAdjustmentForm({ ...adjustmentForm, qty: val });
                                    }} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Reason / Comment</label>
                                <input required type="text" value={adjustmentForm.reason} onChange={(e) => setAdjustmentForm({ ...adjustmentForm, reason: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} placeholder="e.g. Physical stock audit reconciliation" />
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer', boxShadow: '0 10px 20px rgba(124, 58, 237, 0.2)' }}>
                                Finalize Stock Audit Change
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Warehouse Transfer Modal */}
            {isTransferModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '480px', maxHeight: '90vh', overflowY: 'auto', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Warehouse Stock Transfer</h3>
                            <button onClick={() => setIsTransferModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleSaveTransfer} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Select Product</label>
                                <select 
                                    value={transferForm.product_id} 
                                    onChange={(e) => {
                                        const prodId = e.target.value;
                                        const prod = transferProductsList.find(p => String(p.id) === String(prodId));
                                        let fromWhId = '';
                                        if (prod) {
                                            fromWhId = prod.warehouse_id ? String(prod.warehouse_id) : '';
                                            if (fromWhId && !dbWarehouses.some(w => String(w.id) === String(fromWhId))) {
                                                const matched = dbWarehouses.find(w => 
                                                    String(w.name).toLowerCase() === String(prod.warehouse_name || '').toLowerCase()
                                                );
                                                if (matched) fromWhId = String(matched.id);
                                            }
                                        }
                                        if (!fromWhId && dbWarehouses.length > 0) {
                                            fromWhId = String(dbWarehouses[0].id);
                                        }
                                        const destWh = dbWarehouses.find(w => String(w.id) !== String(fromWhId));
                                        const toWhId = destWh ? String(destWh.id) : (dbWarehouses[1] ? String(dbWarehouses[1].id) : '');

                                        setTransferForm(prev => ({
                                            ...prev,
                                            product_id: prodId,
                                            from_warehouse_id: fromWhId,
                                            to_warehouse_id: toWhId
                                        }));
                                    }} 
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600' }}
                                >
                                    <option value="">-- Select Product --</option>
                                    {transferProductsList.map(p => <option key={p.id} value={p.id}>{p.name} (Avail: {p.quantity} {p.unit})</option>)}
                                </select>

                                {(() => {
                                    const selectedProd = transferProductsList.find(p => String(p.id) === String(transferForm.product_id));
                                    if (!selectedProd) return null;
                                    const matchingWh = dbWarehouses.find(w => String(w.id) === String(transferForm.from_warehouse_id)) ||
                                        dbWarehouses.find(w => String(w.id) === String(selectedProd.warehouse_id)) ||
                                        dbWarehouses.find(w => String(w.name).toLowerCase() === String(selectedProd.warehouse_name || '').toLowerCase());
                                    const displayWhName = matchingWh?.name || selectedProd.warehouse_name || 'Main Warehouse';
                                    const displayWhAddress = matchingWh?.address || matchingWh?.location || selectedProd.warehouse_address || '';

                                    return (
                                        <div style={{ background: '#F8FAFC', borderRadius: '12px', padding: '0.85rem 1rem', marginTop: '0.5rem', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.75rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontWeight: '800', color: '#1E293B' }}>{selectedProd.name}</span>
                                                <span style={{ fontWeight: '800', color: '#064E3B', background: '#ECFDF5', padding: '0.15rem 0.5rem', borderRadius: '6px' }}>{selectedProd.quantity} {selectedProd.unit} available</span>
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                                                <span>SKU: <strong style={{ color: '#334155' }}>{selectedProd.sku}</strong></span>
                                                <span>Unit Price: <strong style={{ color: '#334155' }}>{formatCurrency(selectedProd.purchase_price)}</strong></span>
                                            </div>
                                            <div style={{ borderTop: '1px dashed #E2E8F0', paddingTop: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#0F172A', fontWeight: '750' }}>
                                                    <MapPin size={13} style={{ color: '#2563EB', flexShrink: 0 }} />
                                                    <span>Current Location: <span style={{ color: '#2563EB', fontWeight: '850' }}>{displayWhName}</span></span>
                                                </div>
                                                {displayWhAddress && (
                                                    <div style={{ paddingLeft: '1.2rem', color: '#64748B', fontSize: '0.72rem' }}>
                                                        📍 {displayWhAddress}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>From Warehouse</label>
                                    <select value={transferForm.from_warehouse_id} onChange={(e) => setTransferForm({ ...transferForm, from_warehouse_id: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600' }}>
                                        {dbWarehouses.length === 0 && <option value="">No Warehouses</option>}
                                        {dbWarehouses.map(w => (
                                            <option key={w.id} value={w.id}>
                                                {w.name} {w.address || w.location ? `(${w.address || w.location})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>To Warehouse</label>
                                    <select value={transferForm.to_warehouse_id} onChange={(e) => setTransferForm({ ...transferForm, to_warehouse_id: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600' }}>
                                        {dbWarehouses.length === 0 && <option value="">No Warehouses</option>}
                                        {dbWarehouses.map(w => (
                                            <option key={w.id} value={w.id}>
                                                {w.name} {w.address || w.location ? `(${w.address || w.location})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Quantity to Move</label>
                                <input required type="number" min="1" value={transferForm.qty} 
                                    placeholder="e.g. 15"
                                    onKeyDown={(e) => {
                                        if (['e', 'E', '+', '-'].includes(e.key)) {
                                            e.preventDefault();
                                        }
                                    }}
                                    onChange={(e) => {
                                        let val = e.target.value.replace(/^0+/, ''); // prevent leading zero
                                        setTransferForm({ ...transferForm, qty: val });
                                    }} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Transfer Ref / ID (Optional)</label>
                                <input type="text" placeholder="e.g. TRF-2026-001" value={transferForm.reference || ''} onChange={(e) => setTransferForm({ ...transferForm, reference: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} />
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer', boxShadow: '0 10px 20px rgba(124, 58, 237, 0.2)' }}>
                                Initiate Transfer Release
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Stock Item Detail Popup */}
            <StockItemDetailsModal
                isOpen={Boolean(selectedStock)}
                onClose={() => setSelectedStock(null)}
                item={selectedStock}
                onEditStock={(item) => {
                    setSelectedStock(null);
                    setAdjustmentForm(prev => ({ ...prev, product_id: (item.id || item.product_id).toString() }));
                    setIsAdjustmentModalOpen(true);
                }}
            />
        </div>
    );
};

export default BusinessStock;

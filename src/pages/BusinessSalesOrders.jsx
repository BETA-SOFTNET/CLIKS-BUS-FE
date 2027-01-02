import React, { useState, useEffect, useCallback } from 'react';
import { applyTableFilters } from '../utils/filterUtils';
import { ordersService } from '../services/ordersService';
import { crmService } from '../services/crmService';
import { productsService } from '../services/productsService';
import FilterableTableHead from '../components/FilterableTableHead';
import { useCurrency } from '../context';

import { 
    ShoppingCart, 
    Plus, 
    Search, 
    Filter, 
    FileText, 
    Clock, 
    CheckCircle2, 
    X, 
    Package, 
    Trash2, 
    Edit2, 
    Calendar, 
    Share2, 
    Printer, 
    RefreshCw, 
    Truck,
    IndianRupee,
    AlertTriangle,
    Trash,
    TrendingUp,
    BarChart3,
    UserCheck,
    XCircle
} from 'lucide-react';
import '../App.css';
import { customConfirm } from '../utils/customConfirm';

const BusinessSalesOrders = () => {
    const { currency, formatCurrency } = useCurrency();
    const [searchTerm, setSearchTerm] = useState('');
    const [colFilters, setColFilters] = React.useState({});
    const [statusFilter, setStatusFilter] = useState('All');
    const [dateFilter, setDateFilter] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingOrder, setEditingOrder] = useState(null);
    const [isFulfillmentOpen, setIsFulfillmentOpen] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [activeTab, setActiveTab] = useState('list'); // 'list' or 'reports'

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [crmCustomers, setCrmCustomers] = useState([]);
    const [customerSearch, setCustomerSearch] = useState('');
    const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
    const [products, setProducts] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [submittingFulfillment, setSubmittingFulfillment] = useState(false);

    const loadOrders = useCallback(async () => {
        try {
            setLoading(true);
            const res = await ordersService.getOrders({ search: searchTerm });
            if (res && res.success) {
                const parsed = (res.data || []).map(o => ({
                    ...o,
                    grand_total: parseFloat(o.grand_total || 0),
                    advance_amount: parseFloat(o.advance_amount || 0),
                    pending_amount: parseFloat(o.pending_amount || 0),
                    shipping_charge: parseFloat(o.shipping_charge || 0),
                    subtotal: parseFloat(o.subtotal || 0),
                    total_discount: parseFloat(o.total_discount || 0),
                    total_tax: parseFloat(o.total_tax || 0)
                }));
                setOrders(parsed);
            }
        } catch (err) {
            console.error('Failed to load live orders:', err);
        } finally {
            setLoading(false);
        }
    }, [searchTerm]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

    // Load CRM customers for dropdown
    const fetchCrmCustomers = useCallback(async () => {
        try {
            const res = await crmService.getCustomers();
            const list = Array.isArray(res) ? res : (res?.data || []);
            setCrmCustomers(list);
        } catch (err) {
            console.error('Failed to load CRM customers:', err);
        }
    }, []);

    useEffect(() => {
        fetchCrmCustomers();
    }, [fetchCrmCustomers]);

    // Load products for dropdown
    useEffect(() => {
        const loadProducts = async () => {
            try {
                const res = await productsService.getProducts();
                if (res) {
                    const productList = Array.isArray(res) ? res : (res.data || []);
                    setProducts(productList);
                }
            } catch (err) {
                console.error('Failed to load products:', err);
            }
        };
        loadProducts();
    }, []);

    const activePrefix = React.useMemo(() => {
        try {
            const raw = localStorage.getItem('cliks_business_config') || localStorage.getItem('cliks_active_config');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed.prefixSaleOrder) return parsed.prefixSaleOrder;
            }
        } catch {}
        return 'SO-';
    }, []);

    // Order Form State
    const [formData, setFormData] = useState(() => ({
        order_number: '',
        customer: '',
        customer_phone: '',
        customer_gstin: '',
        billing_address: '',
        shipping_address: '',
        date: new Date().toISOString().split('T')[0],
        delivery_date: '',
        status: 'Draft',
        advance_amount: 0,
        shipping_charge: 0,
        shipping_method: '',
        tracking_number: '',
        dispatch_date: '',
        items: [
            { name: '', sku: '', quantity: 1, price: 0, hsn: '', discount: 0, gst: 18, total: 0 }
        ]
    }));

    const calculateTotals = useCallback((items, shipCharge) => {
        let subtotal = 0;
        let totalDiscount = 0;
        let totalTax = 0;

        items.forEach(item => {
            const rawTotal = item.quantity * item.price;
            const itemDiscount = (rawTotal * (item.discount / 100));
            const taxableAmount = rawTotal - itemDiscount;
            const itemTax = (taxableAmount * (item.gst / 100));
            const grandItemTotal = taxableAmount + itemTax;

            subtotal += rawTotal;
            totalDiscount += itemDiscount;
            totalTax += itemTax;
            item.total = grandItemTotal;
        });

        const grand_total = subtotal - totalDiscount + totalTax + parseFloat(shipCharge || 0);
        return { subtotal, total_discount: totalDiscount, total_tax: totalTax, grand_total };
    }, []);

    const handleAddItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { name: '', sku: '', quantity: 1, price: 0, hsn: '', discount: 0, gst: 18, total: 0 }]
        });
    };

    const handleRemoveItem = (index) => {
        const list = [...formData.items];
        list.splice(index, 1);
        setFormData({ ...formData, items: list });
    };

    const handleItemChange = (index, field, val) => {
        const list = [...formData.items];
        list[index][field] = val;
        
        // Re-calculate totals
        const updated = calculateTotals(list, formData.shipping_charge);
        setFormData({
            ...formData,
            items: list,
            ...updated
        });
    };

    const resetForm = useCallback(() => {
        setCustomerSearch('');
        setShowCustomerDropdown(false);
        setFormData({
            order_number: '',
            customer: '',
            customer_phone: '',
            customer_gstin: '',
            billing_address: '',
            shipping_address: '',
            date: new Date().toISOString().split('T')[0],
            delivery_date: '',
            status: 'Draft',
            advance_amount: 0,
            shipping_charge: 0,
            shipping_method: '',
            tracking_number: '',
            dispatch_date: '',
            items: [{ name: '', sku: '', quantity: 1, price: 0, hsn: '', discount: 0, gst: 18, total: 0 }]
        });
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            setSubmitting(true);
            const calced = calculateTotals(formData.items, formData.shipping_charge);
            const pending = calced.grand_total - parseFloat(formData.advance_amount || 0);

            const orderPayload = {
                ...formData,
                ...calced,
                pending_amount: pending >= 0 ? pending : 0
            };

            if (editingOrder) {
                await ordersService.updateOrder(editingOrder.id, orderPayload);
                alert('Sales Order updated successfully!');
            } else {
                await ordersService.createOrder(orderPayload);
                alert('Sales Order created successfully!');
            }

            setIsModalOpen(false);
            setEditingOrder(null);
            resetForm();
            loadOrders();
        } catch (err) {
            console.error('Failed to save sales order:', err);
            alert('Failed to save sales order.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleEdit = (order) => {
        setEditingOrder(order);
        setFormData(order);
        setCustomerSearch(order.customer || '');
        fetchCrmCustomers();
        setIsModalOpen(true);
    };

    const handleDelete = async (id) => {
        if (await customConfirm('Are you sure you want to delete this sales order?')) {
            try {
                await ordersService.deleteOrder(id);
                alert('Sales Order deleted successfully.');
                loadOrders();
            } catch (err) {
                console.error(err);
                alert('Failed to delete sales order.');
            }
        }
    };

    const handleConvertInvoice = async (order) => {
        if (await customConfirm(`Convert Sales Order ${order.order_number} to a Sales Invoice?`)) {
            try {
                // Fully secure Backend Processing handled on server-side now
                await ordersService.convertToInvoice(order.id);
                alert(`Sales Order successfully converted to Invoice securely on the backend!`);
                loadOrders();
            } catch (err) {
                console.error('[ConversionFailure]', err);
                alert('Failed to convert sales order.');
            }
        }
    };

    const handleFulfillment = (order) => {
        setSelectedOrder(order);
        setIsFulfillmentOpen(true);
    };

    const handleSaveFulfillment = async (e) => {
        e.preventDefault();
        try {
            setSubmittingFulfillment(true);
            await ordersService.updateOrder(selectedOrder.id, {
                ...selectedOrder,
                status: 'Shipped'
            });
            setIsFulfillmentOpen(false);
            alert('Fulfillment tracking details updated!');
            loadOrders();
        } catch (err) {
            console.error(err);
            alert('Failed to update tracking details.');
        } finally {
            setSubmittingFulfillment(false);
        }
    };

    const filteredOrders = orders.filter(o => {
        const matchesSearch = 
            (o.customer || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (o.order_number || '').toLowerCase().includes(searchTerm.toLowerCase());
        
        const matchesStatus = statusFilter === 'All' || o.status === statusFilter;
        const matchesDate = !dateFilter || o.date === dateFilter;

        return matchesSearch && matchesStatus && matchesDate;
    });

    // Dynamic Computations for KPIs & Reports
    const activeOrdersCount = orders.filter(o => o.status !== 'Invoiced' && o.status !== 'Cancelled').length;
    const totalPendingValue = orders.filter(o => o.status !== 'Invoiced').reduce((acc, o) => acc + parseFloat(o.grand_total || 0), 0);
    const readyToInvoiceCount = orders.filter(o => o.status === 'Confirmed').length;
    const invoicedThisMonth = orders.filter(o => o.status === 'Invoiced').reduce((acc, o) => acc + parseFloat(o.grand_total || 0), 0);

    // Reports Analytics calculations
    const pendingOrdersList = orders.filter(o => o.status === 'Draft' || o.status === 'Confirmed');
    const cancelledOrdersList = orders.filter(o => o.status === 'Cancelled');
    
    // Delayed Deliveries: order_status is not completed (Invoiced) and delivery date is past (simulated current date: '2026-05-06')
    const simulatedCurrentDate = '2026-05-06';
    const delayedDeliveriesList = orders.filter(o => o.status !== 'Invoiced' && o.status !== 'Cancelled' && o.delivery_date && o.delivery_date < simulatedCurrentDate);

    // Top Customers
    const customerTotals = orders.reduce((acc, o) => {
        if (o.status !== 'Cancelled') {
            acc[o.customer] = (acc[o.customer] || 0) + parseFloat(o.grand_total || 0);
        }
        return acc;
    }, {});
    const topCustomers = Object.entries(customerTotals)
        .map(([name, val]) => ({ name, value: val }))
        .sort((a, b) => b.value - a.value);

    // Most Ordered Products
    const productTotals = orders.reduce((acc, o) => {
        if (o.status !== 'Cancelled') {
            o.items.forEach(item => {
                acc[item.name] = (acc[item.name] || 0) + item.quantity;
            });
        }
        return acc;
    }, {});
    const mostOrderedProducts = Object.entries(productTotals)
        .map(([name, qty]) => ({ name, qty }))
        .sort((a, b) => b.qty - a.qty);

    // Fulfillment Rate
    const totalProcessed = orders.filter(o => o.status !== 'Draft' && o.status !== 'Cancelled').length;
    const totalFulfilled = orders.filter(o => o.status === 'Shipped' || o.status === 'Invoiced').length;
    const fulfillmentRate = totalProcessed > 0 ? Math.round((totalFulfilled / totalProcessed) * 100) : 0;

    return (
        <div style={{ padding: '1.25rem 2rem', background: '#F8FAFC', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.4rem' }}>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', margin: 0, letterSpacing: '-0.02em' }}>Sales Orders Center</h1>
                    </div>
                    <p style={{ color: '#64748B', fontSize: '0.85rem', fontWeight: '500', margin: 0 }}>Manage customer requests, reserve stocks, track shipments, and convert to invoices.</p>
                </div>
                <button 
                    onClick={() => { resetForm(); setIsModalOpen(true); }}
                    className="crm-btn"
                    style={{ 
                        display: 'flex', alignItems: 'center', gap: '0.5rem', 
                        padding: '0.65rem 1.25rem', borderRadius: '10px', 
                        background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', color: 'white', border: 'none', 
                        fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer',
                        boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)'
                    }}
                >
                    <Plus size={18} />
                    New Order
                </button>
            </div>

            {/* Stats Summary Bento Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                {[
                    { label: 'Active Orders', value: activeOrdersCount, icon: ShoppingCart, color: '#7C3AED', bg: '#F3E8FF' },
                    { label: 'Pending Value', value: formatCurrency(totalPendingValue), icon: Clock, color: '#B45309', bg: '#FFFBEB' },
                    { label: 'Confirmed (Ready)', value: readyToInvoiceCount, icon: Package, color: '#0369A1', bg: '#F0F9FF' },
                    { label: 'Invoiced / Completed', value: formatCurrency(invoicedThisMonth), icon: CheckCircle2, color: '#15803D', bg: '#F0FDF4' }
                ].map((stat, idx) => (
                    <div key={idx} className="stat-card" style={{ background: 'white', padding: '1rem 1.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)' }}>
                        <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color, marginBottom: '0.5rem' }}>
                            <stat.icon size={20} />
                        </div>
                        <p style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', marginBottom: '0.3rem', margin: 0 }}>{stat.label}</p>
                        <h3 style={{ fontSize: '1.35rem', fontWeight: '900', color: '#0F172A', margin: 0, letterSpacing: '-0.02em' }}>{stat.value}</h3>
                    </div>
                ))}
            </div>

            {/* Tab Switcher */}
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <button 
                    onClick={() => setActiveTab('list')}
                    className="crm-btn-secondary"
                    style={{ 
                        padding: '0.45rem 1rem', borderRadius: '8px', 
                        background: activeTab === 'list' ? '#D97706' : 'white', 
                        color: activeTab === 'list' ? 'white' : '#475569',
                        border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '0.4rem',
                        boxShadow: activeTab === 'list' ? '0 4px 8px rgba(217, 119, 6, 0.1)' : 'none'
                    }}
                >
                    <ShoppingCart size={16} /> Orders List
                </button>
                <button 
                    onClick={() => setActiveTab('reports')}
                    className="crm-btn-secondary"
                    style={{ 
                        padding: '0.45rem 1rem', borderRadius: '8px', 
                        background: activeTab === 'reports' ? '#0891B2' : 'white', 
                        color: activeTab === 'reports' ? 'white' : '#475569',
                        border: '1px solid #E2E8F0', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '0.4rem',
                        boxShadow: activeTab === 'reports' ? '0 4px 8px rgba(8, 145, 178, 0.1)' : 'none'
                    }}
                >
                    <BarChart3 size={16} /> Order Reports 📊
                </button>
            </div>

            {/* Content Area */}
            {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: '300px', background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)' }}>
                    <p style={{ color: '#7C3AED', fontSize: '1.15rem', fontWeight: '800' }}>Loading Live Sales Orders...</p>
                </div>
            ) : activeTab === 'list' ? (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'white', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)', overflow: 'hidden' }}>
                    <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC', gap: '1rem' }}>
                        <div style={{ position: 'relative', width: '280px' }}>
                            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input 
                                type="text" 
                                placeholder="Search customers or order ID..." 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{ width: '100%', padding: '0.45rem 1rem 0.45rem 2.25rem', borderRadius: '8px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontSize: '0.85rem' }}
                            />
                        </div>
                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'white', padding: '0.2rem 0.75rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                <Calendar size={14} color="#64748B" />
                                <input 
                                    type="date" 
                                    value={dateFilter}
                                    onChange={(e) => setDateFilter(e.target.value)}
                                    style={{ border: 'none', outline: 'none', fontSize: '0.8rem', color: '#475569', fontWeight: '600', padding: '0.25rem 0' }}
                                />
                                {dateFilter && <X size={14} onClick={() => setDateFilter('')} style={{ cursor: 'pointer', color: '#94A3B8' }} />}
                            </div>
                            <select 
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                style={{ padding: '0.4rem 0.75rem', borderRadius: '8px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontSize: '0.8rem', fontWeight: '600', color: '#475569' }}
                            >
                                <option value="All">All Status</option>
                                <option value="Draft">Draft</option>
                                <option value="Confirmed">Confirmed</option>
                                <option value="Shipped">Shipped</option>
                                <option value="Invoiced">Invoiced</option>
                                <option value="Cancelled">Cancelled</option>
                            </select>
                        </div>
                    </div>

                    <div style={{ flex: 1, overflowY: 'auto', overflowX: 'auto', minHeight: 0, padding: '0.5rem' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <FilterableTableHead columns={[
        { key: 'order_number', label: 'Order Number', placeholder: 'e.g. SO-001' },
        { key: 'customer_name', label: 'Customer', placeholder: 'Name' },
        { key: 'dispatch_date', label: 'Dispatch Date', placeholder: 'e.g. 2026-05' },
        { key: 'grand_total', label: 'Grand Total', placeholder: 'e.g. 10000' },
        { key: 'advance', label: 'Advance', placeholder: 'e.g. 2000' },
        { key: 'status', label: 'Status', placeholder: 'e.g. Confirmed' },
        { key: '_actions', label: 'Actions', noFilter: true }
    ]} onFilterChange={setColFilters} />
                            <tbody>
                                {filteredOrders.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((row, idx) => (
                                    <tr key={idx} style={{ borderBottom: '1px solid #F8FAFC', transition: 'all 0.2s' }}>
                                        <td style={{ padding: '0.6rem 1rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                <span style={{ fontWeight: '750', color: '#1E293B', fontSize: '0.85rem' }}>{row.order_number}</span>
                                                {(row.order_type === 'B2B_INCOMING' || row.source_purchase_number || row.source_purchase_id) && (
                                                    <span style={{ 
                                                        fontSize: '0.62rem', 
                                                        fontWeight: '800', 
                                                        background: '#EEF2FF', 
                                                        color: '#4F46E5', 
                                                        border: '1px solid #C7D2FE', 
                                                        padding: '1px 5px', 
                                                        borderRadius: '4px',
                                                        whiteSpace: 'nowrap'
                                                    }}>
                                                        Customer Bill
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td style={{ padding: '0.6rem 1rem' }}>
                                            <div>
                                                <p style={{ fontWeight: '700', color: '#1E293B', fontSize: '0.85rem', marginBottom: '0.1rem', margin: 0 }}>{row.customer}</p>
                                                <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}>{row.customer_phone || 'N/A'}</span>
                                            </div>
                                        </td>
                                        <td style={{ padding: '0.6rem 1rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: '#64748B', fontWeight: '600', fontSize: '0.8rem' }}>
                                                <Calendar size={12} />
                                                {row.delivery_date || 'N/A'}
                                            </div>
                                        </td>
                                        <td style={{ padding: '0.6rem 1rem' }}>
                                            <span style={{ fontSize: '0.9rem', fontWeight: '850', color: '#7C3AED' }}>{formatCurrency(parseFloat(row.grand_total || 0))}</span>
                                        </td>
                                        <td style={{ padding: '0.6rem 1rem' }}>
                                            <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#0D9488' }}>{formatCurrency(parseFloat(row.advance_amount || 0))}</span>
                                        </td>
                                        <td style={{ padding: '0.6rem 1rem' }}>
                                            <div style={{ 
                                                display: 'inline-flex', alignItems: 'center', gap: '0.25rem', 
                                                padding: '0.25rem 0.6rem', borderRadius: '6px',
                                                background: row.status === 'Invoiced' ? '#E6F4EA' : (row.status === 'Cancelled' ? '#FCE8E6' : (row.status === 'Shipped' ? '#E0F2FE' : '#FEF3C7')),
                                                color: row.status === 'Invoiced' ? '#137333' : (row.status === 'Cancelled' ? '#C5221F' : (row.status === 'Shipped' ? '#0369A1' : '#B45309')),
                                                fontSize: '0.75rem', fontWeight: '800'
                                            }}>
                                                {row.status === 'Invoiced' ? <CheckCircle2 size={10} /> : (row.status === 'Cancelled' ? <X size={10} /> : (row.status === 'Shipped' ? <Truck size={10} /> : <Clock size={10} />))}
                                                {row.status.toUpperCase()}
                                            </div>
                                        </td>
                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>
                                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.35rem' }}>
                                                {row.status !== 'Cancelled' && (
                                                    <>
                                                        <button onClick={() => handleConvertInvoice(row)} title="Re-sync to Invoice" style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #E9D5FF', background: row.status === 'Invoiced' ? '#F5F3FF' : 'white', color: '#7C3AED', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><RefreshCw size={14} /></button>
                                                        {row.status !== 'Invoiced' && (
                                                            <button onClick={() => handleFulfillment(row)} title="Shipping Fulfillment" style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', color: '#0369A1', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Truck size={14} /></button>
                                                        )}
                                                    </>
                                                )}
                                                <button onClick={() => handleEdit(row)} title="Edit Order" style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', color: '#64748B', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Edit2 size={14} /></button>
                                                <button onClick={() => handleDelete(row.id)} title="Delete Order" style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #FEF2F2', background: 'white', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Trash2 size={14} /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                /* ORDER REPORTS VIEW */
                <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '2rem' }}>
                    
                    {/* Left Column - Detailed Lists */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                        
                        {/* 1. Pending Orders Report */}
                        <div style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.02)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                                <Clock size={20} color="#B45309" />
                                <h3 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#1E293B' }}>Pending Customer Orders</h3>
                            </div>
                            {pendingOrdersList.length === 0 ? (
                                <p style={{ color: '#64748B', fontSize: '0.9rem' }}>No pending orders found.</p>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    {pendingOrdersList.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map(o => (
                                        <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC', padding: '1rem 1.25rem', borderRadius: '16px' }}>
                                            <div>
                                                <p style={{ fontWeight: '750', color: '#1E293B', fontSize: '0.95rem' }}>{o.customer}</p>
                                                <span style={{ fontSize: '0.8rem', color: '#64748B' }}>No: {o.order_number} | Due: {o.delivery_date}</span>
                                            </div>
                                            <div style={{ textAlign: 'right' }}>
                                                <p style={{ fontWeight: '850', color: '#7C3AED', fontSize: '1.05rem' }}>{formatCurrency(parseFloat(o.grand_total || 0))}</p>
                                                <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#B45309' }}>{o.status.toUpperCase()}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* 2. Delayed Deliveries Report */}
                        <div style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.02)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                                <AlertTriangle size={20} color="#EF4444" />
                                <h3 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#1E293B' }}>Delayed Deliveries</h3>
                            </div>
                            {delayedDeliveriesList.length === 0 ? (
                                <div style={{ background: '#F0FDF4', padding: '1rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#15803D', fontSize: '0.9rem', fontWeight: '600' }}>
                                    <CheckCircle2 size={16} /> All orders are on schedule! No delayed delivery.
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    {delayedDeliveriesList.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map(o => (
                                        <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FEF2F2', padding: '1rem 1.25rem', borderRadius: '16px', border: '1px solid #FEE2E2' }}>
                                            <div>
                                                <p style={{ fontWeight: '750', color: '#991B1B', fontSize: '0.95rem' }}>{o.customer}</p>
                                                <span style={{ fontSize: '0.8rem', color: '#991B1B' }}>Expected Delivery: <strong style={{ textDecoration: 'underline' }}>{o.delivery_date}</strong> (Delayed)</span>
                                            </div>
                                            <div style={{ textAlign: 'right' }}>
                                                <p style={{ fontWeight: '850', color: '#991B1B', fontSize: '1.05rem' }}>{formatCurrency(parseFloat(o.grand_total || 0))}</p>
                                                <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#EF4444' }}>OVERDUE</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* 3. Cancelled Orders Report */}
                        <div style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.02)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                                <XCircle size={20} color="#EF4444" />
                                <h3 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#1E293B' }}>Cancelled Orders Log</h3>
                            </div>
                            {cancelledOrdersList.length === 0 ? (
                                <p style={{ color: '#64748B', fontSize: '0.9rem' }}>No cancelled orders recorded.</p>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    {cancelledOrdersList.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map(o => (
                                        <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC', padding: '1rem 1.25rem', borderRadius: '16px' }}>
                                            <div>
                                                <p style={{ fontWeight: '750', color: '#64748B', fontSize: '0.95rem' }}>{o.customer}</p>
                                                <span style={{ fontSize: '0.8rem', color: '#94A3B8' }}>No: {o.order_number} | Date: {o.date}</span>
                                            </div>
                                            <div style={{ textAlign: 'right' }}>
                                                <p style={{ fontWeight: '850', color: '#94A3B8', fontSize: '1.05rem', textDecoration: 'line-through' }}>{formatCurrency(parseFloat(o.grand_total || 0))}</p>
                                                <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#EF4444' }}>CANCELLED</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                    </div>

                    {/* Right Column - Top Stats & Fulfillment Ring */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                        
                        {/* Fulfillment Rate Ring */}
                        <div style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.02)', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                            <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1E293B', marginBottom: '1.5rem', width: '100%', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>Fulfillment Efficiency Rate</h3>
                            <div style={{ position: 'relative', width: '120px', height: '120px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '1rem 0' }}>
                                {/* SVG Circular Progress */}
                                <svg style={{ transform: 'rotate(-90deg)', width: '120px', height: '120px' }}>
                                    <circle cx="60" cy="60" r="50" fill="transparent" stroke="#E2E8F0" strokeWidth="10" />
                                    <circle cx="60" cy="60" r="50" fill="transparent" stroke="#7C3AED" strokeWidth="10" 
                                            strokeDasharray={314}
                                            strokeDashoffset={314 - (314 * fulfillmentRate) / 100}
                                            strokeLinecap="round" />
                                </svg>
                                <span style={{ position: 'absolute', fontSize: '1.5rem', fontWeight: '900', color: '#7C3AED' }}>{fulfillmentRate}%</span>
                            </div>
                            <p style={{ color: '#475569', fontSize: '0.85rem', fontWeight: '600', marginTop: '0.5rem' }}>{totalFulfilled} out of {totalProcessed} active orders shipped/delivered successfully.</p>
                        </div>

                        {/* Top Customers list */}
                        <div style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.02)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                                <UserCheck size={18} color="#7C3AED" />
                                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1E293B' }}>Top Customers Contribution</h3>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                {topCustomers.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((cust, i) => (
                                    <div key={i}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.4rem', fontWeight: '700' }}>
                                            <span style={{ color: '#1E293B' }}>{cust.name}</span>
                                            <span style={{ color: '#7C3AED' }}>{formatCurrency(parseFloat(cust.value || 0))}</span>
                                        </div>
                                        <div style={{ height: '6px', width: '100%', background: '#F1F5F9', borderRadius: '10px', overflow: 'hidden' }}>
                                            <div style={{ height: '100%', background: 'linear-gradient(90deg, #7C3AED 0%, #0891B2 100%)', width: `${Math.min(100, (cust.value / Math.max(...topCustomers.map(c => c.value))) * 100)}%` }}></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Most Ordered Products */}
                        <div style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.02)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                                <TrendingUp size={18} color="#0D9488" />
                                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1E293B' }}>Most Ordered Products</h3>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                {mostOrderedProducts.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((prod, i) => (
                                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem', fontWeight: '700' }}>
                                        <span style={{ color: '#475569' }}>{prod.name}</span>
                                        <span style={{ background: '#F0FDF4', color: '#15803D', padding: '0.25rem 0.75rem', borderRadius: '8px', fontSize: '0.8rem' }}>{prod.qty} Units</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                    </div>

                </div>
            )}

            {/* Create/Edit Sales Order Modal */}
            {isModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', overflowY: 'auto', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '850px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                            <div>
                                <h2 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#7C3AED' }}>{editingOrder ? 'Edit Sales Order' : 'New Sales Order'}</h2>
                                <p style={{ fontSize: '0.85rem', color: '#64748B' }}>Order Number: {formData.order_number || `Auto Generated (${activePrefix}...)`}</p>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                            {/* Customer Profile Section */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', background: '#F8FAFC', padding: '1.5rem', borderRadius: '20px' }}>
                                <div style={{ position: 'relative' }}>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Customer Name</label>
                                    <input 
                                        required 
                                        type="text" 
                                        value={customerSearch !== '' ? customerSearch : (formData.customer || '')} 
                                        onChange={(e) => {
                                            setCustomerSearch(e.target.value);
                                            setFormData({...formData, customer: e.target.value});
                                            setShowCustomerDropdown(true);
                                        }}
                                        onFocus={() => {
                                            fetchCrmCustomers();
                                            setShowCustomerDropdown(true);
                                        }}
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} 
                                        placeholder="Search or select customer..." 
                                    />
                                    {showCustomerDropdown && (
                                        <div style={{ 
                                            position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
                                            background: 'white', border: '1px solid #E2E8F0', borderRadius: '14px',
                                            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', maxHeight: '220px', overflowY: 'auto', marginTop: '4px'
                                        }}>
                                            {crmCustomers
                                                .filter(c => {
                                                    const q = (customerSearch || '').toLowerCase();
                                                    const phoneStr = c.phone_number || c.phone || '';
                                                    return !q || (c.name || '').toLowerCase().includes(q) || (c.business_name || '').toLowerCase().includes(q) || phoneStr.includes(q);
                                                })
                                                .map((c, idx) => (
                                                    <div 
                                                        key={c.id || idx}
                                                        onMouseDown={(e) => {
                                                            e.preventDefault();
                                                        }}
                                                        onClick={() => {
                                                            const custName = c.name || c.customer_name || '';
                                                            const rawPhone = c.phone_number || c.phone || c.mobile || '';
                                                            const custPhone = rawPhone.replace(/\D/g, '').slice(0, 10);
                                                            const rawGstin = c.gstin || c.gst_number || '';
                                                            const custGstin = rawGstin.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
                                                            const billAddr = c.billing_address || c.address || '';
                                                            const shipAddr = c.shipping_address || c.address || billAddr;

                                                            setFormData({
                                                                ...formData,
                                                                customer: custName,
                                                                customer_phone: custPhone,
                                                                customer_gstin: custGstin,
                                                                billing_address: billAddr,
                                                                shipping_address: shipAddr
                                                            });
                                                            setCustomerSearch(custName);
                                                            setShowCustomerDropdown(false);
                                                        }}
                                                        style={{ 
                                                            padding: '0.75rem 1rem', cursor: 'pointer', 
                                                            borderBottom: '1px solid #F1F5F9',
                                                            transition: 'background 0.15s'
                                                        }}
                                                        onMouseEnter={(e) => e.currentTarget.style.background = '#F0FDF4'}
                                                        onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
                                                    >
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <p style={{ fontWeight: '700', color: '#1E293B', fontSize: '0.9rem', marginBottom: '0.15rem' }}>{c.name}</p>
                                                            <span style={{ fontSize: '0.7rem', fontWeight: '700', background: '#DCFCE7', color: '#166534', padding: '2px 8px', borderRadius: '10px' }}>Saved</span>
                                                        </div>
                                                        <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}>
                                                            {c.business_name ? `${c.business_name} | ` : ''}{c.phone_number || c.phone || 'No phone'}{c.gstin ? ` | GST: ${c.gstin}` : ''}
                                                        </span>
                                                    </div>
                                                ))
                                            }
                                            {crmCustomers.filter(c => {
                                                const q = (customerSearch || '').toLowerCase();
                                                const phoneStr = c.phone_number || c.phone || '';
                                                return !q || (c.name || '').toLowerCase().includes(q) || (c.business_name || '').toLowerCase().includes(q) || phoneStr.includes(q);
                                            }).length === 0 && (
                                                <div style={{ padding: '1rem', color: '#94A3B8', fontSize: '0.85rem', textAlign: 'center' }}>
                                                    {crmCustomers.length === 0 ? 'No saved customers in CRM' : 'No matching saved customers'}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Customer Phone</label>
                                    <input 
                                        type="text" 
                                        maxLength={10}
                                        value={formData.customer_phone || ''} 
                                        onChange={(e) => {
                                            const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                            setFormData({...formData, customer_phone: val});
                                        }} 
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} 
                                        placeholder="9876543210" 
                                    />
                                </div>
                                <div style={{ gridColumn: 'span 2' }}>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Customer GSTIN (Optional)</label>
                                    <input 
                                        type="text" 
                                        maxLength={15}
                                        value={formData.customer_gstin || ''} 
                                        onChange={(e) => {
                                            const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
                                            setFormData({...formData, customer_gstin: val});
                                        }} 
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} 
                                        placeholder="07AAAAA1111A1Z1" 
                                    />
                                </div>
                                <div style={{ gridColumn: 'span 2' }}>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Shipping Address</label>
                                    <textarea value={formData.shipping_address} onChange={(e) => setFormData({...formData, shipping_address: e.target.value})} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', minHeight: '60px' }} placeholder="Shipping Address..." />
                                </div>
                            </div>

                            {/* Dates & Status */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Order Date</label>
                                    <input required type="date" value={formData.date} onChange={(e) => setFormData({...formData, date: e.target.value})} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Delivery Due Date</label>
                                    <input required type="date" value={formData.delivery_date} onChange={(e) => setFormData({...formData, delivery_date: e.target.value})} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Status</label>
                                    <select value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}>
                                        <option value="Draft">Draft</option>
                                        <option value="Confirmed">Confirmed</option>
                                        <option value="Shipped">Shipped</option>
                                        <option value="Cancelled">Cancelled</option>
                                    </select>
                                </div>
                            </div>

                            {/* Itemized List Section */}
                            <div>
                                <h3 style={{ fontSize: '1rem', fontWeight: '800', color: '#7C3AED', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Order Items</h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                    {formData.items.map((item, idx) => (
                                        <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr 1fr 1.5fr auto', gap: '0.5rem', alignItems: 'center', background: '#F8FAFC', padding: '0.75rem 1rem', borderRadius: '14px' }}>
                                            <select 
                                                required 
                                                value={products.find(p => p.name === item.name)?.id || ''} 
                                                onChange={(e) => {
                                                    const selectedId = e.target.value;
                                                    const prod = products.find(p => String(p.id) === String(selectedId));
                                                    if (prod) {
                                                        const list = [...formData.items];
                                                        list[idx] = {
                                                            ...list[idx],
                                                            name: prod.name || '',
                                                            sku: prod.sku || '',
                                                            price: parseFloat(prod.selling_price || prod.price || 0),
                                                            hsn: prod.hsn_code || '',
                                                            gst: (prod.gst_percentage !== undefined && prod.gst_percentage !== null) ? parseInt(prod.gst_percentage, 10) : ((prod.tax_percentage !== undefined && prod.tax_percentage !== null) ? parseInt(prod.tax_percentage, 10) : 18)
                                                        };
                                                        const updated = calculateTotals(list, formData.shipping_charge);
                                                        setFormData({
                                                            ...formData,
                                                            items: list,
                                                            ...updated
                                                        });
                                                    } else {
                                                        const list = [...formData.items];
                                                        list[idx] = {
                                                            ...list[idx],
                                                            name: '',
                                                            sku: '',
                                                            price: 0,
                                                            hsn: '',
                                                            gst: 18
                                                        };
                                                        const updated = calculateTotals(list, formData.shipping_charge);
                                                        setFormData({
                                                            ...formData,
                                                            items: list,
                                                            ...updated
                                                        });
                                                    }
                                                }}
                                                style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.9rem', color: '#1E293B', fontWeight: '600' }}
                                            >
                                                <option value="">-- Select Product --</option>
                                                {products.map(p => (
                                                    <option key={p.id} value={p.id}>{p.name} {p.sku ? `[${p.sku}]` : ''}</option>
                                                ))}
                                            </select>
                                            <input type="text" placeholder="SKU" value={item.sku} onChange={(e) => handleItemChange(idx, 'sku', e.target.value)} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.9rem' }} />
                                            <input type="text" placeholder="HSN" value={item.hsn} onChange={(e) => handleItemChange(idx, 'hsn', e.target.value)} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.9rem' }} />
                                            <input required type="number" min="0" placeholder="Qty" value={item.quantity} onChange={(e) => handleItemChange(idx, 'quantity', Math.max(0, parseInt(e.target.value) || 0))} onKeyDown={(e) => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.9rem' }} />
                                            <input required type="number" placeholder="Price" value={item.price} onChange={(e) => handleItemChange(idx, 'price', parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.9rem' }} />
                                            <input type="number" placeholder="Disc%" value={item.discount} onChange={(e) => handleItemChange(idx, 'discount', parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.9rem' }} />
                                            <select value={item.gst} onChange={(e) => handleItemChange(idx, 'gst', parseInt(e.target.value))} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.9rem' }}>
                                                <option value={0}>0% GST</option>
                                                <option value={5}>5% GST</option>
                                                <option value={12}>12% GST</option>
                                                <option value={18}>18% GST</option>
                                                <option value={28}>28% GST</option>
                                            </select>
                                            <span style={{ fontWeight: '750', color: '#7C3AED', minWidth: '70px', textAlign: 'right', fontSize: '0.95rem' }}>{formatCurrency(item.total || 0)}</span>
                                            {formData.items.length > 1 && (
                                                <button type="button" onClick={() => handleRemoveItem(idx)} style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer' }}><Trash size={16} /></button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                                <button type="button" onClick={handleAddItem} style={{ marginTop: '1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: '#F0FDF4', color: '#15803D', border: '1px solid #DCF2E4', padding: '0.6rem 1.25rem', borderRadius: '12px', fontWeight: '700', cursor: 'pointer' }}>
                                    <Plus size={16} /> Add Product
                                </button>
                            </div>

                            {/* Summary & Advance Payment Section */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '2rem', borderTop: '1px solid #F1F5F9', paddingTop: '1.5rem' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: '#F8FAFC', padding: '1.5rem', borderRadius: '20px' }}>
                                    <h4 style={{ fontSize: '0.9rem', fontWeight: '800', color: '#7C3AED', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Payment & Charges</h4>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem' }}>Advance Amount Received ({currency.symbol})</label>
                                            <input type="number" value={formData.advance_amount === 0 ? '' : formData.advance_amount} onChange={(e) => setFormData({...formData, advance_amount: parseFloat(e.target.value) || 0})} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem' }}>Shipping / Delivery Charge ({currency.symbol})</label>
                                            <input type="number" value={formData.shipping_charge === 0 ? '' : formData.shipping_charge} onChange={(e) => {
                                                const ship = parseFloat(e.target.value) || 0;
                                                const updated = calculateTotals(formData.items, ship);
                                                setFormData({ ...formData, shipping_charge: ship, ...updated });
                                            }} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} />
                                        </div>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', paddingRight: '1rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                                        <span style={{ color: '#64748B', fontWeight: '600' }}>Subtotal</span>
                                        <span style={{ fontWeight: '700', color: '#1E293B' }}>{formatCurrency(formData.subtotal || 0)}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                                        <span style={{ color: '#64748B', fontWeight: '600' }}>Total Discount</span>
                                        <span style={{ fontWeight: '700', color: '#EF4444' }}>- {formatCurrency(formData.total_discount || 0)}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                                        <span style={{ color: '#64748B', fontWeight: '600' }}>Total Tax (GST)</span>
                                        <span style={{ fontWeight: '700', color: '#1E293B' }}>{formatCurrency(formData.total_tax || 0)}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                                        <span style={{ color: '#64748B', fontWeight: '600' }}>Shipping Charge</span>
                                        <span style={{ fontWeight: '700', color: '#1E293B' }}>{formatCurrency(formData.shipping_charge || 0)}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.2rem', fontWeight: '900', borderTop: '2px solid #F1F5F9', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
                                        <span style={{ color: '#7C3AED' }}>Grand Total</span>
                                        <span style={{ color: '#7C3AED' }}>{formatCurrency(formData.grand_total || 0)}</span>
                                    </div>
                                </div>
                            </div>

                            <button 
                                type="submit" 
                                disabled={submitting}
                                style={{ 
                                    width: '100%', 
                                    padding: '1rem', 
                                    borderRadius: '16px', 
                                    background: submitting ? '#94A3B8' : 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', 
                                    color: 'white', 
                                    border: 'none', 
                                    fontWeight: '800', 
                                    fontSize: '1.1rem', 
                                    marginTop: '1rem', 
                                    cursor: submitting ? 'not-allowed' : 'pointer', 
                                    boxShadow: submitting ? 'none' : '0 10px 20px rgba(124, 58, 237, 0.2)',
                                    opacity: submitting ? 0.8 : 1
                                }}
                            >
                                {submitting ? 'Saving...' : (editingOrder ? 'Update Sales Order' : 'Create Sales Order')}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Shipping Fulfillment Tracking Modal */}
            {isFulfillmentOpen && selectedOrder && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '500px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <div>
                                <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#7C3AED' }}>Fulfillment & Tracking</h3>
                                <p style={{ fontSize: '0.85rem', color: '#64748B' }}>Order Number: {selectedOrder.order_number}</p>
                            </div>
                            <button onClick={() => setIsFulfillmentOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleSaveFulfillment} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Courier / Shipping Method</label>
                                <input type="text" value={selectedOrder.shipping_method || ''} onChange={(e) => setSelectedOrder({...selectedOrder, shipping_method: e.target.value})} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} placeholder="e.g. Fedex, DHL, Delhivery" />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Tracking Number</label>
                                <input type="text" value={selectedOrder.tracking_number || ''} onChange={(e) => setSelectedOrder({...selectedOrder, tracking_number: e.target.value})} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} placeholder="e.g. TRK7892109" />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Dispatch Date</label>
                                <input type="date" value={selectedOrder.dispatch_date || ''} onChange={(e) => setSelectedOrder({...selectedOrder, dispatch_date: e.target.value})} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }} />
                            </div>

                            <button 
                                type="submit" 
                                disabled={submittingFulfillment}
                                style={{ 
                                    width: '100%', 
                                    padding: '1rem', 
                                    borderRadius: '16px', 
                                    background: submittingFulfillment ? '#94A3B8' : 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', 
                                    color: 'white', 
                                    border: 'none', 
                                    fontWeight: '800', 
                                    fontSize: '1.1rem', 
                                    marginTop: '1rem', 
                                    cursor: submittingFulfillment ? 'not-allowed' : 'pointer', 
                                    boxShadow: submittingFulfillment ? 'none' : '0 10px 20px rgba(124, 58, 237, 0.2)',
                                    opacity: submittingFulfillment ? 0.8 : 1
                                }}
                            >
                                {submittingFulfillment ? 'Saving...' : 'Save Fulfillment Details'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusinessSalesOrders;

import React, { useState, useEffect } from 'react';
import { 
    Receipt, 
    Search, 
    Trash2, 
    Plus, 
    ShoppingBag, 
    Eye, 
    X,
    FileSpreadsheet,
    RotateCcw
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getSavedBillingRecords, LOCAL_STORAGE_KEY } from './SimpleBilling';
import { billingService } from '../../services/billingService';

const BillingRecords = ({ onNavigateToCreate, onLoadBillToCreate }) => {
    const navigate = useNavigate();
    const [records, setRecords] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedRecord, setSelectedRecord] = useState(null);

    useEffect(() => {
        let isMounted = true;
        const fetchRecords = async () => {
            try {
                const [backendRecords, localRecords] = await Promise.all([
                    billingService.getSimpleRecords().catch(() => []),
                    Promise.resolve(getSavedBillingRecords())
                ]);

                if (!isMounted) return;

                const backendList = Array.isArray(backendRecords) ? backendRecords : [];
                const localList = Array.isArray(localRecords) ? localRecords : [];

                // 1. Upload any local records missing from the backend database (e.g. from macOS)
                const backendIdSet = new Set(backendList.map(r => String(r.id || r.billingOrder)));
                const missingOnBackend = localList.filter(r => r && r.id && !backendIdSet.has(String(r.id)));

                if (missingOnBackend.length > 0) {
                    for (const rec of missingOnBackend) {
                        await billingService.saveSimpleRecord(rec).catch(() => {});
                    }
                }

                // 2. Combine backend records and local records to form a unified unique list
                const combinedMap = new Map();
                backendList.forEach(r => {
                    if (r && r.id) combinedMap.set(String(r.id), r);
                });
                localList.forEach(r => {
                    if (r && r.id && !combinedMap.has(String(r.id))) {
                        combinedMap.set(String(r.id), r);
                    }
                });

                const unifiedRecords = Array.from(combinedMap.values());
                unifiedRecords.sort((a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0));

                setRecords(unifiedRecords);

                // Keep localStorage in sync with the unified list
                try {
                    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(unifiedRecords));
                } catch (e) {}
            } catch (err) {
                console.warn('Backend billing records fetch failed, falling back:', err);
                if (isMounted) setRecords(getSavedBillingRecords());
            }
        };

        fetchRecords();
        return () => { isMounted = false; };
    }, []);

    const handleRebill = (record, e) => {
        if (e) e.stopPropagation();
        if (onLoadBillToCreate) {
            onLoadBillToCreate(record);
        } else {
            navigate('/billing/simple', { state: { reBillRecord: record } });
        }
    };

    const handleDeleteRecord = async (id, e) => {
        if (e) e.stopPropagation();
        if (await window.confirm(`Are you sure you want to delete bill #${id}?`)) {
            const updated = records.filter(r => r.id !== id);
            setRecords(updated);
            try {
                await billingService.deleteSimpleRecord(id);
            } catch (err) {
                console.warn('Backend delete billing record warning:', err);
            }
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
            if (selectedRecord?.id === id) {
                setSelectedRecord(null);
            }
        }
    };

    const handleClearAll = async () => {
        if (records.length === 0) return;
        if (await window.confirm('Are you sure you want to clear ALL billing records? This action cannot be undone.')) {
            setRecords([]);
            try {
                await billingService.clearSimpleRecords();
            } catch (err) {
                console.warn('Backend clear billing records warning:', err);
            }
            localStorage.removeItem(LOCAL_STORAGE_KEY);
            setSelectedRecord(null);
        }
    };

    const filteredRecords = records.filter(r => {
        const term = searchTerm.toLowerCase();
        const customerMatch = r.customerName?.toLowerCase().includes(term);
        const billIdMatch = r.id?.toLowerCase().includes(term);
        const productMatch = r.products?.some(p => p.name?.toLowerCase().includes(term));
        return customerMatch || billIdMatch || productMatch;
    });

    const grandTotalRevenue = records.reduce((sum, r) => sum + (parseFloat(r.grandTotal) || 0), 0);
    const grandTotalItemsSold = records.reduce((sum, r) => sum + (parseFloat(r.totalQuantity) || 0), 0);

    return (
        <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
            
            {/* Header */}
            <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                marginBottom: '2rem',
                flexWrap: 'wrap',
                gap: '1rem'
            }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#1B6B3A', marginBottom: '0.25rem' }}>
                        <Receipt size={22} />
                        <span style={{ fontSize: '0.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Billing Module</span>
                    </div>
                    <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.02em' }}>
                        Billing Records
                    </h1>
                    <p style={{ color: '#64748B', fontSize: '0.9rem', margin: '0.25rem 0 0 0' }}>
                        View, search, and manage all your submitted customer bills.
                    </p>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <button
                        id="btn-create-new-bill"
                        type="button"
                        onClick={onNavigateToCreate ? onNavigateToCreate : () => navigate('/billing/simple')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm cursor-pointer"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                        </svg>
                        <span>Create New Bill</span>
                    </button>
                </div>
            </div>

            {/* Summary Cards */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '1.25rem',
                marginBottom: '2rem'
            }}>
                {/* Card 1: Total Bills */}
                <div style={{
                    background: '#FFFFFF',
                    borderRadius: '16px',
                    padding: '1.25rem 1.5rem',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.02)'
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748B', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase' }}>
                        <span>Total Bills Issued</span>
                        <Receipt size={18} style={{ color: '#1B6B3A' }} />
                    </div>
                    <div id="stat-total-bills" style={{ fontSize: '1.75rem', fontWeight: 900, color: '#0F172A', marginTop: '0.5rem' }}>
                        {records.length}
                    </div>
                </div>

                {/* Card 2: Total Items Sold */}
                <div style={{
                    background: '#FFFFFF',
                    borderRadius: '16px',
                    padding: '1.25rem 1.5rem',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.02)'
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748B', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase' }}>
                        <span>Total Items Sold</span>
                        <ShoppingBag size={18} style={{ color: '#0284C7' }} />
                    </div>
                    <div id="stat-total-items" style={{ fontSize: '1.75rem', fontWeight: 900, color: '#0F172A', marginTop: '0.5rem' }}>
                        {grandTotalItemsSold}
                    </div>
                </div>

                {/* Card 3: Total Billing Revenue */}
                <div style={{
                    background: 'linear-gradient(135deg, #F0FDF4 0%, #DCFCE7 100%)',
                    borderRadius: '16px',
                    padding: '1.25rem 1.5rem',
                    border: '1px solid #BBF7D0',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.02)'
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#166534', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase' }}>
                        <span>Total Billing Revenue</span>
                        <FileSpreadsheet size={18} style={{ color: '#1B6B3A' }} />
                    </div>
                    <div id="stat-total-revenue" style={{ fontSize: '1.75rem', fontWeight: 900, color: '#1B6B3A', marginTop: '0.5rem' }}>
                        ₹{grandTotalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                </div>
            </div>

            {/* Filter & Table Section */}
            <div style={{
                background: '#FFFFFF',
                borderRadius: '20px',
                border: '1px solid #E2E8F0',
                padding: '1.5rem',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)'
            }}>
                {/* Search Bar */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '1.5rem',
                    flexWrap: 'wrap',
                    gap: '1rem'
                }}>
                    <div style={{
                        position: 'relative',
                        flex: '1',
                        minWidth: '280px',
                        maxWidth: '500px'
                    }}>
                        <Search size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                        <input
                            id="input-search-records"
                            type="text"
                            placeholder="Search by customer name, bill ID, or product..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{
                                width: '100%',
                                padding: '0.65rem 1rem 0.65rem 2.6rem',
                                borderRadius: '12px',
                                border: '1px solid #CBD5E1',
                                fontSize: '0.9rem',
                                fontWeight: 500,
                                outline: 'none',
                                background: '#F8FAFC'
                            }}
                        />
                    </div>

                    {records.length > 0 && (
                        <button
                            id="btn-clear-all-records"
                            onClick={handleClearAll}
                            style={{
                                background: '#FEE2E2',
                                color: '#DC2626',
                                border: 'none',
                                padding: '0.55rem 1rem',
                                borderRadius: '10px',
                                fontWeight: 700,
                                fontSize: '0.825rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.4rem'
                            }}
                        >
                            <Trash2 size={15} /> Clear All Records
                        </button>
                    )}
                </div>

                {/* Table */}
                <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
                        <thead>
                            <tr style={{ background: '#F8FAFC', color: '#64748B', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid #E2E8F0' }}>
                                <th style={{ padding: '0.85rem 1rem' }}>BILLING ORDER #</th>
                                <th style={{ padding: '0.85rem 1rem' }}>CUSTOMER NAME</th>
                                <th style={{ padding: '0.85rem 1rem' }}>DATE & TIME</th>
                                <th style={{ padding: '0.85rem 1rem' }}>PRODUCTS SUMMARY</th>
                                <th style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>TOTAL QUANTITY</th>
                                <th style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>GRAND TOTAL</th>
                                <th style={{ padding: '0.85rem 1rem', textAlign: 'center', whiteSpace: 'nowrap', minWidth: '170px' }}>ACTIONS</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredRecords.map((record) => (
                                <tr 
                                    key={record.id}
                                    style={{ borderBottom: '1px solid #F1F5F9', transition: 'background 0.15s ease' }}
                                    onMouseOver={(e) => e.currentTarget.style.background = '#F8FAFC'}
                                    onMouseOut={(e) => e.currentTarget.style.background = '#FFFFFF'}
                                >
                                    {/* Bill ID */}
                                    <td style={{ padding: '1rem', fontWeight: 800, color: '#1B6B3A' }}>
                                        #{record.id}
                                    </td>

                                    {/* Customer Name */}
                                    <td style={{ padding: '1rem', fontWeight: 700, color: '#0F172A' }}>
                                        {record.customerName}
                                    </td>

                                    {/* Date & Time */}
                                    <td style={{ padding: '1rem', color: '#64748B', fontSize: '0.85rem' }}>
                                        {record.formattedDate}
                                    </td>

                                    {/* Products Summary */}
                                    <td style={{ padding: '1rem', color: '#334155' }}>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                                            {record.products?.slice(0, 2).map((p, idx) => (
                                                <span key={idx} style={{
                                                    background: '#F1F5F9',
                                                    color: '#334155',
                                                    padding: '0.2rem 0.5rem',
                                                    borderRadius: '6px',
                                                    fontSize: '0.78rem',
                                                    fontWeight: 600
                                                }}>
                                                    {p.name} ({p.quantity})
                                                </span>
                                            ))}
                                            {record.products?.length > 2 && (
                                                <span style={{
                                                    background: '#E2E8F0',
                                                    color: '#475569',
                                                    padding: '0.2rem 0.5rem',
                                                    borderRadius: '6px',
                                                    fontSize: '0.78rem',
                                                    fontWeight: 700
                                                }}>
                                                    +{record.products.length - 2} more
                                                </span>
                                            )}
                                        </div>
                                    </td>

                                    {/* Total Quantity */}
                                    <td style={{ padding: '1rem', textAlign: 'center', fontWeight: 700, color: '#0F172A' }}>
                                        {record.totalQuantity}
                                    </td>

                                    {/* Grand Total */}
                                    <td style={{ padding: '1rem', textAlign: 'right', fontWeight: 900, color: '#1B6B3A', fontSize: '0.95rem' }}>
                                        ₹{parseFloat(record.grandTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </td>

                                    {/* Actions */}
                                    <td style={{ padding: '1rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem' }}>
                                            <button
                                                id={`btn-rebill-${record.id}`}
                                                type="button"
                                                onClick={(e) => handleRebill(record, e)}
                                                style={{
                                                    background: '#ECFDF5',
                                                    color: '#065F46',
                                                    border: '1px solid #A7F3D0',
                                                    padding: '0.42rem 0.75rem',
                                                    borderRadius: '8px',
                                                    cursor: 'pointer',
                                                    fontWeight: 750,
                                                    fontSize: '0.78rem',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '0.35rem',
                                                    whiteSpace: 'nowrap',
                                                    flexShrink: 0
                                                }}
                                                title="Re-Bill this Order / Send to Billing"
                                            >
                                                <RotateCcw size={13} /> Re-Bill
                                            </button>

                                            <button
                                                id={`btn-details-${record.id}`}
                                                type="button"
                                                onClick={() => setSelectedRecord(record)}
                                                style={{
                                                    background: '#F0FDF4',
                                                    color: '#1B6B3A',
                                                    border: '1px solid #BBF7D0',
                                                    padding: '0.42rem 0.75rem',
                                                    borderRadius: '8px',
                                                    cursor: 'pointer',
                                                    fontWeight: 750,
                                                    fontSize: '0.78rem',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '0.35rem',
                                                    whiteSpace: 'nowrap',
                                                    flexShrink: 0
                                                }}
                                                title="View Bill Details"
                                            >
                                                <Eye size={14} /> Details
                                            </button>

                                            <button
                                                id={`btn-delete-${record.id}`}
                                                type="button"
                                                onClick={(e) => handleDeleteRecord(record.id, e)}
                                                style={{
                                                    background: '#FEE2E2',
                                                    color: '#EF4444',
                                                    border: '1px solid #FECACA',
                                                    padding: '0.42rem 0.55rem',
                                                    borderRadius: '8px',
                                                    cursor: 'pointer',
                                                    transition: 'all 0.2s ease',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    flexShrink: 0
                                                }}
                                                title="Delete Bill"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}

                            {filteredRecords.length === 0 && (
                                <tr>
                                    <td colSpan="7" style={{ padding: '3.5rem', textAlign: 'center', color: '#94A3B8' }}>
                                        <Receipt size={36} style={{ color: '#CBD5E1', marginBottom: '0.5rem' }} />
                                        <h4 style={{ margin: 0, fontWeight: 700, color: '#64748B' }}>No Billing Records Found</h4>
                                        <p style={{ margin: '0.25rem 0 1rem 0', fontSize: '0.85rem' }}>
                                            {searchTerm ? 'No results matched your search query.' : 'You have not submitted any bills yet.'}
                                        </p>
                                        {!searchTerm && (
                                            <button
                                                type="button"
                                                onClick={onNavigateToCreate ? onNavigateToCreate : () => navigate('/billing/simple')}
                                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm cursor-pointer"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                                                </svg>
                                                <span>Create First Bill</span>
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal: View Bill Details */}
            {selectedRecord && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(15, 23, 42, 0.5)',
                    backdropFilter: 'blur(4px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000,
                    padding: '1rem'
                }}>
                    <div style={{
                        background: '#FFFFFF',
                        borderRadius: '24px',
                        maxWidth: '650px',
                        width: '100%',
                        padding: '2rem',
                        boxShadow: '0 20px 40px rgba(0, 0, 0, 0.15)',
                        position: 'relative',
                        maxHeight: '90vh',
                        overflowY: 'auto'
                    }}>
                        {/* Modal Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <div>
                                <span style={{ background: '#F0FDF4', color: '#1B6B3A', padding: '0.25rem 0.6rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 800 }}>
                                    #{selectedRecord.id}
                                </span>
                                <h2 style={{ margin: '0.4rem 0 0 0', fontSize: '1.4rem', fontWeight: 800, color: '#0F172A' }}>
                                    Bill Details
                                </h2>
                            </div>
                            <button
                                onClick={() => setSelectedRecord(null)}
                                style={{ background: '#F1F5F9', border: 'none', borderRadius: '50%', padding: '8px', cursor: 'pointer', color: '#64748B' }}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Customer & Timestamp Info */}
                        <div style={{ background: '#F8FAFC', borderRadius: '14px', padding: '1rem 1.25rem', marginBottom: '1.5rem', border: '1px solid #E2E8F0' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                <span style={{ color: '#64748B', fontSize: '0.8rem', fontWeight: 700 }}>Customer Name</span>
                                <strong style={{ color: '#0F172A', fontSize: '0.95rem' }}>{selectedRecord.customerName}</strong>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#64748B', fontSize: '0.8rem', fontWeight: 700 }}>Date & Time</span>
                                <span style={{ color: '#475569', fontSize: '0.85rem' }}>{selectedRecord.formattedDate}</span>
                            </div>
                        </div>

                        {/* Items Table */}
                        <h4 style={{ margin: '0 0 0.75rem 0', fontSize: '0.95rem', fontWeight: 800, color: '#1E293B' }}>
                            Products List
                        </h4>
                        <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden', marginBottom: '1.5rem' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                                <thead>
                                    <tr style={{ background: '#F8FAFC', color: '#64748B', fontWeight: 800, borderBottom: '1px solid #E2E8F0' }}>
                                        <th style={{ padding: '0.6rem 0.85rem' }}>Product</th>
                                        <th style={{ padding: '0.6rem 0.85rem' }}>Selling Rate</th>
                                        <th style={{ padding: '0.6rem 0.85rem', textAlign: 'center' }}>Qty</th>
                                        <th style={{ padding: '0.6rem 0.85rem', textAlign: 'right' }}>Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {selectedRecord.products?.map((item, idx) => (
                                        <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                            <td style={{ padding: '0.65rem 0.85rem', fontWeight: 700, color: '#0F172A' }}>{item.name}</td>
                                            <td style={{ padding: '0.65rem 0.85rem', color: '#475569' }}>₹{parseFloat(item.rate).toFixed(2)}</td>
                                            <td style={{ padding: '0.65rem 0.85rem', textAlign: 'center', fontWeight: 700 }}>{item.quantity}</td>
                                            <td style={{ padding: '0.65rem 0.85rem', textAlign: 'right', fontWeight: 800, color: '#1B6B3A' }}>
                                                ₹{parseFloat(item.total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Modal Footer Totals */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '2px solid #F1F5F9', paddingTop: '1rem' }}>
                            <div>
                                <span style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700 }}>Total Items</span>
                                <strong style={{ fontSize: '1.1rem', color: '#0F172A' }}>{selectedRecord.totalQuantity}</strong>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <span style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontWeight: 700 }}>Grand Total</span>
                                <strong style={{ fontSize: '1.4rem', color: '#1B6B3A', fontWeight: 900 }}>
                                    ₹{parseFloat(selectedRecord.grandTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </strong>
                            </div>
                        </div>

                        {/* Modal Action Buttons */}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #E2E8F0', flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                onClick={() => setSelectedRecord(null)}
                                style={{
                                    padding: '0.55rem 1rem',
                                    borderRadius: '10px',
                                    border: '1px solid #CBD5E1',
                                    background: '#FFFFFF',
                                    color: '#475569',
                                    fontWeight: 700,
                                    fontSize: '0.82rem',
                                    cursor: 'pointer'
                                }}
                            >
                                Close
                            </button>
                            <button
                                id="btn-modal-rebill-order"
                                type="button"
                                onClick={() => {
                                    const rec = selectedRecord;
                                    setSelectedRecord(null);
                                    handleRebill(rec);
                                }}
                                style={{
                                    padding: '0.55rem 1.25rem',
                                    borderRadius: '10px',
                                    border: 'none',
                                    background: 'linear-gradient(135deg, #166534 0%, #15803D 100%)',
                                    color: '#FFFFFF',
                                    fontWeight: 800,
                                    fontSize: '0.82rem',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    boxShadow: '0 4px 12px rgba(22, 101, 52, 0.25)'
                                }}
                            >
                                <RotateCcw size={15} /> Re-Bill this Order (Send to Billing)
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BillingRecords;

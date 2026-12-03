import React, { useState, useMemo } from 'react';
import { Search, CheckCircle2, AlertTriangle, RefreshCw, Plus, Download, Building, Landmark, Trash2 } from 'lucide-react';

const ASSET_CATEGORIES = {
    computers: { label: 'Computers & Software', itRate: 0.40, slmYears: 3 },
    machinery: { label: 'Plant & Machinery', itRate: 0.15, slmYears: 15 },
    furniture: { label: 'Furniture & Fixtures', itRate: 0.10, slmYears: 10 },
    buildings: { label: 'Non-Residential Buildings', itRate: 0.10, slmYears: 30 },
    vehicles: { label: 'Motor Vehicles', itRate: 0.15, slmYears: 8 }
};

/**
 * Interactive Smart Vouching & Sampling audit engine over live expense vouchers.
 */
export function SmartVouchingWorkspace({ liveExpenses = [], scanResults, isScanning, onRunScan, formatCurrency }) {
    const [threshold, setThreshold] = useState(5000);
    const [voucherStatuses, setVoucherStatuses] = useState({});

    const sampledVouchers = useMemo(() => {
        return (liveExpenses || []).map((exp, idx) => {
            const amount = parseFloat(exp.amount) || 0;
            const id = exp.id || `exp-${idx}`;
            const status = voucherStatuses[id] || (amount >= threshold ? 'Sampled (High Value)' : 'Routine Check');
            return {
                id,
                vendor: exp.vendor || exp.merchant || exp.paid_to || exp.category || 'Vendor Expense',
                category: exp.category || 'Operating Expense',
                date: exp.date || exp.created_at?.split('T')[0] || 'Current FY',
                amount,
                status,
                hasProof: Boolean(exp.proof_file_path || exp.proof_files)
            };
        });
    }, [liveExpenses, threshold, voucherStatuses]);

    const vouchedCount = Object.values(voucherStatuses).filter(s => s === 'Vouched').length;
    const flaggedCount = Object.values(voucherStatuses).filter(s => s === 'Flagged').length;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <h2 style={{ fontSize: '16px', fontWeight: '850', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Search size={18} style={{ color: '#15803d' }} /> Smart Vouching &amp; Audit Sampler (SA 530)
                    </h2>
                    <p style={{ fontSize: '12.5px', color: '#64748B', margin: '4px 0 0 0' }}>
                        Stratified materiality sampling, documentary proof check, and anomaly detection over ledger transactions.
                    </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: '750', color: '#334155', background: '#F8FAFC', padding: '6px 12px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                        <span>Materiality (₹):</span>
                        <input
                            type="number"
                            min={0}
                            step={500}
                            value={threshold}
                            onChange={(e) => setThreshold(Number(e.target.value) || 0)}
                            style={{ width: '90px', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '4px 8px', fontSize: '12px', fontWeight: '800' }}
                        />
                    </label>
                    <button
                        type="button"
                        onClick={onRunScan}
                        disabled={isScanning}
                        style={{ padding: '9px 16px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: isScanning ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                        <RefreshCw size={14} /> {isScanning ? 'Scanning...' : 'Run AI Voucher Scan'}
                    </button>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
                <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>TOTAL LEDGER VOUCHERS</div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#0F172A', marginTop: '4px' }}>{sampledVouchers.length}</div>
                </div>
                <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>HIGH-VALUE SAMPLES (≥ ₹{threshold.toLocaleString()})</div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#D97706', marginTop: '4px' }}>{sampledVouchers.filter(v => v.amount >= threshold).length}</div>
                </div>
                <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>VERIFIED / VOUCHED</div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#15803d', marginTop: '4px' }}>{vouchedCount}</div>
                </div>
                <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>ANOMALY SCORE / FLAGGED</div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#EF4444', marginTop: '4px' }}>
                        {scanResults?.amlScore || `${flaggedCount} Flagged`}
                    </div>
                </div>
            </div>

            <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                        <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', fontSize: '12px', color: '#64748B', fontWeight: '800' }}>
                            <th style={{ padding: '14px 18px' }}>Party / Narration</th>
                            <th style={{ padding: '14px 18px' }}>Category</th>
                            <th style={{ padding: '14px 18px' }}>Date</th>
                            <th style={{ padding: '14px 18px' }}>Amount</th>
                            <th style={{ padding: '14px 18px' }}>Audit Classification</th>
                            <th style={{ padding: '14px 18px', textAlign: 'right' }}>Vouching Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {sampledVouchers.length === 0 ? (
                            <tr>
                                <td colSpan={6} style={{ padding: '28px', textAlign: 'center', color: '#94A3B8', fontStyle: 'italic', fontSize: '13px' }}>
                                    No expense vouchers found yet. Ledger transactions appear here automatically for audit sampling.
                                </td>
                            </tr>
                        ) : (
                            sampledVouchers.slice(0, 25).map((v) => (
                                <tr key={v.id} style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13px' }}>
                                    <td style={{ padding: '14px 18px', fontWeight: '800', color: '#0F172A' }}>{v.vendor}</td>
                                    <td style={{ padding: '14px 18px', color: '#475569', fontWeight: '600' }}>{v.category}</td>
                                    <td style={{ padding: '14px 18px', color: '#64748B' }}>{v.date}</td>
                                    <td style={{ padding: '14px 18px', fontWeight: '800', color: '#0F172A' }}>{formatCurrency ? formatCurrency(v.amount) : `₹${v.amount.toLocaleString()}`}</td>
                                    <td style={{ padding: '14px 18px' }}>
                                        <span style={{
                                            fontSize: '11px', fontWeight: '800', padding: '3px 9px', borderRadius: '12px', whiteSpace: 'nowrap',
                                            background: v.status === 'Vouched' ? '#DCFCE7' : (v.status === 'Flagged' ? '#FEE2E2' : (v.amount >= threshold ? '#FEF3C7' : '#F1F5F9')),
                                            color: v.status === 'Vouched' ? '#15803d' : (v.status === 'Flagged' ? '#DC2626' : (v.amount >= threshold ? '#B45309' : '#475569'))
                                        }}>
                                            {v.status}
                                        </span>
                                    </td>
                                    <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                                        <div style={{ display: 'inline-flex', gap: '8px' }}>
                                            <button
                                                type="button"
                                                onClick={() => setVoucherStatuses(prev => ({ ...prev, [v.id]: 'Vouched' }))}
                                                style={{ padding: '5px 10px', borderRadius: '6px', background: '#F0FDF4', color: '#15803d', border: '1px solid #BBF7D0', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                            >
                                                <CheckCircle2 size={13} /> Vouch
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setVoucherStatuses(prev => ({ ...prev, [v.id]: 'Flagged' }))}
                                                style={{ padding: '5px 10px', borderRadius: '6px', background: '#FFF1F2', color: '#E11D48', border: '1px solid #FECDD3', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                            >
                                                <AlertTriangle size={13} /> Flag
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

/**
 * Interactive Fixed Asset & Dual-Schedule Depreciation Calculator (Sched II vs Income Tax Sec 32).
 */
export function FixedAssetWorkspace({ allPracticeClients = [], formatCurrency }) {
    const [selectedClient, setSelectedClient] = useState(allPracticeClients[0]?.name || 'General Practice');
    const [assetName, setAssetName] = useState('');
    const [categoryKey, setCategoryKey] = useState('computers');
    const [cost, setCost] = useState('');
    const [halfYearRule, setHalfYearRule] = useState(false);
    const [assets, setAssets] = useState([
        { id: 1, name: 'Enterprise Audit Workstations (5 Units)', categoryKey: 'computers', cost: 450000, halfYear: false, client: 'Practice Block' },
        { id: 2, name: 'Office Modular Furnishing & HVAC', categoryKey: 'furniture', cost: 280000, halfYear: true, client: 'Practice Block' }
    ]);

    const handleAddAsset = (e) => {
        e.preventDefault();
        const numCost = parseFloat(cost) || 0;
        if (!assetName.trim() || numCost <= 0) return;
        setAssets(prev => [
            { id: Date.now(), name: assetName.trim(), categoryKey, cost: numCost, halfYear: halfYearRule, client: selectedClient },
            ...prev
        ]);
        setAssetName('');
        setCost('');
        setHalfYearRule(false);
    };

    const computedRows = useMemo(() => {
        return assets.map(a => {
            const cfg = ASSET_CATEGORIES[a.categoryKey] || ASSET_CATEGORIES.machinery;
            const effectiveItRate = a.halfYear ? cfg.itRate * 0.5 : cfg.itRate;
            const itDep = Math.round(a.cost * effectiveItRate);
            const itClosing = Math.max(0, a.cost - itDep);
            const coDepAnnual = Math.round((a.cost * 0.95) / cfg.slmYears);
            const coDep = a.halfYear ? Math.round(coDepAnnual * 0.5) : coDepAnnual;
            const timingDiff = itDep - coDep;
            return { ...a, label: cfg.label, itRatePct: `${Math.round(effectiveItRate * 100)}%`, itDep, itClosing, coDep, timingDiff };
        });
    }, [assets]);

    const totalCost = computedRows.reduce((s, r) => s + r.cost, 0);
    const totalItDep = computedRows.reduce((s, r) => s + r.itDep, 0);
    const totalCoDep = computedRows.reduce((s, r) => s + r.coDep, 0);

    const handleExportSchedule = () => {
        const header = 'Asset Name,Client,Category,Cost,Companies Act Dep,IT Act Sec 32 Dep,Closing WDV,Timing Diff\n';
        const rows = computedRows.map(r => `"${r.name}","${r.client}","${r.label}",${r.cost},${r.coDep},${r.itDep},${r.itClosing},${r.timingDiff}`).join('\n');
        const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `fixed_asset_schedule_${new Date().toISOString().split('T')[0]}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <h2 style={{ fontSize: '16px', fontWeight: '850', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Building size={18} style={{ color: '#15803d' }} /> Fixed Asset &amp; Depreciation Register (Sched II vs IT Act)
                    </h2>
                    <p style={{ fontSize: '12.5px', color: '#64748B', margin: '4px 0 0 0' }}>
                        Computes dual depreciation under Companies Act 2013 Schedule II and Income Tax Act Section 32 (including 180-day half-rate rule).
                    </p>
                </div>
                <button
                    type="button"
                    onClick={handleExportSchedule}
                    style={{ padding: '9px 16px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                    <Download size={14} /> Export Schedule CSV
                </button>
            </div>

            <form onSubmit={handleAddAsset} style={{ background: '#FFFFFF', padding: '20px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', alignItems: 'end' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>CLIENT ENTITY</label>
                    <select value={selectedClient} onChange={e => setSelectedClient(e.target.value)} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700' }}>
                        <option value="General Practice">General Practice</option>
                        {allPracticeClients.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                    </select>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>ASSET DESCRIPTION *</label>
                    <input type="text" value={assetName} onChange={e => setAssetName(e.target.value)} required placeholder="e.g. Server Rack, CNC Unit" style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '600' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>BLOCK OF ASSETS</label>
                    <select value={categoryKey} onChange={e => setCategoryKey(e.target.value)} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700' }}>
                        {Object.entries(ASSET_CATEGORIES).map(([k, v]) => (
                            <option key={k} value={k}>{v.label} ({Math.round(v.itRate * 100)}% IT)</option>
                        ))}
                    </select>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>ADDITION COST (₹) *</label>
                    <input type="number" min={1} value={cost} onChange={e => setCost(e.target.value)} required placeholder="150000" style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '600' }} />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '700', color: '#334155', paddingBottom: '10px', cursor: 'pointer' }}>
                    <input type="checkbox" checked={halfYearRule} onChange={e => setHalfYearRule(e.target.checked)} />
                    Put to use &lt; 180 days (50%)
                </label>
                <button type="submit" style={{ padding: '10px 14px', background: '#0F172A', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                    <Plus size={15} /> Add Block
                </button>
            </form>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>GROSS ASSET BLOCK</div>
                    <div style={{ fontSize: '22px', fontWeight: '900', color: '#0F172A', marginTop: '4px' }}>{formatCurrency ? formatCurrency(totalCost) : `₹${totalCost.toLocaleString()}`}</div>
                </div>
                <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>IT ACT SEC 32 DEPRECIATION</div>
                    <div style={{ fontSize: '22px', fontWeight: '900', color: '#15803d', marginTop: '4px' }}>{formatCurrency ? formatCurrency(totalItDep) : `₹${totalItDep.toLocaleString()}`}</div>
                </div>
                <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748B' }}>COMPANIES ACT SCHED II DEP.</div>
                    <div style={{ fontSize: '22px', fontWeight: '900', color: '#0284C7', marginTop: '4px' }}>{formatCurrency ? formatCurrency(totalCoDep) : `₹${totalCoDep.toLocaleString()}`}</div>
                </div>
            </div>

            <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                        <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', fontSize: '12px', color: '#64748B', fontWeight: '800' }}>
                            <th style={{ padding: '14px 18px' }}>Asset &amp; Entity</th>
                            <th style={{ padding: '14px 18px' }}>Block Rate</th>
                            <th style={{ padding: '14px 18px' }}>Gross Cost</th>
                            <th style={{ padding: '14px 18px' }}>Sched II (SLM)</th>
                            <th style={{ padding: '14px 18px' }}>IT Act (WDV)</th>
                            <th style={{ padding: '14px 18px' }}>Closing WDV</th>
                            <th style={{ padding: '14px 18px', textAlign: 'right' }}>DTA/DTL Diff</th>
                        </tr>
                    </thead>
                    <tbody>
                        {computedRows.map(row => (
                            <tr key={row.id} style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13px' }}>
                                <td style={{ padding: '14px 18px' }}>
                                    <div style={{ fontWeight: '800', color: '#0F172A' }}>{row.name}</div>
                                    <div style={{ fontSize: '11px', color: '#64748B' }}>{row.client} • {row.label}</div>
                                </td>
                                <td style={{ padding: '14px 18px', fontWeight: '700', color: '#1D4ED8' }}>{row.itRatePct}</td>
                                <td style={{ padding: '14px 18px', fontWeight: '750' }}>{formatCurrency ? formatCurrency(row.cost) : `₹${row.cost.toLocaleString()}`}</td>
                                <td style={{ padding: '14px 18px', color: '#0284C7', fontWeight: '750' }}>{formatCurrency ? formatCurrency(row.coDep) : `₹${row.coDep.toLocaleString()}`}</td>
                                <td style={{ padding: '14px 18px', color: '#15803d', fontWeight: '800' }}>{formatCurrency ? formatCurrency(row.itDep) : `₹${row.itDep.toLocaleString()}`}</td>
                                <td style={{ padding: '14px 18px', fontWeight: '800' }}>{formatCurrency ? formatCurrency(row.itClosing) : `₹${row.itClosing.toLocaleString()}`}</td>
                                <td style={{ padding: '14px 18px', textAlign: 'right', fontWeight: '800', color: row.timingDiff >= 0 ? '#D97706' : '#15803d' }}>
                                    {formatCurrency ? formatCurrency(Math.abs(row.timingDiff)) : `₹${Math.abs(row.timingDiff).toLocaleString()}`} ({row.timingDiff >= 0 ? 'DTL' : 'DTA'})
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

/**
 * Interactive Direct Bank BRS (Reconciliation) Engine.
 */
export function BankBrsWorkspace({ allPracticeClients = [], formatCurrency }) {
    const [selectedClient, setSelectedClient] = useState(allPracticeClients[0]?.name || 'General Practice');
    const [bookBalance, setBookBalance] = useState(500000);
    const [bankBalance, setBankBalance] = useState(535000);
    const [itemLabel, setItemLabel] = useState('');
    const [itemType, setItemType] = useState('unpresented_cheque');
    const [itemAmount, setItemAmount] = useState('');
    const [items, setItems] = useState([
        { id: 1, label: 'Cheque #4421 issued to vendor (not yet presented)', type: 'unpresented_cheque', amount: 45000 },
        { id: 2, label: 'NEFT customer deposit in clearing', type: 'uncredited_deposit', amount: 10000 }
    ]);

    const addReconcilingItem = (e) => {
        e.preventDefault();
        const amt = parseFloat(itemAmount) || 0;
        if (!itemLabel.trim() || amt <= 0) return;
        setItems(prev => [...prev, { id: Date.now(), label: itemLabel.trim(), type: itemType, amount: amt }]);
        setItemLabel('');
        setItemAmount('');
    };

    const unpresentedTotal = items.filter(i => i.type === 'unpresented_cheque').reduce((s, i) => s + i.amount, 0);
    const uncreditedTotal = items.filter(i => i.type === 'uncredited_deposit').reduce((s, i) => s + i.amount, 0);
    const bankChargeTotal = items.filter(i => i.type === 'bank_charge').reduce((s, i) => s + i.amount, 0);

    const adjustedBankBalance = (Number(bankBalance) || 0) - unpresentedTotal + uncreditedTotal + bankChargeTotal;
    const variance = adjustedBankBalance - (Number(bookBalance) || 0);
    const isBalanced = Math.abs(variance) < 0.01;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ background: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <h2 style={{ fontSize: '16px', fontWeight: '850', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Landmark size={18} style={{ color: '#15803d' }} /> Direct Bank BRS Reconciliation Engine
                    </h2>
                    <p style={{ fontSize: '12.5px', color: '#64748B', margin: '4px 0 0 0' }}>
                        Reconcile Cash Book balances against live Bank Statement figures, tracking unpresented cheques and deposits in transit.
                    </p>
                </div>
                <select value={selectedClient} onChange={e => setSelectedClient(e.target.value)} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700' }}>
                    <option value="General Practice">General Practice</option>
                    {allPracticeClients.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
                <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>CASH BOOK BALANCE (₹)</label>
                    <input type="number" value={bookBalance} onChange={e => setBookBalance(Number(e.target.value) || 0)} style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '15px', fontWeight: '900', color: '#0F172A' }} />
                </div>
                <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>BANK STATEMENT BALANCE (₹)</label>
                    <input type="number" value={bankBalance} onChange={e => setBankBalance(Number(e.target.value) || 0)} style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '15px', fontWeight: '900', color: '#0F172A' }} />
                </div>
                <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>RECONCILED BANK BALANCE</div>
                    <div style={{ fontSize: '22px', fontWeight: '900', color: '#0284C7', marginTop: '6px' }}>{formatCurrency ? formatCurrency(adjustedBankBalance) : `₹${adjustedBankBalance.toLocaleString()}`}</div>
                </div>
                <div style={{ background: isBalanced ? '#F0FDF4' : '#FEF2F2', padding: '18px', borderRadius: '14px', border: `1px solid ${isBalanced ? '#BBF7D0' : '#FECDD3'}` }}>
                    <div style={{ fontSize: '11px', fontWeight: '800', color: isBalanced ? '#15803d' : '#DC2626' }}>UNRECONCILED VARIANCE</div>
                    <div style={{ fontSize: '22px', fontWeight: '900', color: isBalanced ? '#15803d' : '#DC2626', marginTop: '6px' }}>
                        {isBalanced ? '✓ ₹0 Balanced' : (formatCurrency ? formatCurrency(variance) : `₹${variance.toLocaleString()}`)}
                    </div>
                </div>
            </div>

            <form onSubmit={addReconcilingItem} style={{ background: '#FFFFFF', padding: '20px', borderRadius: '16px', border: '1px solid #E2E8F0', display: 'grid', gridTemplateColumns: '2fr 1.2fr 1fr auto', gap: '12px', alignItems: 'end' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>RECONCILING ITEM / PARTICULARS *</label>
                    <input type="text" value={itemLabel} onChange={e => setItemLabel(e.target.value)} required placeholder="e.g. Cheque #8901 issued to supplier..." style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '600' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>ADJUSTMENT TYPE</label>
                    <select value={itemType} onChange={e => setItemType(e.target.value)} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700' }}>
                        <option value="unpresented_cheque">Less: Cheque Issued Not Presented</option>
                        <option value="uncredited_deposit">Add: Deposit in Transit</option>
                        <option value="bank_charge">Add: Unrecorded Bank Charge</option>
                    </select>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <label style={{ fontSize: '11px', fontWeight: '800', color: '#64748B' }}>AMOUNT (₹) *</label>
                    <input type="number" min={1} value={itemAmount} onChange={e => setItemAmount(e.target.value)} required placeholder="5000" style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '600' }} />
                </div>
                <button type="submit" style={{ padding: '10px 16px', background: '#15803d', color: '#FFFFFF', border: 'none', borderRadius: '8px', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Plus size={15} /> Add Entry
                </button>
            </form>

            <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                        <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', fontSize: '12px', color: '#64748B', fontWeight: '800' }}>
                            <th style={{ padding: '14px 18px' }}>Reconciling Particular</th>
                            <th style={{ padding: '14px 18px' }}>Impact Type</th>
                            <th style={{ padding: '14px 18px' }}>Amount</th>
                            <th style={{ padding: '14px 18px', textAlign: 'right' }}>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.map(it => (
                            <tr key={it.id} style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13px' }}>
                                <td style={{ padding: '14px 18px', fontWeight: '750', color: '#0F172A' }}>{it.label}</td>
                                <td style={{ padding: '14px 18px' }}>
                                    <span style={{ fontSize: '11px', fontWeight: '800', padding: '3px 9px', borderRadius: '12px', background: it.type === 'unpresented_cheque' ? '#FEF3C7' : '#EFF6FF', color: it.type === 'unpresented_cheque' ? '#B45309' : '#1D4ED8' }}>
                                        {it.type === 'unpresented_cheque' ? 'Less: Unpresented Cheque' : it.type === 'uncredited_deposit' ? 'Add: Uncredited Deposit' : 'Add: Bank Charge'}
                                    </span>
                                </td>
                                <td style={{ padding: '14px 18px', fontWeight: '800' }}>{formatCurrency ? formatCurrency(it.amount) : `₹${it.amount.toLocaleString()}`}</td>
                                <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                                    <button type="button" onClick={() => setItems(prev => prev.filter(x => x.id !== it.id))} style={{ border: 'none', background: 'transparent', color: '#EF4444', cursor: 'pointer' }} title="Remove entry">
                                        <Trash2 size={15} />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

import React, { useState, useEffect, useMemo } from 'react';
import { Calendar, Printer, X, Loader2, Receipt } from 'lucide-react';
import { billingService } from '../../services/billingService';

const getCurrentMonthStr = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const formatMonthLabel = (ym) => {
    if (!ym || !ym.includes('-')) return ym || '';
    const [y, m] = ym.split('-');
    const d = new Date(Number(y), Number(m) - 1, 1);
    return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
};

const parseInvoiceItems = (rawItems) => {
    if (!rawItems) return [];
    if (Array.isArray(rawItems)) return rawItems;
    if (typeof rawItems === 'string') {
        try {
            const parsed = JSON.parse(rawItems);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }
    return [];
};

const getInvoiceMonthKey = (inv) => {
    const rawDate = inv.invoice_date || inv.created_at || inv.date || inv.due_date;
    if (!rawDate) return '';
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) {
        const s = String(rawDate);
        return s.length >= 7 ? s.slice(0, 7) : '';
    }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const formatShortDate = (rawDate) => {
    if (!rawDate) return '-';
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return String(rawDate);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const MonthlyCustomerBillModal = ({
    isOpen,
    onClose,
    party,
    formatCurrency,
    businessName = 'Cliks Business'
}) => {
    const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthStr);
    const [allInvoices, setAllInvoices] = useState([]);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (!isOpen || !party) return;
        let cancelled = false;
        const loadInvoices = async () => {
            setIsLoading(true);
            try {
                const res = await billingService.getInvoices({ limit: 2000 });
                const list = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
                if (!cancelled) setAllInvoices(list);
            } catch (err) {
                console.error('[MonthlyCustomerBill] Failed to load invoices:', err);
                if (!cancelled) setAllInvoices([]);
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        };
        loadInvoices();
        return () => { cancelled = true; };
    }, [isOpen, party?.id]);

    const { monthlyInvoices, itemSummary, totals } = useMemo(() => {
        if (!party) {
            return {
                monthlyInvoices: [],
                itemSummary: [],
                totals: { count: 0, totalBilled: 0, totalPaid: 0, totalDue: 0 }
            };
        }

        const pId = party.id != null ? String(party.id) : '';
        const pName = String(party.name || '').trim().toLowerCase();
        const pEmail = String(party.email || '').trim().toLowerCase();

        const filtered = allInvoices.filter((inv) => {
            const invCustId = inv.customer_id != null ? String(inv.customer_id) : '';
            const invName = String(inv.client_name || inv.customer_name || '').trim().toLowerCase();
            const invEmail = String(inv.client_email || inv.customer_email || '').trim().toLowerCase();

            const matchesParty =
                (pId && invCustId && pId === invCustId) ||
                (pName && invName && pName === invName) ||
                (pEmail && invEmail && pEmail === invEmail);

            if (!matchesParty) return false;
            return getInvoiceMonthKey(inv) === selectedMonth;
        }).sort((a, b) => {
            const da = new Date(a.invoice_date || a.created_at || 0).getTime();
            const db = new Date(b.invoice_date || b.created_at || 0).getTime();
            return da - db;
        });

        const itemMap = new Map();
        let totalBilled = 0;
        let totalPaid = 0;
        let totalDue = 0;

        filtered.forEach((inv) => {
            const totalAmt = parseFloat(inv.total_amount ?? inv.amount ?? 0) || 0;
            const paidAmt = parseFloat(inv.paid_amount ?? (String(inv.status || '').toLowerCase() === 'paid' ? totalAmt : 0)) || 0;
            const dueAmt = inv.due_amount !== undefined && inv.due_amount !== null
                ? (parseFloat(inv.due_amount) || 0)
                : Math.max(0, totalAmt - paidAmt);

            totalBilled += totalAmt;
            totalPaid += paidAmt;
            totalDue += dueAmt;

            const items = parseInvoiceItems(inv.items);
            items.forEach((it) => {
                const itemName = String(it.name || it.product_name || it.description || 'Item').trim();
                const qty = parseFloat(it.quantity ?? it.qty ?? 1) || 0;
                const unit = String(it.unit || it.primary_unit || 'PCS');
                const lineTotal = parseFloat(it.total ?? it.amount ?? ((parseFloat(it.price || it.unit_price || 0) || 0) * qty)) || 0;

                const key = `${itemName.toLowerCase()}__${unit.toLowerCase()}`;
                const existing = itemMap.get(key) || { name: itemName, unit, qty: 0, amount: 0 };
                existing.qty += qty;
                existing.amount += lineTotal;
                itemMap.set(key, existing);
            });
        });

        return {
            monthlyInvoices: filtered,
            itemSummary: Array.from(itemMap.values()),
            totals: {
                count: filtered.length,
                totalBilled,
                totalPaid,
                totalDue
            }
        };
    }, [allInvoices, party, selectedMonth]);

    if (!isOpen || !party) return null;

    const handlePrintMonthlyBill = () => {
        const monthTitle = formatMonthLabel(selectedMonth);
        const printIframe = document.createElement('iframe');
        printIframe.style.position = 'fixed';
        printIframe.style.right = '0';
        printIframe.style.bottom = '0';
        printIframe.style.width = '0';
        printIframe.style.height = '0';
        printIframe.style.border = '0';
        document.body.appendChild(printIframe);

        const itemRowsHtml = itemSummary.length > 0
            ? itemSummary.map((it, idx) => `
                <tr>
                    <td>${idx + 1}</td>
                    <td><strong>${it.name}</strong></td>
                    <td style="text-align:center;">${it.qty} ${it.unit}</td>
                    <td style="text-align:right; font-weight:700;">${formatCurrency(it.amount)}</td>
                </tr>
            `).join('')
            : '';

        const invoiceRowsHtml = monthlyInvoices.map((inv) => {
            const totalAmt = parseFloat(inv.total_amount ?? inv.amount ?? 0) || 0;
            const paidAmt = parseFloat(inv.paid_amount ?? (String(inv.status || '').toLowerCase() === 'paid' ? totalAmt : 0)) || 0;
            const dueAmt = inv.due_amount !== undefined && inv.due_amount !== null
                ? (parseFloat(inv.due_amount) || 0)
                : Math.max(0, totalAmt - paidAmt);
            const items = parseInvoiceItems(inv.items);
            const itemDesc = items.length > 0
                ? items.map((it) => `${it.name || it.product_name || 'Item'} × ${it.quantity ?? it.qty ?? 1}`).join(', ')
                : (inv.notes || 'Order / Delivery');
            return `
                <tr>
                    <td>${formatShortDate(inv.invoice_date || inv.created_at)}</td>
                    <td><strong>${inv.invoice_number || `#${inv.id}`}</strong></td>
                    <td>${itemDesc}</td>
                    <td style="text-align:right;">${formatCurrency(totalAmt)}</td>
                    <td style="text-align:right; color:#059669;">${formatCurrency(paidAmt)}</td>
                    <td style="text-align:right; font-weight:700; color:${dueAmt > 0 ? '#B91C1C' : '#059669'};">${formatCurrency(dueAmt)}</td>
                </tr>
            `;
        }).join('');

        const doc = printIframe.contentWindow.document;
        doc.open();
        doc.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Monthly Consolidated Bill - ${party.name} (${monthTitle})</title>
                <style>
                    @page { size: A4; margin: 16mm; }
                    body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; color: #0F172A; margin: 0; padding: 0; font-size: 12px; }
                    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0F766E; padding-bottom: 12px; margin-bottom: 16px; }
                    .biz { font-size: 20px; font-weight: 800; color: #064E3B; }
                    .title { font-size: 16px; font-weight: 800; color: #0F766E; text-align: right; }
                    .meta { display: flex; justify-content: space-between; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 14px; margin-bottom: 16px; }
                    .cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
                    .card { border: 1px solid #E2E8F0; border-radius: 8px; padding: 10px; background: #FFF; }
                    .card-lbl { font-size: 10px; font-weight: 700; color: #64748B; text-transform: uppercase; }
                    .card-val { font-size: 15px; font-weight: 800; margin-top: 4px; }
                    h3 { font-size: 12px; font-weight: 800; text-transform: uppercase; color: #475569; margin: 14px 0 6px; letter-spacing: 0.04em; }
                    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
                    th { background: #F1F5F9; padding: 8px 10px; text-align: left; font-size: 11px; font-weight: 800; color: #475569; border-bottom: 1px solid #CBD5E1; }
                    td { padding: 7px 10px; border-bottom: 1px solid #F1F5F9; font-size: 11.5px; }
                    .footer { margin-top: 24px; border-top: 1px dashed #CBD5E1; padding-top: 10px; display: flex; justify-content: space-between; color: #64748B; font-size: 10.5px; }
                </style>
            </head>
            <body>
                <div class="header">
                    <div>
                        <div class="biz">${businessName}</div>
                        <div style="color:#64748B; margin-top:2px;">Consolidated Monthly Customer Bill</div>
                    </div>
                    <div class="title">
                        <div>${monthTitle}</div>
                        <div style="font-size:11px; color:#64748B; font-weight:600; margin-top:2px;">Generated: ${formatShortDate(new Date())}</div>
                    </div>
                </div>

                <div class="meta">
                    <div>
                        <div style="font-size:10px; font-weight:700; color:#64748B; text-transform:uppercase;">Bill To</div>
                        <div style="font-size:14px; font-weight:800; margin-top:2px;">${party.name}</div>
                        ${party.business_name ? `<div style="color:#475569;">${party.business_name}</div>` : ''}
                        ${party.phone_number || party.phone ? `<div style="color:#475569;">Phone: ${party.phone_number || party.phone}</div>` : ''}
                        ${party.address ? `<div style="color:#475569;">${party.address}</div>` : ''}
                    </div>
                    <div style="text-align:right;">
                        <div style="font-size:10px; font-weight:700; color:#64748B; text-transform:uppercase;">Billing Period</div>
                        <div style="font-weight:700; margin-top:2px;">${monthTitle}</div>
                        <div style="color:#475569; margin-top:2px;">Total Orders / Deliveries: ${totals.count}</div>
                    </div>
                </div>

                <div class="cards">
                    <div class="card">
                        <div class="card-lbl">Total Orders</div>
                        <div class="card-val">${totals.count}</div>
                    </div>
                    <div class="card">
                        <div class="card-lbl">Monthly Billed</div>
                        <div class="card-val">${formatCurrency(totals.totalBilled)}</div>
                    </div>
                    <div class="card">
                        <div class="card-lbl">Paid in Month</div>
                        <div class="card-val" style="color:#059669;">${formatCurrency(totals.totalPaid)}</div>
                    </div>
                    <div class="card">
                        <div class="card-lbl">Monthly Balance Due</div>
                        <div class="card-val" style="color:${totals.totalDue > 0 ? '#B91C1C' : '#059669'};">${formatCurrency(totals.totalDue)}</div>
                    </div>
                </div>

                ${itemSummary.length > 0 ? `
                    <h3>Item-Wise Quantity Summary (${monthTitle})</h3>
                    <table>
                        <thead>
                            <tr>
                                <th style="width:40px;">#</th>
                                <th>Item / Product</th>
                                <th style="text-align:center;">Total Quantity</th>
                                <th style="text-align:right;">Total Amount</th>
                            </tr>
                        </thead>
                        <tbody>${itemRowsHtml}</tbody>
                    </table>
                ` : ''}

                <h3>Date-Wise Deliveries &amp; Invoices</h3>
                <table>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Bill / Invoice #</th>
                            <th>Items / Particulars</th>
                            <th style="text-align:right;">Bill Amount</th>
                            <th style="text-align:right;">Paid</th>
                            <th style="text-align:right;">Balance Due</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${invoiceRowsHtml || '<tr><td colspan="6" style="text-align:center; padding:16px; color:#64748B;">No bills recorded for this month.</td></tr>'}
                    </tbody>
                </table>

                <div class="footer">
                    <span>Thank you for your continued business!</span>
                    <span>Net Monthly Payable: <strong>${formatCurrency(totals.totalDue)}</strong></span>
                </div>
            </body>
            </html>
        `);
        doc.close();
        setTimeout(() => {
            printIframe.contentWindow.focus();
            printIframe.contentWindow.print();
            setTimeout(() => {
                if (document.body.contains(printIframe)) {
                    document.body.removeChild(printIframe);
                }
            }, 1000);
        }, 200);
    };

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(15, 23, 42, 0.55)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 1100,
                backdropFilter: 'blur(8px)',
                padding: '1.5rem'
            }}
            onClick={onClose}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: '#FFFFFF',
                    width: '100%',
                    maxWidth: '880px',
                    maxHeight: '90vh',
                    borderRadius: '24px',
                    padding: '1.75rem 2rem',
                    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
                    border: '1px solid #E2E8F0',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1.25rem',
                    overflowY: 'auto'
                }}
            >
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Receipt size={20} />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '850', color: '#0F172A' }}>
                                Monthly Consolidated Bill — {party.name}
                            </h3>
                            <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: '#64748B', fontWeight: '600' }}>
                                Select a month to combine all recurring deliveries / invoices into one printable bill.
                            </p>
                        </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '0.4rem 0.75rem' }}>
                            <Calendar size={15} color="#059669" />
                            <input
                                type="month"
                                value={selectedMonth}
                                onChange={(e) => setSelectedMonth(e.target.value)}
                                style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '0.85rem', fontWeight: '700', color: '#0F172A', cursor: 'pointer' }}
                            />
                        </div>
                        <button
                            type="button"
                            onClick={handlePrintMonthlyBill}
                            disabled={isLoading || monthlyInvoices.length === 0}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '0.55rem 1.1rem',
                                borderRadius: '10px',
                                border: 'none',
                                background: monthlyInvoices.length === 0 ? '#CBD5E1' : 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                                color: '#FFFFFF',
                                fontWeight: '800',
                                fontSize: '0.84rem',
                                cursor: monthlyInvoices.length === 0 ? 'not-allowed' : 'pointer'
                            }}
                        >
                            <Printer size={15} /> Print Monthly Bill
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            style={{ border: 'none', background: '#F1F5F9', padding: '0.55rem', borderRadius: '10px', cursor: 'pointer', color: '#64748B' }}
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Summary Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.9rem' }}>
                    <div style={{ padding: '0.95rem 1.1rem', background: '#F8FAFC', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Deliveries / Bills</div>
                        <div style={{ fontSize: '1.3rem', fontWeight: '900', color: '#0F172A', marginTop: '4px' }}>{totals.count}</div>
                    </div>
                    <div style={{ padding: '0.95rem 1.1rem', background: '#EFF6FF', borderRadius: '14px', border: '1px solid #BFDBFE' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#1D4ED8', textTransform: 'uppercase' }}>Monthly Total</div>
                        <div style={{ fontSize: '1.3rem', fontWeight: '900', color: '#1E3A8A', marginTop: '4px' }}>{formatCurrency(totals.totalBilled)}</div>
                    </div>
                    <div style={{ padding: '0.95rem 1.1rem', background: '#ECFDF5', borderRadius: '14px', border: '1px solid #A7F3D0' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#047857', textTransform: 'uppercase' }}>Paid in Month</div>
                        <div style={{ fontSize: '1.3rem', fontWeight: '900', color: '#065F46', marginTop: '4px' }}>{formatCurrency(totals.totalPaid)}</div>
                    </div>
                    <div style={{ padding: '0.95rem 1.1rem', background: totals.totalDue > 0 ? '#FEF2F2' : '#ECFDF5', borderRadius: '14px', border: `1px solid ${totals.totalDue > 0 ? '#FECACA' : '#A7F3D0'}` }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: '800', color: totals.totalDue > 0 ? '#B91C1C' : '#047857', textTransform: 'uppercase' }}>Balance Due</div>
                        <div style={{ fontSize: '1.3rem', fontWeight: '900', color: totals.totalDue > 0 ? '#B91C1C' : '#065F46', marginTop: '4px' }}>{formatCurrency(totals.totalDue)}</div>
                    </div>
                </div>

                {isLoading ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: '#64748B', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem' }}>
                        <Loader2 size={28} className="animate-spin" color="#059669" />
                        <span style={{ fontWeight: '600' }}>Loading invoices for {formatMonthLabel(selectedMonth)}...</span>
                    </div>
                ) : monthlyInvoices.length === 0 ? (
                    <div style={{ padding: '2.5rem', textAlign: 'center', background: '#F8FAFC', borderRadius: '16px', border: '1px dashed #CBD5E1', color: '#64748B' }}>
                        <p style={{ margin: 0, fontWeight: '750', fontSize: '0.95rem', color: '#334155' }}>
                            No invoices or deliveries found for {party.name} in {formatMonthLabel(selectedMonth)}.
                        </p>
                        <p style={{ margin: '4px 0 0 0', fontSize: '0.8rem' }}>
                            Select another month above to view and print their monthly consolidated bill.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* Item-wise Summary (e.g., total water cans delivered in the month) */}
                        {itemSummary.length > 0 && (
                            <div style={{ border: '1px solid #E2E8F0', borderRadius: '14px', overflow: 'hidden' }}>
                                <div style={{ background: '#F0FDF4', padding: '0.65rem 1rem', borderBottom: '1px solid #DCFCE7', fontSize: '0.78rem', fontWeight: '800', color: '#166534', textTransform: 'uppercase' }}>
                                    Item-Wise Monthly Summary ({formatMonthLabel(selectedMonth)})
                                </div>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' }}>
                                    <thead style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                        <tr>
                                            <th style={{ padding: '0.6rem 1rem', textAlign: 'left', color: '#64748B', fontWeight: '800' }}>Item</th>
                                            <th style={{ padding: '0.6rem 1rem', textAlign: 'center', color: '#64748B', fontWeight: '800' }}>Total Qty</th>
                                            <th style={{ padding: '0.6rem 1rem', textAlign: 'right', color: '#64748B', fontWeight: '800' }}>Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {itemSummary.map((it, idx) => (
                                            <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                <td style={{ padding: '0.6rem 1rem', fontWeight: '750', color: '#0F172A' }}>{it.name}</td>
                                                <td style={{ padding: '0.6rem 1rem', textAlign: 'center', fontWeight: '800', color: '#059669' }}>{it.qty} {it.unit}</td>
                                                <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: '800', color: '#0F172A' }}>{formatCurrency(it.amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Date-wise Invoices Breakdown */}
                        <div style={{ border: '1px solid #E2E8F0', borderRadius: '14px', overflow: 'auto', maxHeight: '280px' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                <thead style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', position: 'sticky', top: 0 }}>
                                    <tr>
                                        <th style={{ padding: '0.65rem 1rem', textAlign: 'left', color: '#64748B', fontWeight: '800' }}>Date</th>
                                        <th style={{ padding: '0.65rem 1rem', textAlign: 'left', color: '#64748B', fontWeight: '800' }}>Invoice #</th>
                                        <th style={{ padding: '0.65rem 1rem', textAlign: 'left', color: '#64748B', fontWeight: '800' }}>Items</th>
                                        <th style={{ padding: '0.65rem 1rem', textAlign: 'right', color: '#64748B', fontWeight: '800' }}>Total</th>
                                        <th style={{ padding: '0.65rem 1rem', textAlign: 'right', color: '#64748B', fontWeight: '800' }}>Paid</th>
                                        <th style={{ padding: '0.65rem 1rem', textAlign: 'right', color: '#64748B', fontWeight: '800' }}>Due</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {monthlyInvoices.map((inv, idx) => {
                                        const totalAmt = parseFloat(inv.total_amount ?? inv.amount ?? 0) || 0;
                                        const paidAmt = parseFloat(inv.paid_amount ?? (String(inv.status || '').toLowerCase() === 'paid' ? totalAmt : 0)) || 0;
                                        const dueAmt = inv.due_amount !== undefined && inv.due_amount !== null
                                            ? (parseFloat(inv.due_amount) || 0)
                                            : Math.max(0, totalAmt - paidAmt);
                                        const items = parseInvoiceItems(inv.items);
                                        const itemDesc = items.length > 0
                                            ? items.map((it) => `${it.name || it.product_name || 'Item'} × ${it.quantity ?? it.qty ?? 1}`).join(', ')
                                            : (inv.notes || 'Order / Delivery');

                                        return (
                                            <tr key={inv.id || idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                <td style={{ padding: '0.65rem 1rem', color: '#475569', fontWeight: '600', whiteSpace: 'nowrap' }}>
                                                    {formatShortDate(inv.invoice_date || inv.created_at)}
                                                </td>
                                                <td style={{ padding: '0.65rem 1rem', fontWeight: '750', color: '#0F172A', whiteSpace: 'nowrap' }}>
                                                    {inv.invoice_number || `#${inv.id}`}
                                                </td>
                                                <td style={{ padding: '0.65rem 1rem', color: '#334155' }}>{itemDesc}</td>
                                                <td style={{ padding: '0.65rem 1rem', textAlign: 'right', fontWeight: '700' }}>{formatCurrency(totalAmt)}</td>
                                                <td style={{ padding: '0.65rem 1rem', textAlign: 'right', fontWeight: '700', color: '#059669' }}>{formatCurrency(paidAmt)}</td>
                                                <td style={{ padding: '0.65rem 1rem', textAlign: 'right', fontWeight: '800', color: dueAmt > 0 ? '#B91C1C' : '#059669' }}>{formatCurrency(dueAmt)}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default MonthlyCustomerBillModal;

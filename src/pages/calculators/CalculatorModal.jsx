import { parseEntryAmount } from '../../lib/bookEntry';
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, RefreshCw, Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useCurrency } from '../../context';
import DownloadDocumentModal from '../../components/common/DownloadDocumentModal';
import { useProtectedPdfDownload } from '../../hooks/useProtectedPdfDownload';
import { generateTabularReportPdfBytes } from '../../lib/pdfGenerator';
import { formatLoanTenure, getLoanTenureMonths, runCalculator } from './calculatorEngine';
import CalculatorVisuals from './CalculatorVisuals';
import CalculationBreakdownTable from './CalculationBreakdownTable';
import LoanTenureInput from './LoanTenureInput';

const buildInitialValues = (calculator) => {
    const out = {};
    (calculator?.fields || []).forEach((f) => {
        if (f.type === 'loan-tenure') {
            out[f.key] = '';
            out[f.unitKey] = f.defaultUnit || 'years';
        } else if (f.type === 'select') {
            out[f.key] = f.defaultValue ?? '';
        } else {
            out[f.key] = '';
        }
    });
    return out;
};

const escapeHtml = value => String(value).replace(/[&<>"']/g, character =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const csvText = value => /^[\s]*[=+@-]/.test(value) ? `'${value}` : value;

const CalculatorModal = ({ calculator, onClose, scenario }) => {
    const { currency, formatCurrency } = useCurrency();
    const { requestPdfDownload, downloadModalProps } = useProtectedPdfDownload();
    const [inputs, setInputs] = useState(() => buildInitialValues(calculator));
    const [submitted, setSubmitted] = useState(null);
    const fields = useMemo(() => calculator?.fields.filter(field => !field.when || field.when(inputs)) ?? [], [calculator, inputs]);

    useEffect(() => {
        if (!calculator) return undefined;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const onKey = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKey);
        };
    }, [calculator, onClose]);

    const hasCompleteInputs = useMemo(() => {
        if (!calculator) return false;
        return fields.every((field) => {
            if (field.type === 'text') return Boolean(inputs[field.key]?.trim());
            if (field.type === 'select') return Boolean(inputs[field.key]);
            if (field.type === 'loan-tenure') {
                return getLoanTenureMonths(inputs[field.key], inputs[field.unitKey]) !== null;
            }
            if (inputs[field.key] === '' || inputs[field.key] === null || inputs[field.key] === undefined) return false;
            const value = Number(inputs[field.key]);
            return Number.isFinite(value)
                && value >= (field.min ?? 0)
                && value <= (field.max ?? 1e15);
        });
    }, [calculator, fields, inputs]);

    const calculated = useMemo(() => {
        if (scenario) return scenario.result;
        if (!calculator || !hasCompleteInputs || (calculator.submitLabel && submitted !== inputs)) return null;
        return runCalculator(calculator.id, inputs);
    }, [calculator, hasCompleteInputs, inputs, scenario, submitted]);
    const canExport = Boolean((!scenario || scenario.valid) && calculated?.summaryMetrics.length && !calculated.validationError
        && calculated.summaryMetrics.every(metric => metric.format === 'text' || parseEntryAmount(metric.value) !== null));
    const result = useMemo(() => {
        if (!calculator) return { summaryMetrics: [] };
        if (scenario) return scenario.result;
        if (canExport) return calculated;
        return runCalculator(calculator.id, inputs, { empty: true });
    }, [calculator, canExport, calculated, inputs, scenario]);

    if (!calculator) return null;

    const Icon = calculator.icon;
    const symbol = calculator.isIndiaStatutory ? '₹' : (currency?.symbol || '₹');
    const formatMoney = (value) => {
        const numericValue = Number.isFinite(Number(value)) ? Number(value) : 0;
        if (scenario?.formatMoney) return scenario.formatMoney(numericValue);
        if (!calculator.isIndiaStatutory && typeof formatCurrency === 'function') return formatCurrency(numericValue);
        return `${symbol}${numericValue.toLocaleString(calculator.isIndiaStatutory ? 'en-IN' : undefined, {
            maximumFractionDigits: 2,
            minimumFractionDigits: 0,
        })}`;
    };

    const formatMetricValue = (m) => {
        if (m.currencyCode) {
            return new Intl.NumberFormat('en-IN', {
                style: 'currency', currency: m.currencyCode, minimumFractionDigits: 0, maximumFractionDigits: 2,
            }).format(parseEntryAmount(m.value) ?? 0);
        }
        if (calculator.id === 'retirement-wealth' && m.label === 'Years Until Retirement') {
            const age = Number(inputs.currentAge);
            const retirementAge = Number(inputs.retirementAge);
            return String(inputs.currentAge && Number.isInteger(age) && Number.isInteger(retirementAge)
                && age >= 1 && retirementAge <= 120 && retirementAge > age ? retirementAge - age : 0);
        }
        if (m.format === 'text') return String(m.value ?? 'Not calculated');
        const num = Number.isFinite(Number(m.value)) ? Number(m.value) : 0;
        if (m.format === 'percent') return num === 0 ? '0%' : `${num.toFixed(2)}%`;
        if (m.format === 'number') return Math.round(num).toLocaleString('en-IN');
        return formatMoney(num);
    };
    const formatBreakdownValue = (value) => (
        typeof value === 'number' ? formatMoney(value) : String(value ?? '')
    );
    const formatInputValue = (field) => (
        field.type === 'loan-tenure'
            ? formatLoanTenure(inputs[field.key], inputs[field.unitKey])
            : String(inputs[field.key] ?? '')
    );

    const schedule = result.scheduleRows ? {
        title: 'Repayment Schedule',
        columns: ['Month', calculator.id === 'loan-prepayment' ? 'Payment' : 'EMI', 'Principal Paid', 'Interest Paid', 'Balance'],
        rows: result.scheduleRows.map(({ month, payment, principal, interest, balance }) =>
            [`Month ${month}`, ...[payment, principal, interest, balance].map(formatMoney)]),
        emptyMessage: 'No repayments to display.',
    } : result.growthRows ? {
        title: 'Investment Growth Breakdown',
        columns: ['Period Ending', 'Contribution', 'Interest / Returns', 'Accumulated Balance'],
        rows: result.growthRows.map(({ period, contribution, earnings, balance }) =>
            [period, ...[contribution, earnings, balance].map(formatMoney)]),
        emptyMessage: 'No investment projections to display.',
    } : null;

    const tables = [
        ...(result.detailTables ?? []).map(table => ({
            ...table,
            rows: table.rows.map(row => row.map(value => typeof value === 'number' ? formatMoney(value) : value)),
        })),
        ...(schedule ? [schedule] : []),
    ];
    const reset = () => {
        setInputs(buildInitialValues(calculator));
        setSubmitted(null);
        scenario?.reset();
    };

    const handleExportCsv = () => {
        const rows = [
            ['Calculator', calculator.name],
            ['Assumptions', result.assumptions || ''],
            [],
            ['Inputs', 'Value'],
            ...fields.map(f => [f.label, f.type === 'text' ? csvText(formatInputValue(f)) : formatInputValue(f)]),
            [],
            ['Calculated Results', 'Value'],
            ...(result.summaryMetrics || []).map((m) => [m.label, formatMetricValue(m)]),
            ...(result.breakdownRows || []).map(([label, value]) => [label, formatBreakdownValue(value)]),
            ...(result.warning ? [['Warning', result.warning]] : []),
            ...tables.filter(table => table.rows.length).flatMap(table => [[], [table.title], table.columns,
                ...table.rows.map(row => table.protectText ? [csvText(row[0]), ...row.slice(1)] : row)]),
        ];
        const csv = rows
            .map((r) =>
                r
                    .map((cell) => {
                        const s = String(cell ?? '');
                        return /[,"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
                    })
                    .join(',')
            )
            .join('\n');

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${calculator.name.replace(/\s+/g, '_')}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleDownloadPdf = () => {
        const pdfRows = [
            ...fields.map((f) => ({ section: 'Input', item: f.label, value: formatInputValue(f) })),
            ...(result.summaryMetrics || []).map((m) => ({ section: 'Result', item: m.label, value: formatMetricValue(m) })),
            ...(result.breakdownRows || []).map(([k, v]) => ({ section: 'Breakdown', item: k, value: formatBreakdownValue(v) })),
            ...(result.warning ? [{ section: 'Warning', item: 'Calculation warning', value: result.warning }] : []),
            ...tables.flatMap(table => table.rows.map(([item, ...values]) => ({
                section: table.title,
                item,
                value: values.map((value, index) => `${table.columns[index + 1]}: ${value}`).join('; '),
            }))),
        ];
        requestPdfDownload({
            filename: `${calculator.name.replace(/\s+/g, '_')}.pdf`,
            source: () =>
                generateTabularReportPdfBytes({
                    title: calculator.name,
                    subtitle: calculator.description,
                    columns: [
                        { key: 'section', label: 'Section' },
                        { key: 'item', label: 'Metric / Parameter' },
                        { key: 'value', label: 'Value', align: 'right' },
                    ],
                    rows: pdfRows,
                }),
        });
    };

    const handlePrint = () => {
        const win = window.open('', '_blank', 'width=800,height=650');
        if (!win) return;
        const rowsHtml = [
            ...fields.map(field => `<tr><td>${field.label}</td><td style="text-align:right;font-weight:700;">${escapeHtml(formatInputValue(field))}</td></tr>`),
            ...(result.summaryMetrics || []).map((m) => `<tr><td>${m.label}</td><td style="text-align:right;font-weight:700;">${formatMetricValue(m)}</td></tr>`),
            ...(result.breakdownRows || []).map(([k, v]) => `<tr><td>${k}</td><td style="text-align:right;font-weight:700;">${formatBreakdownValue(v)}</td></tr>`),
            ...(result.warning ? [`<tr><td>Warning</td><td>${result.warning}</td></tr>`] : []),
        ].join('');
        const tablesHtml = tables.filter(table => table.rows.length).map(table => `
            <h3>${table.title}</h3>
            <table>
                <thead><tr>${table.columns.map(column => `<th>${escapeHtml(column)}</th>`).join('')}</tr></thead>
                <tbody>${table.rows.map(row => `<tr>${row.map(value => `<td>${escapeHtml(value)}</td>`).join('')}</tr>`).join('')}</tbody>
            </table>`).join('');
        win.document.write(`
            <!doctype html>
            <html>
                <head><title>${calculator.name}</title><style>body{font-family:Inter,system-ui,sans-serif;padding:24px;}table{width:100%;border-collapse:collapse;}td{padding:8px 4px;border-bottom:1px solid #E2E8F0;font-size:13px;}</style></head>
                <body>
                    <h2>${calculator.name}</h2>
                    <p style="color:#64748B;font-size:13px;">${calculator.description}</p>
                    <table>${rowsHtml}</table>
                    ${tablesHtml}
                    <p style="margin-top:16px;font-size:12px;color:#64748B;">${result.assumptions || ''}</p>
                </body>
            </html>
        `);
        win.document.close();
        win.focus();
        win.print();
    };

    const chartTotal = (result.chartData || []).reduce((sum, item) => sum + Math.max(0, parseEntryAmount(item.value) ?? 0), 0);

    return createPortal(
        <>
            <div
                role="presentation"
                onClick={onClose}
                style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(15, 23, 42, 0.55)',
                    backdropFilter: 'blur(6px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '1rem',
                    zIndex: 10000,
                }}
            >
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={calculator.name}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        background: 'var(--card-bg, #FFFFFF)',
                        color: 'var(--text-main, #0F172A)',
                        borderRadius: '20px',
                        border: '1px solid var(--border-color, #E2E8F0)',
                        width: '100%',
                        maxWidth: '880px',
                        maxHeight: 'min(90dvh, 100%)',
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)',
                    }}
                >
                    {/* Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.1rem 1.4rem', borderBottom: '1px solid var(--border-color, #E2E8F0)', flexShrink: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <div style={{ width: 38, height: 38, borderRadius: '10px', background: '#DCF2E4', color: '#1B6B3A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Icon size={20} />
                            </div>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 850 }}>{calculator.name}</h3>
                                <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: 'var(--text-muted, #64748B)' }}>
                                    {calculator.description}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            aria-label="Close calculator"
                            onClick={onClose}
                            style={{ border: 'none', background: 'var(--bg-color, #F1F5F9)', borderRadius: '10px', padding: '0.45rem', cursor: 'pointer', display: 'flex' }}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    {/* Body: Inputs on left, Results on right */}
                    <div style={{ padding: '1.3rem 1.4rem', overflowY: 'auto', flex: 1 }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '1.35rem', alignItems: 'start' }}>
                            {/* Left: Inputs */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1rem', borderRadius: '14px', background: 'var(--bg-color, #F8FAFC)', border: '1px solid var(--border-color, #E2E8F0)' }}>
                                {scenario?.inputs}
                                {fields.map((field) => (
                                    <div key={field.key}>
                                        {field.startsSection && <h4 style={{ fontSize: '0.82rem', margin: '0 0 0.6rem', fontWeight: 800 }}>{field.startsSection}</h4>}
                                        <label
                                            htmlFor={`calc-field-${field.key}`}
                                            style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted, #475569)', marginBottom: '0.3rem' }}
                                        >
                                            {field.label}
                                        </label>
                                        {field.type === 'select' ? (
                                            <select
                                                id={`calc-field-${field.key}`}
                                                value={inputs[field.key] ?? field.defaultValue}
                                                onChange={(e) => setInputs((p) => ({ ...p, [field.key]: e.target.value }))}
                                                style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.84rem', background: 'var(--card-bg, #FFFFFF)', boxSizing: 'border-box' }}
                                            >
                                                {field.options.map((opt) => (
                                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                ))}
                                            </select>
                                        ) : field.type === 'loan-tenure' ? (
                                            <LoanTenureInput
                                                field={field}
                                                value={inputs[field.key]}
                                                unit={inputs[field.unitKey]}
                                                onValueChange={(value) => setInputs((p) => ({ ...p, [field.key]: value }))}
                                                onUnitChange={(unit) => setInputs((p) => ({ ...p, [field.unitKey]: unit }))}
                                            />
                                        ) : (
                                            <input
                                                id={`calc-field-${field.key}`}
                                                type={field.type === 'text' ? 'text' : 'number'}
                                                maxLength={field.type === 'text' ? 120 : undefined}
                                                min={field.min ?? 0}
                                                max={field.max ?? 1e15}
                                                step={field.step ?? 'any'}
                                                placeholder={field.placeholder || 'Enter a value'}
                                                value={inputs[field.key] ?? ''}
                                                onChange={(e) => {
                                                    setInputs((p) => ({ ...p, [field.key]: e.target.value }));
                                                }}
                                                style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '10px', border: '1px solid var(--border-color, #CBD5E1)', fontSize: '0.86rem', fontWeight: 700, boxSizing: 'border-box' }}
                                            />
                                        )}
                                    </div>
                                ))}
                                {calculator.submitLabel && (
                                    <button type="button" disabled={!hasCompleteInputs} onClick={() => setSubmitted(inputs)}
                                        style={{ padding: '0.6rem', borderRadius: 9, color: '#fff', background: '#1B6B3A', fontWeight: 750, opacity: hasCompleteInputs ? 1 : 0.55 }}>
                                        {calculator.submitLabel}
                                    </button>
                                )}
                            </div>

                            {/* Right: Calculated Results */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                                {calculated?.validationError && (
                                    <p role="status" style={{ margin: 0, color: 'var(--text-muted, #64748B)', fontSize: '0.8rem' }}>
                                        {calculated.validationError}
                                    </p>
                                )}
                                {result.warning && (
                                    <p role="alert" style={{ margin: 0, padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid #FCD34D', background: 'var(--accent-warning-bg, #FFFBEB)', color: 'var(--accent-warning, #92400E)', fontSize: '0.8rem', fontWeight: 700 }}>
                                        {result.warning}
                                    </p>
                                )}
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.7rem' }}>
                                    {(result.summaryMetrics || []).map((m) => (
                                        <div
                                            key={m.label}
                                            style={{
                                                padding: '0.85rem 0.95rem',
                                                borderRadius: '12px',
                                                border: m.primary ? '1.5px solid #1B6B3A' : '1px solid var(--border-color, #E2E8F0)',
                                                background: m.primary ? '#ECFDF5' : 'var(--card-bg, #FFFFFF)',
                                            }}
                                        >
                                            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: m.primary ? '#065F46' : '#64748B', textTransform: 'uppercase' }}>
                                                {m.label}
                                            </div>
                                            <div style={{ fontSize: '1.12rem', fontWeight: 900, color: m.primary ? '#1B6B3A' : 'var(--text-main, #0F172A)', marginTop: '3px' }}>
                                                {formatMetricValue(m)}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {result.chartData && (
                                    <div style={{ padding: '0.9rem', borderRadius: '12px', border: '1px solid var(--border-color, #E2E8F0)' }}>
                                        <div style={{ fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.5rem' }}>Visual Breakdown</div>
                                        <div style={{ display: 'flex', height: '12px', borderRadius: '999px', overflow: 'hidden', background: '#E2E8F0', marginBottom: '0.65rem' }}>
                                            {Number.isFinite(chartTotal) && chartTotal > 0 && result.chartData.map((d) => {
                                                const pct = (Math.max(0, parseEntryAmount(d.value) ?? 0) / chartTotal) * 100;
                                                return <div key={d.label} style={{ width: `${pct}%`, background: d.color }} />;
                                            })}
                                        </div>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.74rem' }}>
                                            {result.chartData.map((d) => (
                                                <span key={d.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700 }}>
                                                    <span style={{ width: 9, height: 9, borderRadius: '50%', background: d.color }} />
                                                    {d.label}: {formatMoney(Number(d.value) || 0)}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {result.breakdownRows && result.breakdownRows.length > 0 && (
                                    <div style={{ padding: '0.85rem 1rem', borderRadius: '12px', border: '1px solid var(--border-color, #E2E8F0)' }}>
                                        {result.breakdownRows.map(([k, v], idx) => (
                                            <div
                                                key={k}
                                                style={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    padding: '0.45rem 0',
                                                    borderBottom: idx === result.breakdownRows.length - 1 ? 'none' : '1px solid var(--border-color, #F1F5F9)',
                                                    fontSize: '0.8rem',
                                                }}
                                            >
                                                <span style={{ color: 'var(--text-muted, #475569)', fontWeight: 600 }}>{k}</span>
                                                <span style={{ fontWeight: 800 }}>{formatBreakdownValue(v)}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <CalculatorVisuals visuals={result.visuals} formatMoney={formatMoney} />

                                {result.assumptions && (
                                    <p style={{ margin: 0, fontSize: '0.73rem', color: 'var(--text-muted, #64748B)', fontStyle: 'italic' }}>
                                        Note (Estimated): {result.assumptions}
                                    </p>
                                )}
                            </div>
                        </div>

                        {tables.map(table => <CalculationBreakdownTable key={table.title} {...table} />)}
                    </div>

                    {/* Footer */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', padding: '0.9rem 1.4rem', borderTop: '1px solid var(--border-color, #E2E8F0)', background: 'var(--bg-color, #F8FAFC)', flexShrink: 0 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <button
                                type="button"
                                onClick={reset}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.85rem', borderRadius: '9px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#334155', fontWeight: 750, fontSize: '0.76rem', cursor: 'pointer' }}
                            >
                                <RefreshCw size={14} /> Reset
                            </button>
                            <button
                                type="button"
                                disabled={!canExport}
                                onClick={handleExportCsv}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.85rem', borderRadius: '9px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#334155', fontWeight: 750, fontSize: '0.76rem', cursor: canExport ? 'pointer' : 'not-allowed', opacity: canExport ? 1 : 0.55 }}
                            >
                                <FileSpreadsheet size={14} /> Export CSV
                            </button>
                            <button
                                type="button"
                                disabled={!canExport}
                                onClick={handleDownloadPdf}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.85rem', borderRadius: '9px', border: 'none', background: '#1B6B3A', color: '#FFFFFF', fontWeight: 750, fontSize: '0.76rem', cursor: canExport ? 'pointer' : 'not-allowed', opacity: canExport ? 1 : 0.55 }}
                            >
                                <Download size={14} /> Download PDF
                            </button>
                            <button
                                type="button"
                                disabled={!canExport}
                                onClick={handlePrint}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.85rem', borderRadius: '9px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#334155', fontWeight: 750, fontSize: '0.76rem', cursor: canExport ? 'pointer' : 'not-allowed', opacity: canExport ? 1 : 0.55 }}
                            >
                                <Printer size={14} /> Print
                            </button>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            style={{ padding: '0.5rem 1.05rem', borderRadius: '9px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#0F172A', fontWeight: 800, fontSize: '0.76rem', cursor: 'pointer' }}
                        >
                            Close
                        </button>
                    </div>
                </div>
            </div>
            <DownloadDocumentModal {...downloadModalProps} />
        </>,
        document.body
    );
};

export default CalculatorModal;

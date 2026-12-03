import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { escapeCsvCell, parseCsvText } from '../../utils/csvHelper';

/**
 * Reusable 3-step CSV Bulk Import modal (Upload -> Column Mapping -> Preview -> Import).
 */
const CsvBulkImportModal = ({
    isOpen,
    onClose,
    title,
    subtitle,
    accentColor = '#059669',
    accentGradient = 'linear-gradient(135deg, #059669 0%, #047857 100%)',
    systemFields = [],
    previewColumns = [],
    sampleRows = [],
    templateFilename = 'cliks_template.csv',
    entityPluralLabel = 'records',
    isImporting = false,
    onImport
}) => {
    const [step, setStep] = useState('upload');
    const [csvHeaders, setCsvHeaders] = useState([]);
    const [csvRows, setCsvRows] = useState([]);
    const [columnMap, setColumnMap] = useState({});
    const [parsedRecords, setParsedRecords] = useState([]);
    const [fileName, setFileName] = useState('');

    if (!isOpen) return null;

    const resetAndClose = () => {
        setStep('upload');
        setCsvHeaders([]);
        setCsvRows([]);
        setColumnMap({});
        setParsedRecords([]);
        setFileName('');
        onClose();
    };

    const handleFileUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setFileName(file.name);

        const reader = new FileReader();
        reader.onload = (event) => {
            const allRows = parseCsvText(event.target?.result || '');
            if (allRows.length < 2) {
                alert(`The uploaded file must contain a header row and at least one ${entityPluralLabel} row.`);
                return;
            }
            const headers = allRows[0].map((h) => h.trim());
            const dataRows = allRows.slice(1);
            setCsvHeaders(headers);
            setCsvRows(dataRows);

            const initialMap = {};
            systemFields.forEach((field) => {
                const exactMatch = headers.find((h) => h.toLowerCase() === field.key.toLowerCase());
                if (exactMatch) {
                    initialMap[field.key] = exactMatch;
                    return;
                }
                const matched = headers.find((h) => {
                    const clean = h.toLowerCase();
                    return (field.synonyms || []).some((syn) => clean === syn || clean.includes(syn));
                });
                initialMap[field.key] = matched || '';
            });
            setColumnMap(initialMap);
            setStep('mapping');
        };
        reader.readAsText(file);
    };

    const handleProceedToPreview = () => {
        const missingRequired = systemFields.filter((f) => f.required && !columnMap[f.key]);
        if (missingRequired.length > 0) {
            alert(`Please map the following required field(s): ${missingRequired.map((f) => f.label).join(', ')}`);
            return;
        }

        const records = csvRows.map((row, idx) => {
            const obj = {};
            systemFields.forEach((f) => {
                const headerName = columnMap[f.key];
                const headerIdx = csvHeaders.indexOf(headerName);
                let val = headerIdx > -1 ? row[headerIdx] : '';
                val = val !== undefined && val !== null ? val.trim() : '';

                if (f.type === 'number') {
                    if (val === '') {
                        obj[f.key] = f.defaultNum !== undefined ? f.defaultNum : '';
                    } else {
                        const parsed = parseFloat(val);
                        obj[f.key] = Number.isNaN(parsed) ? '' : parsed;
                    }
                } else if (f.type === 'int') {
                    if (val === '') {
                        obj[f.key] = f.defaultNum !== undefined ? f.defaultNum : '';
                    } else {
                        const parsed = parseInt(val, 10);
                        obj[f.key] = Number.isNaN(parsed) ? '' : parsed;
                    }
                } else {
                    obj[f.key] = val;
                }
            });
            return { rowNumber: idx + 2, ...obj };
        });

        setParsedRecords(records);
        setStep('preview');
    };

    const requiredFields = systemFields.filter((f) => f.required);
    const hasInvalidRows = parsedRecords.some((rec) => requiredFields.some((rf) => !rec[rf.key]));

    const handleExecuteImport = async () => {
        if (hasInvalidRows) {
            alert('Validation failed: Some rows are missing required fields.');
            return;
        }
        await onImport(parsedRecords);
        resetAndClose();
    };

    const generateTemplate = () => {
        const headers = systemFields.map((f) => f.key);
        const lines = [
            headers.join(','),
            ...sampleRows.map((sample) => headers.map((h) => escapeCsvCell(sample[h] ?? '')).join(','))
        ];
        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', templateFilename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(8px)', padding: '2rem' }}>
            <div style={{ background: 'white', width: '100%', maxWidth: step === 'preview' ? '960px' : '600px', borderRadius: '24px', padding: '2rem', boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: accentGradient, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
                            <Download size={20} style={{ transform: 'rotate(180deg)' }} />
                        </div>
                        <div>
                            <h3 style={{ fontSize: '1.2rem', fontWeight: '900', color: '#0F172A', margin: 0 }}>{title}</h3>
                            <p style={{ fontSize: '0.8rem', color: '#64748B', margin: 0 }}>{subtitle}</p>
                        </div>
                    </div>
                    <button onClick={resetAndClose} style={{ border: 'none', background: '#F1F5F9', color: '#64748B', padding: '0.5rem', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={18} /></button>
                </div>

                {step === 'upload' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        <div style={{ border: '2px dashed #CBD5E1', borderRadius: '16px', padding: '2.5rem 1.5rem', textAlign: 'center', background: '#F8FAFC', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', position: 'relative' }}>
                            <input type="file" accept=".csv" onChange={handleFileUpload} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
                            <div style={{ width: '50px', height: '50px', borderRadius: '50%', background: `${accentColor}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: accentColor }}>
                                <Download size={22} style={{ transform: 'rotate(180deg)' }} />
                            </div>
                            <div>
                                <p style={{ margin: 0, fontWeight: '800', color: '#1E293B', fontSize: '0.95rem' }}>Drag & Drop your CSV file here</p>
                                <p style={{ margin: '4px 0 0 0', color: '#64748B', fontSize: '0.8rem', fontWeight: '500' }}>or click to browse your computer (.csv only)</p>
                            </div>
                        </div>

                        <div style={{ background: '#FFFBEB', border: '1px solid #FEF3C7', padding: '1rem', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: '800', color: '#B45309' }}>Need a sample template?</h4>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748B', fontWeight: '600', lineHeight: '1.4' }}>
                                Download a CSV template with all supported database columns or upload a CSV previously downloaded from this page.
                            </p>
                            <button
                                type="button"
                                onClick={generateTemplate}
                                style={{ width: 'fit-content', border: 'none', background: '#FEF3C7', color: '#B45309', padding: '0.5rem 1rem', borderRadius: '8px', fontSize: '0.8rem', fontWeight: '800', cursor: 'pointer' }}
                            >
                                Download CSV Template
                            </button>
                        </div>
                    </div>
                )}

                {step === 'mapping' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                        <div style={{ background: '#EFF6FF', border: '1px solid #DBEAFE', padding: '0.9rem 1rem', borderRadius: '14px', color: '#1E40AF', fontSize: '0.82rem', fontWeight: '600' }}>
                            Found <strong>{csvHeaders.length} columns</strong> and <strong>{csvRows.length} rows</strong> in <strong>{fileName}</strong>. Unmapped fields will use defaults.
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', background: '#F8FAFC', padding: '1.15rem', borderRadius: '16px', border: '1px solid #E2E8F0' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', gap: '1rem', paddingBottom: '0.5rem', borderBottom: '2px solid #CBD5E1', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>
                                <span>Database Field</span>
                                <span>CSV Column</span>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: '38vh', overflowY: 'auto', paddingRight: '4px' }}>
                                {systemFields.map((field) => (
                                    <div key={field.key} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', alignItems: 'center', gap: '1rem' }}>
                                        <span style={{ fontSize: '0.83rem', fontWeight: '800', color: '#1E293B' }}>{field.label}</span>
                                        <select
                                            value={columnMap[field.key] || ''}
                                            onChange={(e) => setColumnMap({ ...columnMap, [field.key]: e.target.value })}
                                            style={{ width: '100%', padding: '0.55rem', borderRadius: '10px', border: '1px solid #CBD5E1', outline: 'none', background: 'white', fontSize: '0.83rem', fontWeight: '700', color: columnMap[field.key] ? '#1E293B' : '#94A3B8' }}
                                        >
                                            <option value="">-- Unmapped (Use Default) --</option>
                                            {csvHeaders.map((header, idx) => (
                                                <option key={idx} value={header}>{header}</option>
                                            ))}
                                        </select>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <button type="button" onClick={() => setStep('upload')} style={{ padding: '0.65rem 1.25rem', borderRadius: '10px', background: '#F1F5F9', color: '#475569', border: '1px solid #E2E8F0', fontWeight: '750', fontSize: '0.82rem', cursor: 'pointer' }}>
                                Back
                            </button>
                            <button type="button" onClick={handleProceedToPreview} style={{ padding: '0.65rem 1.5rem', borderRadius: '10px', background: accentGradient, color: 'white', border: 'none', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer' }}>
                                Proceed to Preview
                            </button>
                        </div>
                    </div>
                )}

                {step === 'preview' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                        <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '0.9rem 1rem', borderRadius: '14px', color: '#065F46', fontSize: '0.82rem', fontWeight: '600' }}>
                            <strong>Ready to Import!</strong> {Object.values(columnMap).filter(Boolean).length} database columns mapped for your logged-in account.
                        </div>

                        <div style={{ border: '1px solid #E2E8F0', borderRadius: '14px', overflow: 'auto', maxHeight: '42vh' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                                <thead style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', position: 'sticky', top: 0, zIndex: 1 }}>
                                    <tr>
                                        <th style={{ padding: '0.7rem', fontWeight: '800', color: '#64748B' }}>Row</th>
                                        {previewColumns.map((col) => (
                                            <th key={col.key} style={{ padding: '0.7rem', fontWeight: '800', color: '#64748B', whiteSpace: 'nowrap' }}>{col.label}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {parsedRecords.map((rec, idx) => {
                                        const rowInvalid = requiredFields.some((rf) => !rec[rf.key]);
                                        return (
                                            <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9', background: rowInvalid ? '#FEF2F2' : 'transparent' }}>
                                                <td style={{ padding: '0.7rem', color: '#64748B', fontWeight: '700' }}>{rec.rowNumber}</td>
                                                {previewColumns.map((col) => (
                                                    <td key={col.key} style={{ padding: '0.7rem', color: '#1E293B', fontWeight: col.bold ? '800' : '500', whiteSpace: 'nowrap' }}>
                                                        {col.render ? col.render(rec[col.key], rec) : (rec[col.key] !== '' && rec[col.key] !== undefined ? rec[col.key] : '—')}
                                                    </td>
                                                ))}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <button type="button" onClick={() => setStep('mapping')} style={{ padding: '0.65rem 1.25rem', borderRadius: '10px', background: '#F1F5F9', color: '#475569', border: '1px solid #E2E8F0', fontWeight: '750', fontSize: '0.82rem', cursor: 'pointer' }}>
                                Back to Mapping
                            </button>
                            <button
                                type="button"
                                onClick={handleExecuteImport}
                                disabled={isImporting || hasInvalidRows}
                                style={{ padding: '0.65rem 1.75rem', borderRadius: '10px', background: accentGradient, color: 'white', border: 'none', fontWeight: '800', fontSize: '0.82rem', cursor: hasInvalidRows ? 'not-allowed' : 'pointer' }}
                            >
                                {isImporting ? `Importing ${entityPluralLabel}...` : `Import ${parsedRecords.length} ${entityPluralLabel}`}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CsvBulkImportModal;

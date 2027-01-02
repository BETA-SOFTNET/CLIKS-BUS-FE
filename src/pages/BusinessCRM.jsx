import React, { useState, useEffect } from 'react';
import { useAuth } from '../context';
import { applyTableFilters } from '../utils/filterUtils';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { 
    UserPlus, 
    Search, 
    Filter, 
    MoreHorizontal, 
    Mail, 
    Phone, 
    Building2,
    TrendingUp,
    Clock,
    CheckCircle2,
    AlertCircle,
    X,
    Briefcase,
    Globe,
    IndianRupee,
    User,
    Plus,
    Edit2,
    Trash2,
    ArrowUpRight,
    ArrowDownLeft,
    FileText,
    Share2,
    Download,
    BarChart3,
    Calendar,
    Send,
    Tag,
    AlertTriangle,
    Percent,
    ChevronDown,
    Check,
    Calculator,
    Store,
    IdCard,
    Link,
    Bell,
    Star,
    MapPin,
    CreditCard,
    Loader2,
    Printer
} from 'lucide-react';
import '../App.css';
import { crmService } from '../services/crmService';
import { customerService } from '../services/customerService';
import { complianceService } from '../services/complianceService';
import { settingsService } from '../services/settingsService';
import { loyaltyService } from '../services/loyaltyService';
import { customConfirm } from '../utils/customConfirm';
import FilterableTableHead from '../components/FilterableTableHead';
import { useCurrency } from '../context';
import { useRegion } from '../context/RegionContext';
import { apiClient } from '../api/client';
import { getPlanLimit } from '../utils/subscriptionUtils';
import { downloadRecordsAsCsv, escapeCsvCell } from '../utils/csvHelper';
import MonthlyCustomerBillModal from '../components/crm/MonthlyCustomerBillModal';

const COUNTRIES = [
    { code: 'IN', name: 'India', dialCode: '+91', flag: '🇮🇳', minDigits: 10, maxDigits: 10, digits: 10 },
    { code: 'US', name: 'United States', dialCode: '+1', flag: '🇺🇸', minDigits: 10, maxDigits: 10, digits: 10 },
    { code: 'GB', name: 'United Kingdom', dialCode: '+44', flag: '🇬🇧', minDigits: 10, maxDigits: 11, digits: 10 },
    { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', flag: '🇦🇪', minDigits: 9, maxDigits: 9, digits: 9 },
    { code: 'SG', name: 'Singapore', dialCode: '+65', flag: '🇸🇬', minDigits: 8, maxDigits: 8, digits: 8 },
    { code: 'MY', name: 'Malaysia', dialCode: '+60', flag: '🇲🇾', minDigits: 9, maxDigits: 10, digits: 10 },
    { code: 'AU', name: 'Australia', dialCode: '+61', flag: '🇦🇺', minDigits: 9, maxDigits: 9, digits: 9 },
    { code: 'CA', name: 'Canada', dialCode: '+1', flag: '🇨🇦', minDigits: 10, maxDigits: 10, digits: 10 },
    { code: 'DE', name: 'Germany', dialCode: '+49', flag: '🇩🇪', minDigits: 10, maxDigits: 11, digits: 11 },
    { code: 'FR', name: 'France', dialCode: '+33', flag: '🇫🇷', minDigits: 9, maxDigits: 9, digits: 9 },
    { code: 'JP', name: 'Japan', dialCode: '+81', flag: '🇯🇵', minDigits: 10, maxDigits: 10, digits: 10 },
    { code: 'CN', name: 'China', dialCode: '+86', flag: '🇨🇳', minDigits: 11, maxDigits: 11, digits: 11 },
    { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', flag: '🇸🇦', minDigits: 9, maxDigits: 9, digits: 9 },
    { code: 'QA', name: 'Qatar', dialCode: '+974', flag: '🇶🇦', minDigits: 8, maxDigits: 8, digits: 8 },
    { code: 'KW', name: 'Kuwait', dialCode: '+965', flag: '🇰🇼', minDigits: 8, maxDigits: 8, digits: 8 },
    { code: 'OM', name: 'Oman', dialCode: '+968', flag: '🇴🇲', minDigits: 8, maxDigits: 8, digits: 8 },
    { code: 'BH', name: 'Bahrain', dialCode: '+973', flag: '🇧🇭', minDigits: 8, maxDigits: 8, digits: 8 },
    { code: 'LK', name: 'Sri Lanka', dialCode: '+94', flag: '🇱🇰', minDigits: 9, maxDigits: 9, digits: 9 },
    { code: 'BD', name: 'Bangladesh', dialCode: '+880', flag: '🇧🇩', minDigits: 10, maxDigits: 10, digits: 10 },
    { code: 'NP', name: 'Nepal', dialCode: '+977', flag: '🇳🇵', minDigits: 10, maxDigits: 10, digits: 10 }
];

const getCountryPhoneRule = (dialCode) => {
    const found = COUNTRIES.find(c => c.dialCode === dialCode) || COUNTRIES[0];
    const min = found.minDigits || found.digits || 10;
    const max = found.maxDigits || found.digits || 10;
    const label = min === max ? `${min} digits required` : `${min}-${max} digits required`;
    return { min, max, label, countryName: found.name };
};

const getPhoneMaxDigits = (dialCode) => {
    return getCountryPhoneRule(dialCode).max;
};

const parsePhone = (rawPhone) => {
    if (!rawPhone) return { countryCode: '+91', digits: '' };
    const str = String(rawPhone).trim();
    const match = COUNTRIES.find(c => str.startsWith(c.dialCode));
    if (match) {
        const remainingDigits = str.slice(match.dialCode.length).replace(/\D/g, '');
        return { countryCode: match.dialCode, digits: remainingDigits };
    }
    if (str.startsWith('+')) {
        const spaceIdx = str.indexOf(' ');
        if (spaceIdx !== -1) {
            const code = str.slice(0, spaceIdx);
            const remaining = str.slice(spaceIdx + 1).replace(/\D/g, '');
            return { countryCode: code, digits: remaining };
        }
    }
    return { countryCode: '+91', digits: str.replace(/\D/g, '') };
};

const CountryCodeSelector = ({ selectedDialCode, onSelect }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const dropdownRef = React.useRef(null);

    const selectedCountry = COUNTRIES.find(c => c.dialCode === selectedDialCode) || COUNTRIES[0];

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const filteredCountries = COUNTRIES.filter(c => 
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        c.dialCode.includes(searchTerm)
    );

    return (
        <div ref={dropdownRef} style={{ position: 'relative', display: 'inline-flex', height: '100%', alignItems: 'center', flexShrink: 0 }}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0 0.65rem',
                    height: '100%',
                    background: '#F8FAFC',
                    border: 'none',
                    borderRight: '1px solid #E2E8F0',
                    borderRadius: 0,
                    fontSize: '0.82rem',
                    fontWeight: '700',
                    color: '#1E293B',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                }}
            >
                <span style={{ fontSize: '1rem', lineHeight: 1 }}>{selectedCountry.flag}</span>
                <span>{selectedCountry.dialCode}</span>
                <ChevronDown size={13} style={{ color: '#64748B' }} />
            </button>

            {isOpen && (
                <div style={{
                    position: 'absolute',
                    top: '110%',
                    left: 0,
                    zIndex: 1000,
                    width: '260px',
                    maxHeight: '300px',
                    background: '#FFFFFF',
                    borderRadius: '16px',
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                    border: '1px solid #E2E8F0',
                    padding: '0.5rem',
                    display: 'flex',
                    flexDirection: 'column'
                }}>
                    <div style={{ padding: '0.25rem 0.25rem 0.5rem 0.25rem' }}>
                        <input
                            type="text"
                            placeholder="Search country..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{
                                width: '100%',
                                padding: '0.5rem 0.75rem',
                                borderRadius: '10px',
                                border: '1px solid #CBD5E1',
                                fontSize: '0.8rem',
                                outline: 'none'
                            }}
                            autoFocus
                        />
                    </div>
                    <div style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        {filteredCountries.map((c, idx) => {
                            const isSelected = c.dialCode === selectedDialCode;
                            return (
                                <button
                                    key={`${c.code}-${idx}`}
                                    type="button"
                                    onClick={() => {
                                        onSelect(c);
                                        setIsOpen(false);
                                        setSearchTerm('');
                                    }}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justify: 'space-between',
                                        width: '100%',
                                        padding: '0.6rem 0.75rem',
                                        borderRadius: '10px',
                                        border: 'none',
                                        background: isSelected ? '#F0FDF4' : 'transparent',
                                        cursor: 'pointer',
                                        textAlign: 'left',
                                        transition: 'background 0.15s ease'
                                    }}
                                    onMouseEnter={(e) => {
                                        if (!isSelected) e.currentTarget.style.background = '#F8FAFC';
                                    }}
                                    onMouseLeave={(e) => {
                                        if (!isSelected) e.currentTarget.style.background = 'transparent';
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                        <span style={{ fontSize: '1.1rem' }}>{c.flag}</span>
                                        <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#1E293B', width: '45px' }}>{c.dialCode}</span>
                                        <span style={{ fontSize: '0.85rem', color: '#475569', fontWeight: '500' }}>{c.name}</span>
                                    </div>
                                    {isSelected && <Check size={16} style={{ color: '#16A34A' }} />}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};

const AVATAR_COLORS = [
    { bg: '#E0F2FE', text: '#0369A1' }, // Sky / Blue
    { bg: '#FCE8E6', text: '#C5221F' }, // Rose / Red
    { bg: '#FEF3C7', text: '#B45309' }, // Amber / Yellow
    { bg: '#F3E8FF', text: '#6B21A8' }, // Purple
    { bg: '#E6F4EA', text: '#137333' }, // Emerald / Green
    { bg: '#ECE9FC', text: '#4F46E5' }, // Indigo
    { bg: '#E0F2F1', text: '#00695C' }, // Teal
];

const getAvatarColors = (name) => {
    const charCode = (name || 'C').charCodeAt(0);
    const index = charCode % AVATAR_COLORS.length;
    return AVATAR_COLORS[index];
};

const BusinessCRM = () => {
    const navigate = useNavigate();
    const { currency, formatCurrency } = useCurrency();
    const { isEU } = useRegion();

    const handleGdprExport = async (customer) => {
        try {
            const res = await apiClient.get(`/customers/${customer.id}/gdpr-export`);
            const payload = res?.data || res;
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `gdpr-customer-${customer.id}.json`;
            a.click();
            URL.revokeObjectURL(url);
            setActiveMenu(null);
        } catch (err) {
            alert(err?.message || 'Failed to export customer GDPR data');
        }
    };

    const handleGdprErase = async (customer) => {
        if (!window.confirm(`Anonymize personal data for "${customer.name}" under GDPR Art. 17? Invoice totals will be preserved.`)) return;
        try {
            await apiClient.post(`/customers/${customer.id}/gdpr-erase`, {});
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            setActiveMenu(null);
        } catch (err) {
            alert(err?.message || 'Failed to anonymize customer');
        }
    };
    const { user, selectedPlan } = useAuth();
    const activePlan = selectedPlan || user?.tier || 'Free Plan';
    const customerLimit = getPlanLimit(activePlan, 'customers');
    const [searchTerm, setSearchTerm] = useState('');
    const [colFilters, setColFilters] = React.useState({});
    const [customerTypeFilter, setCustomerTypeFilter] = useState('All');
    const [balanceFilter, setBalanceFilter] = useState('All');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
    const [sortBy, setSortBy] = useState('default');
    const [creditStatusFilter, setCreditStatusFilter] = useState('All');

    // Customer Bulk Import CSV states
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [importStep, setImportStep] = useState('upload'); // 'upload', 'mapping', 'preview'
    const [csvHeaders, setCsvHeaders] = useState([]);
    const [csvRows, setCsvRows] = useState([]);
    const [columnMap, setColumnMap] = useState({});

    const [parsedCustomers, setParsedCustomers] = useState([]);
    const [fileName, setFileName] = useState('');
    const [importing, setImporting] = useState(false);

    // GSTIN Compliance Verification States
    const [isVerifyingGstin, setIsVerifyingGstin] = useState(false);
    const [gstinVerifiedData, setGstinVerifiedData] = useState(null);
    const [gstinVerifyError, setGstinVerifyError] = useState('');
    const [isCodeCustomized, setIsCodeCustomized] = useState(false);

    // GSTIN caching & debounce refs
    const gstinClientCache = React.useRef(new Map());
    const gstinDebounceRef = React.useRef(null);

    const formatDateTime = (rawDate) => {
        if (!rawDate) return '-';
        try {
            const d = new Date(rawDate);
            if (isNaN(d.getTime())) return String(rawDate);
            return d.toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
            }) + ', ' + d.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: true
            });
        } catch {
            return String(rawDate);
        }
    };

    const handlePrintStatement = (party) => {
        if (!party) return;
        const printIframe = document.createElement('iframe');
        printIframe.style.position = 'fixed';
        printIframe.style.right = '0';
        printIframe.style.bottom = '0';
        printIframe.style.width = '0';
        printIframe.style.height = '0';
        printIframe.style.border = '0';
        document.body.appendChild(printIframe);

        const doc = printIframe.contentWindow.document;
        doc.open();
        doc.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Statement of Account - ${party.name || 'Customer'}</title>
                <style>
                    @page {
                        size: A4 portrait;
                        margin: 0;
                    }
                    body {
                        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
                        margin: 14mm 16mm;
                        padding: 0;
                        color: #0F172A;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                    .header {
                        border-bottom: 2px solid #7C3AED;
                        padding-bottom: 12px;
                        margin-bottom: 20px;
                        display: flex;
                        justify-content: space-between;
                        align-items: flex-end;
                    }
                    .title {
                        font-size: 22px;
                        font-weight: 800;
                        color: #7C3AED;
                        margin: 0;
                    }
                    .subtitle {
                        font-size: 13px;
                        color: #64748B;
                        margin-top: 4px;
                    }
                    .bento-grid {
                        display: grid;
                        grid-template-columns: repeat(3, 1fr);
                        gap: 12px;
                        margin-bottom: 20px;
                    }
                    .bento-card {
                        padding: 12px;
                        border-radius: 8px;
                        border: 1px solid #E2E8F0;
                        background: #F8FAFC;
                    }
                    .bento-title {
                        font-size: 10px;
                        font-weight: 800;
                        color: #64748B;
                        text-transform: uppercase;
                        margin-bottom: 4px;
                    }
                    .bento-val {
                        font-size: 16px;
                        font-weight: 800;
                        margin: 0;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        margin-top: 10px;
                    }
                    th {
                        background: #F1F5F9;
                        color: #475569;
                        padding: 10px 8px;
                        text-align: left;
                        font-size: 11px;
                        font-weight: 800;
                        text-transform: uppercase;
                        border-bottom: 1px solid #CBD5E1;
                    }
                    td {
                        padding: 9px 8px;
                        font-size: 12px;
                        border-bottom: 1px solid #F1F5F9;
                    }
                    .badge {
                        display: inline-block;
                        padding: 2px 6px;
                        border-radius: 4px;
                        font-size: 10px;
                        font-weight: 800;
                    }
                    .badge-credit {
                        background: #E6F4EA;
                        color: #137333;
                    }
                    .badge-debit {
                        background: #FCE8E6;
                        color: #C5221F;
                    }
                    .footer {
                        margin-top: 30px;
                        font-size: 11px;
                        color: #94A3B8;
                        text-align: center;
                        border-top: 1px solid #E2E8F0;
                        padding-top: 12px;
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <div>
                        <div class="title">${party.name || 'Customer'}</div>
                        <div class="subtitle">Statement of Account — ${party.business_name || 'Customer Ledger'}</div>
                        <div style="font-size: 11px; color: #64748B; margin-top: 4px;">Code: ${party.customer_code || 'N/A'} | Phone: ${party.phone_number || party.phone || 'N/A'}</div>
                    </div>
                    <div style="text-align: right; font-size: 11px; color: #64748B;">
                        <strong>Date Generated:</strong> ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </div>
                </div>
                <div class="bento-grid">
                    <div class="bento-card">
                        <div class="bento-title">Opening Balance</div>
                        <div class="bento-val" style="color: #1E293B;">${formatCurrency(party.opening_balance || 0)}</div>
                    </div>
                    <div class="bento-card" style="background: #FEF2F2; border-color: #FEE2E2;">
                        <div class="bento-title" style="color: #B91C1C;">Total Credit Given</div>
                        <div class="bento-val" style="color: #B91C1C;">${formatCurrency(party.total_sales || 0)}</div>
                    </div>
                    <div class="bento-card" style="background: ${(party.current_balance || 0) > 0 ? '#FEF2F2' : '#CFFAFE'}; border-color: #E2E8F0;">
                        <div class="bento-title" style="color: ${(party.current_balance || 0) > 0 ? '#B91C1C' : '#0891B2'};">Net Outstanding</div>
                        <div class="bento-val" style="color: ${(party.current_balance || 0) > 0 ? '#B91C1C' : '#0891B2'};">
                            ${(party.current_balance || 0) > 0 ? formatCurrency(party.current_balance || 0) : ((party.current_balance || 0) < 0 ? `- ${formatCurrency(Math.abs(party.current_balance || 0))} (Adv)` : formatCurrency(0))}
                        </div>
                    </div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>Date & Time</th>
                            <th>Type</th>
                            <th>Details / Reference</th>
                            <th style="text-align: right;">Debit (Invoice)</th>
                            <th style="text-align: right;">Credit (Payment)</th>
                            <th style="text-align: right;">Running Balance</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${(party.ledger || []).length === 0 ? '<tr><td colspan="6" style="text-align:center; padding: 20px; color: #94A3B8;">No transactions recorded.</td></tr>' : 
                        (party.ledger || []).map(tx => `
                            <tr>
                                <td>${formatDateTime(tx.date || tx.created_at)}</td>
                                <td><span class="badge ${tx.type?.toLowerCase() === 'credit' ? 'badge-credit' : 'badge-debit'}">${tx.type || 'TXN'}</span></td>
                                <td>${tx.reference || 'N/A'}</td>
                                <td style="text-align: right; color: #EF4444; font-weight: 700;">${(tx.debit || 0) > 0 ? formatCurrency(tx.debit || 0) : '-'}</td>
                                <td style="text-align: right; color: #0891B2; font-weight: 700;">${(tx.credit || 0) > 0 ? formatCurrency(tx.credit || 0) : '-'}</td>
                                <td style="text-align: right; font-weight: 800; color: ${(tx.balance || 0) > 0 ? '#B91C1C' : '#0891B2'};">${formatCurrency(tx.balance || 0)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <div class="footer">
                    This is a computer-generated statement from Cliks Business. No physical signature required.
                </div>
            </body>
            </html>
        `);
        doc.close();

        setTimeout(() => {
            printIframe.contentWindow.focus();
            printIframe.contentWindow.print();
            setTimeout(() => {
                try { document.body.removeChild(printIframe); } catch {}
            }, 1500);
        }, 400);
    };

    const generateSequentialCode = (nameOrCompany, customerList = []) => {
        let clean = (nameOrCompany || '').trim().replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        if (!clean) clean = 'CUST';
        const prefix = clean.slice(0, 5);
        let maxSeq = 0;
        const regex = new RegExp(`^${prefix}[-_]?(\\d+)$`, 'i');
        (customerList || []).forEach(c => {
            const code = (c.customer_code || '').trim();
            const match = code.match(regex);
            if (match && match[1]) {
                const num = parseInt(match[1], 10);
                if (!isNaN(num) && num > maxSeq) {
                    maxSeq = num;
                }
            }
        });
        const nextSeq = maxSeq + 1;
        return `${prefix}-${String(nextSeq).padStart(3, '0')}`;
    };

    const applyGstinData = (cleanVal, data) => {
        setGstinVerifiedData(data);
        const tradeOrLegal = data.tradeName || data.legalName || '';
        setFormData(prev => {
            const nextCode = !isCodeCustomized && tradeOrLegal
                ? generateSequentialCode(tradeOrLegal, customers)
                : prev.customer_code;
            return {
                ...prev,
                customer_code: nextCode,
                gstin: cleanVal,
                name: prev.name || data.legalName || data.tradeName || '',
                business_name: prev.business_name || data.tradeName || data.legalName || '',
                pan_number: cleanVal.slice(2, 12),
                pan: cleanVal.slice(2, 12),
                tax_type: data.registrationType?.toLowerCase().includes('comp') ? 'unregistered' : 'registered',
                place_of_supply: data.state || prev.place_of_supply,
                billing_address: prev.billing_address || data.address || '',
                address: prev.address || data.address || '',
                shipping_address: prev.shipping_address || data.address || '',
                city: prev.city || data.city || '',
                state: prev.state || data.state || '',
                pincode: prev.pincode || data.pincode || ''
            };
        });
    };

    const handleGstinChange = (rawVal) => {
        const cleanVal = rawVal.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 15);
        setFormData(prev => ({ ...prev, gstin: cleanVal }));
        setGstinVerifyError('');

        if (gstinDebounceRef.current) {
            clearTimeout(gstinDebounceRef.current);
        }

        if (cleanVal.length === 15) {
            // Check client-side cache first to prevent redundant API lookups
            const cached = gstinClientCache.current.get(cleanVal);
            if (cached) {
                applyGstinData(cleanVal, cached);
                return;
            }

            gstinDebounceRef.current = setTimeout(async () => {
                setIsVerifyingGstin(true);
                try {
                    const data = await complianceService.verifyGstin(cleanVal);
                    gstinClientCache.current.set(cleanVal, data);
                    applyGstinData(cleanVal, data);
                } catch (err) {
                    console.error('GSTIN Verification error:', err);
                    const errMsg = err.response?.data?.message || err.message || 'GSTIN verification failed';
                    setGstinVerifyError(errMsg);
                    setGstinVerifiedData(null);
                } finally {
                    setIsVerifyingGstin(false);
                }
            }, 400);
        } else {
            setGstinVerifiedData(null);
        }
    };

    const handleImportSubmit = async (data) => {
        try {
            setImporting(true);
            const res = await crmService.importCustomers(data);
            if (res && (res.success || res.count !== undefined || res.data || res.status === 'success' || !res.error)) {
                alert(res.message || 'Customers imported successfully!');
                setIsImportModalOpen(false);
                setImportStep('upload');
                setCsvHeaders([]);
                setCsvRows([]);
                setColumnMap({});
                setParsedCustomers([]);
                setFileName('');
                await loadCustomers();
            } else {
                alert(res?.message || 'Failed to import customers.');
            }
        } catch (err) {
            console.error('Import failed:', err);
            alert(err.response?.data?.message || err.message || 'Failed to import customers.');
        } finally {
            setImporting(false);
        }
    };

    const ALL_CUSTOMER_EXPORT_COLUMNS = [
        'id', 'user_id', 'customer_code', 'name', 'email', 'phone', 'phone_number', 'alternate_phone',
        'company', 'business_name', 'contact_person', 'website', 'customer_type', 'gstin', 'tax_type',
        'pan', 'pan_number', 'place_of_supply', 'address', 'billing_address', 'shipping_address',
        'city', 'state', 'pincode', 'country', 'opening_balance', 'outstanding_balance', 'current_balance',
        'total_spent', 'credit_limit', 'store_credit', 'loyalty_points', 'due_days',
        'preferred_contact', 'reminder_enabled', 'branch_id', 'branch_name', 'status', 'notes',
        'created_at', 'updated_at'
    ];

    const SYSTEM_FIELDS = [
        { key: 'name', label: 'Customer Name *', required: true, synonyms: ['name', 'customer name', 'customer_name', 'client', 'client name', 'company', 'company_name'] },
        { key: 'email', label: 'Email', synonyms: ['email', 'email address', 'email_address', 'mail'] },
        { key: 'phone', label: 'Phone', synonyms: ['phone', 'phone number', 'phone_number', 'mobile', 'mobile number', 'contact'] },
        { key: 'company', label: 'Company / Business', synonyms: ['company', 'company name', 'company_name', 'business', 'business name', 'business_name', 'organization'] },
        { key: 'gstin', label: 'GSTIN', synonyms: ['gstin', 'gst', 'gst number', 'tax identification number', 'tin'] },
        { key: 'city', label: 'City', synonyms: ['city', 'town', 'location', 'district'] },
        { key: 'outstanding_balance', label: 'Outstanding Balance', type: 'number', synonyms: ['outstanding balance', 'balance', 'outstanding_balance', 'receivable', 'amount due'] },
        { key: 'loyalty_points', label: 'Loyalty Points', type: 'int', synonyms: ['loyalty points', 'loyalty_points', 'points', 'pts', 'rewards'] },
        { key: 'customer_code', label: 'Customer Code', synonyms: ['customer_code', 'customer code'] },
        { key: 'phone_number', label: 'Phone Number (Alt Field)', synonyms: ['phone_number'] },
        { key: 'alternate_phone', label: 'Alternate Phone', synonyms: ['alternate_phone', 'alternate phone'] },
        { key: 'business_name', label: 'Business Name', synonyms: ['business_name', 'business name'] },
        { key: 'contact_person', label: 'Contact Person', synonyms: ['contact_person', 'contact person'] },
        { key: 'website', label: 'Website', synonyms: ['website', 'url'] },
        { key: 'customer_type', label: 'Customer Type', synonyms: ['customer_type', 'customer type'] },
        { key: 'tax_type', label: 'Tax Type', synonyms: ['tax_type', 'tax type'] },
        { key: 'pan', label: 'PAN', synonyms: ['pan', 'pan_number', 'pan number'] },
        { key: 'pan_number', label: 'PAN Number', synonyms: ['pan_number'] },
        { key: 'place_of_supply', label: 'Place of Supply', synonyms: ['place_of_supply', 'place of supply'] },
        { key: 'address', label: 'Address', synonyms: ['address'] },
        { key: 'billing_address', label: 'Billing Address', synonyms: ['billing_address', 'billing address'] },
        { key: 'shipping_address', label: 'Shipping Address', synonyms: ['shipping_address', 'shipping address'] },
        { key: 'state', label: 'State', synonyms: ['state'] },
        { key: 'pincode', label: 'Pincode', synonyms: ['pincode', 'pin', 'zip'] },
        { key: 'country', label: 'Country', synonyms: ['country'] },
        { key: 'opening_balance', label: 'Opening Balance', type: 'number', synonyms: ['opening_balance', 'opening balance'] },
        { key: 'current_balance', label: 'Current Balance', type: 'number', synonyms: ['current_balance', 'current balance'] },
        { key: 'total_spent', label: 'Total Spent', type: 'number', synonyms: ['total_spent', 'total spent'] },
        { key: 'credit_limit', label: 'Credit Limit', type: 'number', synonyms: ['credit_limit', 'credit limit'] },
        { key: 'store_credit', label: 'Store Credit', type: 'number', synonyms: ['store_credit', 'store credit'] },
        { key: 'due_days', label: 'Due Days', type: 'int', synonyms: ['due_days', 'due days'] },
        { key: 'preferred_contact', label: 'Preferred Contact', synonyms: ['preferred_contact', 'preferred contact'] },
        { key: 'reminder_enabled', label: 'Reminder Enabled', type: 'int', synonyms: ['reminder_enabled', 'reminder enabled'] },
        { key: 'branch_id', label: 'Branch ID', type: 'int', synonyms: ['branch_id', 'branch id'] },
        { key: 'branch_name', label: 'Branch Name', synonyms: ['branch_name', 'branch name'] },
        { key: 'status', label: 'Status', synonyms: ['status'] },
        { key: 'notes', label: 'Notes', synonyms: ['notes', 'note', 'remarks'] }
    ];

    const parseCSV = (text) => {
        const lines = [];
        let row = [""];
        let inQuotes = false;

        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            const next = text[i + 1];

            if (char === '"') {
                if (inQuotes && next === '"') {
                    row[row.length - 1] += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                row.push("");
            } else if ((char === '\r' || char === '\n') && !inQuotes) {
                if (char === '\r' && next === '\n') {
                    i++;
                }
                lines.push(row);
                row = [""];
            } else {
                row[row.length - 1] += char;
            }
        }
        if (row.length > 1 || row[0] !== "") {
            lines.push(row);
        }
        return lines.filter(r => r.some(cell => cell.trim() !== ""));
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setFileName(file.name);
        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target.result;
            const allRows = parseCSV(text);
            if (allRows.length < 2) {
                alert('The uploaded file must contain a header row and at least one customer row.');
                return;
            }

            const headers = allRows[0].map(h => h.trim());
            const dataRows = allRows.slice(1);

            setCsvHeaders(headers);
            setCsvRows(dataRows);

            const initialMap = {};
            SYSTEM_FIELDS.forEach(field => {
                const exactMatch = headers.find(h => h.toLowerCase() === field.key.toLowerCase());
                if (exactMatch) {
                    initialMap[field.key] = exactMatch;
                    return;
                }
                const matched = headers.find(h => {
                    const clean = h.toLowerCase();
                    return field.synonyms.some(syn => clean === syn || clean.includes(syn));
                });
                initialMap[field.key] = matched || '';
            });
            setColumnMap(initialMap);
            setImportStep('mapping');
        };
        reader.readAsText(file);
    };

    const handleProceedToPreview = () => {
        const missingRequired = SYSTEM_FIELDS.filter(f => f.required && !columnMap[f.key]);
        if (missingRequired.length > 0) {
            alert(`Please map the following required field(s): ${missingRequired.map(f => f.label).join(', ')}`);
            return;
        }

        const customersList = csvRows.map((row, idx) => {
            const c = {};
            SYSTEM_FIELDS.forEach(f => {
                const headerName = columnMap[f.key];
                const headerIdx = csvHeaders.indexOf(headerName);
                let val = headerIdx > -1 ? row[headerIdx] : '';
                
                if (val !== undefined && val !== null) {
                    val = val.trim();
                } else {
                    val = '';
                }

                if (f.type === 'number') {
                    if (val === '') {
                        c[f.key] = f.key === 'outstanding_balance' ? 0 : '';
                    } else {
                        const parsed = parseFloat(val);
                        c[f.key] = Number.isNaN(parsed) ? '' : parsed;
                    }
                } else if (f.type === 'int') {
                    if (val === '') {
                        c[f.key] = f.key === 'loyalty_points' ? 0 : '';
                    } else {
                        const parsed = parseInt(val, 10);
                        c[f.key] = Number.isNaN(parsed) ? '' : parsed;
                    }
                } else {
                    c[f.key] = val;
                }
            });
            return {
                rowNumber: idx + 2,
                ...c
            };
        });

        setParsedCustomers(customersList);
        setImportStep('preview');
    };

    const handleExecuteImport = () => {
        const invalidRows = parsedCustomers.filter(c => !c.name);
        if (invalidRows.length > 0) {
            alert(`Validation failed: Row(s) ${invalidRows.map(r => r.rowNumber).join(', ')} are missing customer names.`);
            return;
        }
        handleImportSubmit({ customers: parsedCustomers });
    };

    const generateSampleTemplate = () => {
        const headers = SYSTEM_FIELDS.map(f => f.key);
        const c1 = { name: 'John Doe', email: 'john@gmail.com', phone: '+919988776655', company: 'Doe Enterprises', gstin: '27DDDDD4444D4Z4', city: 'Delhi', outstanding_balance: 12500, loyalty_points: 150, customer_type: 'wholesale', country: 'India' };
        const c2 = { name: 'Jane Smith', email: 'jane@yahoo.com', phone: '+919876543210', company: 'Smith Retailers', gstin: '', city: 'Chennai', outstanding_balance: 0, loyalty_points: 0, customer_type: 'retail', country: 'India' };
        const csvContent = [
            headers.join(','),
            headers.map(h => escapeCsvCell(c1[h] ?? '')).join(','),
            headers.map(h => escapeCsvCell(c2[h] ?? '')).join(',')
        ].join('\n');
        
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', 'cliks_customers_template.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleExportCustomersCSV = async () => {
        try {
            const exported = await customerService.exportCustomers().catch(() => null);
            const rows = Array.isArray(exported) && exported.length > 0
                ? exported
                : (sortedCustomers && sortedCustomers.length > 0 ? sortedCustomers : customers);
            if (!rows || rows.length === 0) {
                alert('No customer records to export.');
                return;
            }
            downloadRecordsAsCsv(rows, ALL_CUSTOMER_EXPORT_COLUMNS, 'cliks_customers_db');
        } catch (err) {
            console.error('Customer export failed:', err);
            alert('Failed to download customer database.');
        }
    };

    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);
    const [monthlyBillParty, setMonthlyBillParty] = useState(null);
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
    const [selectedProfileCustomer, setSelectedProfileCustomer] = useState(null);
    const [selectedParty, setSelectedParty] = useState(null);
    const [activeMenu, setActiveMenu] = useState(null);
    const [editingCustomer, setEditingCustomer] = useState(null);
    const [activeTab, setActiveTab] = useState('list'); // 'list', 'reports'
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeConfig, setActiveConfig] = useState({});

    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const [resSettings, resLoyalty] = await Promise.allSettled([
                    settingsService.getSettings(),
                    loyaltyService.getProgramSettings()
                ]);
                const data = resSettings.status === 'fulfilled' ? (resSettings.value?.data || resSettings.value || {}) : {};
                const loyaltyData = resLoyalty.status === 'fulfilled' ? (resLoyalty.value?.data || resLoyalty.value || {}) : {};
                setActiveConfig(prev => ({ ...prev, ...data, ...loyaltyData }));
            } catch (err) {
                console.error("Failed to load settings:", err);
            }
        };
        fetchSettings();

        const handleConfigUpdate = (e) => {
            if (e?.detail) {
                setActiveConfig(prev => ({ ...prev, ...e.detail }));
            }
        };
        window.addEventListener('cliksConfigUpdated', handleConfigUpdate);
        return () => {
            window.removeEventListener('cliksConfigUpdated', handleConfigUpdate);
        };
    }, []);

    const loyaltyEnabled = React.useMemo(() => {
        if (activeConfig.loyaltyEnabled !== undefined) return Boolean(activeConfig.loyaltyEnabled);
        if (activeConfig.loyalty !== undefined) return Boolean(activeConfig.loyalty);
        if (activeConfig.loyalty_enabled !== undefined) return Boolean(activeConfig.loyalty_enabled && activeConfig.loyalty_enabled !== 0);
        return false;
    }, [activeConfig]);

    // Handle instant Add Customer trigger from Dashboard
    const [searchParams, setSearchParams] = useSearchParams();
    useEffect(() => {
        if (searchParams.get('create') === 'true') {
            setIsModalOpen(true);
            setSearchParams({}, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    useEffect(() => {
        const q = searchParams.get('q');
        if (q) {
            setSearchTerm(q);
            if (customers && customers.length > 0) {
                const match = customers.find(c => 
                    String(c.name).toLowerCase() === q.toLowerCase() ||
                    String(c.id) === q
                );
                if (match) {
                    setSelectedProfileCustomer(match);
                    setIsProfileModalOpen(true);
                }
            }
        }
    }, [searchParams, customers]);

    const [paymentData, setPaymentData] = useState({
        amount: 0,
        mode: 'Cash',
        type: 'Payment In', // Payment In (from Customer), Payment Out (to Supplier)
        date: new Date().toISOString().split('T')[0],
        notes: ''
    });

    const [formData, setFormData] = useState(() => ({ 
        customer_code: `CUST-${Date.now().toString().slice(-4)}`,
        name: '', 
        business_name: '', 
        contact_person: '',
        email: '', 
        phone_country_code: '+91',
        phone_number: '', 
        alt_phone_country_code: '+91',
        alternate_phone: '',
        website: '',
        customer_type: 'wholesale', // wholesale / retail
        gstin: '',
        pan_number: '',
        tax_type: 'registered', // registered / unregistered
        place_of_supply: 'Delhi',
        status: 'active', 
        credit_limit: 50000,
        opening_balance: 0,
        current_balance: 0,
        loyalty_points: 0,
        due_days: 30, // payment terms
        billing_address: '',
        shipping_address: '',
        city: '',
        state: 'Delhi',
        pincode: '',
        notes: '',
        reminder_enabled: true,
        preferred_contact: 'WhatsApp'
    }));

    const loadCustomers = React.useCallback(async (isInitial = false) => {
        if (isInitial) {
            setLoading(true);
        }
        try {
            const res = await crmService.getCustomers();
            const rawList = Array.isArray(res) 
                ? res 
                : (res?.data || res?.customers || res?.rows || res?.items || []);
            const mapped = rawList.map(c => {
                const phoneVal = c.phone_number || c.phone || c.contact || '';
                const panVal = c.pan_number || c.pan || '';
                const addrVal = c.billing_address || c.address || '';
                const curBal = c.outstanding_balance !== undefined ? c.outstanding_balance : (c.current_balance || 0);
                const credLimit = c.credit_limit || 0;
                const rawCreditStatus = String(c.credit_status || c.creditStatus || '').toUpperCase().trim();
                const rawStatus = String(c.status || '').toUpperCase().trim();
                let computedCreditStatus = '';
                if (c.is_blocked || c.blocked || c.credit_blocked || rawCreditStatus === 'BLOCKED' || rawStatus === 'BLOCKED') {
                    computedCreditStatus = 'BLOCKED';
                } else if (curBal > credLimit || rawCreditStatus.includes('EXCEED') || rawStatus.includes('EXCEED')) {
                    computedCreditStatus = 'EXCEEDED';
                } else if (rawCreditStatus === 'OVERDUE' || rawStatus === 'OVERDUE' || c.is_overdue || c.has_overdue || (c.overdue_amount && Number(c.overdue_amount) > 0) || (c.overdue_days && Number(c.overdue_days) > 0)) {
                    computedCreditStatus = 'OVERDUE';
                } else if (curBal < 0) {
                    computedCreditStatus = 'ADVANCE IN';
                }

                return {
                    ...c,
                    phone: phoneVal,
                    phone_number: phoneVal,
                    pan: panVal,
                    pan_number: panVal,
                    address: addrVal,
                    billing_address: addrVal,
                    credit_status: c.credit_status || computedCreditStatus,
                    current_balance: curBal
                };
            });
            setCustomers(prev => {
                if (JSON.stringify(prev) === JSON.stringify(mapped)) {
                    return prev;
                }
                return mapped;
            });
        } catch (error) {
            console.error('Failed to load customers:', error);
        } finally {
            if (isInitial) {
                setLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        setCustomers([]);
        loadCustomers(true);
    }, [user?.id, user?.email, loadCustomers]);

    useEffect(() => {
        const handleFocus = () => loadCustomers(false);
        window.addEventListener('focus', handleFocus);
        const timer = setInterval(() => loadCustomers(false), 30000);
        return () => {
            window.removeEventListener('focus', handleFocus);
            clearInterval(timer);
        };
    }, [loadCustomers]);

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingCustomer(null);
        setIsVerifyingGstin(false);
        setGstinVerifiedData(null);
        setGstinVerifyError('');
        setIsCodeCustomized(false);
        setFormData({ 
            customer_code: generateSequentialCode('', customers),
            name: '', 
            business_name: '', 
            contact_person: '',
            email: '', 
            phone_country_code: '+91',
            phone_number: '', 
            phone: '',
            alt_phone_country_code: '+91',
            alternate_phone: '',
            website: '',
            customer_type: 'wholesale',
            gstin: '',
            pan_number: '',
            pan: '',
            tax_type: 'registered',
            place_of_supply: 'Delhi',
            status: 'active', 
            credit_limit: 50000,
            opening_balance: 0,
            current_balance: 0,
            loyalty_points: 0,
            due_days: 30,
            billing_address: '',
            address: '',
            shipping_address: '',
            city: '',
            state: 'Delhi',
            pincode: '',
            notes: '',
            reminder_enabled: true,
            preferred_contact: 'WhatsApp'
        });
    };

    const handleEdit = (customer) => {
        const rawPhone = customer.phone_number || customer.phone || '';
        const parsedPhone = parsePhone(rawPhone);
        const parsedAlt = parsePhone(customer.alternate_phone || '');
        const panVal = (customer.pan_number || customer.pan || '').toUpperCase().slice(0, 10);
        const gstinVal = (customer.gstin || '').toUpperCase().slice(0, 15);
        const addrVal = customer.billing_address || customer.address || '';
        setIsCodeCustomized(true);
        setEditingCustomer(customer);
        setFormData({
            ...customer,
            phone_country_code: parsedPhone.countryCode,
            phone_number: parsedPhone.digits,
            phone: parsedPhone.digits,
            alt_phone_country_code: parsedAlt.countryCode,
            alternate_phone: parsedAlt.digits,
            gstin: gstinVal,
            pan_number: panVal,
            pan: panVal,
            billing_address: addrVal,
            address: addrVal
        });
        setIsModalOpen(true);
        setActiveMenu(null);
    };

    const handleDelete = async (id) => {
        if (await customConfirm('Are you sure you want to delete this customer? All historical ledgers will be permanently removed.')) {
            try {
                await crmService.deleteCustomer(id);
                if (selectedParty && selectedParty.id === id) {
                    setSelectedParty(null);
                }
                alert('Customer record deleted successfully.');
                loadCustomers();
            } catch (err) {
                console.error(err);
                alert('Failed to delete customer.');
            }
        }
    };

    const viewLedger = async (party) => {
        try {
            const ledgerRes = await crmService.getLedger(party.id);
            const ledgerData = Array.isArray(ledgerRes) ? ledgerRes : (ledgerRes?.data || []);
            
            // Process ledger data to compute running balance and map fields
            const sorted = [...ledgerData].reverse(); // Oldest first
            let running = parseFloat(party.opening_balance) || 0;
            const processed = sorted.map(tx => {
                const type = tx.type || 'credit';
                const amt = parseFloat(tx.amount) || 0;
                const debit = type.toLowerCase() === 'debit' ? amt : 0;
                const credit = type.toLowerCase() === 'credit' ? amt : 0;
                running = running + debit - credit;
                
                const dStr = tx.date || tx.created_at || '';
                
                return {
                    ...tx,
                    date: dStr,
                    type: type.toUpperCase(),
                    reference: tx.description || tx.reference || 'N/A',
                    debit: debit,
                    credit: credit,
                    balance: running
                };
            });
            const finalLedger = processed.reverse(); // Newest first

            const totalCreditGiven = finalLedger.reduce((sum, tx) => sum + (tx.debit || 0), 0);
            const netOutstanding = finalLedger.length > 0 ? finalLedger[0].balance : (parseFloat(party.opening_balance) || 0);

            setSelectedParty({
                ...party,
                total_sales: totalCreditGiven,
                current_balance: netOutstanding,
                ledger: finalLedger
            });
            setIsLedgerModalOpen(true);
            setActiveMenu(null);
        } catch (err) {
            console.error('Failed to fetch ledger:', err);
            setSelectedParty({
                ...party,
                current_balance: party.current_balance !== undefined ? party.current_balance : (party.outstanding_balance || 0),
                ledger: []
            });
            setIsLedgerModalOpen(true);
            setActiveMenu(null);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const rawPhoneDigits = (formData.phone_number || '').replace(/\D/g, '');
            const rawAltDigits = (formData.alternate_phone || '').replace(/\D/g, '');

            const phoneRule = getCountryPhoneRule(formData.phone_country_code || '+91');
            const altRule = getCountryPhoneRule(formData.alt_phone_country_code || '+91');

            // Phone number is optional if customer has GSTIN or registered tax type
            const isPhoneRequired = !formData.gstin || formData.gstin.trim().length === 0;

            if (isPhoneRequired) {
                if (rawPhoneDigits.length < phoneRule.min || rawPhoneDigits.length > phoneRule.max) {
                    alert(`Phone Number: ${phoneRule.label}`);
                    return;
                }
            } else if (rawPhoneDigits.length > 0) {
                if (rawPhoneDigits.length < phoneRule.min || rawPhoneDigits.length > phoneRule.max) {
                    alert(`Phone Number: ${phoneRule.label}`);
                    return;
                }
            }

            if (rawAltDigits.length > 0 && (rawAltDigits.length < altRule.min || rawAltDigits.length > altRule.max)) {
                alert(`Alternate Phone: ${altRule.label}`);
                return;
            }

            if (formData.gstin && formData.gstin.trim().length > 0 && formData.gstin.trim().length !== 15) {
                alert('GSTIN: 15 characters required');
                return;
            }
            const panCheck = formData.pan_number || formData.pan || '';
            if (panCheck && panCheck.trim().length > 0 && panCheck.trim().length !== 10) {
                alert('PAN: 10 characters required');
                return;
            }

            if (formData.email && formData.email.trim().length > 0) {
                const cleanEmail = formData.email.trim().toLowerCase();
                if (!cleanEmail.endsWith('@bnxmail.com')) {
                    alert('Please use a @bnxmail.com email address.');
                    return;
                }
            }

            const phoneVal = rawPhoneDigits.length > 0 ? `${formData.phone_country_code || '+91'} ${rawPhoneDigits}` : '';
            const altPhoneVal = rawAltDigits ? `${formData.alt_phone_country_code || '+91'} ${rawAltDigits}` : '';
            const panVal = formData.pan_number || formData.pan || '';
            const billAddr = formData.billing_address || formData.address || '';
            const shipAddr = formData.shipping_address || billAddr;

            const customerName = (formData.name || formData.business_name || '').trim();
            if (!customerName) {
                alert('Customer Name or Shop / Business Name is required.');
                return;
            }

            const payload = {
                ...formData,
                name: customerName,
                phone: phoneVal,
                phone_number: phoneVal,
                alternate_phone: altPhoneVal,
                pan: panVal,
                pan_number: panVal,
                address: billAddr,
                billing_address: billAddr,
                shipping_address: shipAddr
            };
            const contactApiBase = import.meta.env.VITE_CONTACT_API_BASE_URL;
            
            if (editingCustomer) {
                await crmService.updateCustomer(editingCustomer.id, payload);
                
                // Background sync to update Bit-Tool API using externalId
                if (contactApiBase) {
                    fetch(`${contactApiBase}/external/${editingCustomer.id}`, {
                        method: 'PUT',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${localStorage.getItem('bnx_auth_token')}`
                        },
                        body: JSON.stringify({
                            name: customerName,
                            phonenumber: phoneVal,
                            email: formData.email,
                            role: 'customer'
                        })
                    }).catch(err => console.error('Failed to update contact in Bit-Tool:', err));
                }

                alert('Customer Profile updated successfully!');
            } else {
                const normGstin = String(payload.gstin || '').trim().toUpperCase();
                const normEmail = String(payload.email || '').trim().toLowerCase();
                const normPan = String(payload.pan_number || payload.pan || '').trim().toUpperCase();
                if (normGstin && customers.some(c => String(c.gstin || '').trim().toUpperCase() === normGstin)) {
                    alert(`Customer with GSTIN "${normGstin}" already exists.`);
                    return;
                }
                if (normEmail && customers.some(c => String(c.email || '').trim().toLowerCase() === normEmail)) {
                    alert(`Customer with email "${normEmail}" already exists.`);
                    return;
                }
                if (normPan && customers.some(c => String(c.pan_number || c.pan || '').trim().toUpperCase() === normPan)) {
                    alert(`Customer with PAN "${normPan}" already exists.`);
                    return;
                }

                const createdRes = await crmService.createCustomer(payload);
                const newCustomer = createdRes?.data?.data || createdRes?.data?.customer || createdRes?.data || {};
                
                // Background sync to Bit-Tool API
                if (contactApiBase) {
                    fetch(`${contactApiBase}/add`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${localStorage.getItem('bnx_auth_token')}`
                        },
                        body: JSON.stringify({
                            externalId: newCustomer.id ? String(newCustomer.id) : undefined,
                            name: customerName,
                            phonenumber: phoneVal,
                            email: formData.email,
                            role: 'customer'
                        })
                    }).catch(err => console.error('Failed to sync contact to Bit-Tool:', err));
                }

                alert('New Customer Registered successfully!');
            }
            closeModal();
            loadCustomers();
        } catch (err) {
            console.error('Failed to save customer:', err);
            const backendMsg = err.response?.data?.message || err.message || 'Failed to save customer details.';
            alert(backendMsg);
        }
    };

    const handleRecordPayment = async (e) => {
        e.preventDefault();
        const amt = parseFloat(paymentData.amount);
        if (isNaN(amt) || amt <= 0) {
            alert('Please enter a valid payment amount greater than 0.');
            return;
        }
        if (amt > 99999999.99) {
            alert('Payment amount cannot exceed ₹9,99,99,999.99.');
            return;
        }
        try {
            await crmService.createPayment(selectedParty.id, {
                amount: amt,
                payment_method: paymentData.mode,
                reference_number: paymentData.notes,
                type: paymentData.type
            });
            setIsPaymentModalOpen(false);
            setPaymentData({ amount: 0, mode: 'Cash', type: 'Payment In', date: new Date().toISOString().split('T')[0], notes: '' });
            alert('Payment recorded and Customer balance auto-updated successfully!');
            loadCustomers();
            // Reload selected party ledger
            const ledgerRes = await crmService.getLedger(selectedParty.id);
            if (ledgerRes && ledgerRes.success) {
                const ledgerData = ledgerRes.data || [];
                const sorted = [...ledgerData].reverse();
                let running = parseFloat(selectedParty.opening_balance) || 0;
                const processed = sorted.map(tx => {
                    const type = tx.type || 'credit';
                    const amtVal = parseFloat(tx.amount) || 0;
                    const debit = type.toLowerCase() === 'debit' ? amtVal : 0;
                    const credit = type.toLowerCase() === 'credit' ? amtVal : 0;
                    running = running + debit - credit;
                    
                    const dStr = tx.date || tx.created_at || '';
                    
                    return {
                        ...tx,
                        date: dStr,
                        type: type.toUpperCase(),
                        reference: tx.description || tx.reference || 'N/A',
                        debit: debit,
                        credit: credit,
                        balance: running
                    };
                });
                const finalLedger = processed.reverse();

                const totalCreditGiven = finalLedger.reduce((sum, tx) => sum + (tx.debit || 0), 0);
                const netOutstanding = finalLedger.length > 0 ? finalLedger[0].balance : (parseFloat(selectedParty.opening_balance) || 0);

                setSelectedParty({
                    ...selectedParty,
                    total_sales: totalCreditGiven,
                    current_balance: netOutstanding,
                    ledger: finalLedger
                });
            }
        } catch (err) {
            console.error(err);
            alert('Failed to record payment.');
        }
    };

    const handleShareLedger = (party) => {
        const message = `Hello ${party.name},\n\nPlease find your statement summary from ${party.business_name || 'Gupta Groceries'}:\n\n*Opening Balance:* ${formatCurrency(party.opening_balance || 0)}\n*Total Outstanding:* ${formatCurrency(party.current_balance || 0)}\n*Payment Terms:* ${party.due_days} Days\n\nPlease settle your outstanding dues. Thank you,\nCLIKS BUSINESS.`;
        const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, '_blank');
    };

    const handleAcceptB2B = async (connectionId) => {
        try {
            await crmService.respondB2BConnection(connectionId, 'ACCEPT');
            alert('Supplier connection accepted successfully!');
            loadCustomers();
        } catch (err) {
            console.error(err);
            alert(err.response?.data?.message || err.message || 'Failed to accept connection request.');
        }
    };

    const handleRejectB2B = async (connectionId) => {
        try {
            await crmService.respondB2BConnection(connectionId, 'REJECT');
            alert('Supplier connection request declined.');
            loadCustomers();
        } catch (err) {
            console.error(err);
            alert(err.response?.data?.message || err.message || 'Failed to reject connection request.');
        }
    };

    const filteredCustomers = customers.filter(c => {
        const matchesSearch = 
            (c.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (c.business_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (c.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (c.phone_number || '').toLowerCase().includes(searchTerm.toLowerCase());
        
        let matchesType = true;
        if (customerTypeFilter === 'PENDING') {
            matchesType = c.status === 'PENDING' || c.customer_type === 'PENDING' || c.connection_status === 'PENDING' || c.is_b2b_request;
        } else if (customerTypeFilter === 'Connected' || customerTypeFilter === 'ACCEPTED') {
            matchesType = c.status === 'Connected' || c.status === 'ACCEPTED' || c.connection_status === 'CONNECTED';
        } else if (customerTypeFilter === 'REJECTED') {
            matchesType = c.status === 'Rejected' || c.status === 'REJECTED' || c.connection_status === 'REJECTED';
        } else if (customerTypeFilter !== 'All') {
            matchesType = c.customer_type === customerTypeFilter;
        }
        
        let matchesBalance = true;
        if (balanceFilter === 'Outstanding') matchesBalance = (c.current_balance || 0) > 0;
        else if (balanceFilter === 'Advance') matchesBalance = (c.current_balance || 0) < 0;
        else if (balanceFilter === 'Settled') matchesBalance = (c.current_balance || 0) === 0;

        let matchesCreditStatus = true;
        if (creditStatusFilter === 'OVER_LIMIT') {
            matchesCreditStatus = (c.current_balance || 0) > (c.credit_limit || 0);
        } else if (creditStatusFilter === 'CREDIT_ACTIVE') {
            matchesCreditStatus = (c.current_balance || 0) <= (c.credit_limit || 0) && (c.current_balance || 0) > 0;
        } else if (creditStatusFilter === 'ACTIVE') {
            matchesCreditStatus = (c.status || '').toLowerCase() === 'active';
        } else if (creditStatusFilter === 'INACTIVE') {
            matchesCreditStatus = (c.status || '').toLowerCase() === 'inactive';
        }

        return matchesSearch && matchesType && matchesBalance && matchesCreditStatus;
    });

    const isFilterActive = searchTerm !== '' || balanceFilter !== 'All' || customerTypeFilter !== 'All' || creditStatusFilter !== 'All' || sortBy !== 'default' || (colFilters && Object.keys(colFilters).length > 0);

    const sortedCustomers = [...filteredCustomers].sort((a, b) => {
        if (sortBy === 'name-asc') return (a.name || '').localeCompare(b.name || '');
        if (sortBy === 'name-desc') return (b.name || '').localeCompare(a.name || '');
        if (sortBy === 'balance-desc') return (b.current_balance || 0) - (a.current_balance || 0);
        if (sortBy === 'balance-asc') return (a.current_balance || 0) - (b.current_balance || 0);
        if (sortBy === 'points-desc') return (b.loyalty_points || 0) - (a.loyalty_points || 0);
        return 0;
    });

    // Reports Computations
    const totalOutstanding = customers.reduce((sum, c) => sum + (c.current_balance > 0 ? c.current_balance : 0), 0);
    const totalAdvance = Math.abs(customers.reduce((sum, c) => sum + (c.current_balance < 0 ? c.current_balance : 0), 0));
    const collectionEfficiency = customers.reduce((sum, c) => sum + (c.total_sales || 0), 0) > 0 
        ? Math.round((customers.reduce((sum, c) => sum + (c.total_paid || 0), 0) / customers.reduce((sum, c) => sum + (c.total_sales || 0), 0)) * 100)
        : 100;

    // Aging Report buckets
    const agingBuckets = {
        bucket30: customers.filter(c => c.current_balance > 0 && c.due_days <= 15).reduce((sum, c) => sum + c.current_balance, 0),
        bucket60: customers.filter(c => c.current_balance > 0 && c.due_days > 15 && c.due_days <= 30).reduce((sum, c) => sum + c.current_balance, 0),
        bucket90: customers.filter(c => c.current_balance > 0 && c.due_days > 30).reduce((sum, c) => sum + c.current_balance, 0),
    };

    return (
        <div style={{ padding: '1.25rem 2rem', background: '#F0F9F4', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }} onClick={() => setActiveMenu(null)}>
            <style>{`
                @media print {
                    @page {
                        size: auto;
                        margin: 0mm;
                    }
                    body {
                        margin: 0 !important;
                        padding: 10mm 15mm !important;
                        background: white !important;
                    }
                }
                .crm-table-row:hover {
                    background-color: #F8FAFC !important;
                }
                .crm-btn {
                    transition: all 0.2s ease-in-out !important;
                }
                .crm-btn:hover {
                    transform: translateY(-2px) !important;
                    box-shadow: 0 12px 24px rgba(27, 107, 58, 0.3) !important;
                    opacity: 0.95;
                }
                .crm-btn-secondary {
                    transition: all 0.2s ease-in-out !important;
                }
                .crm-btn-secondary:hover {
                    transform: translateY(-1px) !important;
                    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.05) !important;
                    opacity: 0.95;
                }
                .stat-card {
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
                }
                .stat-card:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 20px 25px -5px rgba(0,0,0,0.05), 0 10px 10px -5px rgba(0,0,0,0.01) !important;
                    border-color: #CBD5E1 !important;
                }
                .ledger-modal-scrollbar::-webkit-scrollbar {
                    width: 6px;
                }
                .ledger-modal-scrollbar::-webkit-scrollbar-track {
                    background: #F1F5F9;
                    border-radius: 10px;
                }
                .ledger-modal-scrollbar::-webkit-scrollbar-thumb {
                    background: #CBD5E1;
                    border-radius: 10px;
                }
                .ledger-modal-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: #94A3B8;
                }
                @keyframes fadeIn {
                    from { opacity: 0; transform: scale(0.95); }
                    to { opacity: 1; transform: scale(1); }
                }
            `}</style>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '11px', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 4px 10px rgba(124, 58, 237, 0.15)' }}>
                            <UserPlus size={18} />
                        </div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', letterSpacing: '-0.02em', margin: 0 }}>{isEU ? 'Customers & Credit Ledger' : 'Customers & Udhaar Ledger'}</h1>
                    </div>
                    <p style={{ color: '#475569', fontSize: '0.88rem', fontWeight: '500', margin: 0 }}>Manage customer profiles, credit limits, record payments, and export transaction statements.</p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button 
                        onClick={(e) => {
                            e.stopPropagation();
                            if (customers.length >= customerLimit) {
                                alert(`Customer CRM limit reached (${customerLimit.toLocaleString()} Customers on ${activePlan}). Please upgrade your subscription plan to add more customer records.`);
                                navigate('/subscription');
                                return;
                            }
                            closeModal();
                            setIsModalOpen(true);
                        }}
                        className="crm-btn"
                        style={{ 
                            display: 'flex', alignItems: 'center', gap: '0.4rem', 
                            padding: '0.5rem 1.1rem', borderRadius: '10px', 
                            background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', 
                            fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer',
                            boxShadow: '0 6px 12px rgba(27, 107, 58, 0.15)',
                            transition: 'transform 0.2s'
                        }}
                    >
                        <Plus size={16} />
                        Add Customer
                    </button>
                </div>
            </div>

            {/* Stats Summary Bento Grid */}
            <div className="tailwind-grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                {[
                    { label: 'Active Customers', value: customers.length, icon: User, color: '#7C3AED', bg: '#F3E8FF' },
                    { label: 'Total Outstanding (Receivables)', value: formatCurrency(totalOutstanding || 0), icon: AlertCircle, color: '#B91C1C', bg: '#FEF2F2' },
                    { label: 'Advance Received', value: formatCurrency(totalAdvance || 0), icon: Clock, color: '#0369A1', bg: '#F0F9FF' },
                    { label: 'Collection Efficiency', value: `${collectionEfficiency}%`, icon: Percent, color: '#0891B2', bg: '#CFFAFE' }
                ].map((stat, idx) => (
                    <div key={idx} className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'white', padding: '1rem 1.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 2px 4px rgba(0,0,0,0.01)', cursor: 'default' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            <p style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.03em' }}>{stat.label}</p>
                            <h3 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#1E293B', letterSpacing: '-0.02em', margin: 0 }}>{stat.value}</h3>
                        </div>
                        <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color, flexShrink: 0 }}>
                            <stat.icon size={20} />
                        </div>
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
                    <User size={16} /> Customers List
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
                    <BarChart3 size={16} /> Aging & Collection Reports 📊
                </button>
            </div>

            {/* Tab 1: Customers Master List */}
            {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: '200px', background: 'white', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)' }}>
                    <p style={{ color: '#7C3AED', fontSize: '1rem', fontWeight: '800' }}>Loading Live Customers Ledger...</p>
                </div>
            ) : activeTab === 'list' && (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'white', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)', overflow: 'hidden' }}>
                    <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC' }}>
                        <div style={{ position: 'relative', width: '280px' }}>
                            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input 
                                type="text" 
                                placeholder="Search by name, business or phone..." 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{ width: '100%', padding: '0.45rem 1rem 0.45rem 2.25rem', borderRadius: '8px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontSize: '0.85rem' }}
                            />
                        </div>
                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                        {activeConfig.partyGroup !== false && (
                            <select 
                                value={customerTypeFilter}
                                onChange={(e) => setCustomerTypeFilter(e.target.value)}
                                style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontSize: '0.85rem', color: '#64748B', fontWeight: '600' }}
                            >
                                <option value="All">All Types</option>
                                <option value="PENDING">Pending Requests</option>
                                <option value="Connected">Accepted / Connected</option>
                                <option value="REJECTED">Rejected</option>
                                <option value="wholesale">Wholesale</option>
                                <option value="retail">Retail</option>
                            </select>
                        )}
                        <select 
                            value={balanceFilter}
                            onChange={(e) => setBalanceFilter(e.target.value)}
                            style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontSize: '0.85rem', color: '#64748B' }}
                        >
                            <option value="All">All Balances</option>
                            <option value="Outstanding">Outstanding</option>
                            <option value="Advance">Advance</option>
                            <option value="Settled">Settled</option>
                        </select>
                        <div style={{ position: 'relative' }}>
                            <button 
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setIsFilterMenuOpen(prev => !prev);
                                }}
                                title="Advanced Filters & Sort Options"
                                style={{ 
                                    width: '34px', height: '34px', borderRadius: '8px', 
                                    border: isFilterActive ? '1.5px solid #7C3AED' : '1px solid #E2E8F0', 
                                    background: isFilterActive ? '#F5F3FF' : 'white', 
                                    color: isFilterActive ? '#7C3AED' : '#64748B', 
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', 
                                    cursor: 'pointer', transition: 'all 0.15s',
                                    position: 'relative'
                                }}
                            >
                                <Filter size={16} />
                                {isFilterActive && (
                                    <span style={{ position: 'absolute', top: '3px', right: '3px', width: '7px', height: '7px', borderRadius: '50%', background: '#7C3AED' }} />
                                )}
                            </button>
                            {isFilterMenuOpen && (
                                <div 
                                    onClick={(e) => e.stopPropagation()}
                                    style={{
                                        position: 'absolute', right: 0, top: '42px', width: '270px',
                                        background: 'white', borderRadius: '16px', padding: '1.1rem',
                                        boxShadow: '0 12px 30px -4px rgba(0,0,0,0.18)', border: '1px solid #E2E8F0',
                                        zIndex: 100, display: 'flex', flexDirection: 'column', gap: '0.85rem',
                                        animation: 'fadeIn 0.15s ease-out'
                                    }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.5rem' }}>
                                        <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E293B' }}>Filters & Sorting</span>
                                        <button 
                                            onClick={() => {
                                                setSearchTerm('');
                                                setBalanceFilter('All');
                                                setCustomerTypeFilter('All');
                                                setCreditStatusFilter('All');
                                                setSortBy('default');
                                                setColFilters({});
                                                setIsFilterMenuOpen(false);
                                            }}
                                            style={{ border: 'none', background: 'transparent', fontSize: '0.72rem', fontWeight: '700', color: '#EF4444', cursor: 'pointer', padding: 0 }}
                                        >
                                            Reset All
                                        </button>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#64748B', marginBottom: '0.3rem' }}>Credit & Account Status</label>
                                        <select 
                                            value={creditStatusFilter} 
                                            onChange={e => setCreditStatusFilter(e.target.value)}
                                            style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.82rem', outline: 'none', background: 'white' }}
                                        >
                                            <option value="All">All Accounts</option>
                                            <option value="OVER_LIMIT">Over Credit Limit</option>
                                            <option value="CREDIT_ACTIVE">Credit Active</option>
                                            <option value="ACTIVE">Status: Active</option>
                                            <option value="INACTIVE">Status: Inactive</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#64748B', marginBottom: '0.3rem' }}>Sort Customers By</label>
                                        <select 
                                            value={sortBy} 
                                            onChange={e => setSortBy(e.target.value)}
                                            style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.82rem', outline: 'none', background: 'white' }}
                                        >
                                            <option value="default">Default Order</option>
                                            <option value="name-asc">Name (A → Z)</option>
                                            <option value="name-desc">Name (Z → A)</option>
                                            <option value="balance-desc">Highest Outstanding</option>
                                            <option value="balance-asc">Lowest Outstanding</option>
                                            {loyaltyEnabled && <option value="points-desc">Highest Loyalty Points</option>}
                                        </select>
                                    </div>
                                    <button 
                                        onClick={() => setIsFilterMenuOpen(false)}
                                        style={{ padding: '0.5rem', borderRadius: '10px', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', color: 'white', border: 'none', fontWeight: '700', fontSize: '0.82rem', cursor: 'pointer', marginTop: '0.2rem' }}
                                    >
                                        Apply Filters
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                    </div>

                    <div style={{ flex: 1, overflowY: 'auto', overflowX: 'auto', minHeight: 0, padding: '0.5rem' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <FilterableTableHead columns={[
                                { key: 'customer_name', label: 'Customer Name', placeholder: 'Name' },
                                { key: 'business', label: 'Business / Email', placeholder: 'e.g. ABC Ltd' },
                                { key: 'gstin', label: 'GSTIN / Type', placeholder: 'Tax ID' },
                                { key: 'credit_limit', label: 'Credit Limit', placeholder: 'e.g. 50000' },
                                { key: 'outstanding', label: 'Outstanding', placeholder: 'e.g. 5000' },
                                ...(loyaltyEnabled ? [{ key: 'loyalty_points', label: 'Loyalty Pts', placeholder: 'e.g. 100' }] : []),
                                { key: '_actions', label: 'Actions', noFilter: true }
                            ]} onFilterChange={setColFilters} />
                            <tbody>
                                {sortedCustomers.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((row) => (
                                    <tr key={row.id} className="crm-table-row" style={{ borderBottom: '1px solid #F8FAFC', transition: 'all 0.2s' }}>
                                        <td style={{ padding: '0.6rem 1rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }} onClick={() => { setSelectedProfileCustomer(row); setIsProfileModalOpen(true); }} title="View Customer Profile">
                                                {(() => {
                                                    const col = getAvatarColors(row.name);
                                                    return (
                                                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: col.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: col.text, fontWeight: '800', fontSize: '0.9rem', border: `1px solid ${col.text}1F` }}>
                                                            {row.name.charAt(0)}
                                                        </div>
                                                    );
                                                })()}
                                                <div>
                                                    <p style={{ fontWeight: '750', color: '#1E293B', fontSize: '0.88rem', margin: 0 }}>{row.name}</p>
                                                    <span style={{ fontSize: '0.75rem', color: '#64748B', display: 'block' }}>Code: {row.customer_code}</span>
                                                    {(() => {
                                                        const rawSt = String(row.connection_status || row.connectionStatus || row.status || '').toLowerCase();
                                                        let displayStatus = 'unconnected';
                                                        let statusColor = '#64748B';
                                                        if (rawSt === 'accepted' || rawSt === 'connected' || rawSt === 'active') {
                                                            displayStatus = 'connected';
                                                            statusColor = '#10B981';
                                                        } else if (rawSt === 'pending') {
                                                            displayStatus = 'pending request';
                                                            statusColor = '#D97706';
                                                        } else if (rawSt === 'rejected') {
                                                            displayStatus = 'rejected';
                                                            statusColor = '#EF4444';
                                                        }
                                                        return (
                                                            <span style={{ fontSize: '0.75rem', color: statusColor, display: 'block', fontWeight: '700', textTransform: 'capitalize', marginTop: '1px' }}>
                                                                {displayStatus}
                                                            </span>
                                                        );
                                                    })()}
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ padding: '0.6rem 1rem' }}>
                                            <div>
                                                <p style={{ fontWeight: '700', color: '#1E293B', fontSize: '0.82rem', margin: 0 }}>{row.business_name || 'Personal'}</p>
                                                <span style={{ fontSize: '0.75rem', color: '#2563EB', display: 'block' }}>{row.email}</span>
                                                {row.phone_number && <span style={{ fontSize: '0.75rem', color: '#94A3B8', display: 'block' }}>{row.phone_number}</span>}
                                                {row.connection_type && (
                                                    <span style={{ fontSize: '0.68rem', color: '#4F46E5', background: '#EEF2FF', padding: '0.1rem 0.4rem', borderRadius: '4px', display: 'inline-block', marginTop: '2px', fontWeight: '700' }}>
                                                        {row.connection_type} ({row.request_date || 'Pending'})
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td style={{ padding: '0.6rem 1rem' }}>
                                            <div>
                                                <p style={{ fontWeight: '700', color: '#1E293B', fontSize: '0.8rem', margin: 0 }}>{row.gstin || 'Unregistered'}</p>
                                                {activeConfig.partyGroup !== false && (
                                                    <span style={{ fontSize: '0.7rem', color: '#94A3B8' }}>{(row.customer_type || 'individual').toUpperCase()}</span>
                                                )}
                                            </div>
                                        </td>
                                        <td style={{ padding: '0.6rem 1rem' }}>
                                            <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#475569' }}>{formatCurrency(row.credit_limit || 0)}</span>
                                        </td>
                                        <td style={{ padding: '0.6rem 1rem' }}>
                                            <span style={{ fontSize: '0.9rem', fontWeight: '850', color: (row.current_balance || 0) > 0 ? '#B91C1C' : ((row.current_balance || 0) < 0 ? '#0891B2' : '#475569') }}>
                                                {(row.current_balance || 0) > 0 ? formatCurrency(row.current_balance || 0) : ((row.current_balance || 0) < 0 ? `- ${formatCurrency(Math.abs(row.current_balance || 0))} (Adv)` : formatCurrency(0))}
                                            </span>
                                        </td>
                                        {loyaltyEnabled && (
                                            <td style={{ padding: '0.6rem 1rem' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', padding: '0.25rem 0.5rem', background: '#F0FDF4', borderRadius: '6px', border: '1px solid #DCFCE7', width: 'max-content' }}>
                                                    <Tag size={12} color="#16A34A" />
                                                    <span style={{ fontSize: '0.85rem', fontWeight: '800', color: '#16A34A' }}>{row.loyalty_points || 0} pts</span>
                                                </div>
                                            </td>
                                        )}
                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right', position: 'relative' }}>
                                            {row.b2b_connection_id && (String(row.status).toUpperCase() === 'PENDING' || String(row.customer_type).toUpperCase() === 'PENDING') ? (
                                                <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                                                    <button 
                                                        onClick={(e) => { e.stopPropagation(); handleAcceptB2B(row.b2b_connection_id); }}
                                                        style={{ 
                                                            padding: '0.35rem 0.75rem', borderRadius: '8px', 
                                                            background: '#16A34A', color: 'white', border: 'none', 
                                                            fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer',
                                                            boxShadow: '0 2px 4px rgba(22, 163, 74, 0.2)'
                                                        }}
                                                    >
                                                        Accept
                                                    </button>
                                                    <button 
                                                        onClick={(e) => { e.stopPropagation(); handleRejectB2B(row.b2b_connection_id); }}
                                                        style={{ 
                                                            padding: '0.35rem 0.75rem', borderRadius: '8px', 
                                                            background: '#EF4444', color: 'white', border: 'none', 
                                                            fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer',
                                                            boxShadow: '0 2px 4px rgba(239, 68, 68, 0.2)'
                                                        }}
                                                    >
                                                        Reject
                                                    </button>
                                                </div>
                                            ) : (
                                                <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                                                    <button 
                                                        onClick={(e) => { e.stopPropagation(); setMonthlyBillParty(row); setActiveMenu(null); }}
                                                        className="crm-btn-secondary"
                                                        style={{ 
                                                            display: 'flex', alignItems: 'center', gap: '0.25rem',
                                                            padding: '0.35rem 0.75rem', borderRadius: '8px', 
                                                            border: '1px solid #A7F3D0', background: '#ECFDF5', color: '#047857', 
                                                            fontWeight: '700', fontSize: '0.75rem', cursor: 'pointer'
                                                        }}
                                                        title="Generate & print consolidated monthly bill"
                                                    >
                                                        <Calendar size={12} /> Monthly Bill
                                                    </button>
                                                    <button 
                                                        onClick={(e) => { e.stopPropagation(); viewLedger(row); }}
                                                        className="crm-btn-secondary"
                                                        style={{ 
                                                            display: 'flex', alignItems: 'center', gap: '0.25rem',
                                                            padding: '0.35rem 0.75rem', borderRadius: '8px', 
                                                            border: '1px solid #E9D5FF', background: '#F3E8FF', color: '#7C3AED', 
                                                            fontWeight: '700', fontSize: '0.75rem', cursor: 'pointer'
                                                        }}
                                                    >
                                                        <FileText size={12} /> View Ledger
                                                    </button>
                                                    <button 
                                                        onClick={(e) => { e.stopPropagation(); setActiveMenu(activeMenu === row.id ? null : row.id); }}
                                                        style={{ width: '28px', height: '28px', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', color: '#64748B', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                                                    >
                                                        <MoreHorizontal size={14} />
                                                    </button>
                                                </div>
                                            )}
                                            {activeMenu === row.id && (
                                                <div style={{ position: 'absolute', right: '1rem', top: '2.25rem', background: 'white', borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', zIndex: 100, width: '170px', overflow: 'hidden' }}>
                                                    <button 
                                                        onClick={() => { viewLedger(row); }}
                                                        style={{ width: '100%', padding: '0.75rem 1rem', border: 'none', background: 'white', textAlign: 'left', fontSize: '0.8rem', fontWeight: '700', color: '#7C3AED', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}
                                                    >
                                                        <FileText size={14} /> View Ledger
                                                    </button>
                                                    <button 
                                                        onClick={() => { setMonthlyBillParty(row); setActiveMenu(null); }}
                                                        style={{ width: '100%', padding: '0.75rem 1rem', border: 'none', background: 'white', textAlign: 'left', fontSize: '0.8rem', fontWeight: '700', color: '#059669', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', borderTop: '1px solid #F1F5F9' }}
                                                    >
                                                        <Calendar size={14} /> Monthly Bill
                                                    </button>
                                                    <button 
                                                        onClick={() => { setSelectedParty(row); setIsPaymentModalOpen(true); setActiveMenu(null); }}
                                                        style={{ width: '100%', padding: '0.75rem 1rem', border: 'none', background: 'white', textAlign: 'left', fontSize: '0.8rem', fontWeight: '700', color: '#0D9488', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', borderTop: '1px solid #F1F5F9' }}
                                                    >
                                                        <IndianRupee size={14} /> Record Payment
                                                    </button>
                                                    <button 
                                                        onClick={() => handleEdit(row)}
                                                        style={{ width: '100%', padding: '0.75rem 1rem', border: 'none', background: 'white', textAlign: 'left', fontSize: '0.8rem', fontWeight: '700', color: '#475569', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', borderTop: '1px solid #F1F5F9' }}
                                                    >
                                                        <Edit2 size={14} /> Edit Profile
                                                    </button>
                                                    {isEU && (
                                                        <>
                                                            <button
                                                                onClick={() => handleGdprExport(row)}
                                                                style={{ width: '100%', padding: '0.75rem 1rem', border: 'none', background: 'white', textAlign: 'left', fontSize: '0.8rem', fontWeight: '700', color: '#2563EB', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', borderTop: '1px solid #F1F5F9' }}
                                                            >
                                                                GDPR Export (JSON)
                                                            </button>
                                                            <button
                                                                onClick={() => handleGdprErase(row)}
                                                                style={{ width: '100%', padding: '0.75rem 1rem', border: 'none', background: 'white', textAlign: 'left', fontSize: '0.8rem', fontWeight: '700', color: '#B45309', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', borderTop: '1px solid #F1F5F9' }}
                                                            >
                                                                GDPR Anonymize
                                                            </button>
                                                        </>
                                                    )}
                                                    <button 
                                                        onClick={() => handleDelete(row.id)}
                                                        style={{ width: '100%', padding: '0.75rem 1rem', border: 'none', background: 'white', textAlign: 'left', fontSize: '0.8rem', fontWeight: '700', color: '#EF4444', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', borderTop: '1px solid #F1F5F9' }}
                                                    >
                                                        <Trash2 size={14} /> Delete
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}



            {/* Tab 3: Outstanding Aging & Collection Reports */}
            {activeTab === 'reports' && (
                <div style={{ flex: 1, overflowY: 'auto', minHeight: 0, paddingBottom: '1.25rem' }} className="ledger-modal-scrollbar">
                    <div className="tailwind-grid-split-3-2">
                        {/* Left Column - Outstanding & Aging Analysis */}
                        <div className="lg:col-span-3" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            
                            {/* Outstanding Receivables list */}
                            <div style={{ background: 'white', padding: '1.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.5rem' }}>
                                    <AlertTriangle size={16} color="#B91C1C" />
                                    <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1E293B', margin: 0 }}>Outstanding Receivables Ledger</h3>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                    {customers.filter(c => (c.current_balance || 0) > 0).map(c => (
                                        <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FEF2F2', padding: '0.6rem 0.85rem', borderRadius: '10px', border: '1px solid #FEE2E2' }}>
                                            <div>
                                                <p style={{ fontWeight: '750', color: '#991B1B', fontSize: '0.85rem', margin: 0 }}>{c.name}</p>
                                                <span style={{ fontSize: '0.75rem', color: '#64748B' }}>{c.business_name || ''} | Term: {c.due_days || 30} Days</span>
                                            </div>
                                            <div style={{ textAlign: 'right' }}>
                                                <p style={{ fontWeight: '850', color: '#B91C1C', fontSize: '0.9rem', margin: 0 }}>{formatCurrency(c.current_balance || 0)}</p>
                                                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: (c.current_balance || 0) > (c.credit_limit || 0) ? '#EF4444' : '#B45309' }}>
                                                    {(c.current_balance || 0) > (c.credit_limit || 0) ? 'OVER CREDIT LIMIT' : 'CREDIT ACTIVE'}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Aging Analysis Report */}
                            <div style={{ background: 'white', padding: '1.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.5rem' }}>
                                    <Clock size={16} color="#0D9488" />
                                    <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1E293B', margin: 0 }}>Outstanding Aging Reports</h3>
                                </div>
                                <div className="tailwind-grid-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                                    {[
                                        { bucket: '0 – 15 Days', val: agingBuckets.bucket30, color: '#0891B2', bg: '#CFFAFE' },
                                        { bucket: '16 – 30 Days Overdue', val: agingBuckets.bucket60, color: '#B45309', bg: '#FFFBEB' },
                                        { bucket: '31+ Days Critical', val: agingBuckets.bucket90, color: '#B91C1C', bg: '#FEF2F2' }
                                    ].map((item, i) => (
                                        <div key={i} style={{ padding: '0.75rem', background: item.bg, borderRadius: '10px', textAlign: 'center' }}>
                                            <p style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem', margin: 0 }}>{item.bucket}</p>
                                            <h4 style={{ fontSize: '1.1rem', fontWeight: '900', color: item.color, margin: 0 }}>{formatCurrency(item.val || 0)}</h4>
                                        </div>
                                    ))}
                                </div>
                            </div>

                        </div>

                        {/* Right Column - Top Customers & Collection Efficiency */}
                        <div className="lg:col-span-2" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            
                            {/* Collection Efficiency */}
                            <div style={{ background: 'white', padding: '1.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                                <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1E293B', marginBottom: '0.75rem', width: '100%', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.5rem', margin: 0 }}>Collection Efficiency Rate</h3>
                                <div style={{ position: 'relative', width: '90px', height: '90px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0.5rem 0' }}>
                                    <svg style={{ transform: 'rotate(-90deg)', width: '90px', height: '90px' }}>
                                        <circle cx="45" cy="45" r="38" fill="transparent" stroke="#E2E8F0" strokeWidth="8" />
                                        <circle cx="45" cy="45" r="38" fill="transparent" stroke="#7C3AED" strokeWidth="8" 
                                                strokeDasharray={238}
                                                strokeDashoffset={238 - (238 * collectionEfficiency) / 100}
                                                strokeLinecap="round" />
                                    </svg>
                                    <span style={{ position: 'absolute', fontSize: '1.2rem', fontWeight: '900', color: '#7C3AED' }}>{collectionEfficiency}%</span>
                                </div>
                                <p style={{ color: '#475569', fontSize: '0.78rem', fontWeight: '600', marginTop: '0.25rem', margin: 0 }}>Collection efficiency indicates recovered payments out of overall credit sales.</p>
                            </div>

                            {/* Top customer sales trends */}
                            <div style={{ background: 'white', padding: '1.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.5rem' }}>
                                    <TrendingUp size={16} color="#7C3AED" />
                                    <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1E293B', margin: 0 }}>Top Customer Sales Contribution</h3>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                    {[...customers.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {}))].sort((a, b) => (b.total_sales || 0) - (a.total_sales || 0)).map((cust, i) => (
                                        <div key={i}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '0.25rem', fontWeight: '700' }}>
                                                <span style={{ color: '#1E293B' }}>{cust.name}</span>
                                                <span style={{ color: '#7C3AED' }}>{formatCurrency(cust.total_sales || 0)}</span>
                                            </div>
                                            <div style={{ height: '5px', width: '100%', background: '#F1F5F9', borderRadius: '10px', overflow: 'hidden' }}>
                                                <div style={{ height: '100%', background: 'linear-gradient(90deg, #7C3AED 0%, #0891B2 100%)', width: `${Math.min(100, ((cust.total_sales || 0) / Math.max(...customers.map(c => c.total_sales || 1))) * 100)}%` }}></div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                        </div>

                    </div>
                </div>
            )}

            {/* Maintained CRM Footer Summary Bar */}
            <div style={{
                marginTop: '0.6rem',
                padding: '0.65rem 1.25rem',
                background: 'white',
                borderRadius: '12px',
                border: '1px solid #E2E8F0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
                flexShrink: 0
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.8rem', color: '#64748B' }}>
                    <span>Showing <strong>{sortedCustomers.length}</strong> of <strong>{customers.length}</strong> Customers</span>
                    <span style={{ color: '#CBD5E1' }}>•</span>
                    <span>Total Outstanding: <strong style={{ color: '#B91C1C' }}>{formatCurrency(totalOutstanding)}</strong></span>
                    <span style={{ color: '#CBD5E1' }}>•</span>
                    <span>Total Advance: <strong style={{ color: '#0891B2' }}>{formatCurrency(totalAdvance)}</strong></span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', fontWeight: '700', color: '#16A34A', background: '#F0FDF4', padding: '0.2rem 0.55rem', borderRadius: '6px', border: '1px solid #DCFCE7' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#16A34A' }}></span>
                        Ledger Active
                    </span>
                    <span style={{ fontSize: '0.75rem', color: '#64748B' }}>Collection Rate: <strong style={{ color: '#7C3AED' }}>{collectionEfficiency}%</strong></span>
                </div>
            </div>

            {/* Create/Edit Customer Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[1000] p-4" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                    <div className="max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-100" style={{ background: '#FFFFFF', width: '100%', maxWidth: '896px', maxHeight: '88vh', borderRadius: '1rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #F1F5F9', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

                        {/* ── Fixed Header ── */}
                        <div className="flex-shrink-0 px-6 py-4 border-b border-slate-100 bg-white flex justify-between items-center z-10" style={{ flexShrink: 0, padding: '1rem 1.5rem', borderBottom: '1px solid #F1F5F9', background: '#FFFFFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#EDE9FE', border: '1px solid #DDD6FE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7C3AED', flexShrink: 0 }}>
                                    <User size={20} />
                                </div>
                                <div>
                                    <h2 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#0F172A', margin: 0, lineHeight: 1.3, letterSpacing: '-0.02em' }}>{editingCustomer ? 'Edit Customer Profile' : 'New Customer Registration'}</h2>
                                    <p style={{ fontSize: '0.75rem', color: '#64748B', margin: '2px 0 0 0' }}>Add customer details to start doing business with them.</p>
                                </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '0.2rem 0.6rem' }}>
                                    <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', whiteSpace: 'nowrap' }}>Code:</span>
                                    <input
                                        type="text"
                                        value={formData.customer_code}
                                        onChange={(e) => {
                                            setIsCodeCustomized(true);
                                            setFormData(prev => ({ ...prev, customer_code: e.target.value.toUpperCase() }));
                                        }}
                                        placeholder="CUST-001"
                                        title="Customer Code: editable, sequentially ordered from 1"
                                        style={{
                                            border: 'none',
                                            background: 'transparent',
                                            outline: 'none',
                                            fontSize: '0.8rem',
                                            fontWeight: '800',
                                            color: '#1E293B',
                                            width: '120px',
                                            textTransform: 'uppercase'
                                        }}
                                    />
                                </div>
                                <button onClick={closeModal} style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B' }}><X size={18} /></button>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden m-0 min-h-0" style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minHeight: 0, margin: 0 }}>
                            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-transparent hover:scrollbar-thumb-slate-400 ledger-modal-scrollbar bg-slate-50/50" style={{ flex: 1, overflowY: 'auto', padding: '1rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', background: '#F8FAFC' }}>

                                {/* ── Section 1: Basic Information ── */}
                                <div className="w-full flex-shrink-0 p-4 bg-purple-50/20 border border-purple-100/60 rounded-xl overflow-hidden shadow-sm" style={{ width: '100%', flexShrink: 0, background: 'rgba(250, 245, 255, 0.35)', borderRadius: '14px', border: '1px solid rgba(233, 213, 255, 0.8)', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem 1.25rem', background: '#F5F3FF', borderBottom: '1px solid #EDE9FE', margin: '-1rem -1rem 1rem -1rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#EDE9FE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7C3AED' }}>
                                                <Store size={16} />
                                            </div>
                                            <div>
                                                <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#4C1D95' }}>Basic Information</div>
                                                <div style={{ fontSize: '0.72rem', color: '#6D28D9' }}>Enter customer and contact details.</div>
                                            </div>
                                        </div>
                                        <span style={{ fontSize: '0.7rem', color: '#EF4444', fontWeight: '700' }}>* Required fields</span>
                                    </div>
                                    <div className="space-y-4" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        {/* Row 1: Customer Name, Shop/Business Name, Customer Type/Group */}
                                        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1.3fr 1fr', gap: '0.85rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Customer Name {!formData.business_name && <span style={{ color: '#EF4444' }}>*</span>}
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><User size={15} /></span>
                                                    <input 
                                                        required={!formData.business_name} 
                                                        type="text" 
                                                        value={formData.name} 
                                                        onChange={(e) => {
                                                            const val = e.target.value;
                                                            setFormData(prev => {
                                                                const next = { ...prev, name: val };
                                                                if (!isCodeCustomized && !prev.business_name && val) {
                                                                    next.customer_code = generateSequentialCode(val, customers);
                                                                }
                                                                return next;
                                                            });
                                                        }} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                        placeholder="e.g. Rajesh Gupta" 
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Shop / Business Name</label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Building2 size={15} /></span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.business_name} 
                                                        onChange={(e) => {
                                                            const val = e.target.value;
                                                            setFormData(prev => {
                                                                const next = { ...prev, business_name: val };
                                                                if (!isCodeCustomized && val) {
                                                                    next.customer_code = generateSequentialCode(val, customers);
                                                                }
                                                                return next;
                                                            });
                                                        }} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                        placeholder="e.g. Gupta Groceries World" 
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Customer Type / Group</label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Store size={15} /></span>
                                                    <select value={formData.customer_type} onChange={(e) => setFormData({...formData, customer_type: e.target.value})} style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', background: 'white', fontSize: '0.85rem', cursor: 'pointer' }}>
                                                        <option value="wholesale">Wholesale</option>
                                                        <option value="retail">Retail</option>
                                                    </select>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Row 2a: Phone Number & Alternate Phone */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                                            <div className="min-w-0" style={{ minWidth: 0 }}>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Phone Number {(!formData.gstin || formData.gstin.trim().length === 0) && <span style={{ color: '#EF4444' }}>*</span>}
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden w-full" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <CountryCodeSelector
                                                        selectedDialCode={formData.phone_country_code || '+91'}
                                                        onSelect={(c) => {
                                                            const rule = getCountryPhoneRule(c.dialCode);
                                                            const sliced = (formData.phone_number || '').slice(0, rule.max);
                                                            setFormData({ ...formData, phone_country_code: c.dialCode, phone_number: sliced });
                                                        }}
                                                    />
                                                    <span style={{ width: '28px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Phone size={14} /></span>
                                                    <input 
                                                        required={!formData.gstin || formData.gstin.trim().length === 0} 
                                                        type="text" 
                                                        value={formData.phone_number || ''} 
                                                        maxLength={getCountryPhoneRule(formData.phone_country_code || '+91').max} 
                                                        onChange={(e) => { 
                                                            const rule = getCountryPhoneRule(formData.phone_country_code || '+91'); 
                                                            const val = e.target.value.replace(/\D/g, '').slice(0, rule.max); 
                                                            setFormData({...formData, phone_number: val}); 
                                                        }} 
                                                        style={{ flex: 1, minWidth: 0, height: '100%', padding: '0 0.65rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} 
                                                        placeholder="e.g. 9876543210" 
                                                    />
                                                </div>
                                                {(() => { const rule = getCountryPhoneRule(formData.phone_country_code || '+91'); const len = (formData.phone_number || '').length; if (len > 0 && (len < rule.min || len > rule.max)) { return <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>Phone Number: {rule.label}</span>; } return null; })()}
                                            </div>
                                            <div className="min-w-0" style={{ minWidth: 0 }}>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Alternate Phone</label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden w-full" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <CountryCodeSelector
                                                        selectedDialCode={formData.alt_phone_country_code || '+91'}
                                                        onSelect={(c) => {
                                                            const rule = getCountryPhoneRule(c.dialCode);
                                                            const sliced = (formData.alternate_phone || '').slice(0, rule.max);
                                                            setFormData({ ...formData, alt_phone_country_code: c.dialCode, alternate_phone: sliced });
                                                        }}
                                                    />
                                                    <span style={{ width: '28px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Phone size={14} /></span>
                                                    <input type="text" value={formData.alternate_phone || ''} maxLength={getCountryPhoneRule(formData.alt_phone_country_code || '+91').max} onChange={(e) => { const rule = getCountryPhoneRule(formData.alt_phone_country_code || '+91'); const val = e.target.value.replace(/\D/g, '').slice(0, rule.max); setFormData({...formData, alternate_phone: val}); }} style={{ flex: 1, minWidth: 0, height: '100%', padding: '0 0.65rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} placeholder="e.g. 9123456780" />
                                                </div>
                                                {(() => { const rule = getCountryPhoneRule(formData.alt_phone_country_code || '+91'); const len = (formData.alternate_phone || '').length; if (len > 0 && (len < rule.min || len > rule.max)) { return <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>Alternate Phone: {rule.label}</span>; } return null; })()}
                                            </div>
                                        </div>

                                        {/* Row 2b: Email Address & Website */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                                            <div className="min-w-0" style={{ minWidth: 0 }}>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Email Address <span style={{ color: '#EF4444' }}>*(important)</span>
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden w-full" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Mail size={14} /></span>
                                                    <input type="email" value={formData.email || ''} onChange={(e) => setFormData({...formData, email: e.target.value})} style={{ flex: 1, minWidth: 0, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} placeholder="e.g. customer@bnxmail.com" />
                                                </div>
                                                <span style={{ fontSize: '0.68rem', color: ((formData.email || '').trim().length > 0 && !(formData.email || '').trim().toLowerCase().endsWith('@bnxmail.com')) ? '#EF4444' : '#64748B', marginTop: '0.25rem', display: 'block', fontWeight: ((formData.email || '').trim().length > 0 && !(formData.email || '').trim().toLowerCase().endsWith('@bnxmail.com')) ? '600' : '500' }}>
                                                    Please use a @bnxmail.com email address.
                                                </span>
                                            </div>
                                            <div className="min-w-0" style={{ minWidth: 0 }}>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Website</label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden w-full" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Globe size={14} /></span>
                                                    <input type="text" value={formData.website} onChange={(e) => setFormData({...formData, website: e.target.value})} style={{ flex: 1, minWidth: 0, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} placeholder="e.g. www.business.com" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* ── Section 2: Tax & Address Details ── */}
                                <div className="w-full flex-shrink-0 p-4 bg-purple-50/20 border border-purple-100/60 rounded-xl overflow-hidden shadow-sm" style={{ width: '100%', flexShrink: 0, background: 'rgba(250, 245, 255, 0.35)', borderRadius: '14px', border: '1px solid rgba(233, 213, 255, 0.8)', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1.25rem', background: '#F5F3FF', borderBottom: '1px solid #EDE9FE', margin: '-1rem -1rem 1rem -1rem' }}>
                                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#EDE9FE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7C3AED' }}>
                                            <FileText size={16} />
                                        </div>
                                        <div>
                                            <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#4C1D95' }}>Tax & Address Details</div>
                                            <div style={{ fontSize: '0.72rem', color: '#6D28D9' }}>Add tax information and place of supply.</div>
                                        </div>
                                    </div>
                                    <div className="space-y-4" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        {/* Row 1: GSTIN, PAN, Tax Type, Place of Supply */}
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.85rem' }}>
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                                                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569' }}>{isEU ? 'VAT Number' : 'GSTIN'}</label>
                                                    {isVerifyingGstin && (
                                                        <span style={{ fontSize: '0.68rem', color: '#2563EB', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                                            <Loader2 size={11} className="animate-spin" /> Verifying...
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: (formData.gstin && formData.gstin.length > 0 && formData.gstin.length < 15) ? '1px solid #EF4444' : (gstinVerifiedData ? '1.5px solid #10B981' : '1px solid #E2E8F0'), borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: gstinVerifiedData ? '#10B981' : '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><CreditCard size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.gstin || ''} 
                                                        maxLength={15} 
                                                        onChange={(e) => handleGstinChange(e.target.value)} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} 
                                                        placeholder={isEU ? 'e.g. DE123456789' : 'e.g. 27AABCU9603R1ZN'} 
                                                    />
                                                </div>
                                                {!isEU && formData.gstin && formData.gstin.length > 0 && formData.gstin.length < 15 && <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>GSTIN: 15 characters required</span>}
                                                {gstinVerifiedData && (
                                                    <span style={{ fontSize: '0.68rem', color: '#059669', marginTop: '0.2rem', display: 'block', fontWeight: '750' }}>
                                                        ✓ Verified: {gstinVerifiedData.tradeName || gstinVerifiedData.legalName} ({gstinVerifiedData.registrationType})
                                                    </span>
                                                )}
                                                {gstinVerifyError && (
                                                    <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>
                                                        {gstinVerifyError}
                                                    </span>
                                                )}
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>{isEU ? 'Tax / Reg ID (Optional)' : 'PAN Number'}</label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: (!isEU && ((formData.pan_number && formData.pan_number.length > 0 && formData.pan_number.length < 10) || (formData.pan && formData.pan.length > 0 && formData.pan.length < 10))) ? '1px solid #EF4444' : '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><IdCard size={14} /></span>
                                                    <input type="text" value={formData.pan_number || formData.pan || ''} maxLength={isEU ? 20 : 10} onChange={(e) => { const val = e.target.value.toUpperCase().slice(0, isEU ? 20 : 10); setFormData({...formData, pan_number: val, pan: val}); }} style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} placeholder={isEU ? 'e.g. HRB 12345' : 'e.g. ABCDE1234F'} />
                                                </div>
                                                {!isEU && ((formData.pan_number && formData.pan_number.length > 0 && formData.pan_number.length < 10) || (formData.pan && formData.pan.length > 0 && formData.pan.length < 10)) && <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>PAN: 10 characters required</span>}
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Tax Type</label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <select value={formData.tax_type} onChange={(e) => setFormData({...formData, tax_type: e.target.value})} style={{ width: '100%', height: '100%', padding: '0 0.75rem', border: 'none', outline: 'none', background: 'white', fontSize: '0.85rem', cursor: 'pointer' }}>
                                                        <option value="registered">Registered Business</option>
                                                        <option value="unregistered">Unregistered Consumer</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Place of Supply</label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><MapPin size={14} /></span>
                                                    <input type="text" value={formData.place_of_supply} onChange={(e) => setFormData({...formData, place_of_supply: e.target.value})} style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} placeholder="e.g. Delhi" />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Row 2: Billing & Shipping Address textareas */}
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.85rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Billing Address</label>
                                                <div style={{ display: 'flex', alignItems: 'flex-start', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', paddingTop: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', flexShrink: 0 }}><Building2 size={15} /></span>
                                                    <textarea value={formData.billing_address} onChange={(e) => setFormData({...formData, billing_address: e.target.value})} style={{ flex: 1, padding: '0.65rem 0.75rem 0.65rem 0', border: 'none', outline: 'none', background: 'transparent', minHeight: '68px', resize: 'vertical', fontSize: '0.85rem' }} placeholder="e.g. 101 Corporate Park" />
                                                </div>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Shipping Address</label>
                                                <div style={{ position: 'relative' }}>
                                                    <div style={{ display: 'flex', alignItems: 'flex-start', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                        <span style={{ width: '38px', paddingTop: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', flexShrink: 0 }}><MapPin size={15} /></span>
                                                        <textarea value={formData.shipping_address} maxLength={300} onChange={(e) => setFormData({...formData, shipping_address: e.target.value})} style={{ flex: 1, padding: '0.65rem 0.75rem 1.6rem 0', border: 'none', outline: 'none', background: 'transparent', minHeight: '68px', resize: 'vertical', fontSize: '0.85rem' }} placeholder="e.g. Plot 45, Godown Hub, Industrial Area" />
                                                    </div>
                                                    <span style={{ position: 'absolute', bottom: '6px', right: '12px', fontSize: '0.68rem', color: '#94A3B8', fontWeight: '600' }}>{(formData.shipping_address || '').length}/300</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* ── Section 3: Financial & Preference Details ── */}
                                <div className="w-full flex-shrink-0 p-4 bg-purple-50/20 border border-purple-100/60 rounded-xl overflow-hidden shadow-sm" style={{ width: '100%', flexShrink: 0, background: 'rgba(250, 245, 255, 0.35)', borderRadius: '14px', border: '1px solid rgba(233, 213, 255, 0.8)', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1.25rem', background: '#F5F3FF', borderBottom: '1px solid #EDE9FE', margin: '-1rem -1rem 1rem -1rem' }}>
                                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#EDE9FE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7C3AED' }}>
                                            <CreditCard size={16} />
                                        </div>
                                        <div>
                                            <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#4C1D95' }}>Financial & Preference Details</div>
                                            <div style={{ fontSize: '0.72rem', color: '#6D28D9' }}>Set credit, payment terms and communication preferences.</div>
                                        </div>
                                    </div>
                                    <div className="space-y-4" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        {/* Row 1: Opening Balance, Credit Limit, Due Days, Preferred Reminder */}
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.85rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Opening Balance ({currency.symbol})</label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', fontWeight: '700', fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>₹</span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.opening_balance === 0 ? '' : formData.opening_balance} 
                                                        placeholder="0" 
                                                        onChange={(e) => { 
                                                            let val = e.target.value.replace(/[^0-9-]/g, ''); 
                                                            const isNeg = val.startsWith('-'); 
                                                            val = val.replace(/-/g, '').slice(0, 9); 
                                                            if (val.length > 1 && val.startsWith('0')) val = val.replace(/^0+/, ''); 
                                                            const num = parseFloat(val) || 0; 
                                                            setFormData({...formData, opening_balance: isNeg ? -num : num}); 
                                                        }} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                    />
                                                </div>
                                                <span style={{ fontSize: '0.67rem', color: '#94A3B8', marginTop: '0.2rem', display: 'block' }}>Use negative for advance payment</span>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Credit Limit ({currency.symbol})</label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', fontWeight: '700', fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>₹</span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.credit_limit === 0 ? '' : formData.credit_limit} 
                                                        placeholder="50000" 
                                                        onChange={(e) => { 
                                                            let val = e.target.value.replace(/\D/g, '').slice(0, 9); 
                                                            if (val.length > 1 && val.startsWith('0')) val = val.replace(/^0+/, ''); 
                                                            setFormData({...formData, credit_limit: val === '' ? 0 : parseFloat(val)}); 
                                                        }} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Due Days (Terms)</label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Calendar size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.due_days === 0 ? '' : formData.due_days} 
                                                        placeholder="30" 
                                                        onChange={(e) => { 
                                                            let val = e.target.value.replace(/\D/g, '').slice(0, 3); 
                                                            let parsed = val === '' ? 0 : parseInt(val, 10); 
                                                            if (parsed > 365) parsed = 365; 
                                                            setFormData({...formData, due_days: parsed}); 
                                                        }} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Preferred Reminder</label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Bell size={14} /></span>
                                                    <select value={formData.preferred_contact} onChange={(e) => setFormData({...formData, preferred_contact: e.target.value})} style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', background: 'transparent', fontSize: '0.85rem', cursor: 'pointer' }}>
                                                        <option value="WhatsApp">WhatsApp</option>
                                                        <option value="SMS">SMS</option>
                                                        <option value="Email">Email</option>
                                                    </select>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Row 2: Opening Loyalty Points (if enabled) and Account Status */}
                                        {loyaltyEnabled ? (
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', maxWidth: '440px' }}>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Opening Loyalty Points</label>
                                                    <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                        <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Star size={14} /></span>
                                                        <input type="number" min={!editingCustomer ? "0" : undefined} step={!editingCustomer ? "1" : undefined} value={formData.loyalty_points === 0 ? '' : formData.loyalty_points} placeholder="0" onKeyDown={(e) => { if (!editingCustomer) { if (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '.') { e.preventDefault(); } } }} onChange={(e) => { if (!editingCustomer) { const rawVal = e.target.value; if (rawVal === '') { setFormData({...formData, loyalty_points: 0}); return; } const sanitized = rawVal.replace(/[^0-9]/g, ''); let parsed = parseInt(sanitized, 10); if (isNaN(parsed) || parsed < 0) { parsed = 0; } setFormData({...formData, loyalty_points: parsed}); } else { setFormData({...formData, loyalty_points: parseInt(e.target.value) || 0}); } }} style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} />
                                                    </div>
                                                </div>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Account Status</label>
                                                    <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                        <select value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})} style={{ width: '100%', height: '100%', padding: '0 0.75rem', border: 'none', outline: 'none', background: 'white', fontSize: '0.85rem', cursor: 'pointer' }}>
                                                            <option value="active">Active</option>
                                                            <option value="inactive">Inactive</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.85rem', maxWidth: '220px' }}>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>Account Status</label>
                                                    <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                        <select value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})} style={{ width: '100%', height: '100%', padding: '0 0.75rem', border: 'none', outline: 'none', background: 'white', fontSize: '0.85rem', cursor: 'pointer' }}>
                                                            <option value="active">Active</option>
                                                            <option value="inactive">Inactive</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                            </div>

                            {/* ── Fixed Footer Actions ── */}
                            <div className="flex-shrink-0 px-6 py-3.5 border-t border-slate-100 bg-slate-50/80 flex justify-between items-center z-10" style={{ flexShrink: 0, padding: '0.875rem 1.5rem', borderTop: '1px solid #F1F5F9', background: 'rgba(248, 250, 252, 0.85)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10 }}>
                                <button type="button" onClick={closeModal} className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium px-5 py-2.5 rounded-lg transition-colors" style={{ padding: '0.6rem 1.25rem', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#FFFFFF', color: '#475569', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer' }}>
                                    Cancel
                                </button>
                                <button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white font-semibold px-6 py-2.5 rounded-lg flex items-center gap-2 shadow-sm transition-all" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1.5rem', borderRadius: '10px', background: '#7C3AED', color: 'white', border: 'none', fontWeight: '700', fontSize: '0.9rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(124,58,237,0.25)' }}>
                                    <Check size={16} />
                                    {editingCustomer ? 'Update Customer' : 'Register Customer'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Record Payment Transaction Modal */}
            {isPaymentModalOpen && selectedParty && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '500px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <div>
                                <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#7C3AED' }}>
                                    {paymentData.type === 'Payment In' ? 'Record Customer Payment (Credit / Money In)' : 'Record Customer Payment (Debit / Money Out)'}
                                </h3>
                                <p style={{ fontSize: '0.85rem', color: '#64748B' }}>Party: {selectedParty.name}</p>
                            </div>
                            <button onClick={() => setIsPaymentModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleRecordPayment} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Payment Type</label>
                                    <select value={paymentData.type} onChange={e => setPaymentData({...paymentData, type: e.target.value})} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}>
                                        <option value="Payment In">Payment In (Credit / Money In)</option>
                                        <option value="Payment Out">Payment Out (Debit / Money Out)</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Date</label>
                                    <input required type="date" value={paymentData.date} onChange={e => setPaymentData({...paymentData, date: e.target.value})} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none' }} />
                                </div>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>
                                    {paymentData.type === 'Payment In' ? `Amount Received (Credit) (${currency.symbol})` : `Amount Paid (Debit) (${currency.symbol})`}
                                </label>
                                <input 
                                    required 
                                    type="text" 
                                    inputMode="decimal"
                                    value={paymentData.amount === 0 ? '' : paymentData.amount} 
                                    placeholder="0.00" 
                                    onKeyDown={(e) => {
                                        if (['e', 'E', '+', '-', "'", '"', '`', '~'].includes(e.key)) {
                                            e.preventDefault();
                                        }
                                    }}
                                    onChange={e => {
                                        let val = e.target.value.replace(/[^0-9.]/g, '');
                                        if (val.startsWith('.')) val = '0' + val;
                                        const parts = val.split('.');
                                        let clean = parts[0].slice(0, 9);
                                        if (parts.length > 1) {
                                            clean += '.' + parts[1].slice(0, 2);
                                        }
                                        const parsed = parseFloat(clean);
                                        setPaymentData({
                                            ...paymentData, 
                                            amount: clean === '' ? 0 : (isNaN(parsed) ? 0 : Math.min(parsed, 99999999.99))
                                        });
                                    }} 
                                    style={{ width: '100%', padding: '0.85rem 1rem', borderRadius: '14px', border: '1px solid #E2E8F0', fontSize: '1.75rem', fontWeight: '900', color: '#7C3AED', textAlign: 'center' }} 
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Payment Mode</label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    {['Cash', 'UPI', 'Bank'].map(m => (
                                        <button 
                                            key={m}
                                            type="button"
                                            onClick={() => setPaymentData({...paymentData, mode: m})}
                                            style={{ 
                                                flex: 1, padding: '0.75rem', borderRadius: '12px', 
                                                border: paymentData.mode === m ? '2px solid #7C3AED' : '1px solid #E2E8F0',
                                                background: paymentData.mode === m ? '#7C3AED' : 'white',
                                                color: paymentData.mode === m ? 'white' : '#7C3AED',
                                                fontWeight: '800', cursor: 'pointer'
                                            }}
                                        >
                                            {m}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Remarks</label>
                                <textarea value={paymentData.notes} onChange={e => setPaymentData({...paymentData, notes: e.target.value})} style={{ width: '100%', padding: '0.85rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', minHeight: '60px' }} placeholder={paymentData.type === 'Payment In' ? "UPI reference or bank txn id..." : "Reference number or reason..."} />
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', marginTop: '1rem', cursor: 'pointer', boxShadow: '0 10px 20px rgba(124, 58, 237, 0.2)' }}>
                                Record Transaction
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* View Ledger Modal */}
            {isLedgerModalOpen && selectedParty && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(12px)', padding: '2rem' }} onClick={() => setIsLedgerModalOpen(false)}>
                    <div id="invoice-print-area" style={{ background: 'white', width: '100%', maxWidth: '900px', borderRadius: '28px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', display: 'flex', flexDirection: 'column', gap: '1.5rem', position: 'relative', animation: 'fadeIn 0.2s ease-out' }} onClick={(e) => e.stopPropagation()}>
                        
                        {/* Modal Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '1.25rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                {(() => {
                                    const col = getAvatarColors(selectedParty.name);
                                    return (
                                        <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: col.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: col.text, fontWeight: '800', fontSize: '1.25rem', border: `1px solid ${col.text}1F`, boxShadow: `0 4px 10px ${col.text}15` }}>
                                            {selectedParty.name.charAt(0)}
                                        </div>
                                    );
                                })()}
                                <div>
                                    <h2 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#7C3AED', margin: 0, lineHeight: 1.2 }}>{selectedParty.name}</h2>
                                    <p style={{ color: '#64748B', fontSize: '0.85rem', fontWeight: '600', margin: '4px 0 0 0' }}>Statement of Account — {selectedParty.business_name || 'Personal'}</p>
                                </div>
                            </div>
                            <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <button onClick={() => setMonthlyBillParty(selectedParty)} className="crm-btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.1rem', borderRadius: '12px', border: '1px solid #A7F3D0', background: '#ECFDF5', color: '#047857', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', transition: 'all 0.2s' }}><Calendar size={16} /> Monthly Bill</button>
                                <button onClick={() => handlePrintStatement(selectedParty)} className="crm-btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.1rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', transition: 'all 0.2s' }}><Printer size={16} /> Print / Export PDF</button>
                                {activeConfig.payReminder !== false && (
                                    <button onClick={() => handleShareLedger(selectedParty)} className="crm-btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.1rem', borderRadius: '12px', border: '1px solid #E9D5FF', background: '#F3E8FF', color: '#7C3AED', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', transition: 'all 0.2s' }}><Share2 size={16} /> Share</button>
                                )}
                                <button onClick={() => setIsLedgerModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B' }}><X size={18} /></button>
                            </div>
                        </div>

                        {/* Ledger Summary Bento Box */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem' }}>
                            <div style={{ padding: '1.25rem', background: '#F8FAFC', borderRadius: '18px', border: '1px solid #E2E8F0' }}>
                                <p style={{ fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8', marginBottom: '0.35rem', letterSpacing: '0.05em' }}>OPENING BALANCE</p>
                                <h3 style={{ fontSize: '1.35rem', fontWeight: '850', color: '#1E293B', margin: 0 }}>{formatCurrency(selectedParty.opening_balance || 0)}</h3>
                            </div>
                            <div style={{ padding: '1.25rem', background: '#FEF2F2', borderRadius: '18px', border: '1px solid #FEE2E2' }}>
                                <p style={{ fontSize: '0.75rem', fontWeight: '800', color: '#B91C1C', marginBottom: '0.35rem', letterSpacing: '0.05em' }}>TOTAL CREDIT GIVEN</p>
                                <h3 style={{ fontSize: '1.35rem', fontWeight: '850', color: '#B91C1C', margin: 0 }}>{formatCurrency(selectedParty.total_sales || 0)}</h3>
                            </div>
                            <div style={{ padding: '1.25rem', background: (selectedParty.current_balance || 0) > 0 ? '#FEF2F2' : '#CFFAFE', borderRadius: '18px', border: '1px solid #E2E8F0' }}>
                                <p style={{ fontSize: '0.75rem', fontWeight: '800', color: (selectedParty.current_balance || 0) > 0 ? '#B91C1C' : '#0891B2', marginBottom: '0.35rem', letterSpacing: '0.05em' }}>NET OUTSTANDING</p>
                                <h3 style={{ fontSize: '1.35rem', fontWeight: '850', color: (selectedParty.current_balance || 0) > 0 ? '#B91C1C' : '#0891B2', margin: 0 }}>
                                    {(selectedParty.current_balance || 0) > 0 ? formatCurrency(selectedParty.current_balance || 0) : ((selectedParty.current_balance || 0) < 0 ? `- ${formatCurrency(Math.abs(selectedParty.current_balance || 0))} (Adv)` : formatCurrency(0))}
                                </h3>
                            </div>
                        </div>

                        {/* Ledger Transactions Table Container */}
                        <div className="ledger-modal-scrollbar" style={{ border: '1px solid #E2E8F0', borderRadius: '20px', overflowY: 'auto', maxHeight: '380px' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                <thead style={{ background: '#F8FAFC', position: 'sticky', top: 0, zIndex: 1 }}>
                                    <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Date</th>
                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Transaction Type</th>
                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Details / Reference</th>
                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', textAlign: 'right' }}>Debit (Invoice)</th>
                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', textAlign: 'right' }}>Credit (Payment)</th>
                                        <th style={{ padding: '1rem 1.25rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', textAlign: 'right' }}>Running Balance</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(selectedParty.ledger || []).length === 0 ? (
                                        <tr>
                                            <td colSpan="6" style={{ padding: '3rem', textAlign: 'center', color: '#94A3B8', fontWeight: '600' }}>No transactions recorded for this customer yet.</td>
                                        </tr>
                                    ) : (
                                        (selectedParty.ledger || []).map((tx, idx) => (
                                            <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                <td style={{ padding: '1rem 1.25rem', fontSize: '0.85rem', fontWeight: '600', color: '#475569' }}>{formatDateTime(tx.date || tx.created_at)}</td>
                                                <td style={{ padding: '1rem 1.25rem' }}>
                                                    <span style={{ 
                                                        display: 'inline-flex', padding: '0.25rem 0.6rem', borderRadius: '6px', 
                                                        background: tx.type.toLowerCase() === 'credit' ? '#E6F4EA' : '#FCE8E6', 
                                                        color: tx.type.toLowerCase() === 'credit' ? '#137333' : '#C5221F', 
                                                        fontSize: '0.75rem', fontWeight: '800'
                                                    }}>
                                                        {tx.type}
                                                    </span>
                                                </td>
                                                <td style={{ padding: '1rem 1.25rem', fontSize: '0.85rem', color: '#64748B' }}>{tx.reference}</td>
                                                <td style={{ padding: '1rem 1.25rem', textAlign: 'right', fontWeight: '800', color: '#EF4444', fontSize: '0.85rem' }}>{(tx.debit || 0) > 0 ? formatCurrency(tx.debit || 0) : '-'}</td>
                                                <td style={{ padding: '1rem 1.25rem', textAlign: 'right', fontWeight: '800', color: '#0891B2', fontSize: '0.85rem' }}>{(tx.credit || 0) > 0 ? formatCurrency(tx.credit || 0) : '-'}</td>
                                                <td style={{ padding: '1rem 1.25rem', textAlign: 'right', fontWeight: '900', color: (tx.balance || 0) > 0 ? '#B91C1C' : '#0891B2', fontSize: '0.9rem' }}>{formatCurrency(tx.balance || 0)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Customer Profile Details Modal */}
            {isProfileModalOpen && selectedProfileCustomer && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(12px)', padding: '2rem' }} onClick={() => setIsProfileModalOpen(false)}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '750px', borderRadius: '28px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', display: 'flex', flexDirection: 'column', gap: '1.5rem', position: 'relative', animation: 'fadeIn 0.2s ease-out', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
                        
                        {/* Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '1.25rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                {(() => {
                                    const col = getAvatarColors(selectedProfileCustomer.name);
                                    return (
                                        <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: col.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: col.text, fontWeight: '800', fontSize: '1.5rem', border: `1px solid ${col.text}1F`, boxShadow: `0 4px 10px ${col.text}15` }}>
                                            {selectedProfileCustomer.name.charAt(0)}
                                        </div>
                                    );
                                })()}
                                <div>
                                    <h2 style={{ fontSize: '1.6rem', fontWeight: '850', color: '#0F172A', margin: 0, lineHeight: 1.2 }}>{selectedProfileCustomer.name}</h2>
                                    {activeConfig.partyStatus !== false && (
                                        <span style={{ display: 'inline-flex', padding: '0.2rem 0.5rem', borderRadius: '6px', background: selectedProfileCustomer.status === 'inactive' ? '#F1F5F9' : '#E6F4EA', color: selectedProfileCustomer.status === 'inactive' ? '#64748B' : '#137333', fontSize: '0.75rem', fontWeight: '800', marginTop: '4px', textTransform: 'uppercase' }}>
                                            {selectedProfileCustomer.status || 'ACTIVE'}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <button onClick={() => setIsProfileModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B', transition: 'all 0.2s' }}><X size={18} /></button>
                        </div>

                        {/* Profile Details Content Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                            
                            {/* Left Side: General & Business Info */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div style={{ background: '#F8FAFC', borderRadius: '20px', padding: '1.25rem', border: '1px solid #E2E8F0' }}>
                                    <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#64748B', margin: '0 0 1rem 0', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Business Information</h4>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                        <div>
                                            <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>BUSINESS NAME</p>
                                            <p style={{ fontSize: '0.9rem', color: '#1E293B', margin: '2px 0 0 0', fontWeight: '800' }}>{selectedProfileCustomer.business_name || 'N/A'}</p>
                                        </div>
                                        <div>
                                            <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>CUSTOMER CODE</p>
                                            <p style={{ fontSize: '0.9rem', color: '#1E293B', margin: '2px 0 0 0', fontWeight: '800' }}>{selectedProfileCustomer.customer_code || 'N/A'}</p>
                                        </div>
                                        <div>
                                            <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>CONNECTION STATUS</p>
                                            <span style={{ display: 'inline-block', fontSize: '0.75rem', fontWeight: '850', padding: '0.2rem 0.5rem', borderRadius: '6px', marginTop: '3px', textTransform: 'uppercase', background: (selectedProfileCustomer.connection_status === 'CONNECTED' || selectedProfileCustomer.connection_status === 'ACCEPTED') ? '#DCFCE7' : (selectedProfileCustomer.connection_status === 'PENDING' ? '#FEF3C7' : '#F1F5F9'), color: (selectedProfileCustomer.connection_status === 'CONNECTED' || selectedProfileCustomer.connection_status === 'ACCEPTED') ? '#15803D' : (selectedProfileCustomer.connection_status === 'PENDING' ? '#B45309' : '#64748B') }}>
                                                {selectedProfileCustomer.connection_status || selectedProfileCustomer.connectionStatus || 'UNCONNECTED'}
                                            </span>
                                        </div>
                                        {activeConfig.partyGroup !== false && (
                                            <div>
                                                <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>CUSTOMER TYPE</p>
                                                <p style={{ fontSize: '0.9rem', color: '#1E293B', margin: '2px 0 0 0', fontWeight: '800', textTransform: 'capitalize' }}>{selectedProfileCustomer.customer_type || 'Retail'}</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div style={{ background: '#F8FAFC', borderRadius: '20px', padding: '1.25rem', border: '1px solid #E2E8F0' }}>
                                    <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#64748B', margin: '0 0 1rem 0', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Contact Information</h4>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                        <div>
                                            <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>PHONE NUMBER</p>
                                            <p style={{ fontSize: '0.9rem', color: '#1E293B', margin: '2px 0 0 0', fontWeight: '800' }}>{selectedProfileCustomer.phone_number || 'N/A'}</p>
                                        </div>
                                        <div>
                                            <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>EMAIL ADDRESS</p>
                                            <p style={{ fontSize: '0.9rem', color: '#1E293B', margin: '2px 0 0 0', fontWeight: '800' }}>{selectedProfileCustomer.email || 'N/A'}</p>
                                        </div>
                                        <div>
                                            <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>PREFERRED CONTACT</p>
                                            <p style={{ fontSize: '0.9rem', color: '#1E293B', margin: '2px 0 0 0', fontWeight: '800' }}>{selectedProfileCustomer.preferred_contact || 'WhatsApp'}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Right Side: Financial & Tax Info */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div style={{ background: '#F8FAFC', borderRadius: '20px', padding: '1.25rem', border: '1px solid #E2E8F0' }}>
                                    <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#64748B', margin: '0 0 1rem 0', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Financial Details</h4>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                        <div>
                                            <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>CREDIT LIMIT</p>
                                            <p style={{ fontSize: '0.95rem', color: '#1E293B', margin: '2px 0 0 0', fontWeight: '800' }}>{formatCurrency(selectedProfileCustomer.credit_limit || 0)}</p>
                                        </div>
                                        <div>
                                            <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>OUTSTANDING BALANCE</p>
                                            <p style={{ fontSize: '1rem', color: (selectedProfileCustomer.current_balance || 0) > 0 ? '#B91C1C' : ((selectedProfileCustomer.current_balance || 0) < 0 ? '#0891B2' : '#475569'), margin: '2px 0 0 0', fontWeight: '900' }}>
                                                {(selectedProfileCustomer.current_balance || 0) > 0 ? formatCurrency(selectedProfileCustomer.current_balance || 0) : ((selectedProfileCustomer.current_balance || 0) < 0 ? `- ${formatCurrency(Math.abs(selectedProfileCustomer.current_balance || 0))} (Adv)` : formatCurrency(0))}
                                            </p>
                                        </div>
                                        <div>
                                            <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>DUE DAYS</p>
                                            <p style={{ fontSize: '0.9rem', color: '#1E293B', margin: '2px 0 0 0', fontWeight: '800' }}>{selectedProfileCustomer.due_days || 30} Days</p>
                                        </div>
                                        {loyaltyEnabled && (
                                            <div>
                                                <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>LOYALTY POINTS</p>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '2px' }}>
                                                    <Tag size={14} color="#16A34A" />
                                                    <p style={{ fontSize: '0.95rem', color: '#16A34A', margin: 0, fontWeight: '900' }}>{selectedProfileCustomer.loyalty_points || 0} Points</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div style={{ background: '#F8FAFC', borderRadius: '20px', padding: '1.25rem', border: '1px solid #E2E8F0' }}>
                                    <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#64748B', margin: '0 0 1rem 0', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Tax Details</h4>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                        <div>
                                            <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>GSTIN / TAX ID</p>
                                            <p style={{ fontSize: '0.9rem', color: '#1E293B', margin: '2px 0 0 0', fontWeight: '800' }}>{selectedProfileCustomer.gstin || 'Unregistered'}</p>
                                        </div>
                                        <div>
                                            <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>PAN NUMBER</p>
                                            <p style={{ fontSize: '0.9rem', color: '#1E293B', margin: '2px 0 0 0', fontWeight: '800' }}>{selectedProfileCustomer.pan_number || 'N/A'}</p>
                                        </div>
                                        <div>
                                            <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '700' }}>PLACE OF SUPPLY</p>
                                            <p style={{ fontSize: '0.9rem', color: '#1E293B', margin: '2px 0 0 0', fontWeight: '800' }}>{selectedProfileCustomer.place_of_supply || 'N/A'}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Addresses & Notes full width section */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', borderTop: '1px solid #F1F5F9', paddingTop: '1.25rem' }}>
                            {selectedProfileCustomer.billing_address && (
                                <div>
                                    <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '800', textTransform: 'uppercase' }}>BILLING ADDRESS</p>
                                    <p style={{ fontSize: '0.88rem', color: '#334155', margin: '4px 0 0 0', fontWeight: '600', lineHeight: 1.4 }}>{selectedProfileCustomer.billing_address}</p>
                                </div>
                            )}
                            {selectedProfileCustomer.shipping_address && (
                                <div>
                                    <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '800', textTransform: 'uppercase' }}>SHIPPING ADDRESS</p>
                                    <p style={{ fontSize: '0.88rem', color: '#334155', margin: '4px 0 0 0', fontWeight: '600', lineHeight: 1.4 }}>{selectedProfileCustomer.shipping_address}</p>
                                </div>
                            )}
                            {selectedProfileCustomer.notes && (
                                <div>
                                    <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, fontWeight: '800', textTransform: 'uppercase' }}>REMARKS / NOTES</p>
                                    <p style={{ fontSize: '0.88rem', color: '#475569', margin: '4px 0 0 0', fontWeight: '500', fontStyle: 'italic', lineHeight: 1.4, background: '#FFFBEB', padding: '0.75rem 1rem', borderRadius: '12px', borderLeft: '4px solid #F59E0B' }}>{selectedProfileCustomer.notes}</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Bulk Import Modal */}
            {isImportModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(124, 58, 237, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: importStep === 'preview' ? '920px' : '580px', borderRadius: '28px', padding: '2.25rem', boxShadow: '0 25px 50px -12px rgba(124, 58, 237, 0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '1.5rem', transition: 'max-width 0.3s ease' }}>
                        
                        {/* Modal Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '1rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
                                    <Download size={20} style={{ transform: 'rotate(180deg)' }} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: '#6D28D9', margin: 0 }}>Customer Bulk Import (CSV)</h3>
                                    <p style={{ fontSize: '0.8rem', color: '#64748B', margin: 0 }}>Import thousands of customers directly from your spreadsheets.</p>
                                </div>
                            </div>
                            <button onClick={() => setIsImportModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', color: '#64748B', padding: '0.55rem', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={18} /></button>
                        </div>

                        {/* Step 1: Upload File */}
                        {importStep === 'upload' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                                <div style={{ border: '2px dashed #CBD5E1', borderRadius: '16px', padding: '3rem 2rem', textAlign: 'center', background: '#F8FAFC', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', cursor: 'pointer', position: 'relative' }}>
                                    <input
                                        type="file"
                                        accept=".csv"
                                        onChange={handleFileUpload}
                                        style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                                    />
                                    <div style={{ width: '54px', height: '54px', borderRadius: '50%', background: '#F5F3FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7C3AED' }}>
                                        <Download size={24} style={{ transform: 'rotate(180deg)' }} />
                                    </div>
                                    <div>
                                        <p style={{ margin: 0, fontWeight: '800', color: '#1E293B', fontSize: '0.95rem' }}>Drag & Drop your CSV file here</p>
                                        <p style={{ margin: '4px 0 0 0', color: '#64748B', fontSize: '0.8rem', fontWeight: '500' }}>or click to browse your computer (.csv only)</p>
                                    </div>
                                </div>

                                <div style={{ background: '#FFFBEB', border: '1px solid #FEF3C7', padding: '1rem', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                    <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: '800', color: '#B45309' }}>Need a sample template?</h4>
                                    <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748B', fontWeight: '600', lineHeight: '1.4' }}>
                                        To ensure your columns pair properly with our system, you can download a sample template filled with mock data.
                                    </p>
                                    <button
                                        onClick={generateSampleTemplate}
                                        style={{ width: 'fit-content', border: 'none', background: '#FEF3C7', color: '#B45309', padding: '0.5rem 1rem', borderRadius: '8px', fontSize: '0.8rem', fontWeight: '800', cursor: 'pointer', marginTop: '0.25rem', transition: 'all 0.15s ease' }}
                                        onMouseEnter={e => e.currentTarget.style.background = '#FDE68A'}
                                        onMouseLeave={e => e.currentTarget.style.background = '#FEF3C7'}
                                    >
                                        Download CSV Template
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Step 2: Column Mapping */}
                        {importStep === 'mapping' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div style={{ background: '#EFF6FF', border: '1px solid #DBEAFE', padding: '1rem', borderRadius: '16px', color: '#1E40AF', fontSize: '0.82rem', fontWeight: '600' }}>
                                    We found <strong>{csvHeaders.length} columns</strong> and <strong>{csvRows.length} rows</strong> in <strong>{fileName}</strong>. Please map the expected system columns to your CSV fields. Unmapped fields will take default values.
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', background: '#F8FAFC', padding: '1.25rem', borderRadius: '20px', border: '1px solid #F1F5F9' }}>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', gap: '1rem', paddingBottom: '0.5rem', borderBottom: '2px solid #CBD5E1', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>
                                        <span>System Field</span>
                                        <span>Mapped CSV Column</span>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '38vh', overflowY: 'auto', paddingRight: '4px' }}>
                                        {SYSTEM_FIELDS.map(field => (
                                            <div key={field.key} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', alignItems: 'center', gap: '1rem' }}>
                                                <span style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B' }}>{field.label}</span>
                                                <select
                                                    value={columnMap[field.key] || ''}
                                                    onChange={(e) => setColumnMap({ ...columnMap, [field.key]: e.target.value })}
                                                    style={{ width: '100%', padding: '0.6rem', borderRadius: '10px', border: '1px solid #CBD5E1', outline: 'none', background: 'white', fontSize: '0.85rem', fontWeight: '750', color: columnMap[field.key] ? '#1E293B' : '#94A3B8' }}
                                                >
                                                    <option value="">-- Unmapped (Use Default fallback) --</option>
                                                    {csvHeaders.map((header, idx) => (
                                                        <option key={idx} value={header}>{header}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem' }}>
                                    <button
                                        onClick={() => setImportStep('upload')}
                                        style={{ padding: '0.65rem 1.25rem', borderRadius: '10px', background: '#F1F5F9', color: '#475569', border: '1px solid #E2E8F0', fontWeight: '750', fontSize: '0.82rem', cursor: 'pointer' }}
                                    >
                                        Back
                                    </button>
                                    <button
                                        onClick={handleProceedToPreview}
                                        style={{ padding: '0.65rem 1.5rem', borderRadius: '10px', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(124, 58, 237, 0.2)' }}
                                    >
                                        Proceed to Preview
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Step 3: Review Preview */}
                        {importStep === 'preview' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '1rem', borderRadius: '16px', color: '#065F46', fontSize: '0.82rem', fontWeight: '600' }}>
                                    <strong>Ready to Import!</strong> {Object.values(columnMap).filter(Boolean).length} database columns mapped for your account. Red rows indicate missing required fields and must be fixed or excluded from your CSV.
                                </div>

                                <div style={{ border: '1px solid #E2E8F0', borderRadius: '16px', overflow: 'auto', maxHeight: '42vh' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                                        <thead style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', position: 'sticky', top: 0, zIndex: 1 }}>
                                            <tr>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Row</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Customer Name *</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Email</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Phone</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Company</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>GSTIN</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>City</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Outstanding Bal</th>
                                                {loyaltyEnabled && <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Loyalty Pts</th>}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {parsedCustomers.map((c, idx) => (
                                                <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9', background: c.name ? 'transparent' : '#FEF2F2' }}>
                                                    <td style={{ padding: '0.75rem', color: '#64748B', fontWeight: '700' }}>{c.rowNumber}</td>
                                                    <td style={{ padding: '0.75rem', fontWeight: '800', color: c.name ? '#1E293B' : '#EF4444' }}>{c.name || '(MISSING NAME)'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{c.email || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{c.phone || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{c.company || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{c.gstin || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{c.city || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#047857', fontWeight: '700' }}>{formatCurrency(c.outstanding_balance)}</td>
                                                    {loyaltyEnabled && <td style={{ padding: '0.75rem', color: '#475569', fontWeight: '700' }}>{c.loyalty_points}</td>}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <div style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: '600', background: '#F8FAFC', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                    💡 <strong>Note:</strong> Items missing additional parameters will automatically assign blank fallbacks.
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem' }}>
                                    <button
                                        onClick={() => setImportStep('mapping')}
                                        style={{ padding: '0.65rem 1.25rem', borderRadius: '10px', background: '#F1F5F9', color: '#475569', border: '1px solid #E2E8F0', fontWeight: '750', fontSize: '0.82rem', cursor: 'pointer' }}
                                    >
                                        Back to Mapping
                                    </button>
                                    <button
                                        onClick={handleExecuteImport}
                                        disabled={importing || parsedCustomers.some(c => !c.name)}
                                        style={{ padding: '0.65rem 2rem', borderRadius: '10px', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.82rem', cursor: parsedCustomers.some(c => !c.name) ? 'not-allowed' : 'pointer', boxShadow: '0 8px 16px rgba(124, 58, 237, 0.2)' }}
                                    >
                                        {importing ? 'Importing Customers...' : `Import ${parsedCustomers.length} Customers`}
                                    </button>
                                </div>
                            </div>
                        )}

                    </div>
                </div>
            )}

            <MonthlyCustomerBillModal
                isOpen={Boolean(monthlyBillParty)}
                onClose={() => setMonthlyBillParty(null)}
                party={monthlyBillParty}
                formatCurrency={formatCurrency}
                businessName={user?.business_name || user?.name || 'Cliks Business'}
            />
        </div>
    );
};

export default BusinessCRM;

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { applyTableFilters } from '../utils/filterUtils';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { suppliersService } from '../services';
import { 
    Users, 
    Plus, 
    Search, 
    Filter, 
    Edit2, 
    Trash2, 
    MoreVertical, 
    AlertTriangle,
    CheckCircle2,
    Clock,
    X,
    TrendingUp,
    Download,
    Layers,
    User,
    Calendar,
    PercentCircle,
    Info,
    ChevronRight,
    MapPin,
    IndianRupee,
    Briefcase,
    Phone,
    Mail,
    Globe,
    FileText,
    Share2,
    Smartphone,
    MessageCircle,
    Send,
    ExternalLink,
    ShieldCheck,
    CreditCard,
    QrCode,
    File,
    Paperclip,
    Upload,
    Check,
    Bell,
    Building2,
    Warehouse,
    Landmark,
    IdCard,
    Store,
    Receipt,
    Link,
    Lock,
    Zap,
    Loader2
} from 'lucide-react';
import '../App.css';
import { complianceService } from '../services/complianceService';
import { customConfirm } from '../utils/customConfirm';
import FilterableTableHead from '../components/FilterableTableHead';
import { validatePhone, validateEmail, validateGstin, validatePan } from '../utils/validationRules';
import { useCurrency } from '../context';
import { downloadRecordsAsCsv, escapeCsvCell } from '../utils/csvHelper';

const INDIAN_STATES = [
    'Maharashtra',
    'Delhi',
    'Karnataka',
    'Tamil Nadu',
    'Gujarat',
    'Uttar Pradesh',
    'West Bengal',
    'Telangana',
    'Rajasthan',
    'Kerala',
    'Andhra Pradesh',
    'Punjab',
    'Haryana',
    'Madhya Pradesh',
    'Bihar',
    'Odisha',
    'Assam',
    'Jharkhand',
    'Chhattisgarh',
    'Uttarakhand',
    'Goa',
    'Himachal Pradesh',
    'Jammu & Kashmir'
];

const BusinessSuppliers = () => {
    const { currency, formatCurrency } = useCurrency();
    const queryClient = useQueryClient();
    const [searchTerm, setSearchTerm] = useState('');
    const [colFilters, setColFilters] = React.useState({});
    const [activeTab, setActiveTab] = useState('list'); // 'list', 'ledger', 'reports'
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [editingSupplier, setEditingSupplier] = useState(null);
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [filterType, setFilterType] = useState('All');

    // Advanced Sorting & Status Filtering
    const [sortBy, setSortBy] = useState('newest');
    const [supplierStatusFilter, setSupplierStatusFilter] = useState('All');
    const [balanceFilter, setBalanceFilter] = useState('All');

    // Running Ledger Statements Sidebar Filtering
    const [ledgerSearchTerm, setLedgerSearchTerm] = useState('');
    const [ledgerBalanceFilter, setLedgerBalanceFilter] = useState('All');

    // Instant Pay Now Gateway Modal states
    const [isPayNowModalOpen, setIsPayNowModalOpen] = useState(false);
    const [payNowSupplier, setPayNowSupplier] = useState(null);

    // Automated Payment Reminders Scheduling Modal states
    const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
    const [reminderSupplier, setReminderSupplier] = useState(null);
    const [reminderForm, setReminderForm] = useState({
        channel: 'Both',
        frequency: 'Weekly',
        time: '10:00 AM',
        date: new Date().toISOString().split('T')[0],
        message: ''
    });

    // Vendor Document Vault Modal states
    const [isDocsModalOpen, setIsDocsModalOpen] = useState(false);
    const [docsSupplier, setDocsSupplier] = useState(null);
    const [docForm, setDocForm] = useState({
        category: 'MSME Certificate / Udyam Registration',
        title: '',
        file_name: '',
        file_data: ''
    });

    // Dealer <-> Supplier Chat states
    const [isChatModalOpen, setIsChatModalOpen] = useState(false);
    const [chatSupplier, setChatSupplier] = useState(null);
    const [chatMessages, setChatMessages] = useState([]);
    const [chatInput, setChatInput] = useState('');
    const [isSendingMessage, setIsSendingMessage] = useState(false);



    // Supplier Bulk Import CSV states
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [importStep, setImportStep] = useState('upload'); // 'upload', 'mapping', 'preview'
    const [csvHeaders, setCsvHeaders] = useState([]);
    const [csvRows, setCsvRows] = useState([]);
    const [columnMap, setColumnMap] = useState({});
    const [parsedSuppliers, setParsedSuppliers] = useState([]);
    const [fileName, setFileName] = useState('');
    const [isExporting, setIsExporting] = useState(false);

    const importMutation = useMutation({
        mutationFn: (data) => suppliersService.importSuppliers(data),
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            alert(res.message || 'Suppliers imported successfully!');
            setIsImportModalOpen(false);
            setImportStep('upload');
            setCsvHeaders([]);
            setCsvRows([]);
            setColumnMap({});
            setParsedSuppliers([]);
            setFileName('');
        },
        onError: (err) => {
            console.error('Import failed:', err);
            alert(err.response?.data?.message || err.message || 'Failed to import suppliers.');
        }
    });

    const ALL_SUPPLIER_EXPORT_COLUMNS = [
        'id', 'user_id', 'supplier_code', 'name', 'email', 'phone', 'alternate_phone',
        'company', 'contact_person', 'website', 'supplier_type', 'gstin', 'pan_number',
        'tax_type', 'place_of_supply', 'address', 'billing_address', 'shipping_address',
        'city', 'state', 'pincode', 'country', 'opening_balance', 'outstanding_balance',
        'total_purchased', 'credit_limit', 'payment_terms', 'bank_account_number',
        'ifsc_code', 'upi_id', 'documents', 'reminder_schedule', 'status',
        'created_at', 'updated_at'
    ];

    const SYSTEM_FIELDS = [
        { key: 'name', label: 'Supplier Name *', required: true, synonyms: ['name', 'supplier name', 'supplier_name', 'vendor', 'vendor name', 'company', 'company_name'] },
        { key: 'email', label: 'Email', synonyms: ['email', 'email address', 'email_address', 'mail'] },
        { key: 'phone', label: 'Phone', synonyms: ['phone', 'phone number', 'phone_number', 'mobile', 'mobile number', 'contact'] },
        { key: 'company', label: 'Company', synonyms: ['company', 'company name', 'company_name', 'organization', 'firm'] },
        { key: 'gstin', label: 'GSTIN', synonyms: ['gstin', 'gst', 'gst number', 'tax identification number', 'tin'] },
        { key: 'city', label: 'City', synonyms: ['city', 'town', 'location', 'district'] },
        { key: 'outstanding_balance', label: 'Outstanding Balance', type: 'number', synonyms: ['outstanding balance', 'balance', 'outstanding_balance', 'payable', 'amount due'] },
        { key: 'supplier_code', label: 'Supplier Code', synonyms: ['supplier_code', 'supplier code', 'vendor code'] },
        { key: 'contact_person', label: 'Contact Person', synonyms: ['contact_person', 'contact person'] },
        { key: 'alternate_phone', label: 'Alternate Phone', synonyms: ['alternate_phone', 'alternate phone'] },
        { key: 'website', label: 'Website', synonyms: ['website', 'url'] },
        { key: 'supplier_type', label: 'Supplier Type', synonyms: ['supplier_type', 'supplier type'] },
        { key: 'pan_number', label: 'PAN Number', synonyms: ['pan_number', 'pan'] },
        { key: 'tax_type', label: 'Tax Type', synonyms: ['tax_type', 'tax type'] },
        { key: 'place_of_supply', label: 'Place of Supply', synonyms: ['place_of_supply', 'place of supply'] },
        { key: 'address', label: 'Address', synonyms: ['address'] },
        { key: 'billing_address', label: 'Billing Address', synonyms: ['billing_address', 'billing address'] },
        { key: 'shipping_address', label: 'Shipping Address', synonyms: ['shipping_address', 'shipping address'] },
        { key: 'state', label: 'State', synonyms: ['state'] },
        { key: 'pincode', label: 'Pincode', synonyms: ['pincode', 'pin', 'zip'] },
        { key: 'country', label: 'Country', synonyms: ['country'] },
        { key: 'opening_balance', label: 'Opening Balance', type: 'number', synonyms: ['opening_balance', 'opening balance'] },
        { key: 'total_purchased', label: 'Total Purchased', type: 'number', synonyms: ['total_purchased', 'total purchased'] },
        { key: 'credit_limit', label: 'Credit Limit', type: 'number', synonyms: ['credit_limit', 'credit limit'] },
        { key: 'payment_terms', label: 'Payment Terms', synonyms: ['payment_terms', 'payment terms'] },
        { key: 'bank_account_number', label: 'Bank Account Number', synonyms: ['bank_account_number', 'bank account'] },
        { key: 'ifsc_code', label: 'IFSC Code', synonyms: ['ifsc_code', 'ifsc'] },
        { key: 'upi_id', label: 'UPI ID', synonyms: ['upi_id', 'upi'] },
        { key: 'documents', label: 'Documents (JSON)', synonyms: ['documents'] },
        { key: 'reminder_schedule', label: 'Reminder Schedule (JSON)', synonyms: ['reminder_schedule', 'reminder schedule'] },
        { key: 'status', label: 'Status', synonyms: ['status'] }
    ];

    const handleDownloadSuppliers = async () => {
        try {
            setIsExporting(true);
            const exported = await suppliersService.exportSuppliers();
            const rows = Array.isArray(exported) ? exported : (Array.isArray(exported?.data) ? exported.data : []);
            if (rows.length === 0) {
                alert('No suppliers found in your database to download.');
                return;
            }
            downloadRecordsAsCsv(rows, ALL_SUPPLIER_EXPORT_COLUMNS, 'cliks_suppliers_db');
        } catch (err) {
            console.error('Export failed:', err);
            alert(err?.response?.data?.message || err?.message || 'Failed to download suppliers.');
        } finally {
            setIsExporting(false);
        }
    };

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
                alert('The uploaded file must contain a header row and at least one supplier row.');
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

        const suppliers = csvRows.map((row, idx) => {
            const s = {};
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
                        s[f.key] = f.key === 'outstanding_balance' ? 0 : '';
                    } else {
                        const parsed = parseFloat(val);
                        s[f.key] = Number.isNaN(parsed) ? '' : parsed;
                    }
                } else {
                    s[f.key] = val;
                }
            });
            return {
                rowNumber: idx + 2,
                ...s
            };
        });

        setParsedSuppliers(suppliers);
        setImportStep('preview');
    };

    const handleExecuteImport = () => {
        const invalidRows = parsedSuppliers.filter(s => !s.name);
        if (invalidRows.length > 0) {
            alert(`Validation failed: Row(s) ${invalidRows.map(r => r.rowNumber).join(', ')} are missing supplier names.`);
            return;
        }

        const invalidEmailErrors = [];
        parsedSuppliers.forEach(s => {
            const cleanEmail = (s.email || '').trim();
            if (cleanEmail.length > 0 && !/^[^\s@]+@bnxmail\.com$/i.test(cleanEmail)) {
                invalidEmailErrors.push(`Row ${s.rowNumber}: Supplier email must use a valid @bnxmail.com address.`);
            }
        });

        if (invalidEmailErrors.length > 0) {
            alert(invalidEmailErrors.join('\n'));
            return;
        }

        importMutation.mutate({ suppliers: parsedSuppliers });
    };

    const generateSampleTemplate = () => {
        const headers = SYSTEM_FIELDS.map(f => f.key);
        const s1 = { name: 'Acme Industries Ltd', email: 'info@bnxmail.com', phone: '+919876543210', company: 'Acme Corp', gstin: '27AAAAA1111A1Z1', city: 'Mumbai', outstanding_balance: 55000, payment_terms: 'Net 30', country: 'India' };
        const s2 = { name: 'Globex Logistics', email: 'contact@bnxmail.com', phone: '+919988776655', company: 'Globex LLC', gstin: '27BBBBB2222B2Z2', city: 'Pune', outstanding_balance: 0, payment_terms: 'Net 15', country: 'India' };
        const csvContent = [
            headers.join(','),
            headers.map(h => escapeCsvCell(s1[h] ?? '')).join(','),
            headers.map(h => escapeCsvCell(s2[h] ?? '')).join(',')
        ].join('\n');
        
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', 'cliks_suppliers_template.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };
    
    // Automatically open creation wizard via query setup
    const [searchParams, setSearchParams] = useSearchParams();
    React.useEffect(() => {
        if (searchParams.get('create') === 'true') {
            setIsModalOpen(true);
            setSearchParams({}, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    // Supplier Payment Form states
    const [paymentForm, setPaymentForm] = useState(() => ({
        amount: 0,
        mode: 'UPI',
        reference: `TXN-${Date.now().toString().slice(-4)}`,
        date: new Date().toISOString().split('T')[0]
    }));

    // Live supplier Master Base React Query integration
    const { data: suppliers = [] } = useQuery({
        queryKey: ['suppliers'],
        queryFn: () => suppliersService.getSuppliers()
    });

    const activeSupplierId = selectedSupplier?.id || selectedSupplier?.supplier_id;
    const { 
        data: supplierLedgerData = [],
        isLoading: isLedgerLoading,
        isError: isLedgerError,
        error: ledgerError
    } = useQuery({
        queryKey: ['supplierLedger', activeSupplierId],
        queryFn: () => suppliersService.getLedger(activeSupplierId),
        enabled: Boolean(activeSupplierId)
    });

    const handleExportStatementPDF = (supplier, ledgerData) => {
        if (!supplier) return;
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            alert('Please allow popups to export the statement PDF.');
            return;
        }

        const supName = (supplier.name || supplier.supplier_name || 'Supplier').trim();
        const formattedDate = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        const pdfDocTitle = `Statement of Account - ${supName} (${formattedDate})`;

        const gstin = supplier.gstin || 'N/A';
        const phone = supplier.phone || supplier.phone_number || 'N/A';
        const email = supplier.email || 'N/A';
        const address = supplier.billing_address || supplier.address || 'N/A';
        const symbol = (currency && currency.symbol) ? currency.symbol : '₹';

        let calcRunningBal = 0;
        let totalDebit = 0;
        let totalCredit = 0;

        const rowsHtml = (ledgerData || []).map((row) => {
            const deb = parseFloat(row.debit ?? row.debit_amount ?? row.dr ?? 0);
            const cred = parseFloat(row.credit ?? row.credit_amount ?? row.cr ?? 0);
            totalDebit += deb;
            totalCredit += cred;

            let bal = 0;
            if (row.running_balance !== undefined && row.running_balance !== null) {
                bal = parseFloat(row.running_balance);
            } else if (row.balance !== undefined && row.balance !== null) {
                bal = parseFloat(row.balance);
            } else {
                calcRunningBal += (deb - cred);
                bal = calcRunningBal;
            }

            const rDate = row.date || row.created_at || row.txn_date || '';
            const rDesc = row.description || row.reference_id || row.reference_no || row.ref_no || 'Transaction';

            return `
                <tr style="border-bottom: 1px solid #E2E8F0;">
                    <td style="padding: 10px; font-size: 13px;">${rDate}</td>
                    <td style="padding: 10px; font-size: 13px; font-weight: 600;">${rDesc}</td>
                    <td style="padding: 10px; font-size: 13px; color: #DC2626;">${deb > 0 ? symbol + deb.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}</td>
                    <td style="padding: 10px; font-size: 13px; color: #16A34A;">${cred > 0 ? symbol + cred.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '-'}</td>
                    <td style="padding: 10px; font-size: 13px; font-weight: 700; text-align: right;">${symbol}${bal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                </tr>
            `;
        }).join('');

        const finalBalance = (ledgerData && ledgerData.length > 0)
            ? (parseFloat(ledgerData[ledgerData.length - 1].running_balance ?? ledgerData[ledgerData.length - 1].balance ?? calcRunningBal))
            : parseFloat(supplier.outstanding_balance || supplier.current_balance || 0);

        const htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>${pdfDocTitle}</title>
                <style>
                    @page {
                        size: auto;
                        margin: 10mm 12mm;
                    }
                    @media print {
                        body {
                            margin: 0;
                            -webkit-print-color-adjust: exact;
                            print-color-adjust: exact;
                        }
                    }
                    *, *::before, *::after { box-sizing: border-box; }
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 20px; color: #0F172A; }
                    .header { border-bottom: 2px solid #064E3B; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; }
                    .title { font-size: 22px; font-weight: bold; color: #064E3B; margin: 0 0 4px 0; }
                    .subtitle { font-size: 13px; color: #64748B; margin: 0; }
                    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; background: #F8FAFC; padding: 14px; border-radius: 8px; margin-bottom: 20px; font-size: 12.5px; border: 1px solid #E2E8F0; word-break: break-word; }
                    table { width: 100%; border-collapse: collapse; margin-top: 10px; table-layout: auto; word-break: break-word; }
                    th { background: #064E3B; color: white; padding: 10px 8px; text-align: left; font-size: 12.5px; font-weight: 600; }
                    td { padding: 9px 8px; font-size: 12.5px; border-bottom: 1px solid #E2E8F0; }
                    tfoot td { font-weight: bold; background: #F1F5F9; border-top: 2px solid #064E3B; }
                    .footer { margin-top: 30px; font-size: 11px; color: #94A3B8; text-align: center; border-top: 1px solid #E2E8F0; padding-top: 12px; }
                </style>
            </head>
            <body>
                <div class="header">
                    <div>
                        <div class="title">Statement of Account</div>
                        <div class="subtitle">Running Supplier Ledger Statement</div>
                    </div>
                    <div style="text-align: right; font-size: 12px; color: #64748B;">
                        <strong>Generated Date:</strong> ${todayStr}
                    </div>
                </div>
                <div class="info-grid">
                    <div>
                        <strong>Supplier Name:</strong> ${supName}<br/>
                        <strong>GSTIN:</strong> ${gstin}<br/>
                        <strong>Address:</strong> ${address}
                    </div>
                    <div>
                        <strong>Contact Phone:</strong> ${phone}<br/>
                        <strong>Email:</strong> ${email}<br/>
                        <strong>Generated Date:</strong> ${todayStr}
                    </div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Description / Ref No.</th>
                            <th>Debit (${symbol})</th>
                            <th>Credit (${symbol})</th>
                            <th style="text-align: right;">Running Balance (${symbol})</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml || '<tr><td colspan="5" style="text-align:center; padding: 20px; color:#94A3B8;">No ledger transactions found</td></tr>'}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colspan="2">Totals / Final Running Balance</td>
                            <td style="color: #DC2626;">${symbol}${totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                            <td style="color: #16A34A;">${symbol}${totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                            <td style="text-align: right;">${symbol}${finalBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                        </tr>
                    </tfoot>
                </table>
                <div class="footer">
                    This statement was digitally generated by CLIKS Business on ${todayStr}.
                </div>
                <script>
                    document.title = "${pdfFileName}";
                    window.onload = function() {
                        window.print();
                        setTimeout(function() { window.close(); }, 1000);
                    };
                </script>
            </body>
            </html>
        `;

        printWindow.document.write(htmlContent);
        printWindow.document.close();
    };

    const createMutation = useMutation({
        mutationFn: (data) => suppliersService.createSupplier(data),
        onSuccess: (res, variables) => {
            const newSupplier = res?.data?.data || res?.data || res || {};
            const contactApiBase = import.meta.env.VITE_CONTACT_API_BASE_URL;
            if (contactApiBase) {
                fetch(`${contactApiBase}/add`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('bnx_auth_token')}`
                    },
                    body: JSON.stringify({
                        externalId: newSupplier.id || newSupplier.supplier_id ? String(newSupplier.id || newSupplier.supplier_id) : undefined,
                        name: variables.name,
                        phonenumber: variables.phone,
                        email: variables.email,
                        role: 'Supplier'
                    })
                }).catch(err => console.error('Failed to sync supplier to Bit-Tool:', err));
            }
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            if (newSupplier.whatsapp_invite?.whatsapp_url) {
                const sendNow = window.confirm(
                    `Supplier registered successfully!\n\nThis supplier is not yet using the Cliks Business App.\n\nWould you like to send them a WhatsApp invitation now with the link to install the app?`
                );
                if (sendNow) {
                    window.open(newSupplier.whatsapp_invite.whatsapp_url, '_blank');
                }
            } else {
                alert('Supplier registered and master profile initialized!');
            }
            setIsModalOpen(false);
        },
        onError: (err) => {
            const errMsg = err.response?.data?.message || err.message || 'Failed to create supplier connection';
            alert(errMsg);
        }
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => suppliersService.updateSupplier(id, data),
        onSuccess: (res, variables) => {
            const contactApiBase = import.meta.env.VITE_CONTACT_API_BASE_URL;
            if (contactApiBase) {
                fetch(`${contactApiBase}/external/${variables.id}`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('bnx_auth_token')}`
                    },
                    body: JSON.stringify({
                        name: variables.data.name,
                        phonenumber: variables.data.phone,
                        email: variables.data.email,
                        role: 'Supplier'
                    })
                }).catch(err => console.error('Failed to update supplier in Bit-Tool:', err));
            }
            queryClient.setQueryData(['suppliers'], (old = []) => {
                if (!Array.isArray(old)) return old;
                return old.map(sup => (String(sup.id || sup.supplier_id) === String(variables.id))
                    ? { ...sup, ...variables.data, ...(res?.data || res || {}) }
                    : sup
                );
            });
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            alert('Supplier profile details successfully updated!');
            setIsModalOpen(false);
            setEditingSupplier(null);
        }
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => suppliersService.deleteSupplier(id),
        onSuccess: (_, deletedId) => {
            queryClient.setQueryData(['suppliers'], (old = []) => 
                Array.isArray(old) ? old.filter(sup => (sup.id || sup.supplier_id) !== deletedId) : []
            );
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            alert('Supplier deleted successfully.');
        }
    });

    const paymentMutation = useMutation({
        mutationFn: ({ id, data }) => suppliersService.createPayment(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
            alert('Outward Payment logged! Vendor ledger and running payables adjusted.');
            setIsPaymentModalOpen(false);
            setSelectedSupplier(null);
        }
    });

    const [formData, setFormData] = useState(() => ({
        supplier_code: `SUP-${Date.now().toString().slice(-4)}`,
        supplier_type: 'local',
        supplier_status: 'active',
        supplier_name: '',
        company_name: '',
        contact_person: '',
        phone_number: '',
        alternate_phone: '',
        email: '',
        website: '',
        gstin: '',
        pan_number: '',
        tax_type: 'registered',
        place_of_supply: 'Maharashtra',
        billing_address: '',
        shipping_address: '',
        city: '',
        state: 'Maharashtra',
        pincode: '',
        country: 'India',
        opening_balance: 0,
        credit_limit: 200000,
        payment_terms: 'Net 30',
        bank_account_number: '',
        ifsc_code: '',
        upi_id: ''
    }));

    // GSTIN Compliance Verification States with Rate-Limiting & Debouncing
    const [isVerifyingGstin, setIsVerifyingGstin] = useState(false);
    const [gstinVerifiedData, setGstinVerifiedData] = useState(null);
    const [gstinVerifyError, setGstinVerifyError] = useState('');
    const debounceTimeoutRef = useRef(null);
    const gstinCacheRef = useRef(new Map());

    useEffect(() => {
        return () => {
            if (debounceTimeoutRef.current) {
                clearTimeout(debounceTimeoutRef.current);
            }
        };
    }, []);

    const handleGstinChange = (rawVal) => {
        const cleanVal = rawVal.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 15);
        setFormData(prev => ({ ...prev, gstin: cleanVal }));
        setGstinVerifyError('');
        if (formErrors.gstin) setFormErrors(prev => ({ ...prev, gstin: null }));

        if (debounceTimeoutRef.current) {
            clearTimeout(debounceTimeoutRef.current);
        }

        if (cleanVal.length === 15) {
            // Check frontend session cache first to eliminate duplicate API calls
            if (gstinCacheRef.current.has(cleanVal)) {
                const cachedData = gstinCacheRef.current.get(cleanVal);
                setGstinVerifiedData(cachedData);
                setFormData(prev => ({
                    ...prev,
                    gstin: cleanVal,
                    company_name: prev.company_name || cachedData.tradeName || cachedData.legalName || '',
                    supplier_name: prev.supplier_name || cachedData.legalName || cachedData.tradeName || '',
                    pan_number: cleanVal.slice(2, 12),
                    tax_type: cachedData.registrationType?.toLowerCase().includes('comp') ? 'unregistered' : 'registered',
                    place_of_supply: cachedData.state || prev.place_of_supply,
                    billing_address: prev.billing_address || cachedData.address || '',
                    shipping_address: prev.shipping_address || cachedData.address || '',
                    city: prev.city || cachedData.city || '',
                    state: prev.state || cachedData.state || '',
                    pincode: prev.pincode || cachedData.pincode || ''
                }));
                setIsVerifyingGstin(false);
                return;
            }

            setIsVerifyingGstin(true);
            debounceTimeoutRef.current = setTimeout(async () => {
                try {
                    const data = await complianceService.verifyGstin(cleanVal);
                    gstinCacheRef.current.set(cleanVal, data);
                    setGstinVerifiedData(data);
                    setFormData(prev => ({
                        ...prev,
                        gstin: cleanVal,
                        company_name: prev.company_name || data.tradeName || data.legalName || '',
                        supplier_name: prev.supplier_name || data.legalName || data.tradeName || '',
                        pan_number: cleanVal.slice(2, 12),
                        tax_type: data.registrationType?.toLowerCase().includes('comp') ? 'unregistered' : 'registered',
                        place_of_supply: data.state || prev.place_of_supply,
                        billing_address: prev.billing_address || data.address || '',
                        shipping_address: prev.shipping_address || data.address || '',
                        city: prev.city || data.city || '',
                        state: prev.state || data.state || '',
                        pincode: prev.pincode || data.pincode || ''
                    }));
                } catch (err) {
                    console.error('Vendor GSTIN verification error:', err);
                    const errMsg = err.response?.status === 429
                        ? 'Rate limit reached (15 lookups/min). Please wait a moment before trying again.'
                        : (err.response?.data?.message || err.message || 'GSTIN verification failed');
                    setGstinVerifyError(errMsg);
                    setGstinVerifiedData(null);
                } finally {
                    setIsVerifyingGstin(false);
                }
            }, 400);
        } else {
            setGstinVerifiedData(null);
            setIsVerifyingGstin(false);
        }
    };

    const handleOpenCreateModal = () => {
        setEditingSupplier(null);
        setIsVerifyingGstin(false);
        setGstinVerifiedData(null);
        setGstinVerifyError('');
        setFormData({
            supplier_code: `SUP-${Date.now().toString().slice(-4)}`,
            supplier_type: 'local',
            supplier_status: 'active',
            supplier_name: '',
            company_name: '',
            contact_person: '',
            phone_number: '',
            alternate_phone: '',
            email: '',
            website: '',
            gstin: '',
            pan_number: '',
            tax_type: 'registered',
            place_of_supply: 'Maharashtra',
            billing_address: '',
            shipping_address: '',
            city: '',
            state: 'Maharashtra',
            pincode: '',
            country: 'India',
            opening_balance: 0,
            credit_limit: 200000,
            payment_terms: 'Net 30',
            bank_account_number: '',
            ifsc_code: '',
            upi_id: ''
        });
        setIsModalOpen(true);
    };

    const handleOpenEditSupplier = (supplier, e) => {
        if (e && e.stopPropagation) e.stopPropagation();
        if (!supplier) return;

        const supName = supplier.name || supplier.supplier_name || '';
        const supPhone = supplier.phone || supplier.phone_number || supplier.contact_number || '';
        const supEmail = supplier.email || supplier.supplier_email || '';
        const supGstin = supplier.gstin || supplier.gst_number || '';
        const supPan = supplier.pan_number || supplier.pan || '';
        const supAddress = supplier.address || supplier.billing_address || supplier.shipping_address || '';

        setEditingSupplier({
            ...supplier,
            name: supName,
            supplier_name: supName,
            phone: supPhone,
            phone_number: supPhone,
            email: supEmail,
            gstin: supGstin,
            pan: supPan,
            pan_number: supPan,
            address: supAddress,
            billing_address: supAddress
        });
        setIsVerifyingGstin(false);
        setGstinVerifiedData(null);
        setGstinVerifyError('');
        setFormData({
            supplier_code: supplier.supplier_code || (supplier.id ? `SUP-${supplier.id}` : 'SUP-TEMP'),
            supplier_type: supplier.supplier_type || 'local',
            supplier_status: supplier.supplier_status || supplier.status || 'active',
            supplier_name: supName,
            company_name: supplier.company_name || supplier.company || '',
            contact_person: supplier.contact_person || '',
            phone_number: supPhone,
            alternate_phone: supplier.alternate_phone || '',
            email: supEmail,
            website: supplier.website || '',
            gstin: supGstin,
            pan_number: supPan,
            tax_type: supplier.tax_type || 'registered',
            place_of_supply: supplier.place_of_supply || supplier.state || 'Maharashtra',
            billing_address: supplier.billing_address || supAddress,
            shipping_address: supplier.shipping_address || supAddress,
            city: supplier.city || '',
            state: supplier.state || supplier.place_of_supply || 'Maharashtra',
            pincode: supplier.pincode || '',
            country: supplier.country || 'India',
            opening_balance: supplier.opening_balance !== undefined ? supplier.opening_balance : (supplier.outstanding_balance || 0),
            credit_limit: supplier.credit_limit !== undefined ? supplier.credit_limit : 200000,
            payment_terms: supplier.payment_terms || 'Net 30',
            bank_account_number: supplier.bank_account_number || '',
            ifsc_code: supplier.ifsc_code || '',
            upi_id: supplier.upi_id || ''
        });
        setIsModalOpen(true);
    };
    const handleOpenEditModal = handleOpenEditSupplier;

    const handleOpenChat = async (supplier) => {
        setSelectedSupplier(supplier);
        setChatSupplier(supplier);
        setIsChatModalOpen(true);
        try {
            const msgs = await suppliersService.getChats(supplier.id || supplier.supplier_id);
            setChatMessages(Array.isArray(msgs) ? msgs : []);
        } catch(e) {
            setChatMessages([]);
        }
    };

    const handleSendChatMessage = async (e) => {
        e.preventDefault();
        if (!chatInput.trim() || !chatSupplier) return;
        setIsSendingMessage(true);
        try {
            const sent = await suppliersService.sendChatMessage(chatSupplier.id || chatSupplier.supplier_id, {
                message: chatInput,
                sender_type: 'dealer'
            });
            setChatMessages(prev => [...prev, sent]);
            setChatInput('');
        } catch(err) {
            alert(err.message || 'Failed to send message');
        } finally {
            setIsSendingMessage(false);
        }
    };



    const [formErrors, setFormErrors] = useState({});
    const [touchedFields, setTouchedFields] = useState({});

    const handleDelete = async (id) => {
        if (await customConfirm('Are you sure you want to completely remove this vendor/supplier profile? All ledger records will be deleted.')) {
            deleteMutation.mutate(id);
        }
    };

    const handleSubmitSupplier = (e) => {
        e.preventDefault();
        const errors = {};

        if (!formData.supplier_name?.trim()) {
            errors.supplier_name = 'Business name is required';
        }

        const phoneErr = validatePhone(formData.phone_number, true);
        if (phoneErr) errors.phone_number = phoneErr;

        const cleanEmail = (formData.email || '').trim().toLowerCase();
        if (!cleanEmail) {
            errors.email = 'Email address is required';
        } else if (!editingSupplier && (!cleanEmail.endsWith('@bnxmail.com') || !/^[^\s@]+@bnxmail\.com$/.test(cleanEmail))) {
            errors.email = 'Use a bnxmail.com email address to continue.';
        } else {
            const emailErr = validateEmail(cleanEmail, true);
            if (emailErr) errors.email = emailErr;
        }

        // Prevent duplicate email registration across suppliers
        if (!editingSupplier && cleanEmail) {
            const dupSup = (suppliers || []).find(s => (s.email || '').trim().toLowerCase() === cleanEmail);
            if (dupSup) {
                errors.email = `A supplier with email '${cleanEmail}' is already registered (${dupSup.name || dupSup.supplier_name}). To reuse this email, please delete the existing supplier first.`;
            }
        }

        const gstinErr = validateGstin(formData.gstin, false);
        if (gstinErr) errors.gstin = gstinErr;

        const panErr = validatePan(formData.pan_number, false);
        if (panErr) errors.pan_number = panErr;

        if (Object.keys(errors).length > 0) {
            setFormErrors(errors);
            setTouchedFields({ supplier_name: true, email: true, phone_number: true });
            const firstMsg = Object.values(errors)[0];
            alert(firstMsg);
            return;
        }
        setFormErrors({});
        setTouchedFields({});

        const payload = {
            name: formData.supplier_name,
            supplier_name: formData.supplier_name,
            email: formData.email,
            phone: formData.phone_number,
            company: formData.company_name,
            contact_person: formData.contact_person,
            supplier_type: formData.supplier_type,
            alternate_phone: formData.alternate_phone,
            website: formData.website,
            gstin: formData.gstin,
            pan_number: formData.pan_number,
            tax_type: formData.tax_type,
            place_of_supply: formData.place_of_supply,
            address: formData.billing_address || formData.shipping_address,
            billing_address: formData.billing_address,
            shipping_address: formData.shipping_address,
            status: formData.supplier_status,
            city: formData.city,
            state: formData.state,
            pincode: formData.pincode,
            country: formData.country,
            credit_limit: formData.credit_limit,
            payment_terms: formData.payment_terms,
            opening_balance: formData.opening_balance,
            outstanding_balance: formData.opening_balance,
            total_purchased: editingSupplier ? (editingSupplier.total_purchased || 0) : 0,
            bank_account_number: formData.bank_account_number,
            ifsc_code: formData.ifsc_code,
            upi_id: formData.upi_id,
            supplier_code: formData.supplier_code
        };

        if (editingSupplier) {
            updateMutation.mutate({ id: editingSupplier.id || editingSupplier.supplier_id, data: payload });
        } else {
            createMutation.mutate(payload);
        }
    };

    const handleOpenPaymentModal = useCallback((supplier) => {
        setSelectedSupplier(supplier);
        const bal = supplier.outstanding_balance || supplier.current_balance || 0;
        setPaymentForm({
            amount: Math.max(0, bal),
            mode: 'UPI',
            reference: `TXN-PAY-${Date.now().toString().slice(-4)}`,
            date: new Date().toISOString().split('T')[0]
        });
        setIsPaymentModalOpen(true);
    }, []);

    const handleRecordPayment = (e) => {
        e.preventDefault();
        const payAmt = parseFloat(paymentForm.amount) || 0;
        if (payAmt <= 0) {
            alert('Please enter a valid outward payment amount.');
            return;
        }

        paymentMutation.mutate({
            id: selectedSupplier.id || selectedSupplier.supplier_id,
            data: {
                amount: payAmt,
                payment_method: paymentForm.mode,
                reference_number: paymentForm.reference
            }
        });
    };

    const handleShareLedgerWhatsApp = (supplier) => {
        const bal = supplier.outstanding_balance || supplier.current_balance || 0;
        const text = `Dear ${supplier.name || supplier.supplier_name}, here is your current statement summary with us: Outstanding Payable: INR ${bal.toLocaleString()}. Thank you!`;
        const phoneNo = supplier.phone || supplier.phone_number || '';
        window.open(`https://api.whatsapp.com/send?phone=${phoneNo.replace(/\D/g, '')}&text=${encodeURIComponent(text)}`, '_blank');
    };

    const handleTriggerAutoBalance = async (supplier) => {
        try {
            const res = await suppliersService.triggerAutoBalanceAlert(supplier.id || supplier.supplier_id);
            alert(`⚡ Automated Balance Alert Triggered!\n\nSystem has automatically processed the balance notice for ${supplier.name || supplier.supplier_name} (Payable: ${formatCurrency(supplier.outstanding_balance || 0)}).\n\nNo manual intervention needed!`);
        } catch(e) {
            alert(e?.response?.data?.message || 'Failed to trigger automated balance alert');
        }
    };

    const handleRunAllAutoTriggers = async () => {
        try {
            const res = await suppliersService.autoDispatchAllReminders();
            alert(`⚡ Batch Automated Reminders Triggered!\n\nAutomated balance notices processed for ${res.total_triggered || 0} suppliers with outstanding payables.\n\nAll notifications dispatched without human intervention!`);
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
        } catch(e) {
            alert(e?.response?.data?.message || 'Failed to run batch auto-triggers');
        }
    };

    const handleSendEmailReminder = async (supplier) => {
        if (!supplier) return;
        const email = supplier.email;
        const supName = supplier.name || supplier.supplier_name || 'Vendor';
        const bal = parseFloat(supplier.outstanding_balance || supplier.current_balance || 0);
        const code = supplier.supplier_code || `SUP-${supplier.id}`;

        if (!email) {
            alert(`Supplier "${supName}" does not have an email registered. Please edit the profile and add an email to send scheduled reminder emails.`);
            return;
        }

        try {
            setIsAutoTriggering(true);
            await suppliersService.sendEmailReminder(supplier.id || supplier.supplier_id, {
                email,
                balance: bal,
                supplier_code: code,
                name: supName
            });
            alert(`Scheduled payment reminder email successfully dispatched to ${supName} (${email})!\n\nOutstanding Balance: ${formatCurrency(bal)}.`);
            queryClient.invalidateQueries({ queryKey: ['suppliers'] });
        } catch (err) {
            console.warn('Backend email reminder fallback to mailto:', err);
            const subject = encodeURIComponent(`Payment Statement Notice: ${formatCurrency(bal)} Outstanding Balance Due - ${supName}`);
            const body = encodeURIComponent(
                `Dear ${supName},\n\n` +
                `This is a scheduled payment reminder regarding your account (${code}) with us.\n\n` +
                `• Current Outstanding Balance: ${formatCurrency(bal)}\n` +
                `• Account Code: ${code}\n` +
                `• GSTIN: ${supplier.gstin || 'N/A'}\n\n` +
                `Please review your ledger statement and arrange payment settlement.\n\n` +
                `Thank you,\n` +
                `Accounts & Finance Department`
            );
            window.open(`mailto:${email}?subject=${subject}&body=${body}`, '_blank');
            alert(`Scheduled payment reminder email prepared and opened for ${supName} (${email})!`);
        } finally {
            setIsAutoTriggering(false);
        }
    };

    const handleOpenPayNowModal = (supplier) => {
        setPayNowSupplier(supplier);
        const bal = supplier.outstanding_balance || supplier.current_balance || 0;
        setPaymentForm({
            amount: Math.max(0, bal),
            mode: 'UPI',
            reference: `UPI-INST-${Date.now().toString().slice(-6)}`,
            date: new Date().toISOString().split('T')[0]
        });
        setIsPayNowModalOpen(true);
    };

    const handleOpenReminderModal = (supplier) => {
        setReminderSupplier(supplier);
        let sched = null;
        try {
            sched = typeof supplier.reminder_schedule === 'string' ? JSON.parse(supplier.reminder_schedule) : supplier.reminder_schedule;
        } catch(e) {}

        const bal = supplier.outstanding_balance || supplier.current_balance || 0;
        setReminderForm({
            channel: sched?.channel || 'Both',
            frequency: sched?.frequency || 'Weekly',
            time: sched?.time || '10:00 AM',
            date: sched?.date || new Date().toISOString().split('T')[0],
            message: sched?.message || `Payment Reminder: Dear ${supplier.name || supplier.supplier_name}, your balance of ${formatCurrency(bal)} is due. Please settle at your earliest convenience.`
        });
        setIsReminderModalOpen(true);
    };

    const handleSaveReminderSchedule = (e) => {
        e.preventDefault();
        if (!reminderSupplier) return;
        updateMutation.mutate({
            id: reminderSupplier.id || reminderSupplier.supplier_id,
            data: {
                ...reminderSupplier,
                reminder_schedule: JSON.stringify(reminderForm)
            }
        });
        setIsReminderModalOpen(false);
        alert(`Automated payment reminder schedule saved for ${reminderSupplier.name || reminderSupplier.supplier_name}!`);
    };

    const handleOpenDocsModal = (supplier) => {
        setDocsSupplier(supplier);
        setDocForm({
            category: 'MSME Certificate / Udyam Registration',
            title: '',
            file_name: '',
            file_data: ''
        });
        setIsDocsModalOpen(true);
    };

    const handleUploadDocument = (e) => {
        e.preventDefault();
        if (!docsSupplier || !docForm.file_data) {
            alert('Please select a file to upload.');
            return;
        }
        let existingDocs = [];
        try {
            existingDocs = typeof docsSupplier.documents === 'string' ? JSON.parse(docsSupplier.documents) : (docsSupplier.documents || []);
            if (!Array.isArray(existingDocs)) existingDocs = [];
        } catch(e) { existingDocs = []; }

        const newDoc = {
            id: `doc_${Date.now()}`,
            category: docForm.category,
            title: docForm.title || docForm.file_name || 'Vendor Certificate',
            file_name: docForm.file_name,
            file_data: docForm.file_data,
            uploaded_at: new Date().toLocaleDateString()
        };

        const updatedDocs = [newDoc, ...existingDocs];
        updateMutation.mutate({
            id: docsSupplier.id || docsSupplier.supplier_id,
            data: {
                ...docsSupplier,
                documents: JSON.stringify(updatedDocs)
            }
        });

        setDocsSupplier(prev => ({ ...prev, documents: JSON.stringify(updatedDocs) }));
        setDocForm({ category: 'MSME Certificate / Udyam Registration', title: '', file_name: '', file_data: '' });
        alert('Vendor document uploaded & attached successfully!');
    };

    const handleDeleteDocument = (docId) => {
        if (!docsSupplier) return;
        let existingDocs = [];
        try {
            existingDocs = typeof docsSupplier.documents === 'string' ? JSON.parse(docsSupplier.documents) : (docsSupplier.documents || []);
            if (!Array.isArray(existingDocs)) existingDocs = [];
        } catch(e) { existingDocs = []; }

        const updatedDocs = existingDocs.filter(d => d.id !== docId);
        updateMutation.mutate({
            id: docsSupplier.id || docsSupplier.supplier_id,
            data: {
                ...docsSupplier,
                documents: JSON.stringify(updatedDocs)
            }
        });
        setDocsSupplier(prev => ({ ...prev, documents: JSON.stringify(updatedDocs) }));
    };

    // Deduplicated suppliers list: ensures unique suppliers by normalized name so duplicate database records are shown only once
    const uniqueSuppliers = React.useMemo(() => {
        const map = new Map();
        (suppliers || []).forEach(s => {
            const normName = (s.name || s.supplier_name || '').trim().toLowerCase();
            if (!normName) return;
            if (!map.has(normName)) {
                map.set(normName, { ...s });
            } else {
                const existing = map.get(normName);
                const curBal = parseFloat(s.outstanding_balance || s.current_balance || 0);
                const exBal = parseFloat(existing.outstanding_balance || existing.current_balance || 0);
                if (curBal > exBal) {
                    existing.outstanding_balance = curBal;
                }
                if (!existing.reminder_schedule && s.reminder_schedule) {
                    existing.reminder_schedule = s.reminder_schedule;
                }
                const curPurch = parseFloat(s.total_purchases || s.total_purchased || 0);
                const exPurch = parseFloat(existing.total_purchases || existing.total_purchased || 0);
                existing.total_purchases = Math.max(exPurch, curPurch);
                existing.total_purchased = Math.max(exPurch, curPurch);
            }
        });
        return Array.from(map.values());
    }, [suppliers]);

    const uniqueProcurementShares = React.useMemo(() => {
        const map = new Map();
        (uniqueSuppliers || []).forEach(s => {
            const normName = (s.name || s.supplier_name || '').trim();
            if (!normName) return;
            const key = normName.toLowerCase();
            const purchases = parseFloat(s.total_purchases || s.total_purchased || 0);
            if (!map.has(key)) {
                map.set(key, { ...s, supplier_name: normName, total_purchases: purchases });
            } else {
                const existing = map.get(key);
                existing.total_purchases += purchases;
            }
        });
        return Array.from(map.values()).sort((a, b) => b.total_purchases - a.total_purchases);
    }, [uniqueSuppliers]);

    const uniqueBalanceReminders = React.useMemo(() => {
        const map = new Map();
        (uniqueSuppliers || []).forEach(s => {
            const bal = parseFloat(s.outstanding_balance || s.current_balance || 0);
            if (bal <= 0) return;
            const normName = (s.name || s.supplier_name || '').trim();
            if (!normName) return;
            const key = normName.toLowerCase();
            if (!map.has(key)) {
                map.set(key, { ...s, supplier_name: normName, outstanding_balance: bal });
            } else {
                const existing = map.get(key);
                if (!existing.reminder_schedule && s.reminder_schedule) {
                    existing.reminder_schedule = s.reminder_schedule;
                }
                existing.outstanding_balance = Math.max(existing.outstanding_balance, bal);
            }
        });
        return Array.from(map.values()).sort((a, b) => parseFloat(b.outstanding_balance || 0) - parseFloat(a.outstanding_balance || 0));
    }, [uniqueSuppliers]);

    const filteredSuppliers = React.useMemo(() => {
        let list = uniqueSuppliers.filter(s => {
            const sName = s.name || s.supplier_name || '';
            const sComp = s.company || s.company_name || '';
            const sCode = s.supplier_code || '';
            const sGstin = s.gstin || '';
            const sPhone = s.phone || s.phone_number || '';
            const sEmail = s.email || '';
            const q = searchTerm.toLowerCase();

            const matchesSearch = sName.toLowerCase().includes(q) || 
                                sComp.toLowerCase().includes(q) ||
                                sCode.toLowerCase().includes(q) ||
                                sGstin.toLowerCase().includes(q) ||
                                sPhone.toLowerCase().includes(q) ||
                                sEmail.toLowerCase().includes(q);
            const matchesType = filterType === 'All' || (s.supplier_type || 'local') === filterType.toLowerCase();
            
            const rawSt = (s.status || s.supplier_status || 'active').toLowerCase();
            const filterSt = (supplierStatusFilter || 'All').toLowerCase();
            let matchesStatus = true;
            if (filterSt !== 'all') {
                if (filterSt === 'connected') {
                    matchesStatus = rawSt === 'connected' || rawSt === 'accepted';
                } else if (filterSt === 'pending') {
                    matchesStatus = rawSt === 'pending';
                } else if (filterSt === 'active') {
                    matchesStatus = rawSt === 'active' || rawSt === 'connected' || rawSt === 'accepted';
                } else if (filterSt === 'inactive') {
                    matchesStatus = rawSt === 'inactive' || rawSt === 'unconnected' || rawSt === 'rejected';
                } else {
                    matchesStatus = rawSt === filterSt;
                }
            }

            const bal = parseFloat(s.outstanding_balance || s.current_balance || 0);
            let matchesBalance = true;
            if (balanceFilter === 'due') {
                matchesBalance = bal > 0;
            } else if (balanceFilter === 'settled') {
                matchesBalance = bal === 0;
            } else if (balanceFilter === 'adv') {
                matchesBalance = bal < 0;
            } else if (balanceFilter === 'high') {
                matchesBalance = bal >= 50000;
            }

            return matchesSearch && matchesType && matchesStatus && matchesBalance;
        });

        return list.sort((a, b) => {
            const nameA = (a.name || a.supplier_name || '').toLowerCase();
            const nameB = (b.name || b.supplier_name || '').toLowerCase();
            const balA = parseFloat(a.outstanding_balance || a.current_balance || 0);
            const balB = parseFloat(b.outstanding_balance || b.current_balance || 0);
            const limitA = parseFloat(a.credit_limit || 0);
            const limitB = parseFloat(b.credit_limit || 0);

            if (sortBy === 'name_asc') return nameA.localeCompare(nameB);
            if (sortBy === 'name_desc') return nameB.localeCompare(nameA);
            if (sortBy === 'bal_desc') return balB - balA;
            if (sortBy === 'bal_asc') return balA - balB;
            if (sortBy === 'limit_desc') return limitB - limitA;
            if (sortBy === 'limit_asc') return limitA - limitB;
            return (b.id || 0) - (a.id || 0); // Default 'newest'
        });
    }, [uniqueSuppliers, searchTerm, filterType, supplierStatusFilter, balanceFilter, sortBy]);

    // Dedicated filter for Running Ledger Statements sidebar to distinguish suppliers with same name/credit
    const ledgerFilteredSuppliers = React.useMemo(() => {
        return (uniqueSuppliers || []).filter(s => {
            const sName = (s.name || s.supplier_name || '').toLowerCase();
            const sCode = (s.supplier_code || '').toLowerCase();
            const sGstin = (s.gstin || '').toLowerCase();
            const sEmail = (s.email || '').toLowerCase();
            const sPhone = (s.phone || s.phone_number || '').toLowerCase();
            const q = ledgerSearchTerm.toLowerCase().trim();

            const matchesSearch = !q || sName.includes(q) || sCode.includes(q) || sGstin.includes(q) || sEmail.includes(q) || sPhone.includes(q);

            const bal = parseFloat(s.outstanding_balance || s.current_balance || 0);
            let matchesBal = true;
            if (ledgerBalanceFilter === 'due') {
                matchesBal = bal > 0;
            } else if (ledgerBalanceFilter === 'settled') {
                matchesBal = bal === 0;
            } else if (ledgerBalanceFilter === 'adv') {
                matchesBal = bal < 0;
            }

            return matchesSearch && matchesBal;
        });
    }, [uniqueSuppliers, ledgerSearchTerm, ledgerBalanceFilter]);

    // Report computations based on deduplicated suppliers
    const totalPayablesSum = uniqueSuppliers.reduce((acc, s) => acc + (parseFloat(s.outstanding_balance || s.current_balance || 0) > 0 ? parseFloat(s.outstanding_balance || s.current_balance || 0) : 0), 0);
    const totalAdvancePaymentsSum = uniqueSuppliers.reduce((acc, s) => acc + (parseFloat(s.outstanding_balance || s.current_balance || 0) < 0 ? Math.abs(parseFloat(s.outstanding_balance || s.current_balance || 0)) : 0), 0);
    const totalOutwardPurchasesSum = uniqueSuppliers.reduce((acc, s) => acc + parseFloat(s.total_purchased || s.total_purchases || 0), 0);

    return (
        <div style={{ padding: '1.25rem 2rem', background: '#F8FAFC', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
                        <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)' }}>
                            <Users size={20} />
                        </div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', margin: 0, letterSpacing: '-0.02em' }}>Suppliers Master Suite</h1>
                    </div>
                    <p style={{ color: '#64748B', fontSize: '0.85rem', fontWeight: '500', margin: 0 }}>Manage vendor demographics, credit limits, purchase ledgers, and outward payables aging summaries.</p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <button 
                        onClick={handleDownloadSuppliers}
                        disabled={isExporting}
                        style={{ 
                            display: 'flex', alignItems: 'center', gap: '0.5rem', 
                            padding: '0.65rem 1.25rem', borderRadius: '10px', 
                            background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE', 
                            fontWeight: '800', fontSize: '0.85rem', cursor: isExporting ? 'wait' : 'pointer',
                            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.04)'
                        }}
                        title="Download all suppliers with full database columns as CSV"
                    >
                        <Download size={18} />
                        {isExporting ? 'Downloading...' : 'Download Suppliers (CSV)'}
                    </button>

                    <button 
                        onClick={() => {
                            setIsImportModalOpen(true);
                            setImportStep('upload');
                        }}
                        style={{ 
                            display: 'flex', alignItems: 'center', gap: '0.5rem', 
                            padding: '0.65rem 1.25rem', borderRadius: '10px', 
                            background: 'white', color: '#475569', border: '1px solid #E2E8F0', 
                            fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer',
                            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
                        }}
                    >
                        <Download size={18} style={{ transform: 'rotate(180deg)' }} />
                        Bulk Import (CSV)
                    </button>

                    <button 
                        onClick={handleOpenCreateModal}
                        style={{ 
                            display: 'flex', alignItems: 'center', gap: '0.5rem', 
                            padding: '0.65rem 1.25rem', borderRadius: '10px', 
                            background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', color: 'white', border: 'none', 
                            fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer',
                            boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)'
                        }}
                    >
                        <Plus size={18} />
                        Register New Supplier
                    </button>
                </div>
            </div>

            {/* Premium Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
                {[
                    { label: 'Outstanding Payables', value: formatCurrency(totalPayablesSum), icon: TrendingUp, color: '#EF4444', bg: '#FEE2E2' },
                    { label: 'Advance Supplier Outflows', value: formatCurrency(totalAdvancePaymentsSum), icon: CheckCircle2, color: '#10B981', bg: '#DCF2E4' },
                    { label: 'Total Procured Value', value: formatCurrency(totalOutwardPurchasesSum), icon: Layers, color: '#3B82F6', bg: '#DBEAFE' },
                    { label: 'Registered Suppliers', value: suppliers.length, icon: Users, color: '#8B5CF6', bg: '#EDE9FE' }
                ].map((stat, idx) => (
                    <div key={idx} className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'white', padding: '1rem 1.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)', cursor: 'default' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            <p style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.03em' }}>{stat.label}</p>
                            <h3 style={{ fontSize: '1.35rem', fontWeight: '900', color: '#0F172A', letterSpacing: '-0.02em', margin: 0 }}>{stat.value}</h3>
                        </div>
                        <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color, flexShrink: 0 }}>
                            <stat.icon size={20} />
                        </div>
                    </div>
                ))}
            </div>

            {/* Switcher Tabs */}
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <button 
                    onClick={() => setActiveTab('list')}
                    style={{ 
                        padding: '0.5rem 1rem', borderRadius: '8px', 
                        background: activeTab === 'list' ? 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)' : 'white', 
                        color: activeTab === 'list' ? 'white' : '#64748B',
                        border: '1px solid #E2E8F0', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '0.4rem',
                        boxShadow: activeTab === 'list' ? '0 4px 10px rgba(236, 72, 153, 0.15)' : 'none'
                    }}
                >
                    <Users size={16} /> Suppliers Master Base
                </button>
                <button 
                    onClick={() => setActiveTab('ledger')}
                    style={{ 
                        padding: '0.5rem 1rem', borderRadius: '8px', 
                        background: activeTab === 'ledger' ? 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)' : 'white', 
                        color: activeTab === 'ledger' ? 'white' : '#64748B',
                        border: '1px solid #E2E8F0', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '0.4rem',
                        boxShadow: activeTab === 'ledger' ? '0 4px 10px rgba(59, 130, 246, 0.15)' : 'none'
                    }}
                >
                    <FileText size={16} /> Running Ledger Statements
                </button>
                <button 
                    onClick={() => setActiveTab('reports')}
                    style={{ 
                        padding: '0.5rem 1rem', borderRadius: '8px', 
                        background: activeTab === 'reports' ? 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)' : 'white', 
                        color: activeTab === 'reports' ? 'white' : '#64748B',
                        border: '1px solid #E2E8F0', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '0.4rem',
                        boxShadow: activeTab === 'reports' ? '0 4px 10px rgba(139, 92, 246, 0.15)' : 'none'
                    }}
                >
                    <AlertTriangle size={16} /> Payables Aging & Reminders
                </button>
            </div>
            
            {/* Central Auto-Scrolling Frame */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>

            {/* Tab 1: Suppliers Master List */}
            {activeTab === 'list' && (
                <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                    <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC', flexWrap: 'wrap', gap: '1rem' }}>
                        <div style={{ position: 'relative', width: '340px' }}>
                            <Search size={20} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input 
                                type="text" 
                                placeholder="Search suppliers, company or contact person..." 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{ width: '100%', padding: '0.85rem 1rem 0.85rem 3.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', outline: 'none' }}
                            />
                        </div>

                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                            {/* Sort Option */}
                            <select 
                                value={sortBy} 
                                onChange={(e) => setSortBy(e.target.value)}
                                style={{ padding: '0.65rem 1rem', borderRadius: '14px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '700', color: '#475569', fontSize: '0.82rem' }}
                            >
                                <option value="newest">Sort: Newest First</option>
                                <option value="name_asc">Sort: Supplier Name (A - Z)</option>
                                <option value="name_desc">Sort: Supplier Name (Z - A)</option>
                                <option value="bal_desc">Sort: Highest Payable Balance</option>
                                <option value="bal_asc">Sort: Lowest Payable Balance</option>
                                <option value="limit_desc">Sort: Highest Credit Limit</option>
                                <option value="limit_asc">Sort: Lowest Credit Limit</option>
                            </select>

                            {/* Status Filter */}
                            <select 
                                value={supplierStatusFilter} 
                                onChange={(e) => setSupplierStatusFilter(e.target.value)}
                                style={{ padding: '0.65rem 1rem', borderRadius: '14px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '700', color: '#475569', fontSize: '0.82rem' }}
                            >
                                <option value="All">Status: All</option>
                                <option value="Connected">Status: Connected</option>
                                <option value="Pending">Status: Pending</option>
                                <option value="active">Status: Active</option>
                                <option value="inactive">Status: Inactive</option>
                            </select>

                            {/* Type Filter */}
                            <select 
                                value={filterType} 
                                onChange={(e) => setFilterType(e.target.value)}
                                style={{ padding: '0.65rem 1rem', borderRadius: '14px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '700', color: '#475569', fontSize: '0.82rem' }}
                            >
                                <option value="All">Type: All</option>
                                <option value="Local">Local</option>
                                <option value="Import">Import</option>
                            </select>

                            {/* Balance & Payables Filter */}
                            <select 
                                value={balanceFilter} 
                                onChange={(e) => setBalanceFilter(e.target.value)}
                                style={{ padding: '0.65rem 1rem', borderRadius: '14px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '700', color: '#475569', fontSize: '0.82rem' }}
                            >
                                <option value="All">Balance: All</option>
                                <option value="due">Balance: Outstanding Due (&gt; ₹0)</option>
                                <option value="settled">Balance: Settled / Zero (₹0)</option>
                                <option value="adv">Balance: Advance Outflows (Adv)</option>
                                <option value="high">Balance: High Payables (&gt; ₹50k)</option>
                            </select>
                        </div>
                    </div>

                    <div style={{ overflowX: 'auto', padding: '1rem' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <FilterableTableHead columns={[
        { key: 'supplier_name', label: 'Supplier Details', placeholder: 'Name' },
        { key: 'city', label: 'Contact', placeholder: 'Contact' },
        { key: 'gstin', label: 'GST & PAN', placeholder: 'GST / PAN' },
        { key: 'credit_limit', label: 'Credit Limits', placeholder: 'e.g. 50000' },
        { key: 'payable_balance', label: 'Running Payable', placeholder: 'e.g. 5000' },
        { key: 'status', label: 'Status', placeholder: 'e.g. Active' },
        { key: '_actions', label: 'Actions', noFilter: true }
    ]} onFilterChange={setColFilters} />
                            <tbody>
                                {filteredSuppliers.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((sup) => {
                                    const supId = sup.id || sup.supplier_id;
                                    const supName = sup.name || sup.supplier_name || 'Unnamed Supplier';
                                    const supCode = sup.supplier_code || `SUP-${supId}`;
                                    const supContact = sup.contact_person || '—';
                                    const supPhone = sup.phone || sup.phone_number || 'N/A';
                                    const supEmail = sup.email || 'N/A';
                                    const supGstin = sup.gstin || 'Unregistered';
                                    const supPan = sup.pan_number || 'N/A';
                                    const supLimit = sup.credit_limit || 0;
                                    const supTerms = sup.payment_terms || 'Net 30';
                                    const supBal = parseFloat(sup.outstanding_balance || sup.current_balance || 0);
                                    const supStatus = sup.status || sup.supplier_status || 'active';

                                    return (
                                        <tr key={supId} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                    <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#F0FDF4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1B6B3A' }}>
                                                        <User size={20} />
                                                    </div>
                                                    <div>
                                                        <p style={{ fontWeight: '850', color: '#1E293B', fontSize: '0.95rem' }}>{supName}</p>
                                                        <span style={{ fontSize: '0.8rem', color: '#64748B' }}>Code: {supCode} | Contact: {supContact}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                <div>
                                                    <p style={{ fontWeight: '700', color: '#1E293B', fontSize: '0.85rem' }}>{supPhone}</p>
                                                    <span style={{ fontSize: '0.8rem', color: '#94A3B8' }}>{supEmail}</span>
                                                </div>
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                <div>
                                                    <p style={{ fontWeight: '700', color: '#1E293B', fontSize: '0.85rem' }}>{supGstin}</p>
                                                    <span style={{ fontSize: '0.8rem', color: '#94A3B8' }}>PAN: {supPan}</span>
                                                </div>
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                <div>
                                                    <p style={{ fontWeight: '700', color: '#475569', fontSize: '0.85rem' }}>Limit: {formatCurrency(supLimit)}</p>
                                                    <span style={{ fontSize: '0.8rem', color: '#94A3B8' }}>Terms: {supTerms}</span>
                                                </div>
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                <span style={{ fontSize: '1.1rem', fontWeight: '900', color: supBal > 0 ? '#EF4444' : '#15803D' }}>
                                                    {supBal > 0 ? formatCurrency(supBal) : `${formatCurrency(Math.abs(supBal))} (Adv)`}
                                                </span>
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                {(() => {
                                                    const rawSt = String(supStatus).toUpperCase();
                                                    const isConn = rawSt === 'CONNECTED' || rawSt === 'ACCEPTED';
                                                    const isPend = rawSt === 'PENDING';
                                                    return (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                                            <span style={{ 
                                                                display: 'inline-flex', padding: '0.3rem 0.6rem', borderRadius: '8px',
                                                                background: isConn ? '#F0FDF4' : (isPend ? '#FFFBEB' : '#FEF2F2'),
                                                                color: isConn ? '#15803D' : (isPend ? '#B45309' : '#DC2626'),
                                                                fontSize: '0.75rem', fontWeight: '800', width: 'fit-content'
                                                            }}>
                                                                {isConn ? 'CONNECTED' : (isPend ? 'PENDING' : 'UNCONNECTED')}
                                                            </span>
                                                            <span style={{ fontSize: '0.7rem', color: '#94A3B8' }}>
                                                                {isConn ? 'Connected on Website' : (isPend ? `Sent to ${supEmail && supEmail !== 'N/A' ? supEmail : (sup.email || sup.supplier_email || '')}` : 'Not Connected')}
                                                            </span>
                                                        </div>
                                                    );
                                                })()}
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem', textAlign: 'right' }}>
                                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                                    <button onClick={(e) => handleOpenEditSupplier(sup, e)} title="Edit specifications" style={{ width: '32px', height: '32px', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', color: '#64748B', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Edit2 size={15} /></button>
                                                    <button onClick={() => handleDelete(supId)} title="Delete profile" style={{ width: '32px', height: '32px', borderRadius: '8px', border: '1px solid #FEF2F2', background: 'white', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Trash2 size={15} /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === 'ledger' && (
                <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
                    {/* Left side list */}
                    <div className="lg:col-span-2" style={{ background: 'white', padding: '1.5rem', borderRadius: '28px', border: '1px solid #E2E8F0', height: 'fit-content', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                            <h4 style={{ fontSize: '1rem', fontWeight: '850', color: '#1E293B', margin: 0 }}>Select Supplier</h4>
                            <span style={{ fontSize: '0.72rem', fontWeight: '700', color: '#64748B', background: '#F1F5F9', padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
                                {ledgerFilteredSuppliers.length} Listed
                            </span>
                        </div>

                        {/* Search Bar for Ledger Suppliers */}
                        <div style={{ position: 'relative', width: '100%' }}>
                            <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input 
                                type="text"
                                placeholder="Search by name, code, GST, phone..."
                                value={ledgerSearchTerm}
                                onChange={(e) => setLedgerSearchTerm(e.target.value)}
                                style={{ width: '100%', padding: '0.55rem 0.75rem 0.55rem 2.25rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.78rem' }}
                            />
                        </div>

                        {/* Balance Filter for Ledger Suppliers */}
                        <select
                            value={ledgerBalanceFilter}
                            onChange={(e) => setLedgerBalanceFilter(e.target.value)}
                            style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '10px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '700', color: '#475569', fontSize: '0.78rem' }}
                        >
                            <option value="All">All Balance Statuses</option>
                            <option value="due">Payable Balance Due (&gt; ₹0)</option>
                            <option value="settled">Settled / Zero Balance (₹0)</option>
                            <option value="adv">Advance Outflow (Adv)</option>
                        </select>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '600px', overflowY: 'auto' }}>
                            {ledgerFilteredSuppliers.length === 0 ? (
                                <div style={{ padding: '1.5rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.8rem' }}>
                                    No matching suppliers found.
                                </div>
                            ) : (
                                ledgerFilteredSuppliers.map(s => {
                                    const sId = s.id || s.supplier_id;
                                    const sName = s.name || s.supplier_name || 'Unnamed';
                                    const sCode = s.supplier_code || `SUP-${sId}`;
                                    const sBal = parseFloat(s.outstanding_balance || s.current_balance || 0);
                                    const sGstin = s.gstin || '';
                                    const sLimit = parseFloat(s.credit_limit || 0);
                                    const isSelected = selectedSupplier?.id === s.id || selectedSupplier?.supplier_id === s.supplier_id;
                                    const rawSt = String(s.status || '').toUpperCase();
                                    const isConn = rawSt === 'CONNECTED' || rawSt === 'ACCEPTED';

                                    return (
                                        <button 
                                            key={sId}
                                            onClick={() => setSelectedSupplier(s)}
                                            style={{ 
                                                width: '100%', padding: '0.85rem 1rem', borderRadius: '16px', 
                                                border: isSelected ? '2px solid #064E3B' : '1px solid #E2E8F0',
                                                background: isSelected ? '#F0F9F4' : 'white',
                                                textAlign: 'left', cursor: 'pointer', transition: 'all 0.2s',
                                                display: 'flex', flexDirection: 'column', gap: '0.25rem'
                                            }}
                                        >
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                                                <p style={{ fontWeight: '850', color: '#1E293B', fontSize: '0.88rem', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sName}</p>
                                                <span style={{ fontSize: '0.68rem', fontWeight: '750', padding: '0.15rem 0.45rem', borderRadius: '4px', background: isConn ? '#ECFDF5' : '#F1F5F9', color: isConn ? '#059669' : '#64748B', whiteSpace: 'nowrap' }}>
                                                    {sCode}
                                                </span>
                                            </div>

                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#64748B' }}>
                                                <span>{sGstin ? `GST: ${sGstin}` : (s.phone || s.email || 'No GST')}</span>
                                                <span>Limit: {formatCurrency(sLimit)}</span>
                                            </div>

                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.15rem' }}>
                                                <span style={{ fontSize: '0.78rem', color: sBal > 0 ? '#EF4444' : '#15803D', fontWeight: '850' }}>
                                                    Payable: {sBal > 0 ? formatCurrency(sBal) : (sBal < 0 ? `${formatCurrency(Math.abs(sBal))} (Adv)` : formatCurrency(0))}
                                                </span>
                                                {isConn && (
                                                    <span style={{ fontSize: '0.65rem', color: '#059669', fontWeight: '700' }}>
                                                        ● Cliks Linked
                                                    </span>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    {/* Right side ledger details */}
                    <div className="lg:col-span-5" style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0' }}>
                        {selectedSupplier ? (() => {
                            const rawLedger = (Array.isArray(supplierLedgerData) && supplierLedgerData.length > 0) 
                                ? supplierLedgerData 
                                : (Array.isArray(selectedSupplier.ledger) ? selectedSupplier.ledger : []);
                            
                            let runningCalc = 0;
                            const displayLedger = rawLedger.map(entry => {
                                const deb = parseFloat(entry.debit ?? entry.debit_amount ?? entry.dr ?? 0);
                                const cred = parseFloat(entry.credit ?? entry.credit_amount ?? entry.cr ?? 0);
                                if (entry.running_balance !== undefined && entry.running_balance !== null) {
                                    return { ...entry, deb, cred, computedBal: parseFloat(entry.running_balance) };
                                } else if (entry.balance !== undefined && entry.balance !== null) {
                                    return { ...entry, deb, cred, computedBal: parseFloat(entry.balance) };
                                } else {
                                    runningCalc += (deb - cred);
                                    return { ...entry, deb, cred, computedBal: runningCalc };
                                }
                            });

                            return (
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '1.25rem', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                                        <div>
                                            <h3 style={{ fontSize: '1.35rem', fontWeight: '850', color: '#064E3B', margin: '0 0 0.25rem 0' }}>Statement of Account: {selectedSupplier.name || selectedSupplier.supplier_name}</h3>
                                            <p style={{ color: '#64748B', fontSize: '0.85rem', margin: 0 }}>Code: {selectedSupplier.supplier_code || `SUP-${selectedSupplier.id}`} | GSTIN: {selectedSupplier.gstin || 'N/A'} | Contact: {selectedSupplier.phone || selectedSupplier.phone_number || 'N/A'}</p>
                                        </div>
                                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                            <button onClick={() => handleTriggerAutoBalance(selectedSupplier)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '10px', border: '1px solid #BFDBFE', background: '#EFF6FF', color: '#1D4ED8', fontWeight: '800', cursor: 'pointer' }} title="Trigger automated statement alert without human intervention">
                                                <Zap size={16} /> ⚡ Auto-Trigger Alert
                                            </button>
                                            <button onClick={() => handleShareLedgerWhatsApp(selectedSupplier)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '10px', border: '1px solid #DCF2E4', background: '#F0FDF4', color: '#15803D', fontWeight: '700', cursor: 'pointer' }} title="Open WhatsApp manually">
                                                <Share2 size={16} /> WhatsApp Remind (Manual)
                                            </button>
                                            <button onClick={() => handleExportStatementPDF(selectedSupplier, displayLedger)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '10px', border: '1px solid #E2E8F0', background: 'white', color: '#475569', fontWeight: '700', cursor: 'pointer' }}>
                                                <Download size={16} /> Export Statement PDF
                                            </button>
                                        </div>
                                    </div>

                                    {isLedgerLoading ? (
                                        <div style={{ padding: '4rem', textAlign: 'center', color: '#064E3B' }}>
                                            <div className="animate-spin" style={{ margin: '0 auto 1rem', width: '32px', height: '32px', border: '3px solid #E2E8F0', borderTopColor: '#064E3B', borderRadius: '50%' }}></div>
                                            <p style={{ fontWeight: '700', fontSize: '0.9rem' }}>Loading statement ledger entries...</p>
                                        </div>
                                    ) : isLedgerError ? (
                                        <div style={{ padding: '3rem', textAlign: 'center', color: '#EF4444', background: '#FEF2F2', borderRadius: '16px', border: '1px solid #FEE2E2' }}>
                                            <AlertTriangle size={32} style={{ margin: '0 auto 0.5rem' }} />
                                            <p style={{ fontWeight: '800', fontSize: '0.95rem' }}>Failed to load ledger transactions</p>
                                            <p style={{ fontSize: '0.8rem', color: '#991B1B', marginTop: '0.25rem' }}>{ledgerError?.message || 'An error occurred while fetching statement data.'}</p>
                                        </div>
                                    ) : displayLedger.length === 0 ? (
                                        <div style={{ padding: '3rem', textAlign: 'center', color: '#64748B', background: '#F8FAFC', borderRadius: '16px', border: '1px solid #E2E8F0' }}>
                                            <Info size={36} style={{ margin: '0 auto 0.75rem', opacity: 0.6 }} />
                                            <p style={{ fontSize: '0.95rem', fontWeight: '750', color: '#334155' }}>No ledger transactions found</p>
                                            <p style={{ fontSize: '0.8rem', color: '#94A3B8', marginTop: '0.25rem' }}>There are no recorded ledger transactions for this supplier yet.</p>
                                        </div>
                                    ) : (
                                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                            <thead style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0' }}>
                                                <tr>
                                                    <th style={{ padding: '1rem 1.25rem', color: '#0F172A', fontWeight: '850', fontSize: '0.85rem' }}>Date</th>
                                                    <th style={{ padding: '1rem 1.25rem', color: '#0F172A', fontWeight: '850', fontSize: '0.85rem' }}>Description / Ref No.</th>
                                                    <th style={{ padding: '1rem 1.25rem', color: '#0F172A', fontWeight: '850', fontSize: '0.85rem' }}>Debit ({currency.symbol})</th>
                                                    <th style={{ padding: '1rem 1.25rem', color: '#0F172A', fontWeight: '850', fontSize: '0.85rem' }}>Credit ({currency.symbol})</th>
                                                    <th style={{ padding: '1rem 1.25rem', color: '#0F172A', fontWeight: '850', fontSize: '0.85rem', textAlign: 'right' }}>Running Balance ({currency.symbol})</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {displayLedger.map((row, idx) => (
                                                    <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '1rem 1.25rem', fontSize: '0.9rem', fontWeight: '600' }}>{row.date || row.created_at || row.txn_date || ''}</td>
                                                        <td style={{ padding: '1rem 1.25rem', fontWeight: '750', color: '#1E293B', fontSize: '0.85rem' }}>{row.description || row.reference_id || row.reference_no || row.ref_no || row.notes || 'Transaction'}</td>
                                                        <td style={{ padding: '1rem 1.25rem', color: '#EF4444', fontWeight: '700' }}>
                                                            {row.deb > 0 ? formatCurrency(row.deb) : '-'}
                                                        </td>
                                                        <td style={{ padding: '1rem 1.25rem', color: '#15803D', fontWeight: '700' }}>
                                                            {row.cred > 0 ? formatCurrency(row.cred) : '-'}
                                                        </td>
                                                        <td style={{ padding: '1rem 1.25rem', textAlign: 'right', fontWeight: '800', color: '#1E293B' }}>
                                                            {formatCurrency(row.computedBal)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            );
                        })() : (
                            <div style={{ padding: '4rem', textAlign: 'center', color: '#94A3B8' }}>
                                <FileText size={48} style={{ opacity: 0.5, marginBottom: '1rem' }} />
                                <p>Select a supplier from the left sidebar to view their full statement ledger.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Tab 3: Payables Aging & Reminders Reports */}
            {activeTab === 'reports' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '2rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                        {/* Outstanding payables log */}
                        <div style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0' }}>
                            <h3 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#1E293B', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.5rem' }}>Outstanding Payables Aging Breakdown</h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem', background: '#FFF5F5', borderRadius: '16px', border: '1px solid #FEE2E2' }}>
                                    <span style={{ color: '#C53030', fontWeight: '700' }}>0–30 Days Overdue Bucket</span>
                                    <span style={{ fontWeight: '900', color: '#C53030' }}>{formatCurrency(85000)}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem', background: '#FFFBEB', borderRadius: '16px', border: '1px solid #FEF3C7' }}>
                                    <span style={{ color: '#B45309', fontWeight: '700' }}>31–60 Days Overdue Bucket</span>
                                    <span style={{ fontWeight: '900', color: '#B45309' }}>{formatCurrency(35000)}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem', background: '#F0FDF4', borderRadius: '16px', border: '1px solid #DCF2E4' }}>
                                    <span style={{ color: '#15803D', fontWeight: '700' }}>61–90+ Days Overdue Bucket</span>
                                    <span style={{ fontWeight: '900', color: '#15803D' }}>{formatCurrency(0)}</span>
                                </div>
                            </div>
                        </div>

                        {/* Supplier contribution purchases */}
                        <div style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0' }}>
                            <h3 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#1E293B', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.5rem' }}>Supplier Procurement Shares</h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                {uniqueProcurementShares.map((s, idx) => (
                                    <div key={idx}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', fontWeight: '700', marginBottom: '0.35rem' }}>
                                            <span>{s.supplier_name}</span>
                                            <span>Total bought: {formatCurrency(s.total_purchases)}</span>
                                        </div>
                                        <div style={{ height: '6px', width: '100%', background: '#F1F5F9', borderRadius: '10px', overflow: 'hidden' }}>
                                            <div style={{ height: '100%', background: '#1B6B3A', width: `${Math.min(100, (s.total_purchases / (totalOutwardPurchasesSum || 1)) * 100)}%` }}></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div style={{ background: 'white', padding: '2rem', borderRadius: '28px', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem', flexWrap: 'wrap', gap: '1rem' }}>
                            <div>
                                <h3 style={{ fontSize: '1.15rem', fontWeight: '800', color: '#1E293B', margin: '0 0 4px 0' }}>Payment Follow-up & Automated Reminders Log</h3>
                                <p style={{ fontSize: '0.8rem', color: '#64748B', margin: 0 }}>Automated scheduled background triggers, email dispatches, and WhatsApp balance alerts for outstanding payables without human intervention.</p>
                            </div>
                            <button 
                                onClick={handleRunAllAutoTriggers}
                                disabled={isAutoTriggering}
                                style={{ padding: '0.6rem 1.25rem', borderRadius: '12px', border: 'none', background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)', color: 'white', fontWeight: '800', fontSize: '0.85rem', cursor: isAutoTriggering ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)', opacity: isAutoTriggering ? 0.7 : 1 }}
                            >
                                <Zap size={16} /> {isAutoTriggering ? 'Dispatching Triggers...' : '⚡ Run Automated Balance Triggers (All Outstanding)'}
                            </button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {uniqueBalanceReminders.map((s, idx) => {
                                const bal = parseFloat(s.outstanding_balance || s.current_balance || 0);
                                const hasSchedule = !!s.reminder_schedule;
                                let schedObj = null;
                                try { schedObj = typeof s.reminder_schedule === 'string' ? JSON.parse(s.reminder_schedule) : s.reminder_schedule; } catch(e) {}

                                return (
                                    <div key={s.id || idx} style={{ border: '1px solid #E2E8F0', padding: '1.25rem', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC', flexWrap: 'wrap', gap: '1rem' }}>
                                        <div>
                                            <p style={{ fontWeight: '850', color: '#1E293B', fontSize: '0.95rem', margin: '0 0 4px 0' }}>{s.name || s.supplier_name}</p>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                                <span style={{ fontSize: '0.8rem', color: '#EF4444', fontWeight: '800' }}>Balance Due: {formatCurrency(bal)}</span>
                                                {s.email && <span style={{ fontSize: '0.75rem', color: '#64748B' }}>• {s.email}</span>}
                                            </div>
                                            {schedObj && (
                                                <div style={{ marginTop: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                                    <span style={{ fontSize: '0.72rem', color: '#6D28D9', background: '#F5F3FF', border: '1px solid #DDD6FE', padding: '0.2rem 0.5rem', borderRadius: '6px', width: 'fit-content', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                                        <Clock size={12} /> Scheduled for {schedObj.channel} Dispatch: {schedObj.frequency} ({schedObj.time || '10:00 AM'})
                                                    </span>
                                                    <span style={{ fontSize: '0.7rem', color: '#047857', background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '0.2rem 0.45rem', borderRadius: '6px', fontWeight: '800' }}>
                                                        ● Scheduled & Active for Sending
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                            {(schedObj?.channel === 'Email' || schedObj?.channel === 'Both' || s.email) && (
                                                <button 
                                                    onClick={() => handleSendEmailReminder(s)}
                                                    disabled={isAutoTriggering}
                                                    style={{ padding: '0.45rem 0.85rem', borderRadius: '8px', border: '1px solid #8B5CF6', background: '#F5F3FF', color: '#6D28D9', fontWeight: '700', fontSize: '0.8rem', cursor: isAutoTriggering ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                                                    title="Send / Dispatch Scheduled Email Reminder"
                                                >
                                                    <Mail size={14} /> Send Scheduled Email
                                                </button>
                                            )}
                                            <button 
                                                onClick={() => handleTriggerAutoBalance(s)} 
                                                disabled={isAutoTriggering}
                                                style={{ padding: '0.45rem 0.85rem', borderRadius: '8px', border: '1px solid #10B981', background: '#ECFDF5', color: '#047857', fontWeight: '700', fontSize: '0.8rem', cursor: isAutoTriggering ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                                                title="Trigger automated WhatsApp balance alert directly without manual prompt"
                                            >
                                                <Zap size={14} /> Auto-Trigger
                                            </button>
                                            <button onClick={() => handleShareLedgerWhatsApp(s)} style={{ padding: '0.45rem 0.85rem', borderRadius: '8px', border: '1px solid #DCF2E4', background: '#F0FDF4', color: '#15803D', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                                <Smartphone size={14} /> Send Instant WhatsApp
                                            </button>
                                            <button 
                                                onClick={() => handleOpenReminderModal(s)}
                                                style={{ padding: '0.45rem 0.85rem', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)', color: 'white', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                                            >
                                                <Clock size={14} /> {hasSchedule ? 'Edit Schedule' : 'Schedule Auto-Reminder'}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
            </div>
            {/* Register/Edit Supplier Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[1000] p-4" style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                    <div className="max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-100" style={{ background: '#FFFFFF', width: '100%', maxWidth: '896px', maxHeight: '90vh', borderRadius: '1rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #F1F5F9', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                        
                        {/* ── Fixed Header Section ── */}
                        <div className="flex-shrink-0 px-6 py-4 border-b border-slate-100 bg-white flex justify-between items-center z-10" style={{ flexShrink: 0, padding: '1rem 1.5rem', borderBottom: '1px solid #F1F5F9', background: '#FFFFFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                                <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#ECFDF5', border: '1px solid #D1FAE5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#059669', flexShrink: 0 }}>
                                    <Building2 size={22} />
                                </div>
                                <div>
                                    <h2 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#0F172A', margin: 0, lineHeight: 1.3, letterSpacing: '-0.02em' }}>
                                        {editingSupplier ? 'Edit Supplier Profile' : 'Register Vendor Master Profile'}
                                    </h2>
                                    <p style={{ fontSize: '0.75rem', color: '#64748B', margin: '2px 0 0 0' }}>
                                        Provide your business and contact details to get started.
                                    </p>
                                </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <span style={{ fontSize: '0.75rem', fontWeight: '500', color: '#475569', background: '#F1F5F9', border: '1px solid #E2E8F0', borderRadius: '6px', padding: '0.35rem 0.75rem' }}>
                                    Code: {formData.supplier_code}
                                </span>
                                <button 
                                    type="button"
                                    onClick={() => { setIsModalOpen(false); setFormErrors({}); setTouchedFields({}); }} 
                                    style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B' }}
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>

                        {/* ── Form Body with 4 Sectioned Cards ── */}
                        <form onSubmit={handleSubmitSupplier} className="flex flex-col flex-1 overflow-hidden m-0 min-h-0" style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minHeight: 0, margin: 0 }}>
                            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-transparent hover:scrollbar-thumb-slate-400 ledger-modal-scrollbar bg-slate-50/50" style={{ flex: 1, overflowY: 'auto', padding: '1rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', background: '#F8FAFC' }}>

                                {/* ── Section 1: Basic Information ── */}
                                <div className="w-full flex-shrink-0 bg-white rounded-xl border border-emerald-100/60 overflow-hidden shadow-sm" style={{ width: '100%', flexShrink: 0, background: '#FFFFFF', borderRadius: '14px', border: '1px solid rgba(209, 250, 229, 0.8)', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem 1.25rem', background: '#F0FDF4', borderBottom: '1px solid #DCFCE7' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16A34A' }}>
                                                <User size={16} />
                                            </div>
                                            <div>
                                                <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#14532D' }}>Basic Information</div>
                                                <div style={{ fontSize: '0.72rem', color: '#15803D' }}>Enter your business name and contact details.</div>
                                            </div>
                                        </div>
                                        <span style={{ fontSize: '0.7rem', color: '#EF4444', fontWeight: '700' }}>* Required fields</span>
                                    </div>

                                    <div className="p-5 space-y-4" style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        {/* Row 1: Supplier Name, Contact Person, Supplier Type */}
                                        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', gap: '0.85rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Supplier / Business Name <span style={{ color: '#EF4444' }}>*</span>
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: ((touchedFields.supplier_name && !formData.supplier_name?.trim()) || formErrors.supplier_name) ? '1px solid #EF4444' : '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Building2 size={15} /></span>
                                                    <input 
                                                        required 
                                                        type="text" 
                                                        value={formData.supplier_name} 
                                                        onChange={(e) => { 
                                                            setFormData({ ...formData, supplier_name: e.target.value }); 
                                                            if (formErrors.supplier_name) setFormErrors({ ...formErrors, supplier_name: null }); 
                                                        }} 
                                                        onBlur={() => setTouchedFields(prev => ({ ...prev, supplier_name: true }))}
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                        placeholder="e.g. TechCorp India Pvt Ltd" 
                                                    />
                                                </div>
                                                {((touchedFields.supplier_name && !formData.supplier_name?.trim()) || formErrors.supplier_name) && (
                                                    <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>
                                                        Business name is required
                                                    </span>
                                                )}
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Contact Person
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><User size={15} /></span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.contact_person} 
                                                        onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                        placeholder="e.g. Harish Menon" 
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Supplier Type
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Store size={15} /></span>
                                                    <select 
                                                        value={formData.supplier_type} 
                                                        onChange={(e) => setFormData({ ...formData, supplier_type: e.target.value })} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent', cursor: 'pointer' }}
                                                    >
                                                        <option value="local">Local Supplier</option>
                                                        <option value="import">Import Supplier</option>
                                                    </select>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Row 2a: Mobile Number & Alternate Phone */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                                            <div className="min-w-0" style={{ minWidth: 0 }}>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Mobile Number <span style={{ color: '#EF4444' }}>*</span>
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden w-full" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: (formErrors.phone_number || (formData.phone_number && formData.phone_number.length > 0 && formData.phone_number.length < 10)) ? '1px solid #EF4444' : '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Phone size={14} /></span>
                                                    <input 
                                                        required 
                                                        type="text" 
                                                        maxLength={10} 
                                                        value={formData.phone_number} 
                                                        onChange={(e) => { 
                                                            const val = e.target.value.replace(/\D/g, '').slice(0, 10); 
                                                            setFormData({ ...formData, phone_number: val }); 
                                                            if (formErrors.phone_number) setFormErrors({ ...formErrors, phone_number: null }); 
                                                        }} 
                                                        style={{ flex: 1, minWidth: 0, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} 
                                                        placeholder="e.g. 9876543210" 
                                                    />
                                                </div>
                                                {formErrors.phone_number && <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>{formErrors.phone_number}</span>}
                                                {formData.phone_number && formData.phone_number.length > 0 && formData.phone_number.length < 10 && (
                                                    <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>Mobile Number: 10 digits required</span>
                                                )}
                                            </div>
                                            <div className="min-w-0" style={{ minWidth: 0 }}>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Alternate Phone
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden w-full" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: (formData.alternate_phone && formData.alternate_phone.length > 0 && formData.alternate_phone.length < 10) ? '1px solid #EF4444' : '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Phone size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        maxLength={10} 
                                                        value={formData.alternate_phone} 
                                                        onChange={(e) => { 
                                                            const val = e.target.value.replace(/\D/g, '').slice(0, 10); 
                                                            setFormData({ ...formData, alternate_phone: val }); 
                                                        }} 
                                                        style={{ flex: 1, minWidth: 0, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} 
                                                        placeholder="e.g. 9123456780" 
                                                    />
                                                </div>
                                                {formData.alternate_phone && formData.alternate_phone.length > 0 && formData.alternate_phone.length < 10 && (
                                                    <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>Alternate Phone: 10 digits required</span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Row 2b: Email Address & Website Link */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                                            <div className="min-w-0" style={{ minWidth: 0 }}>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Email Address <span style={{ color: '#EF4444' }}>*</span>
                                                    {Boolean(editingSupplier) && (
                                                        <span style={{ marginLeft: '0.5rem', fontSize: '0.68rem', color: '#64748B', fontWeight: '700' }}>(Locked)</span>
                                                    )}
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden w-full" style={{ 
                                                    height: '40px', 
                                                    minHeight: '40px', 
                                                    display: 'flex', 
                                                    alignItems: 'center', 
                                                    border: ((touchedFields.email && !formData.email?.trim()) || formErrors.email) ? '1px solid #EF4444' : '1px solid #E2E8F0', 
                                                    borderRadius: '10px', 
                                                    background: editingSupplier ? '#F1F5F9' : 'white', 
                                                    overflow: 'hidden',
                                                    cursor: editingSupplier ? 'not-allowed' : 'default'
                                                }}>
                                                    <span style={{ width: '38px', height: '100%', color: editingSupplier ? '#64748B' : '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                        {editingSupplier ? <Lock size={14} /> : <Mail size={14} />}
                                                    </span>
                                                    <input 
                                                        required 
                                                        type="email" 
                                                        disabled={Boolean(editingSupplier)}
                                                        readOnly={Boolean(editingSupplier)}
                                                        value={formData.email} 
                                                        onChange={(e) => { 
                                                            if (editingSupplier) return;
                                                            setFormData({ ...formData, email: e.target.value.trim() }); 
                                                            if (formErrors.email) setFormErrors({ ...formErrors, email: null }); 
                                                        }} 
                                                        onBlur={() => setTouchedFields(prev => ({ ...prev, email: true }))} 
                                                        style={{ 
                                                            flex: 1, 
                                                            minWidth: 0, 
                                                            height: '100%', 
                                                            padding: '0 0.75rem 0 0', 
                                                            border: 'none', 
                                                            outline: 'none', 
                                                            fontSize: '0.82rem', 
                                                            background: 'transparent',
                                                            color: editingSupplier ? '#64748B' : '#0F172A',
                                                            cursor: editingSupplier ? 'not-allowed' : 'text'
                                                        }} 
                                                        placeholder="e.g. supplier@company.com" 
                                                    />
                                                </div>
                                                {Boolean(editingSupplier) ? (
                                                    <span style={{ fontSize: '0.68rem', color: '#64748B', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', fontWeight: '500' }}>
                                                        <Lock size={11} /> Email is permanently locked to protect B2B account identity & prevent conflicts.
                                                    </span>
                                                ) : (
                                                    ((touchedFields.email && !formData.email?.trim()) || formErrors.email) && (
                                                        <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>
                                                            {formErrors.email || 'Email address is required'}
                                                        </span>
                                                    )
                                                )}
                                            </div>
                                            <div className="min-w-0" style={{ minWidth: 0 }}>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Website Link
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden w-full" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Link size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.website} 
                                                        onChange={(e) => setFormData({ ...formData, website: e.target.value })} 
                                                        style={{ flex: 1, minWidth: 0, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} 
                                                        placeholder="e.g. www.company.com" 
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* ── Section 2: Tax & Registration Details ── */}
                                <div className="w-full flex-shrink-0 bg-white rounded-xl border border-emerald-100/60 overflow-hidden shadow-sm" style={{ width: '100%', flexShrink: 0, background: '#FFFFFF', borderRadius: '14px', border: '1px solid rgba(209, 250, 229, 0.8)', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1.25rem', background: '#F0FDF4', borderBottom: '1px solid #DCFCE7' }}>
                                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16A34A' }}>
                                            <Receipt size={16} />
                                        </div>
                                        <div>
                                            <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#14532D' }}>Tax & Registration Details</div>
                                            <div style={{ fontSize: '0.72rem', color: '#15803D' }}>Add your tax and registration information.</div>
                                        </div>
                                    </div>

                                    <div className="p-5 space-y-4" style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.85rem' }}>
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                                                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569' }}>
                                                        GSTIN ID
                                                    </label>
                                                    {isVerifyingGstin && (
                                                        <span style={{ fontSize: '0.68rem', color: '#2563EB', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                                            <Loader2 size={11} className="animate-spin" /> Verifying...
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: (formErrors.gstin || (formData.gstin && formData.gstin.length > 0 && formData.gstin.length < 15)) ? '1px solid #EF4444' : (gstinVerifiedData ? '1.5px solid #10B981' : '1px solid #E2E8F0'), borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: gstinVerifiedData ? '#10B981' : '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><CreditCard size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        maxLength={15} 
                                                        value={formData.gstin} 
                                                        onChange={(e) => handleGstinChange(e.target.value)} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} 
                                                        placeholder="e.g. 27AABCU9603R1ZN" 
                                                    />
                                                </div>
                                                {formErrors.gstin && <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>{formErrors.gstin}</span>}
                                                {formData.gstin && formData.gstin.length > 0 && formData.gstin.length < 15 && (
                                                    <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>GSTIN: 15 characters required</span>
                                                )}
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
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    PAN Number
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: (formErrors.pan_number || (formData.pan_number && formData.pan_number.length > 0 && formData.pan_number.length < 10)) ? '1px solid #EF4444' : '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><IdCard size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        maxLength={10} 
                                                        value={formData.pan_number} 
                                                        onChange={(e) => { 
                                                            const val = e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 10); 
                                                            setFormData({ ...formData, pan_number: val }); 
                                                            if (formErrors.pan_number) setFormErrors({ ...formErrors, pan_number: null }); 
                                                        }} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} 
                                                        placeholder="e.g. ABCDE1234F" 
                                                    />
                                                </div>
                                                {formErrors.pan_number && <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>{formErrors.pan_number}</span>}
                                                {formData.pan_number && formData.pan_number.length > 0 && formData.pan_number.length < 10 && (
                                                    <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>PAN: 10 characters required</span>
                                                )}
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Tax Registration
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><ShieldCheck size={14} /></span>
                                                    <select 
                                                        value={formData.tax_type} 
                                                        onChange={(e) => setFormData({ ...formData, tax_type: e.target.value })} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'white', cursor: 'pointer' }}
                                                    >
                                                        <option value="registered">Registered Business</option>
                                                        <option value="unregistered">Unregistered Vendor</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    State of Supply
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><MapPin size={14} /></span>
                                                    <select 
                                                        value={formData.place_of_supply} 
                                                        onChange={(e) => setFormData({ ...formData, place_of_supply: e.target.value })} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'white', cursor: 'pointer' }}
                                                    >
                                                        {INDIAN_STATES.map((st) => (
                                                            <option key={st} value={st}>{st}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* ── Section 3: Address Details ── */}
                                <div className="w-full flex-shrink-0 bg-white rounded-xl border border-emerald-100/60 overflow-hidden shadow-sm" style={{ width: '100%', flexShrink: 0, background: '#FFFFFF', borderRadius: '14px', border: '1px solid rgba(209, 250, 229, 0.8)', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1.25rem', background: '#F0FDF4', borderBottom: '1px solid #DCFCE7' }}>
                                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16A34A' }}>
                                            <MapPin size={16} />
                                        </div>
                                        <div>
                                            <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#14532D' }}>Address Details</div>
                                            <div style={{ fontSize: '0.72rem', color: '#15803D' }}>Provide your business and warehouse addresses.</div>
                                        </div>
                                    </div>

                                    <div className="p-5 space-y-4" style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1.4fr 1fr 0.85fr', gap: '0.85rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Billing Headquarters Address
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Building2 size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.billing_address} 
                                                        onChange={(e) => setFormData({ ...formData, billing_address: e.target.value })} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} 
                                                        placeholder="e.g. No: 3663, TNHB Colony" 
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Shipping Warehouse Address
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Warehouse size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.shipping_address} 
                                                        onChange={(e) => setFormData({ ...formData, shipping_address: e.target.value })} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} 
                                                        placeholder="e.g. TNHB Industrial Area" 
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    City
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Building2 size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.city} 
                                                        onChange={(e) => setFormData({ ...formData, city: e.target.value })} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} 
                                                        placeholder="e.g. Chennai" 
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Postal Code (Pincode)
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: (formData.pincode && formData.pincode.length > 0 && formData.pincode.length < 6) ? '1px solid #EF4444' : '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Mail size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        maxLength={6} 
                                                        value={formData.pincode} 
                                                        onChange={(e) => setFormData({ ...formData, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.82rem', background: 'transparent' }} 
                                                        placeholder="e.g. 602001" 
                                                    />
                                                </div>
                                                {formData.pincode && formData.pincode.length > 0 && formData.pincode.length < 6 && (
                                                    <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>Pincode: 6 digits required</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* ── Section 4: Banking & Payment Terms ── */}
                                <div className="w-full flex-shrink-0 bg-white rounded-xl border border-emerald-100/60 overflow-hidden shadow-sm" style={{ width: '100%', flexShrink: 0, background: '#FFFFFF', borderRadius: '14px', border: '1px solid rgba(209, 250, 229, 0.8)', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1.25rem', background: '#F0FDF4', borderBottom: '1px solid #DCFCE7' }}>
                                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16A34A' }}>
                                            <CreditCard size={16} />
                                        </div>
                                        <div>
                                            <div style={{ fontSize: '0.88rem', fontWeight: '800', color: '#14532D' }}>Banking & Payment Terms</div>
                                            <div style={{ fontSize: '0.72rem', color: '#15803D' }}>Add your bank details and payment preferences.</div>
                                        </div>
                                    </div>

                                    <div className="p-5 space-y-4" style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        {/* Row 1: Bank Account, IFSC, UPI */}
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.85rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    Bank Account Number
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><CreditCard size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.bank_account_number || ''} 
                                                        onChange={(e) => setFormData({ ...formData, bank_account_number: e.target.value.replace(/\D/g, '') })} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                        placeholder="e.g. 912345678901" 
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    IFSC Code
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: (formData.ifsc_code && formData.ifsc_code.length > 0 && formData.ifsc_code.length < 11) ? '1px solid #EF4444' : '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Landmark size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        maxLength={11} 
                                                        value={formData.ifsc_code || ''} 
                                                        onChange={(e) => setFormData({ ...formData, ifsc_code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                        placeholder="e.g. SBIN0001234" 
                                                    />
                                                </div>
                                                {formData.ifsc_code && formData.ifsc_code.length > 0 && formData.ifsc_code.length < 11 && (
                                                    <span style={{ fontSize: '0.68rem', color: '#EF4444', marginTop: '0.2rem', display: 'block', fontWeight: '600' }}>IFSC: 11 characters required</span>
                                                )}
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#475569', marginBottom: '0.4rem' }}>
                                                    UPI ID
                                                </label>
                                                <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #E2E8F0', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                    <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Smartphone size={14} /></span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.upi_id || ''} 
                                                        onChange={(e) => setFormData({ ...formData, upi_id: e.target.value.trim() })} 
                                                        style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                        placeholder="e.g. vendor@upi" 
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Sub-card: Credit & Payment Details with clock/timer icon */}
                                        <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '12px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '0.35rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#065F46', fontSize: '0.82rem', fontWeight: '700' }}>
                                                <Clock size={15} /> Credit & Payment Details
                                            </div>
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.85rem' }}>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#166534', marginBottom: '0.4rem' }}>
                                                        Opening Payable Balance ({currency.symbol})
                                                    </label>
                                                    <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #DCF2E4', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                        <span style={{ width: '38px', height: '100%', color: '#16A34A', fontWeight: '700', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>₹</span>
                                                        <input 
                                                            type="text" 
                                                            disabled={!!editingSupplier} 
                                                            value={formData.opening_balance === 0 ? '' : formData.opening_balance} 
                                                            placeholder="0" 
                                                            onChange={(e) => {
                                                                let val = e.target.value.replace(/\D/g, '');
                                                                if (val.length > 1 && val.startsWith('0')) val = val.replace(/^0+/, '');
                                                                setFormData({ ...formData, opening_balance: val === '' ? 0 : parseFloat(val) });
                                                            }} 
                                                            style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                        />
                                                    </div>
                                                    <span style={{ fontSize: '0.67rem', color: '#64748B', marginTop: '0.2rem', display: 'block' }}>
                                                        Keep positive if you owe them, negative for advance payment
                                                    </span>
                                                </div>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#166534', marginBottom: '0.4rem' }}>
                                                        Credit Limit Allowance ({currency.symbol})
                                                    </label>
                                                    <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #DCF2E4', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                        <span style={{ width: '38px', height: '100%', color: '#16A34A', fontWeight: '700', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>₹</span>
                                                        <input 
                                                            type="text" 
                                                            value={formData.credit_limit === 0 ? '' : formData.credit_limit} 
                                                            placeholder="200000" 
                                                            onChange={(e) => {
                                                                let val = e.target.value.replace(/\D/g, '');
                                                                if (val.length > 1 && val.startsWith('0')) val = val.replace(/^0+/, '');
                                                                setFormData({ ...formData, credit_limit: val === '' ? 0 : parseFloat(val) });
                                                            }} 
                                                            style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                        />
                                                    </div>
                                                </div>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '700', color: '#166534', marginBottom: '0.4rem' }}>
                                                        Payment Terms (Days)
                                                    </label>
                                                    <div className="h-10 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden" style={{ height: '40px', minHeight: '40px', display: 'flex', alignItems: 'center', border: '1px solid #DCF2E4', borderRadius: '10px', background: 'white', overflow: 'hidden' }}>
                                                        <span style={{ width: '38px', height: '100%', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Calendar size={14} /></span>
                                                        <input 
                                                            type="text" 
                                                            value={formData.payment_terms} 
                                                            onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })} 
                                                            style={{ flex: 1, height: '100%', padding: '0 0.75rem 0 0', border: 'none', outline: 'none', fontSize: '0.85rem', background: 'transparent' }} 
                                                            placeholder="Net 30" 
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                            </div>

                            {/* ── Fixed Modal Footer Actions ── */}
                            <div className="flex-shrink-0 px-6 py-3.5 border-t border-slate-100 bg-slate-50/80 backdrop-blur-sm flex justify-between items-center z-10" style={{ flexShrink: 0, padding: '0.875rem 1.5rem', borderTop: '1px solid #F1F5F9', background: 'rgba(248, 250, 252, 0.85)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10 }}>
                                <button 
                                    type="button" 
                                    onClick={() => { setIsModalOpen(false); setFormErrors({}); setTouchedFields({}); }} 
                                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium px-5 py-2.5 rounded-lg transition-colors"
                                    style={{ border: '1px solid #E2E8F0', cursor: 'pointer', fontSize: '0.85rem', background: '#FFFFFF', color: '#475569', fontWeight: '600', padding: '0.6rem 1.25rem', borderRadius: '10px' }}
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit" 
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-6 py-2.5 rounded-lg flex items-center gap-2 shadow-sm transition-all"
                                    style={{ border: 'none', cursor: 'pointer', fontSize: '0.9rem', background: '#059669', color: 'white', fontWeight: '700', padding: '0.65rem 1.5rem', borderRadius: '10px', boxShadow: '0 4px 12px rgba(5, 150, 105, 0.25)' }}
                                >
                                    <Check size={16} />
                                    {editingSupplier ? 'Save Supplier Specifications' : 'Initialize Supplier Master Profile'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Record Payment Modal */}
            {isPaymentModalOpen && selectedSupplier && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '440px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <div>
                                <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Record Outward Payment</h3>
                                <p style={{ fontSize: '0.85rem', color: '#64748B' }}>Vendor: {selectedSupplier.supplier_name}</p>
                            </div>
                            <button onClick={() => setIsPaymentModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleRecordPayment} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div style={{ background: '#FFF5F5', padding: '1rem 1.25rem', borderRadius: '16px', border: '1px solid #FEE2E2', display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', fontWeight: '700' }}>
                                <span style={{ color: '#C53030' }}>Outstanding Balance Owed:</span>
                                <span style={{ color: '#C53030' }}>{formatCurrency(selectedSupplier.current_balance)}</span>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem' }}>Paid Amount ({currency.symbol})</label>
                                <input required type="number" max={selectedSupplier.current_balance} value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: parseFloat(e.target.value) || 0 })} style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '1.5rem', fontWeight: '900', color: '#064E3B', textAlign: 'center' }} />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem' }}>Payment Mode</label>
                                    <select value={paymentForm.mode} onChange={(e) => setPaymentForm({ ...paymentForm, mode: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '700' }}>
                                        <option value="UPI">UPI (GPay/PhonePe)</option>
                                        <option value="Cash">Cash In Hand</option>
                                        <option value="Bank Transfer">Bank Transfer (IMPS/RTGS)</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem' }}>Tx Date</label>
                                    <input required type="date" value={paymentForm.date} onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '700' }} />
                                </div>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.5rem' }}>Transaction Reference ID</label>
                                <input type="text" value={paymentForm.reference} onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '700' }} />
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer', boxShadow: '0 10px 20px rgba(27, 107, 58, 0.2)' }}>
                                Commit Outward Payment
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Bulk Import Modal */}
            {isImportModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: importStep === 'preview' ? '920px' : '580px', borderRadius: '28px', padding: '2.25rem', boxShadow: '0 25px 50px -12px rgba(6, 78, 59, 0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '1.5rem', transition: 'max-width 0.3s ease' }}>
                        
                        {/* Modal Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '1rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
                                    <Download size={20} style={{ transform: 'rotate(180deg)' }} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: '#064E3B', margin: 0 }}>Supplier Bulk Import (CSV)</h3>
                                    <p style={{ fontSize: '0.8rem', color: '#64748B', margin: 0 }}>Import thousands of vendors directly from your spreadsheets.</p>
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
                                    <div style={{ width: '54px', height: '54px', borderRadius: '50%', background: '#FCE7F3', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#EC4899' }}>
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
                                        style={{ padding: '0.65rem 1.5rem', borderRadius: '10px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.82rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(6, 78, 59, 0.2)' }}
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
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Supplier Name *</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Email</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Phone</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Company</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>GSTIN</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>City</th>
                                                <th style={{ padding: '0.75rem', fontWeight: '800', color: '#64748B' }}>Outstanding Bal</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {parsedSuppliers.map((s, idx) => (
                                                <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9', background: s.name ? 'transparent' : '#FEF2F2' }}>
                                                    <td style={{ padding: '0.75rem', color: '#64748B', fontWeight: '700' }}>{s.rowNumber}</td>
                                                    <td style={{ padding: '0.75rem', fontWeight: '800', color: s.name ? '#1E293B' : '#EF4444' }}>{s.name || '(MISSING NAME)'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{s.email || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{s.phone || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{s.company || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{s.gstin || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#475569' }}>{s.city || '—'}</td>
                                                    <td style={{ padding: '0.75rem', color: '#B91C1C', fontWeight: '700' }}>{formatCurrency(s.outstanding_balance)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <div style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: '600', background: '#F8FAFC', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                    💡 <strong>Note:</strong> Items missing additional parameters (like GSTIN or Company) will automatically assign blank fallbacks.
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
                                        disabled={importMutation.isPending || parsedSuppliers.some(s => !s.name)}
                                        style={{ padding: '0.65rem 2rem', borderRadius: '10px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.82rem', cursor: parsedSuppliers.some(s => !s.name) ? 'not-allowed' : 'pointer', boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)' }}
                                    >
                                        {importMutation.isPending ? 'Importing Suppliers...' : `Import ${parsedSuppliers.length} Suppliers`}
                                    </button>
                                </div>
                            </div>
                        )}

                    </div>
                </div>
            )}

            {/* Dealer <-> Supplier Chat Modal */}
            {isChatModalOpen && chatSupplier && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(4px)', padding: '1rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '550px', borderRadius: '24px', display: 'flex', flexDirection: 'column', height: '600px', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                        {/* Header */}
                        <div style={{ padding: '1.25rem 1.5rem', background: 'linear-gradient(135deg, #10B981 0%, #047857 100%)', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <MessageCircle size={20} />
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800' }}>Dealer ↔ Supplier Chat</h3>
                                    <p style={{ margin: 0, fontSize: '0.75rem', opacity: 0.9 }}>Supplier: {chatSupplier.name || chatSupplier.supplier_name}</p>
                                </div>
                            </div>
                            <button onClick={() => setIsChatModalOpen(false)} style={{ border: 'none', background: 'rgba(255,255,255,0.2)', color: 'white', padding: '0.4rem', borderRadius: '8px', cursor: 'pointer' }}>
                                <X size={18} />
                            </button>
                        </div>

                        {/* Messages body */}
                        <div style={{ flex: 1, padding: '1.25rem', overflowY: 'auto', background: '#F8FAFC', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            {chatMessages.length === 0 ? (
                                <div style={{ textAlign: 'center', color: '#94A3B8', margin: 'auto', fontSize: '0.85rem' }}>
                                    <MessageCircle size={32} style={{ marginBottom: '0.5rem', opacity: 0.5 }} />
                                    <p style={{ margin: '0 0 0.5rem', fontWeight: '700' }}>No messages yet.</p>
                                    <p style={{ margin: 0, fontSize: '0.75rem' }}>Type below to discuss purchase requests, availability, delivery, and orders with this supplier.</p>
                                </div>
                            ) : (
                                chatMessages.map((msg, idx) => {
                                    const isDealer = msg.sender_type === 'dealer';
                                    return (
                                        <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: isDealer ? 'flex-end' : 'flex-start' }}>
                                            <span style={{ fontSize: '0.65rem', color: '#94A3B8', marginBottom: '2px', fontWeight: '600' }}>
                                                {isDealer ? 'Dealer (You)' : (chatSupplier.name || 'Supplier')}
                                            </span>
                                            <div style={{
                                                maxWidth: '80%',
                                                padding: '0.65rem 1rem',
                                                borderRadius: isDealer ? '16px 16px 2px 16px' : '16px 16px 16px 2px',
                                                background: isDealer ? '#10B981' : '#FFFFFF',
                                                color: isDealer ? '#FFFFFF' : '#1E293B',
                                                fontSize: '0.85rem',
                                                fontWeight: '500',
                                                border: isDealer ? 'none' : '1px solid #E2E8F0',
                                                boxShadow: '0 2px 4px rgba(0,0,0,0.03)'
                                            }}>
                                                {msg.message}
                                            </div>
                                            <span style={{ fontSize: '0.6rem', color: '#CBD5E1', marginTop: '2px' }}>
                                                {new Date(msg.created_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {/* Input area */}
                        <form onSubmit={handleSendChatMessage} style={{ padding: '1rem', background: 'white', borderTop: '1px solid #E2E8F0', display: 'flex', gap: '0.5rem' }}>
                            <input
                                type="text"
                                placeholder="Type purchase message..."
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                style={{ flex: 1, padding: '0.65rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem' }}
                            />
                            <button
                                type="submit"
                                disabled={isSendingMessage || !chatInput.trim()}
                                style={{ padding: '0.65rem 1.25rem', borderRadius: '12px', background: '#10B981', color: 'white', border: 'none', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', opacity: (!chatInput.trim() || isSendingMessage) ? 0.6 : 1 }}
                            >
                                <Send size={16} />
                                <span>Send</span>
                            </button>
                        </form>
                    </div>
                </div>
            )}


            {/* Direct Pay Now Instant Gateway Modal */}
            {isPayNowModalOpen && payNowSupplier && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '480px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <div>
                                <h3 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#064E3B', margin: 0 }}>Instant Pay Gateway</h3>
                                <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '2px 0 0 0' }}>Pay Vendor: {payNowSupplier.name || payNowSupplier.supplier_name}</p>
                            </div>
                            <button onClick={() => setIsPayNowModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div style={{ background: '#F0FDF4', padding: '1.25rem', borderRadius: '20px', border: '1px solid #DCF2E4', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.8rem', color: '#166534', fontWeight: '700' }}>Amount to Pay:</span>
                                    <span style={{ fontSize: '1.4rem', fontWeight: '900', color: '#15803D' }}>{formatCurrency(payNowSupplier.outstanding_balance || payNowSupplier.current_balance || 0)}</span>
                                </div>
                                <div style={{ fontSize: '0.75rem', color: '#475569', borderTop: '1px solid #DCF2E4', paddingTop: '0.5rem' }}>
                                    <div>Acc No: <strong>{payNowSupplier.bank_account_number || 'N/A'}</strong></div>
                                    <div>IFSC: <strong>{payNowSupplier.ifsc_code || 'N/A'}</strong> | UPI ID: <strong>{payNowSupplier.upi_id || `${(payNowSupplier.name || 'vendor').toLowerCase().replace(/\s+/g,'')}@upi`}</strong></div>
                                </div>
                            </div>

                            <div style={{ textAlign: 'center', background: '#F8FAFC', padding: '1.5rem', borderRadius: '20px', border: '1px solid #E2E8F0' }}>
                                <QrCode size={120} style={{ margin: '0 auto 0.75rem', color: '#0F172A' }} />
                                <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748B', fontWeight: '600' }}>Scan with GPay / PhonePe / Paytm to Pay Instantly</p>
                            </div>

                            <button 
                                onClick={(e) => {
                                    handleRecordPayment(e);
                                    setIsPayNowModalOpen(false);
                                }}
                                style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #10B981 0%, #047857 100%)', color: 'white', border: 'none', fontWeight: '900', fontSize: '1.05rem', cursor: 'pointer', boxShadow: '0 10px 20px rgba(16, 185, 129, 0.25)' }}
                            >
                                Confirm & Process Instant Digital Payment
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Vendor Document Vault Modal */}
            {isDocsModalOpen && docsSupplier && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(6px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '680px', borderRadius: '32px', padding: '2.25rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', maxHeight: '88vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '1rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1D4ED8' }}>
                                    <Paperclip size={20} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: '#0F172A', margin: 0 }}>Vendor Document Vault</h3>
                                    <p style={{ fontSize: '0.8rem', color: '#64748B', margin: 0 }}>Supplier: {docsSupplier.name || docsSupplier.supplier_name}</p>
                                </div>
                            </div>
                            <button onClick={() => setIsDocsModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.55rem', borderRadius: '12px', cursor: 'pointer' }}><X size={18} /></button>
                        </div>

                        {/* Upload form */}
                        <form onSubmit={handleUploadDocument} style={{ background: '#F8FAFC', padding: '1.25rem', borderRadius: '20px', border: '1px solid #E2E8F0', marginBottom: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: '800', color: '#1E293B' }}>Upload New Vendor Certificate / Contract</h4>
                            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Document Category</label>
                                    <select value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600', fontSize: '0.82rem' }}>
                                        <option value="MSME Certificate / Udyam Registration">MSME / Udyam Certificate</option>
                                        <option value="Vendor Contract">Vendor Contract</option>
                                        <option value="Cancelled Cheque">Cancelled Cheque</option>
                                        <option value="Tax Certificate">Tax / GST Certificate</option>
                                        <option value="Other Registration">Other Registration Certificate</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Document Label / Title</label>
                                    <input type="text" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontSize: '0.82rem' }} placeholder="e.g. Udyam Registration 2026" />
                                </div>
                            </div>

                            <div style={{ border: '2px dashed #CBD5E1', borderRadius: '14px', padding: '1.25rem', textAlign: 'center', background: 'white', cursor: 'pointer', position: 'relative' }}>
                                <input 
                                    type="file" 
                                    accept=".pdf,.jpg,.png,.jpeg"
                                    onChange={(e) => {
                                        const file = e.target.files[0];
                                        if (file) {
                                            const reader = new FileReader();
                                            reader.onload = (ev) => {
                                                setDocForm(prev => ({ ...prev, file_name: file.name, file_data: ev.target.result }));
                                            };
                                            reader.readAsDataURL(file);
                                        }
                                    }}
                                    style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                                />
                                <Upload size={24} style={{ color: '#3B82F6', marginBottom: '0.35rem' }} />
                                <p style={{ margin: 0, fontSize: '0.82rem', fontWeight: '750', color: '#1E293B' }}>{docForm.file_name ? docForm.file_name : 'Click or Drag PDF/Image to Attach'}</p>
                            </div>

                            <button type="submit" style={{ padding: '0.75rem', borderRadius: '12px', background: '#1D4ED8', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}>
                                Attach Document to Supplier Profile
                            </button>
                        </form>

                        {/* List of uploaded documents */}
                        <div>
                            <h4 style={{ margin: '0 0 0.85rem 0', fontSize: '0.9rem', fontWeight: '800', color: '#1E293B' }}>Stored Vendor Documents</h4>
                            {(() => {
                                let docs = [];
                                try {
                                    docs = typeof docsSupplier.documents === 'string' ? JSON.parse(docsSupplier.documents) : (docsSupplier.documents || []);
                                    if (!Array.isArray(docs)) docs = [];
                                } catch(e) { docs = []; }

                                if (docs.length === 0) {
                                    return (
                                        <div style={{ padding: '2rem', textAlign: 'center', background: '#F8FAFC', borderRadius: '16px', color: '#94A3B8', fontSize: '0.82rem' }}>
                                            No vendor registration documents uploaded yet. Use the form above to upload MSME/Udyam certificate or cancelled cheque.
                                        </div>
                                    );
                                }

                                return (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                        {docs.map(doc => (
                                            <div key={doc.id} style={{ padding: '0.85rem 1.25rem', border: '1px solid #E2E8F0', borderRadius: '14px', background: '#F8FAFC', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                                    <FileText size={20} style={{ color: '#1D4ED8' }} />
                                                    <div>
                                                        <p style={{ margin: 0, fontWeight: '800', color: '#1E293B', fontSize: '0.85rem' }}>{doc.title || doc.file_name}</p>
                                                        <span style={{ fontSize: '0.72rem', color: '#64748B' }}>Category: <strong>{doc.category}</strong> | Uploaded: {doc.uploaded_at}</span>
                                                    </div>
                                                </div>
                                                <div style={{ display: 'flex', gap: '0.4rem' }}>
                                                    <a href={doc.file_data} download={doc.file_name || 'vendor_document'} style={{ padding: '0.35rem 0.75rem', borderRadius: '8px', background: '#EFF6FF', color: '#1D4ED8', textDecoration: 'none', fontWeight: '700', fontSize: '0.78rem' }}>View / Download</a>
                                                    <button onClick={() => handleDeleteDocument(doc.id)} style={{ padding: '0.35rem 0.65rem', borderRadius: '8px', border: 'none', background: '#FEF2F2', color: '#EF4444', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer' }}>Delete</button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                );
                            })()}
                        </div>
                    </div>
                </div>
            )}

            {/* Automated Payment Reminder Scheduling Modal */}
            {isReminderModalOpen && reminderSupplier && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(6px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '520px', borderRadius: '32px', padding: '2.25rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '1rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#EDE9FE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7C3AED' }}>
                                    <Bell size={20} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: '#0F172A', margin: 0 }}>Schedule Auto Payment Reminder</h3>
                                    <p style={{ fontSize: '0.8rem', color: '#64748B', margin: 0 }}>Vendor: {reminderSupplier.name || reminderSupplier.supplier_name}</p>
                                </div>
                            </div>
                            <button onClick={() => setIsReminderModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.55rem', borderRadius: '12px', cursor: 'pointer' }}><X size={18} /></button>
                        </div>

                        <form onSubmit={handleSaveReminderSchedule} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Reminder Channel</label>
                                    <select value={reminderForm.channel} onChange={(e) => setReminderForm({ ...reminderForm, channel: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '700', fontSize: '0.85rem' }}>
                                        <option value="WhatsApp">WhatsApp Only</option>
                                        <option value="Email">Email Only</option>
                                        <option value="Both">WhatsApp + Email</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Frequency Schedule</label>
                                    <select value={reminderForm.frequency} onChange={(e) => setReminderForm({ ...reminderForm, frequency: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '700', fontSize: '0.85rem' }}>
                                        <option value="Daily">Daily Follow-up</option>
                                        <option value="Weekly">Weekly Digest</option>
                                        <option value="3 Days Before Due Date">3 Days Before Due Date</option>
                                        <option value="On Due Date">On Due Date</option>
                                    </select>
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Notification Time</label>
                                    <input type="text" value={reminderForm.time} onChange={(e) => setReminderForm({ ...reminderForm, time: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '700', fontSize: '0.85rem' }} placeholder="e.g. 10:00 AM" />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Target Date</label>
                                    <input type="date" value={reminderForm.date} onChange={(e) => setReminderForm({ ...reminderForm, date: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '700', fontSize: '0.85rem' }} />
                                </div>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Template Message</label>
                                <textarea rows={3} value={reminderForm.message} onChange={(e) => setReminderForm({ ...reminderForm, message: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontFamily: 'inherit', fontSize: '0.82rem' }} />
                            </div>

                            <button type="submit" style={{ padding: '0.9rem', borderRadius: '14px', background: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.95rem', cursor: 'pointer', boxShadow: '0 8px 16px rgba(139, 92, 246, 0.2)' }}>
                                Activate Automated Reminder Schedule
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusinessSuppliers;

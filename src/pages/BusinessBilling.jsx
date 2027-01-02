import React, { useState } from 'react';
import { applyTableFilters } from '../utils/filterUtils';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useCurrency, useAuth, useBranch } from '../context';
import { useRegion } from '../context/RegionContext';
import { getPlanLimit } from '../utils/subscriptionUtils';
import { isInvoiceOnlyUser } from '../utils/permissions';
import { isProductWeighted, checkIsMainBranch, QUICK_WEIGHT_PRESETS } from '../utils/weightBillingHelper';
import { playPosBeep, parseBarcodeOrQr, findProductByBarcodeOrQr } from '../utils/barcodeScannerHelper';
import EinvoiceQrBlock from '../components/compliance/EinvoiceQrBlock';
import { 
    FileText, 
    Plus, 
    ArrowLeft,
    Search, 
    Filter, 
    Edit2, 
    Trash2, 
    AlertTriangle,
    CheckCircle2,
    Clock,
    X,
    Loader2,
    Download,
    Receipt,
    User,
    Mail,
    Calendar,
    IndianRupee,
    TrendingUp,
    Printer,
    Share2,
    History,
    Tag,
    LayoutTemplate,
    Settings,
    Check,
    Eye,
    ShoppingCart,
    RotateCcw,
    Truck,
    ShieldCheck,
    FileSpreadsheet,
    Package,
    Wrench,
    Globe,
    Info,
    Warehouse,
    Award,
    AlertCircle,
    Activity,
    Smartphone,
    Zap,
    Copy,
    QrCode,
    Store,
    RefreshCw
} from 'lucide-react';
import { complianceService } from '../services/complianceService';
import { validateEmail, validateGstin, validatePhone, validatePan } from '../utils/validationRules';
import { 
    billingService, 
    inventoryService, 
    crmService, 
    profileService, 
    productsService,
    settingsService,
    returnsService,
    purchasesService,
    suppliersService,
    warehouseService,
    gstService,
    splitExpenseService
} from '../services';
import { caService } from '../services/caService';
import { paymentsStore } from '../lib/paymentsStore';
import { InvoiceTemplates } from '../components/InvoiceTemplates';
import '../App.css';
import { customConfirm } from '../utils/customConfirm';
import FilterableTableHead from '../components/FilterableTableHead';
import { downloadRecordsAsCsv } from '../utils/csvHelper';
import CsvBulkImportModal from '../components/common/CsvBulkImportModal';
import BusinessSalesOrders from './BusinessSalesOrders';

// Helper function to sanitize and ensure all PDF URLs start with https://
const getSafePdfUrl = (url) => {
  if (!url) return "#";
  const trimmed = String(url).trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
};

// 2-digit GST state code to state name mapping for auto-selection
const GST_STATE_MAP = {
  "01": "01-Jammu and Kashmir",
  "02": "02-Himachal Pradesh",
  "03": "03-Punjab",
  "04": "04-Chandigarh",
  "05": "05-Uttarakhand",
  "06": "06-Haryana",
  "07": "07-Delhi",
  "08": "08-Rajasthan",
  "09": "09-Uttar Pradesh",
  "10": "10-Bihar",
  "11": "11-Sikkim",
  "12": "12-Arunachal Pradesh",
  "13": "13-Nagaland",
  "14": "14-Manipur",
  "15": "15-Mizoram",
  "16": "16-Tripura",
  "17": "17-Meghalaya",
  "18": "18-Assam",
  "19": "19-West Bengal",
  "20": "20-Jharkhand",
  "21": "21-Odisha",
  "22": "22-Chhattisgarh",
  "23": "23-Madhya Pradesh",
  "24": "24-Gujarat",
  "26": "26-Dadra & Nagar Haveli & Daman & Diu",
  "27": "27-Maharashtra",
  "29": "29-Karnataka",
  "30": "30-Goa",
  "31": "31-Lakshadweep",
  "32": "32-Kerala",
  "33": "33-Tamil Nadu",
  "34": "34-Puducherry",
  "35": "35-Andaman & Nicobar",
  "36": "36-Telangana",
  "37": "37-Andhra Pradesh",
  "38": "38-Ladakh"
};

const DEFAULT_DROPDOWNS = {
    invoiceTypes: ['GST', 'Non-GST', 'Quotation', 'Proforma Invoice'],
    invoiceStatuses: ['Draft', 'Unpaid', 'Paid', 'Overdue'],
    paymentModes: ['Cash', 'UPI', 'Bank', 'Credit'],
    terms: ['Due on Receipt', 'Net 15 Days', 'Net 30 Days', 'Net 60 Days'],
    units: ['Pcs', 'Kg', 'Mtr', 'Box', 'Nos'],
    gstRates: ['0%', '5%', '12%', '18%', '28%'],
    discountTypes: ['Percentage', 'Flat Amount']
};

const getDaysFromTerms = (termText) => {
    if (!termText) return 0;
    if (termText.toLowerCase().includes('receipt')) return 0;
    const match = termText.match(/\d+/);
    return match ? parseInt(match[0], 10) : 0;
};

const INITIAL_BILLING_DELIVERIES = [];

const INITIAL_BILLING_STAFF = [
    { staff_id: 'STF-05', name: 'Satish Yadav', vehicle: 'MH-12-QB-8821', mobile: '+91 98234 56789', status: 'On Delivery', avg_time: '48 mins', delivery_success_rate: 96 },
    { staff_id: 'STF-02', name: 'Rajesh Patil', vehicle: 'MH-14-EU-4592', mobile: '+91 91234 56711', status: 'Available', avg_time: '42 mins', delivery_success_rate: 98 }
];

const BusinessBilling = ({ standaloneCreateMode = false }) => {
    const navigate = useNavigate();
    const { currency, formatCurrency } = useCurrency();
    const { isEU, taxLabel } = useRegion();
    const { selectedPlan, user } = useAuth();
    const activePlan = selectedPlan || user?.tier || 'Free Plan';
    const invoiceLimit = getPlanLimit(activePlan, 'invoicesPerYear');
    const { selectedBranch } = useBranch();
    const isMainBranch = React.useMemo(() => {
        return checkIsMainBranch(user, selectedBranch);
    }, [user, selectedBranch]);
    const isInvoiceOnly = isInvoiceOnlyUser(user);
    const isStarterPlan = (selectedPlan || user?.tier) === 'Starter Plan';
    const queryClient = useQueryClient();
    const [searchTerm, setSearchTerm] = useState('');
    const [colFilters, setColFilters] = React.useState({});
    const [statusFilter, setStatusFilter] = useState('All');
    const [dateFilter, setDateFilter] = useState('');
    const [isSalesImportOpen, setIsSalesImportOpen] = useState(false);
    const [isSalesExporting, setIsSalesExporting] = useState(false);

    const ALL_SALES_EXPORT_COLUMNS = [
        'id', 'user_id', 'invoice_number', 'client_name', 'client_email', 'amount', 'status',
        'due_date', 'items', 'client_gstin', 'billing_address', 'shipping_address',
        'tax_amount', 'total_amount', 'paid_amount', 'due_amount', 'bank_account_id',
        'discount_amount', 'round_off', 'payment_mode', 'invoice_type', 'tax_type',
        'sendToCustomerHistory', 'sendPurchaseHistoryToCustomer', 'customer_id',
        'existing_loyalty_points', 'loyalty_points_earned', 'loyalty_points_redeemed',
        'loyalty_discount_amount', 'remaining_loyalty_points', 'notes',
        'supplier_confirmation_status', 'confirmed_at', 'supplier_response_type',
        'supplier_status_message', 'expected_available_date', 'supplier_response_items',
        'AckNo', 'AckDt', 'Irn', 'SignedQRCode', 'branch_id', 'branch_name',
        'shop_name', 'shop_address', 'shop_phone', 'shop_email', 'shop_gstin',
        'store_credit_redeemed', 'showroom_promo_id', 'showroom_promo_name', 'showroom_promo_discount',
        'created_at', 'updated_at'
    ];

    const SALES_SYSTEM_FIELDS = [
        { key: 'client_name', label: 'Client / Customer Name *', required: true, synonyms: ['client_name', 'customer_name', 'client name', 'customer name', 'client', 'customer'] },
        { key: 'invoice_number', label: 'Invoice Number', synonyms: ['invoice_number', 'invoice no', 'invoice #', 'bill no'] },
        { key: 'client_email', label: 'Client Email', synonyms: ['client_email', 'email', 'customer_email'] },
        { key: 'client_gstin', label: 'Client GSTIN', synonyms: ['client_gstin', 'gstin', 'customer_gstin'] },
        { key: 'status', label: 'Status', synonyms: ['status'] },
        { key: 'due_date', label: 'Due Date', synonyms: ['due_date', 'due date'] },
        { key: 'amount', label: 'Taxable Amount', type: 'number', defaultNum: 0, synonyms: ['amount', 'subtotal', 'taxable_amount'] },
        { key: 'tax_amount', label: 'Tax Amount', type: 'number', defaultNum: 0, synonyms: ['tax_amount', 'tax', 'gst'] },
        { key: 'discount_amount', label: 'Discount Amount', type: 'number', defaultNum: 0, synonyms: ['discount_amount', 'discount'] },
        { key: 'round_off', label: 'Round Off', type: 'number', defaultNum: 0, synonyms: ['round_off', 'round off'] },
        { key: 'total_amount', label: 'Total Amount', type: 'number', defaultNum: 0, synonyms: ['total_amount', 'grand_total', 'total'] },
        { key: 'paid_amount', label: 'Paid Amount', type: 'number', defaultNum: 0, synonyms: ['paid_amount', 'paid'] },
        { key: 'due_amount', label: 'Due Amount', type: 'number', defaultNum: 0, synonyms: ['due_amount', 'due', 'balance'] },
        { key: 'payment_mode', label: 'Payment Mode', synonyms: ['payment_mode', 'payment mode'] },
        { key: 'bank_account_id', label: 'Bank Account ID', synonyms: ['bank_account_id', 'bank account'] },
        { key: 'invoice_type', label: 'Invoice Type', synonyms: ['invoice_type', 'invoice type'] },
        { key: 'tax_type', label: 'Tax Type', synonyms: ['tax_type', 'tax type'] },
        { key: 'billing_address', label: 'Billing Address', synonyms: ['billing_address', 'billing address'] },
        { key: 'shipping_address', label: 'Shipping Address', synonyms: ['shipping_address', 'shipping address'] },
        { key: 'customer_id', label: 'Customer ID', type: 'int', synonyms: ['customer_id'] },
        { key: 'notes', label: 'Notes', synonyms: ['notes', 'note'] },
        { key: 'items', label: 'Line Items (JSON)', synonyms: ['items', 'line items'] },
        { key: 'sendToCustomerHistory', label: 'Send To Customer History', type: 'int', synonyms: ['sendtocustomerhistory'] },
        { key: 'sendPurchaseHistoryToCustomer', label: 'Send Purchase History', type: 'int', synonyms: ['sendpurchasehistorytocustomer'] },
        { key: 'existing_loyalty_points', label: 'Existing Loyalty Points', type: 'number', synonyms: ['existing_loyalty_points'] },
        { key: 'loyalty_points_earned', label: 'Loyalty Points Earned', type: 'number', synonyms: ['loyalty_points_earned'] },
        { key: 'loyalty_points_redeemed', label: 'Loyalty Points Redeemed', type: 'number', synonyms: ['loyalty_points_redeemed'] },
        { key: 'loyalty_discount_amount', label: 'Loyalty Discount Amount', type: 'number', synonyms: ['loyalty_discount_amount'] },
        { key: 'remaining_loyalty_points', label: 'Remaining Loyalty Points', type: 'number', synonyms: ['remaining_loyalty_points'] },
        { key: 'store_credit_redeemed', label: 'Store Credit Redeemed', type: 'number', synonyms: ['store_credit_redeemed'] },
        { key: 'branch_id', label: 'Branch ID', type: 'int', synonyms: ['branch_id'] },
        { key: 'branch_name', label: 'Branch Name', synonyms: ['branch_name'] },
        { key: 'shop_name', label: 'Shop Name', synonyms: ['shop_name'] },
        { key: 'shop_address', label: 'Shop Address', synonyms: ['shop_address'] },
        { key: 'shop_phone', label: 'Shop Phone', synonyms: ['shop_phone'] },
        { key: 'shop_email', label: 'Shop Email', synonyms: ['shop_email'] },
        { key: 'shop_gstin', label: 'Shop GSTIN', synonyms: ['shop_gstin'] },
        { key: 'AckNo', label: 'Ack No', synonyms: ['ackno'] },
        { key: 'AckDt', label: 'Ack Date', synonyms: ['ackdt'] },
        { key: 'Irn', label: 'IRN', synonyms: ['irn'] },
        { key: 'SignedQRCode', label: 'Signed QR Code', synonyms: ['signedqrcode'] },
        { key: 'showroom_promo_id', label: 'Showroom Promo ID', type: 'int', synonyms: ['showroom_promo_id'] },
        { key: 'showroom_promo_name', label: 'Showroom Promo Name', synonyms: ['showroom_promo_name'] },
        { key: 'showroom_promo_discount', label: 'Showroom Promo Discount', type: 'number', synonyms: ['showroom_promo_discount'] }
    ];

    const salesImportMutation = useMutation({
        mutationFn: (data) => billingService.importBilling(data),
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['billing'] });
            alert(res?.message || 'Sales invoices imported successfully!');
        },
        onError: (err) => {
            alert(err?.response?.data?.message || err?.message || 'Failed to import sales invoices.');
        }
    });

    const handleDownloadSales = async () => {
        try {
            setIsSalesExporting(true);
            const exported = await billingService.exportBilling().catch(() => null);
            let rows = Array.isArray(exported)
                ? exported
                : (Array.isArray(exported?.data)
                    ? exported.data
                    : (Array.isArray(exported?.invoices) ? exported.invoices : []));
            if (rows.length === 0 && Array.isArray(safeInvoices) && safeInvoices.length > 0) {
                rows = safeInvoices;
            }
            if (rows.length === 0) {
                alert('No sales invoices found in your database to download.');
                return;
            }
            downloadRecordsAsCsv(rows, ALL_SALES_EXPORT_COLUMNS, 'cliks_sales_invoices_db');
        } catch (err) {
            console.error('Sales export failed:', err);
            alert(err?.response?.data?.message || err?.message || 'Failed to download sales invoices.');
        } finally {
            setIsSalesExporting(false);
        }
    };
    const [isModalOpen, setIsModalOpen] = useState(Boolean(standaloneCreateMode));
    React.useEffect(() => {
        if (standaloneCreateMode) {
            setIsModalOpen(true);
        }
    }, [standaloneCreateMode]);
    const [editingInvoice, setEditingInvoice] = useState(null);
    const [isPrinting, setIsPrinting] = useState(false);
    const [printData, setPrintData] = useState(null);
    const [selectedHistoryInvoice, setSelectedHistoryInvoice] = useState(null);
    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
    const [historyPayments, setHistoryPayments] = useState([]);
    const [isRecordingPayment, setIsRecordingPayment] = useState(false);
    const [recordPaymentAmount, setRecordPaymentAmount] = useState('');
    const [recordPaymentMethod, setRecordPaymentMethod] = useState('Cash');
    const [isSubmittingHistoryPayment, setIsSubmittingHistoryPayment] = useState(false);
    const [selectedCustomerObject, setSelectedCustomerObject] = useState(null);
    const [fetchedLoyaltyCustomer, setFetchedLoyaltyCustomer] = useState(null);
    const [activeTemplate, setActiveTemplate] = useState('premium_corporate'); // standard, premium_corporate, modern, minimal
    const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);
    const [viewingInvoice, setViewingInvoice] = useState(null); // New state for Viewing full invoice on screen
    const [showLivePreview, setShowLivePreview] = useState(false); // State for split-pane preview during creation
    const [generatingIrnId, setGeneratingIrnId] = useState(null);
    const barcodeInputRef = React.useRef(null);

    const [pendingIrnTxMap, setPendingIrnTxMap] = useState({});

    const handleGenerateIRN = async (invoice) => {
        if (!invoice) return;
        const invKey = invoice.id || invoice.invoice_number;
        setGeneratingIrnId(invKey);
        try {
            const res = await complianceService.generateIrnIdempotent({
                invoice_id: invoice.id,
                supply_type: invoice.supply_type || invoice.invoice_type || 'B2B',
                document_type: invoice.document_type || 'INV',
                environment: 'sandbox'
            });
            const tx = res?.transaction || res || {};
            const ackNo = tx.ack_no || tx.AckNo;
            const irn = tx.irn || tx.Irn;
            const ackDt = tx.ack_date || tx.AckDt;
            const qr = tx.signed_qr || tx.SignedQRCode;

            queryClient.invalidateQueries({ queryKey: ['invoices'] });

            if (viewingInvoice && (viewingInvoice.id === invoice.id || viewingInvoice.invoice_number === invoice.invoice_number)) {
                setViewingInvoice(prev => ({
                    ...prev,
                    AckNo: ackNo,
                    ack_no: ackNo,
                    AckDt: ackDt,
                    ack_dt: ackDt,
                    Irn: irn,
                    irn: irn,
                    SignedQRCode: qr,
                    signed_qr_code: qr,
                    einvoice_status: tx.status || 'GENERATED',
                    einvoice_transaction_id: tx.id || prev?.einvoice_transaction_id,
                    status: 'IRN Active'
                }));
            }
            alert(`✅ E-Invoice IRN Generated Successfully!\n\nIRN: ${irn}\nAck No: ${ackNo}\nAck Date: ${ackDt}`);
        } catch (err) {
            const errCode = err?.response?.data?.error?.code;
            const errMsg = err?.response?.data?.error?.message || err.message || 'Masters India Verification Error';
            if (errCode === 'EINVOICE_TIMEOUT_PENDING' || errCode === 'EINVOICE_IN_PROGRESS') {
                setViewingInvoice(prev => prev ? ({ ...prev, einvoice_status: 'PENDING' }) : prev);
            }
            console.error('Failed to generate IRN:', err);
            alert(`⚠️ ${errMsg}`);
        } finally {
            setGeneratingIrnId(null);
        }
    };

    const handleCancelIrn = async (invoice) => {
        const txId = invoice?.einvoice_transaction_id;
        if (!txId) {
            alert('IRN transaction ID is required to cancel via compliance API.');
            return;
        }
        if (!window.confirm('Cancel this IRN? Note: If an e-Way Bill is active, cancel the e-Way Bill first. Cancelled invoice numbers cannot be reused.')) {
            return;
        }
        try {
            const res = await complianceService.cancelIrn(txId, { cancel_reason: '1', cancel_remarks: 'Cancelled by user' });
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            setViewingInvoice(prev => prev ? ({ ...prev, einvoice_status: 'CANCELLED', status: 'IRN Cancelled' }) : prev);
            alert(`IRN cancelled (${res?.transaction?.cancelled_at || 'Done'}). Do not reuse this invoice number.`);
        } catch (err) {
            alert(`⚠️ ${err?.response?.data?.error?.message || err.message || 'Failed to cancel IRN'}`);
        }
    };

    const handleResolvePendingIrn = async (invoice) => {
        if (!invoice) return;
        const txId = invoice.einvoice_transaction_id || pendingIrnTxMap[invoice.id];
        if (!txId) {
            alert('No pending IRN transaction ID found for this invoice.');
            return;
        }
        const invKey = invoice.id || invoice.invoice_number;
        setGeneratingIrnId(invKey);
        try {
            const res = await complianceService.resolvePendingIrn(txId);
            const tx = res?.transaction || {};
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            setViewingInvoice(prev => prev ? ({
                ...prev,
                einvoice_status: tx.status,
                Irn: tx.irn || prev.Irn,
                irn: tx.irn || prev.irn,
                AckNo: tx.ack_no || prev.AckNo,
                ack_no: tx.ack_no || prev.ack_no,
                AckDt: tx.ack_date || prev.AckDt,
                ack_date: tx.ack_date || prev.ack_date,
                SignedQRCode: tx.signed_qr || prev.SignedQRCode,
                status: tx.status === 'GENERATED' ? 'IRN Active' : prev.status
            }) : prev);
            alert(tx.status === 'GENERATED'
                ? `✅ Pending IRN recovered!\n\nIRN: ${tx.irn}`
                : `Status resolved as ${tx.status}: ${tx.error_message || ''}`);
        } catch (err) {
            alert(`⚠️ ${err?.response?.data?.error?.message || err.message || 'Still pending'}`);
        } finally {
            setGeneratingIrnId(null);
        }
    };

    // Logistics & Delivery State for Delivery Challan tab
    const [billingDeliveries, setBillingDeliveries] = useState(() => {
        const local = localStorage.getItem('cliks_deliveries');
        if (local) {
            try {
                const parsed = JSON.parse(local);
                if (Array.isArray(parsed)) {
                    const dummyIds = new Set(['DLV-401', 'DLV-402', 'DLV-403', 'DLV-404']);
                    const dummyChallans = new Set(['CHL-2026-4402', 'CHL-2026-4403', 'CHL-2026-4390', 'CHL-2026-4420']);
                    const dummyNames = new Set(['Aman Deep', 'Megha Sharma', 'Rahul Varma', 'Snehal Deshmukh']);
                    const cleaned = parsed.filter(d => !dummyIds.has(d.delivery_id) && !dummyChallans.has(d.challan_number) && !dummyNames.has(d.customer_name));
                    localStorage.setItem('cliks_deliveries', JSON.stringify(cleaned));
                    return cleaned;
                }
            } catch(e) {}
        }
        return [];
    });
    const [deliverySubTab, setDeliverySubTab] = useState('shipments'); // 'shipments' | 'challans' | 'staff' | 'returns'
    const [deliverySearch, setDeliverySearch] = useState('');
    const [deliveryStatusFilter, setDeliveryStatusFilter] = useState('All');
    const [selectedChallanConfirm, setSelectedChallanConfirm] = useState(null);
    const [confirmOtp, setConfirmOtp] = useState('');
    const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
    const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);

    // Dynamic Delivery Staff & Drivers State
    const [deliveryStaff, setDeliveryStaff] = useState(() => {
        try {
            const local = localStorage.getItem('cliks_delivery_drivers');
            if (local) {
                const parsed = JSON.parse(local);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (_) {}
        return [];
    });
    const [isDriverModalOpen, setIsDriverModalOpen] = useState(false);
    const [editingDriver, setEditingDriver] = useState(null);
    const [driverFormData, setDriverFormData] = useState({
        name: '',
        vehicle_number: '',
        vehicle_type: 'Van',
        mobile: '',
        status: 'Available'
    });

    // Sync delivery challans and drivers from server on mount
    React.useEffect(() => {
        let isMounted = true;
        complianceService.getDeliveryChallans()
            .then(serverDeliveries => {
                if (!isMounted || !Array.isArray(serverDeliveries) || serverDeliveries.length === 0) return;
                setBillingDeliveries(prev => {
                    const existingMap = new Map((prev || []).map(d => [d.delivery_id || d.challan_number, d]));
                    serverDeliveries.forEach(s => {
                        const key = s.delivery_id || s.challan_number;
                        existingMap.set(key, { ...existingMap.get(key), ...s });
                    });
                    const merged = Array.from(existingMap.values());
                    try { localStorage.setItem('cliks_deliveries', JSON.stringify(merged)); } catch (_) {}
                    return merged;
                });
            })
            .catch(err => {
                console.warn('[Compliance] Could not fetch server challans:', err.message);
            });

        complianceService.getDrivers()
            .then(serverDrivers => {
                if (!isMounted || !Array.isArray(serverDrivers)) return;
                setDeliveryStaff(serverDrivers);
                try {
                    localStorage.setItem('cliks_delivery_drivers', JSON.stringify(serverDrivers));
                } catch (_) {}
            })
            .catch(err => {
                console.warn('[Compliance] Could not fetch server drivers:', err.message);
            });

        return () => { isMounted = false; };
    }, []);

    const handleSaveDriver = async (e) => {
        e.preventDefault();
        const cleanName = driverFormData.name.trim();
        const cleanVehicle = driverFormData.vehicle_number.trim();
        const cleanMobile = driverFormData.mobile.trim();
        if (!cleanName) {
            alert('Please enter driver name');
            return;
        }
        if (!cleanVehicle) {
            alert('Please enter vehicle number');
            return;
        }

        try {
            if (editingDriver) {
                await complianceService.updateDriver(editingDriver.id || editingDriver.staff_id, {
                    name: cleanName,
                    vehicle_number: cleanVehicle,
                    vehicle: cleanVehicle,
                    vehicle_type: driverFormData.vehicle_type,
                    mobile: cleanMobile,
                    status: driverFormData.status
                });
                const newList = deliveryStaff.map(d => (d.id === editingDriver.id || d.staff_id === editingDriver.staff_id) ? { ...d, ...driverFormData, name: cleanName, vehicle_number: cleanVehicle, vehicle: cleanVehicle, mobile: cleanMobile } : d);
                setDeliveryStaff(newList);
                try { localStorage.setItem('cliks_delivery_drivers', JSON.stringify(newList)); } catch (_) {}
                alert('Driver details updated successfully!');
            } else {
                const created = await complianceService.addDriver({
                    name: cleanName,
                    vehicle_number: cleanVehicle,
                    vehicle: cleanVehicle,
                    vehicle_type: driverFormData.vehicle_type,
                    mobile: cleanMobile || 'N/A',
                    status: driverFormData.status || 'Available'
                });
                const newDriverObj = created?.data || created || {
                    id: Date.now(),
                    staff_id: `DRV-${String(deliveryStaff.length + 1).padStart(2, '0')}`,
                    name: cleanName,
                    vehicle: cleanVehicle,
                    vehicle_number: cleanVehicle,
                    vehicle_type: driverFormData.vehicle_type,
                    mobile: cleanMobile || 'N/A',
                    status: driverFormData.status || 'Available',
                    avg_time: '45 mins',
                    delivery_success_rate: 100
                };
                const newList = [newDriverObj, ...deliveryStaff];
                setDeliveryStaff(newList);
                try { localStorage.setItem('cliks_delivery_drivers', JSON.stringify(newList)); } catch (_) {}
                alert(`Driver ${cleanName} added successfully!`);
            }
            setIsDriverModalOpen(false);
            setEditingDriver(null);
            setDriverFormData({ name: '', vehicle_number: '', vehicle_type: 'Van', mobile: '', status: 'Available' });
        } catch (err) {
            console.error('Failed to save driver:', err);
            const fallbackId = editingDriver ? (editingDriver.id || editingDriver.staff_id) : `DRV-${String(deliveryStaff.length + 1).padStart(2, '0')}`;
            const fallbackDriver = {
                id: fallbackId,
                staff_id: fallbackId,
                name: cleanName,
                vehicle: cleanVehicle,
                vehicle_number: cleanVehicle,
                vehicle_type: driverFormData.vehicle_type,
                mobile: cleanMobile || 'N/A',
                status: driverFormData.status || 'Available',
                avg_time: editingDriver?.avg_time || '45 mins',
                delivery_success_rate: editingDriver?.delivery_success_rate || 100
            };
            const newList = editingDriver
                ? deliveryStaff.map(d => (d.id === fallbackId || d.staff_id === fallbackId) ? fallbackDriver : d)
                : [fallbackDriver, ...deliveryStaff];
            setDeliveryStaff(newList);
            try { localStorage.setItem('cliks_delivery_drivers', JSON.stringify(newList)); } catch (_) {}
            setIsDriverModalOpen(false);
            setEditingDriver(null);
            setDriverFormData({ name: '', vehicle_number: '', vehicle_type: 'Van', mobile: '', status: 'Available' });
            alert(editingDriver ? 'Driver updated successfully!' : `Driver ${cleanName} added successfully!`);
        }
    };

    const handleDeleteDriver = async (driverId, driverName) => {
        if (!confirm(`Are you sure you want to remove driver ${driverName}?`)) return;
        try {
            await complianceService.deleteDriver(driverId);
        } catch (err) {
            console.warn('Driver deletion error:', err.message);
        }
        const newList = deliveryStaff.filter(d => d.id !== driverId && d.staff_id !== driverId);
        setDeliveryStaff(newList);
        try { localStorage.setItem('cliks_delivery_drivers', JSON.stringify(newList)); } catch (_) {}
        alert(`Driver ${driverName} removed.`);
    };

    const handleToggleDriverStatus = async (stf) => {
        const nextStatus = stf.status === 'Available' ? 'On Delivery' : (stf.status === 'On Delivery' ? 'Off Duty' : 'Available');
        try {
            await complianceService.updateDriver(stf.id || stf.staff_id, { status: nextStatus });
        } catch (_) {}
        const newList = deliveryStaff.map(d => (d.id === stf.id || d.staff_id === stf.staff_id) ? { ...d, status: nextStatus } : d);
        setDeliveryStaff(newList);
        try { localStorage.setItem('cliks_delivery_drivers', JSON.stringify(newList)); } catch (_) {}
    };

    // Form state for creating and dispatching a new shipment / delivery challan
    const [dispatchFormData, setDispatchFormData] = useState({
        delivery_number: 'CLIKS/DEL/26/101',
        delivery_status: 'Packed',
        delivery_date: new Date().toISOString().split('T')[0],
        shipment_id: 'SHP-8801',
        tracking_number: `TRK${Math.floor(100000000 + Math.random() * 900000000)}`,
        courier_name: 'CLIKS Logistics',
        dispatch_date: '',
        estimated_delivery_date: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
        delivery_staff_id: '',
        driver_name: '',
        vehicle_number: '',
        contact_number: '',
        customer_name: '',
        shipping_address: '',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '',
        package_count: 1,
        package_weight: 1.0,
        warehouse_id: 'WH-MAIN-01',
        dispatch_by: 'Kiran Mane',
        challan_number: 'CHL-2026-1001',
        challan_type: 'GST',
        challan_date: new Date().toISOString().split('T')[0],
        linked_invoice_id: '',
        packaging_notes: '',
        otp_code: Math.floor(1000 + Math.random() * 9000).toString(),
    });

    const resetDispatchForm = () => {
        const nextCount = (billingDeliveries?.length || 0) + 1;
        setDispatchFormData({
            delivery_number: `CLIKS/DEL/26/${100 + nextCount}`,
            delivery_status: 'Packed',
            delivery_date: new Date().toISOString().split('T')[0],
            shipment_id: `SHP-${8800 + nextCount}`,
            tracking_number: `TRK${Math.floor(100000000 + Math.random() * 900000000)}`,
            courier_name: 'CLIKS Logistics',
            dispatch_date: '',
            estimated_delivery_date: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
            delivery_staff_id: '',
            driver_name: '',
            vehicle_number: '',
            contact_number: '',
            customer_name: '',
            shipping_address: '',
            city: 'Pune',
            state: 'Maharashtra',
            pincode: '',
            package_count: 1,
            package_weight: 1.0,
            warehouse_id: 'WH-MAIN-01',
            dispatch_by: 'Kiran Mane',
            challan_number: `CHL-2026-${1000 + nextCount}`,
            challan_type: 'GST',
            challan_date: new Date().toISOString().split('T')[0],
            linked_invoice_id: '',
            packaging_notes: '',
            otp_code: Math.floor(1000 + Math.random() * 9000).toString(),
        });
    };

    const handleSelectInvoiceForDispatch = (invId) => {
        const found = (invoices || []).find(inv => String(inv.id) === String(invId) || String(inv.invoice_number) === String(invId));
        if (found) {
            let itemCount = 1;
            try {
                if (Array.isArray(found.items)) itemCount = found.items.length;
                else if (typeof found.items === 'string') itemCount = JSON.parse(found.items || '[]').length;
            } catch (e) {}
            setDispatchFormData(prev => ({
                ...prev,
                linked_invoice_id: found.invoice_number || `INV-${found.id}`,
                customer_name: found.client_name || prev.customer_name,
                shipping_address: found.shipping_address || found.billing_address || prev.shipping_address,
                challan_type: found.invoice_type === 'Non-GST' ? 'Non-GST' : 'GST',
                package_count: itemCount > 0 ? itemCount : 1,
                city: found.city || prev.city || 'Pune',
                state: found.state || prev.state || 'Maharashtra',
                pincode: found.pincode || prev.pincode || ''
            }));
        } else {
            setDispatchFormData(prev => ({ ...prev, linked_invoice_id: '' }));
        }
    };

    const handleSelectStaffForDispatch = (staffId) => {
        if (staffId === '__ADD_NEW__') {
            setEditingDriver(null);
            setDriverFormData({ name: '', vehicle_number: '', vehicle_type: 'Van', mobile: '', status: 'Available' });
            setIsDriverModalOpen(true);
            return;
        }
        const stf = deliveryStaff.find(s => String(s.staff_id || s.id) === String(staffId) || String(s.driver_id) === String(staffId));
        if (stf) {
            setDispatchFormData(prev => ({
                ...prev,
                delivery_staff_id: staffId,
                driver_name: stf.name,
                vehicle_number: stf.vehicle || stf.vehicle_number,
                contact_number: stf.mobile
            }));
        } else {
            setDispatchFormData(prev => ({
                ...prev,
                delivery_staff_id: '',
                driver_name: '',
                vehicle_number: '',
                contact_number: ''
            }));
        }
    };

    const handleCreateDispatch = async (e) => {
        e.preventDefault();
        if (!dispatchFormData.customer_name?.trim()) {
            alert('Please enter or select a customer name for the dispatch.');
            return;
        }

        const newDlv = {
            ...dispatchFormData,
            delivery_id: `DLV-${500 + billingDeliveries.length + 1}`,
            stock_reserved: true,
            dispatch_status: dispatchFormData.delivery_status === 'Packed' ? 'pending' : 'dispatched',
            dispatch_date: dispatchFormData.delivery_status !== 'Packed' ? new Date().toISOString().slice(0, 10) + ' 10:00 AM' : '',
            customer_signature: '',
            delivery_photo: '',
            delivery_feedback: 0,
            pickup_request_id: '',
            pickup_status: '',
            failed_delivery_reason: '',
            reverse_logistics_status: ''
        };

        try {
            const saved = await complianceService.createDeliveryChallan(newDlv);
            if (saved && (saved.challan_number || saved.delivery_number)) {
                Object.assign(newDlv, saved);
            }
        } catch (serverErr) {
            console.warn('[Compliance] Server save delivery challan fallback:', serverErr.message);
        }

        const updated = [newDlv, ...billingDeliveries];
        setBillingDeliveries(updated);
        try {
            localStorage.setItem('cliks_deliveries', JSON.stringify(updated));
        } catch (err) {}

        setIsDispatchModalOpen(false);
        resetDispatchForm();
        alert(`Dispatch Shipment created! Delivery Ref: ${newDlv.delivery_number} under Challan #${newDlv.challan_number}`);
    };

    const deliveryStats = React.useMemo(() => {
        const total = billingDeliveries.length;
        const delivered = billingDeliveries.filter(d => d.delivery_status === 'Delivered').length;
        const failed = billingDeliveries.filter(d => d.delivery_status === 'Failed Attempt').length;
        const ongoing = billingDeliveries.filter(d => ['Out For Delivery', 'Packed', 'Dispatched', 'In Transit'].includes(d.delivery_status)).length;
        const rate = total > 0 ? Math.round((delivered / total) * 100) : 0;

        return {
            successRate: total > 0 ? `${rate}%` : '0%',
            avgSpeed: total > 0 ? '52 mins' : '--',
            failedCount: failed,
            ongoingCount: ongoing
        };
    }, [billingDeliveries]);

    const filteredDeliveries = React.useMemo(() => {
        return billingDeliveries.filter((dlv) => {
            const matchesSearch = !deliverySearch || 
                (dlv.customer_name && dlv.customer_name.toLowerCase().includes(deliverySearch.toLowerCase())) ||
                (dlv.delivery_number && dlv.delivery_number.toLowerCase().includes(deliverySearch.toLowerCase())) ||
                (dlv.city && dlv.city.toLowerCase().includes(deliverySearch.toLowerCase())) ||
                (dlv.driver_name && dlv.driver_name.toLowerCase().includes(deliverySearch.toLowerCase())) ||
                (dlv.tracking_number && dlv.tracking_number.toLowerCase().includes(deliverySearch.toLowerCase())) ||
                (dlv.challan_number && dlv.challan_number.toLowerCase().includes(deliverySearch.toLowerCase()));
            
            const matchesStatus = deliveryStatusFilter === 'All' || dlv.delivery_status === deliveryStatusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [billingDeliveries, deliverySearch, deliveryStatusFilter]);

    // Supplier View Modal states for B2B Purchase Request confirmation
    const [isSupplierViewModalOpen, setIsSupplierViewModalOpen] = useState(false);
    const [supplierViewPO, setSupplierViewPO] = useState(null);
    const [isConfirmingPO, setIsConfirmingPO] = useState(false);
    const [supplierResponseMode, setSupplierResponseMode] = useState('CONFIRMED'); // 'CONFIRMED' | 'PARTIALLY_AVAILABLE' | 'NOT_AVAILABLE' | 'AVAILABLE_LATER'
    const [expectedAvailableDate, setExpectedAvailableDate] = useState('');
    const [itemAvailableQtys, setItemAvailableQtys] = useState({});

    const handleOpenSupplierView = (invoice) => {
        const items = typeof invoice.items === 'string' ? JSON.parse(invoice.items || '[]') : (invoice.items || []);
        const parsedItems = items.map((it, idx) => ({
            id: it.id,
            product_name: it.product_name || it.name || it.description || 'Product',
            quantity: it.quantity || it.qty || 1,
            available_quantity: it.available_quantity !== undefined && it.available_quantity !== null ? it.available_quantity : (it.quantity || it.qty || 1),
            primary_unit: it.primary_unit || it.unit || 'pcs',
            purchase_price: it.purchase_price || it.price || it.unit_cost || 0
        }));

        const initialQtys = {};
        parsedItems.forEach((it, idx) => {
            initialQtys[idx] = it.available_quantity;
        });
        setItemAvailableQtys(initialQtys);
        setSupplierResponseMode('CONFIRMED');
        setExpectedAvailableDate(invoice.expected_available_date || '');

        const currentStatus = invoice.supplier_confirmation_status || invoice.supplier_response_type || invoice.status || 'PENDING SUPPLIER CONFIRMATION';

        const poData = {
            id: invoice.id,
            purchase_id: invoice.id,
            purchase_number: invoice.invoice_number?.replace(/^INV-/, '') || invoice.invoice_number || 'PO-0702',
            dealer_name: invoice.client_name || 'CLIKS Dealer Store',
            supplier_name: businessProfile?.data?.business_name || businessProfile?.business_name || 'gogo tech',
            purchase_date: invoice.due_date || (invoice.created_at ? invoice.created_at.split('T')[0] : '2026-08-19'),
            created_at: invoice.created_at,
            items: parsedItems,
            status: currentStatus,
            supplier_confirmation_status: currentStatus,
            supplier_response_type: invoice.supplier_response_type,
            expected_available_date: invoice.expected_available_date,
            supplier_status_message: invoice.supplier_status_message
        };
        setSupplierViewPO(poData);
        setIsSupplierViewModalOpen(true);
    };

    const handleConfirmPOBySupplier = async (poId, responseTypeOverride) => {
        const mode = responseTypeOverride || supplierResponseMode || 'CONFIRMED';
        setIsConfirmingPO(true);
        try {
            const payloadItems = supplierViewPO.items.map((it, idx) => ({
                ...it,
                available_quantity: mode === 'PARTIALLY_AVAILABLE' ? (parseFloat(itemAvailableQtys[idx]) || 0) : (mode === 'NOT_AVAILABLE' ? 0 : it.quantity),
                item_availability_status: mode
            }));

            let notes = 'Supplier has confirmed your order.';
            if (mode === 'PARTIALLY_AVAILABLE') {
                notes = 'Supplier can provide only a smaller quantity.';
            } else if (mode === 'NOT_AVAILABLE') {
                notes = 'Product not available — Waiting for buyer response.';
            } else if (mode === 'AVAILABLE_LATER') {
                notes = expectedAvailableDate ? `Waiting for supplier — Available on ${expectedAvailableDate}.` : 'Waiting for supplier — Expected to become available later.';
            }

            const payload = {
                response_type: mode,
                expected_available_date: mode === 'AVAILABLE_LATER' ? expectedAvailableDate : null,
                notes,
                items: payloadItems
            };

            const targetId = poId || supplierViewPO?.id || supplierViewPO?.purchase_number || supplierViewPO?.invoice_number;
            await purchasesService.confirmSupplierPurchase(targetId, payload);
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['purchases'] });
            alert('Supplier response saved and order updated successfully!');
            
            if (supplierViewPO) {
                setSupplierViewPO(prev => ({
                    ...prev,
                    status: mode,
                    supplier_confirmation_status: mode,
                    supplier_response_type: mode,
                    expected_available_date: payload.expected_available_date,
                    supplier_status_message: notes,
                    items: payloadItems
                }));
            }
        } catch(err) {
            alert(err.message || 'Failed to record supplier response');
        } finally {
            setIsConfirmingPO(false);
        }
    };

    // Tab Navigation State (Orders List, Sales Returns, Purchase Returns, Warranty Claims, e-Invoice, e-Way)
    const [activeMainTab, setActiveMainTab] = useState(() => {
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const tab = params.get('tab');
            if (tab && ['orders', 'sales_orders', 'sales_returns', 'warranty', 'delivery_challan', 'einvoice', 'eway'].includes(tab)) {
                return tab;
            }
        }
        return 'orders';
    });
    const [isOrderReportsModalOpen, setIsOrderReportsModalOpen] = useState(false);
    const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
    const [returnFormType, setReturnFormType] = useState('sales'); // 'sales', 'purchase', 'warranty'
    const [newReturnData, setNewReturnData] = useState({
        client_name: '',
        invoice_number: '',
        total_amount: '',
        reason: '',
        return_type: 'sales'
    });

    const [selectedReturnItems, setSelectedReturnItems] = useState([]);

    // Fetch Returns & Claims
    const { data: allReturns = [], isLoading: isReturnsLoading } = useQuery({
        queryKey: ['returns'],
        queryFn: () => returnsService.getReturns().catch(() => []),
        refetchOnWindowFocus: false
    });

    const createReturnMutation = useMutation({
        mutationFn: (data) => returnsService.createReturn(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['returns'] });
            alert('Return / Claim record created successfully!');
            setIsReturnModalOpen(false);
            setSelectedReturnItems([]);
            setNewReturnData({ client_name: '', invoice_number: '', total_amount: '', reason: '', return_type: 'sales' });
        },
        onError: (err) => {
            console.error('Failed to create return:', err);
            alert('Could not record return transaction.');
        }
    });

    const [moveWarehouseModalReturn, setMoveWarehouseModalReturn] = useState(null);
    const [selectedWarehouseForMove, setSelectedWarehouseForMove] = useState('');
    const [gotItModalData, setGotItModalData] = useState(null);
    const [selectedClmDetail, setSelectedClmDetail] = useState(null);

    const getFormattedPurchaseDate = (claim) => {
        const rawDate = claim.warranty_start_date || claim.return_date || claim.created_at || claim.purchase_date;
        if (!rawDate) return '28/06/2026';
        try {
            const d = new Date(rawDate);
            if (isNaN(d.getTime())) return '28/06/2026';
            const day = String(d.getDate()).padStart(2, '0');
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const year = d.getFullYear();
            return `${day}/${month}/${year}`;
        } catch (e) {
            return '28/06/2026';
        }
    };

    const getWarrantyPeriodText = (claim) => {
        if (claim.warranty_period) return claim.warranty_period;
        if (claim.period) return claim.period;
        if (claim.reason_code && claim.reason_code.includes('Warranty Period:')) {
            try {
                return claim.reason_code.split('Warranty Period:')[1].split('(')[0].trim();
            } catch (e) {}
        }
        return '2 Years';
    };

    const calculateWarrantyProgress = (claim) => {
        const rawDate = claim.warranty_start_date || claim.return_date || claim.created_at || claim.purchase_date;
        let startDate = new Date('2026-06-28T00:00:00.000Z');
        if (rawDate) {
            const parsed = new Date(rawDate);
            if (!isNaN(parsed.getTime())) {
                startDate = parsed;
            }
        }

        const periodText = getWarrantyPeriodText(claim);
        let totalDays = 730;

        const match = String(periodText).match(/(\d+)\s*(year|yr|month|mo|day|d)s?/i);
        if (match) {
            const num = parseInt(match[1], 10);
            const unit = match[2].toLowerCase();
            if (unit.startsWith('year') || unit.startsWith('yr')) {
                totalDays = num * 365;
            } else if (unit.startsWith('month') || unit.startsWith('mo')) {
                totalDays = num * 30;
            } else if (unit.startsWith('day') || unit.startsWith('d')) {
                totalDays = num;
            }
        }

        const now = new Date();
        const diffTime = Math.max(0, now.getTime() - startDate.getTime());
        let elapsedDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        if (elapsedDays === 0 || isNaN(elapsedDays)) {
            elapsedDays = 56;
        }
        if (elapsedDays > totalDays) {
            elapsedDays = totalDays;
        }

        return {
            elapsedDays,
            totalDays,
            progressText: `${elapsedDays} / ${totalDays} days`
        };
    };

    const assignWarehouseMutation = useMutation({
        mutationFn: ({ returnId, warehouseName, status, targetClaim }) => returnsService.updateReturn(returnId, {
            warehouse_id: warehouseName,
            warehouse_name: warehouseName,
            status: status || 'Done',
            inspection_status: 'Assigned to Warehouse',
            items: targetClaim?.items || moveWarehouseModalReturn?.items || [],
            return_obj: targetClaim || moveWarehouseModalReturn,
            product_name: targetClaim?.product_name || targetClaim?.item_name || targetClaim?.name || moveWarehouseModalReturn?.product_name || moveWarehouseModalReturn?.name,
            return_quantity: targetClaim?.return_quantity || targetClaim?.quantity || moveWarehouseModalReturn?.return_quantity || moveWarehouseModalReturn?.quantity || 1
        }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['returns'] });
            queryClient.invalidateQueries({ queryKey: ['stocks'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['inventory'] });
            queryClient.invalidateQueries({ queryKey: ['warehouses'] });
            queryClient.invalidateQueries({ queryKey: ['warehouseReports'] });
            setMoveWarehouseModalReturn(null);
            setSelectedWarehouseForMove('');
        },
        onError: (err) => {
            alert('Failed to assign warehouse: ' + (err.message || 'Error occurred'));
        }
    });

    const salesReturnsList = React.useMemo(() => {
        return (allReturns || []).filter(r => {
            const isSales = r.return_type === 'sales' || r.type === 'sales' || !r.return_type;
            const matchSearch = (r.client_name || r.customer_name || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
                                (r.invoice_number || r.return_number || '').toLowerCase().includes(searchTerm.toLowerCase());
            const matchStatus = statusFilter === 'All' || 
                (statusFilter.toLowerCase() === 'completed' || statusFilter.toLowerCase() === 'done'
                    ? ((r.status || '').toLowerCase() === 'completed' || (r.status || '').toLowerCase() === 'done')
                    : (r.status || 'Processed').toLowerCase() === statusFilter.toLowerCase());
            const rawDate = r.return_date || r.created_at;
            const returnDateStr = rawDate ? new Date(rawDate).toISOString().split('T')[0] : '';
            const matchDate = !dateFilter || returnDateStr === dateFilter;
            
            return isSales && matchSearch && matchStatus && matchDate;
        });
    }, [allReturns, searchTerm, statusFilter, dateFilter]);

    const purchaseReturnsList = React.useMemo(() => {
        return (allReturns || []).filter(r => {
            const isPurchase = r.return_type === 'purchase' || r.type === 'purchase';
            const matchSearch = (r.supplier_name || r.vendor_name || r.client_name || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
                                (r.bill_number || r.return_number || '').toLowerCase().includes(searchTerm.toLowerCase());
            const matchStatus = statusFilter === 'All' || 
                (statusFilter.toLowerCase() === 'completed' || statusFilter.toLowerCase() === 'done'
                    ? ((r.status || '').toLowerCase() === 'completed' || (r.status || '').toLowerCase() === 'done')
                    : (r.status || 'Processed').toLowerCase() === statusFilter.toLowerCase());
            const rawDate = r.return_date || r.created_at;
            const returnDateStr = rawDate ? new Date(rawDate).toISOString().split('T')[0] : '';
            const matchDate = !dateFilter || returnDateStr === dateFilter;

            return isPurchase && matchSearch && matchStatus && matchDate;
        });
    }, [allReturns, searchTerm, statusFilter, dateFilter]);

    const warrantyClaimsList = React.useMemo(() => {
        return (allReturns || []).filter(r => {
            const isWarranty = r.return_type === 'warranty' || r.type === 'warranty' || r.claim_type === 'warranty' || 
                (r.return_number && String(r.return_number).toUpperCase().startsWith('RET-')) || 
                (r.claim_number && String(r.claim_number).toUpperCase().startsWith('RET-')) || 
                (r.invoice_number && String(r.invoice_number).toUpperCase().startsWith('RET-'));
                
            const matchSearch = (r.product_name || r.item_name || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
                                (r.client_name || r.customer_name || '').toLowerCase().includes(searchTerm.toLowerCase());
                                
            const matchStatus = statusFilter === 'All' || 
                (statusFilter.toLowerCase() === 'completed' || statusFilter.toLowerCase() === 'done'
                    ? ((r.status || '').toLowerCase() === 'completed' || (r.status || '').toLowerCase() === 'done')
                    : (r.status || 'Processed').toLowerCase() === statusFilter.toLowerCase());
            const rawDate = r.return_date || r.created_at || r.warranty_start_date || r.purchase_date;
            const claimDateStr = rawDate ? new Date(rawDate).toISOString().split('T')[0] : '';
            const matchDate = !dateFilter || claimDateStr === dateFilter;
            
            return isWarranty && matchSearch && matchStatus && matchDate;
        });
    }, [allReturns, searchTerm, statusFilter, dateFilter]);

    // Fetch actual business profile for production-grade invoices
    const { data: businessProfile } = useQuery({
        queryKey: ['businessProfile'],
        queryFn: profileService.getProfile,
        refetchOnWindowFocus: false
    });

    // Fetch customization & loyalty settings dynamically from backend database
    const { data: userSettings } = useQuery({
        queryKey: ['settings'],
        queryFn: settingsService.getSettings,
        refetchOnWindowFocus: true
    });

    const [realtimeConfig, setRealtimeConfig] = useState(() => {
        try {
            const cached = localStorage.getItem('cliks_business_config') || localStorage.getItem('cliks_active_config');
            return cached ? JSON.parse(cached) : null;
        } catch {
            return null;
        }
    });

    React.useEffect(() => {
        const handleConfigUpdate = (e) => {
            if (e?.detail) {
                setRealtimeConfig(e.detail);
            }
        };
        const handleStorageUpdate = (e) => {
            if (e.key === 'cliks_business_config' || e.key === 'cliks_active_config') {
                try {
                    const parsed = JSON.parse(e.newValue);
                    if (parsed) setRealtimeConfig(parsed);
                } catch {}
            }
        };
        window.addEventListener('cliksConfigUpdated', handleConfigUpdate);
        window.addEventListener('storage', handleStorageUpdate);
        return () => {
            window.removeEventListener('cliksConfigUpdated', handleConfigUpdate);
            window.removeEventListener('storage', handleStorageUpdate);
        };
    }, []);

    const activeConfig = React.useMemo(() => {
        let localCfg = {};
        try {
            const raw = localStorage.getItem('cliks_business_config') || localStorage.getItem('cliks_active_config');
            if (raw) localCfg = JSON.parse(raw);
        } catch {}
        const serverCfg = userSettings?.data || userSettings || {};
        return {
            ...serverCfg,
            ...localCfg,
            ...(realtimeConfig || {})
        };
    }, [userSettings, realtimeConfig]);

    const loyaltyEnabled = React.useMemo(() => {
        if (activeConfig.loyaltyEnabled !== undefined) return Boolean(activeConfig.loyaltyEnabled);
        if (activeConfig.loyalty !== undefined) return Boolean(activeConfig.loyalty);
        if (activeConfig.loyalty_enabled !== undefined) return Boolean(activeConfig.loyalty_enabled && activeConfig.loyalty_enabled !== 0);
        return false;
    }, [activeConfig]);
    const dropdownOptions = React.useMemo(() => activeConfig?.invoiceDropdownOptions || DEFAULT_DROPDOWNS, [activeConfig]);

    const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
    const [localDropdowns, setLocalDropdowns] = useState(null);
    const DEFAULT_INVOICE_UI_PREFS = React.useMemo(() => ({
        showSalesperson: true,
        showPlaceOfSupply: false,
        showOverallDiscount: true,
        showProductDiscount: true,
        enableEwayBill: false,
        showOverallGst: true,
        showProductGst: true,
        showAdditionalCharges: true,
        showAddProductInline: true,
        showExpiryMfg: false,
        showReturnValidity: false,
        showOfferFreeQty: false,
        showTime: false,
        showSizeColour: false,
        enabledProductAttributes: ['Size', 'Color', 'Colour'],
        itemHeadings: {
            sno: 'S.No',
            description: 'Description',
            hsn: 'HSN',
            price: 'Price',
            qty: 'Qty',
            unit: 'Unit',
            discount: 'Dis (% & Flat)',
            gst: 'GST (%)',
            total: 'Total Price'
        }
    }), []);

    const invoiceUiPrefs = React.useMemo(() => {
        const remote = activeConfig?.invoiceUiPrefs || {};
        const merged = { ...DEFAULT_INVOICE_UI_PREFS, ...remote };
        return {
            ...merged,
            itemHeadings: {
                ...DEFAULT_INVOICE_UI_PREFS.itemHeadings,
                ...(remote.itemHeadings || {})
            }
        };
    }, [activeConfig, DEFAULT_INVOICE_UI_PREFS]);

    const [localUiPrefs, setLocalUiPrefs] = useState(null);
    const heldCarts = React.useMemo(() => (
        Array.isArray(activeConfig?.heldInvoices) ? activeConfig.heldInvoices : []
    ), [activeConfig?.heldInvoices]);
    const persistHeldCarts = (next) => {
        updateSettingsMutation.mutate({ heldInvoices: next });
    };
    const [isHoldListOpen, setIsHoldListOpen] = useState(false);
    const [isInlineProductModalOpen, setIsInlineProductModalOpen] = useState(false);
    const [inlineProductForm, setInlineProductForm] = useState({ name: '', sku: '', hsn_code: '', selling_price: '', gst_percentage: '18', unit: 'Pcs', quantity: '100' });
    const [inlineProductTargetIdx, setInlineProductTargetIdx] = useState(null);
    const [isExchangeMode, setIsExchangeMode] = useState(false);
    const [sameAsBillingAddr, setSameAsBillingAddr] = useState(true);
    const [billingStockLocation, setBillingStockLocation] = useState('all');

    const updateSettingsMutation = useMutation({
        mutationFn: (newSettings) => settingsService.updateSettings(newSettings),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['settings'] });
        }
    });

    React.useEffect(() => {
        if (isSettingsModalOpen) {
            setLocalDropdowns(JSON.parse(JSON.stringify(dropdownOptions)));
            setLocalUiPrefs(JSON.parse(JSON.stringify(invoiceUiPrefs)));
        }
    }, [isSettingsModalOpen, dropdownOptions, invoiceUiPrefs]);

    const handleSettingsOptionAdd = (key) => {
        const titleMap = {
            invoiceTypes: 'Invoice Type',
            invoiceStatuses: 'Invoice Status',
            paymentModes: 'Payment Mode',
            terms: 'Terms',
            units: 'Units',
            gstRates: 'GST %',
            discountTypes: 'Discount Types'
        };
        const val = window.prompt(`Enter new value for ${titleMap[key] || key}:`);
        if (val && val.trim()) {
            setLocalDropdowns(prev => ({
                ...prev,
                [key]: [...(prev[key] || []), val.trim()]
            }));
        }
    };

    const handleSettingsOptionEdit = (key, index) => {
        const oldVal = localDropdowns[key][index];
        const val = window.prompt(`Edit value:`, oldVal);
        if (val && val.trim() && val.trim() !== oldVal) {
            setLocalDropdowns(prev => {
                const list = [...(prev[key] || [])];
                list[index] = val.trim();
                return { ...prev, [key]: list };
            });
        }
    };

    const handleSettingsOptionDelete = (key, index) => {
        const oldVal = localDropdowns[key][index];
        if (window.confirm(`Are you sure you want to delete "${oldVal}"?`)) {
            setLocalDropdowns(prev => ({
                ...prev,
                [key]: (prev[key] || []).filter((_, idx) => idx !== index)
            }));
        }
    };

    const handleSaveChanges = () => {
        updateSettingsMutation.mutate({
            ...activeConfig,
            invoiceDropdownOptions: localDropdowns,
            invoiceUiPrefs: localUiPrefs || invoiceUiPrefs
        }, {
            onSuccess: () => {
                setIsSettingsModalOpen(false);
                alert('Invoice Settings saved successfully!');
            }
        });
    };

    React.useEffect(() => {
        if (isModalOpen && !editingInvoice) {
            const types = dropdownOptions.invoiceTypes || DEFAULT_DROPDOWNS.invoiceTypes;
            const statuses = dropdownOptions.invoiceStatuses || DEFAULT_DROPDOWNS.invoiceStatuses;
            const paymentModes = dropdownOptions.paymentModes || DEFAULT_DROPDOWNS.paymentModes;
            const units = dropdownOptions.units || DEFAULT_DROPDOWNS.units;
            const gstRates = dropdownOptions.gstRates || DEFAULT_DROPDOWNS.gstRates;

            setFormData(prev => {
                const nextType = types.includes(prev.invoice_type) ? prev.invoice_type : (types[0] || 'GST');
                const nextStatus = statuses.includes(prev.status) ? prev.status : (statuses[0] || 'Unpaid');
                const nextPaymentMode = paymentModes.includes(prev.payment_mode) ? prev.payment_mode : (paymentModes[0] || 'Cash');
                const nextItems = prev.items.map(item => {
                    const nextUnit = units.includes(item.unit) ? item.unit : (units[0] || 'Pcs');
                    const firstGstRateText = gstRates[0] || '18%';
                    const firstGstRateVal = parseFloat(firstGstRateText.replace(/[^0-9.]/g, '')) || 0;
                    const isRateValid = gstRates.some(g => (parseFloat(g.replace(/[^0-9.]/g, '')) || 0) === item.tax_rate);
                    const nextTaxRate = isRateValid ? item.tax_rate : firstGstRateVal;
                    return { ...item, unit: nextUnit, tax_rate: nextTaxRate };
                });

                return {
                    ...prev,
                    invoice_type: nextType,
                    status: nextStatus,
                    payment_mode: nextPaymentMode,
                    items: nextItems
                };
            });
        }
    }, [isModalOpen, editingInvoice, dropdownOptions]);

    React.useEffect(() => {
        if (isModalOpen && activeConfig?.quickEntry) {
            const timer = setTimeout(() => {
                barcodeInputRef.current?.focus();
            }, 150);
            return () => clearTimeout(timer);
        }
    }, [isModalOpen, activeConfig?.quickEntry]);

    // Sophisticated Custom Template Builder Configuration
    const [isCustomizerModalOpen, setIsCustomizerModalOpen] = useState(false);
    const [customConfig, setCustomConfig] = useState({
        accentColor: '#BE185D',
        layout: 'table', // 'table' | 'list'
        alignment: 'left', // 'left' | 'center' | 'right'
        fontFamily: 'sans-serif',
        fontTheme: 'modern_sans', // 'modern_sans' | 'classic_serif' | 'tech_mono'
        texture: 'none', // 'none' | 'subtle_dots' | 'diagonal_stripes' | 'geometric_mesh' | 'classic_grid' | 'parchment'
        borderStyle: 'borderless', // 'borderless' | 'rounded_card' | 'executive_double' | 'luxury_bracket'
        watermark: 'none', // 'none' | 'PAID' | 'ORIGINAL' | 'TAX INVOICE' | 'CONFIDENTIAL'
        headerBanner: 'solid_bar', // 'solid_bar' | 'gradient_banner' | 'split_ribbon' | 'minimal_clean'
        showBank: true,
        showTerms: true,
        showSignature: true,
        showHeaderStrip: true
    });
    // Auto-trigger invoice creation or tab selection via query param instruction
    const [searchParams, setSearchParams] = useSearchParams();
    React.useEffect(() => {
        const tab = searchParams.get('tab');
        if (tab && ['orders', 'sales_returns', 'warranty', 'delivery_challan', 'einvoice', 'eway'].includes(tab)) {
            setActiveMainTab(tab);
        }
        if (searchParams.get('create') === 'true') {
            setIsModalOpen(true);
            setSearchParams(prev => {
                const updated = new URLSearchParams(prev);
                updated.delete('create');
                return updated;
            }, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    const handleOpenEwayModalForInvoice = React.useCallback((selected) => {
        if (!selected) return;
        const items = Array.isArray(selected.items) ? selected.items : [];
        const taxVal = items.reduce((sum, item) => sum + (parseFloat(item.price || item.rate || 0) * parseFloat(item.quantity || 0)), 0);
        const totalVal = selected.total_amount || selected.amount || 0;

        setEwayForm(prev => ({
            ...prev,
            is_invoice_selected: true,
            invoice_number: selected.invoice_number || '',
            invoice_date: selected.created_at ? selected.created_at.split('T')[0] : new Date().toISOString().split('T')[0],
            delivery_location: selected.client_name || selected.billing_address || '',
            recipient_name: selected.client_name || '',
            recipient_gstin: selected.client_gstin || '',
            recipient_address: selected.billing_address || '',
            recipient_pincode: selected.shipping_pincode || selected.billing_pincode || '',
            goods_items: items,
            goods_product_name: items[0]?.name || items[0]?.product_name || 'Goods Transport Consignment',
            goods_hsn_code: items[0]?.hsn || items[0]?.hsn_code || '998313',
            goods_quantity: items[0]?.quantity || 1,
            goods_unit: items[0]?.unit || 'Pcs',
            goods_taxable_value: taxVal || (totalVal * 0.85).toFixed(2),
            goods_gst_rate: '18',
            goods_total_value: totalVal
        }));
        setIsEwayModalOpen(true);
    }, []);

    const getPrefixForType = React.useCallback((type) => {
        if (!activeConfig) return 'INV-';
        if (type === 'Proforma') return activeConfig.prefixProforma || 'PRO-';
        if (type === 'Quotation' || type === 'Estimate') return activeConfig.prefixEstimate || 'EST-';
        if (type === 'Return' || type === 'CreditNote') return activeConfig.prefixCredit || 'CN-';
        if (type === 'POS') return activeConfig.prefixPos || 'POS-';
        return activeConfig.prefixSale || 'INV-';
    }, [activeConfig]);

    const calculateDueDateFromTerms = React.useCallback((baseDateStr, termStr) => {
        const base = new Date(baseDateStr || new Date());
        let daysToAdd = 30;
        if (termStr === 'Due on Receipt') daysToAdd = 0;
        else if (termStr === 'Net 15') daysToAdd = 15;
        else if (termStr === 'Net 30') daysToAdd = 30;
        else if (termStr === 'Net 45') daysToAdd = 45;
        else if (termStr === 'Net 60') daysToAdd = 60;
        base.setDate(base.getDate() + daysToAdd);
        return base.toISOString().split('T')[0];
    }, []);

    const [formData, setFormData] = useState(() => {
        let initialPrefix = 'INV-';
        try {
            const raw = localStorage.getItem('cliks_business_config') || localStorage.getItem('cliks_active_config');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed.prefixSale) initialPrefix = parsed.prefixSale;
            }
        } catch {}
        const todayStr = new Date().toISOString().split('T')[0];
        const defaultDueDate = (() => {
            const d = new Date();
            d.setDate(d.getDate() + 30);
            return d.toISOString().split('T')[0];
        })();
        return {
            invoice_number: `${initialPrefix}000001`,
            client_name: '',
            client_email: '',
            client_gstin: '',
            billing_address: '',
            shipping_address: '',
            amount: 0,
            tax_amount: 0,
            total_amount: 0,
            paid_amount: 0,
            due_amount: 0,
            bank_account_id: '',
            discount_amount: 0,
            round_off: 0,
            status: 'Unpaid',
            invoice_date: todayStr,
            date: todayStr,
            terms: 'Net 30',
            due_date: defaultDueDate,
            payment_mode: 'Cash',
            invoice_type: 'GST', // GST, Non-GST, Proforma, Quotation, Return, CreditNote, DebitNote, Purchase
            tax_type: 'Exclusive', // Inclusive, Exclusive
            sendPurchaseHistoryToCustomer: true,
            sendToCustomerHistory: true,
            redeemed_points: 0,
            earned_points: 0,
            items: [{ 
                description: '', 
                quantity: 1, 
                price: 0, 
                tax_rate: 18, 
                unit: 'Pcs',
                hsn_code: '',
                discount_percent: 0,
                discount_amount: 0,
                total: 0 
            }]
        };
    });

    React.useEffect(() => {
        if (isModalOpen && !editingInvoice) {
            const defaultTaxType = activeConfig?.inclusiveTax === true ? 'Inclusive' : 'Exclusive';
            const defaultPayMode = activeConfig?.cashSale ? 'Cash' : 'Bank';
            const targetPrefix = getPrefixForType(formData.invoice_type || 'GST');
            billingService.getNextNumber(formData.invoice_type || 'GST', null, targetPrefix).then(nextNum => {
                setFormData(prev => ({
                    ...prev,
                    invoice_number: nextNum || `${targetPrefix}000001`,
                    tax_type: defaultTaxType,
                    payment_mode: defaultPayMode,
                    client_name: activeConfig?.cashSale ? 'Cash Customer' : prev.client_name,
                    client_email: activeConfig?.cashSale ? 'cash@customer.local' : prev.client_email
                }));
            }).catch(() => {
                setFormData(prev => ({
                    ...prev,
                    invoice_number: `${targetPrefix}000001`
                }));
            });
        }
    }, [isModalOpen, editingInvoice, activeConfig, getPrefixForType]);

    const handleViewHistory = (invoice) => {
        setSelectedHistoryInvoice(invoice);
        setIsHistoryModalOpen(true);
        setIsRecordingPayment(false);
        const total = parseFloat(invoice?.total_amount || invoice?.amount || 0);
        const paid = parseFloat(invoice?.paid_amount || 0);
        const due = invoice?.due_amount !== undefined && invoice?.due_amount !== null ? parseFloat(invoice.due_amount) : Math.max(0, total - paid);
        setRecordPaymentAmount(due > 0 ? String(due) : '');
        setRecordPaymentMethod(invoice?.payment_mode || 'Cash');

        if (invoice && invoice.id) {
            billingService.getInvoicePayments(invoice.id)
                .then(res => setHistoryPayments(Array.isArray(res) ? res : []))
                .catch(() => setHistoryPayments([]));
        } else {
            setHistoryPayments([]);
        }
    };

    const handleRecordPaymentSubmit = async (e) => {
        if (e) e.preventDefault();
        if (!selectedHistoryInvoice || !selectedHistoryInvoice.id) return;
        const amt = parseFloat(recordPaymentAmount);
        if (isNaN(amt) || amt <= 0) {
            alert('Please enter a valid positive payment amount.');
            return;
        }

        setIsSubmittingHistoryPayment(true);
        try {
            await billingService.createInvoicePayment(selectedHistoryInvoice.id, {
                amount: amt,
                payment_method: recordPaymentMethod,
                payment_date: new Date().toISOString()
            });

            // Refresh invoices list in background
            if (typeof fetchInvoices === 'function') {
                fetchInvoices();
            }

            // Refresh payment logs
            const updatedPayments = await billingService.getInvoicePayments(selectedHistoryInvoice.id).catch(() => []);
            setHistoryPayments(Array.isArray(updatedPayments) ? updatedPayments : []);

            // Update current selected invoice
            const prevPaid = parseFloat(selectedHistoryInvoice.paid_amount || 0);
            const total = parseFloat(selectedHistoryInvoice.total_amount || selectedHistoryInvoice.amount || 0);
            const newPaid = prevPaid + amt;
            const newDue = Math.max(0, total - newPaid);
            const newStatus = newPaid >= total ? 'Paid' : (newPaid > 0 ? 'Partially Paid' : selectedHistoryInvoice.status);

            const updatedInvoice = {
                ...selectedHistoryInvoice,
                paid_amount: newPaid,
                due_amount: newDue,
                status: newStatus
            };

            setSelectedHistoryInvoice(updatedInvoice);
            setInvoices(prev => (prev || []).map(inv => inv.id === updatedInvoice.id ? { ...inv, ...updatedInvoice } : inv));
            setIsRecordingPayment(false);
            setRecordPaymentAmount('');
        } catch (err) {
            console.error('Failed to record payment from history modal:', err);
            alert('Could not record payment. Please try again.');
        } finally {
            setIsSubmittingHistoryPayment(false);
        }
    };

    const handlePrint = (invoice) => {
        setPrintData(invoice);
        setIsPrinting(true);
        setTimeout(() => {
            window.print();
            setIsPrinting(false);
            setPrintData(null);
        }, 500);
    };

    // Convert number to Indian Rupee words
    const numberToWordsINR = (num) => {
        const n = Math.round(parseFloat(num) || 0);
        if (n === 0) return 'Zero Rupees Only';
        const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
        const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
        const twoDigits = (v) => v < 20 ? ones[v] : `${tens[Math.floor(v / 10)]}${v % 10 ? ' ' + ones[v % 10] : ''}`;
        const threeDigits = (v) => {
            const h = Math.floor(v / 100);
            const r = v % 100;
            return `${h ? ones[h] + ' Hundred' : ''}${h && r ? ' ' : ''}${r ? twoDigits(r) : ''}`;
        };
        let rem = n;
        const crore = Math.floor(rem / 10000000); rem %= 10000000;
        const lakh = Math.floor(rem / 100000); rem %= 100000;
        const thousand = Math.floor(rem / 1000); rem %= 1000;
        const parts = [];
        if (crore) parts.push(`${twoDigits(crore)} Crore`);
        if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
        if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
        if (rem) parts.push(threeDigits(rem));
        return `${parts.join(' ').trim()} Rupees Only`;
    };

    // Calculate totals when items change
    const calculateTotals = (items, taxType, currentFormData = {}) => {
        let subtotal = 0;
        let totalTax = 0;
        let totalDiscount = 0;
        
        items.forEach(item => {
            const qty = Math.max(0, parseFloat(item.quantity) || 0);
            const prc = Math.max(0, parseFloat(item.price) || 0);
            const discPct = invoiceUiPrefs?.enableProductDiscount === false ? 0 : (parseFloat(item.discount_percent) || 0);
            const discAmt = invoiceUiPrefs?.enableProductDiscount === false ? 0 : (parseFloat(item.discount_amount) || 0);
            const txRate = (activeConfig.enableGst === false || invoiceUiPrefs?.enableProductGst === false) ? 0 : (parseFloat(item.tax_rate) || 0);

            const basePrice = qty * prc;
            
            // Calculate Item Discount (% + Flat)
            const itemDiscount = (basePrice * (discPct / 100)) + discAmt;
            const priceAfterDiscount = Math.max(0, basePrice - itemDiscount);
            
            let itemTax = 0;
            let itemFinalTotal = 0;

            if (taxType === 'Inclusive') {
                const taxableValue = priceAfterDiscount / (1 + txRate / 100);
                itemTax = priceAfterDiscount - taxableValue;
                itemFinalTotal = priceAfterDiscount;
                subtotal += parseFloat(taxableValue) || 0;
            } else {
                itemTax = priceAfterDiscount * (txRate / 100);
                itemFinalTotal = priceAfterDiscount + itemTax;
                subtotal += priceAfterDiscount;
            }

            totalTax += parseFloat(itemTax) || 0;
            totalDiscount += parseFloat(itemDiscount) || 0;
            item.total = parseFloat(itemFinalTotal) || 0;
        });

        const addChargesObj = currentFormData.additional_charges;
        const additionalChargesTotal = invoiceUiPrefs?.enableAdditionalCharges === false
            ? 0
            : (typeof addChargesObj === 'object' && addChargesObj !== null
                ? (parseFloat(addChargesObj.delivery) || 0) + (parseFloat(addChargesObj.packaging) || 0) + (parseFloat(addChargesObj.other) || 0)
                : (parseFloat(addChargesObj) || 0));

        let overallDiscountAmt = 0;
        if (invoiceUiPrefs?.enableOverallDiscount !== false) {
            const oVal = Math.max(0, parseFloat(currentFormData.overall_discount_value) || 0);
            if (currentFormData.overall_discount_type === 'percent') {
                overallDiscountAmt = ((parseFloat(subtotal) || 0) + (parseFloat(totalTax) || 0)) * (Math.min(100, oVal) / 100);
            } else {
                overallDiscountAmt = oVal;
            }
        }
        totalDiscount += overallDiscountAmt;

        if (invoiceUiPrefs?.enableOverallGst !== false && parseFloat(currentFormData.overall_gst_rate) > 0 && activeConfig.enableGst !== false) {
            const oGst = Math.max(0, (parseFloat(subtotal) || 0) * ((parseFloat(currentFormData.overall_gst_rate) || 0) / 100));
            totalTax += oGst;
        }

        const rawTotal = Math.max(0, (parseFloat(subtotal) || 0) + (parseFloat(totalTax) || 0) + additionalChargesTotal - overallDiscountAmt);
        
        // Settings for Loyalty
        const rsPer1Point = activeConfig.loyaltyRsPer1Point !== undefined ? Number(activeConfig.loyaltyRsPer1Point) : 100;
        const pointVal = activeConfig.pointValueCurrency !== undefined 
            ? Number(activeConfig.pointValueCurrency) 
            : (activeConfig.loyaltyPointsPer1Rs && Number(activeConfig.loyaltyPointsPer1Rs) !== 100 
                ? (1 / Number(activeConfig.loyaltyPointsPer1Rs)) 
                : 1.0);
        
        const redeemedPts = loyaltyEnabled ? (parseFloat(currentFormData.redeemed_points) || 0) : 0;
        const redeemedAmt = (loyaltyEnabled && pointVal > 0) ? Math.round(redeemedPts * pointVal * 100) / 100 : 0;
        
        const adjustedTotal = rawTotal - redeemedAmt;
        const roundedTotal = activeConfig.roundOff !== false ? Math.max(0, Math.round(adjustedTotal)) : Math.max(0, adjustedTotal);
        const roundOff = roundedTotal - adjustedTotal;
        
        // Earn points based on final bill amount using dynamic setting and tier multiplier
        let tierMultiplier = 1.0;
        if (activeConfig?.enableTiers && Array.isArray(activeConfig?.tierConfig) && currentFormData?.customer_id) {
            const customerObj = (customers || []).find(c => c.id === currentFormData.customer_id);
            const custSpend = parseFloat(customerObj?.total_spent || 0);
            const sortedTiers = [...activeConfig.tierConfig].sort((a, b) => (Number(b.min_spend) || 0) - (Number(a.min_spend) || 0));
            const matchedTier = sortedTiers.find(t => custSpend >= (Number(t.min_spend) || 0));
            if (matchedTier && Number(matchedTier.multiplier) > 1.0) {
                tierMultiplier = Number(matchedTier.multiplier);
            }
        }
        const earnBase = activeConfig.excludeTaxFromPoints ? (parseFloat(subtotal) || 0) : roundedTotal;
        const minSpend = activeConfig.minOrderSpend || 0;
        const earnedPts = (loyaltyEnabled && rsPer1Point > 0 && earnBase >= minSpend) 
            ? (activeConfig.roundDownPoints !== false ? Math.floor((earnBase / rsPer1Point) * tierMultiplier) : Math.round(((earnBase / rsPer1Point) * tierMultiplier) * 10) / 10)
            : 0;

        return {
            amount: parseFloat(subtotal) || 0,
            tax_amount: parseFloat(totalTax) || 0,
            discount_amount: parseFloat(totalDiscount) || 0,
            overall_discount_amount: parseFloat(overallDiscountAmt) || 0,
            additional_charges_total: parseFloat(additionalChargesTotal) || 0,
            total_amount: parseFloat(roundedTotal) || 0,
            round_off: parseFloat(roundOff) || 0,
            earned_points: parseInt(earnedPts) || 0
        };
    };

    const calculateEstimatedProfit = () => {
        return (formData.items || []).reduce((acc, item) => {
            const catalogItem = catalogProducts?.find(p => p.id === item.product_id || p.name === item.description || p.product_name === item.description);
            const purchase = parseFloat(item.purchase_price) || parseFloat(catalogItem?.purchase_price) || 0;
            const saleRate = parseFloat(item.price) || 0;
            const qty = parseInt(item.quantity) || 0;
            return acc + (saleRate - purchase) * qty;
        }, 0);
    };

    const handleClientChange = (value) => {
        const selectedCustomer = (customers || []).find(c => c.name === value || (c.company && c.company === value));
        if (selectedCustomer) {
            setSelectedCustomerObject(selectedCustomer);
            const billAddr = selectedCustomer.billing_address || selectedCustomer.address || '';
            const shipAddr = selectedCustomer.shipping_address || selectedCustomer.address || selectedCustomer.billing_address || '';
            setFormData(prev => ({
                ...prev,
                client_name: selectedCustomer.name,
                billing_name: selectedCustomer.company || selectedCustomer.billing_name || selectedCustomer.name,
                client_email: selectedCustomer.email || '',
                client_gstin: selectedCustomer.gstin || '',
                place_of_supply: selectedCustomer.place_of_supply || selectedCustomer.state || prev.place_of_supply || '',
                billing_address: billAddr, 
                shipping_address: shipAddr
            }));
        } else {
            setSelectedCustomerObject(null);
            setFormData(prev => ({ ...prev, client_name: value, billing_name: value, redeemed_points: 0 }));
        }
    };

    const handleInvoiceDateChange = (newDate) => {
        const currentTerms = formData.terms || 'Net 30';
        let newDueDate = formData.due_date;
        if (currentTerms !== 'Custom') {
            newDueDate = calculateDueDateFromTerms(newDate, currentTerms);
        }
        setFormData(prev => ({
            ...prev,
            invoice_date: newDate,
            date: newDate,
            created_at: newDate,
            due_date: newDueDate
        }));
    };

    const handleTermsChange = (newTerm) => {
        const baseDate = formData.invoice_date || formData.date || new Date().toISOString().split('T')[0];
        let newDueDate = formData.due_date;
        if (newTerm !== 'Custom') {
            newDueDate = calculateDueDateFromTerms(baseDate, newTerm);
        }
        setFormData(prev => ({
            ...prev,
            terms: newTerm,
            due_date: newDueDate
        }));
    };

    const handleDueDateChange = (newDue) => {
        setFormData(prev => ({
            ...prev,
            due_date: newDue,
            terms: 'Custom'
        }));
    };

    const resolveProductTaxRate = (prod) => {
        if (!prod) return 18;
        const candidates = [prod.gst_percentage, prod.gst_rate, prod.gst, prod.tax_rate, prod.tax_percentage];
        for (const raw of candidates) {
            if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
                const parsed = parseFloat(String(raw).replace(/[^0-9.]/g, ''));
                if (!isNaN(parsed)) return parsed;
            }
        }
        return 18;
    };

    const handleItemChange = (index, field, value) => {
        const newItems = [...formData.items];
        
        if (field === 'description') {
            // Check if value matches real catalog products first
            const selectedProd = catalogProducts.find(p => (p.name || p.product_name) === value);
            if (selectedProd) {
                const weighted = isProductWeighted(selectedProd);
                const assignedUnit = weighted ? (selectedProd.primary_unit || selectedProd.unit || 'KG') : (selectedProd.primary_unit || 'Pcs');
                const defaultQty = weighted ? (parseFloat(newItems[index].quantity) || 1.000) : (newItems[index].quantity || 1);
                newItems[index] = {
                    ...newItems[index],
                    description: selectedProd.name || selectedProd.product_name,
                    product_id: selectedProd.id,
                    inventory_id: null,
                    is_weighted: weighted,
                    price: parseFloat(selectedProd.selling_price || selectedProd.price || 0),
                    purchase_price: parseFloat(selectedProd.purchase_price || 0),
                    hsn_code: selectedProd.hsn_code || selectedProd.sku || '',
                    tax_rate: resolveProductTaxRate(selectedProd),
                    unit: assignedUnit,
                    quantity: defaultQty,
                    free_quantity: newItems[index].free_quantity || 0,
                    available_stock: parseFloat(selectedProd.quantity != null ? selectedProd.quantity : (selectedProd.stock != null ? selectedProd.stock : 0)) || 0,
                    size: selectedProd.size || newItems[index].size || '',
                    colour: selectedProd.colour || selectedProd.color || newItems[index].colour || '',
                    mfg_date: selectedProd.mfg_date || newItems[index].mfg_date || '',
                    expiry_date: selectedProd.expiry_date || newItems[index].expiry_date || '',
                    return_valid_till: selectedProd.return_valid_till || newItems[index].return_valid_till || '',
                    total: defaultQty * parseFloat(selectedProd.selling_price || selectedProd.price || 0)
                };
            } else {
                // Fallback to generic legacy inventory items list
                const selectedInvItem = inventoryItems.find(i => i.name === value);
                if (selectedInvItem) {
                    const weighted = isProductWeighted(selectedInvItem);
                    const assignedUnit = weighted ? (selectedInvItem.unit || 'KG') : (selectedInvItem.unit || 'Pcs');
                    const defaultQty = weighted ? (parseFloat(newItems[index].quantity) || 1.000) : (newItems[index].quantity || 1);
                    newItems[index] = {
                        ...newItems[index],
                        description: selectedInvItem.name,
                        inventory_id: selectedInvItem.id,
                        product_id: null,
                        is_weighted: weighted,
                        price: parseFloat(selectedInvItem.price || 0),
                        purchase_price: parseFloat(selectedInvItem.purchase_price || 0),
                        hsn_code: selectedInvItem.hsn_sac || '',
                        tax_rate: resolveProductTaxRate(selectedInvItem),
                        unit: assignedUnit,
                        quantity: defaultQty,
                        free_quantity: newItems[index].free_quantity || 0,
                        available_stock: parseFloat(selectedInvItem.quantity != null ? selectedInvItem.quantity : (selectedInvItem.stock != null ? selectedInvItem.stock : 0)) || 0,
                        total: defaultQty * parseFloat(selectedInvItem.price || 0)
                    };
                } else {
                    newItems[index][field] = value;
                    newItems[index].inventory_id = null;
                    newItems[index].product_id = null;
                    newItems[index].available_stock = null;
                }
            }
        } else {
            let processedValue = value;
            if (field === 'quantity' || field === 'free_quantity' || field === 'price') {
                if (typeof value === 'number') {
                    processedValue = Math.max(0, value);
                } else if (typeof value === 'string' && value !== '') {
                    const parsed = parseFloat(value);
                    processedValue = isNaN(parsed) ? '' : Math.max(0, parsed);
                }
            }
            newItems[index][field] = processedValue;
        }
        
        const totals = calculateTotals(newItems, formData.tax_type, formData);
        let paid = 0;
        const isUnpaid = formData.status === 'Unpaid' || formData.status === 'Draft' || formData.status === 'Overdue' || formData.payment_mode === 'Credit';
        if (isUnpaid) {
            paid = 0;
        } else if (formData.status === 'Paid') {
            paid = totals.total_amount;
        } else {
            paid = Math.min(parseFloat(formData.paid_amount) || 0, totals.total_amount);
        }
        setFormData({ 
            ...formData, 
            items: newItems, 
            ...totals,
            paid_amount: paid,
            due_amount: Math.max(0, totals.total_amount - paid)
        });
    };

    const addItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { 
                description: '', 
                quantity: 1, 
                price: 0, 
                tax_rate: 18, 
                unit: 'Pcs',
                hsn_code: '',
                discount_percent: 0,
                discount_amount: 0,
                total: 0 
            }]
        });
    };

    const removeItem = (index) => {
        const newItems = formData.items.filter((_, i) => i !== index);
        const totals = calculateTotals(newItems, formData.tax_type, formData);
        let paid = 0;
        const isUnpaid = formData.status === 'Unpaid' || formData.status === 'Draft' || formData.status === 'Overdue' || formData.payment_mode === 'Credit';
        if (isUnpaid) {
            paid = 0;
        } else if (formData.status === 'Paid') {
            paid = totals.total_amount;
        } else {
            paid = Math.min(parseFloat(formData.paid_amount) || 0, totals.total_amount);
        }
        setFormData({ 
            ...formData, 
            items: newItems, 
            ...totals,
            paid_amount: paid,
            due_amount: Math.max(0, totals.total_amount - paid)
        });
    };

    // Queries
    const { data: rawInvoices = [], isLoading, refetch: refetchInvoices } = useQuery({
        queryKey: ['invoices'],
        queryFn: billingService.getInvoices
    });
    const invoices = React.useMemo(() => {
        if (Array.isArray(rawInvoices)) return rawInvoices;
        if (rawInvoices?.invoices && Array.isArray(rawInvoices.invoices)) return rawInvoices.invoices;
        if (rawInvoices?.data && Array.isArray(rawInvoices.data)) return rawInvoices.data;
        return [];
    }, [rawInvoices]);

    const { data: billingNotifications = [], refetch: refetchNotifications } = useQuery({
        queryKey: ['notifications'],
        queryFn: () => caService.getNotifications().catch(() => []),
        staleTime: 15000
    });

    const pendingB2BRequest = React.useMemo(() => {
        return (billingNotifications || []).find(n => {
            const text = String(n.message || n.text || n.title || '').toLowerCase();
            return (n.type === 'b2b_connection_request' || text.includes('trying to add you as a supplier') || text.includes('requested to connect with you as a supplier')) &&
                n.connectionStatus !== 'ACCEPTED' && n.connectionStatus !== 'REJECTED';
        });
    }, [billingNotifications]);

    const { data: rawInventoryItems = [] } = useQuery({
        queryKey: ['inventory'],
        queryFn: inventoryService.getInventory
    });
    const inventoryItems = React.useMemo(() => {
        if (Array.isArray(rawInventoryItems)) return rawInventoryItems;
        if (rawInventoryItems?.inventory && Array.isArray(rawInventoryItems.inventory)) return rawInventoryItems.inventory;
        if (rawInventoryItems?.items && Array.isArray(rawInventoryItems.items)) return rawInventoryItems.items;
        if (rawInventoryItems?.data && Array.isArray(rawInventoryItems.data)) return rawInventoryItems.data;
        return [];
    }, [rawInventoryItems]);

    // 📦 FETCH ACTIVE CORE CATALOG
    const { data: rawCatalogProducts = [] } = useQuery({
        queryKey: ['products'],
        queryFn: () => productsService.getProducts()
    });
    const catalogProducts = React.useMemo(() => {
        if (Array.isArray(rawCatalogProducts)) return rawCatalogProducts;
        if (rawCatalogProducts?.products && Array.isArray(rawCatalogProducts.products)) return rawCatalogProducts.products;
        if (rawCatalogProducts?.items && Array.isArray(rawCatalogProducts.items)) return rawCatalogProducts.items;
        if (rawCatalogProducts?.data && Array.isArray(rawCatalogProducts.data)) return rawCatalogProducts.data;
        return [];
    }, [rawCatalogProducts]);

    const { data: rawCustomers = [] } = useQuery({
        queryKey: ['business-customers'],
        queryFn: async () => {
            const res = await crmService.getCustomers();
            if (Array.isArray(res)) return res;
            if (res?.customers && Array.isArray(res.customers)) return res.customers;
            if (res?.data?.customers && Array.isArray(res.data.customers)) return res.data.customers;
            if (res?.data && Array.isArray(res.data)) return res.data;
            return [];
        }
    });
    const customers = React.useMemo(() => {
        if (Array.isArray(rawCustomers)) return rawCustomers;
        if (rawCustomers?.customers && Array.isArray(rawCustomers.customers)) return rawCustomers.customers;
        if (rawCustomers?.data && Array.isArray(rawCustomers.data)) return rawCustomers.data;
        return [];
    }, [rawCustomers]);

    const { data: rawBankAccounts = [] } = useQuery({
        queryKey: ['bank-accounts'],
        queryFn: paymentsStore.getBankAccounts
    });
    const bankAccounts = React.useMemo(() => {
        if (Array.isArray(rawBankAccounts)) return rawBankAccounts;
        if (rawBankAccounts?.accounts && Array.isArray(rawBankAccounts.accounts)) return rawBankAccounts.accounts;
        if (rawBankAccounts?.bankAccounts && Array.isArray(rawBankAccounts.bankAccounts)) return rawBankAccounts.bankAccounts;
        if (rawBankAccounts?.data && Array.isArray(rawBankAccounts.data)) return rawBankAccounts.data;
        return [];
    }, [rawBankAccounts]);

    const { data: rawSuppliers = [] } = useQuery({
        queryKey: ['suppliers'],
        queryFn: () => suppliersService.getSuppliers().catch(() => []),
        refetchOnWindowFocus: false
    });
    const suppliersList = React.useMemo(() => {
        if (Array.isArray(rawSuppliers)) return rawSuppliers;
        if (rawSuppliers?.suppliers && Array.isArray(rawSuppliers.suppliers)) return rawSuppliers.suppliers;
        if (rawSuppliers?.data && Array.isArray(rawSuppliers.data)) return rawSuppliers.data;
        return [];
    }, [rawSuppliers]);

    const { data: rawPurchases = [] } = useQuery({
        queryKey: ['purchases'],
        queryFn: () => purchasesService.getPurchases().catch(() => []),
        refetchInterval: isSupplierViewModalOpen ? 5000 : false,
        refetchIntervalInBackground: false
    });

    React.useEffect(() => {
        if (isSupplierViewModalOpen && supplierViewPO && rawPurchases) {
            const list = Array.isArray(rawPurchases) ? rawPurchases : (rawPurchases.purchases || rawPurchases.data || []);
            if (Array.isArray(list) && list.length > 0) {
                const updated = list.find(p => (p.id && String(p.id) === String(supplierViewPO.id)) || (p.purchase_number && p.purchase_number === supplierViewPO.purchase_number));
                if (updated) {
                    const curSt = supplierViewPO.supplier_confirmation_status || supplierViewPO.status;
                    const newSt = updated.supplier_confirmation_status || updated.status;
                    if (curSt !== newSt || updated.expected_available_date !== supplierViewPO.expected_available_date) {
                        setSupplierViewPO(updated);
                    }
                }
            }
        }
    }, [rawPurchases, isSupplierViewModalOpen, supplierViewPO]);
    const purchasesList = React.useMemo(() => {
        if (Array.isArray(rawPurchases)) return rawPurchases;
        if (rawPurchases?.purchases && Array.isArray(rawPurchases.purchases)) return rawPurchases.purchases;
        if (rawPurchases?.data && Array.isArray(rawPurchases.data)) return rawPurchases.data;
        return [];
    }, [rawPurchases]);



    const availableInvoicesForReturn = React.useMemo(() => {
        if (!newReturnData.client_name) return [];
        const selName = newReturnData.client_name.trim().toLowerCase();
        
        if (returnFormType === 'purchase') {
            return (purchasesList || []).filter(p => {
                const sName = (p.supplier_name || p.client_name || '').trim().toLowerCase();
                return sName === selName || (sName && sName.includes(selName)) || (selName && selName.includes(sName));
            });
        } else {
            return (invoices || []).filter(inv => {
                const cName = (inv.client_name || inv.customer_name || inv.client_email || '').trim().toLowerCase();
                return cName === selName || (cName && cName.includes(selName)) || (selName && selName.includes(cName));
            });
        }
    }, [invoices, purchasesList, newReturnData.client_name, returnFormType]);

    const { data: rawWarehouses = [] } = useQuery({
        queryKey: ['warehouses'],
        queryFn: () => warehouseService.getWarehouses().catch(() => []),
        refetchOnWindowFocus: false
    });
    const dbWarehousesList = React.useMemo(() => {
        let list = [];
        if (Array.isArray(rawWarehouses)) list = rawWarehouses;
        else if (rawWarehouses?.warehouses && Array.isArray(rawWarehouses.warehouses)) list = rawWarehouses.warehouses;
        else if (rawWarehouses?.data && Array.isArray(rawWarehouses.data)) list = rawWarehouses.data;
        
        if (list.length === 0) {
            return [
                { id: 'Main Godown', name: 'Main Godown', code: 'MAIN-01' },
                { id: 'North Central Hub', name: 'North Central Hub', code: 'NORTH-02' }
            ];
        }
        return list;
    }, [rawWarehouses]);

    const { data: rawProducts = [] } = useQuery({
        queryKey: ['products'],
        queryFn: () => productsService.getProducts().catch(() => []),
        refetchOnWindowFocus: false
    });

    const warrantyEligibleProducts = React.useMemo(() => {
        const prods = Array.isArray(rawProducts) ? rawProducts : (rawProducts?.data || []);
        return prods.filter(p => p.has_warranty === 'Yes' || p.has_warranty === true || String(p.has_warranty).toLowerCase() === 'yes');
    }, [rawProducts]);

    React.useEffect(() => {
        const email = formData.client_email ? String(formData.client_email).trim() : '';
        if (!email || !email.includes('@')) {
            setFetchedLoyaltyCustomer(null);
            return;
        }

        const timer = setTimeout(() => {
            crmService.lookupCustomerByEmail(email).then(res => {
                if (res && res.exists) {
                    setFetchedLoyaltyCustomer({
                        id: res.user_id,
                        email: res.email,
                        name: res.customer_name || formData.client_name,
                        loyalty_points: res.loyalty_points || 0
                    });
                } else {
                    setFetchedLoyaltyCustomer(null);
                }
            }).catch(() => {
                setFetchedLoyaltyCustomer(null);
            });
        }, 200);

        return () => clearTimeout(timer);
    }, [formData.client_email, formData.client_name]);

    const activeSelectedCustomer = React.useMemo(() => {
        if (fetchedLoyaltyCustomer) return fetchedLoyaltyCustomer;
        if (!selectedCustomerObject) return null;
        return customers.find(c => c.id === selectedCustomerObject.id) || selectedCustomerObject;
    }, [customers, selectedCustomerObject, fetchedLoyaltyCustomer]);

    // e-Invoice & e-Way Bill States
    const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
    const [isEwayModalOpen, setIsEwayModalOpen] = useState(false);
    const [isLutModalOpen, setIsLutModalOpen] = useState(false);
    const [customerMode, setCustomerMode] = useState('existing');
    const [saveCustomerForFuture, setSaveCustomerForFuture] = useState(false);
    const [selectedQrInvoice, setSelectedQrInvoice] = useState(null);
    const [successModalData, setSuccessModalData] = useState(null);
    const [confirmingGstDeleteId, setConfirmingGstDeleteId] = useState(null);
    const [locallyDeletedGstIds, setLocallyDeletedGstIds] = useState([]);
    const [ewayBills, setEwayBills] = useState([]);
    const [validationErrors, setValidationErrors] = useState({});

    const [invoiceForm, setInvoiceForm] = useState({
        invoice_type: 'B2B',
        place_of_supply: '05-Uttarakhand',
        taxable_value: '',
        gst_percentage: 18,
        reverse_charge: 'No',
        client_name: '',
        customer_gstin: '',
        hsn_code: '100190',
        unit: 'BOX',
        quantity: 1,
        export_under_lut: 'No',
        lut_document_path: '',
        lut_file_name: '',
        lut_uploaded_at: '',
        lut_uploaded_by: '',
        sender_product_name: '',
        receiver_product_name: ''
    });

    const [ewayForm, setEwayForm] = useState({
        invoice_number: '',
        invoice_date: new Date().toISOString().split('T')[0],
        transport_mode: 'Road',
        transporter_name: 'M/S UTTARAYAN CO-OPERATIVE FOR RENEWABLE ENERGY',
        transporter_gstin: '05AAAAU6537D1ZO',
        vehicle_number: '',
        transport_distance: '',
        dispatch_location: '',
        delivery_location: '',
        goods_product_name: '',
        goods_hsn_code: '',
        goods_quantity: '',
        goods_unit: 'Pcs',
        goods_taxable_value: '',
        goods_gst_rate: '18',
        is_invoice_selected: false,
        goods_items: []
    });

    // e-Invoice & e-Way Bill Queries
    const { data: dbGstInvoices = [] } = useQuery({
        queryKey: ['gstInvoices'],
        queryFn: () => gstService.getInvoices()
    });

    const { data: dbEways = [] } = useQuery({
        queryKey: ['gstEways'],
        queryFn: () => gstService.getEways()
    });

    const resolvedDbEways = Array.isArray(dbEways)
        ? dbEways
        : (Array.isArray(dbEways?.data)
            ? dbEways.data
            : (Array.isArray(dbEways?.results?.ewayBills)
                ? dbEways.results.ewayBills
                : (Array.isArray(dbEways?.results?.message)
                    ? dbEways.results.message
                    : [])));

    const combinedEways = [
        ...(Array.isArray(ewayBills) ? ewayBills : []),
        ...resolvedDbEways
    ];

    const seenEwayKeys = new Set();
    const ewaysList = combinedEways
        .filter(item => {
            if (!item) return false;
            const idKey = String(item.id || '');
            if (locallyDeletedGstIds.includes(idKey)) return false;
            const rawNo = item.ewayBillNo || item.eway_bill_no || item.eway_bill_number;
            const key = String(rawNo || idKey);
            if (seenEwayKeys.has(key)) return false;
            seenEwayKeys.add(key);
            return true;
        })
        .map(item => ({
            id: item.id,
            ewayBillNo: item.ewayBillNo || item.eway_bill_no || item.eway_bill_number || '',
            eway_bill_no: item.ewayBillNo || item.eway_bill_no || item.eway_bill_number || '',
            eway_bill_number: item.ewayBillNo || item.eway_bill_no || item.eway_bill_number || '',
            carrierName: item.carrierName || item.transporter_name || item.carrier_name || '',
            transporter_name: item.carrierName || item.transporter_name || item.carrier_name || '',
            vehicleNo: item.vehicleNo || item.vehicle_number || item.vehicle_reg_no || '',
            vehicle_number: item.vehicleNo || item.vehicle_number || item.vehicle_reg_no || '',
            distance: item.distance || (item.transport_distance ? `${item.transport_distance} Kms` : ''),
            transport_distance: parseInt(item.transport_distance) || parseInt(item.distance) || 0,
            sourceDestination: item.sourceDestination || (item.dispatch_location || item.delivery_location ? `${item.dispatch_location || ''} → ${item.delivery_destination || item.delivery_location || ''}` : ''),
            dispatch_location: item.dispatch_location || '',
            delivery_location: item.delivery_destination || item.delivery_location || '',
            status: item.status || 'Active',
            reference_invoice: item.reference_invoice || '',
            transport_mode: item.transport_mode || '',
            transporter_gstin: item.transporter_gstin || '',
            validUpto: item.valid_upto || item.validUpto || '',
            url: item.url || item.print_url || item.pdf_url || '',
            print_url: item.url || item.print_url || item.pdf_url || '',
            pdf_url: item.url || item.print_url || item.pdf_url || ''
        }));

    const activeBusinessProfile = (businessProfile?.data || businessProfile) || JSON.parse(localStorage.getItem('cliks_org_profile') || localStorage.getItem('cliks_business_config') || '{}');

    const defaultSender = {
      legal_name: activeBusinessProfile.business_name || activeBusinessProfile.legal_name || activeBusinessProfile.companyName || "Welton Consignor",
      gstin: activeBusinessProfile.gstin || activeBusinessProfile.gstinRef || "05AAAPG7885R002",
      state: activeBusinessProfile.state_registered || activeBusinessProfile.stateRegistered || "Uttarakhand",
      state_code: (activeBusinessProfile.gstin ? activeBusinessProfile.gstin.slice(0, 2) : (activeBusinessProfile.gstinRef ? activeBusinessProfile.gstinRef.slice(0, 2) : "05")),
      address: activeBusinessProfile.address || activeBusinessProfile.registeredAddress || "Dehradun Central Road",
      location: activeBusinessProfile.city || (activeBusinessProfile.address ? activeBusinessProfile.address.split(',')[0]?.trim() : "Dehradun") || "Dehradun",
      pincode: activeBusinessProfile.pincode || 248001
    };

    const gstProfile = {
        gstin: defaultSender.gstin,
        legal_name: defaultSender.legal_name,
        business_type: 'Private Limited',
        place_of_business: defaultSender.state,
        state_code: defaultSender.state_code
    };

    const gstInvoicesList = (Array.isArray(dbGstInvoices) ? dbGstInvoices : [])
        .filter(item => !locallyDeletedGstIds.includes(String(item.id)))
        .filter(item => {
            const client = String(item.customer_name || item.client_name || '').toLowerCase();
            const irn = String(item.irn || item.govt_irn || item.irn_hash || item.irnNo || item.ack_irn || item.irn_number || '');
            if (client.includes('test customer') || client.includes('test vendor') || client.includes('sthuthya') || irn.includes('IRN-TEST')) {
                return false;
            }
            return true;
        })
        .map(item => ({
            id: item.id,
            invoice_number: item.invoice_number || 'N/A',
            type: item.invoice_type || 'B2B',
            invoice_type: item.invoice_type || 'B2B',
            date: item.created_at ? item.created_at.split('T')[0] : new Date().toISOString().split('T')[0],
            place_of_supply: item.place_of_supply || 'N/A',
            taxable_value: parseFloat(item.taxable_value) || 0,
            gst_percentage: parseFloat(item.gst_percentage) || 18,
            cgst_amount: parseFloat(item.cgst_amount) || 0,
            sgst_amount: parseFloat(item.sgst_amount) || 0,
            cgst_sgst: `${parseFloat(item.cgst_amount) || 0} + ${parseFloat(item.sgst_amount) || 0}`,
            igst_amount: parseFloat(item.igst_amount) || 0,
            igst: parseFloat(item.igst_amount) || 0,
            total_tax: parseFloat(item.total_tax) || 0,
            total_gst: parseFloat(item.total_tax) || 0,
            reverse_charge: item.reverse_charge || 'No',
            irn: item.irn || item.govt_irn || item.irn_hash || item.irnNo || item.ack_irn || item.irn_number || '',
            irn_number: item.irn_number || item.irn || item.govt_irn || item.irn_hash || item.irnNo || item.ack_irn || '',
            govt_irn: item.govt_irn || item.irn || item.irn_number || '',
            irn_hash: item.irn_hash || item.irn || item.irn_number || '',
            irnNo: item.irnNo || item.irn || item.irn_number || '',
            ack_irn: item.ack_irn || item.irn || item.irn_number || '',
            qr_status: item.qr_status || 'Pending',
            status: 'READY',
            export_under_lut: item.export_under_lut || 'false',
            lut_document_path: item.lut_document_path || '',
            lut_file_name: item.lut_file_name || '',
            lut_uploaded_at: item.lut_uploaded_at || '',
            lut_uploaded_by: item.lut_uploaded_by || '',
            customer_name: item.customer_name || item.client_name || 'N/A',
            customer_gstin: item.customer_gstin || 'N/A',
            customer_state: item.customer_state || item.place_of_supply || 'N/A',
            sender_name: item.sender_name || 'N/A',
            sender_gstin: item.sender_gstin || 'N/A',
            sender_state: item.sender_state || 'N/A'
        }));

    // Mutations for GST e-Invoice & e-Way
    const generateGstInvoiceMutation = useMutation({
        mutationFn: (data) => gstService.generateInvoice(data),
        onSuccess: (resData, variables) => {
            const rawMsg = resData?.results?.message || resData?.data?.results?.message || resData?.data || resData || {};
            const irnVal = rawMsg.Irn || rawMsg.irn || resData?.irn || resData?.irn_number || null;
            const ackNoVal = rawMsg.AckNo || rawMsg.ack_no || resData?.ack_no || resData?.AckNo || null;
            const ackDtVal = rawMsg.AckDt || rawMsg.ack_date || resData?.ack_date || resData?.AckDt || null;
            const pdfVal = getSafePdfUrl(rawMsg.EinvoicePdf || rawMsg.QRCodeUrl || resData?.pdf_url || resData?.einvoice_pdf_url || null);
            const qrVal = rawMsg.SignedQRCode || rawMsg.signed_qr_code || resData?.SignedQRCode || resData?.signed_qr_code || null;
            const invoiceNum = resData?.invoice_number || resData?.document_number || rawMsg.document_number || variables?.document_number || `CLK-INV-${Math.floor(1000 + Math.random() * 9000)}`;

            const taxable = parseFloat(variables?.taxable_value || resData?.taxable_value || resData?.taxable_amount || 1000);
            const gstPct = parseFloat(variables?.gst_percentage || resData?.gst_percentage || 18);
            const totalTax = taxable * (gstPct / 100);
            const totalAmt = taxable + totalTax;

            const newRecord = {
                id: resData?.id || rawMsg.id || Date.now(),
                invoice_number: invoiceNum,
                document_number: invoiceNum,
                date: ackDtVal || new Date().toISOString().split('T')[0],
                created_at: new Date().toISOString(),
                client_name: variables?.client_name || variables?.customer_name || 'Customer',
                customer_name: variables?.client_name || variables?.customer_name || 'Customer',
                customer_gstin: variables?.customer_gstin || '09AAAPG7885R002',
                invoice_type: variables?.invoice_type || 'B2B',
                place_of_supply: variables?.place_of_supply || '09-Uttar Pradesh',
                taxable_value: taxable,
                taxable_amount: taxable,
                gst_percentage: gstPct,
                cgst_amount: 0,
                sgst_amount: 0,
                igst_amount: totalTax,
                total_tax: totalTax,
                amount: totalAmt,
                total_amount: totalAmt,
                total_invoice: totalAmt,
                irn_number: irnVal,
                irn: irnVal,
                ack_no: ackNoVal,
                ack_date: ackDtVal,
                qr_status: 'Signed',
                pdf_url: pdfVal,
                url: pdfVal,
                SignedQRCode: qrVal,
                signed_qr_code: qrVal,
                status: 'GENERATED'
            };

            queryClient.setQueryData(['gstInvoices'], (old = []) => [newRecord, ...(Array.isArray(old) ? old : [])]);
            queryClient.setQueryData(['invoices'], (old = []) => [newRecord, ...(Array.isArray(old) ? old : [])]);
            queryClient.setQueryData(['salesInvoices'], (old = []) => [newRecord, ...(Array.isArray(old) ? old : [])]);

            queryClient.invalidateQueries({ queryKey: ['gstInvoices'] });
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['salesInvoices'] });
            queryClient.invalidateQueries({ queryKey: ['gstr3bReport'] });
            queryClient.invalidateQueries({ queryKey: ['gstr9Report'] });
            queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });

            setIsInvoiceModalOpen(false);
            setCustomerMode('existing');
            setSaveCustomerForFuture(false);
            setInvoiceForm({
                invoice_type: 'B2B',
                place_of_supply: '05-Uttarakhand',
                taxable_value: '',
                gst_percentage: 18,
                reverse_charge: 'No',
                client_name: '',
                customer_gstin: '',
                hsn_code: '100190',
                unit: 'BOX',
                quantity: 1,
                export_under_lut: 'No',
                lut_document_path: '',
                lut_file_name: '',
                lut_uploaded_at: '',
                lut_uploaded_by: '',
                sender_product_name: '',
                receiver_product_name: ''
            });

            setSelectedQrInvoice({
                ...newRecord,
                ...(resData?.data || resData),
                irn: irnVal,
                irn_number: irnVal,
                AckNo: ackNoVal,
                ack_no: ackNoVal,
                AckDt: ackDtVal,
                ack_date: ackDtVal,
                SignedQRCode: qrVal,
                signed_qr_code: qrVal,
                EinvoicePdf: pdfVal,
                pdf_url: pdfVal,
                results: resData?.results || resData?.data?.results || { message: rawMsg }
            });
        },
        onError: (err, variables) => {
            const responseData = err?.response?.data || {};
            const message = responseData.errorMessage || responseData.message || responseData.error || err.message || 'Server error';
            console.error('Failed to generate e-Invoice:', message);
            alert(`Failed to generate e-Invoice: ${message}`);
        }
    });

    const createEwayMutation = useMutation({
        mutationFn: (data) => complianceService.generateEWayBill(data),
        onSuccess: (resData, variables) => {
            queryClient.invalidateQueries(['eway-bills']);
            queryClient.invalidateQueries({ queryKey: ['eway-bills'] });
            queryClient.invalidateQueries({ queryKey: ['gstEways'] });
            queryClient.invalidateQueries({ queryKey: ['gstInvoices'] });
            setIsEwayModalOpen(false);
            setEwayForm({
                invoice_number: '',
                invoice_date: new Date().toISOString().split('T')[0],
                transport_mode: 'Road',
                transporter_name: 'M/S UTTARAYAN CO-OPERATIVE FOR RENEWABLE ENERGY',
                transporter_gstin: '05AAAAU6537D1ZO',
                vehicle_number: '',
                transport_distance: '',
                dispatch_location: '',
                delivery_location: '',
                goods_product_name: '',
                goods_hsn_code: '',
                goods_quantity: '',
                goods_unit: 'Pcs',
                goods_taxable_value: '',
                goods_gst_rate: '18',
                is_invoice_selected: false,
                goods_items: []
            });
            setValidationErrors({});

            const res = resData?._isAxiosResponse ? resData : { data: resData, ...resData };
            const formData = variables || {};

            const newRecord = {
              id: res.data?.results?.message?.ewayBillNo || res.results?.message?.ewayBillNo || res.data?.ewayBillNo || Date.now(),
              ewayBillNo: res.data?.results?.message?.ewayBillNo || res.results?.message?.ewayBillNo || res.data?.ewayBillNo || res.ewayBillNo,
              eway_bill_no: res.data?.results?.message?.ewayBillNo || res.results?.message?.ewayBillNo || res.data?.ewayBillNo || res.ewayBillNo,
              eway_bill_number: res.data?.results?.message?.ewayBillNo || res.results?.message?.ewayBillNo || res.data?.ewayBillNo || res.ewayBillNo,
              carrierName: formData.transport_company_name || formData.transporter_name || "TAPURI",
              transporter_name: formData.transport_company_name || formData.transporter_name || "TAPURI",
              vehicleNo: formData.vehicle_number || "KA12BL4567",
              vehicle_number: formData.vehicle_number || "KA12BL4567",
              distance: `${formData.distance || formData.transport_distance || 10} Kms`,
              transport_distance: formData.distance || formData.transport_distance || 10,
              sourceDestination: `${formData.dispatch_location || "Dehradun"} → ${formData.delivery_destination || formData.delivery_location || "Dehradun"}`,
              dispatch_location: formData.dispatch_location || "Dehradun",
              delivery_location: formData.delivery_destination || formData.delivery_location || "Dehradun",
              status: "GENERATED",
              validUpto: res.data?.results?.message?.validUpto || res.results?.message?.validUpto || res.data?.validUpto || res.validUpto || "—",
              url: res.data?.results?.message?.url || res.results?.message?.url || res.data?.url || res.url
            };
            setEwayBills(prev => [newRecord, ...(Array.isArray(prev) ? prev : [])]);
            queryClient.invalidateQueries({ queryKey: ['gstEways'] });
            queryClient.invalidateQueries({ queryKey: ['eway-bills'] });
            queryClient.invalidateQueries({ queryKey: ['salesInvoices'] });
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['inventory'] });
            queryClient.invalidateQueries({ queryKey: ['gstInvoices'] });

            setSuccessModalData({
                ewayBillNo: newRecord.ewayBillNo || '—',
                validUpto: newRecord.validUpto || '—',
                pdfUrl: newRecord.url ? getSafePdfUrl(newRecord.url) : null
            });
        },
        onError: (err) => {
            const apiError = err?.response?.data?.results?.message || err?.response?.data?.message || err?.response?.data?.error?.message || err?.message || "Failed to generate e-Way Bill";
            console.error('Failed to generate e-Way Bill:', apiError);
            alert(apiError);
        }
    });

    const deleteGstInvoiceMutation = useMutation({
        mutationFn: (id) => gstService.deleteInvoice(id),
        onMutate: (targetId) => {
            setLocallyDeletedGstIds(prev => [...prev, String(targetId)]);
        },
        onSuccess: (_, deletedId) => {
            queryClient.setQueryData(['gstInvoices'], (old = []) => 
                Array.isArray(old) ? old.filter(item => String(item.id) !== String(deletedId)) : []
            );
            queryClient.setQueryData(['gstEways'], (old = []) => 
                Array.isArray(old) ? old.filter(item => String(item.id) !== String(deletedId)) : []
            );
            queryClient.invalidateQueries({ queryKey: ['gstInvoices'] });
            queryClient.invalidateQueries({ queryKey: ['gstEways'] });
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
        },
        onError: (err) => {
            console.error('[GST Deletion] Network error:', err);
            alert('Unable to reach billing network. Please retry.');
        }
    });

    const handleGenerateGstInvoice = async (e) => {
        e.preventDefault();
        
        const errors = {};
        if (!invoiceForm.client_name || !invoiceForm.client_name.trim()) {
            errors.client_name = 'Customer Name is required.';
        }
        if (invoiceForm.invoice_type === 'B2B') {
            if (!invoiceForm.customer_gstin || !invoiceForm.customer_gstin.trim()) {
                errors.customer_gstin = 'Customer GSTIN is required for B2B invoices.';
            } else {
                const gstinRegex = /^[0-9]{2}[A-Z0-9]{13}$/i;
                if (!gstinRegex.test(invoiceForm.customer_gstin.trim())) {
                    errors.customer_gstin = 'Invalid GSTIN format (15-characters, e.g. 05AAAPG7885R002).';
                }
            }
        }
        const val = parseFloat(invoiceForm.taxable_value) || 0;
        if (val <= 0) {
            errors.taxable_value = 'Taxable value must be greater than 0.';
        }
        if (invoiceForm.invoice_type === 'Export' && invoiceForm.export_under_lut === 'Yes') {
            if (!invoiceForm.lut_document_path) {
                errors.lut_document_path = 'Please upload a valid LUT document.';
                alert('Please upload a valid LUT document.');
            }
        }
        if (!invoiceForm.receiver_product_name || !invoiceForm.receiver_product_name.trim()) {
            errors.receiver_product_name = 'Product Name / Description is required.';
        }
        
        if (Object.keys(errors).length > 0) {
            setValidationErrors(errors);
            console.warn('[e-Invoice Validation Failed] Validation errors:', errors);
            return;
        }
        
        setValidationErrors({});
        
        if (customerMode === 'manual' && saveCustomerForFuture) {
            try {
                const autoEmail = `${(invoiceForm.client_name || 'customer').toLowerCase().replace(/[^a-z0-9]/g, '') || 'client'}@bnxmail.com`;
                await crmService.createCustomer({
                    name: invoiceForm.client_name,
                    outstanding_balance: 0,
                    total_spent: parseFloat(invoiceForm.taxable_value) || 0,
                    gstin: invoiceForm.customer_gstin,
                    state: invoiceForm.place_of_supply,
                    place_of_supply: invoiceForm.place_of_supply,
                    phone_number: invoiceForm.client_phone ? invoiceForm.client_phone.replace(/\D/g, '').slice(-10) : undefined,
                    phone: invoiceForm.client_phone ? invoiceForm.client_phone.replace(/\D/g, '').slice(-10) : undefined,
                    email: invoiceForm.client_email || autoEmail
                });
                queryClient.invalidateQueries({ queryKey: ['customers'] });
                queryClient.invalidateQueries({ queryKey: ['business-customers'] });
            } catch (err) {
                console.error('[Generate Invoice] Failed to save customer:', err);
            }
        }

        const today = new Date();
        const formattedDate = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;
        const generatedDocNumber = `CLK-INV-${Math.floor(1000 + Math.random() * 9000)}`;

        generateGstInvoiceMutation.mutate({
            document_number: generatedDocNumber,
            document_date: formattedDate,
            invoice_type: invoiceForm.invoice_type,
            place_of_supply: invoiceForm.place_of_supply,
            taxable_value: parseFloat(invoiceForm.taxable_value) || 0,
            gst_percentage: invoiceForm.invoice_type === 'Export' && invoiceForm.export_under_lut === 'Yes' ? 0 : (parseInt(invoiceForm.gst_percentage) || 18),
            reverse_charge: invoiceForm.reverse_charge,
            client_name: invoiceForm.client_name,
            customer_gstin: invoiceForm.customer_gstin,
            product_name: invoiceForm.sender_product_name || invoiceForm.receiver_product_name || 'Wheat',
            hsn_code: invoiceForm.hsn_code || '100190',
            unit: invoiceForm.unit || 'BOX',
            quantity: Number(invoiceForm.quantity || 1),
            export_under_lut: invoiceForm.invoice_type === 'Export' && invoiceForm.export_under_lut === 'Yes' ? 'true' : 'false',
            lut_document_path: invoiceForm.invoice_type === 'Export' && invoiceForm.export_under_lut === 'Yes' ? invoiceForm.lut_document_path : '',
            lut_file_name: invoiceForm.invoice_type === 'Export' && invoiceForm.export_under_lut === 'Yes' ? invoiceForm.lut_file_name : '',
            lut_uploaded_at: invoiceForm.invoice_type === 'Export' && invoiceForm.export_under_lut === 'Yes' ? invoiceForm.lut_uploaded_at : '',
            lut_uploaded_by: invoiceForm.invoice_type === 'Export' && invoiceForm.export_under_lut === 'Yes' ? invoiceForm.lut_uploaded_by : '',
            sender_product_name: invoiceForm.sender_product_name,
            receiver_product_name: invoiceForm.receiver_product_name,
            user_gstin: defaultSender.gstin,
            seller_name: defaultSender.legal_name,
            seller_gstin: defaultSender.gstin,
            seller_address: defaultSender.address,
            seller_location: defaultSender.location,
            seller_pincode: defaultSender.pincode,
            seller_state: defaultSender.state,
            seller_state_code: defaultSender.state_code
        });
    };

    const handleCreateEway = (e) => {
        e.preventDefault();
        const errors = {};
        
        if (!ewayForm.invoice_number.trim()) {
            errors.invoice_number = "Invoice number is required";
        }
        if (!ewayForm.invoice_date) {
            errors.invoice_date = "Invoice date is required";
        }
        if (!ewayForm.transport_mode) {
            errors.transport_mode = "Transport mode is required";
        }
        if (!ewayForm.transporter_name.trim()) {
            errors.transporter_name = "Transporter company name is required";
        }
        const cleanTransporterGstin = (ewayForm.transporter_gstin || '').trim().toUpperCase();
        if (!cleanTransporterGstin) {
            errors.transporter_gstin = "Transporter GSTIN is required";
        } else {
            const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
            if (!gstinRegex.test(cleanTransporterGstin)) {
                errors.transporter_gstin = "Invalid Indian GSTIN format (e.g. 27AAAAA1111A1Z1)";
            }
        }
        if (ewayForm.transport_mode === 'Road') {
            if (!ewayForm.vehicle_number.trim()) {
                errors.vehicle_number = "Vehicle number is required for Road transport";
            } else {
                const cleanedVehicle = ewayForm.vehicle_number.replace(/[\s-]/g, '').toUpperCase();
                const vehicleRegex = /^[A-Z]{2}[0-9]{2}[A-Z]{0,3}[0-9]{4}$/;
                if (!vehicleRegex.test(cleanedVehicle)) {
                    errors.vehicle_number = "Invalid Indian vehicle format (e.g. MH-02-EH-9081)";
                }
            }
        }
        const dist = parseFloat(ewayForm.transport_distance);
        if (isNaN(dist) || dist <= 0) {
            errors.transport_distance = "Distance must be a positive number";
        }
        if (!ewayForm.dispatch_location.trim()) {
            errors.dispatch_location = "Dispatch location is required";
        }
        if (!ewayForm.delivery_location.trim()) {
            errors.delivery_location = "Delivery destination is required";
        }

        if (!ewayForm.is_invoice_selected) {
            if (!ewayForm.goods_product_name.trim()) {
                errors.goods_product_name = "Product Name is required";
            }
            const qty = parseFloat(ewayForm.goods_quantity);
            if (isNaN(qty) || qty <= 0) {
                errors.goods_quantity = "Quantity cannot be negative or zero.";
            }
            const taxable = parseFloat(ewayForm.goods_taxable_value);
            if (isNaN(taxable) || taxable < 0) {
                errors.goods_taxable_value = "Amount/Taxable value cannot be negative. Please enter a valid positive amount.";
            }
        }

        if (Object.keys(errors).length > 0) {
            setValidationErrors(errors);
            return;
        }
        
        setValidationErrors({});
        
        let payload = {
            invoice_number: ewayForm.invoice_number,
            invoice_date: ewayForm.invoice_date,
            transport_mode: ewayForm.transport_mode,
            transport_company_name: ewayForm.transporter_name,
            transporter_name: ewayForm.transporter_name,
            transporter_id: cleanTransporterGstin,
            transporterGstin: cleanTransporterGstin,
            transporter_gstin: cleanTransporterGstin,
            vehicle_number: ewayForm.transport_mode === 'Road' ? ewayForm.vehicle_number : (ewayForm.vehicle_number || 'UK07AB1234'),
            distance: ewayForm.transport_distance,
            transport_distance: parseInt(ewayForm.transport_distance),
            dispatch_location: ewayForm.dispatch_location || defaultSender.location || 'Dehradun',
            delivery_location: ewayForm.delivery_location,
            delivery_destination: ewayForm.delivery_location,
            client_name: ewayForm.client_name || ewayForm.customer_name || ewayForm.delivery_location || 'General Customer',
            user_gstin: defaultSender.gstin,
            consignor_name: defaultSender.legal_name,
            consignor_gstin: defaultSender.gstin,
            consignor_state: defaultSender.state,
            consignor_state_code: defaultSender.state_code,
            consignor_address: defaultSender.address,
            consignor_pincode: defaultSender.pincode
        };

        if (ewayForm.is_invoice_selected) {
            const taxVal = ewayForm.goods_items.reduce((sum, item) => sum + (parseFloat(item.price || item.rate || 0) * parseFloat(item.quantity || 0)), 0);
            const gstRate = parseFloat(ewayForm.goods_items[0]?.tax_rate || 18);
            const totalVal = ewayForm.goods_items.reduce((sum, item) => sum + parseFloat(item.total || 0), 0);
            payload = {
                ...payload,
                product_name: ewayForm.goods_items.map(i => i.description || i.product_name).join(', ') || 'Wheat',
                goods_product_name: ewayForm.goods_items.map(i => i.description || i.product_name).join(', ') || 'Wheat',
                hsn_code: Number(ewayForm.goods_items[0]?.hsn_code || ewayForm.goods_items[0]?.hsn) || 1001,
                goods_hsn_code: ewayForm.goods_items.map(i => i.hsn_code || i.hsn).filter(Boolean).join(', '),
                quantity: ewayForm.goods_items.reduce((sum, i) => sum + parseFloat(i.quantity || 0), 0) || 1,
                goods_quantity: ewayForm.goods_items.reduce((sum, i) => sum + parseFloat(i.quantity || 0), 0) || 1,
                unit: ewayForm.goods_items[0]?.unit || 'BOX',
                goods_unit: ewayForm.goods_items[0]?.unit || 'BOX',
                taxable_value: taxVal,
                goods_taxable_value: taxVal,
                gst_rate: gstRate,
                goods_gst_rate: gstRate,
                total_value: totalVal,
                goods_total_value: totalVal,
                items: ewayForm.goods_items
            };
        } else {
            const taxable = parseFloat(ewayForm.goods_taxable_value) || 0;
            const rate = parseFloat(ewayForm.goods_gst_rate || 18);
            const total = taxable * (1 + rate / 100);
            payload = {
                ...payload,
                product_name: ewayForm.goods_product_name || 'Wheat',
                goods_product_name: ewayForm.goods_product_name || 'Wheat',
                hsn_code: Number(ewayForm.goods_hsn_code) || 1001,
                goods_hsn_code: ewayForm.goods_hsn_code,
                quantity: parseFloat(ewayForm.goods_quantity) || 1,
                goods_quantity: parseFloat(ewayForm.goods_quantity) || 1,
                unit: ewayForm.goods_unit || 'BOX',
                goods_unit: ewayForm.goods_unit || 'BOX',
                taxable_value: taxable,
                goods_taxable_value: taxable,
                gst_rate: rate,
                goods_gst_rate: rate,
                total_value: total,
                goods_total_value: total,
                items: [{
                    product_name: ewayForm.goods_product_name || 'Wheat',
                    description: ewayForm.goods_product_name || 'Wheat',
                    hsn_code: Number(ewayForm.goods_hsn_code) || 1001,
                    quantity: parseFloat(ewayForm.goods_quantity) || 1,
                    unit: ewayForm.goods_unit || 'BOX',
                    unit_of_product: ewayForm.goods_unit || 'BOX',
                    price: parseFloat(ewayForm.goods_quantity) > 0 ? (taxable / parseFloat(ewayForm.goods_quantity)) : taxable,
                    tax_rate: rate,
                    total: total
                }]
            };
        }

        createEwayMutation.mutate(payload);
    };

    // Mutations
    const adjustStockMutation = useMutation({
        mutationFn: ({ id, amount }) => inventoryService.adjustStock(id, amount)
    });

    // 🚀 UNIFIED PIPELINE: Hook into the central catalog matrix to deduct stock
    const adjustProductStockMutation = useMutation({
        mutationFn: ({ id, quantity }) => {
            const prod = catalogProducts.find(p => String(p.id) === String(id));
            if (prod) {
                const currentQty = parseFloat(prod.quantity) || 0;
                const updatedQty = Math.max(0, currentQty + quantity);
                const payload = {
                    ...prod,
                    quantity: updatedQty,
                    status: updatedQty < (prod.min_stock || 5) ? 'Low Stock' : 'In Stock'
                };
                return productsService.updateProduct(id, payload);
            }
            return Promise.resolve(null);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['products'] });
        }
    });

    const createMutation = useMutation({
        mutationFn: billingService.createInvoice,
        onSuccess: (newInvoice) => {
            // Deduct stock for each item if it's a Sales Invoice
            if (formData.invoice_type === 'GST' || formData.invoice_type === 'Non-GST') {
                formData.items.forEach(item => {
                    if (item.inventory_id) {
                        adjustStockMutation.mutate({ 
                            id: item.inventory_id, 
                            amount: -item.quantity 
                        });
                    }
                    // 📉 Automatically deplete central catalog counts
                    if (item.product_id) {
                        adjustProductStockMutation.mutate({
                            id: item.product_id,
                            quantity: -item.quantity
                        });
                    }
                });
            } else if (formData.invoice_type === 'Return') {
                // Add back stock for returns
                formData.items.forEach(item => {
                    if (item.inventory_id) {
                        adjustStockMutation.mutate({ 
                            id: item.inventory_id, 
                            amount: item.quantity 
                        });
                    }
                    // 📈 Replenish catalog on return events
                    if (item.product_id) {
                        adjustProductStockMutation.mutate({
                            id: item.product_id,
                            quantity: item.quantity
                        });
                    }
                });
            }

            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['inventory'] });
            queryClient.invalidateQueries({ queryKey: ['business-customers'] });
            
            // Construct complete invoice object for visual preview combining server response & client data
            const invoiceForView = {
                ...formData,
                ...(newInvoice || {}), // Merge system generated IDs/timestamps if available
                items: typeof formData.items === 'string' ? JSON.parse(formData.items) : formData.items // Ensure it is array for template
            };

            // Close creation workspace and pop history
            if (window.history.state?.cliksView === 'live_preview') {
                window.history.go(-2);
            } else if (window.history.state?.cliksView === 'invoice_workspace') {
                window.history.back();
            }
            closeModal();
            
            // Render visual modal instantly on screen if preview is enabled
            if (activeConfig.noInvoicePreview !== true) {
                setViewingInvoice(invoiceForView);
            }
        }
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => billingService.updateInvoice(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            if (window.history.state?.cliksView === 'live_preview') {
                window.history.go(-2);
            } else if (window.history.state?.cliksView === 'invoice_workspace') {
                window.history.back();
            }
            closeModal();
        }
    });

    const deleteMutation = useMutation({
        mutationFn: billingService.deleteInvoice,
        onSuccess: (_, deletedId) => {
            queryClient.setQueryData(['invoices'], (old = []) => 
                Array.isArray(old) ? old.filter(inv => String(inv.id) !== String(deletedId)) : []
            );
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
        }
    });

    const closeModal = () => {
        if (!standaloneCreateMode) {
            setIsModalOpen(false);
        }
        setEditingInvoice(null);
        setShowLivePreview(false); // Reset live preview mode
        setSelectedCustomerObject(null);
        setFetchedLoyaltyCustomer(null);
        setIsExchangeMode(false);
        const todayStr = new Date().toISOString().split('T')[0];
        const defaultDue = calculateDueDateFromTerms(todayStr, 'Net 30');
        const targetPrefix = getPrefixForType('GST');
        setFormData({
            invoice_number: standaloneCreateMode ? `${targetPrefix}000001` : '',
            client_name: activeConfig?.cashSale ? 'Cash Customer' : '',
            client_email: activeConfig.cashSale ? 'cash@customer.local' : '',
            client_phone: '',
            alternate_phone: '',
            salesperson_name: '',
            client_gstin: '',
            billing_address: '',
            shipping_address: '',
            amount: 0,
            tax_amount: 0,
            additional_charges: 0,
            additional_charges_label: 'Delivery / Packaging',
            overall_discount_type: 'flat',
            overall_discount_value: 0,
            total_amount: 0,
            paid_amount: 0,
            due_amount: 0,
            bank_account_id: '',
            card_mode: 'Debit Card',
            split_payments: { cash: 0, upi: 0, bank: 0, card: 0 },
            discount_amount: 0,
            round_off: 0,
            status: 'Unpaid',
            invoice_date: todayStr,
            date: todayStr,
            terms: 'Net 30',
            due_date: defaultDue,
            payment_mode: activeConfig.cashSale ? 'Cash' : 'Bank',
            invoice_type: 'GST',
            tax_type: activeConfig.inclusiveTax ? 'Inclusive' : 'Exclusive',
            redeemed_points: 0,
            earned_points: 0,
            items: [{ 
                description: '', 
                quantity: 1, 
                free_quantity: 0,
                price: 0, 
                tax_rate: 18, 
                unit: 'Pcs',
                hsn_code: '',
                discount_percent: 0,
                discount_amount: 0,
                mfg_date: '',
                expiry_date: '',
                return_validity_date: '',
                size: '',
                colour: '',
                total: 0 
            }]
        });
        if (standaloneCreateMode) {
            billingService.getNextNumber('GST', null, targetPrefix).then(nextNum => {
                if (nextNum) setFormData(prev => ({ ...prev, invoice_number: nextNum }));
            }).catch(() => {});
        }
    };

    // Navigation and history handlers so pressing browser Back or UI Back returns cleanly
    const handleCloseLivePreview = React.useCallback(() => {
        if (window.history.state?.cliksView === 'live_preview') {
            window.history.back();
        } else {
            setShowLivePreview(false);
        }
    }, []);

    const handleExitInvoiceWorkspace = React.useCallback(() => {
        if (standaloneCreateMode) {
            navigate('/sales/invoice');
            return;
        }
        if (window.history.state?.cliksView === 'live_preview') {
            setShowLivePreview(false);
            closeModal();
            window.history.go(-2);
        } else if (window.history.state?.cliksView === 'invoice_workspace') {
            closeModal();
            window.history.back();
        } else {
            closeModal();
        }
    }, [standaloneCreateMode, navigate]);

    React.useEffect(() => {
        if (isModalOpen) {
            window.history.pushState({ cliksView: 'invoice_workspace' }, '');
        }
    }, [isModalOpen]);

    React.useEffect(() => {
        if (showLivePreview) {
            window.history.pushState({ cliksView: 'live_preview' }, '');
        }
    }, [showLivePreview]);

    React.useEffect(() => {
        if (viewingInvoice) {
            window.history.pushState({ cliksView: 'view_invoice' }, '');
        }
    }, [viewingInvoice]);

    React.useEffect(() => {
        if (isHistoryModalOpen) {
            window.history.pushState({ cliksView: 'invoice_history' }, '');
        }
    }, [isHistoryModalOpen]);

    const handleCloseHistoryModal = React.useCallback(() => {
        if (window.history.state?.cliksView === 'invoice_history') {
            window.history.back();
        } else {
            setIsHistoryModalOpen(false);
        }
    }, []);

    React.useEffect(() => {
        const handlePopState = () => {
            if (isHistoryModalOpen) {
                setIsHistoryModalOpen(false);
                return;
            }
            if (viewingInvoice) {
                setViewingInvoice(null);
                return;
            }
            if (showLivePreview) {
                setShowLivePreview(false);
                return;
            }
            if (isModalOpen) {
                closeModal();
                return;
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, [isHistoryModalOpen, viewingInvoice, showLivePreview, isModalOpen]);

    const handleExchangeInvoice = (invoice = null) => {
        setEditingInvoice(null);
        setIsExchangeMode(true);
        if (invoice) {
            const selectedCustomer = customers?.find(c => c.name === invoice.client_name);
            setSelectedCustomerObject(selectedCustomer || null);
            const parsedItems = invoice.items ? (typeof invoice.items === 'string' ? JSON.parse(invoice.items) : invoice.items) : [];
            const mappedItems = Array.isArray(parsedItems) && parsedItems.length > 0
                ? parsedItems.map(it => ({
                    description: it.description || it.product_name || it.name || '',
                    product_id: it.product_id || null,
                    inventory_id: it.inventory_id || null,
                    hsn_code: it.hsn_code || '',
                    price: parseFloat(it.price) || 0,
                    quantity: parseFloat(it.quantity) || 1,
                    free_quantity: 0,
                    unit: it.unit || 'Pcs',
                    discount_percent: parseFloat(it.discount_percent) || 0,
                    discount_amount: parseFloat(it.discount_amount) || 0,
                    tax_rate: parseFloat(it.tax_rate) || 18,
                    total: parseFloat(it.total) || ((parseFloat(it.price) || 0) * (parseFloat(it.quantity) || 1))
                }))
                : [{ description: '', hsn_code: '', price: 0, quantity: 1, free_quantity: 0, unit: 'Pcs', discount_percent: 0, discount_amount: 0, tax_rate: 18, total: 0 }];
            const totals = calculateTotals(mappedItems, invoice.tax_type || 'GST', {});
            setFormData(prev => ({
                ...prev,
                client_name: invoice.client_name || '',
                client_email: invoice.client_email || '',
                client_gstin: invoice.client_gstin || '',
                client_address: invoice.client_address || '',
                invoice_type: 'Return',
                tax_type: invoice.tax_type || 'GST',
                notes: `Exchange against ${invoice.invoice_number || `INV-${invoice.id}`}`,
                items: mappedItems,
                ...totals
            }));
        } else {
            setFormData(prev => ({
                ...prev,
                invoice_type: 'Return',
                notes: 'Customer Exchange Bill'
            }));
        }
        setIsModalOpen(true);
    };

    const handleEdit = (invoice) => {
        if (activeConfig.passcodeTxn) {
            const pin = prompt("Enter Security Passcode to authorize transaction edit:");
            if (pin !== "1234") {
                alert("Unauthorized: Incorrect security passcode.");
                return;
            }
        }
        setEditingInvoice(invoice);
        const selectedCustomer = customers?.find(c => c.name === invoice.client_name);
        if (selectedCustomer) {
            setSelectedCustomerObject(selectedCustomer);
        } else {
            setSelectedCustomerObject(null);
        }
        const parsedItems = invoice.items ? (typeof invoice.items === 'string' ? JSON.parse(invoice.items) : invoice.items) : [];
        const isInvUnpaid = invoice.status === 'Unpaid' || invoice.status === 'Draft' || invoice.status === 'Overdue';
        const totalVal = invoice.total_amount || invoice.amount || 0;
        const paidVal = isInvUnpaid ? 0 : (invoice.paid_amount !== undefined && invoice.paid_amount !== null ? invoice.paid_amount : (invoice.status === 'Paid' ? totalVal : 0));
        const dueVal = isInvUnpaid ? totalVal : (invoice.due_amount !== undefined && invoice.due_amount !== null ? invoice.due_amount : Math.max(0, totalVal - paidVal));

        setFormData({
            invoice_number: invoice.invoice_number,
            client_name: invoice.client_name,
            client_email: invoice.client_email,
            client_gstin: invoice.client_gstin || '',
            billing_address: invoice.billing_address || '',
            shipping_address: invoice.shipping_address || '',
            amount: invoice.amount,
            tax_amount: invoice.tax_amount || 0,
            total_amount: totalVal,
            paid_amount: paidVal,
            due_amount: dueVal,
            bank_account_id: invoice.bank_account_id || '',
            discount_amount: invoice.discount_amount || 0,
            round_off: invoice.round_off || 0,
            status: invoice.status || 'Unpaid',
            invoice_date: invoice.created_at ? new Date(invoice.created_at).toISOString().split('T')[0] : (invoice.date || invoice.due_date || new Date().toISOString().split('T')[0]),
            date: invoice.created_at ? new Date(invoice.created_at).toISOString().split('T')[0] : (invoice.date || invoice.due_date || new Date().toISOString().split('T')[0]),
            terms: invoice.terms || 'Net 30',
            due_date: invoice.due_date || new Date().toISOString().split('T')[0],
            payment_mode: invoice.payment_mode || 'Cash',
            invoice_type: invoice.invoice_type || 'GST',
            tax_type: invoice.tax_type || 'Exclusive',
            redeemed_points: invoice.redeemed_points || 0,
            earned_points: invoice.earned_points || 0,
            items: parsedItems.length > 0 ? parsedItems : [{ 
                description: '', 
                quantity: 1, 
                price: 0, 
                tax_rate: 18, 
                unit: 'Pcs',
                hsn_code: '',
                discount_percent: 0,
                discount_amount: 0,
                total: 0 
            }]
        });
        setIsModalOpen(true);
    };

    React.useEffect(() => {
        const q = searchParams.get('q');
        if (q) {
            setSearchTerm(q);
            if (invoices && invoices.length > 0) {
                const match = invoices.find(inv => 
                    String(inv.invoice_number).toLowerCase() === q.toLowerCase() ||
                    String(inv.id) === q
                );
                if (match) {
                    handleEdit(match);
                }
            }
        }
    }, [searchParams, invoices]);

    const handleSubmit = (e, forcedAction = null) => {
        if (e && e.preventDefault) e.preventDefault();
        const submitAction = forcedAction || e?.nativeEvent?.submitter?.dataset?.action || 'save';

        // ── Global Field Validations ──
        const emailErr = validateEmail(formData.client_email, activeConfig.billingType !== 'lite');
        if (emailErr) {
            alert(emailErr);
            return;
        }

        const gstinErr = validateGstin(formData.client_gstin, false);
        if (gstinErr) {
            alert(gstinErr);
            return;
        }
        
        // ── Validation Checks from master customization configurations ──
        if (activeConfig.negativeStock) {
            for (const item of formData.items) {
                if (item.product_id) {
                    const prod = catalogProducts.find(p => String(p.id) === String(item.product_id));
                    if (prod && (prod.quantity || 0) < item.quantity) {
                        alert(`Negative Inventory Restricted: "${item.description}" has only ${prod.quantity || 0} units left in stock, but you requested ${item.quantity}.`);
                        return;
                    }
                } else if (item.inventory_id) {
                    const inv = inventoryItems.find(i => String(i.id) === String(item.inventory_id));
                    if (inv && (inv.quantity || 0) < item.quantity) {
                        alert(`Negative Inventory Restricted: "${item.description}" has only ${inv.quantity || 0} units left in stock, but you requested ${item.quantity}.`);
                        return;
                    }
                }
            }
        }

        if (activeConfig.blockParties) {
            const exists = customers.some(c => c.name === formData.client_name);
            if (!exists) {
                alert(`Lock Contact Generation Active: "${formData.client_name}" is a new contact record. Creating new contacts directly within invoice forms is restricted.`);
                return;
            }
        }

        if (activeConfig.hsnCode) {
            const missingHSN = formData.items.some(item => !item.hsn_code || !item.hsn_code.trim());
            if (missingHSN) {
                alert(`Force HSN Mandatory: All billed invoice items must include a valid HSN/SAC code.`);
                return;
            }
        }

        // Derive Status Logic
        const total = parseFloat(formData.total_amount) || 0;
        const paid = parseFloat(formData.paid_amount) || 0;
        const due = Math.max(0, total - paid);
        
        let calculatedStatus = formData.status;
        if (submitAction === 'draft' || formData.status === 'Draft') {
            calculatedStatus = 'Draft';
        } else if (formData.status === 'Unpaid' || paid === 0) {
            calculatedStatus = 'Unpaid';
        } else if (paid < total) {
            calculatedStatus = 'Partially Paid';
        } else {
            calculatedStatus = 'Paid';
        }

        // Auto-save new customer to Sales -> Customers if not present
        if (formData.client_name?.trim() && !activeConfig.blockParties) {
            const existingCust = (customers || []).find(
                c => (c.name || '').trim().toLowerCase() === formData.client_name.trim().toLowerCase()
            );
            if (!existingCust && typeof customersService?.createCustomer === 'function') {
                customersService.createCustomer({
                    name: formData.client_name.trim(),
                    email: formData.client_email || '',
                    phone: formData.client_phone || '',
                    gstin: formData.client_gstin || '',
                    billing_address: formData.billing_address || '',
                    shipping_address: formData.shipping_address || ''
                }).then(() => {
                    queryClient.invalidateQueries(['customers']);
                }).catch(() => {});
            }
        }

        // Extract payload and EXCLUDE loyalty points fields which don't exist on backend table schema
        // This prevents the 500 Internal Server error caused by extra unexpected columns
        const { redeemed_points: _redeemed_points, earned_points: _earned_points, ...filteredFormData } = formData;

        const billedByName = user?.username || user?.name || user?.full_name || user?.business_name || (user?.email ? user.email.split('@')[0] : 'Admin');

        const payload = {
            ...filteredFormData,
            date: formData.invoice_date || formData.date || new Date().toISOString().split('T')[0],
            created_at: formData.invoice_date || formData.date || new Date().toISOString().split('T')[0],
            billed_by: formData.billed_by || billedByName,
            sendPurchaseHistoryToCustomer: true,
            sendToCustomerHistory: true,
            status: calculatedStatus,
            due_amount: due,
            warehouse_id: billingStockLocation !== 'all' ? billingStockLocation : undefined,
            items: JSON.stringify(formData.items)
        };

        if (activeConfig.addTime) {
            const now = new Date();
            const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            payload.due_date = `${formData.due_date} (${timeStr})`;
        }

        if (loyaltyEnabled && activeSelectedCustomer) {
            const currentPts = activeSelectedCustomer.loyalty_points || 0;
            const newPts = Math.max(0, currentPts - (formData.redeemed_points || 0) + (formData.earned_points || 0));
            
            // Fire and forget update to CRM, success is handled seamlessly on invalidate query
            crmService.updateCustomer(activeSelectedCustomer.id, {
                ...activeSelectedCustomer,
                loyalty_points: newPts
            }).catch(e => console.error('Failed automatic loyalty update:', e));
        }

        if (editingInvoice) {
            updateMutation.mutate({ id: editingInvoice.id, data: payload });
        } else {
            if (safeInvoices.length >= invoiceLimit) {
                alert(`Sales invoice limit reached (${invoiceLimit.toLocaleString()} Invoices on ${activePlan}). Please upgrade your subscription plan to generate more invoices.`);
                navigate('/subscription');
                return;
            }
            // Create sales transaction inside paymentsStore
            if (paid > 0) {
                paymentsStore.addTransaction({
                    type: 'income',
                    reference_type: 'sales',
                    reference_id: formData.invoice_number,
                    bank_account_id: formData.bank_account_id || null,
                    amount: paid,
                    payment_method: formData.payment_mode.toLowerCase(),
                    notes: `Sales Payment received for Invoice ${formData.invoice_number}`
                });
            }

            createMutation.mutate(payload);
        }

        if (submitAction === 'print') {
            setTimeout(() => { window.print(); }, 350);
        } else if (submitAction === 'share') {
            const shareText = `Invoice ${formData.invoice_number} for ${formData.client_name || 'Customer'} - Total: ${formatCurrency(formData.total_amount)}`;
            if (navigator.share) {
                navigator.share({ title: `Invoice ${formData.invoice_number}`, text: shareText }).catch(() => {});
            } else if (navigator.clipboard?.writeText) {
                navigator.clipboard.writeText(shareText).then(() => {
                    alert('Invoice summary copied to clipboard for sharing!');
                }).catch(() => {});
            }
        }
    };

    const safeInvoices = Array.isArray(invoices) ? invoices : [];

    const filteredInvoices = safeInvoices.filter(inv => {
        const matchesSearch = 
            (inv.client_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (inv.invoice_number || '').toLowerCase().includes(searchTerm.toLowerCase());
        
        const matchesStatus = statusFilter === 'All' || (inv.status || 'Draft').toLowerCase() === statusFilter.toLowerCase();
        
        const rawDate = inv.due_date || inv.date || inv.created_at;
        const invDateStr = rawDate ? new Date(rawDate).toISOString().split('T')[0] : '';
        const matchesDate = !dateFilter || invDateStr === dateFilter || inv.due_date === dateFilter;

        return matchesSearch && matchesStatus && matchesDate;
    });

    const totalInvoiced = safeInvoices.reduce((acc, inv) => acc + parseFloat(inv.total_amount || inv.amount || 0), 0);
    const paidInvoiced = safeInvoices.filter(inv => inv.status === 'Paid').reduce((acc, inv) => acc + parseFloat(inv.total_amount || inv.amount || 0), 0);
    const pendingInvoiced = safeInvoices.filter(inv => inv.status !== 'Paid').reduce((acc, inv) => acc + parseFloat(inv.total_amount || inv.amount || 0), 0);

    const handleSendReminder = async (invoice) => {
        if (!invoice) return;
        const total = formatCurrency(invoice.total_amount || invoice.amount);
        const invNo = invoice.invoice_number || `#${invoice.id}`;
        const clientName = invoice.client_name || 'Customer';

        // 1. Locate customer contact phone number
        let phone = invoice.client_phone || invoice.customer_phone || invoice.phone;
        if (!phone) {
            const matchedCustomer = customers?.find(c => (c.name && clientName && c.name.toLowerCase() === clientName.toLowerCase()) || c.id === invoice.customer_id);
            phone = matchedCustomer?.phone_number || matchedCustomer?.phone || matchedCustomer?.mobile;
        }

        const cleanDigits = String(phone || '').replace(/\D/g, '');
        const recipientPhone = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;

        // 2. Dispatch to backend automated WhatsApp sender
        try {
            await apiClient.post(`/billing/invoices/${invoice.id || invoice.invoice_number}/send-whatsapp`, {
                phone: recipientPhone
            }).catch(() => {});
        } catch (e) {
            console.warn('[WhatsApp Dispatch Error]', e);
        }

        // 3. Compose structured WhatsApp invoice reminder
        const message = `Hello *${clientName}*,\n\nHere is your official invoice *${invNo}* from CLIKS BUSINESS for *${total}*.\n\n*Invoice Particulars:*\n• Date: ${invoice.due_date || 'Today'}\n• Payment Status: *${(invoice.status || 'Active').toUpperCase()}*\n\nPlease find your tax invoice details ready. Thank you for your business!`;

        const whatsappUrl = recipientPhone 
            ? `https://wa.me/${recipientPhone}?text=${encodeURIComponent(message)}`
            : `https://wa.me/?text=${encodeURIComponent(message)}`;

        window.open(whatsappUrl, '_blank');
    };

    const handleDelete = async (id) => {
        if (await customConfirm('Are you sure you want to delete this invoice?')) {
            if (activeConfig.passcode || activeConfig.passcodeTxn) {
                const pin = prompt("Enter Security Passcode to authorize deletion:");
                if (pin !== "1234") {
                    alert("Unauthorized: Incorrect security passcode.");
                    return;
                }
            }
            deleteMutation.mutate(id);
        }
    };

    const handlePreviewPDF = (invoice) => {
        try {
            localStorage.setItem('cliks_invoice_preview_data', JSON.stringify(invoice));
            localStorage.setItem('cliks_invoice_preview_template', activeTemplate);
            localStorage.setItem('cliks_invoice_preview_config', JSON.stringify(customConfig));
        } catch (error) {
            console.error('Failed to store invoice data for preview:', error);
        }
    };

    const renderInvoiceWorkspace = () => (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'white', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)', overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.75rem', borderBottom: '1px solid #F1F5F9', background: 'white', flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <button 
                        type="button" 
                        onClick={() => {
                            if (showLivePreview) {
                                handleCloseLivePreview();
                            } else {
                                handleExitInvoiceWorkspace();
                            }
                        }}
                        style={{ 
                            display: 'flex', alignItems: 'center', gap: '0.4rem', 
                            padding: '0.45rem 0.8rem', borderRadius: '8px', 
                            background: '#F1F5F9', color: '#475569', 
                            border: '1px solid #E2E8F0', fontWeight: '750', 
                            fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s'
                        }}
                    >
                        <ArrowLeft size={14} /> {showLivePreview ? 'Back to Form' : 'Back to Invoices'}
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <h2 style={{ fontSize: '1.2rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>{editingInvoice ? 'Edit Invoice' : 'New Invoice'}</h2>
                        <span style={{ fontSize: '0.75rem', color: '#BE185D', background: '#FCE7F3', fontWeight: '800', padding: '2px 8px', borderRadius: '6px' }}>
                            {formData.invoice_number}
                        </span>
                    </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {(() => {
                        const secWh = (Array.isArray(dbWarehousesList) ? dbWarehousesList : []).find(w => !w.is_main_store && w.code !== 'MAIN-STORE' && w.code !== 'MAIN-01' && w.code !== 'NORTH-02');
                        if (!secWh) return null;
                        const whVal = secWh.name || secWh.warehouse_name || 'Warehouse';
                        return (
                            <select
                                value={billingStockLocation}
                                onChange={(e) => setBillingStockLocation(e.target.value)}
                                title="Bill directly from Main Showroom or Warehouse stock"
                                style={{
                                    padding: '0.42rem 0.7rem', borderRadius: '8px',
                                    background: billingStockLocation === 'all' ? '#F8FAFC' : '#ECFDF5',
                                    color: billingStockLocation === 'all' ? '#334155' : '#047857',
                                    border: '1px solid #CBD5E1', fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer'
                                }}
                            >
                                <option value="all">Stock: All Locations</option>
                                <option value="Main Store">Bill From: Main Showroom</option>
                                <option value={whVal}>Bill From: Warehouse ({whVal})</option>
                            </select>
                        );
                    })()}
                    <button
                        type="button"
                        onClick={() => {
                            const nextState = !isExchangeMode;
                            setIsExchangeMode(nextState);
                            setFormData(prev => ({
                                ...prev,
                                invoice_type: nextState ? 'Return' : 'GST'
                            }));
                        }}
                        title="Toggle Exchange Bill mode"
                        style={{
                            display: 'flex', alignItems: 'center', gap: '5px',
                            padding: '0.45rem 0.75rem', borderRadius: '8px',
                            background: isExchangeMode ? '#FEF3C7' : '#F1F5F9',
                            color: isExchangeMode ? '#92400E' : '#475569',
                            border: isExchangeMode ? '1px solid #FDE68A' : '1px solid transparent',
                            fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer'
                        }}
                    >
                        <RotateCcw size={14} /> {isExchangeMode ? 'Exchange Bill ON' : 'Exchange Bill'}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            const snapshot = {
                                id: Date.now(),
                                heldAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                client_name: formData.client_name || 'Walk-in Customer',
                                total_amount: formData.total_amount || 0,
                                formData
                            };
                            const next = [snapshot, ...heldCarts].slice(0, 15);
                            persistHeldCarts(next);
                            closeModal();
                            if (!standaloneCreateMode) setIsModalOpen(true);
                        }}
                        title="Hold current invoice cart"
                        style={{
                            display: 'flex', alignItems: 'center', gap: '5px',
                            padding: '0.45rem 0.75rem', borderRadius: '8px',
                            background: '#EFF6FF', color: '#1D4ED8',
                            border: '1px solid #BFDBFE',
                            fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer'
                        }}
                    >
                        Hold
                    </button>
                    {heldCarts.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setIsHoldListOpen(prev => !prev)}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '5px',
                                padding: '0.45rem 0.75rem', borderRadius: '8px',
                                background: '#FEF2F2', color: '#B91C1C',
                                border: '1px solid #FECACA',
                                fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer'
                            }}
                        >
                            Held ({heldCarts.length})
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            queryClient.invalidateQueries({ queryKey: ['products'] });
                            queryClient.invalidateQueries({ queryKey: ['customers'] });
                            const targetPrefix = getPrefixForType(formData.invoice_type || 'GST');
                            billingService.getNextNumber(formData.invoice_type || 'GST', null, targetPrefix).then(nextNum => {
                                if (nextNum) setFormData(prev => ({ ...prev, invoice_number: nextNum }));
                            }).catch(() => {});
                        }}
                        title="Refresh invoice number, products & customers"
                        style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            padding: '0.45rem 0.6rem', borderRadius: '8px',
                            background: '#F1F5F9', color: '#475569',
                            border: '1px solid transparent', cursor: 'pointer'
                        }}
                    >
                        <RefreshCw size={15} />
                    </button>
                    <button 
                        type="button"
                        onClick={() => setIsSettingsModalOpen(true)}
                        style={{ 
                            display: 'flex', alignItems: 'center', gap: '6px', 
                            padding: '0.45rem 0.85rem', borderRadius: '8px', 
                            background: '#F1F5F9', 
                            color: '#64748B', 
                            border: '1px solid transparent',
                            fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer'
                        }}
                    >
                        <Settings size={15} /> Settings
                    </button>
                    {!activeConfig.noInvoicePreview && (
                        <button 
                            type="button"
                            onClick={() => {
                                if (showLivePreview) {
                                    handleCloseLivePreview();
                                } else {
                                    setShowLivePreview(true);
                                }
                            }} 
                            style={{ 
                                display: 'flex', alignItems: 'center', gap: '6px', 
                                padding: '0.45rem 0.85rem', borderRadius: '8px', 
                                background: showLivePreview ? '#FCE7F3' : '#F1F5F9', 
                                color: showLivePreview ? '#BE185D' : '#64748B', 
                                border: showLivePreview ? '1px solid #FBCFE8' : '1px solid transparent',
                                fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer'
                            }}
                        >
                            <Eye size={15} /> {showLivePreview ? 'Hide Preview' : 'Preview'}
                        </button>
                    )}
                </div>
            </div>
            <div className="billing-modal-body" style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0 }}>
                            {/* Left: Dynamic Interaction Pane */}
                            <div className="billing-modal-form-pane" style={{ 
                                flex: showLivePreview ? '1 1 55%' : '1 1 100%', 
                                overflowY: 'auto', 
                                padding: '1.5rem 2rem 2rem', 
                                display: 'flex', 
                                flexDirection: 'column',
                                transition: 'all 0.3s ease'
                            }}>
                                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {/* Held Carts Quick Resume Bar */}
                            {isHoldListOpen && heldCarts.length > 0 && (
                                <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '10px', padding: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#92400E', textTransform: 'uppercase' }}>Held Invoices:</span>
                                    {heldCarts.map(hc => (
                                        <div key={hc.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'white', border: '1px solid #FCD34D', borderRadius: '8px', padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setFormData(hc.formData);
                                                    const remaining = heldCarts.filter(x => x.id !== hc.id);
                                                    persistHeldCarts(remaining);
                                                    setIsHoldListOpen(false);
                                                }}
                                                style={{ border: 'none', background: 'transparent', fontWeight: '750', color: '#0F172A', cursor: 'pointer', padding: 0 }}
                                            >
                                                {hc.client_name} • {formatCurrency(hc.total_amount)} ({hc.heldAt})
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const remaining = heldCarts.filter(x => x.id !== hc.id);
                                                    persistHeldCarts(remaining);
                                                }}
                                                style={{ border: 'none', background: 'transparent', color: '#DC2626', cursor: 'pointer', padding: 0, display: 'flex' }}
                                            >
                                                <X size={13} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Row 1: Invoice Number | Type | Tax Mode | Date | Salesperson */}
                            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${3 + (activeConfig.invoiceBillNo !== false ? 1 : 0) + (invoiceUiPrefs.showSalesperson ? 1 : 0)}, minmax(0, 1fr))`, gap: '0.85rem' }}>
                                {activeConfig.invoiceBillNo !== false && (
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Invoice Number</label>
                                        <input
                                            type="text"
                                            value={formData.invoice_number || ''}
                                            onChange={(e) => setFormData(prev => ({ ...prev, invoice_number: e.target.value }))}
                                            placeholder="INV-000001"
                                            style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: 'white', color: '#0F172A', fontSize: '0.85rem', fontWeight: '700', boxSizing: 'border-box' }}
                                        />
                                    </div>
                                )}
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Type</label>
                                    <select value={formData.invoice_type} onChange={(e) => {
                                        const nextType = e.target.value;
                                        const targetPrefix = getPrefixForType(nextType);
                                        setFormData(prev => ({
                                            ...prev,
                                            invoice_type: nextType
                                        }));
                                        billingService.getNextNumber(nextType, null, targetPrefix).then(nextNum => {
                                            if (nextNum) {
                                                setFormData(prev => ({ ...prev, invoice_number: nextNum }));
                                            } else {
                                                setFormData(prev => ({ ...prev, invoice_number: `${targetPrefix}000001` }));
                                            }
                                        }).catch(() => {
                                            setFormData(prev => ({ ...prev, invoice_number: `${targetPrefix}000001` }));
                                        });
                                    }} style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: 'white', fontSize: '0.85rem', fontWeight: '600', boxSizing: 'border-box' }}>
                                        {(dropdownOptions.invoiceTypes || DEFAULT_DROPDOWNS.invoiceTypes).map((type, idx) => (
                                            <option key={idx}>{type}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Tax Mode</label>
                                    <select 
                                        value={formData.tax_type || 'Exclusive'} 
                                        onChange={(e) => {
                                            const nextTaxType = e.target.value;
                                            const totals = calculateTotals(formData.items, nextTaxType, formData);
                                            setFormData(prev => ({
                                                ...prev,
                                                tax_type: nextTaxType,
                                                ...totals
                                            }));
                                        }} 
                                        style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: 'white', fontSize: '0.85rem', fontWeight: '700', color: '#0F172A', boxSizing: 'border-box' }}
                                    >
                                        <option value="Exclusive">Tax Exclusive (GST extra)</option>
                                        <option value="Inclusive">Tax Inclusive (Price includes GST)</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>
                                        Date {invoiceUiPrefs.showTime ? `(${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})` : ''}
                                    </label>
                                    <input 
                                        type="date" 
                                        value={formData.invoice_date || formData.date || new Date().toISOString().split('T')[0]} 
                                        onChange={(e) => handleInvoiceDateChange(e.target.value)} 
                                        style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: 'white', fontSize: '0.85rem', fontWeight: '600', color: '#0F172A', boxSizing: 'border-box' }} 
                                    />
                                </div>
                                {invoiceUiPrefs.showSalesperson && (
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Salesperson</label>
                                        <input
                                            type="text"
                                            value={formData.salesperson_name || ''}
                                            onChange={(e) => setFormData(prev => ({ ...prev, salesperson_name: e.target.value }))}
                                            placeholder="Salesperson name"
                                            style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: 'white', fontSize: '0.85rem', boxSizing: 'border-box' }}
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Row 4: Client Name | Mail | Mobile Num | Alternate Mobile Num (optional) | GSTIN (optional) */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '0.85rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Client Name *</label>
                                    <input 
                                        required 
                                        type="text" 
                                        list="customer-suggestions"
                                        value={formData.client_name} 
                                        onChange={(e) => handleClientChange(e.target.value)} 
                                        placeholder="Select or type new client"
                                        style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', boxSizing: 'border-box' }} 
                                    />
                                    <datalist id="customer-suggestions">
                                        {(() => {
                                            const safeCust = Array.isArray(customers) ? customers : [];
                                            return safeCust.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map(c => (
                                                <option key={c.id} value={c.name}>{c.company || 'Personal'}</option>
                                            ));
                                        })()}
                                    </datalist>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Mail</label>
                                    {(() => {
                                        const mailErr = formData.client_email ? validateEmail(formData.client_email, false) : null;
                                        return (
                                            <>
                                                <input
                                                    required={activeConfig.billingType !== 'lite'}
                                                    type="email"
                                                    value={formData.client_email}
                                                    onChange={(e) => setFormData({...formData, client_email: e.target.value})}
                                                    placeholder="client@mail.com"
                                                    style={{
                                                        width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px',
                                                        border: mailErr ? '1.5px solid #EF4444' : '1px solid #CBD5E1',
                                                        background: mailErr ? '#FEF2F2' : 'white',
                                                        fontSize: '0.85rem', boxSizing: 'border-box'
                                                    }}
                                                />
                                                {mailErr && (
                                                    <div style={{ fontSize: '0.68rem', color: '#DC2626', fontWeight: '700', marginTop: '0.2rem' }}>{mailErr}</div>
                                                )}
                                            </>
                                        );
                                    })()}
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Mobile Num</label>
                                    <input type="tel" value={formData.client_phone || ''} onChange={(e) => setFormData({...formData, client_phone: e.target.value.replace(/\D/g, '').slice(0, 12)})} placeholder="9876543210" style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', boxSizing: 'border-box' }} />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Alt Mobile (Opt)</label>
                                    <input type="tel" value={formData.alternate_phone || ''} onChange={(e) => setFormData({...formData, alternate_phone: e.target.value.replace(/\D/g, '').slice(0, 12)})} placeholder="Optional" style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', boxSizing: 'border-box' }} />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>GSTIN (Optional)</label>
                                    <input type="text" maxLength={15} value={formData.client_gstin} onChange={(e) => setFormData({...formData, client_gstin: e.target.value.toUpperCase()})} style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', boxSizing: 'border-box' }} placeholder="Optional" />
                                </div>
                            </div>

                            {(invoiceUiPrefs.showPlaceOfSupply || activeConfig.placeSupply || invoiceUiPrefs.enableEwayBill || activeConfig.ewayBill || activeConfig.customerPo) && (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.85rem' }}>
                                    {(invoiceUiPrefs.showPlaceOfSupply || activeConfig.placeSupply) && (
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Place of Supply</label>
                                            <input type="text" value={formData.place_of_supply || ''} onChange={(e) => setFormData({...formData, place_of_supply: e.target.value})} style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', boxSizing: 'border-box' }} placeholder="e.g. Tamil Nadu" />
                                        </div>
                                    )}
                                    {(invoiceUiPrefs.enableEwayBill || activeConfig.ewayBill) && (
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>E-Way Bill No.</label>
                                            <input type="text" value={formData.eway_bill_number || ''} onChange={(e) => setFormData({...formData, eway_bill_number: e.target.value})} style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', boxSizing: 'border-box' }} placeholder="12-digit EWB No." />
                                        </div>
                                    )}
                                    {activeConfig.customerPo && (
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Customer P.O. No.</label>
                                            <input type="text" value={formData.customer_po_number || ''} onChange={(e) => setFormData({...formData, customer_po_number: e.target.value})} style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', boxSizing: 'border-box' }} placeholder="PO-12345" />
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Rows 7-8: Billing Address (Left) | Shipping Address (Optional, Right) */}
                            {activeConfig.billingType !== 'lite' && (
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Billing Address</label>
                                        <textarea
                                            value={formData.billing_address || ''}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setFormData(prev => ({
                                                    ...prev,
                                                    billing_address: val,
                                                    shipping_address: sameAsBillingAddr ? val : prev.shipping_address
                                                }));
                                            }}
                                            placeholder="Enter billing address..."
                                            style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', minHeight: '58px', fontSize: '0.84rem', boxSizing: 'border-box' }}
                                        />
                                    </div>
                                    <div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                                            <label style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', margin: 0 }}>Shipping Address (Optional)</label>
                                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.7rem', fontWeight: '700', color: '#1B6B3A', cursor: 'pointer' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={sameAsBillingAddr}
                                                    onChange={(e) => {
                                                        const checked = e.target.checked;
                                                        setSameAsBillingAddr(checked);
                                                        if (checked) {
                                                            setFormData(prev => ({ ...prev, shipping_address: prev.billing_address || '' }));
                                                        }
                                                    }}
                                                />
                                                Same as Billing
                                            </label>
                                        </div>
                                        <textarea
                                            value={formData.shipping_address || ''}
                                            disabled={sameAsBillingAddr}
                                            onChange={(e) => setFormData({ ...formData, shipping_address: e.target.value })}
                                            placeholder="Shipping address (optional)..."
                                            style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #CBD5E1', minHeight: '58px', fontSize: '0.84rem', background: sameAsBillingAddr ? '#F8FAFC' : 'white', boxSizing: 'border-box' }}
                                        />
                                    </div>
                                </div>
                            )}

                            <div style={{ marginTop: '0.5rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                        <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: '#0F172A', margin: 0 }}>Invoice Items</h3>
                                        <div style={{ position: 'relative' }}>
                                            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                                            <input 
                                                ref={barcodeInputRef}
                                                placeholder="Quick Scan / Barcode" 
                                                style={{ padding: '0.4rem 0.75rem 0.4rem 2rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.75rem', width: '160px' }}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        const raw = e.target.value;
                                                        if (!raw || !raw.trim()) return;
                                                        const { code, weight: scannedWeight } = parseBarcodeOrQr(raw);
                                                        
                                                        // Search catalog products first, then inventory
                                                        const prod = findProductByBarcodeOrQr(code, catalogProducts) || findProductByBarcodeOrQr(code, inventoryItems);
                                                        if (prod) {
                                                            const isWeighted = isProductWeighted(prod);
                                                            const resolvedPrice = parseFloat(prod.selling_price ?? prod.price ?? 0);
                                                            const prodName = prod.name || prod.product_name;

                                                            // Check if already in items list
                                                            const existingIdx = formData.items.findIndex(it => (it.product_id && it.product_id === prod.id) || (it.description && it.description.trim().toLowerCase() === prodName.trim().toLowerCase()));

                                                            if (existingIdx !== -1) {
                                                                const newItems = [...formData.items];
                                                                const currentQty = parseFloat(newItems[existingIdx].quantity) || 0;
                                                                const newQty = (scannedWeight !== null && scannedWeight !== undefined && scannedWeight > 0)
                                                                    ? scannedWeight
                                                                    : (isWeighted ? Math.round((currentQty + 0.25) * 1000) / 1000 : currentQty + 1);
                                                                newItems[existingIdx] = {
                                                                    ...newItems[existingIdx],
                                                                    quantity: newQty,
                                                                    total: Math.round(newQty * (newItems[existingIdx].price || 0) * 100) / 100
                                                                };
                                                                const totals = calculateTotals(newItems, formData.tax_type, formData);
                                                                setFormData({ ...formData, items: newItems, ...totals });
                                                            } else {
                                                                const initQty = (scannedWeight !== null && scannedWeight !== undefined && scannedWeight > 0)
                                                                    ? scannedWeight
                                                                    : (isWeighted ? 1.000 : 1);
                                                                const newItem = {
                                                                    description: prodName,
                                                                    product_id: prod.id || null,
                                                                    inventory_id: prod.source === 'inventory' ? prod.id : null,
                                                                    quantity: initQty,
                                                                    price: resolvedPrice,
                                                                    tax_rate: parseInt(prod.gst_percentage || prod.tax_percentage || 18),
                                                                    unit: prod.primary_unit || prod.unit || (isWeighted ? 'KG' : 'Pcs'),
                                                                    hsn_code: prod.hsn_code || prod.sku || '',
                                                                    discount_percent: 0,
                                                                    discount_amount: 0,
                                                                    is_weighted: isWeighted,
                                                                    total: Math.round(initQty * resolvedPrice * 100) / 100
                                                                };
                                                                const newItems = [...formData.items, newItem].filter(it => it.description !== '');
                                                                const totals = calculateTotals(newItems, formData.tax_type, formData);
                                                                setFormData({ ...formData, items: newItems, ...totals });
                                                            }

                                                            playPosBeep(isWeighted ? 'weight' : 'success');
                                                            e.target.value = '';
                                                        } else {
                                                            playPosBeep('error');
                                                        }
                                                    }
                                                }}
                                            />
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        {invoiceUiPrefs?.enableAddProductInline !== false && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setInlineProductTargetIdx(null);
                                                    setInlineProductForm({ name: '', sku: '', hsn_code: '', selling_price: '', purchase_price: '', gst_percentage: 18, primary_unit: 'Pcs', quantity: 10, size: '', colour: '' });
                                                    setIsInlineProductModalOpen(true);
                                                }}
                                                style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: '#0F766E', background: '#CCFBF1', border: 'none', padding: '0.4rem 0.75rem', borderRadius: '8px', fontWeight: '700', cursor: 'pointer', fontSize: '0.78rem' }}
                                            >
                                                <Plus size={14} /> Add Product to Inventory
                                            </button>
                                        )}
                                        <button type="button" onClick={addItem} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: '#BE185D', background: '#FCE7F3', border: 'none', padding: '0.4rem 0.85rem', borderRadius: '8px', fontWeight: '700', cursor: 'pointer', fontSize: '0.8rem' }}>
                                            <Plus size={14} /> Add Item
                                        </button>
                                    </div>
                                </div>

                                {(() => {
                                    const h = invoiceUiPrefs?.itemHeadings || {};
                                    const showHsn = activeConfig.enableGst !== false;
                                    const showFree = invoiceUiPrefs?.enableOfferFreeQty === true || activeConfig.freeQty === true;
                                    const showDisc = invoiceUiPrefs?.enableProductDiscount !== false && activeConfig.txnDiscount !== false;
                                    const showGst = invoiceUiPrefs?.enableProductGst !== false && activeConfig.txnTax !== false;
                                    let gridCols = '36px 1.6fr';
                                    if (showHsn) gridCols += ' 74px';
                                    gridCols += ' 88px';
                                    gridCols += ' 64px';
                                    if (showFree) gridCols += ' 58px';
                                    gridCols += ' 68px';
                                    if (showDisc) gridCols += ' 112px';
                                    if (showGst) gridCols += ' 68px';
                                    gridCols += ' 88px';
                                    gridCols += ' 28px';

                                    return (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '420px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                                            <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '0.45rem', alignItems: 'center', padding: '0.45rem 0.75rem', background: '#E2E8F0', borderRadius: '8px', fontSize: '0.62rem', fontWeight: '800', color: '#334155', textTransform: 'uppercase' }}>
                                                <span>{h.sNo || 'S.No'}</span>
                                                <span>{h.description || 'Description'}</span>
                                                {showHsn && <span>{h.hsn || 'HSN'}</span>}
                                                <span>{h.price && h.price !== 'Single Piece Price' ? h.price : 'Price'}</span>
                                                <span>{h.qty || 'Qty'}</span>
                                                {showFree && <span>{h.free || 'Free'}</span>}
                                                <span>{h.unit || 'Unit'}</span>
                                                {showDisc && <span>{h.discount || 'Dis (% & Flat)'}</span>}
                                                {showGst && <span>{h.gst || 'GST %'}</span>}
                                                <span style={{ textAlign: 'right' }}>{h.total || 'Total Price'}</span>
                                                <span></span>
                                            </div>

                                            {formData.items.map((item, idx) => {
                                                const isWeighted = isProductWeighted(item);
                                                const matchedProd = catalogProducts.find(p => (item.product_id && String(p.id) === String(item.product_id)) || (item.description && (p.name === item.description || p.product_name === item.description)));
                                                const matchedInv = !matchedProd ? inventoryItems.find(i => (item.inventory_id && String(i.id) === String(item.inventory_id)) || (item.description && i.name === item.description)) : null;
                                                const availStock = matchedProd
                                                    ? (parseFloat(matchedProd.quantity != null ? matchedProd.quantity : (matchedProd.stock != null ? matchedProd.stock : 0)) || 0)
                                                    : (matchedInv ? (parseFloat(matchedInv.quantity != null ? matchedInv.quantity : (matchedInv.stock != null ? matchedInv.stock : 0)) || 0) : null);
                                                const totalReqQty = (parseFloat(item.quantity) || 0) + (parseFloat(item.free_quantity) || 0);
                                                const isOverStock = availStock !== null && totalReqQty > availStock;
                                                const isUnknownItem = !matchedProd && !matchedInv && (item.description || '').trim().length > 0;
                                                const hasExtraRow = isOverStock || isUnknownItem || invoiceUiPrefs?.enableSizeColour || invoiceUiPrefs?.enableExpiryMfg || invoiceUiPrefs?.enableReturnValidity || (Array.isArray(invoiceUiPrefs?.customAttributeKeys) && invoiceUiPrefs.customAttributeKeys.length > 0);

                                                return (
                                                    <div key={idx} style={{ padding: '0.55rem 0.75rem', background: isOverStock ? '#FEF2F2' : '#F8FAFC', border: isOverStock ? '1px solid #FECACA' : '1px solid #E2E8F0', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                                        <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '0.45rem', alignItems: 'center' }}>
                                                            <div style={{ fontSize: '0.78rem', fontWeight: '800', color: '#475569', textAlign: 'center' }}>{idx + 1}</div>
                                                            <div>
                                                                <input
                                                                    required
                                                                    type="text"
                                                                    list="inventory-suggestions"
                                                                    placeholder="Item name or scan..."
                                                                    value={item.description}
                                                                    onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                                                                    style={{ width: '100%', padding: '0.4rem 0.55rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.8rem', background: 'white' }}
                                                                />
                                                                {idx === 0 && (
                                                                    <datalist id="inventory-suggestions">
                                                                        {(() => {
                                                                            const safeProds = Array.isArray(catalogProducts) ? catalogProducts : [];
                                                                            return safeProds
                                                                                .filter(p => applyTableFilters(p, typeof colFilters !== "undefined" ? colFilters : {}))
                                                                                .filter(prod => {
                                                                                    if (billingStockLocation !== 'all') {
                                                                                        const pLoc = String(prod.warehouse_id || prod.warehouse || '').trim().toLowerCase();
                                                                                        const isMain = !pLoc || ['main store', 'main showroom', 'main godown', 'main-store', 'general'].includes(pLoc);
                                                                                        if (billingStockLocation === 'Main Store' && !isMain) return false;
                                                                                        if (billingStockLocation !== 'Main Store' && isMain) return false;
                                                                                    }
                                                                                    const stockQty = parseFloat(prod.quantity != null ? prod.quantity : (prod.stock != null ? prod.stock : 0)) || 0;
                                                                                    return stockQty > 0 || (item.description && (item.description === prod.name || item.description === prod.product_name));
                                                                                })
                                                                                .map(prod => {
                                                                                    const pLoc = String(prod.warehouse_id || prod.warehouse || '').trim();
                                                                                    const locTag = (!pLoc || ['main store', 'main showroom', 'main godown', 'main-store', 'general'].includes(pLoc.toLowerCase())) ? 'Main Showroom' : pLoc;
                                                                                    const prodPrice = parseFloat(prod.selling_price ?? prod.price ?? 0) || 0;
                                                                                    const prodGst = resolveProductTaxRate(prod);
                                                                                    return (
                                                                                        <option key={`prod-${prod.id}`} value={prod.name || prod.product_name}>
                                                                                            📦 [{locTag}] {prod.sku || 'N/A'} - ₹{prodPrice} - GST {prodGst}% - Stock: {prod.quantity || 0}
                                                                                        </option>
                                                                                    );
                                                                                });
                                                                        })()}
                                                                        {(() => {
                                                                            const safeInv = Array.isArray(inventoryItems) ? inventoryItems : [];
                                                                            return safeInv
                                                                                .filter(i => applyTableFilters(i, typeof colFilters !== "undefined" ? colFilters : {}))
                                                                                .filter(inv => {
                                                                                    const stockQty = parseFloat(inv.quantity != null ? inv.quantity : (inv.stock != null ? inv.stock : 0)) || 0;
                                                                                    return stockQty > 0 || (item.description && item.description === inv.name);
                                                                                })
                                                                                .map(inv => {
                                                                                    const invPrice = parseFloat(inv.price ?? inv.selling_price ?? 0) || 0;
                                                                                    const invGst = resolveProductTaxRate(inv);
                                                                                    return (
                                                                                        <option key={`inv-${inv.id}`} value={inv.name}>📋 {inv.sku || 'N/A'} - ₹{invPrice} - GST {invGst}% - Stock: {inv.quantity || 0}</option>
                                                                                    );
                                                                                });
                                                                        })()}
                                                                    </datalist>
                                                                )}
                                                            </div>
                                                            {showHsn && (
                                                                <input type="text" placeholder="HSN" value={item.hsn_code || ''} onChange={(e) => handleItemChange(idx, 'hsn_code', e.target.value)} style={{ width: '100%', padding: '0.4rem 0.5rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.78rem', background: 'white' }} />
                                                            )}
                                                            <input
                                                                required
                                                                type="number"
                                                                min="0"
                                                                step="any"
                                                                value={item.price}
                                                                disabled={!isMainBranch}
                                                                readOnly={!isMainBranch}
                                                                title={!isMainBranch ? "Price can only be set by Main Branch" : "Price"}
                                                                onWheel={(e) => e.target.blur()}
                                                                onKeyDown={(e) => { if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault(); }}
                                                                onChange={(e) => {
                                                                    if (!isMainBranch) return;
                                                                    const raw = e.target.value.slice(0, 14);
                                                                    const parsed = parseFloat(raw);
                                                                    handleItemChange(idx, 'price', isNaN(parsed) ? '' : Math.max(0, parsed));
                                                                }}
                                                                style={{ width: '100%', padding: '0.4rem 0.5rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.78rem', background: !isMainBranch ? '#F1F5F9' : '#FFFFFF' }}
                                                            />
                                                            <input
                                                                required
                                                                type="number"
                                                                min="0"
                                                                step={isWeighted ? "0.001" : "any"}
                                                                placeholder={isWeighted ? "1.000" : "1"}
                                                                value={item.quantity}
                                                                onWheel={(e) => e.target.blur()}
                                                                onChange={(e) => { const raw = e.target.value.slice(0, 14); handleItemChange(idx, 'quantity', Math.max(0, parseFloat(raw) || 0)); }}
                                                                onKeyDown={(e) => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }}
                                                                style={{ width: '100%', padding: '0.4rem 0.5rem', borderRadius: '6px', border: isWeighted ? '1.5px solid #10B981' : '1px solid #CBD5E1', background: isWeighted ? '#F0FDF4' : '#FFFFFF', fontSize: '0.78rem', fontWeight: isWeighted ? '700' : 'normal' }}
                                                            />
                                                            {showFree && (
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    placeholder="0"
                                                                    value={item.free_quantity || ''}
                                                                    onWheel={(e) => e.target.blur()}
                                                                    onChange={(e) => { const raw = e.target.value.slice(0, 14); handleItemChange(idx, 'free_quantity', Math.max(0, parseFloat(raw) || 0)); }}
                                                                    onKeyDown={(e) => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }}
                                                                    style={{ width: '100%', padding: '0.4rem 0.45rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.78rem', background: 'white' }}
                                                                />
                                                            )}
                                                            <select value={item.unit} onChange={(e) => handleItemChange(idx, 'unit', e.target.value)} style={{ width: '100%', padding: '0.4rem 0.35rem', borderRadius: '6px', border: '1px solid #CBD5E1', background: 'white', fontSize: '0.78rem' }}>
                                                                {(dropdownOptions.units || DEFAULT_DROPDOWNS.units).map((unit, uIdx) => (
                                                                    <option key={uIdx}>{unit}</option>
                                                                ))}
                                                            </select>
                                                            {showDisc && (
                                                                <div style={{ display: 'flex', gap: '0.25rem' }}>
                                                                    <input
                                                                        type="number"
                                                                        min="0"
                                                                        max="100"
                                                                        placeholder="%"
                                                                        title="Discount %"
                                                                        value={item.discount_percent || ''}
                                                                        onWheel={(e) => e.target.blur()}
                                                                        onChange={(e) => handleItemChange(idx, 'discount_percent', Math.max(0, parseFloat(e.target.value) || 0))}
                                                                        style={{ width: '50%', padding: '0.4rem 0.35rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.75rem', background: 'white' }}
                                                                    />
                                                                    <input
                                                                        type="number"
                                                                        min="0"
                                                                        placeholder="₹"
                                                                        title="Flat Discount"
                                                                        value={item.discount_amount || ''}
                                                                        onWheel={(e) => e.target.blur()}
                                                                        onChange={(e) => handleItemChange(idx, 'discount_amount', Math.max(0, parseFloat(e.target.value) || 0))}
                                                                        style={{ width: '50%', padding: '0.4rem 0.35rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.75rem', background: 'white' }}
                                                                    />
                                                                </div>
                                                            )}
                                                            {showGst && (
                                                                <select value={item.tax_rate} onChange={(e) => handleItemChange(idx, 'tax_rate', parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '0.4rem 0.35rem', borderRadius: '6px', border: '1px solid #CBD5E1', background: 'white', fontSize: '0.78rem' }}>
                                                                    {(dropdownOptions.gstRates || DEFAULT_DROPDOWNS.gstRates).map((gRate, gIdx) => {
                                                                        const rateVal = parseFloat(gRate.replace(/[^0-9.]/g, '')) || 0;
                                                                        return <option key={gIdx} value={rateVal}>{gRate}</option>;
                                                                    })}
                                                                </select>
                                                            )}
                                                            <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#0F172A', textAlign: 'right' }}>
                                                                {formatCurrency(item.total || 0)}
                                                            </div>
                                                            <button type="button" onClick={() => removeItem(idx)} style={{ color: '#EF4444', border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', justifyContent: 'center' }}><Trash2 size={15} /></button>
                                                        </div>

                                                        {hasExtraRow && (
                                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', paddingLeft: '44px', fontSize: '0.72rem' }}>
                                                                {isOverStock && (
                                                                    <span style={{ color: '#DC2626', fontWeight: '700', background: '#FEE2E2', padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
                                                                        ⚠ Stock Exceeded: Available {availStock} {item.unit || 'Pcs'}, requested {totalReqQty}
                                                                    </span>
                                                                )}
                                                                {isUnknownItem && invoiceUiPrefs?.enableAddProductInline !== false && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setInlineProductTargetIdx(idx);
                                                                            setInlineProductForm({
                                                                                name: item.description,
                                                                                sku: '',
                                                                                hsn_code: item.hsn_code || '',
                                                                                selling_price: item.price || '',
                                                                                purchase_price: '',
                                                                                gst_percentage: item.tax_rate || 18,
                                                                                primary_unit: item.unit || 'Pcs',
                                                                                quantity: item.quantity || 10,
                                                                                size: item.size || '',
                                                                                colour: item.colour || ''
                                                                            });
                                                                            setIsInlineProductModalOpen(true);
                                                                        }}
                                                                        style={{ background: '#ECFEFF', color: '#0E7490', border: '1px solid #A5F3FC', borderRadius: '4px', padding: '0.15rem 0.5rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.7rem' }}
                                                                    >
                                                                        + Add "{item.description}" to Inventory
                                                                    </button>
                                                                )}
                                                                {invoiceUiPrefs?.enableSizeColour && (
                                                                    <>
                                                                        <input type="text" placeholder="Size" value={item.size || ''} onChange={(e) => handleItemChange(idx, 'size', e.target.value)} style={{ width: '75px', padding: '0.2rem 0.4rem', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.72rem', background: 'white' }} />
                                                                        <input type="text" placeholder="Colour" value={item.colour || ''} onChange={(e) => handleItemChange(idx, 'colour', e.target.value)} style={{ width: '85px', padding: '0.2rem 0.4rem', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.72rem', background: 'white' }} />
                                                                    </>
                                                                )}
                                                                {invoiceUiPrefs?.enableExpiryMfg && (
                                                                    <>
                                                                        <label style={{ display: 'flex', alignItems: 'center', gap: '3px', color: '#64748B', fontWeight: '700' }}>
                                                                            MFG:
                                                                            <input type="date" value={item.mfg_date || ''} onChange={(e) => handleItemChange(idx, 'mfg_date', e.target.value)} style={{ padding: '0.15rem 0.35rem', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.72rem', background: 'white' }} />
                                                                        </label>
                                                                        <label style={{ display: 'flex', alignItems: 'center', gap: '3px', color: '#64748B', fontWeight: '700' }}>
                                                                            EXP:
                                                                            <input type="date" value={item.expiry_date || ''} onChange={(e) => handleItemChange(idx, 'expiry_date', e.target.value)} style={{ padding: '0.15rem 0.35rem', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.72rem', background: 'white' }} />
                                                                        </label>
                                                                    </>
                                                                )}
                                                                {invoiceUiPrefs?.enableReturnValidity && (
                                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '3px', color: '#64748B', fontWeight: '700' }}>
                                                                        Return Valid Till:
                                                                        <input type="date" value={item.return_valid_till || ''} onChange={(e) => handleItemChange(idx, 'return_valid_till', e.target.value)} style={{ padding: '0.15rem 0.35rem', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.72rem', background: 'white' }} />
                                                                    </label>
                                                                )}
                                                                {(invoiceUiPrefs?.customAttributeKeys || []).map(attrKey => (
                                                                    <input
                                                                        key={attrKey}
                                                                        type="text"
                                                                        placeholder={attrKey}
                                                                        value={(item.custom_attributes && item.custom_attributes[attrKey]) || ''}
                                                                        onChange={(e) => {
                                                                            const nextAttrs = { ...(item.custom_attributes || {}), [attrKey]: e.target.value };
                                                                            handleItemChange(idx, 'custom_attributes', nextAttrs);
                                                                        }}
                                                                        style={{ width: '95px', padding: '0.2rem 0.4rem', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.72rem', background: 'white' }}
                                                                    />
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    );
                                })()}
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginTop: '1rem', padding: '1rem', background: '#EFF6FF', borderRadius: '12px' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#1E3A8A', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Payment Mode</label>
                                        <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
                                            {Array.from(new Set([...(dropdownOptions.paymentModes || DEFAULT_DROPDOWNS.paymentModes), 'Split'])).map(mode => (
                                                <button 
                                                    key={mode}
                                                    type="button"
                                                    onClick={() => {
                                                        const isUnpaid = formData.status === 'Unpaid' || formData.status === 'Draft' || formData.status === 'Overdue';
                                                        const total = parseFloat(formData.total_amount) || 0;
                                                        let paid = 0;
                                                        let newStatus = formData.status;
                                                        if (mode === 'Credit') {
                                                            paid = 0;
                                                            newStatus = 'Unpaid';
                                                        } else if (mode === 'Split') {
                                                            const sp = formData.split_payments || { cash: 0, upi: 0, bank: 0, card: 0 };
                                                            paid = Math.min(total, (parseFloat(sp.cash) || 0) + (parseFloat(sp.upi) || 0) + (parseFloat(sp.bank) || 0) + (parseFloat(sp.card) || 0));
                                                            newStatus = paid === 0 ? 'Unpaid' : (paid < total ? 'Partially Paid' : 'Paid');
                                                        } else if (isUnpaid) {
                                                            paid = 0;
                                                        } else if (formData.status === 'Paid') {
                                                            paid = total;
                                                        } else {
                                                            const curPaid = parseFloat(formData.paid_amount) || 0;
                                                            paid = mode === 'Cash' ? curPaid : Math.min(curPaid, total);
                                                        }
                                                        setFormData({
                                                            ...formData, 
                                                            payment_mode: mode,
                                                            status: newStatus,
                                                            paid_amount: paid,
                                                            due_amount: Math.max(0, total - paid)
                                                        });
                                                    }}
                                                    style={{ 
                                                        flex: 1, padding: '0.5rem', borderRadius: '6px', 
                                                        border: 'none',
                                                        background: formData.payment_mode === mode ? 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)' : 'white',
                                                        color: formData.payment_mode === mode ? 'white' : '#64748B',
                                                        fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer',
                                                        boxShadow: formData.payment_mode === mode ? '0 4px 6px -1px rgba(0,0,0,0.05)' : 'none'
                                                    }}
                                                >
                                                    {mode}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {formData.payment_mode === 'Split' && (
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.45rem', padding: '0.6rem', background: 'white', borderRadius: '8px', border: '1px solid #DBEAFE' }}>
                                            {['cash', 'upi', 'bank', 'card'].map(key => {
                                                const sp = formData.split_payments || { cash: 0, upi: 0, bank: 0, card: 0 };
                                                return (
                                                    <div key={key}>
                                                        <label style={{ display: 'block', fontSize: '0.62rem', fontWeight: '800', color: '#475569', textTransform: 'uppercase', marginBottom: '0.2rem' }}>{key}</label>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            value={sp[key] || ''}
                                                            placeholder="0"
                                                            onWheel={(e) => e.target.blur()}
                                                            onChange={(e) => {
                                                                const val = Math.max(0, parseFloat(e.target.value) || 0);
                                                                const nextSp = { ...sp, [key]: val };
                                                                const total = parseFloat(formData.total_amount) || 0;
                                                                const sumPaid = Math.min(total, (parseFloat(nextSp.cash) || 0) + (parseFloat(nextSp.upi) || 0) + (parseFloat(nextSp.bank) || 0) + (parseFloat(nextSp.card) || 0));
                                                                const newStatus = sumPaid === 0 ? 'Unpaid' : (sumPaid < total ? 'Partially Paid' : 'Paid');
                                                                setFormData({
                                                                    ...formData,
                                                                    split_payments: nextSp,
                                                                    status: newStatus,
                                                                    paid_amount: sumPaid,
                                                                    due_amount: Math.max(0, total - sumPaid)
                                                                });
                                                            }}
                                                            style={{ width: '100%', padding: '0.35rem 0.45rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.78rem' }}
                                                        />
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {formData.payment_mode === 'Bank' && (
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#1E3A8A', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Select Bank Account</label>
                                            <select 
                                                required
                                                value={formData.bank_account_id}
                                                onChange={(e) => setFormData({...formData, bank_account_id: e.target.value})}
                                                style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #DBEAFE', background: 'white', fontSize: '0.8rem' }}
                                            >
                                                <option value="">-- Select Bank Account --</option>
                                                {(() => {
                                                     const safeBanks = Array.isArray(bankAccounts) ? bankAccounts : [];
                                                     return safeBanks.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map(acc => (
                                                     <option key={acc.id} value={acc.id}>{acc.bank_name} - {formatCurrency(acc.current_balance)}</option>
                                                 ));
                                                 })()}
                                            </select>
                                        </div>
                                    )}

                                    {formData.payment_mode === 'UPI' && (
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#1E3A8A', marginBottom: '0.4rem', textTransform: 'uppercase' }}>UPI ID</label>
                                            <input 
                                                type="text"
                                                value={formData.upi_id || ''}
                                                onChange={(e) => setFormData({...formData, upi_id: e.target.value})}
                                                placeholder="Enter your UPI ID"
                                                style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #DBEAFE', background: 'white', fontSize: '0.8rem' }}
                                            />
                                        </div>
                                    )}

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#1E3A8A', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Paid Amount ({currency.symbol})</label>
                                            <input 
                                                type="number" 
                                                readOnly={formData.payment_mode === 'Split' || formData.payment_mode === 'Credit'}
                                                value={formData.paid_amount || 0} 
                                                onWheel={(e) => e.target.blur()}
                                                onChange={(e) => {
                                                    if (formData.payment_mode === 'Split' || formData.payment_mode === 'Credit') return;
                                                    const raw = e.target.value.slice(0, 14);
                                                    const parsedPaid = Math.max(0, parseFloat(raw) || 0);
                                                    const total = parseFloat(formData.total_amount) || 0;
                                                    // Overpayment allowed ONLY in Cash mode
                                                    const paid = formData.payment_mode === 'Cash' ? parsedPaid : Math.min(parsedPaid, total);
                                                    let newStatus = formData.status;
                                                    if (paid === 0) {
                                                        newStatus = 'Unpaid';
                                                    } else if (paid < total) {
                                                        newStatus = 'Partially Paid';
                                                    } else {
                                                        newStatus = 'Paid';
                                                    }
                                                    setFormData({
                                                        ...formData,
                                                        status: newStatus,
                                                        paid_amount: paid,
                                                        due_amount: Math.max(0, total - paid)
                                                    });
                                                }}
                                                style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #DBEAFE', background: (formData.payment_mode === 'Split' || formData.payment_mode === 'Credit') ? '#F8FAFC' : 'white', fontSize: '0.8rem' }} 
                                            />
                                            {formData.payment_mode === 'Cash' && (parseFloat(formData.paid_amount) || 0) > (parseFloat(formData.total_amount) || 0) && (
                                                <div style={{ fontSize: '0.68rem', color: '#047857', fontWeight: '700', marginTop: '0.2rem' }}>
                                                    Change / Return: {formatCurrency((parseFloat(formData.paid_amount) || 0) - (parseFloat(formData.total_amount) || 0))}
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#1E3A8A', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Due Amount ({currency.symbol})</label>
                                            <input 
                                                readOnly
                                                type="number" 
                                                value={Math.max(0, (parseFloat(formData.total_amount) || 0) - (parseFloat(formData.paid_amount) || 0))} 
                                                style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #DBEAFE', background: '#F8FAFC', color: '#64748B', fontSize: '0.8rem' }} 
                                            />
                                        </div>
                                    </div>

                                    {loyaltyEnabled && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', padding: '0.75rem', background: '#F0FDF4', borderRadius: '10px', border: '1px solid #DCFCE7' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem', fontWeight: '800', color: '#15803D', textTransform: 'uppercase' }}>
                                                    <Tag size={12} /> Loyalty Points
                                                </label>
                                            </div>
                                            <div style={{ fontSize: '0.75rem', color: '#15803D', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.2rem', margin: '0.1rem 0' }}>
                                                ⭐ Available Points: {activeSelectedCustomer ? (activeSelectedCustomer.loyalty_points || 0) : 0} 
                                                <span style={{color: '#86EFAC'}}>({activeConfig.loyaltyMaxClaimPercent !== undefined ? activeConfig.loyaltyMaxClaimPercent : 50}% Claimable)</span>
                                            </div>
                                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                                <input 
                                                    type="number" 
                                                    disabled={!activeSelectedCustomer || (activeSelectedCustomer.loyalty_points || 0) === 0}
                                                    placeholder="Redeem Points"
                                                    value={formData.redeemed_points || ''}
                                                    onWheel={(e) => e.target.blur()}
                                                    onChange={(e) => {
                                                        const rawVal = e.target.value;
                                                        let val = parseInt(rawVal, 10);
                                                        if (isNaN(val) || rawVal === '') {
                                                            val = 0;
                                                        }
                                                        const maxClaimPct = activeConfig.loyaltyMaxClaimPercent !== undefined ? activeConfig.loyaltyMaxClaimPercent : 50;
                                                        const maxAvail = activeSelectedCustomer ? Math.floor((activeSelectedCustomer.loyalty_points || 0) * (maxClaimPct / 100)) : 0;
                                                        if (val > maxAvail) val = maxAvail;
                                                        if (val < 0) val = 0;
                                                        
                                                        const tmp = { ...formData, redeemed_points: val };
                                                        const newTotals = calculateTotals(formData.items, formData.tax_type, tmp);
                                                        setFormData({ ...tmp, ...newTotals });
                                                    }}
                                                    style={{ flex: 1, padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #BBF7D0', background: 'white', fontSize: '0.8rem', outline: 'none' }} 
                                                />
                                                <button 
                                                    type="button" 
                                                    onClick={() => {
                                                        if (!activeSelectedCustomer) return;
                                                        const maxClaimPct = activeConfig.loyaltyMaxClaimPercent !== undefined ? activeConfig.loyaltyMaxClaimPercent : 50;
                                                        const maxAvail = Math.floor((activeSelectedCustomer.loyalty_points || 0) * (maxClaimPct / 100));
                                                        const tmp = { ...formData, redeemed_points: maxAvail };
                                                        const newTotals = calculateTotals(formData.items, formData.tax_type, tmp);
                                                        setFormData({ ...tmp, ...newTotals });
                                                    }}
                                                    disabled={!activeSelectedCustomer || (activeSelectedCustomer.loyalty_points || 0) === 0}
                                                    style={{ padding: '0.5rem 0.75rem', borderRadius: '6px', background: '#16A34A', color: 'white', border: 'none', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer', opacity: (!activeSelectedCustomer || (activeSelectedCustomer.loyalty_points || 0) === 0) ? 0.5 : 1 }}
                                                >Use Max</button>
                                            </div>
                                            {(formData.redeemed_points > 0) && (
                                                <div style={{fontSize: '0.7rem', color: '#166534', fontWeight: 600, marginTop: '0.2rem'}}>
                                                    Discount Value: {formatCurrency(formData.redeemed_points * (activeConfig.pointValueCurrency !== undefined ? Number(activeConfig.pointValueCurrency) : (1 / (activeConfig.loyaltyPointsPer1Rs || 100))))}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {activeConfig.dueDates !== false && (
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '0.5rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#1E3A8A', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Terms</label>
                                                {(() => {
                                                    const termsList = dropdownOptions.terms || DEFAULT_DROPDOWNS.terms;
                                                    let currentDueDays = 0;
                                                    if (formData.due_date) {
                                                        const today = new Date();
                                                        today.setHours(0, 0, 0, 0);
                                                        const parts = String(formData.due_date).split('-');
                                                        if (parts.length === 3) {
                                                            const due = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
                                                            due.setHours(0, 0, 0, 0);
                                                            const diffTime = due.getTime() - today.getTime();
                                                            currentDueDays = Math.max(0, Math.round(diffTime / (1000 * 60 * 60 * 24)));
                                                        }
                                                    }
                                                    const hasMatchingTerm = (termsList || []).some(t => getDaysFromTerms(t) === currentDueDays);

                                                    return (
                                                        <select 
                                                            value={currentDueDays}
                                                            onChange={(e) => {
                                                                const days = parseInt(e.target.value, 10);
                                                                if (!isNaN(days)) {
                                                                    const d = new Date();
                                                                    d.setDate(d.getDate() + days);
                                                                    const yyyy = d.getFullYear();
                                                                    const mm = String(d.getMonth() + 1).padStart(2, '0');
                                                                    const dd = String(d.getDate()).padStart(2, '0');
                                                                    setFormData({ ...formData, due_date: `${yyyy}-${mm}-${dd}` });
                                                                }
                                                            }} 
                                                            style={{ width: '100%', padding: '0.5rem 0.5rem', borderRadius: '6px', border: '1px solid #DBEAFE', fontSize: '0.8rem', height: '35px', background: 'white', outline: 'none', fontWeight: '600' }}
                                                        >
                                                            {!hasMatchingTerm && (
                                                                <option value={currentDueDays}>Custom ({currentDueDays} Days)</option>
                                                            )}
                                                            {(termsList || []).map((t, idx) => (
                                                                <option key={idx} value={getDaysFromTerms(t)}>{t}</option>
                                                            ))}
                                                        </select>
                                                    );
                                                })()}
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#1E3A8A', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Due Date</label>
                                                <input required type="date" value={formData.due_date || new Date().toISOString().split('T')[0]} onChange={(e) => setFormData({...formData, due_date: e.target.value})} style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #DBEAFE', fontSize: '0.8rem', height: '35px' }} />
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', justifyContent: 'center' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontWeight: '600', fontSize: '0.8rem', gap: '0.5rem' }}>
                                        <span>Sub Total:</span>
                                        <span style={{ maxWidth: '65%', overflowWrap: 'break-word', wordBreak: 'break-all', textAlign: 'right' }}>{formatCurrency(formData.amount)}</span>
                                    </div>
                                    {activeConfig.countItems === true && (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontWeight: '600', fontSize: '0.8rem' }}>
                                            <span>Items Count:</span>
                                            <span>{formData.items.length} items ({formData.items.reduce((sum, i) => sum + (parseInt(i.quantity) || 0), 0)} Qty)</span>
                                        </div>
                                    )}
                                    {invoiceUiPrefs?.enableAdditionalCharges !== false && (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748B', fontWeight: '600', fontSize: '0.78rem', gap: '0.4rem' }}>
                                            <span>Additional Charges:</span>
                                            <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                                                {['delivery', 'packaging', 'other'].map(cKey => {
                                                    const ch = typeof formData.additional_charges === 'object' && formData.additional_charges ? formData.additional_charges : {};
                                                    return (
                                                        <input
                                                            key={cKey}
                                                            type="number"
                                                            min="0"
                                                            placeholder={cKey.charAt(0).toUpperCase() + cKey.slice(1, 4)}
                                                            title={`${cKey} charge`}
                                                            value={ch[cKey] || ''}
                                                            onWheel={(e) => e.target.blur()}
                                                            onChange={(e) => {
                                                                const nextCharges = { ...ch, [cKey]: Math.max(0, parseFloat(e.target.value) || 0) };
                                                                const tmp = { ...formData, additional_charges: nextCharges };
                                                                const t = calculateTotals(formData.items, formData.tax_type, tmp);
                                                                setFormData({ ...tmp, ...t });
                                                            }}
                                                            style={{ width: '58px', padding: '0.2rem 0.35rem', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.72rem', textAlign: 'right', background: 'white' }}
                                                        />
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                    {invoiceUiPrefs?.enableOverallDiscount !== false && (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748B', fontWeight: '600', fontSize: '0.78rem', gap: '0.4rem' }}>
                                            <span>Overall Discount:</span>
                                            <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                                                <select
                                                    value={formData.overall_discount_type || 'flat'}
                                                    onChange={(e) => {
                                                        const tmp = { ...formData, overall_discount_type: e.target.value };
                                                        const t = calculateTotals(formData.items, formData.tax_type, tmp);
                                                        setFormData({ ...tmp, ...t });
                                                    }}
                                                    style={{ padding: '0.2rem 0.3rem', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.72rem', background: 'white' }}
                                                >
                                                    <option value="flat">₹</option>
                                                    <option value="percent">%</option>
                                                </select>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    placeholder="0"
                                                    value={formData.overall_discount_value || ''}
                                                    onWheel={(e) => e.target.blur()}
                                                    onChange={(e) => {
                                                        const tmp = { ...formData, overall_discount_value: Math.max(0, parseFloat(e.target.value) || 0) };
                                                        const t = calculateTotals(formData.items, formData.tax_type, tmp);
                                                        setFormData({ ...tmp, ...t });
                                                    }}
                                                    style={{ width: '74px', padding: '0.2rem 0.35rem', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '0.72rem', textAlign: 'right', background: 'white' }}
                                                />
                                            </div>
                                        </div>
                                    )}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontWeight: '600', fontSize: '0.8rem', gap: '0.5rem' }}>
                                        <span>Total Discount:</span>
                                        <span style={{ color: '#EF4444', maxWidth: '65%', overflowWrap: 'break-word', wordBreak: 'break-all', textAlign: 'right' }}>- {formatCurrency(formData.discount_amount)}</span>
                                    </div>
                                    {activeConfig.enableGst !== false && (() => {
                                        const sellerState = (activeBusinessProfile?.gstin || activeConfig?.gstin || activeConfig?.orgProfile?.gstin || '').slice(0, 2);
                                        const buyerState = (formData.client_gstin || '').slice(0, 2);
                                        const isInterState = sellerState && buyerState && sellerState !== buyerState;
                                        const taxAmt = parseFloat(formData.tax_amount) || 0;
                                        return (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontWeight: '600', fontSize: '0.8rem', gap: '0.5rem' }}>
                                                    <span>{isEU ? `${taxLabel}:` : `GST (${isInterState ? 'IGST' : 'CGST + SGST'}):`}</span>
                                                    <span style={{ textAlign: 'right' }}>{formatCurrency(taxAmt)}</span>
                                                </div>
                                                {!isEU && taxAmt > 0 && (
                                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', fontSize: '0.7rem', color: '#64748B' }}>
                                                        {isInterState ? (
                                                            <span>IGST: {formatCurrency(taxAmt)}</span>
                                                        ) : (
                                                            <>
                                                                <span>CGST: {formatCurrency(taxAmt / 2)}</span>
                                                                <span>SGST: {formatCurrency(taxAmt / 2)}</span>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })()}
                                    {loyaltyEnabled && formData.redeemed_points > 0 && (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16A34A', fontWeight: '700', fontSize: '0.8rem' }}>
                                            <span style={{ display: 'flex', alignItems: 'center', gap: '2px' }}><Tag size={10} /> Loyalty Discount:</span>
                                            <span>- {formatCurrency(formData.loyalty_discount_amount !== undefined ? formData.loyalty_discount_amount : (formData.redeemed_points * (activeConfig.pointValueCurrency !== undefined ? Number(activeConfig.pointValueCurrency) : (activeConfig.loyaltyPointsPer1Rs && Number(activeConfig.loyaltyPointsPer1Rs) !== 100 ? (1 / Number(activeConfig.loyaltyPointsPer1Rs)) : 1.0))))}</span>
                                        </div>
                                    )}
                                    {activeConfig.roundOff !== false && (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontWeight: '600', fontSize: '0.8rem' }}>
                                            <span>Round Off:</span>
                                            <span>{currency.symbol} {(parseFloat(formData.round_off) || 0).toFixed(2)}</span>
                                        </div>
                                    )}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#1E3A8A', fontWeight: '900', fontSize: String(formData.total_amount || '').length > 10 ? '0.95rem' : '1.25rem', marginTop: '0.3rem', borderTop: '1px dashed #DBEAFE', paddingTop: '0.4rem', gap: '0.5rem', alignItems: 'center' }}>
                                        <span>Total:</span>
                                        <span style={{ maxWidth: '65%', overflowWrap: 'break-word', wordBreak: 'break-all', textAlign: 'right' }}>{formatCurrency(formData.total_amount)}</span>
                                    </div>
                                    <div style={{ fontSize: '0.72rem', color: '#334155', fontWeight: '700', background: 'white', padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #DBEAFE', textAlign: 'right' }}>
                                        {numberToWordsINR(formData.total_amount)}
                                    </div>
                                    {activeConfig.showProfitSale === true && (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16A34A', fontWeight: '700', fontSize: '0.8rem', background: '#F0FDF4', border: '1px dashed #BBF7D0', padding: '0.35rem 0.5rem', borderRadius: '6px', marginTop: '0.2rem' }}>
                                            <span>Est. Gross Profit:</span>
                                            <span>{formatCurrency(calculateEstimatedProfit())}</span>
                                        </div>
                                    )}
                                    {loyaltyEnabled && (
                                        <div style={{ display: 'flex', justifyContent: 'center', background: '#F0FDF4', border: '1px dashed #BBF7D0', padding: '0.3rem', borderRadius: '6px', marginTop: '0.2rem' }}>
                                            <p style={{ margin: 0, fontSize: '0.75rem', color: '#15803D', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                🎉 Points to earn this bill: {formData.earned_points || 0} pts
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                                <button 
                                    type="button" 
                                    onClick={closeModal} 
                                    style={{ 
                                        padding: '0.75rem 1.15rem', 
                                        borderRadius: '8px', 
                                        border: '1px solid #CBD5E1', 
                                        background: 'white', 
                                        color: '#64748B', 
                                        fontWeight: '800', 
                                        fontSize: '0.85rem', 
                                        cursor: 'pointer' 
                                    }}
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="button"
                                    disabled={createMutation.isLoading || updateMutation.isLoading}
                                    onClick={(e) => handleSubmit(e, 'draft')}
                                    style={{ 
                                        padding: '0.75rem 1.1rem', 
                                        borderRadius: '8px', 
                                        border: '1px solid #CBD5E1', 
                                        background: '#F8FAFC', 
                                        color: '#334155', 
                                        fontWeight: '800', 
                                        fontSize: '0.85rem', 
                                        cursor: 'pointer' 
                                    }}
                                >
                                    Save Draft
                                </button>
                                <button 
                                    type="submit"
                                    data-action="print"
                                    disabled={createMutation.isLoading || updateMutation.isLoading}
                                    style={{ 
                                        padding: '0.75rem 1.1rem', 
                                        borderRadius: '8px', 
                                        border: '1px solid #C4B5FD', 
                                        background: '#F5F3FF', 
                                        color: '#6D28D9', 
                                        fontWeight: '800', 
                                        fontSize: '0.85rem', 
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.35rem'
                                    }}
                                >
                                    <Printer size={15} /> Save & Print
                                </button>
                                <button 
                                    type="submit"
                                    data-action="share"
                                    disabled={createMutation.isLoading || updateMutation.isLoading}
                                    style={{ 
                                        padding: '0.75rem 1.1rem', 
                                        borderRadius: '8px', 
                                        border: '1px solid #A7F3D0', 
                                        background: '#ECFDF5', 
                                        color: '#047857', 
                                        fontWeight: '800', 
                                        fontSize: '0.85rem', 
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.35rem'
                                    }}
                                >
                                    <Share2 size={15} /> Save & Share
                                </button>
                                <button 
                                    type="submit" 
                                    data-action="save"
                                    disabled={createMutation.isLoading || updateMutation.isLoading} 
                                    style={{ 
                                        flex: 1, 
                                        minWidth: '180px',
                                        padding: '0.75rem', 
                                        borderRadius: '8px', 
                                        background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', 
                                        color: 'white', 
                                        border: 'none', 
                                        fontWeight: '800', 
                                        fontSize: '0.95rem', 
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '0.5rem'
                                    }}
                                >
                                    {createMutation.isLoading || updateMutation.isLoading ? <Loader2 className="animate-spin" size={18} /> : (editingInvoice ? 'Update Invoice' : 'Generate & Save Invoice')}
                                </button>
                            </div>
                                </form>
                            </div>

                            {/* Right: The Live In-Situ Renderer Instance */}
                            {showLivePreview && (
                                <div className="billing-modal-preview-pane" style={{ 
                                    flex: '1 1 45%', 
                                    background: '#F8FAFC', 
                                    borderLeft: '1px solid #E2E8F0', 
                                    overflowY: 'auto', 
                                    padding: '2rem', 
                                    display: 'flex', 
                                    flexDirection: 'column', 
                                    alignItems: 'center',
                                    animation: 'fadeIn 0.3s ease' 
                                }}>
                                    <div style={{ 
                                        alignSelf: 'flex-start', 
                                        marginBottom: '1.5rem', 
                                        borderBottom: '1px solid #E2E8F0', 
                                        width: '100%', 
                                        paddingBottom: '0.5rem',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center'
                                    }}>
                                        <span style={{ fontSize: '0.7rem', fontWeight: '900', textTransform: 'uppercase', color: '#94A3B8', letterSpacing: '0.05em' }}>Real-Time Generation Display</span>
                                        <button
                                            type="button"
                                            onClick={handleCloseLivePreview}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                background: '#F1F5F9',
                                                border: '1px solid #E2E8F0',
                                                borderRadius: '6px',
                                                padding: '4px 8px',
                                                fontSize: '0.75rem',
                                                fontWeight: '700',
                                                color: '#475569',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            <ArrowLeft size={12} /> Back to Form
                                        </button>
                                    </div>
                                    
                                    <div style={{ 
                                        width: '100%', 
                                        background: 'white', 
                                        boxShadow: '0 10px 30px rgba(0,0,0,0.05)', 
                                        borderRadius: '4px', 
                                        minHeight: '600px', 
                                        padding: '30px', 
                                        marginBottom: '3rem',
                                        flexShrink: 0
                                    }}>
                                        <InvoiceTemplates.Renderer 
                                            type={activeTemplate} 
                                            data={{
                                                ...formData,
                                                billed_by: formData.billed_by || user?.name || user?.full_name || user?.email || 'Admin',
                                                items: typeof formData.items === 'string' ? JSON.parse(formData.items) : (formData.items || [])
                                            }} 
                                            business={businessProfile?.data || businessProfile || {}} 
                                            config={customConfig}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
        </div>
    );

    return (
        <div style={{ padding: '1.25rem 2rem', background: '#F8FAFC', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            <style dangerouslySetInnerHTML={{ __html: `
                @media screen and (max-width: 768px) {
                    /* Create/Edit Modal Stacking */
                    .billing-modal-body {
                        flex-direction: column !important;
                        overflow-y: auto !important;
                    }
                    .billing-modal-form-pane {
                        flex: 1 0 auto !important;
                        overflow-y: visible !important;
                        border-bottom: 1px solid #E2E8F0 !important;
                        padding: 1rem !important;
                    }
                    .billing-modal-preview-pane {
                        flex: 1 0 auto !important;
                        overflow-y: visible !important;
                        border-left: none !important;
                        padding: 1rem !important;
                    }

                    /* Template Selector Modal Stacking */
                    .template-selector-body {
                        grid-template-columns: 1fr !important;
                        height: auto !important;
                        max-height: 70vh !important;
                        overflow-y: auto !important;
                    }
                    .template-selector-left {
                        height: 300px !important;
                        max-height: 300px !important;
                        border-right: none !important;
                        border-bottom: 1px solid #E2E8F0 !important;
                        grid-template-columns: 1fr !important;
                    }
                    .template-selector-right {
                        height: 400px !important;
                        max-height: 400px !important;
                        padding: 1rem !important;
                    }

                    /* Invoice View Modal Paddings */
                    .billing-preview-scroll-wrapper {
                        padding: 0.5rem !important;
                    }
                    .billing-preview-inner-wrapper {
                        padding: 15px !important;
                    }
                }
            ` }} />
            {isModalOpen ? (
                renderInvoiceWorkspace()
            ) : (
                <>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
                        <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)' }}>
                            <Receipt size={18} />
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <h1 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', letterSpacing: '-0.02em', margin: 0 }}>
                                {isInvoiceOnly ? 'Invoice Generation Desk' : 'Billing Center'}
                            </h1>
                            {isInvoiceOnly && (
                                <span style={{ fontSize: '0.7rem', fontWeight: '800', background: '#FEF3C7', color: '#92400E', padding: '0.2rem 0.6rem', borderRadius: '999px', border: '1px solid #FCD34D' }}>
                                    GENERATE INVOICE ONLY
                                </span>
                            )}
                        </div>
                    </div>
                    <p style={{ color: '#64748B', fontSize: '0.85rem', fontWeight: '500', margin: 0 }}>
                        {isInvoiceOnly ? 'Create and generate client invoices directly.' : 'Manage client invoices and accounts receivable.'}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    {!isInvoiceOnly && (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    queryClient.invalidateQueries({ queryKey: ['invoices'] });
                                    queryClient.invalidateQueries({ queryKey: ['salesOrders'] });
                                    queryClient.invalidateQueries({ queryKey: ['returns'] });
                                    queryClient.invalidateQueries({ queryKey: ['products'] });
                                    queryClient.invalidateQueries({ queryKey: ['customers'] });
                                }}
                                title="Refresh Sales Invoices"
                                style={{
                                    display: 'flex', alignItems: 'center', gap: '0.4rem',
                                    padding: '0.65rem 0.9rem', borderRadius: '10px',
                                    background: '#FFF', color: '#0F172A', border: '1px solid #E2E8F0',
                                    fontWeight: '800', cursor: 'pointer', fontSize: '0.82rem',
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
                                }}
                            >
                                <RefreshCw size={15} />
                                Refresh
                            </button>
                            <button
                                type="button"
                                onClick={() => handleExchangeInvoice(null)}
                                style={{
                                    display: 'flex', alignItems: 'center', gap: '0.45rem',
                                    padding: '0.65rem 0.95rem', borderRadius: '10px',
                                    background: '#FEF3C7', color: '#92400E', border: '1px solid #FDE68A',
                                    fontWeight: '800', cursor: 'pointer', fontSize: '0.82rem',
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
                                }}
                            >
                                <RotateCcw size={15} />
                                Exchange Bill
                            </button>
                            <button 
                                onClick={() => setIsTemplatesModalOpen(true)}
                            style={{ 
                                display: 'flex', alignItems: 'center', gap: '0.5rem', 
                                padding: '0.65rem 1rem', borderRadius: '10px', 
                                background: '#FFF', color: '#0F172A', border: '1px solid #E2E8F0', 
                                fontWeight: '800', cursor: 'pointer', fontSize: '0.85rem',
                                boxShadow: '0 4px 12px rgba(0,0,0,0.03)', transition: 'all 0.2s'
                            }}
                        >
                            <LayoutTemplate size={15} />
                            Templates
                        </button>
                        </>
                    )}
                    <button 
                        onClick={() => {
                            if (safeInvoices.length >= invoiceLimit) {
                                alert(`Sales invoice limit reached (${invoiceLimit.toLocaleString()} Invoices on ${activePlan}). Please upgrade your subscription plan to generate more invoices.`);
                                navigate('/subscription');
                                return;
                            }
                            setIsModalOpen(true);
                        }}
                        style={{ 
                            display: 'flex', alignItems: 'center', gap: '0.5rem', 
                            padding: '0.65rem 1rem', borderRadius: '10px', 
                            background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', color: 'white', border: 'none', 
                            fontWeight: '800', cursor: 'pointer', fontSize: '0.85rem',
                            boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)',
                            transition: 'all 0.2s'
                        }}
                    >
                        <Plus size={15} />
                        Generate Invoice
                    </button>
                </div>
            </div>

            {/* Stats Grid - Hidden for Invoice Only users */}
            {!isInvoiceOnly && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                    {[
                        { label: 'Total Invoiced', value: formatCurrency(totalInvoiced), icon: TrendingUp, color: '#EC4899', bg: '#FDF2F8' },
                        { label: 'Paid Revenue', value: formatCurrency(paidInvoiced), icon: CheckCircle2, color: '#10B981', bg: '#ECFDF5' },
                        { label: 'Outstanding Balance', value: formatCurrency(pendingInvoiced), icon: AlertTriangle, color: '#EF4444', bg: '#FEF2F2' },
                        { label: 'Active Clients', value: new Set((invoices || []).map(i => i.client_name)).size, icon: User, color: '#3B82F6', bg: '#EFF6FF' }
                    ].map((stat, idx) => (
                        <div key={idx} className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'white', padding: '1rem 1.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)', cursor: 'default', minWidth: 0, boxSizing: 'border-box' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: 0, overflow: 'hidden', flex: 1 }}>
                                <p style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.03em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{stat.label}</p>
                                <h3 title={String(stat.value)} style={{ fontSize: String(stat.value).length > 20 ? '1rem' : (String(stat.value).length > 15 ? '1.15rem' : '1.35rem'), fontWeight: '900', color: '#0F172A', letterSpacing: '-0.02em', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{stat.value}</h3>
                            </div>
                            <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color, flexShrink: 0, marginLeft: '0.5rem' }}>
                                <stat.icon size={20} />
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Navigation Tab Bar (Placed ABOVE content box) - Hidden for Invoice Only users */}
            {!isInvoiceOnly && (
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '1.25rem', overflowX: 'auto', paddingBottom: '2px' }}>
                    {/* 1. Sales Invoices */}
                    <button
                        type="button"
                        onClick={() => {
                            setActiveMainTab('orders');
                            if (isModalOpen) closeModal();
                        }}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.5rem 0.95rem',
                            borderRadius: '10px',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            border: (activeMainTab === 'orders' && !isModalOpen) ? 'none' : '1px solid #E2E8F0',
                            background: (activeMainTab === 'orders' && !isModalOpen) ? 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)' : '#FFFFFF',
                            color: (activeMainTab === 'orders' && !isModalOpen) ? '#FFFFFF' : '#475569',
                            boxShadow: (activeMainTab === 'orders' && !isModalOpen) ? '0 4px 12px rgba(217, 119, 6, 0.25)' : 'none',
                            transition: 'all 0.2s'
                        }}
                    >
                        <Receipt size={15} />
                        <span>Sales Invoices</span>
                    </button>

                    {/* 2. Sales Orders */}
                    <button
                        type="button"
                        onClick={() => {
                            setActiveMainTab('sales_orders');
                            if (isModalOpen) closeModal();
                        }}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.5rem 0.95rem',
                            borderRadius: '10px',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            border: (activeMainTab === 'sales_orders' && !isModalOpen) ? 'none' : '1px solid #E2E8F0',
                            background: (activeMainTab === 'sales_orders' && !isModalOpen) ? 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)' : '#FFFFFF',
                            color: (activeMainTab === 'sales_orders' && !isModalOpen) ? '#FFFFFF' : '#475569',
                            boxShadow: (activeMainTab === 'sales_orders' && !isModalOpen) ? '0 4px 12px rgba(37, 99, 235, 0.25)' : 'none',
                            transition: 'all 0.2s'
                        }}
                    >
                        <ShoppingCart size={15} />
                        <span>Sales Orders</span>
                    </button>


                    {/* 2. Sales Returns (Customers) */}
                    <button
                        type="button"
                        onClick={() => {
                            setActiveMainTab('sales_returns');
                            if (isModalOpen) closeModal();
                        }}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.5rem 0.95rem',
                            borderRadius: '10px',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            border: (activeMainTab === 'sales_returns' && !isModalOpen) ? 'none' : '1px solid #E2E8F0',
                            background: (activeMainTab === 'sales_returns' && !isModalOpen) ? 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)' : '#FFFFFF',
                            color: (activeMainTab === 'sales_returns' && !isModalOpen) ? '#FFFFFF' : '#475569',
                            boxShadow: (activeMainTab === 'sales_returns' && !isModalOpen) ? '0 4px 12px rgba(236, 72, 153, 0.25)' : 'none',
                            transition: 'all 0.2s'
                        }}
                    >
                        <RotateCcw size={15} />
                        <span>Sales Returns (Customers)</span>
                    </button>


                    {/* 4. Warranty & Replacement Claims */}
                    <button
                        type="button"
                        onClick={() => {
                            setActiveMainTab('warranty');
                            if (isModalOpen) closeModal();
                        }}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.5rem 0.95rem',
                            borderRadius: '10px',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            border: (activeMainTab === 'warranty' && !isModalOpen) ? 'none' : '1px solid #E2E8F0',
                            background: (activeMainTab === 'warranty' && !isModalOpen) ? 'linear-gradient(135deg, #10B981 0%, #047857 100%)' : '#FFFFFF',
                            color: (activeMainTab === 'warranty' && !isModalOpen) ? '#FFFFFF' : '#475569',
                            boxShadow: (activeMainTab === 'warranty' && !isModalOpen) ? '0 4px 12px rgba(16, 185, 129, 0.25)' : 'none',
                            transition: 'all 0.2s'
                        }}
                    >
                        <ShieldCheck size={15} />
                        <span>Warranty & Replacement Claims</span>
                    </button>

                    {/* 5. Delivery Challan */}
                    <button
                        type="button"
                        onClick={() => {
                            setActiveMainTab('delivery_challan');
                            if (isModalOpen) closeModal();
                        }}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.5rem 0.95rem',
                            borderRadius: '10px',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            border: (activeMainTab === 'delivery_challan' && !isModalOpen) ? 'none' : '1px solid #E2E8F0',
                            background: (activeMainTab === 'delivery_challan' && !isModalOpen) ? 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)' : '#FFFFFF',
                            color: (activeMainTab === 'delivery_challan' && !isModalOpen) ? '#FFFFFF' : '#475569',
                            boxShadow: (activeMainTab === 'delivery_challan' && !isModalOpen) ? '0 4px 12px rgba(3, 105, 161, 0.25)' : 'none',
                            transition: 'all 0.2s'
                        }}
                    >
                        <Truck size={15} />
                        <span>DELIVERY CHALLAN</span>
                    </button>

                    {/* 6. e-Invoice */}
                    <button
                        type="button"
                        onClick={() => {
                            setActiveMainTab('einvoice');
                            if (isModalOpen) closeModal();
                        }}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.5rem 0.95rem',
                            borderRadius: '10px',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            border: (activeMainTab === 'einvoice' && !isModalOpen) ? 'none' : '1px solid #E2E8F0',
                            background: (activeMainTab === 'einvoice' && !isModalOpen) ? 'linear-gradient(135deg, #6366F1 0%, #4338CA 100%)' : '#FFFFFF',
                            color: (activeMainTab === 'einvoice' && !isModalOpen) ? '#FFFFFF' : '#475569',
                            boxShadow: (activeMainTab === 'einvoice' && !isModalOpen) ? '0 4px 12px rgba(99, 102, 241, 0.25)' : 'none',
                            transition: 'all 0.2s'
                        }}
                    >
                        <QrCode size={15} />
                        <span>e-Invoice</span>
                    </button>

                    {/* 7. e-Way Bill */}
                    <button
                        type="button"
                        onClick={() => {
                            setActiveMainTab('eway');
                            if (isModalOpen) closeModal();
                        }}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.5rem 0.95rem',
                            borderRadius: '10px',
                            fontSize: '0.82rem',
                            fontWeight: '800',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            border: (activeMainTab === 'eway' && !isModalOpen) ? 'none' : '1px solid #E2E8F0',
                            background: (activeMainTab === 'eway' && !isModalOpen) ? 'linear-gradient(135deg, #10B981 0%, #047857 100%)' : '#FFFFFF',
                            color: (activeMainTab === 'eway' && !isModalOpen) ? '#FFFFFF' : '#475569',
                            boxShadow: (activeMainTab === 'eway' && !isModalOpen) ? '0 4px 12px rgba(16, 185, 129, 0.25)' : 'none',
                            transition: 'all 0.2s'
                        }}
                    >
                        <Truck size={15} />
                        <span>e-Way Bill</span>
                    </button>
                </div>
            )}

            {/* Invoices List / Delivery Section */}
            {activeMainTab === 'delivery_challan' ? (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto', paddingRight: '0.25rem' }}>
                    {/* 2. KPI SUMMARY CARDS (Top of the Delivery Section) */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem', marginBottom: '1.5rem' }}>
                        {[
                            { label: 'DELIVERY SUCCESS RATE', value: deliveryStats.successRate, icon: Award, color: '#1B6B3A', bg: '#DCF2E4', borderColor: '#1B6B3A' },
                            { label: 'AVG DELIVERY SPEED', value: deliveryStats.avgSpeed, icon: Clock, color: '#0D9488', bg: '#CCFBF1', borderColor: '#0D9488' },
                            { label: 'FAILED ATTEMPTS', value: String(deliveryStats.failedCount), icon: AlertCircle, color: '#EF4444', bg: '#FEE2E2', borderColor: '#EF4444' },
                            { label: 'ONGOING SHIPMENTS', value: String(deliveryStats.ongoingCount), icon: Activity, color: '#3B82F6', bg: '#DBEAFE', borderColor: '#3B82F6' }
                        ].map((stat, idx) => (
                            <div key={idx} className="stat-card" style={{ background: 'white', padding: '1.25rem 1.5rem', borderRadius: '20px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)', cursor: 'default', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                                <div style={{ position: 'absolute', right: '-10px', bottom: '-10px', opacity: 0.06, color: stat.color, transform: 'rotate(-15deg)' }}>
                                    <stat.icon size={70} />
                                </div>
                                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color, marginBottom: '0.85rem', position: 'relative', zIndex: 1 }}>
                                    <stat.icon size={20} />
                                </div>
                                <h3 style={{ fontSize: '1.65rem', fontWeight: '900', color: '#0F172A', letterSpacing: '-0.03em', margin: '0 0 0.25rem 0', position: 'relative', zIndex: 1 }}>{stat.value}</h3>
                                <p style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em', position: 'relative', zIndex: 1 }}>{stat.label}</p>
                                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '4px', background: stat.borderColor, opacity: 0.8 }} />
                            </div>
                        ))}
                    </div>

                    {/* 3. SUB-TAB NAVIGATION BAR */}
                    <div style={{ display: 'flex', gap: '0.75rem', borderBottom: '2px solid #E2E8F0', paddingBottom: '0.25rem', marginBottom: '1.25rem' }}>
                        <button 
                            type="button"
                            onClick={() => setDeliverySubTab('shipments')}
                            style={{ padding: '0.65rem 1.25rem', background: 'none', border: 'none', color: deliverySubTab === 'shipments' ? '#1B6B3A' : '#64748B', fontWeight: '750', fontSize: '0.9rem', cursor: 'pointer', borderBottom: deliverySubTab === 'shipments' ? '3px solid #1B6B3A' : '3px solid transparent', marginBottom: '-2px', transition: 'all 0.15s' }}
                        >
                            📦 Shipments & Real-Time Status
                        </button>
                        <button 
                            type="button"
                            onClick={() => setDeliverySubTab('challans')}
                            style={{ padding: '0.65rem 1.25rem', background: 'none', border: 'none', color: deliverySubTab === 'challans' ? '#1B6B3A' : '#64748B', fontWeight: '750', fontSize: '0.9rem', cursor: 'pointer', borderBottom: deliverySubTab === 'challans' ? '3px solid #1B6B3A' : '3px solid transparent', marginBottom: '-2px', transition: 'all 0.15s' }}
                        >
                            📄 Delivery Challans
                        </button>
                        <button 
                            type="button"
                            onClick={() => setDeliverySubTab('staff')}
                            style={{ padding: '0.65rem 1.25rem', background: 'none', border: 'none', color: deliverySubTab === 'staff' ? '#1B6B3A' : '#64748B', fontWeight: '750', fontSize: '0.9rem', cursor: 'pointer', borderBottom: deliverySubTab === 'staff' ? '3px solid #1B6B3A' : '3px solid transparent', marginBottom: '-2px', transition: 'all 0.15s' }}
                        >
                            👨💼 Delivery Staff & Driver Performance
                        </button>
                        <button 
                            type="button"
                            onClick={() => setDeliverySubTab('returns')}
                            style={{ padding: '0.65rem 1.25rem', background: 'none', border: 'none', color: deliverySubTab === 'returns' ? '#1B6B3A' : '#64748B', fontWeight: '750', fontSize: '0.9rem', cursor: 'pointer', borderBottom: deliverySubTab === 'returns' ? '3px solid #1B6B3A' : '3px solid transparent', marginBottom: '-2px', transition: 'all 0.15s' }}
                        >
                            🔄 Reverse Logistics (Returns)
                        </button>
                    </div>

                    {/* 4 & 5. SUB-TAB CONTENT: SHIPMENTS */}
                    {deliverySubTab === 'shipments' && (
                        <div>
                            {/* SEARCH & FILTER CONTROLS */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', background: 'white', padding: '0.85rem 1.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', marginBottom: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1 }}>
                                    <Search size={18} style={{ color: '#94A3B8' }} />
                                    <input 
                                        type="text" 
                                        placeholder="Search deliveries by customer name, order number, city, or driver..."
                                        value={deliverySearch}
                                        onChange={e => setDeliverySearch(e.target.value)}
                                        style={{ width: '100%', border: 'none', outline: 'none', fontWeight: '500', fontSize: '0.88rem', color: '#1E293B', background: 'transparent' }}
                                    />
                                </div>
                                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.82rem', fontWeight: '700', color: '#64748B' }}>Status:</span>
                                    <select 
                                        value={deliveryStatusFilter} 
                                        onChange={e => setDeliveryStatusFilter(e.target.value)}
                                        style={{ padding: '0.4rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontWeight: '600', outline: 'none', fontSize: '0.82rem', background: 'white', color: '#334155', cursor: 'pointer' }}
                                    >
                                        <option value="All">All Statuses</option>
                                        <option value="Packed">Packed</option>
                                        <option value="Dispatched">Dispatched</option>
                                        <option value="Out For Delivery">Out For Delivery</option>
                                        <option value="Delivered">Delivered</option>
                                        <option value="Failed Attempt">Failed Attempt</option>
                                    </select>
                                    <button 
                                        type="button"
                                        onClick={() => {
                                            resetDispatchForm();
                                            setIsDispatchModalOpen(true);
                                        }}
                                        className="rounded-xl px-4 py-2 text-sm font-semibold hover:bg-emerald-800 transition-colors shadow-sm flex items-center gap-2 bg-[#155e3a] text-white"
                                        style={{ 
                                            display: 'flex', alignItems: 'center', gap: '0.4rem', 
                                            padding: '0.45rem 0.95rem', borderRadius: '10px', 
                                            background: '#155e3a', color: 'white', border: 'none', 
                                            fontWeight: '700', cursor: 'pointer', fontSize: '0.82rem',
                                            boxShadow: '0 4px 10px rgba(21, 94, 58, 0.2)', transition: 'all 0.2s',
                                            whiteSpace: 'nowrap'
                                        }}
                                        aria-label="+ Dispatch Shipment"
                                    >
                                        <Plus size={15} />
                                        Dispatch Shipment
                                    </button>
                                </div>
                            </div>

                            {/* SHIPMENT / CHALLAN DELIVERY CARDS (List Layout) */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                {filteredDeliveries.length === 0 ? (
                                    <div style={{ textAlign: 'center', padding: '3.5rem 2rem', background: 'white', borderRadius: '20px', border: '1px solid #E2E8F0', color: '#64748B' }}>
                                        <Package size={44} style={{ margin: '0 auto 0.75rem', color: '#94A3B8' }} />
                                        <h4 style={{ fontWeight: '800', color: '#1E293B', marginBottom: '0.25rem', fontSize: '1rem' }}>No Deliveries Match Your Search</h4>
                                        <p style={{ fontSize: '0.82rem', margin: 0 }}>Try clearing the search query or status filter.</p>
                                    </div>
                                ) : (
                                    filteredDeliveries.map((dlv) => (
                                        <div 
                                            key={dlv.delivery_id}
                                            className="rounded-2xl border border-slate-100 p-4 shadow-sm hover:shadow-md transition-all flex items-center justify-between"
                                            style={{ background: 'white', borderRadius: '1rem', border: '1px solid #F1F5F9', padding: '1.1rem 1.4rem' }}
                                        >
                                            {/* Left Side (Status Icon + Details) */}
                                            <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
                                                <div style={{ 
                                                    width: '48px', 
                                                    height: '48px', 
                                                    borderRadius: '12px', 
                                                    background: dlv.delivery_status === 'Delivered' ? '#DCF2E4' : dlv.delivery_status === 'Failed Attempt' ? '#FEE2E2' : '#EFF6FF',
                                                    display: 'flex', 
                                                    alignItems: 'center', 
                                                    justifyContent: 'center',
                                                    color: dlv.delivery_status === 'Delivered' ? '#1B6B3A' : dlv.delivery_status === 'Failed Attempt' ? '#EF4444' : '#3B82F6',
                                                    flexShrink: 0
                                                }}>
                                                    <Truck size={24} />
                                                </div>
                                                <div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.25rem' }}>
                                                        <h4 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1E293B', margin: 0 }}>{dlv.customer_name}</h4>
                                                        <span style={{ 
                                                            fontSize: '0.7rem', 
                                                            fontWeight: '800', 
                                                            padding: '0.2rem 0.55rem', 
                                                            borderRadius: '6px',
                                                            background: dlv.delivery_status === 'Delivered' ? '#DCF2E4' : dlv.delivery_status === 'Failed Attempt' ? '#FEE2E2' : '#EFF6FF',
                                                            color: dlv.delivery_status === 'Delivered' ? '#1B6B3A' : dlv.delivery_status === 'Failed Attempt' ? '#EF4444' : '#2563EB'
                                                        }}>
                                                            {dlv.delivery_status}
                                                        </span>
                                                    </div>
                                                    <p style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: '500', margin: 0 }}>
                                                        Ref: <strong style={{ color: '#334155' }}>{dlv.delivery_number}</strong> • City: <strong style={{ color: '#334155' }}>{dlv.city}</strong> • Courier: <strong style={{ color: '#334155' }}>{dlv.courier_name}</strong>
                                                        {dlv.tracking_number && (
                                                            <> • Tracking: <span style={{ color: '#1B6B3A', fontWeight: '750' }}>{dlv.tracking_number}</span></>
                                                        )}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Right Side (Driver Assignment & Action) */}
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                                                {dlv.driver_name ? (
                                                    <div style={{ textAlign: 'right', marginRight: '0.5rem' }}>
                                                        <span className="text-xs text-slate-400" style={{ display: 'block', fontSize: '0.72rem', color: '#94A3B8', fontWeight: '600' }}>Assigned Driver</span>
                                                        <span className="text-sm font-semibold text-slate-800" style={{ display: 'block', fontSize: '0.88rem', fontWeight: '700', color: '#1E293B' }}>{dlv.driver_name}</span>
                                                        <span className="text-xs text-slate-500 font-mono" style={{ display: 'block', fontSize: '0.75rem', color: '#64748B', fontFamily: 'monospace' }}>{dlv.vehicle_number}</span>
                                                    </div>
                                                ) : (
                                                    <div style={{ textAlign: 'right', marginRight: '0.5rem' }}>
                                                        <span className="text-xs text-slate-400" style={{ display: 'block', fontSize: '0.72rem', color: '#94A3B8', fontWeight: '600' }}>Assigned Driver</span>
                                                        <span style={{ display: 'block', fontSize: '0.8rem', color: '#94A3B8', fontStyle: 'italic' }}>Pending Assignment</span>
                                                    </div>
                                                )}

                                                <button 
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedChallanConfirm(dlv);
                                                        setConfirmOtp('');
                                                    }}
                                                    className="border border-emerald-700 text-emerald-800 hover:bg-emerald-50 rounded-lg px-4 py-2 text-xs font-semibold"
                                                    style={{ 
                                                        border: '1px solid #047857', 
                                                        color: '#065F46', 
                                                        background: '#FFFFFF', 
                                                        borderRadius: '8px', 
                                                        padding: '0.5rem 1rem', 
                                                        fontSize: '0.75rem', 
                                                        fontWeight: '700', 
                                                        cursor: 'pointer',
                                                        whiteSpace: 'nowrap',
                                                        transition: 'all 0.15s'
                                                    }}
                                                >
                                                    Challan & Confirm
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    )}

                    {/* SUB-TAB: CHALLANS */}
                    {deliverySubTab === 'challans' && (
                        <div style={{ background: 'white', padding: '1.5rem', borderRadius: '20px', border: '1px solid #E2E8F0' }}>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: '850', color: '#064E3B', marginBottom: '1.25rem' }}>📄 Generated Delivery Challans (Product Dispatches)</h3>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                <thead>
                                    <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', fontSize: '0.75rem', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                        <th style={{ padding: '0.75rem 1rem' }}>Challan No #</th>
                                        <th style={{ padding: '0.75rem 1rem' }}>Customer / Client</th>
                                        <th style={{ padding: '0.75rem 1rem' }}>Linked Invoice</th>
                                        <th style={{ padding: '0.75rem 1rem' }}>Challan Type</th>
                                        <th style={{ padding: '0.75rem 1rem' }}>Challan Date</th>
                                        <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                                        <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {billingDeliveries.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748B' }}>
                                                <Package size={40} style={{ margin: '0 auto 0.5rem', color: '#94A3B8' }} />
                                                <h4 style={{ fontWeight: '800', color: '#1E293B', marginBottom: '0.25rem', fontSize: '0.95rem' }}>No Delivery Challans Generated</h4>
                                                <p style={{ fontSize: '0.8rem', color: '#64748B', margin: 0 }}>Dispatch a shipment to generate and track delivery challans.</p>
                                            </td>
                                        </tr>
                                    ) : (
                                        billingDeliveries.map((chl) => (
                                            <tr key={chl.delivery_id} style={{ borderBottom: '1px solid #F8FAFC', fontSize: '0.85rem' }}>
                                                <td style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#0284C7' }}>{chl.challan_number}</td>
                                                <td style={{ padding: '0.75rem 1rem', fontWeight: '700', color: '#0F172A' }}>{chl.customer_name}</td>
                                                <td style={{ padding: '0.75rem 1rem', color: '#64748B', fontFamily: 'monospace' }}>{chl.linked_invoice_id || 'N/A'}</td>
                                                <td style={{ padding: '0.75rem 1rem' }}>
                                                    <span style={{ padding: '0.15rem 0.5rem', borderRadius: '4px', fontSize: '0.72rem', fontWeight: '800', background: chl.challan_type === 'GST' ? '#E0F2FE' : '#F1F5F9', color: chl.challan_type === 'GST' ? '#0369A1' : '#475569' }}>
                                                        {chl.challan_type}
                                                    </span>
                                                </td>
                                                <td style={{ padding: '0.75rem 1rem', color: '#64748B', fontSize: '0.8rem' }}>{chl.challan_date}</td>
                                                <td style={{ padding: '0.75rem 1rem' }}>
                                                    <span style={{ padding: '0.2rem 0.5rem', borderRadius: '6px', fontSize: '0.7rem', fontWeight: '800', background: chl.delivery_status === 'Delivered' ? '#D1FAE5' : chl.delivery_status === 'Failed Attempt' ? '#FEE2E2' : '#FEF3C7', color: chl.delivery_status === 'Delivered' ? '#065F46' : chl.delivery_status === 'Failed Attempt' ? '#991B1B' : '#92400E' }}>
                                                        {chl.delivery_status.toUpperCase()}
                                                    </span>
                                                </td>
                                                <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                                                    <button 
                                                        type="button"
                                                        onClick={() => { setSelectedChallanConfirm(chl); setConfirmOtp(''); }} 
                                                        style={{ padding: '0.25rem 0.6rem', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}
                                                    >
                                                        View Details
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* SUB-TAB: STAFF */}
                    {deliverySubTab === 'staff' && (
                        <div style={{ background: 'white', padding: '1.5rem', borderRadius: '20px', border: '1px solid #E2E8F0' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                                <div>
                                    <h3 style={{ fontSize: '1.1rem', fontWeight: '850', color: '#064E3B', margin: 0 }}>
                                        👨💼 Delivery Staff Performance & Fleet Assignments
                                    </h3>
                                    <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '0.2rem 0 0 0' }}>
                                        Add and manage internal drivers, vehicle assignments, and track live transit availability.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditingDriver(null);
                                        setDriverFormData({ name: '', vehicle_number: '', vehicle_type: 'Van', mobile: '', status: 'Available' });
                                        setIsDriverModalOpen(true);
                                    }}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.45rem',
                                        padding: '0.6rem 1.1rem',
                                        borderRadius: '10px',
                                        background: 'linear-gradient(135deg, #166534 0%, #14532D 100%)',
                                        color: 'white',
                                        border: 'none',
                                        fontWeight: '800',
                                        fontSize: '0.82rem',
                                        cursor: 'pointer',
                                        boxShadow: '0 4px 12px rgba(22, 101, 52, 0.25)',
                                        transition: 'all 0.2s'
                                    }}
                                >
                                    <Plus size={16} />
                                    Add Driver
                                </button>
                            </div>

                            {deliveryStaff.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '3.5rem 1rem', background: '#FAFDFB', borderRadius: '16px', border: '1px dashed #CBD5E1', color: '#64748B' }}>
                                    <Truck size={42} style={{ margin: '0 auto 0.75rem', color: '#166534', opacity: 0.6 }} />
                                    <h4 style={{ fontWeight: '800', color: '#1E293B', fontSize: '1rem', margin: '0 0 0.25rem 0' }}>No Delivery Drivers Added Yet</h4>
                                    <p style={{ fontSize: '0.82rem', color: '#64748B', maxWidth: '420px', margin: '0 auto 1.25rem auto' }}>
                                        You haven't added any drivers yet. Click below to register your business delivery driver to assign them to delivery challans and shipments.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingDriver(null);
                                            setDriverFormData({ name: '', vehicle_number: '', vehicle_type: 'Van', mobile: '', status: 'Available' });
                                            setIsDriverModalOpen(true);
                                        }}
                                        style={{
                                            padding: '0.6rem 1.25rem',
                                            borderRadius: '8px',
                                            background: '#166534',
                                            color: 'white',
                                            border: 'none',
                                            fontWeight: '750',
                                            fontSize: '0.85rem',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        + Add First Driver
                                    </button>
                                </div>
                            ) : (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
                                    {deliveryStaff.map((stf) => (
                                        <div key={stf.id || stf.staff_id} style={{ background: '#FAFDFB', padding: '1.25rem', borderRadius: '18px', border: '1px solid #E8F5EE', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                                    <div>
                                                        <h4 style={{ fontWeight: '800', color: '#0F172A', fontSize: '1rem', margin: 0 }}>{stf.name}</h4>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.15rem' }}>
                                                            <span style={{ fontSize: '0.72rem', color: '#64748B' }}>ID: {stf.staff_id || stf.driver_id || `DRV-${stf.id}`}</span>
                                                            <span style={{ fontSize: '0.68rem', fontWeight: '750', background: '#F1F5F9', color: '#475569', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>
                                                                {stf.vehicle_type || 'Van'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleDriverStatus(stf)}
                                                        title="Click to toggle status"
                                                        style={{
                                                            fontSize: '0.72rem',
                                                            fontWeight: '800',
                                                            background: stf.status === 'Available' ? '#DCF2E4' : (stf.status === 'On Delivery' ? '#EFF6FF' : '#F1F5F9'),
                                                            color: stf.status === 'Available' ? '#1B6B3A' : (stf.status === 'On Delivery' ? '#2563EB' : '#64748B'),
                                                            padding: '0.2rem 0.55rem',
                                                            borderRadius: '6px',
                                                            border: 'none',
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        ● {stf.status || 'Available'}
                                                    </button>
                                                </div>

                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.82rem', color: '#475569', marginBottom: '0.75rem' }}>
                                                    <div>Vehicle: <strong style={{ color: '#1E293B', fontFamily: 'monospace' }}>{stf.vehicle || stf.vehicle_number}</strong></div>
                                                    <div>Mobile: <strong style={{ color: '#1E293B' }}>{stf.mobile}</strong></div>
                                                    <div>Avg Delivery Speed: <strong style={{ color: '#1E293B' }}>{stf.avg_time || '45 mins'}</strong></div>
                                                </div>
                                            </div>

                                            <div>
                                                <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '0.65rem', marginBottom: '0.75rem' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: '750' }}>
                                                        <span>Delivery Success Rate</span>
                                                        <span style={{ color: '#1B6B3A' }}>{stf.delivery_success_rate || 100}%</span>
                                                    </div>
                                                    <div style={{ width: '100%', height: '6px', background: '#E2E8F0', borderRadius: '3px', overflow: 'hidden', marginTop: '0.25rem' }}>
                                                        <div style={{ width: `${stf.delivery_success_rate || 100}%`, height: '100%', background: '#1B6B3A' }} />
                                                    </div>
                                                </div>

                                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', borderTop: '1px solid #F1F5F9', paddingTop: '0.6rem' }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setEditingDriver(stf);
                                                            setDriverFormData({
                                                                name: stf.name || '',
                                                                vehicle_number: stf.vehicle || stf.vehicle_number || '',
                                                                vehicle_type: stf.vehicle_type || 'Van',
                                                                mobile: stf.mobile || '',
                                                                status: stf.status || 'Available'
                                                            });
                                                            setIsDriverModalOpen(true);
                                                        }}
                                                        style={{
                                                            display: 'flex', alignItems: 'center', gap: '0.25rem',
                                                            background: 'white', border: '1px solid #CBD5E1',
                                                            borderRadius: '6px', padding: '0.25rem 0.55rem',
                                                            fontSize: '0.72rem', fontWeight: '700', color: '#334155', cursor: 'pointer'
                                                        }}
                                                    >
                                                        <Edit2 size={12} /> Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteDriver(stf.id || stf.staff_id, stf.name)}
                                                        style={{
                                                            display: 'flex', alignItems: 'center', gap: '0.25rem',
                                                            background: '#FEF2F2', border: '1px solid #FCA5A5',
                                                            borderRadius: '6px', padding: '0.25rem 0.55rem',
                                                            fontSize: '0.72rem', fontWeight: '700', color: '#DC2626', cursor: 'pointer'
                                                        }}
                                                    >
                                                        <Trash2 size={12} /> Remove
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* SUB-TAB: RETURNS */}
                    {deliverySubTab === 'returns' && (
                        <div style={{ background: 'white', padding: '1.5rem', borderRadius: '20px', border: '1px solid #E2E8F0' }}>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: '850', color: '#064E3B', marginBottom: '1.25rem' }}>🔄 Reverse Logistics (Return pick-ups & Failures)</h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                {billingDeliveries.filter(d => d.delivery_status === 'Failed Attempt' || d.failed_delivery_reason).length === 0 ? (
                                    <div style={{ textAlign: 'center', padding: '3.5rem 1rem', background: '#FAFDFB', borderRadius: '16px', border: '1px dashed #CBD5E1', color: '#64748B' }}>
                                        <p style={{ fontWeight: '750', fontSize: '0.92rem', color: '#1E293B', margin: '0 0 0.25rem 0' }}>No Returns or Failed Deliveries</p>
                                        <p style={{ fontSize: '0.8rem', margin: 0 }}>All shipments are on schedule with no return claims logged.</p>
                                    </div>
                                ) : (
                                    billingDeliveries.filter(d => d.delivery_status === 'Failed Attempt' || d.failed_delivery_reason).map((dlv) => (
                                        <div key={dlv.delivery_id} style={{ background: '#FFFDFD', border: '1px solid #FEE2E2', padding: '1.25rem', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.35rem' }}>
                                                    <h4 style={{ fontWeight: '800', color: '#1E293B', fontSize: '0.95rem', margin: 0 }}>{dlv.customer_name}</h4>
                                                    <span style={{ fontSize: '0.7rem', fontWeight: '800', background: '#FEE2E2', color: '#EF4444', padding: '0.15rem 0.45rem', borderRadius: '6px' }}>
                                                        {dlv.delivery_status}
                                                    </span>
                                                </div>
                                                <p style={{ fontSize: '0.82rem', color: '#64748B', margin: 0 }}>
                                                    Ref: <strong>{dlv.delivery_number}</strong> • Destination: <strong>{dlv.city}</strong> • Reason: <span style={{ color: '#DC2626', fontWeight: '600' }}>{dlv.failed_delivery_reason || 'Premises locked'}</span>
                                                </p>
                                            </div>
                                            <button 
                                                type="button"
                                                onClick={() => alert(`Rescheduling reverse logistics pickup for ${dlv.customer_name}. Assigned Fleet: ${dlv.driver_name}`)}
                                                style={{ padding: '0.45rem 0.85rem', border: '1px solid #EF4444', background: 'white', color: '#EF4444', borderRadius: '8px', fontSize: '0.78rem', fontWeight: '750', cursor: 'pointer' }}
                                            >
                                                Reschedule Pickup
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                </div>
            ) : activeMainTab === 'einvoice' ? (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto', paddingRight: '0.25rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                        <div>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Government Registered e-Invoices</h3>
                            <p style={{ color: '#64748B', fontSize: '0.8rem', fontWeight: '500', margin: '0.2rem 0 0 0' }}>IRN Authenticated GST compliant invoices</p>
                        </div>
                        <button 
                            type="button"
                            onClick={() => setIsInvoiceModalOpen(true)}
                            style={{ 
                                display: 'flex', alignItems: 'center', gap: '0.5rem', 
                                padding: '0.55rem 1rem', borderRadius: '10px', 
                                background: 'linear-gradient(135deg, #6366F1 0%, #4338CA 100%)', color: 'white', border: 'none', 
                                fontWeight: '800', cursor: 'pointer', fontSize: '0.82rem',
                                boxShadow: '0 4px 12px rgba(99, 102, 241, 0.2)' 
                            }}
                        >
                            <Plus size={14} /> Generate e-Invoice
                        </button>
                    </div>

                    {gstInvoicesList.length === 0 ? (
                        <div style={{ background: 'white', borderRadius: '16px', border: '1px solid #E2E8F0', padding: '3rem 2rem', textAlign: 'center', color: '#64748B' }}>
                            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#EEF2FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4F46E5', margin: '0 auto 1rem auto' }}>
                                <QrCode size={24} />
                            </div>
                            <h4 style={{ fontSize: '1rem', fontWeight: '800', color: '#0F172A', margin: '0 0 0.4rem 0' }}>No e-Invoices Generated Yet</h4>
                            <p style={{ fontSize: '0.85rem', color: '#64748B', margin: '0 0 1.25rem 0' }}>Authenticate and register your first GST invoice with Government IRN portal.</p>
                            <button 
                                type="button"
                                onClick={() => setIsInvoiceModalOpen(true)}
                                style={{ padding: '0.6rem 1.2rem', borderRadius: '10px', background: '#4338CA', color: 'white', border: 'none', fontWeight: '750', cursor: 'pointer', fontSize: '0.85rem' }}
                            >
                                + Generate e-Invoice
                            </button>
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                            {gstInvoicesList.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map(inv => (
                                <div key={inv.id} style={{ background: 'white', borderRadius: '12px', border: '1px solid #E2E8F0', padding: '1.25rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                                        <div>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                                                <span style={{ padding: '0.2rem 0.4rem', borderRadius: '6px', background: '#EFF6FF', color: '#1D4ED8', fontWeight: '800', fontSize: '0.75rem' }}>e-Invoice IRN Active</span>
                                                {inv.export_under_lut === 'true' && (
                                                    <span style={{ padding: '0.2rem 0.4rem', borderRadius: '6px', background: '#ECFDF5', color: '#047857', fontWeight: '800', fontSize: '0.75rem' }}>Export Under LUT: YES (GST 0%)</span>
                                                )}
                                            </div>
                                            <h3 style={{ fontSize: '1rem', fontWeight: '850', color: '#0F172A', marginTop: '0.4rem', margin: 0 }}>Invoice Ref: {inv.invoice_number}</h3>
                                        </div>
                                        <div 
                                            onClick={() => setSelectedQrInvoice(inv)}
                                            style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#F8FAFC', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1D4ED8', cursor: 'pointer' }}
                                            title="View QR Code & Invoice Details"
                                        >
                                            <QrCode size={18} />
                                        </div>
                                    </div>

                                    {inv.export_under_lut === 'true' && inv.lut_file_name && (
                                        <div style={{ marginBottom: '1rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem', background: '#F0FDF4', padding: '0.4rem 0.6rem', borderRadius: '8px', border: '1px solid #DCFCE7', color: '#15803D' }}>
                                            <span>📎</span>
                                            <span style={{ fontWeight: '700' }}>LUT Document Attached:</span>
                                            <a href={inv.lut_document_path} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', color: '#166534', fontWeight: '800', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '200px' }}>
                                                {inv.lut_file_name}
                                            </a>
                                        </div>
                                    )}

                                    <div className="text-xs text-gray-500 font-mono truncate" style={{ fontSize: '0.75rem', background: '#F8FAFC', padding: '0.5rem 0.75rem', borderRadius: '8px', color: '#64748B', fontFamily: 'monospace', wordBreak: 'break-all', marginBottom: '1rem', margin: 0 }}>
                                        <span className="font-semibold text-gray-700" style={{ fontWeight: '700', color: '#334155' }}>IRN: </span>
                                        {inv.irn || inv.govt_irn || inv.irn_hash || inv.irnNo || inv.ack_irn || inv.irn_number || "Pending / Not Generated"}
                                    </div>

                                    <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                                            <span style={{ fontSize: '0.8rem', color: '#64748B', fontWeight: '700' }}>Govt Tax Invoice Value:</span>
                                            <span style={{ fontSize: '1.15rem', fontWeight: '950', color: '#1D4ED8' }}>{formatCurrency(inv.taxable_value + inv.total_tax)}</span>
                                        </div>
                                        {confirmingGstDeleteId === inv.id ? (
                                            <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                                                <button 
                                                    type="button"
                                                    onClick={(e) => { e.stopPropagation(); deleteGstInvoiceMutation.mutate(inv.id); setConfirmingGstDeleteId(null); }} 
                                                    style={{ border: 'none', background: '#EF4444', color: 'white', padding: '0.3rem 0.6rem', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer', fontWeight: '800' }}
                                                >
                                                    Delete?
                                                </button>
                                                <button 
                                                    type="button"
                                                    onClick={(e) => { e.stopPropagation(); setConfirmingGstDeleteId(null); }} 
                                                    style={{ border: '1px solid #E2E8F0', background: 'white', color: '#64748B', padding: '0.3rem 0.6rem', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer' }}
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        ) : (
                                            <button 
                                                type="button"
                                                onClick={(e) => { e.stopPropagation(); setConfirmingGstDeleteId(inv.id); }}
                                                style={{ border: 'none', background: '#FEF2F2', color: '#EF4444', padding: '0.4rem', borderRadius: '8px', cursor: 'pointer' }}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            ) : activeMainTab === 'eway' ? (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto', paddingRight: '0.25rem' }}>
                    <div style={{ background: 'white', borderRadius: '12px', border: '1px solid #E2E8F0', padding: '1.25rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Government e-Way Bills Transport tracking</h3>
                            <button type="button" onClick={() => setIsEwayModalOpen(true)} style={{ padding: '0.45rem 1rem', borderRadius: '8px', background: '#1D4ED8', color: 'white', border: 'none', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem' }}>+ Dispatch New Bill</button>
                        </div>
                        <div style={{ border: '1px solid #E2E8F0', borderRadius: '10px', overflow: 'hidden' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                <thead style={{ background: '#F8FAFC' }}>
                                    <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                                        <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8' }}>e-Way Bill No</th>
                                        <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8' }}>Carrier Name</th>
                                        <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8' }}>Vehicle Registration No</th>
                                        <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8' }}>Distance (Kms)</th>
                                        <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8' }}>Source - Destination</th>
                                        <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8' }}>Status</th>
                                        <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8', textAlign: 'right' }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {ewaysList.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} style={{ padding: '2rem', textAlign: 'center', color: '#64748B', fontSize: '0.85rem' }}>
                                                No e-Way bills generated yet. Click "+ Dispatch New Bill" to generate one.
                                            </td>
                                        </tr>
                                    ) : (
                                        ewaysList.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((ew) => (
                                            <tr key={ew.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                <td className="font-mono font-semibold" style={{ padding: '0.6rem 1rem', fontSize: '0.85rem', color: '#0F172A' }}>
                                                    {ew.ewayBillNo || ew.eway_bill_no || ew.eway_bill_number || "—"}
                                                </td>
                                                <td style={{ padding: '0.6rem 1rem', fontWeight: '700', fontSize: '0.85rem' }}>
                                                    {ew.carrierName || ew.transporter_name || ew.carrier_name || "—"}
                                                </td>
                                                <td style={{ padding: '0.6rem 1rem', fontSize: '0.85rem', color: '#475569' }}>
                                                    {ew.vehicleNo || ew.vehicle_number || ew.vehicle_reg_no || "—"}
                                                </td>
                                                <td style={{ padding: '0.6rem 1rem', fontWeight: '800', fontSize: '0.85rem', color: '#1D4ED8' }}>
                                                    {ew.distance ? (String(ew.distance).includes("Kms") ? ew.distance : `${ew.distance} Kms`) : (ew.transport_distance ? `${ew.transport_distance} Kms` : "—")}
                                                </td>
                                                <td style={{ padding: '0.6rem 1rem', fontSize: '0.85rem', color: '#475569' }}>
                                                    {ew.sourceDestination || (ew.dispatch_location || ew.delivery_location ? `${ew.dispatch_location || ew.from_place || ""} → ${ew.delivery_destination || ew.delivery_location || ew.to_place || ""}` : "—") || "—"}
                                                </td>
                                                <td style={{ padding: '0.6rem 1rem' }}>
                                                    <span style={{ padding: '0.2rem 0.4rem', borderRadius: '6px', background: '#E6F4EA', color: '#137333', fontWeight: '800', fontSize: '0.75rem' }}>
                                                        {(ew.status || 'GENERATED').toUpperCase()}
                                                    </span>
                                                </td>
                                                <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'flex-end' }}>
                                                        {(ew.url || ew.print_url || ew.pdf_url) && (
                                                            <a 
                                                                href={getSafePdfUrl(ew.url || ew.print_url || ew.pdf_url)} 
                                                                target="_blank" 
                                                                rel="noopener noreferrer"
                                                                title="View Official Government PDF"
                                                                className="text-blue-600 hover:text-blue-800 p-1 rounded hover:bg-blue-50 transition inline-flex items-center"
                                                                style={{ 
                                                                    display: 'inline-flex', 
                                                                    alignItems: 'center', 
                                                                    justifyContent: 'center', 
                                                                    width: '28px', 
                                                                    height: '28px', 
                                                                    borderRadius: '8px', 
                                                                    background: '#EFF6FF', 
                                                                    color: '#1D4ED8', 
                                                                    border: '1px solid #BFDBFE',
                                                                    textDecoration: 'none',
                                                                    cursor: 'pointer'
                                                                }}
                                                            >
                                                                <Eye size={16} />
                                                            </a>
                                                        )}
                                                        {confirmingGstDeleteId === ew.id ? (
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                                                <button 
                                                                    type="button"
                                                                    onClick={(e) => { e.stopPropagation(); deleteGstInvoiceMutation.mutate(ew.id); setConfirmingGstDeleteId(null); }} 
                                                                    style={{ border: 'none', background: '#EF4444', color: 'white', padding: '0.25rem 0.45rem', borderRadius: '6px', fontSize: '0.72rem', cursor: 'pointer', fontWeight: '800' }}
                                                                >
                                                                    Delete
                                                                </button>
                                                                <button 
                                                                    type="button"
                                                                    onClick={(e) => { e.stopPropagation(); setConfirmingGstDeleteId(null); }} 
                                                                    style={{ border: '1px solid #E2E8F0', background: 'white', color: '#64748B', padding: '0.25rem 0.45rem', borderRadius: '6px', fontSize: '0.72rem', cursor: 'pointer', fontWeight: '600' }}
                                                                >
                                                                    No
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <button 
                                                                type="button"
                                                                onClick={(e) => { e.stopPropagation(); setConfirmingGstDeleteId(ew.id); }}
                                                                style={{ border: 'none', background: 'none', color: '#EF4444', cursor: 'pointer', padding: '0.25rem' }}
                                                                title="Delete Record"
                                                            >
                                                                <Trash2 size={15} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            ) : (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'white', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                {/* Search & Filter Bar */}
                <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC', gap: '0.75rem' }}>
                    {/* Search Input */}
                    <div style={{ position: 'relative', width: '260px', flexShrink: 0 }}>
                        <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                        <input 
                            type="text" 
                            placeholder="Search client or invoice #..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{ width: '100%', padding: '0.45rem 0.75rem 0.45rem 2.25rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontSize: '0.82rem' }}
                        />
                    </div>

                    {/* Right Side: Filters */}
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexShrink: 0 }}>
                        {activeMainTab === 'warranty' && (
                            <button 
                                onClick={() => { setReturnFormType('warranty'); setIsReturnModalOpen(true); }} 
                                style={{ padding: '0.5rem 1rem', background: 'linear-gradient(135deg, #10B981 0%, #047857 100%)', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                            >
                                + Log Warranty Claim
                            </button>
                        )}
                        <input 
                            type="date" 
                            value={dateFilter}
                            onChange={(e) => setDateFilter(e.target.value)}
                            style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontSize: '0.82rem', color: '#64748B' }}
                        />
                        <select 
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontSize: '0.82rem', color: '#64748B' }}
                        >
                            <option value="All">All Status</option>
                            {activeMainTab === 'orders' && (
                                <>
                                    <option value="Paid">Paid</option>
                                    <option value="Unpaid">Unpaid</option>
                                    <option value="Partially Paid">Partially Paid</option>
                                    <option value="Overdue">Overdue</option>
                                    <option value="Draft">Draft</option>
                                </>
                            )}
                            {(activeMainTab === 'sales_returns' || activeMainTab === 'purchase_returns') && (
                                <>
                                    <option value="Pending">Pending</option>
                                    <option value="Processed">Processed</option>
                                    <option value="Approved">Approved</option>
                                    <option value="Completed">Completed</option>
                                    <option value="Rejected">Rejected</option>
                                </>
                            )}
                            {activeMainTab === 'warranty' && (
                                <>
                                    <option value="Pending">Pending</option>
                                    <option value="Processed">Processed</option>
                                    <option value="In Progress">In Progress</option>
                                    <option value="Resolved">Resolved</option>
                                    <option value="Rejected">Rejected</option>
                                </>
                            )}
                        </select>
                        <button style={{ width: '32px', height: '32px', borderRadius: '8px', border: '1px solid #E2E8F0', background: 'white', color: '#64748B', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                            <Filter size={15} />
                        </button>
                        {activeMainTab === 'sales_returns' && (
                            <button 
                                onClick={() => { setReturnFormType('sales'); setIsReturnModalOpen(true); }} 
                                style={{ padding: '0.5rem 1rem', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', fontSize: '0.8rem' }}
                            >
                                + Create Sales Return
                            </button>
                        )}

                    </div>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', overflowX: 'auto', minHeight: 0 }}>
                    {/* Pending B2B Supplier Connection Banner */}
                    {activeMainTab === 'orders' && pendingB2BRequest && (
                        <div style={{
                            background: 'linear-gradient(135deg, #F0FDF4 0%, #DCFCE7 100%)',
                            border: '1.5px solid #86EFAC',
                            borderRadius: '16px',
                            padding: '1rem 1.25rem',
                            marginBottom: '1rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '0.75rem',
                            boxShadow: '0 4px 12px rgba(22, 163, 74, 0.08)'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#16A34A', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', flexShrink: 0 }}>
                                    <Globe size={20} />
                                </div>
                                <div>
                                    <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: '#14532D' }}>
                                        {pendingB2BRequest.text || pendingB2BRequest.message || `${pendingB2BRequest.senderName || 'A buyer'} is trying to add you as a supplier`}
                                    </h4>
                                    <p style={{ margin: '3px 0 0 0', fontSize: '0.78rem', color: '#166534' }}>
                                        Accept this request to receive their purchase orders directly into your system.
                                    </p>
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        try {
                                            await crmService.respondB2BConnection(pendingB2BRequest.connectionId || pendingB2BRequest.relatedTaskId, 'ACCEPT', pendingB2BRequest.senderId);
                                            alert('Connection accepted successfully! Purchase orders have been synchronized to your Orders List.');
                                            refetchInvoices();
                                            refetchNotifications();
                                        } catch (e) {
                                            alert(e.response?.data?.message || e.message || 'Failed to accept connection');
                                        }
                                    }}
                                    style={{
                                        background: '#16A34A',
                                        color: 'white',
                                        border: 'none',
                                        padding: '0.55rem 1.15rem',
                                        borderRadius: '10px',
                                        fontWeight: 800,
                                        fontSize: '0.82rem',
                                        cursor: 'pointer',
                                        boxShadow: '0 2px 6px rgba(22, 163, 74, 0.25)',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px'
                                    }}
                                >
                                    <Check size={16} /> Accept & Sync Orders
                                </button>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        try {
                                            await crmService.respondB2BConnection(pendingB2BRequest.connectionId || pendingB2BRequest.relatedTaskId, 'REJECT', pendingB2BRequest.senderId);
                                            refetchNotifications();
                                        } catch (e) {
                                            alert(e.response?.data?.message || e.message || 'Failed to decline connection');
                                        }
                                    }}
                                    style={{
                                        background: '#FFFFFF',
                                        color: '#64748B',
                                        border: '1px solid #CBD5E1',
                                        padding: '0.55rem 0.85rem',
                                        borderRadius: '10px',
                                        fontWeight: 700,
                                        fontSize: '0.82rem',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Decline
                                </button>
                            </div>
                        </div>
                    )}
                    {isLoading || isReturnsLoading ? (
                        <div style={{ padding: '4rem', display: 'flex', justifyContent: 'center' }}><Loader2 className="animate-spin" size={32} color="#BE185D" /></div>
                    ) : activeMainTab === 'sales_orders' ? (
                        <BusinessSalesOrders />
                    ) : activeMainTab === 'orders' ? (
                        <table className="table-fixed" style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <FilterableTableHead columns={[
        { key: 'invoice_number', label: 'Invoice', placeholder: 'e.g. INV-001', style: { width: '15%' } },
        { key: 'client_name', label: 'Client', placeholder: 'Name', style: { width: '20%' } },
        { key: 'due_date', label: 'Date / Due', placeholder: 'e.g. 2026-05', style: { width: '15%' } },
        { key: 'total_amount', label: 'Amount', placeholder: 'e.g. 5000', style: { width: '15%' } },
        { key: 'status', label: 'Status', placeholder: 'e.g. Paid', align: 'left', style: { width: '18%' } },
        { key: '_actions', label: 'Actions', noFilter: true, align: 'right', style: { width: '17%' } }
    ]} onFilterChange={setColFilters} />
                            <tbody>
                                {(() => {
                                    const safeFiltered = Array.isArray(filteredInvoices) ? filteredInvoices : [];
                                    return safeFiltered.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((inv) => (
                                    <tr key={inv.id} style={{ borderBottom: '1px solid #F8FAFC', transition: 'all 0.2s' }}>
                                        <td style={{ width: '15%', padding: '0.75rem 1.25rem', overflow: 'hidden' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                                                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#FCE7F3', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#BE185D', flexShrink: 0 }}>
                                                    <FileText size={16} />
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                                    <span style={{ fontWeight: '750', color: '#0F172A', fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inv.invoice_number}</span>
                                                    {Boolean(inv.invoice_type === 'POS' || inv.source === 'POS' || String(inv.invoice_number).toUpperCase().startsWith('POS') || String(inv.notes || '').toUpperCase().includes('POS')) && (
                                                        <span style={{ background: '#E0E7FF', color: '#3730A3', padding: '2px 6px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: '800', whiteSpace: 'nowrap', flexShrink: 0 }}>
                                                            Billed in POS
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ width: '20%', padding: '0.75rem 1.25rem', overflow: 'hidden' }}>
                                            <div style={{ minWidth: 0 }}>
                                                <p style={{ fontWeight: '700', color: '#0F172A', fontSize: '0.85rem', marginBottom: '0.1rem', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inv.client_name}</p>
                                                <span style={{ fontSize: '0.75rem', color: '#94A3B8', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inv.client_email}</span>
                                                <span style={{ fontSize: '0.7rem', color: '#059669', fontWeight: '750', display: 'block', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    Billed by: {inv.billed_by || inv.billedBy || inv.created_by || inv.cashier_name || 'Admin'}
                                                </span>
                                            </div>
                                        </td>
                                        <td style={{ width: '15%', padding: '0.75rem 1.25rem', overflow: 'hidden' }}>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: '#0F172A', fontWeight: '750', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                                                    <Calendar size={12} className="text-gray-400" />
                                                    <span>{inv.created_at ? new Date(inv.created_at).toISOString().split('T')[0] : (inv.date || inv.due_date || '—')}</span>
                                                </div>
                                                <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: '600', paddingLeft: '16px', whiteSpace: 'nowrap' }}>
                                                    Due: {inv.due_date || 'On Receipt'}
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ width: '15%', padding: '0.75rem 1.25rem', overflow: 'hidden' }}>
                                            <span style={{ fontSize: '0.9rem', fontWeight: '850', color: '#0F172A', whiteSpace: 'nowrap' }}>{formatCurrency(inv.amount || inv.total_amount)}</span>
                                        </td>
                                        <td style={{ width: '18%', padding: '0.75rem 1.25rem', textAlign: 'left', overflow: 'hidden' }}>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start', minWidth: 0 }}>
                                                <div style={{ 
                                                    display: 'inline-flex', alignItems: 'center', gap: '0.3rem', 
                                                    padding: '0.25rem 0.5rem', borderRadius: '6px',
                                                    background: Boolean(inv.invoice_type === 'POS' || inv.source === 'POS' || String(inv.invoice_number).toUpperCase().startsWith('POS') || String(inv.notes || '').toUpperCase().includes('POS')) ? '#E0E7FF' : (inv.status === 'Paid' ? '#D1FAE5' : (inv.status === 'Unpaid' ? '#FEE2E2' : '#FEF3C7')),
                                                    color: Boolean(inv.invoice_type === 'POS' || inv.source === 'POS' || String(inv.invoice_number).toUpperCase().startsWith('POS') || String(inv.notes || '').toUpperCase().includes('POS')) ? '#3730A3' : (inv.status === 'Paid' ? '#065F46' : (inv.status === 'Unpaid' ? '#991B1B' : '#92400E')),
                                                    fontSize: '0.75rem', fontWeight: '800', whiteSpace: 'nowrap'
                                                }}>
                                                    {Boolean(inv.invoice_type === 'POS' || inv.source === 'POS' || String(inv.invoice_number).toUpperCase().startsWith('POS') || String(inv.notes || '').toUpperCase().includes('POS')) ? <Store size={10} /> : (inv.status === 'Paid' ? <CheckCircle2 size={10} /> : (inv.status === 'Overdue' ? <AlertTriangle size={10} /> : <Clock size={10} />))}
                                                    {Boolean(inv.invoice_type === 'POS' || inv.source === 'POS' || String(inv.invoice_number).toUpperCase().startsWith('POS') || String(inv.notes || '').toUpperCase().includes('POS')) ? 'POS BILLED PRODUCT' : (inv.status ? inv.status.toUpperCase() : 'ACTIVE')}
                                                </div>

                                                {/* E-Invoice IRN Status Pill */}
                                                {(inv.Irn || inv.AckNo || inv.ack_no || inv.status === 'IRN Active') && (
                                                    <div 
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '5px',
                                                            padding: '3px 8px',
                                                            borderRadius: '999px',
                                                            background: '#ECFDF5',
                                                            border: '1.5px solid #10B981',
                                                            color: '#065F46',
                                                            fontSize: '0.7rem',
                                                            fontWeight: '850',
                                                            boxShadow: '0 1px 3px rgba(16, 185, 129, 0.15)',
                                                            cursor: 'pointer',
                                                            whiteSpace: 'nowrap'
                                                        }}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            const irnHash = inv.Irn || 'Verified';
                                                            navigator.clipboard.writeText(irnHash);
                                                            alert(`✅ IRN Active\n\nIRN Hash: ${irnHash}\nAck No: ${inv.AckNo || inv.ack_no || 'N/A'}\nAck Date: ${inv.AckDt || inv.ack_dt || 'N/A'}\n\n(Copied IRN to clipboard)`);
                                                        }}
                                                        title={`Click to copy IRN: ${inv.Irn || ''}\nAck No: ${inv.AckNo || inv.ack_no || ''}`}
                                                    >
                                                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10B981' }} />
                                                        <span>IRN Active</span>
                                                        {(inv.AckNo || inv.ack_no) && (
                                                            <span style={{ opacity: 0.85, fontWeight: '700', fontSize: '0.65rem' }}>
                                                                #{String(inv.AckNo || inv.ack_no).slice(-4)}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        <td style={{ width: '17%', padding: '0.75rem 1.25rem', textAlign: 'right' }}>
                                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.25rem', alignItems: 'center' }}>
                                                {(() => {
                                                    const currentBiz = (businessProfile?.data?.business_name || businessProfile?.business_name || '').toLowerCase();
                                                    const clientName = (inv.client_name || '').toLowerCase();
                                                    const isBuyer = Boolean(currentBiz && clientName && currentBiz === clientName);
                                                    const isSupplier = !isBuyer;
                                                    const isPos = Boolean(inv.invoice_type === 'POS' || inv.source === 'POS' || String(inv.invoice_number).toUpperCase().startsWith('POS') || String(inv.notes || '').toUpperCase().includes('POS'));

                                                    return !isPos && isSupplier && (inv.notes?.includes('Source: Purchase Invoice') || inv.invoice_type === 'B2B' || inv.invoice_number?.includes('PO')) && (
                                                        <button 
                                                            onClick={() => handleOpenSupplierView(inv)} 
                                                            title="Supplier View (Confirm Order)" 
                                                            style={{ 
                                                                padding: '0.25rem 0.6rem', borderRadius: '6px', 
                                                                border: '1px solid #BFDBFE', background: '#EFF6FF', color: '#1D4ED8', 
                                                                fontWeight: '800', fontSize: '0.75rem', cursor: 'pointer', 
                                                                display: 'inline-flex', alignItems: 'center', gap: '0.35rem' 
                                                            }}
                                                        >
                                                            <Globe size={12} /> Supplier View
                                                        </button>
                                                    );
                                                })()}
                                                <button onClick={() => handleViewHistory(inv)} title="Invoice Audit Trail" style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', color: '#4F46E5', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><History size={14} /></button>
                                                <button onClick={() => handleSendReminder(inv)} title="WhatsApp Reminder" style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', color: '#0D9488', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Share2 size={14} /></button>
                                                <button onClick={() => handlePrint(inv)} title="Print Invoice" style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', color: '#BE185D', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Printer size={14} /></button>
                                                <button onClick={() => handleExchangeInvoice(inv)} title="Exchange / Replace Items" style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #FDE68A', background: '#FEF3C7', color: '#92400E', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><RotateCcw size={14} /></button>
                                                <button onClick={(e) => { e.stopPropagation(); handleOpenEwayModalForInvoice(inv); }} title="Generate e-Way Bill for Invoice" style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Truck size={14} /></button>
                                                <button onClick={() => handleEdit(inv)} style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', color: '#64748B', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Edit2 size={14} /></button>
                                                <button onClick={() => handleDelete(inv.id)} style={{ width: '28px', height: '28px', borderRadius: '6px', border: '1px solid #FEE2E2', background: 'white', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><Trash2 size={14} /></button>
                                            </div>
                                        </td>
                                    </tr>
                                    ));
                                })()}
                            </tbody>
                        </table>
                    ) : activeMainTab === 'sales_returns' ? (
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <FilterableTableHead columns={[
                                { key: 'return_number', label: 'Return Ref #' },
                                { key: 'customer_name', label: 'Customer / Client' },
                                { key: 'invoice_number', label: 'Original Invoice' },
                                { key: 'date', label: 'Return Date', placeholder: 'YYYY-MM-DD' },
                                { key: 'amount', label: 'Amount' },
                                { key: 'status', label: 'Status' },
                                { key: 'actions', label: 'Actions', noFilter: true, align: 'right' }
                            ]} onFilterChange={setColFilters} />
                            <tbody>
                                {salesReturnsList.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} style={{ padding: '3rem', textAlign: 'center', color: '#94A3B8' }}>
                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                                                <RotateCcw size={32} opacity={0.4} />
                                                <p style={{ margin: 0, fontWeight: '700', fontSize: '0.9rem', color: '#475569' }}>No Customer Sales Returns Found</p>
                                                <span style={{ fontSize: '0.8rem' }}>Log sales returns and customer refund requests directly from invoices.</span>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    salesReturnsList.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((ret) => (
                                        <tr key={ret.id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                            <td style={{ padding: '0.75rem 1.25rem', fontWeight: '800', color: '#BE185D' }}>{ret.return_number || `RET-${ret.id}`}</td>
                                            <td style={{ padding: '0.75rem 1.25rem', fontWeight: '700', color: '#0F172A' }}>{ret.client_name || ret.customer_name || 'Customer'}</td>
                                            <td style={{ padding: '0.75rem 1.25rem', color: '#64748B', fontFamily: 'monospace' }}>{ret.invoice_number || 'POS / Direct'}</td>
                                            <td style={{ padding: '0.75rem 1.25rem', color: '#64748B', fontSize: '0.8rem' }}>{ret.created_at ? new Date(ret.created_at).toLocaleDateString() : 'Today'}</td>
                                            <td style={{ padding: '0.75rem 1.25rem', fontWeight: '850', color: '#0F172A' }}>{formatCurrency(ret.total_amount || ret.amount || 0)}</td>
                                            <td style={{ padding: '0.75rem 1.25rem' }}>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                                                    <span style={{ 
                                                        padding: '0.2rem 0.5rem', 
                                                        borderRadius: '6px', 
                                                        fontSize: '0.7rem', 
                                                        fontWeight: '800', 
                                                        background: (ret.status?.toLowerCase() === 'approved' || ret.status?.toLowerCase() === 'completed' || ret.status?.toLowerCase() === 'done') ? '#D1FAE5' : ret.status?.toLowerCase() === 'rejected' ? '#FEE2E2' : '#FEF3C7', 
                                                        color: (ret.status?.toLowerCase() === 'approved' || ret.status?.toLowerCase() === 'completed' || ret.status?.toLowerCase() === 'done') ? '#065F46' : ret.status?.toLowerCase() === 'rejected' ? '#991B1B' : '#92400E' 
                                                    }}>
                                                        {((ret.status?.toLowerCase() === 'done' || ret.status?.toLowerCase() === 'completed') ? 'COMPLETED' : (ret.status || 'PROCESSED')).toUpperCase()}
                                                    </span>
                                                    {!isStarterPlan && (ret.warehouse_id || ret.warehouse_name ? (
                                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: '#047857', fontWeight: '750', background: '#ECFDF5', padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid #A7F3D0' }}>
                                                            <Warehouse size={11} />
                                                            <span>Assigned: {ret.warehouse_name || ret.warehouse_id}</span>
                                                        </div>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setMoveWarehouseModalReturn(ret);
                                                                setSelectedWarehouseForMove('');
                                                            }}
                                                            style={{
                                                                background: 'none',
                                                                border: 'none',
                                                                padding: 0,
                                                                color: '#2563EB',
                                                                fontSize: '0.72rem',
                                                                fontWeight: '800',
                                                                cursor: 'pointer',
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '3px',
                                                                textDecoration: 'underline'
                                                            }}
                                                        >
                                                            <Warehouse size={11} /> Move to Warehouse
                                                        </button>
                                                    ))}
                                                </div>
                                            </td>
                                            <td style={{ padding: '0.75rem 1.25rem', textAlign: 'right' }}>
                                                <button onClick={() => alert(`Sales Return #${ret.return_number || ret.id}\nClient: ${ret.client_name || 'Customer'}\nAmount: ₹${ret.total_amount || 0}`)} style={{ padding: '0.25rem 0.6rem', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}>View Details</button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>

                    ) : (
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <FilterableTableHead columns={[
                                { key: 'claim_number', label: 'Claim Ref #' },
                                { key: 'product_name', label: 'Product / Item' },
                                { key: 'customer_name', label: 'Customer / Supplier' },
                                { key: 'serial_number', label: 'Serial / IMEI' },
                                { key: 'claim_type', label: 'Claim Type' },
                                { key: 'status', label: 'Status' },
                                { key: 'period', label: 'Period' },
                                { key: 'actions', label: 'Actions', noFilter: true, align: 'right' }
                            ]} onFilterChange={setColFilters} />
                            <tbody>
                                {warrantyClaimsList.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: '#94A3B8' }}>
                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                                                <ShieldCheck size={32} opacity={0.4} />
                                                <p style={{ margin: 0, fontWeight: '700', fontSize: '0.9rem', color: '#475569' }}>No Warranty & Replacement Claims Found</p>
                                                <span style={{ fontSize: '0.8rem' }}>Log product replacement claims, repairs, and vendor warranty tickets.</span>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    warrantyClaimsList.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((claim) => {
                                        const claimRef = claim.claim_number || claim.return_number || claim.invoice_number || claim.invoice_id || `CLM-${claim.id}`;
                                        const isRet = String(claimRef).trim().toUpperCase().startsWith('RET-');
                                        const isDone = String(claim.status).toLowerCase() === 'done' || String(claim.status).toLowerCase() === 'completed';
                                        const isPending = String(claim.status).toLowerCase() === 'pending';

                                        let badgeBg = '#D1FAE5';
                                        let badgeColor = '#047857';
                                        let statusText = (claim.status || 'Active').toUpperCase();

                                        if (isPending) {
                                            badgeBg = '#FEF3C7';
                                            badgeColor = '#92400E';
                                            statusText = 'PENDING';
                                        } else if (isDone) {
                                            badgeBg = '#D1FAE5';
                                            badgeColor = '#047857';
                                            statusText = 'DONE';
                                        }

                                        return (
                                            <tr key={claim.id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                                <td style={{ padding: '0.75rem 1.25rem', fontWeight: '800', color: isRet ? '#BE185D' : '#059669' }}>{claimRef}</td>
                                                <td style={{ padding: '0.75rem 1.25rem', fontWeight: '700', color: '#0F172A' }}>{claim.product_name || claim.item_name || 'Product'}</td>
                                                <td style={{ padding: '0.75rem 1.25rem', color: '#64748B' }}>{claim.client_name || claim.customer_name || claim.supplier_name || 'Customer'}</td>
                                                <td style={{ padding: '0.75rem 1.25rem', color: '#64748B', fontFamily: 'monospace', fontSize: '0.8rem' }}>{claim.serial_number || claim.imei || 'N/A'}</td>
                                                <td style={{ padding: '0.75rem 1.25rem', fontWeight: '700', color: '#475569' }}>{claim.claim_type || 'Warranty Tracking'}</td>
                                                <td style={{ padding: '0.75rem 1.25rem' }}>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                                                        <span style={{ padding: '0.2rem 0.5rem', borderRadius: '6px', fontSize: '0.7rem', fontWeight: '800', background: badgeBg, color: badgeColor }}>
                                                            {statusText}
                                                        </span>
                                                        {(claim.warehouse_name || claim.warehouse_id) && (
                                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.68rem', color: '#047857', fontWeight: '750', background: '#ECFDF5', padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid #A7F3D0' }}>
                                                                <Warehouse size={11} />
                                                                <span>Assigned: {claim.warehouse_name || claim.warehouse_id}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                                <td style={{ padding: '0.75rem 1.25rem', fontWeight: '700', color: '#475569', fontSize: '0.82rem' }}>
                                                    {claim.warranty_period || claim.period || (claim.reason_code && claim.reason_code.includes('Warranty Period:') ? claim.reason_code.split('Warranty Period:')[1].split('(')[0].trim() : '3 Years')}
                                                </td>
                                                <td style={{ padding: '0.75rem 1.25rem', textAlign: 'right' }}>
                                                    {isRet ? (
                                                        <button 
                                                            onClick={() => {
                                                                setMoveWarehouseModalReturn(claim);
                                                                setSelectedWarehouseForMove('');
                                                            }} 
                                                            style={{ padding: '0.25rem 0.6rem', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}
                                                        >
                                                            Manage Claim
                                                        </button>
                                                    ) : (
                                                        <button 
                                                            onClick={() => setSelectedClmDetail(claim)} 
                                                            style={{ padding: '0.25rem 0.6rem', borderRadius: '6px', border: '1px solid #E2E8F0', background: 'white', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}
                                                        >
                                                            View Detail
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
            )}
                </>
            )}

            {/* Inline Add Product to Inventory Modal */}
            {isInlineProductModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1150, backdropFilter: 'blur(6px)', padding: '1rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '520px', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '850', color: '#0F172A' }}>Add Product to Inventory</h3>
                            <button type="button" onClick={() => setIsInlineProductModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.35rem', borderRadius: '8px', cursor: 'pointer' }}><X size={16} /></button>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                            <div style={{ gridColumn: 'span 2' }}>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>PRODUCT NAME *</label>
                                <input type="text" value={inlineProductForm.name} onChange={(e) => setInlineProductForm({ ...inlineProductForm, name: e.target.value })} style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>HSN / SAC</label>
                                <input type="text" value={inlineProductForm.hsn_code} onChange={(e) => setInlineProductForm({ ...inlineProductForm, hsn_code: e.target.value })} style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>UNIT</label>
                                <select value={inlineProductForm.primary_unit} onChange={(e) => setInlineProductForm({ ...inlineProductForm, primary_unit: e.target.value })} style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', background: 'white' }}>
                                    {(dropdownOptions.units || DEFAULT_DROPDOWNS.units).map((u, i) => <option key={i} value={u}>{u}</option>)}
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>SELLING PRICE ({currency.symbol}) *</label>
                                <input type="number" min="0" value={inlineProductForm.selling_price} onChange={(e) => setInlineProductForm({ ...inlineProductForm, selling_price: e.target.value })} style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>OPENING STOCK</label>
                                <input type="number" min="0" value={inlineProductForm.quantity} onChange={(e) => setInlineProductForm({ ...inlineProductForm, quantity: e.target.value })} style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>GST %</label>
                                <select value={inlineProductForm.gst_percentage} onChange={(e) => setInlineProductForm({ ...inlineProductForm, gst_percentage: parseFloat(e.target.value) || 0 })} style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', background: 'white' }}>
                                    {(dropdownOptions.gstRates || DEFAULT_DROPDOWNS.gstRates).map((g, i) => {
                                        const r = parseFloat(g.replace(/[^0-9.]/g, '')) || 0;
                                        return <option key={i} value={r}>{g}</option>;
                                    })}
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>SKU (OPTIONAL)</label>
                                <input type="text" value={inlineProductForm.sku} onChange={(e) => setInlineProductForm({ ...inlineProductForm, sku: e.target.value })} style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }} />
                            </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '1.25rem' }}>
                            <button type="button" onClick={() => setIsInlineProductModalOpen(false)} style={{ padding: '0.55rem 1rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: 'white', fontWeight: '700', cursor: 'pointer' }}>Cancel</button>
                            <button
                                type="button"
                                onClick={async () => {
                                    if (!inlineProductForm.name?.trim()) {
                                        alert('Please enter a product name.');
                                        return;
                                    }
                                    try {
                                        const created = await productsService.createProduct({
                                            name: inlineProductForm.name.trim(),
                                            product_name: inlineProductForm.name.trim(),
                                            sku: inlineProductForm.sku || `SKU-${Date.now().toString().slice(-5)}`,
                                            hsn_code: inlineProductForm.hsn_code || '',
                                            selling_price: parseFloat(inlineProductForm.selling_price) || 0,
                                            price: parseFloat(inlineProductForm.selling_price) || 0,
                                            purchase_price: parseFloat(inlineProductForm.purchase_price) || 0,
                                            gst_percentage: parseFloat(inlineProductForm.gst_percentage) || 0,
                                            primary_unit: inlineProductForm.primary_unit || 'Pcs',
                                            quantity: parseFloat(inlineProductForm.quantity) || 0
                                        });
                                        queryClient.invalidateQueries(['products']);
                                        const newProd = created?.data || created;
                                        const newItem = {
                                            description: newProd?.name || inlineProductForm.name.trim(),
                                            product_id: newProd?.id || null,
                                            inventory_id: null,
                                            quantity: 1,
                                            free_quantity: 0,
                                            price: parseFloat(inlineProductForm.selling_price) || 0,
                                            tax_rate: parseFloat(inlineProductForm.gst_percentage) || 0,
                                            unit: inlineProductForm.primary_unit || 'Pcs',
                                            hsn_code: inlineProductForm.hsn_code || '',
                                            discount_percent: 0,
                                            discount_amount: 0,
                                            available_stock: parseFloat(inlineProductForm.quantity) || 0,
                                            total: parseFloat(inlineProductForm.selling_price) || 0
                                        };
                                        const nextItems = [...formData.items];
                                        if (inlineProductTargetIdx !== null && nextItems[inlineProductTargetIdx]) {
                                            nextItems[inlineProductTargetIdx] = { ...nextItems[inlineProductTargetIdx], ...newItem };
                                        } else {
                                            nextItems.push(newItem);
                                        }
                                        const totals = calculateTotals(nextItems.filter(it => it.description), formData.tax_type, formData);
                                        setFormData({ ...formData, items: nextItems.filter(it => it.description), ...totals });
                                        setIsInlineProductModalOpen(false);
                                    } catch (err) {
                                        alert(err?.response?.data?.message || err?.message || 'Failed to add product to inventory.');
                                    }
                                }}
                                style={{ padding: '0.55rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0F766E', color: 'white', fontWeight: '800', cursor: 'pointer' }}
                            >
                                Save & Add to Bill
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Invoice Settings Modal */}
            {isSettingsModalOpen && localDropdowns && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(8px)', overflowY: 'auto', padding: '1rem' }}>
                    <div style={{ 
                        background: 'white', 
                        width: '100%',
                        maxWidth: '850px', 
                        borderRadius: '20px', 
                        padding: '2rem', 
                        boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', 
                        maxHeight: '90vh', 
                        overflow: 'hidden', 
                        display: 'flex', 
                        flexDirection: 'column' 
                    }}>
                        {/* Modal Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '1.25rem', borderBottom: '1px solid #F1F5F9', marginBottom: '1.5rem' }}>
                            <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Invoice Settings</h2>
                            <button onClick={() => setIsSettingsModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.4rem', borderRadius: '8px', cursor: 'pointer', display: 'flex' }}><X size={18} /></button>
                        </div>

                        {/* Modal Body: Toggles, Editable Headings, & Dropdown Options */}
                        <div style={{ flex: 1, overflowY: 'auto', paddingRight: '0.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            {localUiPrefs && (() => {
                                const detectedAttrKeys = Array.from(new Set(
                                    (catalogProducts || []).flatMap(p => {
                                        let attrs = [];
                                        if (Array.isArray(p.attributes)) attrs = p.attributes;
                                        else if (typeof p.attributes === 'string' && p.attributes.trim()) {
                                            try { attrs = JSON.parse(p.attributes); } catch {}
                                        }
                                        return (attrs || []).map(a => String(a?.key || '').trim()).filter(Boolean);
                                    })
                                ));
                                const toggleItems = [
                                    { key: 'showSalesperson', label: 'Salesperson Name' },
                                    { key: 'showPlaceOfSupply', label: 'Place of Supply' },
                                    { key: 'showOverallDiscount', label: 'Overall Discount' },
                                    { key: 'showProductDiscount', label: 'Product Discount' },
                                    { key: 'enableEwayBill', label: 'E-Way Bill Enable / Disable' },
                                    { key: 'showOverallGst', label: 'Overall GST' },
                                    { key: 'showProductGst', label: 'Product GST' },
                                    { key: 'showAdditionalCharges', label: 'Additional Charges (Delivery, Packaging)' },
                                    { key: 'showAddProductInline', label: 'Inline Add Product Button' },
                                    { key: 'showExpiryMfg', label: 'Expiry & MFG Date (Medical Shop)' },
                                    { key: 'showReturnValidity', label: 'Return Validity Date (Textile Shop)' },
                                    { key: 'showOfferFreeQty', label: 'Offer: 1+1 / Buy 2 Get 1 Free Qty' },
                                    { key: 'showTime', label: 'Invoice Time' },
                                    { key: 'showSizeColour', label: 'Size & Colour (Textile Shop)' }
                                ];
                                return (
                                    <>
                                        <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '1rem' }}>
                                            <h4 style={{ fontSize: '0.82rem', fontWeight: '850', color: '#0F172A', margin: '0 0 0.75rem 0', textTransform: 'uppercase' }}>Invoice Field &amp; Feature Toggles</h4>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.6rem' }}>
                                                {toggleItems.map(t => (
                                                    <label key={t.key} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'white', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #E2E8F0', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '700', color: '#334155' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={Boolean(localUiPrefs[t.key])}
                                                            onChange={(e) => setLocalUiPrefs(prev => ({ ...prev, [t.key]: e.target.checked }))}
                                                            style={{ accentColor: '#1B6B3A', width: '15px', height: '15px' }}
                                                        />
                                                        <span>{t.label}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>

                                        <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '1rem' }}>
                                            <h4 style={{ fontSize: '0.82rem', fontWeight: '850', color: '#0F172A', margin: '0 0 0.75rem 0', textTransform: 'uppercase' }}>Edit Invoice Items Headings</h4>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.6rem' }}>
                                                {Object.entries(localUiPrefs.itemHeadings || {}).map(([hKey, hVal]) => (
                                                    <div key={hKey}>
                                                        <label style={{ display: 'block', fontSize: '0.66rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', marginBottom: '2px' }}>{hKey}</label>
                                                        <input
                                                            type="text"
                                                            value={hVal}
                                                            onChange={(e) => setLocalUiPrefs(prev => ({
                                                                ...prev,
                                                                itemHeadings: { ...(prev.itemHeadings || {}), [hKey]: e.target.value }
                                                            }))}
                                                            style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.78rem', fontWeight: '700', boxSizing: 'border-box' }}
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                            {detectedAttrKeys.length > 0 && (
                                                <div style={{ marginTop: '0.85rem', paddingTop: '0.75rem', borderTop: '1px dashed #CBD5E1' }}>
                                                    <div style={{ fontSize: '0.72rem', fontWeight: '800', color: '#4338CA', marginBottom: '0.45rem', textTransform: 'uppercase' }}>Product Custom Attributes (Synced from Products)</div>
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                                        {detectedAttrKeys.map(attrKey => {
                                                            const activeAttrs = localUiPrefs.enabledProductAttributes || [];
                                                            const isEnabled = activeAttrs.includes(attrKey);
                                                            return (
                                                                <label key={attrKey} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.35rem 0.65rem', borderRadius: '8px', border: '1px solid #C7D2FE', background: isEnabled ? '#EEF2FF' : 'white', fontSize: '0.75rem', fontWeight: '700', color: '#312E81', cursor: 'pointer' }}>
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isEnabled}
                                                                        onChange={(e) => setLocalUiPrefs(prev => {
                                                                            const curr = prev.enabledProductAttributes || [];
                                                                            return {
                                                                                ...prev,
                                                                                enabledProductAttributes: e.target.checked
                                                                                    ? [...curr, attrKey]
                                                                                    : curr.filter(k => k !== attrKey)
                                                                            };
                                                                        })}
                                                                    />
                                                                    {attrKey}
                                                                </label>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </>
                                );
                            })()}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '1.25rem' }}>
                                {[
                                    { key: 'invoiceTypes', title: 'Invoice Type' },
                                    { key: 'invoiceStatuses', title: 'Invoice Status' },
                                    { key: 'paymentModes', title: 'Payment Mode' },
                                    { key: 'terms', title: 'Terms' },
                                    { key: 'units', title: 'Units' },
                                    { key: 'gstRates', title: 'GST %' },
                                    { key: 'discountTypes', title: 'Discount Types' }
                                ].map((sec) => (
                                    <div key={sec.key} style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                            <h4 style={{ fontSize: '0.8rem', fontWeight: '800', color: '#1E293B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{sec.title}</h4>
                                            <button 
                                                type="button" 
                                                onClick={() => handleSettingsOptionAdd(sec.key)} 
                                                style={{ display: 'flex', alignItems: 'center', gap: '2px', fontSize: '0.75rem', fontWeight: '800', color: '#BE185D', border: 'none', background: 'transparent', cursor: 'pointer' }}
                                            >
                                                <Plus size={12} /> Add
                                            </button>
                                        </div>
                                        <div style={{ flex: 1, maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                            {localDropdowns[sec.key]?.length === 0 ? (
                                                <div style={{ fontSize: '0.75rem', color: '#94A3B8', fontStyle: 'italic', padding: '0.5rem', textAlign: 'center' }}>No options configured</div>
                                            ) : (
                                                localDropdowns[sec.key]?.map((val, idx) => (
                                                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.4rem 0.6rem', background: 'white', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                                        <span style={{ fontSize: '0.8rem', fontWeight: '600', color: '#334155', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '140px' }}>{val}</span>
                                                        <div style={{ display: 'flex', gap: '2px' }}>
                                                            <button type="button" onClick={() => handleSettingsOptionEdit(sec.key, idx)} style={{ padding: '0.2rem', color: '#64748B', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex' }}><Edit2 size={12} /></button>
                                                            <button type="button" onClick={() => handleSettingsOptionDelete(sec.key, idx)} style={{ padding: '0.2rem', color: '#EF4444', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex' }}><Trash2 size={12} /></button>
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid #F1F5F9', paddingTop: '1.25rem', marginTop: '1.5rem' }}>
                            <button 
                                type="button" 
                                onClick={() => setIsSettingsModalOpen(false)} 
                                style={{ border: '1px solid #E2E8F0', background: 'white', color: '#64748B', padding: '0.5rem 1rem', borderRadius: '8px', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer' }}
                            >
                                Cancel
                            </button>
                            <button 
                                type="button" 
                                onClick={handleSaveChanges} 
                                disabled={updateSettingsMutation.isPending}
                                style={{ background: 'linear-gradient(135deg, #BE185D 0%, #9D174D 100%)', color: 'white', border: 'none', padding: '0.5rem 1rem', borderRadius: '8px', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer', opacity: updateSettingsMutation.isPending ? 0.6 : 1 }}
                            >
                                {updateSettingsMutation.isPending ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Print Friendly Template */}
            {isPrinting && printData && (
                <div id="invoice-print-area" className="print-only" style={{ padding: '0', width: '100%', maxWidth: '100%', color: '#000', background: '#fff', minHeight: '100vh', boxSizing: 'border-box' }}>
                    {/* 
                        DYNAMIC 10+ TEMPLATE SYSTEM
                        Modular architecture powered by InvoiceTemplates Component Library
                    */}
                    <InvoiceTemplates.Renderer 
                        type={activeTemplate} 
                        data={printData} 
                        business={businessProfile?.data || businessProfile || {}} 
                        config={customConfig}
                    />

                    {/* Global Bottom Legal (Appended outside template specifically if needed, already in some templates) */}
                    {['standard', 'modern'].includes(activeTemplate) && (
                        <div style={{ marginTop: '80px', borderTop: '1px solid #E2E8F0', paddingTop: '20px', textAlign: 'center' }}>
                            <p style={{ fontSize: '12px', fontWeight: '700', color: '#0F172A', marginBottom: '4px' }}>Thank you for your business!</p>
                            <p style={{ fontSize: '11px', color: '#64748B' }}>This is a digitally generated invoice and does not require a physical signature.</p>
                        </div>
                    )}
                </div>
            )}

            {/* Template Selector Gallery Modal */}
            {isTemplatesModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '1100px', borderRadius: '20px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', overflow: 'hidden', border: '1px solid #E2E8F0' }}>
                        <div style={{ padding: '1.25rem 1.5rem', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <h3 style={{ fontSize: '1.1rem', fontWeight: '900', color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <LayoutTemplate size={20} color="#BE185D" />
                                    Choose Invoice Template
                                </h3>
                                <p style={{ fontSize: '0.85rem', color: '#64748B', marginTop: '0.1rem', margin: 0 }}>Select the visual design for generated PDF and physical prints. Select one of 11 unique layouts.</p>
                            </div>
                            <button onClick={() => setIsTemplatesModalOpen(false)} style={{ background: 'transparent', border: 'none', color: '#64748B', cursor: 'pointer' }}>
                                <X size={18} />
                            </button>
                        </div>
                        
                        <div className="template-selector-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', height: '65vh', overflow: 'hidden' }}>
                            {/* Left: Selector Grid */}
                            <div className="template-selector-left" style={{ 
                                padding: '1.5rem', 
                                display: 'grid', 
                                gridTemplateColumns: 'repeat(2, 1fr)', 
                                gap: '1.25rem', 
                                overflowY: 'scroll', 
                                height: '100%',
                                maxHeight: '100%',
                                background: '#F1F5F9', 
                                borderRight: '1px solid #E2E8F0' 
                            }}>
                                {[
                                    { id: 'premium_corporate', name: 'Premium Corporate', desc: 'Sleek Navy Enterprise', color: '#1E3A8A', bg: '#DBEAFE' },
                                    { id: 'creative_agency', name: 'Bold Amethyst', desc: 'Creative Digital Studio', color: '#6D28D9', bg: '#F5F3FF' },
                                    { id: 'emerald_clean', name: 'Emerald Eco-Mint', desc: 'Organic Minimal Luxe', color: '#047857', bg: '#ECFDF5' },
                                    { id: 'standard', name: 'Executive Standard', desc: 'Clean Compliance', color: '#BE185D', bg: '#FCE7F3' },
                                    { id: 'modern', name: 'Modern Pro', desc: 'Minimalist Sans-Serif', color: '#10B981', bg: '#D1FAE5' },
                                    { id: 'minimal', name: 'Master Box Grid', desc: 'Heavy Accounting', color: '#000000', bg: '#F1F5F9' },
                                    { id: 'elegant_dark', name: 'Pro Accent Top', desc: 'Luxury Color Block', color: '#F59E0B', bg: '#FEF3C7' },
                                    { id: 'compact_retail', name: 'Thermal Receipt (POS)', desc: '80mm Small Roll Printing', color: '#4B5563', bg: '#E5E7EB' },
                                    { id: 'retro_mono', name: 'Global Classic', desc: 'Standard B2B Statement', color: '#059669', bg: '#D1FAE5' },
                                    { id: 'executive', name: 'Legal Traditional', desc: 'Formal Dual-Rule', color: '#111827', bg: '#F3F4F6' },
                                    { id: 'service_pro', name: 'Dynamic Hybrid', desc: 'Modern SaaS Style', color: '#2563EB', bg: '#DBEAFE' },
                                    { id: 'custom', name: 'Build Your Own', desc: 'Launch Builder Modal', color: customConfig.accentColor, bg: '#FDF2F8' }
                                ].map((tmpl) => (
                                    <div 
                                        key={tmpl.id}
                                        onClick={() => {
                                            setActiveTemplate(tmpl.id);
                                            if (tmpl.id === 'custom') {
                                                setIsCustomizerModalOpen(true);
                                            }
                                        }}
                                        style={{ 
                                            cursor: 'pointer', 
                                            border: activeTemplate === tmpl.id ? `2px solid ${tmpl.color}` : '1px solid #E2E8F0', 
                                            borderRadius: '12px', padding: '0.5rem', 
                                            background: 'white',
                                            transform: activeTemplate === tmpl.id ? 'scale(1.02)' : 'scale(1)',
                                            boxShadow: activeTemplate === tmpl.id ? '0 10px 15px -3px rgba(0,0,0,0.1)' : 'none',
                                            transition: 'all 0.2s ease'
                                        }}
                                    >
                                        <div style={{ 
                                            height: '100px', background: 'white', borderRadius: '8px', 
                                            boxShadow: 'inset 0 0 10px rgba(0,0,0,0.05)', overflow: 'hidden', 
                                            position: 'relative', padding: '8px', border: activeTemplate === tmpl.id ? `1px solid ${tmpl.color}20` : '1px solid #F1F5F9'
                                        }}>
                                            {/* Render mini abstract SVG / Div representation placeholders */}
                                            <div style={{ width: '100%', height: '100%', opacity: 0.7, position: 'relative' }}>
                                                {tmpl.id === 'premium_corporate' && (
                                                    <div><div style={{height: '4px', width: '100%', background: tmpl.color}}></div><div style={{height: '25px', width: '40%', background: '#eee', margin: '10px 0', borderLeft: `4px solid ${tmpl.color}`}}></div><div style={{height:'35px', width: '100%', background: '#fafafa'}}></div></div>
                                                )}
                                                {tmpl.id === 'creative_agency' && (
                                                    <div style={{ background: '#fff', height: '90px' }}>
                                                        <div style={{ height: '4px', width: '100%', background: 'linear-gradient(90deg, #6D28D9, #D946EF)' }}></div>
                                                        <div style={{ height: '18px', width: '55%', background: '#FAF5FF', margin: '8px 0', border: '1px dashed #E9D5FF', borderRadius: '4px' }}></div>
                                                        <div style={{ height: '35px', background: '#FAF5FF', borderRadius: '6px', borderLeft: `3px solid #6D28D9` }}></div>
                                                    </div>
                                                )}
                                                {tmpl.id === 'emerald_clean' && (
                                                    <div style={{ background: '#fff', height: '90px' }}>
                                                        <div style={{ display: 'flex', gap: '2px', height: '4px' }}><div style={{ flex: 3, background: '#047857' }} /><div style={{ flex: 1, background: '#064E3B' }} /></div>
                                                        <div style={{ height: '22px', borderTop: '1px solid #E2E8F0', borderBottom: '1px solid #E2E8F0', margin: '8px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}><div style={{ height: '6px', width: '30%', background: '#047857' }}></div><div style={{ height: '6px', width: '20%', background: '#064E3B' }}></div></div>
                                                        <div style={{ height: '30px', background: '#ECFDF5', borderLeft: '3px solid #047857' }}></div>
                                                    </div>
                                                )}
                                                {tmpl.id === 'standard' && (
                                                    <div><div style={{height: '6px', width: '40%', background: tmpl.color, marginBottom: '5px'}}></div><div style={{display:'flex', gap: '2px'}}><div style={{height:'20px', flex:1, background:tmpl.bg}}></div><div style={{height:'20px', flex:1, background:tmpl.bg}}></div></div><div style={{height:'30px', width: '100%', background: '#f1f1f1', marginTop: '5px'}}></div></div>
                                                )}
                                                {tmpl.id === 'modern' && (
                                                    <div><div style={{height: '2px', width: '100%', background: tmpl.color}}></div><div style={{height: '20px', width: '30%', background: '#eee', margin: '8px 0'}}></div><div style={{height: '40px', background: '#fcfcfc', border: '1px solid #eee'}}></div></div>
                                                )}
                                                {tmpl.id === 'minimal' && (
                                                    <div style={{border: '1px solid #000', height: '90px'}}><div style={{height: '15px', borderBottom: '1px solid #000'}}></div><div style={{height: '15px', borderBottom: '1px solid #000', display:'flex'}}><div style={{flex:1, borderRight: '1px solid #000'}}></div><div style={{flex:1}}></div></div><div style={{height: '40px'}}></div></div>
                                                )}
                                                {tmpl.id === 'elegant_dark' && (
                                                    <div style={{background: '#fff'}}><div style={{height: '30px', background: '#0F172A', width: '100%'}}></div><div style={{height: '3px', background: tmpl.color, width: '100%'}}></div><div style={{margin: '10px 0', height: '30px', borderLeft: `3px solid ${tmpl.color}`, background: '#fafafa'}}></div></div>
                                                )}
                                                {tmpl.id === 'compact_retail' && (
                                                    <div style={{border: '1px dashed #ccc', height: '95px', padding: '4px'}}><div style={{borderBottom: '1px dashed #000', height: '20px', textAlign: 'center', fontSize: '8px'}}>***</div><div style={{height: '40px', borderBottom: '1px dashed #000'}}></div></div>
                                                )}
                                                {tmpl.id === 'retro_mono' && (
                                                    <div style={{border: '2px double #000', height: '90px'}}><div style={{height: '15px', borderBottom: '1px solid #000', background: '#fafafa'}}></div><div style={{height: '50px', fontSize: '5px', fontFamily: 'monospace', padding: '4px'}}>+------+<br/>| DATA |</div></div>
                                                )}
                                                {tmpl.id === 'creative_blue' && (
                                                    <div style={{background: 'linear-gradient(135deg, #6366F1 0%, #A855F7 100%)', height: '90px', borderRadius: '4px'}}><div style={{padding: '5px'}}><div style={{height: '8px', width: '50%', background: 'rgba(255,255,255,0.4)'}}></div></div></div>
                                                )}
                                                {tmpl.id === 'executive' && (
                                                    <div><div style={{height: '20px', textAlign: 'center', borderBottom: '2px double #111'}}></div><div style={{marginTop: '10px', height: '40px', borderTop: '1px solid #111', borderBottom: '1px solid #111'}}></div></div>
                                                )}
                                                {tmpl.id === 'clean_stripe' && (
                                                    <div style={{display: 'flex', height: '90px'}}><div style={{width: '25%', background: '#059669'}}></div><div style={{flex: 1, padding: '5px'}}><div style={{height: '10px', borderBottom: '2px solid #ECFDF5'}}></div></div></div>
                                                )}
                                                {tmpl.id === 'service_pro' && (
                                                    <div><div style={{height: '25px', background: '#EFF6FF', borderRadius: '4px', marginBottom: '5px'}}></div><div style={{height: '50px', border: '1px solid #E5E7EB', borderRadius: '4px'}}></div></div>
                                                )}
                                                {tmpl.id === 'custom' && (
                                                    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
                                                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', border: `2px dashed ${tmpl.color}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: tmpl.color }}>
                                                            <Plus size={20} />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                            
                                            {activeTemplate === tmpl.id && (
                                                <div style={{ position: 'absolute', top: '5px', right: '5px', width: '18px', height: '18px', borderRadius: '50%', background: tmpl.color, color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 }}>
                                                    <Check size={12} strokeWidth={3} />
                                                </div>
                                            )}
                                        </div>
                                        <p style={{ textAlign: 'center', fontWeight: '800', fontSize: '0.8rem', margin: '6px 0 1px 0', color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tmpl.name}</p>
                                        <p style={{ textAlign: 'center', fontSize: '0.65rem', color: '#64748B', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tmpl.desc}</p>
                                    </div>
                                ))}
                            </div>

                            {/* Right: Visual Real-Time Rendering Pipeline */}
                            <div className="template-selector-right" style={{ 
                                padding: '1.5rem', 
                                background: '#F8FAFC', 
                                overflowY: 'scroll', // FORCE native scrolling availability
                                height: '100%', 
                                maxHeight: '100%',
                                display: 'flex', 
                                flexDirection: 'column', 
                                alignItems: 'center' 
                            }}>
                                <div style={{ alignSelf: 'flex-start', marginBottom: '1rem', borderBottom: '1px solid #E2E8F0', width: '100%', paddingBottom: '0.5rem' }}>
                                    <p style={{ fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: '800', color: '#94A3B8', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '5px', margin: 0 }}>
                                        <Eye size={12} /> Live Instant Preview
                                    </p>
                                </div>
                                <div style={{ 
                                    width: '100%', 
                                    maxWidth: '650px', 
                                    background: 'white', 
                                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)', 
                                    borderRadius: '6px',
                                    padding: '30px',
                                    height: 'auto',
                                    flexShrink: 0,
                                    marginBottom: '3rem' 
                                }}>
                                    <InvoiceTemplates.Renderer 
                                        type={activeTemplate} 
                                        data={{
                                            invoice_number: 'INV-SAMPLE-001',
                                            invoice_type: 'GST',
                                            due_date: new Date().toLocaleDateString(),
                                            payment_mode: 'UPI / Credit Card',
                                            client_name: 'Johnathan Doe Ltd.',
                                            client_email: 'billing@samplecorp.com',
                                            billing_address: '742 Evergreen Terrace, Springfield, US',
                                            amount: 15000,
                                            tax_amount: 2700,
                                            discount_amount: 500,
                                            total_amount: 17200,
                                            items: [
                                                { description: 'Enterprise Solutions License (Annual)', quantity: 1, price: 10000, tax_rate: 18, total: 11800, unit: 'Nos', hsn_code: '998311' },
                                                { description: 'Professional Cloud Implementation Consultation', quantity: 1, price: 5000, tax_rate: 18, total: 5900, unit: 'Hrs', hsn_code: '998711' }
                                            ]
                                        }} 
                                        business={businessProfile?.data || businessProfile || {
                                            business_name: 'Your Brand Corp',
                                            email: 'contact@yourbrand.com',
                                            phone: '+1 800 123 456'
                                        }} 
                                        config={customConfig}
                                    />
                                </div>
                            </div>
                        </div>
                        
                        <div style={{ padding: '1rem 1.5rem', background: '#F8FAFC', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                            <button onClick={() => setIsTemplatesModalOpen(false)} style={{ padding: '0.6rem 1.5rem', borderRadius: '8px', background: '#0F172A', color: 'white', border: 'none', fontWeight: '800', cursor: 'pointer', fontSize: '0.85rem' }}>
                                Set as Active Template
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Advanced Custom Design Template Builder Modal */}
            {isCustomizerModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, backdropFilter: 'blur(10px)', padding: '1rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '500px', borderRadius: '16px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', overflow: 'hidden', border: '1px solid #E2E8F0', animation: 'slideUp 0.3s ease-out' }}>
                        <div style={{ padding: '1.25rem 1.5rem', background: customConfig.accentColor, color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <h3 style={{ fontSize: '1.1rem', fontWeight: '900', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}><Settings size={20} /> Design Customizer</h3>
                                <p style={{ fontSize: '0.75rem', opacity: 0.85, margin: '2px 0 0 0' }}>Configure your exact layout logic</p>
                            </div>
                            <button onClick={() => setIsCustomizerModalOpen(false)} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: 'white', borderRadius: '50%', width: '28px', height: '28px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={16} /></button>
                        </div>
                        
                        <div style={{ padding: '1.5rem', maxHeight: '70vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            
                            {/* 1. BRAND COLOR */}
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B', display: 'block', marginBottom: '8px' }}>Primary Accent Color</label>
                                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                    <input type="color" value={customConfig.accentColor} onChange={(e) => setCustomConfig({...customConfig, accentColor: e.target.value})} style={{ width: '45px', height: '36px', padding: 0, border: '1px solid #E2E8F0', borderRadius: '6px', cursor: 'pointer' }} />
                                    <input type="text" value={customConfig.accentColor.toUpperCase()} onChange={(e) => setCustomConfig({...customConfig, accentColor: e.target.value})} style={{ flex: 1, padding: '0.5rem', border: '1px solid #E2E8F0', borderRadius: '6px', fontSize: '0.9rem', fontFamily: 'monospace' }} />
                                </div>
                            </div>

                            {/* 2. BACKGROUND TEXTURE & PATTERNS */}
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B', display: 'block', marginBottom: '8px' }}>Background Texture & Pattern</label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                                    {[
                                        { id: 'none', label: 'Clean White' },
                                        { id: 'subtle_dots', label: 'Subtle Dots' },
                                        { id: 'diagonal_stripes', label: 'Diagonal Lines' },
                                        { id: 'geometric_mesh', label: 'Geometric Mesh' },
                                        { id: 'classic_grid', label: 'Classic Grid' },
                                        { id: 'parchment', label: 'Ivory Parchment' }
                                    ].map(tex => (
                                        <button 
                                            key={tex.id} 
                                            type="button"
                                            onClick={() => setCustomConfig({...customConfig, texture: tex.id})} 
                                            style={{ 
                                                padding: '8px', 
                                                borderRadius: '8px', 
                                                border: customConfig.texture === tex.id ? `2px solid ${customConfig.accentColor}` : '1px solid #E2E8F0', 
                                                background: customConfig.texture === tex.id ? `${customConfig.accentColor}12` : '#F8FAFC', 
                                                cursor: 'pointer', 
                                                fontSize: '0.8rem', 
                                                fontWeight: '700', 
                                                color: customConfig.texture === tex.id ? customConfig.accentColor : '#475569' 
                                            }}
                                        >
                                            {tex.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* 3. BORDER & FRAME STYLING */}
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B', display: 'block', marginBottom: '8px' }}>Border & Frame Styling</label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                                    {[
                                        { id: 'borderless', label: 'Modern Borderless', desc: 'Sleek minimalist page' },
                                        { id: 'rounded_card', label: 'Rounded Card', desc: 'Floating shadow card' },
                                        { id: 'executive_double', label: 'Executive Double', desc: 'Formal dual perimeter' },
                                        { id: 'luxury_bracket', label: 'Luxury Brackets', desc: 'Architectural side beams' }
                                    ].map(b => (
                                        <button 
                                            key={b.id} 
                                            type="button"
                                            onClick={() => setCustomConfig({...customConfig, borderStyle: b.id})} 
                                            style={{ 
                                                padding: '8px 10px', 
                                                textAlign: 'left',
                                                borderRadius: '8px', 
                                                border: customConfig.borderStyle === b.id ? `2px solid ${customConfig.accentColor}` : '1px solid #E2E8F0', 
                                                background: customConfig.borderStyle === b.id ? `${customConfig.accentColor}12` : 'white', 
                                                cursor: 'pointer' 
                                            }}
                                        >
                                            <div style={{ fontWeight: '750', fontSize: '0.82rem', color: customConfig.borderStyle === b.id ? customConfig.accentColor : '#0F172A' }}>{b.label}</div>
                                            <div style={{ fontSize: '0.7rem', color: '#64748B' }}>{b.desc}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* 4. WATERMARK STAMP */}
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B', display: 'block', marginBottom: '8px' }}>Watermark Stamp</label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' }}>
                                    {['none', 'PAID', 'ORIGINAL', 'TAX INVOICE', 'CONFIDENTIAL'].map(w => (
                                        <button 
                                            key={w} 
                                            type="button"
                                            onClick={() => setCustomConfig({...customConfig, watermark: w})} 
                                            style={{ 
                                                padding: '7px 4px', 
                                                borderRadius: '6px', 
                                                border: customConfig.watermark === w ? `2px solid ${customConfig.accentColor}` : '1px solid #E2E8F0', 
                                                background: customConfig.watermark === w ? `${customConfig.accentColor}12` : '#F8FAFC', 
                                                cursor: 'pointer', 
                                                fontSize: '0.72rem', 
                                                fontWeight: '800', 
                                                color: customConfig.watermark === w ? customConfig.accentColor : '#64748B' 
                                            }}
                                        >
                                            {w === 'none' ? 'None' : w}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* 5. HEADER ACCENT BANNER */}
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B', display: 'block', marginBottom: '8px' }}>Header Design & Accents</label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                                    {[
                                        { id: 'solid_bar', label: 'Top Bar' },
                                        { id: 'gradient_banner', label: 'Gradient' },
                                        { id: 'split_ribbon', label: 'Ribbon' },
                                        { id: 'minimal_clean', label: 'Clean' }
                                    ].map(hb => (
                                        <button 
                                            key={hb.id} 
                                            type="button"
                                            onClick={() => setCustomConfig({...customConfig, headerBanner: hb.id, showHeaderStrip: hb.id !== 'minimal_clean'})} 
                                            style={{ 
                                                padding: '7px', 
                                                borderRadius: '6px', 
                                                border: customConfig.headerBanner === hb.id ? `2px solid ${customConfig.accentColor}` : '1px solid #E2E8F0', 
                                                background: customConfig.headerBanner === hb.id ? `${customConfig.accentColor}12` : '#F8FAFC', 
                                                cursor: 'pointer', 
                                                fontSize: '0.75rem', 
                                                fontWeight: '750', 
                                                color: customConfig.headerBanner === hb.id ? customConfig.accentColor : '#64748B' 
                                            }}
                                        >
                                            {hb.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* 6. TYPOGRAPHY THEME */}
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B', display: 'block', marginBottom: '8px' }}>Typography Theme</label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                                    {[
                                        { id: 'modern_sans', label: 'Modern Sans' },
                                        { id: 'classic_serif', label: 'Classic Serif' },
                                        { id: 'tech_mono', label: 'Tech Mono' }
                                    ].map(ft => (
                                        <button 
                                            key={ft.id} 
                                            type="button"
                                            onClick={() => setCustomConfig({...customConfig, fontTheme: ft.id})} 
                                            style={{ 
                                                padding: '8px', 
                                                borderRadius: '6px', 
                                                border: customConfig.fontTheme === ft.id ? `2px solid ${customConfig.accentColor}` : '1px solid #E2E8F0', 
                                                background: customConfig.fontTheme === ft.id ? `${customConfig.accentColor}12` : '#F8FAFC', 
                                                cursor: 'pointer', 
                                                fontSize: '0.78rem', 
                                                fontWeight: '750', 
                                                color: customConfig.fontTheme === ft.id ? customConfig.accentColor : '#64748B' 
                                            }}
                                        >
                                            {ft.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* 7. ALIGNMENT */}
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B', display: 'block', marginBottom: '8px' }}>Header Layout Alignment</label>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                                    {['left', 'center', 'right'].map(a => (
                                        <button key={a} onClick={() => setCustomConfig({...customConfig, alignment: a})} style={{ padding: '8px', borderRadius: '6px', border: customConfig.alignment === a ? `2px solid ${customConfig.accentColor}` : '1px solid #E2E8F0', background: customConfig.alignment === a ? `${customConfig.accentColor}10` : 'white', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '700', color: customConfig.alignment === a ? customConfig.accentColor : '#64748B', textTransform: 'capitalize' }}>{a}</button>
                                    ))}
                                </div>
                            </div>

                            {/* 8. ITEM TABLE STYLE */}
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B', display: 'block', marginBottom: '8px' }}>Items Display Pattern</label>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                    <button onClick={() => setCustomConfig({...customConfig, layout: 'table'})} style={{ padding: '10px', textAlign: 'left', borderRadius: '8px', border: customConfig.layout === 'table' ? `2px solid ${customConfig.accentColor}` : '1px solid #E2E8F0', background: 'white', cursor: 'pointer' }}>
                                        <div style={{ fontWeight: 'bold', fontSize: '0.9rem', color: '#0F172A' }}>Classic Table Grid</div>
                                        <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Strict structured rows & cols</div>
                                    </button>
                                    <button onClick={() => setCustomConfig({...customConfig, layout: 'list'})} style={{ padding: '10px', textAlign: 'left', borderRadius: '8px', border: customConfig.layout === 'list' ? `2px solid ${customConfig.accentColor}` : '1px solid #E2E8F0', background: 'white', cursor: 'pointer' }}>
                                        <div style={{ fontWeight: 'bold', fontSize: '0.9rem', color: '#0F172A' }}>Modern Stack Cards</div>
                                        <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Clean floating list layout</div>
                                    </button>
                                </div>
                            </div>

                            {/* 9. VISIBILITY TOGGLES */}
                            <div>
                                <label style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1E293B', display: 'block', marginBottom: '10px' }}>Include Sections</label>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    {[
                                        { key: 'showHeaderStrip', label: 'Enable Accent Top Border Bar' },
                                        { key: 'showBank', label: 'Display Banking Details Box' },
                                        { key: 'showTerms', label: 'Include Legal T&C Declaration' },
                                        { key: 'showSignature', label: 'Authorized Signatory Anchor' }
                                    ].map(t => (
                                        <label key={t.key} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px', background: '#F8FAFC', borderRadius: '8px', cursor: 'pointer' }}>
                                            <input type="checkbox" checked={customConfig[t.key]} onChange={(e) => setCustomConfig({...customConfig, [t.key]: e.target.checked})} style={{ accentColor: customConfig.accentColor, width: '16px', height: '16px' }} />
                                            <span style={{ fontSize: '0.85rem', fontWeight: '600', color: '#334155' }}>{t.label}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                        </div>
                        <div style={{ padding: '1rem 1.5rem', background: '#F8FAFC', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'flex-end' }}>
                            <button onClick={() => setIsCustomizerModalOpen(false)} style={{ background: customConfig.accentColor, color: 'white', border: 'none', padding: '10px 25px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '800', cursor: 'pointer', boxShadow: `0 4px 10px ${customConfig.accentColor}40` }}>
                                Apply Design Style
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* History Lifecycle Modal */}
            {isHistoryModalOpen && selectedHistoryInvoice && (() => {
                const totalVal = parseFloat(selectedHistoryInvoice.total_amount || selectedHistoryInvoice.amount || 0);
                const paidVal = parseFloat(selectedHistoryInvoice.paid_amount || 0);
                const dueVal = selectedHistoryInvoice.due_amount !== undefined && selectedHistoryInvoice.due_amount !== null
                    ? parseFloat(selectedHistoryInvoice.due_amount)
                    : Math.max(0, totalVal - paidVal);

                let historyStatus = (selectedHistoryInvoice.status || 'Draft').trim();
                if (historyStatus !== 'Draft' && historyStatus !== 'Cancelled') {
                    if (paidVal >= totalVal && totalVal > 0) {
                        historyStatus = 'Paid';
                    } else if (paidVal > 0 && paidVal < totalVal) {
                        historyStatus = 'Partially Paid';
                    } else if (paidVal === 0) {
                        historyStatus = 'Unpaid';
                    }
                }

                let parsedItems = [];
                if (Array.isArray(selectedHistoryInvoice.items)) {
                    parsedItems = selectedHistoryInvoice.items;
                } else if (typeof selectedHistoryInvoice.items === 'string') {
                    try {
                        parsedItems = JSON.parse(selectedHistoryInvoice.items);
                    } catch (e) {
                        parsedItems = [];
                    }
                }

                const formatHistoryDate = (dateVal) => {
                    if (!dateVal) return 'Recently';
                    try {
                        const d = new Date(dateVal);
                        if (isNaN(d.getTime())) return String(dateVal);
                        return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }) + 
                               ' at ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
                    } catch (e) {
                        return String(dateVal);
                    }
                };

                const createdTimeStr = formatHistoryDate(selectedHistoryInvoice.created_at || selectedHistoryInvoice.date);
                const updatedTimeStr = formatHistoryDate(selectedHistoryInvoice.updated_at || selectedHistoryInvoice.created_at || selectedHistoryInvoice.date);

                const getStatusPill = () => {
                    if (historyStatus === 'Paid') {
                        return { bg: '#D1FAE5', color: '#065F46', border: '#A7F3D0', dot: '#059669', ring: '#D1FAE5' };
                    }
                    if (historyStatus === 'Partially Paid') {
                        return { bg: '#FEF3C7', color: '#92400E', border: '#FDE68A', dot: '#D97706', ring: '#FEF3C7' };
                    }
                    if (historyStatus === 'Overdue') {
                        return { bg: '#FEE2E2', color: '#991B1B', border: '#FECACA', dot: '#DC2626', ring: '#FEE2E2' };
                    }
                    return { bg: '#FEE2E2', color: '#991B1B', border: '#FECACA', dot: '#EF4444', ring: '#FEE2E2' };
                };
                const pill = getStatusPill();

                return (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                        <div style={{ background: 'white', width: '100%', maxWidth: '520px', borderRadius: '18px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', overflow: 'hidden', border: '1px solid #E2E8F0' }}>
                            {/* Modal Header */}
                            <div style={{ padding: '1.25rem 1.5rem', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <h3 style={{ fontSize: '1.1rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Invoice History</h3>
                                        <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: '6px', background: pill.bg, color: pill.color, border: `1px solid ${pill.border}`, fontWeight: '800' }}>
                                            {historyStatus.toUpperCase()}
                                        </span>
                                    </div>
                                    <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '0.2rem', margin: 0 }}>
                                        Audit trail for <span style={{ fontWeight: '750', color: '#334155' }}>{selectedHistoryInvoice.invoice_number}</span> • {selectedHistoryInvoice.client_name}
                                    </p>
                                </div>
                                <button onClick={handleCloseHistoryModal} style={{ background: 'transparent', border: 'none', color: '#64748B', cursor: 'pointer', padding: '4px' }}><X size={18} /></button>
                            </div>

                            {/* Summary Financial Pills */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', padding: '1rem 1.5rem 0.5rem', background: '#F8FAFC', borderBottom: '1px solid #F1F5F9' }}>
                                <div style={{ background: 'white', padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                    <span style={{ fontSize: '0.65rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', display: 'block' }}>Total Bill</span>
                                    <strong style={{ fontSize: '0.9rem', color: '#0F172A' }}>{formatCurrency(totalVal)}</strong>
                                </div>
                                <div style={{ background: 'white', padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                    <span style={{ fontSize: '0.65rem', fontWeight: '800', color: '#059669', textTransform: 'uppercase', display: 'block' }}>Paid</span>
                                    <strong style={{ fontSize: '0.9rem', color: '#059669' }}>{formatCurrency(paidVal)}</strong>
                                </div>
                                <div style={{ background: 'white', padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                    <span style={{ fontSize: '0.65rem', fontWeight: '800', color: dueVal > 0 ? '#DC2626' : '#64748B', textTransform: 'uppercase', display: 'block' }}>Due</span>
                                    <strong style={{ fontSize: '0.9rem', color: dueVal > 0 ? '#DC2626' : '#64748B' }}>{formatCurrency(dueVal)}</strong>
                                </div>
                            </div>

                            {/* Quick Action Toolbar (Functional!) */}
                            <div style={{ display: 'flex', gap: '8px', padding: '0.6rem 1.5rem', background: '#FFFFFF', borderBottom: '1px solid #E2E8F0', flexWrap: 'wrap' }}>
                                <button
                                    type="button"
                                    onClick={() => handlePrint(selectedHistoryInvoice)}
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#334155', fontSize: '0.75rem', fontWeight: '750', cursor: 'pointer' }}
                                >
                                    <Printer size={13} /> Print Invoice
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleSendReminder(selectedHistoryInvoice)}
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid #99F6E4', background: '#F0FDFA', color: '#0D9488', fontSize: '0.75rem', fontWeight: '750', cursor: 'pointer' }}
                                >
                                    <Share2 size={13} /> Share / WhatsApp
                                </button>
                                {dueVal > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setIsRecordingPayment(prev => !prev)}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid #BBF7D0', background: isRecordingPayment ? '#DCFCE7' : '#F0FDF4', color: '#166534', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer', marginLeft: 'auto' }}
                                    >
                                        <Plus size={13} /> {isRecordingPayment ? 'Close Form' : 'Record Payment'}
                                    </button>
                                )}
                            </div>

                            {/* Functional Payment Form (When Recording Payment is Toggled) */}
                            {isRecordingPayment && (
                                <form onSubmit={handleRecordPaymentSubmit} style={{ padding: '0.85rem 1.5rem', background: '#F0FDF4', borderBottom: '1px solid #BBF7D0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '0.78rem', fontWeight: '800', color: '#166534' }}>Record Customer Payment</span>
                                        <span style={{ fontSize: '0.72rem', color: '#15803D' }}>Due Balance: <strong>{formatCurrency(dueVal)}</strong></span>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr auto', gap: '8px', alignItems: 'center' }}>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0.01"
                                            max={dueVal > 0 ? dueVal : 99999999}
                                            value={recordPaymentAmount}
                                            onChange={(e) => setRecordPaymentAmount(e.target.value)}
                                            placeholder={`Amount (₹)`}
                                            required
                                            style={{ padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #86EFAC', fontSize: '0.82rem', fontWeight: '750', background: '#FFFFFF', outline: 'none' }}
                                        />
                                        <select
                                            value={recordPaymentMethod}
                                            onChange={(e) => setRecordPaymentMethod(e.target.value)}
                                            style={{ padding: '0.4rem 0.5rem', borderRadius: '6px', border: '1px solid #86EFAC', fontSize: '0.82rem', fontWeight: '750', background: '#FFFFFF', outline: 'none' }}
                                        >
                                            <option value="Cash">Cash</option>
                                            <option value="UPI">UPI / QR</option>
                                            <option value="Card">Card</option>
                                            <option value="Net Banking">Net Banking</option>
                                        </select>
                                        <button
                                            type="submit"
                                            disabled={isSubmittingHistoryPayment}
                                            style={{ padding: '0.4rem 0.85rem', borderRadius: '6px', background: '#166534', color: '#FFFFFF', border: 'none', fontSize: '0.78rem', fontWeight: '800', cursor: isSubmittingHistoryPayment ? 'not-allowed' : 'pointer' }}
                                        >
                                            {isSubmittingHistoryPayment ? 'Saving...' : 'Confirm'}
                                        </button>
                                    </div>
                                </form>
                            )}

                            {/* Audit Trail Timeline */}
                            <div style={{ padding: '1.25rem 1.5rem', maxHeight: '340px', overflowY: 'auto' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', position: 'relative', paddingLeft: '1.25rem', borderLeft: '2px solid #E2E8F0' }}>
                                    {/* Event 1: Invoice Created */}
                                    <div style={{ position: 'relative' }}>
                                        <div style={{ position: 'absolute', left: '-1.65rem', top: '0.2rem', width: '10px', height: '10px', borderRadius: '50%', background: '#BE185D', border: '3px solid #FCE7F3' }}></div>
                                        <h4 style={{ fontWeight: '750', fontSize: '0.85rem', color: '#0F172A', marginBottom: '0.15rem', margin: 0 }}>Invoice Generated</h4>
                                        <p style={{ fontSize: '0.75rem', color: '#64748B', margin: 0 }}>
                                            Created as {selectedHistoryInvoice.invoice_type || 'GST'} invoice{selectedHistoryInvoice.billed_by ? ` by ${selectedHistoryInvoice.billed_by}` : ''} for {selectedHistoryInvoice.client_name} with taxable base {formatCurrency(selectedHistoryInvoice.amount || 0)}.
                                        </p>
                                        {parsedItems.length > 0 && (
                                            <div style={{ marginTop: '4px', background: '#F8FAFC', padding: '6px 8px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '0.7rem', color: '#334155' }}>
                                                <strong style={{ color: '#0F172A', display: 'block', marginBottom: '2px' }}>Billed Items ({parsedItems.length}):</strong>
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                                    {parsedItems.slice(0, 5).map((it, i) => (
                                                        <span key={i} style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', padding: '1px 5px', borderRadius: '4px' }}>
                                                            {it.name || it.description || 'Item'} (×{it.quantity || 1})
                                                        </span>
                                                    ))}
                                                    {parsedItems.length > 5 && (
                                                        <span style={{ color: '#64748B', fontStyle: 'italic', alignSelf: 'center' }}>+{parsedItems.length - 5} more</span>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                        <span style={{ fontSize: '0.7rem', color: '#94A3B8', display: 'block', marginTop: '0.25rem', fontWeight: '600' }}>{createdTimeStr}</span>
                                    </div>

                                    {/* Event 2: Tax & Discounts */}
                                    <div style={{ position: 'relative' }}>
                                        <div style={{ position: 'absolute', left: '-1.65rem', top: '0.2rem', width: '10px', height: '10px', borderRadius: '50%', background: '#1D4ED8', border: '3px solid #EFF6FF' }}></div>
                                        <h4 style={{ fontWeight: '750', fontSize: '0.85rem', color: '#0F172A', marginBottom: '0.15rem', margin: 0 }}>Tax & Discounts Applied</h4>
                                        <p style={{ fontSize: '0.75rem', color: '#64748B', margin: 0 }}>
                                            Tax regime: {selectedHistoryInvoice.tax_type || 'GST'} ({formatCurrency(selectedHistoryInvoice.tax_amount || 0)}), Trade Discount: {formatCurrency(selectedHistoryInvoice.discount_amount || 0)}. Net Payable: {formatCurrency(totalVal)}.
                                        </p>
                                        <span style={{ fontSize: '0.7rem', color: '#94A3B8', display: 'block', marginTop: '0.25rem', fontWeight: '600' }}>{createdTimeStr}</span>
                                    </div>

                                    {/* Event 3+: Recorded Payments / Status */}
                                    {historyPayments.length > 0 ? (
                                        historyPayments.map((pay, pIdx) => (
                                            <div key={pay.id || pIdx} style={{ position: 'relative' }}>
                                                <div style={{ position: 'absolute', left: '-1.65rem', top: '0.2rem', width: '10px', height: '10px', borderRadius: '50%', background: '#059669', border: '3px solid #D1FAE5' }}></div>
                                                <h4 style={{ fontWeight: '750', fontSize: '0.85rem', color: '#065F46', marginBottom: '0.15rem', margin: 0 }}>
                                                    Payment Received: {formatCurrency(pay.amount)}
                                                </h4>
                                                <p style={{ fontSize: '0.75rem', color: '#64748B', margin: 0 }}>
                                                    Received via {pay.payment_method || 'Cash'}. {pay.notes ? `Note: ${pay.notes}. ` : ''}Remaining Balance: {formatCurrency(Math.max(0, totalVal - (paidVal)))}.
                                                </p>
                                                <span style={{ fontSize: '0.7rem', color: '#94A3B8', display: 'block', marginTop: '0.25rem', fontWeight: '600' }}>
                                                    {formatHistoryDate(pay.payment_date || pay.created_at)}
                                                </span>
                                            </div>
                                        ))
                                    ) : (
                                        <div style={{ position: 'relative' }}>
                                            <div style={{ position: 'absolute', left: '-1.65rem', top: '0.2rem', width: '10px', height: '10px', borderRadius: '50%', background: pill.dot, border: `3px solid ${pill.ring}` }}></div>
                                            <h4 style={{ fontWeight: '750', fontSize: '0.85rem', color: '#0F172A', marginBottom: '0.15rem', margin: 0 }}>
                                                Payment Status: {historyStatus.toUpperCase()}
                                            </h4>
                                            <p style={{ fontSize: '0.75rem', color: '#64748B', margin: 0 }}>
                                                {historyStatus === 'Paid' && (
                                                    `Full payment of ${formatCurrency(totalVal)} received via ${selectedHistoryInvoice.payment_mode || 'Cash'}.`
                                                )}
                                                {historyStatus === 'Partially Paid' && (
                                                    `Partial payment of ${formatCurrency(paidVal)} received via ${selectedHistoryInvoice.payment_mode || 'Cash'}. Outstanding balance due: ${formatCurrency(dueVal)}.`
                                                )}
                                                {(historyStatus === 'Unpaid' || historyStatus === 'Draft') && (
                                                    `Awaiting payment of ${formatCurrency(totalVal)} via ${selectedHistoryInvoice.payment_mode || 'Cash'}.`
                                                )}
                                                {historyStatus === 'Overdue' && (
                                                    `Payment of ${formatCurrency(dueVal > 0 ? dueVal : totalVal)} is overdue since ${selectedHistoryInvoice.due_date || 'due date'}.`
                                                )}
                                            </p>
                                            <span style={{ fontSize: '0.7rem', color: '#94A3B8', display: 'block', marginTop: '0.25rem', fontWeight: '600' }}>{updatedTimeStr}</span>
                                        </div>
                                    )}

                                    {/* Event 4: E-Invoice if registered */}
                                    {(selectedHistoryInvoice.Irn || selectedHistoryInvoice.AckNo || selectedHistoryInvoice.ack_no) && (
                                        <div style={{ position: 'relative' }}>
                                            <div style={{ position: 'absolute', left: '-1.65rem', top: '0.2rem', width: '10px', height: '10px', borderRadius: '50%', background: '#10B981', border: '3px solid #D1FAE5' }}></div>
                                            <h4 style={{ fontWeight: '750', fontSize: '0.85rem', color: '#0F172A', marginBottom: '0.15rem', margin: 0 }}>E-Invoice IRN Active</h4>
                                            <p style={{ fontSize: '0.75rem', color: '#64748B', margin: 0 }}>
                                                IRN registered with NIC portal. Ack No: {selectedHistoryInvoice.AckNo || selectedHistoryInvoice.ack_no || 'Verified'}.
                                            </p>
                                            <span style={{ fontSize: '0.7rem', color: '#94A3B8', display: 'block', marginTop: '0.25rem', fontWeight: '600' }}>
                                                {formatHistoryDate(selectedHistoryInvoice.AckDt || selectedHistoryInvoice.ack_dt || selectedHistoryInvoice.updated_at)}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div style={{ padding: '1rem 1.5rem', background: '#F8FAFC', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'flex-end' }}>
                                <button onClick={handleCloseHistoryModal} style={{ padding: '0.45rem 1.25rem', borderRadius: '8px', background: '#0F172A', color: 'white', border: 'none', fontWeight: '750', cursor: 'pointer', fontSize: '0.8rem' }}>Close Trail</button>
                            </div>
                        </div>
                    </div>
                );
            })()}
            {/* Visual Invoice Preview Stage (Post Generation) */}
            {viewingInvoice && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1250, backdropFilter: 'blur(10px)', padding: '1rem' }}>
                    <style dangerouslySetInnerHTML={{ __html: `
                        @media (max-width: 768px) {
                            .billing-preview-modal-inner {
                                height: 95vh !important;
                                border-radius: 12px !important;
                            }
                            .billing-preview-modal-header {
                                padding: 1rem !important;
                                flex-direction: column !important;
                                align-items: stretch !important;
                                gap: 1rem !important;
                            }
                            .billing-preview-modal-header-actions {
                                width: 100% !important;
                                flex-direction: column !important;
                                gap: 0.5rem !important;
                            }
                            .billing-preview-modal-header-actions a,
                            .billing-preview-modal-header-actions button {
                                width: 100% !important;
                                justify-content: center !important;
                            }
                            .billing-preview-scroll-wrapper {
                                padding: 0.5rem !important;
                            }
                            .billing-preview-a4-sheet {
                                min-height: auto !important;
                                box-shadow: none !important;
                                border-radius: 12px !important;
                            }
                            .billing-preview-inner-wrapper {
                                padding: 0px !important;
                            }
                        }
                    `}} />
                    <div className="billing-preview-modal-inner" style={{ 
                        background: 'white', 
                        width: '100%', 
                        maxWidth: '920px', 
                        height: '88vh', 
                        borderRadius: '20px', 
                        boxShadow: '0 35px 60px -15px rgba(0,0,0,0.3)', 
                        overflow: 'hidden', 
                        display: 'flex', 
                        flexDirection: 'column',
                        animation: 'scaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
                    }}>
                        <div className="billing-preview-modal-header" style={{ padding: '1.25rem 1.75rem', background: '#FFF', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                                    <div style={{ width: '10px', height: '10px', background: '#10B981', borderRadius: '50%' }}></div>
                                    <h3 style={{ fontSize: '1.1rem', fontWeight: '900', color: '#0F172A', margin: 0 }}>Invoice Created Successfully</h3>
                                </div>
                                <p style={{ fontSize: '0.85rem', color: '#64748B', margin: 0, fontWeight: '500' }}>Document Ref: <span style={{ fontWeight: '800', color: '#334155' }}>{viewingInvoice.invoice_number}</span></p>
                            </div>
                            {(viewingInvoice.notes?.includes('Source: Purchase Invoice') || viewingInvoice.invoice_type === 'B2B' || viewingInvoice.source_note) && (
                                <div style={{ padding: '0.4rem 0.8rem', background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <ShieldCheck size={16} color="#16A34A" />
                                    <span style={{ fontSize: '0.78rem', fontWeight: '800', color: '#166534' }}>
                                        {viewingInvoice.notes || viewingInvoice.source_note || `Source: Purchase Invoice from ${viewingInvoice.client_name}`}
                                    </span>
                                </div>
                            )}
                            <div className="billing-preview-modal-header-actions" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                                {/* E-Invoice IRN Status Pill or Action Button */}
                                {(viewingInvoice.Irn || viewingInvoice.AckNo || viewingInvoice.ack_no || viewingInvoice.status === 'IRN Active') ? (
                                    <div style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        padding: '0.5rem 1rem',
                                        borderRadius: '10px',
                                        background: '#ECFDF5',
                                        border: '1.5px solid #10B981',
                                        color: '#065F46',
                                        fontSize: '0.8rem',
                                        fontWeight: '850',
                                        boxShadow: '0 2px 6px rgba(16, 185, 129, 0.15)'
                                    }}>
                                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10B981' }} />
                                        <span>IRN Active</span>
                                        <span style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: '#047857' }}>
                                            Ack: {viewingInvoice.AckNo || viewingInvoice.ack_no || 'Verified'}
                                        </span>
                                        <button 
                                            type="button"
                                            onClick={() => {
                                                const irnVal = viewingInvoice.Irn || viewingInvoice.irn || '';
                                                navigator.clipboard.writeText(irnVal);
                                                alert('IRN Hash copied to clipboard:\n' + irnVal);
                                            }}
                                            title={`Click to copy IRN Hash: ${viewingInvoice.Irn || ''}`}
                                            style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: '2px', display: 'flex', alignItems: 'center', color: '#047857' }}
                                        >
                                            <Copy size={14} />
                                        </button>
                                        {viewingInvoice.einvoice_transaction_id && (() => {
                                            const ackStr = viewingInvoice.AckDt || viewingInvoice.ack_date;
                                            const ackMs = ackStr ? new Date(String(ackStr).replace(' ', 'T') + '+05:30').getTime() : NaN;
                                            const expired24h = !Number.isNaN(ackMs) && (Date.now() - ackMs) > 24 * 60 * 60 * 1000;
                                            return (
                                                <button
                                                    type="button"
                                                    disabled={expired24h}
                                                    onClick={() => handleCancelIrn(viewingInvoice)}
                                                    title={expired24h ? '24-hour cancellation window expired. Issue a Credit/Debit Note instead.' : 'Cancel IRN (within 24h)'}
                                                    style={{
                                                        marginLeft: '6px',
                                                        padding: '2px 8px',
                                                        borderRadius: '6px',
                                                        border: '1px solid #FECACA',
                                                        background: expired24h ? '#F1F5F9' : '#FEF2F2',
                                                        color: expired24h ? '#94A3B8' : '#DC2626',
                                                        fontSize: '0.7rem',
                                                        fontWeight: '800',
                                                        cursor: expired24h ? 'not-allowed' : 'pointer'
                                                    }}
                                                >
                                                    {expired24h ? 'Cancel Disabled (>24h)' : 'Cancel IRN'}
                                                </button>
                                            );
                                        })()}
                                    </div>
                                ) : viewingInvoice.einvoice_status === 'PENDING' ? (
                                    <button
                                        type="button"
                                        onClick={() => handleResolvePendingIrn(viewingInvoice)}
                                        disabled={generatingIrnId === (viewingInvoice.id || viewingInvoice.invoice_number)}
                                        style={{
                                            display: 'inline-flex', alignItems: 'center', gap: '6px',
                                            padding: '0.6rem 1.25rem', borderRadius: '10px',
                                            background: '#D97706', color: 'white', border: 'none',
                                            fontWeight: '800', cursor: 'pointer', fontSize: '0.85rem'
                                        }}
                                    >
                                        <Clock size={16} /> Resolve Pending IRN
                                    </button>
                                ) : (
                                    <button 
                                        type="button"
                                        onClick={() => handleGenerateIRN(viewingInvoice)}
                                        disabled={generatingIrnId === (viewingInvoice.id || viewingInvoice.invoice_number)}
                                        style={{ 
                                            display: 'inline-flex', alignItems: 'center', gap: '6px', 
                                            padding: '0.6rem 1.25rem', borderRadius: '10px', 
                                            background: 'linear-gradient(135deg, #059669 0%, #047857 100%)', color: 'white', border: 'none', 
                                            fontWeight: '800', cursor: 'pointer', fontSize: '0.85rem',
                                            boxShadow: '0 4px 12px rgba(5, 150, 105, 0.3)'
                                        }}
                                        title="Generate GST e-Invoice IRN with Masters India"
                                    >
                                        {generatingIrnId === (viewingInvoice.id || viewingInvoice.invoice_number) ? (
                                            <><Loader2 size={16} className="animate-spin" /> Generating IRN...</>
                                        ) : (
                                            <><Zap size={16} /> Generate E-Invoice</>
                                        )}
                                    </button>
                                )}
                                <a 
                                    href="/sales/invoice/preview" 
                                    target="_blank" 
                                    rel="noopener noreferrer" 
                                    onClick={() => handlePreviewPDF(viewingInvoice)} 
                                    style={{ 
                                        display: 'inline-flex', alignItems: 'center', gap: '6px', 
                                        padding: '0.6rem 1.25rem', borderRadius: '10px', 
                                        background: '#3B82F6', color: 'white', border: 'none', 
                                        fontWeight: '800', cursor: 'pointer', fontSize: '0.85rem',
                                        boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)',
                                        textDecoration: 'none'
                                    }}
                                >
                                    <Eye size={16} /> Open PDF Preview
                                </a>
                                <button 
                                    onClick={() => handlePrint(viewingInvoice)} 
                                    style={{ 
                                        display: 'flex', alignItems: 'center', gap: '6px', 
                                        padding: '0.6rem 1.25rem', borderRadius: '10px', 
                                        background: '#EC4899', color: 'white', border: 'none', 
                                        fontWeight: '800', cursor: 'pointer', fontSize: '0.85rem',
                                        boxShadow: '0 4px 12px rgba(236, 72, 153, 0.3)'
                                    }}
                                >
                                    <Printer size={16} /> Print / Save PDF
                                </button>
                                <button 
                                    onClick={() => {
                                        if (window.history.state?.cliksView === 'view_invoice') {
                                            window.history.back();
                                        } else {
                                            setViewingInvoice(null);
                                        }
                                    }} 
                                    style={{ 
                                        padding: '0.6rem 1.25rem', borderRadius: '10px', 
                                        background: '#F1F5F9', color: '#334155', border: '1px solid #E2E8F0', 
                                        fontWeight: '800', cursor: 'pointer', fontSize: '0.85rem'
                                    }}
                                >
                                    Done
                                </button>
                            </div>
                        </div>
                        <div className="billing-preview-scroll-wrapper" style={{ flex: 1, overflowY: 'auto', padding: '2rem', background: '#F8FAFC', display: 'flex', justifyContent: 'center' }}>
                            <div className="billing-preview-a4-sheet" style={{ 
                                background: 'white', 
                                width: '100%', 
                                maxWidth: '794px', // approx A4
                                minHeight: '1123px', // approx A4
                                padding: '0px', 
                                boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)', 
                                borderRadius: '2px',
                                overflow: 'hidden'
                            }}>
                                <div className="billing-preview-inner-wrapper" style={{ padding: '40px', color: '#000', background: '#fff' }}>
                                    <InvoiceTemplates.Renderer 
                                        type={activeTemplate} 
                                        data={{
                                            ...viewingInvoice,
                                            billed_by: viewingInvoice?.billed_by || viewingInvoice?.billedBy || viewingInvoice?.created_by || user?.name || user?.full_name || 'Admin'
                                        }} 
                                        business={businessProfile?.data || businessProfile || {}} 
                                        config={customConfig}
                                    />

                                    <EinvoiceQrBlock
                                        irn={viewingInvoice.Irn || viewingInvoice.irn}
                                        ackNo={viewingInvoice.AckNo || viewingInvoice.ack_no}
                                        ackDate={viewingInvoice.AckDt || viewingInvoice.ack_date}
                                        signedQr={viewingInvoice.SignedQRCode || viewingInvoice.signed_qr}
                                    />
                                    
                                    {['standard', 'modern'].includes(activeTemplate) && (
                                        <div style={{ marginTop: '60px', borderTop: '1px solid #E2E8F0', paddingTop: '20px', textAlign: 'center' }}>
                                            <p style={{ fontSize: '12px', fontWeight: '700', color: '#0F172A', marginBottom: '4px' }}>Thank you for your business!</p>
                                            <p style={{ fontSize: '11px', color: '#64748B' }}>Digitally verified invoice generated on {new Date().toLocaleDateString()}</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* ORDER REPORTS SUMMARY MODAL */}
            {isOrderReportsModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '520px', borderRadius: '20px', padding: '1.75rem', border: '1px solid #E2E8F0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#EEF2FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6366F1' }}>
                                    <FileSpreadsheet size={18} />
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '850', color: '#0F172A' }}>Order Reports 📊</h3>
                                    <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748B' }}>Sales & Orders summary overview</p>
                                </div>
                            </div>
                            <button onClick={() => setIsOrderReportsModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.4rem', borderRadius: '8px', cursor: 'pointer', color: '#64748B' }}><X size={16} /></button>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.25rem' }}>
                            <div style={{ background: '#F8FAFC', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Total Invoices</span>
                                <p style={{ margin: '4px 0 0', fontSize: '1.2rem', fontWeight: '900', color: '#0F172A' }}>{invoices.length}</p>
                            </div>
                            <div style={{ background: '#ECFDF5', padding: '0.85rem', borderRadius: '12px', border: '1px solid #A7F3D0' }}>
                                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#047857', textTransform: 'uppercase' }}>Total Revenue</span>
                                <p style={{ margin: '4px 0 0', fontSize: '1.2rem', fontWeight: '900', color: '#047857' }}>{formatCurrency(totalInvoiced)}</p>
                            </div>
                            <div style={{ background: '#FDF2F8', padding: '0.85rem', borderRadius: '12px', border: '1px solid #FBCFE8' }}>
                                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#BE185D', textTransform: 'uppercase' }}>Customer Returns</span>
                                <p style={{ margin: '4px 0 0', fontSize: '1.2rem', fontWeight: '900', color: '#BE185D' }}>{salesReturnsList.length}</p>
                            </div>
                            <div style={{ background: '#EFF6FF', padding: '0.85rem', borderRadius: '12px', border: '1px solid #BFDBFE' }}>
                                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#1D4ED8', textTransform: 'uppercase' }}>Supplier Returns</span>
                                <p style={{ margin: '4px 0 0', fontSize: '1.2rem', fontWeight: '900', color: '#1D4ED8' }}>{purchaseReturnsList.length}</p>
                            </div>
                        </div>
                        <button onClick={() => window.print()} style={{ width: '100%', padding: '0.75rem', background: '#0F172A', color: 'white', border: 'none', borderRadius: '12px', fontWeight: '800', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                            <Printer size={16} /> Print Full Analytics Report
                        </button>
                    </div>
                </div>
            )}

            {/* CREATE RETURN / LOG CLAIM MODAL */}
            {isReturnModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '480px', borderRadius: '20px', padding: '1.75rem', border: '1px solid #E2E8F0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: returnFormType === 'sales' ? '#FCE7F3' : (returnFormType === 'purchase' ? '#DBEAFE' : '#D1FAE5'), display: 'flex', alignItems: 'center', justifyContent: 'center', color: returnFormType === 'sales' ? '#BE185D' : (returnFormType === 'purchase' ? '#1E40AF' : '#047857') }}>
                                    {returnFormType === 'sales' ? <RotateCcw size={18} /> : (returnFormType === 'purchase' ? <Truck size={18} /> : <ShieldCheck size={18} />)}
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '850', color: '#0F172A' }}>
                                        {returnFormType === 'sales' ? 'Create Sales Return' : (returnFormType === 'purchase' ? 'Create Purchase Return' : 'Log Warranty Claim')}
                                    </h3>
                                    <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748B' }}>Enter return or claim transaction details</p>
                                </div>
                            </div>
                            <button onClick={() => setIsReturnModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.4rem', borderRadius: '8px', cursor: 'pointer', color: '#64748B' }}><X size={16} /></button>
                        </div>
                        <form onSubmit={(e) => {
                            e.preventDefault();
                            const customerName = (newReturnData.client_name || '').trim();
                            let itemsToReturn = (selectedReturnItems || []).filter(it => it.selected).map(it => ({
                                product_id: it.product_id,
                                product_name: it.product_name || it.name,
                                return_quantity: parseFloat(it.return_quantity) || 1,
                                quantity: parseFloat(it.return_quantity) || 1,
                                price: parseFloat(it.price) || 0,
                                unit: it.unit,
                                serial_number: returnFormType === 'warranty' ? newReturnData.invoice_number : undefined,
                                total: (parseFloat(it.price) || 0) * (parseFloat(it.return_quantity) || 1)
                            }));

                            if (itemsToReturn.length === 0 && newReturnData.product_name) {
                                itemsToReturn = [{
                                    product_name: newReturnData.product_name,
                                    return_quantity: 1,
                                    price: 0,
                                    serial_number: returnFormType === 'warranty' ? newReturnData.invoice_number : undefined
                                }];
                            }

                            if (customerName && returnFormType !== 'purchase') {
                                for (const item of itemsToReturn) {
                                    const prodName = (item.product_name || newReturnData.product_name || '').trim();
                                    if (!prodName) continue;

                                    const alreadyReturned = (allReturns || []).find(r => {
                                        const rCust = (r.client_name || r.customer_name || '').trim();
                                        const rStatus = String(r.status || '').trim().toLowerCase();
                                        const isDone = rStatus === 'done' || rStatus === 'completed';

                                        if (!isDone) return false;
                                        if (rCust.toLowerCase() !== customerName.toLowerCase()) return false;

                                        const rProd = (r.product_name || r.item_name || '').trim();
                                        if (rProd.toLowerCase() === prodName.toLowerCase()) return true;

                                        if (Array.isArray(r.items)) {
                                            return r.items.some(it => String(it.product_name || it.name || '').trim().toLowerCase() === prodName.toLowerCase());
                                        }

                                        return false;
                                    });

                                    if (alreadyReturned) {
                                        alert(`This product has already been returned by ${customerName}.\n\nCustomer: ${customerName}\nProduct: ${prodName}\nStatus: Already Returned`);
                                        return;
                                    }
                                }
                            }

                            if (parseFloat(newReturnData.total_amount) < 0) {
                                alert("Return amount cannot be negative. Please enter a valid positive amount.");
                                return;
                            }

                            createReturnMutation.mutate({
                                ...newReturnData,
                                reason: newReturnData.reason ? newReturnData.reason.trim() : 'Defective / Customer Return',
                                return_type: returnFormType,
                                return_date: new Date().toISOString(),
                                customer_name: newReturnData.client_name || 'Customer',
                                supplier_name: newReturnData.client_name || 'Supplier',
                                refund_amount: parseFloat(newReturnData.total_amount) || 0,
                                amount: parseFloat(newReturnData.total_amount) || 0,
                                total_amount: parseFloat(newReturnData.total_amount) || 0,
                                serial_number: returnFormType === 'warranty' ? newReturnData.invoice_number : undefined,
                                items: itemsToReturn
                            });
                        }} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>
                                    {returnFormType === 'purchase' ? 'Supplier Name *' : 'Customer Name *'}
                                </label>
                                <select 
                                    required 
                                    value={newReturnData.client_name} 
                                    onChange={(e) => {
                                        const chosenName = e.target.value;
                                        setSelectedReturnItems([]);
                                        setNewReturnData(prev => ({ 
                                            ...prev, 
                                            client_name: chosenName,
                                            invoice_number: '' 
                                        }));
                                    }} 
                                    style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', fontWeight: 600, background: 'white', cursor: 'pointer' }}
                                >
                                    <option value="">{returnFormType === 'purchase' ? '-- Select Supplier --' : '-- Select Customer --'}</option>
                                    {returnFormType === 'purchase' ? (
                                        suppliersList.map((sup, idx) => {
                                            const name = sup.name || sup.supplier_name;
                                            if (!name) return null;
                                            return (
                                                <option key={idx} value={name}>
                                                    {name} {sup.phone ? `(${sup.phone})` : ''}
                                                </option>
                                            );
                                        })
                                    ) : (
                                        customers.map((cust, idx) => {
                                            const name = cust.name || cust.customer_name || cust.client_name;
                                            if (!name) return null;
                                            return (
                                                <option key={idx} value={name}>
                                                    {name} {cust.phone ? `(${cust.phone})` : ''}
                                                </option>
                                            );
                                        })
                                    )}
                                </select>
                            </div>
                            {returnFormType === 'warranty' && (
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>
                                        Select Covered Product *
                                    </label>
                                    <select
                                        required
                                        value={newReturnData.product_name || ''}
                                        onChange={(e) => {
                                            const pName = e.target.value;
                                            const matchedProd = warrantyEligibleProducts.find(p => p.name === pName);
                                            setNewReturnData(prev => ({
                                                ...prev,
                                                product_name: pName,
                                                warranty_period: matchedProd?.warranty_period || ''
                                            }));
                                            if (matchedProd) {
                                                setSelectedReturnItems([{
                                                    id: matchedProd.id,
                                                    product_id: matchedProd.id,
                                                    product_name: matchedProd.name,
                                                    return_quantity: 1,
                                                    price: parseFloat(matchedProd.selling_price || matchedProd.price || 0),
                                                    selected: true
                                                }]);
                                            }
                                        }}
                                        style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', fontWeight: 600, background: 'white', cursor: 'pointer' }}
                                    >
                                        <option value="">-- Select Warranty-Covered Product --</option>
                                        {warrantyEligibleProducts.length === 0 ? (
                                            <option value="" disabled>No Warranty-Covered Products Registered (Warranty Details: Yes)</option>
                                        ) : (
                                            warrantyEligibleProducts.map((p, idx) => (
                                                <option key={idx} value={p.name}>
                                                    {p.name} {p.sku ? `[${p.sku}]` : ''} — Warranty: {p.warranty_period || 'Covered'}
                                                </option>
                                            ))
                                        )}
                                    </select>
                                </div>
                            )}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>
                                    {returnFormType === 'warranty' ? 'Serial / IMEI Number' : 'Invoice / Bill Number'}
                                </label>
                                {returnFormType === 'warranty' ? (
                                    <input 
                                        type="text" 
                                        value={newReturnData.invoice_number} 
                                        onChange={(e) => setNewReturnData({ ...newReturnData, invoice_number: e.target.value })} 
                                        style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', fontWeight: 600, fontFamily: 'monospace' }} 
                                        placeholder="e.g. POS-123456 / BILL-001" 
                                    />
                                ) : (
                                    <select 
                                        required
                                        value={newReturnData.invoice_number} 
                                        onChange={(e) => {
                                            const invNum = e.target.value;
                                            const matchInv = availableInvoicesForReturn.find(i => (i.invoice_number || i.purchase_number || i.id?.toString()) === invNum);
                                            if (matchInv) {
                                                const rawItems = typeof matchInv.items === 'string' ? JSON.parse(matchInv.items || '[]') : (matchInv.items || []);
                                                const initialReturnItems = rawItems.map((it, idx) => {
                                                    const origQty = parseFloat(it.quantity || it.qty || 1);
                                                    const prc = parseFloat(it.price || it.unit_price || it.selling_price || 0);
                                                    return {
                                                        id: it.id || idx,
                                                        product_id: it.product_id || it.id || null,
                                                        product_name: it.product_name || it.name || it.description || 'Product',
                                                        unit: it.unit || it.primary_unit || 'pcs',
                                                        invoiced_quantity: origQty,
                                                        return_quantity: origQty,
                                                        price: prc,
                                                        selected: true
                                                    };
                                                });
                                                setSelectedReturnItems(initialReturnItems);
                                                const calcTotal = initialReturnItems.filter(i => i.selected).reduce((sum, i) => sum + (i.price * i.return_quantity), 0);
                                                const finalAmt = calcTotal > 0 ? calcTotal.toFixed(2) : (matchInv.total_amount || matchInv.grand_total || matchInv.amount || '').toString();
                                                setNewReturnData(prev => ({ 
                                                    ...prev, 
                                                    invoice_number: invNum,
                                                    total_amount: finalAmt
                                                }));
                                            } else {
                                                setSelectedReturnItems([]);
                                                setNewReturnData(prev => ({ ...prev, invoice_number: invNum }));
                                            }
                                        }} 
                                        style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', fontWeight: 600, fontFamily: 'monospace', background: 'white', cursor: 'pointer' }} 
                                    >
                                        <option value="">
                                            {!newReturnData.client_name 
                                                ? (returnFormType === 'purchase' ? '-- Select Supplier First --' : '-- Select Customer First --')
                                                : (availableInvoicesForReturn.length === 0 ? '-- No Invoices Found for Selected Party --' : '-- Select Invoice / Bill Number --')
                                            }
                                        </option>
                                        {availableInvoicesForReturn.map((inv, idx) => {
                                            const num = inv.invoice_number || inv.purchase_number || inv.id;
                                            if (!num) return null;
                                            const amt = inv.total_amount || inv.grand_total || inv.amount || 0;
                                            const dt = inv.created_at ? inv.created_at.split('T')[0] : (inv.invoice_date || inv.date || '');
                                            const rawItems = typeof inv.items === 'string' ? JSON.parse(inv.items || '[]') : (inv.items || []);
                                            const itemNames = rawItems.map(i => i.product_name || i.name || i.description).filter(Boolean).slice(0, 3).join(', ');
                                            const itemSuffix = itemNames ? ` [${itemNames}${rawItems.length > 3 ? '...' : ''}]` : '';
                                            return (
                                                <option key={idx} value={num}>
                                                    {num} — ₹{amt}{itemSuffix} {dt ? `(${dt})` : ''}
                                                </option>
                                            );
                                        })}
                                    </select>
                                )}
                            </div>

                            {/* Multi-Product Selection & Quantity Adjustment for Return */}
                            {selectedReturnItems && selectedReturnItems.length > 0 && (
                                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '0.75rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                        <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#475569', textTransform: 'uppercase' }}>
                                            Select Products to Return ({selectedReturnItems.filter(i => i.selected).length} selected)
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const allSelected = selectedReturnItems.every(i => i.selected);
                                                const updated = selectedReturnItems.map(i => ({ ...i, selected: !allSelected }));
                                                setSelectedReturnItems(updated);
                                                const newTotal = updated.filter(i => i.selected).reduce((sum, i) => sum + (i.price * (parseFloat(i.return_quantity) || 0)), 0);
                                                setNewReturnData(prev => ({ ...prev, total_amount: newTotal.toFixed(2) }));
                                            }}
                                            style={{ background: 'none', border: 'none', color: '#BE185D', fontSize: '0.7rem', fontWeight: '750', cursor: 'pointer' }}
                                        >
                                            {selectedReturnItems.every(i => i.selected) ? 'Deselect All' : 'Select All'}
                                        </button>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '180px', overflowY: 'auto' }}>
                                        {selectedReturnItems.map((item, idx) => {
                                            return (
                                                <div 
                                                    key={idx} 
                                                    style={{ 
                                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', 
                                                        padding: '0.5rem 0.65rem', borderRadius: '10px', 
                                                        background: item.selected ? '#FFFFFF' : '#F1F5F9', 
                                                        border: item.selected ? '1px solid #CBD5E1' : '1px solid #E2E8F0',
                                                        opacity: item.selected ? 1 : 0.6
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: 0 }}>
                                                        <input 
                                                            type="checkbox"
                                                            checked={item.selected}
                                                            onChange={(e) => {
                                                                const updated = [...selectedReturnItems];
                                                                updated[idx].selected = e.target.checked;
                                                                setSelectedReturnItems(updated);
                                                                const newTotal = updated.filter(i => i.selected).reduce((sum, i) => sum + (i.price * (parseFloat(i.return_quantity) || 0)), 0);
                                                                setNewReturnData(prev => ({ ...prev, total_amount: newTotal.toFixed(2) }));
                                                            }}
                                                            style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#BE185D' }}
                                                        />
                                                        <div style={{ minWidth: 0, flex: 1 }}>
                                                            <div style={{ fontSize: '0.8rem', fontWeight: '750', color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                                {item.product_name}
                                                            </div>
                                                            <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: '600' }}>
                                                                Invoiced: {item.invoiced_quantity} {item.unit} • ₹{item.price}/{item.unit}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    {item.selected && (
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                                            <label style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '700' }}>Return Qty:</label>
                                                            <input 
                                                                type="number"
                                                                min="1"
                                                                max={item.invoiced_quantity}
                                                                value={item.return_quantity}
                                                                onChange={(e) => {
                                                                    let val = parseFloat(e.target.value);
                                                                    if (isNaN(val)) val = 1;
                                                                    if (val > item.invoiced_quantity) val = item.invoiced_quantity;
                                                                    if (val < 1) val = 1;

                                                                    const updated = [...selectedReturnItems];
                                                                    updated[idx].return_quantity = val;
                                                                    setSelectedReturnItems(updated);
                                                                    const newTotal = updated.filter(i => i.selected).reduce((sum, i) => sum + (i.price * (parseFloat(i.return_quantity) || 0)), 0);
                                                                    setNewReturnData(prev => ({ ...prev, total_amount: newTotal.toFixed(2) }));
                                                                }}
                                                                style={{ width: '55px', padding: '0.25rem 0.4rem', borderRadius: '6px', border: '1px solid #CBD5E1', textAlign: 'right', fontWeight: '700', fontSize: '0.8rem', outline: 'none' }}
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>Return Amount (₹) *</label>
                                <input 
                                    required 
                                    type="number" 
                                    step="any" 
                                    min="0"
                                    value={newReturnData.total_amount} 
                                    onKeyDown={(e) => {
                                        if (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '+') {
                                            e.preventDefault();
                                        }
                                    }}
                                    onChange={(e) => {
                                        let val = e.target.value;
                                        if (parseFloat(val) < 0) val = '0';
                                        
                                        // Remove leading zero if it's not a decimal (e.g., '05' -> '5')
                                        if (val.length > 1 && val.startsWith('0') && !val.startsWith('0.')) {
                                            val = val.replace(/^0+/, '');
                                        }
                                        
                                        setNewReturnData({ ...newReturnData, total_amount: val });
                                    }} 
                                    style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', fontWeight: 700 }} 
                                    placeholder="0.00" 
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '4px', textTransform: 'uppercase' }}>Reason / Notes</label>
                                <textarea 
                                    value={newReturnData.reason || ''} 
                                    onChange={(e) => setNewReturnData({ ...newReturnData, reason: e.target.value })} 
                                    style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.85rem', height: '60px', resize: 'none' }} 
                                    placeholder="Defective / Customer Return (e.g. Defective piece, Exchange, Damaged in transit)" 
                                />
                            </div>
                            <button 
                                type="submit" 
                                disabled={createReturnMutation.isPending} 
                                style={{ 
                                    marginTop: '0.5rem', padding: '0.75rem', 
                                    background: returnFormType === 'sales' ? 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)' : (returnFormType === 'purchase' ? 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)' : 'linear-gradient(135deg, #10B981 0%, #047857 100%)'), 
                                    color: 'white', border: 'none', borderRadius: '12px', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' 
                                }}
                            >
                                {createReturnMutation.isPending ? 'Saving...' : 'Submit & Save Record'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
            {/* MOVE TO WAREHOUSE MODAL POPUP */}
            {moveWarehouseModalReturn && (() => {
                const items = Array.isArray(moveWarehouseModalReturn.items) ? moveWarehouseModalReturn.items : [];
                const prodName = items.length > 0 ? (items[0].product_name || items[0].name) : (moveWarehouseModalReturn.product_name || 'Returned Item');
                const retQty = items.length > 0 ? (items[0].return_quantity || items[0].quantity || 1) : (moveWarehouseModalReturn.return_quantity || 1);

                const rawWh = moveWarehouseModalReturn.warehouse_name || moveWarehouseModalReturn.warehouse_id;
                const assignedWhName = (rawWh && String(rawWh).trim() !== '' && String(rawWh).trim() !== 'null' && String(rawWh).trim() !== 'undefined') ? String(rawWh).trim() : '';
                const isAlreadyAssigned = Boolean(assignedWhName) || moveWarehouseModalReturn.inspection_status === 'Assigned to Warehouse';

                if (isAlreadyAssigned) {
                    const finalWhName = assignedWhName || 'Warehouse';
                    return (
                        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, backdropFilter: 'blur(6px)', padding: '1rem' }}>
                            <div style={{ background: 'white', width: '100%', maxWidth: '440px', borderRadius: '20px', padding: '1.5rem', border: '1px solid #E2E8F0', boxShadow: '0 20px 45px -10px rgba(0,0,0,0.2)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                        <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#ECFDF5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#047857' }}>
                                            <CheckCircle2 size={20} />
                                        </div>
                                        <div>
                                            <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '850', color: '#0F172A' }}>Claim Already Completed</h4>
                                            <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 800, fontFamily: 'monospace' }}>
                                                Return Ref: {moveWarehouseModalReturn.return_number || moveWarehouseModalReturn.claim_number || `RET-${moveWarehouseModalReturn.id}`}
                                            </span>
                                        </div>
                                    </div>
                                    <button onClick={() => setMoveWarehouseModalReturn(null)} style={{ border: 'none', background: '#F1F5F9', padding: '0.4rem', borderRadius: '8px', cursor: 'pointer', color: '#64748B' }}><X size={16} /></button>
                                </div>

                                <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '12px', padding: '1.25rem', marginBottom: '1.25rem', textAlign: 'center' }}>
                                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.4rem' }}>
                                        <Warehouse size={24} color="#047857" />
                                    </div>
                                    <p style={{ margin: '0 0 0.4rem 0', fontSize: '1rem', fontWeight: '850', color: '#065F46' }}>
                                        Already assigned to: <span style={{ color: '#047857', fontWeight: '950' }}>{finalWhName}</span>
                                    </p>
                                    <p style={{ margin: 0, fontSize: '0.82rem', color: '#047857', fontWeight: '600', lineHeight: 1.4 }}>
                                        This returned product has already been moved to {finalWhName}.
                                    </p>
                                </div>

                                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '0.85rem 1rem', marginBottom: '1.25rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                                        <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '700' }}>Product:</span>
                                        <span style={{ fontSize: '0.82rem', color: '#0F172A', fontWeight: '800' }}>{prodName}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '700' }}>Quantity Returned:</span>
                                        <span style={{ fontSize: '0.82rem', color: '#047857', fontWeight: '850' }}>{retQty}</span>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setMoveWarehouseModalReturn(null)}
                                    style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: 'none', background: '#0F172A', color: 'white', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    );
                }

                return (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, backdropFilter: 'blur(6px)', padding: '1rem' }}>
                        <div style={{ background: 'white', width: '100%', maxWidth: '440px', borderRadius: '20px', padding: '1.5rem', border: '1px solid #E2E8F0', boxShadow: '0 20px 45px -10px rgba(0,0,0,0.2)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563EB' }}>
                                        <Warehouse size={20} />
                                    </div>
                                    <div>
                                        <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '850', color: '#0F172A' }}>Move Returned Products</h4>
                                        <span style={{ fontSize: '0.75rem', color: '#2563EB', fontWeight: 800, fontFamily: 'monospace' }}>
                                            Return Ref: {moveWarehouseModalReturn.return_number || `RET-${moveWarehouseModalReturn.id}`}
                                        </span>
                                    </div>
                                </div>
                                <button onClick={() => setMoveWarehouseModalReturn(null)} style={{ border: 'none', background: '#F1F5F9', padding: '0.4rem', borderRadius: '8px', cursor: 'pointer', color: '#64748B' }}><X size={16} /></button>
                            </div>

                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '0.85rem 1rem', marginBottom: '1rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                                    <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '700' }}>Product:</span>
                                    <span style={{ fontSize: '0.82rem', color: '#0F172A', fontWeight: '800' }}>{prodName}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '700' }}>Returned Quantity:</span>
                                    <span style={{ fontSize: '0.82rem', color: '#2563EB', fontWeight: '850' }}>{retQty}</span>
                                </div>
                            </div>

                            <form onSubmit={(e) => {
                                e.preventDefault();
                                if (!selectedWarehouseForMove) {
                                    alert('Please select a warehouse');
                                    return;
                                }
                                const currentReturn = moveWarehouseModalReturn;
                                const selectedWh = selectedWarehouseForMove;
                                setMoveWarehouseModalReturn(null);
                                setGotItModalData({
                                    claim: currentReturn,
                                    warehouseName: selectedWh
                                });
                            }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '6px', textTransform: 'uppercase' }}>
                                        Select Warehouse *
                                    </label>
                                    <select
                                        required
                                        value={selectedWarehouseForMove}
                                        onChange={(e) => setSelectedWarehouseForMove(e.target.value)}
                                        style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.88rem', fontWeight: '600', background: 'white', cursor: 'pointer' }}
                                    >
                                        <option value="">-- Select Store / Warehouse --</option>
                                        {dbWarehousesList.map((wh, idx) => (
                                            <option key={idx} value={wh.name || wh.id}>
                                                {wh.name} {wh.code ? `(${wh.code})` : ''} {wh.location ? `— ${wh.location}` : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                                    <button
                                        type="button"
                                        onClick={() => setMoveWarehouseModalReturn(null)}
                                        style={{ padding: '0.6rem 1.1rem', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#F8FAFC', color: '#475569', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer' }}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={assignWarehouseMutation.isPending}
                                        style={{ padding: '0.6rem 1.4rem', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)', color: 'white', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer', opacity: assignWarehouseMutation.isPending ? 0.7 : 1 }}
                                    >
                                        {assignWarehouseMutation.isPending ? 'Submitting...' : 'Move to Warehouse'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                );
            })()}
            {/* GOT IT CONFIRMATION MODAL */}
            {gotItModalData && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1300, backdropFilter: 'blur(6px)', padding: '1rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '380px', borderRadius: '20px', padding: '2rem 1.5rem', border: '1px solid #E2E8F0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.25rem' }}>
                        <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563EB', border: '1px solid #BFDBFE', margin: '0 auto' }}>
                            <Info size={26} />
                        </div>
                        <div>
                            <h3 style={{ margin: '0 0 0.4rem 0', fontSize: '1.05rem', fontWeight: '850', color: '#0F172A' }}>
                                Warranty Claim #{gotItModalData.claim.claim_number || gotItModalData.claim.return_number || (gotItModalData.claim.id ? `RET-${gotItModalData.claim.id}` : '')}
                            </h3>
                            <p style={{ margin: 0, fontSize: '0.95rem', fontWeight: '700', color: '#334155' }}>
                                Product: {gotItModalData.claim.product_name || gotItModalData.claim.item_name || 'Product'}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                const targetClaim = gotItModalData.claim;
                                const targetWh = gotItModalData.warehouseName;
                                setGotItModalData(null);
                                assignWarehouseMutation.mutate({
                                    returnId: targetClaim.id,
                                    warehouseName: targetWh,
                                    status: 'Done',
                                    targetClaim: targetClaim
                                });
                            }}
                            style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', background: '#3B82F6', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)', transition: 'all 0.2s' }}
                        >
                            Got it
                        </button>
                    </div>
                </div>
            )}
            {/* CLM VIEW DETAIL MODAL */}
            {selectedClmDetail && (() => {
                const pDate = getFormattedPurchaseDate(selectedClmDetail);
                const wPeriod = getWarrantyPeriodText(selectedClmDetail);
                const progress = calculateWarrantyProgress(selectedClmDetail);
                const claimRef = selectedClmDetail.claim_number || selectedClmDetail.return_number || `CLM-${selectedClmDetail.id}`;

                return (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1300, backdropFilter: 'blur(6px)', padding: '1rem' }}>
                        <div style={{ background: 'white', width: '100%', maxWidth: '420px', borderRadius: '20px', padding: '1.75rem 1.5rem', border: '1px solid #E2E8F0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#D1FAE5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#047857' }}>
                                        <ShieldCheck size={20} />
                                    </div>
                                    <div>
                                        <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '850', color: '#0F172A' }}>Warranty Claim Details</h4>
                                        <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: '800', fontFamily: 'monospace' }}>
                                            Claim Ref: {claimRef}
                                        </span>
                                    </div>
                                </div>
                                <button onClick={() => setSelectedClmDetail(null)} style={{ border: 'none', background: '#F1F5F9', padding: '0.4rem', borderRadius: '8px', cursor: 'pointer', color: '#64748B' }}>
                                    <X size={16} />
                                </button>
                            </div>

                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', marginBottom: '1.25rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.82rem', color: '#64748B', fontWeight: '700' }}>Purchase Date:</span>
                                    <span style={{ fontSize: '0.9rem', color: '#0F172A', fontWeight: '850' }}>{pDate}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.82rem', color: '#64748B', fontWeight: '700' }}>Warranty Period:</span>
                                    <span style={{ fontSize: '0.9rem', color: '#047857', fontWeight: '850' }}>{wPeriod}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '0.82rem', color: '#64748B', fontWeight: '700' }}>Warranty Progress:</span>
                                    <span style={{ fontSize: '0.9rem', color: '#2563EB', fontWeight: '850' }}>{progress.progressText}</span>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSelectedClmDetail(null)}
                                style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', background: '#047857', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(4, 120, 87, 0.25)', transition: 'all 0.2s' }}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                );
            })()}
            {/* Supplier Portal View (Confirm Order & Availability Response) Modal */}
            {isSupplierViewModalOpen && supplierViewPO && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1300, backdropFilter: 'blur(6px)', padding: '1.5rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '780px', borderRadius: '28px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', overflow: 'hidden', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
                        {/* Header Banner */}
                        <div style={{ padding: '1.5rem', background: 'linear-gradient(135deg, #1E40AF 0%, #1D4ED8 100%)', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <Globe size={24} />
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800' }}>Cliks Website — Supplier Order Confirmation</h3>
                                    <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.9 }}>Supplier View for Purchase Request #{supplierViewPO.purchase_number}</p>
                                </div>
                            </div>
                            <button onClick={() => setIsSupplierViewModalOpen(false)} style={{ border: 'none', background: 'rgba(255,255,255,0.2)', color: 'white', padding: '0.4rem', borderRadius: '8px', cursor: 'pointer' }}>
                                <X size={20} />
                            </button>
                        </div>

                        {/* Order Body */}
                        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            {/* Alert Banner */}
                            <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '16px', padding: '1rem 1.25rem', color: '#1E40AF', fontSize: '0.9rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <Info size={20} color="#1D4ED8" />
                                <span>THIS DEALER HAS REQUESTED THESE PRODUCTS FROM YOU.</span>
                            </div>

                            {/* Order Demographics */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', background: '#F8FAFC', padding: '1.25rem', borderRadius: '16px', border: '1px solid #F1F5F9' }}>
                                <div>
                                    <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', display: 'block' }}>Dealer / Business Name</span>
                                    <strong style={{ fontSize: '0.95rem', color: '#1E293B' }}>{supplierViewPO.dealer_name || 'CLIKS Dealer Store'}</strong>
                                </div>
                                <div>
                                    <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', display: 'block' }}>Supplier Name</span>
                                    <strong style={{ fontSize: '0.95rem', color: '#1E293B' }}>{supplierViewPO.supplier_name}</strong>
                                </div>
                                <div>
                                    <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', display: 'block' }}>Order Date</span>
                                    <strong style={{ fontSize: '0.95rem', color: '#1E293B' }}>{supplierViewPO.purchase_date}</strong>
                                </div>
                            </div>

                            {/* Response Selection Options (If Pending) */}
                            {(!supplierViewPO.supplier_confirmation_status || supplierViewPO.supplier_confirmation_status === 'PENDING' || supplierViewPO.supplier_confirmation_status === 'PENDING SUPPLIER CONFIRMATION' || supplierViewPO.supplier_confirmation_status === 'Unpaid' || supplierViewPO.supplier_confirmation_status === 'Draft') && (
                                <div style={{ background: '#F8FAFC', padding: '1.25rem', borderRadius: '16px', border: '1px solid #E2E8F0' }}>
                                    <label style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', display: 'block', marginBottom: '0.75rem' }}>
                                        Select Supplier Response Option
                                    </label>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.6rem' }}>
                                        <button
                                            type="button"
                                            onClick={() => setSupplierResponseMode('CONFIRMED')}
                                            style={{
                                                padding: '0.65rem 0.5rem', borderRadius: '12px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer',
                                                border: supplierResponseMode === 'CONFIRMED' ? '2px solid #10B981' : '1px solid #CBD5E1',
                                                background: supplierResponseMode === 'CONFIRMED' ? '#ECFDF5' : 'white',
                                                color: supplierResponseMode === 'CONFIRMED' ? '#047857' : '#475569',
                                                boxShadow: supplierResponseMode === 'CONFIRMED' ? '0 4px 12px rgba(16,185,129,0.15)' : 'none'
                                            }}
                                        >
                                            ✓ Confirm Order
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSupplierResponseMode('PARTIALLY_AVAILABLE')}
                                            style={{
                                                padding: '0.65rem 0.5rem', borderRadius: '12px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer',
                                                border: supplierResponseMode === 'PARTIALLY_AVAILABLE' ? '2px solid #F97316' : '1px solid #CBD5E1',
                                                background: supplierResponseMode === 'PARTIALLY_AVAILABLE' ? '#FFF7ED' : 'white',
                                                color: supplierResponseMode === 'PARTIALLY_AVAILABLE' ? '#C2410C' : '#475569',
                                                boxShadow: supplierResponseMode === 'PARTIALLY_AVAILABLE' ? '0 4px 12px rgba(249,115,22,0.15)' : 'none'
                                            }}
                                        >
                                            ⚠ Less Qty Available
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSupplierResponseMode('NOT_AVAILABLE')}
                                            style={{
                                                padding: '0.65rem 0.5rem', borderRadius: '12px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer',
                                                border: supplierResponseMode === 'NOT_AVAILABLE' ? '2px solid #EF4444' : '1px solid #CBD5E1',
                                                background: supplierResponseMode === 'NOT_AVAILABLE' ? '#FEF2F2' : 'white',
                                                color: supplierResponseMode === 'NOT_AVAILABLE' ? '#B91C1C' : '#475569',
                                                boxShadow: supplierResponseMode === 'NOT_AVAILABLE' ? '0 4px 12px rgba(239,68,68,0.15)' : 'none'
                                            }}
                                        >
                                            ✕ Product Not Available
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSupplierResponseMode('AVAILABLE_LATER')}
                                            style={{
                                                padding: '0.65rem 0.5rem', borderRadius: '12px', fontSize: '0.78rem', fontWeight: '800', cursor: 'pointer',
                                                border: supplierResponseMode === 'AVAILABLE_LATER' ? '2px solid #3B82F6' : '1px solid #CBD5E1',
                                                background: supplierResponseMode === 'AVAILABLE_LATER' ? '#EFF6FF' : 'white',
                                                color: supplierResponseMode === 'AVAILABLE_LATER' ? '#1D4ED8' : '#475569',
                                                boxShadow: supplierResponseMode === 'AVAILABLE_LATER' ? '0 4px 12px rgba(59,130,246,0.15)' : 'none'
                                            }}
                                        >
                                            📅 Available Later
                                        </button>
                                    </div>

                                    {supplierResponseMode === 'AVAILABLE_LATER' && (
                                        <div style={{ marginTop: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.75rem', background: '#EFF6FF', padding: '0.75rem 1rem', borderRadius: '10px', border: '1px solid #BFDBFE' }}>
                                            <label style={{ fontSize: '0.82rem', fontWeight: '800', color: '#1E40AF' }}>Expected Available Date:</label>
                                            <input
                                                type="date"
                                                value={expectedAvailableDate}
                                                onChange={(e) => setExpectedAvailableDate(e.target.value)}
                                                style={{ padding: '0.4rem 0.75rem', borderRadius: '8px', border: '1px solid #3B82F6', fontSize: '0.85rem', fontWeight: '800', outline: 'none', background: 'white' }}
                                            />
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Requested Product List */}
                            <div>
                                <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#475569', marginBottom: '0.6rem', textTransform: 'uppercase' }}>Requested Products & Quantities</h4>
                                <div style={{ border: '1px solid #E2E8F0', borderRadius: '16px', overflow: 'hidden' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                                        <thead>
                                            <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                                <th style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#475569' }}>Product Name</th>
                                                <th style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#475569', textAlign: 'right' }}>Requested Qty</th>
                                                <th style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#475569', textAlign: 'right' }}>Available Qty</th>
                                                <th style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#475569' }}>Unit</th>
                                                <th style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#475569', textAlign: 'right' }}>Unit Price</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {supplierViewPO.items && supplierViewPO.items.length > 0 ? (
                                                supplierViewPO.items.map((item, idx) => {
                                                    const isPending = !supplierViewPO.supplier_confirmation_status || supplierViewPO.supplier_confirmation_status === 'PENDING' || supplierViewPO.supplier_confirmation_status === 'PENDING SUPPLIER CONFIRMATION' || supplierViewPO.supplier_confirmation_status === 'Unpaid';
                                                    const curAvail = itemAvailableQtys[idx] !== undefined ? itemAvailableQtys[idx] : (item.available_quantity !== undefined ? item.available_quantity : item.quantity);
                                                    return (
                                                        <tr key={idx} style={{ borderBottom: idx < supplierViewPO.items.length - 1 ? '1px solid #F1F5F9' : 'none' }}>
                                                            <td style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#1E293B' }}>{item.product_name}</td>
                                                            <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: '800', color: '#1D4ED8' }}>{item.quantity}</td>
                                                            <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                                                                {isPending && supplierResponseMode === 'PARTIALLY_AVAILABLE' ? (
                                                                    <input
                                                                        type="number"
                                                                        min="0"
                                                                        max={item.quantity}
                                                                        value={curAvail}
                                                                        onChange={(e) => setItemAvailableQtys({ ...itemAvailableQtys, [idx]: e.target.value })}
                                                                        style={{ width: '70px', padding: '0.3rem 0.5rem', borderRadius: '8px', border: '2px solid #F97316', textAlign: 'right', fontWeight: '800', color: '#C2410C', background: '#FFF7ED' }}
                                                                    />
                                                                ) : (
                                                                    <span style={{ fontWeight: '800', color: supplierViewPO.supplier_confirmation_status === 'PARTIALLY_AVAILABLE' ? '#C2410C' : (supplierViewPO.supplier_confirmation_status === 'NOT_AVAILABLE' ? '#DC2626' : '#15803D') }}>
                                                                        {supplierViewPO.supplier_confirmation_status === 'NOT_AVAILABLE' ? 0 : curAvail}
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td style={{ padding: '0.75rem 1rem', fontWeight: '700', color: '#475569' }}>{item.primary_unit || item.unit || 'pcs'}</td>
                                                            <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: '700', color: '#475569' }}>{formatCurrency(item.purchase_price || item.price || 0)}</td>
                                                        </tr>
                                                    );
                                                })
                                            ) : (
                                                <tr>
                                                    <td colSpan={5} style={{ padding: '1rem', textAlign: 'center', color: '#94A3B8' }}>No specific item details listed</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* Footer Action */}
                        <div style={{ padding: '1.25rem 1.5rem', background: '#F8FAFC', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            {(() => {
                                const st = supplierViewPO.supplier_confirmation_status || supplierViewPO.supplier_response_type || supplierViewPO.status;
                                let badgeText = 'PENDING SUPPLIER CONFIRMATION';
                                let badgeColor = '#B45309';

                                if (st === 'CONFIRMED') {
                                    badgeText = 'CONFIRMED BY SUPPLIER';
                                    badgeColor = '#15803D';
                                } else if (st === 'PARTIALLY_AVAILABLE') {
                                    badgeText = 'PARTIALLY AVAILABLE / WAITING FOR BUYER RESPONSE';
                                    badgeColor = '#C2410C';
                                } else if (st === 'PARTIAL_ACCEPTED') {
                                    badgeText = 'BUYER ACCEPTED AVAILABLE QUANTITY';
                                    badgeColor = '#15803D';
                                } else if (st === 'PARTIAL_REJECTED') {
                                    badgeText = 'BUYER REJECTED AVAILABLE QUANTITY';
                                    badgeColor = '#DC2626';
                                } else if (st === 'NOT_AVAILABLE') {
                                    badgeText = 'PRODUCT NOT AVAILABLE / WAITING FOR BUYER RESPONSE';
                                    badgeColor = '#DC2626';
                                } else if (st === 'AVAILABLE_LATER') {
                                    badgeText = `WAITING FOR SUPPLIER — AVAILABLE ON ${supplierViewPO.expected_available_date || 'EXPECTED DATE'}`;
                                    badgeColor = '#1D4ED8';
                                }

                                return (
                                    <span style={{ fontSize: '0.8rem', color: '#64748B', fontWeight: '600' }}>
                                        Status: <strong style={{ color: badgeColor }}>{badgeText}</strong>
                                    </span>
                                );
                            })()}

                            {(() => {
                                const st = supplierViewPO.supplier_confirmation_status || supplierViewPO.supplier_response_type || supplierViewPO.status;

                                if (st === 'DATE_ACCEPTED_BY_CUSTOMER' || st === 'DATE_ACCEPTED') {
                                    return (
                                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                                            <button
                                                type="button"
                                                disabled={isConfirmingPO}
                                                onClick={() => handleConfirmPOBySupplier(supplierViewPO.id, 'SUPPLIER_DECLINED')}
                                                style={{
                                                    padding: '0.75rem 1.25rem', borderRadius: '12px',
                                                    background: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
                                                    color: 'white', border: 'none', fontWeight: '800', fontSize: '0.9rem', cursor: 'pointer',
                                                    boxShadow: '0 4px 12px rgba(239,68,68,0.25)', display: 'flex', alignItems: 'center', gap: '0.4rem'
                                                }}
                                            >
                                                <X size={16} /> Say No to Him
                                            </button>
                                            <button
                                                type="button"
                                                disabled={isConfirmingPO}
                                                onClick={() => handleConfirmPOBySupplier(supplierViewPO.id, 'PRODUCT_SENT')}
                                                style={{
                                                    padding: '0.75rem 1.75rem', borderRadius: '12px',
                                                    background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                                                    color: 'white', border: 'none', fontWeight: '800', fontSize: '0.92rem', cursor: 'pointer',
                                                    boxShadow: '0 8px 16px rgba(16,185,129,0.25)', display: 'flex', alignItems: 'center', gap: '0.5rem'
                                                }}
                                            >
                                                <CheckCircle2 size={18} /> {isConfirmingPO ? 'SUBMITTING...' : 'Sent'}
                                            </button>
                                        </div>
                                    );
                                }

                                const isResponded = st === 'CONFIRMED' || st === 'PARTIALLY_AVAILABLE' || st === 'NOT_AVAILABLE' || st === 'AVAILABLE_LATER' || st === 'PARTIAL_ACCEPTED' || st === 'PARTIAL_REJECTED' || st === 'DATE_DECLINED_BY_CUSTOMER' || st === 'PRODUCT_SENT' || st === 'SUPPLIER_DECLINED';

                                if (isResponded) {
                                    let respLabel = 'Response Submitted';
                                    let respBg = '#F0FDF4';
                                    let respClr = '#15803D';
                                    if (st === 'PARTIALLY_AVAILABLE') {
                                        respBg = '#FFF7ED'; respClr = '#C2410C'; respLabel = 'Partially Available Submitted';
                                    } else if (st === 'PARTIAL_ACCEPTED') {
                                        respBg = '#F0FDF4'; respClr = '#15803D'; respLabel = 'Buyer Accepted Available Qty';
                                    } else if (st === 'PARTIAL_REJECTED') {
                                        respBg = '#FEF2F2'; respClr = '#DC2626'; respLabel = 'Buyer Rejected Available Qty';
                                    } else if (st === 'NOT_AVAILABLE') {
                                        respBg = '#FEF2F2'; respClr = '#DC2626'; respLabel = 'Not Available Submitted';
                                    } else if (st === 'AVAILABLE_LATER') {
                                        respBg = '#EFF6FF'; respClr = '#1D4ED8'; respLabel = 'Available Later Submitted — Waiting for Buyer Approval';
                                    } else if (st === 'DATE_DECLINED_BY_CUSTOMER') {
                                        respBg = '#FEF2F2'; respClr = '#DC2626'; respLabel = 'Buyer Declined Proposed Available Date';
                                    } else if (st === 'PRODUCT_SENT') {
                                        respBg = '#F0FDF4'; respClr = '#15803D'; respLabel = 'Product Sent Successfully';
                                    } else if (st === 'SUPPLIER_DECLINED') {
                                        respBg = '#FEF2F2'; respClr = '#DC2626'; respLabel = 'Supplier Declined Order';
                                    }
                                    return (
                                        <span style={{ padding: '0.6rem 1.25rem', borderRadius: '12px', background: respBg, color: respClr, fontWeight: '800', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                            <CheckCircle2 size={16} /> {respLabel}
                                        </span>
                                    );
                                }

                                let btnGradient = 'linear-gradient(135deg, #10B981 0%, #059669 100%)';
                                let btnText = 'CONFIRM ORDER';
                                let btnShadow = 'rgba(16, 185, 129, 0.25)';

                                if (supplierResponseMode === 'PARTIALLY_AVAILABLE') {
                                    btnGradient = 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)';
                                    btnText = 'SUBMIT AVAILABLE QUANTITY';
                                    btnShadow = 'rgba(249, 115, 22, 0.25)';
                                } else if (supplierResponseMode === 'NOT_AVAILABLE') {
                                    btnGradient = 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)';
                                    btnText = 'MARK AS NOT AVAILABLE';
                                    btnShadow = 'rgba(239, 68, 68, 0.25)';
                                } else if (supplierResponseMode === 'AVAILABLE_LATER') {
                                    btnGradient = 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)';
                                    btnText = 'SET AVAILABLE DATE';
                                    btnShadow = 'rgba(59, 130, 246, 0.25)';
                                }

                                return (
                                    <button
                                        type="button"
                                        disabled={isConfirmingPO}
                                        onClick={() => handleConfirmPOBySupplier(supplierViewPO.id || supplierViewPO.purchase_id)}
                                        style={{
                                            padding: '0.75rem 1.75rem', borderRadius: '12px',
                                            background: btnGradient,
                                            color: 'white', border: 'none', fontWeight: '800', fontSize: '0.92rem', cursor: 'pointer',
                                            boxShadow: `0 8px 16px ${btnShadow}`, display: 'flex', alignItems: 'center', gap: '0.5rem'
                                        }}
                                    >
                                        <CheckCircle2 size={18} /> {isConfirmingPO ? 'SUBMITTING...' : btnText}
                                    </button>
                                );
                            })()}
                        </div>
                    </div>
                </div>
            )}

            {/* DISPATCH SHIPMENT / CREATE DELIVERY CHALLAN MODAL */}
            {isDispatchModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050, backdropFilter: 'blur(8px)' }}>
                    <div style={{ background: 'white', width: '780px', maxWidth: '94vw', maxHeight: '90vh', borderRadius: '24px', overflowY: 'auto', padding: '2.25rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '1rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#DCF2E4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1B6B3A' }}>
                                    <Truck size={22} />
                                </div>
                                <div>
                                    <h2 style={{ fontSize: '1.35rem', fontWeight: '850', color: '#064E3B', margin: 0 }}>Dispatch Shipment & Issue Challan</h2>
                                    <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '0.15rem 0 0 0' }}>Assign courier/driver, attach sales order, and initiate logistics transit</p>
                                </div>
                            </div>
                            <button 
                                type="button" 
                                onClick={() => setIsDispatchModalOpen(false)} 
                                style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '10px', cursor: 'pointer', color: '#64748B' }}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateDispatch} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            {/* SECTION 1: LINKED INVOICE & BASIC FIELDS */}
                            <div style={{ background: '#FAFDFB', padding: '1.25rem', borderRadius: '16px', border: '1px solid #DCF2E4' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                    <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1B6B3A', textTransform: 'uppercase', margin: 0 }}>
                                        📌 1. Link Sales Invoice & Basic Details
                                    </h4>
                                    <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '600' }}>Quick auto-fill from current orders</span>
                                </div>
                                
                                <div style={{ marginBottom: '1rem' }}>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#475569', marginBottom: '0.4rem' }}>
                                        Select Existing Invoice / Order (Optional)
                                    </label>
                                    <select 
                                        value={dispatchFormData.linked_invoice_id}
                                        onChange={e => handleSelectInvoiceForDispatch(e.target.value)}
                                        style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600', background: 'white' }}
                                    >
                                        <option value="">-- Choose Sales Invoice to Auto-populate Consignee & Items --</option>
                                        {(invoices || []).map(inv => (
                                            <option key={inv.id} value={inv.invoice_number || inv.id}>
                                                {inv.invoice_number || `INV-${inv.id}`} • {inv.client_name} ({formatCurrency(inv.total_amount || inv.amount || 0)}) • {inv.status || 'Active'}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>Delivery Reference No *</label>
                                        <input 
                                            type="text" 
                                            required
                                            value={dispatchFormData.delivery_number}
                                            onChange={e => setDispatchFormData({ ...dispatchFormData, delivery_number: e.target.value })}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>Dispatch Date *</label>
                                        <input 
                                            type="date" 
                                            required
                                            value={dispatchFormData.delivery_date}
                                            onChange={e => setDispatchFormData({ ...dispatchFormData, delivery_date: e.target.value, estimated_delivery_date: e.target.value })}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>Initial Status</label>
                                        <select 
                                            value={dispatchFormData.delivery_status}
                                            onChange={e => setDispatchFormData({ ...dispatchFormData, delivery_status: e.target.value })}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600', background: 'white' }}
                                        >
                                            <option value="Packed">Packed</option>
                                            <option value="Dispatched">Dispatched</option>
                                            <option value="Out For Delivery">Out For Delivery</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 2: SHIPPING ADDRESS & RECEIVER */}
                            <div style={{ background: '#FAFDFB', padding: '1.25rem', borderRadius: '16px', border: '1px solid #DCF2E4' }}>
                                <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1B6B3A', textTransform: 'uppercase', marginBottom: '0.85rem' }}>📍 2. Shipping Address & Receiver</h4>
                                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem', marginBottom: '0.85rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>Receiver / Customer Name *</label>
                                        <input 
                                            type="text" 
                                            required
                                            placeholder="e.g. Aman Deep"
                                            value={dispatchFormData.customer_name}
                                            onChange={e => setDispatchFormData({ ...dispatchFormData, customer_name: e.target.value })}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>City / Pincode *</label>
                                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                                            <input 
                                                type="text" 
                                                placeholder="Pune"
                                                value={dispatchFormData.city}
                                                onChange={e => setDispatchFormData({ ...dispatchFormData, city: e.target.value })}
                                                style={{ width: '60%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                            />
                                            <input 
                                                type="text" 
                                                placeholder="411016"
                                                value={dispatchFormData.pincode}
                                                onChange={e => setDispatchFormData({ ...dispatchFormData, pincode: e.target.value })}
                                                style={{ width: '40%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                            />
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>Full Shipping Address *</label>
                                    <input 
                                        type="text" 
                                        required
                                        placeholder="Flat / Office / Street address..."
                                        value={dispatchFormData.shipping_address}
                                        onChange={e => setDispatchFormData({ ...dispatchFormData, shipping_address: e.target.value })}
                                        style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                    />
                                </div>
                            </div>

                            {/* SECTION 3: WAREHOUSE DISPATCH & CHALLAN */}
                            <div style={{ background: '#FAFDFB', padding: '1.25rem', borderRadius: '16px', border: '1px solid #DCF2E4' }}>
                                <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1B6B3A', textTransform: 'uppercase', marginBottom: '0.85rem' }}>📦 3. Packing & Challan Specs</h4>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.85rem', marginBottom: '0.85rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>Warehouse</label>
                                        <select 
                                            value={dispatchFormData.warehouse_id}
                                            onChange={e => setDispatchFormData({ ...dispatchFormData, warehouse_id: e.target.value })}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600', background: 'white' }}
                                        >
                                            <option value="WH-MAIN-01">WH-MAIN-01 (Pune)</option>
                                            <option value="WH-TECH-02">WH-TECH-02 (Hinjewadi)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>Package Count</label>
                                        <input 
                                            type="number" 
                                            min="1"
                                            value={dispatchFormData.package_count}
                                            onChange={e => setDispatchFormData({ ...dispatchFormData, package_count: parseInt(e.target.value) || 1 })}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>Total Weight (Kg)</label>
                                        <input 
                                            type="number" 
                                            step="0.1"
                                            value={dispatchFormData.package_weight}
                                            onChange={e => setDispatchFormData({ ...dispatchFormData, package_weight: parseFloat(e.target.value) || 1.0 })}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>Challan Type</label>
                                        <select 
                                            value={dispatchFormData.challan_type}
                                            onChange={e => setDispatchFormData({ ...dispatchFormData, challan_type: e.target.value })}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600', background: 'white' }}
                                        >
                                            <option value="GST">GST Challan</option>
                                            <option value="Non-GST">Non-GST Challan</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>Packaging Remarks</label>
                                    <input 
                                        type="text" 
                                        placeholder="Fragile items, urgent priority, delivery notes..."
                                        value={dispatchFormData.packaging_notes}
                                        onChange={e => setDispatchFormData({ ...dispatchFormData, packaging_notes: e.target.value })}
                                        style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                    />
                                </div>
                            </div>

                            {/* SECTION 4: FLEET & COURIER ASSIGNMENT */}
                            <div style={{ background: '#FAFDFB', padding: '1.25rem', borderRadius: '16px', border: '1px solid #DCF2E4' }}>
                                <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#1B6B3A', textTransform: 'uppercase', marginBottom: '0.85rem' }}>👨💼 4. Fleet & Courier Assignment</h4>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.85rem' }}>
                                    <div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', margin: 0 }}>Internal Delivery Driver</label>
                                            <button 
                                                type="button" 
                                                onClick={() => {
                                                    setEditingDriver(null);
                                                    setDriverFormData({ name: '', vehicle_number: '', vehicle_type: 'Van', mobile: '', status: 'Available' });
                                                    setIsDriverModalOpen(true);
                                                }}
                                                style={{ border: 'none', background: 'none', color: '#166534', fontSize: '0.72rem', fontWeight: '800', cursor: 'pointer', padding: 0 }}
                                            >
                                                + Add New
                                            </button>
                                        </div>
                                        <select 
                                            value={dispatchFormData.delivery_staff_id}
                                            onChange={e => handleSelectStaffForDispatch(e.target.value)}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600', background: 'white' }}
                                        >
                                            <option value="">Select Internal Driver</option>
                                            {deliveryStaff.map(s => (
                                                <option key={s.staff_id || s.id} value={s.staff_id || s.id}>{s.name} ({s.vehicle || s.vehicle_number}) - {s.status}</option>
                                            ))}
                                            <option value="__ADD_NEW__" style={{ color: '#166534', fontWeight: '800' }}>+ Register New Driver...</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>Courier Company</label>
                                        <input 
                                            type="text" 
                                            placeholder="CLIKS Logistics / Delhivery"
                                            value={dispatchFormData.courier_name}
                                            onChange={e => setDispatchFormData({ ...dispatchFormData, courier_name: e.target.value })}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#64748B', marginBottom: '0.4rem' }}>Tracking Reference ID</label>
                                        <input 
                                            type="text" 
                                            placeholder="TRK998248102"
                                            value={dispatchFormData.tracking_number}
                                            onChange={e => setDispatchFormData({ ...dispatchFormData, tracking_number: e.target.value })}
                                            style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                        />
                                    </div>
                                </div>
                            </div>

                            <button 
                                type="submit"
                                style={{ 
                                    width: '100%', padding: '1rem', borderRadius: '12px', 
                                    background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', 
                                    color: 'white', border: 'none', fontWeight: '800', fontSize: '1rem', 
                                    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                                    boxShadow: '0 8px 20px rgba(27, 107, 58, 0.25)', marginTop: '0.25rem'
                                }}
                            >
                                <Truck size={18} /> Generate Challan & Dispatch Shipment
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Challan & Confirm Verification Modal */}
            {selectedChallanConfirm && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050, backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', width: '560px', maxWidth: '92vw', borderRadius: '24px', padding: '2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                            <div>
                                <h3 style={{ fontSize: '1.2rem', fontWeight: '850', color: '#0F172A', margin: '0 0 0.2rem 0' }}>Shipment Dispatch & Challan Verification</h3>
                                <span style={{ fontSize: '0.8rem', color: '#64748B' }}>Challan No: <strong style={{ color: '#047857' }}>{selectedChallanConfirm.challan_number}</strong></span>
                            </div>
                            <button onClick={() => setSelectedChallanConfirm(null)} style={{ border: 'none', background: '#F1F5F9', padding: '0.45rem', borderRadius: '10px', cursor: 'pointer', color: '#64748B' }}>
                                <X size={18} />
                            </button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <div style={{ background: '#F8FAFC', padding: '1rem', borderRadius: '14px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                                    <span style={{ color: '#64748B' }}>Consignee / Customer:</span>
                                    <strong style={{ color: '#0F172A' }}>{selectedChallanConfirm.customer_name}</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                                    <span style={{ color: '#64748B' }}>Delivery Address:</span>
                                    <strong style={{ color: '#0F172A', textAlign: 'right', maxWidth: '60%' }}>{selectedChallanConfirm.shipping_address}, {selectedChallanConfirm.city}</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                                    <span style={{ color: '#64748B' }}>Assigned Driver:</span>
                                    <strong style={{ color: '#0F172A' }}>{selectedChallanConfirm.driver_name || 'Pending'} ({selectedChallanConfirm.vehicle_number || 'N/A'})</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span style={{ color: '#64748B' }}>Tracking Reference:</span>
                                    <strong style={{ color: '#047857' }}>{selectedChallanConfirm.tracking_number || 'TRK-DIRECT'}</strong>
                                </div>
                            </div>

                            <div style={{ background: '#FAFDFB', border: '1px solid #DCF2E4', padding: '1rem', borderRadius: '14px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                    <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: '#166534', margin: 0, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                        <Smartphone size={16} /> OTP Delivery Verification
                                    </h4>
                                    {selectedChallanConfirm.delivery_status === 'Delivered' && (
                                        <span style={{ fontSize: '0.7rem', fontWeight: '800', background: '#DCF2E4', color: '#1B6B3A', padding: '0.15rem 0.5rem', borderRadius: '6px' }}>
                                            ✓ VERIFIED &amp; DELIVERED
                                        </span>
                                    )}
                                </div>
                                <p style={{ fontSize: '0.78rem', color: '#475569', margin: '0 0 0.75rem 0' }}>
                                    Customer Verification Code: <button type="button" onClick={() => setConfirmOtp(selectedChallanConfirm.otp_code || '5829')} title="Click to autofill" style={{ background: '#FEF3C7', color: '#92400E', padding: '0.15rem 0.45rem', borderRadius: '4px', border: 'none', fontWeight: '800', cursor: 'pointer', fontFamily: 'monospace' }}>{selectedChallanConfirm.otp_code || '5829'}</button> <span style={{ fontSize: '0.72rem', color: '#64748B' }}>(click to autofill)</span>
                                </p>
                                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                                    <input 
                                        type="text" 
                                        placeholder="Enter Customer OTP..."
                                        value={confirmOtp}
                                        onChange={(e) => setConfirmOtp(e.target.value)}
                                        style={{ flex: 1, padding: '0.55rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '700' }}
                                    />
                                    <button
                                        type="button"
                                        disabled={isVerifyingOtp}
                                        onClick={async () => {
                                            const entered = confirmOtp.trim();
                                            const expected = String(selectedChallanConfirm.otp_code || '5829').trim();
                                            if (!entered) {
                                                alert('Please enter the customer OTP verification code.');
                                                return;
                                            }
                                            if (entered !== expected) {
                                                alert(`❌ Invalid OTP Code!\n\nPlease enter the correct verification code (${expected}) provided by the customer.`);
                                                return;
                                            }

                                            setIsVerifyingOtp(true);
                                            try {
                                                await complianceService.confirmDeliveryChallan(
                                                    selectedChallanConfirm.id || selectedChallanConfirm.challan_number,
                                                    {
                                                        otp_code: entered,
                                                        delivery_id: selectedChallanConfirm.delivery_id,
                                                        challan_number: selectedChallanConfirm.challan_number
                                                    }
                                                );
                                            } catch (confirmErr) {
                                                console.warn('[Compliance] Server confirm challan error:', confirmErr.message);
                                            } finally {
                                                setIsVerifyingOtp(false);
                                            }

                                            const deliveredDate = new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                                            const updated = billingDeliveries.map(d => {
                                                if (d.delivery_id === selectedChallanConfirm.delivery_id || d.challan_number === selectedChallanConfirm.challan_number) {
                                                    return {
                                                        ...d,
                                                        delivery_status: 'Delivered',
                                                        dispatch_status: 'delivered',
                                                        is_verified: true,
                                                        verified_at: new Date().toISOString(),
                                                        delivered_date: deliveredDate
                                                    };
                                                }
                                                return d;
                                            });

                                            setBillingDeliveries(updated);
                                            try {
                                                localStorage.setItem('cliks_deliveries', JSON.stringify(updated));
                                            } catch (err) {}

                                            alert(`✅ Delivery Challan #${selectedChallanConfirm.challan_number} verified and confirmed as Delivered!`);
                                            setSelectedChallanConfirm(null);
                                            setConfirmOtp('');
                                        }}
                                        style={{
                                            padding: '0.55rem 1.1rem',
                                            borderRadius: '8px',
                                            background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)',
                                            color: 'white',
                                            border: 'none',
                                            fontWeight: '750',
                                            fontSize: '0.82rem',
                                            cursor: isVerifyingOtp ? 'not-allowed' : 'pointer',
                                            opacity: isVerifyingOtp ? 0.7 : 1,
                                            whiteSpace: 'nowrap'
                                        }}
                                    >
                                        {isVerifyingOtp ? 'Verifying...' : 'Confirm Delivery ✓'}
                                    </button>
                                </div>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                                <button
                                    type="button"
                                    onClick={() => {
                                        window.print();
                                    }}
                                    style={{ padding: '0.55rem 1rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: 'white', color: '#334155', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer' }}
                                >
                                    Print Challan
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedChallanConfirm(null)}
                                    style={{ padding: '0.55rem 1rem', borderRadius: '8px', border: 'none', background: '#F1F5F9', color: '#475569', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer' }}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Add / Edit Delivery Driver Modal */}
            {isDriverModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', width: '500px', maxWidth: '92vw', borderRadius: '24px', padding: '2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#DCF2E4', color: '#166534', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Truck size={20} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: '1.15rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>
                                        {editingDriver ? 'Edit Delivery Driver' : 'Register New Delivery Driver'}
                                    </h3>
                                    <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '0.15rem 0 0 0' }}>
                                        {editingDriver ? 'Update fleet vehicle and contact information' : 'Add an internal business driver to your delivery fleet'}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => { setIsDriverModalOpen(false); setEditingDriver(null); }}
                                style={{ border: 'none', background: '#F1F5F9', padding: '0.45rem', borderRadius: '10px', cursor: 'pointer', color: '#64748B' }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveDriver} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#475569', marginBottom: '0.35rem' }}>
                                    Driver Full Name <span style={{ color: '#DC2626' }}>*</span>
                                </label>
                                <input 
                                    type="text" 
                                    required
                                    placeholder="e.g. Ramesh Kumar / Satish Yadav"
                                    value={driverFormData.name}
                                    onChange={e => setDriverFormData({ ...driverFormData, name: e.target.value })}
                                    style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#475569', marginBottom: '0.35rem' }}>
                                        Vehicle Reg. No. <span style={{ color: '#DC2626' }}>*</span>
                                    </label>
                                    <input 
                                        type="text" 
                                        required
                                        placeholder="MH-12-QB-8821"
                                        value={driverFormData.vehicle_number}
                                        onChange={e => setDriverFormData({ ...driverFormData, vehicle_number: e.target.value.toUpperCase() })}
                                        style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600', textTransform: 'uppercase' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#475569', marginBottom: '0.35rem' }}>
                                        Vehicle Type
                                    </label>
                                    <select
                                        value={driverFormData.vehicle_type}
                                        onChange={e => setDriverFormData({ ...driverFormData, vehicle_type: e.target.value })}
                                        style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600', background: 'white' }}
                                    >
                                        <option value="Van">Delivery Van</option>
                                        <option value="Motorcycle / Bike">Motorcycle / Two-Wheeler</option>
                                        <option value="Mini Truck">Mini Truck (Tata Ace)</option>
                                        <option value="3-Wheeler Tempo">3-Wheeler Auto / Tempo</option>
                                        <option value="Electric Vehicle (EV)">Electric Vehicle (EV)</option>
                                        <option value="Car">Car</option>
                                    </select>
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#475569', marginBottom: '0.35rem' }}>
                                        Contact Mobile
                                    </label>
                                    <input 
                                        type="text" 
                                        placeholder="+91 98234 56789"
                                        value={driverFormData.mobile}
                                        onChange={e => setDriverFormData({ ...driverFormData, mobile: e.target.value })}
                                        style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600' }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '750', color: '#475569', marginBottom: '0.35rem' }}>
                                        Initial Status
                                    </label>
                                    <select
                                        value={driverFormData.status}
                                        onChange={e => setDriverFormData({ ...driverFormData, status: e.target.value })}
                                        style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.85rem', fontWeight: '600', background: 'white' }}
                                    >
                                        <option value="Available">Available</option>
                                        <option value="On Delivery">On Delivery</option>
                                        <option value="Off Duty">Off Duty</option>
                                    </select>
                                </div>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem', borderTop: '1px solid #F1F5F9', paddingTop: '1rem' }}>
                                <button
                                    type="button"
                                    onClick={() => { setIsDriverModalOpen(false); setEditingDriver(null); }}
                                    style={{ padding: '0.65rem 1.1rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: 'white', color: '#475569', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer' }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    style={{
                                        padding: '0.65rem 1.4rem',
                                        borderRadius: '10px',
                                        background: 'linear-gradient(135deg, #166534 0%, #14532D 100%)',
                                        color: 'white',
                                        border: 'none',
                                        fontWeight: '800',
                                        fontSize: '0.85rem',
                                        cursor: 'pointer',
                                        boxShadow: '0 4px 12px rgba(22, 101, 52, 0.25)'
                                    }}
                                >
                                    {editingDriver ? 'Save Changes' : 'Register Driver'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Generate e-Invoice Modal */}
            {isInvoiceModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto" style={{ zIndex: 1000 }}>
                    <div className="bg-white rounded-3xl shadow-2xl max-w-3xl sm:max-w-4xl w-full max-h-[92vh] flex flex-col relative animate-in fade-in zoom-in-95 duration-150" style={{ maxWidth: '896px', width: '100%' }}>
                        {/* Header */}
                        <div className="flex items-center justify-between px-7 py-5 border-b border-gray-100 shrink-0">
                            <div>
                                <h3 className="text-base font-black text-gray-900 tracking-tight">
                                    Generate GST e-Invoice
                                </h3>
                                <p className="text-[11px] text-gray-400 font-semibold">
                                    Authenticate B2B invoices and generate IRN &amp; Signed QR Code via IRP
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsInvoiceModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-900 flex items-center justify-center text-xs transition-colors cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleGenerateGstInvoice} className="flex flex-col flex-1 overflow-hidden" style={{ margin: 0 }}>
                            {/* Scrollable Form Body */}
                            <div className="p-7 overflow-y-auto space-y-5 flex-1">
                                {/* 2-COLUMN SECTION: SENDER (FROM) & RECEIVER (TO) SIDE-BY-SIDE */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    {/* SENDER (FROM) CARD */}
                                    <div className="p-4 bg-gray-50/80 border border-gray-200/80 rounded-2xl space-y-2">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 inline-block">
                                            SENDER (FROM)
                                        </span>
                                        <div className="space-y-1 text-xs">
                                            <p className="font-bold text-gray-900">
                                                Company Name: <span className="font-normal text-gray-700">{defaultSender.legal_name || 'Welton Consignor'}</span>
                                            </p>
                                            <p className="font-bold text-gray-900">
                                                GSTIN: <span className="font-mono text-emerald-700 font-bold">{defaultSender.gstin || '05AAAPG7885R002'}</span>
                                            </p>
                                            <p className="font-bold text-gray-900">
                                                State: <span className="font-normal text-gray-700">{defaultSender.state_code} - {defaultSender.state}</span>
                                            </p>
                                            <p className="text-[11px] text-gray-500 leading-relaxed">
                                                Address: {defaultSender.address}, {defaultSender.location} - {defaultSender.pincode}
                                            </p>
                                        </div>
                                    </div>

                                    {/* RECEIVER (TO) CARD */}
                                    <div className="p-4 bg-blue-50/40 border border-blue-100 rounded-2xl space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-blue-900 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                                                RECEIVER (TO)
                                            </span>
                                            {/* Customer Source Radio */}
                                            <div className="flex items-center gap-3 text-xs font-semibold text-gray-600">
                                                <label className="flex items-center gap-1.5 cursor-pointer">
                                                    <input 
                                                        type="radio" 
                                                        name="customerMode" 
                                                        value="existing" 
                                                        checked={customerMode === 'existing'} 
                                                        onChange={() => {
                                                            setCustomerMode('existing');
                                                            setInvoiceForm(prev => ({ ...prev, client_name: '', customer_gstin: '', place_of_supply: '33-Tamil Nadu' }));
                                                        }}
                                                        className="text-blue-600"
                                                    />
                                                    Existing Customer
                                                </label>
                                                <label className="flex items-center gap-1.5 cursor-pointer">
                                                    <input 
                                                        type="radio" 
                                                        name="customerMode" 
                                                        value="manual" 
                                                        checked={customerMode === 'manual'} 
                                                        onChange={() => {
                                                            setCustomerMode('manual');
                                                            setInvoiceForm(prev => ({ ...prev, client_name: '', customer_gstin: '', place_of_supply: '33-Tamil Nadu' }));
                                                        }}
                                                        className="text-blue-600"
                                                    />
                                                    Manual Entry
                                                </label>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                Customer Name *
                                            </label>
                                            {customerMode === 'existing' ? (
                                                <select 
                                                    value={invoiceForm.client_name} 
                                                    onChange={(e) => {
                                                        const selectedName = e.target.value;
                                                        const customer = customers.find(c => c.name === selectedName);
                                                        setInvoiceForm(prev => ({
                                                            ...prev,
                                                            client_name: selectedName,
                                                            customer_gstin: customer?.gstin || prev.customer_gstin,
                                                            client_phone: customer?.phone_number || customer?.phone || prev.client_phone,
                                                            place_of_supply: customer?.place_of_supply || customer?.state || prev.place_of_supply
                                                        }));
                                                    }} 
                                                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                                >
                                                    <option value="">Select Customer</option>
                                                    {customers.map(cust => (
                                                        <option key={cust.id} value={cust.name}>{cust.name}</option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <div className="grid grid-cols-2 gap-3">
                                                    <div>
                                                        <input 
                                                            required 
                                                            type="text" 
                                                            value={invoiceForm.client_name} 
                                                            onChange={(e) => setInvoiceForm({ ...invoiceForm, client_name: e.target.value })} 
                                                            placeholder="Customer legal name *"
                                                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                                        />
                                                    </div>
                                                    <div>
                                                        <input 
                                                            type="text" 
                                                            value={invoiceForm.client_phone || ''} 
                                                            onChange={(e) => setInvoiceForm({ ...invoiceForm, client_phone: e.target.value })} 
                                                            placeholder="Phone (Optional, e.g. 9876543210)"
                                                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                            {validationErrors.client_name && <span className="text-red-500 text-[11px] font-bold mt-1 block">{validationErrors.client_name}</span>}
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                    Customer GSTIN *
                                                </label>
                                                <input 
                                                    type="text" 
                                                    value={invoiceForm.customer_gstin} 
                                                    onChange={(e) => {
                                                        const val = e.target.value.toUpperCase();
                                                        const prefix = val.slice(0, 2);
                                                        const autoState = GST_STATE_MAP[prefix];
                                                        setInvoiceForm(prev => ({
                                                            ...prev,
                                                            customer_gstin: val,
                                                            ...(autoState ? { place_of_supply: autoState } : {})
                                                        }));
                                                    }} 
                                                    placeholder="e.g. 09AAAPG7885R002"
                                                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-mono font-semibold text-gray-800 uppercase focus:outline-none focus:border-blue-600"
                                                />
                                                {validationErrors.customer_gstin && <span className="text-red-500 text-[11px] font-bold mt-1 block">{validationErrors.customer_gstin}</span>}
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                    State / Place of Supply *
                                                </label>
                                                <select 
                                                    value={invoiceForm.place_of_supply} 
                                                    onChange={(e) => setInvoiceForm({ ...invoiceForm, place_of_supply: e.target.value })} 
                                                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                                >
                                                    <option value="05-Uttarakhand">05 - Uttarakhand</option>
                                                    <option value="09-Uttar Pradesh">09 - Uttar Pradesh</option>
                                                    <option value="07-Delhi">07 - Delhi</option>
                                                    <option value="33-Tamil Nadu">33 - Tamil Nadu</option>
                                                    <option value="27-Maharashtra">27 - Maharashtra</option>
                                                    <option value="29-Karnataka">29 - Karnataka</option>
                                                    <option value="24-Gujarat">24 - Gujarat</option>
                                                    <option value="19-West Bengal">19 - West Bengal</option>
                                                    <option value="08-Rajasthan">08 - Rajasthan</option>
                                                    <option value="06-Haryana">06 - Haryana</option>
                                                    <option value="03-Punjab">03 - Punjab</option>
                                                    <option value="10-Bihar">10 - Bihar</option>
                                                    <option value="36-Telangana">36 - Telangana</option>
                                                    <option value="37-Andhra Pradesh">37 - Andhra Pradesh</option>
                                                    <option value="32-Kerala">32 - Kerala</option>
                                                    <option value="23-Madhya Pradesh">23 - Madhya Pradesh</option>
                                                    <option value="21-Odisha">21 - Odisha</option>
                                                    <option value="18-Assam">18 - Assam</option>
                                                    <option value="20-Jharkhand">20 - Jharkhand</option>
                                                    <option value="22-Chhattisgarh">22 - Chhattisgarh</option>
                                                    <option value="30-Goa">30 - Goa</option>
                                                </select>
                                            </div>
                                        </div>

                                        {customerMode === 'manual' && (
                                            <div className="flex items-center gap-1.5 pt-1">
                                                <input 
                                                    type="checkbox" 
                                                    id="saveCustomerForFuture" 
                                                    checked={saveCustomerForFuture} 
                                                    onChange={(e) => setSaveCustomerForFuture(e.target.checked)} 
                                                    className="cursor-pointer rounded text-blue-600"
                                                />
                                                <label htmlFor="saveCustomerForFuture" className="text-xs font-semibold text-gray-600 cursor-pointer">
                                                    Save this customer for future use
                                                </label>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* LINE ITEM & BILLING PARTICULARS (WIDE GRID) */}
                                <div className="p-4 bg-gray-50/60 border border-gray-200/80 rounded-2xl space-y-4">
                                    {/* Row 1: Product Name */}
                                    <div>
                                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                            Product Name / Description *
                                        </label>
                                        <input 
                                            list="receiver-inventory-products"
                                            required 
                                            type="text" 
                                            value={invoiceForm.receiver_product_name} 
                                            onChange={(e) => setInvoiceForm({ ...invoiceForm, receiver_product_name: e.target.value, sender_product_name: e.target.value })} 
                                            placeholder="Select or enter Product Name / Description"
                                            className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                        />
                                        <datalist id="receiver-inventory-products">
                                            {inventoryItems.filter(item => (parseFloat(item.quantity) || 0) > 0).map(item => (
                                                <option key={item.id} value={item.name} />
                                            ))}
                                        </datalist>
                                        {validationErrors.receiver_product_name && <span className="text-red-500 text-[11px] font-bold mt-1 block">{validationErrors.receiver_product_name}</span>}
                                    </div>

                                    {/* Row 2: 3 Columns for HSN/SAC, Unit, and Quantity */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                HSN/SAC Code *
                                            </label>
                                            <input
                                                type="text"
                                                name="hsn_code"
                                                value={invoiceForm.hsn_code || "100190"}
                                                onChange={(e) => setInvoiceForm(prev => ({ ...prev, hsn_code: e.target.value }))}
                                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                                placeholder="e.g. 1001"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                Unit *
                                            </label>
                                            <select
                                                name="unit"
                                                value={invoiceForm.unit || "BOX"}
                                                onChange={(e) => setInvoiceForm(prev => ({ ...prev, unit: e.target.value }))}
                                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                            >
                                                <option value="BOX">BOX</option>
                                                <option value="PCS">PCS</option>
                                                <option value="KGS">KGS</option>
                                                <option value="NOS">NOS</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                Quantity *
                                            </label>
                                            <input
                                                type="number"
                                                name="quantity"
                                                min="1"
                                                value={invoiceForm.quantity || 1}
                                                onChange={(e) => setInvoiceForm(prev => ({ ...prev, quantity: e.target.value }))}
                                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                                required
                                            />
                                        </div>
                                    </div>

                                    {/* Row 3: 4 Columns for Invoice Type, Taxable Value, GST Rate, and Reverse Charge */}
                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                Invoice Type
                                            </label>
                                            <select 
                                                value={invoiceForm.invoice_type} 
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setInvoiceForm(prev => ({
                                                        ...prev,
                                                        invoice_type: val,
                                                        ...(val !== 'Export' ? {
                                                            export_under_lut: 'No',
                                                            lut_document_path: '',
                                                            lut_file_name: '',
                                                            lut_uploaded_at: '',
                                                            lut_uploaded_by: ''
                                                        } : {})
                                                    }));
                                                }} 
                                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                            >
                                                <option value="B2B">B2B</option>
                                                <option value="B2C">B2C</option>
                                                <option value="Export">Export</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                Taxable Value (Before GST) *
                                            </label>
                                            <input 
                                                required 
                                                type="number" 
                                                min="1"
                                                placeholder="0.00"
                                                value={invoiceForm.taxable_value} 
                                                onChange={(e) => setInvoiceForm({ ...invoiceForm, taxable_value: e.target.value })} 
                                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                            />
                                            {validationErrors.taxable_value && <span className="text-red-500 text-[11px] font-bold mt-1 block">{validationErrors.taxable_value}</span>}
                                        </div>

                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                GST %
                                            </label>
                                            <select 
                                                value={invoiceForm.invoice_type === 'Export' && invoiceForm.export_under_lut === 'Yes' ? '0' : invoiceForm.gst_percentage} 
                                                disabled={invoiceForm.invoice_type === 'Export' && invoiceForm.export_under_lut === 'Yes'}
                                                onChange={(e) => setInvoiceForm({ ...invoiceForm, gst_percentage: parseInt(e.target.value) })} 
                                                className={`w-full px-3 py-2 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none ${invoiceForm.invoice_type === 'Export' && invoiceForm.export_under_lut === 'Yes' ? 'bg-gray-100 cursor-not-allowed text-gray-500' : 'bg-white text-gray-800'}`}
                                            >
                                                {invoiceForm.invoice_type === 'Export' && invoiceForm.export_under_lut === 'Yes' && <option value="0">0% (LUT)</option>}
                                                <option value="18">18%</option>
                                                <option value="12">12%</option>
                                                <option value="5">5%</option>
                                                <option value="28">28%</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                Reverse Charge
                                            </label>
                                            <select 
                                                value={invoiceForm.reverse_charge} 
                                                onChange={(e) => setInvoiceForm({ ...invoiceForm, reverse_charge: e.target.value })} 
                                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                            >
                                                <option value="No">No</option>
                                                <option value="Yes">Yes</option>
                                            </select>
                                        </div>
                                    </div>

                                    {invoiceForm.invoice_type === 'Export' && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                                            <div>
                                                <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                    Export Under LUT / Bond?
                                                </label>
                                                <div className="flex items-center gap-4 h-10">
                                                    <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 cursor-pointer">
                                                        <input 
                                                            type="radio" 
                                                            name="export_under_lut" 
                                                            value="Yes" 
                                                            checked={invoiceForm.export_under_lut === 'Yes'} 
                                                            onChange={() => {
                                                                setInvoiceForm(prev => ({ ...prev, export_under_lut: 'Yes' }));
                                                                setIsLutModalOpen(true);
                                                            }}
                                                            className="text-purple-600"
                                                        />
                                                        Yes
                                                    </label>
                                                    <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 cursor-pointer">
                                                        <input 
                                                            type="radio" 
                                                            name="export_under_lut" 
                                                            value="No" 
                                                            checked={invoiceForm.export_under_lut !== 'Yes'} 
                                                            onChange={() => {
                                                                setInvoiceForm(prev => ({ 
                                                                    ...prev, 
                                                                    export_under_lut: 'No',
                                                                    lut_document_path: '',
                                                                    lut_file_name: '',
                                                                    lut_uploaded_at: '',
                                                                    lut_uploaded_by: ''
                                                                }));
                                                            }}
                                                            className="text-purple-600"
                                                        />
                                                        No
                                                    </label>
                                                </div>
                                            </div>
                                            {invoiceForm.export_under_lut === 'Yes' && invoiceForm.lut_file_name && (
                                                <div className="flex flex-col justify-center">
                                                    <label className="text-[10px] font-bold text-emerald-700 uppercase block mb-0.5">LUT DOC ATTACHED</label>
                                                    <span className="text-xs font-bold text-emerald-800 truncate">
                                                        📎 {invoiceForm.lut_file_name}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* HORIZONTAL TAX SUMMARY RIBBON */}
                                {(() => {
                                    const senderStateCode = (gstProfile.state_code || defaultSender.state_code || '05').substring(0, 2);
                                    const receiverStateCode = (invoiceForm.place_of_supply || '09').substring(0, 2);
                                    const isSameState = senderStateCode === receiverStateCode;
                                    const isLut = invoiceForm.invoice_type === 'Export' && invoiceForm.export_under_lut === 'Yes';
                                    const gstPct = isLut ? 0 : (parseFloat(invoiceForm.gst_percentage) || 18);
                                    const taxable = parseFloat(invoiceForm.taxable_value) || 0;
                                    const taxTotal = taxable * (gstPct / 100);
                                    const isInterState = !isSameState;
                                    return (
                                        <div className="bg-purple-50/70 border border-purple-100 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                                            <div>
                                                <span className="text-[10px] font-black uppercase tracking-wider text-purple-900 block">
                                                    TAX TYPE DETERMINED
                                                </span>
                                                <span className="font-bold text-purple-700 text-sm">
                                                    {isEU
                                                        ? (isLut ? 'INTRA-EU REVERSE CHARGE (VAT 0%)' : `${taxLabel} (${gstPct}%)`)
                                                        : (isLut ? 'EXPORT UNDER LUT (GST 0%)' : (isSameState ? 'INTRA-STATE (CGST + SGST)' : 'INTER-STATE (IGST)'))}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-6">
                                                {isEU ? (
                                                    <div>
                                                        <span className="text-[10px] text-gray-400 font-bold uppercase block">{taxLabel} ({isLut ? 0 : gstPct}%)</span>
                                                        <span className="font-bold text-gray-800">{formatCurrency(isLut ? 0 : taxTotal)}</span>
                                                    </div>
                                                ) : isLut ? (
                                                    <>
                                                        <div>
                                                            <span className="text-[10px] text-gray-400 font-bold uppercase block">CGST (0%)</span>
                                                            <span className="font-bold text-gray-800">{formatCurrency(0)}</span>
                                                        </div>
                                                        <div>
                                                            <span className="text-[10px] text-gray-400 font-bold uppercase block">SGST (0%)</span>
                                                            <span className="font-bold text-gray-800">{formatCurrency(0)}</span>
                                                        </div>
                                                        <div>
                                                            <span className="text-[10px] text-gray-400 font-bold uppercase block">IGST (0%)</span>
                                                            <span className="font-bold text-gray-800">{formatCurrency(0)}</span>
                                                        </div>
                                                    </>
                                                ) : isSameState ? (
                                                    <>
                                                        <div>
                                                            <span className="text-[10px] text-gray-400 font-bold uppercase block">CGST ({gstPct / 2}%)</span>
                                                            <span className="font-bold text-gray-800">{formatCurrency(taxTotal / 2)}</span>
                                                        </div>
                                                        <div>
                                                            <span className="text-[10px] text-gray-400 font-bold uppercase block">SGST ({gstPct / 2}%)</span>
                                                            <span className="font-bold text-gray-800">{formatCurrency(taxTotal / 2)}</span>
                                                        </div>
                                                    </>
                                                ) : (
                                                    <div>
                                                        <span className="text-[10px] text-gray-400 font-bold uppercase block">IGST ({gstPct}%)</span>
                                                        <span className="font-bold text-gray-800">{formatCurrency(taxTotal)}</span>
                                                    </div>
                                                )}

                                                <div className="border-l border-purple-200 pl-6">
                                                    <span className="text-[10px] text-purple-900 font-black uppercase block">TOTAL INVOICE AMOUNT</span>
                                                    <span className="text-base font-black text-purple-950">{formatCurrency(taxable + taxTotal)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>

                            {/* Fixed Footer Submit Button */}
                            <div className="px-7 py-4 border-t border-gray-100 bg-white rounded-b-3xl shrink-0">
                                <button
                                    type="submit"
                                    disabled={generateGstInvoiceMutation.isPending}
                                    className="w-full py-3.5 bg-[#6d28d9] hover:bg-[#5b21b6] text-white rounded-xl text-xs font-black shadow-md transition-all flex items-center justify-center cursor-pointer disabled:opacity-50"
                                >
                                    {generateGstInvoiceMutation.isPending ? 'Authenticating with NIC...' : 'Generate / Authenticate e-Invoice'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Upload Letter of Undertaking (LUT) Modal */}
            {isLutModalOpen && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(8px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100, padding: '1rem' }}>
                    <div style={{ background: 'white', borderRadius: '24px', width: '100%', maxWidth: '440px', padding: '1.75rem', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #E2E8F0', position: 'relative' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                            <h3 style={{ fontSize: '1.2rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Upload Letter of Undertaking (LUT)</h3>
                            <button 
                                onClick={() => {
                                    setIsLutModalOpen(false);
                                    if (!invoiceForm.lut_document_path) {
                                        setInvoiceForm(prev => ({ ...prev, export_under_lut: 'No' }));
                                    }
                                }} 
                                style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '12px', cursor: 'pointer' }}
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <p style={{ fontSize: '0.8rem', color: '#475569', fontWeight: '600', lineHeight: '1.5', margin: '0 0 1.25rem 0' }}>
                            You selected Export under LUT/Bond. Please upload your valid Letter of Undertaking (LUT) document before generating the invoice.
                        </p>
                        
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
                            <input 
                                type="file" 
                                accept=".pdf,.jpg,.jpeg,.png" 
                                id="lut-file-upload-input" 
                                style={{ display: 'none' }} 
                                onChange={(e) => {
                                    const file = e.target.files[0];
                                    if (!file) return;
                                    if (file.size > 10 * 1024 * 1024) {
                                        alert("Maximum file size allowed is 10 MB.");
                                        return;
                                    }
                                    const allowed = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
                                    if (!allowed.includes(file.type)) {
                                        alert("Invalid file format. Only PDF, JPG, JPEG, and PNG are supported.");
                                        return;
                                    }
                                    
                                    try {
                                        const reader = new FileReader();
                                        reader.onload = async () => {
                                            const base64Content = reader.result.split(',')[1];
                                            const uploadRes = await splitExpenseService.uploadAttachment({
                                                name: file.name,
                                                content: base64Content
                                            });
                                            
                                            setInvoiceForm(prev => ({
                                                ...prev,
                                                lut_document_path: uploadRes.url,
                                                lut_file_name: file.name,
                                                lut_uploaded_at: new Date().toISOString(),
                                                lut_uploaded_by: JSON.parse(localStorage.getItem('cliks_user_profile') || '{}')?.username || 'Current User'
                                            }));
                                        };
                                        reader.readAsDataURL(file);
                                    } catch (err) {
                                        console.error('[LUT Upload] Failed:', err);
                                        alert('Failed to upload LUT document. Please try again.');
                                    }
                                }}
                            />
                            
                            <button 
                                type="button"
                                onClick={() => document.getElementById('lut-file-upload-input').click()}
                                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '2rem 1.5rem', border: invoiceForm.lut_file_name ? '2px solid #10B981' : '2px dashed #CBD5E1', borderRadius: '16px', background: '#F8FAFC', cursor: 'pointer', outline: 'none' }}
                            >
                                <span style={{ fontSize: '1.75rem' }}>📄</span>
                                <span style={{ fontSize: '0.8rem', fontWeight: '800', color: '#1E293B' }}>
                                    {invoiceForm.lut_file_name ? 'Change Document' : 'Choose File'}
                                </span>
                                <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '650' }}>
                                    Supported Formats: PDF, JPG, JPEG, PNG (Max 10 MB)
                                </span>
                            </button>
                            
                            {invoiceForm.lut_file_name && (
                                <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '12px', padding: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <span style={{ color: '#10B981', fontSize: '1rem' }}>✓</span>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <p style={{ margin: 0, fontSize: '0.78rem', fontWeight: '750', color: '#065F46', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {invoiceForm.lut_file_name}
                                        </p>
                                        <span style={{ fontSize: '0.65rem', color: '#047857', fontWeight: '600' }}>
                                            Ready to attach
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                            <button 
                                type="button" 
                                onClick={() => {
                                    setIsLutModalOpen(false);
                                    if (!invoiceForm.lut_document_path) {
                                        setInvoiceForm(prev => ({ ...prev, export_under_lut: 'No' }));
                                    }
                                }} 
                                style={{ padding: '0.6rem 1.2rem', borderRadius: '12px', border: '1px solid #CBD5E1', background: 'white', color: '#334155', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer' }}
                            >
                                Cancel
                            </button>
                            <button 
                                type="button" 
                                onClick={() => {
                                    if (!invoiceForm.lut_document_path) {
                                        alert("Please upload a valid LUT document.");
                                        return;
                                    }
                                    setIsLutModalOpen(false);
                                }} 
                                style={{ padding: '0.6rem 1.2rem', borderRadius: '12px', border: 'none', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', color: 'white', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer' }}
                            >
                                Upload & Continue
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Generate e-Way Bill Modal */}
            {isEwayModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto" style={{ zIndex: 1000 }}>
                    {/* 
                      HORIZONTAL SIZING FIX:
                      Upgraded from `max-w-md` / 580px to `max-w-3xl sm:max-w-4xl w-full`
                      Provides horizontal space, avoids vertical clutter, and keeps fields easily accessible.
                    */}
                    <div className="bg-white rounded-3xl shadow-2xl max-w-3xl sm:max-w-4xl w-full max-h-[92vh] flex flex-col relative animate-in fade-in zoom-in-95 duration-150" style={{ maxWidth: '896px', width: '100%' }}>
                        {/* Header */}
                        <div className="flex items-center justify-between px-7 py-5 border-b border-gray-100 shrink-0">
                            <div>
                                <h3 className="text-base font-black text-gray-900 tracking-tight">
                                    Create Government e-Way Bill
                                </h3>
                                <p className="text-[11px] text-gray-400 font-semibold">
                                    Generate logistics movement consignment notes &amp; Part-A/Part-B slip
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => { setIsEwayModalOpen(false); setValidationErrors({}); }}
                                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-900 flex items-center justify-center text-xs transition-colors cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleCreateEway} className="flex flex-col flex-1 overflow-hidden" style={{ margin: 0 }}>
                            {/* Scrollable Form Body */}
                            <div className="p-7 overflow-y-auto space-y-5 flex-1">
                                {/* TOP ROW: CONSIGNOR / SENDER (FROM) & AUTO-FILL LINKAGE */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    {/* CONSIGNOR / SENDER CARD */}
                                    <div className="p-4 bg-gray-50/80 border border-gray-200/80 rounded-2xl space-y-2">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 inline-block">
                                            CONSIGNOR / SENDER (FROM)
                                        </span>
                                        <div className="space-y-1 text-xs">
                                            <p className="font-bold text-gray-900">
                                                Legal Name: <span className="font-normal text-gray-700">{defaultSender.legal_name || 'Welton Consignor'}</span>
                                            </p>
                                            <p className="font-bold text-gray-900">
                                                GSTIN: <span className="font-mono text-emerald-700 font-bold">{defaultSender.gstin || '05AAAPG7885R002'}</span>
                                            </p>
                                            <p className="text-[11px] text-gray-500 leading-relaxed">
                                                Dispatch From: {defaultSender.location || 'Dehradun'} ({defaultSender.state_code || '05'} - {defaultSender.state || 'Uttarakhand'}) - {defaultSender.pincode || '248001'}
                                            </p>
                                        </div>
                                    </div>

                                    {/* AUTO-FILL FROM SALES INVOICE (OPTIONAL) */}
                                    <div className="p-4 bg-purple-50/40 border border-purple-100 rounded-2xl space-y-3 flex flex-col justify-center">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-purple-900 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200 w-fit">
                                            AUTO-FILL FROM SALES INVOICE (OPTIONAL)
                                        </span>
                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                Select Sales Invoice
                                            </label>
                                            <select 
                                                value={ewayForm.is_invoice_selected ? invoices.find(inv => inv.invoice_number === ewayForm.invoice_number)?.id || '' : ''} 
                                                onChange={(e) => {
                                                    if (!e.target.value) {
                                                        setEwayForm(prev => ({
                                                            ...prev,
                                                            is_invoice_selected: false,
                                                            invoice_number: '',
                                                            goods_items: [],
                                                            goods_product_name: '',
                                                            goods_hsn_code: '',
                                                            goods_quantity: '',
                                                            goods_unit: 'Pcs',
                                                            goods_taxable_value: '',
                                                            goods_gst_rate: '18',
                                                            goods_total_value: ''
                                                        }));
                                                        return;
                                                    }
                                                    const selected = invoices.find(inv => String(inv.id) === e.target.value);
                                                    if (selected) {
                                                        const items = Array.isArray(selected.items) ? selected.items : [];
                                                        const taxVal = items.reduce((sum, item) => sum + (parseFloat(item.price || item.rate || 0) * parseFloat(item.quantity || 0)), 0);
                                                        const totalVal = selected.total_amount || selected.amount || 0;
                                                        
                                                        setEwayForm(prev => ({
                                                            ...prev,
                                                            invoice_number: selected.invoice_number || '',
                                                            invoice_date: selected.created_at ? selected.created_at.split('T')[0] : new Date().toISOString().split('T')[0],
                                                            delivery_location: selected.client_name || selected.billing_address || '',
                                                            is_invoice_selected: true,
                                                            goods_items: items,
                                                            goods_product_name: items.map(i => i.description || i.product_name).join(', '),
                                                            goods_hsn_code: items.map(i => i.hsn_code || i.hsn).filter(Boolean).join(', '),
                                                            goods_quantity: items.reduce((sum, i) => sum + parseFloat(i.quantity || 0), 0),
                                                            goods_unit: items[0]?.unit || 'Pcs',
                                                            goods_taxable_value: taxVal,
                                                            goods_gst_rate: items[0]?.tax_rate || 18,
                                                            goods_total_value: totalVal
                                                        }));
                                                    }
                                                }} 
                                                className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none focus:border-purple-600"
                                            >
                                                <option value="">-- Select Sales Invoice --</option>
                                                {invoices.map(inv => (
                                                    <option key={inv.id} value={inv.id}>
                                                        {inv.invoice_number} ({inv.client_name || 'Walk-in'})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                {/* GOODS DETAILS SECTION (WIDE GRID) */}
                                <div className="p-5 bg-gray-50/60 border border-gray-200/80 rounded-2xl space-y-4">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-gray-700 block">
                                        GOODS DETAILS {ewayForm.is_invoice_selected ? '(AUTO-LOADED FROM INVOICE)' : '(MANUAL ENTRY)'}
                                    </span>

                                    {ewayForm.is_invoice_selected ? (
                                        <div className="space-y-3">
                                            <div className="space-y-2">
                                                {ewayForm.goods_items.map((item, idx) => (
                                                    <div key={idx} className="grid grid-cols-4 gap-2 text-xs text-gray-700 border-b border-gray-100 pb-2">
                                                        <div>
                                                            <span className="font-bold block text-gray-900">{item.description || item.product_name || 'Item'}</span>
                                                            {item.hsn_code && <span className="text-[10px] text-gray-400">HSN: {item.hsn_code}</span>}
                                                        </div>
                                                        <div className="text-right">{item.quantity} {item.unit || 'Pcs'}</div>
                                                        <div className="text-right">₹{parseFloat(item.price || 0).toLocaleString()}</div>
                                                        <div className="text-right font-bold">₹{parseFloat(item.total || 0).toLocaleString()} <span className="text-[10px] font-normal text-gray-400">({item.tax_rate}%)</span></div>
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="flex justify-between border-t border-gray-200 pt-2 font-black text-xs text-gray-900">
                                                <span>Total Invoice Value:</span>
                                                <span>₹{parseFloat(ewayForm.goods_total_value || 0).toLocaleString()}</span>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            {/* Product Name */}
                                            <div>
                                                <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                    Product Name *
                                                </label>
                                                <input
                                                    type="text"
                                                    placeholder="e.g. Steel Rods"
                                                    value={ewayForm.goods_product_name}
                                                    onChange={(e) => setEwayForm({ ...ewayForm, goods_product_name: e.target.value })}
                                                    className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                                    required
                                                />
                                                {validationErrors.goods_product_name && <span className="text-red-500 text-[10px] font-bold mt-1 block">{validationErrors.goods_product_name}</span>}
                                            </div>

                                            {/* 4-Column Grid: HSN/SAC, Unit, Quantity, Taxable Value */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                                                <div>
                                                    <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                        HSN/SAC Code *
                                                    </label>
                                                    <input
                                                        type="text"
                                                        placeholder="e.g. 7214"
                                                        value={ewayForm.goods_hsn_code}
                                                        onChange={(e) => setEwayForm({ ...ewayForm, goods_hsn_code: e.target.value })}
                                                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                                        required
                                                    />
                                                </div>

                                                <div>
                                                    <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                        Unit *
                                                    </label>
                                                    <select
                                                        value={ewayForm.goods_unit}
                                                        onChange={(e) => setEwayForm({ ...ewayForm, goods_unit: e.target.value })}
                                                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                                    >
                                                        <option value="PCS">PCS</option>
                                                        <option value="BOX">BOX</option>
                                                        <option value="KGS">KGS</option>
                                                        <option value="TON">TON</option>
                                                        <option value="NOS">NOS</option>
                                                    </select>
                                                </div>

                                                <div>
                                                    <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                        Quantity *
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        step="any"
                                                        placeholder="e.g. 10"
                                                        value={ewayForm.goods_quantity}
                                                        onKeyDown={(e) => {
                                                            if (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '+') {
                                                                e.preventDefault();
                                                            }
                                                        }}
                                                        onChange={(e) => {
                                                            let val = e.target.value;
                                                            if (parseFloat(val) < 0) val = '0';
                                                            if (val.length > 1 && val.startsWith('0') && !val.startsWith('0.')) val = val.replace(/^0+/, '');
                                                            setEwayForm({ ...ewayForm, goods_quantity: val });
                                                        }}
                                                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                                        required
                                                    />
                                                    {validationErrors.goods_quantity && <span className="text-red-500 text-[10px] font-bold mt-1 block">{validationErrors.goods_quantity}</span>}
                                                </div>

                                                <div>
                                                    <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                        Taxable Value (₹) *
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        step="any"
                                                        placeholder="e.g. 50000"
                                                        value={ewayForm.goods_taxable_value}
                                                        onKeyDown={(e) => {
                                                            if (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '+') {
                                                                e.preventDefault();
                                                            }
                                                        }}
                                                        onChange={(e) => {
                                                            let val = e.target.value;
                                                            if (parseFloat(val) < 0) val = '0';
                                                            if (val.length > 1 && val.startsWith('0') && !val.startsWith('0.')) val = val.replace(/^0+/, '');
                                                            setEwayForm({ ...ewayForm, goods_taxable_value: val });
                                                        }}
                                                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                                        required
                                                    />
                                                    {validationErrors.goods_taxable_value && <span className="text-red-500 text-[10px] font-bold mt-1 block">{validationErrors.goods_taxable_value}</span>}
                                                </div>
                                            </div>

                                            {/* GST Rate Row */}
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                                        GST Rate (%)
                                                    </label>
                                                    <select
                                                        value={ewayForm.goods_gst_rate}
                                                        onChange={(e) => setEwayForm({ ...ewayForm, goods_gst_rate: e.target.value })}
                                                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                                    >
                                                        <option value="18">18%</option>
                                                        <option value="12">12%</option>
                                                        <option value="5">5%</option>
                                                        <option value="28">28%</option>
                                                        <option value="0">0%</option>
                                                    </select>
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </div>

                                {/* INVOICE & LOGISTICS DETAILS (SIDE-BY-SIDE 2-COLUMN GRID) */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                            Invoice Number *
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="INV-2026-001"
                                            value={ewayForm.invoice_number}
                                            onChange={(e) => setEwayForm({ ...ewayForm, invoice_number: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                            required
                                        />
                                        {validationErrors.invoice_number && <span className="text-red-500 text-[10px] font-bold mt-1 block">{validationErrors.invoice_number}</span>}
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                            Invoice Date *
                                        </label>
                                        <input
                                            type="date"
                                            value={ewayForm.invoice_date}
                                            onChange={(e) => setEwayForm({ ...ewayForm, invoice_date: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                            required
                                        />
                                        {validationErrors.invoice_date && <span className="text-red-500 text-[10px] font-bold mt-1 block">{validationErrors.invoice_date}</span>}
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                            Transport Mode *
                                        </label>
                                        <select
                                            value={ewayForm.transport_mode}
                                            onChange={(e) => setEwayForm({ ...ewayForm, transport_mode: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                        >
                                            <option value="Road">Road</option>
                                            <option value="Rail">Rail</option>
                                            <option value="Air">Air</option>
                                            <option value="Ship">Ship</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                            Transport Company Name *
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="e.g. M/S UTTARAYAN CO-OPERATIVE"
                                            value={ewayForm.transporter_name}
                                            onChange={(e) => setEwayForm({ ...ewayForm, transporter_name: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                            required
                                        />
                                        {validationErrors.transporter_name && <span className="text-red-500 text-[10px] font-bold mt-1 block">{validationErrors.transporter_name}</span>}
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                            Transporter GSTIN *
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="05AAAAU6537D1Z0"
                                            value={ewayForm.transporter_gstin}
                                            onChange={(e) => setEwayForm({ ...ewayForm, transporter_gstin: e.target.value.toUpperCase() })}
                                            onBlur={(e) => setEwayForm({ ...ewayForm, transporter_gstin: e.target.value.trim().toUpperCase() })}
                                            className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-semibold text-gray-800 uppercase focus:outline-none"
                                            required
                                        />
                                        {validationErrors.transporter_gstin && <span className="text-red-500 text-[10px] font-bold mt-1 block">{validationErrors.transporter_gstin}</span>}
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                            Vehicle Number {ewayForm.transport_mode === 'Road' ? '*' : '(OPTIONAL)'}
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="MH-02-EH-9081"
                                            value={ewayForm.vehicle_number}
                                            onChange={(e) => setEwayForm({ ...ewayForm, vehicle_number: e.target.value.toUpperCase() })}
                                            className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-semibold text-gray-800 uppercase focus:outline-none"
                                        />
                                        {validationErrors.vehicle_number && <span className="text-red-500 text-[10px] font-bold mt-1 block">{validationErrors.vehicle_number}</span>}
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                            Distance (KMs) *
                                        </label>
                                        <input
                                            type="number"
                                            min="1"
                                            placeholder="e.g. 150"
                                            value={ewayForm.transport_distance}
                                            onChange={(e) => setEwayForm({ ...ewayForm, transport_distance: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                            required
                                        />
                                        {validationErrors.transport_distance && <span className="text-red-500 text-[10px] font-bold mt-1 block">{validationErrors.transport_distance}</span>}
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                            Dispatch Location *
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="e.g. Mumbai warehouse"
                                            value={ewayForm.dispatch_location}
                                            onChange={(e) => setEwayForm({ ...ewayForm, dispatch_location: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                            required
                                        />
                                        {validationErrors.dispatch_location && <span className="text-red-500 text-[10px] font-bold mt-1 block">{validationErrors.dispatch_location}</span>}
                                    </div>

                                    <div className="md:col-span-2">
                                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                                            Delivery Destination *
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="Client site, Pune"
                                            value={ewayForm.delivery_location}
                                            onChange={(e) => setEwayForm({ ...ewayForm, delivery_location: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none"
                                            required
                                        />
                                        {validationErrors.delivery_location && <span className="text-red-500 text-[10px] font-bold mt-1 block">{validationErrors.delivery_location}</span>}
                                    </div>
                                </div>

                                {createEwayMutation.isError && (
                                    <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-bold border border-red-200">
                                        Failed to generate e-Way Bill: {createEwayMutation.error?.response?.data?.error?.message || createEwayMutation.error?.response?.data?.message || createEwayMutation.error?.message || 'Unknown error'}
                                    </div>
                                )}
                            </div>

                            {/* Fixed Footer Submit Action */}
                            <div className="px-7 py-4 border-t border-gray-100 bg-white rounded-b-3xl shrink-0">
                                <button
                                    type="submit"
                                    disabled={createEwayMutation.isPending}
                                    className="w-full py-3.5 bg-[#0e4b34] hover:bg-[#093625] text-white rounded-xl text-xs font-black shadow-md transition-all flex items-center justify-center cursor-pointer disabled:opacity-50"
                                >
                                    {createEwayMutation.isPending ? 'Generating e-Way Bill...' : 'Generate Official e-Way Bill'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Government e-Invoice QR Code & Details Modal */}
            {selectedQrInvoice && (() => {
                const data = selectedQrInvoice;
                const generatedInvoiceData = selectedQrInvoice;

                const getSafeInvoicePdfUrl = (data) => {
                  if (!data) return null;

                  let rawUrl = 
                    data?.EinvoicePdf || 
                    data?.results?.message?.EinvoicePdf || 
                    data?.results?.EinvoicePdf || 
                    data?.message?.EinvoicePdf || 
                    data?.pdf_url || 
                    data?.pdfUrl || 
                    null;

                  if (!rawUrl || typeof rawUrl !== 'string' || rawUrl.trim() === '' || rawUrl.trim() === '#' || (rawUrl.includes('localhost') && rawUrl.includes('/#'))) {
                    return null;
                  }

                  let cleanUrl = rawUrl.trim();

                  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
                    cleanUrl = `https://${cleanUrl}`;
                  }

                  return cleanUrl;
                };

                const handleDownloadInvoicePdf = () => {
                  const pdfUrl = getSafeInvoicePdfUrl(generatedInvoiceData);
                  if (!pdfUrl) {
                    alert("Official government PDF URL is not available for this record. Please re-generate with live credentials.");
                    return;
                  }
                  window.open(pdfUrl, "_blank", "noopener,noreferrer");
                };

                const handlePrintInvoice = () => {
                  const pdfUrl = getSafeInvoicePdfUrl(generatedInvoiceData);
                  if (!pdfUrl) {
                    alert("Official government PDF URL is not available for this record. Please re-generate with live credentials.");
                    return;
                  }
                  const printWindow = window.open(pdfUrl, "_blank", "noopener,noreferrer");
                  if (printWindow) {
                    printWindow.addEventListener("load", () => {
                      try {
                        printWindow.focus();
                        printWindow.print();
                      } catch (err) {
                        console.warn("Print preview prevented by browser:", err);
                      }
                    });
                  }
                };

                const irnHash = data.results?.message?.Irn || data.irn || data.irn_number || 'N/A';
                const ackNo = data.results?.message?.AckNo || data.ack_no || data.AckNo || '—';
                const ackDate = data.results?.message?.AckDt || data.ack_date || data.AckDt || data.date || '—';
                const signedQrCode = data.results?.message?.SignedQRCode || data.signed_qr_code || data.SignedQRCode || '';
                
                const sellerName = defaultSender.legal_name || "Welton Consignor";
                const sellerGstin = defaultSender.gstin || "05AAAPG7885R002";
                const sellerState = `${defaultSender.state_code} - ${defaultSender.state}`;
                
                const buyerName = data.customer_name || data.client_name || "Buyer / Client Name";
                const buyerGstin = data.customer_gstin || "09AAAPG7885R002";
                const buyerState = data.customer_state || data.place_of_supply || "09 - Uttar Pradesh";

                const taxableSalesValue = Number(data.taxable_amount ?? data.taxable_value ?? data.amount ?? 0);
                const totalGstAmount = Number(data.total_tax ?? data.tax_amount ?? ((data.cgst_amount || 0) + (data.sgst_amount || 0) + (data.igst_amount || 0)) ?? 0);
                const totalInvoiceBillAmount = Number(data.total_amount ?? (taxableSalesValue + totalGstAmount) ?? 0);
                
                const qrPayload = signedQrCode || (data.id ? `${window.location.origin}/public/invoice/${data.id}` : (data.invoice_number || ''));

                return (
                    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(8px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1200, padding: '1rem' }}>
                        <div style={{ background: 'white', borderRadius: '32px', width: '100%', maxWidth: '650px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #E2E8F0', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                                <div>
                                    <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#4338CA', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                        <span>🛡️</span> Government e-Invoice Portal
                                    </h3>
                                    <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '0.2rem 0 0 0' }}>IRN Authenticated & Registered Successfully</p>
                                </div>
                                <button 
                                    onClick={() => setSelectedQrInvoice(null)} 
                                    style={{ border: 'none', background: '#F1F5F9', padding: '0.5rem', borderRadius: '12px', cursor: 'pointer' }}
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                {/* QR Code and Primary Metadata */}
                                <div style={{ display: 'flex', gap: '1.5rem', background: '#F8FAFC', padding: '1.25rem', borderRadius: '20px', border: '1px solid #E2E8F0', alignItems: 'center' }}>
                                    <img 
                                        src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(qrPayload)}`}
                                        alt="Authenticated QR Code"
                                        style={{ background: 'white', padding: '0.4rem', border: '1px solid #E2E8F0', borderRadius: '12px', width: '130px', height: '130px' }}
                                    />
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', flex: 1 }}>
                                        <div>
                                            <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Invoice Number</span>
                                            <strong style={{ display: 'block', fontSize: '1rem', color: '#0F172A' }}>{data.invoice_number || 'N/A'}</strong>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                            <div>
                                                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Ack No</span>
                                                <span style={{ display: 'block', fontSize: '0.82rem', color: '#334155', fontWeight: '700', fontFamily: 'monospace' }}>{ackNo}</span>
                                            </div>
                                            <div>
                                                <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Ack Date</span>
                                                <span style={{ display: 'block', fontSize: '0.82rem', color: '#334155', fontWeight: '700' }}>{ackDate}</span>
                                            </div>
                                        </div>
                                        <div>
                                            <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Invoice Type</span>
                                            <div>
                                                <span style={{ display: 'inline-flex', padding: '0.2rem 0.4rem', borderRadius: '6px', background: '#EEF2FF', color: '#4338CA', fontWeight: '800', fontSize: '0.75rem', marginTop: '0.15rem' }}>{data.invoice_type || 'B2B'}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* IRN Reference Code */}
                                <div style={{ background: '#EEF2FF', border: '1px solid #E0E7FF', padding: '0.85rem 1.25rem', borderRadius: '16px' }}>
                                    <span style={{ fontSize: '0.65rem', fontWeight: '800', color: '#4338CA', display: 'block', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Government Invoice Reference Number (IRN)</span>
                                    <strong style={{ fontSize: '0.78rem', color: '#3730A3', fontFamily: 'monospace', wordBreak: 'break-all' }}>{irnHash}</strong>
                                </div>

                                {/* Buyer & Seller Summary */}
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', background: 'white', border: '1px solid #E2E8F0', padding: '1.25rem', borderRadius: '20px' }}>
                                    <div>
                                        <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', display: 'block', marginBottom: '0.4rem' }}>Seller details</span>
                                        <strong style={{ fontSize: '0.85rem', color: '#1E293B', display: 'block' }}>{sellerName}</strong>
                                        <span style={{ fontSize: '0.75rem', color: '#64748B', display: 'block', marginTop: '0.1rem' }}>GSTIN: {sellerGstin}</span>
                                        <span style={{ fontSize: '0.75rem', color: '#64748B', display: 'block' }}>State: {sellerState}</span>
                                        {data.sender_product_name && (
                                            <span style={{ fontSize: '0.75rem', color: '#4F46E5', display: 'block', fontWeight: '700', marginTop: '0.25rem' }}>Product: {data.sender_product_name}</span>
                                        )}
                                    </div>
                                    <div>
                                        <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', display: 'block', marginBottom: '0.4rem' }}>Buyer details</span>
                                        <strong style={{ fontSize: '0.85rem', color: '#1E293B', display: 'block' }}>{buyerName}</strong>
                                        <span style={{ fontSize: '0.75rem', color: '#64748B', display: 'block', marginTop: '0.1rem' }}>GSTIN: {buyerGstin}</span>
                                        <span style={{ fontSize: '0.75rem', color: '#64748B', display: 'block' }}>State: {buyerState}</span>
                                        {data.receiver_product_name && (
                                            <span style={{ fontSize: '0.75rem', color: '#4F46E5', display: 'block', fontWeight: '700', marginTop: '0.25rem' }}>Product: {data.receiver_product_name}</span>
                                        )}
                                    </div>
                                </div>

                                {/* GST breakdown */}
                                <div style={{ background: '#F8FAFC', padding: '1.25rem', borderRadius: '20px', border: '1px solid #E2E8F0' }}>
                                    <h4 style={{ fontSize: '0.8rem', fontWeight: '800', color: '#475569', margin: '0 0 0.85rem 0', textTransform: 'uppercase' }}>Tax Breakdown ({data.gst_percentage || 18}% GST)</h4>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                                            <span>Taxable Sales Value:</span>
                                            <strong style={{ color: '#1F2937' }}>{formatCurrency(taxableSalesValue)}</strong>
                                        </div>
                                        {Number(data.cgst_amount) > 0 && (
                                            <>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                                                    <span>Central Tax (CGST):</span>
                                                    <strong style={{ color: '#1F2937' }}>{formatCurrency(data.cgst_amount)}</strong>
                                                </div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                                                    <span>State Tax (SGST):</span>
                                                    <strong style={{ color: '#1F2937' }}>{formatCurrency(data.sgst_amount)}</strong>
                                                </div>
                                            </>
                                        )}
                                        {Number(data.igst_amount) > 0 && (
                                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                                                <span>Integrated Tax (IGST):</span>
                                                <strong style={{ color: '#1F2937' }}>{formatCurrency(data.igst_amount)}</strong>
                                            </div>
                                        )}
                                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', borderBottom: '1px solid #E2E8F0', paddingBottom: '0.6rem', marginBottom: '0.2rem' }}>
                                            <span>Total GST Amount Collected:</span>
                                            <strong style={{ color: '#4338CA' }}>{formatCurrency(totalGstAmount)}</strong>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.95rem' }}>
                                            <strong style={{ color: '#111827' }}>Total Invoice Bill Amount:</strong>
                                            <strong style={{ color: '#047857', fontSize: '1.25rem' }}>{formatCurrency(totalInvoiceBillAmount)}</strong>
                                        </div>
                                    </div>
                                </div>

                                {/* Modal actions */}
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', marginTop: '0.5rem' }}>
                                    <button 
                                        type="button"
                                        onClick={() => setSelectedQrInvoice(null)}
                                        style={{ padding: '0.85rem', borderRadius: '14px', background: '#F1F5F9', color: '#475569', border: 'none', fontWeight: '750', cursor: 'pointer', fontSize: '0.85rem' }}
                                    >
                                        Close Preview
                                    </button>
                                    <button 
                                        type="button"
                                        onClick={handlePrintInvoice} 
                                        style={{ border: '1px solid #CBD5E1', background: 'white', color: '#475569', fontWeight: '750', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', padding: '0.85rem', borderRadius: '14px' }}
                                    >
                                        <Printer size={15} />
                                        Print Invoice
                                    </button>
                                    <button 
                                        type="button"
                                        onClick={handleDownloadInvoicePdf} 
                                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', padding: '0.85rem', borderRadius: '14px', border: 'none', background: '#4338CA', color: 'white', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer', boxShadow: '0 4px 10px rgba(67, 56, 202, 0.2)' }}
                                    >
                                        <Download size={15} />
                                        Download PDF
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* E-Way Bill Success Modal */}
            {successModalData && (
                <div style={{
                    position: 'fixed', inset: 0, zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', padding: '2rem'
                }}>
                    <div style={{
                        background: 'white', borderRadius: '24px', padding: '2rem', width: '100%', maxWidth: '420px',
                        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #E2E8F0',
                        textAlign: 'center'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}>
                            <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3B82F6' }}>
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="12" cy="12" r="10" />
                                    <line x1="12" y1="8" x2="12" y2="12" />
                                    <line x1="12" y1="16" x2="12.01" y2="16" />
                                </svg>
                            </div>
                        </div>
                        <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#1E293B', textAlign: 'center', marginBottom: '1rem' }}>
                            Government e-Way Bill generated successfully.
                        </h3>

                        <div className="text-center space-y-2 text-sm text-gray-700">
                          <p className="font-semibold text-gray-900">
                            e-Way Bill No: <span className="text-indigo-600">{successModalData?.ewayBillNo}</span>
                          </p>
                          <p className="text-xs text-gray-500">
                            Valid Upto: {successModalData?.validUpto}
                          </p>
                          
                          {successModalData?.pdfUrl && (
                            <div className="pt-2">
                              <a
                                href={successModalData.pdfUrl.startsWith('http') ? successModalData.pdfUrl : `https://${successModalData.pdfUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
                              >
                                <span>📄 View / Print Official PDF</span>
                              </a>
                            </div>
                          )}
                        </div>

                        <button 
                            type="button"
                            onClick={() => setSuccessModalData(null)}
                            style={{
                                width: '100%', padding: '0.85rem', marginTop: '1.5rem', borderRadius: '14px', border: 'none',
                                background: '#3B82F6', color: 'white', fontWeight: '800', fontSize: '1rem', cursor: 'pointer',
                                boxShadow: '0 4px 6px -1px rgba(59, 130, 246, 0.2)'
                            }}
                        >
                            Got It
                        </button>
                    </div>
                </div>
            )}
            <CsvBulkImportModal
                isOpen={isSalesImportOpen}
                onClose={() => setIsSalesImportOpen(false)}
                title="Sales Invoices Bulk Import (CSV)"
                subtitle="Upload sales invoices exported from Cliks or any spreadsheet matching the database columns."
                accentColor="#EC4899"
                accentGradient="linear-gradient(135deg, #EC4899 0%, #BE185D 100%)"
                systemFields={SALES_SYSTEM_FIELDS}
                previewColumns={[
                    { key: 'invoice_number', label: 'Invoice #', bold: true },
                    { key: 'client_name', label: 'Client Name *', bold: true },
                    { key: 'status', label: 'Status' },
                    { key: 'amount', label: 'Amount', render: (v) => formatCurrency(v || 0) },
                    { key: 'tax_amount', label: 'Tax', render: (v) => formatCurrency(v || 0) },
                    { key: 'total_amount', label: 'Total', bold: true, render: (v) => formatCurrency(v || 0) },
                    { key: 'paid_amount', label: 'Paid', render: (v) => formatCurrency(v || 0) },
                    { key: 'due_amount', label: 'Due', render: (v) => formatCurrency(v || 0) }
                ]}
                sampleRows={[
                    { client_name: 'Alpha Retail Pvt Ltd', invoice_number: 'INV-1001', client_email: 'alpha@example.com', status: 'Paid', due_date: '2026-12-31', amount: 10000, tax_amount: 1800, total_amount: 11800, paid_amount: 11800, due_amount: 0, payment_mode: 'UPI', invoice_type: 'GST', tax_type: 'exclusive' },
                    { client_name: 'Beta Enterprises', invoice_number: 'INV-1002', client_email: 'beta@example.com', status: 'Pending', due_date: '2026-12-20', amount: 5000, tax_amount: 900, total_amount: 5900, paid_amount: 0, due_amount: 5900, payment_mode: 'Bank Transfer', invoice_type: 'GST', tax_type: 'exclusive' }
                ]}
                templateFilename="cliks_sales_invoices_template.csv"
                entityPluralLabel="sales invoices"
                isImporting={salesImportMutation.isPending}
                onImport={(records) => salesImportMutation.mutateAsync({ invoices: records })}
            />
        </div>
    );
};

export default BusinessBilling;

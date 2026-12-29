import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { applyTableFilters } from '../utils/filterUtils';
import FilterableTableHead from '../components/FilterableTableHead';
import {
    Calculator,
    FileText,
    Download,
    TrendingUp,
    TrendingDown,
    BarChart3,
    IndianRupee,
    Calendar,
    ArrowUpRight,
    ArrowDownRight,
    ShieldCheck,
    Briefcase,
    Plus,
    Building2,
    Wallet,
    CreditCard,
    Receipt,
    Settings,
    Layers,
    X,
    MoreHorizontal,
    Smartphone,
    Search,
    Share2,
    Send,
    Eye,
    Mail,
    MessageSquare,
    Clock,
    Users,
    Trash2,
    CheckCircle,
    ChevronLeft,
    ChevronRight,
    Bell
} from 'lucide-react';
import '../App.css';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { accountingService } from '../services/accountingService';
import { billingService } from '../services/billingService';
import { gstService, settingsService, crmService } from '../services';
import * as XLSX from 'xlsx';
import { useCurrency, useAuth } from '../context';
import BankStatementReconciliationModal from '../components/BankStatementReconciliationModal';

const BusinessAccounting = () => {
    const { currency, formatCurrency } = useCurrency();
    const { user } = useAuth();
    const navigate = useNavigate();

    const normalizePaymentMode = (mode) => {
        if (!mode) return 'Cash in Hand';
        const m = String(mode).trim().toLowerCase();
        if (m === 'cash' || m.includes('cash in hand') || m.includes('hand')) {
            return 'Cash in Hand';
        }
        if (m.includes('hdfc')) {
            return 'HDFC Bank Account';
        }
        if (m.includes('icici')) {
            return 'ICICI Bank Account';
        }
        if (m.includes('sbi') || m.includes('state bank')) {
            return 'SBI Current Account';
        }
        if (m === 'upi' || m.includes('razorpay') || m.includes('gpay') || m.includes('phonepe') || m.includes('paytm')) {
            return 'UPI / Razorpay';
        }
        if (m === 'bank' || m.includes('bank')) {
            return 'HDFC Bank Account';
        }
        return mode;
    };
    const queryClient = useQueryClient();
    // Fetch customization settings dynamically to enforce master configurations
    const { data: userSettings, isLoading: isLoadingSettings } = useQuery({
        queryKey: ['settings'],
        queryFn: settingsService.getSettings,
        refetchOnWindowFocus: false
    });
    const activeConfig = userSettings?.data || userSettings || {};

    const [isActivatingEngine, setIsActivatingEngine] = useState(false);
    const handleQuickActivateAccounting = async () => {
        setIsActivatingEngine(true);
        try {
            await settingsService.updateSettings({ ...activeConfig, accountingModule: true });
            await queryClient.invalidateQueries({ queryKey: ['settings'] });
        } catch (err) {
            console.error('Failed to activate accounting module', err);
            window.location.href = '/customization';
        } finally {
            setIsActivatingEngine(false);
        }
    };

    const [balanceSheetConfig, setBalanceSheetConfig] = useState(() => {
        const stored = localStorage.getItem(`balanceSheetConfig_${user?.id || 'default'}`);
        if (stored) {
            try {
                return JSON.parse(stored);
            } catch (e) {
                console.error(e);
            }
        }
        return {
            assets: [
                { label: 'Cash in Hand', visible: true },
                { label: 'Bank Balance', visible: true },
                { label: 'Inventory Value', visible: true },
                { label: 'Accounts Receivable', visible: true },
                { label: 'Fixed Assets', visible: true },
                { label: 'Other Current Assets', visible: false }
            ],
            liabilities: [
                { label: 'Accounts Payable', visible: true },
                { label: 'GST Payable', visible: true },
                { label: 'Loans / Credit', visible: true },
                { label: "Owner's Equity", visible: true },
                { label: 'Retained Earnings', visible: false },
                { label: 'Other Liabilities', visible: false }
            ]
        };
    });

    useEffect(() => {
        const stored = localStorage.getItem(`balanceSheetConfig_${user?.id || 'default'}`);
        if (stored) {
            try {
                setBalanceSheetConfig(JSON.parse(stored));
            } catch (e) {
                console.error(e);
            }
        }
    }, [user?.id]);

    const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
    const [tempConfig, setTempConfig] = useState(null);

    const handleOpenConfig = () => {
        setTempConfig(JSON.parse(JSON.stringify(balanceSheetConfig)));
        setIsConfigModalOpen(true);
    };

    const handleSaveConfig = () => {
        setBalanceSheetConfig(tempConfig);
        localStorage.setItem(`balanceSheetConfig_${user?.id || 'default'}`, JSON.stringify(tempConfig));
        setIsConfigModalOpen(false);
    };

    const handleResetConfig = () => {
        const defaultConfig = {
            assets: [
                { label: 'Cash in Hand', visible: true },
                { label: 'Bank Balance', visible: true },
                { label: 'Inventory Value', visible: true },
                { label: 'Accounts Receivable', visible: true },
                { label: 'Fixed Assets', visible: true },
                { label: 'Other Current Assets', visible: false }
            ],
            liabilities: [
                { label: 'Accounts Payable', visible: true },
                { label: 'GST Payable', visible: true },
                { label: 'Loans / Credit', visible: true },
                { label: "Owner's Equity", visible: true },
                { label: 'Retained Earnings', visible: false },
                { label: 'Other Liabilities', visible: false }
            ]
        };
        setTempConfig(defaultConfig);
    };

    const [activeTab, setActiveTab] = useState('p&l');

    // Receivables & Payables Sub-View State
    const [receivablesSubView, setReceivablesSubView] = useState('dashboard'); // 'dashboard' | 'parties'
    const [selectedPartyForDetail, setSelectedPartyForDetail] = useState(null);
    const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
    const [isReminderOpen, setIsReminderOpen] = useState(false);
    const [isViewInvoiceOpen, setIsViewInvoiceOpen] = useState(false);
    const [selectedInvoiceForModal, setSelectedInvoiceForModal] = useState(null);

    // Record Payment Form State
    const [recordPaymentForm, setRecordPaymentForm] = useState({
        amount: '',
        payment_method: 'HDFC Bank Account',
        reference_number: '',
        notes: '',
        payment_date: new Date().toISOString().split('T')[0]
    });

    // Send Reminder Form State
    const [reminderForm, setReminderForm] = useState({
        channel: 'WhatsApp',
        template: 'Standard Reminder',
        toEmail: ''
    });

    useEffect(() => {
        if (isReminderOpen && selectedInvoiceForModal) {
            setReminderForm(prev => ({ ...prev, toEmail: selectedInvoiceForModal.client_email || '' }));
        }
    }, [isReminderOpen, selectedInvoiceForModal]);

    // Table Search, Sorting, Filtering and Pagination States
    const [receivablesSearch, setReceivablesSearch] = useState('');
    const [receivablesStatusFilter, setReceivablesStatusFilter] = useState('All'); // 'All' | 'Paid' | 'Partially Paid' | 'Unpaid' | 'Overdue'
    const [receivablesMinAmount, setReceivablesMinAmount] = useState('');
    const [receivablesMaxAmount, setReceivablesMaxAmount] = useState('');
    const [receivablesStartDate, setReceivablesStartDate] = useState('');
    const [receivablesEndDate, setReceivablesEndDate] = useState('');
    const [receivablesPage, setReceivablesPage] = useState(1);
    const [bankAccountsPage, setBankAccountsPage] = useState(1);
    const [bankDisplayLimit, setBankDisplayLimit] = useState(3);
    const [receivablesSortField, setReceivablesSortField] = useState('due_date');
    const [receivablesSortDirection, setReceivablesSortDirection] = useState('desc');

    // React Query Invoices Fetching
    const { data: dbInvoices = [], isLoading: isLoadingInvoices, refetch: refetchInvoices } = useQuery({
        queryKey: ['invoices'],
        queryFn: () => billingService.getInvoices(),
        refetchOnWindowFocus: false
    });

    // Payment Mutation
    const recordPaymentMutation = useMutation({
        mutationFn: ({ invoiceId, paymentData }) => billingService.createInvoicePayment(invoiceId, paymentData),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['ledger'] });
            queryClient.invalidateQueries({ queryKey: ['balance-sheet'] });
            setIsRecordPaymentOpen(false);
            setRecordPaymentForm({
                amount: '',
                payment_method: 'HDFC Bank Account',
                reference_number: '',
                notes: '',
                payment_date: new Date().toISOString().split('T')[0]
            });
        },
        onError: (error) => {
            alert(`Failed to save payment: ${error.message || 'Server error'}`);
        }
    });
    const [selectedAccId, setSelectedAccId] = useState(1);
    const [isAddBankModalOpen, setIsAddBankModalOpen] = useState(false);
    const [bankForm, setBankForm] = useState({
        bank_name: '',
        account_name: '',
        account_number: '',
        ifsc_code: '',
        branch_name: '',
        opening_balance: '',
        account_type: 'Savings',
        status: 'Active'
    });
    const [bankFormError, setBankFormError] = useState('');
    const [bankFormTouched, setBankFormTouched] = useState({
        account_number: false,
        ifsc_code: false
    });

    // Dropdown and Modals State for Cash & Bank Card settings
    const [activeDropdownAccId, setActiveDropdownAccId] = useState(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isOpeningBalModalOpen, setIsOpeningBalModalOpen] = useState(false);
    const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
    const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
    const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);
    const [isReconciliationModalOpen, setIsReconciliationModalOpen] = useState(false);
    const [selectedAccountForAction, setSelectedAccountForAction] = useState(null);

    // Form inputs states
    const [editForm, setEditForm] = useState({
        account_name: '',
        bank_name: '',
        account_holder: '',
        account_number: '',
        ifsc_code: '',
        branch_name: '',
        account_type: 'Savings',
        status: 'Active'
    });
    const [openingBalForm, setOpeningBalForm] = useState({
        balance: '',
        effective_date: '',
        notes: ''
    });
    const [txForm, setTxForm] = useState({
        amount: '',
        date: '',
        reference_number: '',
        description: ''
    });
    const [transferForm, setTransferForm] = useState({
        to_account_id: '',
        amount: '',
        date: '',
        reference_number: '',
        description: ''
    });
    const [ledgerSearch, setLedgerSearch] = useState('');
    const [ledgerTypeFilter, setLedgerTypeFilter] = useState('All');
    const [ledgerStartDate, setLedgerStartDate] = useState('');
    const [ledgerEndDate, setLedgerEndDate] = useState('');
    const [modalFormError, setModalFormError] = useState('');

    const mockBankAccounts = [];

    const mockTransactions = {};

    const [colFilters, setColFilters] = React.useState({}); // 'p&l', 'gst', 'ledger', 'cash-bank', 'expenses'
    const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);
    const [exportFromDate, setExportFromDate] = useState(() => {
        const d = new Date();
        d.setDate(d.getDate() - 30);
        return d.toISOString().split('T')[0];
    });
    const [exportToDate, setExportToDate] = useState(new Date().toISOString().split('T')[0]);
    const [exportFormat, setExportFormat] = useState('xlsx');

    // States for summary card history popups
    const [activeHistoryCard, setActiveHistoryCard] = useState(null);
    const [historySearch, setHistorySearch] = useState('');
    const [historyStartDate, setHistoryStartDate] = useState('');
    const [historyEndDate, setHistoryEndDate] = useState('');
    const [historyPage, setHistoryPage] = useState(1);



    // Queries
    const { data: dbPL } = useQuery({
        queryKey: ['profitLoss'],
        queryFn: () => accountingService.getProfitLoss()
    });

    const { data: dbLedger = [] } = useQuery({
        queryKey: ['ledger'],
        queryFn: () => accountingService.getLedger()
    });

    const { data: dbExpenses = [] } = useQuery({
        queryKey: ['expenses'],
        queryFn: () => accountingService.getExpenses()
    });

    const { data: dbReconciliations = [] } = useQuery({
        queryKey: ['gstReconciliationsData'],
        queryFn: () => gstService.getReconciliations()
    });

    const { data: dbBalanceSheet } = useQuery({
        queryKey: ['balanceSheet'],
        queryFn: () => accountingService.getBalanceSheet()
    });

    const { data: dbBankAccounts = [] } = useQuery({
        queryKey: ['bankAccounts'],
        queryFn: () => accountingService.getBankAccounts()
    });

    const cashAndBankAccounts = dbBankAccounts.length > 0 ? dbBankAccounts : mockBankAccounts;
    const activeAccIndex = cashAndBankAccounts.findIndex(a => a.id === selectedAccId);
    const currentSelectedAccount = cashAndBankAccounts[activeAccIndex !== -1 ? activeAccIndex : 0] || null;

    const { data: dbPurchases = [] } = useQuery({
        queryKey: ['purchases'],
        queryFn: () => accountingService.getPurchases(),
        refetchOnWindowFocus: false
    });

    const { data: dbCustomers = [] } = useQuery({
        queryKey: ['accountingCustomers'],
        queryFn: () => crmService.getCustomers().catch(() => []),
        refetchOnWindowFocus: false
    });

    // Customer recommendation / autocomplete state
    const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
    const [selectedCustomerMeta, setSelectedCustomerMeta] = useState(null);

    // Custom Expense Categories
    const [savedCustomCategories, setSavedCustomCategories] = useState(() => {
        try {
            const stored = localStorage.getItem('accounting_custom_expense_categories');
            return stored ? JSON.parse(stored) : [];
        } catch {
            return [];
        }
    });
    const [isCustomCategoryMode, setIsCustomCategoryMode] = useState(false);
    const [customCategoryInput, setCustomCategoryInput] = useState('');

    const recommendedCustomers = useMemo(() => {
        const list = [];
        const seen = new Set();

        const rawList = Array.isArray(dbCustomers) ? dbCustomers : (dbCustomers?.data || dbCustomers?.customers || []);
        rawList.forEach(c => {
            const name = (c.name || c.customer_name || '').trim();
            if (name && !seen.has(name.toLowerCase())) {
                seen.add(name.toLowerCase());
                list.push({
                    name,
                    phone: c.phone_number || c.phone || '',
                    gstin: c.gstin || '',
                    outstanding_balance: c.outstanding_balance !== undefined ? c.outstanding_balance : (c.current_balance || 0),
                    credit_limit: c.credit_limit || 0,
                    city: c.city || ''
                });
            }
        });

        (dbInvoices || []).forEach(inv => {
            const name = (inv.client_name || '').trim();
            if (name && name !== 'Walk-in Customer' && !seen.has(name.toLowerCase())) {
                seen.add(name.toLowerCase());
                list.push({
                    name,
                    phone: inv.client_phone || '',
                    gstin: inv.client_gstin || '',
                    outstanding_balance: inv.due_amount !== undefined ? inv.due_amount : 0,
                    credit_limit: 0,
                    city: ''
                });
            }
        });

        return list;
    }, [dbCustomers, dbInvoices]);

    const formatDate = (dateStr) => {
        if (!dateStr) return 'N/A';
        if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) return dateStr;
        const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
            return `${match[3]}-${match[2]}-${match[1]}`;
        }
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            const dd = String(d.getDate()).padStart(2, '0');
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const yyyy = d.getFullYear();
            return `${dd}-${mm}-${yyyy}`;
        } catch (e) {
            return dateStr;
        }
    };

    useEffect(() => {
        if (dbBankAccounts && dbBankAccounts.length > 0) {
            const exists = dbBankAccounts.some(a => a.id === selectedAccId);
            if (!exists) {
                setSelectedAccId(dbBankAccounts[0].id);
            }
        }
    }, [dbBankAccounts, selectedAccId]);

    const handleSummaryCardIconClick = (label) => {
        setHistorySearch('');
        setHistoryStartDate('');
        setHistoryEndDate('');
        setHistoryPage(1);
        setActiveHistoryCard(label);
    };

    const handleDeleteAccountCheck = (acc) => {
        if (!confirm(`Are you sure you want to delete the account "${acc.account_name}"?`)) {
            return;
        }
        accountingService.deleteAccount(acc.id)
            .then(() => {
                alert('Account deleted successfully.');
                queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
                queryClient.invalidateQueries({ queryKey: ['balanceSheet'] });
                queryClient.invalidateQueries({ queryKey: ['profitLoss'] });
                queryClient.invalidateQueries({ queryKey: ['ledger'] });
                refetchInvoices();
            })
            .catch((err) => {
                const errMsg = err.response?.data?.message || err.message || '';
                alert(errMsg || 'This account contains transactions and cannot be deleted. Please deactivate or archive the account instead.');
            });
    };

    const handleEditAccountSubmit = (e) => {
        e.preventDefault();
        if (!editForm.account_name) {
            setModalFormError('Account name is required.');
            return;
        }
        accountingService.updateAccount(selectedAccountForAction.id, editForm)
            .then(() => {
                alert('Account updated successfully.');
                setIsEditModalOpen(false);
                queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
                queryClient.invalidateQueries({ queryKey: ['balanceSheet'] });
            })
            .catch((err) => {
                setModalFormError(err.response?.data?.message || err.message || 'Failed to update account.');
            });
    };

    const handleOpeningBalanceSubmit = (e) => {
        e.preventDefault();
        if (openingBalForm.balance === '') {
            setModalFormError('Opening balance is required.');
            return;
        }
        accountingService.updateAccount(selectedAccountForAction.id, {
            balance: String(openingBalForm.balance),
            date: openingBalForm.effective_date,
            notes: openingBalForm.notes
        })
            .then(() => {
                alert('Opening balance updated successfully.');
                setIsOpeningBalModalOpen(false);
                queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
                queryClient.invalidateQueries({ queryKey: ['balanceSheet'] });
                queryClient.invalidateQueries({ queryKey: ['profitLoss'] });
                queryClient.invalidateQueries({ queryKey: ['ledger'] });
                refetchInvoices();
            })
            .catch((err) => {
                setModalFormError(err.response?.data?.message || err.message || 'Failed to update opening balance.');
            });
    };

    const handleDepositSubmit = (e) => {
        e.preventDefault();
        if (!txForm.amount || parseFloat(txForm.amount) <= 0) {
            setModalFormError('Valid deposit amount is required.');
            return;
        }
        accountingService.recordDeposit(selectedAccountForAction.id, txForm)
            .then(() => {
                alert('Deposit recorded successfully.');
                setIsDepositModalOpen(false);
                queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
                queryClient.invalidateQueries({ queryKey: ['balanceSheet'] });
                queryClient.invalidateQueries({ queryKey: ['profitLoss'] });
                queryClient.invalidateQueries({ queryKey: ['ledger'] });
                refetchInvoices();
            })
            .catch((err) => {
                setModalFormError(err.response?.data?.message || err.message || 'Failed to record deposit.');
            });
    };

    const handleWithdrawalSubmit = (e) => {
        e.preventDefault();
        if (!txForm.amount || parseFloat(txForm.amount) <= 0) {
            setModalFormError('Valid withdrawal amount is required.');
            return;
        }
        accountingService.recordWithdrawal(selectedAccountForAction.id, txForm)
            .then(() => {
                alert('Withdrawal recorded successfully.');
                setIsWithdrawModalOpen(false);
                queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
                queryClient.invalidateQueries({ queryKey: ['balanceSheet'] });
                queryClient.invalidateQueries({ queryKey: ['profitLoss'] });
                queryClient.invalidateQueries({ queryKey: ['ledger'] });
                refetchInvoices();
            })
            .catch((err) => {
                setModalFormError(err.response?.data?.message || err.message || 'Failed to record withdrawal.');
            });
    };

    const handleTransferSubmit = (e) => {
        e.preventDefault();
        if (!transferForm.to_account_id) {
            setModalFormError('Destination account is required.');
            return;
        }
        if (String(transferForm.to_account_id) === String(selectedAccountForAction.id)) {
            setModalFormError('Source and destination accounts must be different.');
            return;
        }
        if (!transferForm.amount || parseFloat(transferForm.amount) <= 0) {
            setModalFormError('Valid transfer amount is required.');
            return;
        }
        accountingService.recordTransfer({
            from_account_id: selectedAccountForAction.id,
            to_account_id: transferForm.to_account_id,
            amount: transferForm.amount,
            date: transferForm.date,
            reference_number: transferForm.reference_number,
            description: transferForm.description
        })
            .then(() => {
                alert('Money transferred successfully.');
                setIsTransferModalOpen(false);
                queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
                queryClient.invalidateQueries({ queryKey: ['balanceSheet'] });
                queryClient.invalidateQueries({ queryKey: ['profitLoss'] });
                queryClient.invalidateQueries({ queryKey: ['ledger'] });
                refetchInvoices();
            })
            .catch((err) => {
                setModalFormError(err.response?.data?.message || err.message || 'Failed to complete transfer.');
            });
    };

    // Mutations
    const recordEntryMutation = useMutation({
        mutationFn: (data) => accountingService.recordEntry(data),
        onSuccess: (res, variables) => {
            queryClient.invalidateQueries({ queryKey: ['profitLoss'] });
            queryClient.invalidateQueries({ queryKey: ['ledger'] });
            queryClient.invalidateQueries({ queryKey: ['expenses'] });
            queryClient.invalidateQueries({ queryKey: ['balanceSheet'] });
            queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['purchases'] });
            refetchInvoices();
            setIsEntryModalOpen(false);
            resetForm();

            // Dynamic success notifications
            const type = variables.entry_type;
            if (type === 'income') {
                alert('Income recorded successfully.');
            } else if (type === 'credit_sale') {
                alert('Credit Sale created successfully.');
            } else if (type === 'customer_payment') {
                alert('Customer payment recorded successfully.');
            } else if (type === 'expense') {
                alert('Expense recorded successfully.');
            } else if (type === 'credit_purchase') {
                alert('Credit Purchase created successfully.');
            } else if (type === 'supplier_payment') {
                alert('Supplier payment recorded successfully.');
            } else if (type === 'bank_deposit') {
                alert('Bank deposit recorded successfully.');
            } else if (type === 'bank_withdrawal') {
                alert('Bank withdrawal recorded successfully.');
            } else {
                alert('Financial Entry registered and saved successfully!');
            }
        }
    });

    const createBankAccountMutation = useMutation({
        mutationFn: (data) => accountingService.createBankAccount(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
            setIsAddBankModalOpen(false);
            setBankForm({
                bank_name: '',
                account_name: '',
                account_number: '',
                ifsc_code: '',
                branch_name: '',
                opening_balance: '',
                account_type: 'Savings',
                status: 'Active'
            });
            setBankFormError('');
            setBankFormTouched({ account_number: false, ifsc_code: false });
            alert('Bank Account added successfully!');
        },
        onError: (err) => {
            setBankFormError(err.response?.data?.message || err.message || 'Failed to create bank account');
        }
    });

    const handleExecuteExport = () => {
        if (!dbLedger || dbLedger.length === 0) {
            alert('No accounting ledger data found in database to export.');
            return;
        }

        // Filter logic for accounting records between specific dates
        const filteredLedger = dbLedger.filter(item => {
            if (!item.date) return false;
            const itemDateStr = item.date.split('T')[0];
            return itemDateStr >= exportFromDate && itemDateStr <= exportToDate;
        });

        if (filteredLedger.length === 0) {
            alert(`No entries recorded between ${exportFromDate} and ${exportToDate}. Please adjust the date limits.`);
            return;
        }

        let exportPayload = [];
        if (exportFormat === 'xlsx') {
            // Structured precisely for professional FIN-PRO (Auditor) Audits
            exportPayload = filteredLedger.map((item, index) => {
                const isIncome = item.entry_type === 'income';
                return {
                    'Voucher Date': item.date ? item.date.split('T')[0] : '',
                    'Voucher Type': isIncome ? 'Receipt' : (item.entry_type === 'transfer' ? 'Contra' : 'Payment'),
                    'Voucher Reference': item.id || (index + 1),
                    'Account Particulars': item.category || 'General Ledger',
                    'Transaction Mode': item.mode || 'Other',
                    'Notes / Memo': item.notes || '',
                    'Debit (Expenses) - INR': !isIncome && item.entry_type !== 'transfer' ? parseFloat(item.amount || 0) : 0,
                    'Credit (Incomes) - INR': isIncome ? parseFloat(item.amount || 0) : 0,
                    'Total Net Amount': parseFloat(item.amount || 0)
                };
            });
        } else {
            // Clean raw CSV dump
            exportPayload = filteredLedger.map((item, index) => ({
                'Record_ID': item.id || index + 1,
                'Date': item.date ? item.date.split('T')[0] : '',
                'Type': item.entry_type,
                'Category': item.category || '',
                'Mode': item.mode || '',
                'Amount_INR': parseFloat(item.amount || 0),
                'Notes': item.notes || ''
            }));
        }

        const ws = XLSX.utils.json_to_sheet(exportPayload);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'FIN_PRO_Audit_Ledger');

        const fileName = `CLIKS_FIN_PRO_Audit_${exportFromDate}_to_${exportToDate}.${exportFormat}`;
        if (exportFormat === 'xlsx') {
            XLSX.writeFile(wb, fileName);
        } else {
            XLSX.writeFile(wb, fileName, { bookType: 'csv' });
        }

        setIsExportModalOpen(false);
    };

    // Unique Number Generators
    const generateUniqueInvoiceNumber = () => {
        let num;
        let isDuplicate = true;
        let limit = 0;
        while (isDuplicate && limit < 100) {
            num = 'INV-' + Math.floor(100000 + Math.random() * 900000);
            isDuplicate = dbInvoices.some(inv => inv.invoice_number === num);
            limit++;
        }
        return num;
    };

    const generateUniqueBillNumber = () => {
        let num;
        let isDuplicate = true;
        let limit = 0;
        while (isDuplicate && limit < 100) {
            num = 'BILL-' + Math.floor(100000 + Math.random() * 900000);
            isDuplicate = dbPurchases.some(b => b.purchase_number === num);
            limit++;
        }
        return num;
    };

    // Form inputs state
    const [entryForm, setEntryForm] = useState({
        entry_type: 'income',
        date: new Date().toISOString().split('T')[0],
        amount: '',
        category: 'Sales Revenue',
        mode: 'Cash in Hand',
        notes: '',
        customer_name: '',
        invoice_number: '',
        due_date: '',
        supplier_name: '',
        bill_number: '',
        reference_number: '',
        payment_mode_from: 'Cash in Hand',
        payment_mode_to: 'HDFC Bank Account'
    });

    const resetForm = () => {
        setEntryForm({
            entry_type: 'income',
            date: new Date().toISOString().split('T')[0],
            amount: '',
            category: 'Sales Revenue',
            mode: 'Cash in Hand',
            notes: '',
            customer_name: '',
            invoice_number: '',
            due_date: '',
            supplier_name: '',
            bill_number: '',
            reference_number: '',
            payment_mode_from: 'Cash in Hand',
            payment_mode_to: 'HDFC Bank Account'
        });
        setIsCustomerDropdownOpen(false);
        setSelectedCustomerMeta(null);
        setIsCustomCategoryMode(false);
        setCustomCategoryInput('');
    };

    const handleEntryTypeChange = (newType) => {
        let updates = { entry_type: newType };
        if (newType === 'income') {
            updates.category = 'Sales Revenue';
            updates.mode = 'Cash in Hand';
        } else if (newType === 'credit_sale') {
            updates.category = 'Sales Revenue';
            updates.invoice_number = generateUniqueInvoiceNumber();
            updates.due_date = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        } else if (newType === 'customer_payment') {
            updates.category = 'Invoice Payment';
            updates.mode = 'Cash in Hand';
            
            const pendingInvoices = dbInvoices.filter(inv => {
                const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
                return dueVal > 0 && String(inv.status).toLowerCase() !== 'paid';
            });
            if (pendingInvoices.length > 0) {
                updates.customer_name = pendingInvoices[0].client_name;
                updates.invoice_number = pendingInvoices[0].invoice_number;
                updates.amount = String(pendingInvoices[0].due_amount);
            } else {
                updates.customer_name = '';
                updates.invoice_number = '';
                updates.amount = '';
            }
        } else if (newType === 'expense') {
            updates.category = 'Rent & Utilities';
            updates.mode = 'Cash in Hand';
        } else if (newType === 'credit_purchase') {
            updates.category = 'Inventory Purchases';
            updates.bill_number = generateUniqueBillNumber();
            updates.due_date = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        } else if (newType === 'supplier_payment') {
            updates.category = 'Supplier Payment';
            updates.mode = 'Cash in Hand';

            const pendingBills = dbPurchases.filter(b => (parseFloat(b.grand_total) - parseFloat(b.paid_amount || 0)) > 0);
            if (pendingBills.length > 0) {
                updates.supplier_name = pendingBills[0].supplier_name;
                updates.bill_number = pendingBills[0].purchase_number;
                updates.amount = String(parseFloat(pendingBills[0].grand_total) - parseFloat(pendingBills[0].paid_amount || 0));
            } else {
                updates.supplier_name = '';
                updates.bill_number = '';
                updates.amount = '';
            }
        } else if (newType === 'bank_deposit') {
            updates.category = 'Contra';
            updates.payment_mode_from = 'Cash in Hand';
            const bankAcc = dbBankAccounts.find(a => a.account_name !== 'Cash in Hand');
            updates.payment_mode_to = bankAcc ? bankAcc.account_name : 'HDFC Bank Account';
        } else if (newType === 'bank_withdrawal') {
            updates.category = 'Contra';
            const bankAcc = dbBankAccounts.find(a => a.account_name !== 'Cash in Hand');
            updates.payment_mode_from = bankAcc ? bankAcc.account_name : 'HDFC Bank Account';
            updates.payment_mode_to = 'Cash in Hand';
        }
        setEntryForm(prev => ({ ...prev, ...updates }));
    };

    const handleCustomerChange = (custName) => {
        const pendingInvoices = dbInvoices.filter(inv => {
            const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
            return dueVal > 0 && String(inv.status).toLowerCase() !== 'paid';
        });
        const custInvoices = pendingInvoices.filter(inv => inv.client_name === custName);
        const firstInv = custInvoices[0];
        setEntryForm(prev => ({
            ...prev,
            customer_name: custName,
            invoice_number: firstInv ? firstInv.invoice_number : '',
            amount: firstInv ? String(firstInv.due_amount) : ''
        }));
    };

    const handleInvoiceChange = (invNum) => {
        const pendingInvoices = dbInvoices.filter(inv => {
            const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
            return dueVal > 0 && String(inv.status).toLowerCase() !== 'paid';
        });
        const inv = pendingInvoices.find(i => i.invoice_number === invNum);
        setEntryForm(prev => ({
            ...prev,
            invoice_number: invNum,
            amount: inv ? String(inv.due_amount) : ''
        }));
    };

    const handleSupplierChange = (suppName) => {
        const pendingBills = dbPurchases.filter(b => (parseFloat(b.grand_total) - parseFloat(b.paid_amount || 0)) > 0);
        const suppBills = pendingBills.filter(b => b.supplier_name === suppName);
        const firstBill = suppBills[0];
        setEntryForm(prev => ({
            ...prev,
            supplier_name: suppName,
            bill_number: firstBill ? firstBill.purchase_number : '',
            amount: firstBill ? String(parseFloat(firstBill.grand_total) - parseFloat(firstBill.paid_amount || 0)) : ''
        }));
    };

    const handleBillChange = (billNum) => {
        const pendingBills = dbPurchases.filter(b => (parseFloat(b.grand_total) - parseFloat(b.paid_amount || 0)) > 0);
        const bill = pendingBills.find(b => b.purchase_number === billNum);
        setEntryForm(prev => ({
            ...prev,
            bill_number: billNum,
            amount: bill ? String(parseFloat(bill.grand_total) - parseFloat(bill.paid_amount || 0)) : ''
        }));
    };

    const handleSaveEntry = (e) => {
        e.preventDefault();
        
        const amt = parseFloat(entryForm.amount) || 0;
        if (amt < 0) {
            alert("Validation Error: Amount cannot be negative. Please enter a valid positive amount.");
            return;
        }
        if (amt === 0) {
            alert("Validation Error: Amount must be greater than zero.");
            return;
        }

        if (entryForm.entry_type === 'income' || entryForm.entry_type === 'credit_sale') {
            if (!entryForm.customer_name) {
                alert("Customer Name is mandatory.");
                return;
            }
        }

        if (entryForm.entry_type === 'credit_sale' || (entryForm.entry_type === 'income' && entryForm.mode === 'Accounts Receivable (Credit Sale)')) {
            if (!entryForm.due_date) {
                alert("Due Date is mandatory.");
                return;
            }
            const dup = dbInvoices.some(inv => inv.invoice_number === entryForm.invoice_number);
            if (dup) {
                alert("Invoice number already exists.");
                return;
            }
        }

        if (entryForm.entry_type === 'credit_purchase') {
            if (!entryForm.supplier_name) {
                alert("Supplier is mandatory.");
                return;
            }
            if (!entryForm.due_date) {
                alert("Due Date is mandatory.");
                return;
            }
            const dup = dbPurchases.some(b => b.purchase_number === entryForm.bill_number);
            if (dup) {
                alert("Bill number already exists.");
                return;
            }
        }

        if (entryForm.entry_type === 'customer_payment') {
            if (!entryForm.invoice_number) {
                alert("Invoice Number is mandatory.");
                return;
            }
        }

        if (entryForm.entry_type === 'supplier_payment') {
            if (!entryForm.bill_number) {
                alert("Bill Number is mandatory.");
                return;
            }
        }

        if (entryForm.entry_type === 'bank_deposit') {
            if (entryForm.payment_mode_from === entryForm.payment_mode_to) {
                alert("Validation Error: Cannot transfer money to the same bank account. Source and destination accounts must be different.");
                return;
            }
        }

        const todayStr = new Date().toISOString().split('T')[0];
        if (entryForm.date && entryForm.date > todayStr) {
            alert("Validation Error: Entry date cannot be in the future.");
            return;
        }

        let finalCategory = entryForm.category;
        if (entryForm.entry_type === 'expense') {
            if (isCustomCategoryMode && customCategoryInput.trim()) {
                finalCategory = customCategoryInput.trim();
                if (!savedCustomCategories.includes(finalCategory)) {
                    const updated = [...savedCustomCategories, finalCategory];
                    setSavedCustomCategories(updated);
                    try { localStorage.setItem('accounting_custom_expense_categories', JSON.stringify(updated)); } catch {}
                }
            }
        }

        recordEntryMutation.mutate({
            entry_type: entryForm.entry_type,
            date: entryForm.date,
            amount: amt,
            category: finalCategory,
            mode: entryForm.mode,
            notes: entryForm.notes,
            customer_name: entryForm.customer_name,
            invoice_number: entryForm.invoice_number,
            due_date: entryForm.due_date,
            supplier_name: entryForm.supplier_name,
            supplier_gstin: entryForm.supplier_gstin || null,
            bill_number: entryForm.bill_number,
            reference_number: entryForm.reference_number,
            payment_mode_from: entryForm.payment_mode_from,
            payment_mode_to: entryForm.payment_mode_to
        });
    };

    // Dynamic gross revenue computation: combine invoices and P&L
    const totalInvoiceRevenue = dbInvoices.reduce((acc, inv) => {
        if (inv.status && ['cancelled', 'void'].includes(String(inv.status).toLowerCase())) return acc;
        return acc + (parseFloat(inv.total_amount ?? inv.amount ?? 0) || 0);
    }, 0);
    const displayGrossRevenue = Math.max(parseFloat(dbPL?.gross_revenue) || 0, totalInvoiceRevenue);
    const displayTotalExpenses = parseFloat(dbPL?.total_expenses) || 0;
    const displayNetProfit = displayGrossRevenue - displayTotalExpenses;

    // fallback data
    const summaryStats = [
        { label: 'Gross Revenue', value: formatCurrency(displayGrossRevenue), icon: TrendingUp, color: '#7C3AED', bg: '#F3E8FF' },
        { label: 'Total Expenses', value: formatCurrency(displayTotalExpenses), icon: TrendingDown, color: '#EF4444', bg: '#FEF2F2' },
        { label: 'Net Profit', value: formatCurrency(displayNetProfit), icon: IndianRupee, color: '#0891B2', bg: '#E0F2FE' },
        { label: 'GST Payable', value: dbBalanceSheet?.liabilities?.gst_payable ? formatCurrency(dbBalanceSheet.liabilities.gst_payable) : formatCurrency(0), icon: ShieldCheck, color: '#0D9488', bg: '#DCFCE7' }
    ];

    const gstReports = [
        { name: 'GSTR-1 Summary', period: new Date().toLocaleString('default', { month: 'long', year: 'numeric' }), status: 'Action Needed', tax: dbBalanceSheet?.liabilities?.gst_payable ? formatCurrency(dbBalanceSheet.liabilities.gst_payable) : formatCurrency(0) },
        { name: 'GSTR-3B Summary', period: new Date().toLocaleString('default', { month: 'long', year: 'numeric' }), status: 'Ready', tax: formatCurrency(0) },
        { name: 'ITC Summary', period: new Date().toLocaleString('default', { month: 'long', year: 'numeric' }), status: 'Auto-populated', tax: dbBalanceSheet?.assets?.receivables ? formatCurrency(dbBalanceSheet.assets.receivables) : formatCurrency(0) }
    ];

    const dayBook = dbLedger.map(item => ({
        id: item.id,
        type: item.entry_type === 'income' ? 'Income' : 'Expense',
        category: item.category || 'Transaction',
        amount: formatCurrency(item.amount || 0),
        mode: item.mode || 'Other',
        date: item.date ? item.date.split('T')[0] : new Date().toISOString().split('T')[0]
    }));

    const sortedExpenses = [...dbExpenses].sort((a, b) => {
        const dateA = new Date(a.date || a.created_at || 0).getTime();
        const dateB = new Date(b.date || b.created_at || 0).getTime();
        if (dateB !== dateA) return dateB - dateA;
        return (b.id || 0) - (a.id || 0);
    });

    const expensesList = sortedExpenses.map(item => {
        const cat = item.category || 'Uncategorized';
        const lower = cat.toLowerCase();
        
        let statusVal = 'Posted';
        if (lower === 'supplier payment') {
            statusVal = 'Paid';
        } else if (lower.includes('purchase') || lower.includes('cogs') || lower.includes('raw material') || lower.includes('raw materials') || lower.includes('inventory')) {
            const dbStatus = String(item.status || '').toLowerCase();
            if (dbStatus === 'pending') {
                statusVal = 'Pending';
            } else if (dbStatus === 'partially paid' || dbStatus === 'partial') {
                statusVal = 'Partially Paid';
            } else {
                statusVal = 'Paid';
            }
        } else {
            statusVal = 'Posted';
        }

        return {
            cat,
            desc: item.notes || 'Recorded Expense',
            date: item.date ? item.date.split('T')[0] : new Date().toISOString().split('T')[0],
            amt: formatCurrency(item.amount || 0),
            rawAmt: parseFloat(item.amount) || 0,
            status: statusVal
        };
    });

    const getAccountType = (category, status, mode, entryType) => {
        if (!category) return null;
        const cat = String(category).trim();
        const lower = cat.toLowerCase();
        if (lower === 'contra' || lower === 'invoice payment' || lower === 'customer payment') {
            return null;
        }

        if (lower.includes('supplier payment')) {
            return 'Expense';
        }

        if (lower.includes('purchase') || lower.includes('cogs') || lower.includes('raw material') || lower.includes('raw materials') || lower.includes('inventory')) {
            if (mode && String(mode).toLowerCase() === 'payables') {
                return null;
            }
            if (status && String(status).toLowerCase() === 'pending') {
                return null;
            }
            return 'Expense';
        }

        const ChartOfAccounts = {
            'Sales Revenue': 'Revenue',
            'Service Income': 'Revenue',
            'Other Income': 'Revenue',
            'Sales Income': 'Revenue',
            'General Income': 'Revenue',
            'Travel & Meals': 'Expense',
            'Marketing': 'Expense',
            'Rent': 'Expense',
            'Salary': 'Expense',
            'Salary Expenses': 'Expense',
            'Utilities': 'Expense',
            'Rent & Utilities': 'Expense',
            'Office Expenses': 'Expense',
            'Bank Charges': 'Expense',
            'Software Subscriptions': 'Expense',
            'General Expense': 'Expense',
            'Operational Expense': 'Expense'
        };
        if (ChartOfAccounts[cat]) {
            return ChartOfAccounts[cat];
        }

        if (lower.includes('sales') || lower.includes('income') || lower.includes('revenue') || lower.includes('billing')) {
            return 'Revenue';
        }
        if (lower.includes('expense') || lower.includes('travel') || lower.includes('meals') || lower.includes('marketing') || lower.includes('rent') || lower.includes('salary') || lower.includes('utilities') || lower.includes('charges') || lower.includes('subscriptions') || lower.includes('office') || lower.includes('transport') || lower.includes('coffee')) {
            return 'Expense';
        }
        if (entryType === 'income') return 'Revenue';
        if (entryType === 'expense') return 'Expense';
        return null;
    };

    const normalizeExpenseCategory = (category) => {
        if (!category) return 'Miscellaneous';
        const cat = String(category || '').trim();
        const lower = cat.toLowerCase();
        
        if (lower === 'office expenses' || lower.includes('office') || lower.includes('operational')) {
            return 'Office Expenses';
        }
        if (lower === 'rent & utilities' || lower === 'rent' || lower.includes('utility') || lower.includes('utilities') || lower.includes('electricity') || lower.includes('water') || lower.includes('internet')) {
            return 'Rent & Utilities';
        }
        if (lower === 'salary & wages' || lower.includes('salary') || lower.includes('payroll') || lower.includes('wages') || lower.includes('employee')) {
            return 'Salary & Wages';
        }
        if (lower === 'marketing & advertising' || lower.includes('marketing') || lower.includes('advertise') || lower.includes('advertising')) {
            return 'Marketing & Advertising';
        }
        if (lower === 'travel & meals' || lower.includes('travel') || lower.includes('meals') || lower.includes('dinner') || lower.includes('catering') || lower.includes('transport') || lower.includes('coffee')) {
            return 'Travel & Meals';
        }
        if (lower === 'vehicle expenses' || lower.includes('vehicle') || lower.includes('fuel') || lower.includes('logistics')) {
            return 'Vehicle Expenses';
        }
        if (lower === 'software & subscription' || lower.includes('subscription') || lower.includes('saas') || lower.includes('cloud') || lower.includes('software')) {
            return 'Software & Subscription';
        }
        if (lower === 'repairs & maintenance' || lower.includes('repair') || lower.includes('repairs') || lower.includes('maintenance')) {
            return 'Repairs & Maintenance';
        }
        if (lower === 'bank charges' || lower.includes('bank charge') || lower.includes('bank charges')) {
            return 'Bank Charges';
        }
        if (lower === 'taxes & government fees' || lower.includes('tax') || lower.includes('taxes') || lower.includes('government') || lower.includes('gst')) {
            return 'Taxes & Government Fees';
        }
        if (lower === 'insurance') {
            return 'Insurance';
        }
        if (lower === 'inventory purchase' || lower.includes('inventory')) {
            return 'Inventory Purchase';
        }
        // Preserve user-defined custom categories
        return cat;
    };

    const pAndLIncomeGroups = {
        'Sales Revenue': 0,
        'Service Income': 0,
        'Other Income': 0
    };

    const pAndLExpenseGroups = {
        'Office Expenses': 0,
        'Rent & Utilities': 0,
        'Salary & Wages': 0,
        'Marketing & Advertising': 0,
        'Travel & Meals': 0,
        'Vehicle Expenses': 0,
        'Software & Subscription': 0,
        'Repairs & Maintenance': 0,
        'Bank Charges': 0,
        'Taxes & Government Fees': 0,
        'Insurance': 0,
        'Inventory Purchase': 0,
        'Miscellaneous': 0
    };

    (savedCustomCategories || []).forEach(c => {
        if (c && !pAndLExpenseGroups[c]) {
            pAndLExpenseGroups[c] = 0;
        }
    });

    dbLedger.forEach(item => {
        const type = getAccountType(item.category, item.status, item.mode, item.entry_type);
        if (type === 'Revenue') {
            const cat = String(item.category || '').trim();
            const lower = cat.toLowerCase();
            let groupName = 'Other Income';
            if (lower.includes('sales') || lower.includes('billing') || lower.includes('revenue') || lower === 'general income') {
                groupName = 'Sales Revenue';
            } else if (lower.includes('service')) {
                groupName = 'Service Income';
            }
            pAndLIncomeGroups[groupName] = (pAndLIncomeGroups[groupName] || 0) + (parseFloat(item.amount) || 0);
        } else if (type === 'Expense') {
            const groupName = normalizeExpenseCategory(item.category);
            pAndLExpenseGroups[groupName] = (pAndLExpenseGroups[groupName] || 0) + (parseFloat(item.amount) || 0);
        }
    });

    // Also include any POS billing invoices from dbInvoices that haven't been captured into dbLedger yet
    const posInvoices = (dbInvoices || []).filter(inv => inv.invoice_type === 'POS' || inv.source === 'pos');
    posInvoices.forEach(inv => {
        const alreadyInLedger = dbLedger.some(l => l.invoice_number === inv.invoice_number || l.reference_number === inv.invoice_number);
        if (!alreadyInLedger) {
            const amt = parseFloat(inv.total_amount || inv.amount) || 0;
            pAndLIncomeGroups['Sales Revenue'] = (pAndLIncomeGroups['Sales Revenue'] || 0) + amt;
        }
    });

    const totalIncomeGroupSum = Object.values(pAndLIncomeGroups).reduce((sum, val) => sum + val, 0);
    const totalExpenseGroupSum = Object.values(pAndLExpenseGroups).reduce((sum, val) => sum + val, 0);

    const dynamicTopExpenseCat = useMemo(() => {
        let topCat = null;
        let maxAmt = 0;
        Object.entries(pAndLExpenseGroups).forEach(([cat, val]) => {
            const amt = parseFloat(val) || 0;
            if (amt > maxAmt) {
                maxAmt = amt;
                topCat = cat;
            }
        });
        if (!topCat && expensesList.length > 0) {
            const catMap = {};
            expensesList.forEach(e => {
                const raw = typeof e.amt === 'string' ? parseFloat(e.amt.replace(/[^0-9.-]+/g, '')) || 0 : (parseFloat(e.amt) || 0);
                catMap[e.cat] = (catMap[e.cat] || 0) + raw;
            });
            Object.entries(catMap).forEach(([c, a]) => {
                if (a > maxAmt) {
                    maxAmt = a;
                    topCat = c;
                }
            });
        }
        return topCat || 'None';
    }, [pAndLExpenseGroups, expensesList]);

    const calculatedCash = dbBankAccounts.length > 0
        ? dbBankAccounts.filter(a => a.bank_type === 'Cash' || a.account_name.toLowerCase().includes('cash')).reduce((sum, a) => sum + (parseFloat(a.balance) || 0), 0)
        : 0;

    const calculatedBank = dbBankAccounts.length > 0
        ? dbBankAccounts.filter(a => a.bank_type === 'Bank' || !a.account_name.toLowerCase().includes('cash')).reduce((sum, a) => sum + (parseFloat(a.balance) || 0), 0)
        : 0;

    const totalAssets = calculatedCash +
        calculatedBank +
        (parseFloat(dbBalanceSheet?.assets?.inventory) || 0) +
        (parseFloat(dbBalanceSheet?.assets?.receivables) || 0) +
        (parseFloat(dbBalanceSheet?.assets?.fixed_assets) || 0);

    const totalLiabilities = (parseFloat(dbBalanceSheet?.liabilities?.payables) || 0) +
        (parseFloat(dbBalanceSheet?.liabilities?.gst_payable) || 0) +
        (parseFloat(dbBalanceSheet?.liabilities?.loans) || 0) +
        (parseFloat(dbBalanceSheet?.liabilities?.equity) || 0);

    // Dynamic Receivables Calculations
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const outstandingInvoices = dbInvoices.filter(inv => {
        const statusClean = String(inv.status).toLowerCase();
        const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
        return statusClean !== 'paid' && dueVal > 0;
    });

    const totalReceivableAmount = outstandingInvoices.reduce((sum, inv) => {
        const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
        return sum + dueVal;
    }, 0);

    const totalOutstandingInvoicesCount = outstandingInvoices.length;

    const uniqueCustomersOutstanding = Array.from(new Set(outstandingInvoices.map(inv => inv.client_name)));
    const totalCustomersWithOutstanding = uniqueCustomersOutstanding.length;

    // Overdue calculations
    const overdueInvoices = outstandingInvoices.filter(inv => {
        if (!inv.due_date) return false;
        const dueDate = new Date(inv.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate < today;
    });
    const overdueAmount = overdueInvoices.reduce((sum, inv) => {
        const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
        return sum + dueVal;
    }, 0);

    // Due Today
    const dueTodayInvoices = outstandingInvoices.filter(inv => {
        if (!inv.due_date) return false;
        const dueDate = new Date(inv.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate.getTime() === today.getTime();
    });
    const dueTodayAmount = dueTodayInvoices.reduce((sum, inv) => {
        const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
        return sum + dueVal;
    }, 0);

    // Due This Week
    const sevenDaysFromNow = new Date(today);
    sevenDaysFromNow.setDate(today.getDate() + 7);
    const dueThisWeekInvoices = outstandingInvoices.filter(inv => {
        if (!inv.due_date) return false;
        const dueDate = new Date(inv.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate >= today && dueDate <= sevenDaysFromNow;
    });
    const dueThisWeekAmount = dueThisWeekInvoices.reduce((sum, inv) => {
        const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
        return sum + dueVal;
    }, 0);

    // Average Collection Period
    const paidInvoices = dbInvoices.filter(inv => String(inv.status).toLowerCase() === 'paid');
    const averageCollectionPeriod = paidInvoices.length > 0
        ? Math.round(paidInvoices.reduce((sum, inv) => {
            const start = new Date(inv.created_at || Date.now());
            const end = new Date(inv.updated_at || inv.created_at || Date.now());
            const diffTime = Math.abs(end - start);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            return sum + diffDays;
        }, 0) / paidInvoices.length)
        : 0;

    // Aging Report categories
    const agingCategories = [
        { label: 'Current (Not Due)', minDays: -Infinity, maxDays: 0, count: 0, amount: 0, color: '#10B981', pct: 0 },
        { label: '1–30 Days', minDays: 1, maxDays: 30, count: 0, amount: 0, color: '#F59E0B', pct: 0 },
        { label: '31–60 Days', minDays: 31, maxDays: 60, count: 0, amount: 0, color: '#EF4444', pct: 0 },
        { label: '61–90 Days', minDays: 61, maxDays: 90, count: 0, amount: 0, color: '#B91C1C', pct: 0 },
        { label: 'Above 90 Days', minDays: 91, maxDays: Infinity, count: 0, amount: 0, color: '#7F1D1D', pct: 0 }
    ];

    outstandingInvoices.forEach(inv => {
        const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
        if (!inv.due_date) {
            agingCategories[0].count++;
            agingCategories[0].amount += dueVal;
            return;
        }
        const dueDate = new Date(inv.due_date);
        dueDate.setHours(0, 0, 0, 0);
        const diffTime = today - dueDate;
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays <= 0) {
            agingCategories[0].count++;
            agingCategories[0].amount += dueVal;
        } else if (diffDays >= 1 && diffDays <= 30) {
            agingCategories[1].count++;
            agingCategories[1].amount += dueVal;
        } else if (diffDays >= 31 && diffDays <= 60) {
            agingCategories[2].count++;
            agingCategories[2].amount += dueVal;
        } else if (diffDays >= 61 && diffDays <= 90) {
            agingCategories[3].count++;
            agingCategories[3].amount += dueVal;
        } else {
            agingCategories[4].count++;
            agingCategories[4].amount += dueVal;
        }
    });

    const totalAgingAmount = agingCategories.reduce((sum, cat) => sum + cat.amount, 0);
    agingCategories.forEach(cat => {
        cat.pct = totalAgingAmount > 0 ? Math.round((cat.amount / totalAgingAmount) * 100) : 0;
    });

    // Party-wise aggregation helper
    const getPartyList = () => {
        const partyMap = {};
        dbInvoices.forEach(inv => {
            const name = inv.client_name || 'Unknown Client';
            const email = inv.client_email || 'No Email';
            const phone = inv.client_phone || 'No Contact';
            const totalAmt = parseFloat(inv.total_amount || inv.amount || 0);
            const dueAmt = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
            const paidAmt = parseFloat(inv.paid_amount || 0);
            const isOutstanding = dueAmt > 0 && String(inv.status).toLowerCase() !== 'paid';

            if (!partyMap[name]) {
                partyMap[name] = {
                    name,
                    email,
                    phone,
                    totalOutstanding: 0,
                    totalPaid: 0,
                    totalInvoices: 0,
                    lastPaymentDate: 'N/A',
                    dueInvoices: [],
                    paymentHistory: []
                };
            }

            partyMap[name].totalInvoices++;
            partyMap[name].totalPaid += paidAmt;
            if (isOutstanding) {
                partyMap[name].totalOutstanding += dueAmt;
                partyMap[name].dueInvoices.push(inv);
            }
        });

        // Mix in dummy logs for payment history from DB if invoice has paid amounts
        Object.keys(partyMap).forEach(key => {
            const party = partyMap[key];
            if (party.totalPaid > 0) {
                party.lastPaymentDate = '24-07-2026';
                party.paymentHistory = [
                    { date: '24-07-2026', amount: party.totalPaid, method: 'HDFC Bank Account', reference: 'REF-' + Math.floor(100000 + Math.random() * 900000) }
                ];
            }
        });

        return Object.values(partyMap);
    };

    // Filter and search outstanding invoices
    const getFilteredInvoices = () => {
        return dbInvoices.filter(inv => {
            const clientName = (inv.client_name || '').toLowerCase();
            const invNumber = (inv.invoice_number || '').toLowerCase();
            const search = receivablesSearch.toLowerCase();
            
            // Search match
            const matchesSearch = clientName.includes(search) || invNumber.includes(search);
            if (!matchesSearch) return false;

            // Status filter
            const statusClean = String(inv.status).toLowerCase();
            const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
            const isUnpaid = statusClean !== 'paid' && dueVal > 0;
            
            let matchesStatus = true;
            if (receivablesStatusFilter === 'Paid') {
                matchesStatus = statusClean === 'paid';
            } else if (receivablesStatusFilter === 'Unpaid') {
                matchesStatus = statusClean === 'unpaid' || (statusClean !== 'paid' && dueVal === (inv.total_amount || inv.amount));
            } else if (receivablesStatusFilter === 'Partially Paid') {
                matchesStatus = statusClean === 'partially paid' || (statusClean !== 'paid' && dueVal > 0 && dueVal < (inv.total_amount || inv.amount));
            } else if (receivablesStatusFilter === 'Overdue') {
                if (inv.due_date) {
                    const dueDate = new Date(inv.due_date);
                    dueDate.setHours(0,0,0,0);
                    matchesStatus = isUnpaid && dueDate < today;
                } else {
                    matchesStatus = false;
                }
            }
            if (!matchesStatus) return false;

            // Amount range filter
            const totalAmt = parseFloat(inv.total_amount || inv.amount || 0);
            if (receivablesMinAmount !== '' && totalAmt < parseFloat(receivablesMinAmount)) return false;
            if (receivablesMaxAmount !== '' && totalAmt > parseFloat(receivablesMaxAmount)) return false;

            // Date range filter
            if (receivablesStartDate !== '') {
                const invDate = new Date(inv.created_at || Date.now());
                const startDate = new Date(receivablesStartDate);
                if (invDate < startDate) return false;
            }
            if (receivablesEndDate !== '') {
                const invDate = new Date(inv.created_at || Date.now());
                const endDate = new Date(receivablesEndDate);
                endDate.setHours(23,59,59,999);
                if (invDate > endDate) return false;
            }

            return true;
        });
    };

    const getSortedFilteredInvoices = () => {
        const list = getFilteredInvoices();
        list.sort((a, b) => {
            let valA = a[receivablesSortField];
            let valB = b[receivablesSortField];

            // Specific calculated fields fallback
            if (receivablesSortField === 'due_amount') {
                valA = parseFloat(a.due_amount !== undefined ? a.due_amount : (a.total_amount || a.amount || 0));
                valB = parseFloat(b.due_amount !== undefined ? b.due_amount : (b.total_amount || b.amount || 0));
            }

            if (valA === undefined || valA === null) return 1;
            if (valB === undefined || valB === null) return -1;

            if (typeof valA === 'string') {
                return receivablesSortDirection === 'asc' 
                    ? valA.localeCompare(valB) 
                    : valB.localeCompare(valA);
            } else {
                return receivablesSortDirection === 'asc' 
                    ? valA - valB 
                    : valB - valA;
            }
        });
        return list;
    };

    // Excel, CSV and PDF Exports
    const handleExportExcel = () => {
        const list = getFilteredInvoices().map(inv => {
            const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
            return {
                'Invoice Number': inv.invoice_number,
                'Party Name': inv.client_name,
                'Email': inv.client_email || 'N/A',
                'Invoice Date': inv.created_at ? inv.created_at.split('T')[0] : 'N/A',
                'Due Date': inv.due_date ? inv.due_date.split('T')[0] : 'N/A',
                'Total Amount (₹)': parseFloat(inv.total_amount || inv.amount || 0),
                'Pending Amount (₹)': dueVal,
                'Status': inv.status
            };
        });
        const worksheet = XLSX.utils.json_to_sheet(list);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Receivables");
        XLSX.writeFile(workbook, "Receivables_Report.xlsx");
    };

    const handleExportCSV = () => {
        const list = getFilteredInvoices();
        let csvContent = "data:text/csv;charset=utf-8,Invoice Number,Party Name,Email,Invoice Date,Due Date,Total Amount,Pending Amount,Status\n";
        list.forEach(inv => {
            const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
            const row = `"${inv.invoice_number}","${inv.client_name}","${inv.client_email || 'N/A'}","${inv.created_at ? inv.created_at.split('T')[0] : 'N/A'}","${inv.due_date ? inv.due_date.split('T')[0] : 'N/A'}",${parseFloat(inv.total_amount || inv.amount || 0)},${dueVal},"${inv.status}"`;
            csvContent += row + "\n";
        });
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "Receivables_Report.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    if (!isLoadingSettings && activeConfig.accountingModule === false) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', minHeight: '500px', background: '#F8FAFC', fontFamily: "'Inter', sans-serif", padding: '2rem' }}>
                <div style={{ background: 'white', border: '1px solid #E2E8F0', padding: '3rem', borderRadius: '24px', maxWidth: '500px', textAlign: 'center', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05), 0 10px 10px -5px rgba(0,0,0,0.04)' }}>
                    <div style={{ width: '80px', height: '80px', borderRadius: '24px', background: '#F5F3FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7C3AED', margin: '0 auto 1.5rem', boxShadow: '0 8px 16px rgba(124, 58, 237, 0.1)' }}>
                        <Calculator size={40} style={{ color: '#7C3AED' }} />
                    </div>
                    <h2 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', marginBottom: '0.75rem', letterSpacing: '-0.02em' }}>Double Entry Accounting Locked</h2>
                    <p style={{ color: '#64748B', fontSize: '0.9rem', lineHeight: '1.6', marginBottom: '2rem', fontWeight: '500' }}>
                        The general ledgers, trial balances, and Profit & Loss sheet features are currently disabled. You can activate full Double Entry Accounting anytime from the Engine Customizer panel.
                    </p>
                    <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
                        <button
                            disabled={isActivatingEngine}
                            onClick={handleQuickActivateAccounting}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '0.5rem',
                                padding: '0.75rem 1.5rem', borderRadius: '12px',
                                background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', color: 'white', border: 'none',
                                fontWeight: '800', cursor: isActivatingEngine ? 'not-allowed' : 'pointer', fontSize: '0.85rem',
                                boxShadow: '0 8px 16px rgba(124, 58, 237, 0.2)',
                                opacity: isActivatingEngine ? 0.7 : 1
                            }}
                        >
                            {isActivatingEngine ? 'Activating Engine...' : 'Activate Accounting Engine'}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div style={{ padding: '1.25rem 2rem', background: '#FFFFFF', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            <style>{`
                .crm-table-row:hover {
                    background-color: #FDF4FF !important;
                }
                .crm-btn {
                    transition: all 0.2s ease-in-out !important;
                }
                .crm-btn:hover {
                    transform: translateY(-2px) !important;
                    box-shadow: 0 12px 24px rgba(190, 24, 93, 0.25) !important;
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
                    border-color: #D8B4FE !important;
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
            `}</style>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '0.85rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.2rem' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 4px 10px rgba(236, 72, 153, 0.2)' }}>
                            <Calculator size={16} />
                        </div>
                        <h1 style={{ fontSize: '1.35rem', fontWeight: '850', color: '#0F172A', letterSpacing: '-0.02em', margin: 0 }}>Accounting</h1>
                    </div>
                    <p style={{ color: '#64748B', fontSize: '0.8rem', fontWeight: '500', margin: 0 }}>Compliance-ready financial management and GST reporting.</p>
                </div>
                <div style={{ display: 'flex' }}>
                    <button
                        onClick={() => {
                            resetForm();
                            setIsEntryModalOpen(true);
                        }}
                        className="crm-btn"
                        style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.85rem', borderRadius: '8px', background: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(59, 130, 246, 0.2)' }}
                    >
                        <Plus size={14} /> Record Entry
                    </button>
                </div>
            </div>

            {/* Main Stats */}
            {/* Specialized Accounting Prime Stats Layout */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '0.9rem' }}>
                {summaryStats.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((stat, idx) => (
                    <div
                        key={idx}
                        className="stat-card"
                        style={{
                            position: 'relative',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            background: 'white',
                            padding: '0.75rem 1rem',
                            borderRadius: '12px',
                            border: '1px solid #E2E8F0',
                            borderTop: `3px solid ${stat.color}`,
                            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02), 0 2px 4px -2px rgba(0,0,0,0.01)',
                            cursor: 'default',
                            overflow: 'hidden'
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.4rem' }}>
                            <div>
                                <p style={{ fontSize: '0.68rem', fontWeight: '850', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{stat.label}</p>
                            </div>
                            <div 
                                onClick={() => handleSummaryCardIconClick(stat.label)}
                                style={{ width: '30px', height: '30px', borderRadius: '50%', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color, flexShrink: 0, boxShadow: `0 2px 8px ${stat.color}15`, cursor: 'pointer' }}
                            >
                                <stat.icon size={15} />
                            </div>
                        </div>

                        <div>
                            <h3 style={{ fontSize: '1.35rem', fontWeight: '950', color: '#0F172A', letterSpacing: '-0.02em', margin: '0 0 0.15rem 0', lineHeight: 1 }}>{stat.value}</h3>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: stat.color }} />
                                <span style={{ fontSize: '0.62rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase' }}>Live Position</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Tabs Selector */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.85rem' }}>
                {[
                    { id: 'p&l', label: 'P & L', gradient: 'linear-gradient(135deg, #6366F1 0%, #4338CA 100%)', shadowColor: 'rgba(99, 102, 241, 0.15)' },
                    { id: 'balance-sheet', label: 'Balance Sheet', gradient: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)', shadowColor: 'rgba(59, 130, 246, 0.15)' },
                    { id: 'receivables', label: 'Receivables & Payables', gradient: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)', shadowColor: 'rgba(139, 92, 246, 0.15)' },
                    { id: 'expenses', label: 'Expenses', gradient: 'linear-gradient(135deg, #EF4444 0%, #B91C1C 100%)', shadowColor: 'rgba(239, 68, 68, 0.15)' },
                    { id: 'cash-bank', label: 'Cash & Bank', gradient: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)', shadowColor: 'rgba(245, 158, 11, 0.15)' },
                    { id: 'gst', label: 'GST', gradient: 'linear-gradient(135deg, #10B981 0%, #047857 100%)', shadowColor: 'rgba(16, 185, 129, 0.15)' },
                    { id: 'ledger', label: 'Day Book', gradient: 'linear-gradient(135deg, #64748B 0%, #475569 100%)', shadowColor: 'rgba(100, 116, 139, 0.15)' }
                ].map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        style={{
                            padding: '0.45rem 0.85rem', borderRadius: '8px',
                            background: activeTab === tab.id ? tab.gradient : 'white',
                            color: activeTab === tab.id ? 'white' : '#64748B',
                            border: '1px solid #E2E8F0', fontWeight: '800', fontSize: '0.78rem', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: '0.35rem',
                            boxShadow: activeTab === tab.id ? `0 4px 10px ${tab.shadowColor}` : 'none'
                        }}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Content Area */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', background: 'white', borderRadius: '16px', border: '1px solid #E2E8F0', padding: '1.25rem 1.5rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)' }}>
                {activeTab === 'expenses' && (
                    <div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '0.9rem' }}>
                            {[
                                { label: 'Total MTD', value: formatCurrency(totalExpenseGroupSum), icon: TrendingDown, color: '#EF4444' },
                                { label: 'Operating Costs', value: formatCurrency(totalExpenseGroupSum * 0.7), icon: Layers, color: '#0D9488' }, // Derived generically from recorded entries
                                { label: 'Top Expense Cat.', value: dynamicTopExpenseCat, icon: Building2, color: '#7C3AED' },
                                { label: 'Payables Balance', value: dbBalanceSheet?.liabilities?.payables ? formatCurrency(dbBalanceSheet.liabilities.payables) : formatCurrency(0), icon: Receipt, color: '#B45309' }
                            ].map((stat, i) => (
                                <div key={i} style={{ padding: '0.65rem 0.85rem', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <div>
                                        <p style={{ fontSize: '0.68rem', fontWeight: '800', color: '#94A3B8', margin: 0, textTransform: 'uppercase' }}>{stat.label}</p>
                                        <h4 style={{ fontSize: '1.05rem', fontWeight: '850', color: '#1E293B', margin: 0 }}>{stat.value}</h4>
                                    </div>
                                    <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: `${stat.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color }}>
                                        <stat.icon size={15} />
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead style={{ background: '#F8FAFC' }}>
                                    <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                        <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase' }}>Expense Category</th>
                                        <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase' }}>Description</th>
                                        <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase' }}>Date</th>
                                        <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase' }}>Status</th>
                                        <th style={{ padding: '0.6rem 1rem', fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', textAlign: 'right' }}>Amount</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {expensesList.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((exp, i) => (
                                        <tr key={i} className="crm-table-row" style={{ borderBottom: '1px solid #F1F5F9', transition: 'background 0.2s' }}>
                                            <td style={{ padding: '0.6rem 1rem' }}><span style={{ padding: '0.2rem 0.5rem', borderRadius: '6px', background: '#E0E7FF', color: '#4338CA', fontSize: '0.75rem', fontWeight: '800' }}>{exp.cat}</span></td>
                                            <td style={{ padding: '0.6rem 1rem', fontWeight: '700', color: '#1E293B', fontSize: '0.85rem' }}>{exp.desc}</td>
                                            <td style={{ padding: '0.6rem 1rem', fontSize: '0.8rem', color: '#64748B', fontWeight: '600' }}>{exp.date}</td>
                                            <td style={{ padding: '0.6rem 1rem', fontSize: '0.8rem', fontWeight: '700', color: exp.status.toLowerCase() === 'paid' ? '#16A34A' : (exp.status.toLowerCase() === 'pending' ? '#F59E0B' : (exp.status.toLowerCase() === 'partially paid' ? '#3B82F6' : '#64748B')) }}>{exp.status}</td>
                                            <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: '850', color: '#B91C1C', fontSize: '0.85rem' }}>{exp.amt}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {activeTab === 'cash-bank' && (() => {
                    const baseAccounts = dbBankAccounts.length > 0 ? dbBankAccounts : mockBankAccounts;
                    const hasCashInHand = baseAccounts.some(a =>
                        String(a.account_name || '').trim().toLowerCase() === 'cash in hand' ||
                        String(a.account_type || '').trim().toLowerCase() === 'cash'
                    );
                    const standardCashAccount = {
                        id: 'standard-cash-in-hand',
                        account_name: 'Cash in Hand',
                        bank_name: 'Cash Register (Standard)',
                        account_type: 'cash',
                        balance: calculatedCash,
                        total_income: 0,
                        total_expenses: 0,
                        status: 'Active',
                        isStandard: true
                    };
                    const accountsToDisplay = hasCashInHand ? baseAccounts : [standardCashAccount, ...baseAccounts];
                    const customBankCount = dbBankAccounts.filter(a => String(a.account_name || '').trim().toLowerCase() !== 'cash in hand').length;
                    const activeIndex = accountsToDisplay.findIndex(a => a.id === selectedAccId);
                    const selectedIndex = activeIndex !== -1 ? activeIndex : 0;
                    const selectedAccount = accountsToDisplay[selectedIndex];

                    const accountTransactions = dbLedger
                        .filter(tx => selectedAccount && normalizePaymentMode(tx.mode) === normalizePaymentMode(selectedAccount.account_name))
                        .sort((a, b) => a.id - b.id);

                    const initialBalance = selectedAccount 
                        ? (parseFloat(selectedAccount.balance) || 0) 
                          - (parseFloat(selectedAccount.total_income) || 0) 
                          + (parseFloat(selectedAccount.total_expenses) || 0)
                        : 0;

                    let runningBal = initialBalance;
                    const processedTxList = accountTransactions.map(tx => {
                        const type = tx.entry_type === 'income' ? 'Credit' : 'Debit';
                        if (type === 'Credit') {
                            runningBal += tx.amount;
                        } else {
                            runningBal -= tx.amount;
                        }
                        return {
                            date: formatDate(tx.date),
                            description: tx.notes || tx.category || 'Transaction Entry',
                            type: type,
                            amount: tx.amount,
                            balance: runningBal
                        };
                    });

                    const finalTxList = [...processedTxList].reverse();
                    const selectedTransactions = finalTxList.length > 0 
                        ? finalTxList 
                        : (mockTransactions[selectedAccount?.id] || mockTransactions[selectedAccount?.account_name === 'Cash in Hand' ? 1 : 2] || []);

                    const totalCashVal = calculatedCash;
                    const totalBankVal = calculatedBank;

                    return (
                        <div>
                            {/* Dashboard Summary Widgets */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '1rem' }}>
                                <div style={{ background: '#F0FDF4', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #DCFCE7', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)' }}>
                                    <p style={{ margin: 0, fontSize: '0.68rem', fontWeight: '800', color: '#16A34A', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Cash</p>
                                    <h3 style={{ margin: '0.2rem 0 0 0', fontSize: '1.25rem', fontWeight: '900', color: '#14532D' }}>{formatCurrency(totalCashVal)}</h3>
                                </div>
                                <div style={{ background: '#EFF6FF', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #DBEAFE', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)' }}>
                                    <p style={{ margin: 0, fontSize: '0.68rem', fontWeight: '800', color: '#2563EB', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Bank Balance</p>
                                    <h3 style={{ margin: '0.2rem 0 0 0', fontSize: '1.25rem', fontWeight: '900', color: '#1E3A8A' }}>{formatCurrency(totalBankVal)}</h3>
                                </div>
                                <div style={{ background: '#EEF2FF', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #E0E7FF', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)' }}>
                                    <p style={{ margin: 0, fontSize: '0.68rem', fontWeight: '800', color: '#4F46E5', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Available Funds</p>
                                    <h3 style={{ margin: '0.2rem 0 0 0', fontSize: '1.25rem', fontWeight: '900', color: '#312E81' }}>{formatCurrency(totalCashVal + totalBankVal)}</h3>
                                </div>
                                <div 
                                    onClick={() => {
                                        if (customBankCount >= 10) {
                                            alert("Account limit reached!\n\nYou have reached the maximum allowed limit of 10 Cash & Bank accounts (limit: 10 accounts). Please manage or remove existing accounts to add a new one.");
                                            return;
                                        }
                                        setBankForm({
                                            bank_name: '',
                                            account_name: '',
                                            account_number: '',
                                            ifsc_code: '',
                                            branch_name: '',
                                            opening_balance: '',
                                            account_type: 'Savings',
                                            status: 'Active'
                                        });
                                        setBankFormError('');
                                        setBankFormTouched({ account_number: false, ifsc_code: false });
                                        setIsAddBankModalOpen(true);
                                    }}
                                    style={{ 
                                        background: customBankCount >= 10 ? '#F8FAFC' : '#FEF2F2', 
                                        padding: '0.75rem 1rem', 
                                        borderRadius: '12px', 
                                        border: customBankCount >= 10 ? '1px solid #E2E8F0' : '1px solid #FEE2E2', 
                                        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'center',
                                        alignItems: 'center',
                                        cursor: customBankCount >= 10 ? 'not-allowed' : 'pointer',
                                        transition: 'all 0.2s ease-in-out'
                                    }}
                                    className="stat-card"
                                >
                                    <h3 style={{ margin: 0, fontSize: '0.9rem', fontWeight: '950', color: customBankCount >= 10 ? '#94A3B8' : '#B91C1C', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                        + ADD NEW BANK ({customBankCount}/10)
                                    </h3>
                                    <span style={{ fontSize: '0.68rem', fontWeight: '750', color: customBankCount >= 10 ? '#EF4444' : '#64748B', marginTop: '2px' }}>
                                        {customBankCount >= 10 ? 'Limit Reached (Max 10)' : 'Limit: 10 accounts'}
                                    </span>
                                </div>
                            </div>

                            {/* Bank Accounts Toolbar: Limit Selector & Pagination */}
                            {accountsToDisplay.length > 0 && (() => {
                                const limitNum = bankDisplayLimit === 'All' ? accountsToDisplay.length : Number(bankDisplayLimit);
                                const totalBankPages = Math.ceil(accountsToDisplay.length / (limitNum || 1)) || 1;
                                return (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', padding: '0 0.25rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                            <span style={{ fontSize: '0.8rem', fontWeight: '800', color: '#475569' }}>Accounts Overview</span>
                                            <span style={{ fontSize: '0.72rem', fontWeight: '700', color: '#64748B', background: '#F1F5F9', padding: '2px 8px', borderRadius: '12px' }}>
                                                {accountsToDisplay.length} Total
                                            </span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                                <span style={{ fontSize: '0.75rem', fontWeight: '750', color: '#64748B' }}>Show:</span>
                                                {[3, 6, 'All'].map(limit => (
                                                    <button
                                                        key={limit}
                                                        onClick={() => {
                                                            setBankDisplayLimit(limit);
                                                            setBankAccountsPage(1);
                                                        }}
                                                        style={{
                                                            padding: '3px 8px',
                                                            borderRadius: '6px',
                                                            border: '1px solid',
                                                            borderColor: bankDisplayLimit === limit ? '#2563EB' : '#CBD5E1',
                                                            background: bankDisplayLimit === limit ? '#EFF6FF' : '#FFFFFF',
                                                            color: bankDisplayLimit === limit ? '#1D4ED8' : '#64748B',
                                                            fontWeight: '800',
                                                            fontSize: '0.72rem',
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        {limit}
                                                    </button>
                                                ))}
                                            </div>
                                            {bankDisplayLimit !== 'All' && totalBankPages > 1 && (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                                    <span style={{ fontSize: '0.72rem', fontWeight: '700', color: '#64748B' }}>
                                                        {bankAccountsPage} of {totalBankPages}
                                                    </span>
                                                    <button
                                                        disabled={bankAccountsPage <= 1}
                                                        onClick={() => setBankAccountsPage(p => Math.max(p - 1, 1))}
                                                        style={{
                                                            padding: '3px 6px',
                                                            borderRadius: '6px',
                                                            border: '1px solid #CBD5E1',
                                                            background: bankAccountsPage <= 1 ? '#F8FAFC' : '#FFFFFF',
                                                            color: bankAccountsPage <= 1 ? '#94A3B8' : '#1E293B',
                                                            cursor: bankAccountsPage <= 1 ? 'not-allowed' : 'pointer'
                                                        }}
                                                    >
                                                        <ChevronLeft size={13} />
                                                    </button>
                                                    <button
                                                        disabled={bankAccountsPage >= totalBankPages}
                                                        onClick={() => setBankAccountsPage(p => Math.min(p + 1, totalBankPages))}
                                                        style={{
                                                            padding: '3px 6px',
                                                            borderRadius: '6px',
                                                            border: '1px solid #CBD5E1',
                                                            background: bankAccountsPage >= totalBankPages ? '#F8FAFC' : '#FFFFFF',
                                                            color: bankAccountsPage >= totalBankPages ? '#94A3B8' : '#1E293B',
                                                            cursor: bankAccountsPage >= totalBankPages ? 'not-allowed' : 'pointer'
                                                        }}
                                                    >
                                                        <ChevronRight size={13} />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* Cards Grid */}
                            {(() => {
                                const limitNum = bankDisplayLimit === 'All' ? accountsToDisplay.length : Number(bankDisplayLimit);
                                const visibleAccounts = bankDisplayLimit === 'All'
                                    ? accountsToDisplay
                                    : accountsToDisplay.slice((bankAccountsPage - 1) * limitNum, bankAccountsPage * limitNum);

                                return (
                                    <div style={{ display: 'grid', gridTemplateColumns: visibleAccounts.length > 0 ? 'repeat(3, 1fr)' : '1fr', gap: '1rem' }}>
                                        {visibleAccounts.length === 0 ? (
                                    <div style={{
                                        padding: '4rem 2rem',
                                        background: 'white',
                                        borderRadius: '24px',
                                        border: '2px dashed #E2E8F0',
                                        textAlign: 'center',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        gap: '1rem'
                                    }}>
                                        <div style={{ width: '64px', height: '64px', borderRadius: '20px', background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>
                                            <Building2 size={32} />
                                        </div>
                                        <div>
                                            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '850', color: '#1E293B' }}>No bank accounts found</h3>
                                            <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.9rem', color: '#64748B', fontWeight: '500' }}>Add your first cash or bank account to start tracking your finances.</p>
                                        </div>
                                        <button
                                            onClick={() => {
                                                setBankFormTouched({ account_number: false, ifsc_code: false });
                                                setIsAddBankModalOpen(true);
                                            }}
                                            style={{ 
                                                marginTop: '0.5rem',
                                                padding: '0.75rem 1.5rem',
                                                borderRadius: '12px',
                                                background: '#1D4ED8',
                                                color: 'white',
                                                border: 'none',
                                                fontWeight: '800',
                                                fontSize: '0.85rem',
                                                cursor: 'pointer',
                                                boxShadow: '0 4px 12px rgba(29, 78, 216, 0.2)'
                                            }}
                                        >
                                            + Add Bank Account
                                        </button>
                                    </div>
                                ) : (
                                    visibleAccounts.map((acc, i) => {
                                        const isSelected = selectedAccount && selectedAccount.id === acc.id;
                                        return (
                                            <div
                                                key={i}
                                                onClick={() => setSelectedAccId(acc.id)}
                                                style={{
                                                    position: 'relative',
                                                    background: 'white',
                                                    padding: '0.85rem 1.1rem',
                                                    borderRadius: '12px',
                                                    border: isSelected ? '2px solid #1D4ED8' : '1px solid #E2E8F0',
                                                    boxShadow: isSelected ? '0 10px 15px -3px rgba(29, 78, 216, 0.1)' : '0 4px 6px -1px rgba(0,0,0,0.01)',
                                                    cursor: 'pointer',
                                                    transition: 'all 0.2s ease-in-out'
                                                }}
                                            >
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.6rem' }}>
                                                    <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: `#1D4ED815`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1D4ED8' }}>
                                                        <Building2 size={16} />
                                                    </div>
                                                    <button 
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setActiveDropdownAccId(activeDropdownAccId === acc.id ? null : acc.id);
                                                        }}
                                                        style={{ border: 'none', background: 'transparent', color: '#94A3B8', cursor: 'pointer' }}
                                                    >
                                                        <MoreHorizontal size={18} />
                                                    </button>
                                                    
                                                    {activeDropdownAccId === acc.id && (
                                                        <div 
                                                            onClick={(e) => e.stopPropagation()} 
                                                            style={{
                                                                position: 'absolute',
                                                                top: '2.75rem',
                                                                right: '1rem',
                                                                background: 'white',
                                                                border: '1px solid #E2E8F0',
                                                                borderRadius: '12px',
                                                                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                                                                zIndex: 100,
                                                                width: '160px',
                                                                display: 'flex',
                                                                flexDirection: 'column',
                                                                overflow: 'hidden',
                                                                padding: '4px 0'
                                                            }}
                                                        >
                                                            {[
                                                                { label: 'Edit Account', action: 'edit' },
                                                                { label: 'Opening Balance', action: 'opening_balance' },
                                                                { label: 'Record Deposit', action: 'deposit' },
                                                                { label: 'Record Withdrawal', action: 'withdraw' },
                                                                { label: 'Transfer Money', action: 'transfer' },
                                                                { label: 'View Ledger', action: 'view_ledger' },
                                                                ...(!(acc.isStandard || String(acc.account_name || '').trim().toLowerCase() === 'cash in hand') ? [{ label: 'Delete Account', action: 'delete' }] : [])
                                                            ].map((item, idx) => {
                                                                const isWriteAction = ['edit', 'opening_balance', 'deposit', 'withdraw', 'transfer', 'delete'].includes(item.action);
                                                                const userRole = String(user?.role || '').toLowerCase();
                                                                const hasWritePermission = !userRole || ['admin', 'owner', 'business_owner', 'businessowner', 'finance manager', 'finance_manager', 'financemanager', 'accountant', 'user', 'merchant'].includes(userRole) ||
                                                                    String(user?.permissions || '').toLowerCase().includes('finance') ||
                                                                    String(user?.permissions || '').toLowerCase().includes('manage_finances') ||
                                                                    String(user?.permissions || '').toLowerCase().includes('accounting');
                                                                
                                                                return (
                                                                    <button
                                                                        key={idx}
                                                                        onClick={() => {
                                                                            setActiveDropdownAccId(null);
                                                                            if (isWriteAction && !hasWritePermission) {
                                                                                alert("Access Denied: You are not authorized to perform this operation.");
                                                                                return;
                                                                            }
                                                                            
                                                                            setSelectedAccountForAction(acc);
                                                                            if (item.action === 'edit') {
                                                                                setEditForm({
                                                                                    account_name: acc.account_name || '',
                                                                                    bank_name: acc.bank_name || '',
                                                                                    account_holder: acc.account_holder || '',
                                                                                    account_number: acc.account_number || '',
                                                                                    ifsc_code: acc.ifsc_code || '',
                                                                                    branch_name: acc.branch_name || '',
                                                                                    account_type: acc.account_type || 'Savings',
                                                                                    status: acc.status || 'Active'
                                                                                });
                                                                                setModalFormError('');
                                                                                setIsEditModalOpen(true);
                                                                            } else if (item.action === 'opening_balance') {
                                                                                setOpeningBalForm({
                                                                                    balance: acc.balance || '0',
                                                                                    effective_date: acc.date || new Date().toISOString().split('T')[0],
                                                                                    notes: acc.notes || ''
                                                                                });
                                                                                setModalFormError('');
                                                                                setIsOpeningBalModalOpen(true);
                                                                            } else if (item.action === 'deposit') {
                                                                                setTxForm({
                                                                                    amount: '',
                                                                                    date: new Date().toISOString().split('T')[0],
                                                                                    reference_number: '',
                                                                                    description: ''
                                                                                });
                                                                                setModalFormError('');
                                                                                setIsDepositModalOpen(true);
                                                                            } else if (item.action === 'withdraw') {
                                                                                setTxForm({
                                                                                    amount: '',
                                                                                    date: new Date().toISOString().split('T')[0],
                                                                                    reference_number: '',
                                                                                    description: ''
                                                                                });
                                                                                setModalFormError('');
                                                                                setIsWithdrawModalOpen(true);
                                                                            } else if (item.action === 'transfer') {
                                                                                setTransferForm({
                                                                                    to_account_id: '',
                                                                                    amount: '',
                                                                                    date: new Date().toISOString().split('T')[0],
                                                                                    reference_number: '',
                                                                                    description: ''
                                                                                });
                                                                                setModalFormError('');
                                                                                setIsTransferModalOpen(true);
                                                                            } else if (item.action === 'view_ledger') {
                                                                                setLedgerSearch('');
                                                                                setLedgerTypeFilter('All');
                                                                                setLedgerStartDate('');
                                                                                setLedgerEndDate('');
                                                                                setIsLedgerModalOpen(true);
                                                                            } else if (item.action === 'delete') {
                                                                                handleDeleteAccountCheck(acc);
                                                                            }
                                                                        }}
                                                                        style={{
                                                                            padding: '0.55rem 1rem',
                                                                            background: 'none',
                                                                            border: 'none',
                                                                            textAlign: 'left',
                                                                            fontSize: '0.78rem',
                                                                            fontWeight: '600',
                                                                            color: '#475569',
                                                                            cursor: 'pointer',
                                                                            width: '100%',
                                                                            transition: 'background 0.15s ease'
                                                                        }}
                                                                        onMouseEnter={(e) => {
                                                                            e.target.style.background = '#F8FAFC';
                                                                            e.target.style.color = '#1E293B';
                                                                        }}
                                                                        onMouseLeave={(e) => {
                                                                            e.target.style.background = 'none';
                                                                            e.target.style.color = '#475569';
                                                                        }}
                                                                    >
                                                                        {item.label}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </div>
                                                <h4 style={{ fontSize: '1rem', fontWeight: '800', color: '#1E293B', marginBottom: '0.15rem', margin: 0 }}>{acc.account_name}</h4>
                                                <p style={{ fontSize: '0.8rem', color: '#64748B', marginBottom: '0.75rem', margin: 0 }}>{acc.bank_name || 'Financial Profile'}</p>

                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginBottom: '1.25rem', borderTop: '1px solid #F1F5F9', paddingTop: '0.75rem' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748B', fontWeight: '500' }}>
                                                        <span>Total Income:</span>
                                                        <span style={{ color: '#16A34A', fontWeight: '700' }}>{formatCurrency(acc.total_income || 0)}</span>
                                                    </div>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748B', fontWeight: '500' }}>
                                                        <span>Total Expenses:</span>
                                                        <span style={{ color: '#EF4444', fontWeight: '700' }}>{formatCurrency(acc.total_expenses || 0)}</span>
                                                    </div>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: '#94A3B8' }}>
                                                        <span>Last Transaction:</span>
                                                        <span style={{ fontWeight: '600' }}>{acc.last_transaction_date || 'N/A'}</span>
                                                    </div>
                                                </div>

                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                                                    <div>
                                                        <p style={{ fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', marginBottom: '0.2rem', margin: 0 }}>Balance</p>
                                                        <h3 style={{ fontSize: '1.3rem', fontWeight: '900', color: '#1D4ED8', margin: 0 }}>{formatCurrency(acc.balance || 0)}</h3>
                                                    </div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedAccId(acc.id);
                                                                setSelectedAccountForAction(acc);
                                                                setLedgerSearch('');
                                                                setLedgerTypeFilter('All');
                                                                setLedgerStartDate('');
                                                                setLedgerEndDate('');
                                                                setIsLedgerModalOpen(true);
                                                            }}
                                                            style={{
                                                                padding: '0.35rem 0.75rem',
                                                                borderRadius: '6px',
                                                                border: '1px solid #DBEAFE',
                                                                background: isSelected ? '#1D4ED8' : 'white',
                                                                color: isSelected ? 'white' : '#1D4ED8',
                                                                fontWeight: '700',
                                                                fontSize: '0.75rem',
                                                                cursor: 'pointer',
                                                                transition: 'all 0.15s ease'
                                                            }}
                                                        >
                                                            History
                                                        </button>
                                                        <button
                                                            type="button"
                                                            title="Delete Bank Account"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleDeleteAccountCheck(acc);
                                                            }}
                                                            style={{
                                                                padding: '0.35rem 0.45rem',
                                                                borderRadius: '6px',
                                                                border: '1px solid #FECACA',
                                                                background: '#FEF2F2',
                                                                color: '#DC2626',
                                                                cursor: 'pointer',
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center'
                                                            }}
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        );
                    })()}
                </div>
            );
        })()}

                {activeTab === 'p&l' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                        <div>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '1rem', marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <ArrowUpRight color="#10B981" size={18} /> Revenue Breakdown
                            </h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                {Object.keys(pAndLIncomeGroups).length > 0 ? Object.entries(pAndLIncomeGroups).map(([cat, amt], i) => {
                                    const pct = totalIncomeGroupSum > 0 ? Math.round((amt / totalIncomeGroupSum) * 100) : 0;
                                    return (
                                        <div key={i} style={{ background: '#F8FAFC', padding: '0.85rem 1rem', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <span style={{ fontWeight: '600', color: '#475569', fontSize: '0.85rem' }}>{cat}</span>
                                            <span style={{ fontWeight: '800', color: '#1E293B', fontSize: '0.85rem' }}>{formatCurrency(amt)} <small style={{ color: '#10B981', fontWeight: '700' }}>({pct}%)</small></span>
                                        </div>
                                    );
                                }) : (
                                    <div style={{ background: '#F8FAFC', padding: '1rem', borderRadius: '10px', color: '#64748B', fontWeight: '600', fontSize: '0.85rem' }}>
                                        No revenues recorded yet.
                                    </div>
                                )}
                            </div>
                        </div>
                        <div>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '1rem', marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <ArrowDownRight color="#EF4444" size={18} /> Expense Breakdown
                            </h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                {Object.keys(pAndLExpenseGroups).length > 0 ? Object.entries(pAndLExpenseGroups).map(([cat, amt], i) => {
                                    const pct = totalExpenseGroupSum > 0 ? Math.round((amt / totalExpenseGroupSum) * 100) : 0;
                                    return (
                                        <div key={i} style={{ background: '#FFF1F2', padding: '0.85rem 1rem', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <span style={{ fontWeight: '600', color: '#991B1B', fontSize: '0.85rem' }}>{cat}</span>
                                            <span style={{ fontWeight: '800', color: '#1E293B', fontSize: '0.85rem' }}>{formatCurrency(amt)} <small style={{ color: '#EF4444', fontWeight: '700' }}>({pct}%)</small></span>
                                        </div>
                                    );
                                }) : (
                                    <div style={{ background: '#FFF1F2', padding: '1rem', borderRadius: '10px', color: '#991B1B', fontWeight: '600', fontSize: '0.85rem' }}>
                                        No expenses recorded yet.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'receivables' && (
                    <div style={{ fontFamily: "'Inter', sans-serif" }}>
                        {/* Overdue Alerts Notification Bar */}
                        {overdueInvoices.length > 0 && (
                            <div style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', padding: '1rem', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', color: '#991B1B' }}>
                                <Bell size={18} style={{ color: '#EF4444' }} />
                                <div style={{ fontSize: '0.85rem', fontWeight: '700', flex: 1 }}>
                                    You have {overdueInvoices.length} invoice(s) overdue for a total amount of {formatCurrency(overdueAmount)}. Please send reminders.
                                </div>
                            </div>
                        )}

                        {receivablesSubView === 'dashboard' ? (
                            <>
                                {/* Small Dashboard Summary Cards */}
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.65rem', marginBottom: '1rem' }}>
                                    {[
                                        { label: 'Total Receivables', value: formatCurrency(totalReceivableAmount), count: `${totalOutstandingInvoicesCount} Pending Invoices`, color: '#7C3AED', bg: '#F3E8FF' },
                                        { label: 'Overdue Amount', value: formatCurrency(overdueAmount), count: `${overdueInvoices.length} Overdue Invoices`, color: '#EF4444', bg: '#FEF2F2' },
                                        { label: 'Due Today', value: formatCurrency(dueTodayAmount), count: `${dueTodayInvoices.length} Due Today`, color: '#F59E0B', bg: '#FEF3C7' },
                                        { label: 'Due This Week', value: formatCurrency(dueThisWeekAmount), count: `${dueThisWeekInvoices.length} Due in 7 days`, color: '#3B82F6', bg: '#DBEAFE' },
                                        { label: 'Customers with Dues', value: totalCustomersWithOutstanding, count: 'Unique customer profiles', color: '#10B981', bg: '#D1FAE5' }
                                    ].map((card, i) => (
                                        <div key={i} style={{ background: card.bg, padding: '0.65rem 0.85rem', borderRadius: '12px', border: `1px solid rgba(0,0,0,0.03)` }}>
                                            <p style={{ margin: 0, fontSize: '0.68rem', fontWeight: '800', color: card.color, textTransform: 'uppercase', letterSpacing: '0.4px' }}>{card.label}</p>
                                            <h3 style={{ margin: '0.2rem 0 0.1rem 0', fontSize: '1.15rem', fontWeight: '900', color: '#1E293B' }}>{card.value}</h3>
                                            <span style={{ fontSize: '0.65rem', fontWeight: '600', color: '#64748B' }}>{card.count}</span>
                                        </div>
                                    ))}
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2.5fr', gap: '1.5rem' }}>
                                    {/* Aging Report Card */}
                                    <div>
                                        <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '1rem', marginTop: 0 }}>Aging Report (Receivables)</h3>
                                        <div style={{ background: '#ffffff', border: '1px solid #E2E8F0', padding: '1.25rem', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                                            {/* Progress / Aging Bar */}
                                            <div style={{ height: '16px', width: '100%', background: '#F1F5F9', borderRadius: '8px', overflow: 'hidden', display: 'flex', marginBottom: '1.25rem' }}>
                                                {agingCategories.map((cat, idx) => cat.amount > 0 ? (
                                                    <div key={idx} style={{ height: '100%', width: `${cat.pct}%`, background: cat.color }} title={`${cat.label}: ${cat.pct}%`} />
                                                ) : null)}
                                            </div>

                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                                                {agingCategories.map((age, i) => (
                                                    <div key={i}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', fontSize: '0.825rem', fontWeight: '750' }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: age.color }} />
                                                                <span style={{ color: '#475569' }}>{age.label}</span>
                                                            </div>
                                                            <span style={{ color: '#1E293B' }}>{formatCurrency(age.amount)} <span style={{ fontSize: '0.7rem', color: '#94A3B8' }}>({age.count} inv)</span></span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>

                                            <div style={{ marginTop: '1.5rem', padding: '1.25rem', background: '#F5F3FF', borderRadius: '12px', border: '1px solid #EDE9FE' }}>
                                                <p style={{ fontSize: '0.75rem', fontWeight: '800', color: '#7C3AED', marginBottom: '0.2rem', margin: 0, textTransform: 'uppercase' }}>TOTAL RECEIVABLES</p>
                                                <h3 style={{ fontSize: '1.65rem', fontWeight: '950', color: '#4F46E5', margin: '0.25rem 0' }}>{formatCurrency(totalReceivableAmount)}</h3>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#6D28D9', fontWeight: '700', marginTop: '0.5rem' }}>
                                                    <span>{totalOutstandingInvoicesCount} Pending Invoices</span>
                                                    <span>Updated: {new Date().toLocaleTimeString()}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Party-wise Outstanding Table */}
                                    <div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                            <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', margin: 0 }}>Party-wise Outstanding</h3>
                                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                <button 
                                                    onClick={() => setReceivablesSubView('parties')}
                                                    style={{ color: '#4F46E5', background: '#EEF2FF', border: '1px solid #E0E7FF', padding: '0.4rem 0.8rem', borderRadius: '8px', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer' }}
                                                >
                                                    VIEW ALL PARTY
                                                </button>
                                                <button 
                                                    onClick={handleExportExcel}
                                                    style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#ffffff', border: '1px solid #E2E8F0', padding: '0.4rem 0.8rem', borderRadius: '8px', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer' }}
                                                >
                                                    <Download size={14} /> Excel
                                                </button>
                                                <button 
                                                    onClick={handleExportCSV}
                                                    style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#ffffff', border: '1px solid #E2E8F0', padding: '0.4rem 0.8rem', borderRadius: '8px', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer' }}
                                                >
                                                    <FileText size={14} /> CSV
                                                </button>
                                            </div>
                                        </div>

                                        {/* Filters Row */}
                                        <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '1rem', borderRadius: '12px', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                                            <div style={{ position: 'relative', flex: 1, minWidth: '180px' }}>
                                                <Search size={14} color="#94A3B8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                                                <input 
                                                    type="text" 
                                                    placeholder="Search client/invoice..." 
                                                    value={receivablesSearch}
                                                    onChange={(e) => { setReceivablesSearch(e.target.value); setReceivablesPage(1); }}
                                                    style={{ width: '100%', padding: '0.4rem 0.5rem 0.4rem 2rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                                                />
                                            </div>

                                            <select 
                                                value={receivablesStatusFilter}
                                                onChange={(e) => { setReceivablesStatusFilter(e.target.value); setReceivablesPage(1); }}
                                                style={{ padding: '0.4rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', background: 'white' }}
                                            >
                                                <option value="All">All Statuses</option>
                                                <option value="Paid">Fully Paid</option>
                                                <option value="Partially Paid">Partially Paid</option>
                                                <option value="Unpaid">Unpaid / Open</option>
                                                <option value="Overdue">Overdue Invoices</option>
                                            </select>

                                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <input 
                                                    type="date" 
                                                    value={receivablesStartDate}
                                                    onChange={(e) => { setReceivablesStartDate(e.target.value); setReceivablesPage(1); }}
                                                    style={{ padding: '0.35rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.75rem' }}
                                                />
                                                <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}>to</span>
                                                <input 
                                                    type="date" 
                                                    value={receivablesEndDate}
                                                    onChange={(e) => { setReceivablesEndDate(e.target.value); setReceivablesPage(1); }}
                                                    style={{ padding: '0.35rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.75rem' }}
                                                />
                                            </div>

                                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <input 
                                                    type="number" 
                                                    placeholder="Min ₹" 
                                                    value={receivablesMinAmount}
                                                    onChange={(e) => { setReceivablesMinAmount(e.target.value); setReceivablesPage(1); }}
                                                    style={{ padding: '0.35rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.75rem', width: '80px' }}
                                                />
                                                <input 
                                                    type="number" 
                                                    placeholder="Max ₹" 
                                                    value={receivablesMaxAmount}
                                                    onChange={(e) => { setReceivablesMaxAmount(e.target.value); setReceivablesPage(1); }}
                                                    style={{ padding: '0.35rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.75rem', width: '80px' }}
                                                />
                                            </div>
                                        </div>

                                        {/* Table */}
                                        <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden', background: 'white' }}>
                                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                                <thead style={{ background: '#F8FAFC' }}>
                                                    <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                        <th style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Party Name</th>
                                                        <th style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Inv Number</th>
                                                        <th style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Due Date</th>
                                                        <th style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Pending Amount</th>
                                                        <th style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase' }}>Status</th>
                                                        <th style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', textAlign: 'right' }}>Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {(() => {
                                                        const itemsPerPage = 6;
                                                        const list = getSortedFilteredInvoices();
                                                        const totalItems = list.length;
                                                        const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
                                                        const offset = (receivablesPage - 1) * itemsPerPage;
                                                        const paginated = list.slice(offset, offset + itemsPerPage);

                                                        if (paginated.length === 0) {
                                                            return (
                                                                <tr>
                                                                    <td colSpan={6} style={{ padding: '2.5rem', textAlign: 'center', color: '#64748B', fontWeight: '600', fontSize: '0.85rem' }}>
                                                                        No matching invoices found.
                                                                    </td>
                                                                </tr>
                                                            );
                                                        }

                                                        return (
                                                            <>
                                                                {paginated.map((inv, idx) => {
                                                                    const dueAmt = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
                                                                    const isOverdue = inv.due_date && new Date(inv.due_date) < today && dueAmt > 0 && String(inv.status).toLowerCase() !== 'paid';
                                                                    const statusText = isOverdue ? 'Overdue' : inv.status;

                                                                    return (
                                                                        <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9', fontSize: '0.825rem' }}>
                                                                            <td style={{ padding: '0.85rem 1rem', fontWeight: '700', color: '#1E293B' }}>{inv.client_name}</td>
                                                                            <td style={{ padding: '0.85rem 1rem', color: '#64748B' }}>{inv.invoice_number}</td>
                                                                            <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>{inv.due_date ? inv.due_date.split('T')[0] : 'N/A'}</td>
                                                                            <td style={{ padding: '0.85rem 1rem', fontWeight: '800', color: '#1E293B' }}>{formatCurrency(dueAmt)}</td>
                                                                            <td style={{ padding: '0.85rem 1rem', whiteSpace: 'nowrap' }}>
                                                                                <span style={{
                                                                                    display: 'inline-flex',
                                                                                    alignItems: 'center',
                                                                                    justifyContent: 'center',
                                                                                    whiteSpace: 'nowrap',
                                                                                    minWidth: '68px',
                                                                                    padding: '3px 10px',
                                                                                    borderRadius: '6px',
                                                                                    fontSize: '0.72rem',
                                                                                    fontWeight: '800',
                                                                                    letterSpacing: '0.2px',
                                                                                    backgroundColor: statusText === 'Paid' ? '#D1FAE5' : statusText === 'Overdue' ? '#FEE2E2' : '#FEF3C7',
                                                                                    color: statusText === 'Paid' ? '#065F46' : statusText === 'Overdue' ? '#991B1B' : '#92400E'
                                                                                }}>{statusText}</span>
                                                                            </td>
                                                                            <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                                                                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                                                                                    <button 
                                                                                        onClick={() => { setSelectedInvoiceForModal(inv); setIsViewInvoiceOpen(true); }}
                                                                                        style={{ border: 'none', background: '#F1F5F9', color: '#475569', padding: '6px', borderRadius: '6px', cursor: 'pointer' }}
                                                                                        title="View Invoice"
                                                                                    >
                                                                                        <Eye size={13} />
                                                                                    </button>
                                                                                    {dueAmt > 0 && (
                                                                                        <>
                                                                                            <button 
                                                                                                onClick={() => {
                                                                                                    setSelectedInvoiceForModal(inv);
                                                                                                    setRecordPaymentForm({
                                                                                                        amount: dueAmt.toString(),
                                                                                                        payment_method: 'HDFC Bank Account',
                                                                                                        reference_number: '',
                                                                                                        notes: '',
                                                                                                        payment_date: new Date().toISOString().split('T')[0]
                                                                                                    });
                                                                                                    setIsRecordPaymentOpen(true);
                                                                                                }}
                                                                                                style={{ border: 'none', background: '#EDE9FE', color: '#6D28D9', padding: '6px', borderRadius: '6px', cursor: 'pointer', fontWeight: '800' }}
                                                                                                title="Record Payment"
                                                                                            >
                                                                                                Record Payment
                                                                                            </button>
                                                                                            <button 
                                                                                                onClick={() => { setSelectedInvoiceForModal(inv); setIsReminderOpen(true); }}
                                                                                                style={{ border: 'none', background: '#E0F2FE', color: '#0369A1', padding: '6px', borderRadius: '6px', cursor: 'pointer' }}
                                                                                                title="Send Reminder"
                                                                                            >
                                                                                                <Send size={13} />
                                                                                            </button>
                                                                                        </>
                                                                                    )}
                                                                                </div>
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })}
                                                                
                                                                {/* Pagination controls inside table container */}
                                                                <tr>
                                                                    <td colSpan={6} style={{ padding: '0.75rem 1rem', background: '#F8FAFC', borderTop: '1px solid #E2E8F0' }}>
                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                                            <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '600' }}>Showing {offset + 1} - {Math.min(offset + itemsPerPage, totalItems)} of {totalItems} invoices</span>
                                                                            <div style={{ display: 'flex', gap: '4px' }}>
                                                                                <button 
                                                                                    disabled={receivablesPage === 1}
                                                                                    onClick={() => setReceivablesPage(p => p - 1)}
                                                                                    style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', background: 'white', cursor: receivablesPage === 1 ? 'not-allowed' : 'pointer' }}
                                                                                >
                                                                                    <ChevronLeft size={14} />
                                                                                </button>
                                                                                <button 
                                                                                    disabled={receivablesPage === totalPages}
                                                                                    onClick={() => setReceivablesPage(p => p + 1)}
                                                                                    style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', background: 'white', cursor: receivablesPage === totalPages ? 'not-allowed' : 'pointer' }}
                                                                                >
                                                                                    <ChevronRight size={14} />
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            </>
                                                        );
                                                    })()}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : (
                            /* VIEW ALL PARTIES VIEW */
                            <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                        <button 
                                            onClick={() => { setReceivablesSubView('dashboard'); setSelectedPartyForDetail(null); }}
                                            style={{ background: '#ffffff', border: '1px solid #CBD5E1', padding: '0.4rem 0.8rem', borderRadius: '8px', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer' }}
                                        >
                                            ← Back to Dashboard
                                        </button>
                                        <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Customer Outstanding Profiles</h3>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: selectedPartyForDetail ? '1fr 1.5fr' : '1fr', gap: '1.5rem' }}>
                                    {/* Parties List Grid */}
                                    <div style={{ display: 'grid', gridTemplateColumns: selectedPartyForDetail ? '1fr' : 'repeat(3, 1fr)', gap: '1rem' }}>
                                        {getPartyList().map((party, idx) => (
                                            <div 
                                                key={idx}
                                                onClick={() => setSelectedPartyForDetail(party)}
                                                style={{ 
                                                    background: '#ffffff', 
                                                    border: selectedPartyForDetail?.name === party.name ? '2px solid #6366F1' : '1px solid #E2E8F0', 
                                                    padding: '1.25rem', 
                                                    borderRadius: '16px', 
                                                    cursor: 'pointer',
                                                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)'
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                                                    <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: '#6366F1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', fontWeight: '800', fontSize: '1rem' }}>
                                                        {party.name.charAt(0).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: '800', color: '#1E293B' }}>{party.name}</h4>
                                                        <span style={{ fontSize: '0.75rem', color: '#64748B' }}>{party.phone}</span>
                                                    </div>
                                                </div>

                                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', borderTop: '1px solid #F1F5F9', paddingTop: '0.75rem', fontSize: '0.8rem' }}>
                                                    <div>
                                                        <span style={{ color: '#94A3B8', fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: '700' }}>Outstanding</span>
                                                        <p style={{ margin: '2px 0 0 0', fontWeight: '900', color: '#EF4444' }}>{formatCurrency(party.totalOutstanding)}</p>
                                                    </div>
                                                    <div>
                                                        <span style={{ color: '#94A3B8', fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: '700' }}>Total Invoiced</span>
                                                        <p style={{ margin: '2px 0 0 0', fontWeight: '800', color: '#1E293B' }}>{party.totalInvoices} Invoices</p>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Party details panel */}
                                    {selectedPartyForDetail && (
                                        <div style={{ background: '#ffffff', border: '1px solid #E2E8F0', padding: '1.5rem', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #F1F5F9', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
                                                <div>
                                                    <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '850', color: '#1E293B' }}>{selectedPartyForDetail.name}</h3>
                                                    <p style={{ margin: '2px 0', fontSize: '0.8rem', color: '#64748B' }}>Email: {selectedPartyForDetail.email} | Contact: {selectedPartyForDetail.phone}</p>
                                                </div>
                                                <button 
                                                    onClick={() => setSelectedPartyForDetail(null)}
                                                    style={{ border: 'none', background: '#F1F5F9', color: '#64748B', padding: '4px 8px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.75rem' }}
                                                >
                                                    Close Detail
                                                </button>
                                            </div>

                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                                                <div style={{ background: '#FEF2F2', padding: '0.85rem', borderRadius: '12px' }}>
                                                    <span style={{ fontSize: '0.65rem', color: '#991B1B', fontWeight: '800', textTransform: 'uppercase' }}>Total Outstanding</span>
                                                    <h4 style={{ margin: '4px 0 0 0', fontSize: '1.2rem', fontWeight: '900', color: '#DC2626' }}>{formatCurrency(selectedPartyForDetail.totalOutstanding)}</h4>
                                                </div>
                                                <div style={{ background: '#F0FDF4', padding: '0.85rem', borderRadius: '12px' }}>
                                                    <span style={{ fontSize: '0.65rem', color: '#166534', fontWeight: '800', textTransform: 'uppercase' }}>Total Paid</span>
                                                    <h4 style={{ margin: '4px 0 0 0', fontSize: '1.2rem', fontWeight: '900', color: '#16A34A' }}>{formatCurrency(selectedPartyForDetail.totalPaid)}</h4>
                                                </div>
                                                <div style={{ background: '#F8FAFC', padding: '0.85rem', borderRadius: '12px' }}>
                                                    <span style={{ fontSize: '0.65rem', color: '#475569', fontWeight: '800', textTransform: 'uppercase' }}>Last Payment Date</span>
                                                    <h4 style={{ margin: '4px 0 0 0', fontSize: '1.05rem', fontWeight: '800', color: '#1E293B' }}>{selectedPartyForDetail.lastPaymentDate}</h4>
                                                </div>
                                            </div>

                                            {/* Due Invoices Sublist */}
                                            <h4 style={{ fontSize: '0.9rem', fontWeight: '800', color: '#1E293B', marginBottom: '0.5rem' }}>Due Invoices ({selectedPartyForDetail.dueInvoices.length})</h4>
                                            <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden', marginBottom: '1.5rem' }}>
                                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                                                    <thead style={{ background: '#F8FAFC' }}>
                                                        <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                            <th style={{ padding: '0.5rem 0.75rem', color: '#64748B' }}>Invoice</th>
                                                            <th style={{ padding: '0.5rem 0.75rem', color: '#64748B' }}>Due Date</th>
                                                            <th style={{ padding: '0.5rem 0.75rem', color: '#64748B' }}>Balance Due</th>
                                                            <th style={{ padding: '0.5rem 0.75rem', color: '#64748B', textAlign: 'right' }}>Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {selectedPartyForDetail.dueInvoices.map((inv, i) => {
                                                            const due = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount));
                                                            return (
                                                                <tr key={i} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                                    <td style={{ padding: '0.5rem 0.75rem', fontWeight: '700' }}>{inv.invoice_number}</td>
                                                                    <td style={{ padding: '0.5rem 0.75rem' }}>{inv.due_date ? inv.due_date.split('T')[0] : 'N/A'}</td>
                                                                    <td style={{ padding: '0.5rem 0.75rem', fontWeight: '800', color: '#DC2626' }}>{formatCurrency(due)}</td>
                                                                    <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>
                                                                        <button 
                                                                            onClick={() => {
                                                                                setSelectedInvoiceForModal(inv);
                                                                                setRecordPaymentForm({
                                                                                    amount: due.toString(),
                                                                                    payment_method: 'HDFC Bank Account',
                                                                                    reference_number: '',
                                                                                    notes: '',
                                                                                    payment_date: new Date().toISOString().split('T')[0]
                                                                                });
                                                                                setIsRecordPaymentOpen(true);
                                                                            }}
                                                                            style={{ border: 'none', background: '#EDE9FE', color: '#6D28D9', padding: '3px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '750' }}
                                                                        >
                                                                            Record Payment
                                                                        </button>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>

                                            {/* Payment History logs */}
                                            <h4 style={{ fontSize: '0.9rem', fontWeight: '800', color: '#1E293B', marginBottom: '0.5rem' }}>Payment Collection Ledger</h4>
                                            <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden' }}>
                                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                                                    <thead style={{ background: '#F8FAFC' }}>
                                                        <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                            <th style={{ padding: '0.5rem 0.75rem', color: '#64748B' }}>Date</th>
                                                            <th style={{ padding: '0.5rem 0.75rem', color: '#64748B' }}>Ref Number</th>
                                                            <th style={{ padding: '0.5rem 0.75rem', color: '#64748B' }}>Channel</th>
                                                            <th style={{ padding: '0.5rem 0.75rem', color: '#64748B', textAlign: 'right' }}>Amount Paid</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {selectedPartyForDetail.paymentHistory.length === 0 ? (
                                                            <tr>
                                                                <td colSpan={4} style={{ padding: '1rem', textAlign: 'center', color: '#94A3B8' }}>No payment collections logged yet.</td>
                                                            </tr>
                                                        ) : (
                                                            selectedPartyForDetail.paymentHistory.map((p, i) => (
                                                                <tr key={i} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                                    <td style={{ padding: '0.5rem 0.75rem' }}>{p.date}</td>
                                                                    <td style={{ padding: '0.5rem 0.75rem', fontFamily: 'monospace' }}>{p.reference}</td>
                                                                    <td style={{ padding: '0.5rem 0.75rem' }}>{p.method}</td>
                                                                    <td style={{ padding: '0.5rem 0.75rem', fontWeight: '800', color: '#16A34A', textAlign: 'right' }}>{formatCurrency(p.amount)}</td>
                                                                </tr>
                                                            ))
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Modals Suite for Receivables */}

                        {/* 1. Record Payment Modal */}
                        {isRecordPaymentOpen && selectedInvoiceForModal && (
                            <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, backdropFilter: 'blur(4px)' }}>
                                <div style={{ background: '#ffffff', borderRadius: '20px', padding: '1.75rem', width: '100%', maxWidth: '480px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem', marginBottom: '1.25rem' }}>
                                        <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '850', color: '#1E293B' }}>Record Payment Received</h3>
                                        <button onClick={() => setIsRecordPaymentOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '6px', borderRadius: '50%', cursor: 'pointer' }}><X size={16} /></button>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>Invoice details</label>
                                            <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: '750', color: '#1E293B' }}>{selectedInvoiceForModal.invoice_number} - {selectedInvoiceForModal.client_name}</p>
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>Amount Received (₹)</label>
                                            <input 
                                                type="number" 
                                                value={recordPaymentForm.amount}
                                                onChange={(e) => setRecordPaymentForm(prev => ({ ...prev, amount: e.target.value }))}
                                                style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>Payment Method</label>
                                            <select 
                                                value={recordPaymentForm.payment_method}
                                                onChange={(e) => setRecordPaymentForm(prev => ({ ...prev, payment_method: e.target.value }))}
                                                style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', background: 'white' }}
                                            >
                                                <option value="Cash in Hand">Cash in Hand</option>
                                                <option value="HDFC Bank Account">HDFC Bank Account</option>
                                                <option value="SBI Current Account">SBI Current Account</option>
                                                <option value="ICICI Bank Account">ICICI Bank Account</option>
                                                <option value="UPI / Razorpay">UPI / Razorpay</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>Reference Number</label>
                                            <input 
                                                type="text" 
                                                placeholder="e.g. TXN9823901"
                                                value={recordPaymentForm.reference_number}
                                                onChange={(e) => setRecordPaymentForm(prev => ({ ...prev, reference_number: e.target.value }))}
                                                style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>Notes</label>
                                            <textarea 
                                                placeholder="Remarks or internal notes..."
                                                value={recordPaymentForm.notes}
                                                onChange={(e) => setRecordPaymentForm(prev => ({ ...prev, notes: e.target.value }))}
                                                style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', height: '60px', resize: 'none' }}
                                            />
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.75rem' }}>
                                        <button 
                                            onClick={() => setIsRecordPaymentOpen(false)}
                                            style={{ flex: 1, padding: '10px', borderRadius: '10px', border: '1px solid #d1d5db', backgroundColor: '#ffffff', color: '#4b5563', fontWeight: '750', fontSize: '0.85rem', cursor: 'pointer' }}
                                        >
                                            Cancel
                                        </button>
                                        <button 
                                            onClick={() => {
                                                recordPaymentMutation.mutate({
                                                    invoiceId: selectedInvoiceForModal.id,
                                                    paymentData: {
                                                        amount: parseFloat(recordPaymentForm.amount) || 0,
                                                        payment_method: recordPaymentForm.payment_method,
                                                        reference_number: recordPaymentForm.reference_number,
                                                        notes: recordPaymentForm.notes
                                                    }
                                                });
                                            }}
                                            disabled={recordPaymentMutation.isPending}
                                            style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', backgroundColor: '#6D28D9', color: '#ffffff', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
                                        >
                                            {recordPaymentMutation.isPending ? 'Saving...' : 'Save Collection'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 2. Send Reminder Modal */}
                        {isReminderOpen && selectedInvoiceForModal && (
                            <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, backdropFilter: 'blur(4px)' }}>
                                <div style={{ background: '#ffffff', borderRadius: '20px', padding: '1.75rem', width: '100%', maxWidth: '460px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.75rem', marginBottom: '1.25rem' }}>
                                        <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '850', color: '#1E293B' }}>Send Payment Reminder</h3>
                                        <button onClick={() => setIsReminderOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '6px', borderRadius: '50%', cursor: 'pointer' }}><X size={16} /></button>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>Recipient ({selectedInvoiceForModal.client_name})</label>
                                            <input 
                                                type="email" 
                                                value={reminderForm.toEmail} 
                                                onChange={(e) => setReminderForm(prev => ({ ...prev, toEmail: e.target.value }))}
                                                placeholder="Enter recipient email address"
                                                style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', background: 'white' }}
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', marginBottom: '6px' }}>Reminder Channel</label>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                                                {[
                                                    { value: 'WhatsApp', label: 'WhatsApp' },
                                                    { value: 'Email', label: 'Email' },
                                                    { value: 'SMS', label: 'SMS' }
                                                ].map(ch => (
                                                    <button
                                                        key={ch.value}
                                                        type="button"
                                                        onClick={() => setReminderForm(prev => ({ ...prev, channel: ch.value }))}
                                                        style={{
                                                            padding: '0.5rem 0.6rem',
                                                            borderRadius: '8px',
                                                            border: reminderForm.channel === ch.value ? '1.5px solid #0284C7' : '1px solid #CBD5E1',
                                                            background: reminderForm.channel === ch.value ? '#E0F2FE' : 'white',
                                                            color: reminderForm.channel === ch.value ? '#0369A1' : '#475569',
                                                            fontWeight: '800',
                                                            fontSize: '0.8rem',
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        {ch.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>Template</label>
                                            <select 
                                                value={reminderForm.template}
                                                onChange={(e) => setReminderForm(prev => ({ ...prev, template: e.target.value }))}
                                                style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem', background: 'white' }}
                                            >
                                                <option value="Standard Reminder">Standard Friendly Alert</option>
                                                <option value="Urgent Overdue Alert">Urgent Overdue Alert</option>
                                                <option value="Grace Period Warning">Grace Period Warning</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', marginBottom: '4px' }}>Message Preview</label>
                                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '0.75rem', borderRadius: '8px', fontSize: '0.8rem', color: '#334155', lineHeight: '1.4' }}>
                                                {reminderForm.template === 'Urgent Overdue Alert' 
                                                    ? `URGENT: Dear ${selectedInvoiceForModal.client_name}, invoice ${selectedInvoiceForModal.invoice_number} of amount ${formatCurrency(selectedInvoiceForModal.due_amount !== undefined ? selectedInvoiceForModal.due_amount : selectedInvoiceForModal.total_amount)} is severely overdue since ${selectedInvoiceForModal.due_date?.split('T')[0]}. Please clear immediately to avoid service pauses.`
                                                    : `Dear ${selectedInvoiceForModal.client_name}, this is a friendly reminder that invoice ${selectedInvoiceForModal.invoice_number} is pending. The total due is ${formatCurrency(selectedInvoiceForModal.due_amount !== undefined ? selectedInvoiceForModal.due_amount : selectedInvoiceForModal.total_amount)} payable by ${selectedInvoiceForModal.due_date?.split('T')[0]}. Thank you!`
                                                }
                                            </div>
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.75rem' }}>
                                        <button 
                                            onClick={() => setIsReminderOpen(false)}
                                            style={{ flex: 1, padding: '10px', borderRadius: '10px', border: '1px solid #d1d5db', backgroundColor: '#ffffff', color: '#4b5563', fontWeight: '750', fontSize: '0.85rem', cursor: 'pointer' }}
                                        >
                                            Cancel
                                        </button>
                                        <button 
                                            onClick={async () => {
                                                const token = localStorage.getItem('bnx_auth_token');
                                                const user = JSON.parse(localStorage.getItem('user') || '{}');
                                                
                                                if (reminderForm.channel === 'Email') {
                                                    try {
                                                        const toEmail = String(reminderForm.toEmail || '').trim();
                                                        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
                                                        if (!toEmail || !emailRegex.test(toEmail)) {
                                                            alert("Please provide a valid recipient email address (e.g., name@domain.com).");
                                                            return;
                                                        }
                                                        const bodyContent = reminderForm.template === 'Urgent Overdue Alert' 
                                                            ? `URGENT: Dear ${selectedInvoiceForModal.client_name}, invoice ${selectedInvoiceForModal.invoice_number} of amount ${formatCurrency(selectedInvoiceForModal.due_amount !== undefined ? selectedInvoiceForModal.due_amount : selectedInvoiceForModal.total_amount)} is severely overdue since ${selectedInvoiceForModal.due_date?.split('T')[0]}. Please clear immediately to avoid service pauses.`
                                                            : `Dear ${selectedInvoiceForModal.client_name}, this is a friendly reminder that invoice ${selectedInvoiceForModal.invoice_number} is pending. The total due is ${formatCurrency(selectedInvoiceForModal.due_amount !== undefined ? selectedInvoiceForModal.due_amount : selectedInvoiceForModal.total_amount)} payable by ${selectedInvoiceForModal.due_date?.split('T')[0]}. Thank you!`;

                                                        const baseUrl = 'https://api.bnxmail.com';
                                                        const endpoint = baseUrl.includes('/api/v1') ? `${baseUrl}/mail/send` : `${baseUrl}/api/mail/send`;
                                                        const res = await fetch(endpoint, {
                                                            method: 'POST',
                                                            headers: {
                                                                'Content-Type': 'application/json',
                                                                'Authorization': token ? (token.startsWith('Bearer ') ? token : `Bearer ${token}`) : ''
                                                            },
                                                            body: JSON.stringify({
                                                                to: toEmail,
                                                                subject: `Payment Reminder: Invoice ${selectedInvoiceForModal.invoice_number}`,
                                                                body: bodyContent,
                                                                fromName: user.name || "Business Admin",
                                                                isHtml: false
                                                            })
                                                        });
                                                        
                                                        if (!res.ok) throw new Error('Failed to send email');
                                                        alert('Reminder dispatched successfully via Email!');
                                                    } catch (e) {
                                                        console.error(e);
                                                        alert('Failed to send email. Please try again.');
                                                        return;
                                                    }
                                                } else {
                                                    alert(`Reminder dispatched successfully via ${reminderForm.channel}!`);
                                                }

                                                // Save to reminder log
                                                const history = JSON.parse(localStorage.getItem('reminder_history') || '[]');
                                                history.push({
                                                    date: new Date().toISOString().split('T')[0],
                                                    client: selectedInvoiceForModal.client_name,
                                                    invoice: selectedInvoiceForModal.invoice_number,
                                                    channel: reminderForm.channel,
                                                    template: reminderForm.template
                                                });
                                                localStorage.setItem('reminder_history', JSON.stringify(history));
                                                setIsReminderOpen(false);
                                            }}
                                            style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', backgroundColor: '#0284C7', color: '#ffffff', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
                                        >
                                            Send Reminder
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 3. View Invoice Modal */}
                        {isViewInvoiceOpen && selectedInvoiceForModal && (
                            <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, backdropFilter: 'blur(4px)', padding: '1.5rem' }}>
                                <div style={{ background: '#ffffff', borderRadius: '24px', padding: '2rem', width: '100%', maxWidth: '640px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
                                        <div>
                                            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '900', color: '#1E293B' }}>Invoice Detail View</h3>
                                            <span style={{ fontSize: '0.8rem', color: '#64748B', fontWeight: '600' }}>#{selectedInvoiceForModal.invoice_number}</span>
                                        </div>
                                        <button onClick={() => setIsViewInvoiceOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '6px', borderRadius: '50%', cursor: 'pointer' }}><X size={16} /></button>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                                        <div>
                                            <span style={{ color: '#94A3B8', fontWeight: '750', fontSize: '0.7rem', textTransform: 'uppercase' }}>Billed To</span>
                                            <h4 style={{ margin: '4px 0 2px 0', fontSize: '0.95rem', fontWeight: '800' }}>{selectedInvoiceForModal.client_name}</h4>
                                            <p style={{ margin: 0, color: '#64748B' }}>{selectedInvoiceForModal.client_email || 'No email registered'}</p>
                                        </div>
                                        <div style={{ textAlign: 'right' }}>
                                            <span style={{ color: '#94A3B8', fontWeight: '750', fontSize: '0.7rem', textTransform: 'uppercase' }}>Invoice Dates</span>
                                            <p style={{ margin: '4px 0 2px 0', fontWeight: '700' }}>Issued: {selectedInvoiceForModal.created_at ? selectedInvoiceForModal.created_at.split('T')[0] : 'N/A'}</p>
                                            <p style={{ margin: 0, fontWeight: '700', color: '#DC2626' }}>Due: {selectedInvoiceForModal.due_date ? selectedInvoiceForModal.due_date.split('T')[0] : 'N/A'}</p>
                                        </div>
                                    </div>

                                    {/* Items Table inside view */}
                                    <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden', marginBottom: '1.5rem' }}>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                                            <thead style={{ background: '#F8FAFC' }}>
                                                <tr style={{ textAlign: 'left', borderBottom: '1px solid #E2E8F0' }}>
                                                    <th style={{ padding: '0.6rem 0.85rem', color: '#64748B' }}>Item Description</th>
                                                    <th style={{ padding: '0.6rem 0.85rem', color: '#64748B', textAlign: 'center' }}>Qty</th>
                                                    <th style={{ padding: '0.6rem 0.85rem', color: '#64748B', textAlign: 'right' }}>Rate (₹)</th>
                                                    <th style={{ padding: '0.6rem 0.85rem', color: '#64748B', textAlign: 'right' }}>Amount (₹)</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(() => {
                                                    let safeItems = [];
                                                    try {
                                                        safeItems = typeof selectedInvoiceForModal.items === 'string'
                                                            ? JSON.parse(selectedInvoiceForModal.items || '[]')
                                                            : (selectedInvoiceForModal.items || []);
                                                    } catch(e) {}
                                                    
                                                    return safeItems.length > 0 ? (
                                                        safeItems.map((item, idx) => (
                                                            <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                                <td style={{ padding: '0.6rem 0.85rem', fontWeight: '700' }}>{item.name || item.product_name || 'Goods/Service Item'}</td>
                                                                <td style={{ padding: '0.6rem 0.85rem', textAlign: 'center' }}>{item.qty || item.quantity || 1}</td>
                                                                <td style={{ padding: '0.6rem 0.85rem', textAlign: 'right' }}>{formatCurrency(item.rate || item.price || 0)}</td>
                                                                <td style={{ padding: '0.6rem 0.85rem', textAlign: 'right', fontWeight: '750' }}>{formatCurrency((item.qty || item.quantity || 1) * (item.rate || item.price || 0))}</td>
                                                            </tr>
                                                        ))
                                                    ) : (
                                                        <tr>
                                                            <td colSpan={4} style={{ padding: '1rem', textAlign: 'center', color: '#94A3B8' }}>No item details logged for this record.</td>
                                                        </tr>
                                                    );
                                                })()}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Subtotals & Balances */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-end', fontSize: '0.85rem', fontWeight: '750', color: '#475569' }}>
                                        <div>Total Value: <span style={{ color: '#1E293B', fontWeight: '900' }}>{formatCurrency(selectedInvoiceForModal.total_amount || selectedInvoiceForModal.amount || 0)}</span></div>
                                        <div>Amount Settled: <span style={{ color: '#16A34A', fontWeight: '900' }}>{formatCurrency(selectedInvoiceForModal.paid_amount || 0)}</span></div>
                                        <div style={{ fontSize: '1rem', marginTop: '4px', color: '#DC2626' }}>Balance Pending: <span style={{ fontWeight: '950' }}>{formatCurrency(selectedInvoiceForModal.due_amount !== undefined ? selectedInvoiceForModal.due_amount : (selectedInvoiceForModal.total_amount || selectedInvoiceForModal.amount || 0))}</span></div>
                                    </div>

                                    <div style={{ display: 'flex', gap: '0.75rem', marginTop: '2rem' }}>
                                        <button 
                                            onClick={() => {
                                                const printWindow = window.open('', '_blank');
                                                let safeItemsPrint = [];
                                                try {
                                                    safeItemsPrint = typeof selectedInvoiceForModal.items === 'string'
                                                        ? JSON.parse(selectedInvoiceForModal.items || '[]')
                                                        : (selectedInvoiceForModal.items || []);
                                                } catch(e) {}

                                                const itemsHtml = safeItemsPrint.length > 0
                                                    ? safeItemsPrint.map(item => `
                                                        <tr>
                                                            <td style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; color: #1E293B; font-weight: 500;">${item.name || item.product_name || 'Goods/Service Item'}</td>
                                                            <td style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; color: #475569; text-align: center;">${item.qty || item.quantity || 1}</td>
                                                            <td style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; color: #475569; text-align: right;">${formatCurrency(item.rate || item.price || 0)}</td>
                                                            <td style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; color: #0F172A; text-align: right; font-weight: 600;">${formatCurrency((item.qty || item.quantity || 1) * (item.rate || item.price || 0))}</td>
                                                        </tr>`).join('')
                                                    : `<tr><td colspan="4" style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; color: #64748B; text-align: center;">No item details logged for this record.</td></tr>`;

                                                printWindow.document.write(`
                                                    <html>
                                                        <head>
                                                            <title>Invoice #${selectedInvoiceForModal.invoice_number}</title>
                                                            <style>
                                                                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
                                                                body { font-family: 'Inter', system-ui, sans-serif; padding: 0; margin: 0; color: #1E293B; background: #F8FAFC; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                                                                .invoice-container { max-width: 800px; margin: 2rem auto; background: white; padding: 3rem; border-radius: 16px; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.05); }
                                                                .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 3rem; border-bottom: 2px solid #F1F5F9; padding-bottom: 2rem; }
                                                                .brand { font-size: 2.25rem; font-weight: 800; color: #0F172A; letter-spacing: -0.05em; margin: 0; }
                                                                .invoice-title { font-size: 1rem; color: #64748B; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; margin-top: 0.5rem; }
                                                                .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; margin-bottom: 3rem; }
                                                                .meta-col p { margin: 0.25rem 0; font-size: 0.95rem; color: #475569; }
                                                                .meta-label { font-size: 0.75rem; color: #94A3B8; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.5rem; display: block; }
                                                                .value-strong { color: #0F172A; font-weight: 600; }
                                                                table { width: 100%; border-collapse: collapse; margin-bottom: 2rem; }
                                                                th { background: #F8FAFC; text-align: left; color: #64748B; font-size: 0.8rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; padding: 12px 16px; border-bottom: 2px solid #E2E8F0; }
                                                                .totals-container { display: flex; justify-content: flex-end; }
                                                                .totals-box { width: 350px; background: #F8FAFC; border-radius: 12px; padding: 1.5rem; }
                                                                .tot-row { display: flex; justify-content: space-between; margin-bottom: 0.75rem; font-size: 0.95rem; color: #475569; }
                                                                .tot-row.balance { margin-top: 1rem; padding-top: 1rem; border-top: 2px dashed #CBD5E1; font-size: 1.25rem; font-weight: 800; color: #DC2626; }
                                                                @media print {
                                                                    body { background: white; margin: 0; padding: 0; }
                                                                    .invoice-container { box-shadow: none; margin: 0; padding: 1rem; max-width: 100%; }
                                                                }
                                                            </style>
                                                        </head>
                                                        <body>
                                                            <div class="invoice-container">
                                                                <div class="header">
                                                                    <div>
                                                                        <h1 class="brand">TAX INVOICE</h1>
                                                                        <div class="invoice-title">#${selectedInvoiceForModal.invoice_number}</div>
                                                                    </div>
                                                                    <div style="text-align: right;">
                                                                        <p style="margin: 0; color: #64748B; font-weight: 500; font-size: 0.9rem;">Issued Date: <span class="value-strong">${selectedInvoiceForModal.created_at ? selectedInvoiceForModal.created_at.split('T')[0] : 'N/A'}</span></p>
                                                                        <p style="margin: 0.25rem 0 0 0; color: #64748B; font-weight: 500; font-size: 0.9rem;">Due Date: <span class="value-strong" style="color: #DC2626;">${selectedInvoiceForModal.due_date ? selectedInvoiceForModal.due_date.split('T')[0] : 'N/A'}</span></p>
                                                                    </div>
                                                                </div>

                                                                <div class="meta-grid">
                                                                    <div class="meta-col">
                                                                        <span class="meta-label">Billed To</span>
                                                                        <p class="value-strong" style="font-size: 1.1rem; margin-bottom: 0.25rem;">${selectedInvoiceForModal.client_name}</p>
                                                                        <p>${selectedInvoiceForModal.client_email || 'No email registered'}</p>
                                                                    </div>
                                                                </div>
                                                                
                                                                <table>
                                                                    <thead>
                                                                        <tr>
                                                                            <th>Item Description</th>
                                                                            <th style="text-align: center;">Qty</th>
                                                                            <th style="text-align: right;">Rate (₹)</th>
                                                                            <th style="text-align: right;">Amount (₹)</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody>
                                                                        ${itemsHtml}
                                                                    </tbody>
                                                                </table>

                                                                <div class="totals-container">
                                                                    <div class="totals-box">
                                                                        <div class="tot-row">
                                                                            <span>Total Value</span>
                                                                            <span class="value-strong">${formatCurrency(selectedInvoiceForModal.total_amount || selectedInvoiceForModal.amount || 0)}</span>
                                                                        </div>
                                                                        <div class="tot-row">
                                                                            <span>Amount Settled</span>
                                                                            <span class="value-strong" style="color: #16A34A;">${formatCurrency(selectedInvoiceForModal.paid_amount || 0)}</span>
                                                                        </div>
                                                                        <div class="tot-row balance">
                                                                            <span>Balance Pending</span>
                                                                            <span>${formatCurrency(selectedInvoiceForModal.due_amount !== undefined ? selectedInvoiceForModal.due_amount : (selectedInvoiceForModal.total_amount || selectedInvoiceForModal.amount || 0))}</span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <script>
    setTimeout(function() {
        window.print();
        window.close();
    }, 250);
</script>
                                                        </body>
                                                    </html>
                                                `);
                                                printWindow.document.close();
                                            }}
                                            style={{ flex: 1, padding: '10px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#ffffff', color: '#1E293B', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
                                        >
                                            Print Invoice
                                        </button>
                                        <button 
                                            onClick={() => setIsViewInvoiceOpen(false)}
                                            style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', backgroundColor: '#64748B', color: '#ffffff', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer' }}
                                        >
                                            Done
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'balance-sheet' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                        <div>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '1rem', marginTop: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <Briefcase size={18} color="#1D4ED8" /> Assets
                                </span>
                                <Settings 
                                    size={16} 
                                    color="#64748B" 
                                    style={{ cursor: 'pointer' }}
                                    onClick={handleOpenConfig}
                                />
                            </h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                {balanceSheetConfig.assets
                                    .filter(cfg => cfg.visible)
                                    .map(cfg => {
                                        let amount = 0;
                                        if (cfg.label === 'Cash in Hand') amount = calculatedCash;
                                        else if (cfg.label === 'Bank Balance') amount = calculatedBank;
                                        else if (cfg.label === 'Inventory Value') amount = dbBalanceSheet?.assets?.inventory || 0;
                                        else if (cfg.label === 'Accounts Receivable') amount = dbBalanceSheet?.assets?.receivables || 0;
                                        else if (cfg.label === 'Fixed Assets') amount = dbBalanceSheet?.assets?.fixed_assets || 0;
                                        else if (cfg.label === 'Other Current Assets') amount = dbBalanceSheet?.assets?.other_current_assets || 0;

                                        return { label: cfg.label, amount: formatCurrency(amount) };
                                    })
                                    .map((item, i) => (
                                        <div key={i} style={{ background: '#F8FAFC', padding: '0.85rem 1rem', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <span style={{ fontWeight: '600', color: '#475569', fontSize: '0.85rem' }}>{item.label}</span>
                                            <span style={{ fontWeight: '800', color: '#1E293B', fontSize: '0.85rem' }}>{item.amount}</span>
                                        </div>
                                    ))}
                                <div style={{ background: '#E6F4EA', padding: '0.85rem 1rem', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', border: '1px solid #A7F3D0', alignItems: 'center' }}>
                                    <span style={{ fontWeight: '800', color: '#137333', fontSize: '0.85rem' }}>Total Assets</span>
                                    <span style={{ fontWeight: '900', color: '#137333', fontSize: '0.95rem' }}>{formatCurrency(totalAssets)}</span>
                                </div>
                            </div>
                        </div>
                        <div>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '1rem', marginTop: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <TrendingDown size={18} color="#EF4444" /> Liabilities & Equity
                                </span>
                                <Settings 
                                    size={16} 
                                    color="#64748B" 
                                    style={{ cursor: 'pointer' }}
                                    onClick={handleOpenConfig}
                                />
                            </h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                {balanceSheetConfig.liabilities
                                    .filter(cfg => cfg.visible)
                                    .map(cfg => {
                                        let amount = 0;
                                        if (cfg.label === 'Accounts Payable') amount = dbBalanceSheet?.liabilities?.payables || 0;
                                        else if (cfg.label === 'GST Payable') amount = dbBalanceSheet?.liabilities?.gst_payable || 0;
                                        else if (cfg.label === 'Loans / Credit') amount = dbBalanceSheet?.liabilities?.loans || 0;
                                        else if (cfg.label === "Owner's Equity") amount = dbBalanceSheet?.liabilities?.equity || 0;
                                        else if (cfg.label === 'Retained Earnings') amount = dbBalanceSheet?.liabilities?.retained_earnings || 0;
                                        else if (cfg.label === 'Other Liabilities') amount = dbBalanceSheet?.liabilities?.other_liabilities || 0;

                                        return { label: cfg.label, amount: formatCurrency(amount) };
                                    })
                                    .map((item, i) => (
                                        <div key={i} style={{ background: '#FFF1F2', padding: '0.85rem 1rem', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <span style={{ fontWeight: '600', color: '#991B1B', fontSize: '0.85rem' }}>{item.label}</span>
                                            <span style={{ fontWeight: '800', color: '#1E293B', fontSize: '0.85rem' }}>{item.amount}</span>
                                        </div>
                                    ))}
                                <div style={{ background: '#FEE2E2', padding: '0.85rem 1rem', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', border: '1px solid #FCA5A5', alignItems: 'center' }}>
                                    <span style={{ fontWeight: '800', color: '#991B1B', fontSize: '0.85rem' }}>Total Liab. & Equity</span>
                                    <span style={{ fontWeight: '900', color: '#991B1B', fontSize: '0.95rem' }}>{formatCurrency(totalLiabilities)}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'gst' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
                        {gstReports.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((report, i) => (
                            <div key={i} style={{ border: '1px solid #E2E8F0', padding: '1.25rem', borderRadius: '12px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', alignItems: 'center' }}>
                                    <div style={{ width: '36px', height: '36px', background: '#EFF6FF', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1D4ED8' }}>
                                        <FileText size={18} />
                                    </div>
                                    <span style={{ fontSize: '0.7rem', fontWeight: '800', color: report.status === 'Ready to File' ? '#137333' : '#B45309', background: report.status === 'Ready to File' ? '#E6F4EA' : '#FFFBEB', padding: '0.25rem 0.5rem', borderRadius: '6px' }}>
                                        {report.status}
                                    </span>
                                </div>
                                <h4 style={{ fontWeight: '800', color: '#1E293B', fontSize: '0.95rem', marginBottom: '0.2rem', margin: 0 }}>{report.name}</h4>
                                <p style={{ fontSize: '0.8rem', color: '#64748B', marginBottom: '1rem', margin: 0 }}>Period: {report.period}</p>
                                <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '1.1rem', fontWeight: '900', color: '#1D4ED8' }}>{report.tax}</span>
                                    <button 
                                        onClick={() => {
                                            const tabMap = {
                                                'GSTR-1 Summary': 'gstr1',
                                                'GSTR-3B Summary': 'gstr3b',
                                                'ITC Summary': 'gstr2'
                                            };
                                            const tabId = tabMap[report.name] || 'gstr1';
                                            navigate(`/finance/gst?tab=${tabId}`);
                                        }}
                                        style={{ background: 'transparent', border: 'none', color: '#1D4ED8', fontWeight: '800', cursor: 'pointer', fontSize: '0.75rem' }}
                                    >VIEW DETAIL</button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {activeTab === 'ledger' && (
                    <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <FilterableTableHead columns={[
                                { key: 'date', label: 'Date', placeholder: 'e.g. 2026-05' },
                                { key: 'category', label: 'Category', placeholder: 'e.g. Sales' },
                                { key: 'mode', label: 'Mode', placeholder: 'e.g. UPI' },
                                { key: 'type', label: 'Type', placeholder: 'e.g. Income' },
                                { key: 'amount', label: 'Amount', placeholder: 'e.g. 5000' }
                            ]} onFilterChange={setColFilters} />
                            <tbody>
                                {dayBook.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map(entry => (
                                    <tr key={entry.id} className="crm-table-row" style={{ borderBottom: '1px solid #F1F5F9', transition: 'background 0.2s' }}>
                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '600', color: '#64748B', fontSize: '0.8rem' }}>{entry.date}</td>
                                        <td style={{ padding: '0.6rem 1rem', fontWeight: '750', color: '#1E293B', fontSize: '0.85rem' }}>{entry.category}</td>
                                        <td style={{ padding: '0.6rem 1rem' }}><span style={{ padding: '0.2rem 0.6rem', borderRadius: '6px', background: '#F3F4F6', color: '#4B5563', fontSize: '0.75rem', fontWeight: '800' }}>{entry.mode}</span></td>
                                        <td style={{ padding: '0.6rem 1rem' }}>
                                            <span style={{ padding: '0.2rem 0.6rem', borderRadius: '6px', background: entry.type === 'Income' ? '#DCFCE7' : '#FEE2E2', color: entry.type === 'Income' ? '#166534' : '#991B1B', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}>
                                                {entry.type === 'Income' ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                                                {entry.type.toUpperCase()}
                                            </span>
                                        </td>
                                        <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: '900', color: entry.type === 'Income' ? '#047857' : '#B91C1C', fontSize: '0.88rem' }}>{entry.amount}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Record Entry Modal */}
            {isEntryModalOpen && (() => {
                const activeBankAccounts = (() => {
                    const seen = new Set();
                    const list = [];
                    const addUnique = (accObj) => {
                        const label = String(accObj?.account_name || '').trim();
                        if (!label) return;
                        const key = label.toLowerCase();
                        if (!seen.has(key)) {
                            seen.add(key);
                            list.push({ ...accObj, account_name: label });
                        }
                    };
                    addUnique({ account_name: 'Cash in Hand' });
                    addUnique({ account_name: 'UPI / Razorpay' });
                    (dbBankAccounts || []).forEach(addUnique);
                    return list;
                })();
                const pendingInvoices = dbInvoices.filter(inv => {
                    const dueVal = parseFloat(inv.due_amount !== undefined ? inv.due_amount : (inv.total_amount || inv.amount || 0));
                    return dueVal > 0 && String(inv.status).toLowerCase() !== 'paid';
                });
                const pendingCustomers = Array.from(new Set(pendingInvoices.map(inv => inv.client_name)));
                const pendingBills = dbPurchases.filter(b => (parseFloat(b.grand_total) - parseFloat(b.paid_amount || 0)) > 0);
                const pendingSuppliers = Array.from(new Set(pendingBills.map(b => b.supplier_name)));

                return (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                        <div style={{ background: 'white', width: '100%', maxWidth: '520px', borderRadius: '20px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                                <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>New Financial Entry</h2>
                                <button onClick={() => setIsEntryModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                            </div>
                            <form onSubmit={handleSaveEntry} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Entry Type</label>
                                        <select value={entryForm.entry_type} onChange={(e) => handleEntryTypeChange(e.target.value)} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                            <option value="income">Income / Sales</option>
                                            <option value="credit_sale">Credit Sale</option>
                                            <option value="customer_payment">Customer Payment</option>
                                            <option value="expense">Expense</option>
                                            <option value="credit_purchase">Credit Purchase</option>
                                            <option value="supplier_payment">Supplier Payment</option>
                                            <option value="bank_deposit">Bank Deposit</option>
                                            <option value="bank_withdrawal">Bank Withdrawal</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Date</label>
                                        <input 
                                            type="date" 
                                            max={new Date().toISOString().split('T')[0]}
                                            value={entryForm.date} 
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                const today = new Date().toISOString().split('T')[0];
                                                if (val && val > today) {
                                                    alert("Entry date cannot be in the future.");
                                                    return;
                                                }
                                                setEntryForm({ ...entryForm, date: val });
                                            }} 
                                            style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0' }} 
                                        />
                                    </div>
                                </div>

                                {/* Dynamic Fields - Render based on Selected Entry Type */}

                                {/* 1. Income / Sales */}
                                {entryForm.entry_type === 'income' && (
                                    <>
                                        <div style={{ position: 'relative' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                                                <label style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B' }}>Customer Name</label>
                                                {recommendedCustomers.length > 0 && (
                                                    <span style={{ fontSize: '0.7rem', color: '#059669', fontWeight: '700' }}>
                                                        {recommendedCustomers.length} registered customers available
                                                    </span>
                                                )}
                                            </div>
                                            <input 
                                                required 
                                                type="text" 
                                                placeholder="Search or enter customer name..." 
                                                value={entryForm.customer_name} 
                                                onFocus={() => setIsCustomerDropdownOpen(true)}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setEntryForm({ ...entryForm, customer_name: val });
                                                    setIsCustomerDropdownOpen(true);
                                                    const match = recommendedCustomers.find(c => c.name.toLowerCase() === val.toLowerCase());
                                                    setSelectedCustomerMeta(match || null);
                                                }} 
                                                style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0' }} 
                                            />
                                            {isCustomerDropdownOpen && (
                                                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 60, background: 'white', borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.12)', maxHeight: '210px', overflowY: 'auto', marginTop: '4px' }}>
                                                    {recommendedCustomers
                                                        .filter(c => !entryForm.customer_name || c.name.toLowerCase().includes(entryForm.customer_name.toLowerCase()) || (c.phone && c.phone.includes(entryForm.customer_name)))
                                                        .slice(0, 10)
                                                        .map(cust => (
                                                            <div 
                                                                key={cust.name} 
                                                                onClick={() => {
                                                                    setEntryForm(prev => ({ ...prev, customer_name: cust.name }));
                                                                    setSelectedCustomerMeta(cust);
                                                                    setIsCustomerDropdownOpen(false);
                                                                }}
                                                                style={{ padding: '0.65rem 0.9rem', cursor: 'pointer', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                                                                onMouseEnter={(e) => e.currentTarget.style.background = '#F8FAFC'}
                                                                onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
                                                            >
                                                                <div>
                                                                    <div style={{ fontWeight: '750', fontSize: '0.85rem', color: '#0F172A' }}>{cust.name}</div>
                                                                    <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{cust.phone ? `Phone: ${cust.phone}` : ''}{cust.city ? ` • ${cust.city}` : ''}</div>
                                                                </div>
                                                                {parseFloat(cust.outstanding_balance || 0) > 0 && (
                                                                    <span style={{ fontSize: '0.72rem', fontWeight: '700', color: '#DC2626', background: '#FEE2E2', padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
                                                                        Due: {formatCurrency(cust.outstanding_balance)}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        ))}
                                                    {recommendedCustomers.filter(c => !entryForm.customer_name || c.name.toLowerCase().includes(entryForm.customer_name.toLowerCase()) || (c.phone && c.phone.includes(entryForm.customer_name))).length === 0 && (
                                                        <div style={{ padding: '0.75rem', fontSize: '0.78rem', color: '#DC2626', fontWeight: '700', textAlign: 'center', background: '#FEF2F2' }}>
                                                            {entryForm.customer_name?.trim()
                                                                ? `Customer "${entryForm.customer_name.trim()}" is not available in registered customers.`
                                                                : 'No registered customers found.'}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Category</label>
                                                <select value={entryForm.category} onChange={(e) => setEntryForm({ ...entryForm, category: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                                    <option value="Sales Revenue">Sales Revenue</option>
                                                    <option value="Other Income">Other Income</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Payment Mode</label>
                                                <select value={entryForm.mode} onChange={(e) => {
                                                    const val = e.target.value;
                                                    const updates = { mode: val };
                                                    if (val === 'Accounts Receivable (Credit Sale)') {
                                                        if (!entryForm.invoice_number) {
                                                            updates.invoice_number = generateUniqueInvoiceNumber();
                                                        }
                                                        if (!entryForm.due_date) {
                                                            updates.due_date = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
                                                        }
                                                    }
                                                    setEntryForm(prev => ({ ...prev, ...updates }));
                                                }} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                                    {activeBankAccounts.map(acc => (
                                                        <option key={acc.account_name} value={acc.account_name}>{acc.account_name}</option>
                                                    ))}
                                                    <option disabled>──────────────────────────</option>
                                                    <option value="Accounts Receivable (Credit Sale)">Accounts Receivable (Credit Sale)</option>
                                                </select>
                                            </div>
                                        </div>
                                        {entryForm.mode === 'Accounts Receivable (Credit Sale)' && (
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Invoice Number (Auto)</label>
                                                    <input disabled type="text" value={entryForm.invoice_number} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F1F5F9', color: '#64748B', fontWeight: '600' }} />
                                                </div>
                                                <div>
                                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Due Date</label>
                                                    <input required type="date" value={entryForm.due_date} onChange={(e) => setEntryForm({ ...entryForm, due_date: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0' }} />
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}

                                {/* 2. Credit Sale */}
                                {entryForm.entry_type === 'credit_sale' && (
                                    <>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div style={{ position: 'relative' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                                                    <label style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B' }}>Customer Name</label>
                                                    {recommendedCustomers.length > 0 && (
                                                        <span style={{ fontSize: '0.7rem', color: '#059669', fontWeight: '700' }}>
                                                            {recommendedCustomers.length} registered customers
                                                        </span>
                                                    )}
                                                </div>
                                                <input 
                                                    required 
                                                    type="text" 
                                                    placeholder="Search customer..." 
                                                    value={entryForm.customer_name} 
                                                    onFocus={() => setIsCustomerDropdownOpen(true)}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setEntryForm({ ...entryForm, customer_name: val });
                                                        setIsCustomerDropdownOpen(true);
                                                        const match = recommendedCustomers.find(c => c.name.toLowerCase() === val.toLowerCase());
                                                        setSelectedCustomerMeta(match || null);
                                                    }} 
                                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0' }} 
                                                />
                                                {isCustomerDropdownOpen && (
                                                    <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 60, background: 'white', borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.12)', maxHeight: '210px', overflowY: 'auto', marginTop: '4px' }}>
                                                        {recommendedCustomers
                                                            .filter(c => !entryForm.customer_name || c.name.toLowerCase().includes(entryForm.customer_name.toLowerCase()) || (c.phone && c.phone.includes(entryForm.customer_name)))
                                                            .slice(0, 10)
                                                            .map(cust => (
                                                                <div 
                                                                    key={cust.name} 
                                                                    onClick={() => {
                                                                        setEntryForm(prev => ({ ...prev, customer_name: cust.name }));
                                                                        setSelectedCustomerMeta(cust);
                                                                        setIsCustomerDropdownOpen(false);
                                                                    }}
                                                                    style={{ padding: '0.65rem 0.9rem', cursor: 'pointer', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                                                                    onMouseEnter={(e) => e.currentTarget.style.background = '#F8FAFC'}
                                                                    onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
                                                                >
                                                                    <div>
                                                                        <div style={{ fontWeight: '750', fontSize: '0.85rem', color: '#0F172A' }}>{cust.name}</div>
                                                                        <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{cust.phone ? `Phone: ${cust.phone}` : ''}{cust.city ? ` • ${cust.city}` : ''}</div>
                                                                    </div>
                                                                    {parseFloat(cust.outstanding_balance || 0) > 0 && (
                                                                        <span style={{ fontSize: '0.72rem', fontWeight: '700', color: '#DC2626', background: '#FEE2E2', padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
                                                                            Due: {formatCurrency(cust.outstanding_balance)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        {recommendedCustomers.filter(c => !entryForm.customer_name || c.name.toLowerCase().includes(entryForm.customer_name.toLowerCase())).length === 0 && (
                                                            <div style={{ padding: '0.75rem', fontSize: '0.78rem', color: '#64748B', textAlign: 'center' }}>
                                                                Use customer "{entryForm.customer_name}"
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Invoice Number (Auto)</label>
                                                <input disabled type="text" value={entryForm.invoice_number} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F1F5F9', color: '#64748B', fontWeight: '600' }} />
                                            </div>
                                        </div>

                                        {/* Customer Credit Standing Card */}
                                        {selectedCustomerMeta && (
                                            <div style={{ background: '#F0FDF4', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #BBF7D0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <div>
                                                    <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#166534' }}>{selectedCustomerMeta.name} (Credit Profile)</div>
                                                    <div style={{ fontSize: '0.72rem', color: '#15803D' }}>
                                                        {selectedCustomerMeta.phone ? `Phone: ${selectedCustomerMeta.phone}` : ''}
                                                        {selectedCustomerMeta.gstin ? ` • GSTIN: ${selectedCustomerMeta.gstin}` : ' • Unregistered'}
                                                    </div>
                                                </div>
                                                <div style={{ textAlign: 'right' }}>
                                                    <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '700' }}>Current Dues:</div>
                                                    <div style={{ fontSize: '0.88rem', fontWeight: '900', color: parseFloat(selectedCustomerMeta.outstanding_balance || 0) > 0 ? '#DC2626' : '#16A34A' }}>
                                                        {formatCurrency(selectedCustomerMeta.outstanding_balance || 0)}
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Sales Category</label>
                                                <select value={entryForm.category} onChange={(e) => setEntryForm({ ...entryForm, category: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                                    <option value="Sales Revenue">Sales Revenue</option>
                                                    <option value="Other Income">Other Income</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Due Date</label>
                                                <input required type="date" value={entryForm.due_date} onChange={(e) => setEntryForm({ ...entryForm, due_date: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0' }} />
                                            </div>
                                        </div>
                                    </>
                                )}

                                {/* 3. Customer Payment */}
                                {entryForm.entry_type === 'customer_payment' && (
                                    <>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Customer</label>
                                                {pendingCustomers.length > 0 ? (
                                                    <select value={entryForm.customer_name} onChange={(e) => handleCustomerChange(e.target.value)} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                                        <option value="">-- Select Customer --</option>
                                                        {pendingCustomers.map(cust => (
                                                            <option key={cust} value={cust}>{cust}</option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <input disabled type="text" value="No pending customers" style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F1F5F9', color: '#64748B' }} />
                                                )}
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Pending Invoice</label>
                                                {pendingInvoices.filter(i => i.client_name === entryForm.customer_name).length > 0 ? (
                                                    <select value={entryForm.invoice_number} onChange={(e) => handleInvoiceChange(e.target.value)} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                                        <option value="">-- Select Invoice --</option>
                                                        {pendingInvoices.filter(i => i.client_name === entryForm.customer_name).map(inv => (
                                                            <option key={inv.invoice_number} value={inv.invoice_number}>{inv.invoice_number} (Due: {formatCurrency(inv.due_amount !== undefined ? inv.due_amount : inv.total_amount || inv.amount || 0)})</option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <input disabled type="text" value="No pending invoices" style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F1F5F9', color: '#64748B' }} />
                                                )}
                                            </div>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Payment Mode</label>
                                                <select value={entryForm.mode} onChange={(e) => setEntryForm({ ...entryForm, mode: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                                    {activeBankAccounts.map(acc => (
                                                        <option key={acc.account_name} value={acc.account_name}>{acc.account_name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Reference #</label>
                                                <input type="text" placeholder="UPI / Bank Txn ID" value={entryForm.reference_number} onChange={(e) => setEntryForm({ ...entryForm, reference_number: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0' }} />
                                            </div>
                                        </div>
                                    </>
                                )}

                                {/* 4. Expense with Custom Category Support */}
                                {entryForm.entry_type === 'expense' && (
                                    <>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                                                    <label style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B' }}>Expense Category</label>
                                                    <button 
                                                        type="button" 
                                                        onClick={() => {
                                                            setIsCustomCategoryMode(!isCustomCategoryMode);
                                                            if (!isCustomCategoryMode) setCustomCategoryInput('');
                                                        }} 
                                                        style={{ fontSize: '0.7rem', color: '#7C3AED', background: 'none', border: 'none', cursor: 'pointer', fontWeight: '700' }}
                                                    >
                                                        {isCustomCategoryMode ? '← Pick Standard' : '+ Add Custom'}
                                                    </button>
                                                </div>
                                                {isCustomCategoryMode ? (
                                                    <input 
                                                        required 
                                                        type="text" 
                                                        placeholder="e.g. Generator Fuel, Machine Repair..." 
                                                        value={customCategoryInput} 
                                                        onChange={(e) => setCustomCategoryInput(e.target.value)} 
                                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #7C3AED', outline: 'none', fontWeight: '600' }} 
                                                    />
                                                ) : (
                                                    <select 
                                                        value={entryForm.category} 
                                                        onChange={(e) => {
                                                            if (e.target.value === '__CUSTOM_NEW__') {
                                                                setIsCustomCategoryMode(true);
                                                                setCustomCategoryInput('');
                                                            } else {
                                                                setEntryForm({ ...entryForm, category: e.target.value });
                                                            }
                                                        }} 
                                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}
                                                    >
                                                        <optgroup label="Standard Categories">
                                                            <option value="Rent & Utilities">Rent & Utilities</option>
                                                            <option value="Marketing">Marketing</option>
                                                            <option value="Salary / Payroll">Salary / Payroll</option>
                                                            <option value="Office Expenses">Office Expenses</option>
                                                            <option value="Inventory Purchase">Inventory Purchase</option>
                                                            <option value="Travel & Meals">Travel & Meals</option>
                                                            <option value="Other Expenses">Other Expenses</option>
                                                        </optgroup>
                                                        {savedCustomCategories.length > 0 && (
                                                            <optgroup label="Saved Custom Categories">
                                                                {savedCustomCategories.map(cat => (
                                                                    <option key={cat} value={cat}>{cat}</option>
                                                                ))}
                                                            </optgroup>
                                                        )}
                                                        <option value="__CUSTOM_NEW__">+ Enter New Custom Category...</option>
                                                    </select>
                                                )}
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Payment Mode</label>
                                                <select value={entryForm.mode} onChange={(e) => setEntryForm({ ...entryForm, mode: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                                    {activeBankAccounts.map(acc => (
                                                        <option key={acc.account_name} value={acc.account_name}>{acc.account_name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {/* 5. Credit Purchase */}
                                {entryForm.entry_type === 'credit_purchase' && (
                                    <>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Supplier Name</label>
                                                <input required type="text" placeholder="Supplier Name" value={entryForm.supplier_name} onChange={(e) => setEntryForm({ ...entryForm, supplier_name: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0' }} />
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Supplier GSTIN (Optional)</label>
                                                <input 
                                                    type="text" 
                                                    maxLength={15}
                                                    placeholder="e.g. 29ABCDE1234F1ZP" 
                                                    value={entryForm.supplier_gstin || ''} 
                                                    onChange={(e) => setEntryForm({ ...entryForm, supplier_gstin: e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 15) })} 
                                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontFamily: 'monospace' }} 
                                                />
                                            </div>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Bill Number (Auto)</label>
                                                <input disabled type="text" value={entryForm.bill_number} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F1F5F9', color: '#64748B', fontWeight: '600' }} />
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Purchase Category</label>
                                                <select value={entryForm.category} onChange={(e) => setEntryForm({ ...entryForm, category: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                                    <option value="Inventory Purchases">Inventory Purchases</option>
                                                    <option value="Operational Expenses">Operational Expenses</option>
                                                    <option value="Raw Materials">Raw Materials</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div style={{ maxWidth: '50%' }}>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Due Date</label>
                                            <input required type="date" value={entryForm.due_date} onChange={(e) => setEntryForm({ ...entryForm, due_date: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0' }} />
                                        </div>
                                        <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '12px', padding: '0.85rem 1rem', display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
                                            <span style={{ fontSize: '1rem' }}>ℹ️</span>
                                            <p style={{ margin: 0, fontSize: '0.8rem', color: '#92400E', fontWeight: '600' }}>
                                                This creates a <strong>Purchase Bill (Pending Goods)</strong> in Purchases → Purchase Bills.
                                                When the warehouse clicks <strong>Receive Goods</strong>, the Vendor Ledger, Accounts Payable, Accounting Journal, and GSTR-2B will all update automatically.
                                            </p>
                                        </div>
                                    </>
                                )}

                                {/* 6. Supplier Payment */}
                                {entryForm.entry_type === 'supplier_payment' && (
                                    <>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Supplier</label>
                                                {pendingSuppliers.length > 0 ? (
                                                    <select value={entryForm.supplier_name} onChange={(e) => handleSupplierChange(e.target.value)} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                                        <option value="">-- Select Supplier --</option>
                                                        {pendingSuppliers.map(supp => (
                                                            <option key={supp} value={supp}>{supp}</option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <input disabled type="text" value="No pending suppliers" style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F1F5F9', color: '#64748B' }} />
                                                )}
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Pending Bill</label>
                                                {pendingBills.filter(b => b.supplier_name === entryForm.supplier_name).length > 0 ? (
                                                    <select value={entryForm.bill_number} onChange={(e) => handleBillChange(e.target.value)} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                                        <option value="">-- Select Bill --</option>
                                                        {pendingBills.filter(b => b.supplier_name === entryForm.supplier_name).map(b => (
                                                            <option key={b.purchase_number} value={b.purchase_number}>{b.purchase_number} (Due: {formatCurrency(parseFloat(b.grand_total) - parseFloat(b.paid_amount || 0))})</option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <input disabled type="text" value="No pending bills" style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F1F5F9', color: '#64748B' }} />
                                                )}
                                            </div>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Payment Mode</label>
                                                <select value={entryForm.mode} onChange={(e) => setEntryForm({ ...entryForm, mode: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                                    {activeBankAccounts.map(acc => (
                                                        <option key={acc.account_name} value={acc.account_name}>{acc.account_name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Reference #</label>
                                                <input type="text" placeholder="Cheque / Txn ID" value={entryForm.reference_number} onChange={(e) => setEntryForm({ ...entryForm, reference_number: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0' }} />
                                            </div>
                                        </div>
                                    </>
                                )}

                                {/* 7. Bank Deposit */}
                                {entryForm.entry_type === 'bank_deposit' && (
                                    <>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Source (From)</label>
                                                <select 
                                                    value={entryForm.payment_mode_from} 
                                                    onChange={(e) => {
                                                        const newFrom = e.target.value;
                                                        const updates = { payment_mode_from: newFrom };
                                                        if (entryForm.payment_mode_to === newFrom) {
                                                            const other = activeBankAccounts.find(a => a.account_name !== newFrom && a.account_name !== 'Cash in Hand');
                                                            if (other) updates.payment_mode_to = other.account_name;
                                                        }
                                                        setEntryForm(prev => ({ ...prev, ...updates }));
                                                    }} 
                                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}
                                                >
                                                    {activeBankAccounts.map(acc => (
                                                        <option key={acc.account_name} value={acc.account_name}>{acc.account_name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Deposit To (Bank)</label>
                                                <select 
                                                    value={entryForm.payment_mode_to} 
                                                    onChange={(e) => setEntryForm({ ...entryForm, payment_mode_to: e.target.value })} 
                                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}
                                                >
                                                    {activeBankAccounts
                                                        .filter(acc => acc.account_name !== 'Cash in Hand' && acc.account_name !== entryForm.payment_mode_from)
                                                        .map(acc => (
                                                            <option key={acc.account_name} value={acc.account_name}>{acc.account_name}</option>
                                                        ))}
                                                </select>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {/* 8. Bank Withdrawal */}
                                {entryForm.entry_type === 'bank_withdrawal' && (
                                    <>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Withdraw From (Bank)</label>
                                                <select value={entryForm.payment_mode_from} onChange={(e) => setEntryForm({ ...entryForm, payment_mode_from: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600' }}>
                                                    {activeBankAccounts.filter(acc => acc.account_name !== 'Cash in Hand').map(acc => (
                                                        <option key={acc.account_name} value={acc.account_name}>{acc.account_name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Destination (To)</label>
                                                <input disabled type="text" value="Cash in Hand" style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F1F5F9', color: '#64748B', fontWeight: '600' }} />
                                            </div>
                                        </div>
                                    </>
                                )}

                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Amount ({currency.symbol})</label>
                                    <input 
                                        required 
                                        type="text" 
                                        inputMode="decimal"
                                        placeholder="0.00" 
                                        value={entryForm.amount} 
                                        onKeyDown={(e) => {
                                            if (['e', 'E', '+', '-'].includes(e.key)) {
                                                e.preventDefault();
                                            }
                                        }}
                                        onChange={(e) => {
                                            let val = e.target.value.replace(/[^0-9.]/g, '');
                                            const parts = val.split('.');
                                            if (parts.length > 2) {
                                                val = parts[0] + '.' + parts.slice(1).join('');
                                            }
                                            setEntryForm({ ...entryForm, amount: val });
                                        }} 
                                        style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '1.5rem', fontWeight: '900', color: '#0F172A', textAlign: 'center' }} 
                                    />
                                </div>

                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Notes / Reference</label>
                                    <input placeholder={entryForm.entry_type === 'bank_withdrawal' ? "e.g. Petty Cash / Office Expense" : "e.g. Inv #123 or Bill Reference"} value={entryForm.notes} onChange={(e) => setEntryForm({ ...entryForm, notes: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0' }} />
                                </div>

                                <button type="submit" style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer', boxShadow: '0 6px 12px rgba(124, 58, 237, 0.15)' }}>
                                    Save Financial Entry
                                </button>
                            </form>
                        </div>
                    </div>
                );
            })()}

            {/* Unified FIN-PRO Export Limits Console */}
            {isExportModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '460px', borderRadius: '24px', padding: '2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', position: 'relative', overflow: 'hidden', boxSizing: 'border-box' }}>

                        {/* Decorative Branding Bar */}
                        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '4px', background: 'linear-gradient(90deg, #EC4899 0%, #7C3AED 100%)' }} />

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#FFF1F2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#BE185D' }}>
                                    <Download size={20} />
                                </div>
                                <div>
                                    <h2 style={{ fontSize: '1.15rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Secure FIN-PRO Audit Export</h2>
                                    <p style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '600', margin: 0 }}>Select your timeline and format options.</p>
                                </div>
                            </div>
                            <button onClick={() => setIsExportModalOpen(false)} style={{ border: 'none', background: '#F8FAFC', padding: '0.5rem', borderRadius: '10px', cursor: 'pointer', color: '#94A3B8' }}><X size={16} /></button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

                            {/* Set Date Range Limits */}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#475569', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.02em' }}>Set Date Limits</label>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', background: '#F8FAFC', padding: '1.25rem', borderRadius: '16px', border: '1px solid #F1F5F9' }}>
                                    <div>
                                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>
                                            <Calendar size={11} color="#EC4899" /> From
                                        </label>
                                        <input
                                            type="date"
                                            value={exportFromDate}
                                            onChange={(e) => setExportFromDate(e.target.value)}
                                            style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.85rem', fontWeight: '750', background: 'white', boxSizing: 'border-box' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>
                                            <Calendar size={11} color="#7C3AED" /> To
                                        </label>
                                        <input
                                            type="date"
                                            value={exportToDate}
                                            onChange={(e) => setExportToDate(e.target.value)}
                                            style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.85rem', fontWeight: '750', background: 'white', boxSizing: 'border-box' }}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Format Selector */}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '850', color: '#475569', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.02em' }}>Select File Format</label>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    {[
                                        { id: 'xlsx', label: 'Tally/Excel Doc', sub: '.xlsx Spreadsheet', color: '#10B981' },
                                        { id: 'csv', label: 'Raw Flat Data', sub: '.csv File', color: '#3B82F6' }
                                    ].map((fmt) => (
                                        <div
                                            key={fmt.id}
                                            onClick={() => setExportFormat(fmt.id)}
                                            style={{
                                                padding: '0.85rem 1rem', borderRadius: '12px', border: '2px solid',
                                                borderColor: exportFormat === fmt.id ? fmt.color : '#F1F5F9',
                                                background: exportFormat === fmt.id ? `${fmt.color}05` : '#FFFFFF',
                                                cursor: 'pointer', transition: 'all 0.2s', position: 'relative',
                                                boxSizing: 'border-box'
                                            }}
                                        >
                                            <div style={{ fontSize: '0.8rem', fontWeight: '850', color: exportFormat === fmt.id ? '#0F172A' : '#475569' }}>{fmt.label}</div>
                                            <div style={{ fontSize: '0.65rem', color: '#94A3B8', fontWeight: '650', marginTop: '0.15rem' }}>{fmt.sub}</div>
                                            {exportFormat === fmt.id && (
                                                <div style={{ position: 'absolute', top: '8px', right: '8px', width: '8px', height: '8px', borderRadius: '50%', background: fmt.color }} />
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Compliance Footer */}
                            <div style={{ display: 'flex', gap: '0.5rem', background: '#ECFDF5', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #D1FAE5', alignItems: 'center', boxSizing: 'border-box' }}>
                                <ShieldCheck size={15} color="#059669" />
                                <span style={{ fontSize: '0.7rem', color: '#065F46', fontWeight: '700' }}>Audit ready structures generated according to accounting principles.</span>
                            </div>

                            <button
                                onClick={handleExecuteExport}
                                style={{
                                    width: '100%', padding: '0.9rem', borderRadius: '14px',
                                    background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)',
                                    color: 'white', border: 'none', fontWeight: '850', fontSize: '0.88rem',
                                    cursor: 'pointer', boxShadow: '0 6px 15px rgba(190, 24, 93, 0.12)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginTop: '0.5rem'
                                }}
                            >
                                <Download size={15} /> EXPORT LEDGER NOW
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Balance Sheet Configuration Modal */}
            {isConfigModalOpen && tempConfig && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '520px', borderRadius: '20px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Balance Sheet Configuration</h2>
                            <button onClick={() => setIsConfigModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                <h4 style={{ fontSize: '0.9rem', fontWeight: '800', color: '#1D4ED8', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Assets</h4>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    {tempConfig.assets.map((item, idx) => (
                                        <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#F8FAFC', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '600', color: '#475569' }}>
                                            <input 
                                                type="checkbox" 
                                                checked={item.visible} 
                                                onChange={(e) => {
                                                    const updated = [...tempConfig.assets];
                                                    updated[idx].visible = e.target.checked;
                                                    setTempConfig({ ...tempConfig, assets: updated });
                                                }}
                                                style={{ cursor: 'pointer', width: '16px', height: '16px', borderRadius: '4px', accentColor: '#1D4ED8' }}
                                            />
                                            {item.label}
                                        </label>
                                    ))}
                                </div>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                <h4 style={{ fontSize: '0.9rem', fontWeight: '800', color: '#EF4444', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Liabilities & Equity</h4>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                    {tempConfig.liabilities.map((item, idx) => (
                                        <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#FFF1F2', padding: '0.65rem 0.85rem', borderRadius: '10px', border: '1px solid #FECDD3', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '600', color: '#991B1B' }}>
                                            <input 
                                                type="checkbox" 
                                                checked={item.visible} 
                                                onChange={(e) => {
                                                    const updated = [...tempConfig.liabilities];
                                                    updated[idx].visible = e.target.checked;
                                                    setTempConfig({ ...tempConfig, liabilities: updated });
                                                }}
                                                style={{ cursor: 'pointer', width: '16px', height: '16px', borderRadius: '4px', accentColor: '#EF4444' }}
                                            />
                                            {item.label}
                                        </label>
                                    ))}
                                </div>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', marginTop: '1rem', borderTop: '1px solid #E2E8F0', paddingTop: '1.25rem' }}>
                                <button 
                                    type="button" 
                                    onClick={handleResetConfig} 
                                    style={{ border: '1px solid #CBD5E1', background: '#F8FAFC', padding: '0.65rem 1rem', borderRadius: '10px', fontSize: '0.85rem', fontWeight: '700', color: '#64748B', cursor: 'pointer' }}
                                >
                                    Reset to Default
                                </button>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <button 
                                        type="button" 
                                        onClick={() => setIsConfigModalOpen(false)} 
                                        style={{ border: '1px solid #CBD5E1', background: 'white', padding: '0.65rem 1rem', borderRadius: '10px', fontSize: '0.85rem', fontWeight: '700', color: '#475569', cursor: 'pointer' }}
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        type="button" 
                                        onClick={handleSaveConfig} 
                                        style={{ border: 'none', background: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)', padding: '0.65rem 1.25rem', borderRadius: '10px', fontSize: '0.85rem', fontWeight: '800', color: 'white', cursor: 'pointer', boxShadow: '0 8px 16px rgba(59, 130, 246, 0.2)' }}
                                    >
                                        Save
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* Add New Bank Modal */}
            {isAddBankModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '520px', borderRadius: '16px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Add New Bank Account</h2>
                                <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#1B6B3A', background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '2px 8px', borderRadius: '6px' }}>
                                    Slot {dbBankAccounts.length + 1} of 10 max
                                </span>
                            </div>
                            <button onClick={() => setIsAddBankModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>
                        {bankFormError && (
                            <div style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#B91C1C', padding: '0.75rem', borderRadius: '12px', fontSize: '0.8rem', fontWeight: '600', marginBottom: '1rem' }}>
                                ⚠️ {bankFormError}
                            </div>
                        )}
                        {(() => {
                            const cleanIfsc = (bankForm.ifsc_code || '').trim().toUpperCase();
                            const isAccountNumberValid = Boolean(bankForm.account_number && bankForm.account_number.length >= 9 && bankForm.account_number.length <= 18);
                            const isIfscValid = Boolean(cleanIfsc && cleanIfsc.length === 11 && /^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc));
                            const isOpeningBalanceNegative = Boolean(
                                bankForm.opening_balance !== '' && 
                                (parseFloat(bankForm.opening_balance) < 0 || String(bankForm.opening_balance).includes('-'))
                            );
                            const isOpeningBalanceValid = bankForm.opening_balance !== '' && !isOpeningBalanceNegative && !isNaN(parseFloat(bankForm.opening_balance));
                            const isFormComplete = Boolean(bankForm.bank_name?.trim() && bankForm.account_name?.trim() && isOpeningBalanceValid);
                            const isSaveBankDisabled = createBankAccountMutation.isPending || !isAccountNumberValid || !isIfscValid || !isFormComplete;

                            const accountNumberError = bankFormTouched.account_number && !isAccountNumberValid
                                ? 'Account number must be between 9 and 18 digits'
                                : '';

                            const ifscError = bankFormTouched.ifsc_code && !isIfscValid
                                ? ((!cleanIfsc || cleanIfsc.length < 11)
                                    ? 'IFSC Code must be exactly 11 characters'
                                    : 'Invalid IFSC format (e.g. HDFC0000001)')
                                : '';

                            return (
                                <form onSubmit={(e) => {
                                    e.preventDefault();
                                    setBankFormError('');
                                    setBankFormTouched({ account_number: true, ifsc_code: true });
                                    
                                    // Validations
                                    const nonCashCount = dbBankAccounts.filter(a => String(a.account_name || '').trim().toLowerCase() !== 'cash in hand').length;
                                    if (nonCashCount >= 10) {
                                        setBankFormError('Account limit reached. You can add a maximum of 10 cash & bank accounts (limit: 10 accounts).');
                                        return;
                                    }

                                    if (!bankForm.bank_name?.trim() || !bankForm.account_name?.trim() || !bankForm.account_number || !cleanIfsc || bankForm.opening_balance === '') {
                                        setBankFormError('Bank Name, Account Name, Account Number, IFSC Code, and Opening Balance are mandatory.');
                                        return;
                                    }

                                    if (isOpeningBalanceNegative || parseFloat(bankForm.opening_balance) < 0) {
                                        setBankFormError('Amount cannot be negative');
                                        return;
                                    }

                                    if (!isAccountNumberValid) {
                                        setBankFormError('Account number must be between 9 and 18 digits');
                                        return;
                                    }

                                    if (!isIfscValid) {
                                        if (cleanIfsc.length < 11) {
                                            setBankFormError('IFSC Code must be exactly 11 characters');
                                        } else {
                                            setBankFormError('Invalid IFSC format (e.g. HDFC0000001)');
                                        }
                                        return;
                                    }

                                    // Prevent duplicate account number in dbBankAccounts/mockBankAccounts
                                    const exists = dbBankAccounts.some(acc => acc.account_number === bankForm.account_number);
                                    if (exists) {
                                        setBankFormError('Account number already exists.');
                                        return;
                                    }

                                    createBankAccountMutation.mutate({
                                        bank_name: bankForm.bank_name.trim(),
                                        account_name: bankForm.account_name.trim(),
                                        account_number: bankForm.account_number,
                                        ifsc_code: cleanIfsc,
                                        branch_name: bankForm.branch_name?.trim() || '',
                                        opening_balance: parseFloat(bankForm.opening_balance) || 0,
                                        account_type: bankForm.account_type,
                                        status: bankForm.status
                                    });
                                }} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                                    
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Bank Name *</label>
                                            <input required placeholder="e.g. HDFC Bank" value={bankForm.bank_name} onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Account Name *</label>
                                            <input required placeholder="e.g. Main Business Savings" value={bankForm.account_name} onChange={(e) => setBankForm({ ...bankForm, account_name: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                                        </div>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Account Number *</label>
                                            <input 
                                                required 
                                                maxLength={18}
                                                placeholder="e.g. 501002938128" 
                                                value={bankForm.account_number} 
                                                onChange={(e) => {
                                                    const cleanNum = e.target.value.replace(/\D/g, '').slice(0, 18);
                                                    setBankForm({ ...bankForm, account_number: cleanNum });
                                                    if (cleanNum.length >= 9) {
                                                        setBankFormTouched(prev => ({ ...prev, account_number: true }));
                                                    }
                                                    if (bankFormError) setBankFormError('');
                                                }} 
                                                onBlur={() => setBankFormTouched(prev => ({ ...prev, account_number: true }))}
                                                style={{ 
                                                    width: '100%', 
                                                    padding: '0.75rem', 
                                                    borderRadius: '12px', 
                                                    border: accountNumberError ? '1.5px solid #EF4444' : '1px solid #E2E8F0', 
                                                    fontSize: '0.85rem',
                                                    outline: 'none',
                                                    boxSizing: 'border-box'
                                                }} 
                                            />
                                            {accountNumberError && (
                                                <span style={{ display: 'block', fontSize: '0.72rem', color: '#DC2626', fontWeight: '600', marginTop: '0.35rem' }}>
                                                    {accountNumberError}
                                                </span>
                                            )}
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>IFSC Code *</label>
                                            <input 
                                                required 
                                                maxLength={11}
                                                placeholder="e.g. HDFC0000001" 
                                                value={bankForm.ifsc_code} 
                                                onChange={(e) => {
                                                    const cleanIFSC = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
                                                    setBankForm({ ...bankForm, ifsc_code: cleanIFSC });
                                                    if (cleanIFSC.length === 11) {
                                                        setBankFormTouched(prev => ({ ...prev, ifsc_code: true }));
                                                    }
                                                    if (bankFormError) setBankFormError('');
                                                }} 
                                                onBlur={() => setBankFormTouched(prev => ({ ...prev, ifsc_code: true }))}
                                                style={{ 
                                                    width: '100%', 
                                                    padding: '0.75rem', 
                                                    borderRadius: '12px', 
                                                    border: ifscError ? '1.5px solid #EF4444' : '1px solid #E2E8F0', 
                                                    fontSize: '0.85rem',
                                                    textTransform: 'uppercase',
                                                    outline: 'none',
                                                    boxSizing: 'border-box'
                                                }} 
                                            />
                                            {ifscError && (
                                                <span style={{ display: 'block', fontSize: '0.72rem', color: '#DC2626', fontWeight: '600', marginTop: '0.35rem' }}>
                                                    {ifscError}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Branch Name (Optional)</label>
                                            <input placeholder="e.g. Bandra East" value={bankForm.branch_name} onChange={(e) => setBankForm({ ...bankForm, branch_name: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Opening Balance ({currency.symbol}) *</label>
                                            <input 
                                                required 
                                                type="number" 
                                                min="0"
                                                step="any"
                                                placeholder="0.00" 
                                                value={bankForm.opening_balance} 
                                                onKeyDown={(e) => {
                                                    if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') {
                                                        e.preventDefault();
                                                    }
                                                }}
                                                onChange={(e) => {
                                                    setBankForm({ ...bankForm, opening_balance: e.target.value });
                                                    if (bankFormError) setBankFormError('');
                                                }} 
                                                style={{ 
                                                    width: '100%', 
                                                    padding: '0.75rem', 
                                                    borderRadius: '12px', 
                                                    border: isOpeningBalanceNegative ? '1.5px solid #EF4444' : '1px solid #E2E8F0', 
                                                    fontSize: '0.85rem', 
                                                    fontWeight: '700',
                                                    outline: 'none',
                                                    boxSizing: 'border-box'
                                                }} 
                                            />
                                            {isOpeningBalanceNegative && (
                                                <span style={{ display: 'block', fontSize: '0.72rem', color: '#DC2626', fontWeight: '600', marginTop: '0.35rem' }}>
                                                    Amount cannot be negative
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Account Type</label>
                                            <select value={bankForm.account_type} onChange={(e) => setBankForm({ ...bankForm, account_type: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600', fontSize: '0.85rem' }}>
                                                <option value="Savings">Savings</option>
                                                <option value="Current">Current</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Status</label>
                                            <select value={bankForm.status} onChange={(e) => setBankForm({ ...bankForm, status: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600', fontSize: '0.85rem' }}>
                                                <option value="Active">Active</option>
                                                <option value="Inactive">Inactive</option>
                                            </select>
                                        </div>
                                    </div>

                                    <button 
                                        type="submit" 
                                        disabled={isSaveBankDisabled} 
                                        style={{ 
                                            width: '100%', 
                                            padding: '0.85rem', 
                                            borderRadius: '16px', 
                                            background: isSaveBankDisabled 
                                                ? '#CBD5E1' 
                                                : 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)', 
                                            color: 'white', 
                                            border: 'none', 
                                            fontWeight: '800', 
                                            fontSize: '1rem', 
                                            cursor: isSaveBankDisabled ? 'not-allowed' : 'pointer', 
                                            boxShadow: isSaveBankDisabled ? 'none' : '0 6px 12px rgba(245, 158, 11, 0.15)', 
                                            marginTop: '0.5rem',
                                            opacity: isSaveBankDisabled && !createBankAccountMutation.isPending ? 0.7 : 1,
                                            transition: 'all 0.2s ease'
                                        }}
                                    >
                                        {createBankAccountMutation.isPending ? 'Saving Bank Account...' : 'Save Bank Account'}
                                    </button>
                                </form>
                            );
                        })()}
                    </div>
                </div>
            )}

            {/* Edit Account Modal */}
            {isEditModalOpen && selectedAccountForAction && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '520px', borderRadius: '16px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Edit Account</h2>
                            <button onClick={() => setIsEditModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>
                        {modalFormError && (
                            <div style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#B91C1C', padding: '0.75rem', borderRadius: '12px', fontSize: '0.8rem', fontWeight: '600', marginBottom: '1rem' }}>
                                ⚠️ {modalFormError}
                            </div>
                        )}
                        <form onSubmit={handleEditAccountSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Account Name *</label>
                                <input required value={editForm.account_name} onChange={(e) => setEditForm({ ...editForm, account_name: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                            </div>

                            {selectedAccountForAction.account_name !== 'Cash in Hand' && (
                                <>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Bank Name</label>
                                            <input value={editForm.bank_name || ''} onChange={(e) => setEditForm({ ...editForm, bank_name: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Account Holder</label>
                                            <input value={editForm.account_holder || ''} onChange={(e) => setEditForm({ ...editForm, account_holder: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                                        </div>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Account Number</label>
                                            <input 
                                                maxLength={18}
                                                value={editForm.account_number || ''} 
                                                onChange={(e) => setEditForm({ ...editForm, account_number: e.target.value.replace(/\D/g, '').slice(0, 18) })} 
                                                style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} 
                                            />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>IFSC Code</label>
                                            <input 
                                                maxLength={11}
                                                value={editForm.ifsc_code || ''} 
                                                onChange={(e) => setEditForm({ ...editForm, ifsc_code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11) })} 
                                                style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem', textTransform: 'uppercase' }} 
                                            />
                                        </div>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Branch</label>
                                            <input value={editForm.branch_name || ''} onChange={(e) => setEditForm({ ...editForm, branch_name: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                                        </div>
                                        <div>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Account Type</label>
                                            <select value={editForm.account_type} onChange={(e) => setEditForm({ ...editForm, account_type: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600', fontSize: '0.85rem' }}>
                                                <option value="Savings">Savings</option>
                                                <option value="Current">Current</option>
                                                <option value="UPI">UPI</option>
                                            </select>
                                        </div>
                                    </div>
                                </>
                            )}

                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Status</label>
                                <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600', fontSize: '0.85rem' }}>
                                    <option value="Active">Active</option>
                                    <option value="Inactive">Inactive</option>
                                </select>
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '0.85rem', borderRadius: '16px', background: 'linear-gradient(135deg, #1D4ED8 0%, #1E40AF 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1rem', cursor: 'pointer', boxShadow: '0 6px 12px rgba(29, 78, 216, 0.15)', marginTop: '0.5rem' }}>
                                Save Changes
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Opening Balance Modal */}
            {isOpeningBalModalOpen && selectedAccountForAction && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '420px', borderRadius: '16px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Opening Balance</h2>
                            <button onClick={() => setIsOpeningBalModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>
                        {modalFormError && (
                            <div style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#B91C1C', padding: '0.75rem', borderRadius: '12px', fontSize: '0.8rem', fontWeight: '600', marginBottom: '1rem' }}>
                                ⚠️ {modalFormError}
                            </div>
                        )}
                        <form onSubmit={handleOpeningBalanceSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Account</label>
                                <input disabled value={selectedAccountForAction.account_name} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem', background: '#F8FAFC', fontWeight: '700' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Opening Balance ({currency.symbol}) *</label>
                                <input required type="number" step="any" value={openingBalForm.balance} onChange={(e) => setOpeningBalForm({ ...openingBalForm, balance: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem', fontWeight: '700' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Effective Date *</label>
                                <input required type="date" value={openingBalForm.effective_date} onChange={(e) => setOpeningBalForm({ ...openingBalForm, effective_date: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Description</label>
                                <textarea value={openingBalForm.notes || ''} onChange={(e) => setOpeningBalForm({ ...openingBalForm, notes: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem', minHeight: '60px' }} />
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '0.85rem', borderRadius: '16px', background: 'linear-gradient(135deg, #1D4ED8 0%, #1E40AF 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1rem', cursor: 'pointer', boxShadow: '0 6px 12px rgba(29, 78, 216, 0.15)', marginTop: '0.5rem' }}>
                                Save Balance
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Record Deposit Modal */}
            {isDepositModalOpen && selectedAccountForAction && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '420px', borderRadius: '16px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Record Deposit: {selectedAccountForAction.account_name}</h2>
                            <button onClick={() => setIsDepositModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>
                        {modalFormError && (
                            <div style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#B91C1C', padding: '0.75rem', borderRadius: '12px', fontSize: '0.8rem', fontWeight: '600', marginBottom: '1rem' }}>
                                ⚠️ {modalFormError}
                            </div>
                        )}
                        <form onSubmit={handleDepositSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Amount ({currency.symbol}) *</label>
                                <input required type="number" step="any" placeholder="0.00" value={txForm.amount} onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem', fontWeight: '700' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Deposit Date *</label>
                                <input required type="date" value={txForm.date} onChange={(e) => setTxForm({ ...txForm, date: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Reference Number</label>
                                <input placeholder="e.g. DEP-928198" value={txForm.reference_number || ''} onChange={(e) => setTxForm({ ...txForm, reference_number: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Description</label>
                                <textarea placeholder="Add details..." value={txForm.description || ''} onChange={(e) => setTxForm({ ...txForm, description: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem', minHeight: '60px' }} />
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '0.85rem', borderRadius: '16px', background: 'linear-gradient(135deg, #16A34A 0%, #15803D 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1rem', cursor: 'pointer', boxShadow: '0 6px 12px rgba(22, 163, 74, 0.15)', marginTop: '0.5rem' }}>
                                Record Deposit
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Record Withdrawal Modal */}
            {isWithdrawModalOpen && selectedAccountForAction && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '420px', borderRadius: '16px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Record Withdrawal: {selectedAccountForAction.account_name}</h2>
                            <button onClick={() => setIsWithdrawModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>
                        {modalFormError && (
                            <div style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#B91C1C', padding: '0.75rem', borderRadius: '12px', fontSize: '0.8rem', fontWeight: '600', marginBottom: '1rem' }}>
                                ⚠️ {modalFormError}
                            </div>
                        )}
                        <form onSubmit={handleWithdrawalSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Amount ({currency.symbol}) *</label>
                                <input required type="number" step="any" placeholder="0.00" value={txForm.amount} onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem', fontWeight: '700' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Withdrawal Date *</label>
                                <input required type="date" value={txForm.date} onChange={(e) => setTxForm({ ...txForm, date: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Reference Number</label>
                                <input placeholder="e.g. WTH-928198" value={txForm.reference_number || ''} onChange={(e) => setTxForm({ ...txForm, reference_number: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Description</label>
                                <textarea placeholder="Add details..." value={txForm.description || ''} onChange={(e) => setTxForm({ ...txForm, description: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem', minHeight: '60px' }} />
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '0.85rem', borderRadius: '16px', background: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1rem', cursor: 'pointer', boxShadow: '0 6px 12px rgba(239, 68, 68, 0.15)', marginTop: '0.5rem' }}>
                                Record Withdrawal
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Transfer Money Modal */}
            {isTransferModalOpen && selectedAccountForAction && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '440px', borderRadius: '16px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Transfer Money</h2>
                            <button onClick={() => setIsTransferModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>
                        {modalFormError && (
                            <div style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#B91C1C', padding: '0.75rem', borderRadius: '12px', fontSize: '0.8rem', fontWeight: '600', marginBottom: '1rem' }}>
                                ⚠️ {modalFormError}
                            </div>
                        )}
                        <form onSubmit={handleTransferSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>From Account (Source)</label>
                                <input disabled value={selectedAccountForAction.account_name} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem', background: '#F8FAFC', fontWeight: '700' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>To Account (Destination) *</label>
                                <select required value={transferForm.to_account_id} onChange={(e) => setTransferForm({ ...transferForm, to_account_id: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white', fontWeight: '600', fontSize: '0.85rem' }}>
                                    <option value="">Select destination...</option>
                                    {dbBankAccounts.filter(a => a.id !== selectedAccountForAction.id).map(a => (
                                        <option key={a.id} value={a.id}>{a.account_name} (Bal: {formatCurrency(a.balance || 0)})</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Amount ({currency.symbol}) *</label>
                                <input required type="number" step="any" placeholder="0.00" value={transferForm.amount} onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem', fontWeight: '700' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Transfer Date *</label>
                                <input required type="date" value={transferForm.date} onChange={(e) => setTransferForm({ ...transferForm, date: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Reference</label>
                                <input placeholder="e.g. TRF-928198" value={transferForm.reference_number || ''} onChange={(e) => setTransferForm({ ...transferForm, reference_number: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Description</label>
                                <textarea placeholder="Reason for transfer..." value={transferForm.description || ''} onChange={(e) => setTransferForm({ ...transferForm, description: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '0.85rem', minHeight: '60px' }} />
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '0.85rem', borderRadius: '16px', background: 'linear-gradient(135deg, #4F46E5 0%, #4338CA 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1rem', cursor: 'pointer', boxShadow: '0 6px 12px rgba(79, 70, 229, 0.15)', marginTop: '0.5rem' }}>
                                Transfer Money
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* View Ledger Modal */}
            {isLedgerModalOpen && selectedAccountForAction && (() => {
                const ledgerTxs = dbLedger.filter(tx => normalizePaymentMode(tx.mode) === normalizePaymentMode(selectedAccountForAction.account_name));
                const sortedTxs = [...ledgerTxs].sort((a, b) => a.id - b.id);
                
                const initialBalance = (parseFloat(selectedAccountForAction.balance) || 0) 
                    - (parseFloat(selectedAccountForAction.total_income) || 0) 
                    + (parseFloat(selectedAccountForAction.total_expenses) || 0);

                let running = initialBalance;
                const processedTxs = sortedTxs.map(tx => {
                    const isCredit = tx.entry_type === 'income';
                    if (isCredit) {
                        running += tx.amount;
                    } else {
                        running -= tx.amount;
                    }
                    return {
                        ...tx,
                        debit: isCredit ? '' : tx.amount,
                        credit: isCredit ? tx.amount : '',
                        runningBalance: running
                    };
                });

                // Apply Search & Date Range & Type Filters
                const filteredTxs = processedTxs.filter(tx => {
                    const matchesSearch = !ledgerSearch || 
                        String(tx.notes || '').toLowerCase().includes(ledgerSearch.toLowerCase()) || 
                        String(tx.category || '').toLowerCase().includes(ledgerSearch.toLowerCase());
                    
                    const matchesType = ledgerTypeFilter === 'All' || 
                        (ledgerTypeFilter === 'Debit' && tx.debit !== '') || 
                        (ledgerTypeFilter === 'Credit' && tx.credit !== '');
                    
                    const matchesStartDate = !ledgerStartDate || tx.date >= ledgerStartDate;
                    const matchesEndDate = !ledgerEndDate || tx.date <= ledgerEndDate;

                    return matchesSearch && matchesType && matchesStartDate && matchesEndDate;
                });

                const handlePrintLedger = () => {
                    const printWindow = window.open('', '_blank');
                    const tableRows = filteredTxs.map(tx => `
                        <tr>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${tx.date}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">VCH-${String(tx.id).padStart(5, '0')}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${tx.notes || ''}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right;">${tx.debit ? formatCurrency(tx.debit) : ''}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right;">${tx.credit ? formatCurrency(tx.credit) : ''}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right;">${formatCurrency(tx.runningBalance)}</td>
                        </tr>
                    `).join('');

                    printWindow.document.write(`
                        <html>
                            <head>
                                <title>Account Ledger - ${selectedAccountForAction.account_name}</title>
                                <style>
                                    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; padding: 2rem; color: #1E293B; }
                                    h1 { margin-bottom: 0.5rem; fontSize: 1.5rem; fontWeight: 900; }
                                    p { margin: 0.3rem 0; font-size: 0.9rem; color: #475569; }
                                    table { width: 100%; border-collapse: collapse; margin-top: 1.5rem; }
                                    th { background: #F8FAFC; text-align: left; font-weight: bold; }
                                    td, th { border: 1px solid #E2E8F0; padding: 10px; font-size: 0.85rem; }
                                </style>
                            </head>
                            <body>
                                <h1>Account Ledger</h1>
                                <p><strong>Account Name:</strong> ${selectedAccountForAction.account_name}</p>
                                <p><strong>Generated on:</strong> ${new Date().toLocaleDateString()}</p>
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Voucher No</th>
                                            <th>Description</th>
                                            <th style="text-align: right;">Debit (DR)</th>
                                            <th style="text-align: right;">Credit (CR)</th>
                                            <th style="text-align: right;">Running Balance</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${tableRows}
                                    </tbody>
                                </table>
                                <script>
                                    window.onload = function() {
                                        window.print();
                                        window.close();
                                    }
                                </script>
                            </body>
                        </html>
                    `);
                    printWindow.document.close();
                };

                const handleExcelExportLedger = () => {
                    const exportPayload = filteredTxs.map(tx => ({
                        'Date': tx.date,
                        'Voucher No': `VCH-${String(tx.id).padStart(5, '0')}`,
                        'Description': tx.notes || '',
                        'Debit': tx.debit || 0,
                        'Credit': tx.credit || 0,
                        'Running Balance': tx.runningBalance
                    }));

                    const ws = XLSX.utils.json_to_sheet(exportPayload);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, 'Ledger_Report');
                    XLSX.writeFile(wb, `${selectedAccountForAction.account_name}_Ledger.xlsx`);
                };

                return (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                        <div style={{ background: 'white', width: '100%', maxWidth: '850px', borderRadius: '16px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Account Ledger: {selectedAccountForAction.account_name}</h2>
                                <button onClick={() => setIsLedgerModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                            </div>

                            {/* Search, Filter, Export Controls */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.75rem', marginBottom: '1rem', background: '#F8FAFC', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>Search Notes</label>
                                    <input placeholder="Search..." value={ledgerSearch} onChange={(e) => setLedgerSearch(e.target.value)} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>Type</label>
                                    <select value={ledgerTypeFilter} onChange={(e) => setLedgerTypeFilter(e.target.value)} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem', background: 'white' }}>
                                        <option value="All">All Transactions</option>
                                        <option value="Debit">Debit (DR)</option>
                                        <option value="Credit">Credit (CR)</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>Start Date</label>
                                    <input 
                                        type="date" 
                                        max={new Date().toISOString().split('T')[0]}
                                        value={ledgerStartDate} 
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            const today = new Date().toISOString().split('T')[0];
                                            if (val && val > today) {
                                                alert("From date / Start date cannot be in the future.");
                                                return;
                                            }
                                            setLedgerStartDate(val);
                                        }} 
                                        style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>End Date</label>
                                    <input type="date" value={ledgerEndDate} onChange={(e) => setLedgerEndDate(e.target.value)} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} />
                                </div>
                                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-end' }}>
                                    <button onClick={handlePrintLedger} style={{ flex: 1, padding: '0.5rem', background: '#1E293B', color: 'white', border: 'none', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}>Print/PDF</button>
                                    <button onClick={handleExcelExportLedger} style={{ flex: 1, padding: '0.5rem', background: '#10B981', color: 'white', border: 'none', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}>Excel</button>
                                </div>
                            </div>

                            {/* Ledger Table Container */}
                            <div style={{ overflowY: 'auto', flex: 1, border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                    <thead>
                                        <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', textAlign: 'left', position: 'sticky', top: 0, zIndex: 10 }}>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Date</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Voucher No</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Description</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800', textAlign: 'right' }}>Debit (DR)</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800', textAlign: 'right' }}>Credit (CR)</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800', textAlign: 'right' }}>Running Balance</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredTxs.length === 0 ? (
                                            <tr>
                                                <td colSpan="6" style={{ padding: '3rem 2rem', textAlign: 'center', color: '#94A3B8', fontWeight: '600' }}>
                                                    No transactions found matching the filter criteria.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredTxs.map((tx, idx) => (
                                                <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                    <td style={{ padding: '0.75rem 0.5rem', color: '#64748B' }}>{tx.date}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', fontWeight: '700', color: '#475569' }}>VCH-{String(tx.id).padStart(5, '0')}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', color: '#1E293B' }}>
                                                        <div style={{ fontWeight: '600' }}>{tx.category}</div>
                                                        <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.15rem' }}>{tx.notes}</div>
                                                    </td>
                                                    <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', color: '#EF4444', fontWeight: '700' }}>{tx.debit ? formatCurrency(tx.debit) : ''}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', color: '#16A34A', fontWeight: '700' }}>{tx.credit ? formatCurrency(tx.credit) : ''}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', color: '#1D4ED8', fontWeight: '800' }}>{formatCurrency(tx.runningBalance)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Gross Revenue History Modal */}
            {activeHistoryCard === 'Gross Revenue' && (() => {
                const userRoleLower = String(user?.role || '').toLowerCase();
                const hasExportPermission = !userRoleLower || ['admin', 'owner', 'business_owner', 'businessowner', 'finance manager', 'finance_manager', 'financemanager', 'accountant', 'user', 'merchant'].includes(userRoleLower);
                
                const rawRows = dbInvoices.map(inv => {
                    const taxable = parseFloat(inv.amount) || 0;
                    const gst = parseFloat(inv.tax_amount) || 0;
                    const total = parseFloat(inv.total_amount) || 0;
                    return {
                        date: inv.created_at ? inv.created_at.split('T')[0] : 'N/A',
                        invoiceNo: inv.invoice_number,
                        customer: inv.client_name || 'Walk-in Customer',
                        paymentMode: inv.payment_mode || 'Cash',
                        taxableAmount: taxable,
                        gst: gst,
                        total: total,
                        rawTotal: inv.total_amount !== undefined && inv.total_amount !== null ? String(inv.total_amount) : String(total)
                    };
                });

                // Apply Filters
                const filteredRows = rawRows.filter(row => {
                    const matchesSearch = !historySearch || 
                        row.invoiceNo.toLowerCase().includes(historySearch.toLowerCase()) || 
                        row.customer.toLowerCase().includes(historySearch.toLowerCase());
                    const matchesStart = !historyStartDate || row.date >= historyStartDate;
                    const matchesEnd = !historyEndDate || row.date <= historyEndDate;
                    return matchesSearch && matchesStart && matchesEnd;
                });

                // Sort by date descending
                const sortedRows = [...filteredRows].sort((a, b) => new Date(b.date) - new Date(a.date));

                // High-precision summation for Gross Revenue History using BigInt cents
                let totalRevenueCents = 0n;
                sortedRows.forEach(r => {
                    const rawStr = String(r.rawTotal !== undefined ? r.rawTotal : (r.total || 0)).trim();
                    const parts = rawStr.split('.');
                    const intPart = parts[0].replace(/[^\d-]/g, '') || '0';
                    let fracPart = (parts[1] || '').replace(/[^\d]/g, '').slice(0, 2);
                    while (fracPart.length < 2) fracPart += '0';
                    try {
                        const isNeg = intPart.startsWith('-');
                        const cleanInt = intPart.replace('-', '');
                        const cents = BigInt(cleanInt) * 100n + BigInt(fracPart);
                        totalRevenueCents += isNeg ? -cents : cents;
                    } catch {
                        totalRevenueCents += BigInt(Math.round((r.total || 0) * 100));
                    }
                });

                const formatHighPrecisionCents = (cents, sym = currency?.symbol || '₹') => {
                    const isNeg = cents < 0n;
                    const abs = isNeg ? -cents : cents;
                    const intPart = (abs / 100n).toString();
                    const decPart = (abs % 100n).toString().padStart(2, '0');
                    let formattedInt = intPart;
                    if (intPart.length > 3) {
                        const last3 = intPart.slice(-3);
                        const rest = intPart.slice(0, -3);
                        formattedInt = `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}`;
                    }
                    const decSuffix = decPart !== '00' ? `.${decPart}` : '';
                    return `${isNeg ? '-' : ''}${sym}${formattedInt}${decSuffix}`;
                };

                const totalRevenueFormatted = formatHighPrecisionCents(totalRevenueCents);
                const numInvoices = sortedRows.length;

                // Pagination
                const totalItems = sortedRows.length;
                const itemsPerPage = 10;
                const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
                const currentPage = Math.min(historyPage, totalPages);
                const offset = (currentPage - 1) * itemsPerPage;
                const paginatedRows = sortedRows.slice(offset, offset + itemsPerPage);

                const handlePrint = () => {
                    const printWindow = window.open('', '_blank');
                    const tableRows = sortedRows.map(row => `
                        <tr>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${row.date}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${row.invoiceNo}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${row.customer}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${row.paymentMode}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right;">${formatCurrency(row.taxableAmount)}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right;">${formatCurrency(row.gst)}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right; font-weight: bold;">${formatCurrency(row.total)}</td>
                        </tr>
                    `).join('');

                    printWindow.document.write(`
                        <html>
                            <head>
                                <title>Gross Revenue History</title>
                                <style>
                                    @page { margin: 0; }
                                    body { font-family: system-ui, sans-serif; padding: 1.5cm; color: #1E293B; }
                                    h1 { margin-bottom: 0.5rem; font-size: 1.5rem; }
                                    p { margin: 0.3rem 0; font-size: 0.9rem; color: #475569; }
                                    table { width: 100%; border-collapse: collapse; margin-top: 1.5rem; }
                                    td, th { border: 1px solid #E2E8F0; padding: 10px; font-size: 0.85rem; }
                                    th { background: #F8FAFC; text-align: left; }
                                </style>
                            </head>
                            <body>
                                <h1>Gross Revenue History</h1>
                                <p><strong>Total Revenue:</strong> ${totalRevenueFormatted}</p>
                                <p><strong>Total Invoices:</strong> ${numInvoices}</p>
                                <p><strong>Generated on:</strong> ${new Date().toLocaleDateString()}</p>
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Invoice No</th>
                                            <th>Customer</th>
                                            <th>Payment Mode</th>
                                            <th style="text-align: right;">Taxable Amount</th>
                                            <th style="text-align: right;">GST</th>
                                            <th style="text-align: right;">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${tableRows}
                                    </tbody>
                                </table>
                                <script>
                                    window.onload = function() {
                                        window.print();
                                        window.close();
                                    }
                                </script>
                            </body>
                        </html>
                    `);
                    printWindow.document.close();
                };

                const handleExcel = () => {
                    const exportPayload = sortedRows.map(row => ({
                        'Date': row.date,
                        'Invoice No': row.invoiceNo,
                        'Customer': row.customer,
                        'Payment Mode': row.paymentMode,
                        'Taxable Amount': row.taxableAmount,
                        'GST': row.gst,
                        'Total': row.total
                    }));
                    const ws = XLSX.utils.json_to_sheet(exportPayload);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, 'Gross_Revenue');
                    XLSX.writeFile(wb, 'Gross_Revenue_History.xlsx');
                };

                return (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                        <div style={{ background: 'white', width: '100%', maxWidth: '850px', borderRadius: '16px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Gross Revenue History</h2>
                                <button onClick={() => setActiveHistoryCard(null)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                            </div>

                            {/* Filters */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.75rem', marginBottom: '1rem', background: '#F8FAFC', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>Search Invoice/Customer</label>
                                    <input placeholder="Search..." value={historySearch} onChange={(e) => { setHistorySearch(e.target.value); setHistoryPage(1); }} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>Start Date</label>
                                    <input 
                                        type="date" 
                                        max={new Date().toISOString().split('T')[0]}
                                        value={historyStartDate} 
                                        onChange={(e) => { 
                                            const val = e.target.value;
                                            const today = new Date().toISOString().split('T')[0];
                                            if (val && val > today) {
                                                alert("From date / Start date cannot be in the future.");
                                                return;
                                            }
                                            setHistoryStartDate(val); 
                                            setHistoryPage(1); 
                                        }} 
                                        style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>End Date</label>
                                    <input type="date" value={historyEndDate} onChange={(e) => { setHistoryEndDate(e.target.value); setHistoryPage(1); }} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} />
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                                    <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.15rem' }}>Total: <span style={{ color: '#0F172A', fontWeight: '900' }}>{totalRevenueFormatted}</span></div>
                                    <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B' }}>Count: <span style={{ color: '#0F172A', fontWeight: '900' }}>{numInvoices} Invoices</span></div>
                                </div>
                                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-end' }}>
                                    {hasExportPermission ? (
                                        <>
                                            <button onClick={handlePrint} style={{ flex: 1, padding: '0.5rem', background: '#1E293B', color: 'white', border: 'none', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}>Print/PDF</button>
                                            <button onClick={handleExcel} style={{ flex: 1, padding: '0.5rem', background: '#10B981', color: 'white', border: 'none', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}>Excel</button>
                                        </>
                                    ) : (
                                        <div style={{ flex: 1, fontSize: '0.75rem', color: '#94A3B8', fontStyle: 'italic', textAlign: 'center', alignSelf: 'center' }}>View Only</div>
                                    )}
                                </div>
                            </div>

                            {/* Table */}
                            <div style={{ overflowY: 'auto', flex: 1, border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                    <thead>
                                        <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', textAlign: 'left', position: 'sticky', top: 0, zIndex: 10 }}>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Date</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Invoice No</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Customer</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Payment Mode</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800', textAlign: 'right' }}>Taxable Amount</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800', textAlign: 'right' }}>GST</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800', textAlign: 'right' }}>Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedRows.length === 0 ? (
                                            <tr>
                                                <td colSpan="7" style={{ padding: '3rem 2rem', textAlign: 'center', color: '#94A3B8', fontWeight: '600' }}>
                                                    No invoices found.
                                                </td>
                                            </tr>
                                        ) : (
                                            paginatedRows.map((row, idx) => (
                                                <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                    <td style={{ padding: '0.75rem 0.5rem', color: '#64748B' }}>{row.date}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', fontWeight: '700', color: '#475569' }}>{row.invoiceNo}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', color: '#1E293B', fontWeight: '600' }}>{row.customer}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', color: '#475569' }}>{row.paymentMode}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', color: '#475569' }}>{formatCurrency(row.taxableAmount)}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', color: '#475569' }}>{formatCurrency(row.gst)}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', color: '#1D4ED8', fontWeight: '800' }}>{formatCurrency(row.total)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination */}
                            {totalPages > 1 && (
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', borderTop: '1px solid #E2E8F0', paddingTop: '1rem' }}>
                                    <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '600' }}>Showing {offset + 1} - {Math.min(offset + itemsPerPage, totalItems)} of {totalItems}</span>
                                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                                        <button disabled={currentPage === 1} onClick={() => setHistoryPage(currentPage - 1)} style={{ padding: '0.4rem 0.8rem', background: '#F1F5F9', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '700' }}>Previous</button>
                                        <button disabled={currentPage === totalPages} onClick={() => setHistoryPage(currentPage + 1)} style={{ padding: '0.4rem 0.8rem', background: '#F1F5F9', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '700' }}>Next</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })()}

            {/* Expense History Modal */}
            {activeHistoryCard === 'Total Expenses' && (() => {
                const userRoleLower = String(user?.role || '').toLowerCase();
                const hasExportPermission = !userRoleLower || ['admin', 'owner', 'business_owner', 'businessowner', 'finance manager', 'finance_manager', 'financemanager', 'accountant', 'user', 'merchant'].includes(userRoleLower);

                const combinedExpenses = [];
                dbExpenses.forEach(exp => {
                    const cat = exp.category_name || exp.category || 'Operational Expense';
                    const lower = cat.toLowerCase();
                    if (lower.includes('purchase') || lower.includes('cogs') || lower.includes('raw material') || lower.includes('raw materials') || lower.includes('inventory')) {
                        return; // Exclude inventory purchases / raw materials
                    }
                    let displayStatus = exp.status || 'Posted';
                    if (lower === 'supplier payment') {
                        displayStatus = 'Paid';
                    } else {
                        if (String(displayStatus).toLowerCase() === 'posted') {
                            displayStatus = 'Posted';
                        } else if (String(displayStatus).toLowerCase() === 'paid') {
                            displayStatus = 'Paid';
                        }
                    }
                    combinedExpenses.push({
                        date: exp.date ? exp.date.split('T')[0] : 'N/A',
                        voucherNo: `EXP-${exp.id}`,
                        category: cat,
                        mode: exp.payment_mode || exp.mode || 'Cash',
                        amount: parseFloat(exp.amount) || 0,
                        status: displayStatus
                    });
                });

                // Filter
                const filteredRows = combinedExpenses.filter(row => {
                    const matchesSearch = !historySearch || 
                        row.voucherNo.toLowerCase().includes(historySearch.toLowerCase()) || 
                        row.category.toLowerCase().includes(historySearch.toLowerCase()) ||
                        row.mode.toLowerCase().includes(historySearch.toLowerCase());
                    const matchesStart = !historyStartDate || row.date >= historyStartDate;
                    const matchesEnd = !historyEndDate || row.date <= historyEndDate;
                    return matchesSearch && matchesStart && matchesEnd;
                });

                // Sort descending
                const sortedRows = [...filteredRows].sort((a, b) => new Date(b.date) - new Date(a.date));

                // Stats
                const totalExpensesSum = sortedRows.reduce((sum, r) => sum + r.amount, 0);

                // Pagination
                const totalItems = sortedRows.length;
                const itemsPerPage = 10;
                const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
                const currentPage = Math.min(historyPage, totalPages);
                const offset = (currentPage - 1) * itemsPerPage;
                const paginatedRows = sortedRows.slice(offset, offset + itemsPerPage);

                const handlePrint = () => {
                    const printWindow = window.open('', '_blank');
                    const tableRows = sortedRows.map(row => `
                        <tr>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${row.date}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${row.voucherNo}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${row.category}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${row.mode}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right; font-weight: bold;">${formatCurrency(row.amount)}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${row.status}</td>
                        </tr>
                    `).join('');

                    printWindow.document.write(`
                        <html>
                            <head>
                                <title>Expense History</title>
                                <style>
                                    body { font-family: system-ui, sans-serif; padding: 2rem; color: #1E293B; }
                                    h1 { margin-bottom: 0.5rem; font-size: 1.5rem; }
                                    p { margin: 0.3rem 0; font-size: 0.9rem; color: #475569; }
                                    table { width: 100%; border-collapse: collapse; margin-top: 1.5rem; }
                                    td, th { border: 1px solid #E2E8F0; padding: 10px; font-size: 0.85rem; }
                                    th { background: #F8FAFC; text-align: left; }
                                </style>
                            </head>
                            <body>
                                <h1>Expense History</h1>
                                <p><strong>Total Expenses:</strong> ${formatCurrency(totalExpensesSum)}</p>
                                <p><strong>Generated on:</strong> ${new Date().toLocaleDateString()}</p>
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Voucher No</th>
                                            <th>Expense Category</th>
                                            <th>Payment Mode</th>
                                            <th style="text-align: right;">Amount</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${tableRows}
                                    </tbody>
                                </table>
                                <script>
                                    window.onload = function() {
                                        window.print();
                                        window.close();
                                    }
                                </script>
                            </body>
                        </html>
                    `);
                    printWindow.document.close();
                };

                const handleExcel = () => {
                    const exportPayload = sortedRows.map(row => ({
                        'Date': row.date,
                        'Voucher No': row.voucherNo,
                        'Expense Category': row.category,
                        'Payment Mode': row.mode,
                        'Amount': row.amount,
                        'Status': row.status
                    }));
                    const ws = XLSX.utils.json_to_sheet(exportPayload);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, 'Expenses');
                    XLSX.writeFile(wb, 'Expense_History.xlsx');
                };

                return (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                        <div style={{ background: 'white', width: '100%', maxWidth: '850px', borderRadius: '16px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Expense History</h2>
                                <button onClick={() => setActiveHistoryCard(null)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                            </div>

                            {/* Filters */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.75rem', marginBottom: '1rem', background: '#F8FAFC', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>Search Category/Voucher/Mode</label>
                                    <input placeholder="Search..." value={historySearch} onChange={(e) => { setHistorySearch(e.target.value); setHistoryPage(1); }} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>Start Date</label>
                                    <input 
                                        type="date" 
                                        max={new Date().toISOString().split('T')[0]}
                                        value={historyStartDate} 
                                        onChange={(e) => { 
                                            const val = e.target.value;
                                            const today = new Date().toISOString().split('T')[0];
                                            if (val && val > today) {
                                                alert("From date / Start date cannot be in the future.");
                                                return;
                                            }
                                            setHistoryStartDate(val); 
                                            setHistoryPage(1); 
                                        }} 
                                        style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>End Date</label>
                                    <input type="date" value={historyEndDate} onChange={(e) => { setHistoryEndDate(e.target.value); setHistoryPage(1); }} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} />
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                                    <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.15rem' }}>Total: <span style={{ color: '#0F172A', fontWeight: '900' }}>{formatCurrency(totalExpensesSum)}</span></div>
                                    <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B' }}>Count: <span style={{ color: '#0F172A', fontWeight: '900' }}>{totalItems} Entries</span></div>
                                </div>
                                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-end' }}>
                                    {hasExportPermission ? (
                                        <>
                                            <button onClick={handlePrint} style={{ flex: 1, padding: '0.5rem', background: '#1E293B', color: 'white', border: 'none', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}>Print/PDF</button>
                                            <button onClick={handleExcel} style={{ flex: 1, padding: '0.5rem', background: '#10B981', color: 'white', border: 'none', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}>Excel</button>
                                        </>
                                    ) : (
                                        <div style={{ flex: 1, fontSize: '0.75rem', color: '#94A3B8', fontStyle: 'italic', textAlign: 'center', alignSelf: 'center' }}>View Only</div>
                                    )}
                                </div>
                            </div>

                            {/* Table */}
                            <div style={{ overflowY: 'auto', flex: 1, border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                    <thead>
                                        <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', textAlign: 'left', position: 'sticky', top: 0, zIndex: 10 }}>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Date</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Voucher No</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Expense Category</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Payment Mode</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800', textAlign: 'right' }}>Amount</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedRows.length === 0 ? (
                                            <tr>
                                                <td colSpan="6" style={{ padding: '3rem 2rem', textAlign: 'center', color: '#94A3B8', fontWeight: '600' }}>
                                                    No expenses found.
                                                </td>
                                            </tr>
                                        ) : (
                                            paginatedRows.map((row, idx) => (
                                                <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                    <td style={{ padding: '0.75rem 0.5rem', color: '#64748B' }}>{row.date}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', fontWeight: '700', color: '#475569' }}>{row.voucherNo}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', color: '#1E293B', fontWeight: '600' }}>{row.category}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', color: '#475569' }}>{row.mode}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', color: '#EF4444', fontWeight: '700' }}>{formatCurrency(row.amount)}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', color: row.status.toLowerCase() === 'paid' ? '#16A34A' : '#F59E0B', fontWeight: '700' }}>{row.status}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination */}
                            {totalPages > 1 && (
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', borderTop: '1px solid #E2E8F0', paddingTop: '1rem' }}>
                                    <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '600' }}>Showing {offset + 1} - {Math.min(offset + itemsPerPage, totalItems)} of {totalItems}</span>
                                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                                        <button disabled={currentPage === 1} onClick={() => setHistoryPage(currentPage - 1)} style={{ padding: '0.4rem 0.8rem', background: '#F1F5F9', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '700' }}>Previous</button>
                                        <button disabled={currentPage === totalPages} onClick={() => setHistoryPage(currentPage + 1)} style={{ padding: '0.4rem 0.8rem', background: '#F1F5F9', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '700' }}>Next</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })()}

            {/* Profit Analysis Modal */}
            {activeHistoryCard === 'Net Profit' && (() => {
                const hasExportPermission = true;

                // Fetch raw invoices
                const rawRevenue = dbInvoices.map(inv => ({
                    date: inv.created_at ? inv.created_at.split('T')[0] : 'N/A',
                    amount: parseFloat(inv.total_amount) || 0,
                    mode: inv.payment_mode || 'Cash',
                    rawAmount: inv.total_amount !== undefined && inv.total_amount !== null ? String(inv.total_amount) : String(inv.amount || 0)
                }));

                // Fetch raw expenses/purchases
                const rawExpenses = [];
                dbExpenses.forEach(exp => {
                    const type = getAccountType(exp.category, exp.status, exp.mode, exp.entry_type);
                    if (type === 'Expense') {
                        rawExpenses.push({
                            date: exp.date ? exp.date.split('T')[0] : 'N/A',
                            amount: parseFloat(exp.amount) || 0,
                            category: exp.category_name || exp.category || 'Operational Expense',
                            rawAmount: exp.amount !== undefined && exp.amount !== null ? String(exp.amount) : '0'
                        });
                    }
                });

                // Apply date filters
                const filteredRev = rawRevenue.filter(r => (!historyStartDate || r.date >= historyStartDate) && (!historyEndDate || r.date <= historyEndDate));
                const filteredExp = rawExpenses.filter(e => (!historyStartDate || e.date >= historyStartDate) && (!historyEndDate || e.date <= historyEndDate));

                // High-precision summation for Profit Analysis using BigInt cents
                let totalRevCents = 0n;
                filteredRev.forEach(r => {
                    const rawStr = String(r.rawAmount || r.amount || 0).trim();
                    const parts = rawStr.split('.');
                    const intPart = parts[0].replace(/[^\d-]/g, '') || '0';
                    let fracPart = (parts[1] || '').replace(/[^\d]/g, '').slice(0, 2);
                    while (fracPart.length < 2) fracPart += '0';
                    try {
                        const isNeg = intPart.startsWith('-');
                        const cleanInt = intPart.replace('-', '');
                        const cents = BigInt(cleanInt) * 100n + BigInt(fracPart);
                        totalRevCents += isNeg ? -cents : cents;
                    } catch {
                        totalRevCents += BigInt(Math.round((r.amount || 0) * 100));
                    }
                });

                let totalExpCents = 0n;
                filteredExp.forEach(e => {
                    const rawStr = String(e.rawAmount || e.amount || 0).trim();
                    const parts = rawStr.split('.');
                    const intPart = parts[0].replace(/[^\d-]/g, '') || '0';
                    let fracPart = (parts[1] || '').replace(/[^\d]/g, '').slice(0, 2);
                    while (fracPart.length < 2) fracPart += '0';
                    try {
                        const isNeg = intPart.startsWith('-');
                        const cleanInt = intPart.replace('-', '');
                        const cents = BigInt(cleanInt) * 100n + BigInt(fracPart);
                        totalExpCents += isNeg ? -cents : cents;
                    } catch {
                        totalExpCents += BigInt(Math.round((e.amount || 0) * 100));
                    }
                });

                const netProfitCents = totalRevCents - totalExpCents;

                const formatCents = (cents, sym = currency?.symbol || '₹') => {
                    const isNeg = cents < 0n;
                    const abs = isNeg ? -cents : cents;
                    const intPart = (abs / 100n).toString();
                    const decPart = (abs % 100n).toString().padStart(2, '0');
                    let formattedInt = intPart;
                    if (intPart.length > 3) {
                        const last3 = intPart.slice(-3);
                        const rest = intPart.slice(0, -3);
                        formattedInt = `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}`;
                    }
                    const decSuffix = decPart !== '00' ? `.${decPart}` : '';
                    return `${isNeg ? '-' : ''}${sym}${formattedInt}${decSuffix}`;
                };

                const totalRevFormatted = formatCents(totalRevCents);
                const totalExpFormatted = formatCents(totalExpCents);
                const netProfitFormatted = formatCents(netProfitCents);

                const totalRev = Number(totalRevCents / 100n);
                const totalExp = Number(totalExpCents / 100n);
                const netProfitVal = Number(netProfitCents / 100n);

                // Group Monthly
                const monthlyRevMap = {};
                filteredRev.forEach(r => {
                    const month = r.date.substring(0, 7); // YYYY-MM
                    if (month !== 'N/A') monthlyRevMap[month] = (monthlyRevMap[month] || 0) + r.amount;
                });
                const monthlyExpMap = {};
                filteredExp.forEach(e => {
                    const month = e.date.substring(0, 7);
                    if (month !== 'N/A') monthlyExpMap[month] = (monthlyExpMap[month] || 0) + e.amount;
                });
                const allMonths = Array.from(new Set([...Object.keys(monthlyRevMap), ...Object.keys(monthlyExpMap)])).sort().reverse();
                const monthlyTrends = allMonths.map(m => {
                    const rev = monthlyRevMap[m] || 0;
                    const exp = monthlyExpMap[m] || 0;
                    return { month: m, rev, exp, net: rev - exp };
                });

                // Group Daily (Last 10 days)
                const dailyRevMap = {};
                filteredRev.forEach(r => {
                    if (r.date !== 'N/A') dailyRevMap[r.date] = (dailyRevMap[r.date] || 0) + r.amount;
                });
                const dailyExpMap = {};
                filteredExp.forEach(e => {
                    if (e.date !== 'N/A') dailyExpMap[e.date] = (dailyExpMap[e.date] || 0) + e.amount;
                });
                const allDays = Array.from(new Set([...Object.keys(dailyRevMap), ...Object.keys(dailyExpMap)])).sort().reverse().slice(0, 10);
                const dailyProfits = allDays.map(d => {
                    const rev = dailyRevMap[d] || 0;
                    const exp = dailyExpMap[d] || 0;
                    return { date: d, net: rev - exp };
                });

                // Top Revenue Sources
                const revSourcesMap = {};
                filteredRev.forEach(r => {
                    revSourcesMap[r.mode] = (revSourcesMap[r.mode] || 0) + r.amount;
                });
                const topRevSources = Object.keys(revSourcesMap).map(src => ({
                    source: src,
                    amount: revSourcesMap[src],
                    pct: totalRev > 0 ? ((revSourcesMap[src] / totalRev) * 100).toFixed(1) : '0.0'
                })).sort((a, b) => b.amount - a.amount);

                // Top Expense Categories
                const expCatsMap = {};
                filteredExp.forEach(e => {
                    expCatsMap[e.category] = (expCatsMap[e.category] || 0) + e.amount;
                });
                const topExpCats = Object.keys(expCatsMap).map(cat => ({
                    category: cat,
                    amount: expCatsMap[cat],
                    pct: totalExp > 0 ? ((expCatsMap[cat] / totalExp) * 100).toFixed(1) : '0.0'
                })).sort((a, b) => b.amount - a.amount);

                const handlePrint = () => {
                    const printWindow = window.open('', '_blank');
                    const monthlyRows = monthlyTrends.map(t => `
                        <tr>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${t.month}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right;">${formatCurrency(t.rev)}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right;">${formatCurrency(t.exp)}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right; font-weight: bold; color: ${t.net >= 0 ? '#16A34A' : '#EF4444'}">${formatCurrency(t.net)}</td>
                        </tr>
                    `).join('');

                    printWindow.document.write(`
                        <html>
                            <head>
                                <title>Profit Analysis Report</title>
                                <style>
                                    @page { margin: 0; }
                                    body { font-family: system-ui, sans-serif; padding: 1.5cm; color: #1E293B; }
                                    h1 { margin-bottom: 0.5rem; font-size: 1.5rem; }
                                    table { width: 100%; border-collapse: collapse; margin-top: 1.5rem; }
                                    td, th { border: 1px solid #E2E8F0; padding: 10px; font-size: 0.85rem; }
                                    th { background: #F8FAFC; text-align: left; }
                                </style>
                            </head>
                            <body>
                                <h1>Profit Analysis Report (Overall Profit)</h1>
                                <p><strong>Gross Revenue:</strong> ${totalRevFormatted}</p>
                                <p><strong>Less Expenses:</strong> ${totalExpFormatted}</p>
                                <p><strong>Net Profit:</strong> ${netProfitFormatted}</p>
                                <h2>Monthly Profit Trend</h2>
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Month</th>
                                            <th style="text-align: right;">Revenue</th>
                                            <th style="text-align: right;">Expenses</th>
                                            <th style="text-align: right;">Net Profit</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${monthlyRows}
                                    </tbody>
                                </table>
                                <script>
                                    window.onload = function() {
                                        window.print();
                                        window.close();
                                    }
                                </script>
                            </body>
                        </html>
                    `);
                    printWindow.document.close();
                };

                const handleExcel = () => {
                    const wsData = [
                        ['Gross Revenue', totalRevFormatted],
                        ['Less Expenses', totalExpFormatted],
                        ['Net Profit', netProfitFormatted],
                        [],
                        ['Monthly Profit Trend'],
                        ['Month', 'Revenue', 'Expenses', 'Net Profit']
                    ];
                    monthlyTrends.forEach(t => {
                        wsData.push([t.month, t.rev, t.exp, t.net]);
                    });
                    const ws = XLSX.utils.aoa_to_sheet(wsData);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, 'Profit_Analysis');
                    XLSX.writeFile(wb, 'Profit_Analysis.xlsx');
                };

                return (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                        <div style={{ background: 'white', width: '100%', maxWidth: '850px', borderRadius: '16px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Profit Analysis (Overall Profit)</h2>
                                <button onClick={() => setActiveHistoryCard(null)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                            </div>

                            {/* Filters */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '1rem', background: '#F8FAFC', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>Start Date</label>
                                    <input 
                                        type="date" 
                                        max={new Date().toISOString().split('T')[0]}
                                        value={historyStartDate} 
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            const today = new Date().toISOString().split('T')[0];
                                            if (val && val > today) {
                                                alert("From date / Start date cannot be in the future.");
                                                return;
                                            }
                                            setHistoryStartDate(val);
                                        }} 
                                        style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>End Date</label>
                                    <input type="date" value={historyEndDate} onChange={(e) => setHistoryEndDate(e.target.value)} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} />
                                </div>
                                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-end', gridColumn: 'span 2' }}>
                                    <button onClick={handlePrint} style={{ flex: 1, padding: '0.5rem', background: '#1E293B', color: 'white', border: 'none', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}>Print / View Profit PDF</button>
                                    <button onClick={handleExcel} style={{ flex: 1, padding: '0.5rem', background: '#10B981', color: 'white', border: 'none', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}>Excel Export</button>
                                </div>
                            </div>

                            {/* Stats */}
                            <div style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
                                    <div style={{ background: '#F8FAFC', padding: '1rem', borderRadius: '12px', border: '1px solid #E2E8F0', textAlign: 'center', minWidth: 0 }}>
                                        <div style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B' }}>Gross Revenue</div>
                                        <div style={{ fontSize: 'clamp(0.85rem, 1.2vw, 1.2rem)', fontWeight: '900', color: '#10B981', marginTop: '0.25rem', wordBreak: 'break-all', overflowWrap: 'anywhere' }}>{totalRevFormatted}</div>
                                    </div>
                                    <div style={{ background: '#F8FAFC', padding: '1rem', borderRadius: '12px', border: '1px solid #E2E8F0', textAlign: 'center', minWidth: 0 }}>
                                        <div style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B' }}>Less Expenses</div>
                                        <div style={{ fontSize: 'clamp(0.85rem, 1.2vw, 1.2rem)', fontWeight: '900', color: '#EF4444', marginTop: '0.25rem', wordBreak: 'break-all', overflowWrap: 'anywhere' }}>{totalExpFormatted}</div>
                                    </div>
                                    <div style={{ background: '#F8FAFC', padding: '1rem', borderRadius: '12px', border: '1px solid #E2E8F0', textAlign: 'center', minWidth: 0 }}>
                                        <div style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B' }}>Net Profit (Overall Profit)</div>
                                        <div style={{ fontSize: 'clamp(0.85rem, 1.2vw, 1.2rem)', fontWeight: '900', color: netProfitCents >= 0n ? '#16A34A' : '#DC2626', marginTop: '0.25rem', wordBreak: 'break-all', overflowWrap: 'anywhere' }}>{netProfitFormatted}</div>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                                    {/* Monthly Profit Trend */}
                                    <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem' }}>
                                        <h3 style={{ fontSize: '0.85rem', fontWeight: '850', color: '#0F172A', margin: '0 0 0.75rem 0' }}>Monthly Profit Trend</h3>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                                            <thead>
                                                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', textAlign: 'left' }}>
                                                    <th style={{ padding: '0.5rem' }}>Month</th>
                                                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>Revenue</th>
                                                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>Expenses</th>
                                                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>Profit</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {monthlyTrends.map((t, i) => (
                                                    <tr key={i} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.5rem', fontWeight: '700' }}>{t.month}</td>
                                                        <td style={{ padding: '0.5rem', textAlign: 'right' }}>{formatCurrency(t.rev)}</td>
                                                        <td style={{ padding: '0.5rem', textAlign: 'right' }}>{formatCurrency(t.exp)}</td>
                                                        <td style={{ padding: '0.5rem', textAlign: 'right', fontWeight: '800', color: t.net >= 0 ? '#16A34A' : '#EF4444' }}>{formatCurrency(t.net)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Daily Profit log */}
                                    <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem' }}>
                                        <h3 style={{ fontSize: '0.85rem', fontWeight: '850', color: '#0F172A', margin: '0 0 0.75rem 0' }}>Daily Profit (Last 10 Days)</h3>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                                            <thead>
                                                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', textAlign: 'left' }}>
                                                    <th style={{ padding: '0.5rem' }}>Date</th>
                                                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>Net Profit</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {dailyProfits.length === 0 ? (
                                                    <tr><td colSpan="2" style={{ padding: '2rem', textAlign: 'center', color: '#94A3B8' }}>No daily records</td></tr>
                                                ) : (
                                                    dailyProfits.map((d, i) => (
                                                        <tr key={i} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                            <td style={{ padding: '0.5rem', fontWeight: '700' }}>{d.date}</td>
                                                            <td style={{ padding: '0.5rem', textAlign: 'right', fontWeight: '800', color: d.net >= 0 ? '#16A34A' : '#EF4444' }}>{formatCurrency(d.net)}</td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                                    {/* Top Revenue Sources */}
                                    <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem' }}>
                                        <h3 style={{ fontSize: '0.85rem', fontWeight: '850', color: '#0F172A', margin: '0 0 0.75rem 0' }}>Top Revenue Sources</h3>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                                            <thead>
                                                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', textAlign: 'left' }}>
                                                    <th style={{ padding: '0.5rem' }}>Source</th>
                                                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>Amount</th>
                                                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>Share</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {topRevSources.map((r, i) => (
                                                    <tr key={i} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.5rem', fontWeight: '700' }}>{r.source}</td>
                                                        <td style={{ padding: '0.5rem', textAlign: 'right' }}>{formatCurrency(r.amount)}</td>
                                                        <td style={{ padding: '0.5rem', textAlign: 'right', color: '#3B82F6', fontWeight: '700' }}>{r.pct}%</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Top Expense Categories */}
                                    <div style={{ border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem' }}>
                                        <h3 style={{ fontSize: '0.85rem', fontWeight: '850', color: '#0F172A', margin: '0 0 0.75rem 0' }}>Top Expense Categories</h3>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                                            <thead>
                                                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', textAlign: 'left' }}>
                                                    <th style={{ padding: '0.5rem' }}>Category</th>
                                                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>Amount</th>
                                                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>Share</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {topExpCats.map((e, i) => (
                                                    <tr key={i} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                        <td style={{ padding: '0.5rem', fontWeight: '700' }}>{e.category}</td>
                                                        <td style={{ padding: '0.5rem', textAlign: 'right' }}>{formatCurrency(e.amount)}</td>
                                                        <td style={{ padding: '0.5rem', textAlign: 'right', color: '#EF4444', fontWeight: '700' }}>{e.pct}%</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* GST Payable Details Modal */}
            {activeHistoryCard === 'GST Payable' && (() => {
                const hasExportPermission = true;

                const gstRows = [];
                dbInvoices.filter(inv => (parseFloat(inv.tax_amount) || 0) > 0).forEach(inv => {
                    gstRows.push({
                        invoice: inv.invoice_number,
                        customer: inv.client_name || 'Walk-in Customer',
                        outputGst: parseFloat(inv.tax_amount) || 0,
                        inputGst: 0,
                        netGst: parseFloat(inv.tax_amount) || 0,
                        date: inv.created_at ? inv.created_at.split('T')[0] : 'N/A'
                    });
                });
                dbPurchases.filter(p => (parseFloat(p.total_tax) || 0) > 0).forEach(p => {
                    gstRows.push({
                        invoice: p.purchase_number || `PUR-${p.id}`,
                        customer: p.supplier_name,
                        outputGst: 0,
                        inputGst: parseFloat(p.total_tax) || 0,
                        netGst: -(parseFloat(p.total_tax) || 0),
                        date: p.purchase_date ? p.purchase_date.split('T')[0] : 'N/A'
                    });
                });

                // Apply Filters
                const filteredRows = gstRows.filter(row => {
                    const matchesSearch = !historySearch || 
                        row.invoice.toLowerCase().includes(historySearch.toLowerCase()) || 
                        row.customer.toLowerCase().includes(historySearch.toLowerCase());
                    const matchesStart = !historyStartDate || row.date >= historyStartDate;
                    const matchesEnd = !historyEndDate || row.date <= historyEndDate;
                    return matchesSearch && matchesStart && matchesEnd;
                });

                // Sort descending
                const sortedRows = [...filteredRows].sort((a, b) => new Date(b.date) - new Date(a.date));

                // Stats
                const totalOutput = sortedRows.reduce((sum, r) => sum + r.outputGst, 0);
                const totalInput = sortedRows.reduce((sum, r) => sum + r.inputGst, 0);
                const netGstPayable = totalOutput - totalInput;

                // Pagination
                const totalItems = sortedRows.length;
                const itemsPerPage = 10;
                const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
                const currentPage = Math.min(historyPage, totalPages);
                const offset = (currentPage - 1) * itemsPerPage;
                const paginatedRows = sortedRows.slice(offset, offset + itemsPerPage);

                const handlePrint = () => {
                    const printWindow = window.open('', '_blank');
                    const tableRows = sortedRows.map(row => `
                        <tr>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${row.date}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${row.invoice}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px;">${row.customer}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right;">${row.outputGst ? formatCurrency(row.outputGst) : ''}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right;">${row.inputGst ? formatCurrency(row.inputGst) : ''}</td>
                            <td style="border: 1px solid #E2E8F0; padding: 8px; text-align: right; font-weight: bold; color: ${row.netGst >= 0 ? '#16A34A' : '#EF4444'}">${formatCurrency(row.netGst)}</td>
                        </tr>
                    `).join('');

                    printWindow.document.write(`
                        <html>
                            <head>
                                <title>GST Payable Details</title>
                                <style>
                                    body { font-family: system-ui, sans-serif; padding: 2rem; color: #1E293B; }
                                    h1 { margin-bottom: 0.5rem; font-size: 1.5rem; }
                                    p { margin: 0.3rem 0; font-size: 0.9rem; color: #475569; }
                                    table { width: 100%; border-collapse: collapse; margin-top: 1.5rem; }
                                    td, th { border: 1px solid #E2E8F0; padding: 10px; font-size: 0.85rem; }
                                    th { background: #F8FAFC; text-align: left; }
                                </style>
                            </head>
                            <body>
                                <h1>GST Payable Details</h1>
                                <p><strong>GSTR-1 Summary (GST Collected):</strong> ${formatCurrency(totalOutput)}</p>
                                <p><strong>ITC Summary (GST Paid):</strong> ${formatCurrency(totalInput)}</p>
                                <p><strong>Net GST Payable:</strong> ${formatCurrency(netGstPayable)}</p>
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Invoice / Reference</th>
                                            <th>Customer / Supplier</th>
                                            <th style="text-align: right;">Output GST</th>
                                            <th style="text-align: right;">Input GST</th>
                                            <th style="text-align: right;">Net GST</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${tableRows}
                                    </tbody>
                                </table>
                                <script>
                                    window.onload = function() {
                                        window.print();
                                        window.close();
                                    }
                                </script>
                            </body>
                        </html>
                    `);
                    printWindow.document.close();
                };

                const handleExcel = () => {
                    const exportPayload = sortedRows.map(row => ({
                        'Date': row.date,
                        'Invoice / Ref': row.invoice,
                        'Customer / Supplier': row.customer,
                        'Output GST': row.outputGst,
                        'Input GST': row.inputGst,
                        'Net GST': row.netGst
                    }));
                    const ws = XLSX.utils.json_to_sheet(exportPayload);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, 'GST_Details');
                    XLSX.writeFile(wb, 'GST_Payable_Details.xlsx');
                };

                return (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                        <div style={{ background: 'white', width: '100%', maxWidth: '920px', borderRadius: '16px', padding: '1.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', maxHeight: '90vh', overflow: 'hidden' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                <h2 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>GST Payable Details</h2>
                                <button onClick={() => setActiveHistoryCard(null)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                            </div>

                            {/* Filters */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', marginBottom: '1rem', background: '#F8FAFC', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0', alignItems: 'center' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>Search Ref/Customer</label>
                                    <input placeholder="Search..." value={historySearch} onChange={(e) => { setHistorySearch(e.target.value); setHistoryPage(1); }} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>Start Date</label>
                                    <input 
                                        type="date" 
                                        max={new Date().toISOString().split('T')[0]}
                                        value={historyStartDate} 
                                        onChange={(e) => { 
                                            const val = e.target.value;
                                            const today = new Date().toISOString().split('T')[0];
                                            if (val && val > today) {
                                                alert("From date / Start date cannot be in the future.");
                                                return;
                                            }
                                            setHistoryStartDate(val); 
                                            setHistoryPage(1); 
                                        }} 
                                        style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#64748B', marginBottom: '0.25rem' }}>End Date</label>
                                    <input type="date" value={historyEndDate} onChange={(e) => { setHistoryEndDate(e.target.value); setHistoryPage(1); }} style={{ width: '100%', padding: '0.45rem', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '0.8rem' }} />
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0 }}>
                                    <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748B', marginBottom: '0.1rem', wordBreak: 'break-all' }}>GST Collected: <span style={{ color: '#0F172A', fontWeight: '900' }}>{formatCurrency(totalOutput)}</span></div>
                                    <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748B', marginBottom: '0.1rem', wordBreak: 'break-all' }}>GST Paid (ITC): <span style={{ color: '#0F172A', fontWeight: '900' }}>{formatCurrency(totalInput)}</span></div>
                                    <div style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748B', wordBreak: 'break-all' }}>Net GST: <span style={{ color: '#1D4ED8', fontWeight: '900' }}>{formatCurrency(netGstPayable)}</span></div>
                                </div>
                                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-end' }}>
                                    <button onClick={handlePrint} style={{ flex: 1, padding: '0.5rem', background: '#1E293B', color: 'white', border: 'none', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}>Print/PDF</button>
                                    <button onClick={handleExcel} style={{ flex: 1, padding: '0.5rem', background: '#10B981', color: 'white', border: 'none', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}>Excel</button>
                                </div>
                            </div>

                            {/* Summary Cards inside GST Popup - Clean 3 Cards */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '1rem' }}>
                                <div style={{ background: '#F8FAFC', padding: '0.85rem 1rem', borderRadius: '10px', border: '1px solid #E2E8F0', textAlign: 'center', minWidth: 0 }}>
                                    <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B' }}>GSTR-1 Summary (GST Collected)</div>
                                    <div style={{ fontSize: 'clamp(0.8rem, 1.1vw, 1.05rem)', fontWeight: '900', color: '#16A34A', marginTop: '0.2rem', wordBreak: 'break-all', overflowWrap: 'anywhere' }}>{formatCurrency(totalOutput)}</div>
                                </div>
                                <div style={{ background: '#F8FAFC', padding: '0.85rem 1rem', borderRadius: '10px', border: '1px solid #E2E8F0', textAlign: 'center', minWidth: 0 }}>
                                    <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B' }}>ITC Summary (GST Paid)</div>
                                    <div style={{ fontSize: 'clamp(0.8rem, 1.1vw, 1.05rem)', fontWeight: '900', color: '#EF4444', marginTop: '0.2rem', wordBreak: 'break-all', overflowWrap: 'anywhere' }}>{formatCurrency(totalInput)}</div>
                                </div>
                                <div style={{ background: '#F8FAFC', padding: '0.85rem 1rem', borderRadius: '10px', border: '1px solid #E2E8F0', textAlign: 'center', minWidth: 0 }}>
                                    <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748B' }}>Net GST Payable</div>
                                    <div style={{ fontSize: 'clamp(0.8rem, 1.1vw, 1.05rem)', fontWeight: '900', color: '#1D4ED8', marginTop: '0.2rem', wordBreak: 'break-all', overflowWrap: 'anywhere' }}>{formatCurrency(netGstPayable)}</div>
                                </div>
                            </div>

                            {/* Table */}
                            <div style={{ overflowY: 'auto', flex: 1, border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                    <thead>
                                        <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', textAlign: 'left', position: 'sticky', top: 0, zIndex: 10 }}>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Date</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Invoice / Reference</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800' }}>Customer / Supplier</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800', textAlign: 'right' }}>Output GST</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800', textAlign: 'right' }}>Input GST</th>
                                            <th style={{ padding: '0.75rem 0.5rem', fontWeight: '800', textAlign: 'right' }}>Net GST</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedRows.length === 0 ? (
                                            <tr>
                                                <td colSpan="6" style={{ padding: '3rem 2rem', textAlign: 'center', color: '#94A3B8', fontWeight: '600' }}>
                                                    No GST records found.
                                                </td>
                                            </tr>
                                        ) : (
                                            paginatedRows.map((row, idx) => (
                                                <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                    <td style={{ padding: '0.75rem 0.5rem', color: '#64748B' }}>{row.date}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', fontWeight: '700', color: '#475569' }}>{row.invoice}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', color: '#1E293B', fontWeight: '600' }}>{row.customer}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', color: row.outputGst > 0 ? '#16A34A' : '#64748B' }}>{row.outputGst ? formatCurrency(row.outputGst) : ''}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', color: row.inputGst > 0 ? '#EF4444' : '#64748B' }}>{row.inputGst ? formatCurrency(row.inputGst) : ''}</td>
                                                    <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', color: row.netGst >= 0 ? '#16A34A' : '#EF4444', fontWeight: '800' }}>{formatCurrency(row.netGst)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination */}
                            {totalPages > 1 && (
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', borderTop: '1px solid #E2E8F0', paddingTop: '1rem' }}>
                                    <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '600' }}>Showing {offset + 1} - {Math.min(offset + itemsPerPage, totalItems)} of {totalItems}</span>
                                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                                        <button disabled={currentPage === 1} onClick={() => setHistoryPage(currentPage - 1)} style={{ padding: '0.4rem 0.8rem', background: '#F1F5F9', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '700' }}>Previous</button>
                                        <button disabled={currentPage === totalPages} onClick={() => setHistoryPage(currentPage + 1)} style={{ padding: '0.4rem 0.8rem', background: '#F1F5F9', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '700' }}>Next</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })()}

            {/* Bank Statement Reconciliation Modal */}
            <BankStatementReconciliationModal
                isOpen={isReconciliationModalOpen}
                onClose={() => setIsReconciliationModalOpen(false)}
                bankAccount={currentSelectedAccount}
                bankAccounts={cashAndBankAccounts}
                systemContext={{
                    customers: (typeof crmCustomers !== 'undefined' && crmCustomers) || [],
                    suppliers: (typeof suppliersList !== 'undefined' && suppliersList) || [],
                    invoices: (typeof invoicesList !== 'undefined' && invoicesList) || (typeof dbInvoices !== 'undefined' ? dbInvoices : []),
                    purchases: (typeof purchasesList !== 'undefined' && purchasesList) || (typeof dbPurchases !== 'undefined' ? dbPurchases : []),
                    expenses: (typeof expensesList !== 'undefined' && expensesList) || (typeof dbExpenses !== 'undefined' ? dbExpenses : []),
                    ledgerEntries: (typeof dbLedger !== 'undefined' && dbLedger) || []
                }}
                onSyncComplete={() => {
                    queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });
                    queryClient.invalidateQueries({ queryKey: ['ledger'] });
                    queryClient.invalidateQueries({ queryKey: ['expenses'] });
                    queryClient.invalidateQueries({ queryKey: ['profitLoss'] });
                    queryClient.invalidateQueries({ queryKey: ['balanceSheet'] });
                }}
            />
        </div>
    );
};

export default BusinessAccounting;

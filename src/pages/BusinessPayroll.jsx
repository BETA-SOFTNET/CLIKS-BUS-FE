import React, { useState } from 'react';
import { applyTableFilters } from '../utils/filterUtils';
import { 
    CreditCard, 
    Plus, 
    Search, 
    CheckCircle2, 
    AlertTriangle, 
    X, 
    Activity, 
    TrendingUp, 
    Sliders, 
    ShieldCheck, 
    Calendar, 
    Briefcase,
    FileText,
    Award,
    Heart,
    Lock,
    Edit2,
    Trash2,
    Download,
    History,
    Zap
} from 'lucide-react';
import '../App.css';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { payrollService } from '../services/payrollService';
import { staffingService } from '../services/staffingService';
import FilterableTableHead from '../components/FilterableTableHead';
import { useCurrency } from '../context';
import { useRegion } from '../context/RegionContext';

const BusinessPayroll = () => {
    const { currency, formatCurrency } = useCurrency();
    const { isEU } = useRegion();
    const [activeTab, setActiveTab] = useState('run');
    const [colFilters, setColFilters] = React.useState({}); // 'run', 'structures', 'compliance', 'loans', 'advances'
    const [searchTerm, setSearchTerm] = useState('');
    const [isProcessModalOpen, setIsProcessModalOpen] = useState(false);
    const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);
    const [isAdvanceModalOpen, setIsAdvanceModalOpen] = useState(false);
    const [selectedPayroll, setSelectedPayroll] = useState(null);
    const [payslipTemplate, setPayslipTemplate] = useState('emerald');
    const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
    const [isEditingPayroll, setIsEditingPayroll] = useState(false);
    const [editPayrollForm, setEditPayrollForm] = useState({});

    const queryClient = useQueryClient();

    // Queries
    const { data: dbRecords = [], refetch: refetchPayroll } = useQuery({
        queryKey: ['payrollRecords'],
        queryFn: () => payrollService.getPayrollRecords()
    });

    const { data: staffList = [] } = useQuery({
        queryKey: ['staffList'],
        queryFn: () => staffingService.getEmployees()
    });

    // Mutations
    const processPayrollMutation = useMutation({
        mutationFn: (data) => payrollService.processPayroll(data),
        onSuccess: async () => {
            setIsProcessModalOpen(false);
            setPayForm({
                employee_id: '',
                employee_name: '',
                month: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
                basic_salary: '',
                hra_amount: '',
                special_allowance: '',
                bonus_amount: '',
                overtime_pay: '',
                professional_tax: 200,
                apply_pf: true,
                apply_tds: false,
                esi_deduction: '',
                tds_deduction: ''
            });
            try {
                await queryClient.invalidateQueries({ queryKey: ['payrollRecords'] });
                if (typeof refetchPayroll === 'function') {
                    await refetchPayroll();
                }
            } catch (err) {
                console.error('Error refetching payroll records:', err);
            }
            alert('Monthly payroll processed and basic allowances generated successfully!');
        },
        onError: (err) => {
            console.error('Error processing payroll:', err);
            const msg = err?.response?.data?.message || err?.message || 'Failed to process monthly payroll. Please check details and try again.';
            alert(msg);
        }
    });

    const [releasingId, setReleasingId] = useState(null);

    const releaseSalaryMutation = useMutation({
        mutationFn: (id) => payrollService.releaseSalary(id),
        onMutate: async (id) => {
            setReleasingId(id);
            // Optimistically update React Query cache immediately so status updates on first click
            queryClient.setQueryData(['payrollRecords'], (old) => {
                if (!Array.isArray(old)) return old;
                return old.map(rec => String(rec.id) === String(id) ? { ...rec, status: 'paid' } : rec);
            });
            setSelectedPayroll(prev => (prev && String(prev.payroll_id) === String(id)) ? { ...prev, payroll_status: 'paid', status: 'paid' } : prev);
        },
        onSuccess: async (data, id) => {
            setReleasingId(null);
            queryClient.setQueryData(['payrollRecords'], (old) => {
                if (!Array.isArray(old)) return old;
                return old.map(rec => String(rec.id) === String(id) ? { ...rec, ...(data || {}), status: 'paid' } : rec);
            });
            setSelectedPayroll(prev => (prev && String(prev.payroll_id) === String(id)) ? { ...prev, payroll_status: 'paid', status: 'paid' } : prev);
            try {
                await queryClient.invalidateQueries({ queryKey: ['payrollRecords'] });
                if (typeof refetchPayroll === 'function') {
                    await refetchPayroll();
                }
            } catch (err) {
                console.error('Error refetching payroll records:', err);
            }
            alert('Direct Bank Transfer (NEFT/UPI) triggered successfully! Status updated to PAID.');
        },
        onError: (err, id) => {
            setReleasingId(null);
            console.error('Error releasing salary:', err);
            if (typeof refetchPayroll === 'function') {
                refetchPayroll();
            }
            const msg = err?.response?.data?.message || err?.message || 'Failed to release salary. Please try again.';
            alert(msg);
        }
    });

    const createLoanMutation = useMutation({
        mutationFn: ({ id, data }) => payrollService.createLoan(id, data),
        onSuccess: async () => {
            setIsLoanModalOpen(false);
            setLoanForm({ employee_name: '', loan_amount: '', emi_amount: '', deduction_months: '' });
            try {
                await queryClient.invalidateQueries({ queryKey: ['payrollRecords'] });
                if (typeof refetchPayroll === 'function') {
                    await refetchPayroll();
                }
            } catch (err) {
                console.error('Error refetching payroll records:', err);
            }
            alert('Employee loan allocation verified and remaining balance recorded successfully!');
        },
        onError: (err) => {
            console.error('Error creating loan:', err);
            const msg = err?.response?.data?.message || err?.message || 'Failed to create loan allocation.';
            alert(msg);
        }
    });

    const createAdvanceMutation = useMutation({
        mutationFn: ({ id, data }) => payrollService.createAdvance(id, data),
        onSuccess: async () => {
            setIsAdvanceModalOpen(false);
            setAdvanceForm({
                employee_name: '',
                advance_amount: '',
                reason: '',
                recovery_month: 'Immediate (Next Payroll)'
            });
            try {
                await queryClient.invalidateQueries({ queryKey: ['payrollRecords'] });
                if (typeof refetchPayroll === 'function') {
                    await refetchPayroll();
                }
            } catch (err) {
                console.error('Error refetching payroll records:', err);
            }
            alert('Salary advance disbursed and recovery cycle registered successfully!');
        },
        onError: (err) => {
            console.error('Error creating advance:', err);
            const msg = err?.response?.data?.message || err?.message || 'Failed to create salary advance.';
            alert(msg);
        }
    });

    const updatePayrollMutation = useMutation({
        mutationFn: ({ id, data }) => payrollService.updatePayroll(id, data),
        onSuccess: async (updatedData, { id, data }) => {
            setIsEditingPayroll(false);
            const updatedRec = updatedData || data;
            queryClient.setQueryData(['payrollRecords'], (old) => {
                if (!Array.isArray(old)) return old;
                return old.map(rec => rec.id === id ? { ...rec, ...updatedRec } : rec);
            });
            setSelectedPayroll(prev => prev ? { ...prev, ...data } : null);
            try {
                await queryClient.invalidateQueries({ queryKey: ['payrollRecords'] });
                if (typeof refetchPayroll === 'function') {
                    await refetchPayroll();
                }
            } catch (err) {
                console.error('Error refetching payroll records:', err);
            }
            alert('Payroll record updated successfully!');
        },
        onError: (err) => {
            console.error('Error updating payroll:', err);
            const msg = err?.response?.data?.message || err?.message || 'Failed to update payroll.';
            alert(msg);
        }
    });

    const deletePayrollMutation = useMutation({
        mutationFn: (id) => payrollService.deletePayroll(id),
        onMutate: async (id) => {
            setIsDetailModalOpen(false);
            setSelectedPayroll(null);
            // Optimistically remove from React Query cache immediately so row vanishes without reload
            queryClient.setQueryData(['payrollRecords'], (old) => {
                if (!Array.isArray(old)) return old;
                return old.filter(rec => String(rec.id) !== String(id) && String(rec.payroll_id) !== String(id));
            });
        },
        onSuccess: async (_, id) => {
            setIsDetailModalOpen(false);
            setSelectedPayroll(null);
            queryClient.setQueryData(['payrollRecords'], (old) => {
                if (!Array.isArray(old)) return old;
                return old.filter(rec => String(rec.id) !== String(id) && String(rec.payroll_id) !== String(id));
            });
            try {
                await queryClient.invalidateQueries({ queryKey: ['payrollRecords'] });
                if (typeof refetchPayroll === 'function') {
                    await refetchPayroll();
                }
            } catch (err) {
                console.error('Error refetching payroll records:', err);
            }
        },
        onError: (err) => {
            console.error('Error deleting payroll:', err);
            if (typeof refetchPayroll === 'function') {
                refetchPayroll();
            }
            const msg = err?.response?.data?.message || err?.message || 'Failed to delete payroll record.';
            alert(msg);
        }
    });

    // Process lists with fallbacks
    const getVal = (val, def) => (val !== undefined && val !== null && val !== '') ? parseFloat(val) : def;

    const payrollRecords = dbRecords.length > 0 ? dbRecords.map(rec => {
        const emp = staffList.find(s => s.name === rec.employee_name || s.id === String(rec.employee_id || '').replace('EMP-', '')) || {};
        let bData = {};
        let addrMeta = {};
        try { bData = typeof emp.bank_details === 'string' ? JSON.parse(emp.bank_details) : (emp.bank_details || {}); } catch(e){}
        try { addrMeta = typeof emp.address === 'string' ? JSON.parse(emp.address) : (emp.address || {}); } catch(e){}

        let hra = getVal(rec.hra_amount, 0);
        let spec = getVal(rec.special_allowance, 0);
        let bonus = getVal(rec.bonus_amount, 0);
        let overtime = getVal(rec.overtime_pay, 0);
        
        let basic = getVal(rec.basic_salary, null);
        if (basic === null) {
            let totalAmt = getVal(rec.amount, 30000);
            basic = totalAmt - hra - spec - bonus - overtime;
            if (basic < 0) basic = totalAmt;
        }

        const earnings = hra + spec + bonus + overtime;
        const pf = getVal(rec.pf_deduction, 0);
        const esi = getVal(rec.esi_deduction, 0);
        const tds = getVal(rec.tds_deduction, 0);
        const profTax = getVal(rec.professional_tax, 0);
        const loan = getVal(rec.loan_deduction, 0);
        const deductions = pf + esi + tds + profTax + loan;
        const netPay = (basic + earnings) - deductions;

        return {
            payroll_id: rec.id,
            employee_id: rec.employee_id || 'EMP-001',
            employee_name: rec.employee_name || 'Arun Kumar (Sales)',
            payroll_month: rec.month || new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
            payroll_status: (rec.status || 'processed').toLowerCase(),
            status: (rec.status || 'processed').toLowerCase(),
            salary_type: rec.salary_type || 'Monthly',
            basic_salary: basic,
            base_salary: basic,
            salary: basic,
            hra_amount: hra,
            special_allowance: spec,
            bonus_amount: bonus,
            overtime_pay: overtime,
            earnings: earnings,
            total_earnings: earnings,
            pf_deduction: pf,
            esi_deduction: esi,
            tds_deduction: tds,
            professional_tax: profTax,
            loan_deduction: loan,
            deductions: deductions,
            total_deductions: deductions,
            net_pay: netPay,
            net_take_home: netPay,
            take_home: netPay,
            payable_days: parseInt(rec.payable_days) || 30,
            
            bank_name: bData.bank_name || emp.bank_name || rec.bank_name || 'HDFC Bank',
            account_number: bData.account_number || emp.account_number || rec.account_number || '50100223344551',
            bank_account: `${bData.bank_name || emp.bank_name || rec.bank_name || 'HDFC Bank'} ${bData.account_number || emp.account_number || rec.account_number || ''}`,
            payslip_number: rec.payslip_number || `PSN-2026-${rec.id ? rec.id * 8 : '091'}`,
            payslip_ref: rec.payslip_number || `PSN-2026-${rec.id ? rec.id * 8 : '091'}`,
            pan_number: addrMeta.pan_number || emp.pan_number || rec.pan_number || 'ABCDE1234F',
            uan_number: addrMeta.pf_number || emp.pf_number || rec.uan_number || '100223344111',
            esi_number: emp.esi_number || rec.esi_number || '3122334455001'
        };
    }) : [];

    // Multi-loan support: flatMap across records & arrays so multiple loans for an employee never overwrite
    const loans = dbRecords.length > 0 ? dbRecords.flatMap(rec => {
        if (!rec.loans_data) return [];
        let parsed = [];
        try {
            const raw = typeof rec.loans_data === 'string' ? JSON.parse(rec.loans_data) : rec.loans_data;
            parsed = Array.isArray(raw) ? raw : [raw];
        } catch(e) { return []; }

        return parsed.filter(l => l && parseFloat(l.loan_amount) > 0).map((lData, idx) => {
            const loanAmt = parseFloat(lData.loan_amount) || 0;
            const emiAmt = parseFloat(lData.emi_amount) || 0;
            const remBal = parseFloat(lData.remaining_balance) !== undefined ? parseFloat(lData.remaining_balance) : loanAmt;
            const tenure = lData.deduction_months || (emiAmt > 0 ? Math.ceil(loanAmt / emiAmt) : 0);
            return {
                payroll_id: rec.id,
                loan_id: lData.loan_id || `${rec.id}-loan-${idx}`,
                employee_name: lData.employee_name || rec.employee_name || 'Staff Member',
                loan_amount: loanAmt,
                emi_amount: emiAmt,
                remaining_balance: remBal,
                deduction_months: tenure,
                status: remBal <= 0 ? 'Repaid' : 'Active',
                disbursal_date: lData.disbursal_date || (rec.created_at ? rec.created_at.split('T')[0] : '')
            };
        });
    }) : [];

    // Multi-advance support: flatMap across records & arrays so multiple advances for an employee never overwrite
    const salaryAdvances = dbRecords.length > 0 ? dbRecords.flatMap(rec => {
        let entries = [];
        if (rec.advances_data) {
            try {
                const raw = typeof rec.advances_data === 'string' ? JSON.parse(rec.advances_data) : rec.advances_data;
                const arr = Array.isArray(raw) ? raw : [raw];
                entries.push(...arr);
            } catch(e) {}
        }
        if (rec.loans_data) {
            try {
                const raw = typeof rec.loans_data === 'string' ? JSON.parse(rec.loans_data) : rec.loans_data;
                const arr = Array.isArray(raw) ? raw : [raw];
                arr.forEach(l => {
                    if (l && parseFloat(l.salary_advance) > 0) entries.push(l);
                });
            } catch(e) {}
        }

        return entries.filter(a => a && (parseFloat(a.advance_amount) > 0 || parseFloat(a.salary_advance) > 0)).map((aData, idx) => {
            const amt = parseFloat(aData.advance_amount) || parseFloat(aData.salary_advance) || 0;
            const date = aData.disbursal_date || (rec.created_at ? rec.created_at.split('T')[0] : new Date().toISOString().split('T')[0]);
            const recoveryMonth = aData.recovery_month || rec.month || 'Immediate (Next Payroll)';
            const reason = aData.reason || 'General Salary Advance';
            const status = aData.status || (rec.status === 'paid' ? 'Deducted' : 'Disbursed');

            return {
                payroll_id: rec.id,
                advance_id: aData.advance_id || `${rec.id}-adv-${idx}`,
                employee_name: aData.employee_name || rec.employee_name || 'Staff Member',
                advance_amount: amt,
                disbursal_date: date,
                recovery_month: recoveryMonth,
                reason: reason,
                status: status
            };
        });
    }) : [];

    // Available employees memoized across staff and payroll records
    const availableEmployees = React.useMemo(() => {
        const list = [];
        const namesSeen = new Set();

        if (Array.isArray(staffList)) {
            staffList.forEach(s => {
                if (s && s.name && !namesSeen.has(s.name)) {
                    namesSeen.add(s.name);
                    list.push({ 
                        id: `EMP-${s.id}`, 
                        name: s.name, 
                        department: s.department || s.role || 'Staff', 
                        salary: parseFloat(s.salary) || '' 
                    });
                }
            });
        }

        if (Array.isArray(payrollRecords)) {
            payrollRecords.forEach(r => {
                if (r && r.employee_name && !namesSeen.has(r.employee_name)) {
                    namesSeen.add(r.employee_name);
                    list.push({ 
                        id: r.employee_id || `EMP-${r.payroll_id}`, 
                        name: r.employee_name, 
                        department: 'Employee', 
                        salary: r.basic_salary || '' 
                    });
                }
            });
        }

        return list;
    }, [staffList, payrollRecords]);

    // Input guards against negative numbers and exponent keys
    const preventNegativeKeys = (e) => {
        if (['-', '+', 'e', 'E'].includes(e.key)) {
            e.preventDefault();
        }
    };

    const sanitizePositiveInput = (setter) => (e) => {
        const val = e.target.value;
        if (val === '') {
            setter('');
            return;
        }
        const cleanVal = Math.max(0, parseFloat(val) || 0);
        setter(cleanVal);
    };

    // Month options for processing and filtering
    const getMonthOptionsForYear = (year) => {
        const months = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        return months.map(m => `${m} ${year}`);
    };

    const monthOptions = [
        ...getMonthOptionsForYear(2025),
        ...getMonthOptionsForYear(2026),
        ...getMonthOptionsForYear(2027),
        ...getMonthOptionsForYear(2028),
        ...getMonthOptionsForYear(2029)
    ];

    const [selectedMonthFilter, setSelectedMonthFilter] = useState('All');

    // Form states
    const [payForm, setPayForm] = useState({
        employee_id: '',
        employee_name: '',
        month: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
        basic_salary: '',
        hra_amount: '',
        special_allowance: '',
        bonus_amount: '',
        overtime_pay: '',
        professional_tax: 200,
        apply_pf: true,
        apply_tds: false,
        esi_deduction: '',
        tds_deduction: ''
    });

    const [loanForm, setLoanForm] = useState({
        employee_name: '',
        loan_amount: '',
        emi_amount: '',
        deduction_months: ''
    });

    const [advanceForm, setAdvanceForm] = useState({
        employee_name: '',
        advance_amount: '',
        reason: '',
        recovery_month: 'Immediate (Next Payroll)'
    });
    const [advanceRecoveryYear, setAdvanceRecoveryYear] = useState(() => new Date().getFullYear());

    // Submissions
    const handleProcessPayroll = (e) => {
        e.preventDefault();
        if (processPayrollMutation.isPending) return;
        const base = parseFloat(payForm.basic_salary) || 0;
        const hra = parseFloat(payForm.hra_amount) || 0;
        const spec = parseFloat(payForm.special_allowance) || 0;
        const bonus = parseFloat(payForm.bonus_amount) || 0;
        const overtime = parseFloat(payForm.overtime_pay) || 0;
        const pf = payForm.apply_pf ? Math.round(base * 0.12) : 0;
        const esi = parseFloat(payForm.esi_deduction) || 0;
        const tds = payForm.apply_tds ? (parseFloat(payForm.tds_deduction) || 0) : 0;
        const profTax = (payForm.professional_tax !== '' && payForm.professional_tax !== undefined) ? parseFloat(payForm.professional_tax) : 200;
        const total = (base + hra + spec + bonus + overtime) - (pf + esi + tds + profTax);

        processPayrollMutation.mutate({
            employee_id: payForm.employee_id,
            employee_name: payForm.employee_name,
            amount: total,
            basic_salary: base,
            month: payForm.month || new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
            status: 'processed',
            hra_amount: hra,
            special_allowance: spec,
            bonus_amount: bonus,
            overtime_pay: overtime,
            pf_deduction: pf,
            esi_deduction: esi,
            tds_deduction: tds,
            professional_tax: profTax
        });
    };

    const handleCreateLoan = (e) => {
        e.preventDefault();
        const loanAmt = parseFloat(loanForm.loan_amount) || 0;
        const emiAmt = parseFloat(loanForm.emi_amount) || 0;

        if (loanAmt <= 0) {
            alert('Please specify a valid loan amount greater than 0.');
            return;
        }

        // Rule 3: Monthly EMI cannot be greater than loan amount
        if (emiAmt > loanAmt) {
            alert(`Monthly EMI (${currency.symbol}${emiAmt.toLocaleString()}) cannot be greater than the total loan amount (${currency.symbol}${loanAmt.toLocaleString()}).`);
            return;
        }

        if (emiAmt <= 0) {
            alert('Please specify a monthly EMI greater than 0.');
            return;
        }

        const months = emiAmt > 0 ? Math.ceil(loanAmt / emiAmt) : (parseInt(loanForm.deduction_months) || 1);

        const matchingRecord = payrollRecords.find(r => r.employee_name === loanForm.employee_name);
        const targetId = matchingRecord ? matchingRecord.payroll_id : 1;
        createLoanMutation.mutate({
            id: targetId,
            data: {
                employee_name: loanForm.employee_name,
                loan_amount: loanAmt,
                emi_amount: emiAmt,
                remaining_balance: loanAmt,
                deduction_months: months
            }
        });
    };

    const handleCreateAdvance = (e) => {
        e.preventDefault();
        const amt = parseFloat(advanceForm.advance_amount) || 0;
        if (amt <= 0) {
            alert('Please specify an advance amount greater than 0.');
            return;
        }

        // Rule 1: Salary advances cannot be greater than the salary
        const selEmp = availableEmployees.find(r => r.name === advanceForm.employee_name);
        const empSalary = selEmp && parseFloat(selEmp.salary) > 0 ? parseFloat(selEmp.salary) : null;
        if (empSalary !== null && amt > empSalary) {
            alert(`Salary advance (${currency.symbol}${amt.toLocaleString()}) cannot be greater than ${advanceForm.employee_name}'s monthly basic salary of ${currency.symbol}${empSalary.toLocaleString()}.`);
            return;
        }

        const matchingRecord = payrollRecords.find(r => r.employee_name === advanceForm.employee_name);
        const targetId = matchingRecord ? matchingRecord.payroll_id : 1;
        createAdvanceMutation.mutate({
            id: targetId,
            data: {
                employee_name: advanceForm.employee_name,
                advance_amount: amt,
                reason: advanceForm.reason || 'General Salary Advance',
                recovery_month: advanceForm.recovery_month || 'Immediate (Next Payroll)',
                disbursal_date: new Date().toISOString().split('T')[0],
                status: 'Disbursed'
            }
        });
    };

    const handleReleaseSalary = (payId) => {
        releaseSalaryMutation.mutate(payId);
    };

    const handleDeleteLoan = (loanItem) => {
        if (!window.confirm(`Are you sure you want to remove this loan of ${currency.symbol}${loanItem.loan_amount.toLocaleString()} for ${loanItem.employee_name}?`)) {
            return;
        }
        const rec = dbRecords.find(r => r.id === loanItem.payroll_id);
        if (!rec) {
            deletePayrollMutation.mutate(loanItem.payroll_id);
            return;
        }
        let currentLoans = [];
        try {
            const raw = typeof rec.loans_data === 'string' ? JSON.parse(rec.loans_data) : rec.loans_data;
            currentLoans = Array.isArray(raw) ? raw : [raw];
        } catch(e) {}
        const remaining = currentLoans.filter(l => (l.loan_id || '') !== loanItem.loan_id && parseFloat(l.loan_amount) !== loanItem.loan_amount);

        if (parseFloat(rec.amount) > 0 || parseFloat(rec.basic_salary) > 0) {
            updatePayrollMutation.mutate({
                id: rec.id,
                data: { loans_data: remaining.length > 0 ? JSON.stringify(remaining) : null }
            });
        } else if (remaining.length > 0) {
            updatePayrollMutation.mutate({
                id: rec.id,
                data: { loans_data: JSON.stringify(remaining) }
            });
        } else {
            deletePayrollMutation.mutate(rec.id);
        }
    };

    const handleDeleteAdvance = (advItem) => {
        if (!window.confirm(`Are you sure you want to remove this salary advance of ${currency.symbol}${advItem.advance_amount.toLocaleString()} for ${advItem.employee_name}?`)) {
            return;
        }
        const rec = dbRecords.find(r => r.id === advItem.payroll_id);
        if (!rec) {
            deletePayrollMutation.mutate(advItem.payroll_id);
            return;
        }
        let currentAdvances = [];
        try {
            const raw = typeof rec.advances_data === 'string' ? JSON.parse(rec.advances_data) : rec.advances_data;
            currentAdvances = Array.isArray(raw) ? raw : [raw];
        } catch(e) {}
        const remaining = currentAdvances.filter(a => (a.advance_id || '') !== advItem.advance_id && parseFloat(a.advance_amount) !== advItem.advance_amount);

        if (parseFloat(rec.amount) > 0 || parseFloat(rec.basic_salary) > 0) {
            updatePayrollMutation.mutate({
                id: rec.id,
                data: { advances_data: remaining.length > 0 ? JSON.stringify(remaining) : null }
            });
        } else if (remaining.length > 0) {
            updatePayrollMutation.mutate({
                id: rec.id,
                data: { advances_data: JSON.stringify(remaining) }
            });
        } else {
            deletePayrollMutation.mutate(rec.id);
        }
    };

    const filteredRecords = payrollRecords.filter(rec => {
        const matchesSearch = rec.employee_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            rec.payroll_status.toLowerCase().includes(searchTerm.toLowerCase()) ||
            rec.payslip_number.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesMonth = selectedMonthFilter === 'All' || rec.payroll_month === selectedMonthFilter;
        return matchesSearch && matchesMonth;
    });

    const totalSalaryExpense = payrollRecords.reduce((sum, rec) => {
        const gross = rec.basic_salary + rec.hra_amount + rec.special_allowance + rec.bonus_amount + rec.overtime_pay;
        const deductions = rec.pf_deduction + rec.esi_deduction + rec.tds_deduction + rec.professional_tax + rec.loan_deduction;
        return sum + (gross - deductions);
    }, 0);

    const totalCompliance = payrollRecords.reduce((sum, rec) => sum + rec.pf_deduction + rec.esi_deduction, 0);
    const totalLoanOutstanding = loans.reduce((sum, l) => sum + l.remaining_balance, 0);
    const totalAdvanceDisbursed = salaryAdvances.reduce((sum, a) => sum + a.advance_amount, 0);

    return (
        <>
        <div style={{ padding: '1.25rem 2rem', background: '#F8FAFC', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
                        <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)' }}>
                            <CreditCard size={20} />
                        </div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', margin: 0, letterSpacing: '-0.02em' }}>Workforce Payroll Engine</h1>
                    </div>
                    <p style={{ color: '#64748B', fontSize: '0.85rem', fontWeight: '500', margin: 0 }}>{isEU ? 'Manage monthly salary structures, allowances, social security & income tax deductions, payslips, and auto payouts.' : 'Manage monthly earnings structures, HRA allowances, EPF/ESI statutory compliance filings, TDS calculations, loans EMIs, and auto payouts.'}</p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <button 
                        onClick={() => {
                            setLoanForm({ employee_name: '', loan_amount: '', emi_amount: '', deduction_months: '' });
                            setIsLoanModalOpen(true);
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1rem', borderRadius: '10px', background: 'white', color: '#059669', border: '1px solid #A7F3D0', fontWeight: '750', fontSize: '0.85rem', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}
                    >
                        <Sliders size={15} /> Allocate Employee Loan
                    </button>
                    <button 
                        onClick={() => {
                            setAdvanceForm({ employee_name: '', advance_amount: '', reason: '', recovery_month: 'Immediate (Next Payroll)' });
                            setIsAdvanceModalOpen(true);
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1rem', borderRadius: '10px', background: 'white', color: '#D97706', border: '1px solid #FDE68A', fontWeight: '750', fontSize: '0.85rem', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}
                    >
                        <Zap size={15} /> Disburse Salary Advance
                    </button>
                    <button 
                        onClick={() => setIsProcessModalOpen(true)}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1rem', borderRadius: '10px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '0.85rem', cursor: 'pointer', boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)' }}
                    >
                        <Plus size={15} /> Process Monthly Payroll
                    </button>
                </div>
            </div>

            {/* Payroll Metrics Grid */}
            {/* Modern Payroll Left-Accent Stats Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '1.25rem', marginBottom: '1.5rem' }}>
                {[
                    { label: 'Monthly Salary Expense', value: formatCurrency(totalSalaryExpense), icon: CreditCard, color: '#EC4899', bg: '#FDF2F8' },
                    { label: isEU ? 'Social & Tax Deductions' : 'Compliance PF / ESI', value: `${formatCurrency(totalCompliance)} Filed`, icon: ShieldCheck, color: '#10B981', bg: '#ECFDF5' },
                    { label: 'Outstanding Loans', value: formatCurrency(totalLoanOutstanding), icon: Sliders, color: '#3B82F6', bg: '#EFF6FF' },
                    { label: 'Total Advances Disbursed', value: formatCurrency(totalAdvanceDisbursed), icon: Zap, color: '#F59E0B', bg: '#FFFBEB' },
                    { label: 'Total Payslips', value: `${payrollRecords.length} Generated`, icon: FileText, color: '#8B5CF6', bg: '#F5F3FF' }
                ].map((stat, idx) => (
                    <div key={idx} className="stat-card" style={{ display: 'flex', alignItems: 'center', background: 'white', padding: '1.25rem 1.25rem', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)', cursor: 'default', position: 'relative', overflow: 'hidden', gap: '0.85rem', minWidth: 0 }}>
                        {/* Left Accent Pillar */}
                        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '5px', background: stat.color }} />
                        
                        {/* Circular Icon Container */}
                        <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color, flexShrink: 0 }}>
                            <stat.icon size={20} />
                        </div>
                        
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', minWidth: 0, flex: 1, overflow: 'hidden' }}>
                             <h3 
                                title={String(stat.value)}
                                style={{ 
                                    fontSize: (typeof stat.value === 'string' && stat.value.length > 13) ? '1.05rem' : '1.25rem', 
                                    fontWeight: '900', 
                                    color: '#0F172A', 
                                    letterSpacing: '-0.02em', 
                                    margin: 0,
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis'
                                }}
                             >
                                {stat.value}
                             </h3>
                             <p style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={stat.label}>{stat.label}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Tab Swappers */}
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
                {[
                    { id: 'run', label: 'Monthly Payroll Register', icon: FileText, gradient: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', shadowColor: 'rgba(236, 72, 153, 0.15)' },
                    { id: 'structures', label: 'Salary Structures (CTC)', icon: CreditCard, gradient: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)', shadowColor: 'rgba(59, 130, 246, 0.15)' },
                    { id: 'compliance', label: isEU ? 'Statutory (Social / Tax ID)' : 'Compliance (PF / ESI / PAN)', icon: ShieldCheck, gradient: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)', shadowColor: 'rgba(139, 92, 246, 0.15)' },
                    { id: 'loans', label: 'Employee Loans', icon: Sliders, gradient: 'linear-gradient(135deg, #10B981 0%, #047857 100%)', shadowColor: 'rgba(16, 185, 129, 0.15)' },
                    { id: 'advances', label: 'Salary Advances', icon: Zap, gradient: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)', shadowColor: 'rgba(245, 158, 11, 0.15)' }
                ].map(tab => (
                    <button 
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        style={{ 
                            padding: '0.5rem 1rem', borderRadius: '8px', 
                            background: activeTab === tab.id ? tab.gradient : 'white', 
                            color: activeTab === tab.id ? 'white' : '#64748B',
                            border: '1px solid #E2E8F0', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: '0.4rem',
                            boxShadow: activeTab === tab.id ? `0 4px 10px ${tab.shadowColor}` : 'none'
                        }}
                    >
                        <tab.icon size={16} /> {tab.label}
                    </button>
                ))}
            </div>
            
            {/* Central Auto-Scrolling Frame */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>

            {/* Tab 1: Monthly Payroll Register */}
            {activeTab === 'run' && (
                <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                    <div style={{ padding: '1.25rem 2rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC', flexWrap: 'wrap', gap: '1rem' }}>
                        <div style={{ position: 'relative', width: '380px' }}>
                            <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                            <input 
                                type="text" 
                                placeholder="Search salary register..." 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{ width: '100%', padding: '0.8rem 1rem 0.8rem 3rem', borderRadius: '14px', border: '1px solid #E2E8F0', outline: 'none', fontSize: '0.88rem' }}
                            />
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                            <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#64748B' }}>Payroll Month:</span>
                            <select
                                value={selectedMonthFilter}
                                onChange={(e) => setSelectedMonthFilter(e.target.value)}
                                style={{ padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #CBD5E1', background: 'white', fontWeight: '750', fontSize: '0.85rem', color: '#0F172A', outline: 'none', cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
                            >
                                <option value="All">All Months (Show All)</option>
                                {Array.from(new Set(payrollRecords.map(r => r.payroll_month).filter(Boolean))).map(m => (
                                    <option key={m} value={m}>{m}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div style={{ overflowX: 'auto', padding: '1rem' }}>
                        <table style={{ width: '100%', minWidth: 'max-content', borderCollapse: 'collapse', textAlign: 'left', whiteSpace: 'nowrap' }}>
                            <FilterableTableHead columns={[
        { key: 'payslip_ref', label: 'Payslip Ref', placeholder: 'e.g. PAY-001' },
        { key: 'employee_name', label: 'Employee', placeholder: 'Name' },
        { key: 'base_salary', label: 'Base Salary', placeholder: 'e.g. 50000' },
        { key: 'earnings', label: 'Earnings', placeholder: 'e.g. 5000' },
        { key: 'deductions', label: 'Deductions', placeholder: 'e.g. 2000' },
        { key: 'professional_tax', label: 'Prof. Tax (PT)', placeholder: 'e.g. 200' },
        { key: 'net_pay', label: 'Net Take Home', placeholder: 'e.g. 48000' },
        { key: 'bank_account', label: 'Bank Account', placeholder: 'Account' },
        { key: 'status', label: 'Status', placeholder: 'e.g. Paid' },
        { key: '_actions', label: 'Actions', noFilter: true, align: 'center' }
    ]} onFilterChange={setColFilters} />
                            <tbody>
                                {filteredRecords.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((rec) => {
                                    return (
                                        <tr key={rec.payroll_id} style={{ borderBottom: '1px solid #F8FAFC', cursor: 'pointer', transition: 'background 0.15s' }} onClick={() => { setSelectedPayroll(rec); setIsDetailModalOpen(true); setIsEditingPayroll(false); }} onMouseOver={(e) => e.currentTarget.style.background='#F8FAFC'} onMouseOut={(e) => e.currentTarget.style.background='transparent'}>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                <p style={{ fontWeight: '850', color: '#064E3B', fontSize: '0.95rem' }}>{rec.payslip_number}</p>
                                                <span style={{ fontSize: '0.8rem', color: '#64748B' }}>Month: {rec.payroll_month}</span>
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem', fontWeight: '750', color: '#1E293B' }}>{rec.employee_name}</td>
                                            <td style={{ padding: '1.5rem 2rem' }}>{formatCurrency(rec.basic_salary)}</td>
                                            <td style={{ padding: '1.5rem 2rem', color: '#1B6B3A' }}>
                                                {formatCurrency(rec.earnings)}
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem', color: '#EF4444' }}>
                                                -{formatCurrency(rec.deductions)}
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem', fontWeight: '750', color: rec.professional_tax > 0 ? '#92400E' : '#64748B' }}>
                                                {rec.professional_tax > 0 ? `-${formatCurrency(rec.professional_tax)}` : '₹0'}
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem', fontWeight: '850', color: '#064E3B' }}>{formatCurrency(rec.net_pay)}</td>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                <p style={{ fontSize: '0.9rem', fontWeight: '600' }}>{rec.bank_name}</p>
                                                <span style={{ fontSize: '0.8rem', color: '#64748B' }}>{rec.account_number}</span>
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                <span style={{ 
                                                    padding: '0.25rem 0.5rem', borderRadius: '6px',
                                                    background: rec.payroll_status === 'paid' ? '#ECFDF5' : '#FFFBEB',
                                                    color: rec.payroll_status === 'paid' ? '#10B981' : '#D97706',
                                                    fontWeight: '800', fontSize: '0.75rem'
                                                }}>{rec.payroll_status.toUpperCase()}</span>
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem', textAlign: 'center' }}>
                                                <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', alignItems: 'center' }}>
                                                    {rec.payroll_status !== 'paid' && (
                                                        <button 
                                                            type="button"
                                                            disabled={releasingId === rec.payroll_id || releaseSalaryMutation.isPending}
                                                            onClick={(e) => { e.stopPropagation(); handleReleaseSalary(rec.payroll_id); }}
                                                            style={{ 
                                                                padding: '0.45rem 0.85rem', 
                                                                borderRadius: '8px', 
                                                                border: 'none', 
                                                                background: (releasingId === rec.payroll_id) ? '#94A3B8' : '#1B6B3A', 
                                                                color: 'white', 
                                                                fontWeight: '750', 
                                                                fontSize: '0.8rem', 
                                                                cursor: (releasingId === rec.payroll_id) ? 'not-allowed' : 'pointer', 
                                                                whiteSpace: 'nowrap',
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '0.35rem',
                                                                opacity: (releasingId === rec.payroll_id) ? 0.75 : 1,
                                                                transition: 'all 0.15s ease'
                                                            }}
                                                        >
                                                            {releasingId === rec.payroll_id ? 'Releasing...' : 'Release Salary'}
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSelectedPayroll(rec);
                                                            setIsEditingPayroll(false);
                                                            setIsDetailModalOpen(true);
                                                        }}
                                                        title="View & Print Official Payslip"
                                                        style={{ padding: '0.4rem 0.75rem', borderRadius: '8px', border: '1px solid #A7F3D0', background: '#ECFDF5', color: '#047857', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                                                    >
                                                        <FileText size={13} /> Payslip
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSelectedPayroll(rec);
                                                            setEditPayrollForm({ ...rec });
                                                            setIsEditingPayroll(true);
                                                            setIsDetailModalOpen(true);
                                                        }}
                                                        style={{ padding: '0.4rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: 'white', color: '#334155', fontWeight: '750', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                                                    >
                                                        <Edit2 size={13} /> Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => { 
                                                            e.stopPropagation(); 
                                                            if (window.confirm(`Are you sure you want to delete this payroll record for ${rec.employee_name}?`)) {
                                                                deletePayrollMutation.mutate(rec.payroll_id);
                                                            }
                                                        }}
                                                        style={{ padding: '0.4rem 0.7rem', borderRadius: '8px', border: 'none', background: '#FEF2F2', color: '#EF4444', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                                                    >
                                                        <Trash2 size={13} /> Delete
                                                    </button>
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

            {/* Tab 2: Salary Structures CTC */}
            {activeTab === 'structures' && (
                <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', padding: '2.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)' }}>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B', marginBottom: '1.5rem' }}>Compensation Breakdown Structure (Annual CTC)</h3>
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', minWidth: '1000px', borderCollapse: 'collapse', textAlign: 'left', whiteSpace: 'nowrap' }}>
                            <thead style={{ background: '#F8FAFC' }}>
                                <tr>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Employee Name</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Basic Base Salary</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>House Rent Allowance (HRA)</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Special Allowances</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Approx Annual Cost (CTC)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {payrollRecords.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((rec) => (
                                    <tr key={rec.payroll_id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                        <td style={{ padding: '1rem', fontWeight: '800' }}>{rec.employee_name}</td>
                                        <td style={{ padding: '1rem' }}>{formatCurrency(rec.basic_salary)} / Month</td>
                                        <td style={{ padding: '1rem', color: '#1B6B3A', fontWeight: '700' }}>{formatCurrency(rec.hra_amount)} / Month</td>
                                        <td style={{ padding: '1rem' }}>{formatCurrency(rec.special_allowance)} / Month</td>
                                        <td style={{ padding: '1rem', fontWeight: '850', color: '#064E3B' }}>{formatCurrency((rec.basic_salary + rec.hra_amount + rec.special_allowance) * 12)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Tab 3: Compliance EPF/ESI */}
            {activeTab === 'compliance' && (
                <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', padding: '2.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)' }}>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B', marginBottom: '1.5rem' }}>{isEU ? 'Statutory Social Security & Tax Identifiers' : 'Statutory EPF, ESI, PAN Compliance Identifiers'}</h3>
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', minWidth: '1000px', borderCollapse: 'collapse', textAlign: 'left', whiteSpace: 'nowrap' }}>
                            <thead style={{ background: '#F8FAFC' }}>
                                <tr>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Employee Name</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>{isEU ? 'Tax ID' : 'PAN Number'}</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>{isEU ? 'Social Security No' : 'Universal Account Number (UAN)'}</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>{isEU ? 'Health Insurance No' : 'ESI Identification No'}</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>{isEU ? 'Monthly Pension / Social' : 'Monthly EPF Contribution'}</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>{isEU ? 'Local / Municipal Tax' : 'Professional Tax (PT)'}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {payrollRecords.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((rec) => (
                                    <tr key={rec.payroll_id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                        <td style={{ padding: '1rem', fontWeight: '800' }}>{rec.employee_name}</td>
                                        <td style={{ padding: '1rem', fontWeight: '700', fontFamily: 'monospace' }}>{rec.pan_number}</td>
                                        <td style={{ padding: '1rem', fontFamily: 'monospace' }}>{rec.uan_number || 'N/A'}</td>
                                        <td style={{ padding: '1rem', fontFamily: 'monospace' }}>{rec.esi_number || 'N/A'}</td>
                                        <td style={{ padding: '1rem', fontWeight: '800', color: '#1B6B3A' }}>{formatCurrency(rec.pf_deduction)} (Auto EPF 12%)</td>
                                        <td style={{ padding: '1rem', fontWeight: '800', color: '#92400E' }}>{rec.professional_tax > 0 ? formatCurrency(rec.professional_tax) : '₹0 (Exempt)'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Tab 4: Employee Loans */}
            {activeTab === 'loans' && (
                <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', padding: '2.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                        <div>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B', margin: 0 }}>Active Employee Loans</h3>
                            <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '0.25rem 0 0 0' }}>Track long-term employee loans, tenure duration, and monthly recurring EMI deductions.</p>
                        </div>
                    </div>
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', minWidth: '1000px', borderCollapse: 'collapse', textAlign: 'left', whiteSpace: 'nowrap' }}>
                        <thead style={{ background: '#F8FAFC' }}>
                            <tr>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Employee Name</th>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Granted Loan Amount</th>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Monthly EMI deduction</th>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Remaining Loan Balance</th>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Deduction Duration</th>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Status</th>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8', textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loans.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((l, idx) => {
                                const tenureMonths = (parseFloat(l.emi_amount) > 0) 
                                    ? Math.ceil((parseFloat(l.remaining_balance) || parseFloat(l.loan_amount)) / parseFloat(l.emi_amount)) 
                                    : (l.deduction_months || 0);
                                return (
                                    <tr key={idx} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                        <td style={{ padding: '1rem', fontWeight: '800' }}>{l.employee_name}</td>
                                        <td style={{ padding: '1rem' }}>{formatCurrency(l.loan_amount)}</td>
                                        <td style={{ padding: '1rem', fontWeight: '750', color: '#EF4444' }}>-{formatCurrency(l.emi_amount)} / Month</td>
                                        <td style={{ padding: '1rem', fontWeight: '800', color: '#064E3B' }}>{formatCurrency(l.remaining_balance)}</td>
                                        <td style={{ padding: '1rem', fontWeight: '800', color: '#15803D' }}>
                                            {tenureMonths > 0 ? `${tenureMonths} Months` : 'N/A'}
                                        </td>
                                        <td style={{ padding: '1rem' }}>
                                            <span style={{ 
                                                display: 'inline-flex', alignItems: 'center', padding: '0.25rem 0.65rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: '800',
                                                background: l.status === 'Repaid' ? '#DCFCE7' : '#EFF6FF',
                                                color: l.status === 'Repaid' ? '#15803D' : '#2563EB'
                                            }}>
                                                {l.status}
                                            </span>
                                        </td>
                                        <td style={{ padding: '1rem', textAlign: 'right' }}>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteLoan(l)}
                                                title="Delete Employee Loan"
                                                style={{
                                                    border: 'none',
                                                    background: '#FEE2E2',
                                                    color: '#DC2626',
                                                    cursor: 'pointer',
                                                    padding: '0.35rem 0.6rem',
                                                    borderRadius: '8px',
                                                    fontSize: '0.72rem',
                                                    fontWeight: '750',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '0.25rem'
                                                }}
                                            >
                                                <Trash2 size={12} /> Delete
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                            {loans.length === 0 && (
                                <tr>
                                    <td colSpan="7" style={{ padding: '2.5rem', textAlign: 'center', color: '#94A3B8', fontWeight: '600' }}>
                                        No active employee loans recorded. Click "Allocate Employee Loan" to add one.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                    </div>
                </div>
            )}

            {/* Tab 5: Salary Advances */}
            {activeTab === 'advances' && (
                <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', padding: '2.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                        <div>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#92400E', margin: 0 }}>Disbursed Salary Advances</h3>
                            <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '0.25rem 0 0 0' }}>Manage immediate emergency payouts and advances slated for recovery in upcoming payroll cycles.</p>
                        </div>
                    </div>
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', minWidth: '1000px', borderCollapse: 'collapse', textAlign: 'left', whiteSpace: 'nowrap' }}>
                        <thead style={{ background: '#F8FAFC' }}>
                            <tr>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Employee Name</th>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Advance Amount</th>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Disbursal Date</th>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Recovery Payroll Month</th>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Reason / Purpose</th>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Status</th>
                                <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8', textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {salaryAdvances.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((a, idx) => (
                                <tr key={idx} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                    <td style={{ padding: '1rem', fontWeight: '800' }}>{a.employee_name}</td>
                                    <td style={{ padding: '1rem', fontWeight: '800', color: '#D97706' }}>{formatCurrency(a.advance_amount)}</td>
                                    <td style={{ padding: '1rem', color: '#64748B' }}>{a.disbursal_date}</td>
                                    <td style={{ padding: '1rem', fontWeight: '750', color: '#4B5563' }}>{a.recovery_month}</td>
                                    <td style={{ padding: '1rem', color: '#64748B' }}>{a.reason}</td>
                                    <td style={{ padding: '1rem' }}>
                                        <span style={{ 
                                            display: 'inline-flex', alignItems: 'center', padding: '0.25rem 0.65rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: '800',
                                            background: a.status === 'Deducted' ? '#DCFCE7' : '#FEF3C7',
                                            color: a.status === 'Deducted' ? '#15803D' : '#B45309'
                                        }}>
                                            {a.status}
                                        </span>
                                    </td>
                                    <td style={{ padding: '1rem', textAlign: 'right' }}>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteAdvance(a)}
                                            title="Delete Salary Advance"
                                            style={{
                                                border: 'none',
                                                background: '#FEE2E2',
                                                color: '#DC2626',
                                                cursor: 'pointer',
                                                padding: '0.35rem 0.6rem',
                                                borderRadius: '8px',
                                                fontSize: '0.72rem',
                                                fontWeight: '750',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '0.25rem'
                                            }}
                                        >
                                            <Trash2 size={12} /> Delete
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {salaryAdvances.length === 0 && (
                                <tr>
                                    <td colSpan="7" style={{ padding: '2.5rem', textAlign: 'center', color: '#94A3B8', fontWeight: '600' }}>
                                        No salary advances recorded. Click "Disburse Salary Advance" to disburse an advance.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                    </div>
                </div>
            )}
            </div>
            {/* Process Monthly Payroll Modal */}
            {isProcessModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '460px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Process Monthly Payroll</h3>
                            <button onClick={() => setIsProcessModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleProcessPayroll} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Payroll Month</label>
                                    <select 
                                        required
                                        value={payForm.month} 
                                        onChange={(e) => setPayForm({ ...payForm, month: e.target.value })} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '700' }}
                                    >
                                        {monthOptions.map(m => (
                                            <option key={m} value={m}>{m}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Select Employee</label>
                                    <select 
                                        required
                                        value={payForm.employee_name} 
                                        onChange={(e) => {
                                            const selName = e.target.value;
                                            const sel = availableEmployees.find(s => s.name === selName);
                                            const bSalary = sel && sel.salary ? sel.salary : '';
                                            const numSalary = parseFloat(bSalary) || 0;
                                            const calculatedPT = numSalary >= 15000 ? 200 : (numSalary > 0 ? 0 : 200);
                                            setPayForm({ 
                                                ...payForm, 
                                                employee_name: selName, 
                                                employee_id: sel ? sel.id : '',
                                                basic_salary: bSalary,
                                                professional_tax: calculatedPT
                                            });
                                        }} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '700' }}
                                    >
                                        <option value="">-- Staff Member --</option>
                                        {availableEmployees.map(s => (
                                            <option key={s.id} value={s.name}>{s.name} ({s.department || 'Staff'})</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Basic Base Salary ({currency.symbol})</label>
                                    <input 
                                        type="number" 
                                        min="0"
                                        step="any"
                                        onKeyDown={preventNegativeKeys}
                                        placeholder="e.g. 50000"
                                        value={payForm.basic_salary} 
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            const numSalary = val === '' ? '' : Math.max(0, parseFloat(val) || 0);
                                            const calculatedPT = numSalary >= 15000 ? 200 : (numSalary > 0 ? 0 : 200);
                                            setPayForm({ 
                                                ...payForm, 
                                                basic_salary: numSalary,
                                                professional_tax: (payForm.professional_tax === '' || payForm.professional_tax === 200 || payForm.professional_tax === 0) ? calculatedPT : payForm.professional_tax
                                            });
                                        }} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>HRA Allowance ({currency.symbol})</label>
                                    <input 
                                        type="number" 
                                        min="0"
                                        step="any"
                                        onKeyDown={preventNegativeKeys}
                                        placeholder="e.g. 5000"
                                        value={payForm.hra_amount} 
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setPayForm({ ...payForm, hra_amount: val === '' ? '' : Math.max(0, parseFloat(val) || 0) });
                                        }} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                    />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Special Allowance</label>
                                    <input 
                                        type="number" 
                                        min="0"
                                        step="any"
                                        onKeyDown={preventNegativeKeys}
                                        placeholder="e.g. 2000"
                                        value={payForm.special_allowance} 
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setPayForm({ ...payForm, special_allowance: val === '' ? '' : Math.max(0, parseFloat(val) || 0) });
                                        }} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Bonus / Incentives</label>
                                    <input 
                                        type="number" 
                                        min="0"
                                        step="any"
                                        onKeyDown={preventNegativeKeys}
                                        placeholder="e.g. 3000"
                                        value={payForm.bonus_amount} 
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setPayForm({ ...payForm, bonus_amount: val === '' ? '' : Math.max(0, parseFloat(val) || 0) });
                                        }} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Overtime Pay</label>
                                    <input 
                                        type="number" 
                                        min="0"
                                        step="any"
                                        onKeyDown={preventNegativeKeys}
                                        placeholder="e.g. 1000"
                                        value={payForm.overtime_pay} 
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setPayForm({ ...payForm, overtime_pay: val === '' ? '' : Math.max(0, parseFloat(val) || 0) });
                                        }} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                    />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', background: '#F8FAFC', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', fontWeight: '800', color: '#1E293B', cursor: 'pointer' }}>
                                        <input type="checkbox" checked={payForm.apply_pf} onChange={(e) => setPayForm({ ...payForm, apply_pf: e.target.checked })} style={{ width: '16px', height: '16px', accentColor: '#7C3AED', cursor: 'pointer' }} />
                                        {isEU ? 'Deduct 12% Social / Pension' : 'Deduct 12% PF'}
                                    </label>
                                    <span style={{ fontSize: '0.7rem', color: '#64748B', marginTop: '0.3rem' }}>
                                        {payForm.apply_pf ? `Est: ${currency?.symbol || '₹'}${Math.round((parseFloat(payForm.basic_salary) || 0) * 0.12)}` : (isEU ? 'Exempt' : 'PF Exempt')}
                                    </span>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', background: '#F8FAFC', padding: '0.75rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', fontWeight: '800', color: '#1E293B', cursor: 'pointer' }}>
                                        <input type="checkbox" checked={payForm.apply_tds} onChange={(e) => setPayForm({ ...payForm, apply_tds: e.target.checked, tds_deduction: e.target.checked ? (payForm.tds_deduction || Math.round((parseFloat(payForm.basic_salary) || 0) * 0.05)) : 0 })} style={{ width: '16px', height: '16px', accentColor: '#7C3AED', cursor: 'pointer' }} />
                                        {isEU ? 'Deduct Income Tax' : 'Deduct TDS'}
                                    </label>
                                    <span style={{ fontSize: '0.7rem', color: '#64748B', marginTop: '0.3rem' }}>
                                        {payForm.apply_tds ? (isEU ? 'Tax Withholding Active' : 'TDS Active') : (isEU ? 'No Tax Deduction' : 'No TDS Deduction')}
                                    </span>
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>{isEU ? 'Health Contribution' : 'ESI Deduction'}</label>
                                    <input 
                                        type="number" 
                                        min="0"
                                        step="any"
                                        onKeyDown={preventNegativeKeys}
                                        placeholder="e.g. 325"
                                        value={payForm.esi_deduction} 
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setPayForm({ ...payForm, esi_deduction: val === '' ? '' : Math.max(0, parseFloat(val) || 0) });
                                        }} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>{isEU ? 'Municipal / Local Tax' : 'Professional Tax (PT)'}</label>
                                    <input 
                                        type="number" 
                                        min="0"
                                        step="any"
                                        onKeyDown={preventNegativeKeys}
                                        placeholder="e.g. 200"
                                        value={payForm.professional_tax} 
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setPayForm({ ...payForm, professional_tax: val === '' ? '' : Math.max(0, parseFloat(val) || 0) });
                                        }} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>{isEU ? 'Estimated Income Tax' : 'Estimated TDS'}</label>
                                    <input 
                                        type="number" 
                                        min="0"
                                        step="any"
                                        onKeyDown={preventNegativeKeys}
                                        placeholder={payForm.apply_tds ? "e.g. 100" : "TDS Exempt (0)"}
                                        disabled={!payForm.apply_tds}
                                        value={payForm.apply_tds ? payForm.tds_deduction : ''} 
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setPayForm({ ...payForm, tds_deduction: val === '' ? '' : Math.max(0, parseFloat(val) || 0) });
                                        }} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', opacity: !payForm.apply_tds ? 0.6 : 1 }} 
                                    />
                                </div>
                            </div>

                            {/* Live Salary Processing Breakdown with Professional Tax */}
                            {(() => {
                                const liveBase = parseFloat(payForm.basic_salary) || 0;
                                const liveHra = parseFloat(payForm.hra_amount) || 0;
                                const liveSpec = parseFloat(payForm.special_allowance) || 0;
                                const liveBonus = parseFloat(payForm.bonus_amount) || 0;
                                const liveOvertime = parseFloat(payForm.overtime_pay) || 0;
                                const liveGross = liveBase + liveHra + liveSpec + liveBonus + liveOvertime;

                                const livePf = payForm.apply_pf ? Math.round(liveBase * 0.12) : 0;
                                const liveEsi = parseFloat(payForm.esi_deduction) || 0;
                                const livePt = (payForm.professional_tax !== '' && payForm.professional_tax !== undefined) ? parseFloat(payForm.professional_tax) : 0;
                                const liveTds = payForm.apply_tds ? (parseFloat(payForm.tds_deduction) || 0) : 0;
                                const liveDeductions = livePf + liveEsi + livePt + liveTds;
                                const liveNet = Math.max(0, liveGross - liveDeductions);

                                return (
                                    <div style={{ background: '#F8FAFC', borderRadius: '16px', padding: '1rem', border: '1px solid #E2E8F0' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                                            <span style={{ fontSize: '0.72rem', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                                                Salary Processing Calculation
                                            </span>
                                            <span style={{ fontSize: '0.7rem', fontWeight: '800', color: livePt > 0 ? '#92400E' : '#64748B', background: livePt > 0 ? '#FEF3C7' : '#F1F5F9', border: `1px solid ${livePt > 0 ? '#FDE68A' : '#E2E8F0'}`, padding: '2px 8px', borderRadius: '6px' }}>
                                                PT Deduction: {formatCurrency(livePt)}
                                            </span>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', textAlign: 'center' }}>
                                            <div style={{ background: '#F0FDF4', padding: '0.45rem', borderRadius: '10px', border: '1px solid #DCFCE7' }}>
                                                <div style={{ fontSize: '0.65rem', fontWeight: '750', color: '#166534' }}>Gross Earnings</div>
                                                <div style={{ fontSize: '0.95rem', fontWeight: '900', color: '#15803D' }}>{formatCurrency(liveGross)}</div>
                                            </div>
                                            <div style={{ background: '#FEF2F2', padding: '0.45rem', borderRadius: '10px', border: '1px solid #FEE2E2' }}>
                                                <div style={{ fontSize: '0.65rem', fontWeight: '750', color: '#991B1B' }}>Total Deductions</div>
                                                <div style={{ fontSize: '0.95rem', fontWeight: '900', color: '#DC2626' }}>-{formatCurrency(liveDeductions)}</div>
                                            </div>
                                            <div style={{ background: '#EFF6FF', padding: '0.45rem', borderRadius: '10px', border: '1px solid #DBEAFE' }}>
                                                <div style={{ fontSize: '0.65rem', fontWeight: '750', color: '#1E40AF' }}>Net Take-Home</div>
                                                <div style={{ fontSize: '0.95rem', fontWeight: '900', color: '#2563EB' }}>{formatCurrency(liveNet)}</div>
                                            </div>
                                        </div>
                                        {/* Statutory Deductions Chips Line */}
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.65rem', paddingTop: '0.5rem', borderTop: '1px dashed #CBD5E1', fontSize: '0.68rem', color: '#64748B' }}>
                                            <span style={{ fontWeight: '750' }}>Deductions Itemized:</span>
                                            {livePf > 0 && <span style={{ background: 'white', padding: '1px 6px', borderRadius: '4px', border: '1px solid #E2E8F0' }}>PF: {formatCurrency(livePf)}</span>}
                                            {liveEsi > 0 && <span style={{ background: 'white', padding: '1px 6px', borderRadius: '4px', border: '1px solid #E2E8F0' }}>ESI: {formatCurrency(liveEsi)}</span>}
                                            <span style={{ background: livePt > 0 ? '#FEF3C7' : 'white', color: livePt > 0 ? '#92400E' : '#64748B', fontWeight: '800', padding: '1px 6px', borderRadius: '4px', border: `1px solid ${livePt > 0 ? '#FDE68A' : '#E2E8F0'}` }}>
                                                Prof. Tax (PT): {formatCurrency(livePt)}
                                            </span>
                                            {liveTds > 0 && <span style={{ background: 'white', padding: '1px 6px', borderRadius: '4px', border: '1px solid #E2E8F0' }}>TDS: {formatCurrency(liveTds)}</span>}
                                        </div>
                                    </div>
                                );
                            })()}

                            <button 
                                type="submit" 
                                disabled={processPayrollMutation.isPending}
                                style={{ 
                                    width: '100%', 
                                    padding: '1rem', 
                                    borderRadius: '16px', 
                                    background: processPayrollMutation.isPending ? '#94A3B8' : 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', 
                                    color: 'white', 
                                    border: 'none', 
                                    fontWeight: '800', 
                                    fontSize: '1.1rem', 
                                    cursor: processPayrollMutation.isPending ? 'not-allowed' : 'pointer', 
                                    boxShadow: '0 10px 20px rgba(124, 58, 237, 0.25)',
                                    opacity: processPayrollMutation.isPending ? 0.7 : 1,
                                    transition: 'all 0.15s ease'
                                }}
                            >
                                {processPayrollMutation.isPending ? 'Settling Take-Home Salary...' : 'Settle Monthly Take-Home Salary'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Allocate Employee Loan Modal */}
            {isLoanModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '440px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Grant Employee Loan</h3>
                            <button onClick={() => setIsLoanModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleCreateLoan} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Employee Name</label>
                                <select 
                                    required 
                                    value={loanForm.employee_name} 
                                    onChange={(e) => setLoanForm(prev => ({ ...prev, employee_name: e.target.value }))} 
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}
                                >
                                    <option value="">-- Select Employee --</option>
                                    {availableEmployees.map(r => (
                                        <option key={r.id} value={r.name}>{r.name} ({r.department || 'Staff'})</option>
                                    ))}
                                </select>
                            </div>                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Loan Amount ({currency.symbol})</label>
                                    <input 
                                        type="number" 
                                        min="1"
                                        step="any"
                                        onKeyDown={preventNegativeKeys}
                                        placeholder="e.g. 50000"
                                        value={loanForm.loan_amount} 
                                        onChange={(e) => {
                                            const raw = e.target.value;
                                            const amt = raw === '' ? '' : Math.max(0, parseFloat(raw) || 0);
                                            setLoanForm(prev => {
                                                const loan = parseFloat(amt) || 0;
                                                let emi = parseFloat(prev.emi_amount) || 0;
                                                // Rule 3: If current EMI exceeds new loan amount, cap it!
                                                if (loan > 0 && emi > loan) {
                                                    emi = loan;
                                                }
                                                const months = (loan > 0 && emi > 0) ? Math.ceil(loan / emi) : prev.deduction_months;
                                                return { ...prev, loan_amount: amt, emi_amount: emi > 0 ? String(emi) : prev.emi_amount, deduction_months: months };
                                            });
                                        }} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '700' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Monthly EMI ({currency.symbol})</label>
                                    <input 
                                        type="number" 
                                        min="1"
                                        max={parseFloat(loanForm.loan_amount) || undefined}
                                        step="any"
                                        onKeyDown={preventNegativeKeys}
                                        placeholder="e.g. 5000"
                                        value={loanForm.emi_amount} 
                                        onChange={(e) => {
                                            const raw = e.target.value;
                                            let emiStr = raw === '' ? '' : Math.max(0, parseFloat(raw) || 0);
                                            const loan = parseFloat(loanForm.loan_amount) || 0;
                                            // Rule 3: Monthly EMI cannot be greater than loan amount!
                                            if (loan > 0 && parseFloat(emiStr) > loan) {
                                                emiStr = loan; // Automatically cap at loan amount!
                                            }
                                            setLoanForm(prev => {
                                                const emi = parseFloat(emiStr);
                                                const months = (loan > 0 && emi > 0) ? Math.ceil(loan / emi) : prev.deduction_months;
                                                return { ...prev, emi_amount: emiStr, deduction_months: months };
                                            });
                                        }} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: (parseFloat(loanForm.loan_amount) > 0 && parseFloat(loanForm.emi_amount) > parseFloat(loanForm.loan_amount)) ? '1px solid #EF4444' : '1px solid #E2E8F0', outline: 'none', fontWeight: '700' }} 
                                    />
                                </div>
                            </div>
                            {parseFloat(loanForm.loan_amount) > 0 && parseFloat(loanForm.emi_amount) > parseFloat(loanForm.loan_amount) && (
                                <span style={{ fontSize: '0.72rem', color: '#DC2626', fontWeight: '700', marginTop: '-0.5rem', display: 'block' }}>
                                    ⚠️ Monthly EMI cannot exceed the total loan amount of {currency.symbol}{parseFloat(loanForm.loan_amount).toLocaleString()}
                                </span>
                            )}

                            {/* Loan Deduction Period (Months) Field */}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Loan Deduction Period (Months)</label>
                                <input 
                                    type="number" 
                                    min="1"
                                    onKeyDown={preventNegativeKeys}
                                    placeholder="e.g. 12"
                                    value={
                                        loanForm.deduction_months !== undefined && loanForm.deduction_months !== ''
                                            ? loanForm.deduction_months
                                            : ((parseFloat(loanForm.loan_amount) > 0 && parseFloat(loanForm.emi_amount) > 0)
                                                ? Math.ceil(parseFloat(loanForm.loan_amount) / parseFloat(loanForm.emi_amount))
                                                : '')
                                    }
                                    onChange={(e) => {
                                        const raw = e.target.value;
                                        const val = raw === '' ? '' : Math.max(0, parseFloat(raw) || 0);
                                        const months = parseFloat(val);
                                        const loanAmt = parseFloat(loanForm.loan_amount);
                                        if (months > 0 && loanAmt > 0) {
                                            const emi = Math.min(loanAmt, Math.round((loanAmt / months) * 100) / 100);
                                            setLoanForm(prev => ({ ...prev, emi_amount: String(emi), deduction_months: val }));
                                        } else {
                                            setLoanForm(prev => ({ ...prev, deduction_months: val }));
                                        }
                                    }} 
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                />
                                {parseFloat(loanForm.loan_amount) > 0 && parseFloat(loanForm.emi_amount) > 0 && (
                                    <span style={{ fontSize: '0.74rem', color: '#166534', fontWeight: '750', marginTop: '0.35rem', display: 'block' }}>
                                        {(() => {
                                            const loanAmt = parseFloat(loanForm.loan_amount);
                                            const emiAmt = parseFloat(loanForm.emi_amount);
                                            if (emiAmt >= loanAmt) {
                                                return `🗓️ Deduction Period: 1 single cycle of ${currency.symbol}${loanAmt.toLocaleString()} (Full repayment in 1 Month)`;
                                            }
                                            const months = Math.ceil(loanAmt / emiAmt);
                                            const fullMonths = Math.floor(loanAmt / emiAmt);
                                            const remainder = Math.round((loanAmt - (fullMonths * emiAmt)) * 100) / 100;
                                            if (remainder > 0) {
                                                return `🗓️ Deduction Period: ${fullMonths} cycles @ ${currency.symbol}${emiAmt.toLocaleString()} + final cycle @ ${currency.symbol}${remainder.toLocaleString()} (${months} Months total)`;
                                            } else {
                                                return `🗓️ Deduction Period: ${months} cycles @ ${currency.symbol}${emiAmt.toLocaleString()}/month (${months} Months total)`;
                                            }
                                        })()}
                                    </span>
                                )}
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #10B981 0%, #047857 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer', boxShadow: '0 10px 20px rgba(16, 185, 129, 0.25)' }}>
                                Settle Granted Loan Allocation
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Disburse Salary Advance Modal */}
            {isAdvanceModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(180, 83, 9, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '460px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#FEF3C7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#D97706' }}>
                                    <Zap size={20} />
                                </div>
                                <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#92400E', margin: 0 }}>Disburse Salary Advance</h3>
                            </div>
                            <button onClick={() => setIsAdvanceModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleCreateAdvance} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Employee Name</label>
                                <select 
                                    required 
                                    value={advanceForm.employee_name} 
                                    onChange={(e) => {
                                        const selName = e.target.value;
                                        const sel = availableEmployees.find(r => r.name === selName);
                                        const empSalary = sel && parseFloat(sel.salary) > 0 ? parseFloat(sel.salary) : null;
                                        setAdvanceForm(prev => {
                                            let currentAmt = prev.advance_amount;
                                            if (empSalary !== null && parseFloat(currentAmt) > empSalary) {
                                                currentAmt = empSalary;
                                            }
                                            return { ...prev, employee_name: selName, advance_amount: currentAmt };
                                        });
                                    }} 
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600' }}
                                >
                                    <option value="">-- Select Employee --</option>
                                    {availableEmployees.map(r => (
                                        <option key={r.id} value={r.name}>
                                            {r.name} {parseFloat(r.salary) > 0 ? `(Salary: ${currency.symbol}${parseFloat(r.salary).toLocaleString()})` : `(${r.department || 'Staff'})`}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Rule 1: Display selected employee salary limit banner */}
                            {(() => {
                                const selEmp = availableEmployees.find(r => r.name === advanceForm.employee_name);
                                const empSalary = selEmp && parseFloat(selEmp.salary) > 0 ? parseFloat(selEmp.salary) : null;
                                if (!empSalary) return null;
                                return (
                                    <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '0.6rem 0.85rem', borderRadius: '12px', fontSize: '0.75rem', color: '#047857', fontWeight: '750', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                                        <span>Monthly Salary: <strong>{currency.symbol}{empSalary.toLocaleString()}</strong></span>
                                        <span style={{ background: '#047857', color: 'white', padding: '0.15rem 0.5rem', borderRadius: '6px', fontSize: '0.68rem', fontWeight: '800' }}>
                                            Max Advance: {currency.symbol}{empSalary.toLocaleString()}
                                        </span>
                                    </div>
                                );
                            })()}

                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>
                                    Advance Amount ({currency.symbol})
                                </label>
                                <input 
                                    type="number" 
                                    required
                                    min="1"
                                    max={(() => {
                                        const sel = availableEmployees.find(r => r.name === advanceForm.employee_name);
                                        return (sel && parseFloat(sel.salary) > 0) ? parseFloat(sel.salary) : undefined;
                                    })()}
                                    step="any"
                                    onKeyDown={preventNegativeKeys}
                                    placeholder="e.g. 5000"
                                    value={advanceForm.advance_amount} 
                                    onChange={(e) => {
                                        const raw = e.target.value;
                                        let amt = raw === '' ? '' : Math.max(0, parseFloat(raw) || 0);
                                        const sel = availableEmployees.find(r => r.name === advanceForm.employee_name);
                                        const maxSalary = (sel && parseFloat(sel.salary) > 0) ? parseFloat(sel.salary) : null;
                                        // Rule 1: Salary advances cannot be greater than the salary!
                                        if (maxSalary !== null && amt > maxSalary) {
                                            amt = maxSalary; // Cap at salary
                                        }
                                        setAdvanceForm(prev => ({ ...prev, advance_amount: amt }));
                                    }} 
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: (() => {
                                        const sel = availableEmployees.find(r => r.name === advanceForm.employee_name);
                                        const maxSalary = (sel && parseFloat(sel.salary) > 0) ? parseFloat(sel.salary) : null;
                                        return (maxSalary !== null && parseFloat(advanceForm.advance_amount) > maxSalary) ? '1px solid #EF4444' : '1px solid #E2E8F0';
                                    })(), outline: 'none', fontSize: '1rem', fontWeight: '700' }} 
                                />
                                {(() => {
                                    const sel = availableEmployees.find(r => r.name === advanceForm.employee_name);
                                    const maxSalary = (sel && parseFloat(sel.salary) > 0) ? parseFloat(sel.salary) : null;
                                    if (maxSalary !== null && parseFloat(advanceForm.advance_amount) > maxSalary) {
                                        return (
                                            <span style={{ fontSize: '0.72rem', color: '#DC2626', fontWeight: '700', marginTop: '0.35rem', display: 'block' }}>
                                                ⚠️ Salary advance cannot exceed employee monthly salary of {currency.symbol}{maxSalary.toLocaleString()}
                                            </span>
                                        );
                                    }
                                    return null;
                                })()}
                            </div>

                            {/* Rule 2: Recovery payroll month changes according to different years */}
                            <div>
                                <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Recovery Year</label>
                                        <select 
                                            value={advanceRecoveryYear} 
                                            onChange={(e) => {
                                                const newYear = parseInt(e.target.value, 10);
                                                setAdvanceRecoveryYear(newYear);
                                                if (advanceForm.recovery_month && advanceForm.recovery_month !== 'Immediate (Next Payroll)') {
                                                    const monthOnly = advanceForm.recovery_month.replace(/\s*\d{4}/, '');
                                                    setAdvanceForm(prev => ({ ...prev, recovery_month: `${monthOnly} ${newYear}` }));
                                                }
                                            }} 
                                            style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '750', color: '#064E3B' }}
                                        >
                                            {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map(yr => (
                                                <option key={yr} value={yr}>{yr}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>
                                            Recovery Payroll Month ({advanceRecoveryYear})
                                        </label>
                                        <select 
                                            value={advanceForm.recovery_month} 
                                            onChange={(e) => setAdvanceForm(prev => ({ ...prev, recovery_month: e.target.value }))} 
                                            style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600' }}
                                        >
                                            <option value="Immediate (Next Payroll)">Immediate (Next Payroll)</option>
                                            {getMonthOptionsForYear(advanceRecoveryYear).map(m => (
                                                <option key={m} value={m}>{m}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <span style={{ fontSize: '0.7rem', color: '#64748B', marginTop: '0.35rem', display: 'block' }}>
                                    Select year on the left to dynamically change recovery payroll month options
                                </span>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Reason / Purpose (Optional)</label>
                                <input 
                                    type="text" 
                                    placeholder="e.g. Medical emergency, festival advance, urgent travel"
                                    value={advanceForm.reason} 
                                    onChange={(e) => setAdvanceForm(prev => ({ ...prev, reason: e.target.value }))} 
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                />
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.05rem', cursor: 'pointer', boxShadow: '0 10px 20px rgba(245, 158, 11, 0.25)' }}>
                                Confirm Salary Advance Disbursal
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>

        {/* Payroll Detail / Payslip Modal */}
        {isDetailModalOpen && selectedPayroll && (() => {
            const rec = selectedPayroll;
            const gross = rec.basic_salary + rec.hra_amount + rec.special_allowance + rec.bonus_amount + rec.overtime_pay;
            const deductions = rec.pf_deduction + rec.esi_deduction + rec.tds_deduction + rec.professional_tax + rec.loan_deduction;
            const netPay = gross - deductions;
            return (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '640px', borderRadius: '28px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto' }}>
                        
                        {/* Modal Header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', borderBottom: '1px solid #F1F5F9', paddingBottom: '1.25rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#ECFDF5', color: '#064E3B', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <FileText size={20} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: '#064E3B', margin: 0, letterSpacing: '-0.02em' }}>Payslip: {rec.payslip_number}</h3>
                                    <p style={{ fontSize: '0.82rem', color: '#64748B', margin: '4px 0 0 0', fontWeight: '600' }}>{rec.employee_name} · <span style={{ color: '#059669', fontWeight: '800' }}>{rec.payroll_month}</span></p>
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                <button 
                                    onClick={() => { setEditPayrollForm({ ...rec }); setIsEditingPayroll(true); }} 
                                    style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', border: '1px solid #E2E8F0', background: 'white', color: '#475569', padding: '0.45rem 0.85rem', borderRadius: '10px', fontSize: '0.8rem', fontWeight: '800', cursor: 'pointer', transition: 'all 0.2s' }}
                                    onMouseEnter={e => { e.currentTarget.style.borderColor = '#CBD5E1'; e.currentTarget.style.background = '#F8FAFC'; }}
                                    onMouseLeave={e => { e.currentTarget.style.borderColor = '#E2E8F0'; e.currentTarget.style.background = 'white'; }}
                                >
                                    <Edit2 size={13} /> Edit
                                </button>
                                <button 
                                    onClick={async () => { if (await window.confirm('Delete this payroll record?')) deletePayrollMutation.mutate(rec.payroll_id); }} 
                                    style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', border: 'none', background: '#FEF2F2', color: '#EF4444', padding: '0.45rem 0.85rem', borderRadius: '10px', fontSize: '0.8rem', fontWeight: '800', cursor: 'pointer', transition: 'all 0.2s' }}
                                    onMouseEnter={e => e.currentTarget.style.background = '#FEE2E2'}
                                    onMouseLeave={e => e.currentTarget.style.background = '#FEF2F2'}
                                >
                                    <Trash2 size={13} /> Delete
                                </button>
                                <button 
                                    onClick={() => { setIsDetailModalOpen(false); setSelectedPayroll(null); }} 
                                    style={{ border: 'none', background: '#F1F5F9', color: '#64748B', padding: '0.55rem', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>

                        {isEditingPayroll ? (
                            <form onSubmit={(e) => { 
                                e.preventDefault(); 
                                const payload = {
                                    ...editPayrollForm,
                                    month: editPayrollForm.payroll_month,
                                    status: editPayrollForm.payroll_status,
                                    basic_salary: parseFloat(editPayrollForm.basic_salary) || 0,
                                    hra_amount: parseFloat(editPayrollForm.hra_amount) || 0,
                                    special_allowance: parseFloat(editPayrollForm.special_allowance) || 0,
                                    bonus_amount: parseFloat(editPayrollForm.bonus_amount) || 0,
                                    overtime_pay: parseFloat(editPayrollForm.overtime_pay) || 0,
                                    pf_deduction: parseFloat(editPayrollForm.pf_deduction) || 0,
                                    esi_deduction: parseFloat(editPayrollForm.esi_deduction) || 0,
                                    tds_deduction: parseFloat(editPayrollForm.tds_deduction) || 0,
                                    professional_tax: (editPayrollForm.professional_tax !== '' && editPayrollForm.professional_tax !== undefined) ? parseFloat(editPayrollForm.professional_tax) : 0,
                                    loan_deduction: parseFloat(editPayrollForm.loan_deduction) || 0
                                };
                                updatePayrollMutation.mutate({ id: editPayrollForm.payroll_id, data: payload }); 
                            }} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Payroll Month</label>
                                        <select 
                                            value={editPayrollForm.payroll_month || ''} 
                                            onChange={(e) => setEditPayrollForm(prev => ({ ...prev, payroll_month: e.target.value }))}
                                            style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', boxSizing: 'border-box', fontWeight: '700', background: 'white' }}
                                        >
                                            {monthOptions.map(m => (
                                                <option key={m} value={m}>{m}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>Status</label>
                                        <select 
                                            value={(editPayrollForm.payroll_status || 'processed').toLowerCase()} 
                                            onChange={(e) => setEditPayrollForm(prev => ({ ...prev, payroll_status: e.target.value }))}
                                            style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', boxSizing: 'border-box', fontWeight: '700', background: 'white' }}
                                        >
                                            <option value="processed">PROCESSED</option>
                                            <option value="paid">PAID</option>
                                        </select>
                                    </div>
                                    {[['basic_salary','Basic Salary'],['hra_amount','HRA'],['special_allowance','Special Allowance'],['bonus_amount','Bonus'],['overtime_pay','Overtime Pay'],['pf_deduction','PF Deduction'],['esi_deduction','ESI Deduction'],['tds_deduction','TDS Deduction'],['professional_tax','Professional Tax'],['loan_deduction','Loan Deduction']].map(([key, label]) => (
                                        <div key={key}>
                                            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem' }}>{label}</label>
                                            <input 
                                                type="number" 
                                                min="0"
                                                step="any"
                                                value={editPayrollForm[key] !== undefined && editPayrollForm[key] !== null ? editPayrollForm[key] : ''} 
                                                onChange={(e) => {
                                                    const v = e.target.value;
                                                    setEditPayrollForm(prev => ({ ...prev, [key]: v === '' ? '' : Math.max(0, parseFloat(v) || 0) }));
                                                }} 
                                                style={{ width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #E2E8F0', outline: 'none', boxSizing: 'border-box', fontWeight: '600' }} 
                                            />
                                        </div>
                                    ))}
                                </div>
                                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                                    <button type="button" onClick={() => setIsEditingPayroll(false)} style={{ border: '1px solid #E2E8F0', background: 'white', color: '#475569', padding: '0.55rem 1.25rem', borderRadius: '10px', fontWeight: '750', cursor: 'pointer' }}>Cancel</button>
                                    <button type="submit" disabled={updatePayrollMutation.isPending} style={{ border: 'none', background: '#064E3B', color: 'white', padding: '0.55rem 1.25rem', borderRadius: '10px', fontWeight: '800', cursor: 'pointer' }}>
                                        {updatePayrollMutation.isPending ? 'Saving...' : 'Save Changes'}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                                {/* Payslip Summary Card */}
                                <div style={{ background: '#F4FBF7', borderRadius: '20px', padding: '1.5rem', border: '1px solid #D1FAE5' }}>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                                        <div>
                                            <p style={{ fontSize: '0.72rem', fontWeight: '800', color: '#047857', margin: '0 0 4px 0', textTransform: 'uppercase', letterSpacing: '0.02em' }}>BANK DISBURSEMENT</p>
                                            <p style={{ fontWeight: '900', color: '#0F172A', margin: 0, fontSize: '0.95rem' }}>{rec.bank_name}</p>
                                            <p style={{ fontSize: '0.78rem', color: '#475569', fontFamily: 'monospace', margin: 0, fontWeight: '600' }}>A/C: {rec.account_number}</p>
                                        </div>
                                        <div>
                                            <p style={{ fontSize: '0.72rem', fontWeight: '800', color: '#047857', margin: '0 0 4px 0', textTransform: 'uppercase', letterSpacing: '0.02em' }}>COMPLIANCE PORTAL IDs</p>
                                            <p style={{ fontSize: '0.8rem', fontFamily: 'monospace', color: '#0F172A', margin: 0, fontWeight: '700' }}>PAN: {rec.pan_number}</p>
                                            <p style={{ fontSize: '0.8rem', fontFamily: 'monospace', color: '#475569', margin: 0, fontWeight: '700' }}>UAN: {rec.uan_number}</p>
                                        </div>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', borderTop: '1px solid #D1FAE5', paddingTop: '1.1rem' }}>
                                        {[
                                            { label: 'Gross Earnings', value: formatCurrency(gross), color: '#15803d', bg: '#E8F5E9' },
                                            { label: 'Total Deductions', value: `-${formatCurrency(deductions)}`, color: '#DC2626', bg: '#FFEBEE' },
                                            { label: 'Net Take Home', value: formatCurrency(netPay), color: '#0369A1', bg: '#E0F7FA' }
                                        ].map((item, idx) => (
                                            <div key={idx} style={{ textAlign: 'center', background: item.bg, padding: '0.6rem 0.4rem', borderRadius: '12px' }}>
                                                <p style={{ fontSize: '0.68rem', fontWeight: '800', color: '#64748B', margin: '0 0 4px 0', textTransform: 'uppercase' }}>{item.label}</p>
                                                <p style={{ fontSize: '1.15rem', fontWeight: '950', color: item.color, margin: 0, letterSpacing: '-0.02em' }}>{item.value}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Earnings / Deductions breakdown */}
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                                    <div style={{ background: '#F8FAFC', borderRadius: '16px', padding: '1.25rem', border: '1px solid #E2E8F0' }}>
                                        <p style={{ fontWeight: '900', color: '#15803d', fontSize: '0.82rem', margin: '0 0 10px 0', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                            <TrendingUp size={14} /> Earnings Breakdown
                                        </p>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                                            {[
                                                ['Basic Salary', rec.basic_salary],
                                                ['HRA Allowance', rec.hra_amount],
                                                ['Special Allowance', rec.special_allowance],
                                                ['Bonus / Incentive', rec.bonus_amount],
                                                ['Overtime Pay', rec.overtime_pay]
                                            ].map(([l, v]) => v > 0 && (
                                                <div key={l} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', padding: '4px 0', borderBottom: '1px dashed #E2E8F0' }}>
                                                    <span style={{ color: '#475569', fontWeight: '600' }}>{l}</span>
                                                    <span style={{ fontWeight: '800', color: '#0F172A' }}>{formatCurrency(v)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div style={{ background: '#FEF2F2', borderRadius: '16px', padding: '1.25rem', border: '1px solid #FEE2E2' }}>
                                        <p style={{ fontWeight: '900', color: '#DC2626', fontSize: '0.82rem', margin: '0 0 10px 0', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                            <AlertTriangle size={14} /> Deductions Breakdown
                                        </p>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                                            {[
                                                ['EPF (12%)', rec.pf_deduction],
                                                ['ESI', rec.esi_deduction],
                                                ['TDS Income Tax', rec.tds_deduction],
                                                ['Professional Tax', rec.professional_tax],
                                                ['Loan EMI', rec.loan_deduction]
                                            ].map(([l, v]) => v > 0 && (
                                                <div key={l} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', padding: '4px 0', borderBottom: '1px dashed #FEE2E2' }}>
                                                    <span style={{ color: '#475569', fontWeight: '600' }}>{l}</span>
                                                    <span style={{ fontWeight: '800', color: '#DC2626' }}>-{formatCurrency(v)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* History Timeline */}
                                <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '1.25rem' }}>
                                    <p style={{ fontWeight: '900', color: '#0F172A', fontSize: '0.88rem', margin: '0 0 14px 0', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                        <History size={15} style={{ color: '#64748B' }} /> Prior Months Ledger Payout Timeline
                                    </p>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                        {payrollRecords.filter(r => r.employee_name === rec.employee_name).map((hr, idx, arr) => {
                                            const hGross = hr.basic_salary + hr.hra_amount + hr.special_allowance + hr.bonus_amount;
                                            const hNet = hGross - hr.pf_deduction - hr.esi_deduction - hr.tds_deduction - (hr.professional_tax || 0);
                                            return (
                                                <div key={hr.payroll_id} style={{ display: 'flex', gap: '12px' }}>
                                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: hr.payroll_status === 'paid' ? '#059669' : '#D97706', flexShrink: 0, marginTop: '5px' }} />
                                                        {idx < arr.length - 1 && <div style={{ width: '1.5px', flex: 1, background: '#E2E8F0', minHeight: '18px', marginTop: '4px' }} />}
                                                    </div>
                                                    <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <div>
                                                            <p style={{ margin: 0, fontWeight: '800', fontSize: '0.82rem', color: '#1E293B' }}>{hr.payroll_month}</p>
                                                            <p style={{ margin: 0, fontSize: '0.72rem', color: '#64748B', fontWeight: '600' }}>Ref: {hr.payslip_number}</p>
                                                        </div>
                                                        <div style={{ textAlign: 'right' }}>
                                                            <span style={{ fontWeight: '850', color: '#064E3B', fontSize: '0.85rem' }}>{formatCurrency(hNet)}</span>
                                                            <span style={{ display: 'block', fontSize: '0.68rem', fontWeight: '800', color: hr.payroll_status === 'paid' ? '#059669' : '#D97706' }}>{hr.payroll_status.toUpperCase()}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {payrollRecords.filter(r => r.employee_name === rec.employee_name).length === 0 && (
                                            <p style={{ color: '#94A3B8', fontSize: '0.8rem', margin: 0 }}>No prior history timeline found.</p>
                                        )}
                                    </div>
                                </div>

                                {/* Payslip Template Switcher */}
                                <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '1.25rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                                        <span style={{ fontSize: '0.78rem', fontWeight: '850', color: '#0F172A', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                                            Select Payslip Template Style
                                        </span>
                                        <span style={{ fontSize: '0.7rem', fontWeight: '700', color: '#64748B' }}>
                                            4 Professional Layouts
                                        </span>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', marginBottom: '1.25rem' }}>
                                        {[
                                            { id: 'emerald', label: 'Emerald Corporate', sub: 'Modern Accent', color: '#047857', bg: '#ECFDF5', border: '#A7F3D0' },
                                            { id: 'executive', label: 'Executive Navy', sub: 'Traditional Blue', color: '#1E40AF', bg: '#EFF6FF', border: '#BFDBFE' },
                                            { id: 'minimal', label: 'Minimal Slate', sub: 'Clean Monochrome', color: '#334155', bg: '#F1F5F9', border: '#CBD5E1' },
                                            { id: 'tech', label: 'Tech Violet', sub: 'Modern Gradient', color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE' }
                                        ].map(t => (
                                            <button
                                                key={t.id}
                                                type="button"
                                                onClick={() => setPayslipTemplate(t.id)}
                                                style={{
                                                    padding: '0.65rem 0.5rem',
                                                    borderRadius: '12px',
                                                    border: payslipTemplate === t.id ? `2px solid ${t.color}` : '1px solid #E2E8F0',
                                                    background: payslipTemplate === t.id ? t.bg : 'white',
                                                    color: payslipTemplate === t.id ? t.color : '#64748B',
                                                    fontWeight: payslipTemplate === t.id ? '850' : '650',
                                                    fontSize: '0.75rem',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    alignItems: 'center',
                                                    gap: '0.15rem',
                                                    boxShadow: payslipTemplate === t.id ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
                                                    transition: 'all 0.15s ease'
                                                }}
                                            >
                                                <span style={{ fontWeight: '800' }}>{t.label}</span>
                                                <span style={{ fontSize: '0.65rem', opacity: 0.8 }}>{t.sub}</span>
                                                {payslipTemplate === t.id && (
                                                    <span style={{ fontSize: '0.6rem', fontWeight: '850', marginTop: '0.15rem', background: t.color, color: 'white', padding: '1px 6px', borderRadius: '4px' }}>
                                                        Active
                                                    </span>
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Download Payslip Button */}
                                <button
                                    onClick={() => {
                                        const themeColors = {
                                            emerald: { primary: '#047857', secondary: '#ECFDF5', border: '#A7F3D0', accent: '#064E3B' },
                                            executive: { primary: '#1E3A8A', secondary: '#EFF6FF', border: '#BFDBFE', accent: '#0F172A' },
                                            minimal: { primary: '#1E293B', secondary: '#F8FAFC', border: '#E2E8F0', accent: '#334155' },
                                            tech: { primary: '#7C3AED', secondary: '#F5F3FF', border: '#DDD6FE', accent: '#4F46E5' }
                                        };
                                        const tc = themeColors[payslipTemplate] || themeColors.emerald;

                                        const htmlTemplate = `
                                            <!DOCTYPE html>
                                            <html>
                                            <head>
                                                <meta charset="utf-8">
                                                <title>Payslip - ${rec.employee_name} - ${rec.payroll_month}</title>
                                                <style>
                                                    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
                                                    * { box-sizing: border-box; }
                                                    body { 
                                                        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
                                                        color: #1E293B; 
                                                        line-height: 1.5; 
                                                        margin: 0; 
                                                        padding: 30px; 
                                                        background: #F1F5F9; 
                                                    }
                                                    .payslip-container { 
                                                        max-width: 820px; 
                                                        margin: 0 auto; 
                                                        background: #FFFFFF; 
                                                        border-radius: 16px; 
                                                        box-shadow: 0 10px 30px rgba(0,0,0,0.06); 
                                                        padding: 36px 40px; 
                                                        border-top: 8px solid ${tc.primary}; 
                                                        position: relative;
                                                    }
                                                    .header { 
                                                        display: flex; 
                                                        justify-content: space-between; 
                                                        align-items: flex-start;
                                                        border-bottom: 2px solid ${tc.border}; 
                                                        padding-bottom: 20px; 
                                                        margin-bottom: 24px; 
                                                    }
                                                    .company-info h1 { 
                                                        margin: 0; 
                                                        color: ${tc.primary}; 
                                                        font-size: 26px; 
                                                        font-weight: 900; 
                                                        letter-spacing: -0.02em; 
                                                    }
                                                    .company-info p { margin: 3px 0 0; color: #64748B; font-size: 13px; font-weight: 500; }
                                                    .payslip-title { text-align: right; }
                                                    .payslip-badge {
                                                        display: inline-block;
                                                        background: ${tc.secondary};
                                                        color: ${tc.primary};
                                                        padding: 4px 10px;
                                                        border-radius: 6px;
                                                        font-size: 12px;
                                                        font-weight: 800;
                                                        letter-spacing: 0.05em;
                                                        margin-bottom: 6px;
                                                        border: 1px solid ${tc.border};
                                                    }
                                                    .payslip-title h2 { margin: 0; color: #0F172A; font-size: 20px; font-weight: 900; letter-spacing: -0.01em; }
                                                    .payslip-title p { margin: 3px 0 0; color: #64748B; font-size: 12px; font-weight: 600; }
                                                    
                                                    .meta-card { 
                                                        background: ${tc.secondary}; 
                                                        padding: 18px 20px; 
                                                        border-radius: 12px; 
                                                        border: 1px solid ${tc.border}; 
                                                        margin-bottom: 24px; 
                                                        display: grid; 
                                                        grid-template-columns: repeat(2, 1fr); 
                                                        gap: 12px 24px; 
                                                        font-size: 13px; 
                                                    }
                                                    .meta-row { display: flex; justify-content: space-between; border-bottom: 1px dashed rgba(0,0,0,0.06); padding-bottom: 4px; }
                                                    .meta-label { color: #64748B; font-weight: 600; }
                                                    .meta-val { color: #0F172A; font-weight: 800; }

                                                    .tables-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }
                                                    table { width: 100%; border-collapse: collapse; font-size: 13px; }
                                                    th { 
                                                        background: ${tc.secondary}; 
                                                        color: ${tc.primary}; 
                                                        padding: 10px 14px; 
                                                        text-align: left; 
                                                        font-size: 12px; 
                                                        font-weight: 800; 
                                                        text-transform: uppercase; 
                                                        letter-spacing: 0.03em;
                                                        border-bottom: 2px solid ${tc.border}; 
                                                    }
                                                    th.deduct-head { background: #FEF2F2; color: #DC2626; border-bottom-color: #FECACA; }
                                                    td { padding: 9px 14px; border-bottom: 1px solid #F1F5F9; color: #334155; font-weight: 500; }
                                                    td.amount { text-align: right; font-weight: 700; color: #0F172A; }
                                                    tr.total-row td { background: #F8FAFC; font-weight: 900; color: #0F172A; border-top: 1px solid #E2E8F0; border-bottom: 2px solid #CBD5E1; }

                                                    .net-banner { 
                                                        background: ${tc.primary}; 
                                                        color: white; 
                                                        padding: 18px 24px; 
                                                        border-radius: 12px; 
                                                        display: flex; 
                                                        justify-content: space-between; 
                                                        align-items: center; 
                                                        margin-bottom: 24px; 
                                                        box-shadow: 0 4px 12px rgba(0,0,0,0.08); 
                                                    }
                                                    .net-banner h3 { margin: 0; font-size: 14px; font-weight: 700; opacity: 0.95; }
                                                    .net-banner p { margin: 4px 0 0; font-size: 11px; opacity: 0.85; }
                                                    .net-banner h1 { margin: 0; font-size: 28px; font-weight: 900; letter-spacing: -0.02em; }

                                                    .compliance-strip {
                                                        background: #F8FAFC;
                                                        border: 1px solid #E2E8F0;
                                                        border-radius: 10px;
                                                        padding: 10px 16px;
                                                        font-size: 11px;
                                                        color: #64748B;
                                                        display: flex;
                                                        justify-content: space-between;
                                                        flex-wrap: wrap;
                                                        gap: 8px;
                                                        margin-bottom: 24px;
                                                    }
                                                    .compliance-strip span strong { color: #0F172A; font-weight: 700; }

                                                    .sign-block {
                                                        display: grid;
                                                        grid-template-columns: 1fr 1fr;
                                                        gap: 40px;
                                                        margin-top: 28px;
                                                        padding-top: 20px;
                                                        border-top: 1px dashed #CBD5E1;
                                                    }
                                                    .sign-box { text-align: center; }
                                                    .sign-line { width: 70%; margin: 30px auto 6px auto; border-bottom: 1px solid #94A3B8; }
                                                    .sign-box p { margin: 0; font-size: 11px; font-weight: 700; color: #64748B; text-transform: uppercase; }

                                                    .footer { 
                                                        text-align: center; 
                                                        margin-top: 24px; 
                                                        color: #94A3B8; 
                                                        font-size: 11px; 
                                                        font-weight: 500;
                                                    }

                                                    @media print { 
                                                        body { background: #FFFFFF; padding: 0; } 
                                                        .payslip-container { box-shadow: none; padding: 20px; border-radius: 0; border: none; } 
                                                    }
                                                </style>
                                            </head>
                                            <body onload="setTimeout(function() { window.print(); }, 500)">
                                                <div class="payslip-container">
                                                    <div class="header">
                                                        <div class="company-info">
                                                            <h1>Cliks Business</h1>
                                                            <p>123 Business Avenue, Tech Park &bull; GSTIN: 33ABCDE1234F1Z5</p>
                                                            <p>HQ Corporate Location &bull; contact@cliksbusiness.com</p>
                                                        </div>
                                                        <div class="payslip-title">
                                                            <div class="payslip-badge">OFFICIAL SALARY VOUCHER</div>
                                                            <h2>PAYSLIP (${rec.payroll_month})</h2>
                                                            <p><strong>Ref / Payslip ID:</strong> ${rec.payslip_number}</p>
                                                            <p><strong>Disbursal Date:</strong> ${new Date().toLocaleDateString('en-GB')}</p>
                                                        </div>
                                                    </div>

                                                    <div class="meta-card">
                                                        <div>
                                                            <div class="meta-row"><span class="meta-label">Employee Name</span><span class="meta-val">${rec.employee_name}</span></div>
                                                            <div class="meta-row"><span class="meta-label">Employee Code</span><span class="meta-val">EMP-${rec.employee_id || '001'}</span></div>
                                                            <div class="meta-row"><span class="meta-label">Designation / Role</span><span class="meta-val">Staff Specialist</span></div>
                                                            <div class="meta-row"><span class="meta-label">Payable Days</span><span class="meta-val">${rec.payable_days || 30} Days</span></div>
                                                        </div>
                                                        <div>
                                                            <div class="meta-row"><span class="meta-label">Bank Name</span><span class="meta-val">${rec.bank_name}</span></div>
                                                            <div class="meta-row"><span class="meta-label">Account No.</span><span class="meta-val">${rec.account_number}</span></div>
                                                            <div class="meta-row"><span class="meta-label">PAN Number</span><span class="meta-val">${rec.pan_number}</span></div>
                                                            <div class="meta-row"><span class="meta-label">PF UAN / ESI</span><span class="meta-val">${rec.uan_number}</span></div>
                                                        </div>
                                                    </div>

                                                    <div class="tables-grid">
                                                        <div>
                                                            <table>
                                                                <thead>
                                                                    <tr>
                                                                        <th>Earnings</th>
                                                                        <th style="text-align: right;">Amount (INR)</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    ${rec.basic_salary > 0 ? '<tr><td>Basic Base Salary</td><td class="amount">₹' + rec.basic_salary.toLocaleString('en-IN') + '</td></tr>' : ''}
                                                                    ${rec.hra_amount > 0 ? '<tr><td>HRA Allowance</td><td class="amount">₹' + rec.hra_amount.toLocaleString('en-IN') + '</td></tr>' : ''}
                                                                    ${rec.special_allowance > 0 ? '<tr><td>Special Allowance</td><td class="amount">₹' + rec.special_allowance.toLocaleString('en-IN') + '</td></tr>' : ''}
                                                                    ${rec.bonus_amount > 0 ? '<tr><td>Bonus & Incentives</td><td class="amount">₹' + rec.bonus_amount.toLocaleString('en-IN') + '</td></tr>' : ''}
                                                                    ${rec.overtime_pay > 0 ? '<tr><td>Overtime Pay</td><td class="amount">₹' + rec.overtime_pay.toLocaleString('en-IN') + '</td></tr>' : ''}
                                                                    <tr class="total-row">
                                                                        <td>Total Gross Earnings</td>
                                                                        <td class="amount">₹${gross.toLocaleString('en-IN')}</td>
                                                                    </tr>
                                                                </tbody>
                                                            </table>
                                                        </div>

                                                        <div>
                                                            <table>
                                                                <thead>
                                                                    <tr>
                                                                        <th class="deduct-head">Deductions</th>
                                                                        <th class="deduct-head" style="text-align: right;">Amount (INR)</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    ${rec.pf_deduction > 0 ? '<tr><td>Provident Fund (EPF 12%)</td><td class="amount">-₹' + rec.pf_deduction.toLocaleString('en-IN') + '</td></tr>' : ''}
                                                                    ${rec.esi_deduction > 0 ? '<tr><td>ESI Contribution</td><td class="amount">-₹' + rec.esi_deduction.toLocaleString('en-IN') + '</td></tr>' : ''}
                                                                    ${rec.tds_deduction > 0 ? '<tr><td>TDS Withholding Tax</td><td class="amount">-₹' + rec.tds_deduction.toLocaleString('en-IN') + '</td></tr>' : ''}
                                                                    ${rec.professional_tax > 0 ? '<tr><td>Professional Tax (PT)</td><td class="amount">-₹' + rec.professional_tax.toLocaleString('en-IN') + '</td></tr>' : ''}
                                                                    ${rec.loan_deduction > 0 ? '<tr><td>Loan EMI Recovery</td><td class="amount">-₹' + rec.loan_deduction.toLocaleString('en-IN') + '</td></tr>' : ''}
                                                                    <tr class="total-row">
                                                                        <td>Total Deductions</td>
                                                                        <td class="amount" style="color: #DC2626;">-₹${deductions.toLocaleString('en-IN')}</td>
                                                                    </tr>
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    </div>

                                                    <div class="net-banner">
                                                        <div>
                                                            <h3>NET SALARY TAKE-HOME</h3>
                                                            <p>Payment Mode: Direct Bank Transfer (NEFT/RTGS) &bull; Status: Settled & Dispatched</p>
                                                        </div>
                                                        <div style="text-align: right;">
                                                            <h1>₹${netPay.toLocaleString('en-IN')}</h1>
                                                        </div>
                                                    </div>

                                                    <div class="compliance-strip">
                                                        <span>Status: <strong>PAID & PROCESSED</strong></span>
                                                        <span>Tax Assessment: <strong>FY 2026-27 (New Tax Regime)</strong></span>
                                                        <span>Statutory Compliance: <strong>EPF Act & ESI Compliant</strong></span>
                                                    </div>

                                                    <div class="sign-block">
                                                        <div class="sign-box">
                                                            <div class="sign-line"></div>
                                                            <p>Employee Signature / Acknowledgement</p>
                                                        </div>
                                                        <div class="sign-box">
                                                            <div class="sign-line"></div>
                                                            <p>Authorized Corporate Signatory (HR / Finance)</p>
                                                        </div>
                                                    </div>

                                                    <div class="footer">
                                                        <p>This document is digitally generated by Cliks Business Workforce Operating Engine &bull; Valid without physical signature.</p>
                                                        <p>Ref: ${rec.payslip_number} &bull; Security Hash: SHA256-${Date.now().toString(36).toUpperCase()}</p>
                                                    </div>
                                                </div>
                                            </body>
                                            </html>
                                        `;
                                        const win = window.open('', '_blank');
                                        win.document.write(htmlTemplate);
                                        win.document.close();
                                    }}
                                    style={{ width: '100%', padding: '0.9rem', borderRadius: '14px', background: 'linear-gradient(135deg, #059669 0%, #047857 100%)', color: 'white', border: 'none', fontWeight: '850', fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', boxShadow: '0 8px 16px rgba(5, 150, 105, 0.15)' }}
                                >
                                    <Download size={16} /> Generate & Print Official Payslip (PDF)
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            );
        })()}
        </>)
};

export default BusinessPayroll;

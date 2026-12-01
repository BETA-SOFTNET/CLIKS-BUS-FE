import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
    Calendar as CalendarIcon, 
    Plus, 
    Search, 
    Filter, 
    ArrowUpRight, 
    ArrowDownRight, 
    Clock, 
    CheckCircle2, 
    X, 
    Loader2, 
    User, 
    IndianRupee,
    Trash2,
    MoreVertical,
    ChevronRight,
    AlertCircle,
    Phone,
    Mail,
    Building2,
    Repeat,
    Home,
    Briefcase,
    Zap,
    TrendingUp,
    Sparkles,
    Send
} from 'lucide-react';
import { plannedPaymentsService, peopleService } from '../services';
import { customConfirm } from '../utils/customConfirm';
import { useCurrency } from '../context';
import '../App.css';

// Client-side BNX Mail fallback helper if backend mail dispatch could not reach BNX Mail or lacked token
const dispatchBnxMailClientFallback = async (mailStatus) => {
    if (!mailStatus || (mailStatus.sent && mailStatus.sent.length > 0)) {
        return mailStatus;
    }
    const recipients = mailStatus.intendedRecipients || [];
    const payload = mailStatus.emailPayload;
    const bnxToken = localStorage.getItem('bnx_auth_token');
    if (!bnxToken || !payload || recipients.length === 0) {
        return mailStatus;
    }

    const authHeader = bnxToken.startsWith('Bearer ') ? bnxToken : `Bearer ${bnxToken}`;
    const sent = [...(mailStatus.sent || [])];
    const failed = [];

    for (const toEmail of recipients) {
        try {
            const res = await fetch('https://api.bnxmail.com/api/mail/send', {
                method: 'POST',
                headers: {
                    'Authorization': authHeader,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    to: toEmail,
                    subject: payload.subject,
                    body: payload.htmlBody,
                    isHtml: true,
                    fromName: payload.fromName || 'Cliks Business Finance'
                })
            });
            if (!res.ok) {
                const errJson = await res.json().catch(() => ({}));
                throw new Error(errJson.message || `HTTP ${res.status}`);
            }
            sent.push(toEmail);
        } catch (err) {
            failed.push({ email: toEmail, error: err.message });
        }
    }

    return { ...mailStatus, sent, failed };
};

const BusinessPaymentPlan = () => {
    const { currency, formatCurrency } = useCurrency();
    const queryClient = useQueryClient();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeFilter, setActiveFilter] = useState('ALL'); // ALL, SEND, RECEIVE
    const filterType = activeFilter;
    const setFilterType = setActiveFilter;

    // Duplicate prevention state & Manual Send Mail Modal state
    const [markingPlanId, setMarkingPlanId] = useState(null);
    const [sendMailModalPlan, setSendMailModalPlan] = useState(null);
    const [sendMailForm, setSendMailForm] = useState({ to: '', message: '' });
    const [isSendingManualMail, setIsSendingManualMail] = useState(false);

    const [formData, setFormData] = useState({
        person_id: '',
        recipient_email: '',
        name: '', // Display name for the plan
        amount: '',
        due_date: new Date().toISOString().split('T')[0],
        type: 'SEND', // SEND or RECEIVE
        frequency: 'monthly', // 'monthly', 'one_time', 'weekly', 'quarterly', 'yearly'
        category: 'Rent',
        description: ''
    });

    const [isAddPersonModalOpen, setIsAddPersonModalOpen] = useState(false);
    const [personForm, setPersonForm] = useState({
        name: '',
        phone: '',
        role_type: 'friend',
        relationship: '',
        company: '',
        email: '',
        contact_info: ''
    });

    const serializeContactMeta = (status, loyaltyPoints) => {
        return JSON.stringify({
            status: status || 'active',
            loyalty_points: parseInt(loyaltyPoints) || 0
        });
    };

    const createPersonMutation = useMutation({
        mutationFn: (data) => peopleService.createPerson(data),
        onSuccess: (newPerson) => {
            queryClient.invalidateQueries({ queryKey: ['people-list'] });
            const newPersonId = newPerson.id || newPerson.data?.id;
            if (newPersonId) {
                setFormData(prev => ({ ...prev, person_id: newPersonId.toString() }));
            }
            setIsAddPersonModalOpen(false);
            setPersonForm({
                name: '',
                phone: '',
                role_type: 'friend',
                relationship: '',
                company: '',
                email: '',
                contact_info: ''
            });
        },
        onError: (err) => {
            alert(err?.response?.data?.message || 'Error enrolling contact. Please check the inputs.');
        }
    });

    const handleAddPersonSubmit = (e) => {
        e.preventDefault();
        const payload = {
            ...personForm,
            role_type: personForm.role_type || 'friend',
            contact_info: serializeContactMeta('active', 0)
        };
        createPersonMutation.mutate(payload);
    };

    // Queries
    const { data: plans = [], isLoading } = useQuery({
        queryKey: ['planned-payments'],
        queryFn: async () => {
            const res = await plannedPaymentsService.getPayments();
            // getPayments() already unwraps the response — returns rows array directly
            return Array.isArray(res) ? res : (res.rows || res.data || []);
        }
    });

    const { data: people = [] } = useQuery({
        queryKey: ['people-list'],
        queryFn: async () => {
            const res = await peopleService.getPeople();
            // peopleService.getPeople() already unwraps the response and returns the rows array directly
            return Array.isArray(res) ? res : (res.rows || res.data || []);
        }
    });

    // Mutations
    const createMutation = useMutation({
        mutationFn: plannedPaymentsService.createPayment,
        onSuccess: async (data) => {
            queryClient.invalidateQueries({ queryKey: ['planned-payments'] });
            const freqNote = formData.frequency === 'monthly' ? ' (Recurring Monthly)' : '';
            const planName = data?.name || formData.name;
            let mailStatus = data?.mailStatus;
            if (mailStatus && (!mailStatus.sent || mailStatus.sent.length === 0) && mailStatus.intendedRecipients?.length > 0) {
                mailStatus = await dispatchBnxMailClientFallback(mailStatus);
            }
            closeModal();
            if (mailStatus?.sent?.length > 0) {
                alert(`✅ Payment "${planName}" scheduled${freqNote}! Notification email sent to ${mailStatus.sent.join(', ')}.`);
            } else if (mailStatus?.intendedRecipients?.length > 0) {
                alert(`✅ Payment "${planName}" scheduled${freqNote}, but email delivery failed (${mailStatus?.failed?.[0]?.error || mailStatus?.skippedReason || 'Check BNX session'}). You can click "Send Mail" anytime.`);
            } else {
                alert(`✅ Payment "${planName}" scheduled successfully${freqNote}!`);
            }
        },
        onError: (err) => {
            alert(err?.response?.data?.message || 'Failed to schedule payment. Please try again.');
        }
    });

    const markPaidMutation = useMutation({
        mutationFn: plannedPaymentsService.markAsPaid,
        onMutate: (id) => {
            setMarkingPlanId(id);
        },
        onSettled: () => {
            setMarkingPlanId(null);
        },
        onSuccess: async (data) => {
            queryClient.invalidateQueries({ queryKey: ['planned-payments'] });
            let mailStatus = data?.mailStatus;
            if (mailStatus && (!mailStatus.sent || mailStatus.sent.length === 0) && mailStatus.intendedRecipients?.length > 0) {
                mailStatus = await dispatchBnxMailClientFallback(mailStatus);
            }
            const mailNote = mailStatus?.sent?.length > 0 ? ` Email sent to ${mailStatus.sent.join(', ')}.` : '';
            if (data?.nextRecurringPayment) {
                alert(`✅ Payment marked as paid! Next monthly cycle scheduled for ${data.nextRecurringPayment.due_date}.${mailNote}`);
            } else {
                alert(`✅ Payment marked as paid!${mailNote}`);
            }
        },
        onError: (err) => {
            alert(err?.response?.data?.message || 'Failed to mark payment as paid.');
        }
    });

    const handleMarkAsPaid = (planId) => {
        if (markingPlanId === planId || markPaidMutation.isPending) return;
        markPaidMutation.mutate(planId);
    };

    const openSendMailModal = (plan) => {
        const defaultEmail = plan.recipient_email || plan.person_email || '';
        setSendMailForm({
            to: defaultEmail,
            message: ''
        });
        setSendMailModalPlan(plan);
    };

    const handleManualSendMail = async (e) => {
        e.preventDefault();
        if (!sendMailModalPlan || isSendingManualMail) return;
        const targetEmail = (sendMailForm.to || '').trim().toLowerCase();
        if (!targetEmail || !targetEmail.includes('@')) {
            alert('Please enter a valid intended email address (e.g. user@bnxmail.com).');
            return;
        }

        setIsSendingManualMail(true);
        try {
            const res = await plannedPaymentsService.sendMail(sendMailModalPlan.id, {
                to: targetEmail,
                message: sendMailForm.message?.trim() || undefined
            });
            queryClient.invalidateQueries({ queryKey: ['planned-payments'] });

            let mailStatus = res?.mailStatus;
            if (mailStatus && (!mailStatus.sent || mailStatus.sent.length === 0)) {
                mailStatus = await dispatchBnxMailClientFallback({
                    ...mailStatus,
                    intendedRecipients: [targetEmail]
                });
            }

            if (mailStatus?.sent?.length > 0) {
                alert(`✉️ Notification mail sent to ${mailStatus.sent.join(', ')}!`);
                setSendMailModalPlan(null);
            } else {
                const errDetail = mailStatus?.failed?.[0]?.error || mailStatus?.skippedReason || 'BNX Mail API rejected or failed the request.';
                alert(`⚠️ Could not deliver email to ${targetEmail}: ${errDetail}`);
            }
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to send email notification.');
        } finally {
            setIsSendingManualMail(false);
        }
    };

    const deleteMutation = useMutation({
        mutationFn: plannedPaymentsService.deletePayment,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['planned-payments'] });
        }
    });

    const closeModal = () => {
        setIsModalOpen(false);
        setFormData({
            person_id: '',
            recipient_email: '',
            name: '',
            amount: '',
            due_date: new Date().toISOString().split('T')[0],
            type: 'SEND',
            frequency: 'monthly',
            category: 'Rent',
            description: ''
        });
    };

    const handleDelete = async (id) => {
        if (await customConfirm('Are you sure you want to cancel this scheduled payment?')) {
            deleteMutation.mutate(id);
        }
    };

    const metrics = React.useMemo(() => {
        const schedulesList = plans || [];
        let totalScheduled = schedulesList.length;
        let toSendPendingTotal = 0;
        let toReceivePendingTotal = 0;
        let paidSendTotal = 0;
        let paidReceiveTotal = 0;
        let pendingCount = 0;
        let paidCount = 0;
        let monthlyCount = 0;

        schedulesList.forEach((item) => {
            // 1. Sanitize amount safely
            const rawAmt = item.amount ?? item.value ?? item.total_amount ?? 0;
            const amount = typeof rawAmt === 'string' 
                ? parseFloat(rawAmt.replace(/[^0-9.]/g, '')) || 0 
                : Number(rawAmt) || 0;

            // 2. Normalize direction / transaction type
            const direction = String(item.direction || item.type || item.entry_type || item.flow || item.category || '').toUpperCase();
            const isReceive = 
                direction === 'RECEIVE' || 
                direction === 'INWARD' || 
                direction === 'INCOMING' || 
                direction === 'IN' ||
                item.is_receive === true ||
                String(item.flow || '').toLowerCase() === 'in';

            const isSend = 
                direction === 'SEND' || 
                direction === 'OUTWARD' || 
                direction === 'OUTGOING' || 
                direction === 'OUT' ||
                item.is_send === true ||
                String(item.flow || '').toLowerCase() === 'out';

            // 3. Status checks
            const status = String(item.status || 'PENDING').toUpperCase();
            const isPaid = status === 'PAID';
            if (isPaid) {
                paidCount += 1;
            } else {
                pendingCount += 1;
            }

            // 4. Monthly recurring count (active pending recurring plans)
            const isMonthly = item.frequency === 'monthly' || String(item.name || '').toLowerCase().includes('rent') || String(item.category || '').toLowerCase().includes('rent');
            if (isMonthly && !isPaid) {
                monthlyCount += 1;
            }

            // 5. Accumulate upcoming (PENDING) vs settled (PAID) totals so recurring payments marked paid do not inflate upcoming Total Outward
            if (isReceive) {
                if (isPaid) paidReceiveTotal += amount;
                else toReceivePendingTotal += amount;
            } else if (isSend) {
                if (isPaid) paidSendTotal += amount;
                else toSendPendingTotal += amount;
            }
        });

        return {
            totalScheduled,
            toSendTotal: toSendPendingTotal,
            toReceiveTotal: toReceivePendingTotal,
            paidSendTotal,
            paidReceiveTotal,
            pendingCount,
            paidCount,
            monthlyCount
        };
    }, [plans]);

    const stats = {
        totalScheduled: metrics.totalScheduled,
        toSend: metrics.toSendTotal,
        toSendTotal: metrics.toSendTotal,
        toReceive: metrics.toReceiveTotal,
        toReceiveTotal: metrics.toReceiveTotal,
        paidSendTotal: metrics.paidSendTotal,
        paidReceiveTotal: metrics.paidReceiveTotal,
        pendingCount: metrics.pendingCount,
        paidCount: metrics.paidCount,
        monthlyCount: metrics.monthlyCount
    };

    const filteredPlans = React.useMemo(() => {
        const schedulesList = plans || [];
        return schedulesList.filter(p => {
            const matchesSearch = !searchTerm || 
                p.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                p.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                p.category?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                p.person_name?.toLowerCase().includes(searchTerm.toLowerCase());

            const direction = String(p.direction || p.type || p.entry_type || p.flow || '').toUpperCase();
            const isReceive = direction === 'RECEIVE' || direction === 'INWARD' || direction === 'INCOMING' || p.is_receive === true || String(p.flow || '').toLowerCase() === 'in';
            const isSend = direction === 'SEND' || direction === 'OUTWARD' || direction === 'OUTGOING' || p.is_send === true || String(p.flow || '').toLowerCase() === 'out';
            const isMonthly = p.frequency === 'monthly' || String(p.name || '').toLowerCase().includes('rent') || String(p.category || '').toLowerCase().includes('rent');

            const active = (activeFilter || 'ALL').toUpperCase();
            if (active === 'ALL') return matchesSearch;
            if (active === 'SEND') return matchesSearch && isSend;
            if (active === 'RECEIVE') return matchesSearch && isReceive;
            if (active === 'MONTHLY') return matchesSearch && isMonthly;
            return matchesSearch;
        });
    }, [plans, searchTerm, activeFilter]);

    return (
        <div style={{ padding: '1.25rem 2.5rem', background: '#F0F9F4', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            {/* Header */}
            <div style={{ display: 'flex', flexShrink: 0, justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                        <div style={{ width: '42px', height: '42px', borderRadius: '14px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 8px 16px rgba(27, 107, 58, 0.2)' }}>
                            <CalendarIcon size={22} />
                        </div>
                        <h1 style={{ fontSize: '2rem', fontWeight: '850', color: '#064E3B', letterSpacing: '-0.02em' }}>Payment Planner</h1>
                    </div>
                    <p style={{ color: '#475569', fontSize: '1.05rem', fontWeight: '500' }}>Schedule and manage upcoming transfers and collections with ease.</p>
                </div>
                <button 
                    onClick={() => setIsModalOpen(true)}
                    style={{ 
                        display: 'flex', alignItems: 'center', gap: '0.6rem', 
                        padding: '0.85rem 1.75rem', borderRadius: '14px', 
                        background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', 
                        fontWeight: '700', cursor: 'pointer',
                        boxShadow: '0 10px 20px rgba(27, 107, 58, 0.25)',
                        transition: 'transform 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                >
                    <Plus size={20} />
                    Schedule Payment
                </button>
            </div>

            {/* Quick Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem', marginBottom: '2rem' }}>
                {[
                    {
                        label: 'Total Scheduled',
                        value: stats.pendingCount,
                        sub: `${stats.paidCount} Paid • ${stats.totalScheduled} Total`,
                        icon: CalendarIcon,
                        color: '#1B6B3A',
                        bg: '#DCF2E4'
                    },
                    {
                        label: 'Total Outward',
                        value: formatCurrency(stats.toSend),
                        sub: stats.paidSendTotal > 0 ? `Paid: ${formatCurrency(stats.paidSendTotal)}` : 'Upcoming Pending',
                        icon: ArrowUpRight,
                        color: '#EF4444',
                        bg: '#FEE2E2'
                    },
                    {
                        label: 'Total Inward',
                        value: formatCurrency(stats.toReceive),
                        sub: stats.paidReceiveTotal > 0 ? `Received: ${formatCurrency(stats.paidReceiveTotal)}` : 'Upcoming Pending',
                        icon: ArrowDownRight,
                        color: '#10B981',
                        bg: '#D1FAE5'
                    },
                    {
                        label: 'Monthly / Rent Plans',
                        value: stats.monthlyCount,
                        sub: 'Active Recurring',
                        icon: Repeat,
                        color: '#7C3AED',
                        bg: '#F5F3FF'
                    }
                ].map((stat, idx) => (
                    <div key={idx} style={{ background: 'white', padding: '1.25rem', borderRadius: '20px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', minWidth: 0, overflow: 'hidden' }}>
                        <div style={{ minWidth: 0, flex: 1, marginRight: '0.5rem' }}>
                            <p style={{ fontSize: '0.72rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', margin: 0 }}>{stat.label}</p>
                            <h3 style={{ fontSize: '1.45rem', fontWeight: '900', color: '#1E293B', margin: '0.2rem 0 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={String(stat.value)}>{stat.value}</h3>
                            <p style={{ fontSize: '0.72rem', fontWeight: '600', color: '#64748B', margin: '0.2rem 0 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{stat.sub}</p>
                        </div>
                        <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: stat.bg, color: stat.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <stat.icon size={24} />
                        </div>
                    </div>
                ))}
            </div>

            {/* Filters and List */}
            <div style={{ flex: 1, minHeight: 0, background: 'white', borderRadius: '28px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ padding: '1.5rem', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    {/* Subtab Filter Switcher */}
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveFilter('ALL')}
                            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                                activeFilter === 'ALL'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold'
                                    : 'bg-white text-gray-600 hover:text-gray-900 border border-gray-200'
                            }`}
                        >
                            All
                        </button>

                        {/* Send Filter Button */}
                        <button
                            type="button"
                            onClick={() => setActiveFilter('SEND')}
                            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                                activeFilter === 'SEND'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold'
                                    : 'bg-white text-gray-600 hover:text-gray-900 border border-gray-200'
                            }`}
                        >
                            Send
                        </button>

                        {/* Receive Filter Button */}
                        <button
                            type="button"
                            onClick={() => setActiveFilter('RECEIVE')}
                            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                                activeFilter === 'RECEIVE'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold'
                                    : 'bg-white text-gray-600 hover:text-gray-900 border border-gray-200'
                            }`}
                        >
                            Receive
                        </button>

                        {/* Monthly / Rent Filter Button */}
                        <button
                            type="button"
                            onClick={() => setActiveFilter('MONTHLY')}
                            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                                activeFilter === 'MONTHLY'
                                    ? 'bg-purple-50 text-purple-700 border border-purple-300 font-bold'
                                    : 'bg-white text-gray-600 hover:text-gray-900 border border-gray-200'
                            }`}
                        >
                            <Repeat size={12} /> Monthly / Rent
                        </button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', background: '#F8FAFC', padding: '0.5rem 1rem', borderRadius: '12px', width: '300px' }}>
                        <Search size={18} color="#94A3B8" />
                        <input 
                            placeholder="Search schedules..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{ background: 'transparent', border: 'none', outline: 'none', marginLeft: '0.75rem', width: '100%', fontSize: '0.9rem' }}
                        />
                    </div>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: '1rem' }}>
                    {isLoading ? (
                        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Loader2 className="animate-spin" color="#1B6B3A" /></div>
                    ) : filteredPlans.length === 0 ? (
                        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>
                            <CalendarIcon size={48} style={{ marginBottom: '1rem', opacity: 0.5 }} />
                            <p style={{ fontWeight: '600' }}>No scheduled payments found.</p>
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.75rem' }}>
                            {filteredPlans.map(plan => {
                                const item = plan;
                                const direction = String(plan.direction || plan.type || plan.entry_type || '').toUpperCase();
                                const isSend = direction === 'SEND' || direction === 'OUTWARD' || direction === 'OUTGOING' || plan.is_send === true || String(plan.flow || '').toLowerCase() === 'out';
                                return (
                                <div key={plan.id} style={{ padding: '1.25rem', background: '#F8FAFC', borderRadius: '20px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                                        <div style={{ 
                                            width: '50px', height: '50px', borderRadius: '15px', 
                                            background: isSend ? '#FEE2E2' : '#DCF2E4',
                                            color: isSend ? '#EF4444' : '#1B6B3A',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                                        }}>
                                            {isSend ? <ArrowUpRight size={24} /> : <ArrowDownRight size={24} />}
                                        </div>
                                        <div>
                                            <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: '#1E293B' }}>{item.referenceName || item.name}</h4>
                                            {(item.description || item.notes) && (
                                                <p 
                                                    className="text-xs text-gray-500 mt-1 font-medium line-clamp-2"
                                                    style={{ margin: '0.25rem 0 0 0', fontSize: '0.75rem', color: '#64748B', fontWeight: '500' }}
                                                >
                                                    "{item.description || item.notes}"
                                                </p>
                                            )}
                                            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                                                <span style={{ fontSize: '0.8rem', color: '#64748B', display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: '600' }}>
                                                    <Clock size={14} /> Due: {new Date(item.scheduledDate || item.due_date).toLocaleDateString()}
                                                </span>
                                                {item.frequency === 'monthly' || String(item.name || '').toLowerCase().includes('rent') ? (
                                                    <span style={{ fontSize: '0.76rem', color: '#7C3AED', background: '#F5F3FF', border: '1px solid #DDD6FE', padding: '0.12rem 0.55rem', borderRadius: '6px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                        <Repeat size={12} /> Monthly Recurring
                                                    </span>
                                                ) : item.frequency && item.frequency !== 'one_time' ? (
                                                    <span style={{ fontSize: '0.76rem', color: '#475569', background: '#F1F5F9', padding: '0.12rem 0.55rem', borderRadius: '6px', fontWeight: '750' }}>
                                                        🔄 {item.frequency.toUpperCase()}
                                                    </span>
                                                ) : null}
                                                {item.category && (
                                                    <span style={{ fontSize: '0.76rem', color: '#047857', background: '#ECFDF5', padding: '0.12rem 0.55rem', borderRadius: '6px', fontWeight: '750' }}>
                                                        🏷️ {item.category}
                                                    </span>
                                                )}
                                                <span style={{ fontSize: '0.8rem', color: item.status === 'paid' ? '#166534' : '#1B6B3A', background: item.status === 'paid' ? '#DCFCE7' : '#DCF2E4', padding: '0.12rem 0.55rem', borderRadius: '6px', fontWeight: '750' }}>
                                                    {(item.status || 'PENDING').toUpperCase()}
                                                </span>
                                                {(item.contactName || item.person_name) && (
                                                    <span style={{ fontSize: '0.8rem', color: '#0369A1', background: '#E0F2FE', padding: '0.12rem 0.55rem', borderRadius: '6px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                                        <User size={12} /> {item.contactName || item.person_name}
                                                    </span>
                                                )}
                                                {(item.recipient_email || item.person_email) ? (
                                                    <span title={`Notifications target: ${item.recipient_email || item.person_email}`} style={{ fontSize: '0.74rem', color: '#0284C7', background: '#F0F9FF', border: '1px solid #BAE6FD', padding: '0.1rem 0.45rem', borderRadius: '6px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                                        <Mail size={11} /> {item.recipient_email || item.person_email}
                                                    </span>
                                                ) : (
                                                    <span title="No recipient email linked yet — click Send Mail to specify" style={{ fontSize: '0.74rem', color: '#64748B', background: '#F1F5F9', border: '1px solid #E2E8F0', padding: '0.1rem 0.45rem', borderRadius: '6px', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                                        <Mail size={11} /> No Mail Linked
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: '1.25rem', flexShrink: 0 }}>
                                        <div>
                                            <p style={{ margin: 0, fontSize: '0.7rem', fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase' }}>Amount</p>
                                            <h4 style={{ margin: '0.1rem 0 0 0', fontSize: '1.25rem', fontWeight: '900', color: isSend ? '#EF4444' : '#10B981' }}>
                                                {formatCurrency(plan.amount)}
                                            </h4>
                                        </div>
                                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                            <button
                                                type="button"
                                                onClick={() => openSendMailModal(plan)}
                                                style={{
                                                    height: '38px',
                                                    padding: '0 0.85rem',
                                                    borderRadius: '11px',
                                                    background: '#EFF6FF',
                                                    color: '#0284C7',
                                                    border: '1px solid #BAE6FD',
                                                    cursor: 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: '0.4rem',
                                                    fontSize: '0.78rem',
                                                    fontWeight: '800',
                                                    whiteSpace: 'nowrap'
                                                }}
                                                title={plan.recipient_email || plan.person_email ? `Manually send mail to ${plan.recipient_email || plan.person_email}` : 'Manually send payment email'}
                                            >
                                                <Send size={14} /> Send Mail
                                            </button>

                                            {String(plan.status || '').toLowerCase() !== 'paid' && (
                                                <button 
                                                    type="button"
                                                    disabled={markingPlanId === plan.id || markPaidMutation.isPending}
                                                    onClick={() => handleMarkAsPaid(plan.id)}
                                                    style={{
                                                        height: '38px',
                                                        padding: '0 0.85rem',
                                                        borderRadius: '11px',
                                                        background: (markingPlanId === plan.id || markPaidMutation.isPending) ? '#E2E8F0' : '#ECFDF5',
                                                        color: (markingPlanId === plan.id || markPaidMutation.isPending) ? '#64748B' : '#059669',
                                                        border: '1px solid #A7F3D0',
                                                        cursor: (markingPlanId === plan.id || markPaidMutation.isPending) ? 'not-allowed' : 'pointer',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '0.4rem',
                                                        fontSize: '0.78rem',
                                                        fontWeight: '800',
                                                        whiteSpace: 'nowrap',
                                                        opacity: (markingPlanId === plan.id || markPaidMutation.isPending) ? 0.65 : 1
                                                    }}
                                                    title="Mark payment as Paid"
                                                >
                                                    {markingPlanId === plan.id ? (
                                                        <>
                                                            <Loader2 size={14} className="animate-spin" /> Paying...
                                                        </>
                                                    ) : (
                                                        <>
                                                            <CheckCircle2 size={15} /> Mark Paid
                                                        </>
                                                    )}
                                                </button>
                                            )}

                                            <button 
                                                type="button"
                                                onClick={() => handleDelete(plan.id)}
                                                style={{ width: '38px', height: '38px', borderRadius: '11px', background: '#FFF1F2', color: '#E11D48', border: '1px solid #FECDD3', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                                                title="Delete Schedule"
                                            >
                                                <Trash2 size={17} />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                        </div>
                    )}
                </div>
            </div>

            {/* Schedule Modal */}
            {isModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' }}>
                    <div style={{ background: 'white', width: '520px', maxHeight: '92vh', overflowY: 'auto', borderRadius: '32px', padding: '2.25rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <div>
                                <h2 style={{ fontSize: '1.45rem', fontWeight: '850', color: '#064E3B', margin: 0 }}>Schedule Payment</h2>
                                <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: '600' }}>Schedule transfers, monthly rent, and trigger automated email notifications</span>
                            </div>
                            <button onClick={closeModal} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={22} /></button>
                        </div>
                        <form 
                            onSubmit={(e) => {
                                e.preventDefault();
                                const parsedAmount = parseFloat(formData.amount);
                                if (isNaN(parsedAmount) || parsedAmount <= 0) {
                                    alert('Payment amount must be strictly greater than 0.');
                                    return;
                                }
                                createMutation.mutate({
                                    ...formData,
                                    amount: parsedAmount,
                                    description: '',
                                    notes: '',
                                    remark: ''
                                });
                            }}
                            style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}
                        >
                            {/* Direction Selector */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <button 
                                    type="button"
                                    onClick={() => setFormData({...formData, type: 'SEND'})}
                                    style={{ 
                                        padding: '0.85rem', borderRadius: '14px', border: '2px solid', 
                                        borderColor: formData.type === 'SEND' ? '#EF4444' : '#E2E8F0',
                                        background: formData.type === 'SEND' ? '#FEF2F2' : 'white',
                                        color: formData.type === 'SEND' ? '#EF4444' : '#64748B',
                                        fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                                        fontSize: '0.9rem'
                                    }}
                                >
                                    <ArrowUpRight size={18} /> I am Sending
                                </button>
                                <button 
                                    type="button"
                                    onClick={() => setFormData({...formData, type: 'RECEIVE'})}
                                    style={{ 
                                        padding: '0.85rem', borderRadius: '14px', border: '2px solid', 
                                        borderColor: formData.type === 'RECEIVE' ? '#10B981' : '#E2E8F0',
                                        background: formData.type === 'RECEIVE' ? '#F0FDF4' : 'white',
                                        color: formData.type === 'RECEIVE' ? '#10B981' : '#64748B',
                                        fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                                        fontSize: '0.9rem'
                                    }}
                                >
                                    <ArrowDownRight size={18} /> I am Receiving
                                </button>
                            </div>

                            {/* Quick Select Preset Templates */}
                            <div style={{ background: '#F8FAFC', padding: '0.75rem', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                    ⚡ Quick Template Presets
                                </label>
                                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                    {[
                                        { label: '🏠 Monthly Rent', name: 'Office / House Rent', category: 'Rent', frequency: 'monthly', type: 'SEND' },
                                        { label: '🏢 Vendor Bill', name: 'Vendor Invoice Payment', category: 'Vendor', frequency: 'one_time', type: 'SEND' },
                                        { label: '💼 Client Retainer', name: 'Monthly Client Retainer', category: 'Retainer', frequency: 'monthly', type: 'RECEIVE' },
                                        { label: '⚡ Utilities', name: 'Electricity / Internet Bill', category: 'Utilities', frequency: 'monthly', type: 'SEND' },
                                        { label: '📈 Loan / EMI', name: 'Monthly Loan EMI', category: 'EMI', frequency: 'monthly', type: 'SEND' }
                                    ].map((preset, idx) => {
                                        const isSelected = formData.category === preset.category && formData.name === preset.name;
                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => setFormData(prev => ({
                                                    ...prev,
                                                    name: preset.name,
                                                    category: preset.category,
                                                    frequency: preset.frequency,
                                                    type: preset.type
                                                }))}
                                                style={{
                                                    padding: '0.3rem 0.65rem',
                                                    borderRadius: '8px',
                                                    border: isSelected ? '1px solid #1B6B3A' : '1px solid #CBD5E1',
                                                    background: isSelected ? '#DCF2E4' : 'white',
                                                    color: isSelected ? '#1B6B3A' : '#334155',
                                                    fontSize: '0.74rem',
                                                    fontWeight: '750',
                                                    cursor: 'pointer',
                                                    transition: 'all 0.15s'
                                                }}
                                            >
                                                {preset.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Reference Name */}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Reference Name <span style={{ color: '#EF4444' }}>*</span></label>
                                <input 
                                    required 
                                    placeholder="e.g. Monthly Rent, Client Retainer, Vendor Bill" 
                                    value={formData.name} 
                                    onChange={e => setFormData({...formData, name: e.target.value})} 
                                    style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} 
                                />
                            </div>

                            {/* Frequency & Category Grid */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8', marginBottom: '0.4rem', textTransform: 'uppercase' }}>
                                        Payment Frequency
                                    </label>
                                    <select 
                                        value={formData.frequency} 
                                        onChange={e => setFormData({...formData, frequency: e.target.value})} 
                                        style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '700', fontSize: '0.85rem' }}
                                    >
                                        <option value="monthly">🔄 Monthly (e.g. Rent, EMI)</option>
                                        <option value="one_time">📅 One-Time Payment</option>
                                        <option value="weekly">📅 Weekly</option>
                                        <option value="quarterly">📅 Quarterly</option>
                                        <option value="yearly">📅 Yearly</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8', marginBottom: '0.4rem', textTransform: 'uppercase' }}>
                                        Category
                                    </label>
                                    <select 
                                        value={formData.category} 
                                        onChange={e => setFormData({...formData, category: e.target.value})} 
                                        style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '700', fontSize: '0.85rem' }}
                                    >
                                        <option value="Rent">🏠 Rent (Monthly)</option>
                                        <option value="Utilities">⚡ Utilities</option>
                                        <option value="Vendor">🏢 Vendor Bill</option>
                                        <option value="Salary">👥 Payroll / Salary</option>
                                        <option value="EMI">📈 Loan / EMI</option>
                                        <option value="Retainer">💼 Retainer / Service</option>
                                        <option value="General">🏷️ General</option>
                                    </select>
                                </div>
                            </div>

                            {/* Link to Person */}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Link to Person (Optional)</label>
                                <select 
                                    value={formData.person_id} 
                                    onChange={e => {
                                        if (e.target.value === 'ADD_NEW_PERSON') {
                                            setIsAddPersonModalOpen(true);
                                        } else {
                                            const selectedId = e.target.value;
                                            const matched = people.find(p => String(p.id) === String(selectedId));
                                            setFormData(prev => ({
                                                ...prev,
                                                person_id: selectedId,
                                                recipient_email: matched?.email ? matched.email : (selectedId ? prev.recipient_email : '')
                                            }));
                                        }
                                    }} 
                                    style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontSize: '0.88rem' }}
                                >
                                    <option value="">Select Person / Payee...</option>
                                    {people.map(p => (
                                        <option key={p.id} value={p.id}>{p.name} {p.email ? `(${p.email})` : ''}</option>
                                    ))}
                                    <option value="ADD_NEW_PERSON" style={{ fontWeight: 'bold', color: '#1B6B3A' }}>+ Add New Person...</option>
                                </select>
                            </div>

                            {/* Recipient Email */}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8', marginBottom: '0.4rem', textTransform: 'uppercase' }}>
                                    Intended Recipient Email (BNX Mail)
                                </label>
                                <input 
                                    type="email"
                                    placeholder="e.g. payee@bnxmail.com"
                                    value={formData.recipient_email}
                                    onChange={e => setFormData({ ...formData, recipient_email: e.target.value })}
                                    style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600', fontSize: '0.88rem', boxSizing: 'border-box' }}
                                />
                            </div>

                            {/* Amount & Due Date */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Amount ({currency.symbol}) <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="number" 
                                        min="0"
                                        max="999999999"
                                        step="any"
                                        placeholder="0.00" 
                                        value={formData.amount} 
                                        onKeyDown={(e) => {
                                            if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') {
                                                e.preventDefault();
                                            }
                                        }}
                                        onChange={e => {
                                            const val = e.target.value;
                                            if (val !== '' && Number(val) < 0) return;
                                            if (val.length > 12) return;
                                            if (val === '' || parseFloat(val) >= 0) {
                                                setFormData({...formData, amount: val});
                                            }
                                        }}
                                        style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '800', fontSize: '1rem', color: '#0F172A' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Scheduled Date <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="date" 
                                        min="1900-01-01"
                                        max="2100-12-31"
                                        value={formData.due_date} 
                                        onChange={e => setFormData({...formData, due_date: e.target.value})} 
                                        style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} 
                                    />
                                </div>
                            </div>

                            {/* Automated Email Notification Callout */}
                            <div style={{ background: '#F0FDF4', border: '1px solid #DCF2E4', borderRadius: '14px', padding: '0.75rem 1rem', display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                                <div style={{ color: '#1B6B3A', marginTop: '1px' }}>
                                    <Mail size={16} />
                                </div>
                                <div style={{ fontSize: '0.75rem', color: '#166534', lineHeight: 1.4 }}>
                                    <strong>Email Notification Dispatch:</strong> {formData.recipient_email ? `Confirmation will be sent to ${formData.recipient_email} via BNX Mail API.` : 'Enter or link a recipient email above to notify the payee immediately.'} {formData.frequency === 'monthly' && <span>Monthly recurring payments roll forward automatically when marked as paid.</span>}
                                </div>
                            </div>

                            <button 
                                type="submit" 
                                disabled={createMutation.isPending || !formData.amount || Number(formData.amount) <= 0}
                                style={{ 
                                    width: '100%', padding: '1rem', borderRadius: '16px', 
                                    background: (createMutation.isPending || !formData.amount || Number(formData.amount) <= 0) ? '#94A3B8' : 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', 
                                    color: 'white', border: 'none', fontWeight: '800', fontSize: '1.05rem', 
                                    marginTop: '0.25rem', 
                                    cursor: (createMutation.isPending || !formData.amount || Number(formData.amount) <= 0) ? 'not-allowed' : 'pointer', 
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem',
                                    opacity: (createMutation.isPending || !formData.amount || Number(formData.amount) <= 0) ? 0.6 : 1,
                                    boxShadow: '0 4px 14px rgba(27, 107, 58, 0.25)'
                                }}
                            >
                                {createMutation.isPending ? <Loader2 className="animate-spin" /> : (
                                    <>
                                        <Plus size={18} /> Schedule Payment
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Enroll New Contact Inline */}
            {isAddPersonModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(8px)' }}>
                    <div style={{ background: 'white', width: '450px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', maxHeight: '90vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Enroll New Contact</h3>
                            <button 
                                type="button"
                                onClick={() => setIsAddPersonModalOpen(false)} 
                                style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleAddPersonSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Full Identity Name <span style={{ color: '#EF4444' }}>*</span></label>
                                <input 
                                    required 
                                    placeholder="e.g., Rahul Dev" 
                                    type="text" 
                                    value={personForm.name} 
                                    onChange={(e) => setPersonForm({ ...personForm, name: e.target.value })} 
                                    style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Phone Contact <span style={{ color: '#EF4444' }}>*</span></label>
                                <input 
                                    required 
                                    placeholder="+91 ..." 
                                    type="text" 
                                    value={personForm.phone} 
                                    onChange={(e) => setPersonForm({ ...personForm, phone: e.target.value.replace(/[^0-9+]/g, '') })} 
                                    style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Network Role</label>
                                    <select 
                                        value={personForm.role_type} 
                                        onChange={(e) => setPersonForm({ ...personForm, role_type: e.target.value })} 
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white' }}
                                    >
                                        <option value="friend">Friend</option>
                                        <option value="family">Family</option>
                                        <option value="colleague">Colleague</option>
                                        <option value="business">Business Partner</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Group Cluster</label>
                                    <select 
                                        value={personForm.relationship} 
                                        onChange={(e) => setPersonForm({ ...personForm, relationship: e.target.value })}
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: 'white' }}
                                    >
                                        <option value="">No Group</option>
                                        <option value="Family">Family</option>
                                        <option value="Friends">Friends</option>
                                        <option value="Clients">Clients</option>
                                        <option value="Vendors">Vendors</option>
                                        <option value="Staff">Staff</option>
                                    </select>
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Company</label>
                                    <input 
                                        placeholder="e.g., Cliks Inc" 
                                        type="text" 
                                        value={personForm.company} 
                                        onChange={(e) => setPersonForm({ ...personForm, company: e.target.value })} 
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>E-Mail</label>
                                    <input 
                                        placeholder="name@example.com" 
                                        type="email" 
                                        value={personForm.email} 
                                        onChange={(e) => setPersonForm({ ...personForm, email: e.target.value })} 
                                        style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                    />
                                </div>
                            </div>
                            <button 
                                type="submit" 
                                disabled={createPersonMutation.isPending} 
                                style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #1B6B3A 0%, #064E3B 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer', marginTop: '0.5rem' }}
                            >
                                {createPersonMutation.isPending ? 'Enrolling Contact...' : 'Create Contact'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
            {/* Modal: Manual Send Payment Email */}
            {sendMailModalPlan && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, backdropFilter: 'blur(8px)', padding: '1rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '460px', borderRadius: '28px', padding: '2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                <div style={{ width: '38px', height: '38px', borderRadius: '12px', background: '#EFF6FF', color: '#0284C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Send size={18} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: '1.15rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Send Payment Mail</h3>
                                    <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: '600' }}>
                                        {sendMailModalPlan.name} • {formatCurrency(sendMailModalPlan.amount)}
                                    </span>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSendMailModalPlan(null)}
                                style={{ border: 'none', background: '#F1F5F9', color: '#64748B', padding: '0.45rem', borderRadius: '10px', cursor: 'pointer', display: 'flex' }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleManualSendMail} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {people.some(p => p.email) && (
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>
                                        Quick Pick from Contacts
                                    </label>
                                    <select
                                        value=""
                                        onChange={e => {
                                            if (e.target.value) {
                                                setSendMailForm(prev => ({ ...prev, to: e.target.value }));
                                            }
                                        }}
                                        style={{ width: '100%', padding: '0.7rem 0.9rem', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F8FAFC', fontSize: '0.84rem', fontWeight: '600', outline: 'none' }}
                                    >
                                        <option value="">Choose contact email...</option>
                                        {people.filter(p => p.email).map(p => (
                                            <option key={p.id} value={p.email}>{p.name} ({p.email})</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>
                                    Intended Recipient Email <span style={{ color: '#EF4444' }}>*</span>
                                </label>
                                <input
                                    required
                                    type="email"
                                    placeholder="payee@bnxmail.com"
                                    value={sendMailForm.to}
                                    onChange={e => setSendMailForm(prev => ({ ...prev, to: e.target.value }))}
                                    style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontWeight: '700', fontSize: '0.9rem', color: '#0F172A', boxSizing: 'border-box' }}
                                />
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>
                                    Custom Note (Optional)
                                </label>
                                <textarea
                                    rows="3"
                                    placeholder="e.g. Payment reminder for this month's cycle..."
                                    value={sendMailForm.message}
                                    onChange={e => setSendMailForm(prev => ({ ...prev, message: e.target.value }))}
                                    style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', resize: 'none', fontFamily: 'inherit', fontSize: '0.85rem', boxSizing: 'border-box' }}
                                />
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.25rem' }}>
                                <button
                                    type="button"
                                    onClick={() => setSendMailModalPlan(null)}
                                    style={{ padding: '0.75rem 1.25rem', borderRadius: '12px', border: '1px solid #CBD5E1', background: 'white', color: '#334155', fontWeight: '750', fontSize: '0.86rem', cursor: 'pointer' }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSendingManualMail || !sendMailForm.to?.trim()}
                                    style={{
                                        padding: '0.75rem 1.4rem',
                                        borderRadius: '12px',
                                        border: 'none',
                                        background: (isSendingManualMail || !sendMailForm.to?.trim()) ? '#94A3B8' : '#0284C7',
                                        color: 'white',
                                        fontWeight: '800',
                                        fontSize: '0.86rem',
                                        cursor: (isSendingManualMail || !sendMailForm.to?.trim()) ? 'not-allowed' : 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.45rem'
                                    }}
                                >
                                    {isSendingManualMail ? (
                                        <>
                                            <Loader2 size={16} className="animate-spin" /> Sending...
                                        </>
                                    ) : (
                                        <>
                                            <Send size={15} /> Send Mail Now
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusinessPaymentPlan;
